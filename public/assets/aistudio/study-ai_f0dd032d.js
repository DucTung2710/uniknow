// Giai đoạn 1 (giao diện): ô "Em thấy khó nhất ở đâu?", gợi ý phiếu sau check-in,
// lời giải chi tiết sau khi nộp phiếu và công tắc "AI giải thích" cho giáo viên.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const para=v=>esc(v).replace(/\r?\n/g,'<br>');
export const DIFFICULTY_CHIPS=['Chưa nắm kiến thức nền','Hay quên công thức','Không biết bắt đầu từ đâu','Tính toán hay nhầm','Đọc đề chưa kỹ','Chưa biết vận dụng vào bài'];

export function difficultyField(value=''){
 return `<div class="field difficulty-field"><label for="difficulty-input">Em thấy khó nhất ở đâu?</label><textarea id="difficulty-input" name="difficulty" required minlength="5" maxlength="500" rows="3" placeholder="Ví dụ: Em chưa hiểu cách đổi dấu khi chuyển vế bất phương trình…">${esc(value)}</textarea><div class="difficulty-chips" aria-label="Gợi ý nhanh">${DIFFICULTY_CHIPS.map(c=>`<button type="button" class="chip-btn" data-difficulty-chip="${esc(c)}">+ ${esc(c)}</button>`).join('')}</div><span class="small muted">Viết tự do, ít nhất 5 ký tự. Có thể bấm gợi ý để chèn nhanh.</span></div>`;
}
// Chèn nội dung chip vào ô tự nhập (không dùng data-action để tránh trùng bộ xử lý chung).
document.addEventListener('click',ev=>{const chip=ev.target.closest?.('[data-difficulty-chip]');if(!chip)return;ev.preventDefault();const box=chip.closest('form')?.querySelector('[name="difficulty"]');if(!box)return;const add=chip.dataset.difficultyChip;box.value=box.value.trim()?box.value.trim().replace(/[.;,]?$/,'; ')+add:add;box.focus();});
export function validateDifficulty(v){if(String(v||'').trim().length<5)throw Error('Hãy viết ít nhất 5 ký tự ở mục “Em thấy khó nhất ở đâu?”.');}

const modeLabel={ai:'AI đánh giá',rules:'Chọn theo thông tin phiếu',unavailable:'Chưa dùng AI · chọn theo quy tắc',fallback:'AI tạm lỗi · chọn theo quy tắc',empty:'Chưa có phiếu'};
export function recommendationMarkup(r){
 if(!r)return '';
 // A worksheet the teacher never renamed carries an internal code such as "Phiếu 3-1"; students see slot and level.
 const name=w=>{const title=String(w.title||'').trim(),coded=!title||/^Phiếu\s+\d+-\d+$/i.test(title)||/^Phiếu mức\s+\d+$/i.test(title);return coded?`Phiếu ${esc(w.slot)}`:/^Phiếu\s/i.test(title)?esc(title):`Phiếu ${esc(w.slot)} · ${esc(title)}`;};
 // Identical reasons do not help choose; say once that either worksheet is fine.
 const sameReason=r.worksheets?.length>1&&r.worksheets.every(w=>w.reason===r.worksheets[0].reason);
 // Only an AI-made suggestion is labelled; how the rule-based one was produced is of no use to a student.
 const modePill=r.mode==='ai'||r.mode==='empty'?`<span class="pill ${r.mode==='ai'?'blue':'gray'}">${esc(modeLabel[r.mode])}</span>`:'';
 return `<section class="recommendation-card" aria-label="Đánh giá và phiếu gợi ý"><div class="recommendation-head"><strong>Đánh giá &amp; phiếu gợi ý</strong>${modePill}</div><p>${para(r.evaluation)}</p>${r.weakness&&r.mode==='ai'?`<p class="small"><b>Điểm cần củng cố:</b> ${esc(r.weakness)}</p>`:''}${r.notice?`<p class="small muted">${esc(r.notice)}</p>`:''}${r.worksheets?.length?`<ol class="recommendation-list">${r.worksheets.map(w=>`<li><b>${name(w)}</b><span class="small muted"> · Mức ${esc(r.level)}</span>${sameReason?'':`<p class="small">${esc(w.reason)}</p>`}</li>`).join('')}</ol>${sameReason?'<p class="small">Hai phiếu cùng mức, làm phiếu nào trước cũng được.</p>':''}<p class="small muted">Bấm “Chọn phiếu đề xuất” để chọn phiếu em muốn luyện.</p>`:''}</section>`;
}

export async function fetchRecommendation(api,checkinId){try{return await api('/recommendations','POST',{checkinId});}catch{return null;}}

function explanationCard(q,mode){
 const teacher=q.teacherExplanation?`<div class="exp-block"><h4>Lời giải của giáo viên</h4><p>${para(q.teacherExplanation)}</p></div>`:'';
 const ai=q.aiExplanation?`<div class="exp-block is-ai"><h4>Giải thích <span class="ai-tag">AI</span></h4><p>${para(q.aiExplanation)}</p></div>`:'';
 const none=!teacher&&!ai?`<div class="exp-block"><p class="small muted">Phiếu này chưa có lời giải chi tiết.</p></div>`:'';
 const wrong=q.whyOthersWrong?.length?`<div class="exp-block"><h4>Vì sao các đáp án khác sai? <span class="ai-tag">AI</span></h4><ul>${q.whyOthersWrong.map(w=>`<li><b>${esc(w.option)}.</b> ${esc(w.reason)}</li>`).join('')}</ul></div>`:'';
 const ext=q.extension?`<div class="exp-block is-extension"><h4>Mở rộng kiến thức <span class="ai-tag">AI</span></h4><p>${para(q.extension)}</p></div>`:'';
 const comment=`<div class="exp-block is-comment"><h4>Nhận xét &amp; định hướng${q.commentSource==='ai'?' <span class="ai-tag">AI</span>':''}</h4><p>${esc(q.comment)}</p></div>`;
 return `<div class="study-explanation ${q.isCorrect?'is-right':'is-wrong'}" data-study-explanation><div class="exp-answer"><span class="exp-correct">Đáp án đúng: <b>${esc(q.correctLetter)}</b></span>${q.pickedLetter?`<span class="exp-picked ${q.isCorrect?'right':'wrong'}">Em chọn: ${esc(q.pickedLetter)} ${q.isCorrect?'✓':'✗'}</span>`:'<span class="exp-picked wrong">Chưa trả lời</span>'}</div>${teacher}${ai}${none}${wrong}${ext}${comment}</div>`;
}

/** Gắn lời giải chi tiết vào từng câu (#paper-question-N) của phiếu đã nộp. */
export async function mountExplanations(api,attemptId,root=document){
 const host=root.querySelector('#modal .modal-content')||root;
 let status=host.querySelector('[data-study-status]');
 if(!status){status=document.createElement('div');status.className='notice neutral spaced';status.dataset.studyStatus='';status.setAttribute('role','status');status.textContent='Đang tải lời giải chi tiết…';const first=host.querySelector('#paper-question-1');(first?.parentElement||host).insertBefore(status,first||null);}
 let data;try{data=await api('/attempts/'+encodeURIComponent(attemptId)+'/explanations');}catch(error){status.textContent='Chưa tải được lời giải: '+error.message;return null;}
 const note={ai:'Lời giải giáo viên hiển thị trước; phần gắn nhãn AI là bổ sung.',off:'Giáo viên chưa bật “AI giải thích” cho phiếu này · hiển thị lời giải của giáo viên.',unavailable:'Chưa dùng AI (chưa cấu hình khoá) · hiển thị lời giải của giáo viên.',fallback:'AI tạm thời không phản hồi · hiển thị lời giải của giáo viên.'}[data.mode]||'';
 const right=data.questions.filter(q=>q.isCorrect).length;
 status.innerHTML=`<strong>Đúng ${right}/${data.questions.length} câu.</strong> ${esc(note)}<div class="study-result-strip">${data.questions.map(q=>`<a href="#paper-question-${q.number}" class="study-dot ${q.isCorrect?'is-right':'is-wrong'}" data-action="paper-jump" data-id="${q.number}">${q.number}</a>`).join('')}</div>`;
 for(const q of data.questions){const box=host.querySelector('#paper-question-'+q.number);if(!box)continue;box.querySelectorAll('.explanation,.paper-explanation-box,[data-study-explanation]').forEach(n=>n.remove());box.insertAdjacentHTML('beforeend',explanationCard(q,data.mode));}
 return data;
}

/** Công tắc "AI giải thích" theo từng phiếu (giáo viên). */
export async function mountAiToggle(api,worksheetId,root=document){
 if(!worksheetId)return;const host=root.querySelector('#modal .modal-content');if(!host||host.querySelector('[data-ai-explain-toggle]'))return;
 let state;try{state=await api('/online-worksheets/'+encodeURIComponent(worksheetId)+'/ai-explain');}catch{return;}
 const wrap=document.createElement('div');wrap.className='ai-explain-toggle notice neutral';wrap.innerHTML=`<label><input type="checkbox" data-ai-explain-toggle ${state.enabled?'checked':''}> <b>AI giải thích</b></label><p class="small muted">Bật: sau khi học sinh nộp, lời giải của thầy cô hiển thị trước, AI bổ sung nhận xét, “vì sao đáp án khác sai”, mở rộng kiến thức. Câu chưa có lời giải sẽ được AI giải và gắn nhãn “AI”.</p><span class="small" role="status"></span>`;
 const h=host.querySelector('h2,h3');(h?.nextSibling?host.insertBefore(wrap,h.nextSibling):host.prepend(wrap));
 const box=wrap.querySelector('input'),msg=wrap.querySelector('[role="status"]');
 box.addEventListener('change',async()=>{box.disabled=true;try{const r=await api('/online-worksheets/'+encodeURIComponent(worksheetId)+'/ai-explain','PUT',{enabled:box.checked});box.checked=r.enabled;msg.textContent=r.enabled?'Đã bật AI giải thích.':'Đã tắt AI giải thích.';}catch(error){box.checked=!box.checked;msg.textContent=error.message;}finally{box.disabled=false;}});
}
