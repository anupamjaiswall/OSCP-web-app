// Quality ratchets — ceilings that only move down (roast #155).
//
// Old behaviour (brittle): check mode required quality.json to EQUAL the
// current counts exactly, so any legitimate reduction failed CI until
// someone ran `npm run ratchet --write`.
//
// New behaviour:
//   check mode (--write absent): fail only if current > ratchet (a real
//     regression). A reduction passes check mode; it is banked by --write.
//   --write mode: lower each ratchet to the current value; NEVER raise one.
//     If current > ratchet, --write throws instead of raising it — a
//     regression needs a code cut or an explicit owner decision recorded
//     in quality.json artifactSizeNote, not a silent ratchet bump.
//
// Ratchets measured (all BYTES from source, except counts):
//   maxInnerHTMLAssignments, maxCoreAppBytes, maxTotalJsBytes,
//   maxTotalCssBytes, maxTemplateBytes, maxReferencePayloadBytes,
//   maxThemeBytes, maxBaseCssBytes, maxViewCount, maxIdCount,
//   maxArtifactBytes (built index.html; requires a fresh build first).
// minReferenceSections is a FLOOR (not a ratchet) owned by validate.mjs
// (roast #584); this tool never touches it.
// artifactSoftLimitBytes / artifactHardLimitBytes are policy limits, not
// ratchets, and are NOT touched here.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {countInnerHTMLAssignments} from './shared-checks.mjs'; // Round 2 #637: disciplined counter (skips strings/comments/regex)
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const qualityPath=path.join(root,'src/data/quality.json'),quality=JSON.parse(fs.readFileSync(qualityPath,'utf8'));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const loadOrder=JSON.parse(read('src/data/load-order.json'));
const jsFiles=loadOrder.scripts.map(s=>'src/'+s);
const manifest=JSON.parse(read('src/content/manifest.json'));
const template=read('src/app/template.html');
const cssFiles=[];
for(const dir of ['src/styles','src/features']){
  const walk=d=>{for(const e of fs.readdirSync(path.join(root,d),{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.css'))cssFiles.push(p)}};
  walk(dir);
}
const adFiles=['src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html','src/content/30-active-directory/ad-commands-quick-reference.html'];
const allIds=[...template.matchAll(/\bid=["']([^"']+)["']/gi)].map(m=>m[1])
  .concat(manifest.files.flatMap(f=>[...read('src/content/'+f).matchAll(/\bid=["']([^"']+)["']/gi)].map(m=>m[1])))
  .concat(adFiles.flatMap(f=>[...read(f).matchAll(/\bid=["']([^"']+)["']/gi)].map(m=>m[1])));
const current={
  maxInnerHTMLAssignments:jsFiles.reduce((n,f)=>n+countInnerHTMLAssignments(read(f)),0), // Round 2 #636: += sites count too (172 true, not 170); #637: disciplined count, strings/comments/regex skipped
  maxCoreAppBytes:fs.statSync(path.join(root,'src/app/core-app.js')).size,
  maxTotalJsBytes:jsFiles.reduce((n,f)=>n+Buffer.byteLength(read(f)),0),
  maxTotalCssBytes:cssFiles.reduce((n,f)=>n+Buffer.byteLength(read(f)),0),
  maxTemplateBytes:Buffer.byteLength(template),
  maxReferencePayloadBytes:manifest.files.reduce((n,f)=>n+Buffer.byteLength(read('src/content/'+f)),0),
  maxThemeBytes:['src/features/reference-find/reference-comfort.css','src/features/reference-find/reference-comfort-light.css','src/styles/themes/parchment-system.css','src/styles/themes/parchment-palette.css'].reduce((n,f)=>n+Buffer.byteLength(read(f)),0), // R2 #716 (2 Dec 2026): comfort split counts both files
  maxBaseCssBytes:Buffer.byteLength(read('src/styles/base.css')),
  maxBaseLayersCssBytes:Buffer.byteLength(read('src/styles/base-layers.css')), // R2 #717 (2 Dec 2026): base split, per-file ratchet for the layers file
  maxViewCount:(template.match(/class="view(?:\s|")/g)||[]).length, // 50 views: simpleExamView is class="view active"
  maxIdCount:allIds.length,
};
const artifactPath=path.join(root,'index.html');
if(fs.existsSync(artifactPath))current.maxArtifactBytes=Buffer.byteLength(fs.readFileSync(artifactPath));
const write=process.argv.includes('--write');
if(write){
  // Roast #662 (Round 2): --write used to throw on the first regression with
  // no report of which keys would have moved, and it would silently lower
  // maxViewCount/maxIdCount — ratifying a documentation error (the "50
  // views" claim) instead of flagging it. Print the per-key old→new table
  // FIRST, and refuse to lower a count ratchet without an explicit flag.
  const table=Object.entries(current).map(([k,v])=>({key:k,old:quality[k],next:v}));
  console.log('Ratchet --write plan (old → new):');
  for(const {key,old,next} of table)console.log('  '+key+': '+(old===undefined?'(missing)':old)+' → '+next+(next>(old??-1)?'  REGRESSION — will throw, nothing is written':''));
  const allowCountChange=process.argv.includes('--allow-count-change');
  for(const {key,old,next} of table){
    if(!(key in quality))throw new Error(`quality.json is missing ratchet ${key}; add it before running --write`);
    if(next>old)throw new Error(`${key} regression ${next}>${old}; cut bytes/counts instead of raising the ratchet`);
    if((key==='maxViewCount'||key==='maxIdCount')&&next!==old&&!allowCountChange)throw new Error(`${key} would move ${old} → ${next}; count ratchets are documentation, not just ceilings — re-run with --allow-count-change after confirming the documented count (ARCHITECTURE.md / CONTENT-MAP.md) matches the measured one (roast #662)`);
  }
  for(const [key,value] of Object.entries(current)){
    quality[key]=value;
  }
  // Roast #744 (Round 2): --write used to tell the operator to record the
  // decision in artifactSizeNote but never did it itself. Append a dated
  // entry for every key that moved, so the note cannot rot again.
  const moved=table.filter(({old,next})=>next!==old);
  if(moved.length){
    const stamp=new Date().toISOString().slice(0,10);
    quality.artifactSizeNote=(String(quality.artifactSizeNote||'').trim()+'\nRatchet --write '+stamp+': lowered '+moved.map(({key,old,next})=>key+' '+old+'→'+next).join(', ')+'.').trim();
  }
  fs.writeFileSync(qualityPath,JSON.stringify(quality,null,2)+'\n');
  console.log('Quality ratchets lowered/confirmed: '+Object.entries(current).map(([k,v])=>k+'='+v).join(', '));
}else{
  const over=[];
  for(const [key,value] of Object.entries(current)){
    if(!(key in quality)){over.push(key+' is missing from quality.json');continue}
    if(value>quality[key])over.push(`${key} regression ${value}>${quality[key]}`);
  }
  if(over.length)throw new Error('Quality ratchet failure: '+over.join('; ')+'. Cut the regression, or record an owner decision in quality.json artifactSizeNote and re-baseline deliberately.');
  console.log('Quality ratchets ok (current <= ratchet): '+Object.entries(current).map(([k,v])=>k+'='+v+'<='+quality[k]).join(', '));
}
