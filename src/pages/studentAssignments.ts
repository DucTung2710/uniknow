import type { ClassroomGrade10, StudentHomeworkSubmission } from '../types';

type StudentIdentity = { id: string; email: string };
const matchesStudent = (id: string, email: string, student: StudentIdentity) =>
  id === student.id || Boolean(student.email.trim() && email.trim().toLowerCase() === student.email.trim().toLowerCase());

export const getStudentClassrooms = (classrooms: ClassroomGrade10[], student: StudentIdentity) =>
  classrooms
    .filter((classroom) => classroom.students.some((member) => matchesStudent(member.userId, member.email, student)))
    .map((classroom) => ({ ...classroom, assignments: classroom.assignments.filter((assignment) => assignment.isPublished) }));

export const getStudentSubmission = (submissions: StudentHomeworkSubmission[], student: StudentIdentity) =>
  submissions.find((submission) => matchesStudent(submission.studentUserId, submission.studentEmail, student));

export const getSubmissionLabel = (submission?: StudentHomeworkSubmission) => {
  if (!submission) return 'Chưa nộp';
  return {
    PENDING_TEACHER_REVIEW: 'Chờ giáo viên chấm',
    GRADED_BY_TEACHER: 'Giáo viên đã chấm',
    AUTO_GRADED: 'Đã chấm tự động',
    RETAKE_GRANTED: 'Được làm lại',
  }[submission.gradingStatus];
};
