import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getMokxiPartById, MOKXI_PARTS } from './mokxiPartsCatalog';
import { buildWorkbenchPartMesh, disposeObject3D, updatePinHighlights, updateWorkbenchPartRig } from './workbench3dMesh';
import type { PartRuntimeState, PlacedWorkbenchPart } from './workbench3dEngine';

test('3D rigs follow PWM, signed drive and commanded servo angle without time-based inventions', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement() { return { width: 0, height: 0, getContext() { return null; } }; },
  } });
  const rigs: ReturnType<typeof buildWorkbenchPartMesh>[] = [];
  const state: PartRuntimeState = { active: true, level: 0.25, voltage: 0.825, readout: '25%', statusVi: 'PWM' };
  const placed: PlacedWorkbenchPart = { uid: 'part', partId: 'led', pos: [0, 0, 0], rotY: 0, slotIndex: 0, toggleOn: true, analogValue: 50 };
  const build = (id: string) => {
    const spec = getMokxiPartById(id)!;
    const rig = buildWorkbenchPartMesh(spec, id);
    rigs.push(rig);
    return { spec, rig, update: (runtime: PartRuntimeState, seconds = 0) => updateWorkbenchPartRig(rig, { ...placed, partId: id }, runtime, spec, true, false, 0.25, seconds) };
  };
  try {
    const led = build('led');
    led.update(state, 0);
    const dim = led.rig.domeMat!.emissiveIntensity;
    led.update({ ...state, level: 0.5 }, 99);
    assert.equal(led.rig.domeMat!.emissiveIntensity, dim * 2, 'PWM duty controls brightness linearly');
    led.update({ ...state, active: false }, 100);
    assert.equal(led.rig.pointLight!.intensity, 0);
    assert.equal(led.rig.domeMat!.emissiveIntensity, 0);

    const servo = build('servo');
    servo.update({ ...state, powered: true, servoAngle: 180 });
    assert.equal(servo.rig.servoArm!.rotation.y, Math.PI / 2);
    servo.update({ ...state, powered: true, servoAngle: 0 });
    assert.equal(servo.rig.servoArm!.rotation.y, -Math.PI / 2);
    servo.update({ ...state, active: false, powered: false });
    assert.equal(servo.rig.servoArm!.rotation.y, -Math.PI / 2, 'unpowered servo holds its last physical position');
    updateWorkbenchPartRig(servo.rig, placed, { ...state, active: false, powered: false, servoAngle: 90 }, servo.spec, true, false, 0, 0);
    assert.equal(servo.rig.servoArm!.rotation.y, 0, 'Reset angle is applied even while render delta is frozen');

    const motor = build('dcmotor');
    motor.update({ ...state, motorSpeed: 0.5 });
    assert.ok(motor.rig.rotor!.rotation.y > 0);
    motor.update({ ...state, motorSpeed: -0.5 });
    assert.equal(motor.rig.rotor!.rotation.y, 0, 'equal reverse drive cancels forward rotation');
    motor.update({ ...state, active: false, motorSpeed: 1 });
    assert.equal(motor.rig.rotor!.rotation.y, 0);

    updatePinHighlights(led.rig, false, null, null);
    assert.ok(led.rig.pinRings.every((pin) => pin.label!.visible), 'selected part exposes its named pins');
  } finally {
    rigs.forEach((rig) => disposeObject3D(rig.root));
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('OLED updates its owned texture in place with simulator text and releases every texture once', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const drawnText: string[] = [];
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement() {
      const ctx = new Proxy({ fillText(text: string) { drawnText.push(text); } }, {
        get(target, key) { return key in target ? Reflect.get(target, key) : () => {}; },
        set(target, key, value) { Reflect.set(target, key, value); return true; },
      });
      return { width: 0, height: 0, getContext() { return ctx; } };
    },
  } });
  const spec = getMokxiPartById('ssd1306')!;
  const rig = buildWorkbenchPartMesh(spec, 'display');
  try {
    const initialMap = rig.screenMat!.map!;
    const placed: PlacedWorkbenchPart = { uid: 'display', partId: spec.id, pos: [0, 0, 0], rotY: 0, slotIndex: 0, toggleOn: true, analogValue: 0 };
    const state: PartRuntimeState = { active: true, level: 1, voltage: 3.3, readout: '34.2 C', statusVi: 'I2C', displayLines: ['Temp: 34.2 C', 'ALARM ON'] };
    drawnText.length = 0;
    updateWorkbenchPartRig(rig, placed, state, spec, false, false, 0.016, 0);
    assert.equal(rig.screenMat!.map, initialMap);
    assert.deepEqual(drawnText, state.displayLines);
    drawnText.length = 0;
    updateWorkbenchPartRig(rig, placed, { ...state, active: false, displayLines: [] }, spec, false, false, 0.016, 1);
    assert.equal(rig.screenMat!.map, initialMap);
    assert.deepEqual(drawnText, [], 'stopped display is blank');
    assert.equal(rig.screenMat!.emissiveIntensity, 0, 'stopped OLED emits no light');
    const disposeCounts = new Map<THREE.Texture, number>();
    rig.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture && !disposeCounts.has(value)) {
            disposeCounts.set(value, 0);
            value.addEventListener('dispose', () => disposeCounts.set(value, disposeCounts.get(value)! + 1));
          }
        }
      }
    });
    disposeObject3D(rig.root);
    assert.ok(disposeCounts.size > 4);
    assert.ok([...disposeCounts.values()].every((count) => count === 1));
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('interactive models reflect actual switch, analog, relay and powered sensor state and release instance buffers', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement() { return { width: 0, height: 0, getContext() { return null; } }; },
  } });
  const rigs: ReturnType<typeof buildWorkbenchPartMesh>[] = [];
  const placed: PlacedWorkbenchPart = { uid: 'test', partId: '', pos: [0, 0, 0], rotY: 0, slotIndex: 0, toggleOn: false, analogValue: 0 };
  const off: PartRuntimeState = { active: false, powered: false, level: 0, voltage: 0, readout: 'OFF', statusVi: 'OFF' };
  const build = (id: string) => {
    const spec = getMokxiPartById(id)!;
    const rig = buildWorkbenchPartMesh(spec, id);
    rigs.push(rig);
    return { rig, update: (part: Partial<PlacedWorkbenchPart>, state = off, time = 0) => updateWorkbenchPartRig(rig, { ...placed, ...part, partId: id }, state, spec, false, false, 0.1, time) };
  };
  try {
    const button = build('pushbutton');
    button.update({ toggleOn: false });
    const openY = button.rig.buttonCap!.position.y;
    button.update({ toggleOn: true });
    assert.ok(button.rig.buttonCap!.position.y < openY, 'physical cap follows input even while stopped');
    assert.equal(button.rig.buttonCap!.children[0].userData.interaction, 'toggle');

    const pot = build('potentiometer');
    pot.update({ analogValue: 0 });
    const angle0 = pot.rig.knob!.rotation.y;
    pot.update({ analogValue: 100 });
    assert.equal(angle0 - pot.rig.knob!.rotation.y, Math.PI * 1.5, 'analog range spans exactly 270 degrees');
    assert.equal(pot.rig.knob!.userData.interaction, 'analog');

    const relaySpec = MOKXI_PARTS.find((spec) => spec.visualKind === 'relay')!;
    const relay = build(relaySpec.id);
    relay.update({});
    const openAngle = relay.rig.relayArm!.rotation.z;
    relay.update({}, { ...off, active: true, powered: true, level: 1 });
    assert.notEqual(relay.rig.relayArm!.rotation.z, openAngle, 'relay contact responds to coil state');

    const sensorSpec = MOKXI_PARTS.find((spec) => spec.visualKind === 'sensor_ultrasonic')!;
    const sensor = build(sensorSpec.id);
    sensor.update({}, off, 5);
    assert.ok(sensor.rig.sensorWaves!.every((wave) => !wave.visible));
    sensor.update({}, { ...off, active: true, powered: true, level: 0.1 }, 0.3);
    const shortRange = sensor.rig.sensorWaves![0].scale.x;
    sensor.update({}, { ...off, active: true, powered: true, level: 0.9 }, 0.3);
    assert.ok(sensor.rig.sensorWaves![0].scale.x > shortRange, 'measured distance controls echo range');
    sensor.update({}, { ...off, active: true, powered: false }, 50);
    assert.ok(sensor.rig.sensorWaves!.every((wave) => !wave.visible && wave.material.opacity === 0));

    const breadboardSpec = MOKXI_PARTS.find((spec) => spec.visualKind === 'breadboard')!;
    const breadboard = build(breadboardSpec.id);
    const sockets = breadboard.rig.root.getObjectByName('breadboard-sockets') as THREE.InstancedMesh;
    assert.equal(sockets.count, 238);
    let instancesDisposed = 0;
    sockets.addEventListener('dispose', () => { instancesDisposed++; });
    disposeObject3D(breadboard.rig.root);
    rigs.splice(rigs.indexOf(breadboard.rig), 1);
    assert.equal(instancesDisposed, 1, 'instance buffers receive their disposal event');

    const led = build('led');
    updatePinHighlights(led.rig, false, null, null, { A: 0.5, C: 0 });
    assert.equal(led.rig.pinRings.find((pin) => pin.pinName === 'A')!.ringMat.color.getHexString(), 'fbbf24');
    updatePinHighlights(led.rig, false, null, null, { A: 1 });
    assert.equal(led.rig.pinRings.find((pin) => pin.pinName === 'A')!.ringMat.color.getHexString(), '34d399');
  } finally {
    rigs.forEach((rig) => disposeObject3D(rig.root));
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
