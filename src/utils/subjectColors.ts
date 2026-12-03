export interface SubjectThemeStyle {
  accentHex: string;
  badgeClass: string;
  barClass: string;
  cardBorderHoverClass: string;
  symbolText: string;
}

const SUBJECT_STYLES: Record<string, SubjectThemeStyle> = {
  math: {
    accentHex: '#EA580C',
    badgeClass: 'bg-[#FFEDD5] text-[#C2410C] border-[#FED7AA] dark:bg-[#F97316]/15 dark:text-[#FB923C] dark:border-[#F97316]/35',
    barClass: 'bg-[#EA580C] dark:bg-[#FB923C]',
    cardBorderHoverClass: 'hover:border-[#FB923C]/70',
    symbolText: 'ƒ',
  },
  phys: {
    accentHex: '#4F46E5',
    badgeClass: 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE] dark:bg-[#4F46E5]/15 dark:text-[#A5B4FC] dark:border-[#6366F1]/35',
    barClass: 'bg-[#4F46E5] dark:bg-[#818CF8]',
    cardBorderHoverClass: 'hover:border-[#818CF8]/70',
    symbolText: '↗',
  },
  chem: {
    accentHex: '#0D9488',
    badgeClass: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4] dark:bg-[#0D9488]/15 dark:text-[#5EEAD4] dark:border-[#14B8A6]/35',
    barClass: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
    cardBorderHoverClass: 'hover:border-[#2DD4BF]/70',
    symbolText: 'H₂',
  },
  bio: {
    accentHex: '#059669',
    badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] dark:bg-[#059669]/15 dark:text-[#6EE7B7] dark:border-[#10B981]/35',
    barClass: 'bg-[#059669] dark:bg-[#34D399]',
    cardBorderHoverClass: 'hover:border-[#34D399]/70',
    symbolText: '✳',
  },
  cs: {
    accentHex: '#0284C7',
    badgeClass: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD] dark:bg-[#0284C7]/15 dark:text-[#7DD3FC] dark:border-[#0EA5E9]/35',
    barClass: 'bg-[#0284C7] dark:bg-[#38BDF8]',
    cardBorderHoverClass: 'hover:border-[#38BDF8]/70',
    symbolText: '</>',
  },
  lit: {
    accentHex: '#B45309',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] dark:bg-[#D97706]/15 dark:text-[#FCD34D] dark:border-[#F59E0B]/35',
    barClass: 'bg-[#D97706] dark:bg-[#FBBF24]',
    cardBorderHoverClass: 'hover:border-[#FBBF24]/70',
    symbolText: '“',
  },
  eng: {
    accentHex: '#E11D48',
    badgeClass: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3] dark:bg-[#E11D48]/15 dark:text-[#FDA4AF] dark:border-[#F43F5E]/35',
    barClass: 'bg-[#E11D48] dark:bg-[#FB7185]',
    cardBorderHoverClass: 'hover:border-[#FB7185]/70',
    symbolText: 'Aa',
  },
  hist: {
    accentHex: '#9333EA',
    badgeClass: 'bg-[#FAF5FF] text-[#7E22CE] border-[#E9D5FF] dark:bg-[#9333EA]/15 dark:text-[#D8B4FE] dark:border-[#A855F7]/35',
    barClass: 'bg-[#9333EA] dark:bg-[#C084FC]',
    cardBorderHoverClass: 'hover:border-[#C084FC]/70',
    symbolText: '◎',
  },
};

export function getSubjectTheme(subjectIdOrBaseCode?: string): SubjectThemeStyle {
  const normalized = (subjectIdOrBaseCode || 'math').replace(/\d+$/, '').toLowerCase();
  return SUBJECT_STYLES[normalized] ?? SUBJECT_STYLES.math;
}
