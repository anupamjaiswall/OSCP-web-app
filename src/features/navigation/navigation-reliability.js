
/* ===== V19 Navigation Reliability Layer =====
   - Browser Back / Forward for SPA views
   - Deep links: #view=<viewId>&ref=<reference-anchor>
   - Scroll restoration
   - Last-view restore
   - Central shortcut router to prevent inherited Alt-key collisions
*/
(function(){
  'use strict';
  if(window.__OSCP_V16_NAV_READY__) return;
  window.__OSCP_V16_NAV_READY__=true;

  /* #190: one shared focus trap for dialogs, with focus return on close.
     Stuck/Bank (exam-stuck/exam-bank) and Help use it; other dialogs can
     adopt it by calling OSCP_FOCUS_TRAP.trap(dialog, opener).
     #711: Escape ownership is single and deliberate — the trap deliberately
     no-ops on Escape; the dialog's own Esc listener (its document-level
     keydown handler, e.g. exam-stuck.js / exam-bank.js) is the ONLY closer.
     Never add a second Esc closer for a trapped dialog.
     #431: the trap keeps ONE narrow fallback for a dialog with NO Esc
     owner (opts.escOwner is falsy): if Escape is pressed and the dialog
     is STILL open 250 ms later — i.e. no owner closed it during the same
     dispatch — the trap closes it itself and logs the fallback. Owners
     close synchronously, so the delay can only fire when no owner exists
     or ran; a dialog whose owner deliberately REFUSES to close (Bank
     mismatch guard, #800) must therefore pass {escOwner:true} at trap()
     time, or the fallback would overrule the refusal. Every trapped
     dialog in the app today declares escOwner:true; the fallback exists
     only so a future ownerless dialog cannot trap the keyboard. */
  const __trapHandlers=new WeakMap();
  let __activeTrap=null; /* #805: at most one trapped dialog — two live
    focus guards yank focus to their own dialog on every focusin. */
  function __focusables(dialog){
    /* #710: offsetParent is null for fixed-position descendants in some
       browsers, which wrongly excluded them from the Tab cycle. Use the
       rendered rect + computed visibility instead. */
    return [...dialog.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')]
      .filter(el=>{
        if(el.disabled)return false;
        if(!el.getClientRects().length)return false;
        const cs=getComputedStyle(el);
        return cs.visibility!=='hidden'&&cs.display!=='none';
      });
  }
  window.OSCP_FOCUS_TRAP=Object.freeze({
    trap(dialog,opener,opts){
      if(!dialog)return;
      /* #813: re-entry is explicit — focus the first item instead of
         silently returning and leaving focus wherever the caller left it. */
      if(__trapHandlers.has(dialog)){const items=__focusables(dialog);if(items.length)items[0].focus();return;}
      if(__activeTrap&&__activeTrap!==dialog){console.warn('[OSCP] focus trap refused: another dialog is already open');return;}
      const handler=e=>{
        if(e.key==='Escape'){
          /* #431 fallback: only for dialogs with no registered Esc owner.
             Owners close synchronously during this same dispatch (and call
             release()), so by the time the timer fires a still-open,
             still-trapped dialog has no owner — close it generically
             rather than trapping the keyboard. The still-open check is
             the computed display, not the class soup: a dialog closed by
             any other path is left alone. */
          if(!(opts&&opts.escOwner)){
            setTimeout(()=>{
              if(!__trapHandlers.has(dialog))return;
              let open=false;
              try{open=getComputedStyle(dialog).display!=='none'}catch(_){}
              if(!open)return;
              dialog.classList.remove('open');
              try{console.warn('[OSCP] focus-trap Escape fallback closed a dialog with no Esc owner: '+(dialog.id||dialog.className||'<anonymous>'))}catch(_){}
              window.OSCP_FOCUS_TRAP.release(dialog);
            },250);
          }
          return; /* each dialog owns its own Esc close (#711) */
        }
        if(e.key!=='Tab')return;
        /* R2-874: a focused control that became disabled after trap keeps
           focus with no visible indicator in some browsers — Tab from it
           recovers to the first focusable instead of leaving focus there. */
        if(document.activeElement&&document.activeElement.disabled){e.preventDefault();const items=__focusables(dialog);if(items.length)items[0].focus();return;}
        const items=__focusables(dialog);
        if(!items.length)return; /* #819: no focusables — let Tab leave instead of swallowing it */
        const first=items[0],last=items[items.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
      };
      /* #709: Tab wrapping alone cannot stop focus leaving via mouse click
         or a programmatic focus() elsewhere. While trapped, pull focus
         back into the dialog on any focusin that lands outside it. */
      const focusGuard=e=>{
        /* R2-874: focus landing inside the dialog on a control that became
           disabled after trap is the same stuck-focus case — recover it. */
        if(dialog.contains(e.target)){
          if(e.target!==dialog&&e.target.disabled){const items=__focusables(dialog);if(items.length)items[0].focus();}
          return;
        }
        const items=__focusables(dialog);
        if(items.length)items[0].focus();
      };
      /* #815: for shortcut-opened dialogs the active element is often body — fall back to the
         element that had focus before the shortcut, stashed by the router. */
      const preShortcut=window.__OSCP_LAST_SHORTCUT_FOCUS__;
      const openerEl=opener||(document.activeElement&&document.activeElement!==document.body?document.activeElement:(preShortcut&&document.contains(preShortcut)?preShortcut:document.activeElement));
      __trapHandlers.set(dialog,{handler,focusGuard,opener:openerEl});
      __activeTrap=dialog;
      dialog.addEventListener('keydown',handler);
      document.addEventListener('focusin',focusGuard);
      dialog.setAttribute('aria-hidden','false'); /* #816: trap/release own aria-hidden for every dialog */
      /* #814: explicit initial focus — callers pass {focus: el} (or the
         element) instead of a racy setTimeout focus after trap(). */
      const want=(opts&&opts.focus)||(opts&&opts.nodeType===1?opts:null);
      if(want&&dialog.contains(want)&&typeof want.focus==='function')want.focus();
      else{const items=__focusables(dialog);if(items.length)items[0].focus();}
    },
    release(dialog){
      const rec=__trapHandlers.get(dialog);
      if(!rec)return;
      dialog.removeEventListener('keydown',rec.handler);
      if(rec.focusGuard)document.removeEventListener('focusin',rec.focusGuard);
      __trapHandlers.delete(dialog);
      if(__activeTrap===dialog)__activeTrap=null;
      dialog.setAttribute('aria-hidden','true'); /* #816 */
      if(rec.opener&&document.contains(rec.opener))rec.opener.focus();
    },
    isTop(dialog){return !!dialog&&__activeTrap===dialog},
    active(){return __activeTrap}
  });
  /* #67: real Ctrl/Cmd+P handler — the palette label promised it and no
     handler existed. (Ctrl/Cmd+K keeps focusing search.) */
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&String(e.key||'').toLowerCase()==='p'){
      e.preventDefault();e.stopImmediatePropagation();
      try{window.OSCP_V26?.openPalette?.()}catch(_){}
    }
  },true);

  const NAV_STORE='oscp_v16_last_view';
  const NAV_SCROLL='oscp_v16_view_scrolls';
  const MODE_STORE='oscp_v16_advanced_mode';
  /* #71/#445/#446: exam-critical views stay in the simple nav — Credentials
     (ledger), Evidence, Report, Submission, Clock, Vault, Cockpit and Board
     are not hidden behind "Show all". This set is CONSULTED by
     setAdvancedMode below (it used to be dead code — point 461). */
  const SIMPLE_VIEWS=new Set(['simpleExamView','methodologyView','toolArsenalView','serviceRouterView','privescUnifiedView','adHubView','adStrategyView','workspaceView','reportsView','referenceView','credentialsView','debtView','submissionView','clockView','sessionView','revertView']);
  const baseSwitch=window.switchView || switchView;
  let historyReplay=false;
  let navSerial=Number(history.state?.serial)||0;
  let navMaxSerial=navSerial;
  const scrolls={};
  try{Object.assign(scrolls,JSON.parse(localStorage.getItem(NAV_SCROLL)||'{}')||{});}catch(e){}

  function isView(id){
    const el=id&&document.getElementById(id);
    return !!(el&&el.classList.contains('view'));
  }
  function activeView(){return document.querySelector('.view.active')?.id||'simpleExamView';}
  /* 6 Dec 2026 — old desks removed outright: a saved view, bookmark or
     deep link naming the deleted Linux/Windows desk views lands on the
     unified privesc desk instead of Start (or a blank page), pre-selecting
     that OS. There was no separate old AD desk view id — the AD winning
     steps lived inside adStrategyView, which still exists as the AD tools
     view — so only these two ids need mapping. */
  const LEGACY_VIEW_MAP={linuxStrategyView:{view:'privescUnifiedView',os:'linux'},windowsStrategyView:{view:'privescUnifiedView',os:'windows'},coverageView:{view:'workspaceView'},hypothesisView:{view:'workspaceView'},correlationView:{view:'workspaceView'},auditView:{view:'reportsView'},sanityView:{view:'workspaceView'},regressionView:{view:'simpleExamView'},freshnessView:{view:'simpleExamView'},operatorView:{view:'workspaceView'},v15ReliabilityView:{view:'sessionView'},v15SelfTestView:{view:'simpleExamView'},compatView:{view:'toolArsenalView'},graphView:{view:'workspaceView'},decoderView:{view:'analyzerView'},commandsView:{view:'toolArsenalView'},methodTreesView:{view:'methodologyView'},playbooksView:{view:'methodologyView'},dashboardView:{view:'simpleExamView'},boardView:{view:'workspaceView'},targetsView:{view:'workspaceView'},evidenceView:{view:'reportsView'},debtView:{view:'credentialsView',tab:'credUntestedPanel'},vaultView:{view:'reportsView',tab:'reportEvidencePanel'}};
  function applyLegacyOs(legacy){
    if(legacy&&legacy.os){try{window.OSCP_PRIVESC_UNIFIED?.setOs?.(legacy.os)}catch(_){}}
    /* 24 Dec 2026: derived-view tabs — alias lands on host + tab. */
    if(legacy&&legacy.tab){try{document.querySelector('[data-derived-tab="'+legacy.tab+'"]')?.click()}catch(_){}}
  }
  function safeView(id){const leg=LEGACY_VIEW_MAP[id];if(leg)id=leg.view;return isView(id)?id:'simpleExamView';}
  function hashParts(){
    const raw=(location.hash||'').replace(/^#/,'');
    if(!raw) return {};
    const p=new URLSearchParams(raw.includes('=')?raw:'');
    if(p.get('view')) return {view:p.get('view')||'',ref:p.get('ref')||''};
    if(isView(raw)) return {view:raw,ref:''};
    return {};
  }
  function navURL(view,ref=''){
    const p=new URLSearchParams();p.set('view',view);if(ref)p.set('ref',ref);
    return '#'+p.toString();
  }
  function rememberScroll(view){
    if(!view)return;
    scrolls[view]=Math.max(0,Math.round(window.scrollY||document.documentElement.scrollTop||0));
    try{localStorage.setItem(NAV_SCROLL,JSON.stringify(scrolls));}catch(e){}
  }
  function currentState(refOverride){
    const v=activeView();
    const hp=hashParts();
    return {oscpNav:1,serial:navSerial,view:v,ref:refOverride!==undefined?refOverride:(hp.ref||''),scrollY:Math.max(0,Math.round(window.scrollY||0))};
  }
  function updateHistoryButtons(){
    const b=document.getElementById('navBackBtn'),f=document.getElementById('navForwardBtn');
    /* R2-436: navSerial resets to 0 on reload, but history.length>1 means the
       browser still has back entries (e.g. arrived via a deep link) — do not
       disable Back on serial alone. Forward stays serial-gated: the split of
       history.length into back/forward entries is not observable. */
    if(b)b.disabled=navSerial<=0&&history.length<=1;
    if(f)f.disabled=navSerial>=navMaxSerial;
  }
  function updateViewChrome(view){
    try{localStorage.setItem(NAV_STORE,view);}catch(e){}
    const userNav=window.__oscpNavClick===true;window.__oscpNavClick=false;
    const active=[...document.querySelectorAll('.navbtn')].find(b=>b.dataset.view===view);
    if(userNav&&active&&active.scrollIntoView){
      try{active.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});}catch(e){}
    }
    updateHistoryButtons();
  }
  async function waitForReferenceAnchor(anchor,timeout=12000){
    const deadline=Date.now()+Math.max(500,Number(timeout)||12000);
    while(Date.now()<deadline){
      const direct=document.getElementById(anchor);if(direct)return direct;
      try{
        const api=window.OSCP_REFERENCE;
        if(api?.waitForAnchor){const el=await api.waitForAnchor(anchor,{timeout:Math.max(500,deadline-Date.now())});if(el)return el;if(api.error?.())return null}
        else api?.start?.();
      }catch(_){}
      await new Promise(r=>setTimeout(r,40));
    }
    return document.getElementById(anchor);
  }
  function expandReferencePath(anchorOrEl){
    const el=typeof anchorOrEl==='string'?document.getElementById(anchorOrEl):anchorOrEl;
    if(!el)return null;
    let d=el.matches?.('details')?el:el.closest?.('details');
    while(d){d.open=true;d=d.parentElement?.closest?.('details')||null;}
    /* 21 Dec 2026: h2 jump opens chapter subsections (mirrors core). */
    if(el.tagName==='H2'){let sib=el.nextElementSibling;
      while(sib&&sib.tagName!=='H2'){if(sib.tagName==='DETAILS')sib.open=true;sib=sib.nextElementSibling}}
    return el;
  }
  async function openReferenceAnchor(anchor,restoreScroll){
    if(!anchor)return null;
    const el=await waitForReferenceAnchor(anchor);
    if(!el){
      /* #795: a deep link that names a reference section this version does
         not have must say so instead of failing silently. */
      try{if(typeof toast==='function')toast('Saved link points to reference “'+anchor+'”, which was not found in this version.')}catch(_){}
      return null;
    }
    expandReferencePath(el);
    if(Number.isFinite(restoreScroll))window.scrollTo({top:restoreScroll,behavior:'instant'});
    else el.scrollIntoView({behavior:'instant',block:'start'});
    el.classList.add('highlight');setTimeout(()=>el.classList.remove('highlight'),1200);
    return el;
  }

  /* #905: fail fast on a stale saved ref instead of the 12 s anchor wait — but only
     once the search index is ready, so an unbuilt index never rejects a valid ref. */
  function validateSavedRef(ref){
    let known=null;try{if(window.OSCP_REFERENCE_READY&&window.OSCP_REFERENCE?.knownAnchors)known=window.OSCP_REFERENCE.knownAnchors()}catch(_){known=null}
    if(!known||known.includes(ref)||document.getElementById(ref))return true;
    const num=String(ref).match(/ref-(\d+)/)?.[1];
    const close=num?known.find(a=>String(a).startsWith('ref-'+num)):null;
    try{if(typeof toast==='function')toast('Saved link points to reference “'+ref+'”, which was not found in this version.'+(close?' Closest match: '+close:''))}catch(_){}
    return false;
  }

  // Final wrapper: all inherited view render hooks still execute through baseSwitch.
  window.switchView=switchView=function(id,opts){
    opts=opts||{};const legacy=LEGACY_VIEW_MAP[id]||null;id=safeView(id);
    /* #802: navigating closes the mobile menu (it is a fixed overlay). */
    if(document.body.classList.contains('navOpen')){document.body.classList.remove('navOpen');if(typeof syncNavMenuBtn==='function')syncNavMenuBtn();else document.getElementById('navMenuBtn')?.setAttribute('aria-expanded','false')}
    const before=activeView();
    const same=before===id;
    if(!historyReplay&&!same){
      rememberScroll(before);
      try{history.replaceState({...currentState(),view:before,scrollY:scrolls[before]||window.scrollY||0},'',location.href);}catch(e){}
    }
    baseSwitch(id);
    applyLegacyOs(legacy);
    updateViewChrome(id);
    /* #537: forward navigation used to always land at the top even though
       the scroll offset was stored — restore the stored offset when
       re-entering a previously-visited view. First visits still land at 0
       (no stored offset); same-view clicks and anchor jumps keep their own
       scroll handling. Mirrors the popstate restore below. */
    if(!historyReplay&&!same&&!opts.anchor){
      const y=scrolls[id]||0;
      if(y>0)try{window.scrollTo({top:y,behavior:'instant'})}catch(e){}
    }
    /* #773: AD iframe deep-linking. The AD hub cannot pass a section yet
       (ad-hub.js), but any caller that does switchView('bloodhoundAclView',
       {anchor:'s-…'}) lands inside the iframe document at that section
       instead of at the top of a 538 KB page.
       6 Dec 2026 (AD INLINE): the iframes are srcdoc, not file URLs —
       setting frame.src would navigate away from the inlined document
       (frame.src is "about:srcdoc"). Scroll inside the readable
       contentDocument instead; the old src-fragment path stays only for
       a non-srcdoc iframe, if one ever returns. Instant (not the pages'
       smooth CSS scroll-behavior) so the landing is exact, and one
       delayed retry: on a first visit the lazy iframe may not have its
       document yet when this runs synchronously. */
    if(opts.anchor&&(id==='bloodhoundAclView'||id==='adCommandsQuickRefView')){
      try{
        const frame=document.getElementById(id)?.querySelector('iframe');
        if(frame){
          const anchor=String(opts.anchor).replace(/^#/,'');
          if(frame.hasAttribute('srcdoc')){
            const jump=()=>{try{const el=frame.contentDocument?.getElementById(anchor);if(el){/* Batch 2: a Windows-tab anchor is display:none until its tab is shown — switch tab first, then land. Instant, never smooth. */const pane=el.closest?.('.tabpane');if(pane&&!pane.classList.contains('active')){try{frame.contentWindow?.showTab?.(pane.id==='tab-windows'?'windows':'kali')}catch(_){}}let det=el.closest?.('details');while(det){det.open=true;det=det.parentElement?.closest?.('details')}
              /* 25 Dec 2026: AD-iframe landings highlight like reference landings. */
              try{el.style.outline='3px solid #b58900';el.style.outlineOffset='2px';setTimeout(()=>{el.style.outline='';el.style.outlineOffset=''},2000)}catch(_){}
              try{el.scrollIntoView({behavior:'instant',block:'start'})}catch(_){el.scrollIntoView()}return true}}catch(_){}return false};
            jump();
            /* One delayed retry: on a first visit the lazy iframe may not
               have its document yet when the synchronous jump runs; the
               retry is idempotent once the document is there. */
            setTimeout(jump,400);
          }else{
            const base=String(frame.getAttribute('src')||frame.src||'').split('#')[0];
            if(base)frame.src=base+'#'+anchor;
          }
        }
      }catch(e){}
    }
    try{refreshMsfRecorded()}catch(e){}
    if(!historyReplay&&opts.history!==false&&!same){
      navSerial++;navMaxSerial=navSerial;
      try{history.pushState({oscpNav:1,serial:navSerial,view:id,ref:'',scrollY:0},'',navURL(id));}catch(e){}
    }else if(!historyReplay&&same&&opts.replace===true){
      try{history.replaceState({oscpNav:1,serial:navSerial,view:id,ref:'',scrollY:window.scrollY||0},'',navURL(id));}catch(e){}
    }
    return id;
  };

  // Reference jumps become real history entries and Back returns to prior view/scroll.
  if(typeof window.openRef==='function'||typeof openRef==='function'){
    const baseOpenRef=window.openRef||openRef;
    window.openRef=openRef=function(anchor){
      const before=activeView(),hpBefore=hashParts();rememberScroll(before);
      if(before==='referenceView'&&hpBefore.ref&&hpBefore.ref!==anchor){
        try{history.replaceState({...currentState(hpBefore.ref),view:'referenceView',ref:hpBefore.ref,scrollY:scrolls.referenceView||window.scrollY||0},'',navURL('referenceView',hpBefore.ref));}catch(e){}
      }
      const result=baseOpenRef(anchor);
      Promise.resolve(result).then(ok=>{
        if(ok!==false){
          const el=expandReferencePath(anchor);
          if(el)requestAnimationFrame(()=>el.scrollIntoView({behavior:'instant',block:'start'}));
        }else{
          /* #794: the failure toast already names the anchor for a missing
             section (core openRef); log it here too so a vanished toast
             still leaves a trace with the anchor name attached. */
          try{console.warn('[OSCP] openRef failed for anchor: '+anchor)}catch(_){}
        }
      });
      setTimeout(()=>{
        try{
          const st={...(history.state||{}),oscpNav:1,view:'referenceView',ref:anchor||'',scrollY:window.scrollY||0};
          if(before==='referenceView'&&hpBefore.ref&&hpBefore.ref!==anchor){
            navSerial++;navMaxSerial=navSerial;st.serial=navSerial;history.pushState(st,'',navURL('referenceView',anchor||''));
          }else history.replaceState(st,'',navURL('referenceView',anchor||''));
          updateHistoryButtons();
        }catch(e){}
      },45);
      return result;
    };
  }

  window.addEventListener('popstate',e=>{
    const hp=hashParts();
    const st=e.state&&e.state.oscpNav?e.state:null;
    if(!st&&!hp.view){updateHistoryButtons();return;}
    const legacyPop=LEGACY_VIEW_MAP[st?.view||hp.view]||null;
    const view=safeView(st?.view||hp.view||'simpleExamView');
    const ref=st?.ref||hp.ref||'';
    const y=Number.isFinite(st?.scrollY)?st.scrollY:(scrolls[view]||0);
    if(Number.isFinite(st?.serial))navSerial=st.serial;
    historyReplay=true;
    try{baseSwitch(view);applyLegacyOs(legacyPop);updateViewChrome(view);}finally{historyReplay=false;}
    if(ref)openReferenceAnchor(ref,y||undefined);
    else try{window.scrollTo({top:y||0,behavior:'instant'})}catch(e){}
  });

  window.addEventListener('hashchange',()=>{
    if(historyReplay)return;
    const hp=hashParts();if(!hp.view)return;
    const legacyHash=LEGACY_VIEW_MAP[hp.view]||null;
    /* #795: a saved link naming a view this version does not have must say so. A legacy old-desk id is not unknown — it maps to the unified desk, so no toast. */
    if(!isView(hp.view)&&!legacyHash){try{if(typeof toast==='function')toast('Saved link points to view \u201c'+hp.view+'\u201d, which does not exist in this version — opened Start instead.')}catch(_){}}
    const view=safeView(hp.view);
    if(activeView()!==view){historyReplay=true;try{baseSwitch(view);applyLegacyOs(legacyHash);updateViewChrome(view);}finally{historyReplay=false;}}
    if(hp.ref&&validateSavedRef(hp.ref))openReferenceAnchor(hp.ref);
  });

  window.addEventListener('beforeunload',()=>{
    const v=activeView();rememberScroll(v);
    try{history.replaceState({...currentState(),view:v,scrollY:scrolls[v]||window.scrollY||0},'',location.href);}catch(e){}
  });

  document.addEventListener('click',e=>{if(e.target?.closest?.('.navbtn[data-view]'))window.__oscpNavClick=true;},true);
  // App buttons + native Alt+Left/Right behavior.
  document.getElementById('navBackBtn')?.addEventListener('click',()=>history.back());
  document.getElementById('navForwardBtn')?.addEventListener('click',()=>history.forward());
  /* R2-890: skip link to the active view's heading. Views carry no heading
     ids, so the heading is resolved at click time instead of an href — the
     first h1/h2 of the active view, made focusable on demand. The button
     carries no id (the static ID ratchet has no headroom); it is the only
     <button class="skipLink">, so it is selected by class. */
  document.querySelector('button.skipLink')?.addEventListener('click',()=>{
    const h=document.querySelector('.view.active h1, .view.active h2');
    if(!h)return;
    if(!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');
    h.focus();
    try{h.scrollIntoView({block:'start'})}catch(_){}
  });

  /* #772: nav buttons that are a view switch PLUS a reference jump declare
     both steps (data-view + data-openref) instead of an inline two-action
     onclick. The view switch happens first; openRef then lands on the
     anchor. data-view also lets the nav-active-state logic mark the
     button active, which the inline version never did. */
  document.addEventListener('click',e=>{
    const b=e.target?.closest?.('[data-openref]');
    if(!b)return;
    const anchor=b.dataset.openref;
    if(!anchor)return;
    e.preventDefault();
    try{
      if(b.dataset.view)switchView(b.dataset.view);
      openRef(anchor);
    }catch(err){try{openRef(anchor)}catch(_){}}
  });

  /* #187: the remaining mechanical template buttons declare their action
     (data-switchview for a plain view switch, data-click for "click another
     button") instead of an inline onclick. Buttons carrying data-openref
     are owned by the #772 handler above, never this one. The two setOs
     compounds stay inline — they reach into privesc module state. */
  document.addEventListener('click',e=>{
    const b=e.target?.closest?.('[data-switchview],[data-click]');
    if(!b||b.hasAttribute('data-openref'))return;
    try{
      if(b.dataset.switchview)switchView(b.dataset.switchview);
      else if(b.dataset.click)document.getElementById(b.dataset.click)?.click();
    }catch(_){}
  });

  /* #738: sidebar nav buttons carry a leading emoji plus text. The text is
     already the real label, but a screen reader may announce the emoji
     glyph too ("⚡ Service Router" vs "⚡ High-Signal Engine" collide on
     the same glyph). Give each nav button an emoji-free accessible name;
     the visible text is unchanged. */
  try{
    document.querySelectorAll('.navbtn').forEach(b=>{
      const plain=String(b.textContent||'').replace(/[\p{Extended_Pictographic}\p{So}\u2190-\u21FF\u2B00-\u2BFF\uFE0F\u200D]/gu,'').replace(/\s+/g,' ').trim();
      if(plain&&plain!==String(b.textContent||'').trim())b.setAttribute('aria-label',plain);
    });
  }catch(e){}

  // Keep the exam-facing navigation small. The inherited engine remains one click away.
  document.querySelectorAll('[data-privesc-os]').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>window.OSCP_PRIVESC_UNIFIED?.setOs?.(b.dataset.privescOs),30)));
  /* Batch 3 (24 Dec 2026): hybrid groups run Start here → … → Common →
     Finish, then Rare views below Finish. Rare buttons carry explicit
     advancedNav in the template (no positional marking); Submit report
     is last in Finish and last visible in simple mode. */
  document.querySelectorAll('#nav .navbtn.advancedNav').forEach(el=>el.classList.add('advancedNav'));
  /* 24 Dec 2026 batch 1: collapsible sidebar groups. The group headers
     are buttons (name + count + chevron, aria-expanded); toggling hides
     the sibling navbtns up to the next header / More-views toggle — no
     DOM wrapping, so the explicit advancedNav simple-mode hiding
     keeps working exactly as before.
     Default open: Start here + the group holding the active entry;
     navigating auto-opens the active group (MutationObserver on the
     active class, so every switchView/openRef path is covered). Open
     groups persist in localStorage oscp:nav-groups:v1. Rare views stay
     hidden until More views; turning More views on opens that group. */
  const NAV_GROUP_STORE='oscp:nav-groups:v1';
  const navGroupLabels=[...document.querySelectorAll('#nav > .navSectionLabel')];
  const navGroupKey=label=>label.dataset.phase??'rare';
  function navGroupMembers(label){
    const out=[];let el=label.nextElementSibling;
    while(el&&!el.classList.contains('navSectionLabel')&&el.id!=='advancedToggle'){
      if(el.classList.contains('navbtn'))out.push(el);
      else if(el.classList.contains('navsep')&&out.length)break;
      el=el.nextElementSibling;
    }
    return out;
  }
  let navOpenGroups=null;
  try{const saved=JSON.parse(localStorage.getItem(NAV_GROUP_STORE)||'null');
    if(Array.isArray(saved))navOpenGroups=new Set(saved.filter(k=>typeof k==='string'));}catch(e){}
  function persistNavGroups(){try{localStorage.setItem(NAV_GROUP_STORE,JSON.stringify([...navOpenGroups]))}catch(e){}}
  function applyNavGroup(label,open){
    label.setAttribute('aria-expanded',String(!!open));
    navGroupMembers(label).forEach(b=>b.classList.toggle('navGroupClosed',!open));
  }
  function setNavGroup(label,open){
    if(open)navOpenGroups.add(navGroupKey(label));else navOpenGroups.delete(navGroupKey(label));
    applyNavGroup(label,open);persistNavGroups();
  }
  function navGroupOf(btn){return navGroupLabels.find(l=>navGroupMembers(l).includes(btn))||null}
  function openActiveNavGroup(){
    const active=document.querySelector('#nav .navbtn.active');if(!active)return;
    const label=navGroupOf(active);if(!label)return;
    if(navGroupKey(label)==='rare'&&!document.body.classList.contains('advancedMode'))setAdvancedMode(true);
    if(label.getAttribute('aria-expanded')!=='true')setNavGroup(label,true);
  }
  if(!navOpenGroups){
    navOpenGroups=new Set(['0']);
    const active=document.querySelector('#nav .navbtn.active');
    const label=active&&navGroupOf(active);
    if(label)navOpenGroups.add(navGroupKey(label));
  }
  persistNavGroups();
  navGroupLabels.forEach(label=>{
    applyNavGroup(label,navOpenGroups.has(navGroupKey(label)));
    label.addEventListener('click',()=>setNavGroup(label,label.getAttribute('aria-expanded')!=='true'));
  });
  new MutationObserver(()=>openActiveNavGroup())
    .observe(document.getElementById('nav'),{subtree:true,attributes:true,attributeFilter:['class']});
  openActiveNavGroup();
  let advanced=false;
  try{advanced=localStorage.getItem(MODE_STORE)==='1';}catch(e){}
  function setAdvancedMode(on){
    advanced=!!on;document.body.classList.toggle('advancedMode',advanced);
    /* #461–#466: SIMPLE_VIEWS is consulted here — buttons for exam-critical
       views lose the advancedNav class, so they stay visible in simple mode.
       Every other post-toggle button keeps it. */
    document.querySelectorAll('.navbtn[data-view]').forEach(b=>{
      if(SIMPLE_VIEWS.has(b.dataset.view))b.classList.remove('advancedNav');
    });
    /* #442/#469/#950: one label pair, with the count derived from the nav
       buttons actually hidden in simple mode — never a hardcoded "50".
       R2 #893 (3 Dec 2026): the menu-row toggle (#advancedToggleMenu, top
       bar next to Menu) shows the same label/state as the sidebar toggle
       — both are driven here, and only an explicit tap on either flips
       the mode (opening the menu never calls setAdvancedMode). */
    const n=document.querySelectorAll('.navbtn[data-view].advancedNav').length||0;
    /* 6 Dec 2026 (audit finding 4): the old labels never fit the 168px
       sidebar button — "Show all views (26 more)" needs 217px and the
       text spilled ~50px past the button chrome (.btn is nowrap). The
       visible label is now the short form that fits; the full label
       with the count lives in the title attribute on both toggles. */
    const label=advanced?'Fewer views':'More views';
    const fullLabel=advanced?('Fewer views — hides '+n+' rare views'):('More views ('+n+' rare views: what matters now, attack path, search, scan intake, analyzer, rule guard, journal, settings, when it breaks)');
    for(const id of ['advancedToggle','advancedToggleMenu']){const b=document.getElementById(id);if(b){b.textContent=label;b.title=fullLabel+(id==='advancedToggleMenu'?' — same toggle as in the sidebar menu':'');b.setAttribute('aria-pressed',String(advanced));}}
    try{localStorage.setItem(MODE_STORE,advanced?'1':'0');}catch(e){}
    /* Batch 1: More views reveals the Rare views group expanded, exactly
       as before groups could collapse (9 rare views, one click). */
    if(advanced){const rare=navGroupLabels.find(l=>navGroupKey(l)==='rare');
      if(rare&&rare.getAttribute('aria-expanded')!=='true')setNavGroup(rare,true);}
  }
  document.getElementById('advancedToggle')?.addEventListener('click',()=>setAdvancedMode(!advanced));
  document.getElementById('advancedToggleMenu')?.addEventListener('click',()=>setAdvancedMode(!advanced));
  setAdvancedMode(advanced);

  /* R2-430: the one modal-guard selector. Core Ctrl+K uses
     window.OSCP_MODAL_SELECTOR too (with a literal fallback); every new
     modal is added here once. Stuck modal included (R2-413). */
  window.OSCP_MODAL_SELECTOR='.v26Backdrop.open, #examHelpBackdrop.open, #examBankModal.open, #quickNoteBackdrop.open, #examResetModal.open';
  window.OSCP_MODAL_SELECTOR_NO_HELP='.v26Backdrop.open, #examBankModal.open, #quickNoteBackdrop.open, #examResetModal.open';
  // One capture-phase router owns exam shortcuts; inherited duplicate listeners were removed.
  /* R1 #840 (2 Dec 2026): Alt+N/B/Z/H/I/J/D/F/R live HERE, in ALT_ACTIONS,
     not in the feature files — this router is capture-phase and registered
     first (load order #15), so one handler owns each Alt key and no
     load-order race can swallow or double-fire a shortcut. The per-key
     guards are the feature handlers' own guards, preserved: !editing
     (computed above for every Alt key), no Ctrl/Cmd, not composing, not
     defaultPrevented. Alt+0 stays owned here too, AND exam-stuck.js keeps
     its own Alt+0 branch as the fallback: it fires only when this router
     never registered (the router stops propagation, so the fallback never
     double-fires when the router loads). #470/#471/#472/#473's old split
     (J/D/F in exam-integration, R in passer-loop, H/I left to the
     work/index handlers) is superseded by this map. */
  const ALT_ACTIONS=Object.freeze({
    'n':()=>window.OSCP_V25?.note?.(true),
    'b':()=>window.OSCP_PROOF_BANK?.open?.(),
    'z':()=>window.OSCP_READER?.toggleFocus?.(),
    'h':()=>window.OSCP_V26?.openWork?.(),
    'j':()=>window.OSCP_NEXT_ACTIONS?.open?.(),
    'd':()=>window.OSCP_V33?.openDossier?.(),
    'f':()=>window.OSCP_V33?.openPreflight?.(),
    'i':()=>window.OSCP_EXAM_INDEX?.open?.(),
  });
  /* R2-426/427: one letter = one destination in both modes. Alt a/c/e/s/t
     now match G-to (A=AD, C=clock, E=escalate, S=router, T=trees); the views
     they displaced (audit/coverage/vault/sanity/regression) have no free
     Alt letter left - every spare letter is owned (Bank/Focus/Palette/Note/
     Index/Preflight/Dossier/Reset) - so they are nav-only until a letter
     frees up. W = hypothesis in both modes (was a privesc duplicate). */
  const SHORTCUTS={
    'x':'workspaceView','c':'clockView','a':'adHubView','e':'privescUnifiedView','s':'serviceRouterView','t':'methodologyView','k':'clockView',
    'v':'revertView','u':'submissionView','l':'privescUnifiedView','w':'workspaceView','q':'serviceRouterView',
    'g':'guardView','o':'analyzerView',
    '1':'simpleExamView','2':'workspaceView','3':'credentialsView','4':'reportsView','5':'referenceView','6':'toolArsenalView','m':'methodologyView',
    '7':'intakeView','8':'workspaceView','9':'toolArsenalView'
  };
  // Alt shortcuts are best-effort: browsers/OS can intercept them before JS sees them.
  // Reliable in-app alternative: press G, release, then a destination key within 2 seconds.
  const GO_KEYS=Object.freeze({
    '1':'simpleExamView','w':'workspaceView','a':'adHubView',
    'e':'privescUnifiedView','l':'privescUnifiedView',
    'c':'clockView','t':'methodologyView','m':'methodologyView',
    's':'serviceRouterView'
  }); /* 'l' was missing: G->L toasted "No G->L destination" while Alt+L worked and the privesc hero advertises G->L (browser-smoke find, Dec 2026). */
  const GO_ACTIONS=Object.freeze({
    'b':()=>window.OSCP_PROOF_BANK?.open?.(),
    'h':()=>window.OSCP_V26?.openWork?.(),
    'n':()=>window.OSCP_V25?.note?.(true),
    'p':()=>window.OSCP_V26?.openPalette?.(),
    'j':()=>window.OSCP_NEXT_ACTIONS?.open?.(),
    'f':()=>window.OSCP_V33?.openPreflight?.(),
    'i':()=>window.OSCP_EXAM_INDEX?.open?.(),
    'v':()=>switchView('v16HighSignalView'),
    /* R2-831: G→D opens the service dossier (Alt+D's reliable twin) and
       G→R opens the fresh-eyes reset (Alt+R's). 'd' used to duplicate 'a'
       (both adHubView); 'r' used to open the reference, which keeps its
       Alt+5 shortcut, sidebar button and search entry points. */
    'd':()=>window.OSCP_V33?.openDossier?.(),
  });
  let goPending=false,goTimer=0,goTick=0,goDeadline=0;
  /* #713/#836: the pending G→ state is visible, not silent — with a live countdown. */
  function showGoPending(on){
    let el=document.getElementById('goPendingIndicator');
    if(!el&&on){el=document.createElement('div');el.id='goPendingIndicator';document.body.appendChild(el);}
    if(!el)return;
    el.hidden=!on;
    if(on)el.textContent='G → … (press a destination key, or Esc to cancel)';
    else el.textContent=''; /* #964: clear while hidden so the next show announces fresh text */
  }
  function cancelGo(){goPending=false;clearTimeout(goTimer);goTimer=0;clearInterval(goTick);goTick=0;showGoPending(false);}
  document.addEventListener('keydown',e=>{
    const k=String(e.key||'').toLowerCase();
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.isComposing)return;
    /* Editing/modal state is computed before the Alt branch: the Alt path
       used to run before any editing check at all (#482). */
    const editing=e.target?.closest?.('input,textarea,select,[contenteditable], [role="textbox"]');
    const modal=document.querySelector(window.OSCP_MODAL_SELECTOR);
    const otherModal=document.querySelector(window.OSCP_MODAL_SELECTOR_NO_HELP);
    /* #815: stash pre-shortcut focus so trap() can return focus to it when a shortcut opens a dialog. */
    if(!editing&&document.activeElement&&document.activeElement!==document.body)window.__OSCP_LAST_SHORTCUT_FOCUS__=document.activeElement;
    if(e.altKey){
      /* #838: Alt+←/→ must not navigate history behind an open dialog. */
      if(modal&&(k==='arrowleft'||k==='arrowright'))return;
      /* #482: Alt shortcuts must not fire while typing in a field. Only
         Alt+←/→ still act, and only after a dirty-form confirm. */
      if(editing){
        if(k==='arrowleft'||k==='arrowright'){
          /* R2-839 (2 Dec 2026): compare against each field's default value,
             not mere non-emptiness — pre-filled defaults (#simpleRotateMinutes
             20, #ovbLport 4444) used to cry wolf on every Alt+←. Per-field
             dirty tracking IS the defaultValue sync: every programmatic write
             to an input/textarea (restore from saved state, derived fill,
             autosave) also sets defaultValue, so a field the app populated
             never false-positives, while text the user typed but has not saved
             still differs and still confirms. Deliberately NO global change
             listener: a save-on-button field (clock, guard scope, finding
             title) must not go clean on blur, or its unsaved text would be
             lost silently. Checkbox/radio inputs are EXCLUDED from the scan:
             their .value is the value attribute ('on' when absent) while
             .defaultValue is '' — every bare checkbox false-positived on
             every Alt+← (live CDP probe, 2 Dec 2026: ~180 checkboxes, all
             v='on' d=''). Their state is .checked and they apply on change,
             not as unsaved text. File inputs stay in the scan — a chosen
             file is unsaved state. */
          const dirty=[...document.querySelectorAll('input,textarea')].some(el=>el.id!=='globalSearch'&&el.type!=='checkbox'&&el.type!=='radio'&&String(el.value||'').trim()!==String(el.defaultValue||'').trim());
          if(dirty&&!confirm('Leave this view? Unsaved text in a form field may be lost.')){e.preventDefault();e.stopImmediatePropagation();return;}
          e.preventDefault();e.stopImmediatePropagation();k==='arrowleft'?history.back():history.forward();return;
        }
        return;
      }
      // R1 #840: Alt+H/I are owned by ALT_ACTIONS above, not left to the
      // work-state/index handlers any more; the arrows stay here.
      if(k==='arrowleft'||k==='arrowright'){e.preventDefault();e.stopImmediatePropagation();k==='arrowleft'?history.back():history.forward();return;}
      /* #67/#68: P is reserved for the command palette on every modifier. */
      if(k==='p'){e.preventDefault();e.stopImmediatePropagation();try{window.OSCP_V26?.openPalette?.()}catch(_){}return;}
      /* R2-428: Alt+0 is the stuck reset - owned here, not by a side
         listener that a future SHORTCUTS entry could swallow. '0' is
         reserved in SHORTCUTS by this branch (never add it there). */
      if(k==='0'){e.preventDefault();e.stopImmediatePropagation();try{window.OSCP_STUCK_RESET?.open?.()}catch(_){}return;}
      /* R1 #840: feature Alt keys (N/B/Z/H/I/J/D/F/R) dispatch through
         ALT_ACTIONS with the same guards as the old feature handlers. */
      const act=ALT_ACTIONS[k];if(act){e.preventDefault();e.stopImmediatePropagation();act();return;}
      const v=SHORTCUTS[k];if(!v)return;
      e.preventDefault();e.stopImmediatePropagation();switchView(v);return;
    }
    /* #480: '?' must not toggle help on top of an open modal (Bank, Stuck,
       Palette, Index, Note). The help backdrop itself is exempt so '?' can
       still close help. This router is capture-phase and registered first,
       so stopping here also blocks exam-navigator's modal-blind '?' handler. */
    if(e.key==='?'&&otherModal){e.preventDefault();e.stopImmediatePropagation();return;}
    // Never intercept normal typing, modal keyboard handling, or editable controls.
    /* #69/#712: '?' needs Shift, so it reaches this router as a shift key.
       The exam-navigator owns '?' for normal focus; this router only fills
       the gaps it leaves — focus on a <button> (which its isEditing()
       treats as editing) or on a <select> (same). Both are non-typing
       controls, so '?' can never be typed into them; the navigator's own
       handler returns early for both, so there is no double-toggle. */
    if(e.key==='?'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!editing&&!otherModal){
      e.preventDefault();e.stopImmediatePropagation();
      try{window.OSCP_V24?.help?.(!document.getElementById('examHelpBackdrop')?.classList.contains('open'))}catch(_){}
      return;
    }
    if(editing||modal||e.repeat||e.shiftKey){cancelGo();return;}
    if(k==='escape'){cancelGo();return;}
    if(k==='g'){cancelGo();goPending=true;goDeadline=Date.now()+2000;goTimer=setTimeout(cancelGo,2000);goTick=setInterval(()=>{const el=document.getElementById('goPendingIndicator');if(el&&goPending)el.textContent='G → … ('+Math.max(0,(goDeadline-Date.now())/1000).toFixed(1)+'s — press a destination key, or Esc to cancel)'},100);showGoPending(true);return;}
    if(!goPending)return;
    cancelGo();
    const v=GO_KEYS[k];
    if(v){e.preventDefault();e.stopImmediatePropagation();switchView(v);return;}
    const run=GO_ACTIONS[k];
    if(run){e.preventDefault();e.stopImmediatePropagation();run();return;}
    /* #835: an unknown G→ key fails visibly instead of silently cancelling. */
    if(typeof toast==='function')toast('No G→'+k.toUpperCase()+' destination');
  },true);

  // Initial deep link / last-view restoration without adding a fake history entry.
  try{history.scrollRestoration='manual';}catch(e){}
  const hp=hashParts();
  let initial=hp.view;
  let bootLegacy=LEGACY_VIEW_MAP[initial]||null;
  if(bootLegacy)initial=bootLegacy.view;
  if(!isView(initial)){
    /* #795: a bookmarked deep link naming a view this version does not
       have must say so instead of silently opening Start. */
    if(hp.view){try{if(typeof toast==='function')toast('Saved link points to view “'+hp.view+'”, which does not exist in this version — opened Start instead.')}catch(_){}}
    try{initial=localStorage.getItem(NAV_STORE)||activeView();}catch(e){initial=activeView();}
    if(!bootLegacy)bootLegacy=LEGACY_VIEW_MAP[initial]||null;
    /* A stored legacy id must be mapped BEFORE the simple-mode gate below:
       'linuxStrategyView' is not in SIMPLE_VIEWS, so without this line a
       saved old-desk view would be forced to Start instead of the unified
       desk (caught by the 6 Dec 2026 removal probe). */
    if(bootLegacy)initial=bootLegacy.view;
  }
  if(!hp.view&&!advanced&&!SIMPLE_VIEWS.has(initial))initial='simpleExamView';
  initial=safeView(initial);
  historyReplay=true;
  try{baseSwitch(initial);applyLegacyOs(bootLegacy);updateViewChrome(initial);}finally{historyReplay=false;}
  const initialY=scrolls[initial]||0;
  try{history.replaceState({oscpNav:1,serial:navSerial,view:initial,ref:hp.ref||'',scrollY:initialY},'',navURL(initial,hp.ref||''));}catch(e){}
  if(hp.ref&&validateSavedRef(hp.ref))openReferenceAnchor(hp.ref); /* #905: stale ref fails fast with a closest match */
  else try{window.scrollTo({top:initialY,behavior:'instant'})}catch(e){}

  /* #70/#235: generate the missing help entries from the same GO_KEYS /
     GO_ACTIONS tables the router uses, so help cannot drift from the
     router again. Static template entries are left alone; only the keys
     help forgot (E/D/M/R/S/1) are added here. #183: every Alt shortcut is
     labelled "may not work — use G→key instead". */
  function generateHelpEntries(){
    const grid=document.querySelector('#examHelpBackdrop .examHelpGrid');
    if(!grid||grid.querySelector('[data-oscp-help-generated]'))return;
    /* Batch 3: generated entries get their own group heading so they do
       not land under the static "View" group. */
    const genHead=document.createElement('div');genHead.className='examHelpGroup';genHead.style.gridColumn='1/-1';
    const genB=document.createElement('b');genB.textContent='More ways in — G→key and Alt+key';genHead.append(genB);grid.append(genHead);
    const labels={'e':['PrivEsc — One Place','Linux + Windows escalation, same 12 steps.'],'d':['Service dossier','Active target ports with service methodology and truth checks.'],'m':['Methodology','The complete exam loop.'],'s':['Service Router','Ports → prioritised enumeration queue.'],'1':['Start','Return to the simple exam loop.'],'w':['Workspace','Per-target workspace.'],'j':['Next actions','Rank a small target-specific queue.'],'f':['App preflight','Check this local copy before the exam clock starts.'],'v':['High-Signal Engine','The next evidence-producing action.']};
    /* #831/#832: dedup by G→ key, not by title — title-dedup silently dropped
       G→E and G→D, whose titles already appear under G→L/G→A. */
    const staticGoKeys=new Set([...grid.querySelectorAll('.examHelpKey')].map(cell=>{const k=[...cell.querySelectorAll('kbd')];return k.length>=2&&k[0].textContent.trim()==='G'?k[1].textContent.trim().toLowerCase():null}).filter(Boolean));
    for(const [key,view] of Object.entries({...GO_KEYS,...Object.fromEntries(Object.keys(GO_ACTIONS).map(k=>[k,GO_ACTIONS[k]]))})){
      if(!labels[key]||staticGoKeys.has(key))continue;
      const d=document.createElement('div');d.className='examHelpKey';d.dataset.oscpHelpGenerated='1';
      const kbd=document.createElement('kbd');kbd.textContent='G';
      const arrow=document.createTextNode(' → ');
      const kbd2=document.createElement('kbd');kbd2.textContent=key.toUpperCase();
      const br=document.createElement('br');
      const b=document.createElement('b');b.textContent=labels[key][0];
      const desc=document.createElement('div');desc.className='muted';desc.textContent=labels[key][1];
      d.append(kbd,arrow,kbd2,br,b,desc);grid.append(d);
    }
    /* #183: mark every static Alt shortcut as best-effort. */
    grid.querySelectorAll('.examHelpKey').forEach(cell=>{
      const kbd=cell.querySelector('kbd');
      if(kbd&&/^Alt/i.test(kbd.textContent)&&!cell.querySelector('[data-oscp-alt-note]')){
        const note=document.createElement('div');note.className='muted';note.dataset.oscpAltNote='1';
        note.textContent='May not work — use G→key instead.';
        cell.append(note);
      }
    });
    /* #476: the Alt bindings help never mentioned. Added here, grouped by
       job, with the same best-effort note as the static Alt entries.
       R1 #840: Alt+J/D/F/R are owned by the central router now (they used
       to live in exam-integration / passer-loop); the keys are unchanged. */
    const altLabels={
      'c':['Exam Clock','Countdown + deadlines.'],
      'e':['Evidence list','Register screenshots/logs + hashes.'],
      'g':['Scope & Rule Guard','Lint a command before running it.'],
      'k':['Exam Clock','Countdown + deadlines.'],
      'o':['Output Analyzer','Paste output, get findings.'],
      's':['Service Router','Ports to prioritised enumeration queue.'],
      't':['Methodology','The complete exam loop.'],
      'u':['Submission Gate','Final submission checklist.'],
      'v':['Revert & Incident Ledger','Log reverts + incidents.'],
      'x':['Workspace','Per-target workspace.'],
      'a':['AD — One Place','12-step AD chain to the objective.'],
      'w':['Workspace','Per-target workspace.'],
      
      '2':['Workspace','Per-target workspace.'],
      '3':['Credential Matrix','Credential × service matrix.'],
      '4':['Evidence & Report','Validate + export the report.'],
      '5':['Reference','Searchable offline reference.'],
      '6':['Best Tools','29 recommended tools first.'],
      '7':['Scan Intake','Import Nmap output.'],
      '8':['Workspace','Per-target workspace and points.'],
      '9':['Best Tools','Recommended tools first.']
    };
    for(const [key,[title,desc]] of Object.entries(altLabels)){
      const d=document.createElement('div');d.className='examHelpKey';d.dataset.oscpHelpGenerated='1';
      const kbd=document.createElement('kbd');kbd.textContent='Alt+'+key.toUpperCase();
      const br=document.createElement('br');
      const b=document.createElement('b');b.textContent=title;
      const dd=document.createElement('div');dd.className='muted';dd.textContent=desc;
      const note=document.createElement('div');note.className='muted';note.dataset.oscpAltNote='1';note.textContent='May not work — use G→key instead.';
      d.append(kbd,br,b,dd,note);grid.append(d);
    }
    /* #477: Alt+P opens the palette too — the static entry lists only
       Ctrl+P. Rewrite its kbd to name all three ways in. */
    const pal=grid.querySelector('[data-help-key="palette"] kbd')||[...grid.querySelectorAll('.examHelpKey kbd')].find(k=>k.textContent.trim()==='Ctrl+P');
    if(pal)pal.textContent='Ctrl+P / Alt+P / G→P';
    /* #478: bare '.' opens the palette (scratch) and is documented nowhere. */
    const dot=document.createElement('div');dot.className='examHelpKey';dot.dataset.oscpHelpGenerated='1';
    const dk=document.createElement('kbd');dk.textContent='.';
    const dbr=document.createElement('br');
    const db=document.createElement('b');db.textContent='Command palette';
    const dd2=document.createElement('div');dd2.className='muted';dd2.textContent='Press . anywhere outside a text field (same as Ctrl+P).';
    dot.append(dk,dbr,db,dd2);grid.append(dot);
    /* High-Signal lost its Alt+P shortcut to the palette (#68). */
    const hs=document.createElement('div');hs.className='examHelpKey';hs.dataset.oscpHelpGenerated='1';
    const hb=document.createElement('b');hb.textContent='High-Signal Engine';
    const hd=document.createElement('div');hd.className='muted';hd.textContent='Via the nav: Show all views → High-Signal Engine. (Alt+P is now the command palette.)';
    hs.append(hb,hd);grid.append(hs);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',generateHelpEntries,{once:true});
  else generateHelpEntries();

  /* ===== Search UI fixes (#60-#62, #65, #66) — layered on core's
     renderSearch/scheduleSearchInput, same wrap pattern as switchView.
     Core owns the scoring (search-core) and the base renderer; this layer
     only changes interaction: no view hijack on typing, keyboard
     navigation, matched snippets, show-more, zero-result help, index
     timeout with retry. */
  let __lastNonSearchFocus=null;
  let __preSearchView='';
  let __searchIndexTimer=0;
  document.addEventListener('focusin',e=>{
    if(e.target&&e.target.id!=='globalSearch')__lastNonSearchFocus=e.target;
  });
  function __searchItems(){
    try{if(typeof ensureSearchItems==='function')return ensureSearchItems()||[]}catch(e){}
    try{return window.OSCP_SEARCH_INDEX?.ensure?.()||[]}catch(e){return[]}
  }
  function __scoredAll(q){
    /* #540: if search-core failed to load, fall back to core's own local
       scorer (the same one the base renderer uses) instead of silently
       returning no further results — and say so in the stats line. */
    const core=window.OSCP_SEARCH_CORE;
    const scorer=core?.fuzzyScore||(typeof fuzzyScore==='function'?fuzzyScore:null);
    if(!scorer)return [];
    /* 24 Dec 2026 recovery audit (D1): show-more ranking must match the
       main search ranking, including the exact-name/alias boost. */
    const boost=(typeof searchBoost==='function')?searchBoost:()=>0;
    if(!String(q||'').trim())return [];
    const relevant=(typeof window['OSCP_SEARCH_RELEVANT']==='function')?window.OSCP_SEARCH_RELEVANT:()=>true;
    const out=__searchItems().map(x=>({...x,score:scorer(x,q)+boost(x,q)})).filter(x=>x.score>0&&relevant(x,q)).sort((a,b)=>b.score-a.score||a.title.length-b.title.length);
    if(!core){
      const s=document.getElementById('searchStats');
      if(s&&!s.__oscpCoreWarned){s.__oscpCoreWarned=true;s.textContent+=' (search core failed to load — local scoring only)';}
    }
    return out;
  }
  /* Show-more rows are built with DOM creation (textContent), never
     insertAdjacentHTML/innerHTML: search text comes from the reference
     index and must not be parsed as HTML. */
  function __resultRow(x,q){
    const core=window.OSCP_SEARCH_CORE;
    const snippet=core?.snippetFor?core.snippetFor(x.text,q):String(x.text||'').slice(0,520);
    const row=document.createElement('div');row.className='result';row.setAttribute('role','option');row.tabIndex=-1;
    const top=document.createElement('div');top.className='row';top.style.justifyContent='space-between';
    const title=document.createElement('button');title.type='button';title.className='resultTitleBtn';title.dataset.open=x.anchor||'';if(x.view)title.dataset.view=x.view;const ts=document.createElement('span');ts.className='resultTitle';ts.textContent=x.title||'';title.append(ts);if(x.source){const src=document.createElement('span');src.className='resultSource';src.textContent=x.source;title.append(src)}
    /* #502: no internal ranking score is shown (the span used to leak it). */
    const pin=document.createElement('button');pin.type='button';pin.className='btn pinRef';pin.dataset.pin=x.anchor||'';
    try{pin.textContent=(typeof favorites!=='undefined'&&favorites.includes(x.anchor))?'★ Pin':'☆ Pin';}catch(e){pin.textContent='☆ Pin';}
    top.append(title,pin);row.append(top);
    const text=document.createElement('div');text.className='resultText';text.textContent=snippet;row.append(text);
    return row;
  }
  function __bindResultButtons(root){
    root.querySelectorAll('[data-open]').forEach(b=>{
      /* 25 Dec 2026: core rows already carry onclick=openSearchItem —
         binding them again double-fires. Show-more rows have no handler:
         route them through openSearchItem too (tool cards render/open,
         AD iframe sections land + highlight), never plain switchView. */
      if(b.__oscpBound||b.onclick)return;b.__oscpBound=true;
      b.addEventListener('click',()=>{try{if(typeof openSearchItem==='function')openSearchItem(b.dataset.open,b.dataset.view);else if(b.dataset.view)switchView(b.dataset.view);else openRef(b.dataset.open)}catch(e){}});
    });
    /* R2-509: Pin is bound exactly once, by delegation on #searchResults.
       Base rows keep core's onclick handler (skipped here); show-more rows
       have none, so the delegate binds them. No per-button markers. */
    if(!root.__oscpPinDelegated){
      root.__oscpPinDelegated=true;
      root.addEventListener('click',e=>{
        const b=e.target?.closest?.('[data-pin]');if(!b||b.onclick)return;
        try{if(typeof toggleFavorite==='function')toggleFavorite(b.dataset.pin)}catch(e){}
      });
    }
    root.querySelectorAll('[data-tag]').forEach(b=>{
      if(b.__oscpBound)return;b.__oscpBound=true;
      b.addEventListener('click',()=>{
        const input=document.getElementById('globalSearch');
        if(input)input.value=b.dataset.tag;
        try{window.renderSearch(b.dataset.tag)}catch(e){}
      });
    });
  }
  function __enhanceSearchResults(q){
    const results=document.getElementById('searchResults'),stats=document.getElementById('searchStats');
    if(!results)return;
    /* 25 Dec 2026: empty query = no results, no show-more, no stats
       rewrite (was "Showing 0 of 559" + a 128-element dump). */
    if(!String(q||'').trim()){results.querySelector('[data-oscp-show-more]')?.remove();return}
    results.setAttribute('role','listbox');
    results.setAttribute('aria-label','Search results');
    const core=window.OSCP_SEARCH_CORE;
    const items=__searchItems();
    /* #62: matched snippet (not the first 520 chars) + listbox semantics. */
    results.querySelectorAll('.result').forEach((row,i)=>{
      row.setAttribute('role','option');
      row.id='searchResult-'+i;
      const anchor=row.querySelector('[data-open]')?.dataset.open;
      const item=anchor?items.find(x=>x.anchor===anchor):null;
      const textEl=row.querySelector('.resultText');
      if(textEl&&item&&core?.snippetFor)textEl.textContent=core.snippetFor(item.text,q);
    });
    /* R2-508: no renderer emits span tags any more (core emits buttons),
       so the span-to-button rewrite is deleted, not kept as dead code. */
    __bindResultButtons(results);
    const shown=results.querySelectorAll('.result').length;
    const total=window.OSCP_REFERENCE_READY?__scoredAll(q).length:shown;
    const oldMore=results.querySelector('[data-oscp-show-more]');
    if(oldMore)oldMore.remove();
    /* #62: show-more instead of a silent 60 cap. */
    if(total>shown){
      const more=document.createElement('button');
      more.type='button';more.className='btn';more.dataset.oscpShowMore='1';
      more.textContent='Show more ('+(total-shown)+' more results)';
      more.addEventListener('click',()=>{
        const all=__scoredAll(q);
        const extra=all.slice(shown,shown+20).map(x=>__resultRow(x,q));
        more.remove();
        results.append(...extra);
        __enhanceSearchResults(q);
        /* #501: the count must follow the expansion ("120 of 340 shown"),
           not keep saying "60 best matches". */
        const st=document.getElementById('searchStats');
        const nowShown=results.querySelectorAll('.result').length;
        if(st)st.textContent='Showing '+nowShown+' of '+all.length+' best matches for "'+q+'"';
      });
      results.append(more);
    }
    /* #65: zero-result help — did-you-mean, alias hint, Service Router. */
    if(shown===0&&q&&q.trim()&&window.OSCP_REFERENCE_READY&&!results.querySelector('.zeroResult,.card')){
      const box=document.createElement('div');box.className='card';
      const title=document.createElement('b');title.textContent='No match for “'+q.trim()+'”.';
      box.append(title);
      const words=items.flatMap(x=>[x.title,...(x.tags||[])]);
      const sugg=core?.didYouMean?core.didYouMean(q,words,3):[];
      if(sugg.length){
        const line=document.createElement('div');line.className='muted';
        line.textContent='Did you mean (closest first): '; 
        sugg.forEach((s,i)=>{
          const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=s;
          b.addEventListener('click',()=>{const input=document.getElementById('globalSearch');if(input)input.value=s;try{window.renderSearch(s)}catch(e){}});
          line.append(b);if(i<sugg.length-1)line.append(document.createTextNode(' '));
        });
        box.append(line);
      }
      const aliases=core?.aliasesFor?core.aliasesFor(q):[];
      if(aliases.length){
        const line=document.createElement('div');line.className='muted';
        line.textContent='Related terms: '+aliases.slice(0,6).join(', ');
        box.append(line);
      }
      const serviceLike=/\d/.test(q)||q.includes('.')||/\b(smb|kerberos|ldap|rdp|winrm|ssh|ftp|http|https|dns|snmp|ad|dc|nfs|mssql|mysql)\b/i.test(q);
      if(serviceLike){
        const row=document.createElement('div');row.className='row';row.style.marginTop='8px';
        const routerBtn=document.createElement('button');routerBtn.type='button';routerBtn.className='btn primary';
        routerBtn.textContent='Open Service Router →';
        routerBtn.addEventListener('click',()=>{try{switchView('serviceRouterView')}catch(e){}});
        const hint=document.createElement('span');hint.className='muted';hint.textContent='Or search by port/service: 445, 3389, smb, kerberos.';
        row.append(routerBtn,hint);box.append(row);
      }
      results.append(box);
    }
    if(stats&&total>shown)stats.textContent='Showing '+shown+' of '+total+' best matches for "'+q+'" — narrow the query';
    /* #66: 5-second index timeout with visible error + retry. */
    if(!window.OSCP_REFERENCE_READY){
      clearTimeout(__searchIndexTimer);
      __searchIndexTimer=setTimeout(()=>{
        if(window.OSCP_REFERENCE_READY)return;
        const r=document.getElementById('searchResults'),s=document.getElementById('searchStats');
        if(!r)return;
        if(s)s.textContent='Search index did not load within 5 seconds.';
        r.replaceChildren();
        const err=document.createElement('div');err.className='card';
        err.textContent='The offline reference index is still loading or failed to start. Your query is kept — retry the index, or check the Reliability Preflight.';
        const retry=document.createElement('button');retry.type='button';retry.className='btn primary';retry.style.marginTop='8px';
        retry.textContent='Retry index';
        retry.addEventListener('click',()=>{try{window.OSCP_REFERENCE?.start?.()}catch(e){}try{window.renderSearch(q)}catch(e){}});
        err.append(retry);r.append(err);
      },window.OSCP_SEARCH_CORE?.SEARCH_INDEX_TIMEOUT_MS||5000);
    }else clearTimeout(__searchIndexTimer);
  }
  /* #61 (revised 6 Dec 2026, audit finding 1): typing in the top bar now
     renders live results. The original #61 rule — typing must NOT yank
     the view, only Enter/Ctrl+K switches — meant a query typed from any
     other view showed nothing until Enter, which the Chrome 157 audit
     caught (zero results while typing; results only after Enter). The
     core debounced handler (core-app.js scheduleSearchInput, 120 ms)
     already switches to searchView and renders, so the wrapper now
     passes the query through instead of dropping it; Enter, Esc and
     Ctrl+K behaviour below is unchanged, and typing while already on
     Search renders in place exactly as before. */
  if(typeof window.scheduleSearchInput==='function'&&!window.scheduleSearchInput.__oscpNoHijack){
    const baseSchedule=window.scheduleSearchInput;
    const wrappedSchedule=function(value){
      const q=String(value||'');
      const onSearch=document.getElementById('searchView')?.classList.contains('active');
      if(!q.trim()){if(onSearch)baseSchedule(value);return}
      baseSchedule(value); /* live: debounced switch to Search + render */
    };
    wrappedSchedule.__oscpNoHijack=true;
    window.scheduleSearchInput=wrappedSchedule;
  }
  if(typeof window.renderSearch==='function'&&!window.renderSearch.__oscpEnhanced){
    const baseRender=window.renderSearch;
    const wrappedRender=function(q){
      try{baseRender(q)}catch(err){
        const r=document.getElementById('searchResults'),s=document.getElementById('searchStats');
        if(s)s.textContent='Search failed to render.';
        if(r)r.replaceChildren(Object.assign(document.createElement('div'),{className:'card',textContent:'Search error: '+(err?.message||err)}));
        return;
      }
      try{__enhanceSearchResults(String(q||''))}catch(e){}
    };
    wrappedRender.__oscpEnhanced=true;
    window.renderSearch=wrappedRender;
  }
  document.addEventListener('oscp-reference-ready',()=>{clearTimeout(__searchIndexTimer)});
  /* #60: Enter on the search box while NOT on Search switches there and
     renders (exam-navigator owns Enter once results exist). Esc returns
     focus to where the user was before searching. */
  document.getElementById('globalSearch')?.addEventListener('focus',()=>{__preSearchView=activeView();});
  document.addEventListener('keydown',e=>{
    const input=document.getElementById('globalSearch');
    if(!input)return;
    /* #483: Esc works from a result button too — first Esc returns focus to
       the input, a second Esc (from the input) returns to the prior focus. */
    if(e.key==='Escape'&&e.target&&e.target.closest&&e.target.closest('#searchResults')){
      e.preventDefault();e.stopImmediatePropagation();input.focus();return;
    }
    if(e.target!==input)return;
    if(e.key==='Enter'&&!document.getElementById('searchView')?.classList.contains('active')){
      const q=input.value.trim();if(!q)return;
      e.preventDefault();e.stopImmediatePropagation();
      try{switchView('searchView');window.renderSearch(q)}catch(_){}
    }else if(e.key==='Escape'){
      e.preventDefault();
      if(input.value){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));return;}
      input.blur();
      if(__lastNonSearchFocus&&document.contains(__lastNonSearchFocus))__lastNonSearchFocus.focus();
      else if(__preSearchView)switchView(__preSearchView);
    } /* R2-507: ArrowUp removed here - exam-navigator owns both directions
         (Up from the input jumps to the last result, same as this did). */
  },true);

  /* #88/#89/#458: AD reference iframes — missing-file fallback + full
     screen. Detection is the iframe load/error events plus the
     contentDocument check below ONLY — no fetch probe (removed 3 Dec 2026:
     OSCP-RULES.md rule 1 requires no fetch call in any app JS, and the probe
     was the only one). 6 Dec 2026 (AD INLINE): the iframes no longer load
     files — the full pages are inlined as static srcdoc attributes at
     build time (see tools/build/build.mjs), so a lone index.html renders
     them. The load + text-length + 404-wording check below is unchanged:
     a srcdoc iframe fires load and its contentDocument is readable
     (sandbox allow-same-origin), and a real AD page is 50k+ chars with
     no 404 wording in its first 500 chars, pinned by the run-test. A
     short/404 body can now only mean the inlined document failed to
     render, not a missing file. On http a 404 still fires load, and the
     served 404 body is plain text, which Chrome wraps in a <pre> — so
     "no element children" does NOT catch it; the text-length + 404-wording
     check below does. On file:// a missing file fires error, and an
     unreadable document is not treated as proof of failure
     (see the catch below). */
  function wireAdIframes(){
    const jobs=[
      {view:'bloodhoundAclView',missing:'adRefMissingBloodhound',full:'bloodhoundFullscreen'},
      {view:'adCommandsQuickRefView',missing:'adRefMissingAdCommands',full:'adCommandsFullscreen'}
    ];
    for(const job of jobs){
      const section=document.getElementById(job.view);if(!section)continue;
      const frame=section.querySelector('iframe');if(!frame)continue;
      const showMissing=()=>{
        const el=document.getElementById(job.missing);
        if(el)el.hidden=false;
      };
      frame.addEventListener('error',showMissing);
      frame.addEventListener('load',()=>{
        setTimeout(()=>{
          try{
            const doc=frame.contentDocument;
            const text=doc&&doc.body?doc.body.textContent.trim():'';
            /* 3 Dec 2026 (Worker 3): a http 404 fires load with a plain-text
               body Chrome wraps in a <pre>, so the old empty-body check
               missed it (caught by the CDP probe). A real AD page is
               50k+ chars with no 404 wording in its first 500 chars, so a
               short body or a 404 body is a missing file. */
            if(!doc||!doc.body||!text||text.length<1000||/not found|404|file not found/i.test(text.slice(0,500)))showMissing();
            /* R2-916: a readable, non-empty iframe document proves the AD
               reference file exists in this session — the readiness strip
               uses this flag so "not yet verified" is not reported as PASS. */
            else window.__oscpAdRefsVerified=true;
          }catch(e){/* file:// + sandbox: unreadable doc is not proof of failure */}
        },400);
      });
      const btn=document.getElementById(job.full);
      btn?.addEventListener('click',()=>{
        try{
          if(frame.requestFullscreen){const fp=frame.requestFullscreen();if(fp&&fp.catch)fp.catch(()=>{try{window.open(URL.createObjectURL(new Blob([frame.getAttribute('srcdoc')||''],{type:'text/html'})),'_blank')}catch(_){}})}
          else if(frame.hasAttribute('srcdoc'))window.open(URL.createObjectURL(new Blob([frame.getAttribute('srcdoc')],{type:'text/html'})),'_blank');
          else window.open(frame.src,'_blank');
        }catch(e){try{
          /* 6 Dec 2026 (AD INLINE): a srcdoc iframe's frame.src is
             "about:srcdoc" — opening it is a blank tab. Fall back to a
             blob URL built from the inlined srcdoc document instead. */
          if(frame.hasAttribute('srcdoc'))window.open(URL.createObjectURL(new Blob([frame.getAttribute('srcdoc')],{type:'text/html'})),'_blank');
          else window.open(frame.src,'_blank');
        }catch(_){}}
      });
    }
  }
  /* 26 Dec 2026 (owner: pin the mindmap graph separately in the AD left
     menu so I can directly see the graph there; then: "texts are not
     clickabale and copiable in svg"): the graph loads in an iframe, not
     an <img> — an img renders the SVG as a picture with no selectable
     text, while the iframe document keeps its 889 real <text> nodes
     selectable/copyable and lets a click on a label copy it. frame-src
     'self' already allows the same-site companion file, so no CSP
     change and no fetch (OSCP-RULES rule 1) is needed; inlining the
     5.6MB SVG would breach the 3MB artifact hard limit. Zoom scales
     the frame width (aspect-ratio keeps the graph proportions). */
  function wireAdMindmap(){
    const frame=document.getElementById('adMindmapFrame');if(!frame)return;
    const label=document.getElementById('adMindmapZoomLabel');
    const missing=document.getElementById('adMindmapMissing');
    const status=document.getElementById('adMindmapCopyStatus');
    let zoom=100;
    const apply=()=>{frame.style.width=zoom+'%';if(label)label.textContent=zoom+'%'};
    document.getElementById('adMindmapZoomIn')?.addEventListener('click',()=>{zoom=Math.min(600,Math.round(zoom*1.4));apply()});
    document.getElementById('adMindmapZoomOut')?.addEventListener('click',()=>{zoom=Math.max(25,Math.round(zoom/1.4));apply()});
    document.getElementById('adMindmapZoomReset')?.addEventListener('click',()=>{zoom=100;apply()});
    document.getElementById('adMindmapFullscreen')?.addEventListener('click',()=>{
      const box=document.getElementById('adMindmapScroll');
      try{const fp=box?.requestFullscreen?.();if(fp&&fp.catch)fp.catch(()=>window.open(frame.src,'_blank'))}catch(_){window.open(frame.src,'_blank')}
    });
    /* Genuine failure only (offline copy without assets/): hide the
       black scroll box too — banner only, no black void. On http a 404
       still fires load, so a readable document with no <svg> is the
       missing-file proof; an unreadable document (file://) is not. */
    const showMissing=()=>{if(missing)missing.hidden=false;const box=document.getElementById('adMindmapScroll');if(box)box.style.display='none'};
    frame.addEventListener('error',showMissing);
    const onFrameLoad=()=>{
      try{
        const doc=frame.contentDocument;
        if(doc&&!doc.querySelector('svg')){showMissing();return}
        if(missing)missing.hidden=true;
        const box=document.getElementById('adMindmapScroll');if(box)box.style.display='';
        /* Click a label to copy it. Same-origin only; on file:// the
           document is unreadable and drag-select + Ctrl+C still work. */
        doc?.addEventListener('click',e=>{
          const t=e.target?.closest?.('text');if(!t)return;
          const sel=doc.getSelection?.();
          if(sel&&String(sel).trim()&&String(sel).trim()!==t.textContent.trim())return;
          const text=t.textContent.replace(/\u200e/g,'').replace(/\s+/g,' ').trim();
          if(!text)return;
          const done=ok=>{if(status)status.textContent=ok?('Copied: '+text):('Copy failed — select the label and press Ctrl+C: '+text)};
          try{
            const p=navigator.clipboard?.writeText(text);
            if(p&&p.then)p.then(()=>done(true),()=>done(false));else done(false);
          }catch(_){done(false)}
        });
        /* Make the affordance visible inside the graph document. */
        frame.dataset.copyReady='1';
        const st=doc?.createElement('style');
        if(st){st.textContent='text{cursor:pointer}text:hover{text-decoration:underline}';doc.documentElement.appendChild(st)}
      }catch(e){/* file://: unreadable doc is not proof of failure */}
    };
    frame.addEventListener('load',onFrameLoad);
    /* The frame may finish loading before this wiring runs (cached
       companion file) — then no load event fires again and click-to-copy
       would never attach. Run the same handler now if the SVG document
       is already there. */
    try{if(frame.contentDocument?.querySelector('svg'))onFrameLoad()}catch(e){}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{wireAdIframes();wireAdMindmap()},{once:true});
  else{wireAdIframes();wireAdMindmap()}

  /* #90: confirm before opening an external link during the attack window.
     Online resources are pre-exam only; the confirm names that. */
  function attackWindowActive(){
    try{
      const raw=localStorage.getItem('oscp_v16_examClock');
      if(!raw)return false;
      const start=new Date(JSON.parse(raw).start);
      if(Number.isNaN(+start))return false;
      const now=Date.now();
      return now>=+start&&now<+start+(23*60+45)*60000;
    }catch(e){return false}
  }
  document.addEventListener('click',e=>{
    const a=e.target?.closest?.('a[href^="http://"],a[href^="https://"]');
    if(!a)return;
    if(attackWindowActive()&&!confirm('External link — PRE-EXAM ONLY. You are inside the attack window; do not open live web resources during the exam/reporting window.\n\nOpen anyway?')){e.preventDefault();e.stopImmediatePropagation()}
  },true);

  /* #196: rule lock — the Metasploit box cannot be ticked until the
     restricted target (name/IP) is recorded; the recorded target is shown
     on Scope Guard. */
  function refreshMsfRecorded(){
    const line=document.getElementById('msfTargetRecorded');
    if(!line)return;
    let v='';try{v=localStorage.getItem('oscp_v16_ruleLockMsfTarget')||''}catch(e){}
    line.textContent=v?('Recorded restricted Metasploit target: '+v+' — Metasploit restricted use is limited to this target only; no Metasploit pivoting.'):'No restricted Metasploit target recorded — the rule-lock Metasploit box stays locked until one is entered on Start.';
  }
  document.getElementById('ruleLockMsfTarget')?.addEventListener('input',e=>{
    try{localStorage.setItem('oscp_v16_ruleLockMsfTarget',e.target.value.trim())}catch(_){}
    e.target.defaultValue=e.target.value;
    refreshMsfRecorded();
  });
  document.querySelector('.ruleLockCheck[data-rule="metasploit"]')?.addEventListener('click',e=>{
    const input=document.getElementById('ruleLockMsfTarget');
    if(e.target.checked&&input&&!input.value.trim()){
      e.preventDefault();
      alert('Enter the restricted Metasploit target (name/IP) first — that box cannot be ticked without a recorded target.');
      input.focus();
    }
  });
  try{
    const saved=localStorage.getItem('oscp_v16_ruleLockMsfTarget')||'';
    const input=document.getElementById('ruleLockMsfTarget');
    if(input&&saved){input.value=saved;input.defaultValue=saved}
  }catch(e){}
  refreshMsfRecorded();

  /* #185/#802 narrow-screen menu + 19 Dec 2026 hamburger minimise
     (user: "give hamburger option to minimise side menus"): the top-bar
     Menu button shows at every width. At <=900px it toggles the overlay
     sidebar (close: Menu again, Esc, click outside, any navigation);
     above 900px it minimises the sidebar away so content expands, and
     the preference persists across reloads (pre-paint dataset in the
     template head, so no flash). aria-expanded always means "sidebar
     visible" in the current mode. */
  const navNarrow=()=>window.matchMedia('(max-width:900px)').matches;
  const navMinimised=()=>document.documentElement.dataset.navMinimised==='1';
  function syncNavMenuBtn(){
    const b=document.getElementById('navMenuBtn');if(!b)return;
    let expanded,label;
    if(navNarrow()){expanded=document.body.classList.contains('navOpen');label=expanded?'Menu — hide navigation':'Menu — show navigation';}
    else{expanded=!navMinimised();label=expanded?'Menu — minimise sidebar':'Menu — show sidebar';}
    b.setAttribute('aria-expanded',String(expanded));
    b.setAttribute('aria-label',label);b.title=label;
  }
  function setNavMenu(open){
    document.body.classList.toggle('navOpen',!!open);
    syncNavMenuBtn();
    if(open){document.querySelector('.side .navbtn:not(.advancedNav)')?.focus();}
    else if(document.activeElement?.closest?.('.side'))document.getElementById('navMenuBtn')?.focus();
  }
  function setNavMinimised(min){
    if(min)document.documentElement.dataset.navMinimised='1';
    else delete document.documentElement.dataset.navMinimised;
    try{localStorage.setItem('oscp:nav-minimised:v1',min?'1':'0')}catch(_){
    }
    syncNavMenuBtn();
  }
  document.getElementById('navMenuBtn')?.addEventListener('click',()=>{
    if(navNarrow())setNavMenu(!document.body.classList.contains('navOpen'));
    else setNavMinimised(!navMinimised());
  });
  window.addEventListener('resize',()=>{
    if(!navNarrow()&&document.body.classList.contains('navOpen'))document.body.classList.remove('navOpen');
    syncNavMenuBtn();
  });
  syncNavMenuBtn();
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&document.body.classList.contains('navOpen')&&!document.querySelector('.v26Backdrop.open,#examHelpBackdrop.open,#examBankModal.open,#quickNoteBackdrop.open,#examIndexBackdrop.open,#examResetModal.open')){e.preventDefault();setNavMenu(false)}
  });
  document.addEventListener('click',e=>{
    if(document.body.classList.contains('navOpen')&&!e.target.closest('.side,#navMenuBtn'))setNavMenu(false);
  });

  /* ===== Template-drift patches (points 443/444/448/449/452/453/454/456).
     template.html is not owned by this layer, so label/title drift is fixed
     here at boot by DOM patching — the template keeps its source of truth,
     the running app shows the corrected labels. Every patch is idempotent
     (guarded by a data attribute) and no-ops if the template is fixed. */
  function patchTemplateDrift(){
    if(document.querySelector('[data-oscp-drift-patched]'))return;
    let driftPatched=0;
    const mark=el=>{if(el){el.dataset.oscpDriftPatched='1';driftPatched++}};
    /* #443: Start hub step 5 "Move" linked only to the whole Full Reference.
       Deep-link to the pivot/transfer section instead. */
    /* #444: Start hub step 2 "Access" linked only to Method Trees. Link the
       step to the web-access reference anchors; keep Method Trees as a
       secondary button. */
    document.querySelectorAll('#simpleExamView .simpleStep').forEach(step=>{
      const text=step.textContent||'';
      const btn=step.querySelector('button');
      if(!btn)return;
      if(/Pivot, transfer, execution/.test(text)&&!step.querySelector('[data-oscp-move-patched]')&&!/Pivot & transfer/.test(btn.textContent)){
        btn.textContent='Pivot & transfer →';
        btn.onclick=()=>{try{switchView('referenceView');openRef('ref-14-2-modern-pivot-tool-selection')}catch(e){}};
        mark(step);step.dataset.oscpMovePatched='1';
      }
      if(/Web, credentials, shells/.test(text)&&!step.querySelector('[data-oscp-access-patched]')&&!/Web access/.test(btn.textContent)){
        btn.textContent='Web access →';
        btn.onclick=()=>{try{switchView('referenceView');openRef('ref-6-1-web-pentest-methodology-full-checklist')}catch(e){}};
        mark(step);step.dataset.oscpAccessPatched='1';
      }
    });
    /* #448: "Service Router" everywhere — the view h1 says "Service-First Router". */
    const srH1=document.querySelector('#serviceRouterView h1');
    if(srH1&&/Service-First Router/.test(srH1.textContent)){srH1.childNodes[0].textContent='Service Router ';mark(srH1);}
    /* #453: "Target" vs "Targets" one letter apart, same emoji. Rename to
       the jobs they do. */
    const wsBtn=document.querySelector('.navbtn[data-view="workspaceView"]');
    if(wsBtn&&/^\s*🎯 Target\s*$/.test(wsBtn.textContent)){wsBtn.textContent='🎯 Workspace (per-target)';mark(wsBtn);}
    /* #452: workspace + reference are not Finish activities. Regroup: a
       "Workspace & Reference" section, then "Phase 6 · Finish" holds only
       the report view. Order of moves matters (see final order below). */
    const nav=document.getElementById('nav');
    if(nav&&!nav.querySelector('[data-oscp-regrouped]')){
      const ws=nav.querySelector('[data-view="workspaceView"]');
      const ref=nav.querySelector('[data-view="referenceView"]');
      const rep=nav.querySelector('[data-view="reportsView"]');
      const finish=[...nav.querySelectorAll('.navSectionLabel')].find(l=>/Phase 6/.test(l.textContent||''));
      if(ws&&ref&&rep&&finish){
        const group=document.createElement('div');group.className='navSectionLabel';group.dataset.oscpRegrouped='1';group.textContent='Workspace & Reference';
        nav.insertBefore(group,ws);
        nav.insertBefore(ref,rep);
        nav.insertBefore(finish,rep);
      }
    }
    /* #454: three evidence views, no statement of which holds what. One
       line in each hero subtitle. */
    const evidenceJobs=[
      ['reportsView','Validate + export the report.'],
      ['Copy the per-host packet template.'],
      ['vaultView','Register files + hashes.']
    ];
    for(const [viewId,job] of evidenceJobs){
      const sec=document.getElementById(viewId);if(!sec||sec.querySelector('[data-oscp-evidence-job]'))continue;
      const muted=sec.querySelector('.hero .muted');
      if(muted){const line=document.createElement('div');line.dataset.oscpEvidenceJob='1';line.textContent='Job: '+job;muted.append(line);}
    }
    document.body.dataset.oscpDriftPatched='1';
    /* R2-425: drift alarm — the template should already carry these fixes,
       so any patch firing means the template regressed. Say so loudly. */
    if(driftPatched){window.__OSCP_DRIFT_PATCHED__=driftPatched;try{console.warn('[OSCP] template drift patched at runtime ('+driftPatched+' fix(es)) - move these into template.html')}catch(e){}}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',patchTemplateDrift,{once:true});
  else patchTemplateDrift();

  // Small testable surface for the built-in self-test and manual debugging.
  /* R2-541: the first aria-label pass above is the only one; the second
     pass (different stripping rule) is deleted so labels cannot differ. */
  window.OSCP_NAV={activeView,isView,hashParts,setNavMinimised,navMinimised,shortcuts:{...SHORTCUTS},goKeys:{...GO_KEYS},goActions:Object.keys(GO_ACTIONS),setAdvancedMode,expandReferencePath,navGroups:{open:()=>[...navOpenGroups],set:(key,open)=>{const l=navGroupLabels.find(x=>navGroupKey(x)===key);if(l)setNavGroup(l,open)}},back:()=>history.back(),forward:()=>history.forward(),focusTrap:window.OSCP_FOCUS_TRAP,searchEnhanced:()=>!!window.renderSearch?.__oscpEnhanced};
  try{
    if(typeof V16_SELF_TESTS!=='undefined'){
      V16_SELF_TESTS.push(
        ['Browser history navigation layer',()=>[!!window.OSCP_NAV&&typeof history.pushState==='function','history+OSCP_NAV']],
        ['Navigation deep-link parser',()=>[OSCP_NAV.isView('privescUnifiedView')&&OSCP_NAV.isView('adHubView')&&OSCP_NAV.isView('referenceView'),'views resolvable']],
        ['Reference jumps expand collapsed ancestors',()=>{const outer=document.createElement('details'),inner=document.createElement('details'),leaf=document.createElement('div');inner.appendChild(leaf);outer.appendChild(inner);document.body.appendChild(outer);OSCP_NAV.expandReferencePath(leaf);const ok=outer.open&&inner.open;outer.remove();return[ok,'nested details opened']}],
        ['Shortcut conflicts removed',()=>[!('h' in OSCP_NAV.shortcuts)&&!('i' in OSCP_NAV.shortcuts)&&!('j' in OSCP_NAV.shortcuts)&&!('d' in OSCP_NAV.shortcuts)&&!('f' in OSCP_NAV.shortcuts)&&!('r' in OSCP_NAV.shortcuts)&&OSCP_NAV.goKeys.a==='adHubView'&&OSCP_NAV.goKeys.l==='privescUnifiedView'&&OSCP_NAV.shortcuts.k==='clockView'&&OSCP_NAV.shortcuts.a===OSCP_NAV.goKeys.a&&OSCP_NAV.shortcuts.c===OSCP_NAV.goKeys.c&&OSCP_NAV.shortcuts.e===OSCP_NAV.goKeys.e&&OSCP_NAV.shortcuts.s===OSCP_NAV.goKeys.s&&OSCP_NAV.shortcuts.t===OSCP_NAV.goKeys.t&&OSCP_NAV.shortcuts.w===OSCP_NAV.goKeys.w,'H/I/J/D/F/R reserved; Alt and G-to agree on A/C/E/S/T/W']],
        ['Simple exam mode available',()=>[OSCP_NAV.isView('simpleExamView')&&OSCP_NAV.isView('methodologyView')&&typeof OSCP_NAV.setAdvancedMode==='function','simple+method+toggle']],
        ['Sidebar groups collapse with counts, active group open',()=>{const labels=[...document.querySelectorAll('#nav > button.navSectionLabel')];const countsOk=labels.length===9&&labels.every(l=>{const n=Number(l.querySelector('.navGroupCount')?.textContent);let c=0,el=l.nextElementSibling;while(el&&!el.classList.contains('navSectionLabel')&&el.id!=='advancedToggle'){if(el.classList.contains('navbtn'))c++;else if(el.classList.contains('navsep')&&c)break;el=el.nextElementSibling}return n===c&&['true','false'].includes(l.getAttribute('aria-expanded'))});const active=document.querySelector('#nav .navbtn.active');const activeOpen=!active||!active.classList.contains('navGroupClosed');return[countsOk&&activeOpen,labels.length+' group buttons, counts match, active entry visible']}],
        ['Simple mode keeps exam-critical views visible',()=>{const was=document.body.classList.contains('advancedMode');OSCP_NAV.setAdvancedMode(false);const ids=['credentialsView','submissionView','clockView','sessionView','revertView','workspaceView'];const ok=ids.every(id=>{const b=document.querySelector('.navbtn[data-view="'+id+'"]');return b&&!b.classList.contains('advancedNav')});OSCP_NAV.setAdvancedMode(was);return[ok,'SIMPLE_VIEWS buttons visible in simple mode']}]
      );
    }
  }catch(e){}

  /* 19 Dec 2026 audit: nav tooltip only when label actually truncated;
     Tab trap inside overlay sidebar while it is open. */
  try{
    document.querySelectorAll('.navbtn .navLabel').forEach(l=>{
      const b=l.closest('.navbtn');if(!b)return;
      const sync=()=>{if(l.scrollWidth>l.clientWidth+1)b.title=l.textContent.trim();else if(b.title===l.textContent.trim())b.removeAttribute('title')};
      b.dataset.navTitleTruncated='1';sync();window.addEventListener('resize',sync);
    });
    document.addEventListener('keydown',e=>{
      if(e.key!=='Tab'||!document.body.classList.contains('navOpen'))return;
      const items=[...document.querySelectorAll('.side .navbtn:not(.advancedNav),.side button:not(.advancedNav)')].filter(el=>el.offsetParent!==null);
      if(!items.length)return;
      const first=items[0],last=items[items.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    });
  }catch(e){}

  /* 19 Dec 2026 audit #996: roving tabindex + arrow keys on exam index tabs. */
  try{
    const tabs=[...document.querySelectorAll('.examIndexTabs [role="tab"],.examIndexTabs button')];
    if(tabs.length){
      const sync=()=>tabs.forEach(b=>b.tabIndex=(b.classList.contains('active')||b.getAttribute('aria-selected')==='true')?0:-1);
      sync();tabs.forEach(b=>b.addEventListener('click',()=>setTimeout(sync,0)));
      document.querySelector('.examIndexTabs')?.addEventListener('keydown',e=>{
        if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
        const i=tabs.indexOf(document.activeElement);if(i<0)return;
        e.preventDefault();
        const next=tabs[(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
        next.focus();next.click();setTimeout(sync,0);
      });
      document.querySelector('.examIndexTabs').dataset.examIndexRoving='1';
    }
  }catch(e){}
})();