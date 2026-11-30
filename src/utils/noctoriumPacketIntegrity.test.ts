import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateNoctoriumIsomorphicPacket } from './noctoriumBankEngine';
import { SEED_QUESTIONS } from '../data/seedData';
import type { NoctoriumExamSessionRequest, Question } from '../types';

const request: NoctoriumExamSessionRequest = {
  requestId: 'integrity-test', title: 'Test fixture only', gradeCode: 'XFM',
  durationMinutes: 90, mode: 'FULL_GDPT2018', part1Count: 12, part2Count: 4, part3Count: 6,
};

// Minimal algorithm fixtures, not curriculum added to the application bank.
const fixtures: Question[] = [
  { ...SEED_QUESTIONS[0], id: 'fixture_mc', subjectId: 'math12', grade: 12, examSection: 'PHAN_I' },
  { ...SEED_QUESTIONS[0], id: 'fixture_tf', subjectId: 'math12', grade: 12,
    questionType: 'TRUE_FALSE_CLUSTER', examSection: 'PHAN_II',
    statementsPayload: (['a', 'b', 'c', 'd'] as const).map((id) => ({ id, text: 'Fixture statement', isTrue: true })) },
  { ...SEED_QUESTIONS[0], id: 'fixture_short', subjectId: 'math12', grade: 12,
    questionType: 'SHORT_ANSWER', examSection: 'PHAN_III', correctShortAnswer: 2 },
];

const unavailable = /Chưa đủ học liệu đúng lớp và cấu trúc để tạo đề FULL_GDPT2018/;

test('full exams reject the incomplete demo bank instead of returning a cross-grade partial packet', () => {
  assert.throws(() => generateNoctoriumIsomorphicPacket(request, SEED_QUESTIONS, 'fixed'), unavailable);
});

test('full exams reject missing section types and grade/subject mismatches, including targeted fallback', () => {
  for (const pool of [
    fixtures.slice(0, 2),
    fixtures.map((q) => ({ ...q, grade: 10 as const })),
    fixtures.map((q) => ({ ...q, subjectId: 'math10' })),
  ]) {
    assert.throws(() => generateNoctoriumIsomorphicPacket({ ...request, targetBaiHoc: 'Hàm số bậc hai' }, pool, 'fixed'), unavailable);
  }
});

test('full exams reject invalid counts and unspecified grade before generation', () => {
  for (const part1Count of [-1, 1.5, NaN, Infinity]) {
    assert.throws(() => generateNoctoriumIsomorphicPacket({ ...request, part1Count }, fixtures, 'fixed'), unavailable);
  }
  assert.throws(() => generateNoctoriumIsomorphicPacket({ ...request, gradeCode: 'ALL' }, fixtures, 'fixed'), unavailable);
});

test('complete grade-matched fixtures produce every requested section and deterministic packet', () => {
  const packet = generateNoctoriumIsomorphicPacket(request, fixtures, 'fixed');
  assert.equal(packet.questions.length, 22);
  for (const [section, type, count] of [
    ['PHAN_I', 'MULTIPLE_CHOICE', 12], ['PHAN_II', 'TRUE_FALSE_CLUSTER', 4], ['PHAN_III', 'SHORT_ANSWER', 6],
  ] as const) {
    const questions = packet.questions.filter((q) => q.examSection === section);
    assert.equal(questions.length, count);
    assert.ok(questions.every((q) => q.subjectId === 'math12' && q.questionType === type));
  }
  assert.deepEqual(generateNoctoriumIsomorphicPacket(request, fixtures, 'fixed'), packet);
});

test('practice drills retain existing fallback behavior', () => {
  const packet = generateNoctoriumIsomorphicPacket({ ...request, mode: 'MA_DANG_DRILL', part1Count: 5, part2Count: 0, part3Count: 0 }, SEED_QUESTIONS, 'fixed');
  assert.equal(packet.questions.length, 5);
});
