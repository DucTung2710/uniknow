import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { PYTHON_LAB_EXERCISES, normalizePythonOutput } from '../../src/components/labs/pythonLabExercises';
import { readPythonLabProgress, pythonLabStorageKey } from '../../src/components/labs/pythonLabStorage';
import { PythonLabRunner } from '../../src/components/labs/pythonLabRunner';
import { PYTHON_LAB_SOLUTIONS } from './pythonLabSolutions';
import { formatRouteHash, parseRouteFromHash, readActiveLabFromHash } from '../../src/utils/hashRouter';

class FakeWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  messages: Array<{ id: number; code: string; stdin: string }> = [];
  terminated = false;
  postMessage(message: { id: number; code: string; stdin: string }) { this.messages.push(message); }
  terminate() { this.terminated = true; }
  send(data: unknown) { this.onmessage?.({ data }); }
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
function fixture(options = {}) {
  const workers: FakeWorker[] = [];
  const runner = new PythonLabRunner({ ...options, createWorker: () => { const worker = new FakeWorker(); workers.push(worker); return worker as unknown as Worker; } });
  return { runner, workers };
}

interface PythonJob { code: string; stdin?: string }
interface HarnessResult { success: boolean; output: string; error?: string }
const libraryPolicy = JSON.parse(readFileSync('public/labs/python/library-policy.json', 'utf8'));

function executePythonJobs(jobs: PythonJob[]): HarnessResult[] {
  const source = readFileSync('public/labs/python/python.worker.js', 'utf8');
  const harness = source.match(/const HARNESS = `([\s\S]*?)`;/)?.[1];
  assert.ok(harness);
  const script = [
    'import sys,json',
    'payload=json.load(sys.stdin)',
    '_lab_library_policy_json=json.dumps(payload["libraryPolicy"])',
    'exec(payload["harness"])',
    'original=(sys.stdin,sys.stdout,sys.stderr,sys.getrecursionlimit(),sys.modules.get("__main__"))',
    'results=[]',
    'for job in payload["jobs"]:',
    '    results.append(json.loads(_lab_execute(job["code"],job.get("stdin", ""))))',
    '    assert (sys.stdin,sys.stdout,sys.stderr,sys.getrecursionlimit(),sys.modules.get("__main__")) == original',
    'print(json.dumps(results,ensure_ascii=False))',
  ].join('\n');
  // Use PYTHON_LAB_PYTHON on machines where Python is not on PATH.
  const python = process.env.PYTHON_LAB_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const outcome = spawnSync(python, ['-X', 'utf8', '-c', script], { input: JSON.stringify({ harness, libraryPolicy, jobs }), encoding: 'utf8', timeout: 15000 });
  assert.equal(outcome.status, 0, outcome.error?.message || outcome.stderr);
  return JSON.parse(outcome.stdout);
}

function expectPythonOutput(code: string, stdin: string, expected: string): void {
  const [result] = executePythonJobs([{ code, stdin }]);
  assert.equal(result.success, true, result.error);
  assert.equal(result.output, expected);
}

test('30 bài độc lập, 10 bài mỗi cấp, đề và dữ liệu biên đầy đủ', () => {
  assert.equal(PYTHON_LAB_EXERCISES.length, 30);
  assert.equal(new Set(PYTHON_LAB_EXERCISES.map((item) => item.id)).size, 30);
  for (const level of ['beginner', 'intermediate', 'advanced']) assert.equal(PYTHON_LAB_EXERCISES.filter((item) => item.level === level).length, 10);
  for (const item of PYTHON_LAB_EXERCISES) {
    assert.ok(item.task && item.inputFormat && item.outputFormat && item.hint && item.starter);
    assert.ok(item.tests.length >= 3);
  }
});

test('30 lời giải chạy qua đúng harness Python của worker và toàn bộ test công khai', () => {
  const jobs = PYTHON_LAB_EXERCISES.flatMap((item, index) => item.tests.map((tc) => ({ id: item.id, code: PYTHON_LAB_SOLUTIONS[index], stdin: `${tc.stdin}\n`, expected: tc.expected })));
  const results = executePythonJobs(jobs);
  for (let index = 0; index < jobs.length; index++) {
    assert.equal(results[index].success, true, `${jobs[index].id}: ${results[index].error}`);
    assert.equal(normalizePythonOutput(results[index].output), jobs[index].expected, `${jobs[index].id} input ${JSON.stringify(jobs[index].stdin)}`);
  }
  assert.equal(PYTHON_LAB_SOLUTIONS.length, 30);
});

test('import sys, stdin.readline và typing List/Optional chạy đúng dữ liệu test', () => {
  expectPythonOutput([
    'import sys',
    'from typing import List, Optional',
    'def total(values: List[int]) -> Optional[int]:',
    '    return sum(values) if values else None',
    'n = int(sys.stdin.readline())',
    'values: List[int] = list(map(int, sys.stdin.readline().split()))',
    'assert len(values) == n',
    'sys.stdout.write(str(total(values)) + "\\n")',
  ].join('\n'), '4\n2 3 5 7\n', '17\n');
});

test('sys.stdin chia sẻ vị trí đọc với input(), hỗ trợ read, readlines, kích thước và EOF', () => {
  expectPythonOutput([
    'import sys',
    'print(repr(sys.stdin.readline()))',
    'print(input())',
    'print(repr(sys.stdin.read(2)))',
    'print(repr(sys.stdin.readline(2)))',
    'print(repr(sys.stdin.readline()))',
    'print(repr(sys.stdin.readlines()))',
    'print(repr(sys.stdin.read()), repr(sys.stdin.readline()), sys.stdin.readlines())',
    'try:',
    '    input()',
    'except EOFError:',
    '    print("EOF")',
  ].join('\n'), 'α\r\nβ\r\n12345\r\n\r\ncuối', "'α\\n'\nβ\n'12'\n'34'\n'5\\n'\n['\\n', 'cuối']\n'' '' []\nEOF\n");
  expectPythonOutput('from sys import stdin\nprint(input())\nprint(repr(stdin.read()))', 'đầu\nphần còn lại\n', "đầu\n'phần còn lại\\n'\n");
  expectPythonOutput('import sys\nprint(repr(sys.stdin.read()), sys.stdin.readlines())', '', "'' []\n");
});

test('sys.stdout ghi đúng console và chịu cùng giới hạn 64.000 ký tự', () => {
  expectPythonOutput('from sys import stdout\nn = stdout.write("Xin ")\nprint("chào", n)\nstdout.writelines(["a", "b"])\nstdout.flush()', '', 'Xin chào 4\nab');
  const results = executePythonJobs([
    { code: 'import sys\nsys.stdout.write("x" * 64000)' },
    { code: 'import sys\nsys.stdout.write("x" * 64001)' },
    { code: 'import sys\nsys.stdout.writelines(["x" * 32000, "y" * 32001])' },
  ]);
  assert.equal(results[0].success, true);
  assert.equal(results[0].output.length, 64000);
  for (const result of results.slice(1)) {
    assert.equal(result.success, false);
    assert.match(result.error!, /64.000/);
    assert.ok(result.output.length <= 64000);
  }
});

test('sys giới hạn đệ quy, chặn thuộc tính nhạy cảm và không giữ trạng thái giữa các test', () => {
  const jobs = [
    { code: 'import sys\nassert sys.maxsize > 2**30\nsys.setrecursionlimit(1500)\nassert sys.getrecursionlimit() == 1500\nsys.setrecursionlimit(10**9)\nprint(sys.getrecursionlimit())\nsys.extra = 42', expected: `${libraryPolicy.maxRecursionLimit}\n` },
    { code: 'import sys\nassert not hasattr(sys, "extra")\nprint("fresh")', expected: 'fresh\n' },
    { code: 'import sys\nsys.setrecursionlimit(0)', error: /ValueError/ },
    { code: 'import sys\nsys.setrecursionlimit(2.5)', error: /TypeError/ },
    { code: 'import sys\nsys.setrecursionlimit(1500)\nraise RuntimeError("test failure")', error: /test failure/ },
    { code: 'import sys\nfor attr in ("modules", "path", "meta_path", "path_hooks", "_getframe", "__stdin__", "__stdout__"):\n    assert not hasattr(sys, attr)\nprint("blocked")', expected: 'blocked\n' },
    ...['from sys import modules', 'import sys.modules', 'import os', 'import js', 'import pathlib', 'from . import math'].map((code) => ({ code, error: /ImportError/ })),
    { code: 'open("test.txt", "w")', error: /OSError/ },
  ];
  const results = executePythonJobs(jobs);
  for (let i = 0; i < jobs.length; i++) {
    if ('error' in jobs[i]) {
      assert.equal(results[i].success, false, jobs[i].code);
      assert.match(results[i].error!, jobs[i].error!);
    } else {
      assert.equal(results[i].success, true, results[i].error);
      assert.equal(results[i].output, jobs[i].expected);
    }
  }
});

test('toàn bộ thư viện công bố có thể import; dataclasses, typing, queue, io, sys.exit và thư viện thuật toán hoạt động', () => {
  const required = [
    '__future__', 'sys', 'typing', 'math', 'cmath', 'collections', 'itertools',
    'functools', 'operator', 'string', 're', 'bisect', 'heapq',
    'statistics', 'decimal', 'fractions', 'random', 'json', 'copy',
    'datetime', 'calendar', 'time', 'dataclasses', 'enum', 'abc',
    'array', 'queue', 'io', 'csv', 'unicodedata', 'hashlib', 'base64',
    'binascii', 'uuid', 'secrets', 'textwrap', 'pprint', 'difflib',
    'numbers', 'struct', 'zlib', 'contextlib', 'graphlib',
  ];
  assert.deepEqual(libraryPolicy.modules, required);
  assert.deepEqual(Object.keys(libraryPolicy.packages), [
    'numpy', 'sympy', 'mpmath', 'pandas', 'scipy',
    'matplotlib', 'pylab', 'mpl_toolkits', 'networkx', 'sklearn', 'PIL',
  ]);
  expectPythonOutput('from __future__ import annotations\n' + required.filter((m) => m !== '__future__').map((name) => `import ${name}`).join('\n') + '\nprint("all imported")', '', 'all imported\n');
  expectPythonOutput([
    'from __future__ import annotations',
    'from dataclasses import dataclass, fields',
    'from typing import ClassVar, List, Optional',
    '@dataclass',
    'class Item:',
    '    label: ClassVar[str] = "item"',
    '    values: List[int]',
    '    other: Optional[int] = None',
    'assert [f.name for f in fields(Item)] == ["values", "other"]',
    'from collections import Counter',
    'from collections.abc import Iterable',
    'from queue import Queue',
    'from array import array',
    'from decimal import Decimal',
    'from fractions import Fraction',
    'from datetime import date',
    'from enum import Enum',
    'from abc import ABC, abstractmethod',
    'from graphlib import TopologicalSorter',
    'import math, cmath, itertools, functools, operator, string, re, bisect, heapq, statistics, random, json, copy',
    'import calendar, time, io, csv, unicodedata, hashlib, base64, binascii, uuid, secrets, textwrap, pprint, difflib, numbers, struct, zlib, contextlib',
    'class Kind(Enum):',
    '    VALUE = 1',
    'class Base(ABC):',
    '    @abstractmethod',
    '    def value(self): pass',
    'values = Item([1, 2, 3]).values',
    'q = Queue(); q.put(sum(values)); assert q.get() == 6',
    'assert isinstance(values, Iterable) and Counter("aba")["a"] == 2',
    'assert math.isqrt(16) == 4 and cmath.sqrt(-1) == 1j',
    'assert list(itertools.accumulate(values)) == [1, 3, 6]',
    'assert functools.reduce(operator.add, values) == 6',
    'assert "a" in string.ascii_lowercase and re.fullmatch("a+", "aaa")',
    'assert bisect.bisect_left(values, 2) == 1 and heapq.nlargest(1, values) == [3]',
    'assert statistics.mean(values) == 2 and Decimal("0.1") + Decimal("0.2") == Decimal("0.3")',
    'assert Fraction(2, 4) == Fraction(1, 2) and random.Random(0).randint(1, 1) == 1',
    'assert json.loads(json.dumps(values)) == copy.deepcopy(values)',
    'assert date(2024, 2, 29).day == 29 and calendar.isleap(2024) and list(array("i", values)) == values',
    'buf = io.StringIO("a,b\\n1,2\\n"); assert list(csv.reader(buf)) == [["a", "b"], ["1", "2"]]',
    'assert len(io.BytesIO(b"hi").getvalue()) == 2',
    'assert unicodedata.normalize("NFC", "e\\u0301") == "\\u00e9"',
    'assert len(hashlib.sha256(b"hi").hexdigest()) == 64 and base64.b64decode(base64.b64encode(b"hi")) == b"hi"',
    'assert binascii.hexlify(b"A") == b"41" and len(str(uuid.uuid4())) == 36 and len(secrets.token_hex(4)) == 8',
    'assert textwrap.shorten("a b c", 3) == "..." and difflib.SequenceMatcher(None, "abc", "abd").ratio() > 0.5',
    'assert isinstance(3, numbers.Integral) and struct.unpack(">H", struct.pack(">H", 513))[0] == 513',
    'assert zlib.decompress(zlib.compress(b"uniknow")) == b"uniknow"',
    'assert list(TopologicalSorter({"b": {"a"}}).static_order()) == ["a", "b"]',
    'assert time.perf_counter() >= 0',
    'with contextlib.suppress(ZeroDivisionError): 1 / 0',
    'print("stdlib OK")',
  ].join('\n'), '', 'stdlib OK\n');
  expectPythonOutput('import sys\nprint("before")\nsys.exit(0)\nprint("after")', '', 'before\n');
  const exitErr = executePythonJobs([
    { code: 'import sys\nsys.exit(2)' },
    { code: 'import io\nio.open("test.txt", "w")' },
    { code: 'import io.open' },
    { code: 'import sys\nsys.set_int_max_str_digits(500)' },
    { code: 'import sys\nsys.set_int_max_str_digits(0)\nprint(sys.get_int_max_str_digits())' },
  ]);
  assert.equal(exitErr[0].success, false); assert.match(exitErr[0].error!, /SystemExit: 2/);
  assert.equal(exitErr[1].success, false); assert.match(exitErr[1].error!, /OSError/);
  assert.equal(exitErr[2].success, false); assert.match(exitErr[2].error!, /ImportError/);
  assert.equal(exitErr[3].success, false); assert.match(exitErr[3].error!, /ValueError/);
  assert.equal(exitErr[4].success, true); assert.equal(exitErr[4].output, `${libraryPolicy.maxIntStrDigits}\n`);
});

test('không tính thời gian tải Python vào giới hạn chạy bài; worker được dùng lại', async () => {
  const { runner, workers } = fixture({ executionTimeoutMs: 20 });
  const first = runner.run('print(1)', '');
  await new Promise((resolve) => setTimeout(resolve, 35));
  assert.equal(workers[0].terminated, false);
  workers[0].send({ type: 'ready' }); await tick();
  workers[0].send({ type: 'result', id: workers[0].messages[0].id, success: true, output: '1\n' });
  assert.equal((await first).output, '1\n');
  const second = runner.run('print(2)', ''); await tick();
  workers[0].send({ type: 'result', id: workers[0].messages[1].id, success: true, output: '2\n' });
  assert.equal((await second).success, true);
  assert.equal(workers.length, 1); runner.cancel();
});

test('vòng lặp vô hạn bị timeout; lần chạy kế tiếp khởi tạo worker mới', async () => {
  const { runner, workers } = fixture({ executionTimeoutMs: 15 });
  const first = runner.run('while True: pass', ''); workers[0].send({ type: 'ready' });
  assert.equal((await first).timedOut, true); assert.equal(workers[0].terminated, true);
  const next = runner.run('print(3)', ''); workers[1].send({ type: 'ready' }); await tick();
  workers[1].send({ type: 'result', id: workers[1].messages[0].id, success: true, output: '3' });
  assert.equal((await next).success, true); runner.cancel();
});

test('Dừng được cả khi đang tải và khi đang chạy; không nhận kết quả cũ', async () => {
  const { runner, workers } = fixture();
  const loading = runner.run('print(1)', ''); runner.cancel();
  assert.equal((await loading).stopped, true);
  const running = runner.run('while True: pass', ''); workers[1].send({ type: 'ready' }); await tick();
  runner.cancel(); workers[1].send({ type: 'result', id: 1, success: true, output: 'late' });
  assert.equal((await running).stopped, true); assert.equal(workers[1].terminated, true);
});

test('lỗi tải có thông báo, không tự chuyển sang tập con Python khác', async () => {
  const { runner, workers } = fixture(); const run = runner.run('print(1)', '');
  workers[0].send({ type: 'load-error' });
  assert.match((await run).error!, /Không tải được Python/);
  assert.equal(workers[0].messages.length, 0);
});

test('không treo khi worker lỗi và không chạy hai chương trình đồng thời', async () => {
  const { runner, workers } = fixture(); const first = runner.run('print(1)', '');
  assert.match((await runner.run('print(2)', '')).error!, /chương trình khác/);
  workers[0].send({ type: 'ready' }); await tick(); workers[0].onerror!({ preventDefault() {} });
  assert.equal((await first).success, false); assert.equal(workers[0].terminated, true);
});

test('giới hạn đầu vào và đầu ra, trả lỗi cú pháp nguyên vẹn', async () => {
  const { runner, workers } = fixture();
  assert.equal((await runner.run('x'.repeat(32001), '')).success, false); assert.equal(workers.length, 0);
  const run = runner.run('print(', ''); workers[0].send({ type: 'ready' }); await tick();
  workers[0].send({ type: 'result', id: workers[0].messages[0].id, success: false, output: 'x'.repeat(65000), error: 'SyntaxError: missing parenthesis' });
  const result = await run; assert.equal(result.output.length, 64000); assert.match(result.error!, /SyntaxError/); runner.cancel();
});

test('tiến độ giữ bài và tách tài khoản; bỏ dữ liệu lưu sai định dạng', () => {
  const progress = readPythonLabProgress(JSON.stringify({ version: 1, selected: 'py-20', mode: 'free', drafts: { 'py-20': { code: 'print(5)', stdin: '5' }, free: { code: 'input()', stdin: '' }, bad: { code: 'x', stdin: '' } }, completed: ['py-01', 'py-01', 'not-real'] }));
  assert.equal(progress.selected, 'py-20'); assert.equal(progress.drafts['py-20'].code, 'print(5)');
  assert.deepEqual(progress.completed, ['py-01']); assert.equal(progress.drafts.bad, undefined);
  assert.notEqual(pythonLabStorageKey('student-a'), pythonLabStorageKey('student-b'));
  assert.deepEqual(readPythonLabProgress('broken'), readPythonLabProgress(null));
  assert.equal(readPythonLabProgress('{"version":1,"selected":"bad"}').selected, 'py-01');
});

test('liên kết trực tiếp mở đúng Python và Mạch số; bộ định tuyến không xóa tab', () => {
  for (const lab of ['python', 'logic3d', 'jetbot']) {
    const hash = `#/phong-lab?lab=${lab}`;
    assert.equal(parseRouteFromHash(hash), 'phong-lab');
    assert.equal(readActiveLabFromHash(hash), lab);
    assert.equal(formatRouteHash('phong-lab', hash), hash);
  }
  assert.equal(readActiveLabFromHash('#/admin?lab=python'), null);
  assert.equal(formatRouteHash('phong-lab', '#/phong-lab?lab=unknown'), '#/phong-lab');
  assert.equal(formatRouteHash('landing', '#/phong-lab?lab=python'), '#/landing');
});

test('runner tạm dừng timeout khi tải gói khoa học và lọc ảnh PNG hợp lệ', async () => {
  const { runner, workers } = fixture({ loadTimeoutMs: 200, executionTimeoutMs: 25 });
  const phases: Array<{ phase: string; packages?: string[] }> = [];
  const runPromise = runner.run('import numpy', '', (phase, packages) => phases.push(packages ? { phase, packages } : { phase }));
  workers[0].send({ type: 'ready' });
  await tick();
  const id = workers[0].messages[0].id;
  workers[0].send({ type: 'phase', id, phase: 'loading-packages', packages: ['numpy'] });
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(workers[0].terminated, false);
  workers[0].send({ type: 'phase', id, phase: 'running', scientific: true });
  workers[0].send({
    type: 'result',
    id,
    success: true,
    output: 'ok\n',
    images: ['data:image/png;base64,AAAA', 'javascript:alert(1)', 'https://evil.example/a.png'],
  });
  const result = await runPromise;
  assert.equal(result.success, true);
  assert.deepEqual(result.images, ['data:image/png;base64,AAAA']);
  assert.deepEqual(phases, [
    { phase: 'loading' },
    { phase: 'running' },
    { phase: 'loading-packages', packages: ['numpy'] },
    { phase: 'running' },
  ]);
  runner.cancel();
});
