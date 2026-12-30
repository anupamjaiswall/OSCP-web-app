/* V34.46: research-backed tooling defaults + pre-exam toolchain readiness.
   #683: ADDITIONS below is the offline-inline copy of src/data/tooling-2026.json
   (the editable source of truth). Keep the two in sync — tests/tooling-2026.mjs
   asserts entry-for-entry equality plus the per-entry schema. */
(function(root){
 'use strict';
 const ADDITIONS=Object.freeze([
  Object.freeze({id:'penelope',reviewed:'2026-10-03',name:'Penelope (OSCP-safe mode)',category:'Shell Handling',tier:'conditional',trigger:'A raw listener works but you want stable session handling, logging, resize and multiple callbacks without changing the exploitation path.',command:'penelope -O -p $LPORT',fallback:'rlwrap -cAr nc -lvnp $LPORT; use socat only when PTY/TTY behavior needs it.',rule:'Use -O / --oscp-safe. Keep MCP and automatic-privesc/Traitor-style features out of the exam workflow; Meterpreter restrictions still apply independently.',find:['stable shell','multiple shells','shell handler','session logging','resize shell','listener upgrade']}),
  Object.freeze({id:'rusthound-ce',reviewed:'2026-10-03',name:'RustHound-CE',category:'Active Directory',tier:'conditional',trigger:'You need BloodHound CE collection from Linux/Windows and bloodhound-ce-python or SharpHound is inconvenient or failing for a tooling reason.',command:'rusthound-ce -d $DOMAIN -i $DC_IP -u "$USER@$DOMAIN" -p "$PASS" -o loot/rusthound -z',fallback:'bloodhound-ce-python first from Kali; SharpHound from a Windows foothold; validate important edges manually with LDAP/PowerView/NetExec.',rule:'Collector output is graph evidence, not proof that an edge is exploitable. Validate the exact ACE/right/prerequisite before modifying AD.',find:['bloodhound collect linux','sharphound alternative','collect graph','collector failing']}),
  Object.freeze({id:'smbclient-ng',reviewed:'2026-10-03',name:'smbclient-ng',category:'SMB',tier:'conditional',trigger:'You have authenticated SMB access and want faster interactive share browsing, tree/list/cat/get workflows or classic smbclient UX is slowing you down.',command:'smbclientng -H $IP -d "$DOMAIN" -u "$USER" -p "$PASS"',fallback:'smbclient remains the portable baseline; NetExec for auth/permissions; Impacket smbclient for Kerberos/DFS-specific behavior.',rule:'Packaging can expose smbclientng or smbclient-ng; verify local -h. List/read first and download only files needed for the objective.',find:['big share browse','share tree','fast share download','recursive share']}),
  Object.freeze({id:'rustscan',reviewed:'2026-10-03',name:'RustScan',category:'Discovery',tier:'conditional',trigger:'You already know Nmap well and want a fast port-discovery front-end on a target where ordinary Nmap discovery is the bottleneck.',command:'rustscan -a $IP -- -Pn -n',fallback:'Nmap remains the source of truth: full TCP discovery followed by focused -sC -sV on confirmed ports.',rule:'Treat RustScan only as a discovery accelerator. Save/re-run Nmap output and do not confuse a fast port list with service enumeration.',find:['fast port discovery','nmap slow','quick ports','scan faster']}),
  Object.freeze({id:'bernese',reviewed:'2026-12-20',name:'bernese (BloodHound terminal explorer)',category:'Active Directory',tier:'conditional',trigger:'You have a SharpHound/RustHound-CE collection and want to triage AD attack paths from the terminal instead of (or before) the BloodHound CE GUI.',command:'pipx install git+https://github.com/ksmtp/bernese\nbernese -d loot/collection.zip summary',fallback:'BloodHound CE GUI remains the primary graph view; validate every edge manually with LDAP/PowerView/NetExec before acting.',rule:'New, small repo (github.com/ksmtp/bernese, checked 20 Dec 2026): read the code and test it on lab data before exam use. A chained path is a hypothesis — prove each ACE/right/prerequisite yourself and be able to explain it in the report.',find:['bloodhound terminal','attack paths cli','graph without gui','triage paths']}),
  Object.freeze({id:'credhunt',reviewed:'2026-12-20',name:'credhunt (plaintext credential hunter)',category:'Credentials',tier:'conditional',trigger:'You have a foothold and want a fast read-only sweep for plaintext passwords in config files, histories, registry, saved sessions and notes.',command:'./credhunt.sh -o credhunt.txt\npowershell -ep bypass -f .\\credhunt.ps1 -OutFile credhunt.txt',fallback:'Manual grep/findstr sweeps plus LinPEAS/WinPEAS; it does not touch LSASS, DPAPI or browser stores — use dedicated tooling for those.',rule:'New, small repo (github.com/ksmtp/credhunt, checked 20 Dec 2026): read the script before running it on a target and test in the lab first. Treat every hit as a lead — validate the credential and record where it was found.',find:['plaintext passwords files','config passwords','history passwords','saved sessions passwords','grep secrets']}),
  Object.freeze({id:'lpehunt',reviewed:'2026-12-20',name:'lpehunt (Linux LPE CVE second opinion)',category:'Linux PrivEsc',tier:'conditional',trigger:'LinPEAS flags a Linux kernel/userspace CVE and you want a detection-only second opinion before spending time on an exploit.',command:'bash lpehunt.sh -v',fallback:'Manual version/backport checks (uname, package changelogs) plus GTFOBins/manual privesc enumeration; download the script to Kali and serve it yourself — do not curl-pipe from the internet on an exam box.',rule:'Detection only, no exploit code. New, small repo (github.com/ksmtp/lpehunt, checked 20 Dec 2026): read it and lab-test first; CONFIRMED/LIKELY still needs your own prerequisite proof before any exploit attempt.',find:['linux kernel cve check','lpe second opinion','cve confirmed linux','kernel exploit check']}),
  Object.freeze({id:'lfihunt',reviewed:'2026-12-20',name:'lfihunt (LFI / path traversal finder)',category:'Web',tier:'conditional',trigger:'A web parameter may read files (file/page/template) and manual traversal checks are inconclusive or slow.',command:'pipx install git+https://github.com/ksmtp/lfihunt\nlfihunt -u \'http://$IP/logs?file=app.log\'',fallback:'Manual curl/Burp traversal with baseline comparison; PayloadsAllTheThings for bypass families once a primitive is proven.',rule:'Self-described OSCP-safe (detection + reading files you choose, no auto-shell/log poisoning) — that is the author claim, not OffSec endorsement. New, small repo (github.com/ksmtp/lfihunt, checked 20 Dec 2026): read the code, lab-test first, keep requests targeted, and prove the read manually for the report.',find:['file inclusion','path traversal','read local file','lfi parameter','dot dot slash']}),
  Object.freeze({id:'donpapi',reviewed:'2026-12-21',name:'DonPAPI (remote DPAPI secrets)',category:'Credentials',tier:'conditional',trigger:'You have local-admin-level access to a Windows host (or domain admin) and want DPAPI-protected secrets — browser credentials, vault, Wi-Fi, certificates — collected remotely from Kali instead of running tools on the box.',command:'pipx install donpapi\ndonpapi collect -u "$USER" -p "$PASS" -d "$DOMAIN" -t $IP -nr',fallback:'SharpDPAPI / Mimikatz dpapi on the host; Impacket dpapidump for master keys; manual browser/vault file review.',rule:'Established open-source tool (github.com/login-securite/DonPAPI, checked 21 Dec 2026). -nr skips the noisy LSA-secrets dump; without it collection is louder and EDR may block it. Output is plaintext credentials — handle as loot, validate each one, record where it came from.',find:['dpapi remote','browser passwords remote','saved credentials windows','vault secrets','wifi passwords remote']}),
  Object.freeze({id:'snaffler',reviewed:'2026-12-21',name:'Snaffler (share secret hunting)',category:'Credentials',tier:'conditional',trigger:'You are on a domain-joined Windows foothold and accessible SMB shares may hold passwords, keys or config secrets worth one targeted sweep.',command:'.\\Snaffler.exe -s -o snaffler.log',fallback:'MANSPIDER from Kali for keyword share spidering; NetExec --shares plus manual smbclient review of the few shares that matter.',rule:'Established open-source tool (github.com/SnaffCon/Snaffler, updated Feb 2026, checked 21 Dec 2026). It reads many files across shares — keep scope to the exam machines, expect noise, and read the log instead of downloading everything it flags.',find:['share secrets','find passwords in shares','loot shares','keys in shares','config in shares']}),
  Object.freeze({id:'soaphound',reviewed:'2026-12-21',name:'SOAPHound (ADWS BloodHound collector)',category:'Active Directory',tier:'conditional',trigger:'LDAP collection is failing or blocked from your Windows foothold and you still need BloodHound/ADCS/DNS data — ADWS (TCP 9389) is the alternate collection path.',command:'SOAPHound.exe --buildcache -c cache.txt\nSOAPHound.exe -c cache.txt --bhdump -o bloodhound-output',fallback:'bloodhound-ce-python / RustHound-CE from Kali first; SharpHound from a Windows foothold; validate edges manually with LDAP/PowerView/NetExec.',rule:'Open-source collector by FalconForce (github.com/FalconForceTeam/SOAPHound, checked 21 Dec 2026); authors call it a proof of concept, so lab-test the import before exam use. Collector output is graph evidence, not proof an edge is exploitable.',find:['ldap blocked','bloodhound collection fail','adws','9389','ldap not working collect']}),
  Object.freeze({id:'adidnsdump',reviewed:'2026-12-21',name:'adidnsdump (AD-integrated DNS dump)',category:'Active Directory',tier:'conditional',trigger:'You have any domain user and want the full internal host map: AD-integrated DNS records often list machines your scans have not reached yet.',command:'pipx install adidnsdump\nadidnsdump -u "$DOMAIN\\\\$USER" -p "$PASS" ldap://$DC_IP -r',fallback:'dig/nslookup against the DC for known names; BloodHound computer objects; NetExec LDAP enumeration.',rule:'Established tool by dirkjanm (github.com/dirkjanm/adidnsdump, release Oct 2026, checked 21 Dec 2026). Read-only enumeration as an authenticated user; a DNS record proves a name existed, not that the host is alive or in scope — verify before attacking.',find:['dns dump','internal hostnames','host map','dns records domain','find machines dns']}),
  Object.freeze({id:'katana',reviewed:'2026-12-21',name:'katana (web crawler)',category:'Web',tier:'conditional',trigger:'A web app is JavaScript-heavy and directory brute-forcing is missing real routes/endpoints that only appear in pages and JS files.',command:'katana -u http://$IP/ -d 3 -jc -rl 20 -o scans/katana.txt',fallback:'Manual browsing + Burp site map; feroxbuster/ffuf for unlinked paths; view-source and JS file review by hand.',rule:'Maintained ProjectDiscovery crawler (github.com/projectdiscovery/katana, checked 21 Dec 2026). Keep the rate limit low, stay in scope, and leave AI/form-filling/secret-validation options off — they can submit forms or send found data to third parties. Crawled URLs are leads; test each primitive manually.',find:['crawl website','javascript links','js routes','spider site','endpoints in js']}),
  Object.freeze({id:'goshs',reviewed:'2026-12-21',name:'goshs (upload/download file server)',category:'File Transfer',tier:'conditional',trigger:'You need files both ways with a foothold — upload a tool, download loot — and plain python http.server only gives you one direction.',command:'goshs -i 0.0.0.0 -p 8000 -d ./transfer',fallback:'python3 -m http.server for download-only; Impacket smbserver for Windows; certutil/curl/wget on the target side.',rule:'Maintained single-binary server (github.com/patrickhener/goshs, checked 21 Dec 2026). Serve only the transfer folder, use its auth/TLS options when the network is shared, and stop it when done — an open upload server is a gift to anyone else on the segment.',find:['file transfer both ways','upload download server','receive loot','transfer server']}),
  Object.freeze({id:'mitm6',reviewed:'2026-12-21',name:'mitm6 (IPv6 DNS poisoning)',category:'Active Directory',tier:'sensitive',trigger:'Responder/LLMNR is getting nothing and you have a relay target ready: Windows prefers IPv6 DNS, so answering DHCPv6 can pull authentications to you.',command:'sudo mitm6 -d $DOMAIN --ignore-nofqdn',fallback:'Responder for LLMNR/NBT-NS; Coercer for forced authentication; credential attacks you already have a foothold for.',rule:'Established tool by dirkjanm/fox-it (github.com/dirkjanm/mitm6, checked 21 Dec 2026). This poisons name resolution for the whole segment — noisy, can break other machines, and only useful paired with a prepared relay (ntlmrelayx). Lab-test the full chain first; never leave it running unattended.',find:['ipv6 relay','ipv6 poisoning','dhcpv6','dns takeover ipv6','responder not working']}),
  Object.freeze({id:'lazagne',reviewed:'2026-12-21',name:'LaZagne (local stored passwords)',category:'Credentials',tier:'conditional',trigger:'You have a foothold on a workstation and saved application passwords (browser, mail, database tools, Wi-Fi) may give the next credential.',command:'.\\laZagne.exe all',fallback:'credhunt plaintext sweep; SharpDPAPI/DonPAPI for DPAPI stores; manual profile/config review.',rule:'Long-established open-source project (github.com/AlessandroZ/LaZagne, checked 21 Dec 2026). Get it only from the official repo/releases — credential tools are a favourite trojan carrier. Output is plaintext passwords: handle as loot and validate before use.',find:['stored passwords','browser passwords local','saved app passwords','mail passwords','local passwords']}),
  Object.freeze({id:'pygpoabuse',reviewed:'2026-12-23',name:'pyGPOAbuse (GPO abuse from Kali)',category:'Active Directory',tier:'conditional',trigger:'BloodHound shows you control a GPO (GenericAll/GenericWrite/WriteDacl/WriteOwner over the GPO object) and you are working from Kali: push an Immediate Scheduled Task to every computer/user the GPO is linked to.',command:"pygpoabuse '$DOMAIN/$USER:$PASS' -gpo-id '<GPO-GUID>' -dc-ip $DC_IP -f -powershell -command '<raw powershell>'",fallback:'SharpGPOAbuse from any domain-joined Windows shell makes the same SYSVOL edit; validate the GPO right and link scope first with BloodHound/PowerView/ldapsearch. Full walkthrough: BloodHound ACL view, TARGET: GPO section.',rule:'Established tool by Hackndo (github.com/Hackndo/pyGPOAbuse, checked 23 Dec 2026). Target the GPO by GUID (from its Distinguished Name, not Object ID); -hashes needs LM:NT, both halves; -powershell takes RAW PowerShell (pre-encoding double-encodes and silently does nothing). The task fires at the next policy refresh — DCs ~5 min, member computers ~90 min + jitter — so start a listener first and clean up with -cleanup.',find:['gpo abuse','group policy abuse','control gpo','edit gpo','scheduled task gpo','gpo scheduled task','genericwrite gpo','write gpo']}),
  Object.freeze({id:'sharpgpoabuse',reviewed:'2026-12-23',name:'SharpGPOAbuse (GPO abuse from Windows)',category:'Active Directory',tier:'conditional',trigger:'You control a GPO and already have a shell on a domain-joined Windows machine: add an Immediate Scheduled Task (or local admin) through that GPO from the Windows side.',command:".\\SharpGPOAbuse.exe --AddComputerTask --TaskName 'WindowsUpdate' --Author $USER@$DOMAIN --Command 'cmd.exe' --Arguments '/c net localgroup administrators $USER /add' --GPOName '<GPO display name>'",fallback:'pyGPOAbuse from Kali makes the same edit remotely; gpupdate /force on a box the GPO applies to pulls it immediately instead of waiting for refresh. Full walkthrough: BloodHound ACL view, TARGET: GPO section (Windows tab).',rule:'Established tool, originally F-Secure LABS, now ReversecLabs (github.com/ReversecLabs/SharpGPOAbuse, checked 23 Dec 2026 — the old FSecureLABS URL redirects there). --GPOName takes the GPO display name, not its GUID. Fires at next policy refresh (DCs ~5 min, members ~90 min + jitter); remove the task afterwards (--Remove where your build supports it).',find:['gpo abuse windows','group policy abuse windows','sharp gpo','add computer task','gpo local admin','edit gpo windows','scheduled task gpo windows']}),
  Object.freeze({id:'nemesiis',reviewed:'2026-12-31',name:'NemesIIS check (IIS / ASP.NET RCE, CVE-2026-142748)',category:'Web',tier:'conditional',trigger:'Stack is proven IIS + classic ASP.NET (.NET Framework, .aspx surface) and the box may predate the 8 Dec 2026 patch: run the check before any command, 20-minute cap.',command:'python3 PoC-NemesIIS.py --target http://$IP --check\n# exit 0 = vulnerable, 3 = not confirmed, 1 = inconclusive; proof only after exit 0 (see §6.10.1)',fallback:'Normal IIS path: §6.10 application-server checks, §6.4 web.config/upload, credential guessing on exposed login surfaces; note the CVE and rotate.',rule:'Public PoC (github.com/Lulztigre/nemesiis-CVE-2026-142748, checked 31 Dec 2026, HTTP 200) — clone, read and lab-test it pre-exam; it is an exploit, not a scanner. Needs legacy path handling (targetFramework below 4.6.2 or the legacy switch) and a VB.NET-compiled page; patched by the Dec 2026 .NET Framework update. Execution is the app pool identity, not SYSTEM. Owner-confirmed RCE on Hutch (PG) 31 Dec 2026. Full entry: §6.10.1.',find:['iis rce','asp.net rce','nemesiis','cve-2026-142748','iis pre-auth','aspx rce','classic asp.net exploit']})
 ]);
 const LADDERS=Object.freeze([
  Object.freeze({phase:'Discovery',primary:'Nmap',fallback:'tcpdump / tshark',specialist:'RustScan only as an optional port-discovery accelerator',why:'One authoritative map beats multiple overlapping scanners.',find:['stored passwords','browser passwords local','saved app passwords','mail passwords','local passwords']}),
  Object.freeze({phase:'Web',primary:'curl + Burp Community + feroxbuster',fallback:'ffuf',specialist:'Gobuster / WhatWeb / WPScan only when the stack justifies them',why:'Use ffuf for vhosts/parameters; use recursive content discovery for paths; keep manual requests visible.'}),
  Object.freeze({phase:'SMB',primary:'NetExec + smbclient',fallback:'smbclient-ng',specialist:'rpcclient / Impacket smbclient',why:'Separate authentication, authorization and file access instead of swapping clients blindly.'}),
  Object.freeze({phase:'Exploit research',primary:'SearchSploit + source/advisory review',fallback:'browser/GitHub/vendor advisory',specialist:'Metasploit only under the current one-target restriction',why:'Version strings create candidates; target evidence and prerequisites decide exploitability.'}),
  Object.freeze({phase:'Shell handling',primary:'Penelope -O or rlwrap/nc',fallback:'socat',specialist:'Evil-WinRM / native remoting when WinRM is the proven access path',why:'A stable interactive shell is the goal; the handler is not the exploit.'}),
  Object.freeze({phase:'Cracking',primary:'Hashcat',fallback:'John',specialist:'custom local rules/wordlists',why:'Keep captured credential material local; do not upload exam hashes to third-party services.'}),
  Object.freeze({phase:'AD graph',primary:'BloodHound CE + bloodhound-ce-python',fallback:'RustHound-CE',specialist:'SharpHound from Windows',why:'Re-collect after new identities, then validate the specific edge manually.'}),
  Object.freeze({phase:'AD actions',primary:'NetExec + Impacket',fallback:'PowerView / LDAP',specialist:'BloodyAD / Certipy only for a proven ACL or AD CS path',why:'Read first; use the smallest modifying action only after rights/prerequisites are proven.'}),
  Object.freeze({phase:'Linux privesc',primary:'manual checks + LinPEAS',fallback:'pspy',specialist:'strace / ltrace for custom binaries',why:'Automation finds leads; ownership, writability, trigger and execution context prove the path.'}),
  Object.freeze({phase:'Windows privesc',primary:'manual checks + PrivescCheck',fallback:'WinPEAS',specialist:'Seatbelt / exact token technique only when context fits',why:'PrivescCheck remains actively maintained; combine tools, but read their output instead of collecting more output.'}),
  Object.freeze({phase:'Pivoting',primary:'Ligolo-ng',fallback:'SSH forwarding',specialist:'Chisel / proxychains when topology or protocol support demands it',why:'Prefer a real route; prove IP reachability before debugging DNS or application tools.'})
 ]);
 const DEFAULT_IDS=Object.freeze(['nmap','curl','feroxbuster','ffuf','burp','nxc','smbclient','ldapsearch','impacket-kerberos','evil-winrm','listeners','penelope','hashcat','bloodhound','impacket-remote','linpeas','privesccheck','ligolo']);
 const READINESS_GROUPS=Object.freeze([
  Object.freeze({job:'Port discovery',level:'must',any:Object.freeze(['nmap']),why:'Authoritative TCP/UDP mapping must work before the exam.'}),
  Object.freeze({job:'HTTP baseline',level:'must',any:Object.freeze(['curl']),why:'Manual request/response inspection without depending on a browser.'}),
  Object.freeze({job:'Web content discovery',level:'must',any:Object.freeze(['feroxbuster','ffuf','gobuster']),why:'At least one well-practiced content/vhost discovery tool.'}),
  Object.freeze({job:'Intercepting proxy',level:'must',any:Object.freeze(['burpsuite']),why:'Burp Community is an allowed manual web-testing example in the current guide.'}),
  Object.freeze({job:'SMB / AD auth',level:'must',any:Object.freeze(['nxc','netexec']),why:'One maintained NetExec entrypoint for auth/permissions/context.'}),
  Object.freeze({job:'SMB browsing',level:'must',any:Object.freeze(['smbclient','smbclientng','smbclient-ng']),why:'You need a predictable way to list/read shares after auth succeeds.'}),
  Object.freeze({job:'LDAP query',level:'must',any:Object.freeze(['ldapsearch']),why:'Manual RootDSE/object validation is the fallback when wrappers disagree.'}),
  Object.freeze({job:'Kerberos helpers',level:'must',any:Object.freeze(['impacket-GetNPUsers','GetNPUsers.py']),why:'AS-REP/user validation path should not depend on installing tooling mid-exam.'}),
  Object.freeze({job:'Exploit lookup',level:'must',any:Object.freeze(['searchsploit']),why:'Fast local PoC/source discovery reduces browser dependency.'}),
  Object.freeze({job:'Shell listener',level:'must',any:Object.freeze(['penelope','rlwrap','nc','ncat']),why:'A stable callback handler must be available before exploitation.'}),
  Object.freeze({job:'Remote Windows shell',level:'must',any:Object.freeze(['evil-winrm','impacket-wmiexec','wmiexec.py']),why:'Have one known-good remote shell path for proven rights.'}),
  Object.freeze({job:'Offline cracking',level:'must',any:Object.freeze(['hashcat','john']),why:'Keep hashes local; at least one cracker must be ready.'}),
  Object.freeze({job:'AD graph collection',level:'recommended',any:Object.freeze(['bloodhound-ce-python','rusthound-ce']),why:'Pre-stage a CE-compatible collector; SharpHound can remain the Windows-side fallback.'}),
  Object.freeze({job:'AD CS',level:'recommended',any:Object.freeze(['certipy','certipy-ad']),why:'Useful only when AD CS exists, but install/verify it before exam day.'}),
  Object.freeze({job:'Pivot fallback',level:'recommended',any:Object.freeze(['ligolo-proxy','chisel','ssh']),why:'Have at least one route/forward implementation you have already practiced.'})
 ]);
 const INVENTORY_COMMANDS=Object.freeze([...new Set(READINESS_GROUPS.flatMap(g=>g.any))].sort());
 function decision(toolError='',hasEvidence=false){
  const err=String(toolError||'').trim();
  if(!err)return Object.freeze({step:'stay',message:'Keep the primary tool until you have an exact limitation or contradictory evidence.'});
  if(!hasEvidence)return Object.freeze({step:'validate',message:'Read the exact error/output and manually validate the failing layer before changing tools.'});
  return Object.freeze({step:'fallback',message:'Try one fallback implementation for the same hypothesis; do not fan out into multiple tools at once.'});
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
   "# Import ~/oscp-tool-preflight.json in Session → Tool preflight. This script only checks local command presence; it installs nothing and makes no network requests."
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
  const hero=$('toolArsenalView')?.querySelector('.hero .chip');if(hero&&/RECOMMENDED/i.test(hero.textContent||''))hero.textContent=n+' RECOMMENDED';
  for(const span of document.querySelectorAll('#simpleExamView .simpleLinks .tiny')){if(/recommended tools first/i.test(span.textContent||''))span.textContent=n+' recommended tools first'}
 }
 function importedPreflight(){
  try{return typeof preflightData!=='undefined'?preflightData:null}catch(_){return null}
 }
 function renderReadiness(){
  const rootEl=$('toolingReadinessRows'),status=$('toolingReadinessStatus');if(!rootEl||!status)return;
  const r=readinessFromPreflight(importedPreflight());
  if(!r.known)status.textContent='No Kali inventory imported · readiness unknown';
  else status.textContent=`must-have ${r.mustReady}/${r.mustTotal} · recommended ${r.recommendedReady}/${r.recommendedTotal}`;
  rootEl.replaceChildren(...r.rows.map(row=>{
   const item=node('div','toolingReadyRow');
   const icon=node('div',!row.known?'toolingReadyUnknown':row.ok?'toolingReadyGood':row.level==='must'?'toolingReadyBad':'toolingReadyWarn',!row.known?'○':row.ok?'✓':row.level==='must'?'✗':'!');
   const body=node('div');body.append(node('b','',row.job));
   const meta=node('div','toolingReadyMeta',row.known?(row.ok?`Ready via ${row.matched}`:`Missing: any of ${row.any.join(' / ')}`):`Need any of ${row.any.join(' / ')}`);
   body.append(meta);item.append(icon,body);return item;
  }));
 }
 async function copyInventory(){
  const text=inventoryScript();let ok=false;
  try{if(typeof copyText==='function')ok=await copyText(text);else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true}}catch(_){}
  if(typeof setCopyStatus==='function')setCopyStatus(document.getElementById('toolingCopyInventory'),ok,'Kali readiness script copied','Copy blocked — select/copy the script from the Reference or browser devtools');
  if(typeof toast==='function')toast(ok?'Kali readiness script copied':'Copy blocked — select/copy the script from the Reference or browser devtools');
 }
 function installDesk(){
  const view=$('toolArsenalView');if(!view||$('tooling2026Desk'))return;
  const card=node('details','card');card.id='tooling2026Desk'; /* 23 Dec 2026 complexity pass: defaults/priority guidance collapsed so tool search + cards are the first screen; one click opens it */
  card.append(node('summary','','Which tool first? — 2026 defaults & priority order'));card.setAttribute('aria-labelledby','tooling2026Title');
  const head=node('div','tooling2026Head');const hwrap=node('div');const h=node('h2','', 'Best Tools — 2026 exam-time defaults');h.id='tooling2026Title';hwrap.append(h,node('div','muted','Use one primary tool per question. Switch only when an exact error, unsupported feature or conflicting evidence proves a limitation.'));
  head.append(hwrap); /* 22 Dec 2026 simplification: PRIMARY/FALLBACK/SPECIALIST chips removed, the sentence below already says it */
  /* R2-980: the chips are the desk's thesis — the one-line "why" lives under
     them, not only in hover titles that touch/keyboard users never see. */
  head.append(node('div','muted','Primary answers the question · fallback retries the same hypothesis another way · specialists only after both fail.'));card.append(head);
  const grid=node('div','tooling2026Grid');
  for(const row of LADDERS){const r=node('article','tooling2026Row');r.append(node('h3','',row.phase));const p=node('div','tooling2026Path');for(const [k,v] of [['Primary',row.primary],['Fallback',row.fallback],['Specialist',row.specialist]]){p.append(node('b','',k),node('span','',v))}r.append(p,node('div','tooling2026Why',row.why));grid.append(r)}card.append(grid);
  /* 23 Dec 2026 (user: lot of things, complex to know when to use which
     tool and when to prioritize which one): one strip, exam phase order,
     first tool to reach for in each phase. Searchable via the h3. */
  const phaseHead=node('h3','','Which tool first — by exam phase');phaseHead.style.margin='12px 0 7px';card.append(phaseHead);
  const phases=node('div','tooling2026Grid');
  for(const [phase,first,then] of [
   ['Setup','Kali readiness script (below) + placeholders','Fix tooling before the exam, not during it. Listener ready: Penelope -O or rlwrap/nc.'],
   ['Enumerate','Nmap (full TCP, then -sC -sV)','Then per service: curl/Burp + feroxbuster (web), NetExec + smbclient (SMB), ldapsearch (AD). Service Router tells you the first command per port.'],
   ['Access','Manual exploit / credential reuse first','SearchSploit for the exact version; hashcat/john offline for hashes; Metasploit only as the one locked target.'],
   ['AD','BloodHound CE + bloodhound-ce-python','Then validate the one edge manually: NetExec/Impacket from Kali, PowerView/Rubeus from Windows, Certipy only if AD CS exists, pyGPOAbuse/SharpGPOAbuse only with a proven GPO right.'],
   ['Escalate','Manual checks + LinPEAS / PrivescCheck','Read the output, prove ownership/writability/trigger. Potato/token tools only with SeImpersonate; kernel exploits last.'],
   ['Move','NetExec / Evil-WinRM with proven creds','Pivot with Ligolo-ng first, SSH forwarding/Chisel as fallback. Re-collect BloodHound after every new identity.'],
   ['Finish','Evidence first: local.txt/proof.txt + screenshots','Then report. No new tool at this stage — if it is not in your notes, it did not happen.']
  ]){const r=node('article','tooling2026Row');r.append(node('h3','',phase));const pp=node('div','tooling2026Path');pp.append(node('b','','First'),node('span','',first),node('b','','Then'),node('span','',then));r.append(pp);phases.append(r)}
  card.append(phases);
  const gate=node('div','toolingSwitchGate');[['1 · Read','Capture the exact error/status and re-read the relevant output before touching another tool.'],['2 · Validate','Test the failing layer manually: route, DNS, auth, authorization, protocol, prerequisite or syntax.'],['3 · One fallback','Try one alternate implementation for the same hypothesis. If evidence still does not improve, park/rotate.']].forEach(([a,b])=>{const d=node('div');d.append(node('b','',a),document.createTextNode(' — '+b));gate.append(d)});card.append(gate);
  const avoid=node('div','toolingAvoid');avoid.append(node('b','', 'Do not make these defaults: '),document.createTextNode('Nuclei/mass-scanner workflows, broad spraying, AutoRecon as a substitute for reading output, or random Potato/tool swapping. Current OffSec rules prohibit mass vulnerability scanning and automatic exploitation; manual, service-specific enumeration remains the safer exam default.'));card.append(avoid);
  const ready=node('details','toolingReadiness');ready.open=!importedPreflight(); /* #928: closed once an inventory is imported */
  const sum=node('summary','', 'Pre-exam Kali toolchain readiness');
  const readyHead=node('div','toolingReadinessHead');const status=node('span','chip','No Kali inventory imported');status.id='toolingReadinessStatus';
  const actions=node('div','row');const copy=node('button','btn','Copy readiness script');copy.id='toolingCopyInventory';copy.type='button';const imp=node('button','btn','Import JSON');imp.id='toolingImportInventory';imp.type='button';actions.append(copy,imp);readyHead.append(status,actions);
  const note=node('div','tiny','Run the copied script on the exact Kali VM you plan to use. It performs local command-presence checks only—no installs, updates or network requests—then creates ~/oscp-tool-preflight.json.');
  const readyRows=node('div','toolingReadyGrid');readyRows.id='toolingReadinessRows';ready.append(sum,readyHead,note,readyRows);card.append(ready);
  card.append(node('div','toolingResearch','Tooling defaults reviewed 3 Oct 2026; ksmtp additions (bernese, credhunt, lpehunt, lfihunt) reviewed 20 Dec 2026; DonPAPI, Snaffler, SOAPHound, adidnsdump, katana, goshs, mitm6 and LaZagne reviewed 21 Dec 2026; pyGPOAbuse and SharpGPOAbuse cards added 23 Dec 2026 after the user could not find them (they existed only inside the BloodHound ACL iframe, invisible to search) — re-check before the exam; installed -h/--help and live OffSec rules remain authoritative.'));
  /* 24 Dec 2026: desk sits between the rule gate and the search/filter
     card — hero first, then guidance summaries, then search + cards.
     It used to prepend above the hero (no .grid exists in this view). */
  const filterCard=view.querySelector('.toolFilters')?.closest('.card');
  if(filterCard)view.insertBefore(card,filterCard);else view.append(card);
  copy.addEventListener('click',copyInventory);
  imp.addEventListener('click',()=>{const input=$('importPreflight');if(input)input.click();else if(typeof switchView==='function')switchView('sessionView')});
  const input=$('importPreflight');if(input)input.addEventListener('change',()=>{setTimeout(renderReadiness,400)});
  renderReadiness();
 }
 function start(){installToolingStyles();installToolRows();installDesk();syncLabels();try{if(typeof initToolArsenal==='function')initToolArsenal();else if(typeof renderToolArsenal==='function')renderToolArsenal()}catch(_){}
  try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(
   ['V34.46 tooling additions unique',()=>{const ids=ADDITIONS.map(x=>x.id);return[new Set(ids).size===ids.length,ids.join(',')]}],
   ['V34.46 Penelope uses OSCP-safe mode',()=>[ADDITIONS.find(x=>x.id==='penelope')?.command.includes('-O')===true,ADDITIONS.find(x=>x.id==='penelope')?.command||'missing']],
   ['V34.46 Nuclei is not a recommended default',()=>[typeof BEST_TOOL_IDS==='undefined'||!BEST_TOOL_IDS.has('nuclei'),'nuclei not recommended']],
   ['V34.46 readiness inventory is local-only',()=>{const s=inventoryScript();return[!/(?:apt|pip|wget)/.test(s)&&s.includes('shutil.which')&&!/https?:\/\//.test(s),'presence-only inventory']}]
  )}catch(_){}
 }
 root.OSCP_TOOLING_2026=Object.freeze({refreshReadiness:renderReadiness,inventoryScript,readinessFromPreflight});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window!=='undefined'?window:globalThis);
