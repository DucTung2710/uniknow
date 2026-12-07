import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKBENCH_STARTER_KITS, createPlacedPart, evaluateWorkbench, buildBoardCodeContext } from './workbench3dEngine';
import { executeBoardCode, getDefaultBoardCode } from './boardCodeRuntime';
import { getMokxiPartById } from './mokxiPartsCatalog';

function iot() {
  const kit = WORKBENCH_STARTER_KITS.find((kit) => kit.id === 'iot_temp')!;
  return { parts: kit.parts.map((part) => createPlacedPart(part.partId, [], part)), wires: [...kit.wires] };
}
function run(parts: ReturnType<typeof iot>['parts'], wires: ReturnType<typeof iot>['wires'], code = getDefaultBoardCode(getMokxiPartById('esp32c3')!, 'iot_temp')) {
  const ctx = buildBoardCodeContext('kit_esp', parts, wires, 1, code)!;
  const result = executeBoardCode(code, ctx);
  return { ctx, result, evaluated: evaluateWorkbench(parts, wires, 1, { kit_esp: result }) };
}

test('IoT alarm follows DHT temperature, independent GPIOs and the wired I2C bus', () => {
  const { parts, wires } = iot();
  const high = run(parts, wires);
  assert.equal(high.ctx.sensorConnected, true);
  assert.equal(high.result.pinOverrides['6'], 1);
  assert.equal(high.result.pinOverrides['7'], 1);
  assert.equal(high.result.pinOverrides['2'], undefined, 'DHT GPIO is an input');
  assert.equal(high.evaluated.states.kit_led.active, true);
  assert.equal(high.evaluated.states.kit_buz.frequencyHz, 880);
  assert.match(high.evaluated.states.kit_oled.readout, /48/);
  const lowParts = parts.map((part) => part.uid === 'kit_dht' ? { ...part, analogValue: 10 } : part);
  const low = run(lowParts, wires);
  assert.equal(low.evaluated.states.kit_led.active, false);
  assert.equal(low.evaluated.states.kit_buz.frequencyHz, 0);
  assert.match(low.evaluated.states.kit_oled.readout, /20/);
  assert.equal(low.evaluated.wireStates.w8, false);
  assert.equal(low.evaluated.wireStates.w4, true, 'VCC stays powered when GPIO is LOW');
  const reverse = run(parts, wires.map((wire) => ({ ...wire, fromUid: wire.toUid, fromPin: wire.toPin, toUid: wire.fromUid, toPin: wire.fromPin })));
  assert.deepEqual(reverse.evaluated.states.kit_led, high.evaluated.states.kit_led);
});

test('disconnecting DATA, ground, power, or an I2C line has a physical effect; unrelated sensor cannot drive board', () => {
  const { parts, wires } = iot();
  const unrelated = createPlacedPart('dht', parts, { uid: 'unrelated', analogValue: 100 });
  const disconnected = run([unrelated, ...parts], wires.filter((wire) => wire.id !== 'w3'));
  assert.equal(disconnected.ctx.sensorConnected, false);
  assert.equal(disconnected.evaluated.states.kit_led.active, false);
  assert.equal(disconnected.evaluated.states.kit_buz.active, false);
  assert.equal(disconnected.evaluated.states.kit_oled.readout, 'SENSOR OFF');
  for (const id of ['w1', 'w2']) assert.equal(run(parts, wires.filter((wire) => wire.id !== id)).ctx.sensorConnected, false);
  assert.equal(run(parts, wires.filter((wire) => wire.id !== 'w10')).evaluated.states.kit_led.active, false);
  assert.equal(run(parts, wires.filter((wire) => wire.id !== 'w6')).evaluated.states.kit_oled.active, false);
  assert.equal(run(parts, wires.filter((wire) => wire.id !== 'w7')).evaluated.states.kit_oled.active, false);
  const wrongPins = getDefaultBoardCode(getMokxiPartById('esp32c3')!, 'iot_temp').replace('SDA_PIN = 0', 'SDA_PIN = 1');
  assert.equal(run(parts, wires, wrongPins).evaluated.states.kit_oled.active, false);
});

test('stopping clears every output, pin and wire; restarting evaluates the current temperature', () => {
  const { parts, wires } = iot();
  const { result } = run(parts, wires);
  const stopped = evaluateWorkbench(parts, wires, 1, { kit_esp: result }, false);
  assert.equal(stopped.activeCount, 0);
  assert.ok(Object.values(stopped.wireStates).every((active) => !active));
  assert.ok(Object.values(stopped.pinLevels!).every((pins) => Object.values(pins).every((value) => value === 0)));
  assert.equal(stopped.states.kit_buz.frequencyHz, 0);
  assert.deepEqual(stopped.states.kit_oled.displayLines, []);
  assert.equal(run(parts, wires).evaluated.states.kit_led.active, true);
});

test('PWM, delay, tone and attached servo commands retain their exact control pin and value', () => {
  const spec = getMokxiPartById('esp32c3')!;
  const ctx = { boardSpec: spec, sensorPercent: 50, sensorReadout: '30°C', buttonPressed: false, clockTick: 1 as const };
  const pwm = executeBoardCode('void loop() { analogWrite(6, 128); tone(7, 1200); }', ctx);
  assert.equal(pwm.pinOverrides['6'], 128 / 255);
  assert.equal(pwm.toneFrequencies?.['7'], 1200);
  for (const duty of [0, 128, 255]) {
    const { parts, wires } = iot();
    const output = executeBoardCode(`void loop() { analogWrite(6, ${duty}); }`, ctx);
    const led = evaluateWorkbench(parts, wires, 1, { kit_esp: output }).states.kit_led;
    assert.equal(led.level, duty / 255);
    assert.equal(led.active, duty > 0);
  }
  assert.equal(executeBoardCode('void loop() { noTone(7); }', ctx).pinOverrides['7'], 0);
  assert.equal(executeBoardCode('void loop() { analogWrite(6, 128); digitalWrite(6, LOW); }', ctx).pinOverrides['6'], 0);
  assert.equal(executeBoardCode('void loop() { tone(7, 1200); noTone(7); }', ctx).toneFrequencies?.['7'], 0);
  const servo = executeBoardCode('Servo gateServo; void setup() { gateServo.attach(6); } void loop() { gateServo.write(0); }', ctx);
  assert.equal(servo.servoAngles?.['6'], 0);
  assert.equal(servo.pinOverrides.PWM, undefined);
  for (const angle of [0, 90, 180]) {
    const result = executeBoardCode(`Servo gateServo; void setup() { gateServo.attach(6); } void loop() { gateServo.write(${angle}); }`, ctx);
    assert.equal(result.servoAngles?.['6'], angle);
  }
  const blink = 'void loop() { digitalWrite(6, HIGH); delay(200); digitalWrite(6, LOW); delay(800); }';
  assert.equal(executeBoardCode(blink, { ...ctx, elapsedMs: 100 }).pinOverrides['6'], 1);
  assert.equal(executeBoardCode(blink, { ...ctx, elapsedMs: 300 }).pinOverrides['6'], 0);
  assert.equal(executeBoardCode(blink, { ...ctx, elapsedMs: 1100 }).pinOverrides['6'], 1);
});

test('servo zero degrees is powered and DC motor direction follows its two GPIO terminals', () => {
  const board = createPlacedPart('esp32c3', [], { uid: 'b' });
  const servo = createPlacedPart('servo', [], { uid: 's' });
  const motor = createPlacedPart('dcmotor', [], { uid: 'm' });
  const wires = [
    { id: '1', fromUid: 'b', fromPin: '6', toUid: 's', toPin: 'PWM' },
    { id: '2', fromUid: 'b', fromPin: '3V3', toUid: 's', toPin: 'VCC' },
    { id: '3', fromUid: 'b', fromPin: 'GND', toUid: 's', toPin: 'GND' },
    { id: '4', fromUid: 'b', fromPin: '7', toUid: 'm', toPin: '1' },
    { id: '5', fromUid: 'b', fromPin: '8', toUid: 'm', toPin: '2' },
  ];
  const result = { ok: true, diagnostics: [], serialLines: [], pinOverrides: { '6': 0, '7': 0, '8': .5 }, servoAngles: { '6': 0 }, summaryVi: 'ok' };
  const evaluated = evaluateWorkbench([board, servo, motor], wires, 1, { b: result });
  assert.equal(evaluated.states.s.active, true);
  assert.equal(evaluated.states.s.servoAngle, 0);
  assert.equal(evaluated.states.m.motorSpeed, -.5);
});

test('ESP32 LEDC channel and GPIO APIs map PWM resolution and tones to the attached physical pin', () => {
  const { parts, wires } = iot();
  const ctx = { boardSpec: getMokxiPartById('esp32c3')!, sensorPercent: 50, sensorReadout: '30°C', buttonPressed: false, clockTick: 1 as const };
  const constants = 'const int PWM_PIN = 6;\nconst int PWM_CHANNEL = 1;\nconst int PWM_BITS = 10;\nconst int PWM_FREQ = 5000;\nconst int DUTY = 512;\n';
  const legacySetup = 'void setup() { ledcSetup(PWM_CHANNEL, PWM_FREQ, PWM_BITS); ledcAttachPin(PWM_PIN, PWM_CHANNEL); }';
  const legacy = executeBoardCode(`${constants}${legacySetup} void loop() { ledcWrite(PWM_CHANNEL, DUTY); }`, ctx);
  assert.equal(legacy.pinOverrides['6'], 512 / 1023);
  assert.equal(legacy.pinOverrides['1'], undefined, 'The channel index must never drive GPIO1');
  assert.equal(evaluateWorkbench(parts, wires, 1, { kit_esp: legacy }).states.kit_led.level, 512 / 1023);
  for (const duty of [0, 512, 1023]) {
    const current = executeBoardCode(`${constants}void setup() { ledcAttach(PWM_PIN, PWM_FREQ, PWM_BITS); } void loop() { ledcWrite(PWM_PIN, ${duty}); }`, ctx);
    assert.equal(current.pinOverrides['6'], duty / 1023);
    assert.equal(evaluateWorkbench(parts, wires, 1, { kit_esp: current }).states.kit_led.active, duty > 0);
  }
  const after = executeBoardCode(`${constants}${legacySetup} void loop() { ledcWrite(PWM_CHANNEL, DUTY); digitalWrite(PWM_PIN, LOW); }`, ctx);
  assert.equal(after.pinOverrides['6'], 0);
  assert.equal(after.toneFrequencies?.['6'], undefined);
  const before = executeBoardCode(`${constants}${legacySetup} void loop() { digitalWrite(PWM_PIN, LOW); ledcWrite(PWM_CHANNEL, DUTY); }`, ctx);
  assert.equal(before.pinOverrides['6'], 512 / 1023);
  const toneSetup = 'void setup() { ledcAttach(7, 1000, 8); }';
  const tone = executeBoardCode(`${toneSetup} void loop() { ledcWriteTone(7, 1600); }`, ctx);
  assert.equal(evaluateWorkbench(parts, wires, 1, { kit_esp: tone }).states.kit_buz.frequencyHz, 1600);
  const silence = executeBoardCode(`${toneSetup} void loop() { ledcWriteTone(7, 1600); ledcWriteTone(7, 0); }`, ctx);
  assert.equal(evaluateWorkbench(parts, wires, 1, { kit_esp: silence }).states.kit_buz.active, false);
});

test('potentiometer kit reads its exact powered ADC terminal and drives servo, fan and LED PWM', () => {
  const kit = WORKBENCH_STARTER_KITS.find((kit) => kit.id === 'pot_servo_pwm')!;
  const parts = kit.parts.map((part) => createPlacedPart(part.partId, [], part));
  const spec = getMokxiPartById('esp32c3')!;
  const code = getDefaultBoardCode(spec, kit.id);
  const execute = (value: number, wires = kit.wires, program = code) => {
    const next = parts.map((part) => part.uid === 'pot_input' ? { ...part, analogValue: value } : part);
    const context = buildBoardCodeContext('pot_esp', next, wires, 1, program)!;
    const result = executeBoardCode(program, context);
    return { context, result, state: evaluateWorkbench(next, wires, 1, { pot_esp: result }).states };
  };
  for (const value of [0, 25, 50, 100]) {
    const { context, result, state } = execute(value);
    const raw = Math.round(value * 4095 / 100);
    assert.equal(context.pinInputs?.['2'], value / 100);
    assert.equal(result.ok, true);
    assert.equal(state.pot_servo.servoAngle, Math.trunc(raw * 180 / 4095));
    assert.equal(state.pot_fan.motorSpeed, Math.trunc(raw * 255 / 4095) / 255);
    assert.equal(state.pot_led.level, state.pot_fan.motorSpeed);
  }
  const otherAdc = execute(100, kit.wires, code.replace('analogRead(POT_PIN)', 'analogRead(1)'));
  assert.equal(otherAdc.state.pot_servo.servoAngle, 0, 'Unwired GPIO1 must never read the global sensor');
  for (const id of ['pot_adc', 'pot_vcc', 'pot_gnd']) {
    const removed = execute(100, kit.wires.filter((wire) => wire.id !== id));
    assert.equal(removed.state.pot_servo.servoAngle, 0, `${id} must affect ADC`);
    assert.equal(removed.state.pot_fan.active, false);
  }
  for (const id of ['pot_fan_vcc', 'pot_fan_gnd']) assert.equal(execute(100, kit.wires.filter((wire) => wire.id !== id)).state.pot_fan.active, false);
  const reverse = execute(100, kit.wires, code.replace('analogWrite(FAN_A, duty)', 'analogWrite(FAN_B, duty)').replace('digitalWrite(FAN_B, LOW)', 'digitalWrite(FAN_A, LOW)'));
  assert.equal(reverse.state.pot_fan.motorSpeed, -1);
  const python = execute(100, kit.wires, getDefaultBoardCode(spec, kit.id, 'python'));
  assert.equal(python.state.pot_servo.servoAngle, 180);
  assert.equal(python.state.pot_fan.motorSpeed, 1);
});

test('relay kit changes actual COM-NO / COM-NC conduction with GPIO and requires coil power', () => {
  const kit = WORKBENCH_STARTER_KITS.find((kit) => kit.id === 'relay_light')!;
  const parts = kit.parts.map((part) => createPlacedPart(part.partId, [], part));
  const code = getDefaultBoardCode(getMokxiPartById('esp32c3')!, kit.id);
  const execute = (pressed: boolean, wires = kit.wires) => {
    const next = parts.map((part) => part.uid === 'relay_button' ? { ...part, toggleOn: pressed } : part);
    const context = buildBoardCodeContext('relay_esp', next, wires, 1, code)!;
    const result = executeBoardCode(code, context);
    return evaluateWorkbench(next, wires, 1, { relay_esp: result });
  };
  assert.equal(execute(false).states.relay_module.active, false);
  assert.equal(execute(false).states.relay_led.active, false);
  const on = execute(true);
  assert.equal(on.states.relay_module.active, true);
  assert.deepEqual(on.states.relay_module.controlPins, ['relay_esp:6']);
  assert.equal(on.states.relay_led.active, true);
  assert.equal(on.wireStates.relay_no, true);
  for (const id of ['relay_button_supply', 'relay_button_input', 'relay_control', 'relay_supply', 'relay_ground', 'relay_common', 'relay_no']) assert.equal(execute(true, kit.wires.filter((wire) => wire.id !== id)).states.relay_led.active, false, id);
  const nc = kit.wires.map((wire) => wire.id === 'relay_no' ? { ...wire, fromPin: 'NC' } : wire);
  assert.equal(execute(false, nc).states.relay_led.active, true, 'Normally closed contact conducts while coil is off');
  assert.equal(execute(true, nc).states.relay_led.active, false);
});

test('C++ and Python conditionals preserve ADC-driven servo/PWM writes before and after each branch', () => {
  const spec = getMokxiPartById('esp32c3')!;
  const cpp = `const int POT_PIN = 2;
Servo servo;
void setup() { servo.attach(6); }
void loop() {
  int raw = analogRead(POT_PIN);
  int angle = map(raw, 0, 4095, 0, 180);
  int duty = map(raw, 0, 4095, 0, 255);
  servo.write(angle);
  analogWrite(7, duty);
  digitalWrite(10, LOW);
  Serial.println("before");
  if (raw > 2000) {
    digitalWrite(10, HIGH);
    digitalWrite(8, HIGH);
    Serial.println("high");
  } else {
    digitalWrite(10, LOW);
    digitalWrite(8, HIGH);
    Serial.println("low");
  }
  analogWrite(9, duty);
  digitalWrite(8, LOW);
  Serial.println("after");
}`;
  const python = `POT_PIN = 2
servo.attach(6)
raw = analogRead(POT_PIN)
angle = map(raw, 0, 4095, 0, 180)
duty = map(raw, 0, 4095, 0, 255)
servo.write(angle)
analogWrite(7, duty)
pin(10).value(0)
print("before")
if raw > 2000:
  pin(10).value(1)
  pin(8).value(1)
  print("high")
else:
  pin(10).value(0)
  pin(8).value(1)
  print("low")
analogWrite(9, duty)
pin(8).value(0)
print("after")`;
  for (const source of [cpp, python]) for (const percent of [25, 75]) {
    const raw = Math.round(percent * 4095 / 100);
    const result = executeBoardCode(source, { boardSpec: spec, sensorPercent: percent, sensorReadout: `${percent}%`, buttonPressed: false, clockTick: 1, pinInputs: { '2': percent / 100 } });
    assert.equal(result.servoAngles?.['6'], Math.trunc(raw * 180 / 4095));
    assert.equal(result.pinOverrides['7'], Math.trunc(raw * 255 / 4095) / 255, 'PWM before if must survive');
    assert.equal(result.pinOverrides['9'], result.pinOverrides['7'], 'PWM after if must run');
    assert.equal(result.pinOverrides['10'], percent > 50 ? 1 : 0);
    assert.equal(result.pinOverrides['8'], 0, 'A write after the branch must override its earlier write');
    assert.deepEqual(result.serialLines, ['before', percent > 50 ? 'high' : 'low', 'after']);
  }
  for (const percent of [10, 90]) {
    const result = executeBoardCode(getDefaultBoardCode(spec, 'iot_temp', 'python'), { boardSpec: spec, sensorPercent: percent, sensorReadout: `${percent}°C`, buttonPressed: false, clockTick: 1, sensorConnected: true });
    assert.equal(result.pinOverrides['6'], percent > 40 ? 1 : 0);
    assert.equal(result.pinOverrides['7'], percent > 40 ? 1 : 0);
  }
});

test('multiple and nested conditionals execute only the selected branch in source order', () => {
  const ctx = { boardSpec: getMokxiPartById('esp32c3')!, sensorPercent: 50, sensorReadout: '50%', buttonPressed: false, clockTick: 1 as const };
  const cpp = `void loop() {
    digitalWrite(6, LOW);
    if (sensor > 90) { digitalWrite(6, HIGH); }
    else if (sensor > 40) {
      if (sensor < 60) { analogWrite(6, 128); }
      else { digitalWrite(6, LOW); }
    } else { digitalWrite(6, LOW); }
    if (sensor > 40) { digitalWrite(7, HIGH); }
    digitalWrite(7, LOW);
  }`;
  const python = `pin(6).value(0)
if sensor > 90:
  pin(6).value(1)
elif sensor > 40:
  if sensor < 60:
    analogWrite(6, 128)
  else:
    pin(6).value(0)
else:
  pin(6).value(0)
if sensor > 40:
  pin(7).value(1)
pin(7).value(0)`;
  for (const source of [cpp, python]) {
    const result = executeBoardCode(source, ctx);
    assert.equal(result.pinOverrides['6'], 128 / 255);
    assert.equal(result.pinOverrides['7'], 0);
  }
});
