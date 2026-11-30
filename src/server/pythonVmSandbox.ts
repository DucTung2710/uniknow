import vm from 'node:vm';
import { PYTHON_WORKER_BUILTINS_SOURCE } from '../utils/pythonRuntimeHelpers';

export interface NodeVmPythonRunInput {
  paramNames: string[];
  jsBody: string;
  rawArgsInput: string;
  timeoutMs?: number;
}

/**
 * Executes transpiled Python code inside a prototype-free Node `vm` context
 * with string code generation & WASM disabled and a strict execution timeout.
 */
export function executePythonBodyInNodeVm(input: NodeVmPythonRunInput): string {
  const timeoutMs = Math.max(10, Math.min(2000, input.timeoutMs ?? 200));

  for (const paramName of input.paramNames) {
    if (!/^[a-zA-Z_]\w*$/.test(paramName)) {
      throw new Error(`SyntaxError: Tên tham số không hợp lệ '${paramName}'`);
    }
  }

  const parsedArgs = JSON.parse(`[${input.rawArgsInput}]`);
  const sandbox = Object.create(null) as Record<string, unknown>;
  sandbox.__argsJson = JSON.stringify(parsedArgs);

  const context = vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false },
  });

  const scriptSource = `'use strict';
${PYTHON_WORKER_BUILTINS_SOURCE}
const __parsedArgs = JSON.parse(__argsJson);
const __studentFn = function(${input.paramNames.join(', ')}) {
${input.jsBody}
};
(() => {
  try {
    const __res = __studentFn(...__parsedArgs);
    if (typeof __res === 'number' && !Number.isFinite(__res)) {
      return JSON.stringify({ ok: false, error: 'ZeroDivisionError: Phép chia cho 0 trong quá trình thực thi' });
    }
    if (typeof __res === 'boolean') {
      return JSON.stringify({ ok: true, output: __res ? 'True' : 'False' });
    }
    if (Array.isArray(__res)) {
      return JSON.stringify({ ok: true, output: JSON.stringify(__res).replace(/,/g, ', ') });
    }
    return JSON.stringify({ ok: true, output: String(__res) });
  } catch (err) {
    return JSON.stringify({
      ok: false,
      error: err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err),
    });
  }
})();`;

  const script = new vm.Script(scriptSource, {
    filename: 'python-grading-sandbox.vm.js',
  });

  const rawOutcome = script.runInContext(context, { timeout: timeoutMs });
  if (typeof rawOutcome !== 'string') {
    throw new Error('RuntimeError: Sandbox trả về dữ liệu không hợp lệ');
  }
  const outcome = JSON.parse(rawOutcome) as { ok?: boolean; output?: string; error?: string };
  if (!outcome.ok) {
    throw new Error(outcome.error || 'RuntimeError: Lỗi thực thi trong sandbox');
  }
  return outcome.output ?? '';
}
