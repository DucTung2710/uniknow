import React, { useEffect, useState } from 'react';

interface GoogleSignInButtonProps {
  onBeforeStart?: () => void;
}

/** Shared Google OAuth 2.0 trigger button + configuration guidance for login views. */
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({ onBeforeStart }) => {
  const [googleConfig, setGoogleConfig] = useState<{ configured: boolean; redirectUri: string }>({
    configured: false,
    redirectUri:
      typeof window !== 'undefined' ? `${window.location.origin}/api/auth/google/callback` : '',
  });
  const [setupHintOpen, setSetupHintOpen] = useState(false);

  useEffect(() => {
    if (typeof fetch === 'undefined') return;
    let cancelled = false;
    fetch('/api/auth/google/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: boolean; redirectUri?: string } | null) => {
        if (cancelled || !data) return;
        setGoogleConfig({
          configured: Boolean(data.configured),
          redirectUri:
            data.redirectUri ||
            (typeof window !== 'undefined'
              ? `${window.location.origin}/api/auth/google/callback`
              : ''),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleClick = () => {
    onBeforeStart?.();
    if (!googleConfig.configured) {
      setSetupHintOpen((v) => !v);
      return;
    }
    window.location.assign('/api/auth/google/start');
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">
        <span className="h-px flex-1 bg-[#E6E0D4] dark:bg-[#27272A]" />
        <span>Hoặc</span>
        <span className="h-px flex-1 bg-[#E6E0D4] dark:bg-[#27272A]" />
      </div>

      <button
        type="button"
        onClick={handleClick}
        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] hover:bg-[#FFF7ED]/70 dark:hover:bg-[#27272A] flex items-center justify-center gap-2.5 text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5] transition-all cursor-pointer"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.23 1.15-3.25 0-6.01-2.19-7-5.15H.99v3.14C3.01 21.14 7.18 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5 13.99c-.25-.72-.39-1.49-.39-2.29s.14-1.57.39-2.29V6.27H.99A11.97 11.97 0 0 0 0 11.7c0 1.93.46 3.76 1.29 5.43L5 13.99Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.29 0 12 0 7.18 0 3.01 2.86.99 7.01L5 10.15c.99-2.96 3.75-5.4 7-5.4Z"
          />
        </svg>
        <span>Đăng nhập bằng Google</span>
        {!googleConfig.configured && (
          <span className="px-1.5 py-0.5 rounded bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-[10px] font-mono font-semibold text-[#78716C] dark:text-[#A1A1AA]">
            Cần cấu hình .env
          </span>
        )}
      </button>

      {setupHintOpen && !googleConfig.configured && (
        <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/10 border border-[#FDE68A] dark:border-amber-700/50 text-[11px] text-[#78350F] dark:text-[#FDE68A] space-y-1 leading-relaxed">
          <div className="font-bold">
            Chưa bật Google OAuth trên máy chủ (thiếu GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET):
          </div>
          <div>
            Thêm 2 biến trong <code className="font-mono font-bold">.env</code> và khai báo Authorized
            redirect URI tại Google Cloud Console:
          </div>
          <div className="font-mono text-[10.5px] px-2 py-1 rounded bg-white/70 dark:bg-black/30 break-all">
            {googleConfig.redirectUri}
          </div>
        </div>
      )}
    </div>
  );
};
