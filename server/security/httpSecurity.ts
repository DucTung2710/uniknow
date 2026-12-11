import type { RequestHandler } from 'express';
import type { RuntimeCacheAndBus } from '../storage/redisRuntime';
import { parseCookies, SESSION_COOKIE_NAME } from '../../src/server/sessionHttp';

const ORIGINS = new Set(['https://deeplearning.ap.vn', 'https://ap.vn']);

export function isAllowedOrigin(origin: string): boolean {
  if (ORIGINS.has(origin)) return true;
  const configured = (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
  try {
    const url = new URL(origin);
    if (url.origin !== origin) return false;
    if (configured.includes(origin) && url.protocol === 'https:') return true;
    return process.env.NODE_ENV !== 'production' && ['http:', 'https:'].includes(url.protocol) &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch { return false; }
}

/** Normalize plain user text. HTML sinks must still escape output, including legacy records. */
export function sanitizeUserText(text: string): string {
  return text.normalize('NFC')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/<(script|iframe|object|embed|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?[a-z!][^>]*>/gi, '');
}

const TEXT_LIMITS: Record<string, number> = {
  fullName: 160, className: 160, schoolName: 240, username: 100, email: 254, identifier: 254,
  title: 500, description: 20000, content: 20000, text: 4000, reason: 1000, studentReason: 8000,
  announcementBanner: 4000, teacherFeedbackComment: 20000, groupTeamName: 80, portfolioOrNote: 8000,
  writtenWorkLatexOrText: 20000, teacherPrivateNote: 8000, password: 1024, tempPassword: 1024,
  newPassword: 1024, code: 256,
};
const EXACT_TEXT = new Set(['password', 'tempPassword', 'newPassword', 'code']);

export const validateUserInput: RequestHandler = (req, res, next) => {
  const visit = (value: unknown, depth = 0): void => {
    if (depth > 20) throw Error('Dữ liệu lồng quá nhiều cấp.');
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      if (value.length > 5000) throw Error('Danh sách quá dài.');
      for (const item of value) visit(item, depth + 1);
      return;
    }
    for (const [key, item] of Object.entries(value)) {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) throw Error('Khóa dữ liệu không hợp lệ.');
      if (Object.hasOwn(TEXT_LIMITS, key) && item !== undefined && item !== null) {
        if (typeof item !== 'string' || item.length > TEXT_LIMITS[key]) throw Error('Trường ' + key + ' không hợp lệ hoặc quá dài.');
        // Credentials and source code must retain their exact bytes.
        if (!EXACT_TEXT.has(key)) (value as Record<string, unknown>)[key] = sanitizeUserText(item);
      } else visit(item, depth + 1);
    }
  };
  try {
    if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
      throw Error('Nội dung JSON phải là một đối tượng.');
    }
    visit(req.body);
    next();
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Dữ liệu không hợp lệ.' });
  }
};

export function httpSecurity(bus: RuntimeCacheAndBus): RequestHandler {
  return async (req, res, next) => {
    const path = req.path.toLowerCase().replace(/\/+$/, '');
    if (!path.startsWith('/api/') && !path.startsWith('/auth/')) { next(); return; }
    try {
      const origin = req.get('origin');
      if (origin && !isAllowedOrigin(origin)) { res.status(403).json({ error: 'Origin không được phép.' }); return; }
      res.vary('Origin');
      res.setHeader('Cache-Control', 'no-store');
      if (origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PATCH,PUT,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With');
      }
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const generalMax = Math.max(
        10,
        Math.min(20000, Number.parseInt(process.env.RATE_LIMIT_GENERAL_MAX || '180', 10) || 180)
      );
      const limit = await bus.checkRateLimit('security:general:' + ip, generalMax, 60);
      res.setHeader('RateLimit-Limit', String(generalMax));
      res.setHeader('RateLimit-Remaining', String(limit.remaining));
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        res.status(429).json({ error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' });
        return;
      }
      if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
      const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      const cookieSession = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
      if (unsafe && !origin && (req.get('sec-fetch-site') === 'cross-site' || (cookieSession && req.get('x-requested-with') !== 'UniKnow'))) {
        res.status(403).json({ error: 'Không xác thực được nguồn yêu cầu (CSRF).' });
        return;
      }
      if (/\/(?:api\/)?auth\/(?:google\/(start|callback|exchange)|callback|register|register-teacher)$/.test(path)) {
        const category = path.endsWith('/callback') ? 'callback' : path.split('/').pop();
        const rate = await bus.checkRateLimit('security:auth:' + category + ':' + ip, Math.max(1, Math.min(10000, Number.parseInt(process.env.RATE_LIMIT_AUTH_MAX || '10', 10) || 10)), 600);
        if (!rate.allowed) {
          res.setHeader('Retry-After', String(rate.retryAfterSeconds));
          res.status(429).json({ error: 'Quá nhiều yêu cầu xác thực. Vui lòng chờ.' });
          return;
        }
      }
      next();
    } catch {
      res.status(503).json({ error: 'Không kiểm tra được giới hạn bảo vệ. Vui lòng thử lại.' });
    }
  };
}

export function sensitiveRateLimit(bus: RuntimeCacheAndBus): RequestHandler {
  return async (req, res, next) => {
    const path = req.originalUrl.split('?')[0].toLowerCase().replace(/\/+$/, '');
    const category = req.method === 'POST' && (
      /\/api\/(?:classes\/join|classes\/[^/]+\/requests|db\/classrooms\/[^/]+\/join)$/.test(path) ? 'join' :
      /\/api\/(?:db\/submissions|exam\/grade-authoritative)$/.test(path) ? 'submit' :
      /\/api\/chat\/(?:rooms\/[^/]+\/)?uploads$/.test(path) ? 'upload' : null);
    if (!category) { next(); return; }
    const user = (req as typeof req & { authUser?: { id: string } }).authUser;
    const uploadUserMax = Math.max(1, Math.min(500, Number.parseInt(process.env.RATE_LIMIT_UPLOAD_MAX || '20', 10) || 20));
    const userMax = category === 'upload' ? uploadUserMax : 10;
    const ipMax = category === 'upload' ? (user ? Math.max(uploadUserMax * 3, 60) : 10) : (user ? 100 : 10);
    try {
      const limits = await Promise.all([
        // Schools often share one public IP. Keep the strict quota per authenticated student.
        bus.checkRateLimit('security:sensitive:' + category + ':ip:' + req.ip, ipMax, 600),
        ...(user ? [bus.checkRateLimit('security:sensitive:' + category + ':user:' + user.id, userMax, 600)] : []),
      ]);
      if (limits.some(limit => !limit.allowed)) {
        res.setHeader('Retry-After', String(Math.max(...limits.map(limit => limit.retryAfterSeconds))));
        res.status(429).json({
          error: category === 'upload'
            ? 'Đã vượt giới hạn tải tệp lên. Vui lòng chờ một lát rồi thử lại.'
            : 'Đã vượt giới hạn 10 yêu cầu / 10 phút.',
        });
        return;
      }
      next();
    } catch {
      res.status(503).json({ error: 'Tạm thời không kiểm tra được giới hạn yêu cầu.' });
    }
  };
}
