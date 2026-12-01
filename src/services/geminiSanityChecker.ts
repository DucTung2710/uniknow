import type { SanityCheckResult } from '../types';
import { getClientAuthHeaders } from '../utils/securityCrypto';

export type { SanityCheckResult };

export type SanityCheckWithMode = SanityCheckResult & {
  mode?: 'live' | 'fallback';
  rateLimited?: boolean;
};

/**
 * Deterministic local heuristic check for instant offline fallback or pre-flight validation
 */
export function runLocalHeuristicSanityCheck(
  renderedQuestionText: string,
  calculatedAnswer: string | number
): SanityCheckWithMode {
  const text = String(renderedQuestionText || '').trim();
  const ansStr = String(calculatedAnswer ?? '').trim();
  const warnings: string[] = [];
  const suggestions: string[] = [];

  if (
    text.includes('NaN') ||
    text.includes('Infinity') ||
    ansStr.includes('NaN') ||
    ansStr.includes('Infinity')
  ) {
    warnings.push('Phát hiện giá trị NaN hoặc Vô cực (mẫu số bằng 0 hoặc căn số âm).');
  }

  if (text.includes('{{') && text.includes('}}')) {
    warnings.push('Đề bài còn chứa biến số {{...}} chưa được nội suy.');
  }

  // Check unrealistic negative temperatures below absolute zero or negative mass
  const negMassMatch = text.match(/khối lượng\s+m\s*=\s*-\d+/i);
  if (negMassMatch) {
    warnings.push('Khối lượng vật lý không thể nhận giá trị âm trong thực tế.');
  }

  if (text.length < 15) {
    suggestions.push('Đề bài hơi ngắn, nên ghi rõ đơn vị đo và yêu cầu câu hỏi.');
  }

  const passed = warnings.length === 0;
  return {
    passed,
    mode: 'fallback',
    scoreScale10: passed ? (suggestions.length === 0 ? 7.5 : 6.8) : 4.5,
    unrealisticDataWarning: warnings.length > 0 ? warnings.join(' ') : undefined,
    wordingSuggestion: suggestions.length > 0 ? suggestions.join(' ') : undefined,
    quickSummary: passed
      ? 'Kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI)'
      : `Kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI): ${warnings.join(' ')}`,
  };
}

/**
 * MODULE 7: Lightweight Gemini Sanity Checker
 * AI does NOT generate questions; it only proofreads a teacher/admin question on demand
 * via the secure server-side proxy (/api/gemini/sanity-check) with honest local fallback.
 */
export async function quickSanityCheckQuestionWithGemini(
  renderedQuestionText: string,
  calculatedAnswer: string | number,
  subjectName: string
): Promise<SanityCheckWithMode> {
  const localCheck = runLocalHeuristicSanityCheck(renderedQuestionText, calculatedAnswer);
  if (!localCheck.passed) {
    return localCheck;
  }

  if (typeof fetch === 'undefined') {
    return localCheck;
  }

  try {
    const response = await fetch('/api/gemini/sanity-check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getClientAuthHeaders(),
      },
      body: JSON.stringify({
        renderedQuestionText,
        calculatedAnswer,
        subjectName,
      }),
    });

    if (!response.ok) {
      return localCheck;
    }

    const parsed = (await response.json()) as Partial<SanityCheckWithMode>;
    const mode: 'live' | 'fallback' = parsed.mode === 'live' ? 'live' : 'fallback';
    return {
      passed: parsed.passed ?? localCheck.passed,
      mode,
      ...(parsed.rateLimited ? { rateLimited: true } : {}),
      scoreScale10: Number(parsed.scoreScale10 ?? localCheck.scoreScale10),
      unrealisticDataWarning: parsed.unrealisticDataWarning || undefined,
      wordingSuggestion: parsed.wordingSuggestion || undefined,
      quickSummary: parsed.quickSummary || localCheck.quickSummary,
    };
  } catch {
    return localCheck;
  }
}
