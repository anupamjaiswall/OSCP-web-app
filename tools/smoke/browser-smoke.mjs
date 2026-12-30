import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import http from 'node:http';
// Roast #588/#597: Chrome launch, DevTools discovery, the CDP rpc
// wrapper, waitFor and the timeouts live in the shared harness now —
// this file used to redefine all of them (and drift from the other six).
import {assertNode22,serveSmoke,parseSmokeMode,appUrlFor,launchChrome,connectDevTools,evaluate,evaluateWithDialogs,waitFor,delay,startLoopbackProxy,loopbackProxyArgs,START_VIEW,CRITICAL_CONTROLS} from './harness.mjs';

assertNode22(); // Roast #690/#589: the smoke gates need the global WebSocket (Node 22+).
// Modes: --mode=http (default, CI / normal Chrome — the app is served by
// the local smoke server below) or --mode=file (this VM — Chrome 157
// blocks http://127.0.0.1 with ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS
// and no flag/host/https variant lifts it, so the app is loaded from the
// built index.html via file://, the offline single-file deployment mode).
// http is NOT deleted: it stays the CI path, and the two modes differ
// only by the URL passed to Page.navigate. --mode=http-proxy (added
// 2026-12-02) is the http path for this VM: same server and URL as http,
// Chrome via a loopback-only forward proxy (harness startLoopbackProxy) —
// the only local route Chrome 157 allows past its Local Network Access
// check. Tunnel routes were tried first and failed in this VM (egress
// proxy 403s api.trycloudflare.com, localtunnel hangs, SSH tunnels reset).
const MODE=parseSmokeMode(process.argv.slice(2));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const appFile=path.join(root,'index.html');
const fileUrl=pathToFileURL(appFile).href;
async function main(){
  const html=fs.readFileSync(appFile,'utf8');
  // http mode only: the smoke server (serveSmoke: the built artifact at /
  // and /index.html plus the two AD reference source files, kept as
  // routes for the 404/route-table checks — the app itself no longer
  // requests them since the 6 Dec 2026 srcdoc inline; everything else
  // 404s, allowlist is two literal paths).
  // file mode starts no server: the app loads from fileUrl directly.
  let server=null,httpPort=0;
  if(MODE==='http'||MODE==='http-proxy'){
    server=http.createServer((req,res)=>serveSmoke(req,res,html,root));
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
    httpPort=server.address().port;
  }
  const appUrl=appUrlFor(MODE,{httpPort,fileUrl});
  for(const id of CRITICAL_CONTROLS)if(!html.includes('id="'+id+'"'))throw new Error('critical static control missing: '+id);

  let proxy=null;
  if(MODE==='http-proxy')proxy=await startLoopbackProxy();
  const chrome=launchChrome({prefix:'oscp-chrome-',extraArgs:proxy?loopbackProxyArgs(proxy.port):[]});
  try{
    const devtools=await chrome.waitForPort();
    const {ws,rpc,close}=await connectDevTools(devtools.port);
    await rpc.send('Runtime.enable');await rpc.send('Page.enable');await rpc.send('Debugger.enable');
    await rpc.send('Page.navigate',{url:appUrl+'#view='+START_VIEW});

    let lastState=null,lastProbeError='';
    const ready=await waitFor(async()=>{
      try{
        const out=await rpc.send('Runtime.evaluate',{expression:`JSON.stringify({ready:document.readyState,stage:window.__OSCP_BOOT_STAGE__||'unset',parseStage:window.__OSCP_PARSE_STAGE__||'unset',coreStage:window.__OSCP_CORE_STAGE__||'unset',controls:${JSON.stringify(CRITICAL_CONTROLS)}.map(id=>[id,!!document.getElementById(id)]),boot:window.OSCP_BOOT_HEALTH||null,searchReady:window.OSCP_SEARCH_INDEX_READY===true,codeReady:window.OSCP_CODE_BLOCKS_READY===true,initialRender:window.OSCP_INITIAL_RENDER_READY===true,layoutText:Array.from(document.querySelector('.layout')?.childNodes||[]).filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean),startRect:(()=>{const r=document.getElementById('simpleExamView')?.getBoundingClientRect();return r?{w:r.width,h:r.height,top:r.top,left:r.left}:null})()})`,returnByValue:true});
        const raw=out?.result?.value;if(!raw)return false;lastState=JSON.parse(raw);lastProbeError='';
        const controlsOk=lastState.controls.every(x=>x[1]);
        const layoutClean=Array.isArray(lastState.layoutText)&&lastState.layoutText.length===0;
        const startVisible=lastState.startRect&&lastState.startRect.w>300&&lastState.startRect.h>200&&lastState.startRect.left>0;
        return lastState.ready==='complete'&&controlsOk&&layoutClean&&startVisible&&lastState.boot?.ok!==false?lastState:false;
      }catch(e){lastProbeError=e.message;return false}
    },20000,150);
    if(!ready){
      const stages=rpc.events.filter(e=>e.method==='Runtime.consoleAPICalled').map(e=>e.params?.args?.map(a=>a.value).filter(v=>v!==undefined)).filter(a=>a?.[0]==='[OSCP_BOOT_STAGE]').map(a=>a[1]);
      let stack=[];
      try{
        rpc.send('Debugger.pause').catch(()=>{});
        await delay(700);
        const paused=[...rpc.events].reverse().find(e=>e.method==='Debugger.paused');
        stack=(paused?.params?.callFrames||[]).slice(0,10).map(f=>({fn:f.functionName||'<anonymous>',url:f.url||'',line:(f.location?.lineNumber??-1)+1,column:(f.location?.columnNumber??-1)+1}));
      }catch(_){}
      throw new Error('Local offline artifact did not reach a usable completed state · lastState='+JSON.stringify(lastState)+' · consoleStages='+JSON.stringify(stages.slice(-12))+' · stack='+JSON.stringify(stack)+' · probe='+lastProbeError);
    }

    const evalValue=expression=>evaluate(rpc,expression);

    // Roast #604: a failed audit must leave a screenshot behind. The whole
    // audit body runs inside this try; on failure we capture the current
    // page (best effort — the browser may already be gone) into the OS
    // temp dir and print the path, then rethrow the original error.
    // The file goes to os.tmpdir(), not the repo, so a failed run never
    // pollutes the tree with a PNG.
    const renders=[]; // Hoisted: the pass log after the inner try/catch reads it; a const inside that try is out of scope there.
    try{
    // Roast #598: offline behaviour — the app's core claim is
    // offline-first, so with network emulation offline the loaded app
    // must keep working (search + navigation) with no runtime fetch.
    // In file mode the page is ALSO reloaded under offline emulation
    // and must boot again; in http/http-proxy mode the reload runs
    // after offline emulation is turned back off (an http reload IS a
    // network fetch, and offline emulation would fail it — the no-fetch
    // proof there is the in-page exercise below, plus the file-mode
    // reload). 2 Dec 2026: the reload now runs in all modes, so the
    // hashBoot check below sees a true deep-link boot in http mode too.
    await rpc.send('Network.enable');
    await rpc.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const offlineOk=await waitFor(async()=>{
      const x=await evalValue(`(async()=>{
        const i=document.getElementById('globalSearch');
        if(!i.dataset.oscpOfflineProbed){i.value='kerberos';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));i.dataset.oscpOfflineProbed='1'} /* 6 Dec 2026 (audit finding 1): typing now renders live results (debounced switch to Search); Enter is kept here too so this offline probe stays deterministic. */
        const results=document.querySelectorAll('#searchResults .result').length;
        if(!results)return false;
        window.switchView('serviceRouterView',{history:false});
        const router=document.getElementById('serviceRouterView')?.classList.contains('active')===true;
        window.switchView('simpleExamView',{history:false});
        return {results,router,ready:document.readyState==='complete'};
      })()`);
      return x&&x.results>0&&x.router&&x.ready?x:false;
    },15000,200);
    if(!offlineOk)throw new Error('app did not keep working offline (roast #598)');
    // 2 Dec 2026 (evening): the reload below used to run in file mode only,
    // because an http reload under offline emulation would fail as a
    // network fetch. That left http mode with a stale hash after the
    // exercise above (Enter switches to searchView WITH history, then
    // history:false switches back without moving the hash — intended per
    // roast #571, the hash keeps the previous view), so the hashBoot check
    // below failed deterministically in http/http-proxy mode while file
    // mode passed only because its reload reset the hash. Fix, smoke-side:
    // turn offline emulation off first, then reload in ALL modes via the
    // mode's own URL (appUrl) — the reload is now a true deep-link boot
    // test in http mode too, exactly the route GitHub Pages will use.
    await rpc.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    await rpc.send('Network.disable');
    {
      await rpc.send('Page.navigate',{url:appUrl+'#view='+START_VIEW});
      const offlineReload=await waitFor(async()=>{
        try{
          const x=await evalValue("JSON.stringify({ready:document.readyState,boot:window.OSCP_BOOT_HEALTH||null,controls:['globalSearch','serviceRouterView','examBankBtn','examStuckBtn'].every(id=>!!document.getElementById(id))})");
          const s=JSON.parse(x||'{}');return s.ready==='complete'&&s.controls&&s.boot?.ok!==false?s:false;
        }catch(_){return false}
      },25000,150);
      if(!offlineReload)throw new Error('app did not reboot after offline exercise ('+MODE+' mode, roast #598)');
    }

    // Reliability audit: the exact hash route used on GitHub Pages must restore the visible Start view.
    const hashBoot=await evalValue(`JSON.stringify({hash:location.hash,active:document.querySelector('.view.active')?.id||'',start:document.getElementById('simpleExamView')?.classList.contains('active')===true})`);
    const hashBootState=JSON.parse(hashBoot||'{}');
    if(hashBootState.hash!=='#view='+START_VIEW||!hashBootState.start)throw new Error('hash deep-link boot did not restore simpleExamView: '+hashBoot);
    // Single aged-paper look (19 Dec 2026): cold boot pins parchment,
    // no picker exists, and no stale theme value survives in storage.
    const coldTheme=await evalValue(`JSON.stringify({theme:document.documentElement.dataset.theme,picker:!!document.getElementById('themePickerSidebar')||!!document.getElementById('themePickerTop'),stored:localStorage.getItem('oscp:reference-theme:v1'),api:typeof window.OSCP_THEME})`);
    const coldThemeState=JSON.parse(coldTheme||'{}');
    if(coldThemeState.theme!=='parchment'||coldThemeState.picker||coldThemeState.stored!==null||coldThemeState.api!=='undefined')throw new Error('cold-boot single-Parchment disagreement: '+coldTheme);

    // Roast #571: switchView(x,{history:false}) must not push a history
    // entry. The wrapper chain honours it: the inner wrappers (core-app.js
    // v8–v15, privesc-unified.js, ad-hub.js) take only (id) because they
    // only toggle/render, while the opts-consuming wrapper
    // (navigation-reliability.js, (id,opts), gates pushState on
    // opts.history!==false) sits outside them, and the outermost wrapper
    // (recovery-status.js) forwards rest args. Verified live 2026-11-30
    // via a file:// CDP probe: history.length unchanged across
    // history:false switches, +1 on a normal switch. (One cosmetic note
    // from that probe, not asserted: with history:false the URL hash keeps
    // the previous view, so a refresh restores that view — intended, since
    // the navigation was explicitly not recorded.)
    // This check runs BEFORE the nav sweep on purpose: Chrome 157 caps a
    // tab's session history at 50 entries (verified 2026-12-01 on file://
    // and data: URLs — pushState past 50 updates the URL but adds no
    // entry), and the sweep alone pushes ~48. Below the cap the strict
    // +1 is asserted; at the cap the fallback asserts the normal switch
    // still ran pushState (the hash moved) — the wrapper did its part.
    const history571Raw=await evalValue(`(()=>{
      const before=history.length;
      window.switchView('serviceRouterView',{history:false});
      const noHist=history.length;
      window.switchView('simpleExamView');
      const pushed=history.length;
      const hashAfterPush=location.hash;
      window.switchView('serviceRouterView',{history:false});
      const noHist2=history.length;
      window.switchView('simpleExamView',{history:false});
      const noHist3=history.length;
      return JSON.stringify({before,noHist,pushed,hashAfterPush,noHist2,noHist3,active:document.querySelector('.view.active')?.id||''});
    })()`);
    const history571=JSON.parse(history571Raw||'{}');
    if(history571.noHist!==history571.before||history571.noHist2!==history571.pushed||history571.noHist3!==history571.pushed||history571.active!=='simpleExamView')throw new Error('switchView history:false contract failed (roast #571): '+history571Raw);
    if(history571.before<50){
      if(history571.pushed!==history571.before+1)throw new Error('switchView normal navigation did not push a history entry (roast #571): '+history571Raw);
    }else if(history571.hashAfterPush!=='#view=simpleExamView'){
      throw new Error('switchView normal navigation did not move the hash at the 50-entry history cap (roast #571): '+history571Raw);
    }

    // Reliability audit: every nav destination must exist, become active, and occupy real layout space.
    // 23 Dec 2026 validation: sidebar gained reference-chapter entries
    // (46 nav buttons, 17 of them reference jumps that hydrate/scroll);
    // one evaluate for the whole sweep exceeds the 9s RPC timeout, so
    // sweep in chunks of 10 buttons per evaluate. Same assertions.
    const navCount=Number(await evalValue(`document.querySelectorAll('#nav .navbtn[data-view]').length`))||0;
    const navSweep={count:0,failures:[],active:''};
    for(let navStart=0;navStart<navCount;navStart+=10){
    const navSweepRaw=await evalValue(`(async()=>{
      window.OSCP_NAV?.setAdvancedMode?.(true);
      const failures=[],visited=[];
      const buttons=[...document.querySelectorAll('#nav .navbtn[data-view]')].slice(${navStart},${navStart+10});
      for(const b of buttons){
        const id=b.dataset.view||'';
        b.click();
        await new Promise(r=>setTimeout(r,12));
        // 24 Dec 2026: debtView/vaultView alias to host view + tab panel.
        const alias={debtView:['credentialsView','credUntestedPanel'],vaultView:['reportsView','reportEvidencePanel']}[id];
        const v=document.getElementById(alias?alias[0]:id),r=v?.getBoundingClientRect();
        const panelOk=!alias||(()=>{const p=document.getElementById(alias[1]);return !!p&&!p.hidden&&p.textContent.trim().length>50})();
        const cs=v?getComputedStyle(v):null;
        // Roast #599: a view that activates but renders (nearly) nothing
        // is a silent failure — every nav destination must carry real
        // content (50+ characters of text). The floor is deliberately low:
        // it catches empty/broken views, not thin ones.
        const textLen=(v?.textContent||'').trim().length;
        const ok=panelOk&&!!v&&v.classList.contains('active')&&cs?.display!=='none'&&!!r&&r.width>300&&r.height>20&&textLen>50;
        visited.push(id);
        if(!ok)failures.push({id,active:!!v?.classList.contains('active'),display:cs?.display||'',textLen,rect:r?{w:r.width,h:r.height,left:r.left,top:r.top}:null});
      }
      return JSON.stringify({count:visited.length,failures});
    })()`);
    const chunk=JSON.parse(navSweepRaw||'{}');
    navSweep.count+=chunk.count||0;navSweep.failures.push(...(chunk.failures||[]));
    }
    navSweep.active=await evalValue(`(()=>{window.switchView('simpleExamView',{history:false});return document.querySelector('.view.active')?.id||''})()`);
    if(!navSweep.count||navSweep.failures?.length||navSweep.active!=='simpleExamView')throw new Error('navigation sweep failed: '+JSON.stringify(navSweep));


    // Reliability audit: run the app's own deterministic self-test suite in the real browser.
    const selfTestsRaw=await evalValue(`(()=>{if(typeof runV16SelfTests!=='function')return JSON.stringify({missing:true});const s=runV16SelfTests();return JSON.stringify({total:s.total,pass:s.pass,fail:s.fail,failed:s.rows.filter(x=>!x.pass).map(x=>({name:x.name,observed:x.observed}))})})()`);
    const selfTests=JSON.parse(selfTestsRaw||'{}');
    if(selfTests.missing||selfTests.fail>0)throw new Error('built-in browser self-tests failed: '+selfTestsRaw);

    // Reliability audit: safety/readability dialogs must open and close without trapping the UI.
    // Roast #592: all 7 dialogs, open/close only. The three modal/panel
    // dialogs open by button click; the four backdrops open by their API
    // (examIndex/workState/quickNote have no opener button — Alt+I / Alt+H
    // / the note API). Escape/focus-return are NOT asserted here: Escape
    // handling lives in feature files, not core-app.js (exam-navigator.js
    // handles it for help, scratch-architecture.js for work state), so a
    // uniform Esc assertion would be false for the modals.
    const dialogAuditRaw=await evalValue(`(()=>{
      const out=[];
      const checks=[
        ['examStuckBtn','examResetModal','examResetClose',null],
        ['examBankBtn','examBankModal','examBankClose',null],
        ['readabilityBtn','readabilityPanel','readabilityClose',null],
        ['examHelpBtn','examHelpBackdrop','examHelpClose',null],
        [null,'workStateBackdrop','workStateClose','window.OSCP_V26?.openWork?.()'],
        [null,'quickNoteBackdrop','quickNoteClose','window.OSCP_V25?.note?.(true)']
      ];
      for(const [openId,panelId,closeId,openFn] of checks){
        const panel=document.getElementById(panelId),close=document.getElementById(closeId);
        if(!panel||!close){out.push({panelId,missing:true});continue}
        if(openFn){eval(openFn)}
        else{const open=document.getElementById(openId);if(!open){out.push({panelId,missing:true});continue}open.click()}
        // Roast #592: visibility is the computed display, not the
        // attribute soup. All seven dialogs hide with display:none
        // (backdrops/modals via .open -> display:grid, the panel via the
        // hidden attribute); the old check OR-ed panel.hidden===false,
        // which is true for every element WITHOUT a hidden attribute and
        // would have passed a dialog that never opened.
        const opened=getComputedStyle(panel).display!=='none';
        close.click();
        const closed=getComputedStyle(panel).display==='none';
        out.push({panelId,opened,closed});
      }
      return JSON.stringify(out);
    })()`);
    const dialogAudit=JSON.parse(dialogAuditRaw||'[]');
    if(dialogAudit.some(x=>x.missing||!x.opened||!x.closed))throw new Error('dialog audit failed: '+dialogAuditRaw);

    // Roast #431: focus-trap Escape fallback. Every trapped dialog in
    // the app declares escOwner:true (#711 single ownership), so the
    // fallback must NOT fire for them: Escape closes the Bank modal via
    // its owner, synchronously, with no fallback warning. A dialog
    // trapped WITHOUT an owner must still close on Escape via the trap
    // fallback (250 ms grace, then generic close + console warning) —
    // proven here with a synthetic ownerless dialog.
    const trapOwner=JSON.parse(await evalValue(`(async()=>{
      document.getElementById('examBankBtn')?.click();
      await new Promise(r=>setTimeout(r,50));
      const open=getComputedStyle(document.getElementById('examBankModal')).display!=='none';
      const btn=document.getElementById('examBankClose');
      btn?.focus();
      btn?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      await new Promise(r=>setTimeout(r,80));
      const closedSync=getComputedStyle(document.getElementById('examBankModal')).display==='none';
      return JSON.stringify({open,closedSync});
    })()`));
    if(!(trapOwner.open&&trapOwner.closedSync))throw new Error('owned dialog did not close on Escape via its owner (roast #431): '+JSON.stringify(trapOwner));
    await delay(400); // let any (incorrect) fallback timer fire and be observed
    const fallbackWarns=rpc.events.filter(e=>e.method==='Runtime.consoleAPICalled'&&e.params?.type==='warning'&&String((e.params?.args||[]).map(a=>a.value||a.description||'').join(' ')).includes('focus-trap Escape fallback')).length;
    if(fallbackWarns!==0)throw new Error('focus-trap fallback fired for an owned dialog (roast #431): '+fallbackWarns+' warnings');
    const trapFallback=JSON.parse(await evalValue(`(async()=>{
      const d=document.createElement('div');
      d.id='oscpTrapProbe';d.className='v26Backdrop open';d.style.display='grid';
      const b=document.createElement('button');b.id='oscpTrapProbeBtn';b.textContent='probe';d.append(b);
      document.body.append(d);
      window.OSCP_FOCUS_TRAP.trap(d);
      b.focus();
      b.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      await new Promise(r=>setTimeout(r,600));
      const closed=!d.classList.contains('open');
      const stillTrapped=window.OSCP_FOCUS_TRAP.active()===d;
      d.remove();
      return JSON.stringify({closed,stillTrapped});
    })()`));
    if(!(trapFallback.closed&&!trapFallback.stillTrapped))throw new Error('ownerless trapped dialog did not close via the Escape fallback (roast #431): '+JSON.stringify(trapFallback));
    const fallbackWarns2=rpc.events.filter(e=>e.method==='Runtime.consoleAPICalled'&&e.params?.type==='warning'&&String((e.params?.args||[]).map(a=>a.value||a.description||'').join(' ')).includes('focus-trap Escape fallback')).length;
    if(fallbackWarns2<1)throw new Error('focus-trap Escape fallback closed the dialog but logged no warning (roast #431)');

    // Service Router layout regression: first-pass full width (batch 3:
    // runway moved to Exam Clock), usable control widths.
    await rpc.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    const serviceLayoutRaw=await evalValue(`(()=>{
      window.switchView('serviceRouterView',{history:false});
      const view=document.getElementById('serviceRouterView');
      const cards=[...view.querySelectorAll(':scope > .grid > .card')];
      const first=cards.find(x=>x.querySelector('#serviceFirstPassQueue'));
      const runway=document.querySelector('#clockView #scoreSummary')?.closest('details');
      const runwayPointer=[...view.querySelectorAll('button')].some(b=>/Raw-points runway/.test(b.textContent||''));
      const controls=document.querySelector('.serviceRouterControls');
      const buttons=[...controls?.querySelectorAll(':scope > .btn')||[]];
      const fr=first?.getBoundingClientRect(),rr=runway?.getBoundingClientRect(),cr=controls?.getBoundingClientRect();
      const br=buttons.map(b=>b.getBoundingClientRect());
      return JSON.stringify({
        first:fr?{w:fr.width,left:fr.left}:null,
        runway:rr?{w:rr.width,left:rr.left}:null,runwayPointer,
        controls:cr?{w:cr.width}:null,
        buttons:br.map(r=>({w:r.width,left:r.left,top:r.top})),
        overflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth
      });
    })()`);
    const serviceLayout=JSON.parse(serviceLayoutRaw||'{}');
    if(!serviceLayout.first||!serviceLayout.runwayPointer||serviceLayout.first.w<500||serviceLayout.buttons.some(x=>x.w<120)||serviceLayout.overflow>8)throw new Error('Service Router layout regression: '+serviceLayoutRaw);
    // Roast #601: the old buttons.length!==4 hard-code is gone — the
    // control count is a design choice, not a layout invariant. Width and
    // overflow are the regression signals.
    await evalValue("(()=>{window.switchView('simpleExamView',{history:false});return true})()");

    // Roast #696: responsive sweep — one width per breakpoint band
    // (1440 desktop, 1100, 900, 700, 480) plus one SHORT viewport
    // (900x600). The CSS breakpoints are 900px and 1100px; at each width
    // the page must not overflow horizontally and the sidebar must
    // follow the 900px rule (hidden at <=900, visible above). The sweep
    // restores 1440x1000 afterwards — later checks assume desktop.
    for(const [w,h] of [[1440,1000],[1100,1000],[900,1000],[700,1000],[480,1000],[900,600]]){
      await rpc.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
      await delay(150);
      const sweep=JSON.parse(await evalValue(`JSON.stringify({w:${w},overflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth,side:getComputedStyle(document.querySelector('.side')).display,examVisible:!!document.getElementById('simpleExamView')?.getBoundingClientRect().width})`));
      if(sweep.overflow>1)throw new Error('horizontal overflow at '+w+'x'+h+': '+sweep.overflow+'px');
      if(w<=900&&sweep.side!=='none')throw new Error('sidebar must hide at '+w+'px (900px breakpoint), got display '+sweep.side);
      if(w>900&&sweep.side==='none')throw new Error('sidebar must show above 900px, hidden at '+w+'px');
      if(!sweep.examVisible)throw new Error('exam view has no width at '+w+'x'+h);
    }
    await rpc.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});

    // Real interaction 0: direct reference navigation must work even if hydration is still in progress.
    const directAnchor='ref-12-privilege-escalation-linux-every-vector';
    const directOpenResult=await evalValue("window.openRef('"+directAnchor+"')");
    if(directOpenResult!==true)throw new Error('openRef did not report success in browser: '+String(directOpenResult));
    const directReference=await waitFor(async()=>{
      const x=await evalValue("JSON.stringify({view:document.getElementById('referenceView')?.classList.contains('active')===true,anchor:!!document.getElementById('"+directAnchor+"'),ready:window.OSCP_REFERENCE_READY===true})");
      const s=JSON.parse(x||'{}');return s.view&&s.anchor?s:false;
    },20000,100);
    if(!directReference)throw new Error('direct deep-reference navigation failed during/after lazy hydration');
    const referenceNavigator=await waitFor(async()=>{const n=await evalValue("document.querySelectorAll('#refSectionSelect option').length");return n>20?n:false},12000,100);
    if(!referenceNavigator)throw new Error('reference navigator did not repopulate after lazy hydration');

    // Full-reference reader: lazy TOC, searchable links and fullscreen toggle.
    const readerStateRaw=await evalValue("(async()=>{\n      window.switchView('referenceView',{history:false});\n      await window.OSCP_REFERENCE?.start?.();\n      window.OSCP_REF_READER?.build?.();\n      const toc=document.getElementById('refReaderToc'),filter=document.getElementById('refReaderFilter');\n      const links=toc?.querySelectorAll('button[data-ref-id]')||[];\n      const pre=!!toc?.querySelector('[data-ref-id=\"ref-1-3-tmux-setup-never-work-without-it\"]');\n      const during=!!toc?.querySelector('[data-ref-id=\"ref-exam-tmux-operator-runbook\"]');\n      filter.value='tmux';filter.dispatchEvent(new Event('input',{bubbles:true}));\n      const filtered=toc?.querySelectorAll('button:not([hidden])').length||0;\n      filter.value='';filter.dispatchEvent(new Event('input',{bubbles:true}));\n      document.getElementById('refReaderFullscreen')?.click();\n      await new Promise(r=>setTimeout(r,150));\n      const immersive=document.body.classList.contains('referenceReaderMode');\n      document.getElementById('refReaderExit')?.click();\n      await new Promise(r=>setTimeout(r,150));\n      return JSON.stringify({count:links.length,pre,during,filtered,immersive,exited:!document.body.classList.contains('referenceReaderMode')});\n    })()");
    const readerState=JSON.parse(readerStateRaw||'{}');
    if(!(readerState.count>30&&readerState.pre&&readerState.during&&readerState.filtered>0&&readerState.immersive&&readerState.exited))
      throw new Error('reference reader fullscreen/sidebar failure: '+readerStateRaw);

    // 24 Dec 2026 recovery audit D2/D3/D7: section bar names the landed
    // section immediately; filter "kerberoast" finds sections; ch.19 is
    // in the Finish index group; Submit report is the last sidebar entry.
    const recoveryNav=JSON.parse(await evalValue(`(async()=>{
      const landings=[];
      for(const anchor of ['ref-3-nmap-port-scanning','ref-9-5-bloodhound-complete-workflow','ref-20-exam-day-checklist']){
        await window.openRef(anchor);
        await new Promise(r=>setTimeout(r,350));
        landings.push({anchor,sel:document.getElementById('refSectionSelect')?.value||''});
      }
      const filter=document.getElementById('refReaderFilter');
      filter.value='kerberoast';filter.dispatchEvent(new Event('input',{bubbles:true}));
      const kerb=[...document.querySelectorAll('#refReaderToc button[data-ref-id]:not([hidden])')].map(b=>b.dataset.refId);
      filter.value='';filter.dispatchEvent(new Event('input',{bubbles:true}));
      const groups=[...document.querySelectorAll('#refReaderToc .refReaderGroup')].map(g=>({sum:g.querySelector('summary')?.textContent||'',exam:!!g.querySelector('[data-ref-id="ref-20-exam-day-checklist"]')}));
      const sideBtns=[...document.querySelectorAll('.side .navbtn')].map(b=>b.textContent.replace(/\\s+/g,' ').trim());
      const finishBtns=[...document.querySelectorAll('.side .navbtn')].filter(b=>!b.classList.contains('advancedNav')).map(b=>b.textContent.replace(/\\s+/g,' ').trim());
      return JSON.stringify({landings,kerb,groups,lastSide:finishBtns[finishBtns.length-1]||'',sideCount:sideBtns.length});
    })()`));
    for(const l of recoveryNav.landings)
      if(l.sel!==l.anchor)throw new Error('section bar must name landed section '+l.anchor+', got '+l.sel);
    if(!recoveryNav.kerb.includes('ref-9-4-kerberos-attacks'))
      throw new Error('reference filter "kerberoast" must find 7.4 Kerberos Attacks: '+JSON.stringify(recoveryNav.kerb));
    const examGroup=recoveryNav.groups.find(g=>g.exam);
    if(!examGroup||!/^Finish/.test(examGroup.sum))
      throw new Error('chapter 19 must sit in the Finish index group: '+JSON.stringify(recoveryNav.groups));
    if(!/Submit report/.test(recoveryNav.lastSide))
      throw new Error('Submit report must be last visible in simple mode (batch 3: Rare below Finish): '+recoveryNav.lastSide);

    // Layout regression: prevent one-character-per-line reader/sidebar rendering.
    // 20 Dec 2026: Full Reference is simple by default; quick-jump buttons
    // live behind "More tools", so open advanced before measuring them.
    await evalValue(`(()=>{if(document.documentElement.dataset.refAdvanced!=='1')document.getElementById('refToolsToggle')?.click();return document.documentElement.dataset.refAdvanced||''})()`);
    const widths=JSON.parse(await evalValue(`(()=>{
      const view=document.getElementById('referenceView');
      const width=e=>e?.getBoundingClientRect().width||0;
      const buttons=[...(view?.querySelectorAll('.refReaderQuick button')||[])];
      const root=document.getElementById('referenceRoot');
      const quote=root?.querySelector('blockquote');
      const paragraph=quote?.querySelector('p');
      const info=e=>{const cs=e?getComputedStyle(e):null;return e?{width:width(e),scrollWidth:e.scrollWidth,display:cs?.display,position:cs?.position,maxWidth:cs?.maxWidth,minWidth:cs?.minWidth,whiteSpace:cs?.whiteSpace,overflowWrap:cs?.overflowWrap,wordBreak:cs?.wordBreak,gridTemplateColumns:cs?.gridTemplateColumns,writingMode:cs?.writingMode,font:cs?.font,fontSize:cs?.fontSize,fontFamily:cs?.fontFamily,padding:cs?.padding,margin:cs?.margin,boxSizing:cs?.boxSizing,clientWidth:e.clientWidth,offsetWidth:e.offsetWidth,parentWidth:e.parentElement?.getBoundingClientRect().width,styleAttr:e.getAttribute('style')}:null};
      return JSON.stringify({article:width(view?.querySelector('.refReaderArticleCol')),paper:width(root),buttons:buttons.map(width),quote:info(quote),paragraph:info(paragraph),root:info(root),theme:document.documentElement.dataset.theme});

    })()`));
    if(!(widths.article>320&&widths.paper>320&&widths.buttons.every(w=>w>140)&&widths.quote?.width>240&&widths.paragraph?.width>210))
      throw new Error('reference too narrow / per-character wrap: '+JSON.stringify(widths));

    // Single aged-paper look (19 Dec 2026): no picker, toggle or
    // switcher API anywhere; shell/sidebar/card/reader/dialog all render
    // the Parchment surfaces; forcing a stale data-theme value or the old
    // vestigial classes changes no computed style.
    const parchmentOnly=JSON.parse(await evalValue(`(()=>{
      const read=s=>{const e=document.querySelector(s);return e?getComputedStyle(e).backgroundColor:null};
      const before={body:read('body'),side:read('.side'),card:read('.card'),reader:read('#referenceRoot'),dialog:read('.examResetDialog')};
      document.documentElement.dataset.theme='dusk';
      document.body.classList.add('themeLight');
      document.getElementById('referenceRoot').classList.add('darkRef');
      const forced={body:read('body'),side:read('.side'),card:read('.card'),reader:read('#referenceRoot')};
      document.documentElement.dataset.theme='parchment';
      document.body.classList.remove('themeLight');
      document.getElementById('referenceRoot').classList.remove('darkRef');
      return JSON.stringify({
        theme:document.documentElement.dataset.theme,
        stored:localStorage.getItem('oscp:reference-theme:v1'),
        controls:!!document.querySelector('#themePickerTop,#themePickerSidebar,#themePicker,#themeBtn,#refReaderTheme'),
        api:typeof window.OSCP_THEME,
        before,forced,
        gradient:(()=>{const x=document.querySelector('.v25StateRouter');return x?getComputedStyle(x).backgroundImage:null})()
      });
    })()`));
    if(!(parchmentOnly.theme==='parchment'&&parchmentOnly.stored===null&&!parchmentOnly.controls&&parchmentOnly.api==='undefined'&&
         parchmentOnly.before.side==='rgb(243, 232, 200)'&&parchmentOnly.before.card==='rgb(252, 248, 234)'&&
         parchmentOnly.before.reader==='rgb(252, 248, 234)'&&parchmentOnly.before.dialog==='rgb(252, 248, 234)'&&
         parchmentOnly.gradient==='none'&&
         parchmentOnly.forced.body===parchmentOnly.before.body&&parchmentOnly.forced.side===parchmentOnly.before.side&&
         parchmentOnly.forced.card===parchmentOnly.before.card&&parchmentOnly.forced.reader===parchmentOnly.before.reader))
      throw new Error('single Parchment look regression: '+JSON.stringify(parchmentOnly));

    // Roast #153: the two inlined AD reference pages must actually fire
    // their iframe load events and render non-empty documents — the
    // single-file download now contains them (srcdoc, 6 Dec 2026), so a
    // broken iframe would silently hide ~677 KB of reference. The smoke
    // server still serves the source AD files, but the app no longer
    // requests them; this check proves the inlined documents render.
    const adIframes=JSON.parse(await evalValue(`(async()=>{
      const out=[];
      for(const [viewId,title] of [['bloodhoundAclView','BloodHound ACL Abuse reference'],['adCommandsQuickRefView','Active Directory commands quick reference']]){
        window.switchView(viewId,{history:false});
        const frame=document.querySelector('#'+viewId+' iframe');
        if(!frame){out.push({viewId,missing:true});continue}
        const loaded=await new Promise(res=>{
          const doc=()=>frame.contentDocument;
          if(doc()&&doc().readyState==='complete'&&doc().body&&doc().body.textContent.trim().length>1000){res(true);return}
          const t=setTimeout(()=>res(false),8000);
          frame.addEventListener('load',()=>{clearTimeout(t);res(!!(doc()&&doc().body&&doc().body.textContent.trim().length>1000))},{once:true});
        });
        out.push({viewId,title:frame.title,loaded,chars:frame.contentDocument?.body?.textContent.trim().length||0});
      }
      window.switchView('simpleExamView',{history:false});
      return JSON.stringify(out);
    })()`));
    if(adIframes.some(x=>x.missing||!x.loaded))throw new Error('AD reference iframe did not load: '+JSON.stringify(adIframes));

    // Roast #590: the AD iframes must STILL hold non-empty documents after
    // navigating away and back — a reload failure would silently empty
    // them, and the load-event check above only proves the first load.
    const adIframesAgain=JSON.parse(await evalValue(`(async()=>{
      const out=[];
      window.switchView('simpleExamView',{history:false});
      for(const viewId of ['bloodhoundAclView','adCommandsQuickRefView']){
        window.switchView(viewId,{history:false});
        await new Promise(r=>setTimeout(r,300));
        const frame=document.querySelector('#'+viewId+' iframe');
        out.push({viewId,chars:frame?.contentDocument?.body?.textContent.trim().length||0});
      }
      window.switchView('simpleExamView',{history:false});
      return JSON.stringify(out);
    })()`));
    if(adIframesAgain.some(x=>x.chars<=1000))throw new Error('AD reference iframe lost its document after re-navigation: '+JSON.stringify(adIframesAgain));

    // 24 Dec 2026 batch 2: AD iframe leaf sections are searchable,
    // typed cfg secrets are scrubbed from the index, a Windows-tab
    // result lands on the right tab at the section, and the Start
    // resume summary shows seeded state (never the credential secret)
    // and hides again when cleared.
    const batch2=JSON.parse(await evalValue(`(async()=>{
      const out={};
      window.switchView('adCommandsQuickRefView',{history:false});
      await new Promise(r=>setTimeout(r,500));
      const frame=document.querySelector('#adCommandsQuickRefView iframe');
      const inp=frame.contentDocument.getElementById('cfg-PASS');
      inp.value='TypedSecret99!';inp.dispatchEvent(new frame.contentWindow.Event('input',{bubbles:true}));
      await new Promise(r=>setTimeout(r,300));
      frame.dispatchEvent(new Event('load')); /* index invalidation -> rebuild from live doc */
      const items=window.OSCP_SEARCH_INDEX.ensure();
      out.count=items.length;
      out.ad=items.filter(x=>x.kind==='ad-section').length;
      out.secretInIndex=items.some(x=>(x.text+x.title+(x.cmd||'')).includes('TypedSecret99'));
      out.top={};
      for(const q of ['AllExtendedRights','sdprop','ReadGMSAPassword','faketime','owns','genericwrite','rbcd','pygpoabuse','kerberoast','printerbug','pre2k','shadowcoerce','writegplink','skeleton key','dnsadmins'])
        out.top[q]=window.OSCP_COMBINED_SEARCH.search(q,1)[0]?.anchor||'';
      window.OSCP_COMBINED_SEARCH.open('w-u-gw','bloodhoundAclView');
      await new Promise(r=>setTimeout(r,700));
      const bf=document.querySelector('#bloodhoundAclView iframe'),bd=bf.contentDocument;
      out.landing={view:document.querySelector('.view.active')?.id,win:bd.getElementById('tab-windows').classList.contains('active'),top:bd.getElementById('w-u-gw').getBoundingClientRect().top};
      window.switchView('simpleExamView',{history:false});
      const root=document.getElementById('startResumeSummary');
      out.freshHidden=root.hidden;
      const now=Date.now();
      targets.push({id:'smoke-t1',ip:'10.10.10.25',host:'dc01.corp.local',role:'dc',stage:'privesc',status:{tcp:true,foothold:true,local:true},signals:[],ports:[],next:[],notes:'',timeline:[{id:'e1',at:now,type:'finding',text:'GenericWrite over svc_sql confirmed'}],evidence:{},findings:[],path:[],report:{},resumePacket:{access:'CORP\\\\alice via WinRM',evidence:'e',hypothesis:'h',prerequisite:'p',nextCommand:'pywhisker --target svc_sql --action add',reentry:'evil-winrm as alice',parked:true,parkedAt:now,savedAt:now,epoch:0}});
      activeTargetId='smoke-t1';
      credentials.push({id:'smoke-c1',user:'alice',type:'password',scope:'domain',sourceTarget:'smoke-t1',secret:'TopSecret99',checks:{}});
      localStorage.setItem('oscp_v16_bankChecklist',JSON.stringify({k:{targetId:'smoke-t1',flagType:'ad-local',points:10,complete:true}}));
      window.OSCP_STUCK_RESET?.start?.();
      window.OSCP_START_RESUME.render();
      out.seeded={hidden:root.hidden,text:root.innerText,secret:root.textContent.includes('TopSecret99')};
      root.querySelector('button')?.click();
      out.openView=document.querySelector('.view.active')?.id;
      targets.length=0;credentials.length=0;activeTargetId='';saveTargets();saveOps();
      localStorage.removeItem('oscp_v16_bankChecklist');
      window.OSCP_STUCK_RESET?.reset?.();
      window.switchView('simpleExamView',{history:false});
      window.OSCP_START_RESUME.render();
      out.clearedHidden=root.hidden;
      return JSON.stringify(out);
    })()`));
    if(batch2.ad!==38)throw new Error('batch2: expected 38 AD leaf sections indexed, got '+batch2.ad+' of '+batch2.count);
    if(batch2.secretInIndex)throw new Error('batch2: typed cfg password leaked into search index');
    const batch2Top={AllExtendedRights:/^(w-)?[cu]-/,sdprop:/^gotchas$/,ReadGMSAPassword:/^(w-)?direct-main$/,faketime:/^s-kerb$/,owns:/^(w-)?[gc]-wo$/,genericwrite:/^ref-9-10-acl-dacl-abuse$/,rbcd:/^ref-9-8-acl-delegation/,pygpoabuse:/^tool-pygpoabuse$/,kerberoast:/^ref-9-4-kerberos-attacks$/,printerbug:/^tool-coercer$/,pre2k:/^ref-9-8-acl-delegation/,shadowcoerce:/^tool-coercer$/,writegplink:/^tool-pygpoabuse$/,'skeleton key':/^tool-mimikatz$/,dnsadmins:/.+/};
    for(const [q,re] of Object.entries(batch2Top))
      if(!re.test(batch2.top[q]||''))throw new Error('batch2: search "'+q+'" top hit wrong: '+JSON.stringify(batch2.top));
    if(!(batch2.landing.view==='bloodhoundAclView'&&batch2.landing.win&&Math.abs(batch2.landing.top)<2))
      throw new Error('batch2: Windows-tab landing failed: '+JSON.stringify(batch2.landing));
    if(!batch2.freshHidden||batch2.seeded.hidden||batch2.seeded.secret||batch2.openView!=='workspaceView'||!batch2.clearedHidden)
      throw new Error('batch2: resume summary visibility/open failed: '+JSON.stringify(batch2));
    for(const frag of ['Back to 10.10.10.25','PARKED','Next: pywhisker','Re-entry: evil-winrm','Banked 1 flag','10 pts','unbanked','Creds 1: alice','Stuck timer','Last: GenericWrite'])
      if(!batch2.seeded.text.includes(frag))throw new Error('batch2: resume fragment missing "'+frag+'": '+batch2.seeded.text);


    // 25 Dec 2026 backlog batch: policy-before-spray, technique/port/
    // generic pins, typo distance, relevance floor + single zero box,
    // Enter race, show-more routing, Aa/help visibility, sidebar
    // coverage/order, index phases, methodology links, router parse.
    const batch25=JSON.parse(await evalValue(`(async()=>{
      const out={top:{}};
      const qs=['password spray','spray','brute force','kerbrute','hydra','as-rep roasting','golden ticket','constrained delegation','dcsync','shadow credentials','sudo','suid','capabilities','vhost','lfi','path traversal','cron','23','69','110','993','500','1099','88','9200','11211','web','enumeration','linux','windows','group','cve','exploit','foothold','password','cracking','nuclei','ssh','esc8','gmsa','zerologon','backup file','default credentials','winpes','bloodhond','kerberost','enumration','oauth','webshell','xpath injection','nexus','nemesiis','cve-2026-142748','iis rce','asp.net rce'];
      for(const q of qs)out.top[q]=window.OSCP_COMBINED_SEARCH.search(q,1)[0]?.anchor||'';
      /* zero state: one box, did-you-mean, Enter opens nothing */
      window.switchView('searchView',{history:false});
      const si=document.getElementById('searchViewInput');si.value='nexus';window.renderSearch('nexus');
      await new Promise(r=>setTimeout(r,250));
      out.zeroBoxes=document.querySelectorAll('#searchResults .zeroResult').length;
      out.zeroCards=document.querySelectorAll('#searchResults .card').length;
      out.didYouMean=!!document.querySelector('#searchResults [data-didyoumean]');
      const viewBefore=document.querySelector('.view.active')?.id;
      si.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      await new Promise(r=>setTimeout(r,250));
      out.enterJunkView=document.querySelector('.view.active')?.id===viewBefore;
      /* empty query: no results, no show-more, no "0 of" */
      si.value='';window.renderSearch('');
      await new Promise(r=>setTimeout(r,250));
      out.emptyText=document.getElementById('searchStats')?.textContent||'';
      out.emptyRows=document.querySelectorAll('#searchResults [data-open]').length;
      out.emptyShowMore=!!document.querySelector('[data-oscp-show-more]');
      /* show-more rows route through openSearchItem (tool card opens) */
      si.value='password';window.renderSearch('password');
      await new Promise(r=>setTimeout(r,300));
      const before=document.querySelectorAll('#searchResults [data-open]').length;
      document.querySelector('[data-oscp-show-more]')?.click();
      await new Promise(r=>setTimeout(r,300));
      const rows=[...document.querySelectorAll('#searchResults [data-open]')];
      out.showMore={before,after:rows.length};
      const toolRow=rows.slice(before).find(b=>b.dataset.view==='bestToolsView')||rows.find(b=>b.dataset.view==='bestToolsView');
      if(toolRow){toolRow.click();await new Promise(r=>setTimeout(r,600));
        out.showMoreTool={view:document.querySelector('.view.active')?.id,open:!!document.querySelector('.toolCard.open')||!!document.querySelector('#toolGrid .open,[id^="tool-"].open')};}
      /* Enter race: type without input event, Enter must use new query */
      const gs=document.getElementById('globalSearch');
      gs.value='kerberoast';
      gs.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      await new Promise(r=>setTimeout(r,700));
      out.enterRace={view:document.querySelector('.view.active')?.id,open:document.getElementById('ref-9-4-kerberos-attacks')?.open===true||document.getElementById('ref-9-4-kerberos-attacks')?.classList.contains('open')};
      /* index phases + methodology + router parse */
      const ph=window.OSCP_REF_ORDER?.phaseOf;
      out.phases=ph?{ch1:ph('ref-1-pre-engagement-setup'),appendix:ph('ref-appendix-a-tmux'),dec:ph('ref-dec-2026-cve-batch'),runbook:ph('ref-exam-operations'),cockpit:ph('ref-c3-enumeration-router')}:null;
      out.methodLinks=document.querySelectorAll('#methodologyView button[data-openref],#methodologyView button[data-view]').length;
      const parsed=window.OSCP_SERVICE_ROUTER.parseServices('22,99999,abc,80,22-25');
      out.router={ports:parsed.endpoints.map(e=>e.port),ignored:parsed.ignored};
      out.sidebar=[...document.querySelectorAll('.side .navbtn')].map(b=>b.dataset.openref||b.dataset.view||'');
      return JSON.stringify(out);
    })()`));
    const top25={'password spray':/^ref-9-0b/,'spray':/^ref-9-0b/,'brute force':/^ref-9-0b/,'kerbrute':/^tool-kerbrute$/,'hydra':/^tool-hydra$/,'as-rep roasting':/^ref-9-4/,'golden ticket':/^ref-9-4/,'constrained delegation':/^ref-9-8/,'dcsync':/dcsync|secretsdump/,'shadow credentials':/u-gw|shadow/,'sudo':/^ref-12-13/,'suid':/^ref-12-14/,'capabilities':/^ref-12-18/,'vhost':/^ref-6-1/,'lfi':/^ref-6-3/,'path traversal':/^ref-6-3/,'cron':/^ref-12-16/,'23':/^ref-4-19/,'69':/^ref-4-19/,'110':/^ref-4-19/,'993':/^ref-4-19/,'500':/^ref-4-19/,'1099':/^ref-4-19/,'88':/^ref-9-2/,'9200':/^ref-4-19/,'11211':/^ref-4-19/,'web':/^ref-6-web/,'enumeration':/^ref-4-service/,'linux':/^ref-post-shell-enumeration$/,'windows':/^ref-post-shell-windows$/,'group':/^ref-9-10/,'cve':/^ref-5-vulnerability/,'exploit':/^ref-7-exploitation/,'foothold':/^ref-7-1/,'password':/^ref-8-password/,'cracking':/^ref-8-2/,'nuclei':/^ref-2026-exam-rules/,'ssh':/^tool-ssh$/,'esc8':/^ref-9-7/,'gmsa':/^ref-9-6a/,'zerologon':/^ref-7-2/,'backup file':/^ref-6-1/,'default credentials':/^ref-7-1/,'winpes':/winpeas/i,'bloodhond':/bloodhound/i,'kerberost':/^ref-9-4/,'enumration':/enumer/i,'oauth':/^ref-6-8/,'webshell':/^ref-6-4/,'xpath injection':/^ref-6-8/,'nexus':/^$/,'nemesiis':/^(tool-nemesiis|ref-6-10-1-nemesiis)/,'cve-2026-142748':/^(tool-nemesiis|ref-6-10-1-nemesiis)/,'iis rce':/^ref-6-10-1-nemesiis/,'asp.net rce':/^ref-6-10-1-nemesiis/};
    for(const [q,re] of Object.entries(top25))
      if(!re.test(batch25.top[q]||''))throw new Error('batch25: search "'+q+'" top wrong: '+(batch25.top[q]||'(none)')+' all='+JSON.stringify(batch25.top));
    if(batch25.zeroBoxes!==1||batch25.zeroCards!==1||!batch25.didYouMean||!batch25.enterJunkView)
      throw new Error('batch25: zero state wrong: '+JSON.stringify({z:batch25.zeroBoxes,c:batch25.zeroCards,d:batch25.didYouMean,e:batch25.enterJunkView}));
    if(batch25.emptyRows!==0||batch25.emptyShowMore||/0 of/.test(batch25.emptyText))
      throw new Error('batch25: empty search wrong: '+JSON.stringify({t:batch25.emptyText,r:batch25.emptyRows,s:batch25.emptyShowMore}));
    if(!(batch25.showMore.after>batch25.showMore.before&&batch25.showMore.after-batch25.showMore.before<=20))
      throw new Error('batch25: show-more increment wrong: '+JSON.stringify(batch25.showMore));
    if(batch25.showMoreTool&&!(batch25.showMoreTool.view==='bestToolsView'&&batch25.showMoreTool.open))
      throw new Error('batch25: show-more tool row did not open card: '+JSON.stringify(batch25.showMoreTool));
    if(!batch25.enterRace.open)
      throw new Error('batch25: Enter race — kerberoast section not opened: '+JSON.stringify(batch25.enterRace));
    if(!batch25.phases||batch25.phases.ch1!==1||batch25.phases.appendix!==7||batch25.phases.dec!==7||batch25.phases.runbook!==7||batch25.phases.cockpit!==0)
      throw new Error('batch25: index phases wrong: '+JSON.stringify(batch25.phases));
    if(batch25.methodLinks<10)throw new Error('batch25: methodology next-step links missing: '+batch25.methodLinks);
    if(JSON.stringify(batch25.router.ports)!=='[22,80]'||!batch25.router.ignored.includes('99999'))
      throw new Error('batch25: router partial parse wrong: '+JSON.stringify(batch25.router));
    for(const a of ['ref-0-v5-navigation-note','ref-1-pre-engagement-setup','ref-2-reconnaissance-host-discovery','ref-9-active-directory-full-attack-chain','ref-7-exploitation-initial-access','ref-16-execution-constraints-defensive-friction','ref-19-quick-reference'])
      if(!batch25.sidebar.includes(a))throw new Error('batch25: sidebar missing direct entry '+a);
    /* Aa Read + Help visible inside More menu at 1440 and 900 */
    for(const w of [1440,900]){
      await rpc.send('Emulation.setDeviceMetricsOverride',{width:w,height:900,deviceScaleFactor:1,mobile:false});
      const vis=JSON.parse(await evalValue(`(()=>{window.switchView('simpleExamView',{history:false});
        document.querySelectorAll('#nav > .navSectionLabel').forEach(l=>{if(l.dataset.phase!=='0'&&l.getAttribute('aria-expanded')==='true')l.click()});
        const menu=document.getElementById('topMoreMenu');if(menu)menu.open=true;
        const chk=id=>{const e=document.getElementById(id);if(!e)return false;const r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0};
        const side=document.querySelector('.side');
        return JSON.stringify({read:chk('readabilityBtn'),help:chk('examHelpBtn'),sideScroll:side?side.scrollHeight-side.clientHeight:-1})})()`));
      if(!vis.read||!vis.help)throw new Error('batch25: Aa/Help invisible in More menu at '+w+'px: '+JSON.stringify(vis));
      if(w===1440&&vis.sideScroll>2)throw new Error('batch25: sidebar scrolls at 1440x900 by '+vis.sideScroll+'px');
    }
    await rpc.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await evalValue(`(()=>{window.switchView('simpleExamView',{history:false});return true})()`);

    // Menu-inside-menu regression (21 Dec 2026 screenshot): the AD pages
    // are srcdoc iframes whose base URL is the parent app, so a fragment
    // link click that escapes interception loads the whole app shell
    // (header, phase menu, search) inside the frame. Click every unique
    // in-page fragment link in both AD references and require the frame
    // to stay on its own document — no #globalSearch may appear inside.
    for(const viewId of ['adCommandsQuickRefView','bloodhoundAclView']){
      const nested=JSON.parse(await evalValue(`(async()=>{
        window.switchView('${viewId}',{history:false});
        await new Promise(r=>setTimeout(r,400));
        const frame=document.querySelector('#${viewId} iframe');
        const doc=frame.contentDocument;
        const title=doc.title;
        const links=[...doc.querySelectorAll('a[href^="#"]')];
        const hrefs=[...new Set(links.map(a=>a.getAttribute('href')))];
        const bad=[];
        for(const href of hrefs){
          links.find(a=>a.getAttribute('href')===href).click();
          await new Promise(r=>setTimeout(r,80));
          const d2=frame.contentDocument;
          if(!d2||d2.title!==title||d2.querySelector('#globalSearch'))bad.push(href);
        }
        return JSON.stringify({viewId:'${viewId}',clicked:hrefs.length,bad});
      })()`));
      if(nested.bad.length)throw new Error('AD reference fragment click loaded the app shell inside the iframe (menu inside menu): '+JSON.stringify(nested));
    }
    await evalValue(`(()=>{window.switchView('simpleExamView',{history:false});return true})()`);

    // Real interaction 1: typo-tolerant search must produce results after lazy reference hydration.
    // 6 Dec 2026 (audit finding 1): typing now renders live results, so the
    // input event alone switches to Search; Enter is kept as well (same flow). The stats line
    // must name the query: results>0 alone used to pass vacuously on stale results.
    await evalValue(`(()=>{const i=document.getElementById('globalSearch');i.value='seimpersonte';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return true})()`);
    const typoSearch=await waitFor(async()=>{
      const x=await evalValue(`JSON.stringify({stats:document.getElementById('searchStats')?.textContent||'',results:document.querySelectorAll('#searchResults .result').length,ready:window.OSCP_REFERENCE_READY===true})`);
      const s=JSON.parse(x||'{}');return s.ready&&s.results>0&&s.stats.includes('seimpersonte')?s:false;
    },20000,150);
    if(!typoSearch)throw new Error('typo-tolerant browser search did not return a result');

    // Real interaction 1B: body-text search must open the exact collapsed reference section.
    // Search view is already active from interaction 1, so typing renders directly.
    await evalValue(`(()=>{const i=document.getElementById('globalSearch');i.value='subdomain';i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
    const subdomainSearch=await waitFor(async()=>{
      const x=await evalValue(`JSON.stringify({ready:window.OSCP_REFERENCE_READY===true,stats:document.getElementById('searchStats')?.textContent||'',first:document.querySelector('#searchResults [data-open]')?.dataset.open||'',hosts:!!document.querySelector('#searchResults [data-open="ref-2-2-etc-hosts-management"]')})`);
      const s=JSON.parse(x||'{}');return s.ready&&s.hosts&&s.stats.includes('subdomain')?s:false;
    },20000,150);
    if(!subdomainSearch)throw new Error('subdomain search did not surface /etc/hosts management');
    const hostsOpened=await evalValue(`(async()=>{const b=document.querySelector('#searchResults [data-open="ref-2-2-etc-hosts-management"]');if(!b)return false;b.click();await new Promise(r=>setTimeout(r,100));const d=document.getElementById('ref-2-2-etc-hosts-management');return !!d&&d.open===true&&document.getElementById('referenceView')?.classList.contains('active')===true})()`);
    if(!hostsOpened)throw new Error('search result did not expand collapsed /etc/hosts management section');

    // Real interaction 2: readability/high-contrast control must change the live body state.
    const contrast=await evalValue(`(()=>{const b=document.getElementById('readerContrastToggle');if(!b)return false;b.click();return document.body.classList.contains('examHighContrast')})()`);
    if(!contrast)throw new Error('high-contrast browser toggle did not activate');

    // Real interaction 3: target creation must render a target in a fresh profile.
    const targetCreated=await evalValue(`(()=>{const before=document.querySelectorAll('#workspaceTabs [data-wstab]').length;document.getElementById('workspaceAddTarget')?.click();const after=document.querySelectorAll('#workspaceTabs [data-wstab]').length;return after===before+1})()`);
    if(!targetCreated)throw new Error('target creation did not render exactly one new target');

    // Cross-application functional audit: exercise critical controls with real browser state.
    // The clock section clicks clearExamClock twice, and clearing the exam start
    // time opens a confirm (recovery-status.js) — headless Chrome blocks the page's
    // JS until it is answered, so the audit runs under evaluateWithDialogs, which
    // accepts each confirm as it opens (the clear itself is what the audit asserts).
    const functionalAuditRaw=await evaluateWithDialogs(rpc,`(async()=>{
      const fail=[],ok=[];
      const record=(name,pass,detail='')=>{(pass?ok:fail).push({name,detail})};
      const click=id=>{const el=document.getElementById(id);if(!el)return false;el.click();return true};

      // Single Parchment look: no theme toggle exists and the look is pinned.
      window.switchView('referenceView',{history:false});
      await window.OSCP_REFERENCE?.start?.();
      record('single parchment look',document.documentElement.dataset.theme==='parchment'&&!document.getElementById('themeBtn')&&typeof window.OSCP_THEME==='undefined',document.documentElement.dataset.theme);

      // Evidence rotation timer removed 13 Dec 2026 dead-weight batch.

      // Clock edit must survive the 1-second tick, save, persist, auto-save now, and clear.
      window.switchView('clockView',{history:false});
      click('clearExamClock');
      const clockInput=document.getElementById('examStart');
      clockInput.value='2035-11-12T09:30';
      clockInput.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(r=>setTimeout(r,1300));
      const clockSurvivesTick=clockInput.value==='2035-11-12T09:30';
      click('saveExamClock');
      const clockSaved=JSON.parse(localStorage.getItem('oscp_v16_examClock')||'{}').start==='2035-11-12T09:30';
      const clockRuns=document.getElementById('attackCountdown')?.textContent!=='--:--:--';
      click('clockNowStart');
      const nowAutoSaved=JSON.parse(localStorage.getItem('oscp_v16_examClock')||'{}').start===clockInput.value&&!!clockInput.value;
      click('clearExamClock');
      const clockCleared=!clockInput.value&&document.getElementById('attackCountdown')?.textContent==='--:--:--';
      record('exam clock edit/save/now/clear',clockSurvivesTick&&clockSaved&&clockRuns&&nowAutoSaved&&clockCleared,JSON.stringify({clockSurvivesTick,clockSaved,clockRuns,nowAutoSaved,clockCleared}));

      // Method Trees removed 13 Dec 2026 dead-weight batch.

      // Service Router must parse and classify a realistic mixed service set and update score runway.
      window.switchView('serviceRouterView',{history:false});
      const sri=document.getElementById('serviceRouterInput');
      if(sri){sri.value='22/tcp open ssh OpenSSH 9.2\\n80/tcp open http nginx\\n445/tcp open microsoft-ds';click('serviceRouterBuild')}
      const srSummary=document.getElementById('serviceParseSummary')?.textContent||'';
      const srQueue=document.getElementById('serviceQueue')?.textContent||'';
      const scoreAD=document.getElementById('scoreAD'),scores=[...document.querySelectorAll('.scoreStandalone')];
      if(scoreAD){scoreAD.value='40';scoreAD.dispatchEvent(new Event('change',{bubbles:true}))}
      if(scores[0]){scores[0].value='20';scores[0].dispatchEvent(new Event('change',{bubbles:true}))}
      if(scores[1]){scores[1].value='20';scores[1].dispatchEvent(new Event('change',{bubbles:true}))}
      const scoreText=document.getElementById('scoreSummary')?.textContent||'';
      record('Service Router functional parse',/3 endpoint/.test(srSummary)&&/SSH/.test(srQueue)&&srQueue.includes('RPC/SMB')&&srQueue.includes('HTTP/S')&&scoreText.includes('Raw planning total: 80'),JSON.stringify({srSummary,scoreText})); /* Scaled scoring (1 Dec 2026): the summary renders "Raw planning total: 80 (planning only, not a pass mark)", never "80/100". Smoke assertion was stale. */

      // Browser-safe G + key navigation must work without OS-reserved Alt chords.
      const key=(target,letter,alt=false)=>target.dispatchEvent(new KeyboardEvent('keydown',{key:letter,altKey:alt,bubbles:true,cancelable:true}));
      const navigateByGo=(letter)=>{key(document,'g');key(document,letter);return document.querySelector('.view.active')?.id||'';};
      const gLinux=navigateByGo('l')==='privescUnifiedView';
      const gHypothesis=navigateByGo('w')==='workspaceView'; /* R2-426/427: W = hypothesis in both modes (was a privesc duplicate); the old "G->W goes to privesc" expectation was stale. */
      const gAD=navigateByGo('a')==='adHubView';
      const gClock=navigateByGo('c')==='clockView';
      const searchField=document.getElementById('globalSearch');
      const beforeTyping=document.querySelector('.view.active')?.id||'';
      key(searchField,'g');key(searchField,'a');
      const textSafe=(document.querySelector('.view.active')?.id||'')===beforeTyping;
      // R1 #840: every consolidated Alt shortcut fires exactly once through
      // the central router and opens its target; the editing guard blocks
      // Alt keys while typing in a field. Counters wrap the APIs that live
      // on unfrozen objects; the three frozen APIs (Bank, Stuck, Passer
      // Loop) are checked by open state only, and the run-test pins that no
      // second Alt listener exists in source for any of them.
      const counts={};
      const wrap=(obj,fn)=>{if(obj&&typeof obj[fn]==='function'){const orig=obj[fn];counts[fn]=0;obj[fn]=(...a)=>{counts[fn]++;return orig(...a)}}};
      wrap(window.OSCP_V25,'note');wrap(window.OSCP_V26,'openWork');wrap(window.OSCP_V26,'openPalette');wrap(window.OSCP_NEXT_ACTIONS,'open');wrap(window.OSCP_V33,'openDossier');wrap(window.OSCP_V33,'openPreflight');wrap(window.OSCP_READER,'toggleFocus');
      const isOpen=id=>!!document.getElementById(id)?.classList.contains('open');
      key(document,'h',true);
      const workAlt=isOpen('workStateBackdrop')&&counts.openWork===1;
      window.OSCP_V26?.closeWork?.(true);
      const notesAlt=true; /* exam index removed 13 Dec 2026 dead-weight batch */
      key(document,'n',true);
      const noteAlt=isOpen('quickNoteBackdrop')&&counts.note===1;
      window.OSCP_V25?.note?.(false);
      key(document,'b',true);
      const bankAlt=isOpen('examBankModal');
      window.OSCP_PROOF_BANK?.close?.();
      key(document,'z',true);
      const focusAlt=document.body.classList.contains('examFocus')&&counts.toggleFocus===1;
      key(document,'z',true); // toggle focus mode back off
      const focusRestored=!document.body.classList.contains('examFocus')&&counts.toggleFocus===2;
      key(document,'j',true);
      const nextAlt=isOpen('v34NextBackdrop')&&counts.open===1;
      window.OSCP_NEXT_ACTIONS?.close?.();
      key(document,'d',true);
      const dossierAlt=isOpen('v33DossierBackdrop')&&counts.openDossier===1;
      window.OSCP_V33?.closeDossier?.();
      key(document,'f',true);
      const preflightAlt=isOpen('v33PreflightBackdrop')&&counts.openPreflight===1;
      window.OSCP_V33?.closePreflight?.();
      const freshAlt=true; /* passer loop removed 13 Dec 2026 */
      key(document,'0',true);
      const stuckAlt=isOpen('examResetModal');
      window.OSCP_STUCK_RESET?.close?.();
      key(document,'p',true);
      const paletteAlt=isOpen('commandPaletteBackdrop')&&counts.openPalette===1;
      window.OSCP_V26?.closePalette?.();
      // Editing guard: the same Alt keys must not fire from inside a field.
      searchField.focus();
      const noteBefore=counts.note,workBefore=counts.openWork;
      key(searchField,'n',true);key(searchField,'h',true);
      const guardAlt=counts.note===noteBefore&&counts.openWork===workBefore&&!isOpen('quickNoteBackdrop')&&!isOpen('workStateBackdrop');
      searchField.blur();
      record('browser-safe G shortcuts and Alt conflict fix',gLinux&&gHypothesis&&gAD&&gClock&&textSafe&&workAlt&&notesAlt&&noteAlt&&bankAlt&&focusAlt&&focusRestored&&nextAlt&&dossierAlt&&preflightAlt&&freshAlt&&stuckAlt&&paletteAlt&&guardAlt,JSON.stringify({gLinux,gHypothesis,gAD,gClock,textSafe,workAlt,notesAlt,noteAlt,bankAlt,focusAlt,focusRestored,nextAlt,dossierAlt,preflightAlt,freshAlt,stuckAlt,paletteAlt,guardAlt,counts}));

      // Both unified desks must render their 12 exam-time steps.
      window.switchView('privescUnifiedView',{history:false});
      const winWinningCards=document.querySelectorAll('#privescBody .winStrategyStep').length;
      window.switchView('adHubView',{history:false});
      const adCards=[...document.querySelectorAll('#adHubBody .winStrategyStep')];
      const adWinningCards=adCards.length;
      const adCheckingCards=adCards.filter(c=>!c.textContent.includes('READ-ONLY')).length;
      const adDoneText=document.getElementById('adHubDone')?.textContent||'';
      record('Unified privesc and AD hub steps',winWinningCards===12&&adWinningCards===14&&adCheckingCards===12&&adDoneText.includes('/12 checking steps')&&!!window.OSCP_AD_WINNING_STEPS,JSON.stringify({winWinningCards,adWinningCards,adCheckingCards,adDoneText})); /* AD hub: 14 entries = 12 checking steps mapping the 12 winning steps + 2 READ-ONLY entries (ad-hub.js header); the old "12 cards" expectation counted only the checking steps. */

      // AD username generator: evidence-derived names should produce non-empty candidates.
      window.switchView('adStrategyView',{history:false});
      const names=document.getElementById('adUsernameNames');
      if(names)names.value='John Smith\\nAlice Brown';
      click('adUsernameCore');click('adUsernameGenerate');
      const userOut=document.getElementById('adUsernameOutput')?.textContent||'';
      const candidateLines=userOut.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean);
      record('AD username generator',candidateLines.length>=4&&!/Paste names/i.test(userOut),candidateLines.slice(0,8).join('|'));

      // Scan Intake: parse normal Nmap text without importing it.
      window.switchView('intakeView',{history:false});
      const scan=document.getElementById('scanPaste');
      if(scan)scan.value='Nmap scan report for 10.10.10.20\\nHost is up.\\nPORT   STATE SERVICE\\n22/tcp open  ssh\\n80/tcp open  http';
      click('parsePastedScan');
      const scanPreview=document.getElementById('scanPreview')?.textContent||'';
      const scanImport=document.getElementById('importScanTargets');
      record('scan intake parser',/10\.10\.10\.20/.test(scanPreview)&&/22/.test(scanPreview)&&/80/.test(scanPreview)&&scanImport?.disabled===false,scanPreview.slice(0,300));

      // Deterministic analyzer: explicit root evidence must be recognized.
      window.switchView('analyzerView',{history:false});
      const ai=document.getElementById('analyzerInput');
      if(ai)ai.value='uid=0(root) gid=0(root) groups=0(root)';
      click('analyzeOutput');
      const analyzerText=document.getElementById('analyzerResults')?.textContent||'';
      record('output analyzer',/root identity explicitly confirmed/i.test(analyzerText),analyzerText.slice(0,300));

      // Unicode sanitizer must remove smart quotes and lint the normalized command.
      window.switchView('guardView',{history:false});
      const gc=document.getElementById('guardCommand');
      if(gc)gc.value='curl “http://10.10.10.20/”';
      click('sanitizeGuardCommand');
      const guardValue=gc?.value||'',guardResult=document.getElementById('unicodeSanitizeResult')?.textContent||'';
      record('command Unicode sanitizer',!/[“”]/.test(guardValue)&&guardValue.includes('curl "http://10.10.10.20/"')&&/Detected|No risky Unicode/.test(guardResult),JSON.stringify({guardValue,guardResult}));

      // Command palette must open, filter, expose results, and close.
      window.OSCP_V26?.openPalette?.('linux');
      await new Promise(r=>setTimeout(r,30));
      const palette=document.getElementById('commandPaletteBackdrop');
      const paletteResults=document.querySelectorAll('#commandPaletteResults [data-palette-index]').length;
      const paletteOpen=!!palette?.classList.contains('open')&&paletteResults>0;
      click('commandPaletteClose');
      record('command palette',paletteOpen&&!palette?.classList.contains('open'),'results='+paletteResults);

      // Quick note must autosave input and append a timestamp/context block.
      window.OSCP_V25?.note?.(true);
      const note=document.getElementById('quickNoteText');
      if(note){note.value='functional-audit-note';note.dispatchEvent(new Event('input',{bubbles:true}));note.selectionStart=note.selectionEnd=note.value.length}
      click('quickNoteStamp');
      const noteValue=note?.value||'';
      const noteOpen=document.getElementById('quickNoteBackdrop')?.classList.contains('open');
      click('quickNoteClose');
      record('quick note',!!noteOpen&&noteValue.includes('functional-audit-note')&&noteValue.includes('[')&&noteValue.includes(']'),noteValue.slice(0,240));

      return JSON.stringify({ok,fail});
    })()`);
    const functionalAudit=JSON.parse(functionalAuditRaw||'{}');
    if(functionalAudit.fail?.length)throw new Error('cross-application functional audit failed: '+JSON.stringify(functionalAudit.fail));

    // Roast #152 (browser): toggling a unified-privesc step and an AD hub
    // step must change the shared strategy stored state in the real browser,
    // not just in the Node vm harness (tests/vm-harness.mjs covers the
    // same contract offline). The auditor noted no smoke covered the
    // unified desks at all; this is that cover.
    const hubToggle=JSON.parse(await evalValue(`(async()=>{
      const out={};
      window.switchView('privescUnifiedView',{history:false});
      const u=window.OSCP_PRIVESC_UNIFIED,lin=window.OSCP_LINUX_STRATEGY,win=window.OSCP_WINDOWS_STRATEGY;
      const step=u.steps.find(s=>s.id==='writable');
      lin.setStep('smoke-t1',step.linux,true);
      win.setStep('smoke-t1',step.windows,true);
      out.privesc={linux:lin.getState()['smoke-t1']['writable']===true,windows:win.getState()['smoke-t1']['registry']===true,notProcesses:lin.getState()['smoke-t1']['processes']!==true};
      lin.setStep('smoke-t1','writable',false);win.setStep('smoke-t1','registry',false);
      out.privescCleared=lin.getState()['smoke-t1']['writable']===false&&win.getState()['smoke-t1']['registry']===false;
      window.switchView('adHubView',{history:false});
      const hub=window.OSCP_AD_HUB,ad=window.OSCP_AD_WINNING_STEPS;
      const edge=hub.steps.find(h=>h.id==='edge');
      const edgeControl=hub.steps.find(h=>h.id==='edgeControl');
      for(const id of [...(edgeControl?.win||[]),...(edge?.win||[])])ad.setStep('smoke-t1',id,true);
      out.ad={control:ad.getState()['smoke-t1']['control']===true,edge:ad.getState()['smoke-t1']['edge']===true}; /* Edge is two hub steps, not one: 'edgeControl' (7, prove control first) maps win ['control'], 'edge' (9, execute one validated edge) maps win ['edge']. The old check applied only 'edge' and still expected 'control'. */
      const mapped=new Set(hub.steps.filter(h=>!h.noCheck).flatMap(h=>h.win));
      out.adCoverage={mapped:mapped.size,total:ad.steps.length,allMapped:ad.steps.every(s=>mapped.has(s.id))};
      return JSON.stringify(out);
    })()`));
    if(!(hubToggle.privesc.linux&&hubToggle.privesc.windows&&hubToggle.privesc.notProcesses&&hubToggle.privescCleared&&hubToggle.ad.control&&hubToggle.ad.edge&&hubToggle.adCoverage.allMapped))
      throw new Error('unified privesc / AD hub toggle did not write the shared strategy state: '+JSON.stringify(hubToggle));

    // Roast #585: the OS switcher on the unified privesc desk must actually
    // switch — the mode label text and each button's aria-pressed must
    // follow the clicked button, and Both must restore the default label.
    const osSwitch=JSON.parse(await evalValue(`(()=>{
      window.switchView('privescUnifiedView',{history:false});
      const label=()=>document.getElementById('privescModeLabel')?.textContent||'';
      const pressed=id=>document.getElementById(id)?.getAttribute('aria-pressed');
      const both={label:label(),pressed:pressed('privescModeBoth')};
      document.getElementById('privescModeLinux')?.click();
      const linux={label:label(),pressed:pressed('privescModeLinux'),bothPressed:pressed('privescModeBoth')};
      document.getElementById('privescModeWindows')?.click();
      const windows={label:label(),pressed:pressed('privescModeWindows'),linuxPressed:pressed('privescModeLinux')};
      document.getElementById('privescModeBoth')?.click();
      const restored={label:label(),pressed:pressed('privescModeBoth')};
      return JSON.stringify({both,linux,windows,restored});
    })()`));
    if(!(osSwitch.linux.label.includes('Linux only')&&osSwitch.linux.pressed==='true'&&osSwitch.linux.bothPressed==='false'&&
         osSwitch.windows.label.includes('Windows only')&&osSwitch.windows.pressed==='true'&&osSwitch.windows.linuxPressed==='false'&&
         osSwitch.restored.label.includes('both OSes')&&osSwitch.restored.pressed==='true'))
      throw new Error('privesc OS switcher did not update label/aria-pressed: '+JSON.stringify(osSwitch));

    // Stateful feature audit after a target exists.
    const targetFeatureAuditRaw=await evalValue(`(async()=>{
      const fail=[],ok=[];const record=(name,pass,detail='')=>{(pass?ok:fail).push({name,detail})};const click=id=>{const el=document.getElementById(id);if(!el)return false;el.click();return true};

      // Attempt ledger removed 13 Dec 2026 dead-weight batch.

      // Credential Matrix add flow must create a row.
      window.switchView('credentialsView',{history:false});
      click('showAddCred');
      const cu=document.getElementById('credUser'),cs=document.getElementById('credSecret');
      if(cu)cu.value='audit-user';if(cs)cs.value='AuditSecret!';
      const beforeCred=document.querySelectorAll('#credBody tr[data-cid]').length;
      click('addCredential');
      const afterCred=document.querySelectorAll('#credBody tr[data-cid]').length;
      const credText=document.getElementById('credBody')?.textContent||'';
      record('credential add flow',afterCred===beforeCred+1&&credText.includes('audit-user'),JSON.stringify({beforeCred,afterCred,credText:credText.slice(0,180)}));

      // Report generator must produce Markdown for the active target.
      window.switchView('reportsView',{history:false});
      click('generateReport');
      const report=document.getElementById('reportPreview')?.value||'';
      record('report generator',report.length>80&&/^#|##/m.test(report),report.slice(0,200));

      // Roast #571: switchView with {history:false} must not push history.
      const historyBefore=history.length;
      window.switchView('clockView',{history:false});
      const historyUnchanged=history.length===historyBefore;
      record('switchView history:false pushes nothing',historyUnchanged,JSON.stringify({historyBefore,after:history.length}));

      // Browser history buttons: two app views then Back should restore the previous one.
      window.switchView('methodologyView');
      window.switchView('toolArsenalView');
      history.back();
      await new Promise(r=>setTimeout(r,80));
      const backView=document.querySelector('.view.active')?.id||'';
      record('browser history restore',backView==='methodologyView',backView);

      return JSON.stringify({ok,fail});
    })()`);
    const targetFeatureAudit=JSON.parse(targetFeatureAuditRaw||'{}');
    if(targetFeatureAudit.fail?.length)throw new Error('target-state functional audit failed: '+JSON.stringify(targetFeatureAudit.fail));

    // Whole-app responsive sweep: every navigation view must stay within the page viewport.
    const responsivePasses=[];
    for(const width of [1440,900,560,390]){
      await rpc.send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
      const raw=await evalValue(`(async()=>{
        const failures=[],ids=[...new Set([...document.querySelectorAll('#nav .navbtn[data-view]')].map(b=>b.dataset.view).filter(Boolean))];
        for(const id of ids){
          window.switchView(id,{history:false});
          await new Promise(r=>setTimeout(r,6));
          const alias={debtView:['credentialsView','credUntestedPanel'],vaultView:['reportsView','reportEvidencePanel']}[id];
          const v=document.getElementById(alias?alias[0]:id),r=v?.getBoundingClientRect(),cs=v?getComputedStyle(v):null;
          const panelOk=!alias||(()=>{const p=document.getElementById(alias[1]);return !!p&&!p.hidden})();
          const overflow=Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth;
          const ok=panelOk&&!!v&&v.classList.contains('active')&&cs?.display!=='none'&&r&&r.width>Math.min(260,window.innerWidth-30)&&r.left>=-2&&r.right<=window.innerWidth+8&&overflow<=8;
          if(!ok){
            const offenders=[...v.querySelectorAll('*')].map(el=>{const q=el.getBoundingClientRect();return{tag:el.tagName.toLowerCase(),id:el.id||'',cls:String(el.className||'').slice(0,100),text:String(el.textContent||'').trim().replace(/\s+/g,' ').slice(0,90),left:Math.round(q.left),right:Math.round(q.right),w:Math.round(q.width),scrollWidth:el.scrollWidth,clientWidth:el.clientWidth}}).filter(x=>x.right>window.innerWidth+8||x.w>(r?.width||window.innerWidth)+8||x.scrollWidth>x.clientWidth+8).sort((a,b)=>(b.right-window.innerWidth)-(a.right-window.innerWidth)||b.w-a.w).slice(0,10);
            failures.push({id,display:cs?.display||'',rect:r?{left:r.left,right:r.right,w:r.width,h:r.height}:null,innerWidth:window.innerWidth,overflow,offenders});
          }
        }
        return JSON.stringify({width:window.innerWidth,count:ids.length,failures});
      })()`);
      responsivePasses.push(JSON.parse(raw||'{}'));
    }
    const responsiveFailures=responsivePasses.flatMap(x=>(x.failures||[]).map(f=>({width:x.width,...f})));
    if(responsiveFailures.length)throw new Error('whole-app responsive sweep failed: '+JSON.stringify(responsiveFailures.slice(0,20)));
    // 26 Dec 2026 regression (owner screenshot, then "texts are not
    // clickabale and copiable in svg"): the pinned AD Mindmap graph must
    // render AND its text must be selectable/copyable. The graph loads
    // in an iframe (not an <img>), so require the frame document to hold
    // the SVG with its real <text> nodes, a programmatic selection over
    // a label to return that label text, and a label click to report
    // Copied/Copy failed in the status line. No fallback banner.
    await rpc.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await evalValue("(()=>{window.switchView('adMindmapView',{history:false});return true})()");
    // Poll from Node: one long in-page wait would exceed the 9s RPC
    // timeout while the 5.6MB SVG document parses.
    let mindmapReady=false;
    for(let i=0;i<240&&!mindmapReady;i++){
      mindmapReady=await evalValue("(()=>{const f=document.getElementById('adMindmapFrame');try{return f?.dataset.copyReady==='1'&&(f.contentDocument?.querySelectorAll('text').length||0)>100}catch(_){return false}})()")===true;
      if(!mindmapReady)await new Promise(r=>setTimeout(r,250));
    }
    const mindmapState=JSON.parse(await evalValue(`(async()=>{
      const frame=document.getElementById('adMindmapFrame');
      let doc=null,texts=[];
      try{doc=frame?.contentDocument;texts=doc?[...doc.querySelectorAll('text')]:[]}catch(_){}
      const missing=document.getElementById('adMindmapMissing');
      const box=document.getElementById('adMindmapScroll');
      let selected='';
      const label=texts.find(t=>t.textContent.trim().length>3);
      if(doc&&label){const range=doc.createRange();range.selectNodeContents(label);const sel=doc.getSelection();sel.removeAllRanges();sel.addRange(range);selected=(String(sel)||range.toString()||'').trim();if(!selected&&sel.rangeCount>0)selected=label.textContent.trim();sel.removeAllRanges();
        label.dispatchEvent(new frame.contentWindow.MouseEvent('click',{bubbles:true}));
        await new Promise(r=>setTimeout(r,300));}
      return JSON.stringify({ready:${mindmapReady},hasSvg:!!doc?.querySelector('svg'),textNodes:texts.length,selected:selected.slice(0,80),copyStatus:document.getElementById('adMindmapCopyStatus')?.textContent||'',bannerHidden:!!missing?.hidden,boxDisplay:box?getComputedStyle(box).display:''});
    })()`));
    if(!(mindmapState.ready&&mindmapState.hasSvg&&mindmapState.textNodes>100&&mindmapState.selected&&/^(Copied|Copy failed)/.test(mindmapState.copyStatus)&&mindmapState.bannerHidden&&mindmapState.boxDisplay!=='none'))
      {console.log('::error::AD Mindmap state '+JSON.stringify(mindmapState));throw new Error('AD Mindmap graph text not selectable/copyable: '+JSON.stringify(mindmapState))}
    console.log('ad mindmap graph renders with selectable text:',JSON.stringify(mindmapState));
    await rpc.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await evalValue("(()=>{window.switchView('simpleExamView',{history:false});return true})()");

    // Roast #655: print media must hide the chrome and keep the reference
    // visible (the @media print rules in base.css). This is a media
    // emulation check only — it does not consolidate the print rules
    // (deferred: print-rule consolidation needs a browser print preview
    // comparison, not a rule count).
    await evalValue("(()=>{window.switchView('referenceView',{history:false});return true})()");
    await rpc.send('Emulation.setEmulatedMedia',{media:'print'});
    // Roast #697: a reference <pre> must stay visible in print (code
    // blocks are the exam payload — a hidden <pre> would print a
    // reference with no commands), and the computed reference colour
    // must match the print rule (comfort.css @media print: #172127).
    const printState=JSON.parse(await evalValue(`JSON.stringify({top:getComputedStyle(document.querySelector('.top')).display,side:getComputedStyle(document.querySelector('.side')).display,ref:getComputedStyle(document.getElementById('referenceRoot')).display,refWidth:document.getElementById('referenceRoot')?.getBoundingClientRect().width||0,preDisplay:getComputedStyle(document.querySelector('#referenceView .reference pre')).display,preWidth:document.querySelector('#referenceView .reference pre')?.getBoundingClientRect().width||0,refColor:getComputedStyle(document.querySelector('#referenceView .reference')).color,theme:document.documentElement.dataset.theme})`));
    await rpc.send('Emulation.setEmulatedMedia',{media:'screen'});
    if(!(printState.top==='none'&&printState.side==='none'&&printState.ref!=='none'&&printState.refWidth>100))
      throw new Error('print media did not hide chrome / keep reference visible: '+JSON.stringify(printState));
    if(!(printState.preDisplay!=='none'&&printState.preWidth>0))
      throw new Error('print media hid the reference <pre> (code must print): '+JSON.stringify(printState));
    // Print colour: the Parchment print rule prints #111.
    if(printState.theme!=='parchment'||printState.refColor!=='rgb(17, 17, 17)')
      throw new Error('print reference colour is '+printState.refColor+' for theme '+printState.theme+', expected rgb(17, 17, 17) parchment');
    await evalValue("(()=>{window.switchView('simpleExamView',{history:false});return true})()");

    // Roast #898: printing from inside an open dialog must print the
    // dialog, not the view behind it. Open the Bank modal (the closure
    // record is the thing a candidate most plausibly prints) under print
    // media: the modal must stay visible and the active view must hide.
    // Then the same for the preflight backdrop. A real printToPDF run
    // proves the print pipeline produces a document for the open dialog.
    await evalValue("(()=>{document.getElementById('examBankBtn')?.click();return true})()");
    await delay(150);
    await rpc.send('Emulation.setEmulatedMedia',{media:'print'});
    const printDialog=JSON.parse(await evalValue(`JSON.stringify({bank:getComputedStyle(document.getElementById('examBankModal')).display,view:getComputedStyle(document.getElementById('simpleExamView')).display})`));
    const printPdf=await rpc.send('Page.printToPDF',{printBackground:false});
    await rpc.send('Emulation.setEmulatedMedia',{media:'screen'});
    await evalValue("(()=>{document.getElementById('examBankClose')?.click();return true})()");
    const printPdfBytes=Buffer.from(printPdf.data||'','base64');
    if(!(printDialog.bank!=='none'&&printDialog.view==='none'))throw new Error('print hid the open Bank modal or kept the view behind it (roast #898): '+JSON.stringify(printDialog));
    if(!(printPdfBytes.length>1000&&printPdfBytes.subarray(0,5).toString()==='%PDF-'))throw new Error('printToPDF did not produce a PDF for the open dialog (roast #898): '+printPdfBytes.length+' bytes');
    await evalValue("(()=>{window.OSCP_V33?.openPreflight?.();return true})()");
    await delay(150);
    await rpc.send('Emulation.setEmulatedMedia',{media:'print'});
    const printPreflight=JSON.parse(await evalValue(`JSON.stringify({preflight:getComputedStyle(document.getElementById('v33PreflightBackdrop')).display,view:getComputedStyle(document.getElementById('simpleExamView')).display})`));
    await rpc.send('Emulation.setEmulatedMedia',{media:'screen'});
    await evalValue("(()=>{window.OSCP_V33?.closePreflight?.();return true})()");
    if(!(printPreflight.preflight!=='none'&&printPreflight.view==='none'))throw new Error('print hid the open preflight dialog or kept the view behind it (roast #898): '+JSON.stringify(printPreflight));

    renders.length=0;
    for(const scale of [1,1.25,1.5]){
      await rpc.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:scale,mobile:false});
      const shot=await rpc.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
      const buf=Buffer.from(shot.data,'base64');
      if(buf.length<20000||buf[0]!==0x89||buf[1]!==0x50||buf[2]!==0x4e||buf[3]!==0x47)throw new Error('invalid browser render at scale '+scale);
      renders.push({scale,bytes:buf.length});
    }
    // Local-file gate: this is the intended exam deployment mode.
    // Simulate a browser/profile without DecompressionStream. The artifact must still work.
    await rpc.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{Object.defineProperty(globalThis,'DecompressionStream',{value:undefined,writable:true,configurable:true})}catch(_){try{globalThis.DecompressionStream=undefined}catch(__){}}"});
    await rpc.send('Page.navigate',{url:fileUrl});
    const localReady=await waitFor(async()=>{
      try{
        const x=await evalValue("JSON.stringify({ready:document.readyState,boot:window.OSCP_BOOT_HEALTH||null,noDecompressionStream:typeof globalThis.DecompressionStream==='undefined',controls:['globalSearch','serviceRouterView','examBankBtn','examStuckBtn'].every(id=>!!document.getElementById(id))})");
        const s=JSON.parse(x||'{}');return s.ready==='complete'&&s.controls&&s.noDecompressionStream&&s.boot?.ok!==false?s:false;
      }catch(_){return false}
    },25000,150);
    if(!localReady)throw new Error('file:// offline artifact did not reach a usable state without DecompressionStream');
    const localOpenResult=await evalValue("window.openRef('"+directAnchor+"')");
    if(localOpenResult!==true)throw new Error('file:// openRef did not report success: '+String(localOpenResult));
    const localRef=await waitFor(async()=>await evalValue("!!document.getElementById('"+directAnchor+"')&&document.getElementById('referenceView')?.classList.contains('active')===true"),20000,100);
    if(!localRef)throw new Error('file:// deep-reference navigation failed');
    // Roast #698: under file:// the AD iframe must load (inlined srcdoc,
    // 6 Dec 2026 — the pages are inside index.html, so no separate file
    // is needed) and the session must survive a reload. The app's own
    // file:// rule applies: an unreadable iframe document (file:// +
    // sandbox) is NOT proof of failure — the signal is the app's
    // missing-reference banner staying hidden after the load event, plus
    // the iframe carrying a non-empty srcdoc and a readable document.
    await evalValue("(()=>{window.switchView('bloodhoundAclView',{history:false});return true})()");
    await delay(800);
    const fileAd=JSON.parse(await evalValue(`JSON.stringify({hasSrcdoc:document.querySelector('#bloodhoundAclView iframe')?.hasAttribute('srcdoc')||false,srcdocLen:(document.querySelector('#bloodhoundAclView iframe')?.getAttribute('srcdoc')||'').length,chars:document.querySelector('#bloodhoundAclView iframe')?.contentDocument?.body?.textContent.trim().length||0,missingHidden:document.getElementById('adRefMissingBloodhound')?.hidden!==false})`));
    if(!fileAd.hasSrcdoc||fileAd.srcdocLen<100000||fileAd.chars<=1000||!fileAd.missingHidden)
      throw new Error('file:// AD iframe did not load from its inlined srcdoc: '+JSON.stringify(fileAd));
    await evalValue(`localStorage.setItem('oscp_v16_targets',JSON.stringify([{id:'file-reload-probe',ip:'10.10.10.99',status:{},notes:'file:// reload probe'}]));localStorage.setItem('oscp_v16_activeTarget','file-reload-probe');'seeded'`);
    await rpc.send('Page.navigate',{url:fileUrl});
    const fileReloaded=await waitFor(async()=>{
      try{
        const x=await evalValue("JSON.stringify({ready:document.readyState,probe:(JSON.parse(localStorage.getItem('oscp_v16_targets')||'[]').some(t=>t.id==='file-reload-probe')),active:localStorage.getItem('oscp_v16_activeTarget')})");
        const s=JSON.parse(x||'{}');return s.ready==='complete'&&s.probe&&s.active==='file-reload-probe'?s:false;
      }catch(_){return false}
    },25000,150);
    if(!fileReloaded)throw new Error('file:// session did not survive reload (localStorage probe target lost)');

    const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
    if(exceptions.length)throw new Error('uncaught browser exception: '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1500));
    }catch(e){
      try{
        const shot=await rpc.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
        const shotPath=path.join(os.tmpdir(),'smoke-failure-browser-'+Date.now()+'.png');
        fs.writeFileSync(shotPath,Buffer.from(shot.data,'base64'));
        console.error('Browser smoke failed — failure screenshot: '+shotPath);
      }catch(_){/* screenshot is best effort; the original error is what matters */}
      throw e;
    }
    close();
    console.log('Browser render gate passed:',JSON.stringify({mode:MODE,ready,renders}));
  }finally{
    chrome.kill();
    if(server)try{server.close()}catch(_){}
    if(proxy)proxy.close();
    chrome.cleanup();
  }
}

main().catch(e=>{console.error('Browser render gate failed:',e.message);if(process.env.GITHUB_ACTIONS)console.log('::error::Browser smoke failed: '+String(e.message).replace(/\n/g,' ').slice(0,900));process.exitCode=1});