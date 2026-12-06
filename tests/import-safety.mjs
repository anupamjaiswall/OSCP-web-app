import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const src=fs.readFileSync(path.join(root,'src/features/import-safety/import-safety.js'),'utf8');
const context={console,TextEncoder,SESSION_SCHEMA_VERSION:19,window:{}};vm.createContext(context);vm.runInContext(src,context);const core=context.window.OSCP_IMPORT_SAFETY_CORE;
let passed=0;
const assert=(v,m)=>{if(!v)throw new Error(m);passed++};
assert(core&&typeof core.transactionalApply==='function','import safety core did not initialize');
assert(core.SESSION_SCHEMA_VERSION===19,'schema constant drifted');
for(const v of [1,9,16,19]){const p=path.join(root,`tests/fixtures/session-schema-v${v}.json`),o=JSON.parse(fs.readFileSync(p,'utf8')),r=core.inspectBackupObject(o);assert(r.ok,`schema v${v} fixture rejected: ${r.issues.join('; ')}`);assert(r.stats.version===v,`schema v${v} stats mismatch`)}
let r=core.inspectBackupObject({version:20,targets:[{id:'a'}],activeTargetId:'a'});assert(!r.ok&&r.issues.some(x=>/newer/.test(x)),'future schema must fail');
r=core.inspectBackupObject({version:19,targets:[{id:'a'},{id:'a'}],activeTargetId:'a'});assert(!r.ok&&r.issues.some(x=>/duplicate/.test(x)),'duplicate target IDs must fail');
r=core.inspectBackupObject({version:19,targets:[{id:''}]});assert(!r.ok&&r.issues.some(x=>/missing ID/.test(x)),'missing target IDs must fail');
const orphan={version:19,targets:[{id:'a'}],activeTargetId:'gone'},oi=core.inspectBackupObject(orphan),repaired=core.repairRecoverableBackup(orphan);assert(oi.ok&&oi.warnings.some(x=>/orphaned/.test(x)),'orphan active target should be warning');assert(repaired.activeTargetId==='a','orphan active target was not repaired');
assert(!core.parseBackupText('{"targets":[').ok,'truncated JSON should fail');
assert(!core.parseBackupText('x'.repeat(200),100).ok,'oversized text should fail');
assert(!core.headroomDecision(5000,9000,1000,10000).ok,'headroom guard should reject oversized replacement');
assert(core.headroomDecision(1500,9000,1000,10000).ok,'headroom guard should accept fitting replacement');
let order=[];const okTx=await core.transactionalApply('new',{snapshot:()=>{order.push('snapshot');return true},capture:()=>{order.push('capture');return'old'},apply:()=>order.push('apply'),verify:()=>order.push('verify'),rollback:()=>order.push('rollback')});assert(okTx.ok&&order.join(',')==='snapshot,capture,apply,verify','transaction ordering is wrong: '+order.join(','));
let snapshotBlocked=false;try{await core.transactionalApply('x',{snapshot:()=>false,capture:()=>{throw new Error('capture should not run')},apply:()=>{},rollback:()=>{}})}catch(e){snapshotBlocked=/snapshot failed/i.test(e.message)}assert(snapshotBlocked,'failed recovery snapshot must abort before capture/apply');
let state={memory:'old',store:{a:'old',b:'old'}},writes=0,rollbackCount=0;const before=JSON.parse(JSON.stringify(state));const tx=await core.transactionalApply('new',{snapshot:()=>true,capture:()=>JSON.parse(JSON.stringify(state)),apply:()=>{state.memory='new';const set=(k,v)=>{writes++;if(writes===2)throw new Error('QuotaExceededError');state.store[k]=v};set('a','new');set('b','new')},verify:()=>{},rollback:s=>{rollbackCount++;state=JSON.parse(JSON.stringify(s))}});assert(!tx.ok&&tx.rolledBack&&rollbackCount===1,'fault injection did not rollback');assert(JSON.stringify(state)===JSON.stringify(before),'fault injection rollback did not fully restore state');
// Roast #565: the untested exports. parseBackupText's default gate is
// the EFFECTIVE limit (budget-minus-used, roast #678), not the 8 MB
// ceiling — the 8 MB figure below is the absolute ceiling only.
// restorePreview counts, decryptErrorMessage, canonical/sameValue and
// the byte counters — including the oversized-file path and the headroom
// decision that guards the 5 MB budget.
assert(!core.parseBackupText('x'.repeat(8_000_001)).ok&&core.parseBackupText('x'.repeat(8_000_001)).code==='oversized','8 MB+ text must fail the default parse gate with code oversized');
assert(core.parseBackupText('x'.repeat(8_000_000),8_000_001).code==='json','an explicit larger limit must let the text reach JSON parsing (code json, not oversized)');
const v19=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/session-schema-v19.json'),'utf8'));
const preview=core.restorePreview(v19);
assert(preview.incoming.targets===core.inspectBackupObject(v19).stats.targets,'restorePreview incoming target count must match inspect stats');
assert(preview.incoming.credentials===core.inspectBackupObject(v19).stats.credentials,'restorePreview incoming credential count must match inspect stats');
assert(Array.isArray(preview.added)&&Array.isArray(preview.removed),'restorePreview must list added/removed target ids');
assert(typeof core.previewConfirmText==='function'&&core.previewConfirmText(preview,'test').includes('Incoming:'),'restorePreview confirm text must summarise the counts');
const authErr=new Error('decrypt failed');authErr.name='OperationError';
assert(core.decryptErrorMessage(authErr).startsWith('Wrong passphrase'),'wrong-passphrase errors must become the actionable message');
assert(core.decryptErrorMessage(new Error('Malformed encrypted backup container'))==='Malformed encrypted backup container','non-auth decrypt errors must keep their useful message');
assert(core.sameValue({b:1,a:2},{a:2,b:1}),'canonical comparison must ignore key order');
assert(!core.sameValue({a:1},{a:2}),'canonical comparison must detect value differences');
assert(core.byteLength('abc')===3&&core.byteLength('é')===2,'byteLength must count UTF-8 bytes, not UTF-16 units');
assert(core.utf8Bytes('')===0,'utf8Bytes of empty text must be 0');
assert(core.effectiveImportLimit()<=core.MAX_IMPORT_BYTES,'effective import limit must never exceed the 8 MB absolute ceiling');
// Roast #616/#681: the session schema must agree across build.json
// (the single metadata source) and this core's constant.
const buildMeta=JSON.parse(fs.readFileSync(path.join(root,'src/data/build.json'),'utf8'));
assert(Number.isInteger(buildMeta.sessionSchema),'build.json must carry sessionSchema (roast #616)');
assert(core.SESSION_SCHEMA_VERSION===buildMeta.sessionSchema,'import-safety schema constant drifted from build.json sessionSchema');
// Round 2 #671: the build-meta.js HAND-MAINTAINED literal must agree
// with build.json too — the build substitutes the literal only in the
// OUTPUT artifact, so a drifted source literal ships a wrong schema
// into any hand-run (unbuilt) copy. (The vm context above defines
// SESSION_SCHEMA_VERSION:19, so this reads the literal from the file.)
{
  const buildMetaSrc=fs.readFileSync(path.join(root,'src/app/build-meta.js'),'utf8');
  const m=buildMetaSrc.match(/sessionSchema:(\d+)/);
  assert(m,'build-meta.js must carry a sessionSchema literal');
  assert(Number(m[1])===buildMeta.sessionSchema,'build-meta.js sessionSchema literal ('+m[1]+') drifted from build.json ('+buildMeta.sessionSchema+') (roast #671)');
}
// Round 2 #675: the byte-budget constants and their relationships.
// MAX_IMPORT_BYTES is the absolute ceiling; STORAGE_BUDGET is the
// 5 MiB storage budget; the effective limit is budget-minus-used and
// never exceeds the ceiling; parseBackupText's DEFAULT gate IS the
// effective limit (a text exactly at the limit reaches JSON parsing,
// one byte over fails as oversized).
assert(core.MAX_IMPORT_BYTES===8_000_000,'MAX_IMPORT_BYTES must be 8,000,000, got '+core.MAX_IMPORT_BYTES);
assert(core.STORAGE_BUDGET===5*1024*1024,'STORAGE_BUDGET must be 5,242,880 (5 MiB), got '+core.STORAGE_BUDGET);
assert(core.effectiveImportLimit()===core.STORAGE_BUDGET,'effective import limit must equal the budget when nothing is stored, got '+core.effectiveImportLimit());
assert(core.parseBackupText('x'.repeat(core.effectiveImportLimit())).code==='json','a backup text exactly at the effective limit must reach JSON parsing, not fail oversized');
assert(core.parseBackupText('x'.repeat(core.effectiveImportLimit()+1)).code==='oversized','a backup text one byte over the effective limit must fail oversized');
// Round 2 #669: utf16Bytes is the EXACT UTF-16 byte count
// (String.length x 2): ASCII 1 unit = 2 bytes, BMP 1 unit = 2 bytes,
// astral (surrogate pair, 2 units) = 4 bytes.
assert(core.utf16Bytes('abc')===6,'utf16Bytes ASCII: abc must be 6 bytes, got '+core.utf16Bytes('abc'));
assert(core.utf16Bytes('é')===2,'utf16Bytes BMP: é (one code unit) must be 2 bytes');
assert(core.utf16Bytes('\u{1F600}')===4,'utf16Bytes astral: 😀 (surrogate pair) must be 4 bytes, got '+core.utf16Bytes('\u{1F600}'));
assert(core.utf16Bytes('')===0,'utf16Bytes of empty text must be 0');
// Roast #573: fixtures must include realistic/hostile content. The
// hostile v19 fixture carries real-looking secrets (password, NTLM hash,
// proof hashes, a password in notes and in a report command) — structure
// validation must still accept it (secrets are a scanner's job, not the
// import validator's), and the truncated fixture must fail with code json.
const hostile=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/session-schema-v19-hostile.json'),'utf8'));
const hostileCheck=core.inspectBackupObject(hostile);
assert(hostileCheck.ok,'hostile v19 fixture rejected: '+hostileCheck.issues.join('; '));
assert(hostileCheck.stats.credentials===2&&hostileCheck.stats.evidence===2,'hostile fixture must carry 2 credentials and 2 vault entries');
const truncatedText=fs.readFileSync(path.join(root,'tests/fixtures/session-schema-v19-truncated.json'),'utf8');
const truncated=core.parseBackupText(truncatedText);
assert(!truncated.ok&&truncated.code==='json','truncated JSON fixture must fail with code json, got '+truncated.code);
// Roast #566: rollback through REAL storage, not mocks. The earlier fault
// test drives transactionalApply with stub functions over a plain object —
// it cannot reproduce the real failure mode: a quota error mid-write
// through the localStorage interface. Here the apply op writes the real
// v19 fixture into a Map-backed localStorage stub (setItem throws
// QuotaExceededError on the 2nd write, after the first key already
// landed), and rollback must restore the exact prior storage contents.
function makeThrowingStorage(failAt){
  const map=new Map([['oscp_v16_targets','[{"id":"before","ip":"10.10.10.1"}]'],['oscp_v16_activeTarget','before'],['oscp_v16_favorites','[]']]);
  let writes=0;
  return {
    map,
    snapshot:()=>JSON.stringify([...map.entries()]),
    getItem:k=>map.has(k)?map.get(k):null,
    setItem:(k,v)=>{writes++;if(writes>=failAt){const e=new Error('QuotaExceededError');e.name='QuotaExceededError';throw e}map.set(k,v)},
    removeItem:k=>map.delete(k),
    key:i=>[...map.keys()][i]??null,
    get length(){return map.size},
  };
}
{
  const store=makeThrowingStorage(2);
  const before=store.snapshot();
  const candidate=v19; // the real v19 fixture as the restore candidate
  const tx=await core.transactionalApply(candidate,{
    snapshot:()=>true,
    capture:()=>store.snapshot(),
    apply:()=>{
      // The real apply shape: candidate keys written through the storage
      // interface, in order. The 2nd write throws (quota) after the 1st
      // already overwrote a live key — the exact partial-write state a
      // mock cannot produce.
      store.setItem('oscp_v16_targets',JSON.stringify(candidate.targets));
      store.setItem('oscp_v16_activeTarget',candidate.activeTargetId);
      store.setItem('oscp_v16_favorites',JSON.stringify(candidate.favorites||[]));
    },
    verify:()=>{if(store.getItem('oscp_v16_activeTarget')!==candidate.activeTargetId)throw new Error('verify: active target not persisted')},
    rollback:snap=>{const entries=JSON.parse(snap);store.map.clear();for(const [k,v] of entries)store.map.set(k,v)},
  });
  assert(!tx.ok&&tx.rolledBack,'quota failure mid-write must report rolledBack, got '+JSON.stringify(tx));
  assert(/QuotaExceededError/.test(tx.error?.message||''),'rollback error must be the quota error, got '+(tx.error?.message||tx.error));
  assert(store.snapshot()===before,'rollback through real storage must restore the exact prior contents, got '+store.snapshot());
  assert(store.getItem('oscp_v16_targets')==='[{"id":"before","ip":"10.10.10.1"}]','the key overwritten before the throw must be restored to its prior value');
}
console.log('import-safety passed: '+passed);
