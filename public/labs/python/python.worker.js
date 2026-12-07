/* Dedicated Python lab worker. Nothing is evaluated on the web server. */
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
let python;
const HARNESS = `
import io as _io, sys as _sys, json as _json, traceback as _traceback, builtins as _builtins
import types as _types, operator as _operator

_LAB_ALLOWED_MODULES = frozenset(_json.loads(_lab_library_policy_json)['modules'])
_LAB_MAX_RECURSION_LIMIT = _json.loads(_lab_library_policy_json)['maxRecursionLimit']

class _LabOutput(_io.StringIO):
    def write(self, text):
        if self.tell() + len(text) > 64000:
            raise RuntimeError("Kết quả vượt quá giới hạn 64.000 ký tự.")
        return super().write(text)

    def writelines(self, lines):
        for line in lines:
            self.write(line)

def _lab_execute(code, stdin):
    old_in, old_out, old_err = _sys.stdin, _sys.stdout, _sys.stderr
    old_recursion_limit = _sys.getrecursionlimit()
    old_main = _sys.modules.get('__main__')
    input_buffer = _io.StringIO(stdin, newline=None)
    output = _LabOutput()
    # Never return the interpreter's real sys module or its module registry.
    safe_sys = _types.ModuleType('sys')
    safe_sys.stdin, safe_sys.stdout, safe_sys.stderr = input_buffer, output, output
    safe_sys.maxsize = _sys.maxsize
    def set_recursion_limit(limit):
        limit = _operator.index(limit)
        if limit < 1:
            raise ValueError('recursion limit must be greater or equal than 1')
        _sys.setrecursionlimit(min(limit, _LAB_MAX_RECURSION_LIMIT))
    safe_sys.setrecursionlimit = set_recursion_limit
    def get_recursion_limit():
        return _sys.getrecursionlimit()
    safe_sys.getrecursionlimit = get_recursion_limit
    safe_sys.__all__ = ('stdin', 'stdout', 'stderr', 'maxsize', 'setrecursionlimit', 'getrecursionlimit')
    original_import = _builtins.__import__
    def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
        if level or name.split('.')[0] not in _LAB_ALLOWED_MODULES:
            raise ImportError("Phòng Lab chưa hỗ trợ thư viện: " + name)
        if name == 'sys':
            return safe_sys
        if name.startswith('sys.'):
            raise ImportError("Phòng Lab chưa hỗ trợ thư viện: " + name)
        return original_import(name, globals, locals, fromlist, level)
    safe_builtins = dict(vars(_builtins))
    safe_builtins['__import__'] = guarded_import
    def no_file(*args, **kwargs):
        raise OSError("Bài thực hành sử dụng input() và print(), không đọc ghi tệp.")
    safe_builtins['open'] = no_file
    # dataclasses (including string annotations) looks up the defining module.
    main_module = _types.ModuleType('__main__')
    namespace = main_module.__dict__
    namespace['__builtins__'] = safe_builtins
    try:
        _sys.setrecursionlimit(min(old_recursion_limit, _LAB_MAX_RECURSION_LIMIT))
        _sys.modules['__main__'] = main_module
        _sys.stdin, _sys.stdout, _sys.stderr = input_buffer, output, output
        exec(compile(code, 'bai_lam.py', 'exec'), namespace)
        return _json.dumps({'success': True, 'output': output.getvalue()}, ensure_ascii=False)
    except BaseException:
        return _json.dumps({'success': False, 'output': output.getvalue(), 'error': _traceback.format_exc(limit=5)}, ensure_ascii=False)
    finally:
        _sys.stdin, _sys.stdout, _sys.stderr = old_in, old_out, old_err
        _sys.setrecursionlimit(old_recursion_limit)
        if old_main is None:
            _sys.modules.pop('__main__', None)
        else:
            _sys.modules['__main__'] = old_main
        namespace.clear()
`;

async function initialize() {
  try {
    importScripts(`${PYODIDE_URL}pyodide.js`);
    python = await loadPyodide({ indexURL: PYODIDE_URL });
    const response = await fetch(new URL('./library-policy.json', self.location.href));
    if (!response.ok) throw new Error('Không tải được danh sách thư viện Python.');
    python.globals.set('_lab_library_policy_json', await response.text());
    try {
      await python.runPythonAsync(HARNESS);
    } finally {
      python.globals.delete('_lab_library_policy_json');
    }
    // User programs are local exercises. Disable worker network APIs after bootstrap.
    self.fetch = () => Promise.reject(new Error('Network access is disabled in this lab.'));
    self.XMLHttpRequest = undefined;
    self.WebSocket = undefined;
    self.EventSource = undefined;
    self.importScripts = () => { throw new Error('External scripts are disabled in this lab.'); };
    self.postMessage({ type: 'ready' });
  } catch (error) {
    self.postMessage({ type: 'load-error', error: String(error?.message || error) });
  }
}

self.onmessage = async ({ data }) => {
  if (data?.type !== 'run' || !python) return;
  const { id, code, stdin } = data;
  try {
    if (typeof code !== 'string' || code.length > 32000 || typeof stdin !== 'string' || stdin.length > 16000) {
      throw new Error('Mã hoặc dữ liệu nhập vượt quá giới hạn.');
    }
    python.globals.set('_lab_code', code);
    python.globals.set('_lab_stdin', stdin);
    const result = JSON.parse(await python.runPythonAsync('_lab_execute(_lab_code, _lab_stdin)'));
    self.postMessage({ type: 'result', id, ...result });
  } catch (error) {
    self.postMessage({ type: 'result', id, success: false, output: '', error: String(error?.message || error) });
  } finally {
    python.globals.delete('_lab_code');
    python.globals.delete('_lab_stdin');
  }
};
void initialize();
