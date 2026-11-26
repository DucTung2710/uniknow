import { getClientAuthHeaders } from '../utils/securityCrypto';

export interface SocraticPromptPayload {
  questionContent: string;
  subjectName: string;
  studentAnswer: string;
  stepNumber: 1 | 2 | 3;
}

/**
 * Calls the server-side `/api/gemini/socratic` endpoint (powered by `@google/genai` on the backend)
 * and safely falls back to deterministic Socratic guidance if offline or unconfigured.
 */
export async function askGeminiSocraticMentor(payload: SocraticPromptPayload): Promise<string> {
  try {
    if (typeof fetch !== 'undefined') {
      const response = await fetch('/api/gemini/socratic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders() },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        const data = (await response.json()) as { text?: string };
        if (data?.text) {
          return data.text;
        }
      }
    }
  } catch {
    // Graceful fallback when running offline or in test environments
  }
  return generateFallbackSocraticStep(payload);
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
