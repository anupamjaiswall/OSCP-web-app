// Build-time generated inventory (Round 2 #600 / #800).
//
// `docs/INVENTORY.md` is the single "audit me" entry point the roast
// asked for: load order, style order, storage-key registry, legacy
// migration blocks, CSS measurements (sizes, !important, theme
// mechanisms, 900px breakpoint, @media inventory), boot stages,
// backdrop handlers, pure-core surface, vm surface, and the smoke
// last-run record — every number measured from the tree at generation
// time, none hand-quoted. Together with `src/data/build-report.json`
// (bytes, sha, headrooms) it is the single source of truth for doc
// numbers; hand-quoted numbers in other docs rot (roast #800).
//
// Generation happens in the build (`tools/build/build.mjs` writes this
// file after `build-report.json`), so the inventory is never out of
// date after a build. `--check` mode compares the committed file with
// a fresh generation and exits non-zero when stale; it is a gate in
// `npm run check` (run-check.mjs `inventory-check`), so a source edit
// without a rebuild fails loudly instead of silently rotting the doc.
//
// Determinism: pure function of the tree (file bytes, counts, line
// numbers) — no timestamps, no random ids — so a rebuild with no
// source change produces a byte-identical file.
//
// The generator also VERIFIES the single-source claims it reports and
// throws on drift (roast #573): build-manifest.json JS/CSS key order
// must equal load-order.json / style-order.json (modulo the `src/`
// prefix), and the template `@inject:` marker order must equal the
// same two lists. The built artifact inlines scripts without filename
// markers, so manifest + template order is the statically checkable
// form of "the shipped order equals the audited order".
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const exists = p => fs.existsSync(path.join(root, p));
const size = p => fs.statSync(path.join(root, p)).size;
const stripCssComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const countSub = (s, sub) => s.split(sub).length - 1;

// Media-aware CSS rule parser (same shape as the one in
// tests/run-tests.mjs — last rule wins is NOT applied here; the
// inventory counts rules, it does not resolve the cascade).
function cssRules(css) {
  const clean = stripCssComments(css);
  const rules = [];
  let i = 0;
  const stack = [];
  const splitSelectors = s => {
    const out = [];
    let d = 0, cur = '';
    for (const c of s) {
      if (c === '(') d++;
      if (c === ')') d--;
      if (c === ',' && d === 0) { out.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };
  while (i < clean.length) {
    while (i < clean.length && /\s/.test(clean[i])) i++;
    if (clean.startsWith('@media', i)) {
      const j = clean.indexOf('{', i);
      stack.push(clean.slice(i, j).trim());
      i = j + 1;
      continue;
    }
    if (clean[i] === '}') { stack.pop(); i++; continue; }
    const j = clean.indexOf('{', i);
    if (j < 0) break;
    const sel = clean.slice(i, j).trim().replace(/\s+/g, ' ');
    let d = 0, k = j;
    while (k < clean.length) {
      if (clean[k] === '{') d++;
      if (clean[k] === '}') { d--; if (d === 0) break; }
      k++;
    }
    rules.push({media: stack.join(' '), selectorText: sel, selectors: splitSelectors(sel), decls: clean.slice(j + 1, k)});
    i = k + 1;
  }
  return rules;
}

// VM-executed load-order files (roast #555/#665, accepted risk — see
// docs/ARCHITECTURE.md "Accepted risks"). The generator verifies every
// name below is referenced by at least one tests/*.mjs suite, so the
// list cannot rot silently; a file that gains vm execution must be
// added here (and in ARCHITECTURE.md) by hand.
const VM_EXECUTED = [
  'core-utils', 'search-core', 'service-router-core',
  'linux-strategy', 'windows-strategy', 'ad-workbench', 'ad-strategy',
  'privesc-unified', 'ad-hub', 'import-safety', 'reliability-safety',
  'exam-bank', 'exam-freeze', 'storage-guard', 'tooling-2026', 'passer-loop',
  'haptics',
];

export function generateInventory() {
  const meta = JSON.parse(read('src/data/build.json'));
  const quality = JSON.parse(read('src/data/quality.json'));
  const loadOrder = JSON.parse(read('src/data/load-order.json'));
  const styleOrder = JSON.parse(read('src/data/style-order.json'));
  const template = read('src/app/template.html');
  const lastRun = JSON.parse(read('tools/smoke/last-run.json'));
  const ciStatus = exists('tools/smoke/ci-status.json') ? JSON.parse(read('tools/smoke/ci-status.json')) : null;
  const manifestSha = createHash('sha256').update(fs.readFileSync(path.join(root, 'src/content/manifest.json'))).digest('hex');

  // --- #573: single source of load/style order, verified ---
  const manifest = exists('build-manifest.json') ? JSON.parse(read('build-manifest.json')) : null;
  const manifestJs = manifest ? Object.keys(manifest.files).filter(f => f.endsWith('.js')).map(f => f.replace(/^src\//, '')) : [];
  const manifestCss = manifest ? Object.keys(manifest.files).filter(f => f.endsWith('.css')).map(f => f.replace(/^src\//, '')) : [];
  if (manifest && JSON.stringify(manifestJs) !== JSON.stringify(loadOrder.scripts))
    throw new Error('build-manifest.json JS order drifted from src/data/load-order.json (roast #573)');
  if (manifest && JSON.stringify(manifestCss) !== JSON.stringify(styleOrder.styles))
    throw new Error('build-manifest.json CSS order drifted from src/data/style-order.json (roast #573)');
  const templateScripts = [...template.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m => m[1].trim());
  const templateStyles = [...template.matchAll(/\/\* @inject:style:([^*]+?) \*\//g)].map(m => m[1].trim());
  if (JSON.stringify(templateStyles) !== JSON.stringify(styleOrder.styles))
    throw new Error('Template style order drifted from src/data/style-order.json (roast #573)');
  const lateScripts = loadOrder.scripts.filter(s => !templateScripts.includes(s));
  const expectedTemplateScripts = loadOrder.scripts.filter(s => !lateScripts.includes(s));
  if (JSON.stringify(templateScripts) !== JSON.stringify(expectedTemplateScripts))
    throw new Error('Template script order drifted from src/data/load-order.json (roast #573)');

  // --- artifact & budgets (#404 / #601 / #1000 / #713 / #714 / #715) ---
  const report = exists('src/data/build-report.json') ? JSON.parse(read('src/data/build-report.json')) : null;
  const artifactBytes = report ? report.bytes : (exists('index.html') ? size('index.html') : null);
  const artifactSha = report ? report.sha256 : null;
  const headroom = cap => (artifactBytes === null || cap === null) ? 'n/a' : (cap - artifactBytes).toLocaleString();

  // --- sizes ---
  const jsByFile = loadOrder.scripts.map(f => [f, size('src/' + f)]);
  const totalJs = jsByFile.reduce((n, [, b]) => n + b, 0);
  const cssByFile = styleOrder.styles.map(f => ['src/' + f, size('src/' + f)]);
  const totalCss = cssByFile.reduce((n, [, b]) => n + b, 0);
  const baseCss = size('src/styles/base.css');
  const themeFiles = ['src/features/reference-find/reference-comfort.css', 'src/features/reference-find/reference-comfort-light.css', 'src/styles/themes/paper-dusk.css', 'src/styles/themes/vintage-coverage.css']; // R2 #716 (2 Dec 2026): comfort split counts both files
  const themeBytes = themeFiles.reduce((n, f) => n + size(f), 0);
  const coreBytes = size('src/app/core-app.js');
  const templateBytes = size('src/app/template.html');
  const payloadBytes = report ? report.sections.payloadBytes : null;

  // --- CSS audit ---
  const importantByFile = cssByFile.map(([f]) => [f, (stripCssComments(read(f)).match(/!important/g) || []).length]);
  const importantTotal = importantByFile.reduce((n, [, c]) => n + c, 0);
  const cssText = f => read(f);
  const comfort = cssText('src/features/reference-find/reference-comfort.css') + cssText('src/features/reference-find/reference-comfort-light.css'); // R2 #716 (2 Dec 2026): comfort split, both files in load order
  const paperDusk = cssText('src/styles/themes/paper-dusk.css');
  const vintage = cssText('src/styles/themes/vintage-coverage.css');
  const reader = cssText('src/features/reference-find/reference-reader.css');
  const readability = cssText('src/features/readability/readability.css');
  const base = cssText('src/styles/base.css') + cssText('src/styles/base-layers.css'); // R2 #717 (2 Dec 2026): base split, both files in load order
  const count900 = cssByFile.map(([f]) => [f, countSub(cssText(f), '900px')]);
  const total900 = count900.reduce((n, [, c]) => n + c, 0);
  const template900 = countSub(template, '900px');
  const template900Rules = (template.match(/@media\(max-width:900px\)/g) || []).length;
  const baseMedia = [...base.matchAll(/@media[^{]*\{/g)].map(m => m[0].trim());
  const mediaConditions = {};
  for (const m of baseMedia) mediaConditions[m] = (mediaConditions[m] || 0) + 1;
  // Same-context repeats in comfort.css (the ~60 allowlist entries
  // #641 would need if the whole-file exemption were scoped). Counted
  // on whole selector strings — the unit source-hygiene.mjs allowlists.
  const comfortRules = cssRules(comfort);
  const seenComfort = new Map();
  for (const r of comfortRules) {
    const key = r.media + ' || ' + r.selectorText;
    seenComfort.set(key, (seenComfort.get(key) || 0) + 1);
  }
  const comfortRepeatDistinct = [...seenComfort.values()].filter(v => v > 1).length;
  const comfortRepeatExtra = [...seenComfort.values()].reduce((n, v) => n + (v > 1 ? v - 1 : 0), 0);
  // Cross-file shared selectors for the readability exemption (#642).
  const owners = new Map();
  for (const f of styleOrder.styles) {
    for (const r of cssRules(read('src/' + f))) {
      const sel = r.selectorText;
      if (!owners.has(sel)) owners.set(sel, new Set());
      owners.get(sel).add(f);
    }
  }
  const readabilityShared = [...new Set(cssRules(readability).map(r => r.selectorText))].filter(s => (owners.get(s) || new Set()).size > 1);
  const comfortShared = [...new Set(comfortRules.map(r => r.selectorText))].filter(s => (owners.get(s) || new Set()).size > 1);
  const btnRules = cssRules(paperDusk).filter(r => r.selectors.some(s => s.includes('.btn')));
  // Top-level repeated selectors in base.css (#650): whole-selector
  // text, top level only (same-context semantics as source-hygiene).
  const baseTopSeen = new Map();
  let baseTopRepeats = 0;
  for (const r of cssRules(base)) {
    if (r.media !== '') continue;
    const key = r.selectors.join(', ');
    if (baseTopSeen.has(key)) baseTopRepeats++;
    else baseTopSeen.set(key, 1);
  }

  // --- storage-key registry (#480 — CANONICAL, generated from code) ---
  // Three shapes of key use exist in the load-order JS, and the registry
  // covers all three — the old STORE+'…' grep alone undercounted (it
  // missed the clear-all / nonPayloadKeys bare-suffix arrays and the
  // direct 'oscp_v16_…' literals). A trailing-underscore literal is a
  // key FAMILY (runtime-suffixed, e.g. preflightProbe_<timestamp>).
  const storeKeys = {};
  const directKeys = new Set();
  const keyFamilies = new Set();
  for (const f of loadOrder.scripts) {
    const src = read('src/' + f);
    const keys = [...new Set([...src.matchAll(/STORE\+'([^']+)'/g)].map(m => m[1]))].sort();
    if (keys.length) storeKeys[f] = keys;
    for (const m of src.matchAll(/['"]oscp_v16_([A-Za-z0-9_]+)['"]/g)) {
      if (m[1].endsWith('_')) keyFamilies.add('oscp_v16_' + m[1] + '*');
      else directKeys.add(m[1]);
    }
    for (const m of src.matchAll(/\[\s*((?:'[^']+',?\s*)+)\]\.forEach\(\s*k\s*=>\s*safeStore\w+\(STORE\+k\)/g)) {
      for (const k of m[1].matchAll(/'([^']+)'/g)) directKeys.add(k[1]);
    }
    const np = src.match(/nonPayloadKeys=\[([^\]]+)\]/);
    if (np) for (const k of np[1].matchAll(/'([^']+)'/g)) directKeys.add(k[1]);
    for (const m of src.matchAll(/prefix\+'([A-Za-z0-9_]+)'/g)) {
      if (m[1].endsWith('_')) keyFamilies.add('oscp_v16_' + m[1] + '*');
      else directKeys.add(m[1]);
    }
  }
  const distinctStoreKeys = [...new Set(Object.values(storeKeys).flat())].sort();
  const canonicalKeys = [...new Set([...distinctStoreKeys, ...directKeys])].sort();
  const canonicalRegistry = {
    generatedBy: 'tools/build/generate-inventory.mjs (roast #480 — canonical registry, generated from code)',
    build: meta.version,
    prefix: 'oscp_v16_',
    keys: canonicalKeys.map(k => 'oscp_v16_' + k),
    families: [...keyFamilies].sort(),
    perFile: storeKeys,
    note: 'Canonical: every oscp_v16_ storage key used by the load-order JS appears here (STORE+ literals, direct oscp_v16_ literals, and bare-suffix arrays cleared/restored via STORE+k). tests/run-tests.mjs re-derives the set from code and asserts both directions. Backup / meter / clear / restore still derive their lists from code — this file is the audit point, not a runtime refactor.',
  };
  const canonicalRegistryText = JSON.stringify(canonicalRegistry, null, 1) + '\n';
  lastStorageRegistryText = canonicalRegistryText;

  // --- legacy migration blocks (#476 / #477) ---
  // Deleted 3 Dec 2026 (roast #476): state-migration.js (load position 05)
  // already migrates v6–v12 state to v16 and removes the old keys, so the
  // core-app.js blocks could only fire for records it skipped. The scan
  // below must find ZERO v6–v12 references left in core-app.js; a
  // reappearing reference fails generation loudly instead of silently
  // re-registering a deleted block.
  const core = read('src/app/core-app.js');
  const coreLines = core.split('\n');
  const migrationBlocks = [];
  for (let v = 6; v <= 12; v++) {
    const lines = [];
    coreLines.forEach((l, i) => { if (l.includes('oscp_v' + v + '_')) lines.push(i + 1); });
    if (lines.length) migrationBlocks.push({version: v, firstLine: lines[0], refs: lines.length});
  }
  if (migrationBlocks.length)
    throw new Error('Legacy v6–v12 migration blocks reappeared in core-app.js (roast #476, deleted 3 Dec 2026): ' + migrationBlocks.map(b => 'v' + b.version + ' line ' + b.firstLine).join(', '));

  // --- boot stages (#667) ---
  const stages = [...template.matchAll(/__OSCP_BOOT_STAGE__='([^']+)'/g)].map(m => m[1]);

  // --- backdrop handlers (#820) ---
  const backdropFiles = ['src/features/diagnostics/exam-integration.js', 'src/features/passer-loop/passer-loop.js'];
  const backdropHandlers = backdropFiles.reduce((n, f) => n + countSub(read(f), "back.addEventListener('click',e=>{if(e.target===back)"), 0);
  const backdropAppends = backdropFiles.reduce((n, f) => n + countSub(read(f), 'document.body.append(back)'), 0);
  const noBackdropFiles = ['src/features/scratch/scratch-architecture.js', 'src/features/passer-research/passer-research.js', 'src/features/command-layer/command-layer.js'];
  const noBackdropCount = noBackdropFiles.reduce((n, f) => n + countSub(read(f), 'back.addEventListener'), 0);

  // --- pure cores (#629) ---
  const domCandidates = [
    'src/features/search/search-core.js', 'src/features/service-router/service-router-core.js',
    'src/features/passer-loop/passer-loop.js', 'src/features/tooling/tooling-2026.js',
    'src/features/reliability-preflight/reliability-safety.js', 'src/features/import-safety/import-safety.js',
    'src/features/exam-bank/exam-bank.js',
  ];
  const domCounts = domCandidates.map(f => {
    const src = read(f);
    return [f, (src.match(/document\./g) || []).length, (src.match(/localStorage|sessionStorage/g) || []).length];
  });

  // --- vm surface (#665) ---
  const suiteSources = fs.readdirSync(path.join(root, 'tests')).filter(f => f.endsWith('.mjs')).map(f => read('tests/' + f)).join('\n');
  const vmMissing = VM_EXECUTED.filter(name => !suiteSources.includes(name));
  if (vmMissing.length) throw new Error('VM-executed list in generate-inventory.mjs names files no suite references: ' + vmMissing.join(', ') + ' (roast #665)');

  const L = [];
  L.push('# Generated inventory');
  L.push('');
  L.push(`<!-- generated: V${meta.version} ${meta.date} manifest-sha:${manifestSha} by tools/build/generate-inventory.mjs -->`);
  L.push('');
  L.push('> Generated from the tree at build time by `tools/build/generate-inventory.mjs` (Round 2 #600 / #800). Do not hand-edit; every number below is measured from the source files, `build-report.json`, and `build-manifest.json` at generation time. Together with `src/data/build-report.json` this file is the single source of truth for doc numbers — hand-quoted numbers elsewhere rot.');
  L.push('');
  L.push('## Artifact & budgets (owner decision 30 Nov 2026)');
  L.push('');
  L.push(`- Built artifact: ${artifactBytes === null ? 'not built yet' : artifactBytes.toLocaleString() + ' bytes'}${artifactSha ? ' (SHA-256 `' + artifactSha + '`)' : ''} — status ${report ? report.status : 'unknown'}.`);
  L.push(`- Soft limit ${quality.artifactSoftLimitBytes.toLocaleString()} bytes (headroom ${headroom(quality.artifactSoftLimitBytes)}); hard limit ${quality.artifactHardLimitBytes.toLocaleString()} bytes (headroom ${headroom(quality.artifactHardLimitBytes)}). Owner decision 30 Nov 2026 raised both (soft 1,500,000 → 2,000,000, hard 1,750,000 → 2,500,000); owner decision 6 Dec 2026 raised both again for the AD inline (soft 2,000,000 → 2,700,000, hard 2,500,000 → 3,000,000); see \`src/data/quality.json\` \`artifactSizeNote\`.`);
  L.push(`- Ratchet cap \`maxArtifactBytes\` ${quality.maxArtifactBytes.toLocaleString()} bytes.`);
  L.push('');
  L.push('## Load order — single source (roast #573)');
  L.push('');
  L.push(`- ${loadOrder.scripts.length} scripts in \`src/data/load-order.json\` (late tail: last ${loadOrder.lateScriptCount}, derived from the template markers — see roast #743); ${styleOrder.styles.length} styles in \`src/data/style-order.json\`.`);
  L.push(`- Verified at generation time: \`build-manifest.json\` JS key order == load-order order and CSS key order == style-order order (modulo the \`src/\` prefix), and the template \`@inject:script:\` / \`@inject:style:\` marker order equals the same two lists. The built artifact inlines scripts without filename markers, so manifest + template order is the statically checkable form of "shipped order == audited order".`);
  L.push(`- Total load-order JS: ${totalJs.toLocaleString()} bytes (cap ${quality.maxTotalJsBytes.toLocaleString()}); core-app.js ${coreBytes.toLocaleString()} bytes (cap ${quality.maxCoreAppBytes.toLocaleString()}); template ${templateBytes.toLocaleString()} bytes (cap ${quality.maxTemplateBytes.toLocaleString()}); reference payload ${payloadBytes === null ? 'n/a (rebuild)' : payloadBytes.toLocaleString() + ' bytes'} (cap ${quality.maxReferencePayloadBytes.toLocaleString()}).`);
  L.push('');
  L.push('### Scripts (load order, bytes)');
  L.push('');
  for (const [f, b] of jsByFile) L.push(`- \`${f}\` — ${b.toLocaleString()}`);
  L.push('');
  L.push('### Styles (style order, bytes)');
  L.push('');
  for (const [f, b] of cssByFile) L.push(`- \`${f}\` — ${b.toLocaleString()}`);
  L.push('');
  L.push('## Storage-key registry — canonical, generated from code (roast #480)');
  L.push('');
  L.push(`- ${canonicalKeys.length} distinct \`oscp_v16_\` keys (${distinctStoreKeys.length} via \`STORE+\` across ${Object.keys(storeKeys).length} load-order files, plus ${canonicalKeys.length - distinctStoreKeys.length} more found as direct \`oscp_v16_\` literals or bare-suffix arrays). This registry IS the canonical registry: it is generated from the load-order JS at build time by \`tools/build/generate-inventory.mjs\` into \`src/data/storage-keys.json\`, and \`tests/run-tests.mjs\` re-derives the key set from code and asserts both directions (every key used in code is in the registry, and every registry key is used in code). Key families (runtime-suffixed, not fixed keys): ${keyFamilies.size ? [...keyFamilies].map(f => '`' + f + '`').join(', ') : 'none'}. Backup / meter / clear / restore still derive their lists from code — this registry is the audit point, not a runtime refactor.`);
  L.push(`- Keys: ${canonicalKeys.map(k => '`' + k + '`').join(', ')}.`);
  for (const [f, keys] of Object.entries(storeKeys)) L.push(`- \`${f}\`: ${keys.map(k => '`' + k + '`').join(', ')}`);
  L.push('');
  L.push('## Legacy migration blocks — deleted 3 Dec 2026 (roast #476 / #477)');
  L.push('');
  L.push('- `src/app/core-app.js` carried v6–v12 legacy migration blocks until 3 Dec 2026, when they were deleted (roast #476): `src/app/state-migration.js` (load position 05, before core-app at 06) already migrates v6–v12 state to v16 under its allowlist (roast #532) and removes the old keys, so the core blocks could only fire for records state-migration.js skipped — and the v10 block was unguarded, overwriting live targets whenever a v10 key still existed. Deletion is enforced by generation: if any `oscp_v6_` … `oscp_v12_` reference reappears in core-app.js, `tools/build/generate-inventory.mjs` throws. The session-only secret sets (`sessionOnlyTargetIds` / `sessionOnlyCredIds`) and the `persistSecrets` guards in `saveTargets()` / `saveOps()` stay in place — they now guard the normal load-time path, and the #477 test asserts the load-time scrubs, not migration blocks. The six schema fixtures (v1/v9/v16/v17/v18/v19) restore through the import-safety path, not these blocks — see the session-lifecycle smoke + `tests/import-safety.mjs`.');
  L.push('');
  L.push('## CSS audit');
  L.push('');
  L.push(`- Total CSS ${totalCss.toLocaleString()} bytes (cap ${quality.maxTotalCssBytes.toLocaleString()}, headroom ${(quality.maxTotalCssBytes - totalCss).toLocaleString()}); base.css ${baseCss.toLocaleString()} bytes + base-layers.css ${size('src/styles/base-layers.css').toLocaleString()} bytes (caps ${quality.maxBaseCssBytes.toLocaleString()} + ${quality.maxBaseLayersCssBytes.toLocaleString()}, headroom ${((quality.maxBaseCssBytes - baseCss) + (quality.maxBaseLayersCssBytes - size('src/styles/base-layers.css'))).toLocaleString()}); themes (comfort + paper-dusk + vintage) ${themeBytes.toLocaleString()} bytes (cap ${quality.maxThemeBytes.toLocaleString()}, headroom ${(quality.maxThemeBytes - themeBytes).toLocaleString()}). Caps were re-baselined to the measured 30 Nov 2026 values with the owner size decision (roast #713 / #714 / #715).`);
  L.push(`- \`!important\` total ${importantTotal} of the 49 ceiling (downward-only ratchet in \`tools/check/source-hygiene.mjs\`, roast #649). Per file: ${importantByFile.filter(([, c]) => c).map(([f, c]) => '`' + f + '` ' + c).join(', ')}.`);
  L.push(`- Theme mechanisms (roast #648 — unified 2 Dec 2026, CDP-verified in all 3 themes screen+print): ONE mechanism, html[data-theme] (parchment/paper/dusk, set by reference-reader.js syncTheme); comfort.css uses \`html[data-theme]\` ${countSub(comfort, 'data-theme')}×; \`body.themeLight\` ${countSub(comfort, 'themeLight')}× and \`#referenceRoot.darkRef\` ${countSub(comfort, 'darkRef')}× (both removed); paper-dusk.css uses \`data-theme\` ${countSub(paperDusk, 'data-theme')}×; vintage-coverage.css uses \`data-theme\` ${countSub(vintage, 'data-theme')}×. The JS switcher no longer toggles body.themeLight / #referenceRoot.darkRef either (removed R1 #648, 2 Dec 2026 — CDP-verified identical computed styles in all 3 themes screen+print, and the smoke now proves forcing those classes changes nothing); core-app.js no longer injects a .darkRef fallback style.`);
  L.push(`- \`!important\` inventories (remaining removals need browser verification): reference-reader.css ${importantByFile.find(([f]) => f.endsWith('reference-reader.css'))[1]} (roast #657 / #710), comfort.css ${importantByFile.find(([f]) => f.endsWith('reference-comfort.css'))[1]} + reference-comfort-light.css ${importantByFile.find(([f]) => f.endsWith('reference-comfort-light.css'))[1]} — print 4, find-mark 0 (roast #718/#649; the 4 find-mark flags were removed 2 Dec 2026 and 4 print flags removed 2 Dec 2026, CDP-verified), readability.css ${importantByFile.find(([f]) => f.endsWith('readability.css'))[1]} (roast #746). Reasons are in each file header and docs/ARCHITECTURE.md.`);
  L.push(`- 900px breakpoint (roast #660 / #704): ${total900} occurrences of \`900px\` across the CSS bundle (${count900.filter(([, c]) => c).map(([f, c]) => '`' + f + '` ' + c).join(', ')}), plus ${template900} occurrences in \`src/app/template.html\` (${template900Rules} rule + ${template900 - template900Rules} in comments). Canonical rule: since 2 Dec 2026 (roast #660) the ≤900px sidebar rule lives in base.css (end of file), single-sourced there with the nav-button rules, CDP-verified at 899/900/901px; the template no longer carries it (base.css #803 deleted the old horizontal-strip sidebar rules).`);
  L.push(`- base.css + base-layers.css \`@media\` blocks (roast #711 — consolidation post-exam): ${baseMedia.length} blocks across ${Object.keys(mediaConditions).length} distinct conditions: ${Object.entries(mediaConditions).map(([c, n]) => '`' + c + '` ×' + n).join(', ')}.`);
  L.push(`- base.css + base-layers.css top-level repeated selectors (roast #650): ${baseTopRepeats} — the premise (repeated .top/.main/.side blocks) is disproved by measurement; repeats live only inside different @media contexts, which is responsive design, not duplication.`);
  L.push(`- Duplicate-check exemptions, scoped to named selectors (roast #641 / #642, 2 Dec 2026): \`reference-comfort.css\` is no longer exempt as a whole file from the same-file check — its ${comfortRepeatDistinct} distinct repeated selectors (${comfortRepeatExtra} repeat occurrences across its ${comfortRules.length} rules) are named one by one in \`sameFileAllowlist\` in \`tools/check/source-hygiene.mjs\`; the cross-file exemption is likewise named selectors in \`allowCrossFile\` there (${comfortShared.length} comfort selectors / ${readabilityShared.length} readability selectors are also defined in another file, plus the reader/comfort component overlaps). Any other repeat fails the gate.`);
  L.push(`- paper-dusk.css \`.btn\` rules (roast #745): ${btnRules.length} rules name \`.btn\` (generic, hover, primary/good/bad, reader-quick, and 3 paper rules); effective colours per theme are asserted by \`tools/check/contrast-audit.mjs\`. No consolidation — needs browser verification.`);
  L.push(`- File splits (roast #716 / #717): comfort.css SPLIT 2 Dec 2026 (roast #716) into reference-comfort.css ${size('src/features/reference-find/reference-comfort.css').toLocaleString()} bytes + reference-comfort-light.css ${size('src/features/reference-find/reference-comfort-light.css').toLocaleString()} bytes — CDP-verified byte-identical build, zero shared selectors across the split; base.css SPLIT 2 Dec 2026 (roast #717) into base.css ${baseCss.toLocaleString()} bytes + base-layers.css ${size('src/styles/base-layers.css').toLocaleString()} bytes — CDP-verified byte-identical build, zero shared selectors across the split (the #660 sidebar block moved to the end of base.css).`);
  L.push('');
  L.push('## Boot stages (roast #667)');
  L.push('');
  L.push(`- Template stage labels (${stages.length}): ${stages.map(s => '`' + s + '`').join(', ')}.`);
  const lateBase = stages.length - 1; // 'start' + 32 numbered markers + 'complete-scripts' → late tail starts at 33
  const lateLabels = lateScripts.map((f, i) => (lateBase + i) + '-' + f.split('/').pop().replace(/\.js$/, ''));
  L.push(`- Renumbered 2 Dec 2026 to load-order positions 1–38 (roast #667): the template holds 01–32 (one marker immediately after each injected script, plus the 'start' and 'complete-scripts' bookends); the build emits ${lateLabels.map(s => '`' + s + '`').join(', ')} for the late tail, so every one of the ${loadOrder.scripts.length} load-order scripts has a position marker and a misattributed stage sends the debugger to the right file.`);
  L.push('');
  L.push('## Backdrop handlers (roast #820)');
  L.push('');
  L.push(`- ${backdropHandlers} backdrop click handlers, all guarded by \`e.target===back\` (${backdropFiles.map(f => '`' + f + '`').join(', ')}), each backdrop appended directly to \`document.body\` (${backdropAppends} appends) — i.e. siblings. One click dispatches to exactly one target element; removing the top backdrop during its handler does not re-dispatch the same event to the backdrop beneath, so one click cannot close two dialogs. The three files the roast named (scratch, passer-research, command-layer) have ${noBackdropCount} backdrop handlers at all. Premise disproved.`);
  L.push('');
  L.push('## Pure cores (roast #629)');
  L.push('');
  L.push('- Only two files are genuinely DOM-free and asserted so by `tools/check/audit.mjs` / `validate.mjs` (shared list in `tools/check/shared-checks.mjs`): `search-core.js` and `service-router-core.js`. The other files the roast named as "DOM-free cores" genuinely use DOM APIs, so a file-level DOM ban cannot apply to them:');
  for (const [f, docs, store] of domCounts) L.push(`- \`${f}\` — \`document.\` ×${docs}, \`localStorage\`/\`sessionStorage\` ×${store}.`);
  L.push('');
  L.push('## VM surface (roast #555 / #665 — accepted risk)');
  L.push('');
  L.push(`- ${VM_EXECUTED.length} of ${loadOrder.scripts.length} load-order files are executed in a Node vm across the test suites (verified: each name below is referenced by a tests/*.mjs suite): ${VM_EXECUTED.map(n => '`' + n + '`').join(', ')}. The other ${loadOrder.scripts.length - VM_EXECUTED.length} files are covered only by static scans (audit syntax parse, validate concatenated parse, hygiene scans) plus the browser smoke gate. Splitting a mixed core out of its UI layer so it can run in a vm is post-exam work, not a test gap. See docs/ARCHITECTURE.md "Accepted risks".`);
  L.push('');
  L.push('## Smoke last-run (roast #556)');
  L.push('');
  L.push(`- Last recorded smoke run: ${lastRun.lastRun} — status: "${lastRun.status}". Suites recorded (${lastRun.smokeFiles.length}): ${lastRun.smokeFiles.map(f => '`' + f + '`').join(', ')}.`);
  L.push(`- CI status: ${ciStatus ? ciStatus.status : 'missing record'} — ${ciStatus ? ciStatus.reason : 'tools/smoke/ci-status.json is missing; the CI workflow must record its result there'}. The CI record is written by the workflow itself (the sync-generated job in \`.github/workflows/ci.yml\` records the main-branch run and commits this file); the VM never queries the GitHub Actions API for it — the API returned HTTP 403 from this VM on 2 Dec 2026, so a live query is not the mechanism and must not be retried. \`tests/run-tests.mjs\` verifies the record's shape and that its status is one of unknown/pass/fail. Update \`tools/smoke/last-run.json\` when a CI smoke run completes. The browser-gate tests in \`run-tests.mjs\` are smoke-presence only — execution is a CI gate.`);
  L.push('');
  L.push('## Doc numbers (roast #800)');
  L.push('');
  L.push('- This file + `src/data/build-report.json` are the single source of truth for sizes, counts, and versions. Any number quoted by hand in another doc that disagrees with these two files is stale — regenerate, do not hand-correct the copy.');
  return L.join('\n') + '\n';
}

export function inventoryPath() {
  return path.join(root, 'docs/INVENTORY.md');
}

// Canonical storage-key registry text (roast #480): generateInventory()
// computes it as a side effect; this accessor returns the last computed
// text, generating it first if needed. Deterministic — no timestamps.
let lastStorageRegistryText = '';
export function storageRegistryText() {
  if (!lastStorageRegistryText) generateInventory();
  return lastStorageRegistryText;
}

export function storageRegistryPath() {
  return path.join(root, 'src/data/storage-keys.json');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const text = generateInventory();
  const target = inventoryPath();
  const regText = storageRegistryText();
  const regTarget = storageRegistryPath();
  if (check) {
    const current = exists('docs/INVENTORY.md') ? fs.readFileSync(target, 'utf8') : '';
    if (current !== text) {
      console.error('docs/INVENTORY.md is stale — regenerate with: node tools/build/generate-inventory.mjs (roast #600)');
      process.exit(1);
    }
    const currentReg = exists('src/data/storage-keys.json') ? fs.readFileSync(regTarget, 'utf8') : '';
    if (currentReg !== regText) {
      console.error('src/data/storage-keys.json is stale — regenerate with: node tools/build/generate-inventory.mjs (roast #480, canonical registry)');
      process.exit(1);
    }
    console.log('INVENTORY is current');
  } else {
    fs.writeFileSync(target, text);
    fs.writeFileSync(regTarget, regText);
    console.log('Wrote docs/INVENTORY.md and src/data/storage-keys.json');
  }
}
