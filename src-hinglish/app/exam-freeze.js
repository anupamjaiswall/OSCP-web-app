/* Encrypted-backup error handling (NOT the exam freeze: the freeze — no new features before the exam — is a process rule, not enforced by this file). */
(function(){
 if(typeof decryptPayload!=='function'){try{if(typeof globalThis!=='undefined')globalThis.__OSCP_FREEZE_MISSING__=true;if(typeof window!=='undefined')window.__OSCP_FREEZE_MISSING__=true}catch(_){}/* R2-412: never throw at load — a missing core masks the real failure. Surface it in the storage banner + console instead. */try{console.warn('exam-freeze: decryptPayload is not defined — encrypted-backup error handling is inactive; check load order.')}catch(_){}try{const b=document.getElementById('oscpStorageBanner');if(b){b.hidden=false;const t=b.querySelector('[data-oscp-storage-text]');if(t)t.textContent='Encrypted-backup handling band hai (core load nahi hua) — encrypted restore kaam nahi karega. Iske badle secret-free session export karo.'}}catch(_){}return;}
 const base=decryptPayload;
 decryptPayload=async function(container,pass){
  try{return await base(container,pass)}
  catch(e){
   if(e?.name==='OperationError')throw new Error('Passphrase galat hai ya backup file kharab hai.');
   throw e;
  }
 };
})();
