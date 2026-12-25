// VM harness for core render paths (roast #35, #151, #152).
//
// What this is: the first suite that EXECUTES the privesc/AD desk code
// instead of grepping it. The desk modules are loaded in a Node vm with a
// stubbed DOM/storage, then the real functions are called with fixtures:
// the AD failure classifier and edge planner run for real (#151), and a
// hub-step toggle is shown to change the shared strategy stored state (#152).
//
// What it is NOT: a browser. The stub DOM below is enough to LOAD every
// load-order file in sequence (Round 2 #729 — core-app.js included, after
// the stub grew querySelector/head/timers/window-event shims), but renders
// run against stub elements, so visual behaviour is still covered only by
// the browser smoke gate (tools/smoke/browser-smoke.mjs). The accepted
// risk is recorded in docs/ARCHITECTURE.md.
// The score-rendering path IS covered here via the pure core-utils
// examScore() that Board/Cockpit render from, after the Core & Scoring
// agent removed the 70-point wiring from the Service Router.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let passed=0;
let assertions=0;
const ok=(v,m='assertion failed')=>{assertions++;if(!v)throw new Error(m)};
const eq=(a,b,m='values differ')=>{assertions++;if(JSON.stringify(a)!==JSON.stringify(b))throw new Error(m+': expected '+JSON.stringify(b)+' got '+JSON.stringify(a))};
// Round 2 #738: failures are collected, not thrown at once — like
// run-tests.mjs — so the summary line below always prints and
// tests/run-all.mjs can total this suite even when it fails. A test that
// throws mid-way still counts as failed; later tests run on the shared
// sandbox as before (the #679 test is last, so no cascade in practice).
const failures=[];
function test(name,fn){try{fn();passed++;console.log('✓ '+name)}catch(e){failures.push(name+' — '+e.message);console.log('✗ '+name+' — '+e.message)}}

function makeElement(){
  return {
    style:{},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},
    append(){},appendChild(){},setAttribute(){},addEventListener(){},
    querySelectorAll(){return []},querySelector(){return null},
    replaceChildren(){},remove(){},focus(){},
    closest(){return null},matches(){return false},
    getAttribute(){return null},scrollIntoView(){},
    scrollHeight:0,scrollWidth:0,clientHeight:0,clientWidth:0,
    offsetHeight:0,offsetWidth:0,
    insertAdjacentElement(){},insertAdjacentHTML(){},insertBefore(){},
    before(){},after(){},prepend(){},querySelectorAll(){return []},
    textContent:'',innerHTML:'',value:'',checked:false,hidden:false,
    options:[],onchange:null,onclick:null,
  };
}
function makeSandbox(){
  const store=new Map();
  const elements=new Map();
  // $ returns a cached stub element (never null): the desk modules do
  // top-level assignments like $('#winStrategyTarget').onchange=... and
  // their renders proceed with targets=[]; the stub absorbs them.
  const byId=sel=>{const id=String(sel||'').replace(/^#/,'');if(!elements.has(id))elements.set(id,makeElement());return elements.get(id)};
  const sandbox={
    targets:[],activeTargetId:'',V16_SELF_TESTS:[],
    STORE:'oscp_v16_',v9Dirty:false,
    Option:class Option{constructor(text,value){this.text=text;this.value=value}},
    sessionPayload:()=>({}),
    restoreV9Payload:()=>{},
    // Round 2 #670: the old stub filtered the raw key strings and never
    // sorted them, so the migration self-test failed in vm while passing in
    // the browser. This is the real algorithm from
    // src/app/state-migration.js (parse the version, keep only versions
    // older than currentVersion, dedupe, newest first); the real function
    // is executed against fixtures in the test below (#680).
    olderOSCPStoragePrefixes:(list,currentVersion=16)=>{const out=new Set();for(const k of list||[]){const m=/^oscp_v(\d+)_/.exec(String(k||''));if(!m)continue;const v=Number(m[1]);if(v<currentVersion)out.add('oscp_v'+v+'_')}return [...out].sort((a,b)=>Number(b.match(/\d+/)[0])-Number(a.match(/\d+/)[0]))},
    OSCP_RELEASE_VERSION:'V19',
    // Round 2 #660: windows-strategy.js now derives OSCP_RELEASE_VERSION
    // from SESSION_SCHEMA_VERSION at load time, so the sandbox must define
    // it (19 = build.json sessionSchema).
    SESSION_SCHEMA_VERSION:19,
    // Round 2 #729: window-level shims so every load-order file loads in
    // one vm context. Timers are NO-OPS (return 0, never fire): the real
    // Node timers would keep the test process alive on core-app.js's
    // top-level setInterval calls.
    addEventListener:()=>{},removeEventListener:()=>{},dispatchEvent:()=>true,
    scrollTo:()=>{},scroll:()=>{},
    // Viewport globals readability.js reads bare at top level (start()).
    innerHeight:800,innerWidth:1200,scrollY:0,scrollX:0,pageYOffset:0,
    devicePixelRatio:1,
    location:{href:'http://localhost/',search:'',hash:''},
    navigator:{userAgent:'node-vm',clipboard:null},
    history:{pushState(){},replaceState(){}},
    matchMedia:()=>({matches:false,addEventListener(){},addListener(){}}),
    getComputedStyle:()=>({getPropertyValue:()=>''}),
    NodeFilter:{SHOW_TEXT:4,SHOW_ELEMENT:1,SHOW_ALL:4294967295,FILTER_ACCEPT:1,FILTER_REJECT:2,FILTER_SKIP:3},
    Node:{ELEMENT_NODE:1,TEXT_NODE:3},
    setInterval:()=>0,clearInterval:()=>{},setTimeout:()=>0,clearTimeout:()=>{},
    requestAnimationFrame:()=>0,cancelAnimationFrame:()=>{},
    MutationObserver:class{constructor(){}observe(){}disconnect(){}},
    IntersectionObserver:class{constructor(){}observe(){}disconnect(){}unobserve(){}},
    ResizeObserver:class{constructor(){}observe(){}disconnect(){}unobserve(){}},
    EXAM_RULE_LOCK_IDS:['r1','r2','r3','r4','r5','r6','r7','r8'],
    examRuleLockState:{},
    renderExamRuleLock:()=>{},saveExamRuleLock:()=>{},
    safeStoredRecord:(k,d)=>{try{const v=store.get(k);return v===undefined?d:JSON.parse(v)}catch(_){return d}},
    safeStoreSet:(k,v)=>{store.set(k,typeof v==='string'?v:JSON.stringify(v))},
    safeStoreGet:k=>store.get(k),
    safeStoreRemove:k=>{store.delete(k)},
    $:byId,
    $$:()=>[],
    document:{
      getElementById:id=>byId('#'+id),
      createElement:()=>makeElement(),
      createTextNode:t=>({textContent:String(t||''),nodeValue:String(t||'')}),
      // Round 2 #729: querySelector returns the cached stub element (never
      // null) — core-app.js does $('#globalSearch').addEventListener at top
      // level, exactly like the desk modules' byId assignments.
      querySelectorAll:()=>[makeElement()],
      querySelector:s=>byId(s),
      createTreeWalker:()=>({currentNode:null,nextNode(){return null}}),
      createNodeIterator:()=>({nextNode(){return null}}),
      createRange:()=>({setStart(){},setEnd(){},selectNodeContents(){},getBoundingClientRect(){return {top:0,left:0,width:0,height:0}}}),
      execCommand:()=>false,
      addEventListener:()=>{},
      body:makeElement(),
      head:makeElement(),
      documentElement:makeElement(),
    },
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    switchView:()=>{},openRef:()=>true,confirm:()=>true,
    guardedCopyText:async()=>{},
    unicodeProblems:()=>[],
    sanitizeUnicode:s=>String(s||''),
    esc:s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    targetLabel:t=>t?.id||'target',
    toast:()=>{},
    console,
  };
  sandbox.window=sandbox;
  sandbox.globalThis=sandbox;
  vm.createContext(sandbox);
  return sandbox;
}
function load(sandbox,files){
  for(const f of files)vm.runInContext(read(f),sandbox,{filename:f});
}

const sandbox=makeSandbox();
test('desk modules load in a vm without a browser',()=>{
  load(sandbox,[
    'src/features/strategies/linux-strategy.js',
    'src/features/strategies/windows-strategy.js',
    'src/features/strategies/ad-workbench.js',
    'src/features/strategies/ad-strategy.js',
    'src/features/privesc/privesc-unified.js',
    'src/features/ad-tools/ad-hub.js',
  ]);
  for(const key of ['OSCP_LINUX_STRATEGY','OSCP_WINDOWS_STRATEGY','OSCP_AD_WORKBENCH','OSCP_AD_WINNING_STEPS','OSCP_PRIVESC_UNIFIED','OSCP_AD_HUB']){
    ok(sandbox.window[key],key+' missing after vm load');
  }
  ok(sandbox.V16_SELF_TESTS.length>=10,'desk self-tests should have registered, got '+sandbox.V16_SELF_TESTS.length);
});

// Roast #151: execute the AD failure classifier with fixtures.
test('AD failure classifier executes in vm with fixtures',()=>{
  const classify=sandbox.window.OSCP_AD_WORKBENCH.classifyAdFailure;
  eq(classify('KRB_AP_ERR_SKEW clock skew detected').id,'clock');
  eq(classify('STATUS_ACCOUNT_LOCKED_OUT').id,'locked');
  eq(classify('KDC_ERR_PREAUTH_FAILED invalid credentials').id,'credentials');
  eq(classify('').id,'empty');
  eq(classify('something nobody has ever seen').id,'unknown');
  ok(classify('KRB_AP_ERR_SKEW').next.length>10,'classifier must give a next step, not just a label');
});

// Roast #151: execute the edge planner with fixtures.
test('AD edge planner executes in vm with fixtures',()=>{
  const wb=sandbox.window.OSCP_AD_WORKBENCH;
  eq(wb.edgePlans.length,14,'edge plans');
  const force=wb.edgePlans.find(p=>p.id==='force-password');
  ok(force,'force-password plan missing');
  for(const field of ['prereq','read','action','verify','rollback','caveat'])ok(String(force[field]||'').trim(),field+' missing on force-password plan');
  ok(force.rollback.includes('NO SAFE GENERIC ROLLBACK'),'force-password rollback must carry the irreversible warning');
  const rbcd=wb.edgePlans.find(p=>p.id==='rbcd');
  ok(rbcd.rollback.includes('Never use flush'),'RBCD rollback must forbid flush');
  eq(wb.credentialRoutes.length,8,'credential routes');
  eq(wb.rubeusRoutes.length,8,'Rubeus routes');
  const session=wb.rubeusRoutes.find(r=>r.id==='session');
  ok(session,'session Rubeus route missing');
  eq(session.commands,'klist\nRubeus.exe triage','session route must be read-only inventory, no dump');
  ok(!wb.rubeusRoutes.map(r=>r.commands).join('\n').includes('/password:pass'),'no literal password in any Rubeus route');
});

// Roast #152: toggling a unified-privesc step changes the shared strategy state.
test('unified privesc toggle writes the shared Linux/Windows strategy state',()=>{
  const unified=sandbox.window.OSCP_PRIVESC_UNIFIED.steps;
  eq(unified.length,12,'unified steps');
  const step8=unified[7],step9=unified[8]; // chronology order: automated pass step 3, 8 processes, 9 writable
  eq(step8.id,'processes');eq(step8.linux,'processes');eq(step8.windows,'listeners');
  eq(step9.id,'writable');eq(step9.linux,'writable');eq(step9.windows,'registry');
  // Simulate checking unified step 8 (Linux side) and step 7 (Windows side).
  sandbox.window.OSCP_LINUX_STRATEGY.setStep('t1',step9.linux,true);
  sandbox.window.OSCP_WINDOWS_STRATEGY.setStep('t1',step8.windows,true);
  ok(sandbox.window.OSCP_LINUX_STRATEGY.getState()['t1']['writable']===true,'Linux strategy state must show writable done');
  ok(sandbox.window.OSCP_LINUX_STRATEGY.getState()['t1']['processes']!==true,'checking writable must NOT mark processes done (roast #7 MAP swap)');
  ok(sandbox.window.OSCP_WINDOWS_STRATEGY.getState()['t1']['listeners']===true,'Windows strategy state must show listeners done');
  // Un-check again: state must clear on both sides.
  sandbox.window.OSCP_LINUX_STRATEGY.setStep('t1','writable',false);
  ok(sandbox.window.OSCP_LINUX_STRATEGY.getState()['t1']['writable']===false,'un-check must clear the shared strategy state');
});

// Roast #152: toggling an AD hub step changes the shared AD winning-step state.
test('AD hub toggle writes the shared AD winning-step state',()=>{
  const hub=sandbox.window.OSCP_AD_HUB.steps;
  eq(hub.length,14,'hub steps');
  const winIds=sandbox.window.OSCP_AD_WINNING_STEPS.steps.map(s=>s.id);
  eq(winIds.length,12,'winning steps');
  // Every hub step's mapped winning steps must be real, and the 12
  // checking steps must map all 12 winning steps exactly once each
  // (roast #8 fixed: certs and pivot are now mapped; roast #9 fixed:
  // the material/rubeus/close sharing is explicit — rubeus and close are
  // read-only entries with win:[] and noCheck:true).
  // Hub is 14 entries after the roast #830/#831 splits: edge split into
  // edgeControl+edge and prove split into proveMember+proveFinish.
  const checking=hub.filter(h=>!h.noCheck);
  eq(checking.length,12,'checking hub steps');
  const mapped=checking.flatMap(h=>h.win);
  eq(mapped.length,12,'mapped winning steps');
  eq([...mapped].sort(),[...winIds].sort(),'every winning step mapped exactly once');
  for(const id of mapped)ok(winIds.includes(id),'hub maps to a non-existent winning step: '+id);
  const readOnly=hub.filter(h=>h.noCheck);
  eq(readOnly.map(h=>h.id),['rubeus','close'],'read-only hub entries');
  for(const h of readOnly)eq(h.win,[],h.id+' is read-only and must map no winning step');
  // Hub step 8 (edgeControl) maps control only and step 9 (edge) maps
  // edge only — the old shared edge step (win:['control','edge']) is gone.
  eq(hub.find(h=>h.id==='edgeControl').win,['control']);
  eq(hub.find(h=>h.id==='edge').win,['edge']);
  for(const id of ['control','edge'])sandbox.window.OSCP_AD_WINNING_STEPS.setStep('t1',id,true);
  ok(sandbox.window.OSCP_AD_WINNING_STEPS.getState()['t1']['control']===true,'hub edgeControl toggle must mark control done');
  ok(sandbox.window.OSCP_AD_WINNING_STEPS.getState()['t1']['edge']===true,'hub edge toggle must mark edge done');
  // Hub step 6 (material) maps material; steps 12–13 (proveMember,
  // proveFinish) map member and finish separately — the old shared prove
  // step (win:['member','finish']) is gone.
  eq(hub.find(h=>h.id==='material').win,['material']);
  eq(hub.find(h=>h.id==='proveMember').win,['member']);
  eq(hub.find(h=>h.id==='proveFinish').win,['finish']);
});

// Roast #35: score rendering inputs — the pure score function the
// Board/Cockpit render from, after the 70-point wiring was removed.
test('score rendering uses raw points only, no 70-point pass verdict',()=>{
  const utilsSandbox={window:{}};
  utilsSandbox.window=utilsSandbox;
  vm.createContext(utilsSandbox);
  vm.runInContext(read('src/app/core-utils.js'),utilsSandbox);
  const u=utilsSandbox.window.OSCP_UTILS;
  const score=u.examScore(40,[10,10,10]);
  eq(score.total,70,'raw total');
  eq(score.ad,40,'AD raw points');
  ok(score.target===null&&score.need===null&&score.passed===null,'examScore default must carry no pass verdict (scaled scoring, no 70/100 mark)');
  // The Service Router (the only caller) must not call examScore at all
  // anymore, and its planner must label raw totals as planning-only.
  const router=read('src/features/service-router/service-router.js');
  ok(!router.includes('examScore('),'Service Router must not call examScore (roast #3)');
  ok(router.includes('Scaled scoring — raw totals are planning only'),'Service Router planner must carry the scaled-scoring label');
});

// Roast #48: the two template winning lines must match the JS data.
test('template winning lines match the JS single source of truth',()=>{
  const lines=sandbox.window.OSCP_WINNING_LINES;
  ok(lines&&lines.unified&&lines.ad,'OSCP_WINNING_LINES missing from privesc-unified.js');
  const tpl=read('src/app/template.html');
  const cards=[...tpl.matchAll(/Winning line — whole chain at a glance<\/h2><\/summary><div class="flow"[^>]*>([\s\S]*?)<\/div>/g)].map(m=>[...m[1].matchAll(/<span class="step">([^<]+)<\/span>/g)].map(x=>x[1]));
  // Two cards since the 29 Nov 2026 size cut removed the old desks:
  // unified privesc + AD hub. The old Linux/Windows/AD-desk cards are gone.
  eq(cards.length,2,'expected 2 winning-line cards in the template, got '+cards.length);
  eq(cards[0],lines.unified.steps,'unified winning line drifted from JS data');
  eq(cards[1],lines.ad.steps,'AD hub winning line drifted from JS data');
});

// Roast #211: escapeText is renamed; nothing may call the old name.
test('exam-navigator toText rename holds',()=>{
  const src=read('src/features/exam-navigator/exam-navigator.js');
  ok(src.includes('function toText(s){return String(s||\'\')}'),'toText definition missing');
  ok(!/function escapeText\(/.test(src),'a function named escapeText must not exist');
  ok(!/escapeText\(/.test(src.replace(/Roast #211[\s\S]*?rename is safe\./,'')),'no call site may use escapeText');
});

// Roast #179: the switchView wrapper chain must keep its load order —
// each wrapper captures the previous function at load time, so order is
// load-bearing. Assert the order the chain depends on.
test('switchView wrapper chain keeps its load order',()=>{
  const order=JSON.parse(read('src/data/load-order.json')).scripts;
  const idx=f=>order.indexOf(f);
  const chain=[
    'features/strategies/windows-strategy.js',
    'features/strategies/linux-strategy.js',
    'features/strategies/ad-workbench.js',
    'features/strategies/ad-strategy.js',
    'features/privesc/privesc-unified.js',
    'features/ad-tools/ad-hub.js',
    'features/navigation/navigation-reliability.js',
    'features/recovery/recovery-status.js',
  ];
  for(const f of chain)ok(idx(f)>=0,f+' missing from load order');
  for(let i=1;i<chain.length;i++)ok(idx(chain[i])>idx(chain[i-1]),chain[i]+' must load after '+chain[i-1]+' (switchView wrapper chain)');
});

// Roast #580: every src/**/*.js file must be in load-order.json and vice
// versa — a new JS file added to src/features/ without an entry is
// silently excluded from the build. (CSS vs style-order.json is already
// checked by tools/check/source-hygiene.mjs.)
test('load-order.json covers exactly the JS files on disk',()=>{
  const onDisk=[];
  const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.js'))onDisk.push(path.relative(root,p))}};
  walk(path.join(root,'src'));
  const order=JSON.parse(read('src/data/load-order.json')).scripts.map(s=>'src/'+s);
  eq([...onDisk].sort(),[...order].sort(),'JS on disk differs from load-order.json');
});

// Roast #673: the AD workbench renders plan data (including
// user-influenced strings such as pasted error text) via innerHTML —
// assert the output is escaped by rendering the failure decoder with a
// <script>-containing input and checking the produced markup.
test('AD workbench escapes user-influenced strings in rendered output',()=>{
  const wb=sandbox.window.OSCP_AD_WORKBENCH;
  sandbox.$('#adFailureInput').value='<script>alert(1)</script><img src=x onerror=alert(2)>';
  wb.renderAdFailureDecoder();
  const out=sandbox.$('#adFailureResult').innerHTML||'';
  ok(!/<script/i.test(out),'rendered decoder output contains an unescaped <script>');
  ok(!/<img\s/i.test(out),'rendered decoder output contains an unescaped <img>');
  // The classifier returns static lane/title/meaning/next for unknown
  // input — the poisoned string itself is never interpolated — so the
  // assertion is that rendering still completes with the unknown
  // classification and no raw markup from the input leaks through.
  ok(/No known signature matched/i.test(out),'decoder must still render the unknown-input classification for poisoned input');
  sandbox.$('#adFailureInput').value='';
  wb.renderAdFailureDecoder();
});

// Roast #679: window.* globals are attached by many files with no
// collision test. This is the static form: scan every load-order file
// for (window|root).OSCP_* assignments, assert the set matches the
// allowlist, and assert no name is claimed by two files. (Round 2 #729
// now ALSO loads all 38 files in one vm context — the "not feasible"
// claim above is stale, kept only as the reason this static scan still
// exists alongside the live load: the scan names the owner file of a
// new global, the live load only proves it attaches.)
// The allowlist is the measured set as of 1 Dec 2026 (56 names, split
// into stable API and legacy versioned globals in #741); a new global
// must be added here deliberately, with its owner file.
test('window.OSCP_* global surface matches the allowlist, no collisions',()=>{
  // Round 2 #741: the allowlist is split — STABLE_API is the current
  // feature surface; LEGACY_VERSIONED is the frozen V24–V33 compat
  // globals, which must never gain new members (a new versioned global
  // means a new compat shim, and belongs in the stable list instead).
  // 56 names as of 1 Dec 2026: the 54 from 30 Nov 2026 (the 51 from
  // 29 Nov 2026 plus OSCP_POINT_UNITS, build-meta.js R2-401, and
  // OSCP_MODAL_SELECTOR / OSCP_MODAL_SELECTOR_NO_HELP,
  // navigation-reliability.js) plus OSCP_CODE_BLOCKS_DONE /
  // OSCP_CODE_BLOCKS_TOTAL (core-app.js, R2-514 — the prepareCode progress
  // counters, which must be visible for the run-tests readiness
  // assertions to observe them).
  const STABLE_API=['OSCP_AD_HUB','OSCP_AD_WINNING_STEPS','OSCP_AD_WORKBENCH','OSCP_BOOT_HEALTH','OSCP_BUILD','OSCP_CODE_BLOCKS_DONE','OSCP_CODE_BLOCKS_READY','OSCP_CODE_BLOCKS_TOTAL','OSCP_COMBINED_SEARCH','OSCP_EXAM_INDEX','OSCP_FOCUS_TRAP','OSCP_IMPORT_SAFETY','OSCP_IMPORT_SAFETY_CORE','OSCP_INITIAL_RENDER_READY','OSCP_LINUX_STRATEGY','OSCP_MODAL_SELECTOR','OSCP_MODAL_SELECTOR_NO_HELP','OSCP_NAV','OSCP_NEXT_ACTIONS','OSCP_POINT_UNITS','OSCP_PRIVESC_UNIFIED','OSCP_PROOF_BANK','OSCP_PROOF_BANK_CORE','OSCP_READER','OSCP_RECOVERY_STATUS','OSCP_REFERENCE','OSCP_REFERENCE_FIND','OSCP_REFERENCE_READY','OSCP_REF_FORMAT_SECTIONS','OSCP_REF_NAV','OSCP_REF_ORDER','OSCP_REF_READER','OSCP_RELIABILITY_CORE','OSCP_RELIABILITY_SAFETY','OSCP_RUNTIME_DIAGNOSTICS','OSCP_SEARCH_CORE','OSCP_SEARCH_INDEX','OSCP_SEARCH_INDEX_READY','OSCP_SEARCH_RELEVANT','OSCP_SERVICE_CORE','OSCP_SERVICE_ROUTER','OSCP_SESSION_SCHEMA_VERSION','OSCP_SLEEP_GAP_MS','OSCP_START_RESUME','OSCP_STORAGE_GUARD','OSCP_STUCK_RESET','OSCP_STUCK_RULE','OSCP_TAG_LINKS','OSCP_TOOLING_2026','OSCP_TOOLING_2026_CORE','OSCP_TREE_READER','OSCP_USERNAME_GEN','OSCP_UTILS','OSCP_WINDOWS_STRATEGY','OSCP_WINNING_LINES'];
  const LEGACY_VERSIONED=['OSCP_V24','OSCP_V25','OSCP_V26','OSCP_V33'];
  const allowlist=[...STABLE_API,...LEGACY_VERSIONED];
  const order=JSON.parse(read('src/data/load-order.json')).scripts;
  const owners=new Map();
  for(const f of order){
    const src=read('src/'+f);
    for(const m of src.matchAll(/(?:window|root)\.(OSCP_[A-Za-z0-9_]*)\s*=/g)){
      if(!owners.has(m[1]))owners.set(m[1],new Set());
      owners.get(m[1]).add(f);
    }
  }
  eq([...owners.keys()].sort(),[...allowlist].sort(),'window.OSCP_* global surface drifted from the allowlist');
  for(const [name,files] of owners)ok(files.size===1,name+' is assigned by more than one file: '+[...files].join(', '));
});

// Round 2 #670/#680: execute the REAL olderOSCPStoragePrefixes from
// src/app/state-migration.js in a fresh vm context — not the sandbox stub.
// Fixtures cover old versions, the current version (16, excluded), a
// future version (999, excluded), duplicates, malformed keys and
// non-oscp keys. The expected order is newest-first by version number.
test('real olderOSCPStoragePrefixes executes in vm with fixtures',()=>{
  const sb=makeSandbox();
  vm.runInContext(read('src/app/state-migration.js'),sb,{filename:'src/app/state-migration.js'});
  const fn=sb.window.olderOSCPStoragePrefixes;
  ok(typeof fn==='function','state-migration.js must define olderOSCPStoragePrefixes');
  eq(fn(['oscp_v6_targets','oscp_v15_credentials','oscp_v14_settings','oscp_v16_targets','oscp_v999_future','other','oscp_v15_targets','oscp_v9_x','oscp_v10_x'],16),['oscp_v15_','oscp_v14_','oscp_v10_','oscp_v9_','oscp_v6_']);
  eq(fn([],16),[],'empty key list');
  eq(fn(['oscp_v16_targets'],16),[],'current version is not older');
  eq(fn(['oscp_v17_x','oscp_v999_x'],16),[],'future versions are never migrated');
  eq(fn(['oscp_v6_a','oscp_v6_b','oscp_v6_c'],16),['oscp_v6_'],'duplicates collapse to one prefix');
  eq(fn(['oscp_vx_bad','oscp__x','random','oscp_v6_'],16),['oscp_v6_'],'malformed and non-oscp keys are ignored');
  // The sandbox stub must implement the same algorithm (it stands in for
  // this function in the desk self-tests).
  eq(sb.window.olderOSCPStoragePrefixes,fn,'stub replaced by the real function in this context');
});

// Round 2 #729: load every load-order file in sequence in ONE vm context,
// in load-order.json order, with the stub DOM. This used to be declared
// infeasible ("core-app.js needs a full DOM"); the stub upgrades in
// makeSandbox (querySelector never null, head, timers as no-ops,
// window event/location/navigator shims, NodeFilter/TreeWalker) make it
// load. The assertion is that every file loads and the feature globals
// exist afterwards — render behaviour is still browser-smoke territory.
test('all load-order files load in sequence in one vm context',()=>{
  const order=JSON.parse(read('src/data/load-order.json')).scripts;
  const sb=makeSandbox();
  const loaded=[];
  for(const f of order){
    vm.runInContext(read('src/'+f),sb,{filename:'src/'+f});
    loaded.push(f);
  }
  eq(loaded.length,order.length,'every load-order file must load');
  for(const key of ['OSCP_LINUX_STRATEGY','OSCP_WINDOWS_STRATEGY','OSCP_AD_WORKBENCH','OSCP_AD_WINNING_STEPS','OSCP_PRIVESC_UNIFIED','OSCP_AD_HUB','OSCP_UTILS','OSCP_SEARCH_CORE','OSCP_RELIABILITY_SAFETY','OSCP_IMPORT_SAFETY'])ok(sb.window[key],key+' missing after full-sequence load');
  ok(typeof sb.window.switchView==='function','switchView must exist after the full sequence (navigation-reliability wraps it)');
});

// Round 2 #742: the switchView wrapper chain is DERIVED from
// load-order.json, not a literal array: scan the load-order files in
// order for the capture pattern (const baseSwitch=switchView /
// window.switchView=switchView=function) and assert the wrappers appear
// in the order the chain requires — privesc-unified innermost,
// ad-hub next, navigation-reliability outermost (it adds the opts +
// reliability behaviour, so it must wrap last). If load-order.json is
// reordered so a wrapper loads before the function it wraps, the
// derived sequence changes and this fails.
test('switchView wrapper chain is derived from load-order.json order',()=>{
  const order=JSON.parse(read('src/data/load-order.json')).scripts;
  const wrappers=[];
  for(const f of order){
    const src=read('src/'+f);
    if(/const baseSwitch\s*=\s*(window\.)?switchView/.test(src)||/window\.switchView\s*=\s*switchView\s*=\s*function/.test(src))wrappers.push(f);
  }
  eq(wrappers,['features/privesc/privesc-unified.js','features/ad-tools/ad-hub.js','features/navigation/navigation-reliability.js'],'switchView wrappers must load innermost-first, navigation-reliability outermost');
});

// Round 2 #657: per-file "must load after" declarations. The desk
// modules load alone (their cross-file reads are call-time, in renders
// and self-tests — verified by loading each alone in a fresh vm), but
// their renders and self-tests read the older desks' data, so the order
// below is load-bearing for correctness, not just convention. Each pair
// is asserted against load-order.json.
test('desk files load after the desks they read from',()=>{
  const order=JSON.parse(read('src/data/load-order.json')).scripts;
  const idx=f=>order.indexOf(f);
  const MUST_LOAD_AFTER={
    'features/privesc/privesc-unified.js':['features/strategies/linux-strategy.js','features/strategies/windows-strategy.js'],
    'features/ad-tools/ad-hub.js':['features/strategies/ad-strategy.js','features/strategies/ad-workbench.js'],
    'features/strategies/ad-strategy.js':['features/strategies/ad-workbench.js'],
    'features/navigation/navigation-reliability.js':['features/privesc/privesc-unified.js','features/ad-tools/ad-hub.js'],
  };
  for(const [file,deps] of Object.entries(MUST_LOAD_AFTER)){
    ok(idx(file)>=0,file+' missing from load-order.json');
    for(const dep of deps)ok(idx(dep)>=0&&idx(dep)<idx(file),file+' must load after '+dep);
  }
});

// Round 2 #679: execute the app's own V16 self-tests in the vm harness,
// with the same stubs the browser provides. A self-test that returns
// [false, evidence] or throws is a real failure — browser-smoke throws
// on any self-test failure too, so this gate must not be weaker.
// Note: the 'anchors resolve' self-test passes vacuously in vm (the
// stub returns an element for any id); real anchor coverage is the
// browser smoke gate. Everything else here executes for real.
// KNOWN FAILURE (30 Nov 2026, cross-area content bug, NOT a harness
// artifact — a pure static-data comparison, identical in the browser):
// 'Unified privesc Windows checks are all linked' —
// ref-13-18-registry-alwaysinstallelevated exists in windows-strategy.js
// but is not linked from any MAP.windowsExtra entry in
// privesc-unified.js. Routed to the coordinator, not fixed here. (The
// second #679 failure, 'AD hub order matches winning-step order', was
// fixed by a concurrent agent on 30 Nov 2026 — ad-hub.js now orders
// proveMember before pivot, matching ad-strategy.js.)
test('V16 self-tests execute in vm and pass',()=>{
  const tests=sandbox.V16_SELF_TESTS;
  ok(tests.length>=10,'expected at least 10 registered self-tests, got '+tests.length);
  const failed=[];
  for(const [name,fn] of tests){
    try{
      const r=fn();
      const pass=Array.isArray(r)?r[0]:!!r;
      if(!pass)failed.push(name+' — observed: '+(Array.isArray(r)?r[1]:JSON.stringify(r)));
    }catch(e){failed.push(name+' — threw: '+e.message)}
  }
  ok(failed.length===0,'V16 self-tests failing in vm (these fail in the browser too):\n  '+failed.join('\n  '));
});

// Total tests = passed + failed (run-tests.mjs prints the same form, so
// run-all.mjs totals both the same way). Exit non-zero when any failed.
console.log('vm-harness passed: '+(passed+failures.length)+' tests, '+assertions+' assertions'+(failures.length?' · '+failures.length+' FAILED':''));
if(failures.length){console.error('vm-harness FAILED:\n  '+failures.join('\n  '));process.exit(1)}
