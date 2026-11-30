export interface FocusSessionState {
  version: 1;
  durationMinutes: 15 | 25;
  remainingMs: number;
  endsAt: number | null;
  goal: string;
  notes: string;
}

export function freshSession(durationMinutes: 15 | 25 = 25): FocusSessionState {
  return { version: 1, durationMinutes, remainingMs: durationMinutes * 60000, endsAt: null, goal: '', notes: '' };
}

export function parseSession(raw: string | null): FocusSessionState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== 1 || ![15, 25].includes(value.durationMinutes) ||
      typeof value.remainingMs !== 'number' || !Number.isFinite(value.remainingMs) || value.remainingMs < 0 || value.remainingMs > value.durationMinutes * 60000 ||
      (value.endsAt !== null && (typeof value.endsAt !== 'number' || !Number.isSafeInteger(value.endsAt) || value.endsAt < 0)) ||
      typeof value.goal !== 'string' || value.goal.length > 200 || typeof value.notes !== 'string' || value.notes.length > 20000) return null;
    return { version: 1, durationMinutes: value.durationMinutes, remainingMs: value.remainingMs, endsAt: value.endsAt, goal: value.goal, notes: value.notes };
  } catch { return null; }
}

export function remainingTime(state: FocusSessionState, now: number): number {
  return state.endsAt === null ? state.remainingMs : Math.max(0, Math.min(state.remainingMs, state.endsAt - now));
}

export function startSession(state: FocusSessionState, now: number): FocusSessionState {
  const remainingMs = remainingTime(state, now) || state.durationMinutes * 60000;
  return { ...state, remainingMs, endsAt: now + remainingMs };
}

export function pauseSession(state: FocusSessionState, now: number): FocusSessionState {
  return { ...state, remainingMs: remainingTime(state, now), endsAt: null };
}

export function resetSession(state: FocusSessionState, durationMinutes = state.durationMinutes): FocusSessionState {
  return { ...state, durationMinutes, remainingMs: durationMinutes * 60000, endsAt: null };
}

export function exportSession(state: FocusSessionState): string {
  return `PHIÊN TẬP TRUNG · ${state.durationMinutes} PHÚT\n\nMục tiêu: ${state.goal || 'Chưa đặt mục tiêu'}\n\nGHI CHÚ\n${state.notes || '(Chưa có ghi chú)'}\n`;
}
