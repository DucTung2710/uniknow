import {
  sanitizeDuelPin,
  isValidDuelPin,
  isRoomExpired,
  type DuelRoomData,
} from '../utils/duelNetworkEngine';

export interface ServerDuelRoom extends DuelRoomData {
  /** Authoritative epoch timestamp (ms) when Host started the match */
  startedAt?: number;
  /** Authoritative match clock duration in seconds (default 180s) */
  matchDurationSeconds: number;
  /** Server monotonic version counter for conflict-free client reconciliation */
  version: number;
  /** User IDs that have already settled ELO/XP for this finished room */
  eloSettledUserIds?: string[];
}

const DEFAULT_MATCH_DURATION_SECONDS = 180;

/**
 * Server-Authoritative 1v1 Duel Room Manager.
 * Synchronizes 6-digit PIN rooms across devices via WebSockets + REST polling fallback.
 */
export class DuelRoomManager {
  private rooms = new Map<string, ServerDuelRoom>();

  private generatePin(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  public pruneExpired(nowMs: number = Date.now()): void {
    for (const [pin, room] of this.rooms.entries()) {
      if (isRoomExpired(room, nowMs)) {
        this.rooms.delete(pin);
      }
    }
  }

  public getRoom(pin: string, nowMs: number = Date.now()): ServerDuelRoom | null {
    const clean = sanitizeDuelPin(pin);
    if (!isValidDuelPin(clean)) return null;
    const room = this.rooms.get(clean);
    if (!room) return null;
    if (isRoomExpired(room, nowMs)) {
      this.rooms.delete(clean);
      return null;
    }
    if (room.status === 'PLAYING' && room.startedAt && nowMs >= room.startedAt + room.matchDurationSeconds * 1000) {
      room.status = 'FINISHED'; room.updatedAt = nowMs; room.version += 1;
    }
    return structuredClone(room);
  }

  public upsertExternalRoom(room: ServerDuelRoom): void {
    if (!room?.pin) return;
    const existing = this.rooms.get(room.pin);
    if (!existing || room.version >= existing.version) {
      this.rooms.set(room.pin, structuredClone(room));
    }
  }

  public createRoom(payload: {
    hostUserId: string;
    hostName: string;
    hostElo?: number;
    subjectId: string;
    preferredPin?: string;
    matchDurationSeconds?: number;
  }): ServerDuelRoom {
    this.pruneExpired();

    let pin =
      payload.preferredPin && isValidDuelPin(sanitizeDuelPin(payload.preferredPin))
        ? sanitizeDuelPin(payload.preferredPin)
        : this.generatePin();

    let guard = 0;
    while (this.rooms.has(pin) && guard < 20) {
      pin = this.generatePin();
      guard += 1;
    }

    const now = Date.now();
    const room: ServerDuelRoom = {
      pin,
      hostUserId: payload.hostUserId,
      hostName: payload.hostName,
      hostElo: payload.hostElo ?? 1200,
      subjectId: payload.subjectId,
      questionSeed: `duel_srv_${pin}_${now}`,
      hostScore: 0,
      guestScore: 0,
      hostQuestionIndex: 0,
      guestQuestionIndex: 0,
      hostLockedRound: -1,
      guestLockedRound: -1,
      status: 'WAITING',
      createdAt: now,
      updatedAt: now,
      matchDurationSeconds: payload.matchDurationSeconds ?? DEFAULT_MATCH_DURATION_SECONDS,
      version: 1,
    };

    this.rooms.set(pin, room);
    return structuredClone(room);
  }

  public joinRoom(payload: {
    pin: string;
    guestUserId: string;
    guestName: string;
    guestElo?: number;
  }): { success: boolean; room?: ServerDuelRoom; error?: string } {
    const clean = sanitizeDuelPin(payload.pin);
    if (!isValidDuelPin(clean)) {
      return { success: false, error: 'Mã PIN phải gồm đúng 6 chữ số.' };
    }

    const room = this.rooms.get(clean);
    if (!room || isRoomExpired(room)) {
      this.rooms.delete(clean);
      return {
        success: false,
        error: `Không tìm thấy phòng đấu có mã PIN ${clean} (hoặc phòng đã hết hạn).`,
      };
    }

    if (room.hostUserId === payload.guestUserId) {
      return {
        success: false,
        error: 'Bạn đang là chủ phòng này. Người chơi còn lại cần dùng tài khoản khác để vào phòng.',
      };
    }

    if (room.status !== 'WAITING' && room.guestUserId !== payload.guestUserId) {
      return {
        success: false,
        error: 'Phòng đấu này đã đủ 2 người chơi hoặc đang diễn ra.',
      };
    }

    room.guestUserId = payload.guestUserId;
    room.guestName = payload.guestName;
    room.guestElo = payload.guestElo ?? 1200;
    if (room.status === 'WAITING') {
      room.status = 'READY';
    }
    room.updatedAt = Date.now();
    room.version += 1;

    return { success: true, room: structuredClone(room) };
  }

  public startMatch(pin: string): { success: boolean; room?: ServerDuelRoom; error?: string } {
    const clean = sanitizeDuelPin(pin);
    const room = this.rooms.get(clean);
    if (!room) {
      return { success: false, error: `Không tìm thấy phòng PIN ${clean}.` };
    }
    const now = Date.now();
    room.status = 'PLAYING';
    room.startedAt = room.startedAt ?? now;
    room.updatedAt = now;
    room.version += 1;
    return { success: true, room: structuredClone(room) };
  }

  public updateProgress(
    pin: string,
    role: 'HOST' | 'GUEST',
    payload: {
      score: number;
      questionIndex: number;
      lockedRound: number;
      finished?: boolean;
    }
  ): { success: boolean; room?: ServerDuelRoom; error?: string } {
    const clean = sanitizeDuelPin(pin);
    const room = this.rooms.get(clean);
    if (!room) {
      return { success: false, error: `Không tìm thấy phòng PIN ${clean}.` };
    }

    if (role === 'HOST') {
      room.hostScore = Math.max(room.hostScore, Number(payload.score || 0));
      room.hostQuestionIndex = Math.max(room.hostQuestionIndex, Number(payload.questionIndex || 0));
      room.hostLockedRound = Math.max(room.hostLockedRound, Number(payload.lockedRound ?? -1));
    } else {
      room.guestScore = Math.max(room.guestScore, Number(payload.score || 0));
      room.guestQuestionIndex = Math.max(
        room.guestQuestionIndex,
        Number(payload.questionIndex || 0)
      );
      room.guestLockedRound = Math.max(room.guestLockedRound, Number(payload.lockedRound ?? -1));
    }

    if (payload.finished) {
      if (role === 'HOST') room.hostFinished = true;
      else room.guestFinished = true;
    }
    if ((room.hostFinished && room.guestFinished) || (room.startedAt && Date.now() >= room.startedAt + room.matchDurationSeconds * 1000)) room.status = 'FINISHED';

    room.updatedAt = Date.now();
    room.version += 1;
    return { success: true, room: structuredClone(room) };
  }

  public removeRoom(pin: string): boolean {
    return this.rooms.delete(sanitizeDuelPin(pin));
  }

  public claimEloSettlement(
    pin: string,
    userId: string
  ): { allowed: boolean; room?: ServerDuelRoom; error?: string } {
    const clean = sanitizeDuelPin(pin);
    const room = this.rooms.get(clean);
    if (!room) {
      return { allowed: false, error: `Không tìm thấy phòng PIN ${clean}.` };
    }
    if (room.status !== 'FINISHED') {
      return { allowed: false, error: 'Trận đấu chưa kết thúc.' };
    }
    if (room.hostUserId !== userId && room.guestUserId !== userId) {
      return { allowed: false, error: 'Bạn không phải người chơi trong phòng đấu này.' };
    }
    const settled = room.eloSettledUserIds || [];
    if (settled.includes(userId)) {
      return { allowed: false, error: 'Kết quả ELO cho trận đấu này đã được ghi nhận.' };
    }
    room.eloSettledUserIds = [...settled, userId];
    return { allowed: true, room: structuredClone(room) };
  }

  public listRooms(nowMs: number = Date.now()): ServerDuelRoom[] {
    this.pruneExpired(nowMs);
    return Array.from(this.rooms.values())
      .map((room) => structuredClone(room))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }
}
