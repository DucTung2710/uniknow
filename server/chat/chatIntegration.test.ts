import { readSessionResponse } from '../test/sessionFixture';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { WebSocket } from 'ws';
import { createServerInstance } from '../../server';
import {
  assertCanManageClassRoom,
  isWithinQuietHours,
  mapUserToChatUser,
  TEACHER_REMOVED_TEXT,
} from './rbac';

function hhmmOffset(offsetMinutes: number): string {
  const d = new Date(Date.now() + offsetMinutes * 60_000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function waitForWsOpen(ws: WebSocket): Promise<void> {
  if (ws.readyState === WebSocket.OPEN) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WS open timeout')), 4000);
    ws.once('open', () => {
      clearTimeout(timer);
      resolve();
    });
    ws.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitForWsMessage(
  ws: WebSocket,
  predicate: (msg: Record<string, any>) => boolean
): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMsg);
      reject(new Error('WS message timeout'));
    }, 4000);
    const onMsg = (raw: WebSocket.RawData) => {
      try {
        const parsed = JSON.parse(String(raw)) as Record<string, any>;
        if (predicate(parsed)) {
          clearTimeout(timer);
          ws.off('message', onMsg);
          resolve(parsed);
        }
      } catch {
        // ignore non-JSON
      }
    };
    ws.on('message', onMsg);
  });
}

describe('Uniknow Internal Chat — RBAC, Uploads, Audit/Reports & Dual WebSockets', () => {
  let tmpDir: string;
  let chatDir: string;
  let baseUrl: string;
  let wsBaseUrl: string;
  let cleanupServer: (() => Promise<void>) | null = null;

  let adminToken = '';
  let teacherToken = '';
  let studentToken = '';
  let student2Token = '';

  let teacherId = '';
  let studentId = '';
  let student2Id = '';
  let adminId = '';

  async function api(
    endpoint: string,
    options: { method?: string; token?: string; body?: unknown; formData?: FormData } = {}
  ) {
    const headers: Record<string, string> = {};
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body: options.formData
        ? options.formData
        : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
    });
    const data = (await readSessionResponse(res).catch(() => ({}))) as Record<string, any>;
    return { status: res.status, ok: res.ok, data, headers: res.headers };
  }

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniknow-chat-test-'));
    const vaultPath = path.join(tmpDir, 'server-vault.json');
    chatDir = path.join(tmpDir, 'chat');

    const instance = await createServerInstance({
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
    wsBaseUrl = `ws://127.0.0.1:${addr.port}`;

    cleanupServer = async () => {
      await new Promise<void>((resolve) => instance.wss.close(() => resolve()));
      await new Promise<void>((resolve) => instance.httpServer.close(() => resolve()));
    };

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'fpt_admin', password: 'fptttttttttt1' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;
    adminId = adminLogin.data.user.id;

    const teacherLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'thayhung_fpt', password: 'Giaovien123!' },
    });
    assert.equal(teacherLogin.status, 200);
    teacherToken = teacherLogin.data.token;
    teacherId = teacherLogin.data.user.id;

    const stuLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'hocsinh_thpt', password: 'Hocsinh123!' },
    });
    assert.equal(stuLogin.status, 200);
    studentToken = stuLogin.data.token;
    studentId = stuLogin.data.user.id;

    // Create a second student via Admin API to test cross-student DM & study group non-owner 403
    const createStu2 = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Trần Bảo Ngọc',
        username: 'baongoc_10a2',
        email: 'baongoc@thpt-fpt.edu.vn',
        password: 'Student2Pass!1',
        role: 'STUDENT',
        className: '10A2',
      },
    });
    assert.equal(createStu2.status, 201);
    student2Id = createStu2.data.item.id;

    const stu2Login = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'baongoc_10a2', password: 'Student2Pass!1' },
    });
    assert.equal(stu2Login.status, 200);
    student2Token = stu2Login.data.token;
    // Academic actions now require explicit teacher approval, even for open classes.
    const admissionClass = await api('/api/admin/classrooms', {
      method:'POST', token:adminToken, body:{className:'10A1 Admission Fixture',teacherId},
    });
    assert.equal(admissionClass.status,201);
    for (const token of [studentToken,student2Token]) {
      const requested = await api('/api/classes/'+admissionClass.data.item.id+'/requests',{method:'POST',token});
      assert.equal(requested.status,200);
    }
    assert.equal((await api('/api/classes/'+admissionClass.data.item.id+'/requests/approve-all',{method:'POST',token:teacherToken})).status,200);
  });

  after(async () => {
    if (cleanupServer) await cleanupServer();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('1. Requires auth and initializes data/chat/ persistence files', async () => {
    const unauth = await api('/api/chat/bootstrap');
    assert.equal(unauth.status, 401);

    assert.ok(fs.existsSync(path.join(chatDir, 'rooms.json')));
    assert.ok(fs.existsSync(path.join(chatDir, 'messages.json')));
    assert.ok(fs.existsSync(path.join(chatDir, 'audit.log.json')));
    assert.ok(fs.existsSync(path.join(chatDir, 'reports.json')));
    assert.ok(fs.existsSync(path.join(chatDir, 'uploads')));
  });

  it('2. Supports 1-1 direct messages freely across all roles and isolates non-participants', async () => {
    const dm1 = await api('/api/chat/rooms/direct', {
      method: 'POST',
      token: studentToken,
      body: { targetUserId: teacherId },
    });
    assert.equal(dm1.status, 201);

    const dm2 = await api('/api/chat/rooms/direct', {
      method: 'POST',
      token: studentToken,
      body: { targetUserId: student2Id },
    });
    assert.equal(dm2.status, 201);

    const dm3 = await api('/api/chat/rooms/direct', {
      method: 'POST',
      token: adminToken,
      body: { targetUserId: studentId },
    });
    assert.equal(dm3.status, 201);

    // Send & read in student <-> teacher DM
    const msg = await api(`/api/chat/rooms/${dm1.data.room.id}/messages`, {
      method: 'POST',
      token: studentToken,
      body: { text: 'Thầy ơi giải giúp em bài tích phân này ạ!' },
    });
    assert.equal(msg.status, 201);

    // Student2 cannot access student1 <-> teacher DM -> 403
    const outsiderRead = await api(`/api/chat/rooms/${dm1.data.room.id}/messages`, {
      token: student2Token,
    });
    assert.equal(outsiderRead.status, 403);
  });

  it('3. Enforces Class group RBAC (403 for student mutations, announcementMode, quietHours, moderation audit)', async () => {
    // Student cannot create class group -> 403
    const stuCreateClass = await api('/api/chat/rooms', {
      method: 'POST',
      token: studentToken,
      body: { kind: 'group', groupType: 'class', name: 'Lớp Fake' },
    });
    assert.equal(stuCreateClass.status, 403);

    // Teacher creates class group -> 201
    const teacherCreateClass = await api('/api/chat/rooms', {
      method: 'POST',
      token: teacherToken,
      body: {
        kind: 'group',
        groupType: 'class',
        name: 'Lớp 12A1 Chuyên Toán',
        memberIds: [studentId],
      },
    });
    assert.equal(teacherCreateClass.status, 201);
    const classId = teacherCreateClass.data.room.id;

    // Student sends a message before locks
    const stuMsgRes = await api(`/api/chat/rooms/${classId}/messages`, {
      method: 'POST',
      token: studentToken,
      body: { text: 'Em chào thầy ạ <script>alert(1)</script>' },
    });
    assert.equal(stuMsgRes.status, 201);
    const stuMsgId = stuMsgRes.data.message.id;

    // Student cannot rename, add member, pin, toggle announcementMode, or toggle quietHours -> all 403
    assert.equal(
      (await api(`/api/chat/rooms/${classId}`, {
        method: 'PATCH',
        token: studentToken,
        body: { name: 'Đổi tên trái phép' },
      })).status,
      403
    );
    assert.equal(
      (await api(`/api/chat/rooms/${classId}/members`, {
        method: 'POST',
        token: studentToken,
        body: { userIds: [student2Id] },
      })).status,
      403
    );
    assert.equal(
      (await api(`/api/chat/rooms/${classId}/pin`, {
        method: 'POST',
        token: studentToken,
        body: { messageId: stuMsgId },
      })).status,
      403
    );
    assert.equal(
      (await api(`/api/chat/rooms/${classId}`, {
        method: 'PATCH',
        token: studentToken,
        body: { announcementMode: true },
      })).status,
      403
    );
    assert.equal(
      (await api(`/api/chat/rooms/${classId}`, {
        method: 'PATCH',
        token: studentToken,
        body: { quietHours: { enabled: true, start: '22:00', end: '06:00' } },
      })).status,
      403
    );

    // Teacher enables announcementMode -> student blocked with 403, teacher can still post
    const enableAnn = await api(`/api/chat/rooms/${classId}`, {
      method: 'PATCH',
      token: teacherToken,
      body: { announcementMode: true },
    });
    assert.equal(enableAnn.status, 200);
    assert.equal(enableAnn.data.room.announcementOnly, true);

    const blockedByAnn = await api(`/api/chat/rooms/${classId}/messages`, {
      method: 'POST',
      token: studentToken,
      body: { text: 'Tin nhắn lúc đang khóa' },
    });
    assert.equal(blockedByAnn.status, 403);

    const teacherAnnPost = await api(`/api/chat/rooms/${classId}/messages`, {
      method: 'POST',
      token: teacherToken,
      body: { text: 'Thông báo lịch kiểm tra 15 phút.' },
    });
    assert.equal(teacherAnnPost.status, 201);

    // Disable announcementMode, enable quietHours covering current minute -> student blocked with 403
    const quietStart = hhmmOffset(-5);
    const quietEnd = hhmmOffset(15);
    const enableQuiet = await api(`/api/chat/rooms/${classId}`, {
      method: 'PATCH',
      token: teacherToken,
      body: {
        announcementMode: false,
        quietHours: { enabled: true, start: quietStart, end: quietEnd },
      },
    });
    assert.equal(enableQuiet.status, 200);

    const blockedByQuiet = await api(`/api/chat/rooms/${classId}/messages`, {
      method: 'POST',
      token: studentToken,
      body: { text: 'Nhắn trong giờ giới nghiêm' },
    });
    assert.equal(blockedByQuiet.status, 403);

    // Verify overnight quietHours pure helper
    assert.equal(
      isWithinQuietHours({ enabled: true, start: '22:00', end: '06:00' }, new Date(2026, 0, 1, 23, 30)),
      true
    );
    assert.equal(
      isWithinQuietHours({ enabled: true, start: '22:00', end: '06:00' }, new Date(2026, 0, 1, 14, 0)),
      false
    );

    // Teacher removes student's message -> replaced with TEACHER_REMOVED_TEXT and logged in audit.log.json
    const modDel = await api(`/api/chat/rooms/${classId}/messages/${stuMsgId}`, {
      method: 'DELETE',
      token: teacherToken,
    });
    assert.equal(modDel.status, 200);
    assert.equal(modDel.data.message.text, TEACHER_REMOVED_TEXT);
    assert.ok(modDel.data.message.removedAt);

    const auditDisk = JSON.parse(fs.readFileSync(path.join(chatDir, 'audit.log.json'), 'utf-8'));
    assert.ok(
      auditDisk.some(
        (entry: any) => entry.targetMessageId === stuMsgId && entry.actorId === teacherId
      )
    );

    // Student cannot read audit logs -> 403
    assert.equal((await api('/api/chat/audit', { token: studentToken })).status, 403);
    assert.equal((await api('/api/chat/audit', { token: teacherToken })).status, 200);
  });

  it('4. Supports Study groups for all roles (owner manages, invites teacher, non-owner gets 403)', async () => {
    const createStudy = await api('/api/chat/rooms', {
      method: 'POST',
      token: studentToken,
      body: {
        kind: 'group',
        groupType: 'study',
        name: 'Nhóm Ôn Hóa 10',
        memberIds: [student2Id],
      },
    });
    assert.equal(createStudy.status, 201);
    const studyId = createStudy.data.room.id;

    // Owner invites teacher to ask question -> 200
    const inviteTeacher = await api(`/api/chat/rooms/${studyId}/members`, {
      method: 'POST',
      token: studentToken,
      body: { userIds: [teacherId] },
    });
    assert.equal(inviteTeacher.status, 200);
    assert.ok(inviteTeacher.data.room.memberIds.includes(teacherId));

    // Non-owner student2 cannot add/remove members or pin -> 403
    assert.equal(
      (await api(`/api/chat/rooms/${studyId}/members`, {
        method: 'POST',
        token: student2Token,
        body: { userIds: [adminId] },
      })).status,
      403
    );

    const msg = await api(`/api/chat/rooms/${studyId}/messages`, {
      method: 'POST',
      token: teacherToken,
      body: { text: 'Thầy hướng dẫn bài cân bằng phản ứng nhé.' },
    });
    assert.equal(msg.status, 201);

    assert.equal(
      (await api(`/api/chat/rooms/${studyId}/pin`, {
        method: 'POST',
        token: student2Token,
        body: { messageId: msg.data.message.id },
      })).status,
      403
    );

    // Owner pins teacher's answer -> 200
    assert.equal(
      (await api(`/api/chat/rooms/${studyId}/pin`, {
        method: 'POST',
        token: studentToken,
        body: { messageId: msg.data.message.id },
      })).status,
      200
    );
  });

  it('5. Enforces 10MB upload whitelist, blocks executables, and saves reports to reports.json', async () => {
    const study = await api('/api/chat/rooms', {
      method: 'POST',
      token: studentToken,
      body: { kind: 'group', groupType: 'study', name: 'Nhóm Tài Liệu' },
    });
    const roomId = study.data.room.id;

    // Blocked executable (.exe with MZ header)
    const exeForm = new FormData();
    exeForm.append(
      'file',
      new Blob([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], { type: 'application/octet-stream' }),
      'malware.exe'
    );
    const exeRes = await api(`/api/chat/rooms/${roomId}/uploads`, {
      method: 'POST',
      token: studentToken,
      formData: exeForm,
    });
    assert.equal(exeRes.status, 400);

    // Blocked SVG/HTML XSS vector
    const svgForm = new FormData();
    svgForm.append(
      'file',
      new Blob(['<svg onload="alert(1)"></svg>'], { type: 'image/svg+xml' }),
      'xss.svg'
    );
    const svgRes = await api(`/api/chat/rooms/${roomId}/uploads`, {
      method: 'POST',
      token: studentToken,
      formData: svgForm,
    });
    assert.equal(svgRes.status, 400);

    // Allowed PNG upload
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const pngForm = new FormData();
    pngForm.append('file', new Blob([pngBytes], { type: 'image/png' }), 'diagram.png');
    const pngRes = await api(`/api/chat/rooms/${roomId}/uploads`, {
      method: 'POST',
      token: studentToken,
      formData: pngForm,
    });
    assert.equal(pngRes.status, 201);
    const attUrl = pngRes.data.attachment.url;

    // Non-member cannot download private attachment -> 403
    const outsiderDownload = await api(attUrl, { token: student2Token });
    assert.equal(outsiderDownload.status, 403);

    const assetAuthUrl = '/api/internal/authorize-asset?kind=chat-upload&path=' + encodeURIComponent('/chat-uploads/' + pngRes.data.attachment.storedFilename);
    assert.equal((await api(assetAuthUrl, { token: student2Token })).status, 403);
    assert.equal((await api(assetAuthUrl, { token: studentToken })).status, 204);

    // Member can download
    const memberDownload = await fetch(`${baseUrl}${attUrl}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(memberDownload.status, 200);
    assert.equal(memberDownload.headers.get('x-content-type-options'), 'nosniff');

    // Report message
    const sent = await api(`/api/chat/rooms/${roomId}/messages`, {
      method: 'POST',
      token: studentToken,
      body: { text: 'Tin nhắn cần kiểm tra', attachmentId: pngRes.data.attachment.id },
    });
    assert.equal(sent.status, 201);

    const repRes = await api(
      `/api/chat/rooms/${roomId}/messages/${sent.data.message.id}/report`,
      {
        method: 'POST',
        token: studentToken,
        body: { reason: 'Nội dung spam không liên quan bài học' },
      }
    );
    assert.equal(repRes.status, 201);

    const reportsDisk = JSON.parse(fs.readFileSync(path.join(chatDir, 'reports.json'), 'utf-8'));
    assert.ok(reportsDisk.some((r: any) => r.messageId === sent.data.message.id));

    // Duplicate report by same user -> 409
    const dupRepRes = await api(
      `/api/chat/rooms/${roomId}/messages/${sent.data.message.id}/report`,
      {
        method: 'POST',
        token: studentToken,
        body: { reason: 'Báo cáo trùng lặp lần 2' },
      }
    );
    assert.equal(dupRepRes.status, 409);

    // Self-delete message -> attachment download blocked (404)
    const delMsgRes = await api(`/api/chat/rooms/${roomId}/messages/${sent.data.message.id}`, {
      method: 'DELETE',
      token: studentToken,
    });
    assert.equal(delMsgRes.status, 200);

    const selfDeletedDownload = await api(attUrl, { token: studentToken });
    assert.equal(selfDeletedDownload.status, 404);

    // Teacher moderator_remove in class room -> attachment download blocked (404) & reporting removed message blocked (400)
    const modClassRes = await api('/api/chat/rooms', {
      method: 'POST',
      token: teacherToken,
      body: {
        kind: 'group',
        groupType: 'class',
        name: 'Lớp Kiểm Thử Tệp Đính Kèm',
        memberIds: [studentId],
      },
    });
    assert.equal(modClassRes.status, 201);
    const modClassId = modClassRes.data.room.id;

    const classPngForm = new FormData();
    classPngForm.append('file', new Blob([pngBytes], { type: 'image/png' }), 'class_note.png');
    const classPngRes = await api(`/api/chat/rooms/${modClassId}/uploads`, {
      method: 'POST',
      token: studentToken,
      formData: classPngForm,
    });
    assert.equal(classPngRes.status, 201);
    const classAttUrl = classPngRes.data.attachment.url;

    const classSent = await api(`/api/chat/rooms/${modClassId}/messages`, {
      method: 'POST',
      token: studentToken,
      body: { text: 'Ảnh trong lớp học', attachmentId: classPngRes.data.attachment.id },
    });
    assert.equal(classSent.status, 201);

    const modRemoveRes = await api(
      `/api/chat/rooms/${modClassId}/messages/${classSent.data.message.id}`,
      { method: 'DELETE', token: teacherToken }
    );
    assert.equal(modRemoveRes.status, 200);
    assert.ok(modRemoveRes.data.message.removedAt);

    const removedDownload = await api(classAttUrl, { token: studentToken });
    assert.equal(removedDownload.status, 404);

    const reportRemoved = await api(
      `/api/chat/rooms/${modClassId}/messages/${classSent.data.message.id}/report`,
      {
        method: 'POST',
        token: studentToken,
        body: { reason: 'Cố tình báo cáo tin đã gỡ' },
      }
    );
    assert.equal(reportRemoved.status, 400);
  });

  it('6. Keeps authenticated /ws/duel 1v1 WebSocket working alongside /ws/chat', async () => {
    // Unauthorized /ws/chat and /ws/duel close with 4001
    const badWs = new WebSocket(`${wsBaseUrl}/ws/chat`, { headers: { Cookie: "uniknow_session=invalid_token" } });
    const badCloseCode = await new Promise<number>((resolve) => {
      badWs.once('close', (code) => resolve(code));
    });
    assert.equal(badCloseCode, 4001);

    // Create a 1v1 duel room via REST and connect BOTH /ws/duel and /ws/chat concurrently
    const duelRoomRes = await api('/api/duel/rooms', {
      method: 'POST',
      token: studentToken,
      body: { subjectId: 'math10', hostName: 'Nguyễn Minh An' },
    });
    assert.equal(duelRoomRes.status, 200);
    const pin = duelRoomRes.data.room.pin;

    const unauthDuelWs = new WebSocket(`${wsBaseUrl}/ws/duel?pin=${pin}`);
    const unauthDuelCode = await new Promise<number>((resolve) => {
      unauthDuelWs.once('close', (code) => resolve(code));
    });
    assert.equal(unauthDuelCode, 4001);

    // Non-participant user cannot subscribe to someone else's duel room -> 4003
    const intruderDuelWs = new WebSocket(`${wsBaseUrl}/ws/duel?pin=${pin}`, { headers: { Cookie: 'uniknow_session=' + encodeURIComponent(student2Token) } });
    const intruderCode = await new Promise<number>((resolve) => {
      intruderDuelWs.once('close', (code) => resolve(code));
    });
    assert.equal(intruderCode, 4003);

    const duelWs = new WebSocket(`${wsBaseUrl}/ws/duel?pin=${pin}`, { headers: { Cookie: 'uniknow_session=' + encodeURIComponent(studentToken) } });
    const chatWsTeacher = new WebSocket(`${wsBaseUrl}/ws/chat`, { headers: { Cookie: 'uniknow_session=' + encodeURIComponent(teacherToken) } });
    const chatWsStudent = new WebSocket(`${wsBaseUrl}/ws/chat`, { headers: { Cookie: 'uniknow_session=' + encodeURIComponent(studentToken) } });

    await Promise.all([
      waitForWsOpen(duelWs),
      waitForWsOpen(chatWsTeacher),
      waitForWsOpen(chatWsStudent),
    ]);

    // Verify /ws/duel ping/pong + progress broadcast
    duelWs.send(JSON.stringify({ type: 'ping' }));
    const duelPong = await waitForWsMessage(duelWs, (m) => m.type === 'pong');
    assert.equal(duelPong.type, 'pong');

    const duelUpdatePromise = waitForWsMessage(
      duelWs,
      (m) => m.type === 'room_update' && m.room?.hostScore === 30
    );
    duelWs.send(
      JSON.stringify({ type: 'progress', pin, role: 'HOST', score: 30, questionIndex: 2, lockedRound: 1 })
    );
    const duelUpdate = await duelUpdatePromise;
    assert.equal(duelUpdate.room.hostScore, 30);

    // Verify /ws/chat receives real-time chat.changed when student sends a DM to teacher
    const dmRes = await api('/api/chat/rooms/direct', {
      method: 'POST',
      token: studentToken,
      body: { targetUserId: teacherId },
    });
    const dmId = dmRes.data.room.id;

    const teacherChangePromise = waitForWsMessage(
      chatWsTeacher,
      (m) => m.type === 'chat.changed' && m.roomId === dmId && m.reason === 'message_created'
    );
    await api(`/api/chat/rooms/${dmId}/messages`, {
      method: 'POST',
      token: studentToken,
      body: { text: 'Ping real-time WebSocket!' },
    });
    const changedEvent = await teacherChangePromise;
    assert.equal(changedEvent.message.text, 'Ping real-time WebSocket!');

    duelWs.close();
    chatWsTeacher.close();
    chatWsStudent.close();
  });

  it('7. Enforces chat RBAC (verified teacherStatus, owner-only class mgmt) and cleans up userSockets on WS re-auth', async () => {
    // Unverified/undefined teacherStatus must NOT receive canManageClasses
    const unverifiedChatTeacher = mapUserToChatUser({
      id: 't_unverified',
      email: 'unverified@fpt.edu.vn',
      username: 't_unverified',
      fullName: 'GV Chưa Xác Minh',
      password: 'x',
      role: 'TEACHER',
      grade: 10,
      schoolName: 'THPT FPT',
      className: 'GV',
      textbookSet: 'KNTT',
      selectedSubjects: ['math10'],
      eloRating: 1500,
      xpPoints: 0,
      streakDays: 0,
      trustScore: 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: false,
      isActive: true,
      isImmutableRoot: false,
      createdAt: '2026-01-01',
      subjectMastery: {},
      eloHistory: [],
    });
    assert.equal(unverifiedChatTeacher.canManageClasses, false);

    // Verified non-owner teacher listed in memberIds cannot manage another teacher's class room
    const otherVerifiedTeacher = mapUserToChatUser({
      id: 't_other',
      email: 'other@fpt.edu.vn',
      username: 't_other',
      fullName: 'GV Khác',
      password: 'x',
      role: 'TEACHER',
      teacherStatus: 'VERIFIED_EDUCATOR',
      grade: 10,
      schoolName: 'THPT FPT',
      className: 'GV',
      textbookSet: 'KNTT',
      selectedSubjects: ['math10'],
      eloRating: 1500,
      xpPoints: 0,
      streakDays: 0,
      trustScore: 100,
      calibrationMatchesPlayed: 0,
      isRankedEligible: false,
      isActive: true,
      isImmutableRoot: false,
      createdAt: '2026-01-01',
      subjectMastery: {},
      eloHistory: [],
    });
    assert.equal(otherVerifiedTeacher.canManageClasses, true);
    assert.throws(
      () =>
        assertCanManageClassRoom(otherVerifiedTeacher, {
          id: 'cls_room_1',
          kind: 'group',
          groupType: 'class',
          name: 'Lớp 10A1',
          ownerId: 't_owner',
          memberIds: ['t_owner', 't_other'],
          announcementOnly: false,
          announcementMode: false,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        }),
      /quản lý lớp học/
    );

    // WS re-authentication removes previous user's socket from userSockets
    const ws = new WebSocket(`${wsBaseUrl}/ws/chat`, { headers: { Cookie: 'uniknow_session=' + encodeURIComponent(studentToken) } });
    const firstConnected = await waitForWsMessage(ws, (m) => m.type === 'connected');
    assert.equal(firstConnected.userId, studentId);

    const reauthPromise = waitForWsMessage(
      ws,
      (m) => m.type === 'connected' && m.userId === student2Id
    );
    ws.send(JSON.stringify({ type: 'auth', token: student2Token }));
    const reauthed = await reauthPromise;
    assert.equal(reauthed.userId, student2Id);
    assert.equal(reauthed.onlineUserIds.includes(studentId), false);

    ws.close();
  });

  it('8. Supports Friend Requests (send, RBAC, accept, unfriend) in Tin nhắn', async () => {
    const sendRes = await api('/api/chat/friends/request', {
      method: 'POST',
      token: studentToken,
      body: { targetUserId: student2Id },
    });
    assert.equal(sendRes.status, 201);
    const reqId = sendRes.data.request.id;
    assert.ok(reqId);

    // Non-recipient (student or teacher) cannot accept another user's incoming friend request -> 403
    const forbidAccept = await api(`/api/chat/friends/requests/${reqId}/respond`, {
      method: 'POST',
      token: teacherToken,
      body: { action: 'accept' },
    });
    assert.equal(forbidAccept.status, 403);

    // Recipient accepts friend request -> 200 and both see each other in friends
    const acceptRes = await api(`/api/chat/friends/requests/${reqId}/respond`, {
      method: 'POST',
      token: student2Token,
      body: { action: 'accept' },
    });
    assert.equal(acceptRes.status, 200);

    const s1Friends = await api('/api/chat/friends', { token: studentToken });
    const s2Friends = await api('/api/chat/friends', { token: student2Token });
    assert.ok(s1Friends.data.friends.includes(student2Id));
    assert.ok(s2Friends.data.friends.includes(studentId));

    // Unfriend removes mutual edge
    const unfriendRes = await api(`/api/chat/friends/${student2Id}`, {
      method: 'DELETE',
      token: studentToken,
    });
    assert.equal(unfriendRes.status, 200);
    const afterUnfriend = await api('/api/chat/friends', { token: studentToken });
    assert.equal(afterUnfriend.data.friends.includes(student2Id), false);
  });

  it('9. Exposes Google OAuth config and provisions/authenticates verified Google accounts', async () => {
    const cfgRes = await api('/api/auth/google/config');
    assert.equal(cfgRes.status, 200);
    assert.equal(typeof cfgRes.data.configured, 'boolean');

    const { ServerVault } = await import('../../src/server/serverVault');
    const googleVault = new ServerVault({
      filePath: path.join(tmpDir, 'google-vault.json'),
    });

    const firstLogin = googleVault.authenticateOrRegisterGoogleUser({
      sub: 'gg_sub_123',
      email: 'google.student@gmail.com',
      fullName: 'Google Student',
      emailVerified: true,
    });
    assert.equal(firstLogin.ok, true);
    if (firstLogin.ok) {
      assert.equal(firstLogin.isNewUser, true);
      assert.equal(firstLogin.user.role, 'STUDENT');
      assert.ok(firstLogin.token);
    }

    const secondLogin = googleVault.authenticateOrRegisterGoogleUser({
      sub: 'gg_sub_123',
      email: 'google.student@gmail.com',
      fullName: 'Google Student',
      emailVerified: true,
    });
    assert.equal(secondLogin.ok, true);
    if (secondLogin.ok) {
      assert.equal(secondLogin.isNewUser, false);
    }

    const adminLogin = googleVault.authenticateOrRegisterGoogleUser({
      email: 'AnhDZ8741@gmail.com',
      emailVerified: true,
    });
    assert.equal(adminLogin.ok && adminLogin.user.role, 'SUPER_ADMIN');
    const squatted = googleVault.registerStudentAccount({
      fullName: 'Squatter',
      username: 'squatter',
      email: 'anhdz8741@gmail.com',
      password: 'password123',
    });
    assert.equal(squatted.ok, false);

    // Verify reverse-proxy HTTPS + ap.vn subdomain redirect URI & cookie session auth
    const proxiedCfg = await fetch(`${baseUrl}/api/auth/google/config`, {
      headers: {
        'x-forwarded-host': 'deeplearning.ap.vn',
        'x-forwarded-proto': 'https',
      },
    });
    const proxiedData = (await proxiedCfg.json()) as { redirectUri?: string };
    assert.equal(proxiedCfg.status, 200);
    assert.equal(proxiedData.redirectUri, 'https://deeplearning.ap.vn/api/auth/google/callback');

    const meCookieRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        cookie: `uniknow_session=${encodeURIComponent(studentToken)}`,
      },
    });
    assert.equal(meCookieRes.status, 200);
    const meCookieBody = (await meCookieRes.json()) as { user?: { id?: string }; token?: string };
    assert.equal(meCookieBody.user?.id, studentId);
    assert.equal(meCookieBody.token, undefined);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'x-forwarded-host': 'deeplearning.ap.vn',
        'x-forwarded-proto': 'https',
      },
    });
    assert.equal(logoutRes.status, 200);
    const setCookieHeader = logoutRes.headers.get('set-cookie') || '';
    assert.ok(setCookieHeader.includes('uniknow_session=;'));
    assert.ok(setCookieHeader.includes('Domain=.ap.vn'), 'expire the legacy shared cookie');
    assert.ok(setCookieHeader.includes('HttpOnly'));
    assert.ok(setCookieHeader.includes('SameSite=Lax'));
  });

  it('10. Validates and persists user profile avatar updates inside Tin nhắn', async () => {
    const badRes = await api('/api/chat/profile/avatar', {
      method: 'POST',
      token: studentToken,
      body: { avatarUrl: 'javascript:alert(1)' },
    });
    assert.equal(badRes.status, 400);

    const presetRes = await api('/api/chat/profile/avatar', {
      method: 'POST',
      token: studentToken,
      body: { avatarUrl: 'preset:fox' },
    });
    assert.equal(presetRes.status, 200);
    assert.equal(presetRes.data.user.avatar, 'preset:fox');

    const boot = await api('/api/chat/bootstrap', { token: studentToken });
    assert.equal(boot.data.currentUser.avatar, 'preset:fox');

    const resetRes = await api('/api/chat/profile/avatar', {
      method: 'POST',
      token: studentToken,
      body: { avatarUrl: null },
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.user.avatar, undefined);
  });

  it('11. Allocates 1 unique friendCode per account and supports lookup + add friend by friendCode or schoolStudentCode', async () => {
    const createStudent3 = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Trần Gia Huy',
        username: 'giahuy_10a3',
        email: 'giahuy10a3@thpt-fpt.edu.vn',
        password: 'Password123!',
        role: 'STUDENT',
        grade: 10,
        className: '10A3',
        schoolStudentCode: 'HS20269999',
      },
    });
    assert.equal(createStudent3.status, 201);
    const created3 = createStudent3.data.item;
    assert.match(String(created3.friendCode), /^UK-[A-Z0-9]+$/);
    assert.equal(created3.schoolStudentCode, 'HS20269999');

    // Duplicate schoolStudentCode must be rejected -> 409
    const dupCodeRes = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Duplicate Student',
        username: 'dup_10a4',
        email: 'dup10a4@thpt-fpt.edu.vn',
        password: 'Password123!',
        role: 'STUDENT',
        grade: 10,
        className: '10A4',
        schoolStudentCode: 'HS20269999',
      },
    });
    assert.equal(dupCodeRes.status, 409);

    // Lookup by friendCode (UK-...) and by schoolStudentCode (HS20269999)
    const lookupFriendCode = await api(
      `/api/chat/friends/lookup?code=${encodeURIComponent(created3.friendCode)}`,
      { token: studentToken }
    );
    assert.equal(lookupFriendCode.status, 200);
    assert.equal(lookupFriendCode.data.user.id, created3.id);

    const lookupSchoolCode = await api('/api/chat/friends/lookup?code=hs20269999', {
      token: studentToken,
    });
    assert.equal(lookupSchoolCode.status, 200);
    assert.equal(lookupSchoolCode.data.user.id, created3.id);

    // Send friend request directly using code
    const addByCode = await api('/api/chat/friends/request', {
      method: 'POST',
      token: studentToken,
      body: { code: 'HS20269999' },
    });
    assert.equal(addByCode.status, 201);
    assert.equal(addByCode.data.request.toUserId, created3.id);
  });

  it('12. Allows verified Teacher to issue MSHS student codes in their class and blocks students (403)', async () => {
    const createClsRes = await api('/api/admin/classrooms', {
      method: 'POST',
      token: adminToken,
      body: {
        className: '10A1 Test MSHS',
        teacherId,
        autoApproveJoinRequests: true,
      },
    });
    assert.equal(createClsRes.status, 201);
    const teacherCls = createClsRes.data.item as { id: string; inviteCode: string };

    const joinRes = await api(`/api/db/classrooms/${teacherCls.id}/join`, {
      method: 'POST',
      token: studentToken,
      body: { inviteCode: teacherCls.inviteCode },
    });
    assert.equal(joinRes.status, 200);
    assert.equal((await api('/api/classes/'+teacherCls.id+'/requests/'+studentId+'/approve', {
      method:'POST', token:teacherToken,
    })).status,200);

    const forbiddenRes = await api(`/api/db/classrooms/${teacherCls.id}/students/${studentId}/student-code`, {
      method: 'POST',
      token: studentToken,
      body: { schoolStudentCode: 'HS26-HACK' },
    });
    assert.equal(forbiddenRes.status, 403);

    const assignRes = await api(`/api/db/classrooms/${teacherCls.id}/students/${studentId}/student-code`, {
      method: 'POST',
      token: teacherToken,
      body: { schoolStudentCode: 'HS26-10A1-01' },
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.schoolStudentCode, 'HS26-10A1-01');

    const lookupAssigned = await api('/api/chat/friends/lookup?code=HS26-10A1-01', {
      token: student2Token,
    });
    assert.equal(lookupAssigned.status, 200);
    assert.equal(lookupAssigned.data.user.id, studentId);
  });

  it('13. Blocking stops DMs and friend requests both ways until unblocked', async () => {
    const dm = await api('/api/chat/rooms/direct', {
      method: 'POST',
      token: student2Token,
      body: { targetUserId: studentId },
    });
    const roomId = dm.data.room.id;
    const send = (token: string) =>
      api(`/api/chat/rooms/${roomId}/messages`, { method: 'POST', token, body: { text: 'hi' } });

    const blocked = await api(`/api/chat/blocks/${student2Id}`, { method: 'POST', token: studentToken });
    assert.equal(blocked.status, 200);
    assert.deepEqual(blocked.data.blockedUserIds, [student2Id]);
    assert.equal((await send(studentToken)).status, 403);
    assert.equal((await send(student2Token)).status, 403);
    const fr = await api('/api/chat/friends/request', {
      method: 'POST',
      token: student2Token,
      body: { targetUserId: studentId },
    });
    assert.equal(fr.status, 403);
    assert.equal((await api(`/api/chat/blocks/${studentId}`, { method: 'POST', token: studentToken })).status, 400);

    const boot = await api('/api/chat/bootstrap', { token: studentToken });
    assert.deepEqual(boot.data.blockedUserIds, [student2Id]);

    assert.equal((await api(`/api/chat/blocks/${student2Id}`, { method: 'DELETE', token: studentToken })).status, 200);
    assert.equal((await send(student2Token)).status, 201);
  });
});
