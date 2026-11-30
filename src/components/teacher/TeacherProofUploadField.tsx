import React, { useRef } from 'react';
import { Upload, FileCheck2, Trash2 } from 'lucide-react';
import type { TeacherProofDocumentType } from '../../types';

interface TeacherProofUploadFieldProps {
  proofDocType: TeacherProofDocumentType;
  onChangeDocType: (docType: TeacherProofDocumentType) => void;
  proofImageDataUrl: string;
  onChangeImageDataUrl: (dataUrl: string) => void;
  note: string;
  onChangeNote: (note: string) => void;
  errorSetter?: (msg: string) => void;
}

const DOC_TYPE_OPTIONS: { value: TeacherProofDocumentType; label: string }[] = [
  { value: 'TEACHER_ID_CARD', label: 'Thẻ Giáo viên / Viên chức ngành GD' },
  { value: 'ASSIGNMENT_DECISION_DOC', label: 'Quyết định phân công giảng dạy' },
  { value: 'VNEDU_SMAS_SCREENSHOT', label: 'Ảnh chụp Sổ điểm vnEdu / SMAS' },
  { value: 'PEDAGOGY_DEGREE_CONTRACT', label: 'Bằng Sư phạm / Hợp đồng giảng dạy THPT' },
];

export const TeacherProofUploadField: React.FC<TeacherProofUploadFieldProps> = ({
  proofDocType,
  onChangeDocType,
  proofImageDataUrl,
  onChangeImageDataUrl,
  note,
  onChangeNote,
  errorSetter,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      errorSetter?.('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP) làm minh chứng.');
      return;
    }
    if (file.size > 1_500_000) {
      errorSetter?.('Ảnh minh chứng quá lớn (>1.5MB). Vui lòng nén nhỏ hơn để đồng bộ nhanh.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4 text-[#047857] dark:text-[#34D399]" />
          Hồ sơ Minh chứng Giáo viên (Admin đối soát trước khi cấp quyền LMS)
        </span>
        <span className="text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
          PNG/JPG &le; 1.5MB
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] block mb-1">
            Loại giấy tờ minh chứng
          </label>
          <select
            aria-label="Chọn loại giấy tờ minh chứng giáo viên"
            value={proofDocType}
            onChange={(e) => onChangeDocType(e.target.value as TeacherProofDocumentType)}
            className="w-full h-[44px] rounded-xl bg-[#FFFFFF] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#047857]"
          >
            {DOC_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] block mb-1">
            Ảnh minh chứng / Thẻ công tác
          </label>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex-1 h-[44px] px-3 rounded-xl border border-dashed border-[#047857]/60 bg-[#ECFDF5]/60 dark:bg-emerald-950/30 text-xs font-semibold text-[#047857] dark:text-[#34D399] hover:bg-[#D1FAE5]/70 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {proofImageDataUrl ? 'Thay ảnh minh chứng khác' : 'Tải ảnh minh chứng lên'}
            </button>
            {proofImageDataUrl && (
              <button
                type="button"
                aria-label="Xóa ảnh minh chứng đã chọn"
                onClick={() => onChangeImageDataUrl('')}
                className="h-[44px] px-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {proofImageDataUrl && (
        <div className="p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]">
          <img
            src={proofImageDataUrl}
            alt="Ảnh minh chứng giáo viên"
            className="max-h-32 rounded-lg object-contain mx-auto"
          />
        </div>
      )}

      <div>
        <label className="text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] block mb-1">
          Ghi chú xác minh / Liên kết trang trường THPT (tùy chọn)
        </label>
        <input
          type="text"
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder="VD: Giáo viên tổ Toán Trường THPT FPT, SĐT liên hệ xác minh..."
          className="w-full h-[40px] rounded-xl bg-[#FFFFFF] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 text-xs text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#047857]"
        />
      </div>
    </div>
  );
};
