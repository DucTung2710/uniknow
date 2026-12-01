import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServerInstance } from '../../server';
import { createTurnstileProtection, readTurnstileConfig, type TurnstileConfig } from './turnstile';

const config: TurnstileConfig = { siteKey: 'public-site-key', secretKey: 'server-secret', hostnames: ['school.example'] };
type Context = { after(fn: () => void | Promise<void>): void };
async function fixture(t: Context, verify: typeof fetch, active: TurnstileConfig | null = config) {
  const app = express();
  app.use(express.json());
  app.use(createTurnstileProtection(active, verify));
  app.use((_req, res) => { res.json({ reachedHandler: true }); });
  const server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  t.after(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); });
  return (url: string, token?: unknown, method = 'POST') => fetch(`http://127.0.0.1:${address.port}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.88' },
    body: method === 'POST' ? JSON.stringify({ identifier: 'student', password: 'password', turnstileToken: token }) : undefined,
  });
}

test('Turnstile is optional only when all settings are absent; partial or wildcard configuration fails startup', () => {
  assert.equal(readTurnstileConfig({}), null);
  const env = { TURNSTILE_SITE_KEY: 'public', TURNSTILE_SECRET_KEY: 'secret', TURNSTILE_ALLOWED_HOSTNAMES: 'School.Example, other.example' };
  assert.deepEqual(readTurnstileConfig(env)?.hostnames, ['school.example', 'other.example']);
  for (const key of Object.keys(env)) assert.throws(() => readTurnstileConfig({ ...env, [key]: '' }));
  for (const host of ['*.example', 'https://school.example', 'school.example/path', 'school.example:443', 'school..example']) {
    assert.throws(() => readTurnstileConfig({ ...env, TURNSTILE_ALLOWED_HOSTNAMES: host }));
  }
});

test('missing, malformed and oversized tokens never reach Cloudflare or authentication handlers across aliases', async t => {
  const request = await fixture(t, (async () => { assert.fail('Siteverify should not be called'); }) as typeof fetch);
  for (const endpoint of ['login', 'register', 'register-teacher', 'forgot-password', 'reset-password']) {
    for (const prefix of ['/api/auth/', '/auth/']) {
      for (const token of [undefined, '', ' ', 42, {}, ['token'], 'x'.repeat(2049)]) {
        const response = await request(prefix + endpoint, token);
        assert.equal(response.status, 403, prefix + endpoint);
        assert.equal((await response.json()).code, 'TURNSTILE_REQUIRED');
      }
    }
  }
  assert.equal((await request('/API/AUTH/LOGIN/')).status, 403);
});

test('Siteverify receives server secret and trusted socket IP; matching hostname and action allow the request', async t => {
  let action = 'login';
  const request = await fixture(t, (async (input, init) => {
    assert.equal(input, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(init?.body)), { secret: 'server-secret', response: 'valid-token', remoteip: '127.0.0.1' });
    assert.ok(init?.signal instanceof AbortSignal);
    return Response.json({ success: true, hostname: 'school.example', action });
  }) as typeof fetch);
  for (const endpoint of ['login', 'register', 'register-teacher', 'forgot-password', 'reset-password']) {
    action = endpoint.replaceAll('-', '_');
    for (const prefix of ['/api/auth/', '/auth/']) {
      const response = await request(prefix + endpoint, 'valid-token');
      assert.equal(response.status, 200);
      assert.equal((await response.json()).reachedHandler, true);
    }
  }
});

test('forged, expired, reused, wrong-host and wrong-action proofs cannot pass authentication', async t => {
  let result: unknown;
  const request = await fixture(t, (async () => Response.json(result)) as typeof fetch);
  for (const outcome of [
    { success: false, 'error-codes': ['invalid-input-response'] },
    { success: false, 'error-codes': ['timeout-or-duplicate'] },
    { success: true, hostname: 'evil.example', action: 'login' },
    { success: true, hostname: 'school.example.evil', action: 'login' },
    { success: true, hostname: 'school.example', action: 'register' },
    { success: 'true', hostname: 'school.example', action: 'login' },
    { success: true },
  ]) {
    result = outcome;
    const response = await request('/api/auth/login', 'untrusted-token');
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, 'TURNSTILE_FAILED');
  }
});

test('upstream failures, bad configuration and timeouts fail closed without exposing the secret', async t => {
  let outcome = 0;
  const request = await fixture(t, (async () => {
    if (outcome === 0) throw new Error('network failure with server-secret');
    if (outcome === 1) throw new DOMException('timeout', 'TimeoutError');
    if (outcome === 2) return new Response('unavailable', { status: 503 });
    if (outcome === 3) return new Response('not json');
    return Response.json({ success: false, 'error-codes': [outcome === 4 ? 'invalid-input-secret' : 'internal-error'] });
  }) as typeof fetch);
  for (outcome = 0; outcome < 6; outcome++) {
    const response = await request('/api/auth/login', 'token');
    assert.equal(response.status, 503);
    const body = await response.text();
    assert.ok(body.includes('TURNSTILE_UNAVAILABLE'));
    assert.equal(body.includes('server-secret'), false);
  }
});

test('Google OAuth callbacks, session hydration, health checks and unrelated APIs remain outside the challenge', async t => {
  const request = await fixture(t, (async () => { assert.fail('Unrelated routes must not call Siteverify'); }) as typeof fetch);
  for (const url of ['/api/auth/google/exchange', '/api/auth/logout', '/api/classes/join', '/api/admin/users/id/reset-password']) {
    assert.equal((await request(url)).status, 200);
  }
  for (const url of ['/api/system/health', '/api/auth/me', '/api/auth/google/callback', '/api/auth/google/start']) {
    assert.equal((await request(url, undefined, 'GET')).status, 200);
  }
  const disabledRequest = await fixture(t, (async () => { assert.fail('Disabled protection must not call Siteverify'); }) as typeof fetch, null);
  assert.equal((await disabledRequest('/api/auth/login')).status, 200);
});

test('real app exposes only the public site key and guards auth routes before issuing a session', async t => {
  const settings = { TURNSTILE_SITE_KEY: config.siteKey, TURNSTILE_SECRET_KEY: config.secretKey, TURNSTILE_ALLOWED_HOSTNAMES: config.hostnames.join(',') };
  const previous = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => { for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'turnstile-integration-'));
  const app = await createServerInstance({ vaultFilePath: path.join(directory, 'vault.json'), attachFrontend: false, port: 0 });
  await new Promise<void>(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise<void>(resolve => app.wss.close(() => resolve()));
    app.httpServer.closeAllConnections();
    await new Promise<void>(resolve => app.httpServer.close(() => resolve()));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const address = app.httpServer.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  const response = await fetch(base + '/api/security/turnstile');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { enabled: true, siteKey: 'public-site-key' });
  for (const url of ['/api/auth/login', '/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/auth/register-teacher']) {
    const denied = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get('set-cookie'), null);
  }
  assert.equal((await fetch(base + '/api/system/health')).status, 200);
});
