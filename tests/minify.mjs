// Minifier tests (roast #577, #578, #579, #612, #613).
//
// The build inlines minified JS/CSS into the shipped artifact, so a
// minifier bug ships broken code. These cases cover the ambiguity classes
// of the regex-vs-division heuristic and the CSS-string assumption, plus
// a real aggregate saving measurement (the "~13.7 KB JS, ~5.1 KB CSS"
// claim in tools/build/minify.mjs) and a scan proving no CSS string in
// the codebase currently contains /* */.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {minifyJs,minifyCss,minifyHtml} from '../tools/build/minify.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let passed=0;
const failures=[];
const assert=(v,m)=>{if(!v)throw new Error(m);passed++};
function test(name,fn){try{fn();console.log('✓ '+name)}catch(e){failures.push([name,e.message]);console.log('✗ '+name+' — '+e.message)}}

test('// inside a URL string is preserved, line comment is stripped',()=>{
  const out=minifyJs('const u="https://example.com/a//b"; // drop me\nconst v=1;');
  assert(out.includes('"https://example.com/a//b"'),'URL with // was corrupted: '+out);
  assert(!out.includes('drop me'),'line comment was not stripped');
});

test('/* inside a template literal is preserved byte-for-byte',()=>{
  const out=minifyJs('const s=`a /* b */ c`;\nconst t=`line1\n  indented`;');
  assert(out.includes('`a /* b */ c`'),'template-literal comment was stripped');
  assert(out.includes('line1\n  indented'),'template-literal indentation was stripped');
});

test('regex literals survive: slashes are not comments or division',()=>{
  const out=minifyJs('const re=/a\\/b\\/\\//; const re2=/https?:\\/\\/[^/]+/;');
  assert(out.includes('/a\\/b\\/\\//'),'regex with escaped slashes was corrupted: '+out);
  assert(out.includes('/https?:\\/\\/[^/]+/'),'URL regex was corrupted: '+out);
  new vm.Script(out);
});

test('division chains stay division',()=>{
  const out=minifyJs('const x=a / b / c;\nconst y=(a+b)/c;');
  assert(out.includes('a / b / c'),'division chain was corrupted: '+out);
  assert(out.includes('(a+b)/c'),'parenthesised division was corrupted: '+out);
  new vm.Script(out);
});

test('division after a keyword is not a regex',()=>{
  const out=minifyJs('function f(){return a / b;}\nconst g=typeof x / 2;');
  assert(out.includes('return a / b'),'return-division was corrupted: '+out);
  new vm.Script(out);
});

test('regex after return/typeof is a regex, not division',()=>{
  const out=minifyJs('function f(){return /ab+c/.test(s);}\nconst h=typeof /x/;');
  assert(out.includes('return /ab+c/'),'return-regex was corrupted: '+out);
  new vm.Script(out);
});

test('ASI-sensitive newlines are kept',()=>{
  const out=minifyJs('const a=1\nconst b=2\n\n\nconst c=3;');
  assert(out.includes('const a=1\nconst b=2\nconst c=3'),'statement newlines were collapsed: '+JSON.stringify(out));
  new vm.Script(out);
});

test('block and line comments are stripped from code',()=>{
  const out=minifyJs('/* block */ const x=1; // line\nconst y=2; /* multi\nline */');
  assert(!out.includes('block')&&!out.includes('line')&&!out.includes('multi'),'comment text survived: '+out);
  assert(out.includes('const x=1;')&&out.includes('const y=2;'),'code was stripped with the comments');
});

test('minify is deterministic and re-parses',()=>{
  const src=fs.readFileSync(path.join(root,'src/app/core-utils.js'),'utf8');
  const once=minifyJs(src),twice=minifyJs(src);
  assert(once===twice,'minifyJs is not deterministic on core-utils.js');
  assert(once.length<src.length,'minified core-utils.js must be smaller than source');
  new vm.Script(once);
});

test('CSS comments are stripped but content strings survive (roast #579/#613)',()=>{
  const out=minifyCss('.a{color:red} /* drop */ .b{content:"/* */";color:blue}');
  assert(!out.includes('drop'),'CSS comment was not stripped');
  assert(out.includes('content:"/* */"'),'CSS string containing /* */ was corrupted: '+out);
  const out2=minifyCss(".c{content:'/*';background:url(\"https://x/y/*z\")} /* gone */");
  assert(out2.includes("content:'/*'"),'single-quoted CSS string was corrupted: '+out2);
  assert(out2.includes('url("https://x/y/*z")'),'url() string was corrupted: '+out2);
  assert(!out2.includes('gone'),'trailing CSS comment was not stripped');
});

test('no CSS string literal in this codebase contains /* */ (roast #579)',()=>{
  // The old minifyCss header claimed this was "verified by tests" when no
  // such test existed. This scan is that test: strip comments first is
  // circular, so scan quoted strings directly.
  const styles=JSON.parse(fs.readFileSync(path.join(root,'src/data/style-order.json'),'utf8')).styles;
  const bad=[];
  for(const f of styles){
    const css=fs.readFileSync(path.join(root,'src',f),'utf8');
    for(const m of css.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'/g)){
      const s=m[1]!==undefined?m[1]:m[2];
      if(s.includes('/*'))bad.push(f+': '+JSON.stringify(s));
    }
  }
  assert(bad.length===0,'CSS string literals containing /* */: '+bad.join('; '));
});

test('regex after await/yield is a regex, not division (roast #627)',()=>{
  const out=minifyJs('async function f(){await /https?:\\/\\//.test(s);}');
  assert(out.includes('/https?:\\/\\//'),'await-regex was corrupted: '+out);
  new vm.Script(out);
  const out2=minifyJs('function* g(){yield /a\\/b/.test(s);}');
  assert(out2.includes('/a\\/b/'),'yield-regex was corrupted: '+out2);
  new vm.Script(out2);
});

test('template ${ } with // comment to end of line round-trips (roast #626)',()=>{
  // `a//b` on ONE line inside ${ } is invalid JS in the first place
  // (the // swallows the closing }), so the minifier must preserve the
  // parse error, not silently rewrite it into something else.
  const bad='const s=`x ${a//b} y`;';
  let origErr='',minErr='';
  try{new vm.Script(bad)}catch(e){origErr=e.message}
  try{new vm.Script(minifyJs(bad))}catch(e){minErr=e.message}
  assert(origErr&&minErr&&origErr===minErr,'invalid template input must keep the same parse error: orig='+origErr+' minified='+minErr);
  // The VALID form — comment ends at the newline, } closes on the next line.
  const good='const s=`x ${a//b\n} y`;';
  const out=minifyJs(good);
  assert(out.includes('${a\n}'),'valid template // comment was corrupted: '+JSON.stringify(out));
  new vm.Script(out);
});

test('CSS spaces inside quoted strings survive (roast #628)',()=>{
  assert(minifyCss('.a{content:"x : y"}')==='.a{content:"x : y"}','quoted colon spaces were stripped: '+minifyCss('.a{content:"x : y"}'));
  assert(minifyCss('.a{content:"a , b"}')==='.a{content:"a , b"}','quoted comma spaces were stripped');
  assert(minifyCss('[data-x="a : b"]{color:red}')==='[data-x="a : b"]{color:red}','attribute-value spaces were stripped');
  assert(minifyCss(".a{content:'x ; y'}")===".a{content:'x ; y'}",'single-quoted string spaces were stripped');
});

test('HTML inline form controls keep word spaces (roast #629)',()=>{
  assert(minifyHtml('<p>Click <button>Go</button> now</p>')==='<p>Click <button>Go</button> now</p>','button joined words: '+minifyHtml('<p>Click <button>Go</button> now</p>'));
  assert(minifyHtml('<p>a <input> b</p>')==='<p>a <input> b</p>','input joined words');
  assert(minifyHtml('<p>pick <select><option>x</option></select> now</p>')==='<p>pick <select><option>x</option></select> now</p>','select joined words');
  assert(minifyHtml('<p>a<br> b</p>')==='<p>a<br>b</p>','br space handling changed');
});

test('aggregate minified saving is real and at least 10 KB (roast #578)',()=>{
  const loadOrder=JSON.parse(fs.readFileSync(path.join(root,'src/data/load-order.json'),'utf8')).scripts;
  const styleOrder=JSON.parse(fs.readFileSync(path.join(root,'src/data/style-order.json'),'utf8')).styles;
  let srcBytes=0,minBytes=0;
  for(const f of loadOrder){
    const s=fs.readFileSync(path.join(root,'src',f),'utf8');
    srcBytes+=Buffer.byteLength(s);minBytes+=Buffer.byteLength(minifyJs(s));
  }
  for(const f of styleOrder){
    const s=fs.readFileSync(path.join(root,'src',f),'utf8');
    srcBytes+=Buffer.byteLength(s);minBytes+=Buffer.byteLength(minifyCss(s));
  }
  const saving=srcBytes-minBytes;
  console.log('  minify saving: '+saving.toLocaleString()+' bytes ('+srcBytes.toLocaleString()+' → '+minBytes.toLocaleString()+')');
  assert(saving>=10000,'aggregate minified saving is only '+saving+' bytes — the minifier claim no longer holds');
  // Roast #709 (Round 2): a saving floor in bytes alone would pass even if
  // the minifier silently degraded on a growing corpus — also require a
  // proportional saving so a passthrough regression is caught.
  assert(saving>=srcBytes*0.05,'aggregate minified saving is only '+(100*saving/srcBytes).toFixed(1)+'% of the corpus — the minifier may have degraded to a passthrough');
  assert(minBytes<srcBytes,'minified output must be smaller than source');
});

test('mid-line spaces are stripped where grammar allows (size cut)',()=>{
  const out=minifyJs('const x = 1;\nfunction f(a, b) { return a + b; }\nconst o = {"k": "v", "n": 2};');
  assert(out.includes('const x=1;'),'const assignment space not stripped: '+out);
  assert(out.includes('function f(a,b){return a +b;}'),'function spaces not stripped: '+out);
  assert(out.includes('{"k":"v","n":2}'),'object-literal spaces not stripped: '+out);
  new vm.Script(out);
});

test('space stripping never merges ++/-- or breaks digit-dot (size cut)',()=>{
  const out=minifyJs('const a = x - -y;\nconst b = p + +q;\nconst c = 1 .toString();');
  assert(out.includes('x - -y'),'minus-merge guard failed: '+out);
  assert(out.includes('p + +q'),'plus-merge guard failed: '+out);
  assert(out.includes('1 .toString()'),'digit-dot guard failed: '+out);
  new vm.Script(out);
});

test('CSS space before : is a descendant combinator and must survive (visibility bug, 3 Dec 2026)',()=>{
  // The minifier used to strip the space before `:` because `:` is in its
  // punct set — turning `html[data-theme] :is(.card)` into the dead
  // selector `html[data-theme]:is(.card)` (an <html> that is itself a
  // .card matches nothing). 119 theme rules died this way in the built
  // artifact and every light-theme surface fell back to the dark base
  // rule (.evidenceGrid label stayed #0d1119 with dark parchment text).
  const out=minifyCss('html[data-theme] :is(.card,.gateItem){background:#fff;color:#111}\nhtml:is([data-theme="parchment"]) :is(.evidenceGrid label){background:#f1e5c6;color:#514020}');
  assert(out.includes('html[data-theme] :is(.card,.gateItem)'),'descendant space before :is was stripped: '+out);
  assert(out.includes('html:is([data-theme="parchment"]) :is(.evidenceGrid label)'),'descendant space before :is after ) was stripped: '+out);
  assert(!out.includes(']:is(')&&!out.includes('):is('),'dead :is selector survived minify: '+out);
  // Plain declaration colons still minify.
  assert(minifyCss('.a{color: red}')==='.a{color:red}','declaration colon space should still strip');
  // The same space is a combinator for :not / :has / ::before too.
  assert(minifyCss('.a :not(.b){color:red}').includes('.a :not(.b)'),':not combinator space was stripped');
  assert(minifyCss('.a ::before{content:"x"}').includes('.a ::before'),'::before combinator space was stripped');
});

test('built artifact has no dead html :is selectors (visibility bug, 3 Dec 2026)',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const dead=[...html.matchAll(/\]:is\(|\)\:is\(/g)].length;
  assert(dead===0,'built index.html has '+dead+' dead :is selectors (space stripped before :is) — theme rules are not matching');
});

test('CSS rules are joined and spaces around : ; { } , stripped (size cut)',()=>{
  const out=minifyCss('.a{color: red; margin: 0 auto}\n.b{color: blue}');
  assert(out==='.a{color:red;margin:0 auto}.b{color:blue}','CSS join failed: '+out);
  const calc=minifyCss('.c{width: calc(100% - 20px)}');
  assert(calc.includes('calc(100% - 20px)'),'calc spaces must survive: '+calc);
});

test('HTML whitespace minify keeps words, pre blocks and markers (size cut)',()=>{
  assert(minifyHtml('<div>  <p>foo\n bar</p>  <p>baz</p></div>')==='<div><p>foo bar</p><p>baz</p></div>','block whitespace not collapsed');
  assert(minifyHtml('<p>See <code>x</code> and <code>y</code>.</p>')==='<p>See <code>x</code> and <code>y</code>.</p>','inline word separator lost');
  assert(minifyHtml('<p>x<b> foo</b></p>')==='<p>x<b> foo</b></p>','space inside inline element lost');
  assert(minifyHtml('<pre>  indented\n    code  </pre><p>after</p>')==='<pre>  indented\n    code  </pre><p>after</p>','pre block was touched');
  assert(minifyHtml('<textarea placeholder="a\nb">x\n  y</textarea>')==='<textarea placeholder="a\nb">x\n  y</textarea>','textarea was touched');
  assert(minifyHtml('<!-- @inject:reference-payload --><div> x </div>').includes('<!-- @inject:reference-payload -->'),'build marker lost by HTML minify');
});

console.log('minify passed: '+passed);
if(failures.length){for(const [n,m] of failures)console.log('  FAILED: '+n+' — '+m);process.exit(1)}
