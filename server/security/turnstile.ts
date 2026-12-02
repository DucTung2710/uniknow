import type { Express, RequestHandler } from 'express';
import { isAllowedOrigin } from './httpSecurity';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const AUTH_PATH = /^\/(?:api\/)?auth\/(login|register|register-teacher|forgot-password|reset-password)\/?$/i;

export interface TurnstileConfig {
  siteKey: string;
  secretKey: string;
  hostnames: string[];
}

export function readTurnstileConfig(env: NodeJS.ProcessEnv = process.env): TurnstileConfig | null {
  const siteKey = (env.TURNSTILE_SITE_KEY || '').trim();
  const secretKey = (env.TURNSTILE_SECRET_KEY || '').trim();
  const hostnames = (env.TURNSTILE_ALLOWED_HOSTNAMES || '').split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
  if (!siteKey && !secretKey && !hostnames.length) return null;
  if (!siteKey || !secretKey || !hostnames.length || hostnames.some(host =>
    host.length > 253 || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host) || host.includes('..')
  )) {
    throw new Error('Cloudflare Turnstile requires TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY and exact TURNSTILE_ALLOWED_HOSTNAMES (without scheme or path).');
  }
  return { siteKey, secretKey, hostnames };
}

export function createTurnstileProtection(config: TurnstileConfig | null, verifyFetch: typeof fetch = fetch): RequestHandler {
  return async (req, res, next) => {
    const match = AUTH_PATH.exec(req.path);
    if (!config || req.method !== 'POST' || !match) { next(); return; }
    const token: unknown = req.body?.turnstileToken;
    if (typeof token !== 'string' || !token.trim() || token.length > 2048) {
      res.status(403).json({ code: 'TURNSTILE_REQUIRED', error: 'Vui lòng hoàn tất xác minh Cloudflare trước khi tiếp tục.' });
      return;
    }
    try {
      // Do not trust CF-Connecting-IP here: only Caddy resolves trusted proxy headers.
      const response = await verifyFetch(SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: config.secretKey, response: token, remoteip: req.ip }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Siteverify unavailable');
      const result = await response.json() as { success?: boolean; hostname?: string; action?: string; 'error-codes'?: string[] };
      const errors = result?.['error-codes'];
      if (errors?.some(code => ['internal-error', 'missing-input-secret', 'invalid-input-secret', 'bad-request'].includes(code))) {
        throw new Error('Siteverify configuration or upstream failure');
      }
      if (result?.success !== true || !config.hostnames.includes(result.hostname?.toLowerCase() || '') || result.action !== match[1].toLowerCase().replaceAll('-', '_')) {
        res.status(403).json({ code: 'TURNSTILE_FAILED', error: 'Xác minh Cloudflare không hợp lệ hoặc đã hết hạn. Vui lòng xác minh lại.' });
        return;
      }
      delete req.body.turnstileToken;
      next();
    } catch {
      // An outage must never silently disable authentication protection.
      res.status(503).json({ code: 'TURNSTILE_UNAVAILABLE', error: 'Tạm thời không kết nối được Cloudflare. Vui lòng thử lại sau.' });
    }
  };
}

// Public, static configuration must not wait for Redis or other request quotas.
// Keep the auth guard below the JSON parser and rate limiter when mounting it.
export function mountTurnstileConfigRoute(app: Express, config: TurnstileConfig | null): void {
  app.get('/api/security/turnstile', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.vary('Origin');
    const origin = req.get('origin');
    if (origin && !isAllowedOrigin(origin)) {
      res.status(403).json({ error: 'Origin không được phép.' });
      return;
    }
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    res.json({ enabled: config !== null, siteKey: config?.siteKey || '' });
  });
}

export function mountTurnstileProtection(app: Express, config: TurnstileConfig | null): void {
  app.use(createTurnstileProtection(config));
}
