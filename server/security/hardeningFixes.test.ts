import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createRuntimeCacheAndBus } from '../storage/redisRuntime';
import { ServerVault } from '../../src/server/serverVault';

test('1. Password reset revokes JWT across all replicas via shared runtimeBus', async (t) => {
  const dirA = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-replica-a-'));
  const dirB = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-replica-b-'));
  const sharedBus = createRuntimeCacheAndBus({ workerId: 'shared-test-bus' });

  const vaultA = new ServerVault({ filePath: path.join(dirA, 'vault.json') });
  const vaultB = new ServerVault({ filePath: path.join(dirB, 'vault.json') });
  await vaultA.attachExternalBackends({ runtimeBus: sharedBus });
  await vaultB.attachExternalBackends({ runtimeBus: sharedBus });

  t.after(async () => {
    await vaultA.flushPersistence();
    await vaultB.flushPersistence();
    await sharedBus.close();
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  });

  const student = vaultA.getUsers().find((u) => u.role === 'STUDENT')!;
  const oldToken = vaultA.createAuthSession(student.id);
  assert.equal((await vaultB.verifyAuthTokenAsync(oldToken)).valid, true);

  const resetRes = vaultA.resetUserPasswordByEmail(student.email, 'NewStrongPass123!');
  assert.equal(resetRes.ok, true);

  // Replica B must reject oldToken via shared runtimeBus even though its in-memory Map was never notified directly.
  const checkB = await vaultB.verifyAuthTokenAsync(oldToken);
  assert.equal(checkB.valid, false);
  assert.equal(checkB.reason, 'INVALID_SESSION');
});

test('2. Exam bank JSON/Markdown dumps are removed from public/assets/aistudio and protected behind auth API', async (t) => {
  const publicDir = path.resolve('public/assets/aistudio');
  const publicFiles = fs.readdirSync(publicDir);
  for (const name of publicFiles) {
    assert.match(name, /\.(png|svg|pdf|jpg|jpeg|webp)$/i, `Unexpected non-media file in public/assets/aistudio: ${name}`);
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-exambank-'));
  const { createServerInstance } = await import('../../server');
  const instance = await createServerInstance({
    vaultFilePath: path.join(dir, 'vault.json'),
    attachFrontend: false,
    port: 0,
  });
  await new Promise<void>((resolve) => instance.httpServer.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
    instance.httpServer.closeAllConnections();
    await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    await instance.serverVault.flushPersistence();
    await Promise.allSettled([instance.runtimeBus.close(), instance.storageAdapter.close()]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const addr = instance.httpServer.address();
  assert.ok(addr && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;

  assert.equal((await fetch(`${base}/api/exam-bank/catalog`)).status, 401);
  assert.equal((await fetch(`${base}/api/exam-bank/patterns`)).status, 401);

  const student = instance.serverVault.getUsers().find((u) => u.role === 'STUDENT')!;
  const token = instance.serverVault.createAuthSession(student.id);

  const catRes = await fetch(`${base}/api/exam-bank/catalog`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(catRes.status, 200);
  assert.match(catRes.headers.get('cache-control') || '', /no-store/);
  const catJson = (await catRes.json()) as { de: unknown[] };
  assert.equal(catJson.de.length, 1642);

  const patRes = await fetch(`${base}/api/exam-bank/patterns`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(patRes.status, 200);
  const patJson = (await patRes.json()) as { tong_so_dang_bai: number };
  assert.equal(patJson.tong_so_dang_bai, 415);
});

test('3. Chat uploads enforce per-user quota, total quota, and dedicated upload rate limit', async (t) => {
  const prevUserQuota = process.env.CHAT_UPLOAD_USER_QUOTA_BYTES;
  const prevTotalQuota = process.env.CHAT_UPLOAD_TOTAL_QUOTA_BYTES;
  const prevUploadMax = process.env.RATE_LIMIT_UPLOAD_MAX;

  process.env.CHAT_UPLOAD_USER_QUOTA_BYTES = '300';
  process.env.CHAT_UPLOAD_TOTAL_QUOTA_BYTES = '450';
  process.env.RATE_LIMIT_UPLOAD_MAX = '5';

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-chat-quota-'));
  const chatDir = path.join(dir, 'chat');
  const { createServerInstance } = await import('../../server');
  const instance = await createServerInstance({
    vaultFilePath: path.join(dir, 'vault.json'),
    chatDataDir: chatDir,
    attachFrontend: false,
    port: 0,
  });
  await new Promise<void>((resolve) => instance.httpServer.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    if (prevUserQuota === undefined) delete process.env.CHAT_UPLOAD_USER_QUOTA_BYTES;
    else process.env.CHAT_UPLOAD_USER_QUOTA_BYTES = prevUserQuota;
    if (prevTotalQuota === undefined) delete process.env.CHAT_UPLOAD_TOTAL_QUOTA_BYTES;
    else process.env.CHAT_UPLOAD_TOTAL_QUOTA_BYTES = prevTotalQuota;
    if (prevUploadMax === undefined) delete process.env.RATE_LIMIT_UPLOAD_MAX;
    else process.env.RATE_LIMIT_UPLOAD_MAX = prevUploadMax;
    await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
    instance.httpServer.closeAllConnections();
    await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    await instance.serverVault.flushPersistence();
    await Promise.allSettled([instance.runtimeBus.close(), instance.storageAdapter.close()]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const users = instance.serverVault.getUsers();
  const s1 = users.find((u) => u.role === 'STUDENT')!;
  const teacher = users.find((u) => u.role === 'TEACHER')!;
  teacher.teacherStatus = 'VERIFIED_EDUCATOR';
  const tok1 = instance.serverVault.createAuthSession(s1.id);
  const tokT = instance.serverVault.createAuthSession(teacher.id);

  const addr = instance.httpServer.address();
  assert.ok(addr && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;

  const roomRes = await fetch(`${base}/api/chat/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokT}` },
    body: JSON.stringify({ name: 'Quota Room', groupType: 'class', memberIds: [s1.id] }),
  });
  assert.equal(roomRes.status, 201);
  const roomId = ((await roomRes.json()) as { room: { id: string } }).room.id;

  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const makeForm = (size: number) => {
    const buf = Buffer.concat([pngHeader, Buffer.alloc(Math.max(0, size - pngHeader.length), 0x41)]);
    const form = new FormData();
    form.append('file', new Blob([buf], { type: 'image/png' }), 'test.png');
    return form;
  };

  // Student 1 uploads 200 bytes -> 201
  const u1 = await fetch(`${base}/api/chat/rooms/${roomId}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tok1}` },
    body: makeForm(200),
  });
  assert.equal(u1.status, 201);

  // Student 1 uploads another 200 bytes -> exceeds 300-byte user quota -> 413
  const u2 = await fetch(`${base}/api/chat/rooms/${roomId}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tok1}` },
    body: makeForm(200),
  });
  assert.equal(u2.status, 413);

  // Teacher uploads 260 bytes -> total 460 > 450 total quota -> 507
  const u3 = await fetch(`${base}/api/chat/rooms/${roomId}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokT}` },
    body: makeForm(260),
  });
  assert.equal(u3.status, 507);

  // Student 1 exceeds upload rate limit (5 per 10 min) -> 429
  for (let i = 0; i < 3; i++) {
    await fetch(`${base}/api/chat/rooms/${roomId}/uploads`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tok1}` },
      body: makeForm(10),
    });
  }
  const rateLimited = await fetch(`${base}/api/chat/rooms/${roomId}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tok1}` },
    body: makeForm(10),
  });
  assert.equal(rateLimited.status, 429);
});

test('4. Non-manager teacher member cannot read another room manager moderation logs or reports', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-chat-rbac-'));
  const chatDir = path.join(dir, 'chat');
  const { createServerInstance } = await import('../../server');
  const instance = await createServerInstance({
    vaultFilePath: path.join(dir, 'vault.json'),
    chatDataDir: chatDir,
    attachFrontend: false,
    port: 0,
  });
  await new Promise<void>((resolve) => instance.httpServer.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
    instance.httpServer.closeAllConnections();
    await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    await instance.serverVault.flushPersistence();
    await Promise.allSettled([instance.runtimeBus.close(), instance.storageAdapter.close()]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const vault = instance.serverVault as unknown as {
    data: { users: Array<Record<string, any>> };
    createAuthSession: (id: string) => string;
  };
  const ownerTeacher = vault.data.users.find((u) => u.role === 'TEACHER')!;
  ownerTeacher.teacherStatus = 'VERIFIED_EDUCATOR';
  const peerTeacher = {
    ...ownerTeacher,
    id: 't_peer_member',
    username: 'peer_teacher',
    email: 'peer@test.local',
    fullName: 'Cô Đồng Nghiệp',
  };
  vault.data.users.push(peerTeacher);
  const student = vault.data.users.find((u) => u.role === 'STUDENT')!;

  const tokOwner = vault.createAuthSession(ownerTeacher.id);
  const tokPeer = vault.createAuthSession(peerTeacher.id);
  const tokStudent = vault.createAuthSession(student.id);

  const addr = instance.httpServer.address();
  assert.ok(addr && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;

  // Owner creates class room with peerTeacher and student as regular members (not moderator).
  const roomRes = await fetch(`${base}/api/chat/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokOwner}` },
    body: JSON.stringify({ name: 'Moderation Class', groupType: 'class', memberIds: [peerTeacher.id, student.id] }),
  });
  assert.equal(roomRes.status, 201);
  const roomId = ((await roomRes.json()) as { room: { id: string } }).room.id;

  const msgRes = await fetch(`${base}/api/chat/rooms/${roomId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokStudent}` },
    body: JSON.stringify({ text: 'Tin nhắn kiểm tra báo cáo' }),
  });
  const msgId = ((await msgRes.json()) as { message: { id: string } }).message.id;

  const repRes = await fetch(`${base}/api/chat/rooms/${roomId}/messages/${msgId}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokStudent}` },
    body: JSON.stringify({ reason: 'Báo cáo thử nghiệm phân quyền' }),
  });
  assert.equal(repRes.status, 201);

  // Peer teacher (not manager/moderator) is denied on room-scoped queries and sees 0 items on global queries.
  assert.equal((await fetch(`${base}/api/chat/reports?roomId=${roomId}`, { headers: { Authorization: `Bearer ${tokPeer}` } })).status, 403);
  assert.equal((await fetch(`${base}/api/chat/audit?roomId=${roomId}`, { headers: { Authorization: `Bearer ${tokPeer}` } })).status, 403);
  const peerReports = (await (await fetch(`${base}/api/chat/reports`, { headers: { Authorization: `Bearer ${tokPeer}` } })).json()) as { items: unknown[] };
  assert.equal(peerReports.items.length, 0);

  // Owner teacher sees the report.
  const ownerReports = (await (await fetch(`${base}/api/chat/reports?roomId=${roomId}`, { headers: { Authorization: `Bearer ${tokOwner}` } })).json()) as { items: unknown[] };
  assert.equal(ownerReports.items.length, 1);
});
