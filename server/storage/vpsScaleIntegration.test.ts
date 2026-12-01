import { readSessionResponse } from '../test/sessionFixture';
import assert from 'node:assert/strict';
import {enrollFixtureStudent} from '../test/classAdmissionFixture';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { WebSocket } from 'ws';
import { createServerInstance } from '../../server';
import { createRuntimeCacheAndBus } from './redisRuntime';
import { SEED_QUESTIONS } from '../../src/data/seedData';

describe('VPS 1,500-User Scale Layer: Stateless 10h JWT, Grace Period, Drafts, Caddy Forward-Auth & Multi-Worker WS', () => {
  let tmpDir1 = '';
  let tmpDir2 = '';
  let baseUrl1 = '';
  let baseUrl2 = '';
  let wsUrl2 = '';
  let cleanupAll: (() => Promise<void>) | null = null;
  let inst1Ref: Awaited<ReturnType<typeof createServerInstance>> | null = null;

  before(async () => {
    tmpDir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-vps-w1-'));
    tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-vps-w2-'));

    // Shared in-memory Pub/Sub core simulating two Node workers connected to one Redis instance
    const bus1 = createRuntimeCacheAndBus({ workerId: 'worker_1' });
    const bus2 = createRuntimeCacheAndBus({ workerId: 'worker_2' });
    // Redis stores revocation keys centrally; mirror that shared KV behavior in this fixture.
    bus2.revokeJti = bus1.revokeJti.bind(bus1);
    bus2.isJtiRevoked = bus1.isJtiRevoked.bind(bus1);

    // Wire cross-worker bridge between bus1 and bus2 for test verification without external Redis daemon
    const origPub1 = bus1.publishEvent.bind(bus1);
    const subsOnBus2 = new Map<string, ((evt: Record<string, unknown>) => void)[]>();
    const origSub2 = bus2.subscribeEvents.bind(bus2);
    bus2.subscribeEvents = async (ch, fn) => {
      const list = subsOnBus2.get(ch) || [];
      list.push(fn);
      subsOnBus2.set(ch, list);
      return origSub2(ch, fn);
    };
    bus1.publishEvent = async (ch, evt) => {
      await origPub1(ch, evt);
      for (const fn of subsOnBus2.get(ch) || []) {
        fn(evt);
      }
    };

    const i1 = await createServerInstance({
      vaultFilePath: path.join(tmpDir1, 'vault.json'),
      attachFrontend: false,
      port: 0,
      runtimeBus: bus1,
    });
    const i2 = await createServerInstance({
      vaultFilePath: path.join(tmpDir2, 'vault.json'),
      attachFrontend: false,
      port: 0,
      runtimeBus: bus2,
    });
    inst1Ref = i1;
    enrollFixtureStudent(i1.serverVault);
    enrollFixtureStudent(i2.serverVault);

    await new Promise<void>((r) => i1.httpServer.listen(0, '127.0.0.1', () => r()));
    await new Promise<void>((r) => i2.httpServer.listen(0, '127.0.0.1', () => r()));

    const a1 = i1.httpServer.address();
    const a2 = i2.httpServer.address();
    assert.ok(a1 && typeof a1 === 'object' && a2 && typeof a2 === 'object');
    baseUrl1 = `http://127.0.0.1:${a1.port}`;
    baseUrl2 = `http://127.0.0.1:${a2.port}`;
    wsUrl2 = `ws://127.0.0.1:${a2.port}`;

    cleanupAll = async () => {
      await new Promise<void>((r) => i1.wss.close(() => r()));
      await new Promise<void>((r) => i2.wss.close(() => r()));
      await new Promise<void>((r) => i1.httpServer.close(() => r()));
      await new Promise<void>((r) => i2.httpServer.close(() => r()));
      fs.rmSync(tmpDir1, { recursive: true, force: true });
      fs.rmSync(tmpDir2, { recursive: true, force: true });
    };
  });

  after(async () => {
    if (cleanupAll) await cleanupAll();
  });

  it('issues 10h stateless JWT accepted across workers and exposes /api/system/health', async () => {
    const health = await fetch(`${baseUrl1}/api/system/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.workerId, 'worker_1');

    const loginRes = await fetch(`${baseUrl1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'hocsinh_thpt', password: 'Hocsinh123!' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = (await readSessionResponse(loginRes)) as { token: string };
    // Must be a 3-part stateless JWT, not a disk-mutating opaque token
    assert.equal(loginData.token.split('.').length, 3);

    // Worker 2 verifies the exact same stateless JWT with zero shared vault disk write!
    const meOnWorker2 = await fetch(`${baseUrl2}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(meOnWorker2.status, 200);
    const logout = await fetch(`${baseUrl1}/api/auth/logout`, { method: 'POST', headers: { Cookie: `uniknow_session=${loginData.token}`, 'X-Requested-With': 'UniKnow' } });
    assert.equal(logout.status, 200);
    const revokedOnWorker2 = await fetch(`${baseUrl2}/api/auth/me`, { headers: { Cookie: `uniknow_session=${loginData.token}` } });
    assert.equal(revokedOnWorker2.status, 401, 'logout revocation must be shared between workers');
  });

  it('saves exam drafts, accepts submissions inside +45s Wi-Fi grace period, and gates Caddy forward_auth', async () => {
    const stuLogin = await fetch(`${baseUrl1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'hocsinh_thpt', password: 'Hocsinh123!' }),
    }).then((r) => readSessionResponse(r) as Promise<{ token: string }>);

    const teacherLogin = await fetch(`${baseUrl1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'thayhung_fpt', password: 'Giaovien123!' }),
    }).then((r) => readSessionResponse(r) as Promise<{ token: string }>);

    // Caddy forward_auth blocks unauthenticated and unsubmitted student PDF requests
    const unauthPdf = await fetch(
      `${baseUrl1}/api/internal/authorize-asset?kind=answer-pdf&path=/toan-10-gki-2025-2026_e0a8b119.pdf`
    );
    assert.equal(unauthPdf.status, 401);

    const unsubmittedStuPdf = await fetch(
      `${baseUrl1}/api/internal/authorize-asset?kind=answer-pdf&path=/toan-10-gki-2025-2026_e0a8b119.pdf`,
      { headers: { Authorization: `Bearer ${stuLogin.token}` } }
    );
    assert.equal(unsubmittedStuPdf.status, 403);

    // Teacher is permitted via Caddy forward_auth (204 No Content)
    const teacherPdf = await fetch(
      `${baseUrl1}/api/internal/authorize-asset?kind=answer-pdf&path=/toan-10-gki-2025-2026_e0a8b119.pdf`,
      { headers: { Authorization: `Bearer ${teacherLogin.token}` } }
    );
    assert.equal(teacherPdf.status, 204);

    // Start exam session with PDF reference
    const startRes = await fetch(`${baseUrl1}/api/exam/start-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify({
        userId: 'u_student_demo',
        subjectId: 'math10',
        durationMinutes: 15,
        noctoriumRequest: {
          requestId: 'req_grace_test',
          title: 'Đề Kiểm Tra Ân Hạn Wi-Fi',
          gradeCode: 'K68',
          mode: 'MA_DANG_DRILL',
          durationMinutes: 15,
          part1Count: 1,
          part2Count: 1,
          part3Count: 1,
          pdfUrl: '/assets/aistudio/toan-10-gki-2025-2026_e0a8b119.pdf',
        },
      }),
    }).then((r) => r.json() as Promise<{ sessionId: string; questions: { instanceId: string }[] }>);

    const qInstId = startRes.questions[0].instanceId;

    // Auto-save draft via PATCH
    const draftRes = await fetch(`${baseUrl1}/api/exam/sessions/${startRes.sessionId}/draft`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify({ answers: { [qInstId]: 'A' } }),
    });
    assert.equal(draftRes.status, 200);

    // Simulate clock 20s PAST nominal expiresAt (within 45s Wi-Fi grace period!)
    const srvSession = inst1Ref!.examSessionStore.getSession(startRes.sessionId)!;
    srvSession.expiresAtMs = Date.now() - 20_000;

    // Submit with empty payload -> engine recovers draftAnswers AND accepts within grace period!
    const gradeRes = await fetch(`${baseUrl1}/api/exam/grade-authoritative`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify({ sessionId: startRes.sessionId, answers: {} }),
    });
    assert.equal(gradeRes.status, 200);
    const gradeData = (await gradeRes.json()) as { submittedWithinGrace?: boolean };
    assert.equal(gradeData.submittedWithinGrace, true);

    // Student can now access the answer PDF via Caddy forward_auth!
    const postSubmitPdf = await fetch(
      `${baseUrl1}/api/internal/authorize-asset?kind=answer-pdf&path=/toan-10-gki-2025-2026_e0a8b119.pdf`,
      { headers: { Authorization: `Bearer ${stuLogin.token}` } }
    );
    assert.equal(postSubmitPdf.status, 204);

    // Ensure session past hard deadline (>45s grace) is still strictly rejected with 400
    const expiredSession = inst1Ref!.examSessionStore.createSession(
      {
        userId: 'u_student_demo',
        subjectId: 'math10',
        durationMinutes: 15,
        gracePeriodSeconds: 45,
      },
      SEED_QUESTIONS
    );
    inst1Ref!.examSessionStore.getSession(expiredSession.sessionId)!.expiresAtMs =
      Date.now() - 65_000;
    const hardExpired = await fetch(`${baseUrl1}/api/exam/grade-authoritative`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify({ sessionId: expiredSession.sessionId, answers: {} }),
    });
    assert.equal(hardExpired.status, 400);
  });

  it('propagates 1v1 Duel room updates from Worker 1 to WebSocket clients on Worker 2', async () => {
    const stuLogin = await fetch(`${baseUrl1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'hocsinh_thpt', password: 'Hocsinh123!' }),
    }).then((r) => readSessionResponse(r) as Promise<{ token: string }>);

    // Host creates Duel room on Worker 1
    const createRes = await fetch(`${baseUrl1}/api/duel/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify({ subjectId: 'math10' }),
    }).then((r) => r.json() as Promise<{ room: { pin: string } }>);
    const pin = createRes.room.pin;

    // Seed initial room onto Worker 2 via bus start event, connect WS to Worker 2
    const ws = new WebSocket(`${wsUrl2}/ws/duel`, { headers: { Cookie: 'uniknow_session=' + encodeURIComponent(stuLogin.token) } });
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });

    const receivedFromWorker1 = new Promise<boolean>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WS cross-worker timeout')), 2500);
      ws.on('message', (raw) => {
        const parsed = JSON.parse(String(raw)) as {
          type?: string;
          room?: { pin?: string; score?: number; hostScore?: number };
        };
        if (parsed.type === 'room_update' && parsed.room?.pin === pin && parsed.room?.hostScore === 150) {
          clearTimeout(timer);
          resolve(true);
        }
      });
    });

    ws.send(JSON.stringify({ type: 'subscribe', pin }));
    await new Promise((r) => setTimeout(r, 50));

    // Trigger start + progress update on Worker 1 -> must arrive on Worker 2 WebSocket!
    await fetch(`${baseUrl1}/api/duel/rooms/${pin}/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuLogin.token}` },
    });

    // Trigger progress update on Worker 1 -> must arrive on Worker 2 WebSocket!
    await fetch(`${baseUrl1}/api/duel/rooms/${pin}/progress`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify({ role: 'HOST', score: 150, questionIndex: 1, lockedRound: 0 }),
    });

    const gotCrossWorkerEvent = await receivedFromWorker1;
    assert.equal(gotCrossWorkerEvent, true);
    ws.close();
  });

  it('caches student AI mistake explanations by (questionId, selectedOption) and imports users via CSV', async () => {
    const stuLogin = await fetch(`${baseUrl1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'hocsinh_thpt', password: 'Hocsinh123!' }),
    }).then((r) => readSessionResponse(r) as Promise<{ token: string }>);

    const adminLogin = await fetch(`${baseUrl1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'fpt_admin', password: 'fptttttttttt1' }),
    }).then((r) => readSessionResponse(r) as Promise<{ token: string }>);

    const payload = {
      questionId: 'pdf_math10_p1_01',
      selectedOption: 'C',
      questionContent: 'Cho hai tập hợp $A = [-2; 3]$ và $B = (1; 5]$. Tìm $A \\cap B$.',
      correctAnswer: '(1; 3]',
      staticExplanation: 'Điểm 1 không thuộc B nên phải dùng ngoặc tròn.',
    };

    const firstExplain = await fetch(`${baseUrl1}/api/gemini/explain-mistake`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify(payload),
    }).then((r) => r.json() as Promise<{ explanation: string; cached: boolean }>);
    assert.ok(firstExplain.explanation.length > 10);
    assert.equal(firstExplain.cached, false);

    // Second request for same (questionId, selectedOption) hits L1 cache immediately!
    const secondExplain = await fetch(`${baseUrl1}/api/gemini/explain-mistake`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuLogin.token}`,
      },
      body: JSON.stringify(payload),
    }).then((r) => r.json() as Promise<{ explanation: string; cached: boolean; layer?: string }>);
    assert.equal(secondExplain.cached, true);
    assert.equal(secondExplain.layer, 'redis');

    // Bulk CSV user import for Admin
    const csvText = [
      'username,email,fullName,role,grade,className,schoolName,password',
      'hs_lop12a1,hs12a1@truong.edu.vn,Lê Hoàng Nam,STUDENT,12,12A1,THPT Chuẩn Quốc Gia,Matkhau123!',
      'gv_toan11,gvtoan11@truong.edu.vn,Cô Lan Phương,TEACHER,11,GV Toán,THPT Chuẩn Quốc Gia,Giaovien123!',
    ].join('\n');

    const csvRes = await fetch(`${baseUrl1}/api/admin/users/import-csv`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminLogin.token}`,
      },
      body: JSON.stringify({ csvText }),
    }).then((r) => r.json() as Promise<{ importedCount: number; skippedCount: number }>);
    assert.equal(csvRes.importedCount, 2);

    // Imported student can immediately sign in and receive a 10h stateless JWT
    const importedLogin = await fetch(`${baseUrl1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'hs_lop12a1', password: 'Matkhau123!' }),
    });
    assert.equal(importedLogin.status, 200);
  });
});
