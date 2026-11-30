import type { ToastMessage } from '../../context/AppContext';

export interface ToastGroup {
  toast: ToastMessage;
  ids: string[];
}

const priority = { 'anti-cheat-alert': 3, error: 2, warning: 1, success: 0 };

/** Keep critical messages visible and dismiss identical notifications together. */
export function groupToasts(toasts: ToastMessage[]): ToastGroup[] {
  const groups = new Map<string, ToastGroup>();
  for (const toast of [...toasts].reverse()) {
    const key = JSON.stringify([toast.type, toast.title, toast.message]);
    const group = groups.get(key);
    if (group) group.ids.push(toast.id);
    else groups.set(key, { toast, ids: [toast.id] });
  }
  return [...groups.values()].sort((a, b) => priority[b.toast.type] - priority[a.toast.type]);
}
