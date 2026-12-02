import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServerInstance } from '../../server';
import { createTurnstileProtection, readTurnstileConfig, type TurnstileConfig } from './turnstile';
import { InMemoryCacheAndBus, type RateLimitResult } from '../storage/redisRuntime';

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

async function publicConfigFixture(t: Context) {
  const settings = {
    TURNSTILE_SITE_KEY: config.siteKey,
    TURNSTILE_SECRET_KEY: config.secretKey,
    TURNSTILE_ALLOWED_HOSTNAMES: config.hostnames.join(','),
  };
  const previous = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'turnstile-public-config-'));
  const runtimeBus = new InMemoryCacheAndBus('turnstile-public-config-test');
  let instance: Awaited<ReturnType<typeof createServerInstance>> | undefined;
  t.after(async () => {
    try {
      if (instance) {
        await new Promise<void>(resolve => instance!.wss.close(() => resolve()));
        instance.httpServer.closeAllConnections();
        await new Promise<void>(resolve => instance!.httpServer.close(() => resolve()));
        await instance.storageAdapter.close();
      }
    } finally {
      await runtimeBus.close();
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
  Object.assign(process.env, settings);
  instance = await createServerInstance({
    vaultFilePath: path.join(directory, 'vault.json'),
    chatDataDir: path.join(directory, 'chat'),
    attachFrontend: false,
    port: 0,
    runtimeBus,
  });
  await new Promise<void>(resolve => instance!.httpServer.listen(0, '127.0.0.1', resolve));
  const address = instance.httpServer.address();
  assert.ok(address && typeof address === 'object');
  return { base: `http://127.0.0.1:${address.port}`, runtimeBus };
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

test('public config stays responsive during a stalled rate limiter while auth keeps its rate and Turnstile gates', async t => {
  const { base, runtimeBus } = await publicConfigFixture(t);
  let calls = 0;
  let releaseGate!: (result: RateLimitResult) => void;
  let enterGate!: () => void;
  const gate = new Promise<RateLimitResult>(resolve => { releaseGate = resolve; });
  const entered = new Promise<void>(resolve => { enterGate = resolve; });
  runtimeBus.checkRateLimit = async () => {
    calls++;
    enterGate();
    return gate;
  };

  try {
    const configResponse = await fetch(base + '/api/security/turnstile', { signal: AbortSignal.timeout(2000) });
    assert.equal(configResponse.status, 200);
    assert.equal(configResponse.headers.get('cache-control'), 'no-store');
    assert.equal(configResponse.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(await configResponse.json(), { enabled: true, siteKey: config.siteKey });
    assert.equal(calls, 0, 'Public configuration must not depend on Redis rate limiting');

    let authSettled = false;
    const auth = fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(5000),
    }).then(response => { authSettled = true; return response; });
    await Promise.race([
      entered,
      auth.then(() => { throw new Error('Auth responded before reaching its rate gate'); }),
    ]);
    assert.equal(calls, 1);
    assert.equal(authSettled, false, 'Auth must wait for its existing rate-limit decision');

    const concurrent = await fetch(base + '/api/security/turnstile', {
      headers: { Origin: 'https://deeplearning.ap.vn' },
      signal: AbortSignal.timeout(2000),
    });
    assert.equal(concurrent.status, 200);
    assert.equal(concurrent.headers.get('cache-control'), 'no-store');
    assert.equal(concurrent.headers.get('access-control-allow-origin'), 'https://deeplearning.ap.vn');
    assert.equal(concurrent.headers.get('access-control-allow-credentials'), 'true');
    assert.ok(concurrent.headers.get('vary')?.includes('Origin'));
    assert.deepEqual(await concurrent.json(), { enabled: true, siteKey: config.siteKey });

    const deniedOrigin = await fetch(base + '/api/security/turnstile', {
      headers: { Origin: 'https://evil.example' },
      signal: AbortSignal.timeout(2000),
    });
    assert.equal(deniedOrigin.status, 403);
    assert.equal(deniedOrigin.headers.get('access-control-allow-origin'), null);
    assert.equal((await deniedOrigin.text()).includes(config.secretKey), false);
    assert.equal(calls, 1, 'Neither public nor rejected-origin configuration reads may enter the rate gate');
    assert.equal(authSettled, false);

    releaseGate({ allowed: true, remaining: 179, retryAfterSeconds: 0 });
    const deniedAuth = await auth;
    assert.equal(deniedAuth.status, 403);
    assert.equal((await deniedAuth.json()).code, 'TURNSTILE_REQUIRED');
    assert.equal(deniedAuth.headers.get('set-cookie'), null);
  } finally {
    releaseGate({ allowed: true, remaining: 179, retryAfterSeconds: 0 });
  }
});

test('public config survives a failed rate limiter while auth still fails closed', async t => {
  const { base, runtimeBus } = await publicConfigFixture(t);
  let calls = 0;
  runtimeBus.checkRateLimit = async () => {
    calls++;
    throw new Error('Simulated Redis outage');
  };

  const response = await fetch(base + '/api/security/turnstile', { signal: AbortSignal.timeout(2000) });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { enabled: true, siteKey: config.siteKey });
  assert.equal(calls, 0);

  const deniedOrigin = await fetch(base + '/api/security/turnstile', {
    headers: { Origin: 'https://ap.vn.evil.example' },
    signal: AbortSignal.timeout(2000),
  });
  assert.equal(deniedOrigin.status, 403);
  assert.equal(deniedOrigin.headers.get('access-control-allow-origin'), null);
  await deniedOrigin.arrayBuffer();
  assert.equal(calls, 0);

  const deniedAuth = await fetch(base + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    signal: AbortSignal.timeout(2000),
  });
  assert.equal(deniedAuth.status, 503);
  assert.equal(calls, 1);
  assert.equal(deniedAuth.headers.get('set-cookie'), null);
  assert.equal((await deniedAuth.text()).includes('Simulated Redis outage'), false);
});
