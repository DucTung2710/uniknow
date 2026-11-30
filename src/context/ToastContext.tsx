import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { playSuccessChime, playWarningBuzzer } from '../utils/soundEffects';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'anti-cheat-alert';
  title: string;
  message: string;
}

export interface ToastActionsContextValue {
  addToast: (type: ToastMessage['type'], title: string, message: string) => void;
  removeToast: (id: string) => void;
}

export interface ToastContextValue extends ToastActionsContextValue {
  toasts: ToastMessage[];
}

const ToastContext = createContext<ToastContextValue | null>(null);
const ToastActionsContext = createContext<ToastActionsContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, message: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      if (type === 'success') playSuccessChime();
      if (type === 'anti-cheat-alert' || type === 'error') playWarningBuzzer();
      setTimeout(() => {
        removeToast(id);
      }, 4500);
    },
    [removeToast]
  );

  // Split actions from toast list state so callers that only emit toasts do not re-render on toast updates.
  const actionsValue = useMemo<ToastActionsContextValue>(
    () => ({ addToast, removeToast }),
    [addToast, removeToast]
  );

  const stateValue = useMemo<ToastContextValue>(
    () => ({ toasts, addToast, removeToast }),
    [toasts, addToast, removeToast]
  );

  return (
    <ToastActionsContext.Provider value={actionsValue}>
      <ToastContext.Provider value={stateValue}>{children}</ToastContext.Provider>
    </ToastActionsContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

export function useToastActions(): ToastActionsContextValue {
  const ctx = useContext(ToastActionsContext);
  if (!ctx) throw new Error('useToastActions must be used inside ToastProvider');
  return ctx;
}
