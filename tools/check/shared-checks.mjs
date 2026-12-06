// Shared checker constants (Round 2 #654/#655).
//
// Two checkers used to enforce DIFFERENT rules for the same property:
// validate.mjs banned document./window./localStorage/sessionStorage/
// navigator./addEventListener in TWO pure cores, while audit.mjs banned
// only document/localStorage in ONE of them; and the two tag-balance
// lists (audit: details/pre/code, validate: div/table/section/article/
// ul/ol/li/span/summary) overlapped partially and neither covered
// p/a/button/h2/tr/td. One list, one file, both checkers read it.
export const PURE_CORE_FILES=[
  'src/features/search/search-core.js',
  'src/features/service-router/service-router-core.js',
];
// Round 2 #637: disciplined `.innerHTML =` / `.innerHTML +=` counter.
// The old raw-regex count (/\.innerHTML\s*\+?=/g) counted the string inside
// a string literal, comment or regex literal exactly the same as a real
// assignment. This scanner walks the source once, skipping line/block
// comments, single/double-quoted strings, template-literal text and regex
// literals (heuristic: a `/` opens a regex when the previous significant
// token can precede an expression), and counts assignments in code —
// including `${...}` expressions inside template literals. Verified
// 1 Dec 2026: disciplined count 174 across load-order JS, equal to the raw
// count, so the 174 ceiling in quality.json is a true count, not an
// inflated one. The ceiling itself is unchanged.
export function countInnerHTMLAssignments(src){
  const REGEX_AFTER=new Set(['return','typeof','case','delete','void','in','of','new','throw','yield','await','else','do']);
  let n=0,i=0;const L=src.length;
  const tplStack=[];
  let mode='code';
  let lastSig='',lastWord='';
  const noteChar=c=>{if(/\s/.test(c))return;lastSig=c;if(/[A-Za-z0-9_$]/.test(c))lastWord+=c;else lastWord='';};
  while(i<L){
    const c=src[i],d=src[i+1];
    if(mode==='line'){if(c==='\n')mode='code';i++;continue;}
    if(mode==='block'){if(c==='*'&&d==='/'){mode='code';i+=2;continue;}i++;continue;}
    if(mode==='sq'){if(c==='\\'){i+=2;continue;}if(c==="'")mode='code';i++;continue;}
    if(mode==='dq'){if(c==='\\'){i+=2;continue;}if(c==='"')mode='code';i++;continue;}
    if(mode==='tpl'){
      if(c==='\\'){i+=2;continue;}
      if(c==='`'){mode='code';i++;continue;}
      if(c==='$'&&d==='{'){tplStack.push(1);mode='code';i+=2;continue;}
      i++;continue;
    }
    if(c==='/'&&d==='/'){mode='line';i+=2;continue;}
    if(c==='/'&&d==='*'){mode='block';i+=2;continue;}
    if(c==="'"){mode='sq';noteChar(c);i++;continue;}
    if(c==='"'){mode='dq';noteChar(c);i++;continue;}
    if(c==='`'){mode='tpl';noteChar(c);i++;continue;}
    if(c==='/'){
      const regexOk=!lastSig||'([=,!&|?{};:+-*%<>^~'.includes(lastSig)||REGEX_AFTER.has(lastWord);
      if(regexOk){
        i++;let inClass=false;
        while(i<L){const x=src[i];if(x==='\\'){i+=2;continue;}if(x==='[')inClass=true;else if(x===']')inClass=false;else if(x==='/'&&!inClass){i++;break;}else if(x==='\n')break;i++;}
        while(i<L&&/[a-z]/i.test(src[i]))i++;
        lastSig='/';lastWord='';continue;
      }
      noteChar(c);i++;continue;
    }
    if(c==='{'&&tplStack.length){tplStack[tplStack.length-1]++;noteChar(c);i++;continue;}
    if(c==='}'&&tplStack.length){tplStack[tplStack.length-1]--;if(tplStack[tplStack.length-1]===0){tplStack.pop();mode='tpl';}noteChar(c);i++;continue;}
    if(c==='.'&&src.slice(i,i+10)==='.innerHTML'){
      const m=/^\.innerHTML\s*\+?=/.exec(src.slice(i));
      if(m){n++;i+=m[0].length;lastSig='=';lastWord='';continue;}
    }
    noteChar(c);i++;
  }
  return n;
}
// competitive-core.js is deliberately NOT in this list — despite the name
// it touches document/localStorage/window (attempt ledger UI). See
// validate.mjs roast #629 for the full reasoning.
export const PURE_CORE_TOKENS=['document.','window.','localStorage','sessionStorage','navigator.','addEventListener'];
export const TAG_BALANCE_LIST=['div','table','section','article','ul','ol','li','span','summary','details','pre','code','p','a','button','h2','tr','td'];
