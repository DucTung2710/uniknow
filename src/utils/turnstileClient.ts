export interface TurnstilePublicConfig { enabled: boolean; siteKey: string }

/** Share only in-flight requests; a later retry always reads fresh server config. */
export function createTurnstileConfigLoader(
  fetcher: typeof fetch = fetch,
  timeoutMs = 12000,
  retryDelayMs = 300,
) {
  let pending: Promise<TurnstilePublicConfig> | undefined;
  const request = async (): Promise<TurnstilePublicConfig> => {
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let transient = false;
      try {
        const response = await fetcher('/api/security/turnstile', {
          cache: 'no-store', credentials: 'same-origin', signal: controller.signal,
        });
        if (!response.ok) {
          transient = [502, 503, 504].includes(response.status);
          throw new Error('Không tải được cấu hình xác minh từ máy chủ' + ` (HTTP ${response.status}). Vui lòng thử lại.`);
        }
        const config: unknown = await response.json();
        if (!config || typeof config !== 'object' ||
          typeof (config as TurnstilePublicConfig).enabled !== 'boolean' ||
          typeof (config as TurnstilePublicConfig).siteKey !== 'string' ||
          ((config as TurnstilePublicConfig).enabled && !(config as TurnstilePublicConfig).siteKey.trim())) {
          throw new Error('Cấu hình xác minh từ máy chủ không hợp lệ. Vui lòng báo quản trị viên.');
        }
        return config as TurnstilePublicConfig;
      } catch (reason) {
        const aborted = controller.signal.aborted;
        const network = reason instanceof TypeError;
        if (attempt === 0 && (aborted || network || transient)) {
          clearTimeout(timer);
          if (retryDelayMs > 0) await new Promise(resolve => setTimeout(resolve, retryDelayMs));
          continue;
        }
        if (aborted) throw new Error('Máy chủ phản hồi cấu hình xác minh quá chậm. Vui lòng thử lại.');
        if (network) throw new Error('Không kết nối được máy chủ để tải cấu hình xác minh. Kiểm tra mạng rồi thử lại.');
        if (reason instanceof SyntaxError) throw new Error('Máy chủ trả về cấu hình xác minh không hợp lệ. Vui lòng thử lại.');
        throw reason;
      } finally { clearTimeout(timer); }
    }
  };
  return (): Promise<TurnstilePublicConfig> => {
    if (!pending) {
      const current = request();
      pending = current;
      const clear = () => { if (pending === current) pending = undefined; };
      void current.then(clear, clear);
    }
    return pending;
  };
}

export function getTurnstileWidgetError(code: string): string {
  if (code === '110200') return 'Tên miền hiện tại chưa được cho phép trong Cloudflare Turnstile. Vui lòng báo quản trị viên.';
  if (['110100', '110110', '400020', '400070'].includes(code)) return 'Site key Cloudflare chưa hợp lệ hoặc đã bị tắt. Vui lòng báo quản trị viên.';
  if (code === '200500') return 'Không tải được khung xác minh Cloudflare. Kiểm tra trình chặn nội dung hoặc kết nối mạng rồi thử lại.';
  if (['110600', '110620'].includes(code)) return 'Hết thời gian xác minh Cloudflare. Vui lòng thử lại.';
  return 'Không thể xác minh Cloudflare. Vui lòng thử lại.' + (/^\d{6}$/.test(code) ? ` (Mã ${code})` : '');
}
