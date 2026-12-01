import type { ClassAdmission, ClassroomGrade10, User } from '../types';

export function canAccessClassroom(user: Pick<User, 'id' | 'role'>, room: ClassroomGrade10): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.role === 'TEACHER') return room.teacherId === user.id;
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
