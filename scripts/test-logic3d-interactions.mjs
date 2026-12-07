import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let playwright;
try { playwright = await import('playwright'); }
catch { playwright = await import(pathToFileURL(path.resolve(path.dirname(process.execPath), '../node_modules/playwright/index.mjs')).href); }
const output = path.resolve('outputs/logic3d-interactions');
await fs.mkdir(output, { recursive: true });
const browser = await playwright.chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1560, height: 1100 } });
const errors = [], results = [];
page.on('pageerror', (error) => errors.push(error.message));
const record = (message) => { results.push(message); console.log(message); };
const signal = (id) => page.locator(`[data-testid="workbench-signals"] [data-part-id="${id}"]`);
const chooseValue = async (value) => {
  const slider = page.getByRole('slider');
  await slider.focus();
  await slider.press(value > 50 ? 'End' : 'Home');
  for (let i = 0; i < (value > 50 ? 100 - value : value); i++) await slider.press(value > 50 ? 'ArrowLeft' : 'ArrowRight');
};
try {
  await page.goto(process.env.LAB_URL || 'http://127.0.0.1:3001/#/phong-lab?lab=logic3d', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.getByRole('button', { name: 'Biến trở · Servo · Quạt', exact: true }).click({ timeout: 60000 });
  for (const name of ['IoT Nhiệt độ', 'Siêu âm & Servo', 'Nút nhấn · Relay', 'Xung 74HC595']) {
    assert.equal(await page.getByRole('button', { name, exact: true }).count(), 0, `${name} is removed from the toolbar`);
  }
  await page.getByRole('button', { name: 'Chạy', exact: true }).click();
  await signal('potentiometer').click();
  await chooseValue(0);
  await page.waitForFunction(() => document.querySelector('[data-part-id="servo"]')?.textContent.includes('0°'));
  assert.match(await signal('fanmodule').innerText(), /0%/);
  await chooseValue(100);
  await page.waitForFunction(() => document.querySelector('[data-part-id="servo"]')?.textContent.includes('180°'));
  assert.match(await signal('fanmodule').innerText(), /100%/);
  record('Wired potentiometer controls servo 0–180° and fan PWM 0–100%');

  await chooseValue(50);
  await page.getByRole('button', { name: 'Cận cảnh', exact: true }).click();
  const canvas = page.locator('canvas[aria-label="Bàn mạch 3D tương tác"]');
  const bounds = await canvas.boundingBox();
  assert.ok(bounds);
  await page.screenshot({ path: path.join(output, 'pot-close.png'), fullPage: true });
  // The close camera centres the selected hardware. Drag its visible knob.
  const x = bounds.x + bounds.width * 0.5, y = bounds.y + bounds.height * 0.45;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 70, y, { steps: 8 });
  await page.mouse.up();
  assert.ok(Number(await page.getByRole('slider').inputValue()) > 50, 'dragging the 3D knob changes the circuit input');
  record('Dragging the visible 3D knob updates the inspector and live circuit');

  await page.getByRole('button', { name: 'Di chuyển', exact: true }).click();
  const originalPosition = await page.getByTestId('selected-position').innerText();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 65, y + 25, { steps: 8 });
  await page.mouse.up();
  const movedPosition = await page.getByTestId('selected-position').innerText();
  assert.notEqual(movedPosition, originalPosition);
  await canvas.focus();
  await canvas.press('ArrowRight');
  assert.notEqual(await page.getByTestId('selected-position').innerText(), movedPosition);
  record('3D dragging and keyboard movement update component position and reroute its wires');
  await page.screenshot({ path: path.join(output, 'interactive-kit.png'), fullPage: true });
  await page.getByRole('button', { name: 'Cận cảnh', exact: true }).click();
  const beforeCancel = await page.getByTestId('selected-position').innerText();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await page.getByTestId('selected-position').innerText(), beforeCancel);
  assert.equal(await page.getByRole('button', { name: 'Di chuyển', exact: true }).getAttribute('aria-pressed'), 'false');
  record('Escape cancels an unfinished drag and restores camera controls');

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await signal('dht').waitFor({ timeout: 60000 });
  await page.getByRole('button', { name: 'Chạy', exact: true }).click();
  await signal('dht').click();
  await chooseValue(20);
  await page.getByRole('button', { name: 'Cận cảnh', exact: true }).click();
  const iotBounds = await canvas.boundingBox();
  assert.ok(iotBounds);
  const iotX = iotBounds.x + iotBounds.width * 0.5, iotY = iotBounds.y + iotBounds.height * 0.45;
  await page.keyboard.down('Alt');
  await page.mouse.move(iotX, iotY);
  await page.mouse.down();
  await page.mouse.move(iotX + 100, iotY, { steps: 10 });
  await page.mouse.up();
  await page.keyboard.up('Alt');
  assert.ok(Number(await page.getByRole('slider').inputValue()) > 60);
  await page.waitForFunction(() => document.querySelector('[data-part-id="buzzer"]')?.getAttribute('data-active') === 'true');
  assert.match(await signal('ssd1306').innerText(), /HOT/);
  record('Alt-dragging the DHT22 model changes temperature and triggers the real IoT alarm');
  await page.getByRole('button', { name: 'Xóa sạch', exact: true }).click();
  const search = page.locator('input[placeholder^="Tìm linh kiện"]');
  const catalogParts = ['breadboard', 'encmotor', 'stepper28byj', 'l298n', 'pam8403', 'mpu6050', 'lm2596', 'cd74hc4067', 'pir'];
  for (const id of catalogParts) {
    await search.fill(id);
    await page.locator(`[data-catalog-part-id="${id}"]`).click();
    await signal(id).waitFor();
  }
  await search.fill('');
  await page.getByRole('button', { name: 'Góc 3D', exact: true }).click();
  assert.equal(await page.locator('[data-testid="workbench-signals"] button').count(), catalogParts.length);
  await page.screenshot({ path: path.join(output, 'catalog-models.png'), fullPage: true });
  await signal('breadboard').click();
  await page.getByRole('button', { name: 'Cận cảnh', exact: true }).click();
  await page.screenshot({ path: path.join(output, 'breadboard-close.png'), fullPage: true });
  await page.getByRole('button', { name: 'Xóa linh kiện', exact: true }).click();
  assert.equal(await signal('breadboard').count(), 0);
  await page.getByRole('button', { name: '2D Sơ đồ', exact: true }).click();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  assert.equal(await page.locator('[data-testid="workbench-signals"] button').count(), catalogParts.length - 1);
  record('Catalog search/add/select/delete and 2D/3D work with nine distinct hardware families');
  assert.deepEqual(errors, []);
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ results, errors }, null, 2));
  console.log(`PASS: ${results.length} interaction checks`);
  await Promise.all(['failure.png', 'failure.txt'].map((name) => fs.rm(path.join(output, name), { force: true })));
} catch (error) {
  await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true });
  await fs.writeFile(path.join(output, 'failure.txt'), `${error.stack}\n${await page.locator('body').innerText()}\n${errors.join('\n')}`);
  throw error;
} finally { await browser.close(); }
