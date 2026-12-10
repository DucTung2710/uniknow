import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { resolveTargetTeachersForLab } from '../../src/server/labReports';
import type { ClassroomGrade10 } from '../../src/types';

function makeRoom(overrides: Partial<ClassroomGrade10> = {}): ClassroomGrade10 {
  return {
    id: 'cls_1',
    inviteCode: '10A1-TEST',
    grade: 10,
    academicYear: '2025-2026',
    textbookSet: 'KNTT',
    primarySubjectId: 'math10',
    className: '10A1',
    schoolName: 'THPT Test',
    teacherId: 't_homeroom',
    teacherFullName: 'Cô Lan (CN)',
    teacherEmail: 'homeroom@test.local',
    announcementBanner: '',
    autoApproveJoinRequests: false,
    pendingJoinStudentIds: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    students: [
      {
        userId: 's_1',
        username: 'hs1',
        fullName: 'Nguyễn Minh An',
        email: 'hs1@test.local',
        groupTeamName: 'Tổ 1',
        joinedAt: '2026-01-02T00:00:00.000Z',
        xpPoints: 100,
        eloRating: 1200,
        streakDays: 0,
        trustScore: 100,
        rosterStatus: 'ACTIVE',
        assignmentsSubmitted: 0,
        assignmentsTotal: 0,
        averageClassScore10: 8.5,
        teacherPrivateNote: '',
        retakeTokensGranted: 0,
      },
    ],
    assignments: [],
    ...overrides,
  };
}

test('resolveTargetTeachersForLab routes reports to matching subject teachers and falls back to homeroom', () => {
  const roomWithSubjectStaff = makeRoom({
    staffAssignments: [
      { teacherId: 't_cs', teacherFullName: 'Thầy Tin', teacherEmail: 'cs@test.local', role: 'SUBJECT_TEACHER', subjectId: 'cs10', assignedAt: '2026-01-01T00:00:00.000Z' },
      { teacherId: 't_phys', teacherFullName: 'Cô Lý', teacherEmail: 'phys@test.local', role: 'SUBJECT_TEACHER', subjectId: 'phys10', assignedAt: '2026-01-01T00:00:00.000Z' },
      { teacherId: 't_math', teacherFullName: 'Cô Toán', teacherEmail: 'math@test.local', role: 'SUBJECT_TEACHER', subjectId: 'math10', assignedAt: '2026-01-01T00:00:00.000Z' },
      { teacherId: 't_co', teacherFullName: 'Cô Trợ Giảng', teacherEmail: 'co@test.local', role: 'CO_TEACHER', assignedAt: '2026-01-01T00:00:00.000Z' },
    ],
  });

  const pyRes = resolveTargetTeachersForLab('s_1', 'python', [roomWithSubjectStaff]);
  assert.deepEqual(pyRes.targetTeacherIds.sort(), ['t_co', 't_cs']);

  const logicRes = resolveTargetTeachersForLab('s_1', 'logic3d', [roomWithSubjectStaff]);
  assert.deepEqual(logicRes.targetTeacherIds.sort(), ['t_co', 't_cs', 't_phys']);

  const jetbotRes = resolveTargetTeachersForLab('s_1', 'jetbot', [roomWithSubjectStaff]);
  assert.deepEqual(jetbotRes.targetTeacherIds.sort(), ['t_co', 't_cs', 't_phys']);

  const roomFallback = makeRoom({ id: 'cls_2', className: '10A2', teacherId: 't_only_cn', staffAssignments: [] });
  const fallbackRes = resolveTargetTeachersForLab('s_1', 'python', [roomFallback]);
  assert.deepEqual(fallbackRes.targetTeacherIds, ['t_only_cn']);
});

test('HTTP lab report endpoints deliver to matching subject teacher and track read state', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-reports-http-'));
  const { createServerInstance } = await import('../../server');
  const instance = await createServerInstance({
    vaultFilePath: path.join(directory, 'vault.json'),
    attachFrontend: false,
    port: 0,
  });
  await new Promise<void>((resolve) => instance.httpServer.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
    instance.httpServer.closeAllConnections();
    await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    await instance.serverVault.flushPersistence();
    await Promise.allSettled([instance.runtimeBus.close(), instance.storageAdapter.close()]);
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const vault = instance.serverVault as unknown as {
    data: {
      users: Array<{ id: string; role: string; teacherStatus?: string; fullName: string; email: string; username: string }>;
      classrooms: ClassroomGrade10[];
    };
    createAuthSession: (userId: string) => string;
  };

  const student = vault.data.users.find((u) => u.role === 'STUDENT')!;
  const csTeacher = vault.data.users.find((u) => u.role === 'TEACHER')!;
  csTeacher.teacherStatus = 'VERIFIED';
  const mathTeacher = {
    ...csTeacher,
    id: 't_math_only',
    username: 'math_teacher',
    email: 'math@test.local',
    fullName: 'Cô Toán',
  };
  vault.data.users.push(mathTeacher);

  vault.data.classrooms.push(
    makeRoom({
      id: 'cls_lab_test',
      className: '10A-Lab',
      teacherId: mathTeacher.id,
      students: [
        {
          userId: student.id,
          username: student.username,
          fullName: student.fullName,
          email: student.email,
          groupTeamName: 'Tổ 1',
          joinedAt: '2026-01-02T00:00:00.000Z',
          xpPoints: 0,
          eloRating: 1200,
          streakDays: 0,
          trustScore: 100,
          rosterStatus: 'ACTIVE',
          assignmentsSubmitted: 0,
          assignmentsTotal: 0,
          averageClassScore10: 8.5,
          teacherPrivateNote: '',
          retakeTokensGranted: 0,
        },
      ],
      staffAssignments: [
        { teacherId: csTeacher.id, teacherFullName: csTeacher.fullName, teacherEmail: csTeacher.email, role: 'SUBJECT_TEACHER', subjectId: 'cs10', assignedAt: '2026-01-01T00:00:00.000Z' },
      ],
    }),
  );

  const studentToken = vault.createAuthSession(student.id);
  const csToken = vault.createAuthSession(csTeacher.id);
  const mathToken = vault.createAuthSession(mathTeacher.id);

  const address = instance.httpServer.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;

  const postRes = await fetch(`${base}/api/labs/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({
      labKind: 'python',
      lessonId: 'py-01',
      lessonTitle: 'PY-01 · Xin chào Python',
      status: 'Hoàn thành xuất sắc bài tập Python',
      scoreLabel: '4/4 test đạt',
      code: 'print("Xin chào")',
    }),
  });
  assert.equal(postRes.status, 201);
  const postData = (await postRes.json()) as { ok: boolean; deliveredCount: number; report: { id: string } };
  assert.equal(postData.ok, true);
  assert.equal(postData.deliveredCount, 1);

  const csInbox = await fetch(`${base}/api/teacher/lab-reports`, {
    headers: { Authorization: `Bearer ${csToken}` },
  });
  assert.equal(csInbox.status, 200);
  const csData = (await csInbox.json()) as { items: Array<{ id: string }>; unreadCount: number };
  assert.equal(csData.items.length, 1);
  assert.equal(csData.unreadCount, 1);
  assert.equal(csData.items[0].id, postData.report.id);

  const mathInbox = await fetch(`${base}/api/teacher/lab-reports`, {
    headers: { Authorization: `Bearer ${mathToken}` },
  });
  const mathData = (await mathInbox.json()) as { items: Array<{ id: string }>; unreadCount: number };
  assert.equal(mathData.items.length, 0);
  assert.equal(mathData.unreadCount, 0);

  const readRes = await fetch(`${base}/api/teacher/lab-reports/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${csToken}` },
    body: JSON.stringify({ reportIds: [postData.report.id] }),
  });
  assert.equal(readRes.status, 200);

  const csInboxAfter = await fetch(`${base}/api/teacher/lab-reports`, {
    headers: { Authorization: `Bearer ${csToken}` },
  });
  const csDataAfter = (await csInboxAfter.json()) as { unreadCount: number };
  assert.equal(csDataAfter.unreadCount, 0);
});

test('lab-bridge routes JetBot reportRequest through parent LMS when lmsReportingEnabled is true', async () => {
  class Target extends EventTarget {
    addEventListener(...args: Parameters<EventTarget['addEventListener']>) { super.addEventListener(...args); }
  }
  const window = new Target() as Target & Record<string, any>;
  const submitBtn = { disabled: false, title: '' };
  const document = Object.assign(new Target(), {
    referrer: 'https://school.test/',
    documentElement: { dataset: { theme: '' } },
    querySelectorAll: () => [],
    getElementById: (id: string) => (id === 'btn-submit-report' ? submitBtn : null),
  });
  const sent: any[] = [];
  const parent = { postMessage: (value: unknown, origin: string) => sent.push({ value, origin }) };
  Object.assign(window, {
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  });
  vm.runInNewContext(fs.readFileSync('public/labs/jetbotsim/js/lab-bridge.js', 'utf8'), {
    window,
    document,
    parent,
    URL,
    location: { hash: '#test-ch', href: 'https://school.test/labs/jetbotsim/index.html' },
    Event,
    EventTarget: Target,
    AbortController,
    fetch: async () => assert.fail('Should not call external webhook when only LMS is enabled'),
  });

  const initEv = new Event('message');
  Object.assign(initEv, {
    data: { type: 'jetbot:init', channel: 'test-ch', lmsReportingEnabled: true },
    origin: 'https://school.test',
    source: parent,
  });
  window.dispatchEvent(initEv);
  assert.equal(submitBtn.disabled, false);

  const promise = window.jetbotLab.reportRequest({
    method: 'POST',
    body: JSON.stringify({ lesson: 'lesson1', status: 'Hoàn thành xuất sắc', code: 'robot.forward(0.5)' }),
  });
  const msg = sent.find((m) => m.value?.type === 'jetbot:report');
  assert.ok(msg);

  const replyEv = new Event('message');
  Object.assign(replyEv, {
    data: {
      type: 'jetbot:report-result',
      channel: 'test-ch',
      requestId: msg.value.requestId,
      ok: true,
      data: { result: 'success', sheet: '10A1 (1 GV)' },
    },
    origin: 'https://school.test',
    source: parent,
  });
  window.dispatchEvent(replyEv);
  const res = await promise;
  assert.equal(res.ok, true);
  assert.deepEqual(await res.json(), { result: 'success', sheet: '10A1 (1 GV)' });
});
