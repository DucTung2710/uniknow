import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Bot, CheckCheck, Code2, Cpu, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { LabCompletionReport, LabKind } from '../../types';
import { fetchTeacherLabReports, markTeacherLabReportsRead } from '../../utils/labReportsApi';

const LAB_LABELS: Record<LabKind, string> = {
  jetbot: 'Robot JetBot',
  python: 'Lập trình Python',
  logic3d: 'Mạch số 3D',
};

const LAB_BADGE_CLASSES: Record<LabKind, string> = {
  jetbot: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  python: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300',
  logic3d: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
};

export function LabReportsPanel() {
  const { currentUser, classrooms, addToast } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LabCompletionReport[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [labFilter, setLabFilter] = useState<'all' | LabKind>('all');
  const [classFilter, setClassFilter] = useState('');
  const [expandedCodeId, setExpandedCodeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!currentUser || (currentUser.role !== 'TEACHER' && currentUser.role !== 'SUPER_ADMIN')) return;
    try {
      const data = await fetchTeacherLabReports();
      setItems(data.items);
      setUnreadCount(data.unreadCount);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được thông báo phòng Lab.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const handleMarkAllRead = async () => {
    if (busy || unreadCount === 0) return;
    setBusy(true);
    try {
      await markTeacherLabReportsRead();
      if (currentUser) {
        setItems((prev) =>
          prev.map((item) =>
            item.readByTeacherIds.includes(currentUser.id)
              ? item
              : { ...item, readByTeacherIds: [...item.readByTeacherIds, currentUser.id] },
          ),
        );
      }
      setUnreadCount(0);
      addToast('success', 'Đã đánh dấu đã đọc', 'Tất cả thông báo hoàn thành bài Lab đã được cập nhật.');
    } catch (err) {
      addToast('error', 'Chưa cập nhật được', err instanceof Error ? err.message : 'Thử lại sau.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkOneRead = async (reportId: string) => {
    if (!currentUser) return;
    try {
      await markTeacherLabReportsRead([reportId]);
      setItems((prev) =>
        prev.map((item) =>
          item.id === reportId && !item.readByTeacherIds.includes(currentUser.id)
            ? { ...item, readByTeacherIds: [...item.readByTeacherIds, currentUser.id] }
            : item,
        ),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch { /* Ignore single read error; polling will reconcile. */ }
  };

  const visibleRows = items.filter((item) => {
    if (labFilter !== 'all' && item.labKind !== labFilter) return false;
    if (classFilter && !item.classroomIds.includes(classFilter)) return false;
    return true;
  });

  const teacherRooms = classrooms.filter((room) => !room.isArchived);

  return (
    <section className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 font-bold text-emerald-800 dark:text-emerald-300 cursor-pointer"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        <span>Thông báo Phòng Lab · {unreadCount > 0 ? `Mới (${unreadCount})` : `Tổng (${items.length})`}</span>
      </button>

      {open && (
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 dark:bg-zinc-900 dark:border-zinc-700">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Thông báo hoàn thành thực hành Lab ({visibleRows.length})</h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Tự động ghi nhận khi học sinh hoàn thành bài trên JetBot, Python hoặc Mạch số 3D thuộc bộ môn của bạn.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Tải lại
              </button>
              <button
                type="button"
                disabled={busy || unreadCount === 0}
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 text-white px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Đánh dấu đã đọc ({unreadCount})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Lọc theo phòng Lab"
              value={labFilter}
              onChange={(e) => setLabFilter(e.target.value as 'all' | LabKind)}
              className="rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-xs dark:bg-zinc-800"
            >
              <option value="all">Tất cả phòng Lab</option>
              <option value="jetbot">Robot JetBot</option>
              <option value="python">Lập trình Python</option>
              <option value="logic3d">Mạch số 3D</option>
            </select>

            <select
              aria-label="Lọc thông báo Lab theo lớp"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-xs dark:bg-zinc-800"
            >
              <option value="">Tất cả lớp</option>
              {teacherRooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.className}
                </option>
              ))}
            </select>
          </div>

          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          {loading ? (
            <p role="status" className="text-xs text-stone-500">Đang tải thông báo phòng Lab…</p>
          ) : visibleRows.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-zinc-400">Chưa có bài thực hành Lab nào được gửi tới bộ môn của bạn.</p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {visibleRows.map((item) => {
                const isUnread = Boolean(currentUser && !item.readByTeacherIds.includes(currentUser.id));
                const Icon = item.labKind === 'jetbot' ? Bot : item.labKind === 'python' ? Code2 : Cpu;
                return (
                  <article
                    key={item.id}
                    className={`rounded-xl border p-3 space-y-2 transition-colors ${
                      isUnread
                        ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/20'
                        : 'border-stone-200 dark:border-zinc-700 bg-stone-50/50 dark:bg-zinc-800/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${LAB_BADGE_CLASSES[item.labKind]}`}>
                            <Icon className="w-3 h-3" aria-hidden="true" />
                            {LAB_LABELS[item.labKind]}
                          </span>
                          <strong className="text-sm">{item.studentName}</strong>
                          {item.classroomNames.length > 0 && (
                            <span className="text-xs text-stone-600 dark:text-zinc-300">
                              · {item.classroomNames.join(', ')}
                            </span>
                          )}
                          {isUnread && (
                            <span className="rounded-full bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-bold">
                              Mới
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
                          {item.lessonTitle} — {item.status}
                          {item.scoreLabel ? ` (${item.scoreLabel})` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-zinc-400">
                        <span>{new Date(item.submittedAt).toLocaleString('vi-VN')}</span>
                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => void handleMarkOneRead(item.id)}
                            className="rounded border border-stone-300 dark:border-zinc-600 px-2 py-1 text-[11px] font-semibold hover:bg-white dark:hover:bg-zinc-700 cursor-pointer"
                          >
                            Đã đọc
                          </button>
                        )}
                        {item.code && (
                          <button
                            type="button"
                            onClick={() => setExpandedCodeId((prev) => (prev === item.id ? null : item.id))}
                            className="rounded border border-stone-300 dark:border-zinc-600 px-2 py-1 text-[11px] font-semibold hover:bg-white dark:hover:bg-zinc-700 cursor-pointer"
                          >
                            {expandedCodeId === item.id ? 'Ẩn code' : 'Xem code'}
                          </button>
                        )}
                      </div>
                    </div>
                    {expandedCodeId === item.id && item.code && (
                      <pre className="rounded-lg bg-slate-900 text-slate-100 p-3 text-xs font-mono overflow-x-auto max-h-56">
                        {item.code}
                      </pre>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
