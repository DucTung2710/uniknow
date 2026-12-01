import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseSegmentedTabs,
  UiverseFloatingInput,
  UiverseEmptyState,
  UiverseGlassModal,
} from '../components/uiverse';
import { MathFormula, RichMathText } from '../components/uiverse/MathFormula';
import { AdminCurriculumPanel } from '../components/admin/AdminCurriculumPanel';
import { AdminUsersPanel, AdminTeacherLmsPanel } from '../components/admin/AdminUsersAndLmsPanel';
import { formatDisplayUserName } from '../utils/appMode';
import { getClientAuthHeaders } from '../utils/securityCrypto';
import {
  generateIsomorphicQuestion,
  generateAlgorithmicIsomorphicQuestion,
} from '../utils/fairnessEngine';
import {
  computeBellCurveFromAttempts,
  exportAuditLogsToCsv,
  filterAuditLogs,
} from '../utils/adminHelpers';
import {
  quickSanityCheckQuestionWithGemini,
  type SanityCheckResult,
} from '../services/geminiSanityChecker';
import type {
  ExamAttempt,
  FeedbackStatus,
  GeneratedQuestionInstance,
  LiveTournament,
  Question,
} from '../types';

function downloadBrowserFile(filename: string, content: string, mimeType: string) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface AdminOpsMetrics {
  ok: boolean;
  uptimeSeconds: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  memoryPercent: number;
  diskUsedPercent: number | null;
  diskFreeGb: number | null;
  http5xxLastHour: number;
  dbOk: boolean;
  cacheOk: boolean;
  smtpConfigured: boolean;
  r2Configured: boolean;
  lastBackupFile: string | null;
  lastAlertAt: string | null;
}

interface AcademicYearRolloverResult {
  newAcademicYear: string;
  archivedClassroomsCount: number;
  alumniGraduatedCount: number;
  promotedTo12Count: number;
  promotedTo11Count: number;
}

function formatOpsUptimeVi(uptimeSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(Number(uptimeSeconds) || 0));
  const days = Math.floor(safeSeconds / 86400);
  const hours = Math.floor((safeSeconds % 86400) / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  if (days > 0) {
    return `${days} ngày ${hours} giờ ${minutes} phút`;
  }
  return `${hours} giờ ${minutes} phút`;
}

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
    feedbackItems,
    teacherApplications,
    classrooms,
    systemSettings,
    adminDuelRooms,
    adminResolveAttemptFlag,
    adminDeleteAttempt,
    adminResolveAppeal,
    adminCreateTournament,
    adminUpdateTournament,
    adminToggleTournamentStatus,
    adminDeleteTournament,
    adminKickTournamentParticipant,
    adminRefreshDuelRooms,
    adminCloseDuelRoom,
    adminImportQuestionsJson,
    adminManageFeedback,
    adminDeleteFeedback,
    adminUpdateSystemSettings,
    adminExportSystemBackup,
    adminRestoreSystemBackup,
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

  // === Tab 1: Editable System Settings Form ===
  const [cfgTier1, setCfgTier1] = useState(systemSettings.matrixConfig.tier1Percent);
  const [cfgTier2, setCfgTier2] = useState(systemSettings.matrixConfig.tier2Percent);
  const [cfgTier3, setCfgTier3] = useState(systemSettings.matrixConfig.tier3Percent);
  const [cfgTier4, setCfgTier4] = useState(systemSettings.matrixConfig.tier4Percent);
  const [cfgDuration, setCfgDuration] = useState<number>(systemSettings.defaultExamDurationMinutes);
  const [cfgQCount, setCfgQCount] = useState<number>(systemSettings.defaultExamQuestionCount);
  const [cfgPen1, setCfgPen1] = useState(systemSettings.tabSwitchConfig.firstPenalty);
  const [cfgPen2, setCfgPen2] = useState(systemSettings.tabSwitchConfig.secondPenalty);
  const [cfgPen3, setCfgPen3] = useState(systemSettings.tabSwitchConfig.thirdPenalty);
  const [cfgAutoSub, setCfgAutoSub] = useState(systemSettings.tabSwitchConfig.autoSubmitThreshold);
  const [cfgMaintenance, setCfgMaintenance] = useState(systemSettings.maintenanceMode);
  const [cfgMaintenanceMsg, setCfgMaintenanceMsg] = useState(systemSettings.maintenanceMessage);

  useEffect(() => {
    setCfgTier1(systemSettings.matrixConfig.tier1Percent);
    setCfgTier2(systemSettings.matrixConfig.tier2Percent);
    setCfgTier3(systemSettings.matrixConfig.tier3Percent);
    setCfgTier4(systemSettings.matrixConfig.tier4Percent);
    setCfgDuration(systemSettings.defaultExamDurationMinutes);
    setCfgQCount(systemSettings.defaultExamQuestionCount);
    setCfgPen1(systemSettings.tabSwitchConfig.firstPenalty);
    setCfgPen2(systemSettings.tabSwitchConfig.secondPenalty);
    setCfgPen3(systemSettings.tabSwitchConfig.thirdPenalty);
    setCfgAutoSub(systemSettings.tabSwitchConfig.autoSubmitThreshold);
    setCfgMaintenance(systemSettings.maintenanceMode);
    setCfgMaintenanceMsg(systemSettings.maintenanceMessage);
  }, [systemSettings]);

  const matrixSum = Number(cfgTier1) + Number(cfgTier2) + Number(cfgTier3) + Number(cfgTier4);

  // === Tab 3: Proctoring Filters & Custom Deltas ===
  const [attemptFilter, setAttemptFilter] = useState<
    'NEEDS_REVIEW' | 'ALL' | ExamAttempt['integrityStatus']
  >('NEEDS_REVIEW');
  const [attemptSearch, setAttemptSearch] = useState('');
  const [attemptClearElo, setAttemptClearElo] = useState(18);
  const [attemptClearTrust, setAttemptClearTrust] = useState(15);
  const [attemptPenaltyElo, setAttemptPenaltyElo] = useState(-30);
  const [attemptPenaltyTrust, setAttemptPenaltyTrust] = useState(-20);
  const [appealReplyMap, setAppealReplyMap] = useState<Record<string, string>>({});
  const [appealEloMap, setAppealEloMap] = useState<Record<string, number>>({});
  const [appealTrustMap, setAppealTrustMap] = useState<Record<string, number>>({});

  // === Tab 5: Audit Filters ===
  const [auditQuery, setAuditQuery] = useState('');
  const [auditActorFilter, setAuditActorFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditFromDate, setAuditFromDate] = useState('');
  const [auditToDate, setAuditToDate] = useState('');

  // === Tab 6: Tournament CRUD, Duel Rooms, Simulator, Full Backup ===
  const [tourTitle, setTourTitle] = useState(
    'Khảo Sát Chất Lượng Học Kỳ Cấp 3 (THPT) Toàn Trường'
  );
  const [tourSubject, setTourSubject] = useState('all');
  const [tourDuration, setTourDuration] = useState(15);
  const [tourQCount, setTourQCount] = useState(8);
  const [tourStatus, setTourStatus] = useState<'LIVE' | 'UPCOMING' | 'COMPLETED'>('LIVE');
  const [editingTourId, setEditingTourId] = useState<string | null>(null);
  const [eTourTitle, setETourTitle] = useState('');
  const [eTourDuration, setETourDuration] = useState(15);
  const [eTourQCount, setETourQCount] = useState(8);
  const [expandedTourId, setExpandedTourId] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab === 'enterprise_v2' && currentUser?.role === 'SUPER_ADMIN') {
      void adminRefreshDuelRooms();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, currentUser?.role]);

  const parameterizedQuestions = useMemo(
    () => questions.filter((q) => q.isParameterized),
    [questions]
  );
  const [simQuestionId, setSimQuestionId] = useState<string>(
    parameterizedQuestions[0]?.id || questions[0]?.id || 'q_math10_01'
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

  const [jsonInputText, setJsonInputText] = useState('');
  const [fullBackupJson, setFullBackupJson] = useState('');
  const backupFileRef = useRef<HTMLInputElement>(null);

  // === Tab 4: Bulk CSV User Import Modal ===
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvImportResult, setCsvImportResult] = useState<{
    importedCount: number;
    skippedCount: number;
    errors: string[];
    errorMessage?: string;
  } | null>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadSampleCsv = () => {
    const sample = [
      'username,email,fullName,role,grade,className,schoolName,password,inviteCode',
      'hs_nguyenvana,nguyenvana@school.edu.vn,Nguyễn Văn A,STUDENT,10,10A1,THPT Chu Văn An,MAT_KHAU_RIENG_HOC_SINH,',
      'gv_tranminh,tranminh@school.edu.vn,Trần Minh,TEACHER,10,GV-TOAN,THPT Chu Văn An,MAT_KHAU_RIENG_GIAO_VIEN,',
    ].join('\n');
    downloadBrowserFile('mau-nhap-tai-khoan-uniknow.csv', sample, 'text/csv;charset=utf-8');
    addToast(
      'success',
      'Đã tải file mẫu CSV!',
      'Bao gồm các cột: username, email, fullName, role, grade, className, schoolName, password, inviteCode.'
    );
  };

  const handleCsvImportSubmit = async () => {
    if (!csvText.trim()) {
      addToast('warning', 'Chưa có dữ liệu CSV', 'Vui lòng chọn file .csv hoặc dán danh sách tài khoản.');
      return;
    }
    setCsvImporting(true);
    setCsvImportResult(null);
    try {
      const res = await fetch('/api/admin/users/import-csv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getClientAuthHeaders(),
        },
        body: JSON.stringify({ csvText }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        importedCount?: number;
        skippedCount?: number;
        errors?: string[];
        error?: string;
      } | null;

      if (!res.ok || !data?.success) {
        const errMsg = data?.error || `Lỗi máy chủ (HTTP ${res.status})`;
        setCsvImportResult({
          importedCount: 0,
          skippedCount: 0,
          errors: [],
          errorMessage: errMsg,
        });
        addToast('error', 'Nhập CSV thất bại', errMsg);
        return;
      }

      const importedCount = Number(data.importedCount || 0);
      const skippedCount = Number(data.skippedCount || 0);
      const errors = Array.isArray(data.errors) ? data.errors : [];
      setCsvImportResult({ importedCount, skippedCount, errors });
      addToast(
        importedCount > 0 ? 'success' : 'warning',
        importedCount > 0
          ? `Đã tạo mới ${importedCount} tài khoản`
          : 'Không có tài khoản mới nào được tạo',
        `Đã tạo mới ${importedCount} tài khoản · Bỏ qua ${skippedCount} tài khoản trùng${
          errors.length > 0 ? ` · ${errors.length} dòng lỗi` : ''
        }.`
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Không thể kết nối máy chủ.';
      setCsvImportResult({
        importedCount: 0,
        skippedCount: 0,
        errors: [],
        errorMessage: errMsg,
      });
      addToast('error', 'Lỗi kết nối khi nhập CSV', errMsg);
    } finally {
      setCsvImporting(false);
    }
  };

  // === Day-2 SRE: VPS 24/7 Health, Storage & Gmail Alerting ===
  const [opsMetrics, setOpsMetrics] = useState<AdminOpsMetrics | null>(null);
  const [opsLoading, setOpsLoading] = useState(false);
  const [opsError, setOpsError] = useState<string | null>(null);
  const [opsLastFetchedAt, setOpsLastFetchedAt] = useState<string | null>(null);
  const [testingAlertEmail, setTestingAlertEmail] = useState(false);

  const fetchOpsMetrics = async (manual = false) => {
    if (currentUser?.role !== 'SUPER_ADMIN') return;
    setOpsLoading(true);
    setOpsError(null);
    try {
      const res = await fetch('/api/admin/ops/metrics', {
        method: 'GET',
        headers: {
          ...getClientAuthHeaders(),
        },
      });
      const payload = (await res.json().catch(() => null)) as
        | (Partial<AdminOpsMetrics> & { error?: string; metrics?: Partial<AdminOpsMetrics> })
        | null;
      if (!res.ok || !payload) {
        const errMsg = payload?.error || `Không thể tải chỉ số VPS (HTTP ${res.status})`;
        setOpsError(errMsg);
        if (manual) {
          addToast('error', 'Không thể làm mới chỉ số VPS', errMsg);
        }
        return;
      }
      const raw =
        payload.metrics && typeof payload.metrics === 'object' ? payload.metrics : payload;
      const normalized: AdminOpsMetrics = {
        ok: Boolean(raw.ok ?? true),
        uptimeSeconds: Number(raw.uptimeSeconds ?? 0),
        memoryUsedMb: Number(raw.memoryUsedMb ?? 0),
        memoryTotalMb: Number(raw.memoryTotalMb ?? 0),
        memoryPercent: Number(raw.memoryPercent ?? 0),
        diskUsedPercent:
          typeof raw.diskUsedPercent === 'number' && Number.isFinite(raw.diskUsedPercent)
            ? raw.diskUsedPercent
            : null,
        diskFreeGb:
          typeof raw.diskFreeGb === 'number' && Number.isFinite(raw.diskFreeGb)
            ? raw.diskFreeGb
            : null,
        http5xxLastHour: Number(raw.http5xxLastHour ?? 0),
        dbOk: Boolean(raw.dbOk ?? false),
        cacheOk: Boolean(raw.cacheOk ?? false),
        smtpConfigured: Boolean(raw.smtpConfigured ?? false),
        r2Configured: Boolean(raw.r2Configured ?? false),
        lastBackupFile: typeof raw.lastBackupFile === 'string' ? raw.lastBackupFile : null,
        lastAlertAt: typeof raw.lastAlertAt === 'string' ? raw.lastAlertAt : null,
      };
      setOpsMetrics(normalized);
      setOpsLastFetchedAt(new Date().toLocaleTimeString('vi-VN'));
      if (manual) {
        addToast(
          'success',
          'Đã cập nhật chỉ số vận hành VPS',
          'Dữ liệu giám sát 24/7 đã được đồng bộ mới nhất.'
        );
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Không thể kết nối tới máy chủ.';
      setOpsError(errMsg);
      if (manual) {
        addToast('error', 'Lỗi kết nối giám sát VPS', errMsg);
      }
    } finally {
      setOpsLoading(false);
    }
  };

  useEffect(() => {
    if (
      currentUser?.role === 'SUPER_ADMIN' &&
      (activeTab === 'overview' || (activeTab as string) === 'settings')
    ) {
      void fetchOpsMetrics(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, currentUser?.role]);

  const handleSendTestAlertEmail = async () => {
    setTestingAlertEmail(true);
    try {
      const res = await fetch('/api/admin/ops/test-alert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getClientAuthHeaders(),
        },
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        sentViaSmtp?: boolean;
        message?: string;
        error?: string;
      } | null;

      if (!res.ok || data?.success === false) {
        addToast(
          'error',
          'Gửi email kiểm tra thất bại',
          data?.message || data?.error || `Lỗi máy chủ (HTTP ${res.status})`
        );
        return;
      }

      addToast(
        data?.sentViaSmtp === false ? 'warning' : 'success',
        data?.sentViaSmtp === false
          ? 'Đã kiểm tra cảnh báo (Chế độ ghi log)'
          : 'Đã gửi email kiểm tra cảnh báo!',
        data?.message || 'Yêu cầu kiểm tra cảnh báo Gmail đã được xử lý.'
      );
      void fetchOpsMetrics(false);
    } catch (err) {
      addToast(
        'error',
        'Lỗi kết nối khi gửi cảnh báo',
        err instanceof Error ? err.message : 'Không thể kết nối máy chủ.'
      );
    } finally {
      setTestingAlertEmail(false);
    }
  };

  // === Academic Year Rollover Wizard ===
  const [rolloverModalOpen, setRolloverModalOpen] = useState(false);
  const [rolloverAcademicYear, setRolloverAcademicYear] = useState('2027 - 2028');
  const [rolloverConfirmPhrase, setRolloverConfirmPhrase] = useState('');
  const [rolloverSubmitting, setRolloverSubmitting] = useState(false);
  const [rolloverError, setRolloverError] = useState<string | null>(null);
  const [rolloverResult, setRolloverResult] = useState<AcademicYearRolloverResult | null>(null);

  const openRolloverWizard = () => {
    setRolloverError(null);
    setRolloverResult(null);
    setRolloverConfirmPhrase('');
    setRolloverModalOpen(true);
  };

  const isRolloverConfirmed =
    rolloverConfirmPhrase.trim() === 'CHUYEN NAM HOC' &&
    rolloverAcademicYear.trim().length > 0;

  const handleExecuteRollover = async () => {
    if (!isRolloverConfirmed || rolloverSubmitting) return;
    setRolloverSubmitting(true);
    setRolloverError(null);
    try {
      const targetYear = rolloverAcademicYear.trim();
      const res = await fetch('/api/admin/academic-year/rollover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getClientAuthHeaders(),
        },
        body: JSON.stringify({
          newAcademicYear: targetYear,
          archiveOldClassrooms: true,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        newAcademicYear?: string;
        archivedClassroomsCount?: number;
        alumniGraduatedCount?: number;
        promotedTo12Count?: number;
        promotedTo11Count?: number;
        error?: string;
      } | null;

      if (!res.ok || !data?.success) {
        const errMsg = data?.error || `Lỗi máy chủ khi chuyển năm học (HTTP ${res.status})`;
        setRolloverError(errMsg);
        addToast('error', 'Chuyển năm học thất bại', errMsg);
        return;
      }

      const summary: AcademicYearRolloverResult = {
        newAcademicYear: data.newAcademicYear || targetYear,
        archivedClassroomsCount: Number(data.archivedClassroomsCount ?? 0),
        alumniGraduatedCount: Number(data.alumniGraduatedCount ?? 0),
        promotedTo12Count: Number(data.promotedTo12Count ?? 0),
        promotedTo11Count: Number(data.promotedTo11Count ?? 0),
      };
      setRolloverResult(summary);
      setRolloverConfirmPhrase('');
      addToast(
        'success',
        `Đã chuyển sang năm học ${summary.newAcademicYear}!`,
        `Lưu trữ ${summary.archivedClassroomsCount} lớp · Tốt nghiệp ${summary.alumniGraduatedCount} HS Khối 12 · Lên K12: ${summary.promotedTo12Count} · Lên K11: ${summary.promotedTo11Count}.`
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Không thể kết nối máy chủ.';
      setRolloverError(errMsg);
      addToast('error', 'Lỗi kết nối khi chuyển năm học', errMsg);
    } finally {
      setRolloverSubmitting(false);
    }
  };

  // === Tab 7: Feedback Filters ===
  const [fbReplyDrafts, setFbReplyDrafts] = useState<Record<string, string>>({});
  const [fbStatusFilter, setFbStatusFilter] = useState<'ALL' | FeedbackStatus>('ALL');
  const [fbSearch, setFbSearch] = useState('');

  // Computed metrics & filtered lists
  const bellCurve = useMemo(() => computeBellCurveFromAttempts(examAttempts), [examAttempts]);

  const filteredAttempts = useMemo(() => {
    const q = attemptSearch.trim().toLowerCase();
    return examAttempts.filter((att) => {
      if (attemptFilter === 'NEEDS_REVIEW' && att.integrityStatus === 'CLEAN') return false;
      if (
        attemptFilter !== 'NEEDS_REVIEW' &&
        attemptFilter !== 'ALL' &&
        att.integrityStatus !== attemptFilter
      ) {
        return false;
      }
      if (!q) return true;
      return `${att.userFullName} ${att.userEmail} ${att.userClass} ${att.seedSignature} ${att.examTitle}`
        .toLowerCase()
        .includes(q);
    });
  }, [examAttempts, attemptFilter, attemptSearch]);

  const auditActors = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.actorEmail))).sort(),
    [auditLogs]
  );
  const auditActions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.actionType))).sort(),
    [auditLogs]
  );
  const filteredAuditLogs = useMemo(
    () =>
      filterAuditLogs(auditLogs, {
        query: auditQuery,
        actorEmail: auditActorFilter,
        actionType: auditActionFilter,
        fromDate: auditFromDate,
        toDate: auditToDate,
      }),
    [auditLogs, auditQuery, auditActorFilter, auditActionFilter, auditFromDate, auditToDate]
  );

  const filteredFeedbacks = useMemo(() => {
    const q = fbSearch.trim().toLowerCase();
    return feedbackItems.filter((fb) => {
      if (fbStatusFilter !== 'ALL' && fb.status !== fbStatusFilter) return false;
      if (!q) return true;
      return `${fb.authorName} ${fb.title} ${fb.content} ${fb.category}`.toLowerCase().includes(q);
    });
  }, [feedbackItems, fbStatusFilter, fbSearch]);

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
              Vui lòng đăng nhập bằng tài khoản Super Admin để truy cập Trung tâm Điều hành.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <UiverseMagicButton variant="amber" size="lg" onClick={() => setRoute('auth')}>
                🔐 Đăng Nhập Tài Khoản Quản Trị
              </UiverseMagicButton>
              <UiverseNeoBrutalButton accent="indigo" onClick={() => setRoute('landing')}>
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
  const pendingTeacherAppsCount = teacherApplications.filter(
    (a) => a.status === 'PENDING_REVIEW' || a.status === 'NEEDS_MORE_INFO'
  ).length;
  const pendingAdminQueueCount = users.filter(
    (u) => Boolean(u.pendingAdminPromotion) && u.role !== 'SUPER_ADMIN' && !u.isImmutableRoot
  ).length;
  const fairnessIndex =
    studentUsers.length > 0
      ? Number(
          (
            studentUsers.reduce((acc, s) => acc + s.trustScore, 0) /
            studentUsers.length
          ).toFixed(1)
        )
      : 100;
  const archivedClassroomsCount = classrooms.filter(
    (c) => Boolean((c as { isArchived?: boolean }).isArchived)
  ).length;
  const activeClassroomsCount = classrooms.length - archivedClassroomsCount;
  const alumniStudentsCount = studentUsers.filter(
    (u) => Boolean((u as { isAlumni?: boolean }).isAlumni)
  ).length;

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-8">
      {/* Admin Top Control Header */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold text-[#B45309] dark:text-[#FBBF24]">
              <span>👑 IMMUTABLE ROOT ADMIN: {currentUser.email}</span>
              <span>·</span>
              <span>{systemSettings.maintenanceMode ? '🛠️ ĐANG BẢO TRÌ' : '🟢 HỆ THỐNG ONLINE'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Trung Tâm Điều Hành &amp; Giám Sát Toàn Diện (Super Admin)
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
              🛠️ Chạy Chẩn Đoán 8/8 Checks
            </UiverseMagicButton>
            <UiverseNeoBrutalButton accent="cyan" size="sm" onClick={() => setRoute('dashboard')}>
              👁️ Góc Nhìn Học Sinh
            </UiverseNeoBrutalButton>
            <UiverseNeoBrutalButton accent="indigo" size="sm" onClick={() => setRoute('exam')}>
              🧪 Phòng Thi Sandbox
            </UiverseNeoBrutalButton>
          </div>
        </div>

        <div className="pt-6 mt-6 border-t border-[#E6E0D4] dark:border-[#27272A]">
          <UiverseSegmentedTabs
            tabs={[
              { id: 'overview', label: '1. Tổng Quan & Cấu Hình' },
              {
                id: 'questions',
                label: '2. Câu Hỏi · Môn · Flashcard',
                count: questions.length,
              },
              {
                id: 'proctoring',
                label: '3. Cờ Gian Lận & Kháng Cáo',
                count: flaggedAttempts.length + pendingAppeals.length,
              },
              {
                id: 'users',
                label: '4. Người Dùng & Phân Quyền',
                count: users.length,
              },
              {
                id: 'audit',
                label: '5. Nhật Ký Kiểm Toán',
                count: auditLogs.length,
              },
              {
                id: 'enterprise_v2',
                label: '6. Kỳ Thi · Phòng 1v1 · Mô Phỏng · Backup',
              },
              {
                id: 'feedback_admin',
                label: '7. Quản Lý Góp Ý',
                count: feedbackItems.length,
              },
              {
                id: 'teacher_kyb',
                label: '8. Duyệt Giáo Viên & Lớp Học',
                count: pendingTeacherAppsCount + classrooms.length,
              },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as typeof activeTab)}
          />
        </div>
      </UiverseSpotlightBentoCard>

      {/* ============================================================================
          TAB 1: OVERVIEW, DYNAMIC BELL CURVE & PERSISTED SYSTEM SETTINGS
          ============================================================================ */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <UiverseSpotlightBentoCard>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                1. Học Sinh Đang Hoạt Động
              </div>
              <div className="font-mono text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-2 tabular-nums">
                {studentUsers.length} Học sinh
              </div>
              <div className="text-xs font-semibold text-[#059669] dark:text-[#34D399] mt-1">
                Tổng tài khoản: {users.length}
              </div>
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                2. Phiên Thi Đã Ghi Nhận
              </div>
              <div className="font-mono text-3xl font-extrabold text-[#F97316] dark:text-[#FB923C] mt-2 tabular-nums">
                {examAttempts.length} Phiên thi
              </div>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                Điểm TB thực tế: {bellCurve.mean}/10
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
                Trung bình Trust Score học sinh
              </div>
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                4. Hồ Sơ Chờ Xử Lý
              </div>
              <div className="font-mono text-3xl font-extrabold text-[#D97706] dark:text-[#FBBF24] mt-2 tabular-nums">
                {flaggedAttempts.length + pendingAppeals.length + pendingTeacherAppsCount + pendingAdminQueueCount} Hồ sơ
              </div>
              <div className="flex gap-3 mt-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab('proctoring')}
                  className="text-[#B45309] dark:text-[#FBBF24] hover:underline cursor-pointer"
                >
                  Cờ thi ({flaggedAttempts.length + pendingAppeals.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('teacher_kyb')}
                  className="text-[#059669] dark:text-[#34D399] hover:underline cursor-pointer"
                >
                  Duyệt GV ({pendingTeacherAppsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className="text-[#B45309] dark:text-[#FBBF24] hover:underline cursor-pointer"
                >
                  Chờ Admin ({pendingAdminQueueCount})
                </button>
              </div>
            </UiverseSpotlightBentoCard>
          </div>

          {/* VPS 24/7 Health, Storage & Gmail Alerting Card */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(14, 165, 233, 0.14)">
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] tracking-wide">
                    DAY-2 SRE WATCHDOG · POSTGRESQL · REDIS · CLOUDFLARE R2 · GMAIL SMTP
                  </span>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    🖥️ Giám Sát Vận Hành VPS 24/7 &amp; Cảnh Báo Gmail
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Theo dõi tài nguyên máy chủ thời gian thực và tự động gửi cảnh báo Gmail khi DB/Redis gián đoạn, RAM/Disk &gt; 85% hoặc lỗi 5xx &gt;= 20/giờ
                    {opsLastFetchedAt ? ` · Cập nhật lúc ${opsLastFetchedAt}` : ''}.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <UiverseNeoBrutalButton
                    accent="indigo"
                    size="sm"
                    disabled={opsLoading}
                    onClick={() => void fetchOpsMetrics(true)}
                  >
                    {opsLoading ? '⏳ Đang làm mới...' : '🔄 Làm mới'}
                  </UiverseNeoBrutalButton>
                  <UiverseMagicButton
                    variant="amber"
                    size="sm"
                    disabled={testingAlertEmail}
                    onClick={() => void handleSendTestAlertEmail()}
                  >
                    {testingAlertEmail ? '⏳ Đang gửi...' : '📧 Gửi Email Kiểm Tra Cảnh Báo'}
                  </UiverseMagicButton>
                </div>
              </div>

              {opsError && (
                <div className="p-3.5 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/35 border border-[#FECDD3] dark:border-rose-900 text-xs text-[#BE123C] dark:text-rose-300 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">⚠️ {opsError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchOpsMetrics(true)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181B] border border-current font-bold cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              )}

              {!opsMetrics && opsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="h-28 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <>
                  {/* Status Pills + Formatted Uptime */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-xs font-bold border ${
                        opsMetrics?.dbOk
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399] border-[#059669]/40'
                          : 'bg-[#FFF1F2] dark:bg-rose-950/50 text-[#BE123C] dark:text-[#FDA4AF] border-[#E11D48]/40'
                      }`}
                    >
                      <span>{opsMetrics?.dbOk ? '🟢' : '🔴'}</span>
                      <span>Database: {opsMetrics?.dbOk ? 'OK (Kết nối tốt)' : 'Mất kết nối'}</span>
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-xs font-bold border ${
                        opsMetrics?.cacheOk
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399] border-[#059669]/40'
                          : 'bg-[#FFF1F2] dark:bg-rose-950/50 text-[#BE123C] dark:text-[#FDA4AF] border-[#E11D48]/40'
                      }`}
                    >
                      <span>{opsMetrics?.cacheOk ? '🟢' : '🔴'}</span>
                      <span>Redis Cache: {opsMetrics?.cacheOk ? 'OK (Hoạt động)' : 'Gián đoạn'}</span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-xs font-bold bg-[#FAF7F2] dark:bg-[#202024] text-[#1C1917] dark:text-[#F4F4F5] border border-[#DFD7C8] dark:border-[#3F3F46] tabular-nums">
                      <span>⏱️ Uptime:</span>
                      <span>{formatOpsUptimeVi(opsMetrics?.uptimeSeconds ?? 0)}</span>
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-xs font-bold border ${
                        opsMetrics?.ok !== false
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399] border-[#059669]/40'
                          : 'bg-[#FFFBEB] dark:bg-amber-950/50 text-[#B45309] dark:text-[#FBBF24] border-[#D97706]/40'
                      }`}
                    >
                      <span>{opsMetrics?.ok !== false ? '🛡️ Watchdog: Ổn định' : '⚠️ Watchdog: Cảnh báo ngưỡng'}</span>
                    </span>
                  </div>

                  {/* 4-Tile Bento Metrics Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {/* Tile 1: RAM Usage Bar */}
                    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#57534E] dark:text-[#A1A1AA]">
                          Bộ Nhớ RAM VPS
                        </span>
                        <span
                          className={`font-mono text-xs font-extrabold tabular-nums ${
                            (opsMetrics?.memoryPercent ?? 0) > 85
                              ? 'text-[#BE123C] dark:text-[#FDA4AF]'
                              : (opsMetrics?.memoryPercent ?? 0) > 70
                              ? 'text-[#D97706] dark:text-[#FBBF24]'
                              : 'text-[#059669] dark:text-[#34D399]'
                          }`}
                        >
                          {opsMetrics?.memoryPercent ?? 0}%
                        </span>
                      </div>
                      <div className="font-mono text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                        {opsMetrics?.memoryUsedMb ?? 0} / {opsMetrics?.memoryTotalMb ?? 0} MB · {opsMetrics?.memoryPercent ?? 0}%
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#E6E0D4] dark:bg-[#27272A] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            (opsMetrics?.memoryPercent ?? 0) > 85
                              ? 'bg-[#E11D48]'
                              : (opsMetrics?.memoryPercent ?? 0) > 70
                              ? 'bg-[#F59E0B]'
                              : 'bg-[#10B981]'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(2, opsMetrics?.memoryPercent ?? 0))}%`,
                          }}
                        />
                      </div>
                      <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                        Ngưỡng báo động tự động: &gt; 85% RAM
                      </span>
                    </div>

                    {/* Tile 2: Disk Free & Usage */}
                    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#57534E] dark:text-[#A1A1AA]">
                          Lưu Trữ Ổ Đĩa (Disk)
                        </span>
                        <span
                          className={`font-mono text-xs font-extrabold tabular-nums ${
                            (opsMetrics?.diskUsedPercent ?? 0) > 85
                              ? 'text-[#BE123C] dark:text-[#FDA4AF]'
                              : (opsMetrics?.diskUsedPercent ?? 0) > 70
                              ? 'text-[#D97706] dark:text-[#FBBF24]'
                              : 'text-[#059669] dark:text-[#34D399]'
                          }`}
                        >
                          {opsMetrics?.diskUsedPercent !== null && opsMetrics?.diskUsedPercent !== undefined
                            ? `${opsMetrics.diskUsedPercent}%`
                            : 'N/A'}
                        </span>
                      </div>
                      <div className="font-mono text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                        {opsMetrics?.diskFreeGb !== null && opsMetrics?.diskFreeGb !== undefined
                          ? `${Number(opsMetrics.diskFreeGb.toFixed(2))} GB trống`
                          : 'Đang kiểm tra ổ đĩa'}
                        {opsMetrics?.diskUsedPercent !== null && opsMetrics?.diskUsedPercent !== undefined
                          ? ` · ${opsMetrics.diskUsedPercent}%`
                          : ''}
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#E6E0D4] dark:bg-[#27272A] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            (opsMetrics?.diskUsedPercent ?? 0) > 85
                              ? 'bg-[#E11D48]'
                              : (opsMetrics?.diskUsedPercent ?? 0) > 70
                              ? 'bg-[#F59E0B]'
                              : 'bg-[#0EA5E9]'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(2, opsMetrics?.diskUsedPercent ?? 0))}%`,
                          }}
                        />
                      </div>
                      <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                        Tự động dọn tệp đính kèm chat &gt; 180 ngày
                      </span>
                    </div>

                    {/* Tile 3: Rolling 1-Hour HTTP 5xx Error Count */}
                    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#57534E] dark:text-[#A1A1AA]">
                          Lỗi Máy Chủ 5xx (1 Giờ Qua)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            (opsMetrics?.http5xxLastHour ?? 0) === 0
                              ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399]'
                              : (opsMetrics?.http5xxLastHour ?? 0) >= 20
                              ? 'bg-[#FFF1F2] dark:bg-rose-950/60 text-[#BE123C] dark:text-[#FDA4AF]'
                              : 'bg-[#FFFBEB] dark:bg-amber-950/60 text-[#B45309] dark:text-[#FBBF24]'
                          }`}
                        >
                          {(opsMetrics?.http5xxLastHour ?? 0) === 0 ? 'CLEAN' : 'MONITORING'}
                        </span>
                      </div>
                      <div
                        className={`font-mono text-2xl font-extrabold tabular-nums ${
                          (opsMetrics?.http5xxLastHour ?? 0) >= 20
                            ? 'text-[#BE123C] dark:text-[#FDA4AF]'
                            : (opsMetrics?.http5xxLastHour ?? 0) > 0
                            ? 'text-[#D97706] dark:text-[#FBBF24]'
                            : 'text-[#1C1917] dark:text-[#F4F4F5]'
                        }`}
                      >
                        {opsMetrics?.http5xxLastHour ?? 0} lỗi 5xx
                      </div>
                      <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                        Cửa sổ trượt 60 phút · Báo động khi &gt;= 20 lỗi
                      </span>
                    </div>

                    {/* Tile 4: R2 Off-site Backup & Gmail SMTP Status */}
                    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                            opsMetrics?.smtpConfigured
                              ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border-[#059669]/40'
                              : 'bg-[#FFFBEB] dark:bg-amber-950/60 text-[#B45309] dark:text-[#FBBF24] border-[#D97706]/40'
                          }`}
                        >
                          {opsMetrics?.smtpConfigured ? '📧 SMTP: Đã cấu hình' : '📧 SMTP: Fallback Log'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                            opsMetrics?.r2Configured
                              ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border-[#059669]/40'
                              : 'bg-[#FAF7F2] dark:bg-[#18181B] text-[#57534E] dark:text-[#A1A1AA] border-[#DFD7C8] dark:border-[#3F3F46]'
                          }`}
                        >
                          {opsMetrics?.r2Configured ? '☁️ R2: Off-site Bật' : '☁️ R2: Cục bộ'}
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                          Bản sao lưu gần nhất:
                        </div>
                        <div
                          className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA] truncate"
                          title={opsMetrics?.lastBackupFile || 'Chưa có tệp sao lưu'}
                        >
                          {opsMetrics?.lastBackupFile || 'Chưa ghi nhận tệp backup'}
                        </div>
                      </div>
                      <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] truncate">
                        {opsMetrics?.lastAlertAt
                          ? `Cảnh báo cuối: ${new Date(opsMetrics.lastAlertAt).toLocaleString('vi-VN')}`
                          : 'Chưa phát sinh cảnh báo sự cố'}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </UiverseSpotlightBentoCard>

          {/* Autonomous Self-Diagnostics */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
                    AUTONOMOUS SELF-DIAGNOSTICS (8/8 CHECKS)
                  </span>
                  <h2 className="text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    Trạm Tự Kiểm Tra &amp; Tự Sửa Lỗi Khép Kín
                  </h2>
                </div>
                <UiverseMagicButton variant="emerald" size="sm" onClick={runSelfDiagnosticsAndAutoFix}>
                  🛠️ Chạy Lại 8 Bài Kiểm Định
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
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border border-[#059669]/40'
                            : 'bg-[#FFFBEB] text-[#B45309] border border-[#D97706]/40'
                        }`}
                      >
                        ✓ {chk.status} ({chk.executionMs}ms)
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">{chk.detailMessage}</p>
                  </div>
                ))}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* Cybersecurity & Pentest */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    CRYPTOGRAPHIC VAULT · AST FIREWALL · RBAC
                  </span>
                  <h2 className="text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    Trung Tâm An Ninh Mạng &amp; Kiểm Thử Xâm Nhập
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStrictSourceProtection(!strictSourceProtection)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      strictSourceProtection
                        ? 'bg-[#FFF1F2] border-[#E11D48] text-[#BE123C]'
                        : 'bg-[#FAF7F2] dark:bg-[#27272A] border-[#D8D0C5] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8]'
                    }`}
                  >
                    {strictSourceProtection ? '🔐 Source Guard: ĐANG BẬT' : '🛡️ Source Guard: ĐANG TẮT'}
                  </button>
                  <UiverseMagicButton
                    variant="emerald"
                    size="sm"
                    onClick={() => setPentestReport(runSecurityPenetrationSelfTest())}
                  >
                    🛡️ Chạy Kiểm Thử Bảo Mật 5/5
                  </UiverseMagicButton>
                </div>
              </div>

              {pentestReport && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
                  {pentestReport.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{chk.title}</span>
                        <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-[#ECFDF5] text-[#047857]">
                          {chk.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">{chk.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </UiverseSpotlightBentoCard>

          {/* Dynamic Bell Curve & Editable System Settings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <UiverseSpotlightBentoCard className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Biểu Đồ Phổ Điểm Thực Tế ({bellCurve.totalCount} bài thi)
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Tính trực tiếp từ examAttempts trên Server
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
                  Mean = {bellCurve.mean} · σ = {bellCurve.stdDev}
                </span>
              </div>

              {bellCurve.totalCount === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="📊"
                  title="Chưa có dữ liệu điểm số thực tế"
                  description="Phổ điểm sẽ tự động cập nhật ngay khi có học sinh hoàn thành bài thi."
                />
              ) : (
                <div className="grid grid-cols-10 gap-2 items-end h-44 pt-6 px-2 border-b border-[#E6E0D4] dark:border-[#27272A]">
                  {bellCurve.buckets.map((bar) => (
                    <div
                      key={bar.range}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                      title={`${bar.range}đ: ${bar.count} bài`}
                    >
                      <span className="font-mono text-[10px] font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                        {bar.count}
                      </span>
                      <div
                        className="w-full rounded-t-lg bg-gradient-to-t from-[#4F46E5] to-[#F97316]"
                        style={{ height: `${Math.max(4, bar.pct)}%` }}
                      />
                      <span className="font-mono text-[10px] text-[#57534E] dark:text-[#A1A1AA]">
                        {bar.range}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Cấu Hình Ma Trận GDPT 2018 &amp; Bảo Trì
                </h2>
                <span
                  className={`font-mono text-xs font-bold ${
                    matrixSum === 100 ? 'text-[#059669]' : 'text-[#BE123C]'
                  }`}
                >
                  Tổng ma trận: {matrixSum}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <UiverseFloatingInput
                  label="Tier 1 NB (%)"
                  type="number"
                  value={String(cfgTier1)}
                  onChange={(e) => setCfgTier1(Number(e.target.value))}
                />
                <UiverseFloatingInput
                  label="Tier 2 TH (%)"
                  type="number"
                  value={String(cfgTier2)}
                  onChange={(e) => setCfgTier2(Number(e.target.value))}
                />
                <UiverseFloatingInput
                  label="Tier 3 VD (%)"
                  type="number"
                  value={String(cfgTier3)}
                  onChange={(e) => setCfgTier3(Number(e.target.value))}
                />
                <UiverseFloatingInput
                  label="Tier 4 VDC (%)"
                  type="number"
                  value={String(cfgTier4)}
                  onChange={(e) => setCfgTier4(Number(e.target.value))}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <UiverseFloatingInput
                  label="Phút mặc định"
                  type="number"
                  value={String(cfgDuration)}
                  onChange={(e) => setCfgDuration(Number(e.target.value))}
                />
                <UiverseFloatingInput
                  label="Số câu mặc định"
                  type="number"
                  value={String(cfgQCount)}
                  onChange={(e) => setCfgQCount(Number(e.target.value))}
                />
                <UiverseFloatingInput
                  label="Phạt Tab 1 (-Trust)"
                  type="number"
                  value={String(cfgPen1)}
                  onChange={(e) => setCfgPen1(Number(e.target.value))}
                />
                <UiverseFloatingInput
                  label="Ngưỡng thu bài"
                  type="number"
                  value={String(cfgAutoSub)}
                  onChange={(e) => setCfgAutoSub(Number(e.target.value))}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <UiverseFloatingInput
                  label="Phạt Tab 2 (-Trust)"
                  type="number"
                  value={String(cfgPen2)}
                  onChange={(e) => setCfgPen2(Number(e.target.value))}
                />
                <UiverseFloatingInput
                  label="Phạt Tab 3+ (-Trust)"
                  type="number"
                  value={String(cfgPen3)}
                  onChange={(e) => setCfgPen3(Number(e.target.value))}
                />
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2.5">
                <label className="flex items-center justify-between text-xs font-bold cursor-pointer">
                  <span className="text-[#BE123C] dark:text-[#FDA4AF]">
                    🛠️ Bật Chế Độ Bảo Trì (Khóa Phòng Thi &amp; Đấu Trường 1v1 đối với Học sinh)
                  </span>
                  <input
                    type="checkbox"
                    checked={cfgMaintenance}
                    onChange={(e) => setCfgMaintenance(e.target.checked)}
                  />
                </label>
                <UiverseFloatingInput
                  label="Thông báo bảo trì toàn hệ thống"
                  value={cfgMaintenanceMsg}
                  onChange={(e) => setCfgMaintenanceMsg(e.target.value)}
                />
              </div>

              <div className="flex justify-end">
                <UiverseMagicButton
                  type="button"
                  size="sm"
                  onClick={() =>
                    void adminUpdateSystemSettings({
                      maintenanceMode: cfgMaintenance,
                      maintenanceMessage: cfgMaintenanceMsg,
                      defaultExamDurationMinutes: ([15, 45, 50, 90].includes(cfgDuration)
                        ? cfgDuration
                        : 15) as 15 | 45 | 50 | 90,
                      defaultExamQuestionCount: cfgQCount,
                      matrixConfig: {
                        tier1Percent: cfgTier1,
                        tier2Percent: cfgTier2,
                        tier3Percent: cfgTier3,
                        tier4Percent: cfgTier4,
                      },
                      tabSwitchConfig: {
                        firstPenalty: cfgPen1,
                        secondPenalty: cfgPen2,
                        thirdPenalty: cfgPen3,
                        autoSubmitThreshold: cfgAutoSub,
                      },
                    })
                  }
                >
                  💾 Lưu &amp; Áp Dụng Cấu Hình Hệ Thống
                </UiverseMagicButton>
              </div>
            </UiverseSpotlightBentoCard>
          </div>

          {/* Academic Year Rollover Card in System Management Area */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
                  ACADEMIC LIFECYCLE · ARCHIVE · PROMOTION · ALUMNI
                </span>
                <h2 className="text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                  🎓 Quản Trị Chu Kỳ Năm Học &amp; Lưu Trữ Lớp Cũ
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Hiện có <strong>{activeClassroomsCount}</strong> lớp đang hoạt động ·{' '}
                  <strong>{archivedClassroomsCount}</strong> lớp lưu trữ chỉ đọc ·{' '}
                  <strong>{alumniStudentsCount}</strong> Cựu học sinh (Alumni). Thực thi chuyển giao nguyên tử cuối năm học chỉ với 1 bước xác nhận.
                </p>
              </div>
              <div className="shrink-0">
                <UiverseMagicButton variant="amber" size="sm" onClick={openRolloverWizard}>
                  🎓 Chuyển Năm Học Mới (Lên Lớp &amp; Lưu Trữ)
                </UiverseMagicButton>
              </div>
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      )}

      {/* ============================================================================
          TAB 2: 4-FORMAT QUESTION COMPOSER, SUBJECTS/CHAPTERS & FLASHCARDS CRUD
          ============================================================================ */}
      {activeTab === 'questions' && <AdminCurriculumPanel />}

      {/* ============================================================================
          TAB 3: PROCTORING INSPECTOR & APPEALS (WITH FILTER + DELETE + CUSTOM DELTAS)
          ============================================================================ */}
      {activeTab === 'proctoring' && (
        <div className="space-y-8">
          <UiverseSpotlightBentoCard className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Trung Tâm Thẩm Định Phiên Thi &amp; Chống Gian Lận
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Mặc định chỉ hiển thị phiên có cảnh báo ({flaggedAttempts.length}); chuyển bộ lọc để xem toàn bộ hoặc xóa phiên thử nghiệm.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span>Miễn trừ (+ELO/+Trust):</span>
                <input
                  type="number"
                  value={attemptClearElo}
                  onChange={(e) => setAttemptClearElo(Number(e.target.value))}
                  className="w-16 h-8 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border px-2 font-mono"
                />
                <input
                  type="number"
                  value={attemptClearTrust}
                  onChange={(e) => setAttemptClearTrust(Number(e.target.value))}
                  className="w-14 h-8 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border px-2 font-mono"
                />
                <span className="ml-2">Phạt (-ELO/-Trust):</span>
                <input
                  type="number"
                  value={attemptPenaltyElo}
                  onChange={(e) => setAttemptPenaltyElo(Number(e.target.value))}
                  className="w-16 h-8 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border px-2 font-mono"
                />
                <input
                  type="number"
                  value={attemptPenaltyTrust}
                  onChange={(e) => setAttemptPenaltyTrust(Number(e.target.value))}
                  className="w-14 h-8 rounded-lg bg-[#FAF7F2] dark:bg-[#202024] border px-2 font-mono"
                />
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'NEEDS_REVIEW', label: `Cần duyệt (${flaggedAttempts.length})` },
                  { id: 'ALL', label: `Tất cả (${examAttempts.length})` },
                  { id: 'WARNING', label: 'WARNING' },
                  { id: 'FLAGGED', label: 'FLAGGED' },
                  { id: 'INVALIDATED', label: 'INVALIDATED' },
                  { id: 'CLEAN', label: 'CLEAN' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setAttemptFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    attemptFilter === pill.id
                      ? 'bg-[#FFF7ED] border-[#F97316] text-[#C2410C]'
                      : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
              <input
                type="text"
                placeholder="Tìm thí sinh, email, seed đề..."
                value={attemptSearch}
                onChange={(e) => setAttemptSearch(e.target.value)}
                className="flex-1 min-w-[200px] h-9 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-3 text-xs"
              />
            </div>

            <div className="space-y-4">
              {filteredAttempts.length === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="🛡️"
                  title="Không có phiên thi nào khớp bộ lọc hiện tại"
                  description="Hiện có 0 phiên vi phạm chờ xử lý. Chọn 'Tất cả' nếu muốn kiểm tra hoặc dọn dẹp các phiên CLEAN."
                />
              ) : (
                filteredAttempts.map((att) => (
                  <div
                    key={att.id}
                    className={`p-5 rounded-2xl border space-y-4 ${
                      att.integrityStatus === 'CLEAN'
                        ? 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A]'
                        : 'bg-[#FFF1F2]/70 dark:bg-rose-950/35 border-[#E11D48]/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-base font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                            {formatDisplayUserName(att.userFullName)} ({att.userClass})
                          </span>
                          <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">{att.userEmail}</span>
                        </div>
                        <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] mt-0.5">
                          {att.examTitle} · Mã đề {att.seedSignature} · Điểm:{' '}
                          <strong className="text-[#F97316]">{att.scoreScale10}/10</strong>
                        </div>
                      </div>

                      <div className="font-mono text-xs font-bold">
                        Trạng thái:{' '}
                        <span
                          className={
                            att.integrityStatus === 'CLEAN' ? 'text-[#059669]' : 'text-[#E11D48]'
                          }
                        >
                          {att.integrityStatus} (Chuyển tab: {att.tabSwitchCount} lần)
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border space-y-2">
                      {att.timelineEvents.map((ev, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono border-b last:border-none pb-1 last:pb-0"
                        >
                          <span>
                            [{ev.timestamp} · +{ev.secondOffset}s] (Câu {ev.questionIndex}):{' '}
                            {ev.detail}
                          </span>
                          {ev.trustPenalty > 0 && (
                            <span className="text-[#E11D48] font-bold">-{ev.trustPenalty}% Trust</span>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <UiverseMagicButton
                        variant="emerald"
                        size="sm"
                        onClick={() =>
                          void adminResolveAttemptFlag(att.id, 'CLEAR_FLAG', {
                            eloDelta: attemptClearElo,
                            trustDelta: attemptClearTrust,
                          })
                        }
                      >
                        ✓ Miễn Trừ ({attemptClearElo >= 0 ? `+${attemptClearElo}` : attemptClearElo} ELO)
                      </UiverseMagicButton>
                      <UiverseNeoBrutalButton
                        accent="amber"
                        size="sm"
                        onClick={() =>
                          void adminResolveAttemptFlag(att.id, 'CONFIRM_CHEAT', {
                            eloDelta: attemptPenaltyElo,
                            trustDelta: attemptPenaltyTrust,
                          })
                        }
                      >
                        ⚠️ Xác Nhận Gian Lận ({attemptPenaltyElo} ELO)
                      </UiverseNeoBrutalButton>
                      <UiverseNeoBrutalButton
                        accent="rose"
                        size="sm"
                        onClick={() => void adminResolveAttemptFlag(att.id, 'BAN_USER')}
                      >
                        🚫 Khóa Tài Khoản
                      </UiverseNeoBrutalButton>
                      <button
                        type="button"
                        onClick={() => void adminDeleteAttempt(att.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-xs font-bold cursor-pointer ml-auto"
                      >
                        🗑️ Xóa phiên thi
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </UiverseSpotlightBentoCard>

          {/* Student Appeals */}
          <UiverseSpotlightBentoCard className="space-y-4">
            <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              Hàng Đợi Khiếu Nại &amp; Kháng Cáo ({pendingAppeals.length} chờ duyệt)
            </h2>
            <div className="space-y-4">
              {appeals.length === 0 ? (
                <UiverseEmptyState
                  compact
                  emoji="⚖️"
                  title="Hàng đợi kháng cáo đang trống"
                  description="Chưa có khiếu nại nào từ học sinh."
                />
              ) : (
                appeals.map((app) => {
                  const eloRefund = appealEloMap[app.id] ?? 15;
                  const trustRefund = appealTrustMap[app.id] ?? 10;
                  return (
                    <div
                      key={app.id}
                      className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold">
                          {formatDisplayUserName(app.userFullName)} ({app.userEmail}) · Loại: {app.appealType}
                        </span>
                        <span className="font-mono font-bold">{app.status}</span>
                      </div>
                      <p className="text-xs sm:text-sm">{app.studentReason}</p>

                      {app.status === 'PENDING' ? (
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <div className="flex-1 min-w-[200px]">
                            <UiverseFloatingInput
                              label="Phản hồi của Quản trị viên..."
                              value={appealReplyMap[app.id] ?? ''}
                              onChange={(e) =>
                                setAppealReplyMap((p) => ({ ...p, [app.id]: e.target.value }))
                              }
                            />
                          </div>
                          <div className="flex items-center gap-1.5 text-xs font-mono">
                            <span>+ELO</span>
                            <input
                              type="number"
                              value={eloRefund}
                              onChange={(e) =>
                                setAppealEloMap((p) => ({ ...p, [app.id]: Number(e.target.value) }))
                              }
                              className="w-16 h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2"
                            />
                            <span>+Trust</span>
                            <input
                              type="number"
                              value={trustRefund}
                              onChange={(e) =>
                                setAppealTrustMap((p) => ({ ...p, [app.id]: Number(e.target.value) }))
                              }
                              className="w-14 h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2"
                            />
                          </div>
                          <UiverseMagicButton
                            variant="emerald"
                            size="sm"
                            onClick={() =>
                              void adminResolveAppeal(
                                app.id,
                                'APPROVED',
                                appealReplyMap[app.id] || `Đã duyệt và hoàn +${eloRefund} ELO.`,
                                { eloDelta: eloRefund, trustDelta: trustRefund }
                              )
                            }
                          >
                            ✓ Chấp Thuận
                          </UiverseMagicButton>
                          <UiverseNeoBrutalButton
                            accent="rose"
                            size="sm"
                            onClick={() =>
                              void adminResolveAppeal(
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
                        <div className="text-xs font-mono font-bold text-[#059669]">
                          Phản hồi từ {formatDisplayUserName(app.resolvedBy)}: {app.adminResponse}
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
          TAB 4: USER & ROLE MANAGEMENT PANEL
          ============================================================================ */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]">
            <div>
              <div className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Nhập Danh Sách Tài Khoản Toàn Trường (CSV)
              </div>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Tạo hàng loạt tài khoản Học sinh / Giáo viên từ file CSV hoặc văn bản phân tách dấu phẩy.
              </p>
            </div>
            <UiverseNeoBrutalButton
              accent="indigo"
              size="sm"
              onClick={() => {
                setCsvImportResult(null);
                setCsvImportOpen(true);
              }}
            >
              📥 Nhập Danh Sách CSV Toàn Trường
            </UiverseNeoBrutalButton>
          </div>
          <AdminUsersPanel />
        </div>
      )}

      {/* ============================================================================
          TAB 5: IMMUTABLE AUDIT LOGS (SEARCH, FILTERS & CSV/JSON EXPORT)
          ============================================================================ */}
      {activeTab === 'audit' && (
        <UiverseSpotlightBentoCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Nhật Ký Kiểm Toán Bất Biến ({filteredAuditLogs.length}/{auditLogs.length})
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Tìm kiếm, lọc theo tác nhân/hành động/ngày và xuất CSV hoặc JSON phục vụ đối soát.
              </p>
            </div>
            <div className="flex gap-2">
              <UiverseNeoBrutalButton
                accent="emerald"
                size="sm"
                onClick={() => {
                  const csv = exportAuditLogsToCsv(filteredAuditLogs);
                  downloadBrowserFile(`audit-logs-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
                  addToast('success', 'Đã xuất CSV Nhật ký Kiểm toán', `${filteredAuditLogs.length} bản ghi.`);
                }}
              >
                📥 Xuất CSV ({filteredAuditLogs.length})
              </UiverseNeoBrutalButton>
              <UiverseNeoBrutalButton
                accent="amber"
                size="sm"
                onClick={() => {
                  downloadBrowserFile(
                    `audit-logs-${new Date().toISOString().slice(0, 10)}.json`,
                    JSON.stringify(filteredAuditLogs, null, 2),
                    'application/json'
                  );
                  addToast('success', 'Đã xuất JSON Nhật ký', `${filteredAuditLogs.length} bản ghi.`);
                }}
              >
                📄 Xuất JSON
              </UiverseNeoBrutalButton>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            <input
              type="text"
              placeholder="Tìm từ khóa, target, trước/sau..."
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              className="sm:col-span-2 lg:col-span-4 min-w-0 w-full h-9 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-3 text-xs"
            />
            <select
              aria-label="Lọc theo Actor"
              value={auditActorFilter}
              onChange={(e) => setAuditActorFilter(e.target.value)}
              className="lg:col-span-2 min-w-0 w-full h-9 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2 text-xs font-semibold"
            >
              <option value="all">Tất cả Actor</option>
              {auditActors.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo Hành động"
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              className="lg:col-span-2 min-w-0 w-full h-9 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2 text-xs font-semibold"
            >
              <option value="all">Mọi hành động</option>
              {auditActions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
            <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0">
              <input
                type="date"
                aria-label="Từ ngày UTC"
                value={auditFromDate}
                onChange={(e) => setAuditFromDate(e.target.value)}
                className="min-w-0 w-full h-9 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2 text-xs"
              />
              <input
                type="date"
                aria-label="Đến ngày UTC"
                value={auditToDate}
                onChange={(e) => setAuditToDate(e.target.value)}
                className="min-w-0 w-full h-9 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b bg-[#F3EFE6]/60 dark:bg-[#202024] text-[#57534E] dark:text-[#D4D4D8] font-bold">
                  <th className="py-3 px-3">THỜI GIAN</th>
                  <th className="py-3 px-3">ACTOR</th>
                  <th className="py-3 px-3">HÀNH ĐỘNG</th>
                  <th className="py-3 px-3">ĐỐI TƯỢNG</th>
                  <th className="py-3 px-3">TRƯỚC KHI SỬA</th>
                  <th className="py-3 px-3">SAU KHI SỬA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A]">
                {filteredAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4">
                      <UiverseEmptyState
                        compact
                        emoji="📜"
                        title="Không có bản ghi kiểm toán khớp bộ lọc"
                        description="Điều chỉnh bộ lọc thời gian hoặc từ khóa để xem thêm."
                      />
                    </td>
                  </tr>
                ) : (
                  filteredAuditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#202024]/70">
                      <td className="py-2.5 px-3 text-[#57534E] dark:text-[#A1A1AA]">{log.timestamp}</td>
                      <td className="py-2.5 px-3 text-[#B45309] dark:text-[#FBBF24] font-bold">{log.actorEmail}</td>
                      <td className="py-2.5 px-3 text-[#F97316] font-bold">{log.actionType}</td>
                      <td className="py-2.5 px-3 font-semibold">{log.targetId}</td>
                      <td className="py-2.5 px-3 text-[#57534E] dark:text-[#A1A1AA]">{log.beforeValue}</td>
                      <td className="py-2.5 px-3 text-[#059669] dark:text-[#34D399] font-bold">{log.afterValue}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* ============================================================================
          TAB 6: TOURNAMENT CRUD + LIVE 1V1 ROOMS + 5-VARIANT SIMULATOR + BACKUP
          ============================================================================ */}
      {activeTab === 'enterprise_v2' && (
        <div className="space-y-8">
          {/* 1. Tournament CRUD & Leaderboard Moderation */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  1. Điều Phối, Sửa, Xóa Kỳ Thi Chung &amp; Quản Lý Thí Sinh
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-2 lg:col-span-6">
                  <UiverseFloatingInput
                    label="Tên kỳ thi khảo sát..."
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-6">
                  <select
                    aria-label="Môn thi toàn khối"
                    value={tourSubject}
                    onChange={(e) => setTourSubject(e.target.value)}
                    className="w-full h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 text-xs font-medium"
                  >
                    <option value="all">Tổ hợp nhiều môn</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        K{s.grade} · {s.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-1 lg:col-span-3">
                  <UiverseFloatingInput
                    label="Phút"
                    type="number"
                    value={String(tourDuration)}
                    onChange={(e) => setTourDuration(Number(e.target.value) || 15)}
                  />
                </div>
                <div className="sm:col-span-1 lg:col-span-3">
                  <UiverseFloatingInput
                    label="Số câu"
                    type="number"
                    value={String(tourQCount)}
                    onChange={(e) => setTourQCount(Number(e.target.value) || 8)}
                  />
                </div>
                <div className="sm:col-span-1 lg:col-span-3">
                  <select
                    aria-label="Trạng thái kỳ thi"
                    value={tourStatus}
                    onChange={(e) => setTourStatus(e.target.value as LiveTournament['status'])}
                    className="w-full h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 text-xs font-bold"
                  >
                    <option value="LIVE">LIVE</option>
                    <option value="UPCOMING">UPCOMING</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                </div>
                <div className="sm:col-span-1 lg:col-span-3">
                  <UiverseMagicButton
                    variant="emerald"
                    className="w-full whitespace-nowrap"
                    onClick={() => {
                      if (!tourTitle.trim()) return;
                      void adminCreateTournament({
                        title: tourTitle.trim(),
                        subjectId: tourSubject,
                        durationMinutes: tourDuration,
                        questionCount: tourQCount,
                        status: tourStatus,
                        matrixConfig: systemSettings.matrixConfig,
                      });
                    }}
                  >
                    📡 Tạo &amp; Phát Sóng
                  </UiverseMagicButton>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                {liveTournaments.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-[#ECFDF5] text-[#047857]">
                            {t.status}
                          </span>
                          <span className="text-sm font-bold">{t.title}</span>
                        </div>
                        <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                          {t.durationMinutes} phút · {t.questionCount} câu · Đã tham gia: {t.registeredCount} · BXH: {t.liveLeaderboard.length}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedTourId(expandedTourId === t.id ? null : t.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-xs font-bold cursor-pointer"
                        >
                          👥 Thí sinh ({t.liveLeaderboard.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTourId(t.id);
                            setETourTitle(t.title);
                            setETourDuration(t.durationMinutes);
                            setETourQCount(t.questionCount);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-xs font-bold cursor-pointer"
                        >
                          ✏️ Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void adminToggleTournamentStatus(
                              t.id,
                              t.status === 'LIVE' ? 'COMPLETED' : 'LIVE'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18181B] border text-xs font-bold text-[#F97316] cursor-pointer"
                        >
                          {t.status === 'LIVE' ? '❄️ Kết Thúc' : '🔥 Mở LIVE'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void adminDeleteTournament(t.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-xs font-bold cursor-pointer"
                        >
                          🗑️ Xóa
                        </button>
                      </div>
                    </div>

                    {editingTourId === t.id && (
                      <div className="p-3 rounded-xl bg-white dark:bg-[#18181B] border grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                        <div className="sm:col-span-2">
                          <UiverseFloatingInput label="Tiêu đề mới" value={eTourTitle} onChange={(e) => setETourTitle(e.target.value)} />
                        </div>
                        <UiverseFloatingInput label="Phút" type="number" value={String(eTourDuration)} onChange={(e) => setETourDuration(Number(e.target.value))} />
                        <div className="flex gap-2">
                          <UiverseMagicButton
                            type="button"
                            size="sm"
                            onClick={async () => {
                              const ok = await adminUpdateTournament(t.id, {
                                title: eTourTitle,
                                durationMinutes: eTourDuration,
                                questionCount: eTourQCount,
                              });
                              if (ok) setEditingTourId(null);
                            }}
                          >
                            Lưu
                          </UiverseMagicButton>
                          <button type="button" onClick={() => setEditingTourId(null)} className="text-xs underline">
                            Hủy
                          </button>
                        </div>
                      </div>
                    )}

                    {expandedTourId === t.id && (
                      <div className="space-y-1.5 pt-2 border-t text-xs">
                        {t.liveLeaderboard.length === 0 ? (
                          <div className="text-[#78716C]">Chưa có thí sinh ghi danh trên BXH kỳ thi.</div>
                        ) : (
                          t.liveLeaderboard.map((row) => (
                            <div
                              key={row.userId}
                              className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-[#18181B] border"
                            >
                              <span>
                                <strong>{formatDisplayUserName(row.fullName)}</strong> ({row.className}) — {row.currentScore}đ
                              </span>
                              <button
                                type="button"
                                onClick={() => void adminKickTournamentParticipant(t.id, row.userId)}
                                className="px-2 py-0.5 rounded bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] font-bold cursor-pointer"
                              >
                                Loại khỏi BXH
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* 2. Live 1v1 Duel Rooms Moderator */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(79, 70, 229, 0.12)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    2. Quản Lý Phòng Đấu 1v1 Trực Tuyến ({adminDuelRooms.length} phòng)
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Theo dõi phòng PIN 6 số đang chờ/đang đấu và dọn phòng bị treo trên máy chủ.
                  </p>
                </div>
                <UiverseNeoBrutalButton
                  accent="cyan"
                  size="sm"
                  onClick={() => void adminRefreshDuelRooms()}
                >
                  🔄 Làm Mới Danh Sách Phòng
                </UiverseNeoBrutalButton>
              </div>

              {adminDuelRooms.length === 0 ? (
                <div className="text-xs text-[#78716C] p-4 rounded-xl border border-dashed text-center">
                  Không có phòng đấu 1v1 nào đang mở trên Server.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {adminDuelRooms.map((room) => (
                    <div
                      key={room.pin}
                      className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-mono font-bold text-[#F97316]">
                          PIN #{room.pin} · {room.status}
                        </div>
                        <div>
                          {formatDisplayUserName(room.hostName)} ({room.hostScore}đ) vs{' '}
                          {room.guestName ? formatDisplayUserName(room.guestName) : 'Đang chờ'} ({room.guestScore}đ)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void adminCloseDuelRoom(room.pin)}
                        className="px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] font-bold cursor-pointer"
                      >
                        🔌 Đóng Phòng
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </UiverseSpotlightBentoCard>

          {/* 3. Interactive Seed Simulator (Fixed RichMathText rendering) */}
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
            <div className="space-y-5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-4 min-w-0">
                <div className="min-w-0">
                  <span className="font-mono text-xs font-bold text-[#F97316]">
                    ALGORITHMIC ISOMORPHIC LAB · KA-TEX RENDERED
                  </span>
                  <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    3. Mô Phỏng 5 Biến Thể &amp; Thanh Trượt Seed
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto max-w-full min-w-0">
                  <select
                    aria-label="Chọn câu hỏi mô phỏng"
                    value={simQuestionId}
                    onChange={(e) => setSimQuestionId(e.target.value)}
                    className="w-full sm:w-auto sm:max-w-xs max-w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-3 py-2 text-xs font-medium"
                  >
                    {(parameterizedQuestions.length > 0 ? parameterizedQuestions : questions).map((q) => (
                      <option key={q.id} value={q.id}>
                        [{q.subjectId.toUpperCase()}] {q.topicName} ({q.questionType})
                      </option>
                    ))}
                  </select>

                  {activeSimQuestion && (
                    <button
                      type="button"
                      onClick={() =>
                        handleRunSanityCheck(activeSimQuestion, liveSliderInstance || undefined)
                      }
                      disabled={sanityLoadingId === activeSimQuestion.id}
                      className="max-w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#F97316]/40 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer"
                    >
                      {sanityLoadingId === activeSimQuestion.id
                        ? '⏳ Đang soi...'
                        : '🔍 Soi Nhanh Bằng Gemini'}
                    </button>
                  )}

                  <UiverseNeoBrutalButton
                    accent="cyan"
                    size="sm"
                    className="max-w-full"
                    onClick={() => setSimTick((t) => t + 1)}
                  >
                    🎲 Sinh 5 biến thể (#Batch {simTick})
                  </UiverseNeoBrutalButton>
                </div>
              </div>

              {liveSliderInstance && activeSimQuestion && (
                <div className="p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border-2 border-[#F97316]/35 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b">
                    <div className="flex flex-wrap items-center gap-2">
                      {[1, 2, 3, 4, 5].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setSeedSliderValue(preset)}
                          className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                            seedSliderValue === preset
                              ? 'bg-[#F97316] text-white'
                              : 'bg-[#FAF7F2] dark:bg-[#202024] border'
                          }`}
                        >
                          Seed #{preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-3 flex-1 min-w-[200px] max-w-md">
                      <input
                        type="range"
                        aria-label="Thanh trượt Seed"
                        min={1}
                        max={50}
                        value={seedSliderValue}
                        onChange={(e) => setSeedSliderValue(Number(e.target.value))}
                        className="w-full accent-[#F97316]"
                      />
                      <span className="font-mono text-xs font-bold">Seed #{seedSliderValue}/50</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-7 space-y-2.5">
                      <p className="text-sm font-bold leading-relaxed">
                        <RichMathText text={liveSliderInstance.renderedContent} />
                      </p>
                      {liveSliderInstance.formulaLatex && (
                        <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border">
                          <MathFormula latex={liveSliderInstance.formulaLatex} />
                        </div>
                      )}
                      <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] font-mono">
                        💡 <RichMathText text={liveSliderInstance.explanationText} />
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-2">
                      {liveSliderInstance.shuffledOptions?.map((opt) => (
                        <div
                          key={opt.optionId}
                          className={`p-2 rounded-xl border text-xs flex justify-between gap-2 ${
                            opt.label === liveSliderInstance.correctOptionLabel
                              ? 'bg-[#ECFDF5] border-[#059669] text-[#047857] font-bold'
                              : 'bg-[#FAF7F2] dark:bg-[#202024]'
                          }`}
                        >
                          <span>
                            <strong>{opt.label}.</strong> <RichMathText text={opt.text} />
                          </span>
                        </div>
                      ))}

                      {liveSliderInstance.statements?.map((st) => (
                        <div
                          key={st.id}
                          className="p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border text-xs flex items-center justify-between gap-2"
                        >
                          <span>
                            <strong>{st.id})</strong> <RichMathText text={st.text} />
                          </span>
                          <span className="font-mono font-bold">
                            {st.isTrue ? 'ĐÚNG' : 'SAI'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {simulatedVariants.map((v, idx) => (
                  <div
                    key={v.instanceId}
                    className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border flex flex-col justify-between space-y-2"
                  >
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-mono font-bold text-[#F97316]">
                        HỌC SINH #{idx + 1} · Tier {v.difficultyTier}
                      </div>
                      <div className="text-xs leading-relaxed">
                        <RichMathText text={v.renderedContent} />
                      </div>
                    </div>
                    <div className="pt-2 border-t text-[11px] font-mono font-bold text-[#059669]">
                      Đáp án: {v.expectedNumericAnswer ?? v.correctOptionLabel ?? 'Xem chi tiết'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* 4. Full System Backup & Question JSON Import */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    4A. Nhập / Xuất Câu Hỏi JSON ({questions.length} câu)
                  </h2>
                  <UiverseNeoBrutalButton
                    accent="amber"
                    size="sm"
                    onClick={() => {
                      const jsonAll = JSON.stringify(questions, null, 2);
                      setJsonInputText(JSON.stringify(questions.slice(0, 3), null, 2));
                      downloadBrowserFile(
                        `questions-bank-${new Date().toISOString().slice(0, 10)}.json`,
                        jsonAll,
                        'application/json'
                      );
                      addToast('success', 'Đã xuất ngân hàng câu hỏi JSON!', `${questions.length} câu.`);
                    }}
                  >
                    📥 Tải JSON Câu Hỏi
                  </UiverseNeoBrutalButton>
                </div>
                <textarea
                  rows={5}
                  value={jsonInputText}
                  onChange={(e) => setJsonInputText(e.target.value)}
                  placeholder="Dán mảng JSON câu hỏi vào đây..."
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border p-3 font-mono text-xs"
                />
                <div className="flex justify-end">
                  <UiverseMagicButton
                    size="sm"
                    onClick={async () => {
                      if (!jsonInputText.trim()) return;
                      const res = await adminImportQuestionsJson(jsonInputText);
                      if (!res.success && res.error) addToast('error', 'Lỗi nạp JSON', res.error);
                    }}
                  >
                    📤 Nạp Câu Hỏi JSON
                  </UiverseMagicButton>
                </div>
              </div>
            </UiverseSpotlightBentoCard>

            <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    4B. Sao Lưu &amp; Khôi Phục Toàn Hệ Thống
                  </h2>
                  <div className="flex gap-2">
                    <UiverseNeoBrutalButton
                      accent="emerald"
                      size="sm"
                      onClick={async () => {
                        const dump = await adminExportSystemBackup();
                        if (!dump) return;
                        const txt = JSON.stringify(dump, null, 2);
                        setFullBackupJson(txt);
                        downloadBrowserFile(
                          `system-backup-${new Date().toISOString().slice(0, 10)}.json`,
                          txt,
                          'application/json'
                        );
                        addToast('success', 'Đã xuất bản sao lưu toàn hệ thống!', 'Bao gồm users, lớp học, câu hỏi, nhật ký & cấu hình.');
                      }}
                    >
                      💾 Tải Full Backup
                    </UiverseNeoBrutalButton>
                    <input
                      ref={backupFileRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setFullBackupJson(reader.result);
                          }
                        };
                        reader.readAsText(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => backupFileRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] text-[#1C1917] dark:text-[#F4F4F5] text-xs font-bold cursor-pointer"
                    >
                      📂 Chọn file .json
                    </button>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={fullBackupJson}
                  onChange={(e) => setFullBackupJson(e.target.value)}
                  placeholder="Dán JSON bản sao lưu toàn hệ thống hoặc chọn file .json để khôi phục..."
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border p-3 font-mono text-xs"
                />
                <div className="flex justify-end">
                  <UiverseMagicButton
                    variant="amber"
                    size="sm"
                    onClick={async () => {
                      if (!fullBackupJson.trim()) return;
                      const res = await adminRestoreSystemBackup(fullBackupJson);
                      if (!res.success && res.error) {
                        addToast('error', 'Lỗi khôi phục bản sao lưu', res.error);
                      }
                    }}
                  >
                    🔄 Khôi Phục Hệ Thống (Giữ nguyên Root Admin)
                  </UiverseMagicButton>
                </div>
              </div>
            </UiverseSpotlightBentoCard>
          </div>
        </div>
      )}

      {/* ============================================================================
          TAB 7: COMMUNITY FEEDBACK & SPAM MODERATION
          ============================================================================ */}
      {activeTab === 'feedback_admin' && (
        <UiverseSpotlightBentoCard className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                7. Quản Lý Góp Ý Cộng Đồng ({filteredFeedbacks.length}/{feedbackItems.length})
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Duyệt thưởng +50 XP (IMPLEMENTED), ghim bài hoặc xóa góp ý spam/vi phạm.
              </p>
            </div>

            <UiverseNeoBrutalButton accent="cyan" size="sm" onClick={() => setRoute('feedback')}>
              💬 Xem Trang Feedback Công Khai
            </UiverseNeoBrutalButton>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Tìm tác giả, tiêu đề, nội dung..."
              value={fbSearch}
              onChange={(e) => setFbSearch(e.target.value)}
              className="flex-1 min-w-[200px] h-9 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-3 text-xs"
            />
            {(['ALL', 'OPEN', 'PLANNED', 'IMPLEMENTED', 'CLOSED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFbStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  fbStatusFilter === st
                    ? 'bg-[#FFF7ED] border-[#F97316] text-[#C2410C]'
                    : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {filteredFeedbacks.length === 0 ? (
              <UiverseEmptyState
                compact
                emoji="💬"
                title="Không có góp ý nào trong danh mục này"
                description="Khi học sinh gửi góp ý hoặc báo lỗi, bạn có thể phản hồi hoặc xóa tại đây."
              />
            ) : (
              filteredFeedbacks.map((fb) => (
                <div
                  key={fb.id}
                  className={`p-5 rounded-2xl border space-y-3 ${
                    fb.isPinned
                      ? 'bg-[#FFFBEB]/70 dark:bg-amber-950/30 border-[#D97706]/50'
                      : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#27272A]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {fb.isPinned && (
                          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] font-mono text-[10px] font-bold">
                            📌 GHIM
                          </span>
                        )}
                        <span className="text-sm font-extrabold">
                          {formatDisplayUserName(fb.authorName)} ({fb.authorClass})
                        </span>
                        <span className="font-mono text-xs text-[#F97316] font-bold">
                          [{fb.category}] {fb.rating}★
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                        ID: {fb.id} · Upvotes: {fb.upvotedByUserIds.length} · Trạng thái: {fb.status}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void adminDeleteFeedback(fb.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-xs font-bold cursor-pointer"
                    >
                      🗑️ Xóa Spam / Vi Phạm
                    </button>
                  </div>

                  <div className="text-sm font-bold">{fb.title}</div>
                  <p className="text-xs leading-relaxed">{fb.content}</p>

                  <UiverseFloatingInput
                    label="Phản hồi từ Admin..."
                    value={fbReplyDrafts[fb.id] ?? fb.adminOfficialReply?.message ?? ''}
                    onChange={(e) =>
                      setFbReplyDrafts((prev) => ({ ...prev, [fb.id]: e.target.value }))
                    }
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <UiverseMagicButton
                      variant="emerald"
                      size="sm"
                      onClick={() =>
                        void adminManageFeedback(fb.id, {
                          status: 'IMPLEMENTED',
                          replyText:
                            fbReplyDrafts[fb.id] ||
                            fb.adminOfficialReply?.message ||
                            'Đề xuất đã được triển khai! Hệ thống tặng em +50 XP Chăm chỉ.',
                        })
                      }
                    >
                      ✓ IMPLEMENTED (+50 XP)
                    </UiverseMagicButton>
                    <UiverseNeoBrutalButton
                      accent="indigo"
                      size="sm"
                      onClick={() =>
                        void adminManageFeedback(fb.id, {
                          status: 'PLANNED',
                          replyText: fbReplyDrafts[fb.id] || 'Đã đưa vào lộ trình phát triển.',
                        })
                      }
                    >
                      🗓️ PLANNED
                    </UiverseNeoBrutalButton>
                    <UiverseNeoBrutalButton
                      accent="amber"
                      size="sm"
                      onClick={() =>
                        void adminManageFeedback(fb.id, {
                          isPinned: !fb.isPinned,
                          replyText: fbReplyDrafts[fb.id],
                        })
                      }
                    >
                      {fb.isPinned ? '📌 Bỏ ghim' : '📌 Ghim'}
                    </UiverseNeoBrutalButton>
                    <UiverseNeoBrutalButton
                      accent="rose"
                      size="sm"
                      onClick={() =>
                        void adminManageFeedback(fb.id, {
                          status: 'CLOSED',
                          replyText: fbReplyDrafts[fb.id] || 'Đã phản hồi và đóng góp ý.',
                        })
                      }
                    >
                      Đóng góp ý
                    </UiverseNeoBrutalButton>
                  </div>
                </div>
              ))
            )}
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* ============================================================================
          TAB 8: TEACHER APPLICATION KYB REVIEW + FULL LMS CLASSROOM / ASSIGNMENT CRUD
          ============================================================================ */}
      {activeTab === 'teacher_kyb' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                🎓 Quản Lý Năm Học &amp; Lưu Trữ Lớp Học ({activeClassroomsCount} lớp đang mở · {archivedClassroomsCount} lớp lưu trữ)
              </div>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Đóng băng lớp học năm cũ sang chế độ Lưu trữ Chỉ đọc, tốt nghiệp học sinh Khối 12 (Alumni) và nâng lớp Khối 10 → 11, Khối 11 → 12.
              </p>
            </div>
            <UiverseMagicButton variant="amber" size="sm" onClick={openRolloverWizard}>
              🎓 Chuyển Năm Học Mới (Lên Lớp &amp; Lưu Trữ)
            </UiverseMagicButton>
          </div>
          <AdminTeacherLmsPanel />
        </div>
      )}

      {/* ============================================================================
          MODAL: BULK CSV USER IMPORT (SCHOOL-WIDE)
          ============================================================================ */}
      <UiverseGlassModal
        isOpen={csvImportOpen}
        onClose={() => {
          if (!csvImporting) setCsvImportOpen(false);
        }}
        title="📥 Nhập Danh Sách Học Sinh / Giáo Viên Toàn Trường (CSV)"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Định dạng cột CSV chuẩn
              </span>
              <UiverseNeoBrutalButton
                accent="emerald"
                size="sm"
                onClick={handleDownloadSampleCsv}
              >
                ⬇️ Tải File Mẫu CSV
              </UiverseNeoBrutalButton>
            </div>
            <code className="block text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA] break-all">
              username,email,fullName,role,grade,className,schoolName,password,inviteCode
            </code>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Chọn tệp .csv từ máy tính hoặc dán nội dung bên dưới:
              </label>
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv,.txt"
                aria-label="Chọn file CSV danh sách tài khoản"
                className="text-xs text-[#57534E] dark:text-[#A1A1AA] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#D8D0C5] dark:file:border-[#3F3F46] file:bg-[#FAF7F2] dark:file:bg-[#202024] file:text-xs file:font-bold file:text-[#1C1917] dark:file:text-[#F4F4F5] file:cursor-pointer"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setCsvText(reader.result);
                      setCsvImportResult(null);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </div>

            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={
                'username,email,fullName,role,grade,className,schoolName,password,inviteCode\nhs_01,hs01@school.edu.vn,Nguyễn Văn A,STUDENT,10,10A1,THPT Chu Văn An,MAT_KHAU_RIENG_HOC_SINH,'
              }
              className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] p-3 font-mono text-xs text-[#1C1917] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
            />
          </div>

          {csvImportResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                csvImportResult.errorMessage
                  ? 'bg-[#FFF1F2] dark:bg-rose-950/35 border-[#FECDD3] dark:border-rose-900 text-[#BE123C] dark:text-rose-300'
                  : 'bg-[#ECFDF5] dark:bg-emerald-950/35 border-[#A7F3D0] dark:border-emerald-900 text-[#047857] dark:text-emerald-300'
              }`}
            >
              {csvImportResult.errorMessage ? (
                <div className="font-bold">❌ {csvImportResult.errorMessage}</div>
              ) : (
                <>
                  <div className="font-bold">
                    ✅ Đã tạo mới {csvImportResult.importedCount} tài khoản · Bỏ qua{' '}
                    {csvImportResult.skippedCount} tài khoản trùng
                  </div>
                  {csvImportResult.errors.length > 0 && (
                    <div className="space-y-1 text-[#B45309] dark:text-amber-300">
                      <div className="font-bold">
                        ⚠️ Chi tiết lỗi ({csvImportResult.errors.length} dòng):
                      </div>
                      <ul className="list-disc pl-5 max-h-32 overflow-y-auto space-y-0.5 font-mono text-[11px]">
                        {csvImportResult.errors.map((errItem, idx) => (
                          <li key={idx}>{errItem}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {csvImportResult.importedCount > 0 && (
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] opacity-90">
                        Dữ liệu đã được lưu trên máy chủ. Tải lại trang để làm mới danh sách hiển thị.
                      </span>
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181B] border border-current text-[11px] font-bold cursor-pointer"
                      >
                        🔄 Làm mới danh sách
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
            <UiverseNeoBrutalButton
              accent="rose"
              size="sm"
              disabled={csvImporting}
              onClick={() => setCsvImportOpen(false)}
            >
              Đóng
            </UiverseNeoBrutalButton>
            <UiverseMagicButton
              variant="emerald"
              size="sm"
              disabled={csvImporting || !csvText.trim()}
              onClick={() => void handleCsvImportSubmit()}
            >
              {csvImporting ? '⏳ Đang nhập...' : '🚀 Thực Hiện Nhập Hàng Loạt'}
            </UiverseMagicButton>
          </div>
        </div>
      </UiverseGlassModal>

      {/* ============================================================================
          MODAL: ACADEMIC YEAR ROLLOVER WIZARD
          ============================================================================ */}
      <UiverseGlassModal
        isOpen={rolloverModalOpen}
        onClose={() => {
          if (!rolloverSubmitting) setRolloverModalOpen(false);
        }}
        title="🎓 Thuật Sĩ Chuyển Năm Học Mới"
        tone="warning"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <UiverseFloatingInput
            label="Năm học mới (ví dụ: 2027 - 2028)"
            value={rolloverAcademicYear}
            onChange={(e) => setRolloverAcademicYear(e.target.value)}
          />

          <div className="p-4 rounded-xl bg-[#FFFBEB]/85 dark:bg-amber-950/30 border border-[#FDE68A] dark:border-[#D97706]/45 space-y-2.5">
            <div className="text-xs font-extrabold text-[#92400E] dark:text-[#FBBF24]">
              ⚡ 3 Tác vụ nguyên tử sẽ được thực thi đồng thời trên máy chủ:
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#1C1917] dark:text-[#E4E4E7] leading-relaxed">
              <li>
                Đóng băng các lớp học năm cũ sang chế độ <strong>Lưu trữ Chỉ đọc (Archive)</strong> để bảo toàn sổ điểm lịch sử.
              </li>
              <li>
                Chuyển học sinh <strong>Khối 12</strong> sang trạng thái <strong>Cựu học sinh (Alumni)</strong> và rút khỏi Bảng xếp hạng ELO hiện hành.
              </li>
              <li>
                Tự động nâng học sinh <strong>Khối 10 → Khối 11</strong> và <strong>Khối 11 → Khối 12</strong> (cập nhật mã lớp tương ứng).
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#BE123C] dark:text-[#FDA4AF]">
              Xác nhận an toàn: Nhập chính xác cụm từ{' '}
              <code className="px-1.5 py-0.5 rounded bg-[#FFF1F2] dark:bg-rose-950/60 border border-[#FECDD3] dark:border-rose-800 font-mono">
                CHUYEN NAM HOC
              </code>{' '}
              để mở khóa nút thực thi:
            </label>
            <UiverseFloatingInput
              label="Nhập CHUYEN NAM HOC để xác nhận"
              value={rolloverConfirmPhrase}
              onChange={(e) => setRolloverConfirmPhrase(e.target.value)}
            />
          </div>

          {rolloverError && (
            <div className="p-3.5 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/35 border border-[#FECDD3] dark:border-rose-900 text-xs font-bold text-[#BE123C] dark:text-rose-300">
              ❌ {rolloverError}
            </div>
          )}

          {rolloverResult && (
            <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/35 border border-[#A7F3D0] dark:border-emerald-900 space-y-3">
              <div className="text-xs font-extrabold text-[#047857] dark:text-emerald-300">
                ✅ Đã hoàn tất chuyển giao sang năm học {rolloverResult.newAcademicYear}!
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-white/85 dark:bg-[#18181B] border border-[#A7F3D0] dark:border-emerald-900/60">
                  <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                    Lớp đã lưu trữ
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#047857] dark:text-[#34D399] tabular-nums">
                    {rolloverResult.archivedClassroomsCount}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/85 dark:bg-[#18181B] border border-[#A7F3D0] dark:border-emerald-900/60">
                  <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                    Tốt nghiệp K12 (Alumni)
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#047857] dark:text-[#34D399] tabular-nums">
                    {rolloverResult.alumniGraduatedCount}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/85 dark:bg-[#18181B] border border-[#A7F3D0] dark:border-emerald-900/60">
                  <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                    Nâng lớp 11 → 12
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#047857] dark:text-[#34D399] tabular-nums">
                    {rolloverResult.promotedTo12Count}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/85 dark:bg-[#18181B] border border-[#A7F3D0] dark:border-emerald-900/60">
                  <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                    Nâng lớp 10 → 11
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#047857] dark:text-[#34D399] tabular-nums">
                    {rolloverResult.promotedTo11Count}
                  </div>
                </div>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#047857] dark:text-emerald-300">
                <span className="text-[11px] opacity-90">
                  Dữ liệu năm học mới đã được lưu an toàn trên máy chủ.
                </span>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181B] border border-current text-[11px] font-bold cursor-pointer"
                >
                  🔄 Làm mới dữ liệu hiển thị
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
            <UiverseNeoBrutalButton
              accent="rose"
              size="sm"
              disabled={rolloverSubmitting}
              onClick={() => setRolloverModalOpen(false)}
            >
              Đóng
            </UiverseNeoBrutalButton>
            <UiverseMagicButton
              variant="amber"
              size="sm"
              disabled={!isRolloverConfirmed || rolloverSubmitting}
              onClick={() => void handleExecuteRollover()}
            >
              {rolloverSubmitting ? '⏳ Đang thực thi...' : '🚀 Thực Thi Chuyển Năm Học Mới'}
            </UiverseMagicButton>
          </div>
        </div>
      </UiverseGlassModal>
    </div>
  );
};
