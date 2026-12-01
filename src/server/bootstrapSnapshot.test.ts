import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { ServerVault, type ServerVaultData } from './serverVault';
import type { User, Question, ClassroomGrade10 } from '../types';

function fixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'bootstrap-projection-'));
  const vault = new ServerVault({ filePath: path.join(directory, 'vault.json') });
  const data = (vault as unknown as { data: ServerVaultData }).data;
  const base = data.users[0];
  data.users = [
    { ...base, id: 'student', role: 'STUDENT', email: 'private@student.test', isActive: true, isBanned: false },
    { ...base, id: 'other', role: 'STUDENT', email: 'private@other.test', isActive: true, isBanned: false },
    { ...base, id: 'teacher', role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR', isActive: true, isBanned: false },
    { ...base, id: 'admin', role: 'SUPER_ADMIN', isActive: true, isBanned: false },
  ] as User[];
  data.customQuestions = [{ id: 'q', createdByTeacherId: 'teacher', answerFormula: 'secret', correctShortAnswer: 42,
    explanationText: 'secret solution', testCases: [{ expectedOutput: 'secret' }],
    staticOptions: [{ id: 'a', text: 'option', isCorrect: true }],
    statementsRules: [{ conditionExpression: 'secret', explanationWhenTrue: 'secret' }],
    statementsPayload: [{ id: 'a', text: 'Mệnh đề đúng', isTrue: true, explanation: 'secret tf explanation' }],
  }] as unknown as Question[];
  const assignments = [{ id: 'published', isPublished: true, questionIds: ['q'], submissions: [
    { id: 'own', studentUserId: 'student' }, { id: 'other', studentUserId: 'other' },
  ] }, { id: 'draft', isPublished: false, submissions: [] }];
  data.classrooms = [
    { id: 'class', teacherId: 'teacher', inviteCode: 'secret invite', teacherEmail: 'private@teacher.test',
      students: [{ userId: 'student', email: 'own', teacherPrivateNote: 'private teaching note' }, { userId: 'other', email: 'private' }],
      pendingJoinStudentIds: ['other'], assignments },
    { id: 'unrelated', teacherId: 'someone', students: [], pendingJoinStudentIds: [], assignments },
  ] as unknown as ClassroomGrade10[];
  data.examAttempts = ['student', 'other'].map((userId) => ({ userId, questions: [{ expectedNumericAnswer: 42, explanationText: 'secret' }] })) as ServerVaultData['examAttempts'];
  data.appeals = ['student', 'other'].map((userId) => ({ userId })) as ServerVaultData['appeals'];
  data.teacherApplications = ['teacher', 'other'].map((teacherUserId) => ({ teacherUserId, proofImageDataUrl: 'private proof' })) as ServerVaultData['teacherApplications'];
  data.feedbackItems = ['student', 'other'].map((authorId) => ({ authorId })) as ServerVaultData['feedbackItems'];
  data.auditLogs = [{ id: 'private audit' }] as ServerVaultData['auditLogs'];
  data.liveTournaments = [];
  return { vault, data, cleanup: () => fs.rmSync(directory, { recursive: true, force: true }) };
}

test('student bootstrap contains own work, public profiles and no answer keys', () => {
  const { vault, cleanup } = fixture();
  try {
    const snapshot = vault.getSnapshotForUser({ sub: 'student' });
    assert.equal(snapshot.classrooms.length, 1);
    assert.equal(snapshot.classrooms[0].inviteCode, '');
    assert.equal(snapshot.classrooms[0].students[0].teacherPrivateNote, '');
    assert.deepEqual(snapshot.classrooms[0].students.map((student) => student.userId), ['student']);
    assert.deepEqual(snapshot.classrooms[0].assignments.map((assignment) => assignment.id), ['published']);
    assert.deepEqual(snapshot.classrooms[0].assignments[0].submissions.map((submission) => submission.id), ['own']);
    assert.equal(snapshot.users.find((user) => user.id === 'other')?.email, undefined);
    assert.equal(snapshot.users.find((user) => user.id === 'student')?.email, 'private@student.test');
    assert.equal(snapshot.examAttempts.length, 1);
    assert.equal(snapshot.appeals.length, 1);
    assert.equal(snapshot.teacherApplications.length, 0);
    assert.equal(snapshot.feedbackItems.length, 1);
    assert.equal(snapshot.auditLogs.length, 0);
    assert.equal(snapshot.customQuestions[0].answerFormula, undefined);
    assert.equal(snapshot.customQuestions[0].staticOptions?.[0].isCorrect, undefined);
    assert.equal(snapshot.customQuestions[0].statementsRules?.[0].conditionExpression, undefined);
    assert.equal((snapshot.customQuestions[0] as any).statementsPayload?.[0].isTrue, undefined);
    assert.equal((snapshot.customQuestions[0] as any).statementsPayload?.[0].explanation, '');
    assert.equal(snapshot.examAttempts[0].questions[0].expectedNumericAnswer, undefined);
    assert.equal(JSON.stringify(snapshot).includes('secret'), false);
  } finally { cleanup(); }
});

test('verified teacher sees owned classroom submissions and own question keys only', () => {
  const { vault, data, cleanup } = fixture();
  try {
    data.customQuestions.push({ ...data.customQuestions[0], id: 'other-question', createdByTeacherId: 'someone' });
    const snapshot = vault.getSnapshotForUser({ sub: 'teacher' });
    assert.deepEqual(snapshot.classrooms.map((room) => room.id), ['class']);
    assert.equal(snapshot.classrooms[0].assignments[0].submissions.length, 2);
    assert.equal(snapshot.classrooms[0].students[0].teacherPrivateNote, 'private teaching note');
    assert.equal(snapshot.customQuestions[0].answerFormula, 'secret');
    assert.equal(snapshot.customQuestions.some(q => q.id === 'other-question'), false);
    assert.equal(snapshot.teacherApplications.length, 1);
    assert.equal(snapshot.examAttempts.length, 0);
    assert.equal(snapshot.appeals.length, 0);
  } finally { cleanup(); }
});

test('stored role controls bootstrap; admin snapshot stays intact and credentials stay private', () => {
  const { vault, data, cleanup } = fixture();
  try {
    const forged = { sub: 'student', role: 'SUPER_ADMIN' };
    assert.equal(vault.getSnapshotForUser(forged).auditLogs.length, 0);
    const admin = vault.getSnapshotForUser({ sub: 'admin' });
    assert.equal(admin.customQuestions[0].answerFormula, 'secret');
    assert.equal(admin.classrooms.length, 2);
    assert.equal(admin.auditLogs.length, 1);
    assert.equal('password' in admin.users[0], false);
    assert.equal('authSessions' in admin, false);
    data.users.find((user) => user.id === 'admin')!.isBanned = true;
    assert.throws(() => vault.getSnapshotForUser({ sub: 'admin' }), /Active user/);
    assert.throws(() => vault.getSnapshotForUser({ sub: 'missing' }), /Active user/);
  } finally { cleanup(); }
});
