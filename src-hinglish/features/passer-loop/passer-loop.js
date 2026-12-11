/* V34.43: research-backed exam operating loop from repeated 2026 passer patterns.
   Community heuristics are decision aids only; official OffSec rules remain authoritative. */
(function(root){
 'use strict';
 const MAX_RESET_ITEMS=12;
 const uniq=items=>{const seen=new Set();return items.filter(x=>{if(!x?.id||seen.has(x.id))return false;seen.add(x.id);return true})};
 const roleOf=t=>String(t?.role||'').toLowerCase();
 const portsOf=t=>(Array.isArray(t?.ports)?t.ports:[]).filter(p=>p&&(p.state==='open'||p.state==='open|filtered'||!p.state));
 const hasPort=(t,...ports)=>portsOf(t).some(p=>ports.includes(Number(p.port)));
 const signals=t=>[roleOf(t),String(t?.stage||'').toLowerCase(),...(Array.isArray(t?.signals)?t.signals.map(x=>String(x).toLowerCase()):[])].join(' ');
 function platformOf(t){
  try{const p=root.OSCP_SERVICE_CORE?.inferPlatform?.(t);if(p&&p!=='unknown')return p}catch(_){}
  const r=roleOf(t);if(/windows|dc|ad-/.test(r)||hasPort(t,88,135,139,445,3389,5985,5986))return'windows';if(/linux/.test(r)||hasPort(t,22,111,2049))return'linux';return'unknown';
 }
 function isAD(t){const s=signals(t);return /domain controller|\bdc\b|ad-member|active directory|kerberos|ldap/.test(s)||hasPort(t,88,389,636,3268,3269)}
 function hasWeb(t){return /\bweb\b|http|https/.test(signals(t))||hasPort(t,80,443,8000,8008,8080,8081,8443,8888)}
 function hasAuthenticatedSurface(t){return !!String(t?.creds||'').trim()||/credential|password|hash|ticket|cert|authenticated/.test(signals(t))}
 function hasFoothold(t){return !!t?.status?.foothold||/foothold|shell|user access|post-shell/.test(signals(t))}
 function hasPivot(t){return /pivot|internal|route|tunnel|ligolo|chisel/.test(signals(t))}
 function hasProof(t){return !!(t?.status?.local||t?.status?.proof)||/root|system|administrator|privileged/.test(signals(t))}
 function resetChecklist(t){
  const items=[];
  if(hasProof(t))items.push({id:'bank',kind:'closure',title:'Haalat badalne se pehle kamaye points bank karo',detail:'Official proof sahi se lo, Control Panel me submit karo, aur aage testing se pehle exact path/command likh lo.',query:'[REPORT:PROOF]'});
  items.push(
   {id:'raw-scan',kind:'remote',title:'Raw scan pehli line se dobara padho',detail:'Pakka karo ki full TCP discovery poori hai, phir sirf pakke open ports ka fingerprint karo. Summary yaad rakhne ke bajaye exact errors aur banners dobara check karo.',query:'[ENUM:NMAP]'},
   {id:'all-services',kind:'remote',title:'Har open service ko haath se chhuo',detail:'Jahan sahi lage wahan connect, browse, list, banner-grab ya authenticate karo. Pehle ummeed bhare lead par enumeration mat roko.',query:'service enumeration'},
   {id:'prioritize',kind:'decision',title:'Har mumkin lead likho, phir aasan → mushkil rank karo',detail:'Har lead ka saboot likho. Sabse chhota saboot-wala raasta chuno; sirf version par based ya shart-gayab ideas ko park karo.',query:'[EXPLOIT:GATE]'},
   {id:'output',kind:'decision',title:'Faisla dene wala output do baar padho',detail:'Tool badalne se pehle fail hone wali parat pehchano: reachability, authentication, authorization, syntax, shart ya target ki haalat.',query:'[OUTPUT:TRIAGE]'}
  );
  if(hasWeb(t))items.push({id:'web-depth',kind:'web',title:'Web ki gehrai wala pass dobara chalao',detail:'Hostnames/vhosts, TLS names, redirects, source/JS/API, files/backups, auth/reset/session, parameters aur upload paths.',query:'[WEB:ENUM]'});
  if(hasPort(t,21,139,445,1433,3306,5432,5985,5986)||hasAuthenticatedSurface(t))items.push({id:'inside-service',kind:'auth',title:'Authenticated services ko andar se enumerate karo',detail:'Shares/files, users/groups, padhne/likhne wali jagah, database permissions/config, sessions aur remote-logon rights banner se zyada kaam ke ho sakte hain.',query:'[CREDS:FANOUT]'});
  if(hasAuthenticatedSurface(t))items.push({id:'cred-fanout',kind:'credential',title:'Credential/material fan-out dobara chalao',detail:'Local vs domain pehchan saaf rakho. Mila hua password/hash/key/ticket/cert sirf sahi lage discovered services aur hosts par dobara test karo.',query:'[CREDS:FANOUT]'});
  if(isAD(t))items.push({id:'ad-context',kind:'ad',title:'AD chain context se dobara shuru karo, tools se nahi',detail:'Domain/DC/DNS/time → SMB/LDAP dikhai → users/groups/shares → SPNs/AS-REP → BloodHound/ACL/delegation → sessions/admin rights → naya credential → graph dobara.',query:'[AD:FLOW]'});
  if(hasFoothold(t)){
   if(platformOf(t)==='windows')items.push({id:'win-local',kind:'local',title:'Windows ko pehle haath se local enumerate karo',detail:'Identity/groups/privileges, listeners, services/tasks, ACLs, registry/path/DLL, configs/history/saved material; phir helper scripts se coverage badhao.',query:'[WIN:TREE]'});
   else if(platformOf(t)==='linux')items.push({id:'linux-local',kind:'local',title:'Linux ko pehle haath se local enumerate karo',detail:'id/sudo, SUID/caps, services/processes/listeners, cron/systemd, configs/history/keys, containers/NFS/custom apps; phir helper scripts se coverage badhao.',query:'[LINUX:TREE]'});
   else items.push({id:'local-generic',kind:'local',title:'Shell ko nayi jaankari ki seema samajh kar dobara enumerate karo',detail:'Identity, privileges, sirf local listeners, services/tasks, likhne yogya privileged objects, configs/history aur dobara kaam aane wale credentials.',query:'privilege escalation'});
  }
  if(hasPivot(t))items.push({id:'pivot-proof',kind:'pivot',title:'Target ko dosh dene se pehle pivot saabit karo',detail:'Route hai → pivot host destination IP tak pahunchta hai → listener binding → DNS alag se → internal host ko naye target jaise dobara scan karo.',query:'[PIVOT:FLOW]'});
  items.push({id:'return-trigger',kind:'rotate',title:'Rotate karne se pehle wapas aane ki shart likho',detail:'Likho ki kaun sa naya saboot wapas aane ko sahi thahrayega. Ek had-wali dobara koshish me naya saboot na mile to tool badalne ke bajaye rotate karo.',query:'[TIME:ROTATE]'});
  return Object.freeze(uniq(items).slice(0,MAX_RESET_ITEMS).map(x=>Object.freeze({...x})));
 }
 function openingStatus(list){
  const ts=(Array.isArray(list)?list:[]).filter(Boolean),total=ts.length;
  const tcp=ts.filter(t=>!!t?.status?.tcp).length;
  const surfaced=ts.filter(t=>portsOf(t).length>0).length;
  const footholds=ts.filter(hasFoothold).length;
  const privileged=ts.filter(t=>!!t?.status?.proof||/root|system|administrator/.test(signals(t))).length;
  const banked=ts.filter(t=>!!(t?.status?.local||t?.status?.proof)).length;
  return Object.freeze({total,tcp,surfaced,footholds,privileged,banked,mapReady:total>0&&tcp===total});
 }
 root.OSCP_PASSER_CORE=Object.freeze({resetChecklist,openingStatus,platformOf,isAD,hasWeb,MAX_RESET_ITEMS});
 if(typeof document==='undefined')return;
 const $=id=>document.getElementById(id);
 const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e};
 const button=(label,fn,cls='btn')=>{const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b};
 function targetList(){try{return typeof targets!=='undefined'&&Array.isArray(targets)?targets:[]}catch(_){return[]}}
 function currentTarget(){try{return typeof activeTarget==='function'?activeTarget():null}catch(_){return null}}
 function go(view){try{switchView(view)}catch(_){}}
 function search(q){const i=$('globalSearch');if(i)i.value=q;try{switchView('searchView');renderSearch(q)}catch(_){if(i)i.dispatchEvent(new Event('input',{bubbles:true}))}}
 function installPasserLoopStyles(){if($('v34PasserLoopStyles'))return;const s=node('style');s.id='v34PasserLoopStyles';s.textContent=`
.v34PasserCard{border-color:#526f8c}.v34PasserSteps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:10px 0;padding:0;list-style:none}.v34PasserStep{padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--panel2)}.v34PasserStep b{display:block;margin-bottom:4px}.v34PasserMetrics{display:flex;gap:8px;flex-wrap:wrap}.v34PasserMetric{padding:6px 9px;border:1px solid var(--line);border-radius:999px;font-size:11px}.v34FreshBackdrop{position:fixed;inset:0;z-index:1700;background:rgba(0,0,0,.72);display:none;align-items:center;justify-content:center;padding:18px}.v34FreshBackdrop.open{display:flex}.v34FreshDialog{width:min(980px,100%);max-height:92vh;overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px;box-shadow:0 22px 60px rgba(0,0,0,.45)}.v34FreshHead{display:flex;gap:12px;justify-content:space-between;align-items:flex-start}.v34FreshSummary{margin:10px 0;padding:9px;border:1px solid var(--line);border-radius:9px;background:var(--panel2)}.v34FreshList{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.v34FreshItem{display:grid;grid-template-columns:auto 1fr;gap:8px;padding:9px;border:1px solid var(--line);border-radius:9px}.v34FreshItem b{display:block;margin-bottom:3px}.v34FreshItem input{margin-top:3px}.v34FreshStatus{font:800 12px ui-monospace,Consolas,monospace}.v34FreshRule{margin-top:10px;padding:9px;border-left:3px solid var(--warn);background:var(--panel2)}.v34FreshActions{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}@media(max-width:1100px){.v34PasserSteps{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:900px){.v34PasserSteps{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:760px){.v34PasserSteps,.v34FreshList{grid-template-columns:1fr}.v34FreshHead{align-items:center}}
`;document.head.append(s)}
 let freshChecks=[];
 const FRESH_STORE='oscp:fresh-checks:v34';
 function loadFreshSaved(){try{return JSON.parse(localStorage.getItem(FRESH_STORE)||'{}')}catch(_){return{}}}
 function saveFresh(){try{const m=loadFreshSaved(),k=currentTarget()?.id||'none';m[k]=freshChecks.filter(x=>x.checked).map(x=>x.dataset.fresh);localStorage.setItem(FRESH_STORE,JSON.stringify(m))}catch(_){}}
 function updateFreshStatus(){const st=$('v34FreshStatus');if(!st)return;const n=freshChecks.filter(x=>x.checked).length;st.textContent=n+' / '+freshChecks.length+' dobara check hue'}
 function ensureFreshModal(){
  let back=$('v34FreshBackdrop');if(back)return back;back=node('div','v34FreshBackdrop');back.id='v34FreshBackdrop';back.setAttribute('role','dialog');back.setAttribute('aria-modal','true');back.setAttribute('aria-labelledby','v34FreshTitle');
  const d=node('div','v34FreshDialog'),head=node('div','v34FreshHead'),left=node('div'),title=node('h2','', 'Taazi nazar reset · zero se dobara enumerate karo');title.id='v34FreshTitle';left.append(title,node('div','muted','Progress ruk jaye tab use karo. Tool dobara badalne se pehle saboot se model dobara banao.'));const close=button('×',closeFresh);close.id='v34FreshClose';close.setAttribute('aria-label','Taazi nazar reset band karo');head.append(left,close);d.append(head);
  const summary=node('div','v34FreshSummary');summary.id='v34FreshSummary';d.append(summary);const row=node('div','row');row.style.justifyContent='space-between';row.append(node('b','', 'Haalat ke hisaab se dobara check'),node('span','v34FreshStatus','0 / 0 dobara check hue'));row.lastChild.id='v34FreshStatus';d.append(row);const list=node('div','v34FreshList');list.id='v34FreshList';d.append(list);
  const rule=node('div','v34FreshRule');rule.append(node('b','', 'Community ka tajurba hai, OffSec ka niyam nahi: '),document.createTextNode('haal ke passers baar-baar break, rotation aur poori dobara enumeration ko bahaali ka tareeka batate hain. OffSec khud 23h45m ki window me aaram ke break, khana, peena aur neend ki ummeed karta hai. Agar lamba samay bina naye saboot ke gaya hai to thodi der hat jao, phir rotate karne ka faisla lene se pehle ye list ek baar chalao.'));d.append(rule);
  const actions=node('div','v34FreshActions');actions.append(button('Service dossier kholo',()=>{closeFresh();try{root.OSCP_V33?.openDossier?.()}catch(_){go('serviceRouterView')}}),button('Agale actions',()=>{closeFresh();try{root.OSCP_NEXT_ACTIONS?.open?.()}catch(_){go('workspaceView')}}),button('Active work state kholo',()=>{closeFresh();try{root.OSCP_V26?.openWork?.()}catch(_){go('workspaceView')}}),button('Checklist reset karo',()=>{try{const m=loadFreshSaved(),k=currentTarget()?.id||'none';m[k]=[];localStorage.setItem(FRESH_STORE,JSON.stringify(m))}catch(_){}renderFresh()},'btn'),button('Board / rotate karo',()=>{closeFresh();go('boardView')},'btn primary'));d.append(actions);back.append(d);back.addEventListener('click',e=>{if(e.target===back)closeFresh()});document.body.append(back);return back
 }
 function renderFresh(){
  ensureFreshModal();const t=currentTarget(),list=$('v34FreshList'),summary=$('v34FreshSummary');if(!list||!summary)return;list.replaceChildren();freshChecks=[];
  const items=resetChecklist(t);summary.textContent=t?((t.ip||t.host||'bina naam ka target')+' · '+(t.role||'unknown')+' · '+portsOf(t).length+' dekhe gaye endpoints · '+items.length+' reset checks'):'Koi active target nahi — pehle Exam Board / Scan Intake se target map banao.';
  const saved=loadFreshSaved()[t?.id||'none']||[];
  for(const item of items){const label=node('label','v34FreshItem'),cb=document.createElement('input');cb.type='checkbox';cb.dataset.fresh=item.id;cb.checked=saved.includes(item.id);cb.addEventListener('change',()=>{saveFresh();updateFreshStatus()});const body=node('span');body.append(node('b','',item.title),node('span','muted',item.detail));if(item.query){const sb=node('button','btn','Search karo →');sb.type='button';sb.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();closeFresh();search(item.query)});body.append(sb)}label.append(cb,body);list.append(label);freshChecks.push(cb)}updateFreshStatus()
 }
 function openFresh(){const b=ensureFreshModal();renderFresh();b.classList.add('open');if(window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.trap(b,undefined,{escOwner:true}); /* #431: fresh-eyes owns Esc (#711) */setTimeout(()=>$('v34FreshClose')?.focus(),0)}
 function closeFresh(){const b=$('v34FreshBackdrop');if(b&&window.OSCP_FOCUS_TRAP)window.OSCP_FOCUS_TRAP.release(b);b?.classList.remove('open')}
 function refreshCard(){
  const s=openingStatus(targetList()),box=$('v34PasserMetrics');if(!box)return;box.replaceChildren();const vals=[['Targets',s.total],['Full TCP',s.tcp+'/'+s.total],['Ports map hue',s.surfaced+'/'+s.total],['Footholds',s.footholds],['Proof/local',s.banked]];for(const [k,v] of vals)box.append(node('span','v34PasserMetric',k+' · '+v));const state=$('v34PasserMapState');if(state){state.textContent=s.total===0?'Kisi raaste par jaane se pehle map banao.':s.mapReady?'Baseline map poora — sabse mazboot saboot chuno, pasandeeda target nahi.':'Baseline adhoora — gehri khudai se pehle har likhe target par full TCP discovery poori karo.';state.className='muted'}
 }
 function ensureCard(){
  if($('v34PasserLoopCard'))return;const grid=$('simpleExamView')?.querySelector('.grid');if(!grid)return;const card=node('div','card span12 v34PasserCard');card.id='v34PasserLoopCard';const head=node('div','row');head.style.justifyContent='space-between';head.style.alignItems='flex-start';const left=node('div');left.append(node('h2','', 'Saboot-pehle exam loop'),node('div','muted','2026 ki baar-baar aayi pass reports se bana: pehle map, methodology par chalo, saboot se reset, points bank karo, access chhodne se pehle dobara bana kar dikhao. Community ki salah exam ka niyam nahi hai.'));const actions=node('div','row');actions.append(button('Taazi nazar reset',openFresh,'btn primary'),button('Exam Board kholo',()=>go('boardView')),button('Evidence / report kholo',()=>go('reportsView')));head.append(left,actions);card.append(head);
  const steps=node('ol','v34PasserSteps');[['1 · MAP (naksha)','Gehre jaane se pehle har likhe target ko scan karo.'],['2 · CHOOSE (chuno)','Saboot rank karo; pehle chamakte lead ke peeche mat bhaago.'],['3 · RESET','Atak jao to tool badalne se pehle zero se dobara enumerate karo.'],['4 · BANK','Jigyasa se pehle Proof + Control Panel + exact path.'],['5 · REPRODUCE (dobara banao)','Access hai tabhi compromise ko notes se dobara banane layak karo.']].forEach(([a,b])=>{const x=node('li','v34PasserStep');x.append(node('b','',a),document.createTextNode(b));steps.append(x)});card.append(steps);const metrics=node('div','v34PasserMetrics');metrics.id='v34PasserMetrics';card.append(metrics,node('div','muted',''));card.lastChild.id='v34PasserMapState';const anchor=grid.querySelector('.v25StateRouter');anchor?.insertAdjacentElement('afterend',card)||grid.prepend(card);refreshCard()
 }
 function decorateStuck(){const g=$('examResetModal')?.querySelector('.examResetGrid');if(!g||$('v34FreshFromStuck'))return;const b=button('Haalat ke hisaab wali taazi nazar checklist kholo →',()=>{try{$('examResetClose')?.click()}catch(_){}openFresh()},'btn primary');b.id='v34FreshFromStuck';const wrap=node('div','examResetStep');wrap.append(node('b','', 'PASSER PATTERN · TATHYON SE DOBARA SHURU'),document.createTextNode('Haal ke passers baar-baar batate hain ki safalta ek aur tool badalne se nahi, break, rotation, ya poori dobara enumeration ke baad aayi.'),document.createElement('br'),b);g.append(wrap)}
 function start(){installPasserLoopStyles();ensureFreshModal();ensureCard();decorateStuck();document.addEventListener('change',e=>{if(e.target?.closest?.('#targetsView,#workspaceView,#intakeView'))refreshCard()});document.addEventListener('click',e=>{if(e.target?.closest?.('#addTarget,.delTarget,#parsePastedScan,#importScanTargets'))setTimeout(refreshCard,30)});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('v34FreshBackdrop')?.classList.contains('open')){e.preventDefault();e.stopImmediatePropagation();closeFresh();return}/* R1 #840: Alt+R is owned by the central router (navigation-reliability.js ALT_ACTIONS). */},true);try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(['V34.43 taazi nazar reset core',()=>[resetChecklist({role:'dc',ports:[{port:88,state:'open'},{port:445,state:'open'}]}).some(x=>x.id==='ad-context'),'haalat ke hisaab se reset']],['V34.43 exam-map summary',()=>[typeof openingStatus==='function'&&openingStatus([{status:{tcp:true}}]).mapReady===true,'shuruaati map']])}catch(_){}root.OSCP_PASSER_LOOP=Object.freeze({open:openFresh,close:closeFresh,refresh:refreshCard})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window!=='undefined'?window:globalThis);
