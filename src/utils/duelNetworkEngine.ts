// Module 6: Arena 1v1 Client Network Sync Engine (BroadcastChannel + localStorage storage events)

export interface DuelRoomData {
  pin: string;
  hostUserId: string;
  hostName: string;
  hostElo: number;
  guestUserId?: string;
  guestName?: string;
  guestElo?: number;
  subjectId: string;
  questionSeed: string;
  hostScore: number;
  guestScore: number;
  hostQuestionIndex: number;
  guestQuestionIndex: number;
  hostLockedRound: number;
  guestLockedRound: number;
  status: 'WAITING' | 'READY' | 'PLAYING' | 'FINISHED';
  createdAt: number;
  updatedAt: number;
}

const CHANNEL_NAME = 'g10_duel_rooms_channel';
const ROOM_STORAGE_PREFIX = 'g10_room_';
const ROOM_TTL_MS = 1000 * 60 * 60; // 1 hour

export function sanitizeDuelPin(rawPin: string): string {
  return rawPin.replace(/\D/g, '').slice(0, 6);
}

export function isValidDuelPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

export function isRoomExpired(room: DuelRoomData, nowMs: number = Date.now()): boolean {
  return nowMs - room.createdAt > ROOM_TTL_MS;
}

export class DuelNetworkEngine {
  private channel: BroadcastChannel | null = null;
  private currentPin: string | null = null;
  private onRoomUpdateCallback: ((room: DuelRoomData) => void) | null = null;
  private storageHandler: ((e: StorageEvent) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent<DuelRoomData>) => {
          if (event.data && event.data.pin === this.currentPin) {
            this.onRoomUpdateCallback?.(event.data);
          }
        };
      }

      this.storageHandler = (e: StorageEvent) => {
        if (!this.currentPin) return;
        if (e.key === `${ROOM_STORAGE_PREFIX}${this.currentPin}` && e.newValue) {
          try {
            const parsed = JSON.parse(e.newValue) as DuelRoomData;
            this.onRoomUpdateCallback?.(parsed);
          } catch {
            // Ignore malformed JSON from foreign scripts
          }
        }
      };
      window.addEventListener('storage', this.storageHandler);
    }
  }

  public generatePin(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  private getStorageKey(pin: string): string {
    return `${ROOM_STORAGE_PREFIX}${pin}`;
  }

  private saveRoom(room: DuelRoomData): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(this.getStorageKey(room.pin), JSON.stringify(room));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  public getRoom(pin: string): DuelRoomData | null {
    const clean = sanitizeDuelPin(pin);
    if (!isValidDuelPin(clean)) return null;
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const raw = window.localStorage.getItem(this.getStorageKey(clean));
      if (!raw) return null;
      const room = JSON.parse(raw) as DuelRoomData;
      if (isRoomExpired(room)) {
        window.localStorage.removeItem(this.getStorageKey(clean));
        return null;
      }
      return room;
    } catch {
      return null;
    }
  }

  public createRoom(payload: {
    hostUserId: string;
    hostName: string;
    hostElo?: number;
    subjectId: string;
  }): DuelRoomData {
    let pin = this.generatePin();
    let guard = 0;
    while (this.getRoom(pin) && guard < 10) {
      pin = this.generatePin();
      guard += 1;
    }

    const now = Date.now();
    this.currentPin = pin;
    const room: DuelRoomData = {
      pin,
      hostUserId: payload.hostUserId,
      hostName: payload.hostName,
      hostElo: payload.hostElo ?? 1200,
      subjectId: payload.subjectId,
      questionSeed: `duel_pin_${pin}_${now}`,
      hostScore: 0,
      guestScore: 0,
      hostQuestionIndex: 0,
      guestQuestionIndex: 0,
      hostLockedRound: -1,
      guestLockedRound: -1,
      status: 'WAITING',
      createdAt: now,
      updatedAt: now,
    };

    this.saveRoom(room);
    this.broadcast(room);
    return room;
  }

  public joinRoom(
    pin: string,
    guestUserId: string,
    guestName: string,
    guestElo: number = 1200
  ): { success: boolean; room?: DuelRoomData; error?: string } {
    const clean = sanitizeDuelPin(pin);
    if (!isValidDuelPin(clean)) {
      return { success: false, error: 'Mã PIN phải gồm đúng 6 chữ số.' };
    }

    const room = this.getRoom(clean);
    if (!room) {
      return {
        success: false,
        error: `Không tìm thấy phòng đấu có mã PIN ${clean} (hoặc phòng đã hết hạn).`,
      };
    }

    if (room.hostUserId === guestUserId) {
      return {
        success: false,
        error: 'Bạn đang là Chủ phòng này. Hãy mở tab hoặc tài khoản khác để thách đấu!',
      };
    }

    if (room.status !== 'WAITING' && room.guestUserId !== guestUserId) {
      return {
        success: false,
        error: 'Phòng đấu này đã đủ 2 người chơi hoặc đang diễn ra.',
      };
    }

    const updated: DuelRoomData = {
      ...room,
      guestUserId,
      guestName,
      guestElo,
      status: 'READY',
      updatedAt: Date.now(),
    };

    this.currentPin = clean;
    this.saveRoom(updated);
    this.broadcast(updated);
    return { success: true, room: updated };
  }

  public startMatch(pin: string): DuelRoomData | null {
    const room = this.getRoom(pin);
    if (!room) return null;
    const updated: DuelRoomData = {
      ...room,
      status: 'PLAYING',
      updatedAt: Date.now(),
    };
    this.saveRoom(updated);
    this.broadcast(updated);
    return updated;
  }

  public updatePlayerProgress(
    pin: string,
    role: 'HOST' | 'GUEST',
    payload: {
      score: number;
      questionIndex: number;
      lockedRound: number;
      finished?: boolean;
    }
  ): DuelRoomData | null {
    const room = this.getRoom(pin);
    if (!room) return null;

    const updated: DuelRoomData = {
      ...room,
      hostScore: role === 'HOST' ? payload.score : room.hostScore,
      guestScore: role === 'GUEST' ? payload.score : room.guestScore,
      hostQuestionIndex: role === 'HOST' ? payload.questionIndex : room.hostQuestionIndex,
      guestQuestionIndex: role === 'GUEST' ? payload.questionIndex : room.guestQuestionIndex,
      hostLockedRound: role === 'HOST' ? payload.lockedRound : room.hostLockedRound,
      guestLockedRound: role === 'GUEST' ? payload.lockedRound : room.guestLockedRound,
      status: payload.finished ? 'FINISHED' : room.status,
      updatedAt: Date.now(),
    };

    this.saveRoom(updated);
    this.broadcast(updated);
    return updated;
  }

  public subscribe(pin: string, callback: (room: DuelRoomData) => void): void {
    this.currentPin = sanitizeDuelPin(pin);
    this.onRoomUpdateCallback = callback;
  }

  public unsubscribe(): void {
    this.currentPin = null;
    this.onRoomUpdateCallback = null;
  }

  public removeRoom(pin: string): void {
    const clean = sanitizeDuelPin(pin);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(this.getStorageKey(clean));
      }
    } catch {
      // Ignore
    }
    if (this.currentPin === clean) {
      this.unsubscribe();
    }
  }

  public broadcast(room: DuelRoomData): void {
    try {
      this.channel?.postMessage(room);
    } catch {
      // Ignore if channel closed
    }
  }
}

export const duelNetwork = new DuelNetworkEngine();
