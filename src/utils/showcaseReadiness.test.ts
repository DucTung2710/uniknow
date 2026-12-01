import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MULTI_SUBJECT_QUESTIONS } from '../data/multiSubjectQuestions';
import { generateIsomorphicQuestion, gradeQuestionInstance, evaluatePythonCodeSubmission, verifyPasswordCredential } from './fairnessEngine';
import { parseRouteFromHash, isProtectedRoute } from './hashRouter';
import { DuelRoomManager } from '../server/duelRoomManager';

test('showcase covers all seven non-math subjects in grades 10–12', () => {
  for (const grade of [10, 11, 12]) for (const subject of ['phys', 'chem', 'bio', 'cs', 'lit', 'eng', 'hist']) {
    assert.ok(MULTI_SUBJECT_QUESTIONS.some(q => q.subjectId === `${subject}${grade}`));
  }
  assert.equal(new Set(MULTI_SUBJECT_QUESTIONS.map(q => q.id)).size, MULTI_SUBJECT_QUESTIONS.length);
});

test('parameterized science samples generate finite answers, interpolate and grade across seeds', () => {
  for (const q of MULTI_SUBJECT_QUESTIONS.filter(q => q.isParameterized)) for (let i = 0; i < 20; i++) {
    const instance = generateIsomorphicQuestion(q, `test_${i}`);
    assert.ok(!instance.renderedContent.includes('{{'), q.id);
    assert.ok(Number.isFinite(instance.expectedNumericAnswer), q.id);
    assert.ok(gradeQuestionInstance(instance, instance.questionType === 'MULTIPLE_CHOICE' ? instance.correctOptionLabel! : String(instance.expectedNumericAnswer)).isFullyCorrect, q.id);
  }
});

test('Python lab cases execute correct functions and reject wrong implementations', () => {
  const solutions = ['def solve(a, b):\n    return a + b', 'def solve(n):\n    total = 0\n    for i in range(1, n + 1):\n        total += i\n    return total', 'def solve(a, b):\n    if a >= b:\n        return a\n    return b'];
  MULTI_SUBJECT_QUESTIONS.filter(q => q.questionType === 'PYTHON_CODING').forEach((q, i) => {
    const result = evaluatePythonCodeSubmission(solutions[i], q.functionName!, q.testCases!);
    assert.equal(result.passedCount, q.testCases!.length, JSON.stringify(result));
    if (i === 1) assert.equal(evaluatePythonCodeSubmission('def solve(n):\n    return n * (n + 1) // 2', 'solve', q.testCases!).passedCount, q.testCases!.length);
    assert.ok(evaluatePythonCodeSubmission(q.starterCode!.replace('pass', 'return -999'), q.functionName!, q.testCases!).passedCount < q.testCases!.length);
  });
});

test('unknown routes show 404; public tour routes stay public and privileged routes stay protected', () => {
  assert.equal(parseRouteFromHash('#/unknown/page'), 'not-found');
  assert.equal(parseRouteFromHash(''), null);
  for (const route of ['learn', 'exam_hub', 'leaderboard', 'not-found'] as const) assert.equal(isProtectedRoute(route), false);
  for (const route of ['admin', 'teacher', 'exam', 'chat'] as const) assert.equal(isProtectedRoute(route), true);
  assert.equal(verifyPasswordCredential('secret', 'secret'), false);
});

test('PIN room waits for both finish flags and finishes when the deadline expires', () => {
  const manager = new DuelRoomManager();
  const room = manager.createRoom({ hostUserId: 'h', hostName: 'H', hostElo: 1200, subjectId: 'math10' });
  manager.joinRoom({ pin: room.pin, guestUserId: 'g', guestName: 'G', guestElo: 1200 });
  manager.startMatch(room.pin);
  assert.equal(manager.updateProgress(room.pin, 'HOST', { score: 100, questionIndex: 1, lockedRound: 1, finished: true }).room!.status, 'PLAYING');
  assert.equal(manager.updateProgress(room.pin, 'GUEST', { score: 100, questionIndex: 1, lockedRound: 1, finished: true }).room!.status, 'FINISHED');
  const timed = manager.createRoom({ hostUserId: 'h', hostName: 'H', subjectId: 'math10', matchDurationSeconds: 10 });
  manager.joinRoom({ pin: timed.pin, guestUserId: 'g', guestName: 'G' });
  const started = manager.startMatch(timed.pin).room!;
  assert.equal(manager.getRoom(timed.pin, started.startedAt! + 10001)!.status, 'FINISHED');
});
