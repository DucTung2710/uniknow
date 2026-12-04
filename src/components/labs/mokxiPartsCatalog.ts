import { MOKXI_PART_TUPLES } from './mokxiPartsData';
import { MOKXI_FULL_PART_PINS } from './mokxiPartPins';

export type MokxiCategoryId =
  | 'basics'
  | 'boards'
  | 'inputs'
  | 'sensors'
  | 'outputs'
  | 'displays'
  | 'logic'
  | 'analog'
  | 'modules'
  | 'power';

export type PartVisualKind =
  | 'board'
  | 'led'
  | 'resistor'
  | 'capacitor'
  | 'lamp'
  | 'clock'
  | 'switch'
  | 'pot'
  | 'keypad'
  | 'joystick'
  | 'sensor_ultrasonic'
  | 'sensor_probe'
  | 'sensor_module'
  | 'motor'
  | 'servo'
  | 'buzzer'
  | 'relay'
  | 'led_strip'
  | 'display_oled'
  | 'display_lcd'
  | 'display_seg'
  | 'display_matrix'
  | 'ic_dip'
  | 'transistor'
  | 'instrument'
  | 'rf_module'
  | 'battery'
  | 'solar'
  | 'breadboard'
  | 'power_rail'
  | 'module_pcb';

export type PartSimRole =
  | 'power'
  | 'ground'
  | 'clock'
  | 'input_bool'
  | 'input_analog'
  | 'sensor'
  | 'board'
  | 'logic'
  | 'analog'
  | 'module'
  | 'output'
  | 'display'
  | 'passive';

export interface MokxiCategorySpec {
  id: MokxiCategoryId;
  labelVi: string;
  accentHex: string;
  count: number;
}

export interface MokxiPartSpec {
  id: string;
  category: MokxiCategoryId;
  nameVi: string;
  nameEn: string;
  pins: readonly string[];
  pinCount: number;
  visualKind: PartVisualKind;
  simRole: PartSimRole;
  nominalVoltage?: number;
  searchNorm: string;
}

const CATEGORY_DEFS: ReadonlyArray<Omit<MokxiCategorySpec, 'count'>> = [
  { id: 'basics', labelVi: 'Cơ bản', accentHex: '#10b981' },
  { id: 'boards', labelVi: 'Bo mạch', accentHex: '#0284c7' },
  { id: 'inputs', labelVi: 'Đầu vào', accentHex: '#f59e0b' },
  { id: 'sensors', labelVi: 'Cảm biến', accentHex: '#06b6d4' },
  { id: 'outputs', labelVi: 'Đầu ra', accentHex: '#ef4444' },
  { id: 'displays', labelVi: 'Màn hình', accentHex: '#8b5cf6' },
  { id: 'logic', labelVi: 'Logic', accentHex: '#059669' },
  { id: 'analog', labelVi: 'Định thời & Tương tự', accentHex: '#d97706' },
  { id: 'modules', labelVi: 'Xung nhịp & Kết nối', accentHex: '#2563eb' },
  { id: 'power', labelVi: 'Nguồn & Dây nối', accentHex: '#dc2626' },
];

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

const countsByCat: Record<string, number> = {};

// Parts required by the example library beyond the original 877-part catalog.
const ADDITIONAL_PART_TUPLES = [
  ['zy12pdn', 'power', 'Module kích nguồn USB-C PD, ZY12PDN', 'USB-C PD trigger, ZY12PDN',
    ['-', '+'], 2, 'module_pcb', 'power', 'usb type c power delivery trigger 12v'],
  ['ledstrip12v', 'outputs', 'Dải LED 12 V', '12 V LED strip',
    ['+12V', 'GND'], 2, 'led_strip', 'output', 'led strip light 12v lighting'],
] as const;
const NOMINAL_VOLTAGES: Record<string, number> = { zy12pdn: 12, ledstrip12v: 12 };

export const MOKXI_PARTS: readonly MokxiPartSpec[] = [...MOKXI_PART_TUPLES, ...ADDITIONAL_PART_TUPLES].map(
  ([id, category, nameVi, nameEn, pins, pinCount, visualKind, simRole, tags]) => {
    countsByCat[category] = (countsByCat[category] || 0) + 1;
    const searchNorm = normalizeSearchText(`${id} ${nameVi} ${nameEn} ${tags}`);
    return {
      id,
      category: category as MokxiCategoryId,
      nameVi,
      nameEn,
      pins: MOKXI_FULL_PART_PINS[id] ?? pins,
      pinCount,
      visualKind: visualKind as PartVisualKind,
      simRole: simRole as PartSimRole,
      nominalVoltage: NOMINAL_VOLTAGES[id],
      searchNorm,
    };
  }
);

export const MOKXI_CATEGORIES: readonly MokxiCategorySpec[] = CATEGORY_DEFS.map((def) => ({
  ...def,
  count: countsByCat[def.id] || 0,
}));

export const MOKXI_CATEGORY_MAP: Record<MokxiCategoryId, MokxiCategorySpec> = Object.fromEntries(
  MOKXI_CATEGORIES.map((c) => [c.id, c])
) as Record<MokxiCategoryId, MokxiCategorySpec>;

export const MOKXI_PART_MAP: Record<string, MokxiPartSpec> = Object.fromEntries(
  MOKXI_PARTS.map((p) => [p.id, p])
);

export function getMokxiPartById(id: string): MokxiPartSpec | undefined {
  return MOKXI_PART_MAP[id];
}

export function searchMokxiParts(
  query: string,
  categoryId: MokxiCategoryId | 'all' = 'all'
): MokxiPartSpec[] {
  const norm = normalizeSearchText(query);
  const tokens = norm ? norm.split(/\s+/).filter(Boolean) : [];
  return MOKXI_PARTS.filter((part) => {
    if (categoryId !== 'all' && part.category !== categoryId) return false;
    if (tokens.length === 0) return true;
    return tokens.every((tok) => part.searchNorm.includes(tok));
  });
}
