import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
// Roast #582: named cases with per-case ticks, like tests/major-modules.mjs
// — a failure used to abort with a bare assert message and no indication
// of which case failed or how many passed.
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const src=fs.readFileSync(path.join(root,'src/features/reliability-preflight/reliability-safety.js'),'utf8');
// TextEncoder must be in the vm context: without it utf8Bytes falls
// back to length*2 (the browser always has TextEncoder; the old
// context silently tested the fallback).
const context={console,TextEncoder,window:{}};vm.createContext(context);vm.runInContext(src,context);
const core=context.window.OSCP_RELIABILITY_CORE;
let passed=0;
const failures=[];
const assert=(v,m)=>{if(!v)throw new Error(m);passed++};
function test(name,fn){try{fn();console.log('✓ '+name)}catch(e){failures.push([name,e.message]);console.log('✗ '+name+' — '+e.message)}}

test('reliability core initialises without a DOM',()=>{
  assert(core&&typeof core.storageUsage==='function','reliability core missing');
});

test('storage usage warns and filters by prefix',()=>{
  // 8,010 of 10,000 bytes = 80% > 70% warn ratio; the 'other' key
  // (9,999 bytes) must not be counted. (This used to pass only because
  // the vm context lacked TextEncoder and utf8Bytes fell back to
  // length*2 — a 4,000-byte value read as 8,000.)
  const u=core.storageUsage([['oscp_v16_a','x'.repeat(8000)],['other','y'.repeat(9999)]],'oscp_v16_',10000);
  assert(u.warning===true&&u.keys===1,'storage warning/prefix filtering failed');
});

test('secret scanner ignores proof values and checksums',()=>{
  const proof='0123456789abcdef0123456789abcdef',sha='a'.repeat(64);
  const realistic={targets:[{id:'a',notes:`proof.txt = ${proof}\nMD5 ${proof}\nSHA256 ${sha}`,evidence:{proofValue:proof},report:{screens:`proof ${proof}`}}],evidenceVault:[{name:'proof.png',sha256:sha,note:'screenshot checksum'}]};
  const findings=core.scanSecretLikeText(realistic);
  assert(findings.length===0,'proof/checksum false positive: '+JSON.stringify(findings));
});

test('secret scanner flags credential labels and Kerberos hashes without exposing values',()=>{
  let findings=core.scanSecretLikeText({notes:'password=ExampleSecret123\nntlm=0123456789abcdef0123456789abcdef'});
  assert(findings.some(x=>x.kind==='credential label'),'credential assignment was missed');
  assert(findings.every(x=>!Object.prototype.hasOwnProperty.call(x,'value')),'secret scanner exposed a matched value');
  findings=core.scanSecretLikeText({ticket:'$krb5asrep$23$user@REALM:abcdef'});
  assert(findings.some(x=>x.kind==='Kerberos hash'),'Kerberos hash was missed');
});

test('backup freshness boundaries',()=>{
  const now=1_000_000;
  const good=core.backupFreshness({at:now-10*60000},now,60*60000);
  const soon=core.backupFreshness({at:now-50*60000},now,60*60000);
  const expired=core.backupFreshness({at:now-70*60000},now,60*60000);
  assert(good.fresh&&!good.dueSoon&&!good.expired,'fresh backup state wrong');
  assert(soon.fresh&&soon.dueSoon&&!soon.expired,'due-soon backup state wrong');
  assert(!expired.fresh&&expired.expired,'expired backup state wrong');
});

test('preflight summary shape (roast #567)',()=>{
  const sum=core.preflightSummary([{state:'pass'},{state:'warn'},{state:'fail'}]);
  assert(sum.pass===1&&sum.warn===1&&sum.fail===1&&!sum.ok,'preflight summary failed');
});

// Round 2 #681: the exported constants and byte counter, asserted
// directly (they used to be covered only incidentally by the tests
// above — a renamed or re-valued constant would have passed silently).
test('exported constants and utf8Bytes (roast #681)',()=>{
  assert(core.STORAGE_BUDGET===5*1024*1024,'STORAGE_BUDGET must be 5,242,880 (5 MiB), got '+core.STORAGE_BUDGET);
  assert(core.STORAGE_WARN_RATIO===0.70,'STORAGE_WARN_RATIO must be 0.70, got '+core.STORAGE_WARN_RATIO);
  assert(core.BACKUP_FRESH_DEFAULT_MIN===120,'BACKUP_FRESH_DEFAULT_MIN must be 120, got '+core.BACKUP_FRESH_DEFAULT_MIN);
  assert(JSON.stringify(core.BACKUP_FRESH_OPTIONS)===JSON.stringify([30,60,120,240]),'BACKUP_FRESH_OPTIONS must be [30,60,120,240], got '+JSON.stringify(core.BACKUP_FRESH_OPTIONS));
  assert(core.utf8Bytes('abc')===3&&core.utf8Bytes('é')===2&&core.utf8Bytes('\u{1F600}')===4,'utf8Bytes must count UTF-8 bytes (abc=3, é=2, 😀=4)');
  assert(core.utf8Bytes('')===0,'utf8Bytes of empty text must be 0');
  const kinds=core.SECRET_PATTERNS.map(p=>p.kind);
  assert(JSON.stringify(kinds)===JSON.stringify(['private key','Kerberos hash','password hash','JWT/token','NTLM/hash pair','credential label','labeled digest/hash','AWS-style access key']),'SECRET_PATTERNS kinds drifted: '+kinds.join(', '));
  // Each pattern must match a known secret shape and NOT match
  // ordinary text — the scanner's value is its precision.
  const hit=(kind,text)=>{const p=core.SECRET_PATTERNS.find(x=>x.kind===kind);p.re.lastIndex=0;return p.re.test(text)};
  assert(hit('private key','-----BEGIN RSA PRIVATE KEY-----')&&!hit('private key','my private key is in the drawer'),'private-key pattern');
  assert(hit('Kerberos hash','$krb5asrep$23$user@REALM:abcdef')&&!hit('Kerberos hash','krb5 config file'),'Kerberos-hash pattern');
  assert(hit('password hash','$6$rounds=5000$salt$hashvalue')&&!hit('password hash','$6 is my favourite'),'password-hash pattern');
  assert(hit('JWT/token','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c')&&!hit('JWT/token','eyJ short'),'JWT pattern');
  assert(hit('NTLM/hash pair','0123456789abcdef0123456789abcdef:0123456789abcdef0123456789abcdef')&&!hit('NTLM/hash pair','0123456789abcdef0123456789abcdef'),'NTLM pair needs the colon-separated second half');
  assert(hit('credential label','password: hunter2')&&!hit('credential label','my password is hunter2')&&!hit('credential label','password=<redacted>'),'credential-label pattern');
  assert(hit('labeled digest/hash','ntlm: 0123456789abcdef0123456789abcdef')&&!hit('labeled digest/hash','ntlm hash of the file'),'labeled-digest pattern');
  assert(hit('AWS-style access key','AKIAIOSFODNN7EXAMPLE')&&!hit('AWS-style access key','AKIA123'),'AWS key pattern');
});

// Round 2 #730: the storage meter must count the same key set the
// backup writes — oscp_v16_ AND oscp: keys — minus the live multi-tab
// claim (coordination state, not user state).
test('storageUsage counts oscp: keys and excludes the tab claim (roast #730)',()=>{
  const entries=[['oscp_v16_targets','x'.repeat(100)],['oscp:reference-reader:v1','y'.repeat(50)],['oscp:tab-claim:v34','z'.repeat(9000)],['other','w'.repeat(9000)]];
  const u=core.storageUsage(entries,['oscp_v16_','oscp:'],10000);
  assert(u.keys===2,'expected 2 counted keys (v16 + oscp:), got '+u.keys);
  const expected=core.utf8Bytes('oscp_v16_targets')+core.utf8Bytes('x'.repeat(100))+core.utf8Bytes('oscp:reference-reader:v1')+core.utf8Bytes('y'.repeat(50));
  assert(u.bytes===expected,'expected '+expected+' counted bytes, got '+u.bytes);
  assert(u.warning===false,'tab-claim and unrelated keys must not push the meter to warning');
  const u2=core.storageUsage([['oscp:tab-claim:v34','z'.repeat(9000)]],['oscp_v16_','oscp:'],10000);
  assert(u2.keys===0&&u2.bytes===0,'the tab claim alone must read as empty');
});

console.log('reliability-safety passed: '+passed);
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}
