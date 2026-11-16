export function createPilotUI({api,getState,showModal,e,toast}){
 const forms=new Map([['lesson-online-form','worksheet'],['lesson-upload-form','worksheet'],['paper-upload-form','worksheet'],['paper-review-form','worksheet'],['assignment-form','assignment']]);
 let timer=null,lastTick=performance.now(),lastInput=0,pendingScan=false;
 const english=()=>document.documentElement.lang==='en',txt=(vi,en)=>english()?en:vi;
 const safe=promise=>promise.catch(()=>null);
 function start(form){
  if(timer?.form===form)return;
  finish('closed');
  if(getState().user?.role!=='teacher'||!forms.has(form.id)||sessionStorage.getItem('pilot:timing-off')==='1')return;
  const t={form,feature:forms.get(form.id),activeMs:0,ended:false,lastFlush:performance.now()};timer=t;lastTick=performance.now();lastInput=lastTick;
  t.ready=safe(api('/pilot/session','POST',{feature:t.feature}));
 }
 // Mount the notice before the form is painted. Inserting it on pointerdown
 // moves the clicked control before pointerup and can swallow the first click.
 function mountTimingNote(form){
  if(getState().user?.role!=='teacher'||!forms.has(form.id)||sessionStorage.getItem('pilot:timing-off')==='1'||form.querySelector('.pilot-timing-note'))return;
  const note=document.createElement('div');note.className='pilot-timing-note';note.innerHTML=`<span>${txt('Đo thử nghiệm: ước tính thời gian thao tác trong biểu mẫu.','Trial: estimating time spent using this form.')}</span><button type="button">${txt('Tắt đo','Turn off')}</button>`;note.querySelector('button').onclick=()=>{sessionStorage.setItem('pilot:timing-off','1');finish('closed');note.textContent=txt('Đã tắt đo thời gian trong phiên này.','Timing is off for this session.');};form.prepend(note);
 }
 function tick(){const now=performance.now(),delta=Math.min(1000,Math.max(0,now-lastTick));lastTick=now;if(!timer)return;if(!timer.form.isConnected){finish('closed');return;}if(!document.hidden&&document.hasFocus()&&now-lastInput<60000)timer.activeMs+=delta;if(now-timer.lastFlush>=15000){timer.lastFlush=now;void flush(timer,'open');}}
 async function flush(t,status){const r=await t.ready;if(r?.id)await safe(api('/pilot/session','POST',{id:r.id,activeMs:Math.round(t.activeMs),status}));}
 function finish(status){if(!timer)return;tickFinal();const t=timer;timer=null;t.ended=true;void flush(t,status);}
 function tickFinal(){const now=performance.now();if(timer&&!document.hidden&&document.hasFocus()&&now-lastInput<60000)timer.activeMs+=Math.min(1000,Math.max(0,now-lastTick));lastTick=now;}
 for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,ev=>{if(!ev.isTrusted)return;lastInput=performance.now();const form=ev.target.closest?.('form');if(form&&forms.has(form.id))start(form);},true);
 document.addEventListener('visibilitychange',()=>{tickFinal();if(timer)void flush(timer,'open');});window.addEventListener('pagehide',()=>finish('closed'));
 setInterval(tick,1000);
 function apiDone(path,method){if(!timer||!['POST','PATCH'].includes(method))return;const saved=timer.feature==='assignment'?path==='/assignments':/^\/lessons\/[^/]+\/(?:online-worksheets|worksheets)$/.test(path)||/^\/(?:online-worksheets|worksheets)\/[^/]+$/.test(path);if(saved)finish('completed');}
 async function mountRating(el){
  const kind=el.dataset.pilotKind,target=el.dataset.pilotTarget;if(!kind||!target||target==='undefined'||el.dataset.pilotMounted==='yes'||el.querySelector(':scope > .pilot-rating'))return;el.dataset.pilotMounted='yes';
  const box=document.createElement('div');box.className='pilot-rating';box.setAttribute('role','group');box.setAttribute('aria-label',txt('Đánh giá gợi ý AI','Rate AI guidance'));el.append(box);
  const r=await safe(api('/pilot/rating','POST',{kind,target,read:true}));if(!r){box.remove();return;}
  box.innerHTML=`<span>${txt('Gợi ý này có giúp em không?','Was this helpful?')}</span><button type="button" data-value="1">${txt('Hữu ích','Helpful')}</button><button type="button" data-value="0">${txt('Chưa hữu ích','Not helpful')}</button><small role="status" aria-live="polite"></small>`;
  const buttons=[...box.querySelectorAll('button')],status=box.querySelector('small'),paint=value=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.value)===value)));paint(r.value);
  box.onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;ev.stopPropagation();buttons.forEach(x=>x.disabled=true);status.textContent=txt('Đang lưu…','Saving…');try{const result=await api('/pilot/rating','POST',{kind,target,revision:r.revision,value:Number(b.dataset.value)});paint(result.value);status.textContent=txt('Đã ghi nhận. Cảm ơn em!','Saved. Thank you!');}catch(error){status.textContent=error.message;}finally{buttons.forEach(x=>x.disabled=false);}};
 }
 function scan(){pendingScan=false;if(!getState().user)return;document.querySelectorAll('form').forEach(mountTimingNote);document.querySelectorAll('[data-pilot-kind][data-pilot-target]').forEach(el=>void mountRating(el));}
 new MutationObserver(()=>{if(!pendingScan){pendingScan=true;queueMicrotask(scan);}}).observe(document.body,{childList:true,subtree:true});
 async function openReport(){
  const report=await api('/admin/pilot');
  const show=r=>{showModal('Đo thử nghiệm · Tổng hợp ẩn danh',`<section class="pilot-report"><p>Số liệu được ghi từ khi cài bản đo. Chỉ quản trị viên xem được báo cáo này.</p><form id="pilot-report-filter"><label>Từ ngày (UTC)<input type="date" name="from" value="${e(r.from)}" required></label><label>Đến ngày (UTC)<input type="date" name="to" value="${e(r.to)}" required></label><button type="submit" class="btn">Xem báo cáo</button></form><h3>Đánh giá gợi ý AI</h3><p class="small muted">Tự nguyện · mỗi người một đánh giá cho mỗi phiên bản phản hồi. Có thể đổi lựa chọn.</p><table><thead><tr><th>Nguồn</th><th>Số đánh giá</th><th>Hữu ích</th><th>Chưa hữu ích</th></tr></thead><tbody>${r.ratings.map(x=>`<tr><td>${e(x.kind==='chat'?'Hỏi Kiến':x.kind==='files'?'Ôn tập từ file':'Ôn tập trắc nghiệm')}</td><td>${x.responses}</td><td>${x.helpful}</td><td>${x.responses-x.helpful}</td></tr>`).join('')||'<tr><td colspan="4">Chưa có đánh giá.</td></tr>'}</tbody></table><h3>Thao tác của giáo viên</h3><table><thead><tr><th>Thao tác</th><th>Phiên đo</th><th>Đã lưu</th><th>Trung vị thời gian chủ động</th></tr></thead><tbody>${r.timings.map(x=>`<tr><td>${x.feature==='worksheet'?'Soạn / tải phiếu':'Giao nhiệm vụ'}</td><td>${x.sessions}</td><td>${x.completed}</td><td>${x.medianSeconds===null?'Chưa đủ dữ liệu':Math.round(x.medianSeconds)+' giây'}</td></tr>`).join('')}</tbody></table><h3>Hoạt động trong kỳ</h3><p>${r.activity.checkins} kết quả Edunext đã ghi nhận · ${r.activity.onlineSubmitted} lượt nộp trực tuyến · ${r.activity.fileSubmitted} lượt nộp từ file.</p><p class="small muted">Lượt nộp có thể gồm tự nộp khi hết giờ, chưa đồng nghĩa đã chấm hoặc hoàn tất nhiệm vụ.</p><h3>Chọn model</h3><p>${r.routes.reduce((n,x)=>n+x.requests,0)} lượt chọn model đã lưu. Chi tiết trong CSV.</p><details><summary>Cách đọc và giới hạn số liệu</summary>${r.notes.map(n=>`<p>${e(n)}</p>`).join('')}</details><button type="button" class="btn btn-primary" id="pilot-download">Tải CSV tổng hợp ẩn danh</button><p role="status" id="pilot-report-status"></p></section>`);
   document.querySelector('#pilot-download').onclick=()=>{const url=URL.createObjectURL(new Blob([r.csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`deeptrack-trial-${r.from}-${r.to}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
   document.querySelector('#pilot-report-filter').addEventListener('submit',async ev=>{ev.preventDefault();ev.stopImmediatePropagation();const b=ev.currentTarget.querySelector('button'),values=new FormData(ev.currentTarget);b.disabled=true;try{show(await api('/admin/pilot?from='+encodeURIComponent(values.get('from'))+'&to='+encodeURIComponent(values.get('to'))));}catch(error){document.querySelector('#pilot-report-status').textContent=error.message;}finally{b.disabled=false;}},true);
  };show(report);
 }
 return {apiDone,openReport};
}
