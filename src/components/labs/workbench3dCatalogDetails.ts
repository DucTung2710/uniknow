import * as THREE from 'three';
import type { MokxiPartSpec } from './mokxiPartsCatalog';

/** Catalog families add physical details; they never invent electrical state. */
export function getCatalogModelFamily(spec: MokxiPartSpec): string {
  const name = `${spec.id} ${spec.nameEn}`.toLowerCase();
  if (spec.visualKind === 'led' && !['led', 'rgbled', 'powerled', 'bicolorled', 'trafficlight', 'laser', 'irled', 'ky005', 'ky034', 'jewel7'].includes(spec.id)) {
    if (/amplifier|audio|codec|dac|mp3|voice|pam8403|pcm5102|vs1053|yx5300|uda1334|ns4168|jq6500|tda7297|wt588|es83/.test(name)) return 'output:audio-board';
    if (/driver|darlington|mosfet|dimmer/.test(name)) return 'output:driver-board';
    if (/heat|peltier|nichrome|kettle/.test(name)) return 'output:heater';
    if (/robot|chassis|balancebot/.test(name)) return 'output:robot-chassis';
    if (/cabinet|barrier|sorter|dispenser/.test(name)) return 'output:appliance';
    if (/printer/.test(name)) return 'output:printer';
    if (/siren/.test(name)) return 'output:siren';
    if (/electromagnet/.test(name)) return 'output:electromagnet';
    if (/encoder/.test(name)) return 'output:encoder';
    return 'output:controller';
  }
  if (spec.visualKind === 'sensor_module') {
    if (/microphone|sound|electret/.test(name)) return 'sensor:microphone';
    if (/pir|am312|motion sensor/.test(name)) return 'sensor:pir';
    if (/photoresistor|\bldr\b|ldrmodule/.test(name)) return 'sensor:photoresistor';
    if (/camera|color sensor|spectral/.test(name)) return 'sensor:optical';
    if (/proximity|distance|lidar|time.of.flight|vl53|vl61|line sensor|line tracker|qtr8|flame/.test(name)) return 'sensor:optical';
    if (/imu|accelerometer|gyro|magnetometer|compass|orientation|hall|magnetic angle/.test(name)) return 'sensor:inertial';
    if (/force|load cell|strain|scale/.test(name)) return 'sensor:force';
    if (/touch|fsr/.test(name)) return 'sensor:touch';
    if (/thermistor|temperature|temp |thermocouple|thermostat|humidity|pressure|baromet|air quality|co2|voc|dust|gas|weather/.test(name)) return 'sensor:environment';
    return 'sensor:breakout';
  }
  if (spec.visualKind === 'rf_module') {
    if (/real.time|rtc|ds3231|ds130[27]|pcf85/.test(name)) return 'module:rtc';
    if (/ethernet/.test(name)) return 'module:ethernet';
    if (/microsd|dfplayer/.test(name)) return 'module:storage';
    if (/usb/.test(name)) return 'module:usb';
    if (/rfid|nfc/.test(name)) return 'module:rfid';
    if (/bluetooth|ble |wifi|radio|lora|gsm|lte|cellular|gps|433|2.4 ghz/.test(name)) return 'module:radio';
    return 'module:interface';
  }
  if (spec.visualKind === 'module_pcb') {
    if (/usb|tp4056|ip5306|bq24074/.test(name)) return 'power:usb';
    if (/wireless charging/.test(name)) return 'power:coil';
    if (/converter|transformer/.test(name)) return 'power:magnetics';
    if (/pouch/.test(name)) return 'power:pouch';
    if (/fuse/.test(name)) return 'power:fuse';
    return 'power:breakout';
  }
  if (spec.visualKind === 'transistor' && spec.pins.length > 3) return 'package:dip';
  if (spec.visualKind === 'ic_dip') return 'package:dip';
  return spec.visualKind;
}

const dark = '#111827';
const silver = '#cbd5e1';
function material(color: string, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness });
}
function box(group: THREE.Group, size: [number, number, number], pos: [number, number, number], color: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color));
  mesh.position.set(...pos);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
function cylinder(group: THREE.Group, radius: number, height: number, pos: [number, number, number], color: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 20), material(color, color === silver ? 0.7 : 0.05));
  mesh.position.set(...pos);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
function topLabel(group: THREE.Group, title: string, subtitle: string, y: number, z = 0.15, width = 0.64): void {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 80);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.font = 'bold 25px monospace';
    ctx.fillText(title.toUpperCase().slice(0, 18), 128, 30, 250);
    ctx.font = '18px monospace';
    ctx.fillText(subtitle.slice(0, 27), 128, 61, 250);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 80 / 256), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  label.name = 'catalog-silkscreen';
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, y, z);
  group.add(label);
}

/** Real lead count and pin-one orientation for ICs, including legacy mux IDs. */
function decorateDip(root: THREE.Group, spec: MokxiPartSpec): void {
  if (spec.visualKind === 'transistor') {
    // Multiplexers were historically assigned the TO-220 visual category.
    for (const child of [...root.children]) {
      root.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        for (const mat of Array.isArray(child.material) ? child.material : [child.material]) {
          if (!mat.userData.shared) mat.dispose();
        }
      }
    }
    box(root, [1.24, 0.2, 0.72], [0, 0.14, 0], dark);
    topLabel(root, spec.id, 'PIN 1', 0.245, 0, 0.95);
  } else {
    // Remove the twelve decorative legs from the old generic package.
    const removedGeometries = new Set<THREE.BufferGeometry>();
    for (const child of [...root.children]) {
      if (!(child instanceof THREE.Mesh) || !(child.geometry instanceof THREE.BoxGeometry)) continue;
      const p = child.geometry.parameters;
      if (p.width === 0.065 && p.height === 0.16 && p.depth === 0.1) {
        root.remove(child);
        // The legacy legs share a palette material and one geometry.
        if (!removedGeometries.has(child.geometry)) child.geometry.dispose();
        removedGeometries.add(child.geometry);
      }
    }
  }
  const count = spec.pins.length;
  const half = Math.ceil(count / 2);
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(Math.min(0.06, 1.05 / Math.max(1, half) * 0.6), 0.16, 0.13), material(silver, 0.8), count);
  pins.name = 'physical-package-pins';
  const transform = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const row = i < half ? 0 : 1;
    const index = row === 0 ? i : count - i - 1;
    transform.position.set(half < 2 ? 0 : -0.51 + index * 1.02 / (half - 1), 0.09, row === 0 ? -0.4 : 0.4);
    transform.updateMatrix();
    pins.setMatrixAt(i, transform.matrix);
  }
  pins.instanceMatrix.needsUpdate = true;
  root.add(pins);
  const notch = cylinder(root, 0.07, 0.007, [-0.55, 0.247, 0], '#475569');
  notch.name = 'pin-one-notch';
  cylinder(root, 0.023, 0.007, [-0.48, 0.248, -0.22], '#e2e8f0');
}

function opticalDetail(group: THREE.Group): void {
  box(group, [0.42, 0.16, 0.24], [0, 0.2, -0.07], dark);
  for (const x of [-0.11, 0.11]) {
    cylinder(group, 0.074, 0.025, [x, 0.294, -0.07], x < 0 ? '#7f1d1d' : '#0f172a');
    cylinder(group, 0.041, 0.008, [x, 0.312, -0.07], '#991b1b');
  }
}

function coil(group: THREE.Group, y: number, radius = 0.25): void {
  for (let i = 0; i < 5; i++) {
    const winding = new THREE.Mesh(new THREE.TorusGeometry(radius - i * 0.034, 0.011, 6, 28), material('#b87333', 0.7));
    winding.rotation.x = -Math.PI / 2;
    winding.position.set(0, y, -0.04);
    group.add(winding);
  }
}

function usbSocket(group: THREE.Group): void {
  box(group, [0.35, 0.15, 0.23], [-0.27, 0.18, -0.22], silver);
  box(group, [0.27, 0.085, 0.012], [-0.27, 0.18, -0.342], '#1e293b');
  box(group, [0.17, 0.018, 0.018], [-0.27, 0.165, -0.351], '#fbbf24');
}

/** Keep the original live indicator material referenced by the runtime rig. */
function replaceLegacyOutput(root: THREE.Group): THREE.MeshPhysicalMaterial | undefined {
  let indicator: THREE.MeshPhysicalMaterial | undefined;
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    indicator ??= materials.find((mat): mat is THREE.MeshPhysicalMaterial => mat instanceof THREE.MeshPhysicalMaterial);
  });
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const protectedTextures = new Set<THREE.Texture>();
  if (indicator) for (const value of Object.values(indicator)) if (value instanceof THREE.Texture) protectedTextures.add(value);
  for (const child of [...root.children]) {
    if (child instanceof THREE.PointLight) {
      child.position.set(-0.35, 0.2, 0.25);
      child.distance = 0.8;
      continue;
    }
    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      if (!geometries.has(object.geometry)) {
        geometries.add(object.geometry);
        object.geometry.dispose();
      }
      for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
        if (mat === indicator || mat.userData.shared || materials.has(mat)) continue;
        materials.add(mat);
        for (const value of Object.values(mat)) {
          if (!(value instanceof THREE.Texture) || textures.has(value) || protectedTextures.has(value)) continue;
          textures.add(value);
          value.dispose();
        }
        mat.dispose();
      }
    });
    root.remove(child);
  }
  return indicator;
}

/** The indicator reports the existing electrical state; mechanisms stay static. */
function buildSemanticOutput(root: THREE.Group, spec: MokxiPartSpec, family: string): void {
  const liveIndicator = replaceLegacyOutput(root);
  const detail = new THREE.Group();
  detail.name = 'catalog-output-hardware';
  root.add(detail);
  const pcb = () => box(detail, [0.98, 0.075, 0.72], [0, 0.065, 0], '#0f766e');
  const terminal = (x: number, z: number, count = 2) => {
    box(detail, [count * 0.115 + 0.03, 0.15, 0.18], [x, 0.17, z], '#2563eb');
    for (let i = 0; i < count; i++) {
      const cx = x + (i - (count - 1) / 2) * 0.115;
      cylinder(detail, 0.03, 0.008, [cx, 0.25, z], silver);
      box(detail, [0.042, 0.006, 0.007], [cx, 0.257, z], '#475569');
    }
  };
  let indicatorPosition: [number, number, number] = [-0.35, 0.13, 0.25];
  switch (family) {
    case 'output:driver-board':
    case 'output:audio-board': {
      pcb();
      box(detail, [0.4, 0.12, 0.32], [0, 0.18, -0.05], dark);
      if (/a4988|drv8825|tmc|tb6600|dm542|irf520|d4184|amplifier|tda/.test(`${spec.id} ${spec.nameEn}`.toLowerCase())) {
        box(detail, [0.34, 0.055, 0.27], [0, 0.268, -0.05], '#475569');
        for (let i = 0; i < 6; i++) box(detail, [0.026, 0.12, 0.26], [-0.15 + i * 0.06, 0.35, -0.05], '#64748b');
      }
      terminal(-0.23, -0.26);
      terminal(0.23, 0.25, family === 'output:audio-board' ? 3 : 2);
      cylinder(detail, 0.07, 0.17, [0.32, 0.2, -0.15], '#334155');
      cylinder(detail, 0.06, 0.007, [0.32, 0.29, -0.15], silver);
      topLabel(detail, spec.id, 'CONTROL / OUT', 0.108, 0.11, 0.55);
      break;
    }
    case 'output:heater': {
      const wireCoil = /nichrome|kettle/.test(spec.id);
      box(detail, [0.94, 0.08, 0.66], [0, 0.1, 0], wireCoil ? '#e2e8f0' : /peltier/.test(spec.id) ? '#f8fafc' : '#b45309');
      for (let i = 0; i < 7; i++) {
        box(detail, [0.75, 0.014, 0.018], [0, 0.15, -0.24 + i * 0.08], wireCoil ? '#9ca3af' : '#d97706');
        if (i < 6) box(detail, [0.018, 0.014, 0.08], [i % 2 ? -0.375 : 0.375, 0.15, -0.2 + i * 0.08], '#92400e');
      }
      topLabel(detail, spec.id, 'HEATER', 0.17, 0, 0.54);
      indicatorPosition = [-0.42, 0.17, 0.27];
      break;
    }
    case 'output:robot-chassis': {
      box(detail, [0.96, 0.1, 0.68], [0, 0.25, 0], '#d6a64d');
      const wheelCount = /4wd/.test(spec.id) ? 4 : 2;
      for (let i = 0; i < wheelCount; i++) {
        const x = i % 2 ? 0.53 : -0.53;
        const z = wheelCount > 2 ? (i < 2 ? -0.21 : 0.21) : 0;
        const wheel = cylinder(detail, 0.23, 0.13, [x, 0.24, z], '#1e293b');
        wheel.rotation.z = Math.PI / 2;
        const hub = cylinder(detail, 0.115, 0.14, [x, 0.24, z], '#facc15');
        hub.rotation.z = Math.PI / 2;
      }
      box(detail, [0.4, 0.13, 0.27], [0, 0.36, 0.07], '#334155');
      box(detail, [0.31, 0.06, 0.23], [0, 0.34, -0.22], '#0f766e');
      topLabel(detail, spec.id, 'CHASSIS', 0.437, 0.07, 0.38);
      indicatorPosition = [-0.31, 0.32, 0.23];
      break;
    }
    case 'output:appliance': {
      box(detail, [0.84, 0.7, 0.61], [0, 0.4, 0], '#334155');
      box(detail, [0.66, 0.42, 0.018], [0, 0.47, 0.316], '#0f172a');
      box(detail, [0.58, 0.055, 0.16], [0, 0.2, 0.36], '#64748b');
      if (/barrier/.test(spec.id)) {
        box(detail, [1.02, 0.065, 0.08], [0.48, 0.65, 0.05], '#f8fafc');
        for (let i = 0; i < 5; i++) box(detail, [0.09, 0.07, 0.085], [0.12 + i * 0.19, 0.65, 0.05], '#dc2626');
      }
      topLabel(detail, spec.id, 'CONTROL', 0.758, 0, 0.72);
      indicatorPosition = [-0.3, 0.765, 0.22];
      break;
    }
    case 'output:printer': {
      box(detail, [0.87, 0.36, 0.65], [0, 0.25, 0], dark);
      box(detail, [0.64, 0.02, 0.04], [0, 0.44, -0.07], '#64748b');
      box(detail, [0.48, 0.012, 0.36], [0, 0.453, 0.09], '#f8fafc');
      for (let i = 0; i < 5; i++) box(detail, [0.3 - (i % 2) * 0.07, 0.002, 0.008], [0, 0.461, -0.01 + i * 0.045], '#94a3b8');
      indicatorPosition = [-0.34, 0.44, 0.24];
      break;
    }
    case 'output:siren': {
      box(detail, [0.58, 0.09, 0.5], [0, 0.09, 0], '#334155');
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.12, 0.39, 24, 1, true), material('#ef4444'));
      horn.position.set(0, 0.31, 0);
      detail.add(horn);
      cylinder(detail, 0.12, 0.025, [0, 0.5, 0], '#991b1b');
      indicatorPosition = [-0.24, 0.15, 0.2];
      break;
    }
    case 'output:electromagnet': {
      cylinder(detail, 0.3, 0.28, [0, 0.22, 0], '#64748b');
      cylinder(detail, 0.24, 0.018, [0, 0.37, 0], silver);
      cylinder(detail, 0.16, 0.02, [0, 0.385, 0], '#475569');
      indicatorPosition = [-0.24, 0.38, 0.14];
      break;
    }
    case 'output:encoder': {
      cylinder(detail, 0.28, 0.29, [0, 0.24, 0], silver);
      cylinder(detail, 0.085, 0.23, [0, 0.48, 0], '#9ca3af');
      indicatorPosition = [-0.23, 0.39, 0.15];
      break;
    }
    default: {
      pcb();
      box(detail, [0.56, 0.23, 0.4], [0, 0.24, -0.04], '#334155');
      topLabel(detail, spec.id, 'CONTROL', 0.361, -0.04, 0.52);
      terminal(0.26, 0.25);
      break;
    }
  }
  if (liveIndicator) {
    const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), liveIndicator);
    indicator.position.set(...indicatorPosition);
    indicator.name = 'simulation-status-indicator';
    detail.add(indicator);
    for (const child of root.children) if (child instanceof THREE.PointLight) child.position.copy(indicator.position).addScalar(0.025);
  }
}

export function decorateCatalogPart(root: THREE.Group, spec: MokxiPartSpec): void {
  const family = getCatalogModelFamily(spec);
  root.userData.catalogPartId = spec.id;
  root.userData.modelFamily = family;
  root.userData.catalogPinCount = spec.pins.length;
  if (family.startsWith('output:')) {
    buildSemanticOutput(root, spec, family);
    return;
  }
  if (family === 'package:dip') {
    decorateDip(root, spec);
    return;
  }
  if (spec.visualKind === 'capacitor') {
    for (const angle of [-Math.PI / 4, Math.PI / 4]) {
      const vent = box(root, [0.25, 0.004, 0.009], [0, 0.523, 0], '#64748b');
      vent.rotation.y = angle;
    }
    for (const x of [-0.09, 0.09]) cylinder(root, 0.017, 0.13, [x, 0.065, 0], silver);
  }
  if (spec.visualKind === 'resistor') {
    // No resistance value exists in the catalog: retain bands without claiming a value.
    root.userData.valueSpecified = false;
  }
  if (!family.startsWith('sensor:') && !family.startsWith('module:') && !family.startsWith('power:')) return;
  const detail = new THREE.Group();
  detail.name = 'catalog-hardware-detail';
  root.add(detail);
  topLabel(detail, spec.id, spec.pins.length + ' PINS', 0.108, 0.14);
  switch (family) {
    case 'sensor:photoresistor': {
      const disc = cylinder(detail, 0.21, 0.035, [0, 0.225, -0.07], '#d6aa6b');
      disc.name = 'photoresistor-disc';
      for (let i = 0; i < 5; i++) {
        box(detail, [0.26, 0.004, 0.012], [0, 0.246, -0.19 + i * 0.06], '#7c2d12');
        if (i < 4) box(detail, [0.012, 0.004, 0.06], [i % 2 ? -0.13 : 0.13, 0.246, -0.16 + i * 0.06], '#7c2d12');
      }
      break;
    }
    case 'sensor:pir': {
      cylinder(detail, 0.25, 0.06, [0, 0.23, -0.07], '#e2e8f0');
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), material('#f1f5f9'));
      dome.position.set(0, 0.26, -0.07);
      dome.name = 'fresnel-motion-lens';
      detail.add(dome);
      break;
    }
    case 'sensor:microphone': {
      cylinder(detail, 0.15, 0.14, [0, 0.24, -0.07], silver);
      cylinder(detail, 0.12, 0.007, [0, 0.315, -0.07], '#334155');
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) cylinder(detail, 0.016, 0.006, [x * 0.052, 0.321, -0.07 + z * 0.052], '#0f172a');
      break;
    }
    case 'sensor:optical': opticalDetail(detail); break;
    case 'sensor:inertial': {
      const colors = ['#ef4444', '#22c55e', '#3b82f6'];
      for (let axis = 0; axis < 3; axis++) {
        const direction = new THREE.Vector3(axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0);
        const origin = new THREE.Vector3(0, 0.22, -0.07);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.23, 6), material(colors[axis]));
        shaft.position.copy(origin).addScaledVector(direction, 0.115);
        shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        detail.add(shaft);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 8), material(colors[axis]));
        tip.position.copy(origin).addScaledVector(direction, 0.26);
        tip.quaternion.copy(shaft.quaternion);
        detail.add(tip);
      }
      break;
    }
    case 'sensor:touch': cylinder(detail, 0.19, 0.012, [0, 0.21, -0.07], '#b87333'); break;
    case 'sensor:force': {
      box(detail, [0.64, 0.12, 0.24], [0, 0.23, -0.07], silver);
      for (const x of [-0.23, 0.23]) cylinder(detail, 0.035, 0.007, [x, 0.294, -0.07], '#334155');
      break;
    }
    case 'sensor:environment': {
      cylinder(detail, 0.13, 0.08, [0, 0.23, -0.07], silver);
      cylinder(detail, 0.022, 0.005, [0, 0.273, -0.07], '#334155');
      break;
    }
    case 'module:rtc': {
      cylinder(detail, 0.22, 0.075, [0.13, 0.25, -0.07], silver);
      box(detail, [0.04, 0.006, 0.12], [0.13, 0.293, -0.07], '#64748b');
      box(detail, [0.12, 0.006, 0.04], [0.13, 0.293, -0.07], '#64748b');
      break;
    }
    case 'module:ethernet': {
      box(detail, [0.48, 0.26, 0.38], [0.17, 0.25, -0.1], silver);
      box(detail, [0.37, 0.15, 0.014], [0.17, 0.25, -0.298], dark);
      for (let i = 0; i < 8; i++) box(detail, [0.016, 0.06, 0.02], [0.03 + i * 0.04, 0.24, -0.31], '#fbbf24');
      break;
    }
    case 'module:storage': {
      box(detail, [0.46, 0.04, 0.32], [0.12, 0.255, -0.06], silver);
      box(detail, [0.33, 0.025, 0.13], [0.12, 0.25, -0.25], '#1e293b');
      break;
    }
    case 'module:usb':
    case 'power:usb': usbSocket(detail); break;
    case 'module:radio': {
      for (let i = 0; i < 4; i++) {
        box(detail, [0.03, 0.012, 0.22], [0.25 + i * 0.05, 0.112, -0.15], '#d6b45b');
        if (i < 3) box(detail, [0.05, 0.012, 0.03], [0.275 + i * 0.05, 0.112, i % 2 ? -0.25 : -0.05], '#d6b45b');
      }
      break;
    }
    case 'module:rfid':
    case 'power:coil': coil(detail, 0.24); break;
    case 'power:magnetics': {
      cylinder(detail, 0.22, 0.16, [0.14, 0.24, -0.08], '#475569');
      coil(detail, 0.325, 0.19);
      break;
    }
    case 'power:pouch': {
      box(detail, [0.83, 0.13, 0.5], [0, 0.25, -0.03], silver);
      box(detail, [0.07, 0.02, 0.11], [-0.15, 0.25, -0.33], '#dc2626');
      box(detail, [0.07, 0.02, 0.11], [0.15, 0.25, -0.33], dark);
      topLabel(detail, 'LI-PO', '1S', 0.319, -0.03, 0.53);
      break;
    }
    case 'power:fuse': {
      const fuse = cylinder(detail, 0.075, 0.5, [0, 0.23, -0.04], '#dbeafe');
      fuse.rotation.z = Math.PI / 2;
      for (const x of [-0.24, 0.24]) {
        const cap = cylinder(detail, 0.083, 0.1, [x, 0.23, -0.04], silver);
        cap.rotation.z = Math.PI / 2;
      }
      box(detail, [0.4, 0.012, 0.012], [0, 0.23, -0.04], '#94a3b8');
      break;
    }
  }
}
