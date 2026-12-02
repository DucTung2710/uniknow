import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, Bot, Camera, Code2, FlaskConical, Gamepad2, Info, Maximize, Minimize, Radar, RotateCcw, RotateCw, Route, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import './lab.css';

const SMALL_SCREEN = '(max-width: 900px)';
const LAB_URL = '/labs/jetbotsim/index.html';
const LESSONS = [
  { id: 'lesson1', title: 'Di chuyển cơ bản', short: 'Di chuyển', icon: Code2, description: 'Viết lệnh đầu tiên, điều khiển robot tiến, lùi và rẽ.' },
  { id: 'lesson2', title: 'Điều khiển tay cầm', short: 'Tay cầm', icon: Gamepad2, description: 'Kết nối tay cầm ảo và đưa JetBot qua những mê cung.' },
  { id: 'lesson3', title: 'Khám phá LiDAR', short: 'LiDAR', icon: Radar, description: 'Đọc khoảng cách và giúp robot tự tránh vật cản.' },
  { id: 'lesson4', title: 'Camera & AI', short: 'Camera AI', icon: Camera, description: 'Thu thập hình ảnh, thử nghiệm và quan sát camera của robot.' },
  { id: 'lesson5', title: 'Bám làn đường', short: 'Bám làn', icon: Route, description: 'Tinh chỉnh điều khiển để robot tự đi theo đường đua.' },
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
  const [activeLesson, setActiveLesson] = useState('lesson1');
  const lesson = LESSONS.find((item) => item.id === activeLesson) || LESSONS[0];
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
  const enabled = !smallScreen || openOnSmallScreen;
  const storageKey = `uniknow:jetbot:${currentUser?.id || 'guest'}`;
  const channel = useMemo(() => Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16)).join('-'), [generation, storageKey]);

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
      // The sandbox has an opaque origin. Bind every message to this frame and mount.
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
      // Removing the frame also fires its pagehide cleanup and destroys its JS realm.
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
    setReportingEnabled(Boolean(webhookUrl));
    frame.contentWindow?.postMessage({ type: 'jetbot:init', channel: mountChannel, storage: readPracticeStorage(storageKey), webhookUrl, theme: resolvedTheme, lesson: activeLesson }, '*');
  };

  const toggleFullscreen = async () => {
    setFullscreenError('');
    try {
      if (document.fullscreenElement === workspaceRef.current) await document.exitFullscreen();
      else if (workspaceRef.current?.requestFullscreen) await workspaceRef.current.requestFullscreen();
      else setFullscreenError('Trình duyệt này chưa hỗ trợ toàn màn hình. Bạn có thể phóng to cửa sổ hoặc xoay ngang thiết bị.');
    } catch {
      setFullscreenError('Chưa mở được toàn màn hình. Hãy thử lại bằng nút Toàn màn hình.');
    }
  };

  return (
    <section className="lab-page" aria-labelledby="lab-title">
      <div className="lab-intro">
        <div className="lab-intro-copy">
          <p className="lab-eyebrow"><FlaskConical aria-hidden="true" size={13} /> HỌC QUA THỬ NGHIỆM</p>
          <h1 id="lab-title">Phòng Lab<span className="lab-title-tag">JetBot</span></h1>
          <p>Từ dòng lệnh đầu tiên đến robot tự hành.</p>
        </div>
        <div className="lab-intro-note"><span className="lab-intro-bot"><Bot aria-hidden="true" size={32} /></span><div><strong>Thử một ý tưởng.</strong><span>Chạy robot. Quan sát. Làm lại.</span></div><ArrowUpRight aria-hidden="true" size={19} /></div>
      </div>

      <details className="lab-guide">
        <summary><BookOpen aria-hidden="true" size={17} /><strong>Hướng dẫn nhanh</strong><span>Làm quen với robot trong 5 bước</span></summary>
        <ol>
          <li><strong>Chọn bài giảng:</strong> di chuyển cơ bản, tay cầm PS4, LiDAR, tránh vật cản hoặc bám làn đường.</li>
          <li><strong>Điều khiển:</strong> bấm vào sa bàn rồi dùng W/A/S/D hoặc phím mũi tên. Tay cầm ảo nằm trong bài 2.</li>
          <li><strong>Lập trình:</strong> sửa lệnh trong ô notebook, bấm Run hoặc Ctrl + Enter để chạy. Bấm Dừng để ngắt robot.</li>
          <li><strong>Thử nghiệm:</strong> thêm vật cản trên sa bàn, quan sát camera và LiDAR; dùng nút đặt lại vị trí để thử lại.</li>
          <li><strong>Bắt đầu lại:</strong> Tải lại mô phỏng khởi động lại phiên chạy. Khi nhà trường đã cấu hình kết nối, nút Nộp bài về GV gửi báo cáo tới Google Sheets của giáo viên.</li>
        </ol>
        <p>Notebook hỗ trợ các lệnh JetBot trong bài học. Camera và huấn luyện AI là mô phỏng để thực hành.</p>
      </details>

      <div ref={workspaceRef} className="lab-workspace">
        <div className="lab-toolbar">
          <div className="lab-workspace-title"><Bot aria-hidden="true" size={19} /><strong>Không gian thực hành</strong><span className={`lab-status lab-status-${enabled ? status : 'idle'}`} role="status">{!enabled ? 'Sẵn sàng' : status === 'ready' ? 'Đang hoạt động' : status === 'error' ? 'Chưa kết nối' : 'Đang khởi động…'}</span></div>
          <div className="lab-actions">
            <button type="button" onClick={reload} disabled={!enabled} aria-label="Tải lại mô phỏng"><RotateCcw aria-hidden="true" size={15} /><span>Tải lại</span></button>
            <button type="button" onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize aria-hidden="true" size={16} /> : <Maximize aria-hidden="true" size={16} />}{fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}</button>
          </div>
        </div>
        <div className="lab-lessons" role="group" aria-label="Chọn bài thực hành">
          {LESSONS.map((item, index) => <button key={item.id} type="button" className={activeLesson === item.id ? 'lab-lesson is-active' : 'lab-lesson'} aria-pressed={activeLesson === item.id} onClick={() => setActiveLesson(item.id)}>
            <span className="lab-lesson-number">0{index + 1}</span><item.icon aria-hidden="true" size={17} /><span>{item.short}</span>
          </button>)}
        </div>
        <div className="lab-lesson-caption"><strong>{lesson.title}</strong><span>{lesson.description}</span><span className="lab-lesson-count">BÀI {activeLesson.slice(-1)} / 5</span></div>
        {fullscreenError && <p className="lab-notice" role="status">{fullscreenError}</p>}
        {smallScreen && (
          <div className="lab-notice"><Smartphone aria-hidden="true" size={20} /><p>Mô phỏng cần không gian rộng. Hãy xoay ngang màn hình hoặc mở trên máy tính để thao tác thuận tiện hơn.</p></div>
        )}
        {!enabled ? (
          <div className="lab-mobile-start">
            <RotateCw aria-hidden="true" size={40} />
            <h2>Sẵn sàng cho một thử nghiệm?</h2>
            <p>Xoay ngang thiết bị để mở sa bàn. Bạn cũng có thể tiếp tục trên màn hình này và cuộn ngang khung mô phỏng.</p>
            <button type="button" onClick={() => setOpenOnSmallScreen(true)}>Vẫn mở mô phỏng</button>
          </div>
        ) : (
          <div className="lab-frame-area" aria-busy={status === 'loading'}>
            {status !== 'ready' && <div className="lab-frame-overlay" role={status === 'error' ? 'alert' : 'status'}>
              <div className="lab-loading-preview" aria-hidden="true"><div><i /><i /><i /><i /></div><div><Bot size={40} /></div></div>
              <p>{status === 'error' ? error : 'Đang chuẩn bị sa bàn JetBot…'}</p>
              {status === 'error' && <button type="button" onClick={reload}>Thử tải lại</button>}
            </div>}
            <iframe
              key={channel}
              ref={frameRef}
              src={`${LAB_URL}#${channel}`}
              title="Mô phỏng JetBot — Phòng Lab"
              sandbox="allow-scripts allow-modals"
              allow="gamepad; fullscreen"
              allowFullScreen
              onLoad={(event) => void initializeFrame(event.currentTarget, channel)}
              onError={() => { setStatus('error'); setError('Không tải được mô phỏng. Hãy kiểm tra kết nối và tải lại.'); }}
            />
          </div>
        )}
        <div className="lab-workspace-footer"><span><Code2 aria-hidden="true" size={14} /> Học bằng cách làm</span><span><Info aria-hidden="true" size={13} />{reportingEnabled ? 'Đã kết nối báo cáo với giáo viên' : 'Chế độ thực hành · Chưa bật nộp báo cáo'}</span></div>
      </div>
    </section>
  );
}
