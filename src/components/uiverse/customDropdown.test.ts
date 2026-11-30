import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  computeDropdownPosition,
  getNextDropdownOptionIndex,
} from './customDropdownHelpers.ts';

test('computeDropdownPosition opens below when viewport has space and clamps left edge', () => {
  const pos = computeDropdownPosition(
    { top: 140, bottom: 184, left: 4, width: 220, height: 44 },
    { width: 1280, height: 800 },
    8
  );
  assert.equal(pos.placement, 'bottom');
  assert.equal(pos.top, 192);
  assert.equal(pos.left, 12);
  assert.equal(pos.width, 220);
  assert.ok(pos.maxHeight >= 120 && pos.maxHeight <= 256);
});

test('computeDropdownPosition flips above trigger when near bottom of viewport', () => {
  const pos = computeDropdownPosition(
    { top: 680, bottom: 724, left: 900, width: 240, height: 44 },
    { width: 1280, height: 760 },
    8
  );
  assert.equal(pos.placement, 'top');
  assert.ok(pos.top < 680);
});

test('getNextDropdownOptionIndex wraps cleanly and skips disabled options', () => {
  const options = [
    { value: 'math10', label: 'Toán 10' },
    { value: 'phys10', label: 'Vật Lí 10', disabled: true },
    { value: 'chem10', label: 'Hóa Học 10' },
  ];

  assert.equal(getNextDropdownOptionIndex(options, 0, 'ArrowDown'), 2);
  assert.equal(getNextDropdownOptionIndex(options, 2, 'ArrowDown'), 0);
  assert.equal(getNextDropdownOptionIndex(options, 0, 'ArrowUp'), 2);
  assert.equal(getNextDropdownOptionIndex(options, -1, 'End'), 2);
  assert.equal(getNextDropdownOptionIndex(options, 2, 'Home'), 0);
});

test('CustomDropdown avoids double focus border and uses cream-orange styling', () => {
  const componentSource = fs.readFileSync(
    new URL('./CustomDropdown.tsx', import.meta.url),
    'utf8'
  );
  const teacherCss = fs.readFileSync(
    new URL('../../pages/teacher.css', import.meta.url),
    'utf8'
  );
  assert.ok(componentSource.includes('rounded-2xl'));
  assert.ok(componentSource.includes('ring-2 ring-orange-500/20'));
  assert.ok(componentSource.includes('bg-orange-100/80'));
  assert.ok(componentSource.includes('rotate-180'));
  assert.ok(teacherCss.includes('.teacher-workspace button.uiverse-dropdown-trigger:focus-visible'));
});
