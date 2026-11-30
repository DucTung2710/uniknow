import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import katex from 'katex';
import type { Question } from '../src/types';

dotenv.config();

/**
 * CLI bóc tách & kiểm định câu hỏi đề thi từ JSON / Word (.txt) / PDF trong `data/answer-pdfs/`
 * Cách dùng:
 *   npx tsx scripts/import-pdf-exams.ts --input data/answer-pdfs/toan-12-gki-2025-2026_bd2db47c.pdf --subject math12 --out data/imported-questions.json
 */
function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let i = 2; i < argv.length; i++) {
    const cur = argv[i];
    if (cur.startsWith('--') && i + 1 < argv.length) {
      args[cur.slice(2)] = argv[++i];
    }
  }
  return args;
}

export function validateQuestionLatex(q: Question): string[] {
  const errors: string[] = [];
  const checkInline = (label: string, text?: string) => {
    if (!text) return;
    const matches = text.match(/\$([^$]+)\$/g) || [];
    for (const seg of matches) {
      const inner = seg.slice(1, -1);
      try {
        katex.renderToString(inner, { throwOnError: true });
      } catch (err) {
        errors.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  checkInline('contentTemplate', q.contentTemplate);
  checkInline('explanationText', q.explanationText);
  if (q.formulaLatex) {
    try {
      katex.renderToString(q.formulaLatex, { throwOnError: true });
    } catch (err) {
      errors.push(`formulaLatex: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return errors;
}

async function extractFromPdfWithGemini(filePath: string, subjectId: string): Promise<Question[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Cần cấu hình GEMINI_API_KEY trong .env để trích xuất trực tiếp file PDF nhị phân (hoặc truyền file .json/.txt đã xuất từ Word).'
    );
  }
  const ai = new GoogleGenAI({ apiKey });
  const pdfBase64 = fs.readFileSync(filePath).toString('base64');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const res = await ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'application/pdf', data: pdfBase64 } },
          {
            text: `Hãy trích xuất tối đa 22 câu hỏi Toán THPT chuẩn GDPT 2018 từ file đề PDF này sang mảng JSON cho môn "${subjectId}".
Mỗi phần tử gồm: contentTemplate (dùng $...$ cho LaTeX), questionType ("MULTIPLE_CHOICE" | "TRUE_FALSE_CLUSTER" | "SHORT_ANSWER"), examSection ("PHAN_I" | "PHAN_II" | "PHAN_III"), difficultyTier (1..4), topicName, staticOptions (nếu PHAN_I), statementsPayload (nếu PHAN_II), correctShortAnswer (nếu PHAN_III), explanationText.`,
          },
        ],
      },
    ],
    config: { responseMimeType: 'application/json', temperature: 0.1 },
  });

  const rawList = JSON.parse(res.text || '[]') as Partial<Question>[];
  const baseName = path.basename(filePath);
  return rawList.map((item, idx) => ({
    id: `imp_${Date.now()}_${idx + 1}`,
    subjectId,
    grade: subjectId.endsWith('12') ? 12 : subjectId.endsWith('11') ? 11 : 10,
    chapterNumber: Number(item.chapterNumber || 1),
    topicName: String(item.topicName || 'Chuyên đề tổng hợp'),
    sourceExamName: baseName,
    examSection: item.examSection || 'PHAN_I',
    questionType: item.questionType || 'MULTIPLE_CHOICE',
    difficultyTier: (item.difficultyTier as 1 | 2 | 3 | 4) || 2,
    estimatedSeconds: 60,
    textbookSet: 'KNTT',
    isParameterized: false,
    contentTemplate: String(item.contentTemplate || ''),
    staticOptions: item.staticOptions,
    statementsPayload: item.statementsPayload,
    correctShortAnswer: item.correctShortAnswer,
    explanationText: String(item.explanationText || 'Xem lời giải chi tiết trong tài liệu.'),
    isVerified: false,
  }));
}

async function main() {
  const args = parseArgs(process.argv);
  const inputPath = args.input;
  const subjectId = args.subject || 'math12';
  const outPath = args.out || path.resolve(process.cwd(), 'data', 'imported-preview.json');

  if (!inputPath || !fs.existsSync(inputPath)) {
    console.log(
      'Cách dùng: npx tsx scripts/import-pdf-exams.ts --input <file.pdf|file.json> --subject <math10|math11|math12> [--out data/imported-preview.json]'
    );
    process.exit(0);
  }

  let extracted: Question[] = [];
  if (inputPath.toLowerCase().endsWith('.json')) {
    extracted = JSON.parse(fs.readFileSync(inputPath, 'utf-8')) as Question[];
  } else if (inputPath.toLowerCase().endsWith('.pdf')) {
    extracted = await extractFromPdfWithGemini(inputPath, subjectId);
  } else {
    throw new Error('Định dạng hỗ trợ: .pdf, .json');
  }

  let validCount = 0;
  for (const q of extracted) {
    const errs = validateQuestionLatex(q);
    if (errs.length === 0) validCount++;
    else console.warn(`[LaTeX Warning] ${q.id}:`, errs.join('; '));
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(extracted, null, 2), 'utf-8');
  console.log(
    `Đã xuất ${extracted.length} câu hỏi (${validCount} câu chuẩn KaTeX 100%) ra ${outPath} để duyệt Preview trước khi lưu DB.`
  );
}

const isDirect =
  typeof process !== 'undefined' &&
  Boolean(process.argv[1]) &&
  process.argv[1].endsWith('import-pdf-exams.ts');

if (isDirect) {
  main().catch((err) => {
    console.error('[import-pdf-exams] Lỗi:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
