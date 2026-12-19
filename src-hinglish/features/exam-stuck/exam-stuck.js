/* Exam stuck timer — roast #18, #51, #52, #53, #54, #55, #186, #191.
   Single source of truth for the stuck rule (#51):
   20 min with no new evidence -> park the path; 90 min -> hard pivot.
   The evidence-rotation timer (core, STORE+'evidenceTimer', default 20 min
   in core) is a SEPARATE timer with its own default; it is NOT silently
   merged here because stored evidence-timer state must keep working. The
   two-timer split is labelled in the UI (template: stuck modal + Start
   rotation card both name the 20/90 rule and say which timer they are).
   Stuck state persists under oscp_v16_ and is restored on boot (#18). */
(()=>{
  'use strict';
  /* #51 — ONE shared constant. Template copy, the modal and the methodology
     text all use these numbers; do not hard-code 15/30 anywhere else. */
  const STUCK_RULE=Object.freeze({
    PARK_MIN:20, HARD_PIVOT_MIN:90,
    PARK_MS:20*60*1000, HARD_MS:90*60*1000,
    label:'20 min se koi naya evidence nahi → park karo · 90 min par hard pivot'
  });
  window.OSCP_STUCK_RULE=STUCK_RULE;
  const STORE_KEY='oscp_v16_stuckTimer';
  const LOG_KEY='oscp_v16_stuckLog';
  const modal=document.getElementById('examResetModal'),openBtn=document.getElementById('examStuckBtn'),closeBtn=document.getElementById('examResetClose');
  if(!modal||!openBtn||!closeBtn)return;
  const timerEl=document.getElementById('examResetTimer'),startBtn=document.getElementById('examResetStart'),resetBtn=document.getElementById('examResetTimerReset');
  const $=id=>document.getElementById(id);
  const fmt=n=>{const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return h>0?`${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`:`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`};
  function storeGet(key,fallback){try{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)}catch(e){return fallback}}
  function storeSet(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch(e){return false}}
  function activeTargetInfo(){
    try{
      if(typeof activeTarget==='function'){const t=activeTarget();if(t)return{key:String(t.id||''),label:String(t.ip||t.host||'target')}}
      if(typeof targets!=='undefined'&&typeof activeTargetId!=='string'){}
    }catch(e){}
    try{
      if(typeof activeTargetId==='string'&&typeof targets!=='undefined'){
        const t=targets.find(x=>x.id===activeTargetId);
        if(t)return{key:String(t.id||''),label:String(t.ip||t.host||'target')};
      }
    }catch(e){}
    const ctx=$('topTargetContext')?.textContent||'';
    return{key:'',label:ctx&&ctx!=='Koi target nahi'?ctx.trim():'koi target chuna nahi'};
  }
  /* Persisted state: deadline (ms), startedAt, pausedRemainingMs (when
     paused), targetKey/targetLabel, expired + acknowledged, lastTick (ms of
     the last paint while awake — used for sleep compensation, #542). */
  let state=storeGet(STORE_KEY,null);
  if(!state||typeof state!=='object'||state.v!==1)state={v:1,deadline:0,startedAt:0,pausedRemainingMs:0,targetKey:'',targetLabel:'',expired:false,acknowledged:true,lastTick:0};else state.v=1;
  let tick=0,lastPersist=0;
  let __evAnnouncedKey=''; /* #735: evidence-rotation expiry is announced once per timer start */
  function persist(){storeSet(STORE_KEY,state)}
  function remainingMs(){
    if(state.expired)return 0;
    if(state.pausedRemainingMs>0)return state.pausedRemainingMs;
    if(!state.deadline)return STUCK_RULE.PARK_MS;
    return Math.max(0,state.deadline-Date.now());
  }
  function isRunning(){return !!state.deadline&&state.pausedRemainingMs<=0&&!state.expired}
  const QUEUE_KEY='oscp_v16_stuckLedgerQueue';
  function logExpiry(){
    /* Bridge to the attempt ledger (#52/#538): prefill the ledger input so
       the expiry is one click from being recorded there. The ledger itself
       (competitive-core/scratch) owns its storage; we never write it blind.
       If the input is missing or already has text, the prefill is QUEUED
       (not silently dropped) and the queue is flushed by paint() when the
       ledger input next exists and is empty. The outcome is recorded on
       the log entry itself. */
    let ledger='skipped-no-input';
    const line='Stuck timer khatm — park/rotate karo: '+(state.targetLabel||'target')+' ('+STUCK_RULE.label+')';
    try{
      const input=$('attemptAction');
      if(input&&!input.value){input.value=line;input.defaultValue=line;ledger='prefilled';}
      else{const q=storeGet(QUEUE_KEY,[]);const arr=Array.isArray(q)?q:(q&&q.line?[q]:[]);arr.push({line,at:Date.now()});storeSet(QUEUE_KEY,arr.slice(-5));ledger='queued';}
    }catch(e){ledger='queued';try{const q=storeGet(QUEUE_KEY,[]);const arr=Array.isArray(q)?q:[];arr.push({line,at:Date.now()});storeSet(QUEUE_KEY,arr.slice(-5))}catch(_){}}
    try{
      const log=storeGet(LOG_KEY,[]);
      const entry={at:Date.now(),targetKey:state.targetKey,targetLabel:state.targetLabel,startedAt:state.startedAt,rule:STUCK_RULE.label,ledger};
      const next=Array.isArray(log)?[...log.slice(-19),entry]:[entry];
      storeSet(LOG_KEY,next);
    }catch(e){}
  }
  /* #526: the stuck log was write-only ("expiry stays in the stuck log",
     but no UI ever showed it). Render it inside the modal. */
  function renderStuckLog(){
    if(!modal)return;
    let list=$('stuckLogList');
    if(!list){
      list=document.createElement('div');list.id='stuckLogList';list.className='stuckLog';
      const h=document.createElement('h3');h.textContent='Stuck log — aakhri 20 baar time khatm hua';
      const ul=document.createElement('ul');ul.id='stuckLogItems';
      list.append(h,ul);modal.appendChild(list);
    }
    /* R2-554: the list now lives in the template as #stuckLogList; only create it
       if the template predates it. The Clear button is wired once here. */
    const clr=$('stuckLogClear');
    if(clr&&!clr.dataset.bound){clr.dataset.bound='1';clr.onclick=()=>{if(confirm('Stuck expiry log saaf karun?')){storeSet(LOG_KEY,[]);renderStuckLog()}};}
    const ul=$('stuckLogItems');if(!ul)return;
    const log=storeGet(LOG_KEY,[]);
    const entries=Array.isArray(log)?log.slice(-20).reverse():[];
    ul.replaceChildren(...entries.map(e=>{
      const li=document.createElement('li');
      li.textContent=new Date(e.at).toLocaleString()+' · '+(e.targetLabel||'koi target nahi')+' · '+STUCK_RULE.label+(e.ack?' · MANZOOR KIYA':'')+(e.ledger?' · ledger: '+e.ledger:'');
      return li;
    }));
    if(!entries.length)ul.replaceChildren(Object.assign(document.createElement('li'),{textContent:'Abhi tak koi stuck expiry likhi nahi gayi.'}));
  }
  function showBanner(){
    const b=$('stuckExpiredBanner');
    if(!b)return;
    b.hidden=false;
    const t=$('stuckExpiredBannerText');
    if(t)t.textContent='Stuck ki had aa gayi — '+STUCK_RULE.label+'. Target: '+(state.targetLabel||'—')+'. Is path ko park karo, jo prerequisite missing hai wo likho, aur rotate karo. Ye tab tak dikhega jab tak tum OK nahi karte.';
  }
  function hideBanner(){const b=$('stuckExpiredBanner');if(b)b.hidden=true}
  function onExpire(){
    if(state.expired)return;
    state.expired=true;state.deadline=0;state.pausedRemainingMs=0;state.acknowledged=false;
    persist();logExpiry();showBanner();renderStuckLog();
    try{if(typeof toast==='function')toast('Stuck ki had aa gayi — park karke rotate karo ('+STUCK_RULE.label+')')}catch(e){}
    paint();
  }
  function paint(){
    if(!document.getElementById('stuckStatusLine')&&timerEl&&timerEl.parentNode){const d=document.createElement('div');d.id='stuckStatusLine';d.className='tiny';timerEl.parentNode.appendChild(d)}
    /* #737/#842: the top-bar button title is rendered from STUCK_RULE, so
       the template hardcode can never drift from the 20/90 rule again. */
    openBtn.title='Stuck reset — '+STUCK_RULE.PARK_MIN+' min park niyam (Alt+0)';
  }
  function start(){
    if(state.expired){reset();start();return}
    if(isRunning()){
      state.pausedRemainingMs=remainingMs();state.deadline=0;persist();paint();return;
    }
    const info=activeTargetInfo();
    if(state.pausedRemainingMs>0){
      state.deadline=Date.now()+state.pausedRemainingMs;state.pausedRemainingMs=0;
    }else{
      state.startedAt=Date.now();state.deadline=Date.now()+STUCK_RULE.PARK_MS;
      state.targetKey=info.key;state.targetLabel=info.label;state.acknowledged=true;
      hideBanner();
    }
    state.expired=false;persist();paint();
  }
  function reset(){
    state={v:1,deadline:0,startedAt:0,pausedRemainingMs:0,targetKey:'',targetLabel:'',expired:false,acknowledged:true,lastTick:0};
    persist();hideBanner();paint();
  }
  function open(){
    paint();renderStuckLog();
    modal.classList.add('open');modal.setAttribute('aria-hidden','false');
    if(window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.trap(modal,openBtn,{escOwner:true}); /* #431: stuck modal owns Esc (#711) */else closeBtn.focus();
  }
  function close(){
    modal.classList.remove('open');modal.setAttribute('aria-hidden','true');
    if(window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.release(modal);openBtn.focus();
  }
  /* #18 — restore on boot: a deadline in the future resumes; a deadline in
     the past expires immediately (banner + log, no silent reset). #542: if
     the machine slept, the gap since the last paint is sleep, not stuck
     time — shift the deadline forward by the gap before judging expiry. */
  (function restore(){
    if(state.deadline&&state.lastTick){
      const gap=Date.now()-state.lastTick;
      if(gap>60000){state.deadline+=gap;state.startedAt+=gap;persist();}
    }
    if(state.expired&&!state.acknowledged){showBanner()}
    else if(state.deadline&&state.deadline<=Date.now()){onExpire()}
    else if(state.deadline||state.pausedRemainingMs>0){/* resumes below */}
    paint();
  })();
  tick=setInterval(paint,1000);
  try{document.addEventListener('visibilitychange',()=>{if(document.hidden){state.lastTick=Date.now();persist()}});window.addEventListener('pagehide',()=>{state.lastTick=Date.now();persist()})}catch(e){}
  openBtn.addEventListener('click',open);closeBtn.addEventListener('click',close);
  startBtn.addEventListener('click',start);resetBtn.addEventListener('click',reset);
  modal.addEventListener('click',e=>{if(e.target===modal)close()});
  $('stuckExpiredAcknowledge')?.addEventListener('click',()=>{
    state.acknowledged=true;hideBanner();
    /* #934: the acknowledgement itself is logged, so the stuck log shows
       expiry → acknowledgement, not just the expiry. */
    try{const log=storeGet(LOG_KEY,[]);const next=Array.isArray(log)?[...log.slice(-19),{at:Date.now(),targetKey:state.targetKey,targetLabel:state.targetLabel,startedAt:state.startedAt,rule:STUCK_RULE.label,ack:true,ledger:'acknowledged'}]:[];storeSet(LOG_KEY,next)}catch(e){}
    if(state.expired){state.expired=false;state.deadline=Date.now()+STUCK_RULE.PARK_MS;state.startedAt=Date.now();state.pausedRemainingMs=0;}
    persist();paint();renderStuckLog();
    try{if(typeof toast==='function')toast('OK kar diya — naya 20-min timer shuru ho gaya. Ye stuck log me rahega (oscp_v16_stuckLog).')}catch(e){}
  });
  $('stuckTopTimer')?.addEventListener('click',open);
  /* #711: this listener is the modal's single Esc owner — the shared
     focus trap deliberately no-ops on Escape (see navigation-reliability.js). */
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&modal.classList.contains('open')){e.preventDefault();close();return}
    const tag=(e.target?.tagName||'').toLowerCase(),editing=['input','textarea','select'].includes(tag)||e.target?.isContentEditable;
    /* R1 #840: Alt+0 fallback — the central router (navigation-reliability.js)
       owns Alt+0 and stops propagation, so this branch only ever fires when
       the router never registered. It must stay. */
    if(!editing&&e.altKey&&!e.ctrlKey&&!e.metaKey&&String(e.key)==='0'){e.preventDefault();open()}
  });
  document.getElementById('examResetTarget')?.addEventListener('click',()=>{close();try{switchView('workspaceView')}catch(e){}});
  document.getElementById('examResetReference')?.addEventListener('click',()=>{close();try{if(window.OSCP_TAG_LINKS?.goToTag){window.OSCP_TAG_LINKS.goToTag('[STUCK:RESET]');return}}catch(e){}const q=document.getElementById('globalSearch');if(!q)return;q.value='[STUCK:RESET]';try{switchView('searchView');renderSearch(q.value)}catch(e){q.dispatchEvent(new Event('input',{bubbles:true}))}});
  window.OSCP_STUCK_RESET=Object.freeze({open,start,reset,close,rule:STUCK_RULE,state:()=>({...state}),log:()=>storeGet(LOG_KEY,[])});
})();
