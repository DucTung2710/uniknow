// Module 9: A4 GD&DT Exam Paper & OMR Bubble Sheet Print Engine
// Uses hidden same-origin iframe printing (strictly avoiding window.open / window.alert)

import katex from 'katex';
import type { GeneratedQuestionInstance } from '../types';

export interface ExamPrintParams {
  schoolName: string;
  departmentName?: string;
  examTitle: string;
  subjectName?: string;
  durationMinutes: number;
  examCode: string;
  academicYear?: string;
  includeAnswerKey?: boolean;
  questions: GeneratedQuestionInstance[];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function collectKatexPrintCss(): string {
  if (typeof document === 'undefined') return '';
  try {
    const origin =
      typeof window !== 'undefined' &&
      window.location?.origin &&
      window.location.origin !== 'null'
        ? window.location.origin
        : '';
    const absolutizeFontUrls = (cssText: string): string =>
      origin
        ? cssText.replace(/url\((['"]?)\/(?!\/)/g, `url($1${origin}/`)
        : cssText;

    const devKatexStyles = Array.from(
      document.querySelectorAll('style[data-vite-dev-id*="katex"]')
    )
      .map((el) => el.textContent || '')
      .filter(Boolean);
    if (devKatexStyles.length > 0) {
      return absolutizeFontUrls(devKatexStyles.join('\n'));
    }

    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from(sheet.cssRules)) {
          const css = rule.cssText;
          if (css.includes('.katex') || css.includes('KaTeX_')) {
            rules.push(css);
          }
        }
      } catch {
        // Ignore cross-origin stylesheets
      }
    }
    return absolutizeFontUrls(rules.join('\n'));
  } catch {
    return '';
  }
}

const MATH_WORDS = new Set([
  'sin',
  'cos',
  'tan',
  'cot',
  'sqrt',
  'log',
  'ln',
  'lg',
  'abs',
  'lim',
  'max',
  'min',
  'gcd',
]);

function isSafePlainMathExpression(candidate: string): boolean {
  if (!/[=^]/.test(candidate)) return false;
  let depth = 0;
  for (const ch of candidate) {
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  if (depth !== 0) return false;
  const words = candidate.match(/[A-Za-z]+/g) ?? [];
  return words.every((word) => word.length <= 2 || MATH_WORDS.has(word));
}

function stripOuterParens(expr: string): string {
  const trimmed = expr.trim();
  if (!trimmed.startsWith('(') || !trimmed.endsWith(')')) return trimmed;
  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '(') depth += 1;
    else if (trimmed[i] === ')') {
      depth -= 1;
      if (depth === 0 && i < trimmed.length - 1) return trimmed;
    }
  }
  return trimmed.slice(1, -1).trim();
}

export function convertPlainMathToLatex(expr: string): string {
  const atom = String.raw`(?:\([^()\n]+\)|[A-Za-z0-9_^{}]+)`;
  const withFractions = expr
    .replace(
      new RegExp(`(^|[=(+\\s])(-?)\\s*(${atom})\\s*/\\s*(${atom})`, 'g'),
      (_m, prefix: string, sign: string, num: string, den: string) =>
        `${prefix}${sign}\\frac{${stripOuterParens(num)}}{${stripOuterParens(den)}}`
    )
    .replace(/\s*\*\s*/g, ' \\cdot ')
    .replace(/\^\s*(-?\d+)/g, (_m, exp: string) => (exp.length > 1 ? `^{${exp}}` : `^${exp}`));
  return withFractions.trim();
}

function renderPlainSegmentWithAutoMath(segment: string): string {
  if (!/[=^]/.test(segment)) return escapeHtml(segment);
  const pattern =
    /(^|[^\p{L}\d_])([A-Za-z0-9_^{}()+\-*/·]+(?:\s*[+\-*/=·]\s*[A-Za-z0-9_^{}()+\-*/·]+)*)(?=$|[^\p{L}\d_])/gu;
  let result = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(segment)) !== null) {
    const leading = match[1];
    let expr = match[2];
    const start = match.index + leading.length;
    let balance = 0;
    for (const ch of expr) {
      if (ch === '(') balance += 1;
      else if (ch === ')') balance -= 1;
    }
    while (balance < 0 && expr.endsWith(')')) {
      expr = expr.slice(0, -1);
      balance += 1;
    }
    if (!expr || !isSafePlainMathExpression(expr)) continue;
    if (start > lastIndex) {
      result += escapeHtml(segment.slice(lastIndex, start));
    }
    try {
      result += katex.renderToString(convertPlainMathToLatex(expr), {
        throwOnError: false,
        strict: false,
        displayMode: false,
      });
    } catch {
      result += escapeHtml(expr);
    }
    lastIndex = start + expr.length;
  }

  if (lastIndex < segment.length) {
    result += escapeHtml(segment.slice(lastIndex));
  }
  return result;
}

export function renderRichLatexToHtml(text: string): string {
  if (!text) return '';
  const regex = /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\n])+?\$)/g;
  let result = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result += renderPlainSegmentWithAutoMath(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    try {
      if (token.startsWith('$$') && token.endsWith('$$')) {
        result += katex.renderToString(token.slice(2, -2).trim(), {
          throwOnError: false,
          strict: false,
          displayMode: true,
        });
      } else {
        result += katex.renderToString(token.slice(1, -1).trim(), {
          throwOnError: false,
          strict: false,
          displayMode: false,
        });
      }
    } catch {
      result += escapeHtml(token);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    result += renderPlainSegmentWithAutoMath(text.slice(lastIndex));
  }

  return result;
}

export function buildA4ExamPrintHtml(params: ExamPrintParams): string {
  const katexPrintCss = collectKatexPrintCss();
  const department = escapeHtml(params.departmentName || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO');
  const school = escapeHtml(params.schoolName.toUpperCase());
  const examTitle = escapeHtml(params.examTitle);
  const subjectName = escapeHtml(params.subjectName || 'CHƯƠNG TRÌNH GDPT 2018 · CẤP THPT');
  const academicYear = escapeHtml(params.academicYear || 'NĂM HỌC 2026 - 2027');
  const examCode = escapeHtml(params.examCode);

  const questionsHtml = params.questions
    .map((q, idx) => {
      let bodyBlock = '';

      if (q.shuffledOptions && q.shuffledOptions.length > 0) {
        bodyBlock = `
          <div class="options-grid">
            ${q.shuffledOptions
              .map((opt) => {
                const optHtml = opt.latex
                  ? katex.renderToString(opt.latex, { throwOnError: false })
                  : renderRichLatexToHtml(opt.text);
                return `<div class="option-item"><strong>${escapeHtml(opt.label)}.</strong> ${optHtml}</div>`;
              })
              .join('')}
          </div>
        `;
      } else if (q.statements && q.statements.length > 0) {
        bodyBlock = `
          <div class="statements-list">
            ${q.statements
              .map((st) => {
                const stHtml = st.latex
                  ? katex.renderToString(st.latex, { throwOnError: false })
                  : renderRichLatexToHtml(st.text);
                return `<div class="statement-item"><strong>${escapeHtml(st.id)})</strong> ${stHtml} <span class="tf-box">[ Đ ] [ S ]</span></div>`;
              })
              .join('')}
          </div>
        `;
      } else {
        bodyBlock = `
          <div class="short-answer-line">
            Đáp án thí sinh điền: ......................................................
          </div>
        `;
      }

      return `
        <div class="question-block">
          <div class="question-title">
            <strong>Câu ${idx + 1}:</strong> ${renderRichLatexToHtml(q.renderedContent)}
          </div>
          ${
            q.formulaLatex
              ? `<div class="formula-hint">Biểu thức tham chiếu: <span class="katex-eq">${katex.renderToString(q.formulaLatex, { throwOnError: false })}</span></div>`
              : ''
          }
          ${bodyBlock}
        </div>
      `;
    })
    .join('');

  const omrCount = Math.max(params.questions.length, 10);
  const rowsCount = Math.ceil(omrCount / 5);
  const omrRowsHtml = Array.from({ length: rowsCount })
    .map((_, rIdx) => {
      const cells = Array.from({ length: 5 })
        .map((__, cIdx) => {
          const qNum = rIdx * 5 + cIdx + 1;
          if (qNum > omrCount) {
            return `<td class="omr-cell omr-empty"></td>`;
          }
          return `
            <td class="omr-cell">
              <span class="omr-q">Câu ${qNum}:</span>
              <span class="omr-bubbles">Ⓐ Ⓑ Ⓒ Ⓓ</span>
            </td>
          `;
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  const answerKeyHtml = params.includeAnswerKey
    ? `
      <div class="answer-key-section">
        <div class="section-heading">ĐÁP ÁN CHẤM NHANH (DÀNH CHO GIÁO VIÊN · MÃ ĐỀ ${examCode})</div>
        <div class="answer-key-grid">
          ${params.questions
            .map((q, idx) => {
              const keyText =
                q.correctOptionLabel ??
                (q.expectedNumericAnswer !== undefined
                  ? `${q.expectedNumericAnswer}`
                  : q.statements
                  ? q.statements.map((s) => `${s.id}:${s.isTrue ? 'Đ' : 'S'}`).join(' ')
                  : 'Tự luận / Code');
              return `<div class="key-pill"><strong>Câu ${idx + 1}:</strong> ${escapeHtml(String(keyText))}</div>`;
            })
            .join('')}
        </div>
      </div>
    `
    : '';

  const baseHrefTag =
    typeof window !== 'undefined' &&
    window.location?.origin &&
    window.location.origin !== 'null'
      ? `<base href="${escapeHtml(window.location.origin)}/" />`
      : '';

  return `<!DOCTYPE html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    ${baseHrefTag}
    <title>${examTitle} - Mã đề ${examCode}</title>
    <style>
      ${katexPrintCss}
    </style>
    <style>
      @page {
        size: A4 portrait;
        margin: 15mm 16mm 16mm 16mm;
      }
      * {
        box-sizing: border-box;
      }
      body {
        font-family: 'Times New Roman', Times, serif;
        font-size: 12.5pt;
        line-height: 1.45;
        color: #111111;
        background: #ffffff;
        margin: 0;
        padding: 0;
      }
      .sheet {
        max-width: 190mm;
        margin: 0 auto;
      }
      .header-table {
        width: 100%;
        border-collapse: collapse;
        border-bottom: 2px solid #000000;
        margin-bottom: 14px;
      }
      .header-table td {
        vertical-align: top;
        padding-bottom: 8px;
      }
      .header-left {
        width: 52%;
        text-align: center;
      }
      .header-right {
        width: 48%;
        text-align: center;
      }
      .exam-code-box {
        display: inline-block;
        border: 1.5px solid #000000;
        padding: 2px 10px;
        margin-top: 4px;
        font-weight: bold;
        font-size: 12pt;
      }
      .student-meta {
        border: 1px solid #333333;
        padding: 8px 12px;
        margin-bottom: 16px;
        font-size: 12pt;
      }
      .question-block {
        margin-bottom: 13px;
        page-break-inside: avoid;
      }
      .question-title {
        margin-bottom: 4px;
      }
      .formula-hint {
        font-size: 10.5pt;
        color: #333333;
        margin: 4px 0 6px 14px;
        line-height: 1.6;
      }
      .katex-eq {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 4px;
        background: #faf7f2;
        border: 1px solid #e6e0d4;
        font-size: 11pt;
      }
      ${
        katexPrintCss
          ? ''
          : '.katex-eq .katex-html { display: none; }'
      }
      .options-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px 18px;
        margin-left: 14px;
      }
      .statements-list {
        margin-left: 14px;
      }
      .statement-item {
        margin-top: 3px;
      }
      .tf-box {
        font-family: monospace;
        font-size: 10.5pt;
        margin-left: 6px;
      }
      .short-answer-line {
        margin-left: 14px;
        margin-top: 4px;
        font-style: italic;
      }
      .omr-section {
        margin-top: 20px;
        padding-top: 10px;
        border-top: 1.5px dashed #000000;
        page-break-inside: avoid;
      }
      .section-heading {
        text-align: center;
        font-weight: bold;
        text-transform: uppercase;
        margin-bottom: 8px;
        font-size: 11.5pt;
      }
      .omr-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10.5pt;
      }
      .omr-cell {
        border: 1px solid #000000;
        padding: 5px 6px;
        width: 20%;
        text-align: center;
      }
      .omr-q {
        font-weight: bold;
        margin-right: 4px;
      }
      .omr-bubbles {
        letter-spacing: 1px;
      }
      .answer-key-section {
        margin-top: 18px;
        padding: 10px;
        border: 1px solid #000000;
        page-break-inside: avoid;
      }
      .answer-key-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        font-size: 10.5pt;
      }
      .key-pill {
        border: 1px solid #cccccc;
        padding: 3px 6px;
      }
      .footer-note {
        text-align: center;
        margin-top: 16px;
        font-style: italic;
        font-size: 11pt;
      }
    </style>
  </head>
  <body>
    <div class="sheet">
      <table class="header-table">
        <tr>
          <td class="header-left">
            <div>${department}</div>
            <div><strong>${school}</strong></div>
            <div style="font-size: 10.5pt; margin-top: 3px;">${academicYear}</div>
          </td>
          <td class="header-right">
            <div><strong>${examTitle.toUpperCase()}</strong></div>
            <div>Môn: ${subjectName} · Thời gian: ${params.durationMinutes} phút</div>
            <div class="exam-code-box">MÃ ĐỀ THI: ${examCode}</div>
          </td>
        </tr>
      </table>

      <div class="student-meta">
        <div>Họ và tên thí sinh: ....................................................................... Lớp: ................... Số báo danh: ........................</div>
        <div style="margin-top: 4px;">Điểm bằng số: ................... &nbsp;&nbsp;|&nbsp;&nbsp; Điểm bằng chữ: ........................................... &nbsp;&nbsp;|&nbsp;&nbsp; Chữ ký Giám thị: ......................</div>
      </div>

      <div class="questions-section">
        ${questionsHtml}
      </div>

      <div class="omr-section">
        <div class="section-heading">PHIẾU TÔ ĐÁP ÁN TRẮC NGHIỆM (SỐ BÁO DANH &amp; MÃ ĐỀ ${examCode})</div>
        <table class="omr-table">
          <tbody>
            ${omrRowsHtml}
          </tbody>
        </table>
      </div>

      ${answerKeyHtml}

      <div class="footer-note">
        --- HẾT --- (Thí sinh không được sử dụng tài liệu. Cán bộ coi thi không giải thích gì thêm.)
      </div>
    </div>
  </body>
</html>`;
}

export function printExamPaperHtml(params: ExamPrintParams): {
  success: boolean;
  html: string;
  error?: string;
} {
  const html = buildA4ExamPrintHtml(params);

  if (typeof document === 'undefined') {
    return { success: false, html, error: 'Không thể in ở đây. Hãy mở bằng trình duyệt.' };
  }

  try {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.srcdoc = html;

    const cleanup = () => {
      try {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      } catch {
        // Ignore cleanup failure
      }
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (win) {
          win.focus();
          win.print();
        }
      } catch {
        // Print dialog blocked in headless environments
      } finally {
        setTimeout(cleanup, 1500);
      }
    };

    document.body.appendChild(iframe);
    return { success: true, html };
  } catch (err) {
    return {
      success: false,
      html,
      error: err instanceof Error ? err.message : 'Không mở được khung in A4. Thử lại.',
    };
  }
}
