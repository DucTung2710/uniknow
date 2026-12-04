import * as THREE from 'three';
import { MOKXI_PARTS, type MokxiPartSpec } from './mokxiPartsCatalog';
import type { PartRuntimeState, PlacedWorkbenchPart } from './workbench3dEngine';
import {
  buildDetailedBoardMesh,
  type BoardBuildHelpers,
  type BoardRigTargets,
  type ScreenTheme,
} from './workbench3dBoards';
import { getBoardVisualScale, getPartPinAnchors } from './workbench3dWiring';

export interface WorkbenchPartRig {
  root: THREE.Group;
  selectFrameMat: THREE.LineBasicMaterial;
  wireRingMat: THREE.MeshBasicMaterial;
  pinRings: Array<{ pinName: string; ringMat: THREE.MeshBasicMaterial }>;
  statusLedMat?: THREE.MeshStandardMaterial;
  domeMat?: THREE.MeshPhysicalMaterial;
  pointLight?: THREE.PointLight;
  rotor?: THREE.Object3D;
  servoArm?: THREE.Object3D;
  knob?: THREE.Object3D;
  lever?: THREE.Object3D;
  screenMat?: THREE.MeshStandardMaterial;
  screenTheme?: ScreenTheme;
  lastScreenKey?: string;
  stripMats?: THREE.MeshStandardMaterial[];
  pulseRingMat?: THREE.MeshStandardMaterial;
}

function makeShared(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.userData = { ...(mat.userData || {}), shared: true };
  return mat;
}

const GOLD_MAT = makeShared(
  new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.24, metalness: 0.92 })
);
const SILVER_MAT = makeShared(
  new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.88 })
);
const ALUMINUM_MAT = makeShared(
  new THREE.MeshStandardMaterial({ color: '#d8dee9', roughness: 0.34, metalness: 0.82 })
);
const COPPER_MAT = makeShared(
  new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.28, metalness: 0.86 })
);
const DARK_EPOXY_MAT = makeShared(
  new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5, metalness: 0.18 })
);
const HEADER_BLACK_MAT = makeShared(
  new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.48, metalness: 0.2 })
);
const WHITE_PLASTIC_MAT = makeShared(
  new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.38, metalness: 0.05 })
);

function truncateLabel(text: string, max = 18): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function createPartBadgeSprite(text: string, accentHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 304, 48, 14);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateLabel(text, 20), 160, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.27, 1);
  return sprite;
}

function createSilkscreenTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex = '#f8fafc'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.fillStyle = fgHex;
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(truncateLabel(title, 12), 128, 56);

    ctx.globalAlpha = 0.78;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(truncateLabel(subtitle, 16), 128, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLiveScreenTexture(
  title: string,
  readout: string,
  active: boolean,
  theme: ScreenTheme
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (theme === 'epaper') {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, 256, 144);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 136);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(truncateLabel(title, 16), 128, 38);
      ctx.font = 'bold 36px monospace';
      ctx.fillText(truncateLabel(readout, 10), 128, 96);
    } else if (theme === 'lcd') {
      ctx.fillStyle = active ? '#14532d' : '#052e16';
      ctx.fillRect(0, 0, 256, 144);
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.25)';
      for (let gx = 16; gx < 256; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, 144);
        ctx.stroke();
      }
      ctx.fillStyle = active ? '#bbf7d0' : '#4ade80';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(truncateLabel(title, 16), 128, 40);
      ctx.font = 'bold 38px monospace';
      ctx.fillText(truncateLabel(readout, 10), 128, 98);
    } else if (theme === 'scope') {
      ctx.fillStyle = '#07131e';
      ctx.fillRect(0, 0, 256, 144);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      for (let x = 32; x < 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 144);
        ctx.stroke();
      }
      ctx.strokeStyle = active ? '#34d399' : '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 8; x < 248; x += 4) {
        const y = 78 + Math.sin(x * 0.08) * (active ? 30 : 4);
        if (x === 8) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`${truncateLabel(title, 8)}: ${readout}`, 14, 26);
    } else {
      // oled / tft / seg / matrix
      const fg = theme === 'seg' ? '#f87171' : theme === 'matrix' ? '#fb923c' : '#38bdf8';
      ctx.fillStyle = active ? '#07111e' : '#0f172a';
      ctx.fillRect(0, 0, 256, 144);
      ctx.strokeStyle = active ? fg : '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 136);
      ctx.fillStyle = active ? '#94a3b8' : '#64748b';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(truncateLabel(title, 18), 128, 38);
      ctx.fillStyle = active ? fg : '#475569';
      ctx.font = 'bold 38px monospace';
      ctx.fillText(truncateLabel(readout, 11), 128, 96);
      // Signal bar at bottom
      ctx.fillStyle = 'rgba(148,163,184,0.22)';
      ctx.fillRect(24, 116, 208, 10);
      if (active) {
        ctx.fillStyle = fg;
        ctx.fillRect(24, 116, 168, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBreadboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(16, 16, 480, 6);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(16, 234, 480, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(16, 120, 480, 16);
    ctx.fillStyle = '#1e293b';
    for (let x = 24; x < 490; x += 16) {
      for (const y of [34, 48, 68, 82, 96, 110, 146, 160, 174, 188, 208, 222]) {
        ctx.fillRect(x, y, 5, 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSolarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 64, 0);
      ctx.lineTo(i * 64, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * 64);
      ctx.lineTo(256, i * 64);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 1.5;
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWorkbenchPcbTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d9460';
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle copper trace lines
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.lineWidth = 3;
    for (let y = 40; y < 480; y += 64) {
      ctx.beginPath();
      ctx.moveTo(32, y);
      ctx.lineTo(992, y);
      ctx.stroke();
    }

    // Outer white silkscreen border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 988, 476);

    // 5x3 slot bay silkscreen frames
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    const cols = 5;
    const rows = 3;
    const cellW = 182;
    const cellH = 140;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = 57 + c * cellW;
        const by = 46 + r * cellH;
        ctx.strokeRect(bx, by, 154, 118);
      }
    }
    ctx.setLineDash([]);

    // Gold fiducials at corners
    for (const [fx, fy] of [
      [34, 34],
      [990, 34],
      [34, 478],
      [990, 478],
    ]) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(fx, fy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#065f46';
      ctx.beginPath();
      ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Silkscreen branding
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`UNIKNOW 3D LAB · ${MOKXI_PARTS.length} LINH KIỆN · REV 2.1`, 56, 36);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Reusable micro-detail helpers
function addMountingHoles(group: THREE.Group, w: number, d: number, y: number) {
  const ringGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12);
  const holeGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.02, 10);
  const dx = w / 2 - 0.08;
  const dz = d / 2 - 0.08;
  for (const [hx, hz] of [
    [-dx, -dz],
    [dx, -dz],
    [-dx, dz],
    [dx, dz],
  ]) {
    const ring = new THREE.Mesh(ringGeo, GOLD_MAT);
    ring.position.set(hx, y, hz);
    group.add(ring);
    const hole = new THREE.Mesh(holeGeo, DARK_EPOXY_MAT);
    hole.position.set(hx, y + 0.002, hz);
    group.add(hole);
  }
}

function addShroudedPinHeader(
  group: THREE.Group,
  x: number,
  z: number,
  count: number,
  axis: 'x' | 'z',
  pitch: number,
  y: number
) {
  const len = Math.max(0.1, count * pitch);
  const base = new THREE.Mesh(
    axis === 'x' ? new THREE.BoxGeometry(len, 0.045, 0.07) : new THREE.BoxGeometry(0.07, 0.045, len),
    HEADER_BLACK_MAT
  );
  base.position.set(x, y + 0.022, z);
  group.add(base);

  const pinGeo = new THREE.BoxGeometry(0.024, 0.11, 0.024);
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * pitch;
    const pin = new THREE.Mesh(pinGeo, GOLD_MAT);
    pin.position.set(axis === 'x' ? x + off : x, y + 0.055, axis === 'z' ? z + off : z);
    group.add(pin);
  }
}

function addFemaleHeaderStrip(
  group: THREE.Group,
  x: number,
  z: number,
  length: number,
  axis: 'x' | 'z',
  y: number
) {
  const strip = new THREE.Mesh(
    axis === 'x'
      ? new THREE.BoxGeometry(length, 0.13, 0.085)
      : new THREE.BoxGeometry(0.085, 0.13, length),
    HEADER_BLACK_MAT
  );
  strip.position.set(x, y + 0.065, z);
  strip.castShadow = true;
  group.add(strip);
}

function addSmdPassives(group: THREE.Group, positions: Array<[number, number]>, y: number) {
  const bodyGeo = new THREE.BoxGeometry(0.06, 0.03, 0.035);
  for (const [px, pz] of positions) {
    const smd = new THREE.Mesh(bodyGeo, COPPER_MAT);
    smd.position.set(px, y + 0.015, pz);
    group.add(smd);
  }
}

function addTactileButton(
  group: THREE.Group,
  x: number,
  z: number,
  y: number,
  capColor = '#cbd5e1'
) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.11), SILVER_MAT);
  frame.position.set(x, y + 0.02, z);
  group.add(frame);
  const plunger = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.4 })
  );
  plunger.position.set(x, y + 0.05, z);
  group.add(plunger);
}

function addUsbPort(
  group: THREE.Group,
  x: number,
  z: number,
  y: number,
  kind: 'usbb' | 'usbc' | 'microusb'
) {
  const dims =
    kind === 'usbb'
      ? [0.28, 0.24, 0.26]
      : kind === 'usbc'
      ? [0.2, 0.08, 0.19]
      : [0.16, 0.065, 0.17];
  const shell = new THREE.Mesh(new THREE.BoxGeometry(dims[0], dims[1], dims[2]), SILVER_MAT);
  shell.position.set(x, y + dims[1] / 2, z);
  shell.castShadow = true;
  group.add(shell);
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, dims[1] * 0.55, dims[2] * 0.68),
    DARK_EPOXY_MAT
  );
  slot.position.set(x - dims[0] / 2 + 0.015, y + dims[1] / 2, z);
  group.add(slot);
}

const BOARD_HELPERS: BoardBuildHelpers = {
  goldMat: GOLD_MAT,
  silverMat: SILVER_MAT,
  aluminumMat: ALUMINUM_MAT,
  copperMat: COPPER_MAT,
  darkEpoxyMat: DARK_EPOXY_MAT,
  headerBlackMat: HEADER_BLACK_MAT,
  whitePlasticMat: WHITE_PLASTIC_MAT,
  addMountingHoles,
  addShroudedPinHeader,
  addFemaleHeaderStrip,
  addSmdPassives,
  addTactileButton,
  addUsbPort,
  createSilkscreenTexture,
  createLiveScreenTexture,
};

export function addWorkbenchPinTerminals(
  root: THREE.Group,
  spec: MokxiPartSpec,
  uid: string
): WorkbenchPartRig['pinRings'] {
  const pinRings: WorkbenchPartRig['pinRings'] = [];
  // Interactive 3D Pin Terminals & Pickers
  const pinPadGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.03, 10);
  const pinRingGeo = new THREE.RingGeometry(0.036, 0.062, 16);
  const pinHitGeo = new THREE.SphereGeometry(0.088, 8, 8);
  const pinHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  pinHitMat.userData = { shared: true };

  for (const anchor of getPartPinAnchors(spec)) {
    const [px, py, pz] = anchor.localPos;
    // Board sockets use the actual named pin anchors, not decorative rows with
    // a fixed count/pitch. Keep their contact surface exactly at the wire end.
    if (spec.visualKind === 'board') {
      const boardTop = 0.102 * getBoardVisualScale(spec)[0];
      const height = Math.max(0.05, py - 0.015 - boardTop);
      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.15, height, 0.15), HEADER_BLACK_MAT);
      socket.position.set(px, py - 0.015 - height / 2, pz);
      socket.castShadow = true;
      root.add(socket);
    }
    const pad = new THREE.Mesh(pinPadGeo, GOLD_MAT);
    pad.position.set(px, py - 0.015, pz);
    pad.userData = { kind: 'wb_terminal', uid, pinName: anchor.name };
    root.add(pad);

    const ringMat = new THREE.MeshBasicMaterial({
      color: '#06b6d4',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(pinRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(px, py + 0.002, pz);
    root.add(ring);

    const hit = new THREE.Mesh(pinHitGeo, pinHitMat);
    hit.position.set(px, py + 0.02, pz);
    hit.userData = { kind: 'wb_pin', uid, pinName: anchor.name };
    root.add(hit);

    pinRings.push({ pinName: anchor.name, ringMat });
  }

  return pinRings;
}

export function buildWorkbenchPartMesh(spec: MokxiPartSpec, uid: string): WorkbenchPartRig {
  const root = new THREE.Group();
  root.userData = { kind: 'wb_part', uid };

  const rig: WorkbenchPartRig = {
    root,
    selectFrameMat: new THREE.LineBasicMaterial({
      color: '#06b6d4',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    wireRingMat: new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0,
    }),
    pinRings: [],
  };

  let badgeY = 0.85;
  let accentHex = '#10b981';

  if (spec.visualKind === 'board') {
    const boardTargets: BoardRigTargets = { badgeY: 0.86, accentHex: '#0284c7' };
    const boardBody = new THREE.Group();
    boardBody.name = 'board-body';
    const [sx, sz] = getBoardVisualScale(spec);
    boardBody.scale.set(sx, sx, sz);
    root.add(boardBody);
    buildDetailedBoardMesh(spec, boardBody, boardTargets, BOARD_HELPERS);
    rig.statusLedMat = boardTargets.statusLedMat;
    rig.domeMat = boardTargets.domeMat;
    rig.pointLight = boardTargets.pointLight;
    rig.screenMat = boardTargets.screenMat;
    rig.screenTheme = boardTargets.screenTheme;
    rig.lastScreenKey = boardTargets.lastScreenKey;
    rig.stripMats = boardTargets.stripMats;
    badgeY = boardTargets.badgeY * sx;
    accentHex = boardTargets.accentHex;
  } else {
    switch (spec.visualKind) {
      case 'led': {
        accentHex = '#ef4444';
        const padL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), GOLD_MAT);
        padL.position.set(-0.08, 0.06, 0);
        root.add(padL);
        const padR = padL.clone();
        padR.position.x = 0.08;
        root.add(padR);

        const legGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8);
        const legL = new THREE.Mesh(legGeo, SILVER_MAT);
        legL.position.set(-0.08, 0.13, 0);
        root.add(legL);
        const legR = legL.clone();
        legR.position.x = 0.08;
        root.add(legR);

        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.06, 20), DARK_EPOXY_MAT);
        collar.position.y = 0.19;
        root.add(collar);

        const ledColor = new THREE.Color('#ef4444');
        const domeMat = new THREE.MeshPhysicalMaterial({
          color: ledColor,
          emissive: ledColor,
          emissiveIntensity: 0.1,
          roughness: 0.12,
          clearcoat: 1,
          transmission: 0.55,
          transparent: true,
          opacity: 0.92,
        });
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 20), domeMat);
        cyl.position.y = 0.31;
        root.add(cyl);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), domeMat);
        cap.position.y = 0.4;
        root.add(cap);

        const pLight = new THREE.PointLight('#ef4444', 0, 3.2);
        pLight.position.y = 0.65;
        root.add(pLight);

        rig.domeMat = domeMat;
        rig.pointLight = pLight;
        badgeY = 0.9;
        break;
      }

      case 'lamp': {
        accentHex = '#f59e0b';
        for (let i = 0; i < 3; i++) {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.045, 16), GOLD_MAT);
          ring.position.y = 0.08 + i * 0.055;
          root.add(ring);
        }
        const domeMat = new THREE.MeshPhysicalMaterial({
          color: '#fef3c7',
          emissive: '#f59e0b',
          emissiveIntensity: 0.08,
          roughness: 0.08,
          clearcoat: 1,
          transmission: 0.68,
          transparent: true,
          opacity: 0.88,
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 18), domeMat);
        bulb.position.y = 0.44;
        root.add(bulb);
        const pLight = new THREE.PointLight('#fbbf24', 0, 3.6);
        pLight.position.y = 0.7;
        root.add(pLight);
        rig.domeMat = domeMat;
        rig.pointLight = pLight;
        badgeY = 0.98;
        break;
      }

      case 'resistor': {
        accentHex = '#d97706';
        const leadGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8);
        const leadL = new THREE.Mesh(leadGeo, SILVER_MAT);
        leadL.rotation.z = Math.PI / 2;
        leadL.position.set(-0.4, 0.15, 0);
        root.add(leadL);
        const leadR = leadL.clone();
        leadR.position.x = 0.4;
        root.add(leadR);
        const vLeadL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), SILVER_MAT);
        vLeadL.position.set(-0.56, 0.1, 0);
        root.add(vLeadL);
        const vLeadR = vLeadL.clone();
        vLeadR.position.x = 0.56;
        root.add(vLeadR);

        const ceramicMat = new THREE.MeshStandardMaterial({ color: '#e7cba9', roughness: 0.45 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.54, 16), ceramicMat);
        body.rotation.z = Math.PI / 2;
        body.position.y = 0.15;
        body.castShadow = true;
        root.add(body);
        for (const bx of [-0.24, 0.24]) {
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.08, 16), ceramicMat);
          cap.rotation.z = Math.PI / 2;
          cap.position.set(bx, 0.15, 0);
          root.add(cap);
        }
        ['#b91c1c', '#7c2d12', '#d97706', '#fbbf24'].forEach((col, idx) => {
          const band = new THREE.Mesh(
            new THREE.CylinderGeometry(0.116, 0.116, 0.045, 16),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
          );
          band.rotation.z = Math.PI / 2;
          band.position.set(-0.14 + idx * 0.1, 0.15, 0);
          root.add(band);
        });
        badgeY = 0.65;
        break;
      }

      case 'capacitor': {
        accentHex = '#0284c7';
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.46, 20),
          new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.32, metalness: 0.2 })
        );
        cyl.position.y = 0.27;
        cyl.castShadow = true;
        root.add(cyl);
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.44, 0.04),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 })
        );
        stripe.position.set(0, 0.27, 0.19);
        root.add(stripe);
        const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 20), ALUMINUM_MAT);
        capTop.position.y = 0.505;
        root.add(capTop);
        badgeY = 0.85;
        break;
      }

      case 'clock': {
        accentHex = '#0ea5e9';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.085, 0.68),
          new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.38 })
        );
        pcb.position.y = 0.06;
        root.add(pcb);
        addMountingHoles(root, 0.96, 0.68, 0.102);
        addShroudedPinHeader(root, 0, 0.26, 3, 'x', 0.12, 0.102);
        const crystal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 12), ALUMINUM_MAT);
        crystal.rotation.z = Math.PI / 2;
        crystal.position.set(-0.14, 0.18, -0.05);
        root.add(crystal);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#0c4a6e', emissive: '#38bdf8', emissiveIntensity: 0.15 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), ledMat);
        led.position.set(0.28, 0.14, -0.1);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.72;
        break;
      }

      case 'switch': {
        accentHex = '#f59e0b';
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.54), DARK_EPOXY_MAT);
        base.position.y = 0.1;
        base.castShadow = true;
        root.add(base);
        const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 6), SILVER_MAT);
        nut.position.y = 0.21;
        root.add(nut);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#10b981', emissiveIntensity: 0 });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.23, 20), ledMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.185;
        root.add(ring);
        const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.42, 12), SILVER_MAT);
        lever.position.y = 0.36;
        root.add(lever);
        rig.statusLedMat = ledMat;
        rig.lever = lever;
        badgeY = 0.86;
        break;
      }

      case 'pot': {
        accentHex = '#f59e0b';
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.14, 20), ALUMINUM_MAT);
        base.position.y = 0.09;
        root.add(base);
        addShroudedPinHeader(root, 0, 0.34, 3, 'x', 0.12, 0.06);
        const knobGroup = new THREE.Group();
        knobGroup.position.y = 0.26;
        const knob = new THREE.Mesh(
          new THREE.CylinderGeometry(0.21, 0.23, 0.22, 18),
          new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35 })
        );
        knobGroup.add(knob);
        const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.2), WHITE_PLASTIC_MAT);
        pointer.position.set(0, 0.12, -0.07);
        knobGroup.add(pointer);
        root.add(knobGroup);
        rig.knob = knobGroup;
        badgeY = 0.82;
        break;
      }

      case 'keypad': {
        accentHex = '#f59e0b';
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), HEADER_BLACK_MAT);
        pad.position.y = 0.07;
        root.add(pad);
        const keyGeo = new THREE.BoxGeometry(0.16, 0.06, 0.16);
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const k = new THREE.Mesh(
              keyGeo,
              new THREE.MeshStandardMaterial({
                color: c === 3 ? '#dc2626' : '#2563eb',
                roughness: 0.4,
              })
            );
            k.position.set(-0.3 + c * 0.2, 0.14, -0.3 + r * 0.2);
            root.add(k);
          }
        }
        badgeY = 0.68;
        break;
      }

      case 'joystick': {
        accentHex = '#f59e0b';
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.085, 0.96), DARK_EPOXY_MAT);
        pcb.position.y = 0.06;
        root.add(pcb);
        addMountingHoles(root, 0.96, 0.96, 0.102);
        addShroudedPinHeader(root, 0, 0.4, 5, 'x', 0.1, 0.102);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.46), ALUMINUM_MAT);
        box.position.y = 0.18;
        root.add(box);
        const gimbal = new THREE.Group();
        gimbal.position.y = 0.3;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.2, 12), SILVER_MAT);
        gimbal.add(stalk);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.09, 20), DARK_EPOXY_MAT);
        cap.position.y = 0.12;
        gimbal.add(cap);
        root.add(gimbal);
        rig.knob = gimbal;
        badgeY = 0.84;
        break;
      }

      case 'sensor_ultrasonic': {
        accentHex = '#06b6d4';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(1.32, 0.085, 0.6),
          new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.36 })
        );
        pcb.position.y = 0.06;
        pcb.castShadow = true;
        root.add(pcb);
        addMountingHoles(root, 1.32, 0.6, 0.102);
        addShroudedPinHeader(root, 0, 0.24, 4, 'x', 0.11, 0.102);
        for (const ex of [-0.34, 0.34]) {
          const can = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.28, 22), ALUMINUM_MAT);
          can.position.set(ex, 0.24, -0.02);
          can.castShadow = true;
          root.add(can);
          const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20), DARK_EPOXY_MAT);
          grille.position.set(ex, 0.38, -0.02);
          root.add(grille);
        }
        const xtal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.08), SILVER_MAT);
        xtal.position.set(0, 0.13, -0.14);
        root.add(xtal);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#06b6d4', emissiveIntensity: 0.15 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ledMat);
        led.position.set(0, 0.13, 0.08);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.84;
        break;
      }

      case 'sensor_probe': {
        accentHex = '#06b6d4';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.085, 0.72),
          new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.38 })
        );
        pcb.position.y = 0.06;
        pcb.castShadow = true;
        root.add(pcb);
        addMountingHoles(root, 0.96, 0.72, 0.102);
        addShroudedPinHeader(root, 0, 0.28, 3, 'x', 0.22, 0.102);
        if (/mq|gas/.test(spec.id)) {
          const meshCan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 20), ALUMINUM_MAT);
          meshCan.position.set(0, 0.24, -0.06);
          root.add(meshCan);
        } else {
          const cage = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.38), WHITE_PLASTIC_MAT);
          cage.position.set(0, 0.25, -0.06);
          cage.castShadow = true;
          root.add(cage);
          for (let i = 0; i < 3; i++) {
            const slot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.4), HEADER_BLACK_MAT);
            slot.position.set(0, 0.18 + i * 0.075, -0.06);
            root.add(slot);
          }
        }
        const ledMat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#06b6d4', emissiveIntensity: 0.15 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ledMat);
        led.position.set(0.32, 0.13, 0.16);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.82;
        break;
      }

      case 'sensor_module': {
        accentHex = '#06b6d4';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(0.94, 0.085, 0.7),
          new THREE.MeshStandardMaterial({ color: '#4338ca', roughness: 0.38 })
        );
        pcb.position.y = 0.06;
        pcb.castShadow = true;
        root.add(pcb);
        addMountingHoles(root, 0.94, 0.7, 0.102);
        addShroudedPinHeader(root, 0, 0.26, 4, 'x', 0.11, 0.102);
        addSmdPassives(root, [[-0.24, -0.14], [0.24, -0.14], [-0.24, 0.08]], 0.102);
        const ic = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.28), DARK_EPOXY_MAT);
        ic.position.set(0, 0.14, -0.04);
        root.add(ic);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#06b6d4', emissiveIntensity: 0.15 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ledMat);
        led.position.set(0.32, 0.13, 0.12);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.78;
        break;
      }

      case 'motor': {
        accentHex = '#ef4444';
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.46, 20), ALUMINUM_MAT);
        body.position.y = 0.25;
        body.castShadow = true;
        root.add(body);
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 20), DARK_EPOXY_MAT);
        bell.position.y = 0.06;
        root.add(bell);
        const rotorGroup = new THREE.Group();
        rotorGroup.position.y = 0.54;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.11, 14), SILVER_MAT);
        rotorGroup.add(hub);
        const bladeMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.3 });
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.03, 0.14), bladeMat);
        b1.position.y = 0.03;
        rotorGroup.add(b1);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.92), bladeMat);
        b2.position.y = 0.03;
        rotorGroup.add(b2);
        root.add(rotorGroup);
        rig.rotor = rotorGroup;
        badgeY = 0.96;
        break;
      }

      case 'servo': {
        accentHex = '#0284c7';
        const bodyMat = new THREE.MeshPhysicalMaterial({
          color: '#0284c7',
          roughness: 0.28,
          transmission: 0.25,
          transparent: true,
          opacity: 0.94,
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.38, 0.48), bodyMat);
        body.position.y = 0.21;
        body.castShadow = true;
        root.add(body);
        const flange = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.48), bodyMat);
        flange.position.y = 0.3;
        root.add(flange);
        const armGroup = new THREE.Group();
        armGroup.position.set(0.2, 0.44, 0);
        const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 16), GOLD_MAT);
        armGroup.add(gear);
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.13), WHITE_PLASTIC_MAT);
        horn.position.set(0.18, 0.05, 0);
        armGroup.add(horn);
        root.add(armGroup);
        rig.servoArm = armGroup;
        badgeY = 0.88;
        break;
      }

      case 'buzzer': {
        accentHex = '#ef4444';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.08, 0.72),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
        );
        pcb.position.y = 0.05;
        root.add(pcb);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 22), DARK_EPOXY_MAT);
        cyl.position.y = 0.21;
        cyl.castShadow = true;
        root.add(cyl);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16), GOLD_MAT);
        disc.position.y = 0.335;
        root.add(disc);
        const pulseMat = new THREE.MeshStandardMaterial({
          color: '#475569',
          emissive: '#f59e0b',
          emissiveIntensity: 0,
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 10, 24), pulseMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.34;
        root.add(ring);
        rig.pulseRingMat = pulseMat;
        badgeY = 0.8;
        break;
      }

      case 'relay': {
        accentHex = '#0ea5e9';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(1.12, 0.085, 0.8),
          new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.4 })
        );
        pcb.position.y = 0.06;
        root.add(pcb);
        const cube = new THREE.Mesh(
          new THREE.BoxGeometry(0.64, 0.4, 0.54),
          new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35 })
        );
        cube.position.set(-0.1, 0.3, 0);
        cube.castShadow = true;
        root.add(cube);
        const term = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.22, 0.62),
          new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.4 })
        );
        term.position.set(0.38, 0.21, 0);
        root.add(term);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#10b981', emissiveIntensity: 0 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ledMat);
        led.position.set(-0.46, 0.13, 0.26);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.9;
        break;
      }

      case 'led_strip': {
        accentHex = '#8b5cf6';
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.075, 0.36), DARK_EPOXY_MAT);
        bar.position.y = 0.055;
        root.add(bar);
        const mats: THREE.MeshStandardMaterial[] = [];
        const colors = spec.id === 'ledstrip12v'
          ? Array<string>(6).fill('#f8fafc')
          : ['#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ec4899'];
        for (let i = 0; i < 6; i++) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), WHITE_PLASTIC_MAT);
          frame.position.set(-0.55 + i * 0.22, 0.1, 0);
          root.add(frame);
          const m = new THREE.MeshStandardMaterial({
            color: colors[i],
            emissive: colors[i],
            emissiveIntensity: 0.15,
          });
          mats.push(m);
          const die = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), m);
          die.position.set(-0.55 + i * 0.22, 0.125, 0);
          root.add(die);
        }
        rig.stripMats = mats;
        badgeY = 0.7;
        break;
      }

      case 'display_oled':
      case 'display_lcd':
      case 'display_seg':
      case 'display_matrix':
      case 'instrument': {
        accentHex = '#8b5cf6';
        const theme: ScreenTheme =
          spec.visualKind === 'display_lcd'
            ? 'lcd'
            : spec.visualKind === 'display_seg'
            ? 'seg'
            : spec.visualKind === 'display_matrix'
            ? 'matrix'
            : spec.visualKind === 'instrument'
            ? 'scope'
            : 'oled';
        rig.screenTheme = theme;
        const w = theme === 'lcd' ? 1.56 : 1.24;
        const d = theme === 'lcd' ? 0.88 : 0.88;
        const h = theme === 'scope' ? 0.46 : 0.16;
        const frameColor = theme === 'lcd' ? '#15803d' : theme === 'scope' ? '#eab308' : '#0f172a';
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.38 })
        );
        body.position.y = h / 2 + 0.02;
        body.castShadow = true;
        root.add(body);
        if (theme === 'oled') {
          addShroudedPinHeader(root, 0, -d / 2 + 0.08, 4, 'x', 0.26, h + 0.02);
        }
        const screenMat = new THREE.MeshStandardMaterial({
          map: createLiveScreenTexture(spec.id.toUpperCase(), 'READY', false, theme),
          roughness: 0.22,
        });
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, d * 0.7), screenMat);
        screen.rotation.x = -Math.PI / 2;
        screen.position.y = h + 0.025;
        root.add(screen);
        rig.screenMat = screenMat;
        rig.lastScreenKey = '';
        badgeY = h + 0.6;
        break;
      }

      case 'ic_dip': {
        accentHex = '#059669';
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.2, 0.72), DARK_EPOXY_MAT);
        body.position.y = 0.14;
        body.castShadow = true;
        root.add(body);
        const topMat = new THREE.MeshStandardMaterial({
          map: createSilkscreenTexture(spec.id.toUpperCase(), spec.category.toUpperCase(), '#111827', '#e2e8f0'),
          roughness: 0.45,
        });
        const top = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.64), topMat);
        top.rotation.x = -Math.PI / 2;
        top.position.y = 0.245;
        root.add(top);

        const legGeo = new THREE.BoxGeometry(0.065, 0.16, 0.1);
        for (let i = 0; i < 6; i++) {
          const lx = -0.45 + i * 0.18;
          const l1 = new THREE.Mesh(legGeo, SILVER_MAT);
          l1.position.set(lx, 0.09, -0.4);
          root.add(l1);
          const l2 = new THREE.Mesh(legGeo, SILVER_MAT);
          l2.position.set(lx, 0.09, 0.4);
          root.add(l2);
        }
        const ledMat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#10b981', emissiveIntensity: 0 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), ledMat);
        led.position.set(0.46, 0.25, -0.22);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.8;
        break;
      }

      case 'transistor': {
        accentHex = '#d97706';
        const tab = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.07), ALUMINUM_MAT);
        tab.position.set(0, 0.36, -0.06);
        root.add(tab);
        const pkg = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.16), DARK_EPOXY_MAT);
        pkg.position.set(0, 0.24, 0.04);
        root.add(pkg);
        for (const lx of [-0.12, 0, 0.12]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.03), SILVER_MAT);
          leg.position.set(lx, 0.08, 0.04);
          root.add(leg);
        }
        badgeY = 0.88;
        break;
      }

      case 'rf_module': {
        accentHex = '#2563eb';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(1.06, 0.085, 0.72),
          new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.38 })
        );
        pcb.position.y = 0.06;
        root.add(pcb);
        addMountingHoles(root, 1.06, 0.72, 0.102);
        addShroudedPinHeader(root, 0, 0.28, 4, 'x', 0.12, 0.102);
        const shield = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.4), ALUMINUM_MAT);
        shield.position.set(-0.12, 0.16, -0.04);
        root.add(shield);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.15 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ledMat);
        led.position.set(0.36, 0.13, -0.1);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.76;
        break;
      }

      case 'battery': {
        accentHex = '#dc2626';
        const tray = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.68), DARK_EPOXY_MAT);
        tray.position.y = 0.09;
        root.add(tray);
        for (const cz of [-0.16, 0.16]) {
          const cell = new THREE.Mesh(
            new THREE.CylinderGeometry(0.13, 0.13, 0.94, 18),
            new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.35 })
          );
          cell.rotation.z = Math.PI / 2;
          cell.position.set(0, 0.21, cz);
          cell.castShadow = true;
          root.add(cell);
        }
        badgeY = 0.8;
        break;
      }

      case 'solar': {
        accentHex = '#0284c7';
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.09, 0.96), ALUMINUM_MAT);
        frame.position.y = 0.16;
        frame.rotation.x = 0.22;
        frame.castShadow = true;
        root.add(frame);
        const cellMat = new THREE.MeshPhysicalMaterial({
          map: createSolarTexture(),
          roughness: 0.15,
          clearcoat: 1,
        });
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.86), cellMat);
        glass.rotation.x = -Math.PI / 2 + 0.22;
        glass.position.set(0, 0.21, -0.01);
        root.add(glass);
        badgeY = 0.8;
        break;
      }

      case 'breadboard': {
        accentHex = '#64748b';
        const bb = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.15, 0.94), WHITE_PLASTIC_MAT);
        bb.position.y = 0.095;
        bb.castShadow = true;
        root.add(bb);
        const topMat = new THREE.MeshStandardMaterial({ map: createBreadboardTexture(), roughness: 0.5 });
        const top = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.9), topMat);
        top.rotation.x = -Math.PI / 2;
        top.position.y = 0.172;
        root.add(top);
        badgeY = 0.76;
        break;
      }

      case 'power_rail': {
        accentHex = '#dc2626';
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.56), DARK_EPOXY_MAT);
        base.position.y = 0.08;
        root.add(base);
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.24, 18),
          new THREE.MeshStandardMaterial({
            color: spec.simRole === 'ground' ? '#334155' : '#ef4444',
            roughness: 0.3,
          })
        );
        post.position.y = 0.24;
        root.add(post);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 14), GOLD_MAT);
        cap.position.y = 0.37;
        root.add(cap);
        badgeY = 0.8;
        break;
      }

      default: {
        accentHex = '#2563eb';
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(0.98, 0.085, 0.72),
          new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.38 })
        );
        pcb.position.y = 0.06;
        root.add(pcb);
        addMountingHoles(root, 0.98, 0.72, 0.102);
        addShroudedPinHeader(root, 0, 0.28, 4, 'x', 0.12, 0.102);
        const ic = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), DARK_EPOXY_MAT);
        ic.position.set(0, 0.15, -0.04);
        root.add(ic);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#10b981', emissiveIntensity: 0.15 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ledMat);
        led.position.set(0.32, 0.13, -0.14);
        root.add(led);
        rig.statusLedMat = ledMat;
        badgeY = 0.76;
        break;
      }
    }
  }

  rig.pinRings = addWorkbenchPinTerminals(root, spec, uid);

  // Outline only the actual model bounds. A wireframe BoxGeometry draws face
  // diagonals across the PCB and hides the hardware under a misleading cage.
  root.updateMatrixWorld(true);
  const modelBounds = new THREE.Box3().setFromObject(root);
  const frameSize = modelBounds.getSize(new THREE.Vector3()).addScalar(0.12);
  const frameCenter = modelBounds.getCenter(new THREE.Vector3());
  const frameBox = new THREE.BoxGeometry(frameSize.x, frameSize.y, frameSize.z);
  const selectFrame = new THREE.LineSegments(new THREE.EdgesGeometry(frameBox), rig.selectFrameMat);
  frameBox.dispose();
  selectFrame.name = 'selection-outline';
  selectFrame.position.copy(frameCenter);
  const [boardScaleX, boardScaleZ] = getBoardVisualScale(spec);
  root.add(selectFrame);

  // Wire-source ring
  const wireRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.88, 28), rig.wireRingMat);
  wireRing.scale.set(boardScaleX, boardScaleZ, 1);
  wireRing.rotation.x = -Math.PI / 2;
  wireRing.position.y = 0.04;
  root.add(wireRing);

  // Overhead readable Vietnamese badge
  const badge = createPartBadgeSprite(spec.nameVi, accentHex);
  badge.name = 'part-label';
  badge.position.set(0, badgeY, 0);
  if (spec.visualKind === 'board') {
    // Keep the name outside the PCB silhouette instead of covering the MCU.
    badge.position.set(frameCenter.x, modelBounds.max.y + 0.3, modelBounds.min.z - 0.32);
  }
  root.add(badge);

  return rig;
}

export function updatePinHighlights(
  rig: WorkbenchPartRig,
  wireMode: boolean,
  activeSourcePin: string | null,
  hoveredPin: string | null
): void {
  for (const item of rig.pinRings) {
    if (activeSourcePin === item.pinName) {
      item.ringMat.color.set('#f59e0b');
      item.ringMat.opacity = 0.98;
    } else if (hoveredPin === item.pinName) {
      item.ringMat.color.set('#06b6d4');
      item.ringMat.opacity = 0.98;
    } else if (wireMode) {
      item.ringMat.color.set('#10b981');
      item.ringMat.opacity = 0.72;
    } else {
      item.ringMat.color.set('#06b6d4');
      item.ringMat.opacity = 0.25;
    }
  }
}

export function updateWorkbenchPartRig(
  rig: WorkbenchPartRig,
  placed: PlacedWorkbenchPart,
  state: PartRuntimeState,
  spec: MokxiPartSpec,
  isSelected: boolean,
  isWireSource: boolean,
  dt: number,
  timeSec: number
): void {
  rig.selectFrameMat.opacity = isSelected ? 0.7 : 0;
  rig.wireRingMat.opacity = isWireSource ? 0.95 : 0;

  if (rig.statusLedMat) {
    rig.statusLedMat.emissiveIntensity = state.active ? 2.2 : 0.08;
  }

  if (rig.domeMat) {
    rig.domeMat.emissiveIntensity = state.active ? 2.4 * Math.max(0.4, state.level) : 0.08;
  }
  if (rig.pointLight) {
    rig.pointLight.intensity = state.active ? 2.6 * Math.max(0.4, state.level) : 0;
  }

  if (rig.lever) {
    const targetZ = state.active ? -0.42 : 0.42;
    rig.lever.rotation.z += (targetZ - rig.lever.rotation.z) * Math.min(1, dt * 14);
  }

  if (rig.knob) {
    const norm = placed.analogValue / 100;
    rig.knob.rotation.y = (norm - 0.5) * -Math.PI * 1.5;
  }

  if (rig.rotor && state.active) {
    rig.rotor.rotation.y += dt * (4 + state.level * 14);
  }

  if (rig.servoArm) {
    const targetY = state.active ? (state.level - 0.5) * Math.PI * 0.95 : -0.7;
    rig.servoArm.rotation.y += (targetY - rig.servoArm.rotation.y) * Math.min(1, dt * 10);
  }

  if (rig.pulseRingMat) {
    rig.pulseRingMat.emissiveIntensity = state.active ? 1.2 + Math.sin(timeSec * 16) * 0.9 : 0;
  }

  if (rig.stripMats) {
    rig.stripMats.forEach((m, idx) => {
      const wave = 0.5 + 0.5 * Math.sin(timeSec * 5 + idx * 0.8);
      m.emissiveIntensity = state.active ? 1.1 + wave * 1.4 : 0.08;
    });
  }

  if (rig.screenMat) {
    const theme = rig.screenTheme || 'oled';
    const key = `${theme}|${state.active ? '1' : '0'}|${state.readout}`;
    if (rig.lastScreenKey !== key) {
      rig.lastScreenKey = key;
      const oldMap = rig.screenMat.map;
      rig.screenMat.map = createLiveScreenTexture(
        spec.id.toUpperCase(),
        state.readout,
        state.active,
        theme
      );
      rig.screenMat.needsUpdate = true;
      oldMap?.dispose();
    }
  }
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Sprite || child instanceof THREE.LineSegments) {
      child.geometry?.dispose?.();
      const disposeMat = (m: THREE.Material) => {
        if (m.userData?.shared) return;
        const withMap = m as THREE.Material & { map?: THREE.Texture | null };
        if (withMap.map) withMap.map.dispose();
        m.dispose();
      };
      if (Array.isArray(child.material)) {
        child.material.forEach(disposeMat);
      } else if (child.material) {
        disposeMat(child.material);
      }
    }
  });
}
