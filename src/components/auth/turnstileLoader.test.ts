import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTurnstile } from './TurnstileChallenge';

test('script retries use fresh supported callback URLs; stale callbacks cannot resolve a new attempt', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const timers = new Map<number, () => void>();
  const scripts: Array<{
    src: string; async: boolean; defer: boolean; removed: boolean;
    onload: (() => void) | null; onerror: (() => void) | null; remove(): void;
  }> = [];
  let timerId = 0;
  const api = { render: () => 'widget', remove: () => {} };
  const fakeWindow: Record<string, unknown> = {
    setTimeout: (callback: () => void) => { timers.set(++timerId, callback); return timerId; },
    clearTimeout: (id: number) => { timers.delete(id); },
  };
  const fakeDocument = {
    createElement: () => ({ src: '', async: false, defer: false, removed: false, onload: null, onerror: null, remove() { this.removed = true; } }),
    head: { appendChild: (script: typeof scripts[number]) => { scripts.push(script); } },
  };
  Object.defineProperty(globalThis, 'window', { value: fakeWindow, configurable: true });
  Object.defineProperty(globalThis, 'document', { value: fakeDocument, configurable: true });
  try {
    const first = loadTurnstile();
    const firstUrl = new URL(scripts[0].src);
    assert.equal(firstUrl.origin, 'https://challenges.cloudflare.com');
    assert.equal(firstUrl.searchParams.get('render'), 'explicit');
    const firstCallback = fakeWindow[firstUrl.searchParams.get('onload')!] as () => void;
    const expired = assert.rejects(first, /Tải mã xác minh Cloudflare quá lâu/);
    timers.get(1)!();
    await expired;
    assert.equal(scripts[0].removed, true);

    const second = loadTurnstile();
    assert.notEqual(scripts[1].src, scripts[0].src, 'A retry must not coalesce with a still-pending earlier URL');
    const failed = assert.rejects(second, /Không tải được mã xác minh Cloudflare/);
    scripts[1].onerror!();
    await failed;
    assert.equal(scripts[1].removed, true);

    const third = loadTurnstile();
    assert.equal(loadTurnstile(), third, 'Concurrent widgets should share the current script load');
    assert.equal(scripts.length, 3);
    assert.equal(new Set(scripts.map(script => script.src)).size, 3);
    let settled = false;
    void third.then(() => { settled = true; });
    firstCallback();
    await Promise.resolve();
    assert.equal(settled, false, 'An earlier load callback must not complete the retry');

    fakeWindow.turnstile = api;
    const thirdCallback = new URL(scripts[2].src).searchParams.get('onload')!;
    (fakeWindow[thirdCallback] as () => void)();
    assert.equal(await third, api);
    assert.equal(fakeWindow[thirdCallback], undefined);
    assert.equal(timers.size, 0);
    assert.equal(await loadTurnstile(), api);
    assert.equal(scripts.length, 3, 'An available SDK should not inject a duplicate script');
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
