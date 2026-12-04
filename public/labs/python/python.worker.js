/* Dedicated Python lab worker. Nothing is evaluated on the web server. */
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
let python;
const HARNESS = `
import io as _io, sys as _sys, json as _json, traceback as _traceback, builtins as _builtins

class _LabOutput(_io.StringIO):
    def write(self, text):
        if self.tell() + len(text) > 64000:
            raise RuntimeError("Kết quả vượt quá giới hạn 64.000 ký tự.")
        return super().write(text)

def _lab_execute(code, stdin):
    old_in, old_out, old_err = _sys.stdin, _sys.stdout, _sys.stderr
    output = _LabOutput()
    allowed = {'math', 'random', 'statistics', 'string', 'collections', 'itertools', 'functools', 'heapq', 'bisect', 'json', 're', 'decimal', 'fractions'}
    original_import = _builtins.__import__
    def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
        if level or name.split('.')[0] not in allowed:
            raise ImportError("Phòng Lab chưa hỗ trợ thư viện: " + name)
        return original_import(name, globals, locals, fromlist, level)
    safe_builtins = dict(vars(_builtins))
    safe_builtins['__import__'] = guarded_import
    def no_file(*args, **kwargs):
        raise OSError("Bài thực hành sử dụng input() và print(), không đọc ghi tệp.")
    safe_builtins['open'] = no_file
    namespace = {'__name__': '__main__', '__builtins__': safe_builtins}
    try:
        _sys.stdin, _sys.stdout, _sys.stderr = _io.StringIO(stdin), output, output
        exec(compile(code, 'bai_lam.py', 'exec'), namespace)
        return _json.dumps({'success': True, 'output': output.getvalue()}, ensure_ascii=False)
    except BaseException:
        return _json.dumps({'success': False, 'output': output.getvalue(), 'error': _traceback.format_exc(limit=5)}, ensure_ascii=False)
    finally:
        _sys.stdin, _sys.stdout, _sys.stderr = old_in, old_out, old_err
        namespace.clear()
`;

async function initialize() {
  try {
    importScripts(`${PYODIDE_URL}pyodide.js`);
    python = await loadPyodide({ indexURL: PYODIDE_URL });
    await python.runPythonAsync(HARNESS);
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
