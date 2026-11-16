// Keeps a teacher's unsaved worksheet draft on this device and asks before the composer is closed.
// Files (images, Word/PDF) cannot be restored from storage; only typed fields are kept.
const GUARDED='#lesson-online-form';
const keyOf=form=>`deeptrack:composer:${form.dataset.lesson}:${form.dataset.level}:${form.dataset.slot}:${form.dataset.id||'new'}`;
const fields=form=>[...form.elements].filter(el=>el.name&&!['file','button','submit'].includes(el.type)&&!el.disabled&&!el.readOnly);
const snapshot=form=>Object.fromEntries(fields(form).map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]));

export function guardedForm(root=document){return root.querySelector(`#modal ${GUARDED}[data-dirty="true"]`);}

export function saveComposerDraft(form){
 if(!form?.matches(GUARDED))return;
 form.dataset.dirty='true';
 try{localStorage.setItem(keyOf(form),JSON.stringify({at:Date.now(),values:snapshot(form)}));}catch{}
}

export function clearComposerDraft(form){
 if(!form?.matches(GUARDED))return;
 delete form.dataset.dirty;
 try{for(const id of [form.dataset.id||'new','new'])localStorage.removeItem(`deeptrack:composer:${form.dataset.lesson}:${form.dataset.level}:${form.dataset.slot}:${id}`);}catch{}
}

export function confirmLeaveComposer(){
 if(!guardedForm())return true;
 return confirm('Phiếu đang soạn chưa được lưu lên hệ thống.\n\nBản nháp chữ vẫn được giữ trên máy này để mở lại, nhưng ảnh và file đã chọn sẽ phải chọn lại.\n\nĐóng trình soạn?');
}

// Offer the stored draft when the composer opens for the same lesson, level and worksheet.
export function offerComposerDraft(form,{e,date}){
 if(!form?.matches(GUARDED)||form.querySelector('[data-composer-draft]'))return;
 let draft;try{draft=JSON.parse(localStorage.getItem(keyOf(form))||'null');}catch{}
 if(!draft?.values)return;
 const current=snapshot(form);if(Object.entries(draft.values).every(([k,v])=>current[k]===v))return;
 const box=document.createElement('div');box.className='composer-draft notice';box.dataset.composerDraft='';box.setAttribute('role','status');
 box.innerHTML=`<p><strong>Có bản nháp chưa lưu</strong> · ${e(date(draft.at))}. Khôi phục nội dung chữ đã nhập?</p><div class="composer-draft-actions"><button type="button" class="btn btn-primary btn-sm" data-draft="restore">Khôi phục</button><button type="button" class="btn btn-sm" data-draft="discard">Bỏ bản nháp</button></div>`;
 form.prepend(box);
 box.addEventListener('click',event=>{
  const choice=event.target.closest('[data-draft]')?.dataset.draft;if(!choice)return;
  if(choice==='restore'){for(const el of fields(form)){if(!(el.name in draft.values))continue;if(el.type==='checkbox')el.checked=draft.values[el.name];else el.value=draft.values[el.name];el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}form.dataset.dirty='true';}
  else{try{localStorage.removeItem(keyOf(form));}catch{}}
  box.remove();
 });
}

// Warn (never block) when another worksheet of the same lesson and level already uses this title.
export function warnDuplicateTitle(form,lessons=[]){
 if(!form?.matches(GUARDED))return;
 const input=form.elements.namedItem('title');if(!input)return;
 const lesson=lessons.find(l=>l.id===form.dataset.lesson),title=input.value.trim().toLocaleLowerCase('vi'),level=Number(form.dataset.level);
 const clash=title&&(lesson?.worksheets||[]).some(w=>w.level===level&&w.id!==form.dataset.id&&w.state!=='withdrawn'&&String(w.title||'').trim().toLocaleLowerCase('vi')===title);
 let note=form.querySelector('[data-title-warning]');
 if(!clash){note?.remove();return;}
 if(!note){note=document.createElement('p');note.dataset.titleWarning='';note.className='notice warning small';note.setAttribute('role','status');input.after(note);}
 note.textContent='Mức này đã có phiếu cùng tên. Nên đặt tên phân biệt (ví dụ thêm trọng tâm) để học sinh và thống kê không bị nhầm.';
}
