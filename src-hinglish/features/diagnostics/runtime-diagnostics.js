/* V34.28: bounded runtime error log + on-demand diagnostics + event-driven multi-tab warning. */
(()=>{
 'use strict';
 const ERROR_KEY='oscp:runtime-errors:v34';
 const TAB_KEY='oscp:tab-claim:v34';
 const MAX_ERRORS=30;
 const MAX_AGE_MS=14*24*60*60*1000; /* retained clues expire after 14 days */
 const sessionKeys=new Set(); /* errors seen since this page load — the chip counts these only */
 const TAB_ID=(globalThis.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(36).slice(2);
 let errors=loadErrors(),conflict=null,dismissedTabId=null,lastClaim=0;
 const $id=id=>document.getElementById(id);
 const clean=(v,max=420)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
 function safeSet(key,value){try{localStorage.setItem(key,value);return true}catch(_){return false}}
 function loadErrors(){try{const x=JSON.parse(localStorage.getItem(ERROR_KEY)||'[]');if(!Array.isArray(x))return[];const cutoff=Date.now()-MAX_AGE_MS;return x.filter(e=>e&&typeof e==='object'&&+e.at>cutoff).slice(-MAX_ERRORS)}catch(_){return[]}}
 function persistErrors(){safeSet(ERROR_KEY,JSON.stringify(errors.slice(-MAX_ERRORS)))}
 function record(kind,message,source='',line=0,col=0){
   /* 13 Dec 2026: dedupe identical errors (count repeats instead of
      stacking rows) and remember which ones happened this session.
      The chip used to show every retained error ever captured in the
      profile, so old errors from earlier builds sat in the top bar
      forever as if they were current ("14 runtime errors"). */
   const entry={at:Date.now(),kind:clean(kind,24),message:clean(message)||'Anjaan runtime error',source:clean(source,180),line:+line||0,col:+col||0,count:1};
   const key=entry.kind+'|'+entry.message+'|'+entry.source+'|'+entry.line;
   sessionKeys.add(key);
   const existing=errors.find(e=>e.kind===entry.kind&&e.message===entry.message&&e.source===entry.source&&e.line===entry.line);
   if(existing){existing.at=entry.at;existing.count=(+existing.count||1)+1}
   else errors.push(entry);
   errors=errors.slice(-MAX_ERRORS);persistErrors();
   updateErrorChip(); /* #872: count only — the list itself is not re-rendered from the error handler. */
 }
 function sessionErrorCount(){return sessionKeys.size}
 /* #872: a top-bar chip with the error count (no error text) that opens diagnostics. */
 function updateErrorChip(){
   let chip=$id('runtimeErrorChip');
   if(!chip){chip=document.createElement('button');chip.id='runtimeErrorChip';chip.type='button';chip.className='chip';chip.title='Runtime errors — Session diagnostics kholo';chip.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});document.querySelector('.top')?.append(chip)}
   const n=sessionErrorCount();chip.hidden=!n;chip.textContent='⚠ '+n+' runtime error'+(n===1?'':'s');
 }
 window.addEventListener('error',e=>{
   /* Resource-load failures arrive with no message and the element as
      target; label them with what failed instead of "unknown". */
   const t=e.target;
   if(t&&t!==window&&t.tagName){const src=t.src||t.href||'';record('resource',t.tagName.toLowerCase()+' failed to load'+(src?': '+String(src).split('/').pop().slice(0,80):''));return}
   record('error',e.message,e.filename,e.lineno,e.colno);
 },true);
 window.addEventListener('unhandledrejection',e=>{const r=e.reason;record('rejection',r instanceof Error?r.message:(typeof r==='string'?r:JSON.stringify(r??'Bina handle ki rejection')))});
 function diagnosticPayload(){return{build:window.OSCP_BUILD||null,bootHealth:window.OSCP_BOOT_HEALTH||null,freezeMissing:!!(typeof window!=='undefined'&&window.__OSCP_FREEZE_MISSING__),capturedAt:new Date().toISOString(),examStart:(()=>{try{return typeof examClock!=='undefined'&&examClock?.start?examClock.start:JSON.parse(localStorage.getItem('oscp_v16_examClock')||'{}').start||''}catch(_){return''}})(),activeTargetId:(()=>{try{return typeof activeTargetId!=='undefined'?activeTargetId||'':JSON.parse(localStorage.getItem('oscp_v16_activeTarget')||'null')||''}catch(_){return''}})(),activeView:(()=>{try{return document.querySelector('section.view.active')?.id||location.hash||''}catch(_){return''}})(),runtimeErrors:[...errors],multiTabConflict:conflict,storageRecoveryCount:Array.isArray(window.__OSCP_CORRUPT_STORAGE__)?window.__OSCP_CORRUPT_STORAGE__.length:0}}
 function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
 function renderErrors(){
   const root=$id('runtimeErrorList');if(!root)return;root.setAttribute('role','list');root.replaceChildren(); /* #884: errors are a list, not loose divs */
   if(!errors.length){root.appendChild(make('div','muted','Is browser profile me koi runtime error pakda nahi gaya.'));return}
   for(const e of [...errors].reverse()){const row=make('div','runtimeDiagError');row.setAttribute('role','listitem');row.appendChild(make('span','type',e.kind));const loc=e.source?(' · '+e.source.split('/').pop()+(e.line?':'+e.line:'')):'';row.appendChild(make('span','msg',e.message+loc+((+e.count||1)>1?' (×'+e.count+')':'')));const at=make('span','at',new Date(e.at).toLocaleString());at.title=new Date(e.at).toISOString();row.appendChild(at);root.appendChild(row)} /* #884: timestamp carries its ISO/UTC form as a title */
 }
 function render(){
   const build=$id('runtimeDiagBuild'),err=$id('runtimeDiagErrorCount'),tab=$id('runtimeDiagTabStatus'),warn=$id('multiTabWarning'),warnText=$id('multiTabWarningText');
   if(build)build.textContent='Build '+(window.OSCP_BUILD?.label||'build?')+' · '+(window.OSCP_BUILD?.version||'unknown'); /* #846: label the build version as a build, not a date */
   if(err)err.textContent=errors.length?errors.length+' rakhe hue runtime error'+(errors.length===1?'':'s')+' (is session me '+sessionErrorCount()+')':'Koi rakha hua runtime error nahi';
   if(tab)tab.textContent=conflict?('Doosra tab/window active tha, samay '+new Date(conflict.at).toLocaleTimeString()):'Is session me koi doosra tab/window nahi dikha';
   if(warn){warn.hidden=!conflict;if(warnText&&conflict)warnText.textContent='Doosra OSCP Exam OS tab/window '+new Date(conflict.at).toLocaleTimeString()+' par active ho gaya. Exam state do tabs me badalne se bacho.'}
   renderErrors();updateErrorChip();
 }
 function claim(reason,force){const now=Date.now();if(!force&&now-lastClaim<900)return;lastClaim=now;safeSet(TAB_KEY,JSON.stringify({id:TAB_ID,at:now,reason:clean(reason,30),build:window.OSCP_BUILD?.version||''}))}
 window.addEventListener('storage',e=>{if(e.key!==TAB_KEY||!e.newValue)return;try{const x=JSON.parse(e.newValue);if(x&&x.id&&x.id!==TAB_ID&&x.id!==dismissedTabId&&document.visibilityState==='visible'){conflict={id:x.id,at:+x.at||Date.now(),reason:clean(x.reason,30),build:clean(x.build,30)};queueMicrotask(render)}}catch(_){}});
 window.addEventListener('focus',()=>claim('focus'));
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')claim('visible')});
 function start(){
   $id('runtimeDiagRefresh')?.addEventListener('click',()=>{claim('manual-refresh',true);render()});
   $id('runtimeDiagClear')?.addEventListener('click',()=>{if(!confirm('Rakha hua runtime error log saaf kar dein?'))return;errors=[];sessionKeys.clear();persistErrors();render()});
   $id('runtimeDiagCopy')?.addEventListener('click',async()=>{const text=JSON.stringify(diagnosticPayload(),null,2);const ok=typeof copyText==='function'?await copyText(text):false;if(typeof setCopyStatus==='function')setCopyStatus($id('runtimeDiagCopy'),ok,'Diagnostics copy ho gaye','Copy ruk gaya');if(typeof toast==='function')toast(ok?'Diagnostics copy ho gaye':'Copy ruk gaya')});
   /* #871: dismiss sticks for this session — the dismissed tab id is
      remembered, so its next claim does not re-raise the warning. */
   $id('multiTabDismiss')?.addEventListener('click',()=>{dismissedTabId=conflict?.id||null;conflict=null;render()});
   claim('startup',true);render();
   try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(['V34 runtime diagnostics',()=>[!!$id('runtimeDiagSummary')&&typeof diagnosticPayload==='function','diagnostics panel']],['V34 multi-tab warning',()=>[!!$id('multiTabWarning'),'event par chalne wali tab warning']])}catch(_){}
   window.OSCP_RUNTIME_DIAGNOSTICS={errors:()=>[...errors],sessionErrorCount,payload:diagnosticPayload,render,claim,record}; /* #906: record is exposed so failed openRef calls can surface here */
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();