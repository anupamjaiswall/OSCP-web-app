import fs from 'node:fs';
import vm from 'node:vm';
import assert0 from 'node:assert/strict';
// Roast #150: uniform test counts. Every successful assertion increments
// `passed`; the final line prints `passed: N` in every suite.
let passed=0;
const assert=new Proxy(assert0,{
  get(t,p){const v=t[p];return typeof v==='function'?(...a)=>{const r=v.apply(t,a);passed++;return r}:v},
  apply(t,_,a){const r=t(...a);passed++;return r},
});
const failures=[];
function test(name,fn){try{fn();console.log('✓ '+name)}catch(e){failures.push([name,e.message]);console.log('✗ '+name+' — '+e.message)}}


const src=fs.readFileSync(new URL('../src/features/exam-bank/exam-bank.js',import.meta.url),'utf8');
const context={globalThis:{}};
context.globalThis.globalThis=context.globalThis;
vm.runInNewContext(src,context.globalThis,{filename:'11-exam-bank.js'});
const core=context.globalThis.OSCP_PROOF_BANK_CORE;
test('proof-bank core: five gates and closure status',()=>{
assert.ok(core,'proof-bank core should initialize without a DOM');
assert.equal(core.ITEMS.length,5,'proof closure checklist should retain five explicit gates');
assert.match(core.COMMANDS.linux,/ip addr; cat \/absolute\/path\/to\/local-or-proof\.txt/);
assert.match(core.COMMANDS.windows,/ipconfig & type C:\\absolute\\path\\to\\local-or-proof\.txt/);
assert.deepEqual({...core.closureStatus([true,false,true,false,false])},{checked:2,total:5,complete:false});
assert.deepEqual({...core.closureStatus([true,true,true,true,true])},{checked:5,total:5,complete:true});
});

// Roast #559: COMMANDS keeps the frozen placeholder text on purpose —
// the test above locks the template, not the behaviour. What the user
// actually sees/copies is computed at runtime from the active target's
// real proof path (proofPathFor) via commandFor, and the field hint says
// "Placeholder means: REPLACE THIS PATH". Assert that contract so a
// future edit that copies the placeholder verbatim fails here.
test('placeholder is a frozen template; runtime pre-fills the real path (roast #559)',()=>{
assert.match(src,/function proofPathFor\(target\)/,'proof path must be computed from the active target at runtime');
assert.match(src,/Placeholder means: REPLACE THIS PATH/,'the proof-path field must mark the placeholder as REPLACE');
assert.match(src,/commandFor\('(linux|windows)',path,activeTargetInfo\(\)\.ip\)/,'displayed/copied commands must use the computed path, not COMMANDS directly');
assert.match(src,/proofPath\.value\.trim\(\)\|\|PLACEHOLDER_PATH/,'refreshCommands must fall back to the placeholder only when no path is known');
});

// Roast #801 (src/features/exam-bank/exam-bank.js — vaultEntryFor):
// vault flags must flip per checklist item from the vault entry matched
// by screenshot filename ONLY (item 2 -> originalLocation, item 3 ->
// ipVisible + proofVisible), never by target+kind fallback.
test('vault flags flip per checklist item, filename-only (roast #801/#802)',()=>{
assert.match(src,/checks\[1\]\?\.checked&&!entry\.originalLocation/,'item 2 must drive originalLocation');
assert.match(src,/checks\[2\]\?\.checked&&!entry\.ipVisible/,'item 3 must drive ipVisible');
assert.match(src,/checks\[2\]\?\.checked&&!entry\.proofVisible/,'item 3 must drive proofVisible');
assert.match(src,/function vaultEntryFor\(name\)/,'vault lookup must be by screenshot filename');
assert.doesNotMatch(src,/kind.*local-proof.*first|first.*local-proof/,'no target+kind fallback may flip the wrong vault file');
});

// Roast #560: open() must NOT reset the checklist (roast #36 fix) —
// load exam-bank.js in vm with a stub DOM, open twice, and assert the
// checklist state survives the second open. The stub DOM tracks elements
// by id (getElementById returns null for ids not yet created — the guard
// relies on that to know the UI is not built yet).
test('open() does not reset the checklist (roast #560)',()=>{
  const bankSrc=fs.readFileSync(new URL('../src/features/exam-bank/exam-bank.js',import.meta.url),'utf8');
  const store=new Map();
  const created=[];
  const byId=new Map();
  const makeEl=()=>{
    const e={style:{},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},children:[],
      append(...kids){e.children.push(...kids);e.lastChild=kids[kids.length-1];if(!e.firstChild)e.firstChild=kids[0]},appendChild(k){e.children.push(k);e.lastChild=k;if(!e.firstChild)e.firstChild=k;return k},
      setAttribute(){},getAttribute(){return null},addEventListener(){},removeEventListener(){},
      querySelector(){return null},querySelectorAll(){return []},replaceChildren(){},remove(){},focus(){},click(){},
      textContent:'',innerHTML:'',value:'',checked:false,hidden:false,options:[],selectedIndex:0};
    let id='';
    Object.defineProperty(e,'id',{get(){return id},set(v){id=String(v||'');if(id)byId.set(id,e)}});
    created.push(e);
    return e;
  };
  for(const id of ['examBankModal','examBankBtn','examBankClose']){const e=makeEl();e.id=id;}
  // installClosureGuard reads dialog = modal.querySelector('.examBankDialog')
  const dialogEl=makeEl();
  dialogEl.insertBefore=(node,ref)=>{dialogEl.children.push(node);return node};
  byId.get('examBankModal').querySelector=sel=>sel==='.examBankDialog'?dialogEl:null;
  const bankCtx={globalThis:{}};
  bankCtx.globalThis.globalThis=bankCtx.globalThis;
  const bankSandbox={
    window:null,document:{getElementById:id=>byId.get(id)||null,createElement:()=>makeEl(),
      createTextNode:t=>({textContent:String(t||''),nodeValue:String(t||'')}),
      querySelector:()=>null,querySelectorAll:()=>[],addEventListener:()=>{},
      body:makeEl(),documentElement:makeEl()},
    localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
    targets:[{id:'t1',ip:'10.10.10.5'}],activeTargetId:'t1',
    toast(){},confirm:()=>true,console,
  };
  bankSandbox.window=bankSandbox;bankSandbox.globalThis=bankSandbox;
  vm.createContext(bankSandbox);
  vm.runInContext(bankSrc,bankSandbox,{filename:'features/exam-bank/exam-bank.js'});
  const bank=bankSandbox.OSCP_PROOF_BANK;
  assert.ok(bank&&typeof bank.open==='function','proof bank UI must expose open() in vm');
  const status=()=>created.find(e=>String(e.className||'').includes('examBankClosureStatus'));
  const checkInputs=()=>created.filter(e=>e.dataset&&e.dataset.proofBankCheck);
  bank.open();
  assert.equal(checkInputs().length,5,'open() must build the five checklist inputs');
  assert.match(status()?.textContent||'',/0\/5 checked/,'fresh proof must start unchecked');
  // Tick all five (the change handler persists via updateStatus), close,
  // and open again: the saved state must survive the second open.
  for(const input of checkInputs())input.checked=true;
  bank.updateStatus();
  bank.close();
  bank.open();
  assert.equal(checkInputs().filter(i=>i.checked).length,5,'checklist state must survive a second open() (roast #36)');
  assert.match(status()?.textContent||'',/5\/5 checked/,'status line must show the restored 5/5 state after reopen');
  // And the stored record itself must still say all-checked.
  const saved=JSON.parse(store.get('oscp_v16_bankChecklist')||'{}');
  const rec=Object.values(saved).find(r=>r.targetId==='t1'&&r.proofPath==='/absolute/path/to/local-or-proof.txt');
  assert.deepEqual(rec?.checks,[true,true,true,true,true],'stored bank record must keep all five checks after reopen');
});
// Round 2 #659: build-meta.js DOES inline OSCP_POINT_UNITS (the
// roast's premise — "never inlined" — is wrong; see
// src/app/build-meta.js:15, R2-401). The real gap was that no test
// asserted the inlined copy equals src/data/point-units.json. This test
// loads build-meta.js in a vm and compares the three numeric tables
// (the JSON carries extra notes/schema fields the inline copy drops).
test('inlined OSCP_POINT_UNITS equals src/data/point-units.json (roast #659)',()=>{
  const metaSrc=fs.readFileSync(new URL('../src/app/build-meta.js',import.meta.url),'utf8');
  const ctx={window:{}};vm.createContext(ctx);vm.runInContext(metaSrc,ctx);
  const inlined=ctx.window.OSCP_POINT_UNITS;
  assert.ok(inlined,'build-meta.js must define window.OSCP_POINT_UNITS');
  const json=JSON.parse(fs.readFileSync(new URL('../src/data/point-units.json',import.meta.url),'utf8'));
  const pick=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]));
  assert.deepEqual({...inlined.adSet},pick(json.adSet,['max','local','proof','dc']),'inlined adSet drifted from point-units.json');
  assert.deepEqual({...inlined.standalone},pick(json.standalone,['local','proof','full']),'inlined standalone drifted from point-units.json');
  assert.deepEqual({...inlined.bankFlags},pick(json.bankFlags,['local','proof','ad-local','ad-proof','ad-dc']),'inlined bankFlags drifted from point-units.json');
});

console.log('proof-bank passed: '+passed);
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}
