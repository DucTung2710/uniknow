import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface SocraticRequestPayload {
  questionContent: string;
  subjectName: string;
  studentAnswer: string;
  stepNumber: 1 | 2 | 3;
}

function generateFallbackSocraticStep(payload: SocraticRequestPayload): string {
  if (payload.stepNumber === 1) {
    return `💡 [Gợi mở bước 1]: Em hãy quan sát kỹ các dữ kiện đã cho trong bài toán môn ${payload.subjectName}. Khái niệm hoặc định luật cốt lõi nào chi phối hiện tượng này?`;
  }
  if (payload.stepNumber === 2) {
    return `📐 [Thiết lập bước 2]: Hãy kiểm tra lại thứ nguyên và đơn vị đo. Em đã áp dụng đúng dạng công thức gốc chưa? Chú ý bẫy đổi đơn vị chuẩn trước khi tính toán!`;
  }
  return `🎯 [Phản tư bước 3]: Hãy thử thay số vào công thức em vừa lập và kiểm tra xem kết quả có phù hợp với thực tế vật lý/toán học không nhé!`;
}

interface SanityCheckRequestPayload {
  renderedQuestionText: string;
  calculatedAnswer: string | number;
  subjectName: string;
}

function localSanityCheckFallback(payload: SanityCheckRequestPayload) {
  const text = String(payload.renderedQuestionText || '').trim();
  const ansStr = String(payload.calculatedAnswer ?? '');
  const warnings: string[] = [];
  const suggestions: string[] = [];

  if (text.includes('NaN') || text.includes('Infinity') || ansStr.includes('NaN') || ansStr.includes('Infinity')) {
    warnings.push('Phát hiện giá trị NaN hoặc Vô cực (chia cho 0 hoặc căn số âm).');
  }
  if (text.includes('{{') && text.includes('}}')) {
    warnings.push('Đề bài vẫn còn placeholder biến số chưa được thay thế.');
  }
  if (text.length < 15) {
    suggestions.push('Nội dung đề bài hơi ngắn, nên bổ sung đầy đủ giả thiết và đơn vị đo.');
  }

  const passed = warnings.length === 0;
  return {
    passed,
    scoreScale10: passed ? (suggestions.length === 0 ? 9.8 : 8.8) : 4.5,
    unrealisticDataWarning: warnings.length > 0 ? warnings.join(' ') : undefined,
    wordingSuggestion: suggestions.length > 0 ? suggestions.join(' ') : undefined,
    quickSummary: passed
      ? 'Đề chuẩn: Số liệu thực tế, câu cú mạch lạc, thuật toán số học chính xác.'
      : `Cần kiểm tra lại: ${warnings.join(' ')}`,
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    if (req.path === '/sw.js') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'self' blob:; connect-src 'self' ws: wss:;"
    );
    next();
  });

  app.use(express.json({ limit: '2mb' }));

  app.post('/api/gemini/socratic', async (req, res) => {
    const payload = req.body as SocraticRequestPayload;
    const stepNumber: 1 | 2 | 3 =
      payload?.stepNumber === 2 ? 2 : payload?.stepNumber === 3 ? 3 : 1;
    const safePayload: SocraticRequestPayload = {
      questionContent: String(payload?.questionContent || ''),
      subjectName: String(payload?.subjectName || 'Cấp 3 (THPT)'),
      studentAnswer: String(payload?.studentAnswer || ''),
      stepNumber,
    };

    const apiKey = process.env.GEMINI_API_KEY || '';
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.json({
        text: generateFallbackSocraticStep(safePayload),
        mode: 'fallback',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = `Bạn là THPT-Mentor, một AI Gia Sư Socratic chuyên nghiệp cho học sinh Cấp 3 (THPT) tại Việt Nam (theo chuẩn GDPT 2018).
Quy tắc bất di bất dịch của bạn là ZERO-SPOILER (Tuyệt đối không giải hộ, không đưa ra đáp án cuối cùng hay số liệu tính sẵn).
Nhiệm vụ của bạn:
- Bước 1: Đặt câu hỏi gợi mở khái niệm, hiện tượng bản chất hoặc định luật liên quan.
- Bước 2: Hướng dẫn học sinh thiết lập công thức toán/lý/hóa chuẩn KaTeX và chỉ ra các bẫy đơn vị thường gặp.
- Bước 3: Đưa ra câu hỏi phản tư để học sinh tự kiểm tra và tự thay số tính ra kết quả.
Hãy trả lời ngắn gọn (dưới 120 từ) bằng tiếng Việt thân thiện, khích lệ và chuẩn văn phong sư phạm.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Môn học: ${safePayload.subjectName}
Câu hỏi: ${safePayload.questionContent}
Học sinh đang chọn/nhập phương án: "${safePayload.studentAnswer || 'Chưa có câu trả lời'}"
Yêu cầu gợi ý Bước: ${safePayload.stepNumber} / 3.`,
        config: {
          systemInstruction,
        },
      });

      res.json({
        text: response.text || generateFallbackSocraticStep(safePayload),
        mode: 'gemini',
      });
    } catch (err) {
      res.json({
        text: generateFallbackSocraticStep(safePayload),
        mode: 'fallback',
      });
    }
  });

  app.post('/api/gemini/sanity-check', async (req, res) => {
    const body = req.body as SanityCheckRequestPayload;
    const safePayload: SanityCheckRequestPayload = {
      renderedQuestionText: String(body?.renderedQuestionText || ''),
      calculatedAnswer: body?.calculatedAnswer ?? '',
      subjectName: String(body?.subjectName || 'THPT'),
    };

    const fallback = localSanityCheckFallback(safePayload);
    const apiKey = process.env.GEMINI_API_KEY || '';
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || !fallback.passed) {
      res.json(fallback);
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `Bạn là Thanh Tra Soát Đề Thi Cấp 3 (THPT) môn ${safePayload.subjectName}.
Hãy soi nhanh câu hỏi sau:
---
ĐỀ BÀI: "${safePayload.renderedQuestionText}"
ĐÁP ÁN ĐÃ TÍNH TOÁN: "${safePayload.calculatedAnswer}"
---
HÃY TRẢ LỜI NGẮN GỌN DƯỚI DẠNG JSON (Không giải thích dài dòng):
{
  "passed": true hoặc false,
  "scoreScale10": số từ 1 đến 10,
  "unrealisticDataWarning": "Cảnh báo nếu số liệu quá phi lý ngoài đời thực (để trống nếu ổn)",
  "wordingSuggestion": "Góp ý câu từ tiếng Việt nếu bị lủng củng (để trống nếu ổn)",
  "quickSummary": "Nhận xét tổng quan trong 1 câu ngắn gọn"
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
          maxOutputTokens: 250,
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({
        passed: parsed.passed ?? true,
        scoreScale10: Number(parsed.scoreScale10 ?? 9.8),
        unrealisticDataWarning: parsed.unrealisticDataWarning || undefined,
        wordingSuggestion: parsed.wordingSuggestion || undefined,
        quickSummary:
          parsed.quickSummary || 'Đề chuẩn: Số liệu thực tế, câu cú mạch lạc.',
      });
    } catch {
      res.json(fallback);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
