import React, { useCallback, useEffect, useRef, useState } from 'react';

export type TurnstileAction = 'login' | 'register' | 'register_teacher' | 'forgot_password' | 'reset_password';
type TurnstileApi = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

let scriptPromise: Promise<TurnstileApi> | undefined;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    const timer = window.setTimeout(() => fail(), 15000);
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      reject(new Error('Không tải được xác minh Cloudflare. Kiểm tra kết nối hoặc trình chặn nội dung.'));
    };
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.appendChild(script);
  }).catch(error => { scriptPromise = undefined; throw error; });
  return scriptPromise;
}

function TurnstileChallenge({ action, revision, onToken, onReady }: {
  action: TurnstileAction; revision: number;
  onToken: (token: string) => void; onReady: (ready: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('Đang tải xác minh Cloudflare…');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [enabled, setEnabled] = useState<boolean>();

  useEffect(() => {
    let cancelled = false;
    let widgetId: string | undefined;
    let api: TurnstileApi | undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    onToken('');
    onReady(false);
    setError('');
    setStatus('Đang tải xác minh Cloudflare…');
    const invalidate = () => { if (!cancelled) { onToken(''); onReady(false); } };
    void (async () => {
      const response = await fetch('/api/security/turnstile', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Không tải được cấu hình bảo vệ. Vui lòng thử lại.');
      const config = await response.json() as { enabled: boolean; siteKey: string };
      if (typeof config.enabled !== 'boolean' || (config.enabled && !config.siteKey)) throw new Error('Cấu hình Cloudflare không hợp lệ.');
      window.clearTimeout(timer);
      if (cancelled) return;
      setEnabled(config.enabled);
      if (!config.enabled) { onReady(true); return; }
      api = await loadTurnstile();
      if (cancelled || !container.current) return;
      setStatus('Vui lòng hoàn tất xác minh Cloudflare.');
      widgetId = api.render(container.current, {
        sitekey: config.siteKey, action, theme: 'auto', size: 'flexible', language: 'vi',
        'response-field': false,
        callback: (token: string) => {
          if (cancelled) return;
          onToken(token); onReady(true); setError(''); setStatus('Đã xác minh Cloudflare.');
        },
        'expired-callback': () => { invalidate(); if (!cancelled) setStatus('Phiên xác minh hết hạn. Đang xác minh lại…'); },
        'timeout-callback': () => { invalidate(); if (!cancelled) setError('Hết thời gian xác minh. Vui lòng thử lại.'); },
        'error-callback': () => { invalidate(); if (!cancelled) setError('Không thể xác minh Cloudflare. Vui lòng thử lại.'); },
      });
    })().catch(reason => {
      if (!cancelled) {
        invalidate();
        const rawMsg = reason instanceof Error ? reason.message : '';
        const isNetworkFail =
          reason instanceof TypeError ||
          /failed to fetch|load failed|networkerror/i.test(rawMsg);
        const friendlyMsg =
          reason instanceof Error && reason.name === 'AbortError'
            ? 'Kết nối Cloudflare quá chậm. Vui lòng thử lại.'
            : isNetworkFail
              ? 'Không kết nối được tới máy chủ. Vui lòng kiểm tra mạng hoặc thử lại sau.'
              : rawMsg || 'Kết nối Cloudflare quá chậm. Vui lòng thử lại.';
        setError(friendlyMsg);
      }
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
      if (widgetId !== undefined) api?.remove(widgetId);
    };
  }, [action, revision, retry, onToken, onReady]);

  if (enabled === false && !error) return null;
  return <div className="space-y-2 min-w-0">
    <div ref={container} />
    <p role={error ? 'alert' : 'status'} className="text-xs text-[#57534E] dark:text-[#A1A1AA]">{error || status}</p>
    {error && <button type="button" className="text-xs underline cursor-pointer" onClick={() => setRetry(value => value + 1)}>Thử lại xác minh</button>}
  </div>;
}

export function useTurnstile(action: TurnstileAction) {
  const [token, setToken] = useState('');
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const reset = useCallback(() => { setToken(''); setReady(false); setRevision(value => value + 1); }, []);
  return { token, ready, reset, challenge: <TurnstileChallenge key={action} action={action} revision={revision} onToken={setToken} onReady={setReady} /> };
}
