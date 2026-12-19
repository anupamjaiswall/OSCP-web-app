# Reference Content Map

<!-- generated: V34.80.1 2026-11-29 manifest-sha:ef23301420451e7792d7f62cf4fc946506085a742c615922f47d2f4e8d6e77cb -->

> Generated from `src/content/manifest.json` by `tools/check/generate-content-map.mjs`. Do not hand-edit; edit the manifest or the fragments, then regenerate.

| File | Phase | Scope |
|---|---|---|
| `00-start-here/00-preface.html` | Setup — Start here | ULTIMATE OSCP METHODOLOGY CHECKLIST — exam format, rules and operating loop (43,854 bytes) |
| `00-start-here/01-cockpit.html` | Setup — Start here | Cockpit — the 20-second operating loop and exam-day state (30,896 bytes) |
| `10-enumerate/02-enumeration.html` | Enumerate | Enumeration — host discovery, service fingerprinting and scan discipline (124,217 bytes) |
| `20-access/03-web-access-credentials.html` | Access — web, credentials, shells | Web application attacks, credentials and shells (107,159 bytes) |
| `30-active-directory/04-active-directory.html` | Active Directory (40 points) | Active Directory — full attack chain (40 points) (84,637 bytes) |
| `40-escalate/05-post-exploitation.html` | Escalate — privilege escalation | Post-shell enumeration — Linux and Windows (14,330 bytes) |
| `40-escalate/06-privilege-escalation.html` | Escalate — privilege escalation | Privilege escalation — Linux (every vector) then Windows, plus the unified 12-step index (173,781 bytes) |
| `50-move/07-pivot-transfer-execution.html` | Move — pivot, transfer, execution | Pivot, transfer and execution — lateral movement (41,222 bytes) |
| `60-finish/09-reporting-exam-references.html` | Finish — reporting, evidence, online resources | Reporting and documentation, exam references (52,155 bytes) |
| `60-finish/12-online-resources.html` | Finish — reporting, evidence, online resources | Online resources — curated exam reference desk (pre-exam only; link health: npm run validate-links) (19,470 bytes) |

## Inlined into index.html — AD reference pages

These files are **inlined** into the single-file `index.html` download (static iframe `srcdoc`, 6 Dec 2026) — a lone `index.html` contains them with no extra folder. The condensed AD cheat sheet (`30-active-directory/ad-cheat-sheet.html`, in the table above) is also inlined, as part of the reference payload.

| File | Scope | Size |
|---|---|---|
| `src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html` | BloodHound ACL abuse — all edges (full reference) | 550,773 bytes |
| `src/content/30-active-directory/ad-commands-quick-reference.html` | AD commands quick reference (full reference) | 141,332 bytes |

## Template-inline content (roast #451)

These views live in `src/app/template.html`, not in a content fragment, so they are not in the table above. Moving the AD desk to a fragment needs build wiring (fragments feed the reference payload, not view sections); until then it is listed here so the size audit sees it.

| View | Scope | Size |
|---|---|---|
| `adStrategyView` | AD strategy desk (winning steps, edge planner, Rubeus router) | 17,061 bytes |
| `template-inline HTML` | All other view markup in src/app/template.html (non-script, non-style HTML) | 155,422 bytes |

## Size notes (roast #43/#44)

- Reference payload (manifest content, source bytes): the largest driver of artifact size — review content by bytes, not by section.
- Most lopsided fragments: `40-escalate/06-privilege-escalation.html` (173,781 bytes) vs `40-escalate/05-post-exploitation.html` (14,330 bytes), a 12.1× spread. Do not add to `40-escalate/06-privilege-escalation.html` without a size check; splitting it is a content decision (roast #44).
- `40-escalate/06-privilege-escalation.html` (173,781 bytes) vs `40-escalate/05-post-exploitation.html` (14,330 bytes).

## The 48 views (roast #50 — the roast said 49, then 50; the true count is 48: two desk views were removed in the 29 Nov size cut, and simpleExamView carries class="view active" so a literal class="view" match undercounts by one)

The 7 phases above are the content order; the app itself has 48 views (see `docs/ARCHITECTURE.md` for the full list with owners). A phase hub is not a view list — do not confuse the two.

Order is defined in `src/content/manifest.json`. Edit source fragments, then run `npm run check`.
