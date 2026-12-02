import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Lock, X, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  UiverseMagicButton,
  UiverseFloatingInput,
  UiverseSvgCheckbox,
} from '../uiverse';
import { GoogleSignInButton } from './GoogleSignInButton';
import { useTurnstile } from './TurnstileChallenge';

interface QuickAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullAuth: (mode: 'login' | 'register' | 'teacher_register') => void;
}

export const QuickAuthModal: React.FC<QuickAuthModalProps> = ({
  isOpen,
  onClose,
  onOpenFullAuth,
}) => {
  const {
    login,
    demoJudgeEnabled,
    loginAsJudgeDemo,
    addToast,
    failedLoginCount,
    lockoutUntilMs,
    mathChallenge,
    refreshMathChallenge,
  } = useApp();
  const shouldReduceMotion = useReducedMotion();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const turnstile = useTurnstile('login');
  const [mathAns, setMathAns] = useState('');
  const [lockSecsLeft, setLockSecsLeft] = useState<number>(() =>
    lockoutUntilMs > Date.now() ? Math.ceil((lockoutUntilMs - Date.now()) / 1000) : 0
  );

  useEffect(() => {
    const sync = () => {
      const rem = lockoutUntilMs - Date.now();
      setLockSecsLeft(rem > 0 ? Math.ceil(rem / 1000) : 0);
    };
    sync();
    if (lockoutUntilMs <= Date.now()) return;
    const timer = setInterval(sync, 500);
    return () => clearInterval(timer);
  }, [lockoutUntilMs]);

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.getClientRects().length > 0);
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen, onClose]);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading || !turnstile.ready) return;
    setError('');

    if (lockSecsLeft > 0) {
      setError(`Tạm khóa đăng nhập ${lockSecsLeft} giây để chống dò mật khẩu.`);
      return;
    }

    if (!loginId.trim() || !password.trim()) {
      setError('Vui lòng nhập đầy đủ Email/Username và Mật khẩu.');
      return;
    }

    if (failedLoginCount >= 3 && !mathAns.trim()) {
      setError('Vui lòng giải phép tính bảo mật trước khi đăng nhập.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    let res: Awaited<ReturnType<typeof login>>;
    try {
      res = await login(loginId, password, remember, mathAns, turnstile.token);
    } finally {
      submittingRef.current = false;
      setLoading(false);
      turnstile.reset();
    }

    if (res.success) {
      setLoginId('');
      setPassword('');
      setMathAns('');
      onClose();
    } else if (res.isBanned) {
      onClose();
      onOpenFullAuth('login');
      addToast(
        'warning',
        'Tài khoản đang bị tạm khóa',
        res.error || 'Vui lòng gửi đơn kháng cáo tại Cổng xác thực.'
      );
    } else {
      setMathAns('');
      setError(res.error || 'Kiểm tra lại tài khoản, mật khẩu rồi đăng nhập lại.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="quick-auth-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-auth-title"
            onClick={(e) => e.stopPropagation()}
            initial={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 15 }
            }
            animate={
              shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 15 }
            }
            transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
            className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-2xl p-5 sm:p-6 space-y-5"
          >
            {/* Nút Đóng Modal */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đăng nhập"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Tiêu đề Modal Đăng Nhập Chuẩn */}
            <div className="space-y-1.5 pr-8">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C] bg-[#FFEDD5] dark:bg-[#F97316]/20 px-2.5 py-0.5 rounded-full uppercase">
                  <Lock className="w-3.5 h-3.5" />
                  Cổng Đăng Nhập Bảo Mật
                </div>
                <img
                  src="/assets/aistudio/fpt-school_0b0beca2.png"
                  alt="Trường Phổ Thông FPT"
                  className="h-6 w-auto object-contain rounded-md px-1 bg-transparent dark:bg-[#F5F1E8]/95 dark:border dark:border-[#3F3F46] dark:px-1.5"
                />
              </div>
              <h2
                id="quick-auth-title"
                className="font-display text-2xl font-black text-[#1C1917] dark:text-[#F4F4F5]"
              >
                Đăng Nhập Deep Learning
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Chào mừng bạn quay trở lại! Vui lòng nhập thông tin tài khoản của bạn để tiếp tục:
              </p>
            </div>

            {/* FORM ĐĂNG NHẬP CHÍNH */}
            <form onSubmit={handleQuickSubmit} className="space-y-4 pt-1">
              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#FECDD3] dark:border-[#E11D48]/35 text-xs font-semibold text-[#BE123C] dark:text-[#FDA4AF] leading-relaxed"
                >
                  ⚠️ {error}
                </div>
              )}

              <UiverseFloatingInput
                label="Email hoặc Username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                autoFocus
              />

              <UiverseFloatingInput
                label="Mật khẩu"
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="p-1.5 text-[#78716C] hover:text-[#1C1917] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5] cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              {lockSecsLeft > 0 && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#FECDD3] dark:border-[#E11D48]/35 text-xs font-mono font-bold text-[#BE123C] dark:text-[#FDA4AF] tabular-nums"
                >
                  🔒 Khóa đăng nhập tạm thời {lockSecsLeft}s do nhập sai nhiều lần.
                </div>
              )}

              {failedLoginCount >= 3 && (
                <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/15 border border-[#D97706]/40 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#B45309] dark:text-[#FBBF24]">
                      🛡️ Xác minh: {mathChallenge.prompt}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        refreshMathChallenge();
                        setMathAns('');
                      }}
                      aria-label="Đổi phép tính bảo mật"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFFDF9] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] text-[10px] font-semibold text-[#57534E] dark:text-[#D4D4D8] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Đổi
                    </button>
                  </div>
                  <UiverseFloatingInput
                    label="Kết quả phép tính"
                    inputMode="numeric"
                    value={mathAns}
                    onChange={(e) => setMathAns(e.target.value)}
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-xs pt-1">
                <UiverseSvgCheckbox
                  checked={remember}
                  onChange={setRemember}
                  label="Ghi nhớ thiết bị này"
                />
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullAuth('login');
                  }}
                  className="text-[#EA580C] dark:text-[#FB923C] hover:underline font-semibold cursor-pointer"
                >
                  Cổng đầy đủ →
                </button>
              </div>

              {turnstile.challenge}
              <div className="pt-2">
                <UiverseMagicButton
                  type="submit"
                  size="md"
                  className="w-full"
                  disabled={loading || lockSecsLeft > 0 || !turnstile.ready}
                >
                  {lockSecsLeft > 0
                    ? `🔒 Đang khóa (${lockSecsLeft}s)`
                    : loading
                    ? 'Đang xác thực...'
                    : 'Đăng nhập ngay'}
                </UiverseMagicButton>
              </div>
            </form>

            <GoogleSignInButton onBeforeStart={() => setError('')} />

            {demoJudgeEnabled && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
                <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  🏅 Dùng thử nhanh Ban Giám Khảo:
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={async () => {
                      const r = await loginAsJudgeDemo('STUDENT');
                      if (r.success) onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                  >
                    🎓 Demo Học sinh
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={async () => {
                      const r = await loginAsJudgeDemo('TEACHER');
                      if (r.success) onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer disabled:opacity-50"
                  >
                    👩‍🏫 Demo Giáo viên
                  </button>
                </div>
              </div>
            )}

            {/* Chuyển sang đăng ký tài khoản */}
            <div className="border-t border-[#E6E0D4] dark:border-[#27272A] pt-4 text-center text-xs text-[#57534E] dark:text-[#A1A1AA] space-y-1">
              <div>
                Chưa có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullAuth('register');
                  }}
                  className="text-[#F97316] dark:text-[#FB923C] font-bold hover:underline cursor-pointer"
                >
                  Đăng ký Học sinh THPT
                </button>
              </div>
              <div>
                Dành cho giáo viên:{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullAuth('teacher_register');
                  }}
                  className="text-[#059669] dark:text-[#34D399] font-bold hover:underline cursor-pointer"
                >
                  Đăng ký Cổng Giáo Viên (LMS)
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
