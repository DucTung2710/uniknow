import React from 'react';
import { X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { groupToasts } from './toastHelpers';
import './shell.css';

export const UiverseToastStack: React.FC = () => {
  const { toasts, removeToast } = useToast();
  const groups = groupToasts(toasts);

  if (groups.length === 0) return null;

  return (
    <section aria-label="Thông báo" className="shell-toast-stack">
      {groups.slice(0, 2).map(({ toast, ids }) => {
        const critical = toast.type === 'anti-cheat-alert' || toast.type === 'error';
        const toneStyles = {
          success:
            'border-[#059669]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#065F46] dark:text-[#34D399]',
          warning:
            'border-[#D97706]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#92400E] dark:text-[#FBBF24]',
          error:
            'border-[#E11D48]/60 bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 text-[#9F1239] dark:text-[#FDA4AF]',
          'anti-cheat-alert':
            'border-[#E11D48] bg-[#FFF1F2]/95 dark:bg-[#4C0519]/95 text-[#9F1239] dark:text-[#FDA4AF]',
        }[toast.type];

        return (
          <div
            key={toast.id}
            role={critical ? 'alert' : 'status'}
            aria-atomic="true"
            className={`shell-toast-card relative rounded-2xl border shadow-lg ${toneStyles}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="shell-toast-copy">
                <div className="text-xs font-bold tracking-wide">
                  {toast.title}{ids.length > 1 && <span className="ml-1 opacity-75">×{ids.length}</span>}
                </div>
                <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] mt-1 leading-relaxed">
                  {toast.message}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Đóng thông báo: ${toast.title}`}
                onClick={() => ids.forEach(removeToast)}
                className="shell-toast-close text-[#57534E] dark:text-[#A1A1AA] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
      {groups.length > 2 && <p className="shell-toast-overflow">+{groups.length - 2} thông báo khác</p>}
    </section>
  );
};
