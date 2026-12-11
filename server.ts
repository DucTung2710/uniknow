import 'dotenv/config';
import fs from 'node:fs';
import { mountTeacherFlashcardRoutes } from './src/server/teacherFlashcards';
import { mountLabReportRoutes } from './src/server/labReports';
import { mountPublicSeoRoutes } from './server/seo/publicSeo';
import {httpSecurity,sensitiveRateLimit,validateUserInput,isAllowedOrigin} from './server/security/httpSecurity';
import { mountTurnstileConfigRoute, mountTurnstileProtection, readTurnstileConfig } from './server/security/turnstile';
import {readSessionToken} from './src/server/sessionHttp';
import { mountClassAdmissionRoutes } from './src/server/classAdmissionRoutes';
import {
  canAccessClassroom,
  canManageClassroomSubject,
  canTeachClassroom,
  getClassAdmission,
  isClassroomHomeroomOwner,
  isVerifiedActiveTeacher,
} from './src/server/classAdmission';
import crypto from 'crypto';
import express from 'express';
import { createCompressionMiddleware } from './server/httpCompression';
import { readJetbotLabConfig, jetbotContentSecurityPolicy } from './server/labs/jetbotConfig';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import {
  ServerVault,
  authorizeClassroomSync,
  authorizeQuestionMutation,
  authorizeSubmissionGrading,
  isVerifiedTeacherOrAdmin,
} from './src/server/serverVault';
import {
  createRequireAuthMiddleware,
  mountAuthAndAdminRoutes,
  requireRole,
  type AuthenticatedRequest,
} from './src/server/adminRoutes';
import {
  AuthoritativeExamSessionStore,
  blockPrivateDataMiddleware,
  createAnswerPdfHandler,
  type StartExamSessionPayload,
  type GradeAuthoritativePayload,
} from './src/server/authoritativeExamEngine';
import { DuelRoomManager, type ServerDuelRoom } from './src/server/duelRoomManager';
import { applyArenaMatchResultToUser } from './src/utils/fairnessEngine';
import { mountChatModule, type MountedChatModule } from './server/chat';
import { canAccessRoom } from './server/chat/rbac';
import { createHealthMonitor } from './server/ops/healthMonitor';
import { createStorageAdapter, type StorageAdapter } from './server/storage/StorageAdapter';
import { createRuntimeCacheAndBus, type RuntimeCacheAndBus } from './server/storage/redisRuntime';
import { sanitizeDuelPin } from './src/utils/duelNetworkEngine';
import type { SignedSessionPayload } from './src/utils/securityCrypto';
import type {
  ClassroomGrade10,
  FairnessAppeal,
  FeedbackItem,
  Question,
  StudentHomeworkSubmission,
  User,
} from './src/types';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const aiClient =
  GEMINI_API_KEY && GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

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
    mode: 'fallback' as const,
    scoreScale10: passed ? (suggestions.length === 0 ? 7.5 : 6.8) : 4.5,
    unrealisticDataWarning: warnings.length > 0 ? warnings.join(' ') : undefined,
    wordingSuggestion: suggestions.length > 0 ? suggestions.join(' ') : undefined,
    quickSummary: passed
      ? 'Kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI)'
      : `Kiểm tra cấu trúc cục bộ (chưa kết nối Gemini AI): ${warnings.join(' ')}`,
  };
}

export interface CreateServerOptions {
  vaultFilePath?: string;
  chatDataDir?: string;
  attachFrontend?: boolean;
  port?: number;
  storageAdapter?: StorageAdapter;
  runtimeBus?: RuntimeCacheAndBus;
}

export async function createServerInstance(options?: CreateServerOptions) {
  const turnstileConfig = readTurnstileConfig();
  const app = express();
  app.set('trust proxy', process.env.TRUST_PROXY?.split(',').map(value => value.trim()).filter(Boolean) || 'loopback');
  const httpServer = http.createServer(app);
  const PORT = options?.port ?? parseInt(process.env.PORT || '3000', 10);
  const jetbotLabConfig = readJetbotLabConfig(process.env.JETBOT_REPORT_WEBHOOK_URL);

  const isStrictVpsProd =
    process.env.NODE_ENV === 'production' && !options?.vaultFilePath;
  const storageAdapter =
    options?.storageAdapter ??
    createStorageAdapter({
      databaseUrl: process.env.DATABASE_URL,
      strictProduction: isStrictVpsProd,
      dataDir: options?.vaultFilePath ? path.dirname(options.vaultFilePath) : undefined,
    });
  await storageAdapter.init();

  const runtimeBus =
    options?.runtimeBus ??
    createRuntimeCacheAndBus({
      redisUrl: process.env.REDIS_URL,
      strictProduction: isStrictVpsProd,
    });

  // Core Production Fullstack Services
  const serverVault = new ServerVault(
    options?.vaultFilePath ? { filePath: options.vaultFilePath } : undefined
  );
  await serverVault.attachExternalBackends({
    storageAdapter,
    runtimeBus,
    isPostgresBacked: Boolean(process.env.DATABASE_URL && !options?.vaultFilePath),
  });
  const examSessionStore = new AuthoritativeExamSessionStore();
  examSessionStore.attachExternalStores({ runtimeBus, storageAdapter });
  const duelRoomManager = new DuelRoomManager();
  const requireAuth = createRequireAuthMiddleware(serverVault);
  const resolvedDataDir = options?.vaultFilePath
    ? path.dirname(options.vaultFilePath)
    : path.resolve(process.cwd(), 'data');
  const resolvedChatDataDir =
    options?.chatDataDir ??
    (options?.vaultFilePath ? path.join(path.dirname(options.vaultFilePath), 'chat') : undefined);
  const healthMonitor = createHealthMonitor({
    storageAdapter,
    runtimeBus,
    dataDir: resolvedDataDir,
    chatUploadsDir: path.join(
      resolvedChatDataDir || path.join(resolvedDataDir, 'chat'),
      'uploads'
    ),
  });

  // WebSocket Server for Cross-Device Real-Time 1v1 Arena (routed via shared httpServer upgrade)
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const wsPinRooms = new Map<string, Set<WebSocket>>();

  const deliverLocalDuelRoom = (room: ServerDuelRoom) => {
    const subscribers = wsPinRooms.get(room.pin);
    if (!subscribers || subscribers.size === 0) return;
    const msg = JSON.stringify({ type: 'room_update', room });
    for (const sock of subscribers) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(msg);
      }
    }
  };

  let unsubDuelBus: (() => void) | null = null;
  unsubDuelBus = await runtimeBus.subscribeEvents('ws:duel:events', (evt) => {
    if (evt.kind === 'duel_update' && evt.room && typeof evt.room === 'object') {
      const incomingRoom = evt.room as ServerDuelRoom;
      duelRoomManager.upsertExternalRoom(incomingRoom);
      deliverLocalDuelRoom(incomingRoom);
    }
  });

  const broadcastDuelRoom = (room: ServerDuelRoom) => {
    deliverLocalDuelRoom(room);
    void runtimeBus.setJson(`duel:room:${room.pin}`, room, 1800);
    void runtimeBus.publishEvent('ws:duel:events', {
      kind: 'duel_update',
      room,
    });
  };

  const resolveDuelRoom = async (pin: string): Promise<ServerDuelRoom | null> => {
    const local = duelRoomManager.getRoom(pin);
    if (local) return local;
    const clean = sanitizeDuelPin(pin);
    if (!clean) return null;
    const fromRedis = await runtimeBus.getJson<ServerDuelRoom>(`duel:room:${clean}`);
    if (!fromRedis) return null;
    duelRoomManager.upsertExternalRoom(fromRedis);
    return duelRoomManager.getRoom(clean);
  };

  const extractDuelWsToken = (req: http.IncomingMessage): string | undefined => {
    return readSessionToken(req.headers);
  };

  wss.on('connection', async (ws, req) => {
    const wsToken = extractDuelWsToken(req);
    let authCheck;
    try { authCheck = await serverVault.verifyAuthTokenAsync(wsToken); }
    catch { ws.close(1011, 'Authentication unavailable'); return; }
    if (!authCheck.valid || !authCheck.user) {
      ws.close(4001, 'Unauthorized');
      return;
    }
    const authUser = authCheck.user;
    if (authUser.role === 'STUDENT' && getClassAdmission(authUser, serverVault.getClassrooms()).class_status !== 'approved') {
      ws.close(4003, 'Class approval required');
      return;
    }
    let subscribedPin: string | null = null;

    const canAccessDuelRoom = (room: ServerDuelRoom | null): room is ServerDuelRoom => {
      if (!room) return false;
      if (authUser.role === 'STUDENT' && getClassAdmission(authUser, serverVault.getClassrooms()).class_status !== 'approved') return false;
      return (
        authUser.role === 'SUPER_ADMIN' ||
        room.hostUserId === authUser.id ||
        room.guestUserId === authUser.id
      );
    };

    const resolveParticipantRole = (
      room: ServerDuelRoom,
      requestedRole?: 'HOST' | 'GUEST'
    ): 'HOST' | 'GUEST' | null => {
      if (room.hostUserId === authUser.id) {
        if (requestedRole && requestedRole !== 'HOST' && authUser.role !== 'SUPER_ADMIN') {
          return null;
        }
        return 'HOST';
      }
      if (room.guestUserId === authUser.id) {
        if (requestedRole && requestedRole !== 'GUEST' && authUser.role !== 'SUPER_ADMIN') {
          return null;
        }
        return 'GUEST';
      }
      if (authUser.role === 'SUPER_ADMIN' && (requestedRole === 'HOST' || requestedRole === 'GUEST')) {
        return requestedRole;
      }
      return null;
    };

    const bindPin = (rawPin: string, closeOnForbidden = false) => {
      const pin = sanitizeDuelPin(rawPin);
      if (pin.length !== 6) return;
      const room = duelRoomManager.getRoom(pin);
      if (!canAccessDuelRoom(room)) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'error', error: 'Forbidden: Không có quyền truy cập phòng đấu này.' }));
        }
        if (closeOnForbidden) {
          ws.close(4003, 'Forbidden');
        }
        return;
      }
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
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'room_update', room }));
      }
    };

    try {
      const parsedUrl = new URL(req.url || '/ws/duel', `http://localhost:${PORT}`);
      const initialPin = parsedUrl.searchParams.get('pin');
      if (initialPin) bindPin(initialPin, true);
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
        } else if (msg.type === 'progress') {
          const targetPin = sanitizeDuelPin(msg.pin || subscribedPin || '');
          if (targetPin.length !== 6) return;
          const room = duelRoomManager.getRoom(targetPin);
          if (!room) return;
          const resolvedRole = resolveParticipantRole(room, msg.role);
          if (!resolvedRole) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', error: 'Forbidden: Không có quyền cập nhật điểm phòng đấu này.' }));
            }
            return;
          }
          const score = Number(msg.score ?? 0);
          const questionIndex = Number(msg.questionIndex ?? 0);
          const lockedRound = Number(msg.lockedRound ?? -1);
          if (!Number.isFinite(score) || !Number.isFinite(questionIndex) || !Number.isFinite(lockedRound)) {
            return;
          }
          const updated = duelRoomManager.updateProgress(targetPin, resolvedRole, {
            score: Math.max(0, Math.min(10000, Math.round(score))),
            questionIndex: Math.max(0, Math.min(100, Math.round(questionIndex))),
            lockedRound: Math.max(-1, Math.min(100, Math.round(lockedRound))),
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
  app.use(createCompressionMiddleware());
  app.use((req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 500) {
        healthMonitor.recordHttp5xx();
      }
    });
    if (req.path === '/sw.js') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // Only the isolated simulator retains its original Google Sheets connection.
    // The LMS policy below stays unchanged for all existing pages and APIs.
    if (req.path.startsWith('/labs/jetbotsim/')) {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Content-Security-Policy', jetbotContentSecurityPolicy(jetbotLabConfig.reportingEnabled));
      next();
      return;
    }
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self' blob: https://challenges.cloudflare.com; object-src 'self' blob:; connect-src 'self' ws: wss: https://cdn.jsdelivr.net;"
    );
    next();
  });

  mountTurnstileConfigRoute(app, turnstileConfig);
  app.get('/api/labs/jetbot-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(jetbotLabConfig);
  });
  app.use(httpSecurity(runtimeBus));
  app.use(express.json({ limit: '5mb' }));
  app.use(validateUserInput);
  mountTurnstileProtection(app, turnstileConfig);

  app.use('/data', blockPrivateDataMiddleware);

  app.use('/api', (req, res, next) => {
    const openPaths = [
      '/auth/login',
      '/auth/register',
      '/auth/register-teacher',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/system/status',
      '/system/health',
      '/internal/authorize-asset',
      '/api/auth/login',
      '/api/auth/logout',
      '/api/auth/register',
      '/api/auth/register-teacher',
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
      '/api/auth/google/config',
      '/api/auth/google/start',
      '/api/auth/google/callback',
      '/api/auth/google/exchange',
      '/api/auth/demo-config',
      '/api/auth/demo-login',
      '/auth/demo-config',
      '/auth/demo-login',
      '/auth/logout',
      '/auth/callback',
      '/api/system/status',
      '/api/system/health',
      '/api/internal/authorize-asset',
    ];
    if (openPaths.includes(req.path) || openPaths.includes(req.baseUrl + req.path)) {
      return next();
    }
    return requireAuth(req, res, next);
  });

  app.use('/api', sensitiveRateLimit(runtimeBus));

  app.get('/api/system/health', async (_req, res) => {
    const [dbOk, cacheOk] = await Promise.all([
      storageAdapter.ping().catch(() => false),
      runtimeBus.ping().catch(() => false),
    ]);
    const ok = dbOk && cacheOk;
    res.status(ok ? 200 : 503).json({
      ok,
      workerId: runtimeBus.workerId,
      cacheBackend: runtimeBus.backend,
      dbOk,
      cacheOk,
      timestamp: new Date().toISOString(),
    });
  });

  // Caddy forward_auth endpoint (<1ms, zero PDF/file bytes streamed through Node.js)
  app.get('/api/internal/authorize-asset', async (req, res) => {
    let authCheck;
    try { authCheck = await serverVault.verifyAuthTokenAsync(readSessionToken(req.headers)); }
    catch { res.status(503).json({ error: 'Authentication unavailable' }); return; }
    if (!authCheck.valid || !authCheck.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const user = authCheck.user;
    const kind = String(req.query.kind || '');
    const rawAssetPath = String(req.query.path || '');
    const baseName = path.basename(rawAssetPath);

    if (!baseName || baseName.includes('..')) {
      res.status(400).json({ error: 'Invalid asset path' });
      return;
    }

    if (kind === 'chat-upload') {
      if (!chatModule) {
        res.status(503).json({ error: 'Dịch vụ chat chưa sẵn sàng.' });
        return;
      }
      const attachment = chatModule.storage.findAttachmentById(path.parse(baseName).name);
      const room = attachment && chatModule.storage.findRoomById(attachment.roomId);
      const message = room && chatModule.storage.listRoomMessages(room.id).find(m => m.attachmentId === attachment?.id);
      const chatUser = chatModule.authProvider.findUserById?.(user.id);
      if (!attachment || attachment.storedFilename !== baseName || attachment.removedAt || message?.removedAt || !room || !chatUser || !canAccessRoom(chatUser, room)) {
        res.status(403).json({ error: 'Không có quyền truy cập tệp này.' });
        return;
      }
      res.status(204).end();
      return;
    }

    if (kind === 'answer-pdf') {
      if (user.role === 'STUDENT' && getClassAdmission(user, serverVault.getClassrooms()).class_status !== 'approved') {
        res.status(403).json({ error: 'Cần được duyệt vào lớp.' });
        return;
      }
      if (user.role === 'SUPER_ADMIN' || isVerifiedActiveTeacher(user)) {
        res.status(204).end();
        return;
      }
      // Students may only view answer PDFs after submitting an exam session matching that PDF
      const hasSubmittedMatch = examSessionStore.hasSubmittedSessionForPdf(user.id, baseName);
      if (!hasSubmittedMatch) {
        res.status(403).json({
          error: 'Đáp án PDF chỉ mở khóa sau khi thí sinh hoàn thành nộp bài.',
        });
        return;
      }
      res.status(204).end();
      return;
    }

    res.status(403).json({ error: 'Unsupported asset kind' });
  });

  app.get('/api/system/status', (_req, res) => {
    const settings = serverVault.getSystemSettings();
    res.json({
      maintenanceMode: settings.maintenanceMode,
      maintenanceMessage: settings.maintenanceMessage,
    });
  });

  let chatModule: MountedChatModule | null = null;
  mountAuthAndAdminRoutes(app, {
    serverVault,
    duelRoomManager,
    requireAuth,
    runtimeBus,
    healthMonitor,
    onTeacherHandover: (fromTeacherId, toTeacherId) => {
      chatModule?.storage.transferRoomsOwner(fromTeacherId, toTeacherId);
    },
  });

  mountClassAdmissionRoutes(app, serverVault);
  mountTeacherFlashcardRoutes(app, serverVault);
  mountLabReportRoutes(app, serverVault);

  const examBankCache: Record<string, string> = {};
  const serveProtectedExamBank = (fileName: string): express.RequestHandler => (_req, res) => {
    try {
      if (!examBankCache[fileName]) {
        const filePath = path.resolve(__dirname, 'server', 'data', 'exam-bank', fileName);
        examBankCache[fileName] = fs.readFileSync(filePath, 'utf8');
      }
      res.setHeader('Cache-Control', 'private, no-store');
      res.type('application/json; charset=utf-8').send(examBankCache[fileName]);
    } catch {
      res.status(404).json({ error: 'Không tìm thấy dữ liệu ngân hàng đề.' });
    }
  };
  app.get('/api/exam-bank/catalog', requireAuth, serveProtectedExamBank('DANH_SACH_TOAN_BO_1642_DE_GOC_5c06a89b.json'));
  app.get('/api/exam-bank/patterns', requireAuth, serveProtectedExamBank('NGAN_HANG_PHAN_DANG_33694_CAU_1ffbd463.json'));
  // Recheck live server membership & verified teacher status on every academic API call.
  app.use(['/api/exam', '/api/duel', '/api/gemini'], (req, res, next) => {
    const user = (req as AuthenticatedRequest).authUser;
    if (user?.role === 'TEACHER' && !isVerifiedActiveTeacher(user)) {
      res.status(403).json({ error: 'Tài khoản giáo viên chưa được phê duyệt để sử dụng chức năng học thuật.' });
      return;
    }
    if (user?.role === 'STUDENT') {
      const admission = getClassAdmission(user, serverVault.getClassrooms());
      if (admission.class_status !== 'approved') {
        res.status(403).json({error:'Cần được giáo viên duyệt vào lớp trước khi học hoặc thi.', ...admission});
        return;
      }
    }
    next();
  });

  chatModule = mountChatModule({
    app,
    serverVault,
    runtimeBus,
    dataDir: resolvedChatDataDir,
  });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      if(req.headers.origin && !isAllowedOrigin(req.headers.origin)){socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy();return;}
      const parsed = new URL(req.url || '/', `http://localhost:${PORT}`);
      if (parsed.pathname === '/ws/duel') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
        return;
      }
      if (parsed.pathname === '/ws/chat') {
        chatModule.socketHub.handleUpgrade(req, socket, head);
        return;
      }
    } catch {
      // Ignore malformed WebSocket upgrade URL
    }
    socket.destroy();
  });

  httpServer.on('close', () => {
    healthMonitor.stop();
  });

  wss.on('close', () => {
    healthMonitor.stop();
    if (unsubDuelBus) {
      unsubDuelBus();
      unsubDuelBus = null;
    }
    chatModule.socketHub.close();
    void runtimeBus.close();
    void storageAdapter.close();
  });

  // ============================================================================
  // 1. SERVER-AUTHORITATIVE EXAM ENGINE (ZERO ANSWER LEAKAGE TO CLIENT)
  // ============================================================================
  app.post('/api/exam/start-session', (req, res) => {
    try {
      const body = req.body as StartExamSessionPayload;
      if (!body || !body.subjectId) {
        res.status(400).json({ error: 'Thiếu thông tin subjectId để khởi tạo phiên thi.' });
        return;
      }

      const authReq = req as AuthenticatedRequest;
      const authUser = authReq.authUser!;
      const settings = serverVault.getSystemSettings();
      if (settings.maintenanceMode && authUser.role !== 'SUPER_ADMIN') {
        res.status(503).json({ error: settings.maintenanceMessage });
        return;
      }

      const isAdmin = authUser.role === 'SUPER_ADMIN';
      const allowedDurations = [15, 45, 50, 90] as const;
      const normalizeAllowedDuration = (
        val: unknown,
        fallback: 15 | 45 | 50 | 90
      ): 15 | 45 | 50 | 90 => {
        const num = Number(val);
        return (allowedDurations as readonly number[]).includes(num)
          ? (num as 15 | 45 | 50 | 90)
          : fallback;
      };
      const safeStandardDuration = normalizeAllowedDuration(
        body.durationMinutes,
        settings.defaultExamDurationMinutes
      );

      const matchedTournament = body.tournamentTitle
        ? serverVault.getLiveTournaments().find((t) => t.title === body.tournamentTitle)
        : undefined;

      const safeNoctoriumReq = body.noctoriumRequest
        ? {
            ...body.noctoriumRequest,
            durationMinutes: normalizeAllowedDuration(
              body.noctoriumRequest.durationMinutes,
              settings.defaultExamDurationMinutes
            ),
            part1Count: Math.max(0, Math.min(25, Math.round(Number(body.noctoriumRequest.part1Count ?? 12)))),
            part2Count: Math.max(0, Math.min(25, Math.round(Number(body.noctoriumRequest.part2Count ?? 4)))),
            part3Count: Math.max(0, Math.min(25, Math.round(Number(body.noctoriumRequest.part3Count ?? 6)))),
          }
        : null;

      const configuredGrace = Math.min(
        60,
        Math.max(30, Number(process.env.EXAM_GRACE_PERIOD_SECONDS || 45))
      );
      const effectivePayload: StartExamSessionPayload = isAdmin
        ? {
            ...body,
            userId: authUser.id,
            userFullName: authUser.fullName,
            userEmail: authUser.email,
            userClass: authUser.className,
            userRole: authUser.role,
            userElo: authUser.eloRating,
            userTrustScore: authUser.trustScore,
            userCalibrationMatches: authUser.calibrationMatchesPlayed,
            durationMinutes: body.durationMinutes || settings.defaultExamDurationMinutes,
            questionCount: body.questionCount || settings.defaultExamQuestionCount,
            gracePeriodSeconds: configuredGrace,
            matrixConfig: body.matrixConfig || settings.matrixConfig,
            tabSwitchConfig: settings.tabSwitchConfig,
          }
        : {
            subjectId: matchedTournament ? matchedTournament.subjectId : body.subjectId,
            tournamentTitle: matchedTournament ? matchedTournament.title : body.tournamentTitle,
            noctoriumRequest: matchedTournament ? null : safeNoctoriumReq,
            userId: authUser.id,
            userFullName: authUser.fullName,
            userEmail: authUser.email,
            userClass: authUser.className,
            userRole: authUser.role,
            userElo: authUser.eloRating,
            userTrustScore: authUser.trustScore,
            userCalibrationMatches: authUser.calibrationMatchesPlayed,
            durationMinutes: matchedTournament
              ? matchedTournament.durationMinutes
              : safeNoctoriumReq
              ? safeNoctoriumReq.durationMinutes
              : safeStandardDuration,
            questionCount: matchedTournament
              ? matchedTournament.questionCount
              : settings.defaultExamQuestionCount,
            gracePeriodSeconds: configuredGrace,
            matrixConfig: matchedTournament?.matrixConfig || settings.matrixConfig,
            tabSwitchConfig: settings.tabSwitchConfig,
          };

      const pool = serverVault.getQuestionsForUser(authUser);
      const subj = serverVault.getSubjects().find((s) => s.id === effectivePayload.subjectId);
      const clientSafeSession = examSessionStore.createSession(effectivePayload, pool, subj?.name);
      res.json(clientSafeSession);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi máy chủ khi khởi tạo phiên thi.',
      });
    }
  });

  const resolveTeacherCodeMatch = (
    rawCode: unknown,
    requester: User,
    requestedAssignmentId?: unknown
  ):
    | {
        ok: true;
        kind: 'assignment' | 'classroom';
        code: string;
        classroom: ClassroomGrade10;
        assignment: ClassroomGrade10['assignments'][number] | null;
        publishedAssignments: ClassroomGrade10['assignments'];
      }
    | { ok: false; status: number; error: string } => {
    const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
    if (!code) {
      return { ok: false, status: 400, error: 'Vui lòng nhập mã đề thi hoặc mã lớp do giáo viên cung cấp.' };
    }
    const classrooms = serverVault.getClassrooms();

    // 1. Direct match by assignment examCode (e.g. KT-8F2A)
    for (const cls of classrooms) {
      const hit = (cls.assignments || []).find(
        (a) => typeof a.examCode === 'string' && a.examCode.trim().toUpperCase() === code
      );
      if (hit) {
        if (!canAccessClassroom(requester, cls)) {
          return { ok: false, status: 403, error: 'Bạn không có quyền truy cập lớp của đề thi này.' };
        }
        const isPrivilegedOwner =
          requester.role === 'SUPER_ADMIN' || canTeachClassroom(requester, cls);
        if (!hit.isPublished && !isPrivilegedOwner) {
          return {
            ok: false,
            status: 403,
            error: 'Đề kiểm tra này hiện đang đóng hoặc chưa được giáo viên phát hành.',
          };
        }
        return {
          ok: true,
          kind: 'assignment',
          code,
          classroom: cls,
          assignment: hit,
          publishedAssignments: [hit],
        };
      }
    }

    // 2. Match by classroom inviteCode (e.g. FPT-10A1)
    const clsHit = classrooms.find(
      (c) => typeof c.inviteCode === 'string' && c.inviteCode.trim().toUpperCase() === code
    );
    if (clsHit) {
      const isPrivilegedOwner =
        requester.role === 'SUPER_ADMIN' || canTeachClassroom(requester, clsHit);
      if (!canAccessClassroom(requester, clsHit)) {
        return {
          ok: false,
          status: 403,
          error:
            'Bạn cần được giáo viên duyệt vào đúng lớp này trước khi truy cập đề thi.',
        };
      }
      const published = (clsHit.assignments || [])
        .filter((a) => a.isPublished || isPrivilegedOwner)
        .sort((a, b) => {
          if (a.deliveryMode === 'ISOMORPHIC_AUTO_EXAM' && b.deliveryMode !== 'ISOMORPHIC_AUTO_EXAM') return -1;
          if (b.deliveryMode === 'ISOMORPHIC_AUTO_EXAM' && a.deliveryMode !== 'ISOMORPHIC_AUTO_EXAM') return 1;
          return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
        });
      const pickedId =
        typeof requestedAssignmentId === 'string' ? requestedAssignmentId.trim() : '';
      const picked = pickedId
        ? published.find((a) => a.id === pickedId) || null
        : published[0] || null;
      if (pickedId && !picked) {
        return { ok: false, status: 404, error: 'Không tìm thấy đề kiểm tra đã chọn trong lớp này.' };
      }
      return {
        ok: true,
        kind: 'classroom',
        code,
        classroom: clsHit,
        assignment: picked,
        publishedAssignments: published,
      };
    }

    return {
      ok: false,
      status: 404,
      error: `Không tìm thấy mã "${code}". Vui lòng kiểm tra lại mã lớp hoặc mã đề với giáo viên.`,
    };
  };

  const toSafeAssignmentPreview = (
    cls: ClassroomGrade10,
    asg: ClassroomGrade10['assignments'][number],
    subjectsById: Map<string, { name: string; shortName: string }>
  ) => ({
    assignmentId: asg.id,
    classroomId: cls.id,
    classroomName: cls.className,
    teacherFullName: cls.teacherFullName,
    examCode: asg.examCode || '',
    title: asg.title,
    description: asg.description || '',
    subjectId: asg.subjectId,
    subjectName: subjectsById.get(asg.subjectId)?.name || asg.subjectId,
    deliveryMode: asg.deliveryMode,
    durationMinutes: asg.durationMinutes > 0 ? asg.durationMinutes : 45,
    questionCount: Math.max(asg.questionIds?.length || 0, 1),
    strictAntiCheat: Boolean(asg.strictAntiCheat),
    allowFormulaSheet: Boolean(asg.allowFormulaSheet),
    dueDate: asg.dueDate,
  });

  app.post('/api/exam/resolve-code', requireAuth, (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const settings = serverVault.getSystemSettings();
    if (settings.maintenanceMode && authUser.role !== 'SUPER_ADMIN') {
      res.status(503).json({ error: settings.maintenanceMessage });
      return;
    }

    const match = resolveTeacherCodeMatch(req.body?.code, authUser);
    if (!match.ok) {
      res.status(match.status).json({ error: match.error });
      return;
    }

    const subjectsById = new Map(serverVault.getSubjects().map((s) => [s.id, s]));
    const previews = match.publishedAssignments.map((a) =>
      toSafeAssignmentPreview(match.classroom, a, subjectsById)
    );
    res.json({
      kind: match.kind,
      code: match.code,
      classroomId: match.classroom.id,
      classroomName: match.classroom.className,
      teacherFullName: match.classroom.teacherFullName,
      selectedAssignment: match.assignment
        ? toSafeAssignmentPreview(match.classroom, match.assignment, subjectsById)
        : null,
      assignments: previews,
    });
  });

  app.post('/api/exam/enter-by-code', requireAuth, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).authUser!;
      const settings = serverVault.getSystemSettings();
      if (settings.maintenanceMode && authUser.role !== 'SUPER_ADMIN') {
        res.status(503).json({ error: settings.maintenanceMessage });
        return;
      }

      const match = resolveTeacherCodeMatch(req.body?.code, authUser, req.body?.assignmentId);
      if (!match.ok) {
        res.status(match.status).json({ error: match.error });
        return;
      }
      if (!match.assignment) {
        res.status(404).json({
          error: `Lớp "${match.classroom.className}" hiện chưa có đề kiểm tra nào đang mở.`,
        });
        return;
      }

      const cls = match.classroom;
      if (cls.isArchived) {
        res.status(403).json({ error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' });
        return;
      }
      const asg = match.assignment;
      // Cache base question pool for this assignment on Redis/RAM so 1,500 concurrent entries don't hammer DB
      // Resolve from the current class and assignment; IDs are not globally trusted cache keys.
      let pool: Question[];
      {
        const fullPool = serverVault.getQuestionsForUser(authUser);
        const filtered =
          Array.isArray(asg.questionIds) && asg.questionIds.length > 0
            ? fullPool.filter((q) => asg.questionIds.includes(q.id))
            : [];
        pool = filtered.length > 0 ? filtered : fullPool;
      }

      const subjectsById = new Map(serverVault.getSubjects().map((s) => [s.id, s]));
      const subj = subjectsById.get(asg.subjectId);
      const effectiveDuration = asg.durationMinutes > 0 ? asg.durationMinutes : 45;
      const configuredGrace = Math.min(
        60,
        Math.max(30, Number(process.env.EXAM_GRACE_PERIOD_SECONDS || 45))
      );
      const clientSafeSession = examSessionStore.createSession(
        {
          userId: authUser.id,
          userFullName: authUser.fullName,
          userEmail: authUser.email,
          userClass: authUser.className,
          userRole: authUser.role,
          userElo: authUser.eloRating,
          userTrustScore: authUser.trustScore,
          userCalibrationMatches: authUser.calibrationMatchesPlayed,
          subjectId: asg.subjectId,
          durationMinutes: effectiveDuration,
          questionCount: Math.max(
            asg.questionIds?.length || settings.defaultExamQuestionCount || 5,
            1
          ),
          explicitQuestionIds: asg.questionIds,
          customExamTitle: `${asg.title} · ${cls.className}`,
          classroomId: cls.id,
          assignmentId: asg.id,
          examCode: asg.examCode || match.code,
          gracePeriodSeconds: configuredGrace,
          matrixConfig: asg.matrixConfig || settings.matrixConfig,
          tabSwitchConfig: settings.tabSwitchConfig,
        },
        pool,
        subj?.name
      );

      res.json({
        ...clientSafeSession,
        gracePeriodSeconds: configuredGrace,
        examMeta: toSafeAssignmentPreview(cls, asg, subjectsById),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi máy chủ khi vào phòng thi bằng mã.',
      });
    }
  });

  app.patch('/api/exam/sessions/:sessionId/draft', requireAuth, async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const session = await examSessionStore.resolveSessionAsync(req.params.sessionId);
    if (!session) {
      res.status(404).json({ error: 'Không tìm thấy phiên thi.' });
      return;
    }
    if (session.userId !== authUser.id && authUser.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Không có quyền lưu nháp cho phiên thi của người khác.' });
      return;
    }
    if (session.classroomId && !serverVault.getClassrooms().some(room => room.id === session.classroomId && canAccessClassroom(authUser, room))) {
      res.status(403).json({ error: 'Bạn không còn quyền truy cập lớp của phiên thi này.' });
      return;
    }
    const answers =
      req.body?.answers && typeof req.body.answers === 'object'
        ? (req.body.answers as Record<string, unknown>)
        : {};
    await examSessionStore.saveDraftAnswers(session.sessionId, answers);
    res.json({ ok: true, savedAt: new Date().toISOString() });
  });

  app.post('/api/exam/grade-authoritative', async (req, res) => {
    try {
      const body = req.body as GradeAuthoritativePayload;
      if (!body || !body.sessionId) {
        res.status(400).json({ error: 'Thiếu sessionId để chấm bài trên máy chủ.' });
        return;
      }

      const authPayload = (req as AuthenticatedRequest).sessionPayload;
      const existingSession = await examSessionStore.resolveSessionAsync(body.sessionId);
      const authUser = (req as AuthenticatedRequest).authUser!;
      if (existingSession?.classroomId && !serverVault.getClassrooms().some(room => room.id === existingSession.classroomId && canAccessClassroom(authUser, room))) {
        res.status(403).json({ error: 'Bạn không còn quyền nộp bài cho lớp này.' });
        return;
      }
      if (
        existingSession &&
        authPayload &&
        existingSession.userId !== authPayload.sub &&
        authPayload.role !== 'SUPER_ADMIN'
      ) {
        res.status(403).json({ error: 'Không có quyền nộp bài cho phiên thi của thí sinh khác.' });
        return;
      }

      const result = examSessionStore.gradeSessionAuthoritatively(body);
      if (!result.success) {
        res.status(result.status ?? 404).json({ error: result.error });
        return;
      }

      if (!result.data.alreadySubmitted) {
        serverVault.recordExamAttempt(result.data.attempt);
        if (existingSession?.classroomId && existingSession?.assignmentId) {
          const authUser = (req as AuthenticatedRequest).authUser;
          const elapsedSec = Math.max(
            1,
            Math.round((Date.now() - existingSession.startedAtMs) / 1000)
          );
          serverVault.addHomeworkSubmission(
            existingSession.classroomId,
            existingSession.assignmentId,
            {
              id: `sub_${crypto.randomBytes(8).toString('hex')}`,
              assignmentId: existingSession.assignmentId,
              classroomId: existingSession.classroomId,
              studentUserId: existingSession.userId,
              studentFullName: authUser?.fullName || existingSession.userFullName,
              studentEmail: authUser?.email || existingSession.userEmail,
              submittedAt: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
              isLate: false,
              seedSignatureUsed: result.data.attempt.seedSignature,
              autoGradedScore10: result.data.attempt.scoreScale10,
              finalScoreScale10: result.data.attempt.scoreScale10,
              gradingStatus: 'AUTO_GRADED',
              tabSwitchCount: result.data.attempt.tabSwitchCount,
              timeSpentSeconds: elapsedSec,
              integrityStatus: result.data.attempt.integrityStatus,
              teacherFeedbackComment: existingSession.examCode
                ? `Nộp tự động từ Phòng thi (Mã ${existingSession.examCode}).`
                : 'Nộp tự động từ Phòng thi.',
              xpBonusAwarded: result.data.attempt.xpEarned,
            }
          );
        }
      }

      res.json(result.data);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi máy chủ khi chấm thi.',
      });
    }
  });

  app.get('/api/exam/sessions/:sessionId/answer-pdf', async (req, res, next) => {
    try {
      const user = (req as AuthenticatedRequest).authUser!;
      const session = await examSessionStore.resolveSessionAsync(req.params.sessionId);
      if (session?.classroomId && !serverVault.getClassrooms().some(room => room.id === session.classroomId && canAccessClassroom(user, room))) {
        res.status(403).json({ error: 'Bạn không còn quyền truy cập lớp này.' });
        return;
      }
      createAnswerPdfHandler(examSessionStore)(req, res);
    } catch (error) { next(error); }
  });

  // ============================================================================
  // 2. SERVER-SIDE DATABASE VAULT (CROSS-DEVICE TEACHER <-> STUDENT SYNC)
  // ============================================================================
  const validateAssignmentQuestions = (user: User, assignments: ClassroomGrade10['assignments']) => {
    if (!Array.isArray(assignments) || assignments.some(a => !a || typeof a.id !== 'string' || !Array.isArray(a.questionIds) || a.questionIds.some(id => typeof id !== 'string'))) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    const allowedIds = new Set(serverVault.getMergedQuestions().filter(q => !q.createdByTeacherId || q.createdByTeacherId === user.id).map(q => q.id));
    return assignments.every(a => a.questionIds.every(id => allowedIds.has(id)));
  };
  app.get('/api/db/bootstrap', (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const snapshot = serverVault.getSnapshotForUser({ sub: authUser.id });
    res.json(snapshot);
  });

  app.post('/api/db/users/sync', requireRole('SUPER_ADMIN'), (req, res) => {
    const incoming = Array.isArray(req.body?.users)
      ? (req.body.users as User[])
      : req.body?.user
      ? [req.body.user as User]
      : [];
    serverVault.syncUsers(incoming);
    const clientUsers = serverVault.getClientUsers();
    res.json({ success: true, count: clientUsers.length, users: clientUsers });
  });

  app.post('/api/db/classrooms/sync', requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const payload = (req as AuthenticatedRequest).sessionPayload;
    const incoming = Array.isArray(req.body?.classrooms)
      ? (req.body.classrooms as ClassroomGrade10[])
      : req.body?.classroom
      ? [req.body.classroom as ClassroomGrade10]
      : [];
    const auth = authorizeClassroomSync(
      payload,
      serverVault.getUsers(),
      serverVault.getClassrooms(),
      incoming
    );
    if (!auth.allowed) {
      res.status(403).json({ error: auth.error || 'Forbidden' });
      return;
    }
    if (incoming.some(room => !validateAssignmentQuestions((req as AuthenticatedRequest).authUser!, room.assignments || []))) {
      res.status(403).json({ error: 'Bài tập chứa câu hỏi không hợp lệ hoặc thuộc giáo viên khác.' });
      return;
    }
    serverVault.syncClassrooms(incoming);
    const classrooms = serverVault.getSnapshotForUser({ sub: payload!.sub }).classrooms;
    res.json({ success: true, count: classrooms.length, classrooms });
  });

  // Granular PATCH/POST/DELETE endpoints (eliminating full-classroom-array resyncs)
  app.patch('/api/db/classrooms/:id', requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const payload = (req as AuthenticatedRequest).sessionPayload;
    const target = serverVault.getClassrooms().find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy lớp học.' });
      return;
    }
    if (target.isArchived && payload?.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' });
      return;
    }
    if (!isClassroomHomeroomOwner(authUser, target)) {
      res.status(403).json({ error: 'Không có quyền chỉnh sửa lớp học này.' });
      return;
    }
    const patch = (req.body || {}) as Partial<ClassroomGrade10>;
    const updated = serverVault.upsertClassroom({
      ...target,
      ...(typeof patch.className === 'string' ? { className: patch.className.trim() || target.className } : {}),
      ...(typeof patch.announcementBanner === 'string' ? { announcementBanner: patch.announcementBanner } : {}),
      autoApproveJoinRequests: false,
    });
    res.json({ success: true, classroom: updated });
  });

  app.post('/api/db/classrooms/:id/assignments', requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const target = serverVault.getClassrooms().find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy lớp học.' });
      return;
    }
    if (target.isArchived) {
      res.status(403).json({ error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' });
      return;
    }
    const incomingAsg = req.body?.assignment as ClassroomGrade10['assignments'][number] | undefined;
    if (!incomingAsg || !incomingAsg.id || !incomingAsg.title) {
      res.status(400).json({ error: 'Thiếu dữ liệu assignment hợp lệ.' });
      return;
    }
    if (!canManageClassroomSubject(authUser, target, incomingAsg.subjectId)) {
      res.status(403).json({ error: 'Không có quyền giao bài cho lớp hoặc môn học này.' });
      return;
    }
    if (!validateAssignmentQuestions(authUser, [incomingAsg])) {
      res.status(403).json({ error: 'Không có quyền sử dụng câu hỏi trong bài tập này.' });
      return;
    }
    const updated = serverVault.upsertClassroom({
      ...target,
      assignments: [incomingAsg, ...(target.assignments || []).filter((a) => a.id !== incomingAsg.id)],
    });
    void runtimeBus.del(`exam:template:${incomingAsg.id}`);
    const savedAsg = updated.assignments.find((a) => a.id === incomingAsg.id);
    res.status(201).json({ success: true, assignment: savedAsg, classroom: updated });
  });

  app.patch(
    '/api/db/classrooms/:id/assignments/:assignmentId',
    requireRole('TEACHER', 'SUPER_ADMIN'),
    (req, res) => {
      const authUser = (req as AuthenticatedRequest).authUser!;
      const payload = (req as AuthenticatedRequest).sessionPayload;
      const target = serverVault.getClassrooms().find((c) => c.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Không tìm thấy lớp học.' });
        return;
      }
      if (target.isArchived && payload?.role !== 'SUPER_ADMIN') {
        res.status(403).json({ error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' });
        return;
      }
      const existingAsg = (target.assignments || []).find((a) => a.id === req.params.assignmentId);
      if (!existingAsg) {
        res.status(404).json({ error: 'Không tìm thấy bài tập cần cập nhật.' });
        return;
      }
      const rawUpdates = req.body?.updates || req.body || {};
      const nextSubjectId =
        typeof rawUpdates.subjectId === 'string' ? rawUpdates.subjectId : undefined;
      if (
        !canManageClassroomSubject(authUser, target, existingAsg.subjectId) ||
        (nextSubjectId !== undefined && !canManageClassroomSubject(authUser, target, nextSubjectId))
      ) {
        res.status(403).json({ error: 'Không có quyền cập nhật bài tập của lớp hoặc môn học này.' });
        return;
      }
      const assignmentFields = ['attachments', 'rubricCriteria', 'title', 'description', 'subjectId', 'questionIds', 'dueDate', 'durationMinutes', 'chapterNumber', 'deliveryMode', 'allowLateSubmission', 'strictAntiCheat', 'allowFormulaSheet', 'matrixConfig', 'isPublished', 'lastReminderSentAt'];
      if (Object.keys(rawUpdates).some(key => !assignmentFields.includes(key)) || Object.values(rawUpdates).some(value => Array.isArray(value) && value.length > 200) || (rawUpdates.questionIds !== undefined && (!Array.isArray(rawUpdates.questionIds) || rawUpdates.questionIds.some((id: unknown) => typeof id !== 'string' || id.length > 200))) || JSON.stringify(rawUpdates).length > 1000000) {
        res.status(400).json({ error: 'Trường cập nhật hoặc kích thước danh sách không hợp lệ.' }); return;
      }
      const objectLists: [string, string[]][] = [
        ['attachments', ['id', 'fileName', 'fileType', 'fileSizeKb', 'previewContentOrDataUrl', 'uploadedAt']],
        ['rubricCriteria', ['id', 'criterionTitle', 'maxPoints']],
      ];
      if (objectLists.some(([key, fields]) => rawUpdates[key] !== undefined &&
          (!Array.isArray(rawUpdates[key]) || rawUpdates[key].length > 30 || rawUpdates[key].some((item: unknown) =>
            !item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some(field => !fields.includes(field)))))) {
        res.status(400).json({ error: 'Tệp đính kèm hoặc tiêu chí chấm không hợp lệ.' }); return;
      }
      const updates = rawUpdates as Partial<typeof existingAsg>;
      if (!validateAssignmentQuestions((req as AuthenticatedRequest).authUser!, [{ ...existingAsg, ...updates }])) {
        res.status(403).json({ error: 'Không có quyền sử dụng câu hỏi trong bài tập này.' });
        return;
      }
      const nextAssignments = target.assignments.map((a) =>
        a.id === existingAsg.id ? { ...a, ...updates, id: existingAsg.id, classroomId: target.id } : a
      );
      const updated = serverVault.upsertClassroom({ ...target, assignments: nextAssignments });
      void runtimeBus.del(`exam:template:${existingAsg.id}`);
      res.json({
        success: true,
        assignment: updated.assignments.find((a) => a.id === existingAsg.id),
      });
    }
  );

  app.post('/api/admin/users/import-csv', requireRole('SUPER_ADMIN'), (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const outcome = serverVault.bulkImportUsersCsv(csvText, authUser.email);
    res.json({ success: true, ...outcome });
  });

  app.delete('/api/db/classrooms/:id', requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const payload = (req as AuthenticatedRequest).sessionPayload;
    const target = serverVault.getClassrooms().find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy lớp học.' });
      return;
    }
    if (target.isArchived && payload?.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' });
      return;
    }
    if (!isClassroomHomeroomOwner(authUser, target)) {
      res.status(403).json({ error: 'Không có quyền xóa lớp học này.' });
      return;
    }
    serverVault.deleteClassroom(target.id);
    res.json({ success: true });
  });

  app.post(
    '/api/db/classrooms/:id/students/:studentId/reset-password',
    requireRole('TEACHER', 'SUPER_ADMIN'),
    (req, res) => {
      const authUser = (req as AuthenticatedRequest).authUser!;
      const cls = serverVault.getClassrooms().find((c) => c.id === req.params.id);
      if (cls?.isArchived) {
        res.status(403).json({ error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' });
        return;
      }
      if (
        authUser.role !== 'SUPER_ADMIN' &&
        examSessionStore.hasActiveSessionForUser(req.params.studentId)
      ) {
        res.status(409).json({
          error: 'Học sinh đang làm bài thi trực tuyến, không thể đặt lại mật khẩu lúc này.',
        });
        return;
      }
      const tempPassword =
        typeof req.body?.tempPassword === 'string' ? req.body.tempPassword : undefined;
      const outcome = serverVault.teacherResetStudentPassword(
        authUser,
        req.params.id,
        req.params.studentId,
        tempPassword
      );
      if (!outcome.ok) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({
        success: true,
        temporaryPassword: outcome.temporaryPassword,
        username: outcome.username,
      });
    }
  );

  app.post(
    '/api/db/classrooms/:id/students/:studentId/student-code',
    requireRole('TEACHER', 'SUPER_ADMIN'),
    (req, res) => {
      const authUser = (req as AuthenticatedRequest).authUser!;
      const rawCode =
        typeof req.body?.schoolStudentCode === 'string' ? req.body.schoolStudentCode : undefined;
      const outcome = serverVault.teacherAssignStudentCode(
        authUser,
        req.params.id,
        req.params.studentId,
        rawCode
      );
      if (!outcome.ok) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({
        success: true,
        schoolStudentCode: outcome.schoolStudentCode,
        friendCode: outcome.friendCode,
        studentUserId: outcome.studentUserId,
        username: outcome.username,
      });
    }
  );

  app.post(
    '/api/db/classrooms/:id/students/bulk-student-codes',
    requireRole('TEACHER', 'SUPER_ADMIN'),
    (req, res) => {
      const authUser = (req as AuthenticatedRequest).authUser!;
      const outcome = serverVault.teacherBulkAssignMissingStudentCodes(authUser, req.params.id);
      if (!outcome.ok) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({ success: true, updated: outcome.updated });
    }
  );

  app.post('/api/db/submissions', requireAuth, (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const { classroomId, assignmentId, submission } = req.body as {
      classroomId?: string;
      assignmentId?: string;
      submission?: StudentHomeworkSubmission;
    };
    if (!classroomId || !assignmentId || !submission) {
      res.status(400).json({ error: 'Thiếu classroomId, assignmentId hoặc submission.' });
      return;
    }
    if (authUser.role !== 'SUPER_ADMIN' && submission.studentUserId && submission.studentUserId !== authUser.id) {
      res.status(403).json({ error: 'Không có quyền nộp bài thay cho học sinh khác.' });
      return;
    }

    const target = serverVault.getClassrooms().find((c) => c.id === classroomId);
    if (!target) {
      res.status(404).json({ error: `Không tìm thấy lớp học ${classroomId}.` });
      return;
    }
    if (target.isArchived) {
      res.status(403).json({ error: 'Lớp học thuộc năm học cũ đã đóng lưu trữ chỉ đọc.' });
      return;
    }

    let safeSubmission: StudentHomeworkSubmission;
    if (authUser.role === 'SUPER_ADMIN') {
      safeSubmission = {
        ...submission,
        id: submission.id || `sub_${crypto.randomBytes(8).toString('hex')}`,
      };
    } else {
      const cls = target;
      const asg = (cls.assignments || []).find((a) => a.id === assignmentId);
      if (!asg) {
        res.status(404).json({ error: `Không tìm thấy bài tập ${assignmentId}.` });
        return;
      }
      if (!asg.isPublished) {
        res.status(403).json({ error: 'Bài tập này chưa được công bố.' });
        return;
      }
      const isEnrolled = (cls.students || []).some((st) => st.userId === authUser.id);
      if (!isEnrolled) {
        res.status(403).json({ error: 'Bạn chưa là thành viên của lớp học này nên không thể nộp bài.' });
        return;
      }

      const tabSwitchCount = Math.max(
        0,
        Math.min(100, Math.round(Number(submission.tabSwitchCount || 0) || 0))
      );
      const timeSpentSeconds = Math.max(
        0,
        Math.min(86400, Math.round(Number(submission.timeSpentSeconds || 0) || 0))
      );
      const dueMs = asg.dueDate ? Date.parse(asg.dueDate) : NaN;
      const isLate = Number.isFinite(dueMs) && Date.now() > dueMs;
      if (isLate && asg.allowLateSubmission === false) {
        res.status(403).json({
          error: 'Bài tập đã quá hạn và giáo viên không cho phép nộp muộn.',
        });
        return;
      }

      safeSubmission = {
        id: `sub_${crypto.randomBytes(8).toString('hex')}`,
        assignmentId,
        classroomId,
        studentUserId: authUser.id,
        studentFullName: authUser.fullName,
        studentEmail: authUser.email,
        submittedAt: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
        isLate,
        seedSignatureUsed:
          typeof submission.seedSignatureUsed === 'string'
            ? submission.seedSignatureUsed.slice(0, 80)
            : '',
        autoGradedScore10: 0,
        writtenWorkLatexOrText:
          typeof submission.writtenWorkLatexOrText === 'string'
            ? submission.writtenWorkLatexOrText.slice(0, 20000)
            : undefined,
        pythonCodeSubmitted:
          typeof submission.pythonCodeSubmitted === 'string'
            ? submission.pythonCodeSubmitted.slice(0, 20000)
            : undefined,
        tabSwitchCount,
        timeSpentSeconds,
        integrityStatus: tabSwitchCount >= 3 ? 'FLAGGED' : 'CLEAN',
        gradingStatus: 'PENDING_TEACHER_REVIEW',
        finalScoreScale10: 0,
        xpBonusAwarded: 0,
      };
    }

    const outcome = serverVault.addHomeworkSubmission(classroomId, assignmentId, safeSubmission);
    if (!outcome.success) {
      res.status(404).json({ error: outcome.error });
      return;
    }
    res.json({ success: true, submission: outcome.submission });
  });

  app.patch('/api/db/submissions/:id/grade', requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const payload = (req as AuthenticatedRequest).sessionPayload;
    const submissionId = req.params.id;
    const body = req.body as {
      classroomId?: string;
      assignmentId?: string;
      finalScoreScale10?: number;
      rubricScores?: Record<string, number>;
      teacherFeedbackComment?: string;
      xpBonusAwarded?: number;
      gradingStatus?: StudentHomeworkSubmission['gradingStatus'];
      integrityStatus?: StudentHomeworkSubmission['integrityStatus'];
    };
    if (body.finalScoreScale10 === undefined) {
      res.status(400).json({ error: 'Thiếu điểm chấm finalScoreScale10.' });
      return;
    }
    const auth = authorizeSubmissionGrading(
      payload,
      serverVault.getUsers(),
      serverVault.getClassrooms(),
      body.classroomId,
      body.assignmentId
    );
    if (!auth.allowed) {
      res.status(403).json({ error: auth.error || 'Forbidden' });
      return;
    }
    const outcome = serverVault.gradeHomeworkSubmission(submissionId, {
      classroomId: body.classroomId,
      assignmentId: body.assignmentId,
      finalScoreScale10: body.finalScoreScale10,
      rubricScores: body.rubricScores,
      teacherFeedbackComment: String(body.teacherFeedbackComment || ''),
      xpBonusAwarded: body.xpBonusAwarded === undefined ? 0 : body.xpBonusAwarded,
      gradingStatus: body.gradingStatus,
      integrityStatus: body.integrityStatus,
    });
    if (!outcome.success) {
      res.status(404).json({ error: outcome.error });
      return;
    }
    res.json({ success: true, submission: outcome.submission });
  });

  app.post('/api/db/questions/sync', requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const payload = (req as AuthenticatedRequest).sessionPayload;
    const incoming = Array.isArray(req.body?.questions)
      ? (req.body.questions as Question[])
      : req.body?.question
      ? [req.body.question as Question]
      : [];
    const auth = authorizeQuestionMutation(
      payload,
      serverVault.getUsers(),
      serverVault.getMergedQuestions(),
      incoming
    );
    if (!auth.allowed) {
      res.status(403).json({ error: auth.error || 'Forbidden' });
      return;
    }
    const customQuestions = serverVault.syncCustomQuestions(incoming);
    res.json({ success: true, count: customQuestions.length, customQuestions });
  });

  app.delete('/api/db/questions/:id', requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const payload = (req as AuthenticatedRequest).sessionPayload;
    const existing = serverVault.getCustomQuestions().find((q) => q.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy câu hỏi cần xóa.' });
      return;
    }
    const auth = authorizeQuestionMutation(
      payload,
      serverVault.getUsers(),
      [existing],
      [existing]
    );
    if (!auth.allowed) {
      res.status(403).json({ error: auth.error || 'Forbidden' });
      return;
    }
    serverVault.deleteCustomQuestion(existing.id);
    res.json({ success: true });
  });

  // Authenticated community feedback & appeals submission persistence
  app.post('/api/db/feedback', requireAuth, (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const rawItem = (req.body?.item ?? req.body) as Partial<FeedbackItem> | undefined;
    if (!rawItem || typeof rawItem.title !== 'string' || typeof rawItem.content !== 'string' || !rawItem.title.trim() || !rawItem.content.trim() || rawItem.title.length > 200 || rawItem.content.length > 10000) {
      res.status(400).json({ error: 'Thiếu dữ liệu góp ý hợp lệ.' });
      return;
    }
    if ((rawItem.category !== undefined && !['CURRICULUM_CONTENT', 'FAIRPLAY_ANTICHEAT', 'UI_UX_UIVERSE', 'FEATURE_REQUEST', 'BUG_REPORT'].includes(rawItem.category)) ||
        (rawItem.moodTag !== undefined && !['MIND_BLOWN', 'HAPPY', 'NEUTRAL', 'CONFUSED', 'FRUSTRATED'].includes(rawItem.moodTag)) ||
        (rawItem.rating !== undefined && ![1, 2, 3, 4, 5].includes(rawItem.rating)) ||
        (rawItem.subjectId !== undefined && (typeof rawItem.subjectId !== 'string' || rawItem.subjectId.length > 100))) {
      res.status(400).json({ error: 'Dữ liệu đánh giá không hợp lệ.' }); return;
    }
    const nowUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const fullItem: FeedbackItem = {
      id: `fb_${crypto.randomUUID()}`,
      authorId: authUser.id,
      authorName: authUser.fullName,
      authorClass: authUser.className,
      authorSchool: authUser.schoolName,
      authorElo: authUser.eloRating,
      authorTrustScore: authUser.trustScore,
      isVerifiedLearner: authUser.role === 'STUDENT',
      category: rawItem.category || 'FEATURE_REQUEST',
      subjectId: rawItem.subjectId || 'all',
      rating: rawItem.rating || 5,
      moodTag: rawItem.moodTag || 'HAPPY',
      title: rawItem.title.trim(),
      content: rawItem.content.trim(),
      attachedContext: undefined,
      upvotedByUserIds: [authUser.id],
      status: 'OPEN',
      isPinned: false,
      createdAt: nowUtc,
    };
    const persisted = serverVault.addFeedbackItem(fullItem);
    res.status(201).json({ success: true, item: persisted });
  });

  app.post('/api/db/feedback/:id/upvote', requireAuth, (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const updated = serverVault.toggleFeedbackUpvote(req.params.id, authUser.id);
    if (!updated) {
      res.status(404).json({ error: 'Không tìm thấy góp ý.' });
      return;
    }
    res.json({ success: true, item: updated });
  });

  app.post('/api/db/appeals', requireAuth, (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const rawAppeal = (req.body?.appeal ?? req.body) as Partial<FairnessAppeal> | undefined;
    if (!rawAppeal || typeof rawAppeal.studentReason !== 'string' || !rawAppeal.studentReason.trim() || rawAppeal.studentReason.length > 10000) {
      res.status(400).json({ error: 'Thiếu nội dung đơn khiếu nại.' });
      return;
    }
    if ((rawAppeal.appealType !== undefined && !['QUESTION_ERROR', 'FALSE_POSITIVE_ANTICHEAT', 'NETWORK_DISCONNECT'].includes(rawAppeal.appealType)) ||
        [rawAppeal.attemptId, rawAppeal.questionId].some(value => value !== undefined && (typeof value !== 'string' || value.length > 200))) {
      res.status(400).json({ error: 'Dữ liệu khiếu nại không hợp lệ.' }); return;
    }
    const created = serverVault.submitAppeal({
      id: `app_${crypto.randomUUID()}`,
      userId: authUser.id,
      userFullName: authUser.fullName,
      userEmail: authUser.email,
      attemptId: rawAppeal.attemptId,
      questionId: rawAppeal.questionId,
      appealType: rawAppeal.appealType || 'FALSE_POSITIVE_ANTICHEAT',
      studentReason: rawAppeal.studentReason.trim(),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ success: true, appeal: created });
  });

  // ============================================================================
  // 3. CROSS-DEVICE REAL-TIME 1V1 ARENA ROOM APIs (REST + WS BROADCAST)
  // ============================================================================
  app.post('/api/duel/rooms', (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const settings = serverVault.getSystemSettings();
    if (settings.maintenanceMode && authUser.role !== 'SUPER_ADMIN') {
      res.status(503).json({ error: settings.maintenanceMessage });
      return;
    }
    const body = req.body as {
      hostUserId?: string;
      hostName?: string;
      hostElo?: number;
      subjectId?: string;
      preferredPin?: string;
    };
    if (!body?.subjectId) {
      res.status(400).json({ error: 'Thiếu subjectId.' });
      return;
    }
    const isAdmin = authUser.role === 'SUPER_ADMIN';
    const room = duelRoomManager.createRoom({
      hostUserId: isAdmin && body.hostUserId ? body.hostUserId : authUser.id,
      hostName: isAdmin && body.hostName ? body.hostName : authUser.fullName,
      hostElo: isAdmin && body.hostElo !== undefined ? body.hostElo : authUser.eloRating,
      subjectId: body.subjectId,
      preferredPin: body.preferredPin,
    });
    broadcastDuelRoom(room);
    res.json({ success: true, room, serverTime: Date.now() });
  });

  app.get('/api/duel/rooms/:pin', async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const room = await resolveDuelRoom(req.params.pin);
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng đấu hoặc phòng đã hết hạn.' });
      return;
    }
    if (
      authUser.role !== 'SUPER_ADMIN' &&
      room.hostUserId !== authUser.id &&
      room.guestUserId !== authUser.id
    ) {
      res.status(403).json({ error: 'Bạn không phải người chơi trong phòng đấu này.' });
      return;
    }
    res.json({ success: true, room, serverTime: Date.now() });
  });

  app.post('/api/duel/rooms/:pin/join', async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const settings = serverVault.getSystemSettings();
    if (settings.maintenanceMode && authUser.role !== 'SUPER_ADMIN') {
      res.status(503).json({ error: settings.maintenanceMessage });
      return;
    }
    await resolveDuelRoom(req.params.pin);
    const body = (req.body || {}) as {
      guestUserId?: string;
      guestName?: string;
      guestElo?: number;
    };
    if (
      body.guestUserId &&
      body.guestUserId !== authUser.id &&
      body.guestUserId !== `${authUser.id}_guest` &&
      authUser.role !== 'SUPER_ADMIN'
    ) {
      res.status(403).json({ error: 'Không có quyền tham gia phòng đấu thay cho người chơi khác.' });
      return;
    }
    const isAdmin = authUser.role === 'SUPER_ADMIN';
    const outcome = duelRoomManager.joinRoom({
      pin: req.params.pin,
      guestUserId: isAdmin && body.guestUserId ? body.guestUserId : authUser.id,
      guestName: isAdmin && body.guestName ? body.guestName : authUser.fullName,
      guestElo: isAdmin && body.guestElo !== undefined ? body.guestElo : authUser.eloRating,
    });
    if (!outcome.success || !outcome.room) {
      res.status(400).json({ success: false, error: outcome.error });
      return;
    }
    broadcastDuelRoom(outcome.room);
    res.json({ success: true, room: outcome.room, serverTime: Date.now() });
  });

  app.post('/api/duel/rooms/:pin/start', async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const existingRoom = await resolveDuelRoom(req.params.pin);
    if (!existingRoom) {
      res.status(404).json({ success: false, error: `Không tìm thấy phòng PIN ${req.params.pin}.` });
      return;
    }
    if (authUser.role !== 'SUPER_ADMIN' && existingRoom.hostUserId !== authUser.id) {
      res.status(403).json({ success: false, error: 'Chỉ chủ phòng hoặc Quản trị viên mới được bắt đầu trận đấu.' });
      return;
    }
    const outcome = duelRoomManager.startMatch(req.params.pin);
    if (!outcome.success || !outcome.room) {
      res.status(404).json({ success: false, error: outcome.error });
      return;
    }
    broadcastDuelRoom(outcome.room);
    res.json({ success: true, room: outcome.room, serverTime: Date.now() });
  });

  app.post('/api/duel/rooms/:pin/progress', async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const existingRoom = await resolveDuelRoom(req.params.pin);
    if (!existingRoom) {
      res.status(404).json({ success: false, error: `Không tìm thấy phòng PIN ${req.params.pin}.` });
      return;
    }
    const body = (req.body || {}) as {
      role?: 'HOST' | 'GUEST';
      score?: number;
      questionIndex?: number;
      lockedRound?: number;
      finished?: boolean;
    };
    let resolvedRole: 'HOST' | 'GUEST' | null = null;
    if (existingRoom.hostUserId === authUser.id) {
      resolvedRole = 'HOST';
    } else if (existingRoom.guestUserId === authUser.id) {
      resolvedRole = 'GUEST';
    } else if (authUser.role === 'SUPER_ADMIN' && (body.role === 'HOST' || body.role === 'GUEST')) {
      resolvedRole = body.role;
    }
    if (!resolvedRole) {
      res.status(403).json({ error: 'Bạn không phải người chơi trong phòng đấu này.' });
      return;
    }
    if (body.role && authUser.role !== 'SUPER_ADMIN' && body.role !== resolvedRole) {
      res.status(403).json({ error: 'Không có quyền cập nhật điểm cho vai trò đối thủ.' });
      return;
    }
    const score = Number(body.score ?? 0);
    const questionIndex = Number(body.questionIndex ?? 0);
    const lockedRound = Number(body.lockedRound ?? -1);
    if (!Number.isFinite(score) || !Number.isFinite(questionIndex) || !Number.isFinite(lockedRound)) {
      res.status(400).json({ error: 'Dữ liệu tiến trình trận đấu không hợp lệ.' });
      return;
    }
    const outcome = duelRoomManager.updateProgress(req.params.pin, resolvedRole, {
      score: Math.max(0, Math.min(10000, Math.round(score))),
      questionIndex: Math.max(0, Math.min(100, Math.round(questionIndex))),
      lockedRound: Math.max(-1, Math.min(100, Math.round(lockedRound))),
      finished: Boolean(body.finished),
    });
    if (!outcome.success || !outcome.room) {
      res.status(404).json({ success: false, error: outcome.error });
      return;
    }
    broadcastDuelRoom(outcome.room);
    res.json({ success: true, room: outcome.room, serverTime: Date.now() });
  });

  app.delete('/api/duel/rooms/:pin', async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const room = await resolveDuelRoom(req.params.pin);
    if (room && authUser.role !== 'SUPER_ADMIN' && room.hostUserId !== authUser.id) {
      res.status(403).json({ error: 'Chỉ chủ phòng hoặc Quản trị viên mới được xóa phòng đấu.' });
      return;
    }
    duelRoomManager.removeRoom(req.params.pin);
    const cleanPin = sanitizeDuelPin(req.params.pin);
    if (cleanPin) void runtimeBus.del(`duel:room:${cleanPin}`);
    res.json({ success: true });
  });

  app.post('/api/duel/rooms/:pin/complete', async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    await resolveDuelRoom(req.params.pin);
    const claim = duelRoomManager.claimEloSettlement(req.params.pin, authUser.id);
    if (!claim.allowed || !claim.room) {
      res.status(400).json({ success: false, error: claim.error || 'Không thể ghi nhận kết quả.' });
      return;
    }
    const room = claim.room;
    const isHost = room.hostUserId === authUser.id;
    const myScore = isHost ? room.hostScore : room.guestScore;
    const oppScore = isHost ? room.guestScore : room.hostScore;
    const opponentName = isHost ? room.guestName || 'Đối thủ' : room.hostName;
    const opponentElo = isHost ? room.guestElo || 1200 : room.hostElo || 1200;

    const { updatedUser, eloDelta, xpEarned } = applyArenaMatchResultToUser(authUser, {
      playerScore: myScore,
      opponentScore: oppScore,
      opponentName,
      opponentElo,
      subjectId: room.subjectId,
    });
    serverVault.syncUsers([updatedUser]);
    const cleanPin = sanitizeDuelPin(req.params.pin);
    if (cleanPin) {
      void runtimeBus.setJson(`duel:room:${cleanPin}`, room, 3600);
    }
    const { password: _pw, ...safeUser } = updatedUser;
    res.json({
      success: true,
      eloDelta,
      xpEarned,
      newElo: updatedUser.eloRating,
      user: safeUser,
    });
  });

  // ============================================================================
  // 4. GEMINI SOCRATIC & SANITY-CHECK ENDPOINTS
  // ============================================================================
  app.post('/api/gemini/socratic', async (req, res) => {
    const startedAt = Date.now();
    const authUser = (req as AuthenticatedRequest).authUser;
    const payload = req.body as SocraticRequestPayload;
    const stepNumber: 1 | 2 | 3 =
      payload?.stepNumber === 2 ? 2 : payload?.stepNumber === 3 ? 3 : 1;
    const safePayload: SocraticRequestPayload = {
      questionContent: String(payload?.questionContent || ''),
      subjectName: String(payload?.subjectName || 'Cấp 3 (THPT)'),
      studentAnswer: String(payload?.studentAnswer || ''),
      stepNumber,
    };

    if (authUser) {
      const rl = await runtimeBus.checkRateLimit(`ratelimit:ai:socratic:${authUser.id}`, 25, 600);
      if (!rl.allowed) {
        res.json({
          text: generateFallbackSocraticStep(safePayload),
          mode: 'fallback',
          rateLimited: true,
        });
        return;
      }
    }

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

      const liveText = (response.text || '').trim();
      if (!liveText) {
        res.json({
          text: generateFallbackSocraticStep(safePayload),
          mode: 'fallback',
        });
        return;
      }

      res.json({
        text: liveText,
        mode: 'live',
        latencyMs: Date.now() - startedAt,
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

  app.post('/api/gemini/sanity-check', requireRole('TEACHER', 'SUPER_ADMIN'), async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const body = req.body as SanityCheckRequestPayload;
    const safePayload: SanityCheckRequestPayload = {
      renderedQuestionText: String(body?.renderedQuestionText || ''),
      calculatedAnswer: body?.calculatedAnswer ?? '',
      subjectName: String(body?.subjectName || 'THPT'),
    };

    const fallback = localSanityCheckFallback(safePayload);
    const rl = await runtimeBus.checkRateLimit(`ratelimit:ai:sanity:${authUser.id}`, 60, 600);
    if (!rl.allowed || !aiClient || !fallback.passed) {
      res.json({
        ...fallback,
        mode: 'fallback',
        ...(!rl.allowed ? { rateLimited: true } : {}),
      });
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
        mode: 'live',
        scoreScale10: Number(parsed.scoreScale10 ?? 8.5),
        unrealisticDataWarning: parsed.unrealisticDataWarning || undefined,
        wordingSuggestion: parsed.wordingSuggestion || undefined,
        quickSummary: parsed.quickSummary || 'Đã kiểm định bằng Gemini AI.',
      });
    } catch (err) {
      console.warn(
        '[Gemini Sanity-Check] Fallback activated:',
        err instanceof Error ? err.message : String(err)
      );
      res.json({ ...fallback, mode: 'fallback' });
    }
  });

  // Teacher AI / Deterministic Question Extractor (returns drafts for Preview & Edit + Sanity Check)
  app.post(
    '/api/gemini/extract-questions',
    requireRole('TEACHER', 'SUPER_ADMIN'),
    async (req, res) => {
      const authUser = (req as AuthenticatedRequest).authUser!;
      const rl = await runtimeBus.checkRateLimit(`ratelimit:ai:teacher:${authUser.id}`, 15, 3600);
      if (!rl.allowed) {
        res.status(429).json({
          error: `Đã đạt giới hạn trích xuất AI (15 lượt/giờ). Vui lòng thử lại sau ${rl.retryAfterSeconds}s.`,
        });
        return;
      }

      const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
      const subjectId = typeof req.body?.subjectId === 'string' ? req.body.subjectId : 'math10';
      if (!rawText) {
        res.status(400).json({ error: 'Vui lòng dán nội dung câu hỏi hoặc văn bản đề thi.' });
        return;
      }

      // Deterministic block parser fallback when GEMINI_API_KEY is absent or unreachable
      const parseFallbackDrafts = (text: string) => {
        const blocks = text
          .split(/\n\s*(?=(?:Câu\s*\d+|Bài\s*\d+|\d+[\.\)]))/i)
          .map((b) => b.trim())
          .filter(Boolean);
        return blocks.slice(0, 25).map((block, idx) => {
          const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          const stem = lines[0]?.replace(/^(?:Câu|Bài)?\s*\d+[\.\):]?\s*/i, '') || block;
          const optLines = lines.slice(1).filter((l) => /^(\*)?[A-D][\.\)]/i.test(l));
          const hasStar = optLines.some((l) => l.startsWith('*'));
          const staticOptions =
            optLines.length >= 2
              ? optLines.slice(0, 4).map((l, oIdx) => {
                  const isCorrect = hasStar ? l.startsWith('*') : oIdx === 0;
                  const clean = l.replace(/^(\*)?[A-D][\.\)]\s*/i, '').trim();
                  return {
                    id: ['a', 'b', 'c', 'd'][oIdx] || `o${oIdx}`,
                    text: clean,
                    isCorrect,
                  };
                })
              : [
                  { id: 'a', text: 'Đáp án A', isCorrect: true },
                  { id: 'b', text: 'Đáp án B', isCorrect: false },
                  { id: 'c', text: 'Đáp án C', isCorrect: false },
                  { id: 'd', text: 'Đáp án D', isCorrect: false },
                ];
          const sanity = localSanityCheckFallback({
            renderedQuestionText: stem,
            calculatedAnswer: staticOptions.find((o) => o.isCorrect)?.text || 'A',
            subjectName: subjectId,
          });
          return {
            tempId: `draft_${Date.now()}_${idx + 1}`,
            subjectId,
            questionType: 'MULTIPLE_CHOICE',
            difficultyTier: 2,
            topicName: 'Câu hỏi trích xuất (cục bộ)',
            contentTemplate: stem,
            staticOptions,
            explanationText: 'Lời giải chi tiết do giáo viên biên tập.',
            sanityCheck: sanity,
          };
        });
      };

      if (!aiClient) {
        res.json({ drafts: req.body?.intent === 'generate' ? [] : parseFallbackDrafts(rawText), mode: 'fallback', warning: 'AI chưa sẵn sàng; bản trích xuất cần giáo viên kiểm tra đáp án.' });
        return;
      }

      try {
        const looksLikeTopicPrompt = req.body?.intent === 'generate' ||
          (req.body?.intent !== 'extract' && rawText.length < 220 && !/\n.*[A-D][\.\)]/i.test(rawText));
        const promptBody = looksLikeTopicPrompt
          ? `Hãy soạn 3 đến 5 câu hỏi trắc nghiệm chuẩn GDPT 2018 (công thức bọc trong $...$) cho môn ${subjectId} dựa trên yêu cầu/chủ đề: "${rawText}". Trả về JSON array gồm các object có contentTemplate, questionType ("MULTIPLE_CHOICE" | "SHORT_ANSWER"), difficultyTier (1-4), topicName, staticOptions ([{id,text,isCorrect}]), correctShortAnswer, explanationText.`
          : `Trích xuất danh sách câu hỏi trắc nghiệm chuẩn GDPT 2018 (công thức bọc trong $...$) cho môn ${subjectId} từ văn bản sau thành JSON array (mỗi item gồm contentTemplate, questionType, difficultyTier, topicName, staticOptions, correctShortAnswer, explanationText):\n\n${rawText.slice(0, 12000)}`;
        const response = await generateWithModelFallback(aiClient, {
          contents: promptBody,
          responseSchema: { type: 'ARRAY', items: { type: 'OBJECT', required: ['contentTemplate', 'questionType', 'difficultyTier', 'topicName', 'explanationText'], properties: { contentTemplate: { type: 'STRING' }, questionType: { type: 'STRING', enum: ['MULTIPLE_CHOICE', 'SHORT_ANSWER'] }, difficultyTier: { type: 'INTEGER' }, topicName: { type: 'STRING' }, explanationText: { type: 'STRING' }, correctShortAnswer: { type: 'NUMBER' }, staticOptions: { type: 'ARRAY', items: { type: 'OBJECT', required: ['id', 'text', 'isCorrect'], properties: { id: { type: 'STRING' }, text: { type: 'STRING' }, isCorrect: { type: 'BOOLEAN' } } } } } } },
          responseMimeType: 'application/json',
          temperature: 0.2,
          maxOutputTokens: 2000,
        });
        const parsed = JSON.parse(response.text || '[]');
        if (!Array.isArray(parsed) || parsed.length === 0) {
          res.json({ drafts: parseFallbackDrafts(rawText), mode: 'fallback' });
          return;
        }
        const drafts = parsed.slice(0, 25).map((item: any, idx: number) => {
          const contentTemplate = String(item.contentTemplate || item.question || '').trim();
          const sanity = localSanityCheckFallback({
            renderedQuestionText: contentTemplate,
            calculatedAnswer: item.correctShortAnswer ?? 'A',
            subjectName: subjectId,
          });
          return {
            tempId: `draft_ai_${Date.now()}_${idx + 1}`,
            subjectId,
            questionType: item.questionType || 'MULTIPLE_CHOICE',
            difficultyTier: [1, 2, 3, 4].includes(Number(item.difficultyTier))
              ? Number(item.difficultyTier)
              : 2,
            topicName: String(item.topicName || 'Chuyên đề trích xuất AI'),
            contentTemplate,
            staticOptions: Array.isArray(item.staticOptions) ? item.staticOptions : undefined,
            correctShortAnswer: item.correctShortAnswer,
            explanationText: String(item.explanationText || ''),
            sanityCheck: sanity,
          };
        });
        res.json({ drafts, mode: 'live' });
      } catch (err) {
        console.warn('[Gemini Extract] Fallback activated:', err instanceof Error ? err.message : String(err));
        res.json({
          drafts: parseFallbackDrafts(rawText),
          mode: 'fallback',
          warning: 'Gemini AI tạm thời không phản hồi; đã chuyển sang bộ phân tích cục bộ.',
        });
      }
    }
  );

  // Student Post-Exam Mistake Explanation with 2-Tier Cache (Redis + PostgreSQL) & Per-User Rate Limit
  app.post('/api/gemini/explain-mistake', requireAuth, async (req, res) => {
    const startedAt = Date.now();
    const authUser = (req as AuthenticatedRequest).authUser!;
    const questionId = String(req.body?.questionId || '').trim();
    const instanceId = String(req.body?.instanceId || '').trim();
    const selectedOption = String(req.body?.selectedOption || 'BO_TRONG')
      .trim()
      .slice(0, 120);
    const selectedOptionText = String(req.body?.selectedOptionText || '').trim();
    const renderedQuestionText = String(
      req.body?.renderedQuestionText ?? req.body?.questionContent ?? ''
    ).trim();
    const correctAnswer = String(req.body?.correctAnswer || '').trim();
    const staticExplanation = String(req.body?.staticExplanation || '').trim();
    const subjectName = String(req.body?.subjectName || 'THPT').trim();

    if (!questionId || !renderedQuestionText) {
      res.status(400).json({ error: 'Thiếu questionId hoặc nội dung câu hỏi.' });
      return;
    }

    const variantHash = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          renderedQuestionText,
          selectedOption,
          selectedOptionText,
          correctAnswer,
          instanceId: instanceId || undefined,
        })
      )
      .digest('hex')
      .slice(0, 16);

    const cacheMode: 'live' | 'fallback' = aiClient ? 'live' : 'fallback';
    const redisKey = `ai:explain:${questionId}:${variantHash}:${cacheMode}:${selectedOption}`;
    const dbQuestionKey = `${questionId}#${variantHash}#${cacheMode}`;

    // 1. Check L1 Redis cache (<1ms) — live and fallback buckets stay strictly isolated
    const cachedRedis = await runtimeBus.getJson<string>(redisKey);
    if (cachedRedis) {
      res.json({ explanation: cachedRedis, cached: true, layer: 'redis', mode: cacheMode });
      return;
    }

    // 2. Check L2 PostgreSQL / StorageAdapter durable cache
    const cachedDb = await storageAdapter.getExplanationCache(dbQuestionKey, selectedOption);
    if (cachedDb) {
      await runtimeBus.setJson(redisKey, cachedDb, aiClient ? 30 * 86400 : 120);
      res.json({ explanation: cachedDb, cached: true, layer: 'database', mode: cacheMode });
      return;
    }

    const buildSafeFallback = () =>
      `💡 **Phân tích lỗi sai:** Em đã chọn **${selectedOption}**, trong khi đáp án đúng là **${correctAnswer || 'theo lời giải chuẩn'}**.\n\n` +
      (staticExplanation
        ? `📘 **Hướng dẫn chuẩn:** ${staticExplanation}`
        : `Hãy đối chiếu lại điều kiện xác định và dấu của biểu thức trước khi kết luận đáp án nhé!`);

    // 3. Enforce per-student rate limit (8 AI calls per 10 minutes)
    const rl = await runtimeBus.checkRateLimit(`ratelimit:ai:student:${authUser.id}`, 8, 600);
    if (!rl.allowed) {
      res.json({
        explanation: buildSafeFallback(),
        cached: false,
        mode: 'fallback',
        rateLimited: true,
      });
      return;
    }

    if (!aiClient) {
      const fallbackText = buildSafeFallback();
      // Keep short-TTL fallback entry strictly inside the isolated :fallback: bucket (never live cache)
      await storageAdapter.setExplanationCache(
        dbQuestionKey,
        selectedOption,
        fallbackText,
        'static-fallback'
      );
      await runtimeBus.setJson(redisKey, fallbackText, 120);
      res.json({
        explanation: fallbackText,
        cached: false,
        mode: 'fallback',
      });
      return;
    }

    try {
      const response = await generateWithModelFallback(aiClient, {
        contents: `Môn ${subjectName}. Câu hỏi: ${renderedQuestionText}\nHọc sinh chọn sai: "${selectedOption}"${selectedOptionText ? ` (${selectedOptionText})` : ''}. Đáp án đúng: "${correctAnswer}". Lời giải gốc: "${staticExplanation}".\nHãy giải thích ngắn gọn (3-4 câu, dùng LaTeX $...$) vì sao học sinh dễ nhầm sang "${selectedOption}" và cách sửa nhanh để ra "${correctAnswer}".`,
        temperature: 0.25,
        maxOutputTokens: 320,
      });
      const text = (response.text || '').trim();
      if (!text) {
        res.json({ explanation: buildSafeFallback(), cached: false, mode: 'fallback' });
        return;
      }
      await storageAdapter.setExplanationCache(dbQuestionKey, selectedOption, text, GEMINI_MODEL);
      await runtimeBus.setJson(redisKey, text, 30 * 86400);
      res.json({ explanation: text, cached: false, mode: 'live', latencyMs: Date.now() - startedAt });
    } catch {
      res.json({ explanation: buildSafeFallback(), cached: false, mode: 'fallback' });
    }
  });

  app.use(((error, _req, res, _next) => {
    const status = error?.type === 'entity.too.large' ? 413 : error instanceof SyntaxError || error?.status === 400 ? 400 : 500;
    res.status(status).json({ error: status === 413 ? 'Nội dung yêu cầu quá lớn.' : status === 400 ? 'Dữ liệu đầu vào không hợp lệ.' : 'Không xử lý được yêu cầu.' });
  }) as express.ErrorRequestHandler);

  if (options?.attachFrontend !== false) {
    app.use('/assets/aistudio', (req, res, next) => {
      if (!/\.(png|svg|pdf|jpg|jpeg|webp)$/i.test(req.path)) {
        res.status(403).type('text/plain').send('Forbidden');
        return;
      }
      next();
    });
    mountPublicSeoRoutes(app, path.join(__dirname, process.env.NODE_ENV === 'production' ? 'dist' : 'public'));
    // Serve the standalone document directly in dev too: Vite's HTML/HMR
    // injection is unnecessary inside the sandbox and can trigger CORS errors.
    const labRoot = path.join(__dirname, process.env.NODE_ENV === 'production' ? 'dist' : 'public', 'labs', 'jetbotsim');
    app.use('/labs/jetbotsim', express.static(labRoot), (_req, res) => {
      res.status(404).type('text/plain').send('Không tìm thấy tài nguyên JetBotSim.');
    });
    if (process.env.NODE_ENV !== 'production') {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(__dirname, 'dist');
      app.use(
        '/assets',
        express.static(path.join(distPath, 'assets'), {
          maxAge: '365d',
          immutable: true,
        })
      );
      app.use(
        express.static(distPath, {
          maxAge: '1h',
          setHeaders(res, filePath) {
            if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
              res.setHeader('Cache-Control', 'no-cache');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  return {
    app,
    httpServer,
    wss,
    serverVault,
    duelRoomManager,
    examSessionStore,
    chatModule,
    storageAdapter,
    runtimeBus,
    healthMonitor,
    PORT,
  };
}

async function startServer() {
  const { httpServer, wss, serverVault, runtimeBus, storageAdapter, healthMonitor, PORT } =
    await createServerInstance({
      attachFrontend: true,
    });
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Server [${runtimeBus.workerId}] running on http://localhost:${PORT} (REST + WS /ws/duel & /ws/chat)`
    );
  });

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    healthMonitor.stop();
    console.log(`[${signal}] Draining active requests & closing connections...`);
    const forceTimer = setTimeout(() => {
      process.exit(0);
    }, 15_000);
    forceTimer.unref();

    try {
      for (const client of wss.clients) {
        try {
          client.close(1001, 'Server restarting');
        } catch {}
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      await serverVault.flushPersistence();
      await Promise.allSettled([runtimeBus.close(), storageAdapter.close()]);
    } finally {
      process.exit(0);
    }
  };

  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
}

const isDirectEntry =
  typeof process !== 'undefined' &&
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectEntry) {
  startServer();
}
