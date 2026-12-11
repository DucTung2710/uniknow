import crypto from 'crypto';
import { Redis } from 'ioredis';

export type RuntimeEventChannel = 'ws:chat:events' | 'ws:duel:events';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RuntimeCacheAndBus {
  readonly workerId: string;
  readonly backend: 'redis' | 'memory';
  ping(): Promise<boolean>;
  getJson<T>(key: string): Promise<T | null>;
  takeJson<T>(key: string): Promise<T | null>;
  setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  setUserBanned(userId: string, banned: boolean): Promise<void>;
  isUserBanned(userId: string): Promise<boolean>;
  revokeJti(jti: string, ttlSeconds: number): Promise<void>;
  isJtiRevoked(jti: string): Promise<boolean>;
  setUserRevokedBefore(userId: string, cutoffEpochSec: number, ttlSeconds?: number): Promise<void>;
  getUserRevokedBefore(userId: string): Promise<number | null>;
  checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<RateLimitResult>;
  publishEvent(
    channel: RuntimeEventChannel,
    event: Record<string, unknown>,
  ): Promise<void>;
  subscribeEvents(
    channel: RuntimeEventChannel,
    handler: (event: Record<string, unknown>) => void,
  ): Promise<() => void>;
  close(): Promise<void>;
}

export interface CreateRuntimeCacheAndBusOptions {
  redisUrl?: string;
  strictProduction?: boolean;
  workerId?: string;
}

const BANNED_USERS_SET_KEY = 'auth:banned_users';
const REVOKED_JTI_PREFIX = 'auth:revoked_jti:';
const REVOKED_USER_BEFORE_PREFIX = 'auth:revoked_before:';
const DEFAULT_REVOKED_USER_TTL_SEC = 43200;

// Atomic INCR + EXPIRE + TTL in one round-trip so rate-limit keys never stick without TTL.
const RATE_LIMIT_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

function generateWorkerId(explicitId?: string): string {
  const trimmed = explicitId?.trim();
  if (trimmed) return trimmed;
  return `wrk_${crypto.randomBytes(4).toString('hex')}`;
}

function parseEnvelope(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export class RedisCacheAndBus implements RuntimeCacheAndBus {
  readonly workerId: string;
  readonly backend = 'redis' as const;

  private readonly cmdClient: Redis;
  private readonly subClient: Redis;
  private readonly handlers = new Map<
    RuntimeEventChannel,
    Set<(event: Record<string, unknown>) => void>
  >();
  private closed = false;

  constructor(redisUrl: string, workerId: string) {
    this.workerId = workerId;
    this.cmdClient = new Redis(redisUrl, { lazyConnect: false });
    this.subClient = new Redis(redisUrl, { lazyConnect: false });

    // Attach error handlers immediately so transient Redis disconnects never crash the process.
    this.cmdClient.on('error', (err) => {
      console.error(`[RedisRuntime:${this.workerId}:cmd] error:`, err.message);
    });
    this.subClient.on('error', (err) => {
      console.error(`[RedisRuntime:${this.workerId}:sub] error:`, err.message);
    });

    this.subClient.on('message', (channel: string, message: string) => {
      const listeners = this.handlers.get(channel as RuntimeEventChannel);
      if (!listeners || listeners.size === 0) return;

      const envelope = parseEnvelope(message);
      if (!envelope) return;
      if (envelope.originWorkerId === this.workerId) return;

      for (const handler of listeners) {
        try {
          handler(envelope);
        } catch (err) {
          console.error(
            `[RedisRuntime:${this.workerId}] event handler error on ${channel}:`,
            err,
          );
        }
      }
    });
  }

  async ping(): Promise<boolean> {
    if (this.closed) return false;
    try {
      return (await this.cmdClient.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.cmdClient.get(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async takeJson<T>(key:string):Promise<T|null> {
    const raw=await this.cmdClient.eval("local v=redis.call('GET',KEYS[1]); redis.call('DEL',KEYS[1]); return v",1,key);
    if(typeof raw!=='string')return null;
    try{return JSON.parse(raw) as T;}catch{return null;}
  }

  async setJson(
    key: string,
    value: unknown,
    ttlSeconds?: number,
  ): Promise<void> {
    const payload = JSON.stringify(value);
    if (ttlSeconds !== undefined) {
      if (ttlSeconds <= 0) {
        await this.cmdClient.del(key);
        return;
      }
      await this.cmdClient.set(key, payload, 'EX', Math.ceil(ttlSeconds));
      return;
    }
    await this.cmdClient.set(key, payload);
  }

  async del(key: string): Promise<void> {
    await this.cmdClient.del(key);
  }

  async setUserBanned(userId: string, banned: boolean): Promise<void> {
    if (banned) {
      await this.cmdClient.sadd(BANNED_USERS_SET_KEY, userId);
    } else {
      await this.cmdClient.srem(BANNED_USERS_SET_KEY, userId);
    }
  }

  async isUserBanned(userId: string): Promise<boolean> {
    return (await this.cmdClient.sismember(BANNED_USERS_SET_KEY, userId)) === 1;
  }

  async revokeJti(jti: string, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) return;
    await this.cmdClient.set(
      `${REVOKED_JTI_PREFIX}${jti}`,
      '1',
      'EX',
      Math.ceil(ttlSeconds),
    );
  }

  async isJtiRevoked(jti: string): Promise<boolean> {
    return (await this.cmdClient.exists(`${REVOKED_JTI_PREFIX}${jti}`)) === 1;
  }

  async setUserRevokedBefore(
    userId: string,
    cutoffEpochSec: number,
    ttlSeconds: number = DEFAULT_REVOKED_USER_TTL_SEC,
  ): Promise<void> {
    const ttl = Math.max(1, Math.ceil(ttlSeconds));
    const cutoff = Math.floor(cutoffEpochSec);
    if (!Number.isFinite(cutoff) || cutoff <= 0) return;
    const key = `${REVOKED_USER_BEFORE_PREFIX}${userId}`;
    const existing = await this.getUserRevokedBefore(userId);
    const next = existing !== null ? Math.max(existing, cutoff) : cutoff;
    await this.cmdClient.set(key, String(next), 'EX', ttl);
  }

  async getUserRevokedBefore(userId: string): Promise<number | null> {
    const raw = await this.cmdClient.get(`${REVOKED_USER_BEFORE_PREFIX}${userId}`);
    if (raw === null) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    if (windowSeconds <= 0) {
      return {
        allowed: maxRequests > 0,
        remaining: Math.max(0, maxRequests),
        retryAfterSeconds: 0,
      };
    }

    const window = Math.max(1, Math.ceil(windowSeconds));
    const [rawCount, rawTtl] = (await this.cmdClient.eval(
      RATE_LIMIT_LUA,
      1,
      key,
      String(window),
    )) as [number, number];

    const count = Number(rawCount);
    const ttl = Math.max(1, Number(rawTtl));
    const allowed = count <= maxRequests;

    return {
      allowed,
      remaining: Math.max(0, maxRequests - count),
      retryAfterSeconds: allowed ? 0 : ttl,
    };
  }

  async publishEvent(
    channel: RuntimeEventChannel,
    event: Record<string, unknown>,
  ): Promise<void> {
    const envelope = JSON.stringify({
      ...event,
      originWorkerId: this.workerId,
    });
    await this.cmdClient.publish(channel, envelope);
  }

  async subscribeEvents(
    channel: RuntimeEventChannel,
    handler: (event: Record<string, unknown>) => void,
  ): Promise<() => void> {
    let listeners = this.handlers.get(channel);
    const needsSubscribe = !listeners || listeners.size === 0;
    if (!listeners) {
      listeners = new Set();
      this.handlers.set(channel, listeners);
    }
    listeners.add(handler);

    if (needsSubscribe) {
      await this.subClient.subscribe(channel);
    }

    return () => {
      const current = this.handlers.get(channel);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.handlers.delete(channel);
        if (!this.closed) {
          void this.subClient.unsubscribe(channel).catch(() => {});
        }
      }
    };
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    this.handlers.clear();

    const closeClient = async (client: Redis): Promise<void> => {
      try {
        if (client.status === 'end') return;
        if (client.status === 'ready' || client.status === 'connect') {
          await client.quit();
        } else {
          client.disconnect(false);
        }
      } catch {
        try {
          client.disconnect(false);
        } catch {
          // ignore
        }
      }
    };

    await Promise.allSettled([
      closeClient(this.subClient),
      closeClient(this.cmdClient),
    ]);
  }
}

interface MemoryEntry {
  raw: string;
  expiresAt: number | null;
}

interface MemoryRateLimitEntry {
  count: number;
  expiresAt: number;
}

export class InMemoryCacheAndBus implements RuntimeCacheAndBus {
  readonly workerId: string;
  readonly backend = 'memory' as const;

  private readonly kv = new Map<string, MemoryEntry>();
  private readonly bannedUsers = new Set<string>();
  private readonly userRevokedBefore = new Map<string, { cutoff: number; expiresAt: number | null }>();
  private readonly rateLimits = new Map<string, MemoryRateLimitEntry>();
  private readonly handlers = new Map<
    RuntimeEventChannel,
    Set<(event: Record<string, unknown>) => void>
  >();
  private readonly sweepTimer: ReturnType<typeof setInterval>;
  private closed = false;

  constructor(workerId: string) {
    this.workerId = workerId;
    this.sweepTimer = setInterval(() => this.sweepExpired(), 30_000);
    // Keep dev/test processes free to exit cleanly without waiting for the sweep timer.
    this.sweepTimer.unref?.();
  }

  private sweepExpired(now = Date.now()): void {
    for (const [key, entry] of this.kv) {
      if (entry.expiresAt !== null && entry.expiresAt <= now) {
        this.kv.delete(key);
      }
    }
    for (const [key, entry] of this.rateLimits) {
      if (entry.expiresAt <= now) {
        this.rateLimits.delete(key);
      }
    }
    for (const [key, entry] of this.userRevokedBefore) {
      if (entry.expiresAt !== null && entry.expiresAt <= now) {
        this.userRevokedBefore.delete(key);
      }
    }
  }

  private readValidKv(key: string): MemoryEntry | null {
    const entry = this.kv.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.kv.delete(key);
      return null;
    }
    return entry;
  }

  async ping(): Promise<boolean> {
    return !this.closed;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const entry = this.readValidKv(key);
    if (!entry) return null;
    try {
      return JSON.parse(entry.raw) as T;
    } catch {
      return null;
    }
  }

  async takeJson<T>(key:string):Promise<T|null> {
    const entry=this.readValidKv(key);this.kv.delete(key);
    if(!entry)return null;
    try{return JSON.parse(entry.raw) as T;}catch{return null;}
  }

  async setJson(
    key: string,
    value: unknown,
    ttlSeconds?: number,
  ): Promise<void> {
    if (ttlSeconds !== undefined && ttlSeconds <= 0) {
      this.kv.delete(key);
      return;
    }
    const raw = JSON.stringify(value);
    const expiresAt =
      ttlSeconds !== undefined ? Date.now() + Math.ceil(ttlSeconds) * 1000 : null;
    this.kv.set(key, { raw, expiresAt });
  }

  async del(key: string): Promise<void> {
    this.kv.delete(key);
    this.rateLimits.delete(key);
  }

  async setUserBanned(userId: string, banned: boolean): Promise<void> {
    if (banned) {
      this.bannedUsers.add(userId);
    } else {
      this.bannedUsers.delete(userId);
    }
  }

  async isUserBanned(userId: string): Promise<boolean> {
    return this.bannedUsers.has(userId);
  }

  async revokeJti(jti: string, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) return;
    this.kv.set(`${REVOKED_JTI_PREFIX}${jti}`, {
      raw: '"1"',
      expiresAt: Date.now() + Math.ceil(ttlSeconds) * 1000,
    });
  }

  async isJtiRevoked(jti: string): Promise<boolean> {
    return this.readValidKv(`${REVOKED_JTI_PREFIX}${jti}`) !== null;
  }

  async setUserRevokedBefore(
    userId: string,
    cutoffEpochSec: number,
    ttlSeconds: number = DEFAULT_REVOKED_USER_TTL_SEC,
  ): Promise<void> {
    const ttl = Math.max(1, Math.ceil(ttlSeconds));
    const cutoff = Math.floor(cutoffEpochSec);
    if (!Number.isFinite(cutoff) || cutoff <= 0) return;
    const prev = this.userRevokedBefore.get(userId);
    const existing = prev && (prev.expiresAt === null || prev.expiresAt > Date.now()) ? prev.cutoff : null;
    const next = existing !== null ? Math.max(existing, cutoff) : cutoff;
    this.userRevokedBefore.set(userId, {
      cutoff: next,
      expiresAt: Date.now() + ttl * 1000,
    });
  }

  async getUserRevokedBefore(userId: string): Promise<number | null> {
    const entry = this.userRevokedBefore.get(userId);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.userRevokedBefore.delete(userId);
      return null;
    }
    return entry.cutoff;
  }

  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    if (windowSeconds <= 0) {
      return {
        allowed: maxRequests > 0,
        remaining: Math.max(0, maxRequests),
        retryAfterSeconds: 0,
      };
    }

    const now = Date.now();
    const window = Math.max(1, Math.ceil(windowSeconds));
    let entry = this.rateLimits.get(key);

    if (!entry || entry.expiresAt <= now) {
      entry = { count: 1, expiresAt: now + window * 1000 };
      this.rateLimits.set(key, entry);
    } else {
      entry.count += 1;
    }

    const ttl = Math.max(1, Math.ceil((entry.expiresAt - now) / 1000));
    const allowed = entry.count <= maxRequests;

    return {
      allowed,
      remaining: Math.max(0, maxRequests - entry.count),
      retryAfterSeconds: allowed ? 0 : ttl,
    };
  }

  async publishEvent(
    channel: RuntimeEventChannel,
    event: Record<string, unknown>,
  ): Promise<void> {
    const envelope = parseEnvelope(
      JSON.stringify({
        ...event,
        originWorkerId: this.workerId,
      }),
    );
    if (!envelope || envelope.originWorkerId === this.workerId) return;

    const listeners = this.handlers.get(channel);
    if (!listeners || listeners.size === 0) return;

    for (const handler of listeners) {
      try {
        handler(envelope);
      } catch (err) {
        console.error(
          `[InMemoryRuntime:${this.workerId}] event handler error on ${channel}:`,
          err,
        );
      }
    }
  }

  async subscribeEvents(
    channel: RuntimeEventChannel,
    handler: (event: Record<string, unknown>) => void,
  ): Promise<() => void> {
    let listeners = this.handlers.get(channel);
    if (!listeners) {
      listeners = new Set();
      this.handlers.set(channel, listeners);
    }
    listeners.add(handler);

    return () => {
      const current = this.handlers.get(channel);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.handlers.delete(channel);
      }
    };
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.sweepTimer);
    this.kv.clear();
    this.bannedUsers.clear();
    this.rateLimits.clear();
    this.handlers.clear();
  }
}

export function createRuntimeCacheAndBus(
  options?: CreateRuntimeCacheAndBusOptions,
): RuntimeCacheAndBus {
  const redisUrl = options?.redisUrl?.trim();
  const strictProduction = options?.strictProduction ?? false;
  const workerId = generateWorkerId(options?.workerId);

  if (strictProduction && !redisUrl) {
    throw new Error(
      'REDIS_URL is required when running in strict production VPS mode.',
    );
  }

  if (redisUrl) {
    return new RedisCacheAndBus(redisUrl, workerId);
  }

  return new InMemoryCacheAndBus(workerId);
}
