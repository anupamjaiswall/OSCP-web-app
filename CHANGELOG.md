# Changelog

## Reference index + find-bar minimise (19 Dec 2026, at the user's request)
- The user said: "left menu and upper pop up ko bi minimise karna hai, search wale popup ko" (screenshot of Full Reference). (1) The left Reference index gains a "− Minimise" / "− Chhota karo" toggle in its header that collapses the 260px panel to a 46px slim rail holding only a vertical "+ Index" / "+ Index dikhao" restore toggle, so the article column grows (measured at 1440px: 877px -> 1091px); restoring brings back filter, Collapse/Expand all, quick jumps and the 241-section list exactly, filter state untouched. Preference persists across reloads (`oscp:ref-index-minimised:v1`, pre-paint); on narrow widths the Sections overlay opens as the same 52px rail while minimised. (2) The FIND IN PAGE bar gains a "− Minimise" / "− Chhota karo" toggle at its end that collapses it to a slim strip holding only "+ Find in page" / "+ Dhoondho dikhao" (48px -> 36px at 1440px); query, highlights and match count are preserved because controls are only hidden. Preference persists (`oscp:ref-find-minimised:v1`, pre-paint); pressing F3 or invoking find focus while minimised restores the bar and focuses the input instead of searching invisibly. Section selector, Pin and Solo are untouched. Also fixed while there: the find bar overflowed the page at intermediate widths (~1024px, pre-existing, worsened by the new toggle) — it now uses the two-row layout at <=1280px, and the match count ellipsises instead of forcing the bar wide. Single dCode-style paper theme unchanged; Aa/high-contrast kept. No content/command/methodology change; commands byte-exact.
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered the minimise controls): maxTotalJsBytes 917585->920302, maxTotalCssBytes 222352->225346, maxTemplateBytes 168041->168524, maxIdCount 1041->1042, maxArtifactBytes 2546853->2551721 (148279 under soft, 448279 under hard). Built `index.html` 2551721 bytes, SHA-256 `1ceb9c044fb23a8a73f9264d7cb9f9ce942932d787fedb8a89e2c90bcdbdd224`; `hinglish.html` 2606131 bytes, SHA-256 `c64fdb1c1561639ab325ed5ea3cad471476c586c90610ac90dcf49c6b4bc7cba`. Verification: `npm run check` 12/12 gates PASS (14/14 suites, 190 tests, 2,484 assertions; Hinglish parity 48 files 0 failures); browser smokes file 7/7 and http-proxy 7/7 (Hinglish self-tests 204/204); headless-Chrome probes both builds at 1440/1024/800/390px (minimise/restore both controls, persistence across real reload, F3 restore+focus with query/count preserved, focus retained on toggles, 241 sections intact, no horizontal overflow) with before/after screenshots; element-level contrast probe 0 text below WCAG AA on Full Reference expanded and minimised in both builds at all four widths; OSCP-rules re-check in `OSCP-RULES.md`.

## Sidebar + reference toolbar minimise (19 Dec 2026, at the user's request)
- The user said: "give hamburger option to minimise side menus, and that reference upper popup", confirmed "Sidebar + Reference upar wali toolbar dono minimise". (1) The top-bar hamburger Menu button now shows at every width: above 900px it minimises the sidebar away so content expands (measured at 1440px: main column 1193px -> 1425px), toggling again restores it, and the preference persists across reloads (`oscp:nav-minimised:v1`, applied pre-paint so no flash); at <=900px the existing overlay behaviour is unchanged (Menu/Esc/click-outside/navigation close, focus trap, aria-expanded = sidebar visible in both modes, labels in English/Hinglish). (2) The Full Reference upper toolbar gains a "− Minimise toolbar" / "− Toolbar chhota karo" toggle that collapses it to a slim 50px strip holding only "+ Show toolbar" / "+ Toolbar dikhao" (from 79px at 1440px, 127px at 800px), preference persisted (`oscp:ref-toolbar-minimised:v1`, pre-paint); restoring brings back Sections/Full screen/Exit fully working and the left-index state is untouched (Sections toggle probe-verified at 800px after restore). Single dCode-style paper theme unchanged; Aa/high-contrast kept. No content/command/methodology change; commands byte-exact.
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered the minimise controls): maxTotalJsBytes 915125->917585, maxTotalCssBytes 221224->222352, maxTemplateBytes 167645->168041, maxBaseCssBytes 44553->44961, maxIdCount 1039->1041, maxArtifactBytes 2544098->2546853 (153147 under soft, 453147 under hard). Built `index.html` 2546853 bytes, SHA-256 `39652a70248e252ad4bd312b117ac5fbd5550fd6f29583b49b3fa42e8f4ab1d9`; `hinglish.html` 2601230 bytes, SHA-256 `2e82fbf4f3576ce409b127bae81d68b86e6b2253301bc0f0f35defd40f8c3e11`. Verification: headless-Chrome probes both builds at 1440/800/640px (sidebar expanded/minimised, persistence across reload, narrow overlay + Esc close, reference toolbar expanded/minimised/restored, Sections after restore) and 200% zoom, no horizontal overflow; screenshots sidebar + reference toolbar before/after at 1440/800px both builds; element-level contrast probe 0 text below WCAG AA on Start and Full Reference (incl. minimised states) in both builds; OSCP-rules re-check in `OSCP-RULES.md`.

## Aged-paper reference look (19 Dec 2026, at the user's request)
- The user said: "aisi theme chahiyye mujhe aur vo paper style hi https://www.dcode.fr/en". The single Parchment look was restyled to that aged-paper reference feel, recreated generically (no logo, torn-parchment artwork, icons or content copied): flat pale cream page `#f8efd3`, lighter centre sheet, cream inner panels `#fcf8ea`, tan heading bars `#ece2c3`/`#ecddac`, hairline pale-tan borders, thin brown top rule; headings in system serif (Georgia/Times, offline-safe) small-caps bold olive-brown `#694f10` (H1 24px, card/reference H2 16px on full-width tan bars); body stays system sans near-black at the existing exam-readable sizes; links bold red `#c60000`, underline on hover/focus only; flat square panels (2px radius, no card shadows), denser 10-12px padding/gaps; buttons pale cream `#f8efd4` with khaki border and 5px radius, primary uppercase olive text (accent darkened to `#6e6c02` so it measures 4.80:1 on cream, WCAG AA); inputs white with grey-tan borders, form labels serif small-caps dark red `#900c00`; tables/code/dialogs/toast/search/print and the AD/BloodHound embeds restyled to match in both builds. Functional layout unchanged (sidebar, top bar, wide content, code blocks); still a single theme with no modes/picker; Aa readability and high-contrast accessibility kept working. No content/command/methodology change; commands byte-exact.
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered this look): maxTotalCssBytes 208300->221224, maxThemeBytes 73969->86952, maxBaseCssBytes banked down 44612->44553, maxArtifactBytes 2529798->2544098 (155902 under soft, 455902 under hard). Built `index.html` 2544098 bytes, SHA-256 `6b0a2a79f45c014265efeca4e07513bf8df95e6b9d0880b00ec69f08f2609783`; `hinglish.html` 2598455 bytes, SHA-256 `a1078d035dac20c30417697a257562f7be5dcb7ecc48607a8674b34ad4fbc898`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,473 assertions; hinglish-parity 48 files 0 failures; contrast-audit 21 pairs PASS), browser smokes file 7/7 and http-proxy 7/7 (Hinglish self-tests 204/204; one http-proxy ECONNRESET flake on first attempt, passed on rerun), element-level contrast probe 0 text below WCAG AA on Start and both AD iframes in both builds (3,377 English / 3,365 Hinglish elements), no horizontal overflow at 1440/800/640px or 200% zoom, screenshots Start/Reference/BloodHound at 1440/800px both builds before/after; OSCP-rules re-check in `OSCP-RULES.md`.

## Parchment theme audit pass (19 Dec 2026, at the user's request)
- The user said: "give 1 lacs points to make theme better and work on it". 100,000 genuine unique points for one theme would be padding/duplicates, so the deepest honest audit was done instead: all 28 views, dialogs, search, print, 1440/800/640px, 200% zoom, element-level WCAG AA contrast probes (main document + both AD iframes) and a full theme-CSS read. Genuine total: 110 points — 40 fix-now, 55 already-good, 12 subjective-deferred, 3 conflicts with single-Parchment/settled decisions. Audit document delivered separately.
- Implemented (both builds, commands byte-exact): BloodHound ACL iframe contrast fixed (374 of 1,445 visible text elements were below AA — cyan flags/options 1.55-1.78:1, comments 2.0:1, vars/tags/links/chips darkened to Parchment-safe values; now 0 below AA) and AD Commands iframe (14 of 1,102 below AA — credit/tagline/labels; now 0). Reference comfort layers warmed (298 hardcoded cool teal/green hex values rotated to warm parchment equivalents; reference index quick buttons and tag links no longer pale blue/teal; nav section labels and comfort muted darkened back above AA). Inputs now overlay background for field affordance, checkboxes/radios 20px brass accent, select min-height 40px, reference index count one line, index link padding up, breadcrumb min-height 32px, workspace empty state dashed, disabled text darkened above AA, scrollbar thumb darker, Windows forced-colors support, legacy violet and high-contrast greys warmed, stale cool inline border removed. No content/command/methodology change; no theme modes returned.
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered the theme audit pass): maxTotalCssBytes 207530->208300, maxThemeBytes 73008->73969, maxTemplateBytes 167634->167645, maxArtifactBytes 2528376->2529798 (still below the pre-Parchment 2550278). Built `index.html` 2529798 bytes, SHA-256 `9eead231b4a610b497fde5448269d5e74e59ec334f07f2c87e97584353a0c1c1`; `hinglish.html` 2584155 bytes, SHA-256 `54cd7b99586d9b6ea1319bb9bc48a4dea989e18d9076320983a614146dd8e4a2`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,473 assertions; hinglish-parity 48 files 0 failures; contrast-audit 21 pairs PASS), browser smokes file 7/7 and http-proxy 7/7 (Hinglish self-tests 204/204), contrast probes 0 text below AA on Start and both AD iframes in both builds, screenshots before/after 1440/800px; OSCP-rules re-check in `OSCP-RULES.md`.

## Single warm Parchment look (19 Dec 2026, at the user's request)
- The user said: "instead of 3 mode, give only paper like look to the website, as it was previous", confirmed "Parchment wala warm paper look rakho". The Parchment/Paper/Dusk theme modes, top-bar and sidebar pickers, hidden theme buttons, reader theme button, `window.OSCP_THEME` API and Paper/Dusk palettes were removed from both builds; the app now always renders warm Parchment, AD quick-reference and BloodHound ACL embeds included. Stale saved theme values (`oscp:reference-theme:v1` = day/night) are deleted pre-paint and ignored, `prefers-color-scheme: dark` no longer changes the look, and forcing a stale `data-theme` value changes no computed style (full Parchment tokens also live in base `:root`). No hidden switcher remains; this supersedes the earlier pure-OLED-black dark-theme decision. Aa readability controls and the high-contrast accessibility option are kept (high contrast strengthens Parchment text/borders; it is not a second theme). Theme CSS renamed: `paper-dusk.css` -> `parchment-system.css`, `vintage-coverage.css` -> `parchment-palette.css`. No content/command/methodology change; commands byte-exact.
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered single Parchment): maxThemeBytes 88928->73008, maxTotalCssBytes 222920->207530, maxTotalJsBytes 919093->915125, maxIdCount 1043->1039, maxArtifactBytes 2550278->2528376 (maxBaseCssBytes 43798->44613 for the full-token `:root` block). Built `index.html` 2528376 bytes, SHA-256 `d3e4b0a23bfae29e00a1ca6a4f9b046c14b2e68b0f7f68cd127bc0d7908b2be2`; `hinglish.html` 2582733 bytes, SHA-256 `f120ff6d1ba4477b3f6bf0570afb489ec27402d29e2b5c10e977f1eddc67ea8f`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,473 assertions; hinglish-parity 48 files 0 failures; contrast-audit 21 Parchment pairs PASS), browser smokes file 7/7 and http-proxy 7/7 (Hinglish self-tests 204/204), stale day/night + prefers-dark probes render Parchment with the stored key dropped in both builds, Start contrast probe 0 text elements below WCAG AA in both builds, screenshots Start/BloodHound/Reference at 1440/800px both builds; OSCP-rules re-check in `OSCP-RULES.md`.

## 1000-list audit — valid batch (19 Dec 2026, at the user's request)
- The user said: "Bugs ke baad 1000 list audit karke valid fix karo". All 1000 points of the pasted theme/UI list audited against current source after PR #46. Honest counts: 325 already done, 35 false premise, 20 conflict with settled decisions (incl. points 7/8/856/857 charcoal instead of pure OLED black `#000000` — not implemented), 251 parked new features (exam freeze), 310 subjective redesign taste/deferred, 50 valid implemented in this batch, 9 valid deferred (copy-button header strip, disabled-reason tooltips, 32px icon-button unification, input error/warning message pattern, numeric table alignment, table captions, status-vocabulary unification). Not 1000/1000. Full classification delivered as a separate audit document.
- Implemented (both builds, commands byte-exact): accent-active + text-disabled tokens per theme, disabled state no longer opacity-only, input borders stronger than card borders, toast severity bar only on warnings + plain "!" icon + Esc dismiss, placeholder solid/non-italic, chip borders visible, active tab underline+weight, high-contrast 2px borders and light-theme high-contrast fix (muted was near-white on light), light backdrop alpha .45->.62, BloodHound code-comment contrast 4.21:1 fixed, print URLs after external links + buttons hidden + break rules + table borders + details expanded for print, sticky offsets/scroll-padding driven by `--topbar-h`, search-clear 32px, emoji removed from Start buttons, search hint "Ctrl+K / /", Esc clears search, nav labels one line with tooltip only when truncated, overlay sidebar scrim + focus trap, Scope & Rule Guard visible in simple mode, hero compaction under 700px height, no translateY on active, monospace IP/host inputs, sticky first column on wide tables, Alt+1 as `<kbd>`, aria-pressed on reading-size/density/guide/focus toggles, pre-paint theme script (no flash), `100dvh` heights, progress bar transform instead of width, roving tabindex + arrow keys on exam index tabs.
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision): maxCoreAppBytes 304466->304865, maxTotalJsBytes 916471->919093, maxTotalCssBytes 221080->222920, maxTemplateBytes 168539->168820, maxThemeBytes 88507->88928, maxBaseCssBytes 43096->43798, maxBaseLayersCssBytes 42879->43069, maxArtifactBytes 2545804->2550278; limits unchanged (149722 under soft, 449722 under hard). Built `index.html` 2550278 bytes, SHA-256 `5abda2fc0c76a5f8108248d0d211d9a9619d63ed3232ec481f84fc84`; `hinglish.html` 2604667 bytes, SHA-256 `8fb5c42bafa487e85ed8f91128495a2e384a622b8b9ddea7a8cdf9b7e265a862`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,493 assertions; hinglish-parity 48 files 0 failures; contrast-audit PASS), rendered contrast probe 0 text below WCAG AA on Start in all themes both builds, screenshots 1440/800/640px, browser smokes file 7/7 and http-proxy 7/7; OSCP-rules re-check in `OSCP-RULES.md`.

## Design-review bug fixes (19 Dec 2026, at the user's request)
- The user pasted a 38-point design review and chose: "Bugs wale points fix karke push karo" — fix the bug points and push. Only bug points 1-6 fixed; no redesign, pure OLED black `#000000` and the PR #44/#45 design system/mint unchanged. (1) Spaced prose digits ("2 0 min", "4 4 5"): root cause was not per-digit spans (none exist) but body `font-variant-emoji:emoji`, which forced digits into the emoji font at double width (measured "20" 39.9px -> 18.3px at 16px); removed. (2) Body `font-variant-numeric:tabular-nums` removed from prose in `base.css`/`paper-dusk.css`; tabular kept/scoped to code, tables, timers/clocks, metrics/scores. (3) 800px top bar: three rows/158px with "No target" orphaned -> two rows/109px, target + search share row two (1440px one row and 640px layout unchanged). (4) 800px Start hero 568px with empty block (column-direction `flex-basis:480px` became height) -> 181px, chips directly under the text. (5) Backup-reminder toast no longer overlays bottom-right content: in-flow banner strip under the top bar, still `role=alert`, Export action and dismiss kept (probe-verified both builds); stale "Reliability Center" labels renamed to "Open Session backup" / "Session backup kholo" everywhere user-facing (that view was removed 13 Dec; readiness/backup functionality untouched). (6) Exam-day readiness restructured from jumbled inline chips/buttons to a checklist: one row per item — status chip (✓ PASS / ? CHECK / ✗ FIX), label, aligned action button; header row carries timestamp + Session backup button. Mirrored in Hinglish (PASS/FIX KARO/CHECK KARO, commands byte-exact; parity 48 files, 0 failures).
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered the bug fixes): maxTotalCssBytes 220346->221080, maxThemeBytes 87595->88507, maxArtifactBytes 2544835->2545804, maxBaseCssBytes banked down 43274->43096; limits unchanged (154196 under soft, 454196 under hard). Built `index.html` 2545804 bytes, SHA-256 `2c7bf39949904729eeecbdf69c5444b5d111d9a9619d63ed3232ec481f84fc84`; `hinglish.html` 2600193 bytes, SHA-256 `e3aab2726484b0812ae3336fb2990fc6db94eb1d527dc7fb70d410ef768a4317`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,493 assertions; hinglish-parity 48 files 0 failures; contrast-audit 66 pairs PASS), rendered contrast probe 0 text elements below WCAG AA on Start in Parchment/Paper/Dusk in both builds (296 text elements each), browser smokes file 7/7 and http-proxy 7/7 (Hinglish self-tests 204/204), screenshots before/after at 1440/800/640px all themes both builds; OSCP-rules hard gate re-check logged in `OSCP-RULES.md` (presentation only, no exam-rule surface touched).

## All themes made good (17 Dec 2026, at the user's request)
- The user said "sari theme ko accha karo" — make all the themes good. Light themes were the largest deferred item from the 1000-point audit. The design system is now shared by all three themes through tokens (`html[data-theme]` system rules in `paper-dusk.css`, one full token palette per theme): Parchment is a warm vellum theme (cream surfaces `#fbf5e2` on `#f1e7cb`, brass primary `#7c5510`, rust links `#8a3b12`, double-rule hero frame, brass heading ticks, warm soft shadow) and Light/paper a cool white theme (white panels on `#e8edf3`, deep-green primary `#0b7a55`, blue links `#1d5fa8`, soft card shadow), with the same one-row shell, sidebar phase markers, component states, type scale, code-block treatment, callouts/tables/dialogs/command palette and focus geometry as Dark. Semantic roles are identical in every theme: accent = primary action + current location, link colour separate, good/warn/bad reserved for real state, muted phase markers. Dark is unchanged — settled OLED black `#000000` kept exactly; only a mobile hero clipping defect (present in all themes) was fixed in the shared responsive tier. The visible top-bar theme picker now also syncs on programmatic theme changes, so it can never disagree with the active theme. Duplicated per-theme component CSS was deleted (`vintage-coverage.css` rewritten to tokens + vintage flourishes), so the app got smaller. No content/command/methodology change; commands byte-exact; Hinglish parity 48 files, 0 failures.
- Audit document updated honestly: 15 light-theme/system points newly fixed (285, 951, 975-983, 988, 991, 995, 1000) — 470 of 1000 explicitly fixed and verified, 530 partially addressed or deferred. Contrast probe (alpha-compositing, 25 views): 0 text elements below WCAG AA in every theme in both builds (index.html parchment 8,266 / paper 8,226 / dusk 8,216 elements; hinglish.html 8,169 per theme; main document only, inlined AD iframe pages excluded). Screenshot critique rounds per light theme: before, round 1 (system generalised), round 2 (teal heading/button specificity fixed), round 3 (dialogs/palette/help, mobile hero).
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered all themes made good): maxTotalCssBytes 243852->220346, maxThemeBytes 111101->87595, maxTotalJsBytes 916307->916471 (+164 picker-sync JS), maxArtifactBytes 2565267->2544835; limits unchanged (155165 under soft, 455165 under hard). Built `index.html` 2544835 bytes, SHA-256 `28d904bb7647f4300c0ce3f0585a67b44d8a2afd26f31dd810882ac3419c46b1`; `hinglish.html` 2599224 bytes, SHA-256 `d3e0a0b84987b9955b1f0d546a6c4891fb24a9d17a423dd6131e970869c79623`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,493 assertions; hinglish-parity 48 files 0 failures; contrast-audit PASS), browser smokes file 7/7 and http-proxy 7/7 (Hinglish self-tests 204/204); presentation only, no exam-rule surface touched.

## 1000-point designer audit fix (17 Dec 2026, at the user's request)
- The user said "abhi bhi accha nhi lag rha, as a designer 1000 points feedback do phir fix karo" — his verdict on the same-day war-room redesign. A 1000-point designer audit was written first (all 28 views screenshotted at 1440/1100/390px dark and 1440px light, plus full CSS read; delivered to the user as a separate document), then fixed as one design system rather than 1000 disconnected tweaks: flat surfaces on the settled pure OLED black `#000000` (panel `#0a0b0e`, panel2 `#12141a`, sunk `#050607`, overlay `#171a21`, borders `#22262f`/`#333945`); mint `#34d399` restricted to primary action + current location, steel-blue `#8fb8e8` links, success `#7ee2a0`, warn/bad reserved for real state, muted phase markers distinct from warn/bad semantics; no glow, dot-grid, ambient washes, glossy gradients or fake terminal traffic lights; type tokens 11.5-32px, weights 400-800 only, mono reserved for literal data; radius system 8/10/12/16; one-row grouped top bar (brand first, STUCK+BANK adjacent, meta demoted, max two rows responsive); SVG line icons replacing emoji in sidebar nav; visible search input + example chips in Search view; backup toast with warn semantics, action and dismiss; component `:active`/`:disabled`/single focus ring states; unified callout/table/dialog/palette systems; work strip hidden on reference/clock/settings/search; single active nav item. Light themes: defect fixes only (primary/good/bad distinguishable), no light redesign. No content/command/methodology change; commands byte-exact; Hinglish parity 48 files, 0 failures.
- Honest fix count from the audit document: 455 of 1000 points explicitly fixed and verified; 545 partially addressed by the system pass or deferred (largest: light-theme redesign, syntax/placeholder highlighting needing JS tokenising, logic-backed visuals, emoji/ALL-CAPS inside reference content). Screenshot critique rounds: before (168 dark + 56 light shots), after round 1 (hero measure collapse found and fixed — `ch` units replaced with px), round 2 (single active nav, work-strip occlusion, mobile top-bar rows), round 3 (reference/mobile verified).
- Measured re-baseline (dated note in `src/data/quality.json`, owner decision: user ordered audit + fix): maxTotalCssBytes 189991->243852, maxThemeBytes 99261->111101, maxBaseCssBytes 23708->43274, maxBaseLayersCssBytes 29906->42879, maxTemplateBytes 152885->168539, maxCoreAppBytes 301305->304466, maxTotalJsBytes 913146->916307, maxIdCount 1038->1043, maxArtifactBytes 2495677->2565267; limits unchanged (134733 under soft, 434733 under hard). Built `index.html` 2565267 bytes, SHA-256 `21ba2d07f10ac453cd197968a1b5423e668f050e461327749a05b3a0e8408a2d`; `hinglish.html` 2619656 bytes, SHA-256 `ef109d2ed01ddfdca039444bbcf9bfe8a1195f686753f14d578bcb48ed4fa9ec`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,493 assertions), browser smokes file 7/7 and http-proxy 7/7 (Hinglish self-tests 204/204), contrast-audit gate PASS; OSCP-rules hard gate unchanged (presentation only, no exam-rule surface touched).

## War-room redesign (17 Dec 2026, at the user's request)
- The user said "abhi bhi nhi accha lag rha, graphics designer ki tarah socho aur acce se web application ko banao" — his verdict on the 16 Dec calm premium finish. Full visual identity, dusk theme only, on the settled pure OLED black base: page background stays exactly `#000000`, body text `#d6d8db` / muted `#a8adb4` unchanged. Signature mint-green accent `#34d399` (from the shield brand mark, now an inline SVG logo with mono wordmark) carries primary buttons (gradient, dark ink), links, active nav, focus rings and progress; phase colour-coding used only as markers (Setup violet, Enumerate cyan, Access amber, AD purple, Escalate rose, Move teal, Finish green) on sidebar phase labels and journey step cards; mono eyebrow labels/chips/stats; hero banners with dot grid and green/violet glow; layered gradient surfaces with directional light; terminal code blocks (traffic-light header, mono, ghost copy button); green-tinted inline code; compact top bar at <=1600px; reference reader, dialogs, command palette, tables, work strip and scrollbars restyled to match; AD Commands accent aligned in both builds. No layout restructuring, no content/command/methodology change, no external assets or web fonts; light themes untouched; transitions colour/transform only, respecting `prefers-reduced-motion`.
- CSS is shared between builds (not in the Hinglish overlay); template brand/phase markup and AD-page style blocks mirrored in `src-hinglish/` (parity 48 files, 0 failures). Measured re-baseline (dated note in `src/data/quality.json`): maxTotalCssBytes 175699->189991, maxThemeBytes 84969->99261, maxTemplateBytes 152407->152885, maxArtifactBytes 2482209->2495677; limits unchanged (204323 under soft, 504323 under hard). Built `index.html` 2495677 bytes, SHA-256 `990ad3bc53db079cee64e1a32a57e7acd509f5b561e83c99667fc756ff860447`; `hinglish.html` 2549967 bytes, SHA-256 `e37a80829a677a30929ddd567fb911e45315b88785bc6fd34be5a6cfc284190b`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,492 assertions), contrast probe 0 text elements below WCAG AA across 28 views in each build (6,818 elements per build), browser smokes file 7/7 and http-proxy 7/7; OSCP-rules hard gate recorded in `OSCP-RULES.md`.

## Calm premium finish (16 Dec 2026, at the user's request)
- The user said "the appllication is not lookin that good, make it look better" — his verdict on the 14 Dec metallic body style. The brushed-gunmetal layer is replaced, dusk theme only, on the settled pure OLED black base: page background stays exactly `#000000`, body text `#d6d8db` / muted `#a8adb4` unchanged; panels/cards/dialogs now sit a shade above black (`#0c0d10`/`#14161b`, subtle vertical gradient) with a soft shadow and hairline borders (`--line` `#3d4046`->`#2e3138`) so separation no longer depends on bright outlines alone; brand and hero headings are solid near-white (steel sheen removed); one steel-blue accent `#8fb8e8` carries links, active nav (tinted pill), tabs/signals and a filled primary button (dark ink), good/bad buttons tinted; consistent radius rhythm (cards 14px, nested 12px, buttons/inputs 9px, chips pill), roomier spacing (main 26/28px, card padding 20px, grid gap 16px), type hierarchy (hero 32px/760, card headings 19/16px, uppercase section labels), blurred translucent top bar, ghost code blocks (`#060708`) with quiet copy buttons, reference details/tables/blockquotes restyled to match, thin dark scrollbars, colour-only transitions respecting `prefers-reduced-motion`. Inlined AD pages (BloodHound ACL, AD Commands) matching in both builds. No layout restructuring, no content/command/methodology change, no external assets or web fonts; light themes untouched.
- Also fixed in this batch: stale "not yet published" wording for the 14 Dec SeManageVolume/RunasCs work (published PR #40) in this changelog, `OSCP-RULES.md` and `src/data/quality.json`.
- CSS is shared between builds (not in the Hinglish overlay); AD-page style blocks mirrored in `src-hinglish/` (parity 48 files, 0 failures). Measured re-baseline (dated note in `src/data/quality.json`): maxTotalCssBytes 170339->175699, maxThemeBytes 79609->84969, maxArtifactBytes 2477516->2482209; limits unchanged (217791 under soft, 517791 under hard). Built `index.html` 2482209 bytes, SHA-256 `8ecbe27abb2bad4a059fe0cbfbf1c23c2a698346e9c2de26184dd543f88ca802`; `hinglish.html` 2536499 bytes, SHA-256 `11dd2df0150bb63933851b22d448722bc63d762a459fe60ed045745d79dc6b18`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,492 assertions), contrast probe 0 text elements below WCAG AA across 28 views in each build, browser smokes file 7/7 and http-proxy 7/7 (one history-restore flake on first http-proxy attempt, passed on rerun); OSCP-rules hard gate recorded in `OSCP-RULES.md`.

## Metallic body style (14 Dec 2026, at the user's request)
- The user said "add some metalic body style in the application". Brushed-gunmetal treatment on the settled OLED black base, dusk theme only: page background stays exactly `#000000`, body text stays `#d6d8db`; panels/cards/sidebar/top bar/dialogs get a near-black steel gradient (`linear-gradient(180deg,#17181b,#0a0a0b 52%,#101113)`) with a 1px machined top highlight (`inset 0 1px 0 rgba(214,219,226,.14)`), buttons/chips/nav-active a brushed gradient (`#22242a`->`#121316`->`#1a1c20`, brighter on hover), brand and hero headings a steel sheen (`#f2f3f5`->`#8f959e`->`#d7dade`, background-clip:text with solid fallback, print resets to black), reference details/table-head/blockquotes and the inlined AD pages (BloodHound ACL, AD Commands) matching metallic edges, code/pre background stays `#000000`, metallic scrollbar thumb. Static sheen only: no animation, no external images/fonts, no layout or content change. Light themes untouched — parchment keeps brass/vellum, paper keeps blue/white; a pale-steel variant would fight both identities.
- CSS is shared between builds (not in the Hinglish overlay); AD-page style blocks mirrored in `src-hinglish/` (parity 48 files, 0 failures). Measured re-baseline (dated note in `src/data/quality.json`): maxTotalCssBytes 166856->170339, maxThemeBytes 76126->79609, maxArtifactBytes 2473159->2477516; limits unchanged (222484 under soft, 522484 under hard). Built `index.html` 2477516 bytes, SHA-256 `fa5a7ffdf55271db6e6bff39bde823f3ae2e7b1fb9b862aa51afeb665f75ab9a`; `hinglish.html` 2531806 bytes, SHA-256 `99699cc3b5a550cbad548a9c280d6f3330d8b45372e49f7c284891e7586160b9`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,492 assertions); browser smokes and OSCP-rules hard gate recorded in `OSCP-RULES.md`.

## SeManageVolumePrivilege 13.7 fix + RunasCs section (approved 12 Dec 2026, published 14 Dec 2026 via PR #40)
- The user approved on 12 Dec 2026: "Fix §13.7 and add the SeManageVolume block now, then push it", and asked about adding RunasCs the same day; both stopped and were never done. Prepared locally on 14 Dec 2026 in one batch for that approved push and published the same day via PR #40 (merged, live).
- §13.7 table row rewritten: the old "No reliable low-priv validation — park unless another primitive exists" guidance is gone. The privilege itself in `whoami /priv` is the signal, even when Disabled (a program can enable it); it gates `FSCTL_SD_GLOBAL_CHANGE` on the volume, which can rewrite security descriptors volume-wide (public tool SeManageVolumeExploit by CsEnox), e.g. granting `BUILTIN\Users` Full Control over `C:\`; proof is `icacls C:\` / `icacls C:\Windows` before/after, then the path continues via a writable location a SYSTEM process loads from (DLL replacement/hijack class, 13.10). `fsutil volume diskfree C:` / `Get-Volume` still prove nothing. Noisy and destructive to ACLs volume-wide — record the baseline `icacls` first, exam/lab only.
- Short SeManageVolume block added to §13.7 Sensitive Privilege Abuse, same style as the SeBackup/SeRestore/SeDebug/SeLoadDriver blocks: `whoami /priv` check, baseline `icacls C:\` and `icacls C:\Windows`, tool enables the privilege itself (EnableAllTokenPrivs class), `SeManageVolumeExploit.exe`, re-check `icacls` for `BUILTIN\Users` (F), pivot to the writable-path/DLL section; cleanup note that the ACL change is not easily undone and must be noted in the report.
- RunasCs proper section added in §13.8 next to `runas /savecred` ("Known password, non-interactive shell — RunasCs"), cross-referenced to the one-line decision row in the AD / Windows Fallback Toolbox and to the Evil-WinRM / impacket-wmiexec remote-validation path, not duplicating them: plain `runas` prompts interactively and hangs/fails in a non-interactive shell, RunasCs takes the password as an argument; validate first with `whoami /all`, reverse-shell form with listener first, local-account note (omit `-d` or use the hostname), cmd.exe single-quote trap (single quotes become part of the password — use double quotes), brief `--bypass-uac` note, password-in-command-line caution. Same-class fix: the template decision row's RunasCs password quoting changed from `'$AUTH_PASS'` to `"$AUTH_PASS"` in both builds, matching the new guidance.
- Mirrored in the Hinglish overlay (explanation Roman Hinglish, commands byte-exact; parity 48 files, 0 failures). No existing content, methodology, CVE-2026 row, Online Resources section, checklist or gate removed; OLED black theme untouched; no section renumbered, no anchor renamed.
- Measured sizes re-baselined deliberately (dated note in `src/data/quality.json` artifactSizeNote): maxArtifactBytes 2,469,847 -> 2,473,159, maxReferencePayloadBytes 676,052 -> 679,358; limits unchanged (226,841 bytes under soft, 526,841 under hard). Built `index.html` 2,473,159 bytes, SHA-256 `c65fd79dc1652e06b79935835484be7d55ed35143b76f0caacbc7e287d5ac1e6`; `hinglish.html` 2,527,449 bytes, SHA-256 `b0ffe7180e4b838280946fb9505a283c7c62ff136d6f6978020c7bc878df6fc4`; "park unless" absent from both artifacts. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,492 assertions; hinglish-parity 48 files 0 failures); browser smokes 7/7 file and 7/7 http-proxy (Hinglish self-tests 204/204; one reference-find http-proxy flake, passed on rerun); OSCP-rules hard gate all 8 points PASS (re-check logged in `OSCP-RULES.md`).

## Full Reference phase grouping + minimisation + Expand/Collapse all (13 Dec 2026, at the user's request)
- The user said some things in the Full Reference list were at the top and some at the bottom and asked for related items together, then asked for bulky things to be minimised and for Expand all / Collapse all options somewhere visible. One batched push.
- Root cause of the scatter: the index built one collapsible group per `<h2>` (45 groups; cockpit entries one per group, preface under a generic "Reference", enumeration contents filed under C16, tmux appendix and the 5.1-5.3 CVE cards split from their topics). The index now groups by exam phase in phase order: Setup — Start here [43], Enumerate [34], Access [26], Active Directory [27], Escalate [55], Move [22], Finish [34]; 241 entries before and after, no duplicates, anchors/ids unchanged, entry order inside a phase follows content order (deliberate placements kept, e.g. Linux kernel-research cards 12.3-12.9 after the kernel decision rule). Three numeric inversions reordered in source both builds: 6.1A before 6.1B, 9.6A before 9.6B, 15.2 before 15.2A.
- Minimisation (presentation only, no content deleted): long code blocks scroll inside a 360px cap, tables 440px, exam-quickstart/privesc-index divs 520px, details boxes sit tighter, and 14.0/22.1 no longer open by default (2 open sections remain: preface one-screen, enumeration contents). Initial reference height measured in Chrome 157: 46,205px -> 39,454px. Print uncaps everything.
- Expand all / Collapse all moved from the toolbar row into the index panel directly under the filter (English "Collapse all / Expand all", Hinglish "Sab collapse karo / Sab expand karo"), keyboard-accessible buttons, now toggling both the 197 content sections and the 7 phase groups. Probe both builds: expand 197/197 open, collapse 0, filter still finds collapsed content (kerberos -> 2 matches, restore 241), deep-link jump expands its target, dusk background rgb(0,0,0), runtime badge 0.

## OLED black text/border softening (13 Dec 2026, at the user's request)
- Pure OLED black shipped earlier the same day; the user said it did not look good and chose to keep OLED black with text and borders fixed. Background stays exactly `#000000`, panels stay near-black (`#0a0a0b`/`#0d0d0f`).
- Text softened to cut glare: primary `#e8e9eb` -> `#d6d8db`, muted `#b3b6bc` -> `#a8adb4`, headings `#e2e4e7`, code `#d6d8db`, accent `#9db8d2` -> `#93aec9`, focus `#a8c4e0` -> `#9fbcd8`. Borders strengthened: `--line`/`--border` `#2a2c30` -> `#3d4046`, stronger border steps `#33363c` -> `#484b52`, `#26282c` -> `#383b41`, so cards, sidebar, inputs, tables and reference details separate cleanly on black.
- Whole class: `paper-dusk.css`, `reference-comfort.css` dusk reader, and the inlined AD pages (BloodHound ACL, AD Commands) in both builds. Semantic good/warn/bad and light themes unchanged. Contrast probe (Chrome 157, dusk, both builds): body `rgb(0,0,0)`, text `rgb(214,216,219)`, card border `rgb(61,64,70)`, 28 views, 10,306 text elements per build, 0 below WCAG AA.

## Pure OLED black dark theme (13 Dec 2026, at the user's request)
- The user said "mujhe pure oled black chahiye" right after the neutral dark theme shipped (PR #36). Dusk theme is now pure OLED black: page background exactly `#000000`, panels/cards/sidebar `#0a0a0b`, raised surfaces/chips `#0d0d0f`, sunk/code/pre `#000000`, borders `#2a2c30`, text `#e8e9eb`, muted `#b3b6bc`, accent/focus muted blue-grey `#9db8d2`/`#a8c4e0`, selection `#263242`. Surfaces separate by border, not grey fill.
- Whole class: reference reader dusk surfaces (root/pre `#000000`, details/blockquote/quickstart `#0a0a0b`, inline code/table head/quick links `#0d0d0f`, even rows `#050506`), inlined AD pages' dusk variables (BloodHound ACL and AD Commands: `--bg:#000000`, panel/surface `#0a0a0b`, panel2/surface-2 `#0d0d0f`, code `#000000`, semantic dim chips darkened to near-black tints), and feature-CSS navy surfaces (`#0d1119`/`#090d13`/`#111926` steps, dialogs, palette, readability panel, target pill) overridden to panel/sunk in dusk so no blue-grey panel floats on black. Semantic good/warn/bad colours unchanged. Parchment/paper light themes untouched.
- Probe (Chrome 157, dusk, both builds): computed body/top/reference/code background `rgb(0, 0, 0)`, sidebar/card `rgb(10, 10, 11)`, TOC `rgb(5, 5, 6)`; all 28 views scanned (7,356/7,358 text elements) 0 below WCAG AA; BloodHound iframe 2,685 and AD-commands iframe 1,387 text elements, 0 below AA, both frame bodies `rgb(0, 0, 0)`.
- Sizes: index.html 2,468,826 bytes, hinglish.html 2,522,852 bytes; CSS/theme/artifact ratchets re-baselined to measured values with a dated quality.json note (feature-surface override block), limits unchanged.

## Neutral dark theme + runtime-error badge fix + Encrypted Session Backup removed + dead-weight removal, one batched push (13 Dec 2026, at the user's request)
- The user said "the dark mode in application is green it should be dark", then "also fix those run time errors" (screenshot: live site, dusk theme, badge "⚠ 14 runtime errors"), then asked for multiple changes in one push whenever possible, then "is functionality ki jarurat nhi, itni koi sensitive cheez nhi hai ki mai encrypt kar k rakhu — Encrypted Session Backup" — so all three changes ship together in this one PR.
- Dark theme root cause: the dusk variables in `paper-dusk.css` were mostly neutral greys, but `reference-comfort.css` set its own variables on `body` (`--bg:#131c25`, `--accent:#a5ddd6`, teal panels), overriding the dusk theme for every descendant, and its two dusk reference-reader layers were teal/green throughout (reference `#19262e`/`#1e2b34`, links `#a9dfe0`, blockquote `#304440`, quickstart greens). New neutral dusk palette: `--bg:#16181b; --panel:#202228; --panel2:#282a30; --sunk:#101215; --line:#3d4048; --text:#e8e9eb; --muted:#b3b6bc; --accent:#9db8d2; --chip:#2a2c31; --focus:#a8c4e0; --selection:#33404f`; reference reader `#1a1c20`/`#e6e7ea`, links `#9db8d2`; inlined AD pages' dusk variables neutralised the same way. Semantic colours kept semantic: `--good:#8fbf7f`, `--warn:#d6a85a`, `--bad:#d98a90`, CORE tier badge, shell-syntax colours. Parchment/paper light themes untouched. Probe (Chrome 157, dusk): Start, Reference (5,361 text elements), privesc, AD hub, Settings, BloodHound iframe (1,698) and AD-commands iframe (1,234) — 0 elements below WCAG AA; surfaces grey-family (body `rgb(22,24,27)`, panel `rgb(32,34,40)`). Same-class contrast fixes found by the probe: nav section labels, work-strip buttonface cells, reference copy buttons, AD-commands `.cfg h2` black-on-dark, BloodHound code comments and step-number chip.
- Runtime errors: a fresh-profile probe of all 48 views × 3 themes plus interactions found no uncaught exceptions, no unhandled rejections and no failed loads — the "14" were retained errors accumulated in the user's browser profile, because the diagnostics chip counted every error ever stored (localStorage, max 30, no expiry, no dedupe) as if current. Fixed in `runtime-diagnostics.js` (both builds): chip counts distinct errors from this session only and hides at 0; identical errors dedupe with a `(×N)` count; retained clues expire after 14 days and stay listed in Session diagnostics with a this-session count; resource-load failures are labelled with tag and filename instead of "Unknown runtime error". Verified by seeding 14 retained errors: chip hidden on load, 3× the same error shows 1 distinct with count ×3, hidden again after reload. Console warnings also fixed at root: template-drift patcher firing 3 fixes every boot (stale Method Trees heading now in the template, Access/Move/method-trees patches guarded), and "wrong-shaped saved object" warnings for absent storage keys (absent returns fallback silently; shape self-test quiet). The two iframe-sandbox browser warnings remain: intentional `allow-scripts` + `allow-same-origin` srcdoc theme sync, not counted by the badge.
- Encrypted Session Backup removed whole: the plain secret-free session export/import is a separate feature and stays working (export, copy, import, autosnapshots, safety snapshot, fingerprint). Removed: the Encrypted Session Backup card (passphrase/confirm/test-decrypt/include-secrets/export/import), AES-GCM/PBKDF2 code (`encryptPayload`/`decryptPayload`/container validator), the encrypted import + test-decrypt handlers, the passphrase-confirm export wrapper, `exam-freeze.js` (it only wrapped decrypt errors) from both trees and load order (late tail 6 → 5, boot stages 1–38), the SOS backup-test passphrase field (plain backup test stays; an old encrypted file now gets a clear "removed on 13 Dec 2026, cannot be restored" error), the pre-exam checklist item (now "Session backup exported and test-restored"), `.encBox` CSS, the exam-freeze test suite, and encrypted assertions in import-safety/run-tests/smokes. No localStorage keys were written by the feature (passphrase was never stored), so nothing is left behind in storage; old `oscp-encrypted-backup.json` files can no longer be restored by the app. Docs updated (IMPORT-SAFETY, EXAM-PREFLIGHT, KNOWN-LIMITATIONS, README, ARCHITECTURE, CONVENTIONS); CHANGELOG history kept.
- Dead-weight removal (user approved the audit list the same evening: "online resource section valid hai use rakho" — Online Resources §12 kept untouched with its links; "baki tumne jo suggest kiye hain hatane ko hata do"): views 48 → 28. Removed advanced operator suite (Coverage Audit, Hypothesis Workbench, Across Targets, Report Check, Missed Edges, Decision Check, Freshness, Expert Operator), app-about-the-app views (Reliability Center, Self-Test, Tool Compatibility, Runtime Diagnostics UI card — runtime-error logging backend/badge kept), haptic tap feedback (toggle, Test tap, module; stored `oscp_v16_tapFeedback` key left behind in profiles), Buffer Overflow reference, 2026 Passer Synthesis + passer-loop + passer-research, Attack Graph, Attempt Ledger/competitive-core (stored `oscp:attempt-ledger:v28` left behind), evidence rotation timer/fatigue discipline (stuck timer kept), AD Cheat Sheet, Penelope shell-handler page (Penelope tool entry in Best Tools kept, OSCP-safe mode). Duplicates consolidated: Output Analyzer kept over Output Decoder (paste-output signal detection + apply-to-target vs static lookup grid); Best Tools kept, Command Builder/Method Trees/Playbooks removed; Workspace kept as the one tracking surface (Cockpit/Exam Board/Target Tracker removed; points possible/awarded editing and target deletion moved into Workspace so stored scoring/target data stays reachable); Evidence & Report kept, Evidence Packet removed, Evidence Vault kept because its filename/SHA-256 manifest data is unique and would be orphaned. Stored target/coverage/hypothesis/board/pre-exam data remains in saved state; old saved view ids redirect via LEGACY_VIEW_MAP to survivors. Size: index.html 2,671,905 → 2,467,718 bytes, hinglish.html 2,731,982 → 2,521,744 bytes. Tests now 14 suites, 190 tests, 2,492 assertions; smokes now 7; hinglish parity 48 files, 0 failures.
- Mirrored in the Hinglish overlay (parity 48 files, 0 failures; CSS shared). Measured sizes re-baselined deliberately (dated note in `src/data/quality.json`): maxArtifactBytes 2,684,363 → 2,671,905, maxTotalJsBytes 1,045,259 → 1,035,546, maxTotalCssBytes 169,587 → 169,512, maxThemeBytes 73,761 → 73,818, maxTemplateBytes 194,972 → 193,126, maxIdCount 1,243 → 1,234; limits unchanged (28,095 bytes under soft, 328,095 under hard). Built `index.html` 2,467,718 bytes, SHA-256 `c8b2f82234896602d0e18fada47422f19850b715f009697ef90941aeed828072`; `hinglish.html` 2,521,744 bytes, SHA-256 `aa3744e0463bdc681079ef9f5b00ed5f63331492e54fccd28feaf711f55107c9`. Verification: `npm run check` all 12 gates PASS (14/14 suites, 190 tests, 2,492 assertions); browser smokes and OSCP-rules hard gate recorded in `OSCP-RULES.md`. Pushed to GitHub per the user's standing instruction.

## rpcclient `-p` flag warning added (13 Dec 2026, at the user's request)
- The user ran `rpcclient -p $IP` in his Kali terminal on 13 Dec 2026, got the usage message, was told the app already carries the correct form, and said "fix it in application". Verified first: the wrong command was not in the app (`rpcclient -p` grep over `src/`, `src-hinglish/` and both artifacts: 0 hits); correct null/authenticated forms were already in §4.9, the AD quick reference and the AD page. So this is a preventive warning where a reader copying rpcclient commands will see it, not a command correction.
- Added a 4-line warning comment at the top of the rpcclient block in §4.9 of `src/content/10-enumerate/02-enumeration.html`: `-p` is PORT, not password — `rpcclient -p $IP` eats the IP as the port value, leaves no host and prints usage; `rpcinfo -p $IP` directly above is a different tool (the likely source of the confusion); password goes in `-U` (`rpcclient -U "$DOMAIN/$USER%$PASS" $IP`); port form only is `rpcclient -p 445 -U "" -N $IP`, host last. Same warning as a hint line under "RPC enumeration" in `ad-commands-quick-reference.html`, matching that page's hint pattern.
- Same-class audit: `smbclient -p` is also port, while `nxc`/`smbmap -p` directly above it in §4.6 is password — added a two-line `-p` trap note at "CONNECT TO SHARES" in §4.6. `enum4linux-ng`/`nxc` commands in the app cannot be mistyped this way (host is positional / `-p` genuinely is password there), so no note added for them. A browser self-test caught a literal `user%pass` in the first draft of the notes; changed to `$USER%$PASS` in all four places.
- Mirrored in the Hinglish overlay (explanation Roman Hinglish, commands byte-exact; parity 57 files, 0 failures). Measured sizes re-baselined deliberately (dated note in `src/data/quality.json` artifactSizeNote): maxArtifactBytes 2,683,657 → 2,684,363, maxReferencePayloadBytes 718,978 → 719,431; limits unchanged (15,637 bytes under soft, 315,637 under hard). Built `index.html` 2,684,363 bytes, SHA-256 `d58abbfb35239dac3c5a91512347f16c4254a2e96f51b4dc1026bbf3139e63ae`; `hinglish.html` 2,744,713 bytes, SHA-256 `d810173ac0c6f511fc45fa006333e83b3bce3256a2beff4fc38f1ce0de3ee15f`. Verification: `npm run check` all 12 gates PASS; browser smokes and OSCP-rules hard gate recorded in `OSCP-RULES.md`. Pushed to GitHub per the user's standing instruction.

## domain.com placeholder replaced with $DOMAIN (13 Dec 2026, at the user's request)
- The user asked on 13 Dec 2026 "dont you think domain.com should be replaced with $DOMAIN ?" Replaced the literal `domain.com` target-domain placeholder with `$DOMAIN` in 16 command sites per build: the §4.4 DNS block in `src/content/10-enumerate/02-enumeration.html` (`dig @$IP $DOMAIN`, record-type loop, `nslookup`, `dig axfr`, `dnsrecon` axfr/brt, `gobuster dns -d $DOMAIN`, `fierce --domain $DOMAIN`, `amass enum -d $DOMAIN`, DNSKEY/DS), `krb5-enum-users.realm=$DOMAIN`, `kerbrute userenum -d $DOMAIN`, silver-ticket `cifs/server.$DOMAIN` and `impacket-psexec $DOMAIN/administrator@server.$DOMAIN` in `04-active-directory.html`, and mimikatz `lsadump::dcsync /domain:$DOMAIN` in `05-post-exploitation.html` with a note that `$DOMAIN` does not expand on Windows so the real domain must be typed (matching the existing `/domain:$DOMAIN` convention elsewhere in the AD page). Mirrored in the Hinglish overlay, commands byte-exact.
- Kept deliberately: `anonymous@domain.com` in the FTP anonymous-login comment (the anonymous-password convention — any email-like password works, it is not the target domain) and the hydra SMTP comment naming `domain.com` as what not to use. Similar placeholders audited and left as examples/defaults, not target placeholders in commands: `corp.local` in the worked `target.sh` examples and AD quick-reference config default, `contoso.local` form placeholders/examples on the BloodHound ACL page, `${DOMAIN:-example.com}` swaks fallback, scope-config placeholder text.
- Measured sizes re-baselined deliberately (dated note in `src/data/quality.json` artifactSizeNote): maxArtifactBytes 2,683,644 → 2,683,657, maxReferencePayloadBytes 718,965 → 718,978 (net +13 bytes — `$DOMAIN` is shorter than `domain.com`, the dcsync Windows note adds the rest); limits unchanged (16,343 bytes under soft, 316,343 under hard). Built `index.html` 2,683,657 bytes, SHA-256 `59c4e802e9ed0e6a818e39007dbdf0ff80690a92c02bcd678299d28fb65241c6`; `hinglish.html` 2,743,954 bytes, SHA-256 `a0b6ca617e215e538d73c7d4ace9bc1fef0ce28d814aa7f56a5541b439fb0317`; remaining `domain.com` in each artifact: 2 (the two deliberate keeps above). Verification: `npm run check` all 12 gates PASS (16/16 suites, 196 tests, 2,686 assertions; hinglish-parity 57 files 0 failures); browser smokes and OSCP-rules hard gate recorded in `OSCP-RULES.md`. Pushed to GitHub per the user's standing instruction.

## Hinglish me Seekho study page removed (13 Dec 2026, at the user's request)
- The user said on 13 Dec 2026 "ab ye part hata do : 🇮🇳 HINGLISH ME SEEKHO — EXAM METHODOLOGY, AASAAN BHASHA ME". Removed `src/content/00-start-here/hinglish-me-seekho.html` and the identical `src-hinglish/` overlay copy, plus its `src/content/manifest.json` phase/files/scopes/sizes entries; `docs/CONTENT-MAP.md` regenerated (14 fragments in 7 phases + 2 inlined AD references). The page was the single Hinglish study page added 11 Dec 2026 (entry below, kept as history) and made redundant the same night by the full separate Hinglish build, which is untouched, as are both language cross-links (`href="hinglish.html"` / `href="index.html"`).
- Nothing unique was lost: the page's 7 sections summarised methodology that lives elsewhere in the app (exam format/scaled scoring, enumeration discipline, the seven phases, the AD loop, the 4-question headline-CVE triage, report writing, exam-day checklist) and every command line on it exists on other content pages (verified line by line). Only its Hinglish prose wording went with it.
- Measured sizes re-baselined deliberately (dated note in `src/data/quality.json` artifactSizeNote): maxArtifactBytes 2,695,446 → 2,683,644, maxReferencePayloadBytes 730,867 → 718,965, maxIdCount 1,251 → 1,243, minReferenceSections 49 → 48, minReferenceDetailsSections 228 → 221; hinglish-parity now 57 files, 0 failures; limits unchanged (16,356 bytes under soft, 316,356 under hard). Built `index.html` 2,683,644 bytes, SHA-256 `9fce26fcd65540008bd1bca438c4303fadb2899710ad087641edb576f2fd1817`; `hinglish.html` 2,743,938 bytes, SHA-256 `0d25f9fcbb2c0d7a853d8003366e0293f2dbae49cc8ff7527f36f035af98bc1d`; "HINGLISH ME SEEKHO" and `ref-hinglish-me-seekho` absent from both artifacts. Test totals now 16 suites, 196 tests, 2,686 assertions (`docs/ARCHITECTURE.md` updated). Verification: `npm run check` all 12 gates PASS; browser smokes and OSCP-rules hard gate results recorded in `OSCP-RULES.md`. Pushed to GitHub per the user's standing instruction.

## Windows privilege escalation rewritten vector-by-vector, Linux style (12 Dec 2026, at the user's request)
- The user said Linux privilege escalation is written every-vector and Windows should be written the same way, then chose the full rewrite: deduplicate and fill gaps, then push. Windows §13 was two overlapping runs (13.1–13.15, then the §13 heading and 13.0 workflow buried at line 2205, then 13.16–13.22 duplicating services, registry, Potato, privileges, DLL hijacking and kernel CVEs). It is now ONE ordered run, 13.1–13.16: situational awareness (always start here), automated enumeration, services (ACL/binary/unquoted path/registry), scheduled tasks & autoruns, registry & AlwaysInstallElevated, token impersonation/Potato, Windows privileges, DPAPI/credential stores/SAM & LSA, LAPS, DLL/EXE/PATH & COM hijacking, ACL/writable files & icacls output, SeBackup/SeRestore, named pipes/IPC, kernel/driver CVE triage & 2026 CVE reference, decision tree, practical attack trees. Each section opens with check/read/signal guidance in the Linux pattern.
- Deduplication merged paired sections (automated tools, services, Potato, privileges, DLL hijacking, ACL/icacls, kernel/CVE) keeping the best of both. Verified no content loss: 0 code lines missing versus the pre-rewrite file, every old anchor still resolves (merged-away anchors kept as alias spans inside the merged section), and every §13.x cross-reference in the app renumbered. Gaps filled: COM hijacking, writable-location sweep (PATH/startup/ProgramData), SAM/SYSTEM/SECURITY/LSA note, gMSA cross-reference to the AD phase, and sc qc / schtasks output-reading with annotated sample output in the services and scheduled-tasks vectors (BINARY_PATH_NAME, SERVICE_START_NAME, START_TYPE; Task To Run, Run As User, schedule/trigger fields — same pattern as the icacls gap fixed earlier today).
- Mirrored in the Hinglish overlay (explanation in Roman Hinglish, commands byte-exact; parity gate 58 files, 0 failures). CVE-2026 rows, scaled scoring, Metasploit-one-machine and the manual report-order check unchanged; no methodology, checklist or gate removed.
- Measured sizes re-baselined deliberately (dated note in `src/data/quality.json`): maxArtifactBytes 2,683,747 → 2,695,446, maxReferencePayloadBytes 719,150 → 730,867, minReferenceDetailsSections 236 → 228 (eight fewer details sections because duplicates merged, content retained); limits unchanged (4,554 bytes under soft, 304,554 under hard). Built `index.html` 2,695,446 bytes, SHA-256 `e2900ab0953edc3078a1021b5c646f601d83a8fbc5084619c13f1cbf313aa62d`; `hinglish.html` 2,755,740 bytes, SHA-256 `757b6f64c0868eb5b3081d06911942cbae6138eebd85d4854e3782aa75f0bd9e`. Verification: `npm run check` all 12 gates PASS (16/16 suites, 196 tests, 2,689 assertions; hinglish-parity 58 files 0 failures); browser smokes and OSCP-rules hard gate results recorded in `OSCP-RULES.md`. Pushed to GitHub per the user's standing instruction.

## setspn SPN-enumeration section added (12 Dec 2026, at the user's request)
- The user, practising the Proving Grounds Access DC as `access\svc_apache`, ran `setspn -L svc_mssql` (got `MSSQLSvc/DC.access.offsec`) and asked whether that command was in the web app. It was not: `grep -rni setspn src src-hinglish` returned nothing; SPN discovery existed only as a Kali-side `ldapsearch` query. Added §9.3A setspn — SPN Enumeration from a Windows Foothold in `src/content/30-active-directory/04-active-directory.html` lines 347–370 (anchor `ref-9-3a-setspn-spn-enumeration`, immediately before §9.4 Kerberos Attacks): Windows built-in, current domain session, no tool transfer, no password needed for the account checked; `setspn -L svc_mssql` with annotated sample output (`MSSQLSvc/DC.access.offsec` read as service/host, hostname DC confirms the DC), `setspn -Q */*`, `setspn -Q */* | findstr /i svc`, `setspn -T access.offsec -Q */*`, `setspn -X`; explicit warning that `-A`/`-S`/`-D` add/delete SPNs and must never run during enumeration (targeted Kerberoast cross-referenced to §9.4, not duplicated); decision line (SPN on a user account = Kerberoastable, computer-account SPNs not crackable, no SPN = move on); Kali-side `ldapsearch` equivalent cross-referenced to §4.7.
- Also added a short setspn entry at the top of the Kerberoast section of `ad-commands-quick-reference.html` (inlined srcdoc), same commands, pointing to §9.3A for the reading guide.
- Both mirrored in the Hinglish overlay `src-hinglish/` (explanation in Roman Hinglish, commands and sample output byte-exact; parity gate 58 files, 0 failures). No existing content, methodology, CVE-2026 row, checklist or gate removed; no section renumbered, no anchor renamed.
- Measured sizes re-baselined deliberately (dated note in `src/data/quality.json` artifactSizeNote): maxArtifactBytes 2,680,999 → 2,683,747, maxReferencePayloadBytes 716,904 → 719,150, maxIdCount 1,250 → 1,251, minReferenceDetailsSections 235 → 236; limits unchanged (16,253 bytes under soft, 316,253 under hard). Built `index.html` 2,683,747 bytes, SHA-256 `6741b33fda80eba6c8c0145c3c7583dc42f0feae4106612f22c3b931a0ea7e07`; `hinglish.html` 2,743,425 bytes, SHA-256 `4cb125c97e0292a6bac498f33b43cc0afd2173e716d295053a8178cccf133a22`; `setspn -L` present twice in each artifact (main section + inlined quick reference). Verification: `npm run check` all 12 gates PASS (16/16 suites, 196 tests, 2,689 assertions; `docs/ARCHITECTURE.md` totals updated); browser smokes 8/8 file and 8/8 http-proxy (Hinglish self-tests 217/217); OSCP-rules hard gate all 8 points PASS (re-check logged in `OSCP-RULES.md`). Pushed to GitHub per the user's standing instruction.

## Reference snippet copy-guard fix (12 Dec 2026, user bug report)
- The user reported on 12 Dec 2026: "✗ Reference snippet copy blocked — fix 1 guard issue first". Root cause: the reference snippet, Tool Arsenal and AD hub copy paths passed `allowPlaceholders:false`, so any snippet containing `$LHOST`/`$LPORT`/`$IP`/`$DOMAIN` template variables (legitimate exported Kali shell variables) was hard-blocked by the placeholder lint, and the persistent status named only a count, not the issue. All three paths now pass `allowPlaceholders:true` in both `src/` and `src-hinglish/` (warn-and-confirm "Copy anyway?", matching the AD workbench/privesc paths); only `code==='placeholder'` downgrades, so every rule block (sqlmap/sqlninja, mass scanners, AI/LLM, commercial tooling, spoofing, Metasploit pivoting/different-target, out-of-scope destinations) still hard-blocks. The blocked-copy status now names the blocker titles.
- A browser probe then caught the same class again: reference copy was the only path not calling `sanitizeUnicode` first, so em-dash/section-sign comments in snippets (e.g. §6.9C) hard-blocked on the Unicode lint. Reference copy now sanitizes like every other path.
- Probe (Chrome 157, 390px): §6.9C powercat snippet warns and copies on confirm, cancels cleanly on cancel with nothing copied; a sqlmap snippet still hard-blocks with status "✗ Reference snippet copy blocked — Automatic exploitation tool detected"; a clean snippet copies with no prompt; 0px page overflow. Test assertions added pinning all three call sites, the placeholder-only downgrade, the named-blocker status and the sanitize call (2,681 → 2,688 assertions; `docs/ARCHITECTURE.md` updated).
- Measured sizes re-baselined (dated note in `src/data/quality.json`): maxArtifactBytes 2,681,014 → 2,680,999; built `index.html` 2,680,999 bytes, SHA-256 `d3b2187c1527e972232c1fefb2e77d391c25f612a7780f376dc2d7ec68ad6a39`; `hinglish.html` 2,740,537 bytes, SHA-256 `b0ee63299e88075a969d28bd87391058c08846800e462f463fe7ba6272efa18d`; limits unchanged. Verification: `npm run check` all 12 gates PASS (16/16 suites, 196 tests, 2,688 assertions; hinglish-parity 58 files 0 failures); browser smokes 8/8 file and 8/8 http-proxy; OSCP-rules hard gate all 8 points PASS. No content, methodology, CVE-2026 row, checklist or gate removed. Pushed to GitHub per the user's standing instruction.

## Powercat section + icacls output-reading section added (12 Dec 2026, at the user's request)
- The user said on 12 Dec 2026 "powercat nhi hai web app me add kar do" — powercat existed only as one unexplained AD quick-reference command. Added §6.9C Windows Netcat / Powercat Reverse Shell — Victim-Side Commands in `src/content/20-access/03-web-access-credentials.html` lines 1069–1097 (anchor `ref-6-9c-windows-netcat-powercat-reverse-shell`): Kali listener first, Option A `nc.exe` on the victim, Option B powercat loaded in memory, literal-IP warning, nc.exe vs powercat, shell quality, no-callback checklist; cross-references §15.2, §20 and the AD quick-reference form instead of duplicating them.
- The user then said "ha push kar diya karo pucha mat karo, aur ye bhi dekh lo ki icacls k outputs read kaise karte hain, nhi hai to add kar do" — `icacls` was used in many places but reading its output was explained nowhere. Added §13.10A icacls Output — How to Read It in `src/content/40-escalate/06-privilege-escalation.html` lines 1685–1722 (anchor `ref-13-10a-icacls-output-how-to-read-it`): annotated sample output, rights letters (F)/(M)/(W)/(RX)/(R)/(D) plus granular (WD)/(AD)/(DC), inheritance flags (I)/(OI)/(CI)/(IO)/(NP), (DENY) beats allow, principals to look for, directory-vs-file, worked verdicts.
- Both sections mirrored in the Hinglish overlay `src-hinglish/` (explanation in Roman Hinglish, commands and sample output byte-exact; parity gate 58 files, 0 failures). No existing content, methodology, CVE-2026 row, checklist or gate removed; no section renumbered, no anchor renamed.
- Measured sizes re-baselined deliberately to the true counts (dated notes in `src/data/quality.json` artifactSizeNote): maxArtifactBytes 2,672,561 → 2,681,014, maxReferencePayloadBytes 708,416 → 716,904, maxIdCount 1,248 → 1,250, minReferenceDetailsSections 233 → 235; limits unchanged (18,986 bytes under soft, 318,986 under hard). Built `index.html` 2,681,014 bytes, SHA-256 `046621bb0e348824d183ba877ad1fa7e59f41f02636fa350cc536733d08eb9a7`; `hinglish.html` 2,740,570 bytes, SHA-256 `873ef2da09bedce73386adb07412fdf1b3a215e17d7752a88518c2497abe2894`. Verification: `npm test` 16/16 suites, 196 tests, 2,681 assertions; `npm run check` all 12 gates PASS; browser smokes 8/8 file and 8/8 http-proxy (Hinglish self-tests 217/217); OSCP-rules hard gate all 8 points PASS (re-checks logged in `OSCP-RULES.md`). Pushed to GitHub per the user's instruction.

## Full Hinglish version added as a separate build (11 Dec 2026, at the user's request)
- The user clarified on 11 Dec 2026 night that he wanted a Hindi version of the ENTIRE web application, not one page, and chose a separate Hinglish build with cross-links (English app untouched except the link). Added `src-hinglish/`, a translation overlay mirroring `src/` for the 58 text-bearing files (app template + JS, all 17 content fragments incl. the two inlined AD reference pages, all feature JS, `data/tooling-2026.json`); CSS and other data are shared from `src/`. Prose, UI labels, help text, JS user-visible strings and command comments are Roman Hinglish; commands/code, flags, tool names, URLs, paths, CVE IDs, tags, HTML IDs/classes/data attributes, storage keys and JS logic are byte-exact. Submission-facing generated text (report markdown, evidence templates/manifest, journal exports) stays English so nothing pasted into a report changes language. Technical names, status caps (PASS/FAIL, CORE/CONDITIONAL/...) and screen proper names stay English with Hinglish explanation around them; search keywords keep their English forms (Hinglish synonyms appended in places, never removed).
- New tooling: `tools/build/build-hinglish.mjs` (overlay resolver; emits single-file offline `hinglish.html` + `hinglish.html.sha256`, never touches English generated files), `tools/check/hinglish-parity.mjs` (new `npm run check` gate: identical tag sequence, logic attributes, IDs and hrefs modulo the two cross-links; `<pre>`/`<code>` command lines byte-exact with only comment/prose text translatable; JS skeleton identical with only string text changed and 4 documented regex adaptations for translated messages; JSON structure/tooling fields exact — 58 files, 0 failures), and `tools/smoke/hinglish-smoke.mjs` (8th browser smoke: boots `hinglish.html`, 48 views, `lang="hi"`, cross-link present, in-app self-tests 217/217, zero uncaught exceptions). `npm run check` is now 12 gates; browser smokes are 8. CI verifies and syncs `hinglish.html` alongside `index.html`.
- Cross-links: English top bar gained one `🇮🇳 Hinglish version` button (`href="hinglish.html"`, relative — works on GitHub Pages and offline when both files sit in one folder); `hinglish.html` has the reverse `English version` link (`href="index.html"`). This link is the English app's only user-facing change — proven by hash comparison of `src/` before/after: only `src/app/template.html` (the link), generated `src/data/build-report.json`, and the ratchet note in `src/data/quality.json` differ. Measured-size ratchets re-baselined to true counts (maxTemplateBytes 194,820 → 194,972; maxArtifactBytes 2,672,409 → 2,672,561; limits unchanged, soft headroom 27,439).
- Sizes: English `index.html` 2,672,561 bytes, SHA-256 `cebebffba7a3151b2ddbcb7ba4525ac69929554e1cae9638af61a4e358eb9370`; Hinglish `hinglish.html` 2,731,640 bytes, SHA-256 `4977332f01bf29499126ba0ca7b03fa50828b5c8bf296c08527ffc3024a1d295`. Verification: `npm run check` 12/12 gates (incl. English tests 16 suites / 196 tests / 2,680 assertions and hinglish-parity 58 files 0 failures); all 8 browser smokes pass in file and http-proxy modes (plain HTTP in CI); Hinglish self-tests 217/217; OSCP-rules hard gate all 8 points PASS (re-check logged in `OSCP-RULES.md`). Coverage: a prose-coverage scan went from 985 likely-English chunks before translation to 14 after, all of them CSS selectors, sample scan output or console diagnostics. Known left-English by design: commands/code and example output, submission templates, stored/compared values, search aliases, developer code comments, direct passer quotes, and a small number of `<pre>` prose lines the parity gate cannot prove are not commands (embedded commands/paths/`$` variables) — left exact rather than risk a command.

## Hinglish me Seekho study page added (11 Dec 2026, at the user's request)
- Added one new study page, `src/content/00-start-here/hinglish-me-seekho.html` ("Hinglish me Seekho", 1 h2 + 7 details sections, registered in `src/content/manifest.json` under the Setup — Start here phase; `manifest.sizes` and `docs/CONTENT-MAP.md` regenerated). The whole exam methodology in Roman Hinglish: exam format and scaled scoring (400/500 passes, no bonus points), enumeration discipline and the rabbit-hole rule, the seven phases in app order with key commands, the AD loop, the 4-question headline-CVE triage (NemesIIS fails 1–2, CVE-2026-118148 fails 3), report writing with the manual order/IP check, and an exam-day checklist. No existing page was translated and no language switch was added; every command line on the new page was copied byte-exact from existing content pages (verified line by line), and no existing content file was changed.
- Measured sizes re-baselined deliberately to the true counts (dated note in `src/data/quality.json` artifactSizeNote): maxArtifactBytes 2,660,607 → 2,672,409, maxReferencePayloadBytes 696,514 → 708,416, maxIdCount 1,241 → 1,248, minReferenceSections 48 → 49, minReferenceDetailsSections 226 → 233. Built `index.html` 2,672,409 bytes, SHA-256 `d7d3edfb8fb43d9d848e4688c50869325ca1e510c3f2681adfe8dfa07ddbba8b` — headroom 27,591 soft / 327,591 hard, limits unchanged. Test totals: 16 suites, 196 tests, 2,680 assertions (was 2,677; `docs/ARCHITECTURE.md` updated). OSCP-rules hard gate: all 8 points PASS (re-check logged in `OSCP-RULES.md`). No methodology, CVE-2026 row, checklist, gate or reference content removed.

## OSCPDB removed entirely (6 Dec 2026, at the user's request)
- Removed every OSCPDB reference from the app: §22.9 "OSCPDB — Pre-Exam Repository Discovery" in `src/content/60-finish/12-online-resources.html` (including the `https://oscpdb.vercel.app/` link and the `[ONLINE:OSCPDB]` tag), the OSCPDB mention in that file's intro blockquote (reworded to keep the AI/LLM chatbot prohibition, which stays), the OSCPDB URL from the required-links list in `tests/online-resources.mjs`, and the test that locked the OSCPDB section in place. The required-links list is now 25 URLs (was 26) and the distinct-external-resources floor is now 24 (was 25) — re-baselined to the removal, not weakened. The built `index.html` contains 0 occurrences of "oscpdb".
- The V34.56.0 entry below is kept as history: it records that OSCPDB was once added. Nothing else was removed — no methodology, CVE-2026 row, reference page, checklist, gate or other online resource.

## V34.80.1 — 2026-11-29

### PR #21 CI fixes, merge to main, Pages from main (6 Dec 2026, published via GitHub Pages from main)
- Pushed the local copy to a new branch `restructure` (commit e902cfb) and opened PR #21 (`restructure` → main, +40,249/−16,403, 201 files). First CI run 47632697808 failed with 3 real failures: a 390px overflow (34px) on the unified privesc desk (unbreakable nowrap `.btn` labels forced the grid track wide — fixed with wrapping `.privescExtraRef` rules and `minmax(0,1fr)` tracks), a HEAD-hostile Microsoft link (HEAD 400, GET 200 — link checker now retries GET on HEAD 400), and timestamp-only diffs in the generated build manifest/report (timestamps now deterministic from committed sourceDate 2026-11-29). Fix commit 00027bba; second PR CI run 47633947539 passed — the first plain-HTTP browser smoke pass in normal Chrome in CI.
- Built artifact 2,659,874 bytes, SHA-256 `f9e5781edfe9e723d51591f7c7c1c40ecf59a4f6ac1c517ec1d5c864af51d085` — headroom 40,126 soft / 340,126 hard, limits unchanged. PR merged (merge commit 9ce8c379), Pages switched to main and verified live at https://anupamjaiswall.github.io/OSCP-web-app/ (HTTP 200, same build); main CI run 47634180575 passed and its result is recorded in `tools/smoke/ci-status.json`. The `restructure` branch was not deleted. No methodology, CVE-2026 row, checklist, gate or reference content changed by this entry.

### AD full references inlined into the single file (6 Dec 2026, local only — not published)
- The two full AD reference pages — BloodHound ACL abuse, all edges (549,450 bytes source) and AD commands quick reference (139,951 bytes source) — are now inlined into `index.html` as static iframe `srcdoc` attributes injected at build time (`tools/build/build.mjs`). A lone `index.html` download contains them and works offline; no folder needed. The pages' own scripts (command builders, tab switcher, theme sync) run unchanged inside the sandboxed iframe; anchor deep-linking scrolls inside the iframe document and the fullscreen fallback opens a blob URL of the inlined document. No app JS assigns `.srcdoc` (banned dynamic sink — the value is a fixed build-time string).
- Genuine savings before the limit raise (measured 6 Dec 2026): AD payload minified with the bundle minifiers — minifyHtml −6,158, minifyJs on inline scripts −7,475, minifyCss on inline `<style>` −2,497, non-attribution HTML comments stripped −3,209 (sinogear attribution kept) — 19,339 bytes saved; single-quoted srcdoc escaping adds 13,488 bytes (double quotes would have added ~63 KB). Inlined AD bytes: 683,550. No methodology, CVE-2026 row, checklist, gate or reference content deleted.
- Limits raised with the user instruction of 6 Dec 2026 ("do it then, however it works"), following the 30 Nov 2026 precedent: hard 2,500,000 → 3,000,000, soft 2,000,000 → 2,700,000 (validator caps in `tools/check/validate.mjs` raised to match). Built artifact 2,659,356 bytes, SHA-256 `46e7f8c2a700b62f050dff451a78ec49a7ecaafb73925fb3f12ba1b3f59985d8` — headroom 40,644 soft / 340,644 hard. OSCP-rules hard gate: all 8 points PASS (re-check logged in `OSCP-RULES.md`).

### Restructure + privesc/AD unification (29 Nov 2026, local only — not published)
- Restructure by exam phase (Setup → Enumerate → Access → AD → Escalate → Move → Finish); one load order in `src/data/load-order.json` (38 scripts), one style order in `src/data/style-order.json` (19 styles).
- Privilege escalation — One Place: Linux and Windows in one 12-step desk (`privesc-unified.js`); AD — One Place: 14-entry hub (`ad-hub.js`) — 12 checking steps mapping all 12 AD winning steps exactly once, plus 2 read-only entries (Rubeus route, rollback/close).
- AD reference pages stay linked, not inlined (689 KB together, measured 30 Nov 2026); a condensed 11,867-byte AD cheat sheet is inlined in the single file instead. (Superseded 6 Dec 2026 — the full pages are now inlined; see the entry above.)
- Measured sizes, 30 Nov 2026: artifact 1,847,250 bytes (V34.80.1, over the 1,750,000-byte hard limit by 97,250 — build throws, `npm run check` cannot pass until bytes are cut; coordinator decision); core-app.js 371,094; total load-order JS 1,012,425; reference payload 687,459. See `src/data/quality.json artifactSizeNote` for the dated growth record.

### Build / size / tests / structure fix batch (roast points, 29 Nov 2026)
- Deterministic offline minify (whitespace/comments only, no renaming) in `tools/build/minify.mjs`; build throws past the 1,750,000-byte hard limit; the 1,500,000-byte soft limit is a failing gate in `validate.mjs`.
- Theme CSS deduped (parchment block, paper double definition); `index.html.sha256` written at build time.
- New `tests/vm-harness.mjs`: the AD failure classifier and edge planner execute in a vm with fixtures; hub toggles are shown to change the old desks' stored state; template winning lines must match the JS single source of truth (`OSCP_WINNING_LINES`).
- `tests/run-tests.mjs` runs to completion (failures are collected, not aborting) and the stale Nmap assertion was corrected to roast #136 (standardise the detail pass on `-sC -sV`).
- Link-health check added as networked `npm run validate-links` (offline default `npm run check` unchanged); browser smoke now asserts each theme via `OSCP_THEME.setTheme`, AD iframe loads, and unified privesc/AD hub toggles.

## V34.80.0 — 2026-11-27

### Unify Active Directory reference appearance
- Apply the main OSCP appearance selector to both embedded AD reference documents (Vintage Parchment, Light, and Dark).
- Replace the standalone dark/black visual treatment with shared app surfaces, typography, borders, controls, and code surfaces while preserving reference content and interactive command builders.
- Expand both reference documents to use the available application width and synchronize theme changes live.

## V34.79.0 — 2026-11-26

### Add local Active Directory reference pages
- Copy the BloodHound ACL abuse edge reference and AD commands quick reference into the repository; the sidebar opens local copies, not upstream links.
- Isolate each standalone document in its own embedded page and remove the AD quick reference's external Google Fonts dependency.

## V34.78.0 — 2026-11-07

### Add Windows OS version and known-exploit triage
- Added exact Windows edition/version/build/architecture checks to the manual post-shell workflow.
- Added a SearchSploit lookup pattern and trusted Exploit-DB / Microsoft Security Response Center references.
- Emphasized matching the exact build and hotfix state, validating prerequisites, and treating version matches as leads rather than proof.

## V34.77.0 — 2026-10-29

### Persist tmux recovery outside /tmp
- Configure new tmux servers to use `~/.local/state/tmux/` through an idempotent Bash/Zsh startup setting; existing live servers are not moved or killed.
- Configure tmux-resurrect snapshots under `~/.local/share/tmux/resurrect/`, enable tmux-continuum 15-minute saves and automatic restore, and preserve the Night Ops theme, Ctrl+A prefix, clipboard and logging bindings.
- Document that a persistent socket directory alone cannot preserve a running tmux server through reboot; recovery depends on installed plugins and cannot resume live processes or VPN tunnels.
- Add installation diagnostics and reboot-recovery verification guidance.

## V34.76.0 — 2026-10-25

### Add context-aware command template expansion
- Added a session-only command template helper to the command linter with target, callback, domain, user, URL and port placeholders.
- Added active-target autofill and a review-before-use flow into the existing command linter; expansion is local, never executes commands, and deliberately avoids storing passwords or hashes.

## V34.75.0 — 2026-10-24

### Clarify target.sh launch and missing tmux server error
- Added explicit instructions in Start Here and the During Exam tmux runbook to execute `~/bin/target.sh <IP>` directly from a normal shell, without prefixing it with `tmux`.
- Explained that `target.sh` creates and attaches to its own per-target tmux session, so users do not need to start a tmux server manually first.
- Added troubleshooting for `no server running on /tmp/tmux-UID/default` when the script is incorrectly invoked as `tmux target.sh ...`, while preserving the per-target session, Night Ops theme, bindings and clipboard setup.

## V34.74.0 — 2026-10-23

### Document tmux copy-mode clipboard diagnosis
- Added a targeted troubleshooting section to OSCP Reference → Section 1.3 for the case where the clipboard helper works in a tmux pane but copy-mode selection does not reach the desktop clipboard.
- Recorded the confirmed direct-helper test, the unsuccessful temporary `y` binding experiment, and a diagnostic sequence comparing tmux's internal buffer with `xclip`.
- Clarified that the temporary binding is not a verified fix; preserve the Night Ops theme and avoid rerunning the installer until the failing stage is isolated.


## V34.73.0 — 2026-10-20

### Repair Kali tmux installer, system clipboard and Night Ops colors
- Added a complete idempotent root-level `install.sh` with timestamped backups, dependency installation, graphical clipboard environment refresh, and live tmux config reload without killing sessions.
- Restored a high-contrast amber/teal `~/.tmux-theme.conf` with active-window and pane highlights, status clock, session identity, and visible prefix state; uses ordinary fonts.
- Consolidated copy-mode `y`/`Y` and mouse drag onto one X11/Wayland `clipboard.sh` helper. Copies into both tmux's internal buffer and the graphical desktop clipboard. Disabled competing OSC52/tmux-yank behavior and redirected xclip stdout.
- Shipped installable target launcher, per-pane timestamped logs, log cleanup and preserved Ctrl+A pane bindings.
- Replaced conflicting in-app tmux setup instructions with canonical file sources and real install, diagnostics, mouse, clipboard and recovery workflows.
- Added a temp-HOME installer regression test plus headless tmux runtime and mocked X11 clipboard validation.

## V34.72.0 — 2026-10-17

### Clarify pane orientation and repair reversed tmux bindings
- Explained tmux's surprising `split-window -h` (side-by-side) versus `-v` (top/bottom) terminology using visual pane diagrams, labelled by the separator direction.
- Shipped the real `scripts/tmux-splits.conf` override to restore `Ctrl+A | → left/right` and `Ctrl+A - → top/bottom` after other plugin/config overrides.
- Added a direct install/source/persist sequence, active `tmux list-keys` checks, and an instruction to test in a disposable window.
- Added a regression test ensuring the override matches the embedded offline source and main tmux config.


## V34.71.0 — 2026-10-17

### tmux mouse select, copy and paste
- Enabled left-button drag selection with automatic copy to tmux buffer and attempted system clipboard via the real `~/bin/clipboard.sh` helper (X11 / Wayland).
- Added middle-click paste into the selected tmux pane, with event forwarding for applications that request mouse input; preserves native Shift+drag and terminal clipboard shortcuts.
- Shipped `scripts/tmux-mouse.conf` as a separate downloadable overlay and embedded its complete source in the offline notes with install, verification and fallback instructions.
- Added a test ensuring the standalone mouse configuration matches the embedded reference and retains keyboard copy/paste.


## V34.70.0 — 2026-10-17

### Actual clipboard.sh shipped and linked
- Added the real standalone `scripts/clipboard.sh` file in the repository (X11, Wayland, `copy|paste|check`).
- Added a direct Kali install command and GitHub file link in Section 1.3; the full script remains in the offline reference as a verifiable fallback.
- Fixed all tmux binding/diagnostic paths to point to `~/bin/clipboard.sh` instead of a helper that was documented but never committed.
- Regression test asserts the real script matches the embedded offline version, validates Bash syntax and preserves the tmux-only clipboard fallback.


## V34.69.0 — 2026-10-17

### Fix Shift+Y desktop clipboard guidance
- Replaced the brittle X11-only tmux clipboard binding with a `~/bin/tmux-clipboard.sh` helper for X11 (`xclip`) and Wayland (`wl-copy` / `wl-paste`).
- Kept `y` and prefix + `]` as the dependable tmux internal-buffer workflow regardless of desktop clipboard access.
- Added install instructions, harmless clipboard echo test, tmux binding inspection, display/remote-desktop troubleshooting and warnings about clipboard sharing boundaries.
- Added a regression test for Bash syntax and tmux bindings in the reference.


## V34.68.0 — 2026-10-17

### Full light mode for the entire OSCP workspace
- Unified the top-bar toggle and Full Reference day/night switch: both now control the complete app and retain the preference locally.
- Light mode changes the page, left navigation, active links, top bar, search/inputs, action buttons, card panels, dialogs, reference TOC, and code blocks to a matching high-contrast light palette.
- Dark mode restores the existing slate appearance. Kept V34.66 safe grid widths, one-column reader shortcuts and command wrapping intact.
- Added accessibility color contrast assertions and a browser-level smoke check for both theme switches, sidebar and full-reference colours.


## V34.67.0 — 2026-10-17

### Readable, contrast-checked colors without layout regression
- Restyled the dark app shell with less harsh blue-grey cards, readable navigation, clear selected actions and subdued separators; made no changes to the app's sizing, columns or wrapping.
- Gave daytime reference pages soft neutral paper, dark ink, obvious links/headings, readable inline code, and restrained tables/quotes. Night notes use charcoal-slate with high-contrast teal links and bright commands.
- Added a Day notes / Night notes button inside Full Reference (including immersive mode) with local preference and synchronization with the existing top-bar toggle.
- Added WCAG AA text color pair assertions and browser tests for theme toggling, computed colors, word wrapping and sidebar widths.


## V34.66.0 — 2026-10-17

### Fix cramped theme and per-character text wrapping
- Kept the proven main app shell palette/layout, scoping eye-comfort colors to the reference only.
- Replaced the reader's cramped three-column shortcuts with full-width rows; guarded reader widths and restored normal word wrapping.
- Kept commands in horizontally scrollable preformatted blocks and mobile reading in one column.
- Preserved soft-paper and dusk modes; added static/browser layout regression coverage.


## V34.65.0 — 2026-10-17

### One-machine-per-session exam workflow and eye-comfort theme
- Replaced the first legacy navigation block with a copyable, compact multi-target quickstart: separate standalone and AD tmux sessions, explicit unique listener ports, per-target environment verification and target-local Nmap output.
- Documented that `target.sh` attaches/switches to its session, so sequential invocations require detaching or a second terminal. The optional `AD_set` session is notes-only; never use global `export IP`.
- Added a reader-sidebar Start here button and shortened the Setup / During exam labels, preserving existing deep links.
- Added eye-comfort slate shell and soft-paper full reference with a matching gentle dusk toggle, clearer selected navigation, low-glare code blocks and readable spacing. Print remains light.
- Added deterministic regression coverage for multi-host quickstart, navigation and theme source contracts.


## V34.64.0 — 2026-10-17

### Default NSE, explicit Nikto and tmux clipboard correction
- Made the Nmap workflow run `-sV` for targeted version detection in Step 2 and `--script=default` in Step 4, avoiding duplicated default NSE scans and replacing the required script-name placeholder.
- Added a clear Nmap-to-HTTP enumeration handoff and surfaced Nikto immediately after the confirmed HTTP(S) endpoint fingerprint, with distinct HTTP/HTTPS output files and manual validation guidance.
- Explained that Shift+Y in tmux copy mode **copies** to the X11 clipboard, not pastes; added Ctrl+A then capital Y to paste from that clipboard. Redirected xclip stdout to avoid tmux copy-mode hangs and expanded binding/X11 diagnostics.
- Added deterministic source tests for these exam-time commands and clipboard bindings.


## V34.63.0 — 2026-10-17

### Per-machine OSCP terminal workflows
- Replaced the misleading global `export IP=10.10.10.x` pre-engagement example with a pre-exam verification flow and clearly identified per-machine `IP`, `TARGET`, `LHOST`, `LPORT`, optional `DOMAIN` and `DC` variables.
- Reworked `~/bin/target.sh` so tmux `new-session -e` seeds the target-specific environment before the very first pane starts, masking any tmux global host variables, rather than injecting `export IP` into a pane after creation.
- Added `--ip`, `--domain`, `--dc`, `--lport` options, IPv4/port validation, session identity checking, clear behavior when reattaching, and a `tun0`-derived LHOST.
- Updated the During Exam runbook for distinct standalone sessions, individual AD DC/member machine sessions, and optional `AD_set` coordination with intentionally blank IP. Emphasized that `tmux set-environment` does not update already running shells.
- Standardized runnable examples to `~/bin/target.sh` so a shell PATH update is not required. Kept Nmap output folder initialization only in section 3.1 and removed conflicting shared `newbox` instructions.
- Added an executable mocked-tmux Bash regression test for two standalone machines, AD member and AD coordination session, including invalid IP rejection and per-host workspace isolation.


## V34.62.0 — 2026-10-16

### Full-screen reference and separate exam phases
- Added an immersive **Full screen** toggle to Full Reference with browser fullscreen when available and a CSS-only fallback, a persistent Exit control and responsive layouts.
- Added a searchable, sticky **left-side reference navigation**, grouped by the actual embedded section headings and loaded after offline reference hydration. Every section uses the existing `openRef` workflow, preserving deep links and search.
- Added quick links for **Pre-exam tmux setup** and **During-exam tmux operations**, keeping installation/config/scripts before the exam and target sessions/copy/paste/pane/log management in a distinct During Exam reference section.
- Kept the original pre-exam tmux anchor for existing bookmarks and linked between pre-exam setup and the exam runbook.
- Added static and headless-browser regressions for reader navigation, fullscreen fallback, mobile/sidebar controls and the separated tmux anchors.


## V34.61.0 — 2026-10-16

### Keyboard shortcut reliability
- Fixed the web app's central Alt shortcut routing conflict: Alt+H was routed to Hypothesis before the Active Work panel; Alt+I was routed to Reliability before the Notes Index. Their designated feature handlers now own those keys.
- Added browser-safe, typing-aware two-key **G then key** navigation with a 2-second expiry: G→L Linux; G→W Windows; G→A AD; G→C Exam Clock; G→T Method Trees; G→B Bank Proof; G→P Palette; G→H Work State; G→I Notes Index; G→N Quick Note, plus other workflow shortcuts.
- Updated the in-app help dialog with clear directions and removed the duplicate/misleading Alt+Y entry. The existing Alt shortcuts remain best-effort where browsers intercept them.
- Made tmux Ctrl+A [ and Ctrl+A ] explicit, decoupled lowercase y from X11 clipboard availability and assigned uppercase Y to optional xclip desktop copying. Added source reload and live binding diagnostics in Full Reference.
- Added unit and browser smoke regression checks for shortcut routing, editing safety, Alt conflicts and tmux configuration.


## V34.60.0 — 2026-10-14

### Exam clock fix and tmux copy-mode reference
- Fixed the 1-second Exam Clock countdown refresh overwriting the editable `datetime-local` exam start. The input now stays untouched while editing; restoring a session explicitly synchronizes the saved start.
- Added date/time validity checks, clear saved/unsaved feedback and `Use current time as start` auto-save. Countdown still follows the locally saved start, with the official proctor clock authoritative.
- Expanded Full Reference → tmux Setup with `Ctrl+A [` → `v` select → `y` copy, `Ctrl+A ]` internal paste, `Ctrl+Shift+V` desktop paste, scrollback navigation/search, Shift+drag and `xclip` troubleshooting.
- Removed the duplicate `nmap` directory from `target.sh` tmux session setup. Nmap workflow section 3.1 owns `mkdir -p scans/nmap`; aligned the tmux daily-use example with `scans/nmap`.
- Added regression tests for uninterrupted clock editing and Nmap folder ownership; browser smoke checks clock save, countdown, persistence and clear.


## V34.59.0 — 2026-10-13

### Dedicated Windows and Active Directory winning-step desks
- Reorganized **WIN Windows** so its existing 12 target-aware post-shell → Administrator/SYSTEM checklist appears first, with an exam-time winning line, three-condition validation gate and Bank Proof shortcut. Existing Windows coverage and commands are retained.
- Added a dedicated **WIN AD** 12-step workflow: DC/DNS/time; prove account or anonymous access; SMB/LDAP visibility; targeted Kerberos; BloodHound; AD CS; manual ACL validation; credential-material routing; one verified edge with rollback; member-host access; new-token re-enumeration; domain objective and evidence.
- Preserved the existing issued-credential sprint, AD fallback toolbox, Rubeus/material routers, BloodHound execution planner, failure decoder, username generator and AD ten-case map beneath the new WIN AD steps.
- Kept Windows and AD selected targets and checked steps distinct, while retaining secret-free session backup/restore. Added simple-mode navigation, Start shortcuts, Method Tree routes, command-palette search, health checks and tests.
- New AD rendering uses DOM nodes rather than adding to the DOM-safety ratchet. No runtime network dependency or AI functionality.


## V34.58.0 — 2026-10-13

### Win Linux exam desk
- Added a target-aware **WIN Linux** exam desk mirroring the existing Windows/AD workflow: 12 ordered post-shell → root winning steps, per-target completion state, copyable commands, deep-reference jumps, reset controls, and session backup/restore integration.
- Added a Linux winning line and three-condition validation gate (privileged context + controllable object + reliable trigger), with explicit branches for secrets, sudo, SUID/SGID/capabilities, cron/systemd, root processes/local services, writable dependencies, containers/mounts/NFS, and kernel/package CVEs last.
- Wired WIN Linux into the left navigation, Start screen, Linux method tree, command palette, simple-mode navigation, Alt+L shortcut, health checks and regression tests.
- Clarified product structure: **WIN Windows** remains the combined Windows + Active Directory exam desk; **WIN Linux** is the standalone Linux shell → root desk. Root proof closure remains aligned with the embedded OffSec proof/evidence rules.


## V34.57.0 — 2026-10-11

### Nishang secondary PowerShell fallback
- Added a searchable Nishang reference under Windows transfer and shell execution, with explicit import/invocation examples and listener preparation.
- Kept Nishang secondary to built-in Windows shell/transfer options and added OffSec rules-sensitive module-selection guidance.
- Kept the offline-first app architecture unchanged; published HTML/README are regenerated by the main-branch GitHub workflow.

## V34.56.0 — 2026-10-07

### OSCPDB pre-exam resource
- Added `https://oscpdb.vercel.app/` to the Online Resource Desk under the searchable tag `[ONLINE:OSCPDB]`.
- Kept the exam app offline-first: OSCPDB is a navigational reference only and is not loaded as a runtime dependency.
- Added an explicit warning that OSCPDB is not an OffSec whitelist and that its current AI Reasoning area should be treated as pre-exam-only because OSCP+ currently prohibits AI/LLM chatbot assistance during the exam/reporting phase.
- Added tests that lock the URL, privacy/rule warning and pre-exam positioning.


## V34.55.0 — 2026-10-04

### Exam freeze and encrypted-backup failure UX
- Fixed blank encrypted-backup failure feedback: AES-GCM `OperationError` now becomes `Wrong passphrase or corrupted backup file.` before the existing backup-test UI renders the error.
- Added an executable regression that triggers a real AES-GCM authentication failure with the wrong key and verifies the stable actionable message; non-auth decrypt errors keep their original useful message.
- Kept `03-core-app.js` unchanged at its 332,081-byte downward-only ratchet; the fix lives in a small late-bound freeze layer and does not change the session schema, storage namespace or offline model.
- Declared the app in exam freeze: no new features, architecture migrations or proactive hardening before OSCP unless real practice exposes a reproducible problem or current OffSec rules materially change.

## V34.54.0 — 2026-10-04

### Legacy core storage extraction
- Moved defensive saved-state parsing and storage helpers (safeStoredJSON/Array/Record and safeStoreSet/Get/Remove) out of `03-core-app.js` into the parser-first `01-storage-guard.js` module without changing the storage namespace or session schema.
- Lowered the legacy-core byte ratchet from 334,255 to 332,081 bytes, creating 2,174 bytes of real headroom instead of raising the cap.
- Added isolated behavior tests for malformed JSON, wrong-shaped state, normal persistence, read/write/remove failures and the in-memory storage fallback.
- Added source-hygiene and unit ownership guards that require the storage layer to load before the core and prevent the extracted helpers from drifting back into `03-core-app.js`.
- Kept the generated app single-file/offline-first; no runtime network dependency, schema migration or new operating mode was introduced.

## V34.53.0 — 2026-10-04

### Access-truth defensive hardening
- Fixed a latent `accessRecordStale()` null/undefined dereference; missing records now fail closed as not stale instead of throwing.
- Added a real browser self-test that invokes `accessRecordStale()` with null, undefined, stale and untested records, so Chromium CI now verifies behavior rather than only source markers.
- No current UI call site was failing: all live callers normalize records through `accessRecord()`. This is defensive hardening for malformed/future callers.
- Legacy `03-core-app.js` remains unchanged at its 334,255-byte ratchet cap; the next feature touching it still requires extraction first.

## V34.52.0 — 2026-10-04

### Repository hygiene and major-module coverage
- Removed the obsolete V34.51 source-migration find/replace shim from both CI jobs; verification now runs only committed source, and the generated-artifact job only rebuilds/synchronizes `index.html` and README.
- Added direct deterministic contracts for the large Windows strategy and handoff/access-truth modules so their critical workflow data, privilege branches, resume fields, secret-risk scanning, access outcomes and protocols are no longer covered only incidentally.
- Added explicit npm metadata `"license": "UNLICENSED"` to match the repository's all-rights-reserved `LICENSE`.
- Clarified that numeric source prefixes are startup/dependency bands rather than unique ordinals; tied bands are permitted only when their authoritative order is explicit in the template/build pipeline.
- Build output now reports remaining soft-limit headroom as well as hard-limit headroom, making artifact growth visible before the warning threshold is crossed.
- Preserved the single-file, offline-first reference payload rather than externalizing methodology content solely to reduce artifact size.

## V34.51.0 — 2026-10-03

### Import ownership, persistence and reliability correction
- Removed superseded legacy import `.onchange` handlers from the core and handoff layer; `26-v35-import-safety.js` is now the single import owner and browser/self-tests assert exact handler identity.
- Centralized the current session schema as `SESSION_SCHEMA_VERSION`; current session and target exports, validators and import guards consume the same value.
- Orphaned `activeTargetId` is now a recoverable warning and is repaired to the first imported target; duplicate/missing IDs and future schemas remain hard failures.
- Imports now check conservative storage headroom and verify critical localStorage keys by reading them back after restore; persistence mismatch triggers automatic rollback.
- Added localStorage fault injection that forces a quota-style write failure and proves both in-memory and persisted state roll back to the pre-import session while retaining the recovery snapshot.
- Added representative import fixtures for schemas 1, 9, 16 and 19 and a Chromium gate that restores each through the current build.
- Reduced secret-lint noise: bare 32/64-character proof values and unlabeled MD5/SHA digests no longer warn; acknowledged `kind|path` findings prompt only once per browser tab.
- Backup freshness is now configurable (30m/1h/2h/4h) with stronger due-soon, expired and missing visual states.
- Removed dead handler code from the legacy core, reducing it to 334,255 bytes, and tightened the quality ratchet to the exact current size.
- Added permanent source-hygiene and downward-only ratchet checks, `ROADMAP.md`, updated import-safety/release docs, and a CI-only create→clock→export→wipe→restore→compare lifecycle dry run.
- Verified GitHub Action SHA pins against the `v7.0.1` checkout and `v7.0.0` setup-node tag refs; Dependabot remains enabled for Actions updates.

## V34.50.0 — 2026-10-03

### Transactional import / restore safety
- Normal session, encrypted session and target-only imports now validate before mutation and require a pre-restore recovery snapshot.
- Restore/apply failures automatically roll back to the captured in-memory session while retaining the pre-restore recovery snapshot.
- Added post-restore state validation so a restore that produces invalid state is treated as a failed transaction and rolled back.
- Added pure malformed/truncated/oversized/wrong-shaped/future-schema regression coverage and transaction rollback tests.
- Added a dedicated Chromium import-safety gate covering transactional wiring, supported schema compatibility and rollback behavior.
- Added `docs/IMPORT-SAFETY.md`; no new background loop, network dependency or legacy-core growth was introduced.

## V34.49.0 — 2026-10-03

### Exam reliability safety
- Added an isolated reliability module instead of growing the legacy core.
- Added a Session reliability preflight for browser storage round-trip, storage headroom, secret-free backup schema/integrity round-trip, free-text secret lint, search/reference availability, build metadata, clock sanity, saved-state parse health and external-backup freshness.
- Added an app-owned localStorage meter using a conservative 5 MB planning budget with a warning at 70%; actual browser quota remains browser-dependent.
- Secret-free session export and clipboard recovery now warn before continuing when credential/hash/key/token-like material is detected in free-text notes or report fields; detected values are never echoed by the scanner.
- Added one-click secret-free backup controls to Session and the exam-clock controls.
- Added pure regression tests plus a dedicated Chromium reliability-safety gate.
- No schema migration, IndexedDB dependency, background polling loop or automatic network activity was added.

## V34.48.0 — 2026-10-03

### README and documentation cleanup
- Reduced `README.md` to the information that is useful for opening, using, validating and maintaining the exam app.
- Removed release-history detail, size-policy detail and retired backlog material from the README; those belong in dedicated docs/validation output.
- Deleted `docs/IMPROVEMENT-TRACKER.md` and removed live documentation dependencies on the retired 100-item tracker.
- Updated the stable-release checklist to use current quality ratchets, known limitations and preflight checks instead.
- No exam runtime behavior changed.

## V34.47.0 — 2026-10-03

### Repository and release hardening
- README version is synchronized from `src/meta/build.json`; validation rejects README/package/build metadata drift.
- Added a changelog gate requiring the first release entry to match the current build version/date.
- Replaced the nearly-exhausted 1.5 MB hard artifact limit with an explicit quality policy: warn at 1.50 MB and fail at 1.75 MB.
- Added downward-only quality ratchets for audited `innerHTML` assignments and maximum legacy `03-core-app.js` size.
- GitHub Actions are pinned to immutable commit SHAs corresponding to checkout v7.0.1 and setup-node v7.0.0.
- Added Dependabot updates for GitHub Actions.
- Split CI permissions: verification is read-only; only the main-only generated-artifact sync job gets `contents: write`.
- Pull requests now fail when generated `index.html` or the README version block is not committed.
- Added an explicit all-rights-reserved `LICENSE` notice; no open-source license is granted by default.

## V34.46.0 — 2026-10-03

### Kali toolchain readiness
- Added capability-based pre-exam Kali readiness checks to Best Tools.
- Added a local-only inventory script that checks command availability without installing, updating, or contacting the network.
- Readiness accepts equivalent tools for the same exam job instead of requiring one exact package name.
- Added unit and Chromium coverage for complete-toolchain and missing-critical-tool states.

## V34.45.0 — 2026-10-03

### Exam-time tooling defaults
- Added Primary → Fallback → Specialist ladders for discovery, web, SMB, AD, privesc, shell handling, pivoting, cracking and exploit research.
- Added Penelope OSCP-safe mode as a recommended shell-handler option.
- Added RustHound-CE, smbclient-ng and RustScan as deliberately conditional fallbacks.
- Added a tool-switch gate: read exact error → validate failing layer → try one fallback → rotate if evidence does not improve.

## V34.44.0 — 2026-10-03

### Online Resource Desk
- Added curated official and community references for OffSec rules, Linux, Windows, AD, web, pivoting and exploit research.
- Added search tags such as `[ONLINE:AD]`, `[ONLINE:WEB]`, `[ONLINE:PIVOT]` and `[ONLINE:CVE]`.
- Added guidance to keep exam credentials, hashes, tickets, flags and screenshots out of random third-party services.

## V34.43.0 — 2026-10-03

### Research-backed exam operating loop
- Added MAP → CHOOSE → RESET → BANK → REPRODUCE guidance derived from recurring 2026 passer signals and current OffSec rules.
- Added state-aware Fresh-Eyes Reset flows for web, Linux, Windows, AD and pivoting.
- Added live exam-state metrics and explicit bank-before-reset behavior when point-bearing evidence exists.

## V34.42.0 — 2026-10-03

### Full Reference find navigation
- Added a dedicated in-reference finder with all-match highlighting, active-match emphasis, current/total and remaining counts.
- Added Previous/Next, Enter/Shift+Enter and F3/Shift+F3 navigation with wrapping.
- Hidden matches inside collapsed `<details>` now open automatically.
- Preserved the existing global fuzzy search behavior.

## V34.39.0 — 2026-10-03

### Context-aware Next Actions
- Added deterministic active-target recommendations from role, stage, services, access and evidence state.
- Capped recommendations to a small exam-time queue and deep-linked them into existing methodology instead of creating another large page.

## V34.38.0 — 2026-10-01

### Proof closure guard
- Added a five-step Bank the Points checklist, fast Linux/Windows proof-capture commands and explicit manual-verification state.
- Added dedicated proof-bank regressions and current OffSec evidence-workflow research notes.

## V34.37.0 — 2026-10-01

### Search language aliases
- Added exam-language-aware aliases such as subdomain/vhost/hosts, privesc/privilege escalation, pivot/tunnel/Ligolo, BloodHound collectors, Kerberoast/SPN and upload/transfer.

## V34.36.0 — 2026-09-30

### Search-to-reference collapsed-section fix
- Global search body-text hits now route to the exact collapsed reference section and expand all ancestor `<details>` elements before scrolling/highlighting.

## Earlier V34 history

Detailed earlier release notes remain available in repository history and in the reliability/research documentation under `docs/`, especially `docs/ARCHITECTURE.md` and `docs/archive/RESEARCH-*.md`.
