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

const src=fs.readFileSync(new URL('../src/features/service-router/service-router-core.js',import.meta.url),'utf8');
const context={globalThis:{}};
context.globalThis.globalThis=context.globalThis;
vm.runInNewContext(src,context.globalThis,{filename:'00-service-router-core.js'});
const core=context.globalThis.OSCP_SERVICE_CORE;

test('service core initialises without a DOM',()=>{
  assert.ok(core,'service core should initialize without a DOM');
  assert.equal(typeof core.contextActions,'function');
  assert.equal(typeof core.inferPlatform,'function');
  assert.equal(typeof core.targetStage,'function');
});

test('empty enumeration target prioritises structured discovery',()=>{
  const empty=core.contextActions({stage:'enumeration',ports:[]});
  assert.equal(empty[0].id,'scan-full','empty enumeration target should prioritize structured discovery');
  assert.equal(empty[0].rank,1);
});

test('mixed HTTP+SMB surfaces correlation',()=>{
  const mixed=core.contextActions({stage:'enumeration',ports:[
    {port:80,proto:'tcp',state:'open',service:'http'},
    {port:445,proto:'tcp',state:'open',service:'microsoft-ds'}
  ]});
  assert.ok(mixed.some(x=>x.id==='service-http-s'),'web service should surface');
  assert.ok(mixed.some(x=>x.id==='service-rpc-smb'),'SMB service should surface');
  assert.ok(mixed.some(x=>x.id==='cross-service'),'web + share surface should trigger correlation');
  assert.ok(mixed.length<=5,'advisor must stay deliberately small');
  assert.equal(new Set(mixed.map(x=>x.id)).size,mixed.length,'advisor actions must be unique');
});

test('AD target proves context before tool swapping',()=>{
  const ad=core.contextActions({role:'domain controller',stage:'enumeration',ports:[
    {port:88,proto:'tcp',state:'open',service:'kerberos'},
    {port:389,proto:'tcp',state:'open',service:'ldap'},
    {port:445,proto:'tcp',state:'open',service:'microsoft-ds'}
  ]});
  assert.equal(ad[0].id,'ad-context','AD targets should prove context before tool swapping');
  assert.ok(ad.some(x=>x.id==='ad-identity'),'AD identity path should be explicit');
  assert.equal(core.inferPlatform({role:'domain controller',ports:[{port:445,proto:'tcp',state:'open'}]}),'windows');
});

test('foothold stage protects local evidence first',()=>{
  const shell=core.contextActions({stage:'foothold',ports:[{port:445,proto:'tcp',state:'open'}]});
  assert.equal(shell[0].id,'bank-local','post-shell flow should protect local evidence first');
  assert.ok(shell.some(x=>x.id==='privesc-windows'),'Windows shell should route to Windows privilege escalation');
  assert.equal(core.targetStage({stage:'foothold'}),'post-shell');
});

test('privileged stage protects proof first',()=>{
  const privileged=core.contextActions({stage:'SYSTEM',ports:[{port:445,proto:'tcp',state:'open'}]});
  assert.equal(privileged[0].id,'bank-proof','privileged shell should protect proof first');
  assert.ok(privileged.some(x=>x.id==='repro-path'),'privileged closure should preserve reproducibility');
  assert.equal(core.targetStage({stage:'SYSTEM'}),'privileged');
});

test('edge cases: closed/filtered-only, duplicates, unknown role, wide-open, missing input (roast #561)',()=>{
  const closedOnly=core.contextActions({stage:'enumeration',ports:[
    {port:22,proto:'tcp',state:'closed'},
    {port:80,proto:'tcp',state:'filtered',service:'http'}
  ]});
  assert.equal(closedOnly[0].id,'scan-full','closed/filtered-only target should fall back to structured discovery');
  assert.ok(closedOnly.length<=5,'closed-only advisor must stay bounded');
  assert.equal(new Set(closedOnly.map(x=>x.id)).size,closedOnly.length,'closed-only actions must be unique');

  const dupPorts=core.contextActions({stage:'enumeration',ports:[
    {port:80,proto:'tcp',state:'open',service:'http'},
    {port:80,proto:'tcp',state:'open',service:'http'},
    {port:80,proto:'tcp',state:'open',service:'http'}
  ]});
  assert.equal(dupPorts.filter(x=>x.id==='service-http-s').length,1,'duplicate ports must not duplicate the service action');
  assert.equal(new Set(dupPorts.map(x=>x.id)).size,dupPorts.length,'duplicate-port actions must be unique');

  const unknownRole=core.contextActions({role:'banana',stage:'enumeration',ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]});
  assert.ok(unknownRole.length>=1&&unknownRole.length<=5,'unknown role must still return a bounded, non-empty advisor list');
  assert.equal(new Set(unknownRole.map(x=>x.id)).size,unknownRole.length,'unknown-role actions must be unique');

  const manyPorts=core.contextActions({stage:'enumeration',ports:[22,80,443,445,389,88,53,21,3306,5432].map(p=>({port:p,proto:'tcp',state:'open',service:'x'}))});
  assert.ok(manyPorts.length<=5,'wide-open target must stay within the 5-action bound, got '+manyPorts.length);
  assert.equal(new Set(manyPorts.map(x=>x.id)).size,manyPorts.length,'wide-open actions must be unique');

  const noStage=core.contextActions({ports:[{port:80,proto:'tcp',state:'open',service:'http'}]});
  assert.ok(noStage.length>=1,'missing stage must not produce an empty advisor list');
  const noInput=core.contextActions();
  assert.equal(noInput[0].id,'scan-full','missing input entirely must fall back to structured discovery');
});

test('platform inference from open ports',()=>{
  assert.equal(core.inferPlatform({stage:'enumeration',ports:[{port:22,proto:'tcp',state:'open'},{port:2049,proto:'tcp',state:'open'}]}),'linux');
});

console.log('context-actions passed: '+passed);
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}
