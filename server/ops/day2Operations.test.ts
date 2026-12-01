import { readSessionResponse } from '../test/sessionFixture';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServerInstance } from '../../server';
import { createHealthMonitor, pruneOldChatUploads } from './healthMonitor';
import { isSmtpConfigured, sendSystemEmail } from './mailer';

describe('Day-2 Operations: Brute-Force Shield, OTP Recovery, Teacher Reset, Rollover & 24/7 Watchdog', () => {
  let tmpDir: string;
  let baseUrl: string;
  let instance: Awaited<ReturnType<typeof createServerInstance>>;
  let adminToken = '';
  let studentToken = '';
  let teacherToken = '';
  let teacherUserId = '';

  async function api(
    endpoint: string,
    options: {
      method?: string;
      token?: string;
      body?: unknown;
      headers?: Record<string, string>;
    } = {}
  ) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: options.method || 'GET',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.headers || {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const data = await readSessionResponse(res).catch(() => ({}));
    return { status: res.status, ok: res.ok, data: data as Record<string, any> };
  }

  before(async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_APP_PASSWORD;

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-day2-ops-'));
    const vaultPath = path.join(tmpDir, 'server-vault.json');
    const chatDir = path.join(tmpDir, 'chat');

    // Create a fake backup file in <dataDir>/backups to verify lastBackupFile detection
    const backupsDir = path.join(tmpDir, 'backups');
    fs.mkdirSync(backupsDir, { recursive: true });
    fs.writeFileSync(path.join(backupsDir, 'uniknow_20261129_020000.sql.gz.enc'), 'encrypted-backup');

    instance = await createServerInstance({
      vaultFilePath: vaultPath,
      chatDataDir: chatDir,
      attachFrontend: false,
      port: 0,
    });

    await new Promise<void>((resolve) => {
      instance.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = instance.httpServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'fpt_admin', password: 'fptttttttttt1' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;

    const stuLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'hocsinh_thpt', password: 'Hocsinh123!' },
    });
    assert.equal(stuLogin.status, 200);
    studentToken = stuLogin.data.token;

    const teacherLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'thayhung_fpt', password: 'Giaovien123!' },
    });
    assert.equal(teacherLogin.status, 200);
    teacherToken = teacherLogin.data.token;
    teacherUserId = teacherLogin.data.user.id;
  });

  after(async () => {
    instance.healthMonitor.stop();
    await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
    await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    await instance.runtimeBus.close();
    await instance.storageAdapter.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('1. Enforces Redis/RuntimeBus brute-force rate limit (8 attempts / 5m -> 429) on /api/auth/login', async () => {
    const attackerHeaders = { 'X-Forwarded-For': '203.0.113.77' };

    for (let i = 1; i <= 8; i++) {
      const res = await api('/api/auth/login', {
        method: 'POST',
        headers: attackerHeaders,
        body: { identifier: 'hocsinh_thpt', password: `WrongPass_${i}!` },
      });
      assert.equal(res.status, 401, `Expected 401 on attempt #${i}`);
    }

    const blocked = await api('/api/auth/login', {
      method: 'POST',
      headers: attackerHeaders,
      body: { identifier: 'hocsinh_thpt', password: 'Hocsinh123!' },
    });
    assert.equal(blocked.status, 429);
    assert.ok(blocked.data.retryAfterSeconds > 0);

    // Legitimate student on a different IP is unaffected
    const cleanIpRes = await api('/api/auth/login', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.12' },
      body: { identifier: 'hocsinh_thpt', password: 'Hocsinh123!' },
    });
    assert.equal(cleanIpRes.status, 200);
  });

  it('2. Supports OTP forgot-password + reset-password, blocks 5 wrong OTP tries with 429, and revokes old sessions', async () => {
    // Create a dedicated student for OTP recovery testing
    const created = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Nguyễn Minh Khôi',
        username: 'minhkhoi_otp',
        email: 'minhkhoi.otp@school.edu.vn',
        password: 'InitialPassword123!',
        role: 'STUDENT',
        grade: 10,
        className: '10A1',
      },
    });
    assert.equal(created.status, 201);

    const oldLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'minhkhoi_otp', password: 'InitialPassword123!' },
    });
    assert.equal(oldLogin.status, 200);
    const oldSessionToken = oldLogin.data.token as string;

    // Step A: Request OTP and exhaust 5 wrong OTP attempts -> 429 + OTP wiped
    const forgot1 = await api('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.21' },
      body: { email: 'minhkhoi.otp@school.edu.vn' },
    });
    assert.equal(forgot1.status, 200);
    assert.equal(forgot1.data.success, true);
    assert.match(String(forgot1.data.devOtpPreview), /^\d{6}$/);

    // Stored OTP in runtimeBus must be SHA-256 hashed, never plaintext
    const storedOtp = await instance.runtimeBus.getJson<{ otpHash: string; attempts: number }>(
      'auth:otp:minhkhoi.otp@school.edu.vn'
    );
    assert.ok(storedOtp);
    assert.equal(storedOtp.otpHash.length, 64);
    assert.notEqual(storedOtp.otpHash, forgot1.data.devOtpPreview);

    for (let attempt = 1; attempt <= 4; attempt++) {
      const wrong = await api('/api/auth/reset-password', {
        method: 'POST',
        body: {
          email: 'minhkhoi.otp@school.edu.vn',
          otp: '000000',
          newPassword: 'BrandNewPassword123!',
        },
      });
      assert.equal(wrong.status, 400);
    }

    const fifthWrong = await api('/api/auth/reset-password', {
      method: 'POST',
      body: {
        email: 'minhkhoi.otp@school.edu.vn',
        otp: '000000',
        newPassword: 'BrandNewPassword123!',
      },
    });
    assert.equal(fifthWrong.status, 429);
    const wipedOtp = await instance.runtimeBus.getJson('auth:otp:minhkhoi.otp@school.edu.vn');
    assert.equal(wipedOtp, null);

    // Step B: Request fresh OTP and complete password reset
    const forgot2 = await api('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.22' },
      body: { email: 'minhkhoi.otp@school.edu.vn' },
    });
    assert.equal(forgot2.status, 200);
    const validOtp = String(forgot2.data.devOtpPreview);
    assert.match(validOtp, /^\d{6}$/);

    const resetOk = await api('/api/auth/reset-password', {
      method: 'POST',
      body: {
        email: 'minhkhoi.otp@school.edu.vn',
        otp: validOtp,
        newPassword: 'BrandNewPassword123!',
      },
    });
    assert.equal(resetOk.status, 200);
    assert.equal(resetOk.data.success, true);

    // Old token must be revoked, old password must fail, new password must succeed
    const oldMe = await api('/api/auth/me', { token: oldSessionToken });
    assert.equal(oldMe.status, 401);

    const oldPwdTry = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'minhkhoi_otp', password: 'InitialPassword123!' },
    });
    assert.equal(oldPwdTry.status, 401);

    const newPwdLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'minhkhoi.otp@school.edu.vn', password: 'BrandNewPassword123!' },
    });
    assert.equal(newPwdLogin.status, 200);
    assert.ok(newPwdLogin.data.token);
  });

  it('3. Allows verified Teacher to reset password for own classroom student (200) and blocks unowned classrooms (403)', async () => {
    // Create a second verified teacher who owns a DIFFERENT classroom
    const otherTeacherRes = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Cô Thu Hà',
        username: 'cothuha_gv',
        email: 'thuha.gv@school.edu.vn',
        password: 'TeacherPassword123!',
        role: 'TEACHER',
        teacherStatus: 'VERIFIED_EDUCATOR',
      },
    });
    assert.equal(otherTeacherRes.status, 201);

    const otherTeacherLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'cothuha_gv', password: 'TeacherPassword123!' },
    });
    assert.equal(otherTeacherLogin.status, 200);
    const otherTeacherToken = otherTeacherLogin.data.token as string;

    // Ensure Thay Hung has a dedicated active classroom for password reset testing
    const createdTeacherCls = await api('/api/admin/classrooms', {
      method: 'POST',
      token: adminToken,
      body: {
        className: '10A1 — Lớp Toán Thầy Hùng',
        grade: 10,
        teacherId: teacherUserId,
        inviteCode: 'THAYHUNG-10A1',
        autoApproveJoinRequests: true,
      },
    });
    assert.equal(createdTeacherCls.status, 201);
    const thayHungClass = createdTeacherCls.data.item;

    const stuRes = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Lê Hoàng Nam',
        username: 'hoangnam_10a1',
        email: 'hoangnam.10a1@school.edu.vn',
        password: 'ForgotThisPassword123!',
        role: 'STUDENT',
        grade: 10,
        className: '10A1',
      },
    });
    assert.equal(stuRes.status, 201);
    const enrolledStudentId = stuRes.data.item.id as string;

    const stuJoinLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'hoangnam_10a1', password: 'ForgotThisPassword123!' },
    });
    assert.equal(stuJoinLogin.status, 200);

    const joinRes = await api(`/api/db/classrooms/${thayHungClass.id}/join`, {
      method: 'POST',
      token: stuJoinLogin.data.token,
      body: { inviteCode: thayHungClass.inviteCode },
    });
    assert.equal(joinRes.status, 200);
    assert.equal((await api('/api/classes/'+thayHungClass.id+'/requests/'+enrolledStudentId+'/approve',{
      method:'POST',token:teacherToken,
    })).status,200);

    // Unowned classroom teacher MUST be rejected with 403
    const forbiddenOtherTeacher = await api(
      `/api/db/classrooms/${thayHungClass.id}/students/${enrolledStudentId}/reset-password`,
      {
        method: 'POST',
        token: otherTeacherToken,
      }
    );
    assert.equal(forbiddenOtherTeacher.status, 403);

    // Student trying to call teacher reset endpoint MUST be rejected with 403
    const forbiddenStudentActor = await api(
      `/api/db/classrooms/${thayHungClass.id}/students/${enrolledStudentId}/reset-password`,
      {
        method: 'POST',
        token: studentToken,
      }
    );
    assert.equal(forbiddenStudentActor.status, 403);

    // Owning verified teacher resets student's password -> 200 + 8-char temp password + mustChangePassword=true
    const resetByOwner = await api(
      `/api/db/classrooms/${thayHungClass.id}/students/${enrolledStudentId}/reset-password`,
      {
        method: 'POST',
        token: teacherToken,
      }
    );
    assert.equal(resetByOwner.status, 200);
    assert.equal(resetByOwner.data.success, true);
    assert.equal(resetByOwner.data.username, 'hoangnam_10a1');
    assert.equal(typeof resetByOwner.data.temporaryPassword, 'string');
    assert.equal(resetByOwner.data.temporaryPassword.length, 8);

    // Student logs in with new temporaryPassword and sees mustChangePassword=true
    const tempLogin = await api('/api/auth/login', {
      method: 'POST',
      body: {
        identifier: 'hoangnam_10a1',
        password: resetByOwner.data.temporaryPassword,
      },
    });
    assert.equal(tempLogin.status, 200);
    assert.equal(tempLogin.data.user.mustChangePassword, true);
  });

  it('4. Executes Academic Year Rollover (10->11, 11->12, 12->isAlumni) and blocks submissions to archived classrooms (403)', async () => {
    // Create explicit K10, K11, K12 students
    const s10 = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Học Sinh Khối 10',
        username: 'hs_khoi_10_rollover',
        email: 'k10.rollover@school.edu.vn',
        password: 'StudentPass123!',
        role: 'STUDENT',
        grade: 10,
        className: '10A5',
      },
    });
    const s11 = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Học Sinh Khối 11',
        username: 'hs_khoi_11_rollover',
        email: 'k11.rollover@school.edu.vn',
        password: 'StudentPass123!',
        role: 'STUDENT',
        grade: 11,
        className: '11A2',
      },
    });
    const s12 = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Học Sinh Khối 12',
        username: 'hs_khoi_12_rollover',
        email: 'k12.rollover@school.edu.vn',
        password: 'StudentPass123!',
        role: 'STUDENT',
        grade: 12,
        className: '12A1',
      },
    });
    assert.equal(s10.status, 201);
    assert.equal(s11.status, 201);
    assert.equal(s12.status, 201);

    // Ensure K11 & K12 have grade-matching selectedSubjects before rollover
    instance.serverVault.upsertUser({
      ...instance.serverVault.findUserById(s11.data.item.id)!,
      selectedSubjects: ['math11', 'phys11'],
    });
    instance.serverVault.upsertUser({
      ...instance.serverVault.findUserById(s12.data.item.id)!,
      selectedSubjects: ['math12', 'chem12'],
    });

    // Create an active classroom with a published assignment and enroll hocsinh_thpt
    const clsCreated = await api('/api/admin/classrooms', {
      method: 'POST',
      token: adminToken,
      body: {
        className: '10A5 — Lớp Năm Học Cũ',
        grade: 10,
        academicYear: '2026 - 2027',
        inviteCode: 'OLD-10A5-26',
        autoApproveJoinRequests: true,
        assignments: [
          {
            id: 'asg_old_year_1',
            classroomId: 'cls_old_year',
            title: 'Bài tập Hàm số bậc hai',
            description: 'Ôn tập học kỳ',
            subjectId: 'math10',
            chapterNumber: 1,
            deliveryMode: 'HYBRID_WORKSHEET_UPLOAD',
            durationMinutes: 45,
            dueDate: '2027-12-31',
            allowLateSubmission: true,
            strictAntiCheat: false,
            allowFormulaSheet: true,
            matrixConfig: {
              tier1Percent: 40,
              tier2Percent: 30,
              tier3Percent: 20,
              tier4Percent: 10,
            },
            questionIds: [],
            attachments: [],
            rubricCriteria: [],
            submissions: [],
            isPublished: true,
            createdAt: '2026-09-05',
          },
        ],
      },
    });
    assert.equal(clsCreated.status, 201);
    const oldClassroomId = clsCreated.data.item.id as string;

    const joinOld = await api(`/api/db/classrooms/${oldClassroomId}/join`, {
      method: 'POST',
      token: studentToken,
      body: { inviteCode: 'OLD-10A5-26' },
    });
    assert.equal(joinOld.status, 200);

    // Non-admin cannot trigger rollover
    const teacherRollover = await api('/api/admin/academic-year/rollover', {
      method: 'POST',
      token: teacherToken,
      body: { newAcademicYear: '2027 - 2028' },
    });
    assert.equal(teacherRollover.status, 403);

    // Super Admin executes Academic Year Rollover
    const rollover = await api('/api/admin/academic-year/rollover', {
      method: 'POST',
      token: adminToken,
      body: { newAcademicYear: '2027 - 2028', archiveOldClassrooms: true },
    });
    assert.equal(rollover.status, 200);
    assert.equal(rollover.data.success, true);
    assert.equal(rollover.data.newAcademicYear, '2027 - 2028');
    assert.ok(rollover.data.archivedClassroomsCount >= 1);
    assert.ok(rollover.data.alumniGraduatedCount >= 1);
    assert.ok(rollover.data.promotedTo12Count >= 1);
    assert.ok(rollover.data.promotedTo11Count >= 1);

    const after10 = instance.serverVault.findUserById(s10.data.item.id)!;
    assert.equal(after10.grade, 11);
    assert.equal(after10.className, '11A5');
    assert.ok(after10.selectedSubjects.includes('math11'));

    const after11 = instance.serverVault.findUserById(s11.data.item.id)!;
    assert.equal(after11.grade, 12);
    assert.equal(after11.className, '12A2');
    assert.deepEqual(after11.selectedSubjects, ['math12', 'phys12']);

    const after12 = instance.serverVault.findUserById(s12.data.item.id)!;
    assert.equal(after12.isAlumni, true);
    assert.equal(after12.graduationYear, new Date().getFullYear());
    assert.equal(after12.isRankedEligible, false);

    // Alumni retains full login & own history access, but is excluded from other students' leaderboard projection
    const alumniLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'hs_khoi_12_rollover', password: 'StudentPass123!' },
    });
    assert.equal(alumniLogin.status, 200);
    assert.equal(alumniLogin.data.user.isAlumni, true);

    const alumniBootstrap = await api('/api/db/bootstrap', { token: alumniLogin.data.token });
    assert.equal(alumniBootstrap.status, 200);

    const activeStudentBootstrap = await api('/api/db/bootstrap', { token: studentToken });
    assert.equal(activeStudentBootstrap.status, 200);
    assert.equal(
      (activeStudentBootstrap.data.users as any[]).some((u) => u.id === after12.id),
      false,
      'Alumni must be filtered out from active student leaderboard projections'
    );

    // Submissions to archived classrooms MUST be rejected with 403 and exact Vietnamese message
    const archivedSub = await api('/api/db/submissions', {
      method: 'POST',
      token: studentToken,
      body: {
        classroomId: oldClassroomId,
        assignmentId: 'asg_old_year_1',
        submission: {
          id: 'sub_after_archive',
          assignmentId: 'asg_old_year_1',
          classroomId: oldClassroomId,
          studentUserId: 'u_student_demo',
          studentFullName: 'Học Sinh Demo',
          studentEmail: 'hocsinh@thpt-fpt.edu.vn',
          submittedAt: new Date().toISOString(),
          isLate: false,
          seedSignatureUsed: 'SEED-1',
          writtenWorkLatexOrText: 'Bài làm nộp muộn sau khi đóng năm học',
          tabSwitchCount: 0,
          timeSpentSeconds: 120,
          integrityStatus: 'CLEAN',
          gradingStatus: 'PENDING_TEACHER_REVIEW',
          finalScoreScale10: 0,
          xpBonusAwarded: 0,
        },
      },
    });
    assert.equal(archivedSub.status, 403);
    assert.equal(archivedSub.data.error, 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.');
  });

  it('5. Prunes >180-day chat uploads while preserving recent files and guarding protected PDF directories', () => {
    const uploadsDir = path.join(tmpDir, 'chat', 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });

    const oldFile1 = path.join(uploadsDir, 'old_note_185d.png');
    const oldFile2 = path.join(uploadsDir, 'old_draft_240d.pdf');
    const recentFile1 = path.join(uploadsDir, 'recent_homework_10d.png');
    const recentFile2 = path.join(uploadsDir, 'today_formula.jpg');
    const gitkeep = path.join(uploadsDir, '.gitkeep');

    for (const f of [oldFile1, oldFile2, recentFile1, recentFile2, gitkeep]) {
      fs.writeFileSync(f, 'test-bytes');
    }

    const nowSec = Date.now() / 1000;
    fs.utimesSync(oldFile1, nowSec - 185 * 86400, nowSec - 185 * 86400);
    fs.utimesSync(oldFile2, nowSec - 240 * 86400, nowSec - 240 * 86400);
    fs.utimesSync(recentFile1, nowSec - 10 * 86400, nowSec - 10 * 86400);
    fs.utimesSync(gitkeep, nowSec - 400 * 86400, nowSec - 400 * 86400);

    const result = pruneOldChatUploads(uploadsDir, 180);
    assert.equal(result.deletedCount, 2);
    assert.equal(fs.existsSync(oldFile1), false);
    assert.equal(fs.existsSync(oldFile2), false);
    assert.equal(fs.existsSync(recentFile1), true);
    assert.equal(fs.existsSync(recentFile2), true);
    assert.equal(fs.existsSync(gitkeep), true);

    // Safety guard: never delete inside answer-pdfs
    const answerPdfsDir = path.join(tmpDir, 'answer-pdfs');
    fs.mkdirSync(answerPdfsDir, { recursive: true });
    const protectedPdf = path.join(answerPdfsDir, 'de_thi_minh_hoa.pdf');
    fs.writeFileSync(protectedPdf, '%PDF-1.4');
    fs.utimesSync(protectedPdf, nowSec - 365 * 86400, nowSec - 365 * 86400);

    const guarded = pruneOldChatUploads(answerPdfsDir, 180);
    assert.equal(guarded.deletedCount, 0);
    assert.equal(fs.existsSync(protectedPdf), true);
  });

  it('6. Exposes /api/admin/ops/metrics, /api/admin/ops/test-alert, watchdog cooldown & wire-level SMTP client', async () => {
    // RBAC check
    const stuMetrics = await api('/api/admin/ops/metrics', { token: studentToken });
    assert.equal(stuMetrics.status, 403);

    // Simulate two 5xx errors and verify rolling 1-hour counter in metrics
    instance.healthMonitor.recordHttp5xx();
    instance.healthMonitor.recordHttp5xx();

    const metricsRes = await api('/api/admin/ops/metrics', { token: adminToken });
    assert.equal(metricsRes.status, 200);
    const m = metricsRes.data;
    assert.equal(typeof m.ok, 'boolean');
    assert.equal(m.ok, true);
    assert.equal(typeof m.uptimeSeconds, 'number');
    assert.ok(m.memoryUsedMb > 0);
    assert.ok(m.memoryTotalMb >= m.memoryUsedMb);
    assert.ok(m.memoryPercent >= 0 && m.memoryPercent <= 100);
    assert.ok(m.diskUsedPercent === null || (m.diskUsedPercent >= 0 && m.diskUsedPercent <= 100));
    assert.ok(m.diskFreeGb === null || m.diskFreeGb >= 0);
    assert.ok(m.http5xxLastHour >= 2);
    assert.equal(m.dbOk, true);
    assert.equal(m.cacheOk, true);
    assert.equal(m.smtpConfigured, false);
    assert.equal(m.r2Configured, false);
    assert.equal(m.lastBackupFile, 'uniknow_20261129_020000.sql.gz.enc');

    // Fallback test-alert when SMTP is unconfigured
    assert.equal(isSmtpConfigured(), false);
    const fallbackAlert = await api('/api/admin/ops/test-alert', {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(fallbackAlert.status, 200);
    assert.equal(fallbackAlert.data.success, true);
    assert.equal(fallbackAlert.data.sentViaSmtp, false);
    assert.equal(typeof fallbackAlert.data.message, 'string');

    // Verify real SMTP protocol exchange against an ephemeral local SMTP server + 30-min watchdog cooldown
    const receivedMessages: string[] = [];
    const mockSmtpServer = net.createServer((sock) => {
      let inData = false;
      let dataBuf = '';
      sock.write('220 mock-smtp.local ESMTP ready\r\n');
      sock.on('data', (chunk) => {
        const text = chunk.toString('utf-8');
        if (inData) {
          dataBuf += text;
          if (dataBuf.includes('\r\n.\r\n')) {
            receivedMessages.push(dataBuf);
            inData = false;
            dataBuf = '';
            sock.write('250 2.0.0 OK queued\r\n');
          }
          return;
        }
        for (const rawLine of text.split(/\r?\n/)) {
          const cmd = rawLine.trim();
          if (!cmd) continue;
          if (cmd.startsWith('EHLO')) {
            sock.write('250-mock-smtp.local\r\n250 AUTH PLAIN LOGIN\r\n');
          } else if (cmd.startsWith('AUTH PLAIN')) {
            sock.write('235 2.7.0 Accepted\r\n');
          } else if (cmd.startsWith('MAIL FROM:')) {
            sock.write('250 2.1.0 Sender OK\r\n');
          } else if (cmd.startsWith('RCPT TO:')) {
            sock.write('250 2.1.5 Recipient OK\r\n');
          } else if (cmd === 'DATA') {
            inData = true;
            sock.write('354 End data with <CR><LF>.<CR><LF>\r\n');
          } else if (cmd === 'QUIT') {
            sock.write('221 2.0.0 Bye\r\n');
            sock.end();
          }
        }
      });
    });

    await new Promise<void>((resolve) => mockSmtpServer.listen(0, '127.0.0.1', () => resolve()));
    const smtpAddr = mockSmtpServer.address();
    assert.ok(smtpAddr && typeof smtpAddr === 'object');

    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = String(smtpAddr.port);
    process.env.SMTP_TLS = 'false';
    process.env.SMTP_USER = 'ops-bot@school.edu.vn';
    process.env.SMTP_APP_PASSWORD = 'abcd-efgh-ijkl-mnop';
    process.env.ALERT_EMAIL_TO = 'principal@school.edu.vn';

    try {
      assert.equal(isSmtpConfigured(), true);
      const directMail = await sendSystemEmail({
        to: 'principal@school.edu.vn',
        subject: 'Kiểm tra SMTP tiếng Việt',
        text: 'Nội dung cảnh báo vận hành 24/7.',
      });
      assert.equal(directMail.sent, true);
      assert.equal(directMail.mode, 'smtp');
      assert.equal(receivedMessages.length, 1);

      // Watchdog triggers once on unhealthy DB and respects 30-min cooldown on immediate repeat
      const customMonitor = createHealthMonitor({
        storageAdapter: { ping: async () => false },
        runtimeBus: { ping: async () => true },
        dataDir: tmpDir,
        checkIntervalMs: 3600_000,
      });
      try {
        const firstCheck = await customMonitor.runWatchdogCheck();
        assert.equal(firstCheck.alerted, true);
        assert.ok(firstCheck.metrics.lastAlertAt);
        assert.equal(receivedMessages.length, 2);

        const cooldownCheck = await customMonitor.runWatchdogCheck();
        assert.equal(cooldownCheck.alerted, false);
        assert.equal(receivedMessages.length, 2);
      } finally {
        customMonitor.stop();
      }
    } finally {
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_PORT;
      delete process.env.SMTP_TLS;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_APP_PASSWORD;
      delete process.env.ALERT_EMAIL_TO;
      await new Promise<void>((resolve) => mockSmtpServer.close(() => resolve()));
    }
  });
});
