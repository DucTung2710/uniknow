import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

// Source contract complements the browser check without introducing a DOM dependency.
test('shared mascot renders custom Fox Scholar SVG character and preserves keyboard and badge APIs', () => {
  const source = fs.readFileSync(new URL('./KienMascot.tsx', import.meta.url), 'utf8');
  assert.ok(source.includes('FoxScholarSvg'));
  assert.ok(source.includes('Linh vật Cáo Cam Học Giả UniKnow'));
  assert.match(source, /<button[\s\S]*?onClick=\{nextExpression\}/);
  assert.match(source, /onExpressionChange\?\.\(next\)/);
  assert.match(source, /export const AchievementBadgeSvg/);
});
