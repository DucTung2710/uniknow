/**
 * Pure UI & Form Helpers for Deep Learning THPT
 */

/**
 * Parses comma or semicolon separated classroom labels entered by teachers,
 * trims whitespace, removes empties, and deduplicates case-insensitively.
 */
export function parseTeacherClassTags(rawInput: string): string[] {
  if (!rawInput || !rawInput.trim()) return [];
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const part of rawInput.split(/[,;]+/)) {
    const cleaned = part.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(cleaned);
  }
  return tags;
}

/**
 * Removes a single class tag from a comma-separated class input string.
 */
export function removeTeacherClassTag(rawInput: string, tagToRemove: string): string {
  const target = tagToRemove.trim().toLowerCase();
  return parseTeacherClassTags(rawInput)
    .filter((tag) => tag.toLowerCase() !== target)
    .join(', ');
}

/**
 * Safely merges elapsed milliseconds for the active question when auto-submitting
 * or navigating via keyboard/buttons.
 */
export function accumulateQuestionElapsedMs(
  existingMap: Record<string, number>,
  questionInstanceId: string | undefined,
  elapsedMs: number
): Record<string, number> {
  if (!questionInstanceId) return existingMap;
  const safeDelta = Number.isFinite(elapsedMs) && elapsedMs > 0 ? Math.round(elapsedMs) : 0;
  return {
    ...existingMap,
    [questionInstanceId]: (existingMap[questionInstanceId] || 0) + safeDelta,
  };
}
