import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTeacherClassTags,
  removeTeacherClassTag,
  accumulateQuestionElapsedMs,
  buildPaginationItems,
} from './uiHelpers';

test('parseTeacherClassTags parses comma/semicolon lists and deduplicates case-insensitively', () => {
  assert.deepEqual(parseTeacherClassTags(''), []);
  assert.deepEqual(parseTeacherClassTags('   ,  ;  '), []);
  assert.deepEqual(
    parseTeacherClassTags('THPT-A1,  THPT-A5 ; thpt-a1 , 12A2 '),
    ['THPT-A1', 'THPT-A5', '12A2']
  );
});

test('removeTeacherClassTag removes specified tag cleanly without trailing commas', () => {
  const after = removeTeacherClassTag('THPT-A1, THPT-A5, 12C1', 'thpt-a5');
  assert.equal(after, 'THPT-A1, 12C1');
});

test('accumulateQuestionElapsedMs safely merges elapsed time without mutating input', () => {
  const initial = { q1: 1200 };
  const next = accumulateQuestionElapsedMs(initial, 'q1', 850.6);
  assert.equal(next.q1, 2051);
  assert.equal(initial.q1, 1200);

  const ignored = accumulateQuestionElapsedMs(initial, undefined, 500);
  assert.deepEqual(ignored, initial);
});

test('buildPaginationItems builds compact windowed pages with ellipses', () => {
  assert.deepEqual(buildPaginationItems(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(buildPaginationItems(1, 69), [1, 2, 3, 4, 'ellipsis', 69]);
  assert.deepEqual(buildPaginationItems(10, 69), [1, 'ellipsis', 9, 10, 11, 'ellipsis', 69]);
  assert.deepEqual(buildPaginationItems(69, 69), [1, 'ellipsis', 66, 67, 68, 69]);
});
