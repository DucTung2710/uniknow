import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTurnstileConfigLoader, getTurnstileWidgetError } from './turnstileClient';
import { getCanonicalAppUrl } from './canonicalAppUrl';

test('concurrent forms share an in-flight config request and a later retry reads fresh config', async () => {
  let calls = 0;
  let finish!: (response: Response) => void;
  const load = createTurnstileConfigLoader((async (_url, options) => {
    calls++;
    assert.equal(options?.cache, 'no-store');
    assert.equal(options?.credentials, 'same-origin');
    assert.ok(options?.signal instanceof AbortSignal);
    return new Promise<Response>(resolve => { finish = resolve; });
  }) as typeof fetch);
  const first = load();
  const second = load();
  assert.equal(first, second);
  assert.equal(calls, 1);
  finish(Response.json({ enabled: false, siteKey: '' }));
  assert.deepEqual(await first, { enabled: false, siteKey: '' });
  const next = load();
  assert.equal(calls, 2);
  finish(Response.json({ enabled: true, siteKey: 'public-key' }));
  assert.deepEqual(await next, { enabled: true, siteKey: 'public-key' });
});

test('config retries one network or transient gateway failure and then recovers', async () => {
  for (const failure of ['network', 502, 503, 504]) {
    let calls = 0;
    const load = createTurnstileConfigLoader((async () => {
      if (++calls === 1) {
        if (failure === 'network') throw new TypeError('Failed to fetch');
        return new Response('', { status: failure as number });
      }
      return Response.json({ enabled: true, siteKey: 'public' });
    }) as typeof fetch, 100, 0);
    assert.equal((await load()).enabled, true);
    assert.equal(calls, 2);
  }
});

test('config deadline errors identify the application server, not Cloudflare, and allow a fresh retry', async () => {
  let slow = true;
  let calls = 0;
  const load = createTurnstileConfigLoader((async (_url, options) => {
    calls++;
    if (!slow) return Response.json({ enabled: true, siteKey: 'public' });
    return new Promise<Response>((_resolve, reject) => {
      options?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
    });
  }) as typeof fetch, 5, 0);
  await assert.rejects(load(), error => {
    assert.match((error as Error).message, /Máy chủ.*quá chậm/);
    assert.doesNotMatch((error as Error).message, /Cloudflare/);
    return true;
  });
  assert.equal(calls, 2);
  slow = false;
  assert.equal((await load()).enabled, true);
  assert.equal(calls, 3);
});

test('config does not retry authorization, not-found or quota failures', async () => {
  for (const status of [400, 401, 403, 404, 429]) {
    let calls = 0;
    const load = createTurnstileConfigLoader((async () => { calls++; return new Response('', { status }); }) as typeof fetch, 100, 0);
    await assert.rejects(load(), new RegExp(`HTTP ${status}`));
    assert.equal(calls, 1);
  }
});

test('malformed or partial server config never enables an unverified form', async () => {
  for (const config of [null, {}, { enabled: 'false', siteKey: '' }, { enabled: true }, { enabled: true, siteKey: '' }, { enabled: true, siteKey: ' ' }, { enabled: true, siteKey: {} }]) {
    const load = createTurnstileConfigLoader((async () => Response.json(config)) as typeof fetch, 100, 0);
    await assert.rejects(load(), /không hợp lệ/);
  }
  const loadHtml = createTurnstileConfigLoader((async () => new Response('<html>proxy fallback</html>')) as typeof fetch, 100, 0);
  await assert.rejects(loadHtml(), /Máy chủ.*không hợp lệ/);
});

test('persistent config network errors stay closed, are bounded and do not poison later retries', async () => {
  let calls = 0;
  const load = createTurnstileConfigLoader((async () => { calls++; throw new TypeError('Failed to fetch'); }) as typeof fetch, 100, 0);
  await assert.rejects(load(), /Không kết nối được máy chủ/);
  assert.equal(calls, 2);
  await assert.rejects(load(), /Không kết nối được máy chủ/);
  assert.equal(calls, 4);
});

test('widget errors explain hostname, key, iframe and timeout failures without echoing arbitrary SDK values', () => {
  assert.match(getTurnstileWidgetError('110200'), /Tên miền/);
  assert.match(getTurnstileWidgetError('110110'), /Site key/);
  assert.match(getTurnstileWidgetError('200500'), /khung xác minh/);
  assert.match(getTurnstileWidgetError('110620'), /Hết thời gian/);
  assert.match(getTurnstileWidgetError('600010'), /Mã 600010/);
  assert.doesNotMatch(getTurnstileWidgetError('unexpected payload'), /unexpected payload/);
});

test('canonical production URLs use HTTPS, remove trailing dots, and preserve route/query/hash', () => {
  assert.equal(getCanonicalAppUrl('http://deeplearning.ap.vn./#/landing'), 'https://deeplearning.ap.vn/#/landing');
  assert.equal(getCanonicalAppUrl('https://deeplearning.ap.vn./auth?next=exam#/auth'), 'https://deeplearning.ap.vn/auth?next=exam#/auth');
  assert.equal(getCanonicalAppUrl('http://deeplearning.ap.vn:3000/?join=123#/auth'), 'https://deeplearning.ap.vn/?join=123#/auth');
});

test('canonical normalization leaves HTTPS, local, staging and unrelated hosts alone', () => {
  for (const url of ['https://deeplearning.ap.vn/#/auth', 'https://deeplearning.ap.vn:8443/#/auth', 'http://localhost:3000/#/auth', 'http://127.0.0.1:3000/#/auth', 'http://staging.ap.vn/#/auth', 'http://deeplearning.ap.vn.evil.test/#/auth', 'ftp://deeplearning.ap.vn/', 'not a url']) {
    assert.equal(getCanonicalAppUrl(url), null, url);
  }
});
