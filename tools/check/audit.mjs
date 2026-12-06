import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {PURE_CORE_FILES,PURE_CORE_TOKENS,TAG_BALANCE_LIST} from './shared-checks.mjs'; // Round 2 #654/#655: one pure-core list and one tag list, shared with validate.mjs

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const fail=m=>{throw new Error(m)};

const loadOrder=JSON.parse(read('src/data/load-order.json'));
const jsFiles=loadOrder.scripts.map(s=>'src/'+s);
for(const file of jsFiles){
  const source=read(file);
  try{new vm.Script(source,{filename:file})}
  catch(e){fail('JavaScript syntax error in '+file+': '+e.message)}
  if(/\beval\s*\(/.test(source)||/\bnew\s+Function\s*\(/.test(source))fail('Dynamic code execution primitive found in '+file);
  // Roast #668 (Round 2): the bracket-notation evasions are covered too —
  // el['insertAdjacentHTML'](...), el['outerHTML']=..., window['document']
  // ['write'](...) all bypassed the old dot-notation patterns.
  const unsafeDom=[
    [/\.insertAdjacentHTML\s*\(/,'insertAdjacentHTML'],
    [/\[\s*['"]insertAdjacentHTML['"]\s*\]\s*\(/,'insertAdjacentHTML (bracket notation)'],
    [/\.outerHTML\s*=/,'outerHTML assignment'],
    [/\[\s*['"]outerHTML['"]\s*\]\s*=/,'outerHTML assignment (bracket notation)'],
    [/\bdocument\.write(?:ln)?\s*\(/,'document.write'],
    [/\[\s*['"]document['"]\s*\]\s*\[\s*['"]write(?:ln)?['"]\s*\]\s*\(/,'document.write (bracket notation)'],
    [/\.srcdoc\s*=/,'srcdoc assignment'],
    [/\[\s*['"]srcdoc['"]\s*\]\s*=/,'srcdoc assignment (bracket notation)'],
    [/\.setAttribute\s*\(\s*['"]on[a-z]+['"]/i,'inline event-handler attribute'],
    [/['"]javascript\s*:/i,'javascript: URL']
  ];
  for(const [pattern,label] of unsafeDom)if(pattern.test(source))fail('Unsafe DOM primitive ('+label+') found in '+file);
}

// Roast #654 (Round 2): audit used to check ONE pure core with TWO tokens
// while validate.mjs checked TWO cores with SIX — a sessionStorage use in
// service-router-core.js passed audit and failed validate. Both tools now
// read the same list from shared-checks.mjs.
for(const f of PURE_CORE_FILES){
  const coreSrc=read(f);
  for(const token of PURE_CORE_TOKENS)if(coreSrc.includes(token))fail('Pure core '+f+' touches the DOM/browser: '+token+' (audit)');
}

const manifest=JSON.parse(read('src/content/manifest.json'));
// Roast #177: the old code skipped the two AD reference files entirely
// (`if (...ad-commands...||...bloodhound...) continue;`), so no structural
// check ran on 676,260 bytes. The AD files are standalone documents with
// their own <script>/<style> (allowed — they are inlined pages, not
// inlined fragments), so the script/style ban does NOT apply to them; but
// the structural checks DO: unbalanced tags and conversion debris are
// checked for every file, AD included. Only the inlining expectation is
// skipped, because the AD files are inlined via srcdoc at build time, not
// as reference-payload fragments (roast #17).
const adLinked=[
  '30-active-directory/bloodhound-acl-abuse-all-edges.html',
  '30-active-directory/ad-commands-quick-reference.html',
];
function checkFragment(file,isAdLinked){
  const s=read('src/content/'+file);
  if(!isAdLinked){
    if(/<script\b|<style\b/i.test(s)) fail('Executable/style tag found in content fragment '+file);
  }
  if(/&lt;\/?details&gt;|```/.test(s)) fail('Markdown/HTML conversion debris found in content fragment '+file);
  for(const tag of ['details','pre','code']){
    const open=(s.match(new RegExp('<'+tag+'\\b','gi'))||[]).length;
    const close=(s.match(new RegExp('</'+tag+'>','gi'))||[]).length;
    if(open!==close) fail(file+' has unbalanced <'+tag+'> tags: '+open+' open / '+close+' close');
  }
}
for(const file of manifest.files)checkFragment(file,false);
for(const file of adLinked)checkFragment(file,true);
// Roast #635 (Round 2): the two AD files are standalone documents with
// their own <script> blocks (676 KB of shipped code) — parse each block,
// and run the same unsafe-DOM patterns over them. Their <style> blocks are
// NOT folded into the inlined bundle's !important ratchet (they are a
// separate document's cascade; 57 !important there — documented exclusion,
// not a pass: see docs/ARCHITECTURE.md).
const adUnsafe=[/\.insertAdjacentHTML\s*\(/,/\[\s*['"]insertAdjacentHTML['"]\s*\]\s*\(/,/\.outerHTML\s*=/,/\bdocument\.write(?:ln)?\s*\(/,/['"]javascript\s*:/i];
for(const file of adLinked){
  const s=read('src/content/'+file);
  for(const m of s.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
    const code=m[1];
    try{new vm.Script(code,{filename:file+' <script>'})}catch(e){fail('JavaScript syntax error in AD file '+file+' inline script: '+e.message)}
    for(const pat of adUnsafe)if(pat.test(code))fail('Unsafe DOM primitive in AD file '+file+' inline script: '+pat);
  }
}
// Roast #634 (Round 2): the template's ~21 inline <script> blocks share
// the global lexical scope with the load-order scripts, but no gate ever
// parsed them — a syntax error there, or a duplicate top-level const with
// a load-order file, failed only in the browser. Parse each block, and
// parse them concatenated with the load-order bundle (the same check
// validate.mjs runs on the bundle alone).
const templateSrc=read('src/app/template.html');
const inlineScripts=[...templateSrc.matchAll(/<script\b(?![^>]*\bsrc\b)[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
let inlineCount=0;
for(const code of inlineScripts){
  if(!code.trim())continue;
  inlineCount++;
  try{new vm.Script(code,{filename:'src/app/template.html <inline script>'})}catch(e){fail('JavaScript syntax error in template inline script: '+e.message)}
  for(const [pattern,label] of [[/\.insertAdjacentHTML\s*\(/,'insertAdjacentHTML'],[/\.outerHTML\s*=/,'outerHTML assignment'],[/\bdocument\.write(?:ln)?\s*\(/,'document.write'],[/['"]javascript\s*:/i,'javascript: URL']])if(pattern.test(code))fail('Unsafe DOM primitive ('+label+') in template inline script');
}
try{new vm.Script(jsFiles.map(f=>read(f)).join('\n;\n')+'\n;\n'+inlineScripts.join('\n;\n'))}catch(e){fail('Template inline scripts do not parse concatenated with the load-order bundle: '+e.message)}
// Roast #655 (Round 2): the joined reference (all fragments + AD files) is
// balanced against the SHARED tag list — the per-fragment check above keeps
// details/pre/code, and this joined check covers the rest (p/a/button/h2/
// tr/td), which can legitimately span fragment boundaries.
{
  const joined=manifest.files.map(f=>read('src/content/'+f)).join('')+adLinked.map(f=>read('src/content/'+f)).join('');
  for(const tag of TAG_BALANCE_LIST){
    const open=(joined.match(new RegExp('<'+tag+'(\\s|>)','gi'))||[]).length;
    const close=(joined.match(new RegExp('</'+tag+'>','gi'))||[]).length;
    if(open!==close)fail('Unbalanced <'+tag+'> in joined reference content: '+open+' open vs '+close+' close');
  }
}
console.log('Audit passed: '+jsFiles.length+' JS modules syntax-checked; '+manifest.files.length+' content fragments + '+adLinked.length+' inlined AD references structurally checked (syntax-only for JS — see docs/ARCHITECTURE.md, roast #209); '+inlineCount+' template inline scripts parsed; AD inline scripts parsed');
