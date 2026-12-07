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
  /** Simulation time, paused by the caller when simulation stops. */
  elapsedMs?: number;
  sensorConnected?: boolean;
  pinInputs?: Record<string, number>;
}

export interface BoardCodeExecutionResult {
  ok: boolean;
  diagnostics: string[];
  serialLines: string[];
  pinOverrides: Record<string, number>;
  displayOverride?: string;
  servoAngles?: Record<string, number>;
  toneFrequencies?: Record<string, number>;
  i2cPins?: { sda: string; scl: string };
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
  // The IoT kit reserves GPIO2 for DHT22 and GPIO0/3 for I2C.
  if (spec?.id === 'esp32c3') return { outPin: '6', auxPin: '7', sclPin: '3', sdaPin: '0' };
  if (spec?.id === 'uno') return { outPin: '13', auxPin: '10', sclPin: 'SCL', sdaPin: 'SDA' };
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
servo.attach(SERVO_PIN)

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
from machine import Pin, I2C
import dht

THRESHOLD = 40
ALERT_PIN = ${outPin}
BUZZ_PIN = ${auxPin}
DHT_PIN = 2
i2c = I2C(0, scl=Pin(${sclPin}), sda=Pin(${sdaPin}))

if temp > THRESHOLD:
  pin(${outPin}).value(1)
  pin(${auxPin}).value(1)
  oled.print("CANH BAO: {temp}C")
  print("Cảnh báo nhiệt cao:", temp)
else:
  pin(${outPin}).value(0)
  pin(${auxPin}).value(0)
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
    gateServo.write(150);
    Serial.println("Phát hiện vật cản -> Mở Servo 150°");
  } else {
    digitalWrite(TRIG_PIN, LOW);
    gateServo.write(20);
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
#include <Wire.h>

const int ALERT_PIN = ${outPin};
const int BUZZ_PIN = ${auxPin};
const int DHT_PIN = 2;
const int SDA_PIN = ${sdaPin};
const int SCL_PIN = ${sclPin};
const int THRESHOLD = 40;
DHT dht(DHT_PIN, DHT22);

void setup() {
  Serial.begin(115200);
  dht.begin();
  Wire.begin(SDA_PIN, SCL_PIN);
  pinMode(ALERT_PIN, OUTPUT);
  pinMode(BUZZ_PIN, OUTPUT);
}

void loop() {
  float temp = dht.readTemperature();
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
  if (kitId === 'pot_servo_pwm') {
    if (effectiveLang === 'python') return `# ESP32-C3: biến trở GPIO2 → Servo6 / quạt7,8 / LED10
from machine import ADC, Pin

POT_PIN = 2
SERVO_PIN = 6
FAN_A = 7
FAN_B = 8
LED_PIN = 10
servo.attach(SERVO_PIN)

raw = analogRead(POT_PIN)
angle = map(raw, 0, 4095, 0, 180)
duty = map(raw, 0, 4095, 0, 255)
servo.write(angle)
analogWrite(FAN_A, duty)
pin(FAN_B).value(0)
analogWrite(LED_PIN, duty)
print("ADC={raw} / Servo={angle} / PWM={duty}")
`;
    return `// ESP32-C3: xoay biến trở để điều khiển góc Servo và tốc độ quạt.
// Biến trở: 1=3V3, 2=GPIO2 (ADC), 3=GND.
// Servo: PWM=GPIO6; quạt L9110: INA=GPIO7, INB=GPIO8.
// Servo và quạt dùng nguồn 5V, cùng GND với ESP32; LED PWM=GPIO10.
#include <Servo.h>
const int POT_PIN = 2;
const int SERVO_PIN = 6;
const int FAN_A = 7;
const int FAN_B = 8;
const int LED_PIN = 10;
Servo servo;

void setup() {
  Serial.begin(115200);
  pinMode(FAN_A, OUTPUT);
  pinMode(FAN_B, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  servo.attach(SERVO_PIN);
}

void loop() {
  int raw = analogRead(POT_PIN);
  int angle = map(raw, 0, 4095, 0, 180);
  int duty = map(raw, 0, 4095, 0, 255);
  servo.write(angle);
  analogWrite(FAN_A, duty);
  digitalWrite(FAN_B, LOW);
  analogWrite(LED_PIN, duty);
  Serial.println("ADC={raw} / Servo={angle} / PWM={duty}");
}
`;
  }
  if (kitId === 'relay_light') {
    if (effectiveLang === 'python') return `# ESP32-C3: nút GPIO2 → relay GPIO6, tiếp điểm COM–NO cấp nguồn LED
from machine import Pin
BUTTON_PIN = 2
RELAY_PIN = 6
button = digitalRead(BUTTON_PIN)
if button == 1:
  pin(RELAY_PIN).value(1)
  print("RELAY ON: COM-NO đóng")
else:
  pin(RELAY_PIN).value(0)
  print("RELAY OFF: COM-NC đóng")
`;
    return `// Nút nhấn GPIO2; relay active-HIGH GPIO6.
// Relay VCC=5V, GND=GND; COM=3V3, NO→điện trở→LED→GND.
const int BUTTON_PIN = 2;
const int RELAY_PIN = 6;
void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLDOWN);
  pinMode(RELAY_PIN, OUTPUT);
}
void loop() {
  int button = digitalRead(BUTTON_PIN);
  if (button == 1) {
    digitalWrite(RELAY_PIN, HIGH);
    Serial.println("RELAY ON: COM-NO đóng");
  } else {
    digitalWrite(RELAY_PIN, LOW);
    Serial.println("RELAY OFF: COM-NC đóng");
  }
}
`;
  }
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

/** Small numeric expression parser for the supported educational code subset.
 * It reads only connected GPIO inputs and never executes user JavaScript. */
function evaluateNumericExpression(expression: string, vars: Record<string, string>, ctx: BoardCodeContext, depth = 0): number {
  if (depth > 16) return NaN;
  const tokens = expression.match(/(?:\d+(?:\.\d*)?|\.\d+)|[A-Za-z_]\w*|[()+\-*/%,]/g) || [];
  if (tokens.join('') !== expression.replace(/\s/g, '')) return NaN;
  let index = 0;
  const sum = (): number => {
    let value = product();
    while (tokens[index] === '+' || tokens[index] === '-') {
      const op = tokens[index++]; const right = product();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  };
  const product = (): number => {
    let value = primary();
    while (tokens[index] === '*' || tokens[index] === '/' || tokens[index] === '%') {
      const op = tokens[index++]; const right = primary();
      value = op === '*' ? value * right : op === '/' ? value / right : value % right;
    }
    return value;
  };
  const primary = (): number => {
    const token = tokens[index++];
    if (token === '+' || token === '-') return (token === '-' ? -1 : 1) * primary();
    if (token === '(') {
      const value = sum();
      if (tokens[index++] !== ')') return NaN;
      return value;
    }
    if (!token) return NaN;
    if (/^(?:\d|\.)/.test(token)) return Number(token);
    if (tokens[index] !== '(') {
      if (token === 'HIGH' || token === 'true') return 1;
      if (token === 'LOW' || token === 'false') return 0;
      return vars[token] !== undefined ? evaluateNumericExpression(vars[token], vars, ctx, depth + 1) : NaN;
    }
    index++;
    if (token === 'analogRead' || token === 'digitalRead') {
      const pin = resolveToken(tokens[index++] || '', vars);
      if (tokens[index++] !== ')') return NaN;
      const level = Math.max(0, Math.min(1, ctx.pinInputs?.[pin] ?? 0));
      const adcMax = /esp32/i.test(ctx.boardSpec.id) ? 4095 : 1023;
      return token === 'analogRead' ? Math.round(level * adcMax) : level >= .5 ? 1 : 0;
    }
    const args: number[] = [];
    if (tokens[index] !== ')') {
      do { args.push(sum()); } while (tokens[index] === ',' && ++index);
    }
    if (tokens[index++] !== ')') return NaN;
    if (token === 'map' && args.length === 5 && args[2] !== args[1]) return Math.trunc((args[0] - args[1]) * (args[4] - args[3]) / (args[2] - args[1]) + args[3]);
    if (token === 'constrain' && args.length === 3) return Math.max(args[1], Math.min(args[2], args[0]));
    if (token === 'abs' && args.length === 1) return Math.abs(args[0]);
    if (token === 'round' && args.length === 1) return Math.round(args[0]);
    return NaN;
  };
  const value = sum();
  return index === tokens.length && Number.isFinite(value) ? value : NaN;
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
      const expression = cppVarM[2].trim();
      if (/\.readTemperature\s*\(/.test(expression)) vars[cppVarM[1]] = String(tempNum);
      else {
        const value = evaluateNumericExpression(expression, vars, ctx);
        vars[cppVarM[1]] = Number.isFinite(value) ? String(value) : expression;
      }
      continue;
    }
    const pyVarM = /^([A-Za-z_]\w*)\s*=\s*([^#\n]+)$/.exec(line);
    if (pyVarM) {
      const expression = pyVarM[2].trim();
      const value = evaluateNumericExpression(expression, vars, ctx);
      if (Number.isFinite(value) || !expression.includes('(')) vars[pyVarM[1]] = Number.isFinite(value) ? String(value) : expression;
    }
  }
  return vars;
}

function resolveToken(tok: string, vars: Record<string, string>): string {
  const clean = tok.trim();
  let value = vars[clean] ?? clean;
  for (let i = 0; i < 8 && vars[value] !== undefined && vars[value] !== value; i++) value = vars[value];
  return value;
}

function evalCondition(cond: string, vars: Record<string, string>, ctx: BoardCodeContext): boolean {
  const cmpM = /^([A-Za-z_]\w*)\s*(>=|<=|>|<|==|!=)\s*([A-Za-z0-9_.]+)$/.exec(cond.trim());
  if (!cmpM) {
    const t = cond.trim().toLowerCase();
    if (t === 'true' || t === '1') return true;
    if (t === 'false' || t === '0') return false;
    if (/button|btn/.test(t)) return ctx.buttonPressed;
    return Number(resolveToken(cond, vars)) !== 0;
  }
  const left = Number(resolveToken(cmpM[1], vars));
  const right = Number(resolveToken(cmpM[3], vars));
  if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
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
  serialLines: string[],
  controls: { servoAngles: Record<string, number>; toneFrequencies: Record<string, number>; objectPins: Record<string, string>; servoPins: Record<string, string>; ledcTargets: Record<string, { pin: string; resolution: number; frequency: number }> }
): string | undefined {
  let displayOverride: string | undefined;
  const writes: Array<{ index: number; pin: string; level: number; angle?: number; frequency?: number }> = [];

  // digitalWrite(PIN, HIGH/LOW/1/0)
  const dwRe = /digitalWrite\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = dwRe.exec(block)) !== null) {
    const pin = resolveToken(m[1], vars);
    const valRaw = resolveToken(m[2], vars).toUpperCase();
    writes.push({ index: m.index, pin, level: valRaw === 'HIGH' || valRaw === '1' || valRaw === 'TRUE' ? 1 : 0 });
  }

  // Python pin(PIN).value(1/0)
  const pyPinRe = /pin\s*\(\s*([^)]+)\s*\)\.value\s*\(\s*([^)]+)\s*\)/gi;
  while ((m = pyPinRe.exec(block)) !== null) {
    const pin = resolveToken(m[1], vars);
    const valRaw = resolveToken(m[2], vars).toUpperCase();
    writes.push({ index: m.index, pin, level: valRaw === '1' || valRaw === 'HIGH' || valRaw === 'TRUE' ? 1 : 0 });
  }
  const pyObjectRe = /\b(\w+)\.(value|duty_u16|duty)\s*\(\s*([^()]+)\s*\)/g;
  while ((m = pyObjectRe.exec(block)) !== null) {
    const pin = controls.objectPins[m[1]];
    if (!pin) continue;
    const value = Number(resolveToken(m[3], vars));
    if (Number.isFinite(value)) writes.push({ index: m.index, pin, level: Math.max(0, Math.min(1, value / (m[2] === 'duty_u16' ? 65535 : m[2] === 'duty' ? 1023 : 1))) });
  }

  // analogWrite(PIN, 0..255)
  const awRe = /analogWrite\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g;
  while ((m = awRe.exec(block)) !== null) {
    const pin = resolveToken(m[1], vars);
    const num = Number(resolveToken(m[2], vars));
    if (Number.isFinite(num)) {
      writes.push({ index: m.index, pin, level: Math.max(0, Math.min(1, num / 255)) });
    }
  }

  // ESP32 Arduino 2.x addresses LEDC channels; 3.x addresses attached GPIOs.
  const ledcRe = /\b(ledcWrite|ledcWriteTone)\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g;
  while ((m = ledcRe.exec(block)) !== null) {
    const target = controls.ledcTargets[resolveToken(m[2], vars)];
    const value = Number(resolveToken(m[3], vars));
    if (!target || !Number.isFinite(value)) continue;
    const level = m[1] === 'ledcWriteTone' ? value > 0 ? 0.5 : 0 : Math.max(0, Math.min(1, value / (2 ** target.resolution - 1)));
    writes.push({ index: m.index, pin: target.pin, level, frequency: level > 0 ? m[1] === 'ledcWriteTone' ? Math.max(0, value) : target.frequency : 0 });
  }

  // servo.write(angle)
  const srvRe = /\b(\w*servo\w*)\.write\s*\(\s*([^)]+)\s*\)/gi;
  while ((m = srvRe.exec(block)) !== null) {
    const ang = Number(resolveToken(m[2], vars));
    if (Number.isFinite(ang)) {
      const servoPin = controls.servoPins[m[1]];
      if (servoPin) {
        writes.push({ index: m.index, pin: servoPin, angle: Math.max(0, Math.min(180, ang)), level: Math.max(0, Math.min(1, ang / 180)) });
      }
    }
  }
  const toneRe = /\b(tone|noTone)\s*\(\s*([^,)]+)(?:,\s*([^,)]+))?[^)]*\)/g;
  while ((m = toneRe.exec(block)) !== null) {
    const pin = resolveToken(m[2], vars);
    const frequency = m[1] === 'noTone' ? 0 : Number(resolveToken(m[3] || '880', vars));
    if (Number.isFinite(frequency)) {
      writes.push({ index: m.index, pin, frequency: Math.max(0, frequency), level: frequency > 0 ? 1 : 0 });
    }
  }
  for (const write of writes.sort((a, b) => a.index - b.index)) {
    pinOverrides[write.pin] = write.level;
    if (write.angle !== undefined) controls.servoAngles[write.pin] = write.angle;
    else delete controls.servoAngles[write.pin];
    if (write.frequency !== undefined) controls.toneFrequencies[write.pin] = write.frequency;
    else delete controls.toneFrequencies[write.pin];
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

/** Keep the executed branches in their original position so surrounding writes
 * and delays retain source order within the supported statement subset. */
function selectCppBranches(source: string, vars: Record<string, string>, ctx: BoardCodeContext): string {
  const masked = source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (literal) => ' '.repeat(literal.length));
  const header = /\bif\s*\(([^)]+)\)\s*\{/.exec(masked);
  if (!header) return source;
  const parseBranch = (offset: number): { chosen: string; end: number } => {
    const current = /^if\s*\(([^)]+)\)\s*\{/.exec(masked.slice(offset))!;
    const condition = source.slice(offset + current[0].indexOf('(') + 1, offset + current[0].lastIndexOf(')'));
    const yes = extractBracedBlock(source, offset + current[0].length - 1);
    let end = yes.endIdx + 1;
    let no = '';
    const elseHeader = /^\s*else\b\s*/.exec(masked.slice(end));
    if (elseHeader) {
      const next = end + elseHeader[0].length;
      if (masked[next] === '{') {
        const block = extractBracedBlock(source, next);
        no = block.body; end = block.endIdx + 1;
      } else if (/^if\s*\([^)]+\)\s*\{/.test(masked.slice(next))) {
        const branch = parseBranch(next);
        no = branch.chosen; end = branch.end;
      }
    }
    return { chosen: evalCondition(condition, vars, ctx) ? yes.body : no, end };
  };
  const branch = parseBranch(header.index);
  return source.slice(0, header.index) + '\n' + selectCppBranches(branch.chosen, vars, ctx) + '\n' + selectCppBranches(source.slice(branch.end), vars, ctx);
}

function selectPythonBranches(source: string, vars: Record<string, string>, ctx: BoardCodeContext): string {
  const lines = source.split(/\r?\n/);
  const output: string[] = [];
  const indent = (line: string) => /^\s*/.exec(line)![0].replace(/\t/g, '    ').length;
  let index = 0;
  while (index < lines.length) {
    const header = /^\s*if\s+([^:\n]+):\s*$/.exec(lines[index]);
    if (!header) { output.push(lines[index++]); continue; }
    const base = indent(lines[index]);
    let condition: string | undefined = header[1];
    let chosen: string[] | undefined;
    while (true) {
      const start = ++index;
      while (index < lines.length && (!lines[index].trim() || indent(lines[index]) > base)) index++;
      if (chosen === undefined && (condition === undefined || evalCondition(condition, vars, ctx))) chosen = lines.slice(start, index);
      const next = index < lines.length && indent(lines[index]) === base ? /^\s*(?:elif\s+([^:]+)|else):\s*$/.exec(lines[index]) : null;
      if (!next) break;
      condition = next[1];
    }
    if (chosen) output.push(selectPythonBranches(chosen.join('\n'), vars, ctx));
  }
  return output.join('\n');
}

export function executeBoardCode(code: string, ctx: BoardCodeContext): BoardCodeExecutionResult {
  const trimmed = code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').trim();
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
  const controls = {
    servoAngles: {} as Record<string, number>,
    toneFrequencies: {} as Record<string, number>,
    objectPins: {} as Record<string, string>,
    servoPins: {} as Record<string, string>,
    ledcTargets: {} as Record<string, { pin: string; resolution: number; frequency: number }>,
  };
  for (const m of trimmed.matchAll(/\b(\w+)\.attach\s*\(\s*([^,)]+)/g)) controls.servoPins[m[1]] = resolveToken(m[2], vars);
  for (const m of trimmed.matchAll(/\b(\w+)\s*=\s*(?:PWM\s*\(\s*)?Pin\s*\(\s*([^,)]+)/g)) controls.objectPins[m[1]] = resolveToken(m[2], vars);
  const ledcChannels: Record<string, { pin?: string; resolution: number; frequency: number }> = {};
  for (const m of trimmed.matchAll(/\b(ledcSetup|ledcAttachPin|ledcAttach)\s*\(\s*([^,)]+)\s*,\s*([^,)]+)(?:\s*,\s*([^,)]+))?\s*\)/g)) {
    const first = resolveToken(m[2], vars);
    const second = resolveToken(m[3], vars);
    if (m[1] === 'ledcAttachPin') {
      const channel = ledcChannels[second] ||= { resolution: 8, frequency: 1000 };
      channel.pin = first;
    } else {
      const frequency = Number(second), resolution = Number(resolveToken(m[4] || '8', vars));
      if (!Number.isFinite(frequency) || !Number.isInteger(resolution) || resolution < 1 || resolution > 20) continue;
      if (m[1] === 'ledcAttach') controls.ledcTargets[first] = { pin: first, resolution, frequency: Math.max(0, frequency) };
      else ledcChannels[first] = { ...ledcChannels[first], resolution, frequency: Math.max(0, frequency) };
    }
  }
  for (const [channel, target] of Object.entries(ledcChannels)) if (target.pin) controls.ledcTargets[channel] = { ...target, pin: target.pin };
  const apply = (body: string) => {
    // Execute the portion of the repeated loop reached at this simulation time.
    const delays = [...body.matchAll(/\b(delay|(?:time\.)?sleep)\s*\(\s*([\d.]+)\s*\)/g)];
    const duration = delays.reduce((sum, m) => sum + Number(m[2]) * (m[1] === 'delay' ? 1 : 1000), 0);
    if (duration > 0) {
      let phase = ((ctx.elapsedMs ?? (ctx.clockTick ? 0 : duration / 2)) % duration + duration) % duration;
      for (const m of delays) {
        const delay = Number(m[2]) * (m[1] === 'delay' ? 1 : 1000);
        if (phase < delay) { body = body.slice(0, m.index); break; }
        phase -= delay;
      }
    }
    return applyBlockStatements(body, vars, ctx, pinOverrides, serialLines, controls);
  };

  const executedStatements = selectPythonBranches(selectCppBranches(trimmed, vars, ctx), vars, ctx);
  displayOverride = apply(executedStatements);

  let i2cPins: BoardCodeExecutionResult['i2cPins'];
  const wireBegin = /Wire\.begin\s*\(\s*([^,)]+)\s*,\s*([^,)]+)/.exec(trimmed);
  const pySda = /sda\s*=\s*Pin\s*\(\s*([^,)]+)/.exec(trimmed);
  const pyScl = /scl\s*=\s*Pin\s*\(\s*([^,)]+)/.exec(trimmed);
  if (wireBegin) i2cPins = { sda: resolveToken(wireBegin[1], vars), scl: resolveToken(wireBegin[2], vars) };
  else if (pySda && pyScl) i2cPins = { sda: resolveToken(pySda[1], vars), scl: resolveToken(pyScl[1], vars) };
  else if (ctx.boardSpec.pins.includes('SDA') && ctx.boardSpec.pins.includes('SCL')) i2cPins = { sda: 'SDA', scl: 'SCL' };
  if (ctx.sensorConnected === false && /\b(?:temp|sensor)\b/.test(trimmed)) {
    displayOverride = 'SENSOR OFF';
    serialLines.push('[DHT] Cảm biến mất kết nối hoặc chưa cấp nguồn.');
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
    servoAngles: controls.servoAngles,
    toneFrequencies: controls.toneFrequencies,
    i2cPins,
    summaryVi: `Đang chạy (${Object.keys(pinOverrides).length} chân điều khiển)`,
  };
}
