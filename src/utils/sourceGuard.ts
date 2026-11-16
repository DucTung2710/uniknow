/**
 * ============================================================================
 * DEEP LEARNING THPT — RUNTIME SOURCE GUARD & EXAM ANTI-INSPECT SHIELD
 * ============================================================================
 */

export interface SourceGuardOptions {
  strictGlobal?: boolean;
  onBlockedEvent?: (action: string) => void;
}

let activeCleanup: (() => void) | null = null;
let consoleWarningEmitted = false;

export function emitSelfXssConsoleWarning(): void {
  if (consoleWarningEmitted || typeof console === 'undefined') return;
  consoleWarningEmitted = true;
  try {
    console.log(
      '%c⛔ DỪNG LẠI! CẢNH BÁO BẢO MẬT SELF-XSS',
      'color: #E11D48; font-size: 24px; font-weight: 800; text-shadow: 0 1px 0 #FFF;'
    );
    console.log(
      '%cKhông dán bất kỳ đoạn mã JavaScript lạ nào vào Console này. Kẻ xấu có thể đánh cắp phiên đăng nhập hoặc làm sai lệch nhật ký bài thi Deep Learning THPT của bạn.',
      'color: #1C1917; background: #FFF7ED; padding: 8px 12px; border-radius: 6px; font-size: 13px; font-weight: 600;'
    );
  } catch {
    // Ignore console restrictions
  }
}

export function installSourceGuard(options: SourceGuardOptions = {}): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  // Tear down previous listener cleanly before reinstalling
  if (activeCleanup) {
    activeCleanup();
  }

  emitSelfXssConsoleWarning();

  const handleContextMenu = (e: MouseEvent) => {
    // Allow normal right-click inside explicit code editors/inputs when not strictly locked
    const target = e.target as HTMLElement | null;
    if (!options.strictGlobal && target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) {
      return;
    }
    e.preventDefault();
    options.onBlockedEvent?.('CONTEXT_MENU_BLOCKED');
  };

  const handleDragStart = (e: DragEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === 'IMG') {
      e.preventDefault();
      options.onBlockedEvent?.('IMAGE_DRAG_BLOCKED');
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toUpperCase();
    const isF12 = key === 'F12';
    const isDevToolsCombo =
      (e.ctrlKey || e.metaKey) &&
      e.shiftKey &&
      (key === 'I' || key === 'J' || key === 'C');
    const isViewSourceOrSave =
      (e.ctrlKey || e.metaKey) && !e.shiftKey && (key === 'U' || key === 'S');

    if (isF12 || isDevToolsCombo || isViewSourceOrSave) {
      e.preventDefault();
      options.onBlockedEvent?.(isF12 ? 'F12_BLOCKED' : `SHORTCUT_${key}_BLOCKED`);
    }
  };

  document.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('dragstart', handleDragStart);
  window.addEventListener('keydown', handleKeyDown, { capture: true });

  const cleanup = () => {
    document.removeEventListener('contextmenu', handleContextMenu);
    document.removeEventListener('dragstart', handleDragStart);
    window.removeEventListener('keydown', handleKeyDown, { capture: true });
    if (activeCleanup === cleanup) {
      activeCleanup = null;
    }
  };

  activeCleanup = cleanup;
  return cleanup;
}

export function removeSourceGuard(): void {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}
