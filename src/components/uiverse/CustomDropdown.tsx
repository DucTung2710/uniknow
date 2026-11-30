import React, { useState, useRef, useEffect, useId, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ChevronDown, Check } from 'lucide-react';
import { playMechanicalClick } from '../../utils/soundEffects';
import {
  computeDropdownPosition,
  getNextDropdownOptionIndex,
  type DropdownPosition,
} from './customDropdownHelpers';

export interface CustomDropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface UiverseCustomDropdownProps {
  id?: string;
  ariaLabel: string;
  ariaLabelledBy?: string;
  value: string;
  options: CustomDropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible cream-and-orange custom dropdown replacing native <select> popups.
 */
export const UiverseCustomDropdown: React.FC<UiverseCustomDropdownProps> = ({
  id,
  ariaLabel,
  ariaLabelledBy,
  value,
  options,
  onChange,
  placeholder = 'Chọn...',
  disabled = false,
  className = '',
}) => {
  const reactId = useId();
  const triggerId = id || `uiverse-dropdown-${reactId}`;
  const listboxId = `${triggerId}-listbox`;
  const shouldReduceMotion = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPosition, setMenuPosition] = useState<DropdownPosition>({
    top: 0,
    left: 0,
    width: 220,
    maxHeight: 256,
    placement: 'bottom',
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const updateMenuPosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    setMenuPosition(
      computeDropdownPosition(
        {
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        },
        {
          width: window.innerWidth,
          height: window.innerHeight,
        },
        options.length
      )
    );
  }, [options.length]);

  const openMenu = useCallback(() => {
    if (disabled || options.length === 0) return;
    updateMenuPosition();
    const initialIdx =
      selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : getNextDropdownOptionIndex(options, -1, 'ArrowDown');
    setHighlightedIndex(initialIdx);
    setOpen(true);
  }, [disabled, options, selectedIndex, updateMenuPosition]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const selectOption = useCallback(
    (opt: CustomDropdownOption) => {
      if (opt.disabled) return;
      playMechanicalClick();
      onChange(opt.value);
      closeMenu(true);
    },
    [onChange, closeMenu]
  );

  // Reposition portaled menu on scroll/resize and close when clicking outside.
  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapperRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      } else if (e.key === 'Tab') {
        closeMenu(false);
      }
    };

    const handleViewportChange = () => updateMenuPosition();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, updateMenuPosition, closeMenu]);

  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      setHighlightedIndex((prev) => getNextDropdownOptionIndex(options, prev, e.key));
      return;
    }

    if (e.key === 'Home' || e.key === 'End') {
      if (!open) return;
      e.preventDefault();
      setHighlightedIndex(getNextDropdownOptionIndex(options, highlightedIndex, e.key));
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) {
        playMechanicalClick();
        openMenu();
      } else if (highlightedIndex >= 0 && options[highlightedIndex]) {
        selectOption(options[highlightedIndex]);
      } else {
        closeMenu(true);
      }
    }
  };

  const activeDescendantId =
    open && highlightedIndex >= 0 ? `${listboxId}-opt-${highlightedIndex}` : undefined;

  const menuPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                initial={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.95,
                        y: menuPosition.placement === 'top' ? 4 : -4,
                      }
                }
                animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.95,
                        y: menuPosition.placement === 'top' ? 4 : -4,
                      }
                }
                transition={
                  shouldReduceMotion
                    ? { duration: 0.08 }
                    : { type: 'spring', stiffness: 420, damping: 28, mass: 0.7 }
                }
                style={{
                  position: 'fixed',
                  top: menuPosition.top,
                  left: menuPosition.left,
                  width: menuPosition.width,
                  zIndex: 9999,
                  transformOrigin:
                    menuPosition.placement === 'top' ? 'bottom center' : 'top center',
                }}
                className="rounded-2xl bg-[#FFFDF9] dark:bg-[#1E1E22] border border-orange-100 dark:border-orange-500/25 shadow-xl p-1.5"
              >
                <div
                  id={listboxId}
                  role="listbox"
                  aria-label={ariaLabel}
                  style={{ maxHeight: menuPosition.maxHeight }}
                  className="uiverse-orange-scrollbar overflow-y-auto space-y-0.5 pr-0.5 outline-none"
                >
                  {options.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = idx === highlightedIndex;
                    return (
                      <button
                        key={opt.value}
                        ref={(el) => {
                          optionRefs.current[idx] = el;
                        }}
                        id={`${listboxId}-opt-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onMouseEnter={() => {
                          if (!opt.disabled) setHighlightedIndex(idx);
                        }}
                        onClick={() => selectOption(opt)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs text-left transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          isSelected
                            ? 'bg-orange-100/80 dark:bg-orange-500/25 text-orange-600 dark:text-orange-300 font-bold'
                            : isHighlighted
                            ? 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 font-semibold translate-x-[2px]'
                            : 'text-[#1C1917] dark:text-[#F4F4F5] font-medium hover:bg-orange-50 dark:hover:bg-orange-500/15 hover:text-orange-700 dark:hover:text-orange-300 hover:translate-x-[2px]'
                        }`}
                      >
                        <span className="min-w-0 flex items-center gap-2.5 flex-1">
                          {opt.icon && (
                            <span
                              className={`shrink-0 flex items-center justify-center ${
                                isSelected
                                  ? 'text-orange-600 dark:text-orange-300'
                                  : isHighlighted
                                  ? 'text-orange-600 dark:text-orange-300'
                                  : 'text-[#EA580C]/80 dark:text-[#FB923C]/85'
                              }`}
                            >
                              {opt.icon}
                            </span>
                          )}
                          <span className="truncate">{opt.label}</span>
                        </span>
                        {isSelected && (
                          <Check className="w-4 h-4 shrink-0 text-orange-600 dark:text-orange-300" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div ref={wrapperRef} className={`relative w-full min-w-0 ${className}`}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        disabled={disabled}
        onClick={() => {
          playMechanicalClick();
          if (open) {
            closeMenu(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`uiverse-dropdown-trigger w-full min-w-0 flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF9] dark:bg-[#202024] border px-3.5 py-2.5 text-left text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-all duration-150 cursor-pointer outline-none focus:outline-none focus-visible:outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
          open
            ? 'border-[#F97316] dark:border-[#FB923C] ring-2 ring-orange-500/20 shadow-xs'
            : 'border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#FDBA74] dark:hover:border-orange-500/50 focus-visible:border-[#F97316] focus-visible:ring-2 focus-visible:ring-orange-500/20'
        }`}
      >
        <span className="min-w-0 flex items-center gap-2 flex-1">
          {selectedOption?.icon && (
            <span className="shrink-0 flex items-center justify-center text-[#EA580C] dark:text-[#FB923C]">
              {selectedOption.icon}
            </span>
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            open
              ? 'rotate-180 text-[#EA580C] dark:text-[#FB923C]'
              : 'text-[#78716C] dark:text-[#A1A1AA]'
          }`}
        />
      </button>
      {menuPortal}
    </div>
  );
};
