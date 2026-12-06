// Deterministic offline minifier — whitespace/comments only, no renaming,
// no reordering, no behaviour change (roast #42).
//
// What it does:
//   JS:  strip /* */ block comments and // line comments, drop blank lines,
//        strip trailing whitespace and leading indentation on code lines,
//        and (Nov 2026 size cut) drop mid-line spaces that the scanner
//        proves grammatically unnecessary — see the space-run branch for
//        the keep-rules (word/word, `/`-adjacent, `+`/`-` merging, `.`).
//   CSS: strip /* */ comments, join rules (newlines dropped) and strip
//        spaces around : ; { } , — selector/value spaces are kept, and
//        calc() keeps its required spaces around + / - (never stripped).
//   HTML (minifyHtml): collapse whitespace runs outside <pre>/<textarea>/
//        <script>/<style> to one space and drop whitespace-only text nodes
//        between tags except inline-meets-inline; rendering-identical.
//
// What it deliberately does NOT do (and why it is safe):
//   - It never touches anything inside a string literal, a template literal,
//     or a regex literal. The scanner tracks those states explicitly, so
//     `//` inside a URL/regex, `/*` inside a template literal, and
//     indentation inside a template literal (which is string content) are
//     all preserved byte-for-byte.
//   - It never removes newlines (ASI-sensitive) and never collapses
//     spaces inside a line beyond leading/trailing whitespace.
//   - It never renames identifiers, so load-order / global wiring is
//     untouched.
//
// Measured saving on the V34.80 source (29 Nov 2026, before the AD cheat
// sheet): JS ~13.7 KB, CSS ~5.1 KB, ~18.8 KB total. The exact saving is
// re-measured by tests/minify.mjs (aggregate over the load-order JS and
// style-order CSS), not by this comment.
// Round 2 update (30 Nov 2026, end of day): measured aggregate saving is
// 91,219 bytes (1,164,144 → 1,072,925 source→minified over load-order JS +
// style-order CSS); the stale ~18.8 KB figure above is the pre-AD-cheat-sheet
// baseline and is kept only as history — tests/minify.mjs asserts the saving is
// at least 10 KB and at least 5% of the corpus (roast #709/#733).
//
// Determinism: pure function of the input string; same input, same output.

function minifyJs(source){
  let out='';
  let i=0;
  const n=source.length;
  // Scanner states: code | sq | dq | tpl | regex | lineComment | blockComment.
  // Template literals nest code via ${ ... }; tplStack tracks brace depth.
  let state='code';
  let tplStack=[]; // each entry: brace depth inside ${ } for that template
  let atLineStart=true;
  const isRegexAllowed=(prev)=>{
    // A '/' starts a regex when the previous significant character cannot
    // end an expression, or the previous word is a keyword that takes an
    // expression (return, typeof, case, ...).
    if(!prev) return true;
    if(/[({,=:[!&|?{};+\-*%<>^~]/.test(prev)) return true;
    return /^(return|typeof|case|delete|void|in|of|new|instanceof|throw|else|do|await|yield)$/.test(prev);
  };
  let prevSig=''; // last significant (non-whitespace, non-comment) char/word in code
  let word='';
  const pushPrev=(ch)=>{
    if(/[A-Za-z0-9_$]/.test(ch)){word+=ch;return}
    if(word){prevSig=word;word=''}
    if(!/\s/.test(ch))prevSig=ch;
  };
  while(i<n){
    const c=source[i];
    const next=source[i+1];
    if(state==='lineComment'){
      if(c==='\n'){state='code';out+='\n';atLineStart=true}
      i++;continue;
    }
    if(state==='blockComment'){
      if(c==='*'&&next==='/'){state='code';i+=2;continue}
      i++;continue;
    }
    if(state==='sq'||state==='dq'){
      const q=state==='sq'?"'":'"';
      out+=c;
      if(c==='\\'&&i+1<n){out+=source[i+1];i+=2;continue}
      if(c===q)state='code';
      i++;continue;
    }
    if(state==='regex'){
      out+=c;
      if(c==='\\'&&i+1<n){out+=source[i+1];i+=2;continue}
      if(c==='\n'){state='code';i++;continue} // unterminated; bail to code
      if(c==='/')state='code';
      i++;continue;
    }
    if(state==='tpl'){
      out+=c;
      if(c==='\\'&&i+1<n){out+=source[i+1];i+=2;continue}
      if(c==='`'){state='code';i++;continue}
      if(c==='$'&&next==='{'){out+='{';tplStack.push(0);state='code';i+=2;atLineStart=false;continue}
      i++;continue;
    }
    // state === 'code'
    // Roast #626 (Round 2, verified 30 Nov 2026): `//` inside a template
    // ${ } is a line comment in real JS too — `const s=`x ${a//b} y`;` is
    // itself a SyntaxError ("Missing } in template expression"), so the
    // minifier correctly preserves that error rather than "fixing" invalid
    // input. The valid form (comment to end of line, } on the next line)
    // round-trips: the lineComment state ends at \n and the } pops the
    // template stack. No special-casing here; see tests/minify.mjs.
    if(c==='/'&&next==='/'){state='lineComment';i+=2;continue}
    if(c==='/'&&next==='*'){state='blockComment';i+=2;continue}
    if(c==="'"||c==='"'){state=c==="'"?'sq':'dq';out+=c;pushPrev(c);atLineStart=false;i++;continue}
    if(c==='`'){state='tpl';out+=c;pushPrev(c);atLineStart=false;i++;continue}
    if(c==='/'){
      if(isRegexAllowed(word||prevSig)){state='regex';out+=c;pushPrev(c);atLineStart=false;i++;continue}
      out+=c;pushPrev(c);atLineStart=false;i++;continue;
    }
    if(c==='{'&&tplStack.length){tplStack[tplStack.length-1]++}
    if(c==='}'){
      if(tplStack.length){
        if(tplStack[tplStack.length-1]===0){tplStack.pop();out+=c;state='tpl';atLineStart=false;i++;continue}
        tplStack[tplStack.length-1]--;
      }
    }
    if(c==='\n'){
      // Drop the newline if the line so far is empty (blank-line removal);
      // otherwise keep exactly one newline (ASI safety).
      if(!atLineStart)out+='\n';
      atLineStart=true;word='';i++;continue;
    }
    if(c===' '||c==='\t'||c==='\r'){
      if(atLineStart){i++;continue} // leading indentation: safe to drop in code
      // Collapse the run, then decide whether ONE space is grammatically
      // required. Size cut Nov 2026: most mid-line spaces are not needed
      // once the scanner knows the neighbours. A space is kept only when
      // dropping it would change the parse or a pinned test expectation:
      //  - word char on both sides (keyword/identifier separation:
      //    `const x`, `case 1`, `return 1`, `1 in x`);
      //  - either side is `/` (division `a / b` and regex `return /re/`
      //    both need the space; `/` is never stripped-adjacent);
      //  - `+`/`-` merging hazard: `a - -b` must not become `a--b`,
      //    `a++ +b` must not become `a+++b`;
      //  - digit before `.` (`1 .toString()` must not become `1.toString()`)
      //    and `.` before a word char (`... x`, `1. toString()`).
      // Everything else (`a = 1` -> `a=1`, `f(a, b)` -> `f(a,b)`,
      // `{"k": "v"}` -> `{"k":"v"}`, `if (x) {` -> `if(x){`) is safe:
      // newlines are untouched, so ASI behaviour is unchanged, and
      // strings/template literals/regexes are separate scanner states.
      let j=i;while(j<n&&(source[j]===' '||source[j]==='\t'||source[j]==='\r'))j++;
      if(j<n&&source[j]!=='\n'){
        const nextCh=source[j];
        const prevStr=word||prevSig;
        const prevCh=prevStr?prevStr.slice(-1):'';
        const isWordCh=ch=>/[A-Za-z0-9_$]/.test(ch);
        let keep=false;
        if(isWordCh(prevCh)&&isWordCh(nextCh))keep=true; // const x, case 1, return 1, 1 in
        else if(nextCh==='/'||prevCh==='/')keep=true; // division / regex
        else if((nextCh==='+'||nextCh==='-')&&(isWordCh(prevCh)||prevCh===')'||prevCh===']'||prevCh==='+'||prevCh==='-'))keep=true;
        else if((prevCh==='+'||prevCh==='-')&&(nextCh==='+'||nextCh==='-'))keep=true;
        else if(/[0-9]/.test(prevCh)&&nextCh==='.')keep=true; // 1 .toString()
        else if(prevCh==='.'&&isWordCh(nextCh))keep=true; // ... x, 1. toString()
        if(keep){out+=' ';pushPrev(' ')}
        else if(word){prevSig=word;word=''}
      } else if(word){prevSig=word;word=''}
      i=j;continue;
    }
    out+=c;pushPrev(c);atLineStart=false;i++;
  }
  // Drop a trailing blank line the loop may have left.
  return out.replace(/\n+$/,'');
}

function minifyCss(source){
  // CSS has no template literals and no regex literals, but it DOES have
  // quoted strings (url()/content()) — a naive /\/\*...\*\// replace
  // would eat a `/*` inside one (e.g. content:"/* */"). Scanner version:
  // strip /* */ comments only outside quoted strings, honouring \ escapes.
  // One rule per line, trimmed, blank lines dropped.
  let out='';
  let i=0;
  const n=source.length;
  let quote=null; // "'" | '"' | null
  while(i<n){
    const c=source[i];
    const next=source[i+1];
    if(quote){
      out+=c;
      if(c==='\\'&&i+1<n){out+=source[i+1];i+=2;continue}
      if(c===quote)quote=null;
      i++;continue;
    }
    if(c==="'"||c==='"'){quote=c;out+=c;i++;continue}
    if(c==='/'&&next==='*'){
      const end=source.indexOf('*/',i+2);
      i=end===-1?n:end+2;
      continue;
    }
    out+=c;i++;
  }
  // Size cut Nov 2026: join every rule onto as few lines as possible
  // and strip spaces around : ; { } , — all grammar-neutral in CSS
  // (selectors keep their descendant spaces, values keep theirs, and
  // calc() keeps its required spaces around + / -, which are never
  // stripped). Newlines inside quoted strings are preserved verbatim;
  // a literal newline in a CSS string is invalid CSS anyway, and the
  // codebase has none (see tests/minify.mjs).
  // VISIBILITY BUG (3 Dec 2026): the space before `:` is NOT always
  // grammar-neutral. `html[data-theme] :is(.card)` — the space is the
  // descendant combinator; stripping it turns the rule into
  // `html[data-theme]:is(.card)`, which can only match an <html> that
  // is itself a .card, i.e. nothing. The minifier killed 119 theme
  // rules this way (85 `]:is(` + 34 `):is(` in the built artifact, 0
  // with the space), so every light-theme surface fell back to the
  // dark base rule — e.g. .evidenceGrid label stayed #0d1119 with dark
  // parchment text. A space before `:` is therefore ALWAYS kept:
  // in a selector it is a combinator, in a declaration (`color : red`)
  // keeping it is harmless (1 byte per site).
  // Roast #628 (Round 2): the space-stripping loop below is quote-aware,
  // exactly like the comment stripper above — spaces around : ; , { }
  // inside a quoted string or attribute value are string CONTENT
  // (e.g. content:"x : y"), not grammar, and must survive byte-for-byte.
  let res='';
  let k=0;
  const m=out.length;
  const isSpaceCh=ch=>ch===' '||ch==='\t'||ch==='\n'||ch==='\r';
  const punct=ch=>ch===':'||ch===';'||ch==='{'||ch==='}'||ch===',';
  let quote2=null;
  while(k<m){
    const ch=out[k];
    if(quote2){
      res+=ch;
      if(ch==='\\'&&k+1<m){res+=out[k+1];k+=2;continue}
      if(ch===quote2)quote2=null;
      k++;continue;
    }
    if(ch==="'"||ch==='"'){quote2=ch;res+=ch;k++;continue}
    if(isSpaceCh(ch)){
      let j=k;while(j<m&&isSpaceCh(out[j]))j++;
      const prev=res?res[res.length-1]:'';
      const next=j<m?out[j]:'';
      // VISIBILITY BUG (3 Dec 2026): a space before `:` is a descendant
      // combinator in a selector (`html[data-theme] :is(.card)`) — never
      // strip it, or the rule matches nothing (see header comment).
      if(next===':'&&prev){res+=' ';k=j;continue}
      if(prev&&next&&!punct(prev)&&!punct(next))res+=' ';
      k=j;continue;
    }
    res+=ch;k++;
  }
  return res;
}

// ---------------------------------------------------------------------------
// minifyHtml — whitespace-only HTML minification (size cut, Nov 2026).
//
// What it does: collapse every run of whitespace outside <pre>, <textarea>,
// <script> and <style> (copied verbatim) to a single space, and drop
// whitespace-only text nodes between tags except where two inline elements
// meet (there the space is a word separator and one space is kept).
// Leading space is stripped only after a block-level tag (line start —
// it collapses in rendering anyway) and trailing space only before a
// closing tag or a block-level opening tag. Attribute values (including
// newlines inside a quoted placeholder) are never touched: the tag
// scanner tracks quotes. HTML comments (<!-- -->) are copied verbatim,
// so the build's @inject markers survive; the marker replacement runs
// after this pass.
//
// What it deliberately does NOT do: it never touches text inside <pre>
// (command indentation is content), never joins words across an inline
// boundary, and never removes a space that separates two words.
// Rendering-identical by construction: HTML collapses every whitespace
// run to one space, and whitespace at a block boundary renders as nothing.
// ---------------------------------------------------------------------------
const HTML_BLOCK_TAGS=new Set(['div','section','article','ul','ol','li','table','thead','tbody','tfoot','tr','td','th','h1','h2','h3','h4','h5','h6','p','details','summary','pre','form','header','footer','nav','main','aside','figure','figcaption','dl','dt','dd','blockquote','hr','html','head','body','meta','link','title','style','script','br','iframe','fieldset','legend']);
// Roast #629 (Round 2): input/select/textarea/option/button were in this
// set, but they are INLINE elements — a space around them separates words
// ("Click <button>Go</button> now" joined into "Click<button>Go</button>now").
// <br> stays: a space before/after <br> renders as nothing either way.
const HTML_RAW_TAGS=new Set(['pre','textarea','script','style']);
function minifyHtml(source){
  // Tokenize: {t:'tag'|'text'|'raw', v, name, closing}
  const tokens=[];
  let i=0;
  const n=source.length;
  while(i<n){
    if(source[i]==='<'){
      // HTML comment: verbatim to -->
      if(source.startsWith('<!--',i)){
        const end=source.indexOf('-->',i+4);
        const stop=end===-1?n:end+3;
        tokens.push({t:'tag',v:source.slice(i,stop),name:'',closing:false});
        i=stop;continue;
      }
      const m=/^<\/?([A-Za-z][A-Za-z0-9]*)/.exec(source.slice(i,i+32));
      const name=m?m[1].toLowerCase():'';
      const closing=source[i+1]==='/';
      if(!closing&&HTML_RAW_TAGS.has(name)){
        // Raw region: opening tag, then everything to the matching close tag.
        let gt=i+1,q=null;
        while(gt<n){
          const c=source[gt];
          if(q){if(c==='\\'){gt+=2;continue} if(c===q)q=null}
          else if(c==='"'||c==="'")q=c;
          else if(c==='>')break;
          gt++;
        }
        const closeIdx=source.toLowerCase().indexOf('</'+name,gt+1);
        let stop;
        if(closeIdx===-1)stop=n;
        else{const ce=source.indexOf('>',closeIdx);stop=ce===-1?n:ce+1}
        tokens.push({t:'raw',v:source.slice(i,stop),name,closing:false});
        i=stop;continue;
      }
      // Ordinary tag: scan to '>' honouring quotes.
      let gt=i+1,q=null;
      while(gt<n){
        const c=source[gt];
        if(q){if(c==='\\'){gt+=2;continue} if(c===q)q=null}
        else if(c==='"'||c==="'")q=c;
        else if(c==='>')break;
        gt++;
      }
      tokens.push({t:'tag',v:source.slice(i,Math.min(gt+1,n)),name,closing});
      i=Math.min(gt+1,n);continue;
    }
    const j=source.indexOf('<',i);
    const stop=j===-1?n:j;
    tokens.push({t:'text',v:source.slice(i,stop)});
    i=stop;
  }
  const isBlockTok=tok=>tok.t==='tag'&&HTML_BLOCK_TAGS.has(tok.name);
  const isInlineTok=tok=>tok.t==='tag'&&!HTML_BLOCK_TAGS.has(tok.name)&&tok.name!=='';
  const out=[];
  for(let k=0;k<tokens.length;k++){
    const tok=tokens[k];
    if(tok.t!=='text'){out.push(tok.v);continue}
    let v=tok.v.replace(/[ \t\r\n]+/g,' ');
    const prev=tokens[k-1],next=tokens[k+1];
    if(v.trim()===''){
      // Whitespace-only node between tags: keep one space only for
      // inline-meets-inline; everywhere else it renders as nothing.
      if(prev&&next&&isInlineTok(prev)&&isInlineTok(next))out.push(' ');
      continue;
    }
    if(prev&&isBlockTok(prev))v=v.replace(/^ /,'');
    if(next&&((next.t==='tag'&&next.closing)||isBlockTok(next)))v=v.replace(/ $/,'');
    out.push(v);
  }
  return out.join('').trim();
}

export {minifyJs,minifyCss,minifyHtml};
