
(()=>{
 'use strict';
 const RECENT_STORE='oscp:recent-nav:v24';
 const MAX_RECENT=10;
 let recent=[];let refEntries=[];let refIndex=0;let raf=0;let baseOpenRef=null;

 function $id(id){return document.getElementById(id)}
 function loadRecent(){try{const a=JSON.parse(localStorage.getItem(RECENT_STORE)||'[]');recent=Array.isArray(a)?a.slice(0,MAX_RECENT):[]}catch(_){recent=[]}}
 function saveRecent(){try{localStorage.setItem(RECENT_STORE,JSON.stringify(recent.slice(0,MAX_RECENT)))}catch(_){}}
 function cleanTitle(s){return String(s||'').replace(/\s+/g,' ').trim().slice(0,90)}
 function searchItem(anchor){try{const items=typeof ensureSearchItems==='function'?ensureSearchItems():(typeof SEARCH_ITEMS!=='undefined'?SEARCH_ITEMS:[]);return Array.isArray(items)&&items.length?items.find(x=>x.anchor===anchor):null}catch(_){return null}}
 function addRecent(entry){
   if(!entry||(!entry.anchor&&!entry.tag))return;
   const key=entry.tag?'t:'+entry.tag:'a:'+entry.anchor;
   recent=[{...entry,key,at:Date.now()},...recent.filter(x=>x.key!==key)].slice(0,MAX_RECENT);saveRecent();renderReaderQuick();
 }
 function addRecentAnchor(anchor){
   const item=searchItem(anchor);
   let title=item?.title;
   if(!title){
     const el=document.getElementById(anchor);
     title=el?.querySelector?.('summary')?.textContent||el?.textContent||anchor;
   }
   addRecent({anchor,title:cleanTitle(title||anchor)});
 }
 function addRecentTag(tag){addRecent({tag:String(tag),title:String(tag)})}

 // Roast #211: the old name `escapeText` lied — it did not escape anything,
 // it only stringified. Renamed to `toText` (stringify only); any value that
 // reaches innerHTML must go through window.OSCP_UTILS.escapeHtml instead.
 // Verified: no call site in this file passed its result to innerHTML
 // (all uses are textContent / title attributes), so the rename is safe.
 function toText(s){return String(s||'')}
 function makeQuickButton(label,title,handler,cls='btn'){
   const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.title=title||label;b.addEventListener('click',handler);return b;
 }
 function renderReaderQuick(){
   const panel=$id('readabilityPanel');if(!panel)return;
   let root=$id('readerQuickAccess');
   if(!root){
     root=document.createElement('div');root.id='readerQuickAccess';root.className='readerGroup';
     panel.appendChild(root);
   }
   root.replaceChildren();
   const title=document.createElement('div');title.className='readerLabel';title.textContent='Quick access';root.appendChild(title);

   const rg=document.createElement('div');rg.className='readerQuickGroup';
   const rh=document.createElement('div');rh.className='readerQuickTitle';
   const rs=document.createElement('span');rs.textContent='Recent';rh.appendChild(rs);
   if(recent.length){rh.appendChild(makeQuickButton('Clear','Clear recent navigation',()=>{recent=[];saveRecent();renderReaderQuick();}));}
   rg.appendChild(rh);
   const rl=document.createElement('div');rl.className='readerQuickList';
   if(!recent.length){const e=document.createElement('div');e.className='readerQuickEmpty';e.textContent='Clicked tags and opened reference sections appear here.';rl.appendChild(e);}
   recent.slice(0,6).forEach(x=>{
     rl.appendChild(makeQuickButton(x.title||x.tag||x.anchor,x.title||'',()=>{
       if(x.tag&&window.OSCP_TAG_LINKS?.goToTag)window.OSCP_TAG_LINKS.goToTag(x.tag);
       else if(x.anchor&&typeof openRef==='function')openRef(x.anchor);
     }));
   });rg.appendChild(rl);root.appendChild(rg);

   const pg=document.createElement('div');pg.className='readerQuickGroup';
   const ph=document.createElement('div');ph.className='readerQuickTitle';ph.textContent='Pinned reference';pg.appendChild(ph);
   const pl=document.createElement('div');pl.className='readerQuickList';
   let pins=[];
   try{pins=(typeof favorites!=='undefined'?favorites:[]).map(a=>searchItem(a)).filter(Boolean)}catch(_){}
   if(!pins.length){const e=document.createElement('div');e.className='readerQuickEmpty';e.textContent='Pin search results or the current reference section.';pl.appendChild(e);}
   pins.slice(0,6).forEach(x=>pl.appendChild(makeQuickButton('★ '+cleanTitle(x.title),x.title,()=>openRef(x.anchor))));
   pg.appendChild(pl);root.appendChild(pg);
 }

 function help(open){
   const back=$id('examHelpBackdrop');if(!back)return;
   back.classList.toggle('open',!!open);
   if(open){if(window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.trap(back,null,{focus:$id('examHelpClose'),escOwner:true}); /* #431: help owns Esc (#711) */}else if(window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.release(back);
 }
 function isEditing(t){const tag=(t?.tagName||'').toLowerCase();return ['input','textarea','select','button'].includes(tag)||t?.isContentEditable}

 function setupHelp(){
   $id('examHelpBtn')?.addEventListener('click',()=>help(!$id('examHelpBackdrop')?.classList.contains('open')));
   $id('examHelpClose')?.addEventListener('click',()=>help(false));
   $id('examHelpBackdrop')?.addEventListener('click',e=>{if(e.target===$id('examHelpBackdrop'))help(false)});
 }

 function buildReferenceEntries(){
   const root=$id('referenceRoot');if(!root)return[];
   const seen=new Set(),out=[];
   /* #855: sections are details[id] + h2[id] not inside a details[id] —
      h3/summary entries duplicated the same anchors under different titles. */
   root.querySelectorAll('details[id],h2[id]').forEach((el,dom)=>{
     if(el.tagName==='H2'&&el.closest('details[id]'))return;
     const anchor=el.id;if(!anchor||seen.has(anchor))return;seen.add(anchor);
     if(window.OSCP_REF_ORDER?.NAV_EXCLUDE?.has(anchor))return;
     const title=el.tagName==='DETAILS'?(el.querySelector('summary')?.textContent||anchor):(el.textContent||anchor);
     const display=window.OSCP_REF_ORDER?.cleanTitle?window.OSCP_REF_ORDER.cleanTitle(title):cleanTitle(title);
     out.push({anchor,title:cleanTitle(display||title),el,dom,
       phase:window.OSCP_REF_ORDER?.phaseOf?window.OSCP_REF_ORDER.phaseOf(anchor):0});
   });
   /* 20 Dec 2026 arrangement audit: prev/next and the section selector
      follow the same canonical phase order as the left index (they used
      raw DOM order and disagreed with the index). Within a phase, DOM
      order is kept. */
   out.sort((a,b)=>(a.phase-b.phase)||(a.dom-b.dom));
   return out;
 }
 function renderRefBreadcrumb(){
   const root=$id('refBreadcrumb'),current=$id('refBreadcrumbCurrent');if(!root||!current)return;
   const entry=refEntries[refIndex];root.hidden=!entry;
   const phaseName=entry&&window.OSCP_REF_ORDER?.PHASES?window.OSCP_REF_ORDER.PHASES[entry.phase]:'';
   current.textContent=entry?((phaseName?phaseName.split(' — ')[0]+' › ':'')+entry.title):'Reference';
 }
 function updatePinButton(){
   const b=$id('refPinCurrent');if(!b||!refEntries.length)return;
   const a=refEntries[refIndex]?.anchor;let on=false;
   try{on=typeof favorites!=='undefined'&&favorites.includes(a)}catch(_){}
   b.textContent=on?'★ Pinned':'☆ Pin';b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Unpin current reference section':'Pin current reference section');
 }
 function renderRefSelect(){
   const sel=$id('refSectionSelect');if(!sel)return;
   sel.replaceChildren();
   refEntries.forEach(x=>{const o=document.createElement('option');o.value=x.anchor;o.textContent=x.title;sel.appendChild(o)});
   if(refEntries[refIndex])sel.value=refEntries[refIndex].anchor;
   const pos=$id('refPosition');if(pos)pos.textContent=refEntries.length?(refIndex+1)+' / '+refEntries.length:'0 / 0';
   /* #853: Prev/Next disable at the ends instead of clamping silently. */
   const prev=$id('refPrev'),next=$id('refNext');
   if(prev){prev.disabled=refIndex<=0;prev.setAttribute('aria-disabled',String(refIndex<=0))}
   if(next){next.disabled=refIndex>=refEntries.length-1;next.setAttribute('aria-disabled',String(refIndex>=refEntries.length-1))}
   renderRefBreadcrumb();updatePinButton();
 }
 function goRefIndex(i){
   if(!refEntries.length)return;
   /* #923: solo mode hides sections — Prev/Next skips hidden ones. */
   const dir=i>=refIndex?1:-1;
   let j=Math.max(0,Math.min(refEntries.length-1,i));
   while(refEntries[j].el?.classList?.contains('refSoloHidden')&&j>0&&j<refEntries.length-1)j+=dir;
   if(refEntries[j].el?.classList?.contains('refSoloHidden'))return;
   refIndex=j;renderRefSelect();
   const a=refEntries[refIndex].anchor;
   if(typeof openRef==='function')openRef(a);
 }
 function syncRefPosition(){
   raf=0;
   const view=$id('referenceView');if(!view?.classList.contains('active')||!refEntries.length)return;
   /* #854: the cutoff uses the navigator's own height, not a hardcoded 62.
      24 Dec 2026 recovery audit (D2): a landed section's top sits at
      html scroll-padding (72px) + the section scroll-margin (188px) =
      260px, well below the old cutoff (topbar 56 + navigator 108 =
      164px), so the bar kept naming the previous section until the
      user scrolled ~120px. The cutoff must cover the landing offset. */
   const navH=$id('refNavigator')?.getBoundingClientRect().height||62;
   const landingOffset=(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)+(refEntries[0]?.el?parseFloat(getComputedStyle(refEntries[0].el).scrollMarginTop)||0:0);
   const cutoff=Math.max((document.querySelector('.top')?.getBoundingClientRect().bottom||62)+navH,landingOffset+4);
   /* Entries are in canonical phase order, not DOM order, so pick the
      section whose top is closest above the cutoff instead of breaking
      at the first section below it. */
   let best=refIndex,bestTop=-Infinity;
   for(let i=0;i<refEntries.length;i++){
     if(refEntries[i].el?.classList?.contains('refSoloHidden'))continue; /* #923 */
     const top=refEntries[i].el.getBoundingClientRect().top;
     if(top<=cutoff&&top>bestTop){bestTop=top;best=i}
   }
   if(best!==refIndex){refIndex=best;renderRefSelect();}
 }
 function scheduleRefSync(){if(!raf)raf=requestAnimationFrame(syncRefPosition)}
 function setupReferenceNavigator(){
   const view=$id('referenceView'),root=$id('referenceRoot');if(!view||!root)return;
   if($id('refNavigator')){refEntries=buildReferenceEntries();refIndex=Math.min(refIndex,Math.max(0,refEntries.length-1));renderRefSelect();return}
   refEntries=buildReferenceEntries();
   const nav=document.createElement('div');nav.id='refNavigator';nav.className='noPrint';nav.setAttribute('role','navigation');nav.setAttribute('aria-label','Reference section navigation');
   nav.innerHTML='<div class="refBreadcrumb" id="refBreadcrumb" aria-label="Reference breadcrumb"><button class="refCrumbHome refAdvancedOnly" id="refBreadcrumbHome" type="button">Reference</button><span class="refAdvancedOnly" aria-hidden="true">›</span><span id="refBreadcrumbCurrent" aria-current="location" hidden>Reference</span><button class="btn refMinimiseGhost" id="refNavToggle" type="button" aria-controls="refNavigator"></button></div><button class="btn" id="refPrev" type="button" title="Previous reference section" aria-label="Previous reference section">←</button><select id="refSectionSelect" aria-label="Reference section"></select><button class="btn" id="refNext" type="button" title="Next reference section" aria-label="Next reference section">→</button><button class="btn refNavSecondary refAdvancedOnly" id="refPinCurrent" type="button" aria-pressed="false">☆ Pin</button><span class="refPos refNavSecondary refAdvancedOnly" id="refPosition" aria-live="polite"></span>';
   root.parentNode.insertBefore(nav,root);
   renderRefSelect();
   /* 19 Dec 2026 (user: section navigator bar bhi minimise hona chahiye):
      collapses breadcrumb/prev/select/next/Pin/Solo/counter to a slim
      strip; find bar keeps its own minimise; nav state untouched. */
   const setNavMinimised=(min,focus=false)=>{if(min)document.documentElement.dataset.refNavMinimised='1';else delete document.documentElement.dataset.refNavMinimised;try{localStorage.setItem('oscp:ref-nav-minimised:v1',min?'1':'0')}catch(_){}const tg=$id('refNavToggle');if(tg){tg.textContent=min?'+ Section bar':'− Minimise section bar';tg.setAttribute('aria-expanded',String(!min));tg.setAttribute('aria-label',min?'Show section navigator bar':'Minimise section navigator bar');if(focus)tg.focus()}return min};
   setNavMinimised(document.documentElement.dataset.refNavMinimised==='1');
   $id('refNavToggle')?.addEventListener('click',()=>setNavMinimised(document.documentElement.dataset.refNavMinimised!=='1',true));
   window.OSCP_REF_NAV={setMinimised:setNavMinimised,isMinimised:()=>document.documentElement.dataset.refNavMinimised==='1'};
   $id('refBreadcrumbHome')?.addEventListener('click',()=>{refIndex=0;renderRefSelect();$id('referenceView')?.scrollIntoView({block:'start',behavior:'instant'})});
   $id('refPrev')?.addEventListener('click',()=>goRefIndex(refIndex-1));
   $id('refNext')?.addEventListener('click',()=>goRefIndex(refIndex+1));
   $id('refSectionSelect')?.addEventListener('change',e=>{
     const i=refEntries.findIndex(x=>x.anchor===e.target.value);if(i>=0)goRefIndex(i);
   });
   $id('refPinCurrent')?.addEventListener('click',()=>{
     const a=refEntries[refIndex]?.anchor;if(!a)return;
     try{if(typeof toggleFavorite==='function'){toggleFavorite(a);updatePinButton();renderReaderQuick();}}catch(_){}
   });
   nav.addEventListener('keydown',e=>{
     if(e.target?.tagName==='SELECT')return;
     if(e.key==='ArrowLeft'){e.preventDefault();goRefIndex(refIndex-1)}
     else if(e.key==='ArrowRight'){e.preventDefault();goRefIndex(refIndex+1)}
     else if(e.key==='Home'){e.preventDefault();goRefIndex(0)}
     else if(e.key==='End'){e.preventDefault();goRefIndex(refEntries.length-1)}
   });
   addEventListener('scroll',scheduleRefSync,{passive:true});addEventListener('resize',scheduleRefSync,{passive:true});
 }

 function setupOpenTracking(){
   try{
     if(typeof openRef==='function'){
       baseOpenRef=openRef;
       openRef=function(anchor){
         addRecentAnchor(anchor);
         const done=baseOpenRef(anchor);
         /* D2: name the landed section in the bar immediately, even if
            the scroll-sync cutoff geometry shifts again. */
         Promise.resolve(done).then(ok=>{
           if(ok===false)return;
           const i=refEntries.findIndex(x=>x.anchor===anchor);
           if(i>=0&&i!==refIndex){refIndex=i;renderRefSelect();}
         }).catch(()=>{});
         return done;
       };
     }
   }catch(_){}
   document.addEventListener('click',e=>{
     const tag=e.target?.closest?.('.tagRefLink')?.dataset?.tagRef;if(tag)addRecentTag(tag);
   },true);
 }

 function setupSearchKeys(){
   const input=$id('globalSearch');if(!input)return;
   const hint=document.createElement('div');hint.className='searchKeyboardHint';hint.textContent='Tip: Enter opens the top-ranked result · ↓ moves into results · ↑ returns to search · / focuses search.';
   $id('searchStats')?.insertAdjacentElement('beforebegin',hint); /* #967: above the live stats line, so it is not re-read with every keystroke */
   input.addEventListener('keydown',e=>{
     if(e.key==='Enter'){
       const q=input.value.trim();if(!q)return;
       e.preventDefault();
       if(/^\[[A-Z0-9_-]+(?::[A-Z0-9_.-]+)+\]$/.test(q)){if(window.OSCP_TAG_LINKS?.goToTag){window.OSCP_TAG_LINKS.goToTag(q);return}if(typeof toast==='function')toast('Tag links unavailable — try a plain term instead of '+q);return;}
       /* 25 Dec 2026 Enter race: the 120ms debounce may not have rendered
          this query yet — render synchronously first so Enter opens THIS
          query's top hit, never the previous query's. Below the relevance
          floor there is no [data-open], so Enter opens nothing. */
       if(q!==window.__oscpRenderedQuery){try{if(typeof switchView==='function'&&!document.getElementById('searchView')?.classList.contains('active'))switchView('searchView');window.renderSearch(q)}catch(_){}}
       document.querySelector('#searchResults [data-open]')?.click();
     }else if(e.key==='ArrowDown'){
       const first=document.querySelector('#searchResults [data-open]');if(first){e.preventDefault();first.focus();}
     }else if(e.key==='ArrowUp'){
       const all=[...document.querySelectorAll('#searchResults [data-open]')];if(all.length){e.preventDefault();all[all.length-1].focus();}
     }
   });
   document.addEventListener('keydown',e=>{
     const b=e.target?.closest?.('#searchResults [data-open]');if(!b||!['ArrowDown','ArrowUp'].includes(e.key))return;
     const all=[...document.querySelectorAll('#searchResults [data-open]')];const i=all.indexOf(b);if(i<0)return;
     e.preventDefault();if(e.key==='ArrowUp'&&i===0){input.focus();return}all[(i+(e.key==='ArrowDown'?1:-1)+all.length)%all.length]?.focus();
   });
 }

 loadRecent();
 function start(){
   setupHelp();setupOpenTracking();setupReferenceNavigator();setupSearchKeys();renderReaderQuick();
   document.addEventListener('oscp-reference-ready',()=>{setupReferenceNavigator();renderReaderQuick();});
   document.addEventListener('keydown',e=>{
     if(e.key==='Escape'&&$id('examHelpBackdrop')?.classList.contains('open')){e.preventDefault();e.stopImmediatePropagation();help(false);return;}
     if(!isEditing(e.target)&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key==='?'){e.preventDefault();help(!$id('examHelpBackdrop')?.classList.contains('open'));}
   },true);
   try{
     if(typeof V16_SELF_TESTS!=='undefined'){
       V16_SELF_TESTS.push(
         ['Reference navigator',()=>[!!$id('refNavigator')&&refEntries.length>20,refEntries.length+' sections']],
         ['Recent and pinned quick access',()=>[!!$id('readerQuickAccess'),'reader quick access']],
         ['Keyboard help overlay',()=>[!!$id('examHelpBackdrop')&&!!$id('examHelpBtn'),'help overlay']],
         ['Search Enter shortcut',()=>[!!$id('globalSearch'),'search keyboard']]
       );
     }
   }catch(_){}
   window.OSCP_V24={recent:()=>[...recent],help,renderReaderQuick,refEntries:()=>refEntries.map(x=>({anchor:x.anchor,title:x.title}))};
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();