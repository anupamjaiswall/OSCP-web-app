/* V34.62: dedicated fullscreen Reference reader and searchable left TOC. */
(()=>{
 'use strict';
 if(window.OSCP_REF_READER)return;
 const $=id=>document.getElementById(id);
 const view=$('referenceView'),root=$('referenceRoot'),toc=$('refReaderToc');
 if(!view||!root||!toc)return;
 const mode=$('refReaderFullscreen'),close=$('refReaderExit'),toggle=$('refReaderTocToggle'),filter=$('refReaderFilter'),toolbarToggle=$('refReaderToolbarToggle'),indexToggle=$('refReaderIndexToggle');
 let built=false,native=false,entries=[],active='',allGroups=[];
 const store='oscp:reference-reader:v1';
 /* 19 Dec 2026 (user: only the warm Parchment paper look, no 3 modes):
    single theme. Pin parchment, drop any stale saved Paper/Dusk value
    (including one restored from an old session backup) and expose no
    switcher API. The pre-paint script in template.html does the same
    before first paint, so there is no flash of another theme. */
 document.documentElement.dataset.theme='parchment';
 document.documentElement.style.colorScheme='light';
 try{localStorage.removeItem('oscp:reference-theme:v1')}catch(_){}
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
     if(on){b.setAttribute('aria-current','location');b.closest('.refReaderGroup')?.setAttribute('open','');b.scrollIntoView({block:'nearest'});}
     else b.removeAttribute('aria-current');
   });
 }
 function jump(anchor){
   const el=$(anchor);if(!el)return;
   activeLink(anchor);
   if(typeof window.openRef==='function')window.openRef(anchor);
   else {
     let p=el.closest('details');while(p){p.open=true;p=p.parentElement?.closest('details')}
     el.scrollIntoView({block:'start',behavior:'instant'});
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
 /* 23 Dec 2026 hybrid categorisation (owner): everything of one kind in
   one place — Enumeration / Web / AD / Linux / Windows / Common /
   Finish, instead of Full Reference phase order. Anchors unchanged. */
 const PHASES=['Start here','Enumeration — everything enumeration','Web — web attacks','Active Directory (40 points)','Linux — post-shell + privesc','Windows — post-shell + privesc','Common — access, passwords, shells, pivot, transfer','Finish — proof, report, online resources'];
 /* 20 Dec 2026 arrangement audit: ONE canonical phase order drives the
    index, prev/next, section selector and breadcrumb (they disagreed).
    Overrides file each section under the phase where it is used, not the
    legacy chapter number in its anchor: Cockpit routers C1-C16 sit in the
    phase they route to (Setup held 43 entries), the standalone fast
    path (16.5) is Common (was AD), the stuck reset (C13.1) is Start
    here. Anchors and content order are unchanged.
    24 Dec 2026 batch 1: CVE cards 5.4-5.6, Dec 2026 CVE batch sits in the Enumeration index with chapter 5;
    Appendices A (tmux) and B (CVE triage) moved to the reference tail
    (Finish) 24 Dec 2026 so Enumeration ends at chapter 5.
    24 Dec 2026 recovery audit (D7): chapter 19 Exam Day Checklist sat
    in Start here here while the sidebar put it in Finish, splitting
    19.5 (Finish) from 19-19.4. The whole chapter is Finish now,
    matching the sidebar and its chapter number. */
 const PHASE_OVERRIDE={
  /* 25 Dec 2026: Cockpit stays together in Start here (its chapter) —
     the old per-router scattering split one chapter across five index
     groups. Appendices A/B and the during-exam runbooks are Finish
     tail material, wherever their legacy anchor numbers point. */
  'ref-dec-2026-cve-batch':7,
  'ref-appendix-2026-cve-triage':7,'ref-appendix-a-tmux':7,
  'ref-1-3-tmux-setup-never-work-without-it':7,
  'ref-exam-operations':7,'ref-exam-tmux-operator-runbook':7,
  'ref-9-x-standalone-fast-path-foothold-root-without-wandering':6,
  'ref-19-x-stuck-20-30-minutes-reset-procedure':0,
  /* 26 Dec 2026: category online resources moved into their chapters;
     legacy ref-22 anchors group with their new category. */
  'ref-22-6-exploit-verification':1,'ref-22-4-web-application':2,
  'ref-22-3-active-directory':3,'ref-22-10-workflow-toolkits-ad-mindmap':3,
  'ref-22-2-linux-windows-privesc':4,'ref-22-5-pivot-shell-transfer':6
 };
 /* Pure table-of-contents sections duplicate the index inside the index;
    content stays (searchable), navigation entries go. */
 const NAV_EXCLUDE=new Set(['ref-table-of-contents','ref-0-table-of-contents']);
 function phaseOf(anchor){
   if(anchor in PHASE_OVERRIDE)return PHASE_OVERRIDE[anchor];
   if(/^ref-(preface|exam-format|v19|read-this|bank-points|technical-incident|mutation|2026-exam-rules|v5-|table-of-contents|variables|c\d|0-)/.test(anchor))return 0;
   if(/^ref-[1-5]-/.test(anchor))return 1; /* ch.1 Setup is Enumeration, matching the sidebar */
   if(/^ref-6-/.test(anchor))return 2;
   if(/^ref-9-/.test(anchor))return 3;
   if(anchor==='ref-post-shell-enumeration'||/^ref-(10|12)-/.test(anchor))return 4;
   if(anchor==='ref-post-shell-windows'||/^ref-(11|13)-/.test(anchor))return 5;
   if(/^ref-[7-8]-/.test(anchor)||/^ref-1[4-6]-/.test(anchor))return 6;
   return 7;
 }
 /* Display titles only: strip leading emoji/symbols and --- noise so the
    index reads calmly. Content headings and anchors are untouched. */
 function cleanTitle(s){
   return String(s||'').replace(/\s+/g,' ').trim()
     .replace(/^[^\p{L}\p{N}]+/u,'')
     .replace(/\s*---\s*/g,' — ')
     .trim();
 }
 window.OSCP_REF_ORDER={PHASES,phaseOf,cleanTitle,NAV_EXCLUDE};

 /* 19 Dec 2026 reference phase: one visible format for every technique
    section. The strip only labels what the section already contains;
    a part the section does not have is flagged, never invented.
    Labels live in data-label/CSS so search/find text stays clean. */
 const FORMAT_PARTS=[['When to use',/when to use|use (this|when)|kab use/i],['Needs',/prerequisite|requires|you need|needs:|pehle kya chahiye|chahiye/i],['Command',null],['Expected output',/expected|output|you should see|look for|dikhega|dikhna/i],['If it fails',/if it fails|if .* fails|fallback|doesn.t work|na chale|kaam na kare/i]];
 function annotateFormats(){
   let done=0;
   for(const d of root.querySelectorAll('details[id]')){
     if(d.querySelector(':scope > .refFormatStrip'))continue;
     if(!d.querySelector('pre'))continue;
     const text=(d.textContent||'').toLowerCase();
     const strip=document.createElement('div');strip.className='refFormatStrip';strip.setAttribute('role','list');strip.setAttribute('aria-label','Section format');
     for(const [label,rx] of FORMAT_PARTS){
       const present=rx?rx.test(text):true;
       const chip=document.createElement('span');chip.className='refFormatChip'+(present?'':' missing');chip.setAttribute('role','listitem');
       chip.dataset.label=present?label:label+' · missing';chip.title=chip.dataset.label;chip.setAttribute('aria-label',chip.dataset.label);
       strip.append(chip);
     }
     const sum=d.querySelector(':scope > summary');
     if(sum)sum.after(strip);else d.prepend(strip);
     done++;
   }
   window.OSCP_REF_FORMAT_SECTIONS=(window.OSCP_REF_FORMAT_SECTIONS||0)+done;
   return done;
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
     if(NAV_EXCLUDE.has(node.id))continue;
     const isHeading=node.matches('h2[id]');
     const raw=(isHeading?(node.textContent||'Section'):(node.querySelector(':scope > summary')?.textContent||node.id)).replace(/\s+/g,' ').trim();
     const title=cleanTitle(raw)||raw;
     const group=groups[phaseOf(node.id)];
     const btn=makeButton(node.id,title,isHeading?'refReaderHeadingLink':'');
     group.append(btn);
     /* 24 Dec 2026 recovery audit (D3): the filter placeholder promised
        "kerberoast" but title-only matching returned 0 sections (the
        section is titled "7.4 Kerberos Attacks"). Keep title matching
        primary and fast; store heading/tag keywords and body text for
        the fallback tiers in applyFilter. */
     const body=(node.textContent||'').toLowerCase();
     const nested=[...node.querySelectorAll('h3,h4,details > summary')].map(x=>x.textContent||'').join(' ');
     const tags=[...body.matchAll(/\[[a-z0-9:_.-]+\]/g)].map(x=>x[0]).join(' ');
     entries.push({anchor:node.id,group,button:btn,top:isHeading,text:(PHASES[phaseOf(node.id)]+' '+title+' '+raw).toLowerCase(),keywords:(node.id.replace(/-/g,' ')+' '+nested+' '+tags).toLowerCase(),body});
   }
   groups.forEach((group,i)=>{
     const n=group.querySelectorAll('button[data-ref-id]').length;
     group.querySelector('summary').textContent=PHASES[i]+' · '+n;
   });
   annotateFormats();
   built=!!entries.length;
   $('refReaderCount').textContent=entries.length+' sections';
   applyFilter();return built;
 }
 function applyFilter(){
   const q=(filter?.value||'').trim().toLowerCase();
   /* D3 tiers: title first (nmap -> its 3 sections, not 48 mentions).
      Only when no title matches, widen to alias/heading/tag keywords
      (kerberoast -> 7.4 Kerberos Attacks via the kerberos alias), then
      to body text (mimikatz, printnightmare). */
   let match=e=>!q||e.text.includes(q);
   if(q&&!entries.some(match)){
     const terms=[q,...(window.OSCP_SEARCH_CORE?.aliasesFor?.(q)||[])].filter(t=>t.length>=3);
     const byKeyword=e=>terms.some(t=>e.keywords?.includes(t));
     if(entries.some(byKeyword))match=byKeyword;
     else match=e=>e.body?.includes(q);
   }
   let visible=0;
   for(const e of entries){
     if(e.button){
       const hit=match(e);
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
   $('refReaderCount').textContent=q?(toc.querySelectorAll('button:not([hidden])').length+' matches'):entries.length+' sections';
   renderCombined(q);
 }
 /* 21 Dec 2026 (user: "dono search ko combine kar do... result ke side me
    label dikhao ki kahan se aaya hai"): this index filter is no longer
    reference-only. The same combined index as the top search (Full
    Reference + Best Tools + Online Resources + other views) shows its
    top hits under the filter, each labelled with its source; the TOC
    filter above still narrows the section list itself. */
 function renderCombined(q){
   let box=$('refCombinedResults');
   if(!box){
     box=document.createElement('div');box.id='refCombinedResults';box.className='refCombinedResults';
     box.setAttribute('aria-label','Combined search results from the whole app');
     filter.closest('.row')?.after(box);
   }
   box.replaceChildren();
   if(!q||q.length<2){box.hidden=true;return}
   const hits=window.OSCP_COMBINED_SEARCH?.search(q,8)||[];
   box.hidden=false;
   const head=document.createElement('div');head.className='refCombinedHead';
   head.textContent=hits.length?'Everywhere in the app — top results':'Everywhere in the app — no other matches';
   box.append(head);
   for(const hit of hits){
     const b=document.createElement('button');b.type='button';b.className='refCombinedItem';
     const t=document.createElement('span');t.textContent=hit.title;
     const lab=document.createElement('span');lab.className='resultSource';lab.textContent=hit.source||'';
     b.append(t,lab);
     b.addEventListener('click',()=>window.OSCP_COMBINED_SEARCH.open(hit.anchor,hit.view));
     box.append(b);
   }
 }
 async function leave(){
   document.body.classList.remove('referenceReaderMode');
   mode.textContent='⛶ Full screen';
   mode.setAttribute('aria-pressed','false');
   if(native&&document.fullscreenElement){
     try{await document.exitFullscreen()}catch(_){}
   }
   native=false;
 }
 async function enter(){
   if(!isActive())window.switchView?.('referenceView');
   document.body.classList.add('referenceReaderMode');
   mode.textContent='Exit full screen';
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
 /* 19 Dec 2026 (user: minimise the reference upper toolbar): collapses
    .refReaderToolbar to a slim strip with only the restore toggle;
    preference persists (pre-paint dataset in the template head).
    Sections/full-screen/exit and left-index state are untouched. */
 function setToolbarMinimised(min){
   if(min)document.documentElement.dataset.refToolbarMinimised='1';
   else delete document.documentElement.dataset.refToolbarMinimised;
   try{localStorage.setItem('oscp:ref-toolbar-minimised:v1',min?'1':'0')}catch(_){
   }
   if(toolbarToggle){toolbarToggle.textContent=min?'+ Show toolbar':'− Minimise toolbar';toolbarToggle.setAttribute('aria-expanded',String(!min));}
 }
 setToolbarMinimised(document.documentElement.dataset.refToolbarMinimised==='1');
 toolbarToggle?.addEventListener('click',()=>setToolbarMinimised(document.documentElement.dataset.refToolbarMinimised!=='1'));
 /* 19 Dec 2026 (user: "left menu ... ko bi minimise karna hai"): the left
    reference index collapses to a slim rail holding only its restore
    toggle, so the article gains the width; preference persists
    (pre-paint dataset in the template head). Filter/list state and the
    mobile Sections overlay are untouched — on narrow widths the rail
    is what the Sections button opens while minimised. */
 function setIndexMinimised(min){
   if(min)document.documentElement.dataset.refIndexMinimised='1';
   else delete document.documentElement.dataset.refIndexMinimised;
   try{localStorage.setItem('oscp:ref-index-minimised:v1',min?'1':'0')}catch(_){}
   if(indexToggle){indexToggle.textContent=min?'+ Index':'− Minimise';indexToggle.setAttribute('aria-expanded',String(!min));indexToggle.setAttribute('aria-label',min?'Show reference index':'Minimise reference index');}
 }
 setIndexMinimised(document.documentElement.dataset.refIndexMinimised==='1');
 indexToggle?.addEventListener('click',()=>setIndexMinimised(document.documentElement.dataset.refIndexMinimised!=='1'));
 /* 20 Dec 2026 (user: "full reference is still complex can be made
    simpler"): simple by default — secondary tools (full screen/exit,
    collapse/expand all, quick jumps, Pin/Solo, find Previous/Clear,
    position counter) sit behind one "More tools" toggle, one click
    away, nothing removed. Preference persists (pre-paint dataset);
    the minimise toggles he asked for are untouched. The AD fallback
    card is a one-line collapsed details in simple mode and opens in
    advanced mode; it can still be opened by hand either way. */
 const toolsToggle=$('refToolsToggle');
 function setAdvanced(on){
   if(on)document.documentElement.dataset.refAdvanced='1';
   else delete document.documentElement.dataset.refAdvanced;
   try{localStorage.setItem('oscp:ref-advanced:v1',on?'1':'0')}catch(_){}
   if(toolsToggle){toolsToggle.textContent=on?'Fewer tools':'More tools';toolsToggle.setAttribute('aria-expanded',String(!!on));}
   const delta=$('v20ReferenceDelta');if(delta&&delta.tagName==='DETAILS')delta.open=!!on;
   return !!on;
 }
 setAdvanced(document.documentElement.dataset.refAdvanced==='1');
 toolsToggle?.addEventListener('click',()=>setAdvanced(document.documentElement.dataset.refAdvanced!=='1'));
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
 window.OSCP_REF_READER={build,jump,enter,leave,setToolbarMinimised,setIndexMinimised,setAdvanced,isAdvanced:()=>document.documentElement.dataset.refAdvanced==='1',entries:()=>entries.length};
})();
