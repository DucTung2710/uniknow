export type K12Grade = 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type K12TextbookSet = 'Kết nối tri thức' | 'Chân trời sáng tạo' | 'Cánh diều';

export const K12_TEXTBOOK_SETS: K12TextbookSet[] = [
  'Kết nối tri thức',
  'Chân trời sáng tạo',
  'Cánh diều',
];

export type K12WorksheetGoal =
  | 'Ôn tập nền tảng bám sát SGK'
  | 'Kiểm tra 15 phút & Giữa kỳ'
  | 'Luyện thi vào lớp 10 (THPT)'
  | 'Phân hóa Học sinh giỏi'
  | 'Ôn thi Tốt nghiệp THPT (2025+)';

export interface K12LevelProfile {
  level: 'CAP_2' | 'CAP_3';
  levelLabel: string;
  subjects: string[];
  goals: K12WorksheetGoal[];
  defaultGoal: K12WorksheetGoal;
  scienceStructure: string;
  questionFormatSummary: string;
  capstoneFocus: string;
}

export interface K12WorksheetInput {
  grade: K12Grade;
  subject: string;
  textbookSet: K12TextbookSet;
  topic: string;
  goal: K12WorksheetGoal;
  questionCount: number;
  maDang?: string;
}

export interface K12SummaryFormula {
  title: string;
  latex?: string;
  note: string;
}

export interface K12WorksheetQuestion {
  id: string;
  order: number;
  tier: 'NB' | 'TH' | 'VD' | 'VDC';
  tierLabel: string;
  questionFormat: 'MULTIPLE_CHOICE' | 'TRUE_FALSE_CLUSTER' | 'SHORT_ANSWER';
  prompt: string;
  formulaLatex?: string;
  options?: { label: 'A' | 'B' | 'C' | 'D'; text: string }[];
  trueFalseStatements?: { key: 'a' | 'b' | 'c' | 'd'; statement: string; isTrue: boolean }[];
  correctAnswer: string;
  stepByStepSolution: string;
  trapAndTip: string;
}

export interface K12WorksheetDocument {
  input: K12WorksheetInput;
  profile: K12LevelProfile;
  tierBreakdown: {
    nhanBiet: number;
    thongHieu: number;
    vanDung: number;
    vanDungCao: number;
  };
  part1Summary: {
    coreConceptOverview: string;
    formulas: K12SummaryFormula[];
    commonPitfalls: string[];
  };
  part2Questions: K12WorksheetQuestion[];
}

export const K12_COMPARISON_MATRIX: {
  criterion: string;
  cap2: string;
  cap3: string;
}[] = [
  {
    criterion: 'Tổ chức Môn học',
    cap2: 'Tích hợp Khoa học Tự nhiên (Lý-Hóa-Sinh) & Lịch sử - Địa lí',
    cap3: 'Phân môn chuyên sâu (Toán, Vật lí, Hóa học, Sinh học, Tin học...)',
  },
  {
    criterion: 'Định dạng Câu hỏi',
    cap2: 'Trắc nghiệm 4 lựa chọn kết hợp Tự luận / Điền số thực tế',
    cap3: 'Chuẩn Đề Minh Họa 2025+: Phần I (ABCD), Phần II (Đúng/Sai a,b,c,d), Phần III (Trả lời ngắn)',
  },
  {
    criterion: 'Mục tiêu Trọng tâm',
    cap2: 'Hình thành tư duy nền tảng & Thi tuyển sinh vào Lớp 10 THPT',
    cap3: 'Thành thạo giải thuật nhanh, mô hình hóa & Thi Tốt nghiệp THPT',
  },
];

export function detectK12LevelProfile(grade: K12Grade): K12LevelProfile {
  if (grade <= 9) {
    const goals: K12WorksheetGoal[] =
      grade === 9
        ? [
            'Luyện thi vào lớp 10 (THPT)',
            'Ôn tập nền tảng bám sát SGK',
            'Kiểm tra 15 phút & Giữa kỳ',
            'Phân hóa Học sinh giỏi',
          ]
        : [
            'Ôn tập nền tảng bám sát SGK',
            'Kiểm tra 15 phút & Giữa kỳ',
            'Phân hóa Học sinh giỏi',
          ];

    return {
      level: 'CAP_2',
      levelLabel: `Cấp 2 · THCS (Lớp ${grade})`,
      subjects: [
        'Toán',
        'Khoa học Tự nhiên (KHTN)',
        'Ngữ văn',
        'Tiếng Anh',
        'Lịch sử & Địa lí',
        'Tin học',
      ],
      goals,
      defaultGoal: grade === 9 ? 'Luyện thi vào lớp 10 (THPT)' : 'Ôn tập nền tảng bám sát SGK',
      scienceStructure: 'Tích hợp liên môn KHTN & Lịch sử - Địa lí theo GDPT 2018',
      questionFormatSummary: 'Trắc nghiệm 4 lựa chọn + Trả lời ngắn tính toán cơ bản',
      capstoneFocus:
        grade === 9
          ? 'Trọng tâm chuyển cấp vào Lớp 10 THPT'
          : 'Xây nền khái niệm trực quan & bài toán đời sống',
    };
  }

  return {
    level: 'CAP_3',
    levelLabel: `Cấp 3 · THPT (Lớp ${grade})`,
    subjects: [
      'Toán',
      'Vật lí',
      'Hóa học',
      'Sinh học',
      'Tin học (Python)',
      'Ngữ văn',
      'Tiếng Anh',
      'Lịch sử',
    ],
    goals: [
      'Ôn thi Tốt nghiệp THPT (2025+)',
      'Kiểm tra 15 phút & Giữa kỳ',
      'Ôn tập nền tảng bám sát SGK',
      'Phân hóa Học sinh giỏi',
    ],
    defaultGoal:
      grade === 12 ? 'Ôn thi Tốt nghiệp THPT (2025+)' : 'Kiểm tra 15 phút & Giữa kỳ',
    scienceStructure: 'Phân môn chuyên sâu chuẩn định hướng nghề nghiệp THPT',
    questionFormatSummary: 'Chuẩn 2025+: Trắc nghiệm ABCD + Đúng/Sai 4 ý (a,b,c,d) + Trả lời ngắn',
    capstoneFocus:
      grade === 12
        ? 'Tối ưu tốc độ & độ chính xác cho Kỳ thi Tốt nghiệp THPT'
        : 'Chuyên đề hàm số, định luật bảo toàn & tư duy giải thuật',
  };
}

const TOPIC_MAP: Record<string, string[]> = {
  Toán_6: ['Ước chung lớn nhất & Bội chung nhỏ nhất', 'Số nguyên & Phép toán', 'Hình học trực quan'],
  Toán_7: ['Tỉ lệ thức & Đại lượng tỉ lệ', 'Tam giác bằng nhau', 'Xác suất thực nghiệm'],
  Toán_8: ['Hằng đẳng thức đáng nhớ', 'Hàm số bậc nhất y = ax + b', 'Định lý Thales & Tam giác đồng dạng'],
  Toán_9: ['Hệ phương trình bậc nhất hai ẩn', 'Hàm số y = ax² & Phương trình bậc hai', 'Đường tròn & Góc nội tiếp'],
  Toán_10: ['Hàm số bậc hai & Parabol', 'Bất phương trình bậc hai một ẩn', 'Hệ thức lượng trong tam giác & Vectơ'],
  Toán_11: ['Hàm số lượng giác & Phương trình lượng giác', 'Cấp số cộng & Cấp số nhân', 'Đạo hàm & Quan hệ vuông góc'],
  Toán_12: ['Khảo sát sự biến thiên & Cực trị hàm số', 'Nguyên hàm, Tích phân & Ứng dụng', 'Phương pháp tọa độ Oxyz'],
};

export function getSuggestedTopicsForGradeSubject(grade: K12Grade, subject: string): string[] {
  if (subject.startsWith('Toán')) {
    return (
      TOPIC_MAP[`Toán_${grade}`] ?? [
        'Hàm số & Đồ thị trọng tâm',
        'Phương trình & Bất phương trình',
        'Hình học giải tích',
      ]
    );
  }
  if (subject.includes('KHTN') || subject.includes('Vật lí')) {
    return grade <= 9
      ? ['Chuyển động cơ & Tốc độ', 'Định luật Ohm & Mạch điện', 'Ánh sáng & Thấu kính']
      : ['Động học & Định luật Newton', 'Dao động điều hòa & Sóng cơ', 'Điện trường & Dòng điện không đổi'];
  }
  if (subject.includes('Hóa')) {
    return ['Cân bằng hóa học & pH dung dịch', 'Este – Lipit & Cacbohiđrat', 'Pin điện hóa & Kim loại kiềm'];
  }
  if (subject.includes('Tin')) {
    return ['Vòng lặp & Danh sách Python', 'Hàm đệ quy & Thuật toán tìm kiếm', 'Xử lý chuỗi & Quy hoạch động'];
  }
  if (subject.includes('Tiếng Anh')) {
    return ['Thì động từ & Câu điều kiện', 'Mệnh đề quan hệ & Câu bị động', 'Đọc hiểu & Từ vựng học thuật'];
  }
  return [
    `Chuyên đề trọng tâm ${subject} Lớp ${grade}`,
    `Ôn tập tổng hợp giữa kỳ ${subject}`,
    `Vận dụng thực tiễn ${subject}`,
  ];
}

export function computeFourTierCounts(questionCount: number): {
  nhanBiet: number;
  thongHieu: number;
  vanDung: number;
  vanDungCao: number;
} {
  const safeTotal = Math.max(4, Math.round(questionCount));
  const nhanBiet = Math.max(1, Math.round(safeTotal * 0.3));
  const thongHieu = Math.max(1, Math.round(safeTotal * 0.35));
  const vanDungCao = Math.max(1, Math.round(safeTotal * 0.1));
  const vanDung = Math.max(1, safeTotal - nhanBiet - thongHieu - vanDungCao);
  return { nhanBiet, thongHieu, vanDung, vanDungCao };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function generateDeterministicK12Worksheet(
  input: K12WorksheetInput
): K12WorksheetDocument {
  const profile = detectK12LevelProfile(input.grade);
  const tierBreakdown = computeFourTierCounts(input.questionCount);
  const seedBase = hashSeed(
    `${input.grade}_${input.subject}_${input.topic}_${input.goal}_${input.maDang || ''}`
  );

  const isCap3 = profile.level === 'CAP_3';
  const formulas: K12SummaryFormula[] = isCap3
    ? [
        {
          title: `Công thức cốt lõi · ${input.topic}`,
          latex:
            input.subject.includes('Vật lí')
              ? '\\vec{F}_{hl} = m\\vec{a}, \\quad W_d = \\frac{1}{2}mv^2'
              : input.subject.includes('Hóa')
              ? 'n = \\frac{m}{M} = C_M \\cdot V = \\frac{V_{\\text{đkc}}}{24.79}'
              : 'y = ax^2 + bx + c \\implies x_I = -\\frac{b}{2a}, \\quad \\Delta = b^2 - 4ac',
          note: 'Kiểm tra kỹ điều kiện xác định và dấu hệ số trước khi kết luận.',
        },
        {
          title: 'Quy tắc kiểm tra nhanh trắc nghiệm & trả lời ngắn',
          latex: '\\text{Làm tròn theo yêu cầu (mặc định 2 chữ số thập phân)}',
          note: 'Với câu Đúng/Sai 4 ý: 1 ý = 0.1đ, 2 ý = 0.25đ, 3 ý = 0.5đ, 4 ý = 1.0đ.',
        },
      ]
    : [
        {
          title: `Kiến thức trọng tâm Lớp ${input.grade}`,
          latex: 'ax + b = 0 \\implies x = -\\frac{b}{a} \\quad (a \\neq 0)',
          note: 'Luôn đối chiếu điều kiện xác định và đơn vị thực tế ở bước kết luận.',
        },
        {
          title: 'Công thức liên hệ thực tiễn',
          latex: 'v = \\frac{s}{t}, \\quad P = \\frac{A}{t}',
          note: 'Đổi thống nhất về cùng hệ đơn vị SI trước khi thay số.',
        },
      ];

  const tierSequence: { tier: 'NB' | 'TH' | 'VD' | 'VDC'; label: string }[] = [
    ...Array.from({ length: tierBreakdown.nhanBiet }, () => ({
      tier: 'NB' as const,
      label: 'Nhận biết (30%)',
    })),
    ...Array.from({ length: tierBreakdown.thongHieu }, () => ({
      tier: 'TH' as const,
      label: 'Thông hiểu (35%)',
    })),
    ...Array.from({ length: tierBreakdown.vanDung }, () => ({
      tier: 'VD' as const,
      label: 'Vận dụng (25%)',
    })),
    ...Array.from({ length: tierBreakdown.vanDungCao }, () => ({
      tier: 'VDC' as const,
      label: 'Vận dụng cao (10%)',
    })),
  ];

  const part2Questions: K12WorksheetQuestion[] = tierSequence.map((t, idx) => {
    const order = idx + 1;
    const s = (seedBase + order * 37) % 19;
    const a = (s % 5) + 2;
    const b = ((s + 3) % 7) + 3;
    const c = ((s + 5) % 6) + 1;

    // Include GDPT 2018 True/False and Short Answer questions for Cấp 3 / higher orders
    if (isCap3 && order === Math.max(2, tierSequence.length - 1)) {
      const vertexX = b;
      const fx = `y = x^2 - ${2 * vertexX}x + ${vertexX * vertexX + c}`;
      return {
        id: `k12_q_${order}`,
        order,
        tier: t.tier,
        tierLabel: t.label,
        questionFormat: 'TRUE_FALSE_CLUSTER',
        prompt: `[${input.topic}${input.maDang ? ` · ${input.maDang}` : ''}] Xét hàm số bậc hai cho bởi biểu thức sau. Hãy xác định tính Đúng/Sai của từng mệnh đề a, b, c, d:`,
        formulaLatex: fx,
        trueFalseStatements: [
          {
            key: 'a',
            statement: `Đồ thị hàm số có trục đối xứng là đường thẳng x = ${vertexX}.`,
            isTrue: true,
          },
          {
            key: 'b',
            statement: `Giá trị nhỏ nhất của hàm số trên ℝ bằng ${c}.`,
            isTrue: true,
          },
          {
            key: 'c',
            statement: `Hàm số đồng biến trên khoảng (-∞; ${vertexX}).`,
            isTrue: false,
          },
          {
            key: 'd',
            statement: `Tại x = 0, tung độ giao điểm với trục Oy bằng ${vertexX * vertexX + c + 2}.`,
            isTrue: false,
          },
        ],
        correctAnswer: 'a) ĐÚNG · b) ĐÚNG · c) SAI · d) SAI',
        stepByStepSolution: `Ta viết lại y = (x - ${vertexX})² + ${c}.\n• Trục đối xứng x = ${vertexX} (a đúng).\n• Hệ số a = 1 > 0 nên GTNN là ${c} tại x = ${vertexX} (b đúng).\n• Hàm số nghịch biến trên (-∞; ${vertexX}) và đồng biến trên (${vertexX}; +∞) (c sai).\n• Tại x = 0, y(0) = ${vertexX * vertexX + c} (d sai).`,
        trapAndTip: 'Cẩn thận nhầm dấu trục đối xứng x = -b/(2a) và chiều biến thiên khi hệ số a > 0.',
      };
    }

    if (order === tierSequence.length) {
      const mVal = a * 2;
      const nVal = b * 3;
      const ans = gcd(mVal, nVal);
      return {
        id: `k12_q_${order}`,
        order,
        tier: t.tier,
        tierLabel: t.label,
        questionFormat: 'SHORT_ANSWER',
        prompt: `[${input.topic}] Một bài toán phân hóa yêu cầu tìm giá trị nguyên dương lớn nhất k thỏa mãn cùng chia hết cho cả ${mVal} và ${nVal} (hoặc tính ƯCLN(${mVal}, ${nVal})). Hãy điền kết quả số nguyên:`,
        formulaLatex: `k = \\gcd(${mVal}, ${nVal})`,
        correctAnswer: String(ans),
        stepByStepSolution: `Áp dụng thuật toán Euclid: ƯCLN(${mVal}, ${nVal}) = ${ans}.`,
        trapAndTip: 'Kiểm tra lại kết quả bằng cách lấy cả hai số chia thử cho k xem có dư 0 không.',
      };
    }

    // Standard 4-choice deterministic question
    const xVal = a + 1;
    const resultVal = a * xVal + b;
    const distractors = [resultVal + a, resultVal - 2, resultVal + b];
    const labels: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
    const correctIdx = (order + s) % 4;
    const pool = [...distractors];
    const options = labels.map((label, lIdx) => {
      if (lIdx === correctIdx) {
        return { label, text: `${resultVal}` };
      }
      const nextWrong = pool.shift() ?? resultVal + lIdx + 1;
      return { label, text: `${nextWrong}` };
    });

    return {
      id: `k12_q_${order}`,
      order,
      tier: t.tier,
      tierLabel: t.label,
      questionFormat: 'MULTIPLE_CHOICE',
      prompt: `[${input.topic}${input.maDang ? ` · ${input.maDang}` : ''}] Cho biểu thức phụ thuộc tham số f(x) = ${a}x + ${b}. Tính giá trị của f(${xVal}) theo chuẩn ${input.textbookSet}:`,
      formulaLatex: `f(${xVal}) = ${a} \\cdot ${xVal} + ${b}`,
      options,
      correctAnswer: labels[correctIdx],
      stepByStepSolution: `Thay x = ${xVal} vào f(x) = ${a}x + ${b}, ta được f(${xVal}) = ${a * xVal} + ${b} = ${resultVal}. Chọn ${labels[correctIdx]}.`,
      trapAndTip: 'Thực hiện phép nhân trước phép cộng và kiểm tra dấu của hằng số tự do.',
    };
  });

  return {
    input,
    profile,
    tierBreakdown,
    part1Summary: {
      coreConceptOverview: `Phiếu bài tập chuẩn GDPT 2018 (${input.textbookSet}) dành cho ${profile.levelLabel} · Môn ${input.subject}, chuyên đề "${input.topic}" hướng tới mục tiêu "${input.goal}".`,
      formulas,
      commonPitfalls: [
        'Quên đặt điều kiện xác định của biến số trước khi biến đổi tương đương.',
        'Nhầm lẫn giữa câu hỏi chọn MỘT đáp án đúng với đánh giá ĐÚNG/SAI từng ý độc lập (a, b, c, d).',
        'Không kiểm tra lại đơn vị đo hoặc làm tròn sai chữ số thập phân ở câu trả lời ngắn.',
      ],
    },
    part2Questions,
  };
}

export function buildK12WorksheetMarkdownPrompt(input: K12WorksheetInput): string {
  const profile = detectK12LevelProfile(input.grade);
  const tiers = computeFourTierCounts(input.questionCount);
  return [
    `# YÊU CẦU TẠO PHIẾU BÀI TẬP CHUẨN GDPT 2018`,
    `- **Cấp & Khối lớp**: ${profile.levelLabel}`,
    `- **Môn học**: ${input.subject} (Bộ SGK: ${input.textbookSet})`,
    `- **Chuyên đề**: ${input.topic}${input.maDang ? ` (Mã dạng: ${input.maDang})` : ''}`,
    `- **Mục tiêu**: ${input.goal}`,
    `- **Ma trận ${input.questionCount} câu**: ${tiers.nhanBiet} Nhận biết · ${tiers.thongHieu} Thông hiểu · ${tiers.vanDung} Vận dụng · ${tiers.vanDungCao} Vận dụng cao.`,
    `- **Định dạng**: ${profile.questionFormatSummary}. Trình bày công thức bằng LaTeX và kèm Phần 3 Đáp án & Lời giải chi tiết.`,
  ].join('\n');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPrintableK12WorksheetHtml(doc: K12WorksheetDocument): string {
  const rows = doc.part2Questions
    .map((q) => {
      const opts = q.options
        ? `<div class="opts">${q.options
            .map((o) => `<span><strong>${o.label}.</strong> ${escapeHtml(o.text)}</span>`)
            .join(' &nbsp;&nbsp; ')}</div>`
        : '';
      const tf = q.trueFalseStatements
        ? `<ul>${q.trueFalseStatements
            .map((s) => `<li><strong>${s.key})</strong> ${escapeHtml(s.statement)}</li>`)
            .join('')}</ul>`
        : '';
      return `<div class="q">
        <p><strong>Câu ${q.order} (${escapeHtml(q.tierLabel)}):</strong> ${escapeHtml(q.prompt)}</p>
        ${opts}
        ${tf}
      </div>`;
    })
    .join('\n');

  const answers = doc.part2Questions
    .map(
      (q) =>
        `<li><strong>Câu ${q.order}:</strong> ${escapeHtml(q.correctAnswer)} — ${escapeHtml(
          q.stepByStepSolution
        )}</li>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Phiếu Bài Tập Lớp ${doc.input.grade} - ${escapeHtml(doc.input.subject)}</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 820px; margin: 24px auto; padding: 0 16px; color: #1c1917; line-height: 1.5; }
    h1 { font-size: 18px; margin-bottom: 4px; }
    .meta { font-size: 13px; color: #57534e; margin-bottom: 16px; border-bottom: 1px solid #d6d3d1; padding-bottom: 10px; }
    .q { margin-bottom: 14px; }
    .opts { margin-top: 6px; font-size: 14px; }
    hr { margin: 24px 0; border: none; border-top: 1px dashed #a8a29e; }
  </style>
</head>
<body>
  <h1>PHIẾU BÀI TẬP ${escapeHtml(doc.profile.levelLabel.toUpperCase())} · MÔN ${escapeHtml(
    doc.input.subject.toUpperCase()
  )}</h1>
  <div class="meta">
    Chuyên đề: <strong>${escapeHtml(doc.input.topic)}</strong> · Bộ SGK: ${escapeHtml(
    doc.input.textbookSet
  )} · Mục tiêu: ${escapeHtml(doc.input.goal)}
  </div>
  ${rows}
  <hr />
  <h2>ĐÁP ÁN &amp; HƯỚNG DẪN GIẢI CHI TIẾT</h2>
  <ol>${answers}</ol>
</body>
</html>`;
}
