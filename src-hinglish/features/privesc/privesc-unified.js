/* ===== Privilege Escalation — One Place (Linux + Windows) =====
   One shared 12-step framework, same order and same treatment for both
   OSes. Commands are NOT copied here: each step is built at runtime from
   the existing Linux desk (OSCP_LINUX_STRATEGY.steps) and Windows desk
   (OSCP_WINDOWS_STRATEGY.steps), so the unified desk can never drift from
   the strategy step data. Progress is NOT a new store: checking a step writes to
   the existing STORE+'linuxStrategy' or STORE+'windowsStrategy' record
   for this target, so old progress is preserved. The separate old desk
   views were removed outright on 6 Dec 2026 (their render shims deleted
   the same day); the strategy files remain as the step-data source the
   unified desk renders from — there is no second desk anymore. No new
   storage key. No innerHTML in this file (ratchet).
   Extra reference links per step map the Windows-only checks (Potato,
   DPAPI, named pipes, LAPS, DLL hijack, SeBackup) and the Linux-only
   checks (sudo, SUID/caps, cron/systemd, containers, NFS) into the
   same 12 steps, so nothing is dropped in the merge. */
(function(){
 'use strict';
 if(window.__OSCP_PRIVESC_UNIFIED_READY__)return;
 window.__OSCP_PRIVESC_UNIFIED_READY__=true;

 /* Shared step, then which source step supplies each OS's commands.
    linuxExtra / windowsExtra are additional existing reference anchors
    for checks that live in the reference, not in the 12-step desk. */
 const MAP=[
  {id:'baseline',title:'1. Baseline lo',why:'Kisi bhi privesc lead ko samajhne se pehle exact identity, privilege set, build, routes aur listeners jaan lo.',
   linux:'baseline',windows:'baseline',
   linuxExtra:[['Situational awareness (aaspas ki samajh)','ref-12-11-linux-privesc-situational-awareness-always-start-here'],['60-second decision tree','ref-12-30-linux-privesc-decision-tree-60-second-pass']],
   windowsExtra:[['Windows post-shell workflow','ref-13-0-v16-windows-post-shell-workflow']]},
  {id:'filesystem',title:'2. Filesystem / software triage',why:'Custom apps, home/user folders, web roots, backups aur non-default writable paths aksar CVE hunting se zyada jaldi intended route dikha dete hain.',
   linux:'filesystem',windows:'filesystem',
   linuxExtra:[['Practical attack trees','ref-12-31-linux-practical-attack-trees-finding-validation-path']],
   windowsExtra:[['Windows post-shell workflow','ref-13-0-v16-windows-post-shell-workflow'],['Fast filesystem triage (tez jaanch)','ref-13-0-filesystem-triage']]},
  {id:'tools',title:'3. Automated pass — SAVE karo + PADHO',why:'Breadth ke liye automation use karo, phir saved output PADHO aur sirf concrete findings ko manual hypotheses banao. Result bhool gaye ho, isliye dobara mat chalao.',
   linux:'tools',windows:'tools',
   linuxExtra:[['Automated enumeration','ref-12-12-automated-enumeration-run-then-manually-validate']],
   windowsExtra:[['Automated enumeration','ref-13-1-automated-tools-run-these-first']]},
  {id:'credentials',title:'4. Credentials / secrets dhundho',why:'History, SSH material, saved credentials, autologon/unattend data aur app configs aksar direct root/SYSTEM access ya stronger identity dete hain.',
   linux:'credentials',windows:'credentials',
   linuxExtra:[['SSH, credentials & secrets','ref-12-21-ssh-credentials-secrets']],
   windowsExtra:[['DPAPI / credential stores','ref-13-6-dpapi-credential-stores'],['LAPS / local admin credential','ref-13-8-laps-local-administrator-credential-discovery']]},
  {id:'privilege',title:'5. Privilege mechanism — Linux: sudo · Windows: token privileges',why:'Linux: exact sudo rule. Windows: exact token privilege aur uska compatible primitive. Named privilege sirf ek lead hai jab tak uska primitive validate na ho.',
   linux:'sudo',windows:'privileges',
   linuxExtra:[['Sudo — configuration, escapes & CVEs','ref-12-13-sudo-configuration-escapes-cves']],
   windowsExtra:[['Token impersonation / Potato attacks','ref-13-4-token-impersonation-potato-decision-tree'],['Potato invocations','ref-13-19-token-impersonation-potato-attacks'],['Sensitive privilege abuse','ref-13-20-sensitive-privilege-abuse'],['SeBackup / SeRestore','ref-13-11-sebackup-serestore-sensitive-file-access']]},
  {id:'services',title:'6. SUID/caps (Linux) · Services (Windows)',why:'Linux: SUID/SGID/capabilities. Windows: services. Dono ke liye ek hi proof chahiye: privileged context + controllable object + reliable trigger.',
   linux:'suidcaps',windows:'services',
   linuxExtra:[['SUID / SGID binaries','ref-12-14-suid-sgid-binaries'],['Linux capabilities','ref-12-18-linux-capabilities']],
   windowsExtra:[['Services — ACL + binary + registry + path','ref-13-2-services-acl-binary-registry-path'],['DLL / EXE / PATH hijacking','ref-13-9-dll-exe-path-hijacking'],['Registry / ACL / file permissions','ref-13-10-registry-acl-file-permission-methodology']]},
  {id:'scheduled',title:'7. Scheduled execution check karo',why:'Kaam ki condition hai: privileged execution + ek file, directory, command, environment file ya dependency jise tum asal me control kar sakte ho.',
   linux:'scheduled',windows:'tasks',
   linuxExtra:[['Cron, timers & scheduled jobs','ref-12-16-cron-timers-scheduled-jobs'],['Systemd services & timers','ref-12-19-systemd-services-timers']],
   windowsExtra:[['Scheduled tasks & autoruns','ref-13-3-scheduled-tasks-autoruns']]},
  {id:'processes',title:'8. Processes / listeners dekho',why:'Ek root/SYSTEM process ya localhost-only service writable config, weak socket, reusable credential, command runner ya custom service path expose kar sakta hai.',
   linux:'processes',windows:'listeners',
   linuxExtra:[['Processes, /proc, IPC & memory me secrets','ref-12-22-processes-proc-ipc-secrets-in-memory'],['D-Bus, Polkit & PackageKit','ref-12-23-d-bus-polkit-packagekit']],
   windowsExtra:[['Named pipes / IPC','ref-13-5-named-pipes-ipc']]},
  {id:'writable',title:'9. Writable / registry & config',why:'Sirf “writable” ko privesc mat samjho. Privileged caller, controllable object aur reliable trigger prove karo, phir sabse chhoti possible cheez badlo.',
   linux:'writable',windows:'registry',
   linuxExtra:[['Writable files, directories & ownership','ref-12-15-writable-files-directories-ownership'],['PATH hijacking','ref-12-17-path-hijacking'],['Wildcards, symlinks & TOCTOU','ref-12-26-wildcards-symlinks-toctou']],
   windowsExtra:[['Registry / ACL / file permissions','ref-13-10-registry-acl-file-permission-methodology'],['AlwaysInstallElevated / installer policy','ref-13-18-registry-alwaysinstallelevated'],['DLL / COM hijacking','ref-13-21-dll-hijacking']]},
  {id:'platform',title:'10. Installed / custom apps & groups',why:'Non-default software, custom binaries, groups, containers aur mounts pehchano, phir CVE sochne se pehle exact version/config/permissions validate karo.',
   linux:'platform',windows:'software',
   linuxExtra:[['NFS / RPC / network filesystems','ref-12-20-nfs-rpc-network-filesystems'],['Containers, Docker, LXC & LXD','ref-12-25-containers-docker-lxc-lxd'],['Snap, AppArmor & security frameworks','ref-12-24-snap-apparmor-security-frameworks'],['Application / language / plugin hijacking','ref-12-27-application-language-plugin-hijacking']],
   windowsExtra:[['Windows post-shell workflow','ref-13-0-v16-windows-post-shell-workflow']]},
  {id:'reenum',title:'11. Context change ke baad re-enumerate karo',why:'Naya user, group, shell, secret, route ya service context badal deta hai ki tum kya padh sakte ho aur kya execute kar sakte ho. Ye mat maano ki purana result ab bhi apply hota hai — high-signal checks dobara chalao.',
   linux:'reenum',windows:'reenum',
   linuxExtra:[['Naye shell/context ke baad re-enumeration','ref-10-2-linux-internal-enumeration-advanced']],
   windowsExtra:[['Windows privesc decision tree','ref-13-14-windows-privesc-decision-tree'],['Windows practical attack trees','ref-13-15-windows-practical-attack-trees-finding-validation-path']]},
  {id:'kernel',title:'12. Kernel / driver / CVE SABSE AAKHIR me',why:'Local CVE sirf tab use karo jab simpler userland paths weak hon aur exact distro/build, package revision, prerequisites aur recovery impact pata ho.',
   linux:'kernel',windows:'cve',
   linuxExtra:[['Kernel / driver / package CVE triage','ref-12-28-kernel-driver-package-cve-triage'],['Kernel exploit decision rule','ref-12-29-kernel-exploit-decision-rule'],['High-yield Linux LPE pack','ref-12-2a-v16-high-yield-linux-lpe-pack']],
   windowsExtra:[['Kernel / driver CVE triage','ref-13-12-kernel-driver-cve-triage'],['Windows kernel CVEs','ref-13-22-windows-kernel-cves'],['2026 Windows / AD CVE reference','ref-13-13-2026-windows-ad-cve-reference-validate-before-use']]}
 ];

 let mode='both'; /* 'both' | 'linux' | 'windows' */
 function linuxSteps(){return (window.OSCP_LINUX_STRATEGY&&window.OSCP_LINUX_STRATEGY.steps)||[]}
 function windowsSteps(){return (window.OSCP_WINDOWS_STRATEGY&&window.OSCP_WINDOWS_STRATEGY.steps)||[]}
 function findStep(list,id){return list.find(s=>s.id===id)||null}
 function privescTargetKey(){const s=$('#privescTarget');return s?.value||activeTargetId||'__unassigned__'}
 function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined&&text!==null)n.textContent=text;return n}

 function osBlock(osLabel,source,done,extra,locked){
  const box=el('div','privescOsBlock');
  const head=el('div','row');head.style.justifyContent='space-between';head.style.alignItems='flex-start';
  const label=el('label');
  const check=document.createElement('input');check.type='checkbox';check.className='privescCheck';check.dataset.os=osLabel.toLowerCase();check.dataset.step=source.id;check.checked=!!done;check.disabled=!!locked;
  const strong=el('b',null,osLabel+' — '+source.title.replace(/^\d+\.\s*/,''));
  label.append(check,document.createTextNode(' '),strong);
  const actions=el('div','row');
  const copy=el('button','btn privescCopy','Copy karo');copy.type='button';copy.dataset.os=osLabel.toLowerCase();copy.dataset.step=source.id;
  const ref=el('button','btn privescRef','Ref →');ref.type='button';ref.dataset.ref=source.anchor;
  actions.append(copy,ref);head.append(label,actions);box.append(head);
  const pre=el('pre','winStrategyCmd',source.cmd);box.append(pre);
  if(extra&&extra.length){
   const extraRow=el('div','row');extraRow.style.flexWrap='wrap';extraRow.style.gap='6px';
   extraRow.append(el('span','tiny','Ye bhi check karo:'));
   extra.forEach(([labelText,anchor])=>{
    const b=el('button','btn privescExtraRef',labelText+' →');b.type='button';b.dataset.ref=anchor;
    extraRow.append(b);
   });
   box.append(extraRow);
  }
  return box;
 }

 function renderPrivescUnified(){
  const sel=$('#privescTarget'),body=$('#privescBody');if(!sel||!body)return;
  const old=sel.value;
  sel.replaceChildren(new Option('Koi exam target select nahi','__unassigned__'),...targets.map(t=>new Option(targetLabel(t),t.id)));
  sel.value=(old&&[...sel.options].some(o=>o.value===old))?old:(activeTargetId&&targets.some(t=>t.id===activeTargetId)?activeTargetId:'__unassigned__');
  const key=privescTargetKey();
  const linState=(window.OSCP_LINUX_STRATEGY?.getState?.()||{})[key]||{};
  const winState=(window.OSCP_WINDOWS_STRATEGY?.getState?.()||{})[key]||{};
  const linDone=MAP.filter(m=>linState[m.linux]).length;
  const winDone=MAP.filter(m=>winState[m.windows]).length;
  const setText=(id,txt)=>{const n=$(id);if(n)n.textContent=txt};
  setText('#privescLinuxDone',linDone+'/'+MAP.length);
  setText('#privescWindowsDone',winDone+'/'+MAP.length);
  setText('#privescPct',mode==='windows'?Math.round(winDone/MAP.length*100)+'%':mode==='linux'?Math.round(linDone/MAP.length*100)+'%':('L '+linDone+'/12 · W '+winDone+'/12'));
  setText('#privescModeLabel',mode==='both'?'Dono OS dikh rahe hain — ek step, do command blocks':mode==='linux'?'Sirf Linux dikh raha hai — Windows ek click par hai':'Sirf Windows dikh raha hai — Linux ek click door hai');
  ['both','linux','windows'].forEach(m=>{const b=$('#privescMode'+m[0].toUpperCase()+m.slice(1));if(b)b.setAttribute('aria-pressed',String(mode===m))});
  const hint=$('#privescTargetHint'),t=targets.find(x=>x.id===key);
  if(hint){hint.replaceChildren();if(t){const b=el('b',null,targetLabel(t));hint.append(document.createTextNode('Select kiya: '),b)}else hint.textContent='Koi exam target select nahi — target chunne tak checks disabled hain; progress kisi target par save NAHI hota.';}

  const cards=MAP.map(m=>{
   const lin=findStep(linuxSteps(),m.linux),win=findStep(windowsSteps(),m.windows);
   const card=el('div','winStrategyStep');
   const head=el('div','row');head.style.justifyContent='space-between';head.style.alignItems='flex-start';
   head.append(el('b',null,m.title));
   if(m.id!=='baseline'&&m.id!=='reenum')head.append(el('span','chip','3-condition gate: privileged context + controllable object + trigger'));
   card.append(head);
   card.append(el('div','winStrategyWhy',m.why));
   if((mode==='both'||mode==='linux')&&lin)card.append(osBlock('Linux',lin,linState[m.linux],m.linuxExtra,key==='__unassigned__'));
   if((mode==='both'||mode==='windows')&&win)card.append(osBlock('Windows',win,winState[m.windows],m.windowsExtra,key==='__unassigned__'));
   return card;
  });
  body.replaceChildren(...cards);

  body.querySelectorAll('.privescCheck').forEach(x=>x.onchange=()=>{
   const os=x.dataset.os,srcId=x.dataset.step,k=privescTargetKey();
   if(os==='linux')window.OSCP_LINUX_STRATEGY?.setStep?.(k,srcId,x.checked);
   else window.OSCP_WINDOWS_STRATEGY?.setStep?.(k,srcId,x.checked);
   renderPrivescUnified();
  });
  body.querySelectorAll('.privescCopy').forEach(b=>b.onclick=async()=>{
   const src=b.dataset.os==='linux'?findStep(linuxSteps(),b.dataset.step):findStep(windowsSteps(),b.dataset.step);
   if(src)await guardedCopyText(sanitizeUnicode(src.cmd),(b.dataset.os==='linux'?'Linux':'Windows')+' privesc command',null,{allowPlaceholders:true,statusEl:b});
  });
  body.querySelectorAll('.privescRef,.privescExtraRef').forEach(b=>b.onclick=()=>openRef(b.dataset.ref));
 }

 function setMode(next){if(['both','linux','windows'].includes(next)){mode=next;renderPrivescUnified()}}
 $('#privescModeBoth')?.addEventListener('click',()=>setMode('both'));
 $('#privescModeLinux')?.addEventListener('click',()=>setMode('linux'));
 $('#privescModeWindows')?.addEventListener('click',()=>setMode('windows'));
 $('#privescTarget')?.addEventListener('change',renderPrivescUnified);
 $('#privescResetLinux')?.addEventListener('click',()=>{const k=privescTargetKey();if(confirm('Is target ke liye Linux privesc checklist reset karun?')){window.OSCP_LINUX_STRATEGY?.clear?.(k);renderPrivescUnified()}});
 $('#privescResetWindows')?.addEventListener('click',()=>{const k=privescTargetKey();if(confirm('Is target ke liye Windows privesc checklist reset karun?')){window.OSCP_WINDOWS_STRATEGY?.clear?.(k);renderPrivescUnified()}});
 $('#privescBank')?.addEventListener('click',()=>document.getElementById('examBankBtn')?.click());

 const baseSwitch=switchView;
 switchView=function(id){baseSwitch(id);if(id==='privescUnifiedView')renderPrivescUnified()};

 try{V16_SELF_TESTS.push(
  ['Unified privesc desk is 12 shared steps',()=>[MAP.length===12&&MAP.every(m=>['id','title','why','linux','windows'].every(k=>String(m[k]||'').trim())),'12 steps']],
  ['Unified privesc mapping covers every strategy step once',()=>{
   const linIds=MAP.map(m=>m.linux),winIds=MAP.map(m=>m.windows);
   const linOk=linuxSteps().length===12&&linuxSteps().every(s=>linIds.filter(x=>x===s.id).length===1);
   const winOk=windowsSteps().length===12&&windowsSteps().every(s=>winIds.filter(x=>x===s.id).length===1);
   return[linOk&&winOk,'Linux 12/12 · Windows 12/12, each exactly once']}],
  ['Unified privesc Windows checks are all linked',()=>{
   const txt=MAP.map(m=>m.windowsExtra.map(e=>e[1]).join(' ')).join(' ');
   const need=['ref-13-4-token-impersonation-potato-decision-tree','ref-13-6-dpapi-credential-stores','ref-13-5-named-pipes-ipc','ref-13-8-laps-local-administrator-credential-discovery','ref-13-9-dll-exe-path-hijacking','ref-13-11-sebackup-serestore-sensitive-file-access','ref-13-2-services-acl-binary-registry-path','ref-13-18-registry-alwaysinstallelevated'];
   return[need.every(a=>txt.includes(a)),need.length+' Windows-only refs linked']}],
  ['Unified privesc adds no storage key',()=>[typeof window.OSCP_LINUX_STRATEGY?.getState==='function'&&typeof window.OSCP_WINDOWS_STRATEGY?.getState==='function','progress reuses linuxStrategy + windowsStrategy stores']],
  ['Unified privesc anchors resolve in the built page',()=>{const want=[];MAP.forEach(m=>{const l=findStep(linuxSteps(),m.linux),w=findStep(windowsSteps(),m.windows);if(l)want.push(l.anchor);if(w)want.push(w.anchor);(m.linuxExtra||[]).forEach(e=>want.push(e[1]));(m.windowsExtra||[]).forEach(e=>want.push(e[1]))});const missing=[...new Set(want)].filter(a=>!document.getElementById(a));return[missing.length===0,missing.length?('missing: '+missing.slice(0,5).join(', ')):want.length+' anchors resolve']}]
 )}catch(e){}

 /* Roast #48: the "winning line" hero was duplicated in template.html in
    four variants (unified, Linux, Windows, AD). Size cut 29 Nov 2026: the
    Linux/Windows/AD-desk cards are gone with the old desks, so only two
    template cards remain (unified + AD hub) and only two entries live
    here. tests/vm-harness.mjs fails if a template card drifts from
    this data. */
 const WINNING_LINES={
  unified:{steps:['Shell lo','Baseline','SAVE + PADHO','Secrets / privilege / services','Ek controllable primitive prove karo','root / SYSTEM','BANK'],gate:'privileged context + controllable object + reliable trigger (teeno chahiye)'},
  ad:{steps:['DNS / time / issued context','Auth prove karo','LDAP / SMB / Kerberos','BloodHound / AD CS','Ek proven edge','Usable access','BANK'],gate:'authentication, authorization, execution aur domain compromise — ye chaar alag cheezein hain'},
 };
 window.OSCP_WINNING_LINES=WINNING_LINES;
 window.OSCP_PRIVESC_UNIFIED={steps:MAP,render:renderPrivescUnified,setOs:setMode,setMode,winningLines:WINNING_LINES};
 renderPrivescUnified();
})();
