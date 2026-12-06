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
        if(!i.dataset.oscpOfflineProbed){i.value='kerberos';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));i.dataset.oscpOfflineProbed='1'} /* #61: typing alone never switches to Search — only Enter/Ctrl+K does. The input-only probe used to pass only via the reference-ready re-render race; Enter makes it deterministic. */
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
    // Roast #682: after COLD boot (before any setTheme call), the three
    // theme surfaces must agree — reference-reader.js defaults to
    // 'parchment', syncTheme() writes dataset.theme, both pickers, and
    // the stored value, so all three read 'parchment'. This is the
    // hydrator/reader contract test: a disagreement here means the
    // reader, the picker, or the stored theme drifted at boot. (The
    // theme sweep below asserts the same three-way agreement after each
    // explicit setTheme; the stored value is 'night'/'day' for
    // dusk/paper, so only the cold-boot parchment case is a plain
    // three-way equality.)
    const coldTheme=await evalValue(`JSON.stringify({theme:document.documentElement.dataset.theme,picker:document.getElementById('themePickerSidebar')?.value||'',stored:localStorage.getItem('oscp:reference-theme:v1')})`);
    const coldThemeState=JSON.parse(coldTheme||'{}');
    if(coldThemeState.theme!=='parchment'||coldThemeState.picker!=='parchment'||coldThemeState.stored!=='parchment')throw new Error('cold-boot theme disagreement (roast #682): '+coldTheme);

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
    const navSweepRaw=await evalValue(`(async()=>{
      window.OSCP_NAV?.setAdvancedMode?.(true);
      const failures=[],visited=[];
      const buttons=[...document.querySelectorAll('#nav .navbtn[data-view]')];
      for(const b of buttons){
        const id=b.dataset.view||'';
        b.click();
        await new Promise(r=>setTimeout(r,12));
        const v=document.getElementById(id),r=v?.getBoundingClientRect();
        const cs=v?getComputedStyle(v):null;
        // Roast #599: a view that activates but renders (nearly) nothing
        // is a silent failure — every nav destination must carry real
        // content (50+ characters of text). The floor is deliberately low:
        // it catches empty/broken views, not thin ones.
        const textLen=(v?.textContent||'').trim().length;
        const ok=!!v&&v.classList.contains('active')&&cs?.display!=='none'&&!!r&&r.width>300&&r.height>20&&textLen>50;
        visited.push(id);
        if(!ok)failures.push({id,active:!!v?.classList.contains('active'),display:cs?.display||'',textLen,rect:r?{w:r.width,h:r.height,left:r.left,top:r.top}:null});
      }
      window.switchView('simpleExamView',{history:false});
      return JSON.stringify({count:visited.length,failures,active:document.querySelector('.view.active')?.id||''});
    })()`);
    const navSweep=JSON.parse(navSweepRaw||'{}');
    if(!navSweep.count||navSweep.failures?.length||navSweep.active!=='simpleExamView')throw new Error('navigation sweep failed: '+navSweepRaw);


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
        [null,'examIndexBackdrop','examIndexClose','window.OSCP_V27?.openIndex?.()'],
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

    // Service Router layout regression: verify real 7/5 desktop columns and usable control widths.
    await rpc.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    const serviceLayoutRaw=await evalValue(`(()=>{
      window.switchView('serviceRouterView',{history:false});
      const view=document.getElementById('serviceRouterView');
      const cards=[...view.querySelectorAll(':scope > .grid > .card')];
      const first=cards.find(x=>x.querySelector('#serviceFirstPassQueue'));
      const runway=cards.find(x=>x.querySelector('#scoreSummary'));
      const controls=document.querySelector('.serviceRouterControls');
      const buttons=[...controls?.querySelectorAll(':scope > .btn')||[]];
      const fr=first?.getBoundingClientRect(),rr=runway?.getBoundingClientRect(),cr=controls?.getBoundingClientRect();
      const br=buttons.map(b=>b.getBoundingClientRect());
      return JSON.stringify({
        first:fr?{w:fr.width,left:fr.left}:null,
        runway:rr?{w:rr.width,left:rr.left}:null,
        controls:cr?{w:cr.width}:null,
        buttons:br.map(r=>({w:r.width,left:r.left,top:r.top})),
        overflow:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth
      });
    })()`);
    const serviceLayout=JSON.parse(serviceLayoutRaw||'{}');
    if(!serviceLayout.first||!serviceLayout.runway||serviceLayout.first.w<500||serviceLayout.runway.w<300||serviceLayout.buttons.some(x=>x.w<120)||serviceLayout.overflow>8)throw new Error('Service Router layout regression: '+serviceLayoutRaw);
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

    // Layout regression: prevent one-character-per-line reader/sidebar rendering.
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

    // Regression: verify paper/night colors, toggle state and restoration in a real browser.
    // R1 #648: night is dataset.theme now, not a darkRef class on the root.
    const themeColors=JSON.parse(await evalValue(`(()=>{
      const root=document.getElementById('referenceRoot'),btn=document.getElementById('refReaderTheme');
      if(!root||!btn)return JSON.stringify({error:'missing theme controls'});
      if(document.documentElement.dataset.theme==='dusk')btn.click();
      const paper=getComputedStyle(root).backgroundColor;
      btn.click();
      const night=getComputedStyle(root).backgroundColor;
      const pressed=btn.getAttribute('aria-pressed');
      const nightSaved=localStorage.getItem('oscp:reference-theme:v1');
      btn.click();
      const restored=getComputedStyle(root).backgroundColor;
      return JSON.stringify({paper,night,pressed,nightSaved,restored});
    })()`));
    if(!(['rgb(255, 255, 255)','rgb(251, 244, 223)'].includes(themeColors.paper)&&themeColors.night!==themeColors.paper&&themeColors.pressed==='true'&&themeColors.nightSaved==='night'&&['rgb(255, 255, 255)','rgb(251, 244, 223)'].includes(themeColors.restored)))
      throw new Error('reference color toggle/regression: '+JSON.stringify(themeColors));

    // Regression: Light must recolor the entire shell, left menu AND reference TOC.
    // R1 #648: "light" is dataset.theme (paper/parchment), not a body.themeLight class.
    const fullTheme=JSON.parse(await evalValue(`(()=>{
      const reader=document.getElementById('refReaderTheme'),top=document.getElementById('themeBtn');
      const root=document.getElementById('referenceRoot'),side=document.querySelector('.side'),toc=document.getElementById('refReaderTocWrap');
      if(document.documentElement.dataset.theme!=='dusk')reader.click();
      const dark={body:getComputedStyle(document.body).backgroundColor,side:getComputedStyle(side).backgroundColor};
      top.click();
      const light={body:getComputedStyle(document.body).backgroundColor,side:getComputedStyle(side).backgroundColor,toc:getComputedStyle(toc).backgroundColor,mode:document.documentElement.dataset.theme,stored:localStorage.getItem('oscp:reference-theme:v1')};
      const nav=document.querySelector('.side .navbtn');
      light.navText=nav?getComputedStyle(nav).color:null;
      reader.click(); // return to dark, preserving test isolation
      const restored=document.documentElement.dataset.theme==='dusk';
      return JSON.stringify({dark,light,restored});
    })()`));
    if(!(fullTheme.light.mode&&['paper','parchment'].includes(fullTheme.light.mode)&&['day','parchment'].includes(fullTheme.light.stored)&& /* Light is whichever day theme the user had: the night toggle restores parchment, not always paper (lastDayTheme). */
       fullTheme.light.body!==fullTheme.dark.body&&fullTheme.light.side!==fullTheme.dark.side&&
       !!fullTheme.light.toc&&!!fullTheme.light.navText&&
       fullTheme.restored))
      throw new Error('full light theme missed shell or navigation: '+JSON.stringify(fullTheme));

    // Vintage coverage: use the ONE visible Appearance picker, then inspect the
    // real computed surfaces instead of relying on source-text or screenshots.
    const vintage=JSON.parse(await evalValue(`(()=>{
      const picker=document.getElementById('themePickerSidebar');
      const read=s=>{const e=document.querySelector(s);return e?getComputedStyle(e).backgroundColor:null};
      if(!picker)return JSON.stringify({error:'missing visible Appearance control'});
      picker.value='parchment';picker.dispatchEvent(new Event('change',{bubbles:true}));
      const results={
        theme:document.documentElement.dataset.theme,
        stored:localStorage.getItem('oscp:reference-theme:v1'),
        picker:picker.value,
        duplicateVisible:!!document.querySelector('#themeBtn:not([hidden]),#themePicker'),
        body:read('body'),side:read('.side'),card:read('.card'),
        route:read('.stateRoute.goodRoute'),reader:read('#referenceRoot'),
        dialog:read('.examResetDialog'),
        gradient:(()=>{const x=document.querySelector('.v25StateRouter');return x?getComputedStyle(x).backgroundImage:null})()
      };
      picker.value='dusk';picker.dispatchEvent(new Event('change',{bubbles:true}));
      return JSON.stringify(results);
    })()`));
    if(!(vintage.theme==='parchment'&&vintage.stored==='parchment'&&vintage.picker==='parchment'&&
         !vintage.duplicateVisible&&
         vintage.side==='rgb(238, 227, 195)'&&vintage.card==='rgb(251, 244, 223)'&&
         vintage.reader==='rgb(251, 244, 223)'&&
         vintage.dialog==='rgb(251, 244, 223)'&&
         vintage.gradient==='none'))
      throw new Error('Vintage theme misses shell/tools/reader or duplicates switcher: '+JSON.stringify(vintage));

    // Roast #153/#682: every theme must apply through the reference reader's
    // setTheme (paper, parchment, dusk) — dataset.theme, stored value,
    // the sidebar picker's VALUE (the picker must agree with the applied
    // theme, not just the stored key), and a real shell background change
    // for each — not just through the picker. R1 #648: the vestigial
    // body.themeLight / #referenceRoot.darkRef classes must be absent in
    // every theme — html[data-theme] is the only mechanism now. Restores
    // parchment (the default) at the end.
    const themeSweep=JSON.parse(await evalValue(`(()=>{
      const out={};
      for(const name of ['paper','parchment','dusk']){
        window.OSCP_THEME.setTheme(name);
        out[name]={theme:document.documentElement.dataset.theme,
          body:getComputedStyle(document.body).backgroundColor,
          stored:localStorage.getItem('oscp:reference-theme:v1'),
          picker:document.getElementById('themePickerSidebar')?.value||'',
          themeLight:document.body.classList.contains('themeLight'),
          darkRef:document.getElementById('referenceRoot').classList.contains('darkRef')};
      }
      window.OSCP_THEME.setTheme('parchment');
      return JSON.stringify(out);
    })()`));
    if(!(themeSweep.paper.theme==='paper'&&themeSweep.paper.stored==='day'&&themeSweep.paper.picker==='paper'&&!themeSweep.paper.themeLight&&!themeSweep.paper.darkRef&&
         themeSweep.parchment.theme==='parchment'&&themeSweep.parchment.stored==='parchment'&&themeSweep.parchment.picker==='parchment'&&!themeSweep.parchment.themeLight&&!themeSweep.parchment.darkRef&&
         themeSweep.dusk.theme==='dusk'&&themeSweep.dusk.stored==='night'&&themeSweep.dusk.picker==='dusk'&&!themeSweep.dusk.themeLight&&!themeSweep.dusk.darkRef&&
         themeSweep.paper.body!==themeSweep.dusk.body&&themeSweep.parchment.body!==themeSweep.dusk.body))
      throw new Error('theme sweep failed (paper/parchment/dusk via OSCP_THEME.setTheme): '+JSON.stringify(themeSweep));

    // R1 #648: the two old mechanisms are gone — html[data-theme] is the
    // only theme mechanism. Forcing the vestigial classes (body.themeLight,
    // #referenceRoot.darkRef) must change NO computed style in any theme:
    // that is the live-browser proof they were redundant. (The old #707
    // coupling test asserted syncTheme restored both mechanisms; there is
    // nothing left to couple.)
    const themeVestigial=JSON.parse(await evalValue(`(()=>{
      const root=document.getElementById('referenceRoot');
      const snap=()=>JSON.stringify({body:getComputedStyle(document.body).backgroundColor,root:getComputedStyle(root).backgroundColor,details:(()=>{const d=root.querySelector('details');return d?getComputedStyle(d).backgroundColor:null})(),link:(()=>{const a=root.querySelector('a');return a?getComputedStyle(a).color:null})(),quote:(()=>{const b=root.querySelector('blockquote');return b?getComputedStyle(b).color:null})(),th:(()=>{const t=root.querySelector('th');return t?getComputedStyle(t).borderColor:null})()});
      const out={};
      for(const name of ['parchment','paper','dusk']){
        window.OSCP_THEME.setTheme(name);
        const before=snap();
        document.body.classList.add('themeLight');root.classList.add('darkRef');
        const forced=snap();
        document.body.classList.remove('themeLight');root.classList.remove('darkRef');
        out[name]={same:before===forced,light:document.body.classList.contains('themeLight'),darkRef:root.classList.contains('darkRef')};
      }
      window.OSCP_THEME.setTheme('parchment');
      return JSON.stringify(out);
    })()`));
    if(!(themeVestigial.parchment.same&&themeVestigial.paper.same&&themeVestigial.dusk.same&&!themeVestigial.parchment.light&&!themeVestigial.paper.light&&!themeVestigial.dusk.light&&!themeVestigial.parchment.darkRef&&!themeVestigial.paper.darkRef&&!themeVestigial.dusk.darkRef))
      throw new Error('vestigial theme classes still affect computed styles (roast #648): '+JSON.stringify(themeVestigial));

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

    // Real interaction 1: typo-tolerant search must produce results after lazy reference hydration.
    // #61: typing alone never switches to Search — only Enter/Ctrl+K does — so the
    // smoke types the query and presses Enter, the real user flow. The stats line
    // must name the query: results>0 alone used to pass vacuously on stale results.
    await evalValue(`(()=>{const i=document.getElementById('globalSearch');i.value='seimpersonte';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return true})()`);
    const typoSearch=await waitFor(async()=>{
      const x=await evalValue(`JSON.stringify({stats:document.getElementById('searchStats')?.textContent||'',results:document.querySelectorAll('#searchResults .result').length,ready:window.OSCP_REFERENCE_READY===true})`);
      const s=JSON.parse(x||'{}');return s.ready&&s.results>0&&s.stats.includes('seimpersonte')?s:false;
    },20000,150);
    if(!typoSearch)throw new Error('typo-tolerant browser search did not return a result');

    // Real interaction 1B: body-text search must open the exact collapsed reference section.
    // Search view is already active from interaction 1, so typing renders directly (#61).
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
    const targetCreated=await evalValue(`(()=>{const before=document.querySelectorAll('#targetList .target').length;document.getElementById('addTarget')?.click();const after=document.querySelectorAll('#targetList .target').length;return after===before+1})()`);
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

      // Theme toggle must actually change the reference theme and be reversible.
      // R1 #648: the toggle flips dataset.theme now, not a darkRef class.
      window.switchView('referenceView',{history:false});
      await window.OSCP_REFERENCE?.start?.();
      const themeBefore=document.documentElement.dataset.theme;
      click('themeBtn');const themeAfter=document.documentElement.dataset.theme;
      click('themeBtn');const themeRestored=document.documentElement.dataset.theme===themeBefore;
      record('theme toggle',themeAfter!==themeBefore&&themeRestored,JSON.stringify({themeBefore,themeAfter,themeRestored}));

      // Evidence rotation timer: start -> advances, pause -> stable, reset -> zero.
      window.switchView('simpleExamView',{history:false});
      click('simpleTimerReset');click('simpleTimerStart');
      await new Promise(r=>setTimeout(r,1100));
      const timerRunning=document.getElementById('simpleTimerDisplay')?.textContent||'';
      click('simpleTimerPause');
      const timerPausedA=document.getElementById('simpleTimerDisplay')?.textContent||'';
      await new Promise(r=>setTimeout(r,700));
      const timerPausedB=document.getElementById('simpleTimerDisplay')?.textContent||'';
      click('simpleTimerReset');
      const timerReset=document.getElementById('simpleTimerDisplay')?.textContent||'';
      record('evidence rotation timer',timerRunning!=='00:00'&&timerPausedA===timerPausedB&&timerReset==='00:00',JSON.stringify({timerRunning,timerPausedA,timerPausedB,timerReset}));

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

      // Method tree selector must isolate one tree and restore all.
      window.switchView('methodTreesView',{history:false});
      window.OSCP_TREE_READER?.show?.('windows');
      const treeCards=[...document.querySelectorAll('#methodTreesView .methodTreeCard')];
      const win=treeCards.find(x=>x.dataset.treeKind==='windows');
      const hiddenOthers=treeCards.filter(x=>x!==win).every(x=>x.classList.contains('treeHidden'));
      const winVisible=!!win&&!win.classList.contains('treeHidden')&&win.classList.contains('treeSolo');
      window.OSCP_TREE_READER?.show?.('all');
      const allVisible=treeCards.length>=3&&treeCards.every(x=>!x.classList.contains('treeHidden'));
      record('method tree selector',winVisible&&hiddenOthers&&allVisible,JSON.stringify({cards:treeCards.length,winVisible,hiddenOthers,allVisible}));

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
      const gHypothesis=navigateByGo('w')==='hypothesisView'; /* R2-426/427: W = hypothesis in both modes (was a privesc duplicate); the old "G->W goes to privesc" expectation was stale. */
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
      wrap(window.OSCP_V25,'note');wrap(window.OSCP_V26,'openWork');wrap(window.OSCP_V26,'openPalette');wrap(window.OSCP_V27,'openIndex');wrap(window.OSCP_NEXT_ACTIONS,'open');wrap(window.OSCP_V33,'openDossier');wrap(window.OSCP_V33,'openPreflight');wrap(window.OSCP_READER,'toggleFocus');
      const isOpen=id=>!!document.getElementById(id)?.classList.contains('open');
      key(document,'h',true);
      const workAlt=isOpen('workStateBackdrop')&&counts.openWork===1;
      window.OSCP_V26?.closeWork?.(true);
      key(document,'i',true);
      const notesAlt=isOpen('examIndexBackdrop')&&counts.openIndex===1;
      window.OSCP_V27?.closeIndex?.();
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
      key(document,'r',true);
      const freshAlt=isOpen('v34FreshBackdrop');
      window.OSCP_PASSER_LOOP?.close?.();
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

      // Attempt ledger should persist a result for the active target.
      window.OSCP_V26?.openWork?.();
      await new Promise(r=>setTimeout(r,20));
      const aa=document.getElementById('attemptAction'),ar=document.getElementById('attemptResult');
      if(aa)aa.value='Functional audit SMB auth';
      if(ar)ar.value='STATUS_LOGON_FAILURE proved auth negative';
      click('attemptAdd');
      const ledger=document.getElementById('attemptLedgerList')?.textContent||'';
      record('attempt ledger',/Functional audit SMB auth/.test(ledger)&&/STATUS_LOGON_FAILURE/.test(ledger),ledger.slice(0,300));
      window.OSCP_V26?.closeWork?.(true);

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
          const v=document.getElementById(id),r=v?.getBoundingClientRect(),cs=v?getComputedStyle(v):null;
          const overflow=Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth;
          const ok=!!v&&v.classList.contains('active')&&cs?.display!=='none'&&r&&r.width>Math.min(260,window.innerWidth-30)&&r.left>=-2&&r.right<=window.innerWidth+8&&overflow<=8;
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
    // Print colour is theme-dependent by design: the vintage rule prints parchment as
    // #111 and the paper-dusk rule prints paper/dusk as black; the generic comfort
    // #172127 rule only wins when no theme-scoped print rule matches. Expect the
    // active theme's value, not a single hard-coded colour.
    const printExpected={parchment:'rgb(17, 17, 17)',paper:'rgb(0, 0, 0)',dusk:'rgb(0, 0, 0)'}[printState.theme]||'rgb(23, 33, 39)';
    if(printState.refColor!==printExpected)
      throw new Error('print reference colour is '+printState.refColor+', expected '+printExpected+' for theme '+printState.theme);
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

main().catch(e=>{console.error('Browser render gate failed:',e.message);process.exitCode=1});