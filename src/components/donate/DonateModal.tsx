import React, { useEffect, useRef, useState } from 'react';
import { Heart, Sparkles } from 'lucide-react';
import { UiverseGlassModal, UiverseMagicButton } from '../uiverse';
import { FptBrandBadge } from '../branding/FptBrandMark';

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DonateModal: React.FC<DonateModalProps> = ({ isOpen, onClose }) => {
  const [qrStatus, setQrStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [qrAttempt, setQrAttempt] = useState(0);

  useEffect(() => {
    if (!isOpen) setQrStatus('loading');
  }, [isOpen]);

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const drawer = drawerRef.current?.closest<HTMLElement>('[role="dialog"]');
    if (!drawer) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.getPropertyValue('overflow');
    const previousPriority = document.body.style.getPropertyPriority('overflow');
    const focusable = () => Array.from(drawer.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    )).filter((element) => element.tabIndex >= 0 && !element.hidden);
    const focusFirst = () => (focusable()[0] ?? drawer).focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const controls = focusable();
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (!first) {
          event.preventDefault();
          drawer.focus();
        } else if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (!drawer.contains(event.target as Node)) focusFirst();
    };
    document.body.style.setProperty('overflow', 'hidden');
    focusFirst();
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('focusin', handleFocusIn);
      if (previousOverflow) document.body.style.setProperty('overflow', previousOverflow, previousPriority);
      else document.body.style.removeProperty('overflow');
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  return (
    <UiverseGlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="💝 Ủng hộ dự án"
      maxWidthClass="max-w-md"
    >
      <div ref={drawerRef} className="space-y-4 text-center">
        <div className="flex items-center justify-center">
          <FptBrandBadge label="FPT SCHOOL · DEEP LEARNING STAFF" compact />
        </div>

        {/* High-contrast white QR card in Dark & Light mode; payment details remain unchanged. */}
        <div className="mx-auto w-fit p-4 rounded-2xl bg-white border-2 border-[#FED7AA] shadow-[0_16px_38px_-12px_rgba(249,115,22,0.3)]">
          <img
            key={qrAttempt}
            onLoad={() => setQrStatus('loaded')}
            onError={() => setQrStatus('error')}
            src="/assets/aistudio/donate-qr.svg"
            alt="Mã QR ủng hộ dự án"
            className={`w-52 h-52 sm:w-56 sm:h-56 object-contain ${qrStatus === 'loaded' ? 'block' : 'hidden'}`}
          />
          {qrStatus === 'loading' && (
            <div role="status" className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-sm text-[#57534E]">
              Đang tải mã QR…
            </div>
          )}
          {qrStatus === 'error' && (
            <div role="status" className="w-52 min-h-52 flex flex-col items-center justify-center gap-3 text-sm text-[#57534E]">
              <p>Chưa thể tải mã QR. Vui lòng thử lại sau.</p>
              <button
                type="button"
                onClick={() => {
                  setQrStatus('loading');
                  setQrAttempt((attempt) => attempt + 1);
                }}
                className="rounded-lg border border-[#FED7AA] px-3 py-2 font-semibold text-[#C2410C]"
              >
                Tải lại mã QR
              </button>
            </div>
          )}
        </div>

        {/* Voluntary project support message */}
        <div className="p-3.5 rounded-2xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/40 space-y-1.5">
          <p className="font-display text-sm sm:text-base font-extrabold text-[#C2410C] dark:text-[#FDBA74] flex items-center justify-center gap-1.5 leading-snug">
            <Heart className="w-4 h-4 fill-[#F97316] text-[#F97316] shrink-0" />
            <span>Cảm ơn bạn đã đồng hành cùng dự án.</span>
          </p>
          <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3 text-[#F97316] shrink-0" />
            <span>Sự ủng hộ tự nguyện giúp duy trì máy chủ và phát triển học liệu miễn phí.</span>
          </p>
        </div>

        <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
          Hãy kiểm tra thông tin người nhận trong ứng dụng ngân hàng trước khi chuyển khoản.
        </p>

        <div className="pt-1 flex justify-center">
          <UiverseMagicButton size="sm" onClick={onClose}>
            Đóng cửa sổ
          </UiverseMagicButton>
        </div>
      </div>
    </UiverseGlassModal>
  );
};
