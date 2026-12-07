import type { BoardCodeExecutionResult } from './boardCodeRuntime';
import { getMokxiPartById, type MokxiPartSpec } from './mokxiPartsCatalog';
import { isGroundPinName } from './workbench3dWiring';
import { applyCircuitSignals } from './workbenchSignalSimulation';
export { buildBoardCodeContext } from './workbenchSignalSimulation';

export interface PlacedWorkbenchPart {
  uid: string;
  partId: string;
  slotIndex: number;
  pos: [number, number, number];
  rotY: number;
  toggleOn: boolean;
  analogValue: number; // 0..100
}

export interface WorkbenchWire {
  id: string;
  fromUid: string;
  toUid: string;
  fromPin?: string;
  toPin?: string;
}

export interface PartRuntimeState {
  active: boolean;
  level: number; // 0..1
  voltage: number;
  readout: string;
  statusVi: string;
  powered?: boolean;
  servoAngle?: number;
  motorSpeed?: number;
  frequencyHz?: number;
  displayLines?: string[];
  controlPins?: string[];
}

export interface WorkbenchEvalResult {
  states: Record<string, PartRuntimeState>;
  wireStates: Record<string, boolean>;
  activeCount: number;
  poweredCount: number;
  pinLevels?: Record<string, Record<string, number>>;
}

export interface WorkbenchStarterKit {
  id: string;
  label: string;
  description: string;
  parts: Array<{
    uid: string;
    partId: string;
    slotIndex: number;
    toggleOn?: boolean;
    analogValue?: number;
  }>;
  wires: WorkbenchWire[];
}

const GRID_XS = [-4.2, -2.1, 0, 2.1, 4.2];
const GRID_ZS = [-1.75, 0, 1.75];

export function getSlotPosition(slotIndex: number): [number, number, number] {
  const safe = Math.max(0, Math.floor(slotIndex));
  if (safe < 15) {
    const col = safe % 5;
    const row = Math.floor(safe / 5);
    return [GRID_XS[col], 0, GRID_ZS[row]];
  }
  const extra = safe - 15;
  const col = extra % 5;
  const ring = Math.floor(extra / 5) + 1;
  const z = ring % 2 === 1 ? -2.65 - (ring - 1) * 0.6 : 2.65 + (ring - 2) * 0.6;
  return [GRID_XS[col], 0, z];
}

export function findFreeSlotIndex(parts: PlacedWorkbenchPart[]): number {
  const used = new Set(parts.map((p) => p.slotIndex));
  let idx = 0;
  while (used.has(idx)) idx++;
  return idx;
}

let uidCounter = 1;

export function createPlacedPart(
  partId: string,
  existingParts: PlacedWorkbenchPart[],
  overrides: Partial<Omit<PlacedWorkbenchPart, 'partId'>> = {}
): PlacedWorkbenchPart {
  const spec = getMokxiPartById(partId);
  const slotIndex = overrides.slotIndex ?? findFreeSlotIndex(existingParts);
  const defaultToggle =
    spec?.simRole === 'power' ||
    spec?.simRole === 'board' ||
    spec?.simRole === 'clock' ||
    spec?.simRole === 'display';
  const uid = overrides.uid ?? `p_${partId}_${Date.now().toString(36)}_${uidCounter++}`;
  return {
    uid,
    partId,
    slotIndex,
    pos: overrides.pos ?? getSlotPosition(slotIndex),
    rotY: overrides.rotY ?? 0,
    toggleOn: overrides.toggleOn ?? Boolean(defaultToggle),
    analogValue: overrides.analogValue ?? 68,
  };
}

export function addWorkbenchPart(partId: string, parts: PlacedWorkbenchPart[]): PlacedWorkbenchPart[] {
  return [...parts, createPlacedPart(partId, parts)];
}

export function addWorkbenchWire(
  wires: WorkbenchWire[],
  fromUid: string,
  toUid: string,
  fromPin?: string,
  toPin?: string
): WorkbenchWire[] {
  if (!fromUid || !toUid || fromUid === toUid) return wires;
  const fPin = fromPin || '';
  const tPin = toPin || '';
  const exists = wires.some(
    (w) =>
      w.fromUid === fromUid &&
      w.toUid === toUid &&
      (w.fromPin || '') === fPin &&
      (w.toPin || '') === tPin
  );
  if (exists) return wires;
  const id = `w_${fromUid}_${fPin || 'p'}_${toUid}_${tPin || 'p'}`;
  return [...wires, { id, fromUid, toUid, fromPin, toPin }];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function formatSensorReadout(spec: MokxiPartSpec, val: number): string {
  const low = `${spec.id} ${spec.nameEn}`.toLowerCase();
  if (/dht|temp|tmp|lm35|ntc|thermo|mlx/.test(low)) {
    const temp = Math.round(15 + (val / 100) * 45);
    return `${temp}°C`;
  }
  if (/hcsr04|ultrasonic|sonar|vl53|distance|tof/.test(low)) {
    const cm = Math.round(5 + (val / 100) * 240);
    return `${cm}cm`;
  }
  if (/ldr|bh1750|light|lux|photo/.test(low)) {
    const lux = Math.round((val / 100) * 950);
    return `${lux} lx`;
  }
  if (/bmp|bme|press/.test(low)) {
    const hpa = Math.round(980 + (val / 100) * 60);
    return `${hpa}hPa`;
  }
  if (/mq|gas|co2|air/.test(low)) {
    const ppm = Math.round(250 + (val / 100) * 1400);
    return `${ppm}ppm`;
  }
  return `${Math.round(val)}%`;
}

function evaluateLogicGateFromName(spec: MokxiPartSpec, ins: number[], toggleOn: boolean): number {
  if (ins.length === 0) return toggleOn ? 1 : 0;
  const low = `${spec.id} ${spec.nameEn}`.toLowerCase();
  const a = ins[0] >= 0.5 ? 1 : 0;
  const b = (ins[1] ?? ins[0]) >= 0.5 ? 1 : 0;
  if (/74hc04|74ls04|\bnot\b|inverter/.test(low)) return a === 1 ? 0 : 1;
  if (/74hc00|74ls00|nand/.test(low)) return a === 1 && b === 1 ? 0 : 1;
  if (/74hc02|74ls02|\bnor\b/.test(low)) return a === 1 || b === 1 ? 0 : 1;
  if (/74hc86|74ls86|\bxor\b/.test(low)) return a !== b ? 1 : 0;
  if (/xnor/.test(low)) return a === b ? 1 : 0;
  if (/74hc32|74ls32|\bor\b/.test(low)) return a === 1 || b === 1 ? 1 : 0;
  if (/74hc08|74ls08|\band\b/.test(low)) return a === 1 && b === 1 ? 1 : 0;
  return ins.some((v) => v >= 0.5) ? 1 : 0;
}

function evaluateLegacyWorkbench(
  parts: PlacedWorkbenchPart[],
  wires: WorkbenchWire[],
  clockTick: 0 | 1,
  boardCodeResults?: Record<string, BoardCodeExecutionResult>
): WorkbenchEvalResult {
  const states: Record<string, PartRuntimeState> = {};
  const specs = new Map<string, MokxiPartSpec>();
  const incomingWiresByUid = new Map<string, WorkbenchWire[]>();

  for (const p of parts) {
    const spec = getMokxiPartById(p.partId);
    if (spec) specs.set(p.uid, spec);
    states[p.uid] = {
      active: false,
      level: 0,
      voltage: 0,
      readout: '0V',
      statusVi: 'Chờ tín hiệu',
    };
    incomingWiresByUid.set(p.uid, []);
  }

  for (const w of wires) {
    if (isGroundPinName(w.fromPin) || isGroundPinName(w.toPin)) continue;
    const list = incomingWiresByUid.get(w.toUid);
    if (list && states[w.fromUid]) list.push(w);
  }

  for (let pass = 0; pass < 8; pass++) {
    for (const p of parts) {
      const spec = specs.get(p.uid);
      if (!spec) {
        states[p.uid] = {
          active: p.toggleOn,
          level: p.toggleOn ? 1 : 0,
          voltage: p.toggleOn ? 5 : 0,
          readout: p.toggleOn ? 'ON' : 'OFF',
          statusVi: p.toggleOn ? 'Đang bật' : 'Đang tắt',
        };
        continue;
      }

      const inWires = incomingWiresByUid.get(p.uid) || [];
      const inSignals = inWires
        .map((w) => {
          const srcState = states[w.fromUid];
          if (!srcState) return null;
          const codeRes = boardCodeResults?.[w.fromUid];
          if (codeRes?.ok && w.fromPin && Object.prototype.hasOwnProperty.call(codeRes.pinOverrides, w.fromPin)) {
            const ov = clamp01(codeRes.pinOverrides[w.fromPin]);
            return {
              active: ov >= 0.25,
              level: ov,
              readout: srcState.readout,
            };
          }
          return {
            active: srcState.active,
            level: srcState.level,
            readout: srcState.readout,
          };
        })
        .filter((x): x is { active: boolean; level: number; readout: string } => Boolean(x));

      const hasWireIn = inSignals.length > 0;
      const maxInLevel = hasWireIn ? Math.max(...inSignals.map((s) => s.level)) : 0;
      const anyInActive = inSignals.some((s) => s.active);
      const firstReadout = inSignals.find((s) => s.readout && s.readout !== '0V')?.readout || '';

      switch (spec.simRole) {
        case 'ground': {
          states[p.uid] = {
            active: false,
            level: 0,
            voltage: 0,
            readout: 'GND',
            statusVi: 'Nối đất 0V',
          };
          break;
        }
        case 'power': {
          const active = p.toggleOn;
          const voltage = spec.nominalVoltage ?? 5;
          const readout = active ? `${voltage.toFixed(1)}V` : '0.0V';
          states[p.uid] = {
            active,
            level: active ? 1 : 0,
            voltage: active ? voltage : 0,
            readout,
            statusVi: active ? `Đang cấp ${readout}` : 'Đã ngắt nguồn',
          };
          break;
        }
        case 'clock': {
          const active = p.toggleOn && clockTick === 1;
          states[p.uid] = {
            active,
            level: active ? 1 : 0,
            voltage: active ? 5 : 0,
            readout: active ? 'CLK 1' : 'CLK 0',
            statusVi: p.toggleOn ? (active ? 'Xung HIGH (1Hz)' : 'Xung LOW (1Hz)') : 'Tạm dừng xung',
          };
          break;
        }
        case 'input_bool': {
          const active = p.toggleOn;
          states[p.uid] = {
            active,
            level: active ? 1 : 0,
            voltage: active ? 5 : 0,
            readout: active ? 'HIGH 1' : 'LOW 0',
            statusVi: active ? 'Đang bật (HIGH)' : 'Đang tắt (LOW)',
          };
          break;
        }
        case 'input_analog':
        case 'sensor': {
          const level = clamp01(p.analogValue / 100);
          const active = level >= 0.45;
          const v = round2(level * 5);
          const readout = formatSensorReadout(spec, p.analogValue);
          states[p.uid] = {
            active,
            level,
            voltage: v,
            readout,
            statusVi: `${readout} · ${v}V`,
          };
          break;
        }
        case 'board': {
          const codeRes = boardCodeResults?.[p.uid];
          const powered = p.toggleOn || anyInActive;
          const level = powered ? (hasWireIn ? clamp01(Math.max(0.35, maxInLevel)) : 1) : 0;
          const active = powered && (!hasWireIn || anyInActive);
          const v = powered ? 3.3 : 0;
          const readout = active
            ? codeRes?.displayOverride || firstReadout || 'MCU RUN'
            : powered
            ? 'MCU IDLE'
            : 'MCU OFF';
          states[p.uid] = {
            active,
            level,
            voltage: v,
            readout,
            statusVi: active ? `Đang chạy (${readout})` : powered ? 'Chờ đầu vào' : 'Chưa cấp nguồn',
          };
          break;
        }
        case 'logic': {
          const outBit = evaluateLogicGateFromName(
            spec,
            inSignals.map((s) => s.level),
            p.toggleOn
          );
          const active = outBit === 1;
          states[p.uid] = {
            active,
            level: outBit,
            voltage: active ? 5 : 0,
            readout: active ? 'Q=1' : 'Q=0',
            statusVi: active ? 'Ngõ ra HIGH (1)' : 'Ngõ ra LOW (0)',
          };
          break;
        }
        case 'analog':
        case 'module':
        case 'passive': {
          const level = hasWireIn
            ? clamp01(spec.id === 'resistor' ? maxInLevel * 0.85 : maxInLevel)
            : p.toggleOn
            ? 1
            : 0;
          const active = level >= 0.25;
          const v = round2(level * 5);
          states[p.uid] = {
            active,
            level,
            voltage: v,
            readout: firstReadout || `${v}V`,
            statusVi: active ? `Dẫn tín hiệu ${v}V` : 'Chờ tín hiệu',
          };
          break;
        }
        case 'output': {
          const level = hasWireIn ? clamp01(maxInLevel) : p.toggleOn ? 1 : 0;
          const active = level >= 0.25;
          const v = round2(level * (spec.nominalVoltage ?? 5));
          const pct = Math.round(level * 100);
          states[p.uid] = {
            active,
            level,
            voltage: v,
            readout: active ? `${pct}%` : 'OFF',
            statusVi: active ? `Đang kích hoạt (${pct}%)` : 'Đang tắt',
          };
          break;
        }
        case 'display': {
          const active = hasWireIn ? anyInActive || maxInLevel >= 0.25 : p.toggleOn;
          const level = hasWireIn ? clamp01(maxInLevel) : p.toggleOn ? 1 : 0;
          const readout = active ? firstReadout || 'OK 5.0V' : 'STANDBY';
          states[p.uid] = {
            active,
            level,
            voltage: active ? 3.3 : 0,
            readout,
            statusVi: active ? `Hiển thị: ${readout}` : 'Màn hình chờ',
          };
          break;
        }
      }
    }
  }

  const wireStates: Record<string, boolean> = {};
  for (const w of wires) {
    const isGnd = isGroundPinName(w.fromPin) || isGroundPinName(w.toPin);
    if (isGnd) {
      wireStates[w.id] = false;
      continue;
    }
    const codeRes = boardCodeResults?.[w.fromUid];
    if (codeRes?.ok && w.fromPin && Object.prototype.hasOwnProperty.call(codeRes.pinOverrides, w.fromPin)) {
      wireStates[w.id] = codeRes.pinOverrides[w.fromPin] >= 0.25;
    } else {
      wireStates[w.id] = Boolean(states[w.fromUid]?.active);
    }
  }

  const allStates = Object.values(states);
  return {
    states,
    wireStates,
    activeCount: allStates.filter((s) => s.active).length,
    poweredCount: allStates.filter((s) => s.voltage > 0).length,
  };
}

/** Reuses the educational gate evaluator, then resolves real terminal nets for hardware. */
export function evaluateWorkbench(
  parts: PlacedWorkbenchPart[], wires: WorkbenchWire[], clockTick: 0 | 1,
  boardCodeResults?: Record<string, BoardCodeExecutionResult>, running = true
): WorkbenchEvalResult {
  return applyCircuitSignals(parts, wires, clockTick, boardCodeResults, evaluateLegacyWorkbench(parts, wires, clockTick, boardCodeResults), running);
}

export const WORKBENCH_STARTER_KITS: readonly WorkbenchStarterKit[] = [
  {
    id: 'iot_temp',
    label: 'IoT Nhiệt độ',
    description: 'DHT22 [VCC/GND/DATA] → ESP32-C3 → OLED SSD1306 + LED & Còi báo',
    parts: [
      { uid: 'kit_dht', partId: 'dht', slotIndex: 5, analogValue: 74 },
      { uid: 'kit_esp', partId: 'esp32c3', slotIndex: 7, toggleOn: true },
      { uid: 'kit_oled', partId: 'ssd1306', slotIndex: 4, toggleOn: true },
      { uid: 'kit_led', partId: 'led', slotIndex: 9 },
      { uid: 'kit_buz', partId: 'buzzer', slotIndex: 14 },
    ],
    wires: [
      { id: 'w1', fromUid: 'kit_dht', fromPin: 'VCC', toUid: 'kit_esp', toPin: '3V3' },
      { id: 'w2', fromUid: 'kit_dht', fromPin: 'GND', toUid: 'kit_esp', toPin: 'GND' },
      { id: 'w3', fromUid: 'kit_dht', fromPin: 'DATA', toUid: 'kit_esp', toPin: '2' },
      { id: 'w4', fromUid: 'kit_esp', fromPin: '3V3b', toUid: 'kit_oled', toPin: 'VCC' },
      { id: 'w5', fromUid: 'kit_esp', fromPin: 'GNDb', toUid: 'kit_oled', toPin: 'GND' },
      { id: 'w6', fromUid: 'kit_esp', fromPin: '3', toUid: 'kit_oled', toPin: 'SCL' },
      { id: 'w7', fromUid: 'kit_esp', fromPin: '0', toUid: 'kit_oled', toPin: 'SDA' },
      { id: 'w8', fromUid: 'kit_esp', fromPin: '6', toUid: 'kit_led', toPin: 'A' },
      { id: 'w9', fromUid: 'kit_esp', fromPin: '7', toUid: 'kit_buz', toPin: '1' },
      { id: 'w10', fromUid: 'kit_esp', fromPin: 'GNDc', toUid: 'kit_led', toPin: 'C' },
      { id: 'w11', fromUid: 'kit_esp', fromPin: 'GNDd', toUid: 'kit_buz', toPin: '2' },
    ],
  },
  {
    id: 'smart_door',
    label: 'Siêu âm & Servo',
    description: 'HC-SR04 + Nút nhấn → Arduino Uno → Servo & LED',
    parts: [
      { uid: 'kit_sonic', partId: 'hcsr04', slotIndex: 0, analogValue: 66 },
      { uid: 'kit_btn', partId: 'pushbutton', slotIndex: 10, toggleOn: true },
      { uid: 'kit_uno', partId: 'uno', slotIndex: 7, toggleOn: true },
      { uid: 'kit_servo', partId: 'servo', slotIndex: 4 },
      { uid: 'kit_led2', partId: 'led', slotIndex: 14 },
    ],
    wires: [
      { id: 'w1', fromUid: 'kit_sonic', fromPin: 'GND', toUid: 'kit_uno', toPin: 'GND' },
      { id: 'w2', fromUid: 'kit_sonic', fromPin: 'TRIG', toUid: 'kit_uno', toPin: '13' },
      { id: 'w3', fromUid: 'kit_sonic', fromPin: 'ECHO', toUid: 'kit_uno', toPin: '12' },
      { id: 'w4', fromUid: 'kit_btn', fromPin: '1a', toUid: 'kit_uno', toPin: '11' },
      { id: 'w5', fromUid: 'kit_uno', fromPin: '10', toUid: 'kit_servo', toPin: 'PWM' },
      { id: 'w6', fromUid: 'kit_uno', fromPin: 'GND', toUid: 'kit_servo', toPin: 'GND' },
      { id: 'w7', fromUid: 'kit_uno', fromPin: '13', toUid: 'kit_led2', toPin: 'A' },
      { id: 'w8', fromUid: 'kit_uno', fromPin: '5V', toUid: 'kit_servo', toPin: 'VCC' },
      { id: 'w9', fromUid: 'kit_uno', fromPin: '5V', toUid: 'kit_sonic', toPin: 'VCC' },
      { id: 'w10', fromUid: 'kit_uno', fromPin: 'GNDb', toUid: 'kit_led2', toPin: 'C' },
    ],
  },
  {
    id: 'pot_servo_pwm',
    label: 'Biến trở · Servo · Quạt',
    description: 'Xoay biến trở GPIO2 → Servo GPIO6 (0–180°), quạt L9110 GPIO7/8 và LED PWM GPIO10',
    parts: [
      { uid: 'pot_esp', partId: 'esp32c3', slotIndex: 7, toggleOn: true },
      { uid: 'pot_input', partId: 'potentiometer', slotIndex: 5, analogValue: 50 },
      { uid: 'pot_servo', partId: 'servo', slotIndex: 4 },
      { uid: 'pot_fan', partId: 'fanmodule', slotIndex: 9 },
      { uid: 'pot_led', partId: 'led', slotIndex: 14 },
    ],
    wires: [
      { id: 'pot_vcc', fromUid: 'pot_esp', fromPin: '3V3', toUid: 'pot_input', toPin: '1' },
      { id: 'pot_gnd', fromUid: 'pot_esp', fromPin: 'GND', toUid: 'pot_input', toPin: '3' },
      { id: 'pot_adc', fromUid: 'pot_input', fromPin: '2', toUid: 'pot_esp', toPin: '2' },
      { id: 'pot_servo_vcc', fromUid: 'pot_esp', fromPin: '5V', toUid: 'pot_servo', toPin: 'VCC' },
      { id: 'pot_servo_gnd', fromUid: 'pot_esp', fromPin: 'GNDb', toUid: 'pot_servo', toPin: 'GND' },
      { id: 'pot_servo_pwm', fromUid: 'pot_esp', fromPin: '6', toUid: 'pot_servo', toPin: 'PWM' },
      { id: 'pot_fan_vcc', fromUid: 'pot_esp', fromPin: '5Vb', toUid: 'pot_fan', toPin: 'VCC' },
      { id: 'pot_fan_gnd', fromUid: 'pot_esp', fromPin: 'GNDc', toUid: 'pot_fan', toPin: 'GND' },
      { id: 'pot_fan_a', fromUid: 'pot_esp', fromPin: '7', toUid: 'pot_fan', toPin: 'INA' },
      { id: 'pot_fan_b', fromUid: 'pot_esp', fromPin: '8', toUid: 'pot_fan', toPin: 'INB' },
      { id: 'pot_led_pwm', fromUid: 'pot_esp', fromPin: '10', toUid: 'pot_led', toPin: 'A' },
      { id: 'pot_led_gnd', fromUid: 'pot_esp', fromPin: 'GNDd', toUid: 'pot_led', toPin: 'C' },
    ],
  },
  {
    id: 'relay_light',
    label: 'Nút nhấn · Relay',
    description: 'Nút GPIO2 → ESP32 GPIO6 → Relay IN; tiếp điểm COM–NO đóng nguồn cho LED',
    parts: [
      { uid: 'relay_esp', partId: 'esp32c3', slotIndex: 7, toggleOn: true },
      { uid: 'relay_button', partId: 'pushbutton', slotIndex: 5, toggleOn: false },
      { uid: 'relay_module', partId: 'relay', slotIndex: 9 },
      { uid: 'relay_led', partId: 'led', slotIndex: 4 },
      { uid: 'relay_res', partId: 'resistor', slotIndex: 3 },
    ],
    wires: [
      { id: 'relay_button_supply', fromUid: 'relay_esp', fromPin: '3V3', toUid: 'relay_button', toPin: '2a' },
      { id: 'relay_button_input', fromUid: 'relay_button', fromPin: '1a', toUid: 'relay_esp', toPin: '2' },
      { id: 'relay_supply', fromUid: 'relay_esp', fromPin: '5V', toUid: 'relay_module', toPin: 'VCC' },
      { id: 'relay_ground', fromUid: 'relay_esp', fromPin: 'GND', toUid: 'relay_module', toPin: 'GND' },
      { id: 'relay_control', fromUid: 'relay_esp', fromPin: '6', toUid: 'relay_module', toPin: 'IN' },
      { id: 'relay_common', fromUid: 'relay_esp', fromPin: '3V3b', toUid: 'relay_module', toPin: 'COM' },
      { id: 'relay_no', fromUid: 'relay_module', fromPin: 'NO', toUid: 'relay_res', toPin: '1' },
      { id: 'relay_lamp', fromUid: 'relay_res', fromPin: '2', toUid: 'relay_led', toPin: 'A' },
      { id: 'relay_lamp_ground', fromUid: 'relay_led', fromPin: 'C', toUid: 'relay_esp', toPin: 'GNDb' },
    ],
  },
  {
    id: 'digital_shift',
    label: 'Xung 74HC595',
    description: 'Xung Clock 1Hz → IC 74HC595 → LED 7 đoạn TM1637 & LED',
    parts: [
      { uid: 'kit_clk', partId: 'clock', slotIndex: 5, toggleOn: true },
      { uid: 'kit_ic', partId: '74hc595', slotIndex: 7 },
      { uid: 'kit_res', partId: 'resistor', slotIndex: 8 },
      { uid: 'kit_tm', partId: 'tm1637', slotIndex: 4, toggleOn: true },
      { uid: 'kit_led3', partId: 'led', slotIndex: 9 },
    ],
    wires: [
      { id: 'w1', fromUid: 'kit_clk', fromPin: 'OUT', toUid: 'kit_ic', toPin: 'Q1' },
      { id: 'w2', fromUid: 'kit_ic', fromPin: 'Q2', toUid: 'kit_res', toPin: '1' },
      { id: 'w3', fromUid: 'kit_res', fromPin: '2', toUid: 'kit_led3', toPin: 'A' },
      { id: 'w4', fromUid: 'kit_ic', fromPin: 'Q3', toUid: 'kit_tm', toPin: 'CLK' },
      { id: 'w5', fromUid: 'kit_ic', fromPin: 'Q4', toUid: 'kit_tm', toPin: 'DIO' },
      { id: 'w6', fromUid: 'kit_ic', fromPin: 'GND', toUid: 'kit_tm', toPin: 'GND' },
    ],
  },
];
