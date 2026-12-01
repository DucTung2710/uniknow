import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServerInstance } from '../../server';
import { enrollFixtureStudent } from '../test/classAdmissionFixture';
import { isAllowedOrigin, sanitizeUserText } from './httpSecurity';
import { clearLegacySessionStorage, getActiveSessionToken, getClientAuthHeaders } from '../../src/utils/securityCrypto';
import { secureCookie } from '../../src/server/sessionHttp';
import { renderRichLatexToHtml } from '../../src/utils/examPrintEngine';
import type { ClassroomGrade10, Question } from '../../src/types';

async function fixture(t: { after(fn: () => Promise<void>): void }) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'security-audit-'));
  const instance = await createServerInstance({ vaultFilePath: path.join(directory, 'vault.json'), attachFrontend: false, port: 0 });
  await new Promise<void>(resolve => instance.httpServer.listen(0, '127.0.0.1', resolve));
  const address = instance.httpServer.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  t.after(async () => {
    await new Promise<void>(resolve => instance.wss.close(() => resolve()));
    instance.httpServer.closeAllConnections();
    await new Promise<void>(resolve => instance.httpServer.close(() => resolve()));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const request = async (url: string, cookie = '', method = 'GET', body?: unknown, headers: Record<string, string> = {}) => {
    const response = await fetch(base + url, { method, redirect: 'manual', headers: {
      ...(cookie ? { Cookie: cookie, 'X-Requested-With': 'UniKnow' } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers,
    }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const data = await response.json().catch(() => ({}));
    return { status: response.status, data, headers: response.headers };
  };
  const login = async (identifier: string, password: string) => {
    const response = await request('/api/auth/login', '', 'POST', { identifier, password });
    assert.equal(response.status, 200);
    assert.equal(response.data.token, undefined);
    const cookie = response.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie);
    return { ...response, cookie };
  };
  const admin = await login('fpt_admin', 'fptttttttttt1');
  const teacher = await login('thayhung_fpt', 'Giaovien123!');
  const student = await login('hocsinh_thpt', 'Hocsinh123!');
  return { ...instance, base, request, login, admin, teacher, student };
}

test('cookie-only login, session hydration, CSRF and logout revocation', async t => {
  const f = await fixture(t);
  const header = f.student.headers.get('set-cookie')!;
  for (const flag of ['HttpOnly', 'SameSite=Lax', 'Path=/']) assert.ok(header.includes(flag));
  assert.equal(header.includes('Domain='), false);
  const me = await f.request('/api/auth/me', f.student.cookie);
  assert.equal(me.status, 200);
  assert.equal(me.data.token, undefined);
  assert.equal((await f.request('/api/auth/me?token=' + f.student.cookie.split('=')[1])).status, 401);
  const csrf = await fetch(f.base + '/api/auth/logout', { method: 'POST', headers: { Cookie: f.student.cookie } });
  assert.equal(csrf.status, 403);
  assert.equal((await f.request('/api/auth/logout', f.student.cookie, 'POST')).status, 200);
  assert.equal((await f.request('/api/auth/me', f.student.cookie)).status, 401);
  const previous = process.env.NODE_ENV;
  // Production refuses development fallback secrets, including in this cookie test.
  const secretKeys = ['SYSTEM_PEPPER', 'SESSION_JWT_SECRET'];
  const previousSecrets = secretKeys.map(key => process.env[key]);
  process.env.SYSTEM_PEPPER ||= 'dev-fallback-system-pepper-change-in-env';
  process.env.SESSION_JWT_SECRET ||= 'dev-fallback-session-jwt-key-change-in-env';
  process.env.NODE_ENV = 'production';
  t.after(() => secretKeys.forEach((key, i) => { if (previousSecrets[i] === undefined) delete process.env[key]; else process.env[key] = previousSecrets[i]; }));
  try { assert.ok((await f.login('hocsinh_thpt', 'Hocsinh123!')).headers.get('set-cookie')?.includes('Secure')); }
  finally { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; }
});

test('all privileged mutation families reject unauthenticated and student requests', async t => {
  const f = await fixture(t);
  const routes = [
    ['POST', '/api/db/classrooms/sync'], ['PATCH', '/api/db/classrooms/foreign'],
    ['DELETE', '/api/db/classrooms/foreign'], ['POST', '/api/db/classrooms/foreign/assignments'],
    ['PATCH', '/api/db/classrooms/foreign/assignments/a'], ['POST', '/api/db/questions/sync'],
    ['DELETE', '/api/db/questions/q'], ['PATCH', '/api/db/submissions/s/grade'],
    ['GET', '/api/teacher/join-requests'], ['GET', '/api/classes/foreign/requests'],
    ['POST', '/api/classes/foreign/requests/s/approve'], ['POST', '/api/classes/foreign/requests/s/reject'],
    ['POST', '/api/classes/foreign/requests/approve-all'], ['POST', '/api/admin/users'],
    ['PATCH', '/api/admin/settings'], ['POST', '/api/gemini/extract-questions'],
  ];
  for (const [method, url] of routes) {
    assert.equal((await f.request(url, '', method, method === 'GET' ? undefined : {})).status, 401, url);
    assert.equal((await f.request(url, f.student.cookie, method, method === 'GET' ? undefined : {})).status, 403, url);
  }
});

test('membership and ownership protect exam codes, bootstrap, sync responses and revoked sessions', async t => {
  const f = await fixture(t);
  const student = f.student.data.user;
  const teacher = f.teacher.data.user;
  enrollFixtureStudent(f.serverVault, student.id);
  const template = f.serverVault.getClassrooms().find(c => c.students.some(s => s.userId === student.id))!;
  const question = { id: 'private-question', subjectId: 'math10', chapterNumber: 1, createdByTeacherId: 'other-teacher', content: 'Confidential lesson' } as unknown as Question;
  f.serverVault.syncCustomQuestions([question]);
  const room: ClassroomGrade10 = { ...template, id: 'private-class', inviteCode: 'PRIVATE-CLASS', teacherId: 'other-teacher', students: [],
    autoApproveJoinRequests: true, announcementBanner: 'Confidential announcement', assignments: [{
      id: 'private-assignment', classroomId: 'private-class', examCode: 'KT-PRIVATE', title: 'Private exam', subjectId: 'math10',
      isPublished: true, questionIds: ['private-question'], submissions: [],
    } as unknown as ClassroomGrade10['assignments'][number]] };
  f.serverVault.upsertClassroom(room);
  for (const code of ['KT-PRIVATE', 'PRIVATE-CLASS']) {
    for (const endpoint of ['resolve-code', 'enter-by-code']) {
      assert.equal((await f.request('/api/exam/' + endpoint, f.student.cookie, 'POST', { code })).status, 403);
      assert.equal((await f.request('/api/exam/' + endpoint, f.teacher.cookie, 'POST', { code })).status, 403);
    }
  }
  assert.equal(f.serverVault.getClassrooms().find(c => c.id === room.id)!.students.length, 0);
  assert.equal((await f.request('/api/classes/' + room.id + '/requests', f.teacher.cookie)).status, 403);
  assert.equal((await f.request('/api/classes/' + room.id + '/requests/' + student.id + '/approve', f.teacher.cookie, 'POST')).status, 403);
  const snapshot = await f.request('/api/db/bootstrap', f.student.cookie);
  assert.equal(JSON.stringify(snapshot.data).includes('Confidential'), false);
  const sync = await f.request('/api/db/classrooms/sync', f.teacher.cookie, 'POST', { classroom: template });
  assert.equal(sync.status, 200);
  assert.ok(sync.data.classrooms.every((c: ClassroomGrade10) => c.teacherId === teacher.id));
  assert.equal((await f.request('/api/db/classrooms/sync', f.teacher.cookie, 'POST', { classroom: { ...template, teacherId: 'other-teacher' } })).status, 403);
  assert.equal((await f.request('/api/db/classrooms/' + template.id + '/assignments', f.teacher.cookie, 'POST', { assignment: room.assignments[0] })).status, 403);
  const session = f.examSessionStore.createSession({ userId: student.id, userRole: 'STUDENT', subjectId: 'math10', classroomId: room.id, durationMinutes: 15, questionCount: 1 }, []);
  assert.equal((await f.request('/api/exam/grade-authoritative', f.student.cookie, 'POST', { sessionId: session.sessionId, answers: {} })).status, 403);
  assert.equal((await f.request('/api/exam/sessions/' + session.sessionId + '/draft', f.student.cookie, 'PATCH', { answers: {} })).status, 403);
  assert.equal((await f.request('/api/exam/sessions/' + session.sessionId + '/answer-pdf', f.student.cookie)).status, 403);
});

test('none and pending students receive no lesson data and cannot use academic APIs', async t => {
  const f = await fixture(t);
  const user = f.student.data.user;
  const room = { id: 'pending-class', teacherId: f.teacher.data.user.id, className: 'Class', inviteCode: 'PENDING', announcementBanner: 'Private lesson', students: [], pendingJoinStudentIds: [], assignments: [], createdAt: new Date().toISOString() } as unknown as ClassroomGrade10;
  f.serverVault.upsertClassroom(room);
  for (const state of ['none', 'pending']) {
    if (state === 'pending') assert.equal((await f.request('/api/classes/pending-class/requests', f.student.cookie, 'POST')).status, 200);
    assert.equal((await f.request('/api/auth/me', f.student.cookie)).data.class_status, state);
    for (const endpoint of ['/api/exam/start-session', '/api/exam/resolve-code', '/api/exam/enter-by-code', '/api/gemini/socratic']) {
      assert.equal((await f.request(endpoint, f.student.cookie, 'POST', {})).status, 403);
    }
    const snapshot = (await f.request('/api/db/bootstrap', f.student.cookie)).data;
    for (const key of ['subjects', 'customQuestions', 'flashcards', 'examAttempts']) assert.deepEqual(snapshot[key], []);
    assert.equal(JSON.stringify(snapshot).includes('Private lesson'), false);
    assert.equal((await f.request('/api/internal/authorize-asset?kind=answer-pdf&path=/answer.pdf', f.student.cookie)).status, 403);
  }
  assert.ok(user.id);
});

test('CORS, preflight, payload validation and output encoding block hostile input', async t => {
  const f = await fixture(t);
  for (const origin of ['https://evil.example', 'https://ap.vn.evil.example', 'null']) {
    const result = await f.request('/api/auth/me', f.student.cookie, 'GET', undefined, { Origin: origin });
    assert.equal(result.status, 403);
    assert.equal(result.headers.get('access-control-allow-origin'), null);
  }
  for (const origin of ['https://ap.vn', 'https://deeplearning.ap.vn']) {
    const result = await f.request('/api/auth/login', '', 'OPTIONS', undefined, { Origin: origin });
    assert.equal(result.status, 204);
    assert.equal(result.headers.get('access-control-allow-origin'), origin);
    assert.equal(result.headers.get('access-control-allow-credentials'), 'true');
    assert.ok(result.headers.get('vary')?.includes('Origin'));
  }
  for (const input of [{ identifier: {} }, { password: {} }, { identifier: 'x'.repeat(300) }, JSON.parse('{"__proto__":{"polluted":true}}')]) {
    assert.equal((await f.request('/api/auth/login', '', 'POST', input)).status, 400);
  }
  const stored = await f.request('/api/db/feedback', f.student.cookie, 'POST', { title: '<img src=x onerror=alert(1)>Hello', content: '<script>alert(1)</script>Safe', category: 'BUG_REPORT' });
  assert.equal(stored.status, 201);
  assert.equal((await f.request('/api/db/feedback', f.student.cookie, 'POST', { title: 'Hello', content: 'Safe', category: 'OTHER' })).status, 400);
  assert.equal(JSON.stringify(stored.data).includes('<script'), false);
  assert.equal(sanitizeUserText('<a onclick=alert(1)>Name</a> x < 3'), 'Name x < 3');
  const html = renderRichLatexToHtml('<img src=x onerror=alert(1)> $\\href{javascript:alert(1)}{x}$');
  assert.equal(html.includes('<img'), false);
  assert.equal(html.includes('href="javascript:'), false);
});

test('strict rate limits share counters across join aliases and callback aliases', async t => {
  const f = await fixture(t);
  for (let i = 0; i < 10; i++) assert.notEqual((await f.request('/api/classes/join', f.student.cookie, 'POST', {})).status, 429);
  const denied = await f.request('/api/db/classrooms/missing/join/', f.student.cookie, 'POST', {});
  assert.equal(denied.status, 429);
  assert.ok(Number(denied.headers.get('retry-after')) > 0);
  for (let i = 0; i < 10; i++) assert.notEqual((await f.request('/api/auth/google/callback')).status, 429);
  assert.equal((await f.request('/auth/callback')).status, 429);
  enrollFixtureStudent(f.serverVault);
  for (let i = 0; i < 10; i++) assert.notEqual((await f.request('/api/db/submissions', f.student.cookie, 'POST', {})).status, 429);
  assert.equal((await f.request('/api/exam/grade-authoritative', f.student.cookie, 'POST', {})).status, 429);
  await f.runtimeBus.del('security:general:127.0.0.1');
  for (let i = 0; i < 180; i++) assert.equal((await f.request('/api/system/status')).status, 200);
  assert.equal((await f.request('/api/system/status')).status, 429);
});

test('OAuth state is browser bound, single use, and exchange returns no token', async t => {
  const f = await fixture(t);
  const previous = { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET };
  process.env.GOOGLE_CLIENT_ID = 'test-client';
  process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
  const originalFetch = globalThis.fetch;
  let tokenExchanges = 0;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    if (String(input) === 'https://oauth2.googleapis.com/token') { tokenExchanges++; return Response.json({ access_token: 'provider-token' }); }
    if (String(input) === 'https://openidconnect.googleapis.com/v1/userinfo') return Response.json({ sub: 'google-id', email: 'audit-google@example.test', email_verified: true, name: 'Google User' });
    return originalFetch(input, init);
  }) as typeof fetch;
  t.after(async () => { globalThis.fetch = originalFetch; for (const [key, value] of Object.entries({ GOOGLE_CLIENT_ID: previous.id, GOOGLE_CLIENT_SECRET: previous.secret })) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
  const start = await f.request('/api/auth/google/start');
  assert.equal(start.status, 302);
  const state = new URL(start.headers.get('location')!).searchParams.get('state')!;
  assert.match(state, /^[a-f0-9]{48}$/);
  const stateCookie = start.headers.get('set-cookie')!.split(';')[0];
  const callback = '/api/auth/google/callback?code=provider-code&state=' + state;
  assert.equal((await f.request(callback)).status, 400);
  assert.equal((await f.request(callback, 'uniknow_oauth_state=' + 'a'.repeat(48))).status, 400);
  assert.equal(tokenExchanges, 0);
  const result = await f.request(callback, stateCookie);
  assert.equal(result.status, 302);
  const sessionCookie = result.headers.get('set-cookie')!.match(/uniknow_session=[^;]+/)![0];
  const code = new URLSearchParams(result.headers.get('location')!.split('#')[1]).get('google_code');
  assert.ok(code);
  await f.request(callback, stateCookie);
  assert.equal(tokenExchanges, 1);
  const exchange = await f.request('/api/auth/google/exchange', sessionCookie, 'POST', { code });
  assert.equal(exchange.status, 200);
  assert.equal(exchange.data.token, undefined);
  assert.equal((await f.request('/api/auth/google/exchange', sessionCookie, 'POST', { code })).status, 400);
});

test('production rejects localhost and forces Secure cookies; browser drops legacy stored credentials', () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try { assert.equal(secureCookie(false), true); assert.equal(isAllowedOrigin('http://localhost:3000'), false); }
  finally { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; }
  const previousWindow = (globalThis as any).window;
  const items = new Map([['g10_universe_active_session', '{"token":"stolen"}'], ['dl_thpt_v2_session', '{"token":"legacy"}']]);
  (globalThis as any).window = { localStorage: { removeItem: (key: string) => items.delete(key) }, sessionStorage: { removeItem: (key: string) => items.delete(key) } };
  try { clearLegacySessionStorage(); assert.equal(items.size, 0); assert.equal(getActiveSessionToken(), null); assert.deepEqual(getClientAuthHeaders(), { 'X-Requested-With': 'UniKnow' }); }
  finally { (globalThis as any).window = previousWindow; }
});
