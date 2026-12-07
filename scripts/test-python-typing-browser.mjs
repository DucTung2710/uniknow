import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let playwright;
try { playwright = await import('playwright'); }
catch { playwright = await import(pathToFileURL(path.resolve(path.dirname(process.execPath), '../node_modules/playwright/index.mjs')).href); }

const output = path.resolve('outputs/python-typing-check');
await fs.mkdir(output, { recursive: true });
const browser = await playwright.chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, acceptDownloads: true, serviceWorkers: 'block' });
const errors = [], results = [];
const record = (message) => { results.push(message); console.log(message); };
page.on('pageerror', (error) => errors.push(error.message));

await page.addInitScript(() => {
  const probe = window.pythonTypingProbe = { panelCommits: 0, editorCommits: 0, inputFramesMs: [], storageWrites: 0, lastInputAt: 0 };
  let rendererId = 0;
  const renderers = new Map();
  // Observe real React commits without adding production instrumentation.
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, renderers,
    inject(renderer) { const id = ++rendererId; renderers.set(id, renderer); return id; },
    onCommitFiberRoot(_id, root) {
      const walk = (fiber) => {
        for (let node = fiber; node; node = node.sibling) {
          const name = node.type?.name || node.type?.displayName || node.type?.type?.name;
          if (node.flags & 1) {
            if (name === 'PythonLabPanel') probe.panelCommits++;
            if (name === 'PythonCodeEditor') probe.editorCommits++;
          }
          if (node.child) walk(node.child);
        }
      };
      walk(root.current);
    },
    onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {},
  };
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (String(key).startsWith('uniknow:python-lab:')) probe.storageWrites++;
    return setItem.call(this, key, value);
  };
  document.addEventListener('input', (event) => {
    if (event.target?.getAttribute?.('aria-label') !== 'Mã nguồn Python') return;
    const started = performance.now();
    probe.lastInputAt = started;
    requestAnimationFrame(() => probe.inputFramesMs.push(performance.now() - started));
  }, true);
});

// Use the real browser Worker and runner protocol, replacing only the Python
// interpreter with an echo. This proves which exact draft reaches the runner;
// Python execution itself is covered by server/labs/pythonLab.test.ts.
await page.context().route('**/labs/python/python.worker.js', (route) => route.fulfill({
  contentType: 'text/javascript',
  body: `postMessage({type:'ready'}); onmessage=({data})=>{if(data.type==='run')postMessage({type:'result',id:data.id,success:true,output:JSON.stringify({code:data.code,stdin:data.stdin})});};`,
}));

const editor = page.getByRole('textbox', { name: 'Mã nguồn Python', exact: true });
const stdin = page.getByRole('textbox', { name: 'Dữ liệu đầu vào Python', exact: true });
const exerciseButtons = page.locator('.python-exercise-list button');
const waitValue = async (value) => page.waitForFunction((expected) => document.querySelector('[aria-label="Mã nguồn Python"]')?.value === expected, value);
let metrics;
try {
  await page.goto(process.env.PYTHON_LAB_URL || 'http://127.0.0.1:3001/#/phong-lab?lab=python', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await editor.waitFor({ timeout: 60000 });
  const firstStarter = await editor.inputValue();
  await page.getByText('Đã lưu trên trình duyệt này', { exact: true }).waitFor();

  const largeDraft = '# editor typing regression\n'.repeat(800);
  await editor.fill(largeDraft);
  await page.getByText('Đã lưu trên trình duyệt này', { exact: true }).waitFor();
  await page.evaluate(() => Object.assign(window.pythonTypingProbe, { panelCommits: 0, editorCommits: 0, inputFramesMs: [], storageWrites: 0 }));
  const typed = 'abcdefghij0123456789'.repeat(6);
  await editor.press('ControlOrMeta+End');
  await editor.pressSequentially(typed, { delay: 0 });
  assert.equal(await editor.inputValue(), largeDraft + typed);
  metrics = await page.evaluate(() => ({ ...window.pythonTypingProbe }));
  assert.ok(metrics.editorCommits >= typed.length / 2, 'React hook observes actual editor updates');
  assert.ok(metrics.panelCommits <= 4, `whole panel rendered ${metrics.panelCommits} times for ${typed.length} keys`);
  assert.ok(metrics.storageWrites <= 1, 'typing coalesces storage writes');
  const sorted = metrics.inputFramesMs.slice().sort((a, b) => a - b);
  metrics.typedCharacters = typed.length;
  metrics.draftCharacters = largeDraft.length;
  metrics.inputToFrameP95Ms = sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] || 0;
  record(`120 keystrokes in a ${largeDraft.length}-character draft: ${metrics.panelCommits} panel commits, ${metrics.editorCommits} editor commits, ${metrics.storageWrites} storage writes`);

  const runCode = 'print("latest-code-before-autosave") # LAST_CODE_KEY';
  const runInput = 'latest-input\nLAST_STDIN_KEY';
  await editor.fill(runCode);
  await stdin.fill(runInput);
  await page.getByRole('button', { name: 'Chạy thử', exact: true }).click();
  const consoleOutput = page.getByLabel('Đầu ra chương trình', { exact: true });
  await consoleOutput.waitFor();
  const received = JSON.parse(await consoleOutput.innerText());
  assert.equal(received.code, runCode);
  assert.equal(received.stdin, `${runInput}\n`);
  record('Run immediately after editing sends the complete latest code and stdin to the worker');

  const downloadedCode = 'print("download-latest") # LAST_DOWNLOAD_KEY';
  await editor.fill(downloadedCode);
  const pendingDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải .py', exact: true }).click();
  const download = await pendingDownload;
  assert.equal(await fs.readFile(await download.path(), 'utf8'), downloadedCode);
  record('Download contains the final typed character before autosave');

  const firstDraft = 'print("first-draft") # FIRST_LAST_KEY';
  await editor.fill(firstDraft);
  await stdin.fill('first-input-last');
  await exerciseButtons.nth(1).click();
  assert.notEqual(await editor.inputValue(), firstDraft);
  const secondDraft = 'print("second-draft") # SECOND_LAST_KEY';
  await editor.fill(secondDraft);
  await stdin.fill('second-input-last');
  await exerciseButtons.nth(0).click();
  await waitValue(firstDraft);
  assert.equal(await stdin.inputValue(), 'first-input-last');
  await exerciseButtons.nth(1).click();
  await waitValue(secondDraft);
  assert.equal(await stdin.inputValue(), 'second-input-last');
  record('Switching exercises before autosave preserves both code and input drafts');

  const pagehideCode = 'print("reload-draft") # PAGEHIDE_LAST_KEY';
  await editor.fill(pagehideCode);
  await stdin.fill('pagehide-input-last');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await editor.waitFor({ timeout: 60000 });
  await waitValue(pagehideCode);
  assert.equal(await stdin.inputValue(), 'pagehide-input-last');
  record('Reload/pagehide flushes the latest draft without waiting for autosave');

  await page.getByRole('button', { name: 'Viết code tự do', exact: true }).click();
  const freeStarter = await editor.inputValue();
  const freeDraft = 'print("free-draft") # FREE_LAST_KEY';
  await editor.fill(freeDraft);
  await stdin.fill('free-input-last');
  await page.getByRole('button', { name: 'Bài tập có hướng dẫn', exact: true }).click();
  await waitValue(pagehideCode);
  await page.getByRole('button', { name: 'Viết code tự do', exact: true }).click();
  await waitValue(freeDraft);
  assert.equal(await stdin.inputValue(), 'free-input-last');
  record('Free practice keeps an independent live draft when switching modes');

  await page.getByRole('button', { name: 'Khôi phục mẫu', exact: true }).click();
  await page.getByRole('button', { name: 'Giữ bài đang viết', exact: true }).click();
  assert.equal(await editor.inputValue(), freeDraft);
  await page.getByRole('button', { name: 'Khôi phục mẫu', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Khôi phục mẫu', exact: true }).click();
  await waitValue(freeStarter);
  await page.getByRole('button', { name: 'Bài tập có hướng dẫn', exact: true }).click();
  await exerciseButtons.nth(0).click();
  await page.getByRole('button', { name: 'Khôi phục mẫu', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Khôi phục mẫu', exact: true }).click();
  await waitValue(firstStarter);
  record('Restore sample updates the controlled editor; cancel keeps the current draft');

  assert.deepEqual(errors, []);
  await page.screenshot({ path: path.join(output, 'python-editor.png'), fullPage: true });
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ results, metrics, errors, worker: 'echo mock using real browser Worker; Python interpreter not exercised by this test' }, null, 2));
  await Promise.all(['failure.png', 'failure.txt'].map((name) => fs.rm(path.join(output, name), { force: true })));
  console.log(`PASS: ${results.length} Python editor checks`);
} catch (error) {
  await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true });
  await fs.writeFile(path.join(output, 'failure.txt'), `${error.stack}\n${await page.locator('body').innerText()}\n${errors.join('\n')}`);
  throw error;
} finally { await browser.close(); }
