import {uiIcon} from './ui-icons.js';
import {withTransition} from './ui-transition.js';
import {getLanguage} from './i18n.js';
export function createClassroomUI({api,e,icon,showModal,toast,reload,getState,resetFilters}){
 const tr=(vi,en)=>getLanguage()==='en'?en:vi;
 let preview=null,previewCode='',classes=[];
 const label=w=>w.kind==='homeroom'?tr('Chủ nhiệm','Homeroom'):w.subject;
 const selected=w=>{const u=getState().user;return w.classId===u.classId&&w.kind===u.workspaceRole&&w.subject===u.subject;};
 const error='<div class="form-error" role="alert"></div>';
 const cancel=()=>`<button class="btn" type="button" data-action="close">${tr('Đóng','Close')}</button>`;
 async function switchSpace(index){
  const w=getState().workspaces[Number(index)];if(!w)return;
  await withTransition(tr('Đang chuyển lớp…','Switching workspace…'),async()=>{const stay=w.kind==='subject'&&getState().user.workspaceRole!=='homeroom'&&['#tasks','#lessons','#progress','#forum','#notifications'].includes(location.hash);await api('/workspaces','POST',w);resetFilters();document.querySelector('#modal').close();
   // Switching between two subject classes keeps the page the teacher is on (lessons stay on lessons).
   if(!stay)history.replaceState(null,'','/#overview');await reload();});
 }
 function mount(){
  const s=getState();
  if(s.user.role==='teacher'){
   const target=document.querySelector('.workspace');if(!target)return;
   target.innerHTML=`<div class="workspace-context"><span class="workspace-caption">${s.user.workspaceRole==='homeroom'?tr('KHÔNG GIAN CHỦ NHIỆM','HOMEROOM WORKSPACE'):tr('KHÔNG GIAN GIẢNG DẠY','TEACHING WORKSPACE')}</span><button type="button" class="classroom-switch ${s.user.workspaceRole==='homeroom'?'special-homeroom':''}" data-action="classroom-spaces" aria-haspopup="dialog"><span class="context-icon">${icon('users')}</span><span class="context-copy"><strong>${tr('Lớp','Class')} ${e(s.user.classId)}</strong><small>${e(s.user.workspaceRole==='homeroom'?tr('Giáo viên chủ nhiệm','Homeroom teacher'):s.user.subject)}</small></span><span aria-hidden="true">${uiIcon('chevronDown')}</span></button><span class="context-hint">${tr('Chuyển lớp, môn hoặc vai trò','Switch class, subject or role')}</span>${s.user.workspaceRole!=='homeroom'&&(s.workspaces||[]).some(w=>w.kind==='homeroom')?`<button type="button" class="btn homeroom-space-entry" data-action="classroom-spaces">${icon('users')}${tr('Giáo viên chủ nhiệm','Homeroom teacher')}</button>`:''}</div>`;
  }else if(s.view==='overview'&&!s.user.managedEnrollment){
   document.querySelector('.welcome-class')?.insertAdjacentHTML('beforeend',`<button class="btn btn-sm classroom-student-entry" data-action="classroom-mine">${icon('plus')}${tr('Tham gia lớp bằng mã','Join with a class code')}</button>`);
  }
 }
 async function spaces(){
  classes=await api('/classrooms');const list=getState().workspaces||[];
  showModal(tr('Không gian của tôi','My workspaces'),`<p class="muted">${tr('Chọn lớp và vai trò đang làm việc. Một tài khoản dùng cho mọi phân công.','Choose the class and role you are working in. One account covers all assignments.')}</p><div class="space-picker-tools"><input type="search" id="space-picker-search" placeholder="${tr('Tìm lớp hoặc môn…','Find class or subject…')}" aria-label="Tìm không gian"></div><div class="classroom-groups space-picker-scroll">${['subject','homeroom'].map(kind=>`<section class="${kind==='homeroom'?'homeroom-space-group':''}"><h3>${kind==='subject'?tr('Giảng dạy bộ môn','Subject teaching'):tr('Giáo viên chủ nhiệm','Homeroom teacher')}</h3><div class="classroom-list">${list.map((w,i)=>({w,i})).filter(x=>x.w.kind===kind).sort((x,y)=>String(x.w.classId).localeCompare(String(y.w.classId),'vi',{numeric:true})||String(x.w.subject||'').localeCompare(String(y.w.subject||''),'vi')).map(({w,i})=>`<button type="button" data-space-search="${e((w.classId+' '+w.subject).toLocaleLowerCase('vi'))}" class="classroom-choice ${selected(w)?'is-current':''}" data-action="classroom-select" data-id="${i}"><span class="classroom-choice-icon">${icon(kind==='subject'?'book':'users')}</span><span><strong>${e(w.classId)}${w.subject?' · '+e(w.subject):''}</strong><small>${w.archivedAt?tr('Lưu trữ · Chỉ xem','Archived · Read only'):selected(w)?tr('Đang sử dụng','Current workspace'):e(label(w))}</small></span>${selected(w)?icon('check'):icon('arrow')}</button>`).join('')||`<p class="small muted">${tr('Chưa có phân công.','No assignments yet.')}</p>`}</div></section>`).join('')}</div>${getState().user.managedEnrollment?'<p class="muted">Lớp và phân công do quản trị viên quản lý.</p>':''}<div class="form-actions" ${getState().user.managedEnrollment?'hidden':''}><button class="btn" data-action="classroom-manage">${tr('Mã tham gia lớp','Class invitation codes')}</button><button class="btn btn-primary" data-action="classroom-new">${icon('plus')}${tr('Tạo lớp mới','Create a class')}</button></div>`);
 }
 async function manage(){
  classes=await api('/classrooms');showModal(tr('Mã tham gia lớp','Class invitation codes'),`<p class="muted">${tr('Mã chỉ dành cho học sinh tham gia lớp. Khi tạo mã mới, mã cũ của lớp này sẽ hết hiệu lực.','Codes let students join a class. Generating a new code invalidates the previous code for that class.')}</p><div class="classroom-list">${classes.map(c=>`<div class="classroom-code-row"><span><strong>${e(c.classId)} · ${e(label(c))}</strong><small>${c.students} ${tr('học sinh','students')} · ${e(c.teacher)}</small></span><button class="btn btn-sm" data-action="classroom-code-confirm" data-id="${e(c.id)}">${c.hasCode?tr('Thay mã','Replace code'):tr('Tạo mã','Generate code')}</button></div>`).join('')||`<p>${tr('Chưa có lớp được phân công.','No classes assigned.')}</p>`}</div><div class="form-actions">${cancel()}</div>`);
 }
 function newClass(){
  showModal(tr('Tạo không gian lớp','Create a class workspace'),`<form id="classroom-create-form"><label>${tr('Loại không gian','Workspace type')}<select name="kind"><option value="subject">${tr('Lớp bộ môn','Subject class')}</option><option value="homeroom">${tr('Lớp chủ nhiệm mới','New homeroom class')}</option></select></label><label>${tr('Tên lớp','Class name')}<input name="classId" required minlength="2" maxlength="40" placeholder="10A2"></label><label data-classroom-subject>${tr('Môn học','Subject')}<select name="subject">${['Toán','Ngữ Văn','Tiếng Anh','Vật lí','Hóa học','Sinh học','Tin học'].map(s=>`<option>${s}</option>`).join('')}</select></label><p class="small muted">${tr('Lớp bộ môn có danh sách học sinh tham gia riêng. Lớp hành chính đã tồn tại cần nhà trường xác nhận phân công chủ nhiệm.','Subject classes have their own enrolled students. An existing homeroom requires an assignment confirmed by the school.')}</p>${error}<div class="form-actions">${cancel()}<button class="btn btn-primary" type="submit">${tr('Tạo lớp','Create class')}</button></div></form>`);
  const form=document.querySelector('#classroom-create-form');form.elements.kind.addEventListener('change',()=>{form.querySelector('[data-classroom-subject]').hidden=form.elements.kind.value==='homeroom';});
 }
 async function mine(){
  classes=await api('/classrooms');showModal(tr('Lớp của em','My classes'),`<p class="muted">${tr('Nhập mã cô cung cấp để tham gia lớp hành chính hoặc lớp bộ môn.','Enter your teacher’s code to join a homeroom or subject class.')}</p><form id="classroom-preview-form"><label>${tr('Mã tham gia lớp','Class code')}<input name="code" required maxlength="120" autocomplete="off" placeholder="${tr('Nhập mã lớp','Enter class code')}"></label>${error}<div class="form-actions"><button class="btn btn-primary" type="submit">${tr('Kiểm tra mã','Check code')}</button></div></form><h3 class="spaced">${tr('Đã tham gia','Joined classes')}</h3><div class="classroom-list">${classes.map(c=>`<div class="classroom-code-row"><span><strong>${e(c.classId)} · ${e(label(c))}</strong><small>${e(c.teacher)}</small></span>${icon('check')}</div>`).join('')||`<p class="muted">${tr('Chưa tham gia lớp bộ môn bằng mã.','No subject classes joined with a code yet.')}</p>`}</div>`);
 }
 async function click(action,id){
  if(!action.startsWith('classroom-'))return false;
  if(action==='classroom-spaces')await spaces();
  if(action==='classroom-select')await switchSpace(id);
  if(action==='classroom-manage')await manage();
  if(action==='classroom-new')newClass();
  if(action==='classroom-mine')await mine();
  if(action==='classroom-code-confirm'){
   const c=classes.find(c=>c.id===id);if(!c)return true;
   if(c.hasCode)showModal(tr('Thay mã tham gia?','Replace invitation code?'),`<p>${tr('Mã cũ sẽ ngừng dùng cho lượt tham gia mới. Học sinh đã vào lớp vẫn được giữ nguyên.','The old code will stop accepting new joins. Existing members stay enrolled.')}</p><div class="form-actions">${cancel()}<button class="btn btn-primary" data-action="classroom-code" data-id="${e(id)}">${tr('Thay mã','Replace code')}</button></div>`);
   else await click('classroom-code',id);
  }
  if(action==='classroom-code'){
   const c=await api('/classrooms/'+encodeURIComponent(id)+'/code','POST',{});showModal(tr('Mã tham gia lớp','Class invitation code'),`<p>${e(c.classId)} · ${e(label(c))}</p><div class="pair-code classroom-generated-code" translate="no">${e(c.code)}</div><p class="small muted">${tr('Sao chép và gửi cho học sinh. Mã chỉ hiển thị ở lần tạo này; có thể thay mã nếu cần.','Copy and share this code with students. It is displayed only when generated; you can replace it later.')}</p><div class="form-actions"><button class="btn" data-action="classroom-copy" data-id="${e(c.code)}">${tr('Sao chép mã','Copy code')}</button>${cancel()}</div>`);
  }
  if(action==='classroom-copy'){try{await navigator.clipboard.writeText(id);toast(tr('Đã sao chép mã lớp.','Class code copied.'));}catch{toast(tr('Hãy chọn và sao chép mã đang hiển thị.','Select and copy the displayed code.'));}}
  if(action==='classroom-join'){
   if(!preview||!previewCode)return true;await api('/classrooms/join','POST',{code:previewCode});document.querySelector('#modal').close();await reload();toast(tr('Đã tham gia lớp.','Class joined.'));preview=null;previewCode='';
  }
  return true;
 }
 async function submit(form,values){
  if(form.id==='classroom-create-form'){
   await api('/classrooms','POST',values);await reload();await spaces();toast(tr('Đã tạo lớp. Tạo mã để mời học sinh.','Class created. Generate a code to invite students.'));return true;
  }
  if(form.id==='classroom-preview-form'){
   preview=await api('/classrooms/preview','POST',{code:values.code});previewCode=values.code;
   showModal(tr('Xác nhận tham gia lớp','Confirm class enrollment'),`<div class="classroom-preview"><span class="classroom-choice-icon">${icon('users')}</span><h3>${e(preview.classId)}</h3><p>${e(label(preview))}</p><p>${tr('Giáo viên','Teacher')}: ${e(preview.teacher||tr('Giáo viên quản lý lớp','Class teacher'))}</p></div><div class="form-actions">${cancel()}<button class="btn btn-primary" data-action="classroom-join">${preview.joined?tr('Đã tham gia · Xác nhận lại','Already joined · Confirm'):tr('Tham gia lớp','Join class')}</button></div>`);return true;
  }
  return false;
 }
 document.addEventListener('input',event=>{if(event.target.id!=='space-picker-search')return;const q=event.target.value.toLocaleLowerCase('vi').trim();document.querySelectorAll('[data-space-search]').forEach(el=>el.hidden=!el.dataset.spaceSearch.includes(q));});
 return {mount,click,submit};
}
