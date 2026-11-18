import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Layers,
  LibraryBig,
  Search,
  Sparkles,
  Swords,
  Target,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseQuantumLoader,
  UiverseSpotlightBentoCard,
  UiverseGlassModal,
  UiverseEmptyState,
} from '../components/uiverse';
import {
  NOCTORIUM_GRADE_LABELS,
  NOCTORIUM_GRADE_SHORT,
  SAMPLE_PDF_CATALOG,
  filterNoctoriumExams,
  filterNoctoriumPatterns,
  normalizeNoctoriumExamEntry,
  normalizeNoctoriumPatternEntry,
} from '../utils/noctoriumBankEngine';
import {
  K12WorksheetStudio,
  type K12StudioPreset,
} from '../components/k12/K12WorksheetStudio';
import type { K12Grade } from '../utils/k12WorksheetEngine';
import { playMechanicalClick } from '../utils/soundEffects';
import type {
  NoctoriumExamCatalogEntry,
  NoctoriumExamRawEntry,
  NoctoriumExamSource,
  NoctoriumGradeCode,
  NoctoriumPatternEntry,
  NoctoriumPatternRawEntry,
  NoctoriumSamplePdfEntry,
} from '../types';

let cachedExams: NoctoriumExamCatalogEntry[] | null = null;
let cachedPatterns: NoctoriumPatternEntry[] | null = null;

type HubTab = 'exams' | 'patterns' | 'pdfs' | 'k12';

const PAGE_SIZE = 24;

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

export const ExamHub: React.FC = () => {
  const { launchNoctoriumExam, launchNoctoriumArena, setRoute, addToast } = useApp();

  const [activeTab, setActiveTab] = useState<HubTab>('exams');
  const [k12Preset, setK12Preset] = useState<K12StudioPreset | null>(null);
  const [loading, setLoading] = useState<boolean>(!cachedExams || !cachedPatterns);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exams, setExams] = useState<NoctoriumExamCatalogEntry[]>(cachedExams || []);
  const [patterns, setPatterns] = useState<NoctoriumPatternEntry[]>(cachedPatterns || []);

  // Exam Catalog Filters
  const [examSearch, setExamSearch] = useState('');
  const [examGradeFilter, setExamGradeFilter] = useState<
    NoctoriumGradeCode | 'ALL' | 'THCS_ALL'
  >('ALL');
  const [examYearFilter, setExamYearFilter] = useState<string>('ALL');
  const [examSourceFilter, setExamSourceFilter] = useState<NoctoriumExamSource | 'ALL'>('ALL');
  const [onlyMixable, setOnlyMixable] = useState<boolean>(false);
  const [examPage, setExamPage] = useState(1);

  // Pattern Bank Filters
  const [patternSearch, setPatternSearch] = useState('');
  const [patternGradeFilter, setPatternGradeFilter] = useState<
    NoctoriumGradeCode | 'ALL' | 'THCS_ALL'
  >('ALL');
  const [patternPage, setPatternPage] = useState(1);

  // PDF Bank Filter & Modal
  const [pdfGradeFilter, setPdfGradeFilter] = useState<'ALL' | 'XFM' | '81V' | 'K68' | 'THCS_ALL'>(
    'ALL'
  );
  const [previewPdf, setPreviewPdf] = useState<NoctoriumSamplePdfEntry | null>(null);

  useEffect(() => {
    if (cachedExams && cachedPatterns) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      fetch('/assets/aistudio/DANH_SACH_TOAN_BO_1642_DE_GOC_5c06a89b.json').then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} khi tải danh mục 1.642 đề`);
        return r.json();
      }),
      fetch('/assets/aistudio/NGAN_HANG_PHAN_DANG_33694_CAU_1ffbd463.json').then((r) => {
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
  }, []);

  const filteredExams = useMemo(
    () =>
      filterNoctoriumExams(exams, {
        gradeFilter: examGradeFilter,
        yearFilter: examYearFilter,
        sourceFilter: examSourceFilter,
        onlyMixable,
        searchQuery: examSearch,
      }),
    [exams, examGradeFilter, examYearFilter, examSourceFilter, onlyMixable, examSearch]
  );

  const examTotalPages = Math.max(1, Math.ceil(filteredExams.length / PAGE_SIZE));
  const pagedExams = useMemo(() => {
    const safePage = Math.min(examPage, examTotalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredExams.slice(start, start + PAGE_SIZE);
  }, [filteredExams, examPage, examTotalPages]);

  const filteredPatterns = useMemo(
    () =>
      filterNoctoriumPatterns(patterns, {
        gradeFilter: patternGradeFilter,
        searchQuery: patternSearch,
      }),
    [patterns, patternGradeFilter, patternSearch]
  );

  const patternTotalPages = Math.max(1, Math.ceil(filteredPatterns.length / PAGE_SIZE));
  const pagedPatterns = useMemo(() => {
    const safePage = Math.min(patternPage, patternTotalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredPatterns.slice(start, start + PAGE_SIZE);
  }, [filteredPatterns, patternPage, patternTotalPages]);

  const filteredPdfs = useMemo(() => {
    if (pdfGradeFilter === 'ALL') return SAMPLE_PDF_CATALOG;
    if (pdfGradeFilter === 'THCS_ALL') {
      return SAMPLE_PDF_CATALOG.filter((p) => p.gradeCode.startsWith('THCS'));
    }
    return SAMPLE_PDF_CATALOG.filter((p) => p.gradeCode === pdfGradeFilter);
  }, [pdfGradeFilter]);

  const launchFromCatalogExam = (
    exam: NoctoriumExamCatalogEntry,
    mode: 'FULL_GDPT2018' | 'COMPACT_12'
  ) => {
    playMechanicalClick();
    const isFull = mode === 'FULL_GDPT2018';
    launchNoctoriumExam({
      requestId: `noc_exam_${exam.id}_${Date.now()}`,
      title: `${isFull ? 'Đề Đẳng Cấu' : 'Luyện Nhanh 12 Câu'}: ${exam.ten}`,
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

  const launchFromPdf = (pdf: NoctoriumSamplePdfEntry) => {
    playMechanicalClick();
    launchNoctoriumExam({
      requestId: `noc_pdf_${pdf.slug}_${Date.now()}`,
      title: `Đề Đẳng Cấu Tương Đương: ${pdf.title}`,
      gradeCode: pdf.gradeCode,
      durationMinutes: pdf.gradeCode === 'XFM' ? 90 : 50,
      mode: 'FULL_GDPT2018',
      part1Count: 12,
      part2Count: 4,
      part3Count: 6,
      pdfUrl: pdf.pdfUrl,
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

  const gradeCountBadges: {
    id: NoctoriumGradeCode | 'ALL' | 'THCS_ALL';
    label: string;
    count: number;
  }[] = [
    { id: 'ALL', label: 'Tất cả', count: exams.length || 1642 },
    { id: 'XFM', label: 'Lớp 12 · Thi thử', count: 688 },
    { id: '81V', label: 'Lớp 11', count: 379 },
    { id: 'K68', label: 'Lớp 10', count: 335 },
    { id: 'THCS_ALL', label: 'THCS (6–9)', count: 240 },
    { id: 'THCS9', label: 'Lớp 9', count: 78 },
    { id: 'THCS8', label: 'Lớp 8', count: 63 },
    { id: 'THCS7', label: 'Lớp 7', count: 54 },
    { id: 'THCS6', label: 'Lớp 6', count: 45 },
  ];

  const sourceLabelMap: Record<NoctoriumExamSource, string> = {
    truong: 'Trường THPT / Chuyên',
    so: 'Sở GD&ĐT',
    cum: 'Cụm / Liên trường',
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Hero KPI Banner */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(2, 132, 199, 0.14)">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E0F2FE] dark:bg-[#0284C7]/20 border border-[#BAE6FD] dark:border-[#0284C7]/40 text-[11px] font-mono font-bold text-[#0369A1] dark:text-[#38BDF8]">
              <LibraryBig className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
              <span>KHO HỌC LIỆU QUỐC GIA GDPT 2018 · LỚP 6–12 · ISOMORPHIC & K-12 ENGINE</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] leading-tight">
              Kho Đề Tham Khảo &amp; Phiếu Năng Lực K-12
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
              Tra cứu đề thi thật từ các Trường Chuyên & Sở GD&ĐT toàn quốc (Lớp 6–12), đọc 30 bộ đề
              PDF kèm lời giải chi tiết, sinh Đề Đẳng Cấu 3 Phần hoặc tạo Phiếu Bài Tập Rèn Năng Lực
              toàn diện cho Cấp 2 (KHTN/Sử-Địa) và Cấp 3.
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
                  pdfUrl: SAMPLE_PDF_CATALOG[0].pdfUrl,
                })
              }
            >
              <Zap className="w-4 h-4 mr-1 inline" />
              Sinh Đề Thi Thử 22 Câu Ngay
            </UiverseMagicButton>
            <UiverseNeoBrutalButton accent="cyan" onClick={() => setRoute('arena')}>
              ⚔️ Đấu trí Học thuật 1-1
            </UiverseNeoBrutalButton>
          </div>
        </div>

        {/* Hero KPI Strip (Single Primary #0284C7 + Crisp Ink Hierarchy) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-5 mt-5 border-t border-[#E6E0D4] dark:border-[#27272A]">
          <div className="p-3.5 rounded-2xl bg-[#F0F9FF] dark:bg-[#0284C7]/15 border border-[#BAE6FD] dark:border-[#0284C7]/35">
            <div className="text-[11px] font-mono font-bold text-[#0369A1] dark:text-[#7DD3FC]">
              TỔNG ĐỀ GỐC TOÀN QUỐC
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-black text-[#0284C7] dark:text-[#38BDF8] tabular-nums mt-1">
              1.642
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
              688 Lớp 12 · 379 L11 · 335 L10 · 240 THCS
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
            <div className="text-[11px] font-mono font-bold text-[#78716C] dark:text-[#A1A1AA]">
              CÂU HỎI ĐÃ PHÂN DẠNG
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-black text-[#1C1917] dark:text-[#F4F4F5] tabular-nums mt-1">
              33.694
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
              Gắn mã `ma_dang` chuẩn GDPT 2018
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
            <div className="text-[11px] font-mono font-bold text-[#78716C] dark:text-[#A1A1AA]">
              MA TRẬN PHỦ KÍN CHƯƠNG TRÌNH
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-black text-[#1C1917] dark:text-[#F4F4F5] tabular-nums mt-1">
              415 Dạng
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
              151 L12 · 118 L11 · 58 L10 · 88 THCS
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
            <div className="text-[11px] font-mono font-bold text-[#78716C] dark:text-[#A1A1AA]">
              PDF &amp; PHIẾU RÈN K-12
            </div>
            <div className="font-mono text-2xl sm:text-[26px] font-black text-[#1C1917] dark:text-[#F4F4F5] tabular-nums mt-1 whitespace-nowrap">
              30 PDF · 6–12
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
              Xem đề gốc hoặc sinh phiếu rèn năng lực
            </div>
          </div>
        </div>
      </UiverseSpotlightBentoCard>

      {/* Main Navigation Tabs (4 Unified Tabs) */}
      <div
        role="tablist"
        aria-label="Phân khu Kho Đề, Ngân hàng Dạng bài & Phiếu K-12"
        className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-xs"
      >
        {(
          [
            {
              id: 'exams',
              label: `Kho Đề Thi Gốc (${exams.length ? exams.length.toLocaleString('vi-VN') : '1.642'})`,
              Icon: BookOpen,
            },
            {
              id: 'patterns',
              label: `Ngân Hàng 415 Dạng Bài`,
              Icon: Layers,
            },
            {
              id: 'pdfs',
              label: `30 Đề PDF Kèm Lời Giải`,
              Icon: FileText,
            },
            {
              id: 'k12',
              label: `Phiếu Bài Tập K-12 (6–12)`,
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
              className={`flex-1 min-w-[175px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-[#0284C7] text-white shadow-[0_4px_12px_-2px_rgba(2,132,199,0.4)]'
                  : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {loading && (
        <UiverseSpotlightBentoCard className="py-16 text-center">
          <UiverseQuantumLoader label="Đang nạp danh mục 1.642 đề gốc và 415 dạng bài GDPT 2018..." />
        </UiverseSpotlightBentoCard>
      )}

      {loadError && !loading && (
        <UiverseSpotlightBentoCard>
          <div className="p-4 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#E11D48] text-xs text-[#BE123C] dark:text-[#FDA4AF] font-semibold">
            ⚠️ Lỗi tải dữ liệu kho đề: {loadError}
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* ================================================================== */}
      {/* TAB 1: 1,642 ORIGINAL EXAMS + MULTI-DIMENSIONAL FILTERS            */}
      {/* ================================================================== */}
      {!loading && !loadError && activeTab === 'exams' && (
        <div className="space-y-5">
          <UiverseSpotlightBentoCard>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#0284C7] dark:text-[#38BDF8]">
                  <Filter className="w-4 h-4" />
                  <span>BỘ LỌC ĐA CHIỀU · KHỐI LỚP, NIÊN KHÓA, NGUỒN ĐỀ & TÌM KIẾM</span>
                </div>
                <span className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                  Tìm thấy {filteredExams.length.toLocaleString('vi-VN')} / {exams.length.toLocaleString('vi-VN')} đề
                </span>
              </div>

              {/* Grade Filter Pills */}
              <div className="flex flex-wrap gap-2">
                {gradeCountBadges.map((item) => {
                  const selected = examGradeFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playMechanicalClick();
                        setExamGradeFilter(item.id);
                        setExamPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer tabular-nums ${
                        selected
                          ? 'bg-[#0284C7] border-[#0284C7] text-white shadow-xs'
                          : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:border-[#0284C7]'
                      }`}
                    >
                      {item.label} ({item.count})
                    </button>
                  );
                })}
              </div>

              {/* Search & Select Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative lg:col-span-2">
                  <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    aria-label="Tìm đề thi theo tên trường, Sở GD&ĐT hoặc mã đề"
                    value={examSearch}
                    onChange={(e) => {
                      setExamSearch(e.target.value);
                      setExamPage(1);
                    }}
                    placeholder="Tìm tên trường (VD: Phan Huy Chú, Chuyên Vinh, Hà Tĩnh...)"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] focus:border-[#0284C7] text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#686259] dark:placeholder:text-[#A1A1AA] outline-none"
                  />
                </div>

                <select
                  aria-label="Lọc theo niên khóa"
                  value={examYearFilter}
                  onChange={(e) => {
                    setExamYearFilter(e.target.value);
                    setExamPage(1);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs sm:text-sm font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none cursor-pointer"
                >
                  <option value="ALL">Tất cả niên khóa</option>
                  <option value="2025-2026">Niên khóa 2025-2026</option>
                  <option value="2024-2025">Niên khóa 2024-2025</option>
                  <option value="2023-2024">Niên khóa 2023-2024</option>
                </select>

                <select
                  aria-label="Lọc theo nguồn đề"
                  value={examSourceFilter}
                  onChange={(e) => {
                    setExamSourceFilter(e.target.value as NoctoriumExamSource | 'ALL');
                    setExamPage(1);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs sm:text-sm font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none cursor-pointer"
                >
                  <option value="ALL">Tất cả nguồn đề</option>
                  <option value="truong">Trường THPT / Chuyên</option>
                  <option value="so">Sở GD&ĐT</option>
                  <option value="cum">Cụm / Liên trường</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#3F3B36] dark:text-[#D4D4D8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyMixable}
                    onChange={(e) => {
                      setOnlyMixable(e.target.checked);
                      setExamPage(1);
                    }}
                    className="w-4 h-4 rounded accent-[#0284C7]"
                  />
                  <span>Chỉ hiển thị đề đủ ma trận chuẩn để trộn Đề Đẳng Cấu</span>
                </label>

                {(examSearch || examGradeFilter !== 'ALL' || examYearFilter !== 'ALL' || examSourceFilter !== 'ALL' || onlyMixable) && (
                  <button
                    type="button"
                    onClick={() => {
                      setExamSearch('');
                      setExamGradeFilter('ALL');
                      setExamYearFilter('ALL');
                      setExamSourceFilter('ALL');
                      setOnlyMixable(false);
                      setExamPage(1);
                    }}
                    className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    Đặt lại bộ lọc
                  </button>
                )}
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {pagedExams.length === 0 ? (
            <UiverseEmptyState
              emoji="📚"
              title="Không tìm thấy đề thi phù hợp với bộ lọc hiện tại"
              description="Hãy thử đặt lại bộ lọc hoặc tìm theo từ khóa tên trường, tỉnh thành ngắn gọn hơn (VD: Vinh, Hà Nội, Chuyên)."
              actionLabel="Đặt lại bộ lọc đề thi"
              onAction={() => {
                setExamSearch('');
                setExamGradeFilter('ALL');
                setExamYearFilter('ALL');
                setExamSourceFilter('ALL');
                setOnlyMixable(false);
                setExamPage(1);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedExams.map((exam) => (
                <div
                  key={exam.id}
                  className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#0284C7] transition-all flex flex-col justify-between gap-4 shadow-2xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F2FE] dark:bg-[#0284C7]/20 text-[#0369A1] dark:text-[#38BDF8] font-mono text-[11px] font-bold">
                        {NOCTORIUM_GRADE_SHORT[exam.lop]}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8]">
                          {exam.nienKhoa}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F0F9FF] dark:bg-[#0284C7]/15 text-[#0369A1] dark:text-[#38BDF8]">
                          {exam.soCau} câu
                        </span>
                      </div>
                    </div>

                    <h3 className="font-display font-bold text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-snug line-clamp-2">
                      {exam.ten}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                      <span>{sourceLabelMap[exam.sourceType]}</span>
                      <span>·</span>
                      <span className="font-mono">Mã: {exam.id.slice(0, 8)}</span>
                      {exam.duDieuKienTronDe && (
                        <>
                          <span>·</span>
                          <span className="text-[#059669] dark:text-[#34D399] font-semibold">
                            ✓ Đạt chuẩn Đẳng Cấu
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E0D4]/70 dark:border-[#27272A]">
                    <button
                      type="button"
                      onClick={() => launchFromCatalogExam(exam, 'FULL_GDPT2018')}
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold transition-colors cursor-pointer text-center"
                    >
                      🧬 Sinh Đề Đẳng Cấu (22c)
                    </button>
                    <button
                      type="button"
                      onClick={() => launchFromCatalogExam(exam, 'COMPACT_12')}
                      className="px-2.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                    >
                      ⚡ 12 câu
                    </button>
                    {exam.matchedSamplePdfUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const found = SAMPLE_PDF_CATALOG.find(
                            (p) => p.pdfUrl === exam.matchedSamplePdfUrl
                          );
                          if (found) setPreviewPdf(found);
                        }}
                        aria-label={`Xem PDF mẫu của ${exam.ten}`}
                        className="px-2.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F0F9FF] dark:hover:bg-[#0284C7]/15 border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#0284C7] text-xs font-bold text-[#0369A1] dark:text-[#38BDF8] cursor-pointer"
                      >
                        📄 PDF
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {examTotalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Trang {examPage} / {examTotalPages} · Hiển thị {pagedExams.length} đề
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={examPage <= 1}
                  onClick={() => setExamPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  ← Trang trước
                </button>
                <button
                  type="button"
                  disabled={examPage >= examTotalPages}
                  onClick={() => setExamPage((p) => Math.min(examTotalPages, p + 1))}
                  className="px-3.5 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  Trang sau →
                </button>
              </div>
            </div>
          )}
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
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#0284C7] dark:text-[#38BDF8]">
                  <Target className="w-4 h-4" />
                  <span>NGÂN HÀNG 415 DẠNG BÀI PHÂN LOẠI THEO MÃ `ma_dang` (33.694 CÂU)</span>
                </div>
                <span className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                  {filteredPatterns.length} dạng ·{' '}
                  {filteredPatterns.reduce((acc, p) => acc + p.so_cau_hoi, 0).toLocaleString('vi-VN')}{' '}
                  câu hỏi
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'ALL', label: 'Tất cả (415)' },
                    { id: 'XFM', label: 'Toán 12 · THPT (151)' },
                    { id: '81V', label: 'Toán 11 (118)' },
                    { id: 'K68', label: 'Toán 10 (58)' },
                    { id: 'THCS_ALL', label: 'THCS 6–9 (88)' },
                    { id: 'THCS9', label: 'Toán 9 (21)' },
                    { id: 'THCS8', label: 'Toán 8 (26)' },
                    { id: 'THCS7', label: 'Toán 7 (20)' },
                    { id: 'THCS6', label: 'Toán 6 (21)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playMechanicalClick();
                      setPatternGradeFilter(item.id);
                      setPatternPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      patternGradeFilter === item.id
                        ? 'bg-[#0284C7] border-[#0284C7] text-white shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:border-[#0284C7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Tìm dạng bài theo mã phân dạng ma_dang, tên dạng hoặc bài học"
                  value={patternSearch}
                  onChange={(e) => {
                    setPatternSearch(e.target.value);
                    setPatternPage(1);
                  }}
                  placeholder="Tìm theo mã dạng (VD: XFM.1VN, 81V.KWU) hoặc tên dạng bài (cực trị, tích phân, phương trình mặt cầu...)"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] focus:border-[#0284C7] text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#686259] dark:placeholder:text-[#A1A1AA] outline-none"
                />
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          {pagedPatterns.length === 0 ? (
            <UiverseEmptyState
              emoji="🎯"
              title="Không tìm thấy dạng bài phù hợp"
              description="Chưa có mã dạng ma_dang hoặc chuyên đề nào khớp với bộ lọc hiện tại."
              actionLabel="Hiển thị tất cả 415 dạng bài"
              onAction={() => {
                setPatternSearch('');
                setPatternGradeFilter('ALL');
                setPatternPage(1);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedPatterns.map((pat) => (
              <div
                key={pat.ma_dang}
                className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#0284C7] transition-all flex flex-col justify-between gap-3.5 shadow-2xs"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#E0F2FE] dark:bg-[#0284C7]/20 text-[#0369A1] dark:text-[#38BDF8] font-mono text-[10px] font-bold truncate max-w-[68%]">
                      {pat.ma_dang}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] font-mono text-[11px] font-bold tabular-nums shrink-0">
                      {pat.so_cau_hoi} câu
                    </span>
                  </div>

                  <h3 className="font-display font-bold text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-snug">
                    {pat.ten_dang}
                  </h3>

                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    <span className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                      {NOCTORIUM_GRADE_LABELS[pat.gradeCode]}
                    </span>{' '}
                    · {pat.bai_hoc}
                  </div>

                  {(pat.yearStats.y2025_2026 > 0 || pat.yearStats.y2024_2025 > 0) && (
                    <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px] text-[#78716C] dark:text-[#A1A1AA]">
                      {pat.yearStats.y2025_2026 > 0 && (
                        <span>2025–2026: {pat.yearStats.y2025_2026} lượt</span>
                      )}
                      {pat.yearStats.y2024_2025 > 0 && (
                        <span>· 2024–2025: {pat.yearStats.y2024_2025} lượt</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E0D4]/70 dark:border-[#27272A]">
                  <button
                    type="button"
                    onClick={() => launchFromPattern(pat, 5)}
                    className="flex-1 min-w-[115px] px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    🎯 Luyện 5 Câu
                  </button>
                  <button
                    type="button"
                    onClick={() => launchFromPattern(pat, 10)}
                    className="px-2.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                  >
                    10 Câu
                  </button>
                  <button
                    type="button"
                    onClick={() => openK12StudioFromPattern(pat)}
                    className="px-2.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F0F9FF] dark:hover:bg-[#0284C7]/15 border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#0284C7] text-xs font-bold text-[#0369A1] dark:text-[#38BDF8] cursor-pointer"
                  >
                    📝 Phiếu K-12
                  </button>
                  <button
                    type="button"
                    onClick={() => launchArenaFromPattern(pat)}
                    aria-label={`Đấu trí 1-1 dạng ${pat.ten_dang}`}
                    className="px-2.5 py-2 rounded-xl bg-[#F0F9FF] dark:bg-[#0284C7]/20 hover:bg-[#E0F2FE] border border-[#BAE6FD] dark:border-[#0284C7]/40 text-xs font-bold text-[#0369A1] dark:text-[#38BDF8] cursor-pointer inline-flex items-center gap-1"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>1-1</span>
                  </button>
                </div>
              </div>
            ))}
            </div>
          )}

          {patternTotalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Trang {patternPage} / {patternTotalPages} · {filteredPatterns.length} dạng bài
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={patternPage <= 1}
                  onClick={() => setPatternPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  ← Trang trước
                </button>
                <button
                  type="button"
                  disabled={patternPage >= patternTotalPages}
                  onClick={() => setPatternPage((p) => Math.min(patternTotalPages, p + 1))}
                  className="px-3.5 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  Trang sau →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: 30 SAMPLE PDFs WITH EMBEDDED VIEWER + ISOMORPHIC LAUNCH     */}
      {/* ================================================================== */}
      {activeTab === 'pdfs' && (
        <div className="space-y-5">
          <UiverseSpotlightBentoCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'ALL', label: 'Tất cả 30 Bộ Đề PDF' },
                    { id: 'XFM', label: 'Lớp 12 & Thi Thử THPT (10)' },
                    { id: '81V', label: 'Toán 11 (6)' },
                    { id: 'K68', label: 'Toán 10 (6)' },
                    { id: 'THCS_ALL', label: 'Toán THCS 6–9 (8)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playMechanicalClick();
                      setPdfGradeFilter(item.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      pdfGradeFilter === item.id
                        ? 'bg-[#0284C7] border-[#0284C7] text-white shadow-xs'
                        : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:border-[#0284C7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                Đầy đủ Đề gốc + Lời giải chi tiết
              </span>
            </div>
          </UiverseSpotlightBentoCard>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPdfs.map((pdf) => (
              <div
                key={pdf.slug}
                className="p-4 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] hover:border-[#0284C7] transition-all flex flex-col justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F2FE] dark:bg-[#0284C7]/20 text-[#0369A1] dark:text-[#38BDF8] font-mono text-[11px] font-bold">
                      {pdf.gradeLabel} · {pdf.termLabel}
                    </span>
                    <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                      {(pdf.fileSizeKb / 1024).toFixed(1)} MB PDF
                    </span>
                  </div>

                  <h3 className="font-display font-bold text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-snug">
                    {pdf.title}
                  </h3>

                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] line-clamp-2">
                    Nguồn: {pdf.source}
                  </p>
                  <div className="text-[11px] font-mono text-[#0284C7] dark:text-[#38BDF8]">
                    {pdf.structure}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E0D4]/70 dark:border-[#27272A]">
                  <button
                    type="button"
                    onClick={() => {
                      playMechanicalClick();
                      setPreviewPdf(pdf);
                    }}
                    className="flex-1 min-w-[130px] px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Đọc PDF Lời Giải</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchFromPdf(pdf)}
                    className="px-3 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] hover:bg-[#F0F9FF] dark:hover:bg-[#0284C7]/15 border border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8] text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Thi Đẳng Cấu</span>
                  </button>
                  <a
                    href={pdf.pdfUrl}
                    download={`${pdf.slug}.pdf`}
                    aria-label={`Tải PDF ${pdf.title}`}
                    className="p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#0284C7]"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 4: UNIVERSAL K-12 WORKSHEET STUDIO (GRADES 6–12)               */}
      {/* ================================================================== */}
      {activeTab === 'k12' && (
        <K12WorksheetStudio initialPreset={k12Preset} onToast={addToast} />
      )}

      {/* Embedded PDF Reader Glass Modal */}
      <UiverseGlassModal
        isOpen={Boolean(previewPdf)}
        onClose={() => setPreviewPdf(null)}
        title={previewPdf ? `📄 ${previewPdf.title}` : 'Xem Đề PDF'}
        maxWidthClass="max-w-5xl"
      >
        {previewPdf && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A1A1AA]">
              <div>
                <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{previewPdf.source}</strong> ·{' '}
                {previewPdf.structure}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewPdf.pdfUrl}
                  download={`${previewPdf.slug}.pdf`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#0284C7]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải PDF ({(previewPdf.fileSizeKb / 1024).toFixed(1)} MB)</span>
                </a>
                <a
                  href={previewPdf.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0F9FF] dark:bg-[#0284C7]/20 border border-[#BAE6FD] dark:border-[#0284C7]/40 font-bold text-[#0369A1] dark:text-[#38BDF8]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Mở Tab Rộng</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewPdf;
                    setPreviewPdf(null);
                    launchFromPdf(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sinh Đề Đẳng Cấu Từ Mẫu Này</span>
                </button>
              </div>
            </div>

            <div className="w-full h-[65vh] min-h-[420px] rounded-2xl overflow-hidden border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#121214]">
              <iframe
                title={previewPdf.title}
                src={previewPdf.pdfUrl}
                className="w-full h-full border-0"
              />
            </div>
          </div>
        )}
      </UiverseGlassModal>
    </div>
  );
};
