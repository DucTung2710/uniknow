import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PYTHON_LAB_PLAYWRIGHT ? pathToFileURL(process.env.PYTHON_LAB_PLAYWRIGHT).href : 'playwright');

const { PYTHON_LAB_EXERCISES } = await import('../src/components/labs/pythonLabExercises.ts');
const { PYTHON_LAB_SOLUTIONS } = await import('../server/labs/pythonLabSolutions.ts');
const browser = await chromium.launch({ channel: process.env.PYTHON_LAB_BROWSER || 'msedge', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('requestfailed', (request) => console.log('REQUEST FAILED', request.url(), request.failure()?.errorText));
page.on('console', (message) => { if (message.type() === 'error') console.log('CONSOLE ERROR', message.text()); });
const output = new URL('../outputs/python-lab/', import.meta.url);
await fs.mkdir(output, { recursive: true });
try {
  await page.goto('http://127.0.0.1:3000/#/phong-lab?lab=python');
  await page.getByRole('heading', { name: 'Lời chào đầu tiên', exact: true }).waitFor();
  const editor = page.getByLabel('Mã nguồn Python', { exact: true });
  let totalCases = 0;
  for (let index = 0; index < (process.env.PYTHON_LAB_QA_QUICK ? 1 : PYTHON_LAB_EXERCISES.length); index++) {
    const item = PYTHON_LAB_EXERCISES[index];
    await page.getByRole('button', { name: new RegExp(item.title) }).click();
    await editor.fill(PYTHON_LAB_SOLUTIONS[index]);
    await page.getByRole('button', { name: `Chấm bài (${item.tests.length} test)` }).click();
    await page.getByRole('heading', { name: `Kết quả chấm: ${item.tests.length}/${item.tests.length} test đạt`, exact: true }).waitFor({ timeout: 65000 });
    await page.getByRole('button', { name: 'Chạy thử', exact: true }).waitFor({ state: 'visible' });
    totalCases += item.tests.length;
    console.log(`PASS ${item.id}: ${item.tests.length} tests`);
  }
  if (!process.env.PYTHON_LAB_QA_QUICK) assert.match(await page.locator('.python-progress').innerText(), /30\/30/);
  await page.getByRole('button', { name: 'Viết code tự do' }).click();
  await editor.fill('import math\nn = int(input())\nprint(math.isqrt(n))');
  await page.getByLabel('Dữ liệu đầu vào Python').fill('81');
  await page.getByRole('button', { name: 'Chạy thử', exact: true }).click();
  await page.getByText('Chạy thành công', { exact: true }).waitFor();
  assert.equal((await page.getByLabel('Đầu ra chương trình').innerText()).trim(), '9');

  await editor.fill('print(');
  await page.getByRole('button', { name: 'Chạy thử', exact: true }).click();
  await page.locator('.python-error').filter({ hasText: 'SyntaxError' }).waitFor();

  await editor.fill('while True:\n    pass');
  await page.getByRole('button', { name: 'Chạy thử', exact: true }).click();
  await page.locator('.python-error').filter({ hasText: 'vượt quá 2 giây' }).waitFor();
  await page.getByRole('button', { name: 'Chạy thử', exact: true }).click();
  await page.getByRole('button', { name: 'Dừng', exact: true }).click();
  await page.getByText('Đã dừng', { exact: true }).waitFor();

  await editor.fill('print("Bài tự do đã lưu")');
  await page.getByRole('tab', { name: '02 Mạch số 3D' }).click();
  await page.getByRole('tab', { name: '03 Lập trình Python' }).click();
  assert.equal(await editor.inputValue(), 'print("Bài tự do đã lưu")');
  await page.reload();
  await page.getByRole('tab', { name: '03 Lập trình Python' }).click();
  assert.equal(await editor.inputValue(), 'print("Bài tự do đã lưu")');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải .py' }).click();
  assert.equal((await downloaded).suggestedFilename(), 'thuc_hanh.py');
  await page.getByRole('button', { name: 'Khôi phục mẫu', exact: true }).click();
  await page.getByRole('button', { name: 'Giữ bài đang viết' }).click();
  assert.equal(await editor.inputValue(), 'print("Bài tự do đã lưu")');

  await page.getByRole('button', { name: 'Bài tập có hướng dẫn' }).click();
  await page.getByLabel('Tìm bài Python').fill('nguyen to');
  assert.equal(await page.locator('.python-exercise-list > button').count(), 1);
  await page.getByLabel('Tìm bài Python').fill('zzzz');
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  assert.equal(await page.locator('.python-exercise-list > button').count(), 30);
  await page.getByRole('button', { name: /Lời chào đầu tiên/ }).click();
  await page.screenshot({ path: fileURLToPath(new URL('desktop.png', output)), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: fileURLToPath(new URL('mobile.png', output)), fullPage: true });
  const dimensions = await page.locator('.python-lab').evaluate((element) => ({ width: element.clientWidth, scroll: element.scrollWidth }));
  assert.ok(dimensions.scroll <= dimensions.width + 1, JSON.stringify(dimensions));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('tab', { name: '02 Mạch số 3D' }).click();
  await page.getByRole('button', { name: /^Code \(/ }).click();
  const boardEditor = page.getByRole('textbox', { name: /Trình viết code cho/ });
  await boardEditor.waitFor();
  const boardDimensions = await boardEditor.evaluate((element) => ({ width: element.clientWidth, height: element.clientHeight, font: getComputedStyle(element).fontSize }));
  assert.ok(boardDimensions.width >= 400, JSON.stringify(boardDimensions));
  assert.ok(boardDimensions.height >= 440, JSON.stringify(boardDimensions));
  assert.equal(boardDimensions.font, '16px');
  await page.getByLabel('Cỡ chữ code bo mạch').selectOption('20');
  assert.equal(await boardEditor.evaluate((element) => getComputedStyle(element).fontSize), '20px');
  await boardEditor.screenshot({ path: fileURLToPath(new URL('board-code.png', output)) });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ exercises: process.env.PYTHON_LAB_QA_QUICK ? 1 : 30, cases: totalCases, syntaxError: true, timeout: true, stop: true, autosave: true, search: true, mobile: dimensions, boardDimensions, pageErrors: errors }, null, 2));
} catch (error) {
  console.log((await page.locator('.python-lab').innerText()).slice(-4000));
  throw error;
} finally { await context.close(); await browser.close(); }
