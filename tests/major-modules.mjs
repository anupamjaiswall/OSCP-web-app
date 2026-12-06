import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const windows=read('src/features/strategies/windows-strategy.js');
// AD material moved out of the Windows desk into the AD workbench (see
// RESTRUCTURE-NOTES.md): the AD contracts below read that file, not windows.
const adWorkbench=read('src/features/strategies/ad-workbench.js');
const handoff=read('src/features/access-truth/handoff-access-truth.js');
let passed=0;
function test(name,fn){try{fn();passed++;console.log('✓ '+name)}catch(e){console.error('✗ '+name+' — '+e.message);process.exitCode=1}}
function ok(v,m='assertion failed'){if(!v)throw new Error(m)}
function block(src,start,end){const a=src.indexOf(start);ok(a>=0,'missing '+start);const b=src.indexOf(end,a+start.length);ok(b>a,'missing block end for '+start);return src.slice(a,b)}

// Direct contracts for the AD workbench (moved out of the Windows desk).
test('AD workbench keeps deterministic AD failure classifier',()=>{
  const b=block(adWorkbench,'const AD_FAILURE_RULES=','function classifyAdFailure');
  for(const needle of ['KRB_AP_ERR_SKEW','STATUS_ACCOUNT_LOCKED_OUT','STATUS_LOGON_FAILURE','Pwn3d!','STATUS_ACCESS_DENIED'])ok(b.includes(needle),'missing classifier signal '+needle);
  ok(adWorkbench.includes('function classifyAdFailure(value)'),'classifyAdFailure missing');
  ok(adWorkbench.includes('unicodeProblems(raw)'),'Unicode guard missing from classifier');
  ok(adWorkbench.includes('sanitizeUnicode(raw)'),'Unicode sanitization missing from classifier');
});

test('AD workbench preserves AD edge planning and rollback discipline',()=>{
  const b=block(adWorkbench,'const AD_EDGE_PLANS=','function ');
  for(const id of ['generic-user','write-spn','add-member','force-password','write-dacl'])ok(b.includes("id:'"+id+"'"),'missing AD edge plan '+id);
  for(const field of ['prereq:','read:','action:','verify:','rollback:','caveat:'])ok(b.includes(field),'missing AD edge plan field '+field);
  ok(b.includes('NO SAFE GENERIC ROLLBACK'),'high-risk password-reset warning missing');
});

test('AD workbench keeps exact release and failure-decoder integration',()=>{
  // Round 2 #660: the release marker is now derived, not a literal:
  // const OSCP_RELEASE_VERSION='V'+SESSION_SCHEMA_VERSION, and
  // SESSION_SCHEMA_VERSION is substituted by build-meta at build time.
  // Assert the derivation, and that the schema it derives from is 19.
  ok(windows.includes("const OSCP_RELEASE_VERSION='V'+SESSION_SCHEMA_VERSION"),'release marker must derive from SESSION_SCHEMA_VERSION (roast #660)');
  const buildJson=JSON.parse(fs.readFileSync(path.join(root,'src/data/build.json'),'utf8'));
  ok(buildJson.sessionSchema===19,'build.json sessionSchema must be 19, got '+buildJson.sessionSchema);
  ok(adWorkbench.includes('function renderAdFailureDecoder()'),'failure decoder renderer missing');
  ok(adWorkbench.includes('AD_FAST_STEPS'),'AD fast-step model missing');
  ok(!windows.includes('AD_FAILURE_RULES')&&!windows.includes('AD_EDGE_PLANS'),'AD material must live in the workbench, not the Windows desk');
});

// Direct contracts for the large handoff/access-truth module.
test('Handoff resume packet fields stay complete',()=>{
  const b=block(handoff,'const V19_RESUME_FIELDS=','const ACCESS_OUTCOMES');
  for(const key of ['access','evidence','hypothesis','prerequisite','nextCommand','reentry'])ok(b.includes("['"+key+"'"),'missing resume field '+key);
  ok(handoff.includes('function resumePacketCompleteness(packet)'),'resume completeness function missing');
  ok(handoff.includes('function resumePacketSecretRisks(value)'),'resume secret scanner missing');
});

test('Handoff secret scanner retains high-risk material detectors',()=>{
  const b=block(handoff,'function resumePacketSecretRisks(value)','function upgradeV19Target');
  for(const signal of ['PRIVATE KEY','krb5tgs','NTLM','inline secret assignment','literal command-line password'])ok(b.toLowerCase().includes(signal.toLowerCase()),'missing secret-risk signal '+signal);
});

test('Access truth keeps ordered outcomes and stale-state guard',()=>{
  const b=block(handoff,'const ACCESS_OUTCOMES=','const ACCESS_PROTOCOLS');
  for(const state of ['untested','transport','rejected','authenticated','resource','command','shell','admin'])ok(b.includes("id:'"+state+"'"),'missing access outcome '+state);
  ok(handoff.includes('function accessOutcomeRank(id)'),'accessOutcomeRank missing');
  ok(handoff.includes('function accessRecordStale(record,t)'),'accessRecordStale missing');
  ok(handoff.includes('function accessLadderNext(protocolId,status)'),'accessLadderNext missing');
});

test('Access truth retains core Windows/domain remote-access protocols',()=>{
  const b=block(handoff,'const ACCESS_PROTOCOLS=','function v19Text');
  for(const p of ['SMB','LDAP','WinRM','RDP','MSSQL','WMI'])ok(b.includes("label:'"+p+"'"),'missing protocol '+p);
  for(const port of ['445','389','5985','3389','1433','135'])ok(b.includes(port),'missing expected access port '+port);
});

// Roast #151: the needle checks above prove the code is PRESENT; this
// test proves it RUNS. The AD failure classifier and edge planner execute
// in a vm with fixtures (the fuller harness lives in tests/vm-harness.mjs,
// which also covers the privesc/AD hub toggles).
test('AD classifier and edge planner execute in vm with fixtures',()=>{
  const el=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},append(){},appendChild(){},setAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},replaceChildren(){},remove(){},focus(){},textContent:'',innerHTML:'',value:'',checked:false,hidden:false,options:[],onchange:null,onclick:null});
  const sandbox={
    targets:[],activeTargetId:'',V16_SELF_TESTS:[],STORE:'oscp_v16_',v9Dirty:false,
    safeStoredRecord:(k,d)=>d,safeStoreSet:()=>{},safeStoreGet:()=>undefined,safeStoreRemove:()=>{},
    sessionPayload:()=>({}),restoreV9Payload:()=>{},
    Option:class Option{constructor(t,v){this.text=t;this.value=v}},
    $:()=>el(),$$:()=>[],
    document:{getElementById:()=>el(),createElement:()=>el(),createTextNode:t=>({textContent:String(t||'')}),querySelectorAll:()=>[],querySelector:()=>null,addEventListener:()=>{},body:el(),documentElement:el()},
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    switchView:()=>{},openRef:()=>true,confirm:()=>true,guardedCopyText:async()=>{},
    unicodeProblems:()=>[],sanitizeUnicode:s=>String(s||''),
    esc:s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    targetLabel:t=>t?.id||'target',console,
  };
  sandbox.window=sandbox;sandbox.globalThis=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(adWorkbench,sandbox,{filename:'src/features/strategies/ad-workbench.js'});
  const wb=sandbox.window.OSCP_AD_WORKBENCH;
  ok(wb&&typeof wb.classifyAdFailure==='function','workbench did not expose classifyAdFailure in vm');
  ok(wb.classifyAdFailure('KRB_AP_ERR_SKEW').id==='clock','classifier must map clock skew');
  ok(wb.classifyAdFailure('STATUS_ACCOUNT_LOCKED_OUT').id==='locked','classifier must map lockout');
  ok(wb.classifyAdFailure('').id==='empty','classifier must map empty input');
  ok(wb.classifyAdFailure('zzz-no-such-error').id==='unknown','classifier must map unknown input');
  ok(wb.edgePlans.length>=14,'edge planner must expose 14+ plans in vm');
  const force=wb.edgePlans.find(p=>p.id==='force-password');
  ok(force&&force.rollback.includes('NO SAFE GENERIC ROLLBACK'),'force-password rollback warning must survive execution');
  ok(wb.rubeusRoutes.length===8,'Rubeus router must expose 8 routes in vm');
});

if(!process.exitCode)console.log('major-modules passed: '+passed);
