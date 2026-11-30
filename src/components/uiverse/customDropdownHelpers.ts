export interface DropdownOptionLike {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface DropdownRect {
  top: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

export interface DropdownViewport {
  width: number;
  height: number;
}

export interface DropdownPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

const MENU_GAP_PX = 8;
const VIEWPORT_PADDING_PX = 12;
const DEFAULT_MENU_MAX_HEIGHT_PX = 256;
const ESTIMATED_ROW_HEIGHT_PX = 42;
const MENU_CHROME_PX = 16;

/** Compute viewport-clamped floating menu coordinates with bottom/top auto-flip. */
export function computeDropdownPosition(
  triggerRect: DropdownRect,
  viewport: DropdownViewport,
  optionCount: number
): DropdownPosition {
  const safeWidth = Math.min(
    Math.max(triggerRect.width, 180),
    Math.max(180, viewport.width - VIEWPORT_PADDING_PX * 2)
  );
  const left = Math.min(
    Math.max(VIEWPORT_PADDING_PX, triggerRect.left),
    Math.max(VIEWPORT_PADDING_PX, viewport.width - safeWidth - VIEWPORT_PADDING_PX)
  );

  const estimatedMenuHeight = Math.min(
    DEFAULT_MENU_MAX_HEIGHT_PX,
    Math.max(1, optionCount) * ESTIMATED_ROW_HEIGHT_PX + MENU_CHROME_PX
  );
  const spaceBelow = Math.max(0, viewport.height - triggerRect.bottom - MENU_GAP_PX - VIEWPORT_PADDING_PX);
  const spaceAbove = Math.max(0, triggerRect.top - MENU_GAP_PX - VIEWPORT_PADDING_PX);

  const shouldFlipTop =
    spaceBelow < Math.min(estimatedMenuHeight, 200) && spaceAbove > spaceBelow;

  if (shouldFlipTop) {
    const maxHeight = Math.min(DEFAULT_MENU_MAX_HEIGHT_PX, Math.max(120, spaceAbove));
    const renderedHeight = Math.min(estimatedMenuHeight, maxHeight);
    return {
      top: Math.max(VIEWPORT_PADDING_PX, triggerRect.top - MENU_GAP_PX - renderedHeight),
      left,
      width: safeWidth,
      maxHeight,
      placement: 'top',
    };
  }

  return {
    top: triggerRect.bottom + MENU_GAP_PX,
    left,
    width: safeWidth,
    maxHeight: Math.min(DEFAULT_MENU_MAX_HEIGHT_PX, Math.max(120, spaceBelow)),
    placement: 'bottom',
  };
}

/** Resolve next enabled option index for ArrowUp, ArrowDown, Home, and End navigation. */
export function getNextDropdownOptionIndex(
  options: readonly DropdownOptionLike[],
  currentIndex: number,
  key: string
): number {
  if (options.length === 0) return -1;

  const findFirstEnabled = () => options.findIndex((o) => !o.disabled);
  const findLastEnabled = () => {
    for (let i = options.length - 1; i >= 0; i--) {
      if (!options[i].disabled) return i;
    }
    return -1;
  };

  if (key === 'Home') return findFirstEnabled();
  if (key === 'End') return findLastEnabled();

  const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
  if (step === 0) return currentIndex;

  let idx = currentIndex;
  for (let count = 0; count < options.length; count++) {
    idx =
      idx < 0
        ? step > 0
          ? 0
          : options.length - 1
        : (idx + step + options.length) % options.length;
    if (!options[idx].disabled) return idx;
  }

  return -1;
}
