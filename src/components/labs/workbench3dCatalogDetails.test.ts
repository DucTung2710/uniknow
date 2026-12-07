import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOKXI_PARTS, getMokxiPartById } from './mokxiPartsCatalog';
import { decorateCatalogPart, getCatalogModelFamily } from './workbench3dCatalogDetails';
import { buildWorkbenchPartMesh, disposeObject3D, updatePinHighlights, updateWorkbenchPartRig } from './workbench3dMesh';
import type { PartRuntimeState, PlacedWorkbenchPart } from './workbench3dEngine';

test('catalog distinguishes hardware families by function and IC lead count', () => {
  const expected = {
    ldr: 'sensor:photoresistor', pir: 'sensor:pir', inmp441: 'sensor:microphone',
    mpu6050: 'sensor:inertial', vl53l0x: 'sensor:optical', ds3231: 'module:rtc',
    w5500: 'module:ethernet', microsd: 'module:storage', mfrc522: 'module:rfid',
    qitx: 'power:coil', lm2596: 'power:magnetics', cd74hc4067: 'package:dip',
    a4988: 'output:driver-board', pcm5102: 'output:audio-board', heatpad: 'output:heater',
    chassis4wd: 'output:robot-chassis', thermalprinter: 'output:printer',
  };
  for (const [id, family] of Object.entries(expected)) assert.equal(getCatalogModelFamily(getMokxiPartById(id)!), family, id);
});

test('replacing a legacy LED model preserves runtime targets and disposes removed resources once', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement() { return { width: 0, height: 0, getContext() { return null; } }; },
  } });
  try {
    const root = new THREE.Group();
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const map = new THREE.Texture();
    const material = new THREE.MeshStandardMaterial({ map });
    const live = new THREE.MeshPhysicalMaterial();
    const shared = new THREE.MeshStandardMaterial();
    shared.userData.shared = true;
    const counts = { geometry: 0, material: 0, map: 0, live: 0, shared: 0 };
    geometry.addEventListener('dispose', () => counts.geometry++);
    material.addEventListener('dispose', () => counts.material++);
    map.addEventListener('dispose', () => counts.map++);
    live.addEventListener('dispose', () => counts.live++);
    shared.addEventListener('dispose', () => counts.shared++);
    root.add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, live), new THREE.Mesh(geometry, shared));
    const light = new THREE.PointLight();
    root.add(light);
    decorateCatalogPart(root, getMokxiPartById('a4988')!);
    assert.deepEqual(counts, { geometry: 1, material: 1, map: 1, live: 0, shared: 0 });
    const indicator = root.getObjectByName('simulation-status-indicator');
    assert.ok(indicator instanceof THREE.Mesh);
    assert.equal(indicator.material, live);
    assert.equal(light.parent, root);
    disposeObject3D(root);
    assert.equal(counts.live, 1);
    assert.equal(counts.shared, 0);
    shared.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('every catalog part builds, exposes all real pins, updates and disposes owned resources once', () => {
  const documentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement() { return { width: 0, height: 0, getContext() { return null; } }; },
  } });
  const active: PartRuntimeState = { active: true, powered: true, level: 0.4, voltage: 1.32, readout: '40%', statusVi: 'TEST', motorSpeed: -0.4, servoAngle: 45, frequencyHz: 880, displayLines: ['CATALOG TEST'] };
  try {
    for (const spec of MOKXI_PARTS) {
      const rig = buildWorkbenchPartMesh(spec, spec.id);
      const part: PlacedWorkbenchPart = { uid: spec.id, partId: spec.id, slotIndex: 0, pos: [0, 0, 0], rotY: 0, toggleOn: true, analogValue: 40 };
      assert.equal(rig.root.userData.catalogPartId, spec.id);
      assert.equal(rig.root.userData.modelFamily, getCatalogModelFamily(spec), spec.id);
      assert.equal(rig.pinRings.length, spec.pins.length, spec.id + ' pin count');
      assert.deepEqual(rig.pinRings.map((pin) => pin.pinName), spec.pins, spec.id + ' pin names');
      if (getCatalogModelFamily(spec) === 'package:dip') {
        const physical = rig.root.getObjectByName('physical-package-pins');
        assert.ok(physical instanceof THREE.InstancedMesh, spec.id);
        assert.equal(physical.count, spec.pins.length, spec.id);
      }
      updateWorkbenchPartRig(rig, part, active, spec, true, false, 0.05, 1, true);
      updatePinHighlights(rig, false, null, null);
      assert.ok(rig.pinRings.every((pin) => pin.label?.visible), spec.id + ' selected labels');
      updateWorkbenchPartRig(rig, part, { ...active, active: false, powered: false, level: 0, motorSpeed: 0, servoAngle: 90, displayLines: [] }, spec, false, false, 0.05, 2, false);
      if (rig.statusLedMat) assert.equal(rig.statusLedMat.emissiveIntensity, 0, spec.id);
      if (rig.domeMat) assert.equal(rig.domeMat.emissiveIntensity, 0, spec.id);
      if (rig.pointLight) assert.equal(rig.pointLight.intensity, 0, spec.id);
      if (rig.screenMat) assert.equal(rig.screenMat.emissiveIntensity, 0, spec.id);
      const bounds = new THREE.Box3().setFromObject(rig.root);
      assert.ok([...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite), spec.id + ' finite bounds');
      const owned = new Map<THREE.EventDispatcher, number>();
      const watch = (resource: THREE.EventDispatcher) => {
        if (owned.has(resource)) return;
        owned.set(resource, 0);
        resource.addEventListener('dispose' as never, (() => owned.set(resource, owned.get(resource)! + 1)) as never);
      };
      rig.root.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite || object instanceof THREE.LineSegments)) return;
        if (object instanceof THREE.InstancedMesh) watch(object);
        if (!(object instanceof THREE.Sprite)) watch(object.geometry);
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          if (mat.userData.shared) continue;
          watch(mat);
          for (const value of Object.values(mat)) if (value instanceof THREE.Texture) watch(value);
        }
      });
      disposeObject3D(rig.root);
      assert.ok([...owned.values()].every((count) => count === 1), spec.id + ' disposes every owned resource once');
    }
    assert.equal(MOKXI_PARTS.length, 879);
  } finally {
    if (documentDescriptor) Object.defineProperty(globalThis, 'document', documentDescriptor);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
