// Parity gate for the Hinglish overlay (src-hinglish/ vs src/).
// Translation may change human prose only. This gate proves, per file:
//  HTML: identical tag sequence; identical id/class/data-*/href/src/style and
//        other logic-bearing attributes; identical <pre>/<code>/<textarea>/
//        <style> raw contents (commands byte-exact); <script> blocks differ
//        only inside string literals (JS skeleton identical).
//  JS:   parses; skeleton (code with comments removed and string/template
//        static text placeholdered, template expressions retained) identical;
//        same literal count/quote sequence; regex literals identical.
//  JSON: same structure/keys/non-strings; tooling command/id fields exact.
// Exit 1 with a per-file report on any mismatch. Usage:
//   node tools/check/hinglish-parity.mjs [relative/path ...]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const TRANSLATABLE_ATTRS=new Set(['title','placeholder','aria-label','alt','lang','content']);
let failures=0,checked=0;
const fail=(file,msg)=>{failures++;console.log('FAIL '+file+': '+msg)};

// --- JS skeleton scanner -------------------------------------------------
// Returns {skeleton, literals:[quote...], regexes:[...]}. String and
// template-static contents become §; template ${ } expressions are kept
// (recursively skeletonised by the same scanner states).
function jsSkeleton(src){
  let out='',i=0;const n=src.length;const literals=[],regexes=[];
  let state='code';const tplStack=[];let prevSig='',word='',regexClass=false;
  const isRegexAllowed=p=>!p||/[({,=:[!&|?{};+\-*%<>^~]/.test(p)||/^(return|typeof|case|delete|void|in|of|new|instanceof|throw|else|do|await|yield)$/.test(p);
  const pushPrev=ch=>{if(/[A-Za-z0-9_$]/.test(ch)){word+=ch;return}if(word){prevSig=word;word=''}if(!/\s/.test(ch))prevSig=ch};
  while(i<n){
    const c=src[i],next=src[i+1];
    if(state==='lineComment'){if(c==='\n'){state='code';out+='\n'}i++;continue}
    if(state==='blockComment'){if(c==='*'&&next==='/'){state='code';i+=2;continue}i++;continue}
    if(state==='sq'||state==='dq'){
      const q=state==='sq'?"'":'"';
      if(c==='\\'){i+=2;continue}
      if(c===q){state='code';out+='§'}
      i++;continue;
    }
    if(state==='regex'){
      if(c==='\\'){regexes[regexes.length-1]+=c+(next||'');i+=2;continue}
      regexes[regexes.length-1]+=c;
      if(c==='[')regexClass=true;
      if(c===']')regexClass=false;
      if(c==='\n'){state='code';out+='§';i++;continue}
      if(c==='/'&&!regexClass){state='code';out+='§'}
      i++;continue;
    }
    if(state==='tpl'){
      if(c==='\\'){i+=2;continue}
      if(c==='`'){state='code';out+='§';i++;continue}
      if(c==='$'&&next==='{'){out+='${';tplStack.push(0);state='code';i+=2;continue}
      i++;continue;
    }
    // code
    if(c==='/'&&next==='/'){state='lineComment';i+=2;continue}
    if(c==='/'&&next==='*'){state='blockComment';i+=2;continue}
    if(c==="'"||c==='"'){state=c==="'"?'sq':'dq';literals.push(c);out+=c;pushPrev(c);i++;continue}
    if(c==='`'){state='tpl';literals.push('`');out+=c;pushPrev(c);i++;continue}
    if(c==='/'&&isRegexAllowed(word||prevSig)){state='regex';regexClass=false;regexes.push('/');out+='/';pushPrev(c);i++;continue}
    if(c==='{'&&tplStack.length)tplStack[tplStack.length-1]++;
    if(c==='}'&&tplStack.length){
      if(tplStack[tplStack.length-1]===0){tplStack.pop();out+='}';state='tpl';pushPrev(c);i++;continue}
      tplStack[tplStack.length-1]--;
    }
    out+=c;pushPrev(c);i++;
  }
  return{skeleton:out.replace(/\s+/g,' ').trim(),literals,regexes};
}
// Deliberate regex changes: guards that match UI text must match the
// Hinglish text too. Each entry maps English regex source -> Hinglish
// regex source for one file; anything else must stay identical.
const ALLOWED_REGEX_CHANGES={
  'features/recovery/recovery-status.js':[['/loading/','/(loading|load ho raha)/']],
  'app/core-app.js':[['/loading/','/(loading|load ho raha)/']],
  'features/access-truth/handoff-access-truth.js':[['/too large/','/bahut bada/']],
  'features/import-safety/import-safety.js':[['/decrypt|operation|auth|wrong passphrase|corrupt/','/decrypt|operation|auth|wrong passphrase|corrupt|passphrase galat|kharab/']],
};
function checkJs(file,en,hi){
  for(const[label,src]of[['english',en],['hinglish',hi]]){
    try{new vm.Script(src,{filename:file})}catch(e){fail(file,label+' JS does not parse: '+e.message);return}
  }
  const a=jsSkeleton(en),b=jsSkeleton(hi);
  if(a.skeleton!==b.skeleton){
    let k=0;while(k<Math.min(a.skeleton.length,b.skeleton.length)&&a.skeleton[k]===b.skeleton[k])k++;
    fail(file,'JS skeleton differs at '+k+': EN …'+a.skeleton.slice(Math.max(0,k-60),k+60)+'… vs HI …'+b.skeleton.slice(Math.max(0,k-60),k+60)+'…');
  }
  if(JSON.stringify(a.literals)!==JSON.stringify(b.literals))fail(file,'JS literal count/quote sequence differs ('+a.literals.length+' vs '+b.literals.length+')');
  const allowed=ALLOWED_REGEX_CHANGES[file]||[];
  const normB=b.regexes.map(r=>{const pair=allowed.find(([,hi])=>hi===r);return pair?pair[0]:r});
  if(JSON.stringify(a.regexes)!==JSON.stringify(normB))fail(file,'JS regex literals differ');
}
// --- HTML ----------------------------------------------------------------
function htmlParts(src){
  const tags=[],attrs=[],raw={pre:[],code:[],textarea:[],style:[],script:[]};
  const re=/<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?([a-zA-Z][\w-]*)((?:\s+[^<>]*?)?)\s*\/?>/g;
  let m;
  while((m=re.exec(src))){
    if(!m[1])continue;
    const closing=m[0].startsWith('</');
    tags.push((closing?'/':'')+m[1].toLowerCase());
    if(!closing&&m[2]){
      const am=/([\w:-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g;let a;
      while((a=am.exec(m[2]))){
        const name=a[1].toLowerCase();
        // Sole intentional href difference: the cross-language links
        // (English app -> hinglish.html, Hinglish app -> index.html).
        if(name==='href'&&(a[2]==='"hinglish.html"'||a[2]==='"index.html"'))attrs.push(m[1].toLowerCase()+'@href="CROSS-LANGUAGE"');
        else if(!TRANSLATABLE_ATTRS.has(name))attrs.push(m[1].toLowerCase()+'@'+name+'='+(a[2]||''));
        else attrs.push(m[1].toLowerCase()+'@'+name);
      }
    }
  }
  for(const tag of Object.keys(raw)){
    const r=new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)</'+tag+'>','gi');let x;
    while((x=r.exec(src)))raw[tag].push(x[1]);
  }
  return{tags,attrs,raw};
}
function checkHtml(file,en,hi){
  const a=htmlParts(en),b=htmlParts(hi);
  if(JSON.stringify(a.tags)!==JSON.stringify(b.tags)){
    let k=0;while(k<Math.min(a.tags.length,b.tags.length)&&a.tags[k]===b.tags[k])k++;
    fail(file,'tag sequence differs at '+k+' ('+a.tags.length+' vs '+b.tags.length+'): EN '+a.tags.slice(k,k+5)+' vs HI '+b.tags.slice(k,k+5));
  }
  if(JSON.stringify(a.attrs)!==JSON.stringify(b.attrs)){
    let k=0;while(k<Math.min(a.attrs.length,b.attrs.length)&&a.attrs[k]===b.attrs[k])k++;
    fail(file,'logic attributes differ at '+k+': EN '+a.attrs[k]+' vs HI '+b.attrs[k]);
  }
  for(const tag of['textarea','style']){
    if(JSON.stringify(a.raw[tag])!==JSON.stringify(b.raw[tag]))fail(file,'<'+tag+'> contents differ — must be byte-exact');
  }
  // <pre>/<code>: commands byte-exact, but comment text and pure-prose
  // checklist/diagram lines may be translated (11 Dec 2026 second pass).
  // A differing line is allowed only when (a) the code prefix before a
  // comment marker (#, //, REM) is identical, or (b) the English line is
  // pure prose: no code punctuation, flags, paths, or command words.
  const stripTags=x=>x.replace(/<[^>]+>/g,'');
  const commentPrefix=line=>{
    const m=line.match(/^(.*?)(\s#|\s\/\/|\sREM\s|::\s)/);
    return m?m[1]+m[2]:null;
  };
  const isProse=line=>{
    const t=line.trim();
    if(!t)return true;
    if(/^[#\/\*]/.test(t)||/^REM\b/i.test(t)||/^--\s/.test(t)||/^::/.test(t))return true; // comment-only line
    if(/[$\\`{}<>]/.test(t))return false;
    if(/\S=\S/.test(t))return false; // assignment / key=value, not spaced prose "a = b"
    if(/\s--?[a-zA-Z]/.test(t)&&t.split(/\s+/).length<4)return false; // flags (a --help mention inside a sentence is prose)
    // Slash only as prose alternation (AI/LLM, IP/hostname), never a path.
    for(const tok of t.split(/\s+/)){
      if(tok==='/')continue; // spaced prose alternation: "file-read / command"
      if(tok.includes('/')&&!/^[A-Za-z0-9][A-Za-z0-9-]*(\/[A-Za-z0-9][A-Za-z0-9-]*)+[.,:;)?\]]*$/.test(tok.replace(/^[([\]"']+/,'')))return false;
      if(tok.includes('/')&&tok.includes('.'))return false;
    }
    if(/;/.test(t)&&t.split(/\s+/).length<5)return false;
    if(/^(sudo|nmap|ssh|curl|wget|nc|ncat|python3?|powershell|cmd|net|reg|sc|whoami|id|ls|cat|grep|find|export|set|echo|printf|chmod|chown|mount|systemctl|service|impacket|bloodhound|certipy|rubeus|mimikatz|nxc|netexec|smbclient|rpcclient|ldapsearch|kerbrute|hashcat|john|hydra|gobuster|ffuf|dirb|nikto|sqlmap|msfconsole|msfvenom|ligolo|chisel|socat|proxychains|evil-winrm|psexec|wmiexec|secretsdump|getuserspns|getnpusers|ticketer|bloodyad|dacledit|owneredit|addcomputer|rbcd|finddelegation|getst|klist|kinit|runas|cmdkey|vaultcmd|wmic|qwinsta|query|tasklist|systeminfo|ipconfig|ifconfig|ip|ss|netstat|ps|env|history|crontab|at|schtasks|regedit|gpupdate|gpresult|nltest|dsquery|dsacls|setspn|ksetup|certutil|bitsadmin|forfiles|vssadmin|bcdedit|dism|sfc|chkdsk|ping|tracert|nslookup|dig|host|arp|route|iptables|ufw|firewall-cmd|getcap|getfacl|namei|lsblk|blkid|fdisk|parted|docker|kubectl|aws|az|gcloud|git|tar|zip|unzip|7z|base64|xxd|strings|file|stat|touch|mkdir|rm|cp|mv|ln|dd|openssl|keytool|java|php|ruby|perl|node|npm|addtype|addhandler|sethandler|filesmatch|allowoverride|import|from|def|class|return|function|var|let|const)\b/i.test(t))return false;
    if(/^(if|for|while|done|fi|then|else|elif|esac|case)\b/i.test(t)&&t.split(/\s+/).length<3)return false;
    const words=t.match(/[A-Za-z]{2,}/g)||[];
    return words.length>=1;
  };
  for(const tag of['pre','code']){
    if(a.raw[tag].length!==b.raw[tag].length){fail(file,'<'+tag+'> block count differs');continue}
    a.raw[tag].forEach((block,i)=>{
      const enLines=stripTags(block).split('\n'),hiLines=stripTags(b.raw[tag][i]).split('\n');
      if(enLines.length!==hiLines.length){fail(file,'<'+tag+'> block '+i+' line count differs ('+enLines.length+' vs '+hiLines.length+')');return}
      enLines.forEach((enLine,j)=>{
        const hiLine=hiLines[j];
        if(enLine===hiLine)return;
        const enPre=commentPrefix(enLine),hiPre=commentPrefix(hiLine);
        if(enPre!==null&&enPre===hiPre)return;
        if(isProse(enLine)&&isProse(hiLine))return;
        fail(file,'<'+tag+'> block '+i+' line '+(j+1)+' changed beyond comment/prose: EN '+JSON.stringify(enLine.slice(0,120))+' vs HI '+JSON.stringify(hiLine.slice(0,120)));
      });
    });
  }
  if(a.raw.script.length!==b.raw.script.length)fail(file,'script block count differs');
  else a.raw.script.forEach((s,i)=>checkJs(file+' <script#'+i+'>',s,b.raw.script[i]));
}
// --- JSON ------------------------------------------------------------------
function checkJson(file,en,hi){
  let a,b;
  try{a=JSON.parse(en);b=JSON.parse(hi)}catch(e){fail(file,'JSON parse: '+e.message);return}
  const walk=(x,y,p)=>{
    if(Array.isArray(x)){if(!Array.isArray(y)||x.length!==y.length){fail(file,'JSON array differs at '+p);return}x.forEach((v,i)=>walk(v,y[i],p+'['+i+']'));return}
    if(x&&typeof x==='object'){
      if(!y||typeof y!=='object'||JSON.stringify(Object.keys(x))!==JSON.stringify(Object.keys(y))){fail(file,'JSON keys differ at '+p);return}
      for(const k of Object.keys(x)){
        if(['id','name','category','tier','command'].includes(k)&&x[k]!==y[k])fail(file,'JSON exact field '+p+'.'+k+' changed');
        walk(x[k],y[k],p+'.'+k);
      }
      return;
    }
    if(typeof x!=='string'&&x!==y)fail(file,'JSON non-string differs at '+p);
  };
  walk(a,b,'$');
}
// --- main --------------------------------------------------------------------
function walk(dir,base,out){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const p=path.join(dir,e.name);
    if(e.isDirectory())walk(p,base,out);
    else out.push(path.relative(base,p));
  }
  return out;
}
const only=process.argv.slice(2);
const overlayRoot=path.join(root,'src-hinglish');
const files=only.length?only:walk(overlayRoot,overlayRoot,[]).sort();
for(const rel of files){
  const hiPath=path.join(overlayRoot,rel),enPath=path.join(root,'src',rel);
  if(!fs.existsSync(hiPath)){fail(rel,'overlay file missing');continue}
  if(!fs.existsSync(enPath)){fail(rel,'no English counterpart');continue}
  checked++;
  const en=fs.readFileSync(enPath,'utf8'),hi=fs.readFileSync(hiPath,'utf8');
  if(rel.endsWith('.html'))checkHtml(rel,en,hi);
  else if(rel.endsWith('.js'))checkJs(rel,en,hi);
  else if(rel.endsWith('.json'))checkJson(rel,en,hi);
  else if(en!==hi)fail(rel,'non-text overlay file differs from English source');
}
console.log('hinglish-parity: '+checked+' files checked, '+failures+' failure(s)');
process.exit(failures?1:0);
