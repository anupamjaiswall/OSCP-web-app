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
  meta.textContent=s?'Aakhri safety point: '+new Date(Number(s.at)||0).toLocaleString()+' · '+String(s.reason||'badlaav se pehle ka snapshot'):'Abhi koi pre-destructive safety snapshot rakha nahi hai.';
}
function restoreLatestSafety(){
  const s=latestSafetySnapshot();if(!s){renderUndo();return false}
  const when=new Date(Number(s.at)||0).toLocaleString(),reason=String(s.reason||'badlaav se pehle ka snapshot');
  if(!confirm('Aakhri pre-destructive safety snapshot restore karun?\n\n'+when+' · '+reason+'\n\nPehle current state ka apna recovery snapshot banega, phir live state badal jayega.'))return false;
  try{
    assertRestorableBackup(s.payload);
    const payload=s.payload;
    if(snapshotNow('before quick safety restore')===false)throw new Error('Restore se pehle wala recovery point nahi ban paya');
    restoreV9Payload(payload);render();toast('Aakhri safety snapshot restore ho gaya');return true;
  }catch(err){alert('Safety restore ruk gaya: '+(err?.message||err));render();return false}
}
function render(){
  try{renderBackupBadges();renderReadiness()}catch(e){}
  renderUndo();
  const el=$id('recoveryFreshness');if(!el)return;
  const s=snapshot(),snap=s.lastSnapshot?new Date(s.lastSnapshot).toLocaleString():'abhi koi nahi';
  if(s.storageFailed){el.dataset.state='bad';el.textContent='Recovery ka khatra: browser storage me likhna fail hua. Abhi full session backup export karo.';return}
  if(s.dirty&&!s.backupFresh){el.dataset.state='warn';el.textContent='Recovery ka khatra: aakhri restore point ke baad core state badla hai aur external backup purana hai ya hai hi nahi. Aakhri restore point: '+snap+'.';return}
  if(s.dirty){el.dataset.state='warn';el.textContent='Aakhri restore point ke baad core state badla hai. External '+s.backupKind+' backup fresh hai. Aakhri restore point: '+snap+'.';return}
  el.dataset.state=s.backupFresh?'good':'warn';
  el.textContent='Core target/operations state aakhri restore point se milta hai ('+snap+'). '+(s.backupFresh?'External '+s.backupKind+' backup fresh hai.':'External backup purana hai ya hai hi nahi.');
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
    if(!d){utc.textContent='Exam start set nahi hai. Neeche ke samay tumhare browser ke local time me hain ('+((Intl.DateTimeFormat().resolvedOptions().timeZone)||'local')+').';}
    else{
      /* #56: local + UTC/GMT, timezone labelled. */
      utc.textContent='Start (local, '+((Intl.DateTimeFormat().resolvedOptions().timeZone)||'local time')+'): '+fmtClock(d.start)+' · Start (UTC/GMT): '+fmtClockUTC(d.start);
    }
  }
  if(warn){
    if(!d)warn.textContent='';
    else if(now>new Date(+d.start+5*60000)&&now<d.attackEnd)warn.textContent='Note: start time beet chuka hai — countdown pehle se chal raha hai. Proctor/control-panel ke samay se mila lo.';
    else if(+d.start-now>24*60*60000)warn.textContent='Warning: start time 24 ghante se zyada aage hai — date aur proctor/control-panel ka samay check karo.';
    else warn.textContent='';
  }
  if(label){
    /* #59: both deadlines with absolute times; report is 24h after attack end. */
    label.textContent=d?('Attack khatm '+fmtClock(d.attackEnd)+' · report due '+fmtClock(d.reportEnd)+' (24h baad)'):'Dono deadlines dekhne ke liye exam start time set karo.';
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
      if(attackMin>0&&attackMin<=10)msgs.push('⚠ Attack window me '+attackMin+' min bache — proof values ABHI submit karo. (10-minute warning)');
      else if(attackMin>0&&attackMin<=30)msgs.push('⚠ 30-minute warning: attack '+attackMin+' min me khatm hoga.');
      else if(attackMin>0&&attackMin<=60)msgs.push('⚠ Attack window me '+attackMin+' min bache — proof values ABHI submit karo.');
      else if(attackMin>60&&attackMin<=90)msgs.push('Attack window ~'+attackMin+' min me khatm hoga — proofs band karna shuru karo.');
      if(attackMin<=0&&reportMin>0)msgs.push('Attack window khatm ho gaya. Report deadline '+Math.floor(reportMin/60)+'h '+(reportMin%60)+'m me hai — attack khatm hone ke 24h ke andar upload karo.');
      if(attackMin>0&&reportMin>0&&reportMin<=10)msgs.push('⚠ Report deadline '+reportMin+' min me hai — abhi upload karo.');
      else if(attackMin>0&&reportMin>0&&reportMin<=60)msgs.push('⚠ Report deadline '+reportMin+' min me hai.');
      warns.textContent=msgs.join(' ');
    }
  }
  if(expired){
    /* #186: EXPIRED is distinct from 00:00:00, on an aria-live line. */
    if(!d)expired.textContent='';
    else if(now>=d.reportEnd)expired.textContent='EXPIRED — report ki deadline nikal gayi.';
    else if(now>=d.attackEnd)expired.textContent='EXPIRED — attack window khatm; reporting window khula hai.';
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
      if(!confirm('Exam start time saaf karun? Isse 23h45m attack aur 24h report deadlines mit jayengi.'+(d?'\n\nCurrent start: '+fmtClock(d.start):'')+'\n\nStuck aur evidence timers chalte rahenge — zaroorat ho to unhe alag se saaf karo.'))return;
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
        if(typeof toast==='function')toast(ok?'Aakhri exam start time restore ho gaya':'Restore save nahi hua — start time check karke Save dabao.');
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
  return{at,kind:String(meta?.kind||'backup'),fresh:!!at&&Date.now()-at<=mins*60000,dueSoon:!!at&&Date.now()-at>mins*60000*0.75&&Date.now()-at<=mins*60000,expired:!!at&&Date.now()-at>mins*60000,ageMin,label:ageMin===null?'koi record nahi':ageMin<60?ageMin+' min pehle':Math.floor(ageMin/60)+'h '+(ageMin%60)+'m pehle',mins};
}
function renderBackupBadges(){
  const f=backupFreshnessShared();
  const text=!f.at?'BACKUP NAHI HAI':f.expired?('BACKUP PURANA HO GAYA · aakhri '+f.label):f.dueSoon?('Backup jald chahiye · aakhri '+f.label):('Backup fresh hai · aakhri '+f.label+' · window '+f.mins+'m');
  const state=!f.at||f.expired?'bad':f.dueSoon?'warn':'good';
  const start=$id('startBackupBadge');
  if(start){
    start.textContent=!f.at?'Aakhri backup: koi record nahi — abhi ek export karo':('Aakhri backup '+f.label+(f.expired?' — OVERDUE hai, abhi export karo':''));
    start.dataset.state=state;
    start.title='External backup freshness window: '+f.mins+' min (ek hi shared source: backupFreshness()). Session backup kholne ke liye click karo.';
  }
  const sess=$id('backupFreshness');
  if(sess){sess.textContent=!f.at?'External backup: is browser profile me abhi koi record nahi hai.':('External '+f.kind+' backup: '+f.label+(f.expired?' (purana)':f.dueSoon?' (jald chahiye)':' (fresh)')+' · window '+f.mins+'m');sess.dataset.state=state}
  const clock=$id('reliabilityBackupBadge');
  if(clock){clock.textContent=text;clock.className='reliabilityClockBadge '+state}
  /* #84: opt-in auto-backup reminder — at most one reminder per 60 min,
     only when a backup is missing or older than 60 min. */
  if(!f.at||(f.ageMin!==null&&f.ageMin>=60)){
    let last=0;try{last=Number(localStorage.getItem('oscp_v16_backupReminderAt')||0)}catch(e){}
    if(Date.now()-last>=60*60000){
      if(typeof toast==='function')toast('Backup reminder: aakhri external backup '+(f.at?f.label:'kabhi record nahi hua')+'. Aage badhne se pehle backup export karo (Session view).');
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
    {ok:clock,label:'Exam clock set hai',fix:['Clock set karo →','clockView']},
    {ok:f.fresh,label:'Backup fresh hai ('+(f.at?f.label:'koi nahi')+')',fix:['Backup export karo →','sessionView']},
    {ok:storageOk,label:'Browser storage mil raha hai',fix:['Session kholo →','sessionView']},
    {ok:targets>0,label:targets>0?targets+' target(s) jude hain':'Abhi koi target nahi juda',fix:['Target jodo →','workspaceView']},
    {ok:adState==='pass',state:adState,label:adMiss?'AD reference files gayab hain':(adVerified?'AD references andar hi hain':'AD references abhi verify nahi hue — BloodHound ACL + AD Commands ek baar kholo'),fix:['AD refs kholo →','bloodhoundAclView']}
  ];
  strip.replaceChildren();
  const head=document.createElement('b');head.textContent='Exam-day taiyaari: ';
  strip.append(head);
  /* #915: the strip is a point-in-time verdict, so it carries its time. */
  const ts=document.createElement('span');ts.className='tiny';ts.textContent='samay: '+new Date().toLocaleTimeString();strip.append(ts);
  for(const item of items){
    const chip=document.createElement('span');
    const state=item.state||(item.ok?'pass':'fail');
    chip.className='readinessChip '+(state==='pass'?'good':'warn');
    chip.textContent=(state==='pass'?'✓ PASS: ':state==='warn'?'? CHECK KARO: ':'✗ FIX KARO: ')+item.label;
    strip.append(chip);
    if(state!=='pass'){
      const btn=document.createElement('button');btn.type='button';btn.className='btn';
      btn.textContent=item.fix[0];
      btn.addEventListener('click',()=>{try{switchView(item.fix[1])}catch(e){}});
      strip.append(btn);
    }
  }
  const open=document.createElement('button');open.type='button';open.className='btn';
  /* 6 Dec 2026 (audit finding 2): the old label promised a "Preflight"
     page but the click landed on Session backup. The real preflight is
     the v33 dialog ("Exam app preflight", top-bar ✓ Preflight / Alt+F /
     the Start card "Run app preflight →"); this strip's checks are
     backup/storage/clock, which live in the Session view — and this
     file's own fallback buttons already call the Session view the
     "Reliability Center". Label now says where the click goes. */
  open.textContent='Reliability Center kholo (Session) →';
  open.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});
  strip.append(open);
  }catch(e){
    try{
      strip.replaceChildren();
      const b=document.createElement('b');b.textContent='Exam-day taiyaari: ';
      const t=document.createElement('span');t.textContent='Taiyaari check nahi mil raha — check chala hi nahi. Haath se chalane ke liye Reliability Center (Session view) kholo.';
      const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Reliability Center kholo →';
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
    if(strip&&/(loading|load ho raha)/i.test(strip.textContent||'')){
      strip.replaceChildren();
      const b=document.createElement('b');b.textContent='Exam-day taiyaari: ';
      const t=document.createElement('span');t.textContent='Taiyaari check nahi mil raha — check kabhi chala hi nahi. Haath se chalane ke liye Reliability Center (Session view) kholo.';
      const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Reliability Center kholo →';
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
  $id('manualBackupAck')?.addEventListener('click',()=>{try{localStorage.setItem('oscp_v16_manualBackupAckAt',String(Date.now()));if(typeof toast==='function')toast('Manual backup maan liya gaya — is backup window ke liye fresh samjha jayega.')}catch(e){}render()});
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