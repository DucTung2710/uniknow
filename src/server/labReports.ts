import crypto from 'node:crypto';
import type { Express } from 'express';
import type { ClassroomGrade10, LabCompletionReport, LabKind, User } from '../types';
import type { ServerVault } from './serverVault';
import { createRequireAuthMiddleware, requireRole, type AuthenticatedRequest } from './adminRoutes';
import { getActiveStaffAssignments } from './classAdmission';

const LAB_SUBJECT_BASE_CODES: Record<LabKind, string[]> = {
  python: ['cs'],
  jetbot: ['cs', 'phys'],
  logic3d: ['phys', 'cs'],
};

const LAB_SUBJECT_LABELS: Record<LabKind, string> = {
  python: 'Tin học · Lập trình Python',
  jetbot: 'Tin học / Vật lí · Robot JetBot',
  logic3d: 'Vật lí / Tin học · Mạch số 3D',
};

function matchesSubjectBaseCode(subjectId: string | undefined, baseCodes: string[]): boolean {
  if (!subjectId) return false;
  const normalized = subjectId.trim().toLowerCase();
  return baseCodes.some((code) => normalized === code || normalized.startsWith(code));
}

export interface LabTargetResolution {
  targetTeacherIds: string[];
  classroomIds: string[];
  classroomNames: string[];
  subjectLabel: string;
}

/**
 * Resolve which subject teachers (Tin học / Vật lí) in the student's active classrooms
 * should receive notifications when the student completes or submits a lab exercise.
 * Falls back to the classroom's homeroom teacher if no dedicated subject teacher is assigned.
 */
export function resolveTargetTeachersForLab(
  studentId: string,
  labKind: LabKind,
  rooms: ClassroomGrade10[],
): LabTargetResolution {
  const baseCodes = LAB_SUBJECT_BASE_CODES[labKind];
  const enrolledRooms = rooms.filter(
    (room) => !room.isArchived && room.students.some((student) => student.userId === studentId),
  );
  const teacherIds = new Set<string>();
  const classroomIds: string[] = [];
  const classroomNames: string[] = [];

  for (const room of enrolledRooms) {
    classroomIds.push(room.id);
    classroomNames.push(room.className);
    const activeStaff = getActiveStaffAssignments(room);
    const matchingSubjectTeachers = activeStaff
      .filter((a) => a.role === 'SUBJECT_TEACHER' && matchesSubjectBaseCode(a.subjectId, baseCodes))
      .map((a) => a.teacherId);
    const coTeachers = activeStaff.filter((a) => a.role === 'CO_TEACHER').map((a) => a.teacherId);

    for (const tid of matchingSubjectTeachers) teacherIds.add(tid);
    for (const tid of coTeachers) teacherIds.add(tid);

    if (matchingSubjectTeachers.length === 0 && room.teacherId) {
      // Fallback to homeroom owner so notifications are never silently lost when subject staff isn't split yet.
      teacherIds.add(room.teacherId);
    }
  }

  return {
    targetTeacherIds: Array.from(teacherIds),
    classroomIds,
    classroomNames,
    subjectLabel: LAB_SUBJECT_LABELS[labKind],
  };
}

export function isLabReportVisibleToUser(report: LabCompletionReport, user: User): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.role !== 'TEACHER') return false;
  return report.targetTeacherIds.includes(user.id);
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function mountLabReportRoutes(app: Express, vault: ServerVault): void {
  const auth = createRequireAuthMiddleware(vault);

  app.post('/api/labs/reports', auth, (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const labKind = body.labKind;
    if (labKind !== 'jetbot' && labKind !== 'python' && labKind !== 'logic3d') {
      res.status(400).json({ error: 'Loại phòng Lab không hợp lệ.' });
      return;
    }

    const lessonId = clampString(body.lessonId, 120) || 'practice';
    const lessonTitle = clampString(body.lessonTitle, 240) || lessonId;
    const status = clampString(body.status, 300) || 'Hoàn thành bài thực hành';
    const scoreLabel = clampString(body.scoreLabel, 120) || undefined;
    const code = typeof body.code === 'string' ? body.code.slice(0, 32000) : undefined;
    const durationSec =
      typeof body.durationSec === 'number' && Number.isFinite(body.durationSec) && body.durationSec >= 0
        ? Math.round(body.durationSec)
        : undefined;
    const runCount =
      typeof body.runCount === 'number' && Number.isFinite(body.runCount) && body.runCount >= 0
        ? Math.round(body.runCount)
        : undefined;

    const resolution = resolveTargetTeachersForLab(user.id, labKind, vault.getClassrooms());
    const report: LabCompletionReport = {
      id: `labrep_${crypto.randomUUID()}`,
      labKind,
      studentId: user.id,
      studentName: user.fullName || user.username,
      studentEmail: user.email || undefined,
      classroomIds: resolution.classroomIds,
      classroomNames: resolution.classroomNames,
      subjectLabel: resolution.subjectLabel,
      targetTeacherIds: resolution.targetTeacherIds,
      lessonId,
      lessonTitle,
      status,
      ...(scoreLabel ? { scoreLabel } : {}),
      ...(durationSec !== undefined ? { durationSec } : {}),
      ...(runCount !== undefined ? { runCount } : {}),
      ...(code ? { code } : {}),
      submittedAt: new Date().toISOString(),
      readByTeacherIds: [],
    };

    vault.createLabReport(user.email || user.username, report);
    res.status(201).json({
      ok: true,
      report,
      deliveredCount: resolution.targetTeacherIds.length,
      classroomNames: resolution.classroomNames,
    });
  });

  app.get('/api/teacher/lab-reports', auth, requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    res.setHeader('Cache-Control', 'no-store');
    const items = vault.getLabReportsForTeacher(user);
    const unreadCount = items.filter((item) => !item.readByTeacherIds.includes(user.id)).length;
    res.json({ items, unreadCount });
  });

  app.post('/api/teacher/lab-reports/read', auth, requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const reportIds = Array.isArray(body.reportIds)
      ? body.reportIds.filter((id): id is string => typeof id === 'string')
      : undefined;
    const updated = vault.markLabReportsRead(user, reportIds);
    res.json({ ok: true, updated });
  });
}
