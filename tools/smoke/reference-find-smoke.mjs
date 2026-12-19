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
    // 19 Dec 2026 Raw-button regression: Copy and Raw rendered exactly on
    // top of each other (theme CSS outranked .rawCopy), Copy was
    // unreachable and Raw gave no toast, so it looked like Raw did not
    // copy. Assert both buttons are separately placed, Raw copies the
    // unfilled template, Copy copies the variable-filled command, the
    // textarea fallback works when the clipboard API is absent, and the
    // user gets visible feedback.
    const codeReady=await waitFor(async()=>await ev(`window.OSCP_CODE_BLOCKS_READY===true&&document.querySelectorAll('#referenceRoot .rawCopy').length>0`),30000);
    if(!codeReady) throw new Error('Reference code blocks did not prepare Copy/Raw buttons');
    const copyCheck=JSON.parse(await ev(`(async()=>{
      const targetInput=document.querySelector('[data-setting="TARGET"]');
      if(targetInput){targetInput.value='10.10.10.99';targetInput.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('saveSettings')?.click()}
      await new Promise(r=>setTimeout(r,300));
      window.__copyWrites=[];window.confirm=()=>true;
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copyWrites.push(String(t))}}});
      const pres=[...document.querySelectorAll('#referenceRoot pre')].filter(p=>p.querySelector('.rawCopy')&&p.querySelector('.copybtn:not(.rawCopy)')&&(p.querySelector('code')?.dataset.raw||'').includes('$IP')).slice(0,3);
      const samples=[];
      for(const p of pres){
        const raw=p.querySelector('.rawCopy'),copy=p.querySelector('.copybtn:not(.rawCopy)'),code=p.querySelector('code');
        const rr=raw.getBoundingClientRect(),cr=copy.getBoundingClientRect();
        const overlap=rr.left<cr.right&&cr.left<rr.right&&rr.top<cr.bottom&&cr.top<rr.bottom;
        let n=window.__copyWrites.length;
        raw.click();await new Promise(r=>setTimeout(r,250));
        const rawWrite=window.__copyWrites.slice(n);n=window.__copyWrites.length;
        const rawToast=document.getElementById('toast')?.textContent||'';
        const rawStatus=p.querySelector('.copyStatus')?.textContent||'';
        copy.click();await new Promise(r=>setTimeout(r,250));
        const copyWrite=window.__copyWrites.slice(n);
        samples.push({overlap,rawRight:getComputedStyle(raw).right,copyRight:getComputedStyle(copy).right,rawWrite,copyWrite,rawToast,rawStatus,datasetHasIP:code.dataset.raw.includes('$IP')});
      }
      // Fallback: no clipboard API -> temporary textarea + execCommand.
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});
      let fallbackValue=null;const origExec=document.execCommand.bind(document);
      document.execCommand=c=>{fallbackValue=document.activeElement?.value??null;return c==='copy'?true:origExec(c)};
      const p0=pres[0];p0.querySelector('.rawCopy').click();await new Promise(r=>setTimeout(r,250));
      document.execCommand=origExec;
      return JSON.stringify({samples,fallbackValue,fallbackStatus:p0.querySelector('.copyStatus')?.textContent||''});
    })()`));
    if(copyCheck.samples.length<3) throw new Error('Copy/Raw check found too few $IP blocks: '+JSON.stringify(copyCheck));
    for(const s of copyCheck.samples){
      if(s.overlap) throw new Error('Copy and Raw buttons overlap: '+JSON.stringify(s));
      if(s.rawWrite.length!==1||!s.rawWrite[0].includes('$IP')||s.rawWrite[0].includes('10.10.10.99')) throw new Error('Raw did not copy the unfilled template: '+JSON.stringify(s));
      if(s.copyWrite.length!==1||!s.copyWrite[0].includes('10.10.10.99')||s.copyWrite[0].includes('$IP')) throw new Error('Copy did not copy the filled command: '+JSON.stringify(s));
      if(!/Raw template copied/.test(s.rawStatus)||!/Raw template copied/.test(s.rawToast)) throw new Error('Raw copy gave no visible feedback: '+JSON.stringify(s));
    }
    if(!copyCheck.fallbackValue||!copyCheck.fallbackValue.includes('$IP')||!/Raw template copied/.test(copyCheck.fallbackStatus)) throw new Error('Raw textarea fallback failed: '+JSON.stringify(copyCheck));
    // 19 Dec 2026 no-inner-scroll regression: user screenshot of a capped
    // [AD:BLOODHOUND] block, "i dont want this type of minimization
    // anywhere". No display block in Full Reference may hide content
    // behind an internal vertical scrollbar; blocks expand to full
    // height and the page scrolls (horizontal line scroll is allowed).
    const expandCheck=JSON.parse(await ev(`(()=>{
      const blocks=[...document.querySelectorAll('#referenceRoot pre,#referenceRoot table,#referenceRoot .refExamQuickstart,#referenceRoot .privescUnifiedIndex')];
      const capped=blocks.filter(el=>{const oy=getComputedStyle(el).overflowY;return (oy==='auto'||oy==='scroll')&&el.scrollHeight>el.clientHeight+1});
      const pres=[...document.querySelectorAll('#referenceRoot pre')];
      return JSON.stringify({blocks:blocks.length,pres:pres.length,capped:capped.length,tallestPre:Math.max(0,...pres.map(p=>p.clientHeight)),bloodhound:[...document.querySelectorAll('#referenceRoot pre')].filter(p=>p.textContent.includes('[AD:BLOODHOUND]')).map(p=>({h:p.clientHeight,sh:p.scrollHeight,oy:getComputedStyle(p).overflowY}))});
    })()`));
    if(expandCheck.capped!==0||expandCheck.tallestPre<=360) throw new Error('Reference display blocks still inner-scroll: '+JSON.stringify(expandCheck));
    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length) throw new Error('Uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1000));
    close();
    console.log('Reference find browser gate passed:',JSON.stringify({mode:MODE,apiMatches:total,next:true,previous:true,keyboard:true,spacedQueries:true,f3:true,collapsedDetails:true,clear:true,firstMark:true,copyRawButtons:true,expandedBlocks:true}));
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
