import { transpilePythonFunctionToJs } from './fairnessEngine';
import { sanitizeCodeAndFormulaFirewall } from './securityCrypto';
import {
  PYTHON_WORKER_BUILTINS_SOURCE,
  createPythonBuiltinsMap,
} from './pythonRuntimeHelpers';

export interface ExecutionResult {
  success: boolean;
  output?: string;
  error?: string;
  executionMs: number;
  isTimeout?: boolean;
  runtimeEngine?: 'PYODIDE_WASM' | 'ISOLATED_WORKER_JS' | 'NODE_VM';
}

export interface WorkerExecutionOptions {
  /** When true in browser, tries real CPython 3.12 via Pyodide WebAssembly Worker first with instant fallback */
  preferPyodide?: boolean;
}

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';

let cachedPyodideWorker: Worker | null = null;
let cachedPyodideWorkerUrl: string | null = null;

function createPyodideWorker(): Worker {
  const workerSource = `
    let pyodideReadyPromise = null;

    async function ensurePyodide() {
      if (!pyodideReadyPromise) {
        importScripts('${PYODIDE_INDEX_URL}pyodide.js');
        pyodideReadyPromise = loadPyodide({ indexURL: '${PYODIDE_INDEX_URL}' });
      }
      return pyodideReadyPromise;
    }

    self.onmessage = async function(e) {
      const { id, code, fnName, argsJson } = e.data;
      try {
        const pyodide = await ensurePyodide();
        pyodide.globals.set('__user_code', code);
        pyodide.globals.set('__fn_name', fnName);
        pyodide.globals.set('__args_json', argsJson);
        const resultStr = await pyodide.runPythonAsync(\`
import json
__ns = {}
exec(__user_code, __ns)
__fn = __ns[__fn_name]
__args = json.loads('[' + __args_json + ']')
__res = __fn(*__args)
if isinstance(__res, bool):
    __out = 'True' if __res else 'False'
elif isinstance(__res, list):
    __out = json.dumps(__res)
else:
    __out = str(__res)
__out
\`);
        self.postMessage({ id, success: true, output: String(resultStr) });
      } catch (err) {
        self.postMessage({ id, success: false, error: err && err.message ? err.message : String(err) });
      }
    };
  `;
  const blob = new Blob([workerSource], { type: 'application/javascript' });
  cachedPyodideWorkerUrl = URL.createObjectURL(blob);
  return new Worker(cachedPyodideWorkerUrl);
}

function resetPyodideWorker(): void {
  if (cachedPyodideWorker) {
    cachedPyodideWorker.terminate();
    cachedPyodideWorker = null;
  }
  if (cachedPyodideWorkerUrl) {
    URL.revokeObjectURL(cachedPyodideWorkerUrl);
    cachedPyodideWorkerUrl = null;
  }
}

/**
 * Executes authentic CPython 3.12 code inside a dedicated Pyodide WebAssembly Worker.
 * Automatically terminates on timeout to guarantee zero UI freeze.
 */
export function executeCodeInPyodideWorker(
  codeSnippet: string,
  fnName: string,
  argsJson: string,
  timeoutMs: number = 6000
): Promise<ExecutionResult> {
  return new Promise((resolve) => {
    const startMs = performance.now();
    try {
      sanitizeCodeAndFormulaFirewall(codeSnippet);
    } catch (err: unknown) {
      resolve({
        success: false,
        error: err instanceof Error ? err.message : String(err),
        executionMs: Math.max(1, Math.round(performance.now() - startMs)),
        runtimeEngine: 'PYODIDE_WASM',
      });
      return;
    }

    const canRunBrowserWorker =
      typeof window !== 'undefined' &&
      typeof window.Worker !== 'undefined' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function';

    if (!canRunBrowserWorker) {
      resolve({
        success: false,
        error: 'Pyodide WebAssembly Worker requires a browser Web Worker environment.',
        executionMs: Math.max(1, Math.round(performance.now() - startMs)),
        runtimeEngine: 'PYODIDE_WASM',
      });
      return;
    }

    try {
      if (!cachedPyodideWorker) {
        cachedPyodideWorker = createPyodideWorker();
      }
      const worker = cachedPyodideWorker;
      const reqId = `py_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        resetPyodideWorker();
        resolve({
          success: false,
          error: `TimeLimitExceeded: Pyodide CPython thực thi vượt quá ${timeoutMs}ms.`,
          executionMs: timeoutMs,
          isTimeout: true,
          runtimeEngine: 'PYODIDE_WASM',
        });
      }, timeoutMs);

      const handleMsg = (event: MessageEvent) => {
        if (event.data?.id !== reqId || settled) return;
        settled = true;
        clearTimeout(timer);
        worker.removeEventListener('message', handleMsg);
        worker.removeEventListener('error', handleErr);
        const elapsed = Math.max(1, Math.round(performance.now() - startMs));
        if (event.data.success) {
          resolve({
            success: true,
            output: event.data.output,
            executionMs: elapsed,
            runtimeEngine: 'PYODIDE_WASM',
          });
        } else {
          resolve({
            success: false,
            error: event.data.error || 'PyodideRuntimeError',
            executionMs: elapsed,
            runtimeEngine: 'PYODIDE_WASM',
          });
        }
      };

      const handleErr = (err: ErrorEvent) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resetPyodideWorker();
        resolve({
          success: false,
          error: err.message || 'PyodideWorkerLoadError',
          executionMs: Math.max(1, Math.round(performance.now() - startMs)),
          runtimeEngine: 'PYODIDE_WASM',
        });
      };

      worker.addEventListener('message', handleMsg);
      worker.addEventListener('error', handleErr);
      worker.postMessage({ id: reqId, code: codeSnippet, fnName, argsJson });
    } catch (err: unknown) {
      resetPyodideWorker();
      resolve({
        success: false,
        error: err instanceof Error ? err.message : String(err),
        executionMs: Math.max(1, Math.round(performance.now() - startMs)),
        runtimeEngine: 'PYODIDE_WASM',
      });
    }
  });
}

/**
 * Executes a Python 3 function (or transpiled JS function) inside an isolated
 * Web Worker Sandbox (in browser, with optional Pyodide WebAssembly CPython 3.12 mode)
 * or VM Timeout Context (in Node test environment) with full Python 10 built-ins
 * (`range`, `pow`, `round`, `sorted`, `reversed`, `str`, `int`, `float`, `bool`,
 * `list`, `all`, `any`, `chr`, `ord`, `sum`, `len`, `max`, `min`, `abs`, `bin`)
 * and strict execution timeout enforcement.
 */
export async function executeCodeInWorker(
  codeSnippet: string,
  fnName: string,
  argsJson: string,
  timeoutMs: number = 2000,
  options?: WorkerExecutionOptions
): Promise<ExecutionResult> {
  if (options?.preferPyodide && typeof window !== 'undefined' && typeof window.Worker !== 'undefined') {
    const pyResult = await executeCodeInPyodideWorker(codeSnippet, fnName, argsJson, Math.max(timeoutMs, 4000));
    if (pyResult.success || pyResult.isTimeout) {
      return pyResult;
    }
    // If Pyodide CDN is unreachable/offline, gracefully fall back to local isolated Worker sandbox
  }

  return new Promise((resolve) => {
    const startMs = performance.now();

    try {
      sanitizeCodeAndFormulaFirewall(codeSnippet);
    } catch (err: unknown) {
      resolve({
        success: false,
        error: err instanceof Error ? err.message : String(err),
        executionMs: Math.max(1, Math.round(performance.now() - startMs)),
      });
      return;
    }

    let transpiledCode = codeSnippet;
    let paramNames: string[] = [];

    if (codeSnippet.trim().startsWith('def ') || codeSnippet.includes(`def ${fnName}`)) {
      try {
        const transpiled = transpilePythonFunctionToJs(codeSnippet, fnName);
        transpiledCode = transpiled.jsBody;
        paramNames = transpiled.paramNames;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        resolve({
          success: false,
          error: msg,
          executionMs: Math.max(1, Math.round(performance.now() - startMs)),
        });
        return;
      }
    }

    const isBrowserWorkerAvailable =
      typeof window !== 'undefined' &&
      typeof window.Worker !== 'undefined' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function';

    if (isBrowserWorkerAvailable) {
      const safeParamNames = paramNames.filter((p) => /^[A-Za-z_]\w*$/.test(p));
      if (safeParamNames.length !== paramNames.length) {
        resolve({
          success: false,
          error: 'SyntaxError: Tên tham số hàm không hợp lệ.',
          executionMs: Math.max(1, Math.round(performance.now() - startMs)),
          runtimeEngine: 'ISOLATED_WORKER_JS',
        });
        return;
      }

      const runnerDeclaration =
        safeParamNames.length > 0
          ? `const __userRunner = function(${safeParamNames.join(', ')}) {\n${transpiledCode}\n};`
          : `const __userRunner = function() {\n${transpiledCode}\n};`;

      const workerCode = `
        self.onmessage = function(e) {
          const { argsJson } = e.data;
          try {
            ${PYTHON_WORKER_BUILTINS_SOURCE}
            const parsedArgs = JSON.parse('[' + argsJson + ']');
            ${runnerDeclaration}
            let res;
            if (${safeParamNames.length > 0 ? 'true' : 'false'}) {
              res = __userRunner(...parsedArgs);
            } else {
              const maybeFn = __userRunner();
              res = typeof maybeFn === 'function' ? maybeFn(...parsedArgs) : maybeFn;
            }
            self.postMessage({ success: true, result: res });
          } catch (err) {
            self.postMessage({ success: false, error: err && err.message ? err.message : String(err) });
          }
        };
      `;

      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const workerUrl = URL.createObjectURL(blob);
      const worker = new Worker(workerUrl);

      let timer: ReturnType<typeof setTimeout> | null = null;

      const cleanUp = () => {
        if (timer) clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(workerUrl);
      };

      timer = setTimeout(() => {
        cleanUp();
        resolve({
          success: false,
          error: `TimeLimitExceeded: Mã chạy vượt giới hạn (${timeoutMs}ms). Hãy kiểm tra điều kiện dừng vòng lặp và số phép tính.`,
          executionMs: timeoutMs,
          isTimeout: true,
          runtimeEngine: 'ISOLATED_WORKER_JS',
        });
      }, timeoutMs);

      worker.onmessage = (event) => {
        cleanUp();
        const elapsed = Math.max(1, Math.round(performance.now() - startMs));
        if (event.data.success) {
          let out = event.data.result;
          if (typeof out === 'boolean') out = out ? 'True' : 'False';
          else if (Array.isArray(out)) out = JSON.stringify(out).replace(/,/g, ', ');
          else out = String(out);
          resolve({
            success: true,
            output: out,
            executionMs: elapsed,
            runtimeEngine: 'ISOLATED_WORKER_JS',
          });
        } else {
          resolve({
            success: false,
            error: event.data.error,
            executionMs: elapsed,
            runtimeEngine: 'ISOLATED_WORKER_JS',
          });
        }
      };

      worker.onerror = (err) => {
        cleanUp();
        resolve({
          success: false,
          error: err.message || 'WorkerRuntimeError',
          executionMs: Math.max(1, Math.round(performance.now() - startMs)),
          runtimeEngine: 'ISOLATED_WORKER_JS',
        });
      };

      worker.postMessage({
        argsJson,
      });
      return;
    }

    // Node.js environment fallback using `node:vm` with full Python 10 built-ins & strict timeout
    import('node:vm')
      .then((vm) => {
        try {
          const parsedArgs = JSON.parse(`[${argsJson}]`);
          const builtins = createPythonBuiltinsMap();
          const sandbox = {
            ...builtins,
            parsedArgs,
            result: undefined as unknown,
          };

          const paramList = paramNames.join(', ');
          const scriptSource =
            paramNames.length > 0
              ? `(function(${paramList}) {\n${transpiledCode}\n})(...parsedArgs)`
              : `(function() {\n${transpiledCode}\n})()`;

          const context = vm.createContext(sandbox);
          const rawOut = vm.runInContext(scriptSource, context, {
            timeout: timeoutMs,
          });
          const value = typeof rawOut === 'function' ? rawOut(...parsedArgs) : rawOut;
          const elapsed = Math.max(1, Math.round(performance.now() - startMs));
          let outStr: string;
          if (typeof value === 'boolean') outStr = value ? 'True' : 'False';
          else if (Array.isArray(value)) outStr = JSON.stringify(value).replace(/,/g, ', ');
          else outStr = String(value);

          resolve({
            success: true,
            output: outStr,
            executionMs: elapsed,
            runtimeEngine: 'NODE_VM',
          });
        } catch (err: unknown) {
          const elapsed = Math.max(1, Math.round(performance.now() - startMs));
          const msg = err instanceof Error ? err.message : String(err);
          const isTimeout =
            msg.includes('Script execution timed out') ||
            msg.includes('timed out') ||
            elapsed >= timeoutMs;
          resolve({
            success: false,
            error: isTimeout
              ? `TimeLimitExceeded: Mã chạy vượt giới hạn (${timeoutMs}ms). Hãy kiểm tra điều kiện dừng vòng lặp và số phép tính.`
              : msg,
            executionMs: isTimeout ? timeoutMs : elapsed,
            isTimeout,
            runtimeEngine: 'NODE_VM',
          });
        }
      })
      .catch((err: unknown) => {
        resolve({
          success: false,
          error: err instanceof Error ? err.message : String(err),
          executionMs: Math.max(1, Math.round(performance.now() - startMs)),
          runtimeEngine: 'NODE_VM',
        });
      });
  });
}
