import {communityContent} from './community-content.js';
import {choiceText} from './choice-text.js';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Shared by the real attempt and the teacher sandbox. No answer keys before submission.
export function quizQuestionMarkup(q,i,{submitted=false,selected={},teacher=false,prefix='paper-question'}={}){
 const picked=selected[q.id];
 return `<fieldset class="practice-q" id="${e(prefix)}-${i+1}" data-question-id="${e(q.id)}"><legend>${teacher?(i+1)+'. ':''}${communityContent(q.prompt)}</legend>${(q.images||[]).map((src,j)=>`<img class="question-image" src="${e(src)}" alt="Hình ${j+1} của câu ${i+1}" tabindex="0" role="button" aria-label="Phóng to hình ${j+1} của câu ${i+1}" data-quiz-image>`).join('')}<div class="native-options">${q.options.map((o,j)=>`<label class="choice ${submitted&&Number.isInteger(q.correct)&&j===q.correct?'right':submitted&&Number.isInteger(q.correct)&&picked===j?'wrong':''}"><input type="radio" name="${e(q.id)}" value="${j}" ${picked===j?'checked':''} ${submitted?'disabled':'required'}><span>${String.fromCharCode(65+j)}. ${communityContent(choiceText(o))}${submitted&&j===q.correct?' · Đáp án đúng':''}${submitted&&picked===j?' · Đã chọn':''}</span></label>`).join('')}</div>${submitted?`<div class="explanation" translate="no"><strong>Lời giải của giáo viên</strong><p>${communityContent(q.explanation||'Chưa có lời giải.')}</p></div>`:''}</fieldset>`;
}
export function mountQuizImages(root){
 const open=img=>{const dialog=document.createElement('dialog');dialog.className='quiz-image-dialog';const close=document.createElement('button');close.type='button';close.className='btn';close.textContent='Đóng hình';const image=document.createElement('img');image.src=img.src;image.alt=img.alt;dialog.append(close,image);document.body.append(dialog);close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('click',ev=>{if(ev.target===dialog)dialog.close();});dialog.showModal();};
 root.addEventListener('click',ev=>{if(ev.target.matches?.('[data-quiz-image]')){ev.stopPropagation();open(ev.target);}});
 root.addEventListener('keydown',ev=>{if(ev.target.matches?.('[data-quiz-image]')&&['Enter',' '].includes(ev.key)){ev.preventDefault();ev.stopPropagation();open(ev.target);}});
}
