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

type NumericRuleSpec = {
  varName: string;
  allowedValues?: number[];
  min?: number;
  max?: number;
  step?: number;
  excludeValues?: number[];
  mustBeInteger?: boolean;
};

type McSpec = {
  id: string;
  maDang: string;
  baiHoc: string;
  topicName: string;
  chapterNumber: number;
  difficultyTier: 1 | 2 | 3 | 4;
  contentTemplate: string;
  numericRules: NumericRuleSpec[];
  answerFormula: string;
  explanationTemplate: string;
  explanationLatexTemplate?: string;
};

type TfSpec = {
  id: string;
  maDang: string;
  baiHoc: string;
  topicName: string;
  chapterNumber: number;
  difficultyTier: 1 | 2 | 3 | 4;
  contentTemplate: string;
  numericRules: NumericRuleSpec[];
  statementsRules: NonNullable<Question['statementsRules']>;
  explanationTemplate: string;
};

type SaSpec = McSpec;

function buildSupplementalMathPool(grade: 10 | 11 | 12): Question[] {
  const subjectId = `math${grade}`;
  const makeMc = (s: McSpec): Question => ({
    id: s.id,
    subjectId,
    grade,
    chapterNumber: s.chapterNumber,
    topicName: s.topicName,
    maDang: s.maDang,
    baiHoc: s.baiHoc,
    examSection: 'PHAN_I',
    questionType: 'MULTIPLE_CHOICE',
    difficultyTier: s.difficultyTier,
    estimatedSeconds: 50,
    textbookSet: 'KNTT',
    isParameterized: true,
    contentTemplate: s.contentTemplate,
    numericRules: s.numericRules,
    answerFormula: s.answerFormula,
    explanationText: s.explanationTemplate,
    explanationTemplate: s.explanationTemplate,
    explanationLatexTemplate: s.explanationLatexTemplate,
    isVerified: true,
  });

  const makeTf = (s: TfSpec): Question => ({
    id: s.id,
    subjectId,
    grade,
    chapterNumber: s.chapterNumber,
    topicName: s.topicName,
    maDang: s.maDang,
    baiHoc: s.baiHoc,
    examSection: 'PHAN_II',
    questionType: 'TRUE_FALSE_CLUSTER',
    difficultyTier: s.difficultyTier,
    estimatedSeconds: 140,
    textbookSet: 'KNTT',
    isParameterized: true,
    contentTemplate: s.contentTemplate,
    numericRules: s.numericRules,
    statementsRules: s.statementsRules,
    explanationText: s.explanationTemplate,
    explanationTemplate: s.explanationTemplate,
    isVerified: true,
  });

  const makeSa = (s: SaSpec): Question => ({
    id: s.id,
    subjectId,
    grade,
    chapterNumber: s.chapterNumber,
    topicName: s.topicName,
    maDang: s.maDang,
    baiHoc: s.baiHoc,
    examSection: 'PHAN_III',
    questionType: 'SHORT_ANSWER',
    difficultyTier: s.difficultyTier,
    estimatedSeconds: 120,
    textbookSet: 'KNTT',
    isParameterized: true,
    contentTemplate: s.contentTemplate,
    numericRules: s.numericRules,
    answerFormula: s.answerFormula,
    shortAnswerTolerance: 0.01,
    explanationText: s.explanationTemplate,
    explanationTemplate: s.explanationTemplate,
    explanationLatexTemplate: s.explanationLatexTemplate,
    isVerified: true,
  });

  if (grade === 10) {
    const mc: McSpec[] = [
      {
        id: 'noc_gen_m10_mc_01', maDang: 'K68-HS-01', baiHoc: 'Hàm số bậc hai', topicName: 'Đỉnh Parabol', chapterNumber: 6, difficultyTier: 1,
        contentTemplate: 'Hoành độ đỉnh của parabol $(P): y = {{a}}x^2 - {{b}}x + {{c}}$ bằng bao nhiêu?',
        numericRules: [
          { varName: 'a', allowedValues: [1, 2] },
          { varName: 'b', allowedValues: [4, 8, 12, 16] },
          { varName: 'c', allowedValues: [1, 3, 5, 7] },
        ],
        answerFormula: 'b / (2 * a)',
        explanationTemplate: 'Hoành độ đỉnh $x_I = \\frac{{{b}}}{2\\cdot {{a}}}$.',
      },
      {
        id: 'noc_gen_m10_mc_02', maDang: 'K68-HS-02', baiHoc: 'Hàm số bậc nhất', topicName: 'Giá trị hàm số', chapterNumber: 6, difficultyTier: 1,
        contentTemplate: 'Cho hàm số $f(x) = {{a}}x + {{b}}$. Giá trị $f({{x0}})$ bằng:',
        numericRules: [
          { varName: 'a', min: 2, max: 7, mustBeInteger: true },
          { varName: 'b', min: 1, max: 9, mustBeInteger: true },
          { varName: 'x0', min: 2, max: 6, mustBeInteger: true },
        ],
        answerFormula: 'a * x0 + b',
        explanationTemplate: 'Thay $x = {{x0}}$: $f({{x0}}) = {{a}} \\cdot {{x0}} + {{b}}$.',
      },
      {
        id: 'noc_gen_m10_mc_03', maDang: 'K68-HS-03', baiHoc: 'Hàm số bậc hai', topicName: 'Tung độ điểm trên Parabol', chapterNumber: 6, difficultyTier: 2,
        contentTemplate: 'Cho hàm số $f(x) = {{a}}x^2 + {{b}}x - {{c}}$. Giá trị $f({{x0}})$ bằng:',
        numericRules: [
          { varName: 'a', allowedValues: [1, 2, 3] },
          { varName: 'b', allowedValues: [2, 3, 4, 5] },
          { varName: 'c', allowedValues: [1, 2, 3] },
          { varName: 'x0', allowedValues: [2, 3, 4] },
        ],
        answerFormula: 'a * x0 * x0 + b * x0 - c',
        explanationTemplate: 'Tính trực tiếp $f({{x0}}) = {{a}}\\cdot {{x0}}^2 + {{b}}\\cdot {{x0}} - {{c}}$.',
      },
      {
        id: 'noc_gen_m10_mc_04', maDang: 'K68-HTL-02', baiHoc: 'Diện tích tam giác', topicName: 'Hệ thức lượng trong tam giác', chapterNumber: 3, difficultyTier: 1,
        contentTemplate: 'Tam giác $ABC$ có cạnh đáy $BC = {{a}}\\text{ cm}$ và đường cao $AH = {{h}}\\text{ cm}$. Diện tích tam giác $ABC$ (tính theo $\\text{cm}^2$) bằng:',
        numericRules: [
          { varName: 'a', allowedValues: [4, 6, 8, 10, 12] },
          { varName: 'h', allowedValues: [3, 5, 7, 9] },
        ],
        answerFormula: '0.5 * a * h',
        explanationTemplate: 'Diện tích $S = \\frac{1}{2} \\cdot {{a}} \\cdot {{h}}$.',
      },
      {
        id: 'noc_gen_m10_mc_05', maDang: 'K68-OXY-02', baiHoc: 'Tích vô hướng', topicName: 'Vectơ trong mặt phẳng', chapterNumber: 7, difficultyTier: 2,
        contentTemplate: 'Trong mặt phẳng $Oxy$, cho $\\vec{u} = ({{x1}}; {{y1}})$ và $\\vec{v} = ({{x2}}; {{y2}})$. Tích vô hướng $\\vec{u} \\cdot \\vec{v}$ bằng:',
        numericRules: [
          { varName: 'x1', min: 1, max: 6, mustBeInteger: true },
          { varName: 'y1', min: 1, max: 6, mustBeInteger: true },
          { varName: 'x2', min: 2, max: 7, mustBeInteger: true },
          { varName: 'y2', min: 1, max: 5, mustBeInteger: true },
        ],
        answerFormula: 'x1 * x2 + y1 * y2',
        explanationTemplate: '$\\vec{u} \\cdot \\vec{v} = {{x1}}\\cdot {{x2}} + {{y1}}\\cdot {{y2}}$.',
      },
      {
        id: 'noc_gen_m10_mc_06', maDang: 'K68-OXY-03', baiHoc: 'Độ dài vectơ', topicName: 'Tọa độ vectơ', chapterNumber: 7, difficultyTier: 1,
        contentTemplate: 'Trong mặt phẳng $Oxy$, cho vectơ $\\vec{u} = ({{x}}; {{y}})$. Giá trị bình phương độ dài $|\\vec{u}|^2$ bằng:',
        numericRules: [
          { varName: 'x', min: 2, max: 9, mustBeInteger: true },
          { varName: 'y', min: 2, max: 9, mustBeInteger: true },
        ],
        answerFormula: 'x * x + y * y',
        explanationTemplate: '$|\\vec{u}|^2 = {{x}}^2 + {{y}}^2$.',
      },
      {
        id: 'noc_gen_m10_mc_07', maDang: 'K68-PT-01', baiHoc: 'Phương trình bậc hai', topicName: 'Hệ thức Vi-ét', chapterNumber: 6, difficultyTier: 2,
        contentTemplate: 'Phương trình $x^2 - {{s}}x + {{p}} = 0$ có hai nghiệm $x_1, x_2$. Tổng $x_1 + x_2$ bằng:',
        numericRules: [
          { varName: 's', min: 8, max: 18, mustBeInteger: true },
          { varName: 'p', min: 2, max: 12, mustBeInteger: true },
        ],
        answerFormula: 's',
        explanationTemplate: 'Vì $\\Delta = {{s}}^2 - 4\\cdot {{p}} > 0$, theo Vi-ét có $x_1 + x_2 = {{s}}$.',
      },
      {
        id: 'noc_gen_m10_mc_08', maDang: 'K68-PT-02', baiHoc: 'Phương trình bậc hai', topicName: 'Tích hai nghiệm', chapterNumber: 6, difficultyTier: 2,
        contentTemplate: 'Phương trình $x^2 - {{s}}x + {{p}} = 0$ có hai nghiệm $x_1, x_2$. Tích $x_1 \\cdot x_2$ bằng:',
        numericRules: [
          { varName: 's', min: 9, max: 17, mustBeInteger: true },
          { varName: 'p', min: 3, max: 15, mustBeInteger: true },
        ],
        answerFormula: 'p',
        explanationTemplate: 'Theo hệ thức Vi-ét, $x_1 x_2 = \\frac{c}{a} = {{p}}$.',
      },
      {
        id: 'noc_gen_m10_mc_09', maDang: 'K68-OXY-04', baiHoc: 'Khoảng cách hai điểm', topicName: 'Tọa độ trong mặt phẳng', chapterNumber: 7, difficultyTier: 2,
        contentTemplate: 'Trong mặt phẳng $Oxy$, cho $A({{x1}}; {{y1}})$ và $B({{x2}}; {{y2}})$. Bình phương độ dài đoạn $AB^2$ bằng:',
        numericRules: [
          { varName: 'x1', min: 1, max: 4, mustBeInteger: true },
          { varName: 'y1', min: 1, max: 4, mustBeInteger: true },
          { varName: 'x2', min: 5, max: 9, mustBeInteger: true },
          { varName: 'y2', min: 5, max: 9, mustBeInteger: true },
        ],
        answerFormula: '(x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)',
        explanationTemplate: '$AB^2 = ({{x2}} - {{x1}})^2 + ({{y2}} - {{y1}})^2$.',
      },
      {
        id: 'noc_gen_m10_mc_10', maDang: 'K68-HTL-03', baiHoc: 'Chu vi tam giác', topicName: 'Hệ thức lượng', chapterNumber: 3, difficultyTier: 1,
        contentTemplate: 'Tam giác $ABC$ có độ dài ba cạnh lần lượt là $a = {{a}}$, $b = {{b}}$, $c = {{c}}$. Nửa chu vi $p$ của tam giác bằng:',
        numericRules: [
          { varName: 'a', allowedValues: [6, 8, 10] },
          { varName: 'b', allowedValues: [6, 8, 10] },
          { varName: 'c', allowedValues: [4, 6, 8] },
        ],
        answerFormula: '(a + b + c) / 2',
        explanationTemplate: 'Nửa chu vi $p = \\frac{{{a}} + {{b}} + {{c}}}{2}$.',
      },
      {
        id: 'noc_gen_m10_mc_11', maDang: 'K68-TK-01', baiHoc: 'Số trung bình cộng', topicName: 'Thống kê lớp 10', chapterNumber: 5, difficultyTier: 1,
        contentTemplate: 'Cho mẫu số liệu gồm 3 giá trị: ${{a}}$, ${{b}}$, ${{c}}$. Số trung bình cộng của mẫu số liệu trên bằng:',
        numericRules: [
          { varName: 'a', allowedValues: [3, 6, 9] },
          { varName: 'b', allowedValues: [6, 9, 12] },
          { varName: 'c', allowedValues: [9, 12, 15] },
        ],
        answerFormula: '(a + b + c) / 3',
        explanationTemplate: 'Số trung bình $\\bar{x} = \\frac{{{a}} + {{b}} + {{c}}}{3}$.',
      },
      {
        id: 'noc_gen_m10_mc_12', maDang: 'K68-DS-01', baiHoc: 'Quy tắc đếm', topicName: 'Đại số tổ hợp', chapterNumber: 8, difficultyTier: 2,
        contentTemplate: 'Từ ${{n}}$ chữ số khác 0 đôi một khác nhau, có thể lập được bao nhiêu số tự nhiên có $2$ chữ số (các chữ số có thể giống nhau)?',
        numericRules: [{ varName: 'n', min: 4, max: 9, mustBeInteger: true }],
        answerFormula: 'n * n',
        explanationTemplate: 'Mỗi vị trí hàng chục và hàng đơn vị đều có ${{n}}$ cách chọn nên có ${{n}}^2$ số.',
      },
    ];

    const tf: TfSpec[] = [
      {
        id: 'noc_gen_m10_tf_01', maDang: 'K68-HS-TF01', baiHoc: 'Khảo sát Parabol', topicName: 'Hàm số bậc hai', chapterNumber: 6, difficultyTier: 2,
        contentTemplate: 'Cho hàm số bậc hai $(P): y = {{a}}x^2 + {{b}}x + {{c}}$. Xét tính đúng sai của các mệnh đề sau:',
        numericRules: [
          { varName: 'a', allowedValues: [1, 2, 3] },
          { varName: 'b', allowedValues: [2, 4, 6] },
          { varName: 'c', allowedValues: [-3, -1, 2, 5] },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Đồ thị $(P)$ có bề lõm quay lên trên.', conditionExpression: 'a > 0', explanationWhenTrue: 'Vì hệ số $a = {{a}} > 0$.', explanationWhenFalse: 'Vì hệ số $a < 0$.' },
          { id: 'b', statementTemplate: 'Phương trình ${{a}}x^2 + {{b}}x + {{c}} = 0$ có nghiệm thực.', conditionExpression: 'delta >= 0', explanationWhenTrue: 'Vì $\\Delta = b^2 - 4ac \\ge 0$.', explanationWhenFalse: 'Vì $\\Delta = b^2 - 4ac < 0$.' },
          { id: 'c', statementTemplate: 'Hoành độ đỉnh của $(P)$ mang giá trị âm.', conditionExpression: 'x_dinh < 0', explanationWhenTrue: 'Vì $x_I = -\\frac{b}{2a} < 0$.', explanationWhenFalse: 'Vì $x_I \\ge 0$.' },
          { id: 'd', statementTemplate: 'Đồ thị $(P)$ cắt trục tung tại điểm có tung độ dương.', conditionExpression: 'c > 0', explanationWhenTrue: 'Giao với $Oy$ có tung độ $c = {{c}} > 0$.', explanationWhenFalse: 'Tung độ giao điểm $c = {{c}} \\le 0$.' },
        ],
        explanationTemplate: 'Kiểm tra dấu của hệ số $a, c$, biệt thức $\\Delta = b^2 - 4ac$ và hoành độ đỉnh $x_I = -\\frac{b}{2a}$.',
      },
      {
        id: 'noc_gen_m10_tf_02', maDang: 'K68-OXY-TF01', baiHoc: 'Vectơ và Tích vô hướng', topicName: 'Tọa độ trong mặt phẳng', chapterNumber: 7, difficultyTier: 3,
        contentTemplate: 'Trong mặt phẳng $Oxy$, cho $\\vec{u} = ({{x1}}; {{y1}})$ và $\\vec{v} = ({{x2}}; {{y2}})$. Xét tính đúng sai của các mệnh đề sau:',
        numericRules: [
          { varName: 'x1', min: 1, max: 4, mustBeInteger: true },
          { varName: 'y1', min: 1, max: 4, mustBeInteger: true },
          { varName: 'x2', min: 1, max: 4, mustBeInteger: true },
          { varName: 'y2', min: 1, max: 4, mustBeInteger: true },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Tích vô hướng $\\vec{u} \\cdot \\vec{v}$ lớn hơn $8$.', conditionExpression: 'x1 * x2 + y1 * y2 > 8', explanationWhenTrue: 'Tích vô hướng lớn hơn 8.', explanationWhenFalse: 'Tích vô hướng không vượt quá 8.' },
          { id: 'b', statementTemplate: 'Hai vectơ $\\vec{u}$ và $\\vec{v}$ cùng phương.', conditionExpression: 'x1 * y2 === x2 * y1', explanationWhenTrue: 'Vì $x_1 y_2 = x_2 y_1$.', explanationWhenFalse: 'Vì $x_1 y_2 \\neq x_2 y_1$.' },
          { id: 'c', statementTemplate: 'Tổng hoành độ của $\\vec{u} + \\vec{v}$ lớn hơn hoặc bằng $5$.', conditionExpression: 'x1 + x2 >= 5', explanationWhenTrue: '$x_1 + x_2 \\ge 5$.', explanationWhenFalse: '$x_1 + x_2 < 5$.' },
          { id: 'd', statementTemplate: 'Độ dài $|\\vec{u}|$ lớn hơn $3$.', conditionExpression: 'x1 * x1 + y1 * y1 > 9', explanationWhenTrue: '$x_1^2 + y_1^2 > 9$.', explanationWhenFalse: '$x_1^2 + y_1^2 \\le 9$.' },
        ],
        explanationTemplate: 'Áp dụng công thức tọa độ tổng hai vectơ, điều kiện cùng phương $x_1 y_2 = x_2 y_1$ và tích vô hướng.',
      },
      {
        id: 'noc_gen_m10_tf_03', maDang: 'K68-DT-TF01', baiHoc: 'Phương trình đường tròn', topicName: 'Hình học giải tích Oxy', chapterNumber: 7, difficultyTier: 3,
        contentTemplate: 'Trong mặt phẳng $Oxy$, cho đường tròn $(C): (x - {{a}})^2 + (y - {{b}})^2 = {{r}}^2$. Xét các mệnh đề:',
        numericRules: [
          { varName: 'a', allowedValues: [1, 2, 3, 4] },
          { varName: 'b', allowedValues: [-2, -1, 1, 2] },
          { varName: 'r', allowedValues: [3, 4, 5] },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Tâm $I$ của đường tròn $(C)$ có hoành độ dương.', conditionExpression: 'a > 0', explanationWhenTrue: 'Hoành độ tâm là ${{a}} > 0$.', explanationWhenFalse: 'Hoành độ tâm không dương.' },
          { id: 'b', statementTemplate: 'Tâm $I$ nằm ở góc phần tư thứ I.', conditionExpression: 'a > 0 && b > 0', explanationWhenTrue: 'Cả $a, b$ đều dương.', explanationWhenFalse: 'Vì tung độ $b = {{b}} < 0$.' },
          { id: 'c', statementTemplate: 'Đường kính của $(C)$ lớn hơn hoặc bằng $8$.', conditionExpression: '2 * r >= 8', explanationWhenTrue: '$2R = 2\\cdot {{r}} \\ge 8$.', explanationWhenFalse: '$2R = 2\\cdot {{r}} < 8$.' },
          { id: 'd', statementTemplate: 'Gốc tọa độ $O(0; 0)$ nằm bên trong đường tròn $(C)$.', conditionExpression: 'a * a + b * b < r * r', explanationWhenTrue: '$OI^2 = a^2 + b^2 < R^2$.', explanationWhenFalse: '$OI^2 \\ge R^2$.' },
        ],
        explanationTemplate: 'Đường tròn $(x-a)^2 + (y-b)^2 = R^2$ có tâm $I(a; b)$ và bán kính $R$.',
      },
      {
        id: 'noc_gen_m10_tf_04', maDang: 'K68-TH-TF02', baiHoc: 'Tập hợp số thực', topicName: 'Mệnh đề và Tập hợp', chapterNumber: 1, difficultyTier: 2,
        contentTemplate: 'Cho hai khoảng số thực $A = ({{m}}; {{n}})$ và $B = [3; 8]$. Xét các khẳng định sau:',
        numericRules: [
          { varName: 'm', allowedValues: [1, 2, 3, 4] },
          { varName: 'n', allowedValues: [5, 6, 7, 9] },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Tập hợp $A$ là một khoảng khác rỗng.', conditionExpression: 'm < n', explanationWhenTrue: 'Vì ${{m}} < {{n}}$.', explanationWhenFalse: 'Khoảng rỗng.' },
          { id: 'b', statementTemplate: 'Số nguyên $4$ thuộc tập hợp $A$.', conditionExpression: 'm < 4 && 4 < n', explanationWhenTrue: '${{m}} < 4 < {{n}}$.', explanationWhenFalse: '$4$ không nằm giữa ${{m}}$ và ${{n}}$.' },
          { id: 'c', statementTemplate: 'Tập $A$ là tập con của $B$.', conditionExpression: 'm >= 3 && n <= 8', explanationWhenTrue: '$({{m}}; {{n}}) \\subset [3; 8]$.', explanationWhenFalse: 'Tồn tại phần tử của $A$ ngoài $B$.' },
          { id: 'd', statementTemplate: 'Độ dài khoảng $A$ lớn hơn $3$.', conditionExpression: 'n - m > 3', explanationWhenTrue: '${{n}} - {{m}} > 3$.', explanationWhenFalse: '${{n}} - {{m}} \\le 3$.' },
        ],
        explanationTemplate: 'Biểu diễn khoảng $({{m}}; {{n}})$ và đoạn $[3; 8]$ trên trục số để đối chiếu.',
      },
    ];

    const sa: SaSpec[] = [
      {
        id: 'noc_gen_m10_sa_01', maDang: 'K68-HTL-SA02', baiHoc: 'Định lí Côsin', topicName: 'Hệ thức lượng trong tam giác', chapterNumber: 3, difficultyTier: 3,
        contentTemplate: 'Tam giác $ABC$ có $AB = {{a}}$, $AC = {{b}}$ và $\\widehat{A} = 60^\\circ$. Tính bình phương độ dài cạnh $BC^2$.',
        numericRules: [
          { varName: 'a', min: 3, max: 8, mustBeInteger: true },
          { varName: 'b', min: 4, max: 9, mustBeInteger: true },
        ],
        answerFormula: 'a * a + b * b - a * b',
        explanationTemplate: '$BC^2 = a^2 + b^2 - 2ab\\cos 60^\\circ = {{a}}^2 + {{b}}^2 - {{a}}\\cdot {{b}}$.',
      },
      {
        id: 'noc_gen_m10_sa_02', maDang: 'K68-OXY-SA01', baiHoc: 'Tích vô hướng', topicName: 'Tọa độ vectơ', chapterNumber: 7, difficultyTier: 2,
        contentTemplate: 'Trong mặt phẳng $Oxy$, tính tích vô hướng $\\vec{u}\\cdot\\vec{v}$ với $\\vec{u} = ({{x1}}; {{y1}})$ và $\\vec{v} = ({{x2}}; {{y2}})$.',
        numericRules: [
          { varName: 'x1', min: 1, max: 6, mustBeInteger: true },
          { varName: 'y1', min: 2, max: 6, mustBeInteger: true },
          { varName: 'x2', min: 2, max: 7, mustBeInteger: true },
          { varName: 'y2', min: 1, max: 5, mustBeInteger: true },
        ],
        answerFormula: 'x1 * x2 + y1 * y2',
        explanationTemplate: '$\\vec{u}\\cdot\\vec{v} = {{x1}}\\cdot {{x2}} + {{y1}}\\cdot {{y2}}$.',
      },
      {
        id: 'noc_gen_m10_sa_03', maDang: 'K68-HS-SA01', baiHoc: 'Trục đối xứng Parabol', topicName: 'Hàm số bậc hai', chapterNumber: 6, difficultyTier: 2,
        contentTemplate: 'Cho parabol $y = {{a}}x^2 - {{b}}x + {{c}}$ có trục đối xứng $x = x_I$. Tính giá trị $2x_I$.',
        numericRules: [
          { varName: 'a', allowedValues: [1, 2] },
          { varName: 'b', allowedValues: [4, 6, 8, 10, 12] },
          { varName: 'c', allowedValues: [1, 3, 5] },
        ],
        answerFormula: 'b / a',
        explanationTemplate: 'Vì $x_I = \\frac{{{b}}}{2\\cdot {{a}}}$, suy ra $2x_I = \\frac{{{b}}}{{{a}}}$.',
      },
      {
        id: 'noc_gen_m10_sa_04', maDang: 'K68-DT-SA01', baiHoc: 'Khoảng cách từ điểm đến đường thẳng', topicName: 'Phương pháp tọa độ Oxy', chapterNumber: 7, difficultyTier: 3,
        contentTemplate: 'Tính khoảng cách từ điểm $M({{x0}}; {{y0}})$ đến đường thẳng $\\Delta: 3x + 4y + {{c}} = 0$ (làm tròn đến hàng phần mười nếu cần).',
        numericRules: [
          { varName: 'x0', min: 1, max: 5, mustBeInteger: true },
          { varName: 'y0', min: 1, max: 5, mustBeInteger: true },
          { varName: 'c', min: 1, max: 8, mustBeInteger: true },
        ],
        answerFormula: 'abs(3 * x0 + 4 * y0 + c) / 5',
        explanationTemplate: '$d(M, \\Delta) = \\frac{|3\\cdot {{x0}} + 4\\cdot {{y0}} + {{c}}|}{\\sqrt{3^2+4^2}} = \\frac{|3\\cdot {{x0}} + 4\\cdot {{y0}} + {{c}}|}{5}$.',
      },
      {
        id: 'noc_gen_m10_sa_05', maDang: 'K68-TH-SA01', baiHoc: 'Tổ hợp chập 2', topicName: 'Đại số tổ hợp', chapterNumber: 8, difficultyTier: 2,
        contentTemplate: 'Một tổ học sinh có ${{n}}$ bạn. Hỏi có bao nhiêu cách chọn ra $2$ bạn để trực nhật?',
        numericRules: [{ varName: 'n', min: 5, max: 12, mustBeInteger: true }],
        answerFormula: 'n * (n - 1) / 2',
        explanationTemplate: 'Số cách chọn là $C^2_{{{n}}} = \\frac{{{n}}({{n}}-1)}{2}$.',
      },
      {
        id: 'noc_gen_m10_sa_06', maDang: 'K68-PT-SA01', baiHoc: 'Định lí Vi-ét', topicName: 'Phương trình bậc hai', chapterNumber: 6, difficultyTier: 3,
        contentTemplate: 'Cho hai số thực $x_1, x_2$ có tổng $x_1 + x_2 = {{s}}$ và tích $x_1 x_2 = {{p}}$. Tính giá trị biểu thức $P = x_1^2 + x_2^2$.',
        numericRules: [
          { varName: 's', min: 5, max: 11, mustBeInteger: true },
          { varName: 'p', min: 2, max: 6, mustBeInteger: true },
        ],
        answerFormula: 's * s - 2 * p',
        explanationTemplate: '$x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1 x_2 = {{s}}^2 - 2\\cdot {{p}}$.',
      },
    ];

    return [...mc.map(makeMc), ...tf.map(makeTf), ...sa.map(makeSa)];
  }

  if (grade === 11) {
    const mc: McSpec[] = [
      {
        id: 'noc_gen_m11_mc_01', maDang: '81V-CSC-02', baiHoc: 'Cấp số cộng', topicName: 'Dãy số & Cấp số', chapterNumber: 2, difficultyTier: 1,
        contentTemplate: 'Cho cấp số cộng $(u_n)$ có $u_1 = {{u1}}$ và công sai $d = {{d}}$. Giá trị của số hạng $u_{{{n}}}$ bằng:',
        numericRules: [
          { varName: 'u1', min: 2, max: 8, mustBeInteger: true },
          { varName: 'd', min: 2, max: 5, mustBeInteger: true },
          { varName: 'n', min: 5, max: 9, mustBeInteger: true },
        ],
        answerFormula: 'u1 + (n - 1) * d',
        explanationTemplate: '$u_n = u_1 + (n - 1)d = {{u1}} + ({{n}} - 1)\\cdot {{d}}$.',
      },
      {
        id: 'noc_gen_m11_mc_02', maDang: '81V-CSN-01', baiHoc: 'Cấp số nhân', topicName: 'Dãy số & Cấp số', chapterNumber: 2, difficultyTier: 1,
        contentTemplate: 'Cho cấp số nhân $(u_n)$ có $u_1 = {{u1}}$ và công bội $q = {{q}}$. Số hạng $u_3$ bằng:',
        numericRules: [
          { varName: 'u1', min: 2, max: 6, mustBeInteger: true },
          { varName: 'q', allowedValues: [2, 3, 4] },
        ],
        answerFormula: 'u1 * q * q',
        explanationTemplate: '$u_3 = u_1 \\cdot q^2 = {{u1}} \\cdot {{q}}^2$.',
      },
      {
        id: 'noc_gen_m11_mc_03', maDang: '81V-DH-02', baiHoc: 'Đạo hàm đa thức', topicName: 'Đạo hàm lớp 11', chapterNumber: 9, difficultyTier: 2,
        contentTemplate: 'Cho hàm số $y = {{a}}x^3 + {{b}}x$. Giá trị đạo hàm $y\'({{x0}})$ bằng:',
        numericRules: [
          { varName: 'a', min: 1, max: 3, mustBeInteger: true },
          { varName: 'b', min: 2, max: 7, mustBeInteger: true },
          { varName: 'x0', min: 1, max: 3, mustBeInteger: true },
        ],
        answerFormula: '3 * a * x0 * x0 + b',
        explanationTemplate: '$y\'(x) = 3\\cdot {{a}}x^2 + {{b}}$, suy ra $y\'({{x0}}) = 3\\cdot {{a}}\\cdot {{x0}}^2 + {{b}}$.',
      },
      {
        id: 'noc_gen_m11_mc_04', maDang: '81V-LG-02', baiHoc: 'Lôgarit', topicName: 'Hàm số mũ và Lôgarit', chapterNumber: 6, difficultyTier: 1,
        contentTemplate: 'Giá trị của biểu thức $A = \\log_2(2^{{{p}}}) + \\log_2(2^{{{q}}})$ bằng:',
        numericRules: [
          { varName: 'p', min: 2, max: 7, mustBeInteger: true },
          { varName: 'q', min: 3, max: 8, mustBeInteger: true },
        ],
        answerFormula: 'p + q',
        explanationTemplate: '$\\log_2(2^{{{p}}}) + \\log_2(2^{{{q}}}) = {{p}} + {{q}}$.',
      },
      {
        id: 'noc_gen_m11_mc_05', maDang: '81V-GH-02', baiHoc: 'Giới hạn hàm số', topicName: 'Giới hạn & Liên tục', chapterNumber: 5, difficultyTier: 1,
        contentTemplate: 'Giới hạn $\\lim_{x \\to {{x0}}} ({{a}}x^2 + {{b}}x - {{c}})$ bằng:',
        numericRules: [
          { varName: 'a', min: 1, max: 3, mustBeInteger: true },
          { varName: 'b', min: 2, max: 6, mustBeInteger: true },
          { varName: 'c', min: 1, max: 4, mustBeInteger: true },
          { varName: 'x0', min: 2, max: 4, mustBeInteger: true },
        ],
        answerFormula: 'a * x0 * x0 + b * x0 - c',
        explanationTemplate: 'Thay trực tiếp $x = {{x0}}$ vào đa thức liên tục.',
      },
      {
        id: 'noc_gen_m11_mc_06', maDang: '81V-CSC-03', baiHoc: 'Tổng n số hạng đầu CSC', topicName: 'Cấp số cộng', chapterNumber: 2, difficultyTier: 2,
        contentTemplate: 'Cho cấp số cộng $(u_n)$ có $u_1 = {{u1}}$, công sai $d = {{d}}$. Tổng $4$ số hạng đầu $S_4$ bằng:',
        numericRules: [
          { varName: 'u1', min: 1, max: 6, mustBeInteger: true },
          { varName: 'd', min: 2, max: 6, mustBeInteger: true },
        ],
        answerFormula: '2 * (2 * u1 + 3 * d)',
        explanationTemplate: '$S_4 = \\frac{4}{2}(2u_1 + 3d) = 2(2\\cdot {{u1}} + 3\\cdot {{d}})$.',
      },
      {
        id: 'noc_gen_m11_mc_07', maDang: '81V-MU-01', baiHoc: 'Lũy thừa với số mũ nguyên', topicName: 'Hàm số mũ và Lôgarit', chapterNumber: 6, difficultyTier: 1,
        contentTemplate: 'Giá trị của biểu thức $P = 2^{{{p}}} \\cdot 3^{{{q}}}$ bằng:',
        numericRules: [
          { varName: 'p', allowedValues: [1, 2, 3, 4] },
          { varName: 'q', allowedValues: [1, 2] },
        ],
        answerFormula: '(2 ** p) * (3 ** q)',
        explanationTemplate: 'Tính trực tiếp $2^{{{p}}} \\cdot 3^{{{q}}}$.',
      },
      {
        id: 'noc_gen_m11_mc_08', maDang: '81V-DH-03', baiHoc: 'Tiếp tuyến đồ thị', topicName: 'Đạo hàm lớp 11', chapterNumber: 9, difficultyTier: 2,
        contentTemplate: 'Hệ số góc tiếp tuyến của đồ thị hàm số $y = {{a}}x^2 + {{b}}x$ tại điểm có hoành độ $x_0 = {{x0}}$ bằng:',
        numericRules: [
          { varName: 'a', min: 1, max: 4, mustBeInteger: true },
          { varName: 'b', min: 1, max: 6, mustBeInteger: true },
          { varName: 'x0', min: 1, max: 4, mustBeInteger: true },
        ],
        answerFormula: '2 * a * x0 + b',
        explanationTemplate: 'Hệ số góc $k = y\'({{x0}}) = 2\\cdot {{a}}\\cdot {{x0}} + {{b}}$.',
      },
      {
        id: 'noc_gen_m11_mc_09', maDang: '81V-DH-04', baiHoc: 'Đạo hàm cấp hai', topicName: 'Đạo hàm lớp 11', chapterNumber: 9, difficultyTier: 2,
        contentTemplate: 'Cho hàm số $y = {{a}}x^3 + {{b}}x^2$. Giá trị đạo hàm cấp hai $y\'\'({{x0}})$ bằng:',
        numericRules: [
          { varName: 'a', min: 1, max: 3, mustBeInteger: true },
          { varName: 'b', min: 1, max: 5, mustBeInteger: true },
          { varName: 'x0', min: 1, max: 3, mustBeInteger: true },
        ],
        answerFormula: '6 * a * x0 + 2 * b',
        explanationTemplate: '$y\' = 3ax^2 + 2bx \\Rightarrow y\'\'(x) = 6ax + 2b$.',
      },
      {
        id: 'noc_gen_m11_mc_10', maDang: '81V-HKK-02', baiHoc: 'Thể tích khối lập phương', topicName: 'Quan hệ vuông góc', chapterNumber: 7, difficultyTier: 1,
        contentTemplate: 'Thể tích của khối lập phương có cạnh bằng ${{a}}$ là:',
        numericRules: [{ varName: 'a', min: 2, max: 7, mustBeInteger: true }],
        answerFormula: 'a * a * a',
        explanationTemplate: 'Thể tích khối lập phương $V = {{a}}^3$.',
      },
      {
        id: 'noc_gen_m11_mc_11', maDang: '81V-HKK-03', baiHoc: 'Thể tích khối hộp chữ nhật', topicName: 'Quan hệ vuông góc', chapterNumber: 7, difficultyTier: 1,
        contentTemplate: 'Khối hộp chữ nhật có ba kích thước lần lượt là ${{a}}$, ${{b}}$, ${{h}}$. Thể tích của khối hộp đó bằng:',
        numericRules: [
          { varName: 'a', min: 2, max: 5, mustBeInteger: true },
          { varName: 'b', min: 3, max: 6, mustBeInteger: true },
          { varName: 'h', min: 2, max: 5, mustBeInteger: true },
        ],
        answerFormula: 'a * b * h',
        explanationTemplate: '$V = {{a}} \\cdot {{b}} \\cdot {{h}}$.',
      },
      {
        id: 'noc_gen_m11_mc_12', maDang: '81V-XS-01', baiHoc: 'Quy tắc cộng xác suất', topicName: 'Xác suất lớp 11', chapterNumber: 8, difficultyTier: 2,
        contentTemplate: 'Hai biến cố $A$ và $B$ xung khắc có $P(A) = 0.{{p1}}$ và $P(B) = 0.{{p2}}$. Giá trị của $100 \\cdot P(A \\cup B)$ bằng:',
        numericRules: [
          { varName: 'p1', min: 15, max: 35, mustBeInteger: true },
          { varName: 'p2', min: 20, max: 45, mustBeInteger: true },
        ],
        answerFormula: 'p1 + p2',
        explanationTemplate: 'Vì $A, B$ xung khắc nên $P(A \\cup B) = P(A) + P(B)$.',
      },
    ];

    const tf: TfSpec[] = [
      {
        id: 'noc_gen_m11_tf_01', maDang: '81V-CSC-TF01', baiHoc: 'Cấp số cộng', topicName: 'Dãy số & Cấp số', chapterNumber: 2, difficultyTier: 2,
        contentTemplate: 'Cho cấp số cộng $(u_n)$ với $u_1 = {{u1}}$ và công sai $d = {{d}}$. Xét các mệnh đề:',
        numericRules: [
          { varName: 'u1', allowedValues: [2, 3, 5, 7] },
          { varName: 'd', allowedValues: [-2, 2, 3, 4] },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Dãy số $(u_n)$ là dãy số tăng.', conditionExpression: 'd > 0', explanationWhenTrue: 'Vì công sai $d = {{d}} > 0$.', explanationWhenFalse: 'Vì $d < 0$.' },
          { id: 'b', statementTemplate: 'Số hạng thứ hai $u_2$ lớn hơn $4$.', conditionExpression: 'u1 + d > 4', explanationWhenTrue: '$u_2 = {{u1}} + {{d}} > 4$.', explanationWhenFalse: '$u_2 \\le 4$.' },
          { id: 'c', statementTemplate: 'Số hạng thứ ba $u_3$ mang giá trị dương.', conditionExpression: 'u1 + 2 * d > 0', explanationWhenTrue: '$u_3 = u_1 + 2d > 0$.', explanationWhenFalse: '$u_3 \\le 0$.' },
          { id: 'd', statementTemplate: 'Tổng 3 số hạng đầu $S_3$ lớn hơn $15$.', conditionExpression: '3 * (u1 + d) > 15', explanationWhenTrue: '$S_3 = 3u_2 > 15$.', explanationWhenFalse: '$S_3 \\le 15$.' },
        ],
        explanationTemplate: 'Sử dụng công thức $u_n = u_1 + (n - 1)d$ và $S_3 = 3(u_1 + d)$.',
      },
      {
        id: 'noc_gen_m11_tf_02', maDang: '81V-LG-TF02', baiHoc: 'Hàm số mũ và Lôgarit', topicName: 'Lũy thừa & Lôgarit', chapterNumber: 6, difficultyTier: 2,
        contentTemplate: 'Xét hai số thực dương $a = {{a}}$ và $b = {{b}}$. Xét tính đúng sai của các mệnh đề sau:',
        numericRules: [
          { varName: 'a', allowedValues: [2, 3, 4, 5] },
          { varName: 'b', allowedValues: [2, 4, 8, 16] },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Hàm số $y = {{a}}^x$ đồng biến trên $\\mathbb{R}$.', conditionExpression: 'a > 1', explanationWhenTrue: 'Cơ số $a = {{a}} > 1$.', explanationWhenFalse: 'Cơ số $\\le 1$.' },
          { id: 'b', statementTemplate: 'Giá trị $a^2$ nhỏ hơn $b$.', conditionExpression: 'a * a < b', explanationWhenTrue: '${{a}}^2 < {{b}}$.', explanationWhenFalse: '${{a}}^2 \\ge {{b}}$.' },
          { id: 'c', statementTemplate: 'Giá trị $\\log_2({{b}})$ là một số nguyên lớn hơn $2$.', conditionExpression: 'b > 4', explanationWhenTrue: 'Vì ${{b}} > 4 = 2^2$.', explanationWhenFalse: 'Vì ${{b}} \\le 4$.' },
          { id: 'd', statementTemplate: 'Tổng $a + b$ lớn hơn $10$.', conditionExpression: 'a + b > 10', explanationWhenTrue: '${{a}} + {{b}} > 10$.', explanationWhenFalse: '${{a}} + {{b}} \\le 10$.' },
        ],
        explanationTemplate: 'So sánh cơ số $a > 1$ và lũy thừa của $2$.',
      },
      {
        id: 'noc_gen_m11_tf_03', maDang: '81V-DH-TF01', baiHoc: 'Đạo hàm hàm bậc ba', topicName: 'Đạo hàm', chapterNumber: 9, difficultyTier: 3,
        contentTemplate: 'Cho hàm số $y = {{a}}x^3 - {{b}}x + {{c}}$ ($a, b, c$ là các tham số thực). Xét tại $x = 1$:',
        numericRules: [
          { varName: 'a', allowedValues: [1, 2, 3] },
          { varName: 'b', allowedValues: [2, 4, 6, 9] },
          { varName: 'c', allowedValues: [-1, 1, 3] },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Giá trị $y\'(1)$ lớn hơn $0$.', conditionExpression: '3 * a - b > 0', explanationWhenTrue: '$y\'(1) = 3a - b > 0$.', explanationWhenFalse: '$y\'(1) = 3a - b \\le 0$.' },
          { id: 'b', statementTemplate: 'Đạo hàm cấp hai $y\'\'(1)$ bằng $6a$ và luôn dương.', conditionExpression: 'a > 0', explanationWhenTrue: '$y\'\'(1) = 6\\cdot {{a}} > 0$.', explanationWhenFalse: '$6a \\le 0$.' },
          { id: 'c', statementTemplate: 'Giá trị của hàm số tại $x = 0$ là số dương.', conditionExpression: 'c > 0', explanationWhenTrue: '$y(0) = {{c}} > 0$.', explanationWhenFalse: '$y(0) = {{c}} \\le 0$.' },
          { id: 'd', statementTemplate: 'Hàm số có $y\'(0) < -3$.', conditionExpression: '-b < -3', explanationWhenTrue: '$y\'(0) = -{{b}} < -3$.', explanationWhenFalse: '$y\'(0) = -{{b}} \\ge -3$.' },
        ],
        explanationTemplate: 'Tính $y\'(x) = 3ax^2 - b$ và $y\'\'(x) = 6ax$.',
      },
      {
        id: 'noc_gen_m11_tf_04', maDang: '81V-HKK-TF01', baiHoc: 'Thể tích khối chóp', topicName: 'Hình học không gian', chapterNumber: 7, difficultyTier: 3,
        contentTemplate: 'Cho khối chóp $S.ABC$ có diện tích đáy $B = {{B}}$ và chiều cao $h = {{h}}$. Xét các khẳng định:',
        numericRules: [
          { varName: 'B', allowedValues: [6, 9, 12, 15] },
          { varName: 'h', allowedValues: [3, 4, 6, 8] },
        ],
        statementsRules: [
          { id: 'a', statementTemplate: 'Thể tích khối chóp là $V = \\frac{1}{3} B \\cdot h > 15$.', conditionExpression: 'B * h > 45', explanationWhenTrue: '$V = \\frac{B\\cdot h}{3} > 15$.', explanationWhenFalse: '$V \\le 15$.' },
          { id: 'b', statementTemplate: 'Nếu tăng chiều cao gấp đôi, thể tích tăng thêm $V$.', conditionExpression: 'h > 0 && B > 0', explanationWhenTrue: 'Thể tích tỉ lệ thuận với chiều cao.', explanationWhenFalse: 'Không hợp lệ.' },
          { id: 'c', statementTemplate: 'Chiều cao $h$ nhỏ hơn diện tích đáy $B$.', conditionExpression: 'h < B', explanationWhenTrue: '${{h}} < {{B}}$.', explanationWhenFalse: '${{h}} \\ge {{B}}$.' },
          { id: 'd', statementTemplate: 'Thể tích khối lăng trụ có cùng đáy và chiều cao lớn hơn $50$.', conditionExpression: 'B * h > 50', explanationWhenTrue: '$V_{\\text{lt}} = B\\cdot h > 50$.', explanationWhenFalse: '$B\\cdot h \\le 50$.' },
        ],
        explanationTemplate: 'Thể tích khối chóp $V = \\frac{1}{3}Bh$, khối lăng trụ $V = Bh$.',
      },
    ];

    const sa: SaSpec[] = [
      {
        id: 'noc_gen_m11_sa_01', maDang: '81V-CSC-SA01', baiHoc: 'Cấp số cộng', topicName: 'Dãy số & Cấp số', chapterNumber: 2, difficultyTier: 2,
        contentTemplate: 'Cho cấp số cộng $(u_n)$ có $u_1 = {{u1}}$ và $u_2 = {{u2}}$. Tính $u_{{{n}}}$.',
        numericRules: [
          { varName: 'u1', min: 1, max: 5, mustBeInteger: true },
          { varName: 'u2', min: 6, max: 11, mustBeInteger: true },
          { varName: 'n', min: 5, max: 10, mustBeInteger: true },
        ],
        answerFormula: 'u1 + (n - 1) * (u2 - u1)',
        explanationTemplate: 'Công sai $d = {{u2}} - {{u1}}$, suy ra $u_{{{n}}} = {{u1}} + ({{n}} - 1)d$.',
      },
      {
        id: 'noc_gen_m11_sa_02', maDang: '81V-DH-SA02', baiHoc: 'Đạo hàm tại điểm', topicName: 'Đạo hàm lớp 11', chapterNumber: 9, difficultyTier: 2,
        contentTemplate: 'Cho hàm số $f(x) = {{a}}x^3 - {{b}}x^2 + {{c}}$. Tính $f\'({{x0}})$.',
        numericRules: [
          { varName: 'a', min: 1, max: 3, mustBeInteger: true },
          { varName: 'b', min: 1, max: 4, mustBeInteger: true },
          { varName: 'c', min: 1, max: 5, mustBeInteger: true },
          { varName: 'x0', min: 1, max: 4, mustBeInteger: true },
        ],
        answerFormula: '3 * a * x0 * x0 - 2 * b * x0',
        explanationTemplate: '$f\'(x) = 3\\cdot {{a}}x^2 - 2\\cdot {{b}}x$. Thay $x = {{x0}}$.',
      },
      {
        id: 'noc_gen_m11_sa_03', maDang: '81V-HKK-SA01', baiHoc: 'Thể tích khối chóp', topicName: 'Hình học không gian', chapterNumber: 7, difficultyTier: 3,
        contentTemplate: 'Khối chóp có diện tích đáy $B = {{B}}$ và chiều cao $h = {{h}}$. Tính thể tích $V$ của khối chóp đó.',
        numericRules: [
          { varName: 'B', allowedValues: [6, 9, 12, 15, 18] },
          { varName: 'h', min: 2, max: 8, mustBeInteger: true },
        ],
        answerFormula: '(B * h) / 3',
        explanationTemplate: '$V = \\frac{1}{3} B \\cdot h = \\frac{1}{3} \\cdot {{B}} \\cdot {{h}}$.',
      },
      {
        id: 'noc_gen_m11_sa_04', maDang: '81V-CSN-SA01', baiHoc: 'Cấp số nhân', topicName: 'Dãy số & Cấp số', chapterNumber: 2, difficultyTier: 2,
        contentTemplate: 'Cho cấp số nhân $(u_n)$ với $u_1 = {{u1}}$ và công bội $q = {{q}}$. Tính tổng $u_1 + u_2 + u_3$.',
        numericRules: [
          { varName: 'u1', min: 1, max: 5, mustBeInteger: true },
          { varName: 'q', allowedValues: [2, 3] },
        ],
        answerFormula: 'u1 * (1 + q + q * q)',
        explanationTemplate: '$u_1 + u_2 + u_3 = u_1(1 + q + q^2)$.',
      },
      {
        id: 'noc_gen_m11_sa_05', maDang: '81V-LG-SA01', baiHoc: 'Phương trình mũ cơ bản', topicName: 'Mũ và Lôgarit', chapterNumber: 6, difficultyTier: 2,
        contentTemplate: 'Nghiệm của phương trình $2^{x + {{k}}} = 2^{{{m}}}$ là bao nhiêu?',
        numericRules: [
          { varName: 'k', min: 1, max: 5, mustBeInteger: true },
          { varName: 'm', min: 6, max: 14, mustBeInteger: true },
        ],
        answerFormula: 'm - k',
        explanationTemplate: '$x + {{k}} = {{m}} \\Leftrightarrow x = {{m}} - {{k}}$.',
      },
      {
        id: 'noc_gen_m11_sa_06', maDang: '81V-XS-SA01', baiHoc: 'Xác suất độc lập', topicName: 'Xác suất lớp 11', chapterNumber: 8, difficultyTier: 3,
        contentTemplate: 'Cho hai biến cố độc lập $A, B$ có $P(A) = 0.{{p1}}$ và $P(B) = 0.{{p2}}$. Tính $100 \\cdot P(AB)$.',
        numericRules: [
          { varName: 'p1', allowedValues: [2, 4, 5, 6, 8] },
          { varName: 'p2', allowedValues: [3, 5, 6, 7] },
        ],
        answerFormula: 'p1 * p2',
        explanationTemplate: '$P(AB) = P(A)P(B) = 0.{{p1}} \\cdot 0.{{p2}}$, nhân với $100$ được ${{p1}}\\cdot {{p2}}$.',
      },
    ];

    return [...mc.map(makeMc), ...tf.map(makeTf), ...sa.map(makeSa)];
  }

  // Grade 12 (math12 · XFM)
  const mc: McSpec[] = [
    {
      id: 'noc_gen_m12_mc_01', maDang: 'XFM-KS-03', baiHoc: 'Đạo hàm và Cực trị', topicName: 'Ứng dụng đạo hàm', chapterNumber: 1, difficultyTier: 1,
      contentTemplate: 'Cho hàm số $y = {{a}}x^3 - {{b}}x^2 + {{c}}x$. Giá trị $y\'({{x0}})$ bằng:',
      numericRules: [
        { varName: 'a', min: 1, max: 3, mustBeInteger: true },
        { varName: 'b', min: 1, max: 3, mustBeInteger: true },
        { varName: 'c', min: 1, max: 5, mustBeInteger: true },
        { varName: 'x0', min: 1, max: 3, mustBeInteger: true },
      ],
      answerFormula: '3 * a * x0 * x0 - 2 * b * x0 + c',
      explanationTemplate: '$y\'(x) = 3{{a}}x^2 - 2{{b}}x + {{c}}$. Thay $x = {{x0}}$.',
    },
    {
      id: 'noc_gen_m12_mc_02', maDang: 'XFM-KS-04', baiHoc: 'Đường tiệm cận ngang', topicName: 'Đồ thị hàm phân thức', chapterNumber: 1, difficultyTier: 1,
      contentTemplate: 'Đường tiệm cận ngang của đồ thị hàm số $y = \\frac{{{a}}x + {{b}}}{{{c}}x + 1}$ là đường thẳng $y = y_0$. Giá trị $y_0$ bằng:',
      numericRules: [
        { varName: 'a', allowedValues: [2, 4, 6, 8] },
        { varName: 'b', min: 1, max: 7, mustBeInteger: true },
        { varName: 'c', allowedValues: [1, 2] },
      ],
      answerFormula: 'a / c',
      explanationTemplate: '$\\lim_{x \\to \\pm\\infty} y = \\frac{{{a}}}{{{c}}}$.',
    },
    {
      id: 'noc_gen_m12_mc_03', maDang: 'XFM-TP-02', baiHoc: 'Tính tích phân cơ bản', topicName: 'Nguyên hàm và Tích phân', chapterNumber: 4, difficultyTier: 2,
      contentTemplate: 'Giá trị của tích phân $I = \\int_0^{{{b}}} ({{a}}x + {{c}})\\,dx$ bằng:',
      numericRules: [
        { varName: 'a', allowedValues: [2, 4, 6] },
        { varName: 'b', allowedValues: [1, 2, 3] },
        { varName: 'c', allowedValues: [1, 2, 3, 4] },
      ],
      answerFormula: '(a * b * b) / 2 + c * b',
      explanationTemplate: '$I = \\left.(\\frac{{{a}}}{2}x^2 + {{c}}x)\\right|_0^{{{b}}}$.',
    },
    {
      id: 'noc_gen_m12_mc_04', maDang: 'XFM-TP-03', baiHoc: 'Tích phân hàm lũy thừa', topicName: 'Nguyên hàm và Tích phân', chapterNumber: 4, difficultyTier: 2,
      contentTemplate: 'Giá trị của tích phân $I = \\int_0^{{{b}}} 3\\cdot {{a}}x^2\\,dx$ bằng:',
      numericRules: [
        { varName: 'a', min: 1, max: 4, mustBeInteger: true },
        { varName: 'b', min: 1, max: 3, mustBeInteger: true },
      ],
      answerFormula: 'a * b * b * b',
      explanationTemplate: '$I = \\left.({{a}}x^3)\\right|_0^{{{b}}} = {{a}}\\cdot {{b}}^3$.',
    },
    {
      id: 'noc_gen_m12_mc_05', maDang: 'XFM-OXYZ-02', baiHoc: 'Tích vô hướng Oxyz', topicName: 'Vectơ trong không gian Oxyz', chapterNumber: 2, difficultyTier: 1,
      contentTemplate: 'Trong không gian $Oxyz$, cho $\\vec{u} = ({{x1}}; {{y1}}; {{z1}})$ và $\\vec{v} = ({{x2}}; {{y2}}; {{z2}})$. Tích vô hướng $\\vec{u}\\cdot\\vec{v}$ bằng:',
      numericRules: [
        { varName: 'x1', min: 1, max: 4, mustBeInteger: true },
        { varName: 'y1', min: 1, max: 4, mustBeInteger: true },
        { varName: 'z1', min: 1, max: 4, mustBeInteger: true },
        { varName: 'x2', min: 1, max: 4, mustBeInteger: true },
        { varName: 'y2', min: 1, max: 4, mustBeInteger: true },
        { varName: 'z2', min: 1, max: 4, mustBeInteger: true },
      ],
      answerFormula: 'x1 * x2 + y1 * y2 + z1 * z2',
      explanationTemplate: '$\\vec{u}\\cdot\\vec{v} = x_1x_2 + y_1y_2 + z_1z_2$.',
    },
    {
      id: 'noc_gen_m12_mc_06', maDang: 'XFM-OXYZ-03', baiHoc: 'Phương trình mặt cầu', topicName: 'Hệ tọa độ Oxyz', chapterNumber: 5, difficultyTier: 1,
      contentTemplate: 'Trong không gian $Oxyz$, mặt cầu $(S): (x - {{a}})^2 + (y - {{b}})^2 + (z - {{c}})^2 = {{r}}^2$ có đường kính bằng:',
      numericRules: [
        { varName: 'a', min: 1, max: 5, mustBeInteger: true },
        { varName: 'b', min: 1, max: 5, mustBeInteger: true },
        { varName: 'c', min: 1, max: 5, mustBeInteger: true },
        { varName: 'r', min: 2, max: 8, mustBeInteger: true },
      ],
      answerFormula: '2 * r',
      explanationTemplate: 'Bán kính $R = {{r}}$ nên đường kính bằng $2R = 2\\cdot {{r}}$.',
    },
    {
      id: 'noc_gen_m12_mc_07', maDang: 'XFM-OXYZ-04', baiHoc: 'Vectơ pháp tuyến mặt phẳng', topicName: 'Phương trình mặt phẳng', chapterNumber: 5, difficultyTier: 1,
      contentTemplate: 'Trong không gian $Oxyz$, mặt phẳng $(P): {{a}}x + {{b}}y + {{c}}z - {{d}} = 0$ có một vectơ pháp tuyến $\\vec{n} = (A; B; C)$. Tổng $A + B + C$ bằng:',
      numericRules: [
        { varName: 'a', min: 1, max: 5, mustBeInteger: true },
        { varName: 'b', min: 2, max: 6, mustBeInteger: true },
        { varName: 'c', min: 1, max: 5, mustBeInteger: true },
        { varName: 'd', min: 1, max: 9, mustBeInteger: true },
      ],
      answerFormula: 'a + b + c',
      explanationTemplate: 'Vectơ pháp tuyến là $\\vec{n} = ({{a}}; {{b}}; {{c}})$.',
    },
    {
      id: 'noc_gen_m12_mc_08', maDang: 'XFM-TK-01', baiHoc: 'Các số đặc trưng đo xu thế trung tâm', topicName: 'Thống kê lớp 12', chapterNumber: 3, difficultyTier: 1,
      contentTemplate: 'Xét mẫu số liệu gồm 3 số: ${{k}}$, ${{k}} + {{d}}$, ${{k}} + 2\\cdot {{d}}$. Số trung bình cộng của mẫu số liệu bằng:',
      numericRules: [
        { varName: 'k', min: 2, max: 9, mustBeInteger: true },
        { varName: 'd', min: 2, max: 6, mustBeInteger: true },
      ],
      answerFormula: 'k + d',
      explanationTemplate: 'Vì 3 số lập thành cấp số cộng nên số trung bình là số ở giữa: ${{k}} + {{d}}$.',
    },
    {
      id: 'noc_gen_m12_mc_09', maDang: 'XFM-KS-05', baiHoc: 'Tốc độ biến thiên', topicName: 'Ứng dụng đạo hàm', chapterNumber: 1, difficultyTier: 2,
      contentTemplate: 'Một chất điểm chuyển động có phương trình $s(t) = {{a}}t^2 + {{b}}t$. Vận tốc tức thời tại thời điểm $t = {{t0}}\\text{ s}$ bằng:',
      numericRules: [
        { varName: 'a', min: 1, max: 5, mustBeInteger: true },
        { varName: 'b', min: 2, max: 8, mustBeInteger: true },
        { varName: 't0', min: 1, max: 5, mustBeInteger: true },
      ],
      answerFormula: '2 * a * t0 + b',
      explanationTemplate: '$v(t) = s\'(t) = 2{{a}}t + {{b}}$. Thay $t = {{t0}}$.',
    },
    {
      id: 'noc_gen_m12_mc_10', maDang: 'XFM-TP-04', baiHoc: 'Nguyên hàm hàm đa thức', topicName: 'Nguyên hàm và Tích phân', chapterNumber: 4, difficultyTier: 2,
      contentTemplate: 'Cho $F(x)$ là một nguyên hàm của $f(x) = 4\\cdot {{a}}x^3$. Hiệu $F({{b}}) - F(0)$ bằng:',
      numericRules: [
        { varName: 'a', min: 1, max: 3, mustBeInteger: true },
        { varName: 'b', min: 1, max: 3, mustBeInteger: true },
      ],
      answerFormula: 'a * b * b * b * b',
      explanationTemplate: '$F(b) - F(0) = \\int_0^b 4{{a}}x^3\\,dx = {{a}}b^4$.',
    },
    {
      id: 'noc_gen_m12_mc_11', maDang: 'XFM-OXYZ-05', baiHoc: 'Tọa độ trung điểm Oxyz', topicName: 'Vectơ trong không gian Oxyz', chapterNumber: 2, difficultyTier: 1,
      contentTemplate: 'Trong $Oxyz$, cho $A({{x1}}; {{y1}}; {{z1}})$ và $B({{x2}}; {{y2}}; {{z2}})$. Tổng ba tọa độ $x_I + y_I + z_I$ của trung điểm $I$ đoạn $AB$ bằng:',
      numericRules: [
        { varName: 'x1', allowedValues: [2, 4, 6] },
        { varName: 'y1', allowedValues: [2, 4, 6] },
        { varName: 'z1', allowedValues: [2, 4, 6] },
        { varName: 'x2', allowedValues: [4, 6, 8] },
        { varName: 'y2', allowedValues: [4, 6, 8] },
        { varName: 'z2', allowedValues: [4, 6, 8] },
      ],
      answerFormula: '(x1 + x2 + y1 + y2 + z1 + z2) / 2',
      explanationTemplate: 'Tọa độ trung điểm $I = \\frac{A+B}{2}$, suy ra tổng tọa độ bằng nửa tổng 6 tọa độ.',
    },
    {
      id: 'noc_gen_m12_mc_12', maDang: 'XFM-OXYZ-06', baiHoc: 'Độ dài vectơ Oxyz', topicName: 'Vectơ trong không gian Oxyz', chapterNumber: 2, difficultyTier: 2,
      contentTemplate: 'Trong không gian $Oxyz$, cho $\\vec{u} = ({{a}}; {{b}}; {{c}})$. Bình phương độ dài $|\\vec{u}|^2$ bằng:',
      numericRules: [
        { varName: 'a', min: 1, max: 6, mustBeInteger: true },
        { varName: 'b', min: 1, max: 6, mustBeInteger: true },
        { varName: 'c', min: 1, max: 6, mustBeInteger: true },
      ],
      answerFormula: 'a * a + b * b + c * c',
      explanationTemplate: '$|\\vec{u}|^2 = {{a}}^2 + {{b}}^2 + {{c}}^2$.',
    },
  ];

  const tf: TfSpec[] = [
    {
      id: 'noc_gen_m12_tf_01', maDang: 'XFM-KS-TF01', baiHoc: 'Tính đơn điệu hàm bậc hai/ba', topicName: 'Ứng dụng đạo hàm', chapterNumber: 1, difficultyTier: 2,
      contentTemplate: 'Cho hàm số $y = {{a}}x^3 - 3{{b}}x^2 + {{c}}$. Xét các khẳng định sau:',
      numericRules: [
        { varName: 'a', allowedValues: [1, 2] },
        { varName: 'b', allowedValues: [1, 2, 3] },
        { varName: 'c', allowedValues: [-2, 1, 4] },
      ],
      statementsRules: [
        { id: 'a', statementTemplate: 'Hàm số có $y\'(0) = 0$.', conditionExpression: 'a > 0', explanationWhenTrue: '$y\'(x) = 3ax^2 - 6bx$ nên $y\'(0) = 0$.', explanationWhenFalse: 'Không hợp lệ.' },
        { id: 'b', statementTemplate: 'Điểm $x = 2$ có đạo hàm $y\'(2) > 0$.', conditionExpression: '12 * a - 12 * b > 0', explanationWhenTrue: '$y\'(2) = 12a - 12b > 0$.', explanationWhenFalse: '$y\'(2) = 12a - 12b \\le 0$.' },
        { id: 'c', statementTemplate: 'Đồ thị cắt trục tung tại điểm có tung độ dương.', conditionExpression: 'c > 0', explanationWhenTrue: '$y(0) = {{c}} > 0$.', explanationWhenFalse: '$y(0) = {{c}} \\le 0$.' },
        { id: 'd', statementTemplate: 'Tích $a \\cdot b \\ge 3$.', conditionExpression: 'a * b >= 3', explanationWhenTrue: '${{a}}\\cdot {{b}} \\ge 3$.', explanationWhenFalse: '${{a}}\\cdot {{b}} < 3$.' },
      ],
      explanationTemplate: 'Tính $y\'(x) = 3ax^2 - 6bx$ để xét cực trị và giá trị tại các điểm.',
    },
    {
      id: 'noc_gen_m12_tf_02', maDang: 'XFM-TP-TF02', baiHoc: 'Tích phân xác định', topicName: 'Nguyên hàm và Tích phân', chapterNumber: 4, difficultyTier: 3,
      contentTemplate: 'Xét tích phân $I = \\int_0^{{{k}}} (2{{a}}x + {{b}})\\,dx$. Xét tính đúng sai của các mệnh đề sau:',
      numericRules: [
        { varName: 'a', allowedValues: [1, 2, 3] },
        { varName: 'b', allowedValues: [1, 2, 4] },
        { varName: 'k', allowedValues: [1, 2, 3] },
      ],
      statementsRules: [
        { id: 'a', statementTemplate: 'Giá trị của $I$ lớn hơn $5$.', conditionExpression: 'a * k * k + b * k > 5', explanationWhenTrue: '$I = ak^2 + bk > 5$.', explanationWhenFalse: '$I \\le 5$.' },
        { id: 'b', statementTemplate: 'Hàm dưới dấu tích phân dương trên đoạn $[0; {{k}}]$.', conditionExpression: 'a > 0 && b > 0', explanationWhenTrue: 'Với $x \\ge 0$ thì $2ax + b > 0$.', explanationWhenFalse: 'Có điểm âm.' },
        { id: 'c', statementTemplate: 'Cận trên tích phân lớn hơn $1$.', conditionExpression: 'k > 1', explanationWhenTrue: '${{k}} > 1$.', explanationWhenFalse: '${{k}} \\le 1$.' },
        { id: 'd', statementTemplate: 'Giá trị $I$ là một số nguyên chẵn.', conditionExpression: '(a * k * k + b * k) % 2 === 0', explanationWhenTrue: 'Kết quả chia hết cho 2.', explanationWhenFalse: 'Kết quả là số lẻ.' },
      ],
      explanationTemplate: 'Ta có $I = \\left.(ax^2 + bx)\\right|_0^k = ak^2 + bk$.',
    },
    {
      id: 'noc_gen_m12_tf_03', maDang: 'XFM-OXYZ-TF01', baiHoc: 'Mặt phẳng và Mặt cầu Oxyz', topicName: 'Phương pháp tọa độ Oxyz', chapterNumber: 5, difficultyTier: 3,
      contentTemplate: 'Trong không gian $Oxyz$, cho điểm $M({{x0}}; {{y0}}; {{z0}})$ và mặt phẳng $(P): x + 2y + 2z - {{d}} = 0$. Xét các mệnh đề:',
      numericRules: [
        { varName: 'x0', allowedValues: [1, 2, 3] },
        { varName: 'y0', allowedValues: [1, 2, 3] },
        { varName: 'z0', allowedValues: [1, 2, 3] },
        { varName: 'd', allowedValues: [6, 9, 12] },
      ],
      statementsRules: [
        { id: 'a', statementTemplate: 'Vectơ $\\vec{n} = (1; 2; 2)$ là vectơ pháp tuyến của $(P)$ có độ dài bằng $3$.', conditionExpression: '1 + 4 + 4 === 9', explanationWhenTrue: '$|\\vec{n}| = \\sqrt{1^2+2^2+2^2} = 3$.', explanationWhenFalse: 'Độ dài khác 3.' },
        { id: 'b', statementTemplate: 'Khoảng cách từ $M$ đến $(P)$ lớn hơn $1$.', conditionExpression: 'abs(x0 + 2 * y0 + 2 * z0 - d) > 3', explanationWhenTrue: '$d(M, (P)) = \\frac{|x_0 + 2y_0 + 2z_0 - d|}{3} > 1$.', explanationWhenFalse: '$d(M, (P)) \\le 1$.' },
        { id: 'c', statementTemplate: 'Điểm $M$ thuộc mặt phẳng $(P)$.', conditionExpression: 'x0 + 2 * y0 + 2 * z0 === d', explanationWhenTrue: 'Tọa độ $M$ thỏa mãn phương trình $(P)$.', explanationWhenFalse: 'Tọa độ $M$ không thỏa mãn $(P)$.' },
        { id: 'd', statementTemplate: 'Khoảng cách từ gốc $O$ đến $(P)$ lớn hơn hoặc bằng $3$.', conditionExpression: 'd >= 9', explanationWhenTrue: '$d(O, (P)) = \\frac{{{d}}}{3} \\ge 3$.', explanationWhenFalse: '$d(O, (P)) < 3$.' },
      ],
      explanationTemplate: 'Áp dụng công thức khoảng cách $d(M, (P)) = \\frac{|x_0 + 2y_0 + 2z_0 - d|}{3}$.',
    },
    {
      id: 'noc_gen_m12_tf_04', maDang: 'XFM-TK-TF01', baiHoc: 'Xác suất và Thống kê 12', topicName: 'Xác suất có điều kiện', chapterNumber: 6, difficultyTier: 2,
      contentTemplate: 'Một hộp chứa ${{r}}$ bi đỏ và ${{b}}$ bi xanh. Lấy ngẫu nhiên liên tiếp không hoàn lại $2$ bi. Xét các mệnh đề:',
      numericRules: [
        { varName: 'r', allowedValues: [3, 4, 5, 6] },
        { varName: 'b', allowedValues: [4, 5, 6, 7] },
      ],
      statementsRules: [
        { id: 'a', statementTemplate: 'Tổng số bi trong hộp lớn hơn $9$.', conditionExpression: 'r + b > 9', explanationWhenTrue: 'Tổng số bi là ${{r}} + {{b}} > 9$.', explanationWhenFalse: 'Tổng số bi $\\le 9$.' },
        { id: 'b', statementTemplate: 'Số bi xanh nhiều hơn số bi đỏ.', conditionExpression: 'b > r', explanationWhenTrue: '${{b}} > {{r}}$.', explanationWhenFalse: '${{b}} \\le {{r}}$.' },
        { id: 'c', statementTemplate: 'Nếu viên thứ nhất lấy được bi đỏ, xác suất viên thứ hai là bi xanh lớn hơn $0.5$.', conditionExpression: 'b * 2 > (r + b - 1)', explanationWhenTrue: '$P(X_2 \\mid Đ_1) = \\frac{b}{r+b-1} > 0.5$.', explanationWhenFalse: '$P(X_2 \\mid Đ_1) \\le 0.5$.' },
        { id: 'd', statementTemplate: 'Số cách chọn $2$ bi bất kỳ lớn hơn $30$.', conditionExpression: '(r + b) * (r + b - 1) > 60', explanationWhenTrue: '$C^2_{r+b} > 30$.', explanationWhenFalse: '$C^2_{r+b} \\le 30$.' },
      ],
      explanationTemplate: 'Sử dụng quy tắc xác suất có điều kiện và tổ hợp $C^2_{r+b}$.',
    },
  ];

  const sa: SaSpec[] = [
    {
      id: 'noc_gen_m12_sa_01', maDang: 'XFM-TP-SA02', baiHoc: 'Tính tích phân', topicName: 'Nguyên hàm và Tích phân', chapterNumber: 4, difficultyTier: 2,
      contentTemplate: 'Tính giá trị tích phân $I = \\int_0^{{{b}}} ({{a}}x^2 + {{c}})\\,dx$ (viết dưới dạng số nguyên).',
      numericRules: [
        { varName: 'a', allowedValues: [3, 6, 9] },
        { varName: 'b', min: 1, max: 3, mustBeInteger: true },
        { varName: 'c', min: 1, max: 5, mustBeInteger: true },
      ],
      answerFormula: '(a * b * b * b) / 3 + c * b',
      explanationTemplate: '$I = \\left.(\\frac{{{a}}}{3}x^3 + {{c}}x)\\right|_0^{{{b}}}$.',
    },
    {
      id: 'noc_gen_m12_sa_02', maDang: 'XFM-OXYZ-SA01', baiHoc: 'Khoảng cách Oxyz', topicName: 'Phương pháp tọa độ Oxyz', chapterNumber: 5, difficultyTier: 3,
      contentTemplate: 'Trong $Oxyz$, tính khoảng cách từ $M({{x0}}; {{y0}}; {{z0}})$ đến mặt phẳng $(P): x + 2y + 2z + {{d}} = 0$ (viết kết quả làm tròn 2 chữ số thập phân nếu cần).',
      numericRules: [
        { varName: 'x0', min: 1, max: 5, mustBeInteger: true },
        { varName: 'y0', min: 1, max: 5, mustBeInteger: true },
        { varName: 'z0', min: 1, max: 5, mustBeInteger: true },
        { varName: 'd', min: 1, max: 6, mustBeInteger: true },
      ],
      answerFormula: 'abs(x0 + 2 * y0 + 2 * z0 + d) / 3',
      explanationTemplate: '$d(M, (P)) = \\frac{|{{x0}} + 2\\cdot {{y0}} + 2\\cdot {{z0}} + {{d}}|}{3}$.',
    },
    {
      id: 'noc_gen_m12_sa_03', maDang: 'XFM-KS-SA01', baiHoc: 'Giá trị cực đại/cực tiểu', topicName: 'Ứng dụng đạo hàm', chapterNumber: 1, difficultyTier: 3,
      contentTemplate: 'Hàm số $y = x^3 - 3\\cdot {{a}}x + {{b}}$ ($a > 0$) đạt cực tiểu tại $x_{CT}$. Tính giá trị $x_{CT}^2$.',
      numericRules: [
        { varName: 'a', allowedValues: [1, 4, 9] },
        { varName: 'b', min: 1, max: 8, mustBeInteger: true },
      ],
      answerFormula: 'a',
      explanationTemplate: '$y\' = 3x^2 - 3a = 0 \\Leftrightarrow x = \\pm\\sqrt{a}$; cực tiểu tại $x_{CT} = \\sqrt{a} \\Rightarrow x_{CT}^2 = {{a}}$.',
    },
    {
      id: 'noc_gen_m12_sa_04', maDang: 'XFM-OXYZ-SA02', baiHoc: 'Tích vô hướng Oxyz', topicName: 'Vectơ Oxyz', chapterNumber: 2, difficultyTier: 2,
      contentTemplate: 'Trong $Oxyz$, cho $\\vec{a} = ({{x1}}; {{y1}}; {{z1}})$ và $\\vec{b} = ({{x2}}; {{y2}}; {{z2}})$. Tính $\\vec{a}\\cdot\\vec{b}$.',
      numericRules: [
        { varName: 'x1', min: 1, max: 5, mustBeInteger: true },
        { varName: 'y1', min: 1, max: 5, mustBeInteger: true },
        { varName: 'z1', min: 1, max: 5, mustBeInteger: true },
        { varName: 'x2', min: 2, max: 6, mustBeInteger: true },
        { varName: 'y2', min: 1, max: 5, mustBeInteger: true },
        { varName: 'z2', min: 1, max: 5, mustBeInteger: true },
      ],
      answerFormula: 'x1 * x2 + y1 * y2 + z1 * z2',
      explanationTemplate: '$\\vec{a}\\cdot\\vec{b} = {{x1}}\\cdot {{x2}} + {{y1}}\\cdot {{y2}} + {{z1}}\\cdot {{z2}}$.',
    },
    {
      id: 'noc_gen_m12_sa_05', maDang: 'XFM-TP-SA03', baiHoc: 'Ứng dụng diện tích tích phân', topicName: 'Nguyên hàm và Tích phân', chapterNumber: 4, difficultyTier: 3,
      contentTemplate: 'Diện tích hình phẳng giới hạn bởi $y = {{a}}x^2$, trục hoành, $x = 0$ và $x = {{b}}$ bằng bao nhiêu?',
      numericRules: [
        { varName: 'a', allowedValues: [3, 6, 9] },
        { varName: 'b', min: 1, max: 4, mustBeInteger: true },
      ],
      answerFormula: '(a * b * b * b) / 3',
      explanationTemplate: '$S = \\int_0^{{{b}}} {{a}}x^2\\,dx = \\frac{{{a}}\\cdot {{b}}^3}{3}$.',
    },
    {
      id: 'noc_gen_m12_sa_06', maDang: 'XFM-XS-SA02', baiHoc: 'Xác suất toàn phần', topicName: 'Xác suất có điều kiện', chapterNumber: 6, difficultyTier: 4,
      contentTemplate: 'Có hai lô hàng: lô I có ${{a}}$ sản phẩm tốt trong $10$ sản phẩm, lô II có ${{b}}$ sản phẩm tốt trong $10$ sản phẩm. Chọn ngẫu nhiên một lô rồi lấy 1 sản phẩm. Tính xác suất lấy được sản phẩm tốt (viết dưới dạng số thập phân).',
      numericRules: [
        { varName: 'a', min: 3, max: 9, mustBeInteger: true },
        { varName: 'b', min: 2, max: 8, mustBeInteger: true },
      ],
      answerFormula: '0.05 * (a + b)',
      explanationTemplate: '$P = 0.5\\cdot \\frac{{{a}}}{10} + 0.5\\cdot \\frac{{{b}}}{10} = 0.05({{a}} + {{b}})$.',
    },
  ];

  return [...mc.map(makeMc), ...tf.map(makeTf), ...sa.map(makeSa)];
}

const SUPPLEMENTAL_MATH_TEMPLATES_BY_GRADE: Record<10 | 11 | 12, Question[]> = {
  10: buildSupplementalMathPool(10),
  11: buildSupplementalMathPool(11),
  12: buildSupplementalMathPool(12),
};

export function findNoctoriumTemplateById(questionId: string): Question | undefined {
  for (const grade of [10, 11, 12] as const) {
    const found = SUPPLEMENTAL_MATH_TEMPLATES_BY_GRADE[grade].find((q) => q.id === questionId);
    if (found) return found;
  }
  return NOCTORIUM_MATH_QUESTIONS.find((q) => q.id === questionId);
}

function deduplicateQuestionTemplates(pool: Question[]): Question[] {
  const seenIds = new Set<string>();
  const seenTemplates = new Set<string>();
  const unique: Question[] = [];
  for (const q of pool) {
    if (seenIds.has(q.id)) continue;
    const normalizedText = q.contentTemplate.trim().toLowerCase();
    if (seenTemplates.has(`${q.questionType}::${normalizedText}`)) continue;
    seenIds.add(q.id);
    seenTemplates.add(`${q.questionType}::${normalizedText}`);
    unique.push(q);
  }
  return unique;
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
  const uniqueCandidates = deduplicateQuestionTemplates(candidates);
  if (count <= 0 || uniqueCandidates.length === 0) return [];
  const shuffled = [...uniqueCandidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Prefer parameterized templates if cycling is ever needed beyond unique pool size
  const parameterizedOnly = shuffled.filter((q) => q.isParameterized);
  const orderedPool =
    shuffled.length >= count
      ? shuffled.slice(0, count)
      : [
          ...shuffled,
          ...Array.from(
            { length: count - shuffled.length },
            (_, k) =>
              (parameterizedOnly.length > 0
                ? parameterizedOnly[k % parameterizedOnly.length]
                : shuffled[k % shuffled.length])
          ),
        ];

  const usedQuestionCounts = new Map<string, number>();
  const out: GeneratedQuestionInstance[] = [];
  for (let i = 0; i < count; i++) {
    const baseQ = orderedPool[i];
    const seenCount = (usedQuestionCounts.get(baseQ.id) ?? 0) + 1;
    usedQuestionCounts.set(baseQ.id, seenCount);
    const effectiveSeed = `${seedKey}::${section}::${i + 1}::v${seenCount}`;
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
  let part1Pool = pickSectionPool(gradePool, 'PHAN_I', 'MULTIPLE_CHOICE', fallbackPool);
  let part2Pool = pickSectionPool(gradePool, 'PHAN_II', 'TRUE_FALSE_CLUSTER', fallbackPool);
  let part3Pool = pickSectionPool(gradePool, 'PHAN_III', 'SHORT_ANSWER', fallbackPool);
  if (strictFullExam && (!part1Pool.length || !part2Pool.length || !part3Pool.length)) {
    throw new Error(unavailableMessage);
  }

  if (strictFullExam && (fullExamGrade === 10 || fullExamGrade === 11 || fullExamGrade === 12)) {
    const supplemental = SUPPLEMENTAL_MATH_TEMPLATES_BY_GRADE[fullExamGrade];
    const topUpSection = (
      currentPool: Question[],
      section: 'PHAN_I' | 'PHAN_II' | 'PHAN_III',
      needed: number
    ) => {
      const unique = deduplicateQuestionTemplates(currentPool);
      if (unique.length >= needed) return unique;
      const extras = supplemental.filter((q) => q.examSection === section);
      return deduplicateQuestionTemplates([...unique, ...extras]);
    };
    part1Pool = topUpSection(part1Pool, 'PHAN_I', req.part1Count);
    part2Pool = topUpSection(part2Pool, 'PHAN_II', req.part2Count);
    part3Pool = topUpSection(part3Pool, 'PHAN_III', req.part3Count);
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
