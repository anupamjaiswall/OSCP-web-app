/* V34.51: single-owner, persistence-verified transactional import safety. */
(function(root){
 'use strict';
 const MAX_IMPORT_BYTES=8_000_000; /* absolute ceiling only — see parseBackupText default */
 const STORAGE_BUDGET=5*1024*1024;
 const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 function utf8Bytes(value){const s=String(value??'');try{return typeof TextEncoder!=='undefined'?new TextEncoder().encode(s).length:s.length*2}catch(_){return s.length*2}}
 function utf16Bytes(value){return String(value??'').length*2}
 /* #86: ONE byte-counting method — UTF-8 everywhere in this module.
    utf16Bytes is the EXACT UTF-16 byte count (String.length x 2: every
    UTF-16 code unit is 2 bytes, so an astral character — a surrogate pair,
    2 code units — is exactly 4 bytes, not "~2x off"). It is kept exported
    for compat only; nothing in this module uses it for a decision any more.
    (The reliability-preflight storage meter now also uses UTF-8 — roast #668 fixed.) */
 function byteLength(value){return utf8Bytes(value)}
 /* #21: the import cap is the SMALLER of the 8 MB absolute ceiling and the
    storage budget minus current usage. An 8 MB file must not pass the
    import gate and then fail the headroom check. */
 function effectiveImportLimit(){
  let used=0;try{used=appStorageBytes()}catch(e){}
  return Math.max(0,Math.min(MAX_IMPORT_BYTES,STORAGE_BUDGET-used));
 }
 function restorePreview(obj){
  /* #40: "what will change" before any replace. Pure data — the caller
     shows it in a confirm() and aborts on cancel. */
  const stats=inspectBackupObject(obj).stats;
  let current={targets:0,credentials:0,evidence:0};
  try{
    const cur=typeof sessionPayload==='function'?sessionPayload(false):null;
    if(cur){current={targets:Array.isArray(cur.targets)?cur.targets.length:0,credentials:Array.isArray(cur.credentials)?cur.credentials.length:0,evidence:Array.isArray(cur.evidenceVault)?cur.evidenceVault.length:0}}
  }catch(e){}
  const incomingIds=new Set((obj.targets||[]).map(t=>String(t?.id||'')));
  let currentIds=[];
  try{currentIds=(typeof targets!=='undefined'?targets:[]).map(t=>String(t?.id||''))}catch(e){}
  const added=[...incomingIds].filter(id=>id&&!currentIds.includes(id));
  const removed=currentIds.filter(id=>id&&!incomingIds.has(id));
  let currentTargets=[];try{currentTargets=typeof targets!=='undefined'?targets:[]}catch(e){}
  const labelFor=(id,list)=>{const t=(list||[]).find(x=>String(x?.id||'')===id);return t?((t.ip||t.host||'')+' ('+id+')'):id};
  const addedLabels=added.map(id=>labelFor(id,obj.targets||[]));
  const removedLabels=removed.map(id=>labelFor(id,currentTargets));
  /* R2-589: state the payload does NOT carry is cleared by the restore — count it. */
  let cleared={};
  try{const cur2=typeof sessionPayload==='function'?sessionPayload(false):null;if(cur2){const n=o=>o&&typeof o==='object'?Object.keys(o).length:0;cleared={adWinningSteps:obj.adWinningSteps===undefined?n(cur2.adWinningSteps):0,linuxStrategy:obj.linuxStrategyState===undefined?n(cur2.linuxStrategyState):0,windowsStrategy:obj.windowsStrategyState===undefined?n(cur2.windowsStrategyState):0,bankChecklist:obj.bankChecklist===undefined?n(cur2.bankChecklist):0,stuckLog:obj.stuckLog===undefined?(Array.isArray(cur2.stuckLog)?cur2.stuckLog.length:0):0,credTested:obj.credTested===undefined?n(cur2.credTested):0}}}catch(e){}
  return Object.freeze({app:stats.app,version:stats.version,exported:String(obj.exported||obj.created||'unknown date'),
   incoming:Object.freeze({targets:stats.targets,credentials:stats.credentials,evidence:stats.evidence}),
   current:Object.freeze(current),added:Object.freeze(added),removed:Object.freeze(removed),
   addedLabels:Object.freeze(addedLabels),removedLabels:Object.freeze(removedLabels),cleared:Object.freeze(cleared)});
 }
 function previewConfirmText(preview,label,repairs){
  return 'Replace current session — '+label+'?\n\n'
   +'Backup: '+preview.app+' · schema '+preview.version+' · exported '+preview.exported+'\n'
   +'Incoming: '+preview.incoming.targets+' targets · '+preview.incoming.credentials+' credentials · '+preview.incoming.evidence+' evidence entries\n'
   +'Current:  '+preview.current.targets+' targets · '+preview.current.credentials+' credentials · '+preview.current.evidence+' evidence entries\n'
   +((preview.addedLabels||preview.added||[]).length?'Targets added: '+(preview.addedLabels||preview.added).join(', ')+'\n':'')
   +((preview.removedLabels||preview.removed||[]).length?'Targets REMOVED by this restore: '+(preview.removedLabels||preview.removed).join(', ')+'\n':'')
   +(preview.cleared&&Object.values(preview.cleared).some(n=>n>0)?'Also cleared (not carried by this backup): '+Object.entries(preview.cleared).filter(([,n])=>n>0).map(([k,n])=>k+' '+n).join(' · ')+'\n':'')
   +(repairs&&repairs.length?'Repairs applied to this backup: '+repairs.join('; ')+'\n':'')
   +'\nThis REPLACES the live session (including work-state, notes, timers and strategy progress not carried by the payload — those are cleared, not merged). A pre-restore recovery snapshot is kept, but check the counts above first.'
   +'\nEvidence Vault is manifest-only: registered files stay in this browser; a restore does not move file bytes.';
 }
 function decryptErrorMessage(err){
  /* #39: a wrong passphrase must say so, not "Unable to decrypt/restore". */
  const msg=String(err?.message||err||'');
  /* Also match the exam-freeze.js wrapper's converted message ('Wrong
     passphrase or corrupted backup file.') — it strips the OperationError
     name, so the decrypt|operation|auth test below would miss it and the
     raw short text would surface instead of the actionable one (#595). */
  if(/OperationError/i.test(err?.name||'')||/decrypt|operation|auth|wrong passphrase|corrupt/i.test(msg))return 'Wrong passphrase or corrupt file — the passphrase does not open this backup. Check it and try again; the backup file is unchanged.';
  return msg;
 }
 function canonical(value){if(Array.isArray(value))return value.map(canonical);if(isRecord(value))return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value}
 function sameValue(a,b){return JSON.stringify(canonical(a))===JSON.stringify(canonical(b))}
 function inspectBackupObject(obj){
  const issues=[],warnings=[];
  if(!isRecord(obj))return Object.freeze({ok:false,issues:Object.freeze(['backup must be a JSON object']),warnings:Object.freeze([]),stats:Object.freeze({app:'unknown',version:'unknown',targets:0,credentials:0,evidence:0})});
  const version=obj.version===undefined?null:Number(obj.version);
  if(version!==null&&(!Number.isFinite(version)||version<1))issues.push('backup version is invalid');
  if(Number.isFinite(version)&&version>SESSION_SCHEMA_VERSION)issues.push(`backup schema ${version} is newer than supported schema ${SESSION_SCHEMA_VERSION}`);
  if(version===null)warnings.push('backup has no explicit schema version; legacy compatibility rules will be used');
  if(!Array.isArray(obj.targets))issues.push('targets array missing');
  if(Array.isArray(obj.targets)){
   const ids=obj.targets.map(x=>String(x?.id||''));
   if(obj.targets.some(x=>!isRecord(x)))issues.push('target entry must be an object');
   if(ids.some(x=>!x.trim()))issues.push('target with missing ID');
   if(new Set(ids).size!==ids.length)issues.push('duplicate target IDs');
   if(obj.activeTargetId&&!obj.targets.some(t=>t?.id===obj.activeTargetId))warnings.push('activeTargetId is orphaned and will be repaired to the first target');
  }
  if(obj.credentials!==undefined&&!Array.isArray(obj.credentials))issues.push('credentials must be an array');
  if(obj.evidenceVault!==undefined&&!Array.isArray(obj.evidenceVault))issues.push('evidenceVault must be an array');
  const stats=Object.freeze({app:String(obj.app||'unknown'),version:version===null?'legacy':version,targets:Array.isArray(obj.targets)?obj.targets.length:0,credentials:Array.isArray(obj.credentials)?obj.credentials.length:0,evidence:Array.isArray(obj.evidenceVault)?obj.evidenceVault.length:0});
  return Object.freeze({ok:issues.length===0,issues:Object.freeze(issues),warnings:Object.freeze(warnings),stats});
 }
 function repairWithReport(obj){
  const repairs=[];
  if(!isRecord(obj))return{object:obj,repairs};
  const out={...obj};
  if(Array.isArray(out.targets)){
   const seen=new Set(),kept=[];
   for(const t of out.targets){
    if(!isRecord(t)){repairs.push('dropped a non-object target entry');continue}
    const id=String(t?.id||'');
    if(!id){kept.push(t);continue}
    if(seen.has(id)){repairs.push('removed duplicate target '+id+' (kept first)');continue}
    seen.add(id);kept.push(t);
   }
   if(kept.length!==out.targets.length)out.targets=kept;
  }
  if(out.evidenceVault!==undefined&&!Array.isArray(out.evidenceVault)){out.evidenceVault=[];repairs.push('evidenceVault was not an array — reset to empty')}
  if(out.credentials!==undefined&&!Array.isArray(out.credentials)){out.credentials=[];repairs.push('credentials was not an array — reset to empty')}
  if(Array.isArray(out.targets)&&out.activeTargetId&&!out.targets.some(t=>t?.id===out.activeTargetId)){out.activeTargetId=out.targets[0]?.id||'';repairs.push('activeTargetId was orphaned — repaired to the first target')}
  return{object:out,repairs};
 }
 function repairRecoverableBackup(obj){return repairWithReport(obj).object}
 function repairThenInspect(parsed){
  if(!parsed||!isRecord(parsed.object))return null;
  const r=repairWithReport(parsed.object);
  return{object:r.object,repairs:r.repairs,inspection:inspectBackupObject(r.object)};
 }
 function parseBackupText(text,maxBytes=effectiveImportLimit()) /* #678: parse gate is the effective limit (budget-minus-used), not the 8 MB ceiling */{const raw=String(text??''),bytes=utf8Bytes(raw);if(bytes>maxBytes)return Object.freeze({ok:false,code:'oversized',bytes,issues:Object.freeze([`backup text exceeds ${maxBytes} byte safety limit`]),warnings:Object.freeze([]),object:null,stats:null});let obj;try{obj=JSON.parse(raw)}catch(e){return Object.freeze({ok:false,code:'json',bytes,issues:Object.freeze(['invalid or truncated JSON: '+e.message]),warnings:Object.freeze([]),object:null,stats:null})}const inspected=inspectBackupObject(obj);return Object.freeze({...inspected,code:inspected.ok?'ok':'schema',bytes,object:obj})}
 function headroomDecision(candidateBytes,currentUsageBytes,currentReplaceableBytes,budget=STORAGE_BUDGET){const available=Math.max(0,Number(budget)-Math.max(0,Number(currentUsageBytes)||0)+Math.max(0,Number(currentReplaceableBytes)||0)),needed=Math.max(0,Number(candidateBytes)||0);return Object.freeze({ok:needed<=available,needed,available,shortBy:Math.max(0,needed-available)})}
 async function transactionalApply(candidate,ops){if(!ops||typeof ops.capture!=='function'||typeof ops.snapshot!=='function'||typeof ops.apply!=='function'||typeof ops.rollback!=='function')throw new Error('transaction operations are incomplete');const snap=await ops.snapshot();if(snap===false)throw new Error('Pre-restore recovery snapshot failed; import aborted before changing state.');const before=await ops.capture();try{await ops.apply(candidate);if(typeof ops.verify==='function')await ops.verify(candidate);return Object.freeze({ok:true,rolledBack:false,error:null})}catch(error){try{await ops.rollback(before);return Object.freeze({ok:false,rolledBack:true,error})}catch(rollbackError){const e=new Error('Restore failed and automatic rollback also failed. Use the pre-restore recovery snapshot. Restore error: '+(error?.message||error)+'; rollback error: '+(rollbackError?.message||rollbackError));e.restoreError=error;e.rollbackError=rollbackError;throw e}}}
 root.OSCP_SESSION_SCHEMA_VERSION=SESSION_SCHEMA_VERSION;root.OSCP_IMPORT_SAFETY_CORE=Object.freeze({SESSION_SCHEMA_VERSION,MAX_IMPORT_BYTES,STORAGE_BUDGET,utf8Bytes,utf16Bytes,byteLength,effectiveImportLimit,restorePreview,previewConfirmText,decryptErrorMessage,canonical,sameValue,inspectBackupObject,repairRecoverableBackup,parseBackupText,headroomDecision,transactionalApply});
 if(typeof document==='undefined')return;const $=id=>document.getElementById(id);
 if(typeof sessionPayload==='function'&&!sessionPayload.__schemaUnified){const base=sessionPayload;const wrapped=function(includeSecrets=false){const o=base(includeSecrets);o.app='OSCP-V'+SESSION_SCHEMA_VERSION; /* Round 2 #660: derived, not a literal */o.version=SESSION_SCHEMA_VERSION;return o};wrapped.__schemaUnified=true;sessionPayload=wrapped}
 if(typeof targetOnlyPayload==='function'&&!targetOnlyPayload.__schemaUnified){const base=targetOnlyPayload;const wrapped=function(){const o=base();o.version=SESSION_SCHEMA_VERSION;return o};wrapped.__schemaUnified=true;targetOnlyPayload=wrapped}
 function localEntries(){const rows=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k!==null)rows.push([k,localStorage.getItem(k)||''])}return rows}
 /* #514/#515/#516/#517/#518/#519/#520/#521/#522/#523: the snapshot, the
    restore and the meter cover BOTH prefixes. The `oscp:` keys (work-state,
    quick notes, attempt ledger, fatigue, recent nav, reader, ref-solo,
    reference reader/theme, runtime errors) used to survive every restore
    and stay invisible to the meter. The multi-tab claim is live
    coordination state, not user state, and is excluded from snapshot /
    restore (it is still counted by the meter — it is a real stored byte). */
 function isNamespacedKey(k){
  if(!k)return false;
  if(k==='oscp:tab-claim:v34')return false;
  const prefix=typeof STORE!=='undefined'?STORE:'oscp_v16_';
  return k.startsWith(prefix)||k.startsWith('oscp:');
 }
 function namespaceSnapshot(){const out={};for(const [k,v] of localEntries())if(isNamespacedKey(k))out[k]=v;return out}
 function restoreNamespace(snapshot){const want=isRecord(snapshot)?snapshot:{},current=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&isNamespacedKey(k))current.push(k)}for(const k of current)if(!(k in want))localStorage.removeItem(k);for(const [k,v] of Object.entries(want))localStorage.setItem(k,v);return true}
 function currentSessionWithSecrets(){if(typeof sessionPayload!=='function')throw new Error('session capture is unavailable');return JSON.parse(JSON.stringify(sessionPayload(true)))}
 function captureTransactionState(){return{session:currentSessionWithSecrets(),storage:namespaceSnapshot()}}
 function requireSnapshot(label){if(typeof snapshotNow!=='function')throw new Error('recovery snapshot function is unavailable');return snapshotNow(label)}
 function secretFreeTargets(list){return(Array.isArray(list)?list:[]).map(t=>({...t,creds:''}))}
 function secretFreeCredentials(list){return(Array.isArray(list)?list:[]).map(c=>({...c,secret:''}))}
 function parseStoredJSON(key){const raw=localStorage.getItem(key);if(raw===null)throw new Error('persisted key missing: '+key);try{return JSON.parse(raw)}catch(e){throw new Error('persisted key is invalid JSON: '+key)}}
 function verifyPersistence(){const prefix=typeof STORE!=='undefined'?STORE:'oscp_v16_',expected=sessionPayload(false),checks=[['targets',secretFreeTargets(parseStoredJSON(prefix+'targets')),secretFreeTargets(expected.targets)],['credentials',secretFreeCredentials(parseStoredJSON(prefix+'credentials')),secretFreeCredentials(expected.credentials)],['favorites',parseStoredJSON(prefix+'favorites'),expected.favorites||[]],['evidenceVault',parseStoredJSON(prefix+'evidenceVault'),expected.evidenceVault||[]]];for(const [name,stored,want] of checks)if(!sameValue(stored,want))throw new Error('persistence verification failed for '+name);const active=localStorage.getItem(prefix+'activeTarget')||'';if(active!==String(expected.activeTargetId||''))throw new Error('persistence verification failed for active target');
  /* R2-469: every other key restoreV9Payload (and its wrappers) writes. A
     field the payload does not carry is skipped (planner states live outside
     the payload and restore deletes them). A missing key whose payload value
     is an empty default is skipped (restore removes the key in that case).
     boardConfig is restored in memory only, so it is compared in memory.
     Strategy saves are debounced — flush them before reading storage. */
  try{if(window.OSCP_AD_WINNING_STEPS?.save?.flush)window.OSCP_AD_WINNING_STEPS.save.flush()}catch(e){}
  try{if(window.OSCP_LINUX_STRATEGY?.save?.flush)window.OSCP_LINUX_STRATEGY.save.flush()}catch(e){}
  try{if(window.OSCP_WINDOWS_STRATEGY?.save?.flush)window.OSCP_WINDOWS_STRATEGY.save.flush()}catch(e){}
  const isEmpty=v=>v===null||v===undefined||(Array.isArray(v)&&!v.length)||(isRecord(v)&&!Object.keys(v).length);
  const storedOrNull=k=>{const raw=localStorage.getItem(k);if(raw===null)return null;try{return JSON.parse(raw)}catch(e){return undefined}};
  const keyMap=[['settings','settings'],['guardConfig','guardConfig'],['expertPrefs','expertPrefs'],['freshness','freshnessState'],['preExam','preExamState'],['examClock','examClock'],['revertState','revertState'],['submissionState','submissionState'],['bankChecklist','bankChecklist'],['credTested','credTested'],['stuckLog','stuckLog'],['lastExamStart','lastExamStart'],['adWinningSteps','adWinningSteps'],['linuxStrategy','linuxStrategyState'],['windowsStrategy','windowsStrategyState'],['examRuleLock','examRuleLockState']];
  for(const [storeKey,payloadKey] of keyMap){const want=expected[payloadKey];if(want===undefined)continue;const stored=storedOrNull(prefix+storeKey);if(stored===null){if(isEmpty(want))continue;throw new Error('persistence verification failed for '+storeKey+' (not persisted)')}if(stored===undefined)throw new Error('persistence verification failed for '+storeKey+' (stored value is not valid JSON)');if(!sameValue(stored,want))throw new Error('persistence verification failed for '+storeKey)}
  try{if(expected.boardConfig!==undefined&&!sameValue(boardConfig,expected.boardConfig))throw new Error('persistence verification failed for boardConfig (in-memory)')}catch(e){if(e&&String(e.message||'').indexOf('persistence verification failed')===0)throw e}
  return true}
 function verifyRestoredSession(){if(typeof sessionPayload!=='function'||typeof v15BackupValidate!=='function')return verifyPersistence();const r=v15BackupValidate(sessionPayload(false));if(!r?.ok)throw new Error('post-restore state failed validation: '+(r?.issues||[]).join('; '));verifyPersistence();return true}
 function appStorageBytes(){const prefix=typeof STORE!=='undefined'?STORE:'oscp_v16_';let n=0;for(const [k,v] of localEntries())if(k.startsWith(prefix)||k.startsWith('oscp:'))n+=byteLength(k)+byteLength(v);return n}
 function assertCandidateHeadroom(obj,{targetsOnly=false}={}){const candidate=targetsOnly?JSON.stringify(obj?.targets||[]):JSON.stringify(obj||{}),current=targetsOnly?JSON.stringify(typeof targets!=='undefined'?targets:[]):JSON.stringify(sessionPayload(false)),r=headroomDecision(byteLength(candidate),appStorageBytes(),byteLength(current));if(!r.ok)throw new Error(`Import needs about ${Math.ceil(r.needed/1024)} KB of app storage (UTF-8) but only about ${Math.ceil(r.available/1024)} KB is available after replacement; export/clear space first.`);return r}
 /* Rollback order matters: the namespace snapshot must go FIRST, then the
    session re-apply. restoreNamespace deletes every namespaced key absent
    from the snapshot, so applying the session first and the namespace second
    wipes the session keys the payload restore just wrote (e.g. credentials
    on a fresh profile, where the before snapshot has no credentials key) and
    the rollback verify then throws "persisted key missing". Applying the
    session last leaves storage consistent with the live session, which is
    what verifyRestoredSession checks (import-safety browser smoke). */
 async function rollbackState(before){if(!before?.session)throw new Error('rollback state missing');restoreNamespace(before.storage);restoreV9Payload(before.session);verifyRestoredSession();return true}
 async function restoreSessionObject(obj,label='session restore'){const repaired=repairRecoverableBackup(obj);assertCandidateHeadroom(repaired);const tx=await transactionalApply(repaired,{capture:captureTransactionState,snapshot:()=>requireSnapshot('before '+label),apply:o=>restoreV9Payload(o),verify:verifyRestoredSession,rollback:rollbackState});if(!tx.ok)throw new Error(('Restore failed; previous session and persisted app state were automatically restored. '+(tx.error?.message||tx.error||'')).trim());return tx}
 /* #21: headroom is checked BEFORE parsing, against the dynamic effective
    limit (budget minus current usage), not after the 8 MB gate. */
 function assertImportFileSize(file,label){
  const limit=effectiveImportLimit();
  if(+file.size>limit)throw new Error(label+' backup is '+Math.round(+file.size/1024)+' KB but the import limit right now is '+Math.round(limit/1024)+' KB (5 MB storage budget minus current usage, capped at 8 MB). Export/clear space first.');
  return limit;
 }
 async function handleSessionImport(e){const input=e.currentTarget||e.target,file=input?.files?.[0];if(!file)return;try{const limit=assertImportFileSize(file,'Session');const parsed=parseBackupText(await file.text(),limit);let obj=parsed.object,repairs=[];if(!parsed.ok){const fixed=repairThenInspect(parsed);if(!fixed||!fixed.inspection.ok)throw new Error(parsed.issues.join('; ')+(fixed&&fixed.repairs.length?' (repairs attempted: '+fixed.repairs.join('; ')+')':''));obj=fixed.object;repairs=fixed.repairs}const integrity=typeof verifyBackupIntegrity==='function'?await verifyBackupIntegrity(obj):{present:false},repaired=repairRecoverableBackup(obj),restorable=typeof assertRestorableBackup==='function'?assertRestorableBackup(repaired):repaired;const preview=restorePreview(restorable);if(!confirm(previewConfirmText(preview,'session import',repairs)))return;await restoreSessionObject(restorable,'session import');if(typeof toast==='function')toast(integrity?.present?'Session restored transactionally · SHA-256 verified':'Session restored transactionally · legacy/no checksum')}catch(err){alert('Invalid OSCP session JSON: '+(err?.message||err))}finally{if(input)input.value=''}}
 async function handleEncryptedImport(e){const input=e.currentTarget||e.target,file=input?.files?.[0],pass=$('encPassphrase')?.value||'';if(!file)return;if(!pass){alert('Enter the backup passphrase first.');input.value='';return}try{assertImportFileSize(file,'Encrypted');let container;try{container=JSON.parse(await file.text())}catch(err){throw new Error('invalid or truncated encrypted JSON: '+err.message)}let decrypted;try{decrypted=await decryptPayload(container,pass)}catch(err){throw new Error(decryptErrorMessage(err))}const dBytes=utf8Bytes(JSON.stringify(decrypted)),dLimit=effectiveImportLimit();if(dBytes>dLimit)throw new Error('Decrypted backup is '+Math.round(dBytes/1024)+' KB — above the '+Math.round(dLimit/1024)+' KB import limit right now. Export/clear space first.');let obj=decrypted,repairs=[];const inspected=inspectBackupObject(decrypted);if(!inspected.ok){const fixed=repairThenInspect({ok:false,object:decrypted});if(!fixed||!fixed.inspection.ok)throw new Error(inspected.issues.join('; ')+(fixed&&fixed.repairs.length?' (repairs attempted: '+fixed.repairs.join('; ')+')':''));obj=fixed.object;repairs=fixed.repairs}const repaired=repairRecoverableBackup(obj),restorable=typeof assertRestorableBackup==='function'?assertRestorableBackup(repaired):repaired;const preview=restorePreview(restorable);if(!confirm(previewConfirmText(preview,'encrypted restore',repairs)))return;await restoreSessionObject(restorable,'encrypted restore');if(typeof toast==='function')toast('Encrypted backup restored transactionally')}catch(err){alert('Unable to decrypt/restore: '+(err?.message||err))}finally{if(input)input.value='';const pp=$('encPassphrase');if(pp)pp.value='';const pc=$('encPassphraseConfirm');if(pc)pc.value=''}}
 async function handleTargetImport(e){const input=e.currentTarget||e.target,file=input?.files?.[0];if(!file)return;try{const limit=assertImportFileSize(file,'Target');const parsed=parseBackupText(await file.text(),limit);let obj=parsed.object,repairs=[];if(!parsed.ok){const fixed=repairThenInspect(parsed);if(!fixed||!fixed.inspection.ok)throw new Error(parsed.issues.join('; ')+(fixed&&fixed.repairs.length?' (repairs attempted: '+fixed.repairs.join('; ')+')':''));obj=fixed.object;repairs=fixed.repairs}const inspected=inspectBackupObject(obj);if(!inspected.ok)throw new Error(inspected.issues.join('; '));const restorable=typeof assertRestorableBackup==='function'?assertRestorableBackup(obj):obj;assertCandidateHeadroom(restorable,{targetsOnly:true});const incoming=typeof validateTargetImportObject==='function'?validateTargetImportObject(restorable):restorable.targets;const preview=restorePreview(restorable);if(!confirm(previewConfirmText(preview,'target-only import',repairs)))return;const tx=await transactionalApply(incoming,{capture:captureTransactionState,snapshot:()=>requireSnapshot('before target-only import'),apply:list=>{const prepared=prepareTargetImport(list);sessionSecrets=prepared.secrets;targets=prepared.targets;activeTargetId=targets[0]?.id||'';saveTargets();renderTargets();renderAllV7()},verify:verifyRestoredSession,rollback:rollbackState});if(!tx.ok)throw new Error('Target import failed; previous session and persisted app state were automatically restored. '+(tx.error?.message||tx.error||''));if(typeof toast==='function')toast('Targets imported transactionally')}catch(err){alert('Invalid target JSON: '+(err?.message||err))}finally{if(input)input.value=''}}
 /* #39: test-decrypt a backup file in memory only — never restores. */
 async function handleTestDecrypt(){
  const file=$('encTestFile')?.files?.[0],pass=$('encPassphrase')?.value||'';
  const box=$('encTestResult');if(!file){if(box)box.textContent='Choose an encrypted backup file first. · tested '+new Date().toLocaleTimeString();return}
  if(!pass){if(box)box.textContent='Enter the backup passphrase first. · tested '+new Date().toLocaleTimeString();return}
  try{
   const container=JSON.parse(await file.text());
   let obj;try{obj=await decryptPayload(container,pass)}catch(err){throw new Error(decryptErrorMessage(err))}
   const inspected=inspectBackupObject(obj);
   if(box)box.textContent=(inspected.ok
    ?'Test-decrypt OK — passphrase opens this backup · schema '+inspected.stats.version+' · '+inspected.stats.targets+' targets · '+inspected.stats.credentials+' credentials · '+inspected.stats.evidence+' evidence entries. Nothing was restored.'
    :'Test-decrypt opened the file, but the backup failed schema checks: '+inspected.issues.join('; '))+' · tested '+new Date().toLocaleTimeString();
  }catch(err){if(box)box.textContent='Test-decrypt FAILED: '+(err?.message||err)+' · tested '+new Date().toLocaleTimeString()}
  finally{const pp=$('encPassphrase');if(pp)pp.value='';const pc=$('encPassphraseConfirm');if(pc)pc.value=''}
 }
 /* #75-#79: credential-ledger safety, layered on core's matrix renderer.
    Core owns V7_MATRIX_STATES (untested/valid/admin/failed/blocked) and the
    cycle order; this layer only relabels to the exam enum, records
    last-tested/per-service status, warns before re-testing a locked-out
    credential, detects duplicates, and adds a secret-free export. */
 const CRED_STATUS_LABEL=Object.freeze({untested:'untested',valid:'works',admin:'works',failed:'fails',blocked:'locked'});
 const CRED_TESTED_KEY='oscp_v16_credTested';
 function credTestedGet(){try{const v=JSON.parse(localStorage.getItem(CRED_TESTED_KEY)||'{}');return v&&typeof v==='object'?v:{}}catch(e){return{}}}
 function credTestedSet(map){try{localStorage.setItem(CRED_TESTED_KEY,JSON.stringify(map))}catch(e){}}
 function normalizeCredentialUser(raw){
  const s=String(raw||'').trim().toLowerCase();
  const at=s.split('@');if(at.length===2&&at[0]&&at[1])return{user:at[0],domain:at[1]};
  const bs=s.split('\\');if(bs.length===2&&bs[0]&&bs[1])return{user:bs[1],domain:bs[0]};
  return{user:s,domain:''};
 }
 function wrapCredentialMatrix(){
  if(typeof renderCredentialMatrix!=='function'||renderCredentialMatrix.__oscpCredWrapped)return;
  const base=renderCredentialMatrix;
  const wrapped=function(){
   const out=base.apply(this,arguments);
   try{
    const tested=credTestedGet();
    document.querySelectorAll('#credBody .mstat').forEach(btn=>{
     const raw=btn.textContent.trim();
     const label=CRED_STATUS_LABEL[raw]||raw;
     btn.textContent=label;
     const rec=tested[btn.dataset.cid+'|'+btn.dataset.svc];
     btn.title=label+(rec&&rec.at?(' · last tested '+new Date(rec.at).toLocaleString()+(rec.attempts>1?' · '+rec.attempts+' attempts':'')):' · never tested here');
     btn.setAttribute('aria-label','Credential status '+label+(rec&&rec.at?(', last tested '+new Date(rec.at).toLocaleString()):''));
     const orig=btn.onclick;
     if(orig&&!btn.__oscpCredWrapped){
      btn.__oscpCredWrapped=true;
      btn.onclick=e=>{
       const cur=tested[btn.dataset.cid+'|'+btn.dataset.svc];
       if(cur&&(cur.status==='locked'||(cur.status==='fails'&&(cur.attempts||0)>=3))){
        if(!confirm('This credential/service is marked '+(cur.status==='locked'?'LOCKED':'failed '+(cur.attempts||0)+' times')+'. Re-testing may lock the account. Continue anyway?'))return;
       }
       orig.call(btn,e);
       try{
        const map=credTestedGet();
        const cred=typeof credentials!=='undefined'?credentials.find(x=>x.id===btn.dataset.cid):null;
        let tId='';try{tId=typeof activeTargetId==='string'?activeTargetId:''}catch(_){}
        const k=btn.dataset.cid+'|'+btn.dataset.svc;
        const newState=cred?.checks?.[tId+'|'+btn.dataset.svc]||'untested';
        const prev=map[k]||{};
        map[k]={status:newState==='valid'||newState==='admin'?'works':newState==='failed'?'fails':newState==='blocked'?'locked':'untested',at:Date.now(),attempts:newState==='failed'?(prev.attempts||0)+1:0};
        credTestedSet(map);
       }catch(_){}
      };
     }
    });
    const banner=$('credSecretsBanner');
    if(banner){
     let persist=false;try{persist=localStorage.getItem('oscp_v16_persistSecrets')==='1'}catch(e){}
     banner.hidden=persist;
     if(!persist)banner.textContent='Secrets are in memory only — they will be lost on reload. Export an encrypted backup (Session view) to preserve them.';
    }
    const hint=$('credMatrixHint');
    if(hint&&!hint.__oscpCredNote){
     hint.__oscpCredNote=true;
     hint.textContent+=' Status shown as text + colour: untested / works / fails / locked. '+Object.keys(tested).length+' credential×service test(s) recorded with last-tested time.';
    }
   }catch(e){}
   return out;
  };
  wrapped.__oscpCredWrapped=true;renderCredentialMatrix=wrapped;
 }
 function wrapAddCredential(){
  const btn=$('addCredential');
  if(!btn||btn.__oscpCredWrapped||typeof btn.onclick!=='function')return;
  const orig=btn.onclick;btn.__oscpCredWrapped=true;
  btn.onclick=e=>{
   try{
    const user=$('credUser')?.value.trim()||'';
    const norm=normalizeCredentialUser(user);
    const scope=$('credScope')?.value||'';
    const source=$('credSource')?.value||'';
    const list=typeof credentials!=='undefined'?credentials:[];
    const same=list.filter(c=>{
     const n=normalizeCredentialUser(c.user||'');
     return n.user===norm.user&&String(c.scope||'')===scope&&String(c.sourceTarget||'')===source;
    });
    if(same.length){
     const testedAgainst=[...new Set(same.flatMap(c=>Object.keys(c.checks||{}).map(k=>k.split('|')[1]).filter(Boolean)))];
     if(!confirm('This credential already exists ('+same.map(c=>c.user).join(', ')+') for the same scope/source'+(testedAgainst.length?'. Already tested against: '+testedAgainst.join(', '):'')+'. Add it again anyway?'))return;
    }else{
     const near=list.filter(c=>normalizeCredentialUser(c.user||'').user===norm.user&&normalizeCredentialUser(c.user||'').domain!==norm.domain);
     if(near.length&&!confirm('Near-duplicate: '+near.map(c=>c.user).join(', ')+' already exists with a different domain format (CORP\\user vs user@corp). Add "'+user+'" anyway?'))return;
    }
   }catch(_){}
   return orig.call(btn,e);
  };
 }
 function exportCredentialSummary(){
  try{
   let t=null;try{t=typeof activeTarget==='function'?activeTarget():null}catch(e){}
   const list=typeof credentials!=='undefined'?credentials:[];
   const tested=credTestedGet();
   const lines=['# Credential summary (secret-free) — '+(t?(t.ip||t.host||'target'):'no active target'),
    '', 'User, type, scope, source and per-service status only. No secret is ever included.',
    ''];
   for(const c of list){
    lines.push('- '+c.user+' · '+c.type+' · scope '+c.scope+' · source '+(c.sourceTarget||'—'));
    const svcs=Object.keys(c.checks||{});
    if(!svcs.length)lines.push('  - no service tests recorded (untested)');
    for(const k of svcs){
     const svc=k.split('|')[1]||k,raw=c.checks[k];
     const rec=tested[c.id+'|'+svc];
     lines.push('  - '+svc+': '+(CRED_STATUS_LABEL[raw]||raw)+(rec&&rec.at?' · last tested '+new Date(rec.at).toLocaleString():''));
    }
   }
   const text=lines.join('\n');
   if(typeof downloadText==='function')downloadText('oscp-credential-summary.md',text,'text/markdown');
   else if(typeof copyText==='function')copyText(text).then(ok=>{if(typeof setCopyStatus==='function')setCopyStatus(document.getElementById('credExportSummary'),ok,'Credential summary copied (secret-free)','Copy blocked');if(typeof toast==='function')toast(ok?'Credential summary copied (secret-free)':'Copy blocked')});
   else if(typeof toast==='function')toast('Credential summary export is unavailable in this browser');
  }catch(err){alert('Credential summary export failed: '+(err?.message||err))}
 }
 function installStatus(){if($('importSafetyStatus'))return false;const d=document.createElement('div');d.id='importSafetyStatus';d.className='tiny';d.style.marginTop='8px';d.textContent='Import guard: validate + headroom → require snapshot → apply → read back persisted state → verify → automatic rollback.';const sv=$('sessionView');if(sv){sv.prepend(d);return true}const card=$('reliabilitySafetyCard');if(!card)return false;card.appendChild(d);return true}
 function ownsHandlers(){return $('importSession')?.onchange===handleSessionImport&&$('importEncrypted')?.onchange===handleEncryptedImport&&$('importTargets')?.onchange===handleTargetImport}
 function install(){const s=$('importSession'),e=$('importEncrypted'),t=$('importTargets');if(s){s.onchange=handleSessionImport;s.dataset.transactional='1'}if(e){e.onchange=handleEncryptedImport;e.dataset.transactional='1'}if(t){t.onchange=handleTargetImport;t.dataset.transactional='1'}
  /* #39: encrypted export requires the passphrase typed twice; the export
     itself is still core's handler, wrapped, not replaced. */
  const exp=$('exportEncrypted');
  if(exp&&typeof exp.onclick==='function'&&!exp.__oscpPassWrapped){const origExp=exp.onclick;exp.__oscpPassWrapped=true;exp.onclick=async ev=>{
    const pass=$('encPassphrase')?.value||'',confirmPass=$('encPassphraseConfirm')?.value||'';
    if($('encPassphraseConfirm')&&pass!==confirmPass){alert('Passphrases do not match — retype the confirmation. The backup was not created.');return}
    return origExp.call(exp,ev);
  }}
  /* #87: Copy recovery JSON is emergency-only, never a backup. */
  const cp=$('copySessionJson');
  if(cp&&typeof cp.onclick==='function'&&!cp.__oscpCopyWrapped){const origCp=cp.onclick;cp.__oscpCopyWrapped=true;cp.onclick=async ev=>{
    if(!confirm('Copy recovery JSON? Emergency only — this is NOT a backup. It is a clipboard copy; use Export secret-free session for a durable backup.'))return;
    return origCp.call(cp,ev);
  }}
  $('encTestDecrypt')?.addEventListener('click',()=>{void handleTestDecrypt()});
  $('credExportSummary')?.addEventListener('click',exportCredentialSummary);
  try{wrapCredentialMatrix();wrapAddCredential();const failed=[];if(typeof renderCredentialMatrix==='function'&&!renderCredentialMatrix.__oscpCredWrapped)failed.push('wrapCredentialMatrix');const ab=$('addCredential');if(ab&&typeof ab.onclick==='function'&&!ab.__oscpCredWrapped)failed.push('wrapAddCredential');if(failed.length){console.error('[OSCP] Import-safety credential wrap failed: '+failed.join(', '));window.__OSCP_CRED_WRAP_FAILED__=failed.join(',')}}catch(e){console.error('[OSCP] Import-safety credential wrap failed',e);window.__OSCP_CRED_WRAP_FAILED__=String(e?.message||e)}
  if(!installStatus())setTimeout(installStatus,50);try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(['V34.51 import handler ownership is exact',()=>[ownsHandlers(),'single owner for all 3 import inputs']],['V34.51 session schema is centralized',()=>[sessionPayload(false).version===SESSION_SCHEMA_VERSION&&targetOnlyPayload().version===SESSION_SCHEMA_VERSION,'schema='+SESSION_SCHEMA_VERSION]],['V34.51 orphan active target is repairable',()=>{const x=inspectBackupObject({version:SESSION_SCHEMA_VERSION,targets:[{id:'a'}],activeTargetId:'gone'}),r=repairRecoverableBackup({version:SESSION_SCHEMA_VERSION,targets:[{id:'a'}],activeTargetId:'gone'});return[x.ok&&x.warnings.length===1&&r.activeTargetId==='a',x.warnings.join('|')]}])}catch(_){}}
 root.OSCP_IMPORT_SAFETY=Object.freeze({inspect:inspectBackupObject,parse:parseBackupText,repair:repairRecoverableBackup,restoreObject:restoreSessionObject,verifyPersistence,handlers:Object.freeze({session:handleSessionImport,encrypted:handleEncryptedImport,targets:handleTargetImport}),ownsHandlers,status:()=>Object.freeze({session:$('importSession')?.onchange===handleSessionImport,encrypted:$('importEncrypted')?.onchange===handleEncryptedImport,targets:$('importTargets')?.onchange===handleTargetImport,schema:SESSION_SCHEMA_VERSION,credWrapFailed:!!window.__OSCP_CRED_WRAP_FAILED__,credWrapError:window.__OSCP_CRED_WRAP_FAILED__||null})});if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(install,0),{once:true});else setTimeout(install,0);
})(typeof window!=='undefined'?window:globalThis);
