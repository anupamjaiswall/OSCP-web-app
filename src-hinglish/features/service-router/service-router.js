
(()=>{
 const {CATALOG,endpointLabel,parseServices,parsePorts,matchCatalog,classify}=window.OSCP_SERVICE_CORE;
 const $=id=>document.getElementById(id);
 function esc(s){return window.OSCP_UTILS.escapeHtml(s)}
 function search(q){const g=$('globalSearch');if(!g)return;g.value=q;try{switchView('searchView');renderSearch(q)}catch(e){g.dispatchEvent(new Event('input',{bubbles:true}))}}
 function roleHints(endpoints){
  const ports=[...new Set((endpoints||[]).map(e=>e.port))],h=[],has=p=>ports.includes(p),webs=[80,443,8000,8008,8080,8081,8443,8888,3000,5000].filter(has);
  if((has(88)||has(389)||has(636))&&has(445))h.push('<b>Shayad AD/Windows role hai:</b> domain, DC/FQDN, DNS aur time jaldi establish karo; local aur domain credentials alag rakho.');
  if(has(445)&&(has(5985)||has(3389)))h.push('<b>Windows access ladder:</b> SMB authentication, admin rights, WinRM/RDP logon rights aur code execution alag-alag results hain.');
  if(webs.length>=2)h.push('<b>Multi-web host:</b> duplicate discovery se pehle ports ke beech titles, redirects, certificates, Host handling aur app fingerprints compare karo.');
  if(has(22)&&webs.length)h.push('<b>Web + SSH:</b> source/config/backups aur recovered keys/credentials ko priority do; SSH par sirf isliye attack mat karo ki wo exposed hai.');
  return h
 }
 function renderParseSummary(parsed){
  const el=$('serviceParseSummary');if(!el)return;
  if(!String($('serviceRouterInput')?.value||'').trim()){el.className='serviceParseSummary muted';el.textContent='Parser strict port list ya recognized scan format ka intezaar kar raha hai.';return}
  if(!parsed.recognized){el.className='serviceParseSummary warn';el.textContent='Koi asli open-port record pehchana nahi gaya. Unrelated numbers, IP octets, versions aur timing values jaan-boojh kar ignore hote hain. Strict list jaise 22,80,445 use karo ya Nmap/Masscan output paste karo.';return}
  const tcp=parsed.endpoints.filter(e=>e.proto==='tcp').length,udp=parsed.endpoints.filter(e=>e.proto==='udp').length,uncertain=parsed.endpoints.filter(e=>e.state==='open|filtered').length;
  el.className='serviceParseSummary good';el.innerHTML='<b>'+esc(parsed.mode)+'</b> · '+parsed.endpoints.length+' endpoint'+(parsed.endpoints.length===1?' mila':' mile')+' · TCP '+tcp+' · UDP '+udp+(uncertain?' · '+uncertain+' open|filtered':'')
 }
 function render(){
  const parsed=parseServices($('serviceRouterInput')?.value||''),endpoints=parsed.endpoints,rows=classify(endpoints),unknown=endpoints.filter(e=>!CATALOG.some(x=>matchCatalog(x,e))),box=$('serviceQueue'),q=$('serviceFirstPassQueue'),rh=$('serviceRoleHints');
  renderParseSummary(parsed);
  if(rh)rh.innerHTML=roleHints(endpoints).map(x=>'<div class="serviceRoleHint">'+x+'</div>').join('');
  if(!endpoints.length){if(box)box.innerHTML='<div class="muted">Abhi tak koi recognized open endpoint nahi mila.</div>';if(q)q.textContent='Strict port list ya recognized scan output paste karo.';return}
  if(box)box.innerHTML=rows.map(x=>'<div class="serviceCard"><h3>'+esc(x.name)+' <span class="ports">'+x.hit.map(e=>'<span class="endpointPill '+(e.proto==='udp'?'udp ':'')+(e.state==='open|filtered'?'uncertain':'')+'">'+esc(endpointLabel(e))+'</span>').join('')+'</span></h3><div class="serviceAction"><b>Pehla pass</b><br>'+esc(x.first)+'</div><div class="manualTruth"><b>Manual sach</b><br>'+esc(x.truth)+'</div><div class="fallback"><b>Agar tools ki baat na mile</b><br>'+esc(x.fallback)+'</div><div class="row"><button class="btn" type="button" data-service-search="'+esc(x.query)+'">Reference search karo →</button></div></div>').join('')+
   (unknown.length?'<div class="serviceCard"><h3>Doosre endpoints <span class="ports">'+unknown.map(e=>'<span class="endpointPill '+(e.proto==='udp'?'udp ':'')+'">'+esc(endpointLabel(e))+'</span>').join('')+'</span></h3><div class="serviceAction">Protocol/product manually pehchano: banner, TLS, HTTP probe, product role aur access context. Jo product/service name dikha hai, usse search karo.</div><div class="fallback">Unknown port number ko seedha CVE se map mat karo.</div></div>':'');
  const lines=['SERVICE-FIRST PEHLA PASS','Is format me parse hua: '+parsed.mode,'Endpoints: '+endpoints.map(endpointLabel).join(', '),''];
  rows.forEach((x,i)=>lines.push((i+1)+'. '+x.name+' ['+x.hit.map(endpointLabel).join(', ')+']\n   '+x.first+'\n   Sach: '+x.truth+'\n   Fallback: '+x.fallback));
  if(unknown.length)lines.push('\nDoosre endpoints ['+unknown.map(endpointLabel).join(', ')+']\n   Protocol/product manually pehchano, phir evidence ke hisaab se route karo.');
  lines.push('\nRUKNE KI SHART: naya evidence → aage badho. Do decisive failures/naya evidence nahi → result record karo aur rotate karo.');
  if(q)q.textContent=lines.join('\n');
  box?.querySelectorAll('[data-service-search]').forEach(b=>b.addEventListener('click',()=>search(b.dataset.serviceSearch)))
 }
 function activeTargetPortsText(){
  try{const t=typeof activeTarget==='function'?activeTarget():null;if(!t||!Array.isArray(t.ports)||!t.ports.length)return'';
   return t.ports.filter(p=>p&&p.port&&p.state!=='closed').map(p=>String(p.port)+'/'+String(p.proto||'tcp')+' '+String(p.state||'open')+' '+String(p.service||'')+' '+[p.product,p.version,p.extra].filter(Boolean).join(' ')).join('\n')
  }catch(_){return''}
 }
 function loadActiveTargetPorts(){
  const txt=activeTargetPortsText();if(!txt){if(typeof toast==='function')toast('Active target ke paas imported service data nahi hai');return}
  const ta=$('serviceRouterInput');if(ta){ta.value=txt;ta.defaultValue=txt;render();if(typeof toast==='function')toast('Active target services load ho gayi hain')}
 }
 function saveParsedToTarget(){
  const parsed=parseServices($('serviceRouterInput')?.value||'');if(!parsed.endpoints.length){if(typeof toast==='function')toast('Save karne ke liye koi recognized endpoint nahi hai');return}
  let t=null;try{t=typeof activeTarget==='function'?activeTarget():null}catch(_){}
  if(!t){if(typeof toast==='function')toast('Pehle active target select/add karo');return}
  t.ports=Array.isArray(t.ports)?t.ports:[];
  for(const e of parsed.endpoints){
   const hit=t.ports.find(p=>+p.port===e.port&&String(p.proto||'tcp')===e.proto);
   if(hit){if(!hit.service&&e.service)hit.service=e.service;if(!hit.state||hit.state==='filtered')hit.state=e.state}
   else t.ports.push({port:e.port,proto:e.proto,state:e.state,service:e.service||'',product:'',version:'',extra:e.detail||''})
  }
  t.ports.sort((a,b)=>(+a.port)-(+b.port)||String(a.proto).localeCompare(String(b.proto)));t.updated=Date.now();
  try{if(typeof logEvent==='function')logEvent(t,'enum','Service Router ne '+parsed.endpoints.length+' parsed endpoint save kiye');if(typeof saveTargets==='function')saveTargets();if(typeof renderWorkspace==='function')renderWorkspace()}catch(_){}
  if(typeof toast==='function')toast('Merge ho gaye: '+parsed.endpoints.length+' endpoints active target me')
 }
 function score(){const PU=(typeof window!=='undefined'&&window.OSCP_POINT_UNITS)||{adSet:{max:40,local:10,proof:10,dc:20},standalone:{local:10,proof:10,full:20}};const ad=Number($('scoreAD')?.value||0),ss=[...document.querySelectorAll('.scoreStandalone')].map(x=>Number(x.value||0)),total=ad+ss.reduce((a,b)=>a+b,0),el=$('scoreSummary');if(!el)return;el.className='scoreSummary';const parts=[`AD ${ad}/${PU.adSet.max}`];ss.forEach((v,i)=>parts.push(`S${i+1} ${v}/${PU.standalone.full}`));let next='Har mila hua flag/evidence abhi bank karo.';const o=[];ss.forEach((v,i)=>{if(v===0)o.push(`S${i+1} local +${PU.standalone.local}`);if(v===10)o.push(`S${i+1} privesc +${PU.standalone.proof}`)});if(ad<PU.adSet.max)o.push(`AD me zyada se zyada +${PU.adSet.max-ad}`);if(o.length)next=`Sabse paas ke baaki point units: ${o.join(' · ')}`;el.innerHTML=`<div><b>${parts.join(' · ')}</b></div><div class="scoreBig" style="font-size:1rem">Raw planning total: ${total} (sirf planning ke liye, pass mark nahi hai)</div><div class="tiny" style="margin-top:6px">${esc(next)}</div><div class="tiny" style="margin-top:6px">Scaled scoring — raw totals sirf planning ke liye hain. 1 Dec 2026 se 400/500 par pass hota hai; har machine attempt karo aur raw kam lage tab bhi submit karo.</div>`}
 $('serviceRouterBuild')?.addEventListener('click',render);$('serviceRouterInput')?.addEventListener('input',()=>{clearTimeout(window.__oscpServiceTimer);window.__oscpServiceTimer=setTimeout(render,180)});$('serviceRouterCopy')?.addEventListener('click',async()=>{render();const txt=$('serviceFirstPassQueue')?.textContent||'';try{await navigator.clipboard.writeText(txt);toast('First-pass queue copy ho gayi')}catch(e){}});$('serviceRouterLoadTarget')?.addEventListener('click',loadActiveTargetPorts);$('serviceRouterSaveTarget')?.addEventListener('click',saveParsedToTarget);$('scoreAD')?.addEventListener('change',score);document.querySelectorAll('.scoreStandalone').forEach(x=>x.addEventListener('change',score));score();window.OSCP_SERVICE_ROUTER={parsePorts,parseServices,classify,render,score,loadActiveTargetPorts,saveParsedToTarget};try{if(typeof V16_SELF_TESTS!=='undefined')V16_SELF_TESTS.push(['Service router Nmap TCP/UDP parse karta hai',()=>{const r=parseServices('22/tcp open ssh\n53/udp open domain\n161/udp open|filtered snmp');return[r.endpoints.length===3&&r.endpoints.some(x=>x.port===53&&x.proto==='udp'),'count='+r.endpoints.length]}],['Service router unrelated numbers ignore karta hai',()=>{const p=parsePorts('Nmap scan report for 10.10.10.123\nHost is up (0.021s latency).\n22/tcp open ssh OpenSSH 8.9p1');return[p.length===1&&p[0]===22,p.join(',')]}],['Service router explicit list strict rehti hai',()=>{const p=parsePorts('22,80,445');return[p.join(',')==='22,80,445',p.join(',')]}],['Service router arbitrary numeric prose ko ports nahi maanta',()=>{const p=parsePorts('target 10.10.10.10 latency 21 ms version 8.9');return[p.length===0,p.join(',')||'koi nahi']}],['Service router SMB ko SSH se pehle rakhta hai',()=>{const r=classify([22,445]).map(x=>x.name);return[r[0]==='RPC/SMB',r.join(' > ')]}],['Service router unknown port ko CVE se map nahi karta',()=>{const r=classify([31337]);return[r.length===0,'unknown manual-identification path par rehta hai']}])}catch(e){}
})();
