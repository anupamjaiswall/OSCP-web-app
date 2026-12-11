// Hinglish build smoke (11 Dec 2026, owner option 1): hinglish.html must
// boot like index.html — complete-scripts stage, critical controls, 48
// views, reference payload present, English-version cross-link, lang="hi",
// zero uncaught exceptions. Modes mirror the other smokes: http (CI),
// file (this VM), http-proxy (this VM's loopback-proxy http path).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import http from 'node:http';
import {assertNode22,parseSmokeMode,launchChrome,connectDevTools,evaluate,waitFor,startLoopbackProxy,loopbackProxyArgs,CRITICAL_CONTROLS} from './harness.mjs';
const MODE=parseSmokeMode(process.argv.slice(2));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const appFile=path.join(root,'hinglish.html');
assertNode22();
async function main(){
  const html=fs.readFileSync(appFile,'utf8');
  let server=null,httpPort=0;
  if(MODE==='http'||MODE==='http-proxy'){
    server=http.createServer((req,res)=>{
      const clean=String(req.url||'').split('?')[0];
      if(clean==='/'||clean==='/hinglish.html'||clean==='/index.html'){
        res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
        res.end(html);return;
      }
      res.writeHead(404,{'content-type':'text/plain'});res.end('not found: '+clean);
    });
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
    httpPort=server.address().port;
  }
  const appUrl=MODE==='file'?pathToFileURL(appFile).href+'#view=simpleExamView':'http://127.0.0.1:'+httpPort+'/hinglish.html#view=simpleExamView';
  let proxy=null;
  if(MODE==='http-proxy')proxy=await startLoopbackProxy();
  const chrome=launchChrome({prefix:'oscp-hinglish-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');
    await rpc.send('Page.navigate',{url:appUrl});
    const ev=expression=>evaluate(rpc,expression);
    const ready=await waitFor(async()=>await ev(`document.readyState==='complete'&&window.__OSCP_BOOT_STAGE__==='complete-scripts'`),30000);
    if(!ready)throw new Error('Hinglish app did not reach complete-scripts boot stage');
    const probe=JSON.parse(await ev(`JSON.stringify({
      lang:document.documentElement.lang,
      title:document.title,
      views:document.querySelectorAll('section.view').length,
      controls:${JSON.stringify(CRITICAL_CONTROLS)}.map(id=>!!document.getElementById(id)),
      crossLink:!!document.querySelector('a[href="index.html"]'),
      referencePayload:(document.getElementById('referencePayload')?.textContent||'').length,
      startVisible:!!document.querySelector('#simpleExamView.active, #simpleExamView:not([hidden])')
    })`));
    if(probe.lang!=='hi')throw new Error('Hinglish lang attribute is not hi: '+JSON.stringify(probe));
    if(probe.views!==48)throw new Error('Hinglish view count is not 48: '+JSON.stringify(probe));
    if(probe.controls.some(c=>!c))throw new Error('Hinglish critical controls missing: '+JSON.stringify(probe));
    if(!probe.crossLink)throw new Error('Hinglish English-version cross-link missing');
    if(!(probe.referencePayload>100000))throw new Error('Hinglish reference payload missing or truncated: '+probe.referencePayload);
    const refReady=await waitFor(async()=>await ev(`window.OSCP_REFERENCE_READY===true`),30000);
    if(!refReady)throw new Error('Hinglish reference did not hydrate');
    const selfTestsRaw=await ev(`(()=>{if(typeof runV16SelfTests!=='function')return JSON.stringify({missing:true});const s=runV16SelfTests();return JSON.stringify({total:s.total,pass:s.pass,fail:s.fail,failed:s.rows.filter(x=>!x.pass).map(x=>({name:x.name,observed:x.observed}))})})()`);
    const selfTests=JSON.parse(selfTestsRaw||'{}');
    if(selfTests.missing||selfTests.fail>0)throw new Error('Hinglish built-in self-tests failed: '+selfTestsRaw);
    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length)throw new Error('Uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1000));
    close();
    console.log('Hinglish browser gate passed:',JSON.stringify({mode:MODE,views:probe.views,referencePayload:probe.referencePayload,crossLink:true,selfTests:selfTests.pass+'/'+selfTests.total}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}
main().catch(e=>{
  console.error('Hinglish browser gate failed:',e.message);
  process.exitCode=1;
});
