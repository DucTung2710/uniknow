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
  const source = readFileSync('public/labs/python/python.worker.js', 'utf8');
  const harness = source.match(/const HARNESS = `([\s\S]*?)`;/)?.[1];
  assert.ok(harness);
  const jobs = PYTHON_LAB_EXERCISES.flatMap((item, index) => item.tests.map((tc) => ({ id: item.id, code: PYTHON_LAB_SOLUTIONS[index], stdin: `${tc.stdin}\n`, expected: tc.expected })));
  // Use PYTHON_LAB_PYTHON on machines where python3 is not on PATH.
  const script = 'import sys,json\npayload=json.load(sys.stdin)\nexec(payload["harness"])\nresults=[]\nfor job in payload["jobs"]:\n    result=json.loads(_lab_execute(job["code"],job["stdin"]))\n    results.append(result)\nprint(json.dumps(results,ensure_ascii=False))';
  const python = process.env.PYTHON_LAB_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const outcome = spawnSync(python, ['-X', 'utf8', '-c', script], { input: JSON.stringify({ harness, jobs }), encoding: 'utf8', timeout: 15000 });
  assert.equal(outcome.status, 0, outcome.error?.message || outcome.stderr);
  const results = JSON.parse(outcome.stdout);
  for (let index = 0; index < jobs.length; index++) {
    assert.equal(results[index].success, true, `${jobs[index].id}: ${results[index].error}`);
    assert.equal(normalizePythonOutput(results[index].output), jobs[index].expected, `${jobs[index].id} input ${JSON.stringify(jobs[index].stdin)}`);
  }
  assert.equal(PYTHON_LAB_SOLUTIONS.length, 30);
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
