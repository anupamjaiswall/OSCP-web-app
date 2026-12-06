import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const build=fs.readFileSync(path.join(root,'tools/build/build.mjs'),'utf8');
let passed=0;
const assert=(v,m)=>{if(!v)throw new Error(m);passed++};

// Round 2 #673: at most ONE needle assert on build.mjs spelling — the
// escaping rule, which is the load-bearing one (a wrong escape silently
// truncates the artifact at parse time). The other four old needle
// asserts now check the built artifact / build report instead, so a
// build.mjs refactor that keeps behaviour does not break this suite.
assert(build.includes("replace(/<\\/script/gi,'<\\\\/script')"),'reference payload must escape only raw-text closing-script terminators');

// Roast #558: the old asserts only read the build script. Read the built
// artifact too: extract #referencePayload, assert it is intact (no
// unescaped </script inside it — that would truncate the artifact at
// parse time) and that its section count matches the manifest sources.
// The payload is raw HTML, not JSON (see build.mjs: embedded RAW), so
// there is no JSON.parse — the checks are: block present, terminator
// safe, sections present and (on a fresh artifact) equal to source.
const artifactPath=path.join(root,'index.html');
if(!fs.existsSync(artifactPath)){
  console.log('build-payload: no built artifact yet — payload asserts skipped (run npm run build first)');
}else{
  const html=fs.readFileSync(artifactPath,'utf8');
  const openTag='<script type="application/json" id="referencePayload">';
  const start=html.indexOf(openTag);
  assert(start>=0,'built index.html is missing #referencePayload');
  const payloadStart=start+openTag.length;
  const payloadEnd=html.indexOf('</script>',payloadStart);
  assert(payloadEnd>payloadStart,'built index.html has an unterminated #referencePayload block');
  const payload=html.slice(payloadStart,payloadEnd);
  assert(payload.length>100000,'reference payload looks truncated: '+payload.length+' bytes');
  assert(!/<\/script/i.test(payload),'unescaped </script inside #referencePayload would truncate the artifact');
  assert(!/<!-- @inject:/.test(html),'unresolved @inject: marker in built artifact');
  // Was the JSON.stringify needle: the payload must be raw HTML, not a
  // JSON string (a stringified payload starts with a quote and doubles
  // the escaping overhead).
  assert(!payload.startsWith('"')&&payload.includes('<h2'),'reference payload must be embedded raw HTML, not JSON-stringified');
  // Was the blanket-escape needle: raw '<' characters must survive.
  assert(payload.includes('<h2')&&payload.includes('<details'),'reference payload must not blanket-escape every < character');
  const payloadH2=(payload.match(/<h2\s+id=/g)||[]).length;
  assert(payloadH2>0,'reference payload contains no <h2 id=> sections');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'src/content/manifest.json'),'utf8'));
  let sourceH2=0;
  for(const f of manifest.files)sourceH2+=(fs.readFileSync(path.join(root,'src/content/'+f),'utf8').match(/<h2\s+id=/g)||[]).length;
  const meta=JSON.parse(fs.readFileSync(path.join(root,'src/data/build.json'),'utf8'));
  // Round 2 #672: a version mismatch is a FAILURE, not a skip. The
  // committed artifact is V34.80.1 (30 Nov 2026); if it ever drifts
  // behind build.json again, this suite must say so loudly instead of
  // silently skipping the section-count equality.
  assert(html.includes('name="oscp-build-version" content="'+meta.version+'"'),'built artifact version differs from build.json ('+meta.version+') — rebuild before trusting payload counts (roast #672)');
  assert(payloadH2===sourceH2,'reference payload section count differs from source: '+payloadH2+' vs '+sourceH2);
  // Was the headroom-log needles: build-report.json must carry the
  // numbers the build prints, so the report and the log cannot drift.
  const report=JSON.parse(fs.readFileSync(path.join(root,'src/data/build-report.json'),'utf8'));
  assert(typeof report.softHeadroom==='number'&&typeof report.hardHeadroom==='number','build-report.json must carry softHeadroom and hardHeadroom numbers');
  // The committed report predates the status field (roast #612, added
  // after the last build ran); the next build writes it. Until then,
  // derive the status from the headrooms and require agreement when the
  // field exists.
  const derivedStatus=(report.softHeadroom<0||report.hardHeadroom<0)?'over-budget':'ok';
  // Owner decision 30 Nov 2026: the owner approved the oversized artifact
  // and raised the limits (soft 2,000,000, hard 2,500,000), so the artifact
  // is within budget and the derived status must now be 'ok'. Owner
  // decision 6 Dec 2026 (AD INLINE) raised them again (soft 2,700,000,
  // hard 3,000,000). The old assert expected 'over-budget' — that was the
  // pre-decision state, not a stale report. (html.length is a character
  // count, not bytes — roast #169 — so it is not used in the message; the
  // headrooms are the numbers.)
  assert(derivedStatus==='ok','build-report.json headrooms say the artifact is over budget (soft '+report.softHeadroom+', hard '+report.hardHeadroom+') — the report is stale, rebuild');
  assert(report.status===undefined||report.status===derivedStatus,'build-report.json status "'+report.status+'" disagrees with its headrooms (derived '+derivedStatus+')');
}

// Round 2 #732: the README version sync cannot be imported (build.mjs
// has side effects on import), so test the contract instead: the live
// README markers must match the regex build.mjs replaces with, and the
// version line inside them must match build.json.
{
  const meta=JSON.parse(fs.readFileSync(path.join(root,'src/data/build.json'),'utf8'));
  const readme=fs.readFileSync(path.join(root,'README.md'),'utf8');
  const re=/<!-- build-version:start -->[\s\S]*?<!-- build-version:end -->/;
  assert(re.test(readme),'README build-version markers do not match the build.mjs replacement regex');
  const block=readme.match(re)[0];
  assert(block.includes('**V'+meta.version+' — exam-time, offline-first OSCP/OSCP+ methodology and decision-support app.**'),'README version line differs from build.json version '+meta.version+': '+JSON.stringify(block));
  assert(build.includes("const start='<!-- build-version:start -->',end='<!-- build-version:end -->'"),'build.mjs README marker literals changed — README test above must be updated to match');
}

console.log('build-payload passed: '+passed);
