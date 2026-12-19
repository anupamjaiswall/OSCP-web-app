/* V34.39 pure Service Router core: parser + classification + target next-action engine, DOM-free except optional DOMParser support.
   Roast #47 (29 Nov 2026): AD next-actions route to adHubView (AD — One
   Place), not the old Windows desk. Size cut 29 Nov 2026: the old
   Linux/Windows/AD desk views are gone — the unified privesc desk and
   the AD hub are the only privesc/AD destinations now (template
   repoints done in the same cut). */
(function(root){
 'use strict';
 const DOMParser=root.DOMParser;
 const CATALOG=[
  {name:'FTP',ports:[21],priority:20,first:'Anonymous/default login → recursive listing → readable/writable paths → banners sirf access checks ke baad.',truth:'ftp/lftp ya raw protocol behavior ek baar use karo; LIST denial aur login denial me farq samjho.',fallback:'Agar ek client ajeeb behave kare to tool badalne se pehle passive/active mode aur TLS confirm karo.',query:'FTP anonymous writable'},
  {name:'SSH',ports:[22],priority:55,first:'Auth methods aur host role fingerprint karo; recovered credentials/keys soch-samajh kar use karo. Brute force mat karo.',truth:'ssh -vvv key exchange, auth method, key permission aur host-key problems dikha sakta hai.',fallback:'Agar auth fail ho to username, key format/permissions, algorithm mismatch aur network policy me farq samjho.',query:'SSH keys authorized_keys'},
  {name:'SMTP',ports:[25,465,587],priority:45,first:'Banner → capabilities → VRFY/EXPN sirf supported ho to → relay/mail context → usernames sirf jab evidence se wajah saaf ho.',truth:'EHLO manually karo aur extensions padho; STARTTLS badal deta hai ki server kya expose karta hai.',fallback:'Agar script closed/filtered dikhaye to use chhodne se pehle TLS mode aur direct connection verify karo.',query:'SMTP enumeration'},
  {name:'DNS',ports:[53],priority:28,first:'Nameserver/domain pehchano → targeted records → zone transfer ek baar → discovered names se web/AD chalao.',truth:'dig +short / dig axfr protocol ki asli baat batata hai.',fallback:'Agar AXFR fail ho to aage badho; blind guessing ke bajaye hamesha known names/records query karo.',query:'DNS zone transfer dig'},
  {name:'HTTP/S',ports:[80,443,8000,8008,8080,8081,8443,8888,3000,5000],priority:5,first:'Manually kholo → redirects/title/tech → vhost/hostname → content/routes/backups/source → auth/session/input → exact version sabse aakhir me.',truth:'curl -i/-k aur browser/Burp Free; response headers/body aur redirects khud inspect karo.',fallback:'Agar content discovery khaali ho to dusri wordlist se pehle hostname/vhost, extensions, source/maps/backups aur app-specific routes try karo.',query:'web enumeration vhost backups source'},
  {name:'Kerberos',ports:[88,464],priority:12,first:'AD signal samjho: pehle domain/DC/FQDN/time resolve karo, phir sirf wahi identity path validate karo jo asal me tumhare paas hai.',truth:'Explicit domain aur DC context ke saath klist / impacket helpers; clock skew apne aap me ek bada failure mode hai.',fallback:'Agar Kerberos fail ho to credentials galat maan lene se pehle DNS, realm, FQDN/SPN aur time check karo.',query:'Kerberos clock skew SPN'},
  {name:'RPC/SMB',ports:[135,139,445],priority:8,first:'Anonymous/guest → shares → read/write → users/groups/domain clues → explicit local/domain scope ke saath known creds → admin alag proof hai.',truth:'smbclient/rpcclient/native protocol check; ek share manually list karo aur permissions padho.',fallback:'Agar NetExec ki baat asal haalat se na mile to aage badhne se pehle auth scope, SMB dialect/signing aur ek smbclient/native action validate karo.',query:'SMB enumeration rpcclient shares'},
  {name:'LDAP',ports:[389,636,3268,3269],priority:14,first:'Naming context/domain/DC confirm karo → anonymous ya known bind → evidence ke basis par users/groups/computers/SPNs/ACL sawaal.',truth:'Explicit base DN/FQDN ke saath ldapsearch hi manual truth check hai.',fallback:'Enumeration frameworks badalne se pehle bind identity, DNS/FQDN, TLS aur time theek karo.',query:'LDAP ldapsearch base DN'},
  {name:'WinRM',ports:[5985,5986],priority:18,first:'Execution surface sirf tab samjho jab Windows credential/token path ki wajah saaf ho.',truth:'Ek known identity test karo, phir whoami /all se naya context prove karo.',fallback:'Agar auth kahin aur kaam kare lekin WinRM fail ho to group/policy, transport, hostname aur local/domain scope check karo.',query:'WinRM evil-winrm'},
  {name:'MSSQL',ports:[1433],priority:24,first:'Known/default creds sirf justified ho to → DBs/logins/linked context enumerate karo → OS execution primitive sirf permissions prove hone ke baad pehchano.',truth:'Identity aur role prove karne ke liye impacket-mssqlclient ya sqlcmd-style query.',fallback:'Agar login ho jaye lekin commands fail hon to dusra client try karne se pehle server/database roles enumerate karo.',query:'MSSQL xp_cmdshell linked servers'},
  {name:'MySQL',ports:[3306],priority:30,first:'Known/default creds sirf justified ho to → databases/users/files/plugins → local config/credential correlation.',truth:'USER(), VERSION(), grants aur schemas ke liye mysql client query.',fallback:'Tool badalne se pehle network auth plugin/TLS errors aur bad credentials me farq samjho.',query:'MySQL enumeration grants'},
  {name:'PostgreSQL',ports:[5432],priority:30,first:'Known/default creds sirf justified ho to → roles/databases → file/program capabilities role/config par depend karti hain.',truth:'psql identity/version/role queries chalao.',fallback:'Credential failure maan lene se pehle pg_hba/auth method, database name aur TLS mode check karo.',query:'PostgreSQL enumeration'},
  {name:'RDP',ports:[3389],priority:48,first:'Sirf known/recovered credentials ke saath use karo; domain/local identity note karo aur ye bhi ki interactive logon asal me allowed hai ya nahi.',truth:'Explicit domain/local context ke saath ek xfreerdp connection access path prove karne ke liye kaafi hai.',fallback:'Kahin aur auth ho jane ka matlab RDP logon rights nahi hai; retry se pehle error inspect karo.',query:'RDP credentials NLA'},
  {name:'SNMP',ports:[161],protocols:['udp'],priority:34,first:'Aam taur par UDP: agar discover ho to common read community sirf wahan test karo jahan wajah saaf ho → system/process/network/user clues → correlate karo, bina ruke dump mat karo.',truth:'Chhoti OID branch par snmpwalk pehle access aur version prove karta hai.',fallback:'Agar timeout ho to bade walks se pehle UDP reachability/version/community verify karo.',query:'SNMP enumeration'},
  {name:'NFS',ports:[111,2049],priority:22,first:'Exports → mount options → readable/writable data → UID/GID mapping → secrets/source/backups.',truth:'showmount, phir jahan possible ho pehle read-only mount.',fallback:'RPC visibility mount permission ki guarantee nahi deti; export restrictions aur source host rules inspect karo.',query:'NFS showmount no_root_squash'}
 ];
 function endpointKey(e){return String(e.port)+'/'+String(e.proto||'tcp')}
 function endpointLabel(e){return endpointKey(e)+(e.service?' '+e.service:'')+(e.state==='open|filtered'?' ?':'')}
 function addEndpoint(map,e){
  const port=Number(e.port),proto=String(e.proto||'tcp').toLowerCase(),state=String(e.state||'open').toLowerCase();
  if(!Number.isInteger(port)||port<1||port>65535||!['tcp','udp'].includes(proto)||!['open','open|filtered'].includes(state))return;
  const key=port+'/'+proto,prev=map.get(key)||{};
  map.set(key,{port,proto,state:prev.state==='open'||state==='open'?'open':'open|filtered',service:String(e.service||prev.service||'').trim(),detail:String(e.detail||prev.detail||'').trim()});
 }
 function parseServices(text){
  const raw=String(text||'').trim(),map=new Map();let mode='none';
  if(!raw)return{endpoints:[],mode,recognized:false};
  if(/<nmaprun\b/i.test(raw)&&typeof DOMParser!=='undefined'){
   try{
    const doc=new DOMParser().parseFromString(raw,'application/xml');
    if(!doc.querySelector('parsererror')){
     doc.querySelectorAll('port').forEach(p=>{const st=p.querySelector('state')?.getAttribute('state')||'',svc=p.querySelector('service');addEndpoint(map,{port:p.getAttribute('portid'),proto:p.getAttribute('protocol'),state:st,service:svc?.getAttribute('name')||'',detail:[svc?.getAttribute('product'),svc?.getAttribute('version'),svc?.getAttribute('extrainfo')].filter(Boolean).join(' ')})});
     if(map.size)mode='Nmap XML';
    }
   }catch(_){}
  }
  if(!map.size){
   for(const m of raw.matchAll(/(\d{1,5})\/(open(?:\|filtered)?)\/(tcp|udp)\/\/([^\/\s]*)[^,\n]*/gi)){addEndpoint(map,{port:m[1],state:m[2],proto:m[3],service:m[4]});mode='Nmap grepable'}
  }
  if(!map.size){
   for(const line of raw.split(/\r?\n/)){
    const m=line.match(/^\s*(\d{1,5})\/(tcp|udp)\s+(open(?:\|filtered)?)\s*([^\s]*)?\s*(.*)$/i);
    if(m){addEndpoint(map,{port:m[1],proto:m[2],state:m[3],service:m[4],detail:m[5]});mode='Nmap normal'}
   }
  }
  if(!map.size){
   for(const m of raw.matchAll(/Discovered\s+open\s+port\s+(\d{1,5})\/(tcp|udp)\b/gi)){addEndpoint(map,{port:m[1],proto:m[2],state:'open'});mode='Masscan'}
  }
  if(!map.size){
   for(const m of raw.matchAll(/\bOpen\s+[^\s:]+:(\d{1,5})\b/gi)){addEndpoint(map,{port:m[1],proto:'tcp',state:'open'});mode='RustScan'}
  }
  if(!map.size){
   const compact=raw.replace(/[;\n]+/g,',').replace(/\s+/g,',').replace(/,+/g,',').replace(/^,|,$/g,'');
   if(compact&&compact.split(',').every(t=>/^\d{1,5}(?:\/(?:tcp|udp))?$/i.test(t))){
    compact.split(',').forEach(t=>{const m=t.match(/^(\d{1,5})(?:\/(tcp|udp))?$/i);addEndpoint(map,{port:m[1],proto:m[2]||'tcp',state:'open'})});mode='explicit list'
   }
  }
  const endpoints=[...map.values()].sort((a,b)=>a.port-b.port||a.proto.localeCompare(b.proto));
  return{endpoints,mode,recognized:endpoints.length>0}
 }
 function parsePorts(text){return[...new Set(parseServices(text).endpoints.map(e=>e.port))].sort((a,b)=>a-b)}
 function matchCatalog(x,e){return x.ports.includes(e.port)&&(!Array.isArray(x.protocols)||x.protocols.includes(e.proto))}
 function classify(input){
  const eps=(input||[]).map(x=>typeof x==='number'?{port:x,proto:'tcp',state:'open',service:''}:x);
  return CATALOG.map(x=>({...x,hit:eps.filter(e=>matchCatalog(x,e))})).filter(x=>x.hit.length).sort((a,b)=>a.priority-b.priority)
 }
 function targetEndpoints(target){return (Array.isArray(target?.ports)?target.ports:[]).filter(e=>e&&(e.state==='open'||e.state==='open|filtered')).map(e=>({port:Number(e.port),proto:String(e.proto||'tcp').toLowerCase(),state:String(e.state||'open').toLowerCase(),service:String(e.service||''),product:String(e.product||''),version:String(e.version||'')})).filter(e=>Number.isInteger(e.port)&&e.port>0&&e.port<=65535)}
 function targetText(target){return [target?.role,target?.stage,...(Array.isArray(target?.signals)?target.signals:[]),...targetEndpoints(target).flatMap(e=>[e.service,e.product,e.version])].filter(Boolean).join(' ').toLowerCase()}
 function inferPlatform(target){
  const eps=targetEndpoints(target),ports=new Set(eps.map(e=>e.port)),text=targetText(target);let windows=0,linux=0;
  if([135,139,445,3389,5985,5986].some(p=>ports.has(p)))windows+=3;
  if([88,389,636,3268,3269].some(p=>ports.has(p)))windows+=2;
  if(/\b(windows|winrm|smb|rdp|active directory|domain controller|kerberos|ldap|mssql)\b/.test(text))windows+=4;
  if([22,111,2049].some(p=>ports.has(p)))linux+=2;
  if(/\b(linux|unix|ubuntu|debian|centos|rhel|fedora|sudo|suid|systemd|nfs)\b/.test(text))linux+=4;
  if(windows>=linux+2)return'windows';if(linux>=windows+2)return'linux';return'unknown'
 }
 function targetStage(target){
  const s=String(target?.stage||'').toLowerCase();
  if(/proof|root|system|administrator|domain\s*admin|owned|complete/.test(s))return'privileged';
  if(/privesc|privilege|post|shell|foothold|user|local/.test(s))return'post-shell';
  return'enumeration'
 }
 function slug(v){return String(v||'item').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'item'}
 function contextActions(target){
  const t=target||{},eps=targetEndpoints(t),rows=classify(eps),stage=targetStage(t),platform=inferPlatform(t),ports=new Set(eps.map(e=>e.port)),text=targetText(t),out=[],seen=new Set();
  const add=(id,priority,title,why,extra={})=>{if(seen.has(id))return;seen.add(id);out.push({id,priority,title,why,...extra})};
  const adSignal=/\b(active directory|domain controller|\bdc\b|domain)\b/.test(text)||([88,389,445].filter(p=>ports.has(p)).length>=2);
  const hasWeb=rows.some(x=>x.name==='HTTP/S'),hasFileSurface=rows.some(x=>['RPC/SMB','FTP','NFS'].includes(x.name));
  if(stage==='privileged'){
   add('bank-proof',1,'Sabse pehle proof bank karo','Privileged interactive shell khula rakho, proof ko uske original path se target IP ke saath dikhao, screenshot lo, exact value submit karo, aur ek-ek character mila kar compare karo.',{kind:'evidence',query:'[EVIDENCE:PACKET]',view:'reportsView'});
   add('repro-path',2,'Compromise ko reproducible banao','Jab successful path taaza ho tab exact path, commands, source URL/files, changes aur screenshot filename record karo.',{kind:'closure',view:'reportsView'});
   add('cleanup-notes',3,'Changes aur rollback ki zimmedari record karo','Jo services/configs/accounts/files tumne badle hain, unhe note karo taaki report aur cleanup ki kahani poori rahe.',{kind:'closure',query:'report cleanup evidence'});
   add('next-target',4,'Closure complete hone ke baad hi rotate karo','Evidence aur notes poore ho jayein to pehle se mile host par curiosity me lage rehne ke bajaye agle sabse zyada value wale adhoore target par jao.',{kind:'rotation',view:'workspaceView'});
  }else if(stage==='post-shell'){
   add('bank-local',1,'Pehle local access bank karo','Agar local.txt available hai to privilege escalation se pehle use capture aur submit karo. Shell sirf progress hai; bank ki hui evidence points bachati hai.',{kind:'evidence',query:'[EVIDENCE:PACKET]',view:'reportsView'});
   add('shell-context',2,'Shell context dobara prove karo','Tool badalne se pehle current identity, groups/privileges, hostname, network interfaces/listeners aur exact shell constraints record karo.',{kind:'truth',query:platform==='windows'?'Windows post exploitation whoami privileges':'Linux post exploitation id sudo network'});
   add('privesc-'+platform,3,(platform==='windows'?'Windows':''+(platform==='linux'?'Linux':'platform-aware'))+' Privilege-escalation triage chalao','Saste, evidence dene wale checks se shuru karo aur har technique andha-dhund chalane ke bajaye findings ko sahi attack tree me le jao.',{kind:'privesc',query:platform==='windows'?'Windows privilege escalation SeImpersonate services tasks':'Linux privilege escalation sudo SUID capabilities systemd',view:'privescUnifiedView'});
   add('local-secrets',4,'Local secrets ko exposed services se correlate karo','Configs, history, service files, scheduled tasks, shares aur application credentials sabse zyada tab kaam ke hain jab unhe exposed service ya reachable host se joda jaye.',{kind:'credential',query:'post exploitation credentials config files pivot'});
   if(adSignal)add('ad-recollect',5,'Nayi identity ke saath AD dobara enumerate karo','Shell ya recovered identity LDAP/SMB/graph visibility badal sakti hai. Ye mat maano ki purane negative results ab bhi sahi hain — naye context ke saath domain access dobara check karo.',{kind:'ad',query:'Active Directory authenticated enumeration BloodHound credentials',view:'adHubView'});
  }else{
   if(!eps.length)add('scan-full',1,'Guess karne se pehle target discovery complete karo','Poora, structured port scan import ya run karo taaki faisle assumptions par nahi, dekhi hui services par based hon.',{kind:'discovery',query:'Nmap full TCP UDP enumeration',view:'intakeView'});
   if(adSignal){
    add('ad-context',2,'AD context prove karo: DNS, domain, DC aur time','Kerberos/LDAP/SMB failures aksar context failures hote hain. Credentials ya tools ko toota maan lene se pehle FQDN/domain/DC aur clock resolve karo.',{kind:'ad',query:'Active Directory DNS clock skew domain controller context',view:'adHubView'});
    add('ad-identity',3,'Sabse chhota proven identity path banao','Anonymous/guest/known credentials sirf wahan use karo jahan evidence support kare; authentication, authorization aur admin rights alag rakho.',{kind:'ad',query:'AD authentication SMB LDAP Kerberos identity scope',view:'adHubView'});
   }
   for(const x of rows.slice(0,4))add('service-'+slug(x.name),10+x.priority,''+x.name+' ko soch-samajh kar enumerate karo',x.first,{kind:'service',query:x.query,view:'serviceRouterView',service:x.name,ports:x.hit.map(endpointKey)});
   if(hasWeb&&hasFileSurface)add('cross-service',17,'Web findings ko file/share surfaces se correlate karo','Web ya shares me mile source, backups, configs, usernames aur credentials tabhi kaam ke bante hain jab unhe dusri dekhi hui services par soch-samajh kar replay kiya jaye.',{kind:'correlation',query:'source config backup credentials reuse services'});
   const unknown=eps.filter(e=>!CATALOG.some(x=>matchCatalog(x,e)));
   if(unknown.length)add('identify-unknown',70,'CVE hunting se pehle unclassified protocols pehchano','Unknown open ports observations hain, vulnerabilities nahi. Protocol/product ek baar manually fingerprint karo, phir use sahi methodology se map karo.',{kind:'discovery',query:unknown.map(e=>e.service||e.product||String(e.port)).filter(Boolean).join(' '),view:'serviceRouterView',ports:unknown.map(endpointKey)});
  }
  if(!out.length)add('workspace-state',90,'Ek decisive agla test likho','Sabse strong evidence, ek hypothesis, missing prerequisite aur ek sasta test record karo jo use confirm ya kill kar sake.',{kind:'decision',view:'workspaceView'});
  return out.sort((a,b)=>a.priority-b.priority||a.title.localeCompare(b.title)).slice(0,5).map((x,i)=>({...x,rank:i+1,platform,stage}))
 }
 root.OSCP_SERVICE_CORE=Object.freeze({
   CATALOG,endpointKey,endpointLabel,addEndpoint,parseServices,parsePorts,matchCatalog,classify,targetEndpoints,targetText,inferPlatform,targetStage,contextActions
 });
})(typeof window!=='undefined'?window:globalThis);