import crypto from 'crypto';
import {parseCookies,readSessionToken,secureCookie,matchesOAuthState} from './sessionHttp';
import { sanitizeUserText } from '../../server/security/httpSecurity';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import { DuelRoomManager } from './duelRoomManager';
import { ServerVault, stripAdminQueueMeta, stripUserPassword } from './serverVault';
import { isTeacherVerifiedStatus } from '../utils/fairnessEngine';
import { getClassAdmission, isActiveSuperAdmin, isVerifiedActiveTeacher } from './classAdmission';
import { getSystemOpsMetrics, type HealthMonitor } from '../../server/ops/healthMonitor';
import { isSmtpConfigured, sendSystemEmail } from '../../server/ops/mailer';
import type { RuntimeCacheAndBus } from '../../server/storage/redisRuntime';
import type {
  AuditLogEntry,
  ClassroomGrade10,
  ClassroomStaffAssignment,
  ClassroomStaffRole,
  ClientUser,
  FlashcardItem,
  LiveTournament,
  Question,
  Subject,
  User,
  UserRole,
} from '../types';
import type { SignedSessionPayload } from '../utils/securityCrypto';

function getClientIp(req: express.Request): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SESSION_COOKIE_NAME = 'uniknow_session';

function extractRequestToken(req: express.Request): string | undefined {
  return readSessionToken(req.headers);
}

function buildSessionCookieOptions(req: express.Request): express.CookieOptions {
  const isHttps = req.secure;
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: secureCookie(isHttps),
    maxAge: 10 * 60 * 60 * 1000,
  };
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  clearLegacyDomainCookie(req, res);
  res.cookie(SESSION_COOKIE_NAME, token, buildSessionCookieOptions(req));
}

function clearLegacyDomainCookie(req: express.Request, res: express.Response): void {
  if (req.hostname === 'ap.vn' || req.hostname.endsWith('.ap.vn')) {
    res.clearCookie(SESSION_COOKIE_NAME, { httpOnly: true, secure: secureCookie(req.secure), sameSite: 'lax', path: '/', domain: '.ap.vn' });
  }
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  clearLegacyDomainCookie(req, res);
  const opts = buildSessionCookieOptions(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    sameSite: opts.sameSite,
    path: opts.path,
    secure: opts.secure,
    ...(opts.domain ? { domain: opts.domain } : {}),
  });
}

export interface AuthenticatedRequest extends express.Request {
  authUser?: User;
  sessionPayload?: SignedSessionPayload;
}

export function createRequireAuthMiddleware(serverVault: ServerVault) {
  return async (req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
    const token = extractRequestToken(req);
    let check;
    try { check = await serverVault.verifyAuthTokenAsync(token); }
    catch { res.status(503).json({ error: 'Tạm thời không xác thực được phiên đăng nhập.' }); return; }
    if (!check.valid || !check.user) {
      if (check.reason === 'USER_BANNED') {
        res.status(403).json({
          error: check.user?.banReason || 'Tài khoản đã bị khóa.',
          isBanned: true,
        });
        return;
      }
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const authReq = req as AuthenticatedRequest;
    authReq.authUser = check.user;
    authReq.sessionPayload = {
      sub: check.user.id,
      email: check.user.email,
      role: check.user.role,
      deviceHash: 'server-opaque',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    next();
  };
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const authUser = (req as AuthenticatedRequest).authUser;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (authUser.isBanned) {
      res.status(403).json({ error: 'Tài khoản đang bị khóa.' });
      return;
    }
    if (!allowedRoles.includes(authUser.role)) {
      res.status(403).json({
        error: `Từ chối truy cập: yêu cầu vai trò ${allowedRoles.join(' hoặc ')}.`,
      });
      return;
    }
    if (authUser.role === 'TEACHER' && !isTeacherVerifiedStatus(authUser.teacherStatus)) {
      res.status(403).json({ error: 'Tài khoản giáo viên chưa được phê duyệt.' });
      return;
    }
    next();
  };
}

export function mountAuthAndAdminRoutes(
  app: express.Express,
  deps: {
    serverVault: ServerVault;
    duelRoomManager: DuelRoomManager;
    requireAuth: express.RequestHandler;
    runtimeBus?: RuntimeCacheAndBus;
    healthMonitor?: HealthMonitor;
    onTeacherHandover?: (fromTeacherId: string, toTeacherId: string) => void;
  }
): void {
  const { serverVault, duelRoomManager, requireAuth, runtimeBus, healthMonitor } = deps;
  const requireSuperAdmin = requireRole('SUPER_ADMIN');
  const safely = (handler: express.RequestHandler): express.RequestHandler => (req, res, next) => {
    Promise.resolve().then(() => handler(req, res, next)).catch(next);
  };
  const fallbackOtpStore = new Map<string, { otpHash: string; attempts: number; expiresAtMs: number }>();
  const googleOauthStates = new Map<string, { redirectUri: string; expiresAtMs: number }>();
  const googleExchangeCodes = new Map<
    string,
    { user: ClientUser; token: string; isNewUser: boolean; expiresAtMs: number }
  >();

  const readDotEnvOverrides = (): Record<string, string> => {
    try {
      const envPath = path.join(process.cwd(), '.env');
      if (!fs.existsSync(envPath)) return {};
      return dotenv.parse(fs.readFileSync(envPath, 'utf8'));
    } catch {
      return {};
    }
  };

  const getGoogleOAuthConfig = (req?: express.Request) => {
    const fileEnv =
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? {}
        : readDotEnvOverrides();
    const clientId = (process.env.GOOGLE_CLIENT_ID || fileEnv.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (
      process.env.GOOGLE_CLIENT_SECRET ||
      fileEnv.GOOGLE_CLIENT_SECRET ||
      ''
    ).trim();
    const configuredRedirect = (
      process.env.GOOGLE_REDIRECT_URI ||
      fileEnv.GOOGLE_REDIRECT_URI ||
      ''
    ).trim();
    const rawHost = req?.get('x-forwarded-host') || req?.get('host') || 'localhost:3000';
    const host = rawHost.split(',')[0].trim();
    const safeOrigin = host === 'ap.vn' || host === 'deeplearning.ap.vn' ? `https://${host}` : process.env.NODE_ENV !== 'production' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? `http://${host}` : 'https://deeplearning.ap.vn';
    const redirectUri = configuredRedirect || `${safeOrigin}/api/auth/google/callback`;
    return {
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      redirectUri,
    };
  };

  // ============================================================================
  // A. AUTHORITATIVE AUTHENTICATION ENDPOINTS
  // ============================================================================
  const handleLogin: express.RequestHandler = async (req, res) => {
    const { identifier, password } = (req.body || {}) as {
      identifier?: string;
      password?: string;
    };
    if (!identifier?.trim() || !password) {
      res.status(400).json({ error: 'Vui lòng nhập Email/Username và Mật khẩu.' });
      return;
    }
    const cleanId = identifier.trim().toLowerCase();
    const ip = getClientIp(req);
    if (runtimeBus) {
      const rl = await runtimeBus.checkRateLimit(`rl:login:${ip}:${cleanId}`, 8, 300);
      if (!rl.allowed) {
        res.status(429).json({
          error: `Tài khoản tạm khóa đăng nhập do thử quá nhiều lần. Vui lòng thử lại sau ${rl.retryAfterSeconds} giây.`,
          retryAfterSeconds: rl.retryAfterSeconds,
        });
        return;
      }
    }
    const outcome = await serverVault.authenticateWithPasswordAsync(identifier, password);
    if (!outcome.ok) {
      res.status(outcome.status).json({
        error: outcome.error,
        isBanned: outcome.isBanned,
        bannedUser: outcome.bannedUser,
      });
      return;
    }
    setSessionCookie(req, res, outcome.token);
    res.json({ success: true, user: { ...outcome.user, ...getClassAdmission(outcome.user, serverVault.getClassrooms()) }, ...getClassAdmission(outcome.user, serverVault.getClassrooms()), });
  };

  const handleForgotPassword: express.RequestHandler = async (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Vui lòng nhập địa chỉ email hợp lệ.' });
      return;
    }

    const ip = getClientIp(req);
    if (runtimeBus) {
      const [rlIp, rlEmail] = await Promise.all([
        runtimeBus.checkRateLimit(`rl:forgot:ip:${ip}`, 5, 900),
        runtimeBus.checkRateLimit(`rl:forgot:email:${cleanEmail}`, 5, 900),
      ]);
      if (!rlIp.allowed || !rlEmail.allowed) {
        const retryAfter = Math.max(rlIp.retryAfterSeconds, rlEmail.retryAfterSeconds);
        res.status(429).json({
          error: `Bạn đã yêu cầu mã xác thực quá nhiều lần. Vui lòng thử lại sau ${retryAfter} giây.`,
          retryAfterSeconds: retryAfter,
        });
        return;
      }
    }

    const genericMessage =
      'Nếu email tồn tại trong hệ thống, mã xác thực 6 số đã được gửi (hiệu lực 10 phút).';
    const existingUser = serverVault.findUserByEmail(cleanEmail);

    if (!existingUser || existingUser.isImmutableRoot) {
      res.json({ success: true, message: genericMessage });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    const otpRecord = { otpHash, attempts: 0, createdAt: new Date().toISOString() };

    if (runtimeBus) {
      await runtimeBus.setJson(`auth:otp:${cleanEmail}`, otpRecord, 600);
    } else {
      fallbackOtpStore.set(cleanEmail, {
        otpHash,
        attempts: 0,
        expiresAtMs: Date.now() + 600_000,
      });
    }

    await sendSystemEmail({
      to: existingUser.email,
      subject: '[UniKnow THPT] Mã xác thực khôi phục mật khẩu (6 số)',
      text: [
        `Xin chào ${existingUser.fullName},`,
        '',
        `Mã xác thực 6 số để đặt lại mật khẩu tài khoản UniKnow (${existingUser.username}) của bạn là: ${otp}`,
        'Mã có hiệu lực trong vòng 10 phút. Tuyệt đối không chia sẻ mã này cho người khác.',
        '',
        'Trân trọng,',
        'Hệ thống Học & Thi THPT UniKnow',
      ].join('\n'),
      html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e6e0d4;border-radius:12px"><h2 style="color:#1c1917;margin-top:0">Khôi phục mật khẩu UniKnow THPT</h2><p>Xin chào <strong>${escapeHtml(existingUser.fullName)}</strong>,</p><p>Mã xác thực 6 số của bạn là:</p><div style="font-size:28px;font-weight:800;letter-spacing:6px;padding:14px 20px;background:#f5f2eb;border-radius:8px;text-align:center;color:#2563eb">${otp}</div><p style="color:#57534e;font-size:13px;margin-top:16px">Mã có hiệu lực trong 10 phút. Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.</p></div>`,
    });

    res.json({
      success: true,
      message: genericMessage,
      ...(process.env.NODE_ENV !== 'production' && !isSmtpConfigured()
        ? { devOtpPreview: otp }
        : {}),
    });
  };

  const handleResetPassword: express.RequestHandler = async (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const cleanOtp = String(req.body?.otp || '').trim();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!cleanEmail || !cleanOtp || !newPassword) {
      res.status(400).json({
        error: 'Vui lòng nhập đầy đủ email, mã xác thực 6 số và mật khẩu mới.',
      });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
      return;
    }

    const ip = getClientIp(req);
    if (runtimeBus) {
      const [rlIp, rlEmail] = await Promise.all([
        runtimeBus.checkRateLimit(`rl:reset:ip:${ip}`, 30, 900),
        runtimeBus.checkRateLimit(`rl:reset:email:${cleanEmail}`, 10, 900),
      ]);
      if (!rlIp.allowed || !rlEmail.allowed) {
        const retryAfter = Math.max(rlIp.retryAfterSeconds, rlEmail.retryAfterSeconds);
        res.status(429).json({
          error: `Bạn đã thử đặt lại mật khẩu quá nhiều lần. Vui lòng thử lại sau ${retryAfter} giây.`,
          retryAfterSeconds: retryAfter,
        });
        return;
      }
    }

    const otpKey = `auth:otp:${cleanEmail}`;
    let stored: { otpHash: string; attempts: number } | null = null;

    if (runtimeBus) {
      stored = await runtimeBus.getJson<{ otpHash: string; attempts: number }>(otpKey);
    } else {
      const mem = fallbackOtpStore.get(cleanEmail);
      if (mem && mem.expiresAtMs > Date.now()) {
        stored = { otpHash: mem.otpHash, attempts: mem.attempts };
      } else if (mem) {
        fallbackOtpStore.delete(cleanEmail);
      }
    }

    if (!stored || !stored.otpHash) {
      res.status(400).json({
        error: 'Mã xác thực OTP không tồn tại hoặc đã hết hạn (10 phút).',
      });
      return;
    }

    const suppliedHash = crypto.createHash('sha256').update(cleanOtp).digest('hex');
    const isMatch =
      suppliedHash.length === stored.otpHash.length &&
      crypto.timingSafeEqual(
        Buffer.from(suppliedHash, 'utf-8'),
        Buffer.from(stored.otpHash, 'utf-8')
      );

    if (!isMatch) {
      const nextAttempts = (Number(stored.attempts) || 0) + 1;
      if (nextAttempts >= 5) {
        if (runtimeBus) {
          await runtimeBus.del(otpKey);
        } else {
          fallbackOtpStore.delete(cleanEmail);
        }
        res.status(429).json({
          error: 'Nhập sai mã OTP quá 5 lần. Mã xác thực đã bị hủy, vui lòng gửi lại yêu cầu mới.',
        });
        return;
      }

      if (runtimeBus) {
        await runtimeBus.setJson(otpKey, { ...stored, attempts: nextAttempts }, 600);
      } else {
        const mem = fallbackOtpStore.get(cleanEmail);
        if (mem) mem.attempts = nextAttempts;
      }
      res.status(400).json({
        error: `Mã xác thực OTP không chính xác (còn ${5 - nextAttempts} lượt thử).`,
      });
      return;
    }

    const outcome = serverVault.resetUserPasswordByEmail(cleanEmail, newPassword);
    if (runtimeBus) {
      await runtimeBus.del(otpKey);
      const ip = getClientIp(req);
      await runtimeBus.del(`rl:login:${ip}:${cleanEmail}`);
    } else {
      fallbackOtpStore.delete(cleanEmail);
    }

    if (!outcome.ok) {
      res.status(400).json({ error: outcome.error || 'Không thể đặt lại mật khẩu.' });
      return;
    }

    res.json({ success: true, message: 'Đã đặt lại mật khẩu thành công!' });
  };

  const saveOAuthState = async (state: string, redirectUri: string) => {
    const record = { redirectUri, expiresAtMs: Date.now() + 5 * 60_000 };
    if (runtimeBus) {
      await runtimeBus.setJson(`auth:gg_state:${state}`, record, 300);
    }
    if(!runtimeBus)googleOauthStates.set(state, record);
  };

  const consumeOAuthState = async (state:string) => {
    if(!state)return null;
    if(runtimeBus)return runtimeBus.takeJson<{redirectUri:string;expiresAtMs:number}>(`auth:gg_state:${state}`);
    const record=googleOauthStates.get(state)||null;
    googleOauthStates.delete(state);return record;
  };

  const saveExchangeCode = async (
    exchangeCode: string,
    payload: { user: ClientUser; token: string; isNewUser: boolean }
  ) => {
    const record = { ...payload, expiresAtMs: Date.now() + 60_000 };
    if (runtimeBus) {
      await runtimeBus.setJson(`auth:gg_exchange:${exchangeCode}`, record, 60);
    }
    if(!runtimeBus)googleExchangeCodes.set(exchangeCode, record);
  };

  const consumeExchangeCode = async (code:string) => {
    if(!code)return null;
    if(runtimeBus)return runtimeBus.takeJson<{user:ClientUser;token:string;isNewUser:boolean;expiresAtMs:number}>(`auth:gg_exchange:${code}`);
    const record=googleExchangeCodes.get(code)||null;
    googleExchangeCodes.delete(code);return record;
  };

  const handleRegister: express.RequestHandler = (req, res) => {
    const body = req.body || {};
    if (body.accountType === 'TEACHER') {
      const outcome = serverVault.registerTeacherAccount(body);
      if (!outcome.ok) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      setSessionCookie(req, res, outcome.token);
      res.status(201).json({
        success: true,
        user: outcome.user,
        application: outcome.application,
      });
      return;
    }
    const outcome = serverVault.registerStudentAccount(body);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    setSessionCookie(req, res, outcome.token);
    res.status(201).json({ success: true, user: { ...outcome.user, ...getClassAdmission(outcome.user, serverVault.getClassrooms()) }, ...getClassAdmission(outcome.user, serverVault.getClassrooms()), });
  };

  const handleLogout: express.RequestHandler = async (req, res) => {
    try { await serverVault.revokeAuthToken(extractRequestToken(req)); }
    catch { res.status(503).json({ error: 'Không thu hồi được phiên đăng nhập. Vui lòng thử lại.' }); return; }
    clearSessionCookie(req, res);
    res.json({ success: true });
  };

  app.post('/api/auth/login', safely(handleLogin));
  app.post('/auth/login', safely(handleLogin));
  app.post('/api/auth/logout', safely(handleLogout));
  app.post('/auth/logout', safely(handleLogout));
  app.post('/api/auth/forgot-password', safely(handleForgotPassword));
  app.post('/auth/forgot-password', safely(handleForgotPassword));
  app.post('/api/auth/reset-password', safely(handleResetPassword));
  app.post('/auth/reset-password', safely(handleResetPassword));
  app.post('/api/auth/register', handleRegister);
  app.post('/auth/register', handleRegister);

  // Google OAuth 2.0 Login / Sign-up
  app.get('/api/auth/google/config', (req, res) => {
    const cfg = getGoogleOAuthConfig(req);
    res.json({
      configured: cfg.configured,
      redirectUri: cfg.redirectUri,
    });
  });

  app.get('/api/auth/google/start', safely(async (req, res) => {
    const cfg = getGoogleOAuthConfig(req);
    if (!cfg.configured) {
      console.error('[Google OAuth] /start blocked: missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET');
      res.redirect(
        `/#google_error=${encodeURIComponent(
          'Máy chủ chưa cấu hình GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trong .env.'
        )}`
      );
      return;
    }

    const now = Date.now();
    for (const [k, v] of googleOauthStates.entries()) {
      if (v.expiresAtMs < now) googleOauthStates.delete(k);
    }

    const state = crypto.randomBytes(24).toString('hex');
    await saveOAuthState(state, cfg.redirectUri);
    res.cookie('uniknow_oauth_state',state,{httpOnly:true,secure:secureCookie(Boolean(req.secure)),
      sameSite:'lax',path:'/',maxAge:5*60_000});


    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: cfg.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }));

  const handleGoogleCallback: express.RequestHandler = async (req, res) => {
    const incomingState=req.query.state;
    if(!matchesOAuthState(incomingState,parseCookies(req.headers.cookie).uniknow_oauth_state)){
      res.status(400).json({error:'OAuth state không khớp trình duyệt khởi tạo.'});return;
    }
    res.clearCookie('uniknow_oauth_state',{httpOnly:true,secure:secureCookie(Boolean(req.secure)),sameSite:'lax',path:'/'});
    const oauthErr = String(req.query.error || '').trim();
    if (oauthErr) {
      console.warn('[Google OAuth] Callback returned error from Google:', oauthErr, req.query.error_description || '');
      res.redirect(
        `/#google_error=${encodeURIComponent('Bạn đã hủy đăng nhập Google hoặc quyền truy cập bị từ chối.')}`
      );
      return;
    }

    const code = String(req.query.code || '').trim();
    const state = String(req.query.state || '').trim();
    const stateRecord = await consumeOAuthState(state);

    if (!code || !stateRecord || stateRecord.expiresAtMs < Date.now()) {
      console.error('[Google OAuth] Invalid or expired state:', {
        hasCode: Boolean(code),
        hasStateRecord: Boolean(stateRecord),
        expired: stateRecord ? stateRecord.expiresAtMs < Date.now() : null,
      });
      res.redirect(
        `/#google_error=${encodeURIComponent('Phiên xác thực Google không hợp lệ hoặc đã hết hạn.')}`
      );
      return;
    }

    const cfg = getGoogleOAuthConfig(req);
    if (!cfg.configured) {
      console.error('[Google OAuth] Callback missing server GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET');
      res.redirect(
        `/#google_error=${encodeURIComponent('Thiếu cấu hình Google OAuth trên máy chủ.')}`
      );
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: stateRecord.redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenJson = (await tokenRes.json().catch(() => null)) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      } | null;
      if (!tokenRes.ok || !tokenJson?.access_token) {
        console.error('[Google OAuth] Token exchange failed:', {
          status: tokenRes.status,
          redirectUriUsed: stateRecord.redirectUri,
          providerError: tokenJson?.error,
        });
        res.redirect(
          `/#google_error=${encodeURIComponent(
            tokenJson?.error_description || tokenJson?.error || 'Không đổi được mã xác thực Google.'
          )}`
        );
        return;
      }

      const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const userInfo = (await userInfoRes.json().catch(() => null)) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
      } | null;
      if (!userInfoRes.ok || !userInfo?.email) {
        console.error('[Google OAuth] Userinfo fetch failed:', userInfoRes.status, userInfo);
        res.redirect(
          `/#google_error=${encodeURIComponent('Không lấy được thông tin email từ tài khoản Google.')}`
        );
        return;
      }

      const outcome = serverVault.authenticateOrRegisterGoogleUser({
        sub: userInfo.sub,
        email: userInfo.email,
        fullName: userInfo.name ? sanitizeUserText(userInfo.name) : undefined,
        emailVerified: userInfo.email_verified,
      });
      if (!outcome.ok) {
        console.warn('[Google OAuth] Vault auth rejected user:', userInfo.email, outcome.error);
        res.redirect(`/#google_error=${encodeURIComponent(outcome.error)}`);
        return;
      }

      // Bind the session to this host before returning to the frontend.
      setSessionCookie(req, res, outcome.token);

      const now = Date.now();
      for (const [k, v] of googleExchangeCodes.entries()) {
        if (v.expiresAtMs < now) googleExchangeCodes.delete(k);
      }
      const exchangeCode = crypto.randomBytes(24).toString('hex');
      await saveExchangeCode(exchangeCode, {
        user: outcome.user,
        token: outcome.token,
        isNewUser: outcome.isNewUser,
      });

      res.redirect(`/#google_code=${encodeURIComponent(exchangeCode)}`);
    } catch (err) {
      console.error('[Google OAuth] Unexpected error during callback:', err);
      res.redirect(
        `/#google_error=${encodeURIComponent('Lỗi kết nối tới máy chủ Google OAuth. Vui lòng thử lại.')}`
      );
    }
  };

  app.get('/api/auth/google/callback', safely(handleGoogleCallback));
  app.get('/auth/callback', safely(handleGoogleCallback));

  app.post('/api/auth/google/exchange', safely(async (req, res) => {
    const code = String(req.body?.code || '').trim();
    const record = await consumeExchangeCode(code);
    if (!code || !record || record.expiresAtMs < Date.now()) {
      console.warn('[Google OAuth] /exchange invalid or expired code:', {
        hasCode: Boolean(code),
        found: Boolean(record),
      });
      res.status(400).json({ error: 'Mã xác thực Google đã hết hạn hoặc không hợp lệ.' });
      return;
    }
    if(extractRequestToken(req)!==record.token){
      res.status(403).json({error:'Mã OAuth không thuộc phiên trình duyệt này.'});return;
    }
    setSessionCookie(req, res, record.token);
    res.json({
      success: true,
      user: { ...record.user, ...getClassAdmission(record.user, serverVault.getClassrooms()) },
      ...getClassAdmission(record.user, serverVault.getClassrooms()),
      isNewUser: record.isNewUser,
    });
  }));

  app.post('/api/auth/register-teacher', (req, res) => {
    const outcome = serverVault.registerTeacherAccount(req.body || {});
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    setSessionCookie(req, res, outcome.token);
    res.status(201).json({
      success: true,
      user: outcome.user,
      application: outcome.application,
    });
  });

  const isDemoJudgeMode = () => process.env.DEMO_JUDGE_MODE === 'true';
  const handleDemoConfig: express.RequestHandler = (_req, res) => {
    const enabled = isDemoJudgeMode();
    res.json({ enabled, roles: enabled ? ['STUDENT', 'TEACHER'] : [] });
  };
  const handleDemoLogin: express.RequestHandler = (req, res) => {
    if (!isDemoJudgeMode()) {
      res.status(404).json({ error: 'Chế độ dùng thử Ban Giám Khảo đang tắt.' });
      return;
    }
    const role = req.body?.role;
    if (role !== 'STUDENT' && role !== 'TEACHER') {
      res.status(400).json({ error: 'Chỉ hỗ trợ dùng thử vai trò STUDENT hoặc TEACHER.' });
      return;
    }
    const outcome = serverVault.ensureJudgeDemoSession(role);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    setSessionCookie(req, res, outcome.token);
    const admission = getClassAdmission(outcome.user, serverVault.getClassrooms());
    res.json({
      success: true,
      user: { ...outcome.user, ...admission },
      ...admission,
    });
  };
  app.get('/api/auth/demo-config', handleDemoConfig);
  app.get('/auth/demo-config', handleDemoConfig);
  app.post('/api/auth/demo-login', handleDemoLogin);
  app.post('/auth/demo-login', handleDemoLogin);

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const baseUser = stripUserPassword(authUser);
    const safeUser = authUser.role === 'SUPER_ADMIN' ? baseUser : stripAdminQueueMeta(baseUser);
    res.json({
      success: true,
      user: { ...safeUser, ...getClassAdmission(authUser, serverVault.getClassrooms()) },
      ...getClassAdmission(authUser, serverVault.getClassrooms()),
      });
  });

  app.post('/api/auth/teacher-resubmit', requireAuth, (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const { applicationId, proofDocType, proofImageDataUrl, portfolioOrNote } = req.body || {};
    if (!applicationId || !proofDocType) {
      res.status(400).json({ error: 'Thiếu applicationId hoặc loại giấy tờ minh chứng.' });
      return;
    }
    const outcome = serverVault.resubmitTeacherProof(authUser.id, applicationId, {
      proofDocType,
      proofImageDataUrl: String(proofImageDataUrl || ''),
      portfolioOrNote,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ success: true, application: outcome.application });
  });

  // ============================================================================
  // B. SUPER ADMIN REST API (/api/admin/* — STRICTLY SUPER_ADMIN ONLY)
  // ============================================================================
  const adminRouter = express.Router();
  adminRouter.use(requireAuth, requireSuperAdmin);

  // 1. Users
  adminRouter.get('/users', (_req, res) => {
    res.json({ items: serverVault.getClientUsers() });
  });

  adminRouter.post('/users', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.adminCreateUser(actor.email, req.body || {});
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.status(201).json({ item: outcome.user, auditLog: outcome.auditLog });
  });

  adminRouter.patch('/users/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.adminUpdateUser(
      actor.email,
      actor.id,
      req.params.id,
      req.body || {}
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (req.body?.transferToTeacherId) {
      deps.onTeacherHandover?.(req.params.id, String(req.body.transferToTeacherId));
    }
    res.json({ item: outcome.user, auditLog: outcome.auditLog });
  });

  adminRouter.post('/teachers/:id/transfer-classrooms', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const toTeacherId = typeof req.body?.toTeacherId === 'string' ? req.body.toTeacherId.trim() : '';
    const classroomIds = Array.isArray(req.body?.classroomIds)
      ? req.body.classroomIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : undefined;
    const outcome = serverVault.adminTransferTeacherClassrooms(
      actor.email,
      req.params.id,
      toTeacherId,
      classroomIds
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (
      !serverVault
        .getClassrooms()
        .some((c) => !c.isArchived && c.teacherId === req.params.id)
    ) {
      deps.onTeacherHandover?.(req.params.id, toTeacherId);
    }
    res.json({
      success: true,
      transferredIds: outcome.transferredIds,
      classrooms: outcome.classrooms,
      auditLog: outcome.auditLog,
    });
  });

  adminRouter.delete('/users/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.adminDeleteUser(actor.email, actor.id, req.params.id);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ success: true, deletedId: outcome.deletedId, auditLog: outcome.auditLog });
  });

  adminRouter.post('/users/:id/reset-password', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const { password } = (req.body || {}) as { password?: string };
    const outcome = serverVault.adminResetUserPassword(actor.email, req.params.id, String(password || ''));
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ item: outcome.user, auditLog: outcome.auditLog });
  });

  // 2. Teacher Applications
  adminRouter.get('/teacher-applications', (_req, res) => {
    res.json({ items: serverVault.getTeacherApplications() });
  });

  adminRouter.patch('/teacher-applications/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const { status, adminReviewFeedback, feedbackMessage, canvaThreePointCheck, threePointCheck } =
      req.body || {};
    const validStatuses = ['VERIFIED_EDUCATOR', 'NEEDS_MORE_INFO', 'REJECTED'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Trạng thái duyệt giáo viên không hợp lệ.' });
      return;
    }
    const outcome = serverVault.adminReviewTeacherApplication(actor.email, req.params.id, {
      status,
      adminReviewFeedback: adminReviewFeedback ?? feedbackMessage,
      canvaThreePointCheck: canvaThreePointCheck ?? threePointCheck,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({
      item: outcome.application,
      user: outcome.user,
      createdClassroom: outcome.createdClassroom,
      auditLog: outcome.auditLog,
    });
  });

  // 3. Classrooms & Assignment Moderation
  adminRouter.get('/classrooms', (_req, res) => {
    res.json({ items: serverVault.getClassrooms() });
  });

  adminRouter.post('/classrooms', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const body = (req.body || {}) as Partial<ClassroomGrade10>;
    if (!body.className?.trim()) {
      res.status(400).json({ error: 'Thiếu tên lớp học.' });
      return;
    }
    const assignedTeacher =
      serverVault.findUserById(body.teacherId || '') || actor;
    const cleanClass = body.className.trim();
    const shortCode = cleanClass.split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'THPT';
    const inviteCode =
      body.inviteCode?.trim() || `DL-${shortCode}-${Math.floor(100 + Math.random() * 899)}`;
    const created: ClassroomGrade10 = {
      id: body.id || `cls_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      inviteCode,
      grade: body.grade || 10,
      className: cleanClass,
      schoolName: body.schoolName?.trim() || assignedTeacher.schoolName || 'THPT FPT',
      academicYear: body.academicYear || '2026 - 2027',
      textbookSet: body.textbookSet || 'KNTT',
      primarySubjectId: body.primarySubjectId || 'math10',
      teacherId: assignedTeacher.id,
      teacherFullName: body.teacherFullName || assignedTeacher.fullName,
      teacherEmail: body.teacherEmail || assignedTeacher.email,
      announcementBanner:
        body.announcementBanner || 'Lớp học được khởi tạo từ Trung tâm Quản trị Hệ thống.',
      autoApproveJoinRequests: false,
      pendingJoinStudentIds: [],
      students: Array.isArray(body.students) ? body.students : [],
      assignments: Array.isArray(body.assignments) ? body.assignments : [],
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const item = serverVault.upsertClassroom(created);
    const auditLog = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'ADMIN_CREATE_CLASSROOM',
      targetId: item.id,
      beforeValue: 'NONE',
      afterValue: `${item.className} (GV: ${item.teacherEmail})`,
    });
    res.status(201).json({ item, auditLog });
  });

  adminRouter.patch('/classrooms/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const existing = serverVault.getClassrooms().find((c) => c.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy lớp học.' });
      return;
    }
    const updates = req.body || {};
    let teacherPatch: Partial<ClassroomGrade10> = {};
    if (updates.teacherId && updates.teacherId !== existing.teacherId) {
      const nextTeacher = serverVault.findUserById(updates.teacherId);
      if (!nextTeacher || (!isActiveSuperAdmin(nextTeacher) && !isVerifiedActiveTeacher(nextTeacher))) {
        res.status(400).json({ error: 'Giáo viên phụ trách mới phải là giáo viên đã duyệt hoặc Admin.' });
        return;
      }
      teacherPatch = {
        teacherId: nextTeacher.id,
        teacherFullName: nextTeacher.fullName,
        teacherEmail: nextTeacher.email,
      };
    }

    let staffPatch: Partial<ClassroomGrade10> = {};
    if (updates.staffAssignments !== undefined) {
      if (!Array.isArray(updates.staffAssignments)) {
        res.status(400).json({ error: 'staffAssignments phải là danh sách hợp lệ.' });
        return;
      }
      const allowedStaffRoles: ClassroomStaffRole[] = ['HOMEROOM', 'SUBJECT_TEACHER', 'CO_TEACHER'];
      const normalizedStaff: ClassroomStaffAssignment[] = [];
      for (const rawItem of updates.staffAssignments) {
        if (!rawItem || typeof rawItem !== 'object') {
          res.status(400).json({ error: 'Bản ghi phân công giáo viên không hợp lệ.' });
          return;
        }
        const item = rawItem as Partial<ClassroomStaffAssignment>;
        const staffTeacherId = typeof item.teacherId === 'string' ? item.teacherId.trim() : '';
        const staffRole = item.role as ClassroomStaffRole;
        if (!staffTeacherId || !allowedStaffRoles.includes(staffRole)) {
          res.status(400).json({ error: 'Thiếu teacherId hoặc vai trò phân công không hợp lệ.' });
          return;
        }
        const staffUser = serverVault.findUserById(staffTeacherId);
        if (!staffUser || (!isActiveSuperAdmin(staffUser) && !isVerifiedActiveTeacher(staffUser))) {
          res.status(400).json({ error: `Giáo viên phân công (${staffTeacherId}) chưa được phê duyệt.` });
          return;
        }
        const subjectId = typeof item.subjectId === 'string' ? item.subjectId.trim() : undefined;
        if (staffRole === 'SUBJECT_TEACHER' && !subjectId) {
          res.status(400).json({ error: 'Giáo viên bộ môn (SUBJECT_TEACHER) bắt buộc chọn môn học.' });
          return;
        }
        const effectiveUntil =
          typeof item.effectiveUntil === 'string' && item.effectiveUntil.trim()
            ? item.effectiveUntil.trim()
            : undefined;
        if (effectiveUntil && !/^\d{4}-\d{2}-\d{2}$/.test(effectiveUntil)) {
          res.status(400).json({ error: 'Ngày hết hạn dạy thay phải có định dạng YYYY-MM-DD.' });
          return;
        }
        normalizedStaff.push({
          teacherId: staffUser.id,
          teacherFullName: staffUser.fullName,
          teacherEmail: staffUser.email,
          role: staffRole,
          ...(subjectId ? { subjectId } : {}),
          assignedAt:
            typeof item.assignedAt === 'string' && item.assignedAt.trim()
              ? item.assignedAt.trim()
              : new Date().toISOString().slice(0, 10),
          ...(effectiveUntil ? { effectiveUntil } : {}),
        });
      }
      staffPatch = { staffAssignments: normalizedStaff };
    }

    const updated = serverVault.upsertClassroom({
      ...existing,
      ...updates,
      ...teacherPatch,
      ...staffPatch,
      id: existing.id,
    });
    if (
      teacherPatch.teacherId &&
      teacherPatch.teacherId !== existing.teacherId &&
      !serverVault
        .getClassrooms()
        .some((c) => !c.isArchived && c.teacherId === existing.teacherId)
    ) {
      deps.onTeacherHandover?.(existing.teacherId, teacherPatch.teacherId);
    }
    const auditLog = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'ADMIN_UPDATE_CLASSROOM',
      targetId: existing.id,
      beforeValue: `${existing.className} (${existing.teacherEmail})`,
      afterValue: `${updated.className} (${updated.teacherEmail})`,
    });
    res.json({ item: updated, auditLog });
  });

  adminRouter.delete('/classrooms/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const existing = serverVault.getClassrooms().find((c) => c.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy lớp học.' });
      return;
    }
    serverVault.deleteClassroom(existing.id);
    const auditLog = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'ADMIN_DELETE_CLASSROOM',
      targetId: existing.id,
      beforeValue: existing.className,
      afterValue: 'DELETED',
    });
    res.json({ success: true, deletedId: existing.id, auditLog });
  });

  adminRouter.patch('/classrooms/:classroomId/assignments/:assignmentId', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.adminUpdateAssignment(
      actor.email,
      req.params.classroomId,
      req.params.assignmentId,
      req.body || {}
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ item: outcome.classroom, auditLog: outcome.auditLog });
  });

  adminRouter.delete('/classrooms/:classroomId/assignments/:assignmentId', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.adminDeleteAssignment(
      actor.email,
      req.params.classroomId,
      req.params.assignmentId
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ item: outcome.classroom, auditLog: outcome.auditLog });
  });

  // 4. Questions (4 formats, K10-12, edit/delete/verify/clone)
  adminRouter.get('/questions', (_req, res) => {
    res.json({ items: serverVault.getMergedQuestions() });
  });

  adminRouter.post('/questions', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const body = (req.body || {}) as Partial<Question>;
    if (!body.subjectId || !body.contentTemplate?.trim()) {
      res.status(400).json({ error: 'Thiếu subjectId hoặc nội dung câu hỏi.' });
      return;
    }
    const created: Question = {
      ...(body as Question),
      id: body.id || `q_custom_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      subjectId: body.subjectId,
      chapterNumber: Number(body.chapterNumber) || 1,
      topicName: body.topicName?.trim() || 'Chuyên đề chuẩn hóa',
      questionType: body.questionType || 'MULTIPLE_CHOICE',
      difficultyTier: (body.difficultyTier || 2) as Question['difficultyTier'],
      estimatedSeconds: Math.max(15, Number(body.estimatedSeconds) || 45),
      textbookSet: body.textbookSet || 'ALL',
      isParameterized: Boolean(body.isParameterized),
      contentTemplate: body.contentTemplate.trim(),
      explanationText: body.explanationText?.trim() || 'Lời giải chuẩn hóa từ Quản trị viên.',
      isVerified: body.isVerified ?? true,
    };
    serverVault.syncCustomQuestions([created]);
    const auditLog = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'ADMIN_CREATE_QUESTION',
      targetId: created.id,
      beforeValue: 'NONE',
      afterValue: `${created.subjectId} · ${created.questionType} · ${created.topicName}`,
    });
    res.status(201).json({ item: created, auditLog });
  });

  adminRouter.patch('/questions/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const existing = serverVault.getMergedQuestions().find((q) => q.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy câu hỏi.' });
      return;
    }
    const updated: Question = {
      ...existing,
      ...(req.body || {}),
      id: existing.id,
    };
    serverVault.syncCustomQuestions([updated]);
    const auditLog = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'ADMIN_UPDATE_QUESTION',
      targetId: updated.id,
      beforeValue: `verified=${existing.isVerified}, type=${existing.questionType}`,
      afterValue: `verified=${updated.isVerified}, type=${updated.questionType}`,
    });
    res.json({ item: updated, auditLog });
  });

  adminRouter.delete('/questions/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const existing = serverVault.getMergedQuestions().find((q) => q.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy câu hỏi cần xóa.' });
      return;
    }
    serverVault.deleteCustomQuestion(existing.id);
    const auditLog = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'ADMIN_DELETE_QUESTION',
      targetId: existing.id,
      beforeValue: existing.topicName,
      afterValue: 'DELETED',
    });
    res.json({ success: true, deletedId: existing.id, auditLog });
  });

  adminRouter.post('/questions/import', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const list = Array.isArray(req.body?.questions) ? (req.body.questions as Question[]) : [];
    const valid = list
      .filter((item) => item && item.subjectId && item.contentTemplate)
      .map((item, idx) => ({
        ...item,
        id: item.id || `q_import_${Date.now()}_${idx}`,
        isVerified: item.isVerified ?? true,
      }));
    if (valid.length === 0) {
      res.status(400).json({ error: 'Không có câu hỏi hợp lệ trong payload JSON.' });
      return;
    }
    serverVault.syncCustomQuestions(valid);
    const auditLog = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'IMPORT_QUESTION_BANK_JSON',
      targetId: `batch_${valid.length}_items`,
      beforeValue: 'QUESTION_BANK',
      afterValue: `Imported ${valid.length} questions`,
    });
    res.json({ success: true, count: valid.length, items: valid, auditLog });
  });

  // 5. Subjects & Flashcards
  adminRouter.get('/subjects', (_req, res) => {
    res.json({ items: serverVault.getSubjects() });
  });

  adminRouter.post('/subjects', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const body = (req.body || {}) as Partial<Subject>;
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Thiếu tên môn học.' });
      return;
    }
    const created: Subject = {
      id: body.id?.trim() || `sub_${Date.now()}`,
      baseCode: body.baseCode || 'math',
      grade: body.grade || 10,
      name: body.name.trim(),
      shortName: body.shortName?.trim() || body.name.trim().slice(0, 12),
      accentColor: body.accentColor || '#2563EB',
      iconName: body.iconName || 'BookOpen',
      isMandatory: Boolean(body.isMandatory),
      isGraduationExamSubject: Boolean(body.isGraduationExamSubject),
      description: body.description?.trim() || `Học liệu ${body.name.trim()}`,
      chapters: Array.isArray(body.chapters) ? body.chapters : [],
    };
    const item = serverVault.adminUpsertSubject(actor.email, created);
    res.status(201).json({ item });
  });

  adminRouter.patch('/subjects/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const existing = serverVault.getSubjects().find((s) => s.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy môn học.' });
      return;
    }
    const item = serverVault.adminUpsertSubject(actor.email, {
      ...existing,
      ...(req.body || {}),
      id: existing.id,
    });
    res.json({ item });
  });

  adminRouter.delete('/subjects/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const ok = serverVault.adminDeleteSubject(actor.email, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Không tìm thấy môn học.' });
      return;
    }
    res.json({ success: true, deletedId: req.params.id });
  });

  adminRouter.get('/flashcards', (_req, res) => {
    res.json({ items: serverVault.getFlashcards() });
  });

  adminRouter.post('/flashcards', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const body = (req.body || {}) as Partial<FlashcardItem>;
    if (!body.subjectId || !body.frontTitle?.trim() || !body.backExplanation?.trim()) {
      res.status(400).json({ error: 'Thiếu môn học, mặt trước hoặc lời giải Flashcard.' });
      return;
    }
    const created: FlashcardItem = {
      id: body.id || `fc_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      subjectId: body.subjectId,
      grade: body.grade || 10,
      chapterNumber: Number(body.chapterNumber) || 1,
      frontTitle: body.frontTitle.trim(),
      frontPrompt: body.frontPrompt?.trim() || body.frontTitle.trim(),
      frontLatex: body.frontLatex?.trim() || undefined,
      backTitle: body.backTitle?.trim() || 'Kiến thức trọng tâm',
      backExplanation: body.backExplanation.trim(),
      backLatex: body.backLatex?.trim() || undefined,
      status: body.status || 'FORGOT',
    };
    const item = serverVault.adminUpsertFlashcard(actor.email, created);
    res.status(201).json({ item });
  });

  adminRouter.patch('/flashcards/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const existing = serverVault.getFlashcards().find((f) => f.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy Flashcard.' });
      return;
    }
    const item = serverVault.adminUpsertFlashcard(actor.email, {
      ...existing,
      ...(req.body || {}),
      id: existing.id,
    });
    res.json({ item });
  });

  adminRouter.delete('/flashcards/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const ok = serverVault.adminDeleteFlashcard(actor.email, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Không tìm thấy Flashcard.' });
      return;
    }
    res.json({ success: true, deletedId: req.params.id });
  });

  // 6. Proctoring Attempts & Appeals
  adminRouter.get('/attempts', (_req, res) => {
    res.json({ items: serverVault.getExamAttempts() });
  });

  adminRouter.patch('/attempts/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const { decision, eloDelta, trustDelta } = req.body || {};
    if (!['CLEAR_FLAG', 'CONFIRM_CHEAT', 'BAN_USER'].includes(decision)) {
      res.status(400).json({ error: 'Quyết định xử lý phiên thi không hợp lệ.' });
      return;
    }
    const outcome = serverVault.adminResolveAttempt(actor.email, req.params.id, {
      decision,
      eloDelta,
      trustDelta,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ item: outcome.attempt, user: outcome.user, auditLog: outcome.auditLog });
  });

  adminRouter.delete('/attempts/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const ok = serverVault.adminDeleteAttempt(actor.email, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Không tìm thấy phiên thi.' });
      return;
    }
    res.json({ success: true, deletedId: req.params.id });
  });

  adminRouter.get('/appeals', (_req, res) => {
    res.json({ items: serverVault.getAppeals() });
  });

  adminRouter.patch('/appeals/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const { status, adminResponse, eloDelta, trustDelta } = req.body || {};
    if (status !== 'APPROVED' && status !== 'REJECTED') {
      res.status(400).json({ error: 'Trạng thái kháng cáo phải là APPROVED hoặc REJECTED.' });
      return;
    }
    const outcome = serverVault.adminResolveAppeal(actor.email, req.params.id, {
      status,
      adminResponse: String(adminResponse || ''),
      eloDelta,
      trustDelta,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ item: outcome.appeal, user: outcome.user, auditLog: outcome.auditLog });
  });

  // 7. Tournaments & Duel Rooms
  adminRouter.get('/tournaments', (_req, res) => {
    res.json({ items: serverVault.getLiveTournaments() });
  });

  adminRouter.post('/tournaments', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const body = (req.body || {}) as Partial<LiveTournament>;
    if (!body.title?.trim()) {
      res.status(400).json({ error: 'Thiếu tiêu đề kỳ thi.' });
      return;
    }
    const defaultMatrix = serverVault.getSystemSettings().matrixConfig;
    const created: LiveTournament = {
      id: body.id || `tour_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      title: body.title.trim(),
      subjectId: body.subjectId || 'all',
      scheduledStartAt: body.scheduledStartAt || new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      scheduledEndAt: body.scheduledEndAt || new Date(Date.now() + 90 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      durationMinutes: Math.max(5, Number(body.durationMinutes) || 15),
      status: body.status || 'LIVE',
      registeredCount: Number(body.registeredCount ?? 0),
      questionCount: Math.max(1, Number(body.questionCount) || 8),
      matrixConfig: body.matrixConfig || defaultMatrix,
      liveLeaderboard: Array.isArray(body.liveLeaderboard) ? body.liveLeaderboard : [],
    };
    const item = serverVault.adminUpsertTournament(actor.email, created);
    res.status(201).json({ item });
  });

  adminRouter.patch('/tournaments/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.adminUpdateTournament(actor.email, req.params.id, req.body || {});
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ item: outcome.tournament, auditLog: outcome.auditLog });
  });

  adminRouter.delete('/tournaments/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const ok = serverVault.adminDeleteTournament(actor.email, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Không tìm thấy kỳ thi.' });
      return;
    }
    res.json({ success: true, deletedId: req.params.id });
  });

  adminRouter.get('/duel-rooms', (_req, res) => {
    res.json({ items: duelRoomManager.listRooms() });
  });

  adminRouter.delete('/duel-rooms/:pin', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const removed = duelRoomManager.removeRoom(req.params.pin);
    if (removed) {
      serverVault.appendAuditLog({
        actorEmail: actor.email,
        actionType: 'ADMIN_CLOSE_DUEL_ROOM',
        targetId: req.params.pin,
        beforeValue: 'ACTIVE_OR_WAITING',
        afterValue: 'CLOSED_AND_REMOVED',
      });
    }
    res.json({ success: true, deletedPin: req.params.pin, removed });
  });

  // 8. Feedback Moderation & Deletion
  adminRouter.get('/feedback', (_req, res) => {
    res.json({ items: serverVault.getFeedbackItems() });
  });

  adminRouter.patch('/feedback/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.adminUpdateFeedback(actor.email, req.params.id, req.body || {});
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ item: outcome.feedback, user: outcome.user, auditLog: outcome.auditLog });
  });

  adminRouter.delete('/feedback/:id', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const ok = serverVault.adminDeleteFeedback(actor.email, req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Không tìm thấy góp ý.' });
      return;
    }
    res.json({ success: true, deletedId: req.params.id });
  });

  // 9. Immutable Audit Logs (append/read)
  adminRouter.get('/audit', (_req, res) => {
    res.json({ items: serverVault.getAuditLogs() });
  });

  adminRouter.post('/audit', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const body = (req.body || {}) as Partial<AuditLogEntry>;
    if (!body.actionType || !body.targetId) {
      res.status(400).json({ error: 'Thiếu actionType hoặc targetId.' });
      return;
    }
    const item = serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: body.actionType,
      targetId: body.targetId,
      beforeValue: String(body.beforeValue || 'RUNTIME'),
      afterValue: String(body.afterValue || 'RECORDED'),
    });
    res.status(201).json({ item });
  });

  // 10. System Settings
  adminRouter.get('/settings', (_req, res) => {
    res.json({ settings: serverVault.getSystemSettings() });
  });

  adminRouter.patch('/settings', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const outcome = serverVault.updateSystemSettings(actor.email, req.body || {});
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ settings: outcome.settings, auditLog: outcome.auditLog });
  });

  // 11. Full Atomic Vault Backup & Restore
  adminRouter.get('/backup', (_req, res) => {
    res.json(serverVault.exportSystemBackup());
  });

  adminRouter.post('/backup', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const payload = req.body?.backup !== undefined ? req.body.backup : req.body;
    const outcome = serverVault.restoreSystemBackupAtomic(actor.email, payload);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ success: true, summary: outcome.summary, snapshot: outcome.snapshot });
  });

  // 12. 24/7 VPS Operations Watchdog, Gmail Alerting & Academic Year Rollover
  adminRouter.get('/ops/metrics', async (_req, res) => {
    const metrics = healthMonitor
      ? await healthMonitor.getMetrics()
      : await getSystemOpsMetrics({ runtimeBus });
    res.json(metrics);
  });

  adminRouter.post('/ops/test-alert', async (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const recipient =
      (typeof req.body?.to === 'string' && req.body.to.trim()) ||
      process.env.ALERT_EMAIL_TO?.trim() ||
      process.env.SMTP_USER?.trim() ||
      actor.email;
    const mailRes = await sendSystemEmail({
      to: recipient,
      subject: '[UniKnow VPS 24/7] Kiểm tra kết nối cảnh báo vận hành Gmail',
      text: [
        'Xin chào Quản trị viên,',
        '',
        'Đây là email kiểm tra kết nối từ Trung tâm Giám sát Vận hành 24/7 (UniKnow THPT).',
        `Người kích hoạt: ${actor.email}`,
        `Thời điểm: ${new Date().toISOString()}`,
      ].join('\n'),
    });
    const sentViaSmtp = mailRes.sent && mailRes.mode === 'smtp';
    const message = sentViaSmtp
      ? `Đã gửi email cảnh báo kiểm tra thành công tới ${recipient} qua Gmail SMTP.`
      : mailRes.mode === 'fallback_log'
      ? `Chưa cấu hình SMTP_USER / SMTP_APP_PASSWORD — đã ghi nhận kiểm tra ở chế độ nhật ký nội bộ (fallback_log) cho ${recipient}.`
      : `Gửi email qua SMTP thất bại: ${mailRes.error || 'Lỗi kết nối máy chủ SMTP.'}`;
    serverVault.appendAuditLog({
      actorEmail: actor.email,
      actionType: 'ADMIN_OPS_TEST_ALERT',
      targetId: recipient,
      beforeValue: `mode=${mailRes.mode}`,
      afterValue: `sentViaSmtp=${sentViaSmtp}`,
    });
    res.json({
      success: true,
      sentViaSmtp,
      message,
    });
  });

  adminRouter.post('/academic-year/rollover', (req, res) => {
    const actor = (req as AuthenticatedRequest).authUser!;
    const newAcademicYear =
      typeof req.body?.newAcademicYear === 'string' ? req.body.newAcademicYear.trim() : '';
    if (!newAcademicYear || newAcademicYear.length < 4 || newAcademicYear.length > 40) {
      res.status(400).json({ error: 'Vui lòng nhập niên khóa mới hợp lệ (VD: 2027 - 2028).' });
      return;
    }
    const archiveOldClassrooms =
      req.body?.archiveOldClassrooms !== undefined ? Boolean(req.body.archiveOldClassrooms) : true;
    const counts = serverVault.performAcademicYearRollover(
      newAcademicYear,
      actor.email,
      archiveOldClassrooms
    );
    res.json({
      success: true,
      newAcademicYear,
      ...counts,
    });
  });

  app.use('/api/admin', adminRouter);
}
