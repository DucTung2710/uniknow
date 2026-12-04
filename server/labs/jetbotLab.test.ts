import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { readJetbotLabConfig, jetbotContentSecurityPolicy } from './jetbotConfig';
import { parseRouteFromHash, isProtectedRoute, canAccessRouteForRole } from '../../src/utils/hashRouter';

test('lab route is public for guests and all roles; LMS management stays protected', () => {
  assert.equal(parseRouteFromHash('#/phong-lab'), 'phong-lab');
  assert.equal(isProtectedRoute('phong-lab'), false);
  for (const role of [null, 'STUDENT', 'TEACHER', 'SUPER_ADMIN']) assert.equal(canAccessRouteForRole('phong-lab', role), true);
  assert.equal(isProtectedRoute('dashboard'), true);
  assert.equal(canAccessRouteForRole('teacher', 'STUDENT'), false);
  assert.equal(canAccessRouteForRole('admin', 'TEACHER'), false);
});

test('reporting defaults to no destination; only an explicitly configured Apps Script deployment is accepted', () => {
  assert.deepEqual(readJetbotLabConfig(), { webhookUrl: '', reportingEnabled: false });
  assert.match(jetbotContentSecurityPolicy(false), /connect-src 'none'/);
  const verified = 'https://script.google.com/macros/s/verified-test-deployment/exec';
  assert.deepEqual(readJetbotLabConfig(verified), { webhookUrl: verified, reportingEnabled: true });
  assert.match(jetbotContentSecurityPolicy(true), /connect-src https:\/\/script.google.com https:\/\/script.googleusercontent.com;/);
  for (const value of ['http://script.google.com/macros/s/id/exec', 'https://example.com/exec', 'https://script.google.com.evil.test/macros/s/id/exec', 'https://user:pass@script.google.com/macros/s/id/exec', verified + '?token=secret', 'https://script.google.com/other']) {
    assert.throws(() => readJetbotLabConfig(value));
  }
});

test('HTTP layer exposes only configured lab reporting and applies its CSP separately from the LMS', async (t) => {
  const previous = process.env.JETBOT_REPORT_WEBHOOK_URL;
  process.env.JETBOT_REPORT_WEBHOOK_URL = '';
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jetbot-http-test-'));
  const { createServerInstance } = await import('../../server');
  const instance = await createServerInstance({ vaultFilePath: path.join(directory, 'vault.json'), attachFrontend: false, port: 0 });
  const { default: express } = await import('express');
  instance.app.use('/labs/jetbotsim', express.static(path.resolve('public/labs/jetbotsim')));
  await new Promise<void>(resolve => instance.httpServer.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    if (previous === undefined) delete process.env.JETBOT_REPORT_WEBHOOK_URL;
    else process.env.JETBOT_REPORT_WEBHOOK_URL = previous;
    await new Promise<void>(resolve => instance.wss.close(() => resolve()));
    instance.httpServer.closeAllConnections();
    await new Promise<void>(resolve => instance.httpServer.close(() => resolve()));
    await instance.serverVault.flushPersistence();
    await Promise.allSettled([instance.runtimeBus.close(), instance.storageAdapter.close()]);
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const address = instance.httpServer.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  const config = await fetch(base + '/api/labs/jetbot-config');
  assert.equal(config.status, 200);
  assert.equal(config.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await config.json(), { webhookUrl: '', reportingEnabled: false });
  assert.ok(!config.headers.get('content-security-policy')?.includes('script.google.com'));
  const lab = await fetch(base + '/labs/jetbotsim/index.html');
  assert.equal(lab.status, 200);
  assert.match(lab.headers.get('content-security-policy') || '', /connect-src 'none'/);
  assert.match(lab.headers.get('content-security-policy') || '', /frame-ancestors 'self'/);
});

function bridge() {
  class Target extends EventTarget {
    addEventListener(...args: Parameters<EventTarget['addEventListener']>) { super.addEventListener(...args); }
  }
  const window = new Target() as Target & Record<string, any>;
  const document = Object.assign(new Target(), { referrer: 'https://school.test/', documentElement: { dataset: { theme: '' } }, querySelectorAll: () => [], getElementById: () => null });
  const sent: any[] = [], requests: any[] = [];
  const parent = { postMessage: (value: unknown, origin: string) => sent.push({ value, origin }) };
  const scheduled = { frames: new Map<number, any>(), timeouts: new Map<number, any>(), intervals: new Map<number, any>() };
  let id = 0;
  Object.assign(window, {
    requestAnimationFrame: (callback: any) => { scheduled.frames.set(++id, callback); return id; },
    cancelAnimationFrame: (key: number) => scheduled.frames.delete(key),
    setTimeout: (callback: any) => { scheduled.timeouts.set(++id, callback); return id; },
    clearTimeout: (key: number) => scheduled.timeouts.delete(key),
    setInterval: (callback: any) => { scheduled.intervals.set(++id, callback); return id; },
    clearInterval: (key: number) => scheduled.intervals.delete(key),
  });
  vm.runInNewContext(fs.readFileSync(new URL('../../public/labs/jetbotsim/js/lab-bridge.js', import.meta.url), 'utf8'), {
    window, document, parent, URL, Event, EventTarget: Target, AbortController,
    location: { hash: '#test-channel', href: 'https://school.test/labs/jetbotsim/index.html' },
    fetch: async (...args: any[]) => { requests.push(args); return { ok: true }; },
  });
  const message = (data: any, origin = 'https://school.test', source: any = parent) => {
    const event = new Event('message');
    Object.assign(event, { data, origin, source });
    window.dispatchEvent(event);
  };
  return { window, document, message, parent, sent, requests, scheduled };
}

test('sandbox bridge rejects forged messages and starts once with scoped practice storage', () => {
  const app = bridge();
  let starts = 0;
  app.window.addEventListener('jetbot:init', () => starts++);
  const data = { type: 'jetbot:init', channel: 'test-channel', storage: { jetbot_student_name: 'Learner', lms_session: 'must-not-copy' } };
  app.message(data, 'https://evil.test');
  app.message(data, undefined, {});
  app.message({ ...data, channel: 'wrong' });
  assert.equal(starts, 0);
  app.message(data); app.message(data);
  assert.equal(starts, 1);
  assert.equal(app.document.documentElement.dataset.theme, 'light');
  app.message({ type: 'jetbot:theme', channel: 'test-channel', theme: 'dark' });
  assert.equal(app.document.documentElement.dataset.theme, 'dark');
  assert.equal(app.window.labStorage.getItem('jetbot_student_name'), 'Learner');
  assert.equal(app.window.labStorage.getItem('lms_session'), null);
  app.window.labStorage.setItem('jetbot_student_name', 'Updated');
  assert.equal(app.sent.at(-1).value.value, 'Updated');
  assert.equal(app.sent.at(-1).origin, 'https://school.test');
});

test('disposal cancels all animation/timers and removes simulator event listeners', () => {
  const app = bridge();
  let clicks = 0, cleanup = 0;
  app.window.addEventListener('click', () => clicks++);
  app.window.addEventListener('jetbot:cleanup', () => cleanup++);
  app.window.requestAnimationFrame(() => {});
  app.window.setTimeout(() => {}, 50);
  app.window.setInterval(() => {}, 50);
  app.window.jetbotLab.dispose(); app.window.jetbotLab.dispose();
  assert.equal(cleanup, 1);
  assert.equal(app.scheduled.frames.size + app.scheduled.timeouts.size + app.scheduled.intervals.size, 0);
  app.window.dispatchEvent(new Event('click'));
  assert.equal(clicks, 0);
  assert.equal(app.window.requestAnimationFrame(() => {}), 0);
});

test('no reporting request is sent without configuration; configured reporting retains request payload', async () => {
  const app = bridge();
  await assert.rejects(app.window.jetbotLab.reportRequest({ method: 'POST' }), /chưa bật kết nối/);
  assert.equal(app.requests.length, 0);
  app.message({ type: 'jetbot:init', channel: 'test-channel', webhookUrl: 'https://script.google.com/macros/s/test-only/exec' });
  const options = { method: 'POST', body: JSON.stringify({ studentName: 'Test fixture', lesson: 'lesson1', code: 'robot.stop()' }) };
  await app.window.jetbotLab.reportRequest(options);
  assert.equal(app.requests.length, 1);
  assert.equal(app.requests[0][1].body, options.body);
  assert.equal(app.requests[0][1].method, 'POST');
  app.window.jetbotLab.dispose();
  assert.equal(app.requests[0][1].signal.aborted, true);
});
