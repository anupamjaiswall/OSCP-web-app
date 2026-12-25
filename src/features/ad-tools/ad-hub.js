/* ===== Active Directory — One Place =====
   One AD hub in the same pattern as the unified privesc desk. The AD chain
   in order, each step with Why, exact command, Copy and Ref to an existing
   anchor (no ids renamed). Commands are built at runtime from the AD
   winning steps (OSCP_AD_WINNING_STEPS.steps) where a step maps to one,
   so the hub can never drift from the AD winning steps. Edge plans,
   credential routes and Rubeus routes are NOT copied here: the hub links
   to the planners/routers in the AD tools view, which is where their
   full prereq/read/action/verify/rollback text lives. The hub has 14
   entries: 12 checking steps that map all 12 winning steps exactly once
   each, plus 2 read-only entries (Rubeus route, Rollback/close) that
   check NO winning step — they are links/checklists, not progress.
   Round 2 #83/#196 (completed in Round 2 verification, 30 Nov 2026): a hub
   entry's Ref anchor is derived from its mapped winning step unless the
   entry sets anchor: explicitly. Only three explicit anchors remain, all
   deliberate: edgeControl (#81, whose gate differs from the execution
   desk) and the two read-only entries rubeus + close, which map to NO
   winning step (win:[]) so there is nothing to derive from. The 'edge'
   entry's literal was deleted 30 Nov 2026 — it duplicated its winning
   step's anchor exactly, so render-time derivation returns the same value.
   Progress is NOT a new store: checking a hub step checks its mapped
   AD winning step(s) in STORE+'adWinningSteps' for this target, so old
   AD progress is preserved. No new storage key. No innerHTML here. */
(function(){
 'use strict';
 if(window.__OSCP_AD_HUB_READY__)return;
 window.__OSCP_AD_HUB_READY__=true;

 /* win: AD winning-step ids that this hub step marks done.
    cmdFrom: 'win' = command from the first mapped winning step;
    'rubeus-session' = the read-only Rubeus session route;
    'note' = fixed checklist text in step.cmd (no winning step).
    noCheck: true = read-only entry; it has win:[] and its checkbox is
    replaced by a READ-ONLY label, so it can never double-count a
    winning step. anchor: only when the hub deliberately differs from
    the mapped winning step's anchor (#848); otherwise the Ref button
    derives it from OSCP_AD_WINNING_STEPS at render time. */
 const HUB=[
  {id:'context',title:'1. Context / baseline',why:'Kerberos and LDAP errors are meaningless until the controller, route, FQDN and time context are correct.',
   win:['context'],cmdFrom:'win',
   risk:'Read-only context checks — nothing on the target changes, so there is nothing to roll back. The risk is acting on a wrong DC, route or clock and misreading every Kerberos/LDAP error after it.',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'auth',title:'2. Authenticate / validate credential',why:'Issued password, hash, ticket or anonymous access are different starting points. Prove authentication once, do not spray.',
   win:['initial'],cmdFrom:'win',/* Round 2 #83/#95: Ref now derives from the winning step (the AD start section) — override removed */
   risk:'One validation attempt with the material in hand — repeated guesses risk account lockout. No target change to roll back; stop and re-check the credential source if authentication fails.',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'visibility',title:'3. Visibility / enumerate',why:'Read permissions, shares, users, groups and reachable member hosts before choosing a technique. An authenticated [+] is not admin.',
   win:['visibility'],cmdFrom:'win',/* Round 2 #83: Ref now derives from the winning step (7.1) — override removed */
   risk:'Read-only enumeration — no rollback needed. Keep queries scoped to the domain and hosts in scope; broad or noisy enumeration wastes exam time and can trip monitoring.',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'kerberos',title:'4. Kerberoast / AS-REP',why:'Request tickets only for discovered SPN/user candidates, then CRACK offline (hashcat -m 13100 Kerberoast / -m 18200 AS-REP) before reusing any material. PREAUTH_REQUIRED is not a roastable hash; no-preauth is the prerequisite.',
   win:['kerberos'],cmdFrom:'win',
   risk:'Ticket requests are logged on the DC and only help once cracked offline — no target change to roll back. Request tickets only for discovered SPN/no-preauth candidates; a PREAUTH_REQUIRED reply is not a hash.',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'graph',title:'5. Graph / BloodHound attack path',why:'Collect the graph under your real identity, start at your controlled principal, then validate each promising outgoing edge manually.',
   win:['graph'],cmdFrom:'win',
   risk:'Collection is read-only but noisy, and the collection file holds the whole domain graph — keep it local, never upload it. Rollback: delete the local collection when done; re-collect after each new identity.',
   open:'bloodhoundAclView',openLabel:'BloodHound ACL reference →'},
  {id:'certs',title:'6. AD CS (ESC) — only when CA/template exists',why:'An ESC label is a hypothesis. Check CA presence, enabled template, effective enrollment permissions, target identity and authentication prerequisites before any request.',
   win:['certs'],cmdFrom:'win',
   risk:'This step is a check, not a request: enrolling for a certificate creates a credential. Do not request until CA, template, enrollment rights and target identity are proven; a wrongly issued cert must be removed/revoked per the planner.',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'edgeControl',title:'7. Edge plans — prove control first',why:'An edge does not grant an instant shell. Identify source principal, target object, exact right, effective context and a reversible plan.',
   win:['control'],cmdFrom:'win',anchor:'ref-9-6b-ad-acl-chaining-and-nested-group-review',
   risk:'No write yet — this step proves the edge and names the rollback. Save the object\'s pre-state (exact DACL/rights) before step 8; without pre-state there is no safe rollback.',
   open:'adStrategyView',openLabel:'Open BloodHound edge planner →'},
  {id:'edge',title:'8. Edge plans — execute one validated edge',why:'An edge is a menu, not a command. Pick the exact edge, save pre-state and rollback, then do the minimum change.',
   win:['edge'],cmdFrom:'win',
   risk:'ForceChangePassword has NO SAFE GENERIC ROLLBACK when the old password is unknown. RBCD: never use flush. Each plan lists its own rollback — open the planner before any write.',
   open:'adStrategyView',openLabel:'Open BloodHound edge planner →'},
  {id:'material',title:'9. Credential reuse / pass-the-hash / ticket',why:'Password, NTLM hash, ccache, certificate and key are not interchangeable. Prove authentication separately from admin rights.',
   win:['material'],cmdFrom:'win',
   risk:'Reusing a password/hash/ticket can lock the account or alert monitoring, and authentication is not admin rights. Prove each separately; rollback is to stop, close the session and discard extra copies of the material.',
   open:'adStrategyView',openLabel:'Credential material router →'},
  {id:'rubeus',title:'10. Rubeus route by material you have (READ-ONLY)',why:'Windows foothold only — from Kali use Impacket (7.4). Choose the route from the material actually in hand — session, usernames, SPN, NTLM, AES key, ticket, password or delegation — not from memory. Read-only: checking this entry marks NO winning step done.',
   win:[],noCheck:true,cmdFrom:'rubeus-session',anchor:'ref-9-4a-rubeus-material-router',
   risk:'Read-only route selection from the material in hand — do not run dump-style actions from this step. Tickets you create live in your session; clear them when the route is done and record what was used.',
   open:'adStrategyView',openLabel:'Open Rubeus router →'},
  {id:'proveMember',title:'11. Prove — member-host shell / admin access',why:'A successful SMB bind is not a shell and a graph path is not domain compromise. Prove one member-host shell or admin access.',
   win:['member'],cmdFrom:'win', /* Round 2 #83/#102: Ref derives from the winning step (7.10) — override removed */
   risk:'Prove the shell/admin access with the smallest check, then bank it. Rollback: close the session and remove any file you uploaded, recording exactly what was placed where.',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'pivot',title:'12. New identity / shell → local privesc → re-collect',why:'Every new token, hash, ticket, certificate, route or privileged session may open a different edge. Do Windows local privesc where necessary, then re-collect the graph and rights.',
   win:['pivot'],cmdFrom:'win',
   risk:'Local privesc and re-collection can leave tools, files or changed settings on the member host — record each one as you go so step 14 can remove/restore it. A new identity may also invalidate the old graph: re-collect, do not assume.',
   open:'privescUnifiedView',openLabel:'PrivEsc — One Place →'},
  {id:'proveFinish',title:'13. Prove — domain objective + bank proof',why:'Only claim the objective actually proven. Preserve interactive proof, host/IP, principal/privilege, reversible changes, commands and evidence before moving on.',
   win:['finish'],cmdFrom:'win',
   risk:'Bank proof and evidence before any cleanup — rollback before banking destroys the record. Claim only the objective actually proven, with host/IP, principal and privilege noted.',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'close',title:'14. Rollback / close (READ-ONLY CHECKLIST)',why:'Restore every temporary change, re-read the object, re-collect under the new identity, and record reproduction before moving on. Read-only: this entry marks NO winning step done.',
   win:[],noCheck:true,cmdFrom:'note',cmd:'# Rollback / close checklist — no command to copy blindly.\n# 1. Re-list the changed object and compare with the saved pre-state.\n# 2. Restore the exact DACL/backup file recorded for that edge.\n# 3. Re-collect BloodHound under the new identity and record reproduction.',
   anchor:'ref-9-6b-v19-bloodhound-edge-execution-desk',
   risk:'Re-list the changed object and compare with the saved pre-state. Never clear all Shadow Credentials keys or restore a DACL from the wrong file.',
   open:'adStrategyView',openLabel:'AD tools →'}
 ];

 function adSteps(){return (window.OSCP_AD_WINNING_STEPS&&window.OSCP_AD_WINNING_STEPS.steps)||[]}
 function findWin(id){return adSteps().find(s=>s.id===id)||null}
 function hubCmd(step){
  if(step.cmdFrom==='note')return step.cmd||'';
  if(step.cmdFrom==='rubeus-session'){
   const wb=window.OSCP_AD_WORKBENCH;
   const route=wb&&wb.rubeusRoutes?wb.rubeusRoutes.find(r=>r.id==='session'):null;
   return route?route.commands:'Rubeus router unavailable — open AD tools. Windows foothold only; from Kali use Impacket (7.4).';
  }
  const s=findWin(step.win[0]);
  return s?s.cmd:'';
 }
 function adHubTargetKey(){const s=$('#adHubTarget');return s?.value||activeTargetId||'__unassigned__'}
 function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined&&text!==null)n.textContent=text;return n}

 function renderAdHub(){
  const sel=$('#adHubTarget'),body=$('#adHubBody');if(!sel||!body)return;
  const old=sel.value;
  sel.replaceChildren(new Option('No exam target selected','__unassigned__'),...targets.map(t=>new Option(targetLabel(t),t.id)));
  sel.value=(old&&[...sel.options].some(o=>o.value===old))?old:(activeTargetId&&targets.some(t=>t.id===activeTargetId)?activeTargetId:'__unassigned__');
  const key=adHubTargetKey();
  const state=(window.OSCP_AD_WINNING_STEPS?.getState?.()||{})[key]||{};
  const checking=HUB.filter(h=>!h.noCheck);
  const done=checking.filter(h=>state[h.win[0]]).length;
  const setText=(id,txt)=>{const n=$(id);if(n)n.textContent=txt};
  setText('#adHubDone',done+'/'+checking.length+' checking steps · '+HUB.length+' cards');
  setText('#adHubPct',Math.round(done/checking.length*100)+'%');
  const hint=$('#adHubTargetHint'),t=targets.find(x=>x.id===key);
  if(hint){hint.replaceChildren();if(t){const b=el('b',null,targetLabel(t));hint.append(document.createTextNode('Selected: '),b)}else hint.textContent='No exam target selected — checks are disabled until a target is chosen; progress is NOT saved to a target.';}
  const wbOk=!!(window.OSCP_AD_WORKBENCH&&window.OSCP_AD_WORKBENCH.edgePlans&&window.OSCP_AD_WORKBENCH.rubeusRoutes);
  setText('#adHubEdgeCount',wbOk?(window.OSCP_AD_WORKBENCH.edgePlans.length+' edge plans · '+window.OSCP_AD_WORKBENCH.rubeusRoutes.length+' Rubeus routes in the AD tools view'):'Planners unavailable — AD tools failed to load');

  const firstOpen=(HUB.find(h=>!h.noCheck&&!state[h.win[0]])||{}).id;
  const firstOpenId=firstOpen;
  const cards=HUB.map(h=>{
   const checked=!h.noCheck&&!!state[h.win[0]];
   const card=el('div','winStrategyStep'+(checked?' done':''));
   const head=el('div','row');head.style.justifyContent='space-between';head.style.alignItems='flex-start';
   const label=el('label');
   if(h.noCheck){
    label.append(el('span','chip','READ-ONLY — marks no winning step'),document.createTextNode(' '),el('b',null,h.title));
   }else{
    const check=document.createElement('input');check.type='checkbox';check.className='adHubCheck';check.dataset.step=h.id;check.checked=checked;check.disabled=(key==='__unassigned__');
    const strong=el('b',null,h.title);label.append(check,document.createTextNode(' '),strong);
   }
   const actions=el('div','row');
   const copy=el('button','btn adHubCopy',h.cmdFrom==='note'?'Copy checklist':'Copy');copy.type='button';copy.dataset.step=h.id;
   const ref=el('button','btn adHubRef','Ref →');ref.type='button';ref.dataset.ref=h.anchor||findWin(h.win[0])?.anchor||'';
   const open=el('button','btn adHubOpen',h.openLabel);open.type='button';open.dataset.view=h.open;
   actions.append(copy,ref,open);head.append(label,actions);card.append(head);
   card.append(el('div','winStrategyWhy',h.why));
   /* 24 Dec 2026 backlog: same card anatomy as Best Tools — summary
      (title + why + Copy/Ref/Open) always visible, command and risk
      expand on demand. The first unchecked step opens by default: it
      is the next step, so its command is already on screen. */
   const detail=el('details','cardDetail');
   if(!h.noCheck&&!checked&&h.id===firstOpenId)detail.open=true;
   detail.append(el('summary',null,h.risk?'Command, risk & rollback':'Command'));
   detail.append(el('pre','winStrategyCmd',hubCmd(h)));
   if(h.risk)detail.append(el('div','winStrategyWhy','Risk / rollback: '+h.risk));
   card.append(detail);
   return card;
  });
  body.replaceChildren(...cards);
  body.querySelectorAll('.adHubCheck').forEach(x=>x.onchange=()=>{
   const h=HUB.find(s=>s.id===x.dataset.step);if(!h)return;
   const k=adHubTargetKey();
   h.win.forEach(id=>window.OSCP_AD_WINNING_STEPS?.setStep?.(k,id,x.checked));
   /* R2-473: update this card + the counters in place — a full re-render destroys focus. */
   const card=x.closest('.winStrategyStep');if(card)card.classList.toggle('done',x.checked);
   const st=(window.OSCP_AD_WINNING_STEPS?.getState?.()||{})[k]||{};
   const checking=HUB.filter(hh=>!hh.noCheck);
   const doneN=checking.filter(hh=>st[hh.win[0]]).length;
   const d1=document.getElementById('adHubDone');if(d1)d1.textContent=doneN+'/'+checking.length+' checking steps · '+HUB.length+' cards';
   const d2=document.getElementById('adHubPct');if(d2)d2.textContent=Math.round(doneN/checking.length*100)+'%';
  });
  body.querySelectorAll('.adHubCopy').forEach(b=>b.onclick=async()=>{
   const h=HUB.find(s=>s.id===b.dataset.step);if(!h)return;
   await guardedCopyText(sanitizeUnicode((typeof substitute==='function'?substitute(hubCmd(h)):hubCmd(h))),'AD hub command',null,{allowPlaceholders:true,statusEl:b});
  });
  body.querySelectorAll('.adHubRef').forEach(b=>b.onclick=()=>openRef(b.dataset.ref));
  body.querySelectorAll('.adHubOpen').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
 }

 $('#adHubTarget')?.addEventListener('change',renderAdHub);
 $('#adHubReset')?.addEventListener('click',()=>{
  const k=adHubTargetKey();
  if(confirm('Reset the AD hub checklist for this target? This also resets the mapped AD winning steps.')){
   HUB.forEach(h=>h.win.forEach(id=>window.OSCP_AD_WINNING_STEPS?.setStep?.(k,id,false)));
   renderAdHub();
  }
 });
 $('#adHubBank')?.addEventListener('click',()=>document.getElementById('examBankBtn')?.click());

 const baseSwitch=switchView;
 switchView=function(id){baseSwitch(id);if(id==='adHubView')renderAdHub()};

 try{V16_SELF_TESTS.push(
  ['AD hub is 14 entries: 12 checking steps + 2 read-only',()=>[HUB.length===14&&HUB.filter(h=>!h.noCheck).length===12&&HUB.filter(h=>h.noCheck).length===2&&HUB.every(h=>['id','title','why','win'].every(k=>String(h[k]||'').trim()||Array.isArray(h[k]))),'14 entries · 12 checking · 2 read-only']],
  ['AD hub maps every winning step exactly once',()=>{
   const mapped=[];HUB.filter(h=>!h.noCheck).forEach(h=>h.win.forEach(id=>mapped.push(id)));
   const all=adSteps().map(s=>s.id);
   return[all.length===12&&all.every(id=>mapped.filter(x=>x===id).length===1),'AD winning steps 12/12 mapped, each exactly once']}],
  ['AD hub read-only steps check no winning step',()=>{
   const ro=HUB.filter(h=>h.noCheck);
   return[ro.length===2&&ro.every(h=>h.win.length===0)&&ro.map(h=>h.id).join(',')==='rubeus,close','rubeus + close read-only']}],
  ['AD hub Rubeus fallback is read-only inventory only',()=>{const wb=window.OSCP_AD_WORKBENCH,rt=wb&&wb.rubeusRoutes?wb.rubeusRoutes.find(r=>r.id==='session'):null;const c=hubCmd(HUB.find(h=>h.id==='rubeus'));return[!!rt&&c===rt.commands&&c.includes('klist')&&!c.includes('dump'),'workbench session route, klist + triage only, no dump']}],
  ['AD hub order: prove edge, execute, then reuse',()=>{const h=HUB.filter(x=>!x.noCheck).flatMap(x=>x.win);const want=['context','initial','visibility','kerberos','graph','certs','control','edge','material','member','pivot','finish'];return[JSON.stringify(h)===JSON.stringify(want),h.join(',')]}],
  ['AD hub Ref anchors resolve',()=>{const bad=HUB.filter(h=>!(h.anchor||findWin(h.win[0])?.anchor));const eff=h=>h.anchor||findWin(h.win[0])?.anchor;const ec=HUB.find(h=>h.id==='edgeControl'),e=HUB.find(h=>h.id==='edge');return[bad.length===0&&eff(ec)!==eff(e),bad.length?'unresolved: '+bad.map(h=>h.id).join(','):'all 14 anchors resolve; edgeControl ≠ edge (effective anchors)']}],
  ['AD hub reaches all 14 edge plans',()=>{const n=(window.OSCP_AD_WORKBENCH&&window.OSCP_AD_WORKBENCH.edgePlans)?window.OSCP_AD_WORKBENCH.edgePlans.length:0;const opens=HUB.filter(x=>x.open==='adStrategyView'&&(x.id==='edgeControl'||x.id==='edge')).length;return[n===14&&opens===2,'14 edge plans via hub steps 7 + 9']}],
  ['AD hub adds no storage key',()=>[typeof window.OSCP_AD_WINNING_STEPS?.getState==='function','progress reuses adWinningSteps store']],
  /* 24 Dec 2026 recovery audit (D4): the expand label promised risk &
     rollback on all 14 steps but only steps 9 and 14 carried the text. */
  ['AD hub every step carries risk/rollback',()=>[HUB.every(h=>String(h.risk||'').trim().length>20),HUB.filter(h=>h.risk).length+'/14 steps with risk/rollback']],
  ['AD hub edge + Rubeus planners reachable',()=>[!!window.OSCP_AD_WORKBENCH&&window.OSCP_AD_WORKBENCH.edgePlans.length>=14&&window.OSCP_AD_WORKBENCH.rubeusRoutes.length===8,'14 edge plans · 8 Rubeus routes']]
 )}catch(e){}

 window.OSCP_AD_HUB={steps:HUB,render:renderAdHub};
 renderAdHub();
})();
