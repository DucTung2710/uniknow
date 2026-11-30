import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { exportSession, freshSession, parseSession, pauseSession, remainingTime, resetSession, startSession, type FocusSessionState } from './focusSessionState';
import './focusSession.css';

function loadSession(key: string) {
  try {
    const raw = localStorage.getItem(key);
    const state = parseSession(raw);
    return { state: state ?? freshSession(), issue: raw && !state ? 'invalid' : '' };
  } catch {
    return { state: freshSession(), issue: 'unavailable' };
  }
}

export const FocusSession: React.FC<{ userId: string }> = ({ userId }) => {
  const storageKey = `dl_focus_session_v1:${userId}`;
  const [loaded] = useState(() => loadSession(storageKey));
  const [session, setSession] = useState<FocusSessionState>(loaded.state);
  const [storageIssue, setStorageIssue] = useState(loaded.issue);
  const [now, setNow] = useState(Date.now);
  const [announcement, setAnnouncement] = useState('');
  const edited = useRef(false);
  const remaining = remainingTime(session, now);
  const running = session.endsAt !== null && remaining > 0;
  const finished = remaining === 0;
  const seconds = Math.ceil(remaining / 1000);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  useEffect(() => {
    if (session.endsAt === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [session.endsAt]);

  useEffect(() => {
    if (session.endsAt !== null && remaining === 0) {
      edited.current = true;
      setSession((state) => pauseSession(state, Date.now()));
      setAnnouncement('Đã hoàn thành phiên tập trung. Hãy nghỉ một chút nhé!');
    }
  }, [remaining, session.endsAt]);

  useEffect(() => {
    if (!edited.current || loaded.issue === 'invalid') return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(session));
      setStorageIssue('');
    } catch { setStorageIssue('unavailable'); }
  }, [session, storageKey, loaded.issue]);

  const update = (next: FocusSessionState) => {
    edited.current = true;
    setNow(Date.now());
    setSession(next);
  };

  const downloadNotes = () => {
    try {
      const url = URL.createObjectURL(new Blob([exportSession(session)], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ghi-chu-tap-trung.txt';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setAnnouncement('Đã xuất ghi chú thành tệp văn bản.');
    } catch { setAnnouncement('Chưa thể xuất tệp. Bạn có thể chọn và sao chép ghi chú bên dưới.'); }
  };

  return (
    <section aria-label="Góc tập trung" className="focus-session">
      <div className="focus-session-toolbar">
        <div className="focus-session-label"><Timer size={20} aria-hidden="true" /><div><strong>Góc tập trung</strong><span>Một việc nhỏ, trọn một nhịp học.</span></div></div>
        <fieldset className="focus-session-durations" disabled={running}>
          <legend className="sr-only">Thời lượng phiên tập trung</legend>
          {([15, 25] as const).map((minutes) => <button key={minutes} type="button" aria-pressed={session.durationMinutes === minutes} onClick={() => update(resetSession(session, minutes))}>{minutes} phút</button>)}
        </fieldset>
        <span className="focus-session-clock" role="timer" aria-label={`Còn ${Math.floor(seconds / 60)} phút ${seconds % 60} giây`}>{clock}</span>
        <div className="focus-session-actions">
          <button type="button" className="focus-session-primary" onClick={() => {
            const next = running ? pauseSession(session, Date.now()) : startSession(session, Date.now());
            update(next);
            setAnnouncement(running ? 'Đã tạm dừng phiên tập trung.' : 'Bắt đầu phiên tập trung.');
          }}>{running ? <Pause size={16} /> : <Play size={16} />}{running ? 'Tạm dừng' : finished ? 'Học tiếp' : session.remainingMs < session.durationMinutes * 60000 ? 'Tiếp tục' : 'Bắt đầu'}</button>
          <button type="button" aria-label="Đặt lại đồng hồ, giữ nguyên mục tiêu và ghi chú" title="Đặt lại đồng hồ, giữ ghi chú" onClick={() => { update(resetSession(session)); setAnnouncement('Đã đặt lại đồng hồ. Ghi chú vẫn được giữ nguyên.'); }}><RotateCcw size={17} /></button>
        </div>
      </div>
      <details className="focus-session-details">
        <summary>Mục tiêu & ghi chú <span>{session.goal || 'Bạn muốn hoàn thành điều gì?'}</span></summary>
        <div className="focus-session-fields">
          <label>Mục tiêu phiên này<input value={session.goal} maxLength={200} placeholder="Ví dụ: ôn xong định luật Newton" onChange={(event) => update({ ...session, goal: event.target.value })} /></label>
          <label>Ghi chú của bạn<textarea value={session.notes} maxLength={20000} rows={4} placeholder="Điều đã hiểu, câu hỏi còn vướng…" onChange={(event) => update({ ...session, notes: event.target.value })} /></label>
          <p className="text-[11px] text-[#596e74] dark:text-[#B1C3C5]">Ghi chú lưu theo ID tài khoản trên trình duyệt này, không được mã hóa. Không lưu thông tin nhạy cảm khi dùng trình duyệt chung.</p>
          <div className="focus-session-note-footer"><p>{storageIssue === 'invalid' ? 'Dữ liệu cũ không hợp lệ nên chưa được ghi đè. Hãy xuất ghi chú mới để giữ lại.' : storageIssue ? 'Không thể lưu trên trình duyệt này. Hãy xuất ghi chú trước khi rời trang.' : 'Lưu riêng trên trình duyệt này, không đồng bộ. Đặt lại đồng hồ không xóa ghi chú.'}</p><button type="button" onClick={downloadNotes}><Download size={16} />Xuất ghi chú</button></div>
        </div>
      </details>
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
      {storageIssue && <p className="focus-session-storage-warning" role="status">Chưa thể tự lưu ghi chú. Mở “Mục tiêu & ghi chú” để xuất bản sao.</p>}
    </section>
  );
};
