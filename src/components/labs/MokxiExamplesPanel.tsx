import React, { useEffect, useMemo, useState } from 'react';
import { LoaderCircle, Search } from 'lucide-react';
import {
  fetchMokxiExamplesIndex, filterMokxiExamples, MOKXI_EXAMPLE_LEVEL_LABELS,
  MOKXI_EXAMPLE_TOPIC_LABELS, type MokxiExampleLevel, type MokxiExampleMeta,
} from './mokxiExamplesLoader';

interface MokxiExamplesPanelProps {
  active: boolean;
  loadingId: string | null;
  loadedId: string | null;
  loadError: string;
  onLoad: (meta: MokxiExampleMeta) => Promise<void>;
}
const inputClass = 'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-xs text-slate-800 dark:text-slate-100';

export const MokxiExamplesPanel: React.FC<MokxiExamplesPanelProps> = ({ active, loadingId, loadedId, loadError, onLoad }) => {
  const [examples, setExamples] = useState<MokxiExampleMeta[] | null>(null);
  const [indexError, setIndexError] = useState('');
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<MokxiExampleLevel | 'all'>('all');
  const [topic, setTopic] = useState('all');
  const [limit, setLimit] = useState(30);
  useEffect(() => {
    if (!active || examples) return;
    let cancelled = false;
    setIndexError('');
    fetchMokxiExamplesIndex().then((data) => { if (!cancelled) setExamples(data); })
      .catch((error: unknown) => { if (!cancelled) setIndexError(error instanceof Error ? error.message : 'Không tải được danh mục.'); });
    return () => { cancelled = true; };
  }, [active, examples, retry]);
  const filtered = useMemo(() => filterMokxiExamples(examples ?? [], query, level, topic), [examples, query, level, topic]);
  const topics = useMemo(() => [...new Set(examples?.flatMap((e) => e.topics) ?? [])]
    .sort((a, b) => (MOKXI_EXAMPLE_TOPIC_LABELS[a] ?? a).localeCompare(MOKXI_EXAMPLE_TOPIC_LABELS[b] ?? b, 'vi')), [examples]);

  return (
    <section className="uiv-hud-card space-y-3" aria-label="Ví dụ mạch Mokxi" aria-busy={Boolean(loadingId)}>
      <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">Thư viện ví dụ Mokxi</div>
      <div className="relative">
        <Search className="absolute left-2 top-2.5 w-3.5 h-3.5 text-slate-400" />
        <input aria-label="Tìm ví dụ" type="search" value={query} placeholder="Tìm ví dụ (OLED, 555, Arduino…)"
          onChange={(e) => { setQuery(e.target.value); setLimit(30); }} className={`${inputClass} pl-7`} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Cấp độ ví dụ" value={level} onChange={(e) => { setLevel(e.target.value as MokxiExampleLevel | 'all'); setLimit(30); }} className={inputClass}>
          <option value="all">Mọi cấp độ</option>
          {Object.entries(MOKXI_EXAMPLE_LEVEL_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select aria-label="Chủ đề ví dụ" value={topic} onChange={(e) => { setTopic(e.target.value); setLimit(30); }} className={inputClass}>
          <option value="all">Mọi chủ đề</option>
          {topics.map((id) => <option key={id} value={id}>{MOKXI_EXAMPLE_TOPIC_LABELS[id] ?? id}</option>)}
        </select>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Nạp ví dụ để thay bàn mạch hiện tại. Bo mạch dùng code mẫu mặc định. Bàn mạch tối đa 9 linh kiện / 24 dây. Ví dụ vượt giới hạn sẽ không được nạp.</p>
      {!examples && !indexError && <p role="status" className="text-xs">Đang tải danh mục ví dụ…</p>}
      {indexError && <div role="alert" className="text-xs text-red-600">{indexError} <button type="button" onClick={() => setRetry((n) => n + 1)} className="underline cursor-pointer">Thử lại</button></div>}
      {loadError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{loadError}</p>}
      {examples && <p role="status" className="text-[11px] text-slate-600 dark:text-slate-300">{filtered.length} / {examples.length} ví dụ · Hiển thị {Math.min(limit, filtered.length)}</p>}
      <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
        {examples && filtered.length === 0 && <p className="py-5 text-xs text-center">Không tìm thấy ví dụ phù hợp.</p>}
        {filtered.slice(0, limit).map((meta) => (
          <button type="button" key={meta.id} disabled={Boolean(loadingId)} onClick={() => void onLoad(meta)}
            aria-pressed={loadedId === meta.id} title={`${meta.nameEn} — ${meta.line}`}
            className={`w-full text-left rounded-xl border p-2.5 space-y-1 cursor-pointer disabled:opacity-60 disabled:cursor-wait transition-colors ${loadedId === meta.id ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 hover:border-emerald-500'}`}>
            <span className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
              {loadingId === meta.id && <LoaderCircle className="w-3.5 h-3.5 animate-spin shrink-0" />}{meta.name}
            </span>
            <span className="block text-[10px] text-slate-500 dark:text-slate-400">{meta.nameEn}</span>
            <span className="block text-[10px] text-slate-600 dark:text-slate-300">{MOKXI_EXAMPLE_LEVEL_LABELS[meta.level]} · {meta.partCount} linh kiện · {meta.wireCount} dây</span>
            <span className="block text-[10px] text-emerald-700 dark:text-emerald-400">{loadingId === meta.id ? 'Đang nạp ví dụ…' : loadedId === meta.id ? 'Đã nạp vào bàn mạch' : meta.topics.map((id) => MOKXI_EXAMPLE_TOPIC_LABELS[id] ?? id).join(' · ')}</span>
          </button>
        ))}
      </div>
      {filtered.length > limit && <button type="button" onClick={() => setLimit((n) => n + 30)} className="uiv-keycap-btn w-full">Xem thêm</button>}
    </section>
  );
};
