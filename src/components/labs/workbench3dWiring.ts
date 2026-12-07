import type { MokxiPartSpec } from './mokxiPartsCatalog';
import { classifyBoardArchetype } from './workbench3dBoards';
import { getCatalogModelFamily } from './workbench3dCatalogDetails';
import type { PlacedWorkbenchPart, WorkbenchWire } from './workbench3dEngine';

export interface PinAnchor {
  name: string;
  index: number;
  localPos: [number, number, number];
  outwardDir: [number, number];
}

export interface WorldPinAnchor {
  pinName: string;
  worldPos: [number, number, number];
  worldOutDir: [number, number];
}

export function isGroundPinName(pinName?: string): boolean {
  if (!pinName) return false;
  return /^(gnd\w*|v-|g|-)$/i.test(pinName.trim());
}

export function isPowerPinName(pinName?: string): boolean {
  if (!pinName) return false;
  return /^(vcc\w*|3v3\w*|5v\w*|vin|v\+|vbat|a|\+|\+\d+v)$/i.test(pinName.trim());
}

function distributeRow(
  pins: readonly string[],
  startIdx: number,
  xSpan: number,
  y: number,
  z: number,
  outDir: [number, number]
): PinAnchor[] {
  const n = pins.length;
  return pins.map((name, i) => {
    const x = n === 1 ? 0 : -xSpan / 2 + (i / (n - 1)) * xSpan;
    return {
      name,
      index: startIdx + i,
      localPos: [x, y, z],
      outwardDir: outDir,
    };
  });
}

function distributeSplitRows(
  pins: readonly string[],
  xSpan: number,
  y: number,
  zTop: number,
  zBot: number
): PinAnchor[] {
  const half = Math.ceil(pins.length / 2);
  const topPins = pins.slice(0, half);
  const botPins = pins.slice(half);
  const top = distributeRow(topPins, 0, xSpan, y, zTop, [0, -1]);
  const bot = distributeRow(botPins, half, xSpan, y, zBot, [0, 1]);
  return [...top, ...bot];
}

function getBasePartPinAnchors(spec: MokxiPartSpec): PinAnchor[] {
  const pins = spec.pins.length > 0 ? spec.pins : ['VCC', 'GND', 'SIG'];

  if (spec.visualKind === 'board') {
    const arch = classifyBoardArchetype(spec.id);
    switch (arch) {
      case 'uno':
        return distributeSplitRows(pins, 1.0, 0.23, -0.44, 0.44);
      case 'mega':
        return distributeSplitRows(pins, 1.2, 0.23, -0.44, 0.44);
      case 'nano':
        return distributeSplitRows(pins, 1.05, 0.2, -0.23, 0.23);
      case 'esp_devkit':
        return distributeSplitRows(pins, 1.15, 0.2, -0.36, 0.36);
      case 'esp_cam':
        return distributeSplitRows(pins, 0.84, 0.2, -0.38, 0.38);
      case 'esp_mini':
        if (spec.id === 'esp01') {
          return pins.map((name, i) => ({
            name,
            index: i,
            localPos: [i < 4 ? -0.36 : -0.26, 0.2, -0.15 + (i % 4) * 0.1],
            outwardDir: [-1, 0],
          }));
        }
        return distributeSplitRows(pins, 0.7, 0.2, -0.32, 0.32);
      case 'xiao':
        return distributeSplitRows(pins, 0.62, 0.11, -0.36, 0.36);
      case 'rpi_sbc':
        return distributeRow(pins, 0, 1.35, 0.2, -0.44, [0, -1]);
      case 'rpi_zero':
        return distributeRow(pins, 0, 1.25, 0.2, -0.25, [0, -1]);
      case 'pico':
        return distributeSplitRows(pins, 1.2, 0.11, -0.32, 0.32);
      case 'stm_pill':
        return distributeSplitRows(pins, 1.15, 0.2, -0.25, 0.25);
      case 'nucleo':
        return distributeSplitRows(pins, 1.0, 0.2, -0.5, 0.5);
      case 'microbit':
        return distributeRow(pins, 0, 0.96, 0.11, 0.5, [0, 1]);
      case 'cpx':
        return pins.map((name, i) => {
          const a = (i / pins.length) * Math.PI * 2;
          return {
            name,
            index: i,
            localPos: [Math.cos(a) * 0.64, 0.11, Math.sin(a) * 0.64],
            outwardDir: [Math.cos(a), Math.sin(a)],
          };
        });
      case 'bare_dip':
        return distributeSplitRows(pins, spec.id === 'attiny85' ? 0.48 : 1.0, 0.12, -0.28, 0.28);
      case 'smart_display':
        return distributeRow(pins, 0, 0.85, 0.16, 0.46, [0, 1]);
      case 'lora_feather':
        return distributeSplitRows(pins, 1.05, 0.2, -0.34, 0.34);
    }
  }

  switch (spec.visualKind) {
    case 'display_oled':
    case 'display_lcd':
    case 'display_seg':
    case 'display_matrix':
    case 'instrument':
      return distributeRow(pins, 0, 0.84, 0.22, -0.36, [0, -1]);

    case 'resistor':
      return pins.map((name, i) => ({
        name,
        index: i,
        localPos: [i % 2 === 0 ? -0.56 : 0.56, 0.11, 0],
        outwardDir: [i % 2 === 0 ? -1 : 1, 0],
      }));

    case 'led':
    case 'lamp':
    case 'capacitor':
    case 'buzzer':
      return distributeRow(pins, 0, 0.38, 0.1, 0.26, [0, 1]);

    case 'transistor':
      return distributeRow(pins, 0, 0.34, 0.1, 0.18, [0, 1]);

    case 'ic_dip':
      return distributeSplitRows(pins, 0.9, 0.12, -0.4, 0.4);

    case 'power_rail':
      return distributeRow(pins, 0, 0.38, 0.16, 0.26, [0, 1]);

    default:
      if (pins.length > 5) {
        return distributeSplitRows(pins, 0.72, 0.16, -0.3, 0.3);
      }
      return distributeRow(pins, 0, 0.62, 0.16, 0.28, [0, 1]);
  }
}

// Keep terminal hit areas (0.176 world units across) separate even on dense boards.
export const BOARD_MIN_PIN_PITCH = 0.22;
const boardScaleCache = new WeakMap<MokxiPartSpec, [number, number]>();

export function getBoardVisualScale(spec: MokxiPartSpec): [number, number] {
  if (spec.visualKind !== 'board') return [1, 1];
  const cached = boardScaleCache.get(spec);
  if (cached) return cached;
  const anchors = getBasePartPinAnchors(spec);
  let closest = Infinity;
  for (let i = 0; i < anchors.length; i++) {
    for (let j = i + 1; j < anchors.length; j++) {
      const dx = Math.abs(anchors[i].localPos[0] - anchors[j].localPos[0]);
      const dz = Math.abs(anchors[i].localPos[2] - anchors[j].localPos[2]);
      closest = Math.min(closest, Math.hypot(dx, dz));
    }
  }
  // Enlarge the complete board uniformly: independent axis scales distort the
  // PCB, USB sockets, chips and printed labels on every densely pinned board.
  const factor = Math.max(1, BOARD_MIN_PIN_PITCH / closest);
  const scale: [number, number] = [factor, factor];
  boardScaleCache.set(spec, scale);
  return scale;
}

export function getPartPinAnchors(spec: MokxiPartSpec): PinAnchor[] {
  const [sx, sz] = getBoardVisualScale(spec);
  return getBasePartPinAnchors(spec).map((anchor) => ({
    ...anchor,
    localPos: [anchor.localPos[0] * sx, anchor.localPos[1] * sx, anchor.localPos[2] * sz],
  }));
}

export function getWorldPinAnchor(
  part: PlacedWorkbenchPart,
  spec: MokxiPartSpec,
  pinName?: string
): WorldPinAnchor {
  const anchors = getPartPinAnchors(spec);
  const found =
    (pinName ? anchors.find((a) => a.name === pinName) : undefined) ?? anchors[0];
  const [lx, ly, lz] = found.localPos;
  const [dx, dz] = found.outwardDir;
  const c = Math.cos(part.rotY);
  const s = Math.sin(part.rotY);
  const wx = part.pos[0] + lx * c + lz * s;
  const wy = part.pos[1] + ly;
  const wz = part.pos[2] - lx * s + lz * c;
  const odx = dx * c + dz * s;
  const odz = -dx * s + dz * c;
  return {
    pinName: found.name,
    worldPos: [wx, wy, wz],
    worldOutDir: [odx, odz],
  };
}

export function pickSmartPinPair(
  fromSpec: MokxiPartSpec,
  toSpec: MokxiPartSpec,
  existingWires: WorkbenchWire[],
  fromUid: string,
  toUid: string,
  preferredFromPin?: string,
  preferredToPin?: string
): { fromPin: string; toPin: string } {
  const fromPins = getPartPinAnchors(fromSpec).map((a) => a.name);
  const toPins = getPartPinAnchors(toSpec).map((a) => a.name);

  if (preferredFromPin && preferredToPin) {
    return { fromPin: preferredFromPin, toPin: preferredToPin };
  }

  const usedFrom = new Set(
    existingWires.filter((w) => w.fromUid === fromUid && w.fromPin).map((w) => w.fromPin!)
  );
  const usedTo = new Set(
    existingWires.filter((w) => w.toUid === toUid && w.toPin).map((w) => w.toPin!)
  );

  const chosenFrom =
    preferredFromPin ?? (fromPins.find((p) => !usedFrom.has(p)) || fromPins[0]);

  if (preferredToPin) {
    return { fromPin: chosenFrom, toPin: preferredToPin };
  }

  // Try semantic match first (VCC->VCC, GND->GND, SCL->SCL, SDA->SDA)
  const lowFrom = chosenFrom.toLowerCase();
  let matchedTo: string | undefined;
  if (isGroundPinName(chosenFrom)) {
    matchedTo = toPins.find((p) => isGroundPinName(p) && !usedTo.has(p)) ?? toPins.find(isGroundPinName);
  } else if (isPowerPinName(chosenFrom)) {
    matchedTo = toPins.find((p) => isPowerPinName(p) && !usedTo.has(p)) ?? toPins.find(isPowerPinName);
  } else if (/scl|clk|trig/.test(lowFrom)) {
    matchedTo = toPins.find((p) => /scl|clk|trig/i.test(p) && !usedTo.has(p));
  } else if (/sda|data|dio|echo/.test(lowFrom)) {
    matchedTo = toPins.find((p) => /sda|data|dio|echo/i.test(p) && !usedTo.has(p));
  }

  const chosenTo = matchedTo ?? toPins.find((p) => !usedTo.has(p)) ?? toPins[0];
  return { fromPin: chosenFrom, toPin: chosenTo };
}

const SIGNAL_COLORS = ['#ec4899', '#10b981', '#f59e0b', '#0ea5e9'];

export function getWireColorHex(fromPin = '', toPin = '', laneIndex = 0): string {
  if (isGroundPinName(fromPin) || isGroundPinName(toPin)) return '#2563eb';
  if (isPowerPinName(fromPin) || isPowerPinName(toPin)) return '#ef4444';
  const combo = `${fromPin} ${toPin}`.toLowerCase();
  if (/\b(scl|clk|sck|trig|out)\b/.test(combo)) return '#06b6d4';
  if (/\b(sda|data|dio|echo|mosi|miso)\b/.test(combo)) return '#a855f7';
  return SIGNAL_COLORS[laneIndex % SIGNAL_COLORS.length];
}

export interface PartKeepoutBox {
  uid: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function getRawPartHalfSize(spec: MokxiPartSpec): [number, number] {
  if (getCatalogModelFamily(spec).startsWith('output:')) return [0.7, 0.55];
  if (spec.visualKind === 'board') {
    const arch = classifyBoardArchetype(spec.id);
    switch (arch) {
      case 'mega':
        return [0.94, 0.54];
      case 'uno':
      case 'rpi_sbc':
      case 'nucleo':
        return [0.84, 0.56];
      case 'esp_devkit':
      case 'lora_feather':
      case 'smart_display':
        return [0.78, 0.44];
      case 'nano':
      case 'pico':
      case 'stm_pill':
        return [0.74, 0.32];
      case 'xiao':
        return [0.46, 0.36];
      case 'cpx':
      case 'microbit':
        return [0.72, 0.56];
      default:
        return [0.72, 0.42];
    }
  }
  switch (spec.visualKind) {
    case 'led_strip':
      return [0.76, 0.24];
    case 'breadboard':
      return [0.8, 0.46];
    case 'display_oled':
    case 'display_lcd':
    case 'display_seg':
    case 'display_matrix':
    case 'instrument':
      return [0.68, 0.44];
    case 'sensor_ultrasonic':
      return [0.66, 0.32];
    case 'led':
    case 'lamp':
    case 'capacitor':
      return [0.26, 0.24];
    case 'buzzer':
      return [0.38, 0.3];
    case 'resistor':
      return [0.46, 0.18];
    default:
      return [0.5, 0.36];
  }
}

export function getPartFootprintBox(
  part: PlacedWorkbenchPart,
  spec: MokxiPartSpec,
  pad = 0.06
): PartKeepoutBox {
  const [hw, hd] = getRawPartHalfSize(spec);
  const [sx, sz] = getBoardVisualScale(spec);
  const c = Math.abs(Math.cos(part.rotY));
  const s = Math.abs(Math.sin(part.rotY));
  const rx = hw * sx * c + hd * sz * s + pad;
  const rz = hw * sx * s + hd * sz * c + pad;
  return {
    uid: part.uid,
    minX: part.pos[0] - rx,
    maxX: part.pos[0] + rx,
    minZ: part.pos[2] - rz,
    maxZ: part.pos[2] + rz,
  };
}

export function segmentIntersectsBox(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: PartKeepoutBox,
  shrink = 0.02
): boolean {
  const minX = box.minX + shrink;
  const maxX = box.maxX - shrink;
  const minZ = box.minZ + shrink;
  const maxZ = box.maxZ - shrink;
  if (minX >= maxX || minZ >= maxZ) return false;

  const sMinX = Math.min(ax, bx);
  const sMaxX = Math.max(ax, bx);
  const sMinZ = Math.min(az, bz);
  const sMaxZ = Math.max(az, bz);

  return sMaxX > minX && sMinX < maxX && sMaxZ > minZ && sMinZ < maxZ;
}

function snapDir(dx: number, dz: number): [number, number] {
  if (Math.abs(dx) >= Math.abs(dz)) {
    return [dx >= 0 ? 1 : -1, 0];
  }
  return [0, dz >= 0 ? 1 : -1];
}

function chamferPolyline(
  pts: Array<[number, number, number]>,
  radius = 0.045
): Array<[number, number, number]> {
  if (pts.length < 3) return pts;
  const out: Array<[number, number, number]> = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const v1 = [prev[0] - curr[0], prev[1] - curr[1], prev[2] - curr[2]];
    const v2 = [next[0] - curr[0], next[1] - curr[1], next[2] - curr[2]];
    const d1 = Math.hypot(v1[0], v1[1], v1[2]);
    const d2 = Math.hypot(v2[0], v2[1], v2[2]);
    if (d1 < 0.06 || d2 < 0.06) {
      out.push(curr);
      continue;
    }
    const r = Math.min(radius, d1 * 0.32, d2 * 0.32);
    out.push([
      curr[0] + (v1[0] / d1) * r,
      curr[1] + (v1[1] / d1) * r,
      curr[2] + (v1[2] / d1) * r,
    ]);
    out.push([
      curr[0] + (v2[0] / d2) * r,
      curr[1] + (v2[1] / d2) * r,
      curr[2] + (v2[2] / d2) * r,
    ]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function dedupeSorted(vals: number[], eps = 0.03): number[] {
  const sorted = [...vals].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    if (out.length === 0 || Math.abs(v - out[out.length - 1]) > eps) {
      out.push(v);
    }
  }
  return out;
}

function findFreeOrthogonalPath(
  sx: number,
  sz: number,
  tx: number,
  tz: number,
  obstacles: PartKeepoutBox[],
  laneIndex: number
): Array<[number, number]> {
  const padLane = 0.12 + (laneIndex % 5) * 0.055;
  const xsRaw = [
    sx,
    tx,
    -5.35,
    -3.15,
    -1.05,
    1.05,
    3.15,
    5.35,
    ...obstacles.flatMap((b) => [b.minX - padLane, b.maxX + padLane]),
  ];
  const zsRaw = [
    sz,
    tz,
    -2.68 - (laneIndex % 3) * 0.08,
    -0.92 + ((laneIndex % 5) - 2) * 0.055,
    0.92 + ((laneIndex % 5) - 2) * 0.055,
    2.68 + (laneIndex % 3) * 0.08,
    ...obstacles.flatMap((b) => [b.minZ - padLane, b.maxZ + padLane]),
  ];

  const xs = dedupeSorted(xsRaw);
  const zs = dedupeSorted(zsRaw);
  const sxi = xs.reduce((best, v, i) => (Math.abs(v - sx) < Math.abs(xs[best] - sx) ? i : best), 0);
  const szi = zs.reduce((best, v, i) => (Math.abs(v - sz) < Math.abs(zs[best] - sz) ? i : best), 0);
  const txi = xs.reduce((best, v, i) => (Math.abs(v - tx) < Math.abs(xs[best] - tx) ? i : best), 0);
  const tzi = zs.reduce((best, v, i) => (Math.abs(v - tz) < Math.abs(zs[best] - tz) ? i : best), 0);

  const nx = xs.length;
  const nz = zs.length;
  const totalNodes = nx * nz * 2; // dir 0 = H, 1 = V
  const dist = new Float64Array(totalNodes).fill(Infinity);
  const prev = new Int32Array(totalNodes).fill(-1);
  const visited = new Uint8Array(totalNodes);

  const encode = (xi: number, zi: number, dir: number) => ((xi * nz + zi) << 1) | dir;
  const isBlocked = (ax: number, az: number, bx: number, bz: number) =>
    obstacles.some((box) => segmentIntersectsBox(ax, az, bx, bz, box));

  const queue: number[] = [];
  for (const d of [0, 1]) {
    const id = encode(sxi, szi, d);
    dist[id] = 0;
    queue.push(id);
  }

  let goalId = -1;
  while (queue.length > 0) {
    let bestPos = 0;
    for (let i = 1; i < queue.length; i++) {
      if (dist[queue[i]] < dist[queue[bestPos]]) bestPos = i;
    }
    const u = queue[bestPos];
    queue[bestPos] = queue[queue.length - 1];
    queue.pop();
    if (visited[u]) continue;
    visited[u] = 1;

    const dir = u & 1;
    const cell = u >> 1;
    const xi = Math.floor(cell / nz);
    const zi = cell % nz;

    if (xi === txi && zi === tzi) {
      goalId = u;
      break;
    }

    const ux = xs[xi];
    const uz = zs[zi];
    const neighbors: Array<[number, number, number, number]> = [];
    if (xi > 0) neighbors.push([xi - 1, zi, 0, Math.abs(ux - xs[xi - 1])]);
    if (xi + 1 < nx) neighbors.push([xi + 1, zi, 0, Math.abs(xs[xi + 1] - ux)]);
    if (zi > 0) neighbors.push([xi, zi - 1, 1, Math.abs(uz - zs[zi - 1])]);
    if (zi + 1 < nz) neighbors.push([xi, zi + 1, 1, Math.abs(zs[zi + 1] - uz)]);

    for (const [nxi, nzi, ndir, segLen] of neighbors) {
      const vx = xs[nxi];
      const vz = zs[nzi];
      if (isBlocked(ux, uz, vx, vz)) continue;
      const v = encode(nxi, nzi, ndir);
      if (visited[v]) continue;
      const bendPenalty = dir === ndir ? 0 : 0.35;
      const alt = dist[u] + segLen + bendPenalty;
      if (alt < dist[v]) {
        dist[v] = alt;
        prev[v] = u;
        queue.push(v);
      }
    }
  }

  if (goalId === -1) {
    // Fallback safe perimeter corridor
    const perimZ = sz + tz < 0 ? -2.68 : 2.68;
    return [
      [sx, sz],
      [sx, perimZ],
      [tx, perimZ],
      [tx, tz],
    ];
  }

  const pts: Array<[number, number]> = [];
  let cur = goalId;
  while (cur !== -1) {
    const cell = cur >> 1;
    const xi = Math.floor(cell / nz);
    const zi = cell % nz;
    pts.push([xs[xi], zs[zi]]);
    cur = prev[cur];
  }
  pts.reverse();
  return pts;
}

function collapseCollinear(pts: Array<[number, number, number]>): Array<[number, number, number]> {
  if (pts.length <= 2) return pts;
  const out: Array<[number, number, number]> = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const sameX = Math.abs(a[0] - b[0]) < 0.005 && Math.abs(b[0] - c[0]) < 0.005 && Math.abs(a[1] - b[1]) < 0.005 && Math.abs(b[1] - c[1]) < 0.005;
    const sameZ = Math.abs(a[2] - b[2]) < 0.005 && Math.abs(b[2] - c[2]) < 0.005 && Math.abs(a[1] - b[1]) < 0.005 && Math.abs(b[1] - c[1]) < 0.005;
    if (sameX || sameZ) continue;
    out.push(b);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function buildManhattanWirePoints(
  fromWorldPos: [number, number, number],
  fromOutDir: [number, number],
  toWorldPos: [number, number, number],
  toOutDir: [number, number],
  laneIndex: number,
  obstacles: PartKeepoutBox[] = []
): Array<[number, number, number]> {
  const [x1, y1, z1] = fromWorldPos;
  const [x2, y2, z2] = toWorldPos;
  const [od1x, od1z] = snapDir(fromOutDir[0], fromOutDir[1]);
  const [od2x, od2z] = snapDir(toOutDir[0], toOutDir[1]);

  const yRoute = 0.115 + (laneIndex % 6) * 0.014;
  const stub1 = 0.2 + (laneIndex % 6) * 0.07;
  const stub2 = 0.2 + ((laneIndex + 2) % 6) * 0.07;

  // Ensure p1 and p2 exit strictly outside any keepout box
  let p1x = x1 + od1x * stub1;
  let p1z = z1 + od1z * stub1;
  let p2x = x2 + od2x * stub2;
  let p2z = z2 + od2z * stub2;

  const activeObstacles: PartKeepoutBox[] =
    obstacles.length > 0
      ? obstacles
      : [
          {
            uid: '_src',
            minX: x1 - (od1x !== 0 ? 0.45 : 0.35),
            maxX: x1 + (od1x !== 0 ? 0.45 : 0.35),
            minZ: z1 - (od1z !== 0 ? 0.45 : 0.35),
            maxZ: z1 + (od1z !== 0 ? 0.45 : 0.35),
          },
          {
            uid: '_dst',
            minX: x2 - (od2x !== 0 ? 0.45 : 0.35),
            maxX: x2 + (od2x !== 0 ? 0.45 : 0.35),
            minZ: z2 - (od2z !== 0 ? 0.45 : 0.35),
            maxZ: z2 + (od2z !== 0 ? 0.45 : 0.35),
          },
        ];

  for (const box of activeObstacles) {
    if (p1x > box.minX && p1x < box.maxX && p1z > box.minZ && p1z < box.maxZ) {
      if (od1x > 0) p1x = box.maxX + 0.12 + (laneIndex % 4) * 0.05;
      else if (od1x < 0) p1x = box.minX - 0.12 - (laneIndex % 4) * 0.05;
      if (od1z > 0) p1z = box.maxZ + 0.12 + (laneIndex % 4) * 0.05;
      else if (od1z < 0) p1z = box.minZ - 0.12 - (laneIndex % 4) * 0.05;
    }
    if (p2x > box.minX && p2x < box.maxX && p2z > box.minZ && p2z < box.maxZ) {
      if (od2x > 0) p2x = box.maxX + 0.12 + ((laneIndex + 2) % 4) * 0.05;
      else if (od2x < 0) p2x = box.minX - 0.12 - ((laneIndex + 2) % 4) * 0.05;
      if (od2z > 0) p2z = box.maxZ + 0.12 + ((laneIndex + 2) % 4) * 0.05;
      else if (od2z < 0) p2z = box.minZ - 0.12 - ((laneIndex + 2) % 4) * 0.05;
    }
  }

  const midPath = findFreeOrthogonalPath(p1x, p1z, p2x, p2z, activeObstacles, laneIndex);
  // Leave each terminal above the board before descending to the workbench.
  // Scaling a board also raises its pins; descending at the pin clips its PCB.
  const exitY1 = Math.max(yRoute, y1 + 0.08);
  const exitY2 = Math.max(yRoute, y2 + 0.08);

  const raw: Array<[number, number, number]> = [
    [x1, y1, z1],
    [x1, exitY1, z1],
    [p1x, exitY1, p1z],
    ...midPath.map(([px, pz]): [number, number, number] => [px, yRoute, pz]),
    [p2x, exitY2, p2z],
    [x2, exitY2, z2],
    [x2, y2, z2],
  ];

  return chamferPolyline(collapseCollinear(raw), 0.045);
}
