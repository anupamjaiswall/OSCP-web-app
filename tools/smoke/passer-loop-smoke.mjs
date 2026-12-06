import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import http from 'node:http';
// Roast #588: Chrome launch, DevTools discovery, the CDP rpc wrapper and
// waitFor live in the shared harness now — this file used to redefine them.
import {assertNode22,serveSmoke,parseSmokeMode,appUrlFor,launchChrome,connectDevTools,evaluate,waitFor,delay,START_VIEW,startLoopbackProxy,loopbackProxyArgs} from './harness.mjs';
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
  const appUrl=appUrlFor(MODE,{httpPort,fileUrl,hash:'#view='+START_VIEW});
  let proxy=null;
  if(MODE==='http-proxy')proxy=await startLoopbackProxy();
  const chrome=launchChrome({prefix:'oscp-passer-loop-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {ws,rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');
    await rpc.send('Page.navigate',{url:appUrl});
    const ev=expression=>evaluate(rpc,expression);
    const ready=await waitFor(async()=>await ev(`document.readyState==='complete'&&!!window.OSCP_PASSER_CORE&&!!window.OSCP_PASSER_LOOP&&!!document.getElementById('v34PasserLoopCard')&&document.getElementById('simpleExamView')?.classList.contains('active')`),25000);
    if(!ready) throw new Error('Passer-derived exam loop did not boot');
    const core=JSON.parse(await ev(`JSON.stringify({ad:window.OSCP_PASSER_CORE.resetChecklist({role:'dc',ports:[{port:88,state:'open'},{port:389,state:'open'},{port:445,state:'open'}],creds:'CORP\\\\alice : secret'}).map(x=>x.id),web:window.OSCP_PASSER_CORE.resetChecklist({role:'web',ports:[{port:443,state:'open'}]}).map(x=>x.id)})`));
    if(!core.ad.includes('ad-context')||!core.ad.includes('cred-fanout')||!core.web.includes('web-depth')) throw new Error('State-aware reset branches missing: '+JSON.stringify(core));
    const seeded=JSON.parse(await ev(`(()=>{const t=newTarget();t.ip='10.10.10.10';t.role='dc';t.ports=[{port:88,proto:'tcp',state:'open',service:'kerberos'},{port:389,proto:'tcp',state:'open',service:'ldap'},{port:445,proto:'tcp',state:'open',service:'microsoft-ds'}];t.status={tcp:true};t.creds='CORP\\\\alice : secret';targets=[t];activeTargetId=t.id;saveTargets();window.OSCP_PASSER_LOOP.refresh();window.OSCP_PASSER_LOOP.open();return JSON.stringify({open:document.getElementById('v34FreshBackdrop')?.classList.contains('open'),text:document.getElementById('v34FreshList')?.textContent||'',metrics:document.getElementById('v34PasserMetrics')?.textContent||'',count:document.querySelectorAll('#v34FreshList input[type="checkbox"]').length})})()`));
    if(!seeded.open||seeded.count<6||!/Restart the AD chain/.test(seeded.text)||!/Full TCP · 1\/1/.test(seeded.metrics)) throw new Error('Fresh-eyes UI did not reflect active AD target: '+JSON.stringify(seeded));
    const checked=await ev(`(()=>{const c=document.querySelector('#v34FreshList input[type="checkbox"]');if(!c)return '';c.click();return document.getElementById('v34FreshStatus')?.textContent||''})()`);
    // Round 1 #596: the status text must name the same total the DOM
    // renders — a bare '1 /' prefix would pass even if the list were short.
    const checkedN=/^1 \/ (\d+)/.exec(checked||'');
    if(!checkedN||+checkedN[1]!==seeded.count) throw new Error('Fresh-eyes checklist status count does not match the rendered checkboxes: '+JSON.stringify({status:checked,rendered:seeded.count}));
    const stuckLink=await ev(`(()=>{window.OSCP_PASSER_LOOP.close();document.getElementById('examStuckBtn')?.click();return !!document.getElementById('v34FreshFromStuck')&&document.getElementById('examResetModal')?.classList.contains('open')})()`);
    if(!stuckLink) throw new Error('Existing stuck reset was not upgraded with fresh-eyes handoff');
    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length) throw new Error('Uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1200));
    close();
    console.log('Passer-loop browser gate passed:',JSON.stringify({mode:MODE,stateAware:true,ad:true,web:true,metrics:true,stuckHandoff:true,statusCount:true}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}
main().catch(e=>{
  console.error('Passer-loop browser gate failed:',e.message);
  process.exitCode=1;
});
