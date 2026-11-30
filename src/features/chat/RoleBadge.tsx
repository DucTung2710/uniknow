import React from 'react';
import { GraduationCap, ShieldCheck, BookOpen } from 'lucide-react';
import type { ChatRole } from './types';

interface RoleBadgeProps {
  role: ChatRole;
  compact?: boolean;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ role, compact = false }) => {
  if (role === 'teacher') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-bold border shrink-0 ${
          compact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2 py-0.5 text-[10.5px]'
        } bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/35`}
      >
        <GraduationCap className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
        <span>Giáo viên</span>
      </span>
    );
  }

  if (role === 'admin') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-bold border shrink-0 ${
          compact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2 py-0.5 text-[10.5px]'
        } bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35`}
      >
        <ShieldCheck className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
        <span>Quản trị</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold border shrink-0 ${
        compact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2 py-0.5 text-[10.5px]'
      } bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35`}
    >
      <BookOpen className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      <span>Học sinh</span>
    </span>
  );
};
