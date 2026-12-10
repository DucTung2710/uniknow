/* Isolated iframe bridge: no access to LMS cookies, DOM or localStorage. */
(() => {
  'use strict';
  const channel = location.hash.slice(1);
  let parentOrigin = '*';
  try {
    const parsed = document.referrer ? new URL(document.referrer).origin : '';
    if (parsed && parsed !== 'null') parentOrigin = parsed;
  } catch {
    parentOrigin = '*';
  }
  let initialized = false;
  let disposed = false;
  let webhookUrl = '';
  let lmsReportingEnabled = false;
  let reportSeq = 0;
  const pendingReports = new Map();
  let data = new Map();
  const frames = new Set();
  const timeouts = new Set();
  const intervals = new Set();
  const listeners = new AbortController();
  const native = {
    raf: window.requestAnimationFrame.bind(window),
    cancel: window.cancelAnimationFrame.bind(window),
    timeout: window.setTimeout.bind(window),
    clearTimeout: window.clearTimeout.bind(window),
    interval: window.setInterval.bind(window),
    clearInterval: window.clearInterval.bind(window),
  };
  const send = (type, payload = {}) => {
    if (parent !== window) parent.postMessage({ type, channel, ...payload }, parentOrigin);
  };
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
    window.dispatchEvent(new Event('jetbot:theme'));
  }
  function selectLesson(lesson) {
    const select = document.getElementById('lesson-select');
    if (!select || !/^lesson[1-5]$/.test(lesson) || select.value === lesson) return;
    select.value = lesson;
    select.dispatchEvent(new Event('change'));
  }
  window.labStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem(key, value) {
      data.set(key, String(value));
      send('jetbot:storage', { key, value: String(value) });
    },
    removeItem(key) {
      data.delete(key);
      send('jetbot:storage', { key, value: null });
    },
  };
  window.requestAnimationFrame = (callback) => {
    if (disposed) return 0;
    const id = native.raf((time) => { frames.delete(id); if (!disposed) callback(time); });
    frames.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => { frames.delete(id); native.cancel(id); };
  window.setTimeout = (callback, delay, ...args) => {
    if (disposed) return 0;
    const id = native.timeout(() => { timeouts.delete(id); if (!disposed) callback(...args); }, delay);
    timeouts.add(id);
    return id;
  };
  window.clearTimeout = (id) => { timeouts.delete(id); native.clearTimeout(id); };
  window.setInterval = (callback, delay, ...args) => {
    if (disposed) return 0;
    const id = native.interval(() => { if (!disposed) callback(...args); }, delay);
    intervals.add(id);
    return id;
  };
  window.clearInterval = (id) => { intervals.delete(id); native.clearInterval(id); };

  // Capture simulator listeners so disposal releases canvas, pointer and keyboard handlers.
  const addListener = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, handler, options) {
    const settings = typeof options === 'boolean' ? { capture: options } : { ...options };
    if (!settings.signal) settings.signal = listeners.signal;
    return addListener.call(this, type, handler, settings);
  };

  function dispose() {
    if (disposed) return;
    disposed = true;
    window.dispatchEvent(new Event('jetbot:cleanup'));
    frames.forEach(native.cancel);
    timeouts.forEach(native.clearTimeout);
    intervals.forEach(native.clearInterval);
    frames.clear(); timeouts.clear(); intervals.clear();
    listeners.abort();
    // Also release GPU contexts if the renderer is upgraded to WebGL later.
    document.querySelectorAll('canvas').forEach((canvas) => {
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.width = 0; canvas.height = 0;
    });
  }

  window.jetbotLab = {
    ready: () => send('jetbot:ready'),
    dispose,
    reportRequest(options) {
      let parsedPayload = {};
      if (options && typeof options.body === 'string') {
        try { parsedPayload = JSON.parse(options.body); } catch { parsedPayload = {}; }
      }
      if (webhookUrl) {
        if (lmsReportingEnabled) {
          send('jetbot:report', { requestId: 0, payload: parsedPayload });
        }
        return fetch(webhookUrl, { ...options, signal: listeners.signal });
      }
      if (lmsReportingEnabled) {
        const requestId = ++reportSeq;
        return new Promise((resolve, reject) => {
          const timer = native.timeout(() => {
            pendingReports.delete(requestId);
            reject(new Error('Quá thời gian chờ phản hồi từ hệ thống giáo viên.'));
          }, 15000);
          pendingReports.set(requestId, { resolve, reject, timer });
          send('jetbot:report', { requestId, payload: parsedPayload });
        });
      }
      return Promise.reject(new Error('Nhà trường chưa bật kết nối báo cáo. Bài chưa được gửi cho giáo viên.'));
    },
  };
  window.addEventListener('message', (event) => {
    if (event.source !== parent || (parentOrigin !== '*' && event.origin !== parentOrigin) || event.data?.channel !== channel) return;
    if (event.data.type === 'jetbot:dispose') dispose();
    if (event.data.type === 'jetbot:report-result') {
      const pending = pendingReports.get(event.data.requestId);
      if (pending) {
        native.clearTimeout(pending.timer);
        pendingReports.delete(event.data.requestId);
        if (event.data.ok) {
          pending.resolve({ ok: true, status: 200, json: async () => event.data.data || { result: 'success' } });
        } else {
          pending.reject(new Error(event.data.error || 'Không gửi được báo cáo tới giáo viên.'));
        }
      }
      return;
    }
    if (initialized && !disposed && event.data.type === 'jetbot:theme') applyTheme(event.data.theme);
    if (initialized && !disposed && event.data.type === 'jetbot:lesson') selectLesson(event.data.lesson);
    if (event.data.type === 'jetbot:init' && !initialized && !disposed) {
      initialized = true;
      applyTheme(event.data.theme);
      const configuredUrl = event.data.webhookUrl;
      if (typeof configuredUrl === 'string' && /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(configuredUrl)) webhookUrl = configuredUrl;
      lmsReportingEnabled = Boolean(event.data.lmsReportingEnabled);
      const submit = document.getElementById('btn-submit-report');
      if (submit && !webhookUrl && !lmsReportingEnabled) {
        submit.disabled = true;
        submit.title = 'Nhà trường chưa bật kết nối nộp báo cáo.';
      } else if (submit) {
        submit.disabled = false;
        submit.title = 'Nộp bài và gửi thông báo tới giáo viên bộ môn';
      }
      const storage = event.data.storage;
      if (storage && typeof storage === 'object' && !Array.isArray(storage)) {
        data = new Map(Object.entries(storage).filter(([key, value]) => key.startsWith('jetbot_') && typeof value === 'string'));
      }
      window.dispatchEvent(new Event('jetbot:init'));
      selectLesson(event.data.lesson);
    }
  });
  document.getElementById('lesson-select')?.addEventListener('change', (event) => {
    send('jetbot:lesson', { lesson: event.target.value });
  });
  window.addEventListener('pagehide', dispose);
  window.addEventListener('error', () => send('jetbot:error'));
  window.addEventListener('unhandledrejection', () => send('jetbot:error'));
})();
