import type { FlashcardItem, Subject } from '../types';

export interface SubjectCurriculumTemplate {
  description: string;
  chapters: Subject['chapters'];
}

const ch = (
  number: number,
  title: string,
  formulas: { title: string; latex: string; note: string }[]
): Subject['chapters'][number] => ({
  number,
  title,
  progress: 0,
  formulas,
});

export const GDPT2018_SUBJECT_CURRICULUM: Record<string, SubjectCurriculumTemplate> = {
  // ============================================================================
  // KHỐI 10 (GDPT 2018)
  // ============================================================================
  math10: {
    description: 'Toán 10 (GDPT 2018): Mệnh đề–Tập hợp, BPT bậc nhất hai ẩn, Hệ thức lượng tam giác, Vectơ, Thống kê, Hàm số bậc hai, Phương pháp tọa độ Oxy, Đại số tổ hợp và Xác suất cổ điển.',
    chapters: [
      ch(1, 'Chương I. Mệnh đề và Tập hợp', [
        { title: 'Các phép toán trên tập hợp', latex: 'A \\cup B,\\; A \\cap B,\\; A \\setminus B,\\; C_E A = E \\setminus A', note: 'Hợp, giao, hiệu hai tập hợp và phần bù trong tập mẹ E.' },
      ]),
      ch(2, 'Chương II. Bất phương trình và Hệ BPT bậc nhất hai ẩn', [
        { title: 'Bất phương trình bậc nhất hai ẩn', latex: 'ax + by < c\\; (a^2 + b^2 \\neq 0)', note: 'Miền nghiệm là nửa mặt phẳng bờ là đường thẳng ax + by = c.' },
      ]),
      ch(3, 'Chương III. Hệ thức lượng trong tam giác', [
        { title: 'Định lí Côsin và Định lí Sin', latex: 'a^2 = b^2 + c^2 - 2bc\\cos A,\\; \\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R', note: 'Tính cạnh, góc và bán kính đường tròn ngoại tiếp tam giác.' },
        { title: 'Công thức Heron', latex: 'S = \\sqrt{p(p - a)(p - b)(p - c)},\\; p = \\frac{a + b + c}{2}', note: 'Diện tích tam giác theo 3 cạnh và nửa chu vi p.' },
      ]),
      ch(4, 'Chương IV. Vectơ', [
        { title: 'Tích vô hướng của hai vectơ', latex: '\\vec{a} \\cdot \\vec{b} = |\\vec{a}||\\vec{b}|\\cos(\\vec{a}, \\vec{b}) = x_1x_2 + y_1y_2', note: 'Hai vectơ vuông góc khi và chỉ khi tích vô hướng bằng 0.' },
      ]),
      ch(5, 'Chương V. Các số đặc trưng của mẫu số liệu không ghép nhóm', [
        { title: 'Phương sai và Độ lệch chuẩn', latex: 's^2 = \\frac{1}{n}\\sum_{i=1}^n (x_i - \\bar{x})^2,\\; s = \\sqrt{s^2}', note: 'Đo mức độ phân tán của mẫu số liệu quanh số trung bình.' },
      ]),
      ch(6, 'Chương VI. Hàm số, Đồ thị và Ứng dụng', [
        { title: 'Đỉnh và Trục đối xứng Parabol', latex: 'y = ax^2 + bx + c\\; (a \\neq 0),\\; x_I = -\\frac{b}{2a},\\; y_I = f(x_I)', note: 'Xét dấu tam thức bậc hai theo hệ số a và biệt thức Δ = b² - 4ac.' },
      ]),
      ch(7, 'Chương VII. Phương pháp tọa độ trong mặt phẳng', [
        { title: 'Khoảng cách và Đường tròn Oxy', latex: 'd(M, \\Delta) = \\frac{|ax_0 + by_0 + c|}{\\sqrt{a^2 + b^2}},\\; (x - a)^2 + (y - b)^2 = R^2', note: 'Phương trình đường thẳng, đường tròn và ba đường Conic (Elip, Hypebol, Parabol).' },
      ]),
      ch(8, 'Chương VIII. Đại số tổ hợp', [
        { title: 'Hoán vị, Chỉnh hợp, Tổ hợp', latex: 'P_n = n!,\\; A_n^k = \\frac{n!}{(n - k)!},\\; C_n^k = \\frac{n!}{k!(n - k)!}', note: 'Khai triển nhị thức Newton (a + b)^n với n = 4, 5.' },
      ]),
      ch(9, 'Chương IX. Tính xác suất theo định nghĩa cổ điển', [
        { title: 'Xác suất cổ điển của biến cố A', latex: 'P(A) = \\frac{n(A)}{n(\\Omega)},\\; P(\\overline{A}) = 1 - P(A)', note: 'Với Ω là không gian mẫu đồng khả năng.' },
      ]),
    ],
  },
  phys10: {
    description: 'Vật Lí 10 (GDPT 2018): Mở đầu & Sai số, Động học, Động lực học Newton, Năng lượng–Công–Công suất, Động lượng, Chuyển động tròn và Biến dạng vật rắn.',
    chapters: [
      ch(1, 'Chương I. Mở đầu và Sai số phép đo', [
        { title: 'Sai số tuyệt đối và tỉ đối', latex: '\\Delta A = \\overline{\\Delta A} + \\Delta A_{\\text{dc}},\\; \\delta A = \\frac{\\Delta A}{\\overline{A}} \\cdot 100\\%', note: 'Phân biệt sai số hệ thống và sai số ngẫu nhiên.' },
      ]),
      ch(2, 'Chương II. Động học', [
        { title: 'Chuyển động thẳng biến đổi đều', latex: 'v = v_0 + at,\\; d = v_0 t + \\frac{1}{2}at^2,\\; v^2 - v_0^2 = 2ad', note: 'Rơi tự do có gia tốc g ≈ 9,8 m/s²; chuyển động ném ngang/xiên.' },
      ]),
      ch(3, 'Chương III. Động lực học', [
        { title: 'Định luật II Newton & Ma sát', latex: '\\vec{F} = m\\vec{a},\\; F_{\\text{ms}} = \\mu N,\\; M = F \\cdot d', note: 'Moment lực M và quy tắc cân bằng của vật rắn.' },
      ]),
      ch(4, 'Chương IV. Năng lượng, Công, Công suất', [
        { title: 'Công, Động năng, Thế năng & Cơ năng', latex: 'A = F s \\cos\\alpha,\\; W_{\\text{d}} = \\frac{1}{2}mv^2,\\; W_{\\text{t}} = mgh', note: 'Định luật bảo toàn cơ năng khi chỉ có lực thế sinh công.' },
      ]),
      ch(5, 'Chương V. Động lượng', [
        { title: 'Động lượng và Xung lượng', latex: '\\vec{p} = m\\vec{v},\\; \\vec{F}\\Delta t = \\Delta\\vec{p}', note: 'Hệ cô lập có tổng động lượng bảo toàn trong va chạm đàn hồi và va chạm mềm.' },
      ]),
      ch(6, 'Chương VI. Chuyển động tròn', [
        { title: 'Tốc độ góc và Gia tốc hướng tâm', latex: 'v = \\omega r,\\; a_{\\text{ht}} = \\frac{v^2}{r} = \\omega^2 r,\\; F_{\\text{ht}} = m\\omega^2 r', note: 'Chu kì T = 2π/ω và tần số f = 1/T.' },
      ]),
      ch(7, 'Chương VII. Biến dạng của vật rắn và Áp suất chất lỏng', [
        { title: 'Định luật Hooke & Áp suất chất lỏng', latex: 'F_{\\text{dh}} = k|\\Delta l|,\\; p = p_0 + \\rho g h', note: 'Khối lượng riêng ρ = m/V và lực đàn hồi của lò xo.' },
      ]),
    ],
  },
  chem10: {
    description: 'Hóa Học 10 (GDPT 2018 · Danh pháp IUPAC): Cấu tạo nguyên tử, Bảng tuần hoàn, Liên kết hóa học, Phản ứng oxi hóa – khử, Năng lượng hóa học, Tốc độ phản ứng và Nguyên tố Halogen.',
    chapters: [
      ch(1, 'Chương 1. Cấu tạo nguyên tử', [
        { title: 'Số khối và Nguyên tử khối trung bình', latex: 'A = Z + N,\\; \\overline{A} = \\frac{a_1 A_1 + a_2 A_2}{100}', note: 'Các phân lớp orbital nguyên tử (AO) s, p, d, f và cấu hình electron.' },
      ]),
      ch(2, 'Chương 2. Bảng tuần hoàn các nguyên tố hóa học', [
        { title: 'Quy luật biến đổi tuần hoàn', latex: '\\text{Chu kì} = \\text{Số lớp electron},\\; \\text{Nhóm A} = \\text{Số e lớp ngoài cùng}', note: 'Biến đổi bán kính nguyên tử, độ âm điện và tính kim loại/phi kim.' },
      ]),
      ch(3, 'Chương 3. Liên kết hóa học', [
        { title: 'Quy tắc Octet và Hiệu độ âm điện', latex: '\\Delta\\chi = |\\chi_A - \\chi_B|', note: 'Liên kết ion (Δχ ≥ 1,7), cộng hóa trị phân cực/không phân cực, liên kết hydrogen.' },
      ]),
      ch(4, 'Chương 4. Phản ứng oxi hóa – khử', [
        { title: 'Thăng bằng electron', latex: '\\sum n_{\\text{e nhường}} = \\sum n_{\\text{e nhận}}', note: 'Xác định số oxi hóa, chất khử (cho e) và chất oxi hóa (nhận e).' },
      ]),
      ch(5, 'Chương 5. Năng lượng hóa học', [
        { title: 'Biến thiên enthalpy chuẩn', latex: '\\Delta_r H^\\circ_{298} = \\sum \\Delta_f H^\\circ_{298}(\\text{sp}) - \\sum \\Delta_f H^\\circ_{298}(\\text{cd})', note: 'Phản ứng tỏa nhiệt (ΔH < 0) và phản ứng thu nhiệt (ΔH > 0).' },
      ]),
      ch(6, 'Chương 6. Tốc độ phản ứng hóa học', [
        { title: 'Định luật tác dụng khối lượng & Van’t Hoff', latex: 'v = k C_A^a C_B^b,\\; \\frac{v_{T_2}}{v_{T_1}} = \\gamma^{\\frac{T_2 - T_1}{10}}', note: 'Ảnh hưởng của nồng độ, áp suất, nhiệt độ, diện tích bề mặt và chất xúc tác.' },
      ]),
      ch(7, 'Chương 7. Nguyên tố nhóm VIIA – Halogen', [
        { title: 'Tính oxi hóa nhóm Halogen', latex: '\\text{F}_2 > \\text{Cl}_2 > \\text{Br}_2 > \\text{I}_2', note: 'Tính chất của đơn chất halogen, hydrogen halide (HX) và muối halide.' },
      ]),
    ],
  },
  bio10: {
    description: 'Sinh Học 10 (GDPT 2018): Thế giới sống, Thành phần hóa học & Cấu trúc tế bào, Chuyển hóa năng lượng, Chu kì tế bào (Nguyên/Giảm phân) và Sinh học Vi sinh vật – Virus.',
    chapters: [
      ch(1, 'Chương 1. Giới thiệu chung và Thành phần hóa học tế bào', [
        { title: 'Nguyên tắc bổ sung DNA', latex: 'A = T,\\; G = C,\\; N = 2(A + G)', note: 'Cấu tạo nước, carbohydrate, lipid, protein và nucleic acid (DNA, RNA).' },
      ]),
      ch(2, 'Chương 2. Cấu trúc tế bào', [
        { title: 'Tế bào nhân sơ và nhân thực', latex: '\\text{Vận chuyển: Thụ động (khuếch tán, thẩm thấu)} \\leftrightarrow \\text{Chủ động (ATP)}', note: 'Cấu trúc màng sinh chất khảm động và các bào quan.' },
      ]),
      ch(3, 'Chương 3. Trao đổi chất và chuyển hóa năng lượng ở tế bào', [
        { title: 'Phương trình tổng quát Hô hấp & Quang hợp', latex: '\\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 \\rightarrow 6\\text{CO}_2 + 6\\text{H}_2\\text{O} + \\text{ATP}', note: 'Vai trò của enzyme và đồng tiền năng lượng ATP.' },
      ]),
      ch(4, 'Chương 4. Chu kì tế bào, Phân bào và Công nghệ tế bào', [
        { title: 'Số tế bào con qua nguyên phân & giảm phân', latex: 'N_{\\text{nguyên phân}} = a \\cdot 2^k,\\; N_{\\text{giao tử}} = 4 \\cdot N_{\\text{tế bào sinh tinh}}', note: 'Giảm phân tạo giao tử đơn bội (n) và tổ hợp biến dị.' },
      ]),
      ch(5, 'Chương 5. Vi sinh vật và Ứng dụng', [
        { title: 'Sinh trưởng quần thể vi khuẩn', latex: 'N_t = N_0 \\cdot 2^n\\; (n = \\frac{t}{g})', note: 'Bốn pha sinh trưởng (tiềm phát, lũy thừa, cân bằng, suy vong) trong nuôi cấy không liên tục.' },
      ]),
      ch(6, 'Chương 6. Virus và Ứng dụng', [
        { title: 'Chu trình nhân lên của Virus', latex: '\\text{Hấp phụ} \\rightarrow \\text{Xâm nhập} \\rightarrow \\text{Tổng hợp} \\rightarrow \\text{Lắp ráp} \\rightarrow \\text{Giải phóng}', note: 'Phân biệt chu trình sinh tan và tiềm tan; phòng chống bệnh do virus.' },
      ]),
    ],
  },
  cs10: {
    description: 'Tin Học 10 (GDPT 2018): Thông tin & Dữ liệu nhị phân, Mạng & Internet, Đạo đức số, Thiết kế đồ họa và Lập trình Python cơ bản.',
    chapters: [
      ch(1, 'Chủ đề 1. Máy tính và xã hội tri thức', [
        { title: 'Biểu diễn số nhị phân và Đơn vị dữ liệu', latex: '1\\text{ Byte} = 8\\text{ bit},\\; 1\\text{ KB} = 2^{10}\\text{ Byte} = 1024\\text{ Byte}', note: 'Số hóa văn bản (ASCII/Unicode), âm thanh và ảnh số (pixel × độ sâu màu).' },
      ]),
      ch(2, 'Chủ đề 2. Mạng máy tính và Internet', [
        { title: 'Điện toán đám mây & An toàn mạng', latex: '\\text{Cloud} \\in \\{\\text{IaaS},\\; \\text{PaaS},\\; \\text{SaaS}\\}', note: 'Phòng tránh phần mềm độc hại (virus, worm, trojan, ransomware).' },
      ]),
      ch(3, 'Chủ đề 3. Đạo đức, pháp luật và văn hóa trong môi trường số', [
        { title: 'Bản quyền và Luật An ninh mạng', latex: '\\text{Trích dẫn nguồn} + \\text{Tuân thủ giấy phép (Creative Commons)}', note: 'Ứng xử văn minh và bảo vệ thông tin cá nhân trên không gian mạng.' },
      ]),
      ch(4, 'Chủ đề 4. Ứng dụng tin học – Thiết kế đồ họa', [
        { title: 'Đồ họa Vector và Bitmap', latex: '\\text{Vector (SVG, nét toán học)} \\leftrightarrow \\text{Bitmap (PNG/JPG, ma trận pixel)}', note: 'Phóng to đồ họa vector không bị vỡ hình.' },
      ]),
      ch(5, 'Chủ đề 5. Giải quyết vấn đề với Python', [
        { title: 'Cấu trúc điều khiển, Danh sách (list) và Hàm', latex: '\\text{for } i \\text{ in range}(n):\\; \\text{def solve}(x):', note: 'Biến, kiểu dữ liệu, rẽ nhánh if-elif-else, vòng lặp for/while, xâu kí tự và hàm.' },
      ]),
      ch(6, 'Chủ đề 6. Hướng nghiệp với Tin học', [
        { title: 'Nhóm nghề thiết kế đồ họa và lập trình', latex: '\\text{Kĩ năng số} + \\text{Tư duy thuật toán}', note: 'Tổng quan các ngành nghề CNTT trong chuyển đổi số.' },
      ]),
    ],
  },
  lit10: {
    description: 'Ngữ Văn 10 (GDPT 2018): Đọc hiểu theo thể loại (Thần thoại, Sử thi, Thơ Đường luật, Chèo/Tuồng, Nghị luận, Văn bản thông tin, Truyện hiện đại) và Viết nghị luận.',
    chapters: [
      ch(1, 'Bài 1. Sức hấp dẫn của truyện kể (Thần thoại & Sử thi)', [
        { title: 'Đặc trưng Sử thi', latex: '\\text{Không gian kì vĩ} + \\text{Thời gian quá khứ thiêng liêng} + \\text{Người anh hùng cộng đồng}', note: 'Phân tích cốt truyện, nhân vật anh hùng và lời người kể chuyện.' },
      ]),
      ch(2, 'Bài 2. Vẻ đẹp của thơ ca (Thơ Đường luật & Thơ tự do)', [
        { title: 'Cấu trúc thơ Thất ngôn bát cú Đường luật', latex: '\\text{Đề (1-2)} \\rightarrow \\text{Thực (3-4)} \\rightarrow \\text{Luận (5-6)} \\rightarrow \\text{Kết (7-8)}', note: 'Luật bằng trắc, niêm, đối và hình ảnh trữ tình.' },
      ]),
      ch(3, 'Bài 3. Nghệ thuật thuyết phục trong văn nghị luận', [
        { title: 'Cấu trúc lập luận nghị luận', latex: '\\text{Luận đề} \\rightarrow \\text{Luận điểm} \\rightarrow \\text{Lí lẽ} + \\text{Bằng chứng}', note: 'Đánh giá tính thuyết phục và cách bác bỏ ý kiến trái chiều.' },
      ]),
      ch(4, 'Bài 4. Sức sống của sử thi & Sân khấu dân gian (Chèo, Tuồng)', [
        { title: 'Đặc trưng kịch bản Chèo/Tuồng', latex: '\\text{Xung đột kịch} + \\text{Lời thoại (nói lối, hát)} + \\text{Chỉ dẫn sân khấu}', note: 'Nhân vật ước lệ và tiếng cười trào phúng dân gian.' },
      ]),
      ch(5, 'Bài 5. Tích hợp văn bản thông tin & Tác gia Nguyễn Trãi', [
        { title: 'Phương tiện phi ngôn ngữ & Văn chính luận', latex: '\\text{Thông tin khách quan} + \\text{Đồ họa / Số liệu} \\rightarrow \\text{Thuyết phục}', note: 'Tìm hiểu tư tưởng nhân nghĩa trong sáng tác Nguyễn Trãi.' },
      ]),
      ch(6, 'Bài 6. Quyền năng của người kể chuyện (Truyện ngắn hiện đại)', [
        { title: 'Ngôi kể và Điểm nhìn trần thuật', latex: '\\text{Ngôi thứ 3 (toàn tri / hạn tri)} \\leftrightarrow \\text{Ngôi thứ 1}', note: 'Phân tích thái độ, giọng điệu và cách tổ chức điểm nhìn.' },
      ]),
    ],
  },
  eng10: {
    description: 'Tiếng Anh 10 (GDPT 2018 · Global Success): 10 chủ đề từ vựng, ngữ âm, ngữ pháp (Thì hiện tại/quá khứ/tương lai, Bị động, Mệnh đề quan hệ, Câu điều kiện 1–2, Câu tường thuật).',
    chapters: [
      ch(1, 'Unit 1–2. Family Life & Humans and the Environment', [
        { title: 'Present Simple vs Continuous & Passive Voice', latex: '\\text{Passive: } S + \\text{be} + V_3/\\text{ed} + (\\text{by } O)', note: 'Phân biệt hành động lặp lại (Simple) và đang diễn ra (Continuous); cấu trúc will/be going to.' },
      ]),
      ch(2, 'Unit 3–4. Music & For a Better Community', [
        { title: 'Compound Sentences & Past Simple / Continuous', latex: '\\text{while/when: } S + \\text{was/were} + V\\text{-ing}', note: 'Liên từ FANBOYS (for, and, nor, but, or, yet, so) và sự phối hợp thì quá khứ.' },
      ]),
      ch(3, 'Unit 5–6. Inventions & Gender Equality', [
        { title: 'Present Perfect & Passive with Modals', latex: 'S + \\text{have/has} + V_3/\\text{ed};\\; S + \\text{modal} + \\text{be} + V_3/\\text{ed}', note: 'Danh động từ (Gerunds) và động từ nguyên mẫu có to.' },
      ]),
      ch(4, 'Unit 7–8. International Organisations & New Ways to Learn', [
        { title: 'Comparatives, Superlatives & Relative Clauses', latex: '\\text{who / which / that / whose}', note: 'Mệnh đề quan hệ xác định và không xác định; so sánh hơn và so sánh nhất.' },
      ]),
      ch(5, 'Unit 9–10. Protecting the Environment & Ecotourism', [
        { title: 'Reported Speech & Conditionals Type 1–2', latex: '\\text{Type 2: If } S + V_2/\\text{ed},\\; S + \\text{would} + V_0', note: 'Lùi thì trong câu tường thuật và giả định không có thật ở hiện tại.' },
      ]),
    ],
  },
  hist10: {
    description: 'Lịch Sử 10 (GDPT 2018): Lịch sử và Sử học, Các nền văn minh thế giới cổ–trung đại, Các cuộc cách mạng công nghiệp, Văn minh Đông Nam Á và Văn minh Việt Nam trước 1858.',
    chapters: [
      ch(1, 'Chủ đề 1–2. Lịch sử, Sử học và Vai trò của Sử học', [
        { title: 'Phân loại sử liệu', latex: '\\text{Sử liệu gốc (trực tiếp)} \\leftrightarrow \\text{Sử liệu thứ cấp (gián tiếp)}', note: 'Vai trò của sử học đối với bảo tồn di sản và phát triển du lịch.' },
      ]),
      ch(2, 'Chủ đề 3. Một số nền văn minh thế giới thời kì cổ – trung đại', [
        { title: 'Văn minh phương Đông & phương Tây cổ đại', latex: '\\text{Ai Cập, Lưỡng Hà, Ấn Độ, Trung Hoa} \\leftrightarrow \\text{Hy Lạp – La Mã}', note: 'Thành tựu chữ viết, toán học, kiến trúc và văn hóa Phục hưng.' },
      ]),
      ch(3, 'Chủ đề 4. Các cuộc cách mạng công nghiệp trong lịch sử thế giới', [
        { title: 'Bốn cuộc Cách mạng công nghiệp', latex: '\\text{1.0 (Hơi nước)} \\rightarrow \\text{2.0 (Điện)} \\rightarrow \\text{3.0 (Máy tính)} \\rightarrow \\text{4.0 (AI/IoT)}', note: 'Tác động kinh tế, xã hội và văn hóa của từng cuộc CMCN.' },
      ]),
      ch(4, 'Chủ đề 5. Văn minh Đông Nam Á thời kì cổ – trung đại', [
        { title: 'Cơ sở hình thành & Thành tựu ĐNA', latex: '\\text{Nông nghiệp lúa nước} + \\text{Giao lưu Ấn Độ/Trung Hoa}', note: 'Chữ viết, tôn giáo (Phật giáo, Hindu) và kiến trúc Angkor, Pagan.' },
      ]),
      ch(5, 'Chủ đề 6–7. Văn minh trên đất nước Việt Nam trước 1858 & Các dân tộc VN', [
        { title: 'Trục văn minh cổ Việt Nam', latex: '\\text{Văn Lang – Âu Lạc} + \\text{Chăm-pa} + \\text{Phù Nam} \\rightarrow \\text{Đại Việt}', note: 'Khối đại đoàn kết cộng đồng 54 dân tộc Việt Nam.' },
      ]),
    ],
  },

  // ============================================================================
  // KHỐI 11 (GDPT 2018)
  // ============================================================================
  math11: {
    description: 'Toán 11 (GDPT 2018): Hàm số & PT lượng giác, Dãy số–CSC–CSN, Thống kê mẫu ghép nhóm, Quan hệ song song & vuông góc không gian, Giới hạn, Hàm số mũ–lôgarit, Quy tắc xác suất và Đạo hàm.',
    chapters: [
      ch(1, 'Chương I. Hàm số lượng giác và Phương trình lượng giác', [
        { title: 'Công thức cộng và Nghiệm cơ bản', latex: '\\sin(a \\pm b) = \\sin a\\cos b \\pm \\cos a\\sin b,\\; \\cos x = \\cos\\alpha \\Leftrightarrow x = \\pm\\alpha + k2\\pi', note: 'Công thức nhân đôi và biến đổi tổng thành tích.' },
      ]),
      ch(2, 'Chương II. Dãy số. Cấp số cộng và Cấp số nhân', [
        { title: 'Số hạng tổng quát & Tổng n số hạng', latex: 'u_n = u_1 + (n - 1)d,\\; v_n = v_1 q^{n-1}', note: 'Tổng CSC và tổng CSN hữu hạn (q ≠ 1).' },
      ]),
      ch(3, 'Chương III. Các số đặc trưng đo xu thế trung tâm mẫu ghép nhóm', [
        { title: 'Số trung bình và Trung vị mẫu ghép nhóm', latex: '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^k n_i c_i,\\; M_e = u_m + \\frac{\\frac{n}{2} - C}{n_m}(u_{m+1} - u_m)', note: 'Tính tứ phân vị Q1, Q2, Q3 và mốt của mẫu số liệu ghép nhóm.' },
      ]),
      ch(4, 'Chương IV. Quan hệ song song trong không gian', [
        { title: 'Đường thẳng song song mặt phẳng & Định lí Thalès không gian', latex: 'd \\parallel d\' \\subset (P),\\; d \\not\\subset (P) \\Rightarrow d \\parallel (P)', note: 'Phép chiếu song song và giao tuyến song song.' },
      ]),
      ch(5, 'Chương V. Giới hạn. Hàm số liên tục', [
        { title: 'Giới hạn cơ bản và Tính liên tục', latex: '\\lim_{x \\to x_0} f(x) = f(x_0)', note: 'Hàm số liên tục trên đoạn [a; b] có f(a)·f(b) < 0 có ít nhất một nghiệm.' },
      ]),
      ch(6, 'Chương VI. Hàm số mũ và Hàm số lôgarit', [
        { title: 'Quy tắc Lôgarit và Phương trình mũ–log', latex: '\\log_a(xy) = \\log_a x + \\log_a y,\\; a^x = b \\Leftrightarrow x = \\log_a b', note: 'Điều kiện 0 < a ≠ 1, b > 0; bất phương trình đổi chiều khi 0 < a < 1.' },
      ]),
      ch(7, 'Chương VII. Quan hệ vuông góc trong không gian', [
        { title: 'Đường vuông góc mặt & Góc nhị diện, Thể tích', latex: 'V_{\\text{chóp}} = \\frac{1}{3} B h,\\; V_{\\text{lăng trụ}} = B h', note: 'Định lí ba đường vuông góc, khoảng cách và góc nhị diện.' },
      ]),
      ch(8, 'Chương VIII. Các quy tắc tính xác suất', [
        { title: 'Quy tắc cộng và Quy tắc nhân xác suất', latex: 'P(A \\cup B) = P(A) + P(B) - P(A \\cap B),\\; P(A \\cap B) = P(A)P(B)', note: 'Công thức nhân áp dụng khi A và B là hai biến cố độc lập.' },
      ]),
      ch(9, 'Chương IX. Đạo hàm', [
        { title: 'Đạo hàm hàm hợp và Tiếp tuyến', latex: '[f(u(x))]\' = f\'(u) \\cdot u\'(x),\\; y = f\'(x_0)(x - x_0) + f(x_0)', note: 'Ý nghĩa hình học của đạo hàm là hệ số góc tiếp tuyến.' },
      ]),
    ],
  },
  phys11: {
    description: 'Vật Lí 11 (GDPT 2018): Dao động cơ, Sóng & Giao thoa ánh sáng Y-âng, Điện trường & Tụ điện, Dòng điện không đổi & Định luật Ohm toàn mạch.',
    chapters: [
      ch(1, 'Chương I. Dao động', [
        { title: 'Dao động điều hòa & Năng lượng', latex: 'x = A\\cos(\\omega t + \\varphi),\\; a = -\\omega^2 x,\\; W = \\frac{1}{2}m\\omega^2 A^2', note: 'Con lắc lò xo T = 2π√(m/k), con lắc đơn T = 2π√(l/g) và cộng hưởng cơ.' },
      ]),
      ch(2, 'Chương II. Sóng', [
        { title: 'Sóng cơ, Giao thoa Y-âng & Sóng dừng', latex: '\\lambda = vT = \\frac{v}{f},\\; i = \\frac{\\lambda D}{a},\\; l = k\\frac{\\lambda}{2}', note: 'Sóng điện từ truyền trong chân không với tốc độ c = 3·10⁸ m/s.' },
      ]),
      ch(3, 'Chương III. Điện trường', [
        { title: 'Định luật Coulomb, Cường độ điện trường & Tụ điện', latex: 'F = k\\frac{|q_1 q_2|}{\\varepsilon r^2},\\; E = \\frac{U}{d},\\; W = \\frac{1}{2}CU^2', note: 'Thế năng điện tích q trong điện trường đều và ghép tụ điện.' },
      ]),
      ch(4, 'Chương IV. Dòng điện. Mạch điện', [
        { title: 'Định luật Ohm toàn mạch & Công suất điện', latex: 'I = \\frac{\\mathcal{E}}{R_N + r},\\; P = UI = I^2 R', note: 'Suất điện động nguồn điện và điện trở trong r.' },
      ]),
    ],
  },
  chem11: {
    description: 'Hóa Học 11 (GDPT 2018 · Danh pháp IUPAC): Cân bằng hóa học & pH, Nitrogen–Sulfur, Đại cương Hóa hữu cơ (Phổ IR/MS), Hydrocarbon, Alcohol–Phenol và Carbonyl–Carboxylic acid.',
    chapters: [
      ch(1, 'Chương 1. Cân bằng hóa học', [
        { title: 'Hằng số cân bằng Kc và pH', latex: 'K_C = \\frac{[C]^c[D]^d}{[A]^a[B]^b},\\; \\text{pH} = -\\log[\\text{H}^+]', note: 'Nguyên lí chuyển dịch cân bằng Le Chatelier và thuyết Brønsted–Lowry.' },
      ]),
      ch(2, 'Chương 2. Nitrogen – Sulfur', [
        { title: 'Ammonia, Nitric acid và Sulfuric acid', latex: '\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3\\; (\\Delta_r H < 0)', note: 'Hiện tượng phú dưỡng, mưa acid và tính oxi hóa mạnh của H₂SO₄ đặc.' },
      ]),
      ch(3, 'Chương 3. Đại cương về Hóa học hữu cơ', [
        { title: 'Phổ khối lượng (MS) & Phổ hồng ngoại (IR)', latex: 'M_{\\text{phân tử}} = m/z_{\\text{ion phân tử}}', note: 'Xác định nhóm chức qua số sóng hấp thụ đặc trưng trên phổ IR.' },
      ]),
      ch(4, 'Chương 4. Hydrocarbon', [
        { title: 'Alkane, Alkene, Alkyne và Arene', latex: '\\text{Alkane: } \\text{C}_n\\text{H}_{2n+2};\\; \\text{Alkene: } \\text{C}_n\\text{H}_{2n}', note: 'Quy tắc Markovnikov khi cộng HX vào alkene bất đối xứng.' },
      ]),
      ch(5, 'Chương 5. Dẫn xuất halogen – Alcohol – Phenol', [
        { title: 'Tính chất đặc trưng Alcohol & Phenol', latex: '2\\text{ROH} + 2\\text{Na} \\rightarrow 2\\text{RONa} + \\text{H}_2\\uparrow', note: 'Phenol có tính acid yếu (phản ứng với NaOH) và tạo kết tủa trắng với Br₂.' },
      ]),
      ch(6, 'Chương 6. Hợp chất carbonyl – Carboxylic acid', [
        { title: 'Phản ứng tráng bạc và Phản ứng ester hóa', latex: '\\text{RCOOH} + \\text{R\'OH} \\rightleftharpoons \\text{RCOOR\'} + \\text{H}_2\\text{O}', note: 'Phân biệt aldehyde và ketone bằng thuốc thử Tollens hoặc Cu(OH)₂/OH⁻.' },
      ]),
    ],
  },
  bio11: {
    description: 'Sinh Học 11 (GDPT 2018): Trao đổi chất và chuyển hóa năng lượng ở thực/động vật, Cảm ứng ở sinh vật, Sinh trưởng–Phát triển và Sinh sản ở sinh vật.',
    chapters: [
      ch(1, 'Chương 1. Trao đổi chất và chuyển hóa năng lượng ở sinh vật', [
        { title: 'Quang hợp C3, C4, CAM & Tuần hoàn – Miễn dịch', latex: '\\text{C}_3 \\text{ (chu trình Calvin)} \\leftrightarrow \\text{C}_4 / \\text{CAM (cố định CO}_2 \\text{ sơ cấp)}', note: 'Con đường trao đổi nước–khoáng, hô hấp, tiêu hóa, tuần hoàn và cân bằng nội môi.' },
      ]),
      ch(2, 'Chương 2. Cảm ứng ở sinh vật', [
        { title: 'Điện thế nghỉ, Điện thế hoạt động & Xináp', latex: '\\text{Kích thích} \\rightarrow \\text{Thụ thể} \\rightarrow \\text{Thần kinh trung ương} \\rightarrow \\text{Đáp ứng}', note: 'Hướng động, ứng động ở thực vật và truyền tin qua xináp hóa học.' },
      ]),
      ch(3, 'Chương 3. Sinh trưởng và phát triển ở sinh vật', [
        { title: 'Hormone thực vật và động vật', latex: '\\text{Auxin, Gibberellin, Cytokinin} \\leftrightarrow \\text{Ecdysone, Thyroxine, GH}', note: 'Sinh trưởng sơ cấp/thứ cấp và biến thái hoàn toàn/không hoàn toàn.' },
      ]),
      ch(4, 'Chương 4. Sinh sản ở sinh vật', [
        { title: 'Sinh sản vô tính và hữu tính', latex: '\\text{Thụ tinh kép ở thực vật có hoa: } 1\\text{n} + 1\\text{n} = 2\\text{n};\\; 1\\text{n} + 2\\text{n} = 3\\text{n}', note: 'Điều hòa sinh tinh, sinh trứng và ứng dụng nhân giống vô tính.' },
      ]),
    ],
  },
  cs11: {
    description: 'Tin Học 11 (GDPT 2018): Hệ điều hành & Phần mềm nguồn mở, Kiến trúc bên trong máy tính, Lưu trữ đám mây, Cơ sở dữ liệu quan hệ & SQL, và Cấu trúc dữ liệu–Thuật toán.',
    chapters: [
      ch(1, 'Chủ đề 1–2. Hệ điều hành & Bên trong máy tính', [
        { title: 'Cổng logic cơ bản (AND, OR, NOT)', latex: '\\text{AND: } 1 \\cdot 1 = 1;\\; \\text{OR: } 1 + 0 = 1;\\; \\text{NOT: } \\overline{1} = 0', note: 'Chức năng hệ điều hành và giấy phép phần mềm nguồn mở (GPL).' },
      ]),
      ch(2, 'Chủ đề 3–4. Lưu trữ trực tuyến & Đạo đức số', [
        { title: 'Quản lí dữ liệu và An toàn giao dịch số', latex: '\\text{2FA (Xác thực 2 yếu tố)} + \\text{Sao lưu 3-2-1}', note: 'Nhận diện lừa đảo trực tuyến (phishing) và bảo mật tài khoản.' },
      ]),
      ch(3, 'Chủ đề 5. Cơ sở dữ liệu quan hệ và Ngôn ngữ SQL', [
        { title: 'Truy vấn SQL cơ bản', latex: '\\text{SELECT } \\text{cols FROM } \\text{table WHERE } \\text{cond}', note: 'Khóa chính (Primary Key), khóa ngoại (Foreign Key) và liên kết bảng JOIN.' },
      ]),
      ch(4, 'Chủ đề 6. Cấu trúc dữ liệu và Thuật toán (CS)', [
        { title: 'Độ phức tạp tìm kiếm nhị phân & sắp xếp', latex: '\\text{Binary Search: } O(\\log_2 n);\\; \\text{Linear Search: } O(n)', note: 'Mảng 1–2 chiều, danh sách liên kết, đệ quy và chia để trị.' },
      ]),
    ],
  },
  lit11: {
    description: 'Ngữ Văn 11 (GDPT 2018): Truyện ngắn hiện đại, Thơ có yếu tố tượng trưng, Truyện thơ Nôm (Nguyễn Du), Bi kịch, Kí (Tùy bút/Tản văn) và Văn bản nghị luận–thông tin.',
    chapters: [
      ch(1, 'Bài 1. Câu chuyện và điểm nhìn trong truyện kể', [
        { title: 'Điểm nhìn trần thuật', latex: '\\text{Điểm nhìn bên ngoài} \\leftrightarrow \\text{Điểm nhìn bên trong (tâm lí)}', note: 'Phân tích sự dịch chuyển điểm nhìn và giọng điệu truyện ngắn hiện đại.' },
      ]),
      ch(2, 'Bài 2. Cấu tứ và hình ảnh trong thơ trữ tình', [
        { title: 'Yếu tố tượng trưng trong thơ', latex: '\\text{Hình ảnh cụ thể} \\rightarrow \\text{Biểu tượng tinh thần / triết lí}', note: 'Cách tổ chức tứ thơ và ngôn ngữ giàu nhạc điệu.' },
      ]),
      ch(3, 'Bài 3–4. Truyện thơ Nôm & Tác gia Nguyễn Du', [
        { title: 'Nghệ thuật Truyện Kiều', latex: '\\text{Thể lục bát} + \\text{Ước lệ cổ điển} + \\text{Miêu tả nội tâm}', note: 'Giá trị nhân đạo và hiện thực trong sáng tác Nguyễn Du.' },
      ]),
      ch(4, 'Bài 5. Bi kịch và Kí (Tùy bút, Tản văn, Truyện kí)', [
        { title: 'Xung đột bi kịch & Chất trữ tình trong kí', latex: '\\text{Khát vọng cao đẹp} \\leftrightarrow \\text{Hoàn cảnh nghiệt ngã}', note: 'Phân biệt yếu tố tự sự và trữ tình trong tùy bút, tản văn.' },
      ]),
      ch(5, 'Bài 6. Văn bản nghị luận & Thông tin tổng hợp', [
        { title: 'Viết bài nghị luận xã hội & văn học', latex: '\\text{Mở bài (vấn đề)} \\rightarrow \\text{Thân bài (luận điểm)} \\rightarrow \\text{Kết bài}', note: 'Rèn kĩ năng giải thích nghĩa từ, sửa lỗi thành phần câu và trích dẫn.' },
      ]),
    ],
  },
  eng11: {
    description: 'Tiếng Anh 11 (GDPT 2018 · Global Success): 10 chủ đề từ vựng & ngữ pháp (Present Perfect vs Past Simple, Modal verbs, Stative verbs, Participle clauses, Cleft sentences, Linking words).',
    chapters: [
      ch(1, 'Unit 1–2. A Long and Healthy Life & The Generation Gap', [
        { title: 'Past Simple vs Present Perfect & Modals', latex: 'S + \\text{have/has} + V_3/\\text{ed}\\; (\\text{since / for})', note: 'Phân biệt hành động chấm dứt trong quá khứ và còn liên quan hiện tại; must/have to/should.' },
      ]),
      ch(2, 'Unit 3–4. Cities of the Future & ASEAN and Viet Nam', [
        { title: 'Stative Verbs & Gerunds as Subjects/Objects', latex: 'V\\text{-ing} + V_{\\text{singular}}', note: 'Động từ liên kết (seem, look, sound, become) đi kèm tính từ.' },
      ]),
      ch(3, 'Unit 5–6. Global Warming & Preserving Our Heritage', [
        { title: 'Participle Clauses & To-infinitive Clauses', latex: 'V\\text{-ing} \\text{ (chủ động)} \\leftrightarrow V_3/\\text{ed} \\text{ (bị động)}', note: 'Rút gọn mệnh đề trạng ngữ và mệnh đề bổ nghĩa cho danh từ chỉ thứ tự.' },
      ]),
      ch(4, 'Unit 7–8. Education Options & Becoming Independent', [
        { title: 'Perfect Gerunds & Cleft Sentences', latex: '\\text{It is/was } + X + \\text{that/who } + \\dots', note: 'Câu chẻ nhấn mạnh chủ ngữ, tân ngữ hoặc trạng ngữ.' },
      ]),
      ch(5, 'Unit 9–10. Social Issues & The Ecosystem', [
        { title: 'Linking Words & Compound Nouns', latex: '\\text{Although / Despite} \\leftrightarrow \\text{Because / Because of}', note: 'Liên từ đối lập, nguyên nhân – kết quả và bổ sung ý.' },
      ]),
    ],
  },
  hist11: {
    description: 'Lịch Sử 11 (GDPT 2018): Cách mạng tư sản, Chủ nghĩa xã hội từ 1917, Độc lập dân tộc Đông Nam Á, Chiến tranh bảo vệ Tổ quốc trước 1945, Cải cách lớn và Chủ quyền Biển Đông.',
    chapters: [
      ch(1, 'Chủ đề 1. Cách mạng tư sản và sự phát triển của CNTB', [
        { title: 'Tính chất các cuộc CMTS Anh, Mỹ, Pháp', latex: '\\text{Tiền đề KT–XH} \\rightarrow \\text{Lật đổ phong kiến/thực dân} \\rightarrow \\text{Mở đường CNTB}', note: 'Sự chuyển biến từ tự do cạnh tranh sang độc quyền cuối thế kỉ XIX.' },
      ]),
      ch(2, 'Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay', [
        { title: 'Cách mạng tháng Mười Nga 1917 & Liên Xô', latex: '1917 \\text{ (Xô viết)} \\rightarrow 1922 \\text{ (Liên Xô)} \\rightarrow 1945\\text{–}1991 \\text{ (Hệ thống XHCN)}', note: 'Công cuộc cải cách – mở cửa ở Trung Quốc, Việt Nam và một số nước.' },
      ]),
      ch(3, 'Chủ đề 3. Quá trình giành độc lập của các nước Đông Nam Á', [
        { title: 'Phong trào giải phóng dân tộc ĐNA', latex: '\\text{Thuộc địa thực dân} \\rightarrow \\text{Độc lập 1945–1984} \\rightarrow \\text{Xây dựng đất nước}', note: 'Ảnh hưởng của chế độ thực dân và con đường phát triển hậu thuộc địa.' },
      ]),
      ch(4, 'Chủ đề 4. Chiến tranh bảo vệ Tổ quốc trong lịch sử Việt Nam (trước 1945)', [
        { title: 'Các cuộc kháng chiến thắng lợi tiêu biểu', latex: '\\text{Bạch Đằng (938, 1288)} \\cdot \\text{Như Nguyệt (1077)} \\cdot \\text{Chi Lăng (1427)} \\cdot \\text{Ngọc Hồi–Đống Đa (1789)}', note: 'Nghệ thuật quân sự toàn dân đánh giặc và bảo vệ độc lập.' },
      ]),
      ch(5, 'Chủ đề 5–6. Các cuộc cải cách lớn & Chủ quyền Biển Đông', [
        { title: 'Cải cách hành chính và Chủ quyền Hoàng Sa – Trường Sa', latex: '\\text{Hồ Quý Ly} \\cdot \\text{Lê Thánh Tông} \\cdot \\text{Minh Mạng}', note: 'Cơ sở lịch sử và pháp lí khẳng định chủ quyền Việt Nam trên Biển Đông.' },
      ]),
    ],
  },

  // ============================================================================
  // KHỐI 12 (GDPT 2018 · TRỌNG TÂM THI TỐT NGHIỆP THPT 2025+)
  // ============================================================================
  math12: {
    description: 'Toán 12 (GDPT 2018): Ứng dụng đạo hàm (Tiệm cận xiên, GTLN–GTNN), Vectơ & Hệ tọa độ Oxyz, Độ phân tán mẫu ghép nhóm, Nguyên hàm–Tích phân, Phương trình Oxyz và Xác suất có điều kiện–Bayes.',
    chapters: [
      ch(1, 'Chương I. Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số', [
        { title: 'Tính đơn điệu, Cực trị & Tiệm cận xiên', latex: 'a = \\lim_{x\\to\\pm\\infty}\\frac{f(x)}{x},\\; b = \\lim_{x\\to\\pm\\infty}[f(x) - ax]', note: 'Khảo sát hàm bậc ba, phân thức bậc 1/bậc 1 và bậc 2/bậc 1; bài toán tối ưu thực tế.' },
      ]),
      ch(2, 'Chương II. Vectơ và Hệ trục tọa độ trong không gian', [
        { title: 'Phép toán tọa độ Vectơ không gian', latex: '\\vec{u} \\cdot \\vec{v} = x_1x_2 + y_1y_2 + z_1z_2', note: 'Quy tắc hình hộp, biểu thức tọa độ tích vô hướng và độ dài vectơ trong Oxyz.' },
      ]),
      ch(3, 'Chương III. Các số đặc trưng đo mức độ phân tán mẫu số liệu ghép nhóm', [
        { title: 'Phương sai & Độ lệch chuẩn mẫu ghép nhóm', latex: 's^2 = \\frac{1}{n}\\sum_{i=1}^k n_i(c_i - \\bar{x})^2,\\; \\Delta_Q = Q_3 - Q_1', note: 'Khoảng biến thiên R và khoảng tứ phân vị ΔQ của mẫu ghép nhóm.' },
      ]),
      ch(4, 'Chương IV. Nguyên hàm và Tích phân', [
        { title: 'Newton–Leibniz, Diện tích & Thể tích tròn xoay', latex: '\\int_a^b f(x)\\,dx = F(b) - F(a),\\; V = \\pi\\int_a^b [f(x)]^2\\,dx', note: 'Diện tích hình phẳng giới hạn bởi hai đồ thị và ứng dụng quãng đường.' },
      ]),
      ch(5, 'Chương V. Phương pháp tọa độ trong không gian Oxyz', [
        { title: 'Mặt phẳng, Đường thẳng & Mặt cầu Oxyz', latex: 'd(M, (P)) = \\frac{|Ax_0+By_0+Cz_0+D|}{\\sqrt{A^2+B^2+C^2}},\\; (x-a)^2+(y-b)^2+(z-c)^2=R^2', note: 'Góc giữa hai đường thẳng, đường thẳng–mặt phẳng và hai mặt phẳng.' },
      ]),
      ch(6, 'Chương VI. Xác suất có điều kiện và Công thức Bayes', [
        { title: 'Xác suất toàn phần & Công thức Bayes', latex: 'P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)},\\; P(B \\mid A) = \\frac{P(B)P(A \\mid B)}{P(A)}', note: 'Sơ đồ hình cây và bài toán xác suất có điều kiện thực tế.' },
      ]),
    ],
  },
  phys12: {
    description: 'Vật Lí 12 (GDPT 2018): 4 chương lõi — Vật lí nhiệt, Khí lí tưởng, Từ trường & Cảm ứng điện từ, Vật lí hạt nhân và Phóng xạ.',
    chapters: [
      ch(1, 'Chương I. Vật lí nhiệt', [
        { title: 'Nguyên lí I Nhiệt động lực học & Nhiệt lượng', latex: '\\Delta U = A + Q,\\; Q = mc\\Delta T,\\; Q = \\lambda m,\\; Q = Lm', note: 'Thang đo nhiệt độ Kelvin T(K) = t(°C) + 273; nhiệt nóng chảy riêng λ và nhiệt hóa hơi riêng L.' },
      ]),
      ch(2, 'Chương II. Khí lí tưởng', [
        { title: 'Phương trình trạng thái & Động học phân tử', latex: 'pV = nRT,\\; p = \\frac{1}{3}\\mu m \\overline{v^2},\\; \\overline{E_d} = \\frac{3}{2}k_B T', note: 'Định luật Boyle (đẳng nhiệt) và định luật Charles (đẳng áp).' },
      ]),
      ch(3, 'Chương III. Từ trường', [
        { title: 'Lực từ, Từ thông & Cảm ứng điện từ', latex: 'F = BIL\\sin\\alpha,\\; \\Phi = BS\\cos\\alpha,\\; |e_c| = N\\left|\\frac{\\Delta\\Phi}{\\Delta t}\\right|', note: 'Quy tắc bàn tay trái, định luật Lenz và đại cương dòng điện xoay chiều.' },
      ]),
      ch(4, 'Chương IV. Vật lí hạt nhân', [
        { title: 'Năng lượng liên kết & Định luật phóng xạ', latex: 'E_{\\text{lk}} = \\Delta m c^2,\\; N(t) = N_0 2^{-t/T} = N_0 e^{-\\lambda t},\\; H = \\lambda N', note: 'Phản ứng phân hạch, phản ứng nhiệt hạch và an toàn bức xạ.' },
      ]),
    ],
  },
  chem12: {
    description: 'Hóa Học 12 (GDPT 2018 · Danh pháp IUPAC): Ester–Lipid, Carbohydrate, Amine–Amino acid–Protein, Polymer, Pin điện & Điện phân, Đại cương kim loại, Nhóm IA/IIA và Phức chất.',
    chapters: [
      ch(1, 'Chương 1. Ester – Lipid', [
        { title: 'Phản ứng xà phòng hóa Ester và Chất béo', latex: '\\text{RCOOR\'} + \\text{NaOH} \\xrightarrow{t^\\circ} \\text{RCOONa} + \\text{R\'OH}', note: 'Phản ứng thủy phân một chiều trong môi trường kiềm tạo xà phòng và glycerol (với chất béo).' },
      ]),
      ch(2, 'Chương 2. Carbohydrate', [
        { title: 'Phân loại và Phản ứng đặc trưng', latex: '\\text{Glucose/Fructose (C}_6\\text{H}_{12}\\text{O}_6\\text{)} \\cdot \\text{Saccharose (C}_{12}\\text{H}_{22}\\text{O}_{11}\\text{)} \\cdot \\text{Tinh bột/Cellulose}', note: 'Phản ứng tráng bạc, hòa tan Cu(OH)₂ tạo phức xanh lam và thủy phân.' },
      ]),
      ch(3, 'Chương 3. Hợp chất chứa Nitrogen', [
        { title: 'Amine, Amino acid, Peptide và Protein', latex: '\\text{H}_2\\text{N–R–COOH} \\text{ (lưỡng tính)} \\rightarrow \\text{Liên kết peptide (–CO–NH–)}', note: 'Tính base của amine và phản ứng màu biuret của peptide/protein.' },
      ]),
      ch(4, 'Chương 4. Polymer', [
        { title: 'Phản ứng trùng hợp và trùng ngưng', latex: 'n\\text{CH}_2=\\text{CH}_2 \\rightarrow (-\\text{CH}_2-\\text{CH}_2-)_n', note: 'Vật liệu polymer: chất dẻo, tơ, cao su và keo dán tổng hợp.' },
      ]),
      ch(5, 'Chương 5. Pin điện và Điện phân', [
        { title: 'Suất điện động chuẩn & Định luật Faraday', latex: 'E^\\circ_{\\text{pin}} = E^\\circ_{\\text{catot}} - E^\\circ_{\\text{anot}},\\; m = \\frac{AIt}{nF}', note: 'Thế điện cực chuẩn, dãy điện hóa và điện phân dung dịch/nóng chảy.' },
      ]),
      ch(6, 'Chương 6. Đại cương về kim loại', [
        { title: 'Liên kết kim loại, Tách kim loại & Ăn mòn', latex: '\\text{Nhiệt luyện} \\cdot \\text{Thủy luyện} \\cdot \\text{Điện phân}', note: 'Ăn mòn điện hóa học và bảo vệ kim loại bằng phương pháp điện hóa.' },
      ]),
      ch(7, 'Chương 7. Nguyên tố nhóm IA và nhóm IIA', [
        { title: 'Kim loại kiềm, kiềm thổ & Nước cứng', latex: '\\text{Nước cứng tạm thời: Ca(HCO}_3)_2,\\; \\text{Mg(HCO}_3)_2', note: 'Tính chất của Na, K, Mg, Ca và ứng dụng NaHCO₃, Na₂CO₃, CaCO₃.' },
      ]),
      ch(8, 'Chương 8. Kim loại chuyển tiếp dãy thứ nhất và Phức chất', [
        { title: 'Cấu tạo phức chất [M(L)_n]', latex: '[\\text{Cu(H}_2\\text{O)}_6]^{2+} + 4\\text{NH}_3 \\rightleftharpoons [\\text{Cu(NH}_3)_4(\\text{H}_2\\text{O)}_2]^{2+} + 4\\text{H}_2\\text{O}', note: 'Nguyên tử trung tâm kim loại chuyển tiếp (3d) và phối tử cho cặp electron.' },
      ]),
    ],
  },
  bio12: {
    description: 'Sinh Học 12 (GDPT 2018): Di truyền phân tử (Operon Lac), Di truyền NST, Quy luật Mendel & Mở rộng, Di truyền quần thể (Hardy–Weinberg), Tiến hóa và Sinh thái học.',
    chapters: [
      ch(1, 'Chương 1. Di truyền phân tử', [
        { title: 'Cơ chế truyền thông tin di truyền & Operon Lac', latex: '\\text{DNA} \\xrightarrow{\\text{Phiên mã}} \\text{mRNA} \\xrightarrow{\\text{Dịch mã}} \\text{Polypeptide}', note: 'Cơ chế điều hòa biểu hiện gene ở vi khuẩn E. coli (Operon Lac) và đột biến gene.' },
      ]),
      ch(2, 'Chương 2. Di truyền nhiễm sắc thể', [
        { title: 'Cấu trúc NST & Đột biến NST', latex: '\\text{Thể ba: } 2n + 1;\\; \\text{Thể một: } 2n - 1;\\; \\text{Đa bội: } 3n, 4n', note: 'Đột biến cấu trúc (mất, lặp, đảo, chuyển đoạn) và số lượng NST.' },
      ]),
      ch(3, 'Chương 3. Quy luật di truyền & Di truyền học người', [
        { title: 'Tỉ lệ phân li Mendel & Hoán vị gene', latex: '(3:1)^n;\\; f_{\\text{hoán vị}} = \\frac{\\text{Số giao tử hoán vị}}{\\text{Tổng số giao tử}} \\le 50\\%', note: 'Liên kết giới tính, di truyền ngoài nhân và phả hệ di truyền y học.' },
      ]),
      ch(4, 'Chương 4. Di truyền học quần thể', [
        { title: 'Định luật Hardy–Weinberg', latex: 'p + q = 1,\\; p^2 AA + 2pq Aa + q^2 aa = 1', note: 'Tần số allele không đổi trong quần thể ngẫu phối cân bằng di truyền.' },
      ]),
      ch(5, 'Chương 5. Bằng chứng và các học thuyết tiến hóa', [
        { title: 'Nhân tố tiến hóa hiện đại', latex: '\\text{Đột biến} + \\text{Di nhập gene} + \\text{Chọn lọc tự nhiên} + \\text{Phiêu bạt di truyền}', note: 'Cơ chế hình thành loài cùng khu và khác khu địa lí.' },
      ]),
      ch(6, 'Chương 6–7. Sinh thái học quần thể, Quần xã & Hệ sinh thái', [
        { title: 'Hiệu suất sinh thái & Diễn thế sinh thái', latex: 'H = \\frac{E_{\\text{bậc } n+1}}{E_{\\text{bậc } n}} \\cdot 100\\%', note: 'Lưới thức ăn, chu trình sinh địa hóa và sinh thái học phục hồi.' },
      ]),
    ],
  },
  cs12: {
    description: 'Tin Học 12 (GDPT 2018): Trí tuệ nhân tạo (AI), Mạng máy tính & Giao thức TCP/IP, Tính nhân văn trên không gian mạng, Thiết kế Web HTML/CSS và Học máy cơ bản.',
    chapters: [
      ch(1, 'Chủ đề 1. Máy tính và xã hội tri thức – Trí tuệ nhân tạo (AI)', [
        { title: 'Đặc trưng cốt lõi của hệ thống AI', latex: '\\text{Học (Learning)} + \\text{Suy luận (Reasoning)} + \\text{Nhận thức (Perception)}', note: 'Ứng dụng AI trong nhận dạng, xử lí ngôn ngữ và cảnh báo rủi ro đạo đức AI.' },
      ]),
      ch(2, 'Chủ đề 2. Mạng máy tính và Internet (TCP/IP)', [
        { title: 'Thiết bị mạng & Địa chỉ IP', latex: '\\text{Switch (LAN)} + \\text{Router (Định tuyến IP)} + \\text{Access Point (Wi-Fi)}', note: 'Giao thức TCP/IP và chia sẻ tài nguyên an toàn trong mạng cục bộ.' },
      ]),
      ch(3, 'Chủ đề 3. Giữ gìn tính nhân văn trong thế giới ảo', [
        { title: 'Ứng xử có trách nhiệm trên mạng', latex: '\\text{Tôn trọng quyền riêng tư} + \\text{Phản biện tin giả}', note: 'Giao tiếp đồng cảm và phòng tránh bắt nạt mạng.' },
      ]),
      ch(4, 'Chủ đề 4. Tạo trang web bằng HTML và CSS', [
        { title: 'Cấu trúc HTML5 & Bộ chọn CSS', latex: '\\text{selector } \\{ \\text{property: value;} \\}', note: 'Các thẻ ngữ nghĩa, bảng, biểu mẫu form, liên kết và mô hình hộp CSS (Box Model).' },
      ]),
      ch(5, 'Chủ đề 5–6. Hướng nghiệp CNTT & Học máy (CS)', [
        { title: 'Phân loại Học máy (Machine Learning)', latex: '\\text{Supervised (Có nhãn)} \\leftrightarrow \\text{Unsupervised (Không nhãn)}', note: 'Nhóm nghề quản trị mạng, bảo mật, thiết kế web và khoa học dữ liệu.' },
      ]),
    ],
  },
  lit12: {
    description: 'Ngữ Văn 12 (GDPT 2018 · Chuẩn thi Tốt nghiệp THPT 2025): Tiểu thuyết hiện đại, Thơ siêu thực, Kịch–Hài kịch, Phóng sự–Nhật kí, Tác gia Hồ Chí Minh và Đọc hiểu/Nghị luận ngữ liệu ngoài SGK.',
    chapters: [
      ch(1, 'Bài 1–2. Tiểu thuyết hiện đại & Thơ có yếu tố siêu thực', [
        { title: 'Khả năng bao quát của Tiểu thuyết', latex: '\\text{Đa tuyến nhân vật} + \\text{Phản ánh hiện thực xã hội rộng lớn}', note: 'Nhận diện hình ảnh tượng trưng – siêu thực và nhịp điệu thơ hiện đại.' },
      ]),
      ch(2, 'Bài 3–4. Kịch – Hài kịch & Phóng sự – Nhật kí – Hồi kí', [
        { title: 'Thủ pháp trào phúng trong Hài kịch', latex: '\\text{Tình huống trớ trêu} + \\text{Nhân vật lệch chuẩn} \\rightarrow \\text{Tiếng cười phê phán}', note: 'Tính xác thực (phi hư cấu) trong phóng sự và nhật kí.' },
      ]),
      ch(3, 'Bài 5. Tác gia Hồ Chí Minh & Văn bản nghị luận', [
        { title: 'Phong cách chính luận Hồ Chí Minh', latex: '\\text{Ngắn gọn, súc tích} + \\text{Lập luận đanh thép} + \\text{Chứng cứ thực tế}', note: 'Kết hợp lí lẽ sắc bén và cảm xúc chân thành trong Tuyên ngôn Độc lập.' },
      ]),
      ch(4, 'Bài 6. Ôn tập Đọc hiểu & Viết chuẩn Tốt nghiệp THPT 2025', [
        { title: 'Cấu trúc đề Ngữ văn 2025 (100% ngữ liệu ngoài SGK)', latex: '\\text{Đọc hiểu (4đ)} + \\text{Đoạn 200 chữ (2đ)} + \\text{Bài văn 600 chữ (4đ)}', note: 'Nhận diện ngôi kể, biện pháp nói mỉa/nghịch ngữ và triển khai luận điểm.' },
      ]),
    ],
  },
  eng12: {
    description: 'Tiếng Anh 12 (GDPT 2018 · Global Success & Đề THPT 2025): 10 chủ đề hiện đại (AI, Green Living, Urbanisation, Lifelong Learning), Ngữ pháp nâng cao và Kỹ năng Đọc điền–Sắp xếp–Đọc hiểu.',
    chapters: [
      ch(1, 'Unit 1–2. Life Stories We Admire & A Multicultural World', [
        { title: 'Past Simple vs Past Continuous & Articles', latex: '\\text{a / an (không xác định)} \\leftrightarrow \\text{the (xác định)} \\leftrightarrow \\varnothing', note: 'Mạo từ với danh từ đếm được, không đếm được và danh từ riêng.' },
      ]),
      ch(2, 'Unit 3–4. Green Living & Urbanisation', [
        { title: 'Relative Clauses (which) & Double Comparatives', latex: '\\text{The + adj-er } S + V,\\; \\text{the + adj-er } S + V', note: 'Mệnh đề quan hệ bổ nghĩa cả câu với which; câu so sánh kép.' },
      ]),
      ch(3, 'Unit 5–6. The World of Work & Artificial Intelligence', [
        { title: 'Complex Sentences & Active/Passive Causative', latex: '\\text{have + sb + } V_0 \\leftrightarrow \\text{have/get + sth + } V_3/\\text{ed}', note: 'Cấu trúc nhờ vả chủ động và bị động.' },
      ]),
      ch(4, 'Unit 7–8. The World of Mass Media & Wildlife Conservation', [
        { title: 'Adverbial Clauses of Manner, Result & Condition', latex: '\\text{so + adj + that} \\leftrightarrow \\text{such + (a/an) adj + N + that}', note: 'Mệnh đề trạng ngữ chỉ cách thức (as if/as though) và điều kiện.' },
      ]),
      ch(5, 'Unit 9–10. Career Paths & Lifelong Learning (Đề THPT 2025)', [
        { title: 'Phrasal Verbs & Reported Speech Requests/Advice', latex: 'S + \\text{advised/encouraged } O + \\text{to } V_0', note: 'Chiến thuật làm 40 câu/50 phút: tờ rơi, sắp xếp hội thoại/đoạn văn và đọc hiểu.' },
      ]),
    ],
  },
  hist12: {
    description: 'Lịch Sử 12 (GDPT 2018 · Chuẩn thi THPT 2025): Trật tự thế giới sau 1945, ASEAN, Cách mạng tháng Tám & Kháng chiến 1945–1975, Công cuộc Đổi mới 1986–nay, Đối ngoại Việt Nam và Hồ Chí Minh.',
    chapters: [
      ch(1, 'Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh', [
        { title: 'Trật tự hai cực Ianta & Xu thế đa cực', latex: '1945 \\text{ (LHQ và Ianta)} \\rightarrow 1947\\text{–}1989 \\text{ (Chiến tranh lạnh)} \\rightarrow 1991\\text{–nay (Đa cực)}', note: 'Vai trò của Liên hợp quốc và các trung tâm kinh tế–chính trị lớn.' },
      ]),
      ch(2, 'Chủ đề 2. ASEAN – Những chặng đường lịch sử', [
        { title: 'Từ ASEAN 5 đến Cộng đồng ASEAN', latex: '1967 \\text{ (Bangkok)} \\rightarrow 1995 \\text{ (Việt Nam gia nhập)} \\rightarrow 2015 \\text{ (Cộng đồng ASEAN)}', note: 'Ba trụ cột: Chính trị-An ninh, Kinh tế, Văn hóa-Xã hội.' },
      ]),
      ch(3, 'Chủ đề 3. Cách mạng tháng Tám 1945 & Kháng chiến bảo vệ Tổ quốc (1945–nay)', [
        { title: 'Các mốc thắng lợi quyết định', latex: '1945 \\text{ (CMT8)} \\rightarrow 1954 \\text{ (Điện Biên Phủ)} \\rightarrow 1975 \\text{ (Đại thắng mùa Xuân)}', note: 'Cuộc đấu tranh bảo vệ biên giới Tây Nam, phía Bắc và chủ quyền biển đảo.' },
      ]),
      ch(4, 'Chủ đề 4. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay', [
        { title: 'Đường lối Đổi mới toàn diện', latex: '1986 \\text{ (Đại hội VI)} \\rightarrow \\text{Kinh tế thị trường định hướng XHCN} + \\text{Hội nhập quốc tế}', note: 'Thành tựu kinh tế, xã hội, đối ngoại qua gần 40 năm Đổi mới.' },
      ]),
      ch(5, 'Chủ đề 5–6. Lịch sử đối ngoại Việt Nam & Hồ Chí Minh trong lịch sử dân tộc', [
        { title: 'Ngoại giao Việt Nam & Tư tưởng Hồ Chí Minh', latex: '\\text{Độc lập, tự chủ} + \\text{Đa phương hóa, đa dạng hóa}', note: 'Vai trò của Nguyễn Ái Quốc – Hồ Chí Minh trong sự nghiệp giải phóng dân tộc.' },
      ]),
    ],
  },
};

export const GDPT2018_FLASHCARDS: FlashcardItem[] = [
  // Khối 10
  { id: 'fc_math10_1', subjectId: 'math10', grade: 10, chapterNumber: 3, frontTitle: 'Định lí Côsin (Toán 10)', frontPrompt: 'Công thức tính cạnh a trong tam giác ABC biết b, c và góc A?', backTitle: 'Hệ thức Côsin', backExplanation: 'Bình phương một cạnh bằng tổng bình phương hai cạnh kia trừ hai lần tích chúng với côsin góc xen giữa.', backLatex: 'a^2 = b^2 + c^2 - 2bc\\cos A' },
  { id: 'fc_math10_2', subjectId: 'math10', grade: 10, chapterNumber: 4, frontTitle: 'Điều kiện vuông góc hai vectơ', frontPrompt: 'Khi nào hai vectơ a và b vuông góc với nhau?', backTitle: 'Tích vô hướng bằng 0', backExplanation: 'Hai vectơ khác 0 vuông góc khi và chỉ khi tích vô hướng của chúng bằng 0.', backLatex: '\\vec{a} \\perp \\vec{b} \\Leftrightarrow x_1x_2 + y_1y_2 = 0' },
  { id: 'fc_math10_3', subjectId: 'math10', grade: 10, chapterNumber: 9, frontTitle: 'Xác suất cổ điển (Toán 10)', frontPrompt: 'Công thức tính xác suất biến cố A và biến cố đối?', backTitle: 'Định nghĩa cổ điển', backExplanation: 'Tỉ số giữa số kết quả thuận lợi n(A) và tổng số kết quả đồng khả năng n(Ω).', backLatex: 'P(A) = \\frac{n(A)}{n(\\Omega)},\\; P(\\overline{A}) = 1 - P(A)' },

  { id: 'fc_phys10_1', subjectId: 'phys10', grade: 10, chapterNumber: 2, frontTitle: 'Độ dịch chuyển biến đổi đều', frontPrompt: 'Công thức liên hệ vận tốc, gia tốc và độ dịch chuyển không phụ thuộc thời gian?', backTitle: 'Công thức độc lập thời gian', backExplanation: 'Áp dụng cho chuyển động thẳng biến đổi đều với gia tốc a không đổi.', backLatex: 'v^2 - v_0^2 = 2ad' },
  { id: 'fc_phys10_2', subjectId: 'phys10', grade: 10, chapterNumber: 3, frontTitle: 'Moment lực (Vật Lí 10)', frontPrompt: 'Moment lực tác dụng làm quay vật quanh trục được tính thế nào?', backTitle: 'Moment lực M', backExplanation: 'Bằng tích độ lớn lực F và cánh tay đòn d (khoảng cách từ trục quay đến giá của lực).', backLatex: 'M = F \\cdot d\\; (\\text{N}\\cdot\\text{m})' },
  { id: 'fc_phys10_3', subjectId: 'phys10', grade: 10, chapterNumber: 5, frontTitle: 'Động lượng (Vật Lí 10)', frontPrompt: 'Định nghĩa động lượng và hệ quả bảo toàn?', backTitle: 'Động lượng p', backExplanation: 'Trong hệ cô lập, tổng vectơ động lượng của hệ được bảo toàn.', backLatex: '\\vec{p} = m\\vec{v},\\; \\sum \\vec{p}_{\\text{trước}} = \\sum \\vec{p}_{\\text{sau}}' },

  { id: 'fc_chem10_1', subjectId: 'chem10', grade: 10, chapterNumber: 5, frontTitle: 'Biến thiên Enthalpy chuẩn', frontPrompt: 'Dấu của ΔrH°298 phân biệt phản ứng tỏa nhiệt và thu nhiệt như thế nào?', backTitle: 'Nhiệt hóa học (GDPT 2018)', backExplanation: 'ΔrH°298 < 0 là phản ứng tỏa nhiệt; ΔrH°298 > 0 là phản ứng thu nhiệt.', backLatex: '\\Delta_r H^\\circ_{298} < 0 \\text{ (tỏa nhiệt)}' },
  { id: 'fc_chem10_2', subjectId: 'chem10', grade: 10, chapterNumber: 6, frontTitle: 'Quy tắc Van’t Hoff', frontPrompt: 'Công thức tính tốc độ phản ứng khi nhiệt độ tăng từ T1 lên T2?', backTitle: 'Hệ số nhiệt độ γ', backExplanation: 'Khi nhiệt độ tăng thêm 10°C, tốc độ phản ứng tăng lên γ lần (γ thường từ 2 đến 4).', backLatex: '\\frac{v_{T_2}}{v_{T_1}} = \\gamma^{\\frac{T_2 - T_1}{10}}' },
  { id: 'fc_chem10_3', subjectId: 'chem10', grade: 10, chapterNumber: 7, frontTitle: 'Tính oxi hóa nhóm Halogen', frontPrompt: 'Thứ tự giảm dần tính oxi hóa của các đơn chất halogen?', backTitle: 'Nhóm VIIA (Halogen)', backExplanation: 'Từ Fluorine đến Iodine, bán kính tăng dần và tính oxi hóa giảm dần.', backLatex: '\\text{F}_2 > \\text{Cl}_2 > \\text{Br}_2 > \\text{I}_2' },

  { id: 'fc_bio10_1', subjectId: 'bio10', grade: 10, chapterNumber: 1, frontTitle: 'Nguyên tắc bổ sung DNA', frontPrompt: 'Liên kết hydrogen giữa các nucleotide trên hai mạch DNA theo nguyên tắc nào?', backTitle: 'Nguyên tắc bổ sung', backExplanation: 'A liên kết T bằng 2 liên kết hydrogen; G liên kết C bằng 3 liên kết hydrogen.', backLatex: 'A = T,\\; G = C' },
  { id: 'fc_bio10_2', subjectId: 'bio10', grade: 10, chapterNumber: 4, frontTitle: 'Kết quả Nguyên phân', frontPrompt: 'Từ 1 tế bào 2n nguyên phân liên tiếp k lần tạo ra bao nhiêu tế bào con?', backTitle: 'Chu kì tế bào', backExplanation: 'Mỗi lần nguyên phân tạo 2 tế bào con có bộ NST giống hệt tế bào mẹ 2n.', backLatex: 'N = 2^k' },
  { id: 'fc_bio10_3', subjectId: 'bio10', grade: 10, chapterNumber: 6, frontTitle: 'Chu trình nhân lên của Virus', frontPrompt: 'Kể tên 5 giai đoạn nhân lên của virus trong tế bào chủ?', backTitle: '5 giai đoạn chuẩn', backExplanation: 'Hấp phụ -> Xâm nhập -> Tổng hợp -> Lắp ráp -> Giải phóng.', backLatex: '\\text{Hấp phụ} \\rightarrow \\text{Xâm nhập} \\rightarrow \\text{Tổng hợp} \\rightarrow \\text{Lắp ráp} \\rightarrow \\text{Giải phóng}' },

  { id: 'fc_cs10_1', subjectId: 'cs10', grade: 10, chapterNumber: 1, frontTitle: 'Đơn vị đo thông tin', frontPrompt: '1 Byte bằng bao nhiêu bit và 1 KB bằng bao nhiêu Byte?', backTitle: 'Đơn vị dữ liệu số', backExplanation: 'Máy tính dùng hệ nhị phân nên bội số chuẩn là lũy thừa của 2 (2^10 = 1024).', backLatex: '1\\text{ Byte} = 8\\text{ bit},\\; 1\\text{ KB} = 1024\\text{ Byte}' },
  { id: 'fc_cs10_2', subjectId: 'cs10', grade: 10, chapterNumber: 4, frontTitle: 'Ảnh Vector vs Bitmap', frontPrompt: 'Loại ảnh nào phóng to không bị vỡ hình?', backTitle: 'Đồ họa Vector', backExplanation: 'Ảnh vector lưu dưới dạng phương trình toán học của đường nét, không phụ thuộc độ phân giải pixel.', backLatex: '\\text{SVG (Vector)} \\neq \\text{PNG/JPG (Bitmap)}' },
  { id: 'fc_cs10_3', subjectId: 'cs10', grade: 10, chapterNumber: 5, frontTitle: 'Hàm range() trong Python', frontPrompt: 'range(1, 5) sinh ra những số nguyên nào?', backTitle: 'Vòng lặp for trong Python', backExplanation: 'range(start, stop) chạy từ start đến stop - 1.', backLatex: '\\text{range}(1, 5) \\rightarrow [1, 2, 3, 4]' },

  { id: 'fc_lit10_1', subjectId: 'lit10', grade: 10, chapterNumber: 1, frontTitle: 'Đặc trưng Sử thi', frontPrompt: 'Không gian và thời gian trong sử thi mang tính chất gì?', backTitle: 'Sử thi dân gian', backExplanation: 'Không gian sử thi rộng lớn kì vĩ, thời gian quá khứ thiêng liêng gắn với cộng đồng.', backLatex: '\\text{Sử thi} = \\text{Kì vĩ} + \\text{Quá khứ cộng đồng}' },
  { id: 'fc_lit10_2', subjectId: 'lit10', grade: 10, chapterNumber: 2, frontTitle: 'Bố cục Thất ngôn bát cú', frontPrompt: '4 phần bố cục quen thuộc của bài thơ Đường luật 8 câu?', backTitle: 'Đề - Thực - Luận - Kết', backExplanation: 'Mỗi phần gồm 2 câu; câu 3-4 và 5-6 thường đối xứng chặt chẽ.', backLatex: '\\text{Đề (1-2)} \\rightarrow \\text{Thực (3-4)} \\rightarrow \\text{Luận (5-6)} \\rightarrow \\text{Kết (7-8)}' },
  { id: 'fc_lit10_3', subjectId: 'lit10', grade: 10, chapterNumber: 3, frontTitle: 'Thành tố Văn nghị luận', frontPrompt: 'Mối quan hệ giữa Luận đề, Luận điểm, Lí lẽ và Bằng chứng?', backTitle: 'Lập luận nghị luận', backExplanation: 'Luận đề là vấn đề trung tâm, triển khai thành các luận điểm và chứng minh bằng lí lẽ + bằng chứng.', backLatex: '\\text{Luận đề} \\rightarrow \\text{Luận điểm} \\rightarrow \\text{Lí lẽ} + \\text{Bằng chứng}' },

  { id: 'fc_eng10_1', subjectId: 'eng10', grade: 10, chapterNumber: 1, frontTitle: 'Passive Voice (Câu bị động)', frontPrompt: 'Cấu trúc bị động tổng quát trong tiếng Anh?', backTitle: 'Be + Past Participle', backExplanation: 'Chia động từ "be" theo thì của câu chủ động và đưa động từ chính về V3/ed.', backLatex: 'S + \\text{be} + V_3/\\text{ed} + (\\text{by } O)' },
  { id: 'fc_eng10_2', subjectId: 'eng10', grade: 10, chapterNumber: 4, frontTitle: 'Relative Pronouns (Đại từ quan hệ)', frontPrompt: 'Khi nào dùng "who", "which" và "whose"?', backTitle: 'Mệnh đề quan hệ', backExplanation: 'who thay cho người (chủ ngữ), which thay cho vật, whose chỉ sở hữu.', backLatex: '\\text{who (người)} \\cdot \\text{which (vật)} \\cdot \\text{whose (sở hữu)}' },
  { id: 'fc_eng10_3', subjectId: 'eng10', grade: 10, chapterNumber: 5, frontTitle: 'Second Conditional', frontPrompt: 'Cấu trúc câu điều kiện loại 2 diễn tả giả định ở hiện tại?', backTitle: 'If + V2/ed, would + V0', backExplanation: 'Dùng "were" cho mọi ngôi của động từ to be trong mệnh đề If trang trọng.', backLatex: '\\text{If } S + V_2/\\text{ed},\\; S + \\text{would} + V_0' },

  { id: 'fc_hist10_1', subjectId: 'hist10', grade: 10, chapterNumber: 1, frontTitle: 'Sử liệu gốc', frontPrompt: 'Thế nào là sử liệu gốc (sử liệu trực tiếp)?', backTitle: 'Nguồn sử liệu đáng tin cậy nhất', backExplanation: 'Là tư liệu ra đời ngay trong thời điểm sự kiện diễn ra (văn bản, hiện vật, nhật kí đương thời).', backLatex: '\\text{Sử liệu gốc} = \\text{Tư liệu đương thời}' },
  { id: 'fc_hist10_2', subjectId: 'hist10', grade: 10, chapterNumber: 3, frontTitle: '4 cuộc Cách mạng công nghiệp', frontPrompt: 'Đặc trưng công nghệ cốt lõi của CMCN lần 1, 2, 3, 4?', backTitle: 'Tiến trình CMCN', backExplanation: '1.0: Cơ khí hóa (hơi nước); 2.0: Điện khí hóa; 3.0: Tự động hóa/CNTT; 4.0: AI, IoT, Big Data.', backLatex: '1.0 \\text{ (Hơi nước)} \\rightarrow 2.0 \\text{ (Điện)} \\rightarrow 3.0 \\text{ (Máy tính)} \\rightarrow 4.0 \\text{ (AI)}' },
  { id: 'fc_hist10_3', subjectId: 'hist10', grade: 10, chapterNumber: 5, frontTitle: 'Văn minh cổ Việt Nam', frontPrompt: '3 nền văn minh cổ lớn trên lãnh thổ Việt Nam trước thế kỉ X?', backTitle: 'Văn Lang–Âu Lạc, Chăm-pa, Phù Nam', backExplanation: 'Tương ứng ở lưu vực sông Hồng (Bắc Bộ), duyên hải miền Trung và đồng bằng sông Cửu Long.', backLatex: '\\text{Văn Lang–Âu Lạc} + \\text{Chăm-pa} + \\text{Phù Nam}' },

  // Khối 11
  { id: 'fc_math11_1', subjectId: 'math11', grade: 11, chapterNumber: 2, frontTitle: 'Cấp số cộng & Cấp số nhân', frontPrompt: 'Công thức số hạng tổng quát un của CSC và vn của CSN?', backTitle: 'CSC (d) & CSN (q)', backExplanation: 'CSC cộng thêm (n-1)d; CSN nhân với q^(n-1).', backLatex: 'u_n = u_1 + (n-1)d,\\; v_n = v_1 q^{n-1}' },
  { id: 'fc_math11_2', subjectId: 'math11', grade: 11, chapterNumber: 8, frontTitle: 'Quy tắc nhân xác suất độc lập', frontPrompt: 'Nếu A và B là hai biến cố độc lập, P(A ∩ B) bằng gì?', backTitle: 'Biến cố độc lập', backExplanation: 'Việc xảy ra biến cố này không làm ảnh hưởng xác suất xảy ra biến cố kia.', backLatex: 'P(A \\cap B) = P(A) \\cdot P(B)' },
  { id: 'fc_math11_3', subjectId: 'math11', grade: 11, chapterNumber: 9, frontTitle: 'Tiếp tuyến tại điểm M(x0; y0)', frontPrompt: 'Phương trình tiếp tuyến của đồ thị y = f(x) tại hoành độ x0?', backTitle: 'Hệ số góc k = f\'(x0)', backExplanation: 'Đạo hàm tại tiếp điểm chính là hệ số góc của tiếp tuyến.', backLatex: 'y = f\'(x_0)(x - x_0) + f(x_0)' },

  { id: 'fc_phys11_1', subjectId: 'phys11', grade: 11, chapterNumber: 1, frontTitle: 'Gia tốc dao động điều hòa', frontPrompt: 'Liên hệ giữa gia tốc a và li độ x trong dao động điều hòa?', backTitle: 'Lực kéo về tỉ lệ -x', backExplanation: 'Gia tốc luôn hướng về vị trí cân bằng và tỉ lệ với li độ.', backLatex: 'a = -\\omega^2 x' },
  { id: 'fc_phys11_2', subjectId: 'phys11', grade: 11, chapterNumber: 2, frontTitle: 'Khoảng vân giao thoa Y-âng', frontPrompt: 'Công thức tính khoảng vân i trong giao thoa ánh sáng hai khe Y-âng?', backTitle: 'Khoảng vân i', backExplanation: 'Khoảng cách giữa hai vân sáng (hoặc hai vân tối) liên tiếp.', backLatex: 'i = \\frac{\\lambda D}{a}' },
  { id: 'fc_phys11_3', subjectId: 'phys11', grade: 11, chapterNumber: 4, frontTitle: 'Định luật Ohm toàn mạch', frontPrompt: 'Cường độ dòng điện trong mạch kín có nguồn (E, r) và điện trở ngoài RN?', backTitle: 'Toàn mạch', backExplanation: 'Cường độ dòng điện bằng suất điện động chia tổng điện trở trong và ngoài.', backLatex: 'I = \\frac{\\mathcal{E}}{R_N + r}' },

  { id: 'fc_chem11_1', subjectId: 'chem11', grade: 11, chapterNumber: 1, frontTitle: 'Tính pH dung dịch', frontPrompt: 'Công thức tính pH theo nồng độ ion [H+] và ngưỡng môi trường ở 25°C?', backTitle: 'Thang đo pH', backExplanation: 'pH < 7: acid; pH = 7: trung tính; pH > 7: base.', backLatex: '\\text{pH} = -\\log[\\text{H}^+]' },
  { id: 'fc_chem11_2', subjectId: 'chem11', grade: 11, chapterNumber: 3, frontTitle: 'Phổ khối lượng (MS)', frontPrompt: 'Giá trị m/z của peak ion phân tử [M+] trên phổ MS cho biết đại lượng nào?', backTitle: 'Xác định phân tử khối', backExplanation: 'Trong GDPT 2018, phổ MS dùng để xác định khối lượng phân tử M của hợp chất hữu cơ.', backLatex: 'M = (m/z)_{\\text{max}}' },
  { id: 'fc_chem11_3', subjectId: 'chem11', grade: 11, chapterNumber: 4, frontTitle: 'Quy tắc Markovnikov', frontPrompt: 'Khi cộng HX vào alkene bất đối xứng, nguyên tử H ưu tiên cộng vào đâu?', backTitle: 'Quy tắc cộng chọn lọc', backExplanation: 'H ưu tiên cộng vào carbon nối đôi có nhiều H hơn (giàu H hơn), X vào carbon ít H hơn.', backLatex: '\\text{R–CH=CH}_2 + \\text{HX} \\rightarrow \\text{R–CHX–CH}_3' },

  { id: 'fc_bio11_1', subjectId: 'bio11', grade: 11, chapterNumber: 1, frontTitle: 'Quang hợp C3, C4, CAM', frontPrompt: 'Thực vật CAM thích nghi môi trường khô hạn bằng cách mở khí khổng khi nào?', backTitle: 'Cố định CO2 ban đêm', backExplanation: 'Thực vật CAM (xương rồng, dứa) mở khí khổng ban đêm để lấy CO2, ban ngày đóng khí khổng tránh mất nước.', backLatex: '\\text{CAM: Mở khí khổng ban đêm}' },
  { id: 'fc_bio11_2', subjectId: 'bio11', grade: 11, chapterNumber: 2, frontTitle: 'Truyền tin qua Xináp', frontPrompt: 'Xung thần kinh truyền qua xináp hóa học theo chiều nào?', backTitle: 'Truyền một chiều', backExplanation: 'Chỉ truyền từ màng trước (có bóng chứa chất trung gian hóa học) sang màng sau (có thụ thể).', backLatex: '\\text{Màng trước} \\rightarrow \\text{Khe xináp} \\rightarrow \\text{Màng sau}' },
  { id: 'fc_bio11_3', subjectId: 'bio11', grade: 11, chapterNumber: 4, frontTitle: 'Thụ tinh kép ở thực vật', frontPrompt: 'Kết quả của hai lần thụ tinh trong túi phôi thực vật hạt kín?', backTitle: 'Hợp tử (2n) & Nội nhũ (3n)', backExplanation: '1 tinh tử (n) + trứng (n) = hợp tử (2n); 1 tinh tử (n) + nhân cực (2n) = nội nhũ (3n).', backLatex: 'n + n = 2n;\\; n + 2n = 3n' },

  { id: 'fc_cs11_1', subjectId: 'cs11', grade: 11, chapterNumber: 1, frontTitle: 'Bảng chân trị cổng logic', frontPrompt: 'Kết quả của phép toán AND(1, 0) và OR(1, 0)?', backTitle: 'Cổng logic số', backExplanation: 'AND chỉ cho 1 khi cả hai đầu vào bằng 1; OR cho 1 khi có ít nhất một đầu vào bằng 1.', backLatex: '1 \\land 0 = 0,\\; 1 \\lor 0 = 1' },
  { id: 'fc_cs11_2', subjectId: 'cs11', grade: 11, chapterNumber: 3, frontTitle: 'Khóa chính & Khóa ngoại SQL', frontPrompt: 'Phân biệt Primary Key và Foreign Key trong CSDL quan hệ?', backTitle: 'Ràng buộc toàn vẹn', backExplanation: 'Primary Key định danh duy nhất mỗi bản ghi trong bảng; Foreign Key tham chiếu tới Primary Key của bảng khác.', backLatex: '\\text{FK} \\rightarrow \\text{PK (bảng tham chiếu)}' },
  { id: 'fc_cs11_3', subjectId: 'cs11', grade: 11, chapterNumber: 4, frontTitle: 'Tìm kiếm nhị phân', frontPrompt: 'Điều kiện bắt buộc để áp dụng thuật toán tìm kiếm nhị phân là gì?', backTitle: 'Dữ liệu đã sắp xếp', backExplanation: 'Dãy dữ liệu phải được sắp xếp theo thứ tự tăng/giảm dần; độ phức tạp O(log2 n).', backLatex: 'O(\\log_2 n)' },

  { id: 'fc_lit11_1', subjectId: 'lit11', grade: 11, chapterNumber: 1, frontTitle: 'Điểm nhìn trần thuật', frontPrompt: 'Ý nghĩa của việc thay đổi điểm nhìn từ bên ngoài vào bên trong nhân vật?', backTitle: 'Khám phá tâm lí', backExplanation: 'Giúp người đọc thâm nhập sâu vào dòng nội tâm, suy nghĩ và xung đột thầm kín của nhân vật.', backLatex: '\\text{Điểm nhìn bên trong} \\Rightarrow \\text{Chiều sâu tâm lí}' },
  { id: 'fc_lit11_2', subjectId: 'lit11', grade: 11, chapterNumber: 2, frontTitle: 'Yếu tố tượng trưng trong thơ', frontPrompt: 'Hình ảnh tượng trưng khác hình ảnh miêu tả thông thường ở điểm nào?', backTitle: 'Tính đa nghĩa & gợi mở', backExplanation: 'Hình ảnh tượng trưng vừa cụ thể vừa gợi lên những ý niệm trừu tượng, cảm xúc và triết lí sâu xa.', backLatex: '\\text{Cụ thể} \\rightarrow \\text{Ý niệm trừu tượng}' },
  { id: 'fc_lit11_3', subjectId: 'lit11', grade: 11, chapterNumber: 4, frontTitle: 'Xung đột trong Bi kịch', frontPrompt: 'Bản chất xung đột tạo nên tính bi kịch là gì?', backTitle: 'Khát vọng vs Thực tại', backExplanation: 'Sự va chạm không thể điều hòa giữa khát vọng cao đẹp của con người với hoàn cảnh nghiệt ngã hoặc định mệnh.', backLatex: '\\text{Khát vọng cao đẹp} \\leftrightarrow \\text{Thực tại nghiệt ngã}' },

  { id: 'fc_eng11_1', subjectId: 'eng11', grade: 11, chapterNumber: 1, frontTitle: 'Stative / Linking Verbs', frontPrompt: 'Sau các động từ liên kết (seem, feel, look, sound) dùng tính từ hay trạng từ?', backTitle: 'Linking Verb + Adjective', backExplanation: 'Động từ liên kết miêu tả trạng thái chủ ngữ nên đi với tính từ (e.g., You look tired).', backLatex: '\\text{Linking Verb} + \\text{Adjective}' },
  { id: 'fc_eng11_2', subjectId: 'eng11', grade: 11, chapterNumber: 3, frontTitle: 'Participle Clauses', frontPrompt: 'Phân biệt rút gọn mệnh đề bằng V-ing và V3/ed?', backTitle: 'Chủ động vs Bị động', backExplanation: 'Dùng V-ing (Present Participle) cho nghĩa chủ động; dùng V3/ed (Past Participle) cho nghĩa bị động.', backLatex: 'V\\text{-ing (Active)} \\leftrightarrow V_3/\\text{ed (Passive)}' },
  { id: 'fc_eng11_3', subjectId: 'eng11', grade: 11, chapterNumber: 4, frontTitle: 'Cleft Sentences (Câu chẻ)', frontPrompt: 'Cấu trúc câu chẻ nhấn mạnh một thành phần trong câu?', backTitle: 'It is/was ... that/who ...', backExplanation: 'Dùng để nhấn mạnh chủ ngữ, tân ngữ hoặc trạng ngữ trong câu.', backLatex: '\\text{It is/was } + X + \\text{that/who} + \\dots' },

  { id: 'fc_hist11_1', subjectId: 'hist11', grade: 11, chapterNumber: 1, frontTitle: 'Mục tiêu Cách mạng tư sản', frontPrompt: 'Nhiệm vụ dân tộc và dân chủ của các cuộc cách mạng tư sản?', backTitle: 'Lật đổ phong kiến/thực dân', backExplanation: 'Xóa bỏ chế độ phong kiến hoặc ách thống trị thực dân, xác lập nhà nước tư sản.', backLatex: '\\text{Dân tộc + Dân chủ} \\Rightarrow \\text{Mở đường CNTB}' },
  { id: 'fc_hist11_2', subjectId: 'hist11', grade: 11, chapterNumber: 4, frontTitle: 'Chiến thắng Bạch Đằng & Chi Lăng', frontPrompt: 'Điểm chung về nghệ thuật quân sự của kháng chiến chống ngoại xâm thời phong kiến?', backTitle: 'Lấy ít địch nhiều', backExplanation: 'Chủ động đánh vào chỗ yếu, tận dụng địa hình hiểm trở và phát huy sức mạnh toàn dân.', backLatex: '\\text{Toàn dân} + \\text{Địa hình} + \\text{Thời cơ}' },
  { id: 'fc_hist11_3', subjectId: 'hist11', grade: 11, chapterNumber: 5, frontTitle: 'Chủ quyền Biển Đông', frontPrompt: 'Hai quần đảo trọng yếu thuộc chủ quyền Việt Nam ở Biển Đông?', backTitle: 'Hoàng Sa và Trường Sa', backExplanation: 'Nhà nước phong kiến Việt Nam (từ chúa Nguyễn đến triều Nguyễn) đã xác lập và thực thi chủ quyền liên tục, hòa bình.', backLatex: '\\text{Hoàng Sa (Đà Nẵng)} \\cdot \\text{Trường Sa (Khánh Hòa)}' },

  // Khối 12
  { id: 'fc_math12_1', subjectId: 'math12', grade: 12, chapterNumber: 1, frontTitle: 'Tiệm cận xiên của đồ thị', frontPrompt: 'Cách tìm hệ số a, b của đường tiệm cận xiên y = ax + b?', backTitle: 'Toán 12 GDPT 2018', backExplanation: 'Tính a = lim f(x)/x và b = lim [f(x) - ax] khi x tiến ra vô cực (với a ≠ 0).', backLatex: 'a = \\lim_{x\\to\\pm\\infty}\\frac{f(x)}{x},\\; b = \\lim_{x\\to\\pm\\infty}[f(x)-ax]' },
  { id: 'fc_math12_2', subjectId: 'math12', grade: 12, chapterNumber: 3, frontTitle: 'Phương sai mẫu ghép nhóm', frontPrompt: 'Công thức tính phương sai s² của mẫu số liệu ghép nhóm?', backTitle: 'Thống kê Lớp 12', backExplanation: 'Với ci là giá trị đại diện nhóm i, ni là tần số nhóm i, n là cỡ mẫu.', backLatex: 's^2 = \\frac{1}{n}\\sum_{i=1}^k n_i(c_i - \\bar{x})^2' },
  { id: 'fc_math12_3', subjectId: 'math12', grade: 12, chapterNumber: 6, frontTitle: 'Công thức Bayes', frontPrompt: 'Công thức tính xác suất hậu nghiệm P(B | A)?', backTitle: 'Xác suất có điều kiện 12', backExplanation: 'Dùng khi cần đảo ngược điều kiện từ P(A | B) sang P(B | A).', backLatex: 'P(B \\mid A) = \\frac{P(B)P(A \\mid B)}{P(A)}' },

  { id: 'fc_phys12_1', subjectId: 'phys12', grade: 12, chapterNumber: 1, frontTitle: 'Nguyên lí I Nhiệt động lực học', frontPrompt: 'Hệ thức nguyên lí I nhiệt động lực học và quy ước dấu của Q, A?', backTitle: 'Độ biến thiên nội năng', backExplanation: 'Q > 0 khi hệ nhận nhiệt; A > 0 khi hệ nhận công từ bên ngoài.', backLatex: '\\Delta U = A + Q' },
  { id: 'fc_phys12_2', subjectId: 'phys12', grade: 12, chapterNumber: 2, frontTitle: 'Áp suất khí theo mô hình động học', frontPrompt: 'Liên hệ giữa áp suất p, mật độ phân tử μ và động năng trung bình?', backTitle: 'Khí lí tưởng (Lớp 12)', backExplanation: 'Động năng tịnh tiến trung bình của phân tử khí chỉ phụ thuộc nhiệt độ tuyệt đối T.', backLatex: 'p = \\frac{1}{3}\\mu m\\overline{v^2},\\; \\overline{E_d} = \\frac{3}{2}k_B T' },
  { id: 'fc_phys12_3', subjectId: 'phys12', grade: 12, chapterNumber: 4, frontTitle: 'Định luật Phóng xạ', frontPrompt: 'Số hạt nhân còn lại sau thời gian t với chu kì bán rã T?', backTitle: 'Phân rã phóng xạ', backExplanation: 'Sau mỗi chu kì bán rã T, một nửa số hạt nhân phóng xạ ban đầu bị phân rã.', backLatex: 'N(t) = N_0 2^{-t/T} = N_0 e^{-\\lambda t}' },

  { id: 'fc_chem12_1', subjectId: 'chem12', grade: 12, chapterNumber: 5, frontTitle: 'Suất điện động chuẩn Pin Galvani', frontPrompt: 'Công thức tính E°pin từ thế điện cực chuẩn của hai điện cực?', backTitle: 'Pin điện hóa (GDPT 2018)', backExplanation: 'Bằng thế điện cực chuẩn của cực dương (catot) trừ thế điện cực chuẩn của cực âm (anot).', backLatex: 'E^\\circ_{\\text{pin}} = E^\\circ_{\\text{catot}} - E^\\circ_{\\text{anot}}' },
  { id: 'fc_chem12_2', subjectId: 'chem12', grade: 12, chapterNumber: 5, frontTitle: 'Định luật Faraday điện phân', frontPrompt: 'Công thức tính khối lượng chất thu được ở điện cực khi điện phân?', backTitle: 'Điện phân (F = 96485 C/mol)', backExplanation: 'Với A là khối lượng mol nguyên tử, I cường độ dòng (A), t thời gian (s), n số electron trao đổi.', backLatex: 'm = \\frac{A I t}{n F}' },
  { id: 'fc_chem12_3', subjectId: 'chem12', grade: 12, chapterNumber: 8, frontTitle: 'Thành phần Phức chất', frontPrompt: 'Một phức chất gồm hai thành phần cơ bản nào?', backTitle: 'Phức chất (Mới ở GDPT 2018)', backExplanation: 'Gồm nguyên tử trung tâm (thường là ion kim loại chuyển tiếp) và các phối tử (ligand) cho cặp electron.', backLatex: '[\\text{M}(\\text{L})_n]^{q}' },

  { id: 'fc_bio12_1', subjectId: 'bio12', grade: 12, chapterNumber: 1, frontTitle: 'Cấu trúc Operon Lac', frontPrompt: 'Operon Lac ở E. coli gồm những vùng trình tự nào?', backTitle: 'Điều hòa biểu hiện gene', backExplanation: 'Gồm vùng khởi động (P), vùng vận hành (O) và cụm 3 gene cấu trúc lacZ, lacY, lacA.', backLatex: '\\text{P} \\cdot \\text{O} \\cdot (\\text{lacZ} + \\text{lacY} + \\text{lacA})' },
  { id: 'fc_bio12_2', subjectId: 'bio12', grade: 12, chapterNumber: 4, frontTitle: 'Cân bằng Hardy–Weinberg', frontPrompt: 'Cấu trúc di truyền quần thể cân bằng với 2 allele A (tần số p) và a (tần số q)?', backTitle: 'Di truyền quần thể 12', backExplanation: 'Điều kiện: quần thể lớn, ngẫu phối, không đột biến, không chọn lọc tự nhiên, không di nhập gene.', backLatex: 'p^2 AA + 2pq Aa + q^2 aa = 1' },
  { id: 'fc_bio12_3', subjectId: 'bio12', grade: 12, chapterNumber: 6, frontTitle: 'Hiệu suất sinh thái', frontPrompt: 'Năng lượng truyền từ bậc dinh dưỡng này lên bậc cao hơn khoảng bao nhiêu %?', backTitle: 'Thất thoát năng lượng ~90%', backExplanation: 'Phần lớn năng lượng bị mất qua hô hấp, tỏa nhiệt và chất thải; hiệu suất sinh thái thường chỉ ~10%.', backLatex: 'H = \\frac{E_{n+1}}{E_n} \\cdot 100\\% \\approx 10\\%' },

  { id: 'fc_cs12_1', subjectId: 'cs12', grade: 12, chapterNumber: 1, frontTitle: 'Trí tuệ nhân tạo (AI)', frontPrompt: 'Phân biệt AI hẹp (ANI) và AI tổng quát (AGI)?', backTitle: 'Trí tuệ nhân tạo 12', backExplanation: 'AI hẹp giỏi một nhiệm vụ cụ thể (dịch máy, nhận dạng mặt); AI tổng quát có năng lực nhận thức đa lĩnh vực như người.', backLatex: '\\text{ANI (Chuyên biệt)} \\leftrightarrow \\text{AGI (Tổng quát)}' },
  { id: 'fc_cs12_2', subjectId: 'cs12', grade: 12, chapterNumber: 2, frontTitle: 'Switch vs Router', frontPrompt: 'Phân biệt chức năng của Switch và Router trong mạng máy tính?', backTitle: 'Thiết bị mạng 12', backExplanation: 'Switch kết nối các máy trong cùng mạng LAN (theo địa chỉ MAC); Router định tuyến gói tin giữa các mạng khác nhau (theo IP).', backLatex: '\\text{Switch (LAN/MAC)} \\leftrightarrow \\text{Router (WAN/IP)}' },
  { id: 'fc_cs12_3', subjectId: 'cs12', grade: 12, chapterNumber: 4, frontTitle: 'Mô hình hộp CSS (Box Model)', frontPrompt: '4 lớp từ trong ra ngoài của CSS Box Model?', backTitle: 'CSS Box Model', backExplanation: 'Nội dung (Content) -> Đệm trong (Padding) -> Viền (Border) -> Lề ngoài (Margin).', backLatex: '\\text{Content} \\rightarrow \\text{Padding} \\rightarrow \\text{Border} \\rightarrow \\text{Margin}' },

  { id: 'fc_lit12_1', subjectId: 'lit12', grade: 12, chapterNumber: 4, frontTitle: 'Đề Ngữ văn Tốt nghiệp THPT 2025', frontPrompt: 'Điểm thay đổi lớn nhất về ngữ liệu của đề thi Ngữ văn từ năm 2025?', backTitle: '100% Ngữ liệu ngoài SGK', backExplanation: 'Ngữ liệu phần Đọc hiểu không lấy từ các văn bản đã học trong sách giáo khoa để chống học tủ.', backLatex: '\\text{Đọc hiểu (4đ)} + \\text{Đoạn 200 chữ (2đ)} + \\text{Bài 600 chữ (4đ)}' },
  { id: 'fc_lit12_2', subjectId: 'lit12', grade: 12, chapterNumber: 2, frontTitle: 'Thủ pháp Nói mỉa & Nghịch ngữ', frontPrompt: 'Nói mỉa trong văn bản văn học/nghị luận là gì?', backTitle: 'Tiếng Việt 12', backExplanation: 'Dùng từ ngữ mang nghĩa tích cực bề mặt để châm biếm, phê phán đối tượng ở tầng nghĩa hàm ẩn.', backLatex: '\\text{Bề mặt (Khen)} \\leftrightarrow \\text{Hàm ẩn (Châm biếm)}' },
  { id: 'fc_lit12_3', subjectId: 'lit12', grade: 12, chapterNumber: 3, frontTitle: 'Văn chính luận Hồ Chí Minh', frontPrompt: 'Đặc điểm nổi bật làm nên sức thuyết phục trong văn chính luận Hồ Chí Minh?', backTitle: 'Tác gia Hồ Chí Minh', backExplanation: 'Lập luận ngắn gọn, súc tích, bằng chứng lịch sử xác thực và hướng tới đối tượng tiếp nhận cụ thể.', backLatex: '\\text{Ngắn gọn} + \\text{Súc tích} + \\text{Đanh thép}' },

  { id: 'fc_eng12_1', subjectId: 'eng12', grade: 12, chapterNumber: 2, frontTitle: 'Double Comparatives (So sánh kép)', frontPrompt: 'Cấu trúc "Càng... càng..." trong tiếng Anh 12?', backTitle: 'The + comparative..., the + comparative...', backExplanation: 'Cả hai vế đều bắt đầu bằng "The + dạng so sánh hơn" để diễn tả sự biến thiên tương quan.', backLatex: '\\text{The more } S_1 V_1,\\; \\text{the better } S_2 V_2' },
  { id: 'fc_eng12_2', subjectId: 'eng12', grade: 12, chapterNumber: 3, frontTitle: 'Causative Form (Thể sai khiến)', frontPrompt: 'Phân biệt cấu trúc have someone do sth và have something done?', backTitle: 'Chủ động vs Bị động', backExplanation: 'Nhờ ai làm gì: have + O(người) + V0; Có cái gì được làm: have/get + O(vật) + V3/ed.', backLatex: '\\text{have sb } V_0 \\leftrightarrow \\text{have/get sth } V_3/\\text{ed}' },
  { id: 'fc_eng12_3', subjectId: 'eng12', grade: 12, chapterNumber: 5, frontTitle: 'Đề Tiếng Anh THPT 2025', frontPrompt: 'Tổng số câu và thời gian làm bài môn Tiếng Anh thi Tốt nghiệp THPT 2025?', backTitle: '40 câu / 50 phút', backExplanation: 'Gồm đọc điền tờ rơi/thông báo, sắp xếp hội thoại/đoạn văn, hoàn thành câu theo ngữ cảnh và 2 bài đọc hiểu.', backLatex: '40\\text{ câu} / 50\\text{ phút}' },

  { id: 'fc_hist12_1', subjectId: 'hist12', grade: 12, chapterNumber: 1, frontTitle: 'Trật tự hai cực Ianta (1945–1991)', frontPrompt: 'Hai siêu cường chi phối Trật tự thế giới Ianta sau Thế chiến II?', backTitle: 'Liên Xô và Mỹ', backExplanation: 'Trật tự Ianta sụp đổ năm 1991 khi Liên Xô tan rã, chuyển dần sang xu thế đa cực.', backLatex: '\\text{Liên Xô} \\leftrightarrow \\text{Mỹ (1945–1991)}' },
  { id: 'fc_hist12_2', subjectId: 'hist12', grade: 12, chapterNumber: 2, frontTitle: 'Ba trụ cột Cộng đồng ASEAN', frontPrompt: 'Cộng đồng ASEAN thành lập năm 2015 dựa trên 3 trụ cột nào?', backTitle: 'APSC · AEC · ASCC', backExplanation: 'Cộng đồng Chính trị–An ninh (APSC), Cộng đồng Kinh tế (AEC) và Cộng đồng Văn hóa–Xã hội (ASCC).', backLatex: '\\text{Chính trị–AN} + \\text{Kinh tế} + \\text{Văn hóa–XH}' },
  { id: 'fc_hist12_3', subjectId: 'hist12', grade: 12, chapterNumber: 4, frontTitle: 'Công cuộc Đổi mới 1986', frontPrompt: 'Đại hội nào của Đảng Cộng sản Việt Nam khởi xướng công cuộc Đổi mới?', backTitle: 'Đại hội VI (12/1986)', backExplanation: 'Trọng tâm là đổi mới tư duy kinh tế, xóa bỏ cơ chế bao cấp, phát triển kinh tế nhiều thành phần.', backLatex: '\\text{Đại hội VI (1986)} \\Rightarrow \\text{Đổi mới toàn diện}' },
];

/**
 * Upgrade legacy placeholder subjects (`Chương 1 (Mẫu)` with empty formulas)
 * while preserving any custom chapters edited by admins or teachers.
 */
export function upgradePlaceholderSubjects(
  subjects: Subject[],
  templateSubjects: Subject[]
): Subject[] {
  const templateById = new Map(templateSubjects.map((s) => [s.id, s]));
  return subjects.map((subj) => {
    const tpl = templateById.get(subj.id);
    if (!tpl) return subj;
    const isPlaceholder =
      subj.chapters.length === 1 &&
      subj.chapters[0]?.title === 'Chương 1 (Mẫu)' &&
      (subj.chapters[0]?.formulas?.length ?? 0) === 0;
    if (!isPlaceholder) return subj;
    return {
      ...subj,
      description: tpl.description,
      chapters: structuredClone(tpl.chapters),
    };
  });
}
