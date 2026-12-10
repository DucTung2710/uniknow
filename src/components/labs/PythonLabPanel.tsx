import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Code2, Download, Play, RotateCcw, Search, Send, Square, Terminal } from 'lucide-react';
import { PYTHON_FREE_CODE, PYTHON_LAB_EXERCISES, PYTHON_LEVEL_LABELS, normalizePythonOutput, type PythonLabLevel } from './pythonLabExercises';
import { PythonLabRunner, type PythonRunResult, type PythonRunPhase } from './pythonLabRunner';
import { pythonLabStorageKey, readPythonLabProgress, type PythonLabProgress } from './pythonLabStorage';
import { submitLabReport } from '../../utils/labReportsApi';
import libraryPolicy from '../../../public/labs/python/library-policy.json';
import './pythonLab.css';

interface CaseResult { result: PythonRunResult; input: string; expected?: string; passed?: boolean; index: number }
const searchText = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const PYTHON_TOPICS = [...new Set(PYTHON_LAB_EXERCISES.map((item) => item.topic))];

interface DraftInputProps { value: string; disabled: boolean; onChange: (value: string) => void }

// Keystrokes render only the editor. The exercise list, task and console do not
// need to reconcile every time a character or an input line changes.
const PythonCodeEditor = memo(function PythonCodeEditor({ value, disabled, onChange, storageNote }: DraftInputProps & { storageNote: string }) {
  const [code, setCode] = useState(value);
  useEffect(() => setCode(value), [value]);
  const lineCount = useMemo(() => code.split('\n').length, [code]);
  return <>
    <textarea className="python-code" aria-label="Mã nguồn Python" value={code} onChange={(event) => {
      const next = event.target.value;
      setCode(next);
      onChange(next);
    }} disabled={disabled} spellCheck={false} autoCapitalize="off" autoCorrect="off" maxLength={32000} wrap="off" rows={18} />
    <div className="python-editor-foot"><span>{lineCount} dòng · Tối đa 2 giây / lượt</span><span role="status">{storageNote}</span></div>
  </>;
});

const PythonStdinEditor = memo(function PythonStdinEditor({ value, disabled, onChange }: DraftInputProps) {
  const [stdin, setStdin] = useState(value);
  useEffect(() => setStdin(value), [value]);
  return <textarea id="python-stdin" aria-label="Dữ liệu đầu vào Python" rows={3} value={stdin} disabled={disabled} onChange={(event) => {
    const next = event.target.value;
    setStdin(next);
    onChange(next);
  }} maxLength={16000} spellCheck={false} />;
});

export function PythonLabPanel({ userId }: { userId: string }) {
  const storageKey = pythonLabStorageKey(userId);
  const [progress, setProgress] = useState<PythonLabProgress>(() => {
    try { return readPythonLabProgress(localStorage.getItem(storageKey)); }
    catch { return readPythonLabProgress(null); }
  });
  const [runner] = useState(() => new PythonLabRunner());
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [topic, setTopic] = useState('');
  const [phase, setPhase] = useState<PythonRunPhase | 'idle'>('idle');
  const [loadingPackages, setLoadingPackages] = useState<string[]>([]);
  const [results, setResults] = useState<CaseResult[]>([]);
  const [grading, setGrading] = useState(false);
  const [storageNote, setStorageNote] = useState('');
  const [actionError, setActionError] = useState('');
  const [reportNotice, setReportNotice] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const runToken = useRef(0);
  const runningRef = useRef(false);
  const latestProgress = useRef(progress);
  latestProgress.current = progress;
  // Drafts update synchronously without putting every keystroke in panel state.
  // Run, download and pagehide always read these refs, including the last key.
  const latestDrafts = useRef(progress.drafts);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetDialog = useRef<HTMLDialogElement>(null);
  const exercise = PYTHON_LAB_EXERCISES.find((item) => item.id === progress.selected)!;
  const free = progress.mode === 'free';
  const draftId = free ? 'free' : exercise.id;
  const defaultCode = free ? PYTHON_FREE_CODE : exercise.starter;
  const defaultStdin = free ? 'Bảo Nam' : exercise.tests[0].stdin;
  const draft = latestDrafts.current[draftId] ?? { code: defaultCode, stdin: defaultStdin };
  const running = phase !== 'idle';
  const filtered = useMemo(() => PYTHON_LAB_EXERCISES.filter((item) =>
    (!level || item.level === level) && (!topic || item.topic === topic) &&
    searchText(`${item.title} ${item.topic} ${item.task}`).includes(searchText(query.trim())),
  ), [query, level, topic]);

  const flushProgress = useCallback((notify = true) => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...latestProgress.current, drafts: latestDrafts.current }));
      if (notify) setStorageNote('Đã lưu trên trình duyệt này');
    } catch {
      if (notify) setStorageNote('Trình duyệt không lưu được bài. Hãy tải file .py để giữ code.');
    }
  }, [storageKey]);
  const scheduleSave = useCallback(() => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushProgress(), 750);
  }, [flushProgress]);
  useEffect(() => {
    scheduleSave();
  }, [progress, scheduleSave]);
  useEffect(() => {
    const flush = () => flushProgress(false);
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); runToken.current++; runner.cancel(); flush(); };
  }, [runner, flushProgress]);

  const updateDraft = useCallback((field: 'code' | 'stdin', value: string) => {
    const current = latestDrafts.current[draftId] ?? { code: defaultCode, stdin: defaultStdin };
    latestDrafts.current = { ...latestDrafts.current, [draftId]: { ...current, [field]: value } };
    setResults((old) => old.length ? [] : old);
    setStorageNote('Đang lưu…');
    scheduleSave();
  }, [draftId, defaultCode, defaultStdin, scheduleSave]);
  const updateCode = useCallback((value: string) => updateDraft('code', value), [updateDraft]);
  const updateStdin = useCallback((value: string) => updateDraft('stdin', value), [updateDraft]);
  const notifyTeacher = useCallback(async (opts: { code: string; status: string; scoreLabel?: string; silent?: boolean }) => {
    setSubmittingReport(true);
    if (!opts.silent) setReportNotice('');
    try {
      const res = await submitLabReport({
        labKind: 'python',
        lessonId: free ? 'free' : exercise.id,
        lessonTitle: free ? 'Viết Python tự do' : `${exercise.id.toUpperCase()} · ${exercise.title}`,
        status: opts.status,
        scoreLabel: opts.scoreLabel,
        code: opts.code,
      });
      if (res.deliveredCount > 0) {
        setReportNotice(`Đã gửi thông báo tới ${res.deliveredCount} giáo viên bộ môn (${res.classroomNames.join(', ')}).`);
      } else {
        setReportNotice('Đã ghi nhận bài làm (chưa tham gia lớp học nên chưa gửi thông báo tới giáo viên).');
      }
    } catch (error) {
      if (!opts.silent) {
        setReportNotice(error instanceof Error ? error.message : 'Chưa gửi được thông báo tới giáo viên.');
      }
    } finally {
      setSubmittingReport(false);
    }
  }, [exercise.id, exercise.title, free]);

  const stop = () => { setLoadingPackages([]); runner.cancel(); };
  const changePractice = (mode: 'guided' | 'free', selected = progress.selected) => {
    runToken.current++;
    runner.cancel();
    runningRef.current = false;
    setPhase('idle'); setLoadingPackages([]); setResults([]); setActionError(''); setReportNotice(''); setGrading(false);
    setProgress((old) => ({ ...old, mode, selected }));
  };
  const run = async (checkAll: boolean) => {
    if (runningRef.current) return;
    runningRef.current = true;
    const token = ++runToken.current;
    const current = latestDrafts.current[draftId] ?? { code: defaultCode, stdin: defaultStdin };
    const code = current.code;
    const tests = checkAll ? exercise.tests : [{ stdin: current.stdin, expected: undefined }];
    const collected: CaseResult[] = [];
    setResults([]); setLoadingPackages([]); setGrading(checkAll); setActionError(''); setPhase('loading');
    try {
      for (let index = 0; index < tests.length; index++) {
        const test = tests[index];
        const result = await runner.run(code, `${test.stdin}\n`, (next, packages) => {
          if (runToken.current === token) {
            setPhase(next);
            setLoadingPackages(next === 'loading-packages' ? (packages ?? []) : []);
          }
        });
        if (runToken.current !== token) return;
        collected.push({ result, index, input: test.stdin, expected: test.expected,
          passed: checkAll ? result.success && normalizePythonOutput(result.output) === normalizePythonOutput(test.expected!) : undefined });
        setResults([...collected]);
        if (result.stopped || result.timedOut || (!result.success && result.executionMs === 0)) break;
      }
      if (checkAll && collected.length === exercise.tests.length && collected.every((item) => item.passed)) {
        setProgress((old) => ({ ...old, completed: [...new Set([...old.completed, exercise.id])] }));
        void notifyTeacher({
          code,
          status: 'Hoàn thành xuất sắc bài tập Python',
          scoreLabel: `${exercise.tests.length}/${exercise.tests.length} test đạt`,
          silent: true,
        });
      }
    } finally {
      if (runToken.current === token) { setPhase('idle'); setLoadingPackages([]); runningRef.current = false; }
    }
  };
  const download = () => {
    try {
      const code = latestDrafts.current[draftId]?.code ?? defaultCode;
      const url = URL.createObjectURL(new Blob([code], { type: 'text/x-python;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url;
      link.download = free ? 'thuc_hanh.py' : `${exercise.id}.py`;
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setActionError('Chưa tải được file. Bạn có thể sao chép code để lưu lại.'); }
  };

  return (
    <div className="python-lab">
      <header className="python-lab-heading">
        <div><h2>Viết Python, thử ngay từng ý tưởng.</h2><p>30 bài thực hành từ cơ bản đến vận dụng · Python 3 · Không cần cài đặt</p></div>
        <span className="python-progress"><CheckCircle2 size={16} aria-hidden="true" /> {progress.completed.length}/30 bài hoàn thành</span>
      </header>
      <div className="python-mode" role="group" aria-label="Chế độ thực hành Python">
        <button type="button" aria-pressed={!free} onClick={() => changePractice('guided')}>Bài tập có hướng dẫn</button>
        <button type="button" aria-pressed={free} onClick={() => changePractice('free')}><Code2 size={15} aria-hidden="true" /> Viết code tự do</button>
      </div>
      <div className={`python-layout${free ? ' python-layout-free' : ''}`}>
        {!free && <aside className="python-exercises" aria-label="Danh sách bài Python">
          <label className="python-search"><Search size={16} aria-hidden="true" /><input aria-label="Tìm bài Python" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm bài, chủ đề…" /></label>
          <div className="python-filters">
            <label>Cấp độ<select value={level} onChange={(event) => setLevel(event.target.value)}><option value="">Tất cả cấp độ</option>{Object.entries(PYTHON_LEVEL_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label>Chủ đề<select value={topic} onChange={(event) => setTopic(event.target.value)}><option value="">Tất cả chủ đề</option>{PYTHON_TOPICS.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <p className="python-list-count">{filtered.length} bài phù hợp</p>
          <nav className="python-exercise-list" aria-label="Chọn bài thực hành">
            {filtered.map((item) => <button key={item.id} type="button" aria-current={item.id === exercise.id ? 'true' : undefined} onClick={() => changePractice('guided', item.id)}>
              <span className="python-exercise-number">{item.id.slice(3)}</span><span><strong>{item.title}</strong><small>{PYTHON_LEVEL_LABELS[item.level]} · {item.topic}</small></span>
              {progress.completed.includes(item.id) && <CheckCircle2 size={16} aria-label="Đã hoàn thành" />}
            </button>)}
            {filtered.length === 0 && <div className="python-empty"><p>Chưa có bài phù hợp.</p><button type="button" onClick={() => { setQuery(''); setLevel(''); setTopic(''); }}>Xóa bộ lọc</button></div>}
          </nav>
        </aside>}
        <div className="python-practice">
          {!free ? <article className="python-task">
            <span className="python-topic">Bài {exercise.id.slice(3)} · {PYTHON_LEVEL_LABELS[exercise.level as PythonLabLevel]} · {exercise.topic}</span>
            <h3>{exercise.title}</h3><p>{exercise.task}</p>
            <dl><div><dt>Dữ liệu vào</dt><dd>{exercise.inputFormat}</dd></div><div><dt>Kết quả cần in</dt><dd>{exercise.outputFormat}</dd></div></dl>
            <div className="python-example"><div><strong>Ví dụ đầu vào</strong><pre>{exercise.tests[0].stdin || '(dòng rỗng)'}</pre></div><div><strong>Kết quả mẫu</strong><pre>{exercise.tests[0].expected || '(dòng rỗng)'}</pre></div></div>
            <details><summary>Xem gợi ý</summary><p>{exercise.hint}</p></details>
          </article> : <article className="python-task"><h3>Không gian viết code tự do</h3><p>Thử chương trình của bạn với input(), print() và các hàm Python. Nhập sẵn dữ liệu, mỗi giá trị cần đọc đặt trên một dòng.</p></article>}
          <section className="python-editor" aria-label="Soạn thảo Python">
            <div className="python-editor-bar"><span><Code2 size={16} aria-hidden="true" /> {free ? 'thuc_hanh.py' : `${exercise.id}.py`}</span><div>
              <button type="button" disabled={running} onClick={() => resetDialog.current?.showModal()}><RotateCcw size={14} aria-hidden="true" /> Khôi phục mẫu</button>
              <button type="button" onClick={download}><Download size={14} aria-hidden="true" /> Tải .py</button>
            </div></div>
            <PythonCodeEditor key={draftId} value={draft.code} onChange={updateCode} disabled={running} storageNote={storageNote} />
          </section>
          <section className="python-run-area" aria-label="Chạy chương trình">
            <label htmlFor="python-stdin">Dữ liệu nhập — input()<small>Mỗi dòng tương ứng một lần đọc input(). Không nhập lời nhắc.</small></label>
            <PythonStdinEditor key={draftId} value={draft.stdin} onChange={updateStdin} disabled={running} />
            <div className="python-run-toolbar"><div>
              <button type="button" className="python-primary" disabled={running} onClick={() => void run(false)}><Play size={16} aria-hidden="true" /> Chạy thử</button>
              {!free && <button type="button" disabled={running} onClick={() => void run(true)}><CheckCircle2 size={16} aria-hidden="true" /> Chấm bài ({exercise.tests.length} test)</button>}
              <button type="button" disabled={!running} onClick={stop}><Square size={14} aria-hidden="true" /> Dừng</button>
              <button type="button" disabled={running || submittingReport} onClick={() => void notifyTeacher({
                code: latestDrafts.current[draftId]?.code ?? defaultCode,
                status: free ? 'Nộp bài thực hành Python tự do' : 'Nộp bài tập Python cho giáo viên',
                scoreLabel: !free && results.length > 0 && grading
                  ? `${results.filter((item) => item.passed).length}/${exercise.tests.length} test đạt`
                  : undefined,
              })}><Send size={14} aria-hidden="true" /> {submittingReport ? 'Đang gửi…' : 'Gửi bài cho GV'}</button>
            </div><span role="status">{phase === 'loading' ? 'Đang tải Python… Lần đầu có thể cần khoảng một phút.' : phase === 'loading-packages' ? (loadingPackages.length ? `Đang tải thư viện (${loadingPackages.join(', ')})…` : 'Đang tải thư viện Python…') : phase === 'running' ? 'Đang chạy chương trình…' : 'Sẵn sàng'}</span></div>
            {reportNotice && <p className="python-progress" role="status">{reportNotice}</p>}
            {actionError && <p className="python-error" role="alert">{actionError}</p>}
            <details className="python-help"><summary>Thư viện và dữ liệu được hỗ trợ</summary><p>Python chạy trong trình duyệt. Thư viện chuẩn: {libraryPolicy.modules.join(', ')}. Thư viện khoa học &amp; vẽ đồ thị (tự động tải khi import): {Object.keys(libraryPolicy.packages).join(', ')} (hiển thị biểu đồ matplotlib trực tiếp bên dưới kết quả). Hỗ trợ sys (stdin, stdout, stderr, maxsize, exit, setrecursionlimit, getrecursionlimit, set_int_max_str_digits) và io trong bộ nhớ (StringIO, BytesIO). Giới hạn đệ quy tối đa {libraryPolicy.maxRecursionLimit.toLocaleString('vi-VN')}. Chưa hỗ trợ pip, đọc ghi tệp, thiết bị hoặc kết nối mạng.</p></details>
          </section>
          <section className="python-results" aria-label="Kết quả Python" aria-busy={running}>
            <h3><Terminal size={17} aria-hidden="true" /> {grading ? `Kết quả chấm: ${results.filter((item) => item.passed).length}/${exercise.tests.length} test đạt` : 'Kết quả chạy thử'}</h3>
            {results.length === 0 ? <p className="python-muted">{running ? 'Đang chuẩn bị kết quả…' : 'Bấm Chạy thử để xem chương trình in ra gì.'}</p> : results.map((item) => <div key={item.index} className="python-case">
              <div className="python-case-heading"><strong>{grading ? `Test ${item.index + 1} · ${item.passed ? 'Đạt' : item.result.success ? 'Chưa đúng' : 'Chưa chạy thành công'}` : item.result.success ? 'Chạy thành công' : item.result.stopped ? 'Đã dừng' : 'Chương trình có lỗi'}</strong><small>{item.result.executionMs} ms</small></div>
              {grading && <details><summary>Đầu vào và kết quả mong đợi</summary><div className="python-example"><pre>{item.input || '(dòng rỗng)'}</pre><pre>{item.expected || '(dòng rỗng)'}</pre></div></details>}
              <pre className="python-console" aria-label={grading ? `Đầu ra test ${item.index + 1}` : 'Đầu ra chương trình'}>{item.result.output || '(Không có dữ liệu in ra)'}</pre>
              {item.result.images && item.result.images.length > 0 && (
                <div className="python-plots" aria-label="Biểu đồ Python">
                  {item.result.images.map((src, plotIndex) => (
                    <figure key={plotIndex} className="python-plot-card">
                      <img src={src} alt={`Biểu đồ kết quả ${plotIndex + 1}`} />
                    </figure>
                  ))}
                </div>
              )}
              {item.result.error && <pre className="python-error">{item.result.error}</pre>}
            </div>)}
          </section>
        </div>
      </div>
      <dialog ref={resetDialog} role="alertdialog" aria-modal="true" aria-labelledby="python-reset-title" className="python-reset-dialog">
        <h3 id="python-reset-title">Khôi phục code mẫu?</h3><p>Code đang viết của bài này sẽ được thay bằng mẫu ban đầu.</p><form method="dialog"><button type="submit">Giữ bài đang viết</button><button type="submit" onClick={() => { updateDraft('code', defaultCode); setResults([]); }}>Khôi phục mẫu</button></form>
      </dialog>
    </div>
  );
}
