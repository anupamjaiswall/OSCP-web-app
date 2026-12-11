(()=>{
 'use strict';
 const root=document.getElementById('referenceRoot'),payload=document.getElementById('referencePayload'),status=document.getElementById('referenceLoading');
 let ready=false,hydratePromise=null,lastError=null;
 const nextTask=()=>new Promise(r=>setTimeout(r,0));
 function finish(){
   if(ready)return true;
   ready=true;lastError=null;window.OSCP_REFERENCE_READY=true;status?.remove();
   /* #732: reference tables scroll horizontally; make the scroll container keyboard-reachable. */
   try{root.querySelectorAll('.reference table').forEach(t=>{t.setAttribute('tabindex','0');t.setAttribute('role','region');t.setAttribute('aria-label','Scroll hone wali reference table')})}catch(_){}
   try{if(typeof prepareCode==='function')prepareCode()}catch(_){}
   document.dispatchEvent(new CustomEvent('oscp-reference-ready'));
   return true;
 }
 function fail(e){
   lastError=e instanceof Error?e:new Error(String(e));window.OSCP_REFERENCE_READY=false;
   console.error('[OSCP] Reference hydration failed',lastError);
   if(status){status.className='card';status.replaceChildren();const b=document.createElement('b');b.textContent='Gehra reference load nahi ho paya.';const d=document.createElement('div');d.className='tiny';d.textContent=String(lastError.message||lastError);status.append(b,d)}
   document.dispatchEvent(new CustomEvent('oscp-reference-failed',{detail:{message:String(lastError.message||lastError)}}));
   return false;
 }
 function decodePayload(){
   const raw=String(payload?.textContent||'').trim();
   if(!raw)throw new Error('Andar rakha reference payload khaali hai.');
   let html='';
   // Raw embed since the 29 Nov 2026 size cut: the build writes the
   // reference HTML straight into the <script type="application/json">
   // block — no JSON string encoding (that cost 17,160 bytes). Old built
   // artifacts used JSON.stringify; accept that form too.
   if(raw.startsWith('"')){
     try{html=JSON.parse(raw)}catch(e){throw new Error('Andar rakha reference payload galat hai: '+String(e?.message||e))}
   }else{
     // The build neutralizes </script (any case) to the fixed lowercase
     // form <\/script, so a plain split restores it exactly.
     html=raw.split('<\\/script').join('</script>');
   }
   if(typeof html!=='string'||!html.trim())throw new Error('Andar rakha reference payload text me nahi khula.');
   return html;
 }
 function appendHtml(html){
   const range=document.createRange();range.selectNodeContents(root);
   root.appendChild(range.createContextualFragment(String(html||'')));
 }
 async function hydrateReferenceOnce(){
   if(ready)return true;
   if(!root||!payload)return fail(new Error('Reference container ya payload gayab hai.'));
   if(status)status.textContent='Gehra reference load ho raha hai…';
   try{
     const html=decodePayload();
     await nextTask();
     appendHtml(html);
     return finish();
   }catch(e){return fail(e)}
 }
 function start(){
   if(ready)return Promise.resolve(true);
   if(hydratePromise)return hydratePromise;
   hydratePromise=hydrateReferenceOnce().finally(()=>{if(!ready)hydratePromise=null});
   return hydratePromise;
 }
 async function waitForAnchor(anchor,{timeout=12000}={}){
   anchor=String(anchor||'').trim();if(!anchor)return null;
   const existing=document.getElementById(anchor);if(existing)return existing;
   const ok=await Promise.race([
     start(),
     new Promise(r=>setTimeout(()=>r(false),Math.max(500,Number(timeout)||12000)))
   ]);
   if(!ok||lastError)return null;
   return document.getElementById(anchor);
 }
 window.OSCP_REFERENCE={start,waitForAnchor,ready:()=>ready,progress:()=>({loaded:ready?1:0,total:1}),error:()=>lastError,knownAnchors:()=>{try{return[...new Set([...(typeof SEARCH_ITEMS!=='undefined'?SEARCH_ITEMS.map(x=>x.anchor):[]),...document.querySelectorAll('[id]')].map(x=>typeof x==='string'?x:x.id))]}catch(_){return[]}}};
 window.OSCP_REFERENCE_READY=false;
 const autoStart=()=>setTimeout(()=>start(),250);
 if(document.readyState==='complete')autoStart();else window.addEventListener('load',autoStart,{once:true});
 setTimeout(()=>{if(!ready&&!hydratePromise)start()},2000);
})();