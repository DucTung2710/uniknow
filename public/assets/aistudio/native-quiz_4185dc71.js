import {uiIcon,subjectIcon} from './ui-icons.js';
import {t,getLanguage} from './i18n.js';
import {communityContent,mountCommunityMath} from './community-content.js';
// Level 1 is the strongest result; the name keeps a bigger number from reading as better.
const LEVEL_NAMES={1:['Tốt','Strong'],2:['Khá','Good'],3:['Cần củng cố','Needs practice'],4:['Cần hỗ trợ','Needs support']};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function quizOverviewMarkup({attempt,checkin,assignment}){
 const en=getLanguage()==='en',tr=(a,b)=>en?b:a,info=attempt.worksheet||{},subject=assignment?.subject||info.subject||'',title=info.lessonTitle||assignment?.title||tr('Phiếu luyện tập','Practice worksheet');
 const recommendation=checkin?.recommendation,pick=recommendation?.worksheets?.find(w=>w.id===info.id),feedback=checkin?.teacherFeedback?.summary;
 const guidance=feedback||pick?.reason||recommendation?.evaluation||tr('Đọc kỹ dữ kiện, chọn đáp án và đánh dấu câu cần xem lại. Sau khi nộp, em có thể đối chiếu lời giải và nhận hướng ôn tập.','Read the conditions, choose an answer and mark questions to review. Explanations and study guidance open after submission.');
 const source=feedback?tr('Hướng dẫn của giáo viên','Teacher guidance'):recommendation?.mode==='ai'?tr('AI gợi ý cho em','AI study guidance'):tr('Gợi ý học tập','Study guidance');
 return `<section class="quiz-overview"><div class="quiz-overview-title"><span class="quiz-subject-mark" aria-hidden="true">${subjectIcon(subject)}</span><div><small>${esc(subject)}</small><h2>${esc(title)}</h2><p>${esc(info.title||tr('Phiếu luyện tập','Practice worksheet'))} <span class="quiz-level-tag">${tr('Mức','Level')} ${attempt.level}${LEVEL_NAMES[attempt.level]?' · '+tr(LEVEL_NAMES[attempt.level][0],LEVEL_NAMES[attempt.level][1]):''}</span></p></div></div><div class="quiz-facts"><span>${uiIcon('list')}${attempt.questions.length} ${tr('câu hỏi','questions')}</span><span>${uiIcon('clock')}${Math.round((attempt.durationSeconds||1200)/60)} ${tr('phút','minutes')}</span><span>${tr('Chọn một đáp án mỗi câu','One answer per question')}</span></div>${attempt.submitted?`<div class="quiz-result-summary ${attempt.score>=80?'is-good':attempt.score>=50?'is-fair':'is-low'}"><strong>${tr('Điểm phiếu vừa làm','Worksheet score')}</strong><b>${attempt.score}/100</b><span>${tr('Chọn từng câu để đối chiếu đáp án và lời giải.','Select each question to review its answer and explanation.')}</span></div>`:''}<div class="quiz-overview-grid"><div class="quiz-edunext"><strong>${tr('Điểm Edunext','Edunext score')}</strong><b>${Number.isFinite(checkin?.score)?checkin.score:'—'}<small>/100</small></b></div><div class="quiz-objective"><strong>${tr('Mục tiêu của phiếu','Worksheet goal')}</strong><p>${esc(info.topic||title)} · ${tr('Đối chiếu cách làm, củng cố nội dung còn vướng.','Review your approach and consolidate difficult topics.')}</p></div></div><details class="quiz-guidance" open><summary>${esc(source)}</summary><p>${esc(guidance)}</p></details></section>`;
}
/** Focused question navigation. All radios stay in one form for server drafts. */
export function mountNativeQuiz(form,{questions,submitted,selected,overview='',requestHint,askKien}){
 if(!form)return;
 form.classList.add('focused-quiz');form.noValidate=true;
 const list=form.querySelector('.native-question-list'),cards=[...list.querySelectorAll('.practice-q')],nav=form.querySelector('.native-question-nav');
 form.classList.add('reference-quiz');const main=document.createElement('div');main.className='quiz-learning-main';list.before(main);main.innerHTML=overview;main.append(list);const ov=main.querySelector('.quiz-overview');if(ov){ov.classList.add('is-compact');const more=document.createElement('button');more.type='button';more.className='btn btn-sm quiz-info-toggle';more.setAttribute('aria-expanded','false');more.textContent=getLanguage()==='en'?'Worksheet info':'Thông tin phiếu';more.addEventListener('click',()=>{const open=ov.classList.toggle('is-open');more.setAttribute('aria-expanded',String(open));});ov.querySelector('.quiz-overview-title')?.append(more);}
 const knowledge=document.createElement('section');knowledge.className='quiz-knowledge';const topics=[...new Set(questions.map(q=>q.topic).filter(Boolean))].slice(0,4);
 knowledge.innerHTML='<h3>'+t(getLanguage()==='en'?'Study focus':'Kiến thức trọng tâm')+'</h3>'+(topics.length?'<ul>'+topics.map(x=>'<li>• '+esc(x)+'</li>').join('')+'</ul>':'<p>'+ (getLanguage()==='en'?'Use the worksheet conditions and review explanations after submitting.':'Bám sát điều kiện của đề; đối chiếu lời giải sau khi nộp.')+'</p>');nav.append(knowledge);
 const marked=new Set();try{JSON.parse(sessionStorage.getItem('quiz-marked:'+form.dataset.id)||'[]').forEach(x=>marked.add(x));}catch{}
 for(const [i,card]of cards.entries()){
  const q=questions[i],actions=document.createElement('div');actions.className='quiz-question-actions';const mark=document.createElement('button');mark.type='button';mark.className='btn btn-sm';
  const markLabel=()=>{mark.textContent=marked.has(q.id)?(getLanguage()==='en'?'Marked for review':'Đã đánh dấu'):(getLanguage()==='en'?'Mark for review':'Đánh dấu xem lại');mark.setAttribute('aria-pressed',String(marked.has(q.id)));nav.querySelector('[data-native-question="'+CSS.escape(q.id)+'"]')?.classList.toggle('is-marked',marked.has(q.id));};
  mark.addEventListener('click',()=>{marked.has(q.id)?marked.delete(q.id):marked.add(q.id);try{sessionStorage.setItem('quiz-marked:'+form.dataset.id,JSON.stringify([...marked]));}catch{}markLabel();});markLabel();actions.append(mark);card.append(actions);
  if(!submitted&&requestHint){
   const hint=document.createElement('details');hint.className='quiz-question-hint';hint.innerHTML='<summary>'+uiIcon('spark')+(getLanguage()==='en'?'Hint for this question':'Gợi ý cho câu này')+'</summary>'+(q.hint1?'<p><b>Giáo viên:</b> '+esc(q.hint1)+'</p>':'')+'<p class="small">'+(getLanguage()==='en'?'Ask for a starting point or explain what is confusing.':'Hỏi cách bắt đầu hoặc nói rõ chỗ em đang vướng.')+'</p><textarea rows="2" maxlength="1000" placeholder="'+(getLanguage()==='en'?'What are you unsure about?':'Em chưa hiểu điều gì ở câu này?')+'"></textarea><label class="quiz-hint-consent"><input type="checkbox">'+(getLanguage()==='en'?'Send this question and my request to OpenAI.':'Cho phép gửi câu đang xem và câu hỏi này tới OpenAI.')+'</label><button type="button" class="btn btn-sm" data-inline-hint>'+ (getLanguage()==='en'?'Get an AI hint':'Nhận gợi ý AI')+'</button><div class="quiz-hint-result" role="status"></div>';
   const button=hint.querySelector('button'),result=hint.querySelector('[role=status]');button.addEventListener('click',async()=>{if(!hint.querySelector('input').checked){result.textContent=getLanguage()==='en'?'Confirm before sending.':'Chọn đồng ý trước khi gửi.';return;}button.disabled=true;result.textContent=getLanguage()==='en'?'Ant is thinking…':'Kiến đang nghĩ gợi ý…';try{const r=await requestHint(q,hint.querySelector('textarea').value.trim()||(getLanguage()==='en'?'Give me a short starting hint, without revealing the answer.':'Gợi mở ngắn gọn cách bắt đầu câu này, không tiết lộ đáp án.'));result.innerHTML='<strong>'+(r.mode==='ai'?'Gợi ý AI':'Chưa nhận được gợi ý AI')+'</strong><p>'+communityContent(r.hint||'Chưa có gợi ý. Thử lại hoặc hỏi giáo viên.')+'</p>'+(r.nextQuestion?'<p>'+communityContent(r.nextQuestion)+'</p>':'');await mountCommunityMath(result);}catch(e){result.textContent=e.message;}finally{button.disabled=false;}});card.insertBefore(hint,actions);
  }
 }
 // After submitting, the step-by-step help sits right under the teacher's solution of each question that
 // was wrong or left blank, and the review opens on the first of them.
 const missed=submitted?questions.map((q,i)=>Number.isInteger(q.correct)&&Number(selected?.[q.id])!==q.correct?i:-1).filter(i=>i>=0):[];
 if(submitted&&askKien)for(const i of missed){const ask=document.createElement('button');ask.type='button';ask.className='btn btn-sm quiz-ask-kien';ask.innerHTML=uiIcon('spark')+(getLanguage()==='en'?'Ask Kiến about this question, step by step':'Hỏi Kiến từng bước về câu này');ask.addEventListener('click',async()=>{ask.disabled=true;try{await askKien(i+1,questions[i]);}catch(error){let note=ask.parentElement.querySelector('[data-ask-error]');if(!note){note=document.createElement('span');note.dataset.askError='';note.className='small';note.setAttribute('role','alert');ask.after(note);}note.textContent=error.message;}finally{ask.disabled=false;}});cards[i].querySelector('.quiz-question-actions')?.prepend(ask);}
 const positionKey=(submitted?'quiz-review-position:':'quiz-position:')+form.dataset.id;
 let current=0;try{const stored=sessionStorage.getItem(positionKey);current=stored===null?(missed[0]??0):Math.min(cards.length-1,Math.max(0,Number(stored)||0));}catch{current=missed[0]??0;}
 const header=document.createElement('div');header.className='focused-question-header';header.innerHTML='<span data-current-question></span><span class="focused-mode">'+t(submitted?'Xem lại bài đã nộp':'Chọn một đáp án')+'</span>';list.prepend(header);
 const footer=document.createElement('div');footer.className='focused-question-footer';footer.innerHTML='<button type="button" class="btn" data-native-prev>← '+t('Câu trước')+'</button><span data-current-position></span><button type="button" class="btn btn-primary" data-native-next>'+t('Câu tiếp theo')+' →</button>';list.append(footer);
 const meter=document.createElement('div');meter.className='focused-progress';meter.innerHTML='<span>'+t('Tiến trình làm bài')+'</span><strong data-focused-count></strong><div class="focused-track"><span></span></div>';nav.prepend(meter);
 if(!submitted&&requestHint){const openHint=document.createElement('button');openHint.type='button';openHint.className='btn btn-sm quiz-open-current-hint';openHint.textContent=getLanguage()==='en'?'Hint for this question':'Gợi ý câu đang xem';openHint.addEventListener('click',()=>{const hint=cards[current].querySelector('.quiz-question-hint');if(!hint)return;hint.open=true;hint.scrollIntoView({block:'nearest',behavior:'smooth'});hint.querySelector('textarea').focus({preventScroll:true});});nav.querySelector('.native-submit')?.after(openHint);}
 const update=()=>{
  const answers=submitted?selected:Object.fromEntries(new FormData(form));let count=0;
  for(const [i,q]of questions.entries()){
   const answered=answers[q.id]!==undefined;if(answered)count++;
   const button=nav.querySelector('[data-native-question="'+CSS.escape(q.id)+'"]');if(!button)continue;
   button.classList.toggle('is-current',i===current);button.classList.toggle('is-answered',answered);
   if(submitted&&Number.isInteger(q.correct)){button.classList.toggle('is-right',answered&&Number(answers[q.id])===q.correct);button.classList.toggle('is-wrong',answered&&Number(answers[q.id])!==q.correct);}
   if(i===current)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
  }
  meter.querySelector('[data-focused-count]').textContent=count+'/'+questions.length;nav.querySelector('.native-submit button[type=submit]')?.classList.toggle('is-ready',count===questions.length);
  meter.querySelector('.focused-track>span').style.width=(count/questions.length*100)+'%';
 };
 function show(index,focus=false){
  current=Math.max(0,Math.min(cards.length-1,index));cards.forEach((card,i)=>card.hidden=i!==current);
  header.querySelector('[data-current-question]').textContent=(getLanguage()==='en'?'Question':'Câu')+' '+(current+1)+' / '+cards.length;
  footer.querySelector('[data-current-position]').textContent=(current+1)+' / '+cards.length;
  footer.querySelector('[data-native-prev]').disabled=current===0;footer.querySelector('[data-native-next]').disabled=current===cards.length-1;
  list.scrollTop=0;update();try{sessionStorage.setItem(positionKey,String(current));}catch{}
  if(focus){cards[current].tabIndex=-1;cards[current].focus({preventScroll:true});}
 }
 nav.addEventListener('click',event=>{const button=event.target.closest('[data-native-question]');if(!button)return;event.preventDefault();event.stopPropagation();show(questions.findIndex(q=>q.id===button.dataset.nativeQuestion),true);});
 footer.querySelector('[data-native-prev]').addEventListener('click',()=>show(current-1,true));footer.querySelector('[data-native-next]').addEventListener('click',()=>show(current+1,true));
 form.addEventListener('change',()=>{form.querySelector('.form-error')?.replaceChildren();update();});
 form.addEventListener('submit',event=>{
  if(submitted)return;const answers=Object.fromEntries(new FormData(form)),missing=questions.findIndex(q=>answers[q.id]===undefined);
  if(missing!==-1){event.preventDefault();event.stopPropagation();show(missing,true);form.querySelector('.form-error').textContent=getLanguage()==='en'?'Some questions are unanswered. Review question '+(missing+1)+' before submitting.':'Còn câu chưa trả lời. Em xem lại câu '+(missing+1)+' trước khi nộp nhé.';}
 },true);
 show(current);
}
