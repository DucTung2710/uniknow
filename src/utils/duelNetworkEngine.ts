// Module 6: Arena 1v1 Cross-Device Real-Time Network Sync Engine
// Supports WebSocket (/ws/duel) + 800ms REST Polling Fallback + local BroadcastChannel mirror

import { getClientAuthHeaders } from './securityCrypto';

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
  hostFinished?: boolean;
  guestFinished?: boolean;
  hostScore: number;
  guestScore: number;
  hostQuestionIndex: number;
  guestQuestionIndex: number;
  hostLockedRound: number;
  guestLockedRound: number;
  status: 'WAITING' | 'READY' | 'PLAYING' | 'FINISHED';
  createdAt: number;
  updatedAt: number;
  /** Authoritative server timestamp (ms) when match started */
  startedAt?: number;
  /** Authoritative match clock duration in seconds */
  matchDurationSeconds?: number;
  /** Monotonic state version from server */
  version?: number;
}

const CHANNEL_NAME = 'g10_duel_rooms_channel';
const ROOM_STORAGE_PREFIX = 'g10_room_';
const ROOM_TTL_MS = 1000 * 60 * 60; // 1 hour
const REST_POLL_INTERVAL_MS = 800;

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
  private ws: WebSocket | null = null;
  private wsConnected: boolean = false;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private lastDeliveredKey: string = '';

  constructor() {
    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent<DuelRoomData>) => {
          if (event.data && event.data.pin === this.currentPin) {
            this.deliverRoomUpdate(event.data);
          }
        };
      }

      this.storageHandler = (e: StorageEvent) => {
        if (!this.currentPin) return;
        if (e.key === `${ROOM_STORAGE_PREFIX}${this.currentPin}` && e.newValue) {
          try {
            const parsed = JSON.parse(e.newValue) as DuelRoomData;
            this.deliverRoomUpdate(parsed);
          } catch {
            // Ignore malformed JSON from foreign scripts
          }
        }
      };
      window.addEventListener('storage', this.storageHandler);
    }
  }

  private deliverRoomUpdate(room: DuelRoomData): void {
    const key = `${room.pin}:${room.version ?? 0}:${room.updatedAt}:${room.status}:${room.hostScore}:${room.guestScore}:${room.hostLockedRound}:${room.guestLockedRound}:${room.guestUserId || ''}`;
    if (key === this.lastDeliveredKey) return;
    this.lastDeliveredKey = key;
    this.saveRoom(room);
    this.onRoomUpdateCallback?.(room);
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

  /**
   * Cross-device Server-Authoritative Room Creation (with local fallback if server offline)
   */
  public async createRoomAsync(payload: {
    hostUserId: string;
    hostName: string;
    hostElo?: number;
    subjectId: string;
  }): Promise<DuelRoomData> {
    try {
      const res = await fetch('/api/duel/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify(payload),
      });
      if (res.status === 503) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Hệ thống đang bảo trì đấu trường 1v1.');
      }
      if (res.ok) {
        const data = (await res.json()) as { success?: boolean; room?: DuelRoomData };
        if (data.success && data.room) {
          this.currentPin = data.room.pin;
          this.saveRoom(data.room);
          this.broadcast(data.room);
          return data.room;
        }
      }
    } catch (err) {
      if (err instanceof Error && /bảo trì/i.test(err.message)) {
        throw err;
      }
      // Fall back to local room if network unavailable
    }
    return this.createRoom(payload);
  }

  /**
   * Cross-device Server-Authoritative Room Join by 6-digit PIN
   */
  public async joinRoomAsync(
    pin: string,
    guestUserId: string,
    guestName: string,
    guestElo: number = 1200
  ): Promise<{ success: boolean; room?: DuelRoomData; error?: string }> {
    const clean = sanitizeDuelPin(pin);
    if (!isValidDuelPin(clean)) {
      return { success: false, error: 'Mã PIN phải gồm đúng 6 chữ số.' };
    }

    try {
      const res = await fetch(`/api/duel/rooms/${clean}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({ guestUserId, guestName, guestElo }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        room?: DuelRoomData;
        error?: string;
      };
      if (res.ok && data.success && data.room) {
        this.currentPin = clean;
        this.saveRoom(data.room);
        this.broadcast(data.room);
        return { success: true, room: data.room };
      }
      if (res.status === 401 || res.status === 403) {
        return {
          success: false,
          error: data.error || 'Không có quyền tham gia phòng đấu này.',
        };
      }
      if (data.error) {
        // Also try local same-browser room as graceful fallback if server didn't have it
        const localFallback = this.joinRoom(clean, guestUserId, guestName, guestElo);
        if (localFallback.success) return localFallback;
        return { success: false, error: data.error };
      }
    } catch {
      // Offline fallback
    }
    return this.joinRoom(clean, guestUserId, guestName, guestElo);
  }

  public async startMatchAsync(pin: string): Promise<DuelRoomData | null> {
    const clean = sanitizeDuelPin(pin);
    try {
      const res = await fetch(`/api/duel/rooms/${clean}/start`, {
        method: 'POST',
        headers: { ...getClientAuthHeaders() },
      });
      if (res.ok) {
        const data = (await res.json()) as { success?: boolean; room?: DuelRoomData };
        if (data.success && data.room) {
          this.saveRoom(data.room);
          this.broadcast(data.room);
          return data.room;
        }
      }
    } catch {
      // Fallback
    }
    return this.startMatch(clean);
  }

  public async updatePlayerProgressAsync(
    pin: string,
    role: 'HOST' | 'GUEST',
    payload: {
      score: number;
      questionIndex: number;
      lockedRound: number;
      finished?: boolean;
    }
  ): Promise<DuelRoomData | null> {
    const clean = sanitizeDuelPin(pin);
    // Push via active WebSocket immediately for lowest latency
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(
          JSON.stringify({
            type: 'progress',
            pin: clean,
            role,
            ...payload,
          })
        );
      } catch {
        // REST call below guarantees persistence
      }
    }

    try {
      const res = await fetch(`/api/duel/rooms/${clean}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify({ role, ...payload }),
      });
      if (res.ok) {
        const data = (await res.json()) as { success?: boolean; room?: DuelRoomData };
        if (data.success && data.room) {
          this.saveRoom(data.room);
          this.broadcast(data.room);
          return data.room;
        }
      }
    } catch {
      // Fallback
    }
    return this.updatePlayerProgress(clean, role, payload);
  }

  public async removeRoomAsync(pin: string): Promise<void> {
    const clean = sanitizeDuelPin(pin);
    try {
      await fetch(`/api/duel/rooms/${clean}`, {
        method: 'DELETE',
        headers: { ...getClientAuthHeaders() },
      });
    } catch {
      // Ignore network errors on cleanup
    }
    this.removeRoom(clean);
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
      matchDurationSeconds: 180,
      version: 1,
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
        error: 'Bạn đang là chủ phòng này. Hãy dùng tài khoản khác để tham gia thách đấu.',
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
      version: (room.version ?? 1) + 1,
    };

    this.currentPin = clean;
    this.saveRoom(updated);
    this.broadcast(updated);
    return { success: true, room: updated };
  }

  public startMatch(pin: string): DuelRoomData | null {
    const room = this.getRoom(pin);
    if (!room) return null;
    const now = Date.now();
    const updated: DuelRoomData = {
      ...room,
      status: 'PLAYING',
      startedAt: room.startedAt ?? now,
      matchDurationSeconds: room.matchDurationSeconds ?? 180,
      updatedAt: now,
      version: (room.version ?? 1) + 1,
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
      hostFinished: room.hostFinished || (role === 'HOST' && !!payload.finished),
      guestFinished: room.guestFinished || (role === 'GUEST' && !!payload.finished),
      status: ((room.hostFinished || (role === 'HOST' && payload.finished)) && (room.guestFinished || (role === 'GUEST' && payload.finished))) || (room.startedAt && Date.now() >= room.startedAt + (room.matchDurationSeconds ?? 180) * 1000) ? 'FINISHED' : room.status,
      updatedAt: Date.now(),
      version: (room.version ?? 1) + 1,
    };

    this.saveRoom(updated);
    this.broadcast(updated);
    return updated;
  }

  private openWebSocket(pin: string): void {
    if (typeof window === 'undefined' || typeof window.WebSocket === 'undefined') return;
    this.closeWebSocket();


    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/duel?pin=${encodeURIComponent(pin)}`;
      const sock = new WebSocket(wsUrl);
      this.ws = sock;

      sock.onopen = () => {
        this.wsConnected = true;
        try {
          sock.send(JSON.stringify({ type: 'subscribe', pin }));
        } catch {
          // Ignore send failure on closing socket
        }
      };

      sock.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as {
            type?: string;
            room?: DuelRoomData;
          };
          if (parsed.type === 'room_update' && parsed.room && parsed.room.pin === this.currentPin) {
            this.deliverRoomUpdate(parsed.room);
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      sock.onclose = () => {
        this.wsConnected = false;
        if (this.currentPin === pin) {
          this.reconnectTimer = setTimeout(() => {
            if (this.currentPin === pin) {
              this.openWebSocket(pin);
            }
          }, 2500);
        }
      };

      sock.onerror = () => {
        this.wsConnected = false;
      };
    } catch {
      this.wsConnected = false;
    }
  }

  private closeWebSocket(): void {
    this.wsConnected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  private startRestPolling(pin: string): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (typeof window === 'undefined') return;

    const pollOnce = async () => {
      if (this.currentPin !== pin) return;
      try {
        const res = await fetch(`/api/duel/rooms/${pin}`, {
          headers: { ...getClientAuthHeaders() },
        });
        if (res.ok) {
          const data = (await res.json()) as { success?: boolean; room?: DuelRoomData };
          if (data.success && data.room) {
            this.deliverRoomUpdate(data.room);
          }
        }
      } catch {
        // Ignore transient network poll errors
      }
    };

    // Initial sync immediately, then 800ms fallback polling whenever WS is not open
    void pollOnce();
    this.pollTimer = setInterval(() => {
      if (!this.wsConnected) {
        void pollOnce();
      }
    }, REST_POLL_INTERVAL_MS);
  }

  public subscribe(pin: string, callback: (room: DuelRoomData) => void): void {
    const clean = sanitizeDuelPin(pin);
    this.currentPin = clean;
    this.onRoomUpdateCallback = callback;
    this.lastDeliveredKey = '';
    this.openWebSocket(clean);
    this.startRestPolling(clean);
  }

  public unsubscribe(): void {
    this.currentPin = null;
    this.onRoomUpdateCallback = null;
    this.lastDeliveredKey = '';
    this.closeWebSocket();
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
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
