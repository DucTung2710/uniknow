import React, { useState } from 'react';
import type { CanvaTeacherApplication, ClientUser, TeacherProofDocumentType } from '../../types';
import { UiverseSpotlightBentoCard, UiverseMagicButton, UiverseNeoBrutalButton } from '../uiverse';
import { TeacherProofUploadField } from './TeacherProofUploadField';

interface PendingTeacherVerificationCardProps {
  currentUser: ClientUser;
  application?: CanvaTeacherApplication;
  onResubmit: (
    applicationId: string,
    docType: TeacherProofDocumentType,
    imageUrl: string,
    note?: string
  ) => Promise<void> | void;
  onNavigateLearn: () => void;
  onNavigateFeedback: () => void;
}

export const PendingTeacherVerificationCard: React.FC<PendingTeacherVerificationCardProps> = ({
  currentUser,
  application,
  onResubmit,
  onNavigateLearn,
  onNavigateFeedback,
}) => {
  const [docType, setDocType] = useState<TeacherProofDocumentType>(
    application?.proofDocType || 'TEACHER_ID_CARD'
  );
  const [imageUrl, setImageUrl] = useState<string>(application?.proofImageDataUrl || '');
  const [note, setNote] = useState<string>(application?.portfolioOrNote || '');
  const [errMsg, setErrMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    if (!application) return;
    if (!imageUrl && !note.trim()) {
      setErrMsg('Vui lòng tải ảnh minh chứng hoặc nhập ghi chú xác minh mới.');
      return;
    }
    setSubmitting(true);
    await onResubmit(application.id, docType, imageUrl, note);
    setSubmitting(false);
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)">
        <div className="text-center space-y-5 py-6">
          <span className="px-3 py-1 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-700 text-xs font-mono font-bold text-[#B45309] dark:text-[#FBBF24]">
            ⏳ HỒ SƠ GIÁO VIÊN ĐANG CHỜ PHÊ DUYỆT
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
            Cần được Quản trị viên xác minh (VERIFIED_EDUCATOR)
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-xl mx-auto leading-relaxed">
            Trạng thái hiện tại:{' '}
            <strong className="font-mono text-[#1C1917] dark:text-[#F4F4F5]">
              {currentUser.teacherStatus || 'PENDING_REVIEW'}
            </strong>
            . Sau khi Admin xác minh hồ sơ giảng viên, thầy/cô sẽ mở khóa toàn quyền tạo lớp,
            duyệt học sinh, giao bài và chấm điểm.
          </p>

          {application?.adminReviewFeedback && (
            <div className="max-w-xl mx-auto p-3.5 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/40 border border-[#FECDD3] dark:border-rose-800 text-left text-xs space-y-1">
              <div className="font-bold text-[#BE123C] dark:text-[#FDA4AF]">
                Phản hồi từ Quản trị viên:
              </div>
              <div className="text-[#1C1917] dark:text-[#F4F4F5]">
                {application.adminReviewFeedback}
              </div>
            </div>
          )}

          {application && (
            <form onSubmit={handleSubmit} className="max-w-xl mx-auto space-y-3 text-left">
              <TeacherProofUploadField
                proofDocType={docType}
                onChangeDocType={setDocType}
                proofImageDataUrl={imageUrl}
                onChangeImageDataUrl={setImageUrl}
                note={note}
                onChangeNote={setNote}
                errorSetter={setErrMsg}
              />
              {errMsg && (
                <div className="text-xs font-semibold text-[#BE123C] dark:text-[#FDA4AF]">
                  {errMsg}
                </div>
              )}
              <div className="flex justify-end">
                <UiverseMagicButton type="submit" variant="emerald" size="md" disabled={submitting}>
                  {submitting ? 'Đang gửi lại...' : '📤 Gửi lại minh chứng cho Admin'}
                </UiverseMagicButton>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <UiverseMagicButton onClick={onNavigateLearn}>
              📚 Xem Chuyên Đề &amp; Công Thức
            </UiverseMagicButton>
            <UiverseNeoBrutalButton accent="amber" onClick={onNavigateFeedback}>
              💬 Góp Ý &amp; Hỗ Trợ
            </UiverseNeoBrutalButton>
          </div>
        </div>
      </UiverseSpotlightBentoCard>
    </div>
  );
};
