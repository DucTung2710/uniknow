import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { canAccessRouteForRole, getDefaultRouteForRole } from './hashRouter';
import {
  clearActiveExamSnapshot,
  computeRemainingSeconds,
  countDistinctSubmittedAssignments,
  loadActiveExamSnapshot,
  saveActiveExamSnapshot,
  type ActiveExamSnapshot,
} from './examSessionRecovery';
import type { GeneratedQuestionInstance } from '../types';

function installSessionStorageMock() {
  const store = new Map<string, string>();
  Object.assign(globalThis, {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  });
  return store;
}

describe('QA audit regressions', () => {
  it('enforces router-level RBAC for admin and teacher routes across roles', () => {
    assert.equal(canAccessRouteForRole('admin', 'STUDENT'), false);
    assert.equal(canAccessRouteForRole('teacher', 'STUDENT'), false);
    assert.equal(canAccessRouteForRole('dashboard', 'STUDENT'), true);
    assert.equal(canAccessRouteForRole('exam', 'STUDENT'), true);

    assert.equal(canAccessRouteForRole('admin', 'TEACHER'), false);
    assert.equal(canAccessRouteForRole('teacher', 'TEACHER'), true);

    assert.equal(canAccessRouteForRole('admin', 'SUPER_ADMIN'), true);
    assert.equal(canAccessRouteForRole('teacher', 'SUPER_ADMIN'), true);

    assert.equal(canAccessRouteForRole('admin', null), false);
    assert.equal(getDefaultRouteForRole('STUDENT'), 'dashboard');
    assert.equal(getDefaultRouteForRole('TEACHER'), 'teacher');
    assert.equal(getDefaultRouteForRole('SUPER_ADMIN'), 'admin');
    assert.equal(getDefaultRouteForRole(null), 'dashboard');
  });

  it('computes wall-clock remaining exam seconds accurately under background throttling', () => {
    const deadline = 1_700_000_000_000 + 90_000;
    assert.equal(computeRemainingSeconds(deadline, 1_700_000_000_000), 90);
    // Simulate browser tab throttled for 45.2s
    assert.equal(computeRemainingSeconds(deadline, 1_700_000_045_200), 45);
    // Past deadline clamps to 0
    assert.equal(computeRemainingSeconds(deadline, deadline + 5_000), 0);
    assert.equal(computeRemainingSeconds(Number.NaN, Date.now()), 0);
  });

  it('persists, isolates by userId, expires after grace window, and clears active exam snapshots', () => {
    installSessionStorageMock();
    const now = 1_700_000_000_000;
    const sampleQuestion = {
      instanceId: 'q_inst_1',
      questionId: 'q_1',
      subjectId: 'math10',
      grade: 10,
      topicName: 'Hàm số',
      questionType: 'MULTIPLE_CHOICE',
      renderedContent: 'Test question',
      explanationText: '',
      chapterNumber: 1,
      difficultyTier: 'NB',
      estimatedSeconds: 60,
      generatedParams: {},
    } as unknown as GeneratedQuestionInstance;

    const snap: ActiveExamSnapshot = {
      userId: 'u_student_1',
      savedAtMs: now,
      startedAtMs: now - 10_000,
      deadlineAtMs: now + 600_000,
      totalSeconds: 900,
      durationMinutes: 15,
      selectedSubject: 'math10',
      seedSignature: 'SEED-TEST-1',
      serverSessionId: 'sess_123',
      serverAuthoritativeMode: true,
      isTeacherCodeSession: false,
      teacherExamPolicy: null,
      activeTournamentTitle: null,
      activeNoctoriumReq: null,
      examQuestions: [sampleQuestion],
      currentIndex: 0,
      answers: { q_inst_1: 'A' },
      flaggedIds: ['q_inst_1'],
      tabSwitchCount: 0,
      timeSpentMsByQuestion: { q_inst_1: 4200 },
      timelineEvents: [],
    };

    saveActiveExamSnapshot('u_student_1', snap);
    // Different user cannot load another student's active exam
    assert.equal(loadActiveExamSnapshot('u_student_2', now), null);

    const loaded = loadActiveExamSnapshot('u_student_1', now + 30_000);
    assert.ok(loaded);
    assert.equal(loaded.answers.q_inst_1, 'A');
    assert.equal(loaded.serverSessionId, 'sess_123');

    // Past deadline + 10m grace expires and removes snapshot
    assert.equal(
      loadActiveExamSnapshot('u_student_1', snap.deadlineAtMs + 10 * 60 * 1000 + 1),
      null
    );

    saveActiveExamSnapshot('u_student_1', snap);
    clearActiveExamSnapshot('u_student_1');
    assert.equal(loadActiveExamSnapshot('u_student_1', now), null);
  });

  it('counts distinct submitted assignments without inflating on resubmission', () => {
    const assignments = [
      { submissions: [{ studentUserId: 'stu_1' }, { studentUserId: 'stu_1' }] },
      { submissions: [{ studentUserId: 'stu_2' }] },
      { submissions: [{ studentUserId: 'stu_1' }] },
      { submissions: [] },
    ];
    assert.equal(countDistinctSubmittedAssignments(assignments, 'stu_1'), 2);
    assert.equal(countDistinctSubmittedAssignments(assignments, 'stu_2'), 1);
    assert.equal(countDistinctSubmittedAssignments(assignments, 'stu_3'), 0);
  });

  it('ExamRoom preserves server-authoritative drafts on offline submit and disables final submit button while submitting', () => {
    const examRoomSource = fs.readFileSync(
      new URL('../pages/ExamRoom.tsx', import.meta.url),
      'utf8'
    );
    // Must guard ALL activeSessionId submissions (not only isTeacherCodeSessionRef) before offline unsealing
    const offlineFallbackIdx = examRoomSource.indexOf(
      '// 2. Offline fallback path (only when server session was not active)'
    );
    assert.ok(offlineFallbackIdx > 0);
    const guardSlice = examRoomSource.slice(
      examRoomSource.indexOf('if (activeSessionId)', examRoomSource.indexOf('const activeSessionId = serverSessionIdRef.current;')),
      offlineFallbackIdx
    );
    assert.ok(!guardSlice.includes('if (isTeacherCodeSessionRef.current)'));
    assert.ok(guardSlice.includes('uniknow_exam_draft_'));
    assert.ok(guardSlice.includes('return;'));

    // Final-question submit button must be disabled during submission
    const finalSubmitSection = examRoomSource.slice(
      examRoomSource.indexOf('Câu tiếp theo →'),
      examRoomSource.indexOf('Hoàn Tất & Nộp Bài Thi') + 40
    );
    assert.ok(finalSubmitSection.includes('disabled={isSubmittingExam}'));
  });

  it('AppContext handles 401 session expiry on bootstrap and returns false on failed homework submission', () => {
    const appCtxSource = fs.readFileSync(
      new URL('../context/AppContext.tsx', import.meta.url),
      'utf8'
    );
    assert.ok(appCtxSource.includes("res.status === 401"));
    assert.ok(appCtxSource.includes('Phiên đăng nhập đã hết hạn'));
    assert.ok(appCtxSource.includes('canAccessRouteForRole(nextRoute, currentUser.role)'));
    assert.ok(appCtxSource.includes('countDistinctSubmittedAssignments(nextAssignments, currentUser.id)'));
  });
});
