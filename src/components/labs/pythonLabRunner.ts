export type PythonRunPhase = 'loading' | 'loading-packages' | 'running';
export interface PythonRunResult {
  success: boolean;
  output: string;
  images?: string[];
  error?: string;
  executionMs: number;
  stopped?: boolean;
  timedOut?: boolean;
}
interface RunnerOptions {
  createWorker?: () => Worker;
  loadTimeoutMs?: number;
  executionTimeoutMs?: number;
}
type PhaseCallback = (phase: PythonRunPhase, packages?: string[]) => void;

const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';

function sanitizeImages(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const images = raw
    .filter((item): item is string => typeof item === 'string' && item.startsWith(PNG_DATA_URL_PREFIX))
    .slice(0, 6);
  return images.length ? images : undefined;
}

/** One local worker per mounted lab. Loading time is separate from execution time. */
export class PythonLabRunner {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private rejectReady: ((error: Error) => void) | null = null;
  private loadTimer: ReturnType<typeof setTimeout> | null = null;
  private pending: {
    id: number;
    start: number;
    timer: ReturnType<typeof setTimeout>;
    resolve: (result: PythonRunResult) => void;
    onPhase?: PhaseCallback;
  } | null = null;
  private sequence = 0;
  private epoch = 0;
  private busy = false;

  constructor(private options: RunnerOptions = {}) {}

  private ensureReady(): Promise<void> {
    if (this.ready) return this.ready;
    const worker = this.options.createWorker?.() ?? new Worker('/labs/python/python.worker.js?v=2');
    this.worker = worker;
    this.ready = new Promise((resolve, reject) => {
      this.rejectReady = reject;
      this.loadTimer = setTimeout(
        () => this.reset('Không tải được Python. Kiểm tra kết nối mạng rồi chạy lại.'),
        this.options.loadTimeoutMs ?? 60000,
      );
      worker.onmessage = ({ data }) => {
        if (worker !== this.worker) return;
        if (data?.type === 'ready') {
          if (this.loadTimer) clearTimeout(this.loadTimer);
          this.loadTimer = null;
          this.rejectReady = null;
          resolve();
        } else if (data?.type === 'load-error') {
          this.reset('Không tải được Python. Kiểm tra kết nối mạng rồi chạy lại.');
        } else if (data?.type === 'phase' && this.pending && this.pending.id === data.id) {
          const job = this.pending;
          clearTimeout(job.timer);
          if (data.phase === 'loading-packages') {
            const loadMs = this.options.loadTimeoutMs ?? 60000;
            job.timer = setTimeout(() => {
              this.reset('Không tải được thư viện Python. Kiểm tra kết nối mạng rồi chạy lại.');
            }, loadMs);
            const packages = Array.isArray(data.packages)
              ? data.packages.filter((p: unknown): p is string => typeof p === 'string')
              : undefined;
            job.onPhase?.('loading-packages', packages);
          } else if (data.phase === 'running') {
            job.start = performance.now();
            const duration = this.options.executionTimeoutMs ?? (data.scientific ? 8000 : 2000);
            job.timer = setTimeout(() => {
              this.reset(`Chương trình vượt quá ${duration / 1000} giây. Kiểm tra điều kiện dừng của vòng lặp.`, { timedOut: true });
            }, duration);
            job.onPhase?.('running');
          }
        } else if (data?.type === 'result' && this.pending && this.pending.id === data.id) {
          const job = this.pending;
          clearTimeout(job.timer);
          this.pending = null;
          const images = sanitizeImages(data.images);
          job.resolve({
            success: data.success === true,
            output: String(data.output ?? '').slice(0, 64000),
            ...(images ? { images } : {}),
            error: data.error ? String(data.error).slice(0, 8000) : undefined,
            executionMs: Math.max(1, Math.round(performance.now() - job.start)),
          });
        }
      };
      worker.onerror = (event) => {
        event.preventDefault?.();
        this.reset('Python gặp lỗi khi khởi động hoặc chạy. Hãy thử lại.');
      };
    });
    return this.ready;
  }

  async run(code: string, stdin: string, onPhase?: PhaseCallback): Promise<PythonRunResult> {
    if (this.busy) return { success: false, output: '', error: 'Đang chạy một chương trình khác.', executionMs: 0 };
    if (code.length > 32000 || stdin.length > 16000) {
      return { success: false, output: '', error: 'Giới hạn 32.000 ký tự code và 16.000 ký tự dữ liệu nhập.', executionMs: 0 };
    }
    this.busy = true;
    const epoch = this.epoch;
    try {
      onPhase?.('loading');
      await this.ensureReady();
      if (epoch !== this.epoch || !this.worker) {
        return { success: false, output: '', error: 'Đã dừng chương trình.', executionMs: 0, stopped: true };
      }
      onPhase?.('running');
      return await new Promise<PythonRunResult>((resolve) => {
        const id = ++this.sequence;
        const duration = this.options.executionTimeoutMs ?? 2000;
        const timer = setTimeout(() => {
          this.reset(`Chương trình vượt quá ${duration / 1000} giây. Kiểm tra điều kiện dừng của vòng lặp.`, { timedOut: true });
        }, duration);
        this.pending = { id, start: performance.now(), timer, resolve, onPhase };
        try { this.worker!.postMessage({ type: 'run', id, code, stdin }); }
        catch { this.reset('Không gửi được mã tới Python. Hãy chạy lại.'); }
      });
    } catch (error) {
      return {
        success: false,
        output: '',
        error: error instanceof Error ? error.message : String(error),
        executionMs: 0,
        stopped: epoch !== this.epoch && String(error).includes('Đã dừng'),
      };
    } finally {
      this.busy = false;
    }
  }

  private reset(message: string, flags: { stopped?: boolean; timedOut?: boolean } = {}): void {
    this.epoch++;
    if (this.loadTimer) clearTimeout(this.loadTimer);
    this.loadTimer = null;
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
    this.rejectReady?.(new Error(message));
    this.rejectReady = null;
    if (this.pending) {
      const job = this.pending;
      clearTimeout(job.timer);
      this.pending = null;
      job.resolve({ success: false, output: '', error: message, executionMs: Math.round(performance.now() - job.start), ...flags });
    }
  }

  cancel(): void { this.reset('Đã dừng chương trình.', { stopped: true }); }
}
