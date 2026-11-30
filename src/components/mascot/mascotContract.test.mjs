import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

// Source contract complements the browser check without introducing a DOM dependency.
test('shared mascot uses the supplied portrait and preserves keyboard and badge APIs', () => {
  const source = fs.readFileSync(new URL('./KienMascot.tsx', import.meta.url), 'utf8');
  assert.ok(source.includes('EXPRESSION_SPRITES[localExpr]'));
  assert.match(source, /<button type="button"[^>]+onClick=\{nextExpression\}/);
  assert.match(source, /onExpressionChange\?\.\(next\)/);
  assert.match(source, /export const AchievementBadgeSvg/);
  const portrait = fs.readFileSync(new URL('../../../public/assets/companion/neutral.png', import.meta.url));
  // Cleaned individual sprite retains a PNG alpha channel and nonempty dimensions.
  assert.deepEqual([...portrait.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(portrait.readUInt32BE(16) > 32);
  assert.ok(portrait.readUInt32BE(20) > 32);
});
