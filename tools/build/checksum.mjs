// Artifact provenance check (roast #167/#581/#610/#611).
//
// Prints the SHA-256 of index.html AND verifies it against the recorded
// index.html.sha256 written by `npm run build`. Exits non-zero on a
// mismatch or on a missing sha file — the old version only printed the
// hash and always exited 0, so nothing ever verified anything.
// Usage: npm run checksum (also runs as part of `npm run check`).
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const artifact=path.join(root,'index.html');
const shaPath=path.join(root,'index.html.sha256');
if(!fs.existsSync(artifact))throw new Error('index.html is missing; run npm run build first');
const data=fs.readFileSync(artifact);
const actual=createHash('sha256').update(data).digest('hex');
console.log(actual+'  index.html');
if(!fs.existsSync(shaPath)){
  throw new Error('index.html.sha256 is missing; run npm run build to regenerate the provenance file (roast #610)');
}
// Roast #731 (Round 2): the sha file must contain EXACTLY the two tokens
// build.mjs writes (`<hash>  index.html`, the sha256sum format) — the old
// code read only the first whitespace token, so a wrong hash on a later
// line (a comment, a second hash, a copy-paste accident) was invisible,
// and a wrong filename token was never checked either.
const shaTokens=fs.readFileSync(shaPath,'utf8').trim().split(/\s+/);
if(shaTokens.length!==2||shaTokens[1]!=='index.html')throw new Error('index.html.sha256 must contain exactly "<hash>  index.html", got '+JSON.stringify(shaTokens)+'; rebuild with npm run build (roast #731)');
const recorded=shaTokens[0];
if(recorded!==actual){
  throw new Error('index.html.sha256 does not match index.html (recorded '+recorded+', actual '+actual+'); rebuild with npm run build');
}
console.log('checksum verified against index.html.sha256');
// Roast #612 (Round 2): provenance (sha matches the file) is not
// shippability. Warn loudly when the build report says the artifact is
// over budget — the checksum passes on an over-budget artifact by design.
try{
  const report=JSON.parse(fs.readFileSync(path.join(root,'src/data/build-report.json'),'utf8'));
  if(report.status&&report.status!=='ok')console.warn('WARNING: checksum matches, but build-report.json status is "'+report.status+'" (shippable: '+report.shippable+') — this artifact must not ship as-is (roast #612)');
  else if(typeof report.softHeadroom==='number'&&report.softHeadroom<0)console.warn('WARNING: checksum matches, but build-report.json softHeadroom is negative ('+report.softHeadroom+') — this artifact is over budget (roast #612)');
}catch(_){/* no report: nothing to warn about */}
