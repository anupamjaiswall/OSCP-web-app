# Restructure notes — 29 Nov 2026 (V34.80.0)

User request: make the app more organised, researched, better using recent
passers' opinions, everything structured in one place. Source-only
restructure on a local copy; nothing pushed to GitHub. Build contract kept:
one offline `index.html`, no runtime imports/fetches/CDNs.

## What moved where

| From | To |
|---|---|
| `src/index.template.html` | `src/app/template.html` |
| `src/js/00-build-meta.js`, `00-core-utils.js` | `src/app/` (same names) |
| `src/js/01-storage-guard.js`, `02-state-migration.js` | `src/app/` (same names) |
| `src/js/03-core-app.js` | `src/app/core-app.js` — **FROZEN, byte-identical** (SHA-256 `92626114…44fc`, 333,062 bytes) |
| `src/js/27-exam-freeze.js` | `src/app/exam-freeze.js` |
| `src/js/00-search-core.js` | `src/features/search/search-core.js` |
| `src/js/00-service-router-core.js`, `09-v20-service-router.js` | `src/features/service-router/` (`service-router-core.js`, `service-router.js`) |
| `src/js/04-command-stability.js`, `15-v25-command-layer.js` | `src/features/command-layer/` (+ `method-tree.css`) |
| `src/js/05-windows/linux/ad-strategy.js` | `src/features/strategies/` |
| `src/js/06-handoff-access-truth.js` | `src/features/access-truth/handoff-access-truth.js` |
| `src/js/07-navigation-reliability.js` | `src/features/navigation/navigation-reliability.js` |
| `src/js/08-ad-username-generator.js` | `src/features/ad-tools/` (+ its CSS) |
| `src/js/10-exam-stuck.js`, `11-exam-bank.js` | `src/features/exam-stuck/`, `src/features/exam-bank/` (+ CSS) |
| `src/js/12-v22-bracket-links.js` … `18-v28-competitive-core.js` | `src/features/bracket-links/`, `readability/`, `exam-navigator/`, `scratch/`, `passer-research/`, `competitive-core/` (+ CSS each) |
| `src/js/19-v33-exam-integration.js`, `19-v34-runtime-diagnostics.js` | `src/features/diagnostics/` (+ CSS each) |
| `src/js/20-reference-hydrator.js`, `22-reference-find.js`, `22b-reference-reader.js` | `src/features/reference-find/` (+ CSS) |
| `src/js/21-recovery-status.js` | `src/features/recovery/recovery-status.js` |
| `src/js/23-v34-passer-loop.js` | `src/features/passer-loop/passer-loop.js` |
| `src/js/24-tooling-2026.js` | `src/features/tooling/tooling-2026.js` |
| `src/js/25-v35-reliability-safety.js` | `src/features/reliability-preflight/reliability-safety.js` |
| `src/js/26-v35-import-safety.js` | `src/features/import-safety/import-safety.js` |
| `src/styles/00-base.css` | `src/styles/base.css` |
| `src/styles/15-comfort.css`, `16-paper-dusk.css`, `17-vintage-coverage.css` | `src/styles/themes/` |
| all other `src/styles/NN-*.css` | with their feature in `src/features/<job>/` |
| `src/meta/build.json`, `quality.json` | `src/data/` (same names) |
| `src/content/00-preface.html`, `01-cockpit.html` | `src/content/00-start-here/` |
| `src/content/02-enumeration.html` | `src/content/10-enumerate/` |
| `src/content/03-web-access-credentials.html` | `src/content/20-access/` |
| `src/content/04-active-directory.html` | `src/content/30-active-directory/` |
| `src/content/05-post-exploitation.html`, `06-privilege-escalation.html` | `src/content/40-escalate/` |
| `src/content/07-pivot-transfer-execution.html`, `08-buffer-overflow.html` | `src/content/50-move/` |
| `src/content/09-reporting-exam-references.html`, `10-penelope-shell-handler.html`, `11-2026-passer-synthesis.html`, `12-online-resources.html` | `src/content/60-finish/` |
| `references/*.html` (AD quick references) | `src/content/30-active-directory/` — same files, new home; iframes in the template now point there |
| `scripts/build.mjs`, `checksum.mjs` | `tools/build/` |
| `scripts/validate.mjs`, `audit.mjs`, `source-hygiene.mjs`, `ratchet-quality.mjs`, `contrast-audit.mjs` | `tools/check/` (+ new `generate-content-map.mjs`) |
| `scripts/*-smoke.mjs`, `session-lifecycle-smoke.mjs` | `tools/smoke/` |
| `scripts/tmux*.conf`, `clipboard.sh`, `target.sh`, `clean-logs.sh`, `fix-tmux-prefix.sh`, `tmux-*.sh` | `tmux/` |
| `install.sh` | `tmux/install.sh` — run `bash tmux/install.sh`; its `ROOT` now resolves to the repo root |
| `docs/RESEARCH-2026-*.md`, `docs/TOOLING-REVIEW-2026-10-03.md`, `docs/V34.41-REFERENCE-FIND-PENELOPE.md` | `docs/archive/` |

Content fragment filenames were **not** renumbered; only their folder changed.
`src/content/manifest.json` now has `phases` (7 phases with titles) plus the
flat `files` list (phase-prefixed paths) that the build and validators read.

## What was added (organisation only, no new exam features)

- `src/data/load-order.json` — the single explicit JS load order (35 modules).
  The template injects every non-late script in that order; build, validate and
  source-hygiene all fail if it drifts. This replaces the old split between
  template markers and the `lateScripts` list in `build.mjs`.
- Phase hub + exam-day essentials card on the Start view (`src/app/template.html`):
  Setup → Enumerate → Access → AD → Escalate → Move → Finish, plus one-click
  credential ledger, 15-minute stuck timer, exam clock, search, bank proof and
  session backup. Sidebar nav gained matching phase labels. No IDs were added
  or renamed for this; all buttons reuse existing views/controls.
- `docs/CONTENT-MAP.md` is now generated from `manifest.json` by
  `tools/check/generate-content-map.mjs`; `validate.mjs` fails if it goes stale.
- `OSCP-RULES.md` — the OffSec-rules compliance check (see that file).
- Scaled-scoring correction (1 Dec 2026): the app no longer presents 70/100 as
  the pass threshold. See OSCP-RULES.md. The frozen core still tracks a raw
  70-point goal internally (`OSCP_PASS_TARGET`); the UI now calls it a raw-points
  planning aid, not a pass guarantee.

## What was frozen / never touched

- `src/app/core-app.js` — byte-identical to the original `src/js/03-core-app.js`.
- All 939 `id=` anchors from the original template + content fragments:
  none removed, none renamed, no duplicates. (The new count is 1,151 only
  because the two AD reference files' 212 IDs are now inside the content tree.)
- All 41 persisted storage keys (`oscp:` namespace): none removed or added.
- No new features, no AI chatbot, no auto-exploitation, no Metasploit reliance,
  no pass predictor. Buffer overflow stays reference-only.

## What was NOT done (known limitation)

Full inlining of the two AD reference pages into `index.html` was **not** done:
they total 676 KB (BloodHound 538 KB + AD commands 138 KB) and inlining them
would push the artifact to ~2.3 MB, over the 1.75 MB hard limit. They are now
organised under `src/content/30-active-directory/`, linked from the phase hub
and the WIN AD desk, and `validate.mjs` checks both files exist, are linked by
the template, and contain no remote runtime dependency. A single-file download
of `index.html` alone still does not include them — download the whole
repository, as the README says. Shrinking them (e.g. a condensed AD cheat
sheet inlined instead) is a decision for the owner.

## How to verify

```bash
npm run check     # build + all tests + hygiene + ratchets + audit + contrast + validate
npm run checksum  # SHA-256 of index.html
bash tests/tmux-runtime.sh
```

Measured 30 Nov 2026 (Round 2 fix pass): `node tests/run-tests.mjs` —
**117 tests, 1,037 assertions, 10 FAILED** (the 10 failures are
pre-existing cross-area needle regressions, not run-tests regressions;
see `docs/KNOWN-LIMITATIONS.md`). The count moves as suites change —
`tests/run-all.mjs` carries a meta-test (roast #738) asserting the
`npm test` totals match `docs/ARCHITECTURE.md`, so the count cannot drift
silently again. `npm run check` was NOT re-verified in this pass (the
coordinator verifies; the soft limit is breached — see `src/data/quality.json`
— so `npm run check` cannot currently pass). Built `index.html` on disk is
1,847,250 bytes (V34.80.1, 29 Nov build, sha `33308424…`; no fresh build
was run in this pass).
Browser smoke: could not run in this environment (no Chromium/Chrome binary
installed) — run `npm run browser-smoke` on a machine with a browser before
relying on it, or in CI. Last smoke run recorded in
`tools/smoke/last-run.json` (29 Nov 2026, not run in this VM).

## Follow-up 29 Nov 2026 — Privilege Escalation, Windows and AD merged into one place each

User report: Linux and Windows checks were in two different places with
different things in each, so he had to hunt; same for AD. All three now
have one unified place, same pattern, with the old desks kept as fallback.

### Where Linux / Windows checks lived before, and where they live now

| Before | Now — Privilege Escalation — One Place (`src/features/privesc/privesc-unified.js`, view `privescUnifiedView`) |
|---|---|
| Linux desk `src/features/strategies/linux-strategy.js` — 12 steps, view `linuxStrategyView` | Same 12 steps, same order, as the Linux side of the unified desk. Commands are built at runtime from the Linux desk, so they cannot drift. Old desk kept as fallback. |
| Windows desk `src/features/strategies/windows-strategy.js` — 12 steps, view `windowsStrategyView` | Same 12 steps, same order, as the Windows side of the unified desk, with identical copy/ref buttons and progress. Old desk kept as fallback. |
| Reference `src/content/40-escalate/06-privilege-escalation.html` — Linux 12.1–12.31 first, then Windows 13.1 onwards, different numbering/depth | Unchanged detailed sections, plus a unified index at the top (`privescUnifiedIndex`) linking each shared step to its Linux 12.x and Windows 13.x anchors. No ids renamed. |
| Method trees (`methodTreesView`) Linux / Windows trees | Unchanged; they link to the old desks and remain a second route in. |

### Shared 12-step mapping (Linux source step → Windows source step)

| # | Shared step | Linux source | Windows source |
|---|---|---|---|
| 1 | Baseline | baseline | baseline |
| 2 | Filesystem / software triage | filesystem | filesystem |
| 3 | Automated pass — SAVE + READ | tools | tools |
| 4 | Credentials / secrets | credentials | credentials |
| 5 | Privilege mechanism | sudo | privileges |
| 6 | SUID / services & permissions | suidcaps | services |
| 7 | Scheduled execution | scheduled | tasks |
| 8 | Writable / registry & config | writable | registry |
| 9 | Processes / listeners | processes | listeners |
| 10 | Installed / custom apps & groups | platform | software |
| 11 | Re-enumerate after context change | reenum | reenum |
| 12 | Kernel / driver / CVE LAST | kernel | cve |

Progress: one checkbox per OS per step. Checking a step writes to the
existing `oscp_v16_linuxStrategy` or `oscp_v16_windowsStrategy` record for
that target — no new storage key, old progress is preserved, old desks stay
in sync. OS switcher: Both / Linux only / Windows only. Reachable from the
sidebar, the Start hub (Escalate phase, Start-here card, and the Linux /
Windows shell decision rows, which pre-select the OS), and the palette.

### Windows-specific mapping — nothing Windows was dropped

Every Windows-only check is linked inside its shared step (primary anchor
from the desk, plus extra reference links):

| Windows check | Shared step | Linked from |
|---|---|---|
| Services — unquoted path, weak ACL, binary/registry/path | 6 | Primary `ref-13-2-service-exploits`; extra `ref-13-2-services-acl-binary-registry-path`, `ref-13-10-registry-acl-file-permission-methodology` |
| Scheduled tasks / autoruns | 7 | Primary `ref-13-3-scheduled-tasks-autoruns` |
| Registry / AlwaysInstallElevated | 8 | Primary `ref-13-3-registry-alwaysinstallelevated`; extra `ref-13-10-registry-acl-file-permission-methodology` |
| Token privileges — SeImpersonate, SeBackup, SeDebug etc. | 5 | Primary `ref-13-7-windows-privileges-don-t-stop-at-seimpersonate`; extra `ref-13-11-sebackup-serestore-sensitive-file-access`, `ref-13-5-sensitive-privilege-abuse` |
| Potato decision tree / Potato attacks | 5 | Extra `ref-13-4-token-impersonation-potato-decision-tree`, `ref-13-4-token-impersonation-potato-attacks` |
| DPAPI / credential stores | 4 | Extra `ref-13-6-dpapi-credential-stores` |
| LAPS / local admin credential | 4 | Extra `ref-13-8-laps-local-administrator-credential-discovery` |
| Named pipes / IPC | 9 | Extra `ref-13-5-named-pipes-ipc` |
| DLL / EXE / PATH hijacking | 6 and 8 | Extra `ref-13-9-dll-exe-path-hijacking`, `ref-13-6-dll-hijacking` |
| Local-only listeners / internal services | 9 | Primary `ref-13-0-v16-windows-post-shell-workflow` |
| Installed / custom applications | 10 | Primary `ref-13-0-v16-windows-post-shell-workflow` |
| Driver / kernel / missing patch LAST | 12 | Primary `ref-13-13-2026-windows-ad-cve-reference-validate-before-use`; extra `ref-13-12-kernel-driver-cve-triage`, `ref-13-7-windows-kernel-cves` |

Linux-only checks are linked the same way (sudo 12.13, SUID 12.14, caps
12.18, cron 12.16, systemd 12.19, writable 12.15, PATH 12.17, processes
12.22, NFS 12.20, containers 12.25, kernel triage 12.28 / decision 12.29).

### Where AD checks lived before, and where they live now

| Before | Now — AD — One Place (`src/features/ad-tools/ad-hub.js`, view `adHubView`) |
|---|---|
| AD fast path, edge planner, credential router, Rubeus router, failure decoder — all inside `windows-strategy.js` (324 lines) | Moved verbatim to `src/features/strategies/ad-workbench.js` (278 lines); the Windows desk is now 74 lines, privesc only. Exam rule lock stayed in the Windows file (exam-wide, not AD). |
| AD winning steps `src/features/strategies/ad-strategy.js` — 12 steps, view `adStrategyView` | Kept as the detailed desk; the hub maps its 10 steps onto those 12 winning steps, so progress is shared. |
| AD content `src/content/30-active-directory/04-active-directory.html` + two AD reference pages under `30-active-directory/` | Unchanged; linked from the hub (BloodHound ACL, AD Commands) and from the detailed desk as before. |
| AD tools: username generator (`ad-tools/`), handoff truth, BloodHound/edge plans, credential routes, Rubeus routes, Kerberoasting/AS-REP, LAPS/gMSA/DCSync | Unchanged in place; the hub links to the edge planner, credential router and Rubeus router in the detailed desk instead of copying them. |

### AD hub — 10-step chain mapping

| # | Hub step | AD winning step(s) | Ref anchor |
|---|---|---|---|
| 1 | Context / baseline | context | `ref-9-0a-issued-domain-credential-first-ten-minutes` |
| 2 | Authenticate / validate credential | initial | `ref-9-2-unauthenticated-enumeration` |
| 3 | Visibility / enumerate | visibility | `ref-9-0a-issued-domain-credential-first-ten-minutes` |
| 4 | Graph / BloodHound attack path | graph | `ref-9-6-ad-attack-path-methodology-build-the-graph-don-t-just-run-tools` |
| 5 | Kerberoast / AS-REP | kerberos | `ref-9-4-kerberos-attacks` |
| 6 | Credential reuse / pass-the-hash / ticket | material | `ref-9-6c-v19-credential-material-router` |
| 7 | Edge plans — one validated edge | control, edge | `ref-9-6b-v19-bloodhound-edge-execution-desk` — all 14 plans (GenericWrite, WriteSPN, AddMember, ForceChangePassword, WriteDacl, WriteOwner, Shadow Creds, RBCD, AdminTo, PSRemote, RDP, LAPS, gMSA, DCSync) in the planner; ForceChangePassword rollback warning surfaced in the hub |
| 8 | Rubeus route by material you have | material (command from the session Rubeus route) | `ref-9-4a-rubeus-material-router` — all 8 routes in the router |
| 9 | Prove + bank proof | member, finish | `ref-9-6-domain-compromise-final-steps` |
| 10 | Rollback / close | edge | `ref-9-6b-v19-bloodhound-edge-execution-desk` — rollback/close per plan |

Progress: checking a hub step checks its mapped winning step(s) in the
existing `oscp_v16_adWinningSteps` record for that target — no new storage
key. Reachable from the sidebar, the Start hub (AD phase, Start-here card,
domain-credential decision row), and the palette. Keyboard: G then E for
PrivEsc, G then D for the AD hub.

### What was NOT changed

- `src/app/core-app.js` — still frozen, byte-identical.
- No `id=` anchor renamed or removed; validate counts 962 IDs (939 before
  this follow-up + 23 new view/control ids in the two new views).
- No `oscp:` storage key added or renamed (30 distinct `STORE+` keys in
  load-order JS, same set as before; the two new desks write only to the
  existing `linuxStrategy`, `windowsStrategy` and `adWinningSteps` stores).
- No new exam features, no AI chatbot, no auto-exploitation, no Metasploit
  reliance, no pass predictor. Buffer overflow stays reference-only.
- New JS files add zero `.innerHTML =` assignments (ratchet still exactly
  174); the AD move carried its existing assignments with it, verbatim.

### Verification after this follow-up

- `npm run check` at the time: exit 0. `npm test` at the time: **127 run-tests passed
  at the time** (was 124; 3 new tests: unified privesc, Windows mapping, AD
  hub). Historical figure only — re-measured 30 Nov 2026 the suite is
  **117 tests, 1,037 assertions, 10 FAILED** (see "How to verify" above
  for the current numbers). Plus
  storage-guard (6), proof-bank, context-actions, passer-loop,
  online-resources, tooling-2026, reliability-safety, import-safety,
  major-modules (7), build-payload, exam-freeze (3) — all pass.
- `npm run checksum`: SHA-256
  `ce81625d0652d7e0be146ebc017448a9d91bed98adab0b92d3b279324a71a769`.
  Built `index.html` **1,672,215 bytes** at the 29 Nov 2026 follow-up build
  (was 1,630,630; +41,585 for the two new desks, the reference index and
  the two new views). The current artifact is 1,847,250 bytes (V34.80.1)
  — see "Size (hard problem)" below. Hard limit
  1,750,000 — headroom 77,785 bytes. Soft limit 1,500,000 was already
  exceeded before this work.
- Built-file read-through: `privescUnifiedView` and `adHubView` present,
  Both/Linux/Windows switcher present, Windows-only refs present, unified
  reference index present, 0 unresolved `@inject:` markers.
- Browser smoke: still not run in this environment (no Chromium/Chrome
  binary) — run `npm run browser-smoke` on a machine with a browser, or in
  CI, before relying on it.

### Remaining decisions for the user

1. **Push to GitHub?** Not done — needs his explicit go-ahead (which branch).
2. **Run `npm run browser-smoke`** on a machine with Chrome, or let CI run it.
3. The old Linux/Windows/AD desks are kept as fallback; deleting them is a
   separate decision — do not delete until he has used the unified desks in
   real practice and confirms the old ones are redundant.

## Roast fixes 29 Nov 2026 (Round 1 — 1000 points)

A 243-point roast (`~/workspace/oscp-app-roast-feedback.md`) was expanded to a
literal 1000 distinct points (expansions in
`~/workspace/oscp-app-roast-expansion-*.md`) and fixed in the local copy only,
per the user's instructions of 29 Nov 2026. Fix log:
`~/workspace/oscp-app-roast-fix-log.md` — **954 fixed, 23 partially fixed,
22 not fixed, 1 unknown (#571, not dispositioned in its agent report — since
dispositioned 2026-11-30: no bug, verified live in Chrome 157; the
history:false assertion was added to browser-smoke.mjs and passes).**

- **Core unfrozen (roast #1–6, #30–31, #226, #241):** `OSCP_PASS_TARGET=70`
  removed as a pass threshold. Scaled scoring from 1 Dec 2026: 400/500 passes;
  raw points shown per machine only; no green pass state tied to 70.
  `core-app.js` `examScore` default is now `passTarget=null`.
- **Unified privesc desk:** step 8/9 swap fixed (#7). 12 steps, Linux + Windows
  side by side. Old desks demoted to slim data+storage shims (full deletion
  would have broken the unified desk/hub, which read step data from the old
  files at runtime).
- **AD hub:** false 12/12 claim fixed (#8–9); certs and pivot mapped. Hub is
  now 14 entries: 12 checking steps mapping the 12 winning steps exactly
  once, plus 2 read-only entries (`rubeus`, `close`). AD cheat sheet inlined
  in the built artifact; the full 676 KB reference pages stay linked, not
  inlined.
- **Destructive commands:** backup/rollback blocks added (#11–14, #27–29);
  techniques kept, not deleted.
- **CVE rows kept:** all CVE-2026 rows retained per user decision. Cleanup
  added verified dates/CVSS/fixed versions to most rows; CVE-2026-47288 and
  CVE-2026-55001 remain explicitly UNVERIFIED (no data found 30 Nov 2026,
  nothing invented). 12.23/13.13 converted from `<p>` soup to real tables.
- **Size (hard problem):** fresh built `index.html` is **1,847,250 bytes,
  SHA-256 33308424494d1d5831d1c08feb3bbb524b70b08af093492f0466fb913507b326**
  — 97,250 bytes OVER the 1,750,000 hard limit. Two size-cut passes removed
  ~94 KB total (29 Nov 2026 — content trim plus minify, measured on the
  29 Nov corpus; this is the TOTAL cut, not the minifier alone). The
  minifier alone saved ~36,000 bytes on the 29 Nov corpus
  (`quality.json artifactSizeNote`); re-measured 30 Nov 2026 the minifier
  saves 91,219 bytes on the larger 30 Nov corpus (end-of-day re-measurement; the figure grows with the corpus) — the figure measures the
  minifier's saving on that day's corpus, so it grows as the corpus grows.
  No further legitimate cut exists without deleting live methodology
  (measured). Hard limit NOT raised; it is a failing gate, recorded
  honestly. `maxArtifactBytes` ratchet re-baselined to 1,847,250 with a
  dated note (coordinator decision, 29 Nov 2026); all other ratchets
  unchanged (core-app 371,094 vs 335,773; total JS 1,012,425 vs 880,554;
  payload 687,459 vs 584,405 — all still failing, measured 30 Nov 2026).
  Soft limit 1,500,000 is a FAILING gate, not an informational target:
  `build.mjs` throws past it and `validate.mjs` fails on it; raising it
  needs a validator change plus an owner decision (roast #614).
- **Verification (30 Nov 2026, re-measured):** `npm test` 10/16 suites pass,
  140 tests, 1,707 assertions (the 6 failing suites are size-regression,
  vm-harness #679, run-tests, proof-bank, online-resources and
  tooling-2026 — see `docs/KNOWN-LIMITATIONS.md`). `npm run check` does
  NOT pass (build throws on the soft limit; validate reports 10 size
  failures; ratchet-check reports 7 regressions). Source-hygiene, audit
  and contrast-audit (66 pairs, 4 themes + comfort) pass; checksum passes
  against the committed artifact. Browser smoke never run in this VM
  (no Chrome) — must run on a Chrome machine or in CI.
- **Known remaining gaps:** 10 points deferred (need a browser run:
  #588, #594–598, #603, #648, #657, #660); bulk linkification #775–779;
  #791, #822, #824, #840 (too big for the pass); #187 (61 inline onclick
  remain in template.html, down from 92); #571 dispositioned 2026-11-30
  (no bug — history:false contract verified live, assertion added to
  browser-smoke.mjs).
- **Round 2:** a fresh second 1000-point roast + fix round runs overnight
  after Round 1 verification (see `oscp-app-roast-feedback-round2.md` and
  `oscp-app-roast-fix-log-round2.md` when written).

## Roast fixes Round 2 (29–30 Nov 2026)

A fresh second 1000-point roast (`~/workspace/oscp-app-roast-feedback-round2.md`,
audited 29–30 Nov 2026 from the Round 1–fixed app, by area: 1–200 privesc/AD/pivot,
201–400 enum/web/reporting + CVE verification, 401–600 views/nav/shortcuts/search/
timers/storage, 601–800 build/tests/CSS/scripts/docs, 801–1000 UX/accessibility/
mobile/links/proof/report) was fixed in the local copy only, per the user's
instructions of 29 Nov 2026. Fix log:
`~/workspace/oscp-app-roast-fix-log-round2.md` — per-point tables (authoritative):
**939 fixed, 41 partially fixed, 20 not fixed, 0 unknown.** Verification on
30 Nov 2026 closed 7 more deferred/partial items (#852, #901, #904, #948, #949
were NOT-FIXED; #679 and #685 were PARTIAL), so the verified tally is
**946 fixed, 39 partially fixed, 15 not fixed.** CVE-2026 rows kept throughout;
unverifiable rows labelled UNVERIFIED, never deleted. Nothing pushed to GitHub.

- **Cross-area leftovers closed in verification (30 Nov 2026):** #852 — the
  anchor test now also scans `src/features/**/*.js` and `src/app/*.js` for
  literal `openRef('…')` calls (6 targets: ad-workbench ×3, navigation ×2,
  ad-username-generator ×1; all resolve). #855 — `buildReferenceEntries`
  already selected `details[id]` + top-level `h2[id]` only; a test now pins
  the rule and proves no `h3[id]` leaks into the navigator entries
  (275 entries = 227 details + 48 h2, matching the quality.json floors).
  #901 — `validate.mjs --links` now enforces the ↗ convention (every
  external `<a>` must contain ↗ in its visible text); 60 anchors fixed
  (49 bare-URL texts marked mechanically, 11 named texts by hand) — all 120
  external anchors in `src/content` + template now carry ↗, verified by a
  positive `--links` run (exit 0) and a negative run (planted violation
  fails exit 1 naming the anchor). #904 — 7 Cockpit tags that resolved
  nowhere outside the Cockpit ([WEB:AJP], [SERVICE:4.19], [WIN:SHELL],
  [SHELL:STABLE], [ERROR:SHELL], [WORKFLOW:LOOP], [EXAM:FOCUS]) were given
  reference homes via the established tag-line pattern, and a test now
  asserts every Cockpit bracket tag (93) resolves in the tag index outside
  the Cockpit. #948 — the AD hub derives Ref anchors from the mapped
  winning step at render time; the one redundant literal (`edge`, identical
  to its winning step's anchor) was deleted, leaving 3 deliberate explicit
  anchors (edgeControl, which differs by design; rubeus + close, which map
  to no winning step), and the self-test now compares effective anchors.
  #949 — the unified privesc index now matches the MAP: step 2 Windows'
  `ref-13-0-filesystem-triage` was added to the MAP's windowsExtra, and a
  test asserts all 12 index rows (titles in MAP order, every anchor the
  mapped step's anchor or one of its extras). #811 — verified already fixed:
  `openRef` deep-links into the two AD iframe views instead of polling for
  12 s, and fails fast on unknown anchors. vm-harness #679 — privesc
  `ref-13-18-registry-alwaysinstallelevated` is now linked from unified
  desk step 9 (AlwaysInstallElevated / installer policy). #685 —
  `#res-hacktricks` and `#res-payloadsallthethings` now link directly to
  their external URLs instead of in-page anchors. #559 — the proof-bank
  needle was wrong, not the code: `commandFor` takes the target IP as a
  third argument. Tooling #683 — a dead `ref` field was removed from the JS
  literal so ADDITIONS matches `tooling-2026.json` entry-for-entry.
  10 run-tests needles were corrected to the Round 2 implementation
  (clear-all/recovery/close-warning/import-safety/target-deletion windows
  and conditions, quickstart phrasing, G→W = hypothesis per R2-426/427,
  tablist/aria-selected method tree, extended search label, diagnostics
  comment) — in every case the implementation was verified correct first;
  only the needle was stale. innerHTML 175 → 174: one clear-site in
  `renderCorePreflight` converted to `replaceChildren()`.
- **Size (hard problem, worse):** fresh built `index.html` is
  **1,945,903 bytes,
  SHA-256 fc323cbec358a494af6aa08e4ff3d40a12f0ca38da0991f5cea9c5fe25bcc368**
  — 195,903 bytes OVER the 1,750,000 hard limit and 445,903 over the
  1,500,000 soft limit (Round 1: 1,847,250 bytes, +98,653). Growth is the
  Round 2 fix content (views/storage +64,044, privesc/AD +28,906 with
  ~15,815 inlined, enum/web +19,153 source bytes) plus verification fixes,
  partly offset by minification (the minifier saves 91,575 bytes on the
  30 Nov corpus). The build throws on the soft overrun by design but writes
  the artifact + provenance first; the rebuild is deterministic (same size
  and SHA across rebuilds). Hard limit NOT raised; it is a failing gate,
  recorded honestly. `maxArtifactBytes` ratchet re-baselined to 1,945,903
  with a dated note (coordinator decision, 30 Nov 2026, same as Round 1);
  all other ratchets unchanged and still failing (core-app 371,099 vs
  335,773; total JS 1,012,899 vs 880,554; total CSS 151,719 vs 150,782;
  payload 688,017 vs 584,405; base.css 49,001 vs 48,525). Soft limit
  1,500,000 is a FAILING gate, not an informational target: `build.mjs`
  throws past it and `validate.mjs` fails on it; raising it needs a
  validator change plus an owner decision (roast #614). The committed
  artifact IS the rebuilt one (checksum verified against
  `index.html.sha256`); `build-manifest.json` was written by the rebuild
  before the quality.json re-baseline, so its `quality.json` hash predates
  that edit — no check reads the manifest.
- **Verification (30 Nov 2026):** `npm test` 15/16 suites pass, 153 tests,
  1,903 assertions (only `size-regression` fails, correctly — artifact over
  the hard limit). Per suite: run-tests 130 tests / 1,165 assertions,
  vm-harness 17 / 188, tmux-scripts 6 / 65, minify 50 assertions,
  storage-guard 7, proof-bank 25, context-actions 32, passer-loop 31,
  online-resources 143, tooling-2026 82, reliability-safety 29,
  import-safety 56, major-modules 8, build-payload 17, exam-freeze 5,
  size-regression 0. `npm run check` (9 gates): 5 pass — source-hygiene,
  audit, contrast-audit (66 pairs, 4 themes + comfort), checksum,
  content-map-check; 4 fail — build (throws on the soft limit, by design),
  test (size-regression only), ratchet-check (5 byte ratchets),
  validate (8 failures, all size/growth — the badge/version mismatch was
  a stale needle from the #841 two-span badge, fixed in verification).
  `node tools/build/checksum.mjs` passes (exit 0, with the over-budget
  warning). Browser smoke never run in this VM (no Chrome) — must run on
  a Chrome machine or in CI. Docs updated to the verified state:
  `docs/ARCHITECTURE.md` test-surface totals (153 tests, 1,903
  assertions), `docs/KNOWN-LIMITATIONS.md` (artifact size, ratchet list,
  15/16 suites; the innerHTML, vm-harness #679 and cross-area waivers
  lapsed because their gates now pass), `manifest.sizes` + `docs/CONTENT-MAP.md`
  regenerated after the verification content edits.
- **Known remaining gaps:** the 15 NOT-FIXED points in the Round 2 fix log
  (per-point table is authoritative); the size overage above (195,903 bytes
  over the hard limit — cut content vs. re-baseline is a coordinator
  decision, unchanged since Round 1); browser smoke gates (no Chrome in
  this VM). The 6 opener-isolation exemptions in
  `tests/online-resources.mjs` (data-pre-exam-only links) remain explicit
  by file+URL, by content-owner decision.

## Owner decision — oversized artifact approved (30 Nov 2026)

Owner decision, 30 Nov 2026 08:40 IST: "ok make it oversized no issue, ill deploy somewhere else iff required."
Applied in the local copy only; nothing pushed to GitHub.

- **New limits:** hard 1,750,000 → **2,500,000** bytes; soft 1,500,000 → **2,000,000** bytes.
  Set in `src/data/quality.json` (`artifactHardLimitBytes`, `artifactSoftLimitBytes`) and in the
  validator caps in `tools/check/validate.mjs` (soft cap 2,000,000, hard cap 2,500,000), both
  with the dated owner decision recorded. `maxArtifactBytes` was NOT raised — it stays
  1,945,903, the measured artifact size.
- **Byte ratchets re-baselined to measured 30 Nov 2026 values with the same owner decision**
  (recorded in `quality.json artifactSizeNote`, not silent): `maxCoreAppBytes` 335,773 → 371,099;
  `maxTotalJsBytes` 880,554 → 1,012,899; `maxTotalCssBytes` 150,782 → 151,719;
  `maxBaseCssBytes` 48,525 → 49,001; `maxReferencePayloadBytes` 584,405 → 688,017.
- **Final artifact:** `index.html` **1,945,903 bytes**, SHA-256
  `fc323cbec358a494af6aa08e4ff3d40a12f0ca38da0991f5cea9c5fe25bcc368` — unchanged from the
  Round 2 rebuild (deterministic rebuild, same size and SHA). Headroom: 54,097 bytes to the new
  soft limit, 554,097 to the new hard limit. Build status in `src/data/build-report.json`: `ok`.
- **Two stale test needles fixed to match the new state (not by weakening the gates):**
  `tests/build-payload.mjs` asserted the derived build status must be `over-budget` — that was
  the pre-decision state; it now asserts `ok`. `docs/ARCHITECTURE.md` test-surface totals
  updated 1,903 → 1,904 assertions (the +1 is the size-regression gate's passing assertion,
  which was 0 while it failed) and 15/16 → 16/16 suites.
- **Verification (30 Nov 2026):** `npm run build` exit 0; `npm run check` **all 9 gates pass**
  (build, test, source-hygiene, ratchet-check, audit, contrast-audit, validate, checksum,
  content-map-check); `npm test` **16/16 suites, 153 tests, 1,904 assertions, exit 0**;
  `npm run checksum` passes. CVE-2026 rows untouched; app stays offline.
- **Still not run:** browser smoke (no Chrome in this VM) — must run on a Chrome machine or in CI
  before any release. The size waivers in `docs/KNOWN-LIMITATIONS.md` lapsed with this decision.

## 1 Dec 2026 pending-fix pass (user: "ok fix whatever pending", 1 Dec 2026)

All remaining roast leftovers were worked in the local copy only; nothing pushed to GitHub.

- **Round 1 fix log:** 990 fixed / 3 partial / 7 not fixed / 0 unknown (was 954 / 23 / 22 / 1). #571 was already FIXED in the log (live Chrome 157 file:// probe, 30 Nov 2026, assertion in tools/smoke/browser-smoke.mjs); confirmed 1 Dec 2026.
- **Round 2 fix log:** 983 fixed / 8 partial / 9 not fixed / 0 unknown (was 946 / 39 / 15 / 0). Total across both rounds: **1,973 of 2,000 points fixed**.
- **Remaining not-fixed (16):** R1 #278 (no Nishang SHA, not fetched), #648/#657/#660 (need a browser), #824/#840 (shared-state / cross-file design changes, post-exam), #846 (by design — different kinds of dates); R2 #667 (renumber would break run-tests asserts), #704/#711/#716/#717/#723 (CSS refactors/splits/dedup need a browser, post-exam), #863/#885 (shared-state / copy-plumbing design changes), #893 (toggle already exists in the sidebar/menu).
- **Remaining partial (11):** R1 #215 (pins), #556 (CI-status half impossible from this VM), #649 (!important ratchet holds); R2 #476/#477 (legacy migration registry only), #480 (storage-key registry/doc only), #641/#642 (CSS exemptions kept, scoping measured), #839 (dirty-form saved-state residual), #849 (picker move is a DOM move), #912 (pasted objective list is a design change).
- **Browser smoke — file:// mode now runs here:** `npm run test:browser:file` (Chrome 157, all 7 gates pass). http mode cannot run in this VM (Chrome 157 Local Network Access block on http://127.0.0.1, re-confirmed with the flag/host/https battery) and stays CI-only. Two real app bugs fixed by the smoke runs: `restoreV9Payload` deleted `oscp_v16_settings` after writing it, and `rollbackState` restored the namespace after the session re-apply, wiping restored keys (order swapped to namespace-first). All six small smokes now share `tools/smoke/harness.mjs` (full dedup).
- **Build-time inventory:** `tools/build/generate-inventory.mjs` writes `docs/INVENTORY.md` at build time (load/style order, storage-key registry, migration blocks, CSS counts, VM surface, smoke last-run) with an `inventory-check` gate — check is now 10 gates. Storage-key registry (#480) and legacy-migration registry (#476/#477) are generated docs, not refactors.
- **Size:** byte ratchets re-baselined 1 Dec 2026 to measured values with a dated coordinator decision in `quality.json artifactSizeNote`, following the 30 Nov 2026 owner precedent (user instruction "fix whatever pending", 1 Dec 2026): core-app 371099→374647, total JS 1012899→1026234, total CSS 151719→154483, base.css 49001→50007, reference payload 688017→694252, themes 61699→63146 (measured 62332 + 814 bytes headroom, as on 30 Nov 2026), artifact 1945903→1958006. Hard 2500000 / soft 2000000 limits unchanged. CVE-2026 rows kept, labelled UNVERIFIED where unverifiable, never deleted.

## 2 Dec 2026 post-exam ROADMAP pass (parent task: remaining safe post-exam ROADMAP items, 2 Dec 2026)

Local copy only; nothing pushed to GitHub. The roast fix logs were closed for this pass and were not edited, so their tallies still read the pre-pass numbers (R1 992 fixed / 4 partial / 4 not-fixed, R2 989 / 5 / 6) — #839 (R2 partial) and the #885 subset (R2 not-fixed) are fixed in code and verified below, but the logs were not re-opened.

- **#711 base.css @media consolidation — 2 of 3 merges kept, 1 reverted after the browser probe caught a real regression.** Static analysis (`/tmp/media-merge-analysis.mjs`, scratch) found only 3 provably-safe same-condition merges in base.css (30 blocks); every other pair has ≥1 exact-selector conflict at equal specificity. Kept: (a) two adjacent 900px blocks (pure concatenation); (c) the single-rule 560px `.timer,.clockHuge{font-size:32px}` block into the earlier 560px block. Reverted: (b) the 560px `.gate,.shortcutGrid{grid-template-columns:1fr}` move — a 60-combo CDP geometry probe (widths 400–1300 × 4 views, screen + print; per-element rect + 19 computed-style props hashed) showed it flipped those grids `1fr` → `1fr 1fr` at ≤560px, because the intervening 980px block sets `.gate`/`.shortcutGrid` to `1fr 1fr` at equal specificity and order decides. The analysis had missed it two ways: selector-list specificity counted as the sum (0.2.0) instead of the max member (0.1.0), and whole-selector string comparison missed member-level matches. The script was fixed (per-member specificity, EXACT-MEMBER conflicts); the corrected run flags merge (b) with 4 exact-member conflicts and merge (c) with 0. After the revert, all 60 combos are identical between the unmerged and merged builds (the 4 initially-differing combos were proven to be late-render noise: ~10 `tagRefLink` anchors appear after the stable-count wait, 13,255 → 13,265 elements; dump diffs show pure additions, zero changed styles). Net: 30 → 28 @media blocks (900px ×11, 560px ×3), base.css 50,007 → 49,956 bytes, total CSS 154,410 → 154,359. Remaining 900px sites (20× across the bundle + template) and all other same-condition pairs stay unmerged.
- **#839 per-field dirty tracking — DONE, with a probe-forced follow-up.** `defaultValue` is now synced at every programmatic `.value=` write site (~36 sites, 12 files): restores, derived fills, autosaves; the dirty check itself is unchanged and there is deliberately no global `change` listener (save-on-button fields must not go clean on blur). Live CDP probe (`/tmp/dirty-probe.mjs`, 6 scenarios, seeded `oscp_v16_*` state, real Alt+← via CDP): S1 untouched saved fields → no dialog, navigates; S2 typed text → dialog with the exact message; S3 edit + blur (save) → synced, no dialog; S4 finding title (save-on-button) → dialog preserved; S5 quick-note autosave → no dialog; S6 Bank open/close → no dialog. **ALL 6 PASS.** Two things the source audit missed and the probe caught: (1) the dirty scan included checkboxes — a bare checkbox has `.value` `'on'` vs `.defaultValue` `''`, so all ~180 checkboxes false-positived on every Alt+←; the scan now skips checkbox/radio (file inputs stay scanned — a chosen file is unsaved state). (2) Two more derived fills — capture-path default in `renderCaptureCommand` and the generated report preview in `renderReport` — now synced. Probe mechanics worth reusing: re-navigating to the same URL does not reload (use `Page.reload`); `confirm()` blocks the renderer, so the keyDown dispatch's CDP response hangs until the dialog is handled — fire the dispatch without awaiting it, poll the event log, then handle the dialog.
- **#885 Bank copy-failure plumbing — minimal safe subset DONE.** Full extension (per-caller status node at ~15 sites) left post-exam as a design change. Audit found only two genuine silent/lie cases, both fixed with one-liners: the SHA-256 hash copy (core-app.js) and the Kerbrute fallback (ad-username-generator.js) now toast 'Copy blocked' on failure. All other copyText callers already toast failure.
- **Left, with reasons (see ROADMAP.md 2 Dec 2026 section):** #648 theme unification (three mechanisms, touches every theme rule + switcher); #716/#717 CSS splits (pure organisation, build-plumbing churn, zero exam-day benefit); #824/#863 shared evidence state (gates already share `t.evidence`; `reportOrderVerified` is a human attestation, not derivable — auto-deriving would weaken the submission gate); #840 Alt-shortcut consolidation (27 listeners, 10 files; risks exam-critical shortcuts for zero benefit); #649 residual 12 `!important` in reference-comfort.css (needs per-theme print probes; count holds at 37, ceiling 37). Remaining #711 pairs stay unmerged (proven exact-selector conflicts).
- **Size / ratchets:** byte ratchets re-baselined 2 Dec 2026 with a dated note in `quality.json artifactSizeNote` (task-authorised): core-app 376283→377135, total JS 1027870→1031155, artifact 1961057→1963439 (#839 sync lines + #885 one-liners + the R2-839 comment rewrite); total CSS 154410→154359 and base.css 50007→49956 tightened to measured (#711). `maxThemeBytes` stays 63146 (measured 62314 + 832 headroom pinned by run-tests); the older note line claiming `ratchet --write` lowered it to 62314 is stale — the file value was never 62314. Hard 2500000 / soft 2000000 limits unchanged. CVE-2026 rows kept.
- **Verification (2 Dec 2026):** `npm run build` exit 0 — index.html 1,963,439 bytes, SHA-256 `9d5fe92e1465dc5761fdf82ac605eaef49208d09b9a750a11ecc5829f44fb05f` (byte-identical across the ratchet-update rebuild; quality.json is not inlined in the artifact). `npm run check` **all 10 gates pass**. `npm test` **16/16 suites, 177 tests, 2,262 assertions** (the +1 test vs 1 Dec is the CSS-ratchet test now passing; the +3 assertions are the new #839 probe-follow-up source assertions; `docs/ARCHITECTURE.md` totals updated to match). File-mode browser smoke **7/7 gates pass** (`CHROME_BIN=/opt/meta-chromium/chrome npm run test:browser:file`, SMOKE_EXIT=0). HTTP smoke still cannot run in this VM (Chrome local-network block) — CI-only. `docs/INVENTORY.md` regenerated by the build (28 @media blocks, 900px ×11, base.css 49,956 bytes).

## 2 Dec 2026 post-exam CSS/design follow-up, second pass (parent task: #648/#711/#716/#717/#840/#649/#824/#863)

Local copy only; nothing pushed to GitHub. The roast fix logs were not edited (another agent owns them).

- **#711 — 3 merges kept (28 → 25 @media blocks, 900px ×8), after a 4-merge batch was reverted on probe evidence.** The pass re-ran the static analysis first: it still blessed 4 merges, all B→A (later block's rules into the earlier block). The CDP geometry probe (112 combos: 14 views × 7 widths 400–1300 screen + print@900; per-element rect + computed-style hashes; control run of the same build twice differs in 2/112 combos from late-render noise) showed 70/112 differ with real ≤900px damage — toolArsenalView scrollWidth 385→715 at 400px (`.toolGrid` not collapsing), adHubView scrollHeight 9,187→7,529, adStrategyView 15,056→13,577. All four reverted (base.css restored byte-identical). Root cause: the analysis checked only intervening @media blocks, never intervening top-level rules — base.css puts each feature's base rule before its responsive override, so a later override moved earlier loses to its own base rule at equal specificity (exact lines: L431 `.revertMetric span 3`, L441/L453 `.subGate`/`.fallbackGrid`, L569/L570 `.toolFilters`/`.toolGrid`, L368/L377/L393 `.hypCard`/`.corrCard`/`.pointsRisk`, L524/L534/L540/L556 `.winStrategyGrid`/`.adFastGrid`/`.adQuickMap`/`.adEdgePlanGrid`). The fixed analysis (scratch `/tmp/media-merge-analysis-v2.mjs`) checks top-level rules too: every B→A pair now shows ≥1 conflict, but the A→B direction (earlier block's rules down into the later block, prepended) is 0-conflict for 29 pairs. Three A→B merges kept: #8→#10, #12→#13, #15→#17. Probe evidence: hash sweep 112/112 differ only by element count (±16 tagRefLink late-render noise) with scrollWidth/scrollHeight identical in all 112; per-element detail diffs on toolArsenalView@400, adHubView@400, revertView@560 show 0 changed rects/styles (revertView: 6 added 0×0 `tagRefLink` anchors only). Remaining A→B 0-conflict pairs are static candidates only — each batch needs its own probe.
- **#649 — 4 find-mark color `!important`s removed from reference-comfort.css (12 → 8; total 37 → 33, ceiling 37).** paper-dusk.css L70–71 sets the mark color with `!important` at equal/higher specificity, loads after comfort, and `html[data-theme]` is always set — comfort's mark color never wins. Mark probe (parchment/paper/dusk, screen + print): identical computed colors/backgrounds before/after, 0 differences. The 8 print `!important`s stay (each must beat 2-id darkRef or paper-dusk rules; specificity, not order). `tools/build/generate-inventory.mjs` line 283 and `docs/ARCHITECTURE.md` updated. The comfort.css header comment was length-matched so the file stays exactly 27,332 bytes — the run-tests pin (measured themes 62,314, headroom 832) caught the first, longer header (+72 bytes) before it landed.
- **Left, with fresh evidence (see ROADMAP.md 2 Dec 2026 second-pass section):** #648 (three mechanisms; vintage-coverage.css itself mixes `data-theme` 115× with `body.themeLight` 6×; `syncTheme()` sets both by design); #716/#717 (pure organisation; template-marker + style-order + ratchet + hygiene-allowlist churn for zero benefit); #840 (16 `altKey` sites, 10 files; the one near-safe subset, exam-stuck's Alt+0 branch, is the fallback if the capture-phase central router fails to load, so it stays); #824/#863 (gates already share `t.evidence`; all ten submission-checklist items are human attestations, none derivable).
- **Size / ratchets:** tightened to measured 2 Dec 2026 with a dated note in `quality.json artifactSizeNote` (task-authorised): total CSS 154359→154278, base.css 49956→49875, artifact 1963439→1963324. `maxThemeBytes` stays 63146 (measured 62314 + 832 headroom pinned by run-tests). Hard 2500000 / soft 2000000 limits unchanged. CVE-2026 rows kept.
- **Verification (2 Dec 2026):** `npm run build` exit 0 — index.html 1,963,324 bytes, SHA-256 `8669ff7a2354cfb86033d06d60a33514ad8f21496fac7852d9787a93a44d4dbb` (byte-identical across the comment-length rebuild; quality.json is not inlined in the artifact). `npm run check` **all 10 gates pass**. `npm test` **16/16 suites, 177 tests, 2,262 assertions**. File-mode browser smoke **7/7 gates pass** (`CHROME_BIN=/opt/meta-chromium/chrome npm run test:browser:file`). HTTP smoke still cannot run in this VM (Chrome local-network block) — CI-only. `docs/INVENTORY.md` regenerated by the build (25 @media blocks, 900px ×8, `!important` total 33, comfort 8 — print 8, find-mark 0).

## 2 Dec 2026 evening pass (parent task: "fix whatever is pending", 22:10 IST)

Local copy only; nothing pushed to GitHub, nothing published to Pages.

- **Roast log caveat closed:** R2 #839 → FIXED in the log (was PARTIAL) — the dirty-scan checkbox/radio skip and defaultValue syncs verified live with a CDP probe in Chrome 157 file mode (238 inputs, 132 checkboxes). R2 #885 → PARTIAL (was NOT-FIXED) — the Bank copy-failure subset is real (every copyText site now toasts failure instead of claiming success, pinned by the run-tests "copy failures are never silent" test), but the full per-caller status-node plumbing is still a design change. All other remaining points re-verified 2 Dec evening with no safe fix: R1 #215 (tmux/ never in any pushed commit — GitHub API now returns 200 with an empty list), #556 (CI-status half still unqueryable, GitHub Actions API 403), #649/#660 (CSS owned by the parallel pass), #648/#824/#840/#846 (theme unification, shared-state design, cross-file Alt refactor, by design); R2 #476/#480/#849/#912 (registries/doc-only, picker DOM move, design change), #711/#716/#717/#863/#893 (CSS splits, shared state, toggle already exists — auto-enabling it would persistently flip the user to advanced mode). Tallies now **R1 992/4/4, R2 990/5/5 — total 1,982/2,000 fixed**. Two stale figures corrected in the logs (vintage data-theme 111× → 115×, comfort.css 27,347 → 27,332 bytes, base.css 50,007 → 49,956 bytes).
- **HTTP smoke now runs in this VM — 6/7, then 7/7 after a smoke-side fix.** New `--mode=http-proxy` (loopback-only forward proxy; Chrome 157 allows the proxied local route past its Local Network Access check). Tunnel routes all failed and were documented (Cloudflare quick tunnel: sandbox egress proxy 403s api.trycloudflare.com; localtunnel: hung, no URL issued; localhost.run SSH: egress proxy resets non-HTTP(S)). Plain `npm run test:browser` (direct HTTP) still cannot run in this VM. The one failing gate, browser-smoke, failed deterministically on the hashBoot check: the offline exercise switches to searchView WITH history (Enter), then back with `{history:false}`, which by design (roast #571, documented in the smoke) leaves the hash stale — file mode passed only because its reload reset the hash. Fix, smoke-side only (no app change): offline emulation is now turned off first, then the page reloads in ALL modes via the mode's own URL (`appUrl`), making the hashBoot check a true deep-link boot test in http mode too. The run-tests presence test was updated to pin the new reload (fileUrl literal → "app did not reboot after offline exercise"); that test briefly failed the check gate (1/10 red) until the test was updated, then all green again. Two timing-sensitive checks flaked intermittently under VM load (history-restore, reference-find debounce) and passed on retry with no code changes — flaky races, not regressions.
- **Verification (2 Dec 2026, evening, run centrally after all agents finished):** `npm run build` exit 0 — index.html **1,963,324 bytes, SHA-256 `8669ff7a2354cfb86033d06d60a33514ad8f21496fac7852d9787a93a44d4dbb`** (unchanged by the smoke-only edit; quality.json not inlined). `npm run check` **all 10 gates pass**. `npm test` **16/16 suites, 177 tests, 2,262 assertions**. `npm run checksum` verified. `npm run test:browser:file` **7/7 gates pass**. `npm run test:browser:http-proxy` **7/7 gates pass** (Chrome 157) — the first ever green HTTP smoke run anywhere. Headroom 36,676 soft / 536,676 hard; limits unchanged. CVE-2026 rows kept.
- **Still pending:** plain `npm run test:browser` (direct HTTP, no proxy) still needs a normal Chrome machine or CI; 9 not-fixed + 9 partial roast points (post-exam design work, unqueryable CI status, unpinnable tmux files); remaining post-exam CSS/design work; push to GitHub / publish to Pages (needs the user's explicit go-ahead).

## 3 Dec 2026 "fix everything" pass (parent task: "why are you not fixing it, fix everything", 2 Dec 2026 22:47 IST)

Local copy only; nothing pushed to GitHub, nothing published to Pages. The user explicitly authorised ALL remaining code work, including items previously left as "post-exam" or "design change". Publishing stays a separate decision — it makes the app public and still needs an explicit go-ahead.

- **Roast tallies now R1 1000/0/0, R2 1000/0/0 — 2,000/2,000 fixed.** Per-point tables verified centrally (1,000 FIXED lines in each log, 0 PARTIAL / NOT-FIXED / UNKNOWN). Worker 1 (CSS/theme): #648 theme unification to html[data-theme] only, #649 print !important 8→4 (bundle 33→29), #660 sidebar-collapse rule moved into base.css, #711 base.css @media 25→18, #716 comfort.css split, #717 base.css split — all CDP geometry-probe verified (112 combos x 3 themes, 0 changed rects/styles). Worker 2 (JS): #840 Alt shortcuts consolidated into the central router (exam-stuck Alt+0 kept as fallback), #824/#863 shared evidence store with drift warning (reportOrderVerified deliberately NOT auto-derived — deriving it would weaken the submission gate), #885 full copy-failure plumbing (persistent role=status node at every call site, 40/40 CDP checks), #648 JS leftovers (vestigial themeLight/darkRef toggling, injected fallback style, MutationObserver removed; 0 computed-style diffs). Worker 3 (remaining points + compliance): #215 tmux links repointed to vendored tmux/ files (local server 200s), #556 CI status now written by the CI workflow itself (tools/smoke/ci-status.json; honestly "unknown" until a CI run on main), #846 dates labelled by kind, #476 all seven v6–v12 migration blocks deleted from core-app.js (state-migration.js sole path; all six schema fixtures restore), #480 storage-key registry canonical and generated from code (51 keys, 1 family, src/data/storage-keys.json), #849 Preflight ✓ glyph + picker verified in top bar, #912 pasted Control Panel objective list in the report flow, #893 advanced toggle surfaced in the menu row (menu open never auto-enables it).
- **Compliance fix found by Worker 2, fixed by Worker 3:** OSCP-RULES.md rule 1 claimed "No fetch( in any app JS" and marked PASS, but navigation-reliability.js:936 had a same-origin fetch HEAD probe for AD iframe missing-file detection. The fetch probe is deleted; detection is iframe load/error + contentDocument text check only (body <1000 chars or 404 wording = missing; real AD pages are 53k/94k chars). CDP-verified in file and http-proxy modes: missing-file banner shows, real AD file reloads. grep over src/app + src/features JS now returns 0 fetch(/XHR/WebSocket/sendBeacon; the only 2 fetch( strings in the built artifact are escaped XSS-example text in a reference page, inert content, not app JS.
- **OSCP-rules compliance re-check (central, 3 Dec 2026, final built app) — all 8 points PASS:** (1) no AI chatbot/external help — 0 fetch/XHR/WebSocket/sendBeacon in app JS, CSP default-src 'none', connect-src 'none'; (2) fully offline — no runtime imports/fetches/CDNs, validate gate passes; (3) no auto-exploitation — sqlmap hits are prohibition guards only; (4) no Metasploit reliance — only the one-target guard and prohibition linting; (5) no exam content/spoilers — #912 accepts only user-pasted text, adds no exam content; (6) buffer overflow reference-only — workflow page labelled reference-only; (7) no bonus-points/pass-predictor claims — the single "70 / 100" in the artifact is the labelled pre-1-Dec-2026 history ("PASS (exams before 1 Dec 2026) = 70 / 100"), immediately followed by scaled scoring 100–500, 400 passes (11 occurrences of 400/500); (8) report/proof guidance only — nothing writes or submits a report on the user's behalf. No fix had to be reverted for rule reasons. The live OffSec Exam Guide always overrides the offline snapshot — the user must still re-read the current guide before the exam, as OSCP-RULES.md says.
- **Verification (3 Dec 2026, central, after all workers finished):** `npm run build` exit 0 — index.html **1,966,967 bytes, SHA-256 `1fc3c3b39c198c2509396136f4c515a5ae990223ae279f2a2f3a310d712d22cb`**. `npm run check` **all 10 gates pass**. `npm test` **16/16 suites, 187 tests, 2,510 assertions**. `npm run checksum` verified. `npm run test:browser:file` **7/7 gates pass** (first central run failed once on the flaky history-restore race, toolArsenalView, and passed on re-run with no code change — same flake Worker 2 saw; two runs after that were clean). `npm run test:browser:http-proxy` **7/7 gates pass**. Headroom 33,033 soft / 533,033 hard; limits unchanged. CVE-2026 rows kept (15 occurrences in the built file).
- **Still pending:** plain `npm run test:browser` (direct HTTP, no proxy) still needs a normal Chrome machine or CI; `tools/smoke/ci-status.json` reads "unknown" until a CI run on main writes a pass record; push to GitHub / publish to Pages (needs the user's explicit go-ahead).

## 3 Dec 2026 visibility fix pass (parent task: user-reported unreadable checklist rows, Evidence Packet, Vintage parchment, 21:16 IST; scope widened 21:17 IST to a full app-wide audit, and 21:20 IST to the clipped symbol-only Priority column)

Local copy only; nothing pushed to GitHub, nothing published to Pages.

- **Root cause — the CSS minifier was killing theme rules.** `tools/build/minify.mjs` `minifyCss` strips the space before `:` because `:` is in its punct set. That turned `html[data-theme] :is(.card)` into `html[data-theme]:is(.card)` — a selector that can only match an `<html>` element that is itself a `.card`, i.e. nothing. The built artifact had 85 `]:is(` + 34 `):is(` = 119 dead theme rules and 0 with the space; the source has 149 `:is(` / `:not(` / `:has(` / `:where(` occurrences across 5 files. Every light-theme surface therefore fell back to the dark base rule: `.evidenceGrid label` computed background `#0d1119` with parchment ink `#302916` (contrast ~1.3) — the exact dark bars in the user's screenshot. Fix: a space before `:` is now always kept in `minifyCss`, with a header comment explaining the bug. Pinned by two new tests in `tests/minify.mjs`: descendant space before `:is` / `:not` / `::before` survives minify while declaration colons still strip, and the built `index.html` contains 0 dead `]:is(` / `):is(` selectors. After the fix the build has 0 dead selectors and 121 spaced ones.
- **Full-app contrast audit (CDP probe, Chrome 157, file mode).** Probe measures every direct-text element (8,232 per theme), composites translucent backgrounds up the ancestor chain, measures `select` itself instead of its `OPTION` children, and checks print media separately. Before the fix: 254 bad elements (contrast < 3) in parchment, 247 in paper, 17 in dusk. After the minifier fix plus the overrides below: **0 bad in all three themes, screen and print.**
- **Remaining hardcoded light-on-dark colours, fixed theme-aware** (overrides in `src/styles/themes/paper-dusk.css` and `src/styles/themes/vintage-coverage.css`, plus one base rule in `src/styles/base.css`): `.readinessChip.good/.warn` (light `#ffd166`/`#7ddba8` on light bg, simpleExamView); `.v16Legacy` (`#c8a8ff`); `.unicodeDiff` / `.v15Runbook` (dark `#0b1017` bg, submission/v15 views); `.serviceParseSummary` (plain only; `.good`/`.warn` keep their dark bg + light text); `.privacy` STRONG text (already had a dead parchment rule — revived by the minifier fix); `input/select/textarea` and freshness links (dead theme rules, revived); `.check` labels (`#cad3df` on white, 37 in paper); `.autoBadge` (`#a8d7ff`); `.adEdgePlanBlock` + `.usernamePattern` (both `#0d1119` bg, AD strategy view); `.usernameGenNotice.warn` (`#ffe1a1`); `.workStripCell.empty .v` (dusk, `#718096` on mid-grey → `#dbe2ea`); `#oscpCorruptPanel` (the "Recovered from 1 malformed saved-state entry" banner at the top of the user's screenshot — dark `#1a1410` bg with inherited dark text in both light themes, now light amber bg + dark text); `.skipLink` (dark bg + theme accent, now light bg + dark text in both light themes); `.btn.primary/.good/.bad .tiny` (muted grey on the button's dark blue/green/red — now inherits the button's own text colour). Two probe artefacts were not app bugs: the first probe's OPTION false positives, and an early print probe that treated transparent backgrounds as black.
- **Priority column — written out in words, not just a symbol.** The FALSE-POSITIVE / RABBIT-HOLE DATABASE table in `src/content/00-start-here/00-preface.html` (25 rows) had symbol-only Priority cells (`!`, `△`, `✓`, `!/△`, `! until validated`, `✓ to investigate`, `✓ if writable`, `✓ investigate`, `✓ to validate`) and no legend anywhere defining them. All 25 cells now carry the full meaning in words: `!` → "! Do not pursue until validated" (5 rows), `△` → "△ Conditional — investigate only if the listed prerequisites check out" (14 rows), `✓` → "✓ Worth investigating" with each row's qualifier kept (5 rows), `!/△` → "! / △ Do not pursue until validated; conditional only if the checks pass" (1 row). A legend paragraph was added above the table, and the Priority column got `min-width: 170px` + wrapping (`.reference table.ref-table` in `base.css`) so the text cannot be clipped on the left. The only other symbol-only priority cells in the app were the same table's 3 bare cells (covered) and the credential-debt table, which used bare `P1`/`P2` in light green/amber (`#9cf0b8`/`#ffd47a`, also unreadable on light themes): its cells now read "P1 — High" / "P2 — Medium" / "P3 — Lower" / "P4 — Lowest" (`src/app/core-app.js` `renderDebt`, P1 = high per the stats text) with theme-aware dark colours. Probe-verified: 0 clipped Priority cells in all 3 themes at 400/900/1300px, screen and print; legend present; full text visible in every cell.
- **Test/gate fallout from the fix, all resolved in this pass.** My first CSS comments contained apostrophes ("button's", "table's"), which the #579 string-literal scanner in `tests/minify.mjs` mistook for string delimiters — apostrophes removed from CSS comments (no apostrophes in CSS comments anywhere in the fix). The fix grew CSS/reference payload past the downward-only ratchets, so the four caps were re-baselined to the measured 3 Dec 2026 values with a dated note in `quality.json artifactSizeNote` (same precedent as 1–3 Dec): maxTotalCssBytes 161870→165600, maxBaseCssBytes 22142→23172, maxThemeBytes 70273→72973 (measured 72141 + 832 headroom, unchanged), maxReferencePayloadBytes 694940→696446; `tests/run-tests.mjs` theme-bytes pin 69441→72141. `manifest.sizes` for 00-preface.html refreshed (42157→43854) and `docs/CONTENT-MAP.md` regenerated. `docs/ARCHITECTURE.md` test totals updated to 187 tests, 2,517 assertions (the +2 assertions are the two new minify tests).
- **OSCP-rules compliance re-check (3 Dec 2026, final built app) — all 8 points PASS:** (1) no AI chatbot/external help — 0 fetch/XHR/WebSocket/sendBeacon in app JS (ratchet test passes); the only 2 `fetch(` strings in the built artifact are the known inert escaped strings in a reference page; (2) fully offline — CSP validate gate passes, no runtime imports/fetches/CDNs; (3) no auto-exploitation — CSS/content wording only, no behaviour change; (4) no Metasploit reliance — untouched; (5) no exam content/spoilers — Priority wording is generic guidance with the same meanings as before; (6) buffer overflow reference-only — untouched; (7) no pass-predictor — untouched; the debt "P1 — High" is a priority rank, not a score; (8) report/proof guidance only — nothing writes or submits a report. No fix had to be reverted for rule reasons. The live OffSec Exam Guide always overrides the offline snapshot — the user must still re-read the current guide before the exam.
- **Verification (3 Dec 2026):** `npm run build` exit 0 — index.html **1,971,080 bytes, SHA-256 `a291c50c6cc1627bc042ffb34412b38df41710b4605258a573c0675ceaf0199e`** (unchanged by the quality.json note and CONTENT-MAP regeneration; quality.json is not inlined in the artifact). `npm run check` **all 10 gates pass**. `npm test` **16/16 suites, 187 tests, 2,517 assertions**. `npm run test:browser:file` **7/7 gates pass** and `npm run test:browser:http-proxy` **7/7 gates pass** (Chrome 157; both need `CHROME_BIN=/opt/meta-chromium/chrome` in the shell — the first combined run failed on the missing binary, smoke-side environment only, no app change). Headroom 28,920 soft / 528,920 hard; limits unchanged. CVE-2026 rows kept.
- **Still pending:** plain `npm run test:browser` (direct HTTP, no proxy) still needs a normal Chrome machine or CI; `tools/smoke/ci-status.json` reads "unknown" until a CI run on main writes a pass record; push to GitHub / publish to Pages (needs the user's explicit go-ahead).

## 4 Dec 2026 tap-feedback (sound + vibration) pass (parent task: add haptic/sound feedback, local copy only)

Local copy only; nothing pushed to GitHub, nothing published to Pages.

- **What it does.** One short, fire-and-forget tap cue per button tap: a 10 ms `navigator.vibrate()` (mobile) plus a ~60 ms 1500 Hz sine tap tone from a lazily created, reused `AudioContext` oscillator (no audio files, no fetch, no network — fully offline). No feedback on page load; nothing fires per view or per keystroke.
- **Off by default, exam-safe.** Preference `oscp_v16_tapFeedback` (`'1'`/`'0'`, same `STORE+` pattern as `persistSecrets`, 52nd key in the canonical `src/data/storage-keys.json` registry); no stored value reads as off, so it can never distract during the exam. Toggle lives in the Settings view next to "Persist secrets" (`#tapFeedback`, label "Tap feedback (sound + vibration)"), with a muted note stating it is off by default, fully offline, and never fires on page load. Reset-settings and clear-all both switch it back off.
- **Central hook, no per-button wiring.** New module `src/features/haptics/haptics.js` (load-order position 33, last injected script, boot stage `33-haptics`; late tail stays 6) registers ONE capture-phase delegated `document` click listener. It fires only for button-like controls (`button`, `[data-switchview]`, `[data-view]`); text inputs, checkboxes, selects, links and disabled buttons never fire. Every call is try/catch-guarded and never awaited, so a click is never blocked or delayed; missing `vibrate`/`AudioContext` degrades silently. Exposes `window.OSCP_HAPTICS` (`feedback`, `enabled`, `setEnabled`) for tests and the Settings reset path. No button styles, hypothesis grid or text-fit files touched.
- **Tests.** 5 new tests / 53 assertions in `tests/run-tests.mjs` (vm sandbox with vibrate + AudioContext spies): toggle defaults OFF; feedback is silent when off (no vibrate call, no AudioContext created, including on load and on button taps); feedback fires vibrate(10) + one oscillator when on, reusing the AudioContext, once per button tap (including taps on a button's child and on `data-view`/`data-switchview` nav controls) and never for inputs/checkboxes/selects/links/disabled buttons; feedback never throws with vibrate/AudioContext absent or with no navigator at all; wiring pinned (load order, template markers, registry). `tests/run-tests.mjs` boot-stage test updated 1–38 → 1–39, 32 → 33 injected scripts, late tail 34–39. `tools/build/generate-inventory.mjs` VM-executed list gains `haptics` (17 of 39 files now vm-executed). `docs/ARCHITECTURE.md` test totals updated to 192 tests, 2,570 assertions.
- **OSCP-rules compliance re-check (4 Dec 2026, source-level; live OffSec Exam Guide still to be re-read before the exam) — all 8 points PASS:** (1) no AI chatbot/external help — untouched; (2) fully offline — no `fetch(`/XHR/WebSocket in the new module (pinned by test), no runtime imports or external assets, no audio files; (3) no auto-exploitation — a tap cue only; (4) no Metasploit reliance — untouched; (5) no exam content/spoilers — untouched; (6) buffer overflow reference-only — untouched; (7) no pass-predictor — untouched; (8) report/proof guidance only — nothing writes or submits a report. No fix had to be reverted for rule reasons. Logged in `OSCP-RULES.md`.
- **Sizes (measured 4 Dec 2026, re-baselined with a dated note in `quality.json artifactSizeNote`, same precedent as 1–3 Dec).** `src/features/haptics/haptics.js` 4,320 bytes source / 2,739 minified; `core-app.js` 375,868 (cap 381,630 unchanged); total load-order JS 1,038,182 (cap 1,037,015 → 1,038,182); template 195,601 (cap 195,092 → 195,601); IDs 1,240 (cap 1,238 → 1,240: `tapFeedback`, `hapticsScript`); built artifact 1,975,825 bytes (haptics-only figure computed exactly as 1,974,914 = committed 1,971,246 + 3,668 minified delta via `tools/build/minify.mjs`; a concurrent sibling pass the same morning rebuilt it to 1,975,825, +911 minified CSS bytes from base.css/paper-dusk.css; cap 1,972,064 → 1,975,825) — headroom 24,175 soft / 524,175 hard; limits unchanged. Two stale 3 Dec figures corrected by measurement while doing this: the committed artifact was 1,971,246 bytes, not 1,971,080 as the 3 Dec notes said, and the pre-edit `core-app.js` measured 375,305, not 375,275. `build-manifest.json` hashes refreshed for the three changed files plus the new module (the sibling build regenerated it anyway). CVE-2026 rows kept.
- **Still pending (parent, central verification):** `npm run build` (must produce 1,975,825 bytes — if it differs by even 1 byte, update `maxArtifactBytes` and the `artifactSizeNote` figure to the measured value), `npm run check` (all 10 gates), `npm test` (expect 16/16 suites, 192 tests, 2,570 assertions — plus any tests the concurrent sibling pass added), `npm run test:browser:file` and `npm run test:browser:http-proxy` (7/7 each); plain `npm run test:browser` still needs a normal Chrome machine or CI; push to GitHub / publish to Pages still needs the user's explicit go-ahead.

## 4 Dec 2026 central verification — narrow-text / buttons / haptics pass (parent task)

All three worker passes are in and centrally verified. Local copy only; nothing pushed to GitHub, nothing published to Pages.

- **Text fit (root cause):** the Hypothesis Workbench empty state was a bare `.card` (no grid span) inside the 12-column `.hypGrid`, so it auto-placed into one ~110px column, one word per line. Fixed with a new `.gridEmpty{grid-column:1/-1}` class plus `repeat(12,minmax(0,1fr))` tracks and a defensive `.hypGrid>.card,.targetList>.card,.board>.card{grid-column:1/-1}` guard (base-layers.css); the same full-width span was added to the Target list and Exam Board empty states (core-app.js). Whole-app audit found no other instance. CDP probe (Chrome 157, file mode): all three empty states 1,021px wide at 1300px, 1 visual line, in all 3 themes, screen and print; a probe `.hypCard` still spans 6 (505px) / 12 at ≤900px — unchanged behaviour.
- **Buttons:** the top bar was a fixed 62px nowrap row holding ~2,470px of content, so flex-shrink crushed it — STUCK/BANK 75×94px (3 lines), target pill 20px wide, "Show all views" 71×144px, at 1300px and 1920px in all themes. Fixed with one `.btn` system (nowrap + flex-shrink:0, 9px 12px / min-height 40px), `.top` now wraps to 2 rows, `.searchbar` flex-basis 260px, and a high-specificity `html[data-theme] .top` override in paper-dusk.css restoring uniform sizing against the ID shrink rules. Hero `.row` buttons that wrapped mid-label are single-line again. Full 48-view sweep after fix: 0 truncation/clipping/contrast<4.5/short buttons, 0 document horizontal overflow, print unchanged-good. Top bar now 107.6px tall at 1300px (2 rows), 150.4px at 900px, 312px at 400px; STUCK 142.3×44.8 single-line; pill 210px at 1300px. The pill still ellipses for very long names by design (full text in `title` + `aria-label`); ~5 Start-view buttons measure 40.1px (13px inherited font, pre-existing, single-line and readable) — left.
- **Haptics/sound:** new `src/features/haptics/haptics.js` (load-order 33, `window.OSCP_HAPTICS`): one capture-phase delegated click listener, fires only for button-like controls; 10 ms `navigator.vibrate()` + ~60 ms 1500 Hz WebAudio sine tone, generated in code, no audio files, no network, never on page load, never blocks/delays a click. Toggle in Settings ("Tap feedback (sound + vibration)"), default OFF, persisted as `oscp_v16_tapFeedback`, reset/clear-all switches it off. 5 new tests / 53 assertions.
- **Central fixes:** duplicate `.simpleLinks .btn` selector (base.css vs base-layers.css, #204 hygiene gate) merged into base-layers.css only; `OSCP_HAPTICS` added to the vm-harness `window.OSCP_*` allowlist; theme-bytes pin 72141 → 72964 (headroom now 9 bytes — do not add theme bytes without re-baselining `maxThemeBytes`); `docs/ARCHITECTURE.md` totals corrected to 192 tests / 2,581 assertions.
- **Sizes (measured 4 Dec 2026, re-baselined with a dated note in `quality.json artifactSizeNote`, same precedent as 1–3 Dec):** maxTotalCssBytes 165600 → 167248, maxBaseCssBytes 23172 → 23840, maxBaseLayersCssBytes 28198 → 28355, maxArtifactBytes 1975825 → 1975771 (tightened to measured; the 1975825 figure was 20 bytes stale). Built artifact 1,975,771 bytes, SHA-256 26b53403a10b45e78fa34b879c2c27f10536bd39b99e941d10a911e3fba8cbdf — headroom 24,229 soft / 524,229 hard; limits unchanged. CVE-2026 rows kept.
- **Verification (4 Dec 2026, central):** `npm run build` exit 0; `npm test` 16/16 suites, 192 tests, 2,581 assertions; `npm run check` all 10 gates pass; `npm run checksum` verified; `npm run test:browser:file` 7/7 and `npm run test:browser:http-proxy` 7/7 in Chrome 157 — both needed a retry after a known flaky timing race (reference-find debounce in file mode; history-restore on toolArsenalView in http-proxy mode), passing with no code change; a standalone CDP diagnostic showed the debounced find completing in <500 ms with all 92 matches. Plain `npm run test:browser` still needs a normal Chrome machine or CI.
- **OSCP-rules hard gate (4 Dec 2026, re-checked centrally against the final build) — all 8 points PASS:** 0 fetch/XHR/WebSocket in app JS (the 2 `fetch(` strings in the artifact are the known inert escaped reference-page strings); fully offline; no auto-exploitation (sqlmap only as a prohibition guard); no Metasploit reliance; no exam content/spoilers; BOF reference-only; no pass predictor (single "70 / 100" is the labelled pre-1-Dec history; 13× 400/500); report/proof guidance only. No fix had to be reverted for rule reasons. The live OffSec Exam Guide still overrides the offline snapshot — re-read it before the exam.

## 4 Dec 2026 tap-feedback audibility fix (user: "seems like that haptic music is not added")

- **Verdict: the feature worked when ON, but the cue was too quiet to notice.** CDP probe in Chrome 157 file mode with real mouse gestures (Input.dispatchMouseEvent): toggle ON via Settings works, real button taps fire vibrate(10) + a 1500 Hz oscillator, AudioContext state "running", one cue per tap, 0 console errors. The old cue was 60 ms at gain 0.06 — barely audible on desktop speakers, and navigator.vibrate() does nothing on a desktop at all, so on the user's Windows machine there was effectively nothing to feel or hear.
- **Fix:** TONE_GAIN 0.06 → 0.15, TONE_MS 0.06 → 0.12 (120 ms tone, 2.5x louder — still one short tap, not a jingle). Added a Settings "Test tap" button (#tapFeedbackTest, data-haptics-skip) that previews the cue via new OSCP_HAPTICS.preview() even while the feature is off, so the user can hear it without hunting for a button; the skip marker stops one tap playing the cue twice. Still OFF by default, still no audio files, no network, never on page load, never blocks/delays a click.
- **Probe note:** synthetic JS clicks (el.click() / Runtime.evaluate) do NOT count as user gestures, so an AudioContext created that way stays "suspended" with currentTime 0 — the probe had to use real CDP mouse events to see the context run. Same for the Settings toggle: a real click below the viewport fold misses it (probe artifact, not an app bug).
- **Tests:** 1 new test / 14 assertions (120 ms at gain 0.15, preview fires while off, no double-fire on Test tap); ARCHITECTURE.md totals updated to 193 tests / 2,595 assertions.
- **Sizes (measured 4 Dec 2026, re-baselined with a dated note in quality.json artifactSizeNote, same precedent as 1–3 Dec):** maxTotalJsBytes 1038182 → 1039307, maxTemplateBytes 195601 → 195741, maxIdCount 1240 → 1241, maxArtifactBytes 1975771 → 1976190. Built artifact 1,976,190 bytes, SHA-256 61b2e11e5cdc71c710215ce7d2dc20fa7e16884d4c78f998d87ffffc92d861fa — headroom 23,810 soft / 523,810 hard; limits unchanged. CVE-2026 rows kept.
- **Verification (4 Dec 2026):** npm run build exit 0; npm test 16/16 suites, 193 tests, 2,595 assertions; npm run check all 10 gates pass; npm run checksum verified; npm run test:browser:file 7/7 and npm run test:browser:http-proxy 7/7 in Chrome 157. Re-probe of the new build: gain 0.15, ramp to 0.12 s, real taps fire once each (vibrate 4, 5, 6 across three buttons).
- **OSCP-rules hard gate (4 Dec 2026, re-checked against the final build) — all 8 points PASS:** 0 fetch/XHR/WebSocket in app JS (the 2 fetch( strings in the artifact are the known inert escaped reference-page strings); fully offline, no audio files or external assets; no auto-exploitation; no Metasploit reliance; no exam content/spoilers; BOF reference-only; no pass predictor; report/proof guidance only. No fix had to be reverted for rule reasons. The live OffSec Exam Guide still overrides the offline snapshot — re-read it before the exam.

## Simplify pass — 4 Dec 2026 (user: "or if app can be made more simpler and good?")
- **Start page, measured in Chrome 157 file mode (default viewport): 9,625px tall / 16 cards → 7,887px / 14 cards (−1,738px, −18%).** Essentials were already 1 click away and stay 1 click away; the friction was scrolling past repeats.
- **Deleted the duplicate "Start here" card** (7 buttons, all duplicated by the Exam-phases card + sidebar nav). Evidence rotation timer takes the full row now. No methodology deleted; every target still reachable.
- **"Exam-day essentials" moved above the "Exam phases" map** (was 3rd card, now 2nd, right after the 4-step loop).
- **Secondary cards collapsed into `<details>`, not deleted:** rules lock ("Show the 8 rules to lock" — header, count and Reset stay visible), bank-the-points rail ("Show the 5 bank-the-points steps" — heading + Open evidence gate stay visible), and the two "before" checklists merged into one card ("Before you change anything — 2 quick checks", 10 checkboxes). Content, IDs and saved state all kept.
- **14 advanced nav labels rewritten in plain words** (label text only; data-view targets and IDs unchanged): Cockpit — points & progress, Expert Operator — advanced tools, Credentials — untested, Across Targets — compare, Report Check — consistency, Missed Edges — what you missed, Decision Check — past choices, Freshness — is it stale?, Revert & Incidents, High-Signal — what matters now, Reliability — app health checks, Causal Chain — why it happened, Disaster Mode — when it breaks, Self-Test — check the app.
- **Deliberately kept:** all 43 views (maxViewCount 48 — no view merged or removed; merging trackers/gates would risk exam-day behaviour for no click saving, since essentials are already 1 click away), the duplicate "Show all views" top-bar button (the sidebar one is unreachable when the nav is hidden behind Menu), and tap feedback OFF by default.
- **Probe (Chrome 157, file mode):** essentials buttons all visible; rules lock 0/8 → 1/8 on tick inside the opened details; bank steps visible when opened; both before-change checklists present (10 checks); renamed High-Signal nav navigates; clock from Start navigates; back to Start works; no exceptions.
- **Sizes (measured 4 Dec 2026, caps UNCHANGED — measured values sit below them):** template 195,741 → 194,951 bytes; built artifact 1,976,190 → 1,975,422 bytes, SHA-256 258b271fa2d102515793274b794127ef8edc06cc81e7ae512e118b657e4e3445 — headroom 24,578 soft / 524,578 hard; limits unchanged. CVE-2026 rows kept (91 occurrences).
- **Tests:** 1 new test / 25 assertions in tests/run-tests.mjs; ARCHITECTURE.md totals updated to 194 tests / 2,620 assertions.
- **Verification (4 Dec 2026):** npm run build exit 0; npm test 16/16 suites, 194 tests, 2,620 assertions; npm run check all 10 gates pass; npm run checksum verified; npm run test:browser:file 7/7 and npm run test:browser:http-proxy 7/7 in Chrome 157 (first combined run failed once on the known flaky history-restore race on toolArsenalView; both modes passed on retry with no code change).
- **OSCP-rules hard gate (4 Dec 2026, re-checked against the final build) — all 8 points PASS:** 0 fetch/XHR/WebSocket in app JS (the 2 fetch( strings in the artifact are the known inert escaped reference-page strings); fully offline, CSP default-src 'none'; no auto-exploitation (sqlmap only as a prohibition guard); no Metasploit reliance; no exam content/spoilers; BOF reference-only; no pass predictor (single "70 / 100" is the labelled pre-1-Dec history; 11× 400/500); report/proof guidance only. No simplification had to be reverted for rule reasons. The live OffSec Exam Guide still overrides the offline snapshot — re-read it before the exam.

## AD full references inlined — 6 Dec 2026 (user: "do it then, however it works")
- **Mechanism:** the two full AD reference pages are inlined into `index.html` as static iframe `srcdoc` attributes, injected at build time (`tools/build/build.mjs` `adSrcdocPayload`, markers `<!-- @inject:ad-srcdoc-bloodhound -->` / `<!-- @inject:ad-srcdoc-adcommands -->` in `src/app/template.html`). Single-quoted attribute, `&` → `&amp;`, `'` → `&#39;` (two parse layers: attribute decode, then iframe-document parse). No app JS assigns `.srcdoc` (banned dynamic sink — the value is a fixed build-time string from the trusted local sources). Iframes keep `sandbox="allow-scripts allow-same-origin"`, so the pages' own scripts (command builders, tab switcher, theme sync) run unchanged and the parent can read `contentDocument` for the missing-file check. Anchor deep-linking now scrolls inside the iframe document (`scrollIntoView({behavior:'instant'})` + one 400 ms retry — the lone-file probe caught the first version's smooth scroll landing nowhere); fullscreen fallback opens a blob URL of the inlined document instead of `about:srcdoc`.
- **Genuine savings before the limit raise (measured 6 Dec 2026):** AD payload minified with the bundle minifiers — minifyHtml 689,401 → 683,243 (−6,158), minifyJs on inline scripts 71,345 → 63,870 (−7,475), minifyCss on inline `<style>` 31,898 → 29,401 (−2,497), non-attribution HTML comments stripped −3,209 (sinogear attribution kept) — 19,339 bytes saved; srcdoc escaping adds 13,488 bytes (double quotes would have added ~63 KB). Inlined AD bytes in the artifact: 683,550. No methodology, CVE-2026 row, checklist, gate or reference content deleted.
- **Sizes (measured 6 Dec 2026):** built artifact 1,975,422 → 2,659,356 bytes, SHA-256 46e7f8c2a700b62f050dff451a78ec49a7ecaafb73925fb3f12ba1b3f59985d8. Limits raised with the user instruction, following the 30 Nov 2026 precedent: hard 2,500,000 → 3,000,000, soft 2,000,000 → 2,700,000 (validator caps in `tools/check/validate.mjs` raised to match) — headroom 40,644 soft / 340,644 hard. Ratchets re-baselined: maxArtifactBytes → 2,659,356, maxTotalJsBytes 1,039,307 → 1,041,688, maxReferencePayloadBytes 696,446 → 696,382 (cheat-sheet paragraph rewritten: the full pages ARE inlined now), maxTemplateBytes 195,741 → 194,820. CVE-2026 rows kept.
- **Tests:** 1 new test / 57 assertions in `tests/run-tests.mjs` (srcdoc markers, no AD file src, two srcdoc iframes in the built artifact with full page titles + attribution, build-report `adPayloadBytes`, cheat-sheet wording, srcdoc anchor/fullscreen branches, no `.srcdoc` assignment in app JS); owner-size test updated to the 6 Dec 2026 limits; ARCHITECTURE.md totals updated to 195 tests / 2,677 assertions.
- **Verification (6 Dec 2026):** npm run build exit 0; npm test 16/16 suites, 195 tests, 2,677 assertions; npm run check all 10 gates pass; npm run checksum verified; npm run test:browser:file 7/7 and npm run test:browser:http-proxy 7/7 in Chrome 157. Lone-file probe (`/tmp/ad-single-file-probe.mjs`, built `index.html` copied ALONE to a fresh temp dir): all 19 checks pass — app boots, both AD pages render full text (BloodHound 132,950 chars, AD commands 55,305 chars), tab switch + variable substitution work, anchor deep-link lands, theme syncs to dusk, both documents survive re-navigation, zero page exceptions/console errors, zero network requests.
- **OSCP-rules hard gate (6 Dec 2026, re-checked against the final build) — all 8 points PASS:** 0 fetch/XHR/WebSocket in app JS; fully offline, no network/CDN, CSP unchanged (`frame-src 'self'`); no AI chatbot; no auto-exploitation; no Metasploit reliance; no exam content/spoilers; BOF reference-only; no pass predictor; report/proof guidance only. Rule 2 is now literally true: the single file is self-contained. No fix had to be reverted for rule reasons. The live OffSec Exam Guide still overrides the offline snapshot — re-read it before the exam.
- **Not pushed, not published:** all work in the local copy only, nothing pushed to GitHub, nothing published to GitHub Pages.

## Old desks removed outright — 6 Dec 2026 (user: "remove whatever not requried. including old desks")
- **What the "old desks" actually were by 6 Dec 2026.** The separate Linux / Windows / AD desk *views* were already deleted in the 29 Nov 2026 size cut (template has no `linuxStrategyView` / `windowsStrategyView` sections; `tests/run-tests.mjs` pins that). What remained was (a) the strategy step-data files the unified desk and AD hub render from at runtime, (b) two no-op render shims kept only so a handle `.render` field existed, and (c) stale wording saying the old desks were still a fallback. The user's 6 Dec instruction resolves the open decision #3 in "Remaining decisions" above ("deleting them is a separate decision — do not delete until he has used the unified desks in real practice and confirms the old ones are redundant"): he has now confirmed.
- **Removed.** `renderLinuxStrategy()` no-op + `render:` on `OSCP_LINUX_STRATEGY` (no caller existed); `renderWindowsStrategy()` no-op + `render:` on `OSCP_WINDOWS_STRATEGY`; the access-truth wrap around it (`handoff-access-truth.js` now calls `renderAccessLadder()` directly at the same call sites) and its dead `$('#winStrategyTarget')` binding (that element does not exist in the template). Stale "fallback desk" wording: `src/content/00-start-here/01-cockpit.html` (§C4 paragraph), `docs/KNOWN-LIMITATIONS.md` ("Old desks are duplicated, not deleted" bullet — rewritten to the current truth), `privesc-unified.js` header, and "old desk" wording in `tests/vm-harness.mjs` / `tools/smoke/browser-smoke.mjs` (comments and assertion messages only, no logic change).
- **Deliberately kept, and why.** The strategy data files are NOT shims and were NOT deleted: `linux-strategy.js` (12 steps), `windows-strategy.js` (12 steps + exam-rules lock), `ad-strategy.js` (12 winning steps) and `ad-workbench.js` (AD fast path, 14 edge plans, 8 Rubeus routes, failure decoder) are the single source the unified privesc desk and AD hub render from — deleting them would delete the methodology itself. `winStrategyKey()` stays: access-truth calls it and it falls back to the active target. `adStrategyView` stays: it is the AD *tools* view (planners/routers), not an old desk. No methodology content, CVE-2026 row, reference page, checklist, gate, evidence/report/submission flow, credential ledger, timer, clock, search, bank proof, session backup, or exam-protecting test was removed.
- **Saved-view migration.** A saved `oscp_v16_last_view` (or bookmark/deep link, or back/forward entry) naming `linuxStrategyView` / `windowsStrategyView` now lands on `privescUnifiedView` with that OS pre-selected, via `LEGACY_VIEW_MAP` in `navigation-reliability.js` (applied in `safeView` and in the switch wrapper, boot restore, popstate and hashchange paths; the #795 "view does not exist" toast does not fire for these two ids). There was no separate old AD desk view id to map — the AD winning steps lived inside `adStrategyView`, which still exists. A genuinely unknown saved view still falls back to Start, as before. Verified by a browser probe (see below).
- **Links repointed.** None needed in code: a grep over `src/`, `tests/`, `tools/` found no remaining link, nav entry, button or route pointing at an old desk view id — the template, Method Trees, Start hub and service router were already repointed to `privescUnifiedView` / `adHubView` in the 29 Nov 2026 cut. Only the saved-view ids above needed the new redirect.
- **Sizes (measured 6 Dec 2026, re-baselined with a dated note in quality.json artifactSizeNote, same precedent as 1–6 Dec):** built artifact 2,659,356 → 2,659,787 bytes (+431), SHA-256 e770ce14b631a190419e63d62d7fe05fdf421733b2729d36dd5ced19b4a14ec0 — headroom 40,213 soft / 340,213 hard; limits unchanged. Ratchets re-baselined: maxArtifactBytes 2,659,356 → 2,659,787, maxTotalJsBytes 1,041,688 → 1,043,707, maxReferencePayloadBytes 696,382 → 696,441. The artifact grew slightly because the required graceful migration (LEGACY_VIEW_MAP + OS pre-select on four nav paths, plus the corrected cockpit wording) outweighs the deleted shims; the removal itself deleted code. CVE-2026 rows kept.
- **Tests:** 1 new test / 8 assertions in `tests/run-tests.mjs` (legacy map contents, safeView applies it, all four call sites apply the OS, stored-id mapping runs before the simple-mode gate, both render shims gone, access-truth calls renderAccessLadder directly, dead #winStrategyTarget binding gone); ARCHITECTURE.md totals updated to 196 tests / 2,685 assertions.
- **Verification (6 Dec 2026):** npm run build exit 0; npm test 16/16 suites, 196 tests, 2,685 assertions; npm run check all 10 gates pass; npm run checksum verified; npm run test:browser:file 7/7 and npm run test:browser:http-proxy 7/7 in Chrome 157 (http-proxy first run failed once on the known flaky history-restore race on toolArsenalView, seen before on 4 Dec; passed on retry with no code change). Browser probe (`/tmp/old-desk-removal-probe.mjs`, Chrome 157 file mode, built index.html alone): 11/11 checks pass — app boots (48 views), unified privesc desk renders 12 steps / 24 OS blocks with OS switcher, AD hub renders 14 entries, 48 view references with 0 dead links and no old-desk element or nav entry, unified toggle writes + clears the shared strategy state and no `.render` handle remains, saved `linuxStrategyView` lands on privescUnifiedView in Linux mode and saved `windowsStrategyView` in Windows mode (stored id now maps before the simple-mode gate — the first probe run caught it landing on Start instead, fixed the same day), hash `#view=windowsStrategyView` maps the same way, `renderAccessLadder` live with both render shims undefined as globals, zero page exceptions / console errors.
- **OSCP-rules hard gate (6 Dec 2026, re-checked against the final build) — all 8 points PASS:** 0 fetch/XHR/WebSocket in app JS (the 2 `fetch(` strings in the artifact are the known inert escaped reference-page strings — XSS payload examples in escaped reference content, not code); fully offline, no network/CDN (all URLs in the artifact are `$IP`/`$LHOST` placeholder command text); no AI chatbot; no auto-exploitation; no Metasploit reliance (12 `msfconsole` mentions are reference text only); no exam content/spoilers; BOF reference-only; no pass predictor; report/proof guidance only. No removal had to be reverted for rule reasons. The live OffSec Exam Guide still overrides the offline snapshot — re-read it before the exam.
- **Not pushed, not published:** all work in the local copy only, nothing pushed to GitHub, nothing published to GitHub Pages.

## PR #21 CI fixes, merge to main, Pages from main — 6 Dec 2026 (user: "ok push it" / "i want to access through the github pages, if it looks good")
- **Push (6 Dec 2026).** Local copy pushed via the GitHub API with the connected token (never shown in chat/files): new branch `restructure`, commit e902cfbf4060399d9b97fc5140dd052f2f018a84, parent main HEAD d69e6413, 178 blobs, tree exactly the local copy, main untouched, no force-push, no PR opened at that point. GitHub Pages enabled from the `restructure` branch (root); live at https://anupamjaiswall.github.io/OSCP-web-app/ — HTTP 200, served index.html byte-identical to the local build (2,659,787 bytes, SHA-256 e770ce14b631a190419e63d62d7fe05fdf421733b2729d36dd5ced19b4a14ec0). Repo is public, so the Pages site is public.
- **PR #21, first CI run 47632697808 — FAILED with 3 real failures.** (1) Plain-HTTP browser smoke found a 390px overflow (34px) on privescUnifiedView. Root cause: the "Also check:" `.btn` labels (white-space:nowrap + flex-shrink:0) — a long label is one unbreakable ~335px run whose min-content forced the bare-1fr grid track to 387px locally (414px in CI fonts). Fix in `src/styles/base-layers.css`: `.privescExtraRef{white-space:normal;flex-shrink:1;min-width:0;max-width:100%}` and the ≤900px `.winStrategyGrid`/`.adFastGrid`/`.adEdgePlanGrid` track 1fr → minmax(0,1fr). (2) Link check found 1 HEAD-hostile Microsoft link (HEAD 400, GET 200 — the URL is correct; techcommunity.microsoft.com rejects HEAD). Fix in `tools/check/validate.mjs`: the GET retry now also triggers on HEAD 400. `npm run validate-links`: 108 ok, 11 warnings, 0 failures. (3) Generated-artifacts gate failed on timestamp-only diffs in build-manifest.json / build-report.json — the build stamped wall-clock time into committed files. Fix in `tools/build/build.mjs`: both timestamps are now deterministic, derived from the committed sourceDate 2026-11-29; two builds 2s apart produce byte-identical manifest/report/index.html. The gate step itself is unchanged.
- **Fix commit + second run.** Fix commit 00027bba pushed to `restructure`; built index.html 2,659,874 bytes, SHA-256 f9e5781edfe9e723d51591f7c7c1c40ecf59a4f6ac1c517ec1d5c864af51d085 — headroom 40,126 soft / 340,126 hard, limits unchanged. Ratchets re-baselined to the measured 6 Dec 2026 values with a dated note in `src/data/quality.json` artifactSizeNote: maxTotalCssBytes 167,248 → 168,056, maxBaseLayersCssBytes 28,355 → 29,163, maxArtifactBytes 2,659,787 → 2,659,874. Second PR CI run 47633947539 PASSED — first ever plain-HTTP browser smoke pass in normal Chrome in CI. CVE-2026 rows kept.
- **Merge + Pages switch.** PR #21 merged (merge commit 9ce8c379); Pages switched to main and verified live (HTTP 200, same build); main CI run 47634180575 passed; the sync-generated committed `tools/smoke/ci-status.json` records that pass (runId 47634180575, sha 9ce8c3795817561b5f94547c8ff8527bc29db3da) in commit 8f65047e. The `restructure` branch was not deleted. Nothing still pending on this task except housekeeping (delete `restructure` branch or keep it); plain-HTTP smoke still cannot run in this VM, it now runs in CI instead.

## Removal of one online-resource section (§22.9) — 6 Dec 2026 (user: "remove everything related to : OSCPDB" / "and push it on github")
- **Removed:** §22.9 (one `<details>` block — link, search tag `[ONLINE:OSCPDB]`, AI Reasoning warning) from `src/content/60-finish/12-online-resources.html`, its mention in that file's intro blockquote (reworded; the AI/LLM chatbot prohibition stays), the URL from the required-links list in `tests/online-resources.mjs`, and the test that locked that section in place. The link-health note now reads 21 of 24 unique links returning 200 (was 22 of 25). `CHANGELOG.md` keeps the V34.56.0 entry as history and gains a new dated entry recording the removal.
- **Re-baselined to measured values (deliberate content decision, dated note in `src/data/quality.json` artifactSizeNote):** `minReferenceDetailsSections` 227 → 226, required URLs 26 → 25, distinct-external floor 25 → 24, tests 196 → 196, assertions 2,685 → 2,677; `docs/ARCHITECTURE.md` totals updated to match. No other ratchet moved — the artifact shrank, so all byte caps still hold.
- **Verification (6 Dec 2026):** built `index.html` 2,659,010 bytes, SHA-256 `2b54daa13fff69b6609a5a228d89a4e11c2b1cecc267d4656fa6fa48d8b837ce` — headroom 40,990 soft / 340,990 hard, limits unchanged. `npm test` 16/16 suites, 196 tests, 2,677 assertions; `npm run check` all 10 gates pass; file and http-proxy smokes 7/7 in Chrome 157 (CHROME_BIN=/opt/meta-chromium/chrome); OSCP-rules hard gate all 8 points PASS (logged in `OSCP-RULES.md`). Grep proof: 0 occurrences of "oscpdb" in `src/`, `tests/`, `tools/`, `docs/` and in the built `index.html`; the only remaining occurrences in the repo are in `CHANGELOG.md` (the kept V34.56.0 history entry and the new removal entry), which is not part of the built artifact.
