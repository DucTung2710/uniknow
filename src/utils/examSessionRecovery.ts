import type {
  AntiCheatTimelineEvent,
  GeneratedQuestionInstance,
  NoctoriumExamSessionRequest,
} from '../types';

export const ACTIVE_EXAM_STORAGE_PREFIX = 'uniknow_active_exam_v1_';

export interface ActiveExamSnapshot {
  userId: string;
  savedAtMs: number;
  startedAtMs: number;
  deadlineAtMs: number;
  totalSeconds: number;
  durationMinutes: 15 | 45 | 50 | 90;
  selectedSubject: string;
  seedSignature: string;
  serverSessionId: string | null;
  serverAuthoritativeMode: boolean;
  isTeacherCodeSession: boolean;
  teacherExamPolicy: { allowFormulaSheet: boolean; strictAntiCheat: boolean } | null;
  activeTournamentTitle: string | null;
  activeNoctoriumReq: NoctoriumExamSessionRequest | null;
  examQuestions: GeneratedQuestionInstance[];
  currentIndex: number;
  answers: Record<string, any>;
  flaggedIds: string[];
  tabSwitchCount: number;
  timeSpentMsByQuestion: Record<string, number>;
  timelineEvents: AntiCheatTimelineEvent[];
}

export function computeRemainingSeconds(deadlineAtMs: number, nowMs = Date.now()): number {
  if (!Number.isFinite(deadlineAtMs)) return 0;
  return Math.max(0, Math.ceil((deadlineAtMs - nowMs) / 1000));
}

export function saveActiveExamSnapshot(userId: string, snapshot: ActiveExamSnapshot): void {
  if (!userId || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(`${ACTIVE_EXAM_STORAGE_PREFIX}${userId}`, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

export function loadActiveExamSnapshot(
  userId: string,
  nowMs = Date.now(),
  graceMs = 10 * 60 * 1000
): ActiveExamSnapshot | null {
  if (!userId || typeof sessionStorage === 'undefined') return null;
  const key = `${ACTIVE_EXAM_STORAGE_PREFIX}${userId}`;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveExamSnapshot> | null;
    if (
      !parsed ||
      parsed.userId !== userId ||
      !Array.isArray(parsed.examQuestions) ||
      parsed.examQuestions.length === 0 ||
      typeof parsed.deadlineAtMs !== 'number' ||
      !Number.isFinite(parsed.deadlineAtMs)
    ) {
      sessionStorage.removeItem(key);
      return null;
    }
    if (nowMs > parsed.deadlineAtMs + graceMs) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed as ActiveExamSnapshot;
  } catch {
    return null;
  }
}

export function clearActiveExamSnapshot(userId: string): void {
  if (!userId || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(`${ACTIVE_EXAM_STORAGE_PREFIX}${userId}`);
  } catch {
    // Ignore storage access errors
  }
}

export function countDistinctSubmittedAssignments(
  assignments: { submissions?: { studentUserId?: string }[] }[],
  studentUserId: string
): number {
  if (!studentUserId || !Array.isArray(assignments)) return 0;
  return assignments.reduce(
    (acc, asg) =>
      acc + ((asg.submissions || []).some((s) => s.studentUserId === studentUserId) ? 1 : 0),
    0
  );
}
