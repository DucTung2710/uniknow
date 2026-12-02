import type { DifficultyTier, GradeLevel, Question, TrueFalseClusterStatement } from '../types';

const mc = (
  id: string,
  subjectId: string,
  grade: GradeLevel,
  chapterNumber: number,
  topicName: string,
  contentTemplate: string,
  options: [string, string, string, string],
  correctIdx: 0 | 1 | 2 | 3,
  explanationText: string,
  difficultyTier: DifficultyTier = 2
): Question => ({
  id,
  subjectId,
  grade,
  chapterNumber,
  topicName,
  examSection: 'PHAN_I',
  questionType: 'MULTIPLE_CHOICE',
  difficultyTier,
  estimatedSeconds: difficultyTier >= 3 ? 75 : 45,
  textbookSet: 'KNTT',
  isParameterized: false,
  contentTemplate,
  staticOptions: (['a', 'b', 'c', 'd'] as const).map((oid, i) => ({
    id: oid,
    text: options[i],
    isCorrect: i === correctIdx,
  })),
  explanationText,
  isVerified: true,
});

const tf = (
  id: string,
  subjectId: string,
  grade: GradeLevel,
  chapterNumber: number,
  topicName: string,
  contentTemplate: string,
  statements: [
    [string, boolean, string],
    [string, boolean, string],
    [string, boolean, string],
    [string, boolean, string]
  ],
  explanationText: string,
  difficultyTier: DifficultyTier = 3
): Question => {
  const ids: ('a' | 'b' | 'c' | 'd')[] = ['a', 'b', 'c', 'd'];
  const statementsPayload: TrueFalseClusterStatement[] = statements.map(([text, isTrue, explanation], i) => ({
    id: ids[i],
    text,
    isTrue,
    explanation,
  }));
  return {
    id,
    subjectId,
    grade,
    chapterNumber,
    topicName,
    examSection: 'PHAN_II',
    questionType: 'TRUE_FALSE_CLUSTER',
    difficultyTier,
    estimatedSeconds: 150,
    textbookSet: 'KNTT',
    isParameterized: false,
    contentTemplate,
    statementsPayload,
    explanationText,
    isVerified: true,
  };
};

const sa = (
  id: string,
  subjectId: string,
  grade: GradeLevel,
  chapterNumber: number,
  topicName: string,
  contentTemplate: string,
  correctShortAnswer: number,
  explanationText: string,
  shortAnswerTolerance = 0.01,
  difficultyTier: DifficultyTier = 3
): Question => ({
  id,
  subjectId,
  grade,
  chapterNumber,
  topicName,
  examSection: 'PHAN_III',
  questionType: 'SHORT_ANSWER',
  difficultyTier,
  estimatedSeconds: 90,
  textbookSet: 'KNTT',
  isParameterized: false,
  contentTemplate,
  correctShortAnswer,
  shortAnswerTolerance,
  explanationText,
  isVerified: true,
});

export const GDPT2018_QUESTION_BANK: Question[] = [
  // ============================================================================
  // KHỐI 10 — TOÁN, LÍ, HÓA, SINH, TIN, VĂN, ANH, SỬ
  // ============================================================================
  mc('qb_math10_mc1', 'math10', 10, 4, 'Vectơ trong mặt phẳng', 'Cho hai vectơ $\\vec{a} = (2; -3)$ và $\\vec{b} = (6; m)$. Giá trị của $m$ để $\\vec{a} \\perp \\vec{b}$ là:', ['$m = 4$', '$m = -4$', '$m = 9$', '$m = -9$'], 0, 'Hai vectơ vuông góc khi $\\vec{a}\\cdot\\vec{b} = 2\\cdot 6 + (-3)m = 0 \\Leftrightarrow m = 4$.', 2),
  mc('qb_math10_mc2', 'math10', 10, 9, 'Xác suất cổ điển', 'Gieo một con xúc xắc cân đối đồng chất một lần. Xác suất để xuất hiện mặt có số chấm là số nguyên tố bằng:', ['$\\frac{1}{2}$', '$\\frac{1}{3}$', '$\\frac{2}{3}$', '$\\frac{1}{6}$'], 0, 'Các mặt nguyên tố là $\\{2; 3; 5\\}$ gồm $3$ kết quả trên $6$, nên $P = \\frac{3}{6} = \\frac{1}{2}$.', 1),
  tf('qb_math10_tf1', 'math10', 10, 5, 'Mẫu số liệu không ghép nhóm', 'Cho mẫu số liệu chiều cao (cm) của $5$ học sinh: $160; 162; 165; 168; 170$. Xét tính đúng sai:', [
    ['Số trung bình cộng của mẫu số liệu bằng $165\\text{ cm}$.', true, '$(160+162+165+168+170)/5 = 165$.'],
    ['Trung vị của mẫu số liệu là $162\\text{ cm}$.', false, 'Dãy đã sắp xếp tăng dần có số ở giữa là $165\\text{ cm}$.'],
    ['Khoảng biến thiên của mẫu số liệu bằng $10\\text{ cm}$.', true, '$R = 170 - 160 = 10\\text{ cm}$.'],
    ['Tứ phân vị thứ nhất $Q_1$ lớn hơn $165\\text{ cm}$.', false, '$Q_1 = (160+162)/2 = 161 < 165$.'],
  ], 'Số trung bình và trung vị đều là $165$, khoảng biến thiên $R = 10$.'),
  sa('qb_math10_sa1', 'math10', 10, 4, 'Tích vô hướng vectơ', 'Cho tam giác $ABC$ vuông tại $A$ có $AB = 3$, $AC = 4$. Giá trị tích vô hướng $\\overrightarrow{BA} \\cdot \\overrightarrow{BC}$ bằng bao nhiêu?', 9, '$\\overrightarrow{BA}\\cdot\\overrightarrow{BC} = BA\\cdot BC\\cdot\\cos\\widehat{B} = BA^2 = 3^2 = 9$.'),

  mc('qb_phys10_mc1', 'phys10', 10, 3, 'Định luật II Newton', 'Một vật khối lượng $2\\text{ kg}$ chịu tác dụng của hợp lực không đổi $6\\text{ N}$. Gia tốc của vật có độ lớn bằng:', ['$3\\text{ m/s}^2$', '$12\\text{ m/s}^2$', '$0{,}33\\text{ m/s}^2$', '$4\\text{ m/s}^2$'], 0, 'Theo định luật II Newton: $a = \\frac{F}{m} = \\frac{6}{2} = 3\\text{ m/s}^2$.', 1),
  mc('qb_phys10_mc2', 'phys10', 10, 4, 'Động năng và Cơ năng', 'Một vật khối lượng $1\\text{ kg}$ rơi tự do từ độ cao $5\\text{ m}$ (lấy $g = 10\\text{ m/s}^2$). Cơ năng của vật tại độ cao đó (chọn gốc thế năng tại mặt đất) là:', ['$50\\text{ J}$', '$25\\text{ J}$', '$5\\text{ J}$', '$100\\text{ J}$'], 0, 'Tại điểm thả $v = 0$ nên $W = W_t = mgh = 1 \\cdot 10 \\cdot 5 = 50\\text{ J}$.', 1),
  tf('qb_phys10_tf1', 'phys10', 10, 5, 'Động lượng và Va chạm', 'Một xe $A$ khối lượng $2\\text{ kg}$ chạy với tốc độ $3\\text{ m/s}$ đến va chạm mềm vào xe $B$ khối lượng $1\\text{ kg}$ đang đứng yên trên mặt phẳng ngang không ma sát:', [
    ['Động lượng ban đầu của xe $A$ có độ lớn $6\\text{ kg}\\cdot\\text{m/s}$.', true, '$p_A = m_A v_A = 2 \\cdot 3 = 6\\text{ kg}\\cdot\\text{m/s}$.'],
    ['Tổng động lượng của hệ hai xe được bảo toàn ngay trong quá trình va chạm.', true, 'Hệ cô lập theo phương ngang nên tổng động lượng bảo toàn.'],
    ['Sau va chạm mềm, hai xe chuyển động cùng vận tốc $3\\text{ m/s}$.', false, '$v = \\frac{6}{2+1} = 2\\text{ m/s}$.'],
    ['Động năng của hệ trước và sau va chạm mềm bằng nhau.', false, 'Va chạm mềm không bảo toàn động năng (một phần chuyển thành nhiệt).'],
  ], 'Áp dụng bảo toàn động lượng cho hệ cô lập và tính chất va chạm mềm.'),
  sa('qb_phys10_sa1', 'phys10', 10, 6, 'Chuyển động tròn đều', 'Một vật chuyển động tròn đều trên quỹ đạo bán kính $0{,}5\\text{ m}$ với tốc độ dài $2\\text{ m/s}$. Gia tốc hướng tâm của vật bằng bao nhiêu $\\text{m/s}^2$?', 8, '$a_{ht} = \\frac{v^2}{r} = \\frac{2^2}{0{,}5} = 8\\text{ m/s}^2$.'),

  mc('qb_chem10_mc1', 'chem10', 10, 1, 'Cấu tạo nguyên tử', 'Nguyên tử Aluminum ($Z = 13$) có cấu hình electron ở trạng thái cơ bản là:', ['$1s^2 2s^2 2p^6 3s^2 3p^1$', '$1s^2 2s^2 2p^6 3s^3$', '$1s^2 2s^2 2p^6 3s^1 3p^2$', '$1s^2 2s^2 2p^5 3s^2 3p^2$'], 0, 'Với $Z = 13$, Aluminum phân bố electron là $1s^2 2s^2 2p^6 3s^2 3p^1$.', 1),
  mc('qb_chem10_mc2', 'chem10', 10, 7, 'Nguyên tố Halogen', 'Trong nhóm VIIA (Halogen), đơn chất nào có tính oxi hóa mạnh nhất?', ['Fluorine ($\\text{F}_2$)', 'Chlorine ($\\text{Cl}_2$)', 'Bromine ($\\text{Br}_2$)', 'Iodine ($\\text{I}_2$)'], 0, 'Từ F đến I, tính oxi hóa giảm dần nên Fluorine ($\\text{F}_2$) mạnh nhất.', 1),
  tf('qb_chem10_tf1', 'chem10', 10, 5, 'Năng lượng hóa học', 'Xét phản ứng đốt cháy methane: $\\text{CH}_4(g) + 2\\text{O}_2(g) \\rightarrow \\text{CO}_2(g) + 2\\text{H}_2\\text{O}(l)$ có $\\Delta_r H^\\circ_{298} = -890\\text{ kJ}$:', [
    ['Đây là phản ứng tỏa nhiệt.', true, 'Vì $\\Delta_r H^\\circ_{298} < 0$.'],
    ['Tổng nhiệt tạo thành của sản phẩm nhỏ hơn tổng nhiệt tạo thành của chất đầu.', true, '$\\Delta_r H < 0 \\Rightarrow \\sum \\Delta_f H(\\text{sp}) < \\sum \\Delta_f H(\\text{cd})$.'],
    ['Đốt cháy $2\\text{ mol}$ $\\text{CH}_4$ ở điều kiện chuẩn giải phóng $445\\text{ kJ}$.', false, 'Đốt $2\\text{ mol}$ giải phóng $2 \\cdot 890 = 1780\\text{ kJ}$.'],
    ['Ở điều kiện chuẩn $25^\\circ\\text{C}$, $1\\text{ bar}$, $1\\text{ mol}$ khí chiếm $24{,}79\\text{ lít}$.', true, 'Theo chuẩn GDPT 2018: $V_m = 24{,}79\\text{ L/mol}$ ở $25^\\circ\\text{C}, 1\\text{ bar}$.'],
  ], 'Phản ứng tỏa nhiệt có $\\Delta_r H^\\circ_{298} < 0$.'),
  sa('qb_chem10_sa1', 'chem10', 10, 4, 'Phản ứng oxi hóa – khử', 'Số oxi hóa của nguyên tử Sulfur (S) trong phân tử $\\text{H}_2\\text{SO}_4$ bằng bao nhiêu?', 6, 'Tổng số oxi hóa trong phân tử trung hòa bằng $0$: $2(+1) + x + 4(-2) = 0 \\Rightarrow x = +6$.'),

  mc('qb_bio10_mc1', 'bio10', 10, 1, 'Thành phần hóa học tế bào', 'Đơn phân cấu tạo nên phân tử DNA là:', ['Nucleotide (A, T, G, C)', 'Amino acid', 'Monosaccharide', 'Fatty acid'], 0, 'DNA được cấu tạo từ 4 loại nucleotide A, T, G, C.', 1),
  mc('qb_bio10_mc2', 'bio10', 10, 4, 'Giảm phân', 'Quá trình giảm phân bình thường từ $1$ tế bào sinh tinh lưỡng bội ($2n$) tạo ra:', ['$4$ tinh trùng đơn bội ($n$)', '$2$ tế bào lưỡng bội ($2n$)', '$1$ tế bào trứng đơn bội ($n$)', '$8$ tinh trùng đơn bội ($n$)'], 0, 'Mỗi tế bào sinh tinh qua giảm phân tạo 4 giao tử đực đơn bội ($n$).', 1),
  tf('qb_bio10_tf1', 'bio10', 10, 6, 'Virus và Chu trình nhân lên', 'Xét đặc điểm sinh học của Virus:', [
    ['Virus có cấu tạo tế bào đầy đủ gồm nhân hoàn chỉnh và ti thể.', false, 'Virus chưa có cấu tạo tế bào, chỉ gồm lõi nucleic acid và vỏ protein (capsid).'],
    ['Virus kí sinh nội bào bắt buộc.', true, 'Virus phải dùng bộ máy tổng hợp của tế bào chủ để nhân lên.'],
    ['Chu trình nhân lên gồm 5 giai đoạn: hấp phụ, xâm nhập, tổng hợp, lắp ráp, giải phóng.', true, 'Đúng thứ tự 5 giai đoạn nhân lên của virus.'],
    ['Kháng sinh thông thường tiêu diệt đặc hiệu mọi loại virus.', false, 'Kháng sinh chỉ diệt vi khuẩn, không tiêu diệt được virus.'],
  ], 'Virus là dạng sống chưa có cấu tạo tế bào và kí sinh nội bào bắt buộc.'),
  sa('qb_bio10_sa1', 'bio10', 10, 5, 'Sinh trưởng vi sinh vật', 'Một quần thể vi khuẩn có thời gian thế hệ $g = 20$ phút. Từ $100$ tế bào ban đầu sau $60$ phút nuôi cấy (ở pha lũy thừa) thu được bao nhiêu tế bào?', 800, 'Số lần phân chia $n = 60/20 = 3$. Số tế bào $N = 100 \\cdot 2^3 = 800$.'),

  mc('qb_cs10_mc1', 'cs10', 10, 1, 'Biểu diễn số nhị phân', 'Số nhị phân $1011_2$ tương ứng với giá trị nào trong hệ thập phân?', ['$11$', '$13$', '$9$', '$10$'], 0, '$1\\cdot 2^3 + 0\\cdot 2^2 + 1\\cdot 2^1 + 1\\cdot 2^0 = 8 + 2 + 1 = 11$.', 1),
  mc('qb_cs10_mc2', 'cs10', 10, 5, 'Lập trình Python', 'Trong Python, kết quả của biểu thức `[10, 20, 30, 40][1:3]` là:', ['`[20, 30]`', '`[10, 20, 30]`', '`[20, 30, 40]`', '`[10, 20]`'], 0, 'Cắt lát (slice) `[1:3]` lấy các phần tử ở chỉ số $1$ và $2$ là `20` và `30`.', 2),
  tf('qb_cs10_tf1', 'cs10', 10, 2, 'An toàn không gian mạng & Bản quyền', 'Xét các nhận định về sử dụng Internet và môi trường số:', [
    ['Mật khẩu mạnh nên kết hợp chữ hoa, chữ thường, chữ số và kí tự đặc biệt.', true, 'Tăng độ phức tạp chống dò mật khẩu.'],
    ['Có thể sao chép toàn bộ bài viết có bản quyền và đăng lại không cần xin phép nếu không thu tiền.', false, 'Vi phạm bản quyền tác giả kể cả mục đích phi thương mại.'],
    ['Ảnh đồ họa vector (SVG) giữ nguyên độ sắc nét khi phóng to nhiều lần.', true, 'Vector lưu bằng tọa độ và nét toán học.'],
    ['IaaS, PaaS, SaaS là ba mô hình dịch vụ của điện toán đám mây.', true, 'Ba mô hình chuẩn của Cloud Computing.'],
  ], 'Nắm vững an toàn thông tin, bản quyền số và đồ họa vector.'),
  sa('qb_cs10_sa1', 'cs10', 10, 1, 'Đơn vị dữ liệu', 'Một ảnh đen trắng không nén có kích thước $16 \\times 8$ pixel, mỗi pixel dùng $1$ bit. Dung lượng ảnh là bao nhiêu Byte?', 16, 'Tổng số bit $= 16 \\times 8 = 128$ bit $= 128 / 8 = 16$ Byte.'),

  mc('qb_lit10_mc1', 'lit10', 10, 2, 'Thơ Đường luật', 'Trong bài thơ thất ngôn bát cú Đường luật, hai câu nào bắt buộc phải đối nhau chặt chẽ về thanh, từ loại và ý?', ['Hai câu Thực (3–4) và hai câu Luận (5–6)', 'Hai câu Đề (1–2) và hai câu Kết (7–8)', 'Câu 1 và câu 8', 'Chỉ hai câu Kết (7–8)'], 0, 'Cấu trúc chuẩn Đường luật yêu cầu đối ở cặp Thực (3–4) và cặp Luận (5–6).', 2),
  mc('qb_lit10_mc2', 'lit10', 10, 5, 'Văn bản thông tin', 'Phương tiện phi ngôn ngữ trong văn bản thông tin gồm những yếu tố nào?', ['Số liệu, biểu đồ, sơ đồ, hình ảnh minh họa', 'Chỉ có lời đối thoại của nhân vật', 'Chỉ có các biện pháp tu từ ẩn dụ', 'Các câu cảm thán bộc lộ tâm trạng'], 0, 'Phương tiện phi ngôn ngữ giúp trình bày thông tin trực quan, khách quan.', 1),
  tf('qb_lit10_tf1', 'lit10', 10, 6, 'Truyện ngắn & Ngôi kể', 'Xét đặc điểm nghệ thuật trần thuật trong truyện ngắn hiện đại:', [
    ['Người kể chuyện ngôi thứ nhất xưng "tôi" và trực tiếp tham gia hoặc chứng kiến sự việc.', true, 'Đúng đặc trưng ngôi thứ nhất.'],
    ['Người kể chuyện ngôi thứ ba toàn tri không thể biết suy nghĩ nội tâm của nhân vật.', false, 'Ngôi thứ ba toàn tri biết hết mọi sự việc và nội tâm nhân vật.'],
    ['Lời đối thoại và độc thoại nội tâm góp phần khắc họa tính cách nhân vật.', true, 'Đúng.'],
    ['Bằng chứng trong bài nghị luận phân tích truyện cần trích dẫn chính xác từ văn bản.', true, 'Đảm bảo tính xác thực khi lập luận.'],
  ], 'Phân biệt ngôi kể, điểm nhìn và phương thức khắc họa nhân vật.'),

  mc('qb_eng10_mc1', 'eng10', 10, 1, 'Passive Voice', 'Choose the correct passive sentence: "Volunteers clean the beach every Sunday."', ['The beach is cleaned by volunteers every Sunday.', 'The beach was cleaned by volunteers every Sunday.', 'The beach is cleaning by volunteers every Sunday.', 'The beach has cleaned by volunteers every Sunday.'], 0, 'Thì hiện tại đơn chuyển sang bị động là `is/are + V3/ed`.', 1),
  mc('qb_eng10_mc2', 'eng10', 10, 4, 'Relative Clauses', 'Choose the correct answer: "The laptop ______ I bought last week is very light."', ['which', 'who', 'whose', 'where'], 0, 'Thay thế cho danh từ chỉ vật (`the laptop`) làm tân ngữ dùng `which` hoặc `that`.', 1),
  tf('qb_eng10_tf1', 'eng10', 10, 5, 'Grammar Check (Grade 10)', 'Decide whether each English sentence is grammatically CORRECT (True) or INCORRECT (False):', [
    ['While I was walking to school, it started to rain.', true, 'Past Continuous interrupted by Past Simple is correct.'],
    ['She suggested to go to the eco-park this weekend.', false, '`suggest` is followed by V-ing (`going`), not `to V`.'],
    ['If it rains tomorrow, we will cancel the outdoor concert.', true, 'First Conditional (`If + present simple, will + V0`) is correct.'],
    ['He asked me where did I live.', false, 'Reported question uses statement word order: `where I lived`.'],
  ], 'Review past tenses, gerunds after suggest, conditional type 1, and reported questions.'),

  mc('qb_hist10_mc1', 'hist10', 10, 2, 'Văn minh thế giới cổ đại', 'Thành tựu nào sau đây thuộc về văn minh Ai Cập cổ đại?', ['Chữ tượng hình, Kim tự tháp và phép tính lịch 365 ngày', 'Chữ Phạn và đạo Hindu', 'La bàn, thuốc súng và kĩ thuật làm giấy', 'Hệ chữ cái Latinh và Luật 12 bảng'], 0, 'Kim tự tháp và chữ tượng hình trên giấy papyrus là thành tựu tiêu biểu của Ai Cập cổ đại.', 1),
  mc('qb_hist10_mc2', 'hist10', 10, 3, 'Cách mạng công nghiệp', 'Động cơ hơi nước của James Watt gắn liền với cuộc Cách mạng công nghiệp lần thứ mấy?', ['Lần thứ nhất', 'Lần thứ hai', 'Lần thứ ba', 'Lần thứ tư'], 0, 'CMCN lần thứ nhất (thế kỉ XVIII) gắn với cơ khí hóa và máy hơi nước.', 1),
  tf('qb_hist10_tf1', 'hist10', 10, 5, 'Văn minh cổ trên đất nước Việt Nam', 'Xét các nền văn minh cổ từng tồn tại trên lãnh thổ Việt Nam trước năm 1858:', [
    ['Văn minh Văn Lang – Âu Lạc hình thành trên lưu vực sông Hồng và sông Mã.', true, 'Đúng, gắn với văn hóa Đông Sơn.'],
    ['Văn minh Chăm-pa phát triển rực rỡ ở khu vực miền Trung với di sản Thánh địa Mỹ Sơn.', true, 'Đúng.'],
    ['Văn minh Phù Nam gắn với vùng đồng bằng sông Cửu Long và văn hóa Óc Eo.', true, 'Đúng.'],
    ['Nền văn minh Đại Việt chỉ bắt đầu từ thế kỉ XIX dưới triều Nguyễn.', false, 'Văn minh Đại Việt phát triển rực rỡ từ thế kỉ X–XV (Lý, Trần, Lê sơ).'],
  ], 'Ba nền văn minh cổ Văn Lang–Âu Lạc, Chăm-pa, Phù Nam tạo nền tảng đa dạng cho lịch sử Việt Nam.'),

  // ============================================================================
  // KHỐI 11 — TOÁN, LÍ, HÓA, SINH, TIN, VĂN, ANH, SỬ
  // ============================================================================
  mc('qb_math11_mc1', 'math11', 11, 4, 'Quan hệ song song', 'Trong không gian, cho đường thẳng $d$ không nằm trong mặt phẳng $(P)$. Điều kiện đủ để $d \\parallel (P)$ là:', ['$d$ song song với một đường thẳng $d\'$ nằm trong $(P)$', '$d$ cắt một đường thẳng nằm trong $(P)$', '$d$ vuông góc với một đường thẳng nằm trong $(P)$', '$d$ chéo nhau với mọi đường thẳng trong $(P)$'], 0, 'Nếu $d \\not\\subset (P)$ và $d \\parallel d\' \\subset (P)$ thì $d \\parallel (P)$.', 1),
  mc('qb_math11_mc2', 'math11', 11, 8, 'Quy tắc nhân xác suất', 'Hai xạ thủ độc lập cùng bắn vào bia. Xác suất bắn trúng của từng người lần lượt là $0{,}7$ và $0{,}8$. Xác suất để cả hai cùng bắn trúng là:', ['$0{,}56$', '$0{,}15$', '$0{,}75$', '$0{,}94$'], 0, 'Vì độc lập nên $P(A \\cap B) = 0{,}7 \\cdot 0{,}8 = 0{,}56$.', 2),
  tf('qb_math11_tf1', 'math11', 11, 3, 'Mẫu số liệu ghép nhóm', 'Bảng phân bố điểm kiểm tra của $40$ học sinh: $[4;6)$ có $10$ HS; $[6;8)$ có $20$ HS; $[8;10)$ có $10$ HS:', [
    ['Giá trị đại diện của nhóm $[6; 8)$ là $7$.', true, '$(6 + 8)/2 = 7$.'],
    ['Số trung bình cộng ước lượng của mẫu là $7$.', true, '$(5\\cdot 10 + 7\\cdot 20 + 9\\cdot 10)/40 = 280/40 = 7$.'],
    ['Nhóm chứa trung vị là $[4; 6)$.', false, 'Tần số tích lũy đến $[4;6)$ là $10 < 20$, nên trung vị thuộc nhóm $[6; 8)$.'],
    ['Tần số tích lũy của nhóm $[6; 8)$ bằng $30$.', true, '$10 + 20 = 30$.'],
  ], 'Tính đúng giá trị đại diện, số trung bình và nhóm chứa trung vị.'),
  sa('qb_math11_sa1', 'math11', 11, 6, 'Bất phương trình lôgarit', 'Có bao nhiêu số nguyên $x$ thỏa mãn bất phương trình $\\log_2(x - 1) \\le 2$?', 4, 'Điều kiện $x > 1$ và $x - 1 \\le 4 \\Leftrightarrow 1 < x \\le 5 \\Rightarrow x \\in \\{2, 3, 4, 5\\}$ ($4$ nghiệm nguyên).'),

  mc('qb_phys11_mc1', 'phys11', 11, 1, 'Dao động điều hòa', 'Một vật dao động điều hòa với phương trình $x = 6\\cos(5t)$ (cm). Tốc độ cực đại của vật là:', ['$30\\text{ cm/s}$', '$6\\text{ cm/s}$', '$11\\text{ cm/s}$', '$150\\text{ cm/s}$'], 0, '$v_{\\max} = \\omega A = 5 \\cdot 6 = 30\\text{ cm/s}$.', 1),
  mc('qb_phys11_mc2', 'phys11', 11, 2, 'Giao thoa Y-âng', 'Trong thí nghiệm Y-âng, khoảng cách hai khe $a = 1\\text{ mm}$, màn cách hai khe $D = 2\\text{ m}$, bước sóng $\\lambda = 0{,}5\\,\\mu\\text{m}$. Khoảng vân $i$ bằng:', ['$1\\text{ mm}$', '$0{,}5\\text{ mm}$', '$2\\text{ mm}$', '$0{,}25\\text{ mm}$'], 0, '$i = \\frac{\\lambda D}{a} = \\frac{0{,}5\\cdot 10^{-6}\\cdot 2}{10^{-3}} = 10^{-3}\\text{ m} = 1\\text{ mm}$.', 2),
  tf('qb_phys11_tf1', 'phys11', 11, 3, 'Điện trường và Tụ điện', 'Một tụ điện phẳng có điện dung $C = 10\\,\\mu\\text{F}$ được tích điện dưới hiệu điện thế $U = 100\\text{ V}$:', [
    ['Điện tích tích được trên bản tụ là $1\\text{ mC}$.', true, '$Q = CU = 10\\cdot 10^{-6}\\cdot 100 = 10^{-3}\\text{ C} = 1\\text{ mC}$.'],
    ['Năng lượng điện trường trong tụ bằng $0{,}05\\text{ J}$.', true, '$W = \\frac{1}{2}CU^2 = 0{,}5 \\cdot 10^{-5} \\cdot 10^4 = 0{,}05\\text{ J}$.'],
    ['Nếu tăng hiệu điện thế lên $200\\text{ V}$ thì điện dung $C$ tăng gấp đôi.', false, 'Điện dung $C$ chỉ phụ thuộc cấu tạo tụ, không phụ thuộc $U$.'],
    ['Đơn vị đo cường độ điện trường trong hệ SI là $\\text{V/m}$.', true, '$E = U/d$ có đơn vị $\\text{V/m}$.'],
  ], 'Áp dụng công thức tụ điện $Q = CU$ và $W = \\frac{1}{2}CU^2$.'),
  sa('qb_phys11_sa1', 'phys11', 11, 4, 'Định luật Ohm toàn mạch', 'Nguồn điện có suất điện động $\\mathcal{E} = 12\\text{ V}$, điện trở trong $r = 1\\,\\Omega$ mắc với mạch ngoài $R_N = 5\\,\\Omega$. Cường độ dòng điện trong mạch (A) bằng bao nhiêu?', 2, '$I = \\frac{\\mathcal{E}}{R_N + r} = \\frac{12}{5 + 1} = 2\\text{ A}$.'),

  mc('qb_chem11_mc1', 'chem11', 11, 3, 'Phổ hồng ngoại (IR) & Phổ khối lượng (MS)', 'Trong xác định cấu trúc phân tử hữu cơ theo GDPT 2018, phổ khối lượng (MS) dùng chủ yếu để xác định:', ['Phân tử khối của hợp chất', 'Số lượng liên kết đôi $\\text{C=C}$', 'Độ pH của dung dịch', 'Nhiệt độ sôi của chất lỏng'], 0, 'Peak ion phân tử $[M^+]$ có $m/z$ lớn nhất cho biết phân tử khối của hợp chất hữu cơ.', 1),
  mc('qb_chem11_mc2', 'chem11', 11, 4, 'Hydrocarbon không no', 'Chất nào sau đây làm mất màu dung dịch $\\text{Br}_2$ ở điều kiện thường?', ['Ethylene ($\\text{CH}_2=\\text{CH}_2$)', 'Methane ($\\text{CH}_4$)', 'Ethane ($\\text{CH}_3-\\text{CH}_3$)', 'Propane ($\\text{C}_3\\text{H}_8$)'], 0, 'Ethylene có liên kết đôi $\\text{C=C}$ tham gia phản ứng cộng $\\text{Br}_2$.', 1),
  tf('qb_chem11_tf1', 'chem11', 11, 6, 'Carbonyl và Carboxylic acid', 'Xét tính chất hóa học của Acetic acid ($\\text{CH}_3\\text{COOH}$) và Acetaldehyde ($\\text{CH}_3\\text{CHO}$):', [
    ['Acetic acid làm quỳ tím hóa đỏ và phản ứng với $\\text{NaHCO}_3$ giải phóng $\\text{CO}_2$.', true, 'Acid carboxylic mạnh hơn $\\text{H}_2\\text{CO}_3$.'],
    ['Acetaldehyde tham gia phản ứng tráng bạc với thuốc thử Tollens.', true, 'Nhóm $-\\text{CHO}$ bị oxi hóa tạo kết tủa Ag.'],
    ['Phản ứng ester hóa giữa $\\text{CH}_3\\text{COOH}$ và $\\text{C}_2\\text{H}_5\\text{OH}$ xảy ra hoàn toàn một chiều.', false, 'Phản ứng ester hóa là phản ứng thuận nghịch, cần xúc tác $\\text{H}_2\\text{SO}_4$ đặc.'],
    ['Phenol ($\\text{C}_6\\text{H}_5\\text{OH}$) tan tốt trong dung dịch $\\text{NaOH}$ tạo sodium phenolate.', true, 'Phenol có tính acid yếu phản ứng được với kiềm.'],
  ], 'Phân biệt tính chất của nhóm chức hữu cơ lớp 11.'),
  sa('qb_chem11_sa1', 'chem11', 11, 1, 'Tính pH dung dịch', 'Dung dịch $\\text{HCl}$ có nồng độ $0{,}01\\text{ M}$ ở $25^\\circ\\text{C}$ có giá trị $\\text{pH}$ bằng bao nhiêu?', 2, '$[\\text{H}^+] = 10^{-2}\\text{ M} \\Rightarrow \\text{pH} = -\\log(10^{-2}) = 2$.'),

  mc('qb_bio11_mc1', 'bio11', 11, 1, 'Quang hợp ở thực vật', 'Nhóm thực vật nào mở khí khổng vào ban đêm để lấy $\\text{CO}_2$ nhằm hạn chế thoát hơi nước?', ['Thực vật CAM (xương rồng, dứa)', 'Thực vật $\\text{C}_3$ (lúa, đậu)', 'Thực vật $\\text{C}_4$ (ngô, mía)', 'Tảo lục đơn bào'], 0, 'Thực vật CAM thích nghi môi trường khô hạn bằng cơ chế mở khí khổng ban đêm.', 1),
  mc('qb_bio11_mc2', 'bio11', 11, 2, 'Cảm ứng ở động vật', 'Trong cung phản xạ tự vệ khi tay chạm vật nóng, bộ phận xử lí thông tin là:', ['Tủy sống (hệ thần kinh trung ương)', 'Cơ quan thụ cảm ở da', 'Cơ vân ở cánh tay', 'Các tế bào hồng cầu'], 0, 'Xung thần kinh truyền về trung ương (tủy sống) trước khi truyền tới cơ quan đáp ứng.', 1),
  tf('qb_bio11_tf1', 'bio11', 11, 1, 'Tuần hoàn và Miễn dịch', 'Xét hoạt động của hệ tuần hoàn và miễn dịch ở người:', [
    ['Ở người bình thường, hệ tuần hoàn là hệ tuần hoàn kín và tuần hoàn kép.', true, 'Máu chảy trong mạch kín qua vòng tuần hoàn lớn và nhỏ.'],
    ['Miễn dịch đặc hiệu gồm miễn dịch dịch thể và miễn dịch tế bào.', true, 'Do tế bào lympho B và lympho T thực hiện.'],
    ['Tiêm vaccine là biện pháp tạo miễn dịch chủ động cho cơ thể.', true, 'Giúp cơ thể tạo kháng thể và tế bào nhớ miễn dịch.'],
    ['Tâm thất trái có thành cơ mỏng hơn tâm nhĩ trái.', false, 'Tâm thất trái bơm máu đi khắp cơ thể nên thành cơ dày nhất.'],
  ], 'Hiểu đúng sinh lí tuần hoàn và miễn dịch ở người.'),
  sa('qb_bio11_sa1', 'bio11', 11, 4, 'Thụ tinh kép', 'Một loài thực vật có bộ NST $2n = 14$. Số NST trong tế bào nội nhũ ($3n$) được tạo thành sau thụ tinh kép bằng bao nhiêu?', 21, 'Bộ đơn bội $n = 7$, nội nhũ tam bội $3n = 3 \\cdot 7 = 21$.'),

  mc('qb_cs11_mc1', 'cs11', 11, 3, 'Cơ sở dữ liệu & SQL', 'Trong SQL, câu lệnh nào dùng để lấy các bản ghi từ bảng `HOCSINH` có điểm lớn hơn hoặc bằng $8$?', ['`SELECT * FROM HOCSINH WHERE Diem >= 8;`', '`GET * FROM HOCSINH IF Diem >= 8;`', '`FIND ALL IN HOCSINH WHERE Diem >= 8;`', '`UPDATE HOCSINH SET Diem >= 8;`'], 0, 'Cú pháp truy vấn chuẩn SQL là `SELECT ... FROM ... WHERE ...`.', 1),
  mc('qb_cs11_mc2', 'cs11', 11, 4, 'Thuật toán tìm kiếm', 'Độ phức tạp thời gian của thuật toán tìm kiếm nhị phân trên mảng đã sắp xếp gồm $n$ phần tử là:', ['$O(\\log_2 n)$', '$O(n)$', '$O(n^2)$', '$O(1)$'], 0, 'Mỗi bước chia đôi không gian tìm kiếm nên độ phức tạp là $O(\\log_2 n)$.', 2),
  tf('qb_cs11_tf1', 'cs11', 11, 3, 'Thiết kế CSDL quan hệ', 'Xét một bảng `DIEM(MaHS, MaMon, DiemSo)` trong cơ sở dữ liệu quan hệ:', [
    ['Khóa chính (Primary Key) không được phép chứa giá trị NULL hoặc trùng lặp.', true, 'Tính chất bắt buộc của khóa chính.'],
    ['Khóa ngoại (Foreign Key) dùng để liên kết bản ghi với khóa chính của bảng khác.', true, 'Đảm bảo toàn vẹn tham chiếu.'],
    ['Cổng logic `AND` trả về giá trị `1` khi có đúng một đầu vào bằng `1` và đầu vào kia bằng `0`.', false, '`1 AND 0 = 0`; chỉ trả `1` khi cả hai đầu vào bằng `1`.'],
    ['Sao lưu dữ liệu định kì giúp phòng tránh mất dữ liệu khi hỏng ổ cứng hoặc mã độc.', true, 'Nguyên tắc an toàn dữ liệu.'],
  ], 'Nắm vững chuẩn hóa CSDL quan hệ, khóa chính/ngoại và cổng logic.'),
  sa('qb_cs11_sa1', 'cs11', 11, 4, 'Tìm kiếm nhị phân', 'Tìm kiếm nhị phân trên danh sách đã sắp xếp gồm $32$ phần tử cần tối đa bao nhiêu lần so sánh (theo $\\lfloor\\log_2 32\\rfloor + 1$)?', 6, 'Với $32 = 2^5$, số lần so sánh tối đa là $5 + 1 = 6$.'),

  mc('qb_lit11_mc1', 'lit11', 11, 3, 'Truyện thơ Nôm', 'Tác phẩm *Truyện Kiều* của Nguyễn Du được viết theo thể thơ nào?', ['Thể thơ lục bát', 'Thất ngôn bát cú Đường luật', 'Song thất lục bát', 'Thơ tự do'], 0, '*Truyện Kiều* gồm 3.254 câu thơ lục bát.', 1),
  mc('qb_lit11_mc2', 'lit11', 11, 4, 'Thể loại Kí', 'Điểm khác biệt quan trọng giữa thể kí (tùy bút, phóng sự) với truyện ngắn hư cấu là:', ['Tính xác thực của sự việc, con người ngoài đời thực kết hợp cái tôi tác giả', 'Hoàn toàn không sử dụng yếu tố miêu tả và biểu cảm', 'Bắt buộc chia thành 5 hồi kịch', 'Luôn dùng vần điệu lục bát'], 0, 'Kí đề cao tính chân thực của đời sống và dấu ấn chủ quan của người viết.', 2),
  tf('qb_lit11_tf1', 'lit11', 11, 2, 'Thơ có yếu tố tượng trưng', 'Xét đặc điểm của thơ trữ tình hiện đại có yếu tố tượng trưng:', [
    ['Hình ảnh thơ không chỉ tả thực mà còn gợi ý niệm trừu tượng về cuộc sống, tâm linh.', true, 'Đúng bản chất tượng trưng.'],
    ['Cấu tứ là cách tổ chức, kết nối hình ảnh và mạch cảm xúc toàn bài thơ.', true, 'Đúng khái niệm cấu tứ.'],
    ['Nhạc điệu của thơ hiện đại chỉ đến từ vần chân ở cuối mỗi câu.', false, 'Nhạc điệu còn đến từ nhịp ngắt, thanh điệu, điệp cấu trúc.'],
    ['Biện pháp đối thường tạo sự cân xứng, nhấn mạnh ý tương đồng hoặc tương phản.', true, 'Đúng.'],
  ], 'Nhận diện cấu tứ, yếu tố tượng trưng và nhạc điệu trong thơ 11.'),

  mc('qb_eng11_mc1', 'eng11', 11, 3, 'Participle Clauses', 'Choose the best option: "______ from the hilltop, the ancient town looks peaceful."', ['Seen', 'Seeing', 'To see', 'Saw'], 0, 'Chủ ngữ `the ancient town` mang nghĩa bị động ("được nhìn từ đỉnh đồi") nên dùng quá khứ phân từ `Seen`.', 2),
  mc('qb_eng11_mc2', 'eng11', 11, 4, 'Cleft Sentences', 'Choose the correct cleft sentence emphasizing the subject:', ['It was Mai who organized the charity event.', 'It was Mai whom organized the charity event.', 'That was Mai which organized the charity event.', 'It is Mai what organized the charity event.'], 0, 'Cấu trúc câu chẻ: `It is/was + S (người) + who/that + V`.', 1),
  tf('qb_eng11_tf1', 'eng11', 11, 2, 'Grammar Check (Grade 11)', 'Decide whether each English sentence is grammatically CORRECT (True) or INCORRECT (False):', [
    ['The soup tastes delicious.', true, 'Linking verb `taste` + adjective `delicious` is correct.'],
    ['He looks happily after receiving the scholarship.', false, 'Linking verb `look` takes adjective `happy`, not adverb `happily`.'],
    ['Having finished his homework, Nam went out to play football.', true, 'Perfect participle `Having + V3/ed` shows a completed prior action.'],
    ['Despite she was tired, she completed the project.', false, '`Despite` takes a noun phrase/V-ing; use `Although` before a clause.'],
  ], 'Check linking verbs, participle clauses, and contrast linkers.'),

  mc('qb_hist11_mc1', 'hist11', 11, 4, 'Chiến tranh bảo vệ Tổ quốc trước 1945', 'Cuộc kháng chiến chống quân Mông – Nguyên của nhà Trần diễn ra vào thế kỉ nào?', ['Thế kỉ XIII (1258, 1285, 1288)', 'Thế kỉ XI (1075–1077)', 'Thế kỉ XV (1418–1427)', 'Thế kỉ XVIII (1789)'], 0, 'Quân dân nhà Trần ba lần đánh thắng quân Mông – Nguyên vào các năm 1258, 1285, 1288.', 1),
  mc('qb_hist11_mc2', 'hist11', 11, 5, 'Cải cách lớn trong lịch sử Việt Nam', 'Cuộc cải cách hành chính quy mô lớn chia cả nước thành 13 đạo thừa tuyên gắn với tên tuổi vị vua nào?', ['Vua Lê Thánh Tông (thế kỉ XV)', 'Hồ Quý Ly (cuối thế kỉ XIV)', 'Vua Minh Mạng (thế kỉ XIX)', 'Lý Thái Tổ (thế kỉ XI)'], 0, 'Lê Thánh Tông (1460–1497) cải cách bộ máy hành chính, ban hành bộ luật Hồng Đức.', 2),
  tf('qb_hist11_tf1', 'hist11', 11, 5, 'Chủ quyền Biển Đông', 'Xét lịch sử bảo vệ chủ quyền của Việt Nam trên Biển Đông:', [
    ['Từ thế kỉ XVII, các chúa Nguyễn đã lập đội Hoàng Sa ra khai thác và cắm mốc tại Hoàng Sa, Trường Sa.', true, 'Đúng, được ghi chép trong nhiều chính sử nhà Nguyễn.'],
    ['Biển Đông là tuyến hàng hải quốc tế huyết mạch nối Thái Bình Dương và Ấn Độ Dương.', true, 'Đúng về vị trí địa – chiến lược.'],
    ['Việt Nam chủ trương giải quyết tranh chấp trên Biển Đông bằng biện pháp hòa bình dựa trên UNCLOS 1982.', true, 'Phù hợp luật pháp quốc tế.'],
    ['Nhà nước phong kiến Việt Nam chưa từng quản lí hành chính đối với quần đảo Hoàng Sa.', false, 'Nhà nước Việt Nam đã xác lập và thực thi chủ quyền liên tục từ thời chúa Nguyễn.'],
  ], 'Khẳng định cơ sở lịch sử và pháp lí về chủ quyền Biển Đông.'),

  // ============================================================================
  // KHỐI 12 — TOÁN, LÍ, HÓA, SINH, TIN, VĂN, ANH, SỬ (CHUẨN THI THPT 2025+)
  // ============================================================================
  mc('qb_math12_mc1', 'math12', 12, 1, 'Tiệm cận xiên', 'Đường tiệm cận xiên của đồ thị hàm số $y = 2x - 1 + \\frac{3}{x + 1}$ là đường thẳng:', ['$y = 2x - 1$', '$y = 2x + 3$', '$y = -x + 2$', '$x = -1$'], 0, 'Vì $\\lim_{x\\to\\pm\\infty} \\frac{3}{x+1} = 0$ nên $y = 2x - 1$ là tiệm cận xiên.', 1),
  mc('qb_math12_mc2', 'math12', 12, 2, 'Vectơ trong không gian Oxyz', 'Trong không gian $Oxyz$, cho $\\vec{u} = (1; -2; 3)$ và $\\vec{v} = (2; 4; 1)$. Tọa độ vectơ $\\vec{u} + \\vec{v}$ là:', ['$(3; 2; 4)$', '$(-1; -6; 2)$', '$(2; -8; 3)$', '$(3; -2; 4)$'], 0, 'Cộng từng tọa độ tương ứng: $(1+2; -2+4; 3+1) = (3; 2; 4)$.', 1),
  tf('qb_math12_tf1', 'math12', 12, 5, 'Đường thẳng và Mặt cầu Oxyz', 'Trong không gian $Oxyz$, cho mặt cầu $(S): (x - 1)^2 + (y + 2)^2 + (z - 3)^2 = 25$ và điểm $A(1; 2; 6)$:', [
    ['Tâm của mặt cầu $(S)$ là $I(1; -2; 3)$ và bán kính $R = 5$.', true, 'Đọc trực tiếp từ phương trình chính tắc.'],
    ['Khoảng cách từ tâm $I$ đến điểm $A$ bằng $5$.', true, '$IA = \\sqrt{0^2 + 4^2 + 3^2} = 5 = R$.'],
    ['Điểm $A$ nằm bên trong mặt cầu $(S)$.', false, 'Vì $IA = R = 5$ nên $A$ nằm trên mặt cầu $(S)$.'],
    ['Mặt phẳng tiếp diện với $(S)$ tại $A$ có một vectơ pháp tuyến là $\\overrightarrow{IA} = (0; 4; 3)$.', true, 'Bán kính $IA$ vuông góc với mặt phẳng tiếp diện tại $A$.'],
  ], 'Kiểm tra phương trình mặt cầu và vị trí tương đối điểm với mặt cầu.'),
  sa('qb_math12_sa1', 'math12', 12, 3, 'Độ phân tán mẫu ghép nhóm', 'Một mẫu số liệu ghép nhóm có cỡ mẫu $n = 20$ gồm $2$ nhóm: $[0; 2)$ có $10$ số liệu và $[2; 4)$ có $10$ số liệu. Biết số trung bình là $\\bar{x} = 2$, phương sai $s^2$ của mẫu ghép nhóm này bằng bao nhiêu?', 1, 'Giá trị đại diện là $1$ và $3$: $s^2 = \\frac{10(1-2)^2 + 10(3-2)^2}{20} = 1$.'),

  mc('qb_phys12_mc1', 'phys12', 12, 1, 'Vật lí nhiệt', 'Theo nguyên lí I nhiệt động lực học $\\Delta U = A + Q$, khi một khối khí vừa nhận công $200\\text{ J}$ vừa tỏa nhiệt lượng $80\\text{ J}$ ra môi trường thì độ biến thiên nội năng $\\Delta U$ bằng:', ['$+120\\text{ J}$', '$-120\\text{ J}$', '$+280\\text{ J}$', '$-280\\text{ J}$'], 0, 'Nhận công $A = +200\\text{ J}$, tỏa nhiệt $Q = -80\\text{ J} \\Rightarrow \\Delta U = 200 - 80 = +120\\text{ J}$.', 2),
  mc('qb_phys12_mc2', 'phys12', 12, 3, 'Từ trường & Cảm ứng điện từ', 'Một đoạn dây dẫn thẳng dài $0{,}5\\text{ m}$ mang dòng điện $4\\text{ A}$ đặt vuông góc với đường sức từ của từ trường đều có cảm ứng từ $B = 0{,}2\\text{ T}$. Lực từ tác dụng lên đoạn dây có độ lớn:', ['$0{,}4\\text{ N}$', '$0{,}2\\text{ N}$', '$4\\text{ N}$', '$0{,}8\\text{ N}$'], 0, '$F = BIL\\sin 90^\\circ = 0{,}2 \\cdot 4 \\cdot 0{,}5 = 0{,}4\\text{ N}$.', 1),
  tf('qb_phys12_tf1', 'phys12', 12, 4, 'Vật lí hạt nhân & Phóng xạ', 'Một mẫu chất phóng xạ có chu kì bán rã $T = 8$ ngày, ban đầu có khối lượng $m_0 = 16\\text{ g}$:', [
    ['Hằng số phóng xạ được tính theo công thức $\\lambda = \\frac{\\ln 2}{T}$.', true, 'Đúng định nghĩa hằng số phóng xạ.'],
    ['Sau $16$ ngày, khối lượng chất phóng xạ còn lại là $4\\text{ g}$.', true, '$16 = 2T \\Rightarrow m = 16 \\cdot 2^{-2} = 4\\text{ g}$.'],
    ['Sau $24$ ngày, khối lượng chất phóng xạ đã bị phân rã là $2\\text{ g}$.', false, 'Còn lại $2\\text{ g}$, đã phân rã $16 - 2 = 14\\text{ g}$.'],
    ['Quá trình phóng xạ không phụ thuộc vào áp suất hay nhiệt độ bên ngoài.', true, 'Phóng xạ là quá trình biến đổi hạt nhân tự phát.'],
  ], 'Áp dụng định luật phóng xạ $m(t) = m_0 2^{-t/T}$.'),
  sa('qb_phys12_sa1', 'phys12', 12, 2, 'Khí lí tưởng', 'Một lượng khí lí tưởng đẳng nhiệt có thể tích $6\\text{ lít}$ ở áp suất $2\\text{ atm}$. Khi nén đẳng nhiệt đến thể tích $3\\text{ lít}$ thì áp suất mới bằng bao nhiêu atm?', 4, 'Định luật Boyle: $p_1 V_1 = p_2 V_2 \\Rightarrow p_2 = \\frac{2 \\cdot 6}{3} = 4\\text{ atm}$.'),

  mc('qb_chem12_mc1', 'chem12', 12, 1, 'Ester – Lipid', 'Thủy phân hoàn toàn ethyl acetate ($\\text{CH}_3\\text{COOC}_2\\text{H}_5$) trong dung dịch $\\text{NaOH}$ đun nóng thu được muối nào sau đây?', ['$\\text{CH}_3\\text{COONa}$ (sodium acetate)', '$\\text{C}_2\\text{H}_5\\text{COONa}$', '$\\text{HCOONa}$', '$\\text{C}_2\\text{H}_5\\text{ONa}$'], 0, '$\\text{CH}_3\\text{COOC}_2\\text{H}_5 + \\text{NaOH} \\rightarrow \\text{CH}_3\\text{COONa} + \\text{C}_2\\text{H}_5\\text{OH}$.', 1),
  mc('qb_chem12_mc2', 'chem12', 12, 8, 'Phức chất (GDPT 2018)', 'Trong phức chất $[\\text{Cu}(\\text{NH}_3)_4(\\text{H}_2\\text{O})_2]^{2+}$, nguyên tử trung tâm là:', ['Ion $\\text{Cu}^{2+}$', 'Phân tử $\\text{NH}_3$', 'Phân tử $\\text{H}_2\\text{O}$', 'Ion $\\text{NH}_4^+$'], 0, 'Ion kim loại chuyển tiếp $\\text{Cu}^{2+}$ đóng vai trò nguyên tử trung tâm nhận cặp electron từ các phối tử $\\text{NH}_3, \\text{H}_2\\text{O}$.', 1),
  tf('qb_chem12_tf1', 'chem12', 12, 5, 'Pin điện và Điện phân', 'Cho thế điện cực chuẩn $E^\\circ_{\\text{Zn}^{2+}/\\text{Zn}} = -0{,}76\\text{ V}$ và $E^\\circ_{\\text{Cu}^{2+}/\\text{Cu}} = +0{,}34\\text{ V}$. Xét pin điện hóa Zn–Cu chuẩn:', [
    ['Cực âm (anot) của pin là thanh Zn, xảy ra quá trình oxi hóa $\\text{Zn} \\rightarrow \\text{Zn}^{2+} + 2e$.', true, 'Kim loại có $E^\\circ$ nhỏ hơn đóng vai trò anot.'],
    ['Cực dương (catot) của pin là thanh Cu, xảy ra quá trình khử $\\text{Cu}^{2+} + 2e \\rightarrow \\text{Cu}$.', true, 'Đúng.'],
    ['Suất điện động chuẩn của pin Zn–Cu bằng $0{,}42\\text{ V}$.', false, '$E^\\circ_{\\text{pin}} = 0{,}34 - (-0{,}76) = 1{,}10\\text{ V}$.'],
    ['Electron di chuyển qua dây dẫn ngoài từ cực âm (Zn) sang cực dương (Cu).', true, 'Đúng chiều dòng electron trong pin Galvani.'],
  ], 'Tính suất điện động chuẩn $E^\\circ_{\\text{pin}} = E^\\circ_{\\text{catot}} - E^\\circ_{\\text{anot}} = 1{,}10\\text{ V}$.'),
  sa('qb_chem12_sa1', 'chem12', 12, 2, 'Carbohydrate', 'Thủy phân hoàn toàn $18\\text{ g}$ glucose ($M = 180\\text{ g/mol}$) thu được tối đa bao nhiêu mol $\\text{Ag}$ khi cho tác dụng hết với lượng dư thuốc thử Tollens?', 0.2, '$n_{\\text{glucose}} = 18/180 = 0{,}1\\text{ mol}$; mỗi phân tử glucose tạo $2\\text{ Ag} \\Rightarrow n_{\\text{Ag}} = 0{,}2\\text{ mol}$.'),

  mc('qb_bio12_mc1', 'bio12', 12, 1, 'Di truyền phân tử', 'Trong cơ chế điều hòa hoạt động của Operon Lac ở vi khuẩn *E. coli*, chất cảm ứng lactose gắn vào thành phần nào để bất hoạt nó?', ['Protein ức chế do gene điều hòa `lacI` tổng hợp', 'Vùng khởi động P (Promoter)', 'Gene cấu trúc `lacZ`', 'Enzyme RNA polymerase'], 0, 'Lactose (allolactose) bám vào protein ức chế làm thay đổi cấu hình không gian khiến nó không gắn được vào vùng vận hành O.', 2),
  mc('qb_bio12_mc2', 'bio12', 12, 3, 'Quy luật di truyền', 'Phép lai $AaBb \\times AaBb$ (hai cặp gene phân li độc lập, trội hoàn toàn) cho tỉ lệ kiểu hình ở đời con là:', ['$9 : 3 : 3 : 1$', '$3 : 1$', '$1 : 2 : 1$', '$1 : 1 : 1 : 1$'], 0, 'Theo quy luật phân li độc lập Mendel: $(3:1)(3:1) = 9:3:3:1$.', 1),
  tf('qb_bio12_tf1', 'bio12', 12, 4, 'Di truyền quần thể (Hardy–Weinberg)', 'Một quần thể ngẫu phối đang ở trạng thái cân bằng di truyền với tỉ lệ kiểu gene $0{,}36\\,AA : 0{,}48\\,Aa : 0{,}16\\,aa$:', [
    ['Tần số allele $A$ trong quần thể là $p = 0{,}6$.', true, '$p = 0{,}36 + 0{,}48/2 = 0{,}6$.'],
    ['Tần số allele $a$ trong quần thể là $q = 0{,}4$.', true, '$q = 1 - 0{,}6 = 0{,}4$.'],
    ['Ở thế hệ tiếp theo (nếu vẫn ngẫu phối và cân bằng), tỉ lệ kiểu gene $aa$ tăng lên $0{,}32$.', false, 'Quần thể cân bằng giữ nguyên cấu trúc $q^2 = 0{,}16$.'],
    ['Đột biến và chọn lọc tự nhiên không làm thay đổi tần số allele của quần thể.', false, 'Đột biến và chọn lọc tự nhiên đều là nhân tố tiến hóa làm thay đổi tần số allele.'],
  ], 'Áp dụng công thức Hardy–Weinberg $p^2 + 2pq + q^2 = 1$.'),
  sa('qb_bio12_sa1', 'bio12', 12, 6, 'Hệ sinh thái', 'Sinh vật sản xuất có năng lượng tích lũy là $10000\\text{ kcal}$. Nếu hiệu suất sinh thái qua mỗi bậc dinh dưỡng là $10\\%$, năng lượng ở bậc tiêu thụ bậc 2 (bậc dinh dưỡng cấp 3) bằng bao nhiêu kcal?', 100, 'Sinh vật tiêu thụ bậc 1: $10000 \\cdot 10\\% = 1000$; bậc 2: $1000 \\cdot 10\\% = 100\\text{ kcal}$.'),

  mc('qb_cs12_mc1', 'cs12', 12, 1, 'Trí tuệ nhân tạo (AI)', 'Ứng dụng nào sau đây thể hiện rõ năng lực Xử lí ngôn ngữ tự nhiên (NLP) của Trí tuệ nhân tạo?', ['Trợ lí ảo dịch thuật và tóm tắt văn bản tự động', 'Máy tính bỏ túi thực hiện phép cộng hai số', 'Bộ định tuyến Router chuyển tiếp gói tin', 'Cáp quang truyền tín hiệu ánh sáng'], 0, 'Xử lí ngôn ngữ tự nhiên giúp AI hiểu, dịch và sinh ngôn ngữ con người.', 1),
  mc('qb_cs12_mc2', 'cs12', 12, 2, 'Mạng máy tính TCP/IP', 'Thiết bị mạng nào có chức năng định tuyến gói tin giữa các mạng khác nhau dựa trên địa chỉ IP?', ['Router (Bộ định tuyến)', 'Switch (Bộ chuyển mạch)', 'Hub', 'Repeater'], 0, 'Router hoạt động ở tầng mạng dựa trên địa chỉ IP để nối các mạng khác nhau.', 1),
  tf('qb_cs12_tf1', 'cs12', 12, 4, 'Thiết kế Web HTML & CSS', 'Xét đoạn mã CSS: `.card { padding: 12px; border: 2px solid #ccc; margin: 16px; }`:', [
    ['Thuộc tính `padding` tạo khoảng đệm bên trong giữa nội dung và đường viền `border`.', true, 'Đúng mô hình hộp CSS Box Model.'],
    ['Thuộc tính `margin` tạo khoảng cách bên ngoài đường viền với các phần tử xung quanh.', true, 'Đúng.'],
    ['Bộ chọn `.card` áp dụng cho phần tử HTML có thuộc tính `id="card"`.', false, '`.card` chọn `class="card"`; `id="card"` dùng `#card`.'],
    ['Thẻ `<a>` trong HTML dùng để tạo siêu liên kết thông qua thuộc tính `href`.', true, 'Đúng chuẩn HTML5.'],
  ], 'Kiểm tra HTML5 và CSS Box Model.'),
  sa('qb_cs12_sa1', 'cs12', 12, 2, 'Địa chỉ IPv4', 'Mỗi địa chỉ IPv4 tiêu chuẩn (như `192.168.1.1`) có độ dài tổng cộng bao nhiêu bit?', 32, 'IPv4 gồm $4$ octet, mỗi octet $8$ bit nên tổng cộng $4 \\times 8 = 32$ bit.'),

  mc('qb_lit12_mc1', 'lit12', 12, 4, 'Đọc hiểu & Tiếng Việt 12', 'Biện pháp tu từ "nói mỉa" trong văn bản nghị luận hoặc hài kịch có tác dụng chính là gì?', ['Dùng lời khen bề mặt để châm biếm, phê phán ngầm đối tượng', 'Lặp lại từ ngữ ở đầu câu để tăng nhịp điệu', 'So sánh hai sự vật tương đồng về hình dáng', 'Chuyển đổi tên gọi dựa trên quan hệ gần gũi'], 0, 'Nói mỉa tạo sắc thái trào phúng thông qua sự đối lập giữa nghĩa bề mặt và nghĩa hàm ẩn.', 2),
  mc('qb_lit12_mc2', 'lit12', 12, 3, 'Văn chính luận Hồ Chí Minh', 'Trong *Tuyên ngôn Độc lập*, Hồ Chí Minh trích dẫn Tuyên ngôn Độc lập của Mỹ (1776) và Tuyên ngôn Nhân quyền và Dân quyền của Pháp (1791) nhằm mục đích gì?', ['Khẳng định quyền bình đẳng, tự do của dân tộc Việt Nam trên cơ sở pháp lí quốc tế', 'Ca ngợi chính sách cai trị của thực dân Pháp', 'Chỉ trích tư tưởng dân chủ tư sản', 'Minh họa cho nghệ thuật miêu tả thiên nhiên'], 0, 'Đây là nghệ thuật lập luận "gậy ông đập lưng ông" đầy thuyết phục.', 2),
  tf('qb_lit12_tf1', 'lit12', 12, 4, 'Cấu trúc đề Ngữ văn THPT 2025', 'Xét yêu cầu làm bài môn Ngữ văn theo Chương trình GDPT 2018:', [
    ['Ngữ liệu phần Đọc hiểu trong đề thi Tốt nghiệp THPT từ 2025 hoàn toàn nằm ngoài SGK.', true, 'Đúng chủ trương đánh giá năng lực, chống học vẹt.'],
    ['Phần Viết gồm hai nhiệm vụ: viết đoạn văn (khoảng 200 chữ) và viết bài văn (khoảng 600 chữ).', true, 'Đúng cấu trúc đề minh họa 2025.'],
    ['Khi viết bài nghị luận văn học về ngữ liệu ngoài SGK, thí sinh chỉ cần chép lại tóm tắt cốt truyện.', false, 'Cần phân tích đặc sắc nội dung, nghệ thuật của ngữ liệu mới.'],
    ['Việc trích dẫn dẫn chứng cần chính xác, tôn trọng quyền sở hữu trí tuệ của tác giả.', true, 'Đúng yêu cầu Tiếng Việt 12.'],
  ], 'Nắm chắc định hướng đề thi Ngữ văn GDPT 2018.'),

  mc('qb_eng12_mc1', 'eng12', 12, 2, 'Double Comparatives', 'Choose the correct option: "The more renewable energy we use, ______ our carbon footprint becomes."', ['the smaller', 'smaller', 'the smallest', 'more small'], 0, 'So sánh kép: `The + comparative..., the + comparative...`.', 1),
  mc('qb_eng12_mc2', 'eng12', 12, 3, 'Causative Form', 'Choose the best option: "We are going to have our school website ______ by a local IT team."', ['redesigned', 'redesign', 'redesigning', 'to redesign'], 0, 'Thể sai khiến bị động: `have + something + V3/ed`.', 2),
  tf('qb_eng12_tf1', 'eng12', 12, 5, 'Academic English & Exam Format 2025', 'Decide whether each statement about English grammar and usage is TRUE or FALSE:', [
    ['In "My sister, who lives in Da Nang, works in AI", the relative clause cannot use "that".', true, 'Non-defining relative clauses after commas never use `that`.'],
    ['"Hardly had the class started when the fire alarm rang" uses correct inversion.', true, '`Hardly + had + S + V3/ed + when + S + V2/ed` is standard inversion.'],
    ['"Such a hot day it was that we stayed indoors" is standard un-inverted order.', false, 'Standard order is `It was such a hot day that...`.'],
    ['Lifelong learning helps workers adapt quickly to automation and AI.', true, 'Matches Unit 10 Lifelong Learning theme.'],
  ], 'Verify non-defining clauses, inversion, and Unit 10 vocabulary.'),

  mc('qb_hist12_mc1', 'hist12', 12, 2, 'ASEAN – Những chặng đường lịch sử', 'Việt Nam chính thức trở thành thành viên thứ 7 của Hiệp hội các quốc gia Đông Nam Á (ASEAN) vào năm nào?', ['1995', '1967', '2007', '2015'], 0, 'Ngày 28/7/1995, Việt Nam gia nhập ASEAN, mở ra giai đoạn hội nhập khu vực sâu rộng.', 1),
  mc('qb_hist12_mc2', 'hist12', 12, 4, 'Công cuộc Đổi mới 1986', 'Nội dung trọng tâm của đường lối Đổi mới do Đại hội VI (12/1986) đề ra là:', ['Đổi mới toàn diện, đồng bộ nhưng lấy đổi mới kinh tế làm trọng tâm', 'Chỉ đổi mới tổ chức hành chính, giữ nguyên cơ chế bao cấp', 'Đóng cửa nền kinh tế, hạn chế hợp tác với bên ngoài', 'Ưu tiên phát triển công nghiệp nặng bằng mọi giá'], 0, 'Đại hội VI xác định đổi mới kinh tế là trọng tâm, xóa bỏ cơ chế tập trung quan liêu bao cấp.', 1),
  tf('qb_hist12_tf1', 'hist12', 12, 3, 'Cách mạng tháng Tám 1945 & Kháng chiến 1945–1975', 'Đọc tư liệu: "Hỡi đồng bào toàn quốc! Chúng ta muốn hòa bình, chúng ta phải nhân nhượng. Nhưng chúng ta càng nhân nhượng, thực dân Pháp càng lấn tới..." (Lời kêu gọi toàn quốc kháng chiến, 19/12/1946). Xét các nhận định sau:', [
    ['Đoạn tư liệu phản ánh thiện chí hòa bình của Chính phủ Việt Nam Dân chủ Cộng hòa trước khi toàn quốc kháng chiến bùng nổ.', true, 'Đúng nội dung Lời kêu gọi ngày 19/12/1946.'],
    ['Chiến thắng Điện Biên Phủ (1954) buộc thực dân Pháp phải kí Hiệp định Giơ-ne-vơ về chấm dứt chiến tranh ở Đông Dương.', true, 'Đúng mốc lịch sử 1954.'],
    ['Đại thắng mùa Xuân năm 1975 đã kết thúc hoàn toàn cuộc kháng chiến chống Mỹ, cứu nước và thống nhất đất nước.', true, 'Đúng mốc 30/4/1975.'],
    ['Sau năm 1975, Việt Nam hoàn toàn không phải tiến hành cuộc chiến tranh nào để bảo vệ biên giới Tổ quốc.', false, 'Nhân dân ta còn phải chiến đấu bảo vệ biên giới Tây Nam và biên giới phía Bắc (1975–1979).'],
  ], 'Phân tích đúng tư liệu lịch sử và các mốc 1946, 1954, 1975, 1979.'),
];
