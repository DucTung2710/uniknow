import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  ChatError,
  type ChatAttachment,
  ChatAuditLogEntry,
  ChatFriendRequest,
  ChatMessage,
  ChatReport,
  ChatRoom,
  QuietHoursConfig,
} from './types';

interface RoomsDiskFile {
  version: 1;
  nextSequence: number;
  rooms: ChatRoom[];
  readReceipts: Record<string, Record<string, number>>;
}

interface MessagesDiskFile {
  version: 1;
  messages: ChatMessage[];
  attachments: ChatAttachment[];
}

export interface ChatStorageOptions {
  dataDir?: string;
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

const pendingAsyncWrites = new Map<string, { payload: string; running: boolean; dirty: boolean }>();

function scheduleWriteJsonAtomic(filePath: string, data: unknown): void {
  const payload = JSON.stringify(data, null, 2);
  let slot = pendingAsyncWrites.get(filePath);
  if (!slot) {
    slot = { payload, running: false, dirty: true };
    pendingAsyncWrites.set(filePath, slot);
  } else {
    slot.payload = payload;
    slot.dirty = true;
  }
  if (slot.running) return;
  slot.running = true;
  void (async () => {
    try {
      while (slot.dirty) {
        slot.dirty = false;
        const body = slot.payload;
        const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
        try {
          await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
          await fs.promises.writeFile(tmpPath, body, 'utf-8');
          await fs.promises.rename(tmpPath, filePath);
        } catch (err) {
          if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
            console.warn('[ChatStorage] Async write failed:', err instanceof Error ? err.message : String(err));
          }
        }
      }
    } finally {
      slot.running = false;
    }
  })();
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function createInitialRoomsAndMessages(): {
  roomsFile: RoomsDiskFile;
  messagesFile: MessagesDiskFile;
} {
  const nowIso = new Date().toISOString();
  const classRoom: ChatRoom = {
    id: 'room_class_10a1',
    kind: 'group',
    groupType: 'class',
    name: 'Lớp 10A1 · Toán THPT',
    description: 'Kênh trao đổi chính thức của lớp học cùng Giáo viên bộ môn',
    ownerId: 'u_teacher_demo',
    memberIds: ['u_teacher_demo', 'u_student_demo', 'u_admin_root'],
    announcementOnly: false,
    announcementMode: false,
    quietHours: { enabled: false, start: '22:00', end: '06:00' },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const studyRoom: ChatRoom = {
    id: 'room_study_thpt',
    kind: 'group',
    groupType: 'study',
    name: 'Nhóm Học tập · Luyện đề THPT',
    description: 'Nhóm học sinh tự học, chia sẻ bài giải và mời giáo viên giải đáp',
    ownerId: 'u_student_demo',
    memberIds: ['u_student_demo', 'u_teacher_demo'],
    announcementOnly: false,
    announcementMode: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const msg1: ChatMessage = {
    id: 'msg_seed_class_1',
    roomId: classRoom.id,
    senderId: 'u_teacher_demo',
    text: 'Chào mừng các em đến với kênh Lớp 10A1! Mọi thông báo bài tập và giải đáp sẽ được ghim tại đây.',
    reactions: { '👍': ['u_student_demo'] },
    createdAt: nowIso,
    sequence: 1,
  };

  const msg2: ChatMessage = {
    id: 'msg_seed_study_1',
    roomId: studyRoom.id,
    senderId: 'u_student_demo',
    text: 'Nhóm mình cùng tổng hợp đề thi thử Toán & Lý tuần này nhé! Có câu khó mình mời thầy vào giải đáp.',
    reactions: { '🔥': ['u_teacher_demo'] },
    createdAt: nowIso,
    sequence: 2,
  };

  classRoom.pinnedMessageId = msg1.id;

  return {
    roomsFile: {
      version: 1,
      nextSequence: 3,
      rooms: [classRoom, studyRoom],
      readReceipts: {
        [classRoom.id]: { u_teacher_demo: 1 },
        [studyRoom.id]: { u_student_demo: 2 },
      },
    },
    messagesFile: {
      version: 1,
      messages: [msg1, msg2],
      attachments: [],
    },
  };
}

/**
 * File-backed JSON & upload storage under data/chat/.
 */
export class ChatStorage {
  public readonly dataDir: string;
  public readonly uploadsDir: string;
  private readonly roomsPath: string;
  private readonly messagesPath: string;
  private readonly auditPath: string;
  private readonly reportsPath: string;
  private readonly friendsPath: string;
  private readonly blocksPath: string;

  private nextSequence: number;
  private rooms: ChatRoom[];
  private readReceipts: Record<string, Record<string, number>>;
  private messages: ChatMessage[];
  private attachments: ChatAttachment[];
  private auditLogs: ChatAuditLogEntry[];
  private reports: ChatReport[];
  private friendRequests: ChatFriendRequest[];
  private blocks: Array<{ blockerId: string; blockedId: string; createdAt: string }>;

  constructor(options?: ChatStorageOptions) {
    this.dataDir = options?.dataDir || path.resolve(process.cwd(), 'data', 'chat');
    this.uploadsDir = path.join(this.dataDir, 'uploads');
    this.roomsPath = path.join(this.dataDir, 'rooms.json');
    this.messagesPath = path.join(this.dataDir, 'messages.json');
    this.auditPath = path.join(this.dataDir, 'audit.log.json');
    this.reportsPath = path.join(this.dataDir, 'reports.json');
    this.friendsPath = path.join(this.dataDir, 'friends.json');
    this.blocksPath = path.join(this.dataDir, 'blocks.json');

    fs.mkdirSync(this.uploadsDir, { recursive: true });

    const seeded = createInitialRoomsAndMessages();
    const hasRooms = fs.existsSync(this.roomsPath);
    const hasMessages = fs.existsSync(this.messagesPath);

    const loadedRooms = hasRooms
      ? readJsonSafe<RoomsDiskFile>(this.roomsPath, seeded.roomsFile)
      : seeded.roomsFile;
    const loadedMessages = hasMessages
      ? readJsonSafe<MessagesDiskFile>(this.messagesPath, seeded.messagesFile)
      : seeded.messagesFile;

    this.nextSequence = Math.max(1, Number(loadedRooms.nextSequence) || 1);
    this.rooms = Array.isArray(loadedRooms.rooms) ? loadedRooms.rooms : [];
    this.readReceipts =
      loadedRooms.readReceipts && typeof loadedRooms.readReceipts === 'object'
        ? loadedRooms.readReceipts
        : {};
    this.messages = Array.isArray(loadedMessages.messages) ? loadedMessages.messages : [];
    this.attachments = Array.isArray(loadedMessages.attachments) ? loadedMessages.attachments : [];
    this.auditLogs = readJsonSafe<ChatAuditLogEntry[]>(this.auditPath, []);
    this.reports = readJsonSafe<ChatReport[]>(this.reportsPath, []);
    this.friendRequests = readJsonSafe<ChatFriendRequest[]>(this.friendsPath, []);
    this.blocks = readJsonSafe<typeof this.blocks>(this.blocksPath, []);

    if (!hasRooms) writeJsonAtomic(this.roomsPath, { version: 1, nextSequence: this.nextSequence, rooms: this.rooms, readReceipts: this.readReceipts } satisfies RoomsDiskFile);
    if (!hasMessages) writeJsonAtomic(this.messagesPath, { version: 1, messages: this.messages, attachments: this.attachments } satisfies MessagesDiskFile);
    if (!fs.existsSync(this.auditPath)) writeJsonAtomic(this.auditPath, this.auditLogs);
    if (!fs.existsSync(this.reportsPath)) writeJsonAtomic(this.reportsPath, this.reports);
    if (!fs.existsSync(this.friendsPath)) writeJsonAtomic(this.friendsPath, this.friendRequests);
  }

  private saveFriendRequests(): void {
    scheduleWriteJsonAtomic(this.friendsPath, this.friendRequests);
  }

  private saveRooms(): void {
    scheduleWriteJsonAtomic(this.roomsPath, {
      version: 1,
      nextSequence: this.nextSequence,
      rooms: this.rooms,
      readReceipts: this.readReceipts,
    } satisfies RoomsDiskFile);
  }

  private saveMessages(): void {
    scheduleWriteJsonAtomic(this.messagesPath, {
      version: 1,
      messages: this.messages,
      attachments: this.attachments,
    } satisfies MessagesDiskFile);
  }

  private saveAuditLogs(): void {
    writeJsonAtomic(this.auditPath, this.auditLogs);
  }

  private saveReports(): void {
    writeJsonAtomic(this.reportsPath, this.reports);
  }

  public listRooms(): ChatRoom[] {
    return structuredClone(this.rooms);
  }

  public transferRoomsOwner(fromUserId: string, toUserId: string): number {
    if (!fromUserId || !toUserId || fromUserId === toUserId) return 0;
    let transferred = 0;
    const nowIso = new Date().toISOString();
    for (const room of this.rooms) {
      if (room.kind === 'group' && room.groupType === 'class' && room.ownerId === fromUserId) {
        room.ownerId = toUserId;
        if (!room.memberIds.includes(toUserId)) {
          room.memberIds.push(toUserId);
        }
        room.updatedAt = nowIso;
        transferred += 1;
      }
    }
    if (transferred > 0) {
      this.saveRooms();
    }
    return transferred;
  }

  public findRoomById(roomId: string): ChatRoom | undefined {
    const found = this.rooms.find((r) => r.id === roomId);
    return found ? structuredClone(found) : undefined;
  }

  public findDirectRoom(userA: string, userB: string): ChatRoom | undefined {
    const found = this.rooms.find(
      (r) =>
        r.kind === 'direct' &&
        r.memberIds.length === 2 &&
        r.memberIds.includes(userA) &&
        r.memberIds.includes(userB)
    );
    return found ? structuredClone(found) : undefined;
  }

  public createDirectRoom(userA: string, userB: string, name: string): ChatRoom {
    const existing = this.findDirectRoom(userA, userB);
    if (existing) return existing;
    const nowIso = new Date().toISOString();
    const sorted = [userA, userB].sort();
    const room: ChatRoom = {
      id: `dm_${sorted[0]}_${sorted[1]}_${crypto.randomBytes(2).toString('hex')}`,
      kind: 'direct',
      name,
      ownerId: userA,
      memberIds: Array.from(new Set([userA, userB])),
      announcementOnly: false,
      announcementMode: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.rooms.unshift(room);
    this.saveRooms();
    return structuredClone(room);
  }

  public createGroupRoom(params: {
    groupType: 'class' | 'study';
    name: string;
    description?: string;
    ownerId: string;
    memberIds: string[];
    announcementOnly?: boolean;
    quietHours?: QuietHoursConfig;
  }): ChatRoom {
    const nowIso = new Date().toISOString();
    const uniqueMembers = Array.from(new Set([params.ownerId, ...params.memberIds]));
    const announcementOnly = params.groupType === 'class' ? Boolean(params.announcementOnly) : false;
    const room: ChatRoom = {
      id: `grp_${params.groupType}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      kind: 'group',
      groupType: params.groupType,
      name: params.name,
      description: params.description,
      ownerId: params.ownerId,
      memberIds: uniqueMembers,
      announcementOnly,
      announcementMode: announcementOnly,
      quietHours: params.groupType === 'class' ? params.quietHours : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.rooms.unshift(room);
    this.saveRooms();
    return structuredClone(room);
  }

  public updateRoom(roomId: string, updater: (room: ChatRoom) => ChatRoom): ChatRoom | undefined {
    const idx = this.rooms.findIndex((r) => r.id === roomId);
    if (idx === -1) return undefined;
    const next = updater(structuredClone(this.rooms[idx]));
    next.announcementMode = next.announcementOnly;
    next.updatedAt = new Date().toISOString();
    this.rooms[idx] = next;
    this.saveRooms();
    return structuredClone(next);
  }

  public listRoomMessages(roomId: string): ChatMessage[] {
    const attById = new Map(this.attachments.map((a) => [a.id, a]));
    return this.messages
      .filter((m) => m.roomId === roomId)
      .sort((a, b) => a.sequence - b.sequence)
      .map((m) => ({
        ...structuredClone(m),
        attachment: !m.removedAt && m.attachmentId ? structuredClone(attById.get(m.attachmentId)) : undefined,
      }));
  }

  public findMessageById(roomId: string, messageId: string): ChatMessage | undefined {
    const found = this.messages.find((m) => m.roomId === roomId && m.id === messageId);
    if (!found) return undefined;
    const att =
      !found.removedAt && found.attachmentId
        ? this.attachments.find((a) => a.id === found.attachmentId)
        : undefined;
    return {
      ...structuredClone(found),
      attachment: att ? structuredClone(att) : undefined,
    };
  }

  public getLastRoomMessage(roomId: string): ChatMessage | undefined {
    const list = this.listRoomMessages(roomId);
    return list.length > 0 ? list[list.length - 1] : undefined;
  }

  public addMessage(params: {
    roomId: string;
    senderId: string;
    text: string;
    attachmentId?: string;
    replyTo?: ChatMessage['replyTo'];
  }): ChatMessage {
    const seq = this.nextSequence++;
    const nowIso = new Date().toISOString();
    const message: ChatMessage = {
      id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      roomId: params.roomId,
      senderId: params.senderId,
      text: params.text,
      attachmentId: params.attachmentId,
      replyTo: params.replyTo,
      reactions: {},
      createdAt: nowIso,
      sequence: seq,
    };
    this.messages.push(message);
    if (!this.readReceipts[params.roomId]) {
      this.readReceipts[params.roomId] = {};
    }
    this.readReceipts[params.roomId][params.senderId] = seq;

    const roomIdx = this.rooms.findIndex((r) => r.id === params.roomId);
    if (roomIdx !== -1) {
      this.rooms[roomIdx].updatedAt = nowIso;
    }

    this.saveRooms();
    this.saveMessages();

    return this.findMessageById(params.roomId, message.id)!;
  }

  public updateMessage(
    roomId: string,
    messageId: string,
    updater: (msg: ChatMessage) => ChatMessage
  ): ChatMessage | undefined {
    const idx = this.messages.findIndex((m) => m.roomId === roomId && m.id === messageId);
    if (idx === -1) return undefined;
    const next = updater(structuredClone(this.messages[idx]));
    this.messages[idx] = next;
    this.saveMessages();
    return this.findMessageById(roomId, messageId);
  }

  public markAttachmentRemoved(attachmentId: string): void {
    const att = this.attachments.find((a) => a.id === attachmentId);
    if (!att || att.removedAt) return;
    att.removedAt = new Date().toISOString();
    this.saveMessages();
  }

  public deleteMessageHard(roomId: string, messageId: string): boolean {
    const idx = this.messages.findIndex((m) => m.roomId === roomId && m.id === messageId);
    if (idx === -1) return false;
    const [removed] = this.messages.splice(idx, 1);
    if (removed?.attachmentId) {
      const att = this.attachments.find((a) => a.id === removed.attachmentId);
      if (att) {
        att.removedAt = new Date().toISOString();
      }
    }
    const roomIdx = this.rooms.findIndex((r) => r.id === roomId);
    if (roomIdx !== -1 && this.rooms[roomIdx].pinnedMessageId === messageId) {
      this.rooms[roomIdx].pinnedMessageId = undefined;
      this.saveRooms();
    }
    this.saveMessages();
    return true;
  }

  public markRoomRead(roomId: string, userId: string, sequence?: number): number {
    const roomMsgs = this.messages.filter((m) => m.roomId === roomId);
    const maxSeq = roomMsgs.reduce((max, m) => Math.max(max, m.sequence), 0);
    const targetSeq = sequence !== undefined ? Math.min(maxSeq, Math.max(0, sequence)) : maxSeq;

    if (!this.readReceipts[roomId]) {
      this.readReceipts[roomId] = {};
    }
    const prev = this.readReceipts[roomId][userId] || 0;
    const nextSeq = Math.max(prev, targetSeq);
    this.readReceipts[roomId][userId] = nextSeq;
    this.saveRooms();
    return nextSeq;
  }

  public getUnreadCount(roomId: string, userId: string): number {
    const lastRead = this.readReceipts[roomId]?.[userId] || 0;
    return this.messages.filter(
      (m) => m.roomId === roomId && m.sequence > lastRead && m.senderId !== userId
    ).length;
  }

  private lastStorageWarnAt = 0;

  private getUploadQuotas() {
    const parseBytes = (bytesEnv: string | undefined, mbEnv: string | undefined, defaultMb: number): number => {
      if (bytesEnv) {
        const parsed = Number.parseInt(bytesEnv, 10);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
      const mb = Number.parseFloat(mbEnv || String(defaultMb));
      return Math.max(1024, Math.round((Number.isFinite(mb) && mb > 0 ? mb : defaultMb) * 1024 * 1024));
    };
    return {
      userQuotaBytes: parseBytes(process.env.CHAT_UPLOAD_USER_QUOTA_BYTES, process.env.CHAT_UPLOAD_USER_QUOTA_MB, 100),
      totalQuotaBytes: parseBytes(process.env.CHAT_UPLOAD_TOTAL_QUOTA_BYTES, process.env.CHAT_UPLOAD_TOTAL_QUOTA_MB, 2048),
      warnRatio: 0.8,
    };
  }

  public getUploadStorageStats(userId?: string) {
    const { userQuotaBytes, totalQuotaBytes, warnRatio } = this.getUploadQuotas();
    let totalBytes = 0;
    let userBytes = 0;
    for (const att of this.attachments) {
      const size = Number.isFinite(att.size) && att.size > 0 ? att.size : 0;
      totalBytes += size;
      if (userId && att.uploaderId === userId) {
        userBytes += size;
      }
    }
    const usageRatio = totalQuotaBytes > 0 ? totalBytes / totalQuotaBytes : 0;
    return {
      totalBytes,
      userBytes,
      totalQuotaBytes,
      userQuotaBytes,
      usageRatio,
      warningActive: usageRatio >= warnRatio,
    };
  }

  public saveAttachment(params: {
    roomId: string;
    uploaderId: string;
    originalName: string;
    mimeType: string;
    kind: 'image' | 'file';
    ext: string;
    buffer: Buffer;
  }): ChatAttachment {
    const { userQuotaBytes, totalQuotaBytes, warnRatio } = this.getUploadQuotas();
    const stats = this.getUploadStorageStats(params.uploaderId);
    const incoming = params.buffer.length;
    if (stats.userBytes + incoming > userQuotaBytes) {
      throw new ChatError(413, 'Bạn đã đạt giới hạn dung lượng tệp tải lên cho tài khoản.');
    }
    if (stats.totalBytes + incoming > totalQuotaBytes) {
      throw new ChatError(507, 'Dung lượng lưu trữ tệp chat của hệ thống đã đầy. Vui lòng liên hệ quản trị viên.');
    }

    const id = `att_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const storedFilename = `${id}${params.ext}`;
    const absPath = path.resolve(this.uploadsDir, storedFilename);
    if (!absPath.startsWith(path.resolve(this.uploadsDir) + path.sep)) {
      throw new Error('Invalid upload storage path');
    }
    fs.writeFileSync(absPath, params.buffer);

    const attachment: ChatAttachment = {
      id,
      roomId: params.roomId,
      uploaderId: params.uploaderId,
      name: params.originalName,
      mimeType: params.mimeType,
      size: incoming,
      kind: params.kind,
      url: `/api/chat/uploads/${id}`,
      storedFilename,
      createdAt: new Date().toISOString(),
    };
    this.attachments.push(attachment);
    this.saveMessages();

    const projectedRatio = (stats.totalBytes + incoming) / totalQuotaBytes;
    if (projectedRatio >= warnRatio && Date.now() - this.lastStorageWarnAt > 10 * 60 * 1000) {
      this.lastStorageWarnAt = Date.now();
      console.warn(
        `[ChatStorage] WARNING: Chat upload storage usage reached ${Math.round(projectedRatio * 100)}% (${stats.totalBytes + incoming}/${totalQuotaBytes} bytes).`
      );
    }

    return structuredClone(attachment);
  }

  public findAttachmentById(attachmentId: string): ChatAttachment | undefined {
    const found = this.attachments.find((a) => a.id === attachmentId);
    return found ? structuredClone(found) : undefined;
  }

  public resolveAttachmentFilePath(att: ChatAttachment): string | null {
    const baseDir = path.resolve(this.uploadsDir);
    const resolved = path.resolve(baseDir, path.basename(att.storedFilename));
    if (!resolved.startsWith(baseDir + path.sep)) return null;
    if (!fs.existsSync(resolved)) return null;
    return resolved;
  }

  public appendAuditLog(entry: Omit<ChatAuditLogEntry, 'id' | 'createdAt'>): ChatAuditLogEntry {
    const record: ChatAuditLogEntry = {
      ...entry,
      id: `caud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.unshift(record);
    if (this.auditLogs.length > 2000) {
      this.auditLogs = this.auditLogs.slice(0, 2000);
    }
    this.saveAuditLogs();
    return structuredClone(record);
  }

  public listAuditLogs(roomId?: string): ChatAuditLogEntry[] {
    const list = roomId ? this.auditLogs.filter((l) => l.roomId === roomId) : this.auditLogs;
    return structuredClone(list);
  }

  public appendReport(entry: Omit<ChatReport, 'id' | 'createdAt'>): ChatReport {
    const report: ChatReport = {
      ...entry,
      id: `crep_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    this.reports.unshift(report);
    if (this.reports.length > 2000) {
      this.reports = this.reports.slice(0, 2000);
    }
    this.saveReports();
    return structuredClone(report);
  }

  public listReports(roomId?: string): ChatReport[] {
    const list = roomId ? this.reports.filter((r) => r.roomId === roomId) : this.reports;
    return structuredClone(list);
  }

  public listFriendRequestsForUser(userId: string): ChatFriendRequest[] {
    const list = this.friendRequests.filter(
      (fr) => fr.status === 'pending' && (fr.fromUserId === userId || fr.toUserId === userId)
    );
    return structuredClone(list);
  }

  public getAcceptedFriendIds(userId: string): string[] {
    const set = new Set<string>();
    for (const fr of this.friendRequests) {
      if (fr.status !== 'accepted') continue;
      if (fr.fromUserId === userId) set.add(fr.toUserId);
      else if (fr.toUserId === userId) set.add(fr.fromUserId);
    }
    return Array.from(set);
  }

  public sendFriendRequest(
    fromUserId: string,
    toUserId: string
  ): { request: ChatFriendRequest; autoAccepted: boolean } {
    const nowIso = new Date().toISOString();
    const alreadyAccepted = this.friendRequests.find(
      (fr) =>
        fr.status === 'accepted' &&
        ((fr.fromUserId === fromUserId && fr.toUserId === toUserId) ||
          (fr.fromUserId === toUserId && fr.toUserId === fromUserId))
    );
    if (alreadyAccepted) {
      return { request: structuredClone(alreadyAccepted), autoAccepted: false };
    }

    const reversePending = this.friendRequests.find(
      (fr) => fr.status === 'pending' && fr.fromUserId === toUserId && fr.toUserId === fromUserId
    );
    if (reversePending) {
      reversePending.status = 'accepted';
      reversePending.updatedAt = nowIso;
      this.saveFriendRequests();
      return { request: structuredClone(reversePending), autoAccepted: true };
    }

    const existingOutgoing = this.friendRequests.find(
      (fr) => fr.status === 'pending' && fr.fromUserId === fromUserId && fr.toUserId === toUserId
    );
    if (existingOutgoing) {
      return { request: structuredClone(existingOutgoing), autoAccepted: false };
    }

    const created: ChatFriendRequest = {
      id: `fr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      fromUserId,
      toUserId,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.friendRequests.unshift(created);
    this.saveFriendRequests();
    return { request: structuredClone(created), autoAccepted: false };
  }

  public respondFriendRequest(
    requestId: string,
    actorUserId: string,
    action: 'accept' | 'reject' | 'cancel'
  ): { ok: true; request?: ChatFriendRequest; removed?: ChatFriendRequest } | { ok: false; status: number; error: string } {
    const idx = this.friendRequests.findIndex((fr) => fr.id === requestId);
    if (idx === -1) {
      return { ok: false, status: 404, error: 'Không tìm thấy lời mời kết bạn.' };
    }
    const target = this.friendRequests[idx];
    if (action === 'cancel') {
      if (target.fromUserId !== actorUserId || target.status !== 'pending') {
        return { ok: false, status: 403, error: 'Bạn chỉ có thể thu hồi lời mời đang chờ do mình gửi.' };
      }
      const [removed] = this.friendRequests.splice(idx, 1);
      this.saveFriendRequests();
      return { ok: true, removed: structuredClone(removed) };
    }

    if (target.toUserId !== actorUserId || target.status !== 'pending') {
      return { ok: false, status: 403, error: 'Chỉ người nhận mới có quyền phản hồi lời mời này.' };
    }

    if (action === 'reject') {
      const [removed] = this.friendRequests.splice(idx, 1);
      this.saveFriendRequests();
      return { ok: true, removed: structuredClone(removed) };
    }

    target.status = 'accepted';
    target.updatedAt = new Date().toISOString();
    this.saveFriendRequests();
    return { ok: true, request: structuredClone(target) };
  }

  public removeFriend(userA: string, userB: string): boolean {
    const before = this.friendRequests.length;
    this.friendRequests = this.friendRequests.filter(
      (fr) =>
        !(
          fr.status === 'accepted' &&
          ((fr.fromUserId === userA && fr.toUserId === userB) ||
            (fr.fromUserId === userB && fr.toUserId === userA))
        )
    );
    if (this.friendRequests.length !== before) {
      this.saveFriendRequests();
      return true;
    }
    return false;
  }

  public listBlockedIds(blockerId: string): string[] {
    return this.blocks.filter((b) => b.blockerId === blockerId).map((b) => b.blockedId);
  }

  /** True if either user has blocked the other. */
  public isBlockedBetween(userA: string, userB: string): boolean {
    return this.blocks.some(
      (b) =>
        (b.blockerId === userA && b.blockedId === userB) ||
        (b.blockerId === userB && b.blockedId === userA)
    );
  }

  public blockUser(blockerId: string, blockedId: string): void {
    if (!this.blocks.some((b) => b.blockerId === blockerId && b.blockedId === blockedId)) {
      this.blocks.push({ blockerId, blockedId, createdAt: new Date().toISOString() });
      scheduleWriteJsonAtomic(this.blocksPath, this.blocks);
    }
    this.removeFriend(blockerId, blockedId);
    const before = this.friendRequests.length;
    this.friendRequests = this.friendRequests.filter(
      (fr) =>
        !(
          fr.status === 'pending' &&
          ((fr.fromUserId === blockerId && fr.toUserId === blockedId) ||
            (fr.fromUserId === blockedId && fr.toUserId === blockerId))
        )
    );
    if (this.friendRequests.length !== before) this.saveFriendRequests();
  }

  public unblockUser(blockerId: string, blockedId: string): void {
    const before = this.blocks.length;
    this.blocks = this.blocks.filter((b) => !(b.blockerId === blockerId && b.blockedId === blockedId));
    if (this.blocks.length !== before) scheduleWriteJsonAtomic(this.blocksPath, this.blocks);
  }
}
