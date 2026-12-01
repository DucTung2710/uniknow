import type express from 'express';
import type { ServerVault } from './serverVault';
import { requireRole, type AuthenticatedRequest } from './adminRoutes';
import { getClassAdmission } from './classAdmission';
import type { ClassJoinRequest, ClassroomGrade10, User } from '../types';

export function mountClassAdmissionRoutes(app: express.Express, vault: ServerVault) {
  const actor = (req: express.Request) => (req as AuthenticatedRequest).authUser!;
  const admission = (user: User) => getClassAdmission(user, vault.getClassrooms());
  const manageable = (user: User, room: ClassroomGrade10) =>
    user.role === 'SUPER_ADMIN' || (user.role === 'TEACHER' && room.teacherId === user.id);
  const summary = (room: ClassroomGrade10) => ({
    id: room.id, className: room.className, teacherFullName: room.teacherFullName,
    schoolName: room.schoolName, grade: room.grade, academicYear: room.academicYear,
  });
  const requestJoin = (req: express.Request, res: express.Response) => {
    const user = actor(req);
    if (user.role !== 'STUDENT') { res.status(403).json({error:'Chỉ học sinh được gửi yêu cầu vào lớp.'}); return; }
    const code = String(req.body?.inviteCode || '').trim().toUpperCase();
    if (!req.params.classId && !code) {res.status(req.params.id ? 403 : 400).json({error:'Vui lòng nhập mã lớp học hợp lệ.'});return;}
    const room = vault.getClassrooms().find(c => req.params.classId
      ? c.id === req.params.classId : req.params.id ? c.id === req.params.id : String(c.inviteCode).toUpperCase() === code);
    if (!room || room.isArchived) { res.status(404).json({error:'Không tìm thấy lớp học đang mở.'}); return; }
    if (req.params.id && String(room.inviteCode).trim().toUpperCase() !== code) { res.status(403).json({error:'Mã lớp không hợp lệ.'}); return; }
    if (room.students.some(s => s.userId === user.id)) { res.json({success:true,...admission(user)}); return; }
    const other = vault.getClassrooms().find(c => !c.isArchived && c.id !== room.id && c.pendingJoinStudentIds?.includes(user.id));
    if (other) { res.status(409).json({error:'Hãy hủy yêu cầu cũ trước khi chọn lớp khác.'}); return; }
    if (!room.pendingJoinStudentIds?.includes(user.id)) {
      vault.upsertClassroom({...room,
        pendingJoinStudentIds:[...(room.pendingJoinStudentIds || []), user.id],
        joinRequestSubmittedAt:{...room.joinRequestSubmittedAt,[user.id]:new Date().toISOString()},
      });
    }
    res.json({success:true,...admission(user)});
  };
  app.get('/api/classes/public', (req, res) => {
    const q = String(req.query.q || '').trim().toLocaleLowerCase('vi');
    res.json({items:vault.getClassrooms().filter(c => !c.isArchived &&
      (!q || [c.className,c.teacherFullName,c.schoolName,c.inviteCode].some(s => s?.toLocaleLowerCase('vi').includes(q))))
      .map(summary)});
  });
  app.post('/api/classes/join', requestJoin);
  app.post('/api/classes/:classId/requests', requestJoin);
  // Compatibility endpoint always creates pending requests, including formerly auto-approved rooms.
  app.post('/api/db/classrooms/:id/join', requestJoin);
  app.delete('/api/classes/requests/current', (req, res) => {
    const user = actor(req);
    if (user.role !== 'STUDENT') { res.status(403).json({error:'Chỉ học sinh được hủy yêu cầu của mình.'}); return; }
    for (const room of vault.getClassrooms()) {
      if (!room.pendingJoinStudentIds?.includes(user.id)) continue;
      const times = {...room.joinRequestSubmittedAt}; delete times[user.id];
      vault.upsertClassroom({...room, pendingJoinStudentIds:room.pendingJoinStudentIds.filter(id => id !== user.id),joinRequestSubmittedAt:times});
    }
    res.json({success:true,...admission(user)});
  });
  const requests = (room: ClassroomGrade10): ClassJoinRequest[] => (room.pendingJoinStudentIds || []).flatMap(id => {
    const user = vault.getUsers().find(u => u.id === id && u.role === 'STUDENT');
    return user ? [{id, studentId:id, fullName:user.fullName,email:user.email,avatarUrl:user.avatarUrl,
      classId:room.id,className:room.className,requestedAt:room.joinRequestSubmittedAt?.[id] || room.createdAt}] : [];
  });
  app.get('/api/teacher/join-requests', requireRole('TEACHER','SUPER_ADMIN'), (req,res) => {
    res.json({items:vault.getClassrooms().filter(c => !c.isArchived && manageable(actor(req),c)).flatMap(requests)});
  });
  app.get('/api/classes/:classId/requests', requireRole('TEACHER','SUPER_ADMIN'), (req,res) => {
    const room = vault.getClassrooms().find(c => c.id === req.params.classId);
    if (!room) {res.status(404).json({error:'Không tìm thấy lớp học.'}); return;}
    if (!manageable(actor(req),room)) {res.status(403).json({error:'Không có quyền quản lý lớp này.'}); return;}
    res.json({items:requests(room)});
  });
  const resolve = (req: express.Request,res: express.Response,approve:boolean,all=false) => {
    const room = vault.getClassrooms().find(c => c.id === req.params.classId);
    if (!room) {res.status(404).json({error:'Không tìm thấy lớp học.'}); return;}
    if (!manageable(actor(req),room)) {res.status(403).json({error:'Không có quyền quản lý lớp này.'}); return;}
    if (room.isArchived) {res.status(403).json({error:'Lớp đã lưu trữ chỉ đọc.'}); return;}
    const ids = all ? [...(room.pendingJoinStudentIds || [])] : [String(req.params.requestId)];
    if (!all && !room.pendingJoinStudentIds?.includes(ids[0])) {res.status(409).json({error:'Yêu cầu không còn chờ duyệt. Vui lòng tải lại.'}); return;}
    const students = [...room.students];
    for (const id of ids) {
      const user = vault.getUsers().find(u => u.id === id && u.role === 'STUDENT');
      if (!user || !approve || students.some(s => s.userId === id)) continue;
      students.push({userId:id,username:user.username,fullName:user.fullName,email:user.email,groupTeamName:'Tổ 1',
        eloRating:user.eloRating,xpPoints:user.xpPoints,streakDays:user.streakDays,trustScore:user.trustScore,
        rosterStatus:'ACTIVE',assignmentsSubmitted:0,assignmentsTotal:room.assignments.length,
        averageClassScore10:0,teacherPrivateNote:'Đã duyệt yêu cầu vào lớp.',retakeTokensGranted:0,joinedAt:new Date().toISOString()});
    }
    const times = {...room.joinRequestSubmittedAt}; ids.forEach(id => delete times[id]);
    const updated = vault.upsertClassroom({...room,students,
      pendingJoinStudentIds:(room.pendingJoinStudentIds || []).filter(id => !ids.includes(id)),joinRequestSubmittedAt:times});
    res.json({success:true,classroom:updated,processed:ids.length});
  };
  app.post('/api/classes/:classId/requests/approve-all',requireRole('TEACHER','SUPER_ADMIN'),(req,res) => resolve(req,res,true,true));
  app.post('/api/classes/:classId/requests/:requestId/approve',requireRole('TEACHER','SUPER_ADMIN'),(req,res) => resolve(req,res,true));
  app.post('/api/classes/:classId/requests/:requestId/reject',requireRole('TEACHER','SUPER_ADMIN'),(req,res) => resolve(req,res,false));
}
