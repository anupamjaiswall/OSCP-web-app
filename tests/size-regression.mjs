// Size-regression test (roast #154, Round 2 #607/#621/#720).
//
// Fails if the built artifact grows past quality.json maxArtifactBytes
// WITHOUT a quality.json artifactSizeNote entry explaining the growth.
// The note is the owner decision: a documented growth (with a reason and
// a compensating saving, or an explicit re-baseline) passes this test
// with a warning; undocumented growth fails. The hard ceiling itself is
// enforced by tools/check/validate.mjs, which fails on any breach of
// maxArtifactBytes regardless of the note.
//
// Round 2 #607: the old test was vacuous — maxArtifactBytes had been
// re-baselined to exactly the current artifact size, so it asserted
// size <= size, and ANY non-empty note made even an over-cap artifact
// pass. The note now explains growth, it does not excuse it: an artifact
// over the HARD limit fails here regardless of the note, and the ratchet
// itself must sit below the hard limit (validate.mjs enforces that).
// Round 2 #621: the test also fails when build-report.json says the
// build status is not ok — a "built, over budget" report is not a pass.
// Round 2 #720: uniform output — plain `passed: 1` on success,
// `passed: 0` on failure, `passed: 0 (skipped: ...)` when there is no
// built artifact yet (fresh checkout before `npm run build`).
// Byte counts use Buffer.byteLength, never string length (roast #169/#236).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const quality=JSON.parse(fs.readFileSync(path.join(root,'src/data/quality.json'),'utf8'));
const artifact=path.join(root,'index.html');
if(!fs.existsSync(artifact)){
  console.log('size-regression passed: 0 (skipped: no built artifact yet — run npm run build first)');
  process.exit(0);
}
const bytes=Buffer.byteLength(fs.readFileSync(artifact));
const cap=quality.maxArtifactBytes;
const hard=quality.artifactHardLimitBytes;
if(!Number.isInteger(cap)||cap<=0){
  console.log('size-regression passed: 0');
  throw new Error('size regression: quality.json maxArtifactBytes is missing or invalid; set it from a fresh build measurement (npm run ratchet --write after the artifact is under the hard limit).');
}
const note=String(quality.artifactSizeNote||'').trim();
if(Number.isInteger(hard)&&bytes>hard){
  console.log('size-regression passed: 0');
  throw new Error(`size regression: built index.html is ${bytes} bytes, over the ${hard}-byte HARD limit — the artifactSizeNote documents the growth but cannot excuse an over-hard-limit artifact (roast #607). Cut bytes before shipping.`);
}
if(bytes>cap&&!note){
  console.log('size-regression passed: 0');
  throw new Error(`size regression: built index.html is ${bytes} bytes, over the quality.json cap ${cap} bytes, with no artifactSizeNote explaining the growth. Add the reason (and a compensating saving, or an owner re-baseline) to quality.json artifactSizeNote.`);
}
let reportStatus=null;
try{reportStatus=JSON.parse(fs.readFileSync(path.join(root,'src/data/build-report.json'),'utf8')).status}catch(_){}
if(reportStatus&&reportStatus!=='ok'){
  console.log('size-regression passed: 0');
  throw new Error(`size regression: build-report.json status is "${reportStatus}" — the build was over budget even if the ratchet test passes (roast #621).`);
}
if(bytes>cap)console.log(`size-regression passed: 1 (artifact ${bytes} bytes is over the ${cap}-byte cap, but the growth is documented in quality.json artifactSizeNote)`);
else console.log(`size-regression passed: 1 (artifact ${bytes} bytes <= ${cap}-byte cap)`);
