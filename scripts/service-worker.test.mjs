import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

const source = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

function worker(cacheKeys = []) {
  const handlers = {};
  const deleted = [];
  let navigations = 0;
  const self = {
    location: { origin: 'https://school.test' },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting() {},
    clients: {
      claim: async () => {},
      matchAll: async () => [{ url: 'https://school.test/#/exam', navigate: async () => { navigations++; } }],
    },
  };
  vm.runInNewContext(source, {
    self, URL, Response,
    caches: {
      keys: async () => cacheKeys,
      delete: async (key) => { deleted.push(key); return true; },
    },
  });
  return { handlers, deleted, get navigations() { return navigations; } };
}

test('PWA upgrades remove only this app’s old caches and preserve unrelated caches', async () => {
  const currentCache = source.match(/const CACHE_NAME = '([^']+)';/)[1];
  const app = worker(['unrelated-app-v1', currentCache, 'deep_learning_thpt_v1', 'g10_universe_v3_offline']);
  let completed;
  app.handlers.activate({ waitUntil: (promise) => { completed = promise; } });
  await completed;
  assert.deepEqual(app.deleted.sort(), ['deep_learning_thpt_v1', 'g10_universe_v3_offline']);
});

test('PWA upgrades do not reload an open exam or discard unsaved work', async () => {
  const app = worker(['deep_learning_thpt_v1']);
  let completed;
  app.handlers.activate({ waitUntil: (promise) => { completed = promise; } });
  await completed;
  assert.equal(app.navigations, 0);
});

test('PWA never intercepts backend, source, or non-GET requests', () => {
  const app = worker();
  for (const pathname of ['/api/auth/me', '/auth/google/callback', '/cdn-cgi/challenge-platform/test', '/src/main.tsx', '/@vite/client', '/node_modules/react/index.js', '/sw.js']) {
    app.handlers.fetch({ request: { method: 'GET', url: `https://school.test${pathname}` }, respondWith() { assert.fail(pathname); } });
  }
  app.handlers.fetch({ request: { method: 'GET', url: 'https://challenges.cloudflare.com/turnstile/v0/api.js' }, respondWith() { assert.fail('Turnstile intercepted'); } });
  app.handlers.fetch({ request: { method: 'POST' }, respondWith() { assert.fail('POST intercepted'); } });
});

test('PWA serves /labs/python/library-policy.json network-first and bypasses ?v= cache-buster', async () => {
  const sourceNow = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  const handlers = {};
  let fetchCalled = 0;
  let cacheMatched = 0;
  const self = {
    location: { origin: 'https://school.test' },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting() {},
    clients: { claim: async () => {}, matchAll: async () => [] },
  };
  vm.runInNewContext(sourceNow, {
    self,
    URL,
    Response,
    fetch: async () => { fetchCalled++; return { ok: true, clone: () => ({}) }; },
    caches: {
      open: async () => ({ put: async () => {} }),
      match: async () => { cacheMatched++; return undefined; },
    },
  });
  let responded;
  handlers.fetch({
    request: { method: 'GET', url: 'https://school.test/labs/python/library-policy.json', headers: { get: () => null } },
    respondWith(p) { responded = p; },
  });
  await responded;
  assert.equal(fetchCalled, 1);
  assert.equal(cacheMatched, 0);
  handlers.fetch({
    request: { method: 'GET', url: 'https://school.test/labs/python/library-policy.json?v=2', headers: { get: () => null } },
    respondWith() { assert.fail('?v=2 should bypass SW'); },
  });
});
