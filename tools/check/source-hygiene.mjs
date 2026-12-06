import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const loadOrder=JSON.parse(read('src/data/load-order.json'));
const files=loadOrder.scripts.map(s=>'src/'+s);
const owner='src/features/import-safety/import-safety.js';
for(const file of files){
 const src=read(file);
 if(file!==owner&&/(?:importSession|importEncrypted|importTargets)[^\n]{0,120}\.onchange\s*=|\$\(['"]#(?:importSession|importEncrypted|importTargets)['"]\)\.onchange\s*=/.test(src))throw new Error(`${file} rebinds an import control; ${owner} must be the only owner`);
}
const guard=read(owner);
for(const marker of ['s.onchange=handleSessionImport','e.onchange=handleEncryptedImport','t.onchange=handleTargetImport']){
  // Roast #638 (Round 2): includes() passes if the assignment appears TWICE
  // (a duplicate owner). Each assignment marker must appear exactly once.
  const count=guard.split(marker).length-1;
  if(count!==1)throw new Error('Import handler ownership marker must appear exactly once, got '+count+': '+marker);
}
// The status-check markers ($('importSession')?.onchange===...) legitimately
// appear twice (V16 self-test + the status() reporter), so they are only
// required to be present, not unique.
for(const marker of ["$('importSession')?.onchange===handleSessionImport","$('importEncrypted')?.onchange===handleEncryptedImport","$('importTargets')?.onchange===handleTargetImport"])if(!guard.includes(marker))throw new Error('Import handler ownership marker missing: '+marker);
// Roast #638: the same ownership rule for the addEventListener spelling —
// rebinding via .addEventListener('change', ...) bypasses the .onchange
// check above and would double-fire (or steal) the transactional import.
// The three import inputs may only be wired by the owner's .onchange
// assignments, in the owner file, nowhere else.
for(const file of files){
  const src=read(file);
  if(/(?:importSession|importEncrypted|importTargets)[^\n]{0,120}\.addEventListener\(\s*['"]change['"]|\$\(['"]#(?:importSession|importEncrypted|importTargets)['"]\)\.addEventListener\(\s*['"]change['"]|getElementById\(['"](?:importSession|importEncrypted|importTargets)['"]\)\?\.addEventListener\(\s*['"]change['"]/.test(src))throw new Error(`${file} rebinds an import control via addEventListener('change'); ${owner} must be the only owner`);
}
// Roast #638 (Round 2): the line-local check above is evadable by a two-line
// rebinding (const el = document.getElementById('importSession');
// el.onchange = ...). Catch the getElementById-then-.onchange shape across
// newlines. (storage-guard.js legitimately focuses the import input —
// .focus(), not .onchange — so it does not match.)
for(const file of files){
  if(file===owner)continue;
  const src=read(file);
  if(/getElementById\(\s*['"](?:importSession|importEncrypted|importTargets)['"]\s*\)[\s\S]{0,200}?\.onchange\s*=/.test(src))throw new Error(`${file} rebinds an import control across lines; ${owner} must be the only owner`);
}
const build=read('src/app/build-meta.js');if(!build.includes('const SESSION_SCHEMA_VERSION=window.OSCP_BUILD.sessionSchema'))throw new Error('Central SESSION_SCHEMA_VERSION is missing from build metadata');
// Roast #639 (Round 2): the schema-literal ban is built from build.json's
// CURRENT sessionSchema, not frozen at 19/16 — after a bump to 20, a
// `version:20` / `o.version=20` literal is banned automatically. A bare
// /\d+/ pattern would be wrong here: core-app.js legitimately stamps OLD
// versions (o.version=9..14 migration wrappers) and the encrypted
// container format carries version:1 — neither is the session schema.
// The ban therefore targets the current-schema spellings only.
const buildMeta=JSON.parse(read('src/data/build.json'));
const cur=buildMeta.sessionSchema;
const schemaLiteralBads=['version:'+cur,'o.version='+cur,'supported schema '+cur,'o.version=16;o.ruleSnapshot=V16_RULE_VERIFIED'];
for(const file of ['src/app/core-app.js','src/features/access-truth/handoff-access-truth.js']){const src=read(file);for(const bad of schemaLiteralBads)if(src.includes(bad))throw new Error(`${file} still contains current-schema literal: ${bad}`)}
// Roast #639: the schema-literal ban runs over ALL load-order files, not
// just the two files above. Two allowlisted exceptions:
//   - src/app/build-meta.js — the canonical source (consumes
//     window.OSCP_BUILD.sessionSchema; it must not contain a literal);
//   - src/features/strategies/windows-strategy.js:50 — the live session
//     payload stamp, which after the Round 1 centralisation reads
//     o.version=SESSION_SCHEMA_VERSION (roast #603, Round 2). The gate
//     asserts the CONSTANT (and that the constant resolves to build.json's
//     value via the build-meta.js substitution), not a literal digit —
//     demanding a literal here was the regression that broke this gate.
for(const file of files){
  const src=read(file);
  if(file==='src/app/build-meta.js'){
    if(/SESSION_SCHEMA_VERSION\s*=\s*\d+/.test(src))throw new Error('build-meta.js must consume window.OSCP_BUILD.sessionSchema, not a literal');
    continue;
  }
  if(file==='src/features/strategies/windows-strategy.js'){
    const central=/o\.version\s*=\s*SESSION_SCHEMA_VERSION\b/.test(src);
    const stamp=src.match(/o\.version\s*=\s*(\d+)/);
    if(!central&&!stamp)throw new Error('windows-strategy.js lost its session payload version stamp');
    if(stamp&&Number(stamp[1])!==cur)throw new Error('windows-strategy.js payload stamp o.version='+stamp[1]+' does not match build.json sessionSchema='+cur);
    continue;
  }
  for(const bad of schemaLiteralBads){
    if(src.includes(bad))throw new Error(`${file} contains a schema literal that must live only in build-meta.js: ${bad}`);
  }
}
if(/const\s+SESSION_SCHEMA_VERSION\s*=/.test(guard))throw new Error('Import safety must consume the central SESSION_SCHEMA_VERSION, not redeclare it');

// Load order is explicit in src/data/load-order.json. The template must inject
// every non-late script in exactly that order; tied numeric prefixes no longer exist.
// Roast #166/#607/#618: the late tail is derived from the template markers —
// the load-order entries the template does NOT inject — exactly as in
// build.mjs and validate.mjs. No slice(-6) here either: the three tools
// must agree on what "late" means.
const template=read('src/app/template.html');
const lateScripts=loadOrder.scripts.filter(s=>!template.includes('/* @inject:script:'+s+' */'));
// Roast #631 (Round 2): the expected count lives once, in load-order.json
// as lateScriptCount — build.mjs, validate.mjs and this file all read it.
const lateScriptCount=Number.isInteger(loadOrder.lateScriptCount)?loadOrder.lateScriptCount:6;
if(lateScripts.length!==lateScriptCount)throw new Error('Late-script tail must be exactly the '+lateScriptCount+' load-order entries the template does not inject, got '+lateScripts.length);
const storageLayer=read('src/app/storage-guard.js'),legacyCore=read('src/app/core-app.js');
const storageHelpers=['safeStoredJSON','safeStoredArray','safeStoredRecord','safeStoreSet','safeStoreGet','safeStoreRemove'];
for(const name of storageHelpers){if(!storageLayer.includes('function '+name+'('))throw new Error('Storage guard missing extracted helper: '+name);if(legacyCore.includes('function '+name+'('))throw new Error('Legacy core reabsorbed extracted storage helper: '+name)}
if(template.indexOf('@inject:script:app/storage-guard.js')<0||template.indexOf('@inject:script:app/core-app.js')<0||template.indexOf('@inject:script:app/storage-guard.js')>template.indexOf('@inject:script:app/core-app.js'))throw new Error('Storage guard must execute before the legacy core');
const templateScripts=[...template.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
const expectedTemplateScripts=loadOrder.scripts.filter(s=>!lateScripts.includes(s));
if(JSON.stringify(templateScripts)!==JSON.stringify(expectedTemplateScripts))throw new Error('Template script order drifted from src/data/load-order.json');
const templateStyles=[...template.matchAll(/\/\* @inject:style:([^*]+?) \*\//g)].map(m=>m[1].trim());
// Roast #163: CSS load order lives once in src/data/style-order.json.
const styleOrder=JSON.parse(read('src/data/style-order.json'));
if(JSON.stringify(templateStyles)!==JSON.stringify(styleOrder.styles))throw new Error('Template style order drifted from src/data/style-order.json');
// Roast #204: duplicate CSS selectors across the inlined bundle. The
// inlined bundle is one cascade, so the same selector in two files is a
// silent override, not two rules. Exact-duplicate rule blocks (same
// selector,same declarations,same file) are always a bug. Cross-file
// repeats are allowed ONLY for the documented intentional overrides below:
//   - comfort.css (reference-reader comfort + html[data-theme] light/dusk variants, R2 #648)
//     intentionally re-scopes .top/.side/.reference rules per theme;
//   - readability.css .tagRefLink vs bracket-links.css .tagRefLink:
//     readability layers a border/background on the base link style;
//   - scratch-architecture.css .skipLink vs exam-navigator.css .skipLink:
//     scratch intentionally restyles the skip link for its print/focus
//     context (later in load order,so it wins).
// Anything else that repeats a selector across files fails here.
function cssRules(file){
  // Round 2 (latent,exposed 30 Nov 2026 by a base.css edit): this used to
  // flatten @media blocks, so `.top .kbd{display:none}` at 560px and at
  // 900px looked like an exact duplicate although the two rules can never
  // apply at the same time. Rules are keyed by media context + selector,
  // like cssContexts() below — only a repeat in the SAME context fails.
  const src=read(file).replace(/\/\*[\s\S]*?\*\//g,'');
  const rules=new Map();
  const add=(ctx,sel,decl)=>{const key=ctx+' || '+sel;rules.set(key,(rules.get(key)||[]).concat([decl]));};
  let i=0;
  while(i<src.length){
    if(!src[i]||src[i].trim()===''){i++;continue}
    const j=src.indexOf('{',i);if(j===-1)break;
    const header=src.slice(i,j).trim();
    let depth=1,k=j+1;while(k<src.length&&depth){if(src[k]==='{')depth++;else if(src[k]==='}')depth--;k++}
    const body=src.slice(j+1,k-1);
    if(header.startsWith('@media')){
      const ctx=header.replace(/\s+/g,' ');
      for(const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g))add(ctx,m[1].trim().replace(/\s+/g,' '),m[2].trim().replace(/\s+/g,' '));
    }else if(!header.startsWith('@')){
      add('top',header.replace(/\s+/g,' '),body.trim().replace(/\s+/g,' '));
    }
    i=k;
  }
  return rules;
}
const cssFiles=[];
for(const dir of [path.join(root,'src/styles'),path.join(root,'src/features')]){const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.css'))cssFiles.push(path.relative(root,p))}};walk(dir)}
const allowCrossFile=new Set([
  ':root', // readability.css adds --examText/--examCode/--examLine reading vars
  '.tagRefLink','.tagRefLink:hover', // readability layers on bracket-links
  '.skipLink', // scratch restyles exam-navigator's skip link
  '.reference', // base.css and readability.css both style the reference root
// Roast #642 (2 Dec 2026): the file-wide overrideLayers exemption is gone —
// these named selectors are the whole exemption now, each with its reason.
// A new cross-file repeat of any OTHER selector fails the gate.
  // comfort shell layer (reference-comfort.css restyles the shell; loads after base.css):
  'body',
  '.top',
  '.side',
  '.btn.primary',
  '.navbtn',
  '.navbtn:hover,.navbtn.active',
  'pre',
  '.copybtn',
  'a',
  // readability density layer (readability.css restyles cards/reference per density):
  '.card',
  '.card h2,.card h3',
  '.reference details',
  '.reference summary',
  // reader components (reference-comfort.css restyles reference-reader.css components; comfort loads after reader):
  '#referenceView .refReaderToolbar h1',
  '#referenceView .refReaderCanvas',
  '#referenceView .refReaderTocWrap',
  '#referenceView #refReaderFilter',
  '#referenceView .refReaderQuick',
  '#referenceView .refReaderQuick .btn',
  '#referenceView .refReaderGroup',
  '#referenceView .refReaderGroup>summary',
  '#referenceView .refReaderLink',
  '#referenceView .refReaderLink:hover,#referenceView .refReaderLink:focus-visible',
  '#referenceView .refReaderLink.active',
  '#referenceView .refReaderArticleCol',
  '#referenceView .refReaderArticleCol .reference',
  '#referenceView:fullscreen',
  '#referenceView .refReaderCanvas,body.referenceReaderMode #referenceView .refReaderCanvas',]);
// Roast #636: the old blanket exemption ("any selector containing
// [data-theme] selectors skip the cross-file duplicate check")
// masked real duplicates. Only the NAMED selectors in this set may
// repeat across files as intentional theme-layer overrides. The set is
// EMPTY today — no [data-theme] selector repeats across
// files (verified 29 Nov 2026) — so every themed selector is now checked
// like any other. Add a selector here with a reason if a genuine
// theme-layer repeat is ever needed; do not restore the blanket rule.
const themeOverrideAllowlist=new Set([
  // (empty — see the comment above)
]);
for(const f of cssFiles){
  const rules=cssRules(f);
  for(const [key,decls] of rules){
    const dupes=decls.filter((d,i)=>decls.indexOf(d)!==i);
    if(dupes.length)throw new Error('Duplicate CSS rule in '+f+': '+key+' repeats identical declarations in the same context');
  }
}
const selectorOwners=new Map();
for(const f of cssFiles){
  // Round 2 (latent, unmasked until #603 was fixed): the cross-file check
  // used to flatten @media blocks, so a selector defined at top level in
  // one file and inside a @media query in another (base.css's
  // @media(max-width:760px){.paletteFooter{display:none}} vs scratch's
  // top-level .paletteFooter layout) was flagged as a duplicate although
  // the two rules can never apply to the same element at the same time.
  // Ownership is now keyed by media context, like the same-file check
  // (roast #637): only a repeat in the SAME context across files fails.
  for(const [ctx,sel] of cssContexts(f)){
    if(allowCrossFile.has(sel))continue;
    if(themeOverrideAllowlist.has(sel))continue;
    const key=ctx+' || '+sel;
    if(selectorOwners.has(key)&&selectorOwners.get(key).file!==f)throw new Error('Duplicate CSS selector across files: '+sel+' in '+selectorOwners.get(key).file+' and '+f+' ('+(ctx==='top'?'top level':ctx)+') (roast #204; dedupe or add to the allowlist in source-hygiene.mjs with a reason)');
    selectorOwners.set(key,{file:f});
  }
}
const featureStyles=[];
for(const dir of [path.join(root,'src/styles'),path.join(root,'src/features')]){const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.css'))featureStyles.push(path.relative(path.join(root,'src'),p))}};walk(dir)}
for(const s of templateStyles)if(!featureStyles.includes(s))throw new Error('Template injects a style file that does not exist: '+s);
for(const s of featureStyles)if(!templateStyles.includes(s))throw new Error('Style file is not injected by the template: '+s);

// Roast #654: style-order.json must be formatted JSON (2-space indent),
// like load-order.json — a single-line blob is unreviewable in diffs.
// Roast #658 (Round 2): load-order.json and build.json get the same
// 2-space formatting assertion as style-order.json (roast #654) — the
// three files are parallel sources of truth and a single-line blob is
// unreviewable in diffs in any of them.
for(const f of ['src/data/load-order.json','src/data/build.json']){
  const raw=read(f);
  if(raw!==JSON.stringify(JSON.parse(raw),null,2)+'\n')throw new Error(f+' is not formatted JSON; reformat with 2-space indent and a trailing newline');
}
const styleOrderRaw=read('src/data/style-order.json');
if(styleOrderRaw!==JSON.stringify(JSON.parse(styleOrderRaw),null,2)+'\n')throw new Error('src/data/style-order.json is not formatted JSON; run: node -e "const fs=require(\'fs\');const j=JSON.parse(fs.readFileSync(\'src/data/style-order.json\',\'utf8\'));fs.writeFileSync(\'src/data/style-order.json\',JSON.stringify(j,null,2)+\'\\n\')"');
// Roast #789 (Round 2): CHANGELOG.md had two `# Changelog` H1 headings
// (one at the top, one before V34.74.0) — a second H1 breaks the document
// outline and any tool that reads the first heading as the title.
if(read('CHANGELOG.md').split('\n').filter(l=>l==='# Changelog').length!==1)throw new Error('CHANGELOG.md must have exactly one `# Changelog` H1 heading');
// Roast #587: the six non-browser smoke files were single-line minified
// code (7–53 lines, up to ~3,900 chars per line) — diffs unreadable, a
// failure undebuggable. They were reflowed to one statement per line
// (29 Nov 2026, /tmp/format_smoke.py — a tokenizer that treats strings,
// template literals, comments and regexes as atomic tokens; verified by
// identical token streams before/after + node --check). Measured after
// the reflow: 165–229 lines per file, longest line 1,349 chars (a single
// in-page script inside a template literal — newlines cannot go inside
// it without changing the string, so the ceiling allows it).
// browser-smoke.mjs is excluded: it was already multi-line.
for(const f of ['import-safety-smoke','passer-loop-smoke','reference-find-smoke','reliability-smoke','session-lifecycle-smoke','tooling-smoke']){
  const lines=read('tools/smoke/'+f+'.mjs').split('\n');
  if(lines.length<50)throw new Error('Smoke file '+f+'.mjs is suspiciously short ('+lines.length+' lines); it may have been re-minified (roast #587)');
  const longest=Math.max(...lines.map(l=>l.length));
  if(longest>1400)throw new Error('Smoke file '+f+'.mjs has a line of '+longest+' chars (>1400); reflow it to one statement per line (roast #587)');
}
// Roast #649: !important is a downward-only ratchet. Counted 2 Dec 2026:
// 37 across the bundle (comfort 12, base 6, paper-dusk 5, readability 5,
// vintage 3, command-layer 2, exam-integration 1, runtime-diagnostics 1,
// exam-navigator 1, scratch 1, reference-reader 0) — down from 49 at the
// 29 Nov 2026 roast count and 46 on 1 Dec 2026: the 9 reference-reader
// !important were removed 2 Dec 2026 (roast #657) by relying on specificity
// instead, verified by file-mode browser smoke + computed-style probe.
// The ceiling locks the new count and only moves down — removing an
// !important is a fix, adding one needs a deliberate decision recorded
// here. (Roast #649's full removal needs browser verification and stays
// deferred; see docs/KNOWN-LIMITATIONS.md.)
// Roast #640 (Round 2): comments are stripped before counting — an
// !important mentioned inside a CSS comment is not an override, and the
// old raw count would have failed the gate on a comment edit. The error
// now names the per-file breakdown so a +1 can be attributed.
const importantByFile=cssFiles.map(f=>[f,(read(f).replace(/\/\*[\s\S]*?\*\//g,'').match(/!important/g)||[]).length]);
const importantCount=importantByFile.reduce((n,[,c])=>n+c,0);
if(importantCount>37)throw new Error('!important count grew above the ratchet ceiling: '+importantCount+' > 37 (per file: '+importantByFile.filter(([,c])=>c).map(([f,c])=>f+'='+c).join(', ')+'); remove an !important or record an owner decision');
// Roast #656: :root ownership. Colour variables live ONLY in base.css
// (dark defaults) and the theme files (paper-dusk, vintage-coverage;
// comfort.css carries no variable block). Reading variables (--exam*)
// live ONLY in readability.css. A :root block anywhere else is a second
// source of truth for the theme.
const colourVarOwners=new Set(['src/styles/base.css','src/styles/themes/paper-dusk.css','src/styles/themes/vintage-coverage.css']);
for(const f of cssFiles){
  const src=read(f).replace(/\/\*[\s\S]*?\*\//g,'');
  if(!/:root\s*\{/.test(src))continue;
  if(f==='src/features/readability/readability.css')continue; // reading vars only — checked below
  if(!colourVarOwners.has(f))throw new Error(':root block in '+f+'; colour variables live only in base.css and the theme files (roast #656)');
  for(const m of src.matchAll(/--(exam[a-zA-Z]+)\s*:/g))throw new Error('Reading variable --'+m[1]+' in '+f+'; reading variables live only in readability.css');
}
for(const f of cssFiles.filter(f=>f!=='src/features/readability/readability.css')){
  const src=read(f).replace(/\/\*[\s\S]*?\*\//g,'');
  if(/--exam[a-zA-Z]+\s*:/.test(src))throw new Error('Reading variable defined outside readability.css: '+f);
}
// Roast #664: every defined --variable must be referenced via var(--x)
// somewhere in the CSS bundle. An unreferenced definition is dead weight
// (the four unused v-* tokens deleted by roast #653 are the example).
// Documented spares (defined now, referenced later) go in this set.
const varSpares=new Set([
  // (empty — every defined variable is referenced today, verified 29 Nov 2026)
]);
const allCss=cssFiles.map(f=>read(f).replace(/\/\*[\s\S]*?\*\//g,'')).join('\n');
const definedVars=new Set([...allCss.matchAll(/--([a-z0-9-]+)\s*:/g)].map(m=>m[1]));
const referencedVars=new Set([...allCss.matchAll(/var\(--([a-z0-9-]+)\)/g)].map(m=>m[1]));
for(const v of definedVars)if(!referencedVars.has(v)&&!varSpares.has(v))throw new Error('CSS variable --'+v+' is defined but never referenced via var(--'+v+'); delete it or add it to varSpares with a reason');
// Roast #637: same-file selector repeats, MEDIA-AWARE. The old roast
// count (".top x3, .main x4" in base.css) was a naive regex count — those
// are the same selector once at top level and again inside @media blocks,
// which is correct responsive design, not duplication (base.css has ZERO
// same-context repeats, verified 29 Nov 2026). Only a repeat in the SAME
// file AND the SAME context (top level, or the same @media query) fails.
// Seeded allowlist:
//   - the 55 reference-comfort.css selectors below (roast #641): the
//     intentional whole-shell override layer — later rules refine earlier
//     ones by design, now named one by one instead of exempting the file.
//   - the five vintage-coverage.css parchment pairs below: the moved
//     paper-dusk rules (roast #647) that still contribute properties the
//     later vintage rule does not set (e.g. .top color/border-bottom).
//     The seven fully-shadowed pairs were deleted, not allowlisted.
const sameFileAllowlist=new Set([
  'html[data-theme="parchment"] .top',
  'html[data-theme="parchment"] .side',
  'html[data-theme="parchment"] #referenceView .refReaderLink.active',
  'html[data-theme="parchment"] #referenceView .reference',
  'html[data-theme="parchment"] #referenceView .reference blockquote',
// Roast #641 (2 Dec 2026): the whole-file exemption for reference-comfort.css
// is gone — these 55 named selectors are the whole exemption. The file refines
// the same selectors across its V34.67/68/74 layers by design (later rules
// refine earlier ones); each repeat below is one of those intentional layer
// refinements. Any OTHER same-file repeat fails the gate.
  '#referenceView .refReaderTocWrap',
  '#referenceView .refReaderQuick .btn',
  '#referenceView .reference',
  '#referenceView .reference details',
  '#referenceView .reference details[open]>summary',
  '#referenceView .reference summary',
  '#referenceView .reference pre',
  '#referenceView .reference a',
  '#referenceView .reference blockquote',
  '#referenceView .reference table thead th',
  '#referenceView .reference tbody tr:nth-child(even)',
  '#referenceView .reference h2',
  '#referenceView .refReaderLink.active',
  '#referenceView .refReaderLink:hover,#referenceView .refReaderLink:focus-visible',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot details',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot summary',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot details[open]>summary',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot a',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot blockquote',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot table thead th',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot tbody tr:nth-child(even)',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot tbody tr:hover',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot h2',
  '#referenceView .refExamQuickstart',
  '#referenceView .refExamQuickstart h3',
  '#referenceView .refExamQuickstart .quickLinks a',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot .refExamQuickstart',
  'html[data-theme="dusk"] #referenceView .reference#referenceRoot .refExamQuickstart h3',
  'html:is([data-theme="parchment"],[data-theme="paper"]) body',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .top',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .side',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .navbtn:hover',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .navbtn.active',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .main',
  'html:is([data-theme="parchment"],[data-theme="paper"]) :is(.card,.result,.target,.decoder,.boardCard,.scanHost,.resumeCard,.detectCard,.gateItem,.shortcut,.cmdItem,.cmdList,.rec)',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .main :is(.hero h1,.card h2,.card h3)',
  'html:is([data-theme="parchment"],[data-theme="paper"]) :is(.btn,.quick,.opsTab,.signal):hover',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .btn.primary',
  'html:is([data-theme="parchment"],[data-theme="paper"]) :is(input,select,textarea,.searchbar input,#refReaderFilter)',
  'html:is([data-theme="parchment"],[data-theme="paper"]) :is(input,select,textarea,.searchbar input):focus',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .progress,html:is([data-theme="parchment"],[data-theme="paper"]) .scoreBar',
  'html:is([data-theme="parchment"],[data-theme="paper"]) :is(.flow .step,.evidenceGrid label,.portChip,.credTable,.credWrap,.serviceTable,.preflightTable,.graphShell)',
  'html:is([data-theme="parchment"],[data-theme="paper"]) pre',
  'html:is([data-theme="parchment"],[data-theme="paper"]) .copybtn',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .refReaderTocWrap',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .refReaderLink.active',
  // R2 #648 (2 Dec 2026): intentional layered repeat — the V34.68 rule (bg #d9ebe0) and the V34.73 override (bg #cee0e1) share this selector; the old file escaped the gate only because the two spellings differed by comma spacing (`,body` vs `,\nbody`).
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .refReaderLink:hover,html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .refReaderLink:focus-visible',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .refReaderQuick .btn',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #refFindBar',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .reference pre',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .reference',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .reference details',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .reference table thead th',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .reference tbody tr:nth-child(even)',
  'html:is([data-theme="parchment"],[data-theme="paper"]) #referenceView .reference tbody tr:hover',
]);
function cssContexts(file){
  const src=read(file).replace(/\/\*[\s\S]*?\*\//g,'');
  const out=[];let i=0;
  while(i<src.length){
    if(!src[i]||src[i].trim()===''){i++;continue}
    const j=src.indexOf('{',i);if(j===-1)break;
    const header=src.slice(i,j).trim();
    let depth=1,k=j+1;while(k<src.length&&depth){if(src[k]==='{')depth++;else if(src[k]==='}')depth--;k++}
    const body=src.slice(j+1,k-1);
    if(header.startsWith('@media')){
      for(const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g))out.push([header,m[1].trim().replace(/\s+/g,' ')]);
    }else if(!header.startsWith('@'))out.push(['top',header.replace(/\s+/g,' ')]);
    i=k;
  }
  return out;
}
for(const f of cssFiles){
  const seen=new Map();
  for(const [ctx,sel] of cssContexts(f)){
    const key=ctx+' || '+sel;
    if(seen.has(key)&&!sameFileAllowlist.has(sel))throw new Error('Same-file selector repeat in '+f+': '+sel+' appears twice in '+(ctx==='top'?'top level':ctx)+'; merge the rules or add the selector to sameFileAllowlist with a reason (roast #637)');
    seen.set(key,1);
  }
}

// Roast #665 (Round 2): the template's inline <style id="oscpUxFixes">
// block was invisible to every CSS gate — not in style-order.json, not
// minified, not counted, not scanned. It stays inline (moving it would
// change the cascade it deliberately wins), but it is now scanned here:
// no :root, no !important, no same-block duplicate selector, and its byte
// size is reported in build-report.json as templateInlineCssBytes.
const templateInlineStyles=[...template.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]);
for(const block of templateInlineStyles){
  const stripped=block.replace(/\/\*[\s\S]*?\*\//g,'');
  if(/:root\s*\{/.test(stripped))throw new Error('Template inline <style> defines a :root block; colour variables live only in base.css and the theme files');
  if(/!important/.test(stripped))throw new Error('Template inline <style> uses !important; it is outside the !important ratchet');
  const sels=[];
  // Media-aware (roast #637): .top inside @media(max-width:1100px) and
  // .top inside @media(max-width:900px) are different contexts, not a repeat.
  {
    let i=0;const src=stripped;
    while(i<src.length){
      if(!src[i]||src[i].trim()===''){i++;continue}
      const j=src.indexOf('{',i);if(j===-1)break;
      const header=src.slice(i,j).trim();
      let depth=1,k=j+1;while(k<src.length&&depth){if(src[k]==='{')depth++;else if(src[k]==='}')depth--;k++}
      const body=src.slice(j+1,k-1);
      if(header.startsWith('@media'))for(const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g))sels.push(header+' || '+m[1].trim().replace(/\s+/g,' '));
      else if(!header.startsWith('@'))sels.push('top || '+header.replace(/\s+/g,' '));
      i=k;
    }
  }
  const seenInline=new Set();
  for(const s of sels){if(seenInline.has(s))throw new Error('Template inline <style> repeats selector '+s);seenInline.add(s)}
}
// Roast #705 (Round 2): comfort.css's five @media print blocks must agree
// on ONE reference text colour — they used to carry #172127, #162027 and
// #111, so which colour printed depended on cascade order. The blocks stay
// (they scope different selectors), but the colour is now one value.
{
  // R2 #716 (2 Dec 2026): comfort is split; the print blocks live in both files.
  const comfort=read('src/features/reference-find/reference-comfort.css')+read('src/features/reference-find/reference-comfort-light.css');
  const printColours=new Set();
  for(const m of comfort.matchAll(/@media print\{([\s\S]*?)\}(?=\s*(?:\/\*|$|@media|body|\.))/g)){
    for(const c of m[1].matchAll(/#referenceView \.reference[^}]*color:\s*(#[0-9a-f]{6})/gi))printColours.add(c[1].toLowerCase());
  }
  if(printColours.size>1)throw new Error('comfort.css @media print blocks disagree on the reference colour: '+[...printColours].join(', ')+'; keep one print reference colour (roast #705)');
}

const workflow=read('.github/workflows/ci.yml');
if(workflow.includes('Finalize V34.51 source-coupled test migration'))throw new Error('Obsolete V34.51 CI migration shim returned');
// Roast #640: the pinned GitHub Actions in ci.yml must equal the pins
// documented in docs/RELEASE-PROCESS.md (version tag AND commit SHA).
// A quiet bump in one place and not the other is how a supply-chain
// pin drifts. RELEASE-PROCESS.md lists them as
// `actions/checkout@v7.0.1` → `<sha>` lines.
const releaseProcess=read('docs/RELEASE-PROCESS.md');
for(const action of ['actions/checkout','actions/setup-node']){
  const docPin=releaseProcess.match(new RegExp('`'+action.replace('/','\\/')+'@(v[0-9.]+)`\\s*→\\s*`([0-9a-f]{40})`'));
  if(!docPin)throw new Error('docs/RELEASE-PROCESS.md does not pin '+action+' in the expected `action@version` → `sha` form');
  const ciUses=[...workflow.matchAll(new RegExp('uses:\\s*'+action.replace('/','\\/')+'@([0-9a-f]{40})\\s*#\\s*(v[0-9.]+)','g'))].map(m=>[m[1],m[2]]);
  if(!ciUses.length)throw new Error('ci.yml does not pin '+action+' with a SHA and version comment');
  for(const [sha,ver] of ciUses){
    if(sha!==docPin[2]||ver!==docPin[1])throw new Error('CI pin drift for '+action+': ci.yml uses '+action+'@'+sha+' # '+ver+' but docs/RELEASE-PROCESS.md pins '+docPin[1]+' @ '+docPin[2]);
  }
}

console.log(`Source hygiene passed: ${files.length} JS modules; transactional imports have one owner; schema version has one source; tied startup bands are explicit.`);
