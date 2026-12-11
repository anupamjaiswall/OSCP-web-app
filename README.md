# 🔐 OSCP Exam OS

<!-- build-version:start -->
**V34.80.1 — exam-time, offline-first OSCP/OSCP+ methodology and decision-support app.**
<!-- build-version:end -->

An offline-first OSCP exam workspace designed to be the main reference open during the exam. The main app is generated as `index.html`; the two supplemental Active Directory references are local HTML files under `src/content/30-active-directory/`. There is no required CDN, package install, AI service, or runtime network dependency.

> Live OffSec instructions, the Exam Control Panel, and the proctor always override this offline reference.

## Open the app

- **Local first (the supported path):** download `index.html` alone and open it locally in a modern browser — since 6 Dec 2026 the single file contains everything, including the full BloodHound ACL abuse reference and AD commands quick reference (inlined as static iframe `srcdoc`, 683,550 bytes in the artifact) plus the condensed AD cheat sheet. No folder or repository download is needed. (Before 6 Dec 2026 the two full AD pages were linked iframes that needed the whole repository.)
- GitHub Pages: https://anupamjaiswall.github.io/OSCP-web-app/ (published 6 Dec 2026, Pages from `main`).
- **Hinglish version (11 Dec 2026, owner option 1):** the whole app in Roman Hinglish as a separate single file, `hinglish.html` — https://anupamjaiswall.github.io/OSCP-web-app/hinglish.html — built from the `src-hinglish/` overlay by `npm run build:hinglish`. Commands stay byte-exact English (parity-gated by `npm run hinglish-parity`); CSS/data are shared with the English build. The English app's top bar links to it ("🇮🇳 Hinglish version", relative href) and the Hinglish build links back ("English version"); offline, keep both files in the same folder so the cross-links work.

## Where things live (restructured 29 Nov 2026)

Everything is in one place, grouped by exam phase, not by version number. See [RESTRUCTURE-NOTES.md](RESTRUCTURE-NOTES.md) for the full move map.

```text
src/app/            template + shell (core-app.js is frozen under the exam freeze — no extraction/refactor before the exam — 371,094 bytes measured 30 Nov 2026, over its 335,773-byte ratchet; see src/data/quality.json artifactSizeNote)
src/features/       one folder per exam job: search, service-router, exam-stuck,
                    exam-bank, reference-find, passer-loop, reliability-preflight,
                    import-safety, tooling, strategies, ad-tools, privesc, …
                    privesc/ = Privilege Escalation — One Place (Linux + Windows,
                    same 12 steps); ad-tools/ad-hub.js = AD — One Place (12-entry
                    chain); strategies/ad-workbench.js = AD fast path, edge
                    planner, credential router, Rubeus router, failure decoder
                    (moved out of the Windows desk)
src/content/        00-start-here → 10-enumerate → 20-access → 30-active-directory
                    → 40-escalate → 50-move → 60-finish (manifest.json drives order)
src/data/           build.json, quality.json, load-order.json (single load order)
src/styles/         base.css + themes/ (paper-dusk, vintage); reference-reader comfort styles live in src/features/reference-find/reference-comfort.css, not here
tools/              build/, check/, smoke/
tmux/               install.sh + tmux config and clipboard helpers
docs/               current docs; docs/archive/ holds dated research notes
```

Start on exam day: open `index.html`, use the **Start** view — the phase hub
(Setup → Enumerate → Access → AD → Escalate → Move → Finish) and the
exam-day essentials card (credential ledger, 15-minute stuck timer, exam clock,
search, bank proof, session backup) are all one click away. No hunting across
fragments, desks, or reference pages.

## Restore OSCP tmux on Kali

Run in your graphical Kali terminal, not with `sudo bash tmux/install.sh`:

```bash
git clone https://github.com/anupamjaiswall/OSCP-web-app.git
cd OSCP-web-app
bash tmux/install.sh
bash tmux/install.sh --check

# --check performs an actual copy/readback test and restores your previous clipboard.
# On an already cloned repository: git pull --ff-only && bash tmux/install.sh
```

The installer installs `~/.tmux.conf`, `~/.tmux-theme.conf` and all the helper scripts under `~/bin/`, creates timestamped backups of existing files, and reloads any running tmux server **without killing exam panes**. Re-running is idempotent. Use `bash tmux/install.sh --no-apt --no-plugins` if dependencies and TPM are already handled. The theme uses ordinary fonts and a high-contrast amber/teal palette.

Copy: `Ctrl+A`, `[`, `v`, select, `y` (or `Enter`). Paste into desktop apps with `Ctrl+V`, or GUI terminals with `Ctrl+Shift+V`. Mouse selection copies too; `Ctrl+A`, `]` pastes tmux’s internal buffer. The installer refreshes the attached GUI environment and checks a real clipboard roundtrip, restoring the previous clipboard content. OSC52 supports remote/host clipboard copying only when the outer terminal allows it. For a Kali VM, enable guest clipboard integration if you want to paste into the host system. For Android Termux, install the companion Termux:API app.

## Persistent tmux sockets and reboot recovery

The installer configures **new tmux servers** to use `~/.local/state/tmux/` instead of `/tmp/tmux-UID/`, and stores recovery snapshots in `~/.local/share/tmux/resurrect/`. It adds `TMUX_TMPDIR="$HOME/.local/state/tmux"` to the user's Bash or Zsh startup file. Open a new terminal (or source the relevant startup file) before starting tmux. A running tmux server cannot have its socket moved in place.

**A persistent socket directory does not keep a tmux server alive through a reboot.** Reboot recovery depends on tmux-resurrect + tmux-continuum. The configuration enables 15-minute automatic snapshots and restore-on-start. Install the plugins from inside tmux with `Ctrl+A`, then capital `I` (Shift+I). Test a manual save by pressing `Ctrl+A`, releasing it, then pressing `Ctrl+S` while holding Ctrl (tmux's `prefix + C-s`); restore similarly with `Ctrl+A`, then `Ctrl+R` while holding Ctrl (`prefix + C-r`). These are Control-key chords after the prefix, not the plain uppercase `S` scrollback-save binding.

Recovery restores supported layout and shell state; it does **not** resume live processes, VPN tunnels, listeners, or every terminal application's state. Keep notes, scan output, and evidence in files under `~/oscp/`. Verify a snapshot exists before relying on reboot recovery.

## Most useful exam features

- **Global Search:** typo-tolerant search across the app and methodology.
- **Reference Find:** highlight every match, show current/total count, and navigate with Previous/Next, Enter/Shift+Enter, or F3.
- **Active Target Workspace + Next Actions:** keeps current target context and ranks a small set of relevant next steps locally.
- **Service Router:** turns discovered ports/services into a focused enumeration queue.
- **Unambiguous split panes:** `Ctrl+A` then `|` makes left/right panes (vertical divider), and `Ctrl+A` then `-` makes top/bottom panes (horizontal divider). [`tmux/tmux-splits.conf`](tmux/tmux-splits.conf) is a last-loaded override if your actual tmux bindings are reversed; examples and checks in Section 1.3.
- **Installable Night Ops tmux setup:** [tmux/install.sh](tmux/install.sh) restores the amber/teal status bar, active pane highlights, mouse selection, Ctrl+A split bindings, timestamped pane logs, and an isolated target launcher. Existing configuration files are backed up.
- **Desktop + OSC52 clipboard bridge:** [tmux/tmux-mouse.conf](tmux/tmux-mouse.conf) routes y/Y/Enter/mouse drag to [tmux/clipboard.sh](tmux/clipboard.sh) for xclip/xsel (X11), wl-copy (Wayland), or Termux:API. tmux also attempts OSC52 to reach the outer terminal across SSH. No conflicting tmux-yank plugin configuration; copied text remains in tmux’s own buffer.
- **Emergency clipboard rescue:** `tmux save-buffer - | xclip -selection clipboard` (X11), or `tmux save-buffer - | wl-copy` (Wayland). This requires a populated tmux buffer and a working local graphical display.
- **Multi-machine tmux OSCP workflow:** one session and folder per machine (standalone/AD); no global `IP` export. Start at Full Reference → **Start here** for the 60-second launch/verify/scan steps.
- **Fullscreen Full Reference reader:** unified Light/Dark theme for the entire app, including sidebar, top bar, cards, controls and Full Reference; both theme switches stay synchronized and persist locally without changing text wrapping.
- **Linux / Windows / AD Method Trees:** branch-oriented exam methodology instead of a flat command dump.
- **Privilege Escalation — One Place:** Linux and Windows in one desk, same 12 steps in the same order, OS switcher (Both / Linux only / Windows only), Copy + Ref buttons per OS, per-target progress shared with the old desks. Shortcut: `G` then `E`. Windows-only checks (Potato/token, DPAPI, named pipes, LAPS, DLL hijack, SeBackup) and Linux-only checks (sudo, SUID/caps, cron/systemd, containers, NFS) are all linked inside the same steps. The old WIN Linux / WIN Windows desks stay available as a fallback.
- **AD — One Place:** the AD chain in order (context → authenticate → visibility → graph → Kerberoast → credential reuse → one edge → Rubeus route → prove → rollback) — 12 entries, 10 checking steps mapping all 12 AD winning steps exactly once plus 2 read-only entries (Rubeus route, rollback/close) — with Copy + Ref per step and progress shared with the WIN AD desk. Edge plans (14), credential router, Rubeus router (8 routes), failure decoder and fallback toolbox live in the WIN AD detailed desk, reached from the hub. Shortcut: `G` then `D`.
- **WIN Linux / WIN Windows / WIN AD:** the original 12-step exam-time winning desks, kept as fallback / detailed desks with per-target checklists, copyable commands, deep links, and evidence banking.
- **Fresh-Eyes Reset:** structured re-enumeration when progress stalls.
- **Bank the Points:** proof/local evidence checklist before changing target state.
- **Best Tools:** Primary → Fallback → Specialist guidance plus Kali readiness checks.
- **Reliability Preflight:** one-click local checks for storage, backup round-trip, search/reference, clock health and backup freshness.
- **Online Resource Desk:** curated external references when Internet use is appropriate.
- **Reports / Session Safety:** evidence tracking, recovery snapshots, secret-free/encrypted backups, and report workflow.

## Useful shortcuts

- `Ctrl/Cmd + K` — global search
- `G` then `E` — Privilege Escalation — One Place
- `G` then `D` — AD — One Place
- `Alt + J` — context-aware Next Actions
- `Alt + B` — Bank the Points
- In Reference Find: `Enter` / `F3` = next, `Shift + Enter` / `Shift + F3` = previous

## Exam safety

- Keep flags, credentials, hashes, tickets, dumps, and screenshots local unless you have a specific safe reason to use an external service.
- Secret-free exports warn when credential-shaped material is detected in free-text notes/report fields.
- Bank point-bearing evidence as soon as you obtain it.
- Export a backup periodically and keep it outside the browser profile.
- Re-read the current OffSec exam guide before the exam; this repository is a dated offline reference, not the authority.

## Build and check (`npm run check`)

**Node.js 22+** for build, Node tests, and the browser smoke gates (the
smoke gates use the global `WebSocket` client, which only exists in Node
22+ — `browser-smoke.mjs` fails fast with a clear message on older Node).
`package.json` engines is `>=22` and CI uses Node 22.

```bash
npm run build
npm run check
npm run browser-smoke
npm run reference-find-smoke
npm run passer-loop-smoke
npm run tooling-smoke
npm run reliability-smoke
npm run import-safety-smoke
npm run session-lifecycle-smoke
npm run checksum
```

`npm run build` regenerates `index.html` and synchronizes the README version line from `src/data/build.json`.

`npm run check` runs `tools/check/run-check.mjs`, which runs all 12 gates
independently and reports every result even when an earlier gate fails
(build, test, source-hygiene, ratchet-check, audit, contrast-audit,
validate, checksum, content-map-check, inventory-check, hinglish-parity, build-hinglish — see `docs/ARCHITECTURE.md`
§ Audit policy for what each gate does; the full gate list is the
`check` script in `package.json`). It fails on the soft size budget, on
any ratchet regression, and on a missing or mismatched `index.html.sha256`.
As of 6 Dec 2026 it passes: 10/10 gates (the owner decisions of 30 Nov 2026 and 6 Dec 2026 raised the limits; artifact 2,659,874
bytes is under the 2,700,000-byte soft limit) — see `docs/KNOWN-LIMITATIONS.md`.

**Tests are Node-only by default:** `npm test` runs the Node suites (`tests/*.mjs`, including the vm harness `tests/vm-harness.mjs`); it does not open a browser. The browser gates are `npm run test:browser` (all 8 smoke gates, incl. hinglish-smoke) and the tmux runtime gate is `npm run tmux-runtime` (`bash tests/tmux-runtime.sh`).

**Browser smoke was NOT run in this VM** (no Chrome/Chromium here). `npm run test:browser` must run on Chrome/CI before any release; record the run (date, machine, Node, Chrome versions) and never claim it passed here. Node checks exit 0 here (`npm test` 16/16 suites, `npm run check` 10/10 gates, 1 Dec 2026); browser/tmux gates are not run here.

**Size freeze — bytes, not characters:** the artifact budget is soft 2,700,000 bytes (failing gate in `validate.mjs`) / hard 3,000,000 bytes (`build.mjs` throws past it) — raised from 1,500,000 / 1,750,000 by owner decision 30 Nov 2026, and from 2,000,000 / 2,500,000 by owner decision 6 Dec 2026 (AD inline: "do it then, however it works"). All sizes are bytes (`Buffer.byteLength`); a character count understates the budget. Every addition needs a compensating saving, recorded in `src/data/quality.json artifactSizeNote`.

**Themes:** `src/features/reference-find/reference-comfort.css` is NOT a theme — it holds reference-reader comfort styles only. The themes are paper, parchment, and dusk (plus the dark default).

## Essential docs

- [Exam preflight](docs/EXAM-PREFLIGHT.md)
- [Known limitations](docs/KNOWN-LIMITATIONS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Release process](docs/RELEASE-PROCESS.md)
- [Changelog](CHANGELOG.md)

## License

See [LICENSE](LICENSE). The repository currently does not grant an open-source reuse license.
