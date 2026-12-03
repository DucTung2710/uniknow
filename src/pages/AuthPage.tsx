import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Sparkles,
  Lock,
  CheckCircle2,
  Eye,
  EyeOff,
  Award,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseFloatingInput,
  UiversePasswordMeter,
  UiverseSvgCheckbox,
  UiverseGlassModal,
} from '../components/uiverse';
import { KienMascot } from '../components/mascot/KienMascot';
import { FptBrandBadge, FptSchoolLogo } from '../components/branding/FptBrandMark';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { useTurnstile } from '../components/auth/TurnstileChallenge';
import { TeacherProofUploadField } from '../components/teacher/TeacherProofUploadField';
import { PrivacyPolicyModal } from '../components/layout/PrivacyPolicyModal';
import { parseTeacherClassTags, removeTeacherClassTag } from '../utils/uiHelpers';
import type { TextbookSet, ClientUser, TeacherProofDocumentType } from '../types';

export const AuthPage: React.FC = () => {
  const {
    login,
    demoJudgeEnabled,
    loginAsJudgeDemo,
    registerStudent,
    registerTeacherCanvaFlow,
    subjects,
    submitFairnessAppeal,
    failedLoginCount,
    lockoutUntilMs,
    mathChallenge,
    refreshMathChallenge,
    addToast,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'teacher_register'>(() => {
    try {
      const saved = sessionStorage.getItem('dl_auth_initial_mode');
      if (saved === 'login' || saved === 'register' || saved === 'teacher_register') {
        sessionStorage.removeItem('dl_auth_initial_mode');
        return saved;
      }
    } catch {}
    return 'login';
  });

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('dl_auth_initial_mode');
      if (saved === 'login' || saved === 'register' || saved === 'teacher_register') {
        sessionStorage.removeItem('dl_auth_initial_mode');
        setMode(saved);
      }
    } catch {}
  }, []);

  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [loginError, setLoginError] = useState('');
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

  const submittingRef = useRef(false);
  const [bannedModalUser, setBannedModalUser] = useState<ClientUser | null>(null);
  const [appealReason, setAppealReason] = useState('');

  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotShowPass, setForgotShowPass] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotInfoMessage, setForgotInfoMessage] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [resetSuccessBanner, setResetSuccessBanner] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const turnstile = useTurnstile(mode === 'teacher_register' ? 'register_teacher' : mode === 'register' ? 'register' : 'login');
  const forgotTurnstile = useTurnstile(forgotStep === 1 ? 'forgot_password' : 'reset_password');

  const openForgotModal = () => {
    setForgotError('');
    setForgotInfoMessage('');
    setDevOtpPreview('');
    setForgotOtp('');
    setForgotNewPassword('');
    setForgotStep(1);
    forgotTurnstile.reset();
    if (loginId.trim().includes('@')) {
      setForgotEmail(loginId.trim());
    }
    setForgotModalOpen(true);
  };

  const handleRequestOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotBusy || !forgotTurnstile.ready) return;
    setForgotError('');
    const cleanEmail = forgotEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setForgotError('Vui lòng nhập địa chỉ Email hợp lệ đã đăng ký tài khoản.');
      return;
    }
    setForgotBusy(true);
    try {
      const resp = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, turnstileToken: forgotTurnstile.token }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        devOtpPreview?: string;
        error?: string;
      };
      if (!resp.ok || data.success === false) {
        setForgotError(
          data.error || 'Không thể gửi mã xác thực lúc này. Vui lòng thử lại sau.'
        );
        return;
      }
      setForgotInfoMessage(
        data.message ||
          'Nếu email tồn tại trong hệ thống, mã xác thực 6 số đã được gửi (hiệu lực 10 phút).'
      );
      setDevOtpPreview(typeof data.devOtpPreview === 'string' ? data.devOtpPreview : '');
      setForgotStep(2);
    } catch {
      setForgotError('Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối mạng.');
    } finally {
      setForgotBusy(false);
      forgotTurnstile.reset();
    }
  };

  const handleConfirmResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotBusy || !forgotTurnstile.ready) return;
    setForgotError('');
    const cleanEmail = forgotEmail.trim();
    const cleanOtp = forgotOtp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setForgotError('Vui lòng nhập đúng mã xác thực OTP gồm 6 chữ số.');
      return;
    }
    if (forgotNewPassword.length < 6) {
      setForgotError('Mật khẩu mới cần có độ dài tối thiểu 6 ký tự.');
      return;
    }
    setForgotBusy(true);
    try {
      const resp = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          otp: cleanOtp,
          newPassword: forgotNewPassword,
          turnstileToken: forgotTurnstile.token,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !data.success) {
        setForgotError(data.error || 'Mã OTP không chính xác hoặc đã hết hạn.');
        return;
      }
      const msg = data.message || 'Đã đặt lại mật khẩu thành công!';
      addToast('success', msg, 'Vui lòng đăng nhập bằng mật khẩu mới.');
      setResetSuccessBanner(`${msg} Email đã được điền sẵn bên dưới.`);
      setLoginId(cleanEmail);
      setLoginPass('');
      setLoginError('');
      setForgotModalOpen(false);
      setForgotOtp('');
      setForgotNewPassword('');
      setDevOtpPreview('');
    } catch {
      setForgotError('Không thể kết nối máy chủ để đặt lại mật khẩu.');
    } finally {
      setForgotBusy(false);
      forgotTurnstile.reset();
    }
  };

  const [regStep, setRegStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [schoolName, setSchoolName] = useState('THPT Chuyên FPT');
  const [className, setClassName] = useState('');
  const [schoolStudentCode, setSchoolStudentCode] = useState('');
  const textbookSet: TextbookSet = 'KNTT';
  const selectedSubjects = ['math10', 'lit10', 'eng10', 'hist10', 'phys10', 'chem10', 'cs10'];
  const [honorPledge, setHonorPledge] = useState(false);
  const [regError, setRegError] = useState('');

  const [tFullName, setTFullName] = useState('');
  const [tUsername, setTUsername] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tSchoolName, setTSchoolName] = useState('');
  const [tProvince, setTProvince] = useState('Hà Nội');
  const [tPrimarySubject, setTPrimarySubject] = useState('math10');
  const [tClassesInput, setTClassesInput] = useState('THPT-A1, THPT-A5');
  const [tExpYears, setTExpYears] = useState(5);
  const [tShowPass, setTShowPass] = useState(false);
  const [tProofDocType, setTProofDocType] = useState<TeacherProofDocumentType>('TEACHER_ID_CARD');
  const [tProofImageDataUrl, setTProofImageDataUrl] = useState('');
  const [tNote, setTNote] = useState('');
  const [tError, setTError] = useState('');

  const handleTeacherRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || authBusy || !turnstile.ready) return;
    setTError('');
    if (tFullName.trim().split(/\s+/).length < 2) {
      setTError('Vui lòng nhập họ và tên Giáo viên có ít nhất 2 từ.');
      return;
    }
    if (tUsername.trim().length < 3) {
      setTError('Username định danh Giáo viên cần từ 3 ký tự trở lên.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tEmail.trim())) {
      setTError('Vui lòng nhập địa chỉ Email hợp lệ.');
      return;
    }
    if (tPassword.length < 8) {
      setTError('Mật khẩu bảo mật cần tối thiểu 8 ký tự.');
      return;
    }
    if (!tSchoolName.trim()) {
      setTError('Vui lòng nhập tên Trường THPT đang công tác.');
      return;
    }

    submittingRef.current = true;
    setAuthBusy(true);
    let res: Awaited<ReturnType<typeof registerTeacherCanvaFlow>>;
    try {
      res = await registerTeacherCanvaFlow({
        turnstileToken: turnstile.token,
        fullName: tFullName,
        username: tUsername,
        email: tEmail,
        password: tPassword,
        phoneNumber: '0900000000',
        schoolName: tSchoolName,
        provinceCity: tProvince,
        primarySubjectId: tPrimarySubject,
        assignedClassNames: tClassesInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        yearsOfExperience: tExpYears,
        proofDocType: tProofDocType,
        proofImageDataUrl: tProofImageDataUrl,
        portfolioOrNote: tNote,
      });
    } finally {
      submittingRef.current = false;
      setAuthBusy(false);
      turnstile.reset();
    }

    if (!res.success && res.error) {
      setTError(res.error);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || authBusy || !turnstile.ready) return;
    setLoginError('');
    setResetSuccessBanner('');
    if (lockSecsLeft > 0) {
      setLoginError(`Tạm khóa đăng nhập ${lockSecsLeft} giây để chống dò mật khẩu.`);
      return;
    }
    if (!loginId.trim()) {
      setLoginError('Vui lòng nhập Email hoặc Username.');
      return;
    }
    if (!loginPass) {
      setLoginError('Vui lòng nhập mật khẩu.');
      return;
    }
    if (failedLoginCount >= 3 && !mathAns.trim()) {
      setLoginError('Vui lòng giải phép tính bảo mật trước khi đăng nhập.');
      return;
    }

    submittingRef.current = true;
    setAuthBusy(true);
    let res: Awaited<ReturnType<typeof login>>;
    try {
      res = await login(loginId, loginPass, rememberDevice, mathAns, turnstile.token);
    } finally {
      submittingRef.current = false;
      setAuthBusy(false);
      turnstile.reset();
    }
    if (!res.success) {
      setMathAns('');
      if (res.isBanned && res.bannedUser) {
        setBannedModalUser(res.bannedUser);
      } else {
        setLoginError(res.error || 'Đăng nhập thất bại.');
      }
    }
  };

  const handleNextStep1 = () => {
    setRegError('');
    if (fullName.trim().split(/\s+/).length < 2) {
      setRegError('Họ và tên thật phải bao gồm ít nhất 2 từ.');
      return;
    }
    if (username.trim().length < 3) {
      setRegError('Username phải từ 3 ký tự trở lên.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setRegError('Nhập lại địa chỉ Email hợp lệ.');
      return;
    }
    if (email.trim().toLowerCase() === 'quantri.deeplearning@thpt-fpt.edu.vn') {
      setRegError('Email này dành cho Quản trị viên. Hãy dùng Email khác.');
      return;
    }
    if (password.length < 8) {
      setRegError('Mật khẩu phải có độ dài tối thiểu 8 ký tự.');
      return;
    }
    if (password !== confirmPass) {
      setRegError('Nhập lại mật khẩu xác nhận cho khớp.');
      return;
    }
    setRegStep(2);
  };

  const handleCompleteRegister = async () => {
    if (submittingRef.current || authBusy || !turnstile.ready) return;
    setRegError('');
    if (!honorPledge) {
      setRegError('Bạn cần tích chọn đồng ý tuân thủ Luật Công Bằng của Deep Learning.');
      return;
    }
    submittingRef.current = true;
    setAuthBusy(true);
    let res: Awaited<ReturnType<typeof registerStudent>>;
    try {
      res = await registerStudent({
        turnstileToken: turnstile.token,
        fullName,
        username,
        email,
        password,
        schoolName,
        className,
        schoolStudentCode: schoolStudentCode.trim() || undefined,
        textbookSet,
        selectedSubjects,
      });
    } finally {
      submittingRef.current = false;
      setAuthBusy(false);
      turnstile.reset();
    }
    if (!res.success) {
      setRegError(res.error || 'Không thể đăng ký tài khoản.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-76px)] py-8 sm:py-12 px-4 sm:px-6 flex items-center justify-center bg-dot-grid">
      <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* LEFT COLUMN: DEEPTRACK EDITORIAL STORY PANEL */}
        <div className="order-last lg:order-first lg:col-span-5 flex flex-col justify-between p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#FFF7ED] via-[#FFFDF9] to-[#FAF7F2] dark:from-[#18181B] dark:via-[#18181B] dark:to-[#202024] border border-[#E6E0D4] dark:border-[#27272A] shadow-[0_18px_40px_-14px_rgba(120,105,80,0.14)] space-y-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FptBrandBadge label="TRƯỜNG PHỔ THÔNG FPT · FSCHOOL" compact />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFEDD5] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/40 text-[#C2410C] dark:text-[#FB923C] font-mono text-[10px] font-bold uppercase">
                <Sparkles className="w-3 h-3" />
                GDPT 2018
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <KienMascot
                expression={mode === 'login' ? 'wave' : mode === 'register' ? 'praise' : 'guide'}
                size={84}
                interactive
              />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] leading-tight">
                  Cùng học với{' '}
                  <span className="text-[#F97316] dark:text-[#FB923C]">Deep Learning</span>
                </h1>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                  Luyện đề, ôn tập và thi đấu cùng bạn bè.
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
              Mọi tài khoản học sinh được khởi tạo công bằng ở mức{' '}
              <strong className="text-[#1C1917] dark:text-[#F4F4F5]">1200 ELO</strong> và khiên{' '}
              <strong className="text-[#059669] dark:text-[#34D399]">Trust Score 100%</strong>. Tài
              khoản Giáo viên và Super Admin tách biệt hoàn toàn khỏi Bảng Xếp Hạng học sinh.
            </p>

            {/* Quick Bento Metrics Strip */}
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="p-3 rounded-xl bg-[#FFFDF9]/90 dark:bg-[#27272A]/80 border border-[#E6E0D4] dark:border-[#3F3F46] text-center">
                <div className="font-mono text-base font-extrabold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                  1200
                </div>
                <div className="text-[10px] font-semibold text-[#78716C] dark:text-[#A1A1AA] mt-0.5">
                  ELO Khởi Điểm
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#FFFDF9]/90 dark:bg-[#27272A]/80 border border-[#E6E0D4] dark:border-[#3F3F46] text-center">
                <div className="font-mono text-base font-extrabold text-[#059669] dark:text-[#34D399] tabular-nums">
                  100%
                </div>
                <div className="text-[10px] font-semibold text-[#78716C] dark:text-[#A1A1AA] mt-0.5">
                  Trust Shield
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#FFFDF9]/90 dark:bg-[#27272A]/80 border border-[#E6E0D4] dark:border-[#3F3F46] text-center">
                <div className="font-mono text-base font-extrabold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                  0₫
                </div>
                <div className="text-[10px] font-semibold text-[#78716C] dark:text-[#A1A1AA] mt-0.5">
                  Phi thương mại
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-5 border-t border-[#E6E0D4] dark:border-[#27272A]">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C] uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>3 Trụ Cột Công Bằng Học Thuật</span>
            </div>

            <div className="space-y-2.5 text-xs text-[#57534E] dark:text-[#A1A1AA]">
              <div className="p-3 rounded-xl bg-[#FFFDF9]/90 dark:bg-[#27272A]/75 border border-[#E6E0D4] dark:border-[#3F3F46] flex items-start gap-2.5">
                <Award className="w-4 h-4 text-[#F97316] dark:text-[#FB923C] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    1. Khởi tạo bình đẳng tuyệt đối
                  </div>
                  <p className="mt-0.5 leading-relaxed">
                    Không có cơ chế nạp thẻ tăng điểm hay mua vật phẩm gian lận trong thi đấu.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FFFDF9]/90 dark:bg-[#27272A]/75 border border-[#E6E0D4] dark:border-[#3F3F46] flex items-start gap-2.5">
                <Layers className="w-4 h-4 text-[#F97316] dark:text-[#FB923C] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    2. Đề thi đẳng cấu độc lập
                  </div>
                  <p className="mt-0.5 leading-relaxed">
                    Tự động biến thiên tham số và hoán vị đáp án theo định danh riêng của từng thí
                    sinh.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FFFDF9]/90 dark:bg-[#27272A]/75 border border-[#E6E0D4] dark:border-[#3F3F46] flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    3. Phiên đăng nhập bảo mật chuẩn thực tế
                  </div>
                  <p className="mt-0.5 leading-relaxed">
                    Hỗ trợ lưu phiên an toàn trên thiết bị tin cậy và bảo vệ danh tính thí sinh.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: AUTH FORM CARD */}
        <UiverseSpotlightBentoCard className="order-first lg:order-last lg:col-span-7">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6E0D4] dark:border-[#27272A]">
              <div className="flex items-center gap-2 min-w-0">
                <FptSchoolLogo className="h-5 w-auto" />
                <span className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-[#C2410C] dark:text-[#FDBA74] truncate">
                  FPT School Academic ID
                </span>
              </div>
              {mode !== 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLoginError('');
                    setRegError('');
                    setTError('');
                  }}
                  className="text-xs font-bold text-[#F97316] dark:text-[#FB923C] hover:underline cursor-pointer"
                >
                  ← Quay lại Đăng nhập
                </button>
              )}
            </div>

            {mode === 'login' ? (
              <div className="space-y-5 pt-1">
                {resetSuccessBanner && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-700/60 text-xs font-semibold text-[#047857] dark:text-[#34D399]"
                  >
                    ✅ {resetSuccessBanner}
                  </div>
                )}
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <UiverseFloatingInput
                    label="Email hoặc tên đăng nhập"
                    autoComplete="username"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    error={loginError && !loginId ? loginError : undefined}
                  />

                  <UiverseFloatingInput
                    label="Mật khẩu"
                    autoComplete="current-password"
                    type={showPass ? 'text' : 'password'}
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    error={loginError}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="text-xs font-mono font-semibold text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer px-2 py-1 flex items-center gap-1"
                      >
                        {showPass ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{showPass ? 'ẨN' : 'HIỆN'}</span>
                      </button>
                    }
                  />

                  {lockSecsLeft > 0 && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/50 text-xs font-mono font-bold text-[#BE123C] dark:text-[#FDA4AF] tabular-nums"
                    >
                      🔒 Khóa đăng nhập tạm thời {lockSecsLeft}s do nhập sai nhiều lần (Brute-Force Shield).
                    </div>
                  )}

                  {failedLoginCount >= 3 && (
                    <div className="p-3.5 rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/15 border border-[#D97706]/40 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
                          🛡️ XÁC MINH BẢO MẬT (CỔNG CHỐNG BOT): {mathChallenge.prompt}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            refreshMathChallenge();
                            setMathAns('');
                          }}
                          aria-label="Đổi phép tính bảo mật"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] text-[11px] font-semibold text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316] cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Đổi
                        </button>
                      </div>
                      <UiverseFloatingInput
                        label="Nhập kết quả phép tính bảo mật"
                        inputMode="numeric"
                        value={mathAns}
                        onChange={(e) => setMathAns(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <UiverseSvgCheckbox
                      checked={rememberDevice}
                      onChange={setRememberDevice}
                      label="Ghi nhớ thiết bị này"
                    />
                    <button
                      type="button"
                      onClick={openForgotModal}
                      className="text-xs font-bold text-[#F97316] dark:text-[#FB923C] hover:underline cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>

                  {turnstile.challenge}
                  <div className="pt-1">
                    <UiverseMagicButton
                      type="submit"
                      size="lg"
                      disabled={lockSecsLeft > 0 || authBusy || !turnstile.ready}
                      className="w-full"
                    >
                      <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {lockSecsLeft > 0
                          ? `Đang khóa (${lockSecsLeft}s)`
                          : 'Đăng nhập tài khoản'}
                      </span>
                    </UiverseMagicButton>
                  </div>
                </form>

                <GoogleSignInButton onBeforeStart={() => setLoginError('')} />

                {demoJudgeEnabled && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
                    <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      🏅 Trải nghiệm nhanh cho Ban Giám Khảo (1 chạm):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void loginAsJudgeDemo('STUDENT')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                      >
                        🎓 Demo Học sinh (Đã vào lớp)
                      </button>
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void loginAsJudgeDemo('TEACHER')}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer disabled:opacity-50"
                      >
                        👩‍🏫 Demo Giáo viên (LMS)
                      </button>
                    </div>
                  </div>
                )}

                <div className="border-t border-[#E6E0D4] dark:border-[#27272A] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  <span>
                    Chưa có tài khoản?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setLoginError('');
                        setMode('register');
                      }}
                      className="text-[#F97316] dark:text-[#FB923C] font-bold hover:underline cursor-pointer"
                    >
                      Đăng ký Học sinh THPT
                    </button>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginError('');
                      setMode('teacher_register');
                    }}
                    className="text-[#059669] dark:text-[#34D399] font-bold hover:underline cursor-pointer"
                  >
                    Đăng ký Cổng Giáo Viên (LMS)
                  </button>
                </div>
              </div>
            ) : mode === 'teacher_register' ? (
              <form onSubmit={handleTeacherRegisterSubmit} className="space-y-4 pt-1">
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] text-xs text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed">
                  <strong className="text-[#059669] dark:text-[#34D399]">
                    👩‍🏫 Cổng Đăng Ký Giáo Viên THPT (Teacher LMS):
                  </strong>{' '}
                  Khởi tạo Lớp học Cấp 3 (THPT), cấp mã mời học sinh, giao đề Đẳng cấu và chấm điểm
                  theo thang Rubric chuẩn GDPT 2018.
                </div>

                {tError && (
                  <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/50 text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
                    ⚠️ {tError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <UiverseFloatingInput
                    label="Họ và tên giáo viên"
                    value={tFullName}
                    onChange={(e) => setTFullName(e.target.value)}
                  />
                  <UiverseFloatingInput
                    label="Tên đăng nhập giáo viên"
                    value={tUsername}
                    onChange={(e) => setTUsername(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <UiverseFloatingInput
                    label="Địa chỉ Email Giáo viên"
                    type="email"
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                  />
                  <UiverseFloatingInput
                    label="Mật khẩu (tối thiểu 8 ký tự)"
                    type={tShowPass ? 'text' : 'password'}
                    value={tPassword}
                    onChange={(e) => setTPassword(e.target.value)}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setTShowPass(!tShowPass)}
                        aria-label={tShowPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="text-xs font-mono font-semibold text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer px-2 py-1 flex items-center gap-1"
                      >
                        {tShowPass ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{tShowPass ? 'ẨN' : 'HIỆN'}</span>
                      </button>
                    }
                  />
                </div>

                <UiversePasswordMeter password={tPassword} />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                  <div>
                    <UiverseFloatingInput
                      label="Trường THPT đang công tác"
                      value={tSchoolName}
                      onChange={(e) => setTSchoolName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <UiverseFloatingInput
                      label="Các lớp phụ trách (cách nhau dấu phẩy)"
                      value={tClassesInput}
                      onChange={(e) => setTClassesInput(e.target.value)}
                    />
                    {parseTeacherClassTags(tClassesInput).length > 0 && (
                      <div
                        aria-label="Danh sách lớp phụ trách đã nhận diện"
                        className="flex flex-wrap items-center gap-1.5 pt-0.5"
                      >
                        {parseTeacherClassTags(tClassesInput).map((cls) => (
                          <span
                            key={cls}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFEDD5] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/40 font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FB923C]"
                          >
                            <span>{cls}</span>
                            <button
                              type="button"
                              aria-label={`Xóa lớp ${cls}`}
                              onClick={() =>
                                setTClassesInput((prev) => removeTeacherClassTag(prev, cls))
                              }
                              className="ml-0.5 hover:text-[#BE123C] dark:hover:text-[#FDA4AF] cursor-pointer leading-none font-bold"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
                  <div>
                    <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] block mb-1">
                      Môn giảng dạy chính
                    </label>
                    <select
                      aria-label="Chọn môn giảng dạy chính"
                      value={tPrimarySubject}
                      onChange={(e) => setTPrimarySubject(e.target.value)}
                      className="w-full h-[50px] rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] focus:border-[#F97316] outline-none"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <UiverseFloatingInput
                      label="Tỉnh / Thành phố"
                      value={tProvince}
                      onChange={(e) => setTProvince(e.target.value)}
                    />
                  </div>
                  <div>
                    <UiverseFloatingInput
                      label="Số năm kinh nghiệm"
                      type="number"
                      value={String(tExpYears)}
                      onChange={(e) => setTExpYears(Number(e.target.value) || 1)}
                    />
                  </div>
                </div>

                <TeacherProofUploadField
                  proofDocType={tProofDocType}
                  onChangeDocType={setTProofDocType}
                  proofImageDataUrl={tProofImageDataUrl}
                  onChangeImageDataUrl={setTProofImageDataUrl}
                  note={tNote}
                  onChangeNote={setTNote}
                  errorSetter={setTError}
                />

                {turnstile.challenge}
                <div className="flex justify-end pt-2">
                  <UiverseMagicButton type="submit" variant="emerald" size="lg" disabled={authBusy || !turnstile.ready}>
                    Tạo tài khoản giáo viên
                  </UiverseMagicButton>
                </div>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { step: 1, title: '1. Tài khoản' },
                    { step: 2, title: '2. Lớp' },
                    { step: 3, title: '3. Cam kết' },
                  ].map((s) => (
                    <div
                      key={s.step}
                      className={`p-2.5 rounded-xl border text-center text-xs font-semibold flex items-center justify-center gap-1.5 ${
                        regStep === s.step
                          ? 'border-[#F97316] bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C]'
                          : regStep > s.step
                          ? 'border-[#059669]/50 bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399]'
                          : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#27272A]/70 text-[#686259] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {regStep > s.step && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      <span>{s.title}</span>
                    </div>
                  ))}
                </div>

                {regError && (
                  <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/50 text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
                    ⚠️ {regError}
                  </div>
                )}

                {regStep === 1 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <UiverseFloatingInput
                        label="Họ và tên học sinh"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                      <UiverseFloatingInput
                        label="Tên đăng nhập (ít nhất 3 ký tự)"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                      />
                    </div>

                    <UiverseFloatingInput
                      label="Địa chỉ Email học sinh"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <UiverseFloatingInput
                        label="Mật khẩu"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <UiverseFloatingInput
                        label="Xác nhận mật khẩu"
                        type="password"
                        value={confirmPass}
                        onChange={(e) => setConfirmPass(e.target.value)}
                      />
                    </div>

                    <UiversePasswordMeter password={password} />

                    <div className="flex justify-end pt-2">
                      <UiverseMagicButton onClick={handleNextStep1}>
                        Tiếp tục: Chọn lớp →
                      </UiverseMagicButton>
                    </div>
                  </div>
                )}

                {regStep === 2 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <UiverseFloatingInput
                        label="Trường THPT"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                      />
                      <UiverseFloatingInput
                        label="Lớp học (ví dụ: 10A2, 11A1, 12B3)"
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                      />
                      <UiverseFloatingInput
                        label="Mã số HS nhà trường cấp (nếu có)"
                        value={schoolStudentCode}
                        onChange={(e) => setSchoolStudentCode(e.target.value.toUpperCase())}
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-[#3F3B36] dark:text-[#D4D4D8]">
                        Bộ Sách Giáo Khoa Cấp 3 (THPT) Mặc định:
                      </label>
                      <div className="p-3 rounded-xl border border-[#F97316] bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C] flex items-center justify-between gap-3 text-xs font-semibold">
                        <div>
                          <div className="font-bold">KNTT</div>
                          <div className="text-[11px] font-normal opacity-90 mt-0.5">
                            Kết nối tri thức
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F97316] text-white shrink-0">
                          Mặc định
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <UiverseNeoBrutalButton
                        accent="indigo"
                        size="sm"
                        onClick={() => setRegStep(1)}
                      >
                        ← Quay lại
                      </UiverseNeoBrutalButton>
                      <UiverseMagicButton onClick={() => setRegStep(3)}>
                        Tiếp tục: Cam kết học tập →
                      </UiverseMagicButton>
                    </div>
                  </div>
                )}

                {regStep === 3 && (
                  <div className="space-y-4">
                    {turnstile.challenge}
                    <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#F97316]/40 space-y-2.5 text-xs text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed">
                      <div className="font-bold text-sm text-[#F97316] dark:text-[#FB923C]">
                        📜 Bản Cam Kết Danh Dự &amp; Liêm Chính Học Thuật (Academic Integrity Pledge)
                      </div>
                      <p>
                        1. Không mở tab khác, không sử dụng công cụ giải bài hộ trong phòng thi xếp
                        hạng ELO.
                      </p>
                      <p>
                        2. Không tạo tài khoản phụ (Clone) để dàn xếp tỉ số trong Giao lưu Học thuật Đối kháng
                        1-1.
                      </p>
                      <p>
                        3. Mọi hành vi phản xạ bất thường (dưới 3 giây cho câu Vận dụng cao) sẽ được
                        hệ thống Telemetry gửi về Trung tâm Thẩm định Bất thường.
                      </p>
                    </div>

                    <UiverseSvgCheckbox
                      checked={honorPledge}
                      onChange={setHonorPledge}
                      label="Tôi đã đọc và đồng ý tuân thủ Luật Công Bằng của Deep Learning."
                    />

                    <div className="flex items-center justify-between pt-2">
                      <UiverseNeoBrutalButton
                        accent="indigo"
                        size="sm"
                        onClick={() => setRegStep(2)}
                      >
                        ← Quay lại Bước 2
                      </UiverseNeoBrutalButton>
                      <UiverseMagicButton variant="emerald" onClick={handleCompleteRegister} disabled={authBusy || !turnstile.ready}>
                        ✨ Tạo tài khoản học sinh
                      </UiverseMagicButton>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-[#E6E0D4]/70 dark:border-[#27272A] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
              <span>Tuân thủ quy chuẩn an toàn dữ liệu học đường THPT</span>
              <button
                type="button"
                onClick={() => setPrivacyModalOpen(true)}
                className="font-semibold text-[#059669] dark:text-[#34D399] hover:underline cursor-pointer"
              >
                🛡️ Bảo mật dữ liệu (NĐ 13/2023)
              </button>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      </div>

      {/* Self-Service OTP Password Recovery Modal */}
      <UiverseGlassModal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        title="Khôi Phục Mật Khẩu Qua Email Trường"
      >
        <div className="space-y-4 text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8]">
          {forgotError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs font-semibold text-[#BE123C] dark:text-[#FDA4AF]"
            >
              ⚠️ {forgotError}
            </div>
          )}

          {forgotStep === 1 ? (
            <form onSubmit={handleRequestOtpSubmit} className="space-y-4">
              {forgotTurnstile.challenge}
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                Nhập địa chỉ Email đã đăng ký với nhà trường để nhận mã xác thực OTP 6 chữ số (hiệu lực 10 phút). Nếu quên cả Email, học sinh có thể nhờ Giáo viên phụ trách lớp cấp lại mật khẩu trực tiếp trên lớp.
              </p>
              <UiverseFloatingInput
                label="Email trường học đã đăng ký"
                type="email"
                autoComplete="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                autoFocus
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] cursor-pointer"
                >
                  Hủy
                </button>
                <UiverseMagicButton type="submit" size="sm" disabled={forgotBusy || !forgotTurnstile.ready}>
                  {forgotBusy ? '⏳ Đang gửi mã...' : '📨 Gửi mã xác thực OTP'}
                </UiverseMagicButton>
              </div>
            </form>
          ) : (
            <form onSubmit={handleConfirmResetSubmit} className="space-y-4">
              {forgotTurnstile.challenge}
              {forgotInfoMessage && (
                <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-700/60 text-xs text-[#047857] dark:text-[#34D399]">
                  📧 {forgotInfoMessage}
                </div>
              )}

              {devOtpPreview && (
                <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FDE68A] dark:border-amber-700/60 text-xs text-[#B45309] dark:text-[#FBBF24] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    🛠️ Chế độ Dev (chưa cấu hình SMTP): Mã OTP thử nghiệm là{' '}
                    <code className="font-mono font-extrabold text-sm px-1.5 py-0.5 rounded bg-[#FFFDF9] dark:bg-[#18181B] border border-[#FDBA74] select-all">
                      {devOtpPreview}
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={() => setForgotOtp(devOtpPreview)}
                    className="px-2.5 py-1 rounded-lg bg-[#F97316] text-white font-mono text-[11px] font-bold cursor-pointer"
                  >
                    Điền nhanh OTP
                  </button>
                </div>
              )}

              <UiverseFloatingInput
                label="Mã xác thực OTP (6 chữ số)"
                inputMode="numeric"
                maxLength={6}
                value={forgotOtp}
                onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                autoFocus
              />

              <UiverseFloatingInput
                label="Mật khẩu mới (tối thiểu 6 ký tự)"
                type={forgotShowPass ? 'text' : 'password'}
                autoComplete="new-password"
                value={forgotNewPassword}
                onChange={(e) => setForgotNewPassword(e.target.value)}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setForgotShowPass((v) => !v)}
                    aria-label={forgotShowPass ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                    className="text-xs font-mono font-semibold text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer px-2 py-1 flex items-center gap-1"
                  >
                    {forgotShowPass ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    <span>{forgotShowPass ? 'ẨN' : 'HIỆN'}</span>
                  </button>
                }
              />

              <UiversePasswordMeter password={forgotNewPassword} />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setForgotError('');
                    setForgotStep(1);
                  }}
                  className="text-xs font-bold text-[#57534E] dark:text-[#A1A1AA] hover:text-[#F97316] hover:underline cursor-pointer"
                >
                  ← Nhập lại Email / Gửi mã mới
                </button>
                <UiverseMagicButton
                  type="submit"
                  variant="emerald"
                  size="sm"
                  disabled={forgotBusy || !forgotTurnstile.ready}
                >
                  {forgotBusy ? '⏳ Đang xác nhận...' : '✓ Xác nhận đặt lại mật khẩu'}
                </UiverseMagicButton>
              </div>
            </form>
          )}
        </div>
      </UiverseGlassModal>

      {/* Decree 13/2023/NĐ-CP Student Data Privacy Policy Modal */}
      <PrivacyPolicyModal
        isOpen={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
      />

      {/* Modal for Banned Accounts with Appeal Form */}
      <UiverseGlassModal
        isOpen={!!bannedModalUser}
        onClose={() => setBannedModalUser(null)}
        title="Thông Báo Khóa Tài Khoản & Quyền Kháng Cáo"
        tone="danger"
      >
        {bannedModalUser && (
          <div className="space-y-4 text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8]">
            <div className="p-3.5 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/40 text-[#9F1239] dark:text-[#FB7185]">
              <div className="font-bold">Lý do khóa:</div>
              <div className="mt-1">{bannedModalUser.banReason}</div>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Theo Cơ chế Công bằng số 7, bạn có quyền gửi đơn kháng cáo trực tiếp tới Super Admin (
              <code className="text-[#B45309] dark:text-[#FBBF24] font-semibold">
                quantri.deeplearning@thpt-fpt.edu.vn
              </code>
              ) nếu có minh chứng sự cố mất mạng khách quan:
            </p>
            <UiverseFloatingInput
              label="Nhập giải trình kháng cáo và minh chứng sự cố..."
              value={appealReason}
              onChange={(e) => setAppealReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <UiverseMagicButton
                variant="amber"
                size="sm"
                onClick={() => {
                  if (!appealReason.trim()) return;
                  submitFairnessAppeal({
                    appealType: 'FALSE_POSITIVE_ANTICHEAT',
                    studentReason: `[Kháng cáo mở khóa từ ${bannedModalUser.email}]: ${appealReason}`,
                  });
                  setBannedModalUser(null);
                  setAppealReason('');
                }}
              >
                📨 Gửi Kháng Cáo (Appeal)
              </UiverseMagicButton>
            </div>
          </div>
        )}
      </UiverseGlassModal>
    </div>
  );
};
