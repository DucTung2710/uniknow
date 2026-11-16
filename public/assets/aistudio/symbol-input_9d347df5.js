import {normalizeWorksheetMath} from './math-notation.js';
import {getLanguage} from './i18n.js';
import {communityContent,mountCommunityMath,worksheetLines} from './community-content.js';
import {SYMBOL_CATEGORIES,findSymbols,buildFormula,formulaText} from './symbol-catalog.js';
const RECENT='study-symbols-recent:v1';let active=null,installed=false;
function recent(){try{const r=JSON.parse(localStorage.getItem(RECENT)||'[]');return Array.isArray(r)?r.filter(x=>typeof x==='string').slice(0,12):[];}catch{return [];}}
function remember(id){try{localStorage.setItem(RECENT,JSON.stringify([id,...recent().filter(x=>x!==id)].slice(0,12)));}catch{}}
function controls(){if(installed)return;installed=true;document.addEventListener('pointerdown',event=>{if(active&&!active.bar.contains(event.target))active.close(false);});document.addEventListener('keydown',event=>{if(active&&event.key==='Escape'){event.preventDefault();event.stopPropagation();active.close(true);}},true);window.addEventListener('resize',()=>active?.position());}
export function mountSymbolInputs(root=document){
 controls();if(active&&!active.input.isConnected)active.close(false);
 for(const input of root.querySelectorAll('textarea,input[name^="option"]')){
  // Published worksheets are read-only, but their formulas must still render.
  if(input.closest('#lesson-online-form')&&(input.disabled||input.readOnly)&&!input.dataset.mathReadonly){
   input.dataset.mathReadonly='true';input.classList.add('worksheet-source-hidden');
   const display=document.createElement('div');display.className='worksheet-readonly-content';
   display.innerHTML=communityContent(normalizeWorksheetMath(input.name.startsWith('explain')?worksheetLines(input.value):input.value)||'Chưa có nội dung');
   input.after(display);void mountCommunityMath(display);
  }
  if(input.dataset.symbols||input.disabled||input.readOnly||input.name==='bio'||input.closest('#feature-reset-form,#community-reason-form'))continue;
  input.dataset.symbols='true';const en=getLanguage()==='en',tr=(vi,english)=>en?english:vi;
  const bar=document.createElement('div');bar.className='symbol-input';const toggle=document.createElement('button');toggle.type='button';toggle.className='symbol-toggle';toggle.textContent=tr('Ω Ký hiệu & công thức','Ω Symbols & formulas');toggle.setAttribute('aria-expanded','false');
  const panel=document.createElement('div');panel.className='symbol-panel symbol-picker';panel.hidden=true;panel.setAttribute('popover','manual');panel.setAttribute('role','dialog');panel.setAttribute('aria-label',tr('Chèn ký hiệu và công thức','Insert symbols and formulas'));panel.id='symbols-'+crypto.randomUUID();toggle.setAttribute('aria-controls',panel.id);
  const head=document.createElement('div');head.className='symbol-picker-head';const search=document.createElement('input');search.type='search';search.className='symbol-search';search.placeholder=tr('Tìm: phân số, tích phân, ion…','Search: fraction, integral, ion…');search.setAttribute('aria-label',tr('Tìm ký hiệu hoặc mẫu công thức','Find a symbol or formula'));
  const category=document.createElement('select');category.className='symbol-category';category.setAttribute('aria-label',tr('Nhóm ký hiệu','Symbol category'));for(const [id,vi,english]of SYMBOL_CATEGORIES){const o=document.createElement('option');o.value=id;o.textContent=tr(vi,english);category.append(o);}head.append(search,category);
  const results=document.createElement('div');results.className='symbol-results';const editor=document.createElement('section');editor.className='symbol-template-editor';editor.hidden=true;const status=document.createElement('p');status.className='symbol-picker-status';status.setAttribute('role','status');panel.append(head,results,editor,status);bar.append(toggle,panel);input.before(bar);
  if(input.closest('#lesson-online-form')){
   const rendered=document.createElement('div');rendered.className='worksheet-math-preview';input.after(rendered);
   let previewVersion=0;
   const refresh=async()=>{const version=++previewVersion,source=normalizeWorksheetMath(input.name.startsWith('explain')?worksheetLines(input.value):input.value);rendered.hidden=!/\\\(|\\\[|\$[^$]+\$/.test(source);rendered.innerHTML='<small>Xem trước nội dung học sinh sẽ thấy</small><div>'+communityContent(source)+'</div>';await mountCommunityMath(rendered);if(version!==previewVersion)return;};
   input.addEventListener('input',refresh);input.addEventListener('change',refresh);void refresh();
  }
  let range=[input.selectionStart,input.selectionEnd],selected=null,fields={},renderVersion=0,placement=null;
  for(const event of ['select','keyup','click','blur'])input.addEventListener(event,()=>{range=[input.selectionStart,input.selectionEnd];});
  const position=()=>{
   if(panel.hidden)return;if(!input.isConnected){close(false);return;}
   const margin=12,gap=8,w=window.innerWidth,h=window.innerHeight,budget=Math.max(1,Math.min(540,h-margin*2));
   panel.style.position='fixed';panel.style.inset='auto';panel.style.width=Math.max(1,Math.min(560,w-margin*2))+'px';panel.style.margin='0';panel.style.transform='none';
   // Keep one placement for this opening, independent of preview/error height.
   // Recalculate only when the viewport changes (including an on-screen keyboard).
   if(!placement||placement.w!==w||placement.h!==h){
    const a=toggle.getBoundingClientRect(),r=panel.getBoundingClientRect();
    const above=a.top-gap-budget,below=a.bottom+gap;
    const top=above>=margin?above:below+budget<=h-margin?below:Math.max(margin,Math.min(a.top-budget/2,h-budget-margin));
    placement={w,h,top,left:Math.max(margin,Math.min(a.left,w-r.width-margin))};
   }
   panel.style.left=placement.left+'px';panel.style.top=placement.top+'px';panel.style.maxHeight=Math.max(1,Math.min(budget,h-placement.top-margin))+'px';
  };
  const close=focus=>{renderVersion++;placement=null;if(panel.hidePopover)try{panel.hidePopover();}catch{}panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(active?.panel===panel)active=null;if(focus){input.focus();input.setSelectionRange(...range);}};
  const insert=(text,id)=>{const [a,b]=range;if(input.maxLength>=0&&input.value.length-(b-a)+text.length>input.maxLength){status.textContent=tr('Nội dung vượt giới hạn của ô nhập.','This exceeds the field length limit.');return false;}input.setRangeText(text,a,b,'end');range=[input.selectionStart,input.selectionEnd];input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));remember(id);return true;};
  const preview=async()=>{const version=++renderVersion,box=editor.querySelector('.symbol-formula-preview'),apply=editor.querySelector('.symbol-formula-apply');if(!box||!apply)return;apply.disabled=true;status.textContent='';try{const formula=buildFormula(selected.id,Object.fromEntries(Object.entries(fields).map(([key,node])=>[key,node.value])));box.classList.remove('is-empty');box.innerHTML=formula.format==='latex'?communityContent('\\('+formula.source+'\\)'):'';if(formula.format==='text')box.textContent=formula.source;else await mountCommunityMath(box);if(version!==renderVersion)return;const rendered=box.querySelector('[data-math-source]');if(rendered&&rendered.dataset.mathReady!=='true')throw Error();apply.disabled=false;}catch{if(version===renderVersion){box.textContent=tr('Điền đủ các ô để xem trước.','Complete the fields to preview.');box.classList.add('is-empty');status.textContent=tr('Điền đủ các ô và kiểm tra biểu thức.','Complete the fields and check the expression.');}}requestAnimationFrame(position);};
  const chooseTemplate=t=>{selected=t;fields={};editor.replaceChildren();editor.hidden=false;results.hidden=true;const title=document.createElement('strong');title.textContent=tr(t.vi,t.en);const back=document.createElement('button');back.type='button';back.className='symbol-template-back';back.textContent=tr('← Danh sách','← Symbols');back.addEventListener('click',()=>{renderVersion++;editor.hidden=true;results.hidden=false;selected=null;status.textContent='';requestAnimationFrame(position);});editor.append(back,title);const grid=document.createElement('div');grid.className='symbol-template-fields';for(const [i,f]of t.fields.entries()){const label=document.createElement('label'),node=document.createElement('input');label.textContent=tr(f.vi,f.en);node.type='text';node.maxLength=120;node.value=i===0&&range[1]>range[0]?input.value.slice(...range):f.value;node.dataset.formulaField=f.key;node.autocomplete='off';label.append(node);grid.append(label);fields[f.key]=node;node.addEventListener('input',preview);}editor.append(grid);const display=document.createElement('div');display.className='symbol-formula-preview';display.setAttribute('aria-label',tr('Xem trước công thức','Formula preview'));const apply=document.createElement('button');apply.type='button';apply.className='btn btn-primary symbol-formula-apply';apply.textContent=tr('Chèn công thức','Insert formula');apply.addEventListener('click',()=>{try{const formula=buildFormula(t.id,Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,n.value])));if(insert(formulaText(formula),t.id))close(true);}catch{status.textContent=tr('Kiểm tra các ô trước khi chèn.','Check the fields before inserting.');}});editor.append(display,apply);void preview();requestAnimationFrame(()=>{position();Object.values(fields)[0]?.focus({preventScroll:true});});};
  const render=()=>{renderVersion++;selected=null;editor.hidden=true;results.hidden=false;results.replaceChildren();status.textContent='';const list=findSymbols(search.value,category.value,recent());if(!list.length){status.textContent=tr('Chưa có kết quả. Thử nhóm khác hoặc từ ngắn hơn.','No matches. Try another category or a shorter term.');}for(const item of list){const b=document.createElement('button');b.type='button';b.className=item.template?'symbol-item is-template':'symbol-item';b.title=tr(item.vi,item.en);b.setAttribute('aria-label',(item.template?tr('Mẫu ','Template '):tr('Chèn ','Insert '))+(item.template?tr(item.vi,item.en):item.value));const glyph=document.createElement('span');glyph.textContent=item.value;const name=document.createElement('small');name.textContent=tr(item.vi,item.en);b.append(glyph,name);b.addEventListener('click',()=>{if(item.template)chooseTemplate(item);else if(insert(item.value,item.id)){status.textContent=tr('Đã chèn ','Inserted ')+item.value;input.focus();}});results.append(b);}requestAnimationFrame(position);};
  search.addEventListener('input',()=>{if(search.value.trim())category.value='recent';render();});category.addEventListener('change',render);
  panel.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.tagName==='INPUT'){event.preventDefault();if(selected)editor.querySelector('.symbol-formula-apply:not(:disabled)')?.click();else results.querySelector('button')?.click();}});
  toggle.addEventListener('click',()=>{if(!panel.hidden){close(true);return;}active?.close(false);range=[input.selectionStart,input.selectionEnd];placement=null;render();panel.hidden=false;if(panel.showPopover)panel.showPopover();toggle.setAttribute('aria-expanded','true');active={bar,panel,input,close,position};position();search.focus({preventScroll:true});});
 }
}
