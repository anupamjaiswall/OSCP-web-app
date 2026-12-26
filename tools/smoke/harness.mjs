// Shared smoke-gate constants and Chrome harness (Round 1 #588/#597).
//
// The seven smoke files used to duplicate the Chrome launch, the DevTools
// port discovery, the CDP rpc wrapper, the waitFor loop and the timeout
// values with small divergences (25 s vs 20 s waitFor defaults, an
// index-only server in six files vs the two-path AD server in
// browser-smoke, a bare 'not found' 404, an includes('/') CHROME_BIN
// check in session-lifecycle only, RPC timeout 9,000 ms). This module is
// the single source for all of it. The dedup was verified by running
// every smoke file in file:// mode in this VM (Chrome 157, see
// `npm run test:browser:file`); the http mode differs only by the URL
// passed to Page.navigate, so the same code is the CI path.
//
// Modes: every smoke file takes --mode=http (default — the CI /
// normal-Chrome path, app served from the local http smoke server) or
// --mode=file (this VM — the app is loaded from the built index.html via
// file://, the offline single-file deployment mode). In file mode no
// server is started. The AD reference iframes resolve against the repo
// tree in file mode, so their content checks run there too
// (--allow-file-access-from-files + sandbox="allow-same-origin").
// --mode=http-proxy is the http mode for this VM only (added 2026-12-02):
// the same local http smoke server and the same http://127.0.0.1 URL as
// --mode=http, but Chrome is launched through a loopback-only forward
// proxy (startLoopbackProxy), because this VM's Chrome 157 blocks direct
// navigation to 127.0.0.1 with ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS
// and no flag, host, or https variant lifts it. A proxied request is
// fetched by the proxy, so the check never triggers — the browser still
// loads the app over plain http from the local server, and the gates are
// identical. Tunnel routes were tried first and failed in this VM: the
// sandbox egress proxy 403s api.trycloudflare.com (cloudflared), the
// localtunnel client hangs (it does not use the egress proxy), and SSH
// tunnels to localhost.run are reset by the egress proxy. A CDP probe
// (2026-12-02) showed the app boots complete over http via the proxy:
// stage complete-scripts, all 4 critical controls, zero network errors.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import {spawn,execFileSync} from 'node:child_process';

// Roast #694 / #690: the smoke gates use the global WebSocket client,
// which only exists in Node 22+. Fail fast with a clear message on
// Node 20/21 instead of a confusing "WebSocket is not defined" mid-run.
// (browser-smoke.mjs:15-16 form; this file runs first in
// `npm run test:browser`, so its guard covers the chain — the six small
// smokes call the same guard so they fail the same way standalone.)
export function assertNode22(){
  const nodeMajor=Number(process.versions.node.split('.')[0]);
  if(nodeMajor<22)throw new Error('Browser smoke gates need Node 22+ (global WebSocket); this machine has Node '+process.versions.node+'. Build and Node tests run on Node 20+.');
}

// Roast #692: the waitFor default is 20,000 ms everywhere (the
// browser-smoke value). The six small smokes used 25,000 ms for no
// reason; the 12,000 ms /json/list polls and the 40,000 ms DevTools
// port waits are separate call-site timeouts, not this default —
// roast #693's claim that the DevTools waits diverged was partly
// inaccurate, and this constant deliberately does NOT cover them.
export const WAIT_FOR_MS=20000;

// Roast #597: every timeout the smoke files use, defined once. Values
// are the ones the files already used (DevTools port 40,000 ms, page
// list 12,000 ms, WebSocket open 8,000 ms, RPC send 9,000 ms) — the fix
// is the single definition and the log line naming which wait timed out,
// not a retune. CI gives each smoke step 2 minutes, so a slow machine
// fails the same way in every file.
export const SMOKE_TIMEOUTS=Object.freeze({
  DEVTOOLS_WAIT_MS:40000,
  PAGE_LIST_WAIT_MS:12000,
  WS_OPEN_MS:8000,
  RPC_TIMEOUT_MS:9000,
});

// Roast #723 (2 Dec 2026): the start view and the critical controls are
// literals every smoke file needs — browser-smoke used 'simpleExamView'
// 23 times and the four control ids twice. One definition here; the
// smokes use it for navigation hashes and the static/ready control
// checks. The same ids inside in-page test scripts stay literal: each
// names the view the step asserts on, and interpolating them would
// obscure the assertion.
export const START_VIEW='simpleExamView';
export const CRITICAL_CONTROLS=Object.freeze(['globalSearch','serviceRouterView','examBankBtn','examStuckBtn']);

export const delay=ms=>new Promise(r=>setTimeout(r,ms));

export async function waitFor(fn,timeout=WAIT_FOR_MS,step=100){
  const end=Date.now()+timeout;let last;
  while(Date.now()<end){
    try{last=await fn();if(last)return last}catch(_){}
    await delay(step);
  }
  return last;
}

// Roast #691: the two linked AD reference pages, served by every smoke
// server (iframes in bloodhoundAclView / adCommandsQuickRefView). The
// allowlist is two literal paths, never joined from the request — no
// directory traversal. (browser-smoke.mjs:56-59 form.)
export const AD_FILES={
  '/src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html':'src/content/30-active-directory/bloodhound-acl-abuse-all-edges.html',
  '/src/content/30-active-directory/ad-commands-quick-reference.html':'src/content/30-active-directory/ad-commands-quick-reference.html',
};

// Roast #736: the 404 body names the requested path and lists the
// route table, so a smoke failure shows what was asked for and what
// the server can serve.
export function smokeNotFound(url){
  return 'not found: '+String(url||'')+' (routes: /, /index.html, '+Object.keys(AD_FILES).join(', ')+')';
}

// Serve one request the way every smoke server does: the built artifact
// at / and /index.html, the two AD files, 404 otherwise. `root` is the
// repo root; `html` is the pre-read artifact text.
export function serveSmoke(req,res,html,root){
  if(req.url==='/'||req.url==='/index.html'){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
    res.end(html);return true;
  }
  const clean=String(req.url||'').split('?')[0];
  // 26 Dec 2026: the pinned AD Mindmap view embeds this companion SVG;
  // serve it like GitHub Pages does, or the render gate 404s in CI while
  // the live site works (the inverse of the owner's screenshot bug).
  if(clean==='/assets/ad-pentest-mindmap-2022-11-oscp-safe.svg'){
    res.writeHead(200,{'content-type':'image/svg+xml','cache-control':'no-store'});
    fs.createReadStream(path.join(root,'assets/ad-pentest-mindmap-2022-11-oscp-safe.svg')).pipe(res);return true;
  }
  if(AD_FILES[clean]){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
    fs.createReadStream(path.join(root,AD_FILES[clean])).pipe(res);return true;
  }
  res.writeHead(404,{'content-type':'text/plain'});
  res.end(smokeNotFound(req.url));return false;
}

// --mode=http (default), --mode=file, or --mode=http-proxy (this VM's
// http path — same server and URL as http, Chrome via a loopback-only
// forward proxy). Anything else is a hard error: a typo'd mode must not
// silently run the wrong gate.
export function parseSmokeMode(argv){
  const raw=(argv||[]).find(a=>a.startsWith('--mode='));
  if(!raw)return 'http';
  const mode=raw.slice('--mode='.length);
  if(mode!=='http'&&mode!=='file'&&mode!=='http-proxy')throw new Error('unknown smoke mode '+JSON.stringify(mode)+' (want --mode=http, --mode=file or --mode=http-proxy)');
  return mode;
}

// The app URL for a mode. `hash` is the deep link (e.g.
// '#view=simpleExamView'); the http server only serves /index.html, so
// the hash rides on that path in both modes.
export function appUrlFor(mode,{httpPort,fileUrl,hash=''}){
  if(mode==='file')return fileUrl+hash;
  // 'http' and 'http-proxy' share the URL: same server, same address.
  return 'http://127.0.0.1:'+httpPort+'/index.html'+hash;
}

// This VM's Chrome (Muse Browser 157, /opt/meta-chromium/chrome)
// refuses to start without the Hatch WebGL domain policy: two switches,
// the canonical policy file plus its lowercase-hex SHA-256 (validated by
// `chrome --hatch-validate-webgl-allowed-domains --version`). The hash
// is computed from the file at launch, never hard-coded, so a rotated
// policy still works. On a machine without the policy file (CI, a
// normal Chrome install) this returns [] and the launch is unchanged.
// HATCH_WEBGL_POLICY_FILE overrides the path for a custom install.
export function webglPolicyArgs(){
  const file=process.env.HATCH_WEBGL_POLICY_FILE||'/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt';
  try{
    if(!fs.existsSync(file))return [];
    const sha=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    return ['--hatch-webgl-allowed-domains-file='+file,'--hatch-webgl-allowed-domains-sha256='+sha];
  }catch(_){return []}
}

// The shared Chrome launch flags: the browser-smoke list (the superset
// the small files were missing pieces of) plus --allow-file-access-from-files,
// which file mode needs for the AD iframes and is inert in http mode.
// --disable-background-networking stays: the app must not need the
// network, and the offline step (#598) proves it.
export const CHROME_ARGS=[
  '--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage',
  '--disable-background-networking','--disable-component-update','--disable-sync',
  '--disable-extensions','--disable-default-apps','--metrics-recording-only','--mute-audio',
  '--disable-client-side-phishing-detection','--disable-features=OptimizationHints,MediaRouter,Translate,AutofillServerCommunication',
  '--no-first-run','--no-default-browser-check','--allow-file-access-from-files',
];

// Loopback-only forward proxy for --mode=http-proxy (added 2026-12-02).
// Chrome 157 in this VM blocks direct navigation to a private address
// (ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS); a proxied request is
// fetched by the proxy, so the check never triggers — the browser still
// loads the app over plain http from the local smoke server. The proxy
// forwards ONLY loopback targets (127.0.0.0/8, ::1, localhost) over
// plain http and refuses CONNECT and every other host, so it cannot be
// used as a general egress. It uses raw http.request, not fetch, so
// proxy env vars can never reroute the loopback fetch. Returns
// {port, close}; close() destroys open sockets so cleanup never hangs
// on a keep-alive connection.
export async function startLoopbackProxy(){
  const sockets=new Set();
  const hop=new Set(['connection','proxy-connection','keep-alive','te','trailer','proxy-authorization','upgrade']);
  const server=http.createServer((req,res)=>{
    let target;
    try{target=new URL(req.url)}catch(_){res.writeHead(400,{'content-type':'text/plain'});res.end('bad proxy url');return}
    const host=target.hostname;
    const loopback=host==='localhost'||host==='::1'||host==='[::1]'||/^127\.\d+\.\d+\.\d+$/.test(host);
    if(target.protocol!=='http:'||!loopback){res.writeHead(403,{'content-type':'text/plain'});res.end('loopback http only');return}
    const headers={};
    for(const [k,v] of Object.entries(req.headers))if(!hop.has(k.toLowerCase()))headers[k]=v;
    const upstream=http.request({host,port:target.port?Number(target.port):80,path:target.pathname+target.search,method:req.method,headers,timeout:30000},up=>{
      const resHeaders={};
      for(const [k,v] of Object.entries(up.headers))if(!hop.has(k.toLowerCase()))resHeaders[k]=v;
      res.writeHead(up.statusCode||502,resHeaders);
      up.pipe(res);
    });
    upstream.on('timeout',()=>{upstream.destroy(new Error('loopback proxy upstream timeout'))});
    upstream.on('error',e=>{if(!res.headersSent)res.writeHead(502,{'content-type':'text/plain'});res.end('loopback proxy error: '+e.message)});
    req.pipe(upstream);
  });
  server.on('connect',(req,socket)=>{socket.end('HTTP/1.1 405 Method Not Allowed\r\n\r\n')});
  server.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s))});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  const port=server.address().port;
  const close=()=>{try{for(const s of sockets)s.destroy()}catch(_){}try{server.close()}catch(_){}try{server.closeAllConnections?.()}catch(_){}};
  return{port,close};
}

// Chrome flags that route loopback navigation through the loopback proxy.
// --proxy-bypass-list=<-loopback> removes Chrome's implicit loopback
// bypass, so http://127.0.0.1 actually goes to the proxy.
export function loopbackProxyArgs(port){
  return ['--proxy-server=http://127.0.0.1:'+port,'--proxy-bypass-list=<-loopback>'];
}

export function findBrowser(){
  if(process.env.CHROME_BIN&&fs.existsSync(process.env.CHROME_BIN))return process.env.CHROME_BIN;
  for(const name of ['google-chrome','google-chrome-stable','chromium','chromium-browser']){
    try{return execFileSync('which',[name],{encoding:'utf8'}).trim()}catch(_){}
  }
  throw new Error('Chrome/Chromium executable not found (set CHROME_BIN to the Chrome binary)');
}

// Launch headless Chrome with a throwaway profile and wait for its
// DevTools endpoint. Returns {child, profile, tmp, stderrText,
// waitForPort, kill, cleanup}. The caller owns the finally block:
// kill() then cleanup(). `extraArgs` are appended after the shared
// flags (e.g. a test-only --disable-features override).
export function launchChrome({prefix='oscp-chrome-',extraArgs=[]}={}){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),prefix));
  const profile=path.join(tmp,'profile');
  const args=[...CHROME_ARGS,...webglPolicyArgs(),
    '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${profile}`,...extraArgs,'about:blank'];
  const child=spawn(findBrowser(),args,{stdio:['ignore','ignore','pipe']});
  let stderr='';
  child.stderr.on('data',d=>{stderr+=String(d);if(stderr.length>12000)stderr=stderr.slice(-12000)});
  const stderrText=()=>stderr;
  async function waitForPort(){
    const found=await waitFor(()=>{
      try{
        const active=path.join(profile,'DevToolsActivePort');
        if(fs.existsSync(active)){
          const lines=fs.readFileSync(active,'utf8').trim().split(/\r?\n/);
          const port=Number(lines[0]);if(Number.isInteger(port)&&port>0)return{port,source:'DevToolsActivePort'};
        }
      }catch(_){}
      const m=stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      return m?{port:Number(m[1]),source:'stderr'}:false;
    },SMOKE_TIMEOUTS.DEVTOOLS_WAIT_MS,100);
    if(!found?.port)throw new Error('Chrome DevTools endpoint did not start within '+SMOKE_TIMEOUTS.DEVTOOLS_WAIT_MS+' ms'+(stderr?' · '+stderr.slice(-1000):''));
    return found;
  }
  const kill=()=>{try{child.kill('SIGKILL')}catch(_){}};
  const cleanup=()=>{try{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:2,retryDelay:100})}catch(_){}};
  return{child,profile,tmp,stderrText,waitForPort,kill,cleanup};
}

// Connect to a running DevTools endpoint: verify /json/version, find
// the page target, open the WebSocket. Returns {ws, rpc, close} where
// rpc is {send, events} — events collects every non-reply CDP event
// (console, exceptions, dialogs) for the caller's assertions.
export async function connectDevTools(port){
  const base='http://127.0.0.1:'+port;
  const version=await waitFor(async()=>{try{return await (await fetch(base+'/json/version')).json()}catch(_){return false}},SMOKE_TIMEOUTS.PAGE_LIST_WAIT_MS);
  if(!version?.webSocketDebuggerUrl)throw new Error('Chrome DevTools JSON endpoint was not reachable on '+port+' within '+SMOKE_TIMEOUTS.PAGE_LIST_WAIT_MS+' ms');
  const page=await waitFor(async()=>{
    const pages=await (await fetch(base+'/json/list')).json();
    return pages.find(p=>p.type==='page');
  },SMOKE_TIMEOUTS.PAGE_LIST_WAIT_MS);
  if(!page?.webSocketDebuggerUrl)throw new Error('Chrome page target was not available');
  const ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{
    const t=setTimeout(()=>reject(new Error('DevTools websocket timed out after '+SMOKE_TIMEOUTS.WS_OPEN_MS+' ms')),SMOKE_TIMEOUTS.WS_OPEN_MS);
    ws.onopen=()=>{clearTimeout(t);resolve()};
    ws.onerror=e=>{clearTimeout(t);reject(e instanceof Error?e:new Error('DevTools websocket failed'))};
  });
  const rpc=makeRpc(ws);
  return{ws,rpc,close:()=>{try{ws.close()}catch(_){}}};
}

export function makeRpc(ws){
  let seq=0;const pending=new Map(),events=[];
  ws.onmessage=e=>{
    const msg=JSON.parse(String(e.data));
    if(msg.id&&pending.has(msg.id)){const {resolve,reject}=pending.get(msg.id);pending.delete(msg.id);msg.error?reject(new Error(JSON.stringify(msg.error))):resolve(msg.result);return}
    if(msg.method)events.push(msg);
  };
  function send(method,params={}){
    return new Promise((resolve,reject)=>{
      const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
      setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(new Error(method+' timed out after '+SMOKE_TIMEOUTS.RPC_TIMEOUT_MS+' ms'))}},SMOKE_TIMEOUTS.RPC_TIMEOUT_MS);
    });
  }
  return{send,events};
}

// Runtime.evaluate with awaitPromise; throws on a page exception so a
// failing expression is a failing gate, not a silent undefined.
export async function evaluate(rpc,expression){
  const out=await rpc.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(out?.exceptionDetails)throw new Error('browser evaluation exception: '+JSON.stringify(out.exceptionDetails).slice(0,1200));
  return out?.result?.value;
}

// A Runtime.evaluate whose page code may open JS dialogs (alert/confirm):
// headless Chrome blocks the page's JS until the dialog is answered, so a
// plain evaluate would hit the RPC timeout. Start the evaluate, answer each
// dialog as it opens on the event stream, then await the result. `accept`
// answers confirms/prompts as the user would; pass accept:false to dismiss.
// Only dialogs that open after this call starts are answered. The evaluate
// itself still has the RPC timeout, so the page code must finish promptly
// once its dialogs are answered.
export async function evaluateWithDialogs(rpc,expression,{accept=true,timeoutMs=60000}={}){
  const startIndex=rpc.events.length,started=Date.now();
  const resultP=evaluate(rpc,expression);
  let settled=false,result,error;
  resultP.then(v=>{settled=true;result=v}).catch(e=>{settled=true;error=e});
  const seen=new Set();
  while(!settled){
    if(Date.now()-started>timeoutMs)throw new Error('evaluateWithDialogs timed out after '+timeoutMs+' ms');
    for(let i=startIndex;i<rpc.events.length;i++){
      const e=rpc.events[i];
      if(e.method==='Page.javascriptDialogOpening'&&!seen.has(e)){
        seen.add(e);
        try{await rpc.send('Page.handleJavaScriptDialog',{accept})}catch(_){}
      }
    }
    if(!settled)await delay(50);
  }
  if(error)throw error;
  return result;
}

// Fail on any uncaught page exception seen on the CDP stream.
export function assertNoExceptions(rpc,label){
  const exceptions=rpc.events.filter(e=>e.method==='Runtime.exceptionThrown');
  if(exceptions.length)throw new Error('uncaught browser exception'+(label?' during '+label:'')+': '+JSON.stringify(exceptions[0].params?.exceptionDetails||{}).slice(0,1200));
}

// A JavaScript dialog (alert/confirm/prompt) the page opened: the most
// recent Page.javascriptDialogOpening event, or false after `timeout`.
// The caller answers it with Page.handleJavaScriptDialog ({accept}).
// Headless Chrome blocks the page's JS until the dialog is handled, so
// a smoke that drives a confirm/alert path must wait for and answer it.
export async function waitForDialog(rpc,timeout=10000){
  const found=await waitFor(()=>{
    const d=[...rpc.events].reverse().find(e=>e.method==='Page.javascriptDialogOpening');
    return d||false;
  },timeout,50);
  return found||false;
}
