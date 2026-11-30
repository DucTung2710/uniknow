import React, { useEffect, useId, useRef, useState } from 'react';
import { Download, Smartphone, WifiOff, Share, X } from 'lucide-react';
import { playMechanicalClick } from '../../utils/soundEffects';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIos, setIsIos] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(Boolean(standalone));

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'ios-guide' | 'unavailable'> => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return choice.outcome;
    }
    if (isIos && !isInstalled) {
      return 'ios-guide';
    }
    return 'unavailable';
  };

  return {
    isInstallable: Boolean(deferredPrompt) || (isIos && !isInstalled),
    isInstalled,
    isIos,
    promptInstall,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#FFFBEB] dark:bg-[#27272A] border border-[#F59E0B] text-[#92400E] dark:text-[#FCD34D] shadow-lg text-xs font-semibold"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Bạn đang ngoại tuyến — Hãy thử mở thẻ nhớ và công thức đã lưu; một số tính năng cần mạng.</span>
    </div>
  );
};

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstalled, isIos, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const guideRef = useRef<HTMLDialogElement>(null);
  const guideTitleId = useId();

  useEffect(() => {
    const dialog = guideRef.current;
    if (!showGuideModal || isInstalled || !dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.getPropertyValue('overflow');
    const previousPriority = document.body.style.getPropertyPriority('overflow');
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    dialog.showModal();
    dialog.addEventListener('keydown', trapFocus);
    document.body.style.setProperty('overflow', 'hidden');
    return () => {
      dialog.removeEventListener('keydown', trapFocus);
      dialog.close();
      if (previousOverflow) document.body.style.setProperty('overflow', previousOverflow, previousPriority);
      else document.body.style.removeProperty('overflow');
      if (opener?.isConnected) opener.focus();
    };
  }, [showGuideModal, isInstalled]);

  if (isInstalled) return null;

  const handleClick = async () => {
    playMechanicalClick();
    const res = await promptInstall();
    if (res === 'ios-guide' || res === 'unavailable') {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Cài đặt ứng dụng Deep Learning (PWA)"
        aria-label="Cài đặt ứng dụng Deep Learning"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] bg-[#F5F1E8] dark:bg-[#27272A] text-[#F97316] dark:text-[#FB923C] hover:bg-[#FFEDD5] dark:hover:bg-[#3F3F46] transition-colors cursor-pointer shrink-0 ${
          compact ? 'p-1.5 w-8 h-8' : 'px-3 py-2 text-xs font-bold w-full'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {!compact && <span>Cài Đặt App (Offline PWA)</span>}
      </button>

      {showGuideModal && (
        <dialog
          ref={guideRef}
          aria-labelledby={guideTitleId}
          onCancel={() => setShowGuideModal(false)}
          onClose={() => setShowGuideModal(false)}
          className="fixed inset-0 z-50 m-0 w-full max-w-none h-full max-h-none border-0 open:flex items-center justify-center p-4 bg-black/50 text-inherit backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
              <div className="flex items-center gap-2 font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                <Smartphone className="w-4 h-4 text-[#F97316]" />
                <span id={guideTitleId}>Cài Đặt Deep Learning Về Thiết Bị</span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Đóng hướng dẫn PWA"
                className="p-1.5 rounded-lg text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2.5 text-xs text-[#3F3B36] dark:text-[#D4D4D8] list-decimal pl-5 leading-relaxed">
                <li>
                  Nhấn biểu tượng <Share className="inline w-3.5 h-3.5 text-[#F97316]" />{' '}
                  <strong>Chia sẻ (Share)</strong> ở thanh công cụ Safari.
                </li>
                <li>
                  Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
                </li>
                <li>
                  Nhấn <strong>Thêm (Add)</strong> để dùng toàn màn hình và ôn Flashcard Offline.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-[#3F3B36] dark:text-[#D4D4D8] list-decimal pl-5 leading-relaxed">
                <li>
                  Trên Chrome/Edge Desktop hoặc Android, bấm vào biểu tượng{' '}
                  <strong>Install App (Cài đặt)</strong> trên thanh địa chỉ trình duyệt.
                </li>
                <li>
                  Hoặc mở Menu trình duyệt (⋮) → chọn <strong>Cài đặt Deep Learning</strong> để
                  ghim ra màn hình chính &amp; học Flashcard ngay cả khi mất mạng.
                </li>
              </ol>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
};
