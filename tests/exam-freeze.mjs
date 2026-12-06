import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('src/app/exam-freeze.js');
let passed=0;
const ok=(v,m='assertion failed')=>{if(!v)throw new Error(m)};
const eq=(a,b,m='values differ')=>{if(a!==b)throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`)};
async function test(name,fn){await fn();passed++;console.log('✓ '+name)}
function load(base){const sandbox={decryptPayload:base};vm.createContext(sandbox);vm.runInContext(source,sandbox);return sandbox}

await test('AES-GCM auth failure becomes an actionable backup message',async()=>{
 const subtle=globalThis.crypto.subtle;
 const key=await subtle.generateKey({name:'AES-GCM',length:128},true,['encrypt','decrypt']);
 const wrong=await subtle.generateKey({name:'AES-GCM',length:128},true,['encrypt','decrypt']);
 const iv=globalThis.crypto.getRandomValues(new Uint8Array(12));
 const cipher=await subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode('oscp-backup-probe'));
 const s=load(async()=>subtle.decrypt({name:'AES-GCM',iv},wrong,cipher));
 let err;try{await s.decryptPayload({},'wrong')}catch(e){err=e}
 ok(err,'wrong-key decrypt should fail');
 eq(err.message,'Wrong passphrase or corrupted backup file.');
});

await test('non-auth decrypt errors keep their useful message',async()=>{
 const marker=new Error('Malformed encrypted backup container');
 const s=load(async()=>{throw marker});
 let err;try{await s.decryptPayload({},'x')}catch(e){err=e}
 eq(err?.message,'Malformed encrypted backup container');
});

await test('exam-freeze patch is built after the legacy decrypt/UI layer',async()=>{
 const order=JSON.parse(read('src/data/load-order.json')),core=read('src/app/core-app.js');
 // Roast #166/#607/#618: the late tail is derived from the template
 // markers (the load-order entries the template does NOT inject), not
 // from a positional slice(-6).
 const template=read('src/app/template.html');
 const late=order.scripts.filter(s=>!template.includes('/* @inject:script:'+s+' */'));
 ok(late.length===6&&late.includes('app/exam-freeze.js'),'exam-freeze module missing from the derived late tail: '+late.join(','));
 ok(!('lateScripts' in order),'load-order.json must not carry a separate lateScripts list (roast #166)');
 ok(core.includes("$('#v15RunBackupTest').onclick=async"),'backup-test UI handler missing');
 ok(core.includes('esc(e.message)'),'backup-test UI no longer displays thrown decrypt reason');
});

// Roast #569: the freeze patch must apply to the REAL decrypt layer, not
// just a stub decryptPayload. Extract the real decrypt chain from
// core-app.js (which cannot be loaded whole in a vm — it needs a full
// DOM) into a vm sandbox, load exam-freeze.js after it, and decrypt a
// real container made by the real encryptPayload. This is the test that
// fails if the patch ever stops wrapping the real function (e.g. a
// rename, or the V15 wrapper at core-app.js:2376 changing shape).
// Round 2 #674: the old extractor counted braces naively — a '{' or
// '}' inside a string, template literal, comment or regex literal ended
// the function early (or late), silently extracting the wrong slice.
// This scanner skips all four, so the extracted function is the real one.
function extractFn(src,name){
  let start=src.indexOf('function '+name);
  if(start<0)throw new Error('function '+name+' not found in core-app.js');
  if(src.slice(Math.max(0,start-6),start)==='async ')start-=6;
  const open=src.indexOf('{',start);
  let depth=0;
  for(let i=open;i<src.length;){
    const c=src[i],n=src[i+1];
    if(c==="'"||c==='"'){
      // single/double-quoted string (with backslash escapes)
      const q=c;i++;
      while(i<src.length&&src[i]!==q){if(src[i]==='\\')i++;i++}
      i++;continue;
    }
    if(c==='`'){
      // template literal: skip ${...} by brace depth, strings inside it
      i++;let tpl=0;
      while(i<src.length){
        if(src[i]==='\\'){i+=2;continue}
        if(src[i]==='`'&&tpl===0){i++;break}
        if(src[i]==='$'&&src[i+1]==='{'){tpl++;i+=2;continue}
        if(src[i]==='}'&&tpl>0){tpl--;i++;continue}
        i++;
      }
      continue;
    }
    if(c==='/'&&n==='/'){while(i<src.length&&src[i]!=='\n')i++;continue}
    if(c==='/'&&n==='*'){i+=2;while(i<src.length&&!(src[i]==='*'&&src[i+1]==='/'))i++;i+=2;continue}
    if(c==='/'){
      // regex literal only where a value is expected (after =, (, ,, :,
      // !, &, |, ?, {, ;, return, or at the start) — otherwise it is
      // division. The extracted decrypt chain has no division, but the
      // guard keeps the scanner honest on other functions.
      const prev=src.slice(0,i).trimEnd().slice(-1);
      // The keyword test must be ANCHORED at the end (with a word
      // boundary): the unanchored form matched 'in' inside 'String' or
      // 'return' anywhere earlier in the file, so `maxLength*4/3` was
      // misread as a regex start and swallowed the function.
      if(!prev||'=(,;:!&|?{}<>+-*%'.includes(prev)||/\b(return|typeof|case|delete|void|in|of|new|instanceof|yield|await)$/.test(src.slice(0,i).trimEnd())){
        i++;let inClass=false;
        while(i<src.length){if(src[i]==='\\'){i+=2;continue}if(src[i]==='[')inClass=true;if(src[i]===']')inClass=false;if(src[i]==='/'&&!inClass)break;i++}
        while(i<src.length&&/[a-z]/i.test(src[i]))i++;
        continue;
      }
    }
    if(c==='{')depth++;
    else if(c==='}'){depth--;if(depth===0)return src.slice(start,i+1)}
    i++;
  }
  throw new Error('unbalanced braces in '+name);
}
await test('freeze patch wraps the real decryptPayload (real container, wrong key)',async()=>{
  const core=read('src/app/core-app.js');
  const parts=['b64','unb64','decodeBackupB64','validateEncryptedContainer','requireBackupCrypto','deriveBackupKey','encryptPayload','decryptPayload'].map(n=>extractFn(core,n));
  const constLine=core.match(/const MAX_ENCRYPTED_PAYLOAD_BYTES=[^;]+;/)[0];
  const v15line=core.split('\n').find(l=>l.includes('const v15DecryptPayloadBase=decryptPayload'));
  ok(v15line,'V15 format-normalising decrypt wrapper missing from core-app.js');
  const sandbox={crypto:globalThis.crypto,TextEncoder,TextDecoder,btoa:globalThis.btoa,atob:globalThis.atob,console};
  vm.createContext(sandbox);
  vm.runInContext([constLine,...parts].join('\n'),sandbox);
  vm.runInContext(v15line,sandbox);
  vm.runInContext(source,sandbox);
  const container=await sandbox.encryptPayload({targets:[{id:'t1'}]},'right-pass');
  ok(container.format==='OSCP-V10-AESGCM','real encryptPayload must produce a V10 container');
  const back=await sandbox.decryptPayload(container,'right-pass');
  ok(JSON.stringify(back)==='{"targets":[{"id":"t1"}]}','freeze patch must not break the happy-path decrypt');
  let err;try{await sandbox.decryptPayload(container,'wrong-pass')}catch(e){err=e}
  ok(err,'wrong-key decrypt of a real container must fail');
  eq(err.message,'Wrong passphrase or corrupted backup file.');
  const v19={...container,format:'OSCP-V19-AESGCM'};
  const back19=await sandbox.decryptPayload(v19,'right-pass');
  ok(JSON.stringify(back19)==='{"targets":[{"id":"t1"}]}','V19-format container must still decrypt through the V15 wrapper + freeze patch');
});

// Roast #569 (second half) + #674: exam-freeze.js used to THROW when
// decryptPayload was absent. R2-412 changed that deliberately: it must
// NEVER throw at load (a missing core masks the real failure) — it sets
// the __OSCP_FREEZE_MISSING__ flag, warns on the console, surfaces the
// failure in the storage banner, and returns. This test asserts the
// R2-412 behaviour; the old "must throw" assert was stale and red.
await test('freeze patch flags (never throws) without decryptPayload; load order prevents that in the real build',async()=>{
  const warnings=[];
  const bannerText={textContent:''};
  const banner={hidden:true,querySelector:()=>bannerText};
  const sandbox={console:{warn:m=>warnings.push(String(m))},document:{getElementById:()=>banner}};
  vm.createContext(sandbox);
  vm.runInContext(source,sandbox); // must not throw
  ok(sandbox.__OSCP_FREEZE_MISSING__===true,'the missing-decrypt flag must be set when the patch cannot install');
  ok(warnings.some(w=>/decryptPayload is not defined/.test(w)),'the missing decrypt layer must be warned on the console, got: '+warnings.join(' | '));
  ok(banner.hidden===false,'the storage banner must be shown when the decrypt layer is missing');
  ok(/Encrypted-backup handling is inactive/.test(bannerText.textContent),'the banner must name the inactive feature, got: '+bannerText.textContent);
  const order=JSON.parse(read('src/data/load-order.json')),core=read('src/app/core-app.js');
  const coreIdx=order.scripts.indexOf('app/core-app.js'),freezeIdx=order.scripts.indexOf('app/exam-freeze.js');
  ok(coreIdx>=0&&freezeIdx>coreIdx,'exam-freeze.js ('+freezeIdx+') must load after core-app.js ('+coreIdx+') so decryptPayload exists when the patch runs');
  ok(core.includes('async function decryptPayload('),'core-app.js must define the real decryptPayload the patch wraps');
});

console.log('exam-freeze passed: '+passed);
