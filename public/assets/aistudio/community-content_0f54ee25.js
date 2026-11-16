import {normalizeWorksheetMath} from './math-notation.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function inline(text){return escape(text).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');}
export function communityContent(value){const text=String(value||'');const parts=text.split(/(```[\s\S]*?```|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([^\n]+?\\\)|\$(?!\s)[^$\n]+?(?<!\s)\$)/g);return parts.map(part=>{if(part.startsWith('```')&&part.endsWith('```')){const code=part.slice(3,-3).replace(/^\w*\n/,'');return '<pre class="community-code"><code>'+escape(code)+'</code></pre>';}let source,display=false;if(part.startsWith('$$')&&part.endsWith('$$')){source=part.slice(2,-2);display=true;}else if(part.startsWith('\\[')&&part.endsWith('\\]')){source=part.slice(2,-2);display=true;}else if(part.startsWith('\\(')&&part.endsWith('\\)'))source=part.slice(2,-2);else if(part.startsWith('$')&&part.endsWith('$')&&part.length>2)source=part.slice(1,-1);if(source!==undefined)return `<span class="community-math ${display?'display':''}" data-math-source="${escape(source)}" data-math-display="${display}">${escape(part)}</span>`;return inline(part).replace(/\r?\n/g,'<br>');}).join('');}
// Block-level renderer for assistant answers: paragraphs, bullet/numbered lists and short headings.
// Code fences and display math are masked first so blank lines inside them never split a block.
export function richContent(value){
 const tokens=[],text=String(value||'').replace(/\u0000/g,'').replace(/\r\n?/g,'\n').trim();if(!text)return '';
 const masked=text.replace(/```[\s\S]*?```|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]/g,m=>{tokens.push(m);return '\u0000'+(tokens.length-1)+'\u0000';});
 const restore=s=>s.replace(/\u0000(\d+)\u0000/g,(_,i)=>tokens[Number(i)]),render=s=>communityContent(restore(s.trim())).replace(/(<span class="community-math "[^>]*>[^<]*<\/span>)([.,;:!?)]+)/g,'<span class="math-glue">$1$2</span>'),out=[];
 let para=[],list=null;
 const flushPara=()=>{if(para.length)out.push('<p>'+para.map(render).join('<br>')+'</p>');para=[];};
 const flushList=()=>{if(list)out.push(`<${list.tag}${list.tag==='ol'&&list.start!==1?` start="${list.start}"`:''}>${list.items.map(i=>'<li>'+render(i)+'</li>').join('')}</${list.tag}>`);list=null;};
 for(const line of masked.split('\n')){
  const bullet=line.match(/^\s*[-*•]\s+(.+)$/),numbered=line.match(/^\s*(\d{1,2})[.)]\s+(.+)$/),heading=line.match(/^\s*#{1,4}\s+(.+)$/);
  if(!line.trim()){flushPara();flushList();continue;}
  if(bullet||numbered){flushPara();const tag=bullet?'ul':'ol';if(list?.tag!==tag){flushList();list={tag,start:numbered?Number(numbered[1]):1,items:[]};}list.items.push(bullet?bullet[1]:numbered[2]);continue;}
  if(list&&/^\s{2,}\S/.test(line)){list.items[list.items.length-1]+=' '+line.trim();continue;}
  flushList();
  if(heading){flushPara();out.push('<p class="rich-heading">'+render(heading[1])+'</p>');continue;}
  if(/^\s*\u0000\d+\u0000\s*$/.test(line)){flushPara();out.push('<div class="rich-block">'+render(line)+'</div>');continue;}
  para.push(line);
 }
 flushPara();flushList();
 return '<div class="rich-text">'+out.join('')+'</div>';
}
export function assistantParts(value){const text=String(value||'');if(text.includes('```'))return {intro:text,steps:[],tail:''};const matches=[...text.matchAll(/^\s*(\d{1,2})[.)]\s+(.+)$/gm)];if(matches.length<2||matches.length>8||matches.some((m,i)=>Number(m[1])!==i+1))return {intro:text,steps:[],tail:''};const intro=text.slice(0,matches[0].index).trim();const steps=matches.map((m,i)=>text.slice(m.index,matches[i+1]?.index??text.length).replace(/^\s*\d+[.)]\s+/,'').trim());let tail='';const last=steps.at(-1),paragraph=last.lastIndexOf('\n\n');if(paragraph>=0){tail=last.slice(paragraph+2).trim();steps[steps.length-1]=last.slice(0,paragraph).trim();}return {intro,steps,tail};}
// Older imports sometimes flattened paragraphs. Restore only explicit prose step markers,
// never split inside formulas or change their mathematical content.
export function worksheetLines(value){
 return String(value||'').replace(/\r\n?/g,'\n').split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)/g).map((part,i)=>i%2?part:part.replace(/[ \t]+(?=\+\s*(?:Đầu|Cuối|Như|Tháng|Năm))/g,'\n').replace(/[ \t]+(?=(?:Số tiền còn nợ|Vậy số tiền|Để trả hết|Tức là|Kết luận:))/g,'\n\n').replace(/^(Chọn\s+[A-D][.:]?)[ \t]+/,'$1\n\n')).join('');
}
let mathLibrary;
// Parse only explicit math delimiters in display text; never touch form values.
export async function mountMathText(root=document){
 for(const el of root.querySelectorAll('.explanation,.paper-explain-text')){if(el.dataset.worksheetLines||el.children.length)continue;el.innerHTML=communityContent(worksheetLines(normalizeWorksheetMath(el.textContent)));el.dataset.worksheetLines='true';}
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];while(walk.nextNode()){const n=walk.currentNode;if(n.parentElement?.closest('script,style,textarea,input,select,option,pre,code,[contenteditable],[data-math-source],.symbol-panel,math,svg'))continue;if(n.parentElement?.closest('.practice-q,.question-card,.explanation'))n.textContent=normalizeWorksheetMath(n.textContent);if(/\\\(|\\\[|\$[^\s$][^\n]*\$/.test(n.textContent))nodes.push(n);}
 for(const n of nodes){if(!n.isConnected)continue;const template=document.createElement('template');template.innerHTML=communityContent(n.textContent);n.replaceWith(template.content);}
 await mountCommunityMath(root);
}
export async function mountCommunityMath(root=document){const nodes=[...root.querySelectorAll('[data-math-source]:not([data-math-ready])')];if(!nodes.length)return;try{mathLibrary??=import('./vendor/katex.mjs');const katex=await mathLibrary;for(const el of nodes){if(!el.isConnected)continue;try{el.innerHTML=katex.default.renderToString(el.dataset.mathSource,{output:'mathml',displayMode:el.dataset.mathDisplay==='true',throwOnError:true,trust:false,maxSize:12,maxExpand:200,strict:'ignore',macros:{}});el.dataset.mathReady='true';}catch{el.dataset.mathReady='unsupported';}}}catch{/* Preserve readable source if a formula is unsupported. */}}
