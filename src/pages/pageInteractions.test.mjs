import fs from 'node:fs';
import assert from 'node:assert/strict';
const source = fs.readFileSync(new URL('./SubjectLearning.tsx', import.meta.url), 'utf8');
const keyBody = source.split('    const handleKeyDown = (e: KeyboardEvent) => {')[1].split('\n    };')[0].replace('e.target as HTMLElement | null', 'e.target');
let dialog = false;
const flips = [], ratings = [];
const handle = new Function('e', 'document', 'activeCardId', 'setFlippedCardMap', 'rateFlashcardSm2', 'subjectFlashcards', 'setSelectedCardId', keyBody);
function key(overrides = {}) {
  const event = { code: 'Space', key: ' ', target: { tagName: 'DIV' }, preventDefault() { this.prevented = true; }, ...overrides };
  handle(event, { querySelector: () => dialog }, 'card1', (value) => flips.push(value), (...args) => ratings.push(args), [{ id: 'card1' }], () => {});
  return event;
}
assert.equal(key().prevented, true);
assert.equal(flips.length, 1);
dialog = true;
assert.equal(key().prevented, undefined);
assert.equal(key({ key: '1' }).prevented, undefined);
assert.equal(flips.length, 1);
assert.equal(ratings.length, 0);
dialog = false;
for (const options of [{ repeat: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { defaultPrevented: true }, { target: { tagName: 'BUTTON' } }, { target: { tagName: 'INPUT' } }, { target: { isContentEditable: true } }]) assert.equal(key(options).prevented, undefined);
key({ key: '1', code: 'Digit1' });
assert.deepEqual(ratings, [['card1', 1]]);
const copyBody = source.split('onClick={async () => {')[1].split('\n                          }}')[0];
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const copy = new AsyncFunction('navigator', 'f', 'addToast', copyBody);
for (const [navigator, expected] of [[{}, 'warning'], [{ clipboard: { writeText: async () => { throw Error('denied'); } } }, 'warning'], [{ clipboard: { writeText: async (value) => assert.equal(value, 'x^2') } }, 'success']]) {
  const toasts = [];
  await copy(navigator, { latex: 'x^2', title: 'Square' }, (...args) => toasts.push(args));
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0][0], expected);
}
assert.ok(fs.readFileSync(new URL('./FeedbackHub.tsx', import.meta.url), 'utf8').includes(": '—';"));
console.log('PASS: modal shortcut isolation; interactive input preservation; repeat/modifier guards; clipboard unavailable/rejected/success states; truthful empty feedback rating');
