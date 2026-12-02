import { getClientAuthHeaders } from '../utils/securityCrypto';

export interface SocraticPromptPayload {
  questionContent: string;
  subjectName: string;
  studentAnswer: string;
  stepNumber: 1 | 2 | 3;
}

export interface SocraticMentorReply {
  text: string;
  mode: 'live' | 'fallback';
  rateLimited?: boolean;
  latencyMs?: number;
  error?: string;
}

/**
 * Calls the server-side `/api/gemini/socratic` endpoint and reports whether the reply came
 * from live Gemini AI or the deterministic local fallback.
 */
export async function askGeminiSocraticMentorDetailed(
  payload: SocraticPromptPayload
): Promise<SocraticMentorReply> {
  try {
    if (typeof fetch !== 'undefined') {
      const response = await fetch('/api/gemini/socratic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          text?: string;
          mode?: string;
          rateLimited?: boolean;
          latencyMs?: number;
        };
        if (data?.text) {
          const mode: 'live' | 'fallback' =
            data.mode === 'live' || data.mode === 'gemini' ? 'live' : 'fallback';
          return {
            text: data.text,
            mode,
            ...(data.rateLimited ? { rateLimited: true } : {}),
            ...(typeof data.latencyMs === 'number' ? { latencyMs: data.latencyMs } : {}),
          };
        }
      }
      return {
        text: generateFallbackSocraticStep(payload),
        mode: 'fallback',
        error: `HTTP ${response.status}`,
      };
    }
  } catch (err) {
    return {
      text: generateFallbackSocraticStep(payload),
      mode: 'fallback',
      error: err instanceof Error ? err.message : 'Network unavailable',
    };
  }
  return {
    text: generateFallbackSocraticStep(payload),
    mode: 'fallback',
  };
}

/**
 * Backward-compatible string wrapper returning the Socratic hint text.
 */
export async function askGeminiSocraticMentor(payload: SocraticPromptPayload): Promise<string> {
  const reply = await askGeminiSocraticMentorDetailed(payload);
  return reply.text;
}

export function generateFallbackSocraticStep(payload: SocraticPromptPayload): string {
  if (payload.stepNumber === 1) {
    return `💡 [Gợi mở bước 1]: Em hãy quan sát kỹ các dữ kiện đã cho trong bài toán môn ${payload.subjectName}. Khái niệm hoặc định luật cốt lõi nào chi phối hiện tượng này?`;
  }
  if (payload.stepNumber === 2) {
    return `📐 [Thiết lập bước 2]: Hãy kiểm tra lại thứ nguyên và đơn vị đo. Em đã áp dụng đúng dạng công thức gốc chưa? Chú ý bẫy đổi đơn vị chuẩn trước khi tính toán!`;
  }
  return `🎯 [Phản tư bước 3]: Hãy thử thay số vào công thức em vừa lập và kiểm tra xem kết quả có phù hợp với thực tế vật lý/toán học không nhé!`;
}
