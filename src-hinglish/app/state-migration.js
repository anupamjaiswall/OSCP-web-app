
/* Boot migration: fill missing current keys from the newest older OSCP state.
   A single current setting must not suppress migration of older targets/credentials.
   Roast #23: every migrated record is validated against the current schema
   before it is copied — a corrupt/partial old backup must not populate
   current state with stale targets. What was migrated (and what was skipped)
   is logged, and a one-time "migrated X targets from vY" notice is shown. */
function olderOSCPStoragePrefixes(keys,currentVersion=16){
 const versions=[...new Set((keys||[]).map(k=>{const m=String(k||'').match(/^oscp_v(\d+)_/);return m?Number(m[1]):null}).filter(v=>Number.isInteger(v)&&v>0&&v<currentVersion))];
 return versions.sort((a,b)=>b-a).map(v=>`oscp_v${v}_`);
}
/* Minimal current-schema validation for migrated values. Array keys must
   hold arrays of records with string ids; record keys must hold objects;
   everything else must at least be valid JSON. Unknown keys are copied
   only if they parse — never a raw string that JSON.parse rejects. */
function oscpMigrationRecordValid(keySuffix,raw){
 try{
  const value=JSON.parse(raw);
  if(/^(targets|credentials|evidenceVault|favorites)$/.test(keySuffix)){
    if(!Array.isArray(value))return{ok:false,reason:'array hona chahiye tha'};
    if(keySuffix==='targets'&&value.some(x=>!x||typeof x!=='object'||!String(x.id||'').trim()))return{ok:false,reason:'target entry me id nahi hai'};
    if(keySuffix==='targets'&&value.some(x=>x.role&&!['linux','windows','ad','ad-member','dc','pivot','web','standalone','unknown','other'].includes(String(x.role))))return{ok:false,reason:'target ka role pehchana nahi gaya'};
    if(keySuffix==='targets'&&value.some(x=>x.ip!==undefined&&x.ip!==null&&x.ip!==''&&!/^[A-Za-z0-9._:%\[\]-]+$/.test(String(x.ip))))return{ok:false,reason:'target ka ip/host galat format me hai'};
    if(keySuffix==='credentials'&&value.some(x=>!x||typeof x!=='object'||!String(x.id||'').trim()))return{ok:false,reason:'credential entry me id nahi hai'};
    return{ok:true};
  }
  if(/^(settings|boardConfig|examClock|guardConfig|expertPrefs|preflight|revertState|submissionState|adWinningSteps)$/.test(keySuffix)){
    if(!value||typeof value!=='object'||Array.isArray(value))return{ok:false,reason:'object hona chahiye tha'};
    if(keySuffix==='guardConfig'&&value.entries!==undefined&&!Array.isArray(value.entries))return{ok:false,reason:'guardConfig.entries array hona chahiye'};
    if(keySuffix==='expertPrefs'&&((value.rotation!==undefined&&!Number.isFinite(+value.rotation))||(value.break!==undefined&&!Number.isFinite(+value.break))))return{ok:false,reason:'expertPrefs me rotation/break numbers nahi hain'};
    return{ok:true};
  }
  return{ok:true};
 }catch(e){return{ok:false,reason:'galat JSON: '+e.message}}
}
/* #532: only an allowlist of known suffixes migrates. Any other oscp_vN_*
   key is logged as skipped, not copied on "parses as JSON" alone — a stale,
   experimental or corrupt key from an old version must not land in current
   storage unchecked. */
const OSCP_MIGRATION_ALLOWLIST=new Set(['targets','credentials','evidenceVault','favorites','settings','boardConfig','examClock','guardConfig','expertPrefs','preflight','revertState','submissionState','activeTarget','evidenceTimer','stuckTimer','stuckLog','bankChecklist','credTested','lastExamStart','last_view','view_scrolls','advanced_mode','windowsStrategy','adFastPath','adEdgePlanner','credentialRoute','rubeusRoute','examRuleLock','accessLadder','linuxStrategy','adWinningSteps','freshness','preExam','lastExternalBackup','backupFreshMinutes','autosnapshots','lastSnapshotAt']);
try{
 const keys=[];for(let i=0;i<localStorage.length;i++)keys.push(localStorage.key(i));
 const sources=olderOSCPStoragePrefixes(keys,16),migrated=[];
 const log={migrated:[],skipped:[],at:new Date().toISOString()};
 for(const source of sources){
  let used=false;
  for(const k of keys.filter(k=>k&&k.startsWith(source))){
   const nk='oscp_v16_'+k.slice(source.length);
   if(localStorage.getItem(nk)!==null)continue;
   const suffix=k.slice(source.length);
   if(!OSCP_MIGRATION_ALLOWLIST.has(suffix)){log.skipped.push({key:k,reason:'unknown suffix — migrate nahi hua (allowlist)'});continue}
   const raw=localStorage.getItem(k);
   const check=oscpMigrationRecordValid(suffix,raw);
   if(!check.ok){log.skipped.push({key:k,reason:check.reason});continue}
   localStorage.setItem(nk,raw);try{localStorage.removeItem(k)}catch(e){}used=true;
   log.migrated.push({from:k,to:nk});
  }
  if(used)migrated.push(source.replace(/_$/,''));
 }
 /* #525: oscp_v16_migrated_from was written and never read — the one-time
    notice below already carries the source versions, derived from the
    migration log. Do not write the redundant key; remove any stale copy. */
 try{localStorage.removeItem('oscp_v16_migrated_from')}catch(e){}
 if(log.migrated.length||log.skipped.length){
  try{localStorage.setItem('oscp_v16_migration_log',JSON.stringify(log))}catch(e){}
  window.__OSCP_MIGRATION_LOG__=log;
  /* One-time notice: targets actually migrated, from which version. */
  try{
   const targetCount=log.migrated.filter(x=>/^(oscp_v16_targets)$/.test(x.to)).length;
   if(!localStorage.getItem('oscp_v16_migrated_notice_dismissed')){
    const notice={
     text:'Saved state migrate ho gaya, source: '+migrated.join(', ')+' ('+log.migrated.length+' record'+(log.migrated.length===1?'':'')+(targetCount?', targets bhi shamil':'')+(log.skipped.length?'; '+log.skipped.length+' galat record'+(log.skipped.length===1?'':'')+' chhod diye':'')+'). Exam se pehle apne targets/credentials check kar lo.',
     at:Date.now()
    };
    localStorage.setItem('oscp_v16_migrated_notice',JSON.stringify(notice));
   }
  }catch(e){}
 }
}catch(e){}
/* Render the one-time migrated notice (dismiss clears it; it never repeats). */
(function(){
 if(typeof document==='undefined'||typeof document.addEventListener!=='function')return;
 document.addEventListener('DOMContentLoaded',()=>{
  try{
   const raw=localStorage.getItem('oscp_v16_migrated_notice');
   if(!raw)return;
   const notice=JSON.parse(raw);
   const banner=document.getElementById('oscpStorageBanner');
   if(!banner){/* #675: banner may not exist yet — fall back to toast, never drop the notice silently */try{if(typeof toast==='function')toast(notice.text)}catch(e){}try{console.warn('[OSCP] '+notice.text)}catch(e){}return;}
   banner.hidden=false;
   const text=banner.querySelector('[data-oscp-storage-text]');
   if(text)text.textContent=notice.text;
   const btn=banner.querySelector('[data-oscp-storage-dismiss]');
   if(btn)btn.addEventListener('click',()=>{try{localStorage.removeItem('oscp_v16_migrated_notice');localStorage.setItem('oscp_v16_migrated_notice_dismissed','1')}catch(e){}try{window.OSCP_STORAGE_GUARD?.renderBanners?.()}catch(e){banner.hidden=true}});
  }catch(e){}
 },{once:true});
})();
/* #524: the migration log was written and never read. Show it in the
   Session view so the user can see what migrated and what was skipped. */
(function(){
 if(typeof document==='undefined'||typeof document.addEventListener!=='function')return;
 document.addEventListener('DOMContentLoaded',()=>{
  try{
   const rawLog=localStorage.getItem('oscp_v16_migration_log');
   const session=document.getElementById('sessionView');
   if(!rawLog||!session)return;
   session.querySelector('[data-oscp-migration-log]')?.remove();
   const log=JSON.parse(rawLog);
   const details=document.createElement('details');details.dataset.oscpMigrationLog='1';
   const sum=document.createElement('summary');
   sum.textContent='Migration log ('+new Date(log.at).toISOString()+') — '+(log.migrated||[]).length+' migrate hue, '+(log.skipped||[]).length+' chhod diye';
   details.append(sum);
   const clr=document.createElement('button');clr.type='button';clr.className='btn';clr.textContent='Migration log saaf karo';
   clr.addEventListener('click',()=>{try{localStorage.removeItem('oscp_v16_migration_log')}catch(e){}details.remove()});
   details.append(clr);
   const list=document.createElement('ul');
   (log.migrated||[]).forEach(m=>{const li=document.createElement('li');li.textContent='✓ '+m.from+' → '+m.to;list.append(li)});
   (log.skipped||[]).forEach(s=>{const li=document.createElement('li');li.textContent='✕ '+s.key+' — '+s.reason;list.append(li)});
   details.append(list);session.append(details);
  }catch(e){}
 },{once:true});
})();
