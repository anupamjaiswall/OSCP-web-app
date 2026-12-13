# Architecture

V34.80.1 (29 Nov 2026) keeps **maintainable/testable source** separate from
the **single-file exam artifact**, with research-backed content regression
checks. The 29 Nov 2026 restructure groups everything by exam phase, not by
version number; see `RESTRUCTURE-NOTES.md` for the move map.

```text
src/app/template.html            shell; src/app/core-app.js is FROZEN (371,094 bytes, measured 30 Nov 2026; ratchet 335,773 in src/data/quality.json — over, see docs/KNOWN-LIMITATIONS.md)
 ├─ src/styles/base.css + themes/ (comfort, paper-dusk, vintage)
 ├─ src/features/<job>/          one folder per exam job, JS + CSS together
 │    ├─ search/, service-router/, exam-stuck/, exam-bank/, reference-find/
 │    ├─ passer-loop/, reliability-preflight/, import-safety/, tooling/
 │    └─ strategies/, ad-tools/, diagnostics/, recovery/, …
 ├─ src/content/<phase>/         00-start-here … 60-finish (see manifest.json)
 │    └─ 30-active-directory/ also holds the two AD quick references
 │       (inlined via srcdoc, 6 Dec 2026) + the condensed AD cheat sheet (inlined)
 ├─ src/data/build.json, quality.json, load-order.json, style-order.json
 └─ tools/build/build.mjs        one explicit load order; inlines everything
          ↓
      index.html                 single offline file, no runtime imports
```

Load order lives once in `src/data/load-order.json` (39 scripts). The
template injects every script except the late tail, in exactly that order;
`tools/build/build.mjs`, `tools/check/validate.mjs` and
`tools/check/source-hygiene.mjs` all fail if the template order drifts from
it. The late tail is derived, not listed: it is the load-order entries the
template does NOT inject with an `@inject:script:` marker (exactly 6:
reference-find, passer-loop, tooling-2026, reliability-safety,
import-safety) — `load-order.json` carries no separate
`lateScripts` list and no positional `slice(-6)` anymore, so the three
tools cannot disagree about what "late" means (roast #166/#607/#618).
Never infer order from filesystem sorting. CSS order lives
once in `src/data/style-order.json` (21 styles) and is enforced the same way
(roast #163).

## Build pipeline (roast #687)

Four pieces, each with one owner and one failure mode:

- **Style order** — `src/data/style-order.json` (21 styles, base →
  feature → reading → theme; 19 before the 2 Dec 2026 #716 comfort split, 20 before the #717 base split). Owner: `tools/build/build.mjs` (injects in
  that order) and `validate.mjs`/`source-hygiene.mjs` (fail on drift).
  Failure mode: a stylesheet added without a `style-order.json` entry
  fails the build; a reordered file fails validation.
- **Minify** — `tools/build/minify.mjs` (deterministic, offline,
  whitespace/comments only, no renaming). Owner: `build.mjs`; measured
  saving (91,219 bytes across load-order JS + style-order CSS, measured 30 Nov 2026, end of day) is asserted by
  `tests/minify.mjs`, which also covers the ambiguity classes (URLs with
  `//`, `/*` in template literals, regex vs division, ASI newlines) and
  proves `minifyCss` is string-aware (roast #577/#578/#579/#612/#613).
  Failure mode: a minifier bug ships broken code — the minify suite is
  the gate, not the comment in `minify.mjs`.
- **Provenance** — `index.html.sha256` is written by `build.mjs` next to
  the artifact, with `src/data/build-report.json` (bytes, sha, section
  sizes, headrooms) and `build-manifest.json` (per-source-file sha256).
  Owner: `tools/build/checksum.mjs` (`npm run checksum`, part of
  `npm run check`) verifies the artifact against the recorded hash and
  exits non-zero on a mismatch or a missing file; `validate.mjs` also
  fails when the sha file is absent (roast #167/#581/#610/#611/#617).
  Failure mode: a copied tree with no `.git/` history is still verifiable.
- **Size gates** — soft 2,700,000 bytes (failing gate in `validate.mjs`),
  hard 3,000,000 bytes (`build.mjs` throws after writing the artifact +
  provenance, so the output survives for inspection; roast #605). Both
  limits were raised from 1,500,000 / 1,750,000 by owner decision
  30 Nov 2026 (see `src/data/quality.json` `artifactSizeNote`). The
  build also fails on a missing manifest entry, a duplicated inject
  marker, or an unresolved marker in its known forms (roast #608/#614/#684).

There are no runtime imports, fetches, CDNs, or module loaders.

## Pure logic

DOM-free logic should be extracted into testable modules instead of remaining buried in UI IIFEs. The test surface (13 Dec 2026) is 15 suites, 197 tests, 2,685 assertions under `npm test` (`tests/run-all.mjs`): `run-tests` (core contracts: escaping, scoring, evidence, Service Router parsing/classification, storage guard, migration), `vm-harness` (desk modules executed in a Node vm: privesc/AD strategies, workbench, hub, classifier), `import-safety` (backup parse/repair/transactional apply incl. hostile + truncated fixtures), `reliability-safety`, `context-actions`, `passer-loop`, `online-resources`, `tooling-2026`, `proof-bank`, `tmux-scripts`, `minify`, `build-payload`, `storage-guard`, `major-modules`, and `size-regression` (artifact size vs the hard limit). 16/16 suites pass in the 6 Dec 2026 verification run, after the 3 Dec 2026 Worker 3 pass (fetch-probe removal, tmux vendoring, legacy-migration deletion, canonical storage registry, CI-status record, date labelling, Preflight glyph, menu-row advanced toggle, pasted Control Panel objectives) re-baselined the byte ratchets to the measured 3 Dec 2026 values with a dated note in quality.json artifactSizeNote (the 2 Dec 2026 roast leftover pass had re-baselined them to the measured 2 Dec 2026 values with a dated coordinator decision in quality.json artifactSizeNote (the 1 Dec central consolidation had re-baselined them to the measured 1 Dec 2026 values) (the CSS ratchet test had been failing on concurrent 1 Dec edits by sibling agents that grew CSS without updating the ratchets; the smoke-presence test from the same batch was fixed by checking its moved markers in the shared harness, tools/smoke/harness.mjs, where the #588 dedup put them). The size-regression gate passes: the artifact is under the owner-raised hard limit of 3,000,000 (raised 6 Dec 2026 for the AD inline). The old 15/16 state (size-regression failing on the old 1,750,000 hard limit) is documented in `docs/KNOWN-LIMITATIONS.md`. The totals are the sum of every suite's own `passed:` line (run-all only sums passing suites in its headline — see `tests/run-all.mjs`); a meta-test in `tests/run-all.mjs` (roast #738) asserts these totals match this paragraph. The 4 Dec 2026 tap-feedback pass added 5 tests / 53 assertions in `tests/run-tests.mjs` (defaults OFF, silent when off, fires when on, never throws without vibrate/AudioContext, wiring/registry). The 4 Dec 2026 tap-feedback audibility fix added 1 test / 14 assertions (120 ms tone at gain 0.15, Test tap preview even while off, no double-fire on the Test tap button). The 4 Dec 2026 simplify pass added 1 test / 25 assertions in `tests/run-tests.mjs` (no duplicate Start-here card, essentials before phases, secondary Start cards collapsed, plain-language nav labels). The 6 Dec 2026 AD-inline pass added 1 test / 57 assertions in `tests/run-tests.mjs` (srcdoc markers in the template, no AD file src, two srcdoc iframes in the built artifact with the full page titles and attribution, build-report adPayloadBytes, cheat-sheet wording, srcdoc anchor/fullscreen branches, no .srcdoc assignment in app JS) and updated the owner-size test to the 6 Dec 2026 limits (soft 2,700,000, hard 3,000,000). The 6 Dec 2026 old-desk removal pass added 1 test / 8 assertions in `tests/run-tests.mjs` (legacy `linuxStrategyView` / `windowsStrategyView` ids redirect to `privescUnifiedView` with the OS pre-selected on switch, boot restore, popstate and hashchange — including the stored-id mapping running before the simple-mode gate, caught by the removal probe; both render shims gone; access-truth calls `renderAccessLadder` directly; dead `#winStrategyTarget` binding gone). The 6 Dec 2026 PR #21 CI-fix pass (plain-HTTP smoke 390px overflow on the privesc desk, HEAD-hostile link, deterministic build timestamps) kept the totals at 196 tests / 2,685 assertions; built artifact 2,659,874 bytes, SHA-256 f9e5781edfe9e723d51591f7c7c1c40ecf59a4f6ac1c517ec1d5c864af51d085; PR run 47633947539 passed, merged to main, main run 47634180575 passed and is recorded in `tools/smoke/ci-status.json`. The 6 Dec 2026 removal of one online-resource section (§22.9) deleted its locking test, so the totals are now 196 tests / 2,677 assertions. The 13 Dec 2026 removal of the Hinglish me Seekho study page (both builds) dropped 3 assertions tied to that page's sections, so the totals were 196 tests / 2,686 assertions. The 13 Dec 2026 neutral-dusk + runtime-error batch added 1 test / 16 assertions (session-only deduped runtime chip, 14-day expiry, resource labelling, absent-key storage, drift guards), so the totals were 197 tests / 2,702 assertions. The same-day Encrypted Session Backup removal (user request) deleted the exam-freeze suite and its encrypted-backup assertions, so the totals are now 15 suites, 197 tests / 2,685 assertions.

The browser Service Router delegates to `OSCP_SERVICE_CORE`; it no longer owns its parser implementation. The pure cores that must stay DOM-free are `features/search/search-core.js` and `features/service-router/service-router-core.js` — `validate.mjs` asserts the whole list (roast #629). `features/competitive-core/competitive-core.js` is named `-core` but touches document/localStorage and is a browser layer, not a pure core. The other five files roast #629 named as "DOM-free cores" were re-measured 1 Dec 2026 and genuinely use DOM APIs — passer-loop.js (`document.` ×14, storage ×3), tooling-2026.js (×8, ×0), reliability-safety.js (×9, ×15), import-safety.js (×5, ×13), exam-bank.js (×34, ×2) — so a file-level DOM ban cannot apply to them; the counts are also in `docs/INVENTORY.md` and pinned by a test in `tests/run-tests.mjs`.

## Source of truth

Reference methodology lives once under `src/content/`; `src/content/manifest.json` controls order. Build identity lives once under `src/data/build.json` and is validated against `package.json`.

## Generated-file rule

**Never edit root `index.html` directly.**

```bash
npm run check
npm run checksum
```

CI rebuilds `index.html` and fails on drift.

## Audit policy

`npm run check` runs `tools/check/run-check.mjs`, which runs all 10 gates independently and reports every result even when an earlier gate fails (roast #605/#606/#689): build, test, source-hygiene, ratchet-check, audit, contrast-audit, validate, checksum, content-map-check, inventory-check. Each gate has one job:

- `npm run audit` is **syntax-only, not a runtime gate** (roast #209): it
  `vm.Script`-parses every load-order JS module (39 files) AND all 78
  template inline `<script>` blocks, individually and concatenated with
  the load-order bundle (roast #634/#796 — the inline blocks share the
  global scope, so "38 modules" is the count of files, not of the scripts
  that actually run), rejects dynamic-code and
  unsafe-DOM primitives (`eval`, `new Function`, `document.write`,
  `outerHTML=`, `insertAdjacentHTML`, `srcdoc`, `javascript:` URLs, inline
  event-handler attributes), and checks structural balance
  (`details`/`pre`/`code`) of every content fragment including the two
  inlined AD references (their own `<script>`/`<style>` are allowed — they
  are standalone documents inlined via srcdoc, not reference-payload fragments). It proves the code parses and
  contains no banned sink; it does not prove it runs.
- `npm test` (16 suites) executes the pure cores and desk modules in a Node
  vm and asserts the static contracts (global surface, load order, schema
  literals, import ownership). See "Accepted risks" for what the vm does
  NOT cover.
- `npm run source-hygiene` enforces single ownership (import handlers,
  schema version, storage helpers), the derived late tail, CSS selector
  discipline (`!important` ceiling 37, `:root` ownership, every `--var`
  referenced), and CI pin equality with `docs/RELEASE-PROCESS.md`.
  `!important` inventory (29 of the 37 ceiling, comment-stripped count,
  2 Dec 2026): comfort 4 (its 4 find-mark flags were removed 2 Dec 2026,
  CDP-verified identical across themes, screen + print; 4 more print flags
  removed 2 Dec 2026 by the #649 CDP print probe — the L413 block, the L342
  block, and the L44 background flag, all shadowed by the later theme
  files' print rules; the 4 that stay are proven necessary by the same
  probe), base 6, readability 5, paper-dusk 5,
  vintage-coverage 3, command-layer 2, exam-integration 1,
  runtime-diagnostics 1, exam-navigator 1, scratch 1, reference-reader 0
  (its 9 were removed 2 Dec 2026, roast #657, by relying on specificity).
  The densest files are override layers by design — comfort re-scopes the
  shell per theme layer, and readability layers reading density — so each
  `!important` is listed with its reason in its file header; removing the
  rest is post-exam browser-verified work, not a freeze edit
  (roast #710/#718/#746).
  The `themeOverrideAllowlist` in source-hygiene is EMPTY (no
  `[data-theme]` selector repeats across files,
  verified 29 Nov 2026) — a test in `tests/run-tests.mjs` asserts it
  stays empty and that the gate sits before the cross-file duplicate
  throw, so the check fails closed if a theme override ever appears
  (roast #739).
- `npm run ratchet-check` enforces the downward-only size/count ratchets in
  `src/data/quality.json`. It never raises a ratchet; a regression needs a
  code cut or an explicit owner decision recorded in `artifactSizeNote`.
- `npm run contrast-audit` checks 66 foreground/background pairs at WCAG AA
  across the four variable themes (dark, dusk, paper, parchment) plus the
  comfort layer (`html[data-theme]` light in `reference-comfort-light.css`, 6 pairs),
  reading button colours per theme from the winning rule (last rule wins;
  `var(--x)` resolved against that theme's variables) and the focus
  indicator at 3:1.
- `npm run validate` checks offline CSP (parsed from the template meta tag),
  runtime resources, IDs and anchors (static source AND the built
  artifact), version wiring, accessibility live regions, escaping
  consolidation, `innerHTML` regression limits, and the size ratchets. It
  collects ALL failures and reports them together (it used to throw at the
  first failure, so the soft-size gate masked later checks).
- `npm run checksum` verifies `index.html` against `index.html.sha256`.
- `npm run content-map-check` verifies `docs/CONTENT-MAP.md` matches
  `manifest.json` (roast #641).
- `npm run inventory-check` verifies `docs/INVENTORY.md` matches a fresh
  generation from the tree (roast #600/#800): load/style order, storage-key
  registry, migration blocks, and every CSS measurement. The file itself is
  regenerated at build time by `tools/build/build.mjs`.
- Runtime cover is the browser smoke gate (`npm run test:browser`, 8 smokes incl. hinglish-smoke)
  and the vm harness (`tests/vm-harness.mjs`).

Reliability beats architectural purity: behavioral rewrites should be incremental and test-covered.

## The 48 views (roast #50)

The app has **48 views** (the roast said 49, then 50 — `simpleExamView` carries
`class="view active"` and was missed by a literal `class="view"` match;
two desk views were removed in the 29 Nov 2026 size cut. `validate.mjs`
now counts `class="view` with a following space or quote and the count is
an exact ratchet in `quality.json` `maxViewCount` = 48, so a silent
deletion fails too).
Owners are the feature that renders the view's content; `navigation-reliability.js`
knows every view id (simple-mode restore list) but owns none of them.

| View | Owner |
|---|---|
| `simpleExamView` (Start, default) | `src/app/core-app.js` (frozen) |
| `methodologyView` | core-app.js |
| `dashboardView` | template (Start hub) |
| `searchView` | `features/search/` + `features/exam-stuck/` |
| `targetsView` | template + core-app.js |
| `operatorView` | core-app.js |
| `coverageView`, `debtView`, `correlationView`, `auditView`, `sanityView`, `regressionView`, `freshnessView`, `revertView`, `commandsView`, `vaultView`, `guardView`, `journalView` | core-app.js |
| `hypothesisView`, `graphView`, `v15ReliabilityView`, `v15ChainView`, `v15DisasterView` | core-app.js |
| `clockView` | core-app.js + `features/recovery/` |
| `submissionView` | `features/command-layer/` |
| `compatView`, `toolArsenalView` | `features/tooling/` |
| `v16HighSignalView` | `features/command-layer/` |
| `serviceRouterView` | `features/service-router/` |
| `methodTreesView` | `features/command-layer/` + `features/strategies/` |
| `privescUnifiedView` | `features/privesc/` (unified desk; Linux/Windows step data lives in `features/strategies/linux-strategy.js` / `windows-strategy.js`, views removed 29 Nov 2026) |
| `adHubView` | `features/ad-tools/ad-hub.js` (AD hub) |
| `adStrategyView` | AD tools — planners/routers/toolbox (`features/strategies/ad-workbench.js`); the 12-step desk view was removed 29 Nov 2026, step data lives in `features/strategies/ad-strategy.js` |
| `intakeView` | `features/service-router/` |
| `boardView` | `features/passer-loop/` |
| `analyzerView` | `features/diagnostics/` |
| `workspaceView` | `features/service-router/` + `features/command-layer/` |
| `credentialsView` | `features/command-layer/` |
| `reportsView` | `features/exam-bank/` |
| `sessionView` | `src/app/storage-guard.js` + `features/diagnostics/` |
| `playbooksView`, `decoderView`, `settingsView` | template |
| `evidenceView` | core-app.js |
| `referenceView` | `features/reference-find/` + `features/exam-navigator/` |
| `v15SelfTestView` | `features/diagnostics/` |
| `bloodhoundAclView`, `adCommandsQuickRefView` | template iframes with build-time `srcdoc` (full pages inlined into `index.html`, 6 Dec 2026; sources in `src/content/30-active-directory/`) |

## AD three-file split (roast #49)

The AD work is split across three files on purpose; do not re-merge them
without a reason. Consolidation behind one `OSCP_AD_*` API was considered
and rejected for the freeze — the split is documented instead:

- `src/features/ad-tools/ad-hub.js` — **the hub** ("AD — One Place"): 14
  entries in exam order (context → authenticate → visibility → Kerberoast
  → graph → AD CS → edge plans (prove control) → credential reuse → edge
  plans (execute) → Rubeus route → prove member → pivot → prove finish →
  rollback/close). 12 checking entries map all 12 AD winning steps
  exactly once each; `rubeus` and `close` are read-only (`win:[]`,
  `noCheck:true`).
  Checking a hub step checks the same step in the detailed desk — progress
  is shared through `STORE+'adWinningSteps'`, no new storage key.
- `src/features/strategies/ad-strategy.js` — **the detailed desk** (WIN AD):
  the 12 winning steps with full commands, per-target checklists, and the
  copy/ref/evidence flow. Exposes `window.OSCP_AD_WINNING_STEPS`.
- `src/features/strategies/ad-workbench.js` — **the fast path**: AD failure
  classifier (`classifyAdFailure`), 14 BloodHound edge plans, 8 credential
  routes, 8 Rubeus routes, failure decoder. Exposes
  `window.OSCP_AD_WORKBENCH`. Its edge-plan / Rubeus data is the single
  source the hub links to; the hub does not copy it.

The same pattern holds for privilege escalation: `features/privesc/privesc-unified.js`
(the unified 12-step desk, `window.OSCP_PRIVESC_UNIFIED`) over
`features/strategies/linux-strategy.js` and `windows-strategy.js` (step data
+ stored progress only since the 29 Nov 2026 size cut removed the old desk
views; the unified desk renders the steps). There are no fallback desk
views anymore; see "Template repoints still needed" below (done 29 Nov 2026).

## Winning lines (roast #48)

The "winning line" hero cards appear twice in `template.html` (unified
privesc + AD hub) — the old Linux/Windows/AD-desk cards were removed in
the 29 Nov 2026 size cut, when the old desk views were deleted. (An
earlier version of this paragraph said "four variants — five cards";
that described the pre-cut template and was corrected 30 Nov 2026.)
The single source of truth is `window.OSCP_WINNING_LINES` in
`src/features/privesc/privesc-unified.js`; `tests/vm-harness.mjs` fails if
any template card drifts from that data. The template cards are still
static HTML until the UX agent renders them from the data (template is
UX-owned).

## Stable core API surface (roast #680)

Cross-file communication goes through `window.OSCP_*` globals. The full
set is enforced by `tests/vm-harness.mjs` (55 names as of 30 Nov 2026 —
48 STABLE_API + 7 LEGACY_VERSIONED, the legacy set frozen: it must
never gain new members; a new global goes in STABLE_API with its owner
file, or the allowlist test fails),
allowlist + no-collision test) — a new global must be added there
deliberately, with its owner file. The STABLE subset other features may
depend on:

| Global | Owner | Contract |
|---|---|---|
| `OSCP_UTILS` | `src/app/core-utils.js` | `escapeHtml`, `evidenceMissing`, scoring helpers. The only sanctioned HTML-escaping path. |
| `OSCP_BUILD` | `src/app/build-meta.js` | `version`, `label`, `date`, `sessionSchema`. The only source of build identity. |
| `OSCP_STORAGE_GUARD` | `src/app/storage-guard.js` | `{corruptKeys, renderBanners}` only. The `safeStoreGet/Set/Remove`, `safeStoredJSON/Array/Record` helpers are script-scope globals shared by load order (storage-guard loads before core-app.js — hygiene enforces the order); they are NOT on `window`. Never touch `localStorage` directly (roast #666–#669). |
| `OSCP_SEARCH_CORE` / `OSCP_SEARCH_INDEX` | `features/search/search-core.js`, `core-app.js` | Pure search core + the index facade. |
| `OSCP_SERVICE_CORE` | `features/service-router/service-router-core.js` | Pure Service Router parser/classifier; the browser layer delegates, never re-implements. |
| `OSCP_PRIVESC_UNIFIED`, `OSCP_LINUX_STRATEGY`, `OSCP_WINDOWS_STRATEGY`, `OSCP_WINNING_LINES` | `features/privesc/`, `features/strategies/` | The unified 12-step desk and its step data. |
| `OSCP_AD_HUB`, `OSCP_AD_WINNING_STEPS`, `OSCP_AD_WORKBENCH` | `features/ad-tools/`, `features/strategies/` | The AD hub, detailed desk, and classifier/edge plans. |
| `OSCP_THEME` | `features/reference-find/reference-reader.js` | `setTheme` — the one theme control. |
| `OSCP_SESSION_SCHEMA_VERSION`, `OSCP_IMPORT_SAFETY_CORE` | `src/app/build-meta.js`, `features/import-safety/` | Schema version (consumed, never redeclared) + backup parse/repair core. |
| `OSCP_RELIABILITY_CORE`, `OSCP_PASSER_CORE`, `OSCP_TOOLING_2026_CORE` | `features/reliability-preflight/`, `features/passer-loop/`, `features/tooling/` | Feature pure cores. |
| Ready flags (`OSCP_REFERENCE_READY`, `OSCP_SEARCH_INDEX_READY`, `OSCP_CODE_BLOCKS_READY`, `OSCP_INITIAL_RENDER_READY`) | various | Boolean readiness signals, never data. |

NOT stable API: the `OSCP_V24`–`OSCP_V33` version-scoped globals (internal
feature state that happens to hang off `window`), and the `OSCP_V28_PACKET_WRAPPED`
guard flag. Do not depend on a V-numbered global from another feature; if
two features need to share it, promote it to a named global above and
document it here.

## switchView wrapper chain (roast #179)

`switchView` is wrapped, not replaced, by a chain of feature modules — each
wrapper captures the previous function at load time and re-renders its own
view when activated. Replacing the chain with a single dispatcher was
judged too risky during the freeze (frozen core + 9 core reassignments +
feature wrappers), so the chain is documented and its order is tested
instead (`tests/vm-harness.mjs` asserts load order; the browser smoke
sweeps every nav destination).

Wrapper order (load order = wrap order; later files wrap earlier ones):

1. `src/app/core-app.js` — the base `switchView` plus 9 reassignments
   (lines ~409, 878, 1152, 1202, 1357, 1602, 1778, 2041, 2265)
2. `src/features/strategies/windows-strategy.js:50`
3. `src/features/strategies/linux-strategy.js`
4. `src/features/strategies/ad-workbench.js`
5. `src/features/strategies/ad-strategy.js`
6. `src/features/privesc/privesc-unified.js:160`
7. `src/features/ad-tools/ad-hub.js:150`
8. `src/features/navigation/navigation-reliability.js:94`
9. `src/features/recovery/recovery-status.js:53–55`

Rule: a wrapper file must load AFTER every file whose `switchView` it
wraps, and must call the captured base exactly once. Do not reorder
`src/data/load-order.json` without updating this list and the vm-harness
chain test.

## CSS co-location rule (roast #180)

- Feature CSS lives with its feature (`src/features/<job>/<job>.css`).
  Global CSS lives in `src/styles/base.css`; themes live in
  `src/styles/themes/` (`reference-comfort.css`, `paper-dusk.css`,
  `vintage-coverage.css`).
- Do not add a new top-level stylesheet without adding it to
  `src/data/style-order.json` — the template inject order is validated
  against that file and drifts fail the build.
- `reference-comfort.css` is **not a theme**: it holds reference-reader comfort
  styles only (roast #201). A rename to `reference-comfort.css` was
  deferred — it would break the template inject path, and the template is
  UX-owned. Do not rename it unilaterally.
- Theme variables are deduplicated: each theme's variable block lives in
  exactly one place — dusk and paper in `paper-dusk.css`, parchment in
  `vintage-coverage.css` (which also holds all parchment rules since roast
  #647/#662). The contrast audit
  (`tools/check/contrast-audit.mjs`) checks all four themes
  (dark, dusk, paper, parchment) at WCAG AA 4.5:1; `reference-comfort.css` has no
  variable block and is not covered by it.

## Style element IDs (roast #164)

The template's `<style>` element IDs are still versioned
(`v20ServiceRouterStyles`, `v21MethodTreeStyles`,
`v34RuntimeDiagnosticsStyles`, `v33ExamIntegrationStyles`,
`v22BracketLinkStyles`, `v23ReadabilityStyles`, `v24ExamNavigatorStyles`,
`v25ExamCommandLayerStyles`, `v26ScratchArchitectureStyles`,
`v27PasserResearchStyles`, `v28CompetitiveCoreStyles`) and `base.css` has
no id. No JS references the old IDs, so the rename is template-only:
`v20ServiceRouterStyles`→`serviceRouterStyles`,
`v21MethodTreeStyles`→`methodTreeStyles`,
`v34RuntimeDiagnosticsStyles`→`runtimeDiagnosticsStyles`,
`v33ExamIntegrationStyles`→`examIntegrationStyles`, and likewise for the
rest. Pending UX merge — do not rename in a source file and expect the
template to follow.

## Storage keys (roast #205)

Two storage namespaces exist and are NOT unified:

- `oscp_v16_*` (legacy, via `storage-guard.js`): targets, credentials,
  session, exam clock, strategy states — everything the storage meter,
  backup, and migration code understands.
- `oscp:*` (newer, per-feature keys): the session backup includes these
  (except `oscp:tab-claim:v34`), and since the 30 Nov 2026 fix (roast
  #730) the storage meter counts them too. Inventory (30 Nov 2026, 12
  keys — reconciled against the code; `docs/CONVENTIONS.md` carries the
  same list):

| Key | Owner |
|---|---|
| `oscp:reference-reader:v1`, `oscp:reference-theme:v1` | `features/reference-find/reference-reader.js` |
| `oscp:recent-nav:v24` | `features/exam-navigator/exam-navigator.js` |
| `oscp:quick-note:v25`, `oscp:ref-solo:v25` | `features/command-layer/command-layer.js` |
| `oscp:reader:v23` | `features/readability/readability.js` |
| `oscp:work-state:v26` | `features/scratch/scratch-architecture.js` |
| `oscp:fatigue:v27` | `features/passer-research/passer-research.js` |
| `oscp:attempt-ledger:v28` | `features/competitive-core/competitive-core.js` |
| `oscp:runtime-errors:v34`, `oscp:tab-claim:v34` | `features/diagnostics/` |
| `oscp:fresh-checks:v34` | `features/passer-loop/passer-loop.js` |

Split (verified 30 Nov 2026, after the #730 meter fix — an earlier
version of this paragraph said the meter did not see `oscp:*` keys, and
`docs/CONVENTIONS.md` said the opposite; both are now corrected to the
same split): backup YES (all `oscp:*` keys except `oscp:tab-claim:v34`,
which is a transient claim); meter YES (same set, same exclusion);
schema migration NO (`oscp:*` keys are not version-migrated — they are
per-feature state, not session schema). Unifying the prefixes is
post-exam work; until then, do not store anything recovery-critical
under `oscp:*` without a migration story.

## Template repoints still needed (roast #46/#47)

The Service Router (`service-router-core.js`) already routes AD items to
`adHubView` and privesc to `privescUnifiedView`. The template repoints were
done in the 29 Nov 2026 size cut (old desk views deleted; Method Trees,
Start hub and Windows fallback button now point at `privescUnifiedView` /
`adHubView` / the AD tools view). Still open:

- AD iframe fallback (roast #174, closed 6 Dec 2026): the BloodHound /
  AD-commands iframes used to have no fallback if the linked file was
  missing; the missing-reference banner above each iframe is the fallback
  (unhidden by the navigation layer on load failure), and since the 6 Dec
  2026 srcdoc inline there is no linked file to go missing — a blank view
  can only mean the inlined document failed to render.
- Help dialog: `G` then `E` (privesc) / `G` then `D` (AD) shortcuts are
  not listed (roast #235).

## Accepted risks

- **`src/app/core-app.js` has no DOM/vm harness** (roast #35). The frozen
  core (371,094 bytes, 146 innerHTML sinks, 312 `function ` occurrences —
  all measured 30 Nov 2026; the function count is a literal
  `grep -c 'function '` over the file, comments and strings included, so
  it is reproducible but not a semantic count) cannot be loaded in the Node
  vm harness — it needs a full DOM and its own boot sequence. The accepted
  cover is the browser smoke gate (`tools/smoke/browser-smoke.mjs`, which
  runs the app's own self-tests in Chrome) plus `tests/vm-harness.mjs`
  for the desks that CAN run in a vm (privesc/AD strategies, workbench,
  hub). Do not claim the core is unit-tested.
- **vm coverage is 17 of 39 load-order files** (roast #555/#665, accepted):
  `core-utils`, `search-core`, `service-router-core`, the six desk modules
  (`linux-strategy`, `windows-strategy`, `ad-workbench`, `ad-strategy`,
  `privesc-unified`, `ad-hub`), `import-safety`, `reliability-safety`,
  `exam-bank`, `storage-guard`, `tooling-2026`,
  `passer-loop` and `haptics` are executed in a Node vm across the test suites; the
  other 22 files are covered only by static scans (`audit` syntax parse,
  `validate` concatenated parse, hygiene scans) plus the browser smoke
  gate. The count is the measured set as of 30 Nov 2026 — a file that
  gains vm execution should be added to this list; a file that loses it
  is a coverage regression, not a cleanup.
- **Browser smoke was NOT run in this VM** (no Chrome/Chromium here).
  `npm run test:browser` must run on Chrome/CI before any release; record
  the run (date, machine, Node, Chrome versions) and never claim it
  passed here. See `docs/KNOWN-LIMITATIONS.md`.
- **Schema versions** (roast #157): session-schema fixtures cover v1, v9,
  v16, v19 only (`tests/fixtures/session-schema-v*.json`,
  `tests/import-safety.mjs`). Older/newer versions are best-effort: v20+
  is rejected as "newer", anything older than v1 has no fixture. Do not
  claim broader backup compatibility.

## No cockpit feature folder (roast #181)

The restructure brief §3 proposed a `features/cockpit/` folder. It does
not exist and was never created: the Cockpit is a view (`boardView` /
Start hub) rendered by the frozen core, not a feature folder. Do not
create the folder unasked, and do not cite the brief's folder list as
the layout — `src/features/` as listed at the top of this file is the
layout.

## Large files — audited, not just big (roast #238)

`src/features/access-truth/handoff-access-truth.js` is 57,241 bytes — the
largest feature JS file, larger than `ad-workbench.js` (49,691). Audited
29 Nov 2026: all 29 top-level functions are referenced (definition + at
least one use each — `upgradeV19Target` ×21, `redactKnownSecretText` ×13,
`accessOutcomeRank` ×11); **no dead functions were found**. The size is
four jobs in one file, not dead code: (1) V19 resume packets
(`resumePacket*`, `renderV19ResumeWorkspace`), (2) the access ladder /
outcomes / protocols tables (`ACCESS_OUTCOMES`, `ACCESS_PROTOCOLS`,
`accessLadder*`), (3) secret scrubbing for exports
(`redactKnownSecretText`, `scrubSecretFreeTarget`, `targetOnlyPayload`),
(4) legacy-storage migration/purge (`legacyOSCPStorageKeys`,
`purgeLegacyOSCPStorage`). The fix is a post-exam split into those four
modules, not a deletion — do not prune it during the freeze.

## Size rules (roast #41/#169/#236)

- All sizes are **bytes** (`Buffer.byteLength`), never characters: the
  built file has multibyte characters, so a char count understates the
  budget by tens of thousands.
- Byte budget: soft 2,700,000 (failing gate in `validate.mjs`), hard
  3,000,000 (`build.mjs` throws past it) — raised 30 Nov 2026 from 1,500,000 /
  1,750,000 to 2,000,000 / 2,500,000, and 6 Dec 2026 from 2,000,000 /
  2,500,000 to 2,700,000 / 3,000,000 for the AD inline (user: "do it then,
  however it works"). Every addition needs a compensating saving, recorded
  in `src/data/quality.json artifactSizeNote`.
- Ratchets in `quality.json` only move down (`npm run ratchet --write`
  lowers; check mode allows `<=`).
