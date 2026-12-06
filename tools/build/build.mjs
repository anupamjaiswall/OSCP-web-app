import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {minifyJs,minifyCss,minifyHtml} from './minify.mjs';
import {generateInventory,storageRegistryText} from './generate-inventory.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const meta=JSON.parse(read('src/data/build.json'));
const quality=JSON.parse(read('src/data/quality.json'));

if(!/^\d+\.\d+\.\d+$/.test(meta.version)) throw new Error('Invalid semantic build version');
if(!/^V\d+$/.test(meta.label)) throw new Error('Invalid build label');
if(!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) throw new Error('Invalid build date');

function syncReadmeVersion(){
  const p=path.join(root,'README.md');
  const start='<!-- build-version:start -->',end='<!-- build-version:end -->';
  const current=fs.readFileSync(p,'utf8');
  if(!current.includes(start)||!current.includes(end)) throw new Error('README build-version markers are missing');
  const block=start+'\n**V'+meta.version+' — exam-time, offline-first OSCP/OSCP+ methodology and decision-support app.**\n'+end;
  const next=current.replace(/<!-- build-version:start -->[\s\S]*?<!-- build-version:end -->/,block);
  if(next!==current)fs.writeFileSync(p,next);
}
// Roast #606: the README sync used to run before the size checks, so a
// failed build left a modified README (dirty git status) behind. It now
// runs only after every gate passes, at the end of the file.

let html=minifyHtml(read('src/app/template.html')); // Size cut Nov 2026: whitespace-only HTML minify (rendering-identical; <pre>/<textarea>/<script>/<style> verbatim, @inject markers survive).
// One explicit load order lives in src/data/load-order.json: the template injects
// every script except the late scripts, in that order; the late scripts are
// appended before </body> so they can extend the artifact without enlarging it.
// Roast #166/#607/#618: the late tail is DERIVED, not listed and not
// positional. The template's @inject:script: markers name the injected
// scripts; the late scripts are exactly the load-order entries the
// template does NOT inject. No separate lateScripts list, no slice(-6),
// and no hard-coded six-name literal duplicated in build.mjs and
// validate.mjs — a new script at the end of load-order.json can no longer
// silently change which files are "late".
const loadOrder=JSON.parse(read('src/data/load-order.json'));
const templateScriptsEarly=[...html.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
const lateScripts=loadOrder.scripts.filter(s=>!templateScriptsEarly.includes(s));
// Roast #631 (Round 2): the expected late-tail count lives once, in
// src/data/load-order.json as lateScriptCount — build.mjs, validate.mjs
// and source-hygiene.mjs all read it, so adding a seventh late script
// means editing load-order.json, not three tools.
const lateScriptCount=Number.isInteger(loadOrder.lateScriptCount)?loadOrder.lateScriptCount:6;
if(lateScripts.length!==lateScriptCount) throw new Error('Late-script tail must be exactly the '+lateScriptCount+' load-order entries the template does not inject, got '+lateScripts.length+': '+lateScripts.join(', '));
// Roast #163: CSS load order lives once in src/data/style-order.json.
const styleOrder=JSON.parse(read('src/data/style-order.json'));
const templateStyles=[...html.matchAll(/\/\* @inject:style:([^*]+?) \*\//g)].map(m=>m[1].trim());
if(JSON.stringify(templateStyles)!==JSON.stringify(styleOrder.styles)) throw new Error('Template style order drifted from src/data/style-order.json');
const templateScripts=[...html.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
const expectedTemplateScripts=loadOrder.scripts.filter(s=>!lateScripts.includes(s));
if(JSON.stringify(templateScripts)!==JSON.stringify(expectedTemplateScripts)) throw new Error('Template script order drifted from src/data/load-order.json');
// Roast #42: deterministic offline minify for injected JS/CSS —
// whitespace/comments only, no renaming (see tools/build/minify.mjs).
// Measured saving on V34.80 source: JS ~13.7 KB, CSS ~5.1 KB.
html=html.replace(/\/\* @inject:style:([^*]+?) \*\//g,(_,f)=>minifyCss(read('src/'+f.trim())));
// Roast #609: template-injected scripts get the same </script escaping as
// the late scripts and the reference payload. Today no src/ JS file
// contains the literal </script, but the first one silently truncates
// the artifact at parse time; the escaping pass makes that impossible.
html=html.replace(/\/\* @inject:script:([^*]+?) \*\//g,(_,f)=>minifyJs(read('src/'+f.trim())).replace(/<\/script/gi,'<\\/script'));
// Roast #667 (2 Dec 2026): the late tail gets boot-stage markers too —
// load-order positions 33–38, one per late script, emitted immediately
// after its script, so the 1–38 renumber covers every script and
// 'complete-scripts' still means all 38 loaded. The base is derived,
// not hard-coded: the template holds 'start' + 32 numbered markers +
// 'complete-scripts', so the late tail starts at (markers − 2) + 1 = 33.
// The stage name is the script's basename (reference-find, passer-loop,
// tooling-2026, reliability-safety, import-safety, exam-freeze).
const templateStageCount=(html.match(/__OSCP_BOOT_STAGE__='/g)||[]).length-2;
const lateStageBase=templateStageCount+1;
const lateHtml=lateScripts.map((f,i)=>{
  const label=lateStageBase+i+'-'+path.basename(f,'.js');
  return '<script>'+minifyJs(read('src/'+f)).replace(/<\/script/gi,'<\\/script')+'</script>\n<script>window.__OSCP_BOOT_STAGE__=\''+label+'\';console.log(\'[OSCP_BOOT_STAGE]\',\''+label+'\');</script>';
}).join('\n');
// Roast #630 (Round 2): the template's 'complete-scripts' boot marker ran
// BEFORE the late tail was appended, so it lied — six scripts loaded after
// it. Move the marker to after the late tail (emit it here, from the build,
// not from the template) so 'complete-scripts' means all scripts loaded.
const completeMarker=`<script>window.__OSCP_BOOT_STAGE__='complete-scripts';console.log('[OSCP_BOOT_STAGE]','complete-scripts');</script>`;
if(!html.includes(completeMarker)) throw new Error('Template lost its complete-scripts boot marker; build.mjs moves it after the late tail (roast #630)');
html=html.replace(completeMarker,'');
html=html.replace('</body>',lateHtml+'\n'+completeMarker+'\n</body>');
const manifest=JSON.parse(read('src/content/manifest.json'));
// Roast #608: validate manifest entries before joining them, so a missing
// fragment fails with the manifest entry and phase instead of a raw ENOENT.
for(const f of manifest.files){
  if(!fs.existsSync(path.join(root,'src/content/'+f))) throw new Error('manifest.json entry missing: '+f);
}
// Roast #632 (Round 2): the two AD files are part of the shipped
// app (iframes), but the build never checked they exist — a deleted AD
// file used to produce a "successful" build with 404ing iframes.
const adFiles=['src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html','src/content/30-active-directory/ad-commands-quick-reference.html'];
for(const f of adFiles){
  if(!fs.existsSync(path.join(root,f))) throw new Error('Linked AD reference missing: '+f);
}
// 6 Dec 2026 (AD INLINE, user instruction "do it then, however it works",
// 6 Dec 2026): the two full AD reference pages are now INLINED into the
// single-file artifact as static iframe srcdoc attributes — a lone
// index.html download contains them and works offline, no folder needed.
// Mechanism: build-time only. The template carries one srcdoc marker per
// iframe (`<!-- @inject:ad-srcdoc-bloodhound -->` / `...-adcommands`);
// the build replaces each marker with the minified page, escaped for a
// single-quoted attribute (`&` -> `&amp;`, `'` -> `&#39;` — `"` stays
// literal inside single quotes, so escaping costs ~7 KB total, not the
// ~63 KB a double-quoted attribute would cost). Two parse layers make
// the escaping exact: the browser decodes the attribute entities, then
// parses the result as the iframe document, so a source `&amp;` becomes
// `&amp;amp;` in the attribute and renders as `&` again. No `</script`
// escaping is needed: inside a quoted attribute value `</script>` is
// plain text to the outer parser, and the AD pages contain no
// `</iframe>`. This is NOT the banned dynamic `.srcdoc =` sink (audit.mjs
// bans JS assignment of srcdoc): the value is a fixed build-time string
// from the trusted local AD sources, never user input, and no app JS
// writes srcdoc. The iframes keep sandbox="allow-scripts
// allow-same-origin", so the pages' own scripts (command builders, tab
// switcher, theme sync via parent.document) run exactly as they did as
// file iframes, and the parent can still read contentDocument for the
// missing-file check and anchor jumps (see navigation-reliability.js).
// Genuine savings applied before the limit raise (measured 6 Dec 2026):
// the AD payload is minified with the same deterministic minifiers as
// the bundle — minifyHtml (raw 689,401 -> 683,243), minifyJs on the two
// inline scripts (71,345 -> 63,870, -7,475) and minifyCss on the inline
// <style> blocks (31,898 -> 29,401, -2,497) — plus non-attribution HTML
// comments stripped (-3,209; the sinogear attribution comments are kept).
// Total inlined: 683,243 - 13,181 = 670,062 minified bytes, 677,480
// escaped bytes in the artifact. No methodology, CVE-2026 row, checklist
// or reference content was deleted to make room; the remaining growth is
// covered by the owner-authorised limit raise recorded in quality.json.
function adSrcdocPayload(file){
  let s=minifyHtml(read(file));
  // Strip non-attribution HTML comments (rendering-neutral section
  // labels); the sinogear attribution comments stay. Safe globally:
  // neither AD page contains `<!--` inside a <script>/<style> block.
  s=s.replace(/<!--[\s\S]*?-->/g,m=>/sinogear|Local copy|permission/i.test(m)?m:'');
  // Minify the pages' own inline JS/CSS with the bundle minifiers.
  // Function replacers throughout: the payload contains `$` (shell
  // variables) that a string replacer would treat as $-patterns.
  s=s.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi,(m,code)=>m.replace(code,()=>minifyCss(code)));
  s=s.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi,(m,code)=>m.replace(code,()=>minifyJs(code)));
  return s.replace(/&/g,'&amp;').replace(/'/g,'&#39;');
}
const adSrcdocs=Object.fromEntries(adFiles.map(f=>[f,adSrcdocPayload(f)]));
const adSrcdocMarkers={'src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html':'<!-- @inject:ad-srcdoc-bloodhound -->','src/content/30-active-directory/ad-commands-quick-reference.html':'<!-- @inject:ad-srcdoc-adcommands -->'};
for(const f of adFiles){
  const marker=adSrcdocMarkers[f];
  if(!html.includes(marker)) throw new Error('AD srcdoc marker missing from template: '+marker);
  html=html.replace(marker,()=>adSrcdocs[f]);
}
const adPayloadSourceBytes=adFiles.reduce((n,f)=>n+Buffer.byteLength(read(f)),0);
const adPayloadInlinedBytes=adFiles.reduce((n,f)=>n+Buffer.byteLength(adSrcdocs[f]),0);
const referenceHtml=manifest.files.map(f=>read('src/content/'+f)).join('');
// Keep reference inert during parser boot without relying on optional browser decompression APIs.
// Size cut 29 Nov 2026: the payload is embedded RAW, not JSON.stringify'd.
// JSON string encoding cost 17,160 bytes on this payload (5,418 quotes,
// 1,155 backslashes, 10,585 newlines, each +1 byte) for zero benefit: a
// <script type="application/json"> block is already inert raw text — the
// HTML parser only ends it on a literal </script, and the payload contains
// no <script, </script or <!-- at all. The replace below is a no-op today
// and a guard for future content; the hydrator restores the guarded form.
// The previous blanket form replace(/</g,'\\u003c') inflated every HTML tag
// in the embedded reference, and JSON.stringify did the same to every
// quote and newline.
// Size cut Nov 2026: the payload is HTML-minified at build time (same
// whitespace-only pass as the template; <pre> code blocks verbatim).
// build-report.json still records the SOURCE payloadBytes below.
const referencePayload=minifyHtml(referenceHtml).replace(/<\/script/gi,'<\\/script');
html=html.replace('<!-- @inject:reference-payload -->',()=>referencePayload);

html=html
  .replaceAll('__OSCP_VERSION__',meta.version)
  .replaceAll('__OSCP_VERSION_LABEL__',meta.label)
  .replaceAll('__OSCP_BUILD_DATE__',meta.date);

// Roast #681: build-meta.js carries a hard-coded `sessionSchema:19` in
// its OSCP_BUILD object (src/app is outside the build tool's ownership),
// and its own header says it is "Generated at build time from
// src/data/build.json tokens" — but sessionSchema was never one of the
// tokens. Substitute it here, at build time, from build.json (field
// added by #616), so the shipped artifact's runtime schema always
// matches build.json. The literal in build-meta.js remains the fallback
// for direct file loads (tests, vm harness); tests/import-safety.mjs
// guards that the literal agrees with build.json (roast #671, Round 2).
if(!Number.isInteger(meta.sessionSchema))throw new Error('build.json must carry sessionSchema (roast #616/#681)');
if(!/sessionSchema:\s*\d+/.test(html))throw new Error('OSCP_BUILD sessionSchema literal missing from the built artifact; build-meta.js changed shape (roast #681)');
// Roast #623 (Round 2): the old non-global replace rewrote the FIRST
// `sessionSchema: <digits>` anywhere in the artifact — if an earlier
// injected fragment ever contained that text, the real OSCP_BUILD literal
// would stay stale while the guard above still passed. Anchor the replace
// to the window.OSCP_BUILD block and require exactly one occurrence after.
const buildBlock=html.match(/window\.OSCP_BUILD=Object\.freeze\(\{[^}]*\}\)/);
if(!buildBlock)throw new Error('OSCP_BUILD block missing from the built artifact; build-meta.js changed shape (roast #623)');
if(!/sessionSchema:\s*\d+/.test(buildBlock[0]))throw new Error('OSCP_BUILD block carries no sessionSchema literal (roast #623)');
html=html.replace(buildBlock[0],buildBlock[0].replace(/sessionSchema:\s*\d+/,'sessionSchema:'+meta.sessionSchema));
if((html.match(/sessionSchema:\s*\d+/g)||[]).length!==1)throw new Error('Expected exactly one sessionSchema literal in the built artifact after substitution (roast #623)');

// Roast #614: check for unresolved markers by their KNOWN forms only.
// The old check matched /@inject:/ anywhere in the whole artifact, so a
// methodology code sample containing the literal text "@inject:" would
// fail the build. Only the real marker forms can be unresolved now.
const unresolved=[...new Set([
  ...(html.match(/\/\* @inject:(?:style|script):[^*]*?\*\//g)||[]),
  ...(html.match(/<!-- @inject:reference-payload -->/g)||[]),
  ...(html.match(/<!-- @inject:ad-srcdoc-(?:bloodhound|adcommands) -->/g)||[]),
  ...(html.match(/__(?:OSCP_VERSION|OSCP_VERSION_LABEL|OSCP_BUILD_DATE)__/g)||[])
])];
if(unresolved.length) throw new Error('Unresolved build marker(s): '+unresolved.join(' | '));
fs.writeFileSync(path.join(root,'index.html'),html);
const bytes=Buffer.byteLength(html);
const softHeadroom=quality.artifactSoftLimitBytes-bytes;
const hardHeadroom=quality.artifactHardLimitBytes-bytes;
console.log('Built index.html ('+bytes.toLocaleString()+' bytes)');
const sha=createHash('sha256').update(html).digest('hex');
console.log('SHA-256 '+sha);
// Roast #167: provenance for the built artifact — write the hash next to it
// (validate.mjs checks the file matches) so a copied tree can be verified
// without a .git history. The file is committed alongside index.html.
fs.writeFileSync(path.join(root,'index.html.sha256'),sha+'  index.html\n');
// Roast #615: machine-readable build summary, so CI and the size tests
// can assert on numbers without parsing prose.
// Roast #612/#621 (Round 2): a failing build still writes this report, so
// it carries an explicit status — provenance (sha matches the file) is not
// shippability (under budget). status "over-budget" + shippable:false when
// either headroom is negative; size-regression.mjs and checksum.mjs read it.
// Roast #633 (Round 2): source AND minified bytes per section, so the
// minifier's saving can be reconciled from the report.
// Roast #616 (Round 2): a per-file JS size table, so the +54,461-byte
// load-order growth is attributable instead of a single opaque total.
// Roast #625/#661 (Round 2): build.json `date` is the SOURCE/version date
// (2026-11-29); `sourceDate` the version date.
// 6 Dec 2026 (CI run 47632697808, PR #21): `builtAt` used to be the real
// wall-clock build timestamp — but build-report.json and build-manifest.json
// are COMMITTED, and the CI stale-artifact gate diffs them after a rebuild,
// so a wall-clock stamp made EVERY rebuild dirty and the gate could never
// pass on a PR or a main push. Both timestamps are therefore deterministic,
// derived from the committed sourceDate (midnight UTC on the version date):
// a rebuild with no source change now produces byte-identical files. The
// real build time is not lost — the CI run log carries the wall-clock time.
// (A build that claims a later date than the version date is still avoided:
// the stamp is the version date, never today.)
const buildStamp=new Date(meta.date+'T00:00:00.000Z').toISOString();
const jsBytes=loadOrder.scripts.reduce((n,f)=>n+Buffer.byteLength(read('src/'+f)),0);
const cssBytes=styleOrder.styles.reduce((n,f)=>n+Buffer.byteLength(read('src/'+f)),0);
const jsMinBytes=loadOrder.scripts.reduce((n,f)=>n+Buffer.byteLength(minifyJs(read('src/'+f))),0);
const cssMinBytes=styleOrder.styles.reduce((n,f)=>n+Buffer.byteLength(minifyCss(read('src/'+f))),0);
const payloadMinBytes=Buffer.byteLength(referencePayload);
const templateInlineCssBytes=(read('src/app/template.html').match(/<style[^>]*>([\s\S]*?)<\/style>/gi)||[]).reduce((n,b)=>n+Buffer.byteLength(b.replace(/<\/?style[^>]*>/gi,'')),0);
const jsByFile=Object.fromEntries(loadOrder.scripts.map(f=>[f,Buffer.byteLength(read('src/'+f))]));
const buildStatus=(softHeadroom<0||hardHeadroom<0)?'over-budget':'ok';
const buildReport={version:meta.version,label:meta.label,date:meta.date,sourceDate:meta.date,builtAt:buildStamp,sessionSchema:meta.sessionSchema??null,
  bytes,sha256:sha,softHeadroom,hardHeadroom,status:buildStatus,shippable:buildStatus==='ok',
  sections:{jsBytes,cssBytes,templateBytes:Buffer.byteLength(read('src/app/template.html')),payloadBytes:Buffer.byteLength(referenceHtml),templateInlineCssBytes,adPayloadBytes:adPayloadSourceBytes},
  minified:{jsBytes:jsMinBytes,cssBytes:cssMinBytes,payloadBytes:payloadMinBytes,adPayloadBytes:adPayloadInlinedBytes},
  jsByFile};
fs.writeFileSync(path.join(root,'src/data/build-report.json'),JSON.stringify(buildReport,null,2)+'\n');
// Roast #617: record WHICH source tree produced the artifact — a per-file
// hash manifest. The sha file alone only proves the artifact matches
// itself; in a copied tree with no .git/ this proves index.html matches
// the current src/. Committed alongside index.html (see ci.yml).
// Roast #624 (Round 2): the manifest now also hashes the two linked AD
// files and the four src/data/*.json files — an AD-file or config edit
// used to change the app without changing the manifest.
// Roast #625 (Round 2): `generated` was the source date; keep it as
// `sourceDate` and add the build timestamp as `generatedAt` — deterministic
// (buildStamp, from the committed sourceDate) since 6 Dec 2026, so a
// rebuild with no source change is byte-identical (CI stale-artifact gate,
// run 47632697808); see the buildStamp note above.
const sourceManifest={generated:meta.date,sourceDate:meta.date,generatedAt:buildStamp,version:meta.version,files:{}};
for(const f of [...loadOrder.scripts.map(s=>'src/'+s),...styleOrder.styles.map(s=>'src/'+s),'src/app/template.html',...manifest.files.map(s=>'src/content/'+s),...adFiles,'src/data/build.json','src/data/quality.json','src/data/load-order.json','src/data/style-order.json']){
  sourceManifest.files[f]=createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
}
fs.writeFileSync(path.join(root,'build-manifest.json'),JSON.stringify(sourceManifest,null,2)+'\n');
// Roast #600/#800 (Round 2): the generated audit inventory is a build
// output, like build-report.json and build-manifest.json above —
// regenerated here from the just-written report + manifest, so it is
// never out of date after a build. It throws on load-order drift
// (roast #573), which fails the build loudly instead of shipping a
// stale inventory.
fs.writeFileSync(path.join(root,'docs/INVENTORY.md'),generateInventory());
// Roast #480 (3 Dec 2026): the canonical storage-key registry is a build
// output alongside the inventory — generated from the load-order JS, so
// it is never out of date after a build.
fs.writeFileSync(path.join(root,'src/data/storage-keys.json'),storageRegistryText());
// Roast #605: a build that exits 0 with an over-soft-limit artifact is a
// silent failure — the red gate used to live only in validate.mjs. The
// artifact and its provenance are already written above, so the failure
// is loud without losing the output for inspection.
if(softHeadroom<0){console.log('README version sync skipped: build failed; README still names V'+meta.version+' (build-report.json status is over-budget)');throw new Error('BUILD FAILED (soft size budget): '+bytes.toLocaleString()+' bytes exceeds soft budget '+quality.artifactSoftLimitBytes.toLocaleString()+' by '+Math.abs(softHeadroom).toLocaleString()+' bytes; cut bytes — raising the budget needs a validator change plus an owner decision recorded in quality.json artifactSizeNote (see docs/KNOWN-LIMITATIONS.md, roast #614)');}
// Roast #33: the build MUST throw when the artifact exceeds the hard limit —
// a build that exits 0 with an over-limit artifact is a silent failure.
if(hardHeadroom<0){console.log('README version sync skipped: build failed; README still names V'+meta.version+' (build-report.json status is over-budget)');throw new Error('Artifact exceeds hard size budget: '+bytes.toLocaleString()+' bytes > '+quality.artifactHardLimitBytes.toLocaleString()+' bytes; cut bytes before shipping — raising the budget needs a validator change plus an owner decision recorded in quality.json artifactSizeNote (roast #614)');}
if(softHeadroom>=0)console.log('Artifact soft-limit headroom: '+softHeadroom.toLocaleString()+' bytes');
console.log('Artifact hard-limit headroom: '+hardHeadroom.toLocaleString()+' bytes');
syncReadmeVersion();
