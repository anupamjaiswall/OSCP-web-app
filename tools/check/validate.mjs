import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PURE_CORE_FILES,PURE_CORE_TOKENS,TAG_BALANCE_LIST,countInnerHTMLAssignments} from './shared-checks.mjs'; // Round 2 #654/#655: one pure-core list and one tag list, shared with audit.mjs; #637: disciplined innerHTML counter

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
// Roast #16/#34 + auditor note (29 Nov 2026): validate used to throw at
// the FIRST failure, so the soft-size gate masked every later check and
// the operator saw one error per run. Failures are now COLLECTED and all
// reported at the end (exit code is still non-zero on any failure), so a
// single run shows the full picture. `fail` appends; `done()` throws the
// combined report and is called at the end of the default run and after
// the --links run.
const failures=[];
const fail=m=>{failures.push(m)};
function done(){if(failures.length)throw new Error(failures.length+' validation failure(s):\n- '+failures.join('\n- '))}

// Roast #233 (Content-agent follow-up, 29 Nov 2026): link-health check.
// Networked by design, so it is NOT part of the offline default run:
//   npm run validate-links  ->  node tools/check/validate.mjs --links
// HEADs every unique href="http..." in src/content/**/*.html (8 s timeout,
// redirects followed). Fails on 404/5xx/timeout; warns on 403 (bot-blocked
// hosts — help.offsec.com verifies only in a real browser) and on the
// documented known-broken URL below. Baseline 29 Nov 2026 for
// 12-online-resources.html alone: 26 unique URLs, 22x200, 3x403 (OffSec
// help only), 1x404 (lizajose.github.io/getSH/tool-cheatsheet — flagged
// in the file, not removed).
async function checkLinks(){
  // Round 2 #901: the ↗ external-link convention is a gate, not a style
  // preference — every external <a> must contain ↗ in its visible text,
  // so a candidate can tell at a glance which links leave the app. This
  // check is offline and runs before any network HEAD, so it also fails
  // fast when the network is unavailable. Covers src/content plus the
  // template (the two files the user can read); HTML comments stripped.
  {
    const stripTags=s=>s.replace(/<[^>]+>/g,'').replace(/&(?:amp|lt|gt|quot|#39);/g,' ').trim();
    const noMarker=[];
    const scanFile=p=>{
      const doc=fs.readFileSync(p,'utf8').replace(/<!--[\s\S]*?-->/g,'');
      for(const m of doc.matchAll(/<a\s+[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)){
        if(!stripTags(m[2]).includes('↗'))noMarker.push(path.relative(root,p)+' :: '+m[1]+' :: '+JSON.stringify(stripTags(m[2]).slice(0,60)));
      }
    };
    const walkHtml=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walkHtml(p);else if(e.name.endsWith('.html'))scanFile(p)}};
    walkHtml(path.join(root,'src/content'));
    scanFile(path.join(root,'src/app/template.html'));
    if(noMarker.length)fail('External links without the ↗ marker ('+noMarker.length+'):\n- '+noMarker.join('\n- '));
    else console.log('Link-health: all external anchors carry the ↗ marker.');
  }
  const urls=new Set();
  const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.html')){for(const m of fs.readFileSync(p,'utf8').matchAll(/href="(https?:\/\/[^"]+)"/gi))urls.add(m[1]);}}};
  walk(path.join(root,'src/content'));
  const knownBroken=new Map([
    ['https://faradaysec.com/cve-2026-118148-smsa-spn-jacking/','Live article verified in a browser 20 Dec 2026 (full text fetched); host hangs/refuses HEAD and GET from CI and this VM, so the checker cannot reach it. Warn, do not fail the gate on it.'],
    ['https://lizajose.github.io/getSH/tool-cheatsheet','Known 404 since 29 Nov 2026; flagged in 12-online-resources.html — removal is a content-owner decision. Warn, do not fail the gate on it.'],
    // (3 Dec 2026, roast #215): the two tmux known-404 excuses are gone —
    // the clipboard/mouse links now point at the vendored tmux/ files in
    // this repo (relative hrefs), so there is no GitHub URL left to excuse.
  ]);
  const botBlockedHosts=new Set(['help.offsec.com']); // 403 here is bot-blocking; verify in a browser
  const viaGet=[]; // hosts that reject HEAD but serve GET (not broken links)
  async function head(url){
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),8000);
    // A plain UA: some hosts 403 datacenter/unknown agents on HEAD.
    const headers={'user-agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'};
    try{
      let res;
      try{res=await fetch(url,{method:'HEAD',redirect:'follow',signal:ctrl.signal,headers});}
      catch(e){
        // 20 Dec 2026: faradaysec.com hangs on HEAD (8s timeout in CI and
        // locally) but serves GET fine — verified live in a browser the
        // same day. Same philosophy as below: HEAD is a hint, GET is the
        // verdict, so a HEAD timeout retries once as GET with a fresh
        // timeout. A GET that also fails still fails the gate.
        // (fetch-failed gets the same GET verdict)
        const ctrl2=new AbortController();
        const timer2=setTimeout(()=>ctrl2.abort(),20000);
        try{
          res=await fetch(url,{method:'GET',redirect:'follow',signal:ctrl2.signal,headers});
          if(res.status>=200&&res.status<400)viaGet.push(url+' (HEAD timeout, GET '+res.status+')');
          try{await res.body?.cancel()}catch(_){}
          return res.status;
        }finally{clearTimeout(timer2)}
      }
      if(res.status===400||res.status===404||res.status===405||res.status===501){
        // HEAD is a hint, GET is the verdict: some live hosts (e.g.
        // portswigger.net/web-security) answer 404 to HEAD but 200 to GET,
        // and techcommunity.microsoft.com answers 400 to HEAD on a live
        // post (6 Dec 2026, CI run 47632697808: the Certighost Defender
        // post 4542861 HEADs 400 but GETs 200 — the URL is correct, the
        // host rejects HEAD). A GET that also fails still fails the gate.
        const headStatus=res.status;
        // 23 Dec 2026 validation: the GET verdict needs a FRESH timeout —
        // reusing ctrl.signal meant a HEAD that ate the 8s budget aborted
        // the GET instantly (techcommunity Certighost post failed this way
        // while live in a browser).
        const ctrl3=new AbortController();
        const timer3=setTimeout(()=>ctrl3.abort(),20000);
        try{res=await fetch(url,{method:'GET',redirect:'follow',signal:ctrl3.signal,headers});}
        finally{clearTimeout(timer3)}
        if(res.status>=200&&res.status<400)viaGet.push(url+' (HEAD '+headStatus+', GET '+res.status+')');
        try{await res.body?.cancel()}catch(_){}
      }
      return res.status;
    }finally{clearTimeout(timer)}
  }
  const list=[...urls].sort();
  const failures=[],warnings=[];
  let ok=0;
  const pool=5;
  for(let i=0;i<list.length;i+=pool){
    const batch=list.slice(i,i+pool);
    const results=await Promise.all(batch.map(async url=>{
      try{return [url,await head(url),null]}
      catch(e){return [url,0,e.name==='AbortError'?'timeout after 8s':String(e.message||e)]}
    }));
    for(const [url,status,err] of results){
      if(status>=200&&status<400){ok++;continue}
      if(knownBroken.has(url)){warnings.push('KNOWN-BROKEN '+status+' '+url+' — '+knownBroken.get(url));continue}
      if(status===429||status===503){warnings.push('TRANSIENT '+status+' '+url+' — rate-limit/temporary outage, not a broken link; re-run to confirm');continue}
      if(status===403){
        let host='';try{host=new URL(url).hostname}catch(_){}
        warnings.push('403 (bot-blocked host'+(botBlockedHosts.has(host)?' — verify in a browser':'')+') '+url);
        continue;
      }
      failures.push((status||'ERR')+' '+(err||'')+' '+url);
    }
  }
  for(const w of warnings)console.warn('LINK WARNING: '+w);
  if(viaGet.length)console.log('Link-health note: HEAD-hostile, verified via GET: '+viaGet.join(' | '));
  console.log('Link-health: '+ok+' ok, '+warnings.length+' warnings, '+failures.length+' failures across '+list.length+' unique URLs in src/content/');
  if(failures.length)fail('Link-health failures ('+failures.length+'): '+failures.join(' | '));
}
if(process.argv.includes('--links')){
  await checkLinks();
  done();
  process.exit(0);
}
const html=read('index.html');
const meta=JSON.parse(read('src/data/build.json'));
const quality=JSON.parse(read('src/data/quality.json'));
const pkg=JSON.parse(read('package.json'));
const readme=read('README.md');
const changelog=read('CHANGELOG.md');

if(pkg.version!==meta.version) fail('package.json version does not match build metadata');
const expectedReadme='<!-- build-version:start -->\n**V'+meta.version+' — exam-time, offline-first OSCP/OSCP+ methodology and decision-support app.**\n<!-- build-version:end -->';
if(!readme.includes(expectedReadme))fail('README build version does not match build metadata; run npm run build');
const readmeReleaseHeads=[...readme.matchAll(/^### V\d+\.\d+\.\d+\b/gm)];
if(readmeReleaseHeads.length>3)fail('README release history exceeded the three-version limit; move older entries to CHANGELOG.md');
const changeHeads=[...changelog.matchAll(/^## V(\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})$/gm)];
// Roast #779/#795 (Round 2): the CHANGELOG head is validated against the
// VERSION only. build.json's date is the version date, not the build date
// (a clean rebuild on a later date must not fail this gate); a stale head
// date is a warning, not a failure.
if(!changeHeads.length||changeHeads[0][1]!==meta.version)fail('CHANGELOG.md first release entry must match current build version');
else if(changeHeads[0][2]!==meta.date)console.warn('CHANGELOG head date '+changeHeads[0][2]+' differs from build.json date '+meta.date+' (version date, not build date — see roast #779)');

if(!Number.isInteger(quality.artifactSoftLimitBytes)||!Number.isInteger(quality.artifactHardLimitBytes)||quality.artifactSoftLimitBytes<=0||quality.artifactHardLimitBytes<=quality.artifactSoftLimitBytes)fail('Invalid artifact size policy');
// Roast #790 (Round 2): what these numbers protect. 2,700,000 (soft) is the
// load-time/parse budget for the single-file artifact on exam hardware —
// above it the file is slow to open and risky to ship. 3,000,000 (hard) is
// the absolute ship ceiling; above it the artifact must not be distributed
// at all. Neither is a GitHub Pages limit. Raising either needs a validator
// code change PLUS an owner decision recorded in quality.json
// artifactSizeNote (roast #614); a decision alone cannot raise them.
// OWNER DECISION 30 Nov 2026: the owner approved the oversized artifact
// ("ok make it oversized no issue, ill deploy somewhere else iff
// required") and the caps were raised here from 1,500,000/1,750,000 to
// 2,000,000/2,500,000 to match quality.json. Built artifact is 1,945,903
// bytes — 54,097 under the new soft limit, 554,097 under the new hard
// limit. See quality.json artifactSizeNote and docs/KNOWN-LIMITATIONS.md.
// OWNER DECISION 6 Dec 2026 (AD INLINE): the user said "do it then,
// however it works" for inlining the two full AD reference pages
// (~677 KB inlined), which necessarily pushes the artifact past the old
// 2,000,000/2,500,000 caps after ~13 KB of genuine minification savings.
// Caps raised here from 2,000,000/2,500,000 to 2,700,000/3,000,000 to
// match quality.json; see quality.json artifactSizeNote for the measured
// size. No methodology, CVE-2026 row, checklist or reference content was
// deleted to meet the old budget.
if(quality.artifactSoftLimitBytes>2_700_000)fail('Artifact soft-limit ratchet may not exceed 2.7 MB');
if(quality.artifactHardLimitBytes>3_000_000)fail('Artifact hard-limit ratchet may not exceed 3.0 MB without an explicit validator change');
// Roast #608 (Round 2): a ratchet ABOVE the hard limit is a misconfiguration
// in itself — validate.mjs used to enforce the ratchet as "the ceiling", so
// an artifact 97,250 bytes over the hard limit passed the ratchet check.
if(quality.maxArtifactBytes>quality.artifactHardLimitBytes)fail('quality.json maxArtifactBytes ('+quality.maxArtifactBytes+') exceeds the hard limit ('+quality.artifactHardLimitBytes+'); a ratchet above the hard limit ratifies an unshippable artifact — cut bytes or re-baseline the ratchet below the hard limit');
const artifactBytes=Buffer.byteLength(html);
if(artifactBytes>quality.artifactHardLimitBytes)fail('Generated index.html exceeds hard size budget (quality.json artifactHardLimitBytes, owner: tools/build/build.mjs): '+artifactBytes+' > '+quality.artifactHardLimitBytes);
// Roast #16/#34: the soft limit is a FAILING gate, not a warning.
// Owner decision 30 Nov 2026 raised it to 2,000,000 (hard 2,500,000);
// owner decision 6 Dec 2026 (AD INLINE, "do it then, however it works")
// raised it again to 2,700,000 (hard 3,000,000) — see quality.json
// artifactSizeNote for the measured size. This gate stays red until bytes
// are cut or the owner explicitly raises the soft budget again.
// All sizes here are BYTES (Buffer.byteLength), never characters (roast #169/#236):
// the built file has multibyte characters, so a char count understates the budget.
if(artifactBytes>quality.artifactSoftLimitBytes)fail('Generated index.html exceeds soft size budget (quality.json artifactSoftLimitBytes, owner: tools/build/build.mjs; failing gate, roast #16/#34): '+artifactBytes+' bytes > '+quality.artifactSoftLimitBytes+' bytes; cut bytes — raising the budget needs a validator change plus an owner decision recorded in quality.json artifactSizeNote (roast #614)');
// Roast #167/#610: the provenance file must exist, not merely match when
// present. A tree without index.html.sha256 has no verifiable artifact.
const shaPath=path.join(root,'index.html.sha256');
if(!fs.existsSync(shaPath)) fail('index.html.sha256 is missing; run npm run build to regenerate the provenance file');
const recorded=fs.readFileSync(shaPath,'utf8').trim().split(/\s+/)[0];
const actual=createHash('sha256').update(html).digest('hex');
if(recorded!==actual)fail('index.html.sha256 does not match index.html; rebuild with npm run build');

// Roast #614: check for unresolved markers by their KNOWN forms only.
// The old check matched /@inject:/ anywhere in the whole artifact, so a
// methodology code sample containing the literal text "@inject:" would
// fail the build. Only the real marker forms can be unresolved now.
const unresolved=[...new Set([
  ...(html.match(/\/\* @inject:(?:style|script):[^*]*?\*\//g)||[]),
  ...(html.match(/<!-- @inject:reference-payload -->/g)||[]),
  ...(html.match(/__(?:OSCP_VERSION|OSCP_VERSION_LABEL|OSCP_BUILD_DATE)__/g)||[])
])];
if(unresolved.length) fail('Unresolved build marker(s): '+unresolved.join(' | '));
// Roast #625: CSP is asserted STRUCTURALLY — parse the meta tag from the
// template and require each directive inside its content attribute. The
// old substring check over the whole artifact passed if a directive was
// merely mentioned in prose or a comment.
const cspMeta=read('src/app/template.html').match(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*content="([^"]+)"[^>]*>/i)
  || read('src/app/template.html').match(/<meta[^>]*content="([^"]+)"[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/i);
if(!cspMeta) fail('CSP meta tag missing from template');
else for(const directive of ["default-src 'none'","connect-src 'none'","object-src 'none'","frame-src 'self'","form-action 'none'","base-uri 'none'","img-src 'self' data:"]){
  if(!cspMeta[1].includes(directive))fail('CSP directive missing from the meta tag content: '+directive);
}
// Roast #647 (Round 2): the same assertions against the BUILT artifact —
// the HTML minifier rewrites the template before the artifact is written,
// so a mangled shipped meta tag must not hide behind a passing template check.
const builtCspMeta=html.match(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*content="([^"]+)"[^>]*>/i)
  || html.match(/<meta[^>]*content="([^"]+)"[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/i);
if(!builtCspMeta) fail('CSP meta tag missing from built index.html (template check passed — the minifier may have mangled it)');
else for(const directive of ["default-src 'none'","connect-src 'none'","object-src 'none'","frame-src 'self'","form-action 'none'","base-uri 'none'","img-src 'self' data:"]){
  if(!builtCspMeta[1].includes(directive))fail('CSP directive missing from the built artifact meta tag: '+directive);
}
// 26 Dec 2026 regression (owner screenshot): the pinned AD Mindmap view
// embeds the companion SVG with an <img>; a data:-only img-src made the
// browser block the same-site file, so the graph never rendered. Every
// same-site <img src> in the built artifact must resolve to a published
// file, and SVG companions must parse as SVG with a viewBox.
for(const m of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)){
  const src=m[1];
  if(/^(?:data:|https?:)/i.test(src))continue;
  let asset='';try{asset=read(src)}catch(e){fail('Built <img> src does not resolve to a published file: '+src)}
  if(src.endsWith('.svg')&&!(/<svg[\s>]/.test(asset.slice(0,4096))&&/viewBox=/.test(asset.slice(0,4096))))
    fail('Companion SVG does not parse as SVG with a viewBox: '+src);
}
if(/<script\b[^>]*\bsrc\s*=/i.test(html)) fail('Runtime script source detected');
if(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref\s*=/i.test(html)) fail('Runtime stylesheet detected');
if(/<(?:script|img|link)\b[^>]*(?:src|href)=["']https?:\/\//i.test(html)) fail('Remote runtime resource detected');
const structuralEscapedNewline=/<\/script>\\n(?=<(?:main|section)\b)/i;
if(structuralEscapedNewline.test(html)) fail('Literal \\n found between a parser-stage script and structural content');
if(structuralEscapedNewline.test(read('src/app/template.html'))) fail('Template contains a structural literal \\n after a parser-stage script');

const idManifest=JSON.parse(read('src/content/manifest.json'));
// Roast #171: manifest.json has two representations of content order —
// phases[].files (bare filenames) and the flat files list (phase-prefixed).
// They must flatten to exactly the same list; one is derived from the other
// nowhere else, so this check is the enforcement.
const flattenedPhases=(idManifest.phases||[]).flatMap(p=>p.files.map(f=>p.phase+'/'+f));
if(JSON.stringify(flattenedPhases)!==JSON.stringify(idManifest.files))fail('manifest.json phases flattened != files list; edit one source of truth and regenerate');
// Roast #173: every manifest file needs a dedicated scope string in
// manifest.json "scopes" (phase/file -> scope); the content-map generator
// reads it instead of truncating the first heading.
if(!idManifest.scopes||typeof idManifest.scopes!=='object')fail('manifest.json is missing the "scopes" map (roast #173)');
else for(const f of idManifest.files)if(!idManifest.scopes[f]||!String(idManifest.scopes[f]).trim())fail('manifest.json scopes missing for '+f);
const idReference=idManifest.files.map(f=>read('src/content/'+f)).join('');
// Roast #172/#176/#178: the two AD reference files are inlined (srcdoc,
// 6 Dec 2026), not linked — but they ARE part of the app, so their 212 IDs
// and #anchors join the audit (they were previously excluded entirely).
// Their IDs are unique and do not collide with template/manifest IDs
// (verified when this check was added).
const adReferenceFiles=[
  'src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html',
  'src/content/30-active-directory/ad-commands-quick-reference.html'
];
const adReference=adReferenceFiles.map(f=>read(f)).join('');
const staticAuditHtml=read('src/app/template.html')+idReference+adReference;
const baseCss=read('src/styles/base.css');
const usedGridSpans=[...new Set([...staticAuditHtml.matchAll(/\bclass=["'][^"']*\b(span\d+)\b[^"']*["']/gi)].map(m=>m[1].toLowerCase()))];
// Roast #740 (Round 2): whitespace is normalised before matching —
// `.span3 { grid-column: span 3 }` is the same rule as the compact form,
// and the old literal check enforced formatting, not the property.
const baseCssNorm=baseCss.replace(/\s+/g,'');
const missingGridSpans=usedGridSpans.filter(cls=>{const n=cls.replace('span','');return !baseCssNorm.includes('.'+cls+'{grid-column:span'+n+'}')});
if(missingGridSpans.length) fail('Undefined base grid span class(es): '+missingGridSpans.join(', '));
// Roast #663/#650 (Round 2): duplicates are audited WITHIN each document
// separately — the two AD files are separate iframe documents, so an id
// reused inside an AD document can never collide with the main document at
// runtime, yet the old concatenated audit would have failed the build for
// it. The total count (ids) is still ratcheted above.
function dupesIn(htmlText){const list=[...htmlText.matchAll(/\bid=["']([^"']+)["']/gi)].map(m=>m[1]),s=new Set(),d=[];for(const id of list){if(s.has(id))d.push(id);s.add(id)}return[...new Set(d)]}
const idMatches=[...staticAuditHtml.matchAll(/\bid=["']([^"']+)["']/gi)],ids=idMatches.map(m=>m[1]),seen=new Set(),dupes=[];
for(const id of ids){if(seen.has(id))dupes.push(id);seen.add(id)}
const perDocDupes=[['main document',read('src/app/template.html')+idReference],['AD bloodhound',read(adReferenceFiles[0])],['AD commands',read(adReferenceFiles[1])]].flatMap(([label,doc])=>dupesIn(doc).map(d=>d+' (in '+label+')'));
if(perDocDupes.length) fail('Duplicate static IDs within one document: '+perDocDupes.join(', '));
const hrefs=[...staticAuditHtml.matchAll(/\bhref=["']#([^"']+)["']/gi)].map(m=>m[1]);
const missing=[...new Set(hrefs.filter(id=>!seen.has(id)))];
if(missing.length) fail('Broken anchors: '+missing.join(', '));
// Roast #626: the same duplicate-ID / broken-anchor audit against the
// BUILT index.html. The static audit above covers the sources; the built
// artifact is what ships, and build-time injection could collide or drop
// an id. Trial 29 Nov 2026: 788 ids, 0 dupes, 0 broken anchors.
// Roast #664 (Round 2): the built check runs over the HTML OUTSIDE
// <script> blocks — minified JS escapes quotes as \", so id="..." inside
// template literals never matched (and if the minifier ever stopped
// escaping, the same regex would false-positive on data-* attributes).
// JS-generated ids are covered by the runtime, not by this regex.
const htmlOutsideScripts=html.replace(/<script[\s\S]*?<\/script>/gi,'');
const builtIds=[...htmlOutsideScripts.matchAll(/\bid=["']([^"']+)["']/gi)].map(m=>m[1]);
const builtSeen=new Set(),builtDupes=[];
for(const id of builtIds){if(builtSeen.has(id))builtDupes.push(id);builtSeen.add(id)}
if(builtDupes.length) fail('Duplicate IDs in built index.html: '+[...new Set(builtDupes)].join(', '));
const builtHrefs=[...htmlOutsideScripts.matchAll(/\bhref=["']#([^"']+)["']/gi)].map(m=>m[1]);
const builtMissing=[...new Set(builtHrefs.filter(id=>!builtSeen.has(id)))];
if(builtMissing.length) fail('Broken anchors in built index.html: '+builtMissing.join(', '));

const loadOrder=JSON.parse(read('src/data/load-order.json'));
// Roast #166/#607/#618: the late tail is DERIVED from the template — it is
// the load-order entries the template does NOT inject (see build.mjs).
// No slice(-6), no hard-coded six-name literal duplicated in build.mjs
// and validate.mjs: a new script at the end of load-order.json can no
// longer silently change which files are "late".
const templateHtmlEarly=read('src/app/template.html');
const lateScripts=loadOrder.scripts.filter(s=>!templateHtmlEarly.includes('/* @inject:script:'+s+' */'));
// Roast #631 (Round 2): the expected count lives once, in load-order.json
// as lateScriptCount — build.mjs, source-hygiene.mjs and this file read it.
const lateScriptCount=Number.isInteger(loadOrder.lateScriptCount)?loadOrder.lateScriptCount:6;
if(lateScripts.length!==lateScriptCount)fail('Late-script tail must be exactly the '+lateScriptCount+' load-order entries the template does not inject, got '+lateScripts.length+': '+lateScripts.join(', '));
const jsFiles=loadOrder.scripts.map(s=>'src/'+s);
const js=jsFiles.map(f=>read(f)).join('\n');
const contentMap=read('docs/CONTENT-MAP.md');
for(const f of idManifest.files) if(!contentMap.includes(f)) fail('docs/CONTENT-MAP.md is stale: missing '+f);
for(const f of adReferenceFiles) if(!contentMap.includes(f)) fail('docs/CONTENT-MAP.md is stale: missing inlined AD reference '+f);
for(const p of idManifest.phases||[]) if(!contentMap.includes(p.title)) fail('docs/CONTENT-MAP.md is stale: missing phase '+p.title);
const templateHtml=read('src/app/template.html');
const templateScripts=[...templateHtml.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
if(JSON.stringify(templateScripts)!==JSON.stringify(loadOrder.scripts.filter(s=>!lateScripts.includes(s)))) fail('Template script order drifted from src/data/load-order.json');
// Roast #684: every @inject:script: marker must appear exactly once in
// the template — a duplicated marker would inline the same script twice.
if(new Set(templateScripts).size!==templateScripts.length) fail('Duplicate @inject:script: marker in template.html');
const templateStyleMarkers=[...templateHtml.matchAll(/\/\* @inject:style:([^*]+?) \*\//g)].map(m=>m[1].trim());
if(new Set(templateStyleMarkers).size!==templateStyleMarkers.length) fail('Duplicate @inject:style: marker in template.html');
// Roast #163: CSS load order lives once in src/data/style-order.json; the
// template inject markers must match it exactly, mirroring the JS rule.
const styleOrder=JSON.parse(read('src/data/style-order.json'));
const templateStyles=[...templateHtml.matchAll(/\/\* @inject:style:([^*]+?) \*\//g)].map(m=>m[1].trim());
if(JSON.stringify(templateStyles)!==JSON.stringify(styleOrder.styles))fail('Template style order drifted from src/data/style-order.json');
const callableStatic=templateHtml+'\n'+js;

const embeddedReferences=[
  [adReferenceFiles[0],'bloodhoundAclView','<!-- @inject:ad-srcdoc-bloodhound -->'],
  [adReferenceFiles[1],'adCommandsQuickRefView','<!-- @inject:ad-srcdoc-adcommands -->']
];
// 6 Dec 2026 (AD INLINE): the two AD pages are inlined as static srcdoc
// attributes at build time, not loaded from files — so the check asserts
// the srcdoc marker (not a file src) in the right view, and that no iframe
// still points at the AD files. The build (build.mjs) throws if a marker
// is missing; this check pins the mechanism from the validate side too.
for(const [file,view,marker] of embeddedReferences){
  const source=read(file);
  if(!templateHtml.includes('id="'+view+'" class="view"'))fail('Embedded reference view missing: '+view);
  if(!templateHtml.includes(marker))fail('Embedded reference srcdoc marker missing: '+marker+' (view '+view+')');
  if(/<(?:script|link|img|iframe)\b[^>]*(?:src|href)=["']https?:\/\/[^"']+/i.test(source))fail('Embedded reference has a remote runtime dependency: '+file);
}
if(templateHtml.includes('src="src/content/30-active-directory/'))fail('AD reference iframe still loads a file src — the AD pages must be inlined via srcdoc (6 Dec 2026)');
if(!html.includes("frame-src 'self'"))fail('Same-origin embedded reference frame policy missing');

const viewIds=new Set([...templateHtml.matchAll(/<section\b[^>]*>/gi)].map(m=>{const tag=m[0],id=tag.match(/\bid=["']([^"']+)["']/i)?.[1]||'',cls=tag.match(/\bclass=["']([^"']+)["']/i)?.[1]||'';return /(?:^|\s)view(?:\s|$)/.test(cls)?id:''}).filter(Boolean));
const literalViewTargets=[...new Set([...callableStatic.matchAll(/\bswitchView\(\s*["']([^"']+)["']/g)].map(m=>m[1]))];
const brokenViewTargets=literalViewTargets.filter(id=>!viewIds.has(id));
if(brokenViewTargets.length) fail('Broken switchView target(s): '+brokenViewTargets.join(', '));
const literalRefTargets=[...new Set([...callableStatic.matchAll(/\bopenRef\(\s*["']([^"']+)["']/g)].map(m=>m[1]))];
const brokenRefTargets=literalRefTargets.filter(id=>!seen.has(id));
if(brokenRefTargets.length) fail('Broken openRef target(s): '+brokenRefTargets.join(', '));
const ariaIdRefs=[...staticAuditHtml.matchAll(/\b(?:aria-controls|aria-labelledby|aria-describedby|for)=["']([^"']+)["']/gi)].flatMap(m=>m[1].split(/\s+/).filter(Boolean));
const brokenAriaRefs=[...new Set(ariaIdRefs.filter(id=>!seen.has(id)))];
if(brokenAriaRefs.length) fail('Broken ARIA/label target(s): '+brokenAriaRefs.join(', '));

if(!Number.isInteger(quality.maxInnerHTMLAssignments)||quality.maxInnerHTMLAssignments<0)fail('Invalid innerHTML ratchet');
// Roast #208: 174 is the V34.46 baseline ceiling for `.innerHTML =` assignments
// across load-order JS (142 of them in the frozen core alone, roast #210).
// The ratchet only moves down; see tools/check/ratchet-quality.mjs.
// Roast #636 (Round 2): the regex is /\.innerHTML\s*\+?=/ — the old
// /\s*=/ missed the two `root.innerHTML+=` sites in core-app.js, so the
// true count is 172, not 170 (headroom 2, not 4).
// Roast #637 (Round 2): the count is now disciplined — countInnerHTMLAssignments
// (tools/check/shared-checks.mjs) skips strings, comments and regex literals,
// so a literal mention of ".innerHTML =" can no longer inflate it. Verified
// 1 Dec 2026: disciplined count 174, equal to the old raw count, so the
// ceiling below is a true count. The count is a tripwire, not a proven sink
// inventory; see ROADMAP.md's per-file table, which is regenerated from
// this counter.
if(quality.maxInnerHTMLAssignments>174)fail('innerHTML ratchet may only move downward from the V34.46 baseline of 174');
const inner=countInnerHTMLAssignments(js);
if(inner>quality.maxInnerHTMLAssignments) fail('innerHTML assignments exceed ratchet: '+inner+' > '+quality.maxInnerHTMLAssignments);
if(!Number.isInteger(quality.maxCoreAppBytes)||quality.maxCoreAppBytes<=0)fail('Invalid legacy-core size ratchet');
// Roast #159/#160: ONE canonical core cap, in src/data/quality.json.
// The old 340,000-byte literal in this file is deleted; the cap is
// 335,773 bytes = the frozen core-app.js size measured 29 Nov 2026.
// It was 333,062 at V34.80.0 and was re-baselined after the Core &
// Scoring agent's authorised unfreeze for the scaled-scoring fix
// (roast #1–#6, +2,711 bytes). quality.json is the only place the
// number lives; see also ROADMAP.md and quality.json artifactSizeNote.
const coreBytes=Buffer.byteLength(read('src/app/core-app.js'));
if(coreBytes>quality.maxCoreAppBytes)fail('src/app/core-app.js exceeded ratchet: '+coreBytes+' > '+quality.maxCoreAppBytes+'; extract logic instead of growing the legacy core');

// Roast #43/#44/#45/#162/#217/#228/#237: size ratchets for the other
// budget drivers, all in BYTES from source (build-independent, so they can
// be checked without a fresh build). Each is a ceiling that only moves down.
function ratchetBytes(key,current,label){
  if(!Number.isInteger(quality[key])||quality[key]<=0)fail('Invalid ratchet '+key);
  if(current>quality[key])fail(label+' exceeds ratchet: '+current+' bytes > '+quality[key]+' bytes; cut bytes or record the increase in quality.json artifactSizeNote with an owner decision');
}
const cssFiles=[];
for(const dir of ['src/styles','src/features']){
  const walk=d=>{for(const e of fs.readdirSync(path.join(root,d),{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())walk(p);else if(e.name.endsWith('.css'))cssFiles.push(p)}};
  walk(dir);
}
const totalJsBytes=jsFiles.reduce((n,f)=>n+Buffer.byteLength(read(f)),0);
const totalCssBytes=cssFiles.reduce((n,f)=>n+Buffer.byteLength(read(f)),0);
const templateBytes=Buffer.byteLength(templateHtml);
const referencePayloadBytes=Buffer.byteLength(idReference);
const themeBytes=['src/features/reference-find/reference-comfort.css','src/features/reference-find/reference-comfort-light.css','src/styles/themes/parchment-system.css','src/styles/themes/parchment-palette.css'].reduce((n,f)=>n+Buffer.byteLength(read(f)),0); // R2 #716 (2 Dec 2026): comfort split counts both files
const baseCssBytes=Buffer.byteLength(read('src/styles/base.css'));
// The class attribute is "view active" on the default Start view
// (simpleExamView), so a literal class="view" match undercounts by one:
// the app has 50 views, not 49 (roast #50 was wrong on the count).
const viewCount=(templateHtml.match(/class="view(?:\s|")/g)||[]).length;
ratchetBytes('maxTotalJsBytes',totalJsBytes,'Total load-order JS');
ratchetBytes('maxTotalCssBytes',totalCssBytes,'Total CSS');
ratchetBytes('maxTemplateBytes',templateBytes,'Template');
ratchetBytes('maxReferencePayloadBytes',referencePayloadBytes,'Reference payload (manifest content)');
ratchetBytes('maxThemeBytes',themeBytes,'Themes');
ratchetBytes('maxBaseCssBytes',baseCssBytes,'base.css');
ratchetBytes('maxBaseLayersCssBytes',Buffer.byteLength(read('src/styles/base-layers.css')),'base-layers.css'); // R2 #717 (2 Dec 2026): base split
// Roast #649 (Round 2): the view ratchet is an exact floor-and-ceiling
// pair, not a ceiling only — the count fell 50 → 48 when two desk views
// were removed and nobody noticed, so a silent deletion must fail too.
// maxViewCount is 48 (measured 30 Nov 2026); a view change needs a
// recorded decision in quality.json artifactSizeNote.
if(!Number.isInteger(quality.maxViewCount)||viewCount!==quality.maxViewCount)fail('View count changed: '+viewCount+' vs ratchet '+quality.maxViewCount+' (views must not change without a recorded decision)');
if(!Number.isInteger(quality.maxIdCount)||ids.length>quality.maxIdCount)fail('Static ID count exceeds ratchet: '+ids.length+' > '+quality.maxIdCount+' (template + manifest content + AD references)');
if(!Number.isInteger(quality.maxArtifactBytes)||quality.maxArtifactBytes<=0)fail('Invalid artifact ratchet');
if(artifactBytes>quality.maxArtifactBytes)fail('Artifact exceeds ratchet: '+artifactBytes+' bytes > '+quality.maxArtifactBytes+' bytes (quality.json artifactSizeNote must record any increase with an owner decision)');
if(!quality.artifactSizeNote||!String(quality.artifactSizeNote).trim())fail('quality.json artifactSizeNote is required: record the latest size change and its compensating saving');
// Roast #652 (Round 2): any non-empty string used to pass, so the note
// rotted into stale numbers. It must now name the current artifact byte
// count and the current version.
if(!String(quality.artifactSizeNote).includes(String(artifactBytes)))fail('quality.json artifactSizeNote is stale: it does not contain the current artifact size '+artifactBytes+' bytes');
if(!String(quality.artifactSizeNote).includes(meta.version))fail('quality.json artifactSizeNote is stale: it does not name the current version '+meta.version);

const util=read('src/app/core-utils.js');
if(!util.includes("'&#39;'")) fail('Single-quote escaping missing');
for(const f of jsFiles.filter(x=>x!=='src/app/core-utils.js')) if(/replace\(\/\[&<>/.test(read(f))) fail('Local HTML escaping remains in '+f);
// Roast #208/#670: 4 is the count of legacy esc aliases
// `function esc(s){return window.OSCP_UTILS.escapeHtml(s)}`, one each in
// core-app.js, competitive-core.js, passer-research.js, service-router.js.
// Recount with: grep -rn "function esc(s){return window.OSCP_UTILS.escapeHtml(s)}" src/
// The count is a CEILING, not an exact value: aliases are legacy and the
// direction of travel is fewer of them, so <=4 (roast #670).
// Roast #653 (Round 2): whitespace is normalised before matching — the
// old exact-spacing regex missed `function esc(s) { return ...; }`, so a
// fifth alias written with spaces was invisible to the ceiling.
const aliases=(js.replace(/\s+/g,' ').match(/function\s+esc\(s\)\s*\{\s*return\s+window\.OSCP_UTILS\.escapeHtml\(s\)\s*;?\s*\}/g)||[]).length;
if(aliases>4) fail('Legacy esc aliases increased above 4, got '+aliases);

if(!read('src/features/service-router/service-router.js').includes('window.OSCP_SERVICE_CORE')) fail('Service Router browser layer is not delegating to pure core');
if(!read('src/features/service-router/service-router-core.js').includes('root.OSCP_SERVICE_CORE')) fail('Service Router pure core export missing');
// Roast #629: DOM-independence is asserted for EVERY pure core, not just
// the Service Router one. The pure-core list is explicit: search-core.js
// and service-router-core.js. competitive-core.js is deliberately NOT in
// the list — despite the name it touches document/localStorage/window
// (attempt ledger UI) and is a browser layer misnamed "-core"; renaming
// it is a separate cleanup, not a silent reclassification here. The other
// files the roast named as "DOM-free cores" are NOT DOM-free, so a
// file-level ban cannot apply to them — each mixes its pure core with a
// browser UI layer in the same file (measured 29 Nov 2026):
// passer-loop.js (createElement/createTextNode/addEventListener),
// tooling-2026.js (createTextNode/querySelectorAll/addEventListener),
// reliability-safety.js (localStorage get/set, addEventListener),
// import-safety.js (localStorage get/set/length/key),
// exam-bank.js (getElementById/createElement/addEventListener).
// Splitting the pure core out of each of those files is a refactor for
// after the exam, not a test gap; the two genuinely pure files are
// asserted here.
for(const f of PURE_CORE_FILES){
  const src=read(f);
  for(const token of PURE_CORE_TOKENS){
    if(src.includes(token)) fail('Pure core '+f+' touches the DOM/browser: '+token);
  }
}
// Roast #630: every load-order file must PARSE as one concatenated
// script (a syntax error in any single file breaks the whole artifact
// at load time, and per-file --check does not catch cross-file issues).
try{ new vm.Script(jsFiles.map(f=>read(f)).join('\n;\n')); }
catch(e){ fail('Load-order JS does not parse as one concatenated script: '+e.message); }
// Roast #631: tag-balance check extended past the original div/section
// set — an unclosed table/list/span in content breaks the reference
// reader layout. Trial 29 Nov 2026: all balanced in static source.
for(const tag of TAG_BALANCE_LIST){
  const open=(staticAuditHtml.match(new RegExp('<'+tag+'(\\s|>)','gi'))||[]).length;
  const close=(staticAuditHtml.match(new RegExp('</'+tag+'>','gi'))||[]).length;
  if(open!==close) fail('Unbalanced <'+tag+'> in static source: '+open+' open vs '+close+' close');
}

const manifest=JSON.parse(read('src/content/manifest.json'));
const reference=manifest.files.map(f=>read('src/content/'+f)).join('');
const sourceH2=(reference.match(/<h2\s+id=/g)||[]).length;
// Roast #208/#584: the <h2 id=> floor lives in src/data/quality.json as
// minReferenceSections (39 = V34.80 baseline across manifest content) —
// a regression floor, not a target. Lower it only by a deliberate content
// decision, and update quality.json with the new baseline.
if(!Number.isInteger(quality.minReferenceSections)||quality.minReferenceSections<=0)fail('Invalid minReferenceSections floor in quality.json');
if(sourceH2<quality.minReferenceSections) fail('Reference section count dropped below baseline: '+sourceH2+' < '+quality.minReferenceSections);
// Roast #651 (Round 2): the reference reader's TOC also sources <details id=>
// sections (227 of them) — a conversion from <h2> to <details> must not
// silently drop the count. The h2 floor above is 48 (measured 30 Nov 2026);
// the details floor is a separate ratchet in quality.json.
const sourceDetails=(reference.match(/<details[^>]*\bid=/gi)||[]).length;
if(Number.isInteger(quality.minReferenceDetailsSections)&&sourceDetails<quality.minReferenceDetailsSections) fail('Reference <details id=> section count dropped below baseline: '+sourceDetails+' < '+quality.minReferenceDetailsSections);
const payloadText=html.match(/<script type="application\/json" id="referencePayload">([\s\S]*?)<\/script>/i)?.[1]||'';
// Raw embed since the 29 Nov 2026 size cut (no JSON string encoding);
// old built artifacts used JSON.stringify — accept that form too.
let renderedReference=payloadText.trim();
if(renderedReference.startsWith('"')){try{renderedReference=JSON.parse(renderedReference)}catch(e){fail('Reference payload JSON is invalid')}}
else renderedReference=renderedReference.split('<\\/script').join('</script>');
if(typeof renderedReference!=='string'||!renderedReference.length)fail('Reference payload is empty');
const renderedH2=(renderedReference.match(/<h2\s+id=/g)||[]).length;
if(renderedH2!==sourceH2) fail('Generated reference payload section count differs from source: '+renderedH2+' vs '+sourceH2);
// Roast #648 (Round 2): fail if the article is NOT FOUND, not only if it
// contains an <h2> — the old code defaulted a missing article to '' and
// passed vacuously if the template renamed it.
const liveReferenceMatch=html.match(/<article class="reference" id="referenceRoot">([\s\S]*?)<\/article>/i);
if(!liveReferenceMatch)fail('Live-reference article <article class="reference" id="referenceRoot"> not found in built index.html; the deep-reference emptiness check cannot run');
const liveReference=liveReferenceMatch?.[1]||'';
if(/<h2\s+id=/i.test(liveReference))fail('Deep reference returned to parser-critical DOM');

/* Roast #841: the badge is two spans since Round 2 (badgeVer stays visible
   at <=1100px, badgeText hides) — assert both halves, not one text run.
   Roast #846 (3 Dec 2026): badgeVer carries a title labelling it as the
   build version, so the badge cannot be mistaken for a rule date. */
if(!(html.includes('<span class="badgeVer" title="Build '+meta.label+' — app build version from src/data/build.json">'+meta.label+'</span>')&&html.includes('<span class="badgeText"> · EXAM ONLY · OFFLINE · NO AI</span>'))) fail('Build badge/version mismatch');
if(!html.includes('name="oscp-build-version" content="'+meta.version+'"')) fail('Build version meta missing');
if(!html.includes('name="oscp-build-date" content="'+meta.date+'"')) fail('Build date meta missing');
if(!html.includes("version:'"+meta.version+"'")||!html.includes("label:'"+meta.label+"'")) fail('OSCP_BUILD runtime metadata mismatch');
// Roast #681: the built artifact's OSCP_BUILD sessionSchema must equal
// build.json's — build.mjs substitutes it at build time from build.json,
// so a drift here means the substitution broke (or the artifact predates
// it). The committed artifact is V34.80.0 with the literal 19, and
// build.json also says 19, so this check holds on the stale artifact too.
if(!html.includes('sessionSchema:'+meta.sessionSchema)) fail('OSCP_BUILD sessionSchema mismatch with build.json (roast #681)');
// Roast #3 (follow-up from the Core & Scoring agent, 29 Nov 2026): the
// Service Router no longer calls examScore(ad,ss,70) — scaled scoring from
// 1 Dec 2026 has no 70/100 pass mark. Validate must assert the FIXED state:
// no 70-threshold wiring anywhere in the built file, and the planner must
// label raw totals as planning-only. The generic examScore() utility in
// src/app/core-utils.js still exists (default passTarget=null — scaled
// scoring, 400/500 passes from 1 Dec 2026; the 70/100 default was removed
// 29 Nov 2026); it is no longer called with 70 by any planner.
if(html.includes('examScore(ad,ss,70)')) fail('Service Router still wires a 70-point pass threshold (roast #3): scaled scoring has no 70/100 pass mark');
if(!html.includes('Scaled scoring — raw totals are planning only')) fail('Service Router planner must label raw totals as planning-only under scaled scoring');
if(!html.includes('window.OSCP_UTILS.evidenceMissing(t)')) fail('Evidence utility not wired');

// Roast #628: live regions are asserted against the STATIC source
// (template + content), not the built artifact — the clock/storage
// elements live in template.html but the committed artifact is stale.
// A live region counts if it carries aria-live="polite"/"assertive" OR
// role="alert"/"status" (both are announced; role="timer" with
// aria-live="off" is deliberately NOT a live region).
const liveRegionIds=['toast','serviceParseSummary','scoreSummary','clockTimeWarn','clockWarnings','clockExpiredLine','oscpStorageBanner'];
for(const id of liveRegionIds){
  const tag=staticAuditHtml.match(new RegExp('<[^>]+id="'+id+'"[^>]*>','i'))?.[0]||'';
  if(!tag) fail('Live-region element missing from static source: #'+id);
  else if(!/aria-live=["'](?:polite|assertive)["']/i.test(tag)&&!/role=["'](?:alert|status)["']/i.test(tag)) fail('Accessibility live-region missing for #'+id);
}
done();
console.log('Validation passed: '+meta.label+' '+meta.version+', '+ids.length+' IDs, '+sourceH2+' reference sections, '+inner+'/'+quality.maxInnerHTMLAssignments+' innerHTML, core '+coreBytes+'/'+quality.maxCoreAppBytes+' bytes, artifact '+artifactBytes+' bytes (soft '+quality.artifactSoftLimitBytes+', hard '+quality.artifactHardLimitBytes+'), JS '+totalJsBytes+' bytes, CSS '+totalCssBytes+' bytes, template '+templateBytes+' bytes, payload '+referencePayloadBytes+' bytes, themes '+themeBytes+' bytes, views '+viewCount);
console.log('Link-health check skipped (offline default); run npm run validate-links for the networked HEAD check (roast #233).');
