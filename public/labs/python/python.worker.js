/* Dedicated Python lab worker. Nothing is evaluated on the web server. */
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
let python;
let realFetch = null;
const loadedPackages = new Set();
let matplotlibConfigured = false;

const HARNESS = `
import ast as _ast, base64 as _base64, io as _io, sys as _sys, json as _json, traceback as _traceback, builtins as _builtins
import types as _types, operator as _operator

_lab_policy = _json.loads(_lab_library_policy_json)
_LAB_STDLIB_MODULES = frozenset(_lab_policy['modules'])
_LAB_PACKAGE_MAP = dict(_lab_policy.get('packages', {}))
_LAB_ALLOWED_MODULES = _LAB_STDLIB_MODULES | frozenset(_LAB_PACKAGE_MAP.keys())
_LAB_MAX_RECURSION_LIMIT = _lab_policy['maxRecursionLimit']
_LAB_MAX_INT_STR_DIGITS = _lab_policy.get('maxIntStrDigits', 50000)

_lab_images = []
_LAB_MAX_IMAGES = 6
_LAB_MAX_IMAGE_BYTES = 2 * 1024 * 1024
_lab_image_bytes = 0

def _lab_capture_matplotlib(*args, **kwargs):
    global _lab_image_bytes
    if 'matplotlib.pyplot' not in _sys.modules:
        return
    plt = _sys.modules['matplotlib.pyplot']
    for num in list(plt.get_fignums()):
        if len(_lab_images) >= _LAB_MAX_IMAGES:
            break
        fig = plt.figure(num)
        buf = _io.BytesIO()
        fig.savefig(buf, format='png', dpi=120, bbox_inches='tight')
        raw = buf.getvalue()
        if _lab_image_bytes + len(raw) <= _LAB_MAX_IMAGE_BYTES:
            _lab_image_bytes += len(raw)
            _lab_images.append('data:image/png;base64,' + _base64.b64encode(raw).decode('ascii'))
    plt.close('all')

def _lab_detect_packages(code):
    try:
        tree = _ast.parse(code)
    except SyntaxError:
        return '[]'
    pkgs = []
    seen = set()
    for node in _ast.walk(tree):
        if isinstance(node, _ast.Import):
            for alias in node.names:
                root = alias.name.split('.')[0]
                pkg = _LAB_PACKAGE_MAP.get(root)
                if pkg and pkg not in seen:
                    seen.add(pkg)
                    pkgs.append(pkg)
        elif isinstance(node, _ast.ImportFrom):
            if node.level == 0 and node.module:
                root = node.module.split('.')[0]
                pkg = _LAB_PACKAGE_MAP.get(root)
                if pkg and pkg not in seen:
                    seen.add(pkg)
                    pkgs.append(pkg)
    return _json.dumps(pkgs)

class _LabOutput(_io.StringIO):
    def write(self, text):
        if self.tell() + len(text) > 64000:
            raise RuntimeError("Kết quả vượt quá giới hạn 64.000 ký tự.")
        return super().write(text)

    def writelines(self, lines):
        for line in lines:
            self.write(line)

def _lab_execute(code, stdin):
    global _lab_image_bytes
    _lab_images.clear()
    _lab_image_bytes = 0
    old_in, old_out, old_err = _sys.stdin, _sys.stdout, _sys.stderr
    old_recursion_limit = _sys.getrecursionlimit()
    old_int_max = _sys.get_int_max_str_digits() if hasattr(_sys, 'get_int_max_str_digits') else None
    old_main = _sys.modules.get('__main__')
    input_buffer = _io.StringIO(stdin, newline=None)
    output = _LabOutput()

    def no_file(*args, **kwargs):
        raise OSError("Bài thực hành sử dụng input() và print(), không đọc ghi tệp.")

    # Never return the interpreter's real sys module or its module registry.
    safe_sys = _types.ModuleType('sys')
    safe_sys.stdin, safe_sys.stdout, safe_sys.stderr = input_buffer, output, output
    safe_sys.maxsize = _sys.maxsize
    safe_sys.version = _sys.version
    safe_sys.version_info = _sys.version_info
    safe_sys.float_info = _sys.float_info
    safe_sys.int_info = _sys.int_info
    def safe_exit(code=0):
        raise SystemExit(code)
    safe_sys.exit = safe_exit
    def set_recursion_limit(limit):
        limit = _operator.index(limit)
        if limit < 1:
            raise ValueError('recursion limit must be greater or equal than 1')
        _sys.setrecursionlimit(min(limit, _LAB_MAX_RECURSION_LIMIT))
    safe_sys.setrecursionlimit = set_recursion_limit
    def get_recursion_limit():
        return _sys.getrecursionlimit()
    safe_sys.getrecursionlimit = get_recursion_limit
    sys_exports = ['stdin', 'stdout', 'stderr', 'maxsize', 'version', 'version_info', 'float_info', 'int_info', 'exit', 'setrecursionlimit', 'getrecursionlimit']
    if hasattr(_sys, 'set_int_max_str_digits'):
        def set_int_max_str_digits(maxdigits):
            val = _operator.index(maxdigits)
            if val < 0 or (0 < val < 640):
                raise ValueError('maxdigits must be 0 or larger than 640')
            clamped = _LAB_MAX_INT_STR_DIGITS if (val == 0 or val > _LAB_MAX_INT_STR_DIGITS) else val
            _sys.set_int_max_str_digits(clamped)
        def get_int_max_str_digits():
            return _sys.get_int_max_str_digits()
        safe_sys.set_int_max_str_digits = set_int_max_str_digits
        safe_sys.get_int_max_str_digits = get_int_max_str_digits
        sys_exports.extend(['set_int_max_str_digits', 'get_int_max_str_digits'])
    safe_sys.__all__ = tuple(sys_exports)

    # Expose only in-memory streams from io; block filesystem open().
    safe_io = _types.ModuleType('io')
    safe_io.StringIO = _io.StringIO
    safe_io.BytesIO = _io.BytesIO
    safe_io.IOBase = _io.IOBase
    safe_io.RawIOBase = _io.RawIOBase
    safe_io.BufferedIOBase = _io.BufferedIOBase
    safe_io.TextIOBase = _io.TextIOBase
    safe_io.UnsupportedOperation = _io.UnsupportedOperation
    safe_io.DEFAULT_BUFFER_SIZE = _io.DEFAULT_BUFFER_SIZE
    safe_io.open = no_file
    safe_io.__all__ = ('StringIO', 'BytesIO', 'IOBase', 'RawIOBase', 'BufferedIOBase', 'TextIOBase', 'UnsupportedOperation', 'DEFAULT_BUFFER_SIZE', 'open')

    original_import = _builtins.__import__
    def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
        if level or name.split('.')[0] not in _LAB_ALLOWED_MODULES:
            raise ImportError("Phòng Lab chưa hỗ trợ thư viện: " + name)
        if name == 'sys':
            return safe_sys
        if name.startswith('sys.'):
            raise ImportError("Phòng Lab chưa hỗ trợ thư viện: " + name)
        if name == 'io':
            return safe_io
        if name.startswith('io.'):
            raise ImportError("Phòng Lab chưa hỗ trợ thư viện: " + name)
        return original_import(name, globals, locals, fromlist, level)

    safe_builtins = dict(vars(_builtins))
    safe_builtins['__import__'] = guarded_import
    safe_builtins['open'] = no_file
    # dataclasses (including string annotations) looks up the defining module.
    main_module = _types.ModuleType('__main__')
    namespace = main_module.__dict__
    namespace['__builtins__'] = safe_builtins
    try:
        _sys.setrecursionlimit(min(old_recursion_limit, _LAB_MAX_RECURSION_LIMIT))
        _sys.modules['__main__'] = main_module
        _sys.stdin, _sys.stdout, _sys.stderr = input_buffer, output, output
        if 'matplotlib.pyplot' in _sys.modules:
            _sys.modules['matplotlib.pyplot'].show = _lab_capture_matplotlib
        exec(compile(code, 'bai_lam.py', 'exec'), namespace)
        _lab_capture_matplotlib()
        return _json.dumps({'success': True, 'output': output.getvalue(), 'images': list(_lab_images)}, ensure_ascii=False)
    except SystemExit as _exc:
        _lab_capture_matplotlib()
        if _exc.code is None or _exc.code == 0:
            return _json.dumps({'success': True, 'output': output.getvalue(), 'images': list(_lab_images)}, ensure_ascii=False)
        return _json.dumps({'success': False, 'output': output.getvalue(), 'error': f'SystemExit: {_exc.code}', 'images': list(_lab_images)}, ensure_ascii=False)
    except BaseException:
        return _json.dumps({'success': False, 'output': output.getvalue(), 'error': _traceback.format_exc(limit=5), 'images': list(_lab_images)}, ensure_ascii=False)
    finally:
        _sys.stdin, _sys.stdout, _sys.stderr = old_in, old_out, old_err
        _sys.setrecursionlimit(old_recursion_limit)
        if old_int_max is not None and hasattr(_sys, 'set_int_max_str_digits'):
            _sys.set_int_max_str_digits(old_int_max)
        if 'matplotlib.pyplot' in _sys.modules:
            _sys.modules['matplotlib.pyplot'].close('all')
        if old_main is None:
            _sys.modules.pop('__main__', None)
        else:
            _sys.modules['__main__'] = old_main
        _lab_images.clear()
        _lab_image_bytes = 0
        namespace.clear()
`;

const disableNetwork = () => {
  self.fetch = () => Promise.reject(new Error('Network access is disabled in this lab.'));
};

async function loadMissingPackages(packages, id) {
  const missing = packages.filter((pkg) => !loadedPackages.has(pkg));
  if (!missing.length) return;
  self.postMessage({ type: 'phase', id, phase: 'loading-packages', packages: missing });
  self.fetch = (input, init) => {
    const url = typeof input === 'string'
      ? input
      : input && typeof input === 'object' && 'url' in input
        ? String(input.url)
        : String(input || '');
    if (url.startsWith(PYODIDE_URL)) return realFetch(input, init);
    return Promise.reject(new Error('Network access is disabled in this lab.'));
  };
  try {
    await python.loadPackage(missing);
    for (const pkg of missing) loadedPackages.add(pkg);
    if (missing.includes('matplotlib') && !matplotlibConfigured) {
      await python.runPythonAsync(
        "import matplotlib\nmatplotlib.use('Agg')\nimport matplotlib.pyplot as _lab_plt\n_lab_plt.show = _lab_capture_matplotlib"
      );
      matplotlibConfigured = true;
    }
  } finally {
    disableNetwork();
  }
}

async function initialize() {
  try {
    importScripts(`${PYODIDE_URL}pyodide.js`);
    python = await loadPyodide({ indexURL: PYODIDE_URL });
    const response = await fetch(new URL('./library-policy.json?v=2', self.location.href), { cache: 'no-cache' });
    if (!response.ok) throw new Error('Không tải được danh sách thư viện Python.');
    python.globals.set('_lab_library_policy_json', await response.text());
    try {
      await python.runPythonAsync(HARNESS);
    } finally {
      python.globals.delete('_lab_library_policy_json');
    }
    // User programs are local exercises. Restrict network APIs after bootstrap.
    realFetch = self.fetch.bind(self);
    disableNetwork();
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
    const requiredPackages = JSON.parse(await python.runPythonAsync('_lab_detect_packages(_lab_code)'));
    if (requiredPackages.length > 0) {
      await loadMissingPackages(requiredPackages, id);
    }
    self.postMessage({ type: 'phase', id, phase: 'running', scientific: requiredPackages.length > 0 });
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
