import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getSelfStudyGrade, getSelfStudyResources, getStudyFallbackFormulas } from './selfStudy';
import { createStudyHash, formatRouteHash, readStudyTargetFromHash } from '../utils/hashRouter';
import type { Subject, Question, FlashcardItem } from '../types';

const subject = (id: string, grade: Subject['grade'] = 10, baseCode: Subject['baseCode'] = 'cs'): Subject => ({ id, grade, baseCode, name: id, shortName: id, description: '', chapters: [], accentColor: '#c2410c', iconName: 'BookOpen', isMandatory: true });
test('tự học mặc định đúng lớp của học sinh khi đang chọn toàn cấp', () => {
  assert.equal(getSelfStudyGrade('ALL', 11, '10A1'), 11);
  assert.equal(getSelfStudyGrade('ALL', undefined, '12A2'), 12);
  assert.equal(getSelfStudyGrade(10, 12, '12A2'), 10);
  assert.equal(getSelfStudyGrade('ALL', undefined, 'Chưa vào lớp'), 10);
});
test('số tài liệu và xem trước dùng dữ liệu đúng môn, không mượn bài môn khác', () => {
  const cs = subject('cs11', 11);
  cs.chapters = [{ number: 1, title: 'Hàm', progress: 0, formulas: [{ title: 'Định nghĩa hàm', latex: '', note: 'Dùng def.' }] }];
  const questions = [{ id: 'q1', subjectId: 'cs11' }, { id: 'q2', subjectId: 'math11' }] as Question[];
  const cards = [{ id: 'c1', subjectId: 'cs11' }, { id: 'c2', subjectId: 'hist10' }] as FlashcardItem[];
  const actual = getSelfStudyResources(cs, questions, cards);
  assert.equal(actual.questionCount, 1); assert.equal(actual.cardCount, 1);
  assert.equal(actual.formulas[0].chapter, 'Hàm'); assert.equal(actual.formulas[0].note, 'Dùng def.');
  const empty = getSelfStudyResources(subject('empty'), questions, cards);
  assert.equal(empty.formulas.length, 0); assert.equal(empty.cardCount, 0); assert.equal(empty.questionCount, 0);
});
test('dùng đúng bộ công thức dự phòng giống trang học, thẻ thật được ưu tiên', () => {
  const math = subject('math12', 12, 'math');
  const fallback = getStudyFallbackFormulas(math);
  assert.ok(fallback.length > 0);
  const summary = getSelfStudyResources(math, [], []);
  assert.equal(summary.formulas.length, fallback.length); assert.equal(summary.cardCount, fallback.length);
  assert.equal(getSelfStudyResources(math, [], [{ id: 'real', subjectId: math.id } as FlashcardItem]).cardCount, 1);
  assert.equal(getStudyFallbackFormulas(subject('eng11', 11, 'eng')).length, 0);
});
test('mỗi nút học mở đúng môn, chế độ và giữ nguyên khi định tuyến chuẩn hóa', () => {
  for (const mode of ['theory', 'flashcards', 'sandbox'] as const) {
    const hash = createStudyHash('phys11', mode);
    assert.deepEqual(readStudyTargetFromHash(hash), { subjectId: 'phys11', mode });
    assert.equal(formatRouteHash('learn', hash), hash);
  }
  assert.equal(readStudyTargetFromHash('#/admin?subject=math10&study=sandbox'), null);
  assert.equal(readStudyTargetFromHash('#/learn?subject=math10&study=bad'), null);
  assert.equal(readStudyTargetFromHash('#/learn?subject=%3Cscript%3E'), null);
  assert.equal(formatRouteHash('landing', createStudyHash('math10', 'theory')), '#/landing');
  assert.equal(formatRouteHash('phong-lab', '#/phong-lab?lab=python'), '#/phong-lab?lab=python');
});
