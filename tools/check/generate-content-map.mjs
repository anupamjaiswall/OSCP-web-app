// Regenerates docs/CONTENT-MAP.md from src/content/manifest.json so the map
// cannot go stale. Run after editing content fragments: node tools/check/generate-content-map.mjs
// validate.mjs checks every manifest file, every AD reference file and every
// phase title appears in the map.
// Roast #641: --check mode compares the generated text with the committed
// file and exits non-zero when stale (wired into `npm run check` as
// `content-map-check`); without --check it writes the file.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const manifest = JSON.parse(read('src/content/manifest.json'));
const buildMeta = JSON.parse(read('src/data/build.json'));
// Roast #642: the map carries its own provenance stamp — the build version
// and date plus the sha256 of the manifest it was generated from. A stale
// map is visible in the file itself, not just by running --check.
const manifestSha = createHash('sha256').update(fs.readFileSync(path.join(root, 'src/content/manifest.json'))).digest('hex');
const adLinkedFiles = [
  ['src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html', 'BloodHound ACL abuse — all edges (full reference)'],
  ['src/content/30-active-directory/ad-commands-quick-reference.html', 'AD commands quick reference (full reference)'],
];
// Round 2 #792: the manifest carries per-fragment sizes + sha256
// (manifest.sizes), and this generator asserts them against disk. A
// fragment edit that does not update the manifest fails --check, so the
// map can never again silently report a stale size. Run with
// --update-sizes after editing content to refresh the recorded sizes.
function recordedSizes(){
  const out={};
  for(const f of manifest.files)out[f]={bytes:fs.statSync(path.join(root,'src/content/'+f)).size,sha256:createHash('sha256').update(fs.readFileSync(path.join(root,'src/content/'+f))).digest('hex')};
  for(const [file] of adLinkedFiles)out[file]={bytes:fs.statSync(path.join(root,file)).size,sha256:createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')};
  return out;
}
function sizeDrift(){
  const recorded=manifest.sizes||{};
  const actual=recordedSizes();
  const drift=[];
  for(const [file,entry] of Object.entries(actual)){
    const rec=recorded[file];
    if(!rec)drift.push(file+' (no recorded size in manifest.sizes)');
    else if(rec.bytes!==entry.bytes||rec.sha256!==entry.sha256)drift.push(file+' (recorded '+rec.bytes+' bytes, on disk '+entry.bytes+' bytes)');
  }
  return drift;
}
const lines = [
  '# Reference Content Map',
  '',
  `<!-- generated: V${buildMeta.version} ${buildMeta.date} manifest-sha:${manifestSha} -->`,
  '',
  '> Generated from `src/content/manifest.json` by `tools/check/generate-content-map.mjs`. Do not hand-edit; edit the manifest or the fragments, then regenerate.',
  '',
  '| File | Phase | Scope |',
  '|---|---|---|',
];
for (const phase of manifest.phases) {
  for (const file of phase.files) {
    const key = phase.phase + '/' + file;
    // Roast #173: scope comes from the dedicated manifest "scopes" map,
    // not from truncating the first heading (the old 90-char truncation
    // lost the scope of every file).
    const scope = (manifest.scopes && manifest.scopes[key]) || '(no scope in manifest.json)';
    const bytes = fs.statSync(path.join(root, 'src/content/' + key)).size;
    lines.push(`| \`${key}\` | ${phase.title} | ${scope} (${bytes.toLocaleString()} bytes) |`);
  }
}
// Roast #172: the two AD reference files are INLINED into index.html
// (srcdoc, 6 Dec 2026) — but they are 676,260 bytes / 212 IDs of content,
// so the map must list them instead of claiming completeness with only
// the 13/14 manifest files.
// Roast #724 (Round 2): the AD sizes used to be hardcoded here (538715 —
// wrong; the disk size is 538,761) and destructured away, never used — a
// dead number that got copied into docs/KNOWN-LIMITATIONS.md. Sizes are
// read from disk in the loop below, like every other size.
const adLinked = adLinkedFiles;
lines.push(
  '',
  '## Inlined into index.html — AD reference pages',
  '',
  'These files are **inlined** into the single-file `index.html` download (static iframe `srcdoc`, 6 Dec 2026) — a lone `index.html` contains them with no extra folder. The condensed AD cheat sheet (`30-active-directory/ad-cheat-sheet.html`, in the table above) is also inlined, as part of the reference payload.',
  '',
  '| File | Scope | Size |',
  '|---|---|---|',
);
for (const [file, scope] of adLinked) {
  const bytes = fs.statSync(path.join(root, file)).size;
  lines.push(`| \`${file}\` | ${scope} | ${bytes.toLocaleString()} bytes |`);
}
// Roast #451: template-inline content — the AD strategy desk lives in
// src/app/template.html, not in a content fragment, so the map must list
// it or it is invisible to the size audit. Moving it to a fragment needs
// build wiring (fragments feed the reference payload, not view sections).
const tpl = read('src/app/template.html');
const adStart = tpl.indexOf('<section id="adStrategyView"');
const adEnd = tpl.indexOf('</section>', adStart);
const adBytes = adEnd > adStart ? adEnd - adStart : 0;
// Roast #734 (Round 2): the map used to account for only the 17,073-byte
// adStrategyView of a 189,170-byte template — ~172 KB of template HTML was
// invisible to the size audit. Record the template's non-script,
// non-style HTML (the actual view markup) as its own row.
const templateInlineBytes = Buffer.byteLength(tpl.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, ''));
lines.push(
  '',
  '## Template-inline content (roast #451)',
  '',
  'These views live in `src/app/template.html`, not in a content fragment, so they are not in the table above. Moving the AD desk to a fragment needs build wiring (fragments feed the reference payload, not view sections); until then it is listed here so the size audit sees it.',
  '',
  '| View | Scope | Size |',
  '|---|---|---|',
  `| \`adStrategyView\` | AD strategy desk (winning steps, edge planner, Rubeus router) | ${adBytes.toLocaleString()} bytes |`,
  `| \`template-inline HTML\` | All other view markup in src/app/template.html (non-script, non-style HTML) | ${templateInlineBytes.toLocaleString()} bytes |`,
);
lines.push(
  '',
  '## Size notes (roast #43/#44)',
  '',
  '- Reference payload (manifest content, source bytes): the largest driver of artifact size — review content by bytes, not by section.',
);
const sized = manifest.files.map(f => {
  const key = (() => { for (const ph of manifest.phases) if (ph.files.includes(f.split('/').pop()) && f.startsWith(ph.phase + '/')) return f; return f; })();
  return {file: f, bytes: fs.statSync(path.join(root, 'src/content/' + f)).size};
});
const largest = sized.reduce((a, b) => (b.bytes > a.bytes ? b : a));
const smallest = sized.reduce((a, b) => (b.bytes < a.bytes ? b : a));
const privesc = sized.find(x => x.file.endsWith('08-linux-privesc.html'));
const postexp = sized.find(x => x.file.endsWith('05-linux-post-shell.html'));
lines.push(
  `- Most lopsided fragments: \`${largest.file}\` (${largest.bytes.toLocaleString()} bytes) vs \`${smallest.file}\` (${smallest.bytes.toLocaleString()} bytes), a ${(largest.bytes / smallest.bytes).toFixed(1)}× spread. Do not add to \`${largest.file}\` without a size check; splitting it is a content decision (roast #44).`,
  `- \`${privesc.file}\` (${privesc.bytes.toLocaleString()} bytes) vs \`${postexp.file}\` (${postexp.bytes.toLocaleString()} bytes).`,
  '',
  '## The 48 views (roast #50 — the roast said 49, then 50; the true count is 48: two desk views were removed in the 29 Nov size cut, and simpleExamView carries class="view active" so a literal class="view" match undercounts by one)',
  '',
  'The 8 hybrid sections above are the content order (23 Dec 2026 owner categorisation); the app itself has 48 views (see `docs/ARCHITECTURE.md` for the full list with owners). A phase hub is not a view list — do not confuse the two.',
  '',
  'Order is defined in `src/content/manifest.json`. Edit source fragments, then run `npm run check`.',
  '',
);
const generated = lines.join('\n');
const mapPath = path.join(root, 'docs/CONTENT-MAP.md');
if (process.argv.includes('--update-sizes')) {
  manifest.sizes = recordedSizes();
  fs.writeFileSync(path.join(root, 'src/content/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('manifest.sizes refreshed for ' + Object.keys(manifest.sizes).length + ' files (fragments + inlined AD files)');
}
if (process.argv.includes('--check')) {
  const drift = sizeDrift();
  if (drift.length) {
    console.error('manifest.sizes is stale for:\n  ' + drift.join('\n  ') + '\nRun: node tools/check/generate-content-map.mjs --update-sizes');
    process.exit(1);
  }
  const current = fs.existsSync(mapPath) ? fs.readFileSync(mapPath, 'utf8') : '';
  if (current !== generated) {
    console.error('docs/CONTENT-MAP.md is stale (manifest or fragments changed); run: node tools/check/generate-content-map.mjs');
    process.exit(1);
  }
  console.log('CONTENT-MAP is current: ' + manifest.files.length + ' fragments in ' + manifest.phases.length + ' phases + ' + adLinked.length + ' inlined AD references');
} else {
  const drift = sizeDrift();
  if (drift.length) console.warn('WARNING: manifest.sizes is stale for:\n  ' + drift.join('\n  ') + '\nRun: node tools/check/generate-content-map.mjs --update-sizes');
  fs.writeFileSync(mapPath, generated);
  console.log('CONTENT-MAP regenerated: ' + manifest.files.length + ' fragments in ' + manifest.phases.length + ' phases + ' + adLinked.length + ' inlined AD references');
}
