import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
import {
  applySm2DailyReview,
  calculateSm2SrsMetadata,
  MAX_SM2_EASINESS_FACTOR,
  MAX_SM2_INTERVAL_DAYS,
  sanitizeSrsMetadataMap,
} from './fairnessEngine';
import { DuelRoomManager } from '../server/duelRoomManager';
import { createCompressionMiddleware, isCompressibleContentType } from '../../server/httpCompression';
import { clearChatMediaBlobCache, fetchAuthorizedMediaBlobUrl } from '../features/chat/chatApi';
import type { GeneratedQuestionInstance, SrsCardMetadata } from '../types';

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
    assert.ok(!appCtxSource.includes('!apiRes.offline'));
    assert.ok(!appCtxSource.includes("currentUser?.email || 'fptcute@gmail.com'"));
  });

  it('SM-2 calculation never overflows beyond 365 days / EF 3.0 and sanitizeSrsMetadataMap repairs corrupt entries', () => {
    let meta: SrsCardMetadata = {
      flashcardId: 'fc_overflow_test',
      easinessFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewDate: '2026-12-02T12:00:00.000Z',
      lastQuality: 5,
    };
    const now = new Date('2026-12-02T12:00:00.000Z');
    for (let i = 0; i < 30; i++) {
      meta = calculateSm2SrsMetadata(meta, 5, now);
      assert.ok(meta.intervalDays <= MAX_SM2_INTERVAL_DAYS);
      assert.ok(meta.easinessFactor <= MAX_SM2_EASINESS_FACTOR);
      assert.ok(new Date(meta.nextReviewDate).getUTCFullYear() <= 2028);
    }

    const repaired = sanitizeSrsMetadataMap(
      {
        fc_bad: {
          flashcardId: 'fc_bad',
          easinessFactor: 99,
          intervalDays: 46684583,
          repetitions: 40,
          nextReviewDate: '+129844-11-01T12:00:00.000Z',
          lastQuality: 5,
        },
        fc_2100: {
          flashcardId: 'fc_2100',
          easinessFactor: 3.0,
          intervalDays: 365,
          repetitions: 20,
          nextReviewDate: '2100-07-12T12:00:00.000Z',
          lastQuality: 5,
        },
        fc_legacy_stuck: {
          flashcardId: 'fc_legacy_stuck',
          easinessFactor: 2.5,
          intervalDays: 365,
          repetitions: 15,
          nextReviewDate: '2027-12-02T12:00:00.000Z',
          lastQuality: 5,
        },
        fc_legit_365: {
          flashcardId: 'fc_legit_365',
          easinessFactor: 2.8,
          intervalDays: 365,
          repetitions: 8,
          nextReviewDate: '2027-12-02T12:00:00.000Z',
          lastQuality: 5,
          lastReviewedDate: '2026-12-02',
        },
      },
      now
    );

    assert.equal(repaired.fc_bad.intervalDays, 1);
    assert.equal(repaired.fc_bad.easinessFactor, 2.5);
    assert.equal(repaired.fc_bad.nextReviewDate.slice(0, 10), '2026-12-02');

    assert.equal(repaired.fc_2100.intervalDays, 1);
    assert.equal(repaired.fc_2100.easinessFactor, 2.5);
    assert.equal(repaired.fc_2100.nextReviewDate.slice(0, 10), '2026-12-02');

    assert.equal(repaired.fc_legacy_stuck.intervalDays, 1);
    assert.equal(repaired.fc_legacy_stuck.repetitions, 0);

    assert.equal(repaired.fc_legit_365.intervalDays, 365);
    assert.equal(repaired.fc_legit_365.easinessFactor, 2.8);
    assert.equal(repaired.fc_legit_365.nextReviewDate.slice(0, 10), '2027-12-02');
  });

  it('applySm2DailyReview prevents same-day spam compounding, supports same-day re-rating, and advances across days', () => {
    const day1 = new Date('2026-12-02T12:00:00.000Z');
    let current: SrsCardMetadata | undefined;

    const first = applySm2DailyReview(current, 'fc_daily', 5, day1);
    assert.equal(first.unchangedToday, false);
    assert.equal(first.reRatedToday, false);
    assert.equal(first.metadata.intervalDays, 1);
    assert.equal(first.metadata.repetitions, 1);
    current = first.metadata;

    for (let i = 0; i < 10; i++) {
      const spam = applySm2DailyReview(current, 'fc_daily', 5, day1);
      assert.equal(spam.unchangedToday, true);
      assert.equal(spam.metadata.intervalDays, 1);
      assert.equal(spam.metadata.repetitions, 1);
      current = spam.metadata;
    }

    const rerated = applySm2DailyReview(current, 'fc_daily', 3, day1);
    assert.equal(rerated.unchangedToday, false);
    assert.equal(rerated.reRatedToday, true);
    assert.equal(rerated.metadata.repetitions, 1);
    assert.equal(rerated.metadata.intervalDays, 1);
    assert.ok(rerated.metadata.easinessFactor < 2.5);
    current = rerated.metadata;

    const day2 = new Date('2026-12-03T12:00:00.000Z');
    const step2 = applySm2DailyReview(current, 'fc_daily', 5, day2);
    assert.equal(step2.reRatedToday, false);
    assert.equal(step2.metadata.repetitions, 2);
    assert.equal(step2.metadata.intervalDays, 3);
    current = step2.metadata;

    const day5 = new Date('2026-12-06T12:00:00.000Z');
    const step3 = applySm2DailyReview(current, 'fc_daily', 5, day5);
    assert.equal(step3.metadata.repetitions, 3);
    assert.ok(step3.metadata.intervalDays >= 7);
  });

  it('StudentDashboard allows RETAKE_GRANTED action buttons and filters subjects by selectedGrade', () => {
    const dashSource = fs.readFileSync(
      new URL('../pages/StudentDashboard.tsx', import.meta.url),
      'utf8'
    );
    assert.ok(dashSource.includes("mySub.gradingStatus === 'RETAKE_GRANTED'"));
    assert.ok(dashSource.includes('gradeFilteredSubjects'));
  });

  it('DuelRoomManager.claimEloSettlement allows once per finished match and blocks duplicate claims', () => {
    const manager = new DuelRoomManager();
    const room = manager.createRoom({
      hostUserId: 'u_host',
      hostName: 'Host',
      hostElo: 1200,
      subjectId: 'math10',
    });
    manager.joinRoom({ pin: room.pin, guestUserId: 'u_guest', guestName: 'Guest', guestElo: 1200 });
    manager.startMatch(room.pin);
    assert.equal(manager.claimEloSettlement(room.pin, 'u_host').allowed, false);

    manager.updateProgress(room.pin, 'HOST', { score: 200, questionIndex: 4, lockedRound: 4, finished: true });
    manager.updateProgress(room.pin, 'GUEST', { score: 150, questionIndex: 4, lockedRound: 4, finished: true });

    assert.equal(manager.claimEloSettlement(room.pin, 'u_stranger').allowed, false);
    assert.equal(manager.claimEloSettlement(room.pin, 'u_host').allowed, true);
    assert.equal(manager.claimEloSettlement(room.pin, 'u_host').allowed, false);
    assert.equal(manager.claimEloSettlement(room.pin, 'u_guest').allowed, true);
  });

  it('POST /api/db/submissions rejects late submissions when allowLateSubmission is false', async () => {
    const { createServerInstance } = await import('../../server');
    const { enrollFixtureStudent } = await import('../../server/test/classAdmissionFixture');
    const { readSessionResponse } = await import('../../server/test/sessionFixture');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-late-sub-'));
    let cleanup: (() => Promise<void>) | undefined;
    try {
      const inst = await createServerInstance({
        vaultFilePath: path.join(tmpDir, 'vault.json'),
        attachFrontend: false,
        port: 0,
      });
      enrollFixtureStudent(inst.serverVault);
      await new Promise<void>((r) => inst.httpServer.listen(0, '127.0.0.1', () => r()));
      const addr = inst.httpServer.address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}`;
      cleanup = async () => {
        await new Promise<void>((r) => inst.httpServer.close(() => r()));
        await Promise.allSettled([inst.runtimeBus.close(), inst.storageAdapter.close()]);
      };

      const student = inst.serverVault.getUsers().find((u) => u.role === 'STUDENT')!;
      const cls = inst.serverVault.getClassrooms()[0]!;
      inst.serverVault.upsertClassroom({
        ...cls,
        students: [
          ...(cls.students || []),
          {
            userId: student.id,
            username: student.username,
            fullName: student.fullName,
            email: student.email,
            groupTeamName: 'Tổ 1',
            eloRating: student.eloRating,
            xpPoints: student.xpPoints,
            streakDays: student.streakDays,
            trustScore: student.trustScore,
            rosterStatus: 'ACTIVE',
            assignmentsSubmitted: 0,
            assignmentsTotal: 1,
            averageClassScore10: 0,
            teacherPrivateNote: '',
            retakeTokensGranted: 0,
            joinedAt: '2026-01-01',
          },
        ],
        assignments: [
          {
            id: 'asg_no_late',
            classroomId: cls.id,
            examCode: 'NOLATE1',
            title: 'No Late Assignment',
            description: 'Test',
            subjectId: 'math10',
            chapterNumber: 1,
            deliveryMode: 'HYBRID_WORKSHEET_UPLOAD',
            durationMinutes: 30,
            dueDate: '2020-01-01T00:00:00Z',
            allowLateSubmission: false,
            strictAntiCheat: false,
            allowFormulaSheet: true,
            matrixConfig: { tier1Percent: 25, tier2Percent: 25, tier3Percent: 25, tier4Percent: 25 },
            questionIds: [],
            attachments: [],
            rubricCriteria: [],
            submissions: [],
            isPublished: true,
            createdAt: '2020-01-01',
          },
        ],
      });

      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: student.username, password: 'Hocsinh123!' }),
      });
      const loginData = (await readSessionResponse(loginRes)) as { token?: string };
      const res = await fetch(`${baseUrl}/api/db/submissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${loginData.token}`,
        },
        body: JSON.stringify({
          classroomId: cls.id,
          assignmentId: 'asg_no_late',
          submission: { writtenWorkLatexOrText: 'late work' },
        }),
      });
      assert.equal(res.status, 403);
    } finally {
      if (cleanup) await cleanup();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('clearChatMediaBlobCache revokes cached ObjectURLs', async () => {
    const origFetch = globalThis.fetch;
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    const revoked: string[] = [];
    globalThis.fetch = (async () => new Response(new Blob(['img']), { status: 200 })) as typeof fetch;
    URL.createObjectURL = (() => 'blob:mock-1') as typeof URL.createObjectURL;
    URL.revokeObjectURL = ((u: string) => {
      revoked.push(u);
    }) as typeof URL.revokeObjectURL;
    try {
      const url = await fetchAuthorizedMediaBlobUrl('/api/chat/uploads/test-1');
      assert.equal(url, 'blob:mock-1');
      clearChatMediaBlobCache();
      assert.deepEqual(revoked, ['blob:mock-1']);
    } finally {
      globalThis.fetch = origFetch;
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it('createCompressionMiddleware compresses >1KB JSON responses with gzip and skips small/binary payloads', async () => {
    assert.equal(isCompressibleContentType('application/json; charset=utf-8'), true);
    assert.equal(isCompressibleContentType('application/javascript'), true);
    assert.equal(isCompressibleContentType('text/css'), true);
    assert.equal(isCompressibleContentType('image/png'), false);
    assert.equal(isCompressibleContentType('application/pdf'), false);
    assert.equal(isCompressibleContentType('text/event-stream'), false);

    const express = (await import('express')).default;
    const http = await import('node:http');
    const zlib = await import('node:zlib');

    const app = express();
    app.use(createCompressionMiddleware());
    app.get('/big', (_req, res) => {
      res.json({ payload: 'x'.repeat(2048) });
    });
    app.get('/small', (_req, res) => {
      res.json({ ok: true });
    });

    const server = http.createServer(app);
    const staticDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-compress-'));
    const largeJs = `console.log("${'a'.repeat(500 * 1024)}");`;
    fs.writeFileSync(path.join(staticDir, 'large.js'), largeJs, 'utf8');
    app.use('/static', express.static(staticDir));

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };
    try {
      const fetchPath = (reqPath: string, acceptEncoding: string) =>
        new Promise<{ headers: Record<string, string | string[] | undefined>; body: Buffer }>(
          (resolve, reject) => {
            http
              .get(
                `http://127.0.0.1:${addr.port}${reqPath}`,
                { headers: { 'Accept-Encoding': acceptEncoding } },
                (res) => {
                  const chunks: Buffer[] = [];
                  res.on('data', (c) => chunks.push(c));
                  res.on('end', () => resolve({ headers: res.headers, body: Buffer.concat(chunks) }));
                }
              )
              .on('error', reject);
          }
        );

      const bigRes = await fetchPath('/big', 'gzip');
      assert.equal(bigRes.headers['content-encoding'], 'gzip');
      assert.ok(String(bigRes.headers['vary'] || '').toLowerCase().includes('accept-encoding'));
      const decoded = JSON.parse(zlib.gunzipSync(bigRes.body).toString('utf8'));
      assert.equal(decoded.payload.length, 2048);

      const smallRes = await fetchPath('/small', 'gzip');
      assert.equal(smallRes.headers['content-encoding'], undefined);
      assert.deepEqual(JSON.parse(smallRes.body.toString('utf8')), { ok: true });

      const brStaticRes = await fetchPath('/static/large.js', 'br');
      assert.equal(brStaticRes.headers['content-encoding'], 'br');
      assert.equal(zlib.brotliDecompressSync(brStaticRes.body).toString('utf8'), largeJs);

      const gzipStaticRes = await fetchPath('/static/large.js', 'gzip');
      assert.equal(gzipStaticRes.headers['content-encoding'], 'gzip');
      assert.equal(zlib.gunzipSync(gzipStaticRes.body).toString('utf8'), largeJs);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(staticDir, { recursive: true, force: true });
    }
  });

  it('Google students default to "Chưa vào lớp", sync className/grade on classroom approval, and heal legacy 10A1 vault entries', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-class-sync-'));
    const vaultPath = path.join(tmpDir, 'vault.json');
    const { ServerVault } = await import('../server/serverVault');
    try {
      const vault = new ServerVault({ filePath: vaultPath });
      const gg = vault.authenticateOrRegisterGoogleUser({
        email: 'ggstudent@school.edu.vn',
        fullName: 'Google Student',
        sub: 'sub_123',
      });
      assert.equal(gg.ok, true);
      if (!gg.ok) return;
      assert.equal(gg.user.className, 'Chưa vào lớp');

      const teacher = vault.getUsers().find((u) => u.role === 'TEACHER');
      assert.ok(teacher);
      const room11 = vault.upsertClassroom({
        id: 'cls_11a3_test',
        className: '11A3',
        schoolName: 'THPT Chuyên Test',
        grade: 11,
        academicYear: '2026-2027',
        textbookSet: 'KNTT',
        teacherId: teacher.id,
        teacherEmail: teacher.email,
        teacherFullName: teacher.fullName,
        inviteCode: 'TEST-11A3',
        primarySubjectId: 'math11',
        announcementBanner: '',
        autoApproveJoinRequests: false,
        students: [
          {
            userId: gg.user.id,
            username: gg.user.username,
            fullName: gg.user.fullName,
            email: gg.user.email,
            groupTeamName: 'Tổ 1',
            eloRating: 1200,
            xpPoints: 100,
            streakDays: 1,
            trustScore: 100,
            rosterStatus: 'ACTIVE',
            assignmentsSubmitted: 0,
            assignmentsTotal: 0,
            averageClassScore10: 0,
            teacherPrivateNote: '',
            retakeTokensGranted: 0,
            joinedAt: '2026-12-03',
          },
        ],
        pendingJoinStudentIds: [],
        assignments: [],
        createdAt: '2026-12-03T00:00:00.000Z',
      });
      assert.equal(room11.className, '11A3');

      const syncedUser = vault.getUsers().find((u) => u.id === gg.user.id);
      assert.equal(syncedUser?.className, '11A3');
      assert.equal(syncedUser?.grade, 11);
      assert.equal(syncedUser?.schoolName, 'THPT Chuyên Test');

      // Simulate legacy vault.json with stuck '10A1' Google accounts (1 enrolled in 12A5, 1 un-enrolled)
      const ggUnenrolled = vault.authenticateOrRegisterGoogleUser({
        email: 'ggunenrolled@school.edu.vn',
        fullName: 'Google Free',
        sub: 'sub_456',
      });
      assert.equal(ggUnenrolled.ok, true);
      if (!ggUnenrolled.ok) return;

      const rawDisk = JSON.parse(fs.readFileSync(vaultPath, 'utf8'));
      for (const u of rawDisk.users) {
        if (u.id === gg.user.id || u.id === ggUnenrolled.user.id) {
          u.className = '10A1';
          u.grade = 10;
        }
      }
      rawDisk.classrooms.push({
        ...room11,
        id: 'cls_12a5_test',
        className: '12A5',
        grade: 12,
        inviteCode: 'TEST-12A5',
        students: [{ ...room11.students[0] }],
      });
      // Remove gg from 11A3 so 12A5 is the only active room
      const idx11 = rawDisk.classrooms.findIndex((c: { id: string }) => c.id === 'cls_11a3_test');
      rawDisk.classrooms[idx11].students = [];
      fs.writeFileSync(vaultPath, JSON.stringify(rawDisk, null, 2), 'utf8');

      const reloaded = new ServerVault({ filePath: vaultPath });
      const healedEnrolled = reloaded.getUsers().find((u) => u.id === gg.user.id);
      const healedUnenrolled = reloaded.getUsers().find((u) => u.id === ggUnenrolled.user.id);
      assert.equal(healedEnrolled?.className, '12A5');
      assert.equal(healedEnrolled?.grade, 12);
      assert.equal(healedUnenrolled?.className, 'Chưa vào lớp');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
