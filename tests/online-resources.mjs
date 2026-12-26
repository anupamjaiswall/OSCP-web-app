import fs from 'node:fs';
import path from 'node:path';
import assert0 from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// Roast #150: uniform test counts. Every successful assertion increments
// `passed`; the final line prints `passed: N` in every suite.
// Roast #582: named cases with per-case ticks, like tests/major-modules.mjs.
let passed=0;
const failures=[];
const assert=new Proxy(assert0,{
  get(t,p){const v=t[p];return typeof v==='function'?(...a)=>{const r=v.apply(t,a);passed++;return r}:v},
  apply(t,_,a){const r=t(...a);passed++;return r},
});
function test(name,fn){try{fn();console.log('✓ '+name)}catch(e){failures.push([name,e.message]);console.log('✗ '+name+' — '+e.message)}}

const html=fs.readFileSync(new URL('../src/content/70-finish/12-online-resources.html',import.meta.url),'utf8');
const manifest=JSON.parse(fs.readFileSync(new URL('../src/content/manifest.json',import.meta.url),'utf8'));

// Round 2 #686: the full list was 25, not 17 (26, then 28, then 27 since 23 Dec 2026 — original external 2022.11 mindmap link removed that evening at the user's request, OSCP-safe local copy kept) — the old list missed
// the pinned-tree links (the bare PayloadsAllTheThings URL is present
// as the prefix of its pinned /tree/08ea40e link).
// (6 Dec 2026: was 26 — one URL was removed at the user's
// request, so the required list is now 25.)
const required=[
 'https://help.offsec.com/hc/en-us/articles/360040165632-OSCP-Exam-Guide',
 'https://help.offsec.com/hc/en-us/articles/4412170923924-OSCP-Exam-FAQ',
 'https://help.offsec.com/hc/en-us/articles/35549468971156-AI-Usage-Policy-in-OffSec-Exams',
 'https://gtfobins.org/',
 'https://lolbas-project.github.io/',
 'https://book.hacktricks.wiki/',
 'https://wadcoms.github.io/',
 'https://bloodhound.specterops.io/home',
 'https://github.com/ly4k/Certipy/wiki',
 'https://www.netexec.wiki/',
 'https://portswigger.net/web-security',
 'https://github.com/swisskyrepo/PayloadsAllTheThings',
 'https://github.com/swisskyrepo/PayloadsAllTheThings/tree/08ea40e',
 'https://github.com/ikow/php2shell-poc/tree/caffb96',
 'https://www.php.net/archive/2026.php',
 'https://github.com/lizajose/getSH/tree/40d1229',
 'https://aardwolfsecurityltd.github.io/CTF-Toolkit/',
 'https://github.com/aardwolfsecurityltd/CTF-Toolkit/tree/2a3b26c',
 'https://orange-cyberdefense.github.io/ocd-mindmaps/img/mindmap_ad_dark_classic_2025.03.excalidraw.svg',
 'https://github.com/Orange-Cyberdefense/ocd-mindmaps/tree/6d16ca0',
 'https://docs.ligolo.ng/',
 'https://www.revshells.com/',
 'https://www.exploit-db.com/',
 'https://packetstorm.news/',
 'https://nvd.nist.gov/vuln/search',
 'https://github.com/Hackndo/pyGPOAbuse', // 23 Dec 2026: user could not find pyGPOAbuse/SharpGPOAbuse in the app (only inside the ACL iframe, invisible to search)
 'https://github.com/ReversecLabs/SharpGPOAbuse'
];
// Round 2 #735: strip HTML comments before matching links — a
// commented-out <a> is not a link and must not count toward the repeat
// budget or the isolation audit.
const stripComments=s=>s.replace(/<!--[\s\S]*?-->/g,'');
// 26 Dec 2026 (owner: resources into their category): required URLs and
// the link band now span the category sections across chapters, not only
// chapter 20. Extract those sections by their (frozen/new) anchors.
const allContent=(()=>{const out=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const q=path.join(d,e.name);if(e.isDirectory())walk(q);else if(e.name.endsWith('.html'))out.push(fs.readFileSync(q,'utf8'))}};walk(path.join(root,'src/content'));return out.join('\n')})();
const resourceIds=['ref-22-1-offsec-official-rules','ref-22-11-general-references','ref-22-6-exploit-verification','ref-22-4-web-application','ref-22-3-active-directory','ref-22-10-workflow-toolkits-ad-mindmap','ref-22-2-linux-windows-privesc','ref-11-17-windows-online-references','ref-8-13-5-credential-online-references','ref-22-5-pivot-shell-transfer'];
const resourceHtml=resourceIds.map(id=>{const m=allContent.match(new RegExp('<details id="'+id+'">[\\s\\S]*?</details>'));assert.ok(m,'resource section present: '+id);return m[0]}).join('\n');
const links=[...stripComments(resourceHtml).matchAll(/<a\s+[^>]*href="(https?:\/\/[^"]+)"[^>]*>/g)];

test('online resources are part of the generated reference',()=>{
  assert.ok(manifest.files.some(f=>f.endsWith('12-online-resources.html')),'online resources must be part of the generated reference');
  assert.match(html,/id="ref-22-online-resources"/,'online resource desk anchor must remain stable');
});

test('all 27 required URLs are present, with no duplicates in the required set',()=>{
  for(const url of required)assert.ok(allContent.includes(url),'missing required online resource: '+url);
  assert.equal(new Set(required).size,required.length,'required URL list must not contain duplicates');
});

test('link list is bounded, HTTPS-only, with a capped repeat budget (roast #563)',()=>{
  // Repeats ARE intentional here (the same resource is linked from the
  // table and from prose — gtfobins, LOLBAS, HackTricks, WADComs,
  // PortSwigger, PayloadsAllTheThings), so uniqueness is asserted on the
  // required list and on the repeat budget, not on every anchor.
  // data-checked dates (roast #233) are NOT asserted: no link carries a
  // data-checked attribute and the content file is not editable from the
  // test side — see the report.
  assert.ok(links.length>=26&&links.length<=50,'resource list must stay within its stated band (26-50 links), got '+links.length); // band raised 40->48 on 21 Dec 2026 (8 established-tool links, 35->43 anchors, 28->36 unique); 48->50 on 23 Dec 2026 (pyGPOAbuse + SharpGPOAbuse rows, 36->38 unique)
  const urls=links.map(m=>m[1]);
  const external=urls.filter(u=>/^https?:\/\//.test(u));
  assert.ok(new Set(external).size>=24,'at least 24 distinct external resources, got '+new Set(external).size); // was 25 before the 6 Dec 2026 removal of one resource
  for(const u of external)assert.ok(u.startsWith('https://'),'non-HTTPS resource link: '+u);
  const repeats=links.length-new Set(urls).size;
  assert.ok(repeats<=10,'deliberate cross-reference repeats must stay bounded, got '+repeats+' extra links');
});

test('every link opens separately with opener isolation',()=>{
  for(const match of links){
    const tag=match[0];
    assert.match(tag,/target="_blank"/,'external link must open separately: '+match[1]);
    assert.match(tag,/rel="noopener noreferrer"/,'external link must isolate opener: '+match[1]);
  }
});

test('exam safety warnings stay explicit',()=>{
  assert.doesNotMatch(html,/crackstation\.net|hashes\.com/i,'do not encourage uploading captured hashes to online cracking services');
  assert.match(html,/Do not paste flags, credentials, hashes, tickets, dumps/i,'privacy warning must remain explicit');
  assert.match(html,/AI\/LLM chatbots with direct prompt access are prohibited/i,'exam AI boundary must remain visible');
  assert.match(html,/installed <code>-h\/-{2}help<\/code>/,'installed help should remain syntax authority');
});

// (6 Dec 2026: the pre-exam repository-discovery test was deleted
// with its section, at the user's request to remove that resource
// entirely. The AI/LLM chatbot prohibition itself is still asserted
// by the 'exam safety warnings stay explicit' test above.)

// Round 2 #685: opener isolation is a property of every external link
// in the app, not just this file. Scan every fragment, the two AD files
// and the template (comments stripped — see #735) and require
// target="_blank" + rel="noopener noreferrer" on each external <a>.
// KNOWN GAPS (30 Nov 2026): 6 data-pre-exam-only links lack isolation —
// they are exempted HERE, explicitly, by file+URL, because the content
// files are outside the build/tests area and the fix belongs to the
// content owner. The exemption list is exact: a 7th gap fails, and
// fixing one of these without removing it from this list fails too.
test('every external link in every fragment, AD file and template isolates its opener (roast #685)',()=>{
  const exempt=new Set([
    // (3 Dec 2026, roast #215): the two tmux exemptions are gone — those
    // links are now relative vendored hrefs (tmux/clipboard.sh,
    // tmux/tmux-mouse.conf), not external links, so they need no exemption.
    'src/content/30-active-directory/04-active-directory.html|https://github.com/strikoder/CredSpray',
    'src/content/30-active-directory/04-active-directory.html|https://pypi.org/project/credspray/',
    'src/content/30-active-directory/04-active-directory.html|https://www.netexec.wiki/',
    'src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html|https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-processing',
  ]);
  const files=[];
  const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.html'))files.push(path.relative(root,p))}};
  walk(path.join(root,'src/content'));files.push('src/app/template.html');
  let total=0;const missing=[];const seenExempt=new Set();
  for(const f of files){
    const doc=stripComments(fs.readFileSync(path.join(root,f),'utf8'));
    for(const m of doc.matchAll(/<a\s+[^>]*href="(https?:\/\/[^"]+)"[^>]*>/g)){
      total++;
      if(!/target="_blank"/.test(m[0])||!/rel="noopener noreferrer"/.test(m[0])){
        const key=f+'|'+m[1];
        if(exempt.has(key))seenExempt.add(key);
        else missing.push(key+' :: '+m[0].slice(0,120));
      }
    }
  }
  assert.ok(total>=100,'expected at least 100 external links across the fragments, got '+total);
  assert.equal(missing.length,0,'external links without opener isolation (not exempted):\n'+missing.join('\n'));
  assert.equal([...seenExempt].sort().join('\n'),[...exempt].sort().join('\n'),'the opener-isolation exemption list drifted — a listed gap was fixed (remove it) or a new gap appeared (it would be in the missing list above)');
});

// Round 2 #719: the validate-links known-404 excuse list in
// tools/check/validate.mjs must be justified by the README. The README
// names exactly one repo (github.com/anupamjaiswall/OSCP-web-app, the
// .git clone URL); every excuse that points at github.com or
// raw.githubusercontent.com must belong to THAT repo — the excuses exist
// only because the repo is not published yet (user decision, 29 Nov
// 2026). The one non-repo excuse (lizajose.github.io) is the only
// allowed outsider, and it must stay flagged in the content file.
test('validate-links known-404 excuses belong to the README repo (roast #719)',()=>{
  const readme=fs.readFileSync(new URL('../README.md',import.meta.url),'utf8');
  const repoMatch=readme.match(/https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[\s"'\/)<]|$)/);
  assert.ok(repoMatch,'README must name the GitHub repo (owner/name)');
  const repoOwner=repoMatch[1],repoName=repoMatch[2];
  const repo='github.com/'+repoOwner+'/'+repoName;
  const validate=fs.readFileSync(new URL('../tools/check/validate.mjs',import.meta.url),'utf8');
  const excuses=[...validate.matchAll(/\['(https?:\/\/[^']+)','[^']*Known 404[^']*'/g)].map(m=>m[1]);
  assert.ok(excuses.length>=1,'validate.mjs must carry at least one documented known-404 excuse');
  for(const url of excuses){
    if(/github\.com|raw\.githubusercontent\.com/.test(url)){
      // raw.githubusercontent.com URLs do not contain the literal
      // 'github.com/...' — compare owner/name instead.
      const m=url.match(/github(?:usercontent)?\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/);
      assert.ok(m&&m[1]===repoOwner&&m[2]===repoName,'known-404 excuse must belong to the README repo '+repo+': '+url);
    }else{
      assert.ok(url==='https://lizajose.github.io/getSH/tool-cheatsheet','the only non-repo known-404 excuse allowed is the flagged lizajose one: '+url);
      // The URL itself was removed from the file (it 404s); what must
      // stay is the FLAG — the getSH tool-cheatsheet row naming the 404.
      assert.ok(html.includes('getSH tool-cheatsheet')&&html.includes('404'),'the lizajose 404 must stay flagged in 12-online-resources.html');
    }
  }
});

test('GitHub Pages URL agrees across README and REPO-METADATA (roast #699)',()=>{
  // The Pages URL lives in README.md and docs/REPO-METADATA.md with no
  // gate — a repo rename would rot both silently. It is NOT in the
  // content resource list (12-online-resources is exam references, not
  // the app's own hosting), so the guard compares the two docs instead.
  const readme=fs.readFileSync(new URL('../README.md',import.meta.url),'utf8');
  const meta=fs.readFileSync(new URL('../docs/REPO-METADATA.md',import.meta.url),'utf8');
  const pick=s=>[...s.matchAll(/https:\/\/[a-z0-9-]+\.github\.io\/[a-z0-9_-]+\//gi)].map(m=>m[0]);
  const inReadme=pick(readme),inMeta=pick(meta);
  assert.ok(inReadme.length>=1,'README must link the GitHub Pages URL');
  assert.ok(inMeta.length>=1,'REPO-METADATA must link the GitHub Pages URL');
  assert.ok(inReadme.some(u=>inMeta.includes(u)),'README and REPO-METADATA must agree on the GitHub Pages URL (rename guard): README='+inReadme.join(',')+' META='+inMeta.join(','));
});

// 23 Dec 2026: user asked for the banned tools removed from the graph
// itself ("Sirf banned wale hatao, Metasploit one-machine note ke saath
// rakho"). The OSCP-safe edited copy is a local asset; guard that it
// exists, is linked from 20.9, carries the Metasploit one-machine note
// and GPLv3 attribution, and contains no banned labels. (NBT/mDNS
// substrings inside the embedded font base64 are not labels, so the
// label checks use the full node texts.)
test('OSCP-safe AD mindmap asset exists, is linked, and has no banned labels',()=>{
  assert.ok(allContent.includes('assets/ad-pentest-mindmap-2022-11-oscp-safe.svg'),'OSCP-safe mindmap must be linked from AD 7.14');
  assert.ok(fs.readFileSync(new URL('../src/app/template.html',import.meta.url),'utf8').includes('data-view="adMindmapView"'),'AD Mindmap pinned in AD left menu');
  assert.ok(allContent.includes('OSCP-safe version (banned items removed)'),'OSCP-safe row label must stay explicit');
  const svg=fs.readFileSync(new URL('../assets/ad-pentest-mindmap-2022-11-oscp-safe.svg',import.meta.url),'utf8');
  for(const banned of ['responder','LLMNR','NBTNS','mitm6','bettercap','poisoning','Cobalt','sqlmap','Nessus','OpenVAS','Burp Pro','Metasploit Pro'])
    assert.ok(!svg.toLowerCase().includes(banned.toLowerCase()),'banned label must not appear in OSCP-safe mindmap: '+banned);
  assert.ok(svg.includes('OSCP: Metasploit — one machine only'),'Metasploit one-machine note must be on the graph');
  assert.ok(svg.includes('Orange Cyberdefense')&&svg.includes('GPLv3'),'attribution and licence note must be on the graph');
});

console.log('online-resources passed: '+passed);
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}
