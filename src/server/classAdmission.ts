import type { ClassAdmission, ClassroomGrade10, ClassroomStaffAssignment, User } from '../types';
import { isTeacherVerifiedStatus } from '../utils/fairnessEngine';

type PolicyActor = Pick<User, 'id' | 'role'> &
  Partial<Pick<User, 'teacherStatus' | 'isBanned' | 'isActive'>>;

export function isActiveSuperAdmin(user: PolicyActor | null | undefined): boolean {
  return Boolean(user && user.role === 'SUPER_ADMIN' && !user.isBanned && user.isActive !== false);
}

export function isVerifiedActiveTeacher(user: PolicyActor | null | undefined): boolean {
  return Boolean(
    user &&
      user.role === 'TEACHER' &&
      !user.isBanned &&
      user.isActive !== false &&
      isTeacherVerifiedStatus(user.teacherStatus)
  );
}

export function getActiveStaffAssignments(
  room: Pick<ClassroomGrade10, 'staffAssignments'>,
  nowIso: string = new Date().toISOString().slice(0, 10)
): ClassroomStaffAssignment[] {
  const list = Array.isArray(room.staffAssignments) ? room.staffAssignments : [];
  return list.filter((a) => !a.effectiveUntil || a.effectiveUntil >= nowIso);
}

export function isClassroomHomeroomOwner(
  user: PolicyActor | null | undefined,
  room: ClassroomGrade10
): boolean {
  if (isActiveSuperAdmin(user)) return true;
  if (!isVerifiedActiveTeacher(user) || !user) return false;
  if (room.teacherId === user.id) return true;
  return getActiveStaffAssignments(room).some(
    (a) => a.teacherId === user.id && a.role === 'HOMEROOM'
  );
}

export function canTeachClassroom(
  user: PolicyActor | null | undefined,
  room: ClassroomGrade10
): boolean {
  if (isClassroomHomeroomOwner(user, room)) return true;
  if (!isVerifiedActiveTeacher(user) || !user) return false;
  return getActiveStaffAssignments(room).some(
    (a) =>
      a.teacherId === user.id &&
      (a.role === 'SUBJECT_TEACHER' || a.role === 'CO_TEACHER')
  );
}

export function canManageClassroomSubject(
  user: PolicyActor | null | undefined,
  room: ClassroomGrade10,
  subjectId?: string
): boolean {
  if (isClassroomHomeroomOwner(user, room)) return true;
  if (!isVerifiedActiveTeacher(user) || !user) return false;
  return getActiveStaffAssignments(room).some((a) => {
    if (a.teacherId !== user.id) return false;
    if (a.role === 'CO_TEACHER') return true;
    if (a.role === 'SUBJECT_TEACHER') {
      return Boolean(subjectId && a.subjectId === subjectId);
    }
    return false;
  });
}

export function canAccessClassroom(user: PolicyActor, room: ClassroomGrade10): boolean {
  if (isActiveSuperAdmin(user)) return true;
  if (user.role === 'TEACHER') return canTeachClassroom(user, room);
  return !room.isArchived && room.students.some(student => student.userId === user.id);
}

/** Membership comes exclusively from the server roster, never className or a token claim. */
export function getClassAdmission(user: Pick<User, 'id' | 'role'>, rooms: ClassroomGrade10[]): ClassAdmission {
  if (user.role !== 'STUDENT') return { class_status: 'approved', pendingClass: null };
  const active = rooms.filter(c => !c.isArchived);
  if (active.some(c => c.students.some(s => s.userId === user.id))) {
    return { class_status: 'approved', pendingClass: null };
  }
  const room = active.find(c => c.pendingJoinStudentIds?.includes(user.id));
  return room ? { class_status: 'pending', pendingClass: {
    id: room.id, className: room.className, teacherFullName: room.teacherFullName,
    requestedAt: room.joinRequestSubmittedAt?.[user.id] || room.createdAt,
  } } : { class_status: 'none', pendingClass: null };
}
