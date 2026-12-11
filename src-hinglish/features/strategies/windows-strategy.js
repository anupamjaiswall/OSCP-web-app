/* ===== V19 Windows Strategy integration — step data + exam rules lock =====
   Standalone desk VIEW gone (29 Nov 2026 size cut) — see the unified privesc desk header.
   This file keeps only the
   step data, the exam-rules lock (its UI lives in the Start hub), the
   Windows output rules, the backup/restore hooks and the handle the
   unified desk and the access-truth layer call. No DOM, no switchView
   wrapper, no render shim (removed 6 Dec 2026 with the old desk view:
   handoff-access-truth now calls renderAccessLadder directly instead of
   wrapping a no-op renderWindowsStrategy). */
const OSCP_RELEASE_VERSION='V'+SESSION_SCHEMA_VERSION; /* Round 2 #660: derived from the central schema version — a schema bump edits build.json only */
const EXAM_RULE_LOCK_IDS=['objectives','ai','metasploit','proof','submit','downloads','report','proctor'];
let examRuleLockState=safeStoredRecord(STORE+'examRuleLock',{});
function saveExamRuleLock(){safeStoreSet(STORE+'examRuleLock',JSON.stringify(examRuleLockState));v9Dirty=true}
function renderExamRuleLock(){
 $$('.ruleLockCheck').forEach(x=>{x.checked=!!examRuleLockState[x.dataset.rule];x.closest('.check')?.classList.toggle('done',x.checked)});
 const done=EXAM_RULE_LOCK_IDS.filter(id=>examRuleLockState[id]).length,el=$('#ruleLockCount');if(el){el.textContent=`${done}/${EXAM_RULE_LOCK_IDS.length} lock ho gaye`;el.classList.toggle('ready',done===EXAM_RULE_LOCK_IDS.length)}
}

const WINDOWS_STRATEGY_STEPS=[
 {id:'baseline',title:'1. Shell ka baseline lo',why:'Kisi bhi privesc output ko samajhne se pehle identity, privilege set, Windows build, routes aur listeners jaan lo.',cmd:'whoami /all\nhostname\nsysteminfo | findstr /B /C:"OS Name" /C:"OS Version" /C:"System Type"\nipconfig /all\nroute print\nnetstat -ano',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'filesystem',title:'2. Filesystem / software ki quick triage',why:'Non-default folders aur readable user/application data aksar generic vulnerability search se zyada jaldi intended path samjha dete hain.',cmd:'dir C:\\ /a\ntree /F /A C:\\Users\ndir "C:\\Program Files"\ndir "C:\\Program Files (x86)" 2>nul\ndir C:\\ProgramData /a',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'tools',title:'3. Automated pass — SAVE karo + PADHO',why:'Clean signal ke liye PrivEscCheck, breadth ke liye WinPEAS, aur complementary collector ke roop me Seatbelt use karo. Output save karne se repeated noisy scans bachte hain.',cmd:'cd C:\\Users\\Public\npowershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { . .\\PrivescCheck.ps1; Invoke-PrivescCheck -Report TXT,HTML }"\n# PrivescCheck dot-source karne wali script hai, module NAHI: Import-Module bilkul use mat karo.\n.\\winpeasx64.exe | Tee-Object winpeas.txt\n# 32-bit targets par winpeasx86.exe use karo; pehle [System.Environment]::Is64BitOperatingSystem check karo.\n.\\Seatbelt.exe -group=all > seatbelt.txt',anchor:'ref-13-16-automated-tools-run-these-first-2'},
 {id:'credentials',title:'4. Focused credential hunting karo',why:'PowerShell history, saved credentials, autologon/unattend data aur application configs aksar direct paths hote hain aur focused credential-coverage ka kaam banate hain.',cmd:'cmdkey /list\nreg query "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon"\nfor /d %u in (C:\\Users\\*) do @type "%u\\AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt" 2>nul\ndir /s /b C:\\Windows\\Panther\\*unattend* 2>nul',anchor:'ref-13-6-dpapi-credential-stores'},
 {id:'privileges',title:'5. Token / sensitive privileges check karo',why:'Koi named privilege sirf tab high-signal lead hai jab uska exact compatible primitive aur context validate ho jaye.',cmd:'whoami /priv\nwhoami /groups',anchor:'ref-13-7-windows-privileges-don-t-stop-at-seimpersonate'},
 {id:'services',title:'6. Services — teeno conditions prove karo',why:'Privileged service context + controllable binary/config/ACL + trigger/restartability ko priority do. Sirf unquoted path kaafi nahi hai.',cmd:'powershell -NoProfile -Command "Get-CimInstance Win32_Service | select Name,StartName,State,StartMode,PathName"\n.\\accesschk.exe /accepteula -uwcqv "Authenticated Users" <SERVICE> > accesschk-svc.txt',anchor:'ref-13-17-service-exploits'},
 {id:'tasks',title:'7. Scheduled tasks / autoruns dekho',why:'Useful finding woh privileged task/autorun hai jiske referenced file, directory, registry value ya dependency ko tum control kar sakte ho.',cmd:'schtasks /query /fo LIST /v\npowershell -NoProfile -Command "Get-ScheduledTask | select TaskName,TaskPath,State"\nreg query HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',anchor:'ref-13-3-scheduled-tasks-autoruns'},
 {id:'registry',title:'9. Registry / installer policy check karo',why:'Dono AlwaysInstallElevated keys, autologon aur writable privileged registry-backed execution paths check karo.',cmd:'reg query HKCU\\SOFTWARE\\Policies\\Microsoft\\Windows\\Installer /v AlwaysInstallElevated\nreg query HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Installer /v AlwaysInstallElevated\nreg query "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon"',anchor:'ref-13-18-registry-alwaysinstallelevated'},
 {id:'listeners',title:'8. Local-only listeners / internal services dekho',why:'Sirf 127.0.0.1 par bound service hi intended attack surface ho sakti hai. Port → PID → application → config/credentials map karo.',cmd:'powershell -NoProfile -Command "Get-NetTCPConnection -State Listen | sort LocalPort | ft LocalAddress,LocalPort,OwningProcess"\ntasklist /svc\nnetstat -ano',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'software',title:'10. Installed / custom applications dekho',why:'Non-default software aur custom binaries pehchano, phir CVE sochne se pehle exact version/config/permissions validate karo.',cmd:'powershell -NoProfile -Command "Get-ItemProperty HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* 2>$null | select DisplayName,DisplayVersion,InstallLocation"\ndir "C:\\Program Files"\ndir C:\\ProgramData',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'reenum',title:'11. Context change ke baad re-enumerate karo',why:'Naye user/admin/SYSTEM credentials, group membership, routes ya sessions badal dete hain ki kya readable aur exploitable hai.',cmd:'whoami /all\ncmdkey /list\nnetstat -ano\nREM nayi identity ke under services/tasks/credential visibility dobara dekho',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'cve',title:'12. Driver / kernel / missing patch SABSE AAKHIR me',why:'Sirf tab peeche pado jab simpler configuration paths khatm ho jayen aur exact build/component/prerequisites/recovery plan pata ho.',cmd:'systeminfo\npowershell -NoProfile -Command "Get-HotFix | Sort InstalledOn -Descending | select -First 20 HotFixID,InstalledOn"\ndriverquery /v',anchor:'ref-13-13-2026-windows-ad-cve-reference-validate-before-use'}
];
let windowsStrategyState=safeStoredRecord(STORE+'windowsStrategy',{});
function winStrategyKey(){const s=$('#winStrategyTarget');return s?.value||activeTargetId||'__unassigned__'}
let saveWindowsTimer=0;
/* R2-492: debounce progress-tick saves (~300 ms); a tick alone does not mark the session dirty. flush() writes immediately (restore verify). */
function saveWindowsStrategy(){clearTimeout(saveWindowsTimer);saveWindowsTimer=setTimeout(()=>{safeStoreSet(STORE+'windowsStrategy',JSON.stringify(windowsStrategyState))},300)}
saveWindowsStrategy.flush=function(){clearTimeout(saveWindowsTimer);safeStoreSet(STORE+'windowsStrategy',JSON.stringify(windowsStrategyState))};
window.OSCP_WINDOWS_STRATEGY={steps:WINDOWS_STRATEGY_STEPS,getState:()=>windowsStrategyState,setStep:(target,step,val)=>{if(!target||target==='__unassigned__'){if(typeof toast==='function')toast('Pehle ek target select karo');return}windowsStrategyState[target]=windowsStrategyState[target]||{};windowsStrategyState[target][step]=!!val;saveWindowsStrategy()},clear:(target)=>{delete windowsStrategyState[target];saveWindowsStrategy()},save:saveWindowsStrategy};
/* Extra deterministic signals useful when pasting Windows enumeration output. */
if(typeof OUTPUT_RULES!=='undefined'){
 OUTPUT_RULES.unshift(
  {id:'win-password-state',level:'warn',title:'Password expire ho gaya / badalna padega',tag:'[AD:AUTH]',signal:'creds',confidence:'prereq',re:/STATUS_PASSWORD_EXPIRED|STATUS_PASSWORD_MUST_CHANGE|KDC_ERR_KEY_EXPIRED|password\s+(?:has\s+)?expired|must\s+change\s+(?:the\s+)?password/i,why:'Credential valid ho sakta hai lekin policy-restricted hai. Tools badalne ya alternatives spray karne se pehle AD Failure Decoder → password-state recovery kholo.'},
  {id:'win-autologon-pass',level:'high',title:'Windows AutoLogon password value mili',tag:'[WIN:WORKFLOW]',signal:'creds',confidence:'high',re:/DefaultPassword\s+REG_SZ\s+\S+/i,why:'Winlogon output me non-empty DefaultPassword value dikh rahi hai. Account/domain context record karo, use ek relevant in-scope host/service par validate karo, phir sirf observed reachability ya Credential Debt se aage badho.'},
  {id:'win-saved-cred',level:'warn',title:'Saved Windows credential target mila',tag:'[WIN:WORKFLOW]',signal:'dpapi',confidence:'prereq',re:/(?:Currently stored credentials|Target:\s+(?:Domain|LegacyGeneric|TERMSRV))/i,why:'Credential Manager material maujood lagta hai. Target/user pata karo aur ye bhi ki current DPAPI/user context useful recovery ya runas usage allow karta hai ya nahi.'}
 );
}


/* Include strategy progress in normal and encrypted session backups. */
const winStrategySessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=winStrategySessionBase(includeSecrets);o.app='OSCP-V'+SESSION_SCHEMA_VERSION;o.version=SESSION_SCHEMA_VERSION;o.releaseVersion=OSCP_RELEASE_VERSION;o.windowsStrategyState=windowsStrategyState;o.examRuleLockState=examRuleLockState;return o};
const winStrategyRestoreBase=restoreV9Payload;restoreV9Payload=function(o){if(o?.windowsStrategyState&&typeof o.windowsStrategyState==='object'){const known=new Set(WINDOWS_STRATEGY_STEPS.map(s=>s.id));windowsStrategyState={};for(const [t,steps] of Object.entries(o.windowsStrategyState)){if(!steps||typeof steps!=='object')continue;const clean={};for(const k of Object.keys(steps))if(known.has(k))clean[k]=!!steps[k];windowsStrategyState[t]=clean}}if(o?.examRuleLockState&&typeof o.examRuleLockState==='object')examRuleLockState=o.examRuleLockState;winStrategyRestoreBase(o);saveWindowsStrategy();saveExamRuleLock();renderExamRuleLock()};
try{V16_SELF_TESTS.push(
 ['Session schema identity',()=>{const p=sessionPayload(false);return[p.version===SESSION_SCHEMA_VERSION&&p.app==='OSCP-V'+SESSION_SCHEMA_VERSION,'schema='+p.version]}],
 ['Legacy migration discovers newest older versions and ignores future state',()=>{const p=olderOSCPStoragePrefixes(['oscp_v6_targets','oscp_v15_credentials','oscp_v14_settings','oscp_v16_targets','oscp_v999_future','other'],16);return[JSON.stringify(p)===JSON.stringify(['oscp_v15_','oscp_v14_','oscp_v6_']),p.join(',')]}],
 ['Rules lock complete',()=>[EXAM_RULE_LOCK_IDS.length===8&&sessionPayload(false).examRuleLockState===examRuleLockState,'8 current-rule checks']],
)}catch(e){}
renderExamRuleLock();
