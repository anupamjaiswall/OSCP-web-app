
(()=>{
 'use strict';
 const FATIGUE_STORE='oscp:fatigue:v27';
 let tab='services',tagIndex=new Map(),fatigue={started:0,limit:90},fatigueTick=null,fatigueAnnounced=false,indexShowAll=new Set(); /* #879: phases the user expanded past the 40-card cap */
 const $id=id=>document.getElementById(id);
 function esc(s){return window.OSCP_UTILS.escapeHtml(s)}
 function normPasser(s){return String(s||'').toLowerCase().replace(/[^a-z0-9:_\-.\[\] ]+/g,' ').trim()}

 function buildTagIndex(){
   tagIndex=new Map();
   try{
     const items=typeof ensureSearchItems==='function'?ensureSearchItems():(typeof SEARCH_ITEMS!=='undefined'?SEARCH_ITEMS:[]);
     for(const item of items){
       for(const tag of (item.tags||[])){
         if(!tagIndex.has(tag))tagIndex.set(tag,{tag,count:0,titles:[],anchors:[]});
         const x=tagIndex.get(tag);x.count++;
         if(x.titles.length<4&&!x.titles.includes(item.title))x.titles.push(item.title);
         if(x.anchors.length<4&&!x.anchors.includes(item.anchor))x.anchors.push(item.anchor);
       }
     }
   }catch(_){}
 }
 const phases=[
  {name:'Initial access / services',prefixes:['[PORT:','[SERVICE:'],icon:'◌'},
  {name:'Web',prefixes:['[WEB:'],icon:'🌐'},
  {name:'Linux privilege escalation',prefixes:['[LINUX:'],icon:'🐧'},
  {name:'Windows privilege escalation',prefixes:['[WIN:'],icon:'▣'},
  {name:'Active Directory',prefixes:['[AD:'],icon:'🏰'},
  {name:'Credential material',prefixes:['[CREDS:','[AUTH:'],icon:'🔐'},
  {name:'Pivoting / routing',prefixes:['[PIVOT:'],icon:'🛣'},
  {name:'Evidence / reporting',prefixes:['[EVIDENCE:','[REPORT:'],icon:'📸'},
  {name:'Errors / failure modes',prefixes:['[ERROR:'],icon:'⚠'}
 ];
 function tagsForPhase(p){return [...tagIndex.values()].filter(x=>p.prefixes.some(pre=>x.tag.startsWith(pre))).sort((a,b)=>b.count-a.count||a.tag.localeCompare(b.tag))}
 function serviceTags(){return [...tagIndex.values()].filter(x=>/^\[PORT:[^\]]+\]$/.test(x.tag)).sort((a,b)=>{const an=parseInt(a.tag.match(/\d+/)?.[0]||99999),bn=parseInt(b.tag.match(/\d+/)?.[0]||99999);return an-bn||a.tag.localeCompare(b.tag)})}
 function openTag(tag){closeIndex();if(window.OSCP_TAG_LINKS?.goToTag)window.OSCP_TAG_LINKS.goToTag(tag);else{const input=$id('globalSearch');if(input)input.value=tag;switchView('searchView');if(typeof renderSearch==='function')renderSearch(tag)}}
 function card(x,prefix=''){
   const title=x.titles[0]||x.tag;
   return '<button class="indexCard" type="button" title="'+esc(title)+'" data-index-tag="'+esc(x.tag)+'"><div class="indexTag">'+esc(prefix+x.tag)+'</div><div class="indexTitle">'+esc(title)+'</div><div class="indexMeta">'+x.count+' indexed section'+(x.count===1?'':'s')+(x.titles.length>1?' · '+esc(x.titles.slice(1).join(' · ')):'')+'</div></button>';
 }
 function recentCards(){
   let out=[];
   try{
     const recent=window.OSCP_V24?.recent?.()||[];
     if(recent.length){out.push('<div class="indexSectionTitle">Haal ki navigation</div>');for(const x of recent.slice(0,9)){const label=x.tag||x.title||x.anchor;out.push('<button class="indexCard" type="button" title="'+esc(label)+'" data-index-recent="'+esc(x.tag?('tag:'+x.tag):('anchor:'+x.anchor))+'"><div class="indexTag">HAAL KA</div><div class="indexTitle">'+esc(label)+'</div><div class="indexMeta">'+esc(x.title||'')+'</div></button>')}}
   }catch(_){}
   try{
     const pins=(typeof favorites!=='undefined'?favorites:[]).map(a=>(typeof SEARCH_ITEMS!=='undefined'?SEARCH_ITEMS.find(x=>x.anchor===a):null)).filter(Boolean);
     if(pins.length){out.push('<div class="indexSectionTitle">Pin kiya reference</div>');for(const x of pins.slice(0,12))out.push('<button class="indexCard" type="button" title="'+esc(x.title)+'" data-index-anchor="'+esc(x.anchor)+'"><div class="indexTag">★ PIN HAI</div><div class="indexTitle">'+esc(x.title)+'</div><div class="indexMeta">'+esc((x.tags||[]).slice(0,4).join(' '))+'</div></button>')}
   }catch(_){}
   return out;
 }
 function renderIndex(){
   const root=$id('examIndexResults'),stats=$id('examIndexStats');if(!root)return;
   const q=normPasser($id('examIndexFilter')?.value||'');let html=[],shown=0;
   if(tab==='services'){
     for(const x of serviceTags()){const hay=normPasser(x.tag+' '+x.titles.join(' '));if(q&&!hay.includes(q))continue;html.push(card(x));shown++}
   }else if(tab==='phases'){
     for(const p of phases){
       const xs=tagsForPhase(p).filter(x=>!q||normPasser(p.name+' '+x.tag+' '+x.titles.join(' ')).includes(q));
       if(!xs.length)continue;const expanded=indexShowAll.has(p.name);
       /* #879: the 40-card cap is now visible, with a per-phase Show all. */
       html.push('<div class="indexSectionTitle">'+esc(p.icon+' '+p.name)+' · '+xs.length+' tags'+(xs.length>40&&!expanded?' · 40 dikha rahe hain — filter karke kam karo':'')+'</div>');
       for(const x of (expanded?xs:xs.slice(0,40))){html.push(card(x));shown++}
       if(xs.length>40&&!expanded)html.push('<button class="btn indexShowAll" type="button" data-index-showall="'+esc(p.name)+'">Saare '+xs.length+' tags dikhao</button>');
     }
   }else{
     html=recentCards();shown=html.filter(x=>x.startsWith('<button')).length;
     if(q){
       const temp=document.createElement('div');temp.innerHTML=html.join('');
       temp.querySelectorAll('.indexCard').forEach(b=>{if(!normPasser(b.textContent).includes(q))b.remove()});
       html=[temp.innerHTML];shown=temp.querySelectorAll('.indexCard').length;
     }
   }
   root.innerHTML=html.join('')||'<div class="muted" style="grid-column:1/-1;padding:18px">Koi milta-julta indexed note nahi.</div>';
   if(stats)stats.textContent=(tab==='services'?'Service/port index':tab==='phases'?'Phase se chhanta index':'Haal ke/pin kiye index')+' · '+shown+' dikhai dene wale items · abhi ke notes se bana';
   root.querySelectorAll('[data-index-tag]').forEach(b=>b.addEventListener('click',()=>openTag(b.dataset.indexTag)));
   root.querySelectorAll('[data-index-showall]').forEach(b=>b.addEventListener('click',()=>{indexShowAll.add(b.dataset.indexShowall);renderIndex()})); /* #879 */
   root.querySelectorAll('[data-index-anchor]').forEach(b=>b.addEventListener('click',()=>{closeIndex();openRef(b.dataset.indexAnchor)}));
   root.querySelectorAll('[data-index-recent]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.indexRecent;closeIndex();if(v.startsWith('tag:'))openTag(v.slice(4));else openRef(v.slice(7))}));
 }
 function syncIndexTabs(){document.querySelectorAll('[data-index-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.classList.contains('active'))))}
 function openIndex(which='services'){tab=which;buildTagIndex();const back=$id('examIndexBackdrop');back?.classList.add('open');if(back&&window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.trap(back,null,{focus:$id('examIndexFilter'),escOwner:true}); /* #431: index owns Esc (#711) */document.querySelectorAll('[data-index-tab]').forEach(b=>b.classList.toggle('active',b.dataset.indexTab===tab));syncIndexTabs();renderIndex()}
 function closeIndex(){const back=$id('examIndexBackdrop');if(back&&window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.release(back);back?.classList.remove('open')}

 function setupIndex(){
   $id('examIndexOpen')?.addEventListener('click',()=>openIndex('services'));
   $id('serviceIndexOpen')?.addEventListener('click',()=>openIndex('services'));
   $id('examIndexClose')?.addEventListener('click',closeIndex);
   $id('examIndexBackdrop')?.addEventListener('click',e=>{if(e.target===$id('examIndexBackdrop'))closeIndex()});
   $id('examIndexFilter')?.addEventListener('input',renderIndex);
   document.querySelectorAll('[data-index-tab]').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.indexTab;document.querySelectorAll('[data-index-tab]').forEach(x=>x.classList.toggle('active',x===b));syncIndexTabs();renderIndex()}));
   /* #965: arrow keys move between index tabs, like the method-tree tabs. */
   document.querySelector('.examIndexTabs')?.addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const tabs=[...document.querySelectorAll('[data-index-tab]')];const i=tabs.findIndex(b=>b.getAttribute('aria-selected')==='true');const n=tabs[(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];e.preventDefault();n.click();n.focus()});
 }

 function loadFatigue(){try{fatigue={...fatigue,...JSON.parse(localStorage.getItem(FATIGUE_STORE)||'{}')}}catch(_){}}
 function saveFatigue(){try{localStorage.setItem(FATIGUE_STORE,JSON.stringify(fatigue))}catch(_){}}
 function fatigueElapsed(){return fatigue.started?Math.max(0,Date.now()-fatigue.started):0}
 function fmt(ms){const m=Math.floor(ms/60000),h=Math.floor(m/60),mm=m%60;return h?String(h)+'h '+String(mm).padStart(2,'0')+'m':String(mm)+'m'}
 function renderFatigue(){
   const clock=$id('fatigueClock'),btn=$id('fatigueReset'),sel=$id('fatigueLimit'),chip=$id('fatigueTopChip');if(!clock)return;
   if(sel)sel.value=String(fatigue.limit??90);
   /* #979: limit 0 means the guard is disabled. */
   if(fatigue.limit===0){clock.textContent='Band hai';clock.className='fatigueClock';if(btn)btn.textContent='Shuru karo';if(chip)chip.hidden=true;fatigueAnnounced=false;return}
   if(!fatigue.started){clock.textContent='Shuru nahi hua';clock.className='fatigueClock';if(btn)btn.textContent='Shuru karo';if(chip)chip.hidden=true;fatigueAnnounced=false;return}
   const elapsed=fatigueElapsed(),ratio=elapsed/((fatigue.limit||90)*60000);
   clock.textContent=fmt(elapsed)+' aakhri break se';clock.className='fatigueClock'+(ratio>=1.35?' bad':ratio>=1?' warn':'');
   if(btn)btn.textContent='Maine break liya';
   /* #821: the guard is also visible in the top bar, not only inside the
      (hidden-by-default) readability panel. */
   if(chip){if(ratio>=1){chip.hidden=false;chip.textContent='Break ka samay — '+fmt(elapsed);if(!fatigueAnnounced){fatigueAnnounced=true;if(typeof toast==='function')toast('Break ka samay — '+fmt(elapsed)+' tumhare aakhri break se')}}else{chip.hidden=true;fatigueAnnounced=false}}
 }
 function setupFatigue(){
   const panel=$id('readabilityPanel');if(!panel||$id('fatigueGuard'))return;
   const g=document.createElement('div');g.id='fatigueGuard';g.className='fatigueGuard';
   g.innerHTML='<div class="readerLabel">Thakaan guard (fatigue guard)</div><div class="fatigueLine"><span id="fatigueClock" class="fatigueClock">Shuru nahi hua</span><select id="fatigueLimit" aria-label="Break yaad dilane ka antar"><option value="0">Band hai</option><option value="60">60 min</option><option value="90">90 min</option><option value="120">120 min</option></select><button class="btn" id="fatigueReset" type="button">Shuru karo</button></div><div class="tiny" style="padding:6px 0 0">Sirf marzi se. Haal ki pass reports baar-baar asal break ki salah deti hain jab dhyaan naya saboot dena band kar de.</div>';
   panel.appendChild(g);
   /* #821: top-bar chip (role=status, hidden until the limit is crossed). */
   if(!$id('fatigueTopChip')){const chip=document.createElement('span');chip.id='fatigueTopChip';chip.className='chip';chip.setAttribute('role','status');chip.hidden=true;document.querySelector('.top')?.append(chip)}
   $id('fatigueReset')?.addEventListener('click',()=>{fatigue.started=Date.now();saveFatigue();renderFatigue()});
   $id('fatigueLimit')?.addEventListener('change',e=>{const v=+e.target.value;fatigue.limit=Number.isFinite(v)?v:90;saveFatigue();renderFatigue()});
   renderFatigue();clearInterval(fatigueTick);fatigueTick=setInterval(renderFatigue,30000);
 }

 function extendPalette(){
   const a=window.OSCP_V26?.actions;if(!Array.isArray(a))return;
   const add=x=>{if(!a.some(y=>y.id===x.id))a.push(x)};
   add({id:'index',icon:'☷',title:'Exam notes index',desc:'Live notes service/port ya phase se dekho',kind:'index',keys:'index service port phase filters notes suchi',run:()=>openIndex('services')});
   add({id:'scanintake',icon:'📥',title:'Scan Intake',desc:'Nmap XML/text yahi parse karke target services import karo',kind:'screen',keys:'scan nmap xml import ports intake scan lao',run:()=>switchView('intakeView')});
   add({id:'output',icon:'👁',title:'Output Analyzer',desc:'Tool badalne se pehle exact tool output ko pehchano',kind:'screen',keys:'output error analyze tool failure read output padho',run:()=>switchView('analyzerView')});
 }

 loadFatigue();
 function start(){
   setupIndex();setupFatigue();extendPalette();
   document.addEventListener('oscp-reference-ready',()=>{buildTagIndex();if($id('examIndexBackdrop')?.classList.contains('open'))renderIndex()});
   document.addEventListener('keydown',e=>{
     if(e.key==='Escape'&&$id('examIndexBackdrop')?.classList.contains('open')){e.preventDefault();e.stopImmediatePropagation();closeIndex();return}
     /* R1 #840: Alt+I is owned by the central router (navigation-reliability.js ALT_ACTIONS). */
   },true);
   try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(
    ['Andar wala favicon',()=>[!!document.querySelector('link[rel="icon"][href^="data:image/svg+xml"]'),'data SVG favicon']],
    ['Live service/phase index',()=>[!!$id('examIndexBackdrop')&&tagIndex instanceof Map,'notes index']],
    ['Thakaan guard',()=>[!!$id('fatigueGuard'),'marzi wala break timer']]
   )}catch(_){}
   window.OSCP_V27={openIndex,closeIndex,renderIndex,tagIndex:()=>new Map(tagIndex),fatigue:()=>({...fatigue})};
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
