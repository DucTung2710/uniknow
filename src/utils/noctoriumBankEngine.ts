import { NOCTORIUM_MATH_QUESTIONS } from '../data/noctoriumMathQuestions';
import {
  createSeededRandom,
  generateAlgorithmicIsomorphicQuestion,
  gradeQuestionInstance,
  hashSeed,
} from './fairnessEngine';
import type {
  GeneratedQuestionInstance,
  MaDangGapDiagnosis,
  NoctoriumExamCatalogEntry,
  NoctoriumExamRawEntry,
  NoctoriumExamSessionRequest,
  NoctoriumExamSource,
  NoctoriumGradeCode,
  NoctoriumPatternEntry,
  NoctoriumPatternRawEntry,
  NoctoriumSamplePdfEntry,
  Question,
} from '../types';

export const NOCTORIUM_GRADE_LABELS: Record<NoctoriumGradeCode, string> = {
  XFM: 'Lớp 12 · Thi thử THPT',
  '81V': 'Lớp 11',
  K68: 'Lớp 10',
  THCS9: 'THCS · Lớp 9',
  THCS8: 'THCS · Lớp 8',
  THCS7: 'THCS · Lớp 7',
  THCS6: 'THCS · Lớp 6',
};

export const NOCTORIUM_GRADE_SHORT: Record<NoctoriumGradeCode, string> = {
  XFM: 'Toán 12',
  '81V': 'Toán 11',
  K68: 'Toán 10',
  THCS9: 'Toán 9',
  THCS8: 'Toán 8',
  THCS7: 'Toán 7',
  THCS6: 'Toán 6',
};

/**
 * 30 bộ đề PDF mẫu chuẩn kèm lời giải chi tiết đã tích hợp trực tiếp trong /public/assets/aistudio/
 */
export const SAMPLE_PDF_CATALOG: NoctoriumSamplePdfEntry[] = [
  {
    slug: 'thi-thu-2025-2026-so',
    title: 'Đề thi thử Tốt nghiệp THPT 2025–2026 (Sở GD&ĐT)',
    source: 'Sở GD&ĐT Hà Tĩnh, Ninh Bình, Thanh Hóa, Phú Thọ, Hưng Yên...',
    structure: '22 câu (12 TN 4 lựa chọn + 4 Đúng/Sai + 6 Trả lời ngắn)',
    pdfUrl: '/assets/aistudio/thi-thu-2025-2026-so_f06bc417.pdf',
    fileSizeKb: 2802,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12 · Thi thử THPT',
    termLabel: 'Thi thử Sở',
    yearLabel: '2025-2026',
  },
  {
    slug: 'thi-thu-2025-2026-truong',
    title: 'Đề thi thử Tốt nghiệp THPT 2025–2026 (Trường Chuyên & THPT)',
    source: 'Chuyên Phan Bội Châu, Lê Khiết, Nguyễn Tất Thành...',
    structure: '22 câu (12 TN 4 lựa chọn + 4 Đúng/Sai + 6 Trả lời ngắn)',
    pdfUrl: '/assets/aistudio/thi-thu-2025-2026-truong_f3a880ce.pdf',
    fileSizeKb: 2541,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12 · Thi thử THPT',
    termLabel: 'Thi thử Trường',
    yearLabel: '2025-2026',
  },
  {
    slug: 'thi-thu-2024-2025-so',
    title: 'Đề thi thử Tốt nghiệp THPT 2024–2025 (Sở GD&ĐT)',
    source: 'Sở GD&ĐT Bình Phước, Hà Nam, Hải Dương, Quảng Bình...',
    structure: '22 câu (12 TN 4 lựa chọn + 4 Đúng/Sai + 6 Trả lời ngắn)',
    pdfUrl: '/assets/aistudio/thi-thu-2024-2025-so_ba4b04e2.pdf',
    fileSizeKb: 3630,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12 · Thi thử THPT',
    termLabel: 'Thi thử Sở',
    yearLabel: '2024-2025',
  },
  {
    slug: 'thi-thu-2024-2025-truong',
    title: 'Đề thi thử Tốt nghiệp THPT 2024–2025 (Trường Chuyên & THPT)',
    source: 'THPT Phan Đình Phùng, Chuyên Ngoại Ngữ, Trần Phú...',
    structure: '22 câu (12 TN 4 lựa chọn + 4 Đúng/Sai + 6 Trả lời ngắn)',
    pdfUrl: '/assets/aistudio/thi-thu-2024-2025-truong_dfe859ae.pdf',
    fileSizeKb: 2491,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12 · Thi thử THPT',
    termLabel: 'Thi thử Trường',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-12-gki-2025-2026',
    title: 'Đề Giữa Học Kỳ I Toán 12 (2025–2026)',
    source: 'Chuyên Lê Khiết, Chuyên Hà Tĩnh, THPT Nguyễn Gia Thiều...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-12-gki-2025-2026_bd2db47c.pdf',
    fileSizeKb: 2012,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12',
    termLabel: 'Giữa HK I',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-12-cki-2025-2026',
    title: 'Đề Cuối Học Kỳ I Toán 12 (2025–2026)',
    source: 'Chuyên Ngoại Ngữ, Chuyên Lê Hồng Phong, Sở Bắc Ninh...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-12-cki-2025-2026_0a128540.pdf',
    fileSizeKb: 2224,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12',
    termLabel: 'Cuối HK I',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-12-gkii-2025-2026',
    title: 'Đề Giữa Học Kỳ II Toán 12 (2025–2026)',
    source: 'Chuyên Nguyễn Tất Thành, THPT Phan Đình Phùng...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-12-gkii-2025-2026_44f5be53.pdf',
    fileSizeKb: 2036,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12',
    termLabel: 'Giữa HK II',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-12-gki-2024-2025',
    title: 'Đề Giữa Học Kỳ I Toán 12 (2024–2025)',
    source: 'THPT Nguyễn Trãi, THPT Chuyên Đại học Vinh...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-12-gki-2024-2025_4794e75e.pdf',
    fileSizeKb: 2173,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12',
    termLabel: 'Giữa HK I',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-12-cki-2024-2025',
    title: 'Đề Cuối Học Kỳ I Toán 12 (2024–2025)',
    source: 'Sở Bắc Giang, Chuyên Thái Bình, THPT Yên Hòa...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-12-cki-2024-2025_ffba0e12.pdf',
    fileSizeKb: 2234,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12',
    termLabel: 'Cuối HK I',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-12-gkii-2024-2025',
    title: 'Đề Giữa Học Kỳ II Toán 12 (2024–2025)',
    source: 'THPT Kim Liên, THPT Lê Quý Đôn, Sở Đà Nẵng...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-12-gkii-2024-2025_96fb2f6d.pdf',
    fileSizeKb: 2299,
    gradeCode: 'XFM',
    gradeLabel: 'Lớp 12',
    termLabel: 'Giữa HK II',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-11-gki-2025-2026',
    title: 'Đề Giữa Học Kỳ I Toán 11 (2025–2026)',
    source: 'Chuyên Vĩnh Phúc, THPT Nhân Chính, THPT Chu Văn An...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-11-gki-2025-2026_018253fc.pdf',
    fileSizeKb: 1621,
    gradeCode: '81V',
    gradeLabel: 'Lớp 11',
    termLabel: 'Giữa HK I',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-11-cki-2025-2026',
    title: 'Đề Cuối Học Kỳ I Toán 11 (2025–2026)',
    source: 'Chuyên Lê Hồng Phong, Chuyên Trần Phú, THPT Việt Đức...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-11-cki-2025-2026_68059483.pdf',
    fileSizeKb: 2158,
    gradeCode: '81V',
    gradeLabel: 'Lớp 11',
    termLabel: 'Cuối HK I',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-11-gkii-2025-2026',
    title: 'Đề Giữa Học Kỳ II Toán 11 (2025–2026)',
    source: 'THPT Nguyễn Huệ, THPT Nhân Chính, THPT Cầu Giấy...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-11-gkii-2025-2026_c8b91934.pdf',
    fileSizeKb: 1943,
    gradeCode: '81V',
    gradeLabel: 'Lớp 11',
    termLabel: 'Giữa HK II',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-11-gki-2024-2025',
    title: 'Đề Giữa Học Kỳ I Toán 11 (2024–2025)',
    source: 'THPT Lê Quý Đôn, THPT Phạm Hồng Thái...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-11-gki-2024-2025_71e71205.pdf',
    fileSizeKb: 1850,
    gradeCode: '81V',
    gradeLabel: 'Lớp 11',
    termLabel: 'Giữa HK I',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-11-cki-2024-2025',
    title: 'Đề Cuối Học Kỳ I Toán 11 (2024–2025)',
    source: 'THPT Yên Hòa, Sở Quảng Nam, Chuyên Hùng Vương...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-11-cki-2024-2025_142af15b.pdf',
    fileSizeKb: 2219,
    gradeCode: '81V',
    gradeLabel: 'Lớp 11',
    termLabel: 'Cuối HK I',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-11-gkii-2024-2025',
    title: 'Đề Giữa Học Kỳ II Toán 11 (2024–2025)',
    source: 'THPT Lương Thế Vinh, THPT Quang Trung...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-11-gkii-2024-2025_e67bc294.pdf',
    fileSizeKb: 2152,
    gradeCode: '81V',
    gradeLabel: 'Lớp 11',
    termLabel: 'Giữa HK II',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-10-gki-2025-2026',
    title: 'Đề Giữa Học Kỳ I Toán 10 (2025–2026)',
    source: 'Chuyên Vĩnh Phúc, Chuyên Thái Bình, THPT Chu Văn An...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-10-gki-2025-2026_e0a8b119.pdf',
    fileSizeKb: 1581,
    gradeCode: 'K68',
    gradeLabel: 'Lớp 10',
    termLabel: 'Giữa HK I',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-10-cki-2025-2026',
    title: 'Đề Cuối Học Kỳ I Toán 10 (2025–2026)',
    source: 'Chuyên Hà Nội - Amsterdam, Chuyên Lê Hồng Phong...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-10-cki-2025-2026_4e9216a4.pdf',
    fileSizeKb: 1938,
    gradeCode: 'K68',
    gradeLabel: 'Lớp 10',
    termLabel: 'Cuối HK I',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-10-gkii-2025-2026',
    title: 'Đề Giữa Học Kỳ II Toán 10 (2025–2026)',
    source: 'Chuyên Sơn La, THPT Việt Nam - Ba Lan...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-10-gkii-2025-2026_1dcaab40.pdf',
    fileSizeKb: 2172,
    gradeCode: 'K68',
    gradeLabel: 'Lớp 10',
    termLabel: 'Giữa HK II',
    yearLabel: '2025-2026',
  },
  {
    slug: 'toan-10-gki-2024-2025',
    title: 'Đề Giữa Học Kỳ I Toán 10 (2024–2025)',
    source: 'THPT Cầu Giấy, THPT Nguyễn Thị Minh Khai...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-10-gki-2024-2025_9af7b9f6.pdf',
    fileSizeKb: 2306,
    gradeCode: 'K68',
    gradeLabel: 'Lớp 10',
    termLabel: 'Giữa HK I',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-10-cki-2024-2025',
    title: 'Đề Cuối Học Kỳ I Toán 10 (2024–2025)',
    source: 'THPT Thực hành Sư phạm, Sở Quảng Nam...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-10-cki-2024-2025_4f4994e8.pdf',
    fileSizeKb: 2043,
    gradeCode: 'K68',
    gradeLabel: 'Lớp 10',
    termLabel: 'Cuối HK I',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-10-gkii-2024-2025',
    title: 'Đề Giữa Học Kỳ II Toán 10 (2024–2025)',
    source: 'THPT Thăng Long, THPT Trần Nhân Tông...',
    structure: '22 câu chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-10-gkii-2024-2025_be65e787.pdf',
    fileSizeKb: 2152,
    gradeCode: 'K68',
    gradeLabel: 'Lớp 10',
    termLabel: 'Giữa HK II',
    yearLabel: '2024-2025',
  },
  {
    slug: 'toan-9-gki-thcs',
    title: 'Đề Giữa Học Kỳ I Toán 9 (THCS)',
    source: 'THCS Phan Bội Châu, THCS Hà Nội...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-9-gki-thcs_861599c5.pdf',
    fileSizeKb: 1621,
    gradeCode: 'THCS9',
    gradeLabel: 'THCS · Lớp 9',
    termLabel: 'Giữa HK I',
    yearLabel: 'THCS',
  },
  {
    slug: 'toan-9-cki-thcs',
    title: 'Đề Cuối Học Kỳ I Toán 9 (THCS)',
    source: 'Trường Quốc Tế Á Châu, THCS Quận 1...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-9-cki-thcs_382831b5.pdf',
    fileSizeKb: 2107,
    gradeCode: 'THCS9',
    gradeLabel: 'THCS · Lớp 9',
    termLabel: 'Cuối HK I',
    yearLabel: 'THCS',
  },
  {
    slug: 'toan-8-gki-thcs',
    title: 'Đề Giữa Học Kỳ I Toán 8 (THCS)',
    source: 'THCS Lê Quý Đôn, THCS Cầu Giấy...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-8-gki-thcs_502e90ac.pdf',
    fileSizeKb: 2296,
    gradeCode: 'THCS8',
    gradeLabel: 'THCS · Lớp 8',
    termLabel: 'Giữa HK I',
    yearLabel: 'THCS',
  },
  {
    slug: 'toan-8-cki-thcs',
    title: 'Đề Cuối Học Kỳ I Toán 8 (THCS)',
    source: 'THCS Lê Thánh Tông, THCS Nguyễn Trường Tộ...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-8-cki-thcs_cc09a859.pdf',
    fileSizeKb: 2258,
    gradeCode: 'THCS8',
    gradeLabel: 'THCS · Lớp 8',
    termLabel: 'Cuối HK I',
    yearLabel: 'THCS',
  },
  {
    slug: 'toan-7-gki-thcs',
    title: 'Đề Giữa Học Kỳ I Toán 7 (THCS)',
    source: 'THCS Đoàn Thị Điểm, THCS Giảng Võ...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-7-gki-thcs_a292c6dc.pdf',
    fileSizeKb: 2055,
    gradeCode: 'THCS7',
    gradeLabel: 'THCS · Lớp 7',
    termLabel: 'Giữa HK I',
    yearLabel: 'THCS',
  },
  {
    slug: 'toan-7-cki-thcs',
    title: 'Đề Cuối Học Kỳ I Toán 7 (THCS)',
    source: 'THCS Lương Thế Vinh, THCS Nghĩa Tân...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-7-cki-thcs_de9e9c9d.pdf',
    fileSizeKb: 1621,
    gradeCode: 'THCS7',
    gradeLabel: 'THCS · Lớp 7',
    termLabel: 'Cuối HK I',
    yearLabel: 'THCS',
  },
  {
    slug: 'toan-6-gki-thcs',
    title: 'Đề Giữa Học Kỳ I Toán 6 (THCS)',
    source: 'THCS Ngô Sĩ Liên, THCS Trưng Vương...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-6-gki-thcs_3ccaadab.pdf',
    fileSizeKb: 1732,
    gradeCode: 'THCS6',
    gradeLabel: 'THCS · Lớp 6',
    termLabel: 'Giữa HK I',
    yearLabel: 'THCS',
  },
  {
    slug: 'toan-6-cki-thcs',
    title: 'Đề Cuối Học Kỳ I Toán 6 (THCS)',
    source: 'THCS Phan Tây Hồ, THCS Lê Lợi...',
    structure: 'Trắc nghiệm & Tự luận chuẩn GDPT 2018',
    pdfUrl: '/assets/aistudio/toan-6-cki-thcs_e9e506ca.pdf',
    fileSizeKb: 1689,
    gradeCode: 'THCS6',
    gradeLabel: 'THCS · Lớp 6',
    termLabel: 'Cuối HK I',
    yearLabel: 'THCS',
  },
];

export function inferAcademicYearFromExam(raw: Pick<NoctoriumExamRawEntry, 'nienKhoa' | 'ten'>): string {
  if (raw.nienKhoa && raw.nienKhoa.trim().length > 0) {
    return raw.nienKhoa.trim();
  }
  const m = raw.ten.match(/(202[2-7])\s*[–-]\s*(202[3-8])/);
  if (m) return `${m[1]}-${m[2]}`;
  if (raw.ten.includes('2026')) return '2025-2026';
  if (raw.ten.includes('2025')) return '2024-2025';
  if (raw.ten.includes('2024')) return '2023-2024';
  return '2025-2026';
}

export function inferExamSourceType(raw: Pick<NoctoriumExamRawEntry, 'nguonDeCo' | 'ten'>): NoctoriumExamSource {
  const lower = raw.ten.toLowerCase();
  if (
    lower.includes('cụm') ||
    lower.includes('liên trường') ||
    lower.includes('liên kết') ||
    lower.includes('khảo sát')
  ) {
    return 'cum';
  }
  if (raw.nguonDeCo?.includes('so') || lower.includes('sở gd') || lower.includes('sở giáo dục')) {
    return 'so';
  }
  return 'truong';
}

export function resolveSamplePdfForExam(
  raw: Pick<NoctoriumExamRawEntry, 'lop' | 'nienKhoa' | 'ten' | 'nguonDeCo'>
): NoctoriumSamplePdfEntry | undefined {
  const year = inferAcademicYearFromExam(raw);
  const source = inferExamSourceType(raw);
  const lower = raw.ten.toLowerCase();

  if (raw.lop === 'XFM') {
    const isGki = lower.includes('giữa học kỳ 1') || lower.includes('giữa hk1') || lower.includes('giữa kì 1');
    const isCki = lower.includes('cuối học kỳ 1') || lower.includes('học kỳ 1') || lower.includes('hk1');
    const isGkii = lower.includes('giữa học kỳ 2') || lower.includes('giữa hk2') || lower.includes('giữa kì 2');

    if (isGki) {
      return SAMPLE_PDF_CATALOG.find(
        (p) => p.slug === (year === '2024-2025' ? 'toan-12-gki-2024-2025' : 'toan-12-gki-2025-2026')
      );
    }
    if (isGkii) {
      return SAMPLE_PDF_CATALOG.find(
        (p) => p.slug === (year === '2024-2025' ? 'toan-12-gkii-2024-2025' : 'toan-12-gkii-2025-2026')
      );
    }
    if (isCki) {
      return SAMPLE_PDF_CATALOG.find(
        (p) => p.slug === (year === '2024-2025' ? 'toan-12-cki-2024-2025' : 'toan-12-cki-2025-2026')
      );
    }
    if (source === 'so') {
      return SAMPLE_PDF_CATALOG.find(
        (p) => p.slug === (year === '2024-2025' ? 'thi-thu-2024-2025-so' : 'thi-thu-2025-2026-so')
      );
    }
    return SAMPLE_PDF_CATALOG.find(
      (p) => p.slug === (year === '2024-2025' ? 'thi-thu-2024-2025-truong' : 'thi-thu-2025-2026-truong')
    );
  }

  const sameGrade = SAMPLE_PDF_CATALOG.filter((p) => p.gradeCode === raw.lop);
  if (sameGrade.length === 0) return undefined;

  const preferCki = lower.includes('cuối') || lower.includes('học kì i') || lower.includes('học kỳ 1');
  const preferGkii = lower.includes('giữa học kỳ 2') || lower.includes('giữa hk2') || lower.includes('giữa kì 2');
  const termSlug = preferGkii ? 'gkii' : preferCki ? 'cki' : 'gki';

  return (
    sameGrade.find((p) => p.slug.includes(termSlug) && p.yearLabel === year) ||
    sameGrade.find((p) => p.slug.includes(termSlug)) ||
    sameGrade[0]
  );
}

export function normalizeNoctoriumExamEntry(
  raw: NoctoriumExamRawEntry,
  index: number = 0
): NoctoriumExamCatalogEntry {
  const nienKhoa = inferAcademicYearFromExam(raw);
  const sourceType = inferExamSourceType(raw);
  const matched = resolveSamplePdfForExam({ ...raw, nienKhoa });
  const gradeStage = raw.lop.startsWith('THCS') ? 'THCS' : 'THPT';
  const maBoDe = String((Math.max(0, index) % 9999) + 1).padStart(4, '0');

  return {
    ...raw,
    maBoDe,
    nienKhoa,
    gradeLabel: NOCTORIUM_GRADE_LABELS[raw.lop] || raw.lop,
    gradeStage,
    sourceType,
    matchedSamplePdfUrl: matched?.pdfUrl,
    matchedSamplePdfTitle: matched?.title,
  };
}

export function parseThongKeNam(raw: string): NoctoriumPatternEntry['yearStats'] {
  const stats = { y2024_2025: 0, y2025_2026: 0, soCount: 0, truongCount: 0 };
  if (!raw) return stats;
  for (const seg of raw.split('|')) {
    const [k, vStr] = seg.split(':');
    const v = Number(vStr) || 0;
    if (k === '2024-2025') stats.y2024_2025 = v;
    else if (k === '2025-2026') stats.y2025_2026 = v;
    else if (k.endsWith('.so')) stats.soCount += v;
    else if (k.endsWith('.truong')) stats.truongCount += v;
  }
  return stats;
}

export function extractGradeCodeFromMaDang(maDang: string): NoctoriumGradeCode {
  const prefix = maDang.split('.')[0] as NoctoriumGradeCode;
  if (prefix in NOCTORIUM_GRADE_LABELS) return prefix;
  return 'XFM';
}

export function normalizeNoctoriumPatternEntry(raw: NoctoriumPatternRawEntry): NoctoriumPatternEntry {
  const gradeCode = extractGradeCodeFromMaDang(raw.ma_dang);
  return {
    ...raw,
    gradeCode,
    gradeLabel: NOCTORIUM_GRADE_LABELS[gradeCode] || gradeCode,
    yearStats: parseThongKeNam(raw.thong_ke_nam),
  };
}

export interface ExamCatalogFilters {
  gradeFilter?: NoctoriumGradeCode | 'ALL' | 'THCS_ALL';
  yearFilter?: string;
  sourceFilter?: NoctoriumExamSource | 'ALL';
  onlyMixable?: boolean;
  searchQuery?: string;
}

export function filterNoctoriumExams(
  exams: NoctoriumExamCatalogEntry[],
  filters: ExamCatalogFilters
): NoctoriumExamCatalogEntry[] {
  const q = (filters.searchQuery || '').trim().toLowerCase();
  const indexed = exams.map((e, idx) => ({
    ...e,
    maBoDe: /^\d{4}$/.test(e.maBoDe) ? e.maBoDe : String((idx % 9999) + 1).padStart(4, '0'),
  }));
  return indexed
    .filter((e) => {
      if (filters.gradeFilter && filters.gradeFilter !== 'ALL') {
        if (filters.gradeFilter === 'THCS_ALL') {
          if (!e.lop.startsWith('THCS')) return false;
        } else if (e.lop !== filters.gradeFilter) {
          return false;
        }
      }
      if (filters.yearFilter && filters.yearFilter !== 'ALL' && e.nienKhoa !== filters.yearFilter) {
        return false;
      }
      if (
        filters.sourceFilter &&
        filters.sourceFilter !== 'ALL' &&
        e.sourceType !== filters.sourceFilter
      ) {
        return false;
      }
      if (filters.onlyMixable && !e.duDieuKienTronDe) {
        return false;
      }
      if (q) {
        const numericCode = String(Number(e.maBoDe));
        const threeDigitCode = e.maBoDe.slice(-3);
        const hay = `${e.ten} ${e.maBoDe} ${threeDigitCode} ${numericCode} ${e.gradeLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => a.maBoDe.localeCompare(b.maBoDe, undefined, { numeric: true }));
}

export interface PatternBankFilters {
  gradeFilter?: NoctoriumGradeCode | 'ALL' | 'THCS_ALL';
  searchQuery?: string;
  minQuestionCount?: number;
}

export function filterNoctoriumPatterns(
  patterns: NoctoriumPatternEntry[],
  filters: PatternBankFilters
): NoctoriumPatternEntry[] {
  const q = (filters.searchQuery || '').trim().toLowerCase();
  return patterns.filter((p) => {
    if (filters.gradeFilter && filters.gradeFilter !== 'ALL') {
      if (filters.gradeFilter === 'THCS_ALL') {
        if (!p.gradeCode.startsWith('THCS')) return false;
      } else if (p.gradeCode !== filters.gradeFilter) {
        return false;
      }
    }
    if (filters.minQuestionCount && p.so_cau_hoi < filters.minQuestionCount) {
      return false;
    }
    if (q) {
      const hay = `${p.ma_dang} ${p.ten_dang} ${p.bai_hoc} ${p.gradeLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function getTargetSubjectGradeForCode(code: NoctoriumGradeCode | 'ALL'): {
  subjectId: string;
  grade: number;
} {
  if (code === 'XFM') return { subjectId: 'math12', grade: 12 };
  if (code === '81V') return { subjectId: 'math11', grade: 11 };
  return { subjectId: 'math10', grade: 10 };
}

function pickSectionPool(
  pool: Question[],
  section: 'PHAN_I' | 'PHAN_II' | 'PHAN_III',
  requiredType: Question['questionType'],
  allMathFallback: Question[]
): Question[] {
  const exact = pool.filter(
    (q) => q.questionType === requiredType && (!q.examSection || q.examSection === section)
  );
  if (exact.length > 0) return exact;

  const sameGradeSameType = pool.filter((q) => q.questionType === requiredType);
  if (sameGradeSameType.length > 0) return sameGradeSameType;

  const globalSameType = allMathFallback.filter((q) => q.questionType === requiredType);
  return globalSameType;
}

function expandAndGenerate(
  candidates: Question[],
  count: number,
  seedKey: string,
  section: 'PHAN_I' | 'PHAN_II' | 'PHAN_III',
  rng: () => number,
  overrideMaDang?: string,
  overrideBaiHoc?: string
): GeneratedQuestionInstance[] {
  if (count <= 0 || candidates.length === 0) return [];
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const out: GeneratedQuestionInstance[] = [];
  for (let i = 0; i < count; i++) {
    const baseQ = shuffled[i % shuffled.length];
    const variantCycle = Math.floor(i / shuffled.length) + 1;
    const effectiveSeed = `${seedKey}::${section}::${i + 1}::v${variantCycle}`;
    const inst = generateAlgorithmicIsomorphicQuestion(baseQ, effectiveSeed);
    out.push({
      ...inst,
      examSection: section,
      maDang: inst.maDang || overrideMaDang || `${baseQ.subjectId.toUpperCase()}.AUTO.${i + 1}`,
      baiHoc: inst.baiHoc || overrideBaiHoc || baseQ.topicName,
    });
  }
  return out;
}

/**
 * Engine Sinh Đề Thi Đẳng Cấu chuẩn GDPT 2018 (3 Phần: I Trắc nghiệm, II Đúng/Sai, III Trả lời ngắn)
 * từ mã đề 1.642 đề gốc hoặc mã phân dạng 415 dạng bài.
 */
export function generateNoctoriumIsomorphicPacket(
  req: NoctoriumExamSessionRequest,
  allQuestions: Question[],
  seedKey: string
): {
  seedSignature: string;
  questions: GeneratedQuestionInstance[];
} {
  const strictFullExam = req.mode === 'FULL_GDPT2018';
  const unavailableMessage =
    'Chưa đủ học liệu đúng lớp và cấu trúc để tạo đề FULL_GDPT2018. Vui lòng chọn luyện tập hoặc bổ sung học liệu đã kiểm duyệt.';
  const fullExamGrade = {
    XFM: 12, '81V': 11, K68: 10, THCS9: 9, THCS8: 8, THCS7: 7, THCS6: 6, ALL: 0,
  }[req.gradeCode];
  if (strictFullExam && (
    !fullExamGrade || req.part1Count !== 12 || req.part2Count !== 4 || req.part3Count !== 6
  )) {
    throw new Error(unavailableMessage);
  }

  const combinedSeed = hashSeed(`${req.requestId}::${seedKey}`);
  const rng = createSeededRandom(combinedSeed);
  const seedSignature = `#GDPT-${combinedSeed.toString(16).toUpperCase().slice(0, 6)}`;

  // Merge runtime questions with NOCTORIUM_MATH_QUESTIONS deduplicated by id
  const byId = new Map<string, Question>();
  for (const q of NOCTORIUM_MATH_QUESTIONS) byId.set(q.id, q);
  for (const q of allQuestions) {
    if (!byId.has(q.id)) byId.set(q.id, q);
  }
  const merged = Array.from(byId.values());
  const allMathPool = merged.filter((q) => q.subjectId.startsWith('math'));

  // Prioritize exact grade band and optional maDang/baiHoc
  let gradePool =
    req.gradeCode === 'ALL'
      ? allMathPool
      : NOCTORIUM_MATH_QUESTIONS.filter((q) => q.noctoriumGradeCode === req.gradeCode);

  if (gradePool.length === 0) {
    const target = getTargetSubjectGradeForCode(req.gradeCode);
    gradePool = allMathPool.filter(
      (q) => q.subjectId === target.subjectId || q.grade === target.grade
    );
  }

  // If targeting a specific maDang or baiHoc, elevate matching templates first
  if (req.targetMaDang || req.targetBaiHoc) {
    const exactMaDang = req.targetMaDang
      ? merged.filter((q) => q.maDang === req.targetMaDang)
      : [];
    const keyword = (req.targetBaiHoc || '').toLowerCase().split(' ').filter((w) => w.length > 3);
    const topicMatched = merged.filter((q) => {
      if (!q.subjectId.startsWith('math')) return false;
      const hay = `${q.topicName} ${q.baiHoc || ''} ${q.maDang || ''}`.toLowerCase();
      return keyword.some((w) => hay.includes(w));
    });
    const combinedTargeted = Array.from(new Set([...exactMaDang, ...topicMatched, ...gradePool]));
    if (combinedTargeted.length > 0) {
      gradePool = combinedTargeted;
    }
  }

  if (strictFullExam) {
    // Full exams may never borrow another grade, even through topic targeting.
    gradePool = allMathPool.filter((q) =>
      q.grade === fullExamGrade && q.subjectId === `math${fullExamGrade}`
    );
  }
  const fallbackPool = strictFullExam ? gradePool : allMathPool;
  const part1Pool = pickSectionPool(gradePool, 'PHAN_I', 'MULTIPLE_CHOICE', fallbackPool);
  const part2Pool = pickSectionPool(gradePool, 'PHAN_II', 'TRUE_FALSE_CLUSTER', fallbackPool);
  const part3Pool = pickSectionPool(gradePool, 'PHAN_III', 'SHORT_ANSWER', fallbackPool);
  if (strictFullExam && (!part1Pool.length || !part2Pool.length || !part3Pool.length)) {
    throw new Error(unavailableMessage);
  }

  const p1 = expandAndGenerate(
    part1Pool,
    req.part1Count,
    seedKey,
    'PHAN_I',
    rng,
    req.targetMaDang,
    req.targetBaiHoc
  );
  const p2 = expandAndGenerate(
    part2Pool,
    req.part2Count,
    seedKey,
    'PHAN_II',
    rng,
    req.targetMaDang,
    req.targetBaiHoc
  );
  const p3 = expandAndGenerate(
    part3Pool,
    req.part3Count,
    seedKey,
    'PHAN_III',
    rng,
    req.targetMaDang,
    req.targetBaiHoc
  );

  if (strictFullExam) {
    const sections = [
      { questions: p1, count: req.part1Count, type: 'MULTIPLE_CHOICE', section: 'PHAN_I' },
      { questions: p2, count: req.part2Count, type: 'TRUE_FALSE_CLUSTER', section: 'PHAN_II' },
      { questions: p3, count: req.part3Count, type: 'SHORT_ANSWER', section: 'PHAN_III' },
    ];
    if (sections.some(({ questions, count, type, section }) =>
      questions.length !== count || questions.some((q) =>
        q.questionType !== type || q.examSection !== section || q.subjectId !== `math${fullExamGrade}`
      )
    )) {
      throw new Error(unavailableMessage);
    }
  }

  return {
    seedSignature,
    questions: [...p1, ...p2, ...p3],
  };
}

export interface NoctoriumGdptGradingReport {
  scoreScale10: number;
  rawTotalPoints: number;
  rawMaxPoints: number;
  part1Score: number;
  part1Correct: number;
  part1Total: number;
  part2Score: number;
  part2Total: number;
  part3Score: number;
  part3Correct: number;
  part3Total: number;
  maDangDiagnostics: MaDangGapDiagnosis[];
}

/**
 * Chấm điểm chính xác theo cấu trúc đề thi chuẩn GDPT 2018:
 * - Phần I: 0.25đ / câu trắc nghiệm nhiều phương án
 * - Phần II: Lũy tiến 0.1 / 0.25 / 0.5 / 1.0đ cho câu Đúng/Sai 4 ý
 * - Phần III: 0.5đ / câu trả lời ngắn (hỗ trợ số thập phân và phân số)
 * Nếu số câu không phải bộ 22 câu chuẩn 10đ (12 + 4 + 6), quy đổi tỷ lệ chính xác về thang 10.
 */
export function gradeNoctoriumGdpt2018Exam(
  questions: GeneratedQuestionInstance[],
  answers: Record<string, any>
): NoctoriumGdptGradingReport {
  let part1Score = 0;
  let part1Correct = 0;
  let part1Total = 0;

  let part2Score = 0;
  let part2Total = 0;

  let part3Score = 0;
  let part3Correct = 0;
  let part3Total = 0;

  let rawMaxPoints = 0;

  const diagMap = new Map<
    string,
    {
      maDang: string;
      baiHoc: string;
      tenDang: string;
      wrongOrPartialCount: number;
      totalCount: number;
      earnedPoints: number;
      maxPoints: number;
    }
  >();

  for (const q of questions) {
    const res = gradeQuestionInstance(q, answers[q.instanceId]);
    let maxQ = 0.25;
    let earnedQ = 0;

    if (q.questionType === 'MULTIPLE_CHOICE') {
      part1Total++;
      maxQ = 0.25;
      earnedQ = res.isFullyCorrect ? 0.25 : 0;
      part1Score += earnedQ;
      if (res.isFullyCorrect) part1Correct++;
    } else if (q.questionType === 'TRUE_FALSE_CLUSTER') {
      part2Total++;
      maxQ = 1.0;
      earnedQ = res.earnedPoints; // already 0, 0.1, 0.25, 0.5, or 1.0
      part2Score += earnedQ;
    } else if (q.questionType === 'SHORT_ANSWER') {
      part3Total++;
      maxQ = 0.5;
      earnedQ = res.isFullyCorrect ? 0.5 : 0;
      part3Score += earnedQ;
      if (res.isFullyCorrect) part3Correct++;
    } else {
      maxQ = 1.0;
      earnedQ = res.earnedPoints;
    }

    rawMaxPoints += maxQ;

    const maDangKey = q.maDang || `${q.subjectId.toUpperCase()}.CH${q.chapterNumber}`;
    const existing = diagMap.get(maDangKey) || {
      maDang: maDangKey,
      baiHoc: q.baiHoc || `Chương ${q.chapterNumber}`,
      tenDang: q.topicName,
      wrongOrPartialCount: 0,
      totalCount: 0,
      earnedPoints: 0,
      maxPoints: 0,
    };

    existing.totalCount += 1;
    if (!res.isFullyCorrect) existing.wrongOrPartialCount += 1;
    existing.earnedPoints = Number((existing.earnedPoints + earnedQ).toFixed(2));
    existing.maxPoints = Number((existing.maxPoints + maxQ).toFixed(2));
    diagMap.set(maDangKey, existing);
  }

  const rawTotalPoints = Number((part1Score + part2Score + part3Score).toFixed(2));
  const scoreScale10 =
    rawMaxPoints > 0
      ? Math.min(10, Number(((rawTotalPoints / rawMaxPoints) * 10).toFixed(2)))
      : 0;

  const maDangDiagnostics: MaDangGapDiagnosis[] = Array.from(diagMap.values())
    .map((d) => ({
      ...d,
      accuracyPercent:
        d.maxPoints > 0 ? Math.round((d.earnedPoints / d.maxPoints) * 100) : 0,
    }))
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent || b.wrongOrPartialCount - a.wrongOrPartialCount);

  return {
    scoreScale10,
    rawTotalPoints,
    rawMaxPoints: Number(rawMaxPoints.toFixed(2)),
    part1Score: Number(part1Score.toFixed(2)),
    part1Correct,
    part1Total,
    part2Score: Number(part2Score.toFixed(2)),
    part2Total,
    part3Score: Number(part3Score.toFixed(2)),
    part3Correct,
    part3Total,
    maDangDiagnostics,
  };
}
