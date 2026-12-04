import type { MokxiPartSpec } from './mokxiPartsCatalog';
import type { PlacedWorkbenchPart, WorkbenchWire } from './workbench3dEngine';

export type BoardCodeLang = 'cpp' | 'python';

export type BoardCodeTemplateId = 'sensor_alarm' | 'blink' | 'servo_sweep' | 'oled_serial';

export interface BoardLibrarySpec {
  id: string;
  name: string;
  cppInclude: string;
  pyImport: string;
  descVi: string;
}

export interface BoardCodeContext {
  boardSpec: MokxiPartSpec;
  sensorPercent: number;
  sensorReadout: string;
  buttonPressed: boolean;
  clockTick: 0 | 1;
  serialCommand?: string;
}

export interface BoardCodeExecutionResult {
  ok: boolean;
  diagnostics: string[];
  serialLines: string[];
  pinOverrides: Record<string, number>;
  displayOverride?: string;
  summaryVi: string;
}

export const BOARD_LIBRARIES: readonly BoardLibrarySpec[] = [
  {
    id: 'dht',
    name: 'DHT.h',
    cppInclude: '#include <DHT.h>',
    pyImport: 'import dht',
    descVi: 'Cảm biến nhiệt độ & độ ẩm DHT11/DHT22',
  },
  {
    id: 'ssd1306',
    name: 'Adafruit_SSD1306.h',
    cppInclude: '#include <Adafruit_SSD1306.h>',
    pyImport: 'import ssd1306',
    descVi: 'Màn hình OLED I2C 128x64',
  },
  {
    id: 'servo',
    name: 'Servo.h',
    cppInclude: '#include <Servo.h>',
    pyImport: 'from machine import PWM, Pin',
    descVi: 'Điều khiển góc quay động cơ Servo',
  },
  {
    id: 'wire',
    name: 'Wire.h',
    cppInclude: '#include <Wire.h>',
    pyImport: 'from machine import I2C, Pin',
    descVi: 'Giao tiếp chuẩn I2C (SCL / SDA)',
  },
  {
    id: 'lcd',
    name: 'LiquidCrystal_I2C.h',
    cppInclude: '#include <LiquidCrystal_I2C.h>',
    pyImport: 'import lcd_i2c',
    descVi: 'Màn hình LCD 1602 / 2004 I2C',
  },
  {
    id: 'neopixel',
    name: 'Adafruit_NeoPixel.h',
    cppInclude: '#include <Adafruit_NeoPixel.h>',
    pyImport: 'import neopixel',
    descVi: 'Dải LED RGB WS2812 định địa chỉ',
  },
  {
    id: 'wifi',
    name: 'WiFi.h',
    cppInclude: '#include <WiFi.h>',
    pyImport: 'import network',
    descVi: 'Kết nối mạng Wi-Fi IoT',
  },
];

export function getDefaultBoardLanguage(boardId: string): BoardCodeLang {
  const low = boardId.toLowerCase();
  if (/pico|rpi|microbit|rp2040/.test(low)) return 'python';
  return 'cpp';
}

function pickBoardDigitalPins(spec?: MokxiPartSpec): { outPin: string; auxPin: string; sclPin: string; sdaPin: string } {
  const pins = spec?.pins || [];
  const nonPower = pins.filter((p) => !/^(gnd|vcc|3v3|5v|vin|aref|rst)/i.test(p));
  const outPin = nonPower.find((p) => /^(\d+|gp\d+|d\d+|pa\d+|pb\d+|p\d+)/i.test(p)) || nonPower[0] || '2';
  const auxPin = nonPower.find((p) => p !== outPin) || '3';
  const sclPin = pins.find((p) => /scl/i.test(p)) || auxPin;
  const sdaPin = pins.find((p) => /sda/i.test(p)) || nonPower[2] || '0';
  return { outPin, auxPin, sclPin, sdaPin };
}

export function getBoardCodeTemplate(
  templateId: BoardCodeTemplateId,
  boardSpec: MokxiPartSpec,
  lang: BoardCodeLang
): string {
  const { outPin, auxPin, sclPin, sdaPin } = pickBoardDigitalPins(boardSpec);

  if (lang === 'python') {
    if (templateId === 'blink') {
      return `# ${boardSpec.nameVi} - Nháy LED (MicroPython)
from machine import Pin
import time

LED_PIN = ${outPin}
led = Pin(LED_PIN, Pin.OUT)

while True:
  led.value(1)
  print("LED ON")
  time.sleep(0.5)
  led.value(0)
  print("LED OFF")
  time.sleep(0.5)
`;
    }
    if (templateId === 'servo_sweep') {
      return `# ${boardSpec.nameVi} - Điều khiển Servo theo cảm biến
from machine import Pin, PWM

SERVO_PIN = ${outPin}
THRESHOLD = 50

if sensor >= THRESHOLD:
  servo.write(150)
  print("Mở cửa Servo 150°")
else:
  servo.write(20)
  print("Đóng cửa Servo 20°")
`;
    }
    if (templateId === 'oled_serial') {
      return `# ${boardSpec.nameVi} - Màn hình OLED & Serial
from machine import I2C, Pin
import ssd1306

i2c = I2C(0, scl=Pin(${sclPin}), sda=Pin(${sdaPin}))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

oled.text("T=" + str(temp) + "C")
print("OLED update:", temp)
`;
    }
    return `# ${boardSpec.nameVi} - Đọc cảm biến & Cảnh báo
from machine import Pin
import dht

THRESHOLD = 40
ALERT_PIN = ${outPin}

if temp > THRESHOLD:
  pin(${outPin}).value(1)
  oled.print("CANH BAO: {temp}C")
  print("Cảnh báo nhiệt cao:", temp)
else:
  pin(${outPin}).value(0)
  oled.print("ON DINH: {temp}C")
  print("Nhiệt độ bình thường:", temp)
`;
  }

  // C++ (.ino)
  if (templateId === 'blink') {
    return `// ${boardSpec.nameVi} - Nháy LED cơ bản
const int LED_PIN = ${outPin};

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED HIGH");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED LOW");
  delay(500);
}
`;
  }
  if (templateId === 'servo_sweep') {
    return `// ${boardSpec.nameVi} - Cửa tự động Servo + Siêu âm
#include <Servo.h>

const int TRIG_PIN = ${outPin};
const int SERVO_PIN = ${auxPin};
const int THRESHOLD = 45;
Servo gateServo;

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  gateServo.attach(SERVO_PIN);
}

void loop() {
  if (sensor >= THRESHOLD) {
    digitalWrite(TRIG_PIN, HIGH);
    servo.write(150);
    Serial.println("Phát hiện vật cản -> Mở Servo 150°");
  } else {
    digitalWrite(TRIG_PIN, LOW);
    servo.write(20);
    Serial.println("An toàn -> Đóng Servo 20°");
  }
}
`;
  }
  if (templateId === 'oled_serial') {
    return `// ${boardSpec.nameVi} - Hiển thị OLED I2C & Serial
#include <Wire.h>
#include <Adafruit_SSD1306.h>

const int SCL_PIN = ${sclPin};
const int SDA_PIN = ${sdaPin};

void setup() {
  Serial.begin(115200);
  Wire.begin(SDA_PIN, SCL_PIN);
}

void loop() {
  oled.print("VAL: {temp}C");
  Serial.println("OLED đang hiển thị dữ liệu cảm biến");
}
`;
  }
  return `// ${boardSpec.nameVi} - Giám sát IoT & Cảnh báo
#include <DHT.h>
#include <Adafruit_SSD1306.h>

const int ALERT_PIN = ${outPin};
const int BUZZ_PIN = ${auxPin};
const int THRESHOLD = 40;

void setup() {
  Serial.begin(115200);
  pinMode(ALERT_PIN, OUTPUT);
  pinMode(BUZZ_PIN, OUTPUT);
}

void loop() {
  if (temp > THRESHOLD) {
    digitalWrite(ALERT_PIN, HIGH);
    digitalWrite(BUZZ_PIN, HIGH);
    oled.print("HOT {temp}C!");
    Serial.println("Cảnh báo quá nhiệt: bật LED & Còi");
  } else {
    digitalWrite(ALERT_PIN, LOW);
    digitalWrite(BUZZ_PIN, LOW);
    oled.print("OK {temp}C");
    Serial.println("Trạng thái ổn định");
  }
}
`;
}

export function getDefaultBoardCode(
  boardSpec: MokxiPartSpec,
  kitId?: string,
  lang?: BoardCodeLang
): string {
  const effectiveLang = lang ?? getDefaultBoardLanguage(boardSpec.id);
  if (kitId === 'smart_door') {
    return getBoardCodeTemplate('servo_sweep', boardSpec, effectiveLang);
  }
  if (kitId === 'digital_shift') {
    return getBoardCodeTemplate('blink', boardSpec, effectiveLang);
  }
  return getBoardCodeTemplate('sensor_alarm', boardSpec, effectiveLang);
}

export function serializeCircuitDiagramJson(
  parts: PlacedWorkbenchPart[],
  wires: WorkbenchWire[]
): string {
  const payload = {
    version: 1,
    editor: 'uniknow-3d-lab',
    parts: parts.map((p) => ({
      id: p.uid,
      type: p.partId,
      x: Math.round(p.pos[0] * 100) / 100,
      z: Math.round(p.pos[2] * 100) / 100,
      rotDeg: Math.round((p.rotY * 180) / Math.PI),
    })),
    connections: wires.map((w) => [
      `${w.fromUid}:${w.fromPin || 'OUT'}`,
      `${w.toUid}:${w.toPin || 'IN'}`,
    ]),
  };
  return JSON.stringify(payload, null, 2);
}

function checkBalancedBrackets(code: string): boolean {
  let curly = 0;
  let paren = 0;
  let inStr: string | null = null;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (inStr) {
      if (ch === inStr && code[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '{') curly++;
    else if (ch === '}') {
      curly--;
      if (curly < 0) return false;
    } else if (ch === '(') paren++;
    else if (ch === ')') {
      paren--;
      if (paren < 0) return false;
    }
  }
  return curly === 0 && paren === 0;
}

function extractNumericReadout(readout: string, fallback: number): number {
  const m = /-?\d+(\.\d+)?/.exec(readout);
  return m ? Number(m[0]) : fallback;
}

function resolveVarsAndNumbers(code: string, ctx: BoardCodeContext): Record<string, string> {
  const vars: Record<string, string> = {};
  const tempNum = extractNumericReadout(ctx.sensorReadout, ctx.sensorPercent);
  vars.temp = String(tempNum);
  vars.nhiet = String(tempNum);
  vars.sensor = String(ctx.sensorPercent);
  vars.val = String(ctx.sensorPercent);
  vars.dist = String(tempNum);
  vars.button = ctx.buttonPressed ? '1' : '0';
  vars.btn = ctx.buttonPressed ? '1' : '0';

  const lines = code.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    const defM = /^#define\s+([A-Za-z_]\w*)\s+([^\s/]+)/.exec(line);
    if (defM) {
      vars[defM[1]] = defM[2];
      continue;
    }
    const cppVarM = /^(?:const\s+)?(?:int|float|double|uint8_t|uint16_t|bool)\s+([A-Za-z_]\w*)\s*=\s*([^;]+);/.exec(line);
    if (cppVarM) {
      vars[cppVarM[1]] = cppVarM[2].trim();
      continue;
    }
    const pyVarM = /^([A-Za-z_]\w*)\s*=\s*([^#\n]+)$/.exec(line);
    if (pyVarM && !pyVarM[2].includes('(')) {
      vars[pyVarM[1]] = pyVarM[2].trim();
    }
  }
  return vars;
}

function resolveToken(tok: string, vars: Record<string, string>): string {
  const clean = tok.trim();
  return vars[clean] ?? clean;
}

function evalCondition(cond: string, vars: Record<string, string>, ctx: BoardCodeContext): boolean {
  const cmpM = /^([A-Za-z_]\w*)\s*(>=|<=|>|<|==|!=)\s*([A-Za-z0-9_.]+)$/.exec(cond.trim());
  if (!cmpM) {
    const t = cond.trim().toLowerCase();
    if (t === 'true' || t === '1') return true;
    if (t === 'false' || t === '0') return false;
    if (/button|btn/.test(t)) return ctx.buttonPressed;
    return ctx.sensorPercent >= 50;
  }
  const left = Number(resolveToken(cmpM[1], vars));
  const right = Number(resolveToken(cmpM[3], vars));
  if (!Number.isFinite(left) || !Number.isFinite(right)) return true;
  switch (cmpM[2]) {
    case '>':
      return left > right;
    case '>=':
      return left >= right;
    case '<':
      return left < right;
    case '<=':
      return left <= right;
    case '==':
      return left === right;
    case '!=':
      return left !== right;
    default:
      return false;
  }
}

function applyBlockStatements(
  block: string,
  vars: Record<string, string>,
  ctx: BoardCodeContext,
  pinOverrides: Record<string, number>,
  serialLines: string[]
): string | undefined {
  let displayOverride: string | undefined;

  // digitalWrite(PIN, HIGH/LOW/1/0)
  const dwRe = /digitalWrite\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = dwRe.exec(block)) !== null) {
    const pin = resolveToken(m[1], vars);
    const valRaw = resolveToken(m[2], vars).toUpperCase();
    pinOverrides[pin] = valRaw === 'HIGH' || valRaw === '1' || valRaw === 'TRUE' ? 1 : 0;
  }

  // Python pin(PIN).value(1/0)
  const pyPinRe = /pin\s*\(\s*([^)]+)\s*\)\.value\s*\(\s*([^)]+)\s*\)/gi;
  while ((m = pyPinRe.exec(block)) !== null) {
    const pin = resolveToken(m[1], vars);
    const valRaw = resolveToken(m[2], vars).toUpperCase();
    pinOverrides[pin] = valRaw === '1' || valRaw === 'HIGH' || valRaw === 'TRUE' ? 1 : 0;
  }

  // analogWrite(PIN, 0..255)
  const awRe = /analogWrite\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g;
  while ((m = awRe.exec(block)) !== null) {
    const pin = resolveToken(m[1], vars);
    const num = Number(resolveToken(m[2], vars));
    if (Number.isFinite(num)) {
      pinOverrides[pin] = Math.max(0, Math.min(1, num / 255));
    }
  }

  // servo.write(angle)
  const srvRe = /\b\w*servo\w*\.write\s*\(\s*([^)]+)\s*\)/gi;
  while ((m = srvRe.exec(block)) !== null) {
    const ang = Number(resolveToken(m[1], vars));
    if (Number.isFinite(ang)) {
      const level = Math.max(0.05, Math.min(1, ang / 180));
      const servoPin = vars.SERVO_PIN || '10';
      pinOverrides[servoPin] = level;
      pinOverrides.PWM = level;
    }
  }

  // oled.print("...") / oled.text("...") / lcd.print("...")
  const oledRe = /\b(?:oled|display|lcd)\.(?:print|println|text)\s*\(\s*"([^"]*)"/gi;
  while ((m = oledRe.exec(block)) !== null) {
    displayOverride = m[1].replace(/\{([A-Za-z_]\w*)\}/g, (_, k) => vars[k] ?? k);
  }

  // Serial.println("...") / print("...")
  const serRe = /\b(?:Serial\.println|Serial\.print|print)\s*\(\s*"([^"]*)"/g;
  while ((m = serRe.exec(block)) !== null) {
    const msg = m[1].replace(/\{([A-Za-z_]\w*)\}/g, (_, k) => vars[k] ?? k);
    serialLines.push(msg);
  }

  return displayOverride;
}

function extractBracedBlock(src: string, openIdx: number): { body: string; endIdx: number } {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (ch === inStr && src[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { body: src.slice(openIdx + 1, i), endIdx: i };
      }
    }
  }
  return { body: src.slice(openIdx + 1), endIdx: src.length - 1 };
}

export function executeBoardCode(code: string, ctx: BoardCodeContext): BoardCodeExecutionResult {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      ok: false,
      diagnostics: ['Code đang trống. Hãy viết lệnh hoặc chọn Mẫu code.'],
      serialLines: [],
      pinOverrides: {},
      summaryVi: 'Code trống',
    };
  }

  if (!checkBalancedBrackets(trimmed)) {
    return {
      ok: false,
      diagnostics: ['Lỗi cú pháp: dấu ngoặc { } hoặc ( ) chưa cân bằng.'],
      serialLines: ['[LỖI] Kiểm tra lại dấu ngoặc { } / ( ) trong code.'],
      pinOverrides: {},
      summaryVi: 'Lỗi cú pháp',
    };
  }

  const vars = resolveVarsAndNumbers(trimmed, ctx);
  const pinOverrides: Record<string, number> = {};
  const serialLines: string[] = [];
  let displayOverride: string | undefined;

  // Check if/else branch (C++ style with brace-balanced extraction)
  const cppIfHeader = /\bif\s*\(([^)]+)\)\s*\{/.exec(trimmed);
  const pyIfElse = !cppIfHeader
    ? /if\s+([^:\n]+):\s*\n([\s\S]*?)(?:\n\s*else:\s*\n([\s\S]*))?$/.exec(trimmed)
    : null;

  if (cppIfHeader) {
    const openIdx = cppIfHeader.index + cppIfHeader[0].length - 1;
    const ifBlock = extractBracedBlock(trimmed, openIdx);
    const afterIf = trimmed.slice(ifBlock.endIdx + 1);
    const elseHeader = /^\s*else\s*\{/.exec(afterIf);
    const elseBody = elseHeader
      ? extractBracedBlock(afterIf, elseHeader[0].length - 1).body
      : '';
    const condOk = evalCondition(cppIfHeader[1], vars, ctx);
    const chosenBlock = condOk ? ifBlock.body : elseBody;
    displayOverride = applyBlockStatements(chosenBlock, vars, ctx, pinOverrides, serialLines);
  } else if (pyIfElse) {
    const condOk = evalCondition(pyIfElse[1], vars, ctx);
    const chosenBlock = condOk ? pyIfElse[2] : pyIfElse[3] || '';
    displayOverride = applyBlockStatements(chosenBlock, vars, ctx, pinOverrides, serialLines);
  } else {
    // Check blink pattern (both HIGH and LOW + delay/sleep)
    const hasHigh = /HIGH|value\(1\)/.test(trimmed);
    const hasLow = /LOW|value\(0\)/.test(trimmed);
    const hasDelay = /delay\s*\(|sleep\s*\(/.test(trimmed);
    displayOverride = applyBlockStatements(trimmed, vars, ctx, pinOverrides, serialLines);
    if (hasHigh && hasLow && hasDelay) {
      const activePin = vars.LED_PIN || ctx.boardSpec.pins.find((p) => /^\d+$/.test(p)) || '2';
      pinOverrides[activePin] = ctx.clockTick;
      serialLines.length = 0;
      serialLines.push(`Pin ${activePin} -> ${ctx.clockTick === 1 ? 'HIGH (1)' : 'LOW (0)'}`);
    }
  }

  // Handle interactive Serial command
  if (ctx.serialCommand) {
    const cmd = ctx.serialCommand.trim().toUpperCase();
    if (cmd === 'STATUS') {
      serialLines.push(
        `[STATUS] ${ctx.boardSpec.nameVi} · Sensor=${ctx.sensorReadout || `${ctx.sensorPercent}%`} · Pins=${JSON.stringify(pinOverrides)}`
      );
    } else if (cmd === 'ON' || cmd === 'HIGH') {
      const p = vars.LED_PIN || vars.ALERT_PIN || ctx.boardSpec.pins.find((x) => /^\d+$/.test(x)) || '2';
      pinOverrides[p] = 1;
      serialLines.push(`[CMD] Đã bật chân ${p} = HIGH`);
    } else if (cmd === 'OFF' || cmd === 'LOW') {
      const p = vars.LED_PIN || vars.ALERT_PIN || ctx.boardSpec.pins.find((x) => /^\d+$/.test(x)) || '2';
      pinOverrides[p] = 0;
      serialLines.push(`[CMD] Đã tắt chân ${p} = LOW`);
    } else if (cmd === 'HELP') {
      serialLines.push('[HELP] Lệnh hỗ trợ: STATUS, ON, OFF');
    } else {
      serialLines.push(`[RX] Nhận lệnh: "${ctx.serialCommand.trim()}"`);
    }
  }

  return {
    ok: true,
    diagnostics: [],
    serialLines,
    pinOverrides,
    displayOverride,
    summaryVi: `Đang chạy (${Object.keys(pinOverrides).length} chân điều khiển)`,
  };
}
