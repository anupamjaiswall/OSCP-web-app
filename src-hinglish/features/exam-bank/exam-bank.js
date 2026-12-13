/* V34.38: interactive proof-closure guard based on current OffSec proof requirements.
   Roast fixes #36-#38, #80-#84: checklist persists per target+proof (#36),
   copy commands pre-fill the real proof path (#37), optional paste-the-
   submitted-value diff (#38), screenshot/IP/proof-path fields + flag-type
   selector with point unit (#80/#81), Bank -> Evidence Vault flags (#82),
   screenshot naming + uniqueness (#83), auto-backup reminder (#84).
   COMMANDS keeps the frozen placeholder text (tests assert it); the DISPLAYED
   and copied command is computed from the known proof path at runtime. */
(function(root){
 'use strict';
 const ITEMS=Object.freeze([
  'Interactive target shell abhi bhi khula hai.',
  'Proof cat/type se uski original location se padha gaya.',
  'Screenshot mein target IP aur poora proof contents hai.',
  'Exact proof value Exam Control Panel mein submit kiya gaya.',
  'Proof path, commands, screenshot filename aur shell path record kiye gaye.'
 ]);
 const COMMANDS=Object.freeze({
  linux:"ip addr; cat /absolute/path/to/local-or-proof.txt",
  windows:"ipconfig & type C:\\absolute\\path\\to\\local-or-proof.txt"
 });
 /* R2-401: flag points derive from window.OSCP_POINT_UNITS (inlined copy
    of src/data/point-units.json in build-meta.js); hardcoded values below
    are only the fallback if that table failed to load. */
 const _PU=(typeof window!=='undefined'&&window.OSCP_POINT_UNITS?.bankFlags)||{};
 const FLAG_TYPES=Object.freeze({
  local:{label:'local.txt (standalone)',points:_PU.local||10},
  proof:{label:'proof.txt (standalone)',points:_PU.proof||10},
  'ad-local':{label:'AD step — local.txt',points:_PU['ad-local']||10},
  'ad-proof':{label:'AD step — proof.txt',points:_PU['ad-proof']||10},
  'ad-dc':{label:'AD step — domain compromise (DC) ho gaya',points:_PU['ad-dc']||20}
 });
 const BANK_STORE='oscp_v16_bankChecklist';
 const PLACEHOLDER_PATH='/absolute/path/to/local-or-proof.txt';
 function closureStatus(values){
  const list=Array.from(values||[]);
  const checked=list.filter(Boolean).length;
  return Object.freeze({checked,total:ITEMS.length,complete:checked===ITEMS.length});
 }
 root.OSCP_PROOF_BANK_CORE=Object.freeze({ITEMS,COMMANDS,FLAG_TYPES,closureStatus});
 if(typeof document==='undefined')return;

 const m=document.getElementById('examBankModal');
 const b=document.getElementById('examBankBtn');
 const c=document.getElementById('examBankClose');
 if(!m||!b||!c)return;
 const dialog=m.querySelector('.examBankDialog');
 const actions=m.querySelector('.examBankActions');
 let checks=[];
 let statusNode=null;
 let ruleNoteEl=null; /* #809: rules-snapshot note, rendered from stored freshness */
 let fields=null; /* {flagType,points,proofPath,ip,screenshot,shellValue,submittedValue,diffResult} */
 let diffMemory={}; /* R2-486: diff values, session memory only (never stored), keyed by bankKey(target, proofPath) */
 let linuxPre=null,windowsPre=null;

 function el(tag,className,text){
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
 }
 function toastSafe(message){
  if(typeof toast==='function')toast(message);
 }
 function storeGet(key,fallback){try{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)}catch(e){return fallback}}
 function storeSet(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch(e){return false}}
 function activeTargetInfo(){
  try{
   if(typeof activeTarget==='function'){const t=activeTarget();if(t)return{id:String(t.id||''),ip:String(t.ip||''),host:String(t.host||''),label:String(t.ip||t.host||'target'),role:String(t.role||'')}}
  }catch(e){}
  try{
   if(typeof activeTargetId==='string'&&typeof targets!=='undefined'){
    const t=targets.find(x=>x.id===activeTargetId);
    if(t)return{id:String(t.id||''),ip:String(t.ip||''),host:String(t.host||''),label:String(t.ip||t.host||'target'),role:String(t.role||'')};
   }
  }catch(e){}
  return{id:'',ip:'',host:'',label:'target'};
 }
 /* #805: normalise the proof path in the key — slashes, doubled slashes
    and Windows drive/path case must not create a second blank record for
    the same proof. */
 /* R2-422: lowercase only Windows-style paths (drive letter / backslashes).
   Linux paths are case-sensitive: /Proof.txt and /proof.txt are different files. */
function bankKey(targetId,proofPath){const p=String(proofPath||'').trim();const win=/^[A-Za-z]:[\\/]|\\/.test(p);return String(targetId||'global')+'|'+(win?p.toLowerCase():p).replace(/\\/g,'/').replace(/\/{2,}/g,'/')}
 function loadBankMap(){const v=storeGet(BANK_STORE,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}
 /* #529: two flags banked without a proof path used to share one
    PLACEHOLDER_PATH key and overwrite each other. A placeholder-path
    record is keyed by target+flagType+screenshot instead. */
 function recordKey(rec){const p=String(rec.proofPath||'').trim();return(!p||p===PLACEHOLDER_PATH)?String(rec.targetId||'global')+'|flag:'+String(rec.flagType||'')+'|shot:'+String(rec.screenshot||'').trim().toLowerCase():bankKey(rec.targetId,p)}
 function saveBankRecord(rec){
  const map=loadBankMap();map[recordKey(rec)]={...rec,updatedAt:Date.now()};
  storeSet(BANK_STORE,map);
 }
 function loadBankRecord(targetId,proofPath){const map=loadBankMap();const direct=map[bankKey(targetId,proofPath)];if(direct)return direct;const p=String(proofPath||'').trim();if(!p||p===PLACEHOLDER_PATH)return Object.values(map).find(r=>String(r.targetId||'')===String(targetId||'')&&(!String(r.proofPath||'').trim()||String(r.proofPath||'').trim()===PLACEHOLDER_PATH))||null;return null}
 function proofPathFor(target){
  /* R2-595: pre-fill with the active target's actual proof path when known.
     Sources, in order: a stored bank record for this target, the report
     capture-path field, otherwise the marked placeholder. The stored
     record wins — the capture field may hold another target's path. */
  try{
    const map=loadBankMap();
    const hit=Object.values(map).find(r=>r.targetId===target.id&&r.proofPath&&r.proofPath!==PLACEHOLDER_PATH);
    if(hit)return hit.proofPath;
  }catch(e){}
  try{
    const cap=document.getElementById('capturePath');
    if(cap&&cap.value.trim())return cap.value.trim();
  }catch(e){}
  return PLACEHOLDER_PATH;
 }
 function commandFor(kind,path,ip){
  const known=path&&path!==PLACEHOLDER_PATH;
  if(kind==='linux')return known?(ip?('ip addr | grep -F \''+ip+'\'; cat '+path):('ip addr; cat '+path)):COMMANDS.linux;
  return known?(ip?('ipconfig | findstr '+ip+' & type '+path.replace(/\//g,'\\')):('ipconfig & type '+path.replace(/\//g,'\\'))):COMMANDS.windows;
 }
 function suggestedScreenshot(target,flagType){
  const base=String(target.host||target.ip||'target').replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')||'target';
  /* #804: UTC stamp with a Z suffix — a local-time stamp is ambiguous
     across timezones or after a clock change, and two proofs banked in
     different zones could collide. */
  const d=new Date(),p=n=>String(n).padStart(2,'0');
  /* R2-421: seconds in the stamp, plus a -2/-3 suffix when the name is already
     banked, so two flags of one kind banked in the same minute can no longer
     collide on the suggested filename. */
  const stamp=d.getUTCFullYear()+p(d.getUTCMonth()+1)+p(d.getUTCDate())+'-'+p(d.getUTCHours())+p(d.getUTCMinutes())+p(d.getUTCSeconds())+'Z';
  const kind=flagType==='local'||flagType==='ad-local'?'local':flagType==='proof'||flagType==='ad-proof'?'proof':'ad-dc';
  let name=base+'_'+kind+'_'+stamp+'.png',n=2;
  try{const used=Object.values(loadBankMap()).map(r=>String(r.screenshot||''));while(used.includes(name))name=base+'_'+kind+'_'+stamp+'-'+(n++)+'.png'}catch(e){}
  return name;
 }
 /* #802: vault lookup by screenshot filename only (case-insensitive).
    The old target+kind fallback could flip the wrong file when two
    machines shared a kind; it is gone. */
 function vaultEntryFor(name){
  const want=String(name||'').trim().toLowerCase();
  if(!want)return null;
  try{
    const vault=storeGet('oscp_v16_evidenceVault',[]);
    if(!Array.isArray(vault))return null;
    return vault.find(e=>String(e.name||'').trim().toLowerCase()===want)||null;
  }catch(e){return null}
 }
 function screenshotTaken(name){
  /* #803: case-insensitive — TARGET_local_… and target_local_… collide on
     Windows/Kali filesystems and in the report, so they are one name here. */
  const want=String(name||'').trim().toLowerCase();
  if(!want)return false;
  try{
    const vault=storeGet('oscp_v16_evidenceVault',[]);
    if(Array.isArray(vault)&&vault.some(e=>String(e.name||'').trim().toLowerCase()===want))return true;
    const map=loadBankMap();
    return Object.values(map).some(r=>String(r.screenshot||'').trim().toLowerCase()===want);
  }catch(e){return false}
 }
 /* #803: same target + same YYYYMMDD-HHMM stamp under a different name is
    the same screenshot taken twice, even if the case/kind differs. */
 function screenshotSameStamp(name,targetId){
  const m=String(name||'').match(/\d{8}-\d{4}/);
  if(!m)return false;
  const stamp=m[0],tid=String(targetId||'');
  try{
    const vault=storeGet('oscp_v16_evidenceVault',[]);
    if(Array.isArray(vault)&&vault.some(e=>String(e.name||'').includes(stamp)&&String(e.targetId||'')===tid))return true;
    const map=loadBankMap();
    return Object.values(map).some(r=>String(r.targetId||'')===tid&&String(r.screenshot||'').includes(stamp));
  }catch(e){return false}
 }
 async function copyCommand(kind){
  const path=fields?.proofPath?.value||PLACEHOLDER_PATH;
  const command=commandFor(kind,path,activeTargetInfo().ip);
  const ok=typeof copyText==='function'?await copyText(command):false;
  toastSafe(ok?(kind==='linux'?'Linux proof command copy ho gaya':'Windows proof command copy ho gaya'):'Copy blocked hai — command neeche visible hai');
  if(!ok){
    /* #727: a toast alone is not proof a copy worked — a missed toast looks
       like success. Write the failure into the persistent status node too. */
    const warn=document.getElementById('examBankPathWarn');
    if(warn)warn.textContent='Copy fail ho gaya — '+(kind==='linux'?'Linux':'Windows')+' proof command copy NAHI hua. Ye neeche visible hai; manually copy karo.';
  }
  return ok;
 }
 function resetChecklist(){
  checks.forEach(input=>{input.checked=false});
  updateStatus();
 }
 function updateStatus(){
  if(!statusNode)return;
  const state=closureStatus(checks.map(input=>input.checked));
  /* #800: a MISMATCH diff blocks the vault-flag flip and is stamped on the
     status line — a 5/5 checklist with a wrong submitted value must never
     look banked. */
  const mismatch=fields?.diffResult?.dataset?.match==='mismatch';
  /* #908: a placeholder/empty proof path can never close as banked. */
  const path=fields?.proofPath?.value?.trim()||'';
  const pathOk=!!path&&path!==PLACEHOLDER_PATH;
  /* #954: the screenshot must exist in the Evidence Vault to close. */
  const shot=fields?.screenshot?.value?.trim()||'';
  const blocked=!pathOk?'proof path placeholder hai — exact original path paste karo':!shot?'screenshot filename khaali hai':!screenshotTaken(shot)?'screenshot “'+shot+'” Evidence Vault mein nahi hai':mismatch?'submitted value shell output se match nahi karta':'';
  const complete=state.complete&&!blocked;
  statusNode.className='examBankClosureStatus '+(complete?'complete':'pending');
  statusNode.textContent=complete
   ? state.checked+'/'+state.total+' check hue · MANUALLY VERIFY KARO'
   : state.checked+'/'+state.total+' check hue · BAND NAHI HUA'+(state.checked===state.total&&blocked?' — '+blocked:'');
  const reg=document.getElementById('examBankShotRegister');if(reg)reg.hidden=!(shot&&!screenshotTaken(shot));
  persistBank();
  /* R2-475: live banked total across all flags (AD vs standalone split). */
  try{
   const recs=Object.values(loadBankMap()).filter(r=>r&&r.complete);
   const pts=recs.reduce((n,r)=>n+(+r.points||0),0);
   const ad=recs.filter(r=>String(r.flagType||'').startsWith('ad-')).reduce((n,r)=>n+(+r.points||0),0);
   statusNode.textContent+=' · Banked: '+pts+' points, kul '+recs.length+' flag'+(recs.length===1?'':'')+' (AD '+ad+' + standalone '+(pts-ad)+')';
  }catch(e){}
  /* R2-485: banked but the vault file is gone — say so, don't hide it. */
  try{
   const t=activeTargetInfo(),rec=loadBankRecord(t.id,fields?.proofPath?.value?.trim()||'');
   if(rec&&rec.complete&&rec.vaultMissing)statusNode.textContent+=' · banked hai — screenshot abhi vault mein nahi hai';
  }catch(e){}
  /* #953: vault flags flip only on a verified MATCH diff — never on an
     unrun diff, and never on a mismatch. */
  if(fields?.diffResult?.dataset?.match==='match')applyVaultFlags();
  else if(!mismatch){const note=document.getElementById('examBankVaultNote');if(note)note.textContent='Diff nahi chala — jab tak submitted value shell output ke against verify na ho, vault flags unchanged rahenge.'}
 }
 function persistBank(){
  if(!fields)return;
  const target=activeTargetInfo();
  saveBankRecord({
   targetId:target.id,targetLabel:target.label,
   flagType:fields.flagType.value,points:FLAG_TYPES[fields.flagType.value]?.points||0,
   proofPath:fields.proofPath.value.trim(),ip:fields.ip.value.trim(),
   screenshot:fields.screenshot.value.trim(),
   checks:checks.map(i=>!!i.checked),
   /* #809/#908/#954: a MISMATCH record is never complete, whatever the
      checkbox count says — and neither is a record with a placeholder
      proof path or a screenshot that is not in the Evidence Vault. */
   complete:fields.diffResult?.dataset?.match!=='mismatch'&&checks.every(i=>i.checked)&&(fields.proofPath.value.trim()!==''&&fields.proofPath.value.trim()!==PLACEHOLDER_PATH)&&screenshotTaken(fields.screenshot.value.trim()),
   /* #38: never persist the submitted/proof values themselves — only
      whether the last in-memory diff matched, and when. */
   submittedMatch:fields.diffResult?.dataset?.match||'',
   submittedCheckedAt:fields.diffResult?.dataset?.at||0,
   /* R2-485: complete can rest on the bank map alone; record separately whether the vault file itself exists. */
   vaultMissing:!vaultEntryFor(fields.screenshot.value.trim()),
   /* #804/#810: UTC screenshot naming; record the vault file's SHA-256 at
      bank time so an on-disk edit after banking is detectable on reopen. */
   screenshotTz:'UTC',
   vaultSha256:vaultEntryFor(fields.screenshot.value.trim())?.sha256||''
  });
  fields.proofPath.defaultValue=fields.proofPath.value;fields.ip.defaultValue=fields.ip.value;fields.screenshot.defaultValue=fields.screenshot.value;
 }
 function restoreBank(target,path){
  const rec=loadBankRecord(target.id,path);
  if(!rec)return false;
  if(fields){
    if(FLAG_TYPES[rec.flagType])fields.flagType.value=rec.flagType;
    fields.proofPath.value=rec.proofPath||path;fields.proofPath.defaultValue=fields.proofPath.value;
    fields.ip.value=rec.ip||target.ip||'';fields.ip.defaultValue=fields.ip.value;
    fields.screenshot.value=rec.screenshot||'';fields.screenshot.defaultValue=fields.screenshot.value;
  }
  if(Array.isArray(rec.checks))checks.forEach((input,i)=>{input.checked=!!rec.checks[i]});
  return true;
 }
 /* #82/#801/#802: flip each vault flag from its own checklist item, and
    match the vault entry by screenshot filename ONLY. Item 2 (original
    location) drives originalLocation; item 3 (IP + proof contents) drives
    ipVisible + proofVisible. The two stay coupled only because the 5-item
    checklist is test-locked (tests/proof-bank.mjs asserts ITEMS.length===5);
    splitting item 3 into IP-visible and proof-visible items needs that test
    updated first. A target+kind fallback used to flip the wrong file when
    two machines shared a kind — it is gone: no filename match, no flip. */
 function applyVaultFlags(){
  if(!fields)return;
  try{
    const vault=storeGet('oscp_v16_evidenceVault',[]);
    if(!Array.isArray(vault))return;
    const name=fields.screenshot.value.trim();
    const entry=vaultEntryFor(name);
    const note=document.getElementById('examBankVaultNote');
    if(!entry){
      if(note)note.textContent=name
       ? '“'+name+'” naam ki koi Evidence Vault file nahi hai — screenshot Evidence Vault mein add karo, checklist items 2 aur 3 tick hone par flags flip ho jayenge.'
       : 'Screenshot filename nahi dala — jab tak na dalo, vault flags flip nahi ho sakte.';
      return;
    }
    const newly=[];
    if(checks[1]?.checked&&!entry.originalLocation){entry.originalLocation=true;newly.push('original location (asli jagah)')}
    if(checks[2]?.checked&&!entry.ipVisible){entry.ipVisible=true;newly.push('IP visible hai')}
    if(checks[2]?.checked&&!entry.proofVisible){entry.proofVisible=true;newly.push('proof visible hai')}
    if(!newly.length){
      const have=[];
      if(entry.originalLocation)have.push('original location (asli jagah)');
      if(entry.ipVisible)have.push('IP visible hai');
      if(entry.proofVisible)have.push('proof visible hai');
      if(note)note.textContent=have.length
       ? 'Vault file “'+entry.name+'” mein pehle se hai: '+have.join(', ')+'. Jo flag abhi missing hai use flip karne ke liye checklist items 2 aur 3 tick karo.'
       : 'Vault file “'+entry.name+'” mil gayi — uske flags flip karne ke liye checklist item 2 (original location) aur item 3 (IP + proof visible) tick karo.';
      return;
    }
    storeSet('oscp_v16_evidenceVault',vault);
    if(note)note.textContent='“'+entry.name+'” ke liye Evidence Vault update ho gaya: '+newly.join(', ')+' true mark hue. Checklist item baad mein untick ho jaye tab bhi flags set rehte hain — screenshot badle to vault mein dobara check karo.';
    try{if(typeof renderVault==='function')renderVault()}catch(e){}
  }catch(e){}
 }
 function refreshFlagWarn(){
  const w=document.getElementById('examBankFlagWarn');if(!w)return;
  const target=activeTargetInfo();let banked=[];
  try{banked=[...new Set(Object.values(loadBankMap()).filter(r=>r.targetId===target.id&&r.submittedMatch!=='mismatch').map(r=>r.flagType))]}catch(_){}
  const cur=fields?.flagType?.value;
  w.textContent=banked.length?(''+target.label+' ke liye pehle se banked hai: '+banked.map(f=>FLAG_TYPES[f]?.label||f).join(', ')+(banked.includes(cur)?' — ye flag type pehle se banked hai; doosra bank karne ke liye alag screenshot aur proof path chahiye.':'')):'Abhi tak '+target.label+' ke liye koi flag banked nahi hai.';
  /* R2-484: ad-dc banked without the local/proof steps is an incomplete AD set. */
  try{
   const done=new Set(Object.values(loadBankMap()).filter(r=>r.targetId===target.id&&r.complete).map(r=>r.flagType));
   if(done.has('ad-dc')&&!(done.has('ad-local')&&done.has('ad-proof')))w.textContent+=' AD set incomplete hai: local/proof abhi banked nahi hue.';
  }catch(e){}
 }
 function refreshCommands(){
  if(!fields)return;
  const path=fields.proofPath.value.trim()||PLACEHOLDER_PATH;
  if(linuxPre)linuxPre.textContent=commandFor('linux',path,activeTargetInfo().ip);
  if(windowsPre)windowsPre.textContent=commandFor('windows',path,activeTargetInfo().ip);
  const warn=document.getElementById('examBankPathWarn');
  if(warn)warn.textContent=path===PLACEHOLDER_PATH?'⚠ YE PATH BADLO — copy karne se pehle exact original proof path paste karo.':'Proof path: '+path;
  const pts=document.getElementById('examBankPoints');
  if(pts){const f=FLAG_TYPES[fields.flagType.value];const target=activeTargetInfo();let total=0;try{total=Object.values(loadBankMap()).filter(r=>r.targetId===target.id&&r.submittedMatch!=='mismatch').reduce((n,r)=>n+(+r.points||0),0)}catch(_){}pts.textContent=f?('Point unit: '+f.points+' point'+(f.points===1?'':'')+' ('+f.label+') · '+target.label+' kul banked: '+total+' pt'+(total===1?'':'')):''}
  refreshFlagWarn();
  persistBank();
 }
 /* #809: the rules snapshot date comes from the Freshness Watchdog's
    stored record (oscp_v16_freshness.rulesVerified). R2-487/488: no
    hardcoded fallback date, no 14-day threshold — unknown date says so. */
 function refreshRuleNote(){
  if(!ruleNoteEl)return;
  const base='proof interactive shell mein cat/type se original location se padhna zaroori hai; screenshot mein target IP + proof contents hona chahiye; exam khatam hone se pehle Control Panel submission zaroori hai. Live OffSec guide aur tumhara Exam Control Panel hamesha is offline snapshot se upar hain.';
  let date='';
  try{
    const rec=storeGet('oscp_v16_freshness',null);
    if(rec&&rec.rulesVerified)date=String(rec.rulesVerified).slice(0,10);
  }catch(e){}
  ruleNoteEl.replaceChildren();
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)){
    ruleNoteEl.append(el('b','','Rules snapshot ki date record nahi hai — official guide dobara check karo: '),document.createTextNode(base));
    return;
  }
  ruleNoteEl.append(el('b','','Rules snapshot · '+date+': '),document.createTextNode(base+' Rules '+date+' ko verify hue the — is par bharosa karne se pehle official guide dobara check karo.'));
 }

 function installClosureGuard(){
  if(!dialog||document.getElementById('examBankClosure'))return;
  const box=el('section','examBankClosure');
  box.id='examBankClosure';
  box.setAttribute('aria-labelledby','examBankClosureTitle');

  const head=el('div','examBankClosureHead');
  const titleWrap=el('div');
  const title=el('h3','', 'Proof closure checklist (proof band karne ki list)');
  title.id='examBankClosureTitle';
  const subtitle=el('div','muted','Ise sirf temporary closure guard ki tarah use karo. App kabhi certify nahi karta aur points nahi deta.');
  titleWrap.append(title,subtitle);
  statusNode=el('span','examBankClosureStatus pending','0/'+ITEMS.length+' check hue · BAND NAHI HUA');
  statusNode.setAttribute('role','status');
  statusNode.setAttribute('aria-live','polite');
  head.append(titleWrap,statusNode);

  const list=el('div','examBankClosureGrid');
  checks=ITEMS.map((text,index)=>{
   const label=el('label','examBankClosureItem');
   const input=document.createElement('input');
   input.type='checkbox';
   input.dataset.proofBankCheck=String(index+1);
   input.addEventListener('change',updateStatus);
   const span=el('span','',text);
   label.append(input,span);
   list.append(label);
   return input;
  });

  /* #80/#81/#83: flag type + proof fields. */
  const fieldBox=el('div','examBankCaptureBox');
  fieldBox.append(el('div','examBankCaptureHead', ''));
  const fieldTitle=el('b','','Flag, proof path, screenshot bharo');
  fieldBox.append(fieldTitle);
  const grid=el('div','examBankFieldGrid');
  const mkField=(labelText,inputEl,hint)=>{
    const wrap=el('label','examBankField');
    wrap.append(el('span','',labelText),inputEl);
    if(hint)wrap.append(el('span','tiny',hint));
    grid.append(wrap);return inputEl;
  };
  const flagSel=document.createElement('select');
  for(const [gname,keys] of [['Standalone',['local','proof']],['AD set',['ad-local','ad-proof','ad-dc']]]){const g=document.createElement('optgroup');g.label=gname;for(const k of keys){const v=FLAG_TYPES[k];const o=document.createElement('option');o.value=k;o.textContent=v.label+' — '+v.points+' pt'+(v.points===1?'':'');g.append(o)}flagSel.append(g)}
  flagSel.id='examBankFlagType';
  const proofInput=document.createElement('input');proofInput.id='examBankProofPath';proofInput.autocomplete='off';proofInput.spellcheck=false;proofInput.placeholder=PLACEHOLDER_PATH;
  const ipInput=document.createElement('input');ipInput.id='examBankTargetIp';ipInput.autocomplete='off';ipInput.placeholder='10.10.10.10';
  const shotInput=document.createElement('input');shotInput.id='examBankScreenshot';shotInput.autocomplete='off';shotInput.spellcheck=false;shotInput.placeholder='TARGET_local_YYYYMMDD-HHMMZ.png (UTC)';
  mkField('Ye kaunsa flag hai?',flagSel,'Point unit banked proof ke saath record hota hai.');
  mkField('Exact proof path (original location)',proofInput,'Pata ho to pehle se bhara hota hai. Placeholder ka matlab hai: YE PATH BADLO.');
  mkField('Target IP (screenshot mein dikhne wala)',ipInput,'Screenshot mein visible IP se match karna chahiye.');
  mkField('Screenshot filename',shotInput,'Suggested TARGET_local_YYYYMMDD-HHMMZ.png / TARGET_proof_…Z.png (UTC) — unique hona chahiye.');
  const pointsLine=el('div','examBankPoints');pointsLine.id='examBankPoints';
  const pathWarn=el('div','examBankPathWarn');pathWarn.id='examBankPathWarn';pathWarn.setAttribute('role','status');
  const shotWarn=el('div','examBankPathWarn');shotWarn.id='examBankScreenshotWarn';shotWarn.setAttribute('role','status');
  /* #954: one-click route to register the screenshot in the Evidence Vault. */
  const shotReg=el('button','btn','Ye screenshot vault mein register karo →');shotReg.id='examBankShotRegister';shotReg.type='button';shotReg.hidden=true;
  shotReg.addEventListener('click',()=>{if(!close())return;try{switchView('vaultView');setTimeout(()=>document.getElementById('vaultFiles')?.focus(),60)}catch(e){}});
  const vaultNote=el('div','tiny');vaultNote.id='examBankVaultNote';
  /* #907: already-banked flag types for this target, with a duplicate warning. */
  const flagWarn=el('div','tiny');flagWarn.id='examBankFlagWarn';flagWarn.setAttribute('role','status');
  fieldBox.append(grid,pointsLine,pathWarn,shotWarn,shotReg,vaultNote,flagWarn);

  /* #38: optional submitted-value diff — in-memory only, values are never
     stored. Compare character-for-character, ignoring surrounding space. */
  const diffBox=el('div','examBankCaptureBox');
  diffBox.append(el('b','','Submitted-value check (optional hai, kuch store nahi hota)'));
  const diffHint=el('div','tiny','Value bilkul waise paste karo jaise shell mein cat/type ne dikhaya, aur wo value jo tumne Control Panel mein submit ki. Mismatch is modal ko band karne se pehle flag ho jata hai. Yahan paste ki gayi koi cheez store nahi hoti. Values sirf is session ke liye memory mein rehti hain, storage mein kabhi nahi.');
  diffHint.id='examBankDiffHint';
  diffBox.append(diffHint);
  const shellInput=document.createElement('input');shellInput.id='examBankShellValue';shellInput.autocomplete='off';shellInput.spellcheck=false;shellInput.placeholder='cat/type output wali value';
  const subInput=document.createElement('input');subInput.id='examBankSubmittedValue';subInput.autocomplete='off';subInput.spellcheck=false;subInput.placeholder='Control Panel mein submit ki gayi value';
  const diffGrid=el('div','examBankFieldGrid');
  const mkDiff=(labelText,inputEl)=>{const w=el('label','examBankField');w.append(el('span','',labelText),inputEl);diffGrid.append(w)};
  mkDiff('Proof value (shell output se)',shellInput);
  mkDiff('Proof value (submit ki gayi)',subInput);
  const diffBtn=el('button','btn','Values compare karo');diffBtn.type='button';diffBtn.id='examBankCompare';
  const diffResult=el('span','examBankDiffResult');diffResult.id='examBankDiffResult';diffResult.setAttribute('role','status');diffResult.setAttribute('aria-live','polite');
  diffBox.append(diffGrid,el('div','row', ''));
  diffBox.lastChild.append(diffBtn,diffResult);

  fields={flagType:flagSel,proofPath:proofInput,ip:ipInput,screenshot:shotInput,shellValue:shellInput,submittedValue:subInput,diffResult};
  /* #726: the two diff inputs are optional and unstored — point a screen
     reader at the hint that says so. */
  shellInput.setAttribute('aria-describedby','examBankDiffHint');
  subInput.setAttribute('aria-describedby','examBankDiffHint');
  flagSel.addEventListener('change',()=>{
    const target=activeTargetInfo();
    if(!shotInput.value||/^TARGET_/i.test(shotInput.value)){shotInput.value=suggestedScreenshot(target,flagSel.value);shotInput.defaultValue=shotInput.value}
    refreshFlagWarn();refreshCommands();
  });
  proofInput.addEventListener('change',refreshCommands);
  proofInput.addEventListener('input',refreshCommands);
  ipInput.addEventListener('change',persistBank);
  shotInput.addEventListener('change',()=>{
    const nm=shotInput.value.trim();
    shotWarn.textContent=screenshotTaken(nm)
     ? '⚠ Ek vault/bank entry pehle se ye screenshot name use kar rahi hai — unique name chuno.'
     : (screenshotSameStamp(nm,activeTargetInfo().id)
       ? '⚠ Is target ka doosra screenshot pehle se wahi timestamp use kar raha hai — alag name ya time chuno.'
       : '');
    persistBank();
  });
  diffBtn.addEventListener('click',()=>{
    const a=shellInput.value.trim(),c=subInput.value.trim();
    if(!a||!c){diffResult.textContent='Compare karne ke liye dono values paste karo.';diffResult.dataset.match='';return}
    const match=a===c;
    diffResult.textContent=match?'✓ MATCH — values bilkul ek jaise hain.':'✗ MISMATCH — banked samajh kar band mat karo. Control Panel value character-for-character dobara check karo.';
    diffResult.dataset.match=match?'match':'mismatch';
    diffResult.dataset.at=String(Date.now());
    try{diffMemory[bankKey(activeTargetInfo().id,fields.proofPath.value.trim())]={shell:a,submitted:c}}catch(e){}
    persistBank();
  });

  const commandBox=el('div','examBankCaptureBox');
  const commandHead=el('div','examBankCaptureHead');
  const commandTitle=el('div');
  commandTitle.append(el('b','', 'Fast proof capture (jaldi proof lo)'),el('div','tiny','Pata ho to active target ke proof path ke saath pehle se bhara hota hai. Screenshot ke liye IP + proof output visible rakho.'));
  const commandActions=el('div','examBankCaptureActions');
  const linuxBtn=el('button','btn','Linux copy karo');linuxBtn.type='button';linuxBtn.id='examBankCopyLinux';
  const windowsBtn=el('button','btn','Windows copy karo');windowsBtn.type='button';windowsBtn.id='examBankCopyWindows';
  const resetBtn=el('button','btn','Checklist reset karo');resetBtn.type='button';resetBtn.id='examBankResetChecklist';
  const newProofBtn=el('button','btn','Naya proof');newProofBtn.type='button';newProofBtn.id='examBankNewProof';
  newProofBtn.title='Naye proof ke liye explicit reset: is target ki checklist + fields clear kar deta hai.';
  linuxBtn.addEventListener('click',()=>{void copyCommand('linux')});
  windowsBtn.addEventListener('click',()=>{void copyCommand('windows')});
  resetBtn.addEventListener('click',resetChecklist);
  newProofBtn.addEventListener('click',()=>{
    if(!confirm('Is target ke liye naya proof shuru karein? Current proof path ki saved checklist clear ho jayegi.'))return;
    const target=activeTargetInfo();
    const map=loadBankMap();delete map[bankKey(target.id,fields.proofPath.value.trim())];storeSet(BANK_STORE,map);
    try{delete diffMemory[bankKey(target.id,fields.proofPath.value.trim())]}catch(e){}
    resetChecklist();
    fields.proofPath.value=proofPathFor(target);fields.proofPath.defaultValue=fields.proofPath.value;
    fields.screenshot.value=suggestedScreenshot(target,fields.flagType.value);fields.screenshot.defaultValue=fields.screenshot.value;
    fields.shellValue.value='';fields.shellValue.defaultValue='';fields.submittedValue.value='';fields.submittedValue.defaultValue='';fields.diffResult.textContent='';fields.diffResult.dataset.match='';
    refreshCommands();updateStatus();
  });
  commandActions.append(linuxBtn,windowsBtn,resetBtn,newProofBtn);
  commandHead.append(commandTitle,commandActions);
  const commands=el('div','examBankCommandGrid');
  linuxPre=el('pre','examBankCommand',COMMANDS.linux);
  windowsPre=el('pre','examBankCommand',COMMANDS.windows);
  commands.append(linuxPre,windowsPre);
  commandBox.append(commandHead,commands);

  const ruleNote=el('div','examBankRuleNote');
  ruleNote.id='examBankRuleNote';
  ruleNoteEl=ruleNote;
  refreshRuleNote();

  box.append(head,list,fieldBox,diffBox,commandBox,ruleNote);
  if(actions)dialog.insertBefore(box,actions);else dialog.append(box);
  updateStatus();
 }

 const open=()=>{
  installClosureGuard();
  /* R2-865: Bank reopened by any path clears the Return-to-Bank flag — the
     workspace resume card stops offering a return once the user is back. */
  try{window.__oscpBankReturn=false}catch(_){}
  const target=activeTargetInfo();
  const path=proofPathFor(target);
  /* R2-486: diff VALUES are session-memory only (never stored), kept per
     target+proof so reopening the same proof restores them; the diff STATUS
     is per-compare and is always cleared on open (old #734 rule). */
  if(fields){
    const mem=diffMemory[bankKey(target.id,path)]||{};
    fields.shellValue.value=mem.shell||'';fields.shellValue.defaultValue=fields.shellValue.value;fields.submittedValue.value=mem.submitted||'';fields.submittedValue.defaultValue=fields.submittedValue.value;
    fields.diffResult.textContent='';fields.diffResult.dataset.match='';fields.diffResult.dataset.at='';
  }
  /* #36: restore the saved checklist for this target+proof; only a blank
     (never-banked) proof starts unchecked. open() no longer resets. */
  const restored=restoreBank(target,path);
  if(!restored){
    if(fields){
      /* R2-594: default the flag type from the active target's role. */
      fields.flagType.value=(target.role==='dc'||target.role==='ad-member'||target.role==='pivot')?'ad-local':'local';
      fields.proofPath.value=path;fields.proofPath.defaultValue=path;
      fields.ip.value=target.ip||'';fields.ip.defaultValue=fields.ip.value;
      fields.screenshot.value=suggestedScreenshot(target,fields.flagType.value);fields.screenshot.defaultValue=fields.screenshot.value;
    }
    resetChecklist();
  }
  /* #734: the diff status is per-compare, not per-proof — a stale MISMATCH from the last open must not read as current. */
  if(fields?.diffResult){fields.diffResult.textContent='';fields.diffResult.dataset.match='';}
  refreshCommands();
  updateStatus();
  refreshRuleNote();
  /* #810: if the vault file behind this banked screenshot changed on disk
     since banking (SHA-256 differs), say so — same name, same flags, edited
     file must not pass silently. */
  try{
    const rec=loadBankRecord(target.id,fields?.proofPath?.value?.trim()||path);
    const entry=rec&&rec.screenshot?vaultEntryFor(rec.screenshot):null;
    if(rec&&rec.vaultSha256&&entry&&entry.sha256&&String(entry.sha256)!==String(rec.vaultSha256)){
      const note=document.getElementById('examBankVaultNote');
      if(note)note.textContent+=' ⚠ Vault file “'+entry.name+'” banking ke baad badal gayi hai (SHA-256 alag hai) — is proof ko banked maan-ne se pehle screenshot dobara verify karo.';
    }
  }catch(e){}
  /* #813: surface the report audit's evidence-confusion warning here, while
     the proof can still be fixed — the same filename on another target
     fails the report audit later. */
  try{
    if(typeof evidenceConfusionIssues==='function'){
      const issues=evidenceConfusionIssues({id:target.id,ip:target.ip,host:target.host})||[];
      if(issues.length){
        const note=document.getElementById('examBankVaultNote');
        if(note)note.textContent+=' ⚠ Evidence confusion (saboot mein gadbad): '+issues.join(' ');
      }
    }
  }catch(e){}
  /* #84: auto-backup reminder — if the last external backup is older than
     60 minutes (or missing), say so here, where proof was just banked. */
  try{
    const meta=storeGet('oscp_v16_lastExternalBackup',{at:0,kind:''});
    const ageMin=meta.at?Math.floor((Date.now()-Number(meta.at))/60000):null;
    const note=document.getElementById('examBankVaultNote');
    if(note&&ageMin!==null&&ageMin>=60)note.textContent+=' Backup reminder: aakhri external backup '+ageMin+' min pehle tha — aage badhne se pehle abhi backup export karo (Session view).';
    else if(note&&ageMin===null)note.textContent+=' Backup reminder: abhi tak koi external backup record nahi hai — aage badhne se pehle ek export karo (Session view).';
  }catch(e){}
  m.classList.add('open');
  m.setAttribute('aria-hidden','false');
  if(window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.trap(m,c,{escOwner:true}); /* #431: bank modal owns Esc (#711) — the fallback must never overrule its mismatch refusal (#800) */else c.focus();
 };
 const close=()=>{
  /* #800: closing on a MISMATCH used to leave the saved record (with
     submittedMatch:'mismatch') and a 5/5 checklist behind, looking banked.
     The diff is a gate now, not advice — closing needs an explicit override,
     and the navigating buttons below respect the refusal. */
  if(fields?.diffResult?.dataset?.match==='mismatch'){
    if(!confirm('Submitted value shell output se match nahi karta (✗ MISMATCH).\n\nPhir bhi band karein? Proof banked NAHI maana jayega — ho sake to pehle Control Panel value theek karo.'))return false;
  }
  m.classList.remove('open');
  m.setAttribute('aria-hidden','true');
  if(window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.release(m);
  b.focus();
  return true;
 };
 b.addEventListener('click',open);
 c.addEventListener('click',close);
 m.addEventListener('click',e=>{if(e.target===m)close()});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&m.classList.contains('open')){e.preventDefault();close()}
  /* R1 #840: Alt+B is owned by the central router (navigation-reliability.js ALT_ACTIONS); this listener keeps only the Esc close. */
 });
 document.getElementById('examBankTarget')?.addEventListener('click',()=>{
  /* #806/#865: pass the proof path along — the workspace view has no Bank
     context, so the path is written to the report capture field (the same
     field proofPathFor() pre-fills from) and to the work-state Evidence
     cell, and reopening Bank restores it. */
  try{
    const p=fields?.proofPath?.value?.trim();
    const cap=document.getElementById('capturePath');
    if(cap&&p&&p!==PLACEHOLDER_PATH){cap.value=p;cap.defaultValue=p}
    if(p&&p!==PLACEHOLDER_PATH){const w=window.OSCP_V26?.getWork?.();if(w){const cur=String(w.evidence||'');if(!cur.includes(p)){w.evidence=(cur?cur+'\n':'')+'Proof path: '+p;window.OSCP_V26?.setWork?.(w)}}}
  }catch(e){}
  if(!close())return;
  /* R2-865: mark the handoff so the workspace resume card offers a
     "Return to Bank" button while this Bank session is pending. */
  try{window.__oscpBankReturn=true}catch(_){}
  try{switchView('workspaceView');toastSafe('Proof path work-state Evidence + report capture field mein rakha gaya — workspace resume card se Bank par wapas aao.')}catch(e){}
 });
 document.getElementById('examBankEvidence')?.addEventListener('click',()=>{
  if(!close())return;
  /* #807/#792: one goToTag entry point for every bracket token — it opens
     the exact evidence section when one exists and falls back to the tag
     search, instead of this button being a search prefill that can answer
     "No match". Without tag links, open the evidence view directly. */
  try{
    if(window.OSCP_TAG_LINKS?.goToTag){window.OSCP_TAG_LINKS.goToTag('[EVIDENCE:PACKET]');return}
  }catch(e){}
  try{switchView('reportsView');toastSafe('Tag links available nahi hain — uske badle active target ka Evidence & Report khol diya.')}catch(err){
    const q=document.getElementById('globalSearch');
    if(!q)return;
    q.value='[EVIDENCE:PACKET]';
    try{switchView('searchView');renderSearch(q.value)}catch(e2){q.dispatchEvent(new Event('input',{bubbles:true}))}
  }
 });
 document.getElementById('examBankVerify')?.addEventListener('click',()=>{
  if(!close())return;
  try{switchView('reportsView');renderReport();toastSafe('Report/evidence gate verify karo — ye dialog points ko kabhi banked mark nahi karta')}catch(e){}
 });
 installClosureGuard();
 root.OSCP_PROOF_BANK=Object.freeze({open,close,resetChecklist,updateStatus,flagTypes:FLAG_TYPES});
})(typeof window!=='undefined'?window:globalThis);
