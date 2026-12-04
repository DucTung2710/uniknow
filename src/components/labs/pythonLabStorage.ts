import { PYTHON_LAB_EXERCISES } from './pythonLabExercises';

export interface PythonLabProgress {
  version: 1;
  selected: string;
  mode: 'guided' | 'free';
  drafts: Record<string, { code: string; stdin: string }>;
  completed: string[];
}
export const pythonLabStorageKey = (userId: string) => `uniknow:python-lab:v1:${userId}`;
export function readPythonLabProgress(raw: string | null): PythonLabProgress {
  const empty: PythonLabProgress = { version: 1, selected: 'py-01', mode: 'guided', drafts: {}, completed: [] };
  try {
    if (!raw || raw.length > 1600000) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1) return empty;
    const ids = new Set(PYTHON_LAB_EXERCISES.map((item) => item.id));
    const drafts: PythonLabProgress['drafts'] = {};
    for (const [id, value] of Object.entries(parsed.drafts || {})) {
      if ((!ids.has(id) && id !== 'free') || !value || typeof value !== 'object') continue;
      const draft = value as { code?: unknown; stdin?: unknown };
      if (typeof draft.code === 'string' && typeof draft.stdin === 'string') {
        drafts[id] = { code: draft.code.slice(0, 32000), stdin: draft.stdin.slice(0, 16000) };
      }
    }
    return { version: 1, selected: ids.has(parsed.selected) ? parsed.selected : empty.selected, mode: parsed.mode === 'free' ? 'free' : 'guided', drafts, completed: Array.isArray(parsed.completed) ? [...new Set<string>(parsed.completed.filter((id: unknown) => typeof id === 'string' && ids.has(id)))] : [] };
  } catch { return empty; }
}
