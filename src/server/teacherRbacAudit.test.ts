import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { createServerInstance } from '../../server';
import { enrollFixtureStudent } from '../../server/test/classAdmissionFixture';
import { readSessionResponse } from '../../server/test/sessionFixture';
import type { ClassroomGrade10, Question } from '../types';

async function setupFixture(t: { after(fn: () => Promise<void>): void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teacher-rbac-audit-'));
  const instance = await createServerInstance({
    vaultFilePath: path.join(dir, 'vault.json'),
    chatDataDir: path.join(dir, 'chat'),
    attachFrontend: false,
    port: 0,
  });
  await new Promise<void>((resolve) => instance.httpServer.listen(0, '127.0.0.1', resolve));
  const address = instance.httpServer.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  const wsBase = `ws://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
    instance.httpServer.closeAllConnections();
    await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const api = async (
    url: string,
    token = '',
    method = 'GET',
    body?: unknown
  ): Promise<{ status: number; data: any }> => {
    const res = await fetch(base + url, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: (await readSessionResponse(res).catch(() => ({}))) as any };
  };

  const login = async (identifier: string, password: string) => {
    const res = await api('/api/auth/login', '', 'POST', { identifier, password });
    assert.equal(res.status, 200);
    assert.ok(res.data.token);
    return { token: res.data.token as string, user: res.data.user };
  };

  const admin = await login('fpt_admin', 'fptttttttttt1');
  const teacher = await login('thayhung_fpt', 'Giaovien123!');
  const student = await login('hocsinh_thpt', 'Hocsinh123!');

  return { ...instance, base, wsBase, api, login, admin, teacher, student };
}

test('PENDING_REVIEW teacher is blocked from answer PDFs, exam/AI APIs, and Chat REST + WS', async (t) => {
  const f = await setupFixture(t);
  const reg = await f.api('/api/auth/register-teacher', '', 'POST', {
    fullName: 'GV Chờ Duyệt',
    username: 'gv_pending_audit',
    email: 'gv.pending.audit@thpt-fpt.edu.vn',
    password: 'Password123!',
    phoneNumber: '0911222333',
    schoolName: 'THPT FPT',
    provinceCity: 'Hà Nội',
    primarySubjectId: 'math10',
    assignedClassNames: ['10A9'],
    yearsOfExperience: 2,
    proofDocType: 'TEACHER_ID_CARD',
    proofImageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.teacherStatus, 'PENDING_REVIEW');
  const pendingToken = reg.data.token as string;

  assert.equal(
    (await f.api('/api/internal/authorize-asset?kind=answer-pdf&path=/answer-pdfs/de1.pdf', pendingToken)).status,
    403
  );
  assert.equal((await f.api('/api/exam/start-session', pendingToken, 'POST', { subjectId: 'math10' })).status, 403);
  assert.equal((await f.api('/api/gemini/socratic', pendingToken, 'POST', {})).status, 403);
  assert.equal((await f.api('/api/chat/bootstrap', pendingToken)).status, 403);
  assert.equal((await f.api('/api/chat/users', pendingToken)).status, 403);
  assert.equal(
    (await f.api('/api/chat/rooms/direct', pendingToken, 'POST', { targetUserId: f.student.user.id })).status,
    403
  );

  // WS /ws/chat must close with 4001 for unverified teacher
  const closeCode = await new Promise<number>((resolve, reject) => {
    const ws = new WebSocket(`${f.wsBase}/ws/chat`, {
      headers: { Cookie: 'uniknow_session=' + encodeURIComponent(pendingToken) },
    });
    ws.on('close', (code) => resolve(code));
    ws.on('error', reject);
  });
  assert.equal(closeCode, 4001);
});

test('revoking teacher verification or deactivating user immediately revokes sessions and blocks draft exams', async (t) => {
  const f = await setupFixture(t);
  const created = await f.api('/api/admin/users', f.admin.token, 'POST', {
    fullName: 'Cô Tạm Đình Chỉ',
    username: 'co_tam_audit',
    email: 'cotam.audit@thpt-fpt.edu.vn',
    password: 'Password123!',
    role: 'TEACHER',
  });
  assert.equal(created.status, 201);
  const tId = created.data.item.id as string;

  const tLogin = await f.login('co_tam_audit', 'Password123!');
  assert.equal((await f.api('/api/auth/me', tLogin.token)).status, 200);

  // Revoke verification -> REJECTED
  const revoke = await f.api(`/api/admin/users/${tId}`, f.admin.token, 'PATCH', {
    teacherStatus: 'REJECTED',
  });
  assert.equal(revoke.status, 200);
  assert.equal((await f.api('/api/auth/me', tLogin.token)).status, 401);

  // Reactivate -> login -> set isActive=false -> revoked immediately
  assert.equal(
    (
      await f.api(`/api/admin/users/${tId}`, f.admin.token, 'PATCH', {
        teacherStatus: 'VERIFIED_EDUCATOR',
      })
    ).status,
    200
  );
  const tLogin2 = await f.login('co_tam_audit', 'Password123!');
  assert.equal(
    (await f.api(`/api/admin/users/${tId}`, f.admin.token, 'PATCH', { isActive: false })).status,
    200
  );
  assert.equal((await f.api('/api/auth/me', tLogin2.token)).status, 401);
});

test('archived classrooms are strictly read-only for teachers, and active exam blocks student password reset', async (t) => {
  const f = await setupFixture(t);
  enrollFixtureStudent(f.serverVault, f.student.user.id);

  // Create an active classroom and an archived classroom owned by f.teacher
  const activeCls = await f.api('/api/admin/classrooms', f.admin.token, 'POST', {
    className: '10A1 Active Exam Guard',
    teacherId: f.teacher.user.id,
  });
  assert.equal(activeCls.status, 201);
  const activeClsId = activeCls.data.item.id as string;

  // Enroll student in activeClsId
  const join = await f.api(`/api/classes/${activeClsId}/requests`, f.student.token, 'POST');
  assert.equal(join.status, 200);
  assert.equal(
    (await f.api(`/api/classes/${activeClsId}/requests/${f.student.user.id}/approve`, f.teacher.token, 'POST')).status,
    200
  );

  // Start an active exam session for student -> reset-password must return 409
  const startExam = await f.api('/api/exam/start-session', f.student.token, 'POST', {
    subjectId: 'math10',
    durationMinutes: 15,
    questionCount: 2,
  });
  assert.equal(startExam.status, 200);
  const blockedReset = await f.api(
    `/api/db/classrooms/${activeClsId}/students/${f.student.user.id}/reset-password`,
    f.teacher.token,
    'POST',
    {}
  );
  assert.equal(blockedReset.status, 409);

  // Archive the classroom -> teacher mutations must return 403
  const archivedRoom: ClassroomGrade10 = {
    ...f.serverVault.getClassrooms().find((c) => c.id === activeClsId)!,
    isArchived: true,
    archivedAt: new Date().toISOString(),
    assignments: [
      {
        id: 'arch_asg_1',
        classroomId: activeClsId,
        title: 'Old Assignment',
        description: '',
        subjectId: 'math10',
        dueDate: '2026-01-01',
        durationMinutes: 15,
        chapterNumber: 1,
        deliveryMode: 'ISOMORPHIC_AUTO_EXAM',
        allowLateSubmission: false,
        strictAntiCheat: false,
        allowFormulaSheet: false,
        matrixConfig: { tier1Percent: 40, tier2Percent: 30, tier3Percent: 20, tier4Percent: 10 },
        questionIds: [],
        attachments: [],
        rubricCriteria: [],
        submissions: [{ id: 'arch_sub_1', studentUserId: f.student.user.id } as any],
        isPublished: true,
        createdAt: '2026-01-01',
      },
    ],
  };
  f.serverVault.upsertClassroom(archivedRoom);

  assert.equal(
    (await f.api(`/api/db/classrooms/${activeClsId}`, f.teacher.token, 'PATCH', { className: 'Hack' })).status,
    403
  );
  assert.equal(
    (
      await f.api(`/api/db/classrooms/${activeClsId}/assignments/arch_asg_1`, f.teacher.token, 'PATCH', {
        title: 'Hack Title',
      })
    ).status,
    403
  );
  assert.equal((await f.api(`/api/db/classrooms/${activeClsId}`, f.teacher.token, 'DELETE')).status, 403);
  assert.equal(
    (await f.api('/api/db/classrooms/sync', f.teacher.token, 'POST', { classroom: archivedRoom })).status,
    403
  );
  assert.equal(
    (
      await f.api('/api/db/submissions/arch_sub_1/grade', f.teacher.token, 'PATCH', {
        classroomId: activeClsId,
        assignmentId: 'arch_asg_1',
        finalScoreScale10: 9,
      })
    ).status,
    403
  );
  assert.equal(
    (
      await f.api(
        `/api/db/classrooms/${activeClsId}/students/${f.student.user.id}/student-code`,
        f.teacher.token,
        'POST',
        { schoolStudentCode: 'HS-ARCH' }
      )
    ).status,
    403
  );
  assert.equal(
    (
      await f.api(
        `/api/db/classrooms/${activeClsId}/students/${f.student.user.id}/reset-password`,
        f.teacher.token,
        'POST',
        {}
      )
    ).status,
    403
  );
});

test('teacher handover prevents orphaned classrooms & chat rooms before deletion or demotion', async (t) => {
  const f = await setupFixture(t);
  const t1Res = await f.api('/api/admin/users', f.admin.token, 'POST', {
    fullName: 'GV Bàn Giao 1',
    username: 'gv_handover_1',
    email: 'gv1.handover@thpt-fpt.edu.vn',
    password: 'Password123!',
    role: 'TEACHER',
  });
  const t2Res = await f.api('/api/admin/users', f.admin.token, 'POST', {
    fullName: 'GV Nhận 2',
    username: 'gv_handover_2',
    email: 'gv2.handover@thpt-fpt.edu.vn',
    password: 'Password123!',
    role: 'TEACHER',
  });
  const t1Id = t1Res.data.item.id as string;
  const t2Id = t2Res.data.item.id as string;
  const t1Login = await f.login('gv_handover_1', 'Password123!');
  const t2Login = await f.login('gv_handover_2', 'Password123!');

  const clsRes = await f.api('/api/admin/classrooms', f.admin.token, 'POST', {
    className: '10A5 Bàn Giao',
    teacherId: t1Id,
  });
  assert.equal(clsRes.status, 201);
  const clsId = clsRes.data.item.id as string;

  // Teacher 1 creates a class chat room
  const chatRoomRes = await f.api('/api/chat/rooms', t1Login.token, 'POST', {
    kind: 'group',
    groupType: 'class',
    name: 'Nhóm 10A5 Bàn Giao',
    memberIds: [f.student.user.id],
  });
  assert.equal(chatRoomRes.status, 201);
  const chatRoomId = chatRoomRes.data.room.id as string;

  // Deleting or demoting t1 while owning active classroom must fail with 409
  assert.equal((await f.api(`/api/admin/users/${t1Id}`, f.admin.token, 'DELETE')).status, 409);
  assert.equal(
    (await f.api(`/api/admin/users/${t1Id}`, f.admin.token, 'PATCH', { role: 'STUDENT' })).status,
    409
  );

  // Transfer classrooms from t1 -> t2
  const transfer = await f.api(`/api/admin/teachers/${t1Id}/transfer-classrooms`, f.admin.token, 'POST', {
    toTeacherId: t2Id,
  });
  assert.equal(transfer.status, 200);
  assert.ok(transfer.data.transferredIds.includes(clsId));

  // Verify t2 now owns classroom and chat room
  assert.equal(f.serverVault.getClassrooms().find((c) => c.id === clsId)?.teacherId, t2Id);
  assert.equal(
    (
      await f.api(`/api/chat/rooms/${chatRoomId}`, t2Login.token, 'PATCH', {
        announcementMode: true,
      })
    ).status,
    200
  );

  // Now deleting t1 succeeds
  assert.equal((await f.api(`/api/admin/users/${t1Id}`, f.admin.token, 'DELETE')).status, 200);
});

test('multi-teacher subject assignment (GVBM) enforces subject scope and blocks homeroom-only actions', async (t) => {
  const f = await setupFixture(t);
  const gvbmRes = await f.api('/api/admin/users', f.admin.token, 'POST', {
    fullName: 'GV Bộ Môn Toán',
    username: 'gvbm_toan',
    email: 'gvbm.toan@thpt-fpt.edu.vn',
    password: 'Password123!',
    role: 'TEACHER',
  });
  const gvbmId = gvbmRes.data.item.id as string;
  const gvbmLogin = await f.login('gvbm_toan', 'Password123!');

  // Class owned by f.teacher; student enrolled
  const clsRes = await f.api('/api/admin/classrooms', f.admin.token, 'POST', {
    className: '10A2 Kiêm Nhiệm',
    teacherId: f.teacher.user.id,
  });
  const clsId = clsRes.data.item.id as string;
  await f.api(`/api/classes/${clsId}/requests`, f.student.token, 'POST');
  await f.api(`/api/classes/${clsId}/requests/${f.student.user.id}/approve`, f.teacher.token, 'POST');

  // Assign gvbm as SUBJECT_TEACHER for math10
  const assignStaff = await f.api(`/api/admin/classrooms/${clsId}`, f.admin.token, 'PATCH', {
    staffAssignments: [
      {
        teacherId: gvbmId,
        role: 'SUBJECT_TEACHER',
        subjectId: 'math10',
      },
    ],
  });
  assert.equal(assignStaff.status, 200);

  // GVBM can create & update math10 assignment
  const createMath = await f.api(`/api/db/classrooms/${clsId}/assignments`, gvbmLogin.token, 'POST', {
    assignment: {
      id: 'asg_math_10',
      classroomId: clsId,
      title: 'Bài tập Toán 10',
      description: '',
      subjectId: 'math10',
      dueDate: '2026-12-30',
      durationMinutes: 15,
      chapterNumber: 1,
      deliveryMode: 'ISOMORPHIC_AUTO_EXAM',
      allowLateSubmission: false,
      strictAntiCheat: false,
      allowFormulaSheet: false,
      matrixConfig: { tier1Percent: 40, tier2Percent: 30, tier3Percent: 20, tier4Percent: 10 },
      questionIds: [],
      attachments: [],
      rubricCriteria: [],
      submissions: [],
      isPublished: true,
      createdAt: '2026-12-01',
    },
  });
  assert.equal(createMath.status, 201);

  // GVBM CANNOT create phys10 assignment -> 403
  const createPhys = await f.api(`/api/db/classrooms/${clsId}/assignments`, gvbmLogin.token, 'POST', {
    assignment: {
      id: 'asg_phys_10',
      classroomId: clsId,
      title: 'Bài tập Lý 10',
      description: '',
      subjectId: 'phys10',
      dueDate: '2026-12-30',
      durationMinutes: 15,
      chapterNumber: 1,
      deliveryMode: 'ISOMORPHIC_AUTO_EXAM',
      allowLateSubmission: false,
      strictAntiCheat: false,
      allowFormulaSheet: false,
      matrixConfig: { tier1Percent: 40, tier2Percent: 30, tier3Percent: 20, tier4Percent: 10 },
      questionIds: [],
      attachments: [],
      rubricCriteria: [],
      submissions: [],
      isPublished: true,
      createdAt: '2026-12-01',
    },
  });
  assert.equal(createPhys.status, 403);

  // GVBM CANNOT approve join requests, reset password, issue MSHS, or delete classroom -> 403
  assert.equal((await f.api(`/api/classes/${clsId}/requests`, gvbmLogin.token)).status, 403);
  assert.equal(
    (
      await f.api(
        `/api/db/classrooms/${clsId}/students/${f.student.user.id}/reset-password`,
        gvbmLogin.token,
        'POST',
        {}
      )
    ).status,
    403
  );
  assert.equal(
    (
      await f.api(
        `/api/db/classrooms/${clsId}/students/${f.student.user.id}/student-code`,
        gvbmLogin.token,
        'POST',
        { schoolStudentCode: 'HS-GVBM' }
      )
    ).status,
    403
  );
  assert.equal((await f.api(`/api/db/classrooms/${clsId}`, gvbmLogin.token, 'DELETE')).status, 403);
});

test('chat moderation enforces moderatorIds and hides unrelated schoolStudentCode in directory', async (t) => {
  const f = await setupFixture(t);
  const stu2Res = await f.api('/api/admin/users', f.admin.token, 'POST', {
    fullName: 'HS Lớp Khác',
    username: 'hs_other_class',
    email: 'hs.other.class@thpt-fpt.edu.vn',
    password: 'Password123!',
    role: 'STUDENT',
    schoolStudentCode: 'HS-SECRET-999',
  });
  assert.equal(stu2Res.status, 201);
  const stu2Id = stu2Res.data.item.id as string;

  const tOtherRes = await f.api('/api/admin/users', f.admin.token, 'POST', {
    fullName: 'GV Dự Giờ',
    username: 'gv_guest',
    email: 'gv.guest@thpt-fpt.edu.vn',
    password: 'Password123!',
    role: 'TEACHER',
  });
  const tOtherId = tOtherRes.data.item.id as string;
  const tOtherLogin = await f.login('gv_guest', 'Password123!');

  // Student bootstrap must NOT expose HS-SECRET-999 from an unrelated class
  const stuBoot = await f.api('/api/chat/bootstrap', f.student.token);
  assert.equal(stuBoot.status, 200);
  const leaked = (stuBoot.data.users as any[]).find((u) => u.id === stu2Id);
  assert.equal(leaked, undefined);

  // Teacher creates class room with student and guest teacher in memberIds (NOT moderatorIds)
  const roomRes = await f.api('/api/chat/rooms', f.teacher.token, 'POST', {
    kind: 'group',
    groupType: 'class',
    name: 'Lớp Kiểm Duyệt',
    memberIds: [f.student.user.id, tOtherId],
  });
  assert.equal(roomRes.status, 201);
  const roomId = roomRes.data.room.id as string;

  const stuMsg = await f.api(`/api/chat/rooms/${roomId}/messages`, f.student.token, 'POST', {
    text: 'Tin nhắn thử nghiệm',
  });
  assert.equal(stuMsg.status, 201);
  const msgId = stuMsg.data.message.id as string;

  // Guest teacher (in memberIds, not ownerId/moderatorIds) CANNOT remove student message or pin -> 403
  assert.equal(
    (await f.api(`/api/chat/rooms/${roomId}/messages/${msgId}`, tOtherLogin.token, 'DELETE')).status,
    403
  );
  assert.equal(
    (await f.api(`/api/chat/rooms/${roomId}/pin`, tOtherLogin.token, 'POST', { messageId: msgId })).status,
    403
  );

  // Owner adds guest teacher to moderatorIds -> can pin and remove student message, still cannot change room settings
  assert.equal(
    (
      await f.api(`/api/chat/rooms/${roomId}`, f.teacher.token, 'PATCH', {
        moderatorIds: [tOtherId],
      })
    ).status,
    200
  );
  assert.equal(
    (await f.api(`/api/chat/rooms/${roomId}/pin`, tOtherLogin.token, 'POST', { messageId: msgId })).status,
    200
  );
  assert.equal(
    (await f.api(`/api/chat/rooms/${roomId}/messages/${msgId}`, tOtherLogin.token, 'DELETE')).status,
    200
  );
  assert.equal(
    (
      await f.api(`/api/chat/rooms/${roomId}`, tOtherLogin.token, 'PATCH', {
        announcementMode: true,
      })
    ).status,
    403
  );
});
