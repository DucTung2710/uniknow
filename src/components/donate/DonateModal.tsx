import React from 'react';
import { Heart, Sparkles } from 'lucide-react';
import { UiverseGlassModal, UiverseMagicButton } from '../uiverse';
import { FptBrandBadge } from '../branding/FptBrandMark';

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DonateModal: React.FC<DonateModalProps> = ({ isOpen, onClose }) => {
  return (
    <UiverseGlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="💝 Donate Ủng Hộ Dự Án"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4 text-center">
        <div className="flex items-center justify-center">
          <FptBrandBadge label="FPT SCHOOL · DEEP LEARNING STAFF" compact />
        </div>

        {/* High-contrast white QR card (always pure white background so scanners read reliably in Dark & Light mode) */}
        <div className="mx-auto w-fit p-4 rounded-2xl bg-white border-2 border-[#FED7AA] shadow-[0_16px_38px_-12px_rgba(249,115,22,0.3)]">
          <img
            src="/assets/aistudio/donate-qr.svg"
            alt="Mã QR Donate ủng hộ ngân sách làm web"
            className="w-52 h-52 sm:w-56 sm:h-56 object-contain block"
          />
        </div>

        {/* Exact User Message */}
        <div className="p-3.5 rounded-2xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/40 space-y-1.5">
          <p className="font-display text-sm sm:text-base font-extrabold text-[#C2410C] dark:text-[#FDBA74] flex items-center justify-center gap-1.5 leading-snug">
            <Heart className="w-4 h-4 fill-[#F97316] text-[#F97316] shrink-0" />
            <span>Donate để có ngân sách làm web ạ , staff xin cảm mơn</span>
          </p>
          <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3 text-[#F97316] shrink-0" />
            <span>Mọi sự ủng hộ giúp duy trì server &amp; phát triển học liệu miễn phí.</span>
          </p>
        </div>

        <div className="pt-1 flex justify-center">
          <UiverseMagicButton size="sm" onClick={onClose}>
            Đóng cửa sổ
          </UiverseMagicButton>
        </div>
      </div>
    </UiverseGlassModal>
  );
};
