import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createTurnstileConfigLoader, getTurnstileWidgetError } from '../../utils/turnstileClient';

export type TurnstileAction = 'login' | 'register' | 'register_teacher' | 'forgot_password' | 'reset_password';
type TurnstileApi = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

let scriptPromise: Promise<TurnstileApi> | undefined;
let scriptAttempt = 0;
const loadConfig = createTurnstileConfigLoader();
export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    // A unique, supported onload callback also separates retries from a stalled
    // in-flight script request that the browser may keep after removing its tag.
    const callbackName = `__uniknowTurnstileReady${++scriptAttempt}`;
    const callbacks = window as unknown as Record<string, unknown>;
    script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=${callbackName}`;
    script.async = true;
    script.defer = true;
    let settled = false;
    const timer = window.setTimeout(() => fail('Tải mã xác minh Cloudflare quá lâu. Kiểm tra kết nối rồi thử lại.'), 30000);
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
      callbacks[callbackName] = () => {}; // Ignore a timed-out script arriving late.
      script.remove();
      reject(new Error(message));
    };
    script.onerror = () => fail('Không tải được mã xác minh Cloudflare. Kiểm tra kết nối hoặc trình chặn nội dung rồi thử lại.');
    const loaded = () => {
      if (settled) return;
      window.clearTimeout(timer);
      if (window.turnstile) {
        settled = true;
        script.onload = null;
        script.onerror = null;
        delete callbacks[callbackName];
        resolve(window.turnstile);
      } else fail('Mã xác minh Cloudflare chưa sẵn sàng. Vui lòng thử lại.');
    };
    callbacks[callbackName] = loaded;
    script.onload = loaded;
    document.head.appendChild(script);
  }).catch(error => { scriptPromise = undefined; throw error; });
  return scriptPromise;
}

function TurnstileChallenge({ action, revision, onToken, onReady }: {
  action: TurnstileAction; revision: number;
  onToken: (token: string) => void; onReady: (ready: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('Đang tải cấu hình xác minh từ máy chủ…');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [enabled, setEnabled] = useState<boolean>();

  useEffect(() => {
    let cancelled = false;
    let widgetId: string | undefined;
    let api: TurnstileApi | undefined;
    onToken('');
    onReady(false);
    setEnabled(undefined);
    setError('');
    setStatus('Đang tải cấu hình xác minh từ máy chủ…');
    const invalidate = () => { if (!cancelled) { onToken(''); onReady(false); } };
    void (async () => {
      const config = await loadConfig();
      if (cancelled) return;
      setEnabled(config.enabled);
      if (!config.enabled) { onReady(true); return; }
      setStatus('Đang tải mã xác minh Cloudflare…');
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
        'error-callback': (code: string) => { invalidate(); if (!cancelled) setError(getTurnstileWidgetError(code)); },
      });
    })().catch(reason => {
      if (!cancelled) {
        invalidate();
        setError(reason instanceof Error ? reason.message : 'Không tải được xác minh. Vui lòng thử lại.');
      }
    });
    return () => {
      cancelled = true;
      // Config requests are shared with other mounted forms and own their timeout.
      if (widgetId !== undefined) {
        try { api?.remove(widgetId); } catch { /* The widget may already have been removed. */ }
      }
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
