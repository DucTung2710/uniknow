import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates `src/data/khoDeCatalog.ts` from `public/assets/kho-de` (and optional MANIFEST.md).
 * Usage: npx tsx scripts/sync-kho-de.ts [manifestPath]
 */

interface ManifestMeta {
  title: string;
  sourceUrl: string;
}

const SUBJECT_MAP: Record<string, { idPrefix: string; label: string }> = {
  Toan: { idPrefix: 'math', label: 'Toán học' },
  Vat_Li: { idPrefix: 'phys', label: 'Vật lí' },
  Hoa_Hoc: { idPrefix: 'chem', label: 'Hóa học' },
  Sinh_Hoc: { idPrefix: 'bio', label: 'Sinh học' },
  Tin_Hoc: { idPrefix: 'cs', label: 'Tin học' },
  Ngu_Van: { idPrefix: 'lit', label: 'Ngữ văn' },
  Tieng_Anh: { idPrefix: 'eng', label: 'Tiếng Anh' },
  Lich_Su: { idPrefix: 'hist', label: 'Lịch sử' },
};

const BIEN_SOAN_LABELS: Record<string, string> = {
  Giua_HK1: 'Đề Biên Soạn Giữa Học Kỳ I (Chuẩn GDPT 2018)',
  Cuoi_HK1: 'Đề Biên Soạn Cuối Học Kỳ I (Chuẩn GDPT 2018)',
  Giua_HK2: 'Đề Biên Soạn Giữa Học Kỳ II (Chuẩn GDPT 2018)',
  Cuoi_HK2: 'Đề Biên Soạn Cuối Học Kỳ II (Chuẩn GDPT 2018)',
  Tong_Hop_Nam_Hoc: 'Đề Biên Soạn Tổng Hợp Cả Năm Học',
};

function parseManifest(manifestPath: string): Map<string, ManifestMeta> {
  const map = new Map<string, ManifestMeta>();
  if (!fs.existsSync(manifestPath)) return map;
  const content = fs.readFileSync(manifestPath, 'utf-8');
  const lineRe = /^\s*-\s+\*\*(.+?)\*\*:\s+`([^`]+\.pdf)`\s+[—-]\s+\[([^\]]+)\]\(([^)]+)\)/;
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(lineRe);
    if (m) {
      const [, gradeSubject, fileName, title, sourceUrl] = m;
      map.set(`${gradeSubject.trim()}::${fileName.trim()}`, {
        title: title.trim(),
        sourceUrl: sourceUrl.trim(),
      });
    }
  }
  return map;
}

function formatFallbackTitle(fileName: string, subjectLabel: string, grade: number): string {
  const base = fileName.replace(/\.pdf$/i, '');
  const bienSoanMatch = base.match(/^De_\d+_BienSoan_(.+)$/i);
  if (bienSoanMatch) {
    const key = bienSoanMatch[1];
    const desc = BIEN_SOAN_LABELS[key] || key.replace(/_/g, ' ');
    return `${desc} — ${subjectLabel} ${grade}`;
  }
  const suuTamMatch = base.match(/^De_\d+_SuuTam_(.+)$/i);
  if (suuTamMatch) {
    return `${suuTamMatch[1].replace(/_/g, ' ')} — ${subjectLabel} ${grade}`;
  }
  return `${base.replace(/_/g, ' ')} — ${subjectLabel} ${grade}`;
}

function main() {
  const rootDir = process.cwd();
  const khoDeDir = path.resolve(rootDir, 'public', 'assets', 'kho-de');
  const manifestPath = process.argv[2] || 'E:\\ai\\ngịch\\kho-de\\MANIFEST.md';
  const outPath = path.resolve(rootDir, 'src', 'data', 'khoDeCatalog.ts');

  if (!fs.existsSync(khoDeDir)) {
    throw new Error(`Không tìm thấy thư mục ${khoDeDir}`);
  }

  const manifestMap = parseManifest(manifestPath);
  const entries: Array<{
    id: string;
    grade: 10 | 11 | 12;
    subjectId: string;
    subjectKey: string;
    subjectLabel: string;
    category: 'Sưu tầm' | 'Biên soạn';
    title: string;
    sourceUrl?: string;
    fileName: string;
    pdfUrl: string;
    fileSizeKb: number;
  }> = [];

  for (const gradeNum of [10, 11, 12] as const) {
    const gradeFolder = `Lop_${gradeNum}`;
    const gradeDir = path.join(khoDeDir, gradeFolder);
    if (!fs.existsSync(gradeDir)) continue;

    const subjectFolders = fs
      .readdirSync(gradeDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const subjFolder of subjectFolders) {
      const subjMeta = SUBJECT_MAP[subjFolder] || {
        idPrefix: subjFolder.toLowerCase(),
        label: subjFolder.replace(/_/g, ' '),
      };
      const subjDir = path.join(gradeDir, subjFolder);
      const pdfFiles = fs
        .readdirSync(subjDir)
        .filter((f) => f.toLowerCase().endsWith('.pdf'))
        .sort();

      for (const fileName of pdfFiles) {
        const stat = fs.statSync(path.join(subjDir, fileName));
        const category: 'Sưu tầm' | 'Biên soạn' = fileName.includes('BienSoan')
          ? 'Biên soạn'
          : 'Sưu tầm';
        const manifestHit =
          manifestMap.get(`Lớp ${gradeNum} - ${subjMeta.label}::${fileName}`) ||
          Array.from(manifestMap.entries()).find(([k]) => k.endsWith(`::${fileName}`))?.[1];

        const title = manifestHit?.title || formatFallbackTitle(fileName, subjMeta.label, gradeNum);
        entries.push({
          id: `kd_${gradeNum}_${subjMeta.idPrefix}_${fileName.replace(/\.pdf$/i, '').slice(0, 28)}`,
          grade: gradeNum,
          subjectId: `${subjMeta.idPrefix}${gradeNum}`,
          subjectKey: subjFolder,
          subjectLabel: subjMeta.label,
          category,
          title,
          ...(manifestHit?.sourceUrl ? { sourceUrl: manifestHit.sourceUrl } : {}),
          fileName,
          pdfUrl: `/assets/kho-de/${gradeFolder}/${subjFolder}/${fileName}`,
          fileSizeKb: Math.max(1, Math.round(stat.size / 1024)),
        });
      }
    }
  }

  const fileContent = `// Auto-generated by scripts/sync-kho-de.ts (${entries.length} PDF exams across Grades 10–12 & 8 subjects)

export interface KhoDePdfEntry {
  id: string;
  grade: 10 | 11 | 12;
  subjectId: string;
  subjectKey: string;
  subjectLabel: string;
  category: 'Sưu tầm' | 'Biên soạn';
  title: string;
  sourceUrl?: string;
  fileName: string;
  pdfUrl: string;
  fileSizeKb: number;
}

export const KHO_DE_PDF_CATALOG: KhoDePdfEntry[] = ${JSON.stringify(entries, null, 2)};
`;

  fs.writeFileSync(outPath, fileContent, 'utf-8');
  console.log(`Generated ${entries.length} PDF entries -> ${outPath}`);
}

main();
