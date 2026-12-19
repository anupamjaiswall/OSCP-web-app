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
  {id:'context',title:'1. Context / baseline',why:'Jab tak controller, route, FQDN aur time context sahi na hon, Kerberos aur LDAP errors ka koi matlab nahi.',
   win:['context'],cmdFrom:'win',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'auth',title:'2. Authenticate karo / credential validate karo',why:'Issued password, hash, ticket ya anonymous access alag-alag starting points hain. Authentication ek baar prove karo, spray mat karo.',
   win:['initial'],cmdFrom:'win',/* Round 2 #83/#95: Ref now derives from the winning step (9.0A) — override removed */
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'visibility',title:'3. Visibility / enumerate karo',why:'Technique chunne se pehle permissions, shares, users, groups aur reachable member hosts padho. Authenticated [+] ka matlab admin nahi hai.',
   win:['visibility'],cmdFrom:'win',/* Round 2 #83: Ref now derives from the winning step (9.1) — override removed */
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'kerberos',title:'4. Kerberoast / AS-REP',why:'Tickets sirf discovered SPN/user candidates ke liye request karo. PREAUTH_REQUIRED roastable hash nahi hai; no-preauth hi prerequisite hai.',
   win:['kerberos'],cmdFrom:'win',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'graph',title:'5. Graph / BloodHound attack path',why:'Graph apni asli identity se collect karo, apne controlled principal se shuru karo, phir har promising outgoing edge manually validate karo.',
   win:['graph'],cmdFrom:'win',
   open:'bloodhoundAclView',openLabel:'BloodHound ACL reference kholo →'},
  {id:'certs',title:'6. AD CS (ESC) — sirf tab jab CA/template ho',why:'ESC label ek hypothesis hai. Koi bhi request se pehle CA hai ya nahi, enabled template, effective enrollment permissions, target identity aur authentication prerequisites check karo.',
   win:['certs'],cmdFrom:'win',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'edgeControl',title:'7. Edge plans — pehle control prove karo',why:'Edge turant shell nahi deta. Source principal, target object, exact right, effective context aur reversible plan pehchano.',
   win:['control'],cmdFrom:'win',anchor:'ref-9-6b-ad-acl-chaining-and-nested-group-review',
   open:'adStrategyView',openLabel:'BloodHound edge planner kholo →'},
  {id:'material',title:'8. Credential reuse / pass-the-hash / ticket',why:'Password, NTLM hash, ccache, certificate aur key ek-dusre ki jagah nahi chalte. Authentication ko admin rights se alag prove karo.',
   win:['material'],cmdFrom:'win',
   open:'adStrategyView',openLabel:'Credential material router kholo →'},
  {id:'edge',title:'9. Edge plans — ek validated edge execute karo',why:'Edge ek menu hai, command nahi. Exact edge chuno, pre-state aur rollback save karo, phir sabse kam change karo.',
   win:['edge'],cmdFrom:'win',
   risk:'ForceChangePassword me KOI SAFE GENERIC ROLLBACK NAHI hai jab tak purana password pata na ho. RBCD: flush kabhi use mat karo. Har plan apna rollback batata hai — koi bhi write karne se pehle planner kholo.',
   open:'adStrategyView',openLabel:'BloodHound edge planner kholo →'},
  {id:'rubeus',title:'10. Jo material hai usse Rubeus route chuno (READ-ONLY)',why:'Sirf Windows foothold par — Kali se Impacket use karo (9.4). Route haath me jo material hai, usi se chuno — session, usernames, SPN, NTLM, AES key, ticket, password ya delegation — yaad se nahi. Read-only: is entry ko check karne se KOI winning step done mark nahi hota.',
   win:[],noCheck:true,cmdFrom:'rubeus-session',anchor:'ref-9-4a-rubeus-material-router',
   open:'adStrategyView',openLabel:'Rubeus router kholo →'},
  {id:'proveMember',title:'11. Prove karo — member-host shell / admin access',why:'Successful SMB bind shell nahi hai aur graph path domain compromise nahi hai. Ek member-host shell ya admin access prove karo.',
   win:['member'],cmdFrom:'win', /* Round 2 #83/#102: Ref derives from the winning step (9.11) — override removed */
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'pivot',title:'12. Nayi identity / shell → local privesc → dobara collect',why:'Har naya token, hash, ticket, certificate, route ya privileged session ek alag edge khol sakta hai. Jahan zaroori ho Windows local privesc karo, phir graph aur rights dobara collect karo.',
   win:['pivot'],cmdFrom:'win',
   open:'privescUnifiedView',openLabel:'PrivEsc — Ek Jagah →'},
  {id:'proveFinish',title:'13. Prove karo — domain objective + proof bank karo',why:'Sirf wahi objective claim karo jo asal me prove hua ho. Aage badhne se pehle interactive proof, host/IP, principal/privilege, reversible changes, commands aur evidence sambhal lo.',
   win:['finish'],cmdFrom:'win',
   open:'adStrategyView',openLabel:'AD tools →'},
  {id:'close',title:'14. Rollback / close (READ-ONLY CHECKLIST)',why:'Har temporary change restore karo, object dobara padho, nayi identity se dobara collect karo, aur aage badhne se pehle reproduction record karo. Read-only: ye entry KOI winning step done mark nahi karti.',
   win:[],noCheck:true,cmdFrom:'note',cmd:'# Rollback / close checklist — koi command blindly copy karne ke liye nahi hai.\n# 1. Changed object dobara list karo aur saved pre-state se compare karo.\n# 2. Us edge ke liye recorded exact DACL/backup file restore karo.\n# 3. Nayi identity ke under BloodHound dobara collect karo aur reproduction record karo.',
   anchor:'ref-9-6b-v19-bloodhound-edge-execution-desk',
   risk:'Badla hua object dobara list karo aur save ki hui pre-state se compare karo. Saari Shadow Credentials keys kabhi clear mat karo aur galat file se DACL restore mat karo.',
   open:'adStrategyView',openLabel:'AD tools →'}
 ];

 function adSteps(){return (window.OSCP_AD_WINNING_STEPS&&window.OSCP_AD_WINNING_STEPS.steps)||[]}
 function findWin(id){return adSteps().find(s=>s.id===id)||null}
 function hubCmd(step){
  if(step.cmdFrom==='note')return step.cmd||'';
  if(step.cmdFrom==='rubeus-session'){
   const wb=window.OSCP_AD_WORKBENCH;
   const route=wb&&wb.rubeusRoutes?wb.rubeusRoutes.find(r=>r.id==='session'):null;
   return route?route.commands:'Rubeus router available nahi — AD tools kholo. Sirf Windows foothold par; Kali se Impacket use karo (9.4).';
  }
  const s=findWin(step.win[0]);
  return s?s.cmd:'';
 }
 function adHubTargetKey(){const s=$('#adHubTarget');return s?.value||activeTargetId||'__unassigned__'}
 function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined&&text!==null)n.textContent=text;return n}

 function renderAdHub(){
  const sel=$('#adHubTarget'),body=$('#adHubBody');if(!sel||!body)return;
  const old=sel.value;
  sel.replaceChildren(new Option('Koi exam target select nahi','__unassigned__'),...targets.map(t=>new Option(targetLabel(t),t.id)));
  sel.value=(old&&[...sel.options].some(o=>o.value===old))?old:(activeTargetId&&targets.some(t=>t.id===activeTargetId)?activeTargetId:'__unassigned__');
  const key=adHubTargetKey();
  const state=(window.OSCP_AD_WINNING_STEPS?.getState?.()||{})[key]||{};
  const checking=HUB.filter(h=>!h.noCheck);
  const done=checking.filter(h=>state[h.win[0]]).length;
  const setText=(id,txt)=>{const n=$(id);if(n)n.textContent=txt};
  setText('#adHubDone',done+'/'+checking.length+' checking steps ho gaye');
  setText('#adHubPct',Math.round(done/checking.length*100)+'%');
  const hint=$('#adHubTargetHint'),t=targets.find(x=>x.id===key);
  if(hint){hint.replaceChildren();if(t){const b=el('b',null,targetLabel(t));hint.append(document.createTextNode('Select kiya: '),b)}else hint.textContent='Koi exam target select nahi — target chunne tak checks disabled hain; progress kisi target par save NAHI hota.';}
  const wbOk=!!(window.OSCP_AD_WORKBENCH&&window.OSCP_AD_WORKBENCH.edgePlans&&window.OSCP_AD_WORKBENCH.rubeusRoutes);
  setText('#adHubEdgeCount',wbOk?(window.OSCP_AD_WORKBENCH.edgePlans.length+' edge plans · '+window.OSCP_AD_WORKBENCH.rubeusRoutes.length+' Rubeus routes AD tools view me'):'Planners available nahi — AD tools load nahi hue');

  const cards=HUB.map(h=>{
   const checked=!h.noCheck&&!!state[h.win[0]];
   const card=el('div','winStrategyStep'+(checked?' done':''));
   const head=el('div','row');head.style.justifyContent='space-between';head.style.alignItems='flex-start';
   const label=el('label');
   if(h.noCheck){
    label.append(el('span','chip','READ-ONLY — koi winning step mark nahi karta'),document.createTextNode(' '),el('b',null,h.title));
   }else{
    const check=document.createElement('input');check.type='checkbox';check.className='adHubCheck';check.dataset.step=h.id;check.checked=checked;check.disabled=(key==='__unassigned__');
    const strong=el('b',null,h.title);label.append(check,document.createTextNode(' '),strong);
   }
   const actions=el('div','row');
   const copy=el('button','btn adHubCopy',h.cmdFrom==='note'?'Checklist copy karo':'Copy karo');copy.type='button';copy.dataset.step=h.id;
   const ref=el('button','btn adHubRef','Ref →');ref.type='button';ref.dataset.ref=h.anchor||findWin(h.win[0])?.anchor||'';
   const open=el('button','btn adHubOpen',h.openLabel);open.type='button';open.dataset.view=h.open;
   actions.append(copy,ref,open);head.append(label,actions);card.append(head);
   card.append(el('div','winStrategyWhy',h.why));
   card.append(el('pre','winStrategyCmd',hubCmd(h)));
   if(h.risk)card.append(el('div','winStrategyWhy','Risk / rollback: '+h.risk));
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
   const d1=document.getElementById('adHubDone');if(d1)d1.textContent=doneN+'/'+checking.length+' checking steps ho gaye';
   const d2=document.getElementById('adHubPct');if(d2)d2.textContent=Math.round(doneN/checking.length*100)+'%';
  });
  body.querySelectorAll('.adHubCopy').forEach(b=>b.onclick=async()=>{
   const h=HUB.find(s=>s.id===b.dataset.step);if(!h)return;
   await guardedCopyText(sanitizeUnicode(hubCmd(h)),'AD hub command',null,{allowPlaceholders:true,statusEl:b});
  });
  body.querySelectorAll('.adHubRef').forEach(b=>b.onclick=()=>openRef(b.dataset.ref));
  body.querySelectorAll('.adHubOpen').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
 }

 $('#adHubTarget')?.addEventListener('change',renderAdHub);
 $('#adHubReset')?.addEventListener('click',()=>{
  const k=adHubTargetKey();
  if(confirm('Is target ke liye AD hub checklist reset karun? Isse mapped AD winning steps bhi reset ho jayenge.')){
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
  ['AD hub order matches winning-step order',()=>{const h=HUB.filter(x=>!x.noCheck).flatMap(x=>x.win);const s=adSteps().map(x=>x.id);return[JSON.stringify(h)===JSON.stringify(s),h.join(',')]}],
  ['AD hub Ref anchors resolve',()=>{const bad=HUB.filter(h=>!(h.anchor||findWin(h.win[0])?.anchor));const eff=h=>h.anchor||findWin(h.win[0])?.anchor;const ec=HUB.find(h=>h.id==='edgeControl'),e=HUB.find(h=>h.id==='edge');return[bad.length===0&&eff(ec)!==eff(e),bad.length?'unresolved: '+bad.map(h=>h.id).join(','):'all 14 anchors resolve; edgeControl ≠ edge (effective anchors)']}],
  ['AD hub reaches all 14 edge plans',()=>{const n=(window.OSCP_AD_WORKBENCH&&window.OSCP_AD_WORKBENCH.edgePlans)?window.OSCP_AD_WORKBENCH.edgePlans.length:0;const opens=HUB.filter(x=>x.open==='adStrategyView'&&(x.id==='edgeControl'||x.id==='edge')).length;return[n===14&&opens===2,'14 edge plans via hub steps 7 + 9']}],
  ['AD hub adds no storage key',()=>[typeof window.OSCP_AD_WINNING_STEPS?.getState==='function','progress reuses adWinningSteps store']],
  ['AD hub edge + Rubeus planners reachable',()=>[!!window.OSCP_AD_WORKBENCH&&window.OSCP_AD_WORKBENCH.edgePlans.length>=14&&window.OSCP_AD_WORKBENCH.rubeusRoutes.length===8,'14 edge plans · 8 Rubeus routes']]
 )}catch(e){}

 window.OSCP_AD_HUB={steps:HUB,render:renderAdHub};
 renderAdHub();
})();
