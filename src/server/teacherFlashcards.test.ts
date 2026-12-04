import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServerInstance } from '../../server';
import { readSessionResponse } from '../../server/test/sessionFixture';
import { ServerVault } from './serverVault';
import type { ClassroomGrade10 } from '../types';

test('teacher cards: verified class/subject rights, validation, scoped student delivery and persistence', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'teacher-flashcards-'));
  const file = path.join(directory, 'vault.json');
  const instance = await createServerInstance({ vaultFilePath: file, attachFrontend: false, port: 0 });
  await new Promise<void>(resolve => instance.httpServer.listen(0, '127.0.0.1', resolve));
  const address = instance.httpServer.address(); assert.ok(address && typeof address === 'object');
  const api = async (url: string, token = '', method = 'GET', body?: unknown) => {
    const response = await fetch(`http://127.0.0.1:${address.port}${url}`, { method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, data: await readSessionResponse(response) as any };
  };
  try {
    const teacher = (await api('/api/auth/login', '', 'POST', { identifier: 'thayhung_fpt', password: 'Giaovien123!' })).data;
    const admin = (await api('/api/auth/login', '', 'POST', { identifier: 'fpt_admin', password: 'fptttttttttt1' })).data;
    assert.ok(teacher.token); assert.ok(admin.token);
    const register = async (username: string) => (await api('/api/auth/register', '', 'POST', { username, email: `${username}@example.test`,
      fullName: username, password: 'Student123!pass', schoolName: 'THPT', className: '10A1', textbookSet: 'KNTT', selectedSubjects: ['math10'] })).data;
    const student = await register('card_student'); const outsider = await register('card_outsider');
    const room = { id: 'card-room', className: '10A1', grade: 10, schoolName: 'THPT', academicYear: '2026-2027', textbookSet: 'KNTT',
      teacherId: teacher.user.id, teacherFullName: teacher.user.fullName, teacherEmail: teacher.user.email, primarySubjectId: 'math10',
      students: [{ userId: student.user.id, username: student.user.username, fullName: student.user.fullName, email: student.user.email,
        groupTeamName: '', eloRating: 1200, xpPoints: 0, streakDays: 0, trustScore: 100, rosterStatus: 'ACTIVE', assignmentsSubmitted: 0,
        assignmentsTotal: 0, averageClassScore10: 0, teacherPrivateNote: '', retakeTokensGranted: 0, joinedAt: new Date().toISOString() }],
      pendingJoinStudentIds: [outsider.user.id], assignments: [], inviteCode: 'CARDCLASS', autoApproveJoinRequests: false,
      announcementBanner: '', createdAt: new Date().toISOString() } as ClassroomGrade10;
    instance.serverVault.upsertClassroom(room);
    instance.serverVault.upsertClassroom({ ...room, id: 'card-other', teacherId: admin.user.id, students: [], pendingJoinStudentIds: [] });
    const subject = instance.serverVault.getSubjects().find(subject => subject.id === 'math10')!;
    const payload = { classroomId: room.id, subjectId: subject.id, chapterNumber: subject.chapters[0].number,
      frontTitle: 'Ôn tập hàm số', frontPrompt: 'Nêu khái niệm hàm số?', backExplanation: 'Mỗi giá trị đầu vào xác định duy nhất một giá trị đầu ra.' };
    assert.equal((await api('/api/teacher/flashcards', '', 'POST', payload)).status, 401);
    assert.equal((await api('/api/teacher/flashcards', student.token, 'POST', payload)).status, 403);
    assert.equal((await api('/api/teacher/flashcards', teacher.token, 'POST', { ...payload, classroomId: 'card-other' })).status, 403);
    for (const change of [{ frontTitle: ' ' }, { frontPrompt: {} }, { backExplanation: '' }, { frontTitle: 'a'.repeat(201) },
      { chapterNumber: 99999 }, { subjectId: 'missing' }, { subjectId: 'math12' }]) {
      assert.equal((await api('/api/teacher/flashcards', teacher.token, 'POST', { ...payload, ...change })).status, 400);
    }
    const result = await api('/api/teacher/flashcards', teacher.token, 'POST', { ...payload, id: 'forged', createdByTeacherId: admin.user.id });
    assert.equal(result.status, 201);
    const card = result.data.item;
    assert.notEqual(card.id, 'forged'); assert.equal(card.createdByTeacherId, teacher.user.id);
    assert.equal(card.classroomId, room.id);
    assert.ok((await api('/api/flashcards', student.token)).data.items.some((item: any) => item.id === card.id));
    assert.ok(!(await api('/api/flashcards', outsider.token)).data.items.some((item: any) => item.id === card.id));
    assert.ok((await api('/api/db/bootstrap', student.token)).data.flashcards.some((item: any) => item.id === card.id));
    assert.ok(!(await api('/api/db/bootstrap', outsider.token)).data.flashcards.some((item: any) => item.id === card.id));
    const teacherUser = instance.serverVault.findUserById(teacher.user.id)!;
    instance.serverVault.upsertUser({ ...teacherUser, teacherStatus: 'PENDING' as typeof teacherUser.teacherStatus });
    assert.equal((await api('/api/teacher/flashcards', teacher.token, 'POST', payload)).status, 403);
    instance.serverVault.upsertUser(teacherUser);
    const staff = { ...room, teacherId: admin.user.id, staffAssignments: [{ teacherId: teacher.user.id, teacherFullName: teacher.user.fullName,
      teacherEmail: teacher.user.email, assignedAt: new Date().toISOString(), role: 'SUBJECT_TEACHER' as const, subjectId: 'phys10' }] };
    instance.serverVault.upsertClassroom(staff);
    assert.equal((await api('/api/teacher/flashcards', teacher.token, 'POST', payload)).status, 403);
    const physics = instance.serverVault.getSubjects().find(subject => subject.id === 'phys10')!;
    assert.equal((await api('/api/teacher/flashcards', teacher.token, 'POST', { ...payload, subjectId: physics.id, chapterNumber: physics.chapters[0].number })).status, 201);
    instance.serverVault.upsertClassroom({ ...room, isArchived: true });
    assert.equal((await api('/api/teacher/flashcards', teacher.token, 'POST', payload)).status, 403);
    assert.ok(!(await api('/api/flashcards', student.token)).data.items.some((item: any) => item.id === card.id));
    const restored = new ServerVault({ filePath: file });
    assert.equal(restored.getFlashcards().find(item => item.id === card.id)?.backExplanation, payload.backExplanation);
    assert.ok(restored.getSnapshot().auditLogs.some(log => log.actionType === 'TEACHER_CREATE_FLASHCARD' && log.targetId === card.id));
  } finally {
    instance.healthMonitor.stop(); instance.httpServer.closeAllConnections();
    await new Promise<void>(resolve => instance.wss.close(() => resolve()));
    await new Promise<void>(resolve => instance.httpServer.close(() => resolve()));
    await instance.serverVault.flushPersistence();
    await Promise.allSettled([instance.runtimeBus.close(), instance.storageAdapter.close()]);
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
