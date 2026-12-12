# Generated inventory

<!-- generated: V34.80.1 2026-11-29 manifest-sha:fc24748621df0542ba36352c3fc08f13235fbaef9c804fd2334916474a3789da by tools/build/generate-inventory.mjs -->

> Generated from the tree at build time by `tools/build/generate-inventory.mjs` (Round 2 #600 / #800). Do not hand-edit; every number below is measured from the source files, `build-report.json`, and `build-manifest.json` at generation time. Together with `src/data/build-report.json` this file is the single source of truth for doc numbers — hand-quoted numbers elsewhere rot.

## Artifact & budgets (owner decision 30 Nov 2026)

- Built artifact: 2,681,014 bytes (SHA-256 `046621bb0e348824d183ba877ad1fa7e59f41f02636fa350cc536733d08eb9a7`) — status ok.
- Soft limit 2,700,000 bytes (headroom 18,986); hard limit 3,000,000 bytes (headroom 318,986). Owner decision 30 Nov 2026 raised both (soft 1,500,000 → 2,000,000, hard 1,750,000 → 2,500,000); owner decision 6 Dec 2026 raised both again for the AD inline (soft 2,000,000 → 2,700,000, hard 2,500,000 → 3,000,000); see `src/data/quality.json` `artifactSizeNote`.
- Ratchet cap `maxArtifactBytes` 2,681,014 bytes.

## Load order — single source (roast #573)

- 39 scripts in `src/data/load-order.json` (late tail: last 6, derived from the template markers — see roast #743); 21 styles in `src/data/style-order.json`.
- Verified at generation time: `build-manifest.json` JS key order == load-order order and CSS key order == style-order order (modulo the `src/` prefix), and the template `@inject:script:` / `@inject:style:` marker order equals the same two lists. The built artifact inlines scripts without filename markers, so manifest + template order is the statically checkable form of "shipped order == audited order".
- Total load-order JS: 1,045,262 bytes (cap 1,045,262); core-app.js 376,023 bytes (cap 381,630); template 194,972 bytes (cap 194,972); reference payload 716,904 bytes (cap 716,904).

### Scripts (load order, bytes)

- `app/build-meta.js` — 874
- `app/core-utils.js` — 4,633
- `features/search/search-core.js` — 17,240
- `app/storage-guard.js` — 9,549
- `app/state-migration.js` — 8,388
- `app/core-app.js` — 376,023
- `features/command-layer/command-stability.js` — 14,159
- `features/strategies/windows-strategy.js` — 10,967
- `features/strategies/linux-strategy.js` — 10,343
- `features/strategies/ad-workbench.js` — 50,974
- `features/strategies/ad-strategy.js` — 10,536
- `features/privesc/privesc-unified.js` — 17,947
- `features/ad-tools/ad-hub.js` — 15,904
- `features/access-truth/handoff-access-truth.js` — 58,320
- `features/navigation/navigation-reliability.js` — 75,912
- `features/ad-tools/ad-username-generator.js` — 9,126
- `features/service-router/service-router-core.js` — 17,536
- `features/service-router/service-router.js` — 9,932
- `features/exam-stuck/exam-stuck.js` — 19,454
- `features/exam-bank/exam-bank.js` — 39,076
- `features/bracket-links/bracket-links.js` — 5,161
- `features/readability/readability.js` — 8,379
- `features/exam-navigator/exam-navigator.js` — 14,546
- `features/command-layer/command-layer.js` — 15,695
- `features/scratch/scratch-architecture.js` — 18,940
- `features/passer-research/passer-research.js` — 13,338
- `features/competitive-core/competitive-core.js` — 6,813
- `features/diagnostics/runtime-diagnostics.js` — 7,110
- `features/diagnostics/exam-integration.js` — 27,149
- `features/reference-find/reference-hydrator.js` — 4,135
- `features/recovery/recovery-status.js` — 22,084
- `features/reference-find/reference-reader.js` — 9,299
- `features/haptics/haptics.js` — 5,290
- `features/reference-find/reference-find.js` — 11,403
- `features/passer-loop/passer-loop.js` — 18,189
- `features/tooling/tooling-2026.js` — 21,761
- `features/reliability-preflight/reliability-safety.js` — 19,682
- `features/import-safety/import-safety.js` — 38,203
- `app/exam-freeze.js` — 1,192

### Styles (style order, bytes)

- `src/styles/base.css` — 23,840
- `src/styles/base-layers.css` — 29,906
- `src/features/exam-stuck/exam-stuck.css` — 1,235
- `src/features/exam-bank/exam-bank.css` — 2,789
- `src/features/ad-tools/ad-username-generator.css` — 1,527
- `src/features/service-router/service-router.css` — 1,995
- `src/features/command-layer/method-tree.css` — 929
- `src/features/bracket-links/bracket-links.css` — 509
- `src/features/exam-navigator/exam-navigator.css` — 3,849
- `src/features/command-layer/command-layer.css` — 2,760
- `src/features/scratch/scratch-architecture.css` — 5,219
- `src/features/passer-research/passer-research.css` — 2,127
- `src/features/competitive-core/competitive-core.css` — 2,915
- `src/features/diagnostics/runtime-diagnostics.css` — 1,663
- `src/features/diagnostics/exam-integration.css` — 4,573
- `src/features/reference-find/reference-reader.css` — 4,365
- `src/features/reference-find/reference-comfort.css` — 12,120
- `src/features/reference-find/reference-comfort-light.css` — 22,081
- `src/features/readability/readability.css` — 5,634
- `src/styles/themes/paper-dusk.css` — 15,756
- `src/styles/themes/vintage-coverage.css` — 23,795

## Storage-key registry — canonical, generated from code (roast #480)

- 52 distinct `oscp_v16_` keys (37 via `STORE+` across 10 load-order files, plus 15 more found as direct `oscp_v16_` literals or bare-suffix arrays). This registry IS the canonical registry: it is generated from the load-order JS at build time by `tools/build/generate-inventory.mjs` into `src/data/storage-keys.json`, and `tests/run-tests.mjs` re-derives the key set from code and asserts both directions (every key used in code is in the registry, and every registry key is used in code). Key families (runtime-suffixed, not fixed keys): `oscp_v16_preflightProbe_*`. Backup / meter / clear / restore still derive their lists from code — this registry is the audit point, not a runtime refactor.
- Keys: `__shape_test`, `accessLadder`, `activeTarget`, `adEdgePlanner`, `adFastPath`, `adWinningSteps`, `advanced_mode`, `attemptLedger`, `autosnapshots`, `backupFreshMinutes`, `backupReminderAt`, `bankChecklist`, `boardConfig`, `credTested`, `credentialRoute`, `credentials`, `evidenceTimer`, `evidenceTimerLog`, `evidenceVault`, `examClock`, `examRuleLock`, `expertPrefs`, `favorites`, `freshness`, `guardConfig`, `lastExamStart`, `lastExternalBackup`, `lastSnapshotAt`, `lastSubmissionState`, `last_view`, `linuxStrategy`, `manualBackupAckAt`, `migrated_from`, `migrated_notice`, `migrated_notice_dismissed`, `migration_log`, `persistSecrets`, `preExam`, `preflight`, `revertState`, `rubeusRoute`, `ruleLockMsfTarget`, `secret_lint_ack_v1`, `settings`, `stuckLedgerQueue`, `stuckLog`, `stuckTimer`, `submissionState`, `tapFeedback`, `targets`, `view_scrolls`, `windowsStrategy`.
- `app/core-app.js`: `activeTarget`, `autosnapshots`, `bankChecklist`, `boardConfig`, `credTested`, `credentials`, `evidenceTimer`, `evidenceTimerLog`, `evidenceVault`, `examClock`, `expertPrefs`, `favorites`, `freshness`, `guardConfig`, `lastExamStart`, `lastExternalBackup`, `lastSnapshotAt`, `lastSubmissionState`, `persistSecrets`, `preExam`, `preflight`, `revertState`, `settings`, `stuckLog`, `submissionState`, `tapFeedback`, `targets`
- `features/command-layer/command-stability.js`: `__shape_test`
- `features/strategies/windows-strategy.js`: `examRuleLock`, `windowsStrategy`
- `features/strategies/linux-strategy.js`: `linuxStrategy`
- `features/strategies/ad-workbench.js`: `adEdgePlanner`, `adFastPath`, `credentialRoute`, `rubeusRoute`
- `features/strategies/ad-strategy.js`: `adWinningSteps`
- `features/privesc/privesc-unified.js`: `linuxStrategy`, `windowsStrategy`
- `features/ad-tools/ad-hub.js`: `adWinningSteps`
- `features/access-truth/handoff-access-truth.js`: `accessLadder`, `credentials`, `targets`
- `features/exam-stuck/exam-stuck.js`: `evidenceTimer`

## Legacy migration blocks — deleted 3 Dec 2026 (roast #476 / #477)

- `src/app/core-app.js` carried v6–v12 legacy migration blocks until 3 Dec 2026, when they were deleted (roast #476): `src/app/state-migration.js` (load position 05, before core-app at 06) already migrates v6–v12 state to v16 under its allowlist (roast #532) and removes the old keys, so the core blocks could only fire for records state-migration.js skipped — and the v10 block was unguarded, overwriting live targets whenever a v10 key still existed. Deletion is enforced by generation: if any `oscp_v6_` … `oscp_v12_` reference reappears in core-app.js, `tools/build/generate-inventory.mjs` throws. The session-only secret sets (`sessionOnlyTargetIds` / `sessionOnlyCredIds`) and the `persistSecrets` guards in `saveTargets()` / `saveOps()` stay in place — they now guard the normal load-time path, and the #477 test asserts the load-time scrubs, not migration blocks. The six schema fixtures (v1/v9/v16/v17/v18/v19) restore through the import-safety path, not these blocks — see the session-lifecycle smoke + `tests/import-safety.mjs`.

## CSS audit

- Total CSS 169,587 bytes (cap 169,587, headroom 0); base.css 23,840 bytes + base-layers.css 29,906 bytes (caps 23,840 + 29,906, headroom 0); themes (comfort + paper-dusk + vintage) 73,752 bytes (cap 73,761, headroom 9). Caps were re-baselined to the measured 30 Nov 2026 values with the owner size decision (roast #713 / #714 / #715).
- `!important` total 29 of the 49 ceiling (downward-only ratchet in `tools/check/source-hygiene.mjs`, roast #649). Per file: `src/styles/base.css` 5, `src/styles/base-layers.css` 1, `src/features/exam-navigator/exam-navigator.css` 1, `src/features/command-layer/command-layer.css` 2, `src/features/scratch/scratch-architecture.css` 1, `src/features/diagnostics/runtime-diagnostics.css` 1, `src/features/diagnostics/exam-integration.css` 1, `src/features/reference-find/reference-comfort.css` 4, `src/features/readability/readability.css` 5, `src/styles/themes/paper-dusk.css` 5, `src/styles/themes/vintage-coverage.css` 3.
- Theme mechanisms (roast #648 — unified 2 Dec 2026, CDP-verified in all 3 themes screen+print): ONE mechanism, html[data-theme] (parchment/paper/dusk, set by reference-reader.js syncTheme); comfort.css uses `html[data-theme]` 360×; `body.themeLight` 0× and `#referenceRoot.darkRef` 0× (both removed); paper-dusk.css uses `data-theme` 133×; vintage-coverage.css uses `data-theme` 125×. The JS switcher no longer toggles body.themeLight / #referenceRoot.darkRef either (removed R1 #648, 2 Dec 2026 — CDP-verified identical computed styles in all 3 themes screen+print, and the smoke now proves forcing those classes changes nothing); core-app.js no longer injects a .darkRef fallback style.
- `!important` inventories (remaining removals need browser verification): reference-reader.css 0 (roast #657 / #710), comfort.css 4 + reference-comfort-light.css 0 — print 4, find-mark 0 (roast #718/#649; the 4 find-mark flags were removed 2 Dec 2026 and 4 print flags removed 2 Dec 2026, CDP-verified), readability.css 5 (roast #746). Reasons are in each file header and docs/ARCHITECTURE.md.
- 900px breakpoint (roast #660 / #704): 17 occurrences of `900px` across the CSS bundle (`src/styles/base.css` 5, `src/styles/base-layers.css` 4, `src/features/ad-tools/ad-username-generator.css` 1, `src/features/service-router/service-router.css` 1, `src/features/exam-navigator/exam-navigator.css` 1, `src/features/passer-research/passer-research.css` 1, `src/features/diagnostics/exam-integration.css` 1, `src/features/reference-find/reference-reader.css` 1, `src/features/reference-find/reference-comfort.css` 1, `src/features/readability/readability.css` 1), plus 3 occurrences in `src/app/template.html` (1 rule + 2 in comments). Canonical rule: since 2 Dec 2026 (roast #660) the ≤900px sidebar rule lives in base.css (end of file), single-sourced there with the nav-button rules, CDP-verified at 899/900/901px; the template no longer carries it (base.css #803 deleted the old horizontal-strip sidebar rules).
- base.css + base-layers.css `@media` blocks (roast #711 — consolidation post-exam): 20 blocks across 14 distinct conditions: `@media(max-width:900px){` ×6, `@media print{` ×1, `@media(max-width:980px){` ×2, `@media(max-width:850px){` ×1, `@media block). */
@media(max-width:900px){` ×1, `@media(min-width:901px){` ×1, `@media(max-width:520px){` ×1, `@media(max-width:950px){` ×1, `@media(max-width:560px){` ×1, `@media(prefers-reduced-motion:reduce){` ×1, `@media(max-width:1100px){` ×1, `@media(max-width:760px){` ×1, `@media(max-height:700px){` ×1, `@media(max-width:700px){` ×1.
- base.css + base-layers.css top-level repeated selectors (roast #650): 0 — the premise (repeated .top/.main/.side blocks) is disproved by measurement; repeats live only inside different @media contexts, which is responsive design, not duplication.
- Duplicate-check exemptions, scoped to named selectors (roast #641 / #642, 2 Dec 2026): `reference-comfort.css` is no longer exempt as a whole file from the same-file check — its 56 distinct repeated selectors (65 repeat occurrences across its 266 rules) are named one by one in `sameFileAllowlist` in `tools/check/source-hygiene.mjs`; the cross-file exemption is likewise named selectors in `allowCrossFile` there (24 comfort selectors / 8 readability selectors are also defined in another file, plus the reader/comfort component overlaps). Any other repeat fails the gate.
- paper-dusk.css `.btn` rules (roast #745): 10 rules name `.btn` (generic, hover, primary/good/bad, reader-quick, and 3 paper rules); effective colours per theme are asserted by `tools/check/contrast-audit.mjs`. No consolidation — needs browser verification.
- File splits (roast #716 / #717): comfort.css SPLIT 2 Dec 2026 (roast #716) into reference-comfort.css 12,120 bytes + reference-comfort-light.css 22,081 bytes — CDP-verified byte-identical build, zero shared selectors across the split; base.css SPLIT 2 Dec 2026 (roast #717) into base.css 23,840 bytes + base-layers.css 29,906 bytes — CDP-verified byte-identical build, zero shared selectors across the split (the #660 sidebar block moved to the end of base.css).

## Boot stages (roast #667)

- Template stage labels (35): `start`, `01-build-meta`, `02-core-utils`, `03-search-core`, `04-storage-guard`, `05-state-migration`, `06-core-app`, `07-command-stability`, `08-windows-strategy`, `09-linux-strategy`, `10-ad-workbench`, `11-ad-strategy`, `12-privesc-unified`, `13-ad-hub`, `14-handoff-access-truth`, `15-navigation-reliability`, `16-ad-username-generator`, `17-service-router-core`, `18-service-router`, `19-exam-stuck`, `20-exam-bank`, `21-bracket-links`, `22-readability`, `23-exam-navigator`, `24-command-layer`, `25-scratch-architecture`, `26-passer-research`, `27-competitive-core`, `28-runtime-diagnostics`, `29-exam-integration`, `30-reference-hydrator`, `31-recovery-status`, `32-reference-reader`, `33-haptics`, `complete-scripts`.
- Renumbered 2 Dec 2026 to load-order positions 1–38 (roast #667): the template holds 01–32 (one marker immediately after each injected script, plus the 'start' and 'complete-scripts' bookends); the build emits `34-reference-find`, `35-passer-loop`, `36-tooling-2026`, `37-reliability-safety`, `38-import-safety`, `39-exam-freeze` for the late tail, so every one of the 39 load-order scripts has a position marker and a misattributed stage sends the debugger to the right file.

## Backdrop handlers (roast #820)

- 4 backdrop click handlers, all guarded by `e.target===back` (`src/features/diagnostics/exam-integration.js`, `src/features/passer-loop/passer-loop.js`), each backdrop appended directly to `document.body` (4 appends) — i.e. siblings. One click dispatches to exactly one target element; removing the top backdrop during its handler does not re-dispatch the same event to the backdrop beneath, so one click cannot close two dialogs. The three files the roast named (scratch, passer-research, command-layer) have 0 backdrop handlers at all. Premise disproved.

## Pure cores (roast #629)

- Only two files are genuinely DOM-free and asserted so by `tools/check/audit.mjs` / `validate.mjs` (shared list in `tools/check/shared-checks.mjs`): `search-core.js` and `service-router-core.js`. The other files the roast named as "DOM-free cores" genuinely use DOM APIs, so a file-level DOM ban cannot apply to them:
- `src/features/search/search-core.js` — `document.` ×0, `localStorage`/`sessionStorage` ×0.
- `src/features/service-router/service-router-core.js` — `document.` ×0, `localStorage`/`sessionStorage` ×0.
- `src/features/passer-loop/passer-loop.js` — `document.` ×14, `localStorage`/`sessionStorage` ×3.
- `src/features/tooling/tooling-2026.js` — `document.` ×9, `localStorage`/`sessionStorage` ×0.
- `src/features/reliability-preflight/reliability-safety.js` — `document.` ×9, `localStorage`/`sessionStorage` ×15.
- `src/features/import-safety/import-safety.js` — `document.` ×6, `localStorage`/`sessionStorage` ×13.
- `src/features/exam-bank/exam-bank.js` — `document.` ×34, `localStorage`/`sessionStorage` ×2.

## VM surface (roast #555 / #665 — accepted risk)

- 17 of 39 load-order files are executed in a Node vm across the test suites (verified: each name below is referenced by a tests/*.mjs suite): `core-utils`, `search-core`, `service-router-core`, `linux-strategy`, `windows-strategy`, `ad-workbench`, `ad-strategy`, `privesc-unified`, `ad-hub`, `import-safety`, `reliability-safety`, `exam-bank`, `exam-freeze`, `storage-guard`, `tooling-2026`, `passer-loop`, `haptics`. The other 22 files are covered only by static scans (audit syntax parse, validate concatenated parse, hygiene scans) plus the browser smoke gate. Splitting a mixed core out of its UI layer so it can run in a vm is post-exam work, not a test gap. See docs/ARCHITECTURE.md "Accepted risks".

## Smoke last-run (roast #556)

- Last recorded smoke run: 2026-12-11 — status: "file mode passed in this VM (Chrome 157.0.8103.81, file://) via `npm run test:browser:file` — all 7 gates green on 2 Dec 2026; http mode still blocked in this VM by Chrome Local Network Access checks (ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS on http://127.0.0.1), runs in CI and via `npm run test:browser` on a machine with Chrome". Suites recorded (8): `browser-smoke.mjs`, `hinglish-smoke.mjs`, `import-safety-smoke.mjs`, `passer-loop-smoke.mjs`, `reference-find-smoke.mjs`, `reliability-smoke.mjs`, `session-lifecycle-smoke.mjs`, `tooling-smoke.mjs`.
- CI status: pass — Full gate suite (build, tests, checks, browser smokes, link check) passed on main; recorded by the workflow itself.. The CI record is written by the workflow itself (the sync-generated job in `.github/workflows/ci.yml` records the main-branch run and commits this file); the VM never queries the GitHub Actions API for it — the API returned HTTP 403 from this VM on 2 Dec 2026, so a live query is not the mechanism and must not be retried. `tests/run-tests.mjs` verifies the record's shape and that its status is one of unknown/pass/fail. Update `tools/smoke/last-run.json` when a CI smoke run completes. The browser-gate tests in `run-tests.mjs` are smoke-presence only — execution is a CI gate.

## Doc numbers (roast #800)

- This file + `src/data/build-report.json` are the single source of truth for sizes, counts, and versions. Any number quoted by hand in another doc that disagrees with these two files is stale — regenerate, do not hand-correct the copy.
