import { readSessionResponse } from '../../server/test/sessionFixture';
import assert from 'node:assert/strict';
import {enrollFixtureStudent} from '../../server/test/classAdmissionFixture';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServerInstance } from '../../server';
import type { ServerVault } from './serverVault';
import { AuthoritativeExamSessionStore } from './authoritativeExamEngine';
import { buildIsomorphicExamPacket } from '../utils/fairnessEngine';
import {
  computeBellCurveFromAttempts,
  ensureParameterRulesForQuestion,
  exportAuditLogsToCsv,
  filterAuditLogs,
} from '../utils/adminHelpers';
import type { ExamAttempt, Question } from '../types';
import { SEED_QUESTIONS } from '../data/seedData';

describe('Admin Portal Backend RBAC, Auth & Full CRUD Integration', () => {
  let tmpDir: string;
  let baseUrl: string;
  let cleanupServer: (() => Promise<void>) | null = null;
  let adminToken = '';
  let studentToken = '';
  let teacherToken = '';
  let serverVaultRef: ServerVault;

  async function api(
    endpoint: string,
    options: { method?: string; token?: string; body?: unknown } = {}
  ) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: options.method || 'GET',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const data = await readSessionResponse(res).catch(() => ({}));
    return { status: res.status, ok: res.ok, data: data as Record<string, any> };
  }

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-admin-test-'));
    const vaultPath = path.join(tmpDir, 'server-vault.json');

    const instance = await createServerInstance({
      vaultFilePath: vaultPath,
      attachFrontend: false,
      port: 0,
    });

    enrollFixtureStudent(instance.serverVault);
    serverVaultRef = instance.serverVault;
    await new Promise<void>((resolve) => {
      instance.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = instance.httpServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    cleanupServer = async () => {
      await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
      await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    };

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'fpt_admin', password: 'fptttttttttt1' },
    });
    assert.equal(adminLogin.status, 200);
    assert.ok(adminLogin.data.token);
    assert.equal(adminLogin.data.user.password, undefined);
    adminToken = adminLogin.data.token;

    const stuLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'hocsinh_thpt', password: 'Hocsinh123!' },
    });
    assert.equal(stuLogin.status, 200);
    assert.equal(stuLogin.data.user.password, undefined);
    studentToken = stuLogin.data.token;

    const teacherLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'thayhung_fpt', password: 'Giaovien123!' },
    });
    assert.equal(teacherLogin.status, 200);
    teacherToken = teacherLogin.data.token;
  });

  after(async () => {
    if (cleanupServer) await cleanupServer();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('1. Enforces strict RBAC across Admin, Sync, Submission & Duel endpoints', async () => {
    const unauth = await api('/api/admin/users');
    assert.equal(unauth.status, 401);

    const stuAdmin = await api('/api/admin/users', { token: studentToken });
    assert.equal(stuAdmin.status, 403);

    const teacherAdmin = await api('/api/admin/users', { token: teacherToken });
    assert.equal(teacherAdmin.status, 403);

    const stuUserSync = await api('/api/db/users/sync', {
      method: 'POST',
      token: studentToken,
      body: { users: [] },
    });
    assert.equal(stuUserSync.status, 403);

    const stuQSync = await api('/api/db/questions/sync', {
      method: 'POST',
      token: studentToken,
      body: { questions: [] },
    });
    assert.equal(stuQSync.status, 403);

    const stuClassSync = await api('/api/db/classrooms/sync', {
      method: 'POST',
      token: studentToken,
      body: { classrooms: [] },
    });
    assert.equal(stuClassSync.status, 403);

    const forgedSub = await api('/api/db/submissions', {
      method: 'POST',
      token: studentToken,
      body: {
        classroomId: 'cls_1',
        assignmentId: 'asg_1',
        submission: {
          id: 'sub_fake_1',
          assignmentId: 'asg_1',
          classroomId: 'cls_1',
          studentUserId: 'another_student_id',
          studentFullName: 'Spoof',
          studentEmail: 'spoof@test.vn',
          submittedAt: '2026-01-01',
          tabSwitchCount: 0,
          timeSpentSeconds: 10,
          integrityStatus: 'CLEAN',
          gradingStatus: 'AUTO_GRADED',
          finalScoreScale10: 10,
          xpBonusAwarded: 0,
        },
      },
    });
    assert.equal(forgedSub.status, 403);

    // Non-host cannot delete someone else's 1v1 duel room, while Admin can close it
    const hostRoom = await api('/api/duel/rooms', {
      method: 'POST',
      token: teacherToken,
      body: {
        hostUserId: 'u_teacher_demo',
        hostName: 'Thay Hung',
        hostElo: 1500,
        subjectId: 'math10',
      },
    });
    assert.equal(hostRoom.status, 200);
    const pin = hostRoom.data.room.pin;

    const stuDeleteRoom = await api(`/api/duel/rooms/${pin}`, {
      method: 'DELETE',
      token: studentToken,
    });
    assert.equal(stuDeleteRoom.status, 403);

    const adminListRooms = await api('/api/admin/duel-rooms', { token: adminToken });
    assert.equal(adminListRooms.status, 200);
    assert.ok(adminListRooms.data.items.some((r: any) => r.pin === pin));

    const adminDeleteRoom = await api(`/api/admin/duel-rooms/${pin}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(adminDeleteRoom.status, 200);
    assert.equal(adminDeleteRoom.data.removed, true);
  });

  it('2. Teacher Registration enters PENDING_REVIEW, supports Resubmit & Admin Approval creates Classroom', async () => {
    const reg = await api('/api/auth/register-teacher', {
      method: 'POST',
      body: {
        fullName: 'Cô Lan Anh',
        username: 'colananh_thpt',
        email: 'lananh.gv@thpt-fpt.edu.vn',
        password: 'Password123!',
        phoneNumber: '0912345678',
        schoolName: 'THPT FPT Cầu Giấy',
        provinceCity: 'Hà Nội',
        primarySubjectId: 'math12',
        assignedClassNames: ['12A1'],
        yearsOfExperience: 6,
        proofDocType: 'TEACHER_ID_CARD',
        proofImageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        portfolioOrNote: 'Giáo viên Toán 12',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.teacherStatus, 'PENDING_REVIEW');
    assert.equal(reg.data.application.status, 'PENDING_REVIEW');
    const pendingToken = reg.data.token;
    const appId = reg.data.application.id;

    // Pending teacher is blocked from teacher sync until verified
    const blockedSync = await api('/api/db/classrooms/sync', {
      method: 'POST',
      token: pendingToken,
      body: { classrooms: [] },
    });
    assert.equal(blockedSync.status, 403);

    // Admin requests more info
    const askMore = await api(`/api/admin/teacher-applications/${appId}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        status: 'NEEDS_MORE_INFO',
        adminReviewFeedback: 'Vui lòng chụp rõ mặt sau thẻ.',
        canvaThreePointCheck: {
          fullNameMatched: true,
          schoolNameMatched: false,
          activeAcademicYearVerified: false,
        },
      },
    });
    assert.equal(askMore.status, 200);
    assert.equal(askMore.data.item.status, 'NEEDS_MORE_INFO');

    // Teacher resubmits proof
    const resubmit = await api('/api/auth/teacher-resubmit', {
      method: 'POST',
      token: pendingToken,
      body: {
        applicationId: appId,
        proofDocType: 'ASSIGNMENT_DECISION_DOC',
        proofImageDataUrl: 'data:image/png;base64,UPDATED',
        portfolioOrNote: 'Đã bổ sung quyết định phân công',
      },
    });
    assert.equal(resubmit.status, 200);
    assert.equal(resubmit.data.application.status, 'PENDING_REVIEW');

    // Admin approves -> VERIFIED_EDUCATOR + auto-created classroom
    const approve = await api(`/api/admin/teacher-applications/${appId}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        status: 'VERIFIED_EDUCATOR',
        adminReviewFeedback: 'Hợp lệ, đã kích hoạt LMS.',
        canvaThreePointCheck: {
          fullNameMatched: true,
          schoolNameMatched: true,
          activeAcademicYearVerified: true,
        },
      },
    });
    assert.equal(approve.status, 200);
    assert.equal(approve.data.user.teacherStatus, 'VERIFIED_EDUCATOR');
    assert.ok(approve.data.createdClassroom);
    assert.equal(approve.data.createdClassroom.teacherId, reg.data.user.id);
  });

  it('3. Supports User CRUD, Password Reset, and protects Immutable Root', async () => {
    // Cannot modify immutable root
    const editRoot = await api('/api/admin/users/u_admin_root', {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'STUDENT', isBanned: true },
    });
    assert.equal(editRoot.status, 403);

    const delRoot = await api('/api/admin/users/u_admin_root', {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delRoot.status, 403);

    const selfDel = await api('/api/admin/users/u_admin_root', {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(selfDel.status, 403);

    // Create user
    const createRes = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Trần Gia Bảo',
        username: 'giabao_12a2',
        email: 'giabao@thpt-fpt.edu.vn',
        password: 'OldPassword123!',
        role: 'STUDENT',
        grade: 12,
        className: '12A2',
        eloRating: 1350,
        xpPoints: 250,
        trustScore: 98,
      },
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.data.item.id;
    assert.equal(createRes.data.item.isRankedEligible, true);
    assert.equal(createRes.data.item.password, undefined);

    // Update user role to TEACHER -> isRankedEligible flips false & custom ELO/XP saved
    const updateRes = await api(`/api/admin/users/${createdId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'TEACHER', eloRating: 1620, xpPoints: 800, trustScore: 100 },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.item.role, 'TEACHER');
    assert.equal(updateRes.data.item.isRankedEligible, false);
    assert.equal(updateRes.data.item.eloRating, 1620);

    // Reset password & login with new password
    const resetRes = await api(`/api/admin/users/${createdId}/reset-password`, {
      method: 'POST',
      token: adminToken,
      body: { password: 'NewResetPass123!' },
    });
    assert.equal(resetRes.status, 200);

    const newLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'giabao_12a2', password: 'NewResetPass123!' },
    });
    assert.equal(newLogin.status, 200);

    // Delete created user
    const delRes = await api(`/api/admin/users/${createdId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delRes.status, 200);
  });

  it('3b. Promotes/demotes Google & password accounts and runs the Admin approval queue', async () => {
    const pwCreate = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Học Sinh Mật Khẩu',
        username: 'hs_queue_pw',
        email: 'hs.queue.pw@thpt-fpt.edu.vn',
        password: 'QueuePass123!',
        role: 'STUDENT',
      },
    });
    assert.equal(pwCreate.status, 201);
    assert.equal(pwCreate.data.item.authProvider, 'PASSWORD');
    const pwId = pwCreate.data.item.id as string;

    const gg = serverVaultRef.authenticateOrRegisterGoogleUser({
      email: 'gv.google@gmail.com',
      fullName: 'Thầy Google',
      emailVerified: true,
      sub: 'sub_gg_1',
    });
    assert.ok(gg.ok);
    const ggId = gg.user.id;
    assert.equal(gg.user.authProvider, 'GOOGLE');

    // Promote both to TEACHER
    for (const id of [pwId, ggId]) {
      const up = await api(`/api/admin/users/${id}`, {
        method: 'PATCH',
        token: adminToken,
        body: { role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR' },
      });
      assert.equal(up.status, 200);
      assert.equal(up.data.item.role, 'TEACHER');
      assert.equal(up.data.item.teacherStatus, 'VERIFIED_EDUCATOR');
      assert.equal(up.data.item.isRankedEligible, false);
    }

    // Demote Google teacher back to STUDENT
    const down = await api(`/api/admin/users/${ggId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'STUDENT' },
    });
    assert.equal(down.status, 200);
    assert.equal(down.data.item.role, 'STUDENT');
    assert.equal(down.data.item.teacherStatus, undefined);
    assert.equal(down.data.item.isRankedEligible, true);

    // Demote password teacher to student, log in, then queue (session must survive)
    assert.equal(
      (await api(`/api/admin/users/${pwId}`, { method: 'PATCH', token: adminToken, body: { role: 'STUDENT' } })).status,
      200
    );
    // Session revocation cutoff has 1s granularity; wait so the fresh login token is accepted.
    await new Promise((r) => setTimeout(r, 1100));
    const pwLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'hs_queue_pw', password: 'QueuePass123!' },
    });
    assert.equal(pwLogin.status, 200);
    const pwToken = pwLogin.data.token as string;

    const queued = await api(`/api/admin/users/${pwId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { pendingAdminPromotion: true, adminQueueNote: 'Phó hiệu trưởng' },
    });
    assert.equal(queued.status, 200);
    assert.equal(queued.data.item.pendingAdminPromotion, true);
    assert.equal(queued.data.item.adminQueueNote, 'Phó hiệu trưởng');
    assert.ok(queued.data.item.adminQueueRequestedAt);
    assert.ok(queued.data.item.adminQueueRequestedBy);
    assert.equal(queued.data.auditLog.actionType, 'ADMIN_ADD_TO_ADMIN_QUEUE');

    const me = await api('/api/auth/me', { token: pwToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.pendingAdminPromotion, undefined);
    assert.equal(me.data.user.adminQueueRequestedBy, undefined);
    assert.equal(me.data.user.adminQueueNote, undefined);

    // Non-admins cannot touch the queue
    const forbidden = await api(`/api/admin/users/${pwId}`, {
      method: 'PATCH',
      token: studentToken,
      body: { role: 'SUPER_ADMIN' },
    });
    assert.equal(forbidden.status, 403);

    // Remove from queue
    const removed = await api(`/api/admin/users/${pwId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { pendingAdminPromotion: false },
    });
    assert.equal(removed.status, 200);
    assert.equal(removed.data.item.pendingAdminPromotion, false);
    assert.equal(removed.data.item.adminQueueNote, undefined);
    assert.equal(removed.data.auditLog.actionType, 'ADMIN_REMOVE_FROM_ADMIN_QUEUE');

    // Re-queue and approve to SUPER_ADMIN
    await api(`/api/admin/users/${pwId}`, { method: 'PATCH', token: adminToken, body: { pendingAdminPromotion: true } });
    const approved = await api(`/api/admin/users/${pwId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'SUPER_ADMIN', pendingAdminPromotion: false },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.item.role, 'SUPER_ADMIN');
    assert.equal(approved.data.item.pendingAdminPromotion, false);
    assert.equal(approved.data.auditLog.actionType, 'ADMIN_APPROVE_ADMIN_QUEUE');

    // Cannot queue an existing SUPER_ADMIN; invalid role rejected
    const queueAdmin = await api(`/api/admin/users/${pwId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { pendingAdminPromotion: true },
    });
    assert.equal(queueAdmin.status, 400);
    const badRole = await api(`/api/admin/users/${pwId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'GOD' },
    });
    assert.equal(badRole.status, 400);

    // Demote the non-root admin back down
    const demoteAdmin = await api(`/api/admin/users/${pwId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR' },
    });
    assert.equal(demoteAdmin.status, 200);
    assert.equal(demoteAdmin.data.item.role, 'TEACHER');

    for (const id of [pwId, ggId]) {
      assert.equal((await api(`/api/admin/users/${id}`, { method: 'DELETE', token: adminToken })).status, 200);
    }
  });

  it('3c. Supports async scrypt login upgrade, Judge Demo mode, env GOOGLE_ADMIN_EMAILS and RATE_LIMIT_GENERAL_MAX', async () => {
    const { isModernPasswordHash } = await import('./passwordCrypto');
    const createRes = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Async Scrypt User',
        username: 'async_scrypt_user',
        email: 'async.scrypt@thpt-fpt.edu.vn',
        password: 'ScryptPass123!',
        role: 'STUDENT',
      },
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.data.item.id as string;

    // First login verifies legacy $thpt-v2$ asynchronously and upgrades stored hash to $scrypt-v1$
    const firstLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'async_scrypt_user', password: 'ScryptPass123!' },
    });
    assert.equal(firstLogin.status, 200);
    const upgradedUser = serverVaultRef.findUserById(createdId);
    assert.ok(upgradedUser && isModernPasswordHash(upgradedUser.password));

    // Second login verifies the upgraded $scrypt-v1$ hash
    const secondLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'async_scrypt_user', password: 'ScryptPass123!' },
    });
    assert.equal(secondLogin.status, 200);
    assert.equal((await api(`/api/admin/users/${createdId}`, { method: 'DELETE', token: adminToken })).status, 200);

    // Judge Demo Mode is off by default
    const prevDemo = process.env.DEMO_JUDGE_MODE;
    delete process.env.DEMO_JUDGE_MODE;
    try {
      const cfgOff = await api('/api/auth/demo-config');
      assert.equal(cfgOff.status, 200);
      assert.equal(cfgOff.data.enabled, false);
      const denied = await api('/api/auth/demo-login', { method: 'POST', body: { role: 'STUDENT' } });
      assert.equal(denied.status, 404);

      process.env.DEMO_JUDGE_MODE = 'true';
      const cfgOn = await api('/api/auth/demo-config');
      assert.equal(cfgOn.data.enabled, true);

      const rawStu = await fetch(`${baseUrl}/api/auth/demo-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'STUDENT' }),
      });
      assert.equal(rawStu.status, 200);
      assert.ok(rawStu.headers.get('set-cookie')?.includes('uniknow_session='));
      const stuBody = (await rawStu.json()) as { token?: string; class_status?: string; user?: { role?: string } };
      assert.equal(stuBody.token, undefined);
      assert.equal(stuBody.class_status, 'approved');
      assert.equal(stuBody.user?.role, 'STUDENT');

      const teacherDemo = await api('/api/auth/demo-login', { method: 'POST', body: { role: 'TEACHER' } });
      assert.equal(teacherDemo.status, 200);
      assert.equal(teacherDemo.data.user.role, 'TEACHER');

      const adminBlocked = await api('/api/auth/demo-login', { method: 'POST', body: { role: 'SUPER_ADMIN' } });
      assert.equal(adminBlocked.status, 400);
    } finally {
      if (prevDemo === undefined) delete process.env.DEMO_JUDGE_MODE;
      else process.env.DEMO_JUDGE_MODE = prevDemo;
    }

    // Env-driven GOOGLE_ADMIN_EMAILS
    const prevGoogleAdmins = process.env.GOOGLE_ADMIN_EMAILS;
    process.env.GOOGLE_ADMIN_EMAILS = 'judge.admin@example.com';
    try {
      const gAdmin = serverVaultRef.authenticateOrRegisterGoogleUser({
        email: 'judge.admin@example.com',
        fullName: 'Judge Google Admin',
        emailVerified: true,
        sub: 'sub_env_admin',
      });
      assert.ok(gAdmin.ok);
      assert.equal(gAdmin.user.role, 'SUPER_ADMIN');
      assert.equal((await api(`/api/admin/users/${gAdmin.user.id}`, { method: 'DELETE', token: adminToken })).status, 200);
    } finally {
      if (prevGoogleAdmins === undefined) delete process.env.GOOGLE_ADMIN_EMAILS;
      else process.env.GOOGLE_ADMIN_EMAILS = prevGoogleAdmins;
    }

    // Env-driven RATE_LIMIT_GENERAL_MAX reflected in RateLimit-Limit header
    const prevRateMax = process.env.RATE_LIMIT_GENERAL_MAX;
    process.env.RATE_LIMIT_GENERAL_MAX = '1500';
    try {
      const rlRes = await fetch(`${baseUrl}/api/system/status`);
      assert.equal(rlRes.status, 200);
      assert.equal(rlRes.headers.get('ratelimit-limit'), '1500');
    } finally {
      if (prevRateMax === undefined) delete process.env.RATE_LIMIT_GENERAL_MAX;
      else process.env.RATE_LIMIT_GENERAL_MAX = prevRateMax;
    }
  });

  it('4. Full CRUD for 4-format Questions, Subjects, Flashcards, Classrooms, Attempts, Feedback & Tournaments', async () => {
    // Questions: TRUE_FALSE_CLUSTER + PYTHON_CODING Grade 12
    const tfQ = await api('/api/admin/questions', {
      method: 'POST',
      token: adminToken,
      body: {
        subjectId: 'math12',
        chapterNumber: 1,
        topicName: 'Khảo sát hàm số Lớp 12 (Đúng/Sai)',
        questionType: 'TRUE_FALSE_CLUSTER',
        difficultyTier: 3,
        isParameterized: false,
        contentTemplate: 'Cho hàm số $y = x^3 - 3x$. Xét các mệnh đề:',
        statementsPayload: [
          { id: 'a', text: 'Hàm số đạt cực đại tại x = -1', isTrue: true },
          { id: 'b', text: 'Giá trị cực tiểu là 2', isTrue: false },
          { id: 'c', text: 'Đồ thị đi qua gốc tọa độ', isTrue: true },
          { id: 'd', text: 'Hàm nghịch biến trên (0;1)', isTrue: true },
        ],
        explanationText: 'Đạo hàm y\' = 3x^2 - 3.',
      },
    });
    assert.equal(tfQ.status, 201);
    const tfId = tfQ.data.item.id;

    const patchQ = await api(`/api/admin/questions/${tfId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isVerified: false },
    });
    assert.equal(patchQ.status, 200);
    assert.equal(patchQ.data.item.isVerified, false);

    const delQ = await api(`/api/admin/questions/${tfId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delQ.status, 200);

    // Subject CRUD
    const subCreate = await api('/api/admin/subjects', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Tin học Nâng cao 12', shortName: 'Tin 12+', grade: 12, baseCode: 'cs' },
    });
    assert.equal(subCreate.status, 201);
    const subId = subCreate.data.item.id;
    assert.equal((await api(`/api/admin/subjects/${subId}`, { method: 'DELETE', token: adminToken })).status, 200);

    // Flashcard CRUD
    const fcCreate = await api('/api/admin/flashcards', {
      method: 'POST',
      token: adminToken,
      body: {
        subjectId: 'math12',
        grade: 12,
        chapterNumber: 1,
        frontTitle: 'Đạo hàm e^x',
        backExplanation: '(e^x)\' = e^x',
      },
    });
    assert.equal(fcCreate.status, 201);
    const fcId = fcCreate.data.item.id;
    assert.equal((await api(`/api/admin/flashcards/${fcId}`, { method: 'DELETE', token: adminToken })).status, 200);

    // Classroom & Assignment Moderation
    const clsCreate = await api('/api/admin/classrooms', {
      method: 'POST',
      token: adminToken,
      body: {
        className: '12A1 — Đội tuyển HSG',
        grade: 12,
        teacherId: 'u_teacher_demo',
        assignments: [
          {
            id: 'asg_mod_1',
            classroomId: 'cls_temp',
            title: 'Đề luyện số 1',
            description: 'Mô tả',
            subjectId: 'math12',
            chapterNumber: 1,
            deliveryMode: 'ISOMORPHIC_AUTO_EXAM',
            durationMinutes: 45,
            createdAt: '2026-11-28',
            dueDate: '2026-12-01',
            strictAntiCheat: true,
            allowFormulaSheet: true,
            questionIds: [],
            attachments: [],
            rubricCriteria: [],
            submissions: [],
            isPublished: true,
          },
        ],
      },
    });
    assert.equal(clsCreate.status, 201);
    const clsId = clsCreate.data.item.id;

    const toggleAsg = await api(`/api/admin/classrooms/${clsId}/assignments/asg_mod_1`, {
      method: 'PATCH',
      token: adminToken,
      body: { isPublished: false },
    });
    assert.equal(toggleAsg.status, 200);
    assert.equal(toggleAsg.data.item.assignments[0].isPublished, false);

    const delAsg = await api(`/api/admin/classrooms/${clsId}/assignments/asg_mod_1`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delAsg.status, 200);
    assert.equal(delAsg.data.item.assignments.length, 0);

    assert.equal((await api(`/api/admin/classrooms/${clsId}`, { method: 'DELETE', token: adminToken })).status, 200);

    // Feedback create -> Implement (+50 XP) -> Delete
    const stuBefore = (await api('/api/admin/users', { token: adminToken })).data.items.find(
      (u: any) => u.id === 'u_student_demo'
    );
    const fbPost = await api('/api/db/feedback', {
      method: 'POST',
      token: studentToken,
      body: {
        category: 'CURRICULUM_CONTENT',
        rating: 5,
        moodTag: 'HAPPY',
        title: 'Đề xuất bổ sung ví dụ Lớp 12',
        content: 'Thêm thêm câu hỏi vận dụng cao phần nguyên hàm tích phân.',
      },
    });
    assert.equal(fbPost.status, 201);
    const fbId = fbPost.data.item.id;

    const fbImpl = await api(`/api/admin/feedback/${fbId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'IMPLEMENTED', replyText: 'Đã triển khai ngay!' },
    });
    assert.equal(fbImpl.status, 200);
    assert.equal(fbImpl.data.user.xpPoints, stuBefore.xpPoints + 50);

    const fbDel = await api(`/api/admin/feedback/${fbId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(fbDel.status, 200);

    // Tournament CRUD
    const tourCreate = await api('/api/admin/tournaments', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Thi Thử Kỳ 1 Toán 12',
        subjectId: 'math12',
        durationMinutes: 50,
        questionCount: 22,
        liveLeaderboard: [
          {
            userId: 'u_student_demo',
            fullName: 'Nguyễn Minh An',
            className: '10A1',
            currentScore: 9.5,
            questionsCompleted: 22,
            integrityStatus: 'CLEAN',
          },
        ],
      },
    });
    assert.equal(tourCreate.status, 201);
    const tourId = tourCreate.data.item.id;

    const tourKick = await api(`/api/admin/tournaments/${tourId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { liveLeaderboard: [], registeredCount: 0 },
    });
    assert.equal(tourKick.status, 200);
    assert.equal(tourKick.data.item.liveLeaderboard.length, 0);

    assert.equal((await api(`/api/admin/tournaments/${tourId}`, { method: 'DELETE', token: adminToken })).status, 200);
  });

  it('5. Enforces SystemSettings (Matrix, TabSwitch, MaintenanceMode) and Atomic Backup Restore', async () => {
    // Reject invalid matrix != 100
    const badCfg = await api('/api/admin/settings', {
      method: 'PATCH',
      token: adminToken,
      body: {
        matrixConfig: { tier1Percent: 50, tier2Percent: 50, tier3Percent: 10, tier4Percent: 0 },
      },
    });
    assert.equal(badCfg.status, 400);

    // Enable maintenance mode + custom matrix/tab config
    const goodCfg = await api('/api/admin/settings', {
      method: 'PATCH',
      token: adminToken,
      body: {
        maintenanceMode: true,
        maintenanceMessage: 'Đang bảo trì thử nghiệm',
        defaultExamDurationMinutes: 45,
        defaultExamQuestionCount: 4,
        matrixConfig: { tier1Percent: 50, tier2Percent: 50, tier3Percent: 0, tier4Percent: 0 },
        tabSwitchConfig: { firstPenalty: 4, secondPenalty: 8, thirdPenalty: 20, autoSubmitThreshold: 2 },
      },
    });
    assert.equal(goodCfg.status, 200);

    // Student blocked by maintenance mode on exam start & duel room creation
    const stuExam = await api('/api/exam/start-session', {
      method: 'POST',
      token: studentToken,
      body: { subjectId: 'math10', durationMinutes: 15 },
    });
    assert.equal(stuExam.status, 503);

    const stuRoom = await api('/api/duel/rooms', {
      method: 'POST',
      token: studentToken,
      body: { hostUserId: 'u_student_demo', hostName: 'An', subjectId: 'math10' },
    });
    assert.equal(stuRoom.status, 503);

    // Admin bypasses maintenance mode on exam start
    const adminExam = await api('/api/exam/start-session', {
      method: 'POST',
      token: adminToken,
      body: { subjectId: 'math10', durationMinutes: 15 },
    });
    assert.equal(adminExam.status, 200);

    // Verify matrix & tabSwitch threshold consumption directly
    const syntheticPool: Question[] = [
      { ...SEED_QUESTIONS[0], id: 'm_t1', difficultyTier: 1 },
      { ...SEED_QUESTIONS[0], id: 'm_t2', difficultyTier: 2 },
      { ...SEED_QUESTIONS[0], id: 'm_t3', difficultyTier: 3 },
      { ...SEED_QUESTIONS[0], id: 'm_t4', difficultyTier: 4 },
    ];
    const packet = buildIsomorphicExamPacket(syntheticPool, 'math10', 'seed_matrix', 4, {
      tier1Percent: 50,
      tier2Percent: 50,
      tier3Percent: 0,
      tier4Percent: 0,
    });
    assert.equal(packet.questions.length, 4);
    assert.ok(packet.questions.every((q) => q.difficultyTier === 1 || q.difficultyTier === 2));

    const store = new AuthoritativeExamSessionStore();
    const session = store.createSession(
      {
        userId: 'u_student_demo',
        userFullName: 'Student',
        userEmail: 's@test.vn',
        userClass: '10A1',
        userRole: 'STUDENT',
        userElo: 1200,
        userTrustScore: 100,
        userCalibrationMatches: 0,
        subjectId: 'math10',
        durationMinutes: 15,
        questionCount: 1,
        tabSwitchConfig: { firstPenalty: 4, secondPenalty: 8, thirdPenalty: 20, autoSubmitThreshold: 2 },
      },
      SEED_QUESTIONS
    );
    const graded = store.gradeSessionAuthoritatively({
      sessionId: session.sessionId,
      answers: {},
      timeSpentMsByQuestion: {},
      flaggedQuestions: [],
      tabSwitchCount: 2,
      timelineEvents: [],
    });
    assert.equal(graded.success, true);
    if (graded.success) {
      assert.equal(graded.data.attempt.integrityStatus, 'INVALIDATED');
    }

    // Export full backup -> Reject corrupted restore -> Restore clean backup (keeping root intact)
    const exported = await api('/api/admin/backup', { token: adminToken });
    assert.equal(exported.status, 200);
    assert.equal(exported.data.systemSettings.maintenanceMode, true);

    const invalidRestore = await api('/api/admin/backup', {
      method: 'POST',
      token: adminToken,
      body: { backup: { broken: true } },
    });
    assert.equal(invalidRestore.status, 400);

    // Disable maintenance in backup copy & restore atomically
    const modifiedBackup = {
      ...exported.data,
      systemSettings: { ...exported.data.systemSettings, maintenanceMode: false },
    };
    const restoreOk = await api('/api/admin/backup', {
      method: 'POST',
      token: adminToken,
      body: { backup: modifiedBackup },
    });
    assert.equal(restoreOk.status, 200);
    assert.equal(restoreOk.data.snapshot.systemSettings.maintenanceMode, false);

    // Root still works seamlessly after restore
    const rootMe = await api('/api/auth/me', { token: adminToken });
    assert.equal(rootMe.status, 200);
    assert.equal(rootMe.data.user.isImmutableRoot, true);
  });

  it('6. Pure helpers: CSV formula injection protection, Audit filtering, Bell Curve & Var extraction', () => {
    const logs = [
      {
        id: '1',
        timestamp: '2026-11-28T05:00:00Z',
        actorEmail: '=HYPERLINK("http://evil")',
        actionType: 'ADMIN_CREATE_USER',
        targetId: '+CMD|test',
        beforeValue: '-1+1',
        afterValue: '@SUM(1,2)',
      },
      {
        id: '2',
        timestamp: '2026-11-27T05:00:00Z',
        actorEmail: 'quantri@thpt.edu.vn',
        actionType: 'PROCTOR_CLEAR_FLAG',
        targetId: 'att_2',
        beforeValue: 'FLAGGED',
        afterValue: 'CLEAN',
      },
    ];
    const filtered = filterAuditLogs(logs, { actionType: 'PROCTOR_CLEAR_FLAG', fromDate: '2026-11-27' });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, '2');

    const csv = exportAuditLogsToCsv([logs[0]]);
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('"\'=HYPERLINK'));
    assert.ok(csv.includes('"\'+CMD'));
    assert.ok(csv.includes('"\'-1+1'));
    assert.ok(csv.includes('"\'@SUM'));

    const rules = ensureParameterRulesForQuestion([], ['Cho {{a}}x + {{m}} = {{b}}']);
    assert.deepEqual(
      rules.map((r) => r.varName),
      ['a', 'm', 'b']
    );

    const curve = computeBellCurveFromAttempts([
      { scoreScale10: 5 } as ExamAttempt,
      { scoreScale10: 9 } as ExamAttempt,
    ]);
    assert.equal(curve.totalCount, 2);
    assert.equal(curve.mean, 7);
    assert.equal(curve.stdDev, 2);
  });

  it('7. Enforces P0/P1 security hardening (Python VM sandbox, Duel IDOR, Classroom inviteCode & submission isolation, Bootstrap TF redaction, Exam deadline/params)', async () => {
    // Create a second student for cross-student & Duel IDOR tests
    const stu2Create = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Phạm Hoàng Minh',
        username: 'hoangminh_10a3',
        email: 'hoangminh@thpt-fpt.edu.vn',
        password: 'Student2Pass!1',
        role: 'STUDENT',
        className: '10A3',
      },
    });
    assert.equal(stu2Create.status, 201);
    const stu2Id = stu2Create.data.item.id;
    const stu2Login = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'hoangminh_10a3', password: 'Student2Pass!1' },
    });
    assert.equal(stu2Login.status, 200);
    const stu2Token = stu2Login.data.token;
    const admissionClass=await api('/api/admin/classrooms',{method:'POST',token:adminToken,body:{className:'10A3 Fixture Admission',teacherId:'u_teacher_demo'}});
    assert.equal((await api('/api/classes/'+admissionClass.data.item.id+'/requests',{method:'POST',token:stu2Token})).status,200);
    assert.equal((await api('/api/classes/'+admissionClass.data.item.id+'/requests/'+stu2Id+'/approve',{method:'POST',token:adminToken})).status,200);

    // [P0 #7.2] Duel REST IDOR protections
    const duelCreate = await api('/api/duel/rooms', {
      method: 'POST',
      token: studentToken,
      body: { subjectId: 'math10', hostElo: 9999 },
    });
    assert.equal(duelCreate.status, 200);
    const pin = duelCreate.data.room.pin;
    assert.notEqual(duelCreate.data.room.hostElo, 9999);

    // Outsider cannot read room, spoof guestUserId on join, or start match
    assert.equal((await api(`/api/duel/rooms/${pin}`, { token: stu2Token })).status, 403);
    assert.equal(
      (await api(`/api/duel/rooms/${pin}/join`, {
        method: 'POST',
        token: stu2Token,
        body: { guestUserId: 'spoofed_victim_id', guestName: 'Spoof' },
      })).status,
      403
    );
    assert.equal(
      (await api(`/api/duel/rooms/${pin}/start`, { method: 'POST', token: stu2Token })).status,
      403
    );

    // Legitimate guest joins -> identity derived from authUser
    const validJoin = await api(`/api/duel/rooms/${pin}/join`, {
      method: 'POST',
      token: stu2Token,
      body: { guestElo: 9999 },
    });
    assert.equal(validJoin.status, 200);
    assert.equal(validJoin.data.room.guestUserId, stu2Id);
    assert.notEqual(validJoin.data.room.guestElo, 9999);

    // Guest cannot start match or spoof HOST role on progress
    assert.equal(
      (await api(`/api/duel/rooms/${pin}/start`, { method: 'POST', token: stu2Token })).status,
      403
    );
    assert.equal(
      (await api(`/api/duel/rooms/${pin}/progress`, {
        method: 'POST',
        token: stu2Token,
        body: { role: 'HOST', score: 9999, finished: true },
      })).status,
      403
    );

    // Host starts match and Guest updates own GUEST progress legitimately
    assert.equal(
      (await api(`/api/duel/rooms/${pin}/start`, { method: 'POST', token: studentToken })).status,
      200
    );
    const guestProgress = await api(`/api/duel/rooms/${pin}/progress`, {
      method: 'POST',
      token: stu2Token,
      body: { role: 'GUEST', score: 150, questionIndex: 1, lockedRound: 0 },
    });
    assert.equal(guestProgress.status, 200);
    assert.equal(guestProgress.data.room.guestScore, 150);

    // [P0 #7.3] Classroom join inviteCode + member whitelist & submission isolation
    const clsRes = await api('/api/admin/classrooms', {
      method: 'POST',
      token: adminToken,
      body: {
        className: '10A3 — Kiểm thử Bảo mật',
        inviteCode: 'SEC-10A3',
        teacherId: 'u_teacher_demo',
        autoApproveJoinRequests: true,
        assignments: [
          {
            id: 'asg_sec_1',
            classroomId: 'temp',
            title: 'Bài tập kiểm thử',
            description: 'Mô tả',
            subjectId: 'math10',
            chapterNumber: 1,
            deliveryMode: 'HYBRID_WORKSHEET_UPLOAD',
            durationMinutes: 45,
            createdAt: '2026-11-28',
            dueDate: '2026-12-31',
            strictAntiCheat: false,
            allowFormulaSheet: true,
            questionIds: [],
            attachments: [],
            rubricCriteria: [],
            submissions: [],
            isPublished: true,
          },
        ],
      },
    });
    assert.equal(clsRes.status, 201);
    const secClsId = clsRes.data.item.id;

    // Join without or with wrong inviteCode -> 403
    assert.equal(
      (await api(`/api/db/classrooms/${secClsId}/join`, {
        method: 'POST',
        token: studentToken,
        body: { member: { eloRating: 9999, averageClassScore10: 10, retakeTokensGranted: 99 } },
      })).status,
      403
    );
    assert.equal(
      (await api(`/api/db/classrooms/${secClsId}/join`, {
        method: 'POST',
        token: studentToken,
        body: { inviteCode: 'WRONG-CODE' },
      })).status,
      403
    );

    // Unenrolled stu2 cannot submit -> 403
    assert.equal(
      (await api('/api/db/submissions', {
        method: 'POST',
        token: stu2Token,
        body: {
          classroomId: secClsId,
          assignmentId: 'asg_sec_1',
          submission: { writtenWorkLatexOrText: 'Unenrolled attempt' },
        },
      })).status,
      403
    );

    // Student1 joins with valid inviteCode; forged metrics are ignored
    const joinOk = await api(`/api/db/classrooms/${secClsId}/join`, {
      method: 'POST',
      token: studentToken,
      body: {
        inviteCode: 'sec-10a3',
        member: { eloRating: 9999, averageClassScore10: 10, retakeTokensGranted: 99 },
      },
    });
    assert.equal(joinOk.status, 200);
    assert.equal(joinOk.data.class_status,'approved'); // Already admitted to the fixture classroom.
    const approvedJoin = await api('/api/classes/'+secClsId+'/requests/u_student_demo/approve',{method:'POST',token:adminToken});
    assert.equal(approvedJoin.status,200);
    const joinedMember = approvedJoin.data.classroom.students.find((s:any)=>s.userId==='u_student_demo');
    assert.equal(joinedMember.averageClassScore10, 0);
    assert.equal(joinedMember.retakeTokensGranted, 0);
    assert.notEqual(joinedMember.eloRating, 9999);

    // Student1 submits -> server generates ID and ignores forged gradingStatus/finalScoreScale10/xpBonusAwarded
    const stu1Sub = await api('/api/db/submissions', {
      method: 'POST',
      token: studentToken,
      body: {
        classroomId: secClsId,
        assignmentId: 'asg_sec_1',
        submission: {
          id: 'sub_victim_fixed_id',
          writtenWorkLatexOrText: 'Bài làm của student 1',
          finalScoreScale10: 10,
          gradingStatus: 'GRADED_BY_TEACHER',
          xpBonusAwarded: 9999,
        },
      },
    });
    assert.equal(stu1Sub.status, 200);
    assert.notEqual(stu1Sub.data.submission.id, 'sub_victim_fixed_id');
    assert.equal(stu1Sub.data.submission.gradingStatus, 'PENDING_TEACHER_REVIEW');
    assert.equal(stu1Sub.data.submission.finalScoreScale10, 0);
    assert.equal(stu1Sub.data.submission.xpBonusAwarded, 0);

    // Student2 joins and submits with colliding id -> does NOT overwrite Student1's submission
    assert.equal(
      (await api(`/api/db/classrooms/${secClsId}/join`, {
        method: 'POST',
        token: stu2Token,
        body: { inviteCode: 'SEC-10A3' },
      })).status,
      200
    );
    assert.equal((await api('/api/classes/'+secClsId+'/requests/'+stu2Id+'/approve',{method:'POST',token:adminToken})).status,200);
    const stu2Sub = await api('/api/db/submissions', {
      method: 'POST',
      token: stu2Token,
      body: {
        classroomId: secClsId,
        assignmentId: 'asg_sec_1',
        submission: {
          id: stu1Sub.data.submission.id,
          writtenWorkLatexOrText: 'Bài làm của student 2',
        },
      },
    });
    assert.equal(stu2Sub.status, 200);
    assert.notEqual(stu2Sub.data.submission.id, stu1Sub.data.submission.id);

    const adminClsView = (await api('/api/db/bootstrap', { token: adminToken })).data.classrooms.find(
      (c: any) => c.id === secClsId
    );
    assert.equal(adminClsView.assignments[0].submissions.length, 2);

    // [P1 #7.4] Bootstrap TRUE_FALSE_CLUSTER redaction
    const tfCreate = await api('/api/admin/questions', {
      method: 'POST',
      token: adminToken,
      body: {
        subjectId: 'math10',
        chapterNumber: 1,
        topicName: 'Mệnh đề Đúng/Sai',
        questionType: 'TRUE_FALSE_CLUSTER',
        difficultyTier: 2,
        isParameterized: false,
        contentTemplate: 'Xét tính đúng sai:',
        statementsPayload: [
          { id: 'a', text: '2 + 2 = 4', isTrue: true, explanation: 'SECRET_TF_EXPLANATION' },
        ],
      },
    });
    assert.equal(tfCreate.status, 201);
    const stuBootstrap = await api('/api/db/bootstrap', { token: studentToken });
    assert.equal(stuBootstrap.status, 200);
    const redactedTf = stuBootstrap.data.customQuestions.find((q: any) => q.id === tfCreate.data.item.id);
    assert.ok(redactedTf);
    assert.equal(redactedTf.statementsPayload[0].isTrue, undefined);
    assert.equal(redactedTf.statementsPayload[0].explanation, '');

    // [P1 #7.5] Authoritative exam enforces server settings & expiresAtMs deadline
    const startRes = await api('/api/exam/start-session', {
      method: 'POST',
      token: studentToken,
      body: {
        subjectId: 'math10',
        durationMinutes: 15,
        questionCount: 1,
        matrixConfig: { tier1Percent: 100, tier2Percent: 0, tier3Percent: 0, tier4Percent: 0 },
      },
    });
    assert.equal(startRes.status, 200);
    const settingsRes = await api('/api/admin/settings', { token: adminToken });
    assert.equal(startRes.data.questions.length, settingsRes.data.settings.defaultExamQuestionCount);

    // Expired session rejected by gradeSessionAuthoritatively
    const store = new AuthoritativeExamSessionStore();
    const directSession = store.createSession(
      {
        userId: 'u_student_demo',
        subjectId: 'math10',
        durationMinutes: 15,
        questionCount: 1,
      },
      SEED_QUESTIONS
    );
    store.getSession(directSession.sessionId)!.expiresAtMs = Date.now() - 1000;
    const expiredGrade = store.gradeSessionAuthoritatively({
      sessionId: directSession.sessionId,
      answers: {},
    });
    assert.equal(expiredGrade.success, false);
    if (!expiredGrade.success) {
      assert.equal(expiredGrade.status, 400);
    }

    // [P0 #7.1] PYTHON_CODING authoritative grading runs in isolated VM with timeout
    const pySession = store.createSession(
      {
        userId: 'u_student_demo',
        subjectId: 'cs10',
        durationMinutes: 15,
        questionCount: 1,
      },
      [
        {
          id: 'py_sec_1',
          subjectId: 'cs10',
          chapterNumber: 1,
          topicName: 'Python VM Sandbox',
          questionType: 'PYTHON_CODING',
          difficultyTier: 1,
          isParameterized: false,
          contentTemplate: 'Viết hàm double_n(n)',
          functionName: 'double_n',
          testCases: [{ id: 't1', description: '5 -> 10', input: '5', expectedOutput: '10' }],
          estimatedSeconds: 30,
          explanationText: '',
        } as Question,
      ]
    );
    const qInstId = pySession.questions[0].instanceId;
    const escapeAttempt = store.gradeSessionAuthoritatively({
      sessionId: pySession.sessionId,
      answers: {
        [qInstId]: 'def double_n(n):\n    return ().__class__',
      },
    });
    assert.equal(escapeAttempt.success, true);
    if (escapeAttempt.success) {
      assert.equal(escapeAttempt.data.attempt.scoreScale10, 0);
    }
  });

  it('resolves teacher examCode & inviteCode, rejects unpublished exams, prevents leakage, and records submission', async () => {
    const classId = `cls_code_test_${Date.now()}`;
    const publishedAsgId = `asg_pub_${Date.now()}`;
    const draftAsgId = `asg_draft_${Date.now()}`;

    const syncRes = await api('/api/db/classrooms/sync', {
      method: 'POST',
      token: teacherToken,
      body: {
        classroom: {
          id: classId,
          inviteCode: 'TEST-10A9',
          grade: 10,
          className: '10A9 · Phòng Thi Thử Nghiệm',
          schoolName: 'FPT School',
          academicYear: '2026 - 2027',
          textbookSet: 'KNTT',
          primarySubjectId: 'math10',
          teacherId: 'u_teacher_demo',
          teacherFullName: 'Thầy Hùng (Demo)',
          teacherEmail: 'thayhung@thpt-fpt.edu.vn',
          announcementBanner: '',
          autoApproveJoinRequests: true,
          pendingJoinStudentIds: [],
          students: [],
          assignments: [
            {
              id: publishedAsgId,
              classroomId: classId,
              title: 'Kiểm tra Hàm số Bậc hai (Mã GV)',
              description: '',
              subjectId: 'math10',
              chapterNumber: 1,
              deliveryMode: 'ISOMORPHIC_AUTO_EXAM',
              durationMinutes: 30,
              dueDate: '2026-12-31',
              allowLateSubmission: true,
              strictAntiCheat: true,
              allowFormulaSheet: true,
              matrixConfig: {
                tier1Percent: 30,
                tier2Percent: 30,
                tier3Percent: 25,
                tier4Percent: 15,
              },
              questionIds: [SEED_QUESTIONS[0].id],
              attachments: [],
              rubricCriteria: [],
              submissions: [],
              isPublished: true,
              createdAt: '2026-11-29 10:00 UTC',
            },
            {
              id: draftAsgId,
              classroomId: classId,
              examCode: 'KT-CLOSE',
              title: 'Đề nháp chưa mở',
              description: '',
              subjectId: 'math10',
              chapterNumber: 1,
              deliveryMode: 'ISOMORPHIC_AUTO_EXAM',
              durationMinutes: 15,
              dueDate: '2026-12-31',
              allowLateSubmission: false,
              strictAntiCheat: true,
              allowFormulaSheet: false,
              matrixConfig: {
                tier1Percent: 30,
                tier2Percent: 30,
                tier3Percent: 25,
                tier4Percent: 15,
              },
              questionIds: [SEED_QUESTIONS[0].id],
              attachments: [],
              rubricCriteria: [],
              submissions: [],
              isPublished: false,
              createdAt: '2026-11-29 10:00 UTC',
            },
          ],
          learningMaterials: [],
          liveSession: {
            isActive: false,
            mode: 'CLASSIC',
            sessionCode: '',
            currentQuestionIndex: 0,
            participantCount: 0,
            startedAt: '',
          },
          createdAt: '2026-11-29',
        },
      },
    });
    assert.equal(syncRes.status, 200);
    const createdCls = (syncRes.data.classrooms as any[]).find((c) => c.id === classId);
    assert.ok(createdCls);
    const publishedAsg = createdCls.assignments.find((a: any) => a.id === publishedAsgId);
    assert.ok(publishedAsg?.examCode && String(publishedAsg.examCode).startsWith('KT-'));

    // Unpublished examCode rejected with 403 for student
    const closedRes = await api('/api/exam/enter-by-code', {
      method: 'POST',
      token: studentToken,
      body: { code: 'KT-CLOSE' },
    });
    assert.equal(closedRes.status, 403);

    // Invalid exam code returns 404
    const badRes = await api('/api/exam/resolve-code', {
      method: 'POST',
      token: studentToken,
      body: { code: 'KT-NOTFOUND' },
    });
    assert.equal(badRes.status, 404);

    // Knowing a published code never grants class membership.
    assert.equal((await api('/api/exam/resolve-code', {
      method: 'POST', token: studentToken, body: { code: publishedAsg.examCode },
    })).status, 403);
    assert.equal((await api('/api/classes/' + classId + '/requests', {
      method: 'POST', token: studentToken,
    })).status, 200);
    assert.equal((await api('/api/classes/' + classId + '/requests/u_student_demo/approve', {
      method: 'POST', token: teacherToken,
    })).status, 200);
    // Valid examCode resolves metadata after explicit approval.
    const resolveRes = await api('/api/exam/resolve-code', {
      method: 'POST',
      token: studentToken,
      body: { code: String(publishedAsg.examCode).toLowerCase() },
    });
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.data.kind, 'assignment');
    assert.equal(resolveRes.data.selectedAssignment?.assignmentId, publishedAsgId);

    // Entering exam by code returns stripped questions (zero answer leakage)
    const enterRes = await api('/api/exam/enter-by-code', {
      method: 'POST',
      token: studentToken,
      body: { code: publishedAsg.examCode },
    });
    assert.equal(enterRes.status, 200);
    assert.ok(enterRes.data.sessionId);
    assert.equal(enterRes.data.examMeta?.assignmentId, publishedAsgId);
    const firstQ = enterRes.data.questions?.[0];
    assert.ok(firstQ);
    assert.equal(firstQ.correctOptionLabel, undefined);
    assert.equal(firstQ.expectedNumericAnswer, undefined);
    assert.equal(firstQ.__sealedPayload, undefined);

    // Submitting answers grades authoritatively and persists submission to classroom assignment
    const gradeRes = await api('/api/exam/grade-authoritative', {
      method: 'POST',
      token: studentToken,
      body: {
        sessionId: enterRes.data.sessionId,
        answers: {},
      },
    });
    assert.equal(gradeRes.status, 200);

    const teacherAfter = await api('/api/db/bootstrap', { token: teacherToken });
    const clsAfter = (teacherAfter.data.classrooms as any[]).find((c) => c.id === classId);
    const asgAfter = clsAfter?.assignments.find((a: any) => a.id === publishedAsgId);
    assert.ok(
      (asgAfter?.submissions || []).some((s: any) => s.studentUserId === 'u_student_demo')
    );
  });
});
