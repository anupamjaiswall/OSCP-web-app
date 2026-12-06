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
  const appUrl=appUrlFor(MODE,{httpPort,fileUrl,hash:'#view=referenceView'});
  let proxy=null;
  if(MODE==='http-proxy')proxy=await startLoopbackProxy();
  const chrome=launchChrome({prefix:'oscp-ref-find-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {ws,rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');
    await rpc.send('Page.navigate',{url:appUrl});
    const ev=expression=>evaluate(rpc,expression);
    const ready=await waitFor(async()=>await ev(`document.readyState==='complete'&&typeof window.OSCP_REFERENCE_FIND?.find==='function'&&!!document.getElementById('refFindInput')&&document.getElementById('referenceView')?.classList.contains('active')`),25000);
    if(!ready) throw new Error('Reference finder did not boot');
    await ev(`window.OSCP_REFERENCE.start()`);
    const hydrated=await waitFor(async()=>await ev(`window.OSCP_REFERENCE_READY===true&&document.querySelectorAll('#referenceRoot [id]').length>20`),20000);
    if(!hydrated) throw new Error('Reference did not hydrate');
    const direct=JSON.parse(await ev(`(()=>{const r=document.getElementById('referenceRoot'),result=window.OSCP_REFERENCE_FIND.find('api',{scroll:false});return JSON.stringify({hasApi:(r?.textContent||'').toLowerCase().includes('api'),result,state:window.OSCP_REFERENCE_FIND.state(),marks:document.querySelectorAll('#referenceRoot mark.refFindMark').length,firstMark:document.querySelector('#referenceRoot mark.refFindMark')?.textContent||'',active:document.querySelectorAll('#referenceRoot mark.refFindCurrent').length,count:document.getElementById('refFindCount')?.textContent||'',input:document.getElementById('refFindInput')?.value||''})})()`));
    if(!direct.hasApi||direct.state.total<2||direct.marks!==direct.state.total||direct.active!==1||direct.state.current!==1) throw new Error('Direct API finder failed: '+JSON.stringify(direct));
    // Round 1 #596: the mark itself must wrap the query text in the DOM,
    // not just a count the finder reports about itself.
    if(!/^api$/i.test(direct.firstMark||'')) throw new Error('First reference mark does not wrap the query: '+JSON.stringify(direct.firstMark));
    if(!direct.count.startsWith(`1 / ${direct.state.total} · `)) throw new Error('Initial current/total/remaining count incorrect: '+direct.count);
    const total=direct.state.total;
    await ev(`(()=>{window.OSCP_REFERENCE_FIND.clear();const i=document.getElementById('refFindInput');i.value='api';i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
    const first=await waitFor(async()=> {
      const raw=await ev(`JSON.stringify({state:window.OSCP_REFERENCE_FIND.state(),marks:document.querySelectorAll('#referenceRoot mark.refFindMark').length,active:document.querySelectorAll('#referenceRoot mark.refFindCurrent').length,count:document.getElementById('refFindCount')?.textContent||''})`);
      const s=JSON.parse(raw||'{}');
      return s.state?.total===total&&s.marks===total&&s.active===1&&s.state.current===1?s:false
    }
    ,5000);
    if(!first) throw new Error('Reference input/debounce path failed');
    // Regression: typing a space must not be trimmed out of the focused search field.
    await ev(`(()=>{const i=document.getElementById('refFindInput');i.focus();i.setSelectionRange(i.value.length,i.value.length);return true})()`);
    await rpc.send('Input.insertText', {
      text:' '
    }
    );
    await delay(350);
    // Longer than the 110ms search debounce.
    const spaced=JSON.parse(await ev(`JSON.stringify({value:document.getElementById('refFindInput')?.value,state:window.OSCP_REFERENCE_FIND.state()})`));
    if(spaced.value!=='api '||spaced.state.query!=='api'||spaced.state.total!==total) throw new Error('Typing a space was lost during search debounce: '+JSON.stringify(spaced));
    await rpc.send('Input.insertText', {
      text:'test'
    }
    );
    await delay(350);
    const phrase=JSON.parse(await ev(`JSON.stringify({value:document.getElementById('refFindInput')?.value,query:window.OSCP_REFERENCE_FIND.state().query})`));
    if(phrase.value!=='api test'||phrase.query!=='api test') throw new Error('Multi-word reference input was changed: '+JSON.stringify(phrase));
    await ev(`(()=>{const i=document.getElementById('refFindInput');i.value='api';i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
    const restored=await waitFor(async()=>JSON.parse(await ev(`JSON.stringify(window.OSCP_REFERENCE_FIND.state())`)).total===total,5000);
    if(!restored) throw new Error('Reference matches did not recover after multi-word input');
    const next=JSON.parse(await ev(`(()=>{document.getElementById('refFindNext').click();return JSON.stringify({state:window.OSCP_REFERENCE_FIND.state(),count:document.getElementById('refFindCount').textContent,active:document.querySelectorAll('#referenceRoot mark.refFindCurrent').length})})()`));
    if(next.state.current!==2||!next.count.startsWith(`2 / ${total} · `)||next.active!==1) throw new Error('Next navigation failed: '+JSON.stringify(next));
    const prev=JSON.parse(await ev(`(()=>{document.getElementById('refFindPrev').click();return JSON.stringify({state:window.OSCP_REFERENCE_FIND.state(),count:document.getElementById('refFindCount').textContent})})()`));
    if(prev.state.current!==1||!prev.count.startsWith(`1 / ${total} · `)) throw new Error('Previous navigation failed: '+JSON.stringify(prev));
    const shiftEnter=JSON.parse(await ev(`(()=>{const i=document.getElementById('refFindInput');i.focus();i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',shiftKey:true,bubbles:true,cancelable:true}));return JSON.stringify(window.OSCP_REFERENCE_FIND.state())})()`));
    if(shiftEnter.current!==total) throw new Error('Shift+Enter did not wrap to previous match');
    const enter=JSON.parse(await ev(`(()=>{const i=document.getElementById('refFindInput');i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return JSON.stringify(window.OSCP_REFERENCE_FIND.state())})()`));
    if(enter.current!==1) throw new Error('Enter did not wrap to next match');
    const f3=JSON.parse(await ev(`(()=>{document.dispatchEvent(new KeyboardEvent('keydown',{key:'F3',bubbles:true,cancelable:true}));return JSON.stringify(window.OSCP_REFERENCE_FIND.state())})()`));
    if(f3.current!==2) throw new Error('F3 did not advance to next match');
    const detailsOpen=await ev(`(()=>{window.OSCP_REFERENCE_FIND.find('subdomain',{scroll:false});const m=[...document.querySelectorAll('#referenceRoot mark.refFindMark')].find(x=>x.closest('details'));if(!m)return 'missing';const d=m.closest('details');d.open=false;m.click();return d.open===true})()`);
    if(detailsOpen!==true) throw new Error('Hidden match did not expand ancestor details: '+String(detailsOpen));
    const cleared=JSON.parse(await ev(`(()=>{document.getElementById('refFindClear').click();return JSON.stringify({marks:document.querySelectorAll('#referenceRoot mark.refFindMark').length,state:window.OSCP_REFERENCE_FIND.state(),count:document.getElementById('refFindCount')?.textContent,input:document.getElementById('refFindInput')?.value})})()`));
    if(cleared.marks!==0||cleared.state.total!==0||cleared.count!=='0 / 0'||cleared.input!=='') throw new Error('Clearing reference finder failed: '+JSON.stringify(cleared));
    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length) throw new Error('Uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1000));
    close();
    console.log('Reference find browser gate passed:',JSON.stringify({mode:MODE,apiMatches:total,next:true,previous:true,keyboard:true,spacedQueries:true,f3:true,collapsedDetails:true,clear:true,firstMark:true}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}
main().catch(e=>{
  console.error('Reference find browser gate failed:',e.message);
  process.exitCode=1;
});
