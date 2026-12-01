import type { IncomingHttpHeaders } from 'node:http';

export const SESSION_COOKIE_NAME = 'uniknow_session';

export function parseCookies(raw?: string): Record<string, string> {
  const result: Record<string, string> = Object.create(null);
  for (const item of (raw || '').split(';')) {
    const index = item.indexOf('=');
    if (index < 1) continue;
    const key = item.slice(0, index).trim();
    const value = item.slice(index + 1).trim();
    try { result[key] = decodeURIComponent(value); }
    catch { result[key] = value; }
  }
  return result;
}

export function readSessionToken(headers: IncomingHttpHeaders): string | undefined {
  const bearer = typeof headers.authorization === 'string'
    ? /^Bearer ([^\s]+)$/i.exec(headers.authorization)?.[1] : undefined;
  return bearer || parseCookies(headers.cookie)[SESSION_COOKIE_NAME] || undefined;
}

export function secureCookie(https: boolean): boolean {
  return process.env.NODE_ENV === 'production' || https;
}

export function matchesOAuthState(query: unknown, cookie: unknown): boolean {
  return typeof query === 'string' && typeof cookie === 'string' &&
    /^[a-f0-9]{48}$/.test(query) && query === cookie;
}
