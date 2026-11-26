import React from 'react';

interface QuickDemoLoginPillsProps {
  onSelectCredentials: (username: string, password: string) => void;
  compact?: boolean;
}

const DEMO_ACCOUNTS = [
  {
    id: 'student',
    label: '🎓 Học sinh (hocsinh_thpt)',
    shortLabel: '🎓 Học sinh',
    username: 'hocsinh_thpt',
    pass: 'Hocsinh123!',
    toneClass:
      'bg-[#EFF6FF] dark:bg-blue-950/60 border-[#BFDBFE] dark:border-blue-800 text-[#1D4ED8] dark:text-blue-300 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/70',
  },
  {
    id: 'teacher',
    label: '👩‍🏫 Giáo viên (thayhung_fpt)',
    shortLabel: '👩‍🏫 Giáo viên',
    username: 'thayhung_fpt',
    pass: 'Giaovien123!',
    toneClass:
      'bg-[#ECFDF5] dark:bg-emerald-950/60 border-[#A7F3D0] dark:border-emerald-800 text-[#047857] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-900/70',
  },
  {
    id: 'admin',
    label: '🛡️ Admin (fpt_admin)',
    shortLabel: '🛡️ Admin',
    username: 'fpt_admin',
    pass: 'fptttttttttt1',
    toneClass:
      'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#FED7AA] dark:border-orange-800 text-[#C2410C] dark:text-orange-300 hover:bg-[#FFEDD5] dark:hover:bg-orange-900/70',
  },
];

export const QuickDemoLoginPills: React.FC<QuickDemoLoginPillsProps> = ({
  onSelectCredentials,
  compact = false,
}) => {
  return (
    <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-2">
      <div className="text-[11px] font-mono font-bold text-[#78716C] dark:text-[#A1A1AA] uppercase tracking-wider">
        ⚡ Điền nhanh tài khoản Demo (1-Click)
      </div>
      <div className="flex flex-wrap gap-2">
        {DEMO_ACCOUNTS.map((acc) => (
          <button
            key={acc.id}
            type="button"
            data-testid={`demo-pill-${acc.id}`}
            onClick={() => onSelectCredentials(acc.username, acc.pass)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${acc.toneClass}`}
          >
            {compact ? acc.shortLabel : acc.label}
          </button>
        ))}
      </div>
    </div>
  );
};
