# Source and Naming Conventions

This repository intentionally produces one offline `index.html`, but source changes belong under `src/` and are built into that artifact.

## File layout (restructured 29 Nov 2026 — see RESTRUCTURE-NOTES.md)
- `src/app/`: shell — `template.html`, `core-utils.js`, `build-meta.js`, `storage-guard.js`, `state-migration.js`, `exam-freeze.js`, and the frozen `core-app.js` (never grow it; extract instead).
- `src/features/<job>/`: one folder per exam job, named by job not version, JS + CSS together (e.g. `features/exam-stuck/exam-stuck.js` + `exam-stuck.css`). Pure/shared cores that should avoid DOM and storage live here too (`features/search/search-core.js`, `features/service-router/service-router-core.js`).
- `src/styles/`: `base.css` plus `themes/` (paper-dusk, vintage). Feature CSS lives with its feature; reference-reader comfort styles live in `src/features/reference-find/reference-comfort.css`, not under `src/styles/`.
- `src/content/<phase>/`: deep-reference methodology fragments only; no script/style tags. Phases: `00-start-here`, `10-enumerate`, `20-access`, `30-active-directory`, `40-escalate`, `50-move`, `60-finish`. Filenames inside a phase keep their old `NN-` numbers; never renumber without updating `manifest.json` and deep links together.
- `src/data/`: `build.json` (canonical version/date/label), `quality.json` (size/innerHTML/core ratchets), `load-order.json` (the single explicit JS load order), `style-order.json` (the single explicit CSS load order).
- `tools/build/`, `tools/check/`, `tools/smoke/`: zero-dependency build/audit/validation utilities and browser smoke tests.
- `tmux/`: `install.sh` plus all tmux config and clipboard helpers.
- `tests/*.mjs`: deterministic regressions, including direct contracts for major feature modules.

The authoritative runtime order is `src/data/load-order.json`. The template injects every non-late script in exactly that order; the `lateScripts` tail is appended by `tools/build/build.mjs`. Do not infer ordering from filesystem sorting. The late tail is DERIVED from the template: the load-order entries the template does NOT inject with an `@inject:script:` marker (exactly 6) — not "the last 6 entries" (roast #607/#618). `build.mjs`, `validate.mjs` and `source-hygiene.mjs` all derive it the same way; a new script at the end of `load-order.json` without a template marker becomes late and fails the build if the count stops being 6.

## CSS co-location and ordering (roast #180)

- Feature CSS lives with its feature (`src/features/<job>/<job>.css`); global CSS lives in `src/styles/base.css`; themes live in `src/styles/themes/`. Do not add a stylesheet anywhere else.
- CSS load order lives once in `src/data/style-order.json`; the template inject markers must match it exactly. Add a stylesheet there when you add the file — the validators fail on drift.
- Layer order (roast #659/#772) — the cascade is intentional, do not reorder without a browser check: **base** (`styles/base.css`: tokens + layout + components) → **feature** (`features/*/*.css`: one file per exam job, may restyle base components for its job) → **reading** (`features/readability/readability.css`: density/line-height override layer for the reference reader; style 17 of 19 in `style-order.json`, at the end of the feature layer just before the themes — moved there 30 Nov 2026, roast #708) → **theme** (`features/reference-find/reference-comfort.css`, `paper-dusk.css`, `vintage-coverage.css`: per-theme restyles, loaded last so they win). `reference-comfort.css` and `readability.css` are documented override layers in `source-hygiene.mjs`; a selector that repeats across files anywhere else fails the hygiene check.
- Theme variables are deduplicated: each theme's variable block lives in exactly one place — dusk and paper in `paper-dusk.css` (`[data-theme="dusk"]` / `[data-theme="paper"]`), parchment in `vintage-coverage.css` (`html[data-theme="parchment"]`). Parchment RULES also live only in `vintage-coverage.css` (roast #647/#662); `paper-dusk.css` contains no parchment rules.
- `:root` ownership (roast #656): colour variables are defined only in `base.css` (`:root`, dark defaults) and the theme files; reading variables (`--examText`, `--examCode`, `--examLine`) only in `readability.css`. No other file may contain a `:root` block. Every defined `--variable` must be referenced via `var(--x)` — `source-hygiene.mjs` enforces both.
- `!important` is a downward-only ratchet (roast #649): 45 of the 49 ceiling (comment-stripped count, 30 Nov 2026), ceiling enforced by `source-hygiene.mjs`. Removing one is always a fix; adding one needs a deliberate decision recorded in the hygiene comment. Full removal needs browser verification and stays deferred (see `KNOWN-LIMITATIONS.md` and `docs/ARCHITECTURE.md` for the per-file inventory).
- Same-file selector repeats fail the hygiene check unless the selector is in the same media context as its twin (roast #637): a selector repeated at top level and inside `@media` is responsive design, not duplication. `reference-comfort.css` is exempt as an override layer; the five vintage parchment pairs that still contribute unique properties are named in the allowlist.

## Size and data rules

- All sizes are **bytes** (`Buffer.byteLength`), never characters (roast #169/#236). The byte budget is soft 2,700,000 (failing gate) / hard 3,000,000 (build throws) — raised from 1,500,000 / 1,750,000 by owner decision 30 Nov 2026, and from 2,000,000 / 2,500,000 by owner decision 6 Dec 2026 (AD inline); every addition needs a compensating saving recorded in `quality.json artifactSizeNote`.
- The "winning line" hero has one source of truth in JS (`window.OSCP_WINNING_LINES` in `privesc-unified.js`); the template cards must match it — `tests/vm-harness.mjs` enforces this. Do not edit a template winning line by hand.
- Test suites print a uniform `passed:` final line (roast #773): test-counting suites print `<suite> passed: T tests, A assertions`, assertion-counting suites print `<suite> passed: N` (N = assertions), and a suite with nothing to run prints `passed: 0 (skipped: <reason>)`. `tests/run-all.mjs` totals use each suite's LAST `passed:` line and only sums passing suites in its headline. `tests/run-tests.mjs` collects failures and runs to completion instead of aborting at the first failure.
- Link health is `tests/online-resources.mjs` (roast #793): it asserts the 26 required external URLs in `12-online-resources.html`, that every external link opens with opener isolation (`target="_blank" rel="noopener noreferrer"`, audited across `src/content/**/*.html` and the template), and that the `validate-links` known-404 excuses in `validate.mjs` belong to the repo README names. Six `data-pre-exam-only` links are explicitly exempted by file+URL in the test — a seventh gap fails the suite.

## JavaScript
- Prefer pure functions and DOM-free cores for logic that deserves unit tests.
- New dynamic rendering should use DOM APIs and `textContent`; do not increase unsafe HTML sinks casually. The innerHTML budget is 174 assignments across load-order JS (`quality.json maxInnerHTMLAssignments`, roast #208) and the direction is DOWN only — budget 0 for new code: new rendering must use DOM APIs (`createElement`/`textContent`), never a new `.innerHTML =` assignment (roast #672). If a new innerHTML assignment is genuinely unavoidable, it needs an owner decision recorded in `quality.json artifactSizeNote` and the ratchet raised deliberately — never silently.
- Do not use `eval`, `new Function`, `document.write`, `outerHTML=`, `insertAdjacentHTML`, `srcdoc`, `javascript:` URLs, or string-created event-handler attributes.
- Prefix persisted keys with `oscp_v16_` (the canonical storage namespace; `state-migration.js` migrates older `oscp_v*` prefixes). The `oscp:` keys are the documented EXCEPTIONS — feature stores, not the canonical prefix (12 keys, versioned names as written in the code, reconciled 30 Nov 2026 — `docs/ARCHITECTURE.md` carries the same list with owners): `oscp:reference-reader:v1`, `oscp:reference-theme:v1`, `oscp:recent-nav:v24`, `oscp:quick-note:v25`, `oscp:ref-solo:v25`, `oscp:reader:v23`, `oscp:work-state:v26`, `oscp:fatigue:v27`, `oscp:attempt-ledger:v28`, `oscp:runtime-errors:v34`, `oscp:tab-claim:v34`, `oscp:fresh-checks:v34`. They exist because those features predate the `oscp_v16_` namespace. Verified split (30 Nov 2026, roast #769/#730): they ARE included in the session backup and ARE counted by the storage meter — except `oscp:tab-claim:v34`, which is a transient claim excluded from both (backup enumeration in `core-app.js`, meter in `features/reliability-preflight/reliability-safety.js`). They are NOT schema-migrated. Do not invent a new `oscp:` key — use `oscp_v16_` for new persisted state.
- Bound retained arrays/logs; exam tabs can remain open for many hours.
- Avoid polling when a browser event can express the same transition.
- Runtime error handlers must record only; they must not recursively render or throw.

## DOM IDs and classes
- IDs are unique and feature-oriented.
- CSS-only hooks use classes.
- Anchor naming (roast #799): the `ref-` prefix is for linkable reference anchors only — a section heading nobody links to uses a plain id (e.g. `kerberos-heading`, not `ref-kerberos`). Every `openRef('…')`, `data-openref="…"` and `href="#ref-…"` target must exist somewhere in the combined tree (template + all content files + the two AD iframe files); the run-tests anchor test (roast #770) enforces this.
- External links (roast #788/#789): an external `<a>` carries `target="_blank" rel="noopener noreferrer"`, a visible `↗` marker, and `data-pre-exam-only` (pre-exam only — do not open during the exam/reporting window). Links inside an iframe file (`bloodhound-acl-abuse-all-edges.html`, `ad-commands-quick-reference.html`, roast #781) need `target="_blank"` or they open inside the iframe. No new external link without the marker — but do NOT add a hygiene check that fails on the existing links until they are all converted.
- Controls that mutate state need explicit labels/titles and keyboard reachability.
- Operational dynamic status uses polite live regions where appropriate.

## Version/build workflow
1. Update source, never hand-edit generated `index.html`.
2. Bump `src/data/build.json` and `package.json` together. If you move a file, update `src/data/load-order.json` (JS) or `src/data/style-order.json` (CSS) and run `npm run check` — the validators fail on drift. (CSS order lives in `style-order.json`, not in the template injects — roast #685.) `load-order.json`, `style-order.json` and `build.json` must be 2-space formatted JSON with a trailing newline — `source-hygiene.mjs` fails on a single-line blob (roast #654/#658/#799).
3. Add a changelog entry.
4. Add/adjust deterministic tests.
5. Run `npm run check`, `npm run browser-smoke`, and `npm run checksum`.
6. Push source; CI regenerates and verifies `index.html`.

## Content rules
- Official OffSec instructions outrank community experience.
- Passer write-ups are anecdotal workflow evidence, not rules.
- Prefer prerequisite/decision logic over blind command accumulation.
- Keep secrets out of examples and persisted diagnostics.
- Avoid duplicating methodology in README and reference content.
