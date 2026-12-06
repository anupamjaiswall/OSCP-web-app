# GitHub Pages-readiness check — 2026-12-02

Local-only verification of the OSCP app in `~/workspace/oscp-app-restructured/`.
Read-only check; no app source, CSS, JS, or fix logs were edited.
**Nothing was pushed to GitHub and nothing is published to GitHub Pages.**
Publishing still needs the user's explicit decision.

## .nojekyll / root files

- `.nojekyll` — present at repo root, **0 bytes** (added 2026-12-02 02:42).
- `index.html` — present at repo root, **1,958,006 bytes**.
- SHA-256 of `index.html`: `1bb53e29c54187045d3909987d01443666347e5eea23400a9cd1b2ff1df663f0`
  — unchanged from the 2026-12-01 verification; matches `index.html.sha256`.

## Local server checks (python3 http.server on 127.0.0.1:8123, repo root)

AD iframe paths taken exactly from the `iframe src=` attributes in `index.html`
(they live under `src/content/30-active-directory/`, not `references/`):

| URL path | HTTP status | Size |
|---|---|---|
| `/index.html` | 200 | 1,958,006 bytes |
| `/src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html` | 200 | 549,450 bytes |
| `/src/content/30-active-directory/ad-commands-quick-reference.html` | 200 | 139,951 bytes |

All three returned HTTP 200, with byte sizes matching the files on disk.
The temporary local server was stopped after the checks.

## npm run check

Run 2026-12-02: **all 10 gates passed**.

- build: PASS
- test: PASS
- source-hygiene: PASS
- ratchet-check: PASS
- audit: PASS
- contrast-audit: PASS
- validate: PASS (V34 34.80.1, 1235 IDs, 48 reference sections, artifact 1,958,006 bytes — soft 2,000,000 / hard 2,500,000)
- checksum: PASS (verified against `index.html.sha256`)
- content-map-check: PASS (14 fragments in 7 phases + 2 linked AD references)
- inventory-check: PASS

No separate rebuild was run; the build gate inside `npm run check` itself
reproduced the same `index.html` (same size and SHA-256 as 2026-12-01).

## Context (from prior state, not re-verified here)

- Roast fixes: Round 1 990 fixed / 3 partial / 7 not fixed / 0 unknown;
  Round 2 983 fixed / 8 partial / 9 not fixed — 1,973 / 2,000 fixed in total.
- File-mode browser smoke passes 7/7 in Chrome 157; HTTP smoke cannot run
  in this VM (Chrome local-network block) and still needs a normal Chrome
  machine or CI.
- CVE-2026 rows kept, per user instruction.

## Result

Pages-ready locally: `.nojekyll` present, root `index.html` and both AD
iframe pages serve HTTP 200, and `npm run check` passes 10/10 gates.
**Not pushed, not published.**
