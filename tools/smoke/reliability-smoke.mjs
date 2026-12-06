import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import http from 'node:http';
// Roast #588: Chrome launch, DevTools discovery, the CDP rpc wrapper and
// waitFor live in the shared harness now — this file used to redefine them.
import {assertNode22,serveSmoke,parseSmokeMode,appUrlFor,launchChrome,connectDevTools,evaluate,waitFor,delay,startLoopbackProxy,loopbackProxyArgs} from './harness.mjs';
const MODE=parseSmokeMode(process.argv.slice(2));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const appFile=path.join(root,'index.html');
const fileUrl=pathToFileURL(appFile).href;
assertNode22(); // Roast #694: smoke gates need the global WebSocket (Node 22+)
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
  const chrome=launchChrome({prefix:'oscp-reliability-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {ws,rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');
    await rpc.send('Page.navigate',{url:appUrl});
    const ev=expression=>evaluate(rpc,expression);
    const ready=await waitFor(async()=>await ev(`document.readyState==='complete'&&typeof window.OSCP_RELIABILITY_SAFETY?.runPreflight==='function'&&!!document.getElementById('reliabilitySafetyCard')&&!!document.getElementById('reliabilityClockBackup')`),25000);
    if(!ready) throw new Error('Reliability safety UI did not boot');
    const pure=JSON.parse(await ev(`(()=>{const c=window.OSCP_RELIABILITY_CORE,f=c.scanSecretLikeText({note:'password=ExampleSecret123',k:'-----BEGIN PRIVATE KEY-----'}),u=c.storageUsage([['oscp_v16_big','x'.repeat(8000)]],'oscp_v16_',10000);return JSON.stringify({findings:f.map(x=>({kind:x.kind,path:x.path,hasValue:Object.prototype.hasOwnProperty.call(x,'value')})),warning:u.warning,pct:u.pct})})()`));
    if(!pure.findings.some(x=>x.kind==='credential label')||!pure.findings.some(x=>x.kind==='private key')||pure.findings.some(x=>x.hasValue)||pure.warning!==true) throw new Error('Pure reliability logic failed: '+JSON.stringify(pure));
    const pre=JSON.parse(await ev(`(async()=>{const r=await window.OSCP_RELIABILITY_SAFETY.runPreflight();return JSON.stringify({summary:r.summary,count:r.rows.length,card:!!document.getElementById('reliabilitySafetyCard'),meter:document.getElementById('reliabilityStorageText')?.textContent||'',results:document.querySelectorAll('#reliabilityResults .reliabilityResult').length,rowTexts:[...document.querySelectorAll('#reliabilityResults .reliabilityResult')].map(r=>r.textContent.trim()),backup:!!document.getElementById('reliabilityBackupNow')})})()`));
    if(pre.summary.fail!==0||pre.count<7||pre.results!==pre.count||!pre.card||!pre.backup||!/localStorage/i.test(pre.meter)) throw new Error('Reliability preflight failed: '+JSON.stringify(pre));
    // Round 1 #596: do not trust the reported count alone — the rendered
    // rows must carry distinct, non-empty check names in the DOM.
    if(!Array.isArray(pre.rowTexts)||pre.rowTexts.length!==pre.count||pre.rowTexts.some(t=>typeof t!=='string'||t.length<5)||new Set(pre.rowTexts).size!==pre.rowTexts.length||!/secret|storage|clock/i.test(pre.rowTexts.join(' '))) throw new Error('Reliability preflight rows are not real DOM check names: '+JSON.stringify(pre.rowTexts));
    const exportWrapped=await ev(`document.getElementById('exportSession')?.dataset.secretLint==='1'`);
    if(exportWrapped!==true) throw new Error('Secret-free export lint wrapper missing');
    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length) throw new Error('Uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1000));
    close();
    console.log('Reliability browser gate passed:',JSON.stringify({mode:MODE,preflight:true,storage:true,secretLint:true,clockBackup:true,domRows:true}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}
main().catch(e=>{
  console.error('Reliability browser gate failed:',e.message);
  process.exitCode=1;
});
