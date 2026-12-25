// tmux shell-script tests, split out of tests/run-tests.mjs (roast #557).
//
// run-tests.mjs is the pure-Node suite: it must stay hermetic (no shell, no
// /tmp writes beyond its own temp dirs). These five tests really execute
// bash scripts (fix-tmux-prefix.sh, clipboard.sh, target.sh, install.sh),
// so they live here with a documented bash requirement. A failure here
// cannot hide the pure-Node results, and a machine without bash skips
// this suite instead of failing it.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let passed=0;
let assertions=0;
const failures=[];
const ok=(v,m='assertion failed')=>{assertions++;if(!v)throw new Error(m)};
const eq=(a,b)=>{assertions++;if(JSON.stringify(a)!==JSON.stringify(b))throw new Error('expected '+JSON.stringify(b)+' got '+JSON.stringify(a))};
function test(n,fn){try{fn();passed++;console.log('✓ '+n)}catch(e){failures.push([n,e.message]);console.log('✗ '+n+' — '+e.message)}}

const bash=spawnSync('bash',['--version'],{encoding:'utf8'});
if(bash.status!==0){
  // Roast #687 (Round 2): the skip must print a uniform `passed:` line so
  // run-all.mjs can report it as SKIPPED, separately from a pass.
  console.log('tmux-scripts passed: 0 (skipped: bash missing)');
  process.exit(0);
}

test('tmux Ctrl+A repair is idempotent, verifies live prefix, and is documented',()=>{
 const src=read('tmux/fix-tmux-prefix.sh');
 const doc=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
 const syntax=spawnSync('bash',['-n'],{input:src,encoding:'utf8'});
 ok(syntax.status===0,'prefix repair script must parse as Bash');
 for(const item of ['set-option -g prefix C-a','bind-key -T prefix C-a send-prefix',
  'tmux show-options -gv prefix','tmux list-keys -T prefix C-a'])ok(src.includes(item),'missing repair step: '+item);
 ok(src.includes('awk -v start=')&&src.includes("cat >> \"$conf\""),'repair must not append duplicate managed blocks');
 ok(doc.includes('fix-tmux-prefix.sh')&&doc.includes('tmux set-option -g prefix C-a'),'offline notes explain direct recovery and permanent install');

 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oscp-prefix-repair-'));
 try{
   const conf=path.join(tmp,'.tmux.conf');
   fs.writeFileSync(conf,'# original config\n');
   const run=()=>spawnSync('bash',['tmux/fix-tmux-prefix.sh'],{cwd:root,encoding:'utf8',env:{...process.env,HOME:tmp,TMUX:''}});
   const once=run();ok(once.status===0,'prefix helper first run: '+once.stderr);
   const twice=run();ok(twice.status===0,'prefix helper second run: '+twice.stderr);
   const output=fs.readFileSync(conf,'utf8');
   ok(output.startsWith('# original config\n'),'original config preserved');
   ok(output.split('# >>> OSCP Ctrl+A prefix override >>>').length===2,'one managed prefix block after two runs');
   ok(output.includes('set-option -g prefix C-a')&&output.includes('bind-key -T prefix C-a send-prefix'),'live prefix persisted');
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}

});
test('real tmux/clipboard.sh matches offline notes, loads as bash and has a fallback',()=>{
 const ref=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html')),script=read('tmux/clipboard.sh').trimEnd();
 const anchor=ref.indexOf('<h4>Script source — tmux/clipboard.sh (offline fallback)</h4>');
 const one=ref.indexOf('<pre class="ref-code"',anchor);
 const two=ref.indexOf('<pre class="ref-code"',ref.indexOf('</code></pre>',one));
 const a=ref.indexOf('<code class="language-bash">',two)+'<code class="language-bash">'.length;
 const b=ref.indexOf('</code></pre>',a);
 ok(anchor>=0&&a>=0&&b>a,'offline clipboard source displayed');
 const embedded=ref.slice(a,b).replaceAll('&amp;','&').replaceAll('&gt;','>').replaceAll('&lt;','<');
 ok(script===embedded,'offline clipboard helper matches repository exactly');
 ok(spawnSync('bash',['-n'],{input:script,encoding:'utf8'}).status===0,'clipboard.sh Bash syntax');
 for(const token of ['WAYLAND_DISPLAY','wl-copy','wl-paste','DISPLAY','xclip -selection clipboard -in','xclip -selection clipboard -out','copy|paste|check'])ok(script.includes(token),'missing '+token);
 ok(ref.includes('oscp-clipboard-test')&&ref.includes('tmux list-keys -T copy-mode-vi'),'clipboard diagnosis');
 const noDisplay=spawnSync('bash',['-c',script+'\n'],{input:'',encoding:'utf8',env:{PATH:'/usr/bin:/bin',HOME:'/tmp',WAYLAND_DISPLAY:'',DISPLAY:''}});
 ok(noDisplay.status===2,'reject missing action');
});
test('clipboard helper actually copies, restores the original clipboard, and falls back after Wayland failure',()=>{
 const script=read('tmux/clipboard.sh');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oscp-clipboard-regression-'));
 try{
  const bin=path.join(tmp,'bin'),store=path.join(tmp,'system-clipboard');
  fs.mkdirSync(bin);
  fs.writeFileSync(store,'previous clipboard\n');
  const fakeXclip=path.join(bin,'xclip');
  fs.writeFileSync(fakeXclip,'#!/usr/bin/env bash\nset -euo pipefail\nif [[ " $* " == *" -in "* ]]; then cat > "$OSCP_FAKE_CLIP"; elif [[ " $* " == *" -out "* ]]; then cat "$OSCP_FAKE_CLIP"; else exit 2; fi\n',{mode:0o755});
  for(const app of ['wl-copy','wl-paste']){
   fs.writeFileSync(path.join(bin,app),'#!/usr/bin/env bash\nexit 1\n',{mode:0o755});
  }
  const env={...process.env,PATH:bin+path.delimiter+process.env.PATH,HOME:tmp,DISPLAY:':123',WAYLAND_DISPLAY:'wayland-0',PREFIX:'/usr',TERMUX_VERSION:'',OSCP_FAKE_CLIP:store};
  const run=(action,input)=>spawnSync('bash',['tmux/clipboard.sh',action],{cwd:root,env,input,encoding:'utf8',timeout:10000});
  let a=run('copy','tmux selection\n\n');
  ok(a.status===0,'xclip must be used when broken wl-copy falls back: '+a.stderr);
  ok(fs.readFileSync(store,'utf8')==='tmux selection\n\n','copy must preserve trailing newlines');
  a=run('paste');
  ok(a.status===0&&a.stdout==='tmux selection\n\n','desktop paste must return copied text');
  a=run('check');
  ok(a.status===0&&a.stdout.includes('PASS: xclip'),'real clipboard roundtrip: '+a.stderr);
  ok(fs.readFileSync(store,'utf8')==='tmux selection\n\n','check must restore prior clipboard');
  a=spawnSync('bash',['tmux/clipboard.sh','check'],{cwd:root,env:{...env,DISPLAY:'',WAYLAND_DISPLAY:''},encoding:'utf8',timeout:10000});
  ok(a.status!==0&&a.stderr.includes('No local clipboard provider'),'headless failure must be diagnostic');
  ok(script.includes('termux-clipboard-set')&&script.includes('termux-clipboard-get'),'Android Termux API fallback available');
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('target.sh keeps multiple OSCP machine environments separate from the first pane',()=>{
 const html=(read('src/content/70-finish/11-reporting.html')+read('src/content/70-finish/13-appendices.html'));
 const anchor=html.indexOf('<h3>~/bin/target.sh');
 const codeStart=html.indexOf('<code class="language-bash">',anchor)+'<code class="language-bash">'.length;
 const codeEnd=html.indexOf('</code></pre>',codeStart);
 ok(anchor>=0&&codeStart>anchor&&codeEnd>codeStart,'target.sh source embedded in setup');
 const script=html.slice(codeStart,codeEnd).replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
 let out=spawnSync('bash',['-n'],{input:script,encoding:'utf8'});
 ok(out.status===0,'target.sh bash syntax: '+out.stderr);
 ok(script.includes('-e "IP=$ip"')&&script.includes('-e "DOMAIN=$domain"')&&script.includes('-e "DC=$dc"'),'all panes inherit per-session variables at creation');
 ok(!script.includes('tmux set-environment -t')&&!script.includes('tmux send-keys -t "$session:recon.0" "export IP='),'initial pane not patched after creation');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oscp-multi-test-'));
 try{
  const bin=path.join(tmp,'bin');fs.mkdirSync(bin);
  const trace=path.join(tmp,'tmux-commands.log');
  fs.writeFileSync(path.join(bin,'tmux'),'#!/usr/bin/env bash\nif [[ "$1" == "has-session" ]]; then exit 1; fi\nprintf "%s\\n" "$*" >> "$TRACE"\n',{mode:0o755});
  fs.writeFileSync(path.join(bin,'ip'),'#!/usr/bin/env bash\necho "2: tun0 inet 10.10.14.15/24 scope global tun0"\n',{mode:0o755});
  const env={...process.env,HOME:tmp,TRACE:trace,TMUX:'test-client',PATH:bin+':'+process.env.PATH};
  const run=args=>{const x=spawnSync('bash',['-s','--',...args],{input:script,encoding:'utf8',env});ok(x.status===0,'target '+args.join(' ')+': '+x.stderr+' '+x.stdout)};
  run(['10.10.10.5','--lport','4444']);
  run(['10.10.10.6','--lport','4445']);
  run(['WS01','--ip','10.10.10.101','--domain','corp.local','--dc','10.10.10.100']);
  run(['AD_set','--domain','corp.local','--dc','10.10.10.100']);
  const creations=fs.readFileSync(trace,'utf8').split('\n').filter(x=>x.startsWith('new-session '));
  ok(creations.length===4,'four distinct tmux sessions created, got '+creations.length);
  const each=(needle)=>creations.find(x=>x.includes(needle))||'';
  ok(each('oscp_10_10_10_5').includes('IP=10.10.10.5')&&each('oscp_10_10_10_5').includes('LPORT=4444'),'standalone A variables');
  ok(each('oscp_10_10_10_6').includes('IP=10.10.10.6')&&each('oscp_10_10_10_6').includes('LPORT=4445'),'standalone B variables');
  ok(each('oscp_WS01').includes('IP=10.10.10.101')&&each('oscp_WS01').includes('DOMAIN=corp.local')&&each('oscp_WS01').includes('DC=10.10.10.100'),'AD workstation variables');
  ok(each('oscp_AD_set').includes('IP= ')&&each('oscp_AD_set').includes('TARGET=AD_set'),'AD coordination has intentionally empty IP');
  ok(creations.every(x=>x.includes('LHOST=10.10.14.15')),'tun0 host IP initialized per session');
  ok(fs.existsSync(path.join(tmp,'oscp','10.10.10.5','loot'))&&fs.existsSync(path.join(tmp,'oscp','10.10.10.6','loot')),'independent target directories');
  ok(!fs.existsSync(path.join(tmp,'oscp','10.10.10.5','scans','nmap')),'Nmap directory created only by Nmap workflow');
  out=spawnSync('bash',['-s','--','WS99','--ip','10.10.10.999'],{input:script,encoding:'utf8',env});
  ok(out.status!==0,'invalid IPv4 must be rejected');
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('OSCP tmux installer is safe, idempotent and backs up previous config',()=>{
 const installer=read('tmux/install.sh');
 for(const p of ['tmux/install.sh','tmux/tmux.conf','tmux/tmux-theme.conf','tmux/tmux-mouse.conf','tmux/tmux-log.sh','tmux/tmux-start-log.sh','tmux/target.sh','tmux/clean-logs.sh','tmux/clipboard.sh']) {
   const script=read(p);
   if(p.endsWith('.sh'))ok(spawnSync('bash',['-n'],{input:script,encoding:'utf8'}).status===0,p+' bash syntax');
 }
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oscp-tmux-installer-'));
 try{
   fs.writeFileSync(path.join(tmp,'.tmux.conf'),'old personal config\n');
   const env={...process.env,HOME:tmp,TMUX:''};
   const install=()=>spawnSync('bash',['tmux/install.sh','--no-apt','--no-plugins'],{cwd:root,env,encoding:'utf8'});
   let result=install();
   ok(result.status===0,'installer failed: '+result.stderr);
   ok(fs.readFileSync(path.join(tmp,'.tmux.conf'),'utf8')===read('tmux/tmux.conf'),'installed full tmux config');
   ok(fs.readFileSync(path.join(tmp,'.tmux-theme.conf'),'utf8')===read('tmux/tmux-theme.conf'),'restored Night Ops theme');
   ok(fs.readFileSync(path.join(tmp,'bin','clipboard.sh'),'utf8')===read('tmux/clipboard.sh'),'installed clipboard helper');
   const backups=()=>fs.readdirSync(tmp).filter(f=>f.startsWith('.tmux.conf.backup-'));
   ok(backups().length===1&&fs.readFileSync(path.join(tmp,backups()[0]),'utf8')==='old personal config\n','original config backed up');
   result=install();
   ok(result.status===0&&backups().length===1,'re-install idempotence');
 } finally {fs.rmSync(tmp,{recursive:true,force:true})}
});

test('clean-logs.sh strips ANSI escapes into a clean copy and never touches originals (roast #689)',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oscp-clean-logs-'));
 try{
   const srcDir=path.join(tmp,'oscp','logs');
   fs.mkdirSync(srcDir,{recursive:true});
   fs.writeFileSync(path.join(srcDir,'session.log'),'\x1b[31mred\x1b[0m plain\nsecond line\n');
   fs.writeFileSync(path.join(srcDir,'notes.txt'),'\x1b[31mnot a log\n');
   const run=spawnSync('bash',['tmux/clean-logs.sh'],{cwd:root,env:{...process.env,HOME:tmp},encoding:'utf8'});
   ok(run.status===0,'clean-logs.sh failed: '+run.stderr);
   const cleaned=path.join(tmp,'oscp','logs-clean','session.log');
   ok(fs.existsSync(cleaned),'cleaned copy was not created');
   ok(fs.readFileSync(cleaned,'utf8')==='red plain\nsecond line\n','ANSI escapes were not stripped: '+JSON.stringify(fs.readFileSync(cleaned,'utf8')));
   ok(fs.readFileSync(path.join(srcDir,'session.log'),'utf8').includes('\x1b[31m'),'original log was modified');
   ok(!fs.existsSync(path.join(tmp,'oscp','logs-clean','notes.txt')),'non-.log files must be ignored');
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});

console.log('tmux-scripts passed: '+passed+' tests, '+assertions+' assertions'+(failures.length?' · '+failures.length+' FAILED':''));
process.exit(failures.length?1:0);
