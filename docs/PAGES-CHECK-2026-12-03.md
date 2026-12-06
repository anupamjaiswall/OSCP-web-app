# GitHub Pages-readiness check — 2026-12-03

Local-only verification of the OSCP app in `~/workspace/oscp-app-restructured/`, re-run after the 3 Dec 2026 fix-everything pass (roast 2,000/2,000 fixed, exam-rules hard gate 8/8 PASS).
Read-only check except for this record itself; no app source, CSS, JS, or fix logs were edited.
**Nothing was pushed to GitHub and nothing is published to GitHub Pages.**
Publishing still needs the user's explicit decision — the user said "Yes, prepare it for GitHub Pages" on 3 Dec 2026, which authorised preparation in the local copy only, not publishing.

## .nojekyll / root files

- `.nojekyll` — present at repo root, **0 bytes** (added 2026-12-02 02:42).
- `index.html` — present at repo root, **1,966,967 bytes**.
- SHA-256 of `index.html`: `1fc3c3b39c198c2509396136f4c515a5ae990223ae279f2a2f3a310d712d22cb` — matches `index.html.sha256`.

## Local server checks (python3 http.server on 127.0.0.1:8123, repo root)

AD iframe paths taken exactly from the `iframe src=` attributes in `index.html`
(they live under `src/content/30-active-directory/`, not `references/`):

| URL path | HTTP status | Size |
|---|---|---|
| `/index.html` | 200 | 1,966,967 bytes |
| `/src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html` | 200 | 549,450 bytes |
| `/src/content/30-active-directory/ad-commands-quick-reference.html` | 200 | 139,951 bytes |
| `/.nojekyll` | 200 | 0 bytes |

All four returned HTTP 200, with byte sizes matching the files on disk.
The temporary local server was stopped after the checks.

## npm run check

Run 2026-12-03: **all 10 gates passed**.

- build: PASS
- test: PASS
- source-hygiene: PASS
- ratchet-check: PASS
- audit: PASS
- contrast-audit: PASS
- validate: PASS
- checksum: PASS (verified against `index.html.sha256`)
- content-map-check: PASS (14 fragments in 7 phases + 2 linked AD references)
- inventory-check: PASS

## Result

Pages-ready locally: `.nojekyll` present, root `index.html` and both AD
iframe pages serve HTTP 200, and `npm run check` passes 10/10 gates.
**Not pushed, not published.** To publish: push the repo to GitHub, then
Settings > Pages > Deploy from a branch > main > `/ (root)` > Save.
The site would then be at `https://anupamjaiswall.github.io/OSCP-web-app/`
and would be public on a free account.
