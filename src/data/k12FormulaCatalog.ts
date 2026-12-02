// Sổ tay công thức cơ bản và mở rộng; không thay thế tài liệu chương trình chính thức.
import { ADVANCED_CHEMISTRY_FORMULAS } from './advancedChemistryFormulas';
import { ADVANCED_MATH_FORMULAS } from './advancedMathFormulas';
import { ADVANCED_PHYSICS_FORMULAS } from './advancedPhysicsFormulas';
export type K12FormulaLevel = 'ALL' | 'TIEU_HOC' | 'THCS' | 'THPT';
export type K12FormulaTab = 'periodic' | 'math' | 'physics' | 'chemistry';

export interface PeriodicElementK12 {
  z: number;
  groupLabel: string;
  m: number;
  sym: string;
  viName: string;
  cfg: string;
  valence: string;
}

export interface K12FormulaItem {
  id: string;
  subject: 'math' | 'physics' | 'chemistry';
  level: Exclude<K12FormulaLevel, 'ALL'>;
  topic: string;
  title: string;
  gradeRange: string;
  tex: string;
  note: string;
}

export interface PhysicsConstantK12 {
  id: string;
  symbol: string;
  level: Exclude<K12FormulaLevel, 'ALL'>;
  name: string;
  gradeRange: string;
  tex: string;
}

export const K12_LEVEL_OPTIONS: { id: K12FormulaLevel; label: string }[] = [
  { id: 'ALL', label: 'Tất cả (Lớp 1–12)' },
  { id: 'TIEU_HOC', label: 'Tiểu học (Lớp 1–5)' },
  { id: 'THCS', label: 'THCS (Lớp 6–9)' },
  { id: 'THPT', label: 'THPT (Lớp 10–12)' },
];

export const PERIODIC_ELEMENTS_K12: PeriodicElementK12[] = [
  { z: 1, groupLabel: 'IA', m: 1, sym: 'H', viName: 'Hydrogen (Hiđro)', cfg: '1s1', valence: 'I' },
  { z: 2, groupLabel: 'VIIIA', m: 4, sym: 'He', viName: 'Helium (Heli)', cfg: '1s2', valence: '0' },
  { z: 3, groupLabel: 'IA', m: 7, sym: 'Li', viName: 'Lithium (Liti)', cfg: '[He] 2s1', valence: 'I' },
  { z: 4, groupLabel: 'IIA', m: 9, sym: 'Be', viName: 'Beryllium (Berili)', cfg: '[He] 2s2', valence: 'II' },
  { z: 5, groupLabel: 'IIIA', m: 11, sym: 'B', viName: 'Boron (Bo)', cfg: '[He] 2s2 2p1', valence: 'III' },
  { z: 6, groupLabel: 'IVA', m: 12, sym: 'C', viName: 'Carbon (Cacbon)', cfg: '[He] 2s2 2p2', valence: 'II, IV' },
  { z: 7, groupLabel: 'VA', m: 14, sym: 'N', viName: 'Nitrogen (Nitơ)', cfg: '[He] 2s2 2p3', valence: 'III, V' },
  { z: 8, groupLabel: 'VIA', m: 16, sym: 'O', viName: 'Oxygen (Oxi)', cfg: '[He] 2s2 2p4', valence: 'II' },
  { z: 9, groupLabel: 'VIIA', m: 19, sym: 'F', viName: 'Fluorine (Flo)', cfg: '[He] 2s2 2p5', valence: 'I' },
  { z: 10, groupLabel: 'VIIIA', m: 20, sym: 'Ne', viName: 'Neon', cfg: '[He] 2s2 2p6', valence: '0' },
  { z: 11, groupLabel: 'IA', m: 23, sym: 'Na', viName: 'Sodium (Natri)', cfg: '[Ne] 3s1', valence: 'I' },
  { z: 12, groupLabel: 'IIA', m: 24, sym: 'Mg', viName: 'Magnesium (Magie)', cfg: '[Ne] 3s2', valence: 'II' },
  { z: 13, groupLabel: 'IIIA', m: 27, sym: 'Al', viName: 'Aluminium (Nhôm)', cfg: '[Ne] 3s2 3p1', valence: 'III' },
  { z: 14, groupLabel: 'IVA', m: 28, sym: 'Si', viName: 'Silicon (Silic)', cfg: '[Ne] 3s2 3p2', valence: 'IV' },
  { z: 15, groupLabel: 'VA', m: 31, sym: 'P', viName: 'Phosphorus (Photpho)', cfg: '[Ne] 3s2 3p3', valence: 'III, V' },
  { z: 16, groupLabel: 'VIA', m: 32, sym: 'S', viName: 'Sulfur (Lưu huỳnh)', cfg: '[Ne] 3s2 3p4', valence: 'II, IV, VI' },
  { z: 17, groupLabel: 'VIIA', m: 35.5, sym: 'Cl', viName: 'Chlorine (Clo)', cfg: '[Ne] 3s2 3p5', valence: 'I, VII' },
  { z: 18, groupLabel: 'VIIIA', m: 40, sym: 'Ar', viName: 'Argon', cfg: '[Ne] 3s2 3p6', valence: '0' },
  { z: 19, groupLabel: 'IA', m: 39, sym: 'K', viName: 'Potassium (Kali)', cfg: '[Ar] 4s1', valence: 'I' },
  { z: 20, groupLabel: 'IIA', m: 40, sym: 'Ca', viName: 'Calcium (Canxi)', cfg: '[Ar] 4s2', valence: 'II' },
  { z: 21, groupLabel: 'IIIB', m: 45, sym: 'Sc', viName: 'Scandium (Scandi)', cfg: '[Ar] 3d1 4s2', valence: 'III' },
  { z: 22, groupLabel: 'IVB', m: 48, sym: 'Ti', viName: 'Titanium (Titan)', cfg: '[Ar] 3d2 4s2', valence: 'II, IV' },
  { z: 23, groupLabel: 'VB', m: 51, sym: 'V', viName: 'Vanadium (Vanadi)', cfg: '[Ar] 3d3 4s2', valence: 'III, V' },
  { z: 24, groupLabel: 'VIB', m: 52, sym: 'Cr', viName: 'Chromium (Crom)', cfg: '[Ar] 3d5 4s1', valence: 'II, III, VI' },
  { z: 25, groupLabel: 'VIIB', m: 55, sym: 'Mn', viName: 'Manganese (Mangan)', cfg: '[Ar] 3d5 4s2', valence: 'II, IV, VII' },
  { z: 26, groupLabel: 'VIIIB', m: 56, sym: 'Fe', viName: 'Iron (Sắt)', cfg: '[Ar] 3d6 4s2', valence: 'II, III' },
  { z: 27, groupLabel: 'VIIIB', m: 59, sym: 'Co', viName: 'Cobalt (Coban)', cfg: '[Ar] 3d7 4s2', valence: 'II, III' },
  { z: 28, groupLabel: 'VIIIB', m: 59, sym: 'Ni', viName: 'Nickel (Niken)', cfg: '[Ar] 3d8 4s2', valence: 'II' },
  { z: 29, groupLabel: 'IB', m: 64, sym: 'Cu', viName: 'Copper (Đồng)', cfg: '[Ar] 3d10 4s1', valence: 'I, II' },
  { z: 30, groupLabel: 'IIB', m: 65, sym: 'Zn', viName: 'Zinc (Kẽm)', cfg: '[Ar] 3d10 4s2', valence: 'II' },
  { z: 35, groupLabel: 'VIIA', m: 80, sym: 'Br', viName: 'Bromine (Brom)', cfg: '[Ar] 3d10 4s2 4p5', valence: 'I, V' },
  { z: 47, groupLabel: 'IB', m: 108, sym: 'Ag', viName: 'Silver (Bạc)', cfg: '[Kr] 4d10 5s1', valence: 'I' },
  { z: 53, groupLabel: 'VIIA', m: 127, sym: 'I', viName: 'Iodine (Iot)', cfg: '[Kr] 4d10 5s2 5p5', valence: 'I, VII' },
  { z: 56, groupLabel: 'IIA', m: 137, sym: 'Ba', viName: 'Barium (Bari)', cfg: '[Xe] 6s2', valence: 'II' },
  { z: 78, groupLabel: 'VIIIB', m: 195, sym: 'Pt', viName: 'Platinum (Platin)', cfg: '[Xe] 4f14 5d9 6s1', valence: 'II, IV' },
  { z: 79, groupLabel: 'IB', m: 197, sym: 'Au', viName: 'Gold (Vàng)', cfg: '[Xe] 4f14 5d10 6s1', valence: 'I, III' },
  { z: 80, groupLabel: 'IIB', m: 201, sym: 'Hg', viName: 'Mercury (Thủy ngân)', cfg: '[Xe] 4f14 5d10 6s2', valence: 'I, II' },
  { z: 82, groupLabel: 'IVA', m: 207, sym: 'Pb', viName: 'Lead (Chì)', cfg: '[Xe] 4f14 5d10 6s2 6p2', valence: 'II, IV' },
];

export const K12_FORMULAS: K12FormulaItem[] = [
  ...ADVANCED_MATH_FORMULAS,
  ...ADVANCED_PHYSICS_FORMULAS,
  ...ADVANCED_CHEMISTRY_FORMULAS,
  // TIỂU HỌC (LỚP 1–5) — TOÁN HỌC
  {
    id: 'math_elem_square',
    subject: 'math',
    level: 'TIEU_HOC',
    topic: 'Hình học cơ bản',
    title: 'Chu vi và Diện tích hình vuông',
    gradeRange: 'Lớp 3–5',
    tex: 'P = 4a,\\; S = a \\cdot a = a^2',
    note: 'Với $a$ là độ dài cạnh hình vuông (cùng đơn vị đo).',
  },
  {
    id: 'math_elem_rect',
    subject: 'math',
    level: 'TIEU_HOC',
    topic: 'Hình học cơ bản',
    title: 'Chu vi và Diện tích hình chữ nhật',
    gradeRange: 'Lớp 3–5',
    tex: 'P = (a + b) \\cdot 2,\\; S = a \\cdot b',
    note: 'Với $a$ là chiều dài và $b$ là chiều rộng cùng đơn vị đo.',
  },
  {
    id: 'math_elem_tri',
    subject: 'math',
    level: 'TIEU_HOC',
    topic: 'Hình học phẳng',
    title: 'Diện tích hình tam giác',
    gradeRange: 'Lớp 5',
    tex: 'S = \\frac{a \\cdot h}{2}',
    note: 'Với $a$ là độ dài đáy và $h$ là chiều cao tương ứng.',
  },
  {
    id: 'math_elem_trap',
    subject: 'math',
    level: 'TIEU_HOC',
    topic: 'Hình học phẳng',
    title: 'Diện tích hình thang',
    gradeRange: 'Lớp 5',
    tex: 'S = \\frac{(a + b) \\cdot h}{2}',
    note: 'Tổng độ dài hai đáy $a, b$ nhân chiều cao $h$ rồi chia cho $2$.',
  },
  {
    id: 'math_elem_circle',
    subject: 'math',
    level: 'TIEU_HOC',
    topic: 'Hình tròn',
    title: 'Chu vi và Diện tích hình tròn',
    gradeRange: 'Lớp 5',
    tex: 'C = 2\\pi r = \\pi d,\\; S = \\pi r^2',
    note: 'Với $\\pi \\approx 3{,}14$, $r$ là bán kính và $d = 2r$ là đường kính.',
  },
  {
    id: 'math_elem_motion',
    subject: 'math',
    level: 'TIEU_HOC',
    topic: 'Toán chuyển động',
    title: 'Vận tốc, Quãng đường, Thời gian',
    gradeRange: 'Lớp 5',
    tex: 'v = \\frac{s}{t},\\; s = v \\cdot t,\\; t = \\frac{s}{v}',
    note: 'Quy đổi thống nhất đơn vị trước khi tính ($1\\text{ giờ} = 60\\text{ phút}$).',
  },

  // THCS (LỚP 6–9) — TOÁN HỌC
  {
    id: 'math_thcs_identities',
    subject: 'math',
    level: 'THCS',
    topic: 'Đại số 8',
    title: 'Hằng đẳng thức đáng nhớ',
    gradeRange: 'Lớp 8–9',
    tex: '(a \\pm b)^2 = a^2 \\pm 2ab + b^2,\\; a^2 - b^2 = (a - b)(a + b)',
    note: 'Nền tảng phân tích đa thức thành nhân tử và rút gọn biểu thức.',
  },
  {
    id: 'math_thcs_pythagore',
    subject: 'math',
    level: 'THCS',
    topic: 'Hình học 8–9',
    title: 'Định lí Pythagore',
    gradeRange: 'Lớp 8–9',
    tex: 'a^2 + b^2 = c^2',
    note: 'Trong tam giác vuông, bình phương cạnh huyền $c$ bằng tổng bình phương hai cạnh góc vuông $a, b$.',
  },
  {
    id: 'math_thcs_quadratic',
    subject: 'math',
    level: 'THCS',
    topic: 'Phương trình bậc hai',
    title: 'Công thức nghiệm phương trình bậc hai',
    gradeRange: 'Lớp 9',
    tex: '\\Delta = b^2 - 4ac,\\; x_{1,2} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}',
    note: 'Áp dụng cho $ax^2 + bx + c = 0$ ($a \\neq 0$) khi $\\Delta \\ge 0$.',
  },
  {
    id: 'math_thcs_viet',
    subject: 'math',
    level: 'THCS',
    topic: 'Phương trình bậc hai',
    title: 'Hệ thức Vi-ét',
    gradeRange: 'Lớp 9–10',
    tex: 'x_1 + x_2 = -\\frac{b}{a},\\; x_1 \\cdot x_2 = \\frac{c}{a}',
    note: 'Tổng và tích hai nghiệm của phương trình bậc hai khi $\\Delta \\ge 0$.',
  },
  {
    id: 'math_thcs_trig',
    subject: 'math',
    level: 'THCS',
    topic: 'Hệ thức lượng giác',
    title: 'Hệ thức lượng giác cơ bản',
    gradeRange: 'Lớp 9–10',
    tex: '\\sin^2\\alpha + \\cos^2\\alpha = 1,\\; \\tan\\alpha = \\frac{\\sin\\alpha}{\\cos\\alpha}',
    note: 'Với góc $\\alpha$ thỏa mãn $\\cos\\alpha \\neq 0$.',
  },
  {
    id: 'math_thcs_cone_cyl',
    subject: 'math',
    level: 'THCS',
    topic: 'Hình học không gian',
    title: 'Thể tích hình trụ và hình nón',
    gradeRange: 'Lớp 9–12',
    tex: 'V_{\\text{trụ}} = \\pi r^2 h,\\; V_{\\text{nón}} = \\frac{1}{3}\\pi r^2 h',
    note: 'Với $r$ là bán kính đáy và $h$ là chiều cao.',
  },
  {
    id: 'math_thcs_sphere',
    subject: 'math',
    level: 'THCS',
    topic: 'Hình học không gian',
    title: 'Diện tích và Thể tích mặt cầu',
    gradeRange: 'Lớp 9–12',
    tex: 'S = 4\\pi R^2,\\; V = \\frac{4}{3}\\pi R^3',
    note: 'Với $R$ là bán kính mặt cầu.',
  },

  // THPT (LỚP 10–12) — TOÁN HỌC
  {
    id: 'math_parabola',
    subject: 'math',
    level: 'THPT',
    topic: 'Đại số 10',
    title: 'Đỉnh Parabol',
    gradeRange: 'Lớp 10',
    tex: 'x_I = -\\frac{b}{2a},\\; y_I = -\\frac{\\Delta}{4a}',
    note: 'Tọa độ đỉnh của đồ thị hàm số $y = ax^2 + bx + c$ ($a \\neq 0$).',
  },
  {
    id: 'math_thpt_heron',
    subject: 'math',
    level: 'THPT',
    topic: 'Hệ thức lượng tam giác',
    title: 'Công thức Heron tính diện tích tam giác',
    gradeRange: 'Lớp 10',
    tex: 'S = \\sqrt{p(p - a)(p - b)(p - c)},\\; p = \\frac{a + b + c}{2}',
    note: 'Tính nhanh diện tích tam giác khi biết độ dài $3$ cạnh $a, b, c$ ($p$ là nửa chu vi).',
  },
  {
    id: 'math_thpt_cosine',
    subject: 'math',
    level: 'THPT',
    topic: 'Hệ thức lượng tam giác',
    title: 'Định lí Côsin và Định lí Sin',
    gradeRange: 'Lớp 10',
    tex: 'a^2 = b^2 + c^2 - 2bc\\cos A,\\; \\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R',
    note: 'Với $R$ là bán kính đường tròn ngoại tiếp tam giác $ABC$.',
  },
  {
    id: 'math_thpt_seq',
    subject: 'math',
    level: 'THPT',
    topic: 'Dãy số 11',
    title: 'Cấp số cộng và Cấp số nhân',
    gradeRange: 'Lớp 11',
    tex: 'u_n = u_1 + (n - 1)d,\\; v_n = v_1 \\cdot q^{n - 1}',
    note: 'Tổng $n$ số hạng đầu: $S_n = \\frac{n(u_1 + u_n)}{2}$ (CSC) và $v_1\\frac{1 - q^n}{1 - q}$ (CSN, $q \\neq 1$).',
  },
  {
    id: 'math_thpt_comb',
    subject: 'math',
    level: 'THPT',
    topic: 'Tổ hợp 10',
    title: 'Hoán vị, Chỉnh hợp và Tổ hợp',
    gradeRange: 'Lớp 10–12',
    tex: 'P_n = n!,\\; A_n^k = \\frac{n!}{(n - k)!},\\; C_n^k = \\frac{n!}{k!(n - k)!}',
    note: 'Chỉnh hợp xét thứ tự, tổ hợp không xét thứ tự ($0 \\le k \\le n$).',
  },
  {
    id: 'math_thpt_log',
    subject: 'math',
    level: 'THPT',
    topic: 'Mũ & Logarit 11',
    title: 'Quy tắc Logarit và Lũy thừa',
    gradeRange: 'Lớp 11–12',
    tex: '\\log_a(bc) = \\log_a b + \\log_a c,\\; \\log_a b^\\alpha = \\alpha\\log_a b,\\; \\log_a b = \\frac{\\ln b}{\\ln a}',
    note: 'Điều kiện xác định: $0 < a \\neq 1$ và $b, c > 0$.',
  },
  {
    id: 'math_thpt_deriv',
    subject: 'math',
    level: 'THPT',
    topic: 'Giải tích 11',
    title: 'Đạo hàm hàm số cơ bản',
    gradeRange: 'Lớp 11–12',
    tex: "(x^n)' = n x^{n - 1},\\; (\\sin x)' = \\cos x,\\; (e^x)' = e^x,\\; (\\ln x)' = \\frac{1}{x}",
    note: 'Quy tắc hàm hợp: $(f(u))\' = f\'(u) \\cdot u\'$.',
  },
  {
    id: 'math_thpt_integral',
    subject: 'math',
    level: 'THPT',
    topic: 'Tích phân 12',
    title: 'Công thức Newton – Leibniz',
    gradeRange: 'Lớp 12',
    tex: '\\int_a^b f(x)\\,dx = F(b) - F(a)',
    note: 'Với $F(x)$ là một nguyên hàm của $f(x)$ liên tục trên $[a; b]$.',
  },
  {
    id: 'math_thpt_oxyz',
    subject: 'math',
    level: 'THPT',
    topic: 'Hình học Oxyz 12',
    title: 'Khoảng cách từ điểm đến mặt phẳng',
    gradeRange: 'Lớp 12',
    tex: 'd(M, (P)) = \\frac{|Ax_0 + By_0 + Cz_0 + D|}{\\sqrt{A^2 + B^2 + C^2}}',
    note: 'Với $M(x_0; y_0; z_0)$ và $(P): Ax + By + Cz + D = 0$.',
  },
  {
    id: 'math_thpt_prob',
    subject: 'math',
    level: 'THPT',
    topic: 'Xác suất 12',
    title: 'Xác suất có điều kiện',
    gradeRange: 'Lớp 12',
    tex: 'P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}',
    note: 'Xác suất xảy ra biến cố $A$ khi biết biến cố $B$ đã xảy ra ($P(B) > 0$).',
  },

  // VẬT LÍ (LỚP 6–12)
  {
    id: 'phys_thcs_ohm',
    subject: 'physics',
    level: 'THCS',
    topic: 'Điện học',
    title: 'Định luật Ôm và Công suất điện',
    gradeRange: 'Lớp 9–11',
    tex: 'I = \\frac{U}{R},\\; P = U I = I^2 R = \\frac{U^2}{R}',
    note: 'Nhiệt lượng tỏa ra trên điện trở $R$: $Q = I^2 R t$.',
  },
  {
    id: 'phys_thcs_energy',
    subject: 'physics',
    level: 'THCS',
    topic: 'Cơ năng',
    title: 'Công, Động năng và Thế năng',
    gradeRange: 'Lớp 8–10',
    tex: 'A = F s \\cos\\alpha,\\; W_d = \\frac{1}{2}m v^2,\\; W_t = m g h',
    note: 'Trong trọng trường chỉ có trọng lực tác dụng, cơ năng $W = W_d + W_t$ bảo toàn.',
  },
  {
    id: 'phys_kinematics',
    subject: 'physics',
    level: 'THPT',
    topic: 'Động học',
    title: 'Chuyển động thẳng biến đổi đều',
    gradeRange: 'Lớp 10',
    tex: 'v = v_0 + at,\\; d = v_0 t + \\frac{1}{2}at^2,\\; v^2 - v_0^2 = 2ad',
    note: 'Nhanh dần đều khi $a \\cdot v_0 > 0$, chậm dần đều khi $a \\cdot v_0 < 0$.',
  },
  {
    id: 'phys_newton2',
    subject: 'physics',
    level: 'THPT',
    topic: 'Động lực học',
    title: 'Định luật II Newton',
    gradeRange: 'Lớp 10',
    tex: '\\vec{F} = m\\vec{a}',
    note: 'Gia tốc cùng hướng với hợp lực tác dụng lên vật.',
  },
  {
    id: 'phys_shm',
    subject: 'physics',
    level: 'THPT',
    topic: 'Dao động cơ',
    title: 'Phương trình Dao động điều hòa',
    gradeRange: 'Lớp 11',
    tex: 'x = A\\cos(\\omega t + \\varphi),\\; v_{\\max} = \\omega A,\\; a = -\\omega^2 x',
    note: 'Hệ thức độc lập thời gian: $A^2 = x^2 + \\frac{v^2}{\\omega^2}$.',
  },
  {
    id: 'phys_wave',
    subject: 'physics',
    level: 'THPT',
    topic: 'Sóng cơ & Ánh sáng',
    title: 'Bước sóng và Khoảng vân giao thoa',
    gradeRange: 'Lớp 11',
    tex: '\\lambda = v T = \\frac{v}{f},\\; i = \\frac{\\lambda D}{a}',
    note: 'Thí nghiệm Y-âng: vân sáng bậc $k$ tại $x_s = k i$.',
  },
  {
    id: 'phys_ideal_gas',
    subject: 'physics',
    level: 'THPT',
    topic: 'Nhiệt học 12',
    title: 'Phương trình khí lí tưởng (Clapeyron)',
    gradeRange: 'Lớp 12',
    tex: 'p V = n R T',
    note: 'Nhiệt độ tuyệt đối $T(\\text{K}) = t(^\\circ\\text{C}) + 273$.',
  },
  {
    id: 'phys_photon',
    subject: 'physics',
    level: 'THPT',
    topic: 'Vật lí hạt nhân & Lượng tử',
    title: 'Năng lượng photon và Hệ thức Einstein',
    gradeRange: 'Lớp 12',
    tex: '\\varepsilon = h f = \\frac{h c}{\\lambda},\\; E = m c^2',
    note: 'Năng lượng liên kết hạt nhân $E_{lk} = \\Delta m c^2$ (Lớp 12 lõi); lượng tử ánh sáng $\\varepsilon = hf$ thuộc Chuyên đề học tập Vật lí 12.',
  },

  // HÓA HỌC (LỚP 8–12)
  {
    id: 'chem_mol',
    subject: 'chemistry',
    level: 'THCS',
    topic: 'Mol & Tỉ khối',
    title: 'Số mol chất theo khối lượng',
    gradeRange: 'Lớp 8–12',
    tex: 'n = \\frac{m}{M}',
    note: 'Liên hệ giữa khối lượng chất (g) và khối lượng mol (g/mol).',
  },
  {
    id: 'chem_gas_dkc',
    subject: 'chemistry',
    level: 'THCS',
    topic: 'Chất khí ở đkc',
    title: 'Thể tích mol khí ở điều kiện chuẩn',
    gradeRange: 'Lớp 8–12',
    tex: 'n = \\frac{V}{24{,}79} \\iff V = 24{,}79 \\cdot n',
    note: 'Theo GDPT 2018: ở điều kiện chuẩn ($25^\\circ\\text{C}$, $1\\text{ bar}$), $1\\text{ mol}$ khí chiếm $24.79\\text{ lít}$.',
  },
  {
    id: 'chem_cm',
    subject: 'chemistry',
    level: 'THCS',
    topic: 'Dung dịch',
    title: 'Nồng độ mol dung dịch',
    gradeRange: 'Lớp 8–12',
    tex: 'C_M = \\frac{n}{V_{\\text{dd}}}',
    note: 'Với $n$ tính bằng mol và thể tích dung dịch $V_{\\text{dd}}$ tính bằng lít.',
  },
  {
    id: 'chem_cpercent',
    subject: 'chemistry',
    level: 'THCS',
    topic: 'Dung dịch',
    title: 'Nồng độ phần trăm và Khối lượng riêng',
    gradeRange: 'Lớp 8–12',
    tex: 'C\\% = \\frac{m_{ct}}{m_{\\text{dd}}} \\cdot 100\\%,\\; D = \\frac{m}{V}',
    note: 'Liên hệ giữa $C_M$ và $C\\%$: $C_M = \\frac{10 \\cdot D \\cdot C\\%}{M}$.',
  },
  {
    id: 'chem_ph',
    subject: 'chemistry',
    level: 'THPT',
    topic: 'Cân bằng trong dung dịch',
    title: 'Độ pH của dung dịch',
    gradeRange: 'Lớp 11–12',
    tex: '\\text{pH} = -\\log[\\text{H}^+],\\; [\\text{H}^+][\\text{OH}^-] = 10^{-14}',
    note: 'Ở $25^\\circ\\text{C}$: $\\text{pH} < 7$ là môi trường axit, $\\text{pH} > 7$ là môi trường kiềm.',
  },
  {
    id: 'chem_faraday',
    subject: 'chemistry',
    level: 'THPT',
    topic: 'Điện hóa học',
    title: 'Định luật Faraday điện phân',
    gradeRange: 'Lớp 12',
    tex: 'm = \\frac{A I t}{n F}',
    note: 'Với $F = 96485\\text{ C/mol}$, $n$ là số electron trao đổi của $1$ nguyên tử/ion.',
  },
];

export const PHYSICS_CONSTANTS_K12: PhysicsConstantK12[] = [
  { id: 'c_c', symbol: 'c', level: 'THPT', name: 'Tốc độ ánh sáng trong chân không', gradeRange: 'Lớp 10–12', tex: 'c \\approx 3 \\cdot 10^8\\,\\text{m/s}' },
  { id: 'c_g', symbol: 'g', level: 'THPT', name: 'Gia tốc trọng trường', gradeRange: 'Lớp 10–12', tex: 'g \\approx 9{,}8\\,\\text{m/s}^2' },
  { id: 'c_G', symbol: 'G', level: 'THPT', name: 'Hằng số hấp dẫn', gradeRange: 'Lớp 10–12', tex: 'G \\approx 6{,}67 \\cdot 10^{-11}\\,\\text{N}\\cdot\\text{m}^2/\\text{kg}^2' },
  { id: 'c_k', symbol: 'k', level: 'THPT', name: 'Hằng số Coulomb', gradeRange: 'Lớp 11–12', tex: 'k \\approx 9 \\cdot 10^9\\,\\text{N}\\cdot\\text{m}^2/\\text{C}^2' },
  { id: 'c_e', symbol: 'e', level: 'THPT', name: 'Điện tích nguyên tố', gradeRange: 'Lớp 10–12', tex: 'e \\approx 1{,}6 \\cdot 10^{-19}\\,\\text{C}' },
  { id: 'c_me', symbol: 'm_e', level: 'THPT', name: 'Khối lượng electron', gradeRange: 'Lớp 10–12', tex: 'm_e \\approx 9{,}11 \\cdot 10^{-31}\\,\\text{kg}' },
  { id: 'c_mp', symbol: 'm_p', level: 'THPT', name: 'Khối lượng proton', gradeRange: 'Lớp 10–12', tex: 'm_p \\approx 1{,}673 \\cdot 10^{-27}\\,\\text{kg}' },
  { id: 'c_mn', symbol: 'm_n', level: 'THPT', name: 'Khối lượng nơtron', gradeRange: 'Lớp 10–12', tex: 'm_n \\approx 1{,}675 \\cdot 10^{-27}\\,\\text{kg}' },
  { id: 'c_u', symbol: '1u', level: 'THPT', name: 'Đơn vị khối lượng nguyên tử', gradeRange: 'Lớp 10–12', tex: '1u \\approx 1{,}6605 \\cdot 10^{-27}\\,\\text{kg} \\approx 931{,}5\\,\\text{MeV}/c^2' },
  { id: 'c_na', symbol: 'N_A', level: 'THCS', name: 'Hằng số Avogadro', gradeRange: 'Lớp 8–12', tex: 'N_A \\approx 6{,}022 \\cdot 10^{23}\\,\\text{mol}^{-1}' },
  { id: 'c_R', symbol: 'R', level: 'THPT', name: 'Hằng số khí lí tưởng', gradeRange: 'Lớp 11–12', tex: 'R \\approx 8{,}31\\,\\text{J}/(\\text{mol}\\cdot\\text{K})' },
  { id: 'c_kb', symbol: 'k_B', level: 'THPT', name: 'Hằng số Boltzmann', gradeRange: 'Lớp 12', tex: 'k_B \\approx 1{,}38 \\cdot 10^{-23}\\,\\text{J/K}' },
  { id: 'c_h', symbol: 'h', level: 'THPT', name: 'Hằng số Planck', gradeRange: 'Lớp 12', tex: 'h \\approx 6{,}626 \\cdot 10^{-34}\\,\\text{J}\\cdot\\text{s}' },
  { id: 'c_eps0', symbol: '\\varepsilon_0', level: 'THPT', name: 'Hằng số điện môi chân không', gradeRange: 'Lớp 11–12', tex: '\\varepsilon_0 \\approx 8{,}85 \\cdot 10^{-12}\\,\\text{F/m}' },
  { id: 'c_F', symbol: 'F', level: 'THPT', name: 'Hằng số Faraday', gradeRange: 'Lớp 12', tex: 'F \\approx 96485\\,\\text{C/mol}' },
];

const foldVi = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

const hasText = (q: string, ...fields: string[]) => {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const foldedNeedle = foldVi(needle);
  return fields.some((f) => {
    const lower = f.toLowerCase();
    return lower.includes(needle) || foldVi(lower).includes(foldedNeedle);
  });
};

export function isAdvancedK12Formula(formula: K12FormulaItem): boolean {
  return formula.id.includes('_adv_') || foldVi(formula.gradeRange).includes('nang cao');
}

export function filterPeriodicElements(query: string) {
  return PERIODIC_ELEMENTS_K12.filter((e) => hasText(query, e.sym, e.viName, String(e.z), e.groupLabel));
}

export function filterK12Formulas(params: {
  level: K12FormulaLevel;
  subject: string;
  query: string;
  scope?: 'ALL' | 'BASIC' | 'ADVANCED';
  topic?: string;
}) {
  return K12_FORMULAS.filter(
    (f) =>
      f.subject === params.subject &&
      (params.level === 'ALL' || f.level === params.level) &&
      (!params.scope ||
        params.scope === 'ALL' ||
        (params.scope === 'ADVANCED' ? isAdvancedK12Formula(f) : !isAdvancedK12Formula(f))) &&
      (!params.topic || params.topic === 'ALL' || f.topic === params.topic) &&
      hasText(params.query, f.topic, f.title, f.note, f.gradeRange)
  );
}

export function filterPhysicsConstants(params: { level: K12FormulaLevel; query: string }) {
  return PHYSICS_CONSTANTS_K12.filter(
    (c) => (params.level === 'ALL' || c.level === params.level) && hasText(params.query, c.name, c.symbol, c.gradeRange)
  );
}
