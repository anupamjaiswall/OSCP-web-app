/* V34.46: research-backed tooling defaults + pre-exam toolchain readiness.
   #683: ADDITIONS below is the offline-inline copy of src/data/tooling-2026.json
   (the editable source of truth). Keep the two in sync — tests/tooling-2026.mjs
   asserts entry-for-entry equality plus the per-entry schema. */
(function(root){
 'use strict';
 const ADDITIONS=Object.freeze([
  Object.freeze({id:'penelope',reviewed:'2026-10-03',name:'Penelope (OSCP-safe mode)',category:'Shell Handling',tier:'conditional',trigger:'Raw listener kaam karta hai, lekin exploitation path badle bina stable session handling, logging, resize aur multiple callbacks chahiye.',command:'penelope -O -p $LPORT',fallback:'rlwrap -cAr nc -lvnp $LPORT; socat sirf tab use karo jab PTY/TTY behavior ke liye zaroorat ho.',rule:'-O / --oscp-safe use karo. MCP aur automatic-privesc/Traitor-style features exam workflow se bahar rakho; Meterpreter restrictions alag se phir bhi laagu hain.'}),
  Object.freeze({id:'rusthound-ce',reviewed:'2026-10-03',name:'RustHound-CE',category:'Active Directory',tier:'conditional',trigger:'Linux/Windows se BloodHound CE collection chahiye aur bloodhound-ce-python ya SharpHound tooling wajah se mushkil hai ya fail ho raha hai.',command:'rusthound-ce -d $DOMAIN -i $DC_IP -u "$USER@$DOMAIN" -p "$PASS" -o loot/rusthound -z',fallback:'Pehle Kali se bloodhound-ce-python; Windows foothold se SharpHound; important edges LDAP/PowerView/NetExec se manually validate karo.',rule:'Collector output graph evidence hai, is baat ka proof nahi ki edge exploitable hai. AD modify karne se pehle exact ACE/right/prerequisite validate karo.'}),
  Object.freeze({id:'smbclient-ng',reviewed:'2026-10-03',name:'smbclient-ng',category:'SMB',tier:'conditional',trigger:'Authenticated SMB access hai aur faster interactive share browsing, tree/list/cat/get workflows chahiye, ya classic smbclient UX tumhe slow kar raha hai.',command:'smbclientng -H $IP -d "$DOMAIN" -u "$USER" -p "$PASS"',fallback:'smbclient portable baseline rehta hai; auth/permissions ke liye NetExec; Kerberos/DFS-specific behavior ke liye Impacket smbclient.',rule:'Packaging smbclientng ya smbclient-ng de sakta hai; local -h verify karo. Pehle list/read karo aur sirf objective ke liye zaroori files download karo.'}),
  Object.freeze({id:'rustscan',reviewed:'2026-10-03',name:'RustScan',category:'Discovery',tier:'conditional',trigger:'Tum Nmap achhi tarah jaante ho aur aise target par fast port-discovery front-end chahiye jahan ordinary Nmap discovery bottleneck hai.',command:'rustscan -a $IP -- -Pn -n',fallback:'Nmap hi source of truth rehta hai: full TCP discovery, uske baad confirmed ports par focused -sC -sV.',rule:'RustScan ko sirf discovery accelerator samjho. Nmap output save/re-run karo aur fast port list ko service enumeration mat samjho.'})
 ]);
 const LADDERS=Object.freeze([
  Object.freeze({phase:'Discovery',primary:'Nmap',fallback:'tcpdump / tshark',specialist:'RustScan sirf optional port-discovery accelerator ke roop mein',why:'Ek authoritative map multiple overlapping scanners se behtar hai.'}),
  Object.freeze({phase:'Web',primary:'curl + Burp Community + feroxbuster',fallback:'ffuf',specialist:'Gobuster / WhatWeb / WPScan sirf jab stack unhe justify kare',why:'vhosts/parameters ke liye ffuf use karo; paths ke liye recursive content discovery; manual requests visible rakho.'}),
  Object.freeze({phase:'SMB',primary:'NetExec + smbclient',fallback:'smbclient-ng',specialist:'rpcclient / Impacket smbclient',why:'Clients blindly badalne ke bajaye authentication, authorization aur file access ko alag-alag samjho.'}),
  Object.freeze({phase:'AD graph',primary:'BloodHound CE + bloodhound-ce-python',fallback:'RustHound-CE',specialist:'Windows se SharpHound',why:'Nayi identities ke baad dobara collect karo, phir specific edge manually validate karo.'}),
  Object.freeze({phase:'AD actions',primary:'NetExec + Impacket',fallback:'PowerView / LDAP',specialist:'BloodyAD / Certipy sirf proven ACL ya AD CS path ke liye',why:'Pehle read karo; sabse chhota modifying action sirf rights/prerequisites prove hone ke baad use karo.'}),
  Object.freeze({phase:'Linux privesc',primary:'manual checks + LinPEAS',fallback:'pspy',specialist:'custom binaries ke liye strace / ltrace',why:'Automation leads dhoondhta hai; ownership, writability, trigger aur execution context path ko prove karte hain.'}),
  Object.freeze({phase:'Windows privesc',primary:'manual checks + PrivescCheck',fallback:'WinPEAS',specialist:'Seatbelt / exact token technique sirf jab context fit ho',why:'PrivescCheck actively maintained rehta hai; tools combine karo, lekin aur output collect karne ke bajaye unka output padho.'}),
  Object.freeze({phase:'Shell handling',primary:'Penelope -O or rlwrap/nc',fallback:'socat',specialist:'Evil-WinRM / native remoting jab WinRM proven access path ho',why:'Goal stable interactive shell hai; handler exploit nahi hai.'}),
  Object.freeze({phase:'Pivoting',primary:'Ligolo-ng',fallback:'SSH forwarding',specialist:'Chisel / proxychains jab topology ya protocol support maange',why:'Real route prefer karo; DNS ya application tools debug karne se pehle IP reachability prove karo.'}),
  Object.freeze({phase:'Cracking',primary:'Hashcat',fallback:'John',specialist:'custom local rules/wordlists',why:'Captured credential material local rakho; exam hashes third-party services par upload mat karo.'}),
  Object.freeze({phase:'Exploit research',primary:'SearchSploit + source/advisory review',fallback:'browser/GitHub/vendor advisory',specialist:'Metasploit sirf current one-target restriction ke andar',why:'Version strings candidates banate hain; target evidence aur prerequisites exploitability decide karte hain.'})
 ]);
 const DEFAULT_IDS=Object.freeze(['nmap','curl','feroxbuster','ffuf','burp','nxc','smbclient','ldapsearch','bloodhound','impacket-kerberos','impacket-remote','evil-winrm','hashcat','linpeas','privesccheck','ligolo','penelope','listeners']);
 const READINESS_GROUPS=Object.freeze([
  Object.freeze({job:'Port discovery',level:'must',any:Object.freeze(['nmap']),why:'Authoritative TCP/UDP mapping exam se pehle kaam karni chahiye.'}),
  Object.freeze({job:'HTTP baseline',level:'must',any:Object.freeze(['curl']),why:'Browser par depend kiye bina manual request/response inspection.'}),
  Object.freeze({job:'Web content discovery',level:'must',any:Object.freeze(['feroxbuster','ffuf','gobuster']),why:'Kam se kam ek achhi tarah practice kiya hua content/vhost discovery tool.'}),
  Object.freeze({job:'Intercepting proxy',level:'must',any:Object.freeze(['burpsuite']),why:'Burp Community current guide mein allowed manual web-testing example hai.'}),
  Object.freeze({job:'SMB / AD auth',level:'must',any:Object.freeze(['nxc','netexec']),why:'Auth/permissions/context ke liye ek maintained NetExec entrypoint.'}),
  Object.freeze({job:'SMB browsing',level:'must',any:Object.freeze(['smbclient','smbclientng','smbclient-ng']),why:'Auth succeed hone ke baad shares list/read karne ka predictable tareeka chahiye.'}),
  Object.freeze({job:'LDAP query',level:'must',any:Object.freeze(['ldapsearch']),why:'Jab wrappers disagree karein to manual RootDSE/object validation fallback hai.'}),
  Object.freeze({job:'Kerberos helpers',level:'must',any:Object.freeze(['impacket-GetNPUsers','GetNPUsers.py']),why:'AS-REP/user validation path exam ke beech tooling install karne par depend nahi hona chahiye.'}),
  Object.freeze({job:'Remote Windows shell',level:'must',any:Object.freeze(['evil-winrm','impacket-wmiexec','wmiexec.py']),why:'Proven rights ke liye ek known-good remote shell path rakho.'}),
  Object.freeze({job:'Offline cracking',level:'must',any:Object.freeze(['hashcat','john']),why:'Hashes local rakho; kam se kam ek cracker ready hona chahiye.'}),
  Object.freeze({job:'Exploit lookup',level:'must',any:Object.freeze(['searchsploit']),why:'Fast local PoC/source discovery browser dependency kam karti hai.'}),
  Object.freeze({job:'Shell listener',level:'must',any:Object.freeze(['penelope','rlwrap','nc','ncat']),why:'Exploitation se pehle stable callback handler available hona chahiye.'}),
  Object.freeze({job:'AD graph collection',level:'recommended',any:Object.freeze(['bloodhound-ce-python','rusthound-ce']),why:'CE-compatible collector pehle se stage karo; SharpHound Windows-side fallback reh sakta hai.'}),
  Object.freeze({job:'AD CS',level:'recommended',any:Object.freeze(['certipy','certipy-ad']),why:'Sirf tab useful jab AD CS ho, lekin exam day se pehle install/verify kar lo.'}),
  Object.freeze({job:'Pivot fallback',level:'recommended',any:Object.freeze(['ligolo-proxy','chisel','ssh']),why:'Kam se kam ek route/forward implementation rakho jiski tum pehle practice kar chuke ho.'})
 ]);
 const INVENTORY_COMMANDS=Object.freeze([...new Set(READINESS_GROUPS.flatMap(g=>g.any))].sort());
 function decision(toolError='',hasEvidence=false){
  const err=String(toolError||'').trim();
  if(!err)return Object.freeze({step:'stay',message:'Primary tool tab tak rakho jab tak exact limitation ya contradictory evidence na mile.'});
  if(!hasEvidence)return Object.freeze({step:'validate',message:'Tool badalne se pehle exact error/output padho aur failing layer manually validate karo.'});
  return Object.freeze({step:'fallback',message:'Usi hypothesis ke liye ek fallback implementation try karo; ek saath multiple tools mein mat phailo.'});
 }
 function normalizedToolNames(preflight){
  const set=new Set();
  const rows=Array.isArray(preflight?.tools)?preflight.tools:[];
  for(const item of rows){
   if(!item?.present)continue;
   const raw=String(item.tool||'').trim().toLowerCase();
   const path=String(item.path||'').trim().replace(/\\/g,'/');
   if(raw)set.add(raw);
   if(path)set.add(path.split('/').pop().toLowerCase());
  }
  return set;
 }
 function readinessFromPreflight(preflight){
  const known=!!(preflight&&Array.isArray(preflight.tools));
  const present=normalizedToolNames(preflight);
  const rows=READINESS_GROUPS.map(g=>{
   const matched=g.any.find(x=>present.has(String(x).toLowerCase()))||'';
   return Object.freeze({...g,known,ok:known&&!!matched,matched});
  });
  const must=rows.filter(x=>x.level==='must'),rec=rows.filter(x=>x.level==='recommended');
  return Object.freeze({known,rows:Object.freeze(rows),mustReady:must.filter(x=>x.ok).length,mustTotal:must.length,recommendedReady:rec.filter(x=>x.ok).length,recommendedTotal:rec.length});
 }
 function inventoryScript(){
  const specs=INVENTORY_COMMANDS.map(cmd=>[cmd,READINESS_GROUPS.some(g=>g.level==='must'&&g.any.includes(cmd))?'core':'optional']);
  const payload=JSON.stringify(specs);
  return [
   "python3 - <<'PY' > ~/oscp-tool-preflight.json",
   "import shutil, json, datetime, os",
   "spec="+payload,
   "tools=[]",
   "for cmd,priority in spec:",
   "    path=shutil.which(cmd)",
   "    tools.append({'tool':cmd,'priority':priority,'present':bool(path),'path':path or '','version':''})",
   "out={'generated':datetime.datetime.now(datetime.timezone.utc).isoformat(),'host':os.uname().nodename,'tools':tools}",
   "print(json.dumps(out,indent=2))",
   "PY",
   "cat ~/oscp-tool-preflight.json",
   "# ~/oscp-tool-preflight.json ko Session → Tool preflight me import karo. Ye script sirf local command presence check karti hai; ye kuch install nahi karti aur koi network request nahi bhejti."
  ].join('\n');
 }
 root.OSCP_TOOLING_2026_CORE=Object.freeze({ADDITIONS,LADDERS,DEFAULT_IDS,READINESS_GROUPS,INVENTORY_COMMANDS,decision,readinessFromPreflight,inventoryScript});
 if(typeof document==='undefined')return;
 const $=id=>document.getElementById(id);
 function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
 function installToolingStyles(){
  if($('tooling2026Styles'))return;
  const s=node('style');s.id='tooling2026Styles';s.textContent=`
#tooling2026Desk{margin:0 0 12px}.tooling2026Head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap}.tooling2026Grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.tooling2026Row{border:1px solid var(--line);border-radius:10px;padding:10px;min-width:0}.tooling2026Row h3{margin:0 0 7px;font-size:14px}.tooling2026Path{display:grid;grid-template-columns:82px minmax(0,1fr);gap:5px;font-size:12px}.tooling2026Path b{color:var(--muted)}.tooling2026Why{margin-top:7px;font-size:12px;color:var(--muted)}.toolingSwitchGate{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}.toolingSwitchGate>div{border:1px dashed var(--line);border-radius:9px;padding:9px;font-size:12px}.toolingAvoid{margin-top:10px;padding:9px;border-left:3px solid var(--warn);background:color-mix(in srgb,var(--warn) 8%,transparent);font-size:12px}.toolingResearch{margin-top:9px;font-size:11px;color:var(--muted)}.toolingReadiness{margin-top:10px;border-top:1px solid var(--line);padding-top:10px}.toolingReadiness summary{cursor:pointer;font-weight:700}.toolingReadinessHead{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin:9px 0}.toolingReadyGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.toolingReadyRow{border:1px solid var(--line);border-radius:8px;padding:8px;display:grid;grid-template-columns:24px minmax(0,1fr);gap:7px;align-items:start;font-size:12px}.toolingReadyRow b{display:block}.toolingReadyMeta{color:var(--muted);font-size:11px;margin-top:2px}.toolingReadyUnknown{color:var(--muted)}.toolingReadyBad{color:var(--bad)}.toolingReadyGood{color:var(--good)}.toolingReadyWarn{color:var(--warn)}
@media(max-width:1100px){.toolingSwitchGate{grid-template-columns:1fr}}@media(max-width:900px){.tooling2026Grid,.toolingSwitchGate,.toolingReadyGrid{grid-template-columns:1fr}}
`;
  document.head.appendChild(s);
 }
 function installToolRows(){
  if(typeof TOOL_ARSENAL==='undefined')return;
  for(const item of ADDITIONS){if(!TOOL_ARSENAL.some(x=>x.id===item.id))TOOL_ARSENAL.push({...item})}
  if(typeof BEST_TOOL_IDS!=='undefined')BEST_TOOL_IDS.add('penelope');
 }
 function syncLabels(){
  const n=typeof BEST_TOOL_IDS!=='undefined'?BEST_TOOL_IDS.size:null;if(!n)return;
  const hero=$('toolArsenalView')?.querySelector('.hero .chip');if(hero&&/RECOMMENDED/i.test(hero.textContent||''))hero.textContent=n+' RECOMMENDED (sifarish kiye gaye)';
  for(const span of document.querySelectorAll('#simpleExamView .simpleLinks .tiny')){if(/recommended tools first/i.test(span.textContent||''))span.textContent=n+' recommended tools pehle'}
 }
 function importedPreflight(){
  try{return typeof preflightData!=='undefined'?preflightData:null}catch(_){return null}
 }
 function renderReadiness(){
  const rootEl=$('toolingReadinessRows'),status=$('toolingReadinessStatus');if(!rootEl||!status)return;
  const r=readinessFromPreflight(importedPreflight());
  if(!r.known)status.textContent='Koi Kali inventory import nahi hua · readiness unknown hai';
  else status.textContent=`must-have ${r.mustReady}/${r.mustTotal} · recommended ${r.recommendedReady}/${r.recommendedTotal} ready hain`;
  rootEl.replaceChildren(...r.rows.map(row=>{
   const item=node('div','toolingReadyRow');
   const icon=node('div',!row.known?'toolingReadyUnknown':row.ok?'toolingReadyGood':row.level==='must'?'toolingReadyBad':'toolingReadyWarn',!row.known?'○':row.ok?'✓':row.level==='must'?'✗':'!');
   const body=node('div');body.append(node('b','',row.job));
   const meta=node('div','toolingReadyMeta',row.known?(row.ok?`${row.matched} se ready hai`:`Missing hai: inmein se koi ek chahiye ${row.any.join(' / ')}`):`Inmein se koi ek chahiye ${row.any.join(' / ')}`);
   body.append(meta);item.append(icon,body);return item;
  }));
 }
 async function copyInventory(){
  const text=inventoryScript();let ok=false;
  try{if(typeof copyText==='function')ok=await copyText(text);else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true}}catch(_){}
  if(typeof setCopyStatus==='function')setCopyStatus(document.getElementById('toolingCopyInventory'),ok,'Kali readiness script copy ho gaya','Copy blocked hai — script Full Reference ya browser devtools se select/copy karo');
  if(typeof toast==='function')toast(ok?'Kali readiness script copy ho gaya':'Copy blocked hai — script Full Reference ya browser devtools se select/copy karo');
 }
 function installDesk(){
  const view=$('toolArsenalView');if(!view||$('tooling2026Desk'))return;
  const card=node('section','card');card.id='tooling2026Desk';card.setAttribute('aria-labelledby','tooling2026Title');
  const head=node('div','tooling2026Head');const hwrap=node('div');const h=node('h2','', 'Best Tools — 2026 exam-time defaults (pehle yehi use karo)');h.id='tooling2026Title';hwrap.append(h,node('div','muted','Har question ke liye ek primary tool use karo. Sirf tab switch karo jab exact error, unsupported feature ya conflicting evidence limitation prove kare.'));
  const chips=node('div','row');for(const [t,why] of [['PRIMARY PEHLE','Har question ke liye ek primary tool use karo.'],['EK FALLBACK','Usi hypothesis ke liye ek alternate implementation, phir park/rotate karo.'],['SPECIALIST AAKHIR MEIN','Specialist tools sirf primary + fallback fail hone ke baad.']]){const c=node('span','chip',t);c.title=why;chips.append(c)}head.append(hwrap,chips);
  /* R2-980: the chips are the desk's thesis — the one-line "why" lives under
     them, not only in hover titles that touch/keyboard users never see. */
  head.append(node('div','muted','Primary question ka jawab deta hai · fallback usi hypothesis ko doosre tareeke se retry karta hai · specialists sirf dono fail hone ke baad.'));card.append(head);
  const grid=node('div','tooling2026Grid');
  for(const row of LADDERS){const r=node('article','tooling2026Row');r.append(node('h3','',row.phase));const p=node('div','tooling2026Path');for(const [k,v] of [['Primary',row.primary],['Fallback',row.fallback],['Specialist',row.specialist]]){p.append(node('b','',k),node('span','',v))}r.append(p,node('div','tooling2026Why',row.why));grid.append(r)}card.append(grid);
  const gate=node('div','toolingSwitchGate');[['1 · Padho','Doosra tool chhoone se pehle exact error/status capture karo aur relevant output dobara padho.'],['2 · Validate karo','Failing layer manually test karo: route, DNS, auth, authorization, protocol, prerequisite ya syntax.'],['3 · Ek fallback','Usi hypothesis ke liye ek alternate implementation try karo. Agar evidence phir bhi improve na ho to park/rotate karo.']].forEach(([a,b])=>{const d=node('div');d.append(node('b','',a),document.createTextNode(' — '+b));gate.append(d)});card.append(gate);
  const avoid=node('div','toolingAvoid');avoid.append(node('b','', 'Inhe default mat banao: '),document.createTextNode('Nuclei/mass-scanner workflows, broad spraying, output padhne ke badle AutoRecon, ya random Potato/tool swapping. Current OffSec rules mass vulnerability scanning aur automatic exploitation prohibit karte hain; manual, service-specific enumeration hi safer exam default hai.'));card.append(avoid);
  const ready=node('details','toolingReadiness');ready.open=!importedPreflight(); /* #928: closed once an inventory is imported */
  const sum=node('summary','', 'Exam se pehle Kali toolchain readiness');
  const readyHead=node('div','toolingReadinessHead');const status=node('span','chip','Koi Kali inventory import nahi hua');status.id='toolingReadinessStatus';
  const actions=node('div','row');const copy=node('button','btn','Readiness script copy karo');copy.id='toolingCopyInventory';copy.type='button';const imp=node('button','btn','JSON import karo');imp.id='toolingImportInventory';imp.type='button';const compat=node('button','btn','Compatibility dekho');compat.id='toolingOpenCompat';compat.type='button';actions.append(copy,imp,compat);readyHead.append(status,actions);
  const note=node('div','tiny','Copied script usi Kali VM par chalao jo tum use karne wale ho. Ye sirf local command-presence checks karta hai—koi installs, updates ya network requests nahi—phir ~/oscp-tool-preflight.json banata hai.');
  const readyRows=node('div','toolingReadyGrid');readyRows.id='toolingReadinessRows';ready.append(sum,readyHead,note,readyRows);card.append(ready);
  card.append(node('div','toolingResearch','Aakhri review 3 Oct 2026 — exam se pehle dobara check karo; installed -h/--help aur live OffSec rules hi authoritative hain.'));
  const gridEl=view.querySelector('.grid');if(gridEl)view.insertBefore(card,gridEl);else view.prepend(card); /* #927: desk goes before the tool grid, not after the hero's next sibling */
  copy.addEventListener('click',copyInventory);
  imp.addEventListener('click',()=>{const input=$('importPreflight');if(input)input.click();else if(typeof switchView==='function')switchView('sessionView')});
  compat.addEventListener('click',()=>{if(typeof switchView==='function')switchView('compatView')});
  const input=$('importPreflight');if(input)input.addEventListener('change',()=>{setTimeout(renderReadiness,400)});
  renderReadiness();
 }
 function start(){installToolingStyles();installToolRows();installDesk();syncLabels();try{if(typeof initToolArsenal==='function')initToolArsenal();else if(typeof renderToolArsenal==='function')renderToolArsenal()}catch(_){}
  try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(
   ['V34.46 tooling additions unique hain',()=>{const ids=ADDITIONS.map(x=>x.id);return[new Set(ids).size===ids.length,ids.join(',')]}],
   ['V34.46 Penelope OSCP-safe mode use karta hai',()=>[ADDITIONS.find(x=>x.id==='penelope')?.command.includes('-O')===true,ADDITIONS.find(x=>x.id==='penelope')?.command||'missing']],
   ['V34.46 Nuclei recommended default nahi hai',()=>[typeof BEST_TOOL_IDS==='undefined'||!BEST_TOOL_IDS.has('nuclei'),'nuclei recommended nahi hai']],
   ['V34.46 readiness inventory sirf local hai',()=>{const s=inventoryScript();return[!/(?:apt|pip|wget)/.test(s)&&s.includes('shutil.which')&&!/https?:\/\//.test(s),'sirf presence-check inventory']}]
  )}catch(_){}
 }
 root.OSCP_TOOLING_2026=Object.freeze({refreshReadiness:renderReadiness,inventoryScript,readinessFromPreflight});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window!=='undefined'?window:globalThis);
