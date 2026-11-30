import test from 'node:test';
import assert from 'node:assert/strict';
import { groupToasts } from './toastHelpers';
import type { ToastMessage } from '../../context/AppContext';

const toast = (id: string, type: ToastMessage['type'] = 'success', message = 'Saved'): ToastMessage => ({
  id, type, title: 'Notice', message,
});

test('groups identical notices, retaining all dismissal IDs and latest representative', () => {
  const result = groupToasts([toast('first'), toast('second')]);
  assert.equal(result.length, 1);
  assert.equal(result[0].toast.id, 'second');
  assert.deepEqual(result[0].ids, ['second', 'first']);
});

test('prioritizes anti-cheat and error alerts without mutating the input', () => {
  const input = [toast('anti', 'anti-cheat-alert'), toast('error', 'error'), toast('warning', 'warning'), toast('newest')];
  assert.deepEqual(groupToasts(input).map((group) => group.toast.id), ['anti', 'error', 'warning', 'newest']);
  assert.equal(input[0].id, 'anti');
});

test('keeps different content and severities separate and newest messages first', () => {
  const result = groupToasts([toast('old'), toast('other', 'success', 'Different'), toast('warning', 'warning')]);
  assert.deepEqual(result.map((group) => group.toast.id), ['warning', 'other', 'old']);
  assert.deepEqual(groupToasts([]), []);
});
