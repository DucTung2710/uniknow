import * as THREE from 'three';
import type { MokxiPartSpec } from './mokxiPartsCatalog';

export type BoardArchetype =
  | 'uno'
  | 'mega'
  | 'nano'
  | 'esp_devkit'
  | 'esp_cam'
  | 'esp_mini'
  | 'xiao'
  | 'rpi_sbc'
  | 'rpi_zero'
  | 'pico'
  | 'stm_pill'
  | 'nucleo'
  | 'microbit'
  | 'cpx'
  | 'bare_dip'
  | 'smart_display'
  | 'lora_feather';

export type ScreenTheme = 'oled' | 'lcd' | 'seg' | 'matrix' | 'scope' | 'tft' | 'epaper';

export interface BoardRigTargets {
  statusLedMat?: THREE.MeshStandardMaterial;
  domeMat?: THREE.MeshPhysicalMaterial;
  pointLight?: THREE.PointLight;
  screenMat?: THREE.MeshStandardMaterial;
  screenTheme?: ScreenTheme;
  lastScreenKey?: string;
  stripMats?: THREE.MeshStandardMaterial[];
  badgeY: number;
  accentHex: string;
}

export interface BoardBuildHelpers {
  goldMat: THREE.MeshStandardMaterial;
  silverMat: THREE.MeshStandardMaterial;
  aluminumMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
  darkEpoxyMat: THREE.MeshStandardMaterial;
  headerBlackMat: THREE.MeshStandardMaterial;
  whitePlasticMat: THREE.MeshStandardMaterial;
  addMountingHoles: (group: THREE.Group, w: number, d: number, y: number) => void;
  addShroudedPinHeader: (
    group: THREE.Group,
    x: number,
    z: number,
    count: number,
    axis: 'x' | 'z',
    pitch: number,
    y: number
  ) => void;
  addFemaleHeaderStrip: (
    group: THREE.Group,
    x: number,
    z: number,
    length: number,
    axis: 'x' | 'z',
    y: number
  ) => void;
  addSmdPassives: (group: THREE.Group, positions: Array<[number, number]>, y: number) => void;
  addTactileButton: (
    group: THREE.Group,
    x: number,
    z: number,
    y: number,
    capColor?: string
  ) => void;
  addUsbPort: (
    group: THREE.Group,
    x: number,
    z: number,
    y: number,
    kind: 'usbb' | 'usbc' | 'microusb'
  ) => void;
  createSilkscreenTexture: (
    title: string,
    subtitle: string,
    bgHex: string,
    fgHex?: string
  ) => THREE.CanvasTexture;
  createLiveScreenTexture: (
    title: string,
    readout: string,
    active: boolean,
    theme: ScreenTheme
  ) => THREE.CanvasTexture;
}

const ARCHETYPE_MAP: Record<string, BoardArchetype> = {
  uno: 'uno',
  unor4: 'uno',
  unor4wifi: 'uno',
  unoq: 'uno',
  leonardo: 'uno',
  leonardoeth: 'uno',
  metrom4: 'uno',
  d1r2: 'uno',
  d1r32: 'uno',
  mega2560: 'mega',
  due: 'mega',
  nano: 'nano',
  nano33iot: 'nano',
  nano33blesense: 'nano',
  nanoesp32: 'nano',
  nanorp2040: 'nano',
  nanoevery: 'nano',
  nanor4: 'nano',
  promini: 'nano',
  promini3v3: 'nano',
  micro: 'nano',
  promicro: 'nano',
  mkrwifi1010: 'nano',
  esp32c3: 'esp_devkit',
  esp32: 'esp_devkit',
  esp32s3: 'esp_devkit',
  esp32c6: 'esp_devkit',
  esp32h2: 'esp_devkit',
  esp8266: 'esp_devkit',
  esp32devkitc: 'esp_devkit',
  lolin32lite: 'esp_devkit',
  freenovewrover: 'esp_devkit',
  esp32cam: 'esp_cam',
  esp32s3cam: 'esp_cam',
  esp01: 'esp_mini',
  d1mini: 'esp_mini',
  s2mini: 'esp_mini',
  supermini: 'esp_mini',
  c6supermini: 'esp_mini',
  s3zero: 'esp_mini',
  rp2040zero: 'esp_mini',
  xiao: 'xiao',
  xiaonrf52840: 'xiao',
  xiaoc3: 'xiao',
  xiaoc6: 'xiao',
  xiaos3: 'xiao',
  xiaos3sense: 'xiao',
  xiaorp2040: 'xiao',
  qtpys3: 'xiao',
  rpi4: 'rpi_sbc',
  rpi5: 'rpi_sbc',
  rpi3bplus: 'rpi_sbc',
  rpizerow: 'rpi_zero',
  rpizero2w: 'rpi_zero',
  pico: 'pico',
  picow: 'pico',
  pico2: 'pico',
  pico2w: 'pico',
  bluepill: 'stm_pill',
  stm32f411: 'stm_pill',
  blackpillf401: 'stm_pill',
  ch32v203: 'stm_pill',
  teensy40: 'stm_pill',
  teensy41: 'stm_pill',
  nucleof411re: 'nucleo',
  nucleol476rg: 'nucleo',
  microbit: 'microbit',
  cpx: 'cpx',
  attiny85: 'bare_dip',
  atmega328p: 'bare_dip',
  atmega328p8m: 'bare_dip',
  ch32v003: 'bare_dip',
  cyd: 'smart_display',
  tdisplay: 'smart_display',
  tdisplays3: 'smart_display',
  heltecv3: 'smart_display',
  atoms3: 'smart_display',
  m5stickcplus2: 'smart_display',
  esp32s3box3: 'smart_display',
  twatchs3: 'smart_display',
  tdeck: 'smart_display',
  wioterminal: 'smart_display',
  inkplate6: 'smart_display',
  t5epaper: 'smart_display',
  tbeam: 'lora_feather',
  feathers3: 'lora_feather',
};

export function classifyBoardArchetype(boardId: string): BoardArchetype {
  if (ARCHETYPE_MAP[boardId]) return ARCHETYPE_MAP[boardId];
  const low = boardId.toLowerCase();
  if (low.includes('cam')) return 'esp_cam';
  if (low.includes('xiao') || low.includes('qtpy')) return 'xiao';
  if (low.includes('pico')) return 'pico';
  if (low.includes('rpi')) return 'rpi_sbc';
  if (low.includes('nucleo')) return 'nucleo';
  if (low.includes('nano') || low.includes('mini')) return 'nano';
  if (low.includes('mega') || low.includes('due')) return 'mega';
  if (low.includes('uno') || low.includes('leonardo')) return 'uno';
  return 'esp_devkit';
}

function addPcbBase(
  root: THREE.Group,
  w: number,
  d: number,
  colorHex: string,
  h = 0.085,
  y = 0.06
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.36,
    metalness: 0.14,
  });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  pcb.position.y = y;
  pcb.castShadow = true;
  pcb.receiveShadow = true;
  root.add(pcb);
  return pcb;
}

function addBarrelJack(root: THREE.Group, x: number, z: number, y: number, h: BoardBuildHelpers) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.22), h.headerBlackMat);
  body.position.set(x, y + 0.11, z);
  body.castShadow = true;
  root.add(body);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14), h.silverMat);
  sleeve.rotation.z = Math.PI / 2;
  sleeve.position.set(x - 0.14, y + 0.11, z);
  root.add(sleeve);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8), h.goldMat);
  pin.rotation.z = Math.PI / 2;
  pin.position.set(x - 0.14, y + 0.11, z);
  root.add(pin);
}

function addCrystal(root: THREE.Group, x: number, z: number, y: number, h: BoardBuildHelpers) {
  const can = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.08), h.aluminumMat);
  can.position.set(x, y + 0.03, z);
  root.add(can);
}

function addStatusLed(
  root: THREE.Group,
  x: number,
  z: number,
  y: number,
  colorHex = '#10b981'
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: colorHex,
    emissiveIntensity: 0.2,
    roughness: 0.25,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), mat);
  mesh.position.set(x, y + 0.02, z);
  root.add(mesh);
  return mat;
}

function addRfShield(
  root: THREE.Group,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  title: string,
  sub: string,
  h: BoardBuildHelpers
) {
  const shield = new THREE.Mesh(new THREE.BoxGeometry(w, 0.11, d), h.aluminumMat);
  shield.position.set(x, y + 0.055, z);
  shield.castShadow = true;
  root.add(shield);

  const topMat = new THREE.MeshStandardMaterial({
    map: h.createSilkscreenTexture(title, sub, '#cbd5e1', '#0f172a'),
    roughness: 0.35,
    metalness: 0.4,
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, d * 0.85), topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, y + 0.112, z);
  root.add(top);
}

function addWifiMeanderAntenna(root: THREE.Group, x: number, z: number, y: number, h: BoardBuildHelpers) {
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.48), h.darkEpoxyMat);
  base.position.set(x, y - 0.015, z);
  root.add(base);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.03), h.goldMat);
    bar.position.set(x, y + 0.014, z - 0.15 + i * 0.1);
    root.add(bar);
  }
}

function addDipIc(
  root: THREE.Group,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  legsPerSide: number,
  title: string,
  sub: string,
  h: BoardBuildHelpers
) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), h.darkEpoxyMat);
  body.position.set(x, y + 0.06, z);
  body.castShadow = true;
  root.add(body);

  const topMat = new THREE.MeshStandardMaterial({
    map: h.createSilkscreenTexture(title, sub, '#111827', '#e2e8f0'),
    roughness: 0.45,
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, d * 0.82), topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, y + 0.112, z);
  root.add(top);

  const legGeo = new THREE.BoxGeometry(0.035, 0.07, 0.05);
  for (let i = 0; i < legsPerSide; i++) {
    const lx = x - w * 0.42 + (i / Math.max(1, legsPerSide - 1)) * (w * 0.84);
    const l1 = new THREE.Mesh(legGeo, h.silverMat);
    l1.position.set(lx, y + 0.035, z - d / 2 - 0.025);
    root.add(l1);
    const l2 = new THREE.Mesh(legGeo, h.silverMat);
    l2.position.set(lx, y + 0.035, z + d / 2 + 0.025);
    root.add(l2);
  }
}

function addSmaAntenna(root: THREE.Group, x: number, z: number, y: number, h: BoardBuildHelpers) {
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 6), h.goldMat);
  nut.position.set(x, y + 0.04, z);
  root.add(nut);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.65, 12), h.headerBlackMat);
  mast.position.set(x, y + 0.38, z);
  mast.castShadow = true;
  root.add(mast);
}

function addCameraModule(root: THREE.Group, x: number, z: number, y: number, h: BoardBuildHelpers, scale = 1) {
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.32 * scale, 0.14 * scale, 0.32 * scale),
    h.headerBlackMat
  );
  housing.position.set(x, y + 0.07 * scale, z);
  housing.castShadow = true;
  root.add(housing);
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.12 * scale, 0.08 * scale, 18),
    h.darkEpoxyMat
  );
  barrel.position.set(x, y + 0.16 * scale, z);
  root.add(barrel);
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * scale, 0.06 * scale, 0.02 * scale, 16),
    new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', roughness: 0.08, clearcoat: 1 })
  );
  lens.position.set(x, y + 0.2 * scale, z);
  root.add(lens);
}

export function buildDetailedBoardMesh(
  spec: MokxiPartSpec,
  root: THREE.Group,
  rig: BoardRigTargets,
  h: BoardBuildHelpers
): void {
  const archetype = classifyBoardArchetype(spec.id);
  const topY = 0.102;
  rig.accentHex = '#0284c7';
  rig.badgeY = 0.85;

  switch (archetype) {
    case 'uno': {
      const isBlack = spec.id === 'metrom4';
      const isBlue = spec.id === 'd1r2' || spec.id === 'd1r32';
      const isR4 = spec.id.startsWith('unor4') || spec.id === 'unoq';
      addPcbBase(root, 1.56, 1.06, isBlack ? '#18181b' : isBlue ? '#1d4ed8' : '#007c91');
      h.addMountingHoles(root, 1.56, 1.06, topY);
      h.addUsbPort(root, -0.68, -0.22, topY, isR4 ? 'usbc' : 'usbb');
      addBarrelJack(root, -0.64, 0.28, topY, h);

      if (isBlue) {
        addRfShield(root, 0.18, 0, topY, 0.46, 0.42, 'ESP-12', 'WiFi', h);
      } else if (spec.id === 'unor4wifi') {
        addRfShield(root, -0.22, -0.15, topY, 0.32, 0.28, 'ESP32', 'S3', h);
        const dots: THREE.MeshStandardMaterial[] = [];
        const dotGeo = new THREE.BoxGeometry(0.035, 0.025, 0.035);
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 6; c++) {
            const m = new THREE.MeshStandardMaterial({
              color: '#7f1d1d',
              emissive: '#ef4444',
              emissiveIntensity: 0.2,
            });
            dots.push(m);
            const dot = new THREE.Mesh(dotGeo, m);
            dot.position.set(0.14 + c * 0.065, topY + 0.015, -0.12 + r * 0.08);
            root.add(dot);
          }
        }
        rig.stripMats = dots;
      } else {
        addDipIc(root, 0.16, 0.06, topY, 0.66, 0.2, 8, spec.id.toUpperCase(), 'MCU', h);
      }

      if (spec.id === 'leonardoeth') {
        const eth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.3), h.aluminumMat);
        eth.position.set(-0.62, topY + 0.12, -0.22);
        root.add(eth);
      }
      addCrystal(root, -0.22, 0.05, topY, h);
      h.addTactileButton(root, -0.56, -0.42, topY, '#ef4444');
      h.addSmdPassives(root, [[-0.25, -0.25], [0.55, -0.22], [0.55, 0.22]], topY);
      rig.statusLedMat = addStatusLed(root, 0.52, -0.05, topY, '#10b981');
      rig.badgeY = 0.88;
      break;
    }

    case 'mega': {
      addPcbBase(root, 1.88, 1.06, '#007c91');
      h.addMountingHoles(root, 1.88, 1.06, topY);
      h.addUsbPort(root, -0.82, -0.22, topY, spec.id === 'due' ? 'microusb' : 'usbb');
      addBarrelJack(root, -0.78, 0.28, topY, h);

      const qfp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.34), h.darkEpoxyMat);
      qfp.position.set(0.08, topY + 0.035, 0);
      root.add(qfp);
      addCrystal(root, -0.28, 0.05, topY, h);
      h.addTactileButton(root, -0.7, -0.42, topY, '#ef4444');
      rig.statusLedMat = addStatusLed(root, -0.22, -0.26, topY, '#10b981');
      rig.badgeY = 0.88;
      break;
    }

    case 'nano': {
      const isRed = spec.id === 'promicro';
      const isRf = /iot|ble|esp|rp2040|mkr/.test(spec.id);
      addPcbBase(root, 1.4, 0.58, isRed ? '#b91c1c' : '#007c91');
      if (!spec.id.startsWith('promini')) {
        h.addUsbPort(root, -0.62, 0, topY, /esp|r4|ble|rp/.test(spec.id) ? 'usbc' : 'microusb');
      }
      if (isRf) {
        addRfShield(root, 0.18, 0, topY, 0.36, 0.3, spec.id.slice(0, 8).toUpperCase(), 'BLE/WiFi', h);
      } else {
        const mcu = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), h.darkEpoxyMat);
        mcu.position.set(0.08, topY + 0.025, 0);
        mcu.rotation.y = Math.PI / 4;
        root.add(mcu);
      }
      h.addTactileButton(root, -0.22, 0, topY, '#f8fafc');
      rig.statusLedMat = addStatusLed(root, 0.45, 0, topY, '#10b981');
      rig.badgeY = 0.78;
      break;
    }

    case 'esp_devkit': {
      addPcbBase(root, 1.56, 0.86, '#1e293b');
      h.addMountingHoles(root, 1.56, 0.86, topY);
      h.addUsbPort(root, -0.7, 0, topY, spec.id === 'esp8266' ? 'microusb' : 'usbc');
      if (spec.id === 'esp32s3') {
        h.addUsbPort(root, -0.7, 0.18, topY, 'usbc');
      }
      addRfShield(
        root,
        0.34,
        0,
        topY,
        0.46,
        0.44,
        spec.id.toUpperCase().slice(0, 9),
        'WiFi+BLE',
        h
      );
      addWifiMeanderAntenna(root, 0.72, 0, topY, h);
      h.addTactileButton(root, -0.52, -0.2, topY, '#cbd5e1'); // EN
      h.addTactileButton(root, -0.52, 0.2, topY, '#cbd5e1'); // BOOT
      const cp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.14), h.darkEpoxyMat);
      cp.position.set(-0.34, topY + 0.022, 0);
      root.add(cp);
      rig.statusLedMat = addStatusLed(root, -0.18, 0.2, topY, '#06b6d4');
      rig.badgeY = 0.82;
      break;
    }

    case 'esp_cam': {
      addPcbBase(root, 1.38, 0.92, '#18181b');
      addRfShield(root, -0.26, 0, topY, 0.44, 0.48, 'ESP32', 'CAM', h);
      addCameraModule(root, 0.38, 0, topY, h, 1.05);
      const sdCage = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.34), h.silverMat);
      sdCage.position.set(-0.46, topY + 0.03, 0);
      root.add(sdCage);
      const flashMat = new THREE.MeshPhysicalMaterial({
        color: '#fef9c3',
        emissive: '#fef08a',
        emissiveIntensity: 0.1,
        roughness: 0.15,
      });
      const flash = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.11), flashMat);
      flash.position.set(0.14, topY + 0.025, 0.22);
      root.add(flash);
      rig.domeMat = flashMat;
      rig.badgeY = 0.9;
      break;
    }

    case 'esp_mini': {
      const isEsp01 = spec.id === 'esp01';
      addPcbBase(root, isEsp01 ? 0.96 : 1.08, 0.78, isEsp01 ? '#18181b' : '#1d4ed8');
      if (isEsp01) {
        const flashIc = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), h.darkEpoxyMat);
        flashIc.position.set(0.05, topY + 0.025, 0);
        root.add(flashIc);
        addWifiMeanderAntenna(root, 0.42, 0, topY, h);
      } else {
        h.addUsbPort(root, -0.46, 0, topY, 'usbc');
        addRfShield(root, 0.12, 0, topY, 0.34, 0.34, spec.id.slice(0, 7).toUpperCase(), 'MINI', h);
        const cerAnt = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.05, 0.2),
          new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })
        );
        cerAnt.position.set(0.45, topY + 0.025, 0);
        root.add(cerAnt);
      }
      rig.statusLedMat = addStatusLed(root, -0.15, -0.18, topY, '#38bdf8');
      rig.badgeY = 0.76;
      break;
    }

    case 'xiao': {
      addPcbBase(root, 0.88, 0.72, '#18181b');
      h.addUsbPort(root, -0.36, 0, topY, 'usbc');
      addRfShield(root, 0.06, 0, topY, 0.34, 0.34, 'XIAO', spec.id.slice(4, 9).toUpperCase() || 'MCU', h);
      if (spec.id === 'xiaos3sense') {
        addCameraModule(root, 0.12, 0, topY + 0.11, h, 0.85);
      }
      h.addTactileButton(root, -0.18, -0.22, topY, '#f8fafc');
      rig.statusLedMat = addStatusLed(root, 0.3, 0.18, topY, '#10b981');
      rig.badgeY = 0.78;
      break;
    }

    case 'rpi_sbc': {
      addPcbBase(root, 1.78, 1.18, '#047857');
      h.addMountingHoles(root, 1.78, 1.18, topY);
      // Ethernet + dual USB stacks on right edge
      const eth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.28), h.aluminumMat);
      eth.position.set(0.74, topY + 0.13, -0.34);
      eth.castShadow = true;
      root.add(eth);
      const usb1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.26), h.aluminumMat);
      usb1.position.set(0.76, topY + 0.14, 0.02);
      root.add(usb1);
      const usb2 = usb1.clone();
      usb2.position.z = 0.36;
      root.add(usb2);
      // Broadcom SoC + RAM + WiFi Shield
      addRfShield(root, -0.14, 0.04, topY, 0.38, 0.38, 'BCM271x', 'ARM64', h);
      const ram = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.28), h.darkEpoxyMat);
      ram.position.set(0.24, topY + 0.025, 0.04);
      root.add(ram);
      addRfShield(root, -0.58, -0.18, topY, 0.26, 0.22, 'WiFi', '5GHz', h);
      h.addUsbPort(root, -0.74, 0.49, topY, 'usbc');
      rig.statusLedMat = addStatusLed(root, -0.76, -0.3, topY, '#10b981');
      rig.badgeY = 0.94;
      break;
    }

    case 'rpi_zero': {
      addPcbBase(root, 1.58, 0.74, '#059669');
      h.addMountingHoles(root, 1.58, 0.74, topY);
      const soc = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), h.darkEpoxyMat);
      soc.position.set(-0.05, topY + 0.03, 0.08);
      root.add(soc);
      h.addUsbPort(root, 0.28, 0.29, topY, 'microusb');
      h.addUsbPort(root, 0.52, 0.29, topY, 'microusb');
      const hdmi = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.14), h.silverMat);
      hdmi.position.set(-0.42, topY + 0.045, 0.29);
      root.add(hdmi);
      rig.statusLedMat = addStatusLed(root, -0.64, 0.18, topY, '#10b981');
      rig.badgeY = 0.78;
      break;
    }

    case 'pico': {
      addPcbBase(root, 1.52, 0.64, '#059669');
      h.addUsbPort(root, -0.68, 0, topY, 'microusb');
      const rp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), h.darkEpoxyMat);
      rp.position.set(-0.04, topY + 0.025, 0);
      root.add(rp);
      h.addTactileButton(root, -0.34, -0.14, topY, '#ffffff'); // BOOTSEL
      if (spec.id.endsWith('w')) {
        addRfShield(root, 0.34, 0, topY, 0.26, 0.26, 'CYW43', 'WiFi', h);
        addWifiMeanderAntenna(root, 0.68, 0, topY, h);
      }
      rig.statusLedMat = addStatusLed(root, -0.44, 0.18, topY, '#10b981');
      rig.badgeY = 0.76;
      break;
    }

    case 'stm_pill': {
      const isBlue = spec.id === 'bluepill';
      const isTeensy = spec.id.startsWith('teensy');
      addPcbBase(root, isTeensy ? 1.64 : 1.48, 0.64, isBlue ? '#1d4ed8' : isTeensy ? '#065f46' : '#18181b');
      h.addUsbPort(root, -0.66, 0, topY, isBlue || isTeensy ? 'microusb' : 'usbc');
      const mcu = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.26), h.darkEpoxyMat);
      mcu.position.set(0.02, topY + 0.03, 0);
      if (!isTeensy) mcu.rotation.y = Math.PI / 4;
      root.add(mcu);
      if (isBlue) {
        const bootJumper = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.08, 0.14),
          new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.4 })
        );
        bootJumper.position.set(0.36, topY + 0.04, 0);
        root.add(bootJumper);
      } else if (spec.id === 'teensy41') {
        const sd = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.3), h.silverMat);
        sd.position.set(0.62, topY + 0.03, 0);
        root.add(sd);
      }
      addCrystal(root, -0.28, 0.06, topY, h);
      h.addTactileButton(root, 0.44, 0, topY, '#f8fafc');
      rig.statusLedMat = addStatusLed(root, -0.44, -0.14, topY, '#ef4444');
      rig.badgeY = 0.78;
      break;
    }

    case 'nucleo': {
      addPcbBase(root, 1.72, 1.18, '#f8fafc');
      // Breakaway ST-LINK divider line
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.01, 1.1),
        new THREE.MeshStandardMaterial({ color: '#94a3b8' })
      );
      line.position.set(-0.34, topY + 0.005, 0);
      root.add(line);
      h.addUsbPort(root, -0.78, 0, topY, 'microusb');
      addDipIc(root, -0.54, 0, topY, 0.24, 0.24, 6, 'ST-LINK', 'V2-1', h);
      // Main STM32 LQFP-64
      addDipIc(root, 0.26, 0, topY, 0.34, 0.34, 8, 'STM32', 'LQFP64', h);
      // Morpho male headers + Arduino female headers
      h.addTactileButton(root, -0.16, -0.25, topY, '#2563eb'); // Blue USER
      h.addTactileButton(root, -0.16, 0.25, topY, '#1e293b'); // Black RESET
      rig.statusLedMat = addStatusLed(root, 0.62, 0.16, topY, '#10b981');
      rig.badgeY = 0.88;
      break;
    }

    case 'microbit': {
      addPcbBase(root, 1.38, 1.14, '#18181b');
      // 5x5 Red LED Matrix
      const matrixMats: THREE.MeshStandardMaterial[] = [];
      const ledGeo = new THREE.BoxGeometry(0.045, 0.03, 0.045);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const m = new THREE.MeshStandardMaterial({
            color: '#7f1d1d',
            emissive: '#ef4444',
            emissiveIntensity: 0.2,
          });
          matrixMats.push(m);
          const dot = new THREE.Mesh(ledGeo, m);
          dot.position.set(-0.2 + c * 0.1, topY + 0.015, -0.12 + r * 0.1);
          root.add(dot);
        }
      }
      rig.stripMats = matrixMats;
      h.addTactileButton(root, -0.48, 0.06, topY, '#1e293b'); // A
      h.addTactileButton(root, 0.48, 0.06, topY, '#1e293b'); // B
      const touchLogo = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.1), h.goldMat);
      touchLogo.position.set(0, topY + 0.01, -0.34);
      root.add(touchLogo);
      h.addUsbPort(root, 0, -0.5, topY, 'microusb');
      rig.badgeY = 0.88;
      break;
    }

    case 'cpx': {
      const roundPcb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.72, 0.085, 32),
        new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.36, metalness: 0.14 })
      );
      roundPcb.position.y = 0.06;
      roundPcb.castShadow = true;
      root.add(roundPcb);
      // 10 RGB NeoPixels in inner ring
      const ringMats: THREE.MeshStandardMaterial[] = [];
      const colors = ['#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6'];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const col = colors[i % colors.length];
        const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25 });
        ringMats.push(m);
        const px = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.08), m);
        px.position.set(Math.cos(a) * 0.42, topY + 0.018, Math.sin(a) * 0.42);
        px.rotation.y = -a;
        root.add(px);
      }
      rig.stripMats = ringMats;
      h.addUsbPort(root, 0, -0.64, topY, 'microusb');
      h.addTactileButton(root, -0.18, 0, topY, '#f8fafc');
      h.addTactileButton(root, 0.18, 0, topY, '#f8fafc');
      rig.badgeY = 0.86;
      break;
    }

    case 'bare_dip': {
      const w = spec.id === 'attiny85' ? 0.66 : 1.38;
      const d = spec.id === 'attiny85' ? 0.52 : 0.48;
      addDipIc(root, 0, 0, 0.06, w, d, 0, spec.id.toUpperCase(), 'SILICON', h);
      if (spec.id === 'atmega328p') {
        addCrystal(root, 0, 0.42, 0.06, h);
      }
      rig.statusLedMat = addStatusLed(root, w / 2 - 0.1, -d / 2 + 0.1, 0.17, '#10b981');
      rig.badgeY = 0.72;
      break;
    }

    case 'smart_display': {
      const isOrange = spec.id === 'atoms3' || spec.id === 'm5stickcplus2';
      const isYellow = spec.id === 'cyd';
      const isEpaper = spec.id === 'inkplate6' || spec.id === 't5epaper';
      const isWhite = spec.id === 'esp32s3box3' || spec.id === 'wioterminal';
      const bodyColor = isOrange
        ? '#ea580c'
        : isYellow
        ? '#eab308'
        : isWhite
        ? '#e2e8f0'
        : '#18181b';
      const w = spec.id === 'inkplate6' ? 1.82 : spec.id === 'atoms3' ? 0.92 : 1.56;
      const d = spec.id === 'inkplate6' ? 1.24 : spec.id === 'atoms3' ? 0.92 : 1.02;
      const bodyH = isOrange || isWhite || spec.id === 'twatchs3' ? 0.22 : 0.1;

      addPcbBase(root, w, d, bodyColor, bodyH, bodyH / 2 + 0.02);
      const screenTop = bodyH + 0.025;
      const theme: ScreenTheme = isEpaper
        ? 'epaper'
        : spec.id === 'heltecv3'
        ? 'oled'
        : 'tft';
      rig.screenTheme = theme;

      const sw = spec.id === 'tdeck' ? w * 0.74 : w * 0.78;
      const sd = spec.id === 'tdeck' ? d * 0.46 : d * 0.7;
      const sz = spec.id === 'tdeck' ? -d * 0.2 : 0;

      const screenMat = new THREE.MeshStandardMaterial({
        map: h.createLiveScreenTexture(spec.id.toUpperCase(), 'READY', false, theme),
        roughness: isEpaper ? 0.7 : 0.2,
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), screenMat);
      screen.rotation.x = -Math.PI / 2;
      screen.position.set(0, screenTop, sz);
      root.add(screen);
      rig.screenMat = screenMat;
      rig.lastScreenKey = '';

      if (spec.id === 'heltecv3') {
        addSmaAntenna(root, w / 2 - 0.12, -d / 2 + 0.14, screenTop, h);
      } else if (spec.id === 'tdeck') {
        // QWERTY key grid + center trackball
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), h.whitePlasticMat);
        ball.position.set(0, screenTop + 0.03, 0.09);
        root.add(ball);
        const keyGeo = new THREE.BoxGeometry(0.09, 0.03, 0.07);
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 8; c++) {
            const k = new THREE.Mesh(keyGeo, h.darkEpoxyMat);
            k.position.set(-0.46 + c * 0.13, screenTop + 0.015, 0.2 + r * 0.1);
            root.add(k);
          }
        }
      } else if (spec.id === 'wioterminal') {
        const joy = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 12), h.silverMat);
        joy.position.set(w * 0.34, screenTop + 0.04, d * 0.28);
        root.add(joy);
      }
      rig.statusLedMat = addStatusLed(root, -w / 2 + 0.12, -d / 2 + 0.12, screenTop, '#38bdf8');
      rig.badgeY = bodyH + 0.72;
      break;
    }

    case 'lora_feather': {
      const isTbeam = spec.id === 'tbeam';
      addPcbBase(root, isTbeam ? 1.66 : 1.44, isTbeam ? 0.88 : 0.72, '#18181b');
      h.addMountingHoles(root, isTbeam ? 1.66 : 1.44, isTbeam ? 0.88 : 0.72, topY);
      h.addUsbPort(root, isTbeam ? -0.74 : -0.64, 0, topY, isTbeam ? 'microusb' : 'usbc');

      if (isTbeam) {
        // 18650 Battery cradle + cell + GPS patch + LoRa SMA
        const cell = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.92, 16),
          new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.35 })
        );
        cell.rotation.z = Math.PI / 2;
        cell.position.set(0.05, topY + 0.14, 0.12);
        cell.castShadow = true;
        root.add(cell);
        const gpsPatch = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.08, 0.28),
          new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.4 })
        );
        gpsPatch.position.set(-0.32, topY + 0.04, -0.18);
        root.add(gpsPatch);
        addSmaAntenna(root, 0.68, -0.22, topY, h);
      } else {
        addRfShield(root, 0.18, 0, topY, 0.42, 0.38, 'ESP32-S3', 'Feather', h);
        addWifiMeanderAntenna(root, 0.62, 0, topY, h);
        const jst = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.18), h.headerBlackMat);
        jst.position.set(-0.46, topY + 0.055, 0.16);
        root.add(jst);
      }
      rig.statusLedMat = addStatusLed(root, -0.44, -0.16, topY, '#f59e0b');
      rig.badgeY = isTbeam ? 0.96 : 0.8;
      break;
    }
  }
}
