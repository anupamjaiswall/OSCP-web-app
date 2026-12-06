import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import http from 'node:http';
// Roast #588: Chrome launch, DevTools discovery, the CDP rpc wrapper,
// waitFor and the timeouts live in the shared harness now — this file
// used to redefine all of them (and drift from the other six).
import {assertNode22,serveSmoke,parseSmokeMode,appUrlFor,launchChrome,connectDevTools,evaluate,waitFor,delay,waitForDialog,startLoopbackProxy,loopbackProxyArgs} from './harness.mjs';
const MODE=parseSmokeMode(process.argv.slice(2));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const appFile=path.join(root,'index.html');
const fileUrl=pathToFileURL(appFile).href;
assertNode22(); // Roast #694: smoke gates need the global WebSocket (Node 22+)
// Round 2 #747: v17/v18 fixtures restored too. v17/v18 are
// payload-import-only versions (roast #574: stored-prefix migration
// covers only versions below 16) — the fixtures are v19-shape payloads
// with version 17/18, and restoreObject must migrate them to 19.
const fixtures=[1,9,16,17,18,19].map(v=>JSON.parse(fs.readFileSync(path.join(root,`tests/fixtures/session-schema-v${v}.json`),'utf8'))),fixturesJSON=JSON.stringify(fixtures);
async function main(){
  const html=fs.readFileSync(appFile,'utf8');
  let server=null,httpPort=0;
  if(MODE==='http'||MODE==='http-proxy'){
    server=http.createServer((req,res)=>serveSmoke(req,res,html,root));
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
    httpPort=server.address().port;
  }
  const appUrl=appUrlFor(MODE,{httpPort,fileUrl,hash:'#view=sessionView'});
  let proxy=null;
  if(MODE==='http-proxy')proxy=await startLoopbackProxy();
  const chrome=launchChrome({prefix:'oscp-import-safety-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {ws,rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');
    await rpc.send('Page.navigate',{url:appUrl});
    const ev=expression=>evaluate(rpc,expression);
    const ready=await waitFor(async()=>await ev(`document.readyState==='complete'&&typeof window.OSCP_IMPORT_SAFETY?.ownsHandlers==='function'&&window.OSCP_IMPORT_SAFETY.ownsHandlers()===true`),25000);
    if(!ready) throw new Error('Import safety did not own all handlers');
    const owner=JSON.parse(await ev(`(()=>{const a=window.OSCP_IMPORT_SAFETY,h=a.handlers;return JSON.stringify({session:document.getElementById('importSession').onchange===h.session,encrypted:document.getElementById('importEncrypted').onchange===h.encrypted,targets:document.getElementById('importTargets').onchange===h.targets,schema:window.OSCP_SESSION_SCHEMA_VERSION,sessionExport:sessionPayload(false).version,targetExport:targetOnlyPayload().version})})()`));
    if(!owner.session||!owner.encrypted||!owner.targets||owner.schema!==19||owner.sessionExport!==19||owner.targetExport!==19) throw new Error('Import handler/schema ownership failed: '+JSON.stringify(owner));
    const migrations=JSON.parse(await ev(`(async()=>{const fixtures=${fixturesJSON},out=[];for(const f of fixtures){await window.OSCP_IMPORT_SAFETY.restoreObject(f,'schema fixture v'+f.version);const p=sessionPayload(false);out.push({from:f.version,to:p.version,id:p.targets[0]?.id,active:p.activeTargetId})}return JSON.stringify(out)})()`));
    for(const x of migrations) {
      if(x.to!==19||x.id!==`fixture-v${x.from}`||x.active!==x.id) throw new Error('Schema fixture migration failed: '+JSON.stringify(x))
    }
    const orphan=JSON.parse(await ev(`(async()=>{const o={version:19,targets:[{id:'orphan-repair',ip:'10.10.10.51',status:{},notes:'repair'}],credentials:[],favorites:[],evidenceVault:[],activeTargetId:'gone'};const i=window.OSCP_IMPORT_SAFETY.inspect(o);await window.OSCP_IMPORT_SAFETY.restoreObject(o,'orphan repair');const p=sessionPayload(false);return JSON.stringify({ok:i.ok,warnings:i.warnings,active:p.activeTargetId})})()`));
    if(!orphan.ok||!orphan.warnings.some(x=>/orphaned/.test(x))||orphan.active!=='orphan-repair') throw new Error('Orphan active target was not repaired: '+JSON.stringify(orphan));
    const future=JSON.parse(await ev(`JSON.stringify(window.OSCP_IMPORT_SAFETY.inspect({version:20,targets:[{id:'future'}],activeTargetId:'future'}))`));
    if(future.ok) throw new Error('Future schema was accepted');
    const fault=JSON.parse(await ev(`(async()=>{const base={version:19,targets:[{id:'baseline',ip:'10.10.10.60',status:{},notes:'baseline'}],credentials:[],favorites:[],evidenceVault:[],activeTargetId:'baseline'};await window.OSCP_IMPORT_SAFETY.restoreObject(base,'fault baseline');const before=sessionPayload(true),snapBefore=autosnapshots.length,native=Storage.prototype.setItem;let targetWrites=0,injected=0,error='';const faultAt=1;Storage.prototype.setItem=function(k,v){if(String(k).endsWith('targets')){targetWrites++;if(targetWrites>=faultAt&&String(v).includes('candidate')){injected++;throw new DOMException('forced quota fault on candidate persistence','QuotaExceededError')}}return native.call(this,k,v)};try{await window.OSCP_IMPORT_SAFETY.restoreObject({version:19,targets:[{id:'candidate',ip:'10.10.10.61',status:{},notes:'must rollback'}],credentials:[],favorites:[],evidenceVault:[],activeTargetId:'candidate'},'fault injection')}catch(e){error=e.message}finally{Storage.prototype.setItem=native}const after=sessionPayload(true);return JSON.stringify({targetWrites,injected,error,beforeId:before.targets[0]?.id,afterId:after.targets[0]?.id,beforeActive:before.activeTargetId,afterActive:after.activeTargetId,snapBefore,snapAfter:autosnapshots.length,snapReason:autosnapshots[0]?.reason||'',persisted:JSON.parse(localStorage.getItem(STORE+'targets')||'[]')[0]?.id})})()`));
    /* The recovery-snapshot check is reason-based, not length-based:
       snapshotNow caps the list at 8, and the six migrations + orphan +
       baseline restores already fill it — so a pre-restore safety snapshot
       displaces the oldest routine snapshot instead of growing the list.
       What matters is that the newest snapshot is the safety snapshot for
       this exact restore. */
    if(fault.injected<1||fault.targetWrites<3||!/automatically restored/i.test(fault.error)||fault.beforeId!==fault.afterId||fault.beforeActive!==fault.afterActive||fault.persisted!==fault.beforeId||!/^before fault injection/.test(fault.snapReason||'')) throw new Error('localStorage fault rollback failed: '+JSON.stringify(fault));
    const marker=await ev(`document.getElementById('importSafetyStatus')?.textContent||''`);
    if(!/read back persisted state/i.test(marker)) throw new Error('Persistence-verification status missing');
    // Round 1 #595: a wrong passphrase must fail in the real browser with the
    // actionable message — at the crypto API and through the file-input UI —
    // and must leave the live session untouched.
    const wrongPass=JSON.parse(await ev(`(async()=>{
      const before=sessionPayload(false);
      const container=await encryptPayload(before,'smoke-right-pass');
      let apiErr='';
      try{await decryptPayload(container,'smoke-wrong-pass')}catch(e){apiErr=e.message||String(e)}
      let okErr='';
      try{const back=await decryptPayload(container,'smoke-right-pass');okErr=back.targets.length===before.targets.length?'restored':('count '+(back.targets.length))}catch(e){okErr='threw: '+(e.message||e)}
      return JSON.stringify({apiErr,okErr,beforeTargets:before.targets.length});
    })()`));
    if(!/Wrong passphrase or corrupted backup file/.test(wrongPass.apiErr)) throw new Error('Wrong-passphrase decrypt did not throw the expected error: '+JSON.stringify(wrongPass));
    if(wrongPass.okErr!=='restored') throw new Error('Right-passphrase decrypt did not restore: '+JSON.stringify(wrongPass));
    const uiWrong=await ev(`(async()=>{
      const payload=sessionPayload(false);
      const container=await encryptPayload(payload,'smoke-right-pass');
      const file=new File([JSON.stringify(container)],'smoke-encrypted-backup.json',{type:'application/json'});
      const dt=new DataTransfer();dt.items.add(file);
      const input=document.getElementById('importEncrypted');
      input.files=dt.files;
      document.getElementById('encPassphrase').value='smoke-wrong-pass';
      const beforeId=sessionPayload(false).targets[0]?.id||'';
      input.dispatchEvent(new Event('change',{bubbles:true}));
      return JSON.stringify({beforeId});
    })()`);
    const wrongDialog=await waitForDialog(rpc,10000);
    if(!wrongDialog||!/Wrong passphrase or corrupt file/.test(wrongDialog.params?.message||'')) throw new Error('Wrong-passphrase UI did not alert the actionable message: '+JSON.stringify(wrongDialog?.params||null));
    await rpc.send('Page.handleJavaScriptDialog',{accept:true});
    const uiWrongState=JSON.parse(await ev(`JSON.stringify({id:sessionPayload(false).targets[0]?.id||'',passCleared:document.getElementById('encPassphrase')?.value===''})`));
    const uiWrongBefore=JSON.parse(uiWrong);
    if(uiWrongState.id!==uiWrongBefore.beforeId) throw new Error('Wrong-passphrase attempt changed the live session: '+JSON.stringify(uiWrongState));
    if(!uiWrongState.passCleared) throw new Error('Passphrase field was not cleared after the failed import');
    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length) throw new Error('Uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1000));
    close();
    console.log('Import safety browser gate passed:',JSON.stringify({mode:MODE,handlerIdentity:true,schemas:[1,9,16,17,18,19],orphanRepair:true,persistenceFaultRollback:true,status:true,wrongPassphrase:true}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}
main().catch(e=>{
  console.error('Import safety browser gate failed:',e.message);
  process.exitCode=1;
});
