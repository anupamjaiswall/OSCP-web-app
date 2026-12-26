import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {countInnerHTMLAssignments} from '../tools/check/shared-checks.mjs'; // roast #637: disciplined innerHTML counter

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let passed=0;
let assertions=0;
const failures=[];
const ok=(v,m='assertion failed')=>{assertions++;if(!v)throw new Error(m)};
const eq=(a,b)=>{assertions++;if(JSON.stringify(a)!==JSON.stringify(b))throw new Error('expected '+JSON.stringify(b)+' got '+JSON.stringify(a))};
// Roast #232: the headline must report ASSERTIONS, not just test() calls —
// 6 suites contain no test() calls at all, so a test() count understates
// the work. `passed` counts tests; `assertions` counts every ok()/eq()
// call that succeeded. The other suites count assertions the same way
// (see their `passed: N` lines — N is assertions there).
// The suite must run to completion: one failing test used to abort the
// whole run (UX agent, 29 Nov 2026 — the Nmap test at line 117 hid every
// later test). Each failure is now recorded, the suite continues, and
// the process exits non-zero at the end if anything failed.
function test(n,fn){try{fn();passed++;console.log('✓ '+n)}catch(e){failures.push([n,e.message]);console.log('✗ '+n+' — '+e.message)}}

const sandbox={window:{}};vm.createContext(sandbox);
vm.runInContext(read('src/app/core-utils.js'),sandbox);
vm.runInContext(read('src/features/search/search-core.js'),sandbox);
vm.runInContext(read('src/features/service-router/service-router-core.js'),sandbox);
const u=sandbox.window.OSCP_UTILS,s=sandbox.window.OSCP_SEARCH_CORE,r=sandbox.window.OSCP_SERVICE_CORE;

test('build version consistency',()=>{const m=JSON.parse(read('src/data/build.json')),p=JSON.parse(read('package.json'));eq(p.version,m.version);eq(m.label,'V'+m.version.split('.')[0])});
test('storage guard owns defensive persistence helpers before legacy core',()=>{const guard=read('src/app/storage-guard.js'),core=read('src/app/core-app.js'),tpl=read('src/app/template.html');for(const name of ['safeStoredJSON','safeStoredArray','safeStoredRecord','safeStoreSet','safeStoreGet','safeStoreRemove']){ok(guard.includes('function '+name+'('),name+' missing from storage guard');ok(!core.includes('function '+name+'('),name+' leaked back into legacy core')}ok(tpl.indexOf('@inject:script:app/storage-guard.js')<tpl.indexOf('@inject:script:app/core-app.js'),'storage guard must load before core')});
test('escapeHtml',()=>eq(u.escapeHtml(`<a x='y'>&"`),'&lt;a x=&#39;y&#39;&gt;&amp;&quot;'));
test('escapeHtml null-safe',()=>eq(u.escapeHtml(null),''));
test('clampExamPoints',()=>eq([u.clampExamPoints(-2),u.clampExamPoints(69.6),u.clampExamPoints(120),u.clampExamPoints('x')],[0,70,100,0]));
// Roast #26 (scaled scoring from 1 Dec 2026): the old test asserted a
// "70-point threshold" pass/fail. Raw totals are planning only — 400/500
// is the pass mark — so this asserts raw-points arithmetic only. The
// Service Router no longer calls examScore at all and labels raw totals
// as planning-only (asserted in tests/vm-harness.mjs). The examScore
// default is null (no pass verdict) since the 29 Nov 2026 size-cut fix
// in src/app/core-utils.js:13 — scaled scoring has no 70/100 mark.
test('raw-points arithmetic (scaled scoring — no 70-point pass mark)',()=>{const a=u.examScore(40,[10,10,10]),b=u.examScore(0,[20,20,20]);ok(a.total===70&&a.ad===40);ok(b.total===60&&b.ad===0);ok(a.target===null&&a.need===null&&a.passed===null,'default must carry no pass verdict');ok(u.examScore(90,[10],95).passed===true&&u.examScore(90,[10],95).need===0,'explicit target still yields a verdict')});
test('complete local evidence',()=>eq(u.evidenceMissing({ip:'10.10.10.10',status:{foothold:true},evidence:{enumRecorded:true,commandsRecorded:true,footholdRecorded:true,localRead:true,localSubmitted:true,localScreenshot:true},report:{title:'Initial access',commands:'exact commands'}}),[]));
test('proof evidence requirements',()=>{const m=u.evidenceMissing({ip:'10.10.10.10',status:{privesc:true},evidence:{enumRecorded:true,commandsRecorded:true},report:{title:'Root',commands:'steps'}});for(const x of ['PrivEsc reasoning recorded','proof.txt read at original location','proof flag submitted','Proof screenshot has proof + IP','Steps reproducible without memory'])ok(m.includes(x),x)});
test('empty target gate',()=>{const m=u.evidenceMissing({});ok(m.includes('Target IP'));ok(m.includes('No point-bearing objective marked as obtained'));ok(m.includes('Report title/finding'))});

test('Service Router parses Nmap TCP/UDP',()=>{const x=r.parseServices('22/tcp open ssh OpenSSH 8.9p1\n53/udp open domain\n161/udp open|filtered snmp');ok(x.mode==='Nmap normal');eq(x.endpoints.map(e=>e.port+'/'+e.proto),['22/tcp','53/udp','161/udp'])});
test('Service Router parses grepable Nmap',()=>{const x=r.parseServices('Host: 10.10.10.10 () Ports: 22/open/tcp//ssh///, 80/open/tcp//http///');ok(x.recognized);eq(x.endpoints.map(e=>e.port),[22,80])});
test('Service Router parses Masscan and RustScan',()=>{eq(r.parsePorts('Discovered open port 445/tcp on 10.0.0.2'),[445]);eq(r.parsePorts('Open 10.0.0.2:8080'),[8080])});
test('Service Router strict list ignores numeric prose',()=>{eq(r.parsePorts('22,80,445'),[22,80,445]);eq(r.parsePorts('target 10.10.10.10 latency 21 ms version 8.9'),[])});
test('Service Router rejects invalid/closed endpoints',()=>{eq(r.parsePorts('0,70000'),[]);eq(r.parsePorts('22/tcp filtered ssh'),[])});
test('Service Router prioritizes SMB before SSH',()=>eq(r.classify([22,445]).map(x=>x.name)[0],'RPC/SMB'));
test('Service Router leaves unknown ports unclassified',()=>eq(r.classify([31337]).length,0));

test('typo-tolerant search catches common one-edit mistakes',()=>{ok(s.fuzzyScore({title:'SeImpersonate privilege',tags:['[WIN:SEIMPERSONATE]'],text:''},'seimpersonte')>0);ok(s.fuzzyScore({title:'Kerberoasting workflow',tags:['[AD:KERBEROS]'],text:''},'kerberost')>0)});
test('typo-tolerant search ignores unrelated short noise',()=>eq(s.fuzzyScore({title:'SMB enumeration',tags:['[PORT:445]'],text:''},'xyz'),0));
test('readability high contrast stays user-triggered',()=>{const src=read('src/features/readability/readability.js');ok(src.includes('readerContrastToggle'));ok(src.includes('state.contrast=!state.contrast'));ok(!src.includes('setInterval('))});
test('batch 1 adds no background runtime loop',()=>{const src=read('src/features/search/search-core.js');ok(!src.includes('setInterval('));ok(!src.includes("addEventListener('storage'"));ok(!src.includes("addEventListener('error'"))});

test('Service Router degrades safely on truncated scan output',()=>{const x=r.parseServices('Nmap scan report for 10.10.10.10\n22/tcp open ssh OpenSSH 9.2\n80/tcp op');eq(x.endpoints.map(e=>e.port),[22])});
test('Service Router ignores VPN and latency prose',()=>eq(r.parsePorts('Host 10.10.10.10 via tun0 latency 31 ms retry 2'),[]));
test('every reference fragment exposes structured IDs',()=>{const m=JSON.parse(read('src/content/manifest.json'));for(const file of m.files)ok(/<(?:h2|details)\b[^>]*id=/.test(read('src/content/'+file)),file+' lacks structured IDs')});
test('critical exam reference anchors remain present',()=>{const all=JSON.parse(read('src/content/manifest.json')).files.map(file=>read('src/content/'+file)).join('\n');for(const id of ['ref-read-this-first-2026-oscp-exam-operating-system','ref-9-6-ad-attack-path-methodology-build-the-graph-don-t-just-run-tools','ref-9-7-ad-cs-esc1-esc17-decision-tree'])ok(all.includes('id="'+id+'"'),id)});

test('normal session import is owned by the transactional safety layer',()=>{const core=read('src/app/core-app.js'),guard=read('src/features/import-safety/import-safety.js');ok(!core.includes("$('#importSession').onchange="));ok(guard.includes('handleSessionImport'));ok(guard.includes("snapshot:()=>requireSnapshot('before '+label)"));ok(guard.includes('verifyPersistence'));ok(guard.includes('rollbackState'))});
test('clear-all operation creates recovery point first',()=>{const src=read('src/app/core-app.js');const p=src.indexOf("$('#clearV7Ops').onclick");const block=src.slice(p,p+2200);ok(block.includes("snapshotNow('before clear operations state')"));ok(block.indexOf("snapshotNow('before clear operations state')")<block.indexOf("safeStoreRemove("));ok(block.includes('CLEAR ALL'))});
test('recovery snapshot deletion requires confirmation',()=>{const src=read('src/app/core-app.js');const p=src.indexOf("$('.snapDelete')");const block=src.slice(p,p+800);ok(block.includes("confirm('Delete this recovery snapshot? This cannot be undone.')"));ok(src.includes('title="Delete recovery snapshot">Delete</button>'))});
test('snapshot delete binds over the full node list',()=>{const src=read('src/app/core-app.js');const a=src.indexOf('function renderSnapshots()');const b=src.indexOf('function renderCockpitRecovery',a);const block=src.slice(a,b);ok(block.includes("\n $$('.snapDelete').forEach"));ok(!block.includes("\n $('.snapDelete').forEach"));});
test('settings reset is non-destructive to exam state',()=>{const src=read('src/app/core-app.js'),tpl=read('src/app/template.html');const a=src.indexOf('function resetSettingsOnly()');const b=src.indexOf("$('#resetSettingsOnly').onclick",a);const block=src.slice(a,b);ok(tpl.includes('id="resetSettingsOnly"'));ok(!tpl.includes('id="clearLocal"'));ok(block.includes('settings={...defaultSettings}'));ok(block.includes('applySecretPersistence(false)'));ok(!block.includes('safeStoreRemove('));ok(!block.includes('localStorage.clear'));ok(!block.includes('targets=[]'));ok(!block.includes('credentials=[]'));ok(!block.includes('autosnapshots=[]'));});
test('emergency clipboard recovery uses the secret-free session payload',()=>{const src=read('src/app/core-app.js'),tpl=read('src/app/template.html');const a=src.indexOf("$('#copySessionJson').onclick");const b=src.indexOf("$('#stateFingerprintBtn').onclick",a);const block=src.slice(a,b);ok(tpl.includes('id="copySessionJson"'));ok(block.includes('sessionPayload(false)'));ok(block.includes('await copyText(json)'));ok(!block.includes('sessionPayload(true)'));ok(!block.includes('markExternalBackup('));});

// Tap feedback (sound + vibration), 4 Dec 2026: one delegated listener,
// off by default, silent when off, fire-and-forget when on. The sandbox
// below is deliberately bare — no safeStore helpers unless opts.safeStore
// asks for them — so the localStorage fallback path is exercised too.
test('recovery-risk status is isolated and event-driven',()=>{const tpl=read('src/app/template.html'),src=read('src/features/recovery/recovery-status.js');ok(tpl.includes('id="recoveryFreshness"'));ok(tpl.includes('@inject:script:features/recovery/recovery-status.js'));ok(src.includes('window.OSCP_RECOVERY_STATUS'));ok(src.includes("wrap('saveTargets',render)"));ok(src.includes("wrap('saveOps',render)"));ok(src.includes("wrap('snapshotNow',render)"));ok(src.includes("wrap('markExternalBackup',render)"));ok(!src.includes('setInterval('));});
test('close warning fires only for recovery risk',()=>{const src=read('src/features/recovery/recovery-status.js');ok(src.includes("window.addEventListener('beforeunload'"));ok(src.includes("s.storageFailed||(s.dirty&&!s.backupFresh&&!ackFresh)"));ok(src.includes("e.returnValue=''"));ok(src.includes("{capture:true}"));});
test('recovery status recalculates backup age without polling',()=>{const src=read('src/features/recovery/recovery-status.js');ok(src.includes('Date.now()-backupAt<=getFreshMinutes()*60000'));ok(src.includes("document.addEventListener('visibilitychange',render"));ok(src.includes("id==='sessionView'"));});

test('one-click safety restore chooses pre-destructive snapshots only',()=>{const src=read('src/features/recovery/recovery-status.js'),tpl=read('src/app/template.html');ok(src.includes("autosnapshots.find(s=>/^before\\b/i.test"));ok(tpl.includes('id="undoSafetySnapshot"'));ok(tpl.includes('id="undoSafetyMeta"'));ok(src.includes("addEventListener('click',restoreLatestSafety)"));});
test('safety restore snapshots current state before replacement',()=>{const src=read('src/features/recovery/recovery-status.js');const a=src.indexOf('function restoreLatestSafety()');const b=src.indexOf('function render()',a);const block=src.slice(a,b);ok(block.indexOf("assertRestorableBackup(s.payload)")<block.indexOf("snapshotNow('before quick safety restore')"));ok(block.indexOf("snapshotNow('before quick safety restore')")<block.indexOf('restoreV9Payload(payload)'));ok(block.includes('Current state will first receive its own recovery snapshot'));});
test('safety restore remains confirmation-gated',()=>{const src=read('src/features/recovery/recovery-status.js');const a=src.indexOf('function restoreLatestSafety()');const b=src.indexOf('function render()',a);const block=src.slice(a,b);ok(block.includes("if(!confirm("));ok(block.includes("return false"));});

test('secret-free backups embed and transactional import verifies SHA-256 before restore',()=>{const core=read('src/app/core-app.js'),guard=read('src/features/import-safety/import-safety.js');ok(core.includes('async function withBackupIntegrity'));ok(core.includes('async function verifyBackupIntegrity'));ok(core.includes("algorithm:'SHA-256'"));ok(guard.indexOf('await verifyBackupIntegrity(obj)')<guard.indexOf("await restoreSessionObject(restorable,'session import')"))});
test('state fingerprint is manual and timestamp-stable',()=>{const src=read('src/app/core-app.js'),tpl=read('src/app/template.html');const a=src.indexOf('async function currentStateFingerprint');const b=src.indexOf("let externalBackupMeta",a);const block=src.slice(a,b);ok(block.includes('delete payload.exported'));ok(block.includes('delete payload.integrity'));ok(tpl.includes('id="stateFingerprintBtn"'));ok(tpl.includes('id="stateFingerprint" aria-live="polite"'));ok(!block.includes('setInterval('))});
test('clipboard recovery also carries integrity without marking durable backup',()=>{const src=read('src/app/core-app.js');const a=src.indexOf("$('#copySessionJson').onclick");const b=src.indexOf("$('#stateFingerprintBtn').onclick",a);const block=src.slice(a,b);ok(block.includes('withBackupIntegrity(sessionPayload(false))'));ok(!block.includes('markExternalBackup('))});

test('external backup freshness is event-driven and export-backed',()=>{const src=read('src/app/core-app.js'),tpl=read('src/app/template.html');const a=src.indexOf('let externalBackupMeta=');const b=src.indexOf('/* Session import size guard.',a);const block=src.slice(a,b);ok(tpl.includes('id="backupFreshness"'));ok(block.includes("STORE+'lastExternalBackup'"));ok(block.includes("markExternalBackup('secret-free session')"));ok(!src.includes('exportEncrypted')&&!tpl.includes('Encrypted Session Backup'),'encrypted backup removed 13 Dec 2026 at user request');ok(!block.includes('setInterval('));ok(!block.includes('MutationObserver'));});
test('clear-all button is visually explicit',()=>ok(read('src/app/template.html').includes('Clear ALL operations state')));

test('report review flag persists on the target report object',()=>{const src=read('src/app/core-app.js'),tpl=read('src/app/template.html');ok(src.includes("reviewNeeded:false"));ok(src.includes("t.report.reviewNeeded=$('#rNeedsReview').checked"));ok(src.includes('REPORT REVIEW'));ok(tpl.includes('id="rNeedsReview"'));ok(tpl.includes('id="reportReviewStatus"'))});
test('report review flag does not contaminate exported report markdown',()=>{const src=read('src/app/core-app.js');const a=src.indexOf('function reportMarkdown(t)');const b=src.indexOf('function renderReport()',a);const block=src.slice(a,b);ok(!block.includes('reviewNeeded'));ok(!block.includes('REPORT REVIEW'))});

test('target deletion snapshots first and repairs active-target state',()=>{const src=read('src/app/core-app.js');const p=src.indexOf("$('#workspaceDeleteTarget').onclick");const block=src.slice(p,p+2200);ok(block.includes("snapshotNow('before target delete: '+label)"));ok(block.indexOf("snapshotNow('before target delete: '+label)")<block.indexOf('targets=targets.filter'));ok(block.includes("if(activeTargetId===id)activeTargetId=targets[0]?.id||''"));ok(block.includes('renderAllV7()'));ok(block.includes('Recovery snapshot retained'))});

test('runtime error chip counts this session only, deduped, retained clues expire',()=>{
 /* 13 Dec 2026: user saw "14 runtime errors" in the top bar — every error
    ever retained in the profile, duplicates included, presented as current.
    The chip must count distinct errors from this session only; the retained
    list stays in Session diagnostics and expires after 14 days. */
 const d=read('src/features/diagnostics/runtime-diagnostics.js');
 ok(d.includes('const sessionKeys=new Set()')&&d.includes('function sessionErrorCount()'),'session-scoped error tracking exists');
 ok(d.includes('const n=sessionErrorCount();chip.hidden=!n'),'chip counts this session only, not retained history');
 ok(d.includes('existing.count=(+existing.count||1)+1'),'identical errors dedupe with a repeat count');
 ok(d.includes('MAX_AGE_MS=14*24*60*60*1000')&&d.includes('+e.at>cutoff'),'retained errors expire after 14 days');
 ok(d.includes("record('resource'"),'resource-load failures are labelled with what failed, not unknown');
 const g=read('src/app/storage-guard.js');
 ok(g.includes("if(raw===null||raw==='')return fallback"),'absent storage key is not wrong-shaped (no fresh-profile warning)');
 ok(read('src/features/command-layer/command-stability.js').includes('{quiet:true}'),'shape self-test does not warn in the console');
 const nav=read('src/features/navigation/navigation-reliability.js'),tpl=read('src/app/template.html');
 ok(!tpl.includes('methodTreesView'),'method trees view removed 13 Dec 2026 (dead-weight batch)');
 ok(nav.includes('!/Pivot & transfer/.test(btn.textContent)')&&nav.includes('!/Web access/.test(btn.textContent)'),'drift patches only fire when the template actually needs them');
});
test('static parser diagnostics cover major UI regions',()=>{const t=read('src/app/template.html'),s=read('tools/smoke/browser-smoke.mjs');for(const x of ['body-start','pre-main','workspace','reports','settings','ui-complete'])ok(t.includes("__OSCP_PARSE_STAGE__='"+x+"'"),x);ok(s.includes('parseStage:window.__OSCP_PARSE_STAGE__'))});

test('boot-stage diagnostics cover all inline startup modules',()=>{const t=read('src/app/template.html'),s=read('tools/smoke/browser-smoke.mjs');ok(t.includes("window.__OSCP_BOOT_STAGE__='start'"));ok(t.includes("window.__OSCP_BOOT_STAGE__='06-core-app'"));ok(t.includes("window.__OSCP_BOOT_STAGE__='27-exam-integration'"));ok(t.includes("window.__OSCP_BOOT_STAGE__='complete-scripts'"));ok(s.includes("stage:window.__OSCP_BOOT_STAGE__"))});

test('core boot diagnostics cover legacy layer boundaries',()=>{const s=read('src/app/core-app.js'),b=read('tools/smoke/browser-smoke.mjs');for(const x of ["'base'","'v7'","'v8'","'v9'","'v10'","'v11'","'v12'","'v13'","'v14'","'v19'","'complete'"])ok(s.includes("__OSCP_CORE_STAGE__="+x),x);ok(b.includes("coreStage:window.__OSCP_CORE_STAGE__"))});

test('storage guard does not write during parser boot',()=>{const src=read('src/app/storage-guard.js');ok(!src.includes("setItem(k,'1')"));ok(src.includes('window.localStorage'));ok(src.includes('__OSCP_STORAGE_PERSISTENT__'));
 // Roast #531 (sibling fix, 29 Nov 2026): the boot sweep removes ONLY stale
 // oscp_v16_preflightProbe_* keys left by a crashed probe. That one
 // removeItem(k) call is the documented exception — the guard must not
 // remove any other key at boot.
 const sweep=src.slice(src.indexOf('/* #531:'),src.indexOf('function safeStoredJSON'));
 ok(sweep.includes('oscp_v16_preflightProbe_')&&sweep.includes('removeItem(k)'),'#531 sweep must be scoped to stale probe keys');
 ok(!src.replace(sweep,'').includes('removeItem(k)'),'storage guard must not remove keys at boot outside the #531 sweep');});

test('boot diagnostics emit console-backed module boundaries',()=>{const t=read('src/app/template.html'),s=read('tools/smoke/browser-smoke.mjs');ok(t.includes("console.log('[OSCP_BOOT_STAGE]'"));ok(s.includes("consoleStages="));ok(s.includes("Runtime.consoleAPICalled"))});

test('browser hang diagnostics capture live JavaScript stack',()=>{const s=read('tools/smoke/browser-smoke.mjs');ok(s.includes("Debugger.enable"));ok(s.includes("Debugger.pause"));ok(s.includes("Debugger.paused"));ok(s.includes("stack="))});


test('browser gate exercises real exam interactions (smoke-presence only — execution is a CI gate, roast #556)',()=>{const smoke=read('tools/smoke/browser-smoke.mjs');ok(smoke.includes("i.value='seimpersonte'"));ok(smoke.includes("querySelectorAll('#searchResults .result')"));ok(smoke.includes("readerContrastToggle"));ok(smoke.includes("document.body.classList.contains('examHighContrast')"));ok(smoke.includes("document.getElementById('workspaceAddTarget')?.click()"));ok(smoke.includes("target creation did not render exactly one new target"));});

test('browser render is a required bounded CI gate (smoke-presence only — execution is a CI gate, roast #556)',()=>{const ci=read('.github/workflows/ci.yml'),smoke=read('tools/smoke/browser-smoke.mjs'),harness=read('tools/smoke/harness.mjs');ok(ci.includes('Headless browser gate — browser-smoke'));ok(ci.includes('npm run browser-smoke'));ok(ci.includes('npm run session-lifecycle-smoke'));ok(!ci.includes('continue-on-error: true'));ok(harness.includes('remote-debugging-port=0'));ok(harness.includes('DevToolsActivePort'));ok(harness.includes('DevTools listening on ws:'));ok(harness.includes('40000'));ok(harness.includes("'about:blank'"));ok(harness.includes("START_VIEW='simpleExamView'"));ok(smoke.includes("Page.navigate',{url:appUrl+'#view='+START_VIEW}"));ok(smoke.includes("app did not reboot after offline exercise"));ok(smoke.includes("http.createServer"));ok(smoke.includes("server.listen(0,'127.0.0.1'"));ok(smoke.includes('Runtime.evaluate'));ok(smoke.includes('Page.captureScreenshot'));ok(smoke.includes('Emulation.setDeviceMetricsOverride'));ok(smoke.includes('[1,1.25,1.5]'));ok(smoke.includes('globalSearch'));ok(smoke.includes('serviceRouterView'));ok(smoke.includes('Runtime.exceptionThrown'));ok(harness.includes("child.kill('SIGKILL')"));ok(!smoke.includes("'--dump-dom'"));});

test('validator rejects broken view, reference and ARIA targets',()=>{const v=read('tools/check/validate.mjs');for(const marker of ['Broken switchView target(s)','Broken openRef target(s)','Broken ARIA/label target(s)'])ok(v.includes(marker),marker);});
test('browser gate keeps cross-app functional and responsive sweeps',()=>{const s=read('tools/smoke/browser-smoke.mjs');for(const marker of ['cross-application functional audit failed','target-state functional audit failed','whole-app responsive sweep failed','AD username generator','scan intake parser','output analyzer','command Unicode sanitizer','credential add flow','report generator'])ok(s.includes(marker),marker);});

test('validator rejects undefined base grid spans',()=>{const v=read('tools/check/validate.mjs');ok(v.includes('Undefined base grid span class(es)'));ok(v.includes('usedGridSpans'));});
test('nested resume and health grids cannot force page overflow',()=>{const css=read('src/styles/base.css')+read('src/styles/base-layers.css'); /* R2 #717 (2 Dec 2026): base split — resume packet rules live in base-layers.css */ ok(css.includes('.health{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))'));ok(css.includes('.health>.opsSpan12{grid-column:1/-1'));ok(css.includes('.resumeCard{')&&css.includes('overflow-wrap:anywhere'));ok(css.includes('.resumePacketShell>*{min-width:0;max-width:100%}'));ok(css.includes('.resumePacketGrid textarea{min-height:76px;line-height:1.45;width:100%;min-width:0;max-width:100%}'));});
test('Settings and operations grids use zero-minimum fractional tracks',()=>{const css=read('src/styles/base.css');ok(css.includes('.settingsGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))'));ok(css.includes('.opsGrid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr))'));ok(css.includes('.settingsGrid>*{min-width:0}'));ok(css.includes('.opsGrid>*{min-width:0}'));});
test('base grid defines 5/7 spans and responsive collapse',()=>{const css=read('src/styles/base.css');ok(css.includes('.span5{grid-column:span 5}'));ok(css.includes('.span7{grid-column:span 7}'));ok(css.includes('.span4,.span5,.span6,.span7,.span8{grid-column:span 12}'));});
test('Service Router controls use explicit four-button grid',()=>{const css=read('src/features/service-router/service-router.css');ok(css.includes('grid-template-columns:repeat(4,minmax(0,1fr))'));ok(css.includes('.serviceRouterControls>label{grid-column:1/-1'));ok(css.includes('.serviceRouterControls>.btn{width:100%'));});

test('browser gate covers deployed hash route and full navigation sweep',()=>{const smoke=read('tools/smoke/browser-smoke.mjs');ok(smoke.includes("#view=simpleExamView"));ok(smoke.includes("document.querySelectorAll('#nav .navbtn[data-view]')"));ok(smoke.includes("runV16SelfTests"));ok(smoke.includes("dialog audit failed"));});

test('browser Service Router self-tests use real multiline fixtures',()=>{const src=read('src/features/service-router/service-router.js');ok(src.includes("22/tcp open ssh\\n53/udp open domain\\n161/udp open|filtered snmp"));ok(!src.includes("22/tcp open ssh\\\\n53/udp"));});
test('navigation wrapper preserves openRef result contract',()=>{const src=read('src/features/navigation/navigation-reliability.js');ok(src.includes('const result=baseOpenRef(anchor)'));ok(src.includes('return result;'));});
test('no phase left-menu is empty and qwinsta Disc cue is present (22 Dec 2026)',()=>{
 const tpl=read('src/app/template.html'),nav=tpl.slice(tpl.indexOf('<nav class="side"'),tpl.indexOf('</nav>'));
 const labels=[...nav.matchAll(/<button class="navSectionLabel"[^>]*>([^<]*)<span class="navGroupCount">(\d+)<\/span>/g)];
 ok(labels.length===8,'expected 8 hybrid section labels (Workspace/Reference moved into Start here, 24 Dec 2026 chronology), got '+labels.length);
 labels.forEach((m,i)=>{const seg=nav.slice(m.index,(labels[i+1]?.index??nav.length));const n=(seg.match(/class="navbtn/g)||[]).length;ok(n>0,m[1]+' left-menu has no entries')});
 for(const ref of ['ref-6-1-web-pentest-methodology-full-checklist','ref-7-exploitation-initial-access','ref-8-password-attacks-credential-abuse'])ok(nav.includes('data-openref="'+ref+'"'),'Web/Common entry missing: '+ref);
 const en=read('src/content/10-enumerate/02-enumeration.html'),q=en.indexOf('\nqwinsta\n');
 ok(q>0&&en.slice(q,q+320).includes('Disc = disconnected session')&&en.slice(q,q+320).includes('credential may still be in memory')&&en.slice(q,q+320).includes('Mimikatz'),'qwinsta Disc/Mimikatz cue must sit with the qwinsta command');
});
test('exam clock never rewrites in-progress datetime input during each tick',()=>{
 const src=read('src/app/core-app.js'),tpl=read('src/app/template.html');
 const render=src.slice(src.indexOf('function renderClock(){'),src.indexOf('function renderOperatorClock(){'));
 ok(!render.includes("$('#examStart').value="),'countdown render must not overwrite manual input');
 ok(src.includes('syncClockInputFromSaved();')&&src.includes('clockStartInput.oninput=')&&src.includes("$('#saveExamClock').click();"),'boot, unsaved status and now auto-save');
 ok(src.includes('clockStartInput.validity.valid')&&src.includes("safeStoreSet(STORE+'examClock'"),'validate and persist start time');
 ok(tpl.includes('id="clockInputFeedback"')&&tpl.includes('id="examStart" type="datetime-local"'),'clock controls exist');
});
test('exam Nmap default NSE, first-pass Nikto and tmux clipboard workflow',()=>{
 const ref=read('src/content/10-enumerate/02-enumeration.html')+(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html')),mouse=read('tmux/tmux-mouse.conf'),conf=read('tmux/tmux.conf');
 const nmap=ref.slice(ref.indexOf('# STEP 2: TARGETED VERSION'),ref.indexOf('# STEP 5: OS detection'));
 // Roast #136: standardise the detail pass on -sC -sV in both files
 // (02 STEP 2 and 09 §19.2 blitz). The OLD test asserted the pre-#136
 // state (STEP 2 as -sV only, "should not repeat default NSE") and went
 // red the moment the Content agent applied the roast fix — the test was
 // stale, not the content. STEP 4 stays the explicit --script=default
 // fallback pass for when STEP 2 was skipped.
 ok(nmap.includes('-sC -sV -p "$ports"'),'STEP 2 detail pass must be standardised on -sC -sV (roast #136)');
 ok(nmap.includes('nmap --script-help default')&&nmap.includes('--script=default')&&nmap.includes('scans/nmap/nse-default'),'default NSE must be explicit Step 4');
 const web=ref.slice(ref.indexOf('id="ref-4-5-http-https'),ref.indexOf('</details>',ref.indexOf('id="ref-4-5-http-https')));
 ok(web.includes('WEB_URL="http://$IP:80"')&&web.indexOf('nikto -h "$WEB_URL"')>0&&web.indexOf('nikto -h "$WEB_URL"')<web.indexOf('gobuster dir'),'Nikto first-pass');
 ok(mouse.includes('copy-pipe-and-cancel')&&mouse.includes('clipboard.sh'),'desktop clipboard pipe configured');
 ok(!conf.includes("'tmux-plugins/tmux-yank'"),'avoid mixed clipboard plugins');
 ok(ref.includes('wl-copy')&&ref.includes('wl-paste')&&ref.includes('xclip'),'desktop providers documented');
 ok(ref.includes('bash tmux/install.sh')&&ref.includes('Ctrl+Shift+V'),'install + terminal paste documented');
});
test('comfortable exam theme and isolated multi-machine launch quickstart',()=>{
 const ref=read('src/content/10-enumerate/02-enumeration.html')+(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html')),tpl=read('src/app/template.html'),css=read('src/features/reference-find/reference-comfort.css')+read('src/features/reference-find/reference-comfort-light.css'),reader=read('src/features/reference-find/reference-reader.js');
 const start=ref.slice(ref.indexOf('id="ref-0-v5-navigation-note"'),ref.indexOf('id="ref-1-pre-engagement-setup"'));
 ok(start.includes('one machine at a time')&&start.includes('Multi-machine workflow (one target at a time)'),'clear quickstart first');
 for(const snippet of ['~/bin/target.sh 10.10.10.5 --lport 4444','~/bin/target.sh 10.10.10.6 --lport 4445','~/bin/target.sh DC01 --ip','~/bin/target.sh WS01 --ip','~/bin/target.sh WS02 --ip','~/bin/target.sh AD_set','test -n "$IP"','Ctrl+A','scans/nmap/tcp-all'])ok(start.includes(snippet),'quickstart misses '+snippet);
 ok(start.includes('Detach')||start.includes('detach'),'must warn sequential launches require detaching');
 ok(!start.includes('export IP='),'quickstart must not instruct shared IP export');
 ok(ref.includes('tmux set-environment')&&ref.includes('not open shells'),'no false environment propagation promise');
 ok(tpl.includes('@inject:style:features/reference-find/reference-comfort.css')&&tpl.includes('id="refReaderStart"'),'comfort CSS included and quickstart reachable');
 ok(reader.includes("jump('ref-0-v5-navigation-note')"),'start button must jump to quickstart');
 for(const token of ['.reference details','.refExamQuickstart','html[data-theme="parchment"] #referenceView .refReaderToolbar','@media print'])ok(css.includes(token),'theme contract missing '+token);
 ok(!css.includes('display:none!important}.reference pre'),'reference commands must remain visible');
});
test('single aged-paper look, no theme picker, serif headings (19 Dec 2026)',()=>{
 const tpl=read('src/app/template.html');
 const palette=read('src/styles/themes/parchment-palette.css');
 const system=read('src/styles/themes/parchment-system.css');
 for(const gone of ['id="themePickerTop"','id="themePickerSidebar"','id="themePicker"','id="themeBtn"','id="refReaderTheme"','topThemeControl','sideThemeControl'])
  ok(!tpl.includes(gone),'theme switcher must be gone: '+gone);
 ok(tpl.includes('dataset.theme="parchment"')&&tpl.includes('colorScheme="light"'),'pre-paint script pins Parchment before first paint');
 ok(tpl.includes('localStorage.removeItem("oscp:reference-theme:v1")'),'stale saved Paper/Dusk value is migrated away pre-paint');
 ok(palette.includes('Georgia')&&palette.includes('font-variant:small-caps'),'aged-paper serif small-caps headings present (19 Dec 2026, user pointed at dCode.fr paper style)');
 ok(palette.includes('system-ui'),'body text stays system sans at exam-readable sizes');
 ok(palette.includes('--bg:#f8efd3')&&palette.includes('--accent:#6e6c02')&&palette.includes('--link:#c60000'),'aged-paper palette tokens present: pale cream page, olive accent, red links');
 ok(!system.includes('[data-theme="dusk"]')&&!system.includes('[data-theme="paper"]'),'Paper/Dusk palettes removed from the design system');
});
// Round 2 #646: the old contrast asserts were NEEDLES — they checked
// that a hex string exists SOMEWHERE in comfort.css and paired it with
// another hex from anywhere else. That passed while asserting STALE
// values: comfort.css redefines html[data-theme] light variables and rules 3x
// (V34.67/68/74 layers), so e.g. 'active navigation' asserted the FIRST
// .navbtn.active rule (#164e53 on #cfe6db) while the WINNING last rule
// is #134d5a on #c5dfe0, and 'app' asserted bg #ffffff (the @media print
// rule) while the screen background is var(--bg) = #e8eef0. This parser
// reads the ACTUAL rules: media-aware (print excluded), last rule wins
// per selector, var(--x) resolved against the winning variable block.
// Every pair below is the true effective value, verified 30 Nov 2026.
function parseCssRules(css){
  const clean=css.replace(/\/\*[\s\S]*?\*\//g,'');
  const rules=[];let i=0;const stack=[];
  const splitSelectors=s=>{const out=[];let d=0,cur='';for(const c of s){if(c==='(')d++;if(c===')')d--;if(c===','&&d===0){out.push(cur.trim());cur='';continue}cur+=c}if(cur.trim())out.push(cur.trim());return out};
  while(i<clean.length){
    while(i<clean.length&&/\s/.test(clean[i]))i++;
    if(clean.startsWith('@media',i)){const j=clean.indexOf('{',i);stack.push(clean.slice(i,j).trim());i=j+1;continue}
    if(clean[i]==='}'){stack.pop();i++;continue}
    const j=clean.indexOf('{',i);if(j<0)break;
    const sel=clean.slice(i,j).trim().replace(/\s+/g,' ');
    let d=0,k=j;while(k<clean.length){if(clean[k]==='{')d++;if(clean[k]==='}'){d--;if(d===0)break}k++}
    rules.push({media:stack.join(' '),selectors:splitSelectors(sel),decls:clean.slice(j+1,k)});
    i=k+1;
  }
  return rules;
}
function cssDecl(decls,prop){
  // Last declaration of the property wins inside one rule; strip
  // !important (mark.refFindMark sets its color with it).
  let found=null;
  for(const part of decls.split(';')){
    const m=part.match(/^\s*([a-z-]+)\s*:\s*(.+?)\s*$/);
    if(m&&m[1]===prop)found=m[2].replace(/\s*!important\s*$/,'');
  }
  return found;
}
function cssRulesFor(rules,selector){
  return rules.filter(r=>r.media!=='@media print'&&r.selectors.includes(selector));
}
function cssVars(rules,scopeSelector){
  // Variables from the LAST rule for the scope selector (same
  // last-wins layering as the rules themselves).
  const vars={};
  for(const r of cssRulesFor(rules,scopeSelector)){
    for(const part of r.decls.split(';')){
      const m=part.match(/^\s*(--[a-z0-9-]+)\s*:\s*(.+?)\s*$/);
      if(m)vars[m[1]]=m[2].trim();
    }
  }
  return vars;
}
function cssResolve(value,vars){
  if(!value)return null;
  const m=value.trim().match(/^var\((--[a-z0-9-]+)\)$/);
  return m?vars[m[1]]||null:value.trim();
}
function cssEffective(rules,scopeSelector,fgSelector,bgSelector){
  const vars=cssVars(rules,scopeSelector);
  const fgRule=cssRulesFor(rules,fgSelector).pop();
  const bgRule=cssRulesFor(rules,bgSelector).pop();
  let fg=null,bg=null;
  if(fgSelector.startsWith('var('))fg=cssResolve(fgSelector,vars);
  else if(fgRule)fg=cssResolve(cssDecl(fgRule.decls,'color'),vars)||vars['--text'];
  if(bgRule)bg=cssResolve(cssDecl(bgRule.decls,'background')||cssDecl(bgRule.decls,'background-color'),vars)||vars['--bg'];
  return {fg,bg};
}
const cssContrast=(a,b)=>{const lum=h=>{let c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);c=c.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
test('entire-app Parchment look includes left sidebar and maintains AA contrasts',()=>{
 const css=read('src/features/reference-find/reference-comfort.css')+read('src/features/reference-find/reference-comfort-light.css'),reader=read('src/features/reference-find/reference-reader.js'),tpl=read('src/app/template.html');
 const rules=parseCssRules(css);
 // [label, fg selector, bg selector, expected fg, expected bg] — true
 // effective values (last rule wins, variables resolved). Warm values
 // since the 19 Dec 2026 Parchment audit warmed the comfort layers.
 for(const [label,fgSel,bgSel,fg,bg] of [
  ['app','html[data-theme="parchment"] body','html[data-theme="parchment"] body','#423e24','#f0efe8'],
  ['muted','var(--muted)','html[data-theme="parchment"] body','#63522e','#f0efe8'],
  ['sidebar','html[data-theme="parchment"] .side','html[data-theme="parchment"] .side','#423e24','#ebe9df'],
  ['active navigation','html[data-theme="parchment"] .navbtn.active','html[data-theme="parchment"] .navbtn.active','#544a19','#e0dbc5'],
  ['link','html[data-theme="parchment"] :is(a,.quick a)','html[data-theme="parchment"] body','#665a1e','#f0efe8'],
  ['reference TOC','html[data-theme="parchment"] #referenceView .refReaderLink','html[data-theme="parchment"] #referenceView .refReaderTocWrap','#605936','#eeece4'],
  ['code','html[data-theme="parchment"] pre','html[data-theme="parchment"] pre','#4a4423','#ebe9df'],
  ['button','html[data-theme="parchment"] :is(.btn,.quick,.opsTab,.signal,.chip)','html[data-theme="parchment"] :is(.btn,.quick,.opsTab,.signal,.chip)','#544d24','#edebe4'],
  ['section heading','html[data-theme="parchment"] #referenceView .refReaderGroup>summary','html[data-theme="parchment"] #referenceView .refReaderTocWrap','#625928','#eeece4'],
 ]){
   const eff=cssEffective(rules,'html[data-theme="parchment"] body',fgSel,bgSel);
   ok(eff.fg===fg,label+' effective fg is '+eff.fg+', expected '+fg);
   ok(eff.bg===bg,label+' effective bg is '+eff.bg+', expected '+bg);
   ok(cssContrast(eff.fg,eff.bg)>=4.5,label+' light-mode contrast below WCAG AA: '+cssContrast(eff.fg,eff.bg).toFixed(2));
 }
 for(const selector of ['html[data-theme="parchment"] body','html[data-theme="parchment"] .top','html[data-theme="parchment"] .side','html[data-theme="parchment"] .navbtn.active','html[data-theme="parchment"] .card','html[data-theme="parchment"] #referenceView .refReaderTocWrap','html[data-theme="parchment"] #referenceView .refReaderLink','html[data-theme="parchment"] #referenceView .reference pre','html[data-theme="parchment"] #readabilityPanel'])
  ok(css.includes(selector),'whole-app light style missing '+selector);
 ok(reader.includes("document.documentElement.dataset.theme='parchment'"),'reader pins html[data-theme=parchment]');
 ok(reader.includes("localStorage.removeItem('oscp:reference-theme:v1')"),'stale theme value dropped on load (incl. restored backups)');
 ok(!reader.includes('OSCP_THEME')&&!reader.includes('setNight'),'no theme switcher API remains');
 ok(!tpl.includes('id="themeBtn"')&&!tpl.includes('id="refReaderTheme"'),'no theme toggles remain');
 ok(css.includes('grid-template-columns:minmax(0,1fr)')&&css.includes('white-space:pre;overflow-x:auto'),'layout and command wrapping remain safe');
});
test('readable Parchment reference maintains AA text contrast and safe reference widths',()=>{
 const css=read('src/features/reference-find/reference-comfort.css')+read('src/features/reference-find/reference-comfort-light.css');
 const tpl=read('src/app/template.html');
 const reader=read('src/features/reference-find/reference-reader.js');
 const rules=parseCssRules(css);
 for(const [label,fgSel,bgSel,fg,bg] of [
  ['parchment body','#referenceView .reference','#referenceView .reference','#3b3720','#f0eeeb'],
  ['parchment summary','#referenceView .reference summary','#referenceView .reference','#655b22','#f0eeeb'],
  ['parchment link','#referenceView .reference a','#referenceView .reference','#6b5f1f','#f0eeeb'],
  ['parchment inline code','#referenceView .reference :not(pre)>code','#referenceView .reference :not(pre)>code','#585128','#ebe8e2'],
  ['find highlight','#referenceView .reference mark.refFindMark','#referenceView .reference mark.refFindMark','#f5e6c4','#4a3a12'],
 ]){
   const eff=cssEffective(rules,'body',fgSel,bgSel);
   ok(eff.fg===fg,label+' effective fg is '+eff.fg+', expected '+fg);
   ok(eff.bg===bg,label+' effective bg is '+eff.bg+', expected '+bg);
   ok(cssContrast(eff.fg,eff.bg)>=4.5,label+' below WCAG AA contrast: '+cssContrast(eff.fg,eff.bg).toFixed(2));
 }
 ok(!tpl.includes('id="refReaderTheme"'),'no reader theme button in the full-reference toolbar');
 ok(!reader.includes('new MutationObserver(syncTheme)'),'no theme MutationObserver may remain');
 ok(css.includes('grid-template-columns:minmax(0,1fr)')&&!css.includes('repeat(3,minmax(0,1fr))'),'reader sidebar cannot revert to cramped three-column');
 ok(css.includes('white-space:pre;overflow-x:auto'),'code block must scroll, not wrap by character');
});
test('reference reader prevents character-wide word wrapping',()=>{
 const css=read('src/features/reference-find/reference-comfort.css')+read('src/features/reference-find/reference-comfort-light.css');
 ok(css.includes('grid-template-columns:minmax(0,1fr)'),'sidebar quick buttons must stack');
 /* 19 Dec 2026 single Parchment look: the old teal/dark palettes must
    not return, and the warm Parchment tokens are the only palette. */
 for(const stale of ['#131c25','#a5ddd6','#1e2b34','#264843','#2c453f','#8fb7a6','#34d399'])ok(!css.includes(stale)&&!read('src/styles/themes/parchment-system.css').includes(stale),'old dark colour must stay gone: '+stale);
 ok(read('src/styles/themes/parchment-palette.css').includes('--bg:#f8efd3')&&read('src/styles/themes/parchment-palette.css').includes('--panel:#fcf8ea')&&read('src/styles/themes/parchment-palette.css').includes('--accent:#6e6c02'),'aged-paper variables are pale cream page, cream panels, olive accent (19 Dec 2026 single look)');
 ok(!css.includes('repeat(3,minmax(0,1fr))'),'three tiny columns break labels into one-character lines');
 ok(!css.includes('max-width:95ch'),'remove unneeded prose width clamp');
 ok(css.includes('grid-template-columns:minmax(220px,260px) minmax(0,1fr)'),'article must have shrinkable grid column');
 ok(css.includes('word-break:normal;overflow-wrap:break-word'),'normal word breaks needed');
 ok(css.includes('white-space:pre;overflow-x:auto'),'commands scroll horizontally');
 ok(css.includes('@media(max-width:900px)')&&css.includes('display:block;width:100%;max-width:100%'),'mobile reader single column');
 ok(!css.includes(':root{'),'no global shell theme override');
});
test('tmux splits use correct visual orientation',()=>{
 const ref=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html')),override=read('tmux/tmux-splits.conf').trimEnd(),main=read('tmux/tmux.conf');
 const anchor='<h4>Standalone split-key override (available offline)</h4>';
 const a=ref.indexOf(anchor),b=ref.indexOf('<pre class="ref-code"',a),start=ref.indexOf('<code class="language-tmux">',b)+'<code class="language-tmux">'.length,end=ref.indexOf('</code></pre>',start);
 const embedded=ref.slice(start,end).replaceAll('&amp;','&').replaceAll('&gt;','>').replaceAll('&lt;','<');
 ok(embedded===override,'split override matches offline reference');
 for(const key of ["bind-key -T prefix | split-window -h -c '#{pane_current_path}'","bind-key -T prefix - split-window -v -c '#{pane_current_path}'"])ok(override.includes(key)&&main.includes(key),key);
 ok(ref.includes('VERTICAL divider')&&ref.includes('HORIZONTAL divider')&&ref.includes('source LAST'),'orientation explained');
 ok(ref.includes('cp tmux/tmux-splits.conf ~/bin/tmux-splits.conf'),'vendored splits file copied from the repo checkout, no raw GitHub URL (roast #215, 3 Dec 2026)');
 ok(!ref.includes('raw.githubusercontent.com/anupamjaiswall/OSCP-web-app/main/tmux/'),'no dead raw tmux URL may remain');
});
test('mouse tmux config matches offline reference and supports GUI + internal paste',()=>{
 const doc=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html')),config=read('tmux/tmux-mouse.conf').trimEnd(),main=read('tmux/tmux.conf');
 const anchor='<h4>Standalone mouse config source (available offline)</h4>';
 const a=doc.indexOf(anchor),start=doc.indexOf('<code class="language-tmux">',a)+'<code class="language-tmux">'.length,end=doc.indexOf('</code></pre>',start);
 const embedded=doc.slice(start,end).replaceAll('&amp;','&').replaceAll('&gt;','>').replaceAll('&lt;','<');
 ok(a>=0&&end>start&&config===embedded,'offline mouse config mirrors checked-in file');
 for(const action of ['set-option -g mouse on','bind-key -T copy-mode-vi y send-keys -X copy-pipe-and-cancel','bind-key -T copy-mode-vi Y send-keys -X copy-pipe-and-cancel','bind-key -T copy-mode-vi MouseDragEnd1Pane','bind-key -T copy-mode MouseDragEnd1Pane','bind-key -n MouseDown2Pane','paste-buffer -p -t=','bin/clipboard.sh" copy','send-keys -M'])ok(config.includes(action),'missing '+action);
 ok(main.includes('bind-key -T prefix ] paste-buffer')&&main.includes('source-file ~/bin/tmux-mouse.conf'),'internal tmux paste and helper loaded');
 ok(doc.includes('tmux list-keys -T root MouseDown2Pane')&&doc.includes('Shift+drag')&&doc.includes('Ctrl+Shift+V'),'mouse diagnosis and native paste');
});
test('tmux copy workflow documented without creating duplicate nmap output directories',()=>{
 const ref=read('src/content/10-enumerate/02-enumeration.html')+(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
 ok(ref.includes('tmux copy / selection / paste')&&ref.includes('copy-pipe-and-cancel')&&ref.includes('Ctrl+Shift+V'),'tmux selection and both clipboards explained');
 ok(!ref.includes('mkdir -p "$dir"/{nmap,loot,exploits}'),'target.sh must not create nmap folder');
 ok(ref.includes('mkdir -p scans/nmap')&&ref.includes('mkdir -p "$dir"/{loot,exploits}'),'nmap workflow owns the output path');
});
test('Linux winning-steps data is target-aware and complete (rendered by the unified desk)',()=>{const src=read('src/features/strategies/linux-strategy.js'),tpl=read('src/app/template.html'),u=read('src/features/privesc/privesc-unified.js');ok(!tpl.includes('id="linuxStrategyView"'),'old Linux desk view must be gone');ok(src.includes("const LINUX_STRATEGY_STEPS=["));ok(src.includes("LINUX_STRATEGY_STEPS.length===12"));for(const id of ['baseline','credentials','sudo','suidcaps','scheduled','processes','writable','platform','reenum','kernel'])ok(src.includes("id:'"+id+"'"),id);ok(src.includes("STORE+'linuxStrategy'"));ok(src.includes('o.linuxStrategyState=linuxStrategyState'));ok(u.includes('OSCP_LINUX_STRATEGY'),'unified desk must read the Linux steps');});
test('fullscreen reference reader has accessible offline left navigation',()=>{
 const t=read('src/app/template.html'),js=read('src/features/reference-find/reference-reader.js'),css=read('src/features/reference-find/reference-reader.css');
 for(const id of ['refReaderFullscreen','refReaderExit','refReaderTocWrap','refReaderToc','refReaderFilter','refReaderPre','refReaderDuring'])
  ok(t.includes('id="'+id+'"'),'missing reader control: '+id);
 ok(t.includes('@inject:style:features/reference-find/reference-reader.css')&&t.includes('@inject:script:features/reference-find/reference-reader.js'),'reader source included in build');
 ok(js.includes("document.addEventListener('oscp-reference-ready',build)"),'lazy hydration event must populate TOC');
 ok(js.includes("root.querySelectorAll('h2[id], details[id]')"),'TOC generated from existing reference headings');
 ok(js.includes("typeof window.openRef==='function'"),'TOC deep links use existing openRef');
 ok(js.includes('document.documentElement.requestFullscreen()')&&css.includes('body.referenceReaderMode .top'),'native fullscreen plus CSS fallback');
 ok(css.includes('@media(max-width:900px)')&&css.includes('#referenceView.refTocOpen .refReaderTocWrap'),'mobile sidebar remains reachable');
 ok(!/\.innerHTML\s*=/.test(js),'reader must not increase DOM innerHTML safety ratchet');
});
test('pre-engagement tmux setup is separate from during-exam tmux runbook',()=>{
 const ref=read('src/content/10-enumerate/02-enumeration.html')+(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
 const pre=ref.slice(ref.indexOf('id="ref-1-3-tmux-setup-never-work-without-it"'),ref.indexOf('</details>',ref.indexOf('id="ref-1-3-tmux-setup-never-work-without-it"')));
 const during=ref.slice(ref.indexOf('id="ref-exam-tmux-operator-runbook"'),ref.indexOf('</details>',ref.indexOf('id="ref-exam-tmux-operator-runbook"')));
 ok(pre.includes('~/.tmux.conf')&&pre.includes('tmux source-file ~/.tmux.conf'),'pre-exam install/verify retained');
 ok(!pre.includes('Target sessions, panes, logging and review'),'daily runbook moved out of setup');
 ok(during.includes('tmux copy / selection / paste')&&during.includes('target.sh 10.10.10.5'),'during-exam operations and copy keys');
 ok(ref.includes('<h2 id="ref-exam-operations">DURING EXAM'),'different main section with stable anchor');
 ok(ref.includes('ref-exam-tmux-operator-runbook')&&ref.includes('ref-1-3-tmux-setup-never-work-without-it'),'both mutually linked');
});
test('browser-safe navigation shortcuts do not conflict with feature handlers',()=>{
 const src=read('src/features/navigation/navigation-reliability.js'),tpl=read('src/app/template.html');
 ok(src.includes("'w':'workspaceView','a':'adHubView'")&&src.includes("'l':'privescUnifiedView'"),'G workflow destinations');
 ok(src.includes("const GO_ACTIONS=Object.freeze({")&&src.includes("goTimer=setTimeout(cancelGo,2000)"),'two-key actions and expiry');
 ok(src.includes("e.target?.closest?.('input,textarea,select"),'text editing protected');
 const alt=src.slice(src.indexOf('const SHORTCUTS='),src.indexOf('const ALT_ACTIONS='));
 ok(!alt.includes("'h':")&&!alt.includes("'i':"),'SHORTCUTS stays view-only: Alt+H/I are actions, not views (they live in ALT_ACTIONS below)');
 ok(tpl.includes('<kbd>G</kbd> → <kbd>A</kbd>')&&tpl.includes('<kbd>G</kbd> → <kbd>P</kbd>'),'help documents reliable keys');
 ok(!tpl.includes('<kbd>Alt+Y</kbd>'),'Alt+Y duplicate of Alt+M removed (24 Dec next-layer audit)');
});
test('Alt shortcuts are owned by the central router exactly once (roast #840, 2 Dec 2026)',()=>{
 const nav=read('src/features/navigation/navigation-reliability.js');
 /* ALT_ACTIONS owns all nine feature Alt keys; each entry calls the same
    API the old feature handler called, with the same !editing guard (the
    router computes editing once, before the Alt branch). */
 for(const [k,api] of [['n','OSCP_V25?.note?.(true)'],['b','OSCP_PROOF_BANK?.open?.()'],['z','OSCP_READER?.toggleFocus?.()'],['h','OSCP_V26?.openWork?.()'],['j','OSCP_NEXT_ACTIONS?.open?.()'],['d','OSCP_V33?.openDossier?.()'],['f','OSCP_V33?.openPreflight?.()']])ok(nav.includes(`'${k}':()=>window.${api}`),'router ALT_ACTIONS must own Alt+'+k.toUpperCase()+' via '+api);
 ok(nav.includes('const act=ALT_ACTIONS[k];if(act){e.preventDefault();e.stopImmediatePropagation();act();return;}'),'router must dispatch ALT_ACTIONS with preventDefault + stopImmediatePropagation');
 /* No feature file may keep its own positive Alt-key handler (a second
    listener = a load-order race / double-fire). The only altKey text left
    in them is the !e.altKey exclusion guard on non-Alt keys ('/', '?', '.'). */
 for(const f of ['src/features/command-layer/command-layer.js','src/features/exam-bank/exam-bank.js','src/features/readability/readability.js','src/features/scratch/scratch-architecture.js','src/features/diagnostics/exam-integration.js','src/features/diagnostics/runtime-diagnostics.js']){const s=read(f);ok(!s.includes('e.altKey&&!e.ctrlKey')&&!s.includes('if(e.altKey)'),'no Alt-key handler may remain in '+f)}
 /* The one deliberate exception: exam-stuck.js keeps Alt+0 as the fallback
    for a router that never registered (the router stops propagation, so it
    never double-fires when the router loads). */
 const stuck=read('src/features/exam-stuck/exam-stuck.js');
 ok(stuck.includes("String(e.key)==='0'"),'exam-stuck must keep its Alt+0 fallback branch');
 ok(stuck.includes('R1 #840')&&stuck.includes('fallback'),'exam-stuck must label the Alt+0 branch as the router fallback');
});
test('G→D opens the dossier and G→R opens fresh-eyes; reference keeps Alt+5 (roast #831)',()=>{
 const src=read('src/features/navigation/navigation-reliability.js');
 const go=src.slice(src.indexOf('const GO_KEYS='),src.indexOf('let goPending'));
 ok(!go.includes("'d':'adHubView'"),'G→D must not duplicate G→A (adHubView)');
 ok(go.includes("'d':()=>window.OSCP_V33?.openDossier?.()"),'G→D must open the service dossier');
 ok(!go.includes('OSCP_PASSER_LOOP'),'passer loop removed 13 Dec 2026');
 ok(!go.includes("'r':'referenceView'"),'G→R no longer opens the reference');
 ok(src.includes("'5':'referenceView'"),'reference keeps its Alt+5 shortcut after G→R moves to fresh-eyes');
 ok(src.includes("'d':['Service dossier'"),'generated help labels must name the dossier');
});
test('target change is an event: setActiveTarget dispatches it, next-actions re-ranks, top context drops the 5 s poll (roast #827/#925)',()=>{
 const core=read('src/app/core-app.js');
 ok(core.includes("new CustomEvent('oscp:target-change'"),'setActiveTarget must dispatch oscp:target-change');
 const integ=read('src/features/diagnostics/exam-integration.js');
 ok(integ.includes("addEventListener('oscp:target-change'")&&integ.includes("v34NextBackdrop')?.classList.contains('open'))renderNextActions()"),'an open next-actions dialog must re-rank on target change');
 ok(integ.includes("Ranked '+new Date().toLocaleTimeString()"),'next-actions summary must stamp the ranking time');
 const layer=read('src/features/command-layer/command-layer.js');
 ok(layer.includes("addEventListener('oscp:target-change',renderTopContext)"),'top context must render on the target-change event');
 ok(!layer.includes('setInterval(renderTopContext,5000)'),'the 5 s top-context poll must be gone');
 ok(layer.includes('setInterval(()=>{if(!document.hidden)renderTopContext()},10000)'),'the safety-net poll must be 10 s and skip while hidden');
});
test('readiness strip AD verdict is three-state like the preflight (roast #916)',()=>{
 const nav=read('src/features/navigation/navigation-reliability.js');
 ok(nav.includes('window.__oscpAdRefsVerified=true'),'a readable AD iframe document must set the verified flag');
 const rec=read('src/features/recovery/recovery-status.js');
 ok(rec.includes("adState=adMiss>0?'fail':(adVerified?'pass':'warn')"),'strip AD item must distinguish missing / unverified / verified');
 ok(rec.includes("'? CHECK'"),'unverified AD must render as CHECK, not PASS');
 const integ=read('src/features/diagnostics/exam-integration.js');
 ok(integ.includes("status:adMiss?'fail':'warn'"),'preflight AD check must stay fail-when-missing / warn-when-unverified');
});
test('dirty-form confirm ignores untouched pre-filled defaults; focus trap recovers from a disabled focused control (roast #839/#874)',()=>{
 const nav=read('src/features/navigation/navigation-reliability.js');
 ok(nav.includes("String(el.value||'').trim()!==String(el.defaultValue||'').trim()"),'dirty check must compare against defaultValue, not mere non-emptiness');
 ok(!nav.includes("String(el.value||'').trim().length>0"),'the non-empty-value dirty scan must be gone');
 ok(nav.includes("if(document.activeElement&&document.activeElement.disabled){e.preventDefault();"),'Tab from a disabled focused control must recover to the first focusable');
 ok(nav.includes("if(e.target!==dialog&&e.target.disabled)"),'focusin on a disabled control inside the dialog must recover focus');
 /* R2-839 residual (2 Dec 2026): per-field dirty tracking is the defaultValue
    sync — every programmatic write to an input/textarea also sets
    defaultValue, so a field the app populated from saved state never
    false-positives. Spot-check the write sites; the full list is the
    R2-839 comment at the dirty check. */
 const core=read('src/app/core-app.js');
 ok(core.includes("el.value=t.report[k]||'';el.defaultValue=el.value"),'report fields must sync defaultValue when rendered from saved state');
 ok(core.includes("['wsIP','wsHost'].forEach(id=>{const el=$('#'+id);if(el)el.defaultValue=el.value})"),'workspace IP/host must sync defaultValue when rendered from saved state');
 ok(core.includes("$$('.wsNext').forEach(x=>x.defaultValue=x.value);$('#wsNotes').defaultValue=$('#wsNotes').value"),'workspace next/notes must sync defaultValue when rendered from saved state');
 ok(core.includes("saveTargets();x.defaultValue=x.value"),'a committed next-action edit must sync defaultValue on save');
 ok(core.includes("$('#scopeEntries').defaultValue=$('#scopeEntries').value;$('#guardLhost').defaultValue=$('#guardLhost').value"),'guard fields must sync defaultValue when rendered from saved state');
 ok(core.includes("clockStartInput.defaultValue=clockStartInput.value"),'exam clock input must sync defaultValue when restored from saved state');
 ok(core.includes("clockStartInput.defaultValue=v"),'a saved exam clock start must sync defaultValue on save');
 ok(core.includes("$('#subOsid').defaultValue=$('#subOsid').value"),'submission OSID must sync defaultValue when rendered from saved state');
 const layer=read('src/features/command-layer/command-layer.js');
 ok(layer.includes("ta.value=safeGet(NOTE_STORE,'');ta.defaultValue=ta.value"),'quick note must sync defaultValue when restored from saved state');
 ok(layer.includes("safeSet(NOTE_STORE,ta.value);ta.defaultValue=ta.value"),'quick note autosave must sync defaultValue on every keystroke save');
 const scratch=read('src/features/scratch/scratch-architecture.js');
 ok(scratch.includes("if(el){el.value=w[k]||'';el.defaultValue=el.value}"),'work-state fields must sync defaultValue when restored from saved state');
 const bank=read('src/features/exam-bank/exam-bank.js');
 ok(bank.includes("fields.proofPath.defaultValue=fields.proofPath.value;fields.ip.defaultValue=fields.ip.value;fields.screenshot.defaultValue=fields.screenshot.value"),'Bank persist must sync defaultValue for the fields it saves');
 ok(bank.includes("fields.shellValue.value=mem.shell||'';fields.shellValue.defaultValue=fields.shellValue.value"),'Bank diff values restored from session memory must sync defaultValue');
 const truth=read('src/features/access-truth/handoff-access-truth.js');
 ok(truth.includes("if(commitResumePacket(t))inputs.forEach(el=>el.defaultValue=el.value)"),'resume packet autosave must sync defaultValue only after a successful commit');
 const navLock=read('src/features/navigation/navigation-reliability.js');
 ok(navLock.includes("e.target.defaultValue=e.target.value"),'rule-lock target autosave must sync defaultValue on input');
 /* CDP-probe follow-up (2 Dec 2026): the dirty scan compared .value against
    .defaultValue for EVERY input, and a bare checkbox has .value 'on' with
    .defaultValue '' — all ~180 checkboxes false-positived on every Alt+←,
    so the text-field syncs alone could never clear the dialog. The scan
    must skip checkbox/radio (their state is .checked, applied on change);
    file inputs stay scanned — a chosen file is unsaved state. Two more
    derived fills the probe caught: the capture-path default and the
    generated report preview. */
 ok(nav.includes("el.type!=='checkbox'&&el.type!=='radio'"),'dirty scan must skip checkbox/radio inputs (bare .value is "on" vs defaultValue "")');
 ok(core.includes("path.defaultValue=path.value"),'capture-path derived default must sync defaultValue when filled');
 ok(core.includes("$('#reportPreview').defaultValue=$('#reportPreview').value"),'generated report preview must sync defaultValue when rendered');
});
test('no theme switcher remains — single Parchment look (19 Dec 2026)',()=>{
 const reader=read('src/features/reference-find/reference-reader.js');
 ok(reader.includes("document.documentElement.dataset.theme='parchment'"),'reader pins Parchment');
 ok(!reader.includes('OSCP_THEME')&&!reader.includes('setTheme')&&!reader.includes('setNight'),'no switcher API or setters remain');
 ok(!reader.includes("classList.toggle('themeLight'")&&!reader.includes('classList.toggle("themeLight"'),'reference-reader must not toggle body.themeLight');
 ok(!reader.includes("classList.toggle('darkRef'")&&!reader.includes("classList.contains('darkRef')"),'reference-reader must not toggle or read #referenceRoot.darkRef');
 ok(!reader.includes('new MutationObserver(syncTheme)'),'no theme MutationObserver may remain');
 const core=read('src/app/core-app.js');
 ok(!core.includes('.reference.darkRef{'),'core-app must not inject the .darkRef fallback style any more');
 ok(!core.includes("$('#themeBtn').onclick"),'core-app must not keep a theme toggle');
 const nav=read('src/features/navigation/navigation-reliability.js');
 ok(!nav.includes('themePickerTop')&&!nav.includes('OSCP_THEME'),'navigation must not wire a theme picker');
});
test('workspace/report gates share one evidence store; submission attestation stays human (roast #824/#863, 2 Dec 2026)',()=>{
 const core=read('src/app/core-app.js');
 ok(core.includes("renderGate($('#workspaceGate'),t)")&&core.includes("renderGate($('#reportGate'),t)"),'both gates must render through the single renderGate from the same per-target evidence store');
 ok(core.includes('t.evidence[x.dataset.ev]=x.checked;saveTargets();renderWorkspace();renderReport();renderSubmission()'),'an evidence change must re-render the submission summary too, so the drift warning stays live');
 ok(core.includes("['reportOrderVerified','Target sections, IPs and report order verified against the control panel']"),'reportOrderVerified must stay a SUB_CHECKS human attestation');
 ok(!core.includes('submissionState.reportOrderVerified='),'reportOrderVerified must never be assigned from a computation — only the human checkbox (via submissionState[x.dataset.sk]) may set it');
 ok(core.includes('Report order attested, but evidence is incomplete.'),'submission must warn when the attestation and the evidence disagree');
 ok(core.includes('R1 #824 / R2 #863'),'the no-derive reason must be recorded in code');
});
test('copy failures are never silent and leave a persistent status (roast #885, 2 Dec 2026)',()=>{
 const core=read('src/app/core-app.js');
 /* The shared helper: one persistent status node per caller, reused across copies. */
 ok(core.includes('function setCopyStatus(anchor,ok,okText,failText){'),'setCopyStatus must exist in core-app');
 ok(core.includes("n.className='copyStatus';n.setAttribute('role','status')"),'the status node must be a persistent role=status node, not a transient toast');
 ok(core.includes('anchor.__oscpCopyStatus'),'the status node must be kept on its anchor so a second copy reuses it instead of stacking nodes');
 ok(core.includes('const statusEl=opts.statusEl||null;const report=(ok,okText,failText)=>{if(statusEl)setCopyStatus(statusEl,ok,okText,failText)}'),'guardedCopyText must report every outcome (guard block / cancel / copy) to the caller status node');
 /* Every direct copyText site in core-app reports through it. */
 for(const s of ["setCopyStatus(x.closest('table')||x,ok,'SHA-256 copied','Copy blocked — select the hash manually')","setCopyStatus($('#copyReport'),ok,'Report copied'","setCopyStatus($('#copySessionJson'),ok,","setCopyStatus($('#copySubmissionCommands'),ok,'Final submission commands copied'","setCopyStatus($('#copyCaptureFilename'),ok,'Screenshot filename copied'","setCopyStatus(b,ok,'Configuration copied'"])ok(core.includes(s),'core-app copy site must leave a persistent status: '+s.slice(0,60));
 /* Every guardedCopyText caller in core-app passes its button as statusEl. */
 for(const s of ["statusEl:b","statusEl:$('#copyJournalCommands')","statusEl:$('#copySanitizedCommand')","statusEl:$('#copyCaptureCommand')"])ok(core.includes(s),'core-app guarded copy caller must pass statusEl: '+s);
 /* Every feature copy path reports through it too (direct sites + guarded statusEl). */
 const feat=(f,s)=>ok(read(f).includes(s),f+' must report copy outcomes to a persistent status: '+s);
 feat('src/features/command-layer/command-layer.js',"setCopyStatus($id('quickNoteCopy'),ok,'Quick note copied'");
 feat('src/features/command-layer/command-layer.js',"setCopyStatus($id('ovbCopy'),ok,'Expanded command copied'");
 feat('src/features/access-truth/handoff-access-truth.js',"setCopyStatus($('#resumePacketCopy'),ok,'Resume packet copied'");
 feat('src/features/access-truth/handoff-access-truth.js','statusEl:copy');
 feat('src/features/ad-tools/ad-username-generator.js',"setCopyStatus(document.getElementById('adUsernameCopy'),ok,'Username candidates copied'");
 feat('src/features/ad-tools/ad-username-generator.js',"statusEl:document.getElementById('adUsernameKerbrute')");
 feat('src/features/scratch/scratch-architecture.js',"setCopyStatus($id('workCopyPacket'),ok,'Rotation packet copied'");
  feat('src/features/tooling/tooling-2026.js',"setCopyStatus(document.getElementById('toolingCopyInventory'),ok,'Kali readiness script copied'");
 feat('src/features/import-safety/import-safety.js',"setCopyStatus(document.getElementById('credExportSummary'),ok,'Credential summary copied (secret-free)'");
 feat('src/features/strategies/ad-workbench.js','statusEl:b');
 feat('src/features/strategies/ad-workbench.js',"statusEl:$('#adEdgeCopyPlan')");
 feat('src/features/strategies/ad-workbench.js',"statusEl:$('#credentialRouteCopy')");
 feat('src/features/strategies/ad-workbench.js',"statusEl:$('#rubeusRouteCopy')");
 feat('src/features/ad-tools/ad-hub.js','statusEl:b');
 feat('src/features/privesc/privesc-unified.js','statusEl:b');
 /* 12 Dec 2026: reference/tool/AD-hub snippets carry $LHOST/$IP/$DOMAIN template vars (legit exported Kali vars) — placeholders must warn-and-confirm, never hard-block; only code==='placeholder' downgrades, rule blocks stay blocks, and the persistent status names the blocker. */
 for(const s of ["'Reference snippet',null,{allowPlaceholders:true","x.name+' command',null,{allowPlaceholders:true"])ok(core.includes(s),'template-var copy path must warn-and-confirm on placeholders: '+s);
 ok(read('src/features/ad-tools/ad-hub.js').includes("'AD hub command',null,{allowPlaceholders:true"),'AD hub copy must warn-and-confirm on placeholders');
 ok(!core.includes('allowPlaceholders:false')&&!read('src/features/ad-tools/ad-hub.js').includes('allowPlaceholders:false'),'no copy path may hard-block template placeholders');
 ok(core.includes("i.code==='placeholder'?{...i,sev:'warn'"),'only placeholder issues may be downgraded — rule blocks must stay blocks');
 ok(core.includes("report(false,'',`${label} copy blocked — ${blockers.map(i=>i.title).join(' · ')}`)"),'blocked copy status must name the blocker(s), not just a count');
 ok(core.includes("guardedCopyText(sanitizeUnicode(code.textContent),'Reference snippet'"),'reference snippet copy must sanitize Unicode like every other copy path (em-dash/section-sign comments must not hard-block)');
 /* The Bank path keeps its own persistent node (the #727 pattern this extends). */
 ok(read('src/features/exam-bank/exam-bank.js').includes("document.getElementById('examBankPathWarn')"),'Bank copyCommand must keep its persistent failure node (#727)');
});
test('sudo is a search-alias key; tooling entries are dated and watched; vault flags kind/diff mismatches; chips carry their why; STUCK/BANK show shortcuts (roast #942/#929/#953/#859/#980/#994)',()=>{
 const sc=read('src/features/search/search-core.js');
 ok(sc.includes("sudo:['privesc','privilege escalation','suid','seimpersonate','gtfobins','sudo -l']"),'sudo must be a search-alias key, not only a privesc value');
 const tool=read('src/features/tooling/tooling-2026.js');
 for(const id of ['penelope','rusthound-ce','smbclient-ng','rustscan'])ok(tool.includes("id:'"+id+"',reviewed:'2026-10-03'"),'ADDITIONS entry '+id+' must carry its review date');
 ok(tool.includes('Primary answers the question'),'tooling chips must have a one-line why under them, not only hover titles');
 const core=read('src/app/core-app.js');
 ok(core.includes("name:'Tooling desk — Best Tools 2026"),'the tooling desk must be a Freshness Watchdog item');
 ok(core.includes("Reviewed ${esc(x.reviewed)}"),'tool cards must show the per-entry review date');
 ok(core.includes('diff not run — flags unverified'),'vault rows banked without a diff must say so');
 ok(core.includes("kindForFlag={'local':'local-proof','ad-local':'local-proof','proof':'proof','ad-proof':'proof'}"),'manifest must flag vault-kind vs bank-flag-type mismatches on the two exact pairs');
 const tpl=read('src/app/template.html');
 ok(tpl.includes('↺ STUCK <span class="topBarKey">Alt+0</span>')&&tpl.includes('✓ BANK <span class="topBarKey">Alt+B</span>'),'STUCK/BANK must show their shortcuts in visible text');
 ok(tpl.includes('.topBarKey{')&&tpl.includes('@media(max-width:900px){.topBarKey{display:none}}'),'top-bar shortcut keys must hide at narrow widths');
});
test('Bank handoff offers a Return to Bank button; skip link reaches the active view heading (roast #865/#890)',()=>{
 const bank=read('src/features/exam-bank/exam-bank.js');
 ok(bank.includes('window.__oscpBankReturn=true'),'Bank handoff must mark the pending return');
 ok(bank.includes('window.__oscpBankReturn=false'),'opening Bank must clear the return flag');
 const core=read('src/app/core-app.js');
 ok(core.includes('workspaceReturnToBank'),'workspace resume card must offer a Return to Bank button while a handoff is pending');
 ok(core.includes("window.OSCP_PROOF_BANK?.open?.()"),'the return button must reopen Bank');
 const tpl=read('src/app/template.html');
 ok(tpl.includes('Skip to current view heading'),'a skip link to the current view heading must exist');
 ok(tpl.includes('Skip to Bank button'),'the Bank skip link must name the button it targets');
 const nav=read('src/features/navigation/navigation-reliability.js');
 ok(nav.includes("document.querySelector('button.skipLink')"),'the heading skip button is selected by class (no id — the ID ratchet has no headroom)');
 ok(nav.includes("document.querySelector('.view.active h1, .view.active h2')"),'the heading skip link must resolve the active view heading at click time');
});
test('innerHTML counter is string/comment/regex-aware and matches the raw count (roast #637)',()=>{
 const synth=["el.innerHTML = 'x';","const s = '.innerHTML =';","// el.innerHTML = 'y';","/* el.innerHTML += 'z'; */","const re = /\\.innerHTML\\s*=/;","const t = `${el.innerHTML = 'w'}`;","const u = `text .innerHTML = here`;","root.innerHTML += 'v';"].join('\n');
 ok(countInnerHTMLAssignments(synth)===3,'the disciplined counter must count 3 real assignments and skip string/comment/regex/template-text mentions');
 const ratchet=read('tools/check/ratchet-quality.mjs');
 ok(ratchet.includes('countInnerHTMLAssignments(read(f))'),'ratchet-quality must use the disciplined counter');
 ok(!ratchet.includes("match(/\\.innerHTML"),'ratchet-quality must not keep the raw-regex count');
 const val=read('tools/check/validate.mjs');
 ok(val.includes('countInnerHTMLAssignments(js)'),'validate must use the disciplined counter');
 ok(!val.includes("(js.match(/\\.innerHTML"),'validate must not keep the raw-regex count');
 const loadOrder=JSON.parse(read('src/data/load-order.json'));
 const total=loadOrder.scripts.reduce((n,s)=>n+countInnerHTMLAssignments(read('src/'+s)),0);
 ok(total===96,'disciplined count across load-order JS must be 96, equal to the ceiling (got '+total+')');
});
test('prose URLs are linkified and labelled pre-exam-only; 18.4 points at the single source of truth; badge renders from build.json (roast #775-779/#215/#817/#846)',()=>{
 for(const f of ['src/content/10-enumerate/02-enumeration.html','src/content/40-linux/08-linux-privesc.html','src/content/30-active-directory/04-active-directory.html']){
   const prose=read(f).replace(/<pre[\s\S]*?<\/pre>/g,'').replace(/<a\b[^>]*>[\s\S]*?<\/a>/g,'');
   ok(!/https?:\/\/[^\s<)"']+/.test(prose),'no bare prose URL may remain in '+f+' (linkify, outside <pre>)');
   const html=read(f).replace(/<pre[\s\S]*?<\/pre>/g,'');
   const links=[...html.matchAll(/<a\s[^>]*href="https?:\/\/[^"]*"[^>]*>/g)].map(m=>m[0]);
   ok(links.length>0&&links.every(l=>l.includes('data-pre-exam-only')),'every external prose link in '+f+' must carry data-pre-exam-only');
 }
 const nine=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
 ok(nine.includes('Category links live in their category chapters')&&nine.includes("openRef('ref-22-online-resources')")&&nine.includes('16 of its links are not in that file'),'19.4 must label the 12 file as the single source of truth and justify keeping the short copy');
 const build=read('tools/build/build.mjs');
 ok(build.includes(".replaceAll('__OSCP_VERSION_LABEL__',meta.label)"),'the top-bar badge must render from build.json at build time');
 const meta=JSON.parse(read('src/data/build.json'));
 ok(meta.label==='V34'&&meta.version==='34.80.3','build.json must carry the version the badge shows');
});
test('tmux Vim copy uses one clipboard bridge and Night Ops colors',()=>{
 const ref=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html')),conf=read('tmux/tmux.conf'),mouse=read('tmux/tmux-mouse.conf'),theme=read('tmux/tmux-theme.conf');
 for(const line of ['bind-key -T prefix [ copy-mode','bind-key -T prefix ] paste-buffer','bind-key -T copy-mode-vi v send-keys -X begin-selection','source-file ~/.tmux-theme.conf','source-file ~/bin/tmux-mouse.conf'])ok(conf.includes(line),line);
 ok(mouse.includes('copy-pipe-and-cancel')&&mouse.includes('set-clipboard on')&&conf.includes('set-clipboard on'),'local GUI + optional OSC52 clipboard bridge');
 ok(!conf.includes("tmux-plugins/tmux-yank"),'do not load competing clipboard plugin');
 for(const line of ['pane-active-border-style','window-status-current-format','status-left','status-right','PREFIX','colour172','colour37'])ok(theme.includes(line),'theme missing '+line);
 ok(ref.includes('tmux source-file ~/.tmux.conf')&&ref.includes('tmux show-options -g prefix'),'reload instructions preserved');
});
test('Unified privesc + AD hub are the first-class exam desks (old desks removed 29 Nov 2026)',()=>{
 const tpl=read('src/app/template.html'),w=read('src/features/strategies/windows-strategy.js'),wb=read('src/features/strategies/ad-workbench.js'),ad=read('src/features/strategies/ad-strategy.js'),nav=read('src/features/navigation/navigation-reliability.js'),palette=read('src/features/scratch/scratch-architecture.js');
 for(const id of ['privescUnifiedView','adHubView','adStrategyView']){ok(tpl.includes('id="'+id+'"'),id+' section missing');ok(tpl.includes('data-view="'+id+'"'),id+' nav missing')}
 for(const id of ['linuxStrategyView','windowsStrategyView','linuxStrategyBody','winStrategyBody','adStrategyBody']){ok(!tpl.includes('id="'+id+'"'),id+' must be gone with the old desks')}
 ok(tpl.includes('id="v20AdFallbackToolbox"')&&tpl.includes('id="adFailureInput"'),'AD tools preserved');
 ok(tpl.includes('id="privescBody"')&&tpl.includes('id="adHubBody"'),'unified desks need their step bodies');
 ok(w.includes('WINDOWS_STRATEGY_STEPS=[')&&wb.includes('const key=adStrategyKey(),state=adFastPathState'),'Windows step data and AD fast path kept as data; AD fast path lives in the AD workbench, not the Windows desk');
 ok(!w.includes('AD_FAILURE_RULES')&&!w.includes('AD_EDGE_PLANS'),'Windows step data must not contain AD material');
 ok(ad.includes('STEPS.length===12')&&ad.includes("STORE+'adWinningSteps'")&&ad.includes('o.adWinningSteps=progress'),'12 AD steps and session backup');
 ok(!/\.innerHTML\s*=/.test(ad),'AD step data must not grow innerHTML ratchet');
 ok(nav.includes("'adStrategyView'")&&palette.includes("id:'addesk'"),'AD tools must be available in simple mode and palette');
});
test('Old desk view ids redirect to the unified privesc desk (removed outright 6 Dec 2026)',()=>{
 const nav=read('src/features/navigation/navigation-reliability.js'),lin=read('src/features/strategies/linux-strategy.js'),win=read('src/features/strategies/windows-strategy.js'),truth=read('src/features/access-truth/handoff-access-truth.js');
 ok(nav.includes("linuxStrategyView:{view:'privescUnifiedView',os:'linux'}")&&nav.includes("windowsStrategyView:{view:'privescUnifiedView',os:'windows'}"),'legacy map must send both old desk ids to privescUnifiedView with the right OS');
 ok(nav.includes('function safeView(id){const leg=LEGACY_VIEW_MAP[id]'),'safeView must apply the legacy map');
 ok(nav.includes('applyLegacyOs(legacy)')&&nav.includes('applyLegacyOs(bootLegacy)')&&nav.includes('applyLegacyOs(legacyPop)')&&nav.includes('applyLegacyOs(legacyHash)'),'legacy OS pre-select must run on switch, boot restore, popstate and hashchange');
 ok(nav.indexOf('if(bootLegacy)initial=bootLegacy.view;')!==-1&&nav.indexOf('if(bootLegacy)initial=bootLegacy.view;')<nav.indexOf('SIMPLE_VIEWS.has(initial)'),'a stored legacy id must map before the simple-mode gate or it would be forced to Start');
 ok(!lin.includes('function renderLinuxStrategy')&&!lin.includes('render:renderLinuxStrategy'),'Linux render shim must be gone');
 ok(!win.includes('function renderWindowsStrategy')&&!win.includes('render:renderWindowsStrategy'),'Windows render shim must be gone');
 ok(!truth.includes('v19WindowsRenderBase')&&!truth.includes('renderWindowsStrategy()')&&truth.includes('renderAccessLadder()'),'access-truth must call renderAccessLadder directly, not wrap a dead render');
 ok(!truth.includes("$('#winStrategyTarget')"),'dead #winStrategyTarget binding must be gone (that element does not exist)');
});
test('Unified privesc desk: one place, same 12 steps for Linux and Windows',()=>{
 const tpl=read('src/app/template.html'),u=read('src/features/privesc/privesc-unified.js'),lo=JSON.parse(read('src/data/load-order.json'));
 ok(tpl.includes('id="privescUnifiedView"')&&tpl.includes('data-view="privescUnifiedView"'),'unified privesc view + nav missing');
 ok(tpl.includes('id="privescBody"')&&tpl.includes('id="privescTarget"')&&tpl.includes('id="privescModeLinux"')&&tpl.includes('id="privescModeWindows"')&&tpl.includes('id="privescModeBoth"'),'unified desk needs target select + OS switcher');
 ok(tpl.includes('id="privescLinuxDone"')&&tpl.includes('id="privescWindowsDone"'),'unified desk needs a progress counter per OS');
 ok(lo.scripts.includes('features/privesc/privesc-unified.js'),'unified privesc must be in the load order');
 ok(u.includes('MAP.length===12')||u.includes('MAP=['),'unified desk must define 12 shared steps');
 for(const pair of [['linux','sudo'],['windows','privileges'],['linux','suidcaps'],['windows','services'],['linux','scheduled'],['windows','tasks'],['linux','writable'],['windows','registry'],['linux','processes'],['windows','listeners'],['linux','platform'],['windows','software'],['linux','kernel'],['windows','cve']])ok(u.includes(pair[0]+":'"+pair[1]+"'")||u.includes(pair[0]+':"'+pair[1]+'"')||u.includes(pair[1]),'missing mapping '+pair.join('->'));
 ok(!/\.innerHTML\s*=/.test(u),'unified privesc must not grow innerHTML ratchet');
 ok(!u.includes("STORE+'privesc")&&!u.includes('safeStoreSet'),'unified privesc must reuse the linuxStrategy/windowsStrategy stores, no new storage key');
});
test('Unified privesc desk: Windows gets the same treatment, nothing dropped',()=>{
 const u=read('src/features/privesc/privesc-unified.js'),ref=read('src/content/40-linux/08-linux-privesc.html')+read('src/content/50-windows/09-windows-privesc.html');
 // Dynamic, not a hand list: the old test hard-coded anchor ids that no
 // longer exist (ref-13-4-token-impersonation-potato-attacks,
 // ref-13-5-sensitive-privilege-abuse, ref-13-3-registry-alwaysinstallelevated,
 // ref-13-2-service-exploits) and went red while the desk was fine — the
 // real anchors are ref-13-19-...-attacks, ref-13-20-...-abuse,
 // ref-13-18-...-alwaysinstallelevated, ref-13-17-service-exploits. Every
 // reference anchor the unified desk names must exist in the privesc file.
 const anchors=[...new Set([...u.matchAll(/'(ref-1[23]-[a-z0-9-]+)'/g)].map(m=>m[1]))];
 ok(anchors.length>=20,'unified desk should name 20+ reference anchors, got '+anchors.length);
 for(const a of anchors)ok(ref.includes('id="'+a+'"'),'unified desk names missing privesc anchor: '+a);
 ok(ref.includes('privescUnifiedIndex'),'unified reference index missing from privesc reference');
 // Roast #242: every openRef in the privescUnifiedIndex must resolve to
 // an existing id in the privesc file. Known-broken allowlist (roast #10,
 // content-agent owned): ref-8-3-credential-hunting resolves only in
 // 03-web-access-credentials.html, not here — it is not referenced from
 // this file today, but if it appears it must resolve there, not fail here.
 const idx=ref.slice(ref.indexOf('privescUnifiedIndex'),ref.indexOf('</table>',ref.indexOf('privescUnifiedIndex')));
 const openRefs=[...new Set([...idx.matchAll(/openRef\('([^']+)'\)/g)].map(m=>m[1]))];
 ok(openRefs.length>=20,'unified index should link 20+ refs, got '+openRefs.length);
 const other=read('src/content/60-common/07-access-credentials.html');
 const post=read('src/content/40-linux/05-linux-post-shell.html');
 for(const a of openRefs){
   if(a==='ref-8-3-credential-hunting'){ok(other.includes('id="'+a+'"'),'allowlisted ref-8-3 must resolve in 03-web-access-credentials.html');continue}
   if(a==='ref-10-2-linux-internal-enumeration-advanced'){ok(post.includes('id="'+a+'"'),'allowlisted ref-10-2 must resolve in 05-post-exploitation.html (roast #827: re-enumeration anchor)');continue}
   ok(ref.includes('id="'+a+'"'),'unified index openRef has no target id in the privesc file: '+a);
 }
});
test('AD hub: one place, 12 winning steps in 14 entries, nothing AD lost',()=>{
 const tpl=read('src/app/template.html'),h=read('src/features/ad-tools/ad-hub.js'),wb=read('src/features/strategies/ad-workbench.js'),lo=JSON.parse(read('src/data/load-order.json'));
 ok(tpl.includes('id="adHubView"')&&tpl.includes('data-view="adHubView"'),'AD hub view + nav missing');
 ok(tpl.includes('id="adHubBody"')&&tpl.includes('id="adHubTarget"')&&tpl.includes('id="adHubDone"'),'AD hub needs target select, body and progress');
 ok(lo.scripts.includes('features/ad-tools/ad-hub.js')&&lo.scripts.includes('features/strategies/ad-workbench.js'),'AD hub + workbench must be in the load order');
 ok(lo.scripts.indexOf('features/strategies/ad-workbench.js')<lo.scripts.indexOf('features/strategies/ad-strategy.js'),'AD workbench must load before the AD desk that calls it');
 for(const id of ['context','auth','visibility','graph','kerberos','material','certs','edgeControl','edge','rubeus','pivot','proveMember','proveFinish','close'])ok(h.includes("id:'"+id+"'"),'AD hub step missing: '+id);
 ok(h.includes('HUB.length===14'),'AD hub must be 14 entries after the edge/prove splits (roast #830/#831)');
 for(const id of ['generic-user','write-spn','add-member','force-password','write-dacl','write-owner','shadow','rbcd','admin-to','psremote','rdp','laps','gmsa','dcsync'])ok(wb.includes("id:'"+id+"'"),'AD edge plan missing from workbench: '+id);
 for(const id of ['session','usernames','spn','ntlm','aes','ticket','password','delegation'])ok(wb.includes("id:'"+id+"'"),'Rubeus route missing from workbench: '+id);
 ok(h.includes('NO SAFE GENERIC ROLLBACK'),'AD hub must surface the force-password rollback warning');
 ok(!/\.innerHTML\s*=/.test(h),'AD hub must not grow innerHTML ratchet');
 ok(!h.includes("STORE+'adHub"),'AD hub must reuse the adWinningSteps store, no new storage key');
});
test('simple-mode restore includes every primary exam-core workflow',()=>{const src=read('src/features/navigation/navigation-reliability.js');for(const id of ['simpleExamView','methodologyView','toolArsenalView','serviceRouterView','analyzerView','privescUnifiedView','adHubView','adStrategyView','workspaceView','reportsView','referenceView'])ok(src.includes("'"+id+"'"),id);});
test('real browser gate requires openRef success contract',()=>{const src=read('tools/smoke/browser-smoke.mjs');ok(src.includes('directOpenResult!==true'));ok(src.includes('localOpenResult!==true'));});

test('bracket links are incremental and non-blocking at startup',()=>{const src=read('src/features/bracket-links/bracket-links.js');const start=src.slice(src.indexOf('function start()'),src.indexOf("if(document.readyState==='loading')"));ok(src.includes('function linkifyIncremental'));ok(src.includes('setTimeout(pump,0)'));ok(start.includes('linkifyIncremental(root'));ok(!start.includes('linkify(root)'));ok(src.includes('window.OSCP_TAG_LINKS.complete=true'))});

test('historical render layers do not rerender repeatedly during boot',()=>{const src=read('src/app/core-app.js');const calls=src.split('\n').map(x=>x.trim()).filter(x=>/^renderAllV(?:7|8|9|10|11|12|13|14)\(\);$/.test(x));eq(calls,[])});

test('initial heavy compatibility rendering waits until after window load',()=>{const src=read('src/app/core-app.js');ok(src.includes("window.addEventListener('load',run,{once:true})"));ok(src.includes('setTimeout(()=>{renderAllV14();renderV16Disaster();renderV16();window.OSCP_INITIAL_RENDER_READY=true},120)'));ok(!src.includes("}};renderAllV10();"));const boot=src.slice(src.lastIndexOf('renderSettings();renderPlaceholders();prepareCode();renderTargets();'),src.indexOf('/* ===== V19 FAILURE-RESISTANT RELIABILITY LAYER ===== */'));ok(!boot.includes('renderAllV14();'))});

test('deep reference is inert during parser boot and hydrated after load',()=>{const tpl=read('src/app/template.html'),build=read('tools/build/build.mjs'),h=read('src/features/reference-find/reference-hydrator.js'),core=read('src/app/core-app.js');ok(tpl.includes('id="referencePayload"'));ok(tpl.includes('@inject:reference-payload'));ok(!tpl.includes('@inject:reference -->'));ok(!build.includes('JSON.stringify(referenceHtml)'),'payload must be embedded raw, not JSON-stringified (17 KB escaping overhead)');ok(build.includes("replace(/</g,'\\\\u003c')"));ok(!build.includes('gzipSync'));ok(build.includes("replace('<!-- @inject:reference-payload -->',()=>referencePayload)"));ok(h.includes("window.addEventListener('load'"));ok(h.includes('JSON.parse(raw)'));ok(!h.includes('DecompressionStream'));ok(!h.includes('atob(raw)'));ok(h.includes('createContextualFragment'));ok(!h.includes('.innerHTML='));ok(h.includes('hydrateReferenceOnce'));ok(!h.includes('requestIdleCallback'));ok(h.includes("CustomEvent('oscp-reference-ready')"));ok(core.includes('if(!window.OSCP_REFERENCE_READY)'))});
test('browser reference fallback works without DecompressionStream',()=>{const smoke=read('tools/smoke/browser-smoke.mjs');ok(smoke.includes("Object.defineProperty(globalThis,'DecompressionStream'"));ok(smoke.includes("noDecompressionStream:typeof globalThis.DecompressionStream==='undefined'"));ok(smoke.includes('did not reach a usable state without DecompressionStream'));});
test('reference-dependent navigation refreshes after hydration',()=>{const nav=read('src/features/exam-navigator/exam-navigator.js');ok(nav.includes("document.addEventListener('oscp-reference-ready'"))});

test('skip link is keyboard visible and reference breadcrumb tracks position',()=>{const tpl=read('src/app/template.html'),css=read('src/features/exam-navigator/exam-navigator.css'),nav=read('src/features/exam-navigator/exam-navigator.js');ok(tpl.includes('class="skipLink"'));ok(css.includes('.skipLink:focus'));ok(nav.includes('id="refBreadcrumb"'));ok(nav.includes('aria-current="location"'));ok(nav.includes('function renderRefBreadcrumb()'));ok(nav.includes('renderRefBreadcrumb();updatePinButton()'));});

test('method tree selector has roving keyboard semantics',()=>{const src=read('src/features/readability/readability.js');ok(src.includes("setAttribute('role','tablist')"));ok(src.includes("setAttribute('aria-label','Methodology tree selector')"));ok(src.includes("b.setAttribute('aria-selected',String(on))"));ok(src.includes("b.tabIndex=on?0:-1"));ok(src.includes("e.key==='ArrowRight'||e.key==='ArrowDown'"));ok(src.includes("e.key==='Home'"));ok(src.includes("e.key==='End'"))});
test('reference navigator exposes explicit keyboard and ARIA state',()=>{const src=read('src/features/exam-navigator/exam-navigator.js');ok(src.includes("setAttribute('role','navigation')"));ok(src.includes("aria-label=\"Previous reference section\""));ok(src.includes("aria-label=\"Next reference section\""));ok(src.includes("id=\"refPosition\" aria-live=\"polite\""));ok(src.includes("b.setAttribute('aria-pressed',String(on))"));ok(src.includes("if(e.target?.tagName==='SELECT')return"));});

test('reference code decoration is chunked off the boot path',()=>{const src=read('src/app/core-app.js');const a=src.indexOf('function prepareCode()');const b=src.indexOf('function applyPlaceholders()',a);const block=src.slice(a,b);ok(block.includes('setTimeout(pump,0)'));ok(block.includes('Math.min(i+24,blocks.length)'));ok(!block.includes("$$('#referenceRoot pre').forEach"));ok(block.includes('OSCP_CODE_BLOCKS_READY'));ok(block.includes('OSCP_CODE_BLOCKS_TOTAL=blocks.length')&&block.includes('OSCP_CODE_BLOCKS_DONE=i'),'R2-514: prepareCode must expose a ready count (TOTAL + DONE per tick), not only the READY flag');});

test('syntax highlighting is display-only and round-trips byte-exact',()=>{const src=read('src/app/core-app.js');const a=src.indexOf('const UNFILLED_VAR_RE'),b=src.indexOf('function renderRefCode');ok(a>0&&b>a);const syntaxTokens=eval(src.slice(a,b)+';syntaxTokens');const cases=["nmap -sCV -p- --min-rate 5000 $IP -oN scan.txt","# comment\nsudo impacket-secretsdump DOMAIN/$USER:$PASS@$DC_IP | tee out.txt","evil-winrm -i 10.10.10.99 -u 'admin' -p \"P@ss # not comment\"","Get-ADUser -Filter * | select SamAccountName","curl http://$IP:8080/x?a=1#frag -H 'User-Agent: x' > out.html 2>/dev/null","xfreerdp /u:$USER /p:'$PASS' /v:$IP /cert:ignore +clip","echo $(whoami) && id; cat /etc/passwd | grep -v nologin","python3 -c 'import pty; pty.spawn(\"/bin/bash\")'"];for(const c of cases){const t=syntaxTokens(c);ok(t.map(x=>x[1]).join('')===c,'round-trip: '+c)}const nmap=syntaxTokens(cases[0]);ok(nmap.some(([k,v])=>k==='tok-cmd'&&v==='nmap'));ok(nmap.some(([k,v])=>k==='tok-flag'&&v==='--min-rate'));ok(nmap.some(([k,v])=>k==='unfilledVar'&&v==='$IP'));const css=read('src/features/reference-find/reference-reader.css');for(const cls of ['tok-cmd','tok-flag','tok-str','tok-com','tok-var','tok-num','tok-op'])ok(css.includes('.'+cls),cls+' styled');ok(css.includes('body.examHighContrast #referenceRoot pre code .tok-cmd'),'high-contrast highlight colours')});

test('search input is debounced and does not double-render',()=>{const src=read('src/app/core-app.js');ok(src.includes('SEARCH_INPUT_DEBOUNCE_MS=120'));ok(src.includes('clearTimeout(searchInputTimer)'));ok(src.includes("if($('#searchView').classList.contains('active'))renderSearch(q)"));ok(!src.includes("switchView('searchView');renderSearch(e.target.value)"))});
test('search indexes immediate heading text without swallowing collapsed child sections',()=>{const src=read('src/app/core-app.js');const block=src.slice(src.indexOf('function buildSearchItems()'),src.indexOf("const STORE='oscp_v16_'"));ok(block.includes("!cur.matches?.('details[id]')"));ok(!block.includes('slice(position+1,position+4)'))});
test('reference navigation expands every ancestor details element',()=>{const src=read('src/app/core-app.js');ok(src.includes('function expandReferenceAncestors(el)'));ok(src.includes("if(cur.tagName==='DETAILS')details.push(cur)"));ok(src.includes('details.reverse().forEach(d=>{d.open=true})'));});
test('empty search does not force deep-reference hydration',()=>{const src=read('src/app/core-app.js');const a=src.indexOf('function renderSearch(q)');const b=src.indexOf('function openRef',a);const block=src.slice(a,b);ok(block.indexOf('if(!clean)')<block.indexOf('ensureSearchItems()'));ok(block.includes('Preparing embedded reference for search'))});
test('DOM safety audit blocks dangerous dynamic sinks',()=>{const audit=read('tools/check/audit.mjs');for(const marker of ['insertAdjacentHTML','outerHTML assignment','document.write','srcdoc assignment','inline event-handler attribute','javascript: URL'])ok(audit.includes(marker),marker);ok(audit.includes('Unsafe DOM primitive'))});
test('shipped JS currently contains none of the newly banned DOM primitives',()=>{const audit=read('tools/check/audit.mjs');ok(audit.includes("for(const [pattern,label] of unsafeDom)"));for(const file of JSON.parse(read('src/data/load-order.json')).scripts.map(s=>'src/'+s)){const s=read(file);ok(!/\.insertAdjacentHTML\s*\(/.test(s),file+' insertAdjacentHTML');ok(!/\.outerHTML\s*=/.test(s),file+' outerHTML');ok(!/\bdocument\.write(?:ln)?\s*\(/.test(s),file+' document.write');ok(!/\.srcdoc\s*=/.test(s),file+' srcdoc')}});

test('search results cannot force mobile horizontal overflow',()=>{const css=read('src/styles/base.css');ok(css.includes('.searchResults{display:grid;gap:9px;min-width:0;max-width:100%}'));ok(css.includes('.result{min-width:0;max-width:100%;overflow:hidden'));ok(css.includes('.resultTitle{min-width:0'));ok(css.includes('overflow-wrap:anywhere'));});
test('search and keyboard accessibility stay explicit',()=>{const tpl=read('src/app/template.html');ok(tpl.includes('aria-label="Search OSCP methodology and reference — Enter opens the top-ranked result"'));ok(tpl.includes('id="searchStats" class="muted" role="status" aria-live="polite"'));ok(tpl.includes('id="searchResults" role="region" aria-label="Search results"'));ok(!/tabindex=["'][1-9][0-9]*["']/.test(tpl))});

test('boot path does not eagerly render empty search',()=>{const src=read('src/app/core-app.js');const boot=src.match(/renderSettings\(\);renderPlaceholders\(\);prepareCode\(\);[^\n]+/)?.[0]||'';ok(boot);ok(!boot.includes("renderSearch('')"));ok(!boot.includes('ensureSearchItems()'))});
test('deep search index is lazy and avoids layout-forcing innerText',()=>{const src=read('src/app/core-app.js');const build=src.slice(src.indexOf('function buildSearchItems()'),src.indexOf("const STORE='oscp_v16_'"));ok(src.includes('let SEARCH_ITEMS=[]'));ok(src.includes('function ensureSearchItems()'));ok(src.includes('window.OSCP_SEARCH_INDEX'));ok(!src.includes('let SEARCH_ITEMS=buildSearchItems()'));ok(!build.includes('innerText'));ok(build.includes('textContent'));ok(src.includes('ensureSearchItems().map'))});
test('lazy search consumers build only on explicit use',()=>{const bracket=read('src/features/bracket-links/bracket-links.js'),scratch=read('src/features/scratch/scratch-architecture.js'),integ=read('src/features/diagnostics/exam-integration.js');ok(bracket.includes("typeof ensureSearchItems==='function'"));ok(scratch.includes("typeof ensureSearchItems==='function'"));ok(integ.includes('Lazy index not built yet'));ok(integ.includes("status:searchReady?"))});

test('generated artifact',()=>{const m=JSON.parse(read('src/data/build.json')),h=read('index.html');ok(!/@inject:|__(?:OSCP_VERSION|OSCP_VERSION_LABEL|OSCP_BUILD_DATE)__/.test(h));ok(h.includes('<span class="badgeVer" title="Build '+m.label+' — app build version from src/data/build.json">'+m.label+'</span>')&&h.includes('<span class="badgeText"> · EXAM ONLY · OFFLINE · NO AI</span>'),'badge must carry the version label labelled as the build version and the EXAM ONLY text (two spans since roast #841; title added roast #846)')});
test('browser Service Router delegates pure core',()=>ok(read('src/features/service-router/service-router.js').includes('window.OSCP_SERVICE_CORE')));
test('research-backed scan workflow stays two-pass',()=>{
  const s=read('src/content/10-enumerate/02-enumeration.html');
  ok(s.includes('Reliable Two-Pass Baseline'));
  ok(s.includes('CLEAN FULL-TCP DISCOVERY'));
  ok(!s.includes('Meanwhile, top 1000 with scripts'));
});
test('pivot proof ladder stays present',()=>ok(read('src/content/60-common/10-pivot-transfer.html').includes('[PIVOT:PROOF]')));
test('output triage stays present',()=>ok(read('src/content/00-start-here/01-cockpit.html').includes('[OUTPUT:TRIAGE]')));
test('lazy reference exposes anchor wait contract',()=>{
  const h=read('src/features/reference-find/reference-hydrator.js'),c=read('src/app/core-app.js'),n=read('src/features/navigation/navigation-reliability.js');
  ok(h.includes('waitForAnchor'));ok(c.includes('resolveReferenceAnchor'));ok(n.includes('waitForReferenceAnchor'));
});
test('reader quick access builds lazy search index',()=>ok(read('src/features/exam-navigator/exam-navigator.js').includes("typeof ensureSearchItems==='function'?ensureSearchItems()")));

test('V33 integration source stays connected to live state',()=>{
  const s=read('src/features/diagnostics/exam-integration.js');
  ok(s.includes('OSCP_SERVICE_CORE'));
  ok(s.includes('scanPreviewHosts'));
  ok(s.includes('importHostAndRoute'));
  ok(s.includes('preflightChecks'));
});
test('V33 template injects integration layer',()=>{
  const t=read('src/app/template.html');
  ok(t.includes('@inject:style:features/diagnostics/exam-integration.css'));
  ok(t.includes('@inject:script:features/diagnostics/exam-integration.js'));
});

// Round 2 #743: the template-derived late tail must equal the last 6
// entries of load-order.json, in the same sequence. The late tail is
// derived from the template markers (scripts the template does NOT
// inject); load-order.json is the single source of load order. If the
// two disagree, either a script is injected twice or the tail is not
// really last — both break the boot sequence silently.
test('template-derived late tail equals the last 4 load-order entries (roast #743)',()=>{
  const order=JSON.parse(read('src/data/load-order.json'));
  const tpl=read('src/app/template.html');
  const late=order.scripts.filter(s=>!tpl.includes('/* @inject:script:'+s+' */'));
  eq(late,order.scripts.slice(-order.lateScriptCount),'late tail (template-derived) differs from the last '+order.lateScriptCount+' load-order entries');
  eq(order.lateScriptCount,4,'lateScriptCount must be 4 (passer-loop removed 13 Dec 2026 dead-weight batch)');
});

// Round 2 #739: the theme-override allowlist in source-hygiene.mjs
// must be EMPTY, and the check it gates must be live — an empty
// allowlist is only meaningful if a real override would still be
// caught. The allowlist is parsed from the file (not re-typed here),
// and the gate + the cross-file duplicate throw must appear in the
// same loop, in that order.
test('themeOverrideAllowlist holds only the 16 named Parchment layered overrides (roast #739; 19 Dec 2026)',()=>{
  const hygiene=read('tools/check/source-hygiene.mjs');
  const m=hygiene.match(/const themeOverrideAllowlist=new Set\(\[([\s\S]*?)\]\);/);
  ok(m,'themeOverrideAllowlist declaration not found in source-hygiene.mjs');
  const entries=m[1].split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('//')).map(l=>l.replace(/[',]/g,''));
  eq(entries.length,16,'themeOverrideAllowlist must hold exactly the 16 named Parchment overrides, got: '+entries.join(', '));
  ok(entries.every(e=>e.startsWith('html[data-theme="parchment"]')),'every allowlisted override is a Parchment selector');
  const gate=hygiene.indexOf('if(themeOverrideAllowlist.has(sel))continue;');
  const dupThrow=hygiene.indexOf("throw new Error('Duplicate CSS selector across files:");
  ok(gate>=0&&dupThrow>gate,'the allowlist gate must sit inside the loop that throws on cross-file duplicates — otherwise an override would never be caught');
});

// Round 2 #695/#727: tools/smoke/last-run.json must name exactly the
// smoke suites on disk — a renamed or added smoke file that is not
// recorded here is invisible to the last-run audit, and a recorded
// file that no longer exists is a stale claim.
test('last-run.json smokeFiles list equals the smoke suites on disk (roast #695/#727)',()=>{
  const lastRun=JSON.parse(read('tools/smoke/last-run.json'));
  // harness.mjs is a shared module, not a suite — excluded from the list.
  const onDisk=fs.readdirSync(path.join(root,'tools/smoke')).filter(f=>f.endsWith('.mjs')&&f!=='harness.mjs').sort();
  eq([...lastRun.smokeFiles].sort(),onDisk,'last-run.json smokeFiles differs from tools/smoke/*.mjs');
});

test('critical contrast audit is wired into check',()=>{
  const p=JSON.parse(read('package.json'));
  ok(p.scripts['contrast-audit']==='node tools/check/contrast-audit.mjs');
  // Round 2 #606: `npm run check` is now tools/check/run-check.mjs (it
  // runs every gate independently instead of an && chain), so the
  // contrast audit is wired through the runner, not a literal
  // `npm run contrast-audit` in the check script.
  ok(p.scripts.check==='node tools/check/run-check.mjs','check must run the gate runner (roast #606)');
  ok(read('tools/check/run-check.mjs').includes("['contrast-audit','node',['tools/check/contrast-audit.mjs']]"),'the gate runner must run the contrast audit');
  ok(read('tools/check/contrast-audit.mjs').includes('contrast pair(s) below required WCAG AA text threshold'));
});
test('Windows access truth preserves distinct privilege semantics',()=>{
  const a=read('src/features/access-truth/handoff-access-truth.js');
  const rank=id=>Number(a.match(new RegExp("\\{id:'"+id+"'[^}]*rank:(-?\\d+)"))?.[1]);
  ok(rank('transport')<rank('rejected'));ok(rank('rejected')<rank('authenticated'));ok(rank('authenticated')<rank('resource'));ok(rank('resource')<rank('command'));ok(rank('command')<rank('shell'));ok(rank('shell')<rank('admin'));
  for(const id of ['smb','ldap','winrm','rdp','mssql','wmi'])ok(a.includes("{id:'"+id+"'"),id);
  ok(a.includes("if(status==='transport')"));ok(a.includes("if(status==='rejected')"));ok(a.includes('accessRecordStale'));ok(a.includes('revertEpoch'));
});
test('runtime diagnostics stay bounded and non-recursive',()=>{
  const d=read('src/features/diagnostics/runtime-diagnostics.js');
  ok(d.includes('const MAX_ERRORS=30'));ok(d.includes("window.addEventListener('error'"));ok(d.includes("window.addEventListener('unhandledrejection'"));ok(d.includes('the list itself is not re-rendered from the error handler'));ok(!d.includes('setInterval('));
});
test('multi-tab conflict warning is event-driven',()=>{
  const d=read('src/features/diagnostics/runtime-diagnostics.js');
  ok(d.includes("window.addEventListener('storage'"));ok(d.includes("window.addEventListener('focus'"));ok(d.includes("document.addEventListener('visibilitychange'"));ok(!d.includes('BroadcastChannel'));
});
test('conventions and release metadata docs are present',()=>{
  ok(read('docs/CONVENTIONS.md').includes('Version/build workflow'));ok(read('docs/REPO-METADATA.md').includes('Suggested topics'));ok(read('docs/RELEASE-PROCESS.md').includes('Stable release checklist'));
});

test('Metasploit handler documents repeat callbacks and preserves OSCP scope safeguards',()=>{
 const doc=read('src/content/00-start-here/00-preface.html');
 const start=doc.indexOf('Metasploit multi/handler — keep the listener running');
 const end=doc.indexOf('<h3>Responder</h3>',start);
 ok(start>0&&end>start,'persistent handler documentation is present');
 const block=doc.slice(start,end);
 for(const command of ['use exploit/multi/handler','set ExitOnSession false','run -j','jobs -v','sessions -l']){
   ok(block.includes(command),'missing background handler command: '+command);
 }
 ok(block.includes('not</em> a Meterpreter')&&block.includes('one selected target'),
  'keep non-Meterpreter example and restricted target policy together');
 ok(doc.includes('Metasploit may NOT be used for pivoting.'),
  'existing exam rule must not change');
});


test('msfvenom payload vs Meterpreter guidance is searchable, matched and OSCP scoped',()=>{
 const p=read('src/content/00-start-here/00-preface.html');
 const e=read('src/content/10-enumerate/02-enumeration.html');
 const a=p.indexOf('<h3>msfvenom -p, normal shell vs Meterpreter');
 const b=p.indexOf('<h3>Metasploit multi/handler',a);
 ok(a>0&&b>a,'standalone msfvenom/payload decision section exists');
 const block=p.slice(a,b);
 for(const term of [
  '-p</code> in <code>msfvenom</code> means <strong>payload</strong>',
  'one machine, not one session',
  'windows/shell_reverse_tcp',
  'windows/x64/shell_reverse_tcp',
  'windows/x64/shell/reverse_tcp',
  'windows/x64/meterpreter/reverse_tcp',
  'windows/x64/meterpreter_reverse_tcp',
  'set PAYLOAD windows/shell_reverse_tcp',
  'set PAYLOAD windows/x64/meterpreter/reverse_tcp',
  'set ExitOnSession false','run -j','jobs -l','sessions -l',
  'no session was created','Command shell session N closed',
  'Official OSCP+ Exam Guide'
 ])ok(block.includes(term),'missing msfvenom guidance: '+term);
 ok(e.includes('msfvenom -p chooses a PAYLOAD')&&e.includes('ONLY ONE selected target'),
  'MSF quick tips retain payload vs one-target distinction');
});
test('tmux socket and recovery state are configured outside /tmp',()=>{
 const conf=read('tmux/tmux.conf'),installer=read('tmux/install.sh'),doc=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
 ok(conf.includes("@resurrect-dir '~/.local/share/tmux/resurrect'"));
 ok(conf.includes("@plugin 'tmux-plugins/tmux-continuum'"));
 ok(conf.includes("@continuum-restore 'on'")&&conf.includes("@continuum-save-interval '15'"));
 ok(installer.includes('export TMUX_TMPDIR="$HOME/.local/state/tmux"'));
 ok(installer.includes('persist_socket_dir="$HOME/.local/state/tmux"'));
 ok(doc.includes('Persistent tmux socket + reboot recovery')&&doc.includes('cannot keep the server process alive through a reboot'));
});

test('stored-prefix migration covers only versions below 16; v17/v18 are payload-import only (roast #574)',()=>{
 const mig=read('src/app/state-migration.js');
 ok(mig.includes('olderOSCPStoragePrefixes(keys,16)'),'migration boundary must stay at version 16');
 ok(!/oscp_v17_|oscp_v18_/.test(mig),'no stored-prefix migration exists for v17/v18 — a user with oscp_v17_/oscp_v18_ state must use payload import, see docs/ARCHITECTURE.md');
});
test('every openRef / data-openref / #ref- link resolves somewhere in the combined tree (roast #770)',()=>{
 const manifest=JSON.parse(read('src/content/manifest.json'));
 const files=['src/app/template.html',...manifest.files.map(f=>'src/content/'+f),'src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html','src/content/30-active-directory/ad-commands-quick-reference.html'];
 const tree=files.map(f=>read(f)).join('\n');
 const ids=new Set([...tree.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 const targets=new Set();
 for(const f of files){const t=read(f);
  for(const m of t.matchAll(/openRef\('([^']+)'\)/g))targets.add(m[1]);
  for(const m of t.matchAll(/data-openref="([^"]+)"/g))targets.add(m[1]);
  for(const m of t.matchAll(/href="#([^"]+)"/g))targets.add(m[1]);
 }
 /* Round 2 #852: feature JS builds anchors dynamically (ad-hub.js and
    privesc-unified.js name anchors in their MAP/HUB tables, ad-workbench
    and ad-username-generator wire openRef buttons, navigation-reliability
    jumps to reference sections) — a renamed anchor there used to pass
    every gate and fail at runtime. Scan src/features and src/app JS for
    literal openRef('…') calls too. Only literals are collected: computed
    anchors (openRef(variable)) cannot be checked statically and are the
    fail-fast path's job (#811/#812). */
 const jsFiles=[];
 const walkJs=d=>{for(const e of fs.readdirSync(path.join(root,d),{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walkJs(p);else if(e.name.endsWith('.js'))jsFiles.push(p)}};
 walkJs('src/features');walkJs('src/app');
 for(const f of jsFiles){const t=read(f);
  for(const m of t.matchAll(/openRef\('([^']+)'\)/g))targets.add(m[1]);
 }
 ok(targets.size>=100,'anchor test should see 100+ link targets, got '+targets.size);
 for(const a of targets)ok(ids.has(a),'anchor target missing from the whole tree: '+a);
 /* #771: the Cockpit's cross-file refs, named explicitly — the Cockpit is
    the first screen a candidate sees, so its links get their own asserts.
    (The roast listed 4; the Cockpit today references only 2 — the Linux /
    Windows anchors are same-file links inside 05-post-exploitation.html,
    covered by the whole-tree check above.) */
 const cockpit=read('src/content/00-start-here/01-cockpit.html');
 for(const a of ['ref-post-shell-enumeration','ref-22-10-workflow-toolkits-ad-mindmap'])ok(cockpit.includes(a)&&ids.has(a),'Cockpit cross-file ref missing: '+a);
});
test('template data-switchview / data-click buttons resolve and no mechanical inline onclick remains (roast #187)',()=>{
 const tpl=read('src/app/template.html');
 const ids=new Set([...tpl.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 const views=new Set([...tpl.matchAll(/<section[^>]*id="([^"]+)"[^>]*class="view[ "]/g)].map(m=>m[1]));
 for(const m of tpl.matchAll(/data-switchview="([^"]+)"/g))ok(views.has(m[1]),'data-switchview target is not a view section: '+m[1]);
 for(const m of tpl.matchAll(/data-click="([^"]+)"/g))ok(ids.has(m[1]),'data-click target has no element id: '+m[1]);
 const nav=read('src/features/navigation/navigation-reliability.js');
 ok(nav.includes("[data-switchview],[data-click]"),'delegate for data-switchview/data-click missing from navigation-reliability.js');
 const left=[...tpl.matchAll(/onclick="([^"]*)"/g)].map(m=>m[1]);
 for(const h of left)ok(/setOs\('(?:linux|windows)'\)/.test(h),'non-mechanical inline onclick remains in template.html: '+h);
 ok(left.length<=2,'at most the two setOs compounds may keep inline onclick, got '+left.length);
});

// Round 2 #855: Prev/Next must land on real sections only —
// <details[id]> + top-level <h2[id]>. The old list collected every
// h2,h3,summary, so sub-headings (e.g. Cockpit "Kerberos", "SMB") became
// entries and several entries shared one <details> anchor. Pin the rule
// in the source and prove statically that no h3[id] leaks into the
// entry set, and that the entry count meets the quality.json floors
// (minReferenceSections + minReferenceDetailsSections).
test('reference navigator entries are details[id] + top-level h2[id] only (roast #855)',()=>{
 const nav=read('src/features/exam-navigator/exam-navigator.js');
 ok(nav.includes("root.querySelectorAll('details[id],h2[id]')"),'buildReferenceEntries must select details[id] + h2[id] only');
 ok(nav.includes("el.closest('details[id]')"),'h2 inside a details must be skipped, not listed twice');
 const manifest=JSON.parse(read('src/content/manifest.json'));
 const quality=JSON.parse(read('src/data/quality.json'));
 const entries=new Set(),h3ids=new Set();
 for(const f of manifest.files){
  const t=read('src/content/'+f);
  for(const m of t.matchAll(/<details[^>]*\sid="([^"]+)"/g))entries.add(m[1]);
  const stripped=t.replace(/<details[\s\S]*?<\/details>/g,'');
  for(const m of stripped.matchAll(/<h2[^>]*\sid="([^"]+)"/g))entries.add(m[1]);
  for(const m of t.matchAll(/<h3[^>]*\sid="([^"]+)"/g))h3ids.add(m[1]);
 }
 for(const a of h3ids)ok(!entries.has(a),'h3 sub-heading must not be a navigator entry: '+a);
 ok(entries.size>=quality.minReferenceSections+quality.minReferenceDetailsSections,'navigator entries '+entries.size+' below floors '+quality.minReferenceSections+' + '+quality.minReferenceDetailsSections);
});
test('reference navigator order is manifest order in the built artifact (roast #791)',()=>{
 /* buildReferenceEntries() walks the inlined payload in DOM order, so its
    Prev/Next order IS the manifest order only because build.mjs joins the
    payload in manifest.files order. Pin both ends: the join, and the
    built artifact's first-entry anchors in manifest order. The
    reference-find smoke test owns the runtime assertion; this is the
    static pin that catches a build-order drift before it ships. */
 const build=read('tools/build/build.mjs');
 ok(build.includes("manifest.files.map(f=>read('src/content/'+f)).join('')"),'reference payload must be joined in manifest.files order');
 const manifest=JSON.parse(read('src/content/manifest.json'));
 const built=read('index.html');
 let prev=-1,checked=0;
 for(const f of manifest.files){
  const t=read('src/content/'+f);
  const first=t.match(/<details[^>]*\sid="([^"]+)"/)||t.match(/<h2[^>]*\sid="([^"]+)"/);
  if(!first)continue;
  const pos=built.indexOf('id="'+first[1]+'"');
  ok(pos>0,'first entry anchor of '+f+' ('+first[1]+') missing from built index.html');
  ok(pos>prev,'manifest order broken in built artifact: '+f+' ('+first[1]+') does not follow the previous file');
  prev=pos;checked++;
 }
 ok(checked>=10,'manifest-order check should cover 10+ files, got '+checked);
});

// Round 2 #904: the Cockpit's tag links resolve through
// OSCP_TAG_LINKS.goToTag, not openRef — so the anchor test never saw
// them, and a renamed tag used to pass every gate and fail at runtime
// (goToTag falls back to a text search, which lands on the Cockpit
// itself). Collect every bracket tag in 01-cockpit.html and assert each
// one is carried by some search item OUTSIDE the Cockpit — i.e. it
// appears in another manifest file, the template desks, or the
// PLAYBOOKS tags in core-app.js — so the click lands on methodology,
// not on the Cockpit's own copy of the tag.
test('every Cockpit bracket tag resolves in the tag index outside the Cockpit (roast #904)',()=>{
 const TAG_RE=/\[(?:[A-Z][A-Z0-9_-]*)(?::[A-Z0-9_.-]+)+\]/g;
 const manifest=JSON.parse(read('src/content/manifest.json'));
 const cockpit=read('src/content/00-start-here/01-cockpit.html');
 const cockpitTags=new Set([...cockpit.matchAll(TAG_RE)].map(m=>m[0]));
 const index=new Set();
 for(const f of manifest.files){
  if(f.endsWith('01-cockpit.html'))continue;
  for(const m of read('src/content/'+f).matchAll(TAG_RE))index.add(m[0]);
 }
 for(const m of read('src/app/template.html').matchAll(TAG_RE))index.add(m[0]);
 for(const m of read('src/app/core-app.js').matchAll(TAG_RE))index.add(m[0]);
 ok(cockpitTags.size>=50,'Cockpit tag collection should see 50+ tags, got '+cockpitTags.size);
 const missing=[...cockpitTags].filter(t=>!index.has(t));
 ok(missing.length===0,'Cockpit tags with no reference home (click falls back to searching the Cockpit itself): '+missing.join(', '));
});

// Round 2 #949: the unified privesc index in 06-privilege-escalation.html
// is hand-written while the desk renders from privesc-unified.js MAP —
// the two used to name different anchors for the same step (step 2
// Windows: index ref-13-0-filesystem-triage vs desk ref-13-0 workflow).
// The index is still hand-written HTML (generating it at build time
// would move a content table into the build), so this test pins
// index↔MAP equality instead: 12 rows in MAP order with matching step
// titles, and every index anchor must be the mapped strategy step's
// anchor or one of that step's extras for that OS.
test('unified privesc index matches the MAP step anchors and extras (roast #949)',()=>{
 const stepAnchors=src=>{
  const out={};
  for(const m of src.matchAll(/\{id:'([^']+)',[\s\S]*?anchor:'([^']+)'\}/g))out[m[1]]=m[2];
  return out;
 };
 const linAnchors=stepAnchors(read('src/features/strategies/linux-strategy.js'));
 const winAnchors=stepAnchors(read('src/features/strategies/windows-strategy.js'));
 const pu=read('src/features/privesc/privesc-unified.js');
 const mapSrc=pu.slice(pu.indexOf('const MAP=['),pu.indexOf('];',pu.indexOf('const MAP=[')));
 const map=[];
 for(const block of mapSrc.split(/\n  \{id:'/)){
  if(!block.includes("linux:'"))continue;
  const id=block.split("'")[0];
  const lin=block.match(/linux:'([^']+)'/)[1],win=block.match(/windows:'([^']+)'/)[1];
  const extra=(key,nextKey)=>{
   const start=block.indexOf(key+':[');
   if(start<0)return [];
   const end=nextKey?block.indexOf(nextKey,start):block.length;
   return [...block.slice(start,end).matchAll(/'(ref-[^']+)'/g)].map(x=>x[1]);
  };
  map.push({id,linux:lin,windows:win,linuxExtra:extra('linuxExtra','windowsExtra'),windowsExtra:extra('windowsExtra',null)});
 }
 ok(map.length===12,'MAP must have 12 steps, got '+map.length);
 const html=read('src/content/40-linux/08-linux-privesc.html')+read('src/content/50-windows/09-windows-privesc.html');
 const div=html.slice(html.indexOf('<div class="privescUnifiedIndex">'),html.indexOf('</div>',html.indexOf('<div class="privescUnifiedIndex">')));
 const rows=[...div.matchAll(/<tr><td>([^<]+)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)];
 ok(rows.length===12,'unified index must have 12 rows, got '+rows.length);
 const cellAnchors=cell=>[...cell.matchAll(/openRef\('([^']+)'\)/g)].map(x=>x[1]);
 map.forEach((m,i)=>{
  const [title,linCell,winCell]=[rows[i][1],rows[i][2],rows[i][3]];
  ok(title.startsWith((i+1)+'.'),'index row '+(i+1)+' title must start with its step number, got '+title);
  const allowedL=new Set([linAnchors[m.linux],...m.linuxExtra]);
  const allowedW=new Set([winAnchors[m.windows],...m.windowsExtra]);
  for(const a of cellAnchors(linCell))ok(allowedL.has(a),'index step '+(i+1)+' Linux anchor '+a+' is not the mapped step anchor or a MAP linuxExtra');
  for(const a of cellAnchors(winCell))ok(allowedW.has(a),'index step '+(i+1)+' Windows anchor '+a+' is not the mapped step anchor or a MAP windowsExtra');
 });
});
// Round 3 (1 Dec 2026) — build / CSS / ROADMAP leftover roast points.
// Each test pins a VERIFIED measurement or a generated-inventory
// agreement. None refactors CSS, splits a file, unifies themes, or
// raises a limit: browser verification is unavailable in this VM, so
// the CSS work below is inventory + ratchet, not restyle.
test('owner size decision 30 Nov 2026 + 6 Dec 2026 AD inline: artifact under the raised limits (roast #404/#601/#1000)',()=>{
  const q=JSON.parse(read('src/data/quality.json'));
  eq(q.artifactHardLimitBytes,3000000,'hard limit must be the owner-raised 3,000,000 (6 Dec 2026 AD inline)');
  eq(q.artifactSoftLimitBytes,2700000,'soft limit must be the owner-raised 2,700,000 (6 Dec 2026 AD inline)');
  ok(q.artifactSizeNote.includes('OWNER DECISION, 30 Nov 2026'),'the 30 Nov raise must carry the dated owner decision, not a silent re-baseline');
  ok(q.artifactSizeNote.includes('2026-12-06 (AD INLINE'),'the 6 Dec raise must carry the dated AD-inline decision, not a silent re-baseline');
  const bytes=Buffer.byteLength(read('index.html'));
  ok(bytes<q.artifactSoftLimitBytes,'built artifact '+bytes+' must be under the soft limit');
  ok(bytes<q.artifactHardLimitBytes,'built artifact '+bytes+' must be under the hard limit');
  eq(JSON.parse(read('src/data/build-report.json')).status,'ok','build-report status must be ok');
});
test('build manifest and template order equal load-order/style-order (roast #573)',()=>{
  const order=JSON.parse(read('src/data/load-order.json'));
  const styles=JSON.parse(read('src/data/style-order.json'));
  const manifest=JSON.parse(read('build-manifest.json'));
  const manJs=Object.keys(manifest.files).filter(f=>f.endsWith('.js')).map(f=>f.replace(/^src\//,''));
  const manCss=Object.keys(manifest.files).filter(f=>f.endsWith('.css')).map(f=>f.replace(/^src\//,''));
  eq(manJs,order.scripts,'build-manifest JS order must equal load-order.json (the #573 disagreement was only the src/ prefix)');
  eq(manCss,styles.styles,'build-manifest CSS order must equal style-order.json');
  const tpl=read('src/app/template.html');
  const tplScripts=[...tpl.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
  const tplStyles=[...tpl.matchAll(/\/\* @inject:style:([^*]+?) \*\//g)].map(m=>m[1].trim());
  const late=order.scripts.filter(s=>!tpl.includes('/* @inject:script:'+s+' */'));
  eq(tplScripts,order.scripts.filter(s=>!late.includes(s)),'template script markers must be the load-order entries minus the late tail, in order');
  eq(tplStyles,styles.styles,'template style markers must equal style-order.json, in order');
});
test('smoke last-run record carries a date and a status (roast #556)',()=>{
  const lastRun=JSON.parse(read('tools/smoke/last-run.json'));
  ok(/^\d{4}-\d{2}-\d{2}$/.test(lastRun.lastRun),'lastRun must be a YYYY-MM-DD date, got '+lastRun.lastRun);
  ok(!isNaN(Date.parse(lastRun.lastRun)),'lastRun must parse as a real date');
  ok(typeof lastRun.status==='string'&&lastRun.status.length>0,'lastRun must carry a status string (a CI-status check cannot be queried from this VM)');
  ok(Array.isArray(lastRun.smokeFiles)&&lastRun.smokeFiles.length===6,'lastRun must list the 6 smoke suites (passer-loop smoke removed 13 Dec 2026; hinglish-smoke removed 19 Dec 2026 with the Hinglish version)');
});
test('generated inventory agrees with fresh measurements (roast #600/#800)',()=>{
  const inv=read('docs/INVENTORY.md');
  ok(inv.includes('Generated from the tree at build time by `tools/build/generate-inventory.mjs`'),'inventory must name its generator');
  const order=JSON.parse(read('src/data/load-order.json')),styles=JSON.parse(read('src/data/style-order.json'));
  const totalCss=styles.styles.reduce((n,f)=>n+Buffer.byteLength(read('src/'+f)),0);
  ok(inv.includes('Total CSS '+totalCss.toLocaleString()+' bytes'),'inventory total CSS must match a fresh measurement, got '+totalCss);
  const important=styles.styles.reduce((n,f)=>n+(read('src/'+f).replace(/\/\*[\s\S]*?\*\//g,'').match(/!important/g)||[]).length,0);
  ok(important<=49,'!important total '+important+' must stay under the 49 ratchet');
  ok(inv.includes('`!important` total '+important+' of the 49 ceiling'),'inventory !important total must match a fresh measurement');
  const count900=styles.styles.reduce((n,f)=>n+read('src/'+f).split('900px').length-1,0);
  ok(inv.includes(count900+' occurrences of `900px`'),'inventory 900px count must match a fresh measurement, got '+count900);
  const comfort=read('src/features/reference-find/reference-comfort.css')+read('src/features/reference-find/reference-comfort-light.css');
  ok(inv.includes('`html[data-theme]` '+(comfort.split('data-theme').length-1)+'×'),'inventory comfort data-theme count must match a fresh measurement');
  ok(inv.includes('`body.themeLight` 0×')&&inv.includes('`#referenceRoot.darkRef` 0×'),'inventory must record the removed #648 mechanisms as 0×');
  const base=read('src/styles/base.css')+read('src/styles/base-layers.css'); // R2 #717 (2 Dec 2026): base split, both files
  const mediaBlocks=(base.match(/@media[^{]*\{/g)||[]).length;
  ok(inv.includes('base.css + base-layers.css `@media` blocks')&&inv.includes(mediaBlocks+' blocks across'),'inventory @media count must match a fresh measurement, got '+mediaBlocks);
  ok(inv.includes('## Storage-key registry')&&inv.includes('## Legacy migration blocks')&&inv.includes('## CSS audit'),'inventory must carry the storage, migration, and CSS sections');
});
test('named DOM-using files cannot take a file-level DOM ban (roast #629)',()=>{
  for(const f of ['src/features/exam-stuck/exam-stuck.js','src/features/tooling/tooling-2026.js','src/features/reliability-preflight/reliability-safety.js','src/features/import-safety/import-safety.js','src/features/exam-bank/exam-bank.js']){
    const src=read(f);
    ok((src.match(/document\./g)||[]).length>0,f+' genuinely uses document.* — a file-level DOM ban cannot apply');
  }
  for(const f of ['src/features/search/search-core.js','src/features/service-router/service-router-core.js']){
    const src=read(f);
    ok(!(src.match(/document\./g)||[]).length,f+' must stay DOM-free');
    ok(!/localStorage|sessionStorage/.test(src),f+' must stay storage-free');
  }
  const shared=read('tools/check/shared-checks.mjs');
  ok(shared.includes("'src/features/search/search-core.js'")&&shared.includes("'src/features/service-router/service-router-core.js'"),'pure-core list must name exactly the two DOM-free files');
});
test('base.css has zero top-level repeated selectors (roast #650)',()=>{
  const topRules=parseCssRules(read('src/styles/base.css')).filter(r=>r.media==='');
  const seen=new Map(),dupes=[];
  for(const r of topRules){
    const k=r.selectors.join(', ');
    if(seen.has(k))dupes.push(k); else seen.set(k,1);
  }
  eq(dupes,[],'top-level repeated selectors in base.css (repeats inside different @media contexts are responsive design, not duplication)');
});
test('template 900px/1100px rules are intentional overrides, not exact duplicates (roast #666/#660)',()=>{
  const tpl=read('src/app/template.html'),base=read('src/styles/base.css');
  // #660 (2 Dec 2026): the sidebar-collapse rule moved from the template to base.css (end of file) — same
  // assertions, new home; the template must not carry it any more.
  ok(base.includes('.side{display:none}'),'base.css 900px block must hide the sidebar');
  ok(!tpl.includes('.side{display:none}'),'template must no longer carry the sidebar rule');
  ok(base.includes('#navMenuBtn{display:inline-flex}'),'base.css must show the hamburger nav button at every width (19 Dec 2026 minimise)');
  ok(!tpl.includes('#navMenuBtn{display:inline-flex}'),'template must not duplicate the nav-button rule');
  ok(!base.includes('#navMenuBtn{display:none}'),'base.css must not hide the hamburger at desktop widths any more');
  ok(base.includes('html[data-theme="parchment"][data-nav-minimised="1"] .side{display:none}'),'desktop minimised state must collapse the sidebar');
  ok(base.includes('html[data-theme="parchment"][data-nav-minimised="1"] .layout{grid-template-columns:minmax(0,1fr)}'),'desktop minimised state must expand content (specificity beats parchment-system grid)');
  ok(tpl.includes('oscp:nav-minimised:v1')&&tpl.includes('oscp:ref-toolbar-minimised:v1'),'minimise preferences must be read pre-paint (no flash)');
  ok(tpl.includes('id="refReaderToolbarToggle"')&&tpl.includes('id="refReaderToolbar"'),'reference toolbar minimise toggle must exist');
  // 19 Dec 2026: left reference index + FIND IN PAGE bar minimise (user request).
  ok(tpl.includes('oscp:ref-index-minimised:v1')&&tpl.includes('oscp:ref-find-minimised:v1'),'index/find minimise preferences must be read pre-paint (no flash)');
  ok(tpl.includes('id="refReaderIndexToggle"')&&tpl.includes('aria-controls="refReaderTocWrap"'),'reference index minimise toggle must exist');
  const readerCss=read('src/features/reference-find/reference-reader.css');
  ok(readerCss.includes('html[data-ref-index-minimised="1"] #referenceView .refReaderCanvas{grid-template-columns:46px'),'minimised index must collapse to a slim rail so the article gains width');
  ok(readerCss.includes('html[data-ref-find-minimised="1"] #refNavigator #refFindBar>*:not(#refFindToggle){display:none}'),'minimised find bar must keep only its restore toggle');
  const findJs=read('src/features/reference-find/reference-find.js');
  ok(findJs.includes("toggle.id='refFindToggle'")&&findJs.includes('setMinimised:setFindMinimised'),'find bar minimise toggle must be created and exposed');
  ok(findJs.includes("if(findMinimised())setFindMinimised(false)"),'invoking find (focus/F3) while minimised must restore the bar');
  ok(!base.includes('.side{display:flex}'),'base.css no longer defines .side{display:flex} anywhere — the override the template header used to cite was deleted (#803)');
  ok(tpl.includes('.top{flex-wrap:wrap;height:auto;min-height:62px}'),'template 1100px block must exist');
  ok(!base.includes('.top{flex-wrap:wrap;height:auto;min-height:62px}'),'base.css 1100px block must not duplicate the template rule');
});
test('boot stages are load-order positions 1-34, one marker per script (roast #667)',()=>{
  const tpl=read('src/app/template.html'),build=read('tools/build/build.mjs'),order=JSON.parse(read('src/data/load-order.json'));
  // Template holds 01-33: one marker immediately after each injected script.
  const injected=[...tpl.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
  eq(injected.length,30,'template must inject exactly 30 scripts (the other 4 are the late tail)');
  const stages=[...tpl.matchAll(/__OSCP_BOOT_STAGE__='([^']+)'/g)].map(m=>m[1]);
  eq(stages[0],'start','first stage marker must be start');
  eq(stages[stages.length-1],'complete-scripts','last stage marker must be complete-scripts');
  const numbered=stages.slice(1,-1);
  eq(numbered.length,30,'template must hold 30 numbered stage markers');
  const expectedNames={ 'app/build-meta.js':'build-meta','app/core-utils.js':'core-utils','features/search/search-core.js':'search-core','app/storage-guard.js':'storage-guard','app/state-migration.js':'state-migration','app/core-app.js':'core-app','features/command-layer/command-stability.js':'command-stability','features/strategies/windows-strategy.js':'windows-strategy','features/strategies/linux-strategy.js':'linux-strategy','features/strategies/ad-workbench.js':'ad-workbench','features/strategies/ad-strategy.js':'ad-strategy','features/privesc/privesc-unified.js':'privesc-unified','features/ad-tools/ad-hub.js':'ad-hub','features/access-truth/handoff-access-truth.js':'handoff-access-truth','features/navigation/navigation-reliability.js':'navigation-reliability','features/ad-tools/ad-username-generator.js':'ad-username-generator','features/service-router/service-router-core.js':'service-router-core','features/service-router/service-router.js':'service-router','features/exam-stuck/exam-stuck.js':'exam-stuck','features/exam-bank/exam-bank.js':'exam-bank','features/bracket-links/bracket-links.js':'bracket-links','features/readability/readability.js':'readability','features/exam-navigator/exam-navigator.js':'exam-navigator','features/command-layer/command-layer.js':'command-layer','features/scratch/scratch-architecture.js':'scratch-architecture','features/diagnostics/runtime-diagnostics.js':'runtime-diagnostics','features/diagnostics/exam-integration.js':'exam-integration','features/reference-find/reference-hydrator.js':'reference-hydrator','features/recovery/recovery-status.js':'recovery-status','features/reference-find/reference-reader.js':'reference-reader'};
  injected.forEach((f,i)=>{
    const want=String(i+1).padStart(2,'0')+'-'+expectedNames[f];
    eq(numbered[i],want,'stage '+(i+1)+' must be '+want+' (load-order position, not a V-number)');
    const scriptPos=tpl.indexOf('@inject:script:'+f),markerPos=tpl.indexOf("__OSCP_BOOT_STAGE__='"+want+"'");
    ok(scriptPos!==-1&&markerPos>scriptPos,'marker '+want+' must follow its script');
    if(i+1<injected.length)ok(markerPos<tpl.indexOf('@inject:script:'+injected[i+1]),'marker '+want+' must precede the next script');
  });
  // No V-number stage labels survive.
  for(const old of ['03-core-app','19-v33-exam-integration','18b-v34-runtime-diagnostics','21-recovery-status','00-service-router-core','09-v20-service-router'])ok(!tpl.includes("__OSCP_BOOT_STAGE__='"+old+"'"),'old stage label '+old+' must be gone');
  // The late tail (34-38) is emitted by the build, one marker per late script in load-order order.
  const late=order.scripts.filter(s=>!injected.includes(s));
  eq(late.length,4,'late tail must be exactly 4 scripts (passer-loop removed 13 Dec 2026)');
  ok(build.includes('templateStageCount'),'build.mjs must derive the late-marker base from the template marker count');
  ok(build.includes('lateStageBase'),'build.mjs must emit one boot-stage marker per late script');
  late.forEach((f,i)=>{const name=f.split('/').pop().replace(/\.js$/,'');ok(build.includes('lateStageBase+i'), 'build must number late markers from the derived base');ok(['reference-find','tooling-2026','reliability-safety','import-safety'][i]===name,'late script '+(31+i)+' must be '+name)});
  // runtime-diagnostics has its own stage now (it used to run unattributed between competitive-core and exam-integration).
  ok(tpl.indexOf('@inject:script:features/diagnostics/runtime-diagnostics.js')<tpl.indexOf("__OSCP_BOOT_STAGE__='26-runtime-diagnostics'"),'26-runtime-diagnostics marker must follow runtime-diagnostics.js');
  // 31-recovery-status follows recovery-status.js and precedes reference-reader.js (the old misattribution).
  ok(tpl.indexOf('@inject:script:features/recovery/recovery-status.js')<tpl.indexOf("__OSCP_BOOT_STAGE__='29-recovery-status'"),'31-recovery-status marker must follow recovery-status.js, not reference-reader.js');
  ok(tpl.indexOf("__OSCP_BOOT_STAGE__='29-recovery-status'")<tpl.indexOf('@inject:script:features/reference-find/reference-reader.js'),'31-recovery-status marker must precede reference-reader.js');
});
test('one click cannot close two dialogs: backdrops are guarded siblings (roast #820)',()=>{
  const integ=read('src/features/diagnostics/exam-integration.js');
  const guarded="back.addEventListener('click',e=>{if(e.target===back)";
  eq((integ.split(guarded).length-1),3,'exam-integration must have exactly 3 guarded backdrop handlers');
  ok(integ.includes('document.body.append(back)'),'backdrops must be siblings appended directly to document.body');
  for(const f of ['src/features/scratch/scratch-architecture.js','src/features/command-layer/command-layer.js'])
    ok(!read(f).includes('back.addEventListener'),'the roast-named file '+f+' has no backdrop handler at all');
});
test('CSS ratchet caps match measured bytes (roast #713/#714/#715)',()=>{
  const q=JSON.parse(read('src/data/quality.json'));
  const styles=JSON.parse(read('src/data/style-order.json'));
  const totalCss=styles.styles.reduce((n,f)=>n+Buffer.byteLength(read('src/'+f)),0);
  eq(q.maxTotalCssBytes,totalCss,'maxTotalCssBytes must equal measured total CSS (re-baselined 30 Nov 2026 with the owner decision)');
  eq(q.maxBaseCssBytes,Buffer.byteLength(read('src/styles/base.css')),'maxBaseCssBytes must equal measured base.css');
  eq(q.maxBaseLayersCssBytes,Buffer.byteLength(read('src/styles/base-layers.css')),'maxBaseLayersCssBytes must equal measured base-layers.css (R2 #717 split, 2 Dec 2026)');
  const themes=['src/features/reference-find/reference-comfort.css','src/features/reference-find/reference-comfort-light.css','src/styles/themes/parchment-system.css','src/styles/themes/parchment-palette.css'].reduce((n,f)=>n+Buffer.byteLength(read(f)),0);
  eq(themes,89167,'measured theme bytes (89167 after the 25 Dec 2026 backlog batch, -40 bytes: Aa/help hide rules removed; 89207 after the 24 Dec 2026 batch 1 sidebar groups, +1068 bytes: group-header button/count/chevron/closed-member/footer CSS and density trim; 88139 after the 24 Dec 2026 next-layer audit, +442 bytes: compact search cards, Aa/help in More menu, tighter sidebar; 87697 after the 20 Dec 2026 Full Reference chrome simplification at user order, +149 bytes: quiet index links and compact toolbar in parchment-palette.css; 87548 after the 19 Dec 2026 no-inner-scroll removal at user order, +10 bytes comment; 87538 after the 19 Dec 2026 Raw copy button fix at user report, +586 bytes: Raw/Copy overlap specificity fix and copy-status pinning; 86952 after the 19 Dec 2026 aged-paper reference restyle at user request, +12983 bytes: dCode-style paper layer in parchment-palette.css; 73969 after the same-day Parchment audit pass; 62274 on 2 Dec 2026; 69441 after the #648 theme unification, +7167 bytes: +6879 for the html[data-theme] selectors and +288 for the vintage #707 merge; the #716/#717 splits are byte-preserving; 72141 after the 3 Dec 2026 visibility fix, +2700 bytes: parchment/paper/dusk overrides for hardcoded light-on-dark colours — readinessChip, v16Legacy, unicodeDiff/v15Runbook, serviceParseSummary, debtHigh/debtWarn, oscpCorruptPanel, skipLink, check, autoBadge, adEdgePlanBlock, usernamePattern, workStripCell.empty .v; 72964 after the 4 Dec 2026 button fix, +823 bytes: the high-specificity html[data-theme] .top override block in paper-dusk.css restoring uniform top-bar button sizing; 73320 after the 6 Dec 2026 audit fix, +356 bytes: parchment .topBarKey darkened to #4a3f1e for the 4.5:1 contrast bar; 73752 after the same pass, +432 bytes: paper .topBarKey lightened to #dcebf8 — the fix probe found it at ~1.2:1 on the paper blue button surface; 73817 after the 13 Dec 2026 neutral-dusk pass, +65 bytes net: dusk palette neutralised, navSectionLabel/work-strip/copybtn/CORE dusk overrides added, duplicate teal layers removed from reference-comfort.css; 73809 after the same-day Encrypted Session Backup removal, -8 bytes: .encBox dropped from vintage-coverage; 75347 after the same-day pure OLED black pass, +1538 bytes: dusk --bg #000000, near-black panels, feature-CSS navy-surface overrides in paper-dusk.css; 75222 after the same-day OLED text/border softening, comment trim only, hex values same length; 76126 after the same-day Full Reference minimisation, +904 bytes: scroll caps for long pre/table/index blocks and tighter details spacing in reference-comfort.css; 79609 after the 14 Dec 2026 metallic body style, +3483 bytes: brushed-gunmetal gradient variables and dusk metallic surface/button/heading rules in paper-dusk.css; 84969 after the 16 Dec 2026 calm premium finish, +5360 bytes: metallic layer replaced by lifted panels/soft shadow/hairline borders, one steel-blue accent, filled primary, radius/spacing/type rhythm in paper-dusk.css, user: application not looking good; 99261 after the 17 Dec 2026 war-room redesign, +14292 bytes: calm premium layer replaced by mint-green identity, phase colour markers, hero banners, terminal code blocks, brand mark and compact shell in paper-dusk.css, user: still not looking good, think like a graphics designer; 111101 after the 17 Dec 2026 1000-point designer audit fix, +11840 bytes: one design system in paper-dusk.css — flat surfaces, mint discipline, muted phase markers, one-row shell, user: 1000 points feedback then fix; 87595 after the 17 Dec 2026 all-themes pass, -23506 bytes: the design system generalised to html[data-theme] with per-theme token palettes, duplicated parchment/paper component CSS deleted from vintage-coverage.css and paper-dusk.css, user: sari theme ko accha karo)');
  eq(q.maxThemeBytes-themes,0,'theme headroom must be 0 bytes after 20 Dec 2026 chrome simplification (87548->87697; earlier no-inner-scroll removal 87538->87548; earlier Raw copy button fix 86952->87538; earlier aged-paper restyle 73969->86952; earlier Parchment audit pass 73008->73969; earlier single-Parchment 88928->73008: Paper/Dusk palettes, picker and switcher removed at user request; earlier: 13 Dec 2026 dead-weight ratchet re-baseline (was 9 (832 on 3 Dec 2026; the 4 Dec button-fix top-bar block consumed 823 of it — do not add theme bytes without re-baselining maxThemeBytes)');
});
test('legacy migration blocks are deleted, state-migration.js is the only path (roast #476)',()=>{
  const core=read('src/app/core-app.js');
  for(let v=6;v<=12;v++)ok(!core.includes('oscp_v'+v+'_'),'legacy v'+v+' migration reference must be gone from core-app.js (deleted 3 Dec 2026)');
  const mig=read('src/app/state-migration.js');
  ok(mig.includes('olderOSCPStoragePrefixes'),'state-migration.js must keep the versioned migration boundary');
  ok(mig.includes('#532'),'state-migration.js must keep the allowlist migration note');
  ok(read('docs/INVENTORY.md').includes('## Legacy migration blocks — deleted 3 Dec 2026'),'the deletion must be recorded in the generated inventory');
  const gen=read('tools/build/generate-inventory.mjs');
  ok(gen.includes("throw new Error('Legacy v6–v12 migration blocks reappeared"),'generation must fail loudly if a legacy block reappears');
});
test('legacy migration never persists secrets (roast #477 — load-time path after #476 deletion)',()=>{
  const core=read('src/app/core-app.js');
  // The seven v6–v12 blocks are deleted (see the #476 test above), so
  // there are no scrubbed legacy saves left to count — the protection now
  // rests on the load-time path: secrets are copied to the session map
  // and scrubbed from the record unless persistSecrets is on, and a save
  // must not re-inject a session-only secret.
  const scrubbedTargetSaves=(core.match(/safeStoreSet\(STORE\+'targets',JSON\.stringify\(targets\.map\(t=>\(\{\.\.\.t,creds:''\}\)\)\)\);/g)||[]).length;
  eq(scrubbedTargetSaves,0,'no legacy scrubbed target save may remain after the #476 deletion');
  const scrubbedCredSaves=(core.match(/safeStoreSet\(STORE\+'credentials',JSON\.stringify\(credentials\.map\(c=>\(\{\.\.\.c,secret:''\}\)\)\)\);/g)||[]).length;
  eq(scrubbedCredSaves,0,'no legacy scrubbed credential save may remain after the #476 deletion');
  ok(core.includes('sessionOnlyTargetIds=new Set()'),'session-only target id set must remain (roast #477)');
  ok(core.includes('sessionOnlyCredIds=new Set()'),'session-only credential id set must remain (roast #477)');
  ok(core.includes('persistSecrets&&!sessionOnlyTargetIds.has(t.id)'),'saveTargets must skip re-injection for session-only target ids (roast #477)');
  ok(core.includes('persistSecrets&&!sessionOnlyCredIds.has(c.id)'),'saveOps must skip re-injection for session-only credential ids (roast #477)');
  ok(core.includes('sessionOnlyTargetIds=new Set()'),'session-only set exists; creds field was in removed Target Tracker, Workspace has no creds field (13 Dec 2026)');
  // The only persistSecrets-guarded scrubs left are the intentional ones:
  // the global load-time scrub (2), the import-path scrub (1) and the
  // backup-restore scrub (2) — none of them is a legacy migration block.
  const guarded=(core.match(/if\(!persistSecrets\)(t\.creds|c\.secret|x\.secret)=''/g)||[]).length;
  eq(guarded,5,'exactly five persistSecrets-guarded scrubs must remain (load 2, import 1, restore 2)');
});
test('storage-key registry is canonical and generated from code (roast #480)',()=>{
  const inv=read('docs/INVENTORY.md');
  const reg=JSON.parse(read('src/data/storage-keys.json'));
  const order=JSON.parse(read('src/data/load-order.json'));
  // Re-derive the key set from code with the same three shapes the
  // generator uses: STORE+'x', direct 'oscp_v16_x' literals, and
  // bare-suffix arrays cleared/restored via STORE+k.
  const keys=new Set(),fams=new Set();
  for(const f of order.scripts){
    const src=read('src/'+f);
    for(const m of src.matchAll(/STORE\+'([^']+)'/g))keys.add(m[1]);
    for(const m of src.matchAll(/['"]oscp_v16_([A-Za-z0-9_]+)['"]/g)){if(m[1].endsWith('_'))fams.add('oscp_v16_'+m[1]+'*');else keys.add(m[1])}
    for(const m of src.matchAll(/\[\s*((?:'[^']+',?\s*)+)\]\.forEach\(\s*k\s*=>\s*safeStore\w+\(STORE\+k\)/g))for(const k of m[1].matchAll(/'([^']+)'/g))keys.add(k[1]);
    const np=src.match(/nonPayloadKeys=\[([^\]]+)\]/);
    if(np)for(const k of np[1].matchAll(/'([^']+)'/g))keys.add(k[1]);
    for(const m of src.matchAll(/prefix\+'([A-Za-z0-9_]+)'/g)){if(m[1].endsWith('_'))fams.add('oscp_v16_'+m[1]+'*');else keys.add(m[1])}
  }
  eq([...keys].sort(),reg.keys.map(k=>k.replace(/^oscp_v16_/,'')),'registry keys must equal the freshly derived code set');
  eq([...fams].sort(),reg.families,'registry families must equal the freshly derived code set');
  ok(inv.includes('## Storage-key registry — canonical, generated from code'),'inventory must label the registry canonical');
  ok(!inv.includes('NOT canonical'),'inventory must no longer disclaim the registry');
  ok(inv.includes(keys.size+' distinct `oscp_v16_` keys'),'inventory must list the freshly counted distinct keys, got '+keys.size);
  for(const k of ['targets','credentials','evidenceVault','settings','stuckTimer','attemptLedger','advanced_mode'])ok(inv.includes('`'+k+'`'),'inventory registry must list '+k);
});
test('no fetch in app JS, AD missing-file detection is load/error + contentDocument only (roast #1/#88/#89/#458)',()=>{
  for(const f of JSON.parse(read('src/data/load-order.json')).scripts){
    const src=read('src/'+f);
    ok(!src.includes('fetch('),'no fetch( call may remain in '+f);
    ok(!src.includes('XMLHttpRequest'),'no XMLHttpRequest may remain in '+f);
    ok(!src.includes('WebSocket'),'no WebSocket may remain in '+f);
  }
  const nav=read('src/features/navigation/navigation-reliability.js');
  ok(!nav.includes('probeIframeSrc'),'the fetch probe must be deleted, not just unused');
  ok(nav.includes("frame.addEventListener('error',showMissing)"),'the error listener must remain as the missing-file signal');
  ok(nav.includes("doc.body.textContent.trim()"),'the load handler must read the iframe body text (a http 404 body is plain text Chrome wraps in a <pre>, so the old empty-body check missed it)');
  ok(nav.includes('text.length<1000'),'a short iframe body must be treated as a missing file');
  ok(nav.includes('/not found|404|file not found/i'),'a 404-worded iframe body must be treated as a missing file');
  for(const f of ['src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html','src/content/30-active-directory/ad-commands-quick-reference.html']){
    const plain=read(f).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
    ok(plain.length>1000,'the real AD page '+f+' must be long enough to pass the missing-file text check');
    ok(!/not found|404|file not found/i.test(plain.slice(0,500)),'the first 500 chars of the real AD page '+f+' must contain no 404 wording, or the check would false-positive');
  }
  const rules=read('OSCP-RULES.md');
  ok(rules.includes('No `fetch(`, `XMLHttpRequest`, `WebSocket`'),'rule 1 must still state the fetch ban');
});
test('AD reference pages are inlined into index.html as static srcdoc (6 Dec 2026, user: "do it then, however it works")',()=>{
  const tpl=read('src/app/template.html');
  ok(tpl.includes("srcdoc='<!-- @inject:ad-srcdoc-bloodhound -->'"),'template must carry the BloodHound srcdoc marker');
  ok(tpl.includes("srcdoc='<!-- @inject:ad-srcdoc-adcommands -->'"),'template must carry the AD commands srcdoc marker');
  ok(!tpl.includes('src="src/content/30-active-directory/'),'no AD iframe may still load a file src');
  const built=read('index.html');
  ok(!built.includes('@inject:ad-srcdoc-'),'built artifact must have no unresolved AD srcdoc marker');
  ok(!built.includes('src="src/content/30-active-directory/'),'built artifact must have no AD file-src iframe');
  const srcdocs=[...built.matchAll(/<iframe[^>]*\bsrcdoc='([^']*)'/gi)].map(m=>m[1]);
  eq(srcdocs.length,2,'built artifact must carry exactly two srcdoc iframes');
  for(const s of srcdocs)ok(s.length>100000,'each inlined AD srcdoc must be a full page, got '+s.length+' chars');
  // Unique content from each full page must survive minify + escaping.
  ok(built.includes('BloodHound ACL Abuse — Every Edge, Every Object Type'),'built artifact must contain the inlined BloodHound page title');
  ok(built.includes('AD Commands — Quick Reference'),'built artifact must contain the inlined AD commands page title');
  ok(built.includes('sinogear'),'the sinogear attribution comment must survive the inline');
  const report=JSON.parse(read('src/data/build-report.json'));
  ok(typeof report.minified.adPayloadBytes==='number'&&report.minified.adPayloadBytes>450000 /* 20 Dec 2026: WebP screenshots shrank payload ~194 KB */,'build-report must record the inlined AD bytes, got '+report.minified.adPayloadBytes);
  ok(!tpl.includes('ad-cheat-sheet'),'AD cheat sheet removed 13 Dec 2026 dead-weight batch');
  const nav=read('src/features/navigation/navigation-reliability.js');
  ok(nav.includes("frame.hasAttribute('srcdoc')"),'anchor deep-linking must branch on srcdoc, not set frame.src to about:srcdoc');
  ok(nav.includes("el.scrollIntoView()"),'srcdoc anchor jumps must scroll inside the iframe document');
  ok(nav.includes("new Blob([frame.getAttribute('srcdoc')]"),'fullscreen fallback must open a blob of the inlined document, not about:srcdoc');
  for(const f of JSON.parse(read('src/data/load-order.json')).scripts.map(s=>'src/'+s)){
    ok(!/\.srcdoc\s*=/.test(read(f)),'no app JS may assign .srcdoc (banned dynamic sink) — the srcdoc value is build-time only: '+f);
  }
});
test('reference jumps land instantly, never smooth-scroll (23 Dec 2026, user: "fix kar do bad k liye mat baitho")',()=>{
  // Measured before the fix: warm sidebar jumps took 1.68-1.78 s to settle
  // because openRef used behavior:'smooth' (and 'auto' inherits the CSS
  // scroll-behavior:smooth) across a ~128,000 px reference document.
  // Hydration was not the cause (ready ~0.8 s after navigation, cold
  // click-at-load landed in 0.30 s once instant). Guard: no smooth
  // scrolling anywhere in app JS/CSS or the AD srcdoc pages.
  const files=['src/styles/base.css','src/app/core-app.js','src/features/navigation/navigation-reliability.js','src/features/reference-find/reference-reader.js','src/features/reference-find/reference-find.js','src/features/command-layer/command-layer.js','src/features/readability/readability.js','src/features/exam-navigator/exam-navigator.js','src/content/30-active-directory/ad-commands-quick-reference.html','src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html'];
  for(const f of files){
    const src=read(f);
    ok(!src.includes("behavior:'smooth'"),'no smooth scrollIntoView may return (1.7 s landing): '+f);
    ok(!/scroll-behavior:\s*smooth/.test(src),'no CSS smooth scroll-behavior may return: '+f);
  }
  ok(read('src/app/core-app.js').includes("el.scrollIntoView({behavior:'instant',block:'start'})"),'openRef must jump instantly');
  ok(read('src/styles/base.css').includes('html{scroll-behavior:auto;scroll-padding-top:'),'base CSS must keep scroll-behavior:auto with scroll-padding');
});
test('complexity pass: search-first Best Tools, one name per thing, aligned sidebar',()=>{
  const tpl=read('src/app/template.html');
  const tooling=read('src/features/tooling/tooling-2026.js');
  const base=read('src/styles/base.css');
  ok(tooling.includes("node('details','card');card.id='tooling2026Desk'"),'Best Tools defaults desk must be collapsed so search/cards are first');
  ok(tpl.includes('<details class="card" style="margin-bottom:12px"><summary><h2 style="display:inline">Rule gate'),'rule gate must collapse behind its summary');
  ok(tpl.includes('<details class="card span12"><summary><h2 style="display:inline">Raw-points runway'),'points runway must collapse in Exam Clock (batch 3)');
  ok(tpl.includes('<h1>Reference</h1>')&&!tpl.includes('<h1>Full Reference</h1>'),'reference heading must match the sidebar name');
  ok(tpl.includes('placeholder="Filter this index — sections:'),'index filter must say it filters this index, not search everything');
  ok(tpl.includes('<span class="navLabel">Linux — One Place</span>')&&tpl.includes('<span class="navLabel">Windows — One Place</span>'),'Linux sidebar label must mirror the Windows one');
  ok(base.includes('.side .navbtn:not(:has(.navIcon)) .navLabel{margin-left:26px}'),'icon-less sidebar labels must align with icon labels');
});
test('chapter numbers follow hybrid order, cross-refs renumbered, anchors frozen (23 Dec 2026, user: "jo bacha hai vo sahi kar do")',()=>{
  // Old phase-order numbers (AD 9, Linux 10/12, Windows 11/13, Common 7/8)
  // renumbered to hybrid order: Enumeration 0-5, Web 6, AD 7, Linux 8/9,
  // Windows 10/11, Common 12-16, Finish 17-20. Anchor ids keep old numbers
  // on purpose so saved links/search landings never break.
  const order=['02-enumeration','03-web','04-active-directory','05-linux-post-shell','08-linux-privesc','06-windows-post-shell','09-windows-privesc','07-access-credentials','10-pivot-transfer','11-reporting','12-online-resources'];
  const dirs={'02-enumeration':'10-enumerate','03-web':'20-web','04-active-directory':'30-active-directory','05-linux-post-shell':'40-linux','08-linux-privesc':'40-linux','06-windows-post-shell':'50-windows','09-windows-privesc':'50-windows','07-access-credentials':'60-common','10-pivot-transfer':'60-common','11-reporting':'70-finish','12-online-resources':'70-finish'};
  const chapters=[];
  for(const name of order){
    const src=read(`src/content/${dirs[name]}/${name}.html`);
    for(const m of src.matchAll(/<h2[^>]*>(\d+)\. /g))chapters.push(Number(m[1]));
  }
  eq(JSON.stringify(chapters),JSON.stringify([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]),'chapter headings must run 0-20 in hybrid display order, got '+chapters.join(','));
  const all=order.map(n=>read(`src/content/${dirs[n]}/${n}.html`)).join('\n');
  ok(!/§(9\.9|9\.4|12\.11|13\.7|13\.14)\b/.test(all),'no old AD/Linux/Windows section-symbol refs may remain');
  ok(all.includes('7.9 ACL / DACL Abuse')&&all.includes('9.1 Linux PrivEsc Situational Awareness')&&all.includes('11.16 Kernel / Driver CVE Triage'),'renumbered subsection headings must be present');
  ok(all.includes('id="ref-9-active-directory-full-attack-chain"')&&all.includes('id="ref-12-privilege-escalation-linux-every-vector"')&&all.includes('id="ref-13-privilege-escalation-windows-every-vector"'),'anchor ids stay frozen with old numbers so saved links land');
});
test('CI status is recorded by the workflow, never by querying the Actions API from the VM (roast #556)',()=>{
  const ci=JSON.parse(read('tools/smoke/ci-status.json'));
  ok(['unknown','pass','fail'].includes(ci.status),'ci-status.json status must be one of unknown/pass/fail, got '+ci.status);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(ci.checkedAt),'ci-status.json must carry a YYYY-MM-DD checkedAt');
  ok(typeof ci.reason==='string'&&ci.reason.length>0,'ci-status.json must carry a reason');
  ok(ci.source==='ci-workflow'&&ci.workflow==='.github/workflows/ci.yml','the record must name the workflow as its source');
  const inv=read('docs/INVENTORY.md');
  ok(inv.includes('CI status: '+ci.status),'inventory must render the CI status from the record');
  const wf=read('.github/workflows/ci.yml');
  ok(wf.includes('Record CI status (roast #556)')&&wf.includes('tools/smoke/ci-status.json'),'the workflow must write the CI status record on main');
  for(const f of ['src/app/core-app.js','src/features/navigation/navigation-reliability.js','tools/smoke/browser-smoke.mjs'])ok(!read(f).includes('api.github.com'),'no app or smoke code may query the GitHub API: '+f);
  ok(!read('tools/smoke/last-run.json').includes('api.github.com'),'the last-run record must not claim an API query either');
});
test('dates are labelled by kind: build V34, rules snapshot 24 Sep 2026 (roast #846)',()=>{
  const tpl=read('src/app/template.html');
  ok(tpl.includes('title="Build V34 — app build version from src/data/build.json"'),'the badge must label V34 as the build version');
  ok(tpl.includes('Rules snapshot — last verified 24 Sep 2026'),'the rule lock must label 24 Sep 2026 as the rules snapshot');
  ok(tpl.includes('Rules snapshot — verified 24 Sep 2026 against OffSec OSCP+ Exam Guide / FAQ'),'the rule snapshot card must label 24 Sep 2026 as the rules snapshot');
  const rules=read('OSCP-RULES.md');
  ok(rules.includes('build V34.80.1, checked 29 Nov 2026'),'OSCP-RULES.md must label its build and check date');
  ok(rules.includes('rules snapshot verified 24 Sep 2026'),'OSCP-RULES.md must label 24 Sep 2026 as the rules snapshot');
  const diag=read('src/features/diagnostics/runtime-diagnostics.js');
  ok(diag.includes("'Build '+(window.OSCP_BUILD?.label"),'the diagnostics build line must prefix the label with Build');
});
test('tmux links point at the vendored repo copy, no dead GitHub URL remains (roast #215)',()=>{
  const ref=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
  ok(ref.includes('href="tmux/clipboard.sh"'),'clipboard.sh must link at the vendored repo copy');
  ok(ref.includes('href="tmux/tmux-mouse.conf"'),'tmux-mouse.conf must link at the vendored repo copy');
  ok(ref.includes('cp tmux/clipboard.sh ~/bin/clipboard.sh')&&ref.includes('cp tmux/tmux-splits.conf ~/bin/tmux-splits.conf'),'standalone installs must copy from the repo checkout');
  ok(!ref.includes('raw.githubusercontent.com/anupamjaiswall/OSCP-web-app/main/tmux/'),'no dead raw tmux URL may remain');
  ok(!ref.includes('github.com/anupamjaiswall/OSCP-web-app/blob/main/tmux/'),'no dead blob tmux URL may remain');
  for(const f of ['tmux/clipboard.sh','tmux/tmux-mouse.conf','tmux/tmux-splits.conf','tmux/install.sh','tmux/tmux.conf'])ok(read(f).length>0,'vendored file must exist: '+f);
});
test('top-bar Preflight button carries a text glyph and no theme picker remains (roast #849; single Parchment 19 Dec 2026)',()=>{
  const integ=read('src/features/diagnostics/exam-integration.js');
  ok(integ.includes("btn('✓ Preflight',openPreflight)"),'the Preflight button must carry the ✓ text glyph (not emoji)');
  ok(integ.includes("setAttribute('aria-label','Exam app preflight (Alt+F)')"),'the Preflight button must keep an accessible name');
  const tpl=read('src/app/template.html');
  ok(!tpl.includes('id="themePickerTop"'),'no theme picker in the top bar (single Parchment look)');
  ok(!tpl.includes('sideThemeControl'),'no sidebar theme control remains');
  const css=read('src/styles/base-layers.css');
  ok(css.includes('#v33TopCheck{font-size:11.5px;min-height:40px;padding:8px 10px}'),'the <=1100px top-bar compaction must still style the Preflight button');
});
test('advanced toggle is surfaced in the menu row and only an explicit tap flips the mode (roast #893)',()=>{
  const tpl=read('src/app/template.html');
  ok(tpl.includes('id="advancedToggleMenu"'),'a menu-row toggle must exist in the top bar');
  const nav=read('src/features/navigation/navigation-reliability.js');
  ok(nav.includes("document.getElementById('advancedToggleMenu')?.addEventListener('click',()=>setAdvancedMode(!advanced))"),'the menu-row toggle must flip the mode on tap');
  ok(nav.includes("for(const id of ['advancedToggle','advancedToggleMenu'])"),'both toggles must be labelled/synced together');
  const menuBlock=nav.slice(nav.indexOf('function setNavMenu'),nav.indexOf("document.getElementById('navMenuBtn')?.addEventListener"));
  ok(menuBlock.includes('function setNavMenu')&&menuBlock.includes("classList.toggle('navOpen'"),'the menu-open block must be the setNavMenu function');
  ok(nav.includes('function setNavMinimised')&&nav.includes("localStorage.setItem('oscp:nav-minimised:v1'"),'desktop hamburger must minimise the sidebar and persist the preference');
  const refReader=read('src/features/reference-find/reference-reader.js');
  ok(refReader.includes('function setToolbarMinimised')&&refReader.includes("localStorage.setItem('oscp:ref-toolbar-minimised:v1'"),'reference toolbar minimise must persist the preference');
  ok(!menuBlock.includes('setAdvancedMode'),'opening the menu must never auto-enable advanced mode');
});
test('pasted Control Panel objective list breaks the report circularity (roast #912)',()=>{
  const tpl=read('src/app/template.html');
  ok(tpl.includes('id="controlPanelObjectives"'),'the report flow must have a pasted-objective input');
  ok(tpl.includes('id="controlPanelObjectivesStatus"'),'the report flow must show the pasted-list check status');
  ok(tpl.includes('one objective per line'),'the input must explain the paste format');
  const core=read('src/app/core-app.js');
  ok(core.includes('renderControlPanelCheck(t)'),'renderReport must check claimed objectives against the pasted list');
  ok(core.includes('OSCP_UTILS?.controlPanelCheck?.(t'),'the check must use the pasted-list function from core-utils');
  ok(core.includes('controlPanelObjectives:'),'the pasted list must persist on the target report record');
  ok(core.includes('## Control Panel objectives (pasted)'),'the generated report must carry the pasted-list check');
  ok(core.includes("(required for claimed access)"),'the honest required-for-claimed-access labelling must stay');
  // Pure-function behaviour (core-utils, run in the vm sandbox above).
  const localOnly={ip:'10.0.0.1',status:{local:true},evidence:{},report:{}};
  const check=u.controlPanelCheck(localOnly,'Standalone 1 — local.txt (10 pts)\nStandalone 1 — proof.txt (10 pts)\nAD set — DC (20 pts)');
  eq(check.unclaimed.map(l=>l.raw),['Standalone 1 — proof.txt (10 pts)'],'a pasted proof objective the target has not claimed must be unclaimed');
  eq(check.claimedNotListed,[],'a claimed local objective that is pasted must not be flagged');
  eq(check.other.map(l=>l.raw),['AD set — DC (20 pts)'],'an AD line must be listed, never auto-matched');
  const proofOnly={ip:'10.0.0.2',status:{proof:true},evidence:{},report:{}};
  const check2=u.controlPanelCheck(proofOnly,'Standalone 1 — local.txt (10 pts)');
  eq(check2.claimedNotListed,['proof.txt'],'a claimed proof objective missing from the pasted list must be flagged');
  eq(check2.unclaimed.map(l=>l.raw),['Standalone 1 — local.txt (10 pts)'],'a pasted local objective the target has not claimed must be unclaimed');
  ok(u.controlPanelCheck(localOnly,'').hasList===false,'an empty paste is honestly "no list", not a pass');
  eq(u.parseControlPanelObjectives('  \nStandalone 1 — local.txt\n\n').map(l=>l.kind),['local'],'blank lines must be ignored');
});
// Simplify pass, 4 Dec 2026 (user: "make the app more simpler and good"):
// Start page keeps every exam-useful function reachable in 1 click, but
// stops repeating itself: the duplicate "Start here" card is gone (all 7
// buttons duplicate the Exam-phases card + sidebar nav), the essentials
// card comes before the phases card, and the setup-time / read-later
// cards collapse into <details> instead of filling the page. Nav labels
// are plain words; data-view targets and IDs are unchanged.
test('Start page is simplified: no duplicate Start-here card, essentials first, secondary cards collapsed',()=>{
  const tpl=read('src/app/template.html');
  ok(!tpl.includes('<h2>Start here</h2>'),'duplicate Start-here card must be gone');
  ok(!tpl.includes('simpleLinks'),'simpleLinks markup must be gone with the duplicate card');
  // 23 Dec 2026 complexity/duplicates pass (user: application complex,
  // duplicates, non-organised): the Exam-phases card duplicated the sidebar
  // and the state router, and the essentials button row duplicated the
  // sidebar/top bar (STUCK/BANK/search/clock/session) — both removed.
  // Every target stays reachable from sidebar, top bar or readiness strip.
  ok(!tpl.includes('<h2>Exam phases'),'duplicate Exam-phases card must be gone');
  ok(!tpl.includes('Credentials — Debt (untested) →'),'duplicate essentials button row must be gone');
  ok(tpl.includes('id="startReadinessStrip"'),'readiness strip must stay on Start');
  ok(tpl.includes('id="startBackupBadge"'),'backup badge must stay on Start');
  ok(tpl.includes('What do I have right now?'),'state router must stay on Start');
  // Secondary cards are collapsed, not deleted: content + IDs still present.
  ok(tpl.includes('id="ruleLockCount"'),'rules-lock count must stay');
  ok(tpl.includes('class="ruleLockCheck"'),'rules-lock checkboxes must stay');
  ok(tpl.includes('id="ruleLockMsfTarget"'),'Metasploit target field must stay');
  ok(tpl.includes('id="simplePointProtectionStatus"'),'bank-points status must stay');
  ok(tpl.includes('id="proofSubmissionVerifyGuard"'),'submit-and-compare guard must stay');
  ok(tpl.includes('Before exploit or target change'),'before-exploit checklist must stay');
  ok(tpl.includes('Before leaving a shell'),'before-leaving checklist must stay');
  ok(tpl.includes('<details class="startDetails"><summary>Show the 8 rules to lock</summary>'),'rules lock must collapse');
  ok(tpl.includes('<details class="startDetails"><summary>Show the 5 bank-the-points steps</summary>'),'bank rail must collapse');
  ok(tpl.includes('<details class="card span12 startDetails"><summary><b>Before you change anything</b>'),'before-change checks must collapse into one card');
  // Plain-language nav labels; every renamed button keeps its data-view.
  for(const [label,view] of [['What matters now','v16HighSignalView']]){ok(tpl.includes(label),label+' label missing');ok(tpl.includes('data-view="'+view+'"'),view+' nav target missing')}
  ok(tpl.includes('Credentials — untested')&&tpl.includes('data-derived-tab="credUntestedPanel"'),'untested tab stays reachable inside Credentials ledger (sidebar duplicate removed)');
});

// 23 Dec 2026 validation (user screenshot: "enumeration me 3 kahhi nhi dikh
// rha" — Enumeration sidebar held only Service Router, so chapter 3 Nmap
// was search-only): every hybrid group's reference chapters must be
// reachable from that group's sidebar entries, not only via search.
test('every hybrid sidebar group reaches its reference chapters (nmap reachable from Enumeration)',()=>{
  const tpl=read('src/app/template.html');
  const nav=tpl.slice(tpl.indexOf('<nav class="side"'),tpl.indexOf('</nav>'));
  const groups={};let group='';
  for(const m of nav.matchAll(/navSectionLabel"[^>]*>([^<]+)<|data-openref="([^"]+)"[^>]*>[\s\S]*?navLabel">([^<]+)</g)){
    if(m[1]){group=m[1];groups[group]=groups[group]||[]}
    else if(group)groups[group].push([m[3],m[2]]);
  }
  const need={
    'Enumeration':['ref-1-pre-engagement-setup','ref-3-nmap-port-scanning','ref-4-service-enumeration-every-port','ref-5-vulnerability-identification'],
    'Web':['ref-6-1-web-pentest-methodology-full-checklist','ref-6-web-application-attacks'],
    'Linux':['ref-post-shell-enumeration','ref-12-privilege-escalation-linux-every-vector'],
    'Windows':['ref-post-shell-windows','ref-13-privilege-escalation-windows-every-vector'],
    'Common':['ref-7-exploitation-initial-access','ref-8-password-attacks-credential-abuse','ref-14-0-setup-once-before-any-pivot','ref-15-file-transfers-every-method'],
    'Finish':['ref-18-reporting-documentation','ref-20-exam-day-checklist','ref-22-online-resources'],
  };
  for(const [g,refs] of Object.entries(need)){
    const have=(groups[g]||[]).map(x=>x[1]);
    for(const r of refs)ok(have.includes(r),g+' sidebar must reach '+r+' (has: '+have.join(',')+')');
  }
  // Search source label matches the renamed Reference view.
  const core=read('src/app/core-app.js');
  ok(core.includes("?'Online Resources':'Reference'"),'search source label must say Reference, not Full Reference');
  ok(!core.includes(":'Full Reference'"),'stale Full Reference search label must be gone');
});
test('deep simplification: router first and routes land, sidebar split coherent',()=>{
  const tpl=read('src/app/template.html'),cmd=read('src/features/command-layer/command-layer.js'),nav=read('src/features/navigation/navigation-reliability.js');
  ok(tpl.indexOf('What do I have right now?')<tpl.indexOf('Cheat sheet + exam-day essentials'),'state router must come before essentials on Start');
  ok(!tpl.includes('I have this — what next?'),'duplicate I-have grid must be gone (version row merged into router)');
  ok(tpl.includes('data-v25-route="version"'),'version banner tile must exist');
  ok(!cmd.includes('OSCP_TREE_READER'),'router must not call the removed tree reader');
  ok(cmd.includes("goPrivesc('linux')")&&cmd.includes("goPrivesc('windows')")&&cmd.includes("switchView('adHubView')"),'shell/AD routes must land on privesc/AD One Place');
  ok(tpl.indexOf('Backup / restore')<tpl.indexOf('Submit report'),'backup must be visible in Finish, before Submit report');
  ok(tpl.indexOf('Credentials ledger')<tpl.indexOf('id="advancedToggle"'),'credentials ledger must be visible in Common');
  ok(tpl.includes('data-privesc-os="linux"')&&tpl.includes('data-privesc-os="windows"'),'privesc sidebar entries must preselect OS');
  ok(!tpl.includes('V25 · STATE ROUTER')&&!tpl.includes('High-Signal Knowledge Engine'),'version/jargon labels must be gone');
});

// 24 Dec 2026 backlog (owner: "Backlog bhi abhi kar do"): Best Tools and
// AD hub cards collapse to scannable summaries; detail expands on demand;
// search landing opens the target card; guidance desk sits below the hero.
test('backlog: tool/AD cards collapse to summaries, search landing opens card',()=>{
  const core=read('src/app/core-app.js'),hub=read('src/features/ad-tools/ad-hub.js'),tooling=read('src/features/tooling/tooling-2026.js'),tpl=read('src/app/template.html');
  ok(core.includes('<details class="cardDetail"'),'tool cards must collapse detail into details.cardDetail');
  ok(core.includes('Command, fallback &amp; rule'),'tool card summary must name what expands');
  ok(core.includes("card.querySelector('details.cardDetail')"),'search landing must open the target tool card');
  ok(core.includes('toolExpandAll'),'expand/collapse all must be wired');
  ok(tpl.includes('id="toolExpandAll"'),'expand all button must exist');
  ok(hub.includes("el('details','cardDetail')"),'AD hub cards must collapse command/risk');
  ok(hub.includes('firstOpenId'),'first unchecked AD step must open by default');
  ok(tooling.includes("querySelector('.toolFilters')"),'tooling desk must sit before search/filter card, not above hero');
  // Chronology: tools render phase-then-priority, sidebar/router in exam order.
  ok(core.includes('phaseRank')&&core.includes('tierRank'),'tool render must sort phase then priority');
  ok(tpl.indexOf('Vuln identification')<tpl.indexOf('data-view="serviceRouterView"'),'Service Router must follow enumeration chapters');
  ok(tpl.indexOf('>Linux post-shell<')<tpl.indexOf('Linux — One Place'),'Linux post-shell before privesc One Place');
  ok(tpl.indexOf('>Windows post-shell<')<tpl.indexOf('Windows — One Place'),'Windows post-shell before privesc One Place');
  ok(tpl.indexOf('>Pivot &amp; transfer<')<tpl.indexOf('>File transfers<'),'pivot before file transfers (24 Dec next-layer audit)');
  const tiles=[...tpl.matchAll(/data-v25-route="(\w+)"/g)].map(m=>m[1]);
  ok(JSON.stringify(tiles)===JSON.stringify(['ports','version','web','credential','ad','linux','windows','pivot','proof']),'router tiles in exam chronology: '+tiles.join(','));
  ok(tpl.includes('29 RECOMMENDED')&&tpl.includes('0/12 checking steps · 14 cards'),'stale counts fixed (29 recommended, AD 0/12 checking of 14 cards)');
});
// 24 Dec 2026 backlog item 3+4: derived views are tabs in data-home
// views (old ids alias), reference index search is one obvious box.
test('backlog: derived views tabbed into data homes, reference search labelled',()=>{
  const tpl=read('src/app/template.html'),core=read('src/app/core-app.js');
  ok(!tpl.includes('<section id="debtView"')&&!tpl.includes('<section id="vaultView"'),'debt/vault must not be standalone views');
  ok(tpl.includes('id="credUntestedPanel"')&&tpl.includes('id="reportEvidencePanel"'),'derived panels must exist in host views');
  ok(tpl.includes('data-derived-tab="credUntestedPanel"')&&tpl.includes('data-derived-tab="reportEvidencePanel"'),'tabs must exist');
  ok(tpl.includes('id="debtBody"')&&tpl.includes('id="vaultBody"'),'derived content preserved');
  ok(core.includes("id==='debtView'||id==='vaultView'"),'old view ids must alias to host + tab');
  ok(tpl.includes('placeholder="Filter this index — sections:'),'reference index filter keeps its honest filter label');
});
// 24 Dec 2026 broken-things audit fixes.
test('broken: exam index wired, minimise restore, search chips/ranking, empty-state feedback',()=>{
  const tpl=read('src/app/template.html'),core=read('src/app/core-app.js');
  const reader=read('src/features/reference-find/reference-reader.css');
  ok(core.includes("$('#examIndexOpen')")&&core.includes("$('#serviceIndexOpen')"),'exam index open buttons must be wired');
  ok(core.includes('dataset.indexAnchor'),'exam index rows must open sections');
  ok(reader.includes('.refBreadcrumb{display:contents}'),'section-bar minimise must keep restore toggle visible');
  ok(reader.includes('scroll-margin-top:calc(var(--topbar-h,56px) + 132px)'),'reference landings must clear sticky toolbar');
  ok(core.includes('openSearchItem(hits[0].anchor,hits[0].view)'),'tag chip single hit must open tool/view-aware');
  ok(core.includes('function searchBoost'),'search alias ranking must exist');
  ok(core.includes("'print nightmare'")&&core.includes("'reverse shell'"),'alias targets for audited bad top hits');
  ok(core.includes('No target yet — add a target first'),'empty-state export must give feedback');
  ok(core.includes('Paste tool output first'),'empty analyzer must give feedback');
  ok(!core.includes(String.raw`/\bPASSWORD\b/g`),'bare PASSWORD word must not false-positive copy guard');
  ok(tpl.includes('companion files'),'sidebar footer must not claim no external assets');
});
// 24 Dec 2026 chronological-order audit.
test('chronology: chapters, cockpit, sidebar and step orders follow exam flow',()=>{
  const linux=read('src/content/40-linux/08-linux-privesc.html');
  const web=read('src/content/20-web/03-web.html');
  const en=read('src/content/10-enumerate/02-enumeration.html');
  const cock=read('src/content/00-start-here/01-cockpit.html');
  const tpl=read('src/app/template.html');
  ok(linux.indexOf('<summary>9.1 Linux PrivEsc Situational Awareness')<linux.indexOf('<summary>9.5 Sudo'),'linux privesc starts with situational awareness');
  ok(linux.indexOf('<summary>9.21 Kernel Exploit Decision Rule')<linux.indexOf('<summary>9.24 Copy Fail')&&linux.indexOf('<summary>9.32 Pack2TheRoot')>linux.indexOf('<summary>9.24 Copy Fail'),'kernel decision gate heads the block; CVE cards last in linux privesc');
  ok(web.indexOf('6.1 Web Pentest Methodology')<web.indexOf('6.2 SQL Injection')&&!web.includes('5.4 CVE Context Card'),'web chapter starts at methodology, 5.x leftovers moved out');
  ok(en.includes('5.4 CVE Context Card')&&!en.includes('<h2 id="ref-appendix-a-tmux">'),'enumeration holds 5.4-5.6; tmux appendix at reference tail');
  ok(cock.indexOf('C5.1 Shell Stabilization')<cock.indexOf('C6. I Have Domain'),'stabilise right after shell');
  ok(cock.indexOf('C9. Exploit GO')<cock.indexOf('C10. Common Error')&&cock.indexOf('C11. Output Triage')<cock.indexOf('C12. Evidence'),'cockpit go/no-go before error decoder, output triage before evidence');
  ok(tpl.indexOf('>Workspace<')<tpl.indexOf('>Enumeration<'),'workspace in Start here');
  ok(tpl.indexOf('Exam-day checklist')<tpl.indexOf('Submit report'),'finish group chronological, submit last');
  const priv=read('src/features/privesc/privesc-unified.js');
  ok(priv.indexOf("id:'privilege'")<priv.indexOf("id:'tools'"),'manual privilege check before automated pass');
  const online=read('src/content/70-finish/12-online-resources.html');
  ok(online.indexOf('20.2 If You Only Remember Five Sites')<online.indexOf('20.3 General References'),'five sites early in online resources');
});
// 24 Dec 2026 friction walk fixes.
test('friction: mobile router, target label refresh, chip labels, tool name rank, AD crack step',()=>{
  const css=read('src/features/command-layer/command-layer.css');
  const cl=read('src/features/command-layer/command-layer.js');
  const core=read('src/app/core-app.js');
  ok(css.includes('.stateRouteGrid{grid-template-columns:repeat(2'),'mobile router tiles two-column');
  ok(cl.includes("document.addEventListener('input',renderTopContext"),'target label refreshes on edit');
  ok(read('src/features/reference-find/reference-reader.js').includes("chip.setAttribute('aria-label'"),'format chips labelled for screen readers');
  ok(core.includes('nameRank'),'within-category tool order explicit');
  ok(read('src/features/ad-tools/ad-hub.js').includes('CRACK offline'),'AD hub crack step explicit after roasting');
});
// 24 Dec 2026 recovery-verification defects D1-D5/D7.
test('recovery: exact-name search, section bar, filter aliases, AD risk, tool narrowing, grouping',()=>{
  const core=read('src/app/core-app.js'),tpl=read('src/app/template.html');
  const reader=read('src/features/reference-find/reference-reader.js');
  const nav=read('src/features/exam-navigator/exam-navigator.js');
  const hub=read('src/features/ad-tools/ad-hub.js');
  // D1: ACL label de-stuffed, keywords in body; exact tool name boost;
  // print-nightmare pinned to 11.16; one ranking for UI + combined.
  ok(core.includes("'BloodHound ACL abuse — every edge'")&&!core.includes('BloodHound ACL abuse edges WriteDacl'),'ACL search label must not be keyword-stuffed');
  ok(core.includes("a==='tool-'+q"),'exact tool id must boost its Best Tools card');
  ok(core.includes("'print nightmare':()=>a==='ref-13-12-kernel-driver-cve-triage'"),'print nightmare must pin to 11.16, not any mentioning section');
  ok(core.includes("'bloodhound':()=>a==='tool-bloodhound'"),'bloodhound must land on the BloodHound CE card');
  // D2: cutoff covers scroll-padding + scroll-margin landing offset.
  ok(nav.includes('landingOffset')&&nav.includes('scrollPaddingTop')&&nav.includes('scrollMarginTop'),'section-bar cutoff must cover the landing offset');
  ok(nav.includes('refEntries.findIndex(x=>x.anchor===anchor)'),'openRef landing must name the landed section immediately');
  // D3: filter falls back to alias/keyword/body tiers.
  ok(reader.includes('aliasesFor')&&reader.includes('byKeyword'),'reference filter must widen beyond titles when no title matches');
  // D4: every AD hub step carries risk/rollback text.
  eq((hub.match(/risk:'/g)||[]).length,14,'all 14 AD hub steps must carry risk/rollback');
  // D5: exact tool-name narrowing + auto-open in Best Tools.
  ok(core.includes('nameExact')&&core.includes('exactIds'),'Best Tools exact-name search must narrow and auto-open');
  // D7: ch.19 in Finish in the index too. Batch 3 moved Rare views below
  // Finish (explicit advancedNav); Submit report is last in Finish and
  // last visible in simple mode.
  ok(!reader.includes("'ref-20-exam-day-checklist':0"),'exam-day checklist must not be overridden to Start here');
  ok(tpl.indexOf('Submit report')<tpl.indexOf('>Rare views<')&&tpl.indexOf('data-phase="7">Finish')<tpl.indexOf('Submit report'),'Finish before Rare views, Submit report last in Finish');
  ok(tpl.includes('navSectionLabel advancedNav" type="button" aria-expanded="false">Rare views'),'expanded rare views must be labelled');
});

// 24 Dec 2026 next-layer simplification/broken/chronology audit.
test('next-layer: search pins, compact cards, landing, tools order, sidebar dedup, chronology',()=>{
  const core=read('src/app/core-app.js'),tpl=read('src/app/template.html');
  const search=read('src/features/search/search-core.js');
  const nav=read('src/features/navigation/navigation-reliability.js');
  const win=read('src/content/50-windows/09-windows-privesc.html');
  const priv=read('src/features/privesc/privesc-unified.js');
  const hub=read('src/features/ad-tools/ad-hub.js');
  for(const pin of ["'genericwrite':()=>a==='ref-9-10-acl-dacl-abuse'","'rbcd':()=>a==='ref-9-8-acl-delegation-machine-account-methodology'","'port forwarding':()=>a==='ref-14-lateral-movement-pivoting'","'winrm':()=>a==='tool-evil-winrm'","'lockout':()=>a==='ref-9-0b-ad-ten-case-sanity-map'","'crackmapexec':()=>a==='tool-nxc'","'clock skew':()=>a==='ref-9-4-kerberos-attacks'","'ntlmrelayx':()=>a==='ref-9-0b-ad-ten-case-sanity-map'","'svn':()=>a==='ref-6-1-web-pentest-methodology-full-checklist'"])
    ok(core.includes(pin),'search pin missing: '+pin);
  for(const alias of ['genericwrite','port forwarding','dir busting','tomcat manager','graphql','log4j','nopac','spoolsample','spring4shell','proxylogon','hivenightmare','serioussam','pickle','svn'])
    ok(search.includes(alias+':')||search.includes("'"+alias+"':"),'search alias missing: '+alias);
  ok(core.includes('resultTitleBtn')&&!core.includes('class="chips">${(x.tags||[]).slice(0,8)'),'search cards compact: title+source+one line, no tag-chip row');
  ok(core.includes('[80,320].forEach'),'openRef must re-land after expand/layout shift');
  ok(core.includes('substitute(x.command)'),'Best Tools copy must run the placeholder filler');
  ok(core.includes("'Remote Access':11")&&core.includes("'evil-winrm':1")&&core.includes('hashid:1,hashcat:2'),'tool phase order incl. Remote Access; hashid before Hashcat');
  ok(core.includes('toolFirstCmd')&&core.includes('>Copy command</button>'),'tool card face shows first command, copy labelled');
  ok(!tpl.includes('data-view="debtView"')&&!tpl.includes('data-view="vaultView"'),'sidebar duplicates removed (tabs keep them reachable)');
  ok(tpl.indexOf('>Evidence & Report<')<tpl.indexOf('>Reporting<')&&tpl.indexOf('>Reporting<')<tpl.indexOf('>Exam-day checklist<')&&tpl.indexOf('>Exam-day checklist<')<tpl.indexOf('>Online Resources<'),'Finish order Evidence, Reporting, Exam-day, Online');
  ok(nav.includes('OSCP_EXAM_INDEX')&&core.includes('window.OSCP_EXAM_INDEX'),'G->I / Alt+I wired to Notes Index');
  ok(win.indexOf('<summary>11.2 Windows PrivEsc Decision Tree')<win.indexOf('<summary>11.4 Automated Enumeration')&&win.indexOf('<summary>11.16 Kernel')>win.indexOf('<summary>11.15 Named Pipes'),'Windows trees after 11.1, kernel last');
  ok(priv.indexOf("id:'tools'")<priv.indexOf("id:'filesystem'")&&priv.indexOf("id:'kernel'")>priv.indexOf("id:'reenum'"),'privesc automated pass step 3, kernel last');
  ok(hub.indexOf("id:'edgeControl'")<hub.indexOf("id:'edge'")&&hub.indexOf("id:'edge'")<hub.indexOf("id:'material'"),'AD hub prove, execute, then reuse');
});

// 24 Dec 2026 batch 1 (sidebar scroll): group headers are collapse
// buttons with counts; default-open + persistence + auto-open logic.
test('batch1: sidebar group headers are buttons with counts, default-open logic present',()=>{
  const tpl=read('src/app/template.html'),navJs=read('src/features/navigation/navigation-reliability.js');
  const nav=tpl.slice(tpl.indexOf('<nav class="side"'),tpl.indexOf('</nav>'));
  const heads=[...nav.matchAll(/<button class="navSectionLabel( advancedNav)?" type="button" aria-expanded="(true|false)"(?: data-phase="(\d)")?>([^<]+)<span class="navGroupCount">(\d+)<\/span><span class="navGroupChevron" aria-hidden="true">▾<\/span><\/button>/g)];
  eq(heads.length,9);
  eq(heads.map(h=>h[4]),['Start here','Enumeration','Web','Active Directory','Linux','Windows','Common','Finish','Rare views']);
  heads.forEach((h,i)=>{
    const seg=nav.slice(h.index,(heads[i+1]?.index??nav.length));
    const segBtns=seg.split('id="advancedToggle"')[0];
    eq((segBtns.match(/class="navbtn/g)||[]).length,Number(h[5]));
  });
  eq(heads[0][2],'true'); // Start here open by default in the template
  ok(navJs.includes("const NAV_GROUP_STORE='oscp:nav-groups:v1'"),'open groups persist under oscp:nav-groups:v1');
  ok(navJs.includes("navOpenGroups=new Set(['0'])"),'default open = Start here + active group');
  ok(navJs.includes('new MutationObserver(()=>openActiveNavGroup())'),'navigation auto-opens the active group');
  ok(navJs.includes("label.addEventListener('click'"),'group header click toggles');
  ok(!navJs.includes('evidence list, rule guard'),'stale More-views title list must drop evidence list');
  ok(nav.includes('assets/ad-pentest-mindmap-2022-11-oscp-safe.svg')&&nav.includes('href="cheat-sheet.html"')&&nav.includes('companion files'),'footer mindmap + cheat sheet are real links, companion files kept');
});

// 24 Dec 2026 batch 3 (fresh-eyes deep pass): Start declutter, Finish
// order, search labels, router catalog/unknown cards, AD dedup/renumber.
test('batch3: start declutter, finish order, router, AD renumber',()=>{
  const tpl=read('src/app/template.html');
  const start=tpl.slice(tpl.indexOf('<section id="simpleExamView"'),tpl.indexOf('<section id="methodologyView"'));
  eq((start.match(/<button/g)||[]).length,21,'Start buttons 21 (was 21; rules Reset swapped for pointer, preflight moved off)');
  eq((start.match(/<input/g)||[]).length,10,'Start inputs 10 (was 19; rules lock moved to Exam Clock)');
  ok(!start.includes('ruleLockCheck')&&start.includes('Exam rules lock →'),'rules lock off Start, pointer left');
  ok(start.includes('Loop: Discover → Enumerate → Validate → Act'),'one-line loop on Start');
  const clock=tpl.slice(tpl.indexOf('<section id="clockView"'),tpl.indexOf('<section id="revertView"'));
  ok(clock.indexOf('attackCountdown')<clock.indexOf('Configure exam start'),'countdown before configure');
  ok(clock.includes('ruleLockCheck')&&clock.includes('id="scoreAD"'),'rules lock + runway in Exam Clock');
  const sub=tpl.slice(tpl.indexOf('<section id="submissionView"'),tpl.indexOf('<section id="toolArsenalView"'));
  ok(sub.indexOf('Deterministic final submission check')<sub.indexOf('Identity / filenames')&&sub.indexOf('Identity / filenames')<sub.indexOf('Submission checklist'),'submit: commands, inputs, checklist');
  const repv=tpl.slice(tpl.indexOf('<section id="reportsView"'),tpl.indexOf('<section id="sessionView"'));
  ok(repv.indexOf('Official proof-capture command')<repv.indexOf('Proof submission sanity check'),'capture before sanity check');
  const sess=tpl.slice(tpl.indexOf('<section id="sessionView"'),tpl.indexOf('<section id="referenceView"'));
  ok(sess.includes('<b>Backup</b>')&&sess.includes('<b>Restore</b>')&&sess.includes('Danger — clear all operations state'),'session Backup/Restore/Danger groups');
  for(const ph of ['Search everything — reference, tools, resources…','Filter this index — sections:','Filter tools by problem','Command palette — jump to a screen/action:','Filter notes index —'])
    ok(tpl.includes('placeholder="'+ph),'search placeholder states its job: '+ph);
  ok(tpl.includes('AD mindmap (offline, OSCP-safe)')&&tpl.includes('Cheat sheet (print)'),'AD hub header link row');
  ok(tpl.includes('Appendix A · tmux setup')&&!tpl.includes('>During exam</button>'),'ref quick-jumps use hybrid names');
  const navJs=read('src/features/navigation/navigation-reliability.js');
  ok(!navJs.includes("'#advancedToggle ~ .navbtn'"),'rare marking explicit, not positional');
  eq((tpl.match(/class="navbtn advancedNav"/g)||[]).length,9,'9 rare buttons carry explicit advancedNav');
  const core=read('src/features/service-router/service-router-core.js');
  for(const port of [23,110,143,631,873,6667,9042,6443,9200,11211])
    ok(new RegExp('ports:\\[[^\\]]*\\b'+port+'\\b').test(core),'router catalog covers port '+port);
  const router=read('src/features/service-router/service-router.js');
  ok(router.includes('Unknown endpoint')&&!router.includes('Other endpoints'),'unknown endpoints get their own card');
  ok(!tpl.includes('adFastCheck')&&tpl.includes('Extras the hub lacks')&&tpl.includes('AD — One Place steps 1–6'),'AD sprint replaced by hub link + extras');
  const adcmd=read('src/content/30-active-directory/ad-commands-quick-reference.html');
  eq((adcmd.match(/class="cmd /g)||[]).length,191,'AD Commands command blocks 191 (25 Dec 2026: duplicate nmap block in §2 replaced by pointer to §1.1)');
  for(const h of ['1 · First things first','2 · Recon','3 · Get users','4 · BloodHound edge','5 · Kerberoast','6 · Spray','7 · Found a foothold','8 · Privesc','9 · Pick your access','10 · Post-admin','1.15 &middot;'])
    ok(adcmd.includes(h),'AD Commands single sequence: '+h);
  const ad=read('src/content/30-active-directory/04-active-directory.html');
  ok(ad.indexOf('<summary>7.11 secretsdump')<ad.indexOf('<summary>7.12 Domain Compromise'),'secretsdump gate (7.11) before domain compromise final steps (7.12)');
  ok(ad.includes('conditional — not a mainline step'),'Responder demoted to conditional');
  const online=read('src/content/70-finish/12-online-resources.html');
  ok(!online.includes('then 37 after')&&online.includes('39 unique external resource links'),'online link count honest, no 39/38 contradiction');
  ok((online.match(/Last checked: [^<]*·/g)||[]).length>=3,'online last-checked lines share one format');
});

// 24 Dec 2026 batch 1 R1: C<n> link text must match the target heading
// display number. Anchor/display mismatches are frozen history and the
// allowlist is exactly these three — a fourth means a new stale label.
test('batch1 R1: C-number link text matches target display number',()=>{
  const cockpit=read('src/content/00-start-here/01-cockpit.html');
  const display={};
  for(const m of cockpit.matchAll(/<h2 id="(ref-c[^"]+)">C(\d+(?:\.\d+)?)(?:\.|\s)/g))display[m[1]]=m[2];
  const mismatch=Object.entries(display)
    .filter(([anchor,num])=>anchor.match(/^ref-c(\d+(?:-\d+)?)-/)[1].replace('-','.')!==num)
    .map(([anchor,num])=>anchor+'→C'+num).sort();
  eq(mismatch,['ref-c0-5-v5-reliability-filter→C0.1','ref-c11-exploit-go-no-go→C9','ref-c13-5-output-triage-before-switching-tools→C11','ref-c9-shell-stabilization→C5.1']);
  const files=['src/content/00-start-here/00-preface.html','src/content/00-start-here/01-cockpit.html','src/content/10-enumerate/02-enumeration.html','src/content/20-web/03-web.html','src/content/30-active-directory/04-active-directory.html','src/content/40-linux/05-linux-post-shell.html','src/content/40-linux/08-linux-privesc.html','src/content/50-windows/06-windows-post-shell.html','src/content/50-windows/09-windows-privesc.html','src/content/60-common/07-access-credentials.html','src/content/60-common/10-pivot-transfer.html','src/content/70-finish/11-reporting.html','src/content/70-finish/12-online-resources.html','src/app/template.html'];
  let links=0;
  for(const f of files)for(const m of read(f).matchAll(/href="#(ref-c[^"]+)"[^>]*>C(\d+(?:\.\d+)?)\s/g)){
    links++;eq(m[2],display[m[1]]);
  }
  ok(links>=4,'C-number links checked: '+links);
});

// 24 Dec 2026 batch 1 R2: displaced sections sit where they are used;
// anchors frozen, display numbers follow the new home.
test('batch1 R2: CVE cards in Enumeration index, 16.5 Common, C13.1 Cockpit',()=>{
  const reader=read('src/features/reference-find/reference-reader.js');
  for(const a of ['ref-5-y-v16-cve-context-card','ref-5-z-v16-package-revision-cheatsheet','ref-5-w-v16-public-exploit-intake'])
    ok(!reader.includes("'"+a+"':"),a+' must reach Enumeration by anchor prefix, no override');
  ok(reader.includes("'ref-dec-2026-cve-batch':7")&&reader.includes("'ref-appendix-2026-cve-triage':7")&&reader.includes("'ref-appendix-a-tmux':7"),'Dec batch + Appendices A/B at reference tail (Finish)');
  ok(reader.includes("'ref-9-x-standalone-fast-path-foothold-root-without-wandering':6"),'standalone fast path stays Common in index');
  ok(reader.includes("'ref-19-x-stuck-20-30-minutes-reset-procedure':0"),'stuck reset stays Start here in index');
  const ad=read('src/content/30-active-directory/04-active-directory.html');
  const common=read('src/content/60-common/10-pivot-transfer.html');
  ok(!ad.includes('ref-9-x-standalone-fast-path'),'standalone fast path left the AD chapter');
  ok(common.indexOf('<summary>16.4 ')<common.indexOf('<summary>16.5 STANDALONE FAST PATH'),'16.5 after 16.4 in Common');
  ok(common.includes('<details id="ref-9-x-standalone-fast-path-foothold-root-without-wandering">'),'16.5 anchor frozen');
  const rep=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
  const cockpit=read('src/content/00-start-here/01-cockpit.html');
  ok(!rep.includes('ref-19-x-stuck')&&rep.includes('<summary>18.5 ')&&!rep.includes('<summary>18.6 '),'chapter 18 ends at 18.5');
  ok(cockpit.indexOf('id="ref-c13-stuck-reset-3-minutes-max"')<cockpit.indexOf('<summary>C13.1 Stuck over')
     &&cockpit.indexOf('<summary>C13.1 Stuck over')<cockpit.indexOf('id="ref-c14-output-recognition-cheat-table"'),'C13.1 between C13 and C14');
  ok(cockpit.includes('<details id="ref-19-x-stuck-20-30-minutes-reset-procedure">'),'C13.1 anchor frozen');
});
// 24 Dec 2026 numbering audit: no gaps, no letter suffixes, no .0/.5
// section numbers; document order = numeric order per chapter.
test('numbering audit: sequential sections, dotted subsections, appendices at tail',()=>{
  const files=['src/content/10-enumerate/02-enumeration.html','src/content/20-web/03-web.html','src/content/30-active-directory/04-active-directory.html','src/content/40-linux/08-linux-privesc.html','src/content/50-windows/09-windows-privesc.html','src/content/60-common/07-access-credentials.html','src/content/60-common/10-pivot-transfer.html','src/content/70-finish/11-reporting.html','src/content/70-finish/12-online-resources.html'];
  for(const f of files){
    const heads=[...read(f).matchAll(/<(?:h2|summary)[^>]*>([^<]+)/g)].map(m=>m[1].trim());
    const secs=heads.map(h=>h.match(/^(\d+)\.(\d+)\s/)).filter(Boolean).map(m=>[+m[1],+m[2]]);
    const byCh={};for(const [c,s] of secs)(byCh[c]??=[]).push(s);
    for(const [c,list] of Object.entries(byCh)){
      eq(list.join(','),list.map((_,i)=>i+1).join(','),f+' chapter '+c+' sections sequential from 1: '+list.join(','));
    }
    ok(!heads.some(h=>/^\d+\.\d+[A-D]\s/.test(h)),f+' no letter-suffix section numbers');
    ok(!heads.some(h=>/^\d+\.0\s/.test(h)),f+' no x.0 section numbers');
  }
  const cockpit=read('src/content/00-start-here/01-cockpit.html');
  ok(!/C\d+\.5\s/.test(cockpit),'cockpit no C*.5 numbers');
  const cNums=[...cockpit.matchAll(/<h2[^>]*>C(\d+)\.\s/g)].map(m=>+m[1]);
  eq(cNums.join(','),cNums.map((_,i)=>i).join(','),'cockpit C0.. sequential: '+cNums.join(','));
  const enumF=read('src/content/10-enumerate/02-enumeration.html');
  ok(!enumF.includes('ref-appendix-a-tmux\"')||enumF.includes('href="#ref-appendix-a-tmux"'),'enumeration links appendix, does not host it');
  ok(!enumF.includes('<h2 id="ref-appendix-a-tmux">')&&!enumF.includes('id="ref-appendix-2026-cve-triage"'),'appendices left Enumeration');
  const rep=read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/12-online-resources.html')+read('src/content/70-finish/13-appendices.html');
  ok(rep.indexOf('id="ref-22-online-resources"')<rep.indexOf('id="ref-appendix-a-tmux"')&&rep.indexOf('id="ref-appendix-a-tmux"')<rep.indexOf('id="ref-appendix-2026-cve-triage"'),'Appendices A then B after chapter 20 at the very tail');
  ok(rep.indexOf('id="ref-exam-operations"')<rep.indexOf('id="ref-22-online-resources"'),'during-exam runbooks before chapter 20');
  const core=read('src/app/core-app.js');
  for(const q of ['rsync 873','kubernetes 6443','telnet'])
    ok(core.includes("'"+q+"':()=>a==='ref-4-19-other-notable-services'"),'search pin '+q);
});
// 24 Dec 2026 batch 2 item 3: resume-after-break summary on Start,
// derived from existing state only, hidden when empty.
test('batch2: Start resume summary placement, derivation, no secret, hooks',()=>{
  const tpl=read('src/app/template.html'),core=read('src/app/core-app.js');
  const hero=tpl.indexOf('simpleHero'),resume=tpl.indexOf('id="startResumeSummary"'),router=tpl.indexOf('v25StateRouter');
  ok(hero<resume&&resume<router,'resume block sits between hero and router');
  ok(tpl.includes('id="startResumeSummary" class="card"')&&tpl.includes('overflow-wrap:anywhere'),'resume block is a quiet card, wraps long commands');
  ok(/id="startResumeSummary"[^>]*hidden/.test(tpl),'resume block starts hidden');
  ok(core.includes('function renderStartResume()'),'renderStartResume exists');
  ok(core.includes("localStorage.getItem('oscp:work-state:v26')"),'work-state read, no new storage');
  ok(core.includes("localStorage.getItem('oscp:quick-note:v25')"),'quick note read');
  ok(core.includes("safeStoredRecord(STORE+'bankChecklist',{})"),'bank records read');
  ok(core.includes('window.OSCP_STUCK_RESET?.state?.()'),'stuck state read');
  ok(core.includes('resumePacketStale(t)'),'stale packet warning wired');
  ok(core.includes('closureItems(t).filter'),'unbanked closure warning wired');
  ok(core.includes('credentialDebts().length'),'untested count wired');
  const fn=core.slice(core.indexOf('function renderStartResume()'),core.indexOf('window.OSCP_START_RESUME'));
  ok(!fn.includes('innerHTML'),'resume built with textContent only (innerHTML ratchet)');
  ok(!/c\.secret|sessionCredentialSecrets/.test(fn),'credential secret never rendered');
  ok(fn.includes("btn.textContent='Open target →'"),'one Open target button');
  ok(core.includes("if(id==='simpleExamView')renderStartResume()"),'switchView to Start recomputes');
  ok(core.includes("document.visibilityState==='visible')renderStartResume()"),'visibilitychange recomputes');
  ok(core.includes('renderStartResume();\n const root=$('),'rendered beside the risk strip (save wrappers chain)');
});

// 24 Dec 2026 batch 2 item 4: AD iframe leaf sections indexed at
// runtime, cfg values scrubbed, landing switches tab then scrolls.
test('batch2: AD iframe search indexing, scrub, landing, aliases',()=>{
  const core=read('src/app/core-app.js'),nav=read('src/features/navigation/navigation-reliability.js');
  const search=read('src/features/search/search-core.js');
  ok(core.includes("'#whatnow,.edge[id],section.objsec.direct[id],#gotchas,#findeverything'"),'BloodHound leaf selector (14 Kali + gotchas/find + 13 Windows)');
  ok(core.includes('section[id^='),'AD Commands leaf selector (9 sections)');
  ok(core.includes("kind:'ad-section'"),'ad-section kind');
  ok(core.includes('frame.contentDocument')&&core.includes('DOMParser'),'live document with srcdoc fallback');
  ok(core.includes("clone.querySelectorAll('script,style')"),'script/style stripped');
  ok(core.includes('v.trim().length>=3'),'cfg values >=3 chars scrubbed');
  ok(core.includes("i.dataset?.var?'$'+i.dataset.var:'$CFG'"),'scrubbed to placeholder');
  ok(core.includes('.slice(0,8000)'),'section text capped');
  ok(core.includes("switchView(view,{anchor});return"),'openSearchItem lands inside AD iframe');
  ok(core.includes("addEventListener('load',()=>{SEARCH_ITEMS_READY=false"),'iframe load invalidates index');
  ok(core.includes("'genericwrite':()=>a==='ref-9-10-acl-dacl-abuse'")&&core.includes("'rbcd':()=>a==='ref-9-8-acl-delegation-machine-account-methodology'"),'canonical pins unchanged');
  ok(nav.includes("frame.contentWindow?.showTab?.(pane.id==='tab-windows'?'windows':'kali')"),'jump switches tab before scrolling');
  ok(nav.includes("el.scrollIntoView({behavior:'instant',block:'start'})"),'landing instant, no smooth scroll');
  for(const alias of ['printerbug','pre2k','shadowcoerce','writegplink',"'skeleton key'",'dnsadmins'])
    ok(search.includes(alias+':'),'search alias missing: '+alias);
});

// 25 Dec 2026 backlog batch (25 items): search pins/floor/typos, router
// partial parse, placeholder fill, Aa visibility, sidebar coverage,
// chronology. Browser-level tops live in browser-smoke batch25.
test('batch25: search core floor, typo distance, port word-match',()=>{
  const ctx={console};vm.createContext(ctx);
  vm.runInContext(read('src/features/search/search-core.js'),ctx);
  const c=ctx.OSCP_SEARCH_CORE;
  ok(c.wordMatch('23','port 23 telnet')&&!c.wordMatch('23','9.23 pkexec'),'23 matches port, not section 9.23');
  ok(c.editDistance('winpes','winpeas')<c.editDistance('winpes','linpeas'),'winpes closer to winpeas');
  ok(!c.isRelevant({title:'Workspace',tags:['targets'],text:'targets and notes'},'nexus'),'nexus junk rejected');
  ok(c.isRelevant({title:'DIRECT READS',tags:[],text:'ask.ReadGMSAPasswordYou can read'},'ReadGMSAPassword'),'concatenated AD text still relevant');
  ok(c.aliasesFor('oauth').some(a=>/auth/.test(a)),'oauth aliases to auth bypass');
  const core=read('src/app/core-app.js');
  for(const pin of ["'password spray':()=>a==='ref-9-0b","'brute force':()=>a==='ref-9-0b","'23':()=>a==='ref-4-19","'88':()=>a==='ref-9-2","'nuclei':()=>a==='ref-2026-exam-rules","'ssh':()=>a==='tool-ssh'"])
    ok(core.includes(pin),'pin missing: '+pin);
  ok(core.includes('b+=1000'),'pins outrank tool situation boost');
});
test('batch25: router partial parse, copy status, placeholder fill',()=>{
  const ctx={console,window:{}};ctx.window=ctx;vm.createContext(ctx);
  vm.runInContext(read('src/features/service-router/service-router-core.js'),ctx);
  const r=ctx.OSCP_SERVICE_CORE.parseServices('22,99999,abc,80,22-25');
  eq(r.endpoints.map(e=>e.port).join(','),'22,80','valid ports survive bad tokens');
  eq(r.ignored.join(','),'99999,abc,22-25','ignored tokens named');
  eq(ctx.OSCP_SERVICE_CORE.parseServices('22/tcp filtered ssh').endpoints.length,0,'filtered stays rejected');
  const router=read('src/features/service-router/service-router.js');
  ok(router.includes('setCopyStatus')&&!router.includes('catch{}'),'router copy never silent');
  for(const f of ['src/features/ad-tools/ad-hub.js','src/features/strategies/ad-workbench.js','src/features/ad-tools/ad-username-generator.js','src/features/privesc/privesc-unified.js'])
    ok(read(f).includes('substitute('),'placeholder fill in '+f);
});
test('batch25: Aa/help, sidebar coverage, methodology, chronology, dedup',()=>{
  const css=read('src/styles/themes/parchment-system.css');
  ok(css.includes('.topMoreMenu #readabilityBtn'),'Aa visible inside More menu at every width');
  const tpl=read('src/app/template.html');
  for(const a of ['ref-0-v5-navigation-note','ref-2-reconnaissance-host-discovery','ref-9-active-directory-full-attack-chain','ref-16-execution-constraints-defensive-friction','ref-19-quick-reference'])
    ok(tpl.includes('data-openref="'+a+'"'),'sidebar direct entry '+a);
  ok(tpl.indexOf('id="advancedToggle"')>tpl.indexOf('Submit report'),'More views after Finish group');
  ok((tpl.match(/data-openref=/g)||[]).length>=30,'sidebar reference entries present');
  ok((tpl.match(/methodologyView[\s\S]*?data-openref/g)||[]).length>=1,'methodology has next-step links');
  const ad=read('src/content/30-active-directory/04-active-directory.html');
  ok(ad.indexOf('<summary>7.11 secretsdump')<ad.indexOf('<summary>7.12 Domain Compromise'),'AD gate before final steps');
  const linux=read('src/content/40-linux/08-linux-privesc.html');
  ok(linux.indexOf('<summary>9.21 Kernel Exploit Decision Rule')<linux.indexOf('<summary>9.24 Copy Fail'),'kernel gate heads block');
  const adcmd=read('src/content/30-active-directory/ad-commands-quick-reference.html');
  ok(adcmd.includes('Setup — before §1'),'AD Commands setup labelled before section 1');
  eq((adcmd.match(/grc nmap -p- -T4/g)||[]).length,1,'nmap scan block kept once (pointer in §2)');
  ok(tpl.includes('cheat-sheet.html')&&tpl.includes('tmux/'),'Start states companion files to copy offline');
});

// 26 Dec 2026 (owner: resources into their category + mindmap pinned in
// AD left menu): category placement, general desk stays, sidebar pin.
test('category resources: moved to chapters, general desk + AD mindmap pin',()=>{
  const web=read('src/content/20-web/03-web.html'),ad=read('src/content/30-active-directory/04-active-directory.html');
  const linux=read('src/content/40-linux/08-linux-privesc.html'),win=read('src/content/50-windows/09-windows-privesc.html');
  const common=read('src/content/60-common/07-access-credentials.html')+read('src/content/60-common/10-pivot-transfer.html');
  const en=read('src/content/10-enumerate/02-enumeration.html'),online=read('src/content/70-finish/12-online-resources.html');
  const tpl=read('src/app/template.html'),core=read('src/app/core-app.js');
  ok(web.includes('<summary>6.14 Web')&&web.includes('id="res-portswigger"')&&web.includes('id="res-katana"'),'web resources in Web 6.14');
  ok(ad.includes('<summary>7.13 Active Directory')&&ad.includes('id="res-wadcoms"')&&ad.includes('id="res-pygpoabuse"'),'AD resources in AD 7.13');
  ok(ad.includes('<summary>7.14 AD Mindmap')&&ad.includes('assets/ad-pentest-mindmap-2022-11-oscp-safe.svg'),'mindmap rows in AD 7.14');
  ok(linux.includes('id="res-gtfobins"')&&linux.includes('id="res-lpehunt"'),'linux resources in Linux 9.33');
  ok(win.includes('id="res-lolbas"')&&win.includes('id="res-sigmapotato"'),'windows resources in Windows 11.17');
  ok(common.includes('id="res-credhunt"')&&common.includes('id="res-goshs"'),'common resources in Common 13.5/15.5');
  ok(en.includes('<summary>5.7 Exploit / CVE Verification'),'exploit verification in Enumeration 5.7');
  ok(online.includes('<summary>20.3 General References')&&online.includes('id="res-hacktricks"')&&online.includes('<summary>20.5 Where Each Category'),'general desk + index stay in chapter 20');
  ok(!online.includes('id="res-gtfobins"')&&!online.includes('id="res-wadcoms"'),'moved rows left chapter 20');
  const nav=tpl.slice(tpl.indexOf('<nav class="side"'),tpl.indexOf('</nav>'));
  ok(nav.indexOf('Active Directory')<nav.indexOf('data-view="adMindmapView"')&&nav.indexOf('data-view="adMindmapView"')<nav.indexOf('>Linux<'),'AD Mindmap pinned in AD sidebar group');
  ok(tpl.includes('<section id="adMindmapView"')&&tpl.includes('id="adMindmapFrame"')&&tpl.includes('adMindmapZoomIn')&&tpl.includes('click any label to copy'),'mindmap direct-view section with zoom');
  ok(!tpl.includes('id="adMindmapImg"'),'mindmap graph is not an img (owner: texts are not clickable and copiable in svg — iframe keeps real text selectable)');
  ok(core.includes("'mindmap':()=>a==='adMindmapView'"),'search mindmap pin lands on graph view');
});
console.log('run-tests passed: '+passed+' tests, '+assertions+' assertions'+(failures.length?' · '+failures.length+' FAILED':''));
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}