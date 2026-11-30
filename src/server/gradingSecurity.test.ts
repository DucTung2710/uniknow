import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { ServerVault, authorizeQuestionMutation, type ServerVaultData } from './serverVault';
import type { ClassroomGrade10, Question, User } from '../types';

function fixture(t: { after: (fn: () => void) => void }) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'grading-security-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'vault.json');
  const vault = new ServerVault({ filePath });
  const data = (vault as unknown as { data: ServerVaultData }).data;
  data.users = [{ ...data.users[0], id: 'student', role: 'STUDENT', xpPoints: 100 }] as User[];
  data.classrooms = [{ id: 'class', assignments: [{ id: 'assignment', submissions: [{
    id: 'submission', studentUserId: 'student', xpBonusAwarded: 0,
  }] }] }] as unknown as ClassroomGrade10[];
  const grade = (overrides = {}) => vault.gradeHomeworkSubmission('submission', {
    classroomId: 'class', assignmentId: 'assignment', finalScoreScale10: 8,
    teacherFeedbackComment: 'Good work', xpBonusAwarded: 20, ...overrides,
  });
  return { vault, data, filePath, grade };
}

test('grading retries and regrades adjust only the difference in XP, durably', (t) => {
  const { data, filePath, grade } = fixture(t);
  for (const [bonus, expected] of [[20, 120], [20, 120], [50, 150], [10, 110], [0, 100]]) {
    assert.equal(grade({ xpBonusAwarded: bonus }).success, true);
    assert.equal(data.users[0].xpPoints, expected);
    const reloaded = new ServerVault({ filePath });
    assert.equal(reloaded.getUsers().find((user) => user.id === 'student')?.xpPoints, expected);
  }
});

test('invalid grading numbers cannot mutate submission, XP, or disk', (t) => {
  const { data, filePath, grade } = fixture(t);
  assert.equal(grade().success, true);
  const before = structuredClone(data);
  const disk = fs.readFileSync(filePath, 'utf8');
  const invalid = [
    ...[NaN, Infinity, -Infinity, -1, 11, null, '', '8'].map((finalScoreScale10) => ({ finalScoreScale10 })),
    ...[NaN, Infinity, -Infinity, -1, null, '', '20'].map((xpBonusAwarded) => ({ xpBonusAwarded })),
    { rubricScores: { reasoning: NaN } }, { rubricScores: { reasoning: -1 } },
  ];
  for (const payload of invalid) {
    assert.equal(grade(payload).success, false, JSON.stringify(payload));
    assert.deepEqual(data, before);
    assert.equal(fs.readFileSync(filePath, 'utf8'), disk);
  }
});

test('teachers cannot transfer ownership or system-lock an existing question', () => {
  const users = [{ id: 'teacher', role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR', isBanned: false }] as User[];
  const actor = { sub: 'teacher', role: 'TEACHER' } as Parameters<typeof authorizeQuestionMutation>[0];
  const existing = { id: 'q', createdByTeacherId: 'teacher', isSystemLocked: false } as Question;
  const authorize = (incoming: Question) => authorizeQuestionMutation(actor, users, [existing], [incoming]).allowed;
  assert.equal(authorize({ ...existing }), true);
  assert.equal(authorize({ ...existing, createdByTeacherId: 'other' }), false);
  assert.equal(authorize({ ...existing, createdByTeacherId: undefined }), false);
  assert.equal(authorize({ ...existing, isSystemLocked: true }), false);
  // Deletion passes the existing question, not an ownership-free tombstone.
  assert.equal(authorize(existing), true);
  assert.equal(authorizeQuestionMutation(actor, users, [{ ...existing, isSystemLocked: true }], [existing]).allowed, false);
  assert.equal(authorizeQuestionMutation(actor, users, [], [{ ...existing, id: 'new' }]).allowed, true);
  assert.equal(authorizeQuestionMutation(actor, users, [], [{ ...existing, id: 'new', createdByTeacherId: 'other' }]).allowed, false);
  const admin = { sub: 'admin', role: 'SUPER_ADMIN' } as Parameters<typeof authorizeQuestionMutation>[0];
  assert.equal(authorizeQuestionMutation(admin, [...users, { id: 'admin', role: 'SUPER_ADMIN' } as User], [existing], [{ ...existing, isSystemLocked: true }]).allowed, true);
});
