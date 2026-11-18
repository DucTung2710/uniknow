// ============================================================================
// SỔ TAY CÔNG THỨC & HẰNG SỐ KHOA HỌC TOÀN DIỆN TỪ LỚP 1 ĐẾN LỚP 12
// Bao gồm: Bảng Tuần Hoàn Hóa Học, Toán Học (Lớp 1–12), Vật Lí (Lớp 6–12), Hóa Học (Lớp 8–12)
// ============================================================================

export type K12FormulaLevel = 'ALL' | 'TIEU_HOC' | 'THCS' | 'THPT';
export type K12FormulaTab = 'periodic' | 'math' | 'physics' | 'chemistry';

export interface PeriodicElementItem {
  z: number;
  sym: string;
  name: string;
  viName: string;
  m: string;
  cfg: string;
  groupLabel: string;
  valence: string;
}

export interface K12FormulaEntry {
  id: string;
  level: Exclude<K12FormulaLevel, 'ALL'>;
  gradeRange: string;
  subject: Exclude<K12FormulaTab, 'periodic'>;
  topic: string;
  title: string;
  tex: string;
  note: string;
  keywords: string[];
}

export interface PhysicsConstantEntry {
  id: string;
  symbol: string;
  name: string;
  tex: string;
  valueDisplay: string;
  gradeRange: string;
  keywords: string[];
}

export const K12_LEVEL_OPTIONS: {
  id: K12FormulaLevel;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'ALL', label: 'Tất cả (Lớp 1–12)', shortLabel: 'Tất cả 1–12' },
  { id: 'TIEU_HOC', label: 'Tiểu học (Lớp 1–5)', shortLabel: 'Tiểu học 1–5' },
  { id: 'THCS', label: 'THCS (Lớp 6–9)', shortLabel: 'THCS 6–9' },
  { id: 'THPT', label: 'THPT (Lớp 10–12)', shortLabel: 'THPT 10–12' },
];

export const PERIODIC_ELEMENTS_K12: PeriodicElementItem[] = [
  { z: 1, sym: 'H', name: 'Hydrogen', viName: 'Hiđro', m: '1.008', cfg: '1s¹', groupLabel: 'IA', valence: 'I' },
  { z: 2, sym: 'He', name: 'Helium', viName: 'Heli', m: '4.003', cfg: '1s²', groupLabel: 'VIIIA', valence: '0' },
  { z: 3, sym: 'Li', name: 'Lithium', viName: 'Liti', m: '6.94', cfg: '[He]2s¹', groupLabel: 'IA', valence: 'I' },
  { z: 4, sym: 'Be', name: 'Beryllium', viName: 'Beri', m: '9.012', cfg: '[He]2s²', groupLabel: 'IIA', valence: 'II' },
  { z: 5, sym: 'B', name: 'Boron', viName: 'Bo', m: '10.81', cfg: '[He]2s²2p¹', groupLabel: 'IIIA', valence: 'III' },
  { z: 6, sym: 'C', name: 'Carbon', viName: 'Cacbon', m: '12.01', cfg: '[He]2s²2p²', groupLabel: 'IVA', valence: 'IV, II' },
  { z: 7, sym: 'N', name: 'Nitrogen', viName: 'Nitơ', m: '14.01', cfg: '[He]2s²2p³', groupLabel: 'VA', valence: 'III, V' },
  { z: 8, sym: 'O', name: 'Oxygen', viName: 'Oxi', m: '16.00', cfg: '[He]2s²2p⁴', groupLabel: 'VIA', valence: 'II' },
  { z: 9, sym: 'F', name: 'Fluorine', viName: 'Flo', m: '19.00', cfg: '[He]2s²2p⁵', groupLabel: 'VIIA', valence: 'I' },
  { z: 10, sym: 'Ne', name: 'Neon', viName: 'Neon', m: '20.18', cfg: '[He]2s²2p⁶', groupLabel: 'VIIIA', valence: '0' },
  { z: 11, sym: 'Na', name: 'Sodium', viName: 'Natri', m: '22.99', cfg: '[Ne]3s¹', groupLabel: 'IA', valence: 'I' },
  { z: 12, sym: 'Mg', name: 'Magnesium', viName: 'Magie', m: '24.31', cfg: '[Ne]3s²', groupLabel: 'IIA', valence: 'II' },
  { z: 13, sym: 'Al', name: 'Aluminium', viName: 'Nhôm', m: '26.98', cfg: '[Ne]3s²3p¹', groupLabel: 'IIIA', valence: 'III' },
  { z: 14, sym: 'Si', name: 'Silicon', viName: 'Silic', m: '28.09', cfg: '[Ne]3s²3p²', groupLabel: 'IVA', valence: 'IV' },
  { z: 15, sym: 'P', name: 'Phosphorus', viName: 'Photpho', m: '30.97', cfg: '[Ne]3s²3p³', groupLabel: 'VA', valence: 'III, V' },
  { z: 16, sym: 'S', name: 'Sulfur', viName: 'Lưu huỳnh', m: '32.06', cfg: '[Ne]3s²3p⁴', groupLabel: 'VIA', valence: 'II, IV, VI' },
  { z: 17, sym: 'Cl', name: 'Chlorine', viName: 'Clo', m: '35.45', cfg: '[Ne]3s²3p⁵', groupLabel: 'VIIA', valence: 'I' },
  { z: 18, sym: 'Ar', name: 'Argon', viName: 'Argon', m: '39.95', cfg: '[Ne]3s²3p⁶', groupLabel: 'VIIIA', valence: '0' },
  { z: 19, sym: 'K', name: 'Potassium', viName: 'Kali', m: '39.10', cfg: '[Ar]4s¹', groupLabel: 'IA', valence: 'I' },
  { z: 20, sym: 'Ca', name: 'Calcium', viName: 'Canxi', m: '40.08', cfg: '[Ar]4s²', groupLabel: 'IIA', valence: 'II' },
  { z: 24, sym: 'Cr', name: 'Chromium', viName: 'Crom', m: '52.00', cfg: '[Ar]3d⁵4s¹', groupLabel: 'VIB', valence: 'II, III, VI' },
  { z: 25, sym: 'Mn', name: 'Manganese', viName: 'Mangan', m: '54.94', cfg: '[Ar]3d⁵4s²', groupLabel: 'VIIB', valence: 'II, IV, VII' },
  { z: 26, sym: 'Fe', name: 'Iron', viName: 'Sắt', m: '55.85', cfg: '[Ar]3d⁶4s²', groupLabel: 'VIIIB', valence: 'II, III' },
  { z: 29, sym: 'Cu', name: 'Copper', viName: 'Đồng', m: '63.55', cfg: '[Ar]3d¹⁰4s¹', groupLabel: 'IB', valence: 'I, II' },
  { z: 30, sym: 'Zn', name: 'Zinc', viName: 'Kẽm', m: '65.38', cfg: '[Ar]3d¹⁰4s²', groupLabel: 'IIB', valence: 'II' },
  { z: 35, sym: 'Br', name: 'Bromine', viName: 'Brom', m: '79.90', cfg: '[Ar]3d¹⁰4s²4p⁵', groupLabel: 'VIIA', valence: 'I' },
  { z: 47, sym: 'Ag', name: 'Silver', viName: 'Bạc', m: '107.87', cfg: '[Kr]4d¹⁰5s¹', groupLabel: 'IB', valence: 'I' },
  { z: 56, sym: 'Ba', name: 'Barium', viName: 'Bari', m: '137.33', cfg: '[Xe]6s²', groupLabel: 'IIA', valence: 'II' },
];

export const PHYSICS_CONSTANTS_K12: PhysicsConstantEntry[] = [
  {
    id: 'const_g',
    symbol: 'g',
    name: 'Gia tốc rơi tự do chuẩn',
    tex: 'g \\approx 9.81\\text{ m/s}^2 \\ (\\text{hoặc } 10\\text{ m/s}^2)',
    valueDisplay: '9.81 m/s²',
    gradeRange: 'Lớp 6–12',
    keywords: ['gia toc', 'roi tu do', 'g', 'trong luc'],
  },
  {
    id: 'const_G',
    symbol: 'G',
    name: 'Hằng số hấp dẫn vũ trụ',
    tex: 'G = 6.674 \\times 10^{-11}\\text{ N}\\cdot\\text{m}^2/\\text{kg}^2',
    valueDisplay: '6.674 × 10⁻¹¹ N·m²/kg²',
    gradeRange: 'Lớp 10–12',
    keywords: ['hap dan', 'newton', 'G', 'vu tru'],
  },
  {
    id: 'const_c',
    symbol: 'c',
    name: 'Tốc độ ánh sáng trong chân không',
    tex: 'c = 2.998 \\times 10^8\\text{ m/s} \\approx 3 \\times 10^8\\text{ m/s}',
    valueDisplay: '3 × 10⁸ m/s',
    gradeRange: 'Lớp 7–12',
    keywords: ['anh sang', 'chan khong', 'c', 'toc do'],
  },
  {
    id: 'const_e',
    symbol: 'e',
    name: 'Điện tích nguyên tố',
    tex: 'e = 1.602 \\times 10^{-19}\\text{ C}',
    valueDisplay: '1.602 × 10⁻¹⁹ C',
    gradeRange: 'Lớp 11–12',
    keywords: ['dien tich', 'nguyen to', 'electron', 'coulomb', 'e'],
  },
  {
    id: 'const_me',
    symbol: 'm_e',
    name: 'Khối lượng nghỉ của electron',
    tex: 'm_e = 9.109 \\times 10^{-31}\\text{ kg}',
    valueDisplay: '9.109 × 10⁻³¹ kg',
    gradeRange: 'Lớp 10–12',
    keywords: ['electron', 'khoi luong', 'me'],
  },
  {
    id: 'const_mp',
    symbol: 'm_p',
    name: 'Khối lượng nghỉ của proton',
    tex: 'm_p = 1.6726 \\times 10^{-27}\\text{ kg}',
    valueDisplay: '1.6726 × 10⁻²⁷ kg',
    gradeRange: 'Lớp 10–12',
    keywords: ['proton', 'khoi luong', 'hat nhan', 'mp'],
  },
  {
    id: 'const_mn',
    symbol: 'm_n',
    name: 'Khối lượng nghỉ của neutron',
    tex: 'm_n = 1.6749 \\times 10^{-27}\\text{ kg}',
    valueDisplay: '1.6749 × 10⁻²⁷ kg',
    gradeRange: 'Lớp 10–12',
    keywords: ['neutron', 'khoi luong', 'hat nhan', 'mn'],
  },
  {
    id: 'const_h',
    symbol: 'h',
    name: 'Hằng số Planck',
    tex: 'h = 6.626 \\times 10^{-34}\\text{ J}\\cdot\\text{s}',
    valueDisplay: '6.626 × 10⁻³⁴ J·s',
    gradeRange: 'Lớp 12',
    keywords: ['planck', 'luong tu', 'photon', 'h'],
  },
  {
    id: 'const_kB',
    symbol: 'k',
    name: 'Hằng số Boltzmann',
    tex: 'k = 1.38 \\times 10^{-23}\\text{ J/K}',
    valueDisplay: '1.38 × 10⁻²³ J/K',
    gradeRange: 'Lớp 12',
    keywords: ['boltzmann', 'nhiet hoc', 'dong hoc phan tu', 'k'],
  },
  {
    id: 'const_R',
    symbol: 'R',
    name: 'Hằng số khí lí tưởng',
    tex: 'R = 8.314\\text{ J/(mol}\\cdot\\text{K)} \\approx 0.082\\text{ atm}\\cdot\\text{L/(mol}\\cdot\\text{K)}',
    valueDisplay: '8.314 J/(mol·K)',
    gradeRange: 'Lớp 10–12',
    keywords: ['khi li tuong', 'clapeyron', 'R'],
  },
  {
    id: 'const_k_coulomb',
    symbol: 'k_C',
    name: 'Hằng số Coulomb (Tĩnh điện)',
    tex: 'k = \\frac{1}{4\\pi\\varepsilon_0} \\approx 9 \\times 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2',
    valueDisplay: '9 × 10⁹ N·m²/C²',
    gradeRange: 'Lớp 11–12',
    keywords: ['coulomb', 'tinh dien', 'dien tich', '9.10^9'],
  },
  {
    id: 'const_NA',
    symbol: 'N_A',
    name: 'Số Avogadro',
    tex: 'N_A = 6.022 \\times 10^{23}\\text{ mol}^{-1}',
    valueDisplay: '6.022 × 10²³ mol⁻¹',
    gradeRange: 'Lớp 8–12',
    keywords: ['avogadro', 'mol', 'phan tu', 'NA'],
  },
  {
    id: 'const_F',
    symbol: 'F',
    name: 'Hằng số Faraday',
    tex: 'F = N_A \\cdot e \\approx 96485\\text{ C/mol} \\ (\\approx 96500\\text{ C/mol})',
    valueDisplay: '96485 C/mol',
    gradeRange: 'Lớp 11–12',
    keywords: ['faraday', 'dien phan', 'F'],
  },
  {
    id: 'const_1u',
    symbol: '1u',
    name: 'Đơn vị khối lượng nguyên tử (amu)',
    tex: '1u = 1.66055 \\times 10^{-27}\\text{ kg} \\approx 931.5\\text{ MeV}/c^2',
    valueDisplay: '1.66055 × 10⁻²⁷ kg',
    gradeRange: 'Lớp 7–12',
    keywords: ['1u', 'amu', 'hat nhan', 'mev', 'khoi luong nguyen tu'],
  },
];

export const K12_FORMULAS: K12FormulaEntry[] = [
  // =========================================================================
  // TOÁN TIỂU HỌC (LỚP 1–5)
  // =========================================================================
  {
    id: 'math_elem_square_rect',
    level: 'TIEU_HOC',
    gradeRange: 'Lớp 3–5',
    subject: 'math',
    topic: 'Hình học Tiểu học',
    title: 'Chu vi & Diện tích Hình vuông, Hình chữ nhật',
    tex: 'P_{\\text{hv}} = 4a, \\ S_{\\text{hv}} = a^2 \\quad | \\quad P_{\\text{hcn}} = 2(a+b), \\ S_{\\text{hcn}} = a \\times b',
    note: 'Với a là cạnh hình vuông; a, b là chiều dài và chiều rộng hình chữ nhật (cùng đơn vị đo).',
    keywords: ['hinh vuong', 'hinh chu nhat', 'chu vi', 'dien tich', 'tieu hoc'],
  },
  {
    id: 'math_elem_tri_trap',
    level: 'TIEU_HOC',
    gradeRange: 'Lớp 4–5',
    subject: 'math',
    topic: 'Hình học Tiểu học',
    title: 'Diện tích Tam giác, Hình thang, Hình bình hành & Hình thoi',
    tex: 'S_{\\triangle} = \\frac{a \\times h}{2}, \\quad S_{\\text{thang}} = \\frac{(a+b) \\times h}{2}, \\quad S_{\\text{bh}} = a \\times h, \\quad S_{\\text{thoi}} = \\frac{d_1 \\times d_2}{2}',
    note: 'a, b là độ dài đáy; h là chiều cao tương ứng; d₁, d₂ là độ dài hai đường chéo.',
    keywords: ['tam giac', 'hinh thang', 'hinh binh hanh', 'hinh thoi', 'dien tich'],
  },
  {
    id: 'math_elem_circle',
    level: 'TIEU_HOC',
    gradeRange: 'Lớp 5',
    subject: 'math',
    topic: 'Hình học Tiểu học',
    title: 'Chu vi & Diện tích Hình tròn',
    tex: 'C = d \\times \\pi = 2r \\times \\pi, \\qquad S = r \\times r \\times \\pi \\quad (\\pi \\approx 3.14)',
    note: 'r là bán kính, d = 2r là đường kính hình tròn.',
    keywords: ['hinh tron', 'chu vi', 'dien tich', 'pi', 'ban kinh'],
  },
  {
    id: 'math_elem_motion',
    level: 'TIEU_HOC',
    gradeRange: 'Lớp 5',
    subject: 'math',
    topic: 'Toán Chuyển động đều',
    title: 'Vận tốc, Quãng đường & Thời gian (Chuyển động đều)',
    tex: 'v = \\frac{s}{t}, \\qquad s = v \\times t, \\qquad t = \\frac{s}{v}',
    note: 'Cùng chiều: t_gặp = s / (v₁ - v₂); Ngược chiều: t_gặp = s / (v₁ + v₂).',
    keywords: ['chuyen dong deu', 'van toc', 'quang duong', 'thoi gian', 'v s t'],
  },
  {
    id: 'math_elem_percent',
    level: 'TIEU_HOC',
    gradeRange: 'Lớp 5',
    subject: 'math',
    topic: 'Số học & Tỉ số',
    title: 'Tỉ số phần trăm cơ bản',
    tex: 'T = \\frac{a}{b} \\times 100\\%, \\qquad \\text{Giá trị } p\\% \\text{ của } A = A \\times \\frac{p}{100}',
    note: 'Tìm một số khi biết p% của nó là B: A = B : p × 100.',
    keywords: ['ti so phan tram', 'phan tram', '%', 'so hoc'],
  },

  // =========================================================================
  // TOÁN THCS (LỚP 6–9)
  // =========================================================================
  {
    id: 'math_thcs_7_identities',
    level: 'THCS',
    gradeRange: 'Lớp 8',
    subject: 'math',
    topic: 'Đại số THCS',
    title: '7 Hằng đẳng thức đáng nhớ',
    tex: '(a \\pm b)^2 = a^2 \\pm 2ab + b^2, \\quad a^2 - b^2 = (a-b)(a+b), \\quad (a \\pm b)^3 = a^3 \\pm 3a^2b + 3ab^2 \\pm b^3, \\quad a^3 \\pm b^3 = (a \\pm b)(a^2 \\mp ab + b^2)',
    note: 'Nền tảng rút gọn biểu thức đại số và giải phương trình từ Lớp 8 đến Lớp 12.',
    keywords: ['7 hang dang thuc', 'hang dang thuc', 'lap phuong', 'binh phuong'],
  },
  {
    id: 'math_thcs_right_triangle',
    level: 'THCS',
    gradeRange: 'Lớp 8–9',
    subject: 'math',
    topic: 'Hình học phẳng THCS',
    title: 'Định lý Pythagore & Hệ thức lượng trong tam giác vuông',
    tex: 'a^2 = b^2 + c^2, \\quad b^2 = a b\', \\quad h^2 = b\'c\', \\quad a \\cdot h = b \\cdot c, \\quad \\frac{1}{h^2} = \\frac{1}{b^2} + \\frac{1}{c^2}',
    note: 'Tam giác ABC vuông tại A, đường cao AH = h, hình chiếu BH = c\', CH = b\'.',
    keywords: ['pythagore', 'he thuc luong', 'tam giac vuong', 'duong cao'],
  },
  {
    id: 'math_thcs_quadratic_viet',
    level: 'THCS',
    gradeRange: 'Lớp 9',
    subject: 'math',
    topic: 'Phương trình & Hệ thức Vi-ét',
    title: 'Công thức nghiệm phương trình bậc 2 & Hệ thức Vi-ét',
    tex: '\\Delta = b^2 - 4ac, \\quad x_{1,2} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a} \\quad | \\quad \\begin{cases} x_1 + x_2 = -\\frac{b}{a} \\\\ x_1 x_2 = \\frac{c}{a} \\end{cases}',
    note: 'Với ax² + bx + c = 0 (a ≠ 0) và Δ ≥ 0. Delta phẩy: Δ\' = (b\')² - ac với b = 2b\'.',
    keywords: ['viet', 'phuong trinh bac 2', 'delta', 'nghiem'],
  },
  {
    id: 'math_thcs_solids',
    level: 'THCS',
    gradeRange: 'Lớp 9',
    subject: 'math',
    topic: 'Hình học không gian THCS',
    title: 'Diện tích & Thể tích Hình trụ, Hình nón, Hình cầu',
    tex: 'V_{\\text{trụ}} = \\pi R^2 h, \\quad V_{\\text{nón}} = \\frac{1}{3}\\pi R^2 h, \\quad S_{\\text{cầu}} = 4\\pi R^2, \\quad V_{\\text{cầu}} = \\frac{4}{3}\\pi R^3',
    note: 'S_xq(trụ) = 2πRh; S_xq(nón) = πRl với đường sinh l = √(R² + h²).',
    keywords: ['hinh tru', 'hinh non', 'hinh cau', 'the tich', 'dien tich xung quanh'],
  },

  // =========================================================================
  // TOÁN THPT (LỚP 10–12)
  // =========================================================================
  {
    id: 'math_thpt_triangle',
    level: 'THPT',
    gradeRange: 'Lớp 10',
    subject: 'math',
    topic: 'Hệ thức lượng THPT',
    title: 'Định lý Cosin, Định lý Sin & Công thức Heron',
    tex: 'a^2 = b^2 + c^2 - 2bc\\cos A, \\quad \\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R, \\quad S = \\sqrt{p(p-a)(p-b)(p-c)}',
    note: 'Nửa chu vi p = (a+b+c)/2; S = ½bc·sinA = abc/(4R) = pr.',
    keywords: ['cosin', 'sin', 'heron', 'dien tich tam giac', 'ban kinh'],
  },
  {
    id: 'math_thpt_trig_add_double',
    level: 'THPT',
    gradeRange: 'Lớp 11',
    subject: 'math',
    topic: 'Lượng giác THPT',
    title: 'Công thức Cộng, Nhân đôi & Hạ bậc Lượng giác',
    tex: '\\sin(a \\pm b) = \\sin a\\cos b \\pm \\cos a\\sin b, \\quad \\cos(a \\pm b) = \\cos a\\cos b \\mp \\sin a\\sin b, \\quad \\cos^2 x = \\frac{1 + \\cos 2x}{2}',
    note: 'sin(2x) = 2sinx·cosx; cos(2x) = cos²x - sin²x = 2cos²x - 1 = 1 - 2sin²x; sin²x = (1 - cos2x)/2.',
    keywords: ['luong giac', 'cong', 'nhan doi', 'ha bac', 'sin', 'cos'],
  },
  {
    id: 'math_thpt_trig_sum_prod',
    level: 'THPT',
    gradeRange: 'Lớp 11',
    subject: 'math',
    topic: 'Lượng giác THPT',
    title: 'Biến đổi Tổng thành Tích & Tích thành Tổng',
    tex: '\\cos a + \\cos b = 2\\cos\\frac{a+b}{2}\\cos\\frac{a-b}{2}, \\quad \\sin a + \\sin b = 2\\sin\\frac{a+b}{2}\\cos\\frac{a-b}{2}',
    note: 'cosa - cosb = -2sin((a+b)/2)sin((a-b)/2); sina - sinb = 2cos((a+b)/2)sin((a-b)/2).',
    keywords: ['tong thanh tich', 'tich thanh tong', 'luong giac'],
  },
  {
    id: 'math_thpt_sequences',
    level: 'THPT',
    gradeRange: 'Lớp 11',
    subject: 'math',
    topic: 'Dãy số & Cấp số',
    title: 'Cấp số cộng (CSC) & Cấp số nhân (CSN)',
    tex: 'u_n = u_1 + (n-1)d, \\ S_n = \\frac{n(u_1 + u_n)}{2} \\quad | \\quad u_n = u_1 q^{n-1}, \\ S_n = u_1\\frac{1-q^n}{1-q} \\ (q \\neq 1)',
    note: 'CSC: u_{k} = (u_{k-1} + u_{k+1})/2; CSN: u_k² = u_{k-1} · u_{k+1}.',
    keywords: ['cap so cong', 'cap so nhan', 'day so', 'csc', 'csn'],
  },
  {
    id: 'math_thpt_exp_log',
    level: 'THPT',
    gradeRange: 'Lớp 11–12',
    subject: 'math',
    topic: 'Mũ & Logarit',
    title: 'Tính chất Lũy thừa & Logarit (Đổi cơ số)',
    tex: '\\log_a(bc) = \\log_a b + \\log_a c, \\quad \\log_a b^\\alpha = \\alpha \\log_a b, \\quad \\log_a b = \\frac{\\log_c b}{\\log_c a}, \\quad a^{\\log_a b} = b',
    note: 'Điều kiện xác định: a > 0, a ≠ 1, b > 0, c > 0.',
    keywords: ['logarit', 'mu', 'luy thua', 'doi co so', 'ln', 'log'],
  },
  {
    id: 'math_thpt_deriv_int',
    level: 'THPT',
    gradeRange: 'Lớp 11–12',
    subject: 'math',
    topic: 'Giải tích (Đạo hàm & Nguyên hàm)',
    title: 'Bảng Đạo hàm & Nguyên hàm cơ bản',
    tex: '(x^n)\' = nx^{n-1}, \\ (e^x)\' = e^x, \\ (\\ln x)\' = \\frac{1}{x} \\quad | \\quad \\int x^n dx = \\frac{x^{n+1}}{n+1}+C, \\ \\int \\frac{1}{x}dx = \\ln|x|+C',
    note: '(sin x)\' = cos x; (cos x)\' = -sin x; ∫sin x dx = -cos x + C; ∫cos x dx = sin x + C; ∫e^{ax+b}dx = (1/a)e^{ax+b}+C.',
    keywords: ['dao ham', 'nguyen ham', 'tich phan', 'giai tich'],
  },
  {
    id: 'math_thpt_oxyz',
    level: 'THPT',
    gradeRange: 'Lớp 12',
    subject: 'math',
    topic: 'Hình học không gian Oxyz',
    title: 'Tích vô hướng, Khoảng cách & Phương trình Mặt phẳng, Mặt cầu Oxyz',
    tex: 'd(M,(P)) = \\frac{|Ax_0+By_0+Cz_0+D|}{\\sqrt{A^2+B^2+C^2}}, \\quad (S): (x-a)^2+(y-b)^2+(z-c)^2 = R^2',
    note: 'Tích có hướng [u, v] vuông góc cả hai vectơ u, v; thể tích tứ diện V = 1/6 |([AB, AC] · AD)|.',
    keywords: ['oxyz', 'mat phang', 'mat cau', 'khoang cach', 'tich vo huong', 'tich co huong'],
  },

  // =========================================================================
  // VẬT LÍ (LỚP 6–12)
  // =========================================================================
  {
    id: 'phys_mech_kinematics',
    level: 'THPT',
    gradeRange: 'Lớp 10',
    subject: 'physics',
    topic: 'Cơ học (Động học & Động lực học)',
    title: 'Chuyển động thẳng biến đổi đều & Định luật II Newton',
    tex: 'v = v_0 + at, \\quad s = v_0 t + \\frac{1}{2}at^2, \\quad v^2 - v_0^2 = 2as, \\quad \\vec{F} = m\\vec{a}',
    note: 'Rơi tự do: v₀ = 0, a = g ⇒ h = ½gt², v = √(2gh).',
    keywords: ['chuyen dong', 'gia toc', 'newton', 'roi tu do', 'co hoc'],
  },
  {
    id: 'phys_mech_work_energy',
    level: 'THCS',
    gradeRange: 'Lớp 8–10',
    subject: 'physics',
    topic: 'Cơ học (Công, Công suất & Năng lượng)',
    title: 'Công cơ học, Công suất, Động lượng & Bảo toàn Cơ năng',
    tex: 'A = Fs\\cos\\alpha, \\quad P = \\frac{A}{t} = Fv, \\quad \\vec{p} = m\\vec{v}, \\quad W = \\frac{1}{2}mv^2 + mgh = \\text{hằng số}',
    note: 'Khi vật chỉ chịu tác dụng của lực thế (trọng lực, lực đàn hồi), cơ năng được bảo toàn.',
    keywords: ['cong', 'cong suat', 'dong luong', 'dong nang', 'the nang', 'co nang'],
  },
  {
    id: 'phys_thermo_ideal_gas',
    level: 'THCS',
    gradeRange: 'Lớp 8–12',
    subject: 'physics',
    topic: 'Nhiệt học & Khí lí tưởng',
    title: 'Nhiệt lượng & Phương trình trạng thái Khí lí tưởng',
    tex: 'Q = mc\\Delta t, \\qquad \\frac{p_1 V_1}{T_1} = \\frac{p_2 V_2}{T_2}, \\qquad pV = nRT',
    note: 'Nhiệt độ tuyệt đối T(K) = t(°C) + 273; R = 8.314 J/(mol·K).',
    keywords: ['nhiet luong', 'nhiet dung rieng', 'khi li tuong', 'clapeyron', 'boyle', 'charles'],
  },
  {
    id: 'phys_elec_ohm_coulomb',
    level: 'THCS',
    gradeRange: 'Lớp 9–11',
    subject: 'physics',
    topic: 'Điện học',
    title: 'Định luật Ôm, Công suất điện & Định luật Coulomb',
    tex: 'I = \\frac{U}{R}, \\quad P = UI = I^2R = \\frac{U^2}{R}, \\quad F = k\\frac{|q_1 q_2|}{\\varepsilon r^2}',
    note: 'k = 9×10⁹ N·m²/C²; đoạn mạch chứa nguồn: I = E / (R_N + r).',
    keywords: ['dinh luat om', 'coulomb', 'cong suat dien', 'dien tro', 'cuong do dong dien'],
  },
  {
    id: 'phys_elec_rlc',
    level: 'THPT',
    gradeRange: 'Lớp 12',
    subject: 'physics',
    topic: 'Điện xoay chiều',
    title: 'Tổng trở mạch RLC nối tiếp & Hệ số công suất',
    tex: 'Z = \\sqrt{R^2 + (Z_L - Z_C)^2}, \\quad Z_L = \\omega L, \\quad Z_C = \\frac{1}{\\omega C}, \\quad \\cos\\varphi = \\frac{R}{Z}',
    note: 'Cộng hưởng điện khi Z_L = Z_C ⇒ ω = 1/√(LC), I_max = U/R, P_max = U²/R.',
    keywords: ['rlc', 'tong tro', 'cong huong', 'dien xoay chieu', 'cos phi'],
  },
  {
    id: 'phys_optics_quantum',
    level: 'THPT',
    gradeRange: 'Lớp 11–12',
    subject: 'physics',
    topic: 'Sóng, Quang học & Hạt nhân',
    title: 'Sóng cơ, Giao thoa Y-âng, Lượng tử & Năng lượng hạt nhân',
    tex: '\\lambda = vT = \\frac{v}{f}, \\quad i = \\frac{\\lambda D}{a}, \\quad \\varepsilon = hf = \\frac{hc}{\\lambda}, \\quad \\Delta E = \\Delta m c^2',
    note: 'i là khoảng vân giao thoa; độ hụt khối Δm = Z·m_p + (A-Z)·m_n - m_X.',
    keywords: ['song co', 'giao thoa', 'y-ang', 'luong tu', 'photon', 'hat nhan', 'einstein'],
  },

  // =========================================================================
  // HÓA HỌC (LỚP 8–12)
  // =========================================================================
  {
    id: 'chem_mol_gas',
    level: 'THCS',
    gradeRange: 'Lớp 8–12',
    subject: 'chemistry',
    topic: 'Tính toán Mol & Thể tích khí',
    title: 'Công thức tính Số mol (đkc 24.79 & đktc 22.4)',
    tex: 'n = \\frac{m}{M} = \\frac{V_{\\text{đkc}}}{24.79} = \\frac{V_{\\text{đktc}}}{22.4} = C_M \\cdot V_{dd} = \\frac{N}{N_A}',
    note: 'Theo GDPT 2018: Điều kiện chuẩn (đkc: 25°C, 1 bar) V_mol = 24.79 L/mol; Đktc (0°C, 1 atm): 22.4 L/mol.',
    keywords: ['so mol', 'dkc', 'dktc', '24.79', '22.4', 'avogadro'],
  },
  {
    id: 'chem_concentration',
    level: 'THCS',
    gradeRange: 'Lớp 8–12',
    subject: 'chemistry',
    topic: 'Nồng độ dung dịch',
    title: 'Nồng độ mol (C_M), Nồng độ phần trăm (C%) & Quy đổi',
    tex: 'C_M = \\frac{n}{V_{dd}}, \\quad C\\% = \\frac{m_{ct}}{m_{dd}} \\times 100\\%, \\quad C_M = \\frac{10 \\cdot D \\cdot C\\%}{M}',
    note: 'D là khối lượng riêng dung dịch (g/mL); m_dd = V_dd(mL) × D.',
    keywords: ['nong do mol', 'nong do phan tram', 'C%', 'CM', 'khoi luong rieng'],
  },
  {
    id: 'chem_density_yield',
    level: 'THCS',
    gradeRange: 'Lớp 8–12',
    subject: 'chemistry',
    topic: 'Tỉ khối & Hiệu suất',
    title: 'Tỉ khối chất khí & Hiệu suất phản ứng hóa học',
    tex: 'd_{A/B} = \\frac{M_A}{M_B}, \\quad d_{A/\\text{kk}} = \\frac{M_A}{29}, \\quad H = \\frac{n_{\\text{thực tế}}}{n_{\\text{lí thuyết}}} \\times 100\\%',
    note: 'Với hỗn hợp khí: M_tb = Σ(m_i) / Σ(n_i) = Σ(M_i · %V_i).',
    keywords: ['ti khoi', 'hieu suat', 'phan ung', '29', 'M trung binh'],
  },
  {
    id: 'chem_conservation_laws',
    level: 'THPT',
    gradeRange: 'Lớp 10–12',
    subject: 'chemistry',
    topic: 'Định luật Bảo toàn Hóa học',
    title: 'Bảo toàn Khối lượng, Bảo toàn Nguyên tố & Bảo toàn Electron',
    tex: '\\sum m_{\\text{trước}} = \\sum m_{\\text{sau}}, \\qquad \\sum n_{e\\text{ nhường}} = \\sum n_{e\\text{ nhận}}, \\qquad \\sum n_i z_i^{(+)} = \\sum n_j z_j^{(-)}',
    note: 'Bộ 3 định luật giải nhanh bài toán oxi hóa - khử, kim loại tác dụng HNO₃/H₂SO₄ đặc và điện phân.',
    keywords: ['bao toan khoi luong', 'bao toan electron', 'bao toan dien tich', 'oxi hoa khu'],
  },
];

function matchesKeyword(query: string, fields: string[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => f.toLowerCase().includes(q));
}

export function filterK12Formulas(params: {
  level: K12FormulaLevel;
  subject: Exclude<K12FormulaTab, 'periodic'>;
  query: string;
}): K12FormulaEntry[] {
  return K12_FORMULAS.filter((item) => {
    if (item.subject !== params.subject) return false;
    if (params.level !== 'ALL' && item.level !== params.level) return false;
    return matchesKeyword(params.query, [
      item.title,
      item.topic,
      item.note,
      item.gradeRange,
      item.tex,
      ...item.keywords,
    ]);
  });
}

export function filterPhysicsConstants(params: {
  level: K12FormulaLevel;
  query: string;
}): PhysicsConstantEntry[] {
  return PHYSICS_CONSTANTS_K12.filter((item) => {
    if (params.level === 'TIEU_HOC') return false;
    return matchesKeyword(params.query, [
      item.name,
      item.symbol,
      item.valueDisplay,
      item.gradeRange,
      ...item.keywords,
    ]);
  });
}

export function filterPeriodicElements(query: string): PeriodicElementItem[] {
  return PERIODIC_ELEMENTS_K12.filter((el) =>
    matchesKeyword(query, [el.sym, el.name, el.viName, String(el.z), el.groupLabel, el.cfg])
  );
}
