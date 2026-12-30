import fs from 'node:fs';
import vm from 'node:vm';
import assert0 from 'node:assert/strict';
// Roast #150: uniform test counts. Every successful assertion increments
// `passed`; the final line prints `passed: N` in every suite.
let passed=0;
const assert=new Proxy(assert0,{
  get(t,p){const v=t[p];return typeof v==='function'?(...a)=>{const r=v.apply(t,a);passed++;return r}:v},
  apply(t,_,a){const r=t(...a);passed++;return r},
});
const failures=[];
function test(name,fn){try{fn();console.log('✓ '+name)}catch(e){failures.push([name,e.message]);console.log('✗ '+name+' — '+e.message)}}


const src=fs.readFileSync(new URL('../src/features/tooling/tooling-2026.js',import.meta.url),'utf8');
const context={globalThis:{}};context.globalThis.globalThis=context.globalThis;
vm.runInNewContext(src,context.globalThis,{filename:'features/tooling/tooling-2026.js'});
const core=context.globalThis.OSCP_TOOLING_2026_CORE;
const readyTools=core.READINESS_GROUPS.map(x=>({tool:x.any[0],present:true,path:'/usr/bin/'+x.any[0],priority:x.level==='must'?'core':'optional'}));

test('tooling core initialises with at least four reviewed additions (roast #564/#683)',()=>{
 assert.ok(core,'tooling core should initialize without a DOM');
 // Roast #564/#683: a tool list that exists to grow must not break the
 // suite when it grows. Minimum + uniqueness + required fields, not an
 // exact count. The changelog records count changes.
 assert.ok(core.ADDITIONS.length>=4,'tooling review should keep at least its four reviewed additions, got '+core.ADDITIONS.length);
 assert.equal(new Set(core.ADDITIONS.map(x=>x.id)).size,core.ADDITIONS.length,'tool additions must be unique');
 assert.ok(core.ADDITIONS.every(x=>x.name&&x.category&&x.tier&&x.trigger&&x.command&&x.fallback&&x.rule),'every added tool needs decision fields');
});

test('ADDITIONS matches src/data/tooling-2026.json and passes the schema (roast #683)',()=>{
 const json=JSON.parse(fs.readFileSync(new URL('../src/data/tooling-2026.json',import.meta.url),'utf8'));
 assert.ok(Array.isArray(json.additions)&&json.additions.length>=4,'tooling-2026.json must list at least the four reviewed additions');
 assert.equal(JSON.stringify(core.ADDITIONS.map(x=>x.id)),JSON.stringify(json.additions.map(x=>x.id)),'JS ADDITIONS ids must match tooling-2026.json (edit both)');
 for(const [i,entry] of json.additions.entries()){
   for(const f of ['id','name','category','tier','trigger','command','fallback','rule'])assert.ok(entry[f],`tooling-2026.json[${i}] is missing ${f}`);
   assert.equal(JSON.stringify({...core.ADDITIONS[i]}),JSON.stringify(entry),'JS ADDITIONS['+i+'] must equal tooling-2026.json['+i+'] entry-for-entry');
 }
});

test('Penelope defaults to OSCP-safe mode',()=>{
 const penelope=core.ADDITIONS.find(x=>x.id==='penelope');
 assert.ok(penelope,'Penelope should be present');
 assert.match(penelope.command,/\s-O\b/,'Penelope default must use OSCP-safe mode');
 assert.doesNotMatch(penelope.command,/--mcp|traitor|meterpreter/i,'Penelope default must not enable risky extras');
});

test('RustHound-CE is the collector fallback',()=>{
 const rusthound=core.ADDITIONS.find(x=>x.id==='rusthound-ce');
 assert.ok(rusthound,'RustHound-CE should be present as a collector fallback');
 assert.match(rusthound.command,/rusthound-ce\s+-d\s+\$DOMAIN/);
 assert.match(rusthound.command,/-z\b/);
});

test('smbclient-ng packaging drift is explicit',()=>{
 const smbng=core.ADDITIONS.find(x=>x.id==='smbclient-ng');
 assert.ok(smbng,'smbclient-ng should be present');
 assert.match(smbng.rule,/verify local -h/i,'packaging drift must be explicit');
});

test('RustScan is a conditional accelerator only',()=>{
 const rustscan=core.ADDITIONS.find(x=>x.id==='rustscan');
 assert.ok(rustscan,'RustScan should be available only as a conditional discovery accelerator');
 assert.equal(rustscan.tier,'conditional');
 assert.match(rustscan.rule,/Nmap/i);
});

test('Nuclei stays out of the defaults; ladders and decisions hold',()=>{
 assert.equal(core.ADDITIONS.some(x=>x.id==='nuclei'),false,'Nuclei must not be promoted into the default tooling additions');
 assert.ok(core.LADDERS.length>=10,'tooling ladder should cover the major exam phases');
 assert.match(core.LADDERS.find(x=>x.phase==='AD graph')?.fallback||'',/RustHound-CE/);
 assert.match(core.LADDERS.find(x=>x.phase==='Windows privesc')?.primary||'',/PrivescCheck/);
 assert.match(core.LADDERS.find(x=>x.phase==='Pivoting')?.primary||'',/Ligolo-ng/);
 assert.ok(core.DEFAULT_IDS.includes('penelope'));
 assert.ok(core.DEFAULT_IDS.length<=20,'default stack should stay cognitively small');
 assert.equal(core.decision().step,'stay');
 assert.equal(core.decision('timeout',false).step,'validate');
 assert.equal(core.decision('unsupported auth',true).step,'fallback');
});

test('readiness groups cover the exam-critical jobs',()=>{
 assert.ok(core.READINESS_GROUPS.length>=12,'readiness should cover the exam-critical jobs');
 assert.ok(core.READINESS_GROUPS.every(x=>x.job&&x.level&&Array.isArray(x.any)&&x.any.length&&x.why),'every readiness group needs alternatives and rationale');
 assert.equal(new Set(core.READINESS_GROUPS.map(x=>x.job)).size,core.READINESS_GROUPS.length,'readiness jobs must be unique');
 assert.ok(core.INVENTORY_COMMANDS.includes('nmap'));
 assert.ok(core.INVENTORY_COMMANDS.includes('nxc'));
 assert.ok(core.INVENTORY_COMMANDS.includes('impacket-GetNPUsers'));
});

test('unknown preflight reports no readiness',()=>{
 const unknown=core.readinessFromPreflight(null);
 assert.equal(unknown.known,false);
 assert.equal(unknown.mustReady,0);
});

test('a complete fixture satisfies all must-have readiness',()=>{
 const ready=core.readinessFromPreflight({generated:'test',tools:readyTools});
 assert.equal(ready.known,true);
 assert.equal(ready.mustReady,ready.mustTotal,'one valid implementation per must-have job should satisfy readiness');
 assert.equal(ready.recommendedReady,ready.recommendedTotal);
});

test('missing nmap creates exactly one must-have gap',()=>{
 const withoutNmap=core.readinessFromPreflight({tools:readyTools.filter(x=>x.tool!=='nmap')});
 assert.equal(withoutNmap.mustReady,withoutNmap.mustTotal-1,'missing nmap should create exactly one must-have gap in the complete fixture');
 assert.equal(withoutNmap.rows.find(x=>x.job==='Port discovery')?.ok,false);
});

test('NetExec alias satisfies SMB/AD auth readiness',()=>{
 const aliasReady=core.readinessFromPreflight({tools:[{tool:'netexec',present:true,path:'/usr/bin/netexec'}]});
 assert.equal(aliasReady.rows.find(x=>x.job==='SMB / AD auth')?.ok,true,'NetExec alias should satisfy SMB/AD auth readiness');
});

test('inventory script is offline and side-effect free',()=>{
 const inventory=core.inventoryScript();
 assert.match(inventory,/oscp-tool-preflight\.json/);
 assert.match(inventory,/shutil\.which/);
 assert.match(inventory,/python3 - <<'PY'/);
 assert.doesNotMatch(inventory,/\b(?:apt(?:-get)?|pip(?:3)?|wget)\b/,'readiness script must not install/download anything');
 assert.doesNotMatch(inventory,/https?:\/\//,'readiness script must not make network requests');
});

// 21 Dec 2026 (user: exam time par tool ka naam yaad nahi rahega):
// every Best Tools card carries situation aliases, and problem-word
// queries rank the right tool first through the shared fuzzy scorer.
test('every tool card has situation find aliases',()=>{
 assert.ok(core.ADDITIONS.every(x=>Array.isArray(x.find)&&x.find.length>=3),'each 2026 addition needs >=3 find aliases');
 const app=fs.readFileSync(new URL('../src/app/core-app.js',import.meta.url),'utf8');
 const baseIds=[...app.matchAll(/ta\('([a-z0-9\-]+)'/g)].map(m=>m[1]);
 const findBlock=app.slice(app.indexOf('const TOOL_FIND={'),app.indexOf('const BEST_TOOL_IDS'));
 const covered=new Set([...findBlock.matchAll(/^ '([a-z0-9\-]+)':\[/gm)].map(m=>m[1]));
 assert.equal(baseIds.length,92,'base card count drifted: '+baseIds.length);
 assert.ok(baseIds.every(id=>covered.has(id)),'base cards missing find aliases: '+baseIds.filter(id=>!covered.has(id)).join(','));
 assert.ok(app.includes("anchor:'tool-'+x.id"),'global search must index tool cards');
 assert.ok(app.includes('searched all ${TOOL_ARSENAL.length} tools by problem'),'typed tool search must cover all tools, not only recommended');
});

test('situation queries rank the right tool first',()=>{
 const searchCtx={};searchCtx.globalThis=searchCtx;
 vm.runInNewContext(fs.readFileSync(new URL('../src/features/search/search-core.js',import.meta.url),'utf8'),searchCtx);
 const fuzzyScore=searchCtx.OSCP_SEARCH_CORE.fuzzyScore;
 const app=fs.readFileSync(new URL('../src/app/core-app.js',import.meta.url),'utf8');
 const seg=app.slice(app.indexOf('const ta=(id,name'),app.indexOf('const BEST_TOOL_IDS'));
 const appCtx={};vm.runInNewContext(seg+';globalThis.__tools=TOOL_ARSENAL;',appCtx);
 const tools=[...appCtx.__tools];const seen=new Set(tools.map(x=>x.id));
 for(const a of core.ADDITIONS)if(!seen.has(a.id))tools.push(a);
 assert.equal(tools.length,110,'tool card total drifted: '+tools.length); // 107 -> 109 on 23 Dec 2026: pyGPOAbuse + SharpGPOAbuse cards (user could not find either tool); 109 -> 110 on 31 Dec 2026: NemesIIS check card (owner RCE on Hutch)
 const stop=new Set(['me','in','on','the','a','an','to','for','ka','ki','ke','hai','se','par','wala','wali','chahiye','need','want','how','kya','kuch']);
 const top=q=>{const qt=q.split(/\s+/).filter(t=>t&&!stop.has(t)).join(' ')||q;
  return tools.map(x=>({x,score:fuzzyScore({title:x.name,tags:[...(x.find||[]),x.category,x.tier],text:[x.trigger,x.command,x.fallback,x.rule].join(' ')},qt)+((x.find||[]).includes(qt)?300:(x.find||[]).some(a=>a.includes(qt))?150:0)}))
   .filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.x.name.length-b.x.name.length)[0]?.x.id};
 for(const [q,want] of [['share me password','snaffler'],['ipv6 relay','mitm6'],['stored passwords','lazagne'],
  ['file transfer','goshs'],['crawl','katana'],['ldap blocked','soaphound'],['port scan','nmap'],
  ['valid usernames','kerbrute'],['certificate template','certipy'],['crack hash','hashcat'],
  ['lsass passwords','mimikatz'],['internal subnet','ligolo'],['stable shell','penelope'],
  ['zone transfer','dns'],['dpapi remote','donpapi'],['share permissions','smbmap'],
  ['pygpoabuse','pygpoabuse'],['sharpgpoabuse','sharpgpoabuse'],['gpo abuse','pygpoabuse'],
  ['scheduled task gpo','pygpoabuse'],['gpo abuse windows','sharpgpoabuse']])
  assert.equal(top(q),want,'query "'+q+'" should rank '+want+' first, got '+top(q));
});

test('combined search labels every result with its source',()=>{
 const app=fs.readFileSync(new URL('../src/app/core-app.js',import.meta.url),'utf8');
 const reader=fs.readFileSync(new URL('../src/features/reference-find/reference-reader.js',import.meta.url),'utf8');
 const tpl=fs.readFileSync(new URL('../src/app/template.html',import.meta.url),'utf8');
 assert.ok(app.includes("source:'Best Tools'"),'tool items must be labelled Best Tools');
 assert.ok(app.includes("'Online Resources':'Reference'"),'reference items must be labelled Reference / Online Resources');
 assert.ok(app.includes('class="resultSource"'),'result cards must show the source label beside the title');
 assert.ok(app.includes('window.OSCP_COMBINED_SEARCH'),'one combined search API must exist');
 assert.ok(reader.includes('OSCP_COMBINED_SEARCH?.search'),'reference index filter must use the combined search');
 assert.ok(reader.includes('refCombinedResults'),'reference filter must render combined results');
 assert.ok(tpl.includes('Search everything'),'search boxes must say they search everything');
});

console.log('tooling-2026 passed: '+passed);
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}
