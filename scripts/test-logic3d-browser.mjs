import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let playwright;
try { playwright = await import('playwright'); }
catch {
  playwright = await import(pathToFileURL(path.resolve(path.dirname(process.execPath), '../node_modules/playwright/index.mjs')).href);
}
const output = path.resolve('outputs/logic3d-check');
await fs.mkdir(output, { recursive: true });
const browser = await playwright.chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1560, height: 1100 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.addInitScript(() => {
  window.labProbe = { starts: 0, stops: 0, draws: 0, buffers: 0, deletedBuffers: 0 };
  const audio = window.AudioContext?.prototype;
  if (audio) {
    const createOscillator = audio.createOscillator;
    audio.createOscillator = function () {
      const node = createOscillator.call(this);
      const start = node.start.bind(node), stop = node.stop.bind(node);
      node.start = (...args) => { window.labProbe.starts++; return start(...args); };
      node.stop = (...args) => { window.labProbe.stops++; return stop(...args); };
      return node;
    };
  }
  for (const name of ['WebGLRenderingContext', 'WebGL2RenderingContext']) {
    const proto = window[name]?.prototype;
    if (!proto) continue;
    for (const [method, metric] of [['drawElements', 'draws'], ['createBuffer', 'buffers'], ['deleteBuffer', 'deletedBuffers']]) {
      const original = proto[method];
      proto[method] = function (...args) { window.labProbe[metric]++; return original.apply(this, args); };
    }
  }
});
const url = process.env.LAB_URL || 'http://127.0.0.1:3001/#/phong-lab?lab=logic3d';
const results = [];
const record = (message) => { results.push(message); console.log(message); };
const signal = (id) => page.locator(`[data-testid="workbench-signals"] [data-part-id="${id}"]`);
const active = async (id) => await signal(id).getAttribute('data-active') === 'true';
const setSensor = async (value) => {
  await signal('dht').click();
  const slider = page.getByRole('slider');
  await slider.focus();
  await slider.press(value > 50 ? 'End' : 'Home');
  const steps = value > 50 ? 100 - value : value;
  for (let index = 0; index < steps; index++) await slider.press(value > 50 ? 'ArrowLeft' : 'ArrowRight');
};
try {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await signal('dht').waitFor({ timeout: 60000 });
  for (const name of ['IoT Nhiệt độ', 'Siêu âm & Servo', 'Nút nhấn · Relay', 'Xung 74HC595']) {
    assert.equal(await page.getByRole('button', { name, exact: true }).count(), 0, `${name} is removed from the toolbar`);
  }
  await page.getByRole('button', { name: 'Chạy', exact: true }).click();
  await setSensor(20);
  await page.waitForFunction(() => document.querySelector('[data-part-id="ssd1306"]')?.textContent?.includes('24'));
  assert.equal(await active('led'), false);
  assert.equal(await active('buzzer'), false);
  assert.match(await signal('ssd1306').innerText(), /OK.*24/);
  record('Run + 24°C: OLED reports normal, LED and buzzer off');
  await page.screenshot({ path: path.join(output, 'iot-normal.png'), fullPage: true });

  await page.getByRole('button', { name: 'Âm thanh: Tắt', exact: true }).click();
  await setSensor(90);
  await page.waitForFunction(() => document.querySelector('[data-part-id="buzzer"]')?.getAttribute('data-active') === 'true');
  assert.equal(await active('led'), true);
  assert.match(await signal('ssd1306').innerText(), /HOT.*56/);
  await page.waitForFunction(() => window.labProbe.starts > window.labProbe.stops);
  record('56°C: OLED alarm, LED on, live buzzer oscillator started');
  await page.screenshot({ path: path.join(output, 'iot-alarm.png'), fullPage: true });

  const help = page.getByRole('button', { name: 'Hướng dẫn', exact: true });
  await help.click();
  const guide = page.getByRole('dialog', { name: 'Hướng dẫn sử dụng' });
  await guide.waitFor({ state: 'visible' });
  assert.equal(await guide.getByRole('navigation', { name: 'Các mục hướng dẫn' }).getByRole('button').count(), 7);
  assert.match(await guide.innerText(), /GPIO2.*GPIO0/s);
  const duringHelp = await page.evaluate(() => window.labProbe.draws);
  await page.waitForFunction((draws) => window.labProbe.draws > draws, duringHelp);
  assert.equal(await signal('buzzer').getAttribute('data-active'), 'true');
  await guide.getByRole('button', { name: /Từng nút trên thanh công cụ/ }).click();
  await page.screenshot({ path: path.join(output, 'guide-desktop.png'), fullPage: true });
  await guide.getByRole('button', { name: 'Đóng hướng dẫn', exact: true }).click();
  assert.equal(await help.evaluate((element) => document.activeElement === element), true);
  await help.click();
  await page.keyboard.press('Escape');
  await guide.waitFor({ state: 'detached' });
  record('Detailed help opens/closes with restored focus while the circuit and render loop keep running');

  // Sensor changes must keep the same GPU geometry; only textures/signals change.
  const before = await page.evaluate(() => ({ ...window.labProbe }));
  await setSensor(95);
  const after = await page.evaluate(() => ({ ...window.labProbe }));
  assert.equal(after.buffers, before.buffers);
  assert.ok(after.draws > before.draws);
  record('Sensor changes reuse GPU buffers and the existing WebGL render loop');

  await page.getByRole('button', { name: 'Âm thanh: Bật', exact: true }).click();
  assert.equal(await page.evaluate(() => window.labProbe.starts - window.labProbe.stops), 0);
  await page.getByRole('button', { name: 'Âm thanh: Tắt', exact: true }).click();
  await page.waitForFunction(() => window.labProbe.starts > window.labProbe.stops);
  record('Sound toggle stops and restarts buzzer according to current GPIO');

  await signal('buzzer').click();
  await page.getByRole('button', { name: /\[2\].*ESP32/, exact: false }).click();
  await page.waitForFunction(() => document.querySelector('[data-part-id="buzzer"]')?.getAttribute('data-active') === 'false');
  assert.equal(await active('led'), true);
  assert.equal(await page.evaluate(() => window.labProbe.starts - window.labProbe.stops), 0);
  // Reconnect real terminals through the same inspector used by the 3D pin picker.
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('button', { name: 'Code (1)', exact: true }).click();
  await page.getByRole('button', { name: 'ESP32-C3-DevKitM-1', exact: true }).click();
  await page.getByRole('button', { name: 'GNDd', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-part-id="buzzer"]')?.getAttribute('data-active') === 'true');
  record('Disconnect/reconnect buzzer return updates model and audio using real wire terminals');

  await page.getByRole('button', { name: 'Dừng', exact: true }).click();
  assert.equal(await active('led'), false);
  assert.equal(await active('buzzer'), false);
  assert.equal(await active('ssd1306'), false);
  assert.equal(await page.evaluate(() => window.labProbe.starts - window.labProbe.stops), 0);
  record('Stop clears output/display signals and releases sounding voices');

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await signal('dht').click();
  assert.equal(await page.getByRole('slider').inputValue(), '74');
  assert.equal(await active('led'), false);
  record('Reset restores sensor defaults, clears runtime, and stays stopped');

  await page.getByRole('button', { name: '2D Sơ đồ', exact: true }).click();
  assert.equal(await page.locator('canvas').count(), 0);
  assert.ok((await page.evaluate(() => window.labProbe.deletedBuffers)) > 0);
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('canvas')?.width > 0);
  await page.getByRole('button', { name: 'Từ trên', exact: true }).click();
  await page.getByRole('button', { name: 'Cận cảnh', exact: true }).click();
  await page.getByRole('button', { name: 'Góc 3D', exact: true }).click();
  record('2D/3D and all camera presets remain operational; disposed scene releases GPU buffers');

  await page.getByRole('button', { name: 'Code (1)', exact: true }).click();
  const editor = page.getByRole('textbox', { name: /Trình viết code cho/ });
  await editor.fill('void setup() { Wire.begin(0, 3); }\nvoid loop() { analogWrite(6, 128); tone(7, 1200); oled.print("GPIO TEST"); }');
  await page.getByRole('button', { name: 'Nạp & Chạy', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-part-id="ssd1306"]')?.textContent?.includes('GPIO TEST'));
  assert.match(await signal('led').innerText(), /50%/);
  assert.match(await signal('buzzer').innerText(), /1200 Hz/);
  record('Editor upload drives actual GPIO6 PWM 50%, GPIO7 1200Hz and I2C OLED text');

  await editor.fill('void loop() {');
  await page.getByRole('button', { name: 'Nạp & Chạy', exact: true }).click();
  assert.equal(await active('led'), false);
  assert.equal(await active('buzzer'), false);
  assert.match(await page.locator('body').innerText(), /Lỗi cú pháp/);
  record('Invalid code is reported and stops outputs');

  await page.setViewportSize({ width: 390, height: 844 });
  await help.click();
  await guide.waitFor({ state: 'visible' });
  assert.equal(await guide.evaluate((element) => element.scrollWidth <= element.clientWidth), true);
  await guide.getByRole('button', { name: /Khi mạch chưa hoạt động/ }).click();
  await guide.getByRole('button', { name: 'Đã hiểu, trở lại bàn mạch', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(output, 'guide-mobile.png'), fullPage: true });
  await guide.getByRole('button', { name: 'Đóng hướng dẫn', exact: true }).click();
  record('Help remains scrollable without horizontal overflow on a narrow screen');
  assert.deepEqual(errors, []);
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ url, results, errors, gpu: await page.evaluate(() => window.labProbe) }, null, 2));
  console.log(`PASS: ${results.length} browser checks`);
  await Promise.all(['failure.png', 'failure.txt'].map((name) => fs.rm(path.join(output, name), { force: true })));
} catch (error) {
  await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true });
  await fs.writeFile(path.join(output, 'failure.txt'), `${error.stack}\n${await page.locator('body').innerText()}\nErrors: ${errors.join('\n')}`);
  throw error;
} finally {
  await browser.close();
}
