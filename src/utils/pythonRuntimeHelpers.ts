/**
 * Complete Python 10 Built-ins & Expression Transpiler Helpers
 * Shared across fairnessEngine.ts (direct evaluator), pythonWorkerSandbox.ts (Web Worker + node:vm),
 * and unit tests so Python 10 semantics are 100% consistent everywhere.
 */

export function pyRange(startOrStop: number, stop?: number, step?: number): number[] {
  let start = 0;
  let end = startOrStop;
  let delta = 1;

  if (stop !== undefined) {
    start = startOrStop;
    end = stop;
    if (step !== undefined) {
      delta = step;
    }
  }

  if (!Number.isInteger(start) || !Number.isInteger(end) || !Number.isInteger(delta)) {
    throw new Error('TypeError: range() chỉ chấp nhận tham số số nguyên (int)');
  }
  if (delta === 0) {
    throw new Error('ValueError: range() arg 3 must not be zero');
  }

  const out: number[] = [];
  const MAX_ITEMS = 100_000;
  if (delta > 0) {
    for (let i = start; i < end; i += delta) {
      out.push(i);
      if (out.length > MAX_ITEMS) throw new Error('MemoryError: range() quá giới hạn 100,000 phần tử');
    }
  } else {
    for (let i = start; i > end; i += delta) {
      out.push(i);
      if (out.length > MAX_ITEMS) throw new Error('MemoryError: range() quá giới hạn 100,000 phần tử');
    }
  }
  return out;
}

export function pyPow(base: number, exp: number, mod?: number): number {
  if (mod !== undefined) {
    if (mod === 0) throw new Error('ValueError: pow() 3rd argument cannot be 0');
    return ((Math.pow(base, exp) % mod) + mod) % mod;
  }
  return Math.pow(base, exp);
}

export function pyRound(num: number, ndigits?: number): number {
  if (ndigits === undefined || ndigits === 0) {
    return Math.round(num);
  }
  const factor = Math.pow(10, ndigits);
  return Math.round(num * factor) / factor;
}

export function pySorted<T>(
  iterable: Iterable<T> | string,
  optsOrReverse?: boolean | { reverse?: boolean; key?: (v: T) => number | string }
): T[] {
  const arr = (typeof iterable === 'string' ? Array.from(iterable) : Array.from(iterable)) as T[];
  const reverse =
    typeof optsOrReverse === 'boolean' ? optsOrReverse : Boolean(optsOrReverse?.reverse);
  const keyFn =
    typeof optsOrReverse === 'object' && optsOrReverse?.key ? optsOrReverse.key : undefined;

  arr.sort((a, b) => {
    const ka = keyFn ? keyFn(a) : a;
    const kb = keyFn ? keyFn(b) : b;
    if (typeof ka === 'number' && typeof kb === 'number') {
      return reverse ? kb - ka : ka - kb;
    }
    const sa = String(ka);
    const sb = String(kb);
    if (sa < sb) return reverse ? 1 : -1;
    if (sa > sb) return reverse ? -1 : 1;
    return 0;
  });
  return arr;
}

export function pyReversed<T>(iterable: Iterable<T> | string): T[] {
  const arr = (typeof iterable === 'string' ? Array.from(iterable) : Array.from(iterable)) as T[];
  return arr.reverse();
}

export function pyStr(val: unknown): string {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (Array.isArray(val)) return JSON.stringify(val).replace(/,/g, ', ');
  return String(val);
}

export function pyInt(val: unknown, base: number = 10): number {
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') return Math.trunc(val);
  const parsed = Number.parseInt(String(val).trim(), base);
  if (Number.isNaN(parsed)) {
    throw new Error(`ValueError: invalid literal for int() with base ${base}: '${val}'`);
  }
  return parsed;
}

export function pyFloat(val: unknown): number {
  if (typeof val === 'boolean') return val ? 1.0 : 0.0;
  const parsed = Number.parseFloat(String(val).trim());
  if (Number.isNaN(parsed)) {
    throw new Error(`ValueError: could not convert string to float: '${val}'`);
  }
  return parsed;
}

export function pyBool(val: unknown): boolean {
  if (Array.isArray(val)) return val.length > 0;
  if (val && typeof val === 'object') return Object.keys(val).length > 0;
  return Boolean(val);
}

export function pyList<T = unknown>(iterable?: Iterable<T> | string): T[] {
  if (iterable === undefined || iterable === null) return [];
  if (typeof iterable === 'string') return Array.from(iterable) as unknown as T[];
  return Array.from(iterable);
}

export function pyAll(iterable: Iterable<unknown>): boolean {
  for (const item of iterable) {
    if (!pyBool(item)) return false;
  }
  return true;
}

export function pyAny(iterable: Iterable<unknown>): boolean {
  for (const item of iterable) {
    if (pyBool(item)) return true;
  }
  return false;
}

export function pyChr(codePoint: number): string {
  if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    throw new Error('ValueError: chr() arg not in range(0x110000)');
  }
  return String.fromCodePoint(codePoint);
}

export function pyOrd(charStr: string): number {
  if (typeof charStr !== 'string' || Array.from(charStr).length !== 1) {
    throw new Error('TypeError: ord() expected a character');
  }
  return charStr.codePointAt(0)!;
}

export function pySum(arr: number[], start: number = 0): number {
  if (!Array.isArray(arr)) return start;
  return arr.reduce((a, b) => a + b, start);
}

export function pyLen(x: unknown[] | string | Record<string, unknown>): number {
  if (typeof x === 'string' || Array.isArray(x)) return x.length;
  if (x && typeof x === 'object') return Object.keys(x).length;
  return 0;
}

export function pyMax(...args: any[]): number {
  return Array.isArray(args[0]) ? Math.max(...args[0]) : Math.max(...args);
}

export function pyMin(...args: any[]): number {
  return Array.isArray(args[0]) ? Math.min(...args[0]) : Math.min(...args);
}

export function pyAbs(x: number): number {
  return Math.abs(x);
}

export function pyBin(n: number): string {
  const neg = n < 0;
  const bits = Math.abs(Math.trunc(n)).toString(2);
  return `${neg ? '-' : ''}0b${bits}`;
}

export function pyIndex(seq: unknown[] | string, target: unknown, start?: number): number {
  if (typeof seq === 'string') {
    const idx = seq.indexOf(String(target), start ?? 0);
    if (idx < 0) throw new Error('ValueError: substring not found');
    return idx;
  }
  if (Array.isArray(seq)) {
    const idx = seq.indexOf(target, start ?? 0);
    if (idx < 0) throw new Error(`ValueError: ${String(target)} is not in list`);
    return idx;
  }
  throw new Error('TypeError: object does not support .index()');
}

export function pyStrip(s: string, chars?: string): string {
  if (chars === undefined) return s.trim();
  const escaped = chars.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return s.replace(new RegExp(`^[${escaped}]+|[${escaped}]+$`, 'g'), '');
}

export const PYTHON_BUILTIN_NAMES = [
  'sum',
  'len',
  'max',
  'min',
  'abs',
  'bin',
  'range',
  'pow',
  'round',
  'sorted',
  'reversed',
  'str',
  'int',
  'float',
  'bool',
  'list',
  'all',
  'any',
  'chr',
  'ord',
  '__pyIndex',
  '__pyStrip',
] as const;

export function createPythonBuiltinsMap(): Record<string, unknown> {
  return {
    sum: pySum,
    len: pyLen,
    max: pyMax,
    min: pyMin,
    abs: pyAbs,
    bin: pyBin,
    range: pyRange,
    pow: pyPow,
    round: pyRound,
    sorted: pySorted,
    reversed: pyReversed,
    str: pyStr,
    int: pyInt,
    float: pyFloat,
    bool: pyBool,
    list: pyList,
    all: pyAll,
    any: pyAny,
    chr: pyChr,
    ord: pyOrd,
    __pyIndex: pyIndex,
    __pyStrip: pyStrip,
  };
}

/**
 * Transforms Python 10 inline expressions & method calls (.lower, .upper, .strip, .index, //, etc.)
 * into clean JavaScript equivalents while preserving string literals safely.
 */
export function transformPythonExpressionToJs(rawLine: string): string {
  let line = rawLine
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null')
    .replace(/\band\b/g, '&&')
    .replace(/\bor\b/g, '||')
    .replace(/\bnot\s+/g, '!')
    .replace(/\.append\s*\(/g, '.push(')
    .replace(/\.lower\s*\(\s*\)/g, '.toLowerCase()')
    .replace(/\.upper\s*\(\s*\)/g, '.toUpperCase()')
    .replace(/\.lstrip\s*\(\s*\)/g, '.trimStart()')
    .replace(/\.rstrip\s*\(\s*\)/g, '.trimEnd()')
    .replace(/\.strip\s*\(\s*\)/g, '.trim()')
    .replace(/([a-zA-Z_]\w*(?:\[[^\]]+\])?|\([^)]+\)|"[^"]*"|'[^']*')\.strip\s*\(([^)]+)\)/g, '__pyStrip($1, $2)')
    .replace(/([a-zA-Z_]\w*(?:\[[^\]]+\])?|\([^)]+\)|"[^"]*"|'[^']*')\.index\s*\(([^)]+)\)/g, '__pyIndex($1, $2)')
    .replace(/\.startswith\s*\(/g, '.startsWith(')
    .replace(/\.endswith\s*\(/g, '.endsWith(')
    .replace(/\.find\s*\(/g, '.indexOf(')
    .replace(/sorted\s*\(([^,)]+),\s*reverse\s*=\s*(true|false)\s*\)/g, 'sorted($1, { reverse: $2 })')
    .replace(/((?:\w+|\([^()]*\))(?:\s*[*\/%]\s*(?:\w+|\([^()]*\)))*)\s*\/\/\s*(\w+|\([^()]*\))/g, 'Math.floor(($1) / ($2))');

  return line;
}

/**
 * Self-contained JavaScript source string exposing all Python 10 built-ins inside a Blob Web Worker.
 */
export const PYTHON_WORKER_BUILTINS_SOURCE = `
const sum = (arr, start = 0) => Array.isArray(arr) ? arr.reduce((a, b) => a + b, start) : start;
const len = (x) => (typeof x === 'string' || Array.isArray(x)) ? x.length : (x && typeof x === 'object' ? Object.keys(x).length : 0);
const max = (...a) => Array.isArray(a[0]) ? Math.max(...a[0]) : Math.max(...a);
const min = (...a) => Array.isArray(a[0]) ? Math.min(...a[0]) : Math.min(...a);
const abs = Math.abs;
const bin = (n) => (n < 0 ? '-0b' : '0b') + Math.abs(Math.trunc(n)).toString(2);
const range = (a, b, c) => {
  let start = 0, end = a, step = 1;
  if (b !== undefined) { start = a; end = b; if (c !== undefined) step = c; }
  if (step === 0) throw new Error('ValueError: range() arg 3 must not be zero');
  const out = [];
  if (step > 0) { for (let i = start; i < end; i += step) { out.push(i); if (out.length > 100000) throw new Error('MemoryError'); } }
  else { for (let i = start; i > end; i += step) { out.push(i); if (out.length > 100000) throw new Error('MemoryError'); } }
  return out;
};
const pow = (base, exp, mod) => mod !== undefined ? ((Math.pow(base, exp) % mod) + mod) % mod : Math.pow(base, exp);
const round = (n, d) => { if (!d) return Math.round(n); const f = Math.pow(10, d); return Math.round(n * f) / f; };
const sorted = (it, opts) => {
  const arr = typeof it === 'string' ? Array.from(it) : Array.from(it);
  const rev = typeof opts === 'boolean' ? opts : Boolean(opts && opts.reverse);
  const key = opts && typeof opts === 'object' ? opts.key : undefined;
  arr.sort((a, b) => {
    const ka = key ? key(a) : a;
    const kb = key ? key(b) : b;
    if (typeof ka === 'number' && typeof kb === 'number') return rev ? kb - ka : ka - kb;
    return String(ka) < String(kb) ? (rev ? 1 : -1) : String(ka) > String(kb) ? (rev ? -1 : 1) : 0;
  });
  return arr;
};
const reversed = (it) => (typeof it === 'string' ? Array.from(it) : Array.from(it)).reverse();
const str = (v) => v === null || v === undefined ? 'None' : typeof v === 'boolean' ? (v ? 'True' : 'False') : Array.isArray(v) ? JSON.stringify(v).replace(/,/g, ', ') : String(v);
const int = (v, base = 10) => {
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return Math.trunc(v);
  const p = Number.parseInt(String(v).trim(), base);
  if (Number.isNaN(p)) throw new Error('ValueError: invalid literal for int()');
  return p;
};
const float = (v) => {
  if (typeof v === 'boolean') return v ? 1.0 : 0.0;
  const p = Number.parseFloat(String(v).trim());
  if (Number.isNaN(p)) throw new Error('ValueError: could not convert to float');
  return p;
};
const bool = (v) => Array.isArray(v) ? v.length > 0 : (v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(v));
const list = (it) => (it === undefined || it === null) ? [] : (typeof it === 'string' ? Array.from(it) : Array.from(it));
const all = (it) => { for (const x of it) { if (!bool(x)) return false; } return true; };
const any = (it) => { for (const x of it) { if (bool(x)) return true; } return false; };
const chr = (cp) => { if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) throw new Error('ValueError: chr() out of range'); return String.fromCodePoint(cp); };
const ord = (s) => { if (typeof s !== 'string' || Array.from(s).length !== 1) throw new Error('TypeError: ord() expected char'); return s.codePointAt(0); };
const __pyIndex = (seq, target, start = 0) => {
  const idx = typeof seq === 'string' ? seq.indexOf(String(target), start) : Array.isArray(seq) ? seq.indexOf(target, start) : -1;
  if (idx < 0) throw new Error('ValueError: value not found in sequence');
  return idx;
};
const __pyStrip = (s, chars) => {
  if (chars === undefined) return String(s).trim();
  const esc = String(chars).replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
  return String(s).replace(new RegExp('^[' + esc + ']+|[' + esc + ']+$', 'g'), '');
};
`;
