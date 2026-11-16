// Ask once before a student hands in a worksheet. Unanswered questions are left to each quiz's own check;
// time-out submission happens on the server and never passes through here.
export function mountSubmitConfirm(){
 document.addEventListener('submit',event=>{
  const form=event.target;
  if(form.id!=='attempt-form'||form.dataset.confirmed==='1'||form.closest('[data-exam-submitted="true"]'))return;
  const groups=[...new Set([...form.querySelectorAll('input[type="radio"]')].map(input=>input.name))];
  if(!groups.length||groups.some(name=>!form.querySelector(`input[name="${CSS.escape(name)}"]:checked`)))return;
  event.preventDefault();event.stopImmediatePropagation();
  const root=form.closest('dialog')||document,marked=root.querySelectorAll('.is-marked').length,submitter=event.submitter;
  root.querySelector('.submit-confirm')?.remove();
  const box=document.createElement('div');box.className='submit-confirm';box.setAttribute('role','alertdialog');box.setAttribute('aria-label','Xác nhận nộp bài');
  box.innerHTML=`<p class="submit-confirm-title">Nộp bài ngay?</p><p>Em đã trả lời <strong>${groups.length}/${groups.length}</strong> câu${marked?` · <strong>${marked}</strong> câu đang đánh dấu xem lại`:''}. Sau khi nộp sẽ không sửa được đáp án.</p><div class="submit-confirm-actions"><button type="button" class="btn" data-confirm="back">Xem lại</button><button type="button" class="btn btn-primary" data-confirm="submit">Nộp bài</button></div>`;
  (submitter?.parentElement||form).insertBefore(box,submitter||null);
  box.querySelector('[data-confirm="submit"]').focus();
  box.addEventListener('click',click=>{
   const choice=click.target.closest('[data-confirm]')?.dataset.confirm;if(!choice)return;
   box.remove();
   if(choice==='submit'){form.dataset.confirmed='1';form.requestSubmit(submitter&&form.contains(submitter)?submitter:undefined);}
   else root.querySelector('.is-marked')?.click();
  });
 },true);
}
