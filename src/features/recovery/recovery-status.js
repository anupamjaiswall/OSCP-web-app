(()=>{
'use strict';
const $id=id=>document.getElementById(id);
function snapshot(){
  let dirty=false,lastSnapshot=0,backupAt=0,backupKind='backup',storageFailed=false;
  try{dirty=!!v9Dirty}catch(_){}
  try{lastSnapshot=Number(lastSnapshotAt)||0}catch(_){}
  try{backupAt=Number(externalBackupMeta?.at)||0;backupKind=String(externalBackupMeta?.kind||'backup')}catch(_){}
  try{storageFailed=!!__oscpStorageWriteWarned}catch(_){}
  let backupFresh=!!backupAt&&Date.now()-backupAt<=getFreshMinutes()*60000;
  try{
    const core=window.OSCP_RELIABILITY_CORE;
    if(core&&typeof core.backupFreshness==='function'){
      const mins=getFreshMinutes();
      backupFresh=core.backupFreshness({at:backupAt,kind:backupKind},Date.now(),mins*60000).fresh;
    }
  }catch(e){}
  return{dirty,lastSnapshot,backupAt,backupKind,backupFresh,storageFailed};
}
function latestSafetySnapshot(){
  try{return autosnapshots.find(s=>s?.kind==='safety')||autosnapshots.find(s=>/^before\b/i.test(String(s?.reason||'')))||null}catch(_){return null}
}
function renderUndo(){
  const b=$id('undoSafetySnapshot'),meta=$id('undoSafetyMeta');if(!b||!meta)return;
  const s=latestSafetySnapshot();b.disabled=!s;
  meta.textContent=s?'Latest safety point: '+new Date(Number(s.at)||0).toLocaleString()+' · '+String(s.reason||'pre-change snapshot'):'No pre-destructive safety snapshot is currently retained.';
}
function restoreLatestSafety(){
  const s=latestSafetySnapshot();if(!s){renderUndo();return false}
  const when=new Date(Number(s.at)||0).toLocaleString(),reason=String(s.reason||'pre-change snapshot');
  if(!confirm('Restore the latest pre-destructive safety snapshot?\n\n'+when+' · '+reason+'\n\nCurrent state will first receive its own recovery snapshot, then live state will be replaced.'))return false;
  try{
    assertRestorableBackup(s.payload);
    const payload=s.payload;
    if(snapshotNow('before quick safety restore')===false)throw new Error('Could not create the pre-restore recovery point');
    restoreV9Payload(payload);render();toast('Latest safety snapshot restored');return true;
  }catch(err){alert('Safety restore blocked: '+(err?.message||err));render();return false}
}
function render(){
  try{renderBackupBadges();renderReadiness()}catch(e){}
  renderUndo();
  const el=$id('recoveryFreshness');if(!el)return;
  const s=snapshot(),snap=s.lastSnapshot?new Date(s.lastSnapshot).toLocaleString():'none yet';
  if(s.storageFailed){el.dataset.state='bad';el.textContent='Recovery risk: browser storage reported a write failure. Export a full session backup now.';return}
  if(s.dirty&&!s.backupFresh){el.dataset.state='warn';el.textContent='Recovery risk: core state changed since the last restore point and the external backup is stale or missing. Last restore point: '+snap+'.';return}
  if(s.dirty){el.dataset.state='warn';el.textContent='Core state changed since the last restore point. External '+s.backupKind+' backup is fresh. Last restore point: '+snap+'.';return}
  el.dataset.state=s.backupFresh?'good':'warn';
  el.textContent='Core target/operations state matches the latest restore point ('+snap+'). '+(s.backupFresh?'External '+s.backupKind+' backup is fresh.':'External backup is stale or missing.');
}
function wrap(name,after){
  try{
    const base=globalThis[name];
    if(typeof base!=='function'||base.__oscpRecoveryWrapped)return;
    const wrapped=function(...args){const out=base.apply(this,args);after();return out};
    wrapped.__oscpRecoveryWrapped=true;globalThis[name]=wrapped;
  }catch(_){}
}

/* ===== Clock helpers (#19, #56-#59) — layered on core's clock.
   #512/#535: single source of truth — prefer core's computed clockDates()
   over re-reading raw localStorage on every tick, so the helpers can never
   disagree with the clock view within a session. Storage is only the
   fallback when core has no computed dates yet. */
function clockStored(){
  try{
    if(typeof clockDates==='function'){const d=clockDates();if(d)return d;}
  }catch(e){}
  try{const raw=localStorage.getItem('oscp_v16_examClock');if(!raw)return null;const o=JSON.parse(raw);if(!o||!o.start)return null;const start=new Date(o.start);if(Number.isNaN(+start))return null;return{start,attackEnd:new Date(+start+(23*60+45)*60000),reportEnd:new Date(+start+(23*60+45)*60000+24*60*60000)}}catch(e){return null}
}
function fmtClock(d){try{return d.toLocaleString()}catch(e){return String(d)}}
function fmtClockUTC(d){try{return d.toUTCString()}catch(e){return String(d)}}
function renderClockHelpers(){
  const d=clockStored(),now=new Date();
  const utc=$id('clockUtcLine'),warn=$id('clockTimeWarn'),label=$id('clockDeadlineLabel'),warns=$id('clockWarnings'),expired=$id('clockExpiredLine');
  if(utc){
    if(!d){utc.textContent='No exam start set. Times below are your browser local time ('+((Intl.DateTimeFormat().resolvedOptions().timeZone)||'local')+').';}
    else{
      /* #56: local + UTC/GMT, timezone labelled. */
      utc.textContent='Start (local, '+((Intl.DateTimeFormat().resolvedOptions().timeZone)||'local time')+'): '+fmtClock(d.start)+' · Start (UTC/GMT): '+fmtClockUTC(d.start);
    }
  }
  if(warn){
    if(!d)warn.textContent='';
    else if(now>new Date(+d.start+5*60000)&&now<d.attackEnd)warn.textContent='Note: start time is in the past — the countdown is already running. Check it against the proctor/control-panel time.';
    else if(+d.start-now>24*60*60000)warn.textContent='Warning: start time is more than 24 hours ahead — check the date and the proctor/control-panel time.';
    else warn.textContent='';
  }
  if(label){
    /* #59: both deadlines with absolute times; report is 24h after attack end. */
    label.textContent=d?('Attack ends '+fmtClock(d.attackEnd)+' · report due '+fmtClock(d.reportEnd)+' (24h later)'):'Set the exam start time to see both deadlines.';
  }
  if(warns){
    if(!d){warns.textContent='';}
    else{
      const attackMin=Math.floor((+d.attackEnd-now)/60000),reportMin=Math.floor((+d.reportEnd-now)/60000);
      const msgs=[];
      /* #58/#510: staged warnings, exclusive bands — the 10-min warning
         replaces the 30-min one (which replaces the 60-min one), so the
         user is never told it is the "30-minute warning" with 7 min left;
         the report warning is a single line, not a duplicate. */
      if(attackMin>0&&attackMin<=10)msgs.push('⚠ '+attackMin+' min left in the attack window — submit proof values NOW. (10-minute warning)');
      else if(attackMin>0&&attackMin<=30)msgs.push('⚠ 30-minute warning: attack ends in '+attackMin+' min.');
      else if(attackMin>0&&attackMin<=60)msgs.push('⚠ '+attackMin+' min left in the attack window — submit proof values NOW.');
      else if(attackMin>60&&attackMin<=90)msgs.push('Attack window ends in ~'+attackMin+' min — start closing proofs.');
      if(attackMin<=0&&reportMin>0)msgs.push('Attack window ended. Report deadline in '+Math.floor(reportMin/60)+'h '+(reportMin%60)+'m — upload within 24h of attack end.');
      if(attackMin>0&&reportMin>0&&reportMin<=10)msgs.push('⚠ Report deadline in '+reportMin+' min — upload now.');
      else if(attackMin>0&&reportMin>0&&reportMin<=60)msgs.push('⚠ Report deadline in '+reportMin+' min.');
      warns.textContent=msgs.join(' ');
    }
  }
  if(expired){
    /* #186: EXPIRED is distinct from 00:00:00, on an aria-live line. */
    if(!d)expired.textContent='';
    else if(now>=d.reportEnd)expired.textContent='EXPIRED — report deadline passed.';
    else if(now>=d.attackEnd)expired.textContent='EXPIRED — attack window ended; reporting window open.';
    else expired.textContent='';
  }
}
function wireClockButtons(){
  const clearBtn=$id('clearExamClock');
  if(clearBtn&&!clearBtn.__oscpClockWrapped&&typeof clearBtn.onclick==='function'){
    const orig=clearBtn.onclick;clearBtn.__oscpClockWrapped=true;
    clearBtn.onclick=()=>{
      /* #19: confirm + keep a one-click restore of the last start time. */
      const d=clockStored();
      if(!confirm('Clear the exam start time? This wipes the 23h45m attack and 24h report deadlines.'+(d?'\n\nCurrent start: '+fmtClock(d.start):'')+'\n\nThe Stuck and evidence timers keep running — clear them separately if needed.'))return;
      /* #541: store the LOCAL datetime-local string, not the Date object —
         JSON.stringify of a Date writes an ISO string with a Z suffix, which
         a datetime-local input rejects, so the old restore silently did
         nothing while toasting success. clockLocalValue exists in core for
         exactly this format. */
      try{if(d){const local=typeof clockLocalValue==='function'?clockLocalValue(d.start):'';localStorage.setItem('oscp_v16_lastExamStart',JSON.stringify({start:local,at:Date.now()}))}}catch(e){}
      orig.call(clearBtn);
      const restore=$id('clockRestoreLast');
      /* #937: the restore button stays visible; it is disabled when there is
         nothing to restore instead of vanishing. */
      if(restore){restore.hidden=false;restore.disabled=!d}
    };
  }
  const restoreBtn=$id('clockRestoreLast');
  if(restoreBtn&&!restoreBtn.__oscpClockWrapped){
    restoreBtn.__oscpClockWrapped=true;
    restoreBtn.addEventListener('click',()=>{
      try{
        const saved=JSON.parse(localStorage.getItem('oscp_v16_lastExamStart')||'null');
        if(!saved||!saved.start){restoreBtn.hidden=true;return}
        const input=$id('examStart');
        /* #541: tolerate legacy Z-suffixed values saved before the fix, then
           verify the save actually landed before claiming success. */
        if(input){input.value=String(saved.start).replace(/\.\d{3}Z$/,'').replace(/Z$/,'');input.defaultValue=input.value}
        $id('saveExamClock')?.click();
        restoreBtn.hidden=false;restoreBtn.disabled=true;
        let ok=false;
        try{const cur=clockStored();ok=!!(cur&&saved.start&&Math.abs(+cur.start-new Date(String(saved.start).replace(/Z$/,'')))<60000);}catch(e){}
        if(ok){try{const local=typeof clockLocalValue==='function'?clockLocalValue(new Date(String(saved.start).replace(/Z$/,''))):'';if(local)localStorage.setItem('oscp_v16_lastExamStart',JSON.stringify({start:local,at:Date.now()}))}catch(e){}}
        if(typeof toast==='function')toast(ok?'Last exam start time restored':'Restore did not save — check the start time and click Save.');
      }catch(e){}
    });
    /* #937: visible on load too — disabled when no saved start exists. */
    try{const has=!!localStorage.getItem('oscp_v16_lastExamStart');restoreBtn.hidden=false;restoreBtn.disabled=!has}catch(e){}
  }
  /* #57: auto-save on change/blur (debounced) through core's own Save. */
  const input=$id('examStart');
  if(input&&!input.__oscpClockWrapped){
    input.__oscpClockWrapped=true;
    let t=0,dirty=false;
    input.addEventListener('input',()=>{dirty=true});
    const auto=()=>{
      clearTimeout(t);
      t=setTimeout(()=>{
        if(!dirty)return;
        const v=input.value;
        if(!v)return;
        const saved=clockStored();
        if(saved&&String(saved.start)===v){dirty=false;return}
        $id('saveExamClock')?.click();dirty=false;
      },600);
    };
    input.addEventListener('change',auto);
    input.addEventListener('blur',auto);
  }
}
/* ===== Start readiness strip (#32) + shared backup badge (#84/#85). */
function getFreshMinutes(){
  const allowed=new Set([30,60,120,240]);
  try{const core=window.OSCP_RELIABILITY_CORE;if(core&&Array.isArray(core.BACKUP_FRESH_OPTIONS))core.BACKUP_FRESH_OPTIONS.forEach(n=>allowed.add(Number(n)))}catch(e){}
  const n=Number(localStorage.getItem('oscp_v16_backupFreshMinutes'));
  if(allowed.has(n))return n;
  try{const core=window.OSCP_RELIABILITY_CORE;if(core&&core.BACKUP_FRESH_DEFAULT_MIN)return core.BACKUP_FRESH_DEFAULT_MIN}catch(e){}
  return 120;
}
function backupMeta(){
  try{if(typeof externalBackupMeta!=='undefined'&&externalBackupMeta)return externalBackupMeta}catch(e){}
  try{const raw=localStorage.getItem('oscp_v16_lastExternalBackup');if(raw)return JSON.parse(raw)}catch(e){}
  return{at:0,kind:''};
}
function backupFreshnessShared(){
  const meta=backupMeta(),mins=getFreshMinutes();
  try{
    const core=window.OSCP_RELIABILITY_CORE;
    if(core&&typeof core.backupFreshness==='function')return{...core.backupFreshness(meta,Date.now(),mins*60000),mins};
  }catch(e){}
  const at=Number(meta?.at)||0,ageMin=at?Math.floor((Date.now()-at)/60000):null;
  return{at,kind:String(meta?.kind||'backup'),fresh:!!at&&Date.now()-at<=mins*60000,dueSoon:!!at&&Date.now()-at>mins*60000*0.75&&Date.now()-at<=mins*60000,expired:!!at&&Date.now()-at>mins*60000,ageMin,label:ageMin===null?'none recorded':ageMin<60?ageMin+' min ago':Math.floor(ageMin/60)+'h '+(ageMin%60)+'m ago',mins};
}
function renderBackupBadges(){
  const f=backupFreshnessShared();
  const text=!f.at?'BACKUP MISSING':f.expired?('BACKUP EXPIRED · last '+f.label):f.dueSoon?('Backup due soon · last '+f.label):('Backup fresh · last '+f.label+' · window '+f.mins+'m');
  const state=!f.at||f.expired?'bad':f.dueSoon?'warn':'good';
  const start=$id('startBackupBadge');
  if(start){
    start.textContent=!f.at?'Last backup: none recorded — export one now':('Last backup '+f.label+(f.expired?' — OVERDUE, export now':''));
    start.dataset.state=state;
    start.title='External backup freshness window: '+f.mins+' min (one shared source: backupFreshness()). Click to open Session backup.';
  }
  const sess=$id('backupFreshness');
  if(sess){sess.textContent=!f.at?'External backup: none recorded in this browser profile yet.':('External '+f.kind+' backup: '+f.label+(f.expired?' (stale)':f.dueSoon?' (due soon)':' (fresh)')+' · window '+f.mins+'m');sess.dataset.state=state}
  const clock=$id('reliabilityBackupBadge');
  if(clock){clock.textContent=text;clock.className='reliabilityClockBadge '+state}
  /* #84: opt-in auto-backup reminder — at most one reminder per 60 min,
     only when a backup is missing or older than 60 min. */
  let snoozed=false;try{snoozed=!!sessionStorage.getItem('oscp:backup-snoozed:v1')}catch(_){}
  const activeView=document.querySelector('.view.active')?.id||'';
  if((!f.at||(f.ageMin!==null&&f.ageMin>=60))&&(!snoozed||activeView==='simpleExamView'||activeView==='reportsView'||activeView==='submissionView')){
    let last=0;try{last=Number(localStorage.getItem('oscp_v16_backupReminderAt')||0)}catch(e){}
    if(Date.now()-last>=60*60000){
      if(typeof toast==='function')toast('Backup reminder: last external backup was '+(f.at?f.label:'never recorded')+'. Export a backup (Session view) before continuing.');
      try{localStorage.setItem('oscp_v16_backupReminderAt',String(Date.now()))}catch(e){}
    }
  }
}
function renderReadiness(){
  const strip=$id('startReadinessStrip');
  if(!strip)return;
  /* #460: if this throws, the strip must not sit on "loading…" forever. */
  try{
  const clock=!!clockStored();
  let targets=0;try{targets=(JSON.parse(localStorage.getItem('oscp_v16_targets')||'[]')||[]).filter(t=>t&&(t.ip||t.host)).length}catch(e){}
  const storageOk=window.__OSCP_STORAGE_PERSISTENT__!==false;
  const f=backupFreshnessShared();
  const adMiss=[...document.querySelectorAll('#adRefMissingBloodhound:not([hidden]),#adRefMissingAdCommands:not([hidden])')].length;
  /* R2-916: the AD verdict is three-state, like the preflight's — missing
     (banner shown) is a fail, never-opened is "not yet verified" (warn),
     and only a readable iframe document (window.__oscpAdRefsVerified, set
     by the iframe load check) is a pass. The old binary test passed
     trivially when neither AD view had been opened. */
  const adVerified=!!window.__oscpAdRefsVerified;
  const adState=adMiss>0?'fail':(adVerified?'pass':'warn');
  const items=[
    {ok:clock,label:'Exam clock set',fix:['Set clock →','clockView']},
    {ok:f.fresh,label:'Backup fresh ('+(f.at?f.label:'none')+')',fix:['Export backup →','sessionView']},
    {ok:storageOk,label:'Browser storage available',fix:['Open Session →','sessionView']},
    {ok:targets>0,label:targets>0?targets+' target(s) added':'No target added yet',fix:['Add target →','workspaceView']},
    {ok:adState==='pass',state:adState,label:adMiss?'AD reference files missing':(adVerified?'AD references inlined':'AD references not yet verified — open BloodHound ACL + AD Commands once'),fix:['Open AD refs →','bloodhoundAclView']}
  ];
  strip.replaceChildren();
  const headRow=document.createElement('div');headRow.className='readinessHead';
  const head=document.createElement('b');head.textContent='Exam-day readiness: ';
  headRow.append(head);
  /* #915: the strip is a point-in-time verdict, so it carries its time. */
  const ts=document.createElement('span');ts.className='tiny';ts.textContent='as of '+new Date().toLocaleTimeString();headRow.append(ts);
  const open=document.createElement('button');open.type='button';open.className='btn';
  open.textContent='Open Session backup →';
  open.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});
  headRow.append(open);
  strip.append(headRow);
  const list=document.createElement('ul');list.className='readinessList';
  for(const item of items){
    const state=item.state||(item.ok?'pass':'fail');
    const row=document.createElement('li');row.className='readinessItem '+(state==='pass'?'good':'warn');
    const chip=document.createElement('span');
    chip.className='readinessChip '+(state==='pass'?'good':'warn');
    chip.textContent=(state==='pass'?'✓ PASS':state==='warn'?'? CHECK':'✗ FIX');
    const label=document.createElement('span');label.className='readinessLabel';label.textContent=item.label;
    row.append(chip,label);
    if(state!=='pass'){
      const btn=document.createElement('button');btn.type='button';btn.className='btn';
      btn.textContent=item.fix[0];
      btn.addEventListener('click',()=>{try{switchView(item.fix[1])}catch(e){}});
      row.append(btn);
    }
    list.append(row);
  }
  strip.append(list);
  }catch(e){
    try{
      strip.replaceChildren();
      const b=document.createElement('b');b.textContent='Exam-day readiness: ';
      const t=document.createElement('span');t.textContent='Readiness check unavailable — the check failed to run. Open Session backup to run it manually.';
      const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Open Session backup →';
      btn.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});
      strip.append(b,t,btn);
    }catch(_){}
  }
}

function install(){
  wireClockButtons();
  renderClockHelpers();renderBackupBadges();renderReadiness();
  /* #460: if the strip is still "loading…" after 5 s, this module's render
     never ran (or the strip was never reached) — surface the failure
     instead of a permanent "loading…". (core-app.js carries the same guard
     for the case where this module itself failed to load.) */
  setTimeout(()=>{
    const strip=$id('startReadinessStrip');
    if(strip&&/loading/i.test(strip.textContent||'')){
      strip.replaceChildren();
      const b=document.createElement('b');b.textContent='Exam-day readiness: ';
      const t=document.createElement('span');t.textContent='Readiness check unavailable — the check never ran. Open Session backup to run it manually.';
      const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Open Session backup →';
      btn.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});
      strip.append(b,t,btn);
    }
  },5000);
  /* Event-driven clock tick (no setInterval — this file must stay
     event-driven): core's renderClock() rewrites #clockPhase every second,
     so a MutationObserver on it re-renders the clock helpers at the same
     cadence without this module owning a timer. */
  try{
    const phaseEl=$id('clockPhase');
    if(phaseEl&&typeof MutationObserver==='function'){
      let lastPhase='';const mo=new MutationObserver(()=>{const ph=phaseEl.querySelector('b')?.textContent||phaseEl.textContent;if(ph!==lastPhase){lastPhase=ph;renderClockHelpers()}});
      mo.observe(phaseEl,{childList:true,characterData:true,subtree:true});
    }
  }catch(e){}
  let __recT=0;const debRec=()=>{clearTimeout(__recT);__recT=setTimeout(()=>{renderBackupBadges();renderReadiness();renderClockHelpers()},300)};
  window.addEventListener('focus',debRec);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)debRec()},{passive:true});
  $id('startBackupBadge')?.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});
  wrap('saveTargets',render);wrap('saveOps',render);wrap('snapshotNow',render);wrap('markExternalBackup',render);wrap('saveVault',render);/* R2-539: ad/linux/windows strategy saves live inside their IIFEs, not on globalThis, so they cannot be wrapped here. */
  const baseSwitch=globalThis.switchView;
  if(typeof baseSwitch==='function'&&!baseSwitch.__oscpRecoveryWrapped){
    const wrapped=function(id,...args){const out=baseSwitch.call(this,id,...args);if(id==='sessionView')render();if(id==='simpleExamView'){renderReadiness();renderBackupBadges()}if(id==='clockView'){renderClockHelpers();renderBackupBadges()}return out};
    wrapped.__oscpRecoveryWrapped=true;globalThis.switchView=wrapped;
  }
  $id('undoSafetySnapshot')?.addEventListener('click',restoreLatestSafety);
  document.addEventListener('visibilitychange',render,{passive:true});
  $id('manualBackupAck')?.addEventListener('click',()=>{try{localStorage.setItem('oscp_v16_manualBackupAckAt',String(Date.now()));if(typeof toast==='function')toast('Manual backup acknowledged — treated as fresh for this backup window.')}catch(e){}render()});
  window.addEventListener('beforeunload',e=>{
    const s=snapshot();
    let ackFresh=false;try{const at=Number(localStorage.getItem('oscp_v16_manualBackupAckAt')||0);ackFresh=!!at&&Date.now()-at<=getFreshMinutes()*60000}catch(e){}
    if(s.storageFailed||(s.dirty&&!s.backupFresh&&!ackFresh)){e.preventDefault();e.returnValue=''}
  },{capture:true});
  render();
  window.OSCP_RECOVERY_STATUS={snapshot,render,latestSafetySnapshot,restoreLatestSafety,backupFreshnessShared};
}
install();
})();