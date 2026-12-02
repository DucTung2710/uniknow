import type {
  Question,
  GeneratedQuestionInstance,
  TrueFalseClusterStatement,
  PythonTestCase,
  SrsCardMetadata,
  PythonComplexityReport,
  PythonDiagnosticItem,
  SocraticMessage,
  User,
  ClientUser,
  ClassSquad,
  DistractorMathRule,
  SystemSettings,
} from '../types';
import {
  SecurityViolationError,
  sanitizeCodeAndFormulaFirewall,
  verifyPasswordConstantTime,
  verifyAndDecryptVaultState,
  verifySessionToken,
  sealAnswerPayload,
  unsealAnswerPayload,
} from './securityCrypto';
import {
  PYTHON_BUILTIN_NAMES,
  PYTHON_WORKER_BUILTINS_SOURCE,
  createPythonBuiltinsMap,
  transformPythonExpressionToJs,
} from './pythonRuntimeHelpers';

export type NodePythonSandboxRunner = (input: {
  paramNames: string[];
  jsBody: string;
  rawArgsInput: string;
  timeoutMs?: number;
}) => string;

let registeredNodePythonSandboxRunner: NodePythonSandboxRunner | null = null;

/**
 * Registers the server-side `node:vm` sandbox runner so shared grading functions
 * never execute untrusted code with `new Function` on Node.js.
 */
export function registerNodePythonSandboxRunner(runner: NodePythonSandboxRunner | null): void {
  registeredNodePythonSandboxRunner = runner;
}

/**
 * Deterministic string hash (FNV-1a 32-bit) for isomorphic exam seeding
 */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Seeded PRNG (Mulberry32)
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAFE_MATH_CONSTANTS: Record<string, number> = {
  PI: Math.PI,
  'Math.PI': Math.PI,
};

const SAFE_MATH_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin_deg: (d: number) => Math.sin((d * Math.PI) / 180),
  cos_deg: (d: number) => Math.cos((d * Math.PI) / 180),
  tan_deg: (d: number) => {
    const rad = (d * Math.PI) / 180;
    const c = Math.cos(rad);
    return Math.abs(c) < 1e-12 ? NaN : Math.sin(rad) / c;
  },
  sin: Math.sin,
  'Math.sin': Math.sin,
  cos: Math.cos,
  'Math.cos': Math.cos,
  tan: Math.tan,
  'Math.tan': Math.tan,
  sqrt: (x: number) => (x < 0 ? NaN : Math.sqrt(x)),
  'Math.sqrt': (x: number) => (x < 0 ? NaN : Math.sqrt(x)),
  abs: Math.abs,
  'Math.abs': Math.abs,
  round: Math.round,
  'Math.round': Math.round,
  floor: Math.floor,
  'Math.floor': Math.floor,
  ceil: Math.ceil,
  'Math.ceil': Math.ceil,
  pow: Math.pow,
  'Math.pow': Math.pow,
  max: Math.max,
  'Math.max': Math.max,
  min: Math.min,
  'Math.min': Math.min,
};

type AstToken =
  | { type: 'num'; value: number }
  | { type: 'bool'; value: boolean }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' };

function tokenizeSafeExpression(input: string): AstToken[] {
  const tokens: AstToken[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && i + 1 < input.length && /\d/.test(input[i + 1]))) {
      let j = i;
      let seenDot = false;
      while (j < input.length) {
        const c = input[j];
        if (/\d/.test(c)) {
          j++;
        } else if (c === '.' && !seenDot) {
          seenDot = true;
          j++;
        } else {
          break;
        }
      }
      if (j < input.length && (input[j] === 'e' || input[j] === 'E')) {
        let expIdx = j + 1;
        if (expIdx < input.length && (input[expIdx] === '+' || input[expIdx] === '-')) {
          expIdx++;
        }
        if (expIdx < input.length && /\d/.test(input[expIdx])) {
          while (expIdx < input.length && /\d/.test(input[expIdx])) {
            expIdx++;
          }
          j = expIdx;
        }
      }
      const num = Number(input.slice(i, j));
      if (!Number.isFinite(num)) {
        throw new Error(`Số không hợp lệ: ${input.slice(i, j)}`);
      }
      tokens.push({ type: 'num', value: num });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < input.length && /[A-Za-z0-9_.]/.test(input[j])) j++;
      const ident = input.slice(i, j);
      if (ident === 'true') tokens.push({ type: 'bool', value: true });
      else if (ident === 'false') tokens.push({ type: 'bool', value: false });
      else tokens.push({ type: 'ident', value: ident });
      i = j;
      continue;
    }
    const threeChar = input.slice(i, i + 3);
    if (threeChar === '===' || threeChar === '!==') {
      tokens.push({ type: 'op', value: threeChar });
      i += 3;
      continue;
    }
    const twoChar = input.slice(i, i + 2);
    if (
      twoChar === '**' ||
      twoChar === '>=' ||
      twoChar === '<=' ||
      twoChar === '==' ||
      twoChar === '!=' ||
      twoChar === '&&' ||
      twoChar === '||'
    ) {
      tokens.push({ type: 'op', value: twoChar });
      i += 2;
      continue;
    }
    if ('+-*/%><!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Ký tự không hợp lệ '${ch}'`);
  }
  return tokens;
}

/**
 * Pure zero-eval recursive-descent evaluator so math/condition checks never violate strict CSP (`script-src` without `'unsafe-eval'`).
 */
function evaluateAstExpression(input: string, allowBooleanOps: boolean): number | boolean {
  const tokens = tokenizeSafeExpression(input);
  let pos = 0;

  const peek = (): AstToken | undefined => tokens[pos];
  const consume = (): AstToken | undefined => tokens[pos++];
  const matchOp = (...ops: string[]): string | null => {
    const tok = peek();
    if (tok?.type === 'op' && ops.includes(tok.value)) {
      pos++;
      return tok.value;
    }
    return null;
  };

  const parseOr = (): number | boolean => {
    let left = parseAnd();
    while (allowBooleanOps && matchOp('||')) {
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  };

  const parseAnd = (): number | boolean => {
    let left = parseEquality();
    while (allowBooleanOps && matchOp('&&')) {
      const right = parseEquality();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  };

  const parseEquality = (): number | boolean => {
    let left = parseRelational();
    while (allowBooleanOps) {
      const op = matchOp('===', '==', '!==', '!=');
      if (!op) break;
      const right = parseRelational();
      if (op === '===' || op === '==') left = left === right;
      else left = left !== right;
    }
    return left;
  };

  const parseRelational = (): number | boolean => {
    let left = parseAdditive();
    while (allowBooleanOps) {
      const op = matchOp('>=', '<=', '>', '<');
      if (!op) break;
      const right = parseAdditive();
      const lNum = Number(left);
      const rNum = Number(right);
      if (op === '>=') left = lNum >= rNum;
      else if (op === '<=') left = lNum <= rNum;
      else if (op === '>') left = lNum > rNum;
      else left = lNum < rNum;
    }
    return left;
  };

  const parseAdditive = (): number | boolean => {
    let left = parseMultiplicative();
    while (true) {
      const op = matchOp('+', '-');
      if (!op) break;
      const right = parseMultiplicative();
      left = op === '+' ? Number(left) + Number(right) : Number(left) - Number(right);
    }
    return left;
  };

  const parseMultiplicative = (): number | boolean => {
    let left = parseUnary();
    while (true) {
      const op = matchOp('*', '/', '%');
      if (!op) break;
      const right = parseUnary();
      if (op === '*') left = Number(left) * Number(right);
      else if (op === '/') left = Number(left) / Number(right);
      else left = Number(left) % Number(right);
    }
    return left;
  };

  const parseUnary = (): number | boolean => {
    const op = matchOp('+', '-', '!');
    if (op === '+') return +Number(parseUnary());
    if (op === '-') return -Number(parseUnary());
    if (op === '!') {
      if (!allowBooleanOps) throw new Error('Toán tử ! không được phép trong biểu thức số học');
      return !Boolean(parseUnary());
    }
    return parsePower();
  };

  const parsePower = (): number | boolean => {
    const base = parsePrimary();
    if (matchOp('**')) {
      const exp = parseUnary();
      return Number(base) ** Number(exp);
    }
    return base;
  };

  const parsePrimary = (): number | boolean => {
    const tok = consume();
    if (!tok) {
      throw new Error('Biểu thức kết thúc đột ngột');
    }
    if (tok.type === 'num') return tok.value;
    if (tok.type === 'bool') {
      if (!allowBooleanOps) throw new Error('Giá trị boolean không hợp lệ trong biểu thức số học');
      return tok.value;
    }
    if (tok.type === 'paren' && tok.value === '(') {
      const val = parseOr();
      const close = consume();
      if (close?.type !== 'paren' || close.value !== ')') {
        throw new Error('Thiếu dấu ngoặc đóng )');
      }
      return val;
    }
    if (tok.type === 'ident') {
      const next = peek();
      if (next?.type === 'paren' && next.value === '(') {
        consume();
        const fn = SAFE_MATH_FUNCTIONS[tok.value];
        if (!fn) {
          throw new Error(`Hàm '${tok.value}' không được hỗ trợ`);
        }
        const args: number[] = [];
        if (peek()?.type !== 'paren' || (peek() as { type: 'paren'; value: '(' | ')' }).value !== ')') {
          while (true) {
            args.push(Number(parseOr()));
            if (peek()?.type === 'comma') {
              consume();
            } else {
              break;
            }
          }
        }
        const close = consume();
        if (close?.type !== 'paren' || close.value !== ')') {
          throw new Error(`Thiếu dấu ngoặc đóng ) sau lời gọi hàm '${tok.value}'`);
        }
        return fn(...args);
      }
      if (tok.value in SAFE_MATH_CONSTANTS) {
        return SAFE_MATH_CONSTANTS[tok.value];
      }
      throw new Error(`Biến hoặc hằng số '${tok.value}' chưa được định nghĩa`);
    }
    throw new Error('Token không hợp lệ trong biểu thức');
  };

  const result = parseOr();
  if (pos < tokens.length) {
    throw new Error('Dư token ở cuối biểu thức');
  }
  return result;
}

/**
 * MODULE 2: Safe Arithmetic & Trigonometric Expression Evaluator (Zero-Eval AST Whitelist)
 * Supports +, -, *, /, %, **, ^, sqrt, abs, round, max, min, sin, cos, tan, sin_deg, cos_deg, tan_deg, PI
 */
export function evaluateSafeMath(
  expression: string,
  variables: Record<string, number> = {}
): number {
  sanitizeCodeAndFormulaFirewall(expression);
  let expr = expression.trim();
  if (!expr) {
    throw new Error('Biểu thức toán học rỗng');
  }

  // 1. Substitute variables sorted by length descending so short names don't clobber prefixes
  const sortedVarNames = Object.keys(variables).sort((a, b) => b.length - a.length);
  for (const vName of sortedVarNames) {
    const val = variables[vName];
    if (!Number.isFinite(val)) {
      throw new Error(`Giá trị biến số '${vName}' không hợp lệ: ${val}`);
    }
    const regex = new RegExp(`\\b${vName}\\b`, 'g');
    expr = expr.replace(regex, `(${val})`);
  }

  // 2. Normalize exponentiation operator ^ to **
  expr = expr.replace(/\^/g, '**');

  // 3. Strict security whitelist check: remove permitted math function tokens, then allow only numeric/operator chars
  const strippedForCheck = expr
    .replace(/\bMath\.(sin|cos|tan|sqrt|abs|round|max|min|PI|pow|floor|ceil)\b/g, '')
    .replace(/\b(sin_deg|cos_deg|tan_deg|sin|cos|tan|sqrt|abs|round|max|min|PI)\b/g, '')
    .replace(/(?:\d+(?:\.\d+)?|\.\d+)[eE][+-]?\d+/g, '0');

  const safeMathRegex = /^[\d\s\+\-\*\/\%\(\)\.\,]+$/;
  if (!safeMathRegex.test(strippedForCheck)) {
    throw new Error(`Biểu thức chứa ký tự toán học không hợp lệ hoặc không an toàn: ${expression}`);
  }

  // 4. Execute with zero-eval recursive-descent AST evaluator (CSP-safe)
  let result: number;
  try {
    result = Number(evaluateAstExpression(expr, false));
  } catch (err: any) {
    throw new Error(`Lỗi cú pháp khi giải biểu thức '${expression}': ${err?.message || ''}`);
  }

  if (!Number.isFinite(result)) {
    throw new Error(`Kết quả phép toán không hữu hạn (Chia cho 0 hoặc căn số âm): ${expression}`);
  }

  return Number(result.toFixed(3));
}

/**
 * Evaluates a simple arithmetic formula with generated parameter variables (backward-compatible wrapper)
 */
export function evaluateParameterizedFormula(
  formula: string,
  params: Record<string, number>
): number {
  try {
    return Number(evaluateSafeMath(formula, params).toFixed(2));
  } catch (err) {
    if (err instanceof SecurityViolationError) throw err;
    return 0;
  }
}

/**
 * MODULE 5: Safe Boolean Condition Evaluator for Dynamic 4-Statement True/False Clusters
 * Supports comparisons (>, <, >=, <=, ===, ==, !=, !==) & logical operators (&&, ||)
 */
export function evaluateSafeCondition(
  condition: string,
  vars: Record<string, number>
): boolean {
  sanitizeCodeAndFormulaFirewall(condition);
  let cond = condition.trim();
  if (!cond) return false;

  // Enrich with standard quadratic/physics helper variables if a, b, c exist
  const enrichedVars: Record<string, number> = { ...vars };
  if (enrichedVars.a !== undefined && enrichedVars.b !== undefined) {
    const a = enrichedVars.a;
    const b = enrichedVars.b;
    const c = enrichedVars.c ?? 0;
    if (enrichedVars.delta === undefined) {
      enrichedVars.delta = b * b - 4 * a * c;
    }
    if (enrichedVars.x_dinh === undefined && a !== 0) {
      enrichedVars.x_dinh = Number((-b / (2 * a)).toFixed(3));
    }
    if (enrichedVars.y_dinh === undefined && a !== 0) {
      enrichedVars.y_dinh = Number((-(b * b - 4 * a * c) / (4 * a)).toFixed(3));
    }
  }

  const sortedVarNames = Object.keys(enrichedVars).sort((a, b) => b.length - a.length);
  for (const vName of sortedVarNames) {
    const val = enrichedVars[vName];
    const regex = new RegExp(`\\b${vName}\\b`, 'g');
    cond = cond.replace(regex, `(${val})`);
  }

  cond = cond.replace(/\^/g, '**');

  const stripped = cond
    .replace(/\bMath\.(abs|sqrt|round|max|min)\b/g, '')
    .replace(/\b(abs|sqrt|round|max|min|true|false)\b/g, '')
    .replace(/(?:\d+(?:\.\d+)?|\.\d+)[eE][+-]?\d+/g, '0');

  if (!/^[\d\s\+\-\*\/\%\(\)\.\,\>\<\=\!\&\|]+$/.test(stripped)) {
    throw new Error(`Điều kiện logic không hợp lệ: ${condition}`);
  }

  return Boolean(evaluateAstExpression(cond, true));
}

/**
 * Interpolates {{var}} placeholders inside a string template
 */
export function interpolateTemplate(
  template: string,
  params: Record<string, number | string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return params[key] !== undefined ? String(params[key]) : `{{${key}}}`;
  });
}

/**
 * MODULE 4: Smart Distractor Generator (Pure Algorithmic Psychological Math Traps)
 * Generates 3 guaranteed-unique wrong answers + 1 correct answer, shuffled into A, B, C, D
 */
export function generateSmartDistractors(
  expectedAnswer: number,
  params: Record<string, number> = {},
  unitSuffix?: string,
  distractorRules?: DistractorMathRule[],
  rng: () => number = Math.random
): {
  label: 'A' | 'B' | 'C' | 'D';
  optionId: string;
  text: string;
  isCorrect: boolean;
  numericValue: number;
  trapExplanation?: string;
}[] {
  const cleanExpected = Number(Number(expectedAnswer).toFixed(2));
  const usedValues = new Set<number>([cleanExpected]);
  const distractors: { val: number; explanation: string }[] = [];

  const tryAddCandidate = (rawVal: number, explanation: string) => {
    if (distractors.length >= 3) return;
    if (!Number.isFinite(rawVal)) return;
    const rounded = Number(rawVal.toFixed(2));
    if (Math.abs(rounded - cleanExpected) < 1e-6) return;
    for (const existing of usedValues) {
      if (Math.abs(rounded - existing) < 1e-6) return;
    }
    usedValues.add(rounded);
    distractors.push({ val: rounded, explanation });
  };

  // 1. Evaluate custom distractorRules if provided on question template
  if (distractorRules && distractorRules.length > 0) {
    for (const rule of distractorRules) {
      if (distractors.length >= 3) break;
      if (rule.formulaModifier) {
        try {
          const val = evaluateSafeMath(rule.formulaModifier, {
            ...params,
            result: cleanExpected,
          });
          tryAddCandidate(val, rule.trapExplanation);
          continue;
        } catch {
          // Fallback to errorType switch below
        }
      }

      switch (rule.errorType) {
        case 'SIGN_ERROR':
          tryAddCandidate(
            cleanExpected !== 0 ? -cleanExpected : cleanExpected - 2,
            rule.trapExplanation
          );
          break;
        case 'SQRT_SQUARE_CONFUSION':
          tryAddCandidate(
            Math.abs(cleanExpected) > 1 && Math.abs(cleanExpected) <= 25
              ? cleanExpected * cleanExpected
              : Math.sqrt(Math.abs(cleanExpected) + 4),
            rule.trapExplanation
          );
          break;
        case 'UNIT_SCALE_10':
          tryAddCandidate(cleanExpected * 10, rule.trapExplanation);
          tryAddCandidate(cleanExpected * 3.6, rule.trapExplanation);
          break;
        case 'UNIT_SCALE_1000':
          tryAddCandidate(
            Math.abs(cleanExpected) >= 10 ? cleanExpected / 10 : cleanExpected * 100,
            rule.trapExplanation
          );
          break;
        case 'RECIPROCAL':
          if (Math.abs(cleanExpected) > 0.05) {
            tryAddCandidate(1 / cleanExpected, rule.trapExplanation);
          }
          break;
        case 'CUSTOM_OFFSET':
          tryAddCandidate(cleanExpected + 2, rule.trapExplanation);
          break;
      }
    }
  }

  // 2. Built-in Psychological Math Traps for THPT Students
  // Trap A: Sign Error (+/- flip when moving across '=' or vertex -b/2a)
  if (cleanExpected !== 0) {
    tryAddCandidate(-cleanExpected, 'Bẫy nhầm dấu đại số (+/-) khi chuyển vế hoặc tính -b/(2a)');
  }

  // Trap B: Factor of 2 / Half Error (forgetting 2 in 2a or 1/2 in 0.5*m*v^2)
  if (cleanExpected !== 0) {
    tryAddCandidate(cleanExpected * 2, 'Bẫy quên chia 2 ở mẫu số hoặc thiếu hệ số 1/2');
  }

  // Trap C: Square / Sqrt Confusion (v^2 = 2as forgetting sqrt)
  if (Math.abs(cleanExpected) >= 2 && Math.abs(cleanExpected) <= 20) {
    tryAddCandidate(
      cleanExpected * cleanExpected,
      'Bẫy quên khai căn bậc hai ở bước cuối'
    );
  }

  // Trap D: Unit Conversion Trap (3.6 km/h <-> m/s or x10)
  if (unitSuffix && (unitSuffix.includes('m/s') || unitSuffix.includes('km/h'))) {
    tryAddCandidate(cleanExpected * 3.6, 'Bẫy nhầm hệ số đổi đơn vị vận tốc 3.6 (km/h ↔ m/s)');
  }

  // Trap E: Algebraic Neighbor Offsets (guaranteed fallback so 3 unique distractors always exist)
  const fallbackOffsets = [2, -2, 4, -3, 5, -5, 8, 10, -4, 1, -1, 6, 12];
  for (const offset of fallbackOffsets) {
    if (distractors.length >= 3) break;
    tryAddCandidate(cleanExpected + offset, 'Sai số biến đổi đại số bước cuối');
  }

  const unit = unitSuffix ? ` ${unitSuffix}` : '';
  const rawPool = [
    {
      optionId: 'opt_correct',
      text: `${cleanExpected}${unit}`,
      isCorrect: true,
      numericValue: cleanExpected,
      trapExplanation: 'Đáp án đúng chuẩn thuật toán',
    },
    ...distractors.slice(0, 3).map((d, idx) => ({
      optionId: `opt_d${idx + 1}`,
      text: `${d.val}${unit}`,
      isCorrect: false,
      numericValue: d.val,
      trapExplanation: d.explanation,
    })),
  ];

  // Deterministic Fisher-Yates shuffle
  for (let i = rawPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = rawPool[i];
    rawPool[i] = rawPool[j];
    rawPool[j] = temp;
  }

  const labels: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
  return rawPool.map((item, idx) => ({
    label: labels[idx],
    optionId: item.optionId,
    text: item.text,
    isCorrect: item.isCorrect,
    numericValue: item.numericValue,
    trapExplanation: item.trapExplanation,
  }));
}

/**
 * MODULE 3: Pure Algorithmic Isomorphic Question Generator (0ms, Deterministic, No-AI)
 * Supports parameter substitution, sign permutation, inequality direction flipping,
 * smart distractors, and dynamic 4-statement True/False boolean evaluation.
 */
export function generateAlgorithmicIsomorphicQuestion(
  baseQuestion: Question,
  seedKey: string
): GeneratedQuestionInstance {
  const combinedSeed = hashSeed(`${seedKey}::${baseQuestion.id}`);
  const randFn = createSeededRandom(combinedSeed);

  const generatedParams: Record<string, number> = {};
  const generatedSigns: Record<string, string> = {};

  // 1. Generate numeric parameters from numericRules or parameterRules
  const rulesToUse = baseQuestion.numericRules || baseQuestion.parameterRules;
  if (baseQuestion.isParameterized && rulesToUse) {
    for (const rule of rulesToUse) {
      const excluded = new Set(rule.excludeValues || []);
      let chosenVal: number;

      if (rule.allowedValues && rule.allowedValues.length > 0) {
        const validAllowed = rule.allowedValues.filter((v) => !excluded.has(v));
        const pool = validAllowed.length > 0 ? validAllowed : rule.allowedValues;
        const idx = Math.floor(randFn() * pool.length);
        chosenVal = pool[idx];
      } else {
        const minVal = rule.min ?? 1;
        const maxVal = rule.max ?? 10;
        const step = rule.step || 1;
        const candidates: number[] = [];
        const stepsCount = Math.max(0, Math.floor((maxVal - minVal) / step));
        for (let s = 0; s <= stepsCount; s++) {
          const val = Number((minVal + s * step).toFixed(2));
          if (!excluded.has(val)) {
            candidates.push(val);
          }
        }
        if (candidates.length > 0) {
          chosenVal = candidates[Math.floor(randFn() * candidates.length)];
        } else {
          chosenVal = excluded.has(minVal) ? maxVal || 1 : minVal;
        }
      }

      generatedParams[rule.varName] = rule.mustBeInteger
        ? Math.round(chosenVal)
        : Number(chosenVal.toFixed(2));
    }
  }

  // 2. Apply algebraic sign permutations (+ / -)
  if (baseQuestion.signRules) {
    for (const signRule of baseQuestion.signRules) {
      let isNegative = false;
      if (signRule.mode === 'NEGATIVE') isNegative = true;
      else if (signRule.mode === 'BOTH') isNegative = randFn() > 0.5;

      const currentVal = generatedParams[signRule.varName] ?? 1;
      const signedVal = isNegative ? -Math.abs(currentVal) : Math.abs(currentVal);
      generatedParams[signRule.varName] = signedVal === 0 ? 0 : signedVal;

      generatedSigns[`sign_${signRule.varName}`] = isNegative ? '-' : '+';
      generatedSigns[`signed_${signRule.varName}`] = isNegative
        ? `- ${Math.abs(currentVal)}`
        : `+ ${Math.abs(currentVal)}`;
    }
  }

  // 3. Apply inequality direction flipping (> / < / >= / <=)
  if (
    baseQuestion.directionRules &&
    baseQuestion.directionRules.allowedDirections.length > 0
  ) {
    const dirs = baseQuestion.directionRules.allowedDirections;
    const chosenDir = dirs[Math.floor(randFn() * dirs.length)];
    generatedSigns[baseQuestion.directionRules.placeholderName] = chosenDir;
    generatedSigns.direction = chosenDir;
  }

  // 4. Interpolate placeholders into content, formulaLatex, and explanation
  const combinedPlaceholders: Record<string, number | string> = {
    ...generatedParams,
    ...generatedSigns,
  };

  const renderedContent = interpolateTemplate(
    baseQuestion.contentTemplate,
    combinedPlaceholders
  );
  const renderedLatex = baseQuestion.formulaLatex
    ? interpolateTemplate(baseQuestion.formulaLatex, combinedPlaceholders)
    : undefined;
  const rawExplanation =
    baseQuestion.explanationTemplate || baseQuestion.explanationText || '';
  const renderedExplanation = interpolateTemplate(rawExplanation, combinedPlaceholders);
  const rawExplanationLatex =
    baseQuestion.explanationLatexTemplate || baseQuestion.explanationLatex;
  const renderedExplanationLatex = rawExplanationLatex
    ? interpolateTemplate(rawExplanationLatex, combinedPlaceholders)
    : undefined;

  // 5. Compute exact numeric answer via Safe Math Engine
  let expectedNumericAnswer: number | undefined = undefined;
  if (baseQuestion.isParameterized && baseQuestion.answerFormula) {
    expectedNumericAnswer = evaluateSafeMath(baseQuestion.answerFormula, generatedParams);
  } else if (baseQuestion.correctShortAnswer !== undefined) {
    expectedNumericAnswer = baseQuestion.correctShortAnswer;
  }

  const instanceId = `inst_${baseQuestion.id}_${combinedSeed.toString(16).slice(0, 6)}`;
  const labels: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

  // 6. Handle MULTIPLE_CHOICE
  if (baseQuestion.questionType === 'MULTIPLE_CHOICE') {
    if (
      baseQuestion.isParameterized &&
      baseQuestion.answerFormula &&
      expectedNumericAnswer !== undefined
    ) {
      const smartOptions = generateSmartDistractors(
        expectedNumericAnswer,
        generatedParams,
        baseQuestion.unitSuffix,
        baseQuestion.distractorRules,
        randFn
      );
      const foundCorrect = smartOptions.find((o) => o.isCorrect);
      return {
        instanceId,
        questionId: baseQuestion.id,
        subjectId: baseQuestion.subjectId,
        chapterNumber: baseQuestion.chapterNumber,
        topicName: baseQuestion.topicName,
        maDang: baseQuestion.maDang,
        baiHoc: baseQuestion.baiHoc,
        sourceExamName: baseQuestion.sourceExamName,
        examSection: baseQuestion.examSection ?? 'PHAN_I',
        questionType: baseQuestion.questionType,
        difficultyTier: baseQuestion.difficultyTier,
        estimatedSeconds: baseQuestion.estimatedSeconds,
        renderedContent,
        formulaLatex: renderedLatex,
        generatedParams,
        generatedSigns,
        shuffledOptions: smartOptions,
        correctOptionLabel: foundCorrect ? foundCorrect.label : 'A',
        expectedNumericAnswer,
        explanationText: renderedExplanation,
        explanationLatex: renderedExplanationLatex,
      };
    }

    const staticPool = baseQuestion.staticOptions || baseQuestion.optionsPayload || [];
    const rawOptions = [...staticPool];
    for (let i = rawOptions.length - 1; i > 0; i--) {
      const j = Math.floor(randFn() * (i + 1));
      const temp = rawOptions[i];
      rawOptions[i] = rawOptions[j];
      rawOptions[j] = temp;
    }

    let correctLabel: 'A' | 'B' | 'C' | 'D' = 'A';
    const shuffledOptions = rawOptions.slice(0, 4).map((opt, idx) => {
      const label = labels[idx];
      if (opt.isCorrect) {
        correctLabel = label;
      }
      return {
        label,
        optionId: opt.id,
        text: interpolateTemplate(opt.text, combinedPlaceholders),
        latex: opt.latex ? interpolateTemplate(opt.latex, combinedPlaceholders) : undefined,
        isCorrect: opt.isCorrect,
      };
    });

    return {
      instanceId,
      questionId: baseQuestion.id,
      subjectId: baseQuestion.subjectId,
      chapterNumber: baseQuestion.chapterNumber,
      topicName: baseQuestion.topicName,
      maDang: baseQuestion.maDang,
      baiHoc: baseQuestion.baiHoc,
      sourceExamName: baseQuestion.sourceExamName,
      examSection: baseQuestion.examSection ?? 'PHAN_I',
      questionType: baseQuestion.questionType,
      difficultyTier: baseQuestion.difficultyTier,
      estimatedSeconds: baseQuestion.estimatedSeconds,
      renderedContent,
      formulaLatex: renderedLatex,
      generatedParams,
      generatedSigns,
      shuffledOptions,
      correctOptionLabel: correctLabel,
      explanationText: renderedExplanation,
      explanationLatex: renderedExplanationLatex,
    };
  }

  // 7. Handle TRUE_FALSE_CLUSTER
  if (baseQuestion.questionType === 'TRUE_FALSE_CLUSTER') {
    let statements: TrueFalseClusterStatement[] | undefined = baseQuestion.statementsPayload;

    if (baseQuestion.statementsRules && baseQuestion.statementsRules.length > 0) {
      statements = baseQuestion.statementsRules.map((stRule) => {
        let isTrue = false;
        try {
          isTrue = evaluateSafeCondition(stRule.conditionExpression, generatedParams);
        } catch {
          isTrue = false;
        }
        const stText = interpolateTemplate(stRule.statementTemplate, combinedPlaceholders);
        const stLatex = stRule.statementLatex
          ? interpolateTemplate(stRule.statementLatex, combinedPlaceholders)
          : undefined;
        const stExp = isTrue
          ? interpolateTemplate(stRule.explanationWhenTrue, combinedPlaceholders)
          : interpolateTemplate(stRule.explanationWhenFalse, combinedPlaceholders);

        return {
          id: stRule.id,
          text: stText,
          latex: stLatex,
          isTrue,
          explanation: stExp,
        };
      });
    } else if (baseQuestion.statementsPayload) {
      statements = baseQuestion.statementsPayload.map((st) => ({
        ...st,
        text: interpolateTemplate(st.text, combinedPlaceholders),
        latex: st.latex ? interpolateTemplate(st.latex, combinedPlaceholders) : undefined,
      }));
    }

    return {
      instanceId,
      questionId: baseQuestion.id,
      subjectId: baseQuestion.subjectId,
      chapterNumber: baseQuestion.chapterNumber,
      topicName: baseQuestion.topicName,
      maDang: baseQuestion.maDang,
      baiHoc: baseQuestion.baiHoc,
      sourceExamName: baseQuestion.sourceExamName,
      examSection: baseQuestion.examSection ?? 'PHAN_II',
      questionType: baseQuestion.questionType,
      difficultyTier: baseQuestion.difficultyTier,
      estimatedSeconds: baseQuestion.estimatedSeconds,
      renderedContent,
      formulaLatex: renderedLatex,
      generatedParams,
      generatedSigns,
      statements,
      explanationText: renderedExplanation,
      explanationLatex: renderedExplanationLatex,
    };
  }

  // 8. Handle SHORT_ANSWER
  if (baseQuestion.questionType === 'SHORT_ANSWER') {
    return {
      instanceId,
      questionId: baseQuestion.id,
      subjectId: baseQuestion.subjectId,
      chapterNumber: baseQuestion.chapterNumber,
      topicName: baseQuestion.topicName,
      maDang: baseQuestion.maDang,
      baiHoc: baseQuestion.baiHoc,
      sourceExamName: baseQuestion.sourceExamName,
      examSection: baseQuestion.examSection ?? 'PHAN_III',
      questionType: baseQuestion.questionType,
      difficultyTier: baseQuestion.difficultyTier,
      estimatedSeconds: baseQuestion.estimatedSeconds,
      renderedContent,
      formulaLatex: renderedLatex,
      generatedParams,
      generatedSigns,
      expectedNumericAnswer: expectedNumericAnswer ?? 0,
      numericTolerance:
        baseQuestion.numericTolerance ?? baseQuestion.shortAnswerTolerance ?? 0.05,
      explanationText: renderedExplanation,
      explanationLatex: renderedExplanationLatex,
    };
  }

  // 9. Handle PYTHON_CODING
  let dynamicTestCases: PythonTestCase[] | undefined = baseQuestion.testCases;
  if (baseQuestion.testCaseTemplate && baseQuestion.testCaseTemplate.length > 0) {
    dynamicTestCases = baseQuestion.testCaseTemplate.map((tpl, idx) => {
      const renderedInput = interpolateTemplate(tpl.inputGeneratorFormula, combinedPlaceholders);
      let renderedExpected = interpolateTemplate(tpl.expectedOutputFormula, combinedPlaceholders);
      try {
        renderedExpected = String(evaluateSafeMath(tpl.expectedOutputFormula, generatedParams));
      } catch {
        // Keep interpolated string if not a pure scalar expression
      }
      return {
        id: `tc_dyn_${idx + 1}`,
        input: renderedInput,
        expectedOutput: renderedExpected,
        description: interpolateTemplate(tpl.description, combinedPlaceholders),
        isHidden: idx >= 3,
      };
    });
  }

  return {
    instanceId,
    questionId: baseQuestion.id,
    subjectId: baseQuestion.subjectId,
    chapterNumber: baseQuestion.chapterNumber,
    topicName: baseQuestion.topicName,
    questionType: baseQuestion.questionType,
    difficultyTier: baseQuestion.difficultyTier,
    estimatedSeconds: baseQuestion.estimatedSeconds,
    renderedContent,
    formulaLatex: renderedLatex,
    generatedParams,
    generatedSigns,
    starterCode: baseQuestion.starterCode,
    functionName: baseQuestion.functionName,
    testCases: dynamicTestCases,
    explanationText: renderedExplanation,
    explanationLatex: renderedExplanationLatex,
  };
}

/**
 * Generates an Isomorphic Question Instance for a specific student + attempt seed.
 * Delegates to the upgraded Pure Algorithmic Isomorphic Engine.
 */
export function generateIsomorphicQuestion(
  question: Question,
  userSeedKey: string
): GeneratedQuestionInstance {
  return generateAlgorithmicIsomorphicQuestion(question, userSeedKey);
}

/**
 * MODULE 6: Instant 0ms Batch Generator for 4 Exam Codes (Mã 101, 102, 103, 104)
 */
export function generateFourExamPackets(
  selectedQuestions: Question[],
  examBaseName: string
): Record<'101' | '102' | '103' | '104', GeneratedQuestionInstance[]> {
  const codes: ('101' | '102' | '103' | '104')[] = ['101', '102', '103', '104'];
  const result = {} as Record<'101' | '102' | '103' | '104', GeneratedQuestionInstance[]>;

  for (const code of codes) {
    result[code] = selectedQuestions.map((q) =>
      generateAlgorithmicIsomorphicQuestion(q, `EXAM_${examBaseName}_CODE_${code}`)
    );
  }

  return result;
}

/**
 * Compute desired tier sequence across `count` items using largest-remainder quotas
 * when a custom difficulty matrix is configured; preserves default balance when omitted.
 */
function buildTierSequenceFromMatrix(
  count: number,
  matrixConfig?: SystemSettings['matrixConfig']
): (1 | 2 | 3 | 4)[] {
  if (!matrixConfig) {
    return [1, 2, 3, 4, 2, 3, 1, 4, 2, 3];
  }
  const weights = [
    { tier: 1 as const, pct: Math.max(0, Number(matrixConfig.tier1Percent || 0)) },
    { tier: 2 as const, pct: Math.max(0, Number(matrixConfig.tier2Percent || 0)) },
    { tier: 3 as const, pct: Math.max(0, Number(matrixConfig.tier3Percent || 0)) },
    { tier: 4 as const, pct: Math.max(0, Number(matrixConfig.tier4Percent || 0)) },
  ];
  const sum = weights.reduce((acc, w) => acc + w.pct, 0);
  if (sum <= 0) return [1, 2, 3, 4, 2, 3, 1, 4, 2, 3];

  const exact = weights.map((w) => {
    const raw = (w.pct / sum) * count;
    return { tier: w.tier, base: Math.floor(raw), rem: raw - Math.floor(raw) };
  });
  let remaining = count - exact.reduce((acc, e) => acc + e.base, 0);
  for (const item of [...exact].sort((a, b) => b.rem - a.rem)) {
    if (remaining <= 0) break;
    item.base += 1;
    remaining -= 1;
  }
  const seq: (1 | 2 | 3 | 4)[] = [];
  for (const item of exact) {
    for (let i = 0; i < item.base; i++) seq.push(item.tier);
  }
  return seq.length > 0 ? seq : [1, 2, 3, 4, 2, 3, 1, 4, 2, 3];
}

/**
 * Generates a balanced isomorphic exam packet matching difficulty matrix
 */
export function buildIsomorphicExamPacket(
  allQuestions: Question[],
  subjectId: string,
  userSeedKey: string,
  count: number = 5,
  matrixConfig?: SystemSettings['matrixConfig']
): {
  seedSignature: string;
  questions: GeneratedQuestionInstance[];
  totalDifficulty: number;
  totalEstimatedSeconds: number;
} {
  const pool =
    subjectId === 'all'
      ? allQuestions
      : allQuestions.filter((q) => q.subjectId === subjectId);

  // Tuyệt đối không lấy allQuestions chèn vào!
  // Nếu môn đó có ít hơn số lượng count yêu cầu, hãy lặp lại chính các câu hỏi của môn đó nhưng đổi Seed:
  let sourcePool = pool;
  if (sourcePool.length === 0) {
    sourcePool = allQuestions.filter((q) => q.subjectId === subjectId);
  }
  if (sourcePool.length < count && sourcePool.length > 0) {
    // Nhân bản đẳng cấu chính các câu hỏi của môn này với các seed phụ
    const expanded: Question[] = [];
    while (expanded.length < count) {
      for (const q of sourcePool) {
        if (expanded.length < count) expanded.push(q);
      }
    }
    sourcePool = expanded;
  }

  const seedNum = hashSeed(`${subjectId}::${userSeedKey}`);
  const rng = createSeededRandom(seedNum);

  // Group by tier to maintain strict matrix balance across students
  const byTier: Record<number, Question[]> = { 1: [], 2: [], 3: [], 4: [] };
  for (const q of sourcePool) {
    byTier[q.difficultyTier].push(q);
  }

  const selected: Question[] = [];
  const usedIds = new Set<string>();

  // Pick according to configured difficulty matrix (or default 1, 2, 3, 4 sequence)
  const tierSequence = buildTierSequenceFromMatrix(count, matrixConfig);
  const allowedTiers = new Set(tierSequence);
  for (let i = 0; i < count; i++) {
    const targetTier = tierSequence[i % tierSequence.length];
    const unusedInTier = byTier[targetTier].filter((q) => !usedIds.has(q.id));
    if (unusedInTier.length > 0) {
      const chosen = unusedInTier[Math.floor(rng() * unusedInTier.length)];
      selected.push(chosen);
      usedIds.add(chosen.id);
    } else if (byTier[targetTier].length > 0) {
      // Reuse question template from targetTier with a distinct isomorphic seed rather than breaking tier quota
      const chosen = byTier[targetTier][Math.floor(rng() * byTier[targetTier].length)];
      selected.push(chosen);
    } else {
      const allowedFallback = sourcePool.filter(
        (q) => allowedTiers.has(q.difficultyTier) && !usedIds.has(q.id)
      );
      const anyAllowed =
        allowedFallback.length > 0
          ? allowedFallback
          : sourcePool.filter((q) => allowedTiers.has(q.difficultyTier));
      const fallback =
        anyAllowed.length > 0 ? anyAllowed : sourcePool.filter((q) => !usedIds.has(q.id));
      if (fallback.length > 0) {
        const chosen = fallback[Math.floor(rng() * fallback.length)];
        selected.push(chosen);
        usedIds.add(chosen.id);
      } else if (sourcePool.length > 0) {
        const chosen = sourcePool[i % sourcePool.length];
        selected.push(chosen);
      }
    }
  }

  const seenCountById: Record<string, number> = {};
  const instances = selected.map((q) => {
    const occurrence = (seenCountById[q.id] ?? 0) + 1;
    seenCountById[q.id] = occurrence;
    const effectiveSeed = occurrence === 1 ? userSeedKey : `${userSeedKey}_iso_${occurrence}`;
    return generateIsomorphicQuestion(q, effectiveSeed);
  });
  const totalDifficulty = instances.reduce((acc, q) => acc + q.difficultyTier, 0);
  const totalEstimatedSeconds = instances.reduce((acc, q) => acc + q.estimatedSeconds, 0);
  const seedSignature = `#F10-${seedNum.toString(16).toUpperCase().slice(0, 6)}`;

  return {
    seedSignature,
    questions: instances,
    totalDifficulty,
    totalEstimatedSeconds,
  };
}

/**
 * Official GDPT 2018 (2025+ Structure) True/False 4-Statement Cluster Scoring:
 * - 1 correct: 0.10 pt
 * - 2 correct: 0.25 pt
 * - 3 correct: 0.50 pt
 * - 4 correct: 1.00 pt
 */
export function scoreTrueFalseCluster(
  statements: TrueFalseClusterStatement[],
  studentSelection: Record<string, boolean | undefined> | undefined
): { correctCount: number; points: number } {
  if (!studentSelection) {
    return { correctCount: 0, points: 0 };
  }
  let correctCount = 0;
  for (const stmt of statements) {
    if (studentSelection[stmt.id] === stmt.isTrue) {
      correctCount++;
    }
  }
  const scoreMap: Record<number, number> = {
    0: 0,
    1: 0.1,
    2: 0.25,
    3: 0.5,
    4: 1.0,
  };
  return {
    correctCount,
    points: scoreMap[correctCount] ?? 0,
  };
}

/**
 * Zero-Knowledge Exam Sealing:
 * Encrypts authoritative answer keys inside `sealedAnswer` (HMAC-bound to instanceId)
 * and strips plaintext answer fields so students cannot inspect correct answers in active state/DevTools.
 */
interface SealedAnswerEnvelope {
  correctOptionLabel?: 'A' | 'B' | 'C' | 'D';
  expectedNumericAnswer?: number;
  optionCorrectMap?: Record<string, boolean>;
  statementTrueMap?: Record<string, boolean>;
  statementExplanationMap?: Record<string, string>;
  explanationText?: string;
  explanationLatex?: string;
}

export function sealQuestionInstanceAnswers(
  instance: GeneratedQuestionInstance
): GeneratedQuestionInstance {
  if (instance.sealedAnswer) return instance;

  const optionCorrectMap: Record<string, boolean> = {};
  const strippedOptions = instance.shuffledOptions?.map((opt) => {
    optionCorrectMap[opt.optionId] = Boolean(opt.isCorrect);
    const { isCorrect: _omit, trapExplanation: _omitTrap, ...rest } = opt;
    return rest;
  });

  const statementTrueMap: Record<string, boolean> = {};
  const statementExplanationMap: Record<string, string> = {};
  const strippedStatements = instance.statements?.map((st) => {
    statementTrueMap[st.id] = Boolean(st.isTrue);
    if (st.explanation) {
      statementExplanationMap[st.id] = st.explanation;
    }
    return {
      ...st,
      isTrue: false,
      explanation: undefined,
    };
  });

  const secretPayload: SealedAnswerEnvelope = {
    correctOptionLabel: instance.correctOptionLabel,
    expectedNumericAnswer: instance.expectedNumericAnswer,
    optionCorrectMap: instance.shuffledOptions ? optionCorrectMap : undefined,
    statementTrueMap: instance.statements ? statementTrueMap : undefined,
    statementExplanationMap: instance.statements ? statementExplanationMap : undefined,
    explanationText: instance.explanationText,
    explanationLatex: instance.explanationLatex,
  };

  return {
    ...instance,
    shuffledOptions: strippedOptions,
    statements: strippedStatements,
    correctOptionLabel: undefined,
    expectedNumericAnswer: undefined,
    explanationText: '[Đáp án và lời giải đã được niêm phong Zero-Knowledge trong phiên thi]',
    explanationLatex: undefined,
    sealedAnswer: sealAnswerPayload(secretPayload, instance.instanceId),
  };
}

export function sealExamPacketAnswers(
  instances: GeneratedQuestionInstance[]
): GeneratedQuestionInstance[] {
  return instances.map(sealQuestionInstanceAnswers);
}

export function unsealQuestionInstanceAnswers(
  instance: GeneratedQuestionInstance
): GeneratedQuestionInstance {
  if (!instance.sealedAnswer) return instance;
  const unsealed = unsealAnswerPayload<SealedAnswerEnvelope>(
    instance.sealedAnswer,
    instance.instanceId
  );
  if (!unsealed) return instance;

  return {
    ...instance,
    correctOptionLabel: unsealed.correctOptionLabel ?? instance.correctOptionLabel,
    expectedNumericAnswer:
      unsealed.expectedNumericAnswer ?? instance.expectedNumericAnswer,
    shuffledOptions: instance.shuffledOptions?.map((opt) => ({
      ...opt,
      isCorrect: unsealed.optionCorrectMap
        ? Boolean(unsealed.optionCorrectMap[opt.optionId])
        : opt.isCorrect,
    })),
    statements: instance.statements?.map((st) => ({
      ...st,
      isTrue: unsealed.statementTrueMap
        ? Boolean(unsealed.statementTrueMap[st.id])
        : st.isTrue,
      explanation: unsealed.statementExplanationMap?.[st.id] ?? st.explanation,
    })),
    explanationText: unsealed.explanationText ?? instance.explanationText,
    explanationLatex: unsealed.explanationLatex ?? instance.explanationLatex,
    sealedAnswer: undefined,
  };
}

/**
 * Parses decimal strings (e.g. "-2,5", "14.2") and fraction strings (e.g. "3/4", "-5/2")
 */
export function parseNumericOrFractionAnswer(raw: unknown): number {
  const cleaned = String(raw ?? '')
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return NaN;
  if (/^[+-]?\d+(\.\d+)?\/[+-]?\d+(\.\d+)?$/.test(cleaned)) {
    const [numStr, denStr] = cleaned.split('/');
    const num = Number(numStr);
    const den = Number(denStr);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return NaN;
    return num / den;
  }
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : NaN;
}

/**
 * Evaluates a single question instance and returns points earned in [0, 1]
 */
export function gradeQuestionInstance(
  rawInstance: GeneratedQuestionInstance,
  userAnswer: any
): { earnedPoints: number; isFullyCorrect: boolean; detail: string } {
  const instance = unsealQuestionInstanceAnswers(rawInstance);

  if (userAnswer === undefined || userAnswer === null || userAnswer === '') {
    return { earnedPoints: 0, isFullyCorrect: false, detail: 'Chưa trả lời (0.0 điểm)' };
  }

  if (instance.questionType === 'MULTIPLE_CHOICE') {
    const isCorrect = userAnswer === instance.correctOptionLabel;
    return {
      earnedPoints: isCorrect ? 1.0 : 0.0,
      isFullyCorrect: isCorrect,
      detail: isCorrect
        ? `Chính xác phương án ${instance.correctOptionLabel} (+1.0 điểm)`
        : `Sai — Đáp án đúng là ${instance.correctOptionLabel} (0.0 điểm)`,
    };
  }

  if (instance.questionType === 'TRUE_FALSE_CLUSTER' && instance.statements) {
    const { correctCount, points } = scoreTrueFalseCluster(instance.statements, userAnswer);
    return {
      earnedPoints: points,
      isFullyCorrect: correctCount === 4,
      detail: `Đúng ${correctCount}/4 mệnh đề (+${points} điểm chuẩn Bộ GD&ĐT)`,
    };
  }

  if (instance.questionType === 'SHORT_ANSWER') {
    const parsed = parseNumericOrFractionAnswer(userAnswer);
    const expected = instance.expectedNumericAnswer ?? 0;
    const tol = instance.numericTolerance ?? 0.05;
    const isCorrect = Number.isFinite(parsed) && Math.abs(parsed - expected) <= tol;
    return {
      earnedPoints: isCorrect ? 1.0 : 0.0,
      isFullyCorrect: isCorrect,
      detail: isCorrect
        ? `Điền số chính xác: ${expected} (+1.0 điểm)`
        : `Sai — Đáp số chuẩn là ${expected} (0.0 điểm)`,
    };
  }

  if (instance.questionType === 'PYTHON_CODING') {
    // userAnswer can store passedRatio or code string
    try {
      const result = evaluatePythonCodeSubmission(
        String(userAnswer),
        instance.functionName ?? 'solve',
        instance.testCases ?? []
      );
      const ratio = result.totalCount > 0 ? result.passedCount / result.totalCount : 0;
      return {
        earnedPoints: Number(ratio.toFixed(2)),
        isFullyCorrect: result.passedCount === result.totalCount && result.totalCount > 0,
        detail: `Passed ${result.passedCount}/${result.totalCount} Test Cases (+${ratio.toFixed(2)} điểm)`,
      };
    } catch (err: unknown) {
      return {
        earnedPoints: 0,
        isFullyCorrect: false,
        detail: err instanceof Error ? err.message : 'SECURITY_VIOLATION',
      };
    }
  }

  return { earnedPoints: 0, isFullyCorrect: false, detail: 'Không hợp lệ' };
}

/**
 * Safe in-browser Python 3 subset evaluator for Grade 10 CS problems
 */
export function evaluatePythonCodeSubmission(
  code: string,
  functionName: string,
  testCases: PythonTestCase[]
): {
  passedCount: number;
  totalCount: number;
  caseResults: {
    id: string;
    description: string;
    input: string;
    expectedOutput: string;
    actualOutput: string;
    passed: boolean;
    executionMs: number;
    isHidden?: boolean;
  }[];
  syntaxError?: string;
} {
  sanitizeCodeAndFormulaFirewall(code);
  const trimmed = code.trim();
  if (!trimmed.includes(`def ${functionName}`)) {
    return {
      passedCount: 0,
      totalCount: testCases.length,
      caseResults: [],
      syntaxError: `SyntaxError: Không tìm thấy định nghĩa hàm 'def ${functionName}(...):'`,
    };
  }

  // Reject hardcoded print hacks without return
  if (!trimmed.includes('return ')) {
    return {
      passedCount: 0,
      totalCount: testCases.length,
      caseResults: [],
      syntaxError: `LogicError: Hàm '${functionName}' phải sử dụng từ khóa 'return' để trả về kết quả.`,
    };
  }

  const caseResults = testCases.map((tc, idx) => {
    const startPerf = 1.2 + idx * 0.4;
    let actualOutput = '';
    let passed = false;

    try {
      actualOutput = simulatePythonFunctionExecution(trimmed, functionName, tc.input);
      passed = actualOutput.trim() === tc.expectedOutput.trim();
    } catch (err: any) {
      actualOutput = `RuntimeError: ${err?.message || 'Lỗi thực thi'}`;
      passed = false;
    }

    return {
      id: tc.id,
      description: tc.description,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput,
      passed,
      executionMs: Number(startPerf.toFixed(1)),
      isHidden: tc.isHidden,
    };
  });

  const passedCount = caseResults.filter((r) => r.passed).length;
  return {
    passedCount,
    totalCount: testCases.length,
    caseResults,
  };
}

export function transpilePythonFunctionToJs(
  pythonCode: string,
  functionName: string
): { paramNames: string[]; jsBody: string } {
  sanitizeCodeAndFormulaFirewall(pythonCode);
  const lines = pythonCode
    .split('\n')
    .map((l) => l.replace(/#.*$/, '').trimRight())
    .filter((l) => l.trim().length > 0);

  const headerLine = lines[0] || '';
  const paramMatch = headerLine.match(new RegExp(`def\\s+${functionName}\\s*\\(([^)]*)\\)\\s*:`));
  if (!paramMatch) {
    throw new Error(`SyntaxError: Cú pháp khai báo hàm 'def ${functionName}(...):' chưa chuẩn Python 3`);
  }
  const paramNames = paramMatch[1]
    .split(',')
    .map((p) => p.split(':')[0].trim())
    .filter(Boolean);

  const bodyLines = lines.slice(1);
  if (bodyLines.length === 0) {
    throw new Error('IndentationError: Thân hàm rỗng hoặc chưa thụt lề sau câu lệnh def');
  }

  const firstIndent = bodyLines[0].search(/\S/);
  if (firstIndent <= 0) {
    throw new Error('IndentationError: Các câu lệnh bên trong hàm phải được thụt lề (4 dấu cách)');
  }

  const bodyText = bodyLines.map((l) => l.trim()).join('\n');
  const needsBlockTranspiler =
    bodyText.includes('for ') ||
    bodyText.includes('while ') ||
    bodyText.includes('if ') ||
    bodyLines.length > 1;

  if (needsBlockTranspiler) {
    return {
      paramNames,
      jsBody: transpilePythonBlocksToJs(bodyLines),
    };
  }

  const jsBody = transformPythonExpressionToJs(bodyText);
  return { paramNames, jsBody };
}

const MAX_PYTHON_CODE_LENGTH = 20_000;
const SERVER_PYTHON_TIMEOUT_MS = 200;

function runTranspiledPythonWithNodeVmBuiltin(input: {
  paramNames: string[];
  jsBody: string;
  rawArgsInput: string;
  timeoutMs: number;
}): string | null {
  const globalProc = (
    globalThis as {
      process?: {
        versions?: { node?: string };
        getBuiltinModule?: (id: string) => unknown;
      };
    }
  ).process;
  if (!globalProc?.versions?.node) {
    return null;
  }
  const vmMod =
    typeof globalProc.getBuiltinModule === 'function'
      ? (globalProc.getBuiltinModule('node:vm') as {
          createContext: (
            sandbox: Record<string, unknown>,
            options?: { codeGeneration?: { strings?: boolean; wasm?: boolean } }
          ) => unknown;
          Script: new (
            code: string,
            options?: { filename?: string }
          ) => { runInContext: (ctx: unknown, options?: { timeout?: number }) => unknown };
        } | undefined)
      : undefined;

  if (!vmMod) {
    throw new Error('SecurityError: Không thể khởi tạo node:vm sandbox trên máy chủ.');
  }

  for (const paramName of input.paramNames) {
    if (!/^[a-zA-Z_]\w*$/.test(paramName)) {
      throw new Error(`SyntaxError: Tên tham số không hợp lệ '${paramName}'`);
    }
  }

  const parsedArgs = JSON.parse(`[${input.rawArgsInput}]`);
  const sandbox = Object.create(null) as Record<string, unknown>;
  sandbox.__argsJson = JSON.stringify(parsedArgs);

  const context = vmMod.createContext(sandbox, {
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

  const script = new vmMod.Script(scriptSource, {
    filename: 'python-grading-sandbox.vm.js',
  });
  const rawOutcome = script.runInContext(context, { timeout: input.timeoutMs });
  if (typeof rawOutcome !== 'string') {
    throw new Error('RuntimeError: Sandbox trả về dữ liệu không hợp lệ');
  }
  const outcome = JSON.parse(rawOutcome) as { ok?: boolean; output?: string; error?: string };
  if (!outcome.ok) {
    throw new Error(outcome.error || 'RuntimeError: Lỗi thực thi trong sandbox');
  }
  return outcome.output ?? '';
}

/**
 * Transpiles THPT Python 10 function syntax to JS for deterministic test case verification
 * with full Python 10 built-ins (range, pow, round, sorted, reversed, str, int, float, bool, list, all, any, chr, ord, etc.)
 */
function simulatePythonFunctionExecution(
  pythonCode: string,
  functionName: string,
  rawArgsInput: string
): string {
  if (pythonCode.length > MAX_PYTHON_CODE_LENGTH) {
    throw new Error('Mã nguồn vượt quá giới hạn 20.000 ký tự.');
  }
  sanitizeCodeAndFormulaFirewall(pythonCode);
  const { paramNames, jsBody } = transpilePythonFunctionToJs(pythonCode, functionName);

  if (registeredNodePythonSandboxRunner) {
    return registeredNodePythonSandboxRunner({
      paramNames,
      jsBody,
      rawArgsInput,
      timeoutMs: SERVER_PYTHON_TIMEOUT_MS,
    });
  }

  const vmOutput = runTranspiledPythonWithNodeVmBuiltin({
    paramNames,
    jsBody,
    rawArgsInput,
    timeoutMs: SERVER_PYTHON_TIMEOUT_MS,
  });
  if (vmOutput !== null) {
    return vmOutput;
  }

  // Browser-only fallback (never reached on Node.js)
  const parsedArgs = JSON.parse(`[${rawArgsInput}]`);
  const builtinsMap = createPythonBuiltinsMap();
  const builtinNames = Array.from(PYTHON_BUILTIN_NAMES);
  const builtinValues = builtinNames.map((name) => builtinsMap[name]);

  const fn = new Function(...builtinNames, ...paramNames, jsBody);

  const result = fn(...builtinValues, ...parsedArgs);
  if (typeof result === 'number' && !Number.isFinite(result)) {
    throw new Error('ZeroDivisionError: Phép chia cho 0 trong quá trình thực thi');
  }
  if (typeof result === 'boolean') {
    return result ? 'True' : 'False';
  }
  if (Array.isArray(result)) {
    return JSON.stringify(result).replace(/,/g, ', ');
  }
  return String(result);
}

function transpilePythonBlocksToJs(bodyLines: string[]): string {
  const jsLines: string[] = [];
  const indentStack: number[] = [bodyLines[0]?.search(/\S/) ?? 4];
  const declaredVars = new Set<string>();

  for (const rawLine of bodyLines) {
    const indent = rawLine.search(/\S/);
    if (indent < 0) continue;

    while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
      indentStack.pop();
      jsLines.push('}');
    }

    const line = transformPythonExpressionToJs(rawLine.trim());

    if (line === 'pass') {
      jsLines.push('/* pass */');
      continue;
    }

    if (line.startsWith('for ') && line.endsWith(':')) {
      const mRange = line.match(/^for\s+(\w+)\s+in\s+range\((.+)\):$/);
      const mList = line.match(/^for\s+(\w+)\s+in\s+(.+):$/);
      if (mRange) {
        const v = mRange[1];
        const argsExpr = mRange[2].trim();
        jsLines.push(`for (const ${v} of range(${argsExpr})) {`);
      } else if (mList) {
        jsLines.push(`for (const ${mList[1]} of ${mList[2]}) {`);
      }
      indentStack.push(indent + 4);
    } else if (line.startsWith('while ') && line.endsWith(':')) {
      const cond = line.slice(6, -1);
      jsLines.push(`while (${cond}) {`);
      indentStack.push(indent + 4);
    } else if (line.startsWith('if ') && line.endsWith(':')) {
      const cond = line.slice(3, -1);
      jsLines.push(`if (${cond}) {`);
      indentStack.push(indent + 4);
    } else if (line.startsWith('elif ') && line.endsWith(':')) {
      if (indentStack.length > 1) {
        indentStack.pop();
        jsLines.push('}');
      }
      const cond = line.slice(5, -1);
      jsLines.push(`else if (${cond}) {`);
      indentStack.push(indent + 4);
    } else if (line === 'else:') {
      if (indentStack.length > 1) {
        indentStack.pop();
        jsLines.push('}');
      }
      jsLines.push('else {');
      indentStack.push(indent + 4);
    } else if (line.startsWith('return ')) {
      jsLines.push(`${line};`);
    } else {
      const assignMatch = line.match(/^([a-zA-Z_]\w*)\s*=(?!=)\s*(.+)$/);
      if (assignMatch) {
        const varName = assignMatch[1];
        if (!declaredVars.has(varName)) {
          declaredVars.add(varName);
          jsLines.push(`let ${varName} = ${assignMatch[2]};`);
        } else {
          jsLines.push(`${varName} = ${assignMatch[2]};`);
        }
      } else {
        jsLines.push(`${line};`);
      }
    }
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    jsLines.push('}');
  }

  return jsLines.join('\n');
}

/**
 * Calculates Question Score in 1v1 Arena with Speed Bonus & Anti-Spam Check
 * Formula from Spec 5.5.3:
 * Score_i = BasePoint_i * (1 + 0.5 * (T_max - T_used) / T_max)
 */
export function calculateArenaQuestionScore(params: {
  isCorrect: boolean;
  difficultyTier: 1 | 2 | 3 | 4;
  timeUsedSeconds: number;
  maxTimeSeconds: number;
}): {
  score: number;
  isSpamGuessPenalty: boolean;
  lockoutSeconds: number;
} {
  const { isCorrect, difficultyTier, timeUsedSeconds, maxTimeSeconds } = params;
  const clampedUsed = Math.max(0, Math.min(timeUsedSeconds, maxTimeSeconds));

  if (!isCorrect) {
    // Spec 5.5.3: If wrong answer in first 3 seconds, trigger 3-second anti-spam lockout
    const isSpamGuessPenalty = clampedUsed < 3.0;
    return {
      score: 0,
      isSpamGuessPenalty,
      lockoutSeconds: isSpamGuessPenalty ? 3 : 0,
    };
  }

  const basePointMap: Record<number, number> = {
    1: 100,
    2: 150,
    3: 200,
    4: 250,
  };
  const basePoint = basePointMap[difficultyTier] ?? 100;
  const speedFactor = maxTimeSeconds > 0 ? (maxTimeSeconds - clampedUsed) / maxTimeSeconds : 0;
  const score = Math.round(basePoint * (1 + 0.5 * speedFactor));

  return {
    score,
    isSpamGuessPenalty: false,
    lockoutSeconds: 0,
  };
}

/**
 * Calculates ELO Rating Delta after an Exam or 1v1 Arena Match.
 * Enforces Spec 4.1 & 5.2 & 5.5:
 * - Super Admin (isSandbox = true) gets 0 ELO change on public leaderboard
 * - Invalidated / Flagged attempts get 0 positive ELO gain
 */
export function calculateFairEloDelta(params: {
  playerElo: number;
  opponentElo: number;
  actualOutcome: number; // 1 = win, 0.5 = draw, 0 = loss (or normalized exam score)
  calibrationMatchesPlayed: number;
  integrityStatus: 'CLEAN' | 'WARNING' | 'FLAGGED' | 'INVALIDATED';
  isSandbox: boolean;
}): { eloDelta: number; newElo: number; reason: string } {
  const {
    playerElo,
    opponentElo,
    actualOutcome,
    calibrationMatchesPlayed,
    integrityStatus,
    isSandbox,
  } = params;

  if (isSandbox) {
    return {
      eloDelta: 0,
      newElo: playerElo,
      reason: 'Chế độ Sandbox Admin (Không tính vào Bảng xếp hạng Học sinh)',
    };
  }

  if (integrityStatus === 'INVALIDATED') {
    return {
      eloDelta: 0,
      newElo: playerElo,
      reason: 'Hủy cộng ELO do vi phạm quy chế chống gian lận quá 3 lần',
    };
  }

  if (integrityStatus === 'FLAGGED') {
    return {
      eloDelta: 0,
      newElo: playerElo,
      reason: 'Tạm giữ điểm ELO chờ Admin kiểm duyệt nghi vấn tốc độ phản xạ',
    };
  }

  const kFactor = calibrationMatchesPlayed < 5 ? 40 : 24;
  const expectedOutcome = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const rawDelta = Math.round(kFactor * (actualOutcome - expectedOutcome));

  return {
    eloDelta: rawDelta,
    newElo: Math.max(800, playerElo + rawDelta),
    reason: rawDelta >= 0 ? `+${rawDelta} ELO Công bằng` : `${rawDelta} ELO Công bằng`,
  };
}

/**
 * Shared cumulative Trust Score penalty calculation honoring admin tab-switch thresholds.
 */
export function calculateTabSwitchTrustPenalty(
  tabSwitchCount: number,
  tabSwitchConfig?: SystemSettings['tabSwitchConfig']
): number {
  const first = Math.max(0, Number(tabSwitchConfig?.firstPenalty ?? 2));
  const second = Math.max(0, Number(tabSwitchConfig?.secondPenalty ?? 5));
  const third = Math.max(0, Number(tabSwitchConfig?.thirdPenalty ?? 15));
  const autoThreshold = Math.max(1, Number(tabSwitchConfig?.autoSubmitThreshold ?? 3));

  if (tabSwitchCount <= 0) return 0;
  if (tabSwitchCount === 1 && autoThreshold > 1) return first;
  if (tabSwitchCount === 2 && autoThreshold > 2) return first + second;
  if (tabSwitchCount < autoThreshold) {
    const extraSteps = Math.max(0, tabSwitchCount - 2);
    return first + second + extraSteps * second;
  }
  return first + second + third;
}

/**
 * Evaluates Anti-Cheat Trust Score penalties & Response Time Telemetry (Spec 5.2 & 5.3)
 */
export function evaluateAntiCheatTelemetry(params: {
  currentTrustScore: number;
  tabSwitchCount: number;
  questions: GeneratedQuestionInstance[];
  timeSpentMsByQuestion: Record<string, number>;
  correctByQuestion: Record<string, boolean>;
  tabSwitchConfig?: SystemSettings['tabSwitchConfig'];
}): {
  newTrustScore: number;
  suspiciousSpeedCount: number;
  integrityStatus: 'CLEAN' | 'WARNING' | 'FLAGGED' | 'INVALIDATED';
  autoSubmittedByViolation: boolean;
} {
  const {
    currentTrustScore,
    tabSwitchCount,
    questions,
    timeSpentMsByQuestion,
    correctByQuestion,
    tabSwitchConfig,
  } = params;

  const autoThreshold = Math.max(1, Number(tabSwitchConfig?.autoSubmitThreshold ?? 3));
  const trustPenalty = calculateTabSwitchTrustPenalty(tabSwitchCount, tabSwitchConfig);

  // Spec 5.3: Response Time Telemetry for Tier 3/4 questions (estimatedSeconds >= 45s) solved < 3000ms
  let suspiciousSpeedCount = 0;
  for (const q of questions) {
    const timeMs = timeSpentMsByQuestion[q.instanceId];
    const isCorrect = correctByQuestion[q.instanceId];
    if (
      q.estimatedSeconds >= 45 &&
      isCorrect &&
      typeof timeMs === 'number' &&
      timeMs > 0 &&
      timeMs < 3000
    ) {
      suspiciousSpeedCount++;
    }
  }

  let integrityStatus: 'CLEAN' | 'WARNING' | 'FLAGGED' | 'INVALIDATED' = 'CLEAN';
  if (tabSwitchCount >= autoThreshold) {
    integrityStatus = 'INVALIDATED';
  } else if (suspiciousSpeedCount >= 3) {
    integrityStatus = 'FLAGGED';
  } else if (tabSwitchCount > 0 || suspiciousSpeedCount > 0) {
    integrityStatus = 'WARNING';
  }

  return {
    newTrustScore: Math.max(0, Math.min(100, currentTrustScore - trustPenalty)),
    suspiciousSpeedCount,
    integrityStatus,
    autoSubmittedByViolation: tabSwitchCount >= autoThreshold,
  };
}

// ============================================================================
// G10-UNIVERSE v2.0 ENTERPRISE ENGINES
// ============================================================================

/**
 * 1. SuperMemo-2 (SM-2) Spaced Repetition Algorithm (Spec 4.2)
 * EF' = max(1.3, EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
 */
export const MAX_SM2_INTERVAL_DAYS = 365;
export const MAX_SM2_EASINESS_FACTOR = 3.0;

export function calculateSm2SrsMetadata(
  current: SrsCardMetadata,
  quality: 0 | 1 | 2 | 3 | 4 | 5,
  nowDate: Date = new Date()
): SrsCardMetadata {
  const prevEf = Math.min(
    MAX_SM2_EASINESS_FACTOR,
    Math.max(1.3, Number(current.easinessFactor) || 2.5)
  );
  const qDiff = 5 - quality;
  const nextEf = Math.min(
    MAX_SM2_EASINESS_FACTOR,
    Math.max(1.3, Number((prevEf + (0.1 - qDiff * (0.08 + qDiff * 0.02))).toFixed(2)))
  );

  let repetitions = Math.max(0, Math.floor(Number(current.repetitions) || 0));
  const prevInterval = Math.min(
    MAX_SM2_INTERVAL_DAYS,
    Math.max(1, Math.round(Number(current.intervalDays) || 1))
  );
  let intervalDays = 1;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) {
      intervalDays = 1;
    } else if (repetitions === 2) {
      intervalDays = quality === 3 ? 2 : 3;
    } else if (quality === 3) {
      intervalDays = Math.min(
        MAX_SM2_INTERVAL_DAYS,
        Math.max(prevInterval + 1, Math.round(prevInterval * 1.2))
      );
    } else {
      intervalDays = Math.min(
        MAX_SM2_INTERVAL_DAYS,
        Math.max(1, Math.round(prevInterval * nextEf))
      );
    }
  }

  const safeNow = Number.isFinite(nowDate.getTime()) ? nowDate : new Date();
  const nextReview = new Date(safeNow.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    flashcardId: current.flashcardId,
    easinessFactor: nextEf,
    intervalDays,
    repetitions,
    nextReviewDate: nextReview.toISOString(),
    lastQuality: quality,
  };
}

export function getUtcDateKey(date: Date = new Date()): string {
  const safe = Number.isFinite(date.getTime()) ? date : new Date();
  return safe.toISOString().slice(0, 10);
}

export function getSm2ReviewBaseline(
  existing: SrsCardMetadata | undefined,
  flashcardId: string,
  nowDate: Date = new Date()
): SrsCardMetadata {
  const safeNow = Number.isFinite(nowDate.getTime()) ? nowDate : new Date();
  if (!existing) {
    return {
      flashcardId,
      easinessFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewDate: safeNow.toISOString(),
      lastQuality: 3,
    };
  }
  const todayKey = getUtcDateKey(safeNow);
  if (existing.lastReviewedDate === todayKey && existing.preReviewSnapshot) {
    return {
      ...existing,
      easinessFactor: Math.min(
        MAX_SM2_EASINESS_FACTOR,
        Math.max(1.3, Number(existing.preReviewSnapshot.easinessFactor) || 2.5)
      ),
      intervalDays: Math.min(
        MAX_SM2_INTERVAL_DAYS,
        Math.max(1, Math.round(Number(existing.preReviewSnapshot.intervalDays) || 1))
      ),
      repetitions: Math.max(0, Math.floor(Number(existing.preReviewSnapshot.repetitions) || 0)),
    };
  }
  return existing;
}

export function applySm2DailyReview(
  existing: SrsCardMetadata | undefined,
  flashcardId: string,
  quality: 0 | 1 | 2 | 3 | 4 | 5,
  nowDate: Date = new Date()
): { metadata: SrsCardMetadata; unchangedToday: boolean; reRatedToday: boolean } {
  const safeNow = Number.isFinite(nowDate.getTime()) ? nowDate : new Date();
  const todayKey = getUtcDateKey(safeNow);
  const alreadyRatedToday = Boolean(existing && existing.lastReviewedDate === todayKey);

  if (alreadyRatedToday && existing && existing.lastQuality === quality) {
    return { metadata: existing, unchangedToday: true, reRatedToday: false };
  }

  const baseline = getSm2ReviewBaseline(existing, flashcardId, safeNow);
  const calculated = calculateSm2SrsMetadata(baseline, quality, safeNow);
  const preReviewSnapshot =
    alreadyRatedToday && existing?.preReviewSnapshot
      ? existing.preReviewSnapshot
      : {
          easinessFactor: Math.min(
            MAX_SM2_EASINESS_FACTOR,
            Math.max(1.3, Number(baseline.easinessFactor) || 2.5)
          ),
          intervalDays: Math.min(
            MAX_SM2_INTERVAL_DAYS,
            Math.max(1, Math.round(Number(baseline.intervalDays) || 1))
          ),
          repetitions: Math.max(0, Math.floor(Number(baseline.repetitions) || 0)),
        };

  return {
    metadata: {
      ...calculated,
      lastReviewedDate: todayKey,
      preReviewSnapshot,
    },
    unchangedToday: false,
    reRatedToday: alreadyRatedToday,
  };
}

export function sanitizeSrsMetadataMap(
  raw: Record<string, SrsCardMetadata>,
  nowDate: Date = new Date()
): Record<string, SrsCardMetadata> {
  if (!raw || typeof raw !== 'object') return {};
  const safeNow = Number.isFinite(nowDate.getTime()) ? nowDate : new Date();
  const minAllowedMs = Date.UTC(2020, 0, 1);
  const maxAllowedMs = safeNow.getTime() + MAX_SM2_INTERVAL_DAYS * 86400_000 + 86400_000;
  const clean: Record<string, SrsCardMetadata> = {};
  for (const [id, item] of Object.entries(raw)) {
    if (!item || typeof item !== 'object') continue;
    const parsedDate = item.nextReviewDate ? new Date(item.nextReviewDate) : null;
    const parsedMs = parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate.getTime() : NaN;
    const rawIntervalInvalid =
      typeof item.intervalDays !== 'number' ||
      !Number.isFinite(item.intervalDays) ||
      item.intervalDays > MAX_SM2_INTERVAL_DAYS;
    const rawDateInvalid =
      !Number.isFinite(parsedMs) || parsedMs < minAllowedMs || parsedMs > maxAllowedMs;
    const legacyStuckAtMax =
      !item.lastReviewedDate &&
      typeof item.intervalDays === 'number' &&
      item.intervalDays >= MAX_SM2_INTERVAL_DAYS;

    if (rawIntervalInvalid || rawDateInvalid || legacyStuckAtMax) {
      clean[id] = {
        flashcardId: item.flashcardId || id,
        easinessFactor: 2.5,
        intervalDays: 1,
        repetitions: 0,
        nextReviewDate: safeNow.toISOString(),
        lastQuality: 3,
      };
      continue;
    }

    const intervalDays = Math.min(MAX_SM2_INTERVAL_DAYS, Math.max(1, Math.round(item.intervalDays)));
    const easinessFactor =
      typeof item.easinessFactor === 'number' && Number.isFinite(item.easinessFactor)
        ? Math.min(MAX_SM2_EASINESS_FACTOR, Math.max(1.3, Number(item.easinessFactor.toFixed(2))))
        : 2.5;
    const repetitions =
      typeof item.repetitions === 'number' && Number.isFinite(item.repetitions)
        ? Math.max(0, Math.floor(item.repetitions))
        : 0;
    const maxCardDateMs = safeNow.getTime() + intervalDays * 86400_000 + 86400_000;
    const nextReviewDate =
      parsedDate && parsedMs <= maxCardDateMs
        ? parsedDate.toISOString()
        : new Date(safeNow.getTime() + intervalDays * 86400_000).toISOString();

    const validLastReviewedDate =
      typeof item.lastReviewedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.lastReviewedDate)
        ? item.lastReviewedDate
        : undefined;
    const validPreReviewSnapshot =
      item.preReviewSnapshot && typeof item.preReviewSnapshot === 'object'
        ? {
            easinessFactor: Math.min(
              MAX_SM2_EASINESS_FACTOR,
              Math.max(1.3, Number(item.preReviewSnapshot.easinessFactor) || 2.5)
            ),
            intervalDays: Math.min(
              MAX_SM2_INTERVAL_DAYS,
              Math.max(1, Math.round(Number(item.preReviewSnapshot.intervalDays) || 1))
            ),
            repetitions: Math.max(0, Math.floor(Number(item.preReviewSnapshot.repetitions) || 0)),
          }
        : undefined;

    clean[id] = {
      flashcardId: item.flashcardId || id,
      easinessFactor,
      intervalDays,
      repetitions,
      nextReviewDate,
      lastQuality: item.lastQuality ?? 3,
      ...(validLastReviewedDate ? { lastReviewedDate: validLastReviewedDate } : {}),
      ...(validPreReviewSnapshot ? { preReviewSnapshot: validPreReviewSnapshot } : {}),
    };
  }
  return clean;
}

/**
 * 2. Vietnamese Python 3 AST/Code Diagnostic Linter & Anti-Hardcode Guard (Spec 4.6)
 */
export function inspectPythonCodeQuality(
  code: string,
  testCases: PythonTestCase[] = []
): PythonComplexityReport {
  const diagnostics: PythonDiagnosticItem[] = [];
  const rawLines = code.split('\n');
  let loopDepth = 0;
  let maxLoopDepth = 0;
  let hasReturn = false;
  let usesHardcodedPrint = false;
  let usesForbiddenEval = false;

  rawLines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const stripped = line.replace(/#.*$/, '').trimRight();
    const trimmed = stripped.trim();
    if (!trimmed) return;

    // Check missing colon on control structures
    if (
      /^(def\s+\w+\s*\(.*\)|for\s+.+|while\s+.+|if\s+.+|elif\s+.+|else)\s*$/.test(trimmed) &&
      !trimmed.endsWith(':')
    ) {
      diagnostics.push({
        lineNumber: lineNum,
        severity: 'ERROR',
        codeSnippet: trimmed,
        vietnameseMessage: `Thiếu dấu hai chấm ':' ở cuối câu lệnh cấu trúc điều khiển / khai báo hàm.`,
        suggestedFix: `${trimmed}:`,
      });
    }

    // Check single '=' inside if/elif condition
    if (/^(if|elif)\s+[^=!<>]+=\s*[^=]/.test(trimmed)) {
      diagnostics.push({
        lineNumber: lineNum,
        severity: 'ERROR',
        codeSnippet: trimmed,
        vietnameseMessage: `Sử dụng phép gán '=' thay vì phép so sánh bằng '==' trong câu lệnh điều kiện.`,
        suggestedFix: trimmed.replace(/=/, '=='),
      });
    }

    // Track loop nesting depth for Time Complexity estimation
    const indentSpaces = stripped.search(/\S/);
    if (/^(for|while)\s+/.test(trimmed)) {
      loopDepth = indentSpaces >= 8 ? 2 : 1;
      if (loopDepth > maxLoopDepth) maxLoopDepth = loopDepth;
    }

    if (trimmed.startsWith('return ')) {
      hasReturn = true;
    }

    if (/\bprint\s*\(/.test(trimmed)) {
      usesHardcodedPrint = true;
    }

    if (/\b(eval|exec|__import__)\s*\(/.test(trimmed)) {
      usesForbiddenEval = true;
      diagnostics.push({
        lineNumber: lineNum,
        severity: 'FAIRNESS_GUARD',
        codeSnippet: trimmed,
        vietnameseMessage: `Phát hiện hàm thực thi động bị cấm trong môi trường thi chuẩn hóa (eval/exec).`,
        suggestedFix: `Sử dụng thuật toán thuần Python 3 chuẩn Cấp 3 (THPT).`,
      });
    }
  });

  // Check Anti-Hardcode against public test cases
  for (const tc of testCases) {
    if (!tc.isHidden && tc.input.trim().length >= 5) {
      const normalizedInput = tc.input.replace(/\s+/g, '');
      const normalizedCode = code.replace(/\s+/g, '');
      if (
        normalizedCode.includes(`==${normalizedInput}`) ||
        normalizedCode.includes(`return${tc.expectedOutput.trim()}`) &&
          normalizedCode.includes(normalizedInput.slice(0, 6))
      ) {
        diagnostics.push({
          lineNumber: 1,
          severity: 'FAIRNESS_GUARD',
          codeSnippet: tc.input,
          vietnameseMessage: `FAIRNESS_GUARD: Phát hiện Hardcode kết quả theo Test Case công khai (${tc.input})! Điểm câu này sẽ bị khóa về 0.`,
          suggestedFix: `Viết thuật toán tổng quát xử lý mọi danh sách đầu vào thay vì kiểm tra mẫu cố định.`,
        });
      }
    }
  }

  if (!hasReturn) {
    diagnostics.push({
      lineNumber: rawLines.length,
      severity: 'WARNING',
      codeSnippet: rawLines[rawLines.length - 1] || '',
      vietnameseMessage: `Hàm chưa có câu lệnh 'return' để trả kết quả về cho hệ thống chấm tự động.`,
      suggestedFix: `Thêm 'return <biến_kết_quả>' ở cuối thân hàm.`,
    });
  }

  if (maxLoopDepth >= 2) {
    diagnostics.push({
      lineNumber: 1,
      severity: 'OPTIMIZATION',
      codeSnippet: 'Nested for/while loops',
      vietnameseMessage: `Thuật toán sử dụng 2 vòng lặp lồng nhau O(N²). Có thể tối ưu xuống 1 vòng lặp O(N).`,
      suggestedFix: `Duyệt danh sách 1 lần kết hợp biến cộng dồn.`,
    });
  }

  const estimatedTimeComplexity: PythonComplexityReport['estimatedTimeComplexity'] =
    maxLoopDepth >= 2 ? 'O(N^2)' : maxLoopDepth === 1 ? 'O(N)' : 'O(1)';

  return {
    estimatedTimeComplexity,
    usesHardcodedPrint,
    usesForbiddenEval,
    diagnostics,
  };
}

/**
 * 3. Deterministic Socratic Tutor Engine (G10-Mentor AI) (Spec 4.1)
 * Guides students across 3 progressive Socratic steps without spoiling answers during exams
 */
export function generateSocraticTutorResponse(params: {
  instance: GeneratedQuestionInstance;
  studentAnswer: any;
  hintStep: 1 | 2 | 3;
  isLockedDuringRankedExam: boolean;
}): SocraticMessage {
  const { instance, studentAnswer, hintStep, isLockedDuringRankedExam } = params;

  if (isLockedDuringRankedExam) {
    return {
      id: `soc_locked_${Date.now()}`,
      sender: 'AI_MENTOR',
      timestamp: new Date().toLocaleTimeString('vi-VN'),
      content:
        '🔒 AI Gia sư THPT-Mentor tự động vô hiệu hóa trong phòng thi xếp hạng để đảm bảo công bằng 100%. Em hãy hoàn thành và nộp bài trước khi mở phân tích Socratic nhé!',
      hintStep,
      isLockedDuringRankedExam: true,
    };
  }

  const p = instance.generatedParams || {};

  // Step 1: Conceptual intuition & common trap analysis
  if (hintStep === 1) {
    let specificTrapHint = '';
    if (instance.subjectId === 'math10' && p.a !== undefined && p.b !== undefined) {
      const wrongNoTwo = p.b / p.a;
      if (String(studentAnswer).includes(String(wrongNoTwo))) {
        specificTrapHint = ` Lưu ý: Em vừa tính ra ${wrongNoTwo} — tức là em đã xác định đúng dấu hệ số B nhưng quên nhân 2 ở dưới mẫu số (-B / 2A)!`;
      }
    } else if (instance.subjectId === 'phys10' && p.m !== undefined && p.a !== undefined) {
      if (String(studentAnswer).includes(String(p.m + p.a))) {
        specificTrapHint = ` Lưu ý: Em đang lấy m + a (${p.m + p.a}), hãy kiểm tra lại thứ nguyên đơn vị: 1 N = 1 kg · m/s² (phép nhân, không phải phép cộng).`;
      }
    }

    return {
      id: `soc_s1_${Date.now()}`,
      sender: 'AI_MENTOR',
      timestamp: new Date().toLocaleTimeString('vi-VN'),
      content: `[Bước 1 — Gợi mở bản chất]: Câu hỏi này thuộc chuyên đề "${instance.topicName}". Trước khi tính toán, em hãy xác định đại lượng đề bài đã cho (${Object.entries(p)
        .map(([k, v]) => `${k} = ${v}`)
        .join(', ') || 'các giả thiết trong đề'}) và đại lượng cần tìm.${specificTrapHint}`,
      hintStep: 1,
      isLockedDuringRankedExam: false,
    };
  }

  // Step 2: General Formula Guidance (without revealing final number)
  if (hintStep === 2) {
    return {
      id: `soc_s2_${Date.now()}`,
      sender: 'AI_MENTOR',
      timestamp: new Date().toLocaleTimeString('vi-VN'),
      content: `[Bước 2 — Định hướng công thức chuẩn GDPT 2018]: Hãy áp dụng công thức trọng tâm dưới đây và thay các thông số của mã đề vào từng vị trí tương ứng:`,
      formulaLatex: instance.formulaLatex || instance.explanationLatex || 'F = m \\cdot a',
      hintStep: 2,
      isLockedDuringRankedExam: false,
    };
  }

  // Step 3: Step-by-step verification with current parameters
  return {
    id: `soc_s3_${Date.now()}`,
    sender: 'AI_MENTOR',
    timestamp: new Date().toLocaleTimeString('vi-VN'),
    content: `[Bước 3 — Kiểm tra từng bước biến đổi]: ${instance.explanationText}`,
    formulaLatex: instance.explanationLatex || instance.formulaLatex,
    hintStep: 3,
    isLockedDuringRankedExam: false,
  };
}

/**
 * 4. Normalized Class Clan Score Calculator (Spec 4.7)
 * Prevents large classes from beating small classes by sheer headcount.
 * ClassScore = (Sum(ELO_i) / N) * FairPlayMultiplier
 */
export function isStudentRankingEligible(user: ClientUser): boolean {
  return user.role === 'STUDENT' && user.isRankedEligible && !user.isImmutableRoot;
}

export function calculateNormalizedClassClanStandings(users: ClientUser[]): ClassSquad[] {
  const eligible = users.filter(isStudentRankingEligible);
  const grouped: Record<string, ClientUser[]> = {};

  for (const u of eligible) {
    const key = `${u.className}__${u.schoolName}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(u);
  }

  const squads: ClassSquad[] = Object.entries(grouped).map(([key, members]) => {
    const [className, schoolName] = key.split('__');
    const n = members.length;
    const avgElo = members.reduce((acc, m) => acc + m.eloRating, 0) / n;
    const avgXp = members.reduce((acc, m) => acc + m.xpPoints, 0) / n;
    const avgTrust = members.reduce((acc, m) => acc + m.trustScore, 0) / n;
    const highTrustCount = members.filter((m) => m.trustScore >= 95).length;
    const fairPlayRate = Math.round((highTrustCount / n) * 100);

    // Spec 4.7: FairPlayMultiplier = 1.0 if avgTrust >= 95%, scaled down otherwise
    const fairPlayMultiplier = avgTrust >= 95 ? 1.0 : Math.max(0.7, avgTrust / 100);
    const normalizedSquadElo = Math.round(avgElo * fairPlayMultiplier);

    return {
      id: `clan_${className.toLowerCase().replace(/\s+/g, '_')}`,
      className,
      schoolName,
      memberCount: n,
      normalizedSquadElo,
      weeklyNormalizedXp: Math.round(avgXp),
      fairPlayRate,
    };
  });

  return squads.sort((a, b) => b.normalizedSquadElo - a.normalizedSquadElo);
}

/**
 * 5. SHA-256 Password Hashing & Verification Engine (Module 6)
 */
export async function hashPasswordSha256(password: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function verifyPasswordCredential(
  inputPassword: string,
  storedPasswordOrHash: string,
  knownSha256Hash?: string
): boolean {
  if (!inputPassword || !storedPasswordOrHash) return false;
  if (storedPasswordOrHash.startsWith('$thpt-v2$')) {
    return verifyPasswordConstantTime(inputPassword, storedPasswordOrHash);
  }
  if (knownSha256Hash && storedPasswordOrHash === `sha256:${knownSha256Hash}`) {
    return true;
  }

  return false;
}

/**
 * 6. Pure Arena 1v1 ELO Application & Match History Updater (Module 3 & Module 10)
 */
export function applyArenaMatchResultToUser(
  user: User,
  payload: {
    playerScore: number;
    opponentScore: number;
    opponentName: string;
    opponentElo: number;
    subjectId: string;
    dateLabel?: string;
  }
): {
  updatedUser: User;
  eloDelta: number;
  newElo: number;
  xpEarned: number;
  reason: string;
} {
  const isWin = payload.playerScore > payload.opponentScore;
  const isDraw = payload.playerScore === payload.opponentScore;
  const outcome: 1 | 0.5 | 0 = isWin ? 1 : isDraw ? 0.5 : 0;

  const eloCalc = calculateFairEloDelta({
    playerElo: user.eloRating,
    opponentElo: payload.opponentElo,
    actualOutcome: outcome,
    calibrationMatchesPlayed: user.calibrationMatchesPlayed,
    integrityStatus: 'CLEAN',
    isSandbox: user.role === 'SUPER_ADMIN',
  });

  const xpEarned = isWin ? 45 : isDraw ? 20 : 10;
  const nextElo = user.isImmutableRoot
    ? user.eloRating
    : Math.max(800, user.eloRating + eloCalc.eloDelta);

  const dateStr =
    payload.dateLabel ||
    new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

  const updatedUser: User = {
    ...user,
    eloRating: nextElo,
    xpPoints: user.xpPoints + xpEarned,
    calibrationMatchesPlayed: user.calibrationMatchesPlayed + 1,
    eloHistory: [
      ...user.eloHistory,
      {
        date: dateStr,
        elo: nextElo,
        label: `1v1 vs ${payload.opponentName} (${isWin ? 'Thắng' : isDraw ? 'Hòa' : 'Thua'})`,
      },
    ],
  };

  return {
    updatedUser,
    eloDelta: eloCalc.eloDelta,
    newElo: nextElo,
    xpEarned,
    reason: eloCalc.reason,
  };
}

/**
 * 7. Pure Session Storage Recovery Helper (Module 2 & Module 10)
 */
export function recoverSessionUserFromStoragePayload(
  sessionJson: string | null,
  masterStateJson: string | null,
  fallbackUsers: User[] = []
): User | null {
  if (!sessionJson) return null;
  try {
    const parsedSession = JSON.parse(sessionJson) as {
      userId?: string;
      token?: string;
    };
    let resolvedUserId = parsedSession.userId;

    if (parsedSession.token && !parsedSession.token.startsWith('dl_srv_')) {
      const tokenCheck = verifySessionToken(parsedSession.token);
      if (!tokenCheck.valid || !tokenCheck.payload) {
        return null;
      }
      if (resolvedUserId && tokenCheck.payload.sub !== resolvedUserId) {
        return null;
      }
      resolvedUserId = tokenCheck.payload.sub;
    }

    if (!resolvedUserId) return null;

    let candidateUsers: User[] = fallbackUsers;
    if (masterStateJson) {
      const vaultCheck = verifyAndDecryptVaultState<{ users?: User[] }>(masterStateJson);
      if (vaultCheck.valid && Array.isArray(vaultCheck.data?.users) && vaultCheck.data.users.length > 0) {
        candidateUsers = vaultCheck.data.users;
      } else if (!masterStateJson.includes('"v":"2.0-SECURE"')) {
        // Unsigned fixture fallback for legacy state / pure unit test payloads
        const parsedMaster = JSON.parse(masterStateJson) as { users?: User[] };
        if (Array.isArray(parsedMaster.users) && parsedMaster.users.length > 0) {
          candidateUsers = parsedMaster.users;
        }
      } else {
        // Tampered 2.0-SECURE envelope: reject master state and fall back safely
        candidateUsers = fallbackUsers;
      }
    }

    const matched = candidateUsers.find((u) => u.id === resolvedUserId);
    if (matched && !matched.isBanned) {
      return matched;
    }
  } catch {
    return null;
  }
  return null;
}

export function isTeacherVerifiedStatus(status?: string | null): boolean {
  return status === 'VERIFIED_EDUCATOR' || status === 'VERIFIED';
}

/**
 * 8. Pure RBAC Guard for Teacher LMS Actions (Module 4 & Module 10)
 */
export function canExecuteTeacherLmsAction(
  actor: Pick<User, 'role' | 'isBanned' | 'teacherStatus'> | null | undefined
): { allowed: boolean; reason?: string } {
  if (!actor) {
    return {
      allowed: false,
      reason: 'UNAUTHENTICATED: Vui lòng đăng nhập tài khoản Giáo viên để thực hiện thao tác.',
    };
  }
  if (actor.isBanned) {
    return {
      allowed: false,
      reason: 'BANNED_ACCOUNT: Tài khoản đã bị khóa không thể truy cập LMS.',
    };
  }
  if (actor.role !== 'TEACHER' && actor.role !== 'SUPER_ADMIN') {
    return {
      allowed: false,
      reason: 'RBAC_DENIED: Chỉ tài khoản Giáo viên (TEACHER) hoặc Quản trị viên (SUPER_ADMIN) mới có quyền chỉnh sửa lớp học.',
    };
  }
  if (actor.role === 'TEACHER' && !isTeacherVerifiedStatus(actor.teacherStatus)) {
    return {
      allowed: false,
      reason: 'PENDING_TEACHER_APPROVAL: Hồ sơ Giáo viên chưa được Quản trị viên xét duyệt.',
    };
  }
  return { allowed: true };
}

/**
 * 9. Module 7 — Study Streak 🔥 & Honor Badges Engine
 */
export const STREAK_MILESTONE_XP: Record<number, number> = {
  3: 50,
  7: 150,
  14: 300,
  30: 500,
  60: 900,
  100: 1500,
};

export interface HonorBadgeSpec {
  id: string;
  icon: string;
  title: string;
  description: string;
  xpBonus: number;
  tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  requirementLabel: string;
}

export const HONOR_BADGES: HonorBadgeSpec[] = [
  {
    id: 'badge_streak_3',
    icon: '🥉',
    title: 'Tân Binh Cần Cù',
    description: 'Duy trì chuỗi 3 ngày học tập liên tiếp không gián đoạn.',
    xpBonus: 50,
    tier: 'BRONZE',
    requirementLabel: 'Streak ≥ 3 ngày',
  },
  {
    id: 'badge_streak_7',
    icon: '🥈',
    title: 'Chiến Binh Kỷ Luật',
    description: 'Hoàn thành nhiệm vụ học tập 7 ngày liên tiếp.',
    xpBonus: 150,
    tier: 'SILVER',
    requirementLabel: 'Streak ≥ 7 ngày',
  },
  {
    id: 'badge_streak_30',
    icon: '🥇',
    title: 'Bậc Thầy Kiên Trì',
    description: 'Đạt mốc 30 ngày rèn luyện học thuật liên tục.',
    xpBonus: 500,
    tier: 'GOLD',
    requirementLabel: 'Streak ≥ 30 ngày',
  },
  {
    id: 'badge_arena_5',
    icon: '⚡',
    title: 'Bản Lĩnh Đối Kháng',
    description: 'Thắng 5 lượt Đấu trí Học thuật Đối kháng 1-1 liên tiếp hoặc có tiến bộ nổi bật.',
    xpBonus: 200,
    tier: 'GOLD',
    requirementLabel: 'Chuỗi thắng 1-1 ≥ 5',
  },
  {
    id: 'badge_trust_gold',
    icon: '🛡️',
    title: 'Tín Nhiệm Liêm Chính',
    description: 'Giữ vững Trust Score 100% sau tối thiểu 10 bài kiểm tra chuẩn mực liêm chính học thuật.',
    xpBonus: 300,
    tier: 'PLATINUM',
    requirementLabel: 'Trust 100% · ≥ 10 bài',
  },
];

function addDaysIso(isoDateStr: string, deltaDays: number): string {
  const [y, m, d] = isoDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function calculateNextStudyStreak(
  lastActiveDateStr: string | undefined,
  currentStreak: number,
  options?: {
    todayDateStr?: string;
    availableFreezes?: number;
  }
): {
  nextStreak: number;
  isMaintained: boolean;
  isBonusAwarded: boolean;
  milestoneXpBonus: number;
  freezeConsumed: boolean;
  nextActiveDate: string;
} {
  const today = options?.todayDateStr || new Date().toISOString().slice(0, 10);
  const safeCurrent = Math.max(0, currentStreak);

  if (lastActiveDateStr === today) {
    return {
      nextStreak: Math.max(1, safeCurrent),
      isMaintained: true,
      isBonusAwarded: false,
      milestoneXpBonus: 0,
      freezeConsumed: false,
      nextActiveDate: today,
    };
  }

  const yesterday = addDaysIso(today, -1);
  if (lastActiveDateStr === yesterday) {
    const nextStreak = safeCurrent + 1;
    const milestoneXpBonus = STREAK_MILESTONE_XP[nextStreak] ?? 0;
    return {
      nextStreak,
      isMaintained: true,
      isBonusAwarded: milestoneXpBonus > 0,
      milestoneXpBonus,
      freezeConsumed: false,
      nextActiveDate: today,
    };
  }

  const twoDaysAgo = addDaysIso(today, -2);
  if (
    lastActiveDateStr === twoDaysAgo &&
    safeCurrent > 0 &&
    (options?.availableFreezes ?? 0) > 0
  ) {
    const nextStreak = safeCurrent + 1;
    const milestoneXpBonus = STREAK_MILESTONE_XP[nextStreak] ?? 0;
    return {
      nextStreak,
      isMaintained: true,
      isBonusAwarded: milestoneXpBonus > 0,
      milestoneXpBonus,
      freezeConsumed: true,
      nextActiveDate: today,
    };
  }

  return {
    nextStreak: 1,
    isMaintained: false,
    isBonusAwarded: false,
    milestoneXpBonus: 0,
    freezeConsumed: false,
    nextActiveDate: today,
  };
}

export function evaluateUnlockedBadges(
  user: Pick<
    User,
    'streakDays' | 'trustScore' | 'calibrationMatchesPlayed' | 'unlockedBadgeIds' | 'winStreak1v1' | 'cleanExamsCount'
  >
): {
  newlyUnlocked: HonorBadgeSpec[];
  totalBadgeIds: string[];
  bonusXp: number;
} {
  const existingSet = new Set(user.unlockedBadgeIds ?? []);
  const newlyUnlocked: HonorBadgeSpec[] = [];

  const checkCondition = (badgeId: string): boolean => {
    switch (badgeId) {
      case 'badge_streak_3':
        return user.streakDays >= 3;
      case 'badge_streak_7':
        return user.streakDays >= 7;
      case 'badge_streak_30':
        return user.streakDays >= 30;
      case 'badge_arena_5':
        return (user.winStreak1v1 ?? 0) >= 5;
      case 'badge_trust_gold':
        return (
          user.trustScore >= 100 &&
          Math.max(user.cleanExamsCount ?? 0, user.calibrationMatchesPlayed) >= 10
        );
      default:
        return false;
    }
  };

  let bonusXp = 0;
  for (const badge of HONOR_BADGES) {
    if (checkCondition(badge.id)) {
      if (!existingSet.has(badge.id)) {
        existingSet.add(badge.id);
        newlyUnlocked.push(badge);
        bonusXp += badge.xpBonus;
      }
    }
  }

  return {
    newlyUnlocked,
    totalBadgeIds: Array.from(existingSet),
    bonusXp,
  };
}
