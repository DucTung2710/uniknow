import fs from 'fs';
import os from 'os';
import path from 'path';
import type { StorageAdapter } from '../storage/StorageAdapter';
import type { RuntimeCacheAndBus } from '../storage/redisRuntime';
import { isSmtpConfigured, sendSystemEmail } from './mailer';

export interface SystemOpsMetrics {
  ok: boolean;
  uptimeSeconds: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  memoryPercent: number;
  diskUsedPercent: number | null;
  diskFreeGb: number | null;
  http5xxLastHour: number;
  dbOk: boolean;
  cacheOk: boolean;
  smtpConfigured: boolean;
  r2Configured: boolean;
  lastBackupFile: string | null;
  lastAlertAt: string | null;
}

export interface GetSystemOpsMetricsInput {
  storageAdapter?: Pick<StorageAdapter, 'ping'>;
  runtimeBus?: Pick<RuntimeCacheAndBus, 'ping'>;
  dataDir?: string;
  startTimeMs?: number;
  http5xxTimestampsMs?: number[];
  lastAlertAtMs?: number | null;
}

export interface HealthMonitorOptions {
  storageAdapter?: Pick<StorageAdapter, 'ping'>;
  runtimeBus?: Pick<RuntimeCacheAndBus, 'ping'>;
  dataDir?: string;
  chatUploadsDir?: string;
  checkIntervalMs?: number;
  uploadCleanupIntervalMs?: number;
  alertCooldownMs?: number;
}

export interface HealthMonitor {
  recordHttp5xx(nowMs?: number): void;
  getHttp5xxLastHour(nowMs?: number): number;
  getMetrics(): Promise<SystemOpsMetrics>;
  runWatchdogCheck(): Promise<{ alerted: boolean; metrics: SystemOpsMetrics }>;
  stop(): void;
}

const ONE_HOUR_MS = 3_600_000;
const DEFAULT_ALERT_COOLDOWN_MS = 30 * 60 * 1000;
const DEFAULT_WATCHDOG_INTERVAL_MS = 60_000;
const DEFAULT_UPLOAD_CLEANUP_INTERVAL_MS = 12 * 3_600_000;

const sharedStartTimeMs = Date.now();
const sharedHttp5xxTimestamps: number[] = [];
let sharedLastAlertAtMs: number | null = null;

function pruneRollingHour(timestamps: number[], nowMs: number): number {
  const cutoff = nowMs - ONE_HOUR_MS;
  while (timestamps.length > 0 && timestamps[0] < cutoff) {
    timestamps.shift();
  }
  return timestamps.length;
}

function readDiskMetrics(targetDir: string): {
  diskUsedPercent: number | null;
  diskFreeGb: number | null;
} {
  try {
    const checkPath = fs.existsSync(targetDir) ? targetDir : process.cwd();
    const stat = fs.statfsSync(checkPath);
    const blockSize = Number(stat.bsize);
    const totalBlocks = Number(stat.blocks);
    const availBlocks = Number(stat.bavail ?? stat.bfree);
    const totalBytes = totalBlocks * blockSize;
    const freeBytes = availBlocks * blockSize;

    if (!Number.isFinite(totalBytes) || totalBytes <= 0 || !Number.isFinite(freeBytes)) {
      return { diskUsedPercent: null, diskFreeGb: null };
    }

    const clampedFree = Math.max(0, Math.min(totalBytes, freeBytes));
    const usedBytes = totalBytes - clampedFree;
    const diskUsedPercent = Math.round((usedBytes / totalBytes) * 1000) / 10;
    const diskFreeGb = Math.round((clampedFree / 1024 ** 3) * 10) / 10;
    return { diskUsedPercent, diskFreeGb };
  } catch {
    return { diskUsedPercent: null, diskFreeGb: null };
  }
}

function findLatestBackupFile(dataDir: string): string | null {
  const candidateDirs = [
    process.env.BACKUP_DIR?.trim(),
    '/backups',
    path.join(dataDir, 'backups'),
  ].filter((d): d is string => Boolean(d));

  let newestName: string | null = null;
  let newestMtimeMs = -1;

  for (const dir of candidateDirs) {
    try {
      if (!fs.existsSync(dir)) continue;
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || entry.name.startsWith('.') || entry.name.endsWith('.tmp')) {
          continue;
        }
        const stat = fs.statSync(path.join(dir, entry.name));
        if (stat.mtimeMs > newestMtimeMs) {
          newestMtimeMs = stat.mtimeMs;
          newestName = entry.name;
        }
      }
    } catch {
      // Ignore unreadable backup dirs
    }
  }

  return newestName;
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ENDPOINT?.trim() &&
      process.env.R2_BUCKET?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim()
  );
}

export async function getSystemOpsMetrics(
  input: GetSystemOpsMetricsInput
): Promise<SystemOpsMetrics> {
  const nowMs = Date.now();
  const startMs = input.startTimeMs ?? sharedStartTimeMs;
  const timestamps = input.http5xxTimestampsMs ?? sharedHttp5xxTimestamps;
  const lastAlertMs =
    input.lastAlertAtMs !== undefined ? input.lastAlertAtMs : sharedLastAlertAtMs;
  const resolvedDataDir = input.dataDir || path.resolve(process.cwd(), 'data');

  const [dbOk, cacheOk] = await Promise.all([
    input.storageAdapter ? input.storageAdapter.ping().catch(() => false) : Promise.resolve(true),
    input.runtimeBus ? input.runtimeBus.ping().catch(() => false) : Promise.resolve(true),
  ]);

  const totalMemBytes = Math.max(1, os.totalmem());
  const freeMemBytes = Math.max(0, Math.min(totalMemBytes, os.freemem()));
  const usedMemBytes = totalMemBytes - freeMemBytes;

  const memoryTotalMb = Math.round(totalMemBytes / (1024 * 1024));
  const memoryUsedMb = Math.round(usedMemBytes / (1024 * 1024));
  const memoryPercent = Math.round((usedMemBytes / totalMemBytes) * 1000) / 10;

  const { diskUsedPercent, diskFreeGb } = readDiskMetrics(resolvedDataDir);
  const http5xxLastHour = pruneRollingHour(timestamps, nowMs);

  return {
    ok: Boolean(dbOk && cacheOk),
    uptimeSeconds: Math.max(0, Math.floor((nowMs - startMs) / 1000)),
    memoryUsedMb,
    memoryTotalMb,
    memoryPercent,
    diskUsedPercent,
    diskFreeGb,
    http5xxLastHour,
    dbOk,
    cacheOk,
    smtpConfigured: isSmtpConfigured(),
    r2Configured: isR2Configured(),
    lastBackupFile: findLatestBackupFile(resolvedDataDir),
    lastAlertAt: lastAlertMs !== null ? new Date(lastAlertMs).toISOString() : null,
  };
}

export function pruneOldChatUploads(
  uploadsDir: string,
  maxAgeDays = 180
): { deletedCount: number } {
  if (!uploadsDir || !fs.existsSync(uploadsDir)) {
    return { deletedCount: 0 };
  }

  // Safety guard: never touch answer-pdfs or teacher classroom learningMaterials
  const normalized = path.resolve(uploadsDir).replace(/\\/g, '/').toLowerCase();
  if (normalized.includes('answer-pdfs') || normalized.includes('learningmaterials')) {
    return { deletedCount: 0 };
  }

  const cutoffMs = Date.now() - Math.max(1, maxAgeDays) * 86_400_000;
  let deletedCount = 0;

  try {
    const entries = fs.readdirSync(uploadsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || entry.name === '.gitkeep') continue;
      const fullPath = path.join(uploadsDir, entry.name);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.mtimeMs < cutoffMs) {
          fs.unlinkSync(fullPath);
          deletedCount++;
        }
      } catch {
        // Ignore concurrent deletion
      }
    }
  } catch {
    return { deletedCount };
  }

  return { deletedCount };
}

export function createHealthMonitor(options: HealthMonitorOptions): HealthMonitor {
  const startTimeMs = Date.now();
  const http5xxTimestampsMs: number[] = [];
  let lastAlertAtMs: number | null = null;
  let stopped = false;

  const dataDir = options.dataDir || path.resolve(process.cwd(), 'data');
  const chatUploadsDir = options.chatUploadsDir || path.join(dataDir, 'chat', 'uploads');
  const cooldownMs = options.alertCooldownMs ?? DEFAULT_ALERT_COOLDOWN_MS;
  const checkIntervalMs = options.checkIntervalMs ?? DEFAULT_WATCHDOG_INTERVAL_MS;
  const cleanupIntervalMs =
    options.uploadCleanupIntervalMs ?? DEFAULT_UPLOAD_CLEANUP_INTERVAL_MS;

  const recordHttp5xx = (nowMs: number = Date.now()): void => {
    http5xxTimestampsMs.push(nowMs);
    pruneRollingHour(http5xxTimestampsMs, nowMs);
    sharedHttp5xxTimestamps.push(nowMs);
    pruneRollingHour(sharedHttp5xxTimestamps, nowMs);
  };

  const getHttp5xxLastHour = (nowMs: number = Date.now()): number =>
    pruneRollingHour(http5xxTimestampsMs, nowMs);

  const getMetrics = (): Promise<SystemOpsMetrics> =>
    getSystemOpsMetrics({
      storageAdapter: options.storageAdapter,
      runtimeBus: options.runtimeBus,
      dataDir,
      startTimeMs,
      http5xxTimestampsMs,
      lastAlertAtMs,
    });

  const runWatchdogCheck = async (): Promise<{
    alerted: boolean;
    metrics: SystemOpsMetrics;
  }> => {
    const metrics = await getMetrics();
    if (stopped) return { alerted: false, metrics };

    const breaches: string[] = [];
    if (!metrics.dbOk) breaches.push('PostgreSQL / Storage ping thất bại');
    if (!metrics.cacheOk) breaches.push('Redis / RuntimeBus ping thất bại');
    if (metrics.memoryPercent > 85) {
      breaches.push(`RAM vượt ngưỡng (${metrics.memoryPercent}% > 85%)`);
    }
    if (metrics.diskUsedPercent !== null && metrics.diskUsedPercent > 85) {
      breaches.push(`Ổ cứng vượt ngưỡng (${metrics.diskUsedPercent}% > 85%)`);
    }
    if (metrics.http5xxLastHour >= 20) {
      breaches.push(`Lỗi HTTP 5xx tăng đột biến (${metrics.http5xxLastHour} lỗi / 1 giờ)`);
    }

    if (breaches.length === 0) {
      return { alerted: false, metrics };
    }

    const nowMs = Date.now();
    if (lastAlertAtMs !== null && nowMs - lastAlertAtMs < cooldownMs) {
      return { alerted: false, metrics };
    }

    const recipient =
      process.env.ALERT_EMAIL_TO?.trim() || process.env.SMTP_USER?.trim() || '';
    lastAlertAtMs = nowMs;
    sharedLastAlertAtMs = nowMs;

    if (recipient) {
      await sendSystemEmail({
        to: recipient,
        subject: `[CẢNH BÁO VPS 24/7] UniKnow phát hiện ${breaches.length} sự cố vận hành`,
        text: [
          'Hệ thống Giám sát Vận hành 24/7 (UniKnow Watchdog) vừa ghi nhận cảnh báo:',
          '',
          ...breaches.map((b, idx) => `${idx + 1}. ${b}`),
          '',
          `Thời điểm: ${new Date(nowMs).toISOString()}`,
          `Uptime: ${metrics.uptimeSeconds}s | RAM: ${metrics.memoryUsedMb}/${metrics.memoryTotalMb} MB (${metrics.memoryPercent}%) | Disk: ${metrics.diskUsedPercent ?? 'N/A'}%`,
        ].join('\n'),
      });
    }

    const updatedMetrics = await getMetrics();
    return { alerted: true, metrics: updatedMetrics };
  };

  const watchdogTimer = setInterval(() => {
    void runWatchdogCheck().catch(() => {});
  }, checkIntervalMs);
  watchdogTimer.unref?.();

  const cleanupTimer = setInterval(() => {
    if (!stopped) {
      pruneOldChatUploads(chatUploadsDir, 180);
    }
  }, cleanupIntervalMs);
  cleanupTimer.unref?.();

  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    clearInterval(watchdogTimer);
    clearInterval(cleanupTimer);
  };

  return {
    recordHttp5xx,
    getHttp5xxLastHour,
    getMetrics,
    runWatchdogCheck,
    stop,
  };
}
