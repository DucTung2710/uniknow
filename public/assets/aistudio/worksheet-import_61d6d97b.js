/** Import only fills editable fields. Saving/publishing remains an explicit step. */
const LETTERS='ABCD';
/** Calm note beside "Đáp án đúng"; it never changes the answer, only follows the teacher's choice. */
export function answerCheckNotice(check,select){
 const note=document.createElement('p');note.className='import-answer-check';note.dataset.importCheck=check.status;note.setAttribute('role','note');
 const update=()=>{const chosen=select.value===''?null:LETTERS[Number(select.value)],settled=check.file&&chosen===check.file;note.classList.toggle('is-settled',Boolean(settled));note.textContent=settled?`Câu ${check.number}: đáp án đang theo file (${check.file}).`:check.message;};
 select.addEventListener('change',update);update();return note;
}
export function mountWorksheetImport(form,{api,readFile,e}){
 const panel=document.createElement('details');panel.className='worksheet-import-panel';
 panel.innerHTML=`<summary>Đã có Word/PDF? Nhập nhanh vào bản soạn</summary><div class="worksheet-import-body"><p>Tải tài liệu để điền bản nháp bên dưới. Kiểm tra câu, hình, đáp án và lời giải trước khi lưu.</p><label>Cách đọc<select data-import-mode><option value="template">Mẫu Word có cấu trúc · Không dùng AI</option><option value="ai">Word/PDF thông thường · AI hỗ trợ</option></select></label><div class="worksheet-template-help" data-import-template-help><a class="btn btn-sm" href="/templates/mau-phieu-luyen-tap.docx" download="Mau_phieu_luyen_tap_GV.docx">↓ Tải file Word mẫu có cấu trúc</a><p class="small">Điền từng câu trong mẫu: nội dung, phương án A–D, đáp án đúng, lời giải và hình minh hoạ. Giữ tên các trường; sau đó tải file đã điền vào bên dưới. Phần này đọc mẫu trên máy chủ, không gửi tới AI.</p></div><label>File câu hỏi<input type="file" accept=".docx,.pdf" data-import-exercise></label><label data-import-solution-wrap hidden>File đáp án riêng (nếu có)<input type="file" accept=".docx,.pdf" data-import-solution></label><label data-import-consent-wrap hidden><input type="checkbox" data-import-consent> Đồng ý gửi các file đã chọn tới OpenAI để chép câu hỏi và lời giải.</label><label><input type="checkbox" data-import-replace> Thay nội dung các câu đã có (mặc định chỉ điền câu trống)</label><button type="button" class="btn" data-import-run>Đọc vào bản nháp</button><div role="status" data-import-status></div></div>`;
 const firstQuestion=form.querySelector('.question-editor');if(firstQuestion)firstQuestion.before(panel);else form.prepend(panel);
 const mode=panel.querySelector('[data-import-mode]'),status=panel.querySelector('[data-import-status]'),button=panel.querySelector('[data-import-run]');
 mode.addEventListener('change',()=>{panel.querySelector('[data-import-template-help]').hidden=mode.value!=='template';for(const node of panel.querySelectorAll('[data-import-solution-wrap],[data-import-consent-wrap]'))node.hidden=mode.value!=='ai';});
 button.addEventListener('click',async()=>{
  if(mode.value==='ai'&&!panel.querySelector('[data-import-consent]').checked){status.textContent='Tích đồng ý gửi file khi chọn AI hỗ trợ.';return;}
  const replace=panel.querySelector('[data-import-replace]').checked;const snapshot=n=>JSON.stringify([...form.elements].filter(el=>new RegExp('^(prompt|explanation|correct|option|images|keep)'+n+'(_[0-3])?$').test(el.name)).map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]));const before=new Map(Array.from({length:10},(_,i)=>[i+1,snapshot(i+1)]));button.disabled=true;const previousLabel=button.textContent;button.textContent='Đang đọc…';
  status.classList.add('import-loading');status.setAttribute('aria-busy','true');
  status.innerHTML='<div class="import-loading-top"><span class="import-loading-spinner" aria-hidden="true"></span><div><strong>Đang chuẩn bị bản nháp</strong><p data-loading-message></p></div><span class="import-loading-time" aria-hidden="true">0 giây</span></div><div class="import-loading-track" aria-hidden="true"><span></span></div><p class="import-loading-note">Bạn có thể tiếp tục soạn bên dưới. Chỉ các câu chưa sửa trong lúc chờ mới được điền.</p>';
  const loadingMessage=status.querySelector('[data-loading-message]');loadingMessage.textContent=mode.value==='ai'?'Đang gửi tài liệu để AI đọc câu hỏi và lời giải…':'Đang đọc nội dung mẫu Word…';
  const started=Date.now(),timer=setInterval(()=>{const label=status.querySelector('.import-loading-time');if(label)label.textContent=Math.floor((Date.now()-started)/1000)+' giây';},1000);
  const waiting=setTimeout(()=>{if(form.isConnected)loadingMessage.textContent='Vẫn đang xử lý. Word có nhiều công thức hoặc hình có thể cần vài phút; giữ cửa sổ này để nhận kết quả.';},18000);
  try{
   await new Promise(resolve=>requestAnimationFrame(resolve));
   const exercise=await readFile(panel.querySelector('[data-import-exercise]'));if(!exercise)throw Error('Chọn file câu hỏi trước.');
   const solution=mode.value==='ai'?await readFile(panel.querySelector('[data-import-solution]')):null;
   const response=await api('/compose-questions','POST',{lessonId:form.dataset.lesson,mode:mode.value,exercise,solution,consent:mode.value==='ai'});
   if(!form.isConnected)return;
   // An unfilled template parses into ten empty questions; say so instead of reporting "filled".
   const usable=(response.questions||[]).filter(q=>String(q.prompt||'').trim()||(q.options||[]).some(o=>String(o||'').trim())||q.images?.length);
   if(!usable.length){status.replaceChildren();const p=document.createElement('p');p.setAttribute('role','alert');p.textContent='Không tìm thấy nội dung câu hỏi nào trong file. Có thể đây là mẫu chưa điền, hoặc file không đúng cấu trúc mẫu. Bản soạn bên dưới giữ nguyên.';status.append(p);return;}
   let count=0,skipped=0;
   form._importImages||={};form._importMetadata||={};
   // Optional on older servers: answers read by AI compared with "Chọn X"/underlined letters in the Word file.
   const checks=new Map((response.answerCheck?.questions||[]).map(c=>[c.number,c]));
   for(const q of response.questions){const n=q.number;if(!Number.isInteger(n)||n<1||n>10)continue;
    const field=name=>form.elements.namedItem(name+n);if(snapshot(n)!==before.get(n)){skipped++;continue;}
    const hasContent=field('prompt').value.trim()||field('explanation').value.trim()||[0,1,2,3].some(o=>form.elements.namedItem('option'+n+'_'+o).value.trim())||field('correct').value!==''||field('images').files.length||(form._previous?.[n-1]?.images?.length)||form._importImages[n]?.length;
    if(hasContent&&!replace){skipped++;continue;}
    field('prompt').value=q.prompt||'';field('explanation').value=q.explanation||'';field('correct').value=Number.isInteger(q.correct)?String(q.correct):'';
    for(let o=0;o<4;o++)form.elements.namedItem('option'+n+'_'+o).value=q.options[o]||'';
    const topicField=field('topic');if(topicField)topicField.value=q.topic||'';
    form._importMetadata[n]={...q,answerCheck:checks.get(n)||null};form._importImages[n]=q.images||[];field('images').value='';
    const keep=field('keep');if(keep)keep.checked=false;
    const editor=field('prompt').closest('.question-editor');editor.querySelector('[data-import-images]')?.remove();
    const images=document.createElement('div');images.dataset.importImages='';images.innerHTML=(q.images||[]).map(src=>`<img class="question-image" src="${e(src)}" alt="Hình nhập từ câu ${n}">`).join('');field('images').after(images);
    for(const node of [field('prompt'),field('explanation'),...[0,1,2,3].map(o=>form.elements.namedItem('option'+n+'_'+o))])node.dispatchEvent(new Event('input',{bubbles:true}));
    const check=checks.get(n),flagged=check&&check.status!=='match';editor.querySelector('[data-import-check]')?.remove();
    if(flagged)field('correct').closest('label').after(answerCheckNotice(check,field('correct')));
    editor.querySelector('summary').textContent='Câu '+n+(flagged?' · Đã nhập · Đáp án cần xác nhận':' · Đã nhập, cần kiểm tra');count++;
   }
   for(const name of ['publish','reviewed'])if(form.elements.namedItem(name))form.elements.namedItem(name).checked=false;
   status.replaceChildren();const message=document.createElement('p');message.textContent=`Đã điền ${count} câu; giữ nguyên ${skipped} câu đã có. Chưa lưu hoặc phát hành.`;status.append(message);
   const summary=response.answerCheck;if(summary){const total=summary.questions.length,open=total-summary.matched,p=document.createElement('p');p.className='import-answer-summary'+(open?' has-open':'');p.textContent=open?`Đối chiếu đáp án với file Word: ${summary.matched}/${total} câu khớp, ${open} câu cần bạn xác nhận (ghi chú ở từng câu). AI không tự sửa đáp án.`:`Đã đối chiếu đáp án với file Word: ${summary.matched}/${total} câu khớp.`;status.append(p);}
   for(const warning of response.warnings||[]){const p=document.createElement('p');p.className='small';p.textContent=warning;status.append(p);}
  }catch(error){status.textContent=error.message;}finally{clearTimeout(waiting);clearInterval(timer);status.classList.remove('import-loading');status.removeAttribute('aria-busy');button.disabled=false;button.textContent=previousLabel;}
 });
}
