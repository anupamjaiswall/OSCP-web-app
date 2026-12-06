# Release and Tag Discipline

Stable tags should mark a tested exam artifact, not every micro-batch.

## sync-generated is dead while the build is red (roast #785, 30 Nov 2026)

The `sync-generated` CI job (`needs: verify`, push to `main` only) runs
`npm run build`, which throws on the soft limit — so the documented
mechanism that keeps generated artifacts committed cannot operate right
now. Generated artifacts are manually synced until the size overrun is
fixed: rebuild locally (`npm run build`), commit `index.html`,
`index.html.sha256`, `build-manifest.json`, `src/data/build-report.json`
and `README.md` together. The PR stale-artifact gate is the only guard in
the meantime. Remove this note when `npm run check` passes again.

## Dependabot PRs while the build is red (roast #794, 30 Nov 2026)

Dependabot is enabled (weekly, grouped) and the verify job fails on every
PR while the build throws, for reasons unrelated to the dependency bump.
Dependabot PRs are therefore exempt from the verify gate until the build
is green: merge them on the smoke/link checks only (the `test:browser`,
`validate-links` and tmux steps, which run with `if: always()`), and do
not block them on the red build. The exemption lapses when `npm run check`
passes again.

## Version spellings (roast #795)

Three spellings coexist; the mapping is: `build.json` `version` is the
bare version (`34.80.1`); `label` is the bare major (`V34`); CHANGELOG
headers, README and ROADMAP use the full `V` form (`V34.80.1`). `validate.mjs`
checks the CHANGELOG head *version* against `build.json`'s version (a
date mismatch is only a warning) — a version mismatch between the
CHANGELOG head and `build.json` fails validation.

## Stable release checklist
1. Run `npm run ratchet` after any reduction in legacy-core size or audited `innerHTML` assignments; it may lower limits, never raise them.
2. `main` passes `npm run check` and all required Chromium gates, including lifecycle/import safety.
3. Run `npm run checksum` and record the SHA-256.
4. Confirm build metadata, package version, README version, changelog entry and generated artifact agree.
5. Review `docs/KNOWN-LIMITATIONS.md`, `ROADMAP.md` and `docs/IMPORT-SAFETY.md`.
6. Perform the manual cold/offline preflight in `docs/EXAM-PREFLIGHT.md`.
7. Tag the exact tested generated-artifact commit as `vMAJOR.MINOR.PATCH`.
8. Release notes summarize exam-facing changes and include the generated `index.html` checksum.

## GitHub Actions supply-chain pins

The workflow uses immutable SHAs with human-readable release comments. Verified on 2026-10-03 against GitHub tag refs:

- `actions/checkout@v7.0.1` → `3d3c42e5aac5ba805825da76410c181273ba90b1`
- `actions/setup-node@v7.1.0` → `949feb2413d6458794dcd2491c4babbbce0c15c1`

Dependabot is enabled for GitHub Actions so version comments and SHA pins can be reviewed together when upstream releases change.

## Policy
- Do not tag while CI is still auto-syncing a different generated artifact commit.
- Tag the final generated-artifact commit, not the preceding source-only commit.
- Quality ratchets are downward-only. A feature that needs more legacy core or more audited `innerHTML` must first extract/migrate code rather than raise the cap.
- Release only a version you would actually take into the exam.

## Waiver process (roast #691)

A gate that cannot pass on the day of a release is waived, never silently
skipped or edited out. A waiver is a short dated entry in
`docs/KNOWN-LIMITATIONS.md` naming:

1. **The gate** — the exact failing check (`npm run check` step, smoke
   name, or ratchet key) and the failure text.
2. **The reason** — why it cannot pass now (e.g. artifact over the hard
   size budget pending a content cut; a browser gate that cannot run in
   this VM).
3. **The owner decision** — who decided to ship anyway, and the date.
4. **The expiry** — the next review point (a version, a date, or "before
   the next tag"), after which the waiver lapses and the gate must pass
   or be re-waived.

A waiver never changes the gate itself: do not raise a ratchet, delete a
check, or lower a threshold to make CI green. The failing gate stays red
in CI; the waiver is the record that the red was seen, owned, and
time-boxed. `npm run check` has no waiver flag by design.
