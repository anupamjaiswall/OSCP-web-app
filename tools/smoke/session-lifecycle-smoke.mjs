import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import http from 'node:http';
// Roast #588: Chrome launch, DevTools discovery, the CDP rpc wrapper and
// waitFor live in the shared harness now — this file used to redefine them.
import {assertNode22,serveSmoke,parseSmokeMode,appUrlFor,launchChrome,connectDevTools,evaluate,waitFor,delay,waitForDialog,startLoopbackProxy,loopbackProxyArgs} from './harness.mjs';
const MODE=parseSmokeMode(process.argv.slice(2));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const appFile=path.join(root,'index.html');
const fileUrl=pathToFileURL(appFile).href;
const v16Fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/session-schema-v16.json'),'utf8'));
assertNode22(); // Roast #694: smoke gates need the global WebSocket (Node 22+)
async function main(){
  const html=fs.readFileSync(appFile,'utf8');
  let server=null,httpPort=0;
  if(MODE==='http'||MODE==='http-proxy'){
    server=http.createServer((req,res)=>serveSmoke(req,res,html,root));
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
    httpPort=server.address().port;
  }
  const appUrl=appUrlFor(MODE,{httpPort,fileUrl,hash:'#view=clockView'});
  let proxy=null;
  if(MODE==='http-proxy')proxy=await startLoopbackProxy();
  const chrome=launchChrome({prefix:'oscp-life-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {ws,rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');
    await rpc.send('Page.navigate',{url:appUrl});
    const ev=expression=>evaluate(rpc,expression);
    const ready=await waitFor(()=>ev(`document.readyState==='complete'&&window.OSCP_IMPORT_SAFETY?.ownsHandlers()===true&&!!document.getElementById('clockNowStart')`));
    if(!ready) throw new Error('app did not become lifecycle-ready');
    const result=JSON.parse(await ev(`(async()=>{document.getElementById('addTarget').click();const t=targets[targets.length-1];t.ip='10.10.10.77';t.host='ci-dry-run';t.role='linux';t.notes='CI lifecycle evidence';t.status.foothold=true;activeTargetId=t.id;saveTargets();document.getElementById('clockNowStart').click();document.getElementById('saveExamClock').click();const payload=JSON.parse(JSON.stringify(sessionPayload(false))),before={id:t.id,ip:t.ip,host:t.host,notes:t.notes,active:activeTargetId,clock:payload.examClock?.start||'',schema:payload.version};targets=[];credentials=[];favorites=[];evidenceVault=[];activeTargetId='';sessionSecrets={};sessionCredentialSecrets={};saveTargets();saveOps();saveVault();examClock={start:''};safeStoreRemove(STORE+'examClock');renderClock();await window.OSCP_IMPORT_SAFETY.restoreObject(payload,'CI lifecycle dry-run');const after=sessionPayload(false),a=after.targets.find(x=>x.id===before.id);return JSON.stringify({before,after:{id:a?.id,ip:a?.ip,host:a?.host,notes:a?.notes,active:after.activeTargetId,clock:after.examClock?.start||'',schema:after.version},count:after.targets.length,countdown:document.getElementById('attackCountdown')?.textContent||'',owners:window.OSCP_IMPORT_SAFETY.ownsHandlers()})})()`));
    for(const k of['id','ip','host','notes','active','clock','schema']) if(result.before[k]!==result.after[k]) throw new Error(`lifecycle mismatch ${k}: `+JSON.stringify(result));
    if(result.count!==1||!result.owners||result.countdown==='--:--:--') throw new Error('lifecycle restore incomplete: '+JSON.stringify(result));
    // Round 2 #722: the dry-run above restores a live-created payload.
    // Also restore the REAL v16 fixture file — the oldest stored-prefix
    // version — and prove it migrates to schema 19 with its target intact.
    const v16=JSON.parse(await ev(`(async()=>{await window.OSCP_IMPORT_SAFETY.restoreObject(${JSON.stringify(v16Fixture)},'v16 fixture restore');const p=sessionPayload(false);return JSON.stringify({version:p.version,id:p.targets[0]?.id,active:p.activeTargetId,count:p.targets.length})})()`));
    if(v16.version!==19||v16.id!=='fixture-v16'||v16.active!=='fixture-v16'||v16.count<1) throw new Error('v16 fixture restore failed: '+JSON.stringify(v16));
    // Round 1 #594: encrypted export/import and target-only import, in the browser.
    // (a) Encrypted: export the live session, prove a wrong passphrase fails
    // at the API, then decrypt with the right passphrase and restore it.
    const enc=JSON.parse(await ev(`(async()=>{
      const before=sessionPayload(false);
      const container=await encryptPayload(before,'smoke-life-pass');
      let wrongErr='';
      try{await decryptPayload(container,'smoke-wrong-pass')}catch(e){wrongErr=e.message||String(e)}
      const back=await decryptPayload(container,'smoke-life-pass');
      await window.OSCP_IMPORT_SAFETY.restoreObject(back,'encrypted restore');
      const after=sessionPayload(false);
      return JSON.stringify({wrongErr,restoredId:after.targets[0]?.id||'',beforeId:before.targets[0]?.id||''});
    })()`));
    if(!/Wrong passphrase or corrupted backup file/.test(enc.wrongErr)) throw new Error('Encrypted lifecycle: wrong passphrase did not fail as expected: '+JSON.stringify(enc));
    if(enc.restoredId!==enc.beforeId) throw new Error('Encrypted lifecycle: correct-passphrase restore lost the target: '+JSON.stringify(enc));
    // (b) Target-only: import a fresh target through the #importTargets file
    // input (the UI path, with its confirm dialog) and prove it lands.
    // The import replaces the target list, so the check asserts presence.
    await ev(`(async()=>{
      const p=targetOnlyPayload();
      p.targets=[{id:'smoke-target-only',ip:'10.20.30.40',host:'smoke-target-only',role:'linux',signals:[],stage:'new'}];
      const file=new File([JSON.stringify(p)],'smoke-targets.json',{type:'application/json'});
      const dt=new DataTransfer();dt.items.add(file);
      const input=document.getElementById('importTargets');
      input.files=dt.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
      return 'dispatched';
    })()`);
    const tgtDialog=await waitForDialog(rpc,10000);
    if(!tgtDialog||tgtDialog.params?.type!=='confirm'||!/target-only import/i.test(tgtDialog.params?.message||'')) throw new Error('Target-only import did not ask for confirmation: '+JSON.stringify(tgtDialog?.params||null));
    await rpc.send('Page.handleJavaScriptDialog',{accept:true});
    const tgtAfter=JSON.parse(await ev(`JSON.stringify({ids:sessionPayload(false).targets.map(t=>t.id),active:sessionPayload(false).activeTargetId})`));
    if(!tgtAfter.ids.includes('smoke-target-only')) throw new Error('Target-only import did not land: '+JSON.stringify(tgtAfter));
    // Round 1 #603: timers must survive a real page reload — exam clock,
    // evidence timer and stuck timer, each with its own storage key.
    // The evidence timer lives on simpleExamView; the exam clock on clockView.
    await ev(`(async()=>{
      window.switchView('simpleExamView');
      document.getElementById('simpleTimerStart').click();
      window.switchView('clockView');
      document.getElementById('clockNowStart').click();
      document.getElementById('saveExamClock').click();
      const st=window.OSCP_STUCK_RESET.state();
      const running=st&&st.deadline>0&&st.deadline>Date.now();
      if(!running)window.OSCP_STUCK_RESET.start();
      return 'timers started';
    })()`);
    await delay(2000);
    const preWait=JSON.parse(await ev(`JSON.stringify({clock:document.getElementById('attackCountdown')?.textContent||'',evidence:document.getElementById('simpleTimerDisplay')?.textContent||'',stuckDeadline:window.OSCP_STUCK_RESET.state().deadline||0})`));
    await rpc.send('Page.navigate',{url:appUrl});
    const ready2=await waitFor(()=>ev(`document.readyState==='complete'&&window.OSCP_IMPORT_SAFETY?.ownsHandlers()===true&&!!document.getElementById('clockNowStart')`));
    if(!ready2) throw new Error('app did not become lifecycle-ready after reload');
    const post=JSON.parse(await ev(`(async()=>{
      window.switchView('simpleExamView');
      const evidence=document.getElementById('simpleTimerDisplay')?.textContent||'';
      const stored=JSON.parse(localStorage.getItem('oscp_v16_evidenceTimer')||'null');
      window.switchView('clockView');
      const st=window.OSCP_STUCK_RESET.state();
      return JSON.stringify({clock:document.getElementById('attackCountdown')?.textContent||'',evidence,evidenceRunning:stored?.running===true,stuckDeadline:st?.deadline||0,stuckExpired:!!st?.expired,keys:{exam:!!localStorage.getItem('oscp_v16_examClock'),evidence:!!localStorage.getItem('oscp_v16_evidenceTimer'),stuck:!!localStorage.getItem('oscp_v16_stuckTimer')}});
    })()`));
    const secs=s=>{const m=/^(\d+):(\d+)$/.exec(s||'');return m?+m[1]*60+ +m[2]:-1};
    if(post.clock==='--:--:--') throw new Error('Exam clock did not survive reload: '+JSON.stringify(post));
    if(!post.evidenceRunning||secs(post.evidence)<=0) throw new Error('Evidence timer did not survive reload running: '+JSON.stringify({before:preWait.evidence,after:post}));
    if(secs(post.evidence)<secs(preWait.evidence)) throw new Error('Evidence timer went backwards across reload: '+JSON.stringify({before:preWait.evidence,after:post.evidence}));
    if(!(post.stuckDeadline>0)||post.stuckExpired) throw new Error('Stuck timer did not survive reload: '+JSON.stringify(post));
    if(!post.keys.exam||!post.keys.evidence||!post.keys.stuck) throw new Error('Timer storage keys missing after reload: '+JSON.stringify(post.keys));
    const ex=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(ex.length) throw new Error('browser exception during lifecycle dry-run');
    close();
    console.log('Session lifecycle dry-run passed:',JSON.stringify({mode:MODE,create:true,clock:true,export:true,wipe:true,restore:true,compare:true,v16FixtureRestore:true,encryptedImport:true,targetOnlyImport:true,timerPersistenceAcrossReload:true}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}
main().catch(e=>{
  console.error('Session lifecycle dry-run failed:',e.message);
  process.exitCode=1;
});
