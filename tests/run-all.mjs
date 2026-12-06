// Node test runner (roast #150 follow-up + UX agent note, 29 Nov 2026).
//
// `npm test` used to be a `&&` chain: the first failing suite aborted the
// run and the remaining suites never executed (one pre-existing failure in
// navigation-reliability.js hid every suite after run-tests). This runner
// executes every suite, prints each suite's uniform `passed: N` line,
// then a summary, and exits non-zero if any suite failed — so a single
// run always shows the full picture. Suite order matches the old chain.
//
// Roast #583: one count format, summed here. Test-counting suites
// (run-tests, tmux-scripts, vm-harness) print
// `<suite> passed: T tests, A assertions`; assertion-counting suites
// print `<suite> passed: N` where N is assertions; size-regression
// prints `passed: 1` (or `passed: 0`, or `passed: 0 (skipped: ...)`).
// The totals below are the sum across suites —
// "127 tests passed" alone used to understate the run.
//
// Round 2 #676: a suite that prints nothing and exits 0 used to count as
// passed with 0 tests and 0 assertions. Now a suite with no `passed:` line
// at all, or with 0 tests, FAILS the run — except the explicit skip form
// `passed: 0 (skipped: ...)` (size-regression with no built artifact,
// tmux-scripts with no bash), which is reported as SKIPPED, separately
// from passed suites.
// Round 2 #677: every suite gets a 120,000 ms timeout; a hung suite is a
// failure, not a hung `npm test`.
// Round 2 #721: totals use the LAST `passed:` line, not the first — a
// suite that prints a sub-suite summary before its total was counted wrong.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const suites=[
  'tests/run-tests.mjs',
  'tests/tmux-scripts.mjs',
  'tests/minify.mjs',
  'tests/vm-harness.mjs',
  'tests/size-regression.mjs',
  'tests/storage-guard.mjs',
  'tests/proof-bank.mjs',
  'tests/context-actions.mjs',
  'tests/passer-loop.mjs',
  'tests/online-resources.mjs',
  'tests/tooling-2026.mjs',
  'tests/reliability-safety.mjs',
  'tests/import-safety.mjs',
  'tests/major-modules.mjs',
  'tests/build-payload.mjs',
  'tests/exam-freeze.mjs',
];
const failed=[];
const skipped=[];
let totalTests=0,totalAssertions=0;
// Round 2 #738: FULL totals (every suite, passing and failing) — the
// headline totals above count passing suites only, so they understate the
// suite. The meta-test at the end compares these full totals with
// docs/ARCHITECTURE.md; a drift in either direction fails the run.
let fullTests=0,fullAssertions=0;
for(const suite of suites){
  const r=spawnSync(process.execPath,[suite],{cwd:root,encoding:'utf8',timeout:120000});
  process.stdout.write(r.stdout||'');
  process.stderr.write(r.stderr||'');
  const out=r.stdout||'';
  if(r.error?.code==='ETIMEDOUT'){failed.push(suite+' (timeout after 120s)');continue}
  const passedLines=[...out.matchAll(/^.*passed: (\d+).*$/gm)].map(m=>m[0]);
  const isSkip=/passed: 0 \(skipped/.test(out);
  // Full totals count every suite that printed a summary, even a failing
  // one (a failing suite still ran its tests — run-tests and vm-harness
  // print totals with a '· N FAILED' suffix, which the regexes below
  // tolerate). A suite with no passed: line contributes nothing.
  if(passedLines.length&&!isSkip){
    const lastFull=passedLines[passedLines.length-1];
    const ft=lastFull.match(/passed: (\d+) tests/);
    const fa=lastFull.match(/(\d+) assertions/);
    if(ft)fullTests+=Number(ft[1]);
    if(fa)fullAssertions+=Number(fa[1]);
    else{const only=lastFull.match(/passed: (\d+)(?:\s|$)/);if(only)fullAssertions+=Number(only[1]);}
  }
  if(r.status!==0){failed.push(suite+' (exit '+r.status+')')}
  else if(isSkip){skipped.push(suite)}
  else if(!passedLines.length){failed.push(suite+' (no passed: line — suite printed nothing countable)')}
  else{
    // Last passed: line is the suite total (roast #721).
    const last=passedLines[passedLines.length-1];
    const tests=last.match(/passed: (\d+) tests/);
    const assertions=last.match(/(\d+) assertions/);
    if(tests)totalTests+=Number(tests[1]);
    if(assertions)totalAssertions+=Number(assertions[1]);
    else{
      const only=last.match(/passed: (\d+)(?:\s|$)/);
      if(only)totalAssertions+=Number(only[1]);
    }
    if(!tests&&!/passed: [1-9]/.test(last)&&!/\/\d/.test(last)){
      // An assertion-counting suite that reports 0 assertions, or a
      // test-counting suite that reports 0 tests, is an empty pass (roast #676).
      if(/passed: 0(?:\s|$)/.test(last))failed.push(suite+' (reported 0 — an emptied suite must not count as passed)');
    }
  }
}
// Round 2 #738: the ARCHITECTURE.md test-surface paragraph is the map of
// the test suite — its totals must equal the full totals measured here.
// The paragraph states "16 suites, 140 tests, 1,707 assertions under
// `npm test`"; update it (with the measurement date) whenever the suite
// changes, or this run fails.
const arch=fs.readFileSync(path.join(root,'docs/ARCHITECTURE.md'),'utf8');
const archTotals=arch.match(/is (\d+) suites, (\d+) tests, ([\d,]+) assertions under `npm test`/);
if(!archTotals)failed.push('meta-test #738 (ARCHITECTURE.md test-surface line not found — expected "is N suites, N tests, N assertions under `npm test`")');
else{
  const [,s,t,a]=archTotals;
  if(Number(s)!==suites.length||Number(t)!==fullTests||Number(a.replace(/,/g,''))!==fullAssertions)
    failed.push('meta-test #738 (ARCHITECTURE.md says '+s+' suites, '+t+' tests, '+a+' assertions; measured '+suites.length+' suites, '+fullTests+' tests, '+fullAssertions+' assertions — update the doc or fix the drift)');
}
console.log('\nnpm test: '+(suites.length-failed.length-skipped.length)+'/'+suites.length+' suites passed · '+totalTests+' tests · '+totalAssertions+' assertions (full totals incl. failing suites: '+fullTests+' tests, '+fullAssertions+' assertions)'+(skipped.length?' · skipped: '+skipped.join(', '):'')+(failed.length?' — FAILED: '+failed.join(', '):''));
process.exit(failed.length?1:0);
