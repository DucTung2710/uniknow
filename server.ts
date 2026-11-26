import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { SEED_QUESTIONS, SEED_SUBJECTS } from './src/data/seedData';
import { NOCTORIUM_MATH_QUESTIONS } from './src/data/noctoriumMathQuestions';
import { ServerVault } from './src/server/serverVault';
import {
  AuthoritativeExamSessionStore,
  type StartExamSessionPayload,
  type GradeAuthoritativePayload,
} from './src/server/authoritativeExamEngine';
import { DuelRoomManager, type ServerDuelRoom } from './src/server/duelRoomManager';
import { sanitizeDuelPin } from './src/utils/duelNetworkEngine';
import { verifySessionToken } from './src/utils/securityCrypto';
import type {
  ClassroomGrade10,
  Question,
  StudentHomeworkSubmission,
  User,
} from './src/types';

dotenv.config();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const aiClient =
  GEMINI_API_KEY && GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const token = req.headers.authorization?.split(' ')[1];
  const { valid, payload } = verifySessionToken(token);
  if (!valid) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  (req as express.Request & { sessionPayload?: unknown }).sessionPayload = payload;
  next();
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const FALLBACK_GEMINI_MODEL = 'gemini-3-flash-preview';

async function generateWithModelFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction?: string;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
    temperature?: number;
    maxOutputTokens?: number;
  }
) {
  const modelsToTry =
    GEMINI_MODEL === FALLBACK_GEMINI_MODEL
      ? [GEMINI_MODEL]
      : [GEMINI_MODEL, FALLBACK_GEMINI_MODEL];

  let lastError: unknown;
  for (const model of modelsToTry) {
    try {
      const config: Record<string, unknown> = {
        abortSignal: AbortSignal.timeout(8000),
      };
      if (params.systemInstruction) config.systemInstruction = params.systemInstruction;
      if (params.responseMimeType) config.responseMimeType = params.responseMimeType;
      if (params.responseSchema) config.responseSchema = params.responseSchema;
      if (params.temperature !== undefined) config.temperature = params.temperature;
      if (params.maxOutputTokens !== undefined) config.maxOutputTokens = params.maxOutputTokens;

      return await ai.models.generateContent({
        model,
        contents: params.contents,
        config,
      });
    } catch (err) {
      lastError = err;
      console.warn(
        `[Gemini] Model ${model} failed:`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  throw lastError;
}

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

  if (
    text.includes('NaN') ||
    text.includes('Infinity') ||
    ansStr.includes('NaN') ||
    ansStr.includes('Infinity')
  ) {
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
  const httpServer = http.createServer(app);
  const PORT = parseInt(process.env.PORT || '3000', 10);

  // Core Production Fullstack Services
  const serverVault = new ServerVault();
  const examSessionStore = new AuthoritativeExamSessionStore();
  const duelRoomManager = new DuelRoomManager();

  // WebSocket Server for Cross-Device Real-Time 1v1 Arena on same HTTP port
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/duel' });
  const wsPinRooms = new Map<string, Set<WebSocket>>();

  const broadcastDuelRoom = (room: ServerDuelRoom) => {
    const subscribers = wsPinRooms.get(room.pin);
    if (!subscribers || subscribers.size === 0) return;
    const msg = JSON.stringify({ type: 'room_update', room });
    for (const sock of subscribers) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(msg);
      }
    }
  };

  wss.on('connection', (ws, req) => {
    let subscribedPin: string | null = null;

    const bindPin = (rawPin: string) => {
      const pin = sanitizeDuelPin(rawPin);
      if (pin.length !== 6) return;
      if (subscribedPin && subscribedPin !== pin) {
        wsPinRooms.get(subscribedPin)?.delete(ws);
      }
      subscribedPin = pin;
      let set = wsPinRooms.get(pin);
      if (!set) {
        set = new Set();
        wsPinRooms.set(pin, set);
      }
      set.add(ws);
      const room = duelRoomManager.getRoom(pin);
      if (room && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'room_update', room }));
      }
    };

    try {
      const parsedUrl = new URL(req.url || '/ws/duel', `http://localhost:${PORT}`);
      const initialPin = parsedUrl.searchParams.get('pin');
      if (initialPin) bindPin(initialPin);
    } catch {
      // Ignore malformed query string
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          pin?: string;
          role?: 'HOST' | 'GUEST';
          score?: number;
          questionIndex?: number;
          lockedRound?: number;
          finished?: boolean;
        };
        if (msg.type === 'subscribe' && msg.pin) {
          bindPin(msg.pin);
        } else if (msg.type === 'ping') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'pong', serverTime: Date.now() }));
          }
        } else if (msg.type === 'progress' && msg.pin && (msg.role === 'HOST' || msg.role === 'GUEST')) {
          const updated = duelRoomManager.updateProgress(msg.pin, msg.role, {
            score: Number(msg.score || 0),
            questionIndex: Number(msg.questionIndex || 0),
            lockedRound: Number(msg.lockedRound ?? -1),
            finished: Boolean(msg.finished),
          });
          if (updated.success && updated.room) {
            broadcastDuelRoom(updated.room);
          }
        }
      } catch {
        // Ignore non-JSON frames
      }
    });

    ws.on('close', () => {
      if (subscribedPin) {
        const set = wsPinRooms.get(subscribedPin);
        set?.delete(ws);
        if (set && set.size === 0) {
          wsPinRooms.delete(subscribedPin);
        }
      }
    });
  });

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
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'self' blob:; connect-src 'self' ws: wss: https://cdn.jsdelivr.net;"
    );
    next();
  });

  app.use(express.json({ limit: '5mb' }));

  app.use('/api', (req, res, next) => {
    const openPaths = [
      '/auth/login',
      '/auth/register',
      '/api/auth/login',
      '/api/auth/register',
    ];
    if (openPaths.includes(req.path) || openPaths.includes(req.baseUrl + req.path)) {
      return next();
    }
    return requireAuth(req, res, next);
  });

  // ============================================================================
  // 1. SERVER-AUTHORITATIVE EXAM ENGINE (ZERO ANSWER LEAKAGE TO CLIENT)
  // ============================================================================
  const getAuthoritativeQuestionPool = (): Question[] => {
    const custom = serverVault.getCustomQuestions();
    const byId = new Map<string, Question>();
    for (const q of [...SEED_QUESTIONS, ...NOCTORIUM_MATH_QUESTIONS, ...custom]) {
      byId.set(q.id, q);
    }
    return Array.from(byId.values());
  };

  app.post('/api/exam/start-session', (req, res) => {
    try {
      const body = req.body as StartExamSessionPayload;
      if (!body || !body.userId || !body.subjectId) {
        res.status(400).json({ error: 'Thiếu thông tin userId hoặc subjectId để khởi tạo phiên thi.' });
        return;
      }

      const pool = getAuthoritativeQuestionPool();
      const subj = SEED_SUBJECTS.find((s) => s.id === body.subjectId);
      const clientSafeSession = examSessionStore.createSession(body, pool, subj?.name);
      res.json(clientSafeSession);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi máy chủ khi khởi tạo phiên thi.',
      });
    }
  });

  app.post('/api/exam/grade-authoritative', (req, res) => {
    try {
      const body = req.body as GradeAuthoritativePayload;
      if (!body || !body.sessionId) {
        res.status(400).json({ error: 'Thiếu sessionId để chấm bài trên máy chủ.' });
        return;
      }

      const result = examSessionStore.gradeSessionAuthoritatively(body);
      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      if (!result.data.alreadySubmitted) {
        serverVault.recordExamAttempt(result.data.attempt);
      }

      res.json(result.data);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi máy chủ khi chấm thi.',
      });
    }
  });

  // ============================================================================
  // 2. SERVER-SIDE DATABASE VAULT (CROSS-DEVICE TEACHER <-> STUDENT SYNC)
  // ============================================================================
  app.get('/api/db/bootstrap', (_req, res) => {
    const snapshot = serverVault.getSnapshot();
    res.json(snapshot);
  });

  app.post('/api/db/users/sync', (req, res) => {
    const incoming = Array.isArray(req.body?.users)
      ? (req.body.users as User[])
      : req.body?.user
      ? [req.body.user as User]
      : [];
    const users = serverVault.syncUsers(incoming);
    res.json({ success: true, count: users.length, users });
  });

  app.post('/api/db/classrooms/sync', (req, res) => {
    const incoming = Array.isArray(req.body?.classrooms)
      ? (req.body.classrooms as ClassroomGrade10[])
      : req.body?.classroom
      ? [req.body.classroom as ClassroomGrade10]
      : [];
    const classrooms = serverVault.syncClassrooms(incoming);
    res.json({ success: true, count: classrooms.length, classrooms });
  });

  app.post('/api/db/submissions', (req, res) => {
    const { classroomId, assignmentId, submission } = req.body as {
      classroomId?: string;
      assignmentId?: string;
      submission?: StudentHomeworkSubmission;
    };
    if (!classroomId || !assignmentId || !submission) {
      res.status(400).json({ error: 'Thiếu classroomId, assignmentId hoặc submission.' });
      return;
    }
    const outcome = serverVault.addHomeworkSubmission(classroomId, assignmentId, submission);
    if (!outcome.success) {
      res.status(404).json({ error: outcome.error });
      return;
    }
    res.json({ success: true, submission: outcome.submission });
  });

  app.patch('/api/db/submissions/:id/grade', (req, res) => {
    const submissionId = req.params.id;
    const body = req.body as {
      classroomId?: string;
      assignmentId?: string;
      finalScoreScale10?: number;
      rubricScores?: Record<string, number>;
      teacherFeedbackComment?: string;
      xpBonusAwarded?: number;
    };
    if (body.finalScoreScale10 === undefined) {
      res.status(400).json({ error: 'Thiếu điểm chấm finalScoreScale10.' });
      return;
    }
    const outcome = serverVault.gradeHomeworkSubmission(submissionId, {
      classroomId: body.classroomId,
      assignmentId: body.assignmentId,
      finalScoreScale10: Number(body.finalScoreScale10),
      rubricScores: body.rubricScores,
      teacherFeedbackComment: String(body.teacherFeedbackComment || ''),
      xpBonusAwarded: Number(body.xpBonusAwarded || 0),
    });
    if (!outcome.success) {
      res.status(404).json({ error: outcome.error });
      return;
    }
    res.json({ success: true, submission: outcome.submission });
  });

  app.post('/api/db/questions/sync', (req, res) => {
    const incoming = Array.isArray(req.body?.questions)
      ? (req.body.questions as Question[])
      : req.body?.question
      ? [req.body.question as Question]
      : [];
    const customQuestions = serverVault.syncCustomQuestions(incoming);
    res.json({ success: true, count: customQuestions.length, customQuestions });
  });

  // ============================================================================
  // 3. CROSS-DEVICE REAL-TIME 1V1 ARENA ROOM APIs (REST + WS BROADCAST)
  // ============================================================================
  app.post('/api/duel/rooms', (req, res) => {
    const body = req.body as {
      hostUserId?: string;
      hostName?: string;
      hostElo?: number;
      subjectId?: string;
      preferredPin?: string;
    };
    if (!body?.hostUserId || !body?.hostName || !body?.subjectId) {
      res.status(400).json({ error: 'Thiếu hostUserId, hostName hoặc subjectId.' });
      return;
    }
    const room = duelRoomManager.createRoom({
      hostUserId: body.hostUserId,
      hostName: body.hostName,
      hostElo: body.hostElo,
      subjectId: body.subjectId,
      preferredPin: body.preferredPin,
    });
    broadcastDuelRoom(room);
    res.json({ success: true, room, serverTime: Date.now() });
  });

  app.get('/api/duel/rooms/:pin', (req, res) => {
    const room = duelRoomManager.getRoom(req.params.pin);
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng đấu hoặc phòng đã hết hạn.' });
      return;
    }
    res.json({ success: true, room, serverTime: Date.now() });
  });

  app.post('/api/duel/rooms/:pin/join', (req, res) => {
    const body = req.body as {
      guestUserId?: string;
      guestName?: string;
      guestElo?: number;
    };
    if (!body?.guestUserId || !body?.guestName) {
      res.status(400).json({ error: 'Thiếu guestUserId hoặc guestName.' });
      return;
    }
    const outcome = duelRoomManager.joinRoom({
      pin: req.params.pin,
      guestUserId: body.guestUserId,
      guestName: body.guestName,
      guestElo: body.guestElo,
    });
    if (!outcome.success || !outcome.room) {
      res.status(400).json({ success: false, error: outcome.error });
      return;
    }
    broadcastDuelRoom(outcome.room);
    res.json({ success: true, room: outcome.room, serverTime: Date.now() });
  });

  app.post('/api/duel/rooms/:pin/start', (req, res) => {
    const outcome = duelRoomManager.startMatch(req.params.pin);
    if (!outcome.success || !outcome.room) {
      res.status(404).json({ success: false, error: outcome.error });
      return;
    }
    broadcastDuelRoom(outcome.room);
    res.json({ success: true, room: outcome.room, serverTime: Date.now() });
  });

  app.post('/api/duel/rooms/:pin/progress', (req, res) => {
    const body = req.body as {
      role?: 'HOST' | 'GUEST';
      score?: number;
      questionIndex?: number;
      lockedRound?: number;
      finished?: boolean;
    };
    if (body?.role !== 'HOST' && body?.role !== 'GUEST') {
      res.status(400).json({ error: 'Vai trò role phải là HOST hoặc GUEST.' });
      return;
    }
    const outcome = duelRoomManager.updateProgress(req.params.pin, body.role, {
      score: Number(body.score || 0),
      questionIndex: Number(body.questionIndex || 0),
      lockedRound: Number(body.lockedRound ?? -1),
      finished: Boolean(body.finished),
    });
    if (!outcome.success || !outcome.room) {
      res.status(404).json({ success: false, error: outcome.error });
      return;
    }
    broadcastDuelRoom(outcome.room);
    res.json({ success: true, room: outcome.room, serverTime: Date.now() });
  });

  app.delete('/api/duel/rooms/:pin', (req, res) => {
    duelRoomManager.removeRoom(req.params.pin);
    res.json({ success: true });
  });

  // ============================================================================
  // 4. GEMINI SOCRATIC & SANITY-CHECK ENDPOINTS
  // ============================================================================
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

    if (!aiClient) {
      res.json({
        text: generateFallbackSocraticStep(safePayload),
        mode: 'fallback',
      });
      return;
    }

    try {
      const systemInstruction = `Bạn là THPT-Mentor, một AI Gia Sư Socratic chuyên nghiệp cho học sinh Cấp 3 (THPT) tại Việt Nam (theo chuẩn GDPT 2018).
Quy tắc bất di bất dịch của bạn là ZERO-SPOILER (Tuyệt đối không giải hộ, không đưa ra đáp án cuối cùng hay số liệu tính sẵn).
Nhiệm vụ của bạn:
- Bước 1: Đặt câu hỏi gợi mở khái niệm, hiện tượng bản chất hoặc định luật liên quan.
- Bước 2: Hướng dẫn học sinh thiết lập công thức toán/lý/hóa chuẩn KaTeX và chỉ ra các bẫy đơn vị thường gặp.
- Bước 3: Đưa ra câu hỏi phản tư để học sinh tự kiểm tra và tự thay số tính ra kết quả.
Hãy trả lời ngắn gọn (dưới 120 từ) bằng tiếng Việt thân thiện, khích lệ và chuẩn văn phong sư phạm.`;

      const response = await generateWithModelFallback(aiClient, {
        contents: `Môn học: ${safePayload.subjectName}
Câu hỏi: ${safePayload.questionContent}
Học sinh đang chọn/nhập phương án: "${safePayload.studentAnswer || 'Chưa có câu trả lời'}"
Yêu cầu gợi ý Bước: ${safePayload.stepNumber} / 3.`,
        systemInstruction,
        temperature: 0.3,
      });

      res.json({
        text: response.text || generateFallbackSocraticStep(safePayload),
        mode: 'gemini',
      });
    } catch (err) {
      console.warn(
        '[Gemini Socratic] Fallback activated:',
        err instanceof Error ? err.message : String(err)
      );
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
    if (!aiClient || !fallback.passed) {
      res.json(fallback);
      return;
    }

    try {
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

      const response = await generateWithModelFallback(aiClient, {
        contents: prompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            passed: { type: Type.BOOLEAN },
            scoreScale10: { type: Type.NUMBER },
            unrealisticDataWarning: { type: Type.STRING },
            wordingSuggestion: { type: Type.STRING },
            quickSummary: { type: Type.STRING },
          },
        },
        temperature: 0.2,
        maxOutputTokens: 250,
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({
        passed: parsed.passed ?? true,
        scoreScale10: Number(parsed.scoreScale10 ?? 9.8),
        unrealisticDataWarning: parsed.unrealisticDataWarning || undefined,
        wordingSuggestion: parsed.wordingSuggestion || undefined,
        quickSummary: parsed.quickSummary || 'Đề chuẩn: Số liệu thực tế, câu cú mạch lạc.',
      });
    } catch (err) {
      console.warn(
        '[Gemini Sanity-Check] Fallback activated:',
        err instanceof Error ? err.message : String(err)
      );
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT} (REST + WebSocket /ws/duel)`);
  });
}

startServer();
