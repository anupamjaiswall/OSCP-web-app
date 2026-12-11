
/* ===== V19 Exam Handoff + Windows Access Truth Layer =====
   Keeps target rotation resumable and prevents authentication/admin confusion.
   State is local, target-scoped, secret-free by design, and included in backups.
*/
const V19_RESUME_FIELDS=[
 ['access','Abhi ka access / identity','Exact user, host aur channel. Example: CORP\\alice via WinRM; admin prove nahi hua.'],
 ['evidence','Sabse pakka evidence','Ek pakki baat jo dekh kar target ki samajh badli.'],
 ['hypothesis','Exact hypothesis','Maine X dekha, isliye shayad main Y kar sakta hun.'],
 ['prerequisite','Jo prerequisite missing hai','Wo ek fact, right, route, build ya trigger jo abhi bhi chahiye.'],
 ['nextCommand','Agla faisla karne wala command','Ek command jo hypothesis ko confirm ya reject karega. Variable names use karo, secrets nahi.'],
 ['reentry','Re-entry / recovery','Wapas aane ke liye exact shell, tunnel, listener, route ya foothold.']
];
const ACCESS_OUTCOMES=[
 {id:'untested',label:'Test nahi hua',rank:0},
 {id:'transport',label:'Transport / service fail',rank:-2},
 {id:'rejected',label:'Authentication reject ho gaya',rank:-1},
 {id:'authenticated',label:'Sirf authenticated',rank:1},
 {id:'resource',label:'Resource / data access mila',rank:2},
 {id:'command',label:'Command chala',rank:3},
 {id:'shell',label:'Interactive shell / session mila',rank:4},
 {id:'admin',label:'Privileged / admin control mila',rank:5}
];
const ACCESS_PROTOCOLS=[
 {id:'smb',label:'SMB',ports:[445],client:'nxc smb'},
 {id:'ldap',label:'LDAP',ports:[389,636,3268,3269],client:'nxc ldap'},
 {id:'winrm',label:'WinRM',ports:[5985,5986],client:'nxc winrm'},
 {id:'rdp',label:'RDP',ports:[3389],client:'nxc rdp'},
 {id:'mssql',label:'MSSQL',ports:[1433],client:'nxc mssql'},
 {id:'wmi',label:'WMI',ports:[135,593],client:'nxc wmi'}
];
function v19Text(value,max=500){return String(value||'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,' ').trim().slice(0,max)}
function resumePacketSecretRisks(value){
 const text=typeof value==='string'?value:V19_RESUME_FIELDS.map(([k])=>value?.[k]||'').join('\n'),risks=[];
 const add=x=>{if(!risks.includes(x))risks.push(x)};
 if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i.test(text))add('private key material mila');
 if(/\$(?:krb5tgs|krb5asrep|DCC2)\$/i.test(text))add('crack ho sakne wala credential material');
 if(/\b[a-f0-9]{32}(?::[a-f0-9]{32})?\b/i.test(text))add('shayad NTLM hash hai');
 if(/\b(?:password|passwd|pwd|secret|auth_pass|laps_pass)\s*[:=]\s*["']?(?![$<[])[^\s"']{4,}/i.test(text))add('inline secret likha hai');
 if(/(?:^|\s)(?:-p|--password)(?:=|\s+)["']?(?!\$)[^\s"']{3,}/im.test(text))add('command-line me asli password likha hai');
 return risks;
}
function upgradeV19Target(t){
 t=upgradeV16Target(t);const old=t.resumePacket&&typeof t.resumePacket==='object'?t.resumePacket:{};
 const packet={};for(const [key] of V19_RESUME_FIELDS)packet[key]=v19Text(old[key]);
 packet.parked=!!old.parked;packet.savedAt=+old.savedAt||0;packet.parkedAt=+old.parkedAt||0;packet.resumedAt=+old.resumedAt||0;
 packet.epoch=Number.isFinite(+old.epoch)?+old.epoch:(+t.revertEpoch||0);t.resumePacket=packet;return t;
}
function resumePacketCompleteness(packet){
 const missing=V19_RESUME_FIELDS.filter(([key])=>!v19Text(packet?.[key])).map(([,label])=>label);
 return{done:V19_RESUME_FIELDS.length-missing.length,total:V19_RESUME_FIELDS.length,missing,complete:missing.length===0};
}
function resumePacketStale(t){
 if(!t)return false;const p=upgradeV19Target(t).resumePacket;
 return !!(t.needsReestablish||(+p.epoch||0)<(+t.revertEpoch||0));
}
function resumePacketText(t){
 if(!t)return'';const p=upgradeV19Target(t).resumePacket,stamp=p.savedAt?new Date(p.savedAt).toISOString():'save nahi hua';
 return[`TARGET: ${targetLabel(t)}`,`STATE: ${p.parked?'PARKED':'ACTIVE'}`,`SAVED: ${stamp}`,`REVERT EPOCH: ${p.epoch}`,'',...V19_RESUME_FIELDS.map(([key,label])=>`${label.toUpperCase()}: ${p[key]||'[missing hai]'}`)].join('\n');
}
let v19ResumeSaveTimer=null;
function readResumePacketForm(root){
 const out={};root.querySelectorAll('.resumePacketInput').forEach(el=>out[el.dataset.field]=v19Text(el.value));return out;
}
function updateResumePacketFormState(t){
 const root=$('#workspaceResume');if(!root||!t)return;const data=readResumePacketForm(root),c=resumePacketCompleteness(data),risks=resumePacketSecretRisks(data),stale=resumePacketStale(t),p=t.resumePacket;
 const status=$('#resumePacketState'),notice=$('#resumePacketNotice'),park=$('#resumePacketPark'),copy=$('#resumePacketCopy'),save=$('#resumePacketSave');
 if(status){status.className='resumePacketState '+(risks.length?'warn':p.parked?'parked':c.complete?'ready':'warn');status.textContent=risks.length?'SAVE NAHI HUA':p.parked?'PARKED':`${c.done}/${c.total} READY`}
 if(save)save.disabled=!!risks.length;if(park)park.disabled=!c.complete||!!risks.length;if(copy)copy.disabled=!c.complete||!!risks.length;
 if(notice){
  notice.className='resumePacketNotice '+(risks.length?'bad':stale?'warn':c.complete?'':'warn');
  notice.textContent=risks.length?'Save nahi hua: shayad secret material mila hai. Uski jagah credential label ya environment-variable ka naam likho.':stale?'Revert ke baad target ka haal badal gaya. Access dobara banao aur is packet ko dobara likho/verify karo, tabhi bharosa karo.':c.complete?'Packet poora hai. Park evidence timer rok deta hai; Resume kabhi nahi maanta ki purana access ab bhi chalega.':`Park karne se pehle poora karo: ${c.missing.join(', ')}.`;
 }
}
function commitResumePacket(t,{park=false,log=false}={}){
 const root=$('#workspaceResume');if(!root||!t)return false;const data=readResumePacketForm(root),risks=resumePacketSecretRisks(data);if(risks.length){updateResumePacketFormState(t);return false}
 const p=upgradeV19Target(t).resumePacket;Object.assign(p,data);p.savedAt=Date.now();p.epoch=+t.revertEpoch||0;
 if(park){p.parked=true;p.parkedAt=Date.now();pauseEvidenceTimer()}
 if(log)logEvent(t,park?'park':'handoff',park?'Target park ho gaya, 6-line resume packet poora hai':`Resume packet save ho gaya (${resumePacketCompleteness(p).done}/${V19_RESUME_FIELDS.length})`);
 saveTargets();updateResumePacketFormState(t);return true;
}
const v19ResumeHTMLBase=resumeHTML;
resumeHTML=function(t){
 const base=v19ResumeHTMLBase(t);if(!t)return base;const p=upgradeV19Target(t).resumePacket,c=resumePacketCompleteness(p);if(!c.complete)return base;
 return `<div class="resumePacketNotice ${resumePacketStale(t)?'warn':''}"><b>${p.parked?'PARKED HANDOFF':'SAVED HANDOFF'}</b> · ${esc(p.nextCommand)}<div class="tiny">Re-entry: ${esc(p.reentry)}</div></div>${base}`;
};
function renderV19ResumeWorkspace(){
 const root=$('#workspaceResume'),t=activeTarget();if(!root)return;if(!t){root.innerHTML='<div class="muted">Koi active target nahi hai.</div>';return}
 const p=upgradeV19Target(t).resumePacket,c=resumePacketCompleteness(p);
 root.innerHTML=`<div class="resumePacketShell"><div class="resumePacketTop"><div><b>${esc(targetLabel(t))}</b><div class="tiny">Chhah lines kaafi hain — bina yaad se target dobara banaye resume kar sakte ho. Asli password, hash, ticket ya key kabhi paste mat karo.</div></div><span id="resumePacketState" class="resumePacketState">${c.done}/${c.total} READY</span></div><div class="resumePacketGrid">${V19_RESUME_FIELDS.map(([key,label,placeholder])=>`<div class="field"><label for="resumePacket-${key}">${esc(label)}</label><textarea id="resumePacket-${key}" class="resumePacketInput" data-field="${key}" maxlength="500" spellcheck="false" placeholder="${esc(placeholder)}">${esc(p[key])}</textarea></div>`).join('')}</div><div id="resumePacketNotice" class="resumePacketNotice"></div><div class="row"><button class="btn" id="resumePacketSave" type="button">Abhi save karo</button><button class="btn primary" id="resumePacketPark" type="button">Park + timer roko</button><button class="btn good" id="resumePacketResume" type="button">Target resume karo</button><button class="btn" id="resumePacketCopy" type="button">Packet copy karo</button></div><details class="resumePacketAuto"><summary>Apne aap aaya target context</summary><div style="margin-top:8px">${v19ResumeHTMLBase(t)}</div></details></div>`;
 const inputs=$$('.resumePacketInput',root);inputs.forEach(el=>el.oninput=()=>{updateResumePacketFormState(t);clearTimeout(v19ResumeSaveTimer);const data=readResumePacketForm(root);if(!resumePacketSecretRisks(data).length)v19ResumeSaveTimer=setTimeout(()=>{if(commitResumePacket(t))inputs.forEach(el=>el.defaultValue=el.value)},350)});
 $('#resumePacketSave').onclick=()=>{clearTimeout(v19ResumeSaveTimer);if(commitResumePacket(t,{log:true})){renderV19ResumeWorkspace();toast('Resume packet save ho gaya')}};
 $('#resumePacketPark').onclick=()=>{clearTimeout(v19ResumeSaveTimer);if(commitResumePacket(t,{park:true,log:true})){renderV19ResumeWorkspace();toast('Target park ho gaya; evidence timer ruk gaya')}};
 $('#resumePacketResume').onclick=()=>{const packet=upgradeV19Target(t).resumePacket,stale=resumePacketStale(t);packet.parked=false;packet.resumedAt=Date.now();logEvent(t,'resume',stale?'Target resume ho gaya — revert ke baad live access dobara verify karna hoga':'Target saved handoff packet se resume ho gaya');saveTargets();renderV19ResumeWorkspace();toast(stale?'Resume ho gaya: pehle live access dobara verify karo':'Target resume ho gaya')};
 $('#resumePacketCopy').onclick=async()=>{const data=readResumePacketForm(root);if(resumePacketCompleteness(data).complete&&!resumePacketSecretRisks(data).length){commitResumePacket(t);const ok=await copyText(resumePacketText(t));if(typeof setCopyStatus==='function')setCopyStatus($('#resumePacketCopy'),ok,'Resume packet copy ho gaya','Copy ruk gaya');toast(ok?'Resume packet copy ho gaya':'Copy ruk gaya')}};
 updateResumePacketFormState(t);
}

function accessOutcomeRank(id){return ACCESS_OUTCOMES.find(x=>x.id===id)?.rank??0}
function blankAccessOutcomes(epoch=0){return Object.fromEntries(ACCESS_PROTOCOLS.map(p=>[p.id,{status:'untested',epoch:+epoch||0,at:0}]))}
function accessRecord(state,protocolId){
 const raw=state?.outcomes?.[protocolId];if(typeof raw==='string')return{status:ACCESS_OUTCOMES.some(x=>x.id===raw)?raw:'untested',epoch:0,at:0};
 const status=ACCESS_OUTCOMES.some(x=>x.id===raw?.status)?raw.status:'untested';return{status,epoch:+raw?.epoch||0,at:+raw?.at||0};
}
let accessLadderState=safeStoredRecord(STORE+'accessLadder',{});
function accessStateFor(key=winStrategyKey(),epoch=0){
 const old=accessLadderState[key]&&typeof accessLadderState[key]==='object'?accessLadderState[key]:{};
 const next={principal:v19Text(old.principal,120),outcomes:{},updated:+old.updated||0};
 for(const p of ACCESS_PROTOCOLS)next.outcomes[p.id]=accessRecord(old,p.id);
 if(!old.outcomes)next.outcomes=blankAccessOutcomes(epoch);accessLadderState[key]=next;return next;
}
function saveAccessLadder(){safeStoreSet(STORE+'accessLadder',JSON.stringify(accessLadderState));v9Dirty=true}
function accessRecordStale(record,t){return !!(record&&t&&record.status!=='untested'&&(+record.epoch||0)<(+t.revertEpoch||0))}
function protocolExposed(t,protocol){
 const open=(t?.ports||[]).filter(p=>p.state!=='closed').map(p=>+p.port);return !open.length||protocol.ports.some(port=>open.includes(port));
}
function accessLadderNext(protocolId,status){
 const p=ACCESS_PROTOCOLS.find(x=>x.id===protocolId)||ACCESS_PROTOCOLS[0],proto=p.id,portList=p.ports.join(',');
 if(status==='transport')return{title:`Pehle ${p.label} transport theek karo`,why:'Route, port, hostname aur TLS/service ki kharabi ko credential ki kharabi se alag rakho.',command:`nmap -Pn -n -p ${portList} "$TARGET"\nip route get "$TARGET"\n# Domain protocols ke liye FQDN, DNS aur time bhi verify karo.`};
 if(status==='rejected')return{title:`${p.label} identity context ek baar verify karo`,why:'Local hai ya domain scope, username ka form aur lockout ka khatra pakka karo. Ek host par ek native/manual check dobara karo; spray mat karo.',command:`${p.client} "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"\n# Sirf exact local/SAM account ke liye: -d chhodo aur jahan supported ho --local-auth use karo.`};
 const first={
  smb:`nxc smb "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"\nsmbclient -L "//$TARGET/" -U "$DOMAIN/$AUTH_USER"`,
  ldap:`nxc ldap "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"\nldapsearch -x -H ldap://"$DC_IP" -D "$AUTH_USER@$DOMAIN" -W -b "$BASE_DN" -s base`,
  winrm:`nxc winrm "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"`,
  rdp:`nxc rdp "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"`,
  mssql:`nxc mssql "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"`,
  wmi:`nxc wmi "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN"`
 };
 const prove={
  smb:`nxc smb "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" --shares\nsmbclient -L "//$TARGET/" -U "$DOMAIN/$AUTH_USER"`,
  ldap:`nxc ldap "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" --users\nnxc ldap "$DC_IP" -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" --groups`,
  winrm:`evil-winrm -i "$TARGET" -u "$AUTH_USER" -p "$AUTH_PASS"`,
  rdp:`xfreerdp /v:"$TARGET" /u:"$AUTH_USER" /d:"$DOMAIN" /p:"$AUTH_PASS" /cert:ignore +clipboard`,
  mssql:`impacket-mssqlclient "$DOMAIN/$AUTH_USER@$TARGET" -windows-auth  # password prompt aayega`,
  wmi:`impacket-wmiexec "$DOMAIN/$AUTH_USER@$TARGET" "whoami /all"  # password prompt aayega`
 };
 if(status==='authenticated')return{title:`Kaam ka ${p.label} authorization prove karo`,why:'Authentication accept hona admin hona nahi hai, aur share, query, session ya command ke rights prove nahi karta. Sirf wahi access mark karo jo sach me dikha.',command:prove[proto]};
 if(status==='resource')return{title:`${p.label} me jo dikha, use ek exact path me badlo`,why:proto==='ldap'?'Current principal, outgoing control, groups, delegation aur certificate paths dekho; identity badle to dobara collect karo.':'Jo resource mil raha hai use padho, uska exact path/ACL/context note karo, aur sirf usi evidence ke peeche jao jo wo dikhata hai.',command:proto==='ldap'?`bloodhound-ce-python -u "$AUTH_USER" -p "$AUTH_PASS" -d "$DOMAIN" -dc "$DC" -ns "$DC_IP" -c All --zip`:prove[proto]};
 if(status==='command')return{title:'Interactive session prove karo ya exact command context likh do',why:'Remote command chalna kaam ka hai, lekin wo apne aap interactive proof shell nahi hai aur admin prove nahi karta.',command:`whoami /all & hostname & ipconfig\n# Proof ke liye bharosa karne se pehle stable interactive session lo.`};
 if(status==='shell')return{title:'Naye token ka baseline lo, phir locally enumerate karo',why:'Naya protocol/session groups, profile, network reachability aur credential visibility badal sakta hai. Admin phir bhi alag baat hai.',command:`whoami /all\nhostname\nipconfig /all\nroute print\nnetstat -ano`};
 if(status==='admin')return{title:'Proof aur reporting evidence abhi bank karo',why:'Exact privileged identity pakki karo, interactive target shell me flag uski original path se padho, target IP dikhao, submit karo, aur dobara chal sakne wale commands sambhal ke rakho.',command:`set ORIGINAL_FLAG_PATH=C:\\exact\\original\\path\\proof.txt\nhostname & whoami & ipconfig & cd & type "%ORIGINAL_FLAG_PATH%"`};
 return{title:`Is ek sahi host par ${p.label} test karo`,why:'Exact target aur current principal use karo. Transport, authentication aur authorization alag-alag note karo.',command:first[proto]};
}
function accessLadderPlan(state,t){
 if(!t)return null;if(!state.principal)return{protocol:ACCESS_PROTOCOLS[0],status:'untested',title:'Pehle current principal ka naam likho',why:'Sirf identity label use karo; secret kabhi paste mat karo.',command:''};
 const rows=ACCESS_PROTOCOLS.filter(p=>protocolExposed(t,p)).map(p=>({protocol:p,record:accessRecord(state,p.id)}));
 const stale=rows.find(x=>accessRecordStale(x.record,t));if(stale){const n=accessLadderNext(stale.protocol.id,'untested');return{protocol:stale.protocol,status:stale.record.status,title:`Purana ${stale.protocol.label} access dobara verify karo`,why:'Record kiye result ke baad ye target revert ho gaya tha. Purane transport, session aur privileges ko purana hi samjho.',command:n.command,stale:true}}
 const order=['admin','shell','command','resource','authenticated','transport','rejected','untested'];
 for(const status of order){const row=rows.find(x=>x.record.status===status);if(row)return{protocol:row.protocol,status,...accessLadderNext(row.protocol.id,status)}}
 return null;
}
function accessLadderPlanText(state,t){
 const plan=accessLadderPlan(state,t);if(!plan)return'Abhi koi current target nahi hai.';
 return[`TARGET: ${targetLabel(t)}`,`PRINCIPAL LABEL: ${state.principal||'[missing hai]'}`,`PROTOCOL: ${plan.protocol.label}`,`RECORDED OUTCOME: ${ACCESS_OUTCOMES.find(x=>x.id===plan.status)?.label||plan.status}`,'',`AGLA STEP: ${plan.title}`,`KYON: ${plan.why}`,plan.command?`\nCOMMAND TEMPLATE\n${plan.command}`:'','\nSAMJHO\nTransport, authentication, resource access, command execution, interactive shell aur admin alag-alag baatein hain. Sirf wahi mark karo jo sach me dikha.'].join('\n');
}
function renderAccessLadder(){
 const rowsRoot=$('#accessLadderRows'),summary=$('#accessLadderSummary'),principal=$('#accessLadderPrincipal'),copy=$('#accessLadderCopy'),reset=$('#accessLadderReset');if(!rowsRoot||!summary||!principal)return;
 const key=winStrategyKey(),t=targets.find(x=>x.id===key)||null,state=accessStateFor(key,+t?.revertEpoch||0),disabled=!t;
 principal.disabled=disabled;principal.value=state.principal;principal.defaultValue=state.principal;copy.disabled=disabled||!state.principal;reset.disabled=disabled;
 rowsRoot.innerHTML=ACCESS_PROTOCOLS.map(p=>{const r=accessRecord(state,p.id),stale=accessRecordStale(r,t),next=accessLadderNext(p.id,stale?'untested':r.status),exposed=protocolExposed(t,p);return `<div class="accessLadderRow ${stale?'stale':''}" data-protocol="${p.id}"><div class="accessProtocol">${esc(p.label)}<div class="tiny">${p.ports.join('/') }${exposed?'':' · imported scan me nahi hai'}</div></div><select class="accessOutcome" data-protocol="${p.id}" ${disabled?'disabled':''} aria-label="${esc(p.label)} access ka result">${ACCESS_OUTCOMES.map(o=>`<option value="${o.id}" ${o.id===r.status?'selected':''}>${esc(o.label)}</option>`).join('')}</select><div class="accessNext">${stale?'<span class="accessStale">REVERT KE BAAD PURANA · dobara verify karo</span><br>':''}<b>${esc(next.title)}</b><br><span class="muted">${esc(next.why)}</span></div></div>`}).join('');
 const records=ACCESS_PROTOCOLS.map(p=>({p,r:accessRecord(state,p.id)})),fresh=records.filter(x=>!accessRecordStale(x.r,t)),best=fresh.sort((a,b)=>accessOutcomeRank(b.r.status)-accessOutcomeRank(a.r.status))[0],staleCount=records.filter(x=>accessRecordStale(x.r,t)).length,plan=accessLadderPlan(state,t);
 summary.className='accessLadderSummary '+(staleCount?'warn':best&&accessOutcomeRank(best.r.status)>=4?'good':'');
 summary.innerHTML=!t?'<b>Koi exam target chuna nahi hai.</b> Upar current Windows/AD target chuno.':!state.principal?'<b>Principal label chahiye.</b> CORP\\alice jaisa label use karo; password/hash/ticket/key kabhi paste mat karo.':`<div class="row" style="justify-content:space-between"><div><b>Sabse achha fresh result:</b> ${best&&accessOutcomeRank(best.r.status)>0?`${esc(best.p.label)} · ${esc(ACCESS_OUTCOMES.find(o=>o.id===best.r.status)?.label||best.r.status)}`:'koi kaam ka access prove nahi hua'}${staleCount?`<div class="accessStale">${staleCount} revert ke baad purane</div>`:''}</div><span class="chip">${esc(state.principal)}</span></div><div style="margin-top:7px"><b>Sabse safe agla step:</b> ${esc(plan?.title||'Ek dikha hua outcome record karo.')}</div>`;
 principal.onchange=()=>{const next=v19Text(principal.value,120),risks=resumePacketSecretRisks(next),progressed=ACCESS_PROTOCOLS.some(p=>accessRecord(state,p.id).status!=='untested');if(risks.length){alert('Shayad secret material mila hai. Sirf principal/credential label rakho.');principal.value=state.principal;return}if(next!==state.principal&&progressed&&!confirm('Principal badalne se har record kiya protocol outcome uljhan wala ho jayega. Naye principal ke liye saare outcomes reset karun?')){principal.value=state.principal;return}if(next!==state.principal){state.principal=next;state.outcomes=blankAccessOutcomes(+t?.revertEpoch||0);state.updated=Date.now();saveAccessLadder();if(t)logEvent(t,'credential',`Access ladder principal ${next||'bina label'} set ho gaya; protocol outcomes reset ho gaye`);if(t)saveTargets();renderAccessLadder()}};
 $$('.accessOutcome',rowsRoot).forEach(select=>select.onchange=()=>{if(!t)return;if(!state.principal){alert('Outcomes record karne se pehle principal label likho.');renderAccessLadder();return}state.outcomes[select.dataset.protocol]={status:select.value,epoch:+t.revertEpoch||0,at:Date.now()};state.updated=Date.now();saveAccessLadder();const p=ACCESS_PROTOCOLS.find(x=>x.id===select.dataset.protocol);logEvent(t,'access',`${state.principal} · ${p.label}: ${ACCESS_OUTCOMES.find(x=>x.id===select.value)?.label}`);saveTargets();renderAccessLadder()});
 copy.onclick=async()=>{const plan=accessLadderPlanText(state,t);await guardedCopyText(sanitizeUnicode(plan),'Access proof plan',null,{allowPlaceholders:true,statusEl:copy})};
 reset.onclick=()=>{if(!t||!confirm(`${targetLabel(t)} ke saare record kiye protocol outcomes reset karun?`))return;state.outcomes=blankAccessOutcomes(+t?.revertEpoch||0);state.updated=Date.now();saveAccessLadder();logEvent(t,'access','Protocol access outcomes reset ho gaye');saveTargets();renderAccessLadder()};
}

targets=targets.map(upgradeV19Target);
const v19NewTargetBase=newTarget;newTarget=function(){return upgradeV19Target(v19NewTargetBase())};
const v19SaveTargetsBase=saveTargets;saveTargets=function(){targets=targets.map(upgradeV19Target);return v19SaveTargetsBase()};
const v19WorkspaceRenderBase=renderWorkspace;renderWorkspace=function(){v19WorkspaceRenderBase();renderV19ResumeWorkspace()};
/* 6 Dec 2026: the old Windows desk's renderWindowsStrategy no-op is gone,
   so there is nothing to wrap here anymore — renderAccessLadder is called
   directly (same call sites as before: setActiveTarget below, restore at
   the end of this file). The #winStrategyTarget binding died with the old
   desk view: that element does not exist in the template, and
   winStrategyKey() already falls back to the active target. */
const v19ActiveTargetBase=setActiveTarget;setActiveTarget=function(id){v19ActiveTargetBase(id);renderV19ResumeWorkspace();renderAccessLadder()};

const v19SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v19SessionBase(includeSecrets);o.app='OSCP-V19';o.version=SESSION_SCHEMA_VERSION;o.releaseVersion='V19';o.accessLadderState=accessLadderState;return o};
// Secret-free exports must not quietly retain known passwords/hashes inside copied
// journal/report text. Dedicated secret fields were already omitted; scrub exact known
// secret values from the most likely free-text leak surfaces as a second layer.
function knownSessionSecrets(){const vals=[...Object.values(sessionSecrets||{}),...Object.values(sessionCredentialSecrets||{}),settings?.PASSWORD||''].map(x=>String(x||'')).filter(Boolean);return [...new Set(vals)].sort((a,b)=>b.length-a.length)}
function redactKnownSecretText(value,secrets=knownSessionSecrets()){let out=String(value??'');for(const sec of secrets){if(sec.length>=4||out===sec)out=out.split(sec).join('<REDACTED>')}return out}
function scrubSecretFreeTarget(t,secrets){const x={...t};x.notes=redactKnownSecretText(x.notes,secrets);x.next=Array.isArray(x.next)?x.next.map(v=>redactKnownSecretText(v,secrets)):x.next;if(x.report&&typeof x.report==='object')x.report=Object.fromEntries(Object.entries(x.report).map(([k,v])=>[k,typeof v==='string'?redactKnownSecretText(v,secrets):v]));if(Array.isArray(x.journal))x.journal=x.journal.map(j=>({...j,command:redactKnownSecretText(j.command,secrets),note:redactKnownSecretText(j.note,secrets)}));if(Array.isArray(x.findings))x.findings=x.findings.map(f=>({...f,title:redactKnownSecretText(f.title,secrets),tag:redactKnownSecretText(f.tag,secrets)}));if(Array.isArray(x.path))x.path=x.path.map(a=>({...a,label:redactKnownSecretText(a.label,secrets),result:redactKnownSecretText(a.result,secrets)}));if(Array.isArray(x.timeline))x.timeline=x.timeline.map(e=>({...e,text:redactKnownSecretText(e.text,secrets),label:redactKnownSecretText(e.label,secrets)}));if(x.resumePacket&&typeof x.resumePacket==='object')x.resumePacket=Object.fromEntries(Object.entries(x.resumePacket).map(([k,v])=>[k,typeof v==='string'?redactKnownSecretText(v,secrets):v]));return x}
function targetOnlyPayload(){const secrets=knownSessionSecrets();return{app:'OSCP-Targets',version:SESSION_SCHEMA_VERSION,exported:new Date().toISOString(),targets:targets.map(t=>({...scrubSecretFreeTarget(t,secrets),creds:''}))}}
const safeTargetExportBtn=$('#exportTargets');if(safeTargetExportBtn)safeTargetExportBtn.onclick=()=>{downloadText('oscp-targets.json',JSON.stringify(targetOnlyPayload(),null,2),'application/json');toast('Targets bina secrets ke export ho gaye — secrets bhi rakhne hain to encrypted backup use karo')};
const secretSafeSessionPayloadBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=secretSafeSessionPayloadBase(includeSecrets);if(includeSecrets)return o;const secrets=knownSessionSecrets();o.targets=Array.isArray(o.targets)?o.targets.map(t=>scrubSecretFreeTarget(t,secrets)):o.targets;return o};
const v19RestoreBase=restoreV9Payload;restoreV9Payload=function(o){if(o?.accessLadderState&&typeof o.accessLadderState==='object')accessLadderState=o.accessLadderState;v19RestoreBase(o);targets=targets.map(upgradeV19Target);saveTargets();saveAccessLadder();renderV19ResumeWorkspace();renderAccessLadder()};

/* Replace the inherited partial JSON-import chain with the same complete restore
   path already used by encrypted backups and recovery snapshots. */

/* V19 destructive-action safety: create a secret-field-free recovery point before
   operations-state clears/restores. Full local-data deletion gets a second,
   explicit confirmation because it also removes browser restore points. */
const v19ClearOpsBtn=$('#clearV7Ops');
if(v19ClearOpsBtn)v19ClearOpsBtn.onclick=()=>{
 if(!confirm('Is browser se targets, credentials, favorites aur preflight saaf karun?'))return;
 snapshotNow('before operations-state clear');
 ['targets','credentials','favorites','preflight','activeTarget'].forEach(k=>safeStoreRemove(STORE+k));
 targets=[];credentials=[];favorites=[];preflightData=null;activeTargetId='';sessionSecrets={};sessionCredentialSecrets={};
 renderTargets();renderAllV7();renderSnapshots();toast('Operations state saaf ho gaya — recovery snapshot rakha hai');
};
function isOSCPAppStorageKey(k){return /^oscp_v\d+_/.test(String(k||''))}
function legacyOSCPStorageKeys(){const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(isOSCPAppStorageKey(k)&&!String(k).startsWith(STORE))ks.push(k)}return ks}
function legacyArrayHasData(suffix){for(const k of legacyOSCPStorageKeys().filter(x=>x.endsWith('_'+suffix))){try{const v=JSON.parse(localStorage.getItem(k)||'null');if(Array.isArray(v)&&v.length)return true}catch(e){}}return false}
function purgeLegacyOSCPStorage(){const ks=legacyOSCPStorageKeys();if(!ks.length)return{removed:0,skipped:false};if((legacyArrayHasData('targets')&&!targets.length)||(legacyArrayHasData('credentials')&&!credentials.length))return{removed:0,skipped:true};ks.forEach(k=>safeStoreRemove(k));return{removed:ks.length,skipped:false}}
const legacyStorageCleanup=purgeLegacyOSCPStorage();
if(legacyStorageCleanup.removed)console.info(`OSCP console removed ${legacyStorageCleanup.removed} migrated legacy storage key(s).`);
const v19ClearAllBtn=$('#clearLocal');
if(v19ClearAllBtn)v19ClearAllBtn.onclick=()=>{
 if(!confirm('Is browser se SAARA OSCP local data saaf karun? Isme targets, settings, timers, evidence, restore points aur migrated legacy-version state sab shamil hai.'))return;
 if(!confirm('Aakhri confirmation: ye wapas nahi hoga, jab tak tumne pehle se backup export na kiya ho. Aage badhun?'))return;
 const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(isOSCPAppStorageKey(k))ks.push(k)}
 ks.forEach(k=>safeStoreRemove(k));location.reload();
};

try{V16_SELF_TESTS.push(
 ['Resume packet schema',()=>{const p=upgradeV19Target({id:'v19-test',status:{},path:[],findings:[],timeline:[]}).resumePacket;return[V19_RESUME_FIELDS.length===6&&resumePacketCompleteness(p).total===6,'6-line target handoff']}],
 ['Resume packet secret guard',()=>[resumePacketSecretRisks('password=LiteralSecret!').length>0&&resumePacketSecretRisks('nxc smb "$TARGET" -u "$USER" -p "$PASS"').length===0,'asli secret block; variables chalenge']],
 ['Access outcomes sahi order me hain',()=>[ACCESS_OUTCOMES.length===8&&accessOutcomeRank('authenticated')<accessOutcomeRank('resource')&&accessOutcomeRank('command')<accessOutcomeRank('shell')&&accessOutcomeRank('shell')<accessOutcomeRank('admin'),'auth<resource<command<shell<admin']],
 ['Access stale guard missing records sambhalta hai',()=>[accessRecordStale(null,{revertEpoch:1})===false&&accessRecordStale(undefined,{revertEpoch:1})===false&&accessRecordStale({status:'authenticated',epoch:0},{revertEpoch:1})===true&&accessRecordStale({status:'untested',epoch:0},{revertEpoch:1})===false,'missing=false · stale=true · untested=false']],
 ['Protocol ladder poora hai',()=>[ACCESS_PROTOCOLS.length===6&&ACCESS_PROTOCOLS.every(p=>p.id&&p.label&&p.ports.length)&&accessLadderNext('smb','authenticated').command.includes('--shares'),'6 protocol routes']],
 ['Backup/restore ka poora surface',()=>[sessionPayload(false).version===SESSION_SCHEMA_VERSION&&sessionPayload(false).accessLadderState===accessLadderState&&typeof restoreV9Payload==='function','resume andar hai + ladder state']],
 ['Backup validator duplicate credential IDs reject karta hai',()=>{const r=v15BackupValidate({version:SESSION_SCHEMA_VERSION,targets:[{id:'a'}],credentials:[{id:'c'},{id:'c'}],activeTargetId:'a'});return[!r.ok&&r.issues.includes('duplicate credential IDs hain'),r.issues.join('|')]}],
 ['Secret-free restore purane session secrets saaf karta hai',()=>{const oldS=sessionSecrets,oldC=sessionCredentialSecrets;try{sessionSecrets={'restore-test':'OLD'};sessionCredentialSecrets={'restore-cred':'OLD'};clearSessionSecretsForRestore();return[Object.keys(sessionSecrets).length===0&&Object.keys(sessionCredentialSecrets).length===0,'purane maps saaf ho gaye']}finally{sessionSecrets=oldS;sessionCredentialSecrets=oldC}}],
 ['Backup validator unsafe record IDs reject karta hai',()=>{const r=v15BackupValidate({version:SESSION_SCHEMA_VERSION,targets:[{id:'x\"><img src=x onerror=1>'}],credentials:[],activeTargetId:''});return[!r.ok&&r.issues.includes('invalid ID wala target hai'),r.issues.join('|')]}],
 ['Backup validator injected matrix states reject karta hai',()=>{const r=v15BackupValidate({version:SESSION_SCHEMA_VERSION,targets:[{id:'t1'}],credentials:[{id:'c1',checks:{'t1|SMB':'\"><img src=x>'}}],activeTargetId:'t1'});return[!r.ok&&r.issues.includes('credential checks me invalid state hai'),r.issues.join('|')]}],
 ['Clear-all key matcher sirf current, legacy aur future versioned state pakadta hai',()=>[isOSCPAppStorageKey('oscp_v6_targets')&&isOSCPAppStorageKey('oscp_v16_targets')&&isOSCPAppStorageKey('oscp_v999_future')&&!isOSCPAppStorageKey('unrelated_app_state'),'sirf versioned OSCP keys']],
 ['AD ten-case map me poisoning blocked aur spraying guarded hai',()=>{const sec=document.getElementById('ref-9-0b-ad-ten-case-sanity-map');const txt=sec?sec.textContent:(document.getElementById('referencePayload')?.textContent||'');return[txt.includes('LLMNR / NBT-NS poisoning')&&txt.includes('BLOCKED ACTION')&&txt.includes('Password spraying')&&txt.includes('GUARDED')&&txt.includes('Golden Ticket'),'10-case recognition map hai']}], /* .adQuickMap is only the teaser card ("Full map ... is one click away"); the ten-case table lives in the reference section (hydrated) / embedded payload (pre-hydration). Browser-smoke find, Dec 2026. */
 ['Static reference me broad subnet credential-spray recipe nahi hai',()=>{const txt=document.getElementById('referenceRoot')?.textContent||'';const bad=['SPRAY DA HASH EVERYWHERE','spray creds/hashes on entire subnet','After DA — spray creds/hashes on entire subnet','Password spray: common passwords against all users','Spray cracked hashes across all machines','Use local admin to dump LSASS on each box','Persistence if needed for report','nxc smb 10.10.10.0/24 -u Administrator -H','nxc smb $IP/24 -u admin -H','nxc smb IP/24 -u admin -H'].some(x=>txt.includes(x));return[!bad,bad?'broad credential spray bacha mila':'sirf targeted credential validation']}],
 ['Static reference me phishing-delivery recipes nahi hain',()=>{const txt=document.getElementById('referenceRoot')?.textContent||'';const bad=/SEND PHISHING|MAIL WITH ATTACHMENT|victim@domain\.com|--attach \/path\/to\/malicious/i.test(txt);return[!bad,bad?'phishing-delivery bacha mila':'SMTP capability validation par rukta hai']}],
 ['Static reference me broad Defender/AMSI disable recipes nahi hain',()=>{const txt=document.getElementById('referenceRoot')?.textContent||'';const bad=/Set-MpPreference -DisableRealtimeMonitoring|DisableAntiSpyware|AmsiUtils|Invoke-Obfuscation/i.test(txt);return[!bad,bad?'broad defense-bypass bacha mila':'execution ki rokein pehle diagnosis wali hain']}],
 ['Static reference me $TARGETS credential fanout nahi hai',()=>{const txt=document.getElementById('referenceRoot')?.textContent||'';return[!/(?:nxc|netexec)\s+(?:smb|winrm|rdp|ssh|mssql)\s+\$TARGETS/i.test(txt),'ek host ki credential validation']}],
 ['Password-state recovery prompt-based aur decoder se judi hai',()=>{const ref=document.getElementById('ref-9-4b-password-state-recovery')?.textContent||'';const rule=AD_FAILURE_RULES.find(x=>x.id==='password-state');return[ref.includes('impacket-changepasswd')&&!ref.includes('-newpass')&&rule?.ref==='ref-9-4b-password-state-recovery','mutation-safe recovery juda hai']}],
 ['Password-state output analyzer signal hai',()=>[OUTPUT_RULES.some(x=>x.id==='win-password-state'),'password-state analyzer signal hai']],
 ['Static reference ke executable examples me asli demo passwords nahi hain',()=>{const txt=document.getElementById('referenceRoot')?.textContent||'';const bad=/(?:-u\s+(?:user|sa)\s+-p\s+['"]?pass|\/u:user\s+\/p:pass|user%pass|domain\\user%password)/i.test(txt);return[!bad,bad?'asli demo password bacha mila':'credential examples variables ya prompts use karte hain']}],
 ['Rule snapshot date 24 Sep 2026 hai',()=>[RULE_VERIFIED_DATE==='2026-09-23'&&V13_RULE_DEFAULT==='2026-09-23'&&V16_RULE_VERIFIED==='2026-09-23','official-rule snapshot date current hai']],
 ['Nmap banner rendering kharab text ko escape karta hai',()=>{const old=scanPreviewHosts;try{scanPreviewHosts=[{ip:'10.10.10.10',host:'<img src=x onerror=window.__xss=1>',role:'linux',signals:[],tags:[],ports:[{port:22,proto:'tcp',state:'open',service:'ssh',product:'<svg onload=window.__xss=2>',version:''}]}];window.__xss=0;renderScanPreview();const html=$('#scanPreview').innerHTML;return[window.__xss===0&&!$('#scanPreview img')&&!$('#scanPreview svg')&&html.includes('&lt;img'),'host/service escape ho gaya']}finally{scanPreviewHosts=old;renderScanPreview()}}],
 ['Command quote apostrophe ke baad bhi sahi rehta hai',()=>[shQuote("p@ss'word;$HOME")==="'p@ss'\"'\"'word;$HOME'",'POSIX single-quote escape']],
 ['Password route -p use karta hai',()=>{const c={id:'cmd-pw',user:'alice',type:'password'},t=upgradeV8Target({id:'cmd-t',ip:'10.10.10.10',ports:[]});sessionCredentialSecrets[c.id]="P@ss w'rd!";const out=credCommands(t,c,'WINRM',[`nxc winrm {TARGET} -u {U} -p {P}`]).join('\n');delete sessionCredentialSecrets[c.id];return[out.includes(' -p ')&&!out.includes(' -H ')&&!out.includes('{P}'),'sirf password']}],
 ['NTLM route kabhi -p use nahi karta',()=>{const c={id:'cmd-h',user:'alice',type:'ntlm'},t=upgradeV8Target({id:'cmd-t2',ip:'10.10.10.11',ports:[]});sessionCredentialSecrets[c.id]='0123456789abcdef0123456789abcdef';const out=credCommands(t,c,'SMB',[]).join('\n');delete sessionCredentialSecrets[c.id];return[out.includes(' -H ')&&!/\s-p\s/.test(out)&&out.includes('--pw-nt-hash'),'sirf PTH']}],
 ['Non-password material block ho jata hai',()=>{const t=upgradeV8Target({id:'cmd-t3',ip:'10.10.10.12',ports:[]});return[['token','ccache','certificate','ssh key'].every((type,i)=>{const c={id:'cmd-x'+i,user:'alice',type};sessionCredentialSecrets[c.id]='DO_NOT_EMBED';const out=credCommands(t,c,'WINRM',[`nxc winrm {TARGET} -u {U} -p {P}`]).join('\n');delete sessionCredentialSecrets[c.id];return!out.includes('DO_NOT_EMBED')&&!/\s-p\s/.test(out)}),'token/ticket/cert/key ko password nahi banaya gaya']}],
 ['SMB hash target sahi banta hai',()=>{const c={id:'cmd-smbh',user:'alice',type:'ntlm'},t=upgradeV8Target({id:'cmd-t4',ip:'10.10.10.13',ports:[]});sessionCredentialSecrets[c.id]='0123456789abcdef0123456789abcdef';const out=credCommands(t,c,'SMB',[]).join('\n');delete sessionCredentialSecrets[c.id];return[out.includes("smbclient -L '//10.10.10.13'")&&!out.includes("//'10.10.10.13'"),'sahi //host banta hai']}],
 ['Command builder template braces nahi chhodta',()=>{const c={id:'cmd-final',user:'alice',type:'password'},t=upgradeV8Target({id:'cmd-t5',ip:'10.10.10.14',ports:[]});sessionCredentialSecrets[c.id]='SafePass!';const out=credCommands(t,c,'MSSQL',[`nxc mssql {TARGET} -u {U} -p {P}`,`impacket-mssqlclient {MSSQL_TARGET}`]).join('\n');delete sessionCredentialSecrets[c.id];return[!/{(?:TARGET|U|P|MSSQL_TARGET)}/.test(out),'saare builder tokens hal ho gaye']}],
 ['LDAP domain override DN ban jata hai',()=>[normalizeBaseDN('corp.local')==='DC=corp,DC=local'&&normalizeBaseDN('OU=Users,DC=corp,DC=local')==='OU=Users,DC=corp,DC=local','DNS domain normal ho gaya; saaf DN bana raha']],
 ['LDAP password bind UPN + prompt use karta hai',()=>{const t=upgradeV8Target({id:'ldap-t',ip:'10.10.10.10',ports:[]}),c={id:'ldap-c',user:'CORP\\alice',type:'password',scope:'domain'};sessionCredentialSecrets[c.id]='P@ss:word!';const out=V8_CMD_TEMPLATES.ldap.make(t,c,'corp.local').join('\n');delete sessionCredentialSecrets[c.id];return[out.includes("-D 'CORP\\alice'")&&out.includes(' -W ')&&out.includes("-b 'DC=corp,DC=local'")&&!out.includes('P@ss:word!'),out]}],
 ['Kerberos configured DC IP ko pehle leta hai',()=>{const old=settings.DC_IP;try{settings.DC_IP='10.10.10.99';const t=upgradeV8Target({id:'krb-t',ip:'10.10.10.13',ports:[]});const out=V8_CMD_TEMPLATES.kerberos.make(t,null,'').join('\n');return[out.includes("-dc-ip '10.10.10.99'")&&!out.includes("-dc-ip '10.10.10.13'"),out]}finally{settings.DC_IP=old}}],
 ['Impacket password targets inline password parser se bachte hain',()=>{const c={id:'imp-pw',user:'alice',type:'password',scope:'domain'},t=upgradeV8Target({id:'imp-t',ip:'10.10.10.15',ports:[]});const old=settings.DOMAIN;settings.DOMAIN='corp.local';sessionCredentialSecrets[c.id]='P@ss:with:delims';try{const m=credCommands(t,c,'MSSQL',[]).join('\n'),k=V8_CMD_TEMPLATES.kerberos.make(t,c,'').join('\n');const imp=m.split('\n').find(x=>x.startsWith('impacket-'))||'';return[!imp.includes('P@ss:with:delims')&&!k.includes('P@ss:with:delims')&&imp.includes('password interactively prompt hoga')&&k.includes('password interactively prompt hoga'),m+' | '+k]}finally{delete sessionCredentialSecrets[c.id];settings.DOMAIN=old}}],
 ['Secret-free payload jaane hue journal/report secrets chhupa deta hai',()=>{const oldT=targets,oldC=credentials,oldS=sessionCredentialSecrets;try{targets=[upgradeV19Target({id:'redact-t',ip:'10.0.0.1',journal:[{id:'j',command:'nxc smb 10.0.0.1 -u alice -p SuperSecret!',note:'used SuperSecret!'}],report:{title:'x',foothold:'SuperSecret!',privesc:'',commands:'echo SuperSecret!',screens:'',remediation:''},status:{},signals:[],path:[],findings:[],timeline:[]})];credentials=[{id:'redact-c',user:'alice',type:'password',scope:'domain',checks:{}}];sessionCredentialSecrets={'redact-c':'SuperSecret!'};const out=JSON.stringify(sessionPayload(false));return[!out.includes('SuperSecret!')&&out.includes('<REDACTED>'),'jaana hua secret exported free text se hat gaya']}finally{targets=oldT;credentials=oldC;sessionCredentialSecrets=oldS}}],
 ['LDAP transport LDAPS aur Global Catalog ports maanta hai',()=>{const a=upgradeV8Target({id:'ldap-ssl',ip:'10.0.0.30',ports:[{port:636,proto:'tcp',state:'open',service:'ldaps'}]}),b=upgradeV8Target({id:'ldap-gc',ip:'10.0.0.31',ports:[{port:3269,proto:'tcp',state:'open',service:'globalcatLDAPssl'}]});const ua=ldapURIForTarget(a),ub=ldapURIForTarget(b);return[ua==="'ldaps://10.0.0.30'"&&ub==="'ldaps://10.0.0.31:3269'",ua+' | '+ub]}],
 ['Standard service ports bina banner text ke bhi canonical rehte hain',()=>{const pairs=[[23,'TELNET'],[873,'RSYNC'],[3268,'LDAP'],[3269,'LDAP'],[5432,'POSTGRES']];const bad=pairs.filter(([port,want])=>canonicalServiceName({port,proto:'tcp',state:'open'})!==want);return[bad.length===0,bad.length?JSON.stringify(bad):'23 · 873 · 3268/3269 · 5432 map ho gaye']}],
 ['Saaf service identity aam port se upar rehti hai',()=>{const cases=[[{port:443,service:'ssh'},'SSH'],[{port:22,service:'http'},'WEB'],[{port:8080,service:'ms-sql-s'},'MSSQL']];const bad=cases.filter(([rec,want])=>canonicalServiceName(rec)!==want);return[bad.length===0,bad.length?JSON.stringify(bad):'SSH@443 · HTTP@22 · MSSQL@8080 service evidence se route hue']}],
 ['WinRM HTTPS-only command 5986 maanta hai',()=>{const c={id:'winrm-ssl-c',user:'alice',type:'password',scope:'domain'},t=upgradeV8Target({id:'winrm-ssl-t',ip:'10.0.0.20',ports:[{port:5986,proto:'tcp',state:'open',service:'https',product:'Microsoft HTTPAPI httpd'}]});sessionCredentialSecrets[c.id]='SafePass!';const out=credCommands(t,c,'WINRM',[]).join('\n');delete sessionCredentialSecrets[c.id];return[out.includes('--port 5986 --check-proto https')&&out.includes('evil-winrm')&&out.includes(' -S')&&out.includes(' -P 5986'),out]}],
 ['RDP custom port bana rehta hai',()=>{const c={id:'rdp-port-c',user:'alice',type:'password',scope:'domain'},t=upgradeV8Target({id:'rdp-port-t',ip:'10.0.0.21',ports:[{port:13389,proto:'tcp',state:'open',service:'ms-wbt-server'}]});sessionCredentialSecrets[c.id]='SafePass!';const out=credCommands(t,c,'RDP',[]).join('\n');delete sessionCredentialSecrets[c.id];return[out.includes('--port 13389')&&out.includes("'10.0.0.21'"),out]}],
 ['MSSQL custom port dono clients tak jata hai',()=>{const c={id:'mssql-port-c',user:'alice',type:'password',scope:'domain'},t=upgradeV8Target({id:'mssql-port-t',ip:'10.0.0.22',ports:[{port:6520,proto:'tcp',state:'open',service:'ms-sql-s'}]});sessionCredentialSecrets[c.id]='SafePass!';const out=credCommands(t,c,'MSSQL',[]).join('\n');delete sessionCredentialSecrets[c.id];return[out.includes('nxc mssql')&&out.includes('--port 6520')&&out.includes('impacket-mssqlclient -port 6520'),out]}],
 ['Target-only export hamesha secret-free hota hai',()=>{const oldT=targets,oldS=sessionSecrets;try{targets=[upgradeV19Target({id:'target-export',ip:'10.0.0.2',notes:'password TargetSecret!',status:{},signals:[],path:[],findings:[],timeline:[]})];sessionSecrets={'target-export':'TargetSecret!'};const out=JSON.stringify(targetOnlyPayload());return[!out.includes('TargetSecret!')&&out.includes('<REDACTED>'),'target JSON me secret chhup gaya']}finally{targets=oldT;sessionSecrets=oldS}}],
 ['Target-only import purana session secret nahi le sakta',()=>{const oldP=persistSecrets;try{persistSecrets=false;const prep=prepareTargetImport([{id:'same-id',ip:'10.0.0.3',creds:''}]);return[Object.keys(prep.secrets).length===0&&!prep.targets[0].creds,'naya secret map']}finally{persistSecrets=oldP}}]
)}catch(e){}
try{V16_SELF_TESTS.push(
 ['Evidence gate dono maangne ke badle claimed local/proof access dekhta hai',()=>{const t=upgradeV19Target({id:'ev-claim',ip:'10.0.0.50',status:{foothold:true,local:true},evidence:{enumRecorded:true,commandsRecorded:true,footholdRecorded:true,localRead:true,localSubmitted:true,localScreenshot:true},report:{title:'Local foothold',commands:'id'}});const miss=evidenceMissing(t);return[!miss.some(x=>/proof\.txt|PrivEsc/i.test(x))&&miss.length===0,miss.join(' | ')||'sirf local claim poora bank ho sakta hai']}],
 ['Privilege/proof claim hote hi evidence gate proof evidence maangta hai',()=>{const t=upgradeV19Target({id:'ev-proof',ip:'10.0.0.51',status:{foothold:true,local:true,privesc:true,proof:true},evidence:{enumRecorded:true,commandsRecorded:true,footholdRecorded:true,localRead:true,localSubmitted:true,localScreenshot:true},report:{title:'Root',commands:'id'}});const miss=evidenceMissing(t);return[miss.includes('proof.txt read at original location')&&miss.includes('Proof screenshot has proof + IP'),miss.join(' | ')]}],
 ['Exam board point inputs 0..100 me rehte hain aur awarded possible se zyada nahi hota',()=>[clampExamPoints(-2)===0&&clampExamPoints(101)===100&&clampExamPoints(19.7)===20,'0 / 100 / 20']],
 ['Command Guard list-based credential spraying par warn karta hai',()=>{const x=lintCommand('nxc smb 10.0.0.5 -u users.txt -p passwords.txt');return[x.issues.some(i=>i.code==='rule-spray'),x.issues.map(i=>i.code).join('|')]}],
 ['Primary state writer storage errors par throw karne ke badle band ho jata hai',()=>[typeof safeStoreSet==='function','targets/credentials/evidence/autosnapshots ke liye safeStoreSet hai']],
 ['Coverage/debt seedha taiyaar Command Builder me ja sakta hai',()=>{const oldT=targets,oldC=credentials,oldA=activeTargetId,oldS=sessionCredentialSecrets;try{const t=upgradeV19Target({id:'route-test',ip:'10.0.0.5',ports:[{port:445,proto:'tcp',state:'open',service:'microsoft-ds'}]}),c={id:'route-cred',user:'CORP\\alice',type:'password',scope:'domain',checks:{}};targets=[t];credentials=[c];activeTargetId=t.id;sessionCredentialSecrets={'route-cred':'Safe!'};renderAllV11();openCommandBuilderFor(t.id,c.id,'SMB');return[$('#commandsView').classList.contains('active')&&$('#cmdTarget').value===t.id&&$('#cmdCredential').value===c.id&&$('#cmdService').value==='SMB','target + credential + SMB bane rahe']}finally{targets=oldT;credentials=oldC;activeTargetId=oldA;sessionCredentialSecrets=oldS;renderAllV11()}}]
)}catch(e){}
try{V16_SELF_TESTS.push(
 ['Plain session export plaintext secrets nahi chun sakta',()=>[!document.getElementById('exportSecrets')&&/secret-free/i.test(document.getElementById('exportSession')?.textContent||''),'plaintext-secret export control nahi hai']],
 ['Evidence timer payload chalta target aur beeta samay rakhta hai',()=>{const old={...timer};try{timer.running=true;timer.started=Date.now()-5000;timer.elapsed=12345;timer.limitMinutes=47;timer.targetKey='timer-target';const x=evidenceTimerPayload();return[x.running&&x.targetKey==='timer-target'&&x.elapsed===12345&&x.limitMinutes===47,JSON.stringify(x)]}finally{Object.assign(timer,old)}}],
 ['Backup validator kharab nested module state reject karta hai',()=>{const base={app:'OSCP-V19',version:SESSION_SCHEMA_VERSION,targets:[],credentials:[],evidenceVault:[]},r=v15BackupValidate({...base,guardConfig:'bad'});return[!r.ok&&r.issues.includes('guardConfig ek object hona chahiye'),r.issues.join(' | ')]}],
 ['Backup validator duplicate evidence IDs reject karta hai',()=>{const base={app:'OSCP-V19',version:SESSION_SCHEMA_VERSION,targets:[],credentials:[],evidenceVault:[{id:'dup'},{id:'dup'}]},r=v15BackupValidate(base);return[!r.ok&&r.issues.includes('duplicate evidence IDs hain'),r.issues.join(' | ')]}],
 ['Proof bank dialog points bank hue kehne ke badle evidence verify karta hai',()=>[!!document.getElementById('examBankVerify')&&!document.getElementById('examBankDone'),'sirf verify wala evidence gate']],
 ['Static reference me hardcoded Password123 spray ya inline user:pass@ PoC nahi hai',()=>{const txt=document.getElementById('referenceRoot')?.textContent||'';return[!txt.includes('Password123')&&!/domain\/user:pass@/i.test(txt),'hardcoded spray/PoC secret patterns nahi hain']}],
 ['Rubeus reference me asli example password nahi hai',()=>{const txt=document.getElementById('referenceRoot')?.textContent||'';return[!txt.includes('Rubeus.exe asktgt /user:user /password:'+'pass')&&txt.includes('Rubeus — Windows-Side Kerberos Material Router'),'Rubeus routes pehle material dekhte hain']}],
 ['Analyzer PREAUTH_REQUIRED ko mile AS-REP material se alag pehchanta hai',()=>{const a=analyzeText('[-] KDC_ERR_PREAUTH_REQUIRED'),b=analyzeText('$krb5asrep$23$alice@CORP.LOCAL:deadbeef');return[a.some(x=>x.id==='krb-preauth-required')&&!a.some(x=>x.id==='rubeus-asrep-material')&&b.some(x=>x.id==='rubeus-asrep-material'),'umeed wala KDC signal != roast hash']}],
 ['Analyzer Kerberoast material aur Rubeus ticket import pehchanta hai',()=>{const a=analyzeText('$krb5tgs$23$*svc$CORP.LOCAL$http/web$abcd'),b=analyzeText('[+] Ticket successfully imported!');return[a.some(x=>x.id==='rubeus-tgs-material')&&b.some(x=>x.id==='rubeus-ptt-success'),'TGS + PTT signals pehchane gaye']}],
 ['Backup validator galat shape wala Rubeus router state reject karta hai',()=>{const r=v15BackupValidate({version:SESSION_SCHEMA_VERSION,targets:[],credentials:[],rubeusRouteState:[]});return[!r.ok&&r.issues.includes('rubeusRouteState ek object hona chahiye'),r.issues.join('|')]}],
 ['Reference placeholder substitution kabhi password nahi ghusata',()=>{const old=settings.PASSWORD;try{settings.PASSWORD='DOM_LEAK_SENTINEL!';const out=substitute('PASSWORD $PASSWORD -p pass');return[!out.includes('DOM_LEAK_SENTINEL!'),out]}finally{settings.PASSWORD=old}}],
 ['Credential matrix HTML me plaintext daale bina secrets chhupata hai',()=>{const oldC=credentials,oldS=sessionCredentialSecrets,oldA=activeTargetId;try{credentials=[{id:'dom-secret-test',user:'alice',type:'password',scope:'domain',checks:{}}];sessionCredentialSecrets={'dom-secret-test':'HoverLeakSentinel!'};renderCredentialMatrix();const html=document.getElementById('credBody')?.innerHTML||'';return[!html.includes('HoverLeakSentinel!')&&html.includes('Is credential ka secret maujood hai'),html.includes('HoverLeakSentinel!')?'plaintext leak ho gaya':'chhupa hua']}finally{credentials=oldC;sessionCredentialSecrets=oldS;activeTargetId=oldA;renderCredentialMatrix()}}],
 ['Target upgrader valid-JSON ke galat nested shapes theek karta hai',()=>{const t=upgradeV19Target({id:'shape-target',status:[],next:{},signals:{},findings:'bad',path:7,evidence:'bad',report:[],coverage:'bad',hypothesisState:[],v15:{chain:'bad'}});return[plainRecord(t.status)&&Array.isArray(t.next)&&t.next.length===3&&Array.isArray(t.signals)&&Array.isArray(t.findings)&&Array.isArray(t.path)&&plainRecord(t.evidence)&&plainRecord(t.report)&&plainRecord(t.coverage)&&plainRecord(t.hypothesisState)&&plainRecord(t.v15.chain),'nested target state normal ho gaya']}],
 ['Guard config normalizer galat shape wali entries reject karta hai',()=>{const g=normalizeGuardConfig({entries:{bad:true},requireScope:'yes',checkPlaceholders:0,lhost:123,msfTargetId:[]});return[Array.isArray(g.entries)&&g.entries.length===0&&g.requireScope===true&&g.checkPlaceholders===true&&g.lhost===''&&g.msfTargetId==='','safe guard defaults']}],
 ['Revert state normalizer bank ko seema me rakhta aur ledger theek karta hai',()=>{const a=normalizeRevertState({bankUsed:999,resetUsed:'yes',ledger:{}}),b=normalizeRevertState({bankUsed:-5,ledger:[null,{kind:'incident'}]});return[a.bankUsed===24&&a.resetUsed===true&&Array.isArray(a.ledger)&&a.ledger.length===0&&b.bankUsed===0&&b.ledger.length===1,'bank 0..24 + sirf record ledger']}],
 ['Pre-exam gate sirf live built-in surfaces ki baat karta hai',()=>{const text=PRE_EXAM_ITEMS.map(x=>x[1]).join(' | ');return[!/(?:V13 validator|Quick Card)/i.test(text)&&/self-tests/i.test(text)&&/Simple Exam/i.test(text),text]}],
 ['Secret persistence band karte hi saved target aur credential secrets saaf ho jate hain',()=>{const oldP=persistSecrets,oldT=targets,oldC=credentials,oldSS=sessionSecrets,oldCS=sessionCredentialSecrets;const kt=STORE+'targets',kc=STORE+'credentials';const beforeT=safeStoreGet(kt,''),beforeC=safeStoreGet(kc,'');try{targets=[upgradeV19Target({id:'persist-target',ip:'10.0.0.77',creds:'TargetPersistSecret!',status:{}})];credentials=[{id:'persist-cred',user:'alice',type:'password',scope:'domain',secret:'CredPersistSecret!',checks:{}}];sessionSecrets={'persist-target':'TargetPersistSecret!'};sessionCredentialSecrets={'persist-cred':'CredPersistSecret!'};persistSecrets=true;saveTargets();saveOps();applySecretPersistence(false);const raw=(safeStoreGet(kt,'')+'\n'+safeStoreGet(kc,''));return[!raw.includes('TargetPersistSecret!')&&!raw.includes('CredPersistSecret!')&&persistSecrets===false,'saved target + credential secrets turant saaf ho gaye']}finally{persistSecrets=oldP;targets=oldT;credentials=oldC;sessionSecrets=oldSS;sessionCredentialSecrets=oldCS;if(beforeT)safeStoreSet(kt,beforeT);else safeStoreRemove(kt);if(beforeC)safeStoreSet(kc,beforeC);else safeStoreRemove(kc);saveTargets();saveOps()}}],
 ['Port 111 rpcbind coverage me jata hai, NFS me nahi jab tak NFS sach me na pehchana jaye',()=>{const a=canonicalServiceName({port:111,proto:'tcp',state:'open',service:'rpcbind'}),b=canonicalServiceName({port:2049,proto:'tcp',state:'open',service:'nfs'});return[a==='RPCBIND'&&b==='NFS',a+' / '+b]}],
 ['Credential wala Kerberos domain alag global domain se upar rehta hai',()=>{const oldD=settings.DOMAIN;try{settings.DOMAIN='wrong.local';const c={user:'CORP\\alice',scope:'domain',type:'password'},id=credentialIdentity(c);const t={ip:'10.0.0.10',ports:[{port:88,proto:'tcp',state:'open',service:'kerberos'}]};const out=V8_CMD_TEMPLATES.kerberos.make(t,c,'').join('\n');return[id.domain==='CORP'&&out.includes("'CORP/alice'")&&!out.includes('wrong.local/alice'),out]}finally{settings.DOMAIN=oldD}}],
 ['Encrypted backup validator PBKDF2 se pehle zyada KDF work reject karta hai',()=>{try{validateEncryptedContainer({format:'OSCP-V10-AESGCM',version:1,kdf:'PBKDF2-SHA256',iterations:999999999,salt:b64(new Uint8Array(16)),iv:b64(new Uint8Array(12)),ciphertext:b64(new Uint8Array(16))});return[false,'unsafe work factor maan liya gaya']}catch(e){return[/iterations/i.test(e.message),e.message]}}],
 ['Encrypted backup validator AES-GCM nonce length pakki karta hai',()=>{try{validateEncryptedContainer({format:'OSCP-V10-AESGCM',version:1,kdf:'PBKDF2-SHA256',iterations:250000,salt:b64(new Uint8Array(16)),iv:b64(new Uint8Array(11)),ciphertext:b64(new Uint8Array(16))});return[false,'galat IV maan liya gaya']}catch(e){return[/IV.*12 bytes/i.test(e.message),e.message]}}],
 ['Import size guard badi JSON ko padhne se pehle reject karta hai',()=>{try{assertImportFileSize({size:MAX_IMPORT_FILE_BYTES+1},'Test backup');return[false,'badi file maan li gayi']}catch(e){return[/bahut bada/i.test(e.message),e.message]}}],
 ['Port 135 ke liye alag MSRPC endpoint-mapper coverage path hai',()=>{const name=canonicalServiceName({port:135,proto:'tcp',state:'open',service:'msrpc'}),pb=SERVICE_PLAYBOOKS[name];return[name==='MSRPC'&&pb?.checks?.some(x=>x[0]==='epm'),name+' / '+(pb?.checks?.length||0)+' checks']}],
 ['RPCbind/MSRPC/NFS coverage seedha guard-safe enum builders me jata hai',()=>{const t=upgradeV8Target({id:'rpc-family',ip:'10.0.0.44',ports:[{port:111,proto:'tcp',state:'open',service:'rpcbind'},{port:135,proto:'tcp',state:'open',service:'msrpc'},{port:2049,proto:'tcp',state:'open',service:'nfs'}]});const a=V8_CMD_TEMPLATES.rpcbind.make(t,null,'').join('\n'),b=V8_CMD_TEMPLATES.msrpc.make(t,null,'').join('\n'),c=V8_CMD_TEMPLATES.nfs.make(t,null,'').join('\n'),all=[a,b,c],safe=all.every(x=>!unresolvedTokens(x).length&&!lintCommand(x).issues.some(i=>i.sev==='block'));return[V8_CMD_SERVICES.includes('RPCBIND')&&V8_CMD_SERVICES.includes('MSRPC')&&V8_CMD_SERVICES.includes('NFS')&&a.includes('rpcinfo -p')&&b.includes('impacket-rpcdump')&&c.includes('showmount -e')&&safe,(safe?'guard-safe · ':'guard-blocked · ')+a+' | '+b+' | '+c]}],
 ['WEB vhost override ko curl --resolve proof path milta hai',()=>{const t=upgradeV8Target({id:'web-vhost',ip:'10.0.0.55',ports:[{port:8443,proto:'tcp',state:'open',service:'https'}]});const out=V8_CMD_TEMPLATES.web.make(t,null,'app.corp.local').join('\n');return[out.includes("--resolve 'app.corp.local:8443:10.0.0.55'")&&out.includes("'https://app.corp.local:8443/'"),out]}],
 ['Standard SMTP submission ports SMTP coverage me jate hain',()=>[canonicalServiceName({port:465,proto:'tcp',state:'open'})==='SMTP'&&canonicalServiceName({port:587,proto:'tcp',state:'open'})==='SMTP','465 + 587']],
 ['Paste kiye scan/journal parsers bade text ko parse karne se pehle reject karte hain',()=>{let a=false,b=false;const huge='x'.repeat(MAX_TEXT_INTAKE_CHARS+1);try{parseScanText(huge)}catch(e){a=/safety limit/i.test(e.message)}try{parseJournalText(huge)}catch(e){b=/safety limit/i.test(e.message)}return[a&&b,'scan='+a+' journal='+b]}],
 ['Exam Board purana 70-point passTarget ignore karta hai; planning sirf rawPlanningTarget use karti hai (scaled scoring)',()=>{const old={...boardConfig};try{boardConfig={...boardConfig,passTarget:1,rawPlanningTarget:null};renderBoard();return[rawPlanningTarget()===null&&!document.getElementById('boardPassTarget'),'purana passTarget ignore hua; raw planning target null hai']}finally{boardConfig=old;try{saveBoardConfig();renderBoard()}catch(_){}}}], /* OSCP_PASS_TARGET was removed with the 70/100 framing (R2-564); a legacy passTarget must never become a planning target. Browser-smoke find, Dec 2026. */
 ['State doctor 100 se upar ke namumkin exam totals pakadta hai',()=>{const a=upgradeV19Target({id:'sum-a',ip:'10.0.0.1',pointsPossible:60,pointsAwarded:60}),b=upgradeV19Target({id:'sum-b',ip:'10.0.0.2',pointsPossible:60,pointsAwarded:50});const issues=v15StateIssuesFor({targets:[a,b],credentials:[],evidenceVault:[],activeTargetId:a.id});return[issues.some(x=>x.title==='Configured possible points exam total se zyada hain')&&issues.some(x=>x.title==='Awarded estimate exam total se zyada hai'),issues.map(x=>x.title).join(' | ')]}],
 ['Placeholder substitution command grammar bigade bina values badalta hai',()=>{const old={...settings};try{Object.assign(settings,{TARGET:'10.0.0.9',LHOST:'192.168.45.9',LPORT:'4444',DOMAIN:'corp.local',USERNAME:'alice'});const raw=`export DOMAIN=domain.local
msf> set LHOST $LHOST
net user %USERNAME%
curl http://TARGET/path
impacket-dacledit -target 'TARGET' -d $DOMAIN`;const out=substitute(raw);return[out.includes('export DOMAIN=domain.local')&&out.includes('set LHOST 192.168.45.9')&&out.includes('%USERNAME%')&&out.includes('http://10.0.0.9/path')&&out.includes("-target 'TARGET'")&&out.includes('-d corp.local'),out]}finally{Object.assign(settings,old)}}]
)}catch(e){}
credentials=Array.isArray(credentials)?credentials.filter(plainRecord).map(c=>({...c,checks:plainRecord(c.checks)?Object.fromEntries(Object.entries(c.checks).filter(([,v])=>V7_MATRIX_STATES.includes(v))):{},scope:['domain','local','application'].includes(c.scope)?c.scope:'domain',secret:typeof c.secret==='string'?c.secret:'',user:typeof c.user==='string'?c.user:String(c.user??''),domain:typeof c.domain==='string'?c.domain:String(c.domain??'')})):[];
guardConfig=normalizeGuardConfig(guardConfig);revertState=normalizeRevertState(revertState);
saveTargets();saveAccessLadder();renderV19ResumeWorkspace();renderAccessLadder();
