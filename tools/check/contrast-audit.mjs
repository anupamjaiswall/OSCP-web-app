// Contrast audit — WCAG AA (4.5:1) for every theme, not just the default.
// Roast #156: the old audit read only :root in src/styles/base.css (dark),
// so the paper / parchment / dusk themes the user actually switches to
// were never checked.
//
// Themes and where their variables live:
//   dark (default)   src/styles/base.css                 :root
//   dusk             src/styles/themes/paper-dusk.css    :root,[data-theme="dusk"]
//   paper            src/styles/themes/paper-dusk.css    [data-theme="paper"]
//   parchment        src/styles/themes/vintage-coverage.css  html[data-theme="parchment"]
//   comfort          src/features/reference-find/reference-comfort-light.css —
//                    html[data-theme] light variable blocks (merged in file order)
//                    plus the literal reference-surface rule; audited at the
//                    end of this file (roast #706, Round 2). --focus is not
//                    defined in comfort and inherits base.css's.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function luminance(hex){const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4));return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2]}
function ratio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
function varsOf(block){
  return Object.fromEntries([...block.matchAll(/--([a-z0-9_-]+):\s*(#[0-9a-f]{6})/gi)].map(m=>[m[1],m[2].toLowerCase()]));
}
// Find every variable block: a selector containing :root or [data-theme=".."]
// followed by a { ... } body. Later blocks for the same theme win (cascade).
function themeBlocks(file){
  const src=read(file);
  const out=[];
  const re=/([^{}]+)\{([^{}]*)\}/g;
  let m;
  while((m=re.exec(src))){
    const sel=m[1].replace(/\/\*[\s\S]*?\*\//g,'').trim();
    const body=m[2];
    if(!/--bg\s*:/.test(body))continue;
    // Roast #643 (Round 2): the old `(sel.includes(':root') && file
    // endsWith('paper-dusk.css')) → dusk` branch was dead — paper-dusk.css
    // has zero :root blocks (dusk variables live in [data-theme="dusk"]).
    // Deleted; each theme's variable block must use its exact selector
    // form, asserted by the file checks below.
    let theme=null;
    if(sel.includes('[data-theme="dusk"]'))theme='dusk';
    else if(sel.includes('[data-theme="paper"]'))theme='paper';
    else if(sel.includes('[data-theme="parchment"]'))theme='parchment';
    else if(sel.includes(':root')&&file.endsWith('base.css'))theme='dark';
    if(theme)out.push({theme,vars:varsOf(body)});
  }
  return out;
}
const found={};
for(const file of ['src/styles/base.css','src/styles/themes/paper-dusk.css','src/styles/themes/vintage-coverage.css']){
  for(const b of themeBlocks(file))found[b.theme]={...(found[b.theme]||{}),...b.vars};
}
// Roast #643: assert the exact selector form each theme's variable block
// must use — a theme whose variables moved into a :root block (or vice
// versa) must fail loudly instead of being silently mislabelled.
{
  const paperDusk=read('src/styles/themes/paper-dusk.css');
  if(/:root\s*\{/.test(paperDusk.replace(/\/\*[\s\S]*?\*\//g,'')))throw new Error('paper-dusk.css gained a :root block; dusk/paper variables must live in [data-theme="..."] blocks (roast #643)');
  if(!/\[data-theme="dusk"\]\s*\{/.test(paperDusk))throw new Error('paper-dusk.css lost its [data-theme="dusk"] variable block');
  if(!/\[data-theme="paper"\]\s*\{/.test(paperDusk))throw new Error('paper-dusk.css lost its [data-theme="paper"] variable block');
  if(!/html\[data-theme="parchment"\]\s*\{/.test(read('src/styles/themes/vintage-coverage.css')))throw new Error('vintage-coverage.css lost its html[data-theme="parchment"] variable block');
}
const expected=['dark','dusk','paper','parchment'];
for(const t of expected)if(!found[t])throw new Error('Missing theme variable block for '+t);
// Roast #634: button colours are read from the base.css RULES, not
// hard-coded here — if the design changes the rule, the audit follows.
// .btn.primary{background:#143347;color:#dff6ff} etc. (base.css line 7).
const baseCss=read('src/styles/base.css');
function buttonColors(cls){
  const rule=baseCss.match(new RegExp('\\.'+cls+'\\{[^}]*\\}','i'))?.[0]||'';
  const bg=rule.match(/background:\s*(#[0-9a-f]{6})/i)?.[1].toLowerCase();
  // NB: match ";color:" not "color:" — "border-color:" contains "color:"
  // and would return the border colour instead of the text colour.
  const fg=rule.match(/[;{]color:\s*(#[0-9a-f]{6})/i)?.[1].toLowerCase();
  if(!bg||!fg)throw new Error('Could not read button colours from base.css rule .'+cls);
  return [fg,bg];
}
const [primaryFg,primaryBg]=buttonColors('btn\\.primary');
const [goodFg,goodBg]=buttonColors('btn\\.good');
const [badFg,badBg]=buttonColors('btn\\.bad');
// Roast #644 (Round 2): the buttons the user actually sees in paper,
// parchment and dusk are restyled per theme — the old audit read them only
// from base.css (dark). Read each theme's button rules from its own file,
// resolving var(--x) against that theme's variables; the LAST matching rule
// in file order wins (cascade). A rule applies to a theme if it has no
// [data-theme="..."] qualifier (the generic html[data-theme] block) or its
// qualifier equals the theme.
function resolveColour(value,vars){
  const v=String(value||'').trim();
  const m=/^var\(--([a-z0-9-]+)\)$/i.exec(v);
  if(m){if(!vars[m[1]])throw new Error('Button rule references undefined variable --'+m[1]);return vars[m[1]]}
  const hex=/^(#[0-9a-f]{6})$/i.exec(v);
  if(hex)return hex[1].toLowerCase();
  const hex3=/^(#[0-9a-f]{3})$/i.exec(v);
  if(hex3)return ('#'+hex3[1].slice(1).split('').map(c=>c+c).join('')).toLowerCase();
  throw new Error('Button rule colour is not a hex or var(): '+v);
}
function themedButtonColors(theme,file,vars){
  const src=read(file);
  const out={};
  const re=/([^{}]+)\{([^{}]*)\}/g;
  let m;
  while((m=re.exec(src))){
    const sel=m[1].replace(/\/\*[\s\S]*?\*\//g,'').trim();
    const qual=sel.match(/\[data-theme="([a-z]+)"\]/);
    if(qual&&qual[1]!==theme)continue; // a rule for a different theme
    const body=m[2];
    for(const cls of ['primary','good','bad']){
      if(!sel.includes('.btn.'+cls))continue;
      const bg=body.match(/background:\s*([^;]+)/i)?.[1];
      const fg=body.match(/[;{]color:\s*([^;]+)/i)?.[1];
      if(bg&&fg)out[cls]=[resolveColour(fg,vars),resolveColour(bg,vars)];
    }
  }
  return out;
}
const themedButtons={
  dark:{primary:[primaryFg,primaryBg],good:[goodFg,goodBg],bad:[badFg,badBg]},
  dusk:themedButtonColors('dusk','src/styles/themes/paper-dusk.css',found.dusk),
  paper:themedButtonColors('paper','src/styles/themes/paper-dusk.css',found.paper),
  parchment:themedButtonColors('parchment','src/styles/themes/vintage-coverage.css',found.parchment),
};
for(const theme of ['dusk','paper','parchment'])for(const cls of ['primary','good','bad'])if(!themedButtons[theme][cls])throw new Error('No .btn.'+cls+' rule found for theme '+theme+' (roast #644)');
let failed=0,checked=0;
for(const theme of expected){
  const vars=found[theme];
  const need=name=>{if(!vars[name])throw new Error('Theme '+theme+' is missing CSS color variable --'+name);return vars[name]};
  // Roast #635: the focus indicator needs 3:1 against the background
  // (WCAG 2.4.11 non-text contrast) in every theme.
  // Roast #645 (Round 2): focus rings also render on panels and panel2,
  // not only on --bg — check focus/panel and focus/panel2 too.
  const tb=themedButtons[theme];
  const pairs=[['text/bg',need('text'),need('bg'),4.5],['text/panel',need('text'),need('panel'),4.5],['muted/bg',need('muted'),need('bg'),4.5],['muted/panel',need('muted'),need('panel'),4.5],['muted/chip',need('muted'),need('chip'),4.5],['accent/bg',need('accent'),need('bg'),4.5],['good/bg',need('good'),need('bg'),4.5],['warn/bg',need('warn'),need('bg'),4.5],['bad/bg',need('bad'),need('bg'),4.5],['focus/bg',need('focus'),need('bg'),3],['focus/panel',need('focus'),need('panel'),3],['focus/panel2',need('focus'),need('panel2'),3],['primary button',tb.primary[0],tb.primary[1],4.5],['good button',tb.good[0],tb.good[1],4.5],['danger button',tb.bad[0],tb.bad[1],4.5]];
  for(const [name,fg,bg,min] of pairs){
    const r=ratio(fg,bg);checked++;
    console.log((r>=min?'✓':'✗')+' ['+theme+'] '+name+' '+r.toFixed(2)+':1 (min '+min+':1)');
    if(r<min)failed++;
  }
}
// Roast #706 (Round 2): the comfort theme (html[data-theme] light, the default
// light surface for the reference — 161 selectors in reference-comfort-light.css)
// was never audited at all. Its variables live in html:is([data-theme=
// "parchment"],[data-theme="paper"]) body blocks (R2 #648, 2 Dec 2026: unified
// from the unified light mechanism; later blocks override earlier ones, like any cascade);
// merge them in file order, then check the pairs that exist. --focus is not
// defined in comfort, so it inherits base.css's --focus and is covered by the
// dark theme's focus pairs above, not here.
{
  // R2 #716 (2 Dec 2026): comfort is split — reference-comfort.css (reader core) +
  // reference-comfort-light.css (V34.68/73/74 light layers); audit both, in load order.
  const comfort=read('src/features/reference-find/reference-comfort.css')+read('src/features/reference-find/reference-comfort-light.css');
  const cvars={};
  for(const m of comfort.matchAll(/html:is\(\[data-theme="parchment"\],\[data-theme="paper"\]\) body\s*\{([^{}]*)\}/g)){
    for(const [k,v] of Object.entries(varsOf(m[1])))cvars[k]=v;
  }
  if(!cvars.text||!cvars.bg)throw new Error('comfort theme (html[data-theme] light) has no --text/--bg variables to audit (roast #706)');
  const cpairs=[['comfort text/bg',cvars.text,cvars.bg,4.5],['comfort text/panel',cvars.text,cvars.panel,4.5],['comfort text/panel2',cvars.text,cvars.panel2,4.5],['comfort muted/bg',cvars.muted,cvars.bg,4.5],['comfort accent/bg',cvars.accent,cvars.bg,4.5]];
  // The reference surface itself uses literal colours in the last matching
  // html[data-theme] light #referenceView .reference rule, not the variables.
  const refRules=[...comfort.matchAll(/html:is\(\[data-theme="parchment"\],\[data-theme="paper"\]\) #referenceView \.reference\s*\{([^}]*)\}/g)];
  const lastRef=refRules.length?refRules[refRules.length-1][1]:'';
  const refBg=lastRef.match(/background:\s*(#[0-9a-f]{6})/i)?.[1],refFg=lastRef.match(/[;{]color:\s*(#[0-9a-f]{6})/i)?.[1];
  if(refBg&&refFg)cpairs.push(['comfort reference text/bg',refFg.toLowerCase(),refBg.toLowerCase(),4.5]);
  for(const [name,fg,bg,min] of cpairs){
    if(!fg||!bg)throw new Error('comfort theme is missing a colour for pair '+name);
    const r=ratio(fg,bg);checked++;
    console.log((r>=min?'✓':'✗')+' [comfort] '+name+' '+r.toFixed(2)+':1 (min '+min+':1)');
    if(r<min)failed++;
  }
}
if(failed)throw new Error(failed+' contrast pair(s) below required WCAG AA text threshold');
console.log('Contrast audit passed: '+checked+' critical foreground/background pairs across '+expected.length+' themes (dark, dusk, paper, parchment) plus comfort (html[data-theme] light, roast #706).');
