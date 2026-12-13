/* V34.54: parser-safe storage and saved-state guard.
   Installs an in-memory localStorage fallback before core boot, then owns the
   defensive JSON/shape/read/write helpers consumed by the legacy core and later
   modules. Keep this module ahead of src/app/core-app.js in the template. */
(function(){
  let storage=null;
  try{storage=window.localStorage;}catch(_){}
  if(storage){
    window.__OSCP_STORAGE_PERSISTENT__=true;
    return;
  }
  const mem=new Map();let memBytes=0;const MEM_CAP=5*1024*1024; /* #677: bound the fallback — refuse writes past the 5 MB planning budget (UTF-8), like real storage */
  const bl=s=>{try{return new TextEncoder().encode(String(s)).length}catch(_){return String(s).length}}; /* R2-481: UTF-8 bytes, same as the meter */
  const fallback={
    getItem:k=>mem.has(String(k))?mem.get(String(k)):null,
    setItem:(k,v)=>{const key=String(k),val=String(v),old=mem.has(key)?bl(mem.get(key)):0;if(memBytes-old+bl(val)>MEM_CAP){if(!window.__OSCP_STORAGE_FALLBACK_FULL__){window.__OSCP_STORAGE_FALLBACK_FULL__=true;console.warn('[OSCP] In-memory storage fallback is full (5 MB planning budget) — further writes refused; export a backup now.')}return}memBytes+=bl(val)-old;mem.set(key,val);},
    removeItem:k=>{const key=String(k);if(mem.has(key)){memBytes-=bl(mem.get(key));mem.delete(key);}},
    clear:()=>{mem.clear();memBytes=0;},
    key:i=>Array.from(mem.keys())[i]??null,
    get length(){return mem.size;}
  };
  try{Object.defineProperty(window,'localStorage',{value:fallback,configurable:true});}catch(_){window.__OSCP_STORAGE_FALLBACK_FAILED__=true;}
  window.__OSCP_STORAGE_PERSISTENT__=false;
})();

/* Boot-resilience: one malformed localStorage value must never white-screen the exam console. */
window.__OSCP_CORRUPT_STORAGE__=window.__OSCP_CORRUPT_STORAGE__||[];
/* #531: a crashed preflight probe leaves a junk oscp_v16_preflightProbe_*
   key (the probe removes it only on the happy path). Sweep stale ones at
   boot, before the probe runs again, so crashes cannot accumulate keys
   that the storage meter then counts against the 5 MB planning budget (UTF-8). */
try{
  const junk=[];
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('oscp_v16_preflightProbe_')===0)junk.push(k)}
  junk.forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
}catch(e){}
function safeStoredJSON(key,fallback){
 try{
  const raw=localStorage.getItem(key);
  if(raw===null||raw==='')return fallback;
  return JSON.parse(raw);
 }catch(e){
  if(!window.__OSCP_CORRUPT_STORAGE__.includes(key))window.__OSCP_CORRUPT_STORAGE__.push(key);
  console.warn('[OSCP] Ignoring malformed saved state:',key,e);
  return fallback;
 }
}
function safeStoredArray(key){
 const value=safeStoredJSON(key,[]);
 if(Array.isArray(value))return value;
 if(!window.__OSCP_CORRUPT_STORAGE__.includes(key+':shape'))window.__OSCP_CORRUPT_STORAGE__.push(key+':shape');
 console.warn('[OSCP] Ignoring wrong-shaped saved array:',key);
 return [];
}
function safeStoredRecord(key,fallback={},opts){
 /* 13 Dec 2026: an absent key is not wrong-shaped. safeStoredRecord(key,null)
    used to warn on every fresh profile (renderSubmission restore check)
    because the null fallback itself failed the object test. */
 try{const raw=localStorage.getItem(key);if(raw===null||raw==='')return fallback}catch(_){}
 const value=safeStoredJSON(key,fallback);
 if(value&&typeof value==='object'&&!Array.isArray(value))return value;
 if(!(opts&&opts.quiet)){
  if(!window.__OSCP_CORRUPT_STORAGE__.includes(key+':shape'))window.__OSCP_CORRUPT_STORAGE__.push(key+':shape');
  console.warn('[OSCP] Ignoring wrong-shaped saved object:',key);
 }
 return fallback;
}
let __oscpStorageWriteWarned=false;
function safeStoreSet(key,value){
 try{localStorage.setItem(key,value);return true}catch(e){
  console.error('[OSCP] Browser storage write failed:',key,e);
  if(!__oscpStorageWriteWarned){__oscpStorageWriteWarned=true;setTimeout(()=>{if(typeof toast==='function')toast('Browser storage me likhna fail ho gaya — abhi encrypted/session backup export karo; local state save nahi reh sakta.')},0)}
  try{renderStorageBanners()}catch(_){}const sw=document.getElementById('v16StorageWarning');if(sw){sw.style.display='block';const heading=document.createElement('b');heading.textContent='⚠ Browser storage me likhna fail ho gaya.';const detail=document.createElement('div');detail.className='tiny';detail.textContent='Quota ya browser storage ki rok ki wajah se save nahi ho paya. Abhi encrypted/session backup export karo; is tab ka haal saved haal se naya ho sakta hai.';sw.replaceChildren(heading,detail)}
  return false;
 }
}
function safeStoreGet(key,fallback=''){
 try{const v=localStorage.getItem(key);return v===null?fallback:v}catch(e){
  if(!window.__OSCP_CORRUPT_STORAGE__.includes(key+':unavailable'))window.__OSCP_CORRUPT_STORAGE__.push(key+':unavailable');
  console.warn('[OSCP] Browser storage read failed:',key,e);return fallback;
 }
}
function safeStoreRemove(key){try{localStorage.removeItem(key);return true}catch(e){console.warn('[OSCP] Browser storage remove failed:',key,e);return false}}

/* Roast #20/#22: surface storage problems in the UI, not just the console.
   #20 — a persistent top-bar banner on EVERY view while storage is
   unavailable (private/incognito or a write failure). #22 — malformed saved
   state is listed by key with "view raw value / restore from backup".
   Null-safe: the storage-guard vm tests stub document.getElementById to
   null and have no addEventListener — every DOM touch is guarded. */
function corruptStorageKeys(){
  const list=window.__OSCP_CORRUPT_STORAGE__||[];
  return [...new Set(list.map(String))];
}
function renderStorageBanners(){
  if(typeof document==='undefined'||typeof document.getElementById!=='function')return false;
  const banner=document.getElementById('oscpStorageBanner');
  const unavailable=window.__OSCP_STORAGE_PERSISTENT__===false||window.__OSCP_STORAGE_FALLBACK_FAILED__===true||window.__oscpStorageWriteWarned===true;
  if(banner){
    if(unavailable){
      banner.hidden=false;
      const text=banner.querySelector('[data-oscp-storage-text]');
      if(text)text.textContent='Browser storage nahi mil raha — state sirf memory me hai aur tab band hote hi chala jayega. Abhi backup export karo.';
    }else{
      /* Do not hide a one-time migration notice that state-migration.js
         is showing in the same banner. */
      let migrationPending=false;
      try{migrationPending=!!localStorage.getItem('oscp_v16_migrated_notice')}catch(e){}
      if(!migrationPending)banner.hidden=true;
    }
  }
  const panel=document.getElementById('oscpCorruptPanel');
  const keys=corruptStorageKeys();
  if(panel){
    if(!keys.length){panel.hidden=true;panel.replaceChildren();return true}
    panel.hidden=false;
    panel.replaceChildren();
    const head=document.createElement('div');
    head.className='oscpCorruptHead';
    const title=document.createElement('b');
    title.textContent='Recover ho gaya — '+keys.length+' kharab saved-state entr'+(keys.length===1?'y':'ies')+' mili; safe defaults use hue.';
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='btn';dismiss.textContent='Band karo';
    dismiss.addEventListener('click',()=>{window.__OSCP_CORRUPT_STORAGE__=[];renderStorageBanners()});
    head.append(title,dismiss);panel.append(head);
    for(const key of keys){
      const row=document.createElement('div');row.className='oscpCorruptRow';
      const name=document.createElement('code');name.textContent=key;
      const viewBtn=document.createElement('button');viewBtn.type='button';viewBtn.className='btn';viewBtn.textContent='Raw value dekho';
      const raw=document.createElement('pre');raw.className='oscpCorruptRaw';raw.hidden=true;
      viewBtn.addEventListener('click',()=>{
        if(raw.hidden){let v='';try{v=localStorage.getItem(key.replace(/:shape$/,''))||'(koi raw value saved nahi hai)'}catch(e){v='(storage padhna fail ho gaya)'}if(/targets|credentials|settings/.test(key))v=String(v).replace(/"(secret|creds|PASSWORD)"\s*:\s*"[^"]*"/g,'"$1":"[redacted]"');raw.textContent=String(v).slice(0,2000);raw.hidden=false;viewBtn.textContent='Raw value chhupao'}
        else{raw.hidden=true;viewBtn.textContent='Raw value dekho'}
      });
      const restoreBtn=document.createElement('button');restoreBtn.type='button';restoreBtn.className='btn';restoreBtn.textContent='Backup se restore karo';
      restoreBtn.addEventListener('click',()=>{try{if(typeof switchView==='function')switchView('sessionView')}catch(e){}const imp=document.getElementById('importSession');if(imp)imp.focus();});
      row.append(name,viewBtn,restoreBtn,raw);panel.append(row);
    }
  }
  return true;
}
window.OSCP_STORAGE_GUARD=Object.freeze({corruptKeys:corruptStorageKeys,renderBanners:renderStorageBanners});
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  document.addEventListener('DOMContentLoaded',()=>{renderStorageBanners();setTimeout(renderStorageBanners,500)},{once:true});
}

/* R2-417: a storage event means ANOTHER tab changed shared state (own-tab
   writes never fire it). Name the key at risk; reload, or keep working
   here and export a backup before the next save overwrites it. */
window.addEventListener('storage',e=>{
 if(!e||!String(e.key||'').startsWith('oscp_v16_'))return;
 const atRisk=['oscp_v16_targets','oscp_v16_evidenceTimer','oscp_v16_stuckTimer','oscp_v16_examClock'];
 if(!atRisk.includes(e.key))return;
 window.__OSCP_TAB_CONFLICT__={key:e.key,at:Date.now()};
 try{console.warn('[OSCP] Another tab changed '+e.key+' — reload to use its state, or keep working here and export a backup before saving.')}catch(_){}
 try{if(typeof toast==='function')toast('Doosre tab ne '+e.key.replace('oscp_v16_','')+' badal diya — reload karo, ya apna wala rakho aur pehle backup export karo.')}catch(_){}
});
