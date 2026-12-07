import * as THREE from 'three';
import type { MokxiPartSpec } from './mokxiPartsCatalog';

/** Owned by one rig; updated by the workbench's existing render loop. */
export interface InteractiveModelTargets {
  buttonCap?: THREE.Object3D;
  relayArm?: THREE.Object3D;
  sensorWaves?: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[];
}

interface ModelBuild extends InteractiveModelTargets {
  badgeY: number;
  accentHex: string;
  knob?: THREE.Object3D;
  rotor?: THREE.Object3D;
  statusLedMat?: THREE.MeshStandardMaterial;
}

const plastic = (color: string, roughness = 0.45) => new THREE.MeshStandardMaterial({ color, roughness });
const metal = (color = '#cbd5e1') => new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.78 });

function box(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent: THREE.Object3D, radius: number, height: number, pos: [number, number, number], mat: THREE.Material, segments = 32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), mat);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function ring(parent: THREE.Object3D, radius: number, tube: number, y: number, mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 40), mat);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

function topLabel(parent: THREE.Object3D, text: string, width: number, depth: number, pos: [number, number, number], bg = '#174a8b') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64, 492);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
  label.rotation.x = -Math.PI / 2;
  label.position.set(...pos);
  parent.add(label);
  return label;
}

function header(parent: THREE.Object3D, count: number, z: number, y = 0.1, pitch = 0.12) {
  const gold = metal('#d7aa56');
  box(parent, [(count - 1) * pitch + 0.08, 0.08, 0.12], [0, y + 0.04, z], plastic('#202534'));
  for (let i = 0; i < count; i++) box(parent, [0.022, 0.2, 0.022], [(i - (count - 1) / 2) * pitch, y + 0.1, z], gold);
}

function buildPot(root: THREE.Group): ModelBuild {
  const blue = plastic('#315ca5');
  box(root, [0.84, 0.075, 0.85], [0, 0.055, 0], blue);
  header(root, 3, 0.28, 0.1, 0.31);
  cylinder(root, 0.265, 0.18, [0, 0.18, -0.05], metal('#a9b3c3'));
  cylinder(root, 0.29, 0.055, [0, 0.295, -0.05], plastic('#242c3b'));

  // The same 270 degree sweep is used by updateWorkbenchPartRig and the drag UI.
  const tickGeo = new THREE.BoxGeometry(0.014, 0.009, 0.04);
  const tickMat = plastic('#e2e8f0');
  for (let i = 0; i <= 18; i++) {
    const angle = THREE.MathUtils.degToRad(-135 + i * 15);
    const tick = new THREE.Mesh(tickGeo, tickMat);
    tick.position.set(Math.sin(angle) * 0.345, 0.1, -0.05 - Math.cos(angle) * 0.345);
    tick.rotation.y = -angle;
    root.add(tick);
  }
  const knob = new THREE.Group();
  knob.name = 'potentiometer-knob';
  knob.position.set(0, 0.38, -0.05);
  knob.userData.interaction = 'analog';
  cylinder(knob, 0.21, 0.21, [0, 0, 0], plastic('#252e3e'));
  const gripGeo = new THREE.BoxGeometry(0.018, 0.17, 0.026);
  const gripMat = plastic('#455268');
  const grips = new THREE.InstancedMesh(gripGeo, gripMat, 32);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 32; i++) {
    const angle = i / 32 * Math.PI * 2;
    matrix.makeRotationY(angle);
    matrix.setPosition(Math.sin(angle) * 0.213, 0, Math.cos(angle) * 0.213);
    grips.setMatrixAt(i, matrix);
  }
  knob.add(grips);
  cylinder(knob, 0.197, 0.026, [0, 0.118, 0], plastic('#354259'));
  box(knob, [0.033, 0.012, 0.16], [0, 0.14, -0.09], plastic('#fff3cf'));
  knob.traverse((child) => { child.userData.interaction = 'analog'; });
  root.add(knob);
  topLabel(root, '10 kΩ', 0.22, 0.09, [-0.26, 0.102, 0.26]);
  return { knob, badgeY: 0.85, accentHex: '#f59e0b' };
}

function buildButton(root: THREE.Group, spec: MokxiPartSpec): ModelBuild {
  const silver = metal();
  const black = plastic('#202532');
  box(root, [0.62, 0.13, 0.62], [0, 0.1, 0], black);
  box(root, [0.65, 0.028, 0.65], [0, 0.18, 0], silver);
  for (const x of [-0.34, 0.34]) for (const z of [-0.2, 0.2]) {
    box(root, [0.12, 0.035, 0.07], [x, 0.055, z], silver);
  }
  for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) cylinder(root, 0.027, 0.02, [x, 0.205, z], black, 12);
  const buttonCap = new THREE.Group();
  buttonCap.name = 'pushbutton-cap';
  buttonCap.position.y = 0.285;
  buttonCap.userData.interaction = 'toggle';
  cylinder(buttonCap, 0.185, 0.18, [0, 0, 0], plastic(/arcade/.test(spec.id) ? '#e75744' : '#db4248'));
  cylinder(buttonCap, 0.158, 0.014, [0, 0.097, 0], plastic('#ef6a60'));
  buttonCap.traverse((child) => { child.userData.interaction = 'toggle'; });
  root.add(buttonCap);
  return { buttonCap, badgeY: 0.75, accentHex: '#f59e0b' };
}

function buildFan(root: THREE.Group): ModelBuild {
  const silver = metal();
  const dark = plastic('#28313d');
  cylinder(root, 0.255, 0.36, [0, 0.25, 0], silver);
  cylinder(root, 0.275, 0.07, [0, 0.08, 0], dark);
  cylinder(root, 0.09, 0.16, [0, 0.49, 0], silver);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const vent = box(root, [0.06, 0.13, 0.012], [Math.sin(angle) * 0.253, 0.26, Math.cos(angle) * 0.253], dark);
    vent.rotation.y = angle;
  }
  const rotor = new THREE.Group();
  rotor.name = 'motor-fan-rotor';
  rotor.position.y = 0.59;
  const shape = new THREE.Shape();
  shape.moveTo(0.08, -0.055);
  shape.bezierCurveTo(0.24, -0.22, 0.53, -0.24, 0.54, -0.1);
  shape.bezierCurveTo(0.55, 0.09, 0.23, 0.13, 0.08, 0.055);
  shape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 0.008, bevelThickness: 0.008, curveSegments: 16 });
  bladeGeo.rotateX(-Math.PI / 2);
  const bladeMat = plastic('#e25b47', 0.3);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.y = i * Math.PI * 2 / 3;
    blade.castShadow = true;
    rotor.add(blade);
  }
  cylinder(rotor, 0.125, 0.1, [0, 0.025, 0], plastic('#f0ac41'));
  cylinder(rotor, 0.035, 0.016, [0, 0.083, 0], silver);
  root.add(rotor);
  // Guard belongs to the housing, so it stays still while the rotor turns.
  ring(root, 0.59, 0.018, 0.68, dark);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    const guard = box(root, [0.016, 0.016, 0.57], [Math.sin(angle) * 0.285, 0.69, Math.cos(angle) * 0.285], dark);
    guard.rotation.y = angle;
  }
  return { rotor, badgeY: 1.0, accentHex: '#ef4444' };
}

function buildMotorDriver(root: THREE.Group, spec: MokxiPartSpec): ModelBuild {
  const black = plastic('#252c37');
  const silver = metal();
  const powerDriver = /l298n|bts7960|xy160d|bldcesc/.test(spec.id);
  box(root, [1.16, 0.075, 0.82], [0, 0.06, 0], plastic('#b4463b'));
  box(root, [powerDriver ? 0.58 : 0.46, 0.11, 0.34], [0, 0.16, 0], black);
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.03, 0.13), silver, 16);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 16; i++) {
    matrix.makeTranslation(-0.235 + (i % 8) * 0.067, 0.12, i < 8 ? -0.21 : 0.21);
    legs.setMatrixAt(i, matrix);
  }
  root.add(legs);
  if (powerDriver) {
    const heatSink = plastic('#384451', 0.45);
    for (let i = 0; i < 7; i++) box(root, [0.044, 0.32, 0.4], [-0.23 + i * 0.077, 0.36, -0.02], heatSink);
  } else {
    topLabel(root, spec.id.toUpperCase(), 0.41, 0.15, [0, 0.221, 0], '#252c37');
  }
  for (const x of [-0.43, 0.43]) {
    const green = plastic('#327c59');
    box(root, [0.19, 0.17, 0.5], [x, 0.18, 0], green);
    for (const z of [-0.16, 0, 0.16]) {
      cylinder(root, 0.044, 0.014, [x, 0.274, z], silver, 16);
      box(root, [0.06, 0.004, 0.012], [x, 0.285, z], black);
    }
  }
  header(root, Math.min(6, spec.pins.length), 0.34, 0.1, 0.13);
  cylinder(root, 0.09, 0.2, [-0.27, 0.2, -0.28], black);
  cylinder(root, 0.083, 0.014, [-0.27, 0.306, -0.28], silver);
  return { badgeY: powerDriver ? 0.93 : 0.76, accentHex: '#ef4444' };
}

function buildGearMotor(root: THREE.Group): ModelBuild {
  const yellow = plastic('#edb831');
  const silver = metal();
  const dark = plastic('#252b37');
  box(root, [0.68, 0.34, 0.48], [-0.05, 0.24, 0], yellow);
  box(root, [0.14, 0.4, 0.52], [-0.25, 0.24, 0], yellow);
  cylinder(root, 0.15, 0.44, [0.2, 0.24, 0], silver).rotation.z = Math.PI / 2;
  for (const z of [-0.19, 0.19]) cylinder(root, 0.025, 0.012, [-0.23, 0.447, z], silver, 12);
  // The axle points along Y so this rig shares the existing signed rotor update.
  cylinder(root, 0.055, 0.18, [-0.14, 0.48, 0], silver);
  const rotor = new THREE.Group();
  rotor.name = 'tt-motor-wheel';
  rotor.position.set(-0.14, 0.61, 0);
  cylinder(rotor, 0.39, 0.15, [0, 0, 0], dark, 48);
  cylinder(rotor, 0.27, 0.155, [0, 0, 0], yellow, 32);
  cylinder(rotor, 0.08, 0.18, [0, 0, 0], silver);
  const tread = new THREE.InstancedMesh(new THREE.BoxGeometry(0.032, 0.16, 0.048), plastic('#3d4550'), 32);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 32; i++) {
    const angle = i / 32 * Math.PI * 2;
    matrix.makeRotationY(angle);
    matrix.setPosition(Math.sin(angle) * 0.391, 0, Math.cos(angle) * 0.391);
    tread.setMatrixAt(i, matrix);
  }
  rotor.add(tread);
  for (let i = 0; i < 5; i++) {
    const angle = i / 5 * Math.PI * 2;
    const hole = cylinder(rotor, 0.045, 0.008, [Math.sin(angle) * 0.18, 0.081, Math.cos(angle) * 0.18], dark, 16);
    hole.castShadow = false;
  }
  root.add(rotor);
  return { rotor, badgeY: 1.0, accentHex: '#eab308' };
}

function buildStepper(root: THREE.Group, spec: MokxiPartSpec): ModelBuild {
  const silver = metal();
  const dark = plastic('#303944');
  if (spec.id === 'nema17') {
    box(root, [0.72, 0.45, 0.72], [0, 0.3, 0], dark);
    box(root, [0.76, 0.09, 0.76], [0, 0.56, 0], silver);
    box(root, [0.76, 0.07, 0.76], [0, 0.08, 0], silver);
    for (const x of [-0.28, 0.28]) for (const z of [-0.28, 0.28]) cylinder(root, 0.03, 0.014, [x, 0.612, z], dark, 12);
  } else {
    cylinder(root, 0.34, 0.35, [0, 0.24, 0], silver);
    box(root, [0.88, 0.04, 0.16], [0, 0.12, 0], silver);
    box(root, [0.3, 0.18, 0.23], [0, 0.18, 0.31], plastic('#3e6ca4'));
  }
  const rotor = new THREE.Group();
  rotor.name = 'stepper-shaft';
  rotor.position.y = spec.id === 'nema17' ? 0.66 : 0.49;
  cylinder(rotor, 0.075, 0.22, [0, 0, 0], silver);
  const marker = box(rotor, [0.025, 0.008, 0.2], [0, 0.118, -0.045], plastic('#ef6848'));
  marker.castShadow = false;
  root.add(rotor);
  return { rotor, badgeY: 1.0, accentHex: '#64748b' };
}

function buildPumpOrVibrator(root: THREE.Group, spec: MokxiPartSpec): ModelBuild {
  const silver = metal();
  const dark = plastic('#28333e');
  cylinder(root, 0.24, 0.36, [0, 0.24, 0], silver);
  const rotor = new THREE.Group();
  rotor.position.y = 0.47;
  cylinder(rotor, 0.05, 0.12, [0, 0, 0], silver);
  if (spec.id === 'vibmotor') {
    box(rotor, [0.2, 0.08, 0.12], [0.08, 0.05, 0], metal('#bc9d66'));
  } else {
    cylinder(root, 0.28, 0.18, [0, 0.49, 0], dark);
    const outlet = cylinder(root, 0.065, 0.3, [0.3, 0.49, 0], dark, 20);
    outlet.rotation.z = Math.PI / 2;
    cylinder(root, 0.065, 0.18, [0, 0.66, 0], dark, 20);
    // Visible shaft stripe still indicates the simulated motor's direction.
    box(rotor, [0.11, 0.01, 0.025], [0.04, 0.07, 0], plastic('#e5b642'));
  }
  root.add(rotor);
  return { rotor, badgeY: 1.0, accentHex: '#64748b' };
}

function buildRelay(root: THREE.Group): ModelBuild {
  const blue = plastic('#2b6db3');
  const dark = plastic('#222b3b');
  const silver = metal();
  box(root, [1.18, 0.075, 0.8], [0, 0.06, 0], plastic('#17685f'));
  header(root, 3, 0.28, 0.1, 0.31);
  box(root, [0.62, 0.09, 0.54], [-0.16, 0.16, -0.02], dark);
  // A transparent inspection cover exposes the coil and moving contact.
  const cover = new THREE.MeshPhysicalMaterial({ color: '#73b5ea', transparent: true, opacity: 0.19, roughness: 0.18, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
  box(root, [0.65, 0.39, 0.57], [-0.16, 0.36, -0.02], cover);
  const coilMat = metal('#bc7135');
  const core = cylinder(root, 0.12, 0.25, [-0.24, 0.32, -0.07], dark);
  core.rotation.z = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const winding = new THREE.Mesh(new THREE.TorusGeometry(0.121, 0.009, 6, 24), coilMat);
    winding.rotation.y = Math.PI / 2;
    winding.position.set(-0.36 + i * 0.021, 0.32, -0.07);
    root.add(winding);
  }
  for (const x of [-0.4, -0.08]) {
    const end = box(root, [0.035, 0.28, 0.29], [x, 0.32, -0.07], dark);
    end.castShadow = false;
  }
  const relayArm = new THREE.Group();
  relayArm.name = 'relay-moving-contact';
  relayArm.position.set(-0.13, 0.445, 0.12);
  box(relayArm, [0.3, 0.022, 0.08], [0.11, 0, 0], silver);
  cylinder(relayArm, 0.035, 0.025, [0.24, -0.018, 0], metal('#e3ad4f'), 16);
  root.add(relayArm);
  for (const y of [0.36, 0.49]) box(root, [0.1, 0.025, 0.08], [0.13, y, 0.12], silver);
  box(root, [0.23, 0.2, 0.65], [0.43, 0.205, 0], blue);
  for (const z of [-0.22, 0, 0.22]) {
    cylinder(root, 0.053, 0.014, [0.43, 0.314, z], silver, 16);
    box(root, [0.074, 0.004, 0.012], [0.43, 0.324, z], dark);
    box(root, [0.014, 0.004, 0.074], [0.43, 0.324, z], dark);
    box(root, [0.012, 0.065, 0.08], [0.552, 0.19, z], dark);
  }
  topLabel(root, 'NC  COM  NO', 0.58, 0.105, [0, 0.103, -0.31], '#17685f');
  const statusLedMat = new THREE.MeshStandardMaterial({ color: '#214938', emissive: '#44df96', emissiveIntensity: 0 });
  cylinder(root, 0.035, 0.025, [-0.48, 0.12, 0.26], statusLedMat, 16);
  return { relayArm, statusLedMat, badgeY: 0.95, accentHex: '#0ea5e9' };
}

function buildUltrasonic(root: THREE.Group): ModelBuild {
  const blue = plastic('#2675ab');
  const silver = metal();
  const dark = plastic('#182332');
  box(root, [1.32, 0.075, 0.62], [0, 0.06, 0], blue);
  header(root, 4, 0.28, 0.1, 0.62 / 3);
  for (const x of [-0.34, 0.34]) {
    cylinder(root, 0.222, 0.27, [x, 0.24, -0.03], silver);
    cylinder(root, 0.185, 0.014, [x, 0.383, -0.03], dark);
    const rim = ring(root, 0.205, 0.014, 0.39, silver);
    rim.position.x = x;
    rim.position.z = -0.03;
    const grilleGeo = new THREE.BoxGeometry(0.009, 0.005, 0.34);
    const grille = new THREE.InstancedMesh(grilleGeo, metal('#7d8998'), 14);
    const matrix = new THREE.Matrix4();
    let index = 0;
    for (let i = -3; i <= 3; i++) {
      const chord = 2 * Math.sqrt(0.17 ** 2 - (i * 0.044) ** 2);
      matrix.makeScale(1, 1, chord / 0.34);
      matrix.setPosition(x + i * 0.044, 0.394, -0.03);
      grille.setMatrixAt(index++, matrix);
      matrix.makeRotationY(Math.PI / 2);
      matrix.scale(new THREE.Vector3(1, 1, chord / 0.34));
      matrix.setPosition(x, 0.396, -0.03 + i * 0.044);
      grille.setMatrixAt(index++, matrix);
    }
    root.add(grille);
  }
  box(root, [0.18, 0.05, 0.08], [0, 0.14, -0.16], silver);
  topLabel(root, 'HC-SR04', 0.27, 0.09, [0, 0.105, 0.09], '#2675ab');
  const sensorWaves: NonNullable<InteractiveModelTargets['sensorWaves']> = [];
  for (let i = 0; i < 3; i++) {
    const material = new THREE.MeshBasicMaterial({ color: '#42d7ec', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.215, 48), material);
    wave.name = `ultrasonic-wave-${i}`;
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(0, 0.12, -0.04);
    wave.visible = false;
    root.add(wave);
    sensorWaves.push(wave);
  }
  return { sensorWaves, badgeY: 0.9, accentHex: '#06b6d4' };
}

function buildBreadboard(root: THREE.Group): ModelBuild {
  const bodyMat = plastic('#ebe7db', 0.68);
  box(root, [1.56, 0.14, 0.94], [0, 0.09, 0], bodyMat);
  box(root, [1.52, 0.022, 0.9], [0, 0.171, 0], plastic('#f8f5ea', 0.72));
  box(root, [1.45, 0.008, 0.053], [0, 0.185, 0], plastic('#a6a398', 0.8));
  box(root, [1.4, 0.006, 0.027], [0, 0.191, 0], plastic('#6c706c', 0.8));
  const locations: [number, number][] = [];
  for (let c = 0; c < 17; c++) {
    const x = -0.648 + c * 0.081;
    for (const sign of [-1, 1]) {
      for (let row = 0; row < 5; row++) locations.push([x, sign * (0.068 + row * 0.047)]);
      for (let row = 0; row < 2; row++) locations.push([x, sign * (0.35 + row * 0.05)]);
    }
  }
  // Hundreds of sockets share two GPU draw calls and retain depth at close zoom.
  const sockets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.031, 0.006, 0.031), plastic('#67675f', 0.9), locations.length);
  const contacts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.011, 0.007, 0.02), metal('#9da69e'), locations.length);
  sockets.name = 'breadboard-sockets';
  contacts.name = 'breadboard-contact-springs';
  const matrix = new THREE.Matrix4();
  locations.forEach(([x, z], i) => {
    matrix.makeTranslation(x, 0.186, z);
    sockets.setMatrixAt(i, matrix);
    matrix.makeTranslation(x, 0.19, z);
    contacts.setMatrixAt(i, matrix);
  });
  root.add(sockets, contacts);
  for (const sign of [-1, 1]) {
    box(root, [1.4, 0.003, 0.007], [0, 0.188, sign * 0.32], plastic('#d75346'));
    box(root, [1.4, 0.003, 0.007], [0, 0.188, sign * 0.43], plastic('#3b70bc'));
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#667166';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let c = 0; c < 17; c++) {
      const x = (0.5 + (-0.648 + c * 0.081) / 1.52) * 1024;
      for (const sign of [-1, 1]) ctx.fillText(String(c + 1), x, (0.5 + sign * 0.295 / 0.9) * 640);
    }
    for (const sign of [-1, 1]) {
      ctx.fillStyle = '#bd4c41';
      ctx.fillText('+', 27, (0.5 + sign * 0.35 / 0.9) * 640);
      ctx.fillStyle = '#3b70bc';
      ctx.fillText('−', 27, (0.5 + sign * 0.4 / 0.9) * 640);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const labels = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.9), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  labels.rotation.x = -Math.PI / 2;
  labels.position.y = 0.195;
  root.add(labels);
  return { badgeY: 0.66, accentHex: '#64748b' };
}

/** Models are rebuilt only when a component is inserted or its type changes. */
export function buildInteractiveWorkbenchModel(spec: MokxiPartSpec, root: THREE.Group): ModelBuild | undefined {
  if (spec.visualKind === 'pot') return buildPot(root);
  if (spec.visualKind === 'switch' && /button|push/.test(`${spec.id} ${spec.nameEn}`.toLowerCase())) return buildButton(root, spec);
  if (spec.visualKind === 'motor') {
    if (/driver|esc|charge pump/i.test(spec.nameEn)) return buildMotorDriver(root, spec);
    if (spec.id === 'encmotor' || spec.id === 'clawcabinetdc') return buildGearMotor(root);
    if (/stepper|nema17/.test(spec.id)) return buildStepper(root, spec);
    if (/waterpump|vibmotor/.test(spec.id)) return buildPumpOrVibrator(root, spec);
    return buildFan(root);
  }
  if (spec.visualKind === 'relay') return buildRelay(root);
  if (spec.visualKind === 'sensor_ultrasonic') return buildUltrasonic(root);
  if (spec.visualKind === 'breadboard') return buildBreadboard(root);
  return undefined;
}
