import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  AuthoritativeExamSessionStore,
  stripExamPacketForClient,
} from '../server/authoritativeExamEngine';
import { ServerVault } from '../server/serverVault';
import { DuelRoomManager } from '../server/duelRoomManager';
import { evaluatePythonCodeSubmission } from './fairnessEngine';
import { executeCodeInWorker } from './pythonWorkerSandbox';
import {
  parseRouteFromHash,
  formatRouteHash,
  isProtectedRoute,
} from './hashRouter';
import { createGdpt2018QuestionFixtures } from './noctoriumBank.testFixtures';
import type { StudentHomeworkSubmission } from '../types';

describe('Pillar 1: Server-Authoritative Exam Grading (Zero Answer Leakage)', () => {
  it('strips all answer keys, sealed hashes, booleans, and explanations before sending to client', () => {
    const store = new AuthoritativeExamSessionStore();
    const pool = createGdpt2018QuestionFixtures();

    const clientSession = store.createSession(
      {
        userId: 'usr_student_test',
        userFullName: 'Nguyễn Minh Quân',
        userEmail: 'quan@fpt.edu.vn',
        userClass: '12A1',
        userRole: 'STUDENT',
        userElo: 1320,
        userTrustScore: 100,
        userCalibrationMatches: 3,
        subjectId: 'math12',
        durationMinutes: 90,
        noctoriumRequest: {
          requestId: 'req_gdpt_test',
          title: 'Đề Thi Thử GDPT 2018 22 Câu',
          gradeCode: 'XFM',
          durationMinutes: 90,
          mode: 'FULL_GDPT2018',
          part1Count: 12,
          part2Count: 4,
          part3Count: 6,
        },
      },
      pool
    );

    assert.equal(clientSession.questions.length, 22);
    for (const q of clientSession.questions) {
      assert.equal(q.correctOptionLabel, undefined, 'correctOptionLabel must not leak');
      assert.equal(q.expectedNumericAnswer, undefined, 'expectedNumericAnswer must not leak');
      assert.equal(q.sealedAnswer, undefined, 'sealedAnswer must not leak');
      assert.equal(q.explanationText, '', 'explanationText must be stripped during exam');
      assert.equal(q.explanationLatex, undefined, 'explanationLatex must not leak');
      if (q.shuffledOptions) {
        for (const opt of q.shuffledOptions) {
          assert.equal(opt.isCorrect, false, 'option.isCorrect must be masked as false');
          assert.equal(opt.trapExplanation, undefined, 'trapExplanation must not leak');
        }
      }
      if (q.statements) {
        for (const st of q.statements) {
          assert.equal(st.isTrue, false, 'statement.isTrue must be masked as false');
          assert.equal(st.explanation, undefined, 'statement.explanation must not leak');
        }
      }
    }
  });

  it('independently grades GDPT 2018 (Phần I 0.25đ, Phần II 0.1/0.25/0.5/1.0đ, Phần III 0.5đ) and protects against double-submit', () => {
    const store = new AuthoritativeExamSessionStore();
    const pool = createGdpt2018QuestionFixtures();

    const clientSession = store.createSession(
      {
        userId: 'usr_student_gdpt',
        subjectId: 'math12',
        durationMinutes: 90,
        noctoriumRequest: {
          requestId: 'req_gdpt_score',
          title: 'Đề Chuẩn GDPT 2018',
          gradeCode: 'XFM',
          durationMinutes: 90,
          mode: 'FULL_GDPT2018',
          part1Count: 12,
          part2Count: 4,
          part3Count: 6,
        },
      },
      pool
    );

    const serverSession = store.getSession(clientSession.sessionId);
    assert.ok(serverSession, 'Server must hold authoritative session');

    // Construct exact answers from server authoritative keys:
    // - All 12 Phần I correct -> 12 * 0.25 = 3.0đ
    // - Phần II: 4 questions with 1, 2, 3, 4 statements right -> 0.1 + 0.25 + 0.5 + 1.0 = 1.85đ
    // - 2 of 6 Phần III correct -> 2 * 0.5 = 1.0đ
    // Total = 5.85 / 10.0
    const answers: Record<string, unknown> = {};
    let p2Idx = 0;
    let p3Idx = 0;

    for (const q of serverSession.authoritativeQuestions) {
      if (q.questionType === 'MULTIPLE_CHOICE') {
        answers[q.instanceId] = q.correctOptionLabel;
      } else if (q.questionType === 'TRUE_FALSE_CLUSTER' && q.statements) {
        const desiredCorrectCount = [1, 2, 3, 4][p2Idx] ?? 4;
        p2Idx += 1;
        const map: Record<string, boolean> = {};
        q.statements.forEach((st, idx) => {
          map[st.id] = idx < desiredCorrectCount ? st.isTrue : !st.isTrue;
        });
        answers[q.instanceId] = map;
      } else if (q.questionType === 'SHORT_ANSWER') {
        if (p3Idx < 2) {
          answers[q.instanceId] = String(q.expectedNumericAnswer ?? '0');
        } else {
          answers[q.instanceId] = '99999999';
        }
        p3Idx += 1;
      }
    }

    const firstGrade = store.gradeSessionAuthoritatively({
      sessionId: clientSession.sessionId,
      answers,
      tabSwitchCount: 0,
    });
    assert.equal(firstGrade.success, true);
    if (firstGrade.success) {
      assert.equal(firstGrade.data.alreadySubmitted, false);
      assert.equal(firstGrade.data.gdptReport.part1Score, 3.0);
      assert.equal(firstGrade.data.gdptReport.part2Score, 1.85);
      assert.equal(firstGrade.data.gdptReport.part3Score, 1.0);
      assert.equal(firstGrade.data.gdptReport.scoreScale10, 5.85);
      assert.equal(firstGrade.data.attempt.scoreScale10, 5.85);
      assert.ok(firstGrade.data.gradedQuestions.length === 22);
      // Explanations & keys are now revealed post-submit
      assert.ok(
        firstGrade.data.gradedQuestions.some((q) => Boolean(q.correctOptionLabel)),
        'Post-submit response reveals authoritative correctOptionLabel'
      );
    }

    // Second submit must be idempotent and flagged as alreadySubmitted
    const secondGrade = store.gradeSessionAuthoritatively({
      sessionId: clientSession.sessionId,
      answers: {},
      tabSwitchCount: 0,
    });
    assert.equal(secondGrade.success, true);
    if (secondGrade.success) {
      assert.equal(secondGrade.data.alreadySubmitted, true);
      assert.equal(secondGrade.data.attempt.scoreScale10, 5.85);
    }
  });

  it('stripExamPacketForClient handles empty arrays cleanly', () => {
    assert.deepEqual(stripExamPacketForClient([]), []);
  });
});

describe('Pillar 2: ServerVault Cross-Device Persistence (Student -> Teacher Grading)', () => {
  it('persists student submission from Device B and allows Teacher on Device A to read & grade across restarts', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g10-vault-test-'));
    const vaultFile = path.join(tmpDir, 'server-vault.json');

    try {
      const vaultDeviceB = new ServerVault({ filePath: vaultFile });
      assert.deepEqual(vaultDeviceB.getClassrooms(), []);
      const targetClass = vaultDeviceB.upsertClassroom({
        id: 'fixture_class_cross_device',
        inviteCode: 'FIXTURE-12A1',
        grade: 12,
        className: 'Synthetic 12A1',
        schoolName: 'Test school',
        academicYear: '2026 - 2027',
        textbookSet: 'KNTT',
        primarySubjectId: 'math12',
        teacherId: 'fixture_teacher',
        teacherFullName: 'Test teacher',
        teacherEmail: 'teacher@example.test',
        announcementBanner: '',
        autoApproveJoinRequests: false,
        pendingJoinStudentIds: [],
        students: [],
        assignments: [{
          id: 'fixture_assignment_cross_device',
          classroomId: 'fixture_class_cross_device',
          title: 'Synthetic grading assignment',
          description: 'Cross-device persistence fixture',
          subjectId: 'math12',
          chapterNumber: 1,
          deliveryMode: 'HYBRID_WORKSHEET_UPLOAD',
          durationMinutes: 0,
          dueDate: '2026-12-31T23:59:59.000Z',
          allowLateSubmission: true,
          strictAntiCheat: false,
          allowFormulaSheet: false,
          matrixConfig: { tier1Percent: 100, tier2Percent: 0, tier3Percent: 0, tier4Percent: 0 },
          questionIds: [],
          attachments: [],
          rubricCriteria: [],
          submissions: [],
          isPublished: true,
          createdAt: '2026-01-01T00:00:00.000Z',
        }],
        createdAt: '2026-01-01T00:00:00.000Z',
      });
      const targetAsg = targetClass.assignments[0];

      const submission: StudentHomeworkSubmission = {
        id: 'sub_cross_device_1',
        assignmentId: targetAsg.id,
        classroomId: targetClass.id,
        studentUserId: 'usr_stu_device_b',
        studentFullName: 'Lê Hoàng Nam (Máy B)',
        studentEmail: 'nam.deviceb@fpt.edu.vn',
        submittedAt: '2026-11-18 19:00 UTC',
        isLate: false,
        seedSignatureUsed: 'SEED-DEV-B',
        autoGradedScore10: 8.5,
        writtenWorkLatexOrText: 'Ta có $a^2 = b^2 + c^2 - 2bc\\cos A$.',
        tabSwitchCount: 0,
        timeSpentSeconds: 310,
        integrityStatus: 'CLEAN',
        gradingStatus: 'PENDING_TEACHER_REVIEW',
        finalScoreScale10: 8.5,
        xpBonusAwarded: 0,
      };

      const addRes = vaultDeviceB.addHomeworkSubmission(targetClass.id, targetAsg.id, submission);
      assert.equal(addRes.success, true);

      // Fresh ServerVault instance simulating Teacher loading on Device A
      const vaultDeviceA = new ServerVault({ filePath: vaultFile });
      const teacherCls = vaultDeviceA.getClassrooms().find((c) => c.id === targetClass.id);
      const teacherAsg = teacherCls?.assignments.find((a) => a.id === targetAsg.id);
      const foundSub = teacherAsg?.submissions.find((s) => s.id === 'sub_cross_device_1');
      assert.ok(foundSub, 'Teacher on Device A must see submission from Device B');
      assert.equal(foundSub?.studentFullName, 'Lê Hoàng Nam (Máy B)');

      // Teacher grades submission
      const gradeRes = vaultDeviceA.gradeHomeworkSubmission('sub_cross_device_1', {
        classroomId: targetClass.id,
        assignmentId: targetAsg.id,
        finalScoreScale10: 9.5,
        teacherFeedbackComment: 'Trình bày định lý Cosin rất chặt chẽ!',
        xpBonusAwarded: 50,
      });
      assert.equal(gradeRes.success, true);

      // Reload again to verify disk durability
      const vaultReloaded = new ServerVault({ filePath: vaultFile });
      const reloadedSub = vaultReloaded
        .getClassrooms()
        .find((c) => c.id === targetClass.id)
        ?.assignments.find((a) => a.id === targetAsg.id)
        ?.submissions.find((s) => s.id === 'sub_cross_device_1');

      assert.equal(reloadedSub?.gradingStatus, 'GRADED_BY_TEACHER');
      assert.equal(reloadedSub?.finalScoreScale10, 9.5);
      assert.equal(reloadedSub?.teacherFeedbackComment, 'Trình bày định lý Cosin rất chặt chẽ!');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Pillar 3: Cross-Device 1v1 Arena DuelRoomManager', () => {
  it('synchronizes 6-digit PIN room lifecycle (create -> guest join -> start clock -> progress)', () => {
    const manager = new DuelRoomManager();
    const created = manager.createRoom({
      hostUserId: 'host_1',
      hostName: 'Trần Gia Huy',
      hostElo: 1450,
      subjectId: 'math10',
      preferredPin: '654321',
    });
    assert.equal(created.pin, '654321');
    assert.equal(created.status, 'WAITING');

    const joinRes = manager.joinRoom({
      pin: '654321',
      guestUserId: 'guest_2',
      guestName: 'Phạm Minh Châu',
      guestElo: 1420,
    });
    assert.equal(joinRes.success, true);
    assert.equal(joinRes.room?.status, 'READY');
    assert.equal(joinRes.room?.guestName, 'Phạm Minh Châu');

    const startRes = manager.startMatch('654321');
    assert.equal(startRes.success, true);
    assert.equal(startRes.room?.status, 'PLAYING');
    assert.ok(typeof startRes.room?.startedAt === 'number');
    assert.equal(startRes.room?.matchDurationSeconds, 180);

    const progHost = manager.updateProgress('654321', 'HOST', {
      score: 210,
      questionIndex: 1,
      lockedRound: 0,
    });
    const progGuest = manager.updateProgress('654321', 'GUEST', {
      score: 195,
      questionIndex: 1,
      lockedRound: 0,
    });

    assert.equal(progHost.success, true);
    assert.equal(progGuest.success, true);
    assert.equal(progGuest.room?.hostScore, 210);
    assert.equal(progGuest.room?.guestScore, 195);
    assert.equal(progGuest.room?.hostLockedRound, 0);
    assert.equal(progGuest.room?.guestLockedRound, 0);
  });
});

describe('Pillar 4: Python 10 Sandbox Built-ins, 3-arg range(), and List/String Methods', () => {
  it('supports 3-arg range(start, stop, step) including negative step and all Python 10 built-ins', async () => {
    const stepRangeCode = `def sum_countdown(n):
    total = 0
    for i in range(n, 0, -2):
        total += i
    return total`;

    const evalRes = evaluatePythonCodeSubmission(stepRangeCode, 'sum_countdown', [
      { id: 't1', description: 'step -2', input: '10', expectedOutput: '30', isHidden: false },
      { id: 't2', description: 'step -2 odd', input: '7', expectedOutput: '16', isHidden: false },
    ]);
    assert.equal(evalRes.passedCount, 2);

    const workerRes = await executeCodeInWorker(stepRangeCode, 'sum_countdown', '10', 2000);
    assert.equal(workerRes.success, true);
    assert.equal(workerRes.output, '30');
  });

  it('supports pow, round, sorted, reversed, str, int, float, bool, list, all, any, chr, ord, .index(), .lower(), .upper(), .strip()', async () => {
    const builtinsCode = `def inspect_all(text, nums):
    clean = text.strip().lower()
    up = clean.upper()
    idx = nums.index(max(nums))
    s_rev = list(reversed(sorted(nums)))
    val = round(pow(2, 3) + float("1.25"), 1)
    code_ok = chr(ord("A") + 2) == "C"
    flags = all([bool(1), any([False, int("5") > 2])])
    return str(up) + ":" + str(idx) + ":" + str(s_rev[0]) + ":" + str(val) + ":" + str(code_ok) + ":" + str(flags)`;

    const workerRes = await executeCodeInWorker(
      builtinsCode,
      'inspect_all',
      '"  Fpt10  ", [4, 9, 2]',
      2000
    );
    assert.equal(workerRes.success, true, workerRes.error);
    assert.equal(workerRes.output, 'FPT10:1:9:9.3:True:True');

    const directRes = evaluatePythonCodeSubmission(builtinsCode, 'inspect_all', [
      {
        id: 't_builtins',
        description: 'All Python 10 built-ins + methods',
        input: '"  Fpt10  ", [4, 9, 2]',
        expectedOutput: 'FPT10:1:9:9.3:True:True',
        isHidden: false,
      },
    ]);
    assert.equal(directRes.passedCount, 1);
  });
});

describe('Pillar 5: URL Hash Router Helpers', () => {
  it('parses and formats direct hash links (#/dashboard, #/exam, #/arena, #/leaderboard)', () => {
    assert.equal(parseRouteFromHash('#/dashboard'), 'dashboard');
    assert.equal(parseRouteFromHash('#/exam'), 'exam');
    assert.equal(parseRouteFromHash('#/arena?pin=123456'), 'arena');
    assert.equal(parseRouteFromHash('#/leaderboard'), 'leaderboard');
    assert.equal(parseRouteFromHash('#/'), 'landing');
    assert.equal(parseRouteFromHash('#/unknown-route'), 'not-found');

    assert.equal(formatRouteHash('dashboard'), '#/dashboard');
    assert.equal(formatRouteHash('arena'), '#/arena');
    assert.equal(isProtectedRoute('landing'), false);
    assert.equal(isProtectedRoute('auth'), false);
    assert.equal(isProtectedRoute('dashboard'), true);
    assert.equal(isProtectedRoute('exam'), true);
  });
});
