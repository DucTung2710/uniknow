import type { BoardCodeContext, BoardCodeExecutionResult } from './boardCodeRuntime';
import { getMokxiPartById } from './mokxiPartsCatalog';
import type { PlacedWorkbenchPart, WorkbenchEvalResult, WorkbenchWire } from './workbench3dEngine';

const clamp = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
const groundPin = (pin: string) => /^(gnd\w*|v-|vss|-)$/i.test(pin);
const supplyPin = (pin: string) => /^(vcc\w*|3v3\w*|3\.3v|5v\w*|vin|v\+|vbus|\+|\+\d+v)$/i.test(pin);
const key = (uid: string, pin: string) => `${uid}:${pin}`;

/** Wires are electrical edges: their drawing direction never changes the circuit. */
function createPinNetwork(parts: PlacedWorkbenchPart[], wires: WorkbenchWire[]) {
  const parents = new Map<string, string>();
  const byUid = new Map(parts.map((part) => [part.uid, part]));
  const find = (node: string): string => {
    const parent = parents.get(node);
    if (!parent) { parents.set(node, node); return node; }
    if (parent === node) return node;
    const root = find(parent); parents.set(node, root); return root;
  };
  const union = (a: string, b: string) => parents.set(find(a), find(b));
  for (const part of parts) {
    const spec = getMokxiPartById(part.partId);
    for (const pin of spec?.pins || []) find(key(part.uid, pin));
    if (spec?.simRole === 'board') {
      const groups = [spec.pins.filter(groundPin), spec.pins.filter((pin) => /^3v3\w*$/i.test(pin)), spec.pins.filter((pin) => /^5v\w*$/i.test(pin))];
      for (const pins of groups) for (const pin of pins.slice(1)) union(key(part.uid, pins[0]), key(part.uid, pin));
    }
    if (spec?.id === 'pushbutton') {
      union(key(part.uid, '1a'), key(part.uid, '1b'));
      union(key(part.uid, '2a'), key(part.uid, '2b'));
      if (part.toggleOn) union(key(part.uid, '1a'), key(part.uid, '2a'));
    }
  }
  for (const wire of wires) {
    const a = byUid.get(wire.fromUid), b = byUid.get(wire.toUid);
    if (!a || !b || !wire.fromPin || !wire.toPin) continue;
    if (!getMokxiPartById(a.partId)?.pins.includes(wire.fromPin) || !getMokxiPartById(b.partId)?.pins.includes(wire.toPin)) continue;
    union(key(a.uid, wire.fromPin), key(b.uid, wire.toPin));
  }
  const members = new Map<string, Array<{ uid: string; pin: string }>>();
  for (const part of parts) for (const pin of getMokxiPartById(part.partId)?.pins || []) {
    const root = find(key(part.uid, pin));
    const nodes = members.get(root) || []; nodes.push({ uid: part.uid, pin }); members.set(root, nodes);
  }
  const peers = (uid: string, pin: string) => members.get(find(key(uid, pin))) || [];
  const grounded = (uid: string, pin: string) => peers(uid, pin).some((node) => {
    const source = byUid.get(node.uid)!; const spec = getMokxiPartById(source.partId);
    return spec?.simRole === 'ground' || (spec?.simRole === 'board' || spec?.simRole === 'power') && groundPin(node.pin);
  });
  const supplied = (uid: string, pin: string) => peers(uid, pin).some((node) => {
    const source = byUid.get(node.uid)!; const spec = getMokxiPartById(source.partId);
    return source.toggleOn && (spec?.simRole === 'board' || spec?.simRole === 'power') && supplyPin(node.pin);
  });
  const powered = (part: PlacedWorkbenchPart) => {
    const spec = getMokxiPartById(part.partId);
    if (spec?.visualKind === 'pot') return supplied(part.uid, '1') && grounded(part.uid, '3') || supplied(part.uid, '3') && grounded(part.uid, '1');
    const power = spec?.pins.find(supplyPin), ground = spec?.pins.find(groundPin);
    return (!power || supplied(part.uid, power)) && (!ground || grounded(part.uid, ground));
  };
  const analogLevel = (part: PlacedWorkbenchPart, pin: string) => {
    const spec = getMokxiPartById(part.partId);
    if (!powered(part) || spec?.visualKind === 'pot' && pin !== '2') return undefined;
    const value = clamp(part.analogValue / 100);
    return spec?.visualKind === 'pot' && grounded(part.uid, '1') ? 1 - value : value;
  };
  return { peers, grounded, supplied, powered, analogLevel, byUid };
}

function sensorReadout(part: PlacedWorkbenchPart): string {
  const spec = getMokxiPartById(part.partId);
  const text = `${part.partId} ${spec?.nameEn}`.toLowerCase();
  const value = Math.max(0, Math.min(100, part.analogValue));
  if (/dht|temp|tmp|lm35|ntc|thermo|mlx/.test(text)) return `${Math.round(15 + value * .45)}°C`;
  if (/hcsr04|ultrasonic|sonar|vl53|distance|tof/.test(text)) return `${Math.round(5 + value * 2.4)}cm`;
  if (/ldr|bh1750|light|lux|photo/.test(text)) return `${Math.round(value * 9.5)} lx`;
  if (/bmp|bme|press/.test(text)) return `${Math.round(980 + value * .6)}hPa`;
  if (/mq|gas|co2|air/.test(text)) return `${Math.round(250 + value * 14)}ppm`;
  return `${Math.round(value)}%`;
}

/** Resolve input from the board's connected terminals, never a global sensor. */
export function buildBoardCodeContext(boardUid: string, parts: PlacedWorkbenchPart[], wires: WorkbenchWire[], clockTick: 0 | 1, code = ''): BoardCodeContext | undefined {
  const board = parts.find((part) => part.uid === boardUid);
  const boardSpec = board && getMokxiPartById(board.partId);
  if (!boardSpec || boardSpec.simRole !== 'board') return undefined;
  const network = createPinNetwork(parts, wires);
  const constants: Record<string, string> = {};
  for (const m of code.matchAll(/(?:#define\s+|(?:const\s+)?(?:int|uint8_t)\s+|^)([A-Z_]\w*)\s*(?:=\s*)?([\w]+)\s*;?/gm)) constants[m[1]] = m[2];
  const declaredPin = /\bDHT\s+\w+\s*\(\s*([^,)]+)/.exec(code)?.[1] || /dht\.DHT\d+\s*\(\s*Pin\s*\(\s*([^,)]+)/.exec(code)?.[1] || (constants.DHT_PIN ? 'DHT_PIN' : undefined);
  const requestedPin = declaredPin ? constants[declaredPin.trim()] || declaredPin.trim() : undefined;
  let sensor: PlacedWorkbenchPart | undefined;
  const pinInputs: Record<string, number> = {};
  let buttonPressed = false;
  for (const pin of boardSpec.pins.filter((pin) => !groundPin(pin) && !supplyPin(pin))) {
    for (const peer of network.peers(boardUid, pin)) {
      if (peer.uid === boardUid || groundPin(peer.pin) || supplyPin(peer.pin)) continue;
      const part = network.byUid.get(peer.uid)!; const spec = getMokxiPartById(part.partId);
      if (spec?.simRole === 'input_bool') {
        const pressed = spec.id === 'pushbutton' ? network.supplied(part.uid, peer.pin) : part.toggleOn;
        buttonPressed ||= pressed; pinInputs[pin] = pressed ? 1 : 0;
      }
      if ((spec?.simRole === 'sensor' || spec?.simRole === 'input_analog') && network.powered(part)) {
        const level = network.analogLevel(part, peer.pin);
        if (level === undefined) continue;
        pinInputs[pin] = level;
        if ((!requestedPin || requestedPin === pin) && !sensor) sensor = part;
      }
    }
  }
  return { boardSpec, sensorPercent: sensor?.analogValue ?? 0, sensorReadout: sensor ? sensorReadout(sensor) : 'NaN', sensorConnected: Boolean(sensor), buttonPressed, clockTick, pinInputs };
}

export function applyCircuitSignals(parts: PlacedWorkbenchPart[], wires: WorkbenchWire[], clockTick: 0 | 1, results: Record<string, BoardCodeExecutionResult> | undefined, legacy: WorkbenchEvalResult, running: boolean): WorkbenchEvalResult {
  const network = createPinNetwork(parts, wires);
  const states = legacy.states;
  type Signal = { level: number; controls: string[]; servoAngle?: number; frequencyHz?: number };
  const relayChannels = (part: PlacedWorkbenchPart) => {
    const spec = getMokxiPartById(part.partId);
    return (spec?.pins || []).filter((pin) => /^COM\d*$/i.test(pin)).map((common) => {
      const suffix = common.slice(3);
      const input = `IN${suffix}`;
      const controls = network.peers(part.uid, input).flatMap((peer) => {
        const source = network.byUid.get(peer.uid)!;
        const result = results?.[peer.uid];
        return source.toggleOn && result?.ok && Object.hasOwn(result.pinOverrides, peer.pin)
          ? [{ level: clamp(result.pinOverrides[peer.pin]), pin: key(peer.uid, peer.pin) }] : [];
      });
      const active = running && network.powered(part) && controls.some((control) => control.level >= .5);
      return { common, no: `NO${suffix}`, nc: `NC${suffix}`, active, controls: controls.map((control) => control.pin) };
    });
  };
  const relays = new Map(parts.filter((part) => getMokxiPartById(part.partId)?.visualKind === 'relay').map((part) => [part.uid, relayChannels(part)]));
  const signalCache = new Map<string, Signal>();
  const pinSignal = (uid: string, pin: string): Signal => {
    const nodeKey = key(uid, pin);
    if (!running || network.grounded(uid, pin)) return { level: 0, controls: [] };
    if (signalCache.has(nodeKey)) return signalCache.get(nodeKey)!;
    const visited = new Set<string>();
    const pending = [{ uid, pin }];
    const signals: Signal[] = [];
    while (pending.length) {
      const endpoint = pending.pop()!;
      const endpointKey = key(endpoint.uid, endpoint.pin);
      if (visited.has(endpointKey)) continue;
      visited.add(endpointKey);
      for (const peer of network.peers(endpoint.uid, endpoint.pin)) {
      visited.add(key(peer.uid, peer.pin));
      const part = network.byUid.get(peer.uid)!; const spec = getMokxiPartById(part.partId);
      if (!spec || groundPin(peer.pin) || spec.simRole === 'ground') continue;
      if (spec.simRole === 'board') {
        if (!part.toggleOn) continue;
        if (supplyPin(peer.pin)) { signals.push({ level: 1, controls: [] }); continue; }
        const result = results?.[part.uid];
        if (result?.ok && Object.hasOwn(result.pinOverrides, peer.pin)) signals.push({ level: clamp(result.pinOverrides[peer.pin]), controls: [key(part.uid, peer.pin)], servoAngle: result.servoAngles?.[peer.pin], frequencyHz: result.toneFrequencies?.[peer.pin] });
        else if (result?.ok && result.displayOverride !== undefined && (result.i2cPins?.scl === peer.pin || result.i2cPins?.sda === peer.pin)) signals.push({ level: 1, controls: [key(part.uid, peer.pin)] });
      } else if (spec.simRole === 'power') {
        if (part.toggleOn && supplyPin(peer.pin)) signals.push({ level: 1, controls: [] });
      } else if (spec.id === 'resistor') {
        for (const other of spec.pins.filter((p) => p !== peer.pin)) pending.push({ uid: peer.uid, pin: other });
      } else if (spec.visualKind === 'relay') {
        for (const channel of relays.get(part.uid) || []) {
          const contact = channel.active ? channel.no : channel.nc;
          if (peer.pin === channel.common) pending.push({ uid: peer.uid, pin: contact });
          else if (peer.pin === contact) pending.push({ uid: peer.uid, pin: channel.common });
        }
      } else if (spec.simRole === 'sensor' || spec.simRole === 'input_analog') {
        const level = network.analogLevel(part, peer.pin);
        if (!supplyPin(peer.pin) && level !== undefined) signals.push({ level, controls: [] });
      } else if (spec.simRole === 'input_bool') signals.push({ level: spec.id === 'pushbutton' ? network.supplied(part.uid, peer.pin) ? 1 : 0 : part.toggleOn ? 1 : 0, controls: [] });
      else if (spec.simRole === 'clock') signals.push({ level: part.toggleOn ? clockTick : 0, controls: [] });
      else if (spec.simRole === 'logic' || spec.simRole === 'passive') signals.push({ level: states[part.uid]?.level || 0, controls: [] });
      }
    }
    const signal = { level: Math.max(0, ...signals.map((signal) => signal.level)), controls: [...new Set(signals.flatMap((signal) => signal.controls))], servoAngle: signals.find((signal) => signal.servoAngle !== undefined)?.servoAngle, frequencyHz: signals.find((signal) => signal.frequencyHz !== undefined)?.frequencyHz };
    for (const node of visited) signalCache.set(node, signal);
    return signal;
  };
  for (const part of parts) {
    const spec = getMokxiPartById(part.partId); if (!spec) continue;
    if (!running) {
      states[part.uid] = { active: false, level: 0, voltage: 0, readout: spec.simRole === 'sensor' || spec.simRole === 'input_analog' ? sensorReadout(part) : 'OFF', statusVi: 'Mô phỏng đã dừng', powered: false, displayLines: [], frequencyHz: 0, motorSpeed: 0, servoAngle: 0, controlPins: [] };
      continue;
    }
    if (spec.simRole === 'board') {
      const powered = part.toggleOn;
      const result = results?.[part.uid];
      states[part.uid] = { active: powered, powered, level: powered ? 1 : 0, voltage: powered ? 3.3 : 0, readout: !powered ? 'MCU OFF' : result && !result.ok ? 'CODE ERROR' : result?.displayOverride || 'MCU RUN', statusVi: !powered ? 'Chưa cấp nguồn' : result && !result.ok ? result.diagnostics.join(' · ') : 'Đang chạy GPIO theo chương trình', controlPins: result?.ok ? Object.keys(result.pinOverrides).map((pin) => key(part.uid, pin)) : [] };
    } else if (spec.simRole === 'sensor' || spec.simRole === 'input_analog') {
      const powered = network.powered(part), level = network.analogLevel(part, spec.visualKind === 'pot' ? '2' : spec.pins.find((pin) => !supplyPin(pin) && !groundPin(pin)) || '') ?? 0;
      states[part.uid] = { active: powered, powered, level, voltage: level * 3.3, readout: sensorReadout(part), statusVi: powered ? `Đo ${sensorReadout(part)}` : 'Chưa nối VCC / GND' };
    } else if (spec.visualKind === 'relay' && relays.get(part.uid)?.length) {
      const channels = relays.get(part.uid)!;
      const powered = network.powered(part), active = channels.some((channel) => channel.active);
      states[part.uid] = { active, powered, level: active ? 1 : 0, voltage: powered ? 5 : 0, readout: active ? 'COM–NO' : 'COM–NC', statusVi: !powered ? 'Chưa nối VCC / GND' : active ? 'Cuộn relay được kích; tiếp điểm NO đóng' : 'Cuộn relay nhả; tiếp điểm NC đóng', controlPins: [...new Set(channels.flatMap((channel) => channel.controls))] };
    } else if (spec.visualKind === 'led' || spec.visualKind === 'buzzer' || spec.visualKind === 'servo' || spec.visualKind === 'motor') {
      // Two-terminal actuators use their terminal difference; servos require VCC/GND/PWM.
      const servo = spec.visualKind === 'servo';
      const fan = spec.id === 'fanmodule';
      const positive = servo ? spec.pins.find((pin) => /pwm|sig|signal/i.test(pin)) || 'PWM' : fan ? 'INA' : spec.id === 'pcfan' ? 'PWM' : spec.pins[0];
      const negative = servo ? 'GND' : fan ? 'INB' : spec.id === 'pcfan' ? 'GND' : spec.pins[1];
      const a = pinSignal(part.uid, positive), b = pinSignal(part.uid, negative || 'GND');
      const grounded = negative ? network.grounded(part.uid, negative) : false;
      const powered = servo || fan || spec.id === 'pcfan' ? network.powered(part) : grounded || b.controls.length > 0;
      const speed = powered ? Math.max(-1, Math.min(1, a.level - b.level)) : 0;
      const level = servo ? powered && a.servoAngle !== undefined ? a.servoAngle / 180 : powered ? a.level : 0 : spec.visualKind === 'motor' ? Math.abs(speed) : Math.max(0, speed);
      const active = servo ? powered && (a.servoAngle !== undefined || a.controls.length > 0) : level > 0;
      const angle = a.servoAngle ?? (a.level * 180);
      const readout = servo ? `${Math.round(powered ? angle : 0)}°` : spec.visualKind === 'motor' ? `${Math.round(speed * 100)}%` : spec.visualKind === 'buzzer' && active ? `${a.frequencyHz || 880} Hz` : active ? `${Math.round(level * 100)}%` : 'OFF';
      states[part.uid] = { active, powered, level, voltage: level * (spec.nominalVoltage || 3.3), readout, statusVi: !powered ? 'Chưa nối nguồn / đường hồi GND' : active ? `Đang điều khiển: ${readout}` : 'Ngõ điều khiển LOW', servoAngle: servo ? powered ? angle : 0 : undefined, motorSpeed: spec.visualKind === 'motor' ? speed : undefined, frequencyHz: spec.visualKind === 'buzzer' ? active ? a.frequencyHz || 880 : 0 : undefined, controlPins: [...new Set([...a.controls, ...b.controls])] };
    } else if (spec.simRole === 'display' && spec.pins.includes('SDA') && spec.pins.includes('SCL')) {
      const powered = network.powered(part);
      const driver = parts.find((board) => {
        const result = results?.[board.uid];
        return board.toggleOn && result?.ok && result.i2cPins && network.peers(part.uid, 'SDA').some((peer) => peer.uid === board.uid && peer.pin === result.i2cPins!.sda) && network.peers(part.uid, 'SCL').some((peer) => peer.uid === board.uid && peer.pin === result.i2cPins!.scl);
      });
      const text = driver ? results?.[driver.uid]?.displayOverride : undefined;
      const active = powered && text !== undefined;
      states[part.uid] = { active, powered, level: active ? 1 : 0, voltage: powered ? 3.3 : 0, readout: active ? text! : powered ? 'NO I2C DATA' : 'OFF', displayLines: active ? text!.split('\n') : [], statusVi: !powered ? 'Chưa nối VCC / GND' : active ? `I2C: ${text}` : 'Chờ đúng chân SDA / SCL từ code', controlPins: driver && results?.[driver.uid]?.i2cPins ? [key(driver.uid, results[driver.uid].i2cPins!.sda), key(driver.uid, results[driver.uid].i2cPins!.scl)] : [] };
    }
  }
  const wireStates: Record<string, boolean> = {};
  for (const wire of wires) {
    const explicit = wire.fromPin && wire.toPin;
    wireStates[wire.id] = running && (explicit ? !network.grounded(wire.fromUid, wire.fromPin!) && pinSignal(wire.fromUid, wire.fromPin!).level > 0 : Boolean(states[wire.fromUid]?.active));
  }
  const pinLevels: Record<string, Record<string, number>> = {};
  for (const part of parts) pinLevels[part.uid] = Object.fromEntries((getMokxiPartById(part.partId)?.pins || []).map((pin) => [pin, network.grounded(part.uid, pin) ? 0 : pinSignal(part.uid, pin).level]));
  return { states, wireStates, pinLevels, activeCount: Object.values(states).filter((state) => state.active).length, poweredCount: Object.values(states).filter((state) => state.powered ?? state.voltage > 0).length };
}
