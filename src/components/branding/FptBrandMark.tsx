import React from 'react';

interface FptSchoolLogoProps {
  className?: string;
}

export const FptSchoolLogo: React.FC<FptSchoolLogoProps> = ({
  className = 'h-6 w-auto',
}) => (
  <img
    src="/assets/aistudio/fpt-school_0b0beca2.png"
    alt="Trường Phổ Thông FPT"
    className={`${className} object-contain rounded-lg px-1 py-0.5 bg-transparent dark:bg-white/95 dark:px-1.5 shrink-0 transition-colors`}
  />
);

interface FptBrandBadgeProps {
  label?: string;
  compact?: boolean;
  className?: string;
}

export const FptBrandBadge: React.FC<FptBrandBadgeProps> = ({
  label = 'FPT SCHOOL · FSCHOOL',
  compact = false,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-2 rounded-xl sm:rounded-full bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/40 ${
      compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1 text-[10.5px] sm:text-[11px]'
    } font-mono font-extrabold text-[#C2410C] dark:text-[#FDBA74] max-w-full ${className}`}
  >
    <FptSchoolLogo className={compact ? 'h-4 w-auto' : 'h-4 sm:h-5 w-auto'} />
    <span className="w-px h-3.5 bg-[#FDBA74] dark:bg-[#F97316]/50 shrink-0" />
    <span className="truncate">{label}</span>
  </span>
);
