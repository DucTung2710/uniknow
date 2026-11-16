import { transpilePythonFunctionToJs } from './fairnessEngine';
import { sanitizeCodeAndFormulaFirewall } from './securityCrypto';

export interface ExecutionResult {
  success: boolean;
  output?: string;
  error?: string;
  executionMs: number;
  isTimeout?: boolean;
}

/**
 * Executes a Python 3 function (or transpiled JS function) inside an isolated
 * Web Worker Sandbox (in browser) or VM Timeout Context (in Node test environment)
 * with a strict 2000ms execution timeout to prevent infinite-loop tab freezes and DOM/Storage XSS.
 */
export function executeCodeInWorker(
  codeSnippet: string,
  fnName: string,
  argsJson: string,
  timeoutMs: number = 2000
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
      });
      return;
    }

    let transpiledCode = codeSnippet;
    let paramNames: string[] = [];

    // If the input is Python source code starting with `def `, transpile it first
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
      const workerCode = `
        self.onmessage = function(e) {
          const { code, paramNames, argsJson } = e.data;
          try {
            const sum = (arr) => Array.isArray(arr) ? arr.reduce((a, b) => a + b, 0) : 0;
            const len = (x) => (x && typeof x.length === 'number') ? x.length : 0;
            const max = (...a) => Array.isArray(a[0]) ? Math.max(...a[0]) : Math.max(...a);
            const min = (...a) => Array.isArray(a[0]) ? Math.min(...a[0]) : Math.min(...a);
            const abs = Math.abs;
            const bin = (n) => '0b' + (n >>> 0).toString(2);
            const parsedArgs = JSON.parse('[' + argsJson + ']');

            let res;
            if (Array.isArray(paramNames) && paramNames.length > 0) {
              const fn = new Function('sum', 'len', 'max', 'min', 'abs', 'bin', ...paramNames, code);
              res = fn(sum, len, max, min, abs, bin, ...parsedArgs);
            } else {
              const fn = new Function('sum', 'len', 'max', 'min', 'abs', 'bin', code);
              const maybeFn = fn(sum, len, max, min, abs, bin);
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
          error: `TimeLimitExceeded: Mã thực thi vượt quá thời gian tối đa cho phép (${timeoutMs}ms). Vui lòng kiểm tra lại vòng lặp vô hạn!`,
          executionMs: timeoutMs,
          isTimeout: true,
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
          resolve({ success: true, output: out, executionMs: elapsed });
        } else {
          resolve({ success: false, error: event.data.error, executionMs: elapsed });
        }
      };

      worker.onerror = (err) => {
        cleanUp();
        resolve({
          success: false,
          error: err.message || 'WorkerRuntimeError',
          executionMs: Math.max(1, Math.round(performance.now() - startMs)),
        });
      };

      worker.postMessage({
        code: transpiledCode,
        paramNames,
        fnName,
        argsJson,
      });
      return;
    }

    // Node.js environment fallback using `node:vm` with strict timeout enforcement
    import('node:vm')
      .then((vm) => {
        try {
          const parsedArgs = JSON.parse(`[${argsJson}]`);
          const sandbox = {
            sum: (arr: number[]) => (Array.isArray(arr) ? arr.reduce((a, b) => a + b, 0) : 0),
            len: (x: unknown[] | string) => (x && typeof x.length === 'number' ? x.length : 0),
            max: (...a: any[]) => (Array.isArray(a[0]) ? Math.max(...a[0]) : Math.max(...a)),
            min: (...a: any[]) => (Array.isArray(a[0]) ? Math.min(...a[0]) : Math.min(...a)),
            abs: Math.abs,
            bin: (n: number) => '0b' + (n >>> 0).toString(2),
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
          const value =
            typeof rawOut === 'function' ? rawOut(...parsedArgs) : rawOut;
          const elapsed = Math.max(1, Math.round(performance.now() - startMs));
          let outStr: string;
          if (typeof value === 'boolean') outStr = value ? 'True' : 'False';
          else if (Array.isArray(value)) outStr = JSON.stringify(value).replace(/,/g, ', ');
          else outStr = String(value);

          resolve({
            success: true,
            output: outStr,
            executionMs: elapsed,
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
              ? `TimeLimitExceeded: Mã thực thi vượt quá thời gian tối đa cho phép (${timeoutMs}ms). Vui lòng kiểm tra lại vòng lặp vô hạn!`
              : msg,
            executionMs: isTimeout ? timeoutMs : elapsed,
            isTimeout,
          });
        }
      })
      .catch((err: unknown) => {
        resolve({
          success: false,
          error: err instanceof Error ? err.message : String(err),
          executionMs: Math.max(1, Math.round(performance.now() - startMs)),
        });
      });
  });
}
