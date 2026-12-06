import fs from 'node:fs';
import vm from 'node:vm';
import assert0 from 'node:assert/strict';
// Roast #150: uniform test counts. Every successful assertion increments
// `passed`; the final line prints `passed: N` in every suite.
// Roast #582: named cases with per-case ticks, like tests/major-modules.mjs.
let passed=0;
const failures=[];
const assert=new Proxy(assert0,{
  get(t,p){const v=t[p];return typeof v==='function'?(...a)=>{const r=v.apply(t,a);passed++;return r}:v},
  apply(t,_,a){const r=t(...a);passed++;return r},
});
function test(name,fn){try{fn();console.log('✓ '+name)}catch(e){failures.push([name,e.message]);console.log('✗ '+name+' — '+e.message)}}

const src=fs.readFileSync(new URL('../src/features/passer-loop/passer-loop.js',import.meta.url),'utf8');
const context={globalThis:{}};
context.globalThis.globalThis=context.globalThis;
vm.runInNewContext(src,context.globalThis,{filename:'features/passer-loop/passer-loop.js'});
const core=context.globalThis.OSCP_PASSER_CORE;

test('passer core initialises without a DOM',()=>{
  assert.ok(core,'passer loop core should initialize without DOM');
  assert.equal(typeof core.resetChecklist,'function');
  assert.equal(typeof core.openingStatus,'function');
});

test('empty opening status',()=>{
  const empty=core.openingStatus([]);
  assert.equal(empty.total,0);
  assert.equal(empty.mapReady,false);
});

test('mapped opening status counts footholds and banked targets',()=>{
  const mapped=core.openingStatus([
    {status:{tcp:true},ports:[{port:80,state:'open'}]},
    {status:{tcp:true,foothold:true,local:true},ports:[{port:445,state:'open'}]}
  ]);
  assert.equal(mapped.total,2);
  assert.equal(mapped.tcp,2);
  assert.equal(mapped.surfaced,2);
  assert.equal(mapped.footholds,1);
  assert.equal(mapped.banked,1);
  assert.equal(mapped.mapReady,true);
});

test('AD reset checklist',()=>{
  const ad=core.resetChecklist({role:'dc',ports:[
    {port:88,state:'open',service:'kerberos'},
    {port:389,state:'open',service:'ldap'},
    {port:445,state:'open',service:'microsoft-ds'}
  ],creds:'CORP\\alice : secret'});
  assert.ok(ad.some(x=>x.id==='ad-context'),'AD target should get AD restart loop');
  assert.ok(ad.some(x=>x.id==='cred-fanout'),'credentialed target should get fan-out reset');
  assert.ok(ad.some(x=>x.id==='inside-service'),'SMB/authenticated surface should get inside-service enumeration');
  assert.equal(new Set(ad.map(x=>x.id)).size,ad.length,'reset actions must be unique');
  assert.ok(ad.length<=core.MAX_RESET_ITEMS,'reset should stay bounded for exam-time readability');
});

test('web reset checklist',()=>{
  const web=core.resetChecklist({role:'web',ports:[{port:443,state:'open',service:'https'}]});
  assert.ok(web.some(x=>x.id==='web-depth'),'web target should get web depth pass');
  assert.ok(web.some(x=>x.id==='all-services'),'all targets should re-touch every open service');
});

test('Linux, Windows and pivot reset checklists',()=>{
  const linux=core.resetChecklist({role:'linux',status:{foothold:true},ports:[{port:22,state:'open'}]});
  assert.ok(linux.some(x=>x.id==='linux-local'),'Linux foothold should get Linux local re-enumeration');

  const windows=core.resetChecklist({role:'windows',status:{foothold:true,local:true},ports:[{port:445,state:'open'}]});
  assert.equal(windows[0].id,'bank','earned evidence should be protected before reset work');
  assert.ok(windows.some(x=>x.id==='win-local'),'Windows foothold should get Windows local re-enumeration');

  const pivot=core.resetChecklist({role:'pivot',signals:['internal route via ligolo'],ports:[{port:445,state:'open'}]});
  assert.ok(pivot.some(x=>x.id==='pivot-proof'),'pivot target should require route proof');
  assert.equal(pivot.at(-1).id,'return-trigger','reset should end with a bounded rotate/return decision');
});

test('empty/malformed targets do not throw (roast #562)',()=>{
  const bare=core.resetChecklist({});
  assert.ok(bare.length>=1&&bare.length<=core.MAX_RESET_ITEMS,'empty target must still return a bounded reset list');
  assert.equal(new Set(bare.map(x=>x.id)).size,bare.length,'empty-target reset actions must be unique');
  assert.ok(bare.some(x=>x.id==='raw-scan'),'empty target should start by re-reading the raw scan');
  const noArg=core.resetChecklist();
  assert.ok(noArg.length>=1&&noArg.length<=core.MAX_RESET_ITEMS,'missing target must still return a bounded reset list');
  assert.equal(new Set(noArg.map(x=>x.id)).size,noArg.length,'missing-target reset actions must be unique');
  const bareOpening=core.openingStatus([{}]);
  assert.equal(bareOpening.total,1,'one malformed target still counts as one target');
  assert.equal(bareOpening.mapReady,false,'malformed target must not claim map readiness');
  const noOpening=core.openingStatus(undefined);
  assert.equal(noOpening.total,0,'missing target list must report zero targets, not throw');
});

console.log('passer-loop passed: '+passed);
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}
