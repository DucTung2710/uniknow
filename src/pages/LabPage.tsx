import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Camera, Code2, Cpu, Gamepad2, Loader2, Maximize, Minimize, Radar, RotateCcw, RotateCw, Route, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { readActiveLabFromHash, type ActiveLabKind } from '../utils/hashRouter';
import { submitLabReport } from '../utils/labReportsApi';
import './lab.css';
import '../components/labs/uiverseLabControls.css';

const DigitalLogicLab3D = lazy(() =>
  import('../components/labs/DigitalLogicLab3D').then((m) => ({ default: m.DigitalLogicLab3D }))
);
const PythonLabPanel = lazy(() =>
  import('../components/labs/PythonLabPanel').then((m) => ({ default: m.PythonLabPanel }))
);

const LAB_TABS: Array<{ id: ActiveLabKind; code: string; label: string; tone: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'jetbot', code: '01', label: 'Robot JetBot', tone: 'amber', icon: Bot },
  { id: 'logic3d', code: '02', label: 'Mạch số 3D', tone: 'emerald', icon: Cpu },
  { id: 'python', code: '03', label: 'Lập trình Python', tone: 'python', icon: Code2 },
];

const SMALL_SCREEN = '(max-width: 900px)';
const LAB_URL = '/labs/jetbotsim/index.html';
const LESSONS = [
  { id: 'lesson1', title: 'Di chuyển cơ bản', short: 'Di chuyển', icon: Code2 },
  { id: 'lesson2', title: 'Điều khiển tay cầm', short: 'Tay cầm', icon: Gamepad2 },
  { id: 'lesson3', title: 'Khám phá LiDAR', short: 'LiDAR', icon: Radar },
  { id: 'lesson4', title: 'Camera & AI', short: 'Camera AI', icon: Camera },
  { id: 'lesson5', title: 'Bám làn đường', short: 'Bám làn', icon: Route },
];

function readPracticeStorage(key: string): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.fromEntries(Object.entries(value).filter(([name, item]) =>
        name.startsWith('jetbot_') && typeof item === 'string' && item.length <= 200_000,
      )) as Record<string, string>;
    }
  } catch { /* Private browsing can disable storage; practice still works. */ }
  return {};
}

export function LabPage() {
  const { currentUser, resolvedTheme } = useApp();
  const [activeLab, setActiveLab] = useState<ActiveLabKind>(() => {
    try {
      return readActiveLabFromHash(window.location.hash || '') || 'jetbot';
    } catch {}
    return 'jetbot';
  });
  const [activeLesson, setActiveLesson] = useState('lesson1');
  const [smallScreen, setSmallScreen] = useState(() => window.matchMedia(SMALL_SCREEN).matches);
  const [openOnSmallScreen, setOpenOnSmallScreen] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  const [reportingEnabled, setReportingEnabled] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const enabled = activeLab === 'jetbot' && (!smallScreen || openOnSmallScreen);
  const storageKey = `uniknow:jetbot:${currentUser?.id || 'guest'}`;
  const channel = useMemo(() => Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16)).join('-'), [generation, storageKey]);

  useEffect(() => {
    const sync = () => setActiveLab(readActiveLabFromHash(window.location.hash) || 'jetbot');
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('popstate', sync); };
  }, []);

  useEffect(() => {
    const media = window.matchMedia(SMALL_SCREEN);
    const update = () => setSmallScreen(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    setStatus('loading');
    setError('');
    const timer = window.setTimeout(() => {
      setStatus('error');
      setError('Mô phỏng chưa khởi động được. Hãy kiểm tra kết nối và thử tải lại.');
    }, 20_000);
    const receive = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || event.origin !== 'null' || event.data?.channel !== channel) return;
      if (event.data.type === 'jetbot:ready') {
        window.clearTimeout(timer);
        setStatus('ready');
      } else if (event.data.type === 'jetbot:lesson' && LESSONS.some((item) => item.id === event.data.lesson)) {
        setActiveLesson(event.data.lesson);
      } else if (event.data.type === 'jetbot:error') {
        window.clearTimeout(timer);
        setStatus('error');
        setError('Không khởi tạo được mô phỏng. Hãy thử tải lại hoặc dùng trình duyệt khác.');
      } else if (event.data.type === 'jetbot:report') {
        const requestId = Number(event.data.requestId) || 0;
        const payload = event.data.payload && typeof event.data.payload === 'object'
          ? (event.data.payload as Record<string, unknown>)
          : {};
        if (!currentUser) {
          if (requestId > 0) {
            frameRef.current?.contentWindow?.postMessage({
              type: 'jetbot:report-result',
              channel,
              requestId,
              ok: false,
              error: 'Bạn cần đăng nhập tài khoản học sinh để gửi báo cáo về giáo viên.',
            }, '*');
          }
          return;
        }
        const lesson = typeof payload.lesson === 'string' && payload.lesson.trim() ? payload.lesson.trim() : activeLesson;
        const statusText = typeof payload.status === 'string' && payload.status.trim() ? payload.status.trim() : 'Hoàn thành thực hành JetBot';
        void submitLabReport({
          labKind: 'jetbot',
          lessonId: activeLesson,
          lessonTitle: lesson,
          status: statusText,
          durationSec: typeof payload.duration === 'number' ? payload.duration : undefined,
          runCount: typeof payload.runCount === 'number' ? payload.runCount : undefined,
          code: typeof payload.code === 'string' ? payload.code : undefined,
        }).then((res) => {
          if (requestId > 0) {
            const targetLabel = res.classroomNames.length > 0
              ? `${res.classroomNames.join(', ')} (${res.deliveredCount} GV)`
              : 'Hệ thống LMS (chưa vào lớp)';
            frameRef.current?.contentWindow?.postMessage({
              type: 'jetbot:report-result',
              channel,
              requestId,
              ok: true,
              data: { result: 'success', sheet: targetLabel, deliveredCount: res.deliveredCount },
            }, '*');
          }
        }).catch((err) => {
          if (requestId > 0) {
            frameRef.current?.contentWindow?.postMessage({
              type: 'jetbot:report-result',
              channel,
              requestId,
              ok: false,
              error: err instanceof Error ? err.message : 'Không gửi được báo cáo về giáo viên.',
            }, '*');
          }
        });
      } else if (event.data.type === 'jetbot:storage') {
        const { key, value } = event.data;
        if (typeof key !== 'string' || !key.startsWith('jetbot_') || key.length > 100 ||
            (value !== null && (typeof value !== 'string' || value.length > 200_000))) return;
        const snapshot = readPracticeStorage(storageKey);
        if (value === null) delete snapshot[key];
        else snapshot[key] = value;
        try { localStorage.setItem(storageKey, JSON.stringify(snapshot)); } catch { /* In-memory fallback in the frame. */ }
      }
    };
    window.addEventListener('message', receive);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('message', receive);
      frameRef.current?.contentWindow?.postMessage({ type: 'jetbot:dispose', channel }, '*');
    };
  }, [channel, enabled, storageKey]);

  useEffect(() => {
    if (status !== 'ready') return;
    frameRef.current?.contentWindow?.postMessage({ type: 'jetbot:theme', channel, theme: resolvedTheme }, '*');
  }, [channel, resolvedTheme, status]);

  useEffect(() => {
    if (status !== 'ready') return;
    frameRef.current?.contentWindow?.postMessage({ type: 'jetbot:lesson', channel, lesson: activeLesson }, '*');
  }, [channel, activeLesson, status]);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === workspaceRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const reload = () => {
    setStatus('loading');
    setError('');
    setGeneration((value) => value + 1);
  };

  const initializeFrame = async (frame: HTMLIFrameElement, mountChannel: string) => {
    let webhookUrl = '';
    try {
      const response = await fetch('/api/labs/jetbot-config', { cache: 'no-store' });
      if (response.ok) {
        const config = await response.json();
        if (config.reportingEnabled && typeof config.webhookUrl === 'string') webhookUrl = config.webhookUrl;
      }
    } catch { /* Standalone preview remains usable without a backend. */ }
    if (!frame.isConnected || frame !== frameRef.current) return;
    const lmsReportingEnabled = Boolean(currentUser);
    setReportingEnabled(Boolean(webhookUrl) || lmsReportingEnabled);
    frame.contentWindow?.postMessage({ type: 'jetbot:init', channel: mountChannel, storage: readPracticeStorage(storageKey), webhookUrl, lmsReportingEnabled, theme: resolvedTheme, lesson: activeLesson }, '*');
  };

  const toggleFullscreen = async () => {
    setFullscreenError('');
    try {
      if (document.fullscreenElement === workspaceRef.current) await document.exitFullscreen();
      else if (workspaceRef.current?.requestFullscreen) await workspaceRef.current.requestFullscreen();
      else setFullscreenError('Trình duyệt chưa hỗ trợ toàn màn hình.');
    } catch {
      setFullscreenError('Chưa mở được toàn màn hình.');
    }
  };

  return (
    <section className="lab-page" aria-labelledby="lab-title">
      <link rel="stylesheet" href="/labs/lab-buttons.css" />
      <div ref={workspaceRef} className="lab-workspace">
        <div className="lab-toolbar">
          <div className="lab-workspace-title">
            <span className="lab-bot-badge" aria-hidden="true">
              {activeLab === 'logic3d' ? <Cpu size={18} /> : activeLab === 'python' ? <Code2 size={18} /> : <Bot size={18} />}
            </span>
            <h1 id="lab-title">
              {activeLab === 'logic3d' ? 'Phòng Lab · Mạch số 3D' : activeLab === 'python' ? 'Phòng Lab · Lập trình Python' : 'Phòng Lab · JetBot'}
            </h1>
            {activeLab === 'jetbot' && (
              <>
                <span className={`lab-status lab-status-${enabled ? status : 'idle'}`} role="status">
                  {!enabled ? 'Sẵn sàng' : status === 'ready' ? 'Đang hoạt động' : status === 'error' ? 'Chưa kết nối' : 'Đang khởi động…'}
                </span>
                {reportingEnabled && <span className="lab-report-pill">Đã kết nối GV</span>}
              </>
            )}
          </div>

          <div className="uiv-lab-switcher" role="tablist" aria-label="Chọn phòng thí nghiệm">
            {LAB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeLab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-tone={tab.tone}
                  onClick={() => {
                    setActiveLab(tab.id);
                    try { window.history.replaceState(window.history.state, '', `#/phong-lab?lab=${tab.id}`); } catch { /* Tab works without history permission. */ }
                  }}
                  className={isActive ? 'uiv-lab-tab is-active' : 'uiv-lab-tab'}
                >
                  <span className="uiv-tab-badge">{tab.code}</span>
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="lab-actions">
            {activeLab === 'jetbot' && (
              <>
                <span className="lab-keys-hint" aria-hidden="true">
                  <kbd>W A S D</kbd>
                  <kbd>Ctrl ↵</kbd>
                </span>
                <button type="button" onClick={reload} disabled={!enabled} aria-label="Tải lại mô phỏng">
                  <RotateCcw aria-hidden="true" size={14} />
                  <span>Tải lại</span>
                </button>
              </>
            )}
            <button type="button" onClick={() => void toggleFullscreen()}>
              {fullscreen ? <Minimize aria-hidden="true" size={15} /> : <Maximize aria-hidden="true" size={15} />}
              <span>{fullscreen ? 'Thu gọn' : 'Toàn màn hình'}</span>
            </button>
          </div>
        </div>

        {fullscreenError && activeLab !== 'jetbot' && <p className="lab-notice" role="status">{fullscreenError}</p>}
        {activeLab === 'jetbot' ? (
          <>
            <div className="lab-lessons" role="group" aria-label="Chọn bài thực hành">
              {LESSONS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.title}
                  className={activeLesson === item.id ? 'lab-lesson is-active' : 'lab-lesson'}
                  aria-pressed={activeLesson === item.id}
                  onClick={() => setActiveLesson(item.id)}
                >
                  <span className="lab-lesson-number">0{index + 1}</span>
                  <item.icon aria-hidden="true" size={16} />
                  <span>{item.short}</span>
                </button>
              ))}
            </div>

            {fullscreenError && <p className="lab-notice" role="status">{fullscreenError}</p>}
            {smallScreen && (
              <div className="lab-notice">
                <Smartphone aria-hidden="true" size={18} />
                <p>Xoay ngang màn hình hoặc mở trên máy tính để thao tác thuận tiện hơn.</p>
              </div>
            )}

            {!enabled ? (
              <div className="lab-mobile-start">
                <RotateCw aria-hidden="true" size={36} />
                <h2>Mở sa bàn JetBot</h2>
                <p>Xoay ngang thiết bị để xem song song mã lệnh và sa bàn.</p>
                <button type="button" onClick={() => setOpenOnSmallScreen(true)}>Mở mô phỏng</button>
              </div>
            ) : (
              <div className="lab-frame-area" aria-busy={status === 'loading'}>
                {status !== 'ready' && (
                  <div className="lab-frame-overlay" role={status === 'error' ? 'alert' : 'status'}>
                    <div className="lab-loading-preview" aria-hidden="true">
                      <div><i /><i /><i /></div>
                      <div><Bot size={36} /></div>
                    </div>
                    <p>{status === 'error' ? error : 'Đang chuẩn bị sa bàn JetBot…'}</p>
                    {status === 'error' && <button type="button" onClick={reload}>Thử tải lại</button>}
                  </div>
                )}
                <iframe
                  key={channel}
                  ref={frameRef}
                  src={`${LAB_URL}#${channel}`}
                  title="Mô phỏng JetBot — Phòng Lab"
                  sandbox="allow-scripts allow-modals"
                  allow="gamepad; fullscreen"
                  allowFullScreen
                  onLoad={(event) => void initializeFrame(event.currentTarget, channel)}
                  onError={() => { setStatus('error'); setError('Không tải được mô phỏng.'); }}
                />
              </div>
            )}
          </>
        ) : (
          <Suspense
            fallback={
              <div className="min-h-[480px] flex items-center justify-center gap-2 text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                <Loader2 className="w-4 h-4 animate-spin" />
                {activeLab === 'python' ? 'Đang mở phòng thực hành Python…' : 'Đang khởi tạo không gian 3D WebGL...'}
              </div>
            }
          >
            {activeLab === 'python' ? <PythonLabPanel key={currentUser?.id || 'guest'} userId={currentUser?.id || 'guest'} /> : <DigitalLogicLab3D />}
          </Suspense>
        )}
      </div>
    </section>
  );
}
