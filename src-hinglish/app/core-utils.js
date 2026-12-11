/* V30 shared pure utilities. Keep this file DOM-free so CI can execute it in Node. */
(function(root){
  'use strict';
  function escapeHtml(value){
    return String(value ?? '').replace(/[&<>"']/g,c=>({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }
  function clampExamPoints(value){
    const n=Number(value);
    return Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):0;
  }
  /* Scaled scoring (1 Dec 2026): the exam is scored out of 500 (400 to
     pass) and there is no 70/100 pass mark, so by default this returns
     raw points only and NO pass verdict (target/need/passed are null).
     A caller may still pass an explicit target to get a need/passed
     verdict against that target. */
  function examScore(adPoints,standalonePoints,passTarget=null){
    const ad=clampExamPoints(adPoints);
    const standalone=(Array.isArray(standalonePoints)?standalonePoints:[]).map(clampExamPoints);
    const total=clampExamPoints(ad+standalone.reduce((a,b)=>a+b,0));
    const target=passTarget==null?null:clampExamPoints(passTarget);
    return {ad,standalone,total,target,need:target==null?null:Math.max(0,target-total),passed:target==null?null:total>=target};
  }
  function evidenceClaims(target){
    const e=target?.evidence||{},st=target?.status||{};
    const local=!!(st.foothold||st.local||e.footholdRecorded||e.localRead||e.localSubmitted||e.localScreenshot);
    const proof=!!(st.privesc||st.proof||e.privescRecorded||e.proofRead||e.proofSubmitted||e.proofScreenshot||e.reproducible);
    return {local,proof};
  }
  function requiredEvidence(target){
    const c=evidenceClaims(target);
    const req=[['enumRecorded','Enumeration record ho gaya'],['commandsRecorded','Exact commands record ho gaye']];
    if(c.local) req.push(
      ['footholdRecorded','Foothold/vector record ho gaya'],
      ['localRead','local.txt original jagah se padha'],
      ['localSubmitted','local flag submit ho gaya'],
      ['localScreenshot','Local screenshot me proof + IP hai']
    );
    if(c.proof) req.push(
      ['privescRecorded','PrivEsc ki wajah record ho gayi'],
      ['proofRead','proof.txt read at original location'],
      ['proofSubmitted','proof flag submit ho gaya'],
      ['proofScreenshot','Proof screenshot has proof + IP'],
      ['reproducible','Steps bina yaad ke dobara ho sakte hain']
    );
    return req;
  }
  function evidenceMissing(target){
    const t=target||{},missing=[];
    if(!t.ip) missing.push('Target ka IP');
    const c=evidenceClaims(t);
    if(!c.local&&!c.proof) missing.push('Points wala koi objective mila hua mark nahi hai');
    requiredEvidence(t).forEach(([key,label])=>{if(!t.evidence?.[key])missing.push(label)});
    if(!t.report?.title) missing.push('Report title/finding likho');
    if(!t.report?.commands) missing.push('Exact commands / dobara karne ke notes likho');
    return missing;
  }
  /* R2 #912 (3 Dec 2026): pasted Exam Control Panel objective list.
     The evidence gate only checks objectives the app itself claimed
     (status/evidence flags) — circular. The user pastes the Control
     Panel's objective list (one objective per line) and this checks the
     claimed objectives against THAT list instead. Lines mentioning
     local.txt map to the local claim, proof.txt to the proof claim;
     anything else is kind 'other': listed verbatim, never auto-matched,
     so an AD/DC objective is never silently counted as claimed or
     unclaimed by keyword guesswork. */
  function parseControlPanelObjectives(text){
    return String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(raw => {
      const low = raw.toLowerCase();
      const kind = /local\.txt/.test(low) ? 'local' : /proof\.txt/.test(low) ? 'proof' : 'other';
      return {raw, kind};
    });
  }
  function controlPanelCheck(target, text){
    const lines = parseControlPanelObjectives(text);
    const claims = evidenceClaims(target || {});
    const has = kind => lines.some(l => l.kind === kind);
    const unclaimed = lines.filter(l => (l.kind === 'local' && !claims.local) || (l.kind === 'proof' && !claims.proof));
    const claimedNotListed = [];
    if (claims.local && !has('local')) claimedNotListed.push('local.txt');
    if (claims.proof && !has('proof')) claimedNotListed.push('proof.txt');
    const other = lines.filter(l => l.kind === 'other');
    return {hasList: lines.length > 0, lines, unclaimed, claimedNotListed, other};
  }
  root.OSCP_UTILS=Object.freeze({
    escapeHtml,clampExamPoints,examScore,evidenceClaims,requiredEvidence,evidenceMissing,parseControlPanelObjectives,controlPanelCheck
  });
})(typeof window!=='undefined'?window:globalThis);