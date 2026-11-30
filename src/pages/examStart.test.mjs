import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const esbuild = require('esbuild');
const source = fs.readFileSync(new URL('./ExamRoom.tsx', import.meta.url), 'utf8');
const block = source.split('    if (!serverSessionId) {')[1].split('\n    serverSessionIdRef.current')[0];
const code = esbuild.transformSync('function start() { if (!serverSessionId) {' + block + '\nactivated = true; }', { loader: 'ts' }).code;
let activated = false;
const calls = [];
const invoke = new Function('serverSessionId', 'generateNoctoriumIsomorphicPacket', 'sealExamPacketAnswers', 'addToast', 'actor', 'req', 'questions', 'let activated = false;' + code + '\nstart(); return activated;');
// A rejected generator must resolve without leaking a rejection or entering active exam state.
assert.equal(invoke(null, () => { throw Error('Incomplete packet'); }, (value) => value, (...args) => calls.push(args), { id: 'guest' }, {}, []), false);
assert.equal(calls.length, 1);
assert.equal(calls[0][0], 'warning');
assert.match(calls[0][2], /chưa đủ/);
console.log('PASS: unavailable packet returns safely and warns before exam activation.');

