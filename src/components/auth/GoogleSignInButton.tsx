import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw } from 'lucide-react';

interface GoogleSignInButtonProps {
  onBeforeStart?: () => void;
}

/** Shared Google OAuth trigger; setup details are limited to development builds. */
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({ onBeforeStart }) => {
  const [googleConfig, setGoogleConfig] = useState<{ configured: boolean; redirectUri: string }>({
    configured: false,
    redirectUri:
      typeof window !== 'undefined' ? `${window.location.origin}/api/auth/google/callback` : '',
  });
  const [setupHintOpen, setSetupHintOpen] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [checking, setChecking] = useState(true);

  const loadGoogleConfig = useCallback(async () => {
    if (typeof fetch === 'undefined') return false;
    setChecking(true);
    try {
      const res = await fetch('/api/auth/google/config', { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error('Google sign-in is unavailable');
      const data = (await res.json()) as { configured?: boolean; redirectUri?: string } | null;
      const nextConfigured = data?.configured === true;
      setGoogleConfig({
        configured: nextConfigured,
        redirectUri:
          data?.redirectUri ||
          (typeof window !== 'undefined' ? `${window.location.origin}/api/auth/google/callback` : ''),
      });
      return nextConfigured;
    } catch {
      setGoogleConfig((previous) => ({ ...previous, configured: false }));
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void loadGoogleConfig();
  }, [loadGoogleConfig]);

  const handleClick = async () => {
    if (checking) return;
    if (!googleConfig.configured) {
      const liveConfigured = await loadGoogleConfig();
      if (!liveConfigured) {
        setSetupHintOpen((v) => !v);
        return;
      }
    }
    onBeforeStart?.();
    window.location.assign('/api/auth/google/start');
  };

  const handleCopyUri = async () => {
    try {
      await navigator.clipboard.writeText(googleConfig.redirectUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // Clipboard unavailable
    }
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
        disabled={checking}
        aria-busy={checking}
        onClick={() => void handleClick()}
        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] hover:bg-[#FFF7ED]/70 dark:hover:bg-[#27272A] flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5] transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70"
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
        {!googleConfig.configured && !checking && (
          <span className="px-1.5 py-0.5 rounded bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-[10px] font-mono font-semibold text-[#78716C] dark:text-[#A1A1AA]">
            Tạm chưa khả dụng
          </span>
        )}
      </button>

      {setupHintOpen && !googleConfig.configured && (
        <p role="status" className="text-xs leading-relaxed text-[#57534E] dark:text-[#D4D4D8]">
          Đăng nhập Google hiện chưa sẵn sàng. Bạn có thể đăng nhập bằng email hoặc tên đăng nhập và mật khẩu.
        </p>
      )}
      {import.meta.env.DEV && setupHintOpen && !googleConfig.configured && (
        <div className="p-3.5 rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/10 border border-[#FDE68A] dark:border-amber-700/50 text-[11px] text-[#78350F] dark:text-[#FDE68A] space-y-2 leading-relaxed">
          <div className="font-bold">
            Đã tạo sẵn file <code className="font-mono">.env</code> — chỉ cần điền 2 khóa Google OAuth:
          </div>
          <ol className="list-decimal list-inside space-y-1">
            <li>
              Tạo <strong>OAuth client ID (Web application)</strong> trên Google Cloud Console.
            </li>
            <li>Khai báo Authorized redirect URI bên dưới rồi dán 2 khóa vào <code className="font-mono font-bold">uniknow/.env</code>:</li>
          </ol>

          <div className="flex items-center gap-1.5 font-mono text-[10.5px] px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-black/35 border border-black/5 dark:border-white/10">
            <span className="flex-1 break-all select-all">{googleConfig.redirectUri}</span>
            <button
              type="button"
              onClick={() => void handleCopyUri()}
              className="px-2 py-1 rounded bg-[#F97316]/15 text-[#EA580C] dark:text-[#FB923C] font-sans font-bold text-[10px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedUri ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedUri ? 'Đã chép' : 'Sao chép'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href="https://console.cloud.google.com/apis/credentials"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-[10.5px]"
            >
              <span>Mở Google Cloud Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              disabled={checking}
              onClick={() => void loadGoogleConfig()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-500/40 font-bold text-[10.5px] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Đang kiểm tra...' : 'Kiểm tra lại .env'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
