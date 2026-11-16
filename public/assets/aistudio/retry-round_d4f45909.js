import {quizQuestionMarkup} from './quiz-question.js';
import {translateUI} from './i18n.js';
// "Kết quả → luyện lại câu sai → kiểm tra lại" for online multiple-choice worksheets.
// A retry is practice on the same questions: it never changes the worksheet score, level or XP.
export function createRetryRound({api,e,button,showModal,openAttemptById}){
 const modal=()=>document.querySelector('#modal');
 const compare=r=>`Lần đầu: ${r.before??0}/${r.total} · Làm lại: ${r.correct}/${r.total} (cùng câu)`;
 const focusMarkup=s=>{const last=s.rounds[0],list=n=>n.join(', ');
  if(!s.missed.length)return `<section class="retry-focus is-clear" aria-label="Em cần sửa gì trước"><div class="retry-focus-head"><h3>Em cần sửa gì trước</h3><span class="pill green">Đúng ${s.correct}/${s.total} câu</span></div><p>Phiếu này không có câu cần luyện lại.</p></section>`;
  return `<section class="retry-focus" aria-label="Em cần sửa gì trước"><div class="retry-focus-head"><h3>Em cần sửa gì trước</h3><span class="pill blue">Đúng ${s.correct}/${s.total} câu</span></div><ul>${s.wrong.length?`<li>Câu chưa đúng: <strong>${list(s.wrong)}</strong></li>`:''}${s.blank.length?`<li>Câu bỏ trống: <strong>${list(s.blank)}</strong></li>`:''}${s.topics.length?`<li>Chủ đề giáo viên gắn cho các câu này: <span translate="no">${s.topics.map(t=>e(t.name)+' ('+t.count+')').join(', ')}</span></li>`:''}</ul><p class="small muted">Câu sai cho biết chỗ cần xem lại, không phải kết luận về năng lực của em. Đọc lời giải của thầy cô, rồi làm lại đúng những câu này.</p>${last?`<p class="retry-last" data-retry-last>${compare({...last,before:0})}</p>`:''}<div class="retry-focus-actions">${s.open?button('Tiếp tục lượt luyện lại','retry-open',s.open,true):button(last?'Luyện lại các câu sai lần nữa':'Luyện lại các câu sai','retry-start',s.attemptId,true)}<span class="small muted">Không đổi điểm phiếu, mức và XP.</span></div></section>`;};
 // Placed above the question list of a submitted online worksheet; skipped silently when unavailable.
 async function mountFocus(attempt){
  if(!attempt.submitted||!attempt.worksheet||attempt.documentQuiz)return;
  let s;try{s=await api('/attempts/'+encodeURIComponent(attempt.id)+'/retry');}catch{return;}
  const form=document.querySelector('#attempt-form');if(!form||form.dataset.id!==attempt.id||form.querySelector('.retry-focus'))return;
  const list=form.querySelector('.native-question-list');if(!list)return;list.insertAdjacentHTML('beforebegin',focusMarkup(s));translateUI(list.previousElementSibling);
 }
 function roundDialog(r){
  const title=(r.submitted?'Kết quả luyện lại':'Luyện lại câu sai')+` · Phiếu ${r.slot} · Mức ${r.level}`;
  const questions=r.questions.map((q,i)=>`<div class="retry-question"><p class="retry-origin">Câu ${q.number} trong phiếu${q.topic?` · <span translate="no">${e(q.topic)}</span>`:''}</p>${quizQuestionMarkup(q,i,{submitted:Boolean(r.submitted),selected:r.answers||{},prefix:'retry-question'})}</div>`).join('');
  if(!r.submitted)return showModal(title,`<p class="notice neutral">Lượt này gồm <strong>${r.total}</strong> câu em làm chưa đúng ở Phiếu ${r.slot}, giữ nguyên đề và đổi thứ tự đáp án. Hệ thống chấm như phiếu thường nhưng không tính vào điểm phiếu, mức hay XP.</p><form id="retry-form" class="retry-form" data-id="${e(r.id)}">${questions}<div class="form-error" role="alert"></div><div class="form-actions">${button('Quay lại kết quả','retry-back',r.attemptId)}<button class="btn btn-primary" type="submit">Nộp lượt luyện lại</button></div></form>`);
  const all=r.correct===r.total;
  showModal(title,`<section class="retry-compare" aria-label="So sánh trên cùng câu"><div class="retry-compare-cell"><span>Lần đầu</span><b>${r.before}/${r.total}</b></div><span class="retry-compare-arrow" aria-hidden="true">→</span><div class="retry-compare-cell ${all?'is-good':'is-fair'}"><span>Làm lại</span><b>${r.correct}/${r.total}</b></div></section><p class="retry-compare-line"><strong>${compare(r)}</strong></p><p class="small muted">Đây là lượt làm lại đúng các câu đã sai, sau khi em đã xem lời giải. Điểm phiếu, mức và XP giữ nguyên.${all?'':' Câu vẫn chưa đúng có lời giải của thầy cô ngay bên dưới.'}</p><div class="retry-review">${questions}</div><div class="form-actions">${button('Quay lại kết quả','retry-back',r.attemptId)}${all?'':button('Luyện lại lần nữa','retry-start',r.attemptId)}${button('Đóng','close','',all)}</div>`);
 }
 const openRound=async id=>roundDialog(await api('/retry-rounds/'+encodeURIComponent(id)));
 async function click(action,id){
  if(action==='retry-start'){const r=await api('/attempts/'+encodeURIComponent(id)+'/retry','POST',{});await openRound(r.id);return true;}
  if(action==='retry-open'){await openRound(id);return true;}
  if(action==='retry-back'){await openAttemptById(id);return true;}
  return false;
 }
 async function submit(form,values){
  if(form.id!=='retry-form')return false;
  const r=await api('/retry-rounds/'+encodeURIComponent(form.dataset.id)+'/submit','POST',{answers:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v)]))});
  // The dialog itself scrolls under a sticky title; start the result at the before/after cards.
  roundDialog(r);if(modal())modal().scrollTop=0;return true;
 }
 return {mountFocus,click,submit};
}
// Teacher view of a graded attempt: retries are listed apart and never replace the submitted worksheet.
export const retryTeacherMarkup=(rounds,{e,dateTime})=>rounds?.length?`<div class="notice neutral retry-teacher-note"><strong>Học sinh tự luyện lại câu sai · không tính điểm</strong><ul>${rounds.map(r=>`<li>Câu ${e(r.numbers.join(', '))} · Lần đầu: 0/${r.total} · Làm lại: ${r.correct}/${r.total} (cùng câu) · ${e(dateTime(r.submitted))}</li>`).join('')}</ul><p class="small muted">Điểm, mức và “Lượt nộp gần nhất” vẫn theo phiếu đã nộp ở trên.</p></div>`:'';
