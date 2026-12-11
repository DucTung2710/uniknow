import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  LibraryBig,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Target,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getClientAuthHeaders } from '../utils/securityCrypto';
import {
  UiverseCustomDropdown,
  UiverseEmptyState,
  UiverseGlassModal,
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseQuantumLoader,
  UiverseSpotlightBentoCard,
  type CustomDropdownOption,
} from '../components/uiverse';
import {
  NOCTORIUM_GRADE_SHORT,
  filterNoctoriumExams,
  filterNoctoriumPatterns,
  normalizeNoctoriumExamEntry,
  normalizeNoctoriumPatternEntry,
} from '../utils/noctoriumBankEngine';
import { buildPaginationItems } from '../utils/uiHelpers';
import {
  K12WorksheetStudio,
  type K12StudioPreset,
} from '../components/k12/K12WorksheetStudio';
import type { K12Grade } from '../utils/k12WorksheetEngine';
import { playMechanicalClick } from '../utils/soundEffects';
import { FptBrandBadge } from '../components/branding/FptBrandMark';
import { KHO_DE_PDF_CATALOG, type KhoDePdfEntry } from '../data/khoDeCatalog';
import type {
  NoctoriumExamCatalogEntry,
  NoctoriumExamRawEntry,
  NoctoriumExamSource,
  NoctoriumGradeCode,
  NoctoriumPatternEntry,
  NoctoriumPatternRawEntry,
} from '../types';

let cachedExams: NoctoriumExamCatalogEntry[] | null = null;
let cachedPatterns: NoctoriumPatternEntry[] | null = null;

type HubTab = 'exams' | 'patterns' | 'k12';
type GradeFilterValue = NoctoriumGradeCode | 'ALL' | 'THCS_ALL';

const PAGE_SIZE = 24;

const THCS_CODES = new Set<NoctoriumGradeCode>(['THCS9', 'THCS8', 'THCS7', 'THCS6']);

const EXAM_YEAR_OPTIONS: CustomDropdownOption[] = [
  { value: 'ALL', label: 'Tất cả niên khóa', icon: <Calendar className="w-3.5 h-3.5" /> },
  { value: '2025-2026', label: 'Niên khóa 2025–2026', icon: <Calendar className="w-3.5 h-3.5" /> },
  { value: '2024-2025', label: 'Niên khóa 2024–2025', icon: <Calendar className="w-3.5 h-3.5" /> },
  { value: '2023-2024', label: 'Niên khóa 2023–2024', icon: <Calendar className="w-3.5 h-3.5" /> },
];

type UnifiedExamSourceFilter = NoctoriumExamSource | 'ALL' | 'pdf' | 'pdf_suu_tam' | 'pdf_bien_soan';
type UnifiedExamCard =
  | { kind: 'original'; id: string; exam: NoctoriumExamCatalogEntry }
  | { kind: 'pdf'; id: string; pdf: KhoDePdfEntry };

const PDF_GRADE_CODE_MAP: Record<10 | 11 | 12, 'XFM' | '81V' | 'K68'> = {
  12: 'XFM',
  11: '81V',
  10: 'K68',
};

const SOURCE_LABEL_MAP: Record<NoctoriumExamSource, string> = {
  truong: 'Trường THPT / Chuyên',
  so: 'Sở GD&ĐT',
  cum: 'Cụm / Liên trường',
};

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] dark:focus-visible:ring-offset-[#121214]';

function mapGradeCodeToK12Grade(code: NoctoriumGradeCode): K12Grade {
  switch (code) {
    case 'XFM':
      return 12;
    case '81V':
      return 11;
    case 'K68':
      return 10;
    case 'THCS9':
      return 9;
    case 'THCS8':
      return 8;
    case 'THCS7':
      return 7;
    case 'THCS6':
    default:
      return 6;
  }
}

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  visibleCount: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
}

const PaginationBar: React.FC<PaginationBarProps> = ({
  currentPage,
  totalPages,
  totalItems,
  visibleCount,
  itemLabel,
  onPageChange,
}) => {
  if (totalPages <= 1) return null;

  const pageItems = buildPaginationItems(currentPage, totalPages);
  const rangeStart = (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(totalItems, rangeStart + visibleCount - 1);

  return (
    <nav
      aria-label={`Phân trang ${itemLabel}`}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E6E0D4] dark:border-white/10"
    >
      <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA] tabular-nums">
        Hiển thị <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{rangeStart}–{rangeEnd}</strong>{' '}
        / {totalItems.toLocaleString('vi-VN')} {itemLabel} (Trang {currentPage}/{totalPages})
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          aria-label="Trang trước"
          onClick={() => {
            playMechanicalClick();
            onPageChange(Math.max(1, currentPage - 1));
          }}
          className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-white/10 hover:border-[#F97316]/60 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98] transition-all duration-150 ${FOCUS_RING}`}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Trước</span>
        </button>

        {pageItems.map((item, idx) =>
          item === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-2 py-1 text-xs font-mono text-[#78716C] dark:text-[#A1A1AA] select-none"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-label={`Trang ${item}`}
              aria-current={item === currentPage ? 'page' : undefined}
              onClick={() => {
                playMechanicalClick();
                onPageChange(item);
              }}
              className={`min-w-[36px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums cursor-pointer active:scale-[0.98] transition-all duration-150 ${FOCUS_RING} ${
                item === currentPage
                  ? 'bg-[#EA580C] dark:bg-[#F97316] text-white shadow-[0_4px_12px_-2px_rgba(249,115,22,0.4)]'
                  : 'bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-white/10 text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316]/60 hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          disabled={currentPage >= totalPages}
          aria-label="Trang sau"
          onClick={() => {
            playMechanicalClick();
            onPageChange(Math.min(totalPages, currentPage + 1));
          }}
          className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-white/10 hover:border-[#F97316]/60 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98] transition-all duration-150 ${FOCUS_RING}`}
        >
          <span className="hidden sm:inline">Sau</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </nav>
  );
};

export const ExamHub: React.FC = () => {
  const { currentUser, launchNoctoriumExam, launchNoctoriumArena, setRoute, addToast } = useApp();

  const [activeTab, setActiveTab] = useState<HubTab>('exams');
  const [k12Preset, setK12Preset] = useState<K12StudioPreset | null>(null);
  const [loading, setLoading] = useState<boolean>(!cachedExams || !cachedPatterns);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exams, setExams] = useState<NoctoriumExamCatalogEntry[]>(cachedExams || []);
  const [patterns, setPatterns] = useState<NoctoriumPatternEntry[]>(cachedPatterns || []);

  // Unified Exam Catalog Filters (1,642 Original + 240 PDF 8 Subjects)
  const [examSearch, setExamSearch] = useState('');
  const [examGradeFilter, setExamGradeFilter] = useState<GradeFilterValue>('ALL');
  const [examSubjectFilter, setExamSubjectFilter] = useState<string>('ALL');
  const [examYearFilter, setExamYearFilter] = useState<string>('ALL');
  const [examSourceFilter, setExamSourceFilter] = useState<UnifiedExamSourceFilter>('ALL');
  const [onlyMixable, setOnlyMixable] = useState<boolean>(false);
  const [hideLegacy2006, setHideLegacy2006] = useState<boolean>(false);
  const [examPage, setExamPage] = useState(1);
  const [previewExam, setPreviewExam] = useState<NoctoriumExamCatalogEntry | null>(null);
  const [previewKhoDe, setPreviewKhoDe] = useState<KhoDePdfEntry | null>(null);

  // Pattern Bank Filters
  const [patternSearch, setPatternSearch] = useState('');
  const [patternGradeFilter, setPatternGradeFilter] = useState<GradeFilterValue>('ALL');
  const [patternPage, setPatternPage] = useState(1);

  const examSourceOptions = useMemo<CustomDropdownOption[]>(() => {
    const pdfTotal = KHO_DE_PDF_CATALOG.length;
    const suuTamCount = KHO_DE_PDF_CATALOG.filter((item) => item.category === 'Sưu tầm').length;
    const bienSoanCount = KHO_DE_PDF_CATALOG.filter((item) => item.category === 'Biên soạn').length;
    const totalAll = (exams.length || 1642) + pdfTotal;
    return [
      { value: 'ALL', label: `Tất cả nguồn đề (${totalAll.toLocaleString('vi-VN')})`, icon: <Building2 className="w-3.5 h-3.5" /> },
      { value: 'truong', label: 'Trường THPT / Chuyên', icon: <Building2 className="w-3.5 h-3.5" /> },
      { value: 'so', label: 'Sở GD&ĐT', icon: <Building2 className="w-3.5 h-3.5" /> },
      { value: 'cum', label: 'Cụm / Liên trường', icon: <Building2 className="w-3.5 h-3.5" /> },
      { value: 'pdf', label: `Kho 8 Môn PDF (${pdfTotal})`, icon: <FileText className="w-3.5 h-3.5" /> },
      { value: 'pdf_suu_tam', label: `PDF Sưu tầm (${suuTamCount})`, icon: <FileText className="w-3.5 h-3.5" /> },
      { value: 'pdf_bien_soan', label: `PDF Biên soạn (${bienSoanCount})`, icon: <FileText className="w-3.5 h-3.5" /> },
    ];
  }, [exams.length]);

  const examSubjectOptions = useMemo<CustomDropdownOption[]>(() => {
    const seen = new Map<string, { label: string; count: number }>();
    for (const item of KHO_DE_PDF_CATALOG) {
      const prev = seen.get(item.subjectKey);
      seen.set(item.subjectKey, {
        label: item.subjectLabel,
        count: (prev?.count ?? 0) + 1,
      });
    }
    const totalAll = (exams.length || 1642) + KHO_DE_PDF_CATALOG.length;
    return [
      { value: 'ALL', label: `Tất cả 8 môn (${totalAll.toLocaleString('vi-VN')})`, icon: <BookOpen className="w-3.5 h-3.5" /> },
      ...Array.from(seen.entries()).map(([key, info]) => ({
        value: key,
        label:
          key === 'Toan'
            ? `${info.label} (${((exams.length || 1642) + info.count).toLocaleString('vi-VN')})`
            : `${info.label} (${info.count} PDF)`,
        icon: <FileText className="w-3.5 h-3.5" />,
      })),
    ];
  }, [exams.length]);

  useEffect(() => {
    if (cachedExams && cachedPatterns) {
      setLoading(false);
      return;
    }
    if (!currentUser?.id) {
      setLoadError('Vui lòng đăng nhập để tra cứu danh mục 1.642 đề gốc và ngân hàng 415 dạng bài.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    const authHeaders = getClientAuthHeaders();
    Promise.all([
      fetch('/api/exam-bank/catalog', { credentials: 'same-origin', headers: authHeaders }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} khi tải danh mục 1.642 đề`);
        return r.json();
      }),
      fetch('/api/exam-bank/patterns', { credentials: 'same-origin', headers: authHeaders }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} khi tải ngân hàng 415 dạng bài`);
        return r.json();
      }),
    ])
      .then(([examJson, patternJson]) => {
        if (cancelled) return;
        const normalizedE = ((examJson?.de || []) as NoctoriumExamRawEntry[]).map(
          normalizeNoctoriumExamEntry
        );
        const normalizedP = (
          (patternJson?.danh_sach_phan_dang || []) as NoctoriumPatternRawEntry[]
        ).map(normalizeNoctoriumPatternEntry);

        cachedExams = normalizedE;
        cachedPatterns = normalizedP;
        setExams(normalizedE);
        setPatterns(normalizedP);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu kho đề.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  const filteredExams = useMemo(() => {
    const isPdfOnlySource =
      examSourceFilter === 'pdf' ||
      examSourceFilter === 'pdf_suu_tam' ||
      examSourceFilter === 'pdf_bien_soan';
    if (isPdfOnlySource) return [];
    if (examSubjectFilter !== 'ALL' && examSubjectFilter !== 'Toan' && examSubjectFilter !== 'Toan_Hoc') return [];
    return filterNoctoriumExams(exams, {
      gradeFilter: examGradeFilter,
      yearFilter: examYearFilter,
      sourceFilter: examSourceFilter as NoctoriumExamSource | 'ALL',
      onlyMixable,
      searchQuery: examSearch,
    });
  }, [exams, examGradeFilter, examSubjectFilter, examYearFilter, examSourceFilter, onlyMixable, examSearch]);

  const filteredPdfExams = useMemo(() => {
    if (onlyMixable) return [];
    if (examYearFilter !== 'ALL') return [];
    if (examSourceFilter === 'truong' || examSourceFilter === 'so' || examSourceFilter === 'cum') {
      return [];
    }
    const q = examSearch.trim().toLowerCase();
    return KHO_DE_PDF_CATALOG.filter((item) => {
      const gradeCode = PDF_GRADE_CODE_MAP[item.grade];
      if (examGradeFilter !== 'ALL' && examGradeFilter !== gradeCode) return false;
      if (examSubjectFilter !== 'ALL' && item.subjectKey !== examSubjectFilter) return false;
      if (examSourceFilter === 'pdf_suu_tam' && item.category !== 'Sưu tầm') return false;
      if (examSourceFilter === 'pdf_bien_soan' && item.category !== 'Biên soạn') return false;
      if (hideLegacy2006 && item.curriculumTag === 'LEGACY_2006') return false;
      if (q) {
        const hay = `${item.title} ${item.subjectLabel} ${item.fileName} lop ${item.grade}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [examGradeFilter, examSubjectFilter, examYearFilter, examSourceFilter, onlyMixable, hideLegacy2006, examSearch]);

  const unifiedFilteredExams = useMemo<UnifiedExamCard[]>(() => {
    const origCards: UnifiedExamCard[] = filteredExams.map((exam) => ({
      kind: 'original',
      id: exam.id,
      exam,
    }));
    const pdfCards: UnifiedExamCard[] = filteredPdfExams.map((pdf) => ({
      kind: 'pdf',
      id: pdf.id,
      pdf,
    }));
    return [...origCards, ...pdfCards];
  }, [filteredExams, filteredPdfExams]);

  const examTotalPages = Math.max(1, Math.ceil(unifiedFilteredExams.length / PAGE_SIZE));
  const safeExamPage = Math.min(examPage, examTotalPages);
  const pagedUnifiedExams = useMemo(() => {
    const start = (safeExamPage - 1) * PAGE_SIZE;
    return unifiedFilteredExams.slice(start, start + PAGE_SIZE);
  }, [unifiedFilteredExams, safeExamPage]);

  const filteredPatterns = useMemo(
    () =>
      filterNoctoriumPatterns(patterns, {
        gradeFilter: patternGradeFilter,
        searchQuery: patternSearch,
      }),
    [patterns, patternGradeFilter, patternSearch]
  );

  const patternTotalPages = Math.max(1, Math.ceil(filteredPatterns.length / PAGE_SIZE));
  const safePatternPage = Math.min(patternPage, patternTotalPages);
  const pagedPatterns = useMemo(() => {
    const start = (safePatternPage - 1) * PAGE_SIZE;
    return filteredPatterns.slice(start, start + PAGE_SIZE);
  }, [filteredPatterns, safePatternPage]);

  const totalPatternQuestions = useMemo(
    () => patterns.reduce((acc, p) => acc + p.so_cau_hoi, 0),
    [patterns]
  );

  const filteredPatternQuestions = useMemo(
    () => filteredPatterns.reduce((acc, p) => acc + p.so_cau_hoi, 0),
    [filteredPatterns]
  );

  const examGradeCounts = useMemo(() => {
    if (exams.length === 0) {
      return {
        ALL: 1642,
        XFM: 688,
        '81V': 379,
        K68: 335,
        THCS_ALL: 240,
        THCS9: 78,
        THCS8: 63,
        THCS7: 54,
        THCS6: 45,
      } satisfies Record<GradeFilterValue, number>;
    }
    const counts: Record<GradeFilterValue, number> = {
      ALL: exams.length,
      XFM: 0,
      '81V': 0,
      K68: 0,
      THCS_ALL: 0,
      THCS9: 0,
      THCS8: 0,
      THCS7: 0,
      THCS6: 0,
    };
    for (const exam of exams) {
      counts[exam.lop] = (counts[exam.lop] || 0) + 1;
      if (THCS_CODES.has(exam.lop)) {
        counts.THCS_ALL += 1;
      }
    }
    return counts;
  }, [exams]);

  const patternGradeCounts = useMemo(() => {
    if (patterns.length === 0) {
      return {
        ALL: 415,
        XFM: 151,
        '81V': 118,
        K68: 58,
        THCS_ALL: 88,
        THCS9: 21,
        THCS8: 26,
        THCS7: 20,
        THCS6: 21,
      } satisfies Record<GradeFilterValue, number>;
    }
    const counts: Record<GradeFilterValue, number> = {
      ALL: patterns.length,
      XFM: 0,
      '81V': 0,
      K68: 0,
      THCS_ALL: 0,
      THCS9: 0,
      THCS8: 0,
      THCS7: 0,
      THCS6: 0,
    };
    for (const pat of patterns) {
      counts[pat.gradeCode] = (counts[pat.gradeCode] || 0) + 1;
      if (THCS_CODES.has(pat.gradeCode)) {
        counts.THCS_ALL += 1;
      }
    }
    return counts;
  }, [patterns]);

  const pdfGradeCounts = useMemo(() => {
    const counts = { ALL: 0, XFM: 0, '81V': 0, K68: 0 };
    for (const item of KHO_DE_PDF_CATALOG) {
      if (examSubjectFilter !== 'ALL' && item.subjectKey !== examSubjectFilter) continue;
      counts.ALL += 1;
      counts[PDF_GRADE_CODE_MAP[item.grade]] += 1;
    }
    return counts;
  }, [examSubjectFilter]);

  const showOrigCounts = examSubjectFilter === 'ALL' || examSubjectFilter === 'Toan_Hoc';

  const gradeCountBadges: { id: GradeFilterValue; label: string; count: number }[] = [
    { id: 'ALL', label: 'Tất cả', count: (showOrigCounts ? examGradeCounts.ALL : 0) + pdfGradeCounts.ALL },
    { id: 'XFM', label: 'Lớp 12 · Thi thử', count: (showOrigCounts ? examGradeCounts.XFM : 0) + pdfGradeCounts.XFM },
    { id: '81V', label: 'Lớp 11', count: (showOrigCounts ? examGradeCounts['81V'] : 0) + pdfGradeCounts['81V'] },
    { id: 'K68', label: 'Lớp 10', count: (showOrigCounts ? examGradeCounts.K68 : 0) + pdfGradeCounts.K68 },
    { id: 'THCS_ALL', label: 'THCS (6–9)', count: showOrigCounts ? examGradeCounts.THCS_ALL : 0 },
    { id: 'THCS9', label: 'Lớp 9', count: showOrigCounts ? examGradeCounts.THCS9 : 0 },
    { id: 'THCS8', label: 'Lớp 8', count: showOrigCounts ? examGradeCounts.THCS8 : 0 },
    { id: 'THCS7', label: 'Lớp 7', count: showOrigCounts ? examGradeCounts.THCS7 : 0 },
    { id: 'THCS6', label: 'Lớp 6', count: showOrigCounts ? examGradeCounts.THCS6 : 0 },
  ];

  const patternGradeBadges: { id: GradeFilterValue; label: string; count: number }[] = [
    { id: 'ALL', label: 'Tất cả', count: patternGradeCounts.ALL },
    { id: 'XFM', label: 'Toán 12 · THPT', count: patternGradeCounts.XFM },
    { id: '81V', label: 'Toán 11', count: patternGradeCounts['81V'] },
    { id: 'K68', label: 'Toán 10', count: patternGradeCounts.K68 },
    { id: 'THCS_ALL', label: 'THCS 6–9', count: patternGradeCounts.THCS_ALL },
    { id: 'THCS9', label: 'Toán 9', count: patternGradeCounts.THCS9 },
    { id: 'THCS8', label: 'Toán 8', count: patternGradeCounts.THCS8 },
    { id: 'THCS7', label: 'Toán 7', count: patternGradeCounts.THCS7 },
    { id: 'THCS6', label: 'Toán 6', count: patternGradeCounts.THCS6 },
  ];

  const hasActiveExamFilters = Boolean(
    examSearch ||
      examGradeFilter !== 'ALL' ||
      examSubjectFilter !== 'ALL' ||
      examYearFilter !== 'ALL' ||
      examSourceFilter !== 'ALL' ||
      onlyMixable
  );

  const hasActivePatternFilters = Boolean(patternSearch || patternGradeFilter !== 'ALL');

  const resetExamFilters = () => {
    playMechanicalClick();
    setExamSearch('');
    setExamGradeFilter('ALL');
    setExamSubjectFilter('ALL');
    setExamYearFilter('ALL');
    setExamSourceFilter('ALL');
    setOnlyMixable(false);
    setExamPage(1);
  };

  const resetPatternFilters = () => {
    playMechanicalClick();
    setPatternSearch('');
    setPatternGradeFilter('ALL');
    setPatternPage(1);
  };

  const launchFromCatalogExam = (
    exam: NoctoriumExamCatalogEntry,
    mode: 'FULL_GDPT2018' | 'COMPACT_12'
  ) => {
    playMechanicalClick();
    const isFull = mode === 'FULL_GDPT2018';
    launchNoctoriumExam({
      requestId: `noc_exam_${exam.id}_${Date.now()}`,
      title: `${isFull ? `Đề #${exam.maBoDe}` : 'Luyện Nhanh 12 Câu'}: ${exam.ten}`,
      sourceExamId: exam.id,
      gradeCode: exam.lop,
      durationMinutes: isFull ? (exam.lop === 'XFM' ? 90 : 50) : 45,
      mode,
      part1Count: isFull ? 12 : 6,
      part2Count: isFull ? 4 : 2,
      part3Count: isFull ? 6 : 4,
      pdfUrl: exam.matchedSamplePdfUrl,
    });
  };

  const launchFromPattern = (pattern: NoctoriumPatternEntry, count: 5 | 10) => {
    playMechanicalClick();
    launchNoctoriumExam({
      requestId: `noc_pat_${pattern.ma_dang}_${Date.now()}`,
      title: `Khắc Phục Dạng ${pattern.ma_dang}: ${pattern.ten_dang}`,
      gradeCode: pattern.gradeCode,
      targetMaDang: pattern.ma_dang,
      targetBaiHoc: pattern.bai_hoc,
      durationMinutes: count === 5 ? 15 : 45,
      mode: 'MA_DANG_DRILL',
      part1Count: count === 5 ? 3 : 6,
      part2Count: count === 5 ? 1 : 2,
      part3Count: count === 5 ? 1 : 2,
    });
  };

  const launchArenaFromPattern = (pattern: NoctoriumPatternEntry) => {
    playMechanicalClick();
    const subj =
      pattern.gradeCode === 'XFM'
        ? 'math12'
        : pattern.gradeCode === '81V'
        ? 'math11'
        : 'math10';
    launchNoctoriumArena({
      subjectId: subj,
      gradeCode: pattern.gradeCode,
      targetMaDang: pattern.ma_dang,
      title: `${NOCTORIUM_GRADE_SHORT[pattern.gradeCode]} · ${pattern.ten_dang}`,
    });
  };

  const openK12StudioFromPattern = (pattern: NoctoriumPatternEntry) => {
    playMechanicalClick();
    setK12Preset({
      grade: mapGradeCodeToK12Grade(pattern.gradeCode),
      subject: 'Toán',
      topic: `${pattern.ten_dang} (${pattern.bai_hoc})`,
      maDang: pattern.ma_dang,
    });
    setActiveTab('k12');
  };

  const kpiCards = [
    {
      id: 'exams-kpi',
      tab: 'exams' as HubTab,
      eyebrow: 'Kho đề thi & PDF 8 môn',
      value: ((exams.length || 1642) + KHO_DE_PDF_CATALOG.length).toLocaleString('vi-VN'),
      subtext: `${(exams.length || 1642).toLocaleString('vi-VN')} Đề gốc · ${KHO_DE_PDF_CATALOG.length} PDF 8 môn THPT`,
      Icon: BookOpen,
      featured: true,
    },
    {
      id: 'questions-kpi',
      tab: 'patterns' as HubTab,
      eyebrow: 'Câu hỏi đã phân dạng',
      value: (totalPatternQuestions || 33694).toLocaleString('vi-VN'),
      subtext: 'Gắn mã ma_dang chuẩn GDPT 2018',
      Icon: Target,
      featured: false,
    },
    {
      id: 'patterns-kpi',
      tab: 'patterns' as HubTab,
      eyebrow: 'Ma trận phủ kín chương trình',
      value: `${(patterns.length || 415).toLocaleString('vi-VN')} Dạng`,
      subtext: `${patternGradeCounts.XFM} L12 · ${patternGradeCounts['81V']} L11 · ${patternGradeCounts.K68} L10 · ${patternGradeCounts.THCS_ALL} THCS`,
      Icon: Layers,
      featured: false,
    },
    {
      id: 'studio-kpi',
      tab: 'k12' as HubTab,
      eyebrow: 'Phiếu rèn năng lực K-12',
      value: 'Studio 6–12',
      subtext: 'Tạo phiếu bài tập đẳng cấu vô tận',
      Icon: Sparkles,
      featured: false,
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Hero KPI Banner */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <FptBrandBadge label="KHO ĐỀ & BÀI TẬP THPT" compact />
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFEDD5] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/35 text-[10.5px] font-mono font-bold tracking-wide text-[#C2410C] dark:text-[#FB923C]">
                <LibraryBig className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                <span>GDPT 2018 · LỚP 6–12</span>
              </div>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1917] dark:text-[#F4F4F5] leading-tight">
              Kho Đề Thi &amp; Bài Tập
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
              Tra cứu đề thi các trường (Lớp 6–12), làm đề thi thử 3 phần hoặc tạo phiếu bài tập tự luyện.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <UiverseMagicButton
              variant="primary"
              onClick={() =>
                launchNoctoriumExam({
                  requestId: `quick_gdpt2018_${Date.now()}`,
                  title: 'Đề Thi Thử Tốt Nghiệp THPT 2026 Chuẩn Cấu Trúc 22 Câu',
                  gradeCode: 'XFM',
                  durationMinutes: 90,
                  mode: 'FULL_GDPT2018',
                  part1Count: 12,
                  part2Count: 4,
                  part3Count: 6,
                })
              }
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>Vào Xem Đề Thi Thử 22 Câu</span>
            </UiverseMagicButton>

            <UiverseNeoBrutalButton accent="indigo" onClick={() => setRoute('arena')}>
              <Swords className="w-4 h-4 shrink-0 text-[#EA580C] dark:text-[#FB923C]" />
              <span>Đấu trí Học thuật 1-1</span>
            </UiverseNeoBrutalButton>
          </div>
        </div>

        {/* Hero Bento KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-5 mt-5 border-t border-[#E6E0D4] dark:border-white/10">
          {kpiCards.map(({ id, tab, eyebrow, value, subtext, Icon, featured }) => {
            const isTabActive = activeTab === tab && (tab !== 'patterns' || id === 'patterns-kpi');
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playMechanicalClick();
                  setActiveTab(tab);
                }}
                className={`group text-left min-w-0 p-4 rounded-2xl border transition-all duration-150 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                  featured || isTabActive
                    ? 'bg-[#FFF7ED]/85 dark:bg-[#F97316]/[0.09] border-[#FED7AA] dark:border-[#F97316]/35 hover:border-[#F97316]/70'
                    : 'bg-[#FAF7F2]/90 dark:bg-[#202024]/90 border-[#E6E0D4] dark:border-white/10 hover:border-[#F97316]/50 dark:hover:border-white/20 hover:bg-[#FFFDF9] dark:hover:bg-[#242429]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-mono font-bold uppercase tracking-wider leading-snug ${
                      featured || isTabActive
                        ? 'text-[#C2410C] dark:text-[#FDBA74]'
                        : 'text-[#686259] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {eyebrow}
                  </span>
                  <span
                    className={`w-7 h-7 rounded-lg shrink-0 inline-flex items-center justify-center transition-colors ${
                      featured || isTabActive
                        ? 'bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#EA580C] dark:text-[#FB923C]'
                        : 'bg-[#F3EFE6] dark:bg-white/5 text-[#57534E] dark:text-[#A1A1AA] group-hover:text-[#EA580C] dark:group-hover:text-[#FB923C]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div
                  className={`font-mono text-xl sm:text-2xl lg:text-[26px] font-extrabold tabular-nums mt-2 leading-tight flex items-center justify-between gap-1 ${
                    featured
                      ? 'text-[#EA580C] dark:text-[#FB923C]'
                      : 'text-[#1C1917] dark:text-[#F4F4F5]'
                  }`}
                >
                  <span className="truncate">{value}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0 opacity-0 -translate-x-1 group-hover:opacity-70 group-hover:translate-x-0 transition-all text-[#EA580C] dark:text-[#FB923C]" />
                </div>

                <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] mt-1 leading-snug">
                  {subtext}
                </div>
              </button>
            );
          })}
        </div>
      </UiverseSpotlightBentoCard>

      {/* Main Navigation Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Phân khu Kho Đề, Ngân hàng Dạng bài & Phiếu K-12"
        className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-white/10 shadow-xs"
      >
        {(
          [
            {
              id: 'exams',
              label: `Kho Đề Thi (${((exams.length || 1642) + KHO_DE_PDF_CATALOG.length).toLocaleString('vi-VN')})`,
              Icon: BookOpen,
            },
            {
              id: 'patterns',
              label: `Ngân Hàng ${(patterns.length || 415).toLocaleString('vi-VN')} Dạng Bài`,
              Icon: Layers,
            },
            {
              id: 'k12',
              label: 'Phiếu Bài Tập K-12 (6–12)',
              Icon: Sparkles,
            },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                playMechanicalClick();
                setActiveTab(id);
              }}
              className={`min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                active
                  ? 'bg-[#EA580C] dark:bg-[#F97316] text-white shadow-[0_6px_16px_-4px_rgba(249,115,22,0.42)]'
                  : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-white/5 hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Loading State with Skeleton Cards */}
      {loading && (
        <div className="space-y-4">
          <UiverseSpotlightBentoCard className="py-8 text-center">
            <UiverseQuantumLoader label="Đang nạp danh mục 1.642 đề gốc và 415 dạng bài GDPT 2018..." />
          </UiverseSpotlightBentoCard>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className="p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-white/10 space-y-4 animate-pulse"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-16 rounded-lg bg-[#E6E0D4]/70 dark:bg-white/10" />
                  <div className="h-5 w-28 rounded-lg bg-[#E6E0D4]/70 dark:bg-white/10" />
                </div>
                <div className="space-y-2">
                  <div className="h-4 w-full rounded bg-[#E6E0D4]/70 dark:bg-white/10" />
                  <div className="h-4 w-3/4 rounded bg-[#E6E0D4]/70 dark:bg-white/10" />
                </div>
                <div className="h-9 w-full rounded-xl bg-[#E6E0D4]/60 dark:bg-white/5" />
              </div>
            ))}
          </div>
        </div>
      )}

      {loadError && (
        <UiverseSpotlightBentoCard className="py-12 text-center space-y-4">
          <div className="text-red-600 dark:text-red-400 font-semibold text-sm">{loadError}</div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={`px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold cursor-pointer active:scale-[0.98] transition-all ${FOCUS_RING}`}
          >
            Tải lại trang
          </button>
        </UiverseSpotlightBentoCard>
      )}

      {/* ================================================================== */}
      {/* TAB 1: UNIFIED EXAM CATALOG (1.642 ĐỀ GỐC + 240 ĐỀ PDF 8 MÔN)     */}
      {/* ================================================================== */}
      {!loading && !loadError && activeTab === 'exams' && (
        <div className="space-y-5">
          {/* Filter Panel */}
          <UiverseSpotlightBentoCard>
            <div className="space-y-4">
              {/* Grade Pills */}
              <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc đề theo khối lớp">
                {gradeCountBadges.map((item) => {
                  const active = examGradeFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        playMechanicalClick();
                        setExamGradeFilter(item.id);
                        setExamPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] tabular-nums ${FOCUS_RING} ${
                        active
                          ? 'bg-[#EA580C] dark:bg-[#F97316] border-[#EA580C] dark:border-[#F97316] text-white shadow-xs'
                          : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-white/10 text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316]/70 hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                      }`}
                    >
                      {item.label}{' '}
                      <span className={active ? 'opacity-90' : 'text-[#78716C] dark:text-[#A1A1AA]'}>
                        ({item.count.toLocaleString('vi-VN')})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search & Custom Dropdown Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
                <div className="relative lg:col-span-2">
                  <Search className="w-4 h-4 text-[#78716C] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    aria-label="Tìm đề thi theo tên trường, môn học, Sở GD&ĐT hoặc mã đề"
                    value={examSearch}
                    onChange={(e) => {
                      setExamSearch(e.target.value);
                      setExamPage(1);
                    }}
                    placeholder="Tìm tên trường, môn học (VD: Vật lí, Chuyên Vinh...)"
                    className="w-full min-h-[42px] pl-10 pr-9 py-2.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#DFD7C8] dark:border-white/10 focus:border-[#F97316] focus:ring-2 focus:ring-orange-500/20 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#686259] dark:placeholder:text-[#A1A1AA] outline-none transition-all"
                  />
                  {examSearch && (
                    <button
                      type="button"
                      aria-label="Xóa từ khóa tìm kiếm đề thi"
                      onClick={() => {
                        setExamSearch('');
                        setExamPage(1);
                      }}
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-[#78716C] hover:text-[#1C1917] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${FOCUS_RING}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <UiverseCustomDropdown
                  ariaLabel="Lọc theo môn học"
                  value={examSubjectFilter}
                  options={examSubjectOptions}
                  onChange={(next) => {
                    setExamSubjectFilter(next);
                    setExamPage(1);
                  }}
                />

                <UiverseCustomDropdown
                  ariaLabel="Lọc theo niên khóa"
                  value={examYearFilter}
                  options={EXAM_YEAR_OPTIONS}
                  onChange={(next) => {
                    setExamYearFilter(next);
                    setExamPage(1);
                  }}
                />

                <UiverseCustomDropdown
                  ariaLabel="Lọc theo nguồn đề"
                  value={examSourceFilter}
                  options={examSourceOptions}
                  onChange={(next) => {
                    setExamSourceFilter(next as UnifiedExamSourceFilter);
                    setExamPage(1);
                  }}
                />
              </div>

              {/* Mixable Toggle + Live Filter Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#3F3B36] dark:text-[#D4D4D8] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyMixable}
                    onChange={(e) => {
                      setOnlyMixable(e.target.checked);
                      setExamPage(1);
                    }}
                    className={`w-4 h-4 rounded accent-[#EA580C] cursor-pointer ${FOCUS_RING}`}
                  />
                  <span>Chỉ hiển thị đề đủ ma trận chuẩn để trộn Đề Đẳng Cấu</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3F3B36] dark:text-[#D4D4D8] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hideLegacy2006}
                    onChange={(e) => {
                      setHideLegacy2006(e.target.checked);
                      setExamPage(1);
                    }}
                    className={`w-4 h-4 rounded accent-[#059669] cursor-pointer ${FOCUS_RING}`}
                  />
                  <span>Chỉ hiển thị đề chuẩn GDPT 2018 (ẩn đề tham khảo CT cũ 2006)</span>
                </label>

                <div className="flex items-center gap-3 ml-auto">
                  <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA] tabular-nums">
                    <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
                      {unifiedFilteredExams.length.toLocaleString('vi-VN')}
                    </strong>{' '}
                    đề phù hợp
                  </span>
                  {hasActiveExamFilters && (
                    <button
                      type="button"
                      onClick={resetExamFilters}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/30 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/25 cursor-pointer active:scale-[0.98] transition-all ${FOCUS_RING}`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Đặt lại bộ lọc</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {/* Section Header (fixes h1 -> h3 heading jump) */}
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1C1917] dark:text-[#F4F4F5]">
              Danh sách đề thi gốc
            </h2>
            <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA] tabular-nums">
              Trang {safeExamPage} / {examTotalPages}
            </span>
          </div>

          {pagedUnifiedExams.length === 0 ? (
            <UiverseEmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="Không tìm thấy đề thi phù hợp với bộ lọc hiện tại"
              description="Hãy thử đặt lại bộ lọc hoặc tìm theo từ khóa tên trường, môn học ngắn gọn hơn (VD: Vật lí, Vinh, Hà Nội, Chuyên)."
              actionLabel="Đặt lại bộ lọc đề thi"
              onAction={resetExamFilters}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedUnifiedExams.map((entry) => {
                if (entry.kind === 'pdf') {
                  const item = entry.pdf;
                  return (
                    <article
                      key={item.id}
                      className="group p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B]/95 border border-[#E6E0D4] dark:border-white/10 hover:border-[#F97316]/60 dark:hover:border-[#FB923C]/50 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#FFEDD5] dark:bg-[#F97316]/15 border border-[#FED7AA]/70 dark:border-[#F97316]/30 text-[#C2410C] dark:text-[#FB923C] font-mono text-[11px] font-bold">
                            {item.subjectLabel} {item.grade}
                          </span>
                          <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold tabular-nums">
                            <span
                              className={`px-2 py-0.5 rounded-md ${
                                item.curriculumTag === 'LEGACY_2006'
                                  ? 'bg-[#FFFBEB] dark:bg-amber-950/60 text-[#B45309] dark:text-[#FBBF24]'
                                  : 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399]'
                              }`}
                            >
                              {item.curriculumTag === 'LEGACY_2006' ? 'Tham khảo CT cũ 2006' : 'Chuẩn GDPT 2018'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md ${
                                item.category === 'Biên soạn'
                                  ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399]'
                                  : 'bg-[#FAF7F2] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8]'
                              }`}
                            >
                              {item.category}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-[#F97316]/12 text-[#C2410C] dark:text-[#FDBA74]">
                              PDF
                            </span>
                          </div>
                        </div>

                        <h3 className="font-display font-bold text-[15px] text-[#1C1917] dark:text-[#F4F4F5] leading-snug line-clamp-2 min-h-[2.6rem] group-hover:text-[#C2410C] dark:group-hover:text-[#FDBA74] transition-colors">
                          {item.title}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#57534E] dark:text-[#A1A1AA]">
                          <span>Kho 8 Môn PDF THPT</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.fileSizeKb} KB</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-[#E6E0D4]/80 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => {
                            playMechanicalClick();
                            setPreviewKhoDe(item);
                          }}
                          className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/12 border border-[#FED7AA] dark:border-[#F97316]/35 text-[#C2410C] dark:text-[#FDBA74] hover:bg-[#EA580C] dark:hover:bg-[#F97316] hover:text-white dark:hover:text-white hover:border-[#EA580C] text-xs font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] ${FOCUS_RING}`}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>Xem đề PDF</span>
                        </button>
                        <a
                          href={item.pdfUrl}
                          download={item.fileName}
                          className={`inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[38px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-white/10 hover:border-[#F97316]/60 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] shrink-0 ${FOCUS_RING}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                          <span>Tải PDF</span>
                        </a>
                      </div>
                    </article>
                  );
                }

                const exam = entry.exam;
                return (
                  <article
                    key={exam.id}
                    className="group p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B]/95 border border-[#E6E0D4] dark:border-white/10 hover:border-[#F97316]/60 dark:hover:border-[#FB923C]/50 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#FFEDD5] dark:bg-[#F97316]/15 border border-[#FED7AA]/70 dark:border-[#F97316]/30 text-[#C2410C] dark:text-[#FB923C] font-mono text-[11px] font-bold">
                          {NOCTORIUM_GRADE_SHORT[exam.lop]}
                        </span>

                        <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold tabular-nums">
                          <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-white/10 text-[#57534E] dark:text-[#D4D4D8]">
                            {exam.nienKhoa}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-[#F97316]/12 text-[#C2410C] dark:text-[#FDBA74]">
                            {exam.soCau} câu
                          </span>
                        </div>
                      </div>

                      <h3 className="font-display font-bold text-[15px] text-[#1C1917] dark:text-[#F4F4F5] leading-snug line-clamp-2 min-h-[2.6rem] group-hover:text-[#C2410C] dark:group-hover:text-[#FDBA74] transition-colors">
                        {exam.ten}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#57534E] dark:text-[#A1A1AA]">
                        <span>{SOURCE_LABEL_MAP[exam.sourceType]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Mã #{exam.maBoDe}</span>
                        {exam.duDieuKienTronDe && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] dark:bg-[#059669]/15 text-[#047857] dark:text-[#34D399] font-semibold text-[10.5px] ml-auto">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>Đẳng Cấu</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-[#E6E0D4]/80 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          playMechanicalClick();
                          setPreviewExam(exam);
                        }}
                        className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/12 border border-[#FED7AA] dark:border-[#F97316]/35 text-[#C2410C] dark:text-[#FDBA74] hover:bg-[#EA580C] dark:hover:bg-[#F97316] hover:text-white dark:hover:text-white hover:border-[#EA580C] text-xs font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] ${FOCUS_RING}`}
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Vào xem</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => launchFromCatalogExam(exam, 'COMPACT_12')}
                        aria-label={`Luyện nhanh 12 câu từ đề ${exam.ten}`}
                        className={`inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[38px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-white/10 hover:border-[#F97316]/60 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer active:scale-[0.98] transition-all duration-150 shrink-0 ${FOCUS_RING}`}
                      >
                        <Zap className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                        <span>12 câu</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <PaginationBar
            currentPage={safeExamPage}
            totalPages={examTotalPages}
            totalItems={unifiedFilteredExams.length}
            visibleCount={pagedUnifiedExams.length}
            itemLabel="đề thi"
            onPageChange={setExamPage}
          />
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: 415 PATTERNS / 33,694 QUESTIONS BANK                        */}
      {/* ================================================================== */}
      {!loading && !loadError && activeTab === 'patterns' && (
        <div className="space-y-5">
          <UiverseSpotlightBentoCard>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#C2410C] dark:text-[#FB923C]">
                  <Target className="w-4 h-4 shrink-0" />
                  <span>
                    NGÂN HÀNG {(patterns.length || 415).toLocaleString('vi-VN')} DẠNG BÀI THEO MÃ{' '}
                    <code className="font-mono">ma_dang</code> (
                    {(totalPatternQuestions || 33694).toLocaleString('vi-VN')} CÂU)
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                  {filteredPatterns.length.toLocaleString('vi-VN')} dạng ·{' '}
                  {filteredPatternQuestions.toLocaleString('vi-VN')} câu hỏi
                </span>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc dạng bài theo môn/lớp">
                {patternGradeBadges.map((item) => {
                  const active = patternGradeFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        playMechanicalClick();
                        setPatternGradeFilter(item.id);
                        setPatternPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] tabular-nums ${FOCUS_RING} ${
                        active
                          ? 'bg-[#EA580C] dark:bg-[#F97316] border-[#EA580C] dark:border-[#F97316] text-white shadow-xs'
                          : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-white/10 text-[#57534E] dark:text-[#D4D4D8] hover:border-[#F97316]/70 hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                      }`}
                    >
                      {item.label}{' '}
                      <span className={active ? 'opacity-90' : 'text-[#78716C] dark:text-[#A1A1AA]'}>
                        ({item.count.toLocaleString('vi-VN')})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="w-4 h-4 text-[#78716C] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    aria-label="Tìm dạng bài theo tên hoặc mã dạng"
                    value={patternSearch}
                    onChange={(e) => {
                      setPatternSearch(e.target.value);
                      setPatternPage(1);
                    }}
                    placeholder="Tìm theo tên dạng bài hoặc mã dạng (VD: HÀM SỐ, ĐẠO HÀM, TỌA ĐỘ...)"
                    className="w-full min-h-[42px] pl-10 pr-9 py-2.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#202024] border border-[#DFD7C8] dark:border-white/10 focus:border-[#F97316] focus:ring-2 focus:ring-orange-500/20 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#686259] dark:placeholder:text-[#A1A1AA] outline-none transition-all"
                  />
                  {patternSearch && (
                    <button
                      type="button"
                      aria-label="Xóa từ khóa tìm kiếm dạng bài"
                      onClick={() => {
                        setPatternSearch('');
                        setPatternPage(1);
                      }}
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-[#78716C] hover:text-[#1C1917] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${FOCUS_RING}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {hasActivePatternFilters && (
                  <button
                    type="button"
                    onClick={resetPatternFilters}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-2xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/30 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/25 cursor-pointer active:scale-[0.98] transition-all ${FOCUS_RING}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Đặt lại</span>
                  </button>
                )}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1C1917] dark:text-[#F4F4F5]">
              Danh sách dạng bài chuẩn GDPT 2018
            </h2>
            <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA] tabular-nums">
              Trang {safePatternPage} / {patternTotalPages}
            </span>
          </div>

          {filteredPatterns.length === 0 ? (
            <UiverseEmptyState
              icon={<Search className="w-6 h-6" />}
              title="Không tìm thấy dạng bài phù hợp"
              description="Hãy thử từ khóa khác hoặc đặt lại bộ lọc phân loại."
              actionLabel="Đặt lại bộ lọc dạng bài"
              onAction={resetPatternFilters}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedPatterns.map((pat) => (
                <article
                  key={pat.ma_dang}
                  className="group p-5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B]/95 border border-[#E6E0D4] dark:border-white/10 hover:border-[#F97316]/60 dark:hover:border-[#FB923C]/50 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#FFEDD5] dark:bg-[#F97316]/15 border border-[#FED7AA]/70 dark:border-[#F97316]/30 text-[#C2410C] dark:text-[#FB923C] font-mono text-[11px] font-bold">
                        {NOCTORIUM_GRADE_SHORT[pat.gradeCode]} · Mã #{pat.ma_dang}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                        {pat.so_cau_hoi.toLocaleString('vi-VN')} câu hỏi
                      </span>
                    </div>

                    <h3 className="font-display font-bold text-[15px] text-[#1C1917] dark:text-[#F4F4F5] leading-snug line-clamp-2 min-h-[2.6rem] group-hover:text-[#C2410C] dark:group-hover:text-[#FDBA74] transition-colors">
                      {pat.ten_dang}
                    </h3>

                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] line-clamp-2">
                      Chương / Bài: {pat.bai_hoc}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#E6E0D4]/80 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => launchFromPattern(pat, 5)}
                      className={`flex-1 min-w-[116px] inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/12 border border-[#FED7AA] dark:border-[#F97316]/35 text-[#C2410C] dark:text-[#FDBA74] hover:bg-[#EA580C] dark:hover:bg-[#F97316] hover:text-white hover:border-[#EA580C] text-xs font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] ${FOCUS_RING}`}
                    >
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span>Luyện 5c</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => launchFromPattern(pat, 10)}
                      className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 min-h-[38px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-white/10 hover:border-[#F97316]/60 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer active:scale-[0.98] transition-all duration-150 ${FOCUS_RING}`}
                    >
                      <Zap className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                      <span>10c</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openK12StudioFromPattern(pat)}
                      aria-label={`Mở Phiếu K-12 cho dạng ${pat.ten_dang}`}
                      className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 min-h-[38px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-white/10 hover:border-[#F97316]/60 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer active:scale-[0.98] transition-all duration-150 ${FOCUS_RING}`}
                    >
                      <FileText className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A1A1AA]" />
                      <span>Phiếu</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => launchArenaFromPattern(pat)}
                      aria-label={`Đấu trí 1-1 dạng ${pat.ten_dang}`}
                      className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 min-h-[38px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#FFF7ED] dark:hover:bg-[#F97316]/15 border border-[#DFD7C8] dark:border-white/10 hover:border-[#F97316]/60 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer active:scale-[0.98] transition-all duration-150 ${FOCUS_RING}`}
                    >
                      <Swords className="w-3.5 h-3.5" />
                      <span>1-1</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <PaginationBar
            currentPage={safePatternPage}
            totalPages={patternTotalPages}
            totalItems={filteredPatterns.length}
            visibleCount={pagedPatterns.length}
            itemLabel="dạng bài"
            onPageChange={setPatternPage}
          />
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: UNIVERSAL K-12 WORKSHEET STUDIO (GRADES 6–12)               */}
      {/* ================================================================== */}
      {activeTab === 'k12' && (
        <K12WorksheetStudio initialPreset={k12Preset} onToast={addToast} />
      )}

      <UiverseGlassModal
        isOpen={Boolean(previewExam)}
        onClose={() => setPreviewExam(null)}
        title={previewExam ? previewExam.ten : 'Xem đề thi'}
        maxWidthClass="max-w-5xl"
      >
        {previewExam && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A1A1AA]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C] font-mono font-bold">
                  {NOCTORIUM_GRADE_SHORT[previewExam.lop]}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-white/10 font-mono font-bold">
                  {previewExam.nienKhoa}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-[#F97316]/15 text-[#C2410C] dark:text-[#FB923C] font-mono font-bold tabular-nums">
                  {previewExam.soCau} câu
                </span>
                <span>· {SOURCE_LABEL_MAP[previewExam.sourceType]}</span>
                <span className="font-mono">· Mã #{previewExam.maBoDe}</span>
              </div>
              {previewExam.matchedSamplePdfUrl && (
                <a
                  href={previewExam.matchedSamplePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1 font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline rounded-md ${FOCUS_RING}`}
                >
                  <span>Mở PDF ở tab mới</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {previewExam.matchedSamplePdfUrl ? (
              <div className="w-full h-[60vh] min-h-[380px] rounded-2xl overflow-hidden border border-[#E6E0D4] dark:border-white/10 bg-white">
                <iframe
                  title={previewExam.matchedSamplePdfTitle || previewExam.ten}
                  src={previewExam.matchedSamplePdfUrl}
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-white/10 text-sm text-[#57534E] dark:text-[#A1A1AA] space-y-2">
                <p className="font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                  Cấu trúc đề tham khảo GDPT 2018 ({previewExam.soCau} câu)
                </p>
                <p>
                  Phần I: 12 câu Trắc nghiệm · Phần II: 4 câu Đúng/Sai · Phần III: 6 câu Trả lời ngắn.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#E6E0D4] dark:border-white/10">
              <button
                type="button"
                onClick={() => setPreviewExam(null)}
                className={`px-4 py-2 min-h-[38px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-white/10 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer active:scale-[0.98] transition-all ${FOCUS_RING}`}
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewExam;
                  setPreviewExam(null);
                  launchFromCatalogExam(target, 'COMPACT_12');
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-white/10 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer active:scale-[0.98] transition-all ${FOCUS_RING}`}
              >
                <Zap className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                <span>Ôn nhanh 12 câu</span>
              </button>
              <UiverseMagicButton
                variant="primary"
                onClick={() => {
                  const target = previewExam;
                  setPreviewExam(null);
                  launchFromCatalogExam(target, 'FULL_GDPT2018');
                }}
              >
                Vào ôn thi (22 câu) →
              </UiverseMagicButton>
            </div>
          </div>
        )}
      </UiverseGlassModal>

      <UiverseGlassModal
        isOpen={Boolean(previewKhoDe)}
        onClose={() => setPreviewKhoDe(null)}
        title={previewKhoDe ? previewKhoDe.title : 'Xem đề PDF'}
        maxWidthClass="max-w-5xl"
      >
        {previewKhoDe && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A1A1AA]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FB923C] font-mono font-bold">
                  Lớp {previewKhoDe.grade} · {previewKhoDe.subjectLabel}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-white/10 font-mono font-bold">
                  {previewKhoDe.category} · {previewKhoDe.fileSizeKb} KB
                </span>
              </div>
              <div className="flex items-center gap-3">
                {previewKhoDe.sourceUrl && (
                  <a
                    href={previewKhoDe.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 font-semibold text-[#57534E] dark:text-[#A1A1AA] hover:underline rounded-md ${FOCUS_RING}`}
                  >
                    <span>Nguồn đề</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <a
                  href={previewKhoDe.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1 font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline rounded-md ${FOCUS_RING}`}
                >
                  <span>Mở PDF ở tab mới</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="w-full h-[64vh] min-h-[400px] rounded-2xl overflow-hidden border border-[#E6E0D4] dark:border-white/10 bg-white">
              <iframe
                title={previewKhoDe.title}
                src={previewKhoDe.pdfUrl}
                className="w-full h-full border-0"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6E0D4] dark:border-white/10">
              <a
                href={previewKhoDe.pdfUrl}
                download={previewKhoDe.fileName}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-white/10 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] ${FOCUS_RING}`}
              >
                Tải PDF về máy
              </a>
              <button
                type="button"
                onClick={() => setPreviewKhoDe(null)}
                className={`px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-bold cursor-pointer ${FOCUS_RING}`}
              >
                Đóng
              </button>
            </div>
          </div>
        )}
      </UiverseGlassModal>
    </div>
  );
};
