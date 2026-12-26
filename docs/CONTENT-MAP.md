# Reference Content Map

<!-- generated: V34.80.3 2026-12-25 manifest-sha:d53033518d74593c61aba29caf3f1083f4daa0aa57d1d30f634954bbe479379e -->

> Generated from `src/content/manifest.json` by `tools/check/generate-content-map.mjs`. Do not hand-edit; edit the manifest or the fragments, then regenerate.

| File | Phase | Scope |
|---|---|---|
| `00-start-here/00-preface.html` | Start here — operating loop | ULTIMATE OSCP METHODOLOGY CHECKLIST — exam format, rules and operating loop (48,123 bytes) |
| `00-start-here/01-cockpit.html` | Start here — operating loop | Cockpit — the 20-second operating loop and exam-day state (32,397 bytes) |
| `10-enumerate/02-enumeration.html` | Enumeration — everything enumeration in one place | Enumeration — host discovery, service fingerprinting and scan discipline (112,707 bytes) |
| `20-web/03-web.html` | Web — web attacks in one place | Web application attacks in one place (74,370 bytes) |
| `30-active-directory/04-active-directory.html` | Active Directory (40 points) — everything AD in one place | Active Directory — full attack chain (40 points) (100,904 bytes) |
| `40-linux/05-linux-post-shell.html` | Linux — post-shell + privesc in one place | Linux post-shell enumeration (8,640 bytes) |
| `40-linux/08-linux-privesc.html` | Linux — post-shell + privesc in one place | Linux privilege escalation — every vector (95,912 bytes) |
| `50-windows/06-windows-post-shell.html` | Windows — post-shell + privesc in one place | Windows post-shell enumeration (7,133 bytes) |
| `50-windows/09-windows-privesc.html` | Windows — post-shell + privesc in one place | Windows privilege escalation — every vector (98,182 bytes) |
| `60-common/07-access-credentials.html` | Common — access, passwords, shells, pivot, transfer | Initial access, shells, password attacks and credential abuse (cross-platform) (24,583 bytes) |
| `60-common/10-pivot-transfer.html` | Common — access, passwords, shells, pivot, transfer | Pivot, transfer and execution — lateral movement (cross-platform) (52,704 bytes) |
| `70-finish/11-reporting.html` | Finish — proof, report, online resources | Reporting and documentation, exam references (71,014 bytes) |
| `70-finish/12-online-resources.html` | Finish — proof, report, online resources | Online resources — curated exam reference desk (pre-exam only; link health: npm run validate-links) (10,972 bytes) |
| `70-finish/13-appendices.html` | Finish — proof, report, online resources | Appendices — tmux setup and 2026 CVE triage (reference tail, after chapter 20) (43,300 bytes) |

## Inlined into index.html — AD reference pages

These files are **inlined** into the single-file `index.html` download (static iframe `srcdoc`, 6 Dec 2026) — a lone `index.html` contains them with no extra folder. The condensed AD cheat sheet (`30-active-directory/ad-cheat-sheet.html`, in the table above) is also inlined, as part of the reference payload.

| File | Scope | Size |
|---|---|---|
| `src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html` | BloodHound ACL abuse — all edges (full reference) | 358,167 bytes |
| `src/content/30-active-directory/ad-commands-quick-reference.html` | AD commands quick reference (full reference) | 142,558 bytes |

## Template-inline content (roast #451)

These views live in `src/app/template.html`, not in a content fragment, so they are not in the table above. Moving the AD desk to a fragment needs build wiring (fragments feed the reference payload, not view sections); until then it is listed here so the size audit sees it.

| View | Scope | Size |
|---|---|---|
| `adStrategyView` | AD strategy desk (winning steps, edge planner, Rubeus router) | 15,165 bytes |
| `template-inline HTML` | All other view markup in src/app/template.html (non-script, non-style HTML) | 160,750 bytes |

## Size notes (roast #43/#44)

- Reference payload (manifest content, source bytes): the largest driver of artifact size — review content by bytes, not by section.
- Most lopsided fragments: `10-enumerate/02-enumeration.html` (112,707 bytes) vs `50-windows/06-windows-post-shell.html` (7,133 bytes), a 15.8× spread. Do not add to `10-enumerate/02-enumeration.html` without a size check; splitting it is a content decision (roast #44).
- `40-linux/08-linux-privesc.html` (95,912 bytes) vs `40-linux/05-linux-post-shell.html` (8,640 bytes).

## The 48 views (roast #50 — the roast said 49, then 50; the true count is 48: two desk views were removed in the 29 Nov size cut, and simpleExamView carries class="view active" so a literal class="view" match undercounts by one)

The 8 hybrid sections above are the content order (23 Dec 2026 owner categorisation); the app itself has 48 views (see `docs/ARCHITECTURE.md` for the full list with owners). A phase hub is not a view list — do not confuse the two.

Order is defined in `src/content/manifest.json`. Edit source fragments, then run `npm run check`.
