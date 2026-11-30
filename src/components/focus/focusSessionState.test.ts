import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSession, parseSession, remainingTime, startSession, pauseSession, resetSession, exportSession } from './focusSessionState';

test('validates saved state and handles corrupt or untrusted storage', () => {
  assert.equal(parseSession('{broken'), null);
  assert.equal(parseSession(JSON.stringify({ ...freshSession(), durationMinutes: 99 })), null);
  assert.equal(parseSession(JSON.stringify({ ...freshSession(), endsAt: 'tomorrow' })), null);
  assert.equal(parseSession(JSON.stringify({ ...freshSession(), notes: 'x'.repeat(20001) })), null);
  const state = { ...freshSession(), notes: 'Remember the sign', goal: 'Finish algebra' };
  assert.deepEqual(parseSession(JSON.stringify(state)), state);
});

test('uses wallclock elapsed time and resumes an expired session at zero', () => {
  const running = startSession(freshSession(15), 1000);
  assert.equal(remainingTime(running, 61000), 14 * 60 * 1000);
  assert.equal(remainingTime(running, 10000000), 0);
  assert.equal(remainingTime(running, -1000), 15 * 60 * 1000);
  assert.equal(remainingTime(parseSession(JSON.stringify(running))!, 61000), 14 * 60 * 1000);
});

test('pause/resume preserves remaining time and reset preserves goal and notes', () => {
  const state = { ...freshSession(), goal: 'One chapter', notes: 'Keep these notes' };
  const paused = pauseSession(startSession(state, 1000), 61000);
  assert.equal(paused.endsAt, null);
  assert.equal(paused.remainingMs, 24 * 60 * 1000);
  assert.equal(remainingTime(startSession(paused, 100000), 160000), 23 * 60 * 1000);
  const reset = resetSession(paused, 15);
  assert.equal(reset.notes, state.notes);
  assert.equal(reset.goal, state.goal);
  assert.equal(reset.remainingMs, 900000);
  assert.match(exportSession(reset), /Keep these notes/);
});
