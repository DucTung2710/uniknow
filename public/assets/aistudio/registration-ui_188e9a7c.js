import {brandLink} from './ui-icons.js';
export function registrationPage(user,{e,icon,button,editing=false,classOptions=[]}){
 const r=user.registration,needsProfile=!r.submittedAt,edit=needsProfile||editing;
 if(r.status==='rejected')return `<main class="approval-screen">${brandLink()}<section><h1>Cần trao đổi với quản trị viên</h1><p>${e(user.name)} · ${e(user.email)}</p><p>Yêu cầu chưa được chấp nhận. Liên hệ quản trị viên nhà trường để kiểm tra lại thông tin.</p>${button('Đăng xuất','logout')}</section></main>`;
 if(!edit)return `<main class="approval-screen registration-screen">${brandLink()}<section><span class="approval-icon">${icon('clock')}</span><h1>Đã gửi đăng ký</h1><p>Admin sẽ đối chiếu thông tin và xếp lớp hoặc phân công cho bạn.</p><dl class="registration-summary"><div><dt>Họ và tên thật</dt><dd>${e(r.realName)}</dd></div><div><dt>Email Google / tài khoản</dt><dd>${e(user.email)}</dd></div><div><dt>Vai trò đăng ký</dt><dd>${r.requestedRole==='teacher'?'Giáo viên':'Học sinh'}</dd></div>${r.studentCode?`<div><dt>Mã học sinh</dt><dd>${e(r.studentCode)}</dd></div>`:''}<div><dt>Lớp đề nghị</dt><dd>${e(r.requestedClass||'Chưa khai · Admin sẽ xếp lớp')}</dd></div></dl><div class="approval-actions">${button('Kiểm tra trạng thái','registration-status','',true)}${button('Sửa thông tin','registration-edit')}${button('Đăng xuất','logout')}</div></section></main>`;
 const student=r.requestedRole!=='teacher';
 return `<main class="approval-screen registration-screen">${brandLink()}<section>
 <div class="registration-progress" aria-label="Đăng ký: thông tin, chờ duyệt"><span class="is-current"><b>1</b> Thông tin của bạn</span><i aria-hidden="true"></i><span><b>2</b> Admin duyệt</span></div>
 <h1>Hoàn thiện hồ sơ</h1><p class="registration-intro">Nhập thông tin thật để nhà trường xác nhận và xếp đúng lớp.</p>
 <div class="registration-account">${icon('shield')}<span>${e(user.email)}</span></div>
 <form id="registration-profile-form">
 <label><span class="registration-label">Họ và tên <span class="required-mark" aria-hidden="true">*</span></span><input name="realName" autocomplete="name" maxlength="120" minlength="2" placeholder="Nhập đầy đủ họ và tên" value="${e(r.realName||'')}" required></label>
 <label><span class="registration-label">Bạn là <span class="required-mark" aria-hidden="true">*</span></span><select name="requestedRole" id="registration-role-picker"><option value="student" ${student?'selected':''}>Học sinh</option><option value="teacher" ${!student?'selected':''}>Giáo viên</option></select></label>
 <div class="registration-field-grid">
 <label class="registration-student-code" ${!student?'hidden':''}><span class="registration-label">Mã học sinh <span class="required-mark" aria-hidden="true">*</span></span><input name="studentCode" autocomplete="off" maxlength="8" pattern="[Ff][Hh][Ll][0-9]{5}" placeholder="Nhập mã FHL của bạn" value="${e(r.studentCode||'')}" ${student?'required':'disabled'}><small>FHL và 5 chữ số do trường cấp.</small></label>
 ${classOptions.length?classPicker(r.requestedClass||'',classOptions,e):`<label><span class="registration-label">Lớp đề nghị <small>Không bắt buộc</small></span><input name="requestedClass" autocomplete="off" maxlength="40" placeholder="Ví dụ: 11A1" value="${e(r.requestedClass||'')}"><small>Chưa biết lớp? Bạn có thể để trống.</small></label>`}
 </div>
 <div class="registration-note">${icon('shield')}<span>Admin xác nhận vai trò và lớp trước khi bạn sử dụng.</span></div>
 <div class="form-error" role="alert"></div><div class="approval-actions"><button class="btn btn-primary" type="submit">${needsProfile?'Gửi thông tin':'Lưu thay đổi'} ${icon('arrow')}</button>${button('Đăng xuất','logout')}</div>
 </form></section></main>`;
}
export function registrationRoleChanged(target){
 if(target?.id!=='registration-role-picker')return;
 const label=target.form.querySelector('.registration-student-code'),input=label.querySelector('input'),student=target.value==='student';
 label.hidden=!student;input.disabled=!student;input.required=student;
}
export function registrationStatusMessage(user,workspaces=[]){
 if(user?.registration?.status==='rejected')return 'Yêu cầu chưa được chấp nhận. Vui lòng liên hệ admin nhà trường để được hỗ trợ.';
 if(user?.registration&&!user.registration.submittedAt)return 'Bạn cần hoàn thiện thông tin đăng ký trước khi gửi admin duyệt.';
 if(user?.registration)return 'Tài khoản vẫn đang chờ xét duyệt. Vui lòng kiểm tra lại sau hoặc liên hệ admin nhà trường để được hỗ trợ.';
 if(!user?.isAdmin&&(user?.role==='teacher'?!workspaces.length:!user?.classId))return user?.role==='teacher'?'Tài khoản đã được duyệt, đang chờ phân công giảng dạy. Vui lòng liên hệ admin nhà trường.':'Tài khoản đã được duyệt, đang chờ xếp lớp. Vui lòng liên hệ admin nhà trường.';
 return 'Tài khoản đã được duyệt và sẵn sàng sử dụng.';
}

// Existing homeroom classes as a list. "Lớp khác" keeps a short free-text note so a missing class never blocks signup.
function classPicker(current,options,e){
 const known=options.includes(current),other=Boolean(current)&&!known;
 return `<label><span class="registration-label">Lớp của em <small>Không bắt buộc</small></span><select id="registration-class-picker" name="requestedClass"><option value="" ${!current?'selected':''}>Chưa biết lớp</option>${options.map(c=>`<option value="${e(c)}" ${c===current?'selected':''}>${e(c)}</option>`).join('')}<option value="__other" ${other?'selected':''}>Lớp khác / không có trong danh sách</option></select><input name="requestedClassOther" class="registration-class-other" maxlength="40" placeholder="Ghi rõ lớp, ví dụ 12C9" value="${other?e(current):''}" ${other?'required':'hidden disabled'}><small>Admin xếp em vào đúng lớp ngay khi duyệt.</small></label>`;
}
export function registrationClassChanged(target){
 if(target?.id!=='registration-class-picker')return;
 const other=target.form.querySelector('[name=requestedClassOther]'),show=target.value==='__other';
 other.hidden=!show;other.disabled=!show;other.required=show;if(show)other.focus();
}
