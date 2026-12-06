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
 const done=EXAM_RULE_LOCK_IDS.filter(id=>examRuleLockState[id]).length,el=$('#ruleLockCount');if(el){el.textContent=`${done}/${EXAM_RULE_LOCK_IDS.length} locked`;el.classList.toggle('ready',done===EXAM_RULE_LOCK_IDS.length)}
}

const WINDOWS_STRATEGY_STEPS=[
 {id:'baseline',title:'1. Baseline the shell',why:'Know the identity, privilege set, Windows build, routes and listeners before interpreting any privesc output.',cmd:'whoami /all\nhostname\nsysteminfo | findstr /B /C:"OS Name" /C:"OS Version" /C:"System Type"\nipconfig /all\nroute print\nnetstat -ano',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'filesystem',title:'2. Quick filesystem / software triage',why:'Non-default folders and readable user/application data often explain the intended path faster than a generic vulnerability search.',cmd:'dir C:\\ /a\ntree /F /A C:\\Users\ndir "C:\\Program Files"\ndir "C:\\Program Files (x86)" 2>nul\ndir C:\\ProgramData /a',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'tools',title:'3. Automated pass — SAVE + READ',why:'Use PrivEscCheck for clean signal, WinPEAS for breadth, Seatbelt as a complementary collector. Saving output prevents repeated noisy scans.',cmd:'cd C:\\Users\\Public\npowershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { . .\\PrivescCheck.ps1; Invoke-PrivescCheck -Report TXT,HTML }"\n# PrivescCheck is a script to dot-source, NOT a module: do NOT use Import-Module.\n.\\winpeasx64.exe | Tee-Object winpeas.txt\n# Use winpeasx86.exe on 32-bit targets; check [System.Environment]::Is64BitOperatingSystem first.\n.\\Seatbelt.exe -group=all > seatbelt.txt',anchor:'ref-13-16-automated-tools-run-these-first-2'},
 {id:'credentials',title:'4. Focused credential hunting',why:'PowerShell history, saved credentials, autologon/unattend data and application configs are frequent direct paths and create focused credential-coverage work.',cmd:'cmdkey /list\nreg query "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon"\nfor /d %u in (C:\\Users\\*) do @type "%u\\AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt" 2>nul\ndir /s /b C:\\Windows\\Panther\\*unattend* 2>nul',anchor:'ref-13-6-dpapi-credential-stores'},
 {id:'privileges',title:'5. Token / sensitive privileges',why:'A named privilege is a high-signal lead only when its exact compatible primitive and context are validated.',cmd:'whoami /priv\nwhoami /groups',anchor:'ref-13-7-windows-privileges-don-t-stop-at-seimpersonate'},
 {id:'services',title:'6. Services — prove all three conditions',why:'Prioritize privileged service context + controllable binary/config/ACL + trigger/restartability. An unquoted path alone is not enough.',cmd:'powershell -NoProfile -Command "Get-CimInstance Win32_Service | select Name,StartName,State,StartMode,PathName"\n.\\accesschk.exe /accepteula -uwcqv "Authenticated Users" <SERVICE> > accesschk-svc.txt',anchor:'ref-13-17-service-exploits'},
 {id:'tasks',title:'7. Scheduled tasks / autoruns',why:'The useful finding is a privileged task/autorun whose referenced file, directory, registry value or dependency you can control.',cmd:'schtasks /query /fo LIST /v\npowershell -NoProfile -Command "Get-ScheduledTask | select TaskName,TaskPath,State"\nreg query HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',anchor:'ref-13-3-scheduled-tasks-autoruns'},
 {id:'registry',title:'9. Registry / installer policy',why:'Check both AlwaysInstallElevated keys, autologon and writable privileged registry-backed execution paths.',cmd:'reg query HKCU\\SOFTWARE\\Policies\\Microsoft\\Windows\\Installer /v AlwaysInstallElevated\nreg query HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Installer /v AlwaysInstallElevated\nreg query "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Winlogon"',anchor:'ref-13-18-registry-alwaysinstallelevated'},
 {id:'listeners',title:'8. Local-only listeners / internal services',why:'A service bound only to 127.0.0.1 can be the intended attack surface. Map port → PID → application → config/credentials.',cmd:'powershell -NoProfile -Command "Get-NetTCPConnection -State Listen | sort LocalPort | ft LocalAddress,LocalPort,OwningProcess"\ntasklist /svc\nnetstat -ano',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'software',title:'10. Installed / custom applications',why:'Identify non-default software and custom binaries, then validate exact version/config/permissions before considering a CVE.',cmd:'powershell -NoProfile -Command "Get-ItemProperty HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* 2>$null | select DisplayName,DisplayVersion,InstallLocation"\ndir "C:\\Program Files"\ndir C:\\ProgramData',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'reenum',title:'11. Re-enumerate after context changes',why:'New user/admin/SYSTEM credentials, group membership, routes or sessions change what is readable and exploitable.',cmd:'whoami /all\ncmdkey /list\nnetstat -ano\nREM repeat services/tasks/credential visibility under the new identity',anchor:'ref-13-0-v16-windows-post-shell-workflow'},
 {id:'cve',title:'12. Driver / kernel / missing patch LAST',why:'Only pursue after simpler configuration paths are exhausted and the exact build/component/prerequisites/recovery plan are known.',cmd:'systeminfo\npowershell -NoProfile -Command "Get-HotFix | Sort InstalledOn -Descending | select -First 20 HotFixID,InstalledOn"\ndriverquery /v',anchor:'ref-13-13-2026-windows-ad-cve-reference-validate-before-use'}
];
let windowsStrategyState=safeStoredRecord(STORE+'windowsStrategy',{});
function winStrategyKey(){const s=$('#winStrategyTarget');return s?.value||activeTargetId||'__unassigned__'}
let saveWindowsTimer=0;
/* R2-492: debounce progress-tick saves (~300 ms); a tick alone does not mark the session dirty. flush() writes immediately (restore verify). */
function saveWindowsStrategy(){clearTimeout(saveWindowsTimer);saveWindowsTimer=setTimeout(()=>{safeStoreSet(STORE+'windowsStrategy',JSON.stringify(windowsStrategyState))},300)}
saveWindowsStrategy.flush=function(){clearTimeout(saveWindowsTimer);safeStoreSet(STORE+'windowsStrategy',JSON.stringify(windowsStrategyState))};
window.OSCP_WINDOWS_STRATEGY={steps:WINDOWS_STRATEGY_STEPS,getState:()=>windowsStrategyState,setStep:(target,step,val)=>{if(!target||target==='__unassigned__'){if(typeof toast==='function')toast('Select a target first');return}windowsStrategyState[target]=windowsStrategyState[target]||{};windowsStrategyState[target][step]=!!val;saveWindowsStrategy()},clear:(target)=>{delete windowsStrategyState[target];saveWindowsStrategy()},save:saveWindowsStrategy};
/* Extra deterministic signals useful when pasting Windows enumeration output. */
if(typeof OUTPUT_RULES!=='undefined'){
 OUTPUT_RULES.unshift(
  {id:'win-password-state',level:'warn',title:'Password expired / must change',tag:'[AD:AUTH]',signal:'creds',confidence:'prereq',re:/STATUS_PASSWORD_EXPIRED|STATUS_PASSWORD_MUST_CHANGE|KDC_ERR_KEY_EXPIRED|password\s+(?:has\s+)?expired|must\s+change\s+(?:the\s+)?password/i,why:'The credential may be valid but policy-restricted. Open AD Failure Decoder → password-state recovery before changing tools or spraying alternatives.'},
  {id:'win-autologon-pass',level:'high',title:'Windows AutoLogon password value detected',tag:'[WIN:WORKFLOW]',signal:'creds',confidence:'high',re:/DefaultPassword\s+REG_SZ\s+\S+/i,why:'A non-empty DefaultPassword value appears in Winlogon output. Record the account/domain context, validate it on one relevant in-scope host/service, then expand only through observed reachability or Credential Debt.'},
  {id:'win-saved-cred',level:'warn',title:'Saved Windows credential target detected',tag:'[WIN:WORKFLOW]',signal:'dpapi',confidence:'prereq',re:/(?:Currently stored credentials|Target:\s+(?:Domain|LegacyGeneric|TERMSRV))/i,why:'Credential Manager material appears present. Determine the target/user and whether the current DPAPI/user context permits useful recovery or runas usage.'}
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
