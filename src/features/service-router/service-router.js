
(()=>{
 const {CATALOG,endpointLabel,parseServices,parsePorts,matchCatalog,classify}=window.OSCP_SERVICE_CORE;
 const $=id=>document.getElementById(id);
 function esc(s){return window.OSCP_UTILS.escapeHtml(s)}
 function search(q){const g=$('globalSearch');if(!g)return;g.value=q;try{switchView('searchView');renderSearch(q)}catch(e){g.dispatchEvent(new Event('input',{bubbles:true}))}}
 function roleHints(endpoints){
  const ports=[...new Set((endpoints||[]).map(e=>e.port))],h=[],has=p=>ports.includes(p),webs=[80,443,8000,8008,8080,8081,8443,8888,3000,5000].filter(has);
  if((has(88)||has(389)||has(636))&&has(445))h.push('<b>Likely AD/Windows role:</b> establish domain, DC/FQDN, DNS and time early; keep local vs domain credentials separate.');
  if(has(445)&&(has(5985)||has(3389)))h.push('<b>Windows access ladder:</b> SMB authentication, admin rights, WinRM/RDP logon rights and code execution are separate results.');
  if(webs.length>=2)h.push('<b>Multi-web host:</b> compare titles, redirects, certificates, Host handling and app fingerprints across ports before duplicate discovery.');
  if(has(22)&&webs.length)h.push('<b>Web + SSH:</b> prioritize source/config/backups and recovered keys/credentials; do not attack SSH just because it is exposed.');
  return h
 }
 function renderParseSummary(parsed){
  const el=$('serviceParseSummary');if(!el)return;
  if(!String($('serviceRouterInput')?.value||'').trim()){el.className='serviceParseSummary muted';el.textContent='Parser waits for a strict port list or recognized scan format.';return}
  if(!parsed.recognized){el.className='serviceParseSummary warn';el.textContent='No real open-port records recognized.'+((parsed.ignored&&parsed.ignored.length)?' Ignored: '+parsed.ignored.join(', ')+'.':'')+' Unrelated numbers, IP octets, versions and timing values are intentionally ignored. Use a strict list such as 22,80,445 or paste Nmap/Masscan output.';return}
  const tcp=parsed.endpoints.filter(e=>e.proto==='tcp').length,udp=parsed.endpoints.filter(e=>e.proto==='udp').length,uncertain=parsed.endpoints.filter(e=>e.state==='open|filtered').length;
  el.className='serviceParseSummary good';el.innerHTML='<b>'+esc(parsed.mode)+'</b> · '+parsed.endpoints.length+' endpoint'+(parsed.endpoints.length===1?'':'s')+' · TCP '+tcp+' · UDP '+udp+(uncertain?' · '+uncertain+' open|filtered':'')+((parsed.ignored&&parsed.ignored.length)?' · <b>ignored:</b> '+esc(parsed.ignored.join(', ')):'')
 }
 function render(){
  const parsed=parseServices($('serviceRouterInput')?.value||''),endpoints=parsed.endpoints,rows=classify(endpoints),unknown=endpoints.filter(e=>!CATALOG.some(x=>matchCatalog(x,e))),box=$('serviceQueue'),q=$('serviceFirstPassQueue'),rh=$('serviceRoleHints');
  renderParseSummary(parsed);
  if(rh)rh.innerHTML=roleHints(endpoints).map(x=>'<div class="serviceRoleHint">'+x+'</div>').join('');
  if(!endpoints.length){if(box)box.innerHTML='<div class="muted">No recognized open endpoints yet.</div>';if(q)q.textContent='Paste a strict port list or recognized scan output.';return}
  if(box)box.innerHTML=rows.map(x=>'<div class="serviceCard"><h3>'+esc(x.name)+' <span class="ports">'+x.hit.map(e=>'<span class="endpointPill '+(e.proto==='udp'?'udp ':'')+(e.state==='open|filtered'?'uncertain':'')+'">'+esc(endpointLabel(e))+'</span>').join('')+'</span></h3><div class="serviceAction"><b>First pass</b><br>'+esc(x.first)+'</div><div class="manualTruth"><b>Manual truth</b><br>'+esc(x.truth)+'</div><div class="fallback"><b>If tooling disagrees</b><br>'+esc(x.fallback)+'</div><div class="row"><button class="btn" type="button" data-service-search="'+esc(x.query)+'">Search reference →</button></div></div>').join('')+
   unknown.map(e=>'<div class="serviceCard"><h3>Unknown endpoint <span class="ports"><span class="endpointPill '+(e.proto==='udp'?'udp ':'')+(e.state==='open|filtered'?'uncertain':'')+'">'+esc(endpointLabel(e))+'</span></span></h3><div class="serviceAction"><b>First pass</b><br>Identify this one protocol/product manually: banner, TLS cert, HTTP probe, product role and access context (§4.19 / [SERVICE:UNKNOWN]).</div><div class="fallback">Do not map an unknown port number directly to a CVE.</div><div class="row"><button class="btn" type="button" data-service-search="'+esc((e.service||String(e.port))+' service enumeration')+'">Search reference →</button></div></div>').join('');
  const lines=['SERVICE-FIRST FIRST PASS','Parsed as: '+parsed.mode,'Endpoints: '+endpoints.map(endpointLabel).join(', '),''];
  rows.forEach((x,i)=>lines.push((i+1)+'. '+x.name+' ['+x.hit.map(endpointLabel).join(', ')+']\n   '+x.first+'\n   Truth: '+x.truth+'\n   Fallback: '+x.fallback));
  unknown.forEach(e=>lines.push('\nUnknown endpoint ['+endpointLabel(e)+']\n   Identify this protocol/product manually (banner, TLS, HTTP probe), then route by evidence.'));
  lines.push('\nSTOP CONDITION: new evidence → continue. Two decisive failures/no new evidence → record the result and rotate.');
  if(q)q.textContent=lines.join('\n');
  box?.querySelectorAll('[data-service-search]').forEach(b=>b.addEventListener('click',()=>search(b.dataset.serviceSearch)))
 }
 function activeTargetPortsText(){
  try{const t=typeof activeTarget==='function'?activeTarget():null;if(!t||!Array.isArray(t.ports)||!t.ports.length)return'';
   return t.ports.filter(p=>p&&p.port&&p.state!=='closed').map(p=>String(p.port)+'/'+String(p.proto||'tcp')+' '+String(p.state||'open')+' '+String(p.service||'')+' '+[p.product,p.version,p.extra].filter(Boolean).join(' ')).join('\n')
  }catch(_){return''}
 }
 function loadActiveTargetPorts(){
  const txt=activeTargetPortsText();if(!txt){if(typeof toast==='function')toast('Active target has no imported service data');return}
  const ta=$('serviceRouterInput');if(ta){ta.value=txt;ta.defaultValue=txt;render();if(typeof toast==='function')toast('Loaded active target services')}
 }
 function saveParsedToTarget(){
  const parsed=parseServices($('serviceRouterInput')?.value||'');if(!parsed.endpoints.length){if(typeof toast==='function')toast('No recognized endpoints to save');return}
  let t=null;try{t=typeof activeTarget==='function'?activeTarget():null}catch(_){}
  if(!t){if(typeof toast==='function')toast('Select/add an active target first');return}
  t.ports=Array.isArray(t.ports)?t.ports:[];
  for(const e of parsed.endpoints){
   const hit=t.ports.find(p=>+p.port===e.port&&String(p.proto||'tcp')===e.proto);
   if(hit){if(!hit.service&&e.service)hit.service=e.service;if(!hit.state||hit.state==='filtered')hit.state=e.state}
   else t.ports.push({port:e.port,proto:e.proto,state:e.state,service:e.service||'',product:'',version:'',extra:e.detail||''})
  }
  t.ports.sort((a,b)=>(+a.port)-(+b.port)||String(a.proto).localeCompare(String(b.proto)));t.updated=Date.now();
  try{if(typeof logEvent==='function')logEvent(t,'enum','Service Router saved '+parsed.endpoints.length+' parsed endpoint(s)');if(typeof saveTargets==='function')saveTargets();if(typeof renderWorkspace==='function')renderWorkspace()}catch(_){}
  if(typeof toast==='function')toast('Merged '+parsed.endpoints.length+' endpoint(s) into active target')
 }
 function score(){const PU=(typeof window!=='undefined'&&window.OSCP_POINT_UNITS)||{adSet:{max:40,local:10,proof:10,dc:20},standalone:{local:10,proof:10,full:20}};const ad=Number($('scoreAD')?.value||0),ss=[...document.querySelectorAll('.scoreStandalone')].map(x=>Number(x.value||0)),total=ad+ss.reduce((a,b)=>a+b,0),el=$('scoreSummary');if(!el)return;el.className='scoreSummary';const parts=[`AD ${ad}/${PU.adSet.max}`];ss.forEach((v,i)=>parts.push(`S${i+1} ${v}/${PU.standalone.full}`));let next='Bank every earned flag/evidence now.';const o=[];ss.forEach((v,i)=>{if(v===0)o.push(`S${i+1} local +${PU.standalone.local}`);if(v===10)o.push(`S${i+1} privesc +${PU.standalone.proof}`)});if(ad<PU.adSet.max)o.push(`AD remaining up to +${PU.adSet.max-ad}`);if(o.length)next=`Nearest remaining point units: ${o.join(' · ')}`;el.innerHTML=`<div><b>${parts.join(' · ')}</b></div><div class="scoreBig" style="font-size:1rem">Raw planning total: ${total} (planning only, not a pass mark)</div><div class="tiny" style="margin-top:6px">${esc(next)}</div><div class="tiny" style="margin-top:6px">Scaled scoring — raw totals are planning only. From 1 Dec 2026, 400/500 passes; attempt every machine and submit even if raw looks low.</div>`}
 $('serviceRouterBuild')?.addEventListener('click',render);$('serviceRouterInput')?.addEventListener('input',()=>{clearTimeout(window.__oscpServiceTimer);window.__oscpServiceTimer=setTimeout(render,180)});$('serviceRouterCopy')?.addEventListener('click',async e=>{render();const txt=$('serviceFirstPassQueue')?.textContent||'';const ok=typeof copyText==='function'?await copyText(txt):false;if(typeof setCopyStatus==='function')setCopyStatus(e.currentTarget,ok,'First-pass queue copied','Copy blocked — select the queue text manually');toast(ok?'First-pass queue copied':'Copy blocked — select the queue text manually')});$('serviceRouterLoadTarget')?.addEventListener('click',loadActiveTargetPorts);$('serviceRouterSaveTarget')?.addEventListener('click',saveParsedToTarget);$('scoreAD')?.addEventListener('change',score);document.querySelectorAll('.scoreStandalone').forEach(x=>x.addEventListener('change',score));score();window.OSCP_SERVICE_ROUTER={parsePorts,parseServices,classify,render,score,loadActiveTargetPorts,saveParsedToTarget};try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(['Service router parses Nmap TCP/UDP',()=>{const r=parseServices('22/tcp open ssh\n53/udp open domain\n161/udp open|filtered snmp');return[r.endpoints.length===3&&r.endpoints.some(x=>x.port===53&&x.proto==='udp'),'count='+r.endpoints.length]}],['Service router ignores unrelated numbers',()=>{const p=parsePorts('Nmap scan report for 10.10.10.123\nHost is up (0.021s latency).\n22/tcp open ssh OpenSSH 8.9p1');return[p.length===1&&p[0]===22,p.join(',')]}],['Service router explicit list stays strict',()=>{const p=parsePorts('22,80,445');return[p.join(',')==='22,80,445',p.join(',')]}],['Service router arbitrary numeric prose is not ports',()=>{const p=parsePorts('target 10.10.10.10 latency 21 ms version 8.9');return[p.length===0,p.join(',')||'none']}],['Service router prioritizes SMB before SSH',()=>{const r=classify([22,445]).map(x=>x.name);return[r[0]==='RPC/SMB',r.join(' > ')]}],['Service router does not map unknown port to a CVE',()=>{const r=classify([31337]);return[r.length===0,'unknown remains manual-identification path']}])}catch(e){}
})();
