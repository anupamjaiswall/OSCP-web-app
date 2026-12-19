# OSCP rules compliance check — build V34.80.1, checked 29 Nov 2026 (restructured copy)

Checked against the current OffSec OSCP+ Exam Guide / FAQ as snapshot in the
app (rules snapshot verified 24 Sep 2026; the app itself says the live official pages always
override it) and OffSec's scaled-scoring announcement of 21 Oct 2026.
**Re-verify against the live OffSec Exam Guide before the exam** — this
re-verification instruction was issued 29 Nov 2026. Before every exam
sitting, re-check the live guide (especially scoring, pass mark, and
restricted tools), and record the date and result of each re-check in the
log at the end of this file.
Passer sources used for the restructure: Joshua Eom (100/100, first attempt,
exam 9 Nov 2026) and Sheraz Khalid / r29k (first attempt, exam 23 Sep 2026).
See `src/content/60-finish/11-2026-passer-synthesis.html` for their lessons.

How each point was checked: `grep` over `src/app`, `src/features` and
`src/content`, plus the automated gates in `npm run check` (`validate.mjs`
checks CSP, remote runtime resources, IDs/anchors; `audit.mjs` checks for
unsafe DOM primitives). Results below are for this restructured copy.

## 1. No AI chatbot / no external help — PASS

- No `fetch(`, `XMLHttpRequest`, `WebSocket` or `navigator.sendBeacon` in any
  app JS (`src/app`, `src/features`). The only `WebSocket` uses are in the
  headless-browser smoke tests under `tools/smoke/`, which drive a local
  test browser, not the app.
- No AI/LLM/chatbot feature, no ChatGPT/OpenAI/Anthropic code or keys. The
  only AI mentions in the app are prohibitions: the rule lock ("AI/LLM/chatbot
  tools are closed for both the exam and reporting phase"), the rule snapshot
  ("AI/LLM chatbots during exam/reporting" forbidden), and the Penelope note
  that its `--mcp` mode must not be used during OSCP.
- `validate.mjs` enforces CSP `default-src 'none'`, `connect-src 'none'`,
  `object-src 'none'`, `frame-src 'self'`, `form-action 'none'`,
  `base-uri 'none'`, and rejects any runtime `<script src>`, stylesheet link
  or `http(s)://` runtime resource in the built artifact.

## 2. Fully offline, no network calls / fetches / CDNs — PASS

- Built `index.html` is self-contained. No runtime imports,
  fetches or CDNs; the only `http://` strings in app JS are command templates
  using `$IP` / `$LHOST` placeholders (e.g. `python3 -m http.server`,
  `curl http://$IP/`), never fetched by the app. (No byte count is given
  here — artifact size is enforced by the ratchets in
  `src/data/quality.json` and checked by `validate.mjs`; a stale number in
  this file was wrong twice.)
- 6 Dec 2026: the two full AD reference pages (BloodHound ACL abuse, AD
  commands quick reference) are inlined into `index.html` as static iframe
  `srcdoc` — the single file is now self-contained including them; before
  6 Dec 2026 they were linked files outside it.
- The curated links in `12-online-resources.html` are pre-exam research links
  only; the app never loads them. External links there are `target="_blank"`
  with `rel="noopener noreferrer"` (enforced by `tests/online-resources.mjs`).

## 3. No auto-exploitation, no automated scanning/exploiting — PASS

- The app gives copyable commands and decision trees; it never runs scans or
  exploits. No `sqlmap`, automated exploitation, mass vulnerability scanning
  or spoofing/poisoning feature exists. The rule snapshot explicitly forbids
  "automatic exploitation such as SQLmap / SQLninja" and "mass vulnerability
  scanners", and the Scope & Rule Guard warns on destinations outside the
  configured scope and on unresolved placeholders.
- The one "auto" match in the code is coverage measurement ("Auto-detected
  from Command Journal + manual checkmarks. This measures methodology
  coverage, not exploitation success") — not exploitation.

## 4. No Metasploit reliance, not presented as a main path — PASS

- Metasploit appears only as a restricted, one-target guard: the rule lock
  ("Restricted Metasploit target is unused or one exact target is recorded;
  no Metasploit pivoting"), the rule snapshot ("Metasploit restricted
  modules/Meterpreter: one selected target; no Metasploit pivoting"), and the
  Scope Guard's "Metasploit restricted-functionality target" selector
  (default: not using restricted Metasploit). Passer advice in the synthesis
  is to avoid it entirely. No workflow depends on it.

## 5. No exam content, no machine spoilers, no live exam answers — PASS

- No exam machine names, IPs, flags or answers anywhere in source or
  content (grep for exam-machine / live-exam / exam-answer terms: no hits).
  All targets, IPs and credentials are user-entered placeholders (`$IP`,
  `$LHOST`, `10.10.10.x` examples). Proof guidance is generic: read
  `proof.txt` at its original location in an interactive shell and screenshot
  hostname + whoami + IP + flag in one window.

## 6. No buffer overflow presented as exam-critical — PASS

- `src/content/50-move/08-buffer-overflow.html` opens with: "the dedicated,
  separately-scored BOF machine was removed from the OSCP exam in the Nov 2024
  format change — it's no longer a guaranteed target … so this section stays
  as reference. Just don't plan exam-day timing around 'guaranteed free
  points from a BOF box.'" It lives in the Move phase, labelled reference-only
  in `docs/CONTENT-MAP.md` and in the phase hub.

## 7. No bonus-points / pass-predictor claims; scaled scoring from 1 Dec 2026 — PASS (fixed during this restructure)

- **Found and fixed:** the app previously said "PASS = 70 / 100", "Official
  pass threshold: 70/100", "3 · 70-point runway" with "Pass threshold reached
  in this planner". For exams starting on or after 1 Dec 2026, 08:00 GMT,
  OffSec uses equated scaled scoring (100–500, **400 passes**); the raw
  points needed can be above or below 70, so a raw total is not a pass
  guarantee. Fixed in `src/app/template.html` (Exam Board hero/chip, runway
  card), `src/features/service-router/service-router.js` (planner wording),
  `src/content/00-start-here/00-preface.html` and
  `src/content/60-finish/09-reporting-exam-references.html` (70-point
  combinations relabelled as pre-Dec 2026 raw-point arithmetic), and the
  self-test label in `src/features/access-truth/handoff-access-truth.js`.
- **Fixed 29 Nov 2026 (core unfreeze):** the frozen `src/app/core-app.js`
  no longer contains `OSCP_PASS_TARGET = 70` or any 70-point pass threshold.
  It now states scaled scoring from 1 Dec 2026 (400/500 passes) and shows
  only raw points per machine (standalones 10 local + 10 privesc, AD
  10/10/20). The optional raw-points planning target is user-configurable,
  labelled "raw-points planning only", and a saved value is never
  overwritten by the app. The Cockpit shows awarded raw points / points
  possible for attempted machines plus machines attempted, with no
  70 denominator, and a "scaled scoring — raw totals are planning only"
  banner is shown on the Board, the Cockpit, and the Service Router. The
  Service Router planner (`src/features/service-router/service-router.js`)
  no longer scores against 70 and shows raw points per machine with no
  total>=70 good state. The reporting reference
  (`src/content/60-finish/09-reporting-exam-references.html` §§18.5, 20.3)
  no longer uses 70 as a trigger: the 70-point combinations are labelled
  pre-Dec raw-point examples only, with "attempt every machine and submit
  even if raw looks low".
- **Fixed 30 Nov 2026 (was: residual, disclosed):** `src/app/core-utils.js` now ships the generic
  `examScore(ad, standalonePoints, passTarget=null)` utility — the default
  is null, not 70 (scaled scoring from 1 Dec 2026: 400/500 passes, no
  70/100 pass mark). The residual disclosed here is closed; the utility
  remains a generic default parameter, not a pass claim in the UI.
  `tests/run-tests.mjs` no longer asserts a
  70-point threshold: it asserts raw-points arithmetic only, and
  `tests/vm-harness.mjs` asserts the Service Router contains no `examScore(`
  call and labels raw totals as planning-only. `tools/check/validate.mjs`
  now asserts the FIXED state (no `examScore(ad,ss,70)` anywhere in the
  built file; planner carries "Scaled scoring — raw totals are planning
  only") instead of the old literal.
- The BOF line was also removed from the Common Exam Mistakes list in §20.4 of the reporting reference and moved to a "BOF reference only" note there.
- **OffSec rules snapshot:** verified 24 Sep 2026; the scaled-scoring
  announcement (21 Oct 2026) is incorporated above. **Re-verify against
  the live OffSec Exam Guide before the exam** — this re-verification
  instruction was issued 29 Nov 2026 (see the log at the end of this file).
- No bonus points are claimed anywhere; the preface and reporting pages state
  "NO BONUS POINTS".

## 8. Report / proof guidance only, reproducibility in mind — PASS

- Reporting guidance stresses reproducing every step from notes, banking
  proof immediately, one screenshot per milestone, and a 24-hour report
  window. The app's Reliability Preflight, secret-free/encrypted backups,
  recovery snapshots and evidence vault all serve reproducibility; the
  report workflow warns when credential-shaped material is in free-text
  fields. No feature writes or submits a report on the user's behalf.

## Verdict

No OffSec rule violation was found in the restructured copy after the
scaled-scoring fixes above. This is a check of the app's own content and
behaviour, not legal advice: the live OffSec Exam Guide and the proctor's
instructions always override this offline reference, and the user must
re-read the current guide before the exam.

## Re-verification log (live OffSec Exam Guide)

- Rules snapshot verified: 24 Sep 2026. Scaled-scoring announcement: 21 Oct 2026.
- Instruction issued 29 Nov 2026: re-verify against the live OffSec Exam
  Guide before the exam, and record each re-check here with its date.
- Re-checks: _none recorded yet — add a dated line here after each check
  (date, what was checked, result)._
- 4 Dec 2026 re-check (tap-feedback feature, source-level; NOT a live-guide
  re-read — the user must still re-read the live OffSec Exam Guide before
  the exam): all 8 points PASS. New module `src/features/haptics/haptics.js`
  adds no `fetch(`/XHR/WebSocket (pinned by a run-test), no runtime
  imports, no external assets, no audio files — WebAudio oscillator +
  `navigator.vibrate()` only, off by default, no feedback on page load.
  No other point affected. No fix had to be reverted for rule reasons.
- 6 Dec 2026 re-check (AD full-reference inline, source-level + Chrome 157
  probe; NOT a live-guide re-read — the user must still re-read the live
  OffSec Exam Guide before the exam): all 8 points PASS. The two full AD
  reference pages are now inlined into `index.html` as static iframe
  `srcdoc` attributes at build time — no `fetch(`/XHR/WebSocket, no runtime
  imports, no external assets, no network/CDN, no AI chatbot, no
  auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam
  content/spoilers; the pages' own scripts are unchanged third-party
  reference code (command builders, tab switcher) running inside the
  sandboxed iframe, and no app JS assigns `.srcdoc` (pinned by a run-test).
  Rule 2 is now literally true: the single file is self-contained. No fix
  had to be reverted for rule reasons.
- 6 Dec 2026 re-check (CI fixes for PR #21, source-level + Chrome 157
  probe; NOT a live-guide re-read — the user must still re-read the live
  OffSec Exam Guide before the exam): all 8 points PASS. Changes: CSS
  layout only (privesc "Also check:" buttons wrap + grid track
  minmax(0,1fr)), link-checker GET retry on HEAD 400 (tooling only),
  deterministic build timestamps (tooling only). No app JS changed, no
  content changed, no fetch(/XHR/WebSocket added (grep over src/app and
  src/features clean), no network/CDN, no AI chatbot, no auto-exploitation,
  no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers,
  CVE-2026 rows kept. No fix had to be reverted for rule reasons.
- 6 Dec 2026 re-check (removal of one online-resource section, §22.9,
  source-level + Chrome 157 file and http-proxy smokes; NOT a live-guide
  re-read — the user must still re-read the live OffSec Exam Guide before
  the exam): all 8 points PASS. Changes: one `<details>` section, its
  link and its search tag deleted from `12-online-resources.html`, plus
  its URL and locking test removed from `tests/online-resources.mjs`.
  Nothing added: no fetch(/XHR/WebSocket in app JS (grep over src/app and
  src/features clean; the 2 `fetch(` strings in the artifact are the known
  inert escaped XSS-payload examples in reference content), no network/CDN,
  no AI chatbot, no auto-exploitation, no pass predictor, BOF stays
  reference-only, no exam content/spoilers, CVE-2026 rows kept, no other
  online resource removed. The AI/LLM chatbot prohibition is unchanged.
  No fix had to be reverted for rule reasons.
- 9 Dec 2026 re-check (white bold colour fix, user instruction 9 Dec 2026; source-level + Chrome 157 file and http-proxy smokes; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: CSS colour only — all 17 hardcoded `color:#fff` in `src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html` replaced with theme-aware `color:var(--text)` (11 in the embedded style, 6 inline). No app JS changed, no content changed, no fetch(/XHR/WebSocket in app JS (grep over src/app and src/features: 0; the 2 `fetch(` strings in the artifact are the known inert escaped XSS-payload examples in reference content), no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept. No fix had to be reverted for rule reasons.
- 10 Dec 2026 re-check (gobuster vhost flag fix, user reported 10 Dec 2026 that `gobuster vhost -u http://$IP -d "$DOMAIN"` fails in gobuster 3.8.2 because `-d` is delay, not domain; source-level + Chrome 157 file and http-proxy smokes; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: command string only — both `gobuster vhost` occurrences in `src/content/10-enumerate/02-enumeration.html` (lines 175 and 680) changed from `-d "$DOMAIN"` to `--domain "$DOMAIN"`; the `gobuster dns -d domain.com` use was checked and left alone (`-d` is the domain flag in dns mode). No app JS changed, no fetch(/XHR/WebSocket in app JS (grep over src/app and src/features: 0; the 2 `fetch(` strings in the artifact are the known inert escaped XSS-payload examples in reference content), no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept. No fix had to be reverted for rule reasons.
- 11 Dec 2026 re-check (.php16 .htaccess addition, user asked 11 Dec 2026 whether `AddType application/x-httpd-php .php16` was in the app and to add it plus similar techniques if not; source-level + Chrome 157 file and http-proxy smokes; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — 26 new lines in `src/content/20-access/03-web-access-credentials.html` lines 625–650 inside §6.4 #7 (AddType .php16, multi-extension AddType, AddHandler .php16, SetHandler, FilesMatch variant, when-it-works/fails note, .user.ini analogue note). No app JS changed, no fetch(/XHR/WebSocket in app JS (grep over src/app and src/features: 0; the 2 `fetch(` strings in the artifact are the known inert escaped XSS-payload examples in reference content), no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept. No fix had to be reverted for rule reasons.
- 11 Dec 2026 re-check (Hinglish me Seekho study page, user instruction 11 Dec 2026 evening: a new page or switch in Hinglish so studying is easier, commands must not break, the web application must not break, push to GitHub after; source-level + Chrome 157 file and http-proxy smokes; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — one new study page `src/content/00-start-here/hinglish-me-seekho.html` (Roman Hinglish explanation, commands copied byte-exact from existing content pages, no existing page translated, no language switch, no existing content file changed) plus manifest registration and regenerated content map. The page states scaled scoring (400/500 passes, no bonus points, old 70/100 explicitly not current), Metasploit on one machine only, AI tools banned in exam and reporting, and manual report order/IP check. No app JS changed, no fetch(/XHR/WebSocket in app JS (grep over src/app and src/features: 0; the 2 `fetch(` strings in the artifact are the known inert escaped XSS-payload examples in reference content), no external links on the new page, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept. No fix had to be reverted for rule reasons.
- 11 Dec 2026 re-check (full Hinglish version, user instruction 11 Dec 2026 night: a Hindi version of the ENTIRE web application as a separate build, commands must not break, the English application must not break, push to GitHub after; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: a parallel translation overlay `src-hinglish/` (58 files mirroring `src/`; prose and UI strings in Roman Hinglish, commands/code/IDs/hrefs byte-exact, enforced by the new `hinglish-parity` check gate) plus `tools/build/build-hinglish.mjs` emitting a separate single-file `hinglish.html` (2,731,640 bytes); the English app's only user-facing change is one top-bar link `href="hinglish.html"` (relative, works on Pages and offline beside `index.html`), and `hinglish.html` links back with `href="index.html"`. Submission-facing generated text (report markdown, evidence templates) stays English in both builds. No fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept, Metasploit one-target wording and scaled scoring 400/500 preserved in translation. No fix had to be reverted for rule reasons.
- 12 Dec 2026 re-check (Powercat / Windows netcat section, user instruction 12 Dec 2026: "powercat nhi hai web app me add kar do" — powercat existed only as one unexplained AD quick-reference command; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — one new §6.9C Windows Netcat / Powercat Reverse Shell section in `src/content/20-access/03-web-access-credentials.html` lines 1069–1097 (anchor `ref-6-9c-windows-netcat-powercat-reverse-shell`), mirrored in Hinglish in `src-hinglish/` with commands byte-exact (parity gate); listener-first, nc.exe victim command with literal-IP warning, powercat in-memory load, nc.exe vs powercat, shell limits, failure checks, cross-references to §15.2 and §20. No app JS changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), no external links added, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept. Local only, nothing pushed to GitHub. No fix had to be reverted for rule reasons.
- 12 Dec 2026 re-check (icacls output-reading section + powercat push, user instruction 12 Dec 2026: "ha push kar diya karo pucha mat karo, aur ye bhi dekh lo ki icacls k outputs read kaise karte hain, nhi hai to add kar do" — icacls was used in many places but reading its output was explained nowhere; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — one new §13.10A icacls Output — How to Read It section in `src/content/40-escalate/06-privilege-escalation.html` lines 1685–1722 (anchor `ref-13-10a-icacls-output-how-to-read-it`), mirrored in Hinglish in `src-hinglish/` with commands/sample output byte-exact (parity gate); annotated sample, rights/inheritance/DENY reading, principals to look for, directory-vs-file, worked verdicts. Pushed to GitHub together with the §6.9C powercat section per the user's push instruction. No app JS changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), no external links added, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept. No fix had to be reverted for rule reasons.
- 12 Dec 2026 re-check (reference snippet copy-guard fix, user bug report 12 Dec 2026: "Reference snippet copy blocked — fix 1 guard issue first"; source-level + Chrome 157 probe and file/http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Change is copy-path guard behaviour only: reference snippet, Tool Arsenal and AD hub copies now warn-and-confirm on template placeholders ($LHOST/$IP/$DOMAIN) instead of hard-blocking, exactly like the existing AD workbench/privesc paths; only placeholder issues downgrade, every rule block (sqlmap/sqlninja, mass scanners, AI/LLM, commercial tooling, spoofing, Metasploit pivoting/different-target, out-of-scope) still hard-blocks, verified by probe (sqlmap snippet blocked, status names the issue). Reference copy now sanitizeUnicode-first like every other path. No content changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep 0), no network/CDN, no AI chatbot, no auto-exploitation added, no pass predictor, BOF reference-only, no exam content/spoilers, CVE-2026 rows kept. No fix reverted for rule reasons.
- 12 Dec 2026 re-check (setspn SPN-enumeration section, user asked 12 Dec 2026 whether `setspn -L svc_mssql` — which he had just run on the Proving Grounds Access DC — was in the web app; grep proved setspn was missing from both builds; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — one new §9.3A setspn section in `src/content/30-active-directory/04-active-directory.html` lines 347–370 (anchor `ref-9-3a-setspn-spn-enumeration`) plus a short setspn entry in the Kerberoast section of `ad-commands-quick-reference.html`, mirrored in Hinglish in `src-hinglish/` with commands/sample output byte-exact (parity gate); read-only SPN enumeration from an existing domain session, explicit warning never to run the SPN add/delete flags (-A/-S/-D) during enumeration, cross-references to §9.4 Kerberoast and the §4.7 ldapsearch equivalent. No app JS changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), no external links added, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept. No fix had to be reverted for rule reasons.
- 12 Dec 2026 re-check (Windows privilege-escalation vector-by-vector rewrite, user chose the full Linux-style rewrite with deduplication and gap-filling, then push; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: Windows §13 reorganised from two overlapping duplicate runs into one ordered 13.1–13.16 vector run in `src/content/40-escalate/06-privilege-escalation.html`, mirrored in Hinglish with commands byte-exact (parity gate 58 files, 0 failures); paired sections merged with 0 code lines lost and every old anchor preserved as primary or alias; gaps filled (COM hijacking, writable-location sweep, SAM/LSA note, gMSA cross-reference); cross-references renumbered app-wide. No fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples), no network/CDN, no AI chatbot, no auto-exploitation added, no pass predictor, BOF reference-only, no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged. No fix reverted for rule reasons.
- 13 Dec 2026 re-check (Hinglish me Seekho study page removed, user instruction 13 Dec 2026: "ab ye part hata do"; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: removal only — deleted `src/content/00-start-here/hinglish-me-seekho.html` and the identical `src-hinglish/` overlay copy plus its manifest entries, content map regenerated; the full separate Hinglish build and both language cross-links untouched. The page's methodology summaries and every command line exist elsewhere in the app (verified line by line), so nothing unique was lost. No app JS changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged. No fix had to be reverted for rule reasons.
- 13 Dec 2026 re-check (domain.com placeholder replaced with $DOMAIN, user question 13 Dec 2026: "dont you think domain.com should be replaced with $DOMAIN ?"; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — literal `domain.com` target-domain placeholder replaced with `$DOMAIN` in 16 command sites per build (DNS block, krb5 realm, kerbrute, silver-ticket SPN/psexec host, mimikatz dcsync with a Windows non-expansion note), mirrored in Hinglish with commands byte-exact (parity gate 57 files, 0 failures); `anonymous@domain.com` FTP convention and the hydra comment kept deliberately. No app JS changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged. No fix had to be reverted for rule reasons.
- 13 Dec 2026 re-check (rpcclient `-p` flag warning, user ran `rpcclient -p $IP` 13 Dec 2026, got usage, said "fix it in application"; the wrong command was not in the app, so a preventive warning was added; source-level + Chrome 157 file and http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — 4-line warning comment in the §4.9 rpcclient block and a 2-line smbclient `-p`-is-port note in §4.6 of `src/content/10-enumerate/02-enumeration.html`, one hint line under RPC enumeration in `ad-commands-quick-reference.html`, mirrored in Hinglish with commands byte-exact (parity gate 57 files, 0 failures). No app JS changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged. No fix had to be reverted for rule reasons.
- 13 Dec 2026 re-check (neutral dark theme + runtime-error badge fix + Encrypted Session Backup removal, batched in one push at the user's request: "the dark mode in application is green it should be dark", "also fix those run time errors" with a screenshot showing "⚠ 14 runtime errors" on the live site; source-level + Chrome 157 probes and file/http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: CSS colours only for the theme (dusk palette neutralised in `paper-dusk.css`, `reference-comfort.css` and the inlined AD pages; light themes untouched), diagnostics behaviour only for the badge (chip counts distinct this-session errors, dedupe with ×N, retained clues expire after 14 days, resource failures labelled; template-drift and absent-key storage warnings fixed at root), and removal of the Encrypted Session Backup feature at the user's explicit request (plain secret-free session export/import, autosnapshots and safety snapshots remain; no methodology, command, checklist or gate removed — the pre-exam backup item now reads "Session backup exported and test-restored"). no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), CSP `default-src 'none'` / `connect-src 'none'` unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix had to be reverted for rule reasons.
- 13 Dec 2026 re-check (pure OLED black dark theme, user request 13 Dec 2026: "mujhe pure oled black chahiye", right after neutral dark PR #36; source-level + Chrome 157 dusk probe and file/http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: CSS colours only — dusk `--bg` exactly `#000000`, panels `#0a0a0b`/`#0d0d0f`, sunk/code `#000000`, borders `#2a2c30` in `paper-dusk.css`, `reference-comfort.css`, inlined AD pages and feature-surface dusk overrides; light themes untouched; no content, command, methodology or gate changed. No fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), CSP `default-src 'none'` / `connect-src 'none'` unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, BOF reference removed at user request in the dead-weight removal batch (nothing BOF remains to be reference-only), no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix had to be reverted for rule reasons.
- 13 Dec 2026 re-check (OLED black text/border softening, user feedback same day: pure OLED black did not look good, keep OLED black and fix text and borders; source-level + Chrome 157 dusk probe and file/http-proxy smokes for both builds; NOT a live-guide re-read): all 8 points PASS. Changes: CSS colours only — dusk background stays exactly `#000000`, text softened `#e8e9eb`->`#d6d8db`, muted `#b3b6bc`->`#a8adb4`, borders strengthened `#2a2c30`->`#3d4046` in `paper-dusk.css`, `reference-comfort.css` and inlined AD pages both builds; light themes, content, commands, methodology and gates unchanged. No fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples), CSP unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix reverted for rule reasons.
- 13 Dec 2026 re-check (Full Reference phase grouping + minimisation + Expand/Collapse all placement, user requests same evening; source-level + Chrome 157 probes and file/http-proxy smokes for both builds; NOT a live-guide re-read): all 8 points PASS. Changes: index grouping/presentation only — 45 per-heading groups regrouped into 7 exam-phase groups (241 entries before/after, anchors unchanged), three numeric section inversions reordered in source, long pre/table/index blocks scroll-capped, two sections no longer open by default, Expand/Collapse all moved under the index filter and toggling phase groups too. No content, command, methodology or gate removed; no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep 0), CSP unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, no exam content/spoilers, CVE-2026 rows kept, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix reverted for rule reasons.
- 14 Dec 2026 re-check (SeManageVolumePrivilege 13.7 fix + RunasCs section, user approved 12 Dec 2026 "fix now, then push" and asked about RunasCs the same day; published 14 Dec 2026 via PR #40; source-level + browser smokes file and http-proxy for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: static reference text only — §13.7 SeManageVolumePrivilege table row rewritten (privilege in whoami /priv is the signal even when Disabled, FSCTL_SD_GLOBAL_CHANGE volume-wide security-descriptor rewrite via SeManageVolumeExploit, icacls before/after proof, noisy/destructive exam/lab-only warning), short SeManageVolume block in Sensitive Privilege Abuse, RunasCs block in §13.8 next to runas /savecred (known password in a non-interactive shell, validate whoami /all first, reverse-shell form, local-account and quoting notes), template decision-row RunasCs quoting fixed to double quotes; mirrored in Hinglish with commands byte-exact (parity 48 files, 0 failures). No app JS changed, no fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), CSP `default-src 'none'` / `connect-src 'none'` unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, no exam content/spoilers, CVE-2026 rows and Online Resources kept, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix reverted for rule reasons.
- 14 Dec 2026 re-check (metallic body style, user request same day: "add some metalic body style in the application"; source-level + Chrome 157 dusk probe and file/http-proxy smokes for both builds; NOT a live-guide re-read): all 8 points PASS. Changes: CSS only — brushed-gunmetal gradients and machined-edge highlights on dusk panels/buttons/headings/reference surfaces and inlined AD pages, page background stays exactly `#000000`, body text unchanged, light themes untouched, no content/command/methodology/gate change, no animation, no external images/fonts. No fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples), CSP unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, no exam content/spoilers, CVE-2026 rows and Online Resources kept, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix reverted for rule reasons.
- 16 Dec 2026 re-check (calm premium finish, user request same evening: "the appllication is not lookin that good, make it look better"; source-level + headless Chrome screenshots of home/reference/privesc/tools views before and after, contrast probe and file/http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: CSS only — 14 Dec brushed-gunmetal metallic layer replaced in the dusk theme (panels lifted a shade above the settled pure OLED black `#000000` page with soft shadow and hairline borders, solid headings, one steel-blue accent, filled primary buttons, consistent radius/spacing/type rhythm, colour-only transitions respecting prefers-reduced-motion), inlined AD pages matching in both builds, light themes untouched, stale "not yet published" wording for the PR #40 batch corrected; no content/command/methodology/gate change, no animation beyond colour transitions, no external images/fonts. No fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep over `src/app`, `src/features`, `src-hinglish/app`, `src-hinglish/features`: 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), CSP `default-src 'none'` / `connect-src 'none'` unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, CVE-2026 rows and Online Resources kept, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix reverted for rule reasons.
- 17 Dec 2026 re-check (war-room redesign, user request same evening: "abhi bhi nhi accha lag rha, graphics designer ki tarah socho aur acce se web application ko banao"; source-level + headless Chrome screenshots before/after across home, methodology, reference, tools, AD, privesc, palette and mobile views, contrast probe and file/http-proxy smokes for both builds; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: CSS and template brand/phase markup only — mint-green identity, phase colour markers, hero banners, terminal code blocks on the settled pure OLED black #000000 canvas, dusk theme only, light themes untouched. No app JS changed, no content/command/methodology change, no fetch/XHR/WebSocket in app JS, no network/CDN/external assets or fonts, no AI chatbot, no auto-exploitation, no pass predictor, no exam content/spoilers, CVE-2026 rows and Online Resources kept, Encrypted Session Backup stays removed, reportOrderVerified stays manual. No fix had to be reverted for rule reasons.
- 19 Dec 2026 re-check (design-review bug fixes, user instruction same morning: "Bugs wale points fix karke push karo"; source-level + headless Chrome screenshots/probes at 1440/800/640px in Parchment/Paper/Dusk for both builds, contrast probe, file/http-proxy smokes; NOT a live-guide re-read — the user must still re-read the live OffSec Exam Guide before the exam): all 8 points PASS. Changes: presentation only — body `font-variant-emoji:emoji` removed (it forced prose digits into the emoji font, rendering "20" at double width) and body tabular-nums scoped to code/tables/timers/metrics; <=1100px top bar target + search share the second row (800px: 158px three rows -> 109px two rows, "No target" no longer orphaned); <=900px hero column flex-basis empty block removed (800px hero 568px -> 181px); backup-reminder toast moved from fixed bottom-right overlay to an in-flow banner strip under the top bar (warn role/action/dismiss kept); stale "Reliability Center" label renamed to Session backup (view removed 13 Dec); exam-day readiness chips restructured to a one-row-per-item checklist. OLED black `#000000` and PR #44/#45 design system unchanged, no content/command/methodology/gate change, commands byte-exact, Hinglish parity 48 files 0 failures. No fetch(/XHR/WebSocket/sendBeacon in app JS in either tree (grep 0; the 2 `fetch(` strings in each artifact are the known inert escaped XSS-payload examples in reference content), CSP unchanged, no network/CDN, no AI chatbot, no auto-exploitation, no pass predictor, no exam content/spoilers, CVE-2026 rows and Online Resources kept, Encrypted Session Backup stays removed, scaled scoring and Metasploit-one-machine unchanged, `reportOrderVerified` still manual. No fix had to be reverted for rule reasons.
- 19 Dec 2026 re-check (1000-list audit valid batch, user instruction same day: "Bugs ke baad 1000 list audit karke valid fix karo"; source-level + headless Chrome screenshots/contrast probe both builds, file/http-proxy smokes; NOT a live-guide re-read): all 8 points PASS. Changes: presentation/a11y only — theme tokens, disabled/placeholder/chip/tab states, toast severity/Esc, print rules, sticky offsets from --topbar-h, overlay scrim/focus trap, Scope Guard visible in simple mode, pre-paint theme, dvh, roving tabindex, aria-pressed; 325/1000 already done, 35 false, 20 conflict (OLED black kept), 251 parked features, 310 subjective deferred, 50 valid implemented, 9 valid deferred. No content/command/methodology/gate change, commands byte-exact, Hinglish parity 48 files 0 failures, no fetch(/XHR/WebSocket/sendBeacon in app JS (grep 0), CSP unchanged, CVE-2026 rows and Online Resources kept, Encrypted Session Backup stays removed, scaled scoring and Metasploit-one-machine unchanged, reportOrderVerified manual. No fix reverted for rule reasons.
- 19 Dec 2026 re-check (single warm Parchment look, user instruction same day: "instead of 3 mode, give only paper like look to the website, as it was previous" / "Parchment wala warm paper look rakho"; source-level + headless Chrome screenshots/probes both builds, file/http-proxy smokes; NOT a live-guide re-read): all 8 points PASS. Changes: presentation only — Parchment/Paper/Dusk modes, pickers and Paper/Dusk palettes removed, app always renders warm Parchment (embeds included), stale theme preference deleted pre-paint, Aa readability + high-contrast accessibility kept. No content/command/methodology/gate change, commands byte-exact, Hinglish parity 48 files 0 failures, no fetch(/XHR/WebSocket/sendBeacon in app JS (grep 0), CSP unchanged, CVE-2026 rows and Online Resources kept, Encrypted Session Backup stays removed, scaled scoring and Metasploit-one-machine unchanged, reportOrderVerified manual. No fix reverted for rule reasons.
- 19 Dec 2026 re-check (Parchment theme audit pass, user instruction same day: "give 1 lacs points to make theme better and work on it" — honest 110-point audit, 40 fix-now implemented; source-level + headless Chrome screenshots/contrast probes both builds incl. AD iframes, file/http-proxy smokes; NOT a live-guide re-read): all 8 points PASS. Changes: presentation only — iframe contrast colours, comfort layers warmed, field/target/empty-state/forced-colors fixes. No content/command/methodology/gate change, commands byte-exact, Hinglish parity 48 files 0 failures, no fetch(/XHR/WebSocket/sendBeacon in app JS (grep 0), CSP unchanged, CVE-2026 rows and Online Resources kept, Encrypted Session Backup stays removed, scaled scoring and Metasploit-one-machine unchanged, reportOrderVerified manual. No fix reverted for rule reasons.
- 19 Dec 2026 re-check (aged-paper reference look, user instruction same day: "aisi theme chahiyye mujhe aur vo paper style hi https://www.dcode.fr/en"; source-level + headless Chrome screenshots/contrast probes both builds incl. AD iframes, file/http-proxy smokes; NOT a live-guide re-read): all 8 points PASS. Changes: presentation only — single look restyled to pale cream page, tan heading bars, serif small-caps olive-brown headings, bold red links, cream/olive buttons, white inputs, flat square panels, embeds matching; feel recreated generically, no third-party artwork/logo/content copied, no external fonts/assets. No content/command/methodology/gate change, commands byte-exact, Hinglish parity 48 files 0 failures, no fetch(/XHR/WebSocket/sendBeacon in app JS (grep 0), CSP unchanged, CVE-2026 rows and Online Resources kept, Encrypted Session Backup stays removed, scaled scoring and Metasploit-one-machine unchanged, reportOrderVerified manual. No fix reverted for rule reasons.
