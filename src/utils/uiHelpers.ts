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

/**
 * Builds a compact pagination item sequence with ellipsis for long catalogs.
 */
export function buildPaginationItems(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis'> {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), safeTotal);
  if (safeTotal <= 7) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1);
  }

  const pages = new Set<number>([1, safeTotal, safeCurrent - 1, safeCurrent, safeCurrent + 1]);
  if (safeCurrent <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (safeCurrent >= safeTotal - 2) {
    pages.add(safeTotal - 1);
    pages.add(safeTotal - 2);
    pages.add(safeTotal - 3);
  }

  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= safeTotal)
    .sort((a, b) => a - b);

  const items: Array<number | 'ellipsis'> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      items.push('ellipsis');
    }
    items.push(sorted[i]);
  }
  return items;
}
