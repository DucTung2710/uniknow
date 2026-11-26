import React from 'react';
import { useApp } from '../../context/AppContext';

export const UiverseToastStack: React.FC = () => {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const toneStyles = {
          success:
            'border-[#059669]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#065F46] dark:text-[#34D399]',
          warning:
            'border-[#D97706]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#92400E] dark:text-[#FBBF24]',
          error:
            'border-[#E11D48]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#9F1239] dark:text-[#FDA4AF]',
          'anti-cheat-alert':
            'border-[#E11D48] bg-[#FFF1F2]/95 dark:bg-[#4C0519]/95 text-[#9F1239] dark:text-[#FDA4AF] shadow-[0_10px_30px_rgba(225,29,72,0.22)]',
        }[t.type];

        return (
          <div
            key={t.id}
            className={`pointer-events-auto relative overflow-hidden rounded-xl border p-4 backdrop-blur-xl shadow-xl ${toneStyles}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold tracking-wide">{t.title}</div>
                <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] mt-1 leading-relaxed">
                  {t.message}
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => removeToast(t.id)}
                className="text-xs text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
