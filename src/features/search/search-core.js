/* V34.41: typo-tolerant, exam-language-aware search scoring.
   Roast fixes #63/#64/#65/#195 (aliases, short tokens, 2-edit tolerance,
   did-you-mean, matched snippet): pure scoring helpers only — no DOM, no
   timers, no listeners (run-tests asserts this file stays side-effect free). */
(function(root){
  'use strict';
  /* #63: aliases for the most common exam terms — ports, tool names and the
     top exam vocabulary. Old visible labels are kept as aliases too (#195),
     e.g. 'credential matrix' / 'instant search' still find their view. */
  const SEARCH_ALIASES=Object.freeze({
    subdomain:['vhost','virtual host','dns','hosts'],
    vhost:['subdomain','virtual host','hosts'],
    privesc:['privilege escalation','sudo','suid','seimpersonate'],
    'priv esc':['privilege escalation','sudo','suid','seimpersonate'],
    foothold:['initial access','shell','rce'],
    'reverse shell':['shell','callback','listener','penelope'],
    revshell:['reverse shell','shell','listener','penelope'],
    penelope:['shell handler','reverse shell','listener','oscp safe'],
    'shell handler':['penelope','reverse shell','listener','netcat'],
    listener:['reverse shell','penelope','netcat','callback'],
    'oscp safe':['penelope','exam safe','listener'],
    'password spray':['lockout','password policy','spray','credential reuse','kerbrute'],
    'password spraying':['password spray','spray','kerbrute','credential reuse','lockout'],
    spray:['lockout','password policy','password spray','credential reuse','kerbrute'],
    lateral:['lateral movement','winrm','smb','rdp'],
    pivot:['tunnel','port forward','ligolo','sshuttle','chisel'],
    tunnel:['pivot','port forward','ligolo','sshuttle','chisel'],
    bloodhound:['bloodhound ce','attack path','rusthound','sharphound','active directory'],
    kerberoast:['kerberoasting','spn','tgs'],
    kerb:['kerberos','kerberoast','kerberoasting','spn','tgs'],
    kerberos:['kerberoast','kerberoasting','spn','tgs','asrep','kdc'],
    asrep:['as-rep','asreproast','preauth'],
    'as-rep':['asrep','asreproast','preauth'],
    secretsdump:['ntds','sam','lsa','impacket'],
    'web enum':['web enumeration','feroxbuster','gobuster','ffuf'],
    upload:['file upload','transfer','certutil','powershell'],
    transfer:['file transfer','upload','download','certutil'],
    hosts:['/etc/hosts','vhost','subdomain','dns'],
    nmap:['port scan','enumeration','ports','nmap scan'],
    smb:['445','smbclient','crackmapexec','nxc','shares'],
    '445':['smb','smbclient','shares','nxc'],
    ssh:['22','ssh','scp','sftp'],
    '22':['ssh','scp'],
    sudo:['privesc','privilege escalation','suid','seimpersonate','gtfobins','sudo -l'],
    suid:['privesc','privilege escalation','suid binary','gtfobins'],
    '5985':['winrm','evil-winrm','5985'],
    '5986':['winrm','evil-winrm','5985','powershell remoting'],
    ad:['active directory','domain','ldap','kerberos'],
    dc:['domain controller','active directory','ldap','kerberos'],
    /* #489: web vulnerability classes — abbreviation ↔ full name. */
    lfi:['local file inclusion','file inclusion','path traversal'],
    'local file inclusion':['lfi','file inclusion'],
    sqli:['sql injection','sql','injection'],
    'sql injection':['sqli','sql'],
    rfi:['remote file inclusion','file inclusion'],
    xss:['cross-site scripting','cross site scripting','reflected','stored'],
    ssrf:['server-side request forgery','server side request forgery'],
    ssti:['server-side template injection','template injection'],
    xxe:['xml external entity','xml','external entity'],
    /* #490: Linux privesc vectors → desk step vocabulary. */
    docker:['container','container escape','docker escape','privileged container'],
    cron:['scheduled task','scheduled execution','crontab','systemd'],
    systemd:['scheduled execution','cron','service','timer'],
    nfs:['no_root_squash','mount','network file system'],
    kernel:['cve','exploit','kernel exploit','privilege escalation'],
    /* #491: AD tooling. */
    mimikatz:['lsass','sekurlsa','dpapi','credential dumping'],
    dcsync:['secretsdump','ntds','domain controller','credential dumping'],
    psexec:['impacket','remote execution','lateral movement'],
    wmiexec:['impacket','remote execution','wmi'],
    responder:['llmnr','nbns','poisoning','ntlm'],
    llmnr:['responder','nbns','poisoning'],
    getnpusers:['asrep','as-rep','kerberos','preauth'],
    ticketer:['golden ticket','silver ticket','kerberos','ticket'],
    rubeus:['kerberos','ticket','tgs','golden ticket','silver ticket'],
    getst:['kerberos','ticket','tgs'],
    rbcd:['resource-based constrained delegation','delegation','active directory'],
    'golden ticket':['krbtgt','kerberos','ticketer'],
    'silver ticket':['kerberos','ticketer','service ticket'],
    /* #492: common ports/services (top-30 exam ports). */
    '21':['ftp','file transfer'],
    ftp:['21','file transfer'],
    '6379':['redis'],
    redis:['6379','database'],
    '27017':['mongo','mongodb'],
    mongo:['27017','mongodb'],
    mongodb:['27017','mongo'],
    '2049':['nfs','mount'],
    '1521':['oracle','tns'],
    '5900':['vnc','remote desktop'],
    vnc:['5900','remote desktop'],
    '23':['telnet'],
    telnet:['23'],
    '873':['rsync','4.19 other notable services'],
    '6443':['kubernetes','4.19 other notable services'],
    kubernetes:['6443','4.19 other notable services'],
    vault:['evidence list','evidence'],
    packet:['resume summary','park summary'],
    signals:['observations','findings'],
    rsync:['873','file transfer'],
    '3128':['proxy','squid'],
    '9200':['elasticsearch'],
    '1099':['rmi','java'],
    rmi:['1099','java'],
    '11211':['memcached'],
    '69':['tftp'],
    tftp:['69','file transfer'],
    '500':['ike','ipsec','vpn'],
    ike:['500','ipsec'],
    '1194':['openvpn','vpn'],
    '636':['ldaps','ldap','active directory'],
    '3268':['ldap','active directory','global catalog'],
    '3269':['ldaps','ldap','active directory'],
    '110':['pop3','mail'],
    '993':['imaps','mail'],
    '995':['pop3s','mail'],
    '25':['smtp','mail'],
    smtp:['25','mail'],
    '111':['rpc','rpcbind','portmapper'],
    /* #493: enumeration/exploitation tools → purpose. */
    gobuster:['directory enumeration','fuzzing','web enumeration'],
    feroxbuster:['directory enumeration','fuzzing','web enumeration'],
    ffuf:['fuzzing','directory enumeration','web enumeration'],
    hydra:['brute force','login','password'],
    john:['hashcat','password cracking','hash'],
    hashcat:['john','password cracking','hash'],
    burp:['web','proxy','interception'],
    zap:['web','proxy','vulnerability scanner'],
    nuclei:['vulnerability scanner','templates','web'],
    msfvenom:['payload','shell','meterpreter'],
    meterpreter:['msfvenom','shell','payload'],
    /* #494: credential/secret material. */
    dpapi:['lsass','credential','masterkey','vault'],
    lsass:['mimikatz','sekurlsa','dpapi','credential dumping'],
    keepass:['credential','password manager','dpapi'],
    unattended:['credential','autounattend','sysprep','xml'],
    gpp:['cpassword','group policy','credential'],
    cpassword:['gpp','group policy','credential'],
    ntlm:['pass-the-hash','hash','authentication','responder'],
    pth:['pass-the-hash','ntlm','hash'],
    'pass-the-hash':['pth','ntlm','hash'],
    winrm:['5985','evil-winrm','5986','powershell remoting'],
    '3389':['rdp','remote desktop','3389'],
    rdp:['3389','remote desktop','xfreerdp'],
    '88':['kerberos','kdc','active directory'],
    '389':['ldap','active directory','389'],
    ldap:['389','active directory','ldapsearch'],
    '1433':['mssql','sql server'],
    mssql:['1433','sql server'],
    '3306':['mysql','mariadb'],
    mysql:['3306','mariadb'],
    '5432':['postgres','postgresql'],
    '53':['dns','53'],
    dns:['53','dns','zone transfer'],
    '161':['snmp','161'],
    snmp:['161','snmpwalk','community'],
    '80':['http','web','80'],
    '443':['https','http','web','443'],
    http:['80','443','web','http'],
    linpeas:['linux privesc','privilege escalation','linpeas.sh','enumeration'],
    winpeas:['windows privesc','privilege escalation','winpeas.exe'],
    nxc:['crackmapexec','smb','netexec','445'],
    crackmapexec:['nxc','netexec','smb','445'],
    adcs:['active directory certificate services','certipy','esc1','certificate'],
    certipy:['adcs','certificate','esc1'],
    'credential matrix':['credential ledger','credentials','credential debt'],
    'credential ledger':['credential matrix','credentials','credential debt'],
    'instant search':['search','search results'],
    'bank proof':['proof','bank','evidence','local.txt','proof.txt'],
    'exam clock':['clock','countdown','deadline'],
    'session backup':['session snapshot','backup','recovery','export'],
    'evidence vault':['evidence','vault','screenshots'],
    'scope guard':['scope','rule guard','guard'],
    /* R2-443: common privesc/tool shorthands + ports candidates actually type. */
    potato:['seimpersonate','godpotato','sigmapotato','juicypotato','roguepotato','printspoofer','sweetpotato'],
    juicypotato:['seimpersonate','potato'],roguepotato:['seimpersonate','potato'],
    godpotato:['seimpersonate','potato','sigmapotato'],sweetpotato:['seimpersonate','potato'],
    sigmapotato:['seimpersonate','potato','godpotato'],'sigma potato':['sigmapotato','seimpersonate','potato'],
    nemesiis:['iis','asp.net','cve-2026-142748','pre-auth rce'],'cve-2026-142748':['nemesiis','iis','asp.net'],'iis rce':['nemesiis','iis','asp.net'],'asp.net rce':['nemesiis','iis','asp.net'],
    printspoofer:['seimpersonate','potato'],unquoted:['unquoted service path','service','privilege escalation'],
    alwaysinstallelevated:['always install elevated','msi','privilege escalation'],
    gpo:['group policy','gpp','cpassword','gpo abuse','pygpoabuse','sharpgpoabuse'],
    'gpo abuse':['pygpoabuse','sharpgpoabuse','group policy','scheduled task'],
    pygpoabuse:['gpo abuse','group policy','scheduled task','sharpgpoabuse'],
    sharpgpoabuse:['gpo abuse','group policy','scheduled task','pygpoabuse'],
    'group policy':['gpo','gpo abuse','pygpoabuse','sharpgpoabuse','gpp'],
    laps:['local administrator password solution','credential'],
    pspy:['process monitoring','cron','scheduled task'],ntdsutil:['ntds','secretsdump','dcsync'],
    /* 20 Dec 2026 audit: 18 terms with content but no alias. */
    ntlmrelay:['ntlm relay','responder','relay','ntlm'],smbexec:['impacket','remote execution','smb','service'],
    overpass:['overpass-the-hash','pass-the-key','kerberos','ntlm'],
    'constrained delegation':['delegation','s4u','kerberos','active directory'],
    unconstrained:['unconstrained delegation','delegation','kerberos','tgt'],
    zerologon:['cve-2020-1472','netlogon','domain controller'],
    petitpotam:['ntlm relay','coercion','efs','active directory'],
    printnightmare:['print spooler','spoolss','cve-2021-34527'],
    'dll hijack':['dll hijacking','dll','hijacking','privilege escalation'],
    capabilities:['cap','getcap','setcap','privilege escalation'],
    lxd:['lxc','container','privilege escalation'],snap:['snapd','privilege escalation','package'],
    polkit:['pkexec','pwnkit','privilege escalation'],pwnkit:['pkexec','polkit','cve-2021-4034'],
    'dirty pipe':['dirtypipe','kernel','cve-2022-0847'],'copy fail':['copyfail','kernel','cve-2026-31431'],
    'pass the hash':['pass-the-hash','pth','ntlm','mimikatz','evil-winrm'],
    'pass the ticket':['rubeus','kerberos','ticket','ptt'],ptt:['pass the ticket','rubeus','kerberos'],
    'hive nightmare':['sam','lsa','registry hive','credential dumping'],
    'shadow credentials':['shadow creds','rbcd','certificate'], 'shadow creds':['shadow credentials','rbcd'],
    esc1:['adcs','certificate','certipy'],dacl:['acl','access control','bloodhound'],
    sddl:['acl','dacl','access control'],tty:['shell upgrade','pty','reverse shell'],
    'shell upgrade':['tty','pty','reverse shell'],pwn:['exploit','privilege escalation'],
    /* 19 Dec 2026 reference phase: short forms candidates actually type. */
    pe:['privilege escalation','privesc','sudo','suid','seimpersonate'],
    rce:['remote code execution','command execution','shell','foothold'],
    enum:['enumeration','nmap','service scan'],
    creds:['credentials','password','hash','credential reuse'],
    winpe:['windows privesc','winpeas','privilege escalation'],
    linpe:['linux privesc','linpeas','privilege escalation'],
    gtfo:['gtfobins','sudo','suid'],
    adcsesc:['adcs','esc1','certipy','certificate'],
    kerb5:['kerberos','kdc','ticket'],
    spray2:['password spray','kerbrute'],
    /* 23 Dec 2026 search audit (185 queries): names that returned junk. */
    ouned:['gpo abuse','gplink','ou','group policy'],powermad:['machine account','addcomputer','rbcd','active directory'],
    dsinternals:['gmsa','laps','managed password','active directory'],certify:['certipy','adcs','certificate','esc1'],
    runascs:['runas','seimpersonate','token','windows privesc'],sqlmap:['sql injection','manual','banned','sqli'],
    dacledit:['dacl','acl abuse','bloodyad'],owneredit:['owner','acl abuse','bloodyad'],
    sharphound:['bloodhound','collector','rusthound'],getuserspns:['kerberoast','spn','impacket'],
    '8000':['http','web'], '8080':['http','web','proxy'], '8443':['https','web'],
    '9000':['http','web'], '7000':['http','web'], '8888':['http','web'],
    /* 24 Dec 2026 next-layer audit: canonical-entry aliases. The pin table
       in core-app searchBoost decides the top hit; these aliases keep the
       technique sections in the result list at all. */
    genericwrite:['acl','dacl','genericall','bloodhound edge'],
    genericall:['acl','dacl','genericwrite','bloodhound edge'],
    'port forwarding':['pivot','tunnel','chisel','ssh forwarding','ligolo'],
    'port forward':['pivot','tunnel','chisel','ssh forwarding'],
    lockout:['password policy','pass-pol','spray','kerbrute'],
    'dir busting':['directory enumeration','gobuster','feroxbuster','ffuf','web enumeration'],
    'directory busting':['directory enumeration','gobuster','feroxbuster','ffuf'],
    'clock skew':['kerberos','krb_ap_err_skew','faketime','ntp','time'],
    'tomcat manager':['tomcat','application server','manager','war'],
    graphql:['api','web enumeration','introspection'],
    log4j:['log4shell','java','deserialization','cve triage'],
    log4shell:['log4j','java','cve triage'],
    nopac:['samaccountname','machine account','kerberos','cve triage'],
    'service account':['spn','kerberoast','gmsa','managed service'],
    'add user to group':['addmember','group membership','acl','net group'],
    spooler:['print spooler','coercion','petitpotam','spoolsample'],
    printspooler:['print spooler','coercion','petitpotam','spoolsample'],
    spoolsample:['coercion','print spooler','petitpotam','ntlm relay'],
    ntlmrelayx:['ntlm relay','relay','impacket','coercion'],
    spring4shell:['spring','java','cve triage','application server'],
    proxylogon:['exchange','cve triage','application server'],
    hivenightmare:['sam','registry hive','credential dumping','serioussam'],
    serioussam:['sam','registry hive','credential dumping','hivenightmare'],
    pickle:['deserialization','python','serialization'],
    svn:['subversion','source control','repository','web enumeration'],
    /* 24 Dec 2026 batch 2: AD names with no literal content — alias to
       the technique that does exist (coercion row, machine-account
       methodology, OU gPLink section in the ACL iframe, Mimikatz). */
    printerbug:['spoolsample','coercion','print spooler','petitpotam'],
    pre2k:['machine account','addcomputer','rbcd'],
    shadowcoerce:['coercion','petitpotam','ntlm relay'],
    writegplink:['gplink','gpo abuse','organizational unit'],
    'skeleton key':['mimikatz','lsass','sekurlsa'],
    skeletonkey:['mimikatz','lsass','sekurlsa'],
    dnsadmins:['dnscmd','serverlevelplugindll','dns plugin dll','system on dc','acl'],
    dnscmd:['dnsadmins','serverlevelplugindll','dns'],
    serverlevelplugindll:['dnsadmins','dnscmd','dns plugin dll'],
    /* 2 Jan 2027 owner add: description-field passwords + WebDAV. */
    'get-desc-users':['user description','description password','ldap description','netexec ldap'],
    'user description':['get-desc-users','description password','ldap'],
    'description password':['get-desc-users','user description','ldap description'],
    'ldap description':['get-desc-users','description password','389'],
    'description me password':['get-desc-users','description password'],
    maq:['machineaccountquota','machine account quota','add computer','rbcd'],
    cadaver:['webdav','davtest','put file webdav','webdav upload'],
    webdav:['cadaver','davtest','put','move','file upload'],
    /* 25 Dec 2026 fresh backlog: policy-before-spray + rule surfacing.
       Spray/brute phrases expand to the lockout/policy gate first; the
       pin table in core-app decides the top hit. Nuclei has no card by
       design (mass-scanner rule) — it expands to the exam-rules text. */
    'brute force':['lockout','password policy','online guessing','hydra'],
    'brute-force':['lockout','password policy','online guessing','hydra'],
    bruteforce:['lockout','password policy','online guessing','hydra'],
    nuclei:['mass vulnerability scanner','exam rules','scanner automation'],
    oauth:['authentication bypass','auth bypass','token'],
    'xpath injection':['authentication bypass','injection','xml'],
    webshell:['file upload','web shell','reverse shell'],
    'web shell':['file upload','webshell','reverse shell'],
    'default credentials':['default credential','anonymous','quick win'],
    'backup file':['backup files','exposed files','source'],
    esc8:['adcs','certificate','relay','enrollment'],
    gmsa:['managed service account','laps','credential'],
    zerologon:['cve-2020-1472','netlogon','domain controller']
  });
  /* #62/#66: one place for the search UI contract. */
  const SEARCH_RESULT_LIMIT=20;
  const SEARCH_INDEX_TIMEOUT_MS=5000;
  function normSearch(value){
    return String(value||'').toLowerCase().replace(/[^a-z0-9:_\-\[\]\.\/ ]+/g,' ').replace(/\s+/g,' ').trim();
  }
  function withinOneEdit(a,b){
    a=String(a||'');b=String(b||'');
    if(a===b)return true;
    if(Math.abs(a.length-b.length)>1)return false;
    let i=0,j=0,edits=0;
    while(i<a.length&&j<b.length){
      if(a[i]===b[j]){i++;j++;continue}
      if(++edits>1)return false;
      if(a.length>b.length)i++;
      else if(b.length>a.length)j++;
      else{i++;j++}
    }
    if(i<a.length||j<b.length)edits++;
    return edits<=1;
  }
  /* #64: 2-edit tolerance for longer tokens (bounded Levenshtein, early exit). */
  function withinTwoEdits(a,b){
    a=String(a||'');b=String(b||'');
    if(a===b)return true;
    if(Math.abs(a.length-b.length)>2)return false;
    if(Math.min(a.length,b.length)<4)return withinOneEdit(a,b);
    let prev=[],cur=[];
    for(let j=0;j<=b.length;j++)prev[j]=j;
    for(let i=1;i<=a.length;i++){
      cur[0]=i;let rowMin=cur[0];
      for(let j=1;j<=b.length;j++){
        const cost=a[i-1]===b[j-1]?0:1;
        cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);
        if(cur[j]<rowMin)rowMin=cur[j];
      }
      if(rowMin>2)return false;
      const tmp=prev;prev=cur;cur=tmp;
    }
    return prev[b.length]<=2;
  }
  function nearToken(queryToken,word){
    queryToken=String(queryToken||'');word=String(word||'');
    if(!queryToken||!word)return false;
    /* #64: short tokens (smb, ad, dc, rce, lfi, sqli, kerb) — exact or prefix
       match only, never fuzzy: a 1-edit match on a 3-letter token is noise. */
    if(queryToken.length<4||word.length<4){
      return word===queryToken||word.indexOf(queryToken)===0||queryToken.indexOf(word)===0;
    }
    if(withinTwoEdits(queryToken,word))return true;
    const prefix=word.slice(0,Math.min(word.length,queryToken.length+1));
    return prefix.length>=4&&withinTwoEdits(queryToken,prefix);
  }
  /* #485/#486/#487/#544: alias matching is word-boundary based, never raw
     substring inclusion — 'wordpress' must not expand to RDP (key 'rdp'
     sits inside it), '143' must not expand to MSSQL (key '1433'), '8009'
     must not expand to HTTP (key '80'), and 'ad'/'dc' must not expand to
     ADCS (key 'adcs'). Numeric keys match exactly only. Queries under 3
     characters expand only on an exact key match (ports '22'/'80'/'88'
     still work); a single keystroke must not re-rank the index toward
     dozens of unrelated terms. #488: the match is two-way — a query that
     equals (or word-matches) an alias *value* pulls in that entry's key
     and siblings, so 'spn', 'gtfobins', 'rubeus' and friends expand too. */
  const _wordMatchCache=new Map();
  function wordMatch(needle,haystack){
    if(!needle||!haystack)return false;
    if(needle===haystack)return true;
    const escRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    /* 25 Dec 2026: a dot before digits is a section number, not a port —
       query '23' must not match the title '9.23 pkexec'. A trailing
       sentence dot still matches ('port 23.'). */
    let re=_wordMatchCache.get(needle);
    if(!re){re=new RegExp('(?<![a-z0-9.])'+escRe(needle)+'(?![a-z0-9]|\\.\\d)');if(_wordMatchCache.size>500)_wordMatchCache.clear();_wordMatchCache.set(needle,re)}
    return re.test(haystack);
  }
  let _aliasCacheQ='',_aliasCacheList=[];
  function aliasesFor(q){
    q=normSearch(q);if(!q)return [];
    if(q===_aliasCacheQ)return _aliasCacheList;
    const out=[];
    const isNumeric=/^\d+$/.test(q);
    for(const [key,values] of Object.entries(SEARCH_ALIASES)){
      let hit=false;
      if(q===key)hit=true;
      /* Short queries (<3 chars): exact key only — no expansion. */
      else if(q.length>=3&&!isNumeric&&(wordMatch(key,q)||wordMatch(q,key)))hit=true;
      if(hit)out.push(...values);
      /* #488: reverse lookup — the query is one of this entry's values. */
      for(const v of values){
        const nv=normSearch(v);
        if(nv===q)out.push(key,v);
        else if(q.length>=3&&!isNumeric&&wordMatch(q,nv))out.push(key,v);
      }
    }
    _aliasCacheQ=q;_aliasCacheList=[...new Set(out.map(normSearch).filter(x=>x&&x!==q))];
    return _aliasCacheList;
  }
  /* 25 Dec 2026: real (bounded) edit distance so typo ranking is
     distance-aware — 'winpes' is 1 edit from winpeas, 2 from linpeas,
     and must rank winpeas first (flat +12 tied them). */
  function editDistance(a,b){
    a=String(a||'');b=String(b||'');
    if(a===b)return 0;
    if(Math.abs(a.length-b.length)>3)return 4;
    let prev=[],cur=[];
    for(let j=0;j<=b.length;j++)prev[j]=j;
    for(let i=1;i<=a.length;i++){
      cur[0]=i;
      for(let j=1;j<=b.length;j++){
        const cost=a[i-1]===b[j-1]?0:1;
        cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);
      }
      const tmp=prev;prev=cur;cur=tmp;
    }
    return prev[b.length];
  }
  function commonPrefix(a,b){let n=0;while(n<a.length&&n<b.length&&a[n]===b[n])n++;return n}
  function fuzzyTokenScore(t,strongWords){
    let best=0;
    for(const w of strongWords){
      if(w.length<4)continue;
      let d=editDistance(t,w);
      /* Typo of a long word's stem: 'kerberost' vs 'kerberoasting'
         compares against the word prefix, not the whole word. */
      if(d>2&&w.length>t.length)d=Math.min(d,editDistance(t,w.slice(0,t.length+1)));
      const pre=commonPrefix(t,w);
      let v=0;
      if(d===0)v=16;
      else if(d===1)v=13;
      else if(d===2)v=t.length>=6?8:5;
      else if(pre>=4&&Math.abs(t.length-w.length)<=2)v=6;
      if(v&&pre>=4)v+=2;
      if(v>best)best=v;
    }
    return best;
  }
  function scoreTerm(title,tags,body,term,weight){
    let score=0;
    const hit=(hay,t)=>(t.length<4||/^\d+$/.test(t))?wordMatch(t,hay):hay.includes(t);
    if(title===term)score+=100*weight;
    if(hit(tags,term))score+=80*weight;
    if(hit(title,term))score+=55*weight;
    if(hit(body,term))score+=20*weight;
    const toks=term.split(/\s+/).filter(Boolean);
    const titleWords=[...new Set(title.split(/\s+/).filter(Boolean))];
    const tagWords=[...new Set(tags.split(/\s+/).filter(Boolean))];
    for(const t of toks){
      let direct=false;
      /* Short tokens score on exact/prefix only (#64): '445' must not match
         '4450' by fuzzy luck, but must match the literal port token. R2-445:
         short tokens also need a word boundary ('ad' must not match 'shadow'). */
      if(hit(tags,t)){score+=25*weight;direct=true}
      if(hit(title,t)){score+=18*weight;direct=true}
      if(hit(body,t)){score+=5*weight;direct=true}
      /* Typo of a title word beats typo of a tag alias: 'bloodhond'
         -> BloodHound (title), not RustHound-CE (tag 'bloodhound'). */
      if(!direct&&t.length>=4)score+=Math.max(fuzzyTokenScore(t,titleWords),fuzzyTokenScore(t,tagWords)*0.7)*weight;
    }
    return score;
  }
  function fuzzyScore(item,q){
    q=normSearch(q);if(!q)return 0;
    const _t=q.split(/\s+/).filter(Boolean);if(_t.length>8)q=_t.slice(0,8).join(' ');
    const title=normSearch(item?.title),tags=normSearch((item?.tags||[]).join(' ')),body=normSearch(item?.text);
    let score=scoreTerm(title,tags,body,q,1);
    for(const alias of aliasesFor(q))score+=scoreTerm(title,tags,body,alias,0.34);
    return Math.round(score*100)/100;
  }
  /* #62: matched snippet — text centred on the first match, not the first
     520 characters of the body. Returns '' when there is no match. */
  function snippetFor(text,term,radius){
    const raw=String(text||'').replace(/\s+/g,' ').trim();
    if(!raw)return '';
    const r=Math.max(20,Number(radius)||80);
    const needle=normSearch(term);
    if(!needle)return raw.slice(0,r*2);
    const hay=normSearch(raw);
    let at=-1;
    for(const t of needle.split(/\s+/).filter(Boolean)){
      const i=hay.indexOf(t);
      if(i>=0&&(at<0||i<at))at=i;
    }
    if(at<0)return raw.slice(0,r*2)+(raw.length>r*2?' …':'');
    const start=Math.max(0,at-r),end=Math.min(raw.length,at+needle.length+r);
    return (start>0?'… ':'')+raw.slice(start,end)+(end<raw.length?' …':'');
  }
  /* #64/#65: did-you-mean for zero-result queries. `candidates` is a list of
     known words (titles + tags + alias keys); the caller supplies it so this
     pure module never touches the DOM or the reference index. Returns up to
     `limit` suggestions, closest first, never the query itself. */
  function didYouMean(query,candidates,limit){
    const q=normSearch(query);
    if(!q||!Array.isArray(candidates))return [];
    const words=[...new Set(candidates.map(normSearch).filter(Boolean).flatMap(w=>w.split(/\s+/)))];
    const scored=[];
    for(const w of words){
      if(!w||w===q)continue;
      /* Short query: prefix first, then 1-edit matches ('smv' -> 'smb'). */
      if(q.length<4){if(w.indexOf(q)===0)scored.push([w,0]);else if(withinOneEdit(q,w))scored.push([w,1]);continue}
      const d=editDistance(q,w);
      if(d<=2)scored.push([w,d]);
      else if(w.indexOf(q)===0||q.indexOf(w)===0)scored.push([w,3]);
    }
    scored.sort((a,b)=>a[1]-b[1]||a[0].length-b[0].length||(a[0]<b[0]?-1:1));
    return [...new Set(scored.map(x=>x[0]))].slice(0,Math.max(1,Number(limit)||3));
  }
  /* 25 Dec 2026 relevance floor: a result must carry real evidence —
     the phrase, every query token, an alias phrase in title/tags, or a
     close typo of a title/tag word. Body-substring-only and distant
     fuzzy matches ('nexus' -> Workspace via 'next') are junk tops:
     below the floor the UI shows did-you-mean instead, and Enter must
     not open junk. Pins (searchBoost +500) bypass this in core-app. */
  function isRelevant(item,q){
    q=normSearch(q);if(!q)return false;
    const title=normSearch(item?.title),tags=normSearch((item?.tags||[]).join(' ')),body=normSearch(item?.text);
    const strong=title+' '+tags,all=strong+' '+body;
    if(wordMatch(q,strong))return true;
    const toks=q.split(/\s+/).filter(t=>t.length>=2);
    const tokIn=(t,hay)=>wordMatch(t,hay)||(t.length>=4&&hay.includes(' '+t))||(t.length>=7&&hay.includes(t)); /* ' '+t = word-prefix without splitting the body; long-token substring: AD iframe text concatenates words ('ask.ReadGMSAPasswordYou') */
    if(toks.length&&toks.every(t=>tokIn(t,all)))return true;
    for(const alias of aliasesFor(q)){
      if(wordMatch(alias,strong))return true;
      const at=alias.split(/\s+/).filter(t=>t.length>=2);
      if(at.length&&at.every(t=>tokIn(t,strong)))return true;
    }
    if(toks.length===1&&toks[0].length>=4){
      const t=toks[0];
      for(const w of strong.split(/\s+/)){
        if(w.length<4)continue;
        const d=editDistance(t,w);
        if(d<=1)return true;
        if(d===2&&t.length>=6&&commonPrefix(t,w)>=3)return true;
      }
    }
    return false;
  }
  root.OSCP_SEARCH_CORE=Object.freeze({norm:normSearch,withinOneEdit,withinTwoEdits,nearToken,aliasesFor,fuzzyScore,snippetFor,didYouMean,editDistance,isRelevant,wordMatch,SEARCH_ALIASES,SEARCH_RESULT_LIMIT,SEARCH_INDEX_TIMEOUT_MS});
})(typeof window!=='undefined'?window:globalThis);
