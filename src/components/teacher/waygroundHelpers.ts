import type {
  ClassroomAssignment,
  ClassroomStudentMember,
  Question,
  StudentHomeworkSubmission,
} from '../../types';
import { formatCsvCell } from '../../utils/adminHelpers';
import { parseNumericOrFractionAnswer } from '../../utils/fairnessEngine';

export type QuestionCellStatus = 'unsubmitted' | 'correct' | 'wrong' | 'pending';

export interface AssignmentParticipantRow {
  studentId: string;
  fullName: string;
  email: string;
  submission?: StudentHomeworkSubmission;
  score10: number | null;
  scorePercent: number | null;
  cells: QuestionCellStatus[];
}

export interface AssignmentReportSummary {
  accuracyPercent: number;
  completionPercent: number;
  totalStudents: number;
  totalQuestions: number;
  questionPassRates: number[];
  cheatWarningCount: number;
  rows: AssignmentParticipantRow[];
}

function evaluateQuestionCell(
  submission: StudentHomeworkSubmission | undefined,
  question: Question | undefined,
  qId: string
): QuestionCellStatus {
  if (!submission) return 'unsubmitted';
  const payload = submission.answersPayload?.[qId];
  if (payload && typeof payload === 'object') {
    if (typeof payload.isCorrect === 'boolean') return payload.isCorrect ? 'correct' : 'wrong';
    const selected = payload.selectedOption ?? payload.answer;
    const correctOpt = (question?.staticOptions || question?.optionsPayload)?.find((o) => o.isCorrect);
    if (selected !== undefined && correctOpt) {
      return String(selected).trim().toLowerCase() === correctOpt.text.trim().toLowerCase()
        ? 'correct'
        : 'wrong';
    }
  }
  if (typeof payload === 'boolean') return payload ? 'correct' : 'wrong';
  if (submission.gradingStatus === 'PENDING_TEACHER_REVIEW') return 'pending';
  return submission.finalScoreScale10 >= 5 ? 'correct' : 'wrong';
}

/** Compute truthful Wayground-style report metrics and Q1..Qn participant matrix. */
export function buildAssignmentReportSummary(
  assignment: ClassroomAssignment,
  students: ClassroomStudentMember[],
  questions: Question[]
): AssignmentReportSummary {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const seenStudentIds = new Set<string>();
  const participants: { id: string; fullName: string; email: string }[] = [];

  for (const st of students) {
    seenStudentIds.add(st.userId);
    participants.push({ id: st.userId, fullName: st.fullName, email: st.email });
  }
  for (const sub of assignment.submissions) {
    if (!seenStudentIds.has(sub.studentUserId)) {
      participants.push({
        id: sub.studentUserId,
        fullName: sub.studentFullName,
        email: sub.studentEmail,
      });
    }
  }

  const rows: AssignmentParticipantRow[] = participants.map((p) => {
    const submission = assignment.submissions.find(
      (s) =>
        s.studentUserId === p.id ||
        Boolean(p.email && s.studentEmail.trim().toLowerCase() === p.email.trim().toLowerCase())
    );
    const cells = assignment.questionIds.map((qId) =>
      evaluateQuestionCell(submission, qMap.get(qId), qId)
    );
    const score10 = submission ? submission.finalScoreScale10 : null;
    const scorePercent = score10 !== null ? Math.round(score10 * 10) : null;
    return {
      studentId: p.id,
      fullName: p.fullName,
      email: p.email,
      submission,
      score10,
      scorePercent,
      cells,
    };
  });

  const submittedRows = rows.filter((r) => Boolean(r.submission));
  const totalStudents = participants.length;
  const completionPercent =
    totalStudents > 0 ? Math.round((submittedRows.length / totalStudents) * 100) : 0;
  const accuracyPercent =
    submittedRows.length > 0
      ? Math.round(
          submittedRows.reduce((acc, r) => acc + (r.scorePercent ?? 0), 0) / submittedRows.length
        )
      : 0;

  const questionPassRates = assignment.questionIds.map((_, qIdx) => {
    if (submittedRows.length === 0) return 0;
    const correctCount = submittedRows.filter((r) => r.cells[qIdx] === 'correct').length;
    return Math.round((correctCount / submittedRows.length) * 100);
  });

  const cheatWarningCount = assignment.submissions.filter(
    (s) => s.tabSwitchCount > 0 || s.integrityStatus !== 'CLEAN'
  ).length;

  return {
    accuracyPercent,
    completionPercent,
    totalStudents,
    totalQuestions: assignment.questionIds.length,
    questionPassRates,
    cheatWarningCount,
    rows,
  };
}

/** Prepend a single UTF-8 BOM ('\uFEFF') without duplicating an existing BOM so Excel renders Vietnamese diacritics accurately. */
export function ensureUtf8Bom(csvText: string): string {
  return csvText.startsWith('\uFEFF') ? csvText : `\uFEFF${csvText}`;
}

/** Format assignment report rows into Excel-safe UTF-8 BOM CSV with RFC-4180 escaping. */
export function buildAssignmentReportCsv(
  assignment: ClassroomAssignment,
  rows: AssignmentParticipantRow[]
): string {
  const headers = [
    'Học sinh',
    'Email',
    'Trạng thái',
    'Điểm (Thang 10)',
    'Chuyển tab',
    ...assignment.questionIds.map((_, idx) => `Q${idx + 1}`),
  ];
  const cellLabel: Record<QuestionCellStatus, string> = {
    correct: 'Đúng',
    wrong: 'Sai',
    pending: 'Chờ chấm',
    unsubmitted: '-',
  };
  const lines = [headers.map(formatCsvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.fullName,
        r.email,
        r.submission ? r.submission.gradingStatus : 'CHƯA NỘP',
        r.score10 !== null ? r.score10 : '',
        r.submission ? r.submission.tabSwitchCount : 0,
        ...r.cells.map((c) => cellLabel[c]),
      ]
        .map(formatCsvCell)
        .join(',')
    );
  }
  return ensureUtf8Bom(lines.join('\r\n'));
}

/** Parse RFC-4180 CSV text (supporting multiline quoted fields, "" escapes, and , or ; separator) into rows. */
export function parseCsvMatrix(rawText: string): string[][] {
  const input = rawText.replace(/^\uFEFF/, '');
  const firstLine = input.split(/\r?\n/, 1)[0] || '';
  const delimiter = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r' && input[i + 1] === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function parseWaygroundCsvQuestions(
  rawText: string,
  subjectId: string
): Omit<Question, 'id' | 'isVerified'>[] | null {
  const rows = parseCsvMatrix(rawText);
  if (rows.length < 2) return null;

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idxQuestion = headers.indexOf('question text');
  const idxType = headers.indexOf('question type');
  if (idxQuestion === -1 || headers.indexOf('option 1') === -1) return null;

  const optionCols = ['option 1', 'option 2', 'option 3', 'option 4', 'option 5']
    .map((name) => headers.indexOf(name))
    .filter((idx) => idx !== -1);
  const idxCorrect = headers.indexOf('correct answer');
  const idxTime = headers.indexOf('time in seconds');
  const idxExplain = headers.indexOf('answer explanation');

  const questions: Omit<Question, 'id' | 'isVerified'>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const prompt = (row[idxQuestion] || '').trim();
    const firstOpt = optionCols[0] !== undefined ? (row[optionCols[0]] || '').trim() : '';

    // Skip built-in English or Vietnamese instruction row
    if (
      !prompt ||
      (/text of the question/i.test(prompt) && /\(required\)/i.test(prompt)) ||
      /^text for option 1/i.test(firstOpt) ||
      /^nhập đề bài \(bắt buộc\)$/i.test(prompt)
    ) {
      continue;
    }

    const rawType = idxType !== -1 ? (row[idxType] || '').trim().toLowerCase() : 'multiple choice';
    const isShortType =
      rawType.includes('fill-in-the-blank') ||
      rawType.includes('open-ended') ||
      rawType.includes('draw');
    const rawCorrect = idxCorrect !== -1 ? (row[idxCorrect] || '').trim() : '';
    const correctIndices = new Set(
      rawCorrect
        .split(/[,\s;]+/)
        .map((n) => Number.parseInt(n, 10))
        .filter((n) => Number.isFinite(n) && n >= 1)
    );
    const parsedTime = idxTime !== -1 ? Number.parseInt((row[idxTime] || '').trim(), 10) : NaN;
    const estimatedSeconds = Number.isFinite(parsedTime) && parsedTime > 0 ? parsedTime : 30;
    const rawExplain = idxExplain !== -1 ? (row[idxExplain] || '').trim() : '';
    const nonEmptyOpts = optionCols
      .map((colIdx) => (row[colIdx] || '').trim())
      .filter(Boolean);

    if (isShortType || nonEmptyOpts.length < 2) {
      const acceptableHint =
        nonEmptyOpts.length > 0 ? `Đáp án gợi ý: ${nonEmptyOpts.join(' / ')}` : '';
      let parsedShortAnswer: number | undefined;
      for (const candidate of [...nonEmptyOpts, rawCorrect].filter(Boolean)) {
        const num = parseNumericOrFractionAnswer(candidate);
        if (Number.isFinite(num)) {
          parsedShortAnswer = num;
          break;
        }
      }
      questions.push({
        subjectId,
        chapterNumber: 1,
        topicName: 'Câu hỏi nhập từ CSV',
        questionType: 'SHORT_ANSWER',
        difficultyTier: 2,
        estimatedSeconds,
        textbookSet: 'ALL',
        isParameterized: false,
        contentTemplate: prompt,
        ...(parsedShortAnswer !== undefined
          ? { correctShortAnswer: parsedShortAnswer, shortAnswerTolerance: 0.01 }
          : {}),
        explanationText: [rawExplain, acceptableHint].filter(Boolean).join(' · ') || 'Câu trả lời do học sinh nhập.',
      });
    } else {
      questions.push({
        subjectId,
        chapterNumber: 1,
        topicName: 'Câu hỏi nhập từ CSV',
        questionType: 'MULTIPLE_CHOICE',
        difficultyTier: 2,
        estimatedSeconds,
        textbookSet: 'ALL',
        isParameterized: false,
        contentTemplate: prompt,
        staticOptions: nonEmptyOpts.slice(0, 5).map((text, idx) => ({
          id: `opt_${idx + 1}`,
          text,
          isCorrect: correctIndices.size > 0 ? correctIndices.has(idx + 1) : idx === 0,
        })),
        explanationText: rawExplain || 'Đáp án chuẩn hóa từ file CSV giáo viên.',
      });
    }
  }
  return questions;
}

/** Parse Wayground CSV or pasted MCQ text blocks into Questions. */
export function parseImportedQuestionsText(
  rawText: string,
  subjectId: string
): Omit<Question, 'id' | 'isVerified'>[] {
  const fromCsv = parseWaygroundCsvQuestions(rawText, subjectId);
  if (fromCsv) return fromCsv;

  const blocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}|(?=^(?:Câu|Question)\s*\d+\s*[:.)])/im)
    .map((b) => b.trim())
    .filter(Boolean);

  const parsed: Omit<Question, 'id' | 'isVerified'>[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    let explicitCorrect = '';
    let explicitShortAnswer: number | undefined;
    let explicitShortText = '';
    const optionMatches: { letter: string; text: string; marked: boolean }[] = [];
    const promptLines: string[] = [];

    for (const line of lines) {
      const ansMatch = line.match(/^(?:Đáp án|Dap an|Answer)\s*[:\-]\s*([A-D])\s*$/i);
      if (ansMatch) {
        explicitCorrect = ansMatch[1].toUpperCase();
        continue;
      }
      const shortAnsMatch = line.match(/^(?:Đáp án|Dap an|Answer)\s*[:\-]\s*(.+)$/i);
      if (shortAnsMatch && optionMatches.length < 2) {
        const rawAns = shortAnsMatch[1].trim();
        const parsedNum = parseNumericOrFractionAnswer(rawAns);
        if (Number.isFinite(parsedNum)) {
          explicitShortAnswer = parsedNum;
          explicitShortText = rawAns;
          continue;
        }
      }
      const optMatch = line.match(/^(\*?)\s*([A-D])\s*[.)\-:]\s*(.+)$/i);
      if (optMatch) {
        optionMatches.push({
          letter: optMatch[2].toUpperCase(),
          text: optMatch[3].trim(),
          marked: optMatch[1] === '*',
        });
        continue;
      }
      promptLines.push(line.replace(/^(?:Câu|Question)\s*\d+\s*[:.)]\s*/i, '').trim());
    }

    const prompt = promptLines.join(' ').trim();
    if (!prompt) continue;

    if (optionMatches.length >= 2) {
      const hasMarked = optionMatches.some((o) => o.marked);
      const correctLetter =
        explicitCorrect ||
        (hasMarked ? optionMatches.find((o) => o.marked)?.letter : optionMatches[0].letter);
      parsed.push({
        subjectId,
        chapterNumber: 1,
        topicName: 'Câu hỏi nhập nhanh',
        questionType: 'MULTIPLE_CHOICE',
        difficultyTier: 2,
        estimatedSeconds: 60,
        textbookSet: 'ALL',
        isParameterized: false,
        contentTemplate: prompt,
        staticOptions: optionMatches.slice(0, 4).map((o, idx) => ({
          id: `opt_${idx + 1}`,
          text: o.text,
          isCorrect: o.letter === correctLetter,
        })),
        explanationText: 'Đáp án được giáo viên chuẩn hóa khi nhập bài.',
      });
    } else {
      parsed.push({
        subjectId,
        chapterNumber: 1,
        topicName: 'Câu hỏi nhập nhanh',
        questionType: 'SHORT_ANSWER',
        difficultyTier: 2,
        estimatedSeconds: 90,
        textbookSet: 'ALL',
        isParameterized: false,
        contentTemplate: prompt,
        ...(explicitShortAnswer !== undefined
          ? { correctShortAnswer: explicitShortAnswer, shortAnswerTolerance: 0.01 }
          : {}),
        explanationText: explicitShortText
          ? `Đáp án: ${explicitShortText}.`
          : 'Học sinh trình bày đáp án ngắn gọn theo yêu cầu.',
      });
    }
  }
  return parsed;
}

/** Generate downloadable Wayground-compatible CSV template with clean single-line Vietnamese hints. */
export function buildWaygroundSampleCsv(subjectName: string): string {
  const rows = [
    [
      'Question Text',
      'Question Type',
      'Option 1',
      'Option 2',
      'Option 3',
      'Option 4',
      'Option 5',
      'Correct Answer',
      'Time in seconds',
      'Image Link',
      'Answer explanation',
    ],
    [
      'Nhập đề bài (Bắt buộc)',
      'Multiple Choice / Checkbox / Fill-in-the-Blank',
      'Đáp án 1 (Bắt buộc)',
      'Đáp án 2 (Bắt buộc trừ tự luận)',
      'Đáp án 3 (Tùy chọn)',
      'Đáp án 4 (Tùy chọn)',
      'Đáp án 5 (Tùy chọn)',
      'Số đáp án đúng (1-5 hoặc 1,2,3)',
      'Số giây (Mặc định 30)',
      'Link ảnh (Tùy chọn)',
      'Giải thích đáp án (Tùy chọn)',
    ],
    [
      `Câu hỏi trắc nghiệm mẫu (${subjectName}): Thủ đô của Việt Nam là thành phố nào?`,
      'Multiple Choice',
      'Đà Nẵng',
      'TP. Hồ Chí Minh',
      'Huế',
      'Hà Nội',
      '',
      '4',
      '30',
      '',
      'Hà Nội là thủ đô của Việt Nam.',
    ],
    [
      `Điền đáp án mẫu (${subjectName}): Kết quả của 12 + 8 bằng bao nhiêu?`,
      'Fill-in-the-Blank',
      '20',
      '',
      '',
      '',
      '',
      '',
      '45',
      '',
      '12 + 8 = 20.',
    ],
  ];
  const csvEscape = (val: string) =>
    /[",\n\r]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
  return ensureUtf8Bom(rows.map((r) => r.map(csvEscape).join(',')).join('\r\n'));
}

/** Build ready-to-edit starter multiple-choice questions for fallback helper use. */
export function buildSampleStarterQuestions(
  subjectId: string,
  subjectName: string
): Omit<Question, 'id' | 'isVerified'>[] {
  return [
    {
      subjectId,
      chapterNumber: 1,
      topicName: `${subjectName} · Câu mẫu 1`,
      questionType: 'MULTIPLE_CHOICE',
      difficultyTier: 1,
      estimatedSeconds: 60,
      textbookSet: 'ALL',
      isParameterized: false,
      contentTemplate: `Câu hỏi trắc nghiệm mẫu môn ${subjectName}: Khẳng định nào sau đây là đúng?`,
      staticOptions: [
        { id: 'opt_1', text: 'Nội dung đúng trọng tâm kiến thức bài học', isCorrect: true },
        { id: 'opt_2', text: 'Phương án gây nhiễu thứ nhất', isCorrect: false },
        { id: 'opt_3', text: 'Phương án gây nhiễu thứ hai', isCorrect: false },
        { id: 'opt_4', text: 'Phương án gây nhiễu thứ ba', isCorrect: false },
      ],
      explanationText: 'Nhấn "Chỉnh sửa" trên thẻ để thay bằng nội dung thực tế của lớp.',
    },
    {
      subjectId,
      chapterNumber: 1,
      topicName: `${subjectName} · Câu mẫu 2`,
      questionType: 'MULTIPLE_CHOICE',
      difficultyTier: 2,
      estimatedSeconds: 60,
      textbookSet: 'ALL',
      isParameterized: false,
      contentTemplate: `Câu hỏi vận dụng mẫu môn ${subjectName}: Bước đầu tiên khi giải bài tập chuyên đề này là gì?`,
      staticOptions: [
        { id: 'opt_1', text: 'Xác định đúng giả thiết và công thức liên quan', isCorrect: true },
        { id: 'opt_2', text: 'Bỏ qua điều kiện xác định của bài toán', isCorrect: false },
        { id: 'opt_3', text: 'Chọn đáp án theo cảm tính không kiểm tra đơn vị', isCorrect: false },
        { id: 'opt_4', text: 'Không cần đối chiếu kết quả cuối cùng', isCorrect: false },
      ],
      explanationText: 'Luôn kiểm tra giả thiết và điều kiện trước khi tính toán.',
    },
  ];
}
