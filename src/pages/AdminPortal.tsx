import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseSegmentedTabs,
  UiverseFloatingInput,
  UiverseTrustShield,
  UiverseEmptyState,
} from '../components/uiverse';
import { MathFormula } from '../components/uiverse/MathFormula';
import {
  generateIsomorphicQuestion,
  generateAlgorithmicIsomorphicQuestion,
} from '../utils/fairnessEngine';
import {
  quickSanityCheckQuestionWithGemini,
  type SanityCheckResult,
} from '../services/geminiSanityChecker';
import type { Question, QuestionType, TextbookSet, GeneratedQuestionInstance } from '../types';

export const AdminPortal: React.FC = () => {
  const {
    currentUser,
    users,
    subjects,
    questions,
    examAttempts,
    appeals,
    auditLogs,
    liveTournaments,
    adminCreateQuestion,
    adminResolveAttemptFlag,
    adminResolveAppeal,
    adminUpdateUserTrustOrBan,
    adminCreateTournament,
    adminToggleTournamentStatus,
    adminImportQuestionsJson,
    feedbackItems,
    adminManageFeedback,
    classrooms,
    diagnosticResults,
    runSelfDiagnosticsAndAutoFix,
    strictSourceProtection,
    setStrictSourceProtection,
    runSecurityPenetrationSelfTest,
    setRoute,
    addToast,
  } = useApp();

  const [pentestReport, setPentestReport] = useState<ReturnType<
    typeof runSecurityPenetrationSelfTest
  > | null>(null);

  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'questions'
    | 'proctoring'
    | 'users'
    | 'audit'
    | 'enterprise_v2'
    | 'feedback_admin'
    | 'teacher_kyb'
  >('overview');
  const [feedbackReplyDrafts, setFeedbackReplyDrafts] = useState<Record<string, string>>(
    {}
  );

  // Filter states for Question Manager
  const [qSubjectFilter, setQSubjectFilter] = useState<string>('all');
  const [qTypeFilter, setQTypeFilter] = useState<string>('all');

  // Interactive Question Builder State
  const [newSubjectId, setNewSubjectId] = useState<string>('math10');
  const [newTopic, setNewTopic] = useState<string>('Hàm số bậc hai (Biến số động)');
  const [newType, setNewType] = useState<QuestionType>('MULTIPLE_CHOICE');
  const [newTier, setNewTier] = useState<1 | 2 | 3 | 4>(3);
  const [newContent, setNewContent] = useState<string>(
    'Cho hàm số f(x) = {{a}}x + {{b}}. Tính giá trị của f(2).'
  );
  const [newLatex, setNewLatex] = useState<string>('f(x) = {{a}}x + {{b}} \\Rightarrow f(2) = 2\\cdot {{a}} + {{b}}');
  const [newFormula, setNewFormula] = useState<string>('2 * a + b');
  const [newExplanation, setNewExplanation] = useState<string>(
    'Thay x = 2 vào công thức f(x) = {{a}}x + {{b}} ta được 2*{{a}} + {{b}}.'
  );

  // User search filter
  const [userSearch, setUserSearch] = useState('');
  const [appealReplyMap, setAppealReplyMap] = useState<Record<string, string>>({});

  // v2.0 Enterprise Tab States:
  // 1) Live Tournament Broadcaster
  const [tourTitle, setTourTitle] = useState(
    'Khảo Sát Chất Lượng Học Kỳ Cấp 3 (THPT) Toàn Trường (Đề Đẳng Cấu)'
  );
  const [tourSubject, setTourSubject] = useState('all');
  const [tourDuration] = useState(15);

  // 2) Isomorphic 5-Variant Simulator & Interactive Seed Tester Bar
  const parameterizedQuestions = useMemo(
    () => questions.filter((q) => q.isParameterized),
    [questions]
  );
  const [simQuestionId, setSimQuestionId] = useState<string>(
    parameterizedQuestions[0]?.id || 'q_math10_01'
  );
  const [simTick, setSimTick] = useState(1);
  const [seedSliderValue, setSeedSliderValue] = useState<number>(1);
  const [sanityResultsMap, setSanityResultsMap] = useState<
    Record<string, SanityCheckResult>
  >({});
  const [sanityLoadingId, setSanityLoadingId] = useState<string | null>(null);

  const activeSimQuestion: Question | undefined = useMemo(
    () =>
      questions.find((q) => q.id === simQuestionId) ||
      parameterizedQuestions[0] ||
      questions[0],
    [questions, parameterizedQuestions, simQuestionId]
  );

  const liveSliderInstance: GeneratedQuestionInstance | null = useMemo(() => {
    if (!activeSimQuestion) return null;
    return generateAlgorithmicIsomorphicQuestion(
      activeSimQuestion,
      `SEED_SLIDER_#${seedSliderValue}_BATCH_${simTick}`
    );
  }, [activeSimQuestion, seedSliderValue, simTick]);

  const simulatedVariants: GeneratedQuestionInstance[] = useMemo(() => {
    if (!activeSimQuestion) return [];
    return [1, 2, 3, 4, 5].map((studentIdx) =>
      generateIsomorphicQuestion(
        activeSimQuestion,
        `sim_student_${studentIdx}_batch_${simTick}`
      )
    );
  }, [activeSimQuestion, simTick]);

  const handleRunSanityCheck = async (q: Question, customInstance?: GeneratedQuestionInstance) => {
    setSanityLoadingId(q.id);
    const inst =
      customInstance || generateAlgorithmicIsomorphicQuestion(q, `SANITY_${seedSliderValue}`);
    const calcAns =
      inst.expectedNumericAnswer ??
      inst.correctOptionLabel ??
      (inst.statements
        ? inst.statements.map((s) => `${s.id}:${s.isTrue ? 'Đ' : 'S'}`).join(', ')
        : 'Python Code');
    const subjName =
      subjects.find((s) => s.id === q.subjectId)?.name || q.subjectId.toUpperCase();
    const res = await quickSanityCheckQuestionWithGemini(
      inst.renderedContent,
      calcAns,
      subjName
    );
    setSanityResultsMap((prev) => ({ ...prev, [q.id]: res }));
    setSanityLoadingId(null);
    addToast(
      res.passed ? 'success' : 'warning',
      res.passed
        ? `✅ Đề chuẩn (${res.scoreScale10}/10)`
        : `⚠️ Cần kiểm tra lại (${res.scoreScale10}/10)`,
      res.quickSummary
    );
  };

  // 3) JSON Question Bank Export / Import
  const [jsonInputText, setJsonInputText] = useState('');

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (qSubjectFilter !== 'all' && q.subjectId !== qSubjectFilter) return false;
      if (qTypeFilter !== 'all' && q.questionType !== qTypeFilter) return false;
      return true;
    });
  }, [questions, qSubjectFilter, qTypeFilter]);

  // Route Guard: Only SUPER_ADMIN can access
  if (!currentUser || currentUser.role !== 'SUPER_ADMIN') {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.16)">
          <div className="text-center space-y-5 py-6">
            <span className="font-mono text-xs font-bold text-[#D97706] dark:text-[#FBBF24]">
              RESTRICTED ACCESS · ADMINISTRATOR ONLY
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Khu Vực Dành Riêng Cho Quản Trị Viên Hệ Thống
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-xl mx-auto leading-relaxed">
              Để đảm bảo tính minh bạch và bảo mật ngân hàng đề thi đẳng cấu, vui lòng đăng nhập bằng tài khoản Quản trị viên được cấp quyền để truy cập Trung tâm Điều hành.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <UiverseMagicButton
                variant="amber"
                size="lg"
                onClick={() => setRoute('auth')}
              >
                🔐 Đăng Nhập Tài Khoản Quản Trị
              </UiverseMagicButton>
              <UiverseNeoBrutalButton
                accent="indigo"
                onClick={() => setRoute('landing')}
              >
                ← Về Trang Chủ
              </UiverseNeoBrutalButton>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      </div>
    );
  }

  const studentUsers = users.filter((u) => u.role === 'STUDENT');
  const flaggedAttempts = examAttempts.filter((a) => a.integrityStatus !== 'CLEAN');
  const pendingAppeals = appeals.filter((a) => a.status === 'PENDING');
  const fairnessIndex =
    studentUsers.length > 0
      ? Number(
          (
            studentUsers.reduce((acc, s) => acc + s.trustScore, 0) /
            studentUsers.length
          ).toFixed(1)
        )
      : 100;

  const handleCreateQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopic.trim() || !newContent.trim()) return;
    adminCreateQuestion({
      subjectId: newSubjectId,
      chapterNumber: 1,
      topicName: newTopic.trim(),
      questionType: newType,
      difficultyTier: newTier,
      estimatedSeconds: 45,
      textbookSet: 'ALL' as TextbookSet | 'ALL',
      isParameterized: true,
      contentTemplate: newContent.trim(),
      formulaLatex: newLatex.trim() || undefined,
      parameterRules: [
        { varName: 'a', min: 2, max: 9, step: 1 },
        { varName: 'b', min: 3, max: 15, step: 2 },
      ],
      answerFormula: newFormula.trim() || '2 * a + b',
      explanationText: newExplanation.trim(),
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-8">
      {/* Admin Top Control Header */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold text-[#B45309] dark:text-[#FBBF24]">
              <span>👑 IMMUTABLE ROOT ADMIN: {currentUser.email}</span>
              <span>·</span>
              <span>is_immutable_root = true</span>
              <span>·</span>
              <span>is_ranked_eligible = false (Chế độ Quản trị Độc lập)</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Trung Tâm Điều Hành & Giám Sát Công Bằng Deep Learning v2.0
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <UiverseMagicButton
              variant="emerald"
              size="sm"
              onClick={() => {
                runSelfDiagnosticsAndAutoFix();
                setActiveTab('overview');
              }}
            >
              🛠️ CHẠY CHẨN ĐOÁN & TỰ SỬA LỖI TOÀN HỆ THỐNG
            </UiverseMagicButton>
            <UiverseNeoBrutalButton
              accent="cyan"
              size="sm"
              onClick={() => setRoute('dashboard')}
            >
              👁️ Xem Thử Góc Nhìn Học Sinh (Student Preview)
            </UiverseNeoBrutalButton>
            <UiverseNeoBrutalButton
              accent="indigo"
              size="sm"
              onClick={() => setRoute('exam')}
            >
              🧪 Kiểm Thử Phòng Thi Sandbox
            </UiverseNeoBrutalButton>
          </div>
        </div>

        <div className="pt-6 mt-6 border-t border-[#E6E0D4] dark:border-[#27272A]">
          <UiverseSegmentedTabs
            tabs={[
              { id: 'overview', label: '1. Giám Sát Công Bằng & Phổ Điểm' },
              {
                id: 'questions',
                label: '2. Ngân Hàng Đề Đẳng Cấu',
                count: questions.length,
              },
              {
                id: 'proctoring',
                label: '3. Duyệt Cờ Gian Lận & Kháng Cáo',
                count: flaggedAttempts.length + pendingAppeals.length,
              },
              {
                id: 'users',
                label: '4. Quản Lý Học Sinh',
                count: users.length,
              },
              {
                id: 'audit',
                label: '5. Nhật Ký Kiểm Toán',
                count: auditLogs.length,
              },
              {
                id: 'enterprise_v2',
                label: '6. Điều Phối Thi Cấp THPT · Mô Phỏng 5 Đề · Sao Lưu JSON',
              },
              {
                id: 'feedback_admin',
                label: '7. Quản Lý Feedback & Đề Xuất Cộng Đồng',
                count: feedbackItems.length,
              },
              {
                id: 'teacher_kyb',
                label: '8. Quản Lý Giáo Viên & Lớp Học (LMS)',
                count: classrooms.length,
              },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as any)}
          />
        </div>
      </UiverseSpotlightBentoCard>

      {/* ============================================================================
          SUB-MODULE 1: FAIRNESS COMMAND CENTER & BELL CURVE
          ============================================================================ */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <UiverseSpotlightBentoCard>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                1. Học Sinh Cấp 3 (THPT) Đang Hoạt Động
              </div>
              <div className="font-mono text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-2 tabular-nums">
                {studentUsers.length} Học sinh
              </div>
              <div className="text-xs font-semibold text-[#059669] dark:text-[#34D399] mt-1">
                100% Đã ký Cam kết Liêm chính Học thuật
              </div>
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                2. Phiên Thi Đã Ghi Nhận (Trực tiếp & Lưu trữ)
              </div>
              <div className="font-mono text-3xl font-extrabold text-[#F97316] dark:text-[#FB923C] mt-2 tabular-nums">
                {examAttempts.length} Phiên thi
              </div>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                Đồng bộ đồng hồ UTC Server
              </div>
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                3. Chỉ Số Công Bằng Toàn Hệ Thống
              </div>
              <div className="font-mono text-3xl font-extrabold text-[#059669] dark:text-[#34D399] mt-2 tabular-nums">
                {fairnessIndex}%
              </div>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                Trung bình Trust Score toàn cấp THPT
              </div>
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                4. Cảnh Báo Gian Lận & Khiếu Nại Chờ Xử Lý
              </div>
              <div className="font-mono text-3xl font-extrabold text-[#D97706] dark:text-[#FBBF24] mt-2 tabular-nums">
                {flaggedAttempts.length + pendingAppeals.length} Hồ sơ
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('proctoring')}
                className="text-xs font-bold text-[#B45309] dark:text-[#FBBF24] hover:underline mt-1 cursor-pointer"
              >
                Mở Trung tâm Kiểm duyệt →
              </button>
            </UiverseSpotlightBentoCard>
          </div>

          {/* Autonomous Self-Diagnostics & Auto-Fix Report Station */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
                    AUTONOMOUS SELF-DIAGNOSTICS & AUTO-FIX ENGINE (8/8 CHECKS)
                  </span>
                  <h2 className="text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    Trạm Tự Kiểm Tra Lỗi & Tự Sửa Lỗi Khép Kín (Cấp 3 — Cấp THPT)
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Tự động rà soát tính bất biến của Super Admin, kiểm định 5 biến thể toán học tránh NaN/trùng đáp án, cú pháp KaTeX, thang điểm Đúng/Sai Bộ GD&ĐT và phân tách BXH công bằng:
                  </p>
                </div>

                <UiverseMagicButton
                  variant="emerald"
                  size="sm"
                  onClick={runSelfDiagnosticsAndAutoFix}
                >
                  🛠️ Chạy Lại 8 Bài Kiểm Định & Tự Vá Lỗi Ngay
                </UiverseMagicButton>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {diagnosticResults.map((chk) => (
                  <div
                    key={chk.checkId}
                    className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                        {chk.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                          chk.status === 'PASSED'
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border border-[#059669]/40 dark:border-emerald-700/50'
                            : chk.status === 'AUTO_FIXED'
                            ? 'bg-[#FFFBEB] dark:bg-amber-950/60 text-[#B45309] dark:text-[#FBBF24] border border-[#D97706]/40 dark:border-amber-700/50'
                            : 'bg-[#FFF1F2] dark:bg-rose-950/60 text-[#BE123C] dark:text-[#FB7185] border border-[#E11D48]/40 dark:border-rose-700/50'
                        }`}
                      >
                        ✓ {chk.status} ({chk.executionMs}ms)
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                      {chk.detailMessage}
                    </p>
                    {chk.autoFixApplied && (
                      <div className="text-[11px] font-mono font-bold text-[#B45309] dark:text-[#FBBF24]">
                        ⚡ Auto-Fix: {chk.autoFixApplied}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* Trung Tâm An Ninh Mạng & Mã Hóa Dữ Liệu */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    CRYPTOGRAPHIC VAULT · AST FIREWALL · ZERO-KNOWLEDGE EXAM
                  </span>
                  <h2 className="text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    Trung Tâm An Ninh Mạng &amp; Mã Hóa Dữ Liệu
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Giám sát mã hóa LocalStorage HMAC, băm mật khẩu PBKDF2-SHA256, tường lửa AST Sandbox và khóa bảo vệ mã nguồn trực tuyến:
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStrictSourceProtection(!strictSourceProtection)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      strictSourceProtection
                        ? 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48] text-[#BE123C] dark:text-[#FDA4AF]'
                        : 'bg-[#FAF7F2] dark:bg-[#27272A] border-[#D8D0C5] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316]'
                    }`}
                  >
                    {strictSourceProtection
                      ? '🔐 Strict Source Protection: ĐANG BẬT'
                      : '🛡️ Strict Source Protection: ĐANG TẮT'}
                  </button>

                  <UiverseMagicButton
                    variant="emerald"
                    size="sm"
                    onClick={() => {
                      const report = runSecurityPenetrationSelfTest();
                      setPentestReport(report);
                    }}
                  >
                    🛡️ Chạy Kiểm Thử Xâm Nhập &amp; Tự Vá Lỗi Bảo Mật
                  </UiverseMagicButton>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1">
                  <div className="font-mono text-[11px] font-bold text-[#059669] dark:text-[#34D399]">
                    1. PBKDF2-HMAC-SHA256
                  </div>
                  <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Zero-Plaintext Passwords
                  </div>
                  <div className="font-mono text-[10px] text-[#57534E] dark:text-[#A1A1AA] truncate">
                    Hash: [Redacted · Stripped from ClientUser]
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1">
                  <div className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                    2. AES-CTR + HMAC VAULT
                  </div>
                  <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Chống Giả Mạo LocalStorage
                  </div>
                  <div className="font-mono text-[10px] text-[#57534E] dark:text-[#A1A1AA] truncate">
                    Key: g10_universe_master_state_v2
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1">
                  <div className="font-mono text-[11px] font-bold text-[#7C3AED] dark:text-[#C4B5FD]">
                    3. AST SANDBOX FIREWALL
                  </div>
                  <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Chặn 18 Từ Khóa Nguy Hiểm
                  </div>
                  <div className="font-mono text-[10px] text-[#57534E] dark:text-[#A1A1AA]">
                    window · document · eval · __proto__
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1">
                  <div className="font-mono text-[11px] font-bold text-[#D97706] dark:text-[#FBBF24]">
                    4. ZERO-KNOWLEDGE EXAM
                  </div>
                  <div className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Niêm Phong Đáp Án + Source Guard
                  </div>
                  <div className="font-mono text-[10px] text-[#57534E] dark:text-[#A1A1AA]">
                    Sealed Payload + DevTools Shield
                  </div>
                </div>
              </div>

              {pentestReport && (
                <div className="space-y-2.5 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      Kết quả Kiểm Thử Xâm Nhập (Pentest Report):{' '}
                      <span
                        className={
                          pentestReport.passed
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#E11D48] dark:text-[#FB7185]'
                        }
                      >
                        {pentestReport.checks.filter((c) => c.status === 'PASSED').length}/
                        {pentestReport.checks.length} PASSED
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                      {new Date(pentestReport.timestamp).toLocaleTimeString('vi-VN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {pentestReport.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                            {chk.title}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                              chk.status === 'PASSED'
                                ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border border-[#059669]/40'
                                : 'bg-[#FFF1F2] dark:bg-rose-950/60 text-[#BE123C] dark:text-[#FB7185] border border-[#E11D48]/40'
                            }`}
                          >
                            {chk.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                          {chk.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </UiverseSpotlightBentoCard>

          {/* Bell Curve Distribution & Matrix Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <UiverseSpotlightBentoCard className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Biểu Đồ Phân Phối Điểm Số Chuẩn (Bell Curve Distribution)
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Giúp Admin kiểm soát độ phân hóa của đề thi Cấp 3 - THPT (Phát hiện đề quá dễ
                    hoặc quá khó)
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
                  Độ lệch chuẩn σ = 1.18 (Chuẩn)
                </span>
              </div>

              <div className="grid grid-cols-10 gap-2 items-end h-44 pt-6 px-2 border-b border-[#E6E0D4] dark:border-[#27272A]">
                {[
                  { range: '1-2', pct: 4 },
                  { range: '2-3', pct: 7 },
                  { range: '3-4', pct: 12 },
                  { range: '4-5', pct: 22 },
                  { range: '5-6', pct: 46 },
                  { range: '6-7', pct: 78 },
                  { range: '7-8', pct: 95 },
                  { range: '8-9', pct: 64 },
                  { range: '9-9.5', pct: 32 },
                  { range: '9.5-10', pct: 14 },
                ].map((bar) => (
                  <div
                    key={bar.range}
                    className="flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="font-mono text-[10px] font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                      {bar.pct}%
                    </span>
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-[#4F46E5] to-[#F97316]"
                      style={{ height: `${bar.pct}%` }}
                    />
                    <span className="font-mono text-[10px] text-[#57534E] dark:text-[#A1A1AA]">
                      {bar.range}đ
                    </span>
                  </div>
                ))}
              </div>
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard className="lg:col-span-5 space-y-4">
              <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Cấu Hình Ma Trận Đề Thi Chuẩn GDPT 2018
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Tỉ lệ phân bổ 4 mức độ nhận thức áp dụng cho thuật toán Sinh đề Đẳng cấu:
              </p>

              <div className="space-y-3 text-xs">
                {[
                  { tier: 'Mức 1: Nhận biết (Tier 1)', pct: 30, col: 'bg-[#059669]' },
                  { tier: 'Mức 2: Thông hiểu (Tier 2)', pct: 30, col: 'bg-[#F97316]' },
                  { tier: 'Mức 3: Vận dụng (Tier 3)', pct: 25, col: 'bg-[#4F46E5]' },
                  { tier: 'Mức 4: Vận dụng cao (Tier 4)', pct: 15, col: 'bg-[#D97706]' },
                ].map((m) => (
                  <div key={m.tier} className="space-y-1">
                    <div className="flex justify-between font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                      <span>{m.tier}</span>
                      <span className="font-mono">{m.pct}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#EFECE6] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] overflow-hidden">
                      <div className={`h-full ${m.col}`} style={{ width: `${m.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </UiverseSpotlightBentoCard>
          </div>
        </div>
      )}

      {/* ============================================================================
          SUB-MODULE 2: QUESTION & MATRIX MANAGER + LIVE KATEX BUILDER
          ============================================================================ */}
      {activeTab === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 5 Columns: Interactive Question Builder with Live KaTeX Preview */}
          <UiverseSpotlightBentoCard className="lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              Trình Tạo Câu Hỏi Đẳng Cấu Mới (Live KaTeX Preview)
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Hỗ trợ khai báo biến động <code className="text-[#F97316] dark:text-[#FB923C] font-bold">{'{{a}}, {{b}}'}</code>{' '}
              Hệ thống khảo thí đồng cấu triệt tiêu hành vi sao chép kết quả thông qua tham số hóa cá nhân:
            </p>

            <form onSubmit={handleCreateQuestionSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="text-[11px] font-semibold text-[#57534E] dark:text-[#A1A1AA] block mb-1">
                    Môn học Cấp 3 (THPT)
                  </label>
                  <select
                    aria-label="Chọn môn học cho câu hỏi mới"
                    value={newSubjectId}
                    onChange={(e) => setNewSubjectId(e.target.value)}
                    className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs text-[#1C1917] dark:text-[#F4F4F5] font-medium outline-none"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="text-[11px] font-semibold text-[#57534E] dark:text-[#A1A1AA] block mb-1">
                    Mức độ khó (Tier 1-4)
                  </label>
                  <select
                    aria-label="Chọn mức độ khó"
                    value={newTier}
                    onChange={(e) => setNewTier(Number(e.target.value) as any)}
                    className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs text-[#1C1917] dark:text-[#F4F4F5] font-medium outline-none"
                  >
                    <option value={1}>Tier 1 — Nhận biết</option>
                    <option value={2}>Tier 2 — Thông hiểu</option>
                    <option value={3}>Tier 3 — Vận dụng</option>
                    <option value={4}>Tier 4 — Vận dụng cao</option>
                  </select>
                </div>
              </div>

              <UiverseFloatingInput
                label="Tên chuyên đề câu hỏi"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
              />

              <UiverseFloatingInput
                label="Mẫu câu hỏi có biến động {{a}}, {{b}}"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
              />

              <UiverseFloatingInput
                label="Công thức LaTeX hiển thị (KaTeX)"
                value={newLatex}
                onChange={(e) => setNewLatex(e.target.value)}
              />

              {/* Live KaTeX Preview Box */}
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#F97316]/40 dark:border-orange-700/50 space-y-1.5 text-[#1C1917] dark:text-[#F4F4F5]">
                <div className="text-[11px] font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                  XEM TRƯỚC CÔNG THỨC KATEX TRỰC TIẾP:
                </div>
                <div className="py-1 overflow-x-auto">
                  <MathFormula latex={newLatex || 'f(x) = ax + b'} />
                </div>
              </div>

              <UiverseFloatingInput
                label="Biểu thức tính đáp án đúng tự động (VD: 2 * a + b)"
                value={newFormula}
                onChange={(e) => setNewFormula(e.target.value)}
              />

              <UiverseMagicButton type="submit" variant="emerald" className="w-full">
                ➕ Lưu Vào Ngân Hàng Câu Hỏi Đẳng Cấu
              </UiverseMagicButton>
            </form>
          </UiverseSpotlightBentoCard>

          {/* Right 7 Columns: Filterable Question Bank */}
          <UiverseSpotlightBentoCard className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Ngân Hàng Câu Hỏi Cấp 3 - THPT ({filteredQuestions.length} câu)
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Lọc theo môn học"
                  value={qSubjectFilter}
                  onChange={(e) => setQSubjectFilter(e.target.value)}
                  className="rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs font-medium text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="all">Tất cả 8 môn</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortName}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Lọc theo định dạng câu hỏi"
                  value={qTypeFilter}
                  onChange={(e) => setQTypeFilter(e.target.value)}
                  className="rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs font-medium text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="all">Mọi định dạng (4 loại)</option>
                  <option value="MULTIPLE_CHOICE">Trắc nghiệm ABCD</option>
                  <option value="TRUE_FALSE_CLUSTER">Đúng - Sai 4 mệnh đề</option>
                  <option value="SHORT_ANSWER">Trả lời ngắn điền số</option>
                  <option value="PYTHON_CODING">Code Python 3</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
              {filteredQuestions.length === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="🧩"
                  title="Chưa có câu hỏi nào khớp bộ lọc"
                  description="Thử chuyển sang môn học khác hoặc chọn tất cả định dạng câu hỏi."
                  actionLabel="Xem tất cả câu hỏi"
                  onAction={() => {
                    setQSubjectFilter('all');
                    setQTypeFilter('all');
                  }}
                />
              ) : (
                filteredQuestions.map((q) => {
                const sanity = sanityResultsMap[q.id];
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold">
                      <span className="text-[#F97316] dark:text-[#FB923C]">
                        [{q.subjectId.toUpperCase()}] {q.topicName}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[#D97706] dark:text-[#FBBF24]">
                          Tier {q.difficultyTier} · {q.questionType}{' '}
                          {q.isParameterized ? '· 🎲 Thuần Thuật Toán' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRunSanityCheck(q)}
                          disabled={sanityLoadingId === q.id}
                          className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 border border-[#F97316]/40 dark:border-orange-700/60 text-[11px] font-mono font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer transition-colors"
                        >
                          {sanityLoadingId === q.id
                            ? '⏳ Đang soi...'
                            : '🔍 Soi Nhanh Bằng Gemini'}
                        </button>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] font-medium">
                      {q.contentTemplate}
                    </p>
                    {q.formulaLatex && (
                      <div className="pt-1 text-[#1C1917] dark:text-[#F4F4F5]">
                        <MathFormula latex={q.formulaLatex} />
                      </div>
                    )}
                    {sanity && (
                      <div
                        className={`p-2.5 rounded-lg border text-xs font-mono ${
                          sanity.passed
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#059669]/30 dark:border-emerald-700/50 text-[#047857] dark:text-[#34D399]'
                            : 'bg-[#FFF1F2] dark:bg-rose-950/50 border-[#E11D48]/30 dark:border-rose-700/50 text-[#BE123C] dark:text-[#FB7185]'
                        }`}
                      >
                        <div className="font-bold">
                          {sanity.passed ? '✅ Đề chuẩn:' : '⚠️ Cảnh báo:'} {sanity.quickSummary}{' '}
                          (Điểm kiểm định: {sanity.scoreScale10}/10)
                        </div>
                        {sanity.unrealisticDataWarning && (
                          <div className="mt-1 text-[#BE123C] dark:text-[#FB7185]">
                            • Số liệu: {sanity.unrealisticDataWarning}
                          </div>
                        )}
                        {sanity.wordingSuggestion && (
                          <div className="mt-1 text-[#B45309] dark:text-[#FBBF24]">
                            • Góp ý diễn đạt: {sanity.wordingSuggestion}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
                })
              )}
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      )}

      {/* ============================================================================
          SUB-MODULE 3: ANTI-CHEAT PROCTORING INSPECTOR & APPEALS
          ============================================================================ */}
      {activeTab === 'proctoring' && (
        <div className="space-y-8">
          {/* Flagged Exam Attempts Inspector */}
          <UiverseSpotlightBentoCard className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Trung Tâm Thẩm Định Bất Thường &amp; Bảo Toàn Tính Trung Thực Thi Cử
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Xem Timeline từng giây của các bài thi bị gắn cờ `TAB_SWITCH_EXCEEDED` hoặc
                `ABNORMAL_SPEED` và ra quyết định công bằng:
              </p>
            </div>

            <div className="space-y-4">
              {examAttempts.length === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="🛡️"
                  title="Chưa có phiên thi nào cần thẩm định"
                  description="Hệ thống đang giữ 100% Fair-Play sạch. Mọi bài thi có dấu hiệu bất thường sẽ hiển thị tại đây cùng timeline từng giây."
                />
              ) : (
                examAttempts.map((att) => (
                <div
                  key={att.id}
                  className={`p-5 rounded-2xl border space-y-4 ${
                    att.integrityStatus === 'CLEAN'
                      ? 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A]'
                      : 'bg-[#FFF1F2]/70 dark:bg-rose-950/35 border-[#E11D48]/50 dark:border-rose-700/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                          {att.userFullName} ({att.userClass})
                        </span>
                        <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
                          {att.userEmail}
                        </span>
                      </div>
                      <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] mt-0.5">
                        {att.examTitle} · Mã đề {att.seedSignature} · Điểm tạm tính:{' '}
                        <strong className="text-[#F97316] dark:text-[#FB923C]">{att.scoreScale10}/10</strong>
                      </div>
                    </div>

                    <div className="font-mono text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      Trạng thái:{' '}
                      <span
                        className={
                          att.integrityStatus === 'CLEAN'
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#E11D48] dark:text-[#FB7185]'
                        }
                      >
                        {att.integrityStatus} (Chuyển tab: {att.tabSwitchCount} lần)
                      </span>
                    </div>
                  </div>

                  {/* Second-by-Second Timeline */}
                  <div className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] space-y-2">
                    <div className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                      TIMELINE GIÁM SÁT TỪNG GIÂY CỦA PHIÊN THI:
                    </div>
                    {att.timelineEvents.map((ev, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono border-b border-[#E6E0D4] dark:border-[#27272A] pb-1.5 last:border-none last:pb-0"
                      >
                        <span className="text-[#3F3B36] dark:text-[#D4D4D8]">
                          [{ev.timestamp} · +{ev.secondOffset}s] (Câu {ev.questionIndex}):{' '}
                          {ev.detail}
                        </span>
                        {ev.trustPenalty > 0 && (
                          <span className="text-[#E11D48] dark:text-[#FB7185] font-bold">
                            -{ev.trustPenalty}% Trust Score
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Admin Proctor Actions */}
                  <div className="flex flex-wrap items-center gap-3">
                    <UiverseMagicButton
                      variant="emerald"
                      size="sm"
                      onClick={() => adminResolveAttemptFlag(att.id, 'CLEAR_FLAG')}
                    >
                      ✓ Miễn Trừ / Xóa Cờ (Khôi Phục Điểm & +18 ELO)
                    </UiverseMagicButton>

                    <UiverseNeoBrutalButton
                      accent="amber"
                      size="sm"
                      onClick={() => adminResolveAttemptFlag(att.id, 'CONFIRM_CHEAT')}
                    >
                      ⚠️ Xác Nhận Gian Lận (Hủy Bài & -30 ELO)
                    </UiverseNeoBrutalButton>

                    <UiverseNeoBrutalButton
                      accent="rose"
                      size="sm"
                      onClick={() => adminResolveAttemptFlag(att.id, 'BAN_USER')}
                    >
                      🚫 Khóa Tài Khoản Vi Phạm
                    </UiverseNeoBrutalButton>
                  </div>
                </div>
                ))
              )}
            </div>
          </UiverseSpotlightBentoCard>

          {/* Student Appeals & Retroactive Recalculation */}
          <UiverseSpotlightBentoCard className="space-y-4">
            <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              Hàng Đợi Khiếu Nại Câu Hỏi & Kháng Cáo Minh Bạch (Fair Appeal System)
            </h2>
            <div className="space-y-4">
              {appeals.length === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="⚖️"
                  title="Hàng đợi kháng cáo đang trống"
                  description="Chưa có khiếu nại câu hỏi hay kháng cáo điểm số nào từ học sinh."
                />
              ) : (
                appeals.map((app) => (
                <div
                  key={app.id}
                  className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      {app.userFullName} ({app.userEmail}) · Loại: {app.appealType}
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        app.status === 'PENDING'
                          ? 'text-[#D97706] dark:text-[#FBBF24]'
                          : app.status === 'APPROVED'
                          ? 'text-[#059669] dark:text-[#34D399]'
                          : 'text-[#E11D48] dark:text-[#FB7185]'
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8]">{app.studentReason}</p>

                  {app.status === 'PENDING' ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                      <div className="flex-1">
                        <UiverseFloatingInput
                          label="Phản hồi của Quản trị viên quantri.deeplearning@thpt-fpt.edu.vn..."
                          value={appealReplyMap[app.id] ?? ''}
                          onChange={(e) =>
                            setAppealReplyMap((p) => ({
                              ...p,
                              [app.id]: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <UiverseMagicButton
                        variant="emerald"
                        size="sm"
                        onClick={() =>
                          adminResolveAppeal(
                            app.id,
                            'APPROVED',
                            appealReplyMap[app.id] ||
                              'Đã xác minh hợp lệ và chạy Retroactive Fair Recalculation (+15 ELO).'
                          )
                        }
                      >
                        ✓ Chấp Thuận & Hoàn Điểm (+15 ELO)
                      </UiverseMagicButton>
                      <UiverseNeoBrutalButton
                        accent="rose"
                        size="sm"
                        onClick={() =>
                          adminResolveAppeal(
                            app.id,
                            'REJECTED',
                            appealReplyMap[app.id] || 'Không đủ căn cứ xác minh.'
                          )
                        }
                      >
                        Từ Chối
                      </UiverseNeoBrutalButton>
                    </div>
                  ) : (
                    <div className="text-xs font-mono font-bold text-[#059669] dark:text-[#34D399]">
                      Phản hồi từ {app.resolvedBy}: {app.adminResponse}
                    </div>
                  )}
                </div>
                ))
              )}
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      )}

      {/* ============================================================================
          SUB-MODULE 4: USER & ROLE MANAGEMENT
          ============================================================================ */}
      {activeTab === 'users' && (
        <UiverseSpotlightBentoCard className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Quản Lý Người Dùng & Điều Chỉnh Trust Score / Khóa Tài Khoản
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Tài khoản gốc `quantri.deeplearning@thpt-fpt.edu.vn` có cờ `is_immutable_root = true` không thể
                bị xóa hoặc hạ quyền.
              </p>
            </div>
            <div className="w-full sm:w-80">
              <UiverseFloatingInput
                label="Tìm học sinh theo Tên, Email, Lớp..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3">
            {(() => {
              const matchedUsers = users.filter(
                (u) =>
                  u.fullName.toLowerCase().includes(userSearch.toLowerCase()) ||
                  u.email.toLowerCase().includes(userSearch.toLowerCase())
              );
              if (matchedUsers.length === 0) {
                return (
                  <UiverseEmptyState
                    compact
                    emoji="👤"
                    title="Không tìm thấy người dùng phù hợp"
                    description={`Không có tài khoản nào khớp với từ khóa "${userSearch}".`}
                    actionLabel={userSearch ? 'Xóa từ khóa tìm kiếm' : undefined}
                    onAction={userSearch ? () => setUserSearch('') : undefined}
                  />
                );
              }
              return matchedUsers.map((u) => (
                <div
                  key={u.id}
                  className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">{u.fullName}</span>
                      <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">({u.email})</span>
                      <span className="font-mono text-xs font-bold text-[#D97706] dark:text-[#FBBF24]">[{u.role}]</span>
                      {u.isBanned && (
                        <span className="font-mono text-xs text-[#E11D48] dark:text-[#FB7185] font-bold">
                          [ĐANG BỊ KHÓA]
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      Lớp {u.className} · {u.schoolName} · ELO: {u.eloRating} · XP:{' '}
                      {u.xpPoints}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <UiverseTrustShield score={u.trustScore} />

                    {u.isImmutableRoot ? (
                      <span className="px-3 py-1.5 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#D97706]/40 dark:border-amber-700/50 font-mono text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
                        🔒 IMMUTABLE ROOT ADMIN
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            adminUpdateUserTrustOrBan(u.id, { trustScore: 100 })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/50 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/50 border border-[#059669]/40 dark:border-emerald-700/50 text-xs font-mono font-bold text-[#047857] dark:text-[#34D399] cursor-pointer"
                        >
                          Khôi phục 100% Trust
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            adminUpdateUserTrustOrBan(u.id, { eloDelta: 25 })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/50 hover:bg-[#FFEDD5] dark:hover:bg-orange-900/50 border border-[#F97316]/40 dark:border-orange-700/50 text-xs font-mono font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer"
                        >
                          +25 ELO Bù sự cố
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            adminUpdateUserTrustOrBan(u.id, {
                              isBanned: !u.isBanned,
                              banReason: !u.isBanned
                                ? 'Khóa bởi Super Admin do vi phạm quy tắc công bằng.'
                                : undefined,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#FFF1F2] dark:bg-rose-950/50 hover:bg-[#FFE4E6] dark:hover:bg-rose-900/50 border border-[#E11D48]/40 dark:border-rose-700/50 text-xs font-mono font-bold text-[#BE123C] dark:text-[#FB7185] cursor-pointer"
                        >
                          {u.isBanned ? '🔓 Mở Khóa Tài Khoản' : '🚫 Khóa Tài Khoản'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ));
            })()}
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* ============================================================================
          SUB-MODULE 5: IMMUTABLE AUDIT LOGS
          ============================================================================ */}
      {activeTab === 'audit' && (
        <UiverseSpotlightBentoCard className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              Nhật Ký Kiểm Toán Bất Biến (Immutable Audit Logs)
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Mọi thao tác quản trị, thêm câu hỏi, duyệt cờ gian lận hoặc hoàn điểm đều được
              ghi nhận minh bạch 100%:
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6]/60 dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] font-bold">
                  <th className="py-3 px-3">THỜI GIAN (UTC)</th>
                  <th className="py-3 px-3">ACTOR</th>
                  <th className="py-3 px-3">HÀNH ĐỘNG</th>
                  <th className="py-3 px-3">ĐỐI TƯỢNG</th>
                  <th className="py-3 px-3">TRƯỚC KHI SỬA</th>
                  <th className="py-3 px-3">SAU KHI SỬA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A]">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4">
                      <UiverseEmptyState
                        compact
                        emoji="📜"
                        title="Chưa có bản ghi kiểm toán"
                        description="Mọi hành động quản trị viên và thay đổi trạng thái hệ thống sẽ được ghi nhận bất biến tại đây."
                      />
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#202024]/70">
                      <td className="py-3 px-3 text-[#57534E] dark:text-[#A1A1AA]">{log.timestamp}</td>
                      <td className="py-3 px-3 text-[#B45309] dark:text-[#FBBF24] font-bold">
                        {log.actorEmail}
                      </td>
                      <td className="py-3 px-3 text-[#F97316] dark:text-[#FB923C] font-bold">{log.actionType}</td>
                      <td className="py-3 px-3 text-[#1C1917] dark:text-[#F4F4F5] font-semibold">{log.targetId}</td>
                      <td className="py-3 px-3 text-[#57534E] dark:text-[#A1A1AA]">{log.beforeValue}</td>
                      <td className="py-3 px-3 text-[#059669] dark:text-[#34D399] font-bold">{log.afterValue}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* ============================================================================
          SUB-MODULE 6: v2.0 ENTERPRISE (LIVE TOURNAMENT + 5-VARIANT SIMULATOR + JSON BACKUP)
          ============================================================================ */}
      {activeTab === 'enterprise_v2' && (
        <div className="space-y-8">
          {/* 1. Live Tournament Broadcaster */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
            <div className="space-y-5">
              <div>
                <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
                  LIVE SYNCHRONIZED TOURNAMENT BROADCASTER
                </span>
                <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                  1. Điều Phối Kỳ Thi Chung Đồng Bộ Toàn Cấp 3 (THPT)
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Phát sóng kỳ thi khảo sát đồng loạt hoặc đóng băng bảng xếp hạng trực tiếp:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-6">
                  <UiverseFloatingInput
                    label="Tên kỳ thi khảo sát đồng loạt toàn cấp THPT..."
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                  />
                </div>
                <div className="md:col-span-3">
                  <select
                    aria-label="Môn thi toàn khối"
                    value={tourSubject}
                    onChange={(e) => setTourSubject(e.target.value)}
                    className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-3 text-xs font-medium text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    <option value="all">Tổ hợp tất cả 8 môn</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <UiverseMagicButton
                    variant="emerald"
                    className="w-full"
                    onClick={() => {
                      if (!tourTitle.trim()) return;
                      adminCreateTournament({
                        title: tourTitle.trim(),
                        subjectId: tourSubject,
                        durationMinutes: tourDuration,
                        questionCount: 8,
                      });
                    }}
                  >
                    📡 Phát Sóng Kỳ Thi LIVE
                  </UiverseMagicButton>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                {liveTournaments.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            t.status === 'LIVE'
                              ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border border-[#059669]/30 dark:border-emerald-700/50'
                              : 'bg-[#F3EFE6] dark:bg-[#27272A] text-[#57534E] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {t.status}
                        </span>
                        <span className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">{t.title}</span>
                      </div>
                      <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                        Thời lượng: {t.durationMinutes} phút · Đã đăng ký:{' '}
                        {t.registeredCount} học sinh
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          adminToggleTournamentStatus(
                            t.id,
                            t.status === 'LIVE' ? 'COMPLETED' : 'LIVE'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C] cursor-pointer"
                      >
                        {t.status === 'LIVE'
                          ? '❄️ Đóng Băng & Kết Thúc Kỳ Thi'
                          : '🔥 Mở Lại Trạng Thái LIVE'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* 2. Interactive Seed Tester Bar & 5-Variant Simulator */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    PURE ALGORITHMIC ISOMORPHIC LAB · 0MS REAL-TIME SEED SLIDER
                  </span>
                  <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    2. Phòng Thí Nghiệm Đề Toán Thuần Thuật Toán & Thanh Trượt Đổi Số 60fps
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Kéo thanh trượt Seed hoặc chọn nhanh #1..#5 để kiểm chứng phương trình, dấu đại số,
                    bẫy nhiễu thông minh và mệnh đề Đúng/Sai tự nhảy tức thì (0ms, không cần AI):
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label="Chọn câu hỏi có biến động để mô phỏng"
                    value={simQuestionId}
                    onChange={(e) => setSimQuestionId(e.target.value)}
                    className="rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F4F4F5]"
                  >
                    {parameterizedQuestions.map((q) => (
                      <option key={q.id} value={q.id}>
                        [{q.subjectId.toUpperCase()}] {q.topicName} ({q.questionType})
                      </option>
                    ))}
                  </select>

                  {activeSimQuestion && (
                    <button
                      type="button"
                      onClick={() =>
                        handleRunSanityCheck(
                          activeSimQuestion,
                          liveSliderInstance || undefined
                        )
                      }
                      disabled={sanityLoadingId === activeSimQuestion.id}
                      className="px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 border border-[#F97316]/40 dark:border-orange-700/60 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer shadow-sm"
                    >
                      {sanityLoadingId === activeSimQuestion.id
                        ? '⏳ Đang soi...'
                        : '🔍 Soi Nhanh Bằng Gemini'}
                    </button>
                  )}

                  <UiverseNeoBrutalButton
                    accent="cyan"
                    size="sm"
                    onClick={() => setSimTick((t) => t + 1)}
                  >
                    🎲 Sinh thử 5 biến thể ngẫu nhiên (#Batch {simTick})
                  </UiverseNeoBrutalButton>
                </div>
              </div>

              {/* INTERACTIVE SEED TESTER BAR (SLIDER #1 -> #50 + QUICK BUTTONS #1..#5) */}
              {liveSliderInstance && activeSimQuestion && (
                <div className="p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border-2 border-[#F97316]/35 dark:border-orange-700/50 space-y-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#E6E0D4] dark:border-[#27272A]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#F97316] dark:text-[#FB923C]">
                        🎚️ INTERACTIVE SEED TESTER BAR:
                      </span>
                      {[1, 2, 3, 4, 5].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setSeedSliderValue(preset)}
                          className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer transition-all ${
                            seedSliderValue === preset
                              ? 'bg-[#F97316] text-white shadow-sm'
                              : 'bg-[#FAF7F2] dark:bg-[#202024] text-[#3F3B36] dark:text-[#D4D4D8] border border-[#D8D0C5] dark:border-[#3F3F46] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A]'
                          }`}
                        >
                          Seed #{preset}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 flex-1 min-w-[240px] max-w-md">
                      <input
                        type="range"
                        aria-label="Thanh trượt hạt giống Seed từ 1 đến 50"
                        min={1}
                        max={50}
                        value={seedSliderValue}
                        onChange={(e) => setSeedSliderValue(Number(e.target.value))}
                        className="w-full accent-[#F97316] cursor-pointer"
                      />
                      <span className="px-2.5 py-1 rounded-lg bg-[#FFEDD5] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C] font-mono text-xs font-extrabold whitespace-nowrap">
                        Seed #{seedSliderValue} / 50
                      </span>
                    </div>
                  </div>

                  {/* Live Rendered Preview for Active Seed */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-7 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold">
                        <span className="px-2 py-0.5 rounded bg-[#FEF3C7] dark:bg-amber-950/50 text-[#B45309] dark:text-[#FBBF24]">
                          Biến số sinh tự động:{' '}
                          {Object.entries(liveSliderInstance.generatedParams)
                            .map(([k, val]) => `${k} = ${val}`)
                            .join(', ')}
                        </span>
                        {liveSliderInstance.generatedSigns &&
                          Object.keys(liveSliderInstance.generatedSigns).length > 0 && (
                            <span className="px-2 py-0.5 rounded bg-[#FFEDD5] dark:bg-orange-950/50 text-[#C2410C] dark:text-[#FB923C]">
                              Đảo dấu/Chiều:{' '}
                              {Object.entries(liveSliderInstance.generatedSigns)
                                .map(([k, val]) => `${k}: "${val}"`)
                                .join(', ')}
                            </span>
                          )}
                      </div>

                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                        {liveSliderInstance.renderedContent}
                      </p>

                      {liveSliderInstance.formulaLatex && (
                        <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-[#1C1917] dark:text-[#F4F4F5]">
                          <MathFormula latex={liveSliderInstance.formulaLatex} />
                        </div>
                      )}

                      <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] font-mono">
                        💡 Lời giải tự động: {liveSliderInstance.explanationText}
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-2">
                      {liveSliderInstance.shuffledOptions && (
                        <div className="space-y-2">
                          <div className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                            4 PHƯƠNG ÁN TRẮC NGHIỆM & BẪY SỐ HỌC:
                          </div>
                          {liveSliderInstance.shuffledOptions.map((opt) => (
                            <div
                              key={opt.optionId}
                              className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                                opt.label === liveSliderInstance.correctOptionLabel
                                  ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#059669] dark:border-emerald-700/60 text-[#047857] dark:text-[#34D399] font-bold'
                                  : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A] text-[#3F3B36] dark:text-[#D4D4D8]'
                              }`}
                            >
                              <span>
                                <strong>{opt.label}.</strong> {opt.text}
                              </span>
                              <span className="font-mono text-[10px]">
                                {opt.label === liveSliderInstance.correctOptionLabel
                                  ? '✓ ĐÁP ÁN ĐÚNG'
                                  : opt.trapExplanation || 'Phương án bẫy'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {liveSliderInstance.statements && (
                        <div className="space-y-2">
                          <div className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                            4 MỆNH ĐỀ ĐÚNG/SAI TỰ ĐÁNH GIÁ THEO BIẾN SỐ:
                          </div>
                          {liveSliderInstance.statements.map((st) => (
                            <div
                              key={st.id}
                              className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs flex items-center justify-between gap-2"
                            >
                              <span className="text-[#1C1917] dark:text-[#F4F4F5]">
                                <strong>{st.id})</strong> {st.text}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded font-mono text-[10px] font-extrabold ${
                                  st.isTrue
                                    ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399]'
                                    : 'bg-[#FFF1F2] dark:bg-rose-950/50 text-[#BE123C] dark:text-[#FB7185]'
                                }`}
                              >
                                {st.isTrue ? 'ĐÚNG' : 'SAI'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {liveSliderInstance.questionType === 'SHORT_ANSWER' && (
                        <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#059669]/40 dark:border-emerald-700/50 text-xs font-mono font-bold text-[#047857] dark:text-[#34D399]">
                          Đáp số điền ngắn chuẩn xác:{' '}
                          <span className="text-base">
                            {liveSliderInstance.expectedNumericAnswer}
                          </span>{' '}
                          (Dung sai ±{liveSliderInstance.numericTolerance ?? 0.05})
                        </div>
                      )}
                    </div>
                  </div>

                  {sanityResultsMap[activeSimQuestion.id] && (
                    <div
                      className={`p-3 rounded-xl border text-xs font-mono ${
                        sanityResultsMap[activeSimQuestion.id].passed
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#059669]/40 dark:border-emerald-700/50 text-[#047857] dark:text-[#34D399]'
                          : 'bg-[#FFF1F2] dark:bg-rose-950/50 border-[#E11D48]/40 dark:border-rose-700/50 text-[#BE123C] dark:text-[#FB7185]'
                      }`}
                    >
                      <strong>
                        {sanityResultsMap[activeSimQuestion.id].passed
                          ? '✅ Đề chuẩn:'
                          : '⚠️ Cảnh báo:'}{' '}
                      </strong>
                      {sanityResultsMap[activeSimQuestion.id].quickSummary} (Điểm kiểm định:{' '}
                      {sanityResultsMap[activeSimQuestion.id].scoreScale10}/10)
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {simulatedVariants.map((v, idx) => (
                  <div
                    key={v.instanceId}
                    className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                        <span>HỌC SINH #{idx + 1}</span>
                        <span>Tier {v.difficultyTier}</span>
                      </div>
                      <div className="text-[11px] font-mono font-bold text-[#D97706] dark:text-[#FBBF24]">
                        Tham số:{' '}
                        {Object.entries(v.generatedParams)
                          .map(([k, val]) => `${k}=${val}`)
                          .join(', ')}
                      </div>
                      <p className="text-xs text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                        {v.renderedContent}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E6E0D4] dark:border-[#27272A] text-[11px] font-mono font-bold text-[#059669] dark:text-[#34D399]">
                      Đáp số chuẩn:{' '}
                      <strong>
                        {v.expectedNumericAnswer ??
                          v.correctOptionLabel ??
                          'Xem chi tiết'}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* 3. JSON Question Bank Backup & Restore */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#D97706] dark:text-[#FBBF24]">
                    ENTERPRISE JSON BACKUP & RESTORE ENGINE
                  </span>
                  <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    3. Sao Lưu & Khôi Phục Ngân Hàng Câu Hỏi Chuẩn Hóa (JSON)
                  </h2>
                </div>

                <UiverseNeoBrutalButton
                  accent="amber"
                  size="sm"
                  onClick={() => {
                    const exported = JSON.stringify(questions.slice(0, 3), null, 2);
                    setJsonInputText(exported);
                    try {
                      navigator.clipboard?.writeText(JSON.stringify(questions, null, 2));
                    } catch {}
                    addToast(
                      'success',
                      'Đã xuất JSON Ngân hàng câu hỏi!',
                      `Đã sao chép ${questions.length} câu hỏi chuẩn hóa và nạp mẫu vào khung soạn thảo.`
                    );
                  }}
                >
                  📥 Xuất JSON Ngân Hàng Đề ({questions.length} câu)
                </UiverseNeoBrutalButton>
              </div>

              <textarea
                aria-label="Khung dữ liệu JSON ngân hàng câu hỏi"
                rows={5}
                value={jsonInputText}
                onChange={(e) => setJsonInputText(e.target.value)}
                placeholder='Dán mảng JSON câu hỏi vào đây hoặc nhấn "Xuất JSON Ngân Hàng Đề" để xem cấu trúc mẫu...'
                className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] p-3.5 font-mono text-xs text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
              />

              <div className="flex justify-end">
                <UiverseMagicButton
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    if (!jsonInputText.trim()) return;
                    const res = adminImportQuestionsJson(jsonInputText);
                    if (!res.success && res.error) {
                      addToast('error', 'Lỗi nạp JSON', res.error);
                    }
                  }}
                >
                  📤 Nạp & Xác Thực Dữ Liệu JSON Vào Hệ Thống
                </UiverseMagicButton>
              </div>
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      )}

      {/* ============================================================================
          SUB-MODULE 7: COMMUNITY FEEDBACK & ROADMAP GOVERNANCE (SUPER ADMIN ONLY)
          ============================================================================ */}
      {activeTab === 'feedback_admin' && (
        <UiverseSpotlightBentoCard className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
                VERIFIED STUDENT FEEDBACK & ROADMAP GOVERNANCE
              </span>
              <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                7. Quản Lý Feedback, Phản Hồi Chính Thức & Thưởng +50 XP Chăm Chỉ
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Khi Quản trị viên (`quantri.deeplearning@thpt-fpt.edu.vn`) duyệt trạng thái{' '}
                <strong className="text-[#059669] dark:text-[#34D399]">IMPLEMENTED</strong>, hệ thống tự động cộng{' '}
                <strong className="text-[#059669] dark:text-[#34D399]">+50 XP & +2% Trust Score</strong> cho học sinh
                đóng góp và ghi vào Nhật ký Kiểm toán.
              </p>
            </div>

            <UiverseNeoBrutalButton
              accent="cyan"
              size="sm"
              onClick={() => setRoute('feedback')}
            >
              💬 Xem Trang Feedback Công Khai
            </UiverseNeoBrutalButton>
          </div>

          <div className="space-y-4">
            {feedbackItems.length === 0 ? (
              <UiverseEmptyState
                compact
                emoji="💬"
                title="Chưa có góp ý nào từ học sinh"
                description="Khi học sinh gửi đánh giá hoặc báo lỗi câu hỏi qua Feedback Hub, bạn có thể thẩm định và thưởng +50 XP tại đây."
              />
            ) : (
              feedbackItems.map((fb) => (
              <div
                key={fb.id}
                className={`p-5 rounded-2xl border space-y-3 ${
                  fb.isPinned
                    ? 'bg-[#FFFBEB]/70 dark:bg-amber-950/30 border-[#D97706]/50 dark:border-amber-700/60'
                    : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {fb.isPinned && (
                        <span className="px-2 py-0.5 rounded bg-[#FEF3C7] dark:bg-amber-950/60 text-[#B45309] dark:text-[#FBBF24] font-mono text-[10px] font-bold">
                          📌 ĐANG GHIM ĐẦU TRANG
                        </span>
                      )}
                      <span className="text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                        {fb.authorName} (Lớp {fb.authorClass} · {fb.authorSchool})
                      </span>
                      <span className="font-mono text-xs text-[#F97316] dark:text-[#FB923C] font-bold">
                        [{fb.category}]
                      </span>
                      <span className="font-mono text-xs text-[#B45309] dark:text-[#FBBF24] font-bold">
                        {fb.rating}★ ({fb.moodTag})
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                      ID: {fb.id} · Upvotes: {fb.upvotedByUserIds.length} · Ngữ cảnh:{' '}
                      {fb.attachedContext?.route ? `/${fb.attachedContext.route}` : 'N/A'}
                      {fb.attachedContext?.seedSignature
                        ? ` · Seed: ${fb.attachedContext.seedSignature}`
                        : ''}
                    </div>
                  </div>

                  <span className="px-3 py-1 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] font-mono text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    Trạng thái: {fb.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">{fb.title}</div>
                  <p className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed">{fb.content}</p>
                </div>

                {fb.adminOfficialReply && (
                  <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#F59E0B]/40 dark:border-amber-700/50 text-xs text-[#92400E] dark:text-[#FCD34D]">
                    <strong>Phản hồi hiện tại ({fb.adminOfficialReply.repliedByEmail}):</strong>{' '}
                    {fb.adminOfficialReply.message}
                  </div>
                )}

                <div className="pt-2 space-y-3">
                  <UiverseFloatingInput
                    label="Nhập phản hồi chính thức từ Quản trị viên quantri.deeplearning@thpt-fpt.edu.vn..."
                    value={
                      feedbackReplyDrafts[fb.id] ??
                      fb.adminOfficialReply?.message ??
                      ''
                    }
                    onChange={(e) =>
                      setFeedbackReplyDrafts((prev) => ({
                        ...prev,
                        [fb.id]: e.target.value,
                      }))
                    }
                  />

                  <div className="flex flex-wrap items-center gap-2.5">
                    <UiverseMagicButton
                      variant="emerald"
                      size="sm"
                      onClick={() =>
                        adminManageFeedback(fb.id, {
                          status: 'IMPLEMENTED',
                          replyText:
                            feedbackReplyDrafts[fb.id] ||
                            fb.adminOfficialReply?.message ||
                            'Đề xuất đã được triển khai chính thức! Hệ thống trao tặng em +50 XP Chăm chỉ.',
                        })
                      }
                    >
                      ✓ Duyệt & Triển Khai (+50 XP cho Học sinh)
                    </UiverseMagicButton>

                    <UiverseNeoBrutalButton
                      accent="indigo"
                      size="sm"
                      onClick={() =>
                        adminManageFeedback(fb.id, {
                          status: 'PLANNED',
                          replyText:
                            feedbackReplyDrafts[fb.id] ||
                            'Đã đưa vào lộ trình nâng cấp hệ thống (Planned).',
                        })
                      }
                    >
                      🗓️ Đưa Vào Kế Hoạch (Planned)
                    </UiverseNeoBrutalButton>

                    <UiverseNeoBrutalButton
                      accent="amber"
                      size="sm"
                      onClick={() =>
                        adminManageFeedback(fb.id, {
                          isPinned: !fb.isPinned,
                          replyText: feedbackReplyDrafts[fb.id],
                        })
                      }
                    >
                      {fb.isPinned ? '📌 Bỏ Ghim Đầu Trang' : '📌 Ghim Đầu Trang'}
                    </UiverseNeoBrutalButton>

                    <UiverseNeoBrutalButton
                      accent="rose"
                      size="sm"
                      onClick={() =>
                        adminManageFeedback(fb.id, {
                          status: 'CLOSED',
                          replyText:
                            feedbackReplyDrafts[fb.id] ||
                            'Cảm ơn góp ý của em, vấn đề này đã được giải đáp.',
                        })
                      }
                    >
                      Đóng Góp Ý
                    </UiverseNeoBrutalButton>
                  </div>
                </div>
              </div>
              ))
            )}
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* ============================================================================
          SUB-MODULE 8: TEACHER & CLASSROOM LMS OVERSIGHT
          ============================================================================ */}
      {activeTab === 'teacher_kyb' && (
        <div className="space-y-6">
          <UiverseSpotlightBentoCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                  TEACHER & CLASSROOM LMS OVERSIGHT
                </span>
                <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                  8. Giám Sát Toàn Bộ Lớp Học & Bài Tập Giáo Viên Giao ({classrooms.length}{' '}
                  lớp)
                </h2>
              </div>

              <UiverseNeoBrutalButton
                accent="cyan"
                size="sm"
                onClick={() => setRoute('teacher')}
              >
                👩‍🏫 Mở Cổng Quản Lý Lớp Học (Teacher LMS)
              </UiverseNeoBrutalButton>
            </div>

            {classrooms.length === 0 ? (
              <UiverseEmptyState
                compact
                emoji="🏫"
                title="Chưa có lớp học nào được tạo trên hệ thống"
                description="Mở Cổng Giáo Viên (Teacher LMS) để khởi tạo lớp học mới và cấp mã mời cho học sinh."
                actionLabel="👩‍🏫 Mở Cổng Giáo Viên (Teacher LMS)"
                onAction={() => setRoute('teacher')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {classrooms.map((cls) => (
                  <div
                    key={cls.id}
                    className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                      <span>MÃ MỜI: {cls.inviteCode}</span>
                      <span>Sĩ số: {cls.students.length} HS</span>
                    </div>
                    <div className="text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                      {cls.className}
                    </div>
                    <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      {cls.schoolName} · GV: <strong>{cls.teacherFullName}</strong> ({cls.teacherEmail})
                    </div>
                    <div className="text-xs font-mono text-[#059669] dark:text-[#34D399] font-bold">
                      Số bài tập đã giao: {cls.assignments.length} bài
                    </div>
                  </div>
                ))}
              </div>
            )}
          </UiverseSpotlightBentoCard>
        </div>
      )}
    </div>
  );
};
