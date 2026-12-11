// Hinglish build (11 Dec 2026, owner option 1): a SEPARATE single-file
// artifact, hinglish.html, built from the src-hinglish/ overlay. The overlay
// mirrors src/ for text-bearing files only (template, content, JS); CSS and
// data are shared from src/. English build (build.mjs -> index.html) is
// untouched by this script: it writes only hinglish.html + hinglish.html.sha256.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {minifyJs,minifyCss,minifyHtml} from './minify.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
// Overlay resolver: src-hinglish/<rel> wins, else src/<rel>. `rel` is the
// path under src/ (e.g. 'app/template.html', 'content/10-enumerate/...').
const readSrc=rel=>{
  const overlay=path.join(root,'src-hinglish',rel);
  if(fs.existsSync(overlay))return fs.readFileSync(overlay,'utf8');
  return fs.readFileSync(path.join(root,'src',rel),'utf8');
};
const readRoot=p=>fs.readFileSync(path.join(root,p),'utf8');
const meta=JSON.parse(readRoot('src/data/build.json'));

let html=minifyHtml(readSrc('app/template.html'));
const loadOrder=JSON.parse(readRoot('src/data/load-order.json'));
const styleOrder=JSON.parse(readRoot('src/data/style-order.json'));
const templateScriptsEarly=[...html.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
const lateScripts=loadOrder.scripts.filter(s=>!templateScriptsEarly.includes(s));
const lateScriptCount=Number.isInteger(loadOrder.lateScriptCount)?loadOrder.lateScriptCount:6;
if(lateScripts.length!==lateScriptCount)throw new Error('Late-script tail must be exactly '+lateScriptCount+', got '+lateScripts.length);
const templateStyles=[...html.matchAll(/\/\* @inject:style:([^*]+?) \*\//g)].map(m=>m[1].trim());
if(JSON.stringify(templateStyles)!==JSON.stringify(styleOrder.styles))throw new Error('Hinglish template style order drifted from src/data/style-order.json');
const templateScripts=[...html.matchAll(/\/\* @inject:script:([^*]+?) \*\//g)].map(m=>m[1].trim());
const expectedTemplateScripts=loadOrder.scripts.filter(s=>!lateScripts.includes(s));
if(JSON.stringify(templateScripts)!==JSON.stringify(expectedTemplateScripts))throw new Error('Hinglish template script order drifted from src/data/load-order.json');
html=html.replace(/\/\* @inject:style:([^*]+?) \*\//g,(_,f)=>minifyCss(readSrc(f.trim())));
html=html.replace(/\/\* @inject:script:([^*]+?) \*\//g,(_,f)=>minifyJs(readSrc(f.trim())).replace(/<\/script/gi,'<\\/script'));
const templateStageCount=(html.match(/__OSCP_BOOT_STAGE__='/g)||[]).length-2;
const lateStageBase=templateStageCount+1;
const lateHtml=lateScripts.map((f,i)=>{
  const label=lateStageBase+i+'-'+path.basename(f,'.js');
  return '<script>'+minifyJs(readSrc(f)).replace(/<\/script/gi,'<\\/script')+'</script>\n<script>window.__OSCP_BOOT_STAGE__=\''+label+'\';console.log(\'[OSCP_BOOT_STAGE]\',\''+label+'\');</script>';
}).join('\n');
const completeMarker=`<script>window.__OSCP_BOOT_STAGE__='complete-scripts';console.log('[OSCP_BOOT_STAGE]','complete-scripts');</script>`;
if(!html.includes(completeMarker))throw new Error('Hinglish template lost its complete-scripts boot marker');
html=html.replace(completeMarker,'');
html=html.replace('</body>',lateHtml+'\n'+completeMarker+'\n</body>');
const manifest=JSON.parse(readRoot('src/content/manifest.json'));
const adFiles=['content/30-active-directory/bloodhound-acl-abuse-all-edges.html','content/30-active-directory/ad-commands-quick-reference.html'];
function adSrcdocPayload(rel){
  let s=minifyHtml(readSrc(rel));
  s=s.replace(/<!--[\s\S]*?-->/g,m=>/sinogear|Local copy|permission/i.test(m)?m:'');
  s=s.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi,(m,code)=>m.replace(code,()=>minifyCss(code)));
  s=s.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi,(m,code)=>m.replace(code,()=>minifyJs(code)));
  return s.replace(/&/g,'&amp;').replace(/'/g,'&#39;');
}
const adMarkers={'content/30-active-directory/bloodhound-acl-abuse-all-edges.html':'<!-- @inject:ad-srcdoc-bloodhound -->','content/30-active-directory/ad-commands-quick-reference.html':'<!-- @inject:ad-srcdoc-adcommands -->'};
for(const f of adFiles){
  const marker=adMarkers[f];
  if(!html.includes(marker))throw new Error('AD srcdoc marker missing from Hinglish template: '+marker);
  html=html.replace(marker,()=>adSrcdocPayload(f));
}
const referenceHtml=manifest.files.map(f=>readSrc('content/'+f)).join('');
const referencePayload=minifyHtml(referenceHtml).replace(/<\/script/gi,'<\\/script');
html=html.replace('<!-- @inject:reference-payload -->',()=>referencePayload);
html=html
  .replaceAll('__OSCP_VERSION__',meta.version)
  .replaceAll('__OSCP_VERSION_LABEL__',meta.label)
  .replaceAll('__OSCP_BUILD_DATE__',meta.date);
if(!Number.isInteger(meta.sessionSchema))throw new Error('build.json must carry sessionSchema');
const buildBlock=html.match(/window\.OSCP_BUILD=Object\.freeze\(\{[^}]*\}\)/);
if(!buildBlock||!/sessionSchema:\s*\d+/.test(buildBlock[0]))throw new Error('OSCP_BUILD sessionSchema literal missing from Hinglish artifact');
html=html.replace(buildBlock[0],buildBlock[0].replace(/sessionSchema:\s*\d+/,'sessionSchema:'+meta.sessionSchema));
const unresolved=[...new Set([
  ...(html.match(/\/\* @inject:(?:style|script):[^*]*?\*\//g)||[]),
  ...(html.match(/<!-- @inject:reference-payload -->/g)||[]),
  ...(html.match(/<!-- @inject:ad-srcdoc-(?:bloodhound|adcommands) -->/g)||[]),
  ...(html.match(/__(?:OSCP_VERSION|OSCP_VERSION_LABEL|OSCP_BUILD_DATE)__/g)||[])
])];
if(unresolved.length)throw new Error('Unresolved Hinglish build marker(s): '+unresolved.join(' | '));
if(!html.includes('href="index.html"'))throw new Error('Hinglish build lost its English-version cross-link');
fs.writeFileSync(path.join(root,'hinglish.html'),html);
const bytes=Buffer.byteLength(html);
const sha=createHash('sha256').update(html).digest('hex');
fs.writeFileSync(path.join(root,'hinglish.html.sha256'),sha+'  hinglish.html\n');
console.log('Built hinglish.html ('+bytes.toLocaleString()+' bytes)');
console.log('SHA-256 '+sha);
