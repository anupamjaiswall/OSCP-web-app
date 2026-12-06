import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=fs.readFileSync(path.join(root,'src/app/storage-guard.js'),'utf8');
let passed=0;
const ok=(v,m='assertion failed')=>{if(!v)throw new Error(m)};
const eq=(a,b,m='values differ')=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error(m+': '+JSON.stringify(a)+' != '+JSON.stringify(b))};
function test(name,fn){fn();passed++;console.log('✓ '+name)}
function storage(seed={}){const mem=new Map(Object.entries(seed));return{getItem:k=>mem.has(String(k))?mem.get(String(k)):null,setItem:(k,v)=>mem.set(String(k),String(v)),removeItem:k=>mem.delete(String(k)),clear:()=>mem.clear(),key:i=>Array.from(mem.keys())[i]??null,get length(){return mem.size},mem}}
function load(local){const sandbox={localStorage:local,document:{getElementById:()=>null},console:{warn(){},error(){}},setTimeout:fn=>{fn();return 1},clearTimeout(){},addEventListener:()=>{}};sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(source,sandbox);return sandbox}

test('storage guard parses valid JSON',()=>{const s=load(storage({good:'{"x":1}'}));eq(s.safeStoredJSON('good',{}),{x:1})});
test('storage guard recovers malformed JSON',()=>{const s=load(storage({bad:'{not json'}));eq(s.safeStoredJSON('bad',{safe:true}),{safe:true});ok(s.__OSCP_CORRUPT_STORAGE__.includes('bad'))});
test('storage guard rejects wrong array/object shapes',()=>{const s=load(storage({arr:'{}',obj:'[]'}));eq(s.safeStoredArray('arr'),[]);eq(s.safeStoredRecord('obj',{safe:true}),{safe:true});ok(s.__OSCP_CORRUPT_STORAGE__.includes('arr:shape'));ok(s.__OSCP_CORRUPT_STORAGE__.includes('obj:shape'))});
test('storage guard read/write/remove helpers preserve normal behavior',()=>{const st=storage(),s=load(st);ok(s.safeStoreSet('k','v'));eq(s.safeStoreGet('k','x'),'v');ok(s.safeStoreRemove('k'));eq(s.safeStoreGet('k','fallback'),'fallback')});
test('storage guard fails closed on quota/read errors',()=>{const broken={getItem(){throw new Error('read blocked')},setItem(){throw new Error('quota')},removeItem(){throw new Error('remove blocked')},key(){return null},get length(){return 0}};const s=load(broken);eq(s.safeStoreGet('k','fallback'),'fallback');ok(s.__OSCP_CORRUPT_STORAGE__.includes('k:unavailable'));ok(s.safeStoreSet('k','v')===false);ok(s.safeStoreRemove('k')===false)});
test('storage guard installs in-memory fallback when localStorage object is unavailable',()=>{const sandbox={document:{getElementById:()=>null},console:{warn(){},error(){}},setTimeout:fn=>{fn();return 1},clearTimeout(){},addEventListener:()=>{}};Object.defineProperty(sandbox,'localStorage',{configurable:true,get(){throw new Error('storage unavailable')}});sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(source,sandbox);ok(sandbox.__OSCP_STORAGE_PERSISTENT__===false);ok(sandbox.safeStoreSet('fallback','works'));eq(sandbox.safeStoreGet('fallback',''),'works')});
// Round 2 #682: quota-exceeded writes against the in-memory fallback.
// The fallback is bounded at the 5 MB planning budget (MEM_CAP in the
// source): writes past it are REFUSED, the __OSCP_STORAGE_FALLBACK_FULL__
// flag is set, and a warning is emitted once — the guard must report
// overflow, not silently grow past the budget.
test('in-memory fallback refuses writes past the 5 MB cap and flags overflow',()=>{
  const warnings=[];
  const sandbox={document:{getElementById:()=>null},console:{warn:m=>warnings.push(String(m)),error(){}},setTimeout:fn=>{fn();return 1},clearTimeout(){},addEventListener:()=>{}};
  Object.defineProperty(sandbox,'localStorage',{configurable:true,get(){throw new Error('storage unavailable')}});
  sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(source,sandbox);
  ok(sandbox.__OSCP_STORAGE_PERSISTENT__===false,'fallback must be active when localStorage is unavailable');
  ok(sandbox.safeStoreSet('a','x'.repeat(3*1024*1024)),'first 3 MB write must succeed');
  eq(sandbox.safeStoreGet('a','').length,3*1024*1024,'first write must be readable back');
  sandbox.safeStoreSet('b','y'.repeat(3*1024*1024)); // 3 + 3 > 5 MB cap
  ok(sandbox.__OSCP_STORAGE_FALLBACK_FULL__===true,'overflow flag must be set when a write exceeds the cap');
  eq(sandbox.safeStoreGet('b','missing'),'missing','the refused write must not land');
  eq(sandbox.safeStoreGet('a','').length,3*1024*1024,'the refused write must not corrupt the keys already stored');
  ok(warnings.filter(w=>/fallback is full/.test(w)).length===1,'the overflow warning must be emitted exactly once, got: '+warnings.join(' | '));
  // Overwriting an existing key frees its old bytes, so a smaller
  // rewrite of 'a' still succeeds after the cap was hit.
  ok(sandbox.safeStoreSet('a','z'.repeat(1024*1024)),'rewriting an existing key with a smaller value must succeed after overflow');
  eq(sandbox.safeStoreGet('a','').length,1024*1024,'the rewrite must have landed');
});
console.log('storage-guard passed: '+passed);
