import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Exercise the production worker and its shared policy in real Pyodide/WASM.
const root = fileURLToPath(new URL('../', import.meta.url));
const policy = JSON.parse(await fs.readFile(path.join(root, 'public/labs/python/library-policy.json'), 'utf8'));
let playwright;
try { playwright = await import('playwright'); }
catch { playwright = await import(pathToFileURL(path.resolve(path.dirname(process.execPath), '../node_modules/playwright/index.mjs')).href); }

const cases = [
  {
    name: 'sys + typing + readline + input + stdout',
    code: 'import sys\nfrom typing import List, Optional\ndef total(xs: List[int]) -> Optional[int]:\n    return sum(xs) if xs else None\nn = int(sys.stdin.readline())\nxs = list(map(int, input().split()))\nassert len(xs) == n\nsys.stdout.write(str(total(xs)) + "\\n")',
    stdin: '4\n2 3 5 7\n', output: '17\n',
  },
  {
    name: 'read/readlines share the test input cursor',
    code: 'import sys\nprint(input())\nprint(repr(sys.stdin.read(2)))\nprint(repr(sys.stdin.readline()))\nprint(repr(sys.stdin.readlines()))\nprint(repr(sys.stdin.read()))',
    stdin: 'đầu\r\n123\r\n\r\ncuối', output: "đầu\n'12'\n'3\\n'\n['\\n', 'cuối']\n''\n",
  },
  {
    name: 'empty input and EOF',
    code: 'from sys import stdin\nprint(repr(stdin.readline()), stdin.readlines())\ntry:\n    input()\nexcept EOFError:\n    print("EOF")',
    output: "'' []\nEOF\n",
  },
  {
    name: 'all advertised standard modules import',
    code: 'from __future__ import annotations\n' + policy.modules.filter((m) => m !== '__future__').map((name) => `import ${name}`).join('\n') + '\nprint("imports OK")', output: 'imports OK\n',
  },
  {
    name: 'sys.exit(0), io.StringIO, csv, graphlib, unicodedata and hashlib',
    code: 'import sys, io, csv, unicodedata, hashlib\nfrom graphlib import TopologicalSorter\nbuf = io.StringIO("k,v\\nx,10\\n")\nprint(list(csv.reader(buf))[1][1], unicodedata.normalize("NFC", "a\\u0301"), len(hashlib.sha256(b"x").hexdigest()), list(TopologicalSorter({"b": {"a"}}).static_order()))\nsys.exit(0)\nprint("unreachable")',
    output: "10 á 64 ['a', 'b']\n",
  },
  { name: 'io.open denied', code: 'import io\nio.open("test.txt", "w")', error: 'OSError' },
  {
    name: 'numpy and sympy computation',
    code: 'import numpy as np, sympy as sp\na = np.array([1, 2, 3])\nx = sp.Symbol("x")\nprint(int(a.sum()), sp.solve(x**2 - 9, x))',
    output: '6 [-3, 3]\n',
  },
  {
    name: 'pandas, scipy, networkx, sklearn and PIL',
    code: 'import pandas as pd, scipy.linalg as la, networkx as nx, sklearn.linear_model as lm\nfrom PIL import Image\ndf = pd.DataFrame({"x": [1, 2], "y": [3, 4]})\nprint(int(df["y"].sum()), round(float(la.det([[1, 2], [3, 4]]))), nx.shortest_path_length(nx.path_graph(4), 0, 3), hasattr(lm, "LinearRegression"), Image.new("RGB", (4, 4)).size)',
    output: '7 -2 3 True (4, 4)\n',
  },
  {
    name: 'matplotlib renders PNG chart',
    code: 'import matplotlib.pyplot as plt\nplt.figure(figsize=(3, 2))\nplt.plot([1, 2, 3], [2, 4, 1])\nplt.title("Test")\nplt.show()\nprint("plotted")',
    output: 'plotted\n',
    expectImage: true,
  },
  {
    name: 'dataclasses annotations resolve in the exercise namespace',
    code: 'from dataclasses import dataclass, fields\nfrom typing import ClassVar, List, Optional\nfrom queue import Queue\n@dataclass\nclass Item:\n    label: "ClassVar[str]" = "item"\n    values: List[int]\n    other: Optional[int] = None\nassert [f.name for f in fields(Item)] == ["values", "other"]\nq = Queue()\nq.put(sum(Item([1, 2, 3]).values))\nprint(q.get())',
    output: '6\n',
  },
  {
    name: 'sys proxy restricts capabilities and caps recursion',
    code: 'import sys\nassert sys.maxsize > 2**30\nfor attr in ("modules", "path", "_getframe", "__stdin__", "__stdout__"):\n    assert not hasattr(sys, attr)\nsys.setrecursionlimit(10**9)\nprint(sys.getrecursionlimit())\nsys.extra = 42',
    output: `${policy.maxRecursionLimit}\n`,
  },
  {
    name: 'sys state resets for the next case',
    code: 'import sys\nassert not hasattr(sys, "extra")\nassert sys.getrecursionlimit() < 2000\nprint("fresh")', output: 'fresh\n',
  },
  { name: 'sys.modules import denied', code: 'from sys import modules', error: 'ImportError' },
  { name: 'filesystem module import denied', code: 'import os', error: 'ImportError' },
  { name: 'stdout output limit enforced', code: 'import sys\nsys.stdout.write("x" * 64001)', error: '64.000' },
];

const server = http.createServer(async (req, res) => {
  const name = req.url?.split('?')[0];
  if (name === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>Python Lab worker tests</title>'); return; }
  if (!['/labs/python/python.worker.js', '/labs/python/library-policy.json'].includes(name)) { res.writeHead(404); res.end(); return; }
  try {
    res.writeHead(200, { 'content-type': name.endsWith('.json') ? 'application/json' : 'text/javascript' });
    res.end(await fs.readFile(path.join(root, 'public', name)));
  } catch { res.writeHead(500); res.end(); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  const executablePath = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  browser = await playwright.chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ serviceWorkers: 'block' });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const results = await page.evaluate(async (jobs) => {
    const worker = new Worker('/labs/python/python.worker.js');
    const result = [];
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Python load timeout')), 60000);
        worker.onerror = (event) => { clearTimeout(timer); reject(new Error(event.message)); };
        worker.onmessage = ({ data }) => {
          if (data.type === 'ready') { clearTimeout(timer); resolve(); }
          if (data.type === 'load-error') { clearTimeout(timer); reject(new Error(data.error)); }
        };
      });
      for (let id = 0; id < jobs.length; id++) {
        result.push(await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`Execution timeout: ${jobs[id].name}`)), 60000);
          worker.onmessage = ({ data }) => {
            if (data.type === 'result' && data.id === id) { clearTimeout(timer); resolve(data); }
          };
          worker.postMessage({ type: 'run', id, code: jobs[id].code, stdin: jobs[id].stdin || '' });
        }));
      }
      return result;
    } finally { worker.terminate(); }
  }, cases);
  for (let index = 0; index < cases.length; index++) {
    const tc = cases[index], result = results[index];
    assert.equal(result.success, !tc.error, `${tc.name}: ${result.error}`);
    if (tc.error) assert.ok(result.error?.includes(tc.error), `${tc.name}: ${result.error}`);
    else assert.equal(result.output, tc.output, tc.name);
    if (tc.expectImage) {
      assert.ok(Array.isArray(result.images) && result.images.length === 1, `${tc.name}: missing chart image`);
      assert.ok(result.images[0].startsWith('data:image/png;base64,'), `${tc.name}: invalid chart PNG`);
    }
    console.log(`PASS: ${tc.name}`);
  }
  console.log(`PASS: ${cases.length} checks in the production Pyodide worker`);
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
