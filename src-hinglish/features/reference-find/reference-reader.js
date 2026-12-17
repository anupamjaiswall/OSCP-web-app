/* V34.62: dedicated fullscreen Reference reader and searchable left TOC. */
(()=>{
 'use strict';
 if(window.OSCP_REF_READER)return;
 const $=id=>document.getElementById(id);
 const view=$('referenceView'),root=$('referenceRoot'),toc=$('refReaderToc');
 if(!view||!root||!toc)return;
 const mode=$('refReaderFullscreen'),close=$('refReaderExit'),toggle=$('refReaderTocToggle'),filter=$('refReaderFilter');
 let built=false,native=false,entries=[],active='',allGroups=[];
 const store='oscp:reference-reader:v1';
 const themeStorage='oscp:reference-theme:v1';
 const themeControl=$('refReaderTheme');
 const topThemeControl=$('themeBtn');
 const themePicker=$('themePicker');
 const sideThemePicker=$('themePickerSidebar');
 const topThemePicker=$('themePickerTop');
 let theme='parchment';
 let lastDayTheme='parchment'; /* Night toggle must return to the day theme the user had (parchment or paper). It used to hardcode 'paper', so a parchment user who toggled Dark on and off silently lost parchment — and the stored theme flipped to 'day'. Found by the browser smoke (Dec 2026): the print check saw paper-black after the audit's theme toggle. */
 function syncTheme(){
   const night=theme==='dusk';
   // R1 #648 (2 Dec 2026): ONE theme mechanism — html[data-theme]
   // (parchment/paper/dusk). The old body.themeLight / #referenceRoot.darkRef
   // toggling is gone: no CSS keys off either class any more (Worker 1
   // unified comfort.css to html[data-theme], CDP-verified in all 3 themes
   // screen+print), so toggling them was vestigial. `theme` is the source
   // of truth; night is derived from it, never from a class.
   document.documentElement.dataset.theme=theme;
   document.documentElement.style.colorScheme=night?'dark':'light';
   if(themePicker)themePicker.value=theme;
   if(sideThemePicker)sideThemePicker.value=theme;
   if(topThemePicker)topThemePicker.value=theme; /* visible top-bar control must never disagree with the active theme */
   if(themeControl){
     themeControl.textContent=night?'☀ Halki (light) theme':'☾ Gehri (dark) theme';
     themeControl.setAttribute('aria-pressed',String(night));
     themeControl.title=night?'Poori app ko halki theme par karo':'Poori app ko gehri theme par karo';
   }
   if(topThemeControl){
     topThemeControl.textContent=night?'☀ Halki':'☾ Gehri';
     topThemeControl.setAttribute('aria-pressed',String(night));
     topThemeControl.setAttribute('aria-label',night?'Poori app ko halki theme par karo':'Poori app ko gehri theme par karo');
     topThemeControl.title=night?'Poori app ko halki theme par karo':'Poori app ko gehri theme par karo';
   }
   try{localStorage.setItem(themeStorage,theme==='dusk'?'night':theme==='paper'?'day':'parchment')}catch(_){}
 }
 function setTheme(next){
   theme=next==='parchment'?'parchment':next==='dusk'?'dusk':'paper';
   if(theme!=='dusk')lastDayTheme=theme;
   syncTheme();
 }
 function setNight(night){setTheme(night?'dusk':lastDayTheme)}
 try{
   const saved=localStorage.getItem(themeStorage);
   theme=saved==='parchment'?'parchment':saved==='day'?'paper':saved==='night'?'dusk':('parchment');
 }catch(_){theme=window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dusk':'paper'}
 lastDayTheme=theme==='dusk'?'parchment':theme; /* A stored night theme has no remembered day theme; default to parchment. */
 themeControl?.addEventListener('click',()=>setNight(theme!=='dusk'));
 if(topThemeControl)topThemeControl.onclick=()=>setNight(theme!=='dusk');
 themePicker?.addEventListener('change',()=>setTheme(themePicker.value));
 sideThemePicker?.addEventListener('change',()=>setTheme(sideThemePicker.value));
 window.OSCP_THEME={setNight,setTheme,toggle:()=>setNight(theme!=='dusk')};
 syncTheme();
 function isActive(){return view.classList.contains('active')}
 function setToc(open){
   view.classList.toggle('refTocOpen',!!open);
   toggle?.setAttribute('aria-expanded',String(!!open));
 }
 function activeLink(anchor){
   active=anchor;
   toc.querySelectorAll('button[data-ref-id]').forEach(b=>{
     const on=b.dataset.refId===anchor;
     b.classList.toggle('active',on);
     if(on)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');
   });
 }
 function jump(anchor){
   const el=$(anchor);if(!el)return;
   activeLink(anchor);
   if(typeof window.openRef==='function')window.openRef(anchor);
   else {
     let p=el.closest('details');while(p){p.open=true;p=p.parentElement?.closest('details')}
     el.scrollIntoView({block:'start',behavior:'auto'});
   }
   if(window.matchMedia('(max-width:900px)').matches)setToc(false);
 }
 function makeButton(anchor,title,cls=''){
   const b=document.createElement('button');
   b.type='button';b.className='refReaderLink '+cls;
   b.dataset.refId=anchor;b.textContent=title;
   b.title=title;b.addEventListener('click',()=>jump(anchor));
   return b;
 }
 /* 13 Dec 2026: index groups by exam phase (was one group per <h2>, 45 groups);
    entry order inside a phase follows content order; anchors unchanged. */
 const PHASES=['Setup — Yahan se shuru karo','Enumerate — jaankari ikatthi karo','Access — web, credentials, shells','Active Directory (40 points)','Escalate — privilege escalation','Move — pivot, transfer, execution','Finish — reporting, evidence, online resources'];
 function phaseOf(anchor){
   if(/^ref-(preface|exam-format|v19|read-this|bank-points|technical-incident|mutation|2026-exam-rules|v5-|table-of-contents|variables|c\d|0-|1-|appendix-a|exam-)/.test(anchor))return 0;
   if(/^ref-[2-5]-/.test(anchor))return 1;
   if(/^ref-[6-8]-/.test(anchor)||anchor==='ref-appendix-2026-cve-triage')return 2;
   if(/^ref-9-/.test(anchor))return 3;
   if(anchor==='ref-post-shell-enumeration'||/^ref-1[0-3]-/.test(anchor))return 4;
   if(/^ref-1[4-6]-/.test(anchor))return 5;
   return 6;
 }
 function build(){
   if(!window.OSCP_REFERENCE_READY||!root.querySelector('h2[id]'))return false;
   toc.replaceChildren();entries=[];allGroups=[];
   const groups=PHASES.map((title,i)=>{
     const group=document.createElement('details');group.className='refReaderGroup';group.open=i===0;
     const sum=document.createElement('summary');sum.textContent=title;group.append(sum);
     toc.append(group);allGroups.push(group);return group;
   });
   for(const node of root.querySelectorAll('h2[id], details[id]')){
     const isHeading=node.matches('h2[id]');
     const title=(isHeading?(node.textContent||'Section'):(node.querySelector(':scope > summary')?.textContent||node.id)).replace(/\s+/g,' ').trim();
     const group=groups[phaseOf(node.id)];
     const btn=makeButton(node.id,title,isHeading?'refReaderHeadingLink':'');
     group.append(btn);
     entries.push({anchor:node.id,group,button:btn,top:isHeading,text:(PHASES[phaseOf(node.id)]+' '+title).toLowerCase()});
   }
   built=!!entries.length;
   $('refReaderCount').textContent=entries.length+' sections';
   applyFilter();return built;
 }
 function applyFilter(){
   const q=(filter?.value||'').trim().toLowerCase();
   let visible=0;
   for(const e of entries){
     if(e.button){
       const hit=!q||e.text.includes(q);
       e.button.hidden=!hit;
       if(hit)visible++;
     }
   }
   for(const group of allGroups){
     const head=group.querySelector('summary');
     const headMatch=q&&head.textContent.toLowerCase().includes(q);
     if(headMatch)group.querySelectorAll('button[data-ref-id]').forEach(b=>b.hidden=false);
     const any=[...group.querySelectorAll('button[data-ref-id]')].some(b=>!b.hidden);
     group.hidden=!!q&&!headMatch&&!any;
     if(q&&(!group.hidden))group.open=true;
   }
   $('refReaderCount').textContent=q?(toc.querySelectorAll('button:not([hidden])').length+' matches mile'):entries.length+' sections';
 }
 async function leave(){
   document.body.classList.remove('referenceReaderMode');
   mode.textContent='⛶ Poori screen (full screen)';
   mode.setAttribute('aria-pressed','false');
   if(native&&document.fullscreenElement){
     try{await document.exitFullscreen()}catch(_){}
   }
   native=false;
 }
 async function enter(){
   if(!isActive())window.switchView?.('referenceView');
   document.body.classList.add('referenceReaderMode');
   mode.textContent='Poori screen se bahar niklo';
   mode.setAttribute('aria-pressed','true');
   try{
     if(document.documentElement.requestFullscreen&&!document.fullscreenElement){
       await document.documentElement.requestFullscreen();
       native=true;
     }
   }catch(_){native=false;} // CSS immersive mode remains usable for file:// or denied fullscreen.
 }
 mode.addEventListener('click',()=>document.body.classList.contains('referenceReaderMode')?leave():enter());
 close.addEventListener('click',leave);
 toggle.addEventListener('click',()=>setToc(!view.classList.contains('refTocOpen')));
 filter.addEventListener('input',applyFilter);
 $('refReaderClear')?.addEventListener('click',()=>{filter.value='';applyFilter();filter.focus();});
 $('refReaderStart')?.addEventListener('click',()=>jump('ref-0-v5-navigation-note'));
 $('refReaderPre')?.addEventListener('click',()=>jump('ref-1-3-tmux-setup-never-work-without-it'));
 $('refReaderDuring')?.addEventListener('click',()=>jump('ref-exam-tmux-operator-runbook'));
 document.addEventListener('fullscreenchange',()=>{
   if(!document.fullscreenElement&&native){native=false;leave();}
 });
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&document.body.classList.contains('referenceReaderMode')&&!document.fullscreenElement)leave();
 });
 document.addEventListener('oscp-reference-ready',build);
 const observe=new MutationObserver(()=>{if(!isActive()&&document.body.classList.contains('referenceReaderMode'))leave()});
 observe.observe(view,{attributes:true,attributeFilter:['class']});
 const boot=()=>{if(window.OSCP_REFERENCE_READY)build();};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
 window.OSCP_REF_READER={build,jump,enter,leave,entries:()=>entries.length};
})();
