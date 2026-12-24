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
  const appUrl=appUrlFor(MODE,{httpPort,fileUrl,hash:'#view=toolArsenalView'});
  let proxy=null;
  if(MODE==='http-proxy')proxy=await startLoopbackProxy();
  const chrome=launchChrome({prefix:'oscp-tooling-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {ws,rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');
    await rpc.send('Page.navigate',{url:appUrl});
    const ev=expression=>evaluate(rpc,expression);
    const ready=await waitFor(async()=>await ev(`document.readyState==='complete'&&!!window.OSCP_TOOLING_2026_CORE&&!!window.OSCP_TOOLING_2026&&!!document.getElementById('tooling2026Desk')&&!!document.getElementById('toolingReadinessRows')&&document.getElementById('toolArsenalView')?.classList.contains('active')`),25000);
    if(!ready) throw new Error('Tooling desk/readiness did not boot');
    const initial=JSON.parse(await ev(`JSON.stringify({count:document.getElementById('toolCount')?.textContent||'',desk:document.getElementById('tooling2026Desk')?.textContent||'',hero:[...document.querySelectorAll('#toolArsenalView .hero .chip')].map(x=>x.textContent).join(' '),penelope:typeof TOOL_ARSENAL!=='undefined'&&TOOL_ARSENAL.some(x=>x.id==='penelope'),rusthound:typeof TOOL_ARSENAL!=='undefined'&&TOOL_ARSENAL.some(x=>x.id==='rusthound-ce'),readiness:document.getElementById('toolingReadinessStatus')?.textContent||''})`));
    if(!initial.penelope||!initial.rusthound||!/Primary answers the question/.test(initial.desk)||!/Penelope/.test(initial.desk)||!/29 RECOMMENDED/.test(initial.hero+initial.count)||!/readiness unknown/i.test(initial.readiness)) throw new Error('Tooling desk/defaults missing: '+JSON.stringify(initial));
    const penelope=JSON.parse(await ev(`(()=>{const s=document.getElementById('toolScope'),q=document.getElementById('toolSearch');s.value='all';s.dispatchEvent(new Event('change',{bubbles:true}));q.value='penelope';q.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>setTimeout(()=>r(JSON.stringify({text:document.getElementById('toolGrid')?.textContent||'',cards:document.querySelectorAll('#toolGrid .toolCard').length})),180))})()`));
    // 21 Dec 2026 situation search: a name query ranks that tool first but
    // also shows related cards, so assert first-card identity, not count 1.
    if(penelope.cards<1||!/^Penelope \(OSCP-safe mode\)/.test(penelope.text)||!/-O -p/.test(penelope.text)) throw new Error('Penelope tooling card incorrect: '+JSON.stringify(penelope));
    const rusthound=JSON.parse(await ev(`(()=>{const q=document.getElementById('toolSearch');q.value='rusthound';q.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>setTimeout(()=>{const cards=[...document.querySelectorAll('#toolGrid .toolCard')].map(x=>x.textContent||'');r(JSON.stringify({texts:cards,cards:cards.length,dedicated:cards.some(x=>/^RustHound-CE/.test(x)&&/bloodhound-ce-python/.test(x))}))},180))})()`));
    if(rusthound.cards<1||!rusthound.dedicated) throw new Error('RustHound fallback card incorrect: '+JSON.stringify(rusthound));
    const nuclei=JSON.parse(await ev(`(()=>{const s=document.getElementById('toolScope'),q=document.getElementById('toolSearch');s.value='best';s.dispatchEvent(new Event('change',{bubbles:true}));q.value='nuclei';q.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>setTimeout(()=>r(JSON.stringify({cards:document.querySelectorAll('#toolGrid .toolCard').length,text:document.getElementById('toolGrid')?.textContent||''})),180))})()`));
    // Situation search may surface manual web alternatives for "nuclei";
    // the invariant is that no Nuclei card itself is promoted/listed.
    if(/(^|\n)Nuclei\b/.test(nuclei.text)) throw new Error('Nuclei was incorrectly promoted into recommended defaults: '+JSON.stringify(nuclei));
    const inventory=JSON.parse(await ev(`JSON.stringify({script:window.OSCP_TOOLING_2026.inventoryScript(),groups:window.OSCP_TOOLING_2026_CORE.READINESS_GROUPS.length})`));
    if(inventory.groups<12||!/oscp-tool-preflight\.json/.test(inventory.script)||!/shutil\.which/.test(inventory.script)||/\b(?:apt|pip|wget)\b/.test(inventory.script)||/https?:\/\//.test(inventory.script)) throw new Error('Readiness inventory script is not local-only: '+JSON.stringify(inventory));
    const readyState=JSON.parse(await ev(`(()=>{const groups=window.OSCP_TOOLING_2026_CORE.READINESS_GROUPS;preflightData={generated:'browser-test',tools:groups.map(g=>({tool:g.any[0],priority:g.level==='must'?'core':'optional',present:true,path:'/usr/bin/'+g.any[0],version:''}))};window.OSCP_TOOLING_2026.refreshReadiness();return JSON.stringify({status:document.getElementById('toolingReadinessStatus')?.textContent||'',groups:window.OSCP_TOOLING_2026_CORE.READINESS_GROUPS.length,rows:[...document.querySelectorAll('#toolingReadinessRows .toolingReadyRow')].map(x=>x.textContent||'')})})()`));
    if(!/must-have \d+\/\d+/.test(readyState.status)||readyState.rows.some(x=>/Missing:/.test(x))) throw new Error('Complete readiness fixture not rendered as ready: '+JSON.stringify(readyState));
    // Round 1 #596: the rendered row count must equal the group count the
    // core reports — a status line alone would pass with a short list.
    if(readyState.rows.length!==readyState.groups) throw new Error('Readiness rows do not match the group count: '+JSON.stringify({rows:readyState.rows.length,groups:readyState.groups}));
    const missing=JSON.parse(await ev(`(()=>{preflightData.tools=preflightData.tools.filter(x=>x.tool!=='nmap');window.OSCP_TOOLING_2026.refreshReadiness();return JSON.stringify({status:document.getElementById('toolingReadinessStatus')?.textContent||'',port:[...document.querySelectorAll('#toolingReadinessRows .toolingReadyRow')].find(x=>/Port discovery/.test(x.textContent||''))?.textContent||''})})()`));
    if(!/Missing:.*nmap/i.test(missing.port)) throw new Error('Missing critical tool was not surfaced: '+JSON.stringify(missing));
    // 21 Dec 2026: one combined search — situation query finds the tool,
    // labelled with its source; reference filter shows combined hits too.
    const combined=JSON.parse(await ev(`(()=>{const hits=window.OSCP_COMBINED_SEARCH.search('share passwords',8);return JSON.stringify(hits.map(h=>({title:h.title,source:h.source,anchor:h.anchor})))})()`));
    if(!combined.length||combined[0].source!=='Best Tools'||!/Snaffler/.test(combined[0].title)) throw new Error('Combined search top hit wrong: '+JSON.stringify(combined));
    if(combined.some(h=>!h.source)) throw new Error('Combined result without source label: '+JSON.stringify(combined));
    // 23 Dec 2026: user could not find pyGPOAbuse/SharpGPOAbuse — they lived
    // only inside the BloodHound ACL srcdoc iframe, whose text search cannot
    // see, so name queries returned []. Cards + aliases must fix that.
    for(const [q,want] of [['pygpoabuse','pyGPOAbuse'],['SharpGPOAbuse','SharpGPOAbuse'],['gpo abuse','pyGPOAbuse']]){
      const hits=JSON.parse(await ev(`JSON.stringify(window.OSCP_COMBINED_SEARCH.search(${JSON.stringify(q)},8).map(h=>({title:h.title,source:h.source})))`));
      // 24 Dec 2026 recovery audit (D1): the exact Best Tools card is the
      // top hit; the BloodHound ACL walkthrough stays reachable below it.
      if(!(hits[0]?.source==='Best Tools'&&hits[0].title.includes(want))) throw new Error('Combined search "'+q+'" top hit must be '+want+' (Best Tools): '+JSON.stringify(hits));
      if(!hits.some(h=>h.source==='BloodHound ACL')) throw new Error('Combined search "'+q+'" must keep the BloodHound ACL walkthrough reachable: '+JSON.stringify(hits));
    }
    // D1: bloodhound -> BloodHound CE card; print nightmare -> 11.16.
    for(const [q,wantTitle,wantSource] of [['bloodhound','BloodHound CE','Best Tools'],['print nightmare','11.16','Reference'],['john','John','Best Tools'],['nmap','Nmap','Best Tools']]){
      const hits=JSON.parse(await ev(`JSON.stringify(window.OSCP_COMBINED_SEARCH.search(${JSON.stringify(q)},8).map(h=>({title:h.title,source:h.source})))`));
      if(!(hits[0]?.source===wantSource&&hits[0].title.includes(wantTitle))) throw new Error('Combined search "'+q+'" top hit must be '+wantTitle+' ('+wantSource+'): '+JSON.stringify(hits));
    }
    // D5: exact tool-name search in Best Tools narrows and auto-opens.
    const exactTools=JSON.parse(await ev(`(()=>{switchView('toolArsenalView');const out={};for(const q of ['feroxbuster','evil-winrm','penelope','gpo abuse']){const s=document.getElementById('toolSearch');s.value=q;s.dispatchEvent(new Event('input',{bubbles:true}));const cards=[...document.querySelectorAll('#toolGrid .toolCard')];out[q]={n:cards.length,first:cards[0]?.querySelector('h3')?.textContent||'',open:cards.filter(c=>c.querySelector('details.cardDetail')?.open).map(c=>c.querySelector('h3')?.textContent||'')}}return JSON.stringify(out)})()`));
    for(const [q,want] of [['feroxbuster','Feroxbuster'],['evil-winrm','Evil-WinRM'],['penelope','Penelope'],['gpo abuse','pyGPOAbuse']]){
      const r=exactTools[q];
      if(!r||!r.first.includes(want)||!r.open.some(t=>t.includes(want))) throw new Error('Best Tools exact search "'+q+'" must rank and auto-open '+want+': '+JSON.stringify(r));
      if(q!=='gpo abuse'&&r.n>3) throw new Error('Best Tools exact search "'+q+'" must narrow to <=3 cards: '+JSON.stringify(r));
    }
    const refCombined=JSON.parse(await ev(`(()=>{switchView('referenceView');const f=document.getElementById('refReaderFilter');f.value='ipv6 relay';f.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>setTimeout(()=>r(JSON.stringify({box:document.getElementById('refCombinedResults')?.textContent||''})),250))})()`));
    if(!/mitm6/.test(refCombined.box)||!/Best Tools/.test(refCombined.box)) throw new Error('Reference filter combined results missing mitm6/Best Tools label: '+JSON.stringify(refCombined));
    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length) throw new Error('Uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1200));
    close();
    console.log('Tooling browser gate passed:',JSON.stringify({mode:MODE,desk:true,recommended:29,penelope:true,rusthound:true,nucleiDefault:false,readiness:true,missingCritical:true,rowCount:true,combinedSearch:true}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}
main().catch(e=>{
  console.error('Tooling browser gate failed:',e.message);
  process.exitCode=1;
});
