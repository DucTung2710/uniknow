import { getMokxiPartById, normalizeSearchText } from './mokxiPartsCatalog';
import { MOKXI_EXAMPLE_PIN_LAYOUTS } from './mokxiExamplePinLayouts';
import { addWorkbenchWire, createPlacedPart, type PlacedWorkbenchPart, type WorkbenchWire } from './workbench3dEngine';
import { getPartFootprintBox, pickSmartPinPair } from './workbench3dWiring';

export type MokxiExampleLevel = 'beginner' | 'intermediate' | 'advanced';
export interface MokxiExampleMeta {
  id: string;
  shard: number;
  name: string;
  nameEn: string;
  line: string;
  board: string | null;
  level: MokxiExampleLevel;
  topics: string[];
  partCount: number;
  wireCount: number;
}
export interface MokxiExamplePayload {
  version: number;
  parts: Array<{ id: string; type: string; x: number; y: number; rot: number; props?: Record<string, unknown>; program?: { name?: string } }>;
  wires: Array<{ id: string; from: string; to: string; color?: string }>;
}
export const MOKXI_EXAMPLE_LEVEL_LABELS: Record<MokxiExampleLevel, string> = {
  beginner: 'Cơ bản', intermediate: 'Trung cấp', advanced: 'Nâng cao',
};
export const MOKXI_EXAMPLE_TOPIC_LABELS: Record<string, string> = {
  sensors: 'Cảm biến', lights: 'Đèn & LED', displays: 'Màn hình', school: 'Học tập',
  motors: 'Động cơ', controllers: 'Điều khiển', sound: 'Âm thanh', analog: 'Mạch tương tự',
  iot: 'IoT', games: 'Trò chơi', 'multi-board': 'Nhiều bo mạch', camera: 'Camera',
  synth: 'Tổng hợp âm thanh', 'gaming-gear': 'Thiết bị chơi game', family: 'Gia đình',
  'science-fair': 'Hội thi khoa học', earth: 'Trái Đất', christmas: 'Giáng sinh',
  'dia-de-muertos': 'Ngày lễ người đã khuất', diwali: 'Lễ hội ánh sáng Diwali',
  easter: 'Phục sinh', eid: 'Lễ Eid', fall: 'Mùa thu', 'fathers-day': 'Ngày của Cha',
  'fourth-of-july': 'Quốc khánh Hoa Kỳ', halloween: 'Halloween', hanukkah: 'Lễ Hanukkah',
  holi: 'Lễ hội sắc màu Holi', kwanzaa: 'Lễ Kwanzaa', 'lunar-new-year': 'Tết Nguyên đán',
  'mothers-day': 'Ngày của Mẹ', 'new-years-eve': 'Giao thừa', 'pi-day': 'Ngày số Pi',
  'st-patricks-day': 'Ngày Thánh Patrick', 'valentines-day': 'Lễ tình nhân',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function parseMokxiExamplesIndex(value: unknown): MokxiExampleMeta[] {
  const data: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  const seen = new Set<string>();
  if (!Array.isArray(data)) throw new Error('Danh mục ví dụ không hợp lệ.');
  return data.map((row) => {
    if (!isRecord(row) || typeof row.id !== 'string' || !/^[a-z0-9-]+$/.test(row.id) || seen.has(row.id) ||
      !Number.isInteger(row.shard) || Number(row.shard) < 0 || Number(row.shard) > 14 ||
      !['name', 'nameEn', 'line'].every((key) => typeof row[key] === 'string') ||
      !(row.board === null || typeof row.board === 'string') ||
      !Object.hasOwn(MOKXI_EXAMPLE_LEVEL_LABELS, String(row.level)) ||
      !Array.isArray(row.topics) || !row.topics.every((t) => typeof t === 'string') ||
      !['partCount', 'wireCount'].every((key) => Number.isInteger(row[key]) && Number(row[key]) >= 0)) {
      throw new Error('Danh mục ví dụ có mục không hợp lệ.');
    }
    seen.add(row.id);
    return row as unknown as MokxiExampleMeta;
  });
}
export function filterMokxiExamples(
  examples: readonly MokxiExampleMeta[], query = '', level: MokxiExampleLevel | 'all' = 'all', topic = 'all'
): MokxiExampleMeta[] {
  const tokens = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  return examples.filter((meta) => {
    if (level !== 'all' && meta.level !== level || topic !== 'all' && !meta.topics.includes(topic)) return false;
    const board = meta.board ? getMokxiPartById(meta.board) : undefined;
    const text = normalizeSearchText(`${meta.name} ${meta.nameEn} ${meta.line} ${meta.board ?? ''} ${board?.nameVi ?? ''} ${board?.nameEn ?? ''}`);
    return tokens.every((token) => text.includes(token));
  });
}

const BASE_URL = '/labs/mokxi-examples/';
let indexCache: Promise<MokxiExampleMeta[]> | undefined;
const shardCache = new Map<number, Promise<Record<string, unknown>>>();
async function fetchJson(file: string): Promise<unknown> {
  const response = await fetch(BASE_URL + file);
  if (!response.ok) throw new Error(`Không tải được ví dụ (HTTP ${response.status}).`);
  return response.json();
}
export function fetchMokxiExamplesIndex(): Promise<MokxiExampleMeta[]> {
  return indexCache ??= fetchJson('index.json').then(parseMokxiExamplesIndex).catch((error) => {
    indexCache = undefined;
    throw error;
  });
}
export async function fetchMokxiExamplePayload(meta: MokxiExampleMeta): Promise<MokxiExamplePayload> {
  if (!Number.isInteger(meta.shard) || meta.shard < 0 || meta.shard > 14) throw new Error('Shard ví dụ không hợp lệ.');
  let pending = shardCache.get(meta.shard);
  if (!pending) {
    pending = fetchJson(`shard-${meta.shard}.json`).then((data) => {
      if (!isRecord(data)) throw new Error('Dữ liệu shard không hợp lệ.');
      return data;
    }).catch((error) => { shardCache.delete(meta.shard); throw error; });
    shardCache.set(meta.shard, pending);
  }
  const data = (await pending)[meta.id];
  if (!isRecord(data) || data.version !== 1 || !Array.isArray(data.parts) || !Array.isArray(data.wires) ||
    !data.parts.every((p) => isRecord(p) && typeof p.id === 'string' && typeof p.type === 'string' &&
      ['x', 'y', 'rot'].every((key) => Number.isFinite(p[key]))) ||
    !data.wires.every((w) => isRecord(w) && typeof w.from === 'string' && typeof w.to === 'string')) {
    // A later attempt can recover after a stale/corrupt static response.
    shardCache.delete(meta.shard);
    throw new Error('Không tìm thấy dữ liệu hợp lệ cho ví dụ này.');
  }
  return data as unknown as MokxiExamplePayload;
}

const BREADBOARDS: Record<string, [number, number, number, number]> = {
  breadboard: [63, 50, 0, 0], 'breadboard-half': [30, 25, 0, 0],
  'breadboard-mini': [17, 0, 0, -40], protoshield: [23, 20, 20, 40],
};
function rotate(x: number, y: number, degrees: number): [number, number] {
  const r = ((degrees % 360) + 360) % 360;
  return r === 90 ? [-y, x] : r === 180 ? [-x, -y] : r === 270 ? [y, -x] : [x, y];
}

export function convertMokxiExampleToWorkbench(meta: MokxiExampleMeta, payload: MokxiExamplePayload): {
  parts: PlacedWorkbenchPart[]; wires: WorkbenchWire[];
} {
  const parents = new Map<string, string>();
  function find(key: string): string {
    const parent = parents.get(key);
    if (!parent) { parents.set(key, key); return key; }
    if (parent === key) return key;
    const root = find(parent);
    parents.set(key, root);
    return root;
  }
  function union(a: string, b: string) { const ra = find(a); const rb = find(b); if (ra !== rb) parents.set(rb, ra); }
  const holes: Array<{ key: string; x: number; y: number }> = [];
  for (const b of payload.parts) {
    const config = BREADBOARDS[b.type];
    if (!config) continue;
    const [columns, rails, offsetX, offsetY] = config;
    const width = b.type === 'breadboard' ? 1280 : b.type === 'breadboard-half' ? 640 : b.type === 'protoshield' ? 560 : 360;
    const height = b.type === 'protoshield' ? 440 : b.type === 'breadboard-mini' ? 300 : 380;
    const cx = Math.round(width / 40) * 20; const cy = Math.round(height / 40) * 20;
    const hole = (pin: string, strip: string, x: number, y: number) => {
      const [rx, ry] = rotate(x - cx, y - cy, b.rot);
      const key = `${b.id}:${pin}`;
      holes.push({ key, x: b.x + cx + rx, y: b.y + cy + ry });
      union(key, `${b.id}:strip:${strip}`);
    };
    for (let col = 1; col <= columns; col++) {
      ['j', 'i', 'h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'].forEach((row, i) => {
        hole(`${row}${col}`, `${i < 5 ? 'top' : 'bottom'}${col}`, col * 20 + offsetX, (4 + i + (i >= 5 ? 2 : 0)) * 20 + offsetY);
      });
    }
    ['tp', 'tn', 'bp', 'bn'].forEach((rail, i) => {
      for (let col = 1; col <= rails; col++) {
        const x = (2 + Math.floor((col - 1) / 5) * 6 + (col - 1) % 5) * 20 + offsetX;
        hole(`${rail}${col}`, rail, x, [20, 40, 340, 360][i] + (b.type === 'protoshield' ? 40 : 0));
      }
    });
  }
  // Resolve implicit contacts before re-layout: Mokxi rotates about a snapped part center.
  const holeAt = new Map(holes.map((h) => [`${h.x},${h.y}`, h.key]));
  for (const p of payload.parts) {
    if (BREADBOARDS[p.type]) continue;
    const layout = MOKXI_EXAMPLE_PIN_LAYOUTS[`${p.type}|${JSON.stringify(p.props ?? {})}`] ?? MOKXI_EXAMPLE_PIN_LAYOUTS[p.type];
    if (!layout) continue;
    const [cx, cy, pins] = layout;
    for (const [pin, x, y] of pins) {
      const [rx, ry] = rotate(x - cx, y - cy, p.rot);
      const key = holeAt.get(`${Math.round(p.x + cx + rx)},${Math.round(p.y + cy + ry)}`);
      if (key) union(`${p.id}:${pin}`, key);
    }
  }
  for (const wire of payload.wires) union(wire.from, wire.to);

  const usable = payload.parts.filter((p) => !BREADBOARDS[p.type] && getMokxiPartById(p.type));
  // Keep controllers first when the source exceeds the teaching workbench's safety cap.
  const retained = [...usable].sort((a, b) => Number(getMokxiPartById(b.type)?.simRole === 'board') - Number(getMokxiPartById(a.type)?.simRole === 'board')).slice(0, 18);
  const parts = retained.map((p, i) => createPlacedPart(p.type, [], {
    uid: `mokxi_${meta.id}_${p.id}`, slotIndex: i, rotY: 0,
    pos: [0, 0, 0], analogValue: typeof p.props?.value === 'number' && p.props.value >= 0 && p.props.value <= 100 ? p.props.value : 68,
  }));
  // Shelf packing uses actual 3D footprints, so components never overlap.
  let x = 0; let z = 0; let rowDepth = 0;
  const ordered = [...parts].sort((a, b) => {
    const aa = getPartFootprintBox(a, getMokxiPartById(a.partId)!, 0.14);
    const bb = getPartFootprintBox(b, getMokxiPartById(b.partId)!, 0.14);
    return (bb.maxZ - bb.minZ) - (aa.maxZ - aa.minZ);
  });
  for (const p of ordered) {
    const box = getPartFootprintBox(p, getMokxiPartById(p.partId)!, 0.14);
    const w = box.maxX - box.minX; const d = box.maxZ - box.minZ;
    if (x + w > 10.1) { x = 0; z += rowDepth; rowDepth = 0; }
    p.pos = [x + w / 2, 0, z + d / 2]; x += w; rowDepth = Math.max(rowDepth, d);
  }
  const maxX = Math.max(0, ...parts.map((p) => getPartFootprintBox(p, getMokxiPartById(p.partId)!, 0.14).maxX));
  const maxZ = z + rowDepth;
  for (const p of parts) p.pos = [p.pos[0] - maxX / 2, 0, p.pos[2] - maxZ / 2];

  const nets = new Map<string, Array<{ uid: string; pin: string; partId: string }>>();
  retained.forEach((raw, i) => {
    const spec = getMokxiPartById(raw.type)!;
    for (const pin of spec.pins) {
      const root = find(`${raw.id}:${pin}`);
      const endpoints = nets.get(root) ?? [];
      endpoints.push({ uid: parts[i].uid, pin, partId: raw.type });
      nets.set(root, endpoints);
    }
  });
  let wires: WorkbenchWire[] = [];
  for (const endpoints of nets.values()) {
    const hub = endpoints.find((e) => ['board', 'power', 'ground', 'clock'].includes(getMokxiPartById(e.partId)!.simRole)) ?? endpoints[0];
    for (const end of endpoints) {
      if (wires.length >= 24) break;
      if (end === hub) continue;
      const source = end.uid === hub.uid ? endpoints.find((e) => e.uid !== end.uid) : hub;
      if (!source) continue;
      const pair = pickSmartPinPair(getMokxiPartById(source.partId)!, getMokxiPartById(end.partId)!, wires, source.uid, end.uid, source.pin, end.pin);
      wires = addWorkbenchWire(wires, source.uid, end.uid, pair.fromPin, pair.toPin);
    }
  }
  return { parts, wires };
}
