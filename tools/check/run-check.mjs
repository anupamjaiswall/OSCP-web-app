// Check orchestrator (Round 2 #606).
//
// `npm run check` used to be an `&&` chain in package.json: the first
// failing gate aborted the run and every later gate was unverified in the
// same run — the exact masking Round 1 #620 fixed *inside* validate.mjs,
// one level up. This orchestrator runs every gate independently (in the
// same order), records each exit code, prints a per-gate table, and exits
// non-zero if any gate failed — so one run always shows the full picture.
// Build-independent gates (hygiene, ratchet, audit, validate on the last
// good artifact) run even when the build throws.
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const gates=[
  ['build','node',['tools/build/build.mjs']],
  ['test','node',['tests/run-all.mjs']],
  ['source-hygiene','node',['tools/check/source-hygiene.mjs']],
  ['ratchet-check','node',['tools/check/ratchet-quality.mjs']],
  ['audit','node',['tools/check/audit.mjs']],
  ['contrast-audit','node',['tools/check/contrast-audit.mjs']],
  ['validate','node',['tools/check/validate.mjs']],
  ['checksum','node',['tools/build/checksum.mjs']],
  ['content-map-check','node',['tools/check/generate-content-map.mjs','--check']],
  ['inventory-check','node',['tools/build/generate-inventory.mjs','--check']],
  // Hinglish version (11 Dec 2026, owner option 1): parity proves the
  // overlay differs from English only in prose (commands/IDs/hrefs exact);
  // the Hinglish build proves hinglish.html assembles cleanly.
  ['hinglish-parity','node',['tools/check/hinglish-parity.mjs']],
  ['build-hinglish','node',['tools/build/build-hinglish.mjs']],
];
const results=[];
for(const [name,cmd,args] of gates){
  console.log('\n=== check gate: '+name+' ===');
  const r=spawnSync(cmd,args,{cwd:root,encoding:'utf8',timeout:300000});
  process.stdout.write(r.stdout||'');
  process.stderr.write(r.stderr||'');
  const status=r.error?.code==='ETIMEDOUT'?'TIMEOUT':(r.status===0?'PASS':'FAIL');
  results.push({name,status,detail:r.error?String(r.error.message||r.error):(r.status===0?'':('exit '+r.status))});
}
console.log('\n=== npm run check summary ===');
for(const {name,status,detail} of results)console.log('  '+(status==='PASS'?'✓':status==='TIMEOUT'?'⏱':'✗')+' '+name+': '+status+(detail?' ('+detail+')':''));
const failed=results.filter(r=>r.status!=='PASS');
if(failed.length){console.log('npm run check: FAILED — '+failed.length+'/'+results.length+' gates red: '+failed.map(r=>r.name).join(', '));process.exit(1)}
console.log('npm run check: all '+results.length+' gates passed');
