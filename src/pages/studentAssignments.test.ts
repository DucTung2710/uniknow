import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getStudentClassrooms, getStudentSubmission, getSubmissionLabel } from './studentAssignments';
import type { ClassroomGrade10, StudentHomeworkSubmission } from '../types';

const student = { id: 'me', email: 'ME@school.vn' };
const classes = [
  { id: 'mine', students: [{ userId: 'me', email: '' }], assignments: [{ id: 'published', isPublished: true }, { id: 'draft', isPublished: false }] },
  { id: 'email', students: [{ userId: 'legacy', email: 'me@school.vn' }], assignments: [] },
  { id: 'other', students: [{ userId: 'other', email: '' }], assignments: [{ id: 'private', isPublished: true }] },
] as ClassroomGrade10[];

test('student sees only roster classes and published teacher assignments', () => {
  const visible = getStudentClassrooms(classes, student);
  assert.deepEqual(visible.map((c) => c.id), ['mine', 'email']);
  assert.deepEqual(visible[0].assignments.map((a) => a.id), ['published']);
  assert.equal(classes[0].assignments.length, 2);
  assert.deepEqual(getStudentClassrooms(classes, { id: 'stranger', email: '' }), []);
});

test('submission identity never matches empty emails', () => {
  const submissions = [{ studentUserId: 'other', studentEmail: '' }, { studentUserId: 'me', studentEmail: 'me@school.vn' }] as StudentHomeworkSubmission[];
  assert.equal(getStudentSubmission(submissions, student), submissions[1]);
  assert.equal(getStudentSubmission(submissions, { id: 'stranger', email: '' }), undefined);
  assert.equal(getStudentSubmission(submissions, { id: 'legacy', email: 'ME@school.vn' }), submissions[1]);
});

test('statuses distinguish unsubmitted, waiting, graded and retake work', () => {
  assert.equal(getSubmissionLabel(), 'Chưa nộp');
  assert.equal(getSubmissionLabel({ gradingStatus: 'PENDING_TEACHER_REVIEW' } as StudentHomeworkSubmission), 'Chờ giáo viên chấm');
  assert.equal(getSubmissionLabel({ gradingStatus: 'GRADED_BY_TEACHER' } as StudentHomeworkSubmission), 'Giáo viên đã chấm');
  assert.equal(getSubmissionLabel({ gradingStatus: 'AUTO_GRADED' } as StudentHomeworkSubmission), 'Đã chấm tự động');
  assert.equal(getSubmissionLabel({ gradingStatus: 'RETAKE_GRANTED' } as StudentHomeworkSubmission), 'Được làm lại');
});

test('dashboard exposes teacher work before optional self-practice and preserves real submission IDs', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('./StudentDashboard.tsx', import.meta.url), 'utf8');
  assert.ok(source.indexOf('Bài tập giáo viên giao') < source.indexOf('Tự luyện, tiến độ & thành tích'));
  assert.ok(source.includes('getStudentClassrooms(classrooms, activeProfile)'));
  assert.ok(source.includes('getStudentSubmission(asg.submissions || [], activeProfile)'));
  assert.ok(source.includes('classroomId: cls.id, assignmentId: asg.id'));
  assert.ok(source.includes("studentSubmitAssignment(\n                    activeHomeworkModal.classroomId,\n                    activeHomeworkModal.assignmentId"));
  assert.ok(source.includes("mySub.gradingStatus === 'GRADED_BY_TEACHER' || mySub.gradingStatus === 'AUTO_GRADED'"));
  assert.ok(source.includes('>Mở phòng thi</button>'));
  assert.ok(source.includes('uniknow_pending_exam_code'));
  assert.ok(source.includes('<details className="student-more">'));
  assert.ok(!source.includes('Tạo bài tập'));
});

test('empty homework is blocked but written answers and Python work proceed', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('./StudentDashboard.tsx', import.meta.url), 'utf8');
  const guard = source.slice(source.indexOf('                  if (!homeworkWrittenText.trim()'), source.indexOf('                  studentSubmitAssignment('));
  const validate = new Function('homeworkWrittenText', 'homeworkPythonCode', 'activeHomeworkModal', 'addToast', `${guard}\n return true;`);
  let warnings = 0;
  assert.equal(validate(' ', '', { deliveryMode: 'HYBRID_WORKSHEET_UPLOAD' }, () => warnings++), undefined);
  assert.equal(warnings, 1);
  assert.equal(validate('answer', '', { deliveryMode: 'HYBRID_WORKSHEET_UPLOAD' }, () => warnings++), true);
  assert.equal(validate('', 'print(1)', { deliveryMode: 'CODING_LAB_PYTHON10' }, () => warnings++), true);
  assert.ok(source.includes("asg.dueDate || 'Chưa đặt hạn'"));
  assert.ok(source.includes('Giáo viên chưa giao bài nào trong lớp này.'));
  assert.ok(source.includes('Bạn chưa tham gia lớp.'));
});
