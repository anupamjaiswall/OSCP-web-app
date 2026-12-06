/* Tap feedback (sound + vibration) — 4 Dec 2026, made clearly audible 4 Dec 2026.
   One short, fire-and-forget tap cue per button tap: a 10 ms vibration
   (navigator.vibrate, mobile) plus a ~120 ms sine tap tone at gain 0.15
   from a lazily created WebAudio oscillator (no audio files, no fetch, no
   network, no external assets — fully offline, exam-safe). The first
   version was 60 ms at gain 0.06 and was too quiet/short to notice on
   desktop speakers (and vibrate does nothing on a desktop at all), so the
   cue is now twice as long and 2.5x louder — still one short tap, not a
   jingle. OFF by default (no stored value reads as '0') so it can never distract
   during the exam; the Settings toggle (oscp_v16_tapFeedback, '1'/'0',
   same STORE+ pattern as persistSecrets in core-app.js) is the only way
   to turn it on, and a "Test tap" button in Settings previews the cue
   even while off (preview() bypasses the enabled check; the test button
   itself carries data-haptics-skip so one tap never plays the cue twice).
   No feedback on page load — this module only registers one delegated
   click listener and never calls feedback() itself.
   Every call is guarded: a missing vibrate/AudioContext, a suspended
   context, or any thrown error is silently skipped, and feedback never
   blocks or delays the click that triggered it (no await anywhere).
   Wiring: a single capture-phase document click listener (one listener,
   no per-button binding); only button-like controls fire — <button>,
   [data-switchview], [data-view]. Text inputs, checkboxes, selects and
   links never fire, and neither does a keystroke. Exposes
   window.OSCP_HAPTICS {feedback, preview, enabled, setEnabled} for tests
   and the Settings reset path. */
(function(){
  'use strict';
  if(window.__OSCP_HAPTICS_READY__)return;
  window.__OSCP_HAPTICS_READY__=true;
  var KEY='oscp_v16_tapFeedback';
  var VIBRATE_MS=10;
  var TONE_HZ=1500;
  var TONE_GAIN=0.15;
  var TONE_MS=0.12;
  var audioCtx=null;
  function storeGet(){
    try{if(typeof safeStoreGet==='function'){var v=safeStoreGet(KEY,'0');if(v!==undefined&&v!==null)return String(v);}}catch(_){}
    try{if(typeof localStorage!=='undefined'&&localStorage){var v2=localStorage.getItem(KEY);if(v2!==undefined&&v2!==null)return String(v2);}}catch(_){}
    return '0';
  }
  function storeSet(v){
    try{if(typeof safeStoreSet==='function'){safeStoreSet(KEY,v);return;}}catch(_){}
    try{if(typeof localStorage!=='undefined'&&localStorage)localStorage.setItem(KEY,v);}catch(_){}
  }
  function enabled(){
    try{return storeGet()==='1';}catch(_){return false;}
  }
  function setEnabled(want){
    var on=!!want;
    storeSet(on?'1':'0');
    try{var box=(typeof document!=='undefined'&&document&&typeof document.getElementById==='function')?document.getElementById('tapFeedback'):null;if(box)box.checked=on;}catch(_){}
    return on;
  }
  function buzz(){
    try{
      if(typeof navigator!=='undefined'&&navigator&&typeof navigator.vibrate==='function')navigator.vibrate(VIBRATE_MS);
    }catch(_){}
  }
  function tone(){
    try{
      var w=(typeof window!=='undefined')?window:null;
      var AC=w?(w.AudioContext||w.webkitAudioContext):null;
      if(typeof AC!=='function')return;
      if(!audioCtx)audioCtx=new AC();
      if(!audioCtx||typeof audioCtx.createOscillator!=='function'||typeof audioCtx.createGain!=='function')return;
      if(audioCtx.state==='suspended'&&typeof audioCtx.resume==='function'){
        try{var r=audioCtx.resume();if(r&&typeof r.catch==='function')r.catch(function(){});}catch(_){}
      }
      var osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),t=audioCtx.currentTime||0;
      osc.type='sine';
      osc.frequency.value=TONE_HZ;
      gain.gain.setValueAtTime(TONE_GAIN,t);
      gain.gain.exponentialRampToValueAtTime(0.0001,t+TONE_MS);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t+TONE_MS+0.01);
    }catch(_){}
  }
  function feedback(){
    try{if(!enabled())return;}catch(_){return;}
    buzz();
    tone();
  }
  // Preview the cue even while the feature is off (Settings "Test tap"
  // button). Bypasses the enabled check on purpose so the user can hear
  // what turning it on will do; it still never fires on page load.
  function preview(){
    try{buzz();tone();}catch(_){}
  }
  function isButtonLike(el){
    try{
      if(!el||typeof el.closest!=='function')return false;
      // The Settings "Test tap" button plays preview() itself; never
      // let the delegated listener double-fire on it.
      if(el.closest('[data-haptics-skip]'))return false;
      var hit=el.closest('button, [data-switchview], [data-view]');
      if(!hit)return false;
      if(hit.disabled)return false;
      return true;
    }catch(_){return false;}
  }
  function onDocClick(e){
    try{
      if(!enabled())return;
      if(!e||!e.target)return;
      if(isButtonLike(e.target))feedback();
    }catch(_){}
  }
  try{
    if(typeof document!=='undefined'&&document&&typeof document.addEventListener==='function')
      document.addEventListener('click',onDocClick,true);
  }catch(_){}
  window.OSCP_HAPTICS=Object.freeze({feedback:feedback,preview:preview,enabled:enabled,setEnabled:setEnabled});
})();
