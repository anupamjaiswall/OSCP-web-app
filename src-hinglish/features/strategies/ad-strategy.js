/* ===== AD winning steps — step data + stored progress =====
   Standalone desk VIEW gone (29 Nov 2026 size cut) — see the AD hub header.
   The AD tools (fast path, edge planner,
   credential/Rubeus routers, failure decoder, toolbox) still live in
   the adStrategyView section of the template. This file keeps only
   the step data, the storage, the backup/restore hooks and the handle
   the hub calls. No DOM, no switchView wrapper. */
(function(){
 'use strict';
 if(window.__OSCP_AD_WIN_STEPS__)return;
 window.__OSCP_AD_WIN_STEPS__=true;
 const STEPS=[
  {id:'context',title:'1. DC / DNS / time / scope ka baseline',why:'Jab tak controller, route, FQDN aur time context sahi na ho, Kerberos aur LDAP errors ka koi matlab nahi. Agar credentials nahi hain to sirf wahi anonymous enumerate karo jahan allowed ho.',cmd:[
   'export DOMAIN="domain.local"',
   'export DC="dc01.domain.local"',
   'export DC_IP="10.10.10.10"',
   'getent hosts "$DC"',
   'dig @"$DC_IP" _ldap._tcp.dc._msdcs."$DOMAIN" SRV +short',
   'date -u',
   'nmap -Pn -n -p 53,88,135,139,389,445,464,636,3268,3389,5985,5986 "$DC_IP" -oA ad-dc-baseline'
  ].join('\n'),anchor:'ref-9-0a-issued-domain-credential-first-ten-minutes'},
  {id:'initial',title:'2. Starting identity ya anonymous access prove karo',why:'Issued username/password, validated hash/ticket, anonymous SMB/LDAP ya domain-joined shell — ye alag-alag starting points hain. Authorization assume mat karo aur passwords spray mat karo.',cmd:[
   'export AUTH_USER="issued.user"',
   'export AUTH_PASS="replace-with-issued-secret"',
   'nxc smb "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"',
   'nxc ldap "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"',
   '# Credentials nahi hain? Sirf allowed anonymous exposure test karo:',
   'smbclient -L "//$DC_IP/" -N'
  ].join('\n'),anchor:'ref-9-0a-issued-domain-credential-first-ten-minutes'},
  {id:'visibility',title:'3. Shares, users, groups aur reachable member hosts',why:'Technique chunne se pehle permissions aur asal host access padho; authenticated [+] ka matlab administrative execution nahi hai.',cmd:[
   'nxc smb "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" --shares',
   'nxc ldap "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" --users',
   'nxc ldap "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" --groups',
   '[ -n "$MEMBER_IP" ] && nxc smb "$MEMBER_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" --shares  # member host pata chalne ke baad hi'
  ].join('\n'),anchor:'ref-9-1-ad-attack-flow-overview'},
  {id:'kerberos',title:'4. Targeted Kerberos opportunities dekho',why:'Tickets sirf discovered user/SPN candidates ke liye request karo. AS-REP material ke liye pre-authentication disabled hona chahiye; PREAUTH_REQUIRED roastable hash nahi hai.',cmd:[
   'impacket-GetUserSPNs "$DOMAIN/$AUTH_USER" -dc-ip "$DC_IP" -request -outputfile kerberoast.txt',
   '# Asal usernames confirm karne ke baad (loot/valid-users.txt):',
   'impacket-GetNPUsers "$DOMAIN/" -dc-ip "$DC_IP" -no-pass -usersfile loot/valid-users.txt -request -outputfile asrep.txt',
   '# Material save karo; offline cracking sirf tab jab asal suitable hash ho.'
  ].join('\n'),anchor:'ref-9-4-kerberos-attacks'},
  {id:'graph',title:'5. BloodHound: collect karo → controlled edges dekho',why:'Graph apni current real identity se collect karo; apne controlled principal se shuru karo, phir har promising outgoing edge ko manually validate karo.',cmd:[
   'bloodhound-ce-python -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" -dc "$DC" -ns "$DC_IP" -c All --zip',
   '# DNS/DC discovery bharosemand nahi hai? -dc "$DC" ke badle -dc "$DC_IP" use karo.',
   '# ZIP ko apne local BloodHound CE instance me import karo.',
   '# Current principal → group/computer/object control dekho, generic shortest paths nahi.'
  ].join('\n'),anchor:'ref-9-6-ad-attack-path-methodology-build-the-graph-don-t-just-run-tools'},
  {id:'certs',title:'6. AD CS sirf tab jab CA/template ho',why:'ESC label ek hypothesis hai. CA ki maujoodgi, enabled template, effective enrollment permissions, target identity aur authentication prerequisites check karo.',cmd:[
   'certipy find -u "$AUTH_USER@$DOMAIN" -p "$AUTH_PASS" -dc-ip "$DC_IP" -enabled -vulnerable -stdout | tee loot/ad/certipy-find.txt',
   '# CA nahi, actionable enrollment/control nahi, ya prerequisite missing hai? Is branch ko park karo.',
   '# Agar installed syntax alag ho to local certipy --help dobara check karo.'
  ].join('\n'),anchor:'ref-9-7-ad-cs-esc1-esc17-decision-tree'},
  {id:'control',title:'7. Asal ACL/group/object control prove karo',why:'Edge turant shell nahi deta. Source principal, target object, exact right, effective context aur reversible plan pehchano.',cmd:[
   '# Pehle ek asal graph edge record karo: SOURCE_PRINCIPAL → EDGE_TARGET aur right.',
   'bloodyAD -H "$DC" -i "$DC_IP" -d "$DOMAIN" -u "$AUTH_USER" -p "$AUTH_PASS" get object "$EDGE_TARGET" --attr sAMAccountName,userAccountControl,servicePrincipalName',
   '# DACL/owner read operations, jahan wo edge unhe justify kare:',
   'impacket-dacledit -action read -principal "$SOURCE_PRINCIPAL" -target "$EDGE_TARGET" -dc-ip "$DC_IP" "$DOMAIN/$AUTH_USER"',
   '# Write se pehle current group members/owner/DACL save karo.'
  ].join('\n'),anchor:'ref-9-10-acl-dacl-abuse'},
  {id:'material',title:'8. Credential material → ek justified protocol',why:'Password, NTLM hash, ccache, certificate aur SSH key ek-doosre ki jagah nahi chalte. Authentication ko admin rights aur interactive access se alag prove karo.',cmd:[
   'nxc smb "$TARGET_HOST" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"',
   '[ -n "$NT_HASH" ] && nxc smb "$TARGET_HOST" -u "$AUTH_USER" -H "$NT_HASH" -d "$DOMAIN"  # sirf jab hash haath me ho',
   '[ -n "$KRB5CCNAME" ] && nxc smb "$TARGET_HOST" -u "$AUTH_USER" -k -d "$DOMAIN"  # sirf jab ticket haath me ho (pehle klist check karo)',
   '# WinRM/RDP/SMB exec sirf tab check karo jab service AUR logon rights dono prove ho chuke hon.'
  ].join('\n'),anchor:'ref-9-6c-v19-credential-material-router'},
  {id:'edge',title:'9. EK validated edge execute karo; result aur rollback prove karo',why:'Pre-state save karke minimum change karo. Graph label ya tool success hi resulting privilege nahi hai: object dobara padho, session refresh karo aur verify karo.',cmd:[
   '# BloodHound execution desk me exact supported edge select karo.',
   '# PEHLE: source principal, exact object, current state, required right, backup.',
   '# ACTION: minimum justified mutation (agar koi ho), blind password resets nahi.',
   '# BAAD ME: resulting rights/access verify karo aur koi temporary change restore karo.',
   '# Generic write command guess karne ke badle detailed edge planner kholo.'
  ].join('\n'),anchor:'ref-9-6b-v19-bloodhound-edge-execution-desk'},
  {id:'member',title:'10. Ek member-host shell ya admin access prove karo',why:'Successful SMB bind shell nahi hai. Proven logon/exec rights wala in-scope member host prefer karo, phir asal token ka baseline lo.',cmd:[
   'nxc smb "$MEMBER_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"',
   'nxc winrm "$MEMBER_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"',
   '# Jab WinRM rights prove ho jayen:',
   'evil-winrm -i "$MEMBER_IP" -u "$AUTH_USER" -p "$AUTH_PASS"',
   '# Har naye shell par: whoami /all ; hostname ; ipconfig /all'
  ].join('\n'),anchor:'ref-9-11-lateral-movement-in-ad'},
  {id:'pivot',title:'11. Nayi identity / shell → local privesc → dobara collect',why:'Har naya token, hash, ticket, certificate, route ya privileged session ek alag edge khol sakta hai. Jahan zaroori ho Windows local privesc karo, phir graph aur rights dobara collect karo.',cmd:[
   '# Naye Windows shell par:',
   'whoami /all',
   'cmdkey /list',
   'netstat -ano',
   '# Phir unified privesc desk kholo: services, tasks, token, secrets, SYSTEM.',
   '# Naye effective credentials se BloodHound / AD CS dobara collect karo.'
  ].join('\n'),anchor:'ref-13-0-v16-windows-post-shell-workflow'},
  {id:'finish',title:'12. Domain objective → proof bank karo → reproduction record karo',why:'Sirf wahi objective claim karo jo asal me prove hua ho. Aage badhne se pehle interactive proof, host/IP, principal/privilege, reversible changes, commands aur evidence sambhal lo.',cmd:[
   'whoami /all',
   'hostname',
   'ipconfig /all',
   '# local.txt/proof.txt ko uski original location se apne interactive target shell me padho.',
   '# Exact proof exam panel me submit karo, target IP ke saath screenshot save karo, aur full path record karo.',
   '# Sirf BloodHound path ko domain compromise mat samjho.',
   '# Target Windows shell par; Kali-side: screenshot + proof path save karo.',
  ].join('\n'),anchor:'ref-9-9-domain-compromise-final-steps'}
 ];
 let progress=safeStoredRecord(STORE+'adWinningSteps',{});
 let saveTimer=0;
 /* R2-492: debounce progress-tick saves (~300 ms); a tick alone does not mark the session dirty. flush() writes immediately (restore verify). */
 function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{safeStoreSet(STORE+'adWinningSteps',JSON.stringify(progress))},300)}
 save.flush=function(){clearTimeout(saveTimer);safeStoreSet(STORE+'adWinningSteps',JSON.stringify(progress))};
 /* No standalone 12-step view anymore: the AD hub renders these steps
    and re-renders itself after setStep. Kept as a no-op so handle.render
    callers keep working. */
 function render(){}
 const originalSession=sessionPayload;
 sessionPayload=function(includeSecrets=false){const o=originalSession(includeSecrets);o.adWinningSteps=progress;return o;};
 const originalRestore=restoreV9Payload;
 restoreV9Payload=function(o){
  if(o?.adWinningSteps&&typeof o.adWinningSteps==='object'&&!Array.isArray(o.adWinningSteps)){const known=new Set(STEPS.map(s=>s.id));progress={};for(const [t,steps] of Object.entries(o.adWinningSteps)){if(!steps||typeof steps!=='object')continue;const clean={};for(const k of Object.keys(steps))if(known.has(k))clean[k]=!!steps[k];progress[t]=clean}}
  originalRestore(o);save();
 };
 try{V16_SELF_TESTS.push(
  ['AD winning steps complete',()=>[STEPS.length===12&&STEPS.every(s=>['id','title','why','cmd','anchor'].every(k=>String(s[k]||'').trim())),'12 AD phases']],
  ['AD winning-step backup',()=>[sessionPayload(false).adWinningSteps===progress,'per-target state included']]
 );}catch(e){}
 /* Unified AD hub reads/writes AD progress through this handle.
    No new storage key: progress still lives in STORE+'adWinningSteps'. */
 window.OSCP_AD_WINNING_STEPS={steps:STEPS,render:render,
  getState:()=>progress,
  setStep:(target,step,val)=>{if(!target||target==='__unassigned__'){if(typeof toast==='function')toast('Pehle ek target select karo');return}progress[target]=progress[target]||{};progress[target][step]=!!val;save()},
  save:save};
})();
