import React, { useState, useRef, useEffect, useId } from 'react';
import { playMechanicalClick } from '../../utils/soundEffects';
import { MathFormula, RichMathText } from './MathFormula';
export { UiverseEmptyState, type UiverseEmptyStateProps } from './EmptyState';
export {
  UiverseSocraticChatDrawer,
  type SocraticChatDrawerProps,
} from './SocraticChatDrawer';
export { UiverseActivityHeatmap } from './ActivityHeatmap';
export { UiverseFormulaSheetDrawer } from './FormulaSheetDrawer';
export {
  UiverseCustomDropdown,
  type UiverseCustomDropdownProps,
  type CustomDropdownOption,
} from './CustomDropdown';
import {
  calculateSm2SrsMetadata,
  evaluatePythonCodeSubmission,
  getSm2ReviewBaseline,
  getUtcDateKey,
  inspectPythonCodeQuality,
  MAX_SM2_INTERVAL_DAYS,
} from '../../utils/fairnessEngine';
import { executeCodeInWorker } from '../../utils/pythonWorkerSandbox';
import type {
  PythonTestCase,
  Question,
  SrsCardMetadata,
  PythonComplexityReport,
  PythonDiagnosticItem,
} from '../../types';

// ============================================================================
// 1. UiverseMagicButton — Nút bấm viền xoay Conic-Gradient (Pearl & Gold/Indigo Iridescent)
// ============================================================================
interface MagicButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'amber' | 'emerald' | 'rose';
  size?: 'sm' | 'md' | 'lg';
}

export const UiverseMagicButton: React.FC<MagicButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  onClick,
  ...props
}) => {
  const sizeClasses = {
    sm: 'px-4 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-base',
  }[size];

  const primarySurface =
    'bg-gradient-to-b from-[#F97316] to-[#C2410C] hover:from-[#0EA5E9] hover:to-[#F97316] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]';

  const innerBg = {
    primary: primarySurface,
    amber: primarySurface,
    emerald: primarySurface,
    rose:
      'bg-gradient-to-b from-[#FFF1F2] to-[#FFE4E6] dark:from-[#4C0519] dark:to-[#2D0310] hover:from-[#FFE4E6] hover:to-[#FECDD3] dark:hover:from-[#881337] dark:hover:to-[#4C0519] text-[#9F1239] dark:text-[#FECDD3]',
  }[variant];

  return (
    <button
      type="button"
      onClick={(e) => {
        playMechanicalClick();
        onClick?.(e);
      }}
      className={`uiverse-magic-btn group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed max-w-full min-w-0 ${className}`}
      {...props}
    >
      <span
        className={`relative z-10 w-full min-w-0 min-h-[2.5rem] inline-flex flex-wrap items-center justify-center gap-1.5 rounded-[11px] font-semibold leading-snug tracking-wide text-center whitespace-normal break-words ${sizeClasses} ${innerBg}`}
      >
        {children}
      </span>
    </button>
  );
};

// ============================================================================
// 2. UiverseNeoBrutalButton — Nút Bento Tactile Ceramic (Unified Glass/Ivory UI)
// ============================================================================
interface NeoBrutalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  accent?: 'cyan' | 'indigo' | 'amber' | 'rose' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
}

export const UiverseNeoBrutalButton: React.FC<NeoBrutalButtonProps> = ({
  children,
  accent = 'cyan',
  size = 'md',
  className = '',
  onClick,
  ...props
}) => {
  const neutralSecondary =
    'border-[#DFD7C8] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#27272A] text-[#1C1917] dark:text-[#F4F4F5] shadow-[0_2px_8px_-2px_rgba(28,25,23,0.08)] dark:shadow-[0_2px_10px_-2px_rgba(0,0,0,0.45)] hover:border-[#F97316] dark:hover:border-[#FB923C] hover:text-[#C2410C] dark:hover:text-[#FDBA74] hover:bg-[#FFF7ED] dark:hover:bg-[#1E293B] hover:shadow-[0_6px_16px_-4px_rgba(2,132,199,0.18)]';

  const accentStyles = {
    cyan: 'border-[#FED7AA] dark:border-[#F97316]/50 bg-[#FFF7ED] dark:bg-[#0C4A6E]/45 text-[#C2410C] dark:text-[#FDBA74] shadow-[0_2px_8px_-2px_rgba(2,132,199,0.14)] hover:bg-[#FFEDD5] dark:hover:bg-[#075985]/60 hover:border-[#F97316] dark:hover:border-[#FB923C] hover:shadow-[0_6px_16px_-4px_rgba(2,132,199,0.22)]',
    indigo: neutralSecondary,
    amber:
      'border-[#FDE68A] dark:border-[#D97706]/45 bg-[#FFFBEB] dark:bg-[#78350F]/30 text-[#92400E] dark:text-[#FDE68A] shadow-[0_2px_8px_-2px_rgba(217,119,6,0.12)] hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/45 hover:border-[#D97706] dark:hover:border-[#FBBF24]',
    emerald:
      'border-[#A7F3D0] dark:border-[#059669]/45 bg-[#ECFDF5] dark:bg-[#064E3B]/30 text-[#047857] dark:text-[#6EE7B7] shadow-[0_2px_8px_-2px_rgba(5,150,105,0.12)] hover:bg-[#D1FAE5] dark:hover:bg-[#064E3B]/45 hover:border-[#059669] dark:hover:border-[#34D399]',
    rose: 'border-[#FECDD3] dark:border-[#E11D48]/50 bg-[#FFF1F2] dark:bg-[#881337]/40 text-[#BE123C] dark:text-[#FECDD3] shadow-[0_2px_8px_-2px_rgba(225,29,72,0.12)] hover:bg-[#FFE4E6] dark:hover:bg-[#9F1239]/55 hover:border-[#E11D48] dark:hover:border-[#FB7185]',
  }[accent];

  const sizeClasses = {
    sm: 'px-3.5 py-2 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  }[size];

  return (
    <button
      type="button"
      onClick={(e) => {
        playMechanicalClick();
        onClick?.(e);
      }}
      className={`uiverse-neobrutal-wrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed max-w-full min-w-0 ${className}`}
      {...props}
    >
      <span
        className={`uiverse-neobrutal-face w-full min-w-0 border font-semibold text-center leading-snug whitespace-normal break-words flex-wrap ${accentStyles} ${sizeClasses}`}
      >
        {children}
      </span>
    </button>
  );
};

// ============================================================================
// 3. UiverseSpotlightBentoCard — Thẻ Bento Trắng Ngà Ngọc Trai + Ánh nắng ấm
// ============================================================================
interface SpotlightBentoCardProps {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  enableTilt?: boolean;
  onClick?: () => void;
}

export const UiverseSpotlightBentoCard: React.FC<SpotlightBentoCardProps> = ({
  children,
  className = '',
  spotlightColor = 'rgba(249, 115, 22, 0.08)',
  enableTilt = false,
  onClick,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mouse-x', `${x}px`);
    el.style.setProperty('--mouse-y', `${y}px`);
    el.style.setProperty('--spotlight-color', spotlightColor);

    if (enableTilt) {
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const rotateX = ((y - centerY) / centerY) * -3.5;
      const rotateY = ((x - centerX) / centerX) * 3.5;
      setTiltStyle({
        transform: `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
      });
    }
  };

  const handleMouseLeave = () => {
    if (enableTilt) {
      setTiltStyle({
        transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg)',
      });
    }
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={tiltStyle}
      className={`uiverse-bento-card p-6 ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
};

// ============================================================================
// 4. UiverseFloatingInput — Ô nhập liệu Kem Sữa Chìm (Inset Milky Input)
// ============================================================================
interface FloatingInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  rightElement?: React.ReactNode;
}

export const UiverseFloatingInput: React.FC<FloatingInputProps> = ({
  label,
  error,
  rightElement,
  value,
  className = '',
  id,
  ...props
}) => {
  const [focused, setFocused] = useState(false);
  const reactId = useId();
  const hasValue = value !== undefined && String(value).length > 0;
  const isFloating = focused || hasValue;
  const inputId = id || `uiverse-input-${reactId}`;

  return (
    <div className={`w-full min-w-0 ${error ? 'uiverse-shake-error' : ''} ${className}`}>
      <div
        className={`relative overflow-hidden rounded-xl border transition-all duration-200 ${
          error
            ? 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48]'
            : focused
            ? 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#F97316] shadow-[0_0_0_3px_rgba(249,115,22,0.14)]'
            : 'bg-[#F5F1E8] dark:bg-[#202024] border-[#DFD7C8] dark:border-[#3F3F46] hover:border-[#C7B99E] dark:hover:border-[#52525B] shadow-[inset_0_2px_4px_rgba(120,105,80,0.08)] dark:shadow-none'
        }`}
      >
        <input
          id={inputId}
          value={value}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          className={`w-full min-w-0 bg-transparent pl-4 ${
            rightElement ? 'pr-20' : 'pr-4'
          } pt-6 pb-2 text-sm text-[#1C1917] dark:text-[#F4F4F5] outline-none placeholder-transparent`}
          placeholder={label}
          {...props}
        />
        <label
          htmlFor={inputId}
          className={`pointer-events-none absolute left-4 ${
            rightElement ? 'right-20' : 'right-4'
          } truncate leading-tight transition-all duration-200 ${
            isFloating
              ? 'top-1.5 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]'
              : 'top-3.5 text-sm text-[#57534E] dark:text-[#D4D4D8]'
          }`}
        >
          {label}
        </label>
        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
        )}
        {/* Bottom center-out glowing underline */}
        <span
          className={`pointer-events-none absolute bottom-0 left-0 h-[2px] w-full origin-center transition-transform duration-300 ${
            error
              ? 'scale-x-100 bg-[#E11D48]'
              : focused
              ? 'scale-x-100 bg-[#F97316]'
              : 'scale-x-0 bg-[#F97316]'
          }`}
        />
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-[#E11D48] dark:text-[#FDA4AF]">{error}</p>}
    </div>
  );
};

// ============================================================================
// 5. UiversePasswordMeter — Thanh đo độ mạnh mật khẩu 4 mức trên nền Kem Sữa
// ============================================================================
export const UiversePasswordMeter: React.FC<{ password: string }> = ({ password }) => {
  const checks = [
    { label: 'Tối thiểu 8 ký tự', valid: password.length >= 8 },
    { label: 'Chứa chữ số (0-9)', valid: /\d/.test(password) },
    { label: 'Chứa chữ in hoa (A-Z)', valid: /[A-Z]/.test(password) },
    { label: 'Ký tự đặc biệt (!@#$...)', valid: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.valid).length;

  const levelMeta = [
    { text: 'Chưa nhập', color: 'bg-[#E2DBD0] dark:bg-[#3F3F46]', textCol: 'text-[#686259] dark:text-[#A1A1AA]' },
    { text: 'Yếu', color: 'bg-[#E11D48]', textCol: 'text-[#E11D48] dark:text-[#FDA4AF]' },
    { text: 'Trung bình', color: 'bg-[#D97706]', textCol: 'text-[#B45309] dark:text-[#FBBF24]' },
    { text: 'Mạnh', color: 'bg-[#F97316]', textCol: 'text-[#F97316] dark:text-[#FB923C]' },
    { text: 'Rất mạnh', color: 'bg-[#7C3AED]', textCol: 'text-[#7C3AED] dark:text-[#C4B5FD]' },
  ][score];

  return (
    <div className="space-y-2 rounded-xl bg-[#F5F1E8] dark:bg-[#27272A] p-3 border border-[#E6E0D4] dark:border-[#3F3F46]">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#57534E] dark:text-[#A1A1AA]">Độ an toàn mật khẩu</span>
        <span className={`font-semibold ${levelMeta.textCol}`}>{levelMeta.text}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              score >= idx ? levelMeta.color : 'bg-[#E2DBD0] dark:bg-[#3F3F46]'
            }`}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
        {checks.map((c) => (
          <div
            key={c.label}
            className={`flex items-center gap-1.5 text-[11px] ${
              c.valid ? 'text-[#059669] dark:text-[#34D399] font-medium' : 'text-[#57534E] dark:text-[#A1A1AA]'
            }`}
          >
            <span>{c.valid ? '✓' : '·'}</span>
            <span>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 6. UiverseArmorToggle — Công tắc Gốm Sứ Trắng Sữa
// ============================================================================
interface ArmorToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  size?: 'sm' | 'md';
}

export const UiverseArmorToggle: React.FC<ArmorToggleProps> = ({
  checked,
  onChange,
  label,
  size = 'md',
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || 'Chuyển đổi trạng thái'}
      onClick={() => {
        playMechanicalClick();
        onChange(!checked);
      }}
      className="inline-flex items-start sm:items-center gap-2.5 text-left max-w-full min-w-0 cursor-pointer group"
    >
      <div
        className={`relative shrink-0 mt-0.5 sm:mt-0 rounded-full border transition-all duration-200 ${
          size === 'sm' ? 'w-11 h-6' : 'w-13 h-7'
        } ${
          checked
            ? 'bg-[#FFEDD5] dark:bg-[#F97316]/30 border-[#F97316] shadow-inner'
            : 'bg-[#E9E3D8] dark:bg-[#27272A] border-[#D5CBB8] dark:border-[#3F3F46] shadow-inner'
        }`}
      >
        <div
          className={`absolute top-0.5 rounded-full transition-transform duration-200 flex items-center justify-center ${
            size === 'sm' ? 'w-4.5 h-4.5' : 'w-5.5 h-5.5'
          } ${
            checked
              ? size === 'sm'
                ? 'translate-x-5.5 bg-[#F97316] shadow-md'
                : 'translate-x-6.5 bg-[#F97316] shadow-md'
              : 'translate-x-0.5 bg-[#FFFDF9] dark:bg-[#52525B] border border-[#D5CBB8] dark:border-[#71717A] shadow-md'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              checked ? 'bg-white' : 'bg-[#686259] dark:bg-[#D4D4D8]'
            }`}
          />
        </div>
      </div>
      {label && (
        <span className="min-w-0 text-xs font-medium text-[#3F3B36] dark:text-[#D4D4D8] group-hover:text-[#1C1917] dark:group-hover:text-[#F4F4F5] transition-colors whitespace-normal break-words leading-snug">
          {label}
        </span>
      )}
    </button>
  );
};

// ============================================================================
// 7. UiverseSvgCheckbox — Checkbox vẽ nét SVG trên nền Sứ Ngà
// ============================================================================
interface SvgCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
}

export const UiverseSvgCheckbox: React.FC<SvgCheckboxProps> = ({
  checked,
  onChange,
  label,
}) => {
  return (
    <label className="inline-flex items-start gap-3 cursor-pointer select-none group">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          playMechanicalClick();
          onChange(e.target.checked);
        }}
        className="sr-only"
      />
      <div
        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-200 shrink-0 ${
          checked
            ? 'bg-[#F97316] border-[#F97316] shadow-[0_4px_12px_rgba(2,132,199,0.28)]'
            : 'bg-[#FFFDF9] dark:bg-[#27272A] border-[#C7B99E] dark:border-[#52525B] group-hover:border-[#F97316]'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-3.5 h-3.5 stroke-white stroke-[3]"
          style={{
            strokeDasharray: 40,
            strokeDashoffset: checked ? 0 : 40,
            transition: 'stroke-dashoffset 260ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <span className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed">{label}</span>
    </label>
  );
};

// ============================================================================
// 8. UiverseHexagonRadio — Thẻ chọn đáp án A, B, C, D trên giấy thi Trắng Ngà
// ============================================================================
interface HexagonRadioProps {
  label: 'A' | 'B' | 'C' | 'D';
  text: string;
  latex?: string;
  selected: boolean;
  disabled?: boolean;
  isCorrectAnswer?: boolean;
  isWrongSelection?: boolean;
  onSelect: () => void;
}

export const UiverseHexagonRadio: React.FC<HexagonRadioProps> = ({
  label,
  text,
  latex,
  selected,
  disabled,
  isCorrectAnswer,
  isWrongSelection,
  onSelect,
}) => {
  let borderStyle =
    'bg-[#FAF7F2] dark:bg-[#1E1E22] border-[#E6E0D4] dark:border-[#27272A] hover:border-[#F97316]/60 hover:bg-[#FFFDF9] dark:hover:bg-[#27272A]';
  let hexFill = 'bg-[#EFECE4] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border-[#D5CBB8] dark:border-[#3F3F46]';

  if (isCorrectAnswer) {
    borderStyle = 'border-[#059669] bg-[#ECFDF5] dark:bg-[#059669]/15 shadow-[0_4px_16px_rgba(5,150,105,0.12)]';
    hexFill = 'bg-[#059669] text-white border-[#059669] font-bold';
  } else if (isWrongSelection) {
    borderStyle = 'border-[#E11D48] bg-[#FFF1F2] dark:bg-[#E11D48]/15';
    hexFill = 'bg-[#E11D48] text-white border-[#E11D48] font-bold';
  } else if (selected) {
    borderStyle =
      'border-[#F97316] bg-[#FFF7ED] dark:bg-[#F97316]/20 shadow-[0_6px_20px_rgba(2,132,199,0.12)]';
    hexFill =
      'bg-[#F97316] text-white border-[#F97316] shadow-sm';
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        playMechanicalClick();
        onSelect();
      }}
      className={`relative w-full text-left p-4 rounded-xl border overflow-hidden flex items-center gap-4 cursor-pointer disabled:cursor-default group ${borderStyle}`}
    >
      {/* Hexagon Badge */}
      <div
        className={`w-10 h-10 shrink-0 flex items-center justify-center font-mono text-sm font-bold border transition-all duration-200 ${hexFill}`}
        style={{
          clipPath: 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)',
        }}
      >
        {label}
      </div>

      <div className="flex-1 text-sm sm:text-base text-[#1C1917] dark:text-[#F4F4F5] font-medium leading-relaxed">
        <RichMathText text={text} />
        {latex && (
          <div className="mt-1">
            <MathFormula latex={latex} />
          </div>
        )}
      </div>

      {selected && (
        <span className="text-xs font-mono font-semibold text-[#F97316] dark:text-[#FB923C] shrink-0">
          ĐÃ CHỌN
        </span>
      )}
    </button>
  );
};

// ============================================================================
// 9. UiverseFlipFlashcard — Thẻ Học Tập 3D Giấy Mỹ Thuật Trắng Sữa
// ============================================================================
interface FlipFlashcardProps {
  frontTitle: string;
  frontPrompt: string;
  frontLatex?: string;
  backTitle: string;
  backExplanation: string;
  backLatex?: string;
  accentColor?: string;
  flipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
}

export const UiverseFlipFlashcard: React.FC<FlipFlashcardProps> = ({
  frontTitle,
  frontPrompt,
  frontLatex,
  backTitle,
  backExplanation,
  backLatex,
  flipped: controlledFlipped,
  onFlipChange,
}) => {
  const [internalFlipped, setInternalFlipped] = useState(false);
  const isFlipped =
    controlledFlipped !== undefined ? controlledFlipped : internalFlipped;

  const toggleFlip = () => {
    const next = !isFlipped;
    if (controlledFlipped === undefined) {
      setInternalFlipped(next);
    }
    onFlipChange?.(next);
  };

  return (
    <div
      onClick={() => {
        playMechanicalClick();
        toggleFlip();
      }}
      role="button"
      tabIndex={0}
      aria-label={`Lật thẻ học tập: ${frontTitle}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleFlip();
        }
      }}
      className="uiverse-perspective w-full h-64 cursor-pointer select-none"
    >
      <div
        className={`uiverse-preserve-3d relative w-full h-full rounded-2xl ${
          isFlipped ? 'uiverse-rotate-y-180' : ''
        }`}
      >
        {/* Front Side */}
        <div
          className="uiverse-backface-hidden absolute inset-0 rounded-2xl bg-gradient-to-br from-[#FFFDF9] to-[#F5F0E6] dark:from-[#1E1E24] dark:to-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] p-6 flex flex-col justify-between hover:border-[#F97316]/60"
          style={{ boxShadow: '0 14px 32px -10px rgba(120, 105, 80, 0.16)' }}
        >
          <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#A1A1AA]">
            <span className="font-medium">{frontTitle}</span>
            <span className="font-mono font-semibold text-[#F97316] dark:text-[#FB923C]">NHẤN ĐỂ LẬT 3D ↻</span>
          </div>
          <div className="my-auto space-y-3 text-center">
            <p className="text-base sm:text-lg font-semibold text-[#1C1917] dark:text-[#F4F4F5] leading-snug">
              <RichMathText text={frontPrompt} />
            </p>
            {frontLatex && (
              <div className="py-2 px-3 rounded-lg bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] inline-block text-[#1C1917] dark:text-[#F4F4F5]">
                <MathFormula latex={frontLatex} />
              </div>
            )}
          </div>
          <div className="text-[11px] text-[#686259] dark:text-[#A1A1AA] text-center">
            Mặt trước: Khái niệm & Câu hỏi trọng tâm Cấp 3 (THPT)
          </div>
        </div>

        {/* Back Side */}
        <div
          className="uiverse-backface-hidden uiverse-rotate-y-180 absolute inset-0 rounded-2xl bg-gradient-to-br from-[#FFF7ED] via-[#FFFDF9] to-[#EEF2FF] dark:from-[#0F172A] dark:via-[#18181B] dark:to-[#1E1B4B] border border-[#F97316]/50 dark:border-[#FB923C]/40 p-6 flex flex-col justify-between"
          style={{ boxShadow: '0 16px 36px -10px rgba(249, 115, 22, 0.18)' }}
        >
          <div className="flex items-center justify-between text-xs text-[#F97316] dark:text-[#FB923C]">
            <span className="font-semibold">{backTitle}</span>
            <span className="font-mono font-semibold">ĐÁP ÁN & CÔNG THỨC ↺</span>
          </div>
          <div className="my-auto space-y-3 text-center">
            <p className="text-sm text-[#3F3B36] dark:text-[#E4E4E7] leading-relaxed">
              <RichMathText text={backExplanation} />
            </p>
            {backLatex && (
              <div className="py-2.5 px-4 rounded-xl bg-[#FFFDF9] dark:bg-[#1E293B] border border-[#F97316]/40 dark:border-[#FB923C]/40 inline-block text-[#C2410C] dark:text-[#FDBA74] shadow-sm">
                <MathFormula latex={backLatex} />
              </div>
            )}
          </div>
          <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] text-center">
            Đã đồng bộ công thức chuẩn GDPT 2018
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 10. UiverseQuantumLoader — Hiệu ứng tải dữ liệu 3 vòng quỹ đạo 3D
// ============================================================================
export const UiverseQuantumLoader: React.FC<{ label?: string }> = ({
  label = 'Đang tạo đề thi...',
}) => {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-6">
      <div className="relative w-20 h-20 flex items-center justify-center">
        <div className="uiverse-orbit-ring-1 absolute inset-0 rounded-full border-2 border-[#F97316] opacity-85" />
        <div className="uiverse-orbit-ring-2 absolute inset-0 rounded-full border-2 border-[#0EA5E9] opacity-75" />
        <div className="uiverse-orbit-ring-3 absolute inset-0 rounded-full border-2 border-[#FB923C] opacity-65" />
        <div className="w-4 h-4 rounded-full bg-[#F97316] shadow-[0_0_14px_rgba(2,132,199,0.5)]" />
      </div>
      {label && <p className="text-xs font-mono text-[#57534E] dark:text-[#A1A1AA]">{label}</p>}
    </div>
  );
};

// ============================================================================
// 11. UiverseGlassModal — Hộp thoại Kính Sữa Ngọc Trai
// ============================================================================
interface GlassModalProps {
  isOpen: boolean;
  onClose?: () => void;
  title: string;
  children: React.ReactNode;
  tone?: 'default' | 'warning' | 'danger';
  maxWidthClass?: string;
}

export const UiverseGlassModal: React.FC<GlassModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  tone = 'default',
  maxWidthClass = 'max-w-lg',
}) => {
  if (!isOpen) return null;

  const borderTone = {
    default: 'border-[#E6E0D4] dark:border-[#27272A] shadow-[0_25px_65px_rgba(60,50,35,0.22)] dark:shadow-[0_25px_65px_rgba(0,0,0,0.6)]',
    warning: 'border-[#D97706]/60 shadow-[0_20px_50px_rgba(217,119,6,0.18)]',
    danger: 'border-[#E11D48]/70 shadow-[0_20px_50px_rgba(225,29,72,0.22)]',
  }[tone];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1917]/35 dark:bg-black/60 backdrop-blur-md"
    >
      <div
        className={`relative w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-xl border p-5 sm:p-6 text-[#1C1917] dark:text-[#F4F4F5] ${borderTone}`}
      >
        <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#DFD7C8] dark:via-[#3F3F46] to-transparent" />
        <div className="shrink-0 flex items-start sm:items-center justify-between gap-3 pb-3.5 border-b border-[#E6E0D4] dark:border-[#27272A]">
          <h3 className="min-w-0 flex-1 text-base sm:text-lg font-bold leading-snug break-words text-[#1C1917] dark:text-[#F4F4F5]">
            {title}
          </h3>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              <span>Đóng</span>
              <span aria-hidden="true">✕</span>
            </button>
          )}
        </div>
        <div className="mt-4 overflow-y-auto flex-1 min-w-0 pr-0.5">{children}</div>
      </div>
    </div>
  );
};

// ============================================================================
// 13. UiverseEloBadge — Huy hiệu bậc xếp hạng SVG đa lớp trên nền sáng
// ============================================================================
export const UiverseEloBadge: React.FC<{ elo: number; isSandbox?: boolean }> = ({
  elo,
  isSandbox = false,
}) => {
  if (isSandbox) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#B45309] dark:text-[#FBBF24]">
        <span>👑 ROOT SANDBOX</span>
      </span>
    );
  }

  let tierName = 'Mới bắt đầu';
  let colorClass = 'text-[#57534E] dark:text-[#A1A1AA]';
  if (elo >= 1500) {
    tierName = 'Xuất sắc';
    colorClass = 'text-[#F97316] dark:text-[#FB923C]';
  } else if (elo >= 1400) {
    tierName = 'Giỏi';
    colorClass = 'text-[#7C3AED] dark:text-[#C4B5FD]';
  } else if (elo >= 1300) {
    tierName = 'Khá giỏi';
    colorClass = 'text-[#059669] dark:text-[#34D399]';
  } else if (elo >= 1200) {
    tierName = 'Khá';
    colorClass = 'text-[#D97706] dark:text-[#FBBF24]';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold tabular-nums ${colorClass}`}>
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
      </svg>
      <span>{elo} ELO</span>
      <span className="text-[#686259] dark:text-[#A1A1AA]">·</span>
      <span>{tierName}</span>
    </span>
  );
};

// ============================================================================
// 14. UiverseTrustShield — Khiên hiển thị Điểm Tin Cậy Công Bằng (Trust Score)
// ============================================================================
export const UiverseTrustShield: React.FC<{ score: number }> = ({ score }) => {
  let colorClass = 'text-[#059669] dark:text-[#34D399]';
  let label = 'Chuẩn Công Bằng';

  if (score < 70) {
    colorClass = 'text-[#E11D48] dark:text-[#FDA4AF]';
    label = 'Nguy Cơ Vi Phạm';
  } else if (score < 90) {
    colorClass = 'text-[#D97706] dark:text-[#FBBF24]';
    label = 'Đang Giám Sát';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold tabular-nums ${colorClass}`}
      title={`Chỉ số tin cậy chống gian lận: ${score}% (${label})`}
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
      <span>Trust {score}%</span>
    </span>
  );
};

// ============================================================================
// 15. UiverseSegmentedTabs — Thanh chuyển Tab Kem Sữa
// ============================================================================
interface SegmentedTabsProps {
  tabs: { id: string; label: string; count?: number }[];
  activeId: string;
  onChange: (id: string) => void;
}

export const UiverseSegmentedTabs: React.FC<SegmentedTabsProps> = ({
  tabs,
  activeId,
  onChange,
}) => {
  return (
    <div className="flex flex-wrap max-w-full items-center gap-1 p-1 rounded-xl bg-[#F2EDE3] dark:bg-[#27272A] border border-[#E2DBD0] dark:border-[#3F3F46] shadow-inner">
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              playMechanicalClick();
              onChange(tab.id);
            }}
            className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer max-w-full min-w-0 text-center whitespace-normal sm:whitespace-nowrap ${
              active
                ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#1C1917] dark:text-[#F4F4F5] border border-[#E6E0D4] dark:border-[#3F3F46] shadow-[0_2px_8px_rgba(120,105,80,0.12)]'
                : 'text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#FFFDF9]/50 dark:hover:bg-[#18181B]/60'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="ml-1.5 font-mono opacity-80">({tab.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

// ============================================================================
// 16. UiverseServerTimer — Đồng hồ đếm ngược đồng bộ Server trên nền Trắng Ngà
// ============================================================================
interface ServerTimerProps {
  remainingSeconds: number;
  totalSeconds: number;
}

export const UiverseServerTimer: React.FC<ServerTimerProps> = ({
  remainingSeconds,
  totalSeconds,
}) => {
  const safeSec = Math.max(0, remainingSeconds);
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const ratio = totalSeconds > 0 ? safeSec / totalSeconds : 1;
  let toneClass = 'bg-[#FFFDF9] dark:bg-[#18181B] border-[#DFD7C8] dark:border-[#3F3F46] text-[#C2410C] dark:text-[#FB923C] shadow-sm';
  if (safeSec <= 60) {
    toneClass = 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48] text-[#BE123C] dark:text-[#FDA4AF]';
  } else if (ratio <= 0.2) {
    toneClass = 'bg-[#FFFBEB] dark:bg-[#D97706]/15 border-[#D97706] text-[#B45309] dark:text-[#FBBF24]';
  }

  return (
    <div
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border font-mono text-sm font-bold tabular-nums ${toneClass}`}
    >
      <span>⏱</span>
      <span>{formatted}</span>
      <span className="text-[10px] font-normal text-[#57534E] dark:text-[#A1A1AA]">UTC SYNC</span>
    </div>
  );
};

// ============================================================================
// 17. UiverseRadarChartCard — Biểu đồ Mạng Nhện 8 Môn trên nền Trắng Ngà
// ============================================================================
interface RadarChartCardProps {
  mastery: Record<string, number>;
}

const RADAR_AXES = [
  { id: 'math10', label: 'Toán THPT' },
  { id: 'phys10', label: 'Lý THPT' },
  { id: 'chem10', label: 'Hóa THPT' },
  { id: 'cs10', label: 'Tin THPT' },
  { id: 'eng10', label: 'Anh THPT' },
  { id: 'bio10', label: 'Sinh THPT' },
  { id: 'lit10', label: 'Văn THPT' },
  { id: 'hist10', label: 'Sử/Địa THPT' },
];

export const UiverseRadarChartCard: React.FC<RadarChartCardProps> = ({ mastery }) => {
  const size = 260;
  const center = size / 2;
  const radius = 76;

  const getPoint = (index: number, valuePercent: number, unclamped = false) => {
    const angle = (Math.PI * 2 * index) / RADAR_AXES.length - Math.PI / 2;
    const pct = unclamped ? valuePercent : Math.max(10, Math.min(100, valuePercent));
    const r = (pct / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y, angle };
  };

  const polygonPoints = RADAR_AXES.map((axis, idx) => {
    const val = mastery[axis.id] ?? 75;
    const pt = getPoint(idx, val);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="flex flex-col items-center py-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        {/* Concentric octagons */}
        {[25, 50, 75, 100].map((level) => {
          const ringPts = RADAR_AXES.map((_, idx) => {
            const pt = getPoint(idx, level);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={level}
              points={ringPts}
              fill="none"
              className="stroke-[#DFD7C8] dark:stroke-[#3F3F46]"
              strokeWidth="1"
            />
          );
        })}

        {/* Axis lines & labels */}
        {RADAR_AXES.map((axis, idx) => {
          const outer = getPoint(idx, 100);
          const labelPt = getPoint(idx, 128, true);
          const val = mastery[axis.id] ?? 75;
          const cosA = Math.cos(labelPt.angle);
          const anchor = cosA > 0.25 ? 'start' : cosA < -0.25 ? 'end' : 'middle';
          return (
            <g key={axis.id}>
              <line
                x1={center}
                y1={center}
                x2={outer.x}
                y2={outer.y}
                className="stroke-[#DFD7C8] dark:stroke-[#3F3F46]"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-[#3F3B36] dark:fill-[#D4D4D8] text-[10px] font-semibold"
              >
                {axis.label} ({val})
              </text>
            </g>
          );
        })}

        {/* Student Mastery Polygon */}
        <polygon
          points={polygonPoints}
          fill="rgba(249, 115, 22, 0.18)"
          stroke="#F97316"
          strokeWidth="2"
        />

        {/* Vertex nodes */}
        {RADAR_AXES.map((axis, idx) => {
          const val = mastery[axis.id] ?? 75;
          const pt = getPoint(idx, val);
          return (
            <circle
              key={axis.id}
              cx={pt.x}
              cy={pt.y}
              r="3.5"
              className="fill-[#F97316] dark:fill-[#FB923C] stroke-[#FFFDF9] dark:stroke-[#18181B] stroke-2"
            />
          );
        })}
      </svg>
    </div>
  );
};

// ============================================================================
// 18. UiverseCodeTerminal — Khung Lập Trình Python 10 Tone Ivory & Warm Paper IDE
// ============================================================================
interface CodeTerminalProps {
  starterCode: string;
  functionName: string;
  testCases: PythonTestCase[];
  value?: string;
  onChange?: (newCode: string) => void;
}

export const UiverseCodeTerminal: React.FC<CodeTerminalProps> = ({
  starterCode,
  functionName,
  testCases,
  value,
  onChange,
}) => {
  const [code, setCode] = useState(value ?? starterCode);
  const [isRunningWorker, setIsRunningWorker] = useState(false);
  const [runtimeLabel, setRuntimeLabel] = useState('Chưa chạy');
  const [evalOutput, setEvalOutput] = useState<ReturnType<typeof evaluatePythonCodeSubmission> | null>(null);
  const diagnosticReport = inspectPythonCodeQuality(code, testCases);

  useEffect(() => {
    if (value !== undefined) {
      setCode(value);
    }
  }, [value]);

  const handleRunCode = async () => {
    playMechanicalClick();
    onChange?.(code);

    const hasFairnessGuard = diagnosticReport.diagnostics.some(
      (d: PythonDiagnosticItem) => d.severity === 'FAIRNESS_GUARD'
    );
    if (hasFairnessGuard) {
      setEvalOutput({
        passedCount: 0,
        totalCount: testCases.length,
        caseResults: testCases.map((tc) => ({
          id: tc.id,
          description: tc.description,
          input: tc.input,
          passed: false,
          actualOutput: 'Bị chặn bởi FAIRNESS_GUARD (Hardcode)',
          expectedOutput: tc.expectedOutput,
          executionMs: 1,
          isHidden: tc.isHidden,
        })),
      });
      return;
    }

    setIsRunningWorker(true);
    try {
      setRuntimeLabel('Đang khởi tạo CPython WASM...');
      const caseResults: ReturnType<typeof evaluatePythonCodeSubmission>['caseResults'] = [];
      let passedCount = 0;
      let timeoutErrorMsg: string | undefined;

      for (const tc of testCases) {
        const workerRes = await executeCodeInWorker(
          code,
          functionName,
          tc.input,
          2000,
          { preferPyodide: true }
        );

        setRuntimeLabel(workerRes.runtimeEngine === 'PYODIDE_WASM' ? 'CPython · Pyodide WASM' : 'Worker dự phòng · tập con Python THPT');
        if (!workerRes.success) {
          if (workerRes.isTimeout || workerRes.error?.includes('TimeLimitExceeded')) {
            timeoutErrorMsg = workerRes.error;
            break;
          }
          caseResults.push({
            id: tc.id,
            description: tc.description,
            input: tc.input,
            passed: false,
            actualOutput: workerRes.error || 'RuntimeError',
            expectedOutput: tc.expectedOutput,
            executionMs: workerRes.executionMs,
            isHidden: tc.isHidden,
          });
        } else {
          const actualStr = String(workerRes.output);
          const passed = actualStr.trim() === tc.expectedOutput.trim();
          if (passed) passedCount++;
          caseResults.push({
            id: tc.id,
            description: tc.description,
            input: tc.input,
            passed,
            actualOutput: actualStr,
            expectedOutput: tc.expectedOutput,
            executionMs: workerRes.executionMs,
            isHidden: tc.isHidden,
          });
        }
      }

      if (timeoutErrorMsg) {
        setEvalOutput({
          passedCount: 0,
          totalCount: testCases.length,
          syntaxError: timeoutErrorMsg,
          caseResults: [],
        });
      } else {
        setEvalOutput({
          passedCount,
          totalCount: testCases.length,
          caseResults,
        });
      }
    } finally {
      setIsRunningWorker(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#27272A] overflow-hidden shadow-[0_10px_28px_-8px_rgba(120,105,80,0.12)]">
      {/* Terminal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#EFECE4] dark:bg-[#27272A] border-b border-[#DFD7C8] dark:border-[#3F3F46]">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-[#E11D48]/80" />
          <span className="w-3 h-3 rounded-full bg-[#D97706]/80" />
          <span className="w-3 h-3 rounded-full bg-[#059669]/80" />
          <span className="ml-2 font-mono text-xs text-[#57534E] dark:text-[#A1A1AA] font-medium">
            python3_worker_sandbox.py — def {functionName}() · Timeout 2.0s
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCode(starterCode);
              onChange?.(starterCode);
            }}
            className="px-2.5 py-1 rounded text-xs font-mono text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#E2DBD0]/60 dark:hover:bg-[#3F3F46] transition-colors cursor-pointer"
          >
            Khôi phục mẫu
          </button>
          <button
            type="button"
            disabled={isRunningWorker}
            onClick={handleRunCode}
            className="px-3.5 py-1 rounded-lg text-xs font-mono font-semibold bg-[#F97316] text-white hover:bg-[#C2410C] disabled:opacity-60 transition-colors cursor-pointer shadow-sm"
          >
            {isRunningWorker ? '⏳ Đang chạy Worker...' : '▶ Run & Chấm Test Cases'}
          </button>
        </div>
      </div>

      {/* Code Editor Textarea */}
      <div className="p-4 space-y-3">
        <textarea
          aria-label={`Trình soạn thảo Python cho hàm ${functionName}`}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            onChange?.(e.target.value);
          }}
          rows={7}
          spellCheck={false}
          className="w-full font-mono text-sm text-[#1E293B] dark:text-[#E4E4E7] bg-[#FAF7F2] dark:bg-[#121214] p-4 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] focus:border-[#F97316] focus:bg-[#FFFDF9] dark:focus:bg-[#18181B] outline-none leading-relaxed resize-y shadow-[inset_0_2px_4px_rgba(120,105,80,0.06)] dark:shadow-none"
        />

        {/* v2.0 Live Python Diagnostic & Big-O Complexity Panel */}
        <UiverseDiagnosticPanel report={diagnosticReport} />
      </div>

      {/* Execution Results */}
      {evalOutput && (
        <div className="px-4 pb-4 space-y-2.5">
          {evalOutput.syntaxError ? (
            <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/30 font-mono text-xs text-[#9F1239] dark:text-[#FDA4AF]">
              {evalOutput.syntaxError}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-mono px-1">
                <span className="text-[#57534E] dark:text-[#A1A1AA]">KẾT QUẢ CHẤM SANDBOX PYTHON 3 · {runtimeLabel}</span>
                <span
                  className={
                    evalOutput.passedCount === evalOutput.totalCount
                      ? 'text-[#059669] dark:text-[#34D399] font-bold'
                      : 'text-[#D97706] dark:text-[#FBBF24] font-bold'
                  }
                >
                  PASSED {evalOutput.passedCount}/{evalOutput.totalCount} TEST CASES
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {evalOutput.caseResults.map((tc) => (
                  <div
                    key={tc.id}
                    className={`p-2.5 rounded-lg border font-mono text-xs flex items-center justify-between ${
                      tc.passed
                        ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border-[#059669]/30 text-[#065F46] dark:text-[#A7F3D0]'
                        : 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48]/30 text-[#9F1239] dark:text-[#FDA4AF]'
                    }`}
                  >
                    <div className="truncate pr-2">
                      <div className="font-semibold">{tc.description}</div>
                      <div className="text-[11px] opacity-85">
                        {tc.isHidden
                          ? 'Input/Output ẩn (Chống hardcode print)'
                          : `In: (${tc.input}) → Out: ${tc.actualOutput}`}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-semibold">
                      <div>{tc.passed ? '✓ PASS' : '✕ FAIL'}</div>
                      <div className="text-[10px] opacity-75">{tc.executionMs}ms</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 19. UiverseDiagnosticPanel — Bảng phân tích AST, Linter tiếng Việt & Big-O (v2.0)
// ============================================================================
export const UiverseDiagnosticPanel: React.FC<{ report: PythonComplexityReport }> = ({
  report,
}) => {
  const complexityTone =
    report.estimatedTimeComplexity === 'O(1)'
      ? 'text-[#047857] dark:text-[#34D399] border-[#059669]/40 bg-[#ECFDF5] dark:bg-[#059669]/15'
      : report.estimatedTimeComplexity === 'O(N)'
      ? 'text-[#C2410C] dark:text-[#FB923C] border-[#F97316]/40 bg-[#FFF7ED] dark:bg-[#F97316]/15'
      : 'text-[#B45309] dark:text-[#FBBF24] border-[#D97706]/40 bg-[#FFFBEB] dark:bg-[#D97706]/15';

  const isOptimal = report.estimatedTimeComplexity !== 'O(N^2)' && !report.usesForbiddenEval;

  return (
    <div className="rounded-xl bg-[#F4EFE6] dark:bg-[#27272A]/80 border border-[#E6E0D4] dark:border-[#3F3F46] p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-[#57534E] dark:text-[#D4D4D8]">
            🔬 BỘ PHÂN TÍCH AST & ĐỘ PHỨC TẠP PYTHON THPT:
          </span>
          <span
            className={`px-2 py-0.5 rounded border font-mono text-xs font-bold ${complexityTone}`}
          >
            Time: {report.estimatedTimeComplexity}
          </span>
        </div>
        {isOptimal ? (
          <span className="text-xs font-mono font-semibold text-[#059669] dark:text-[#34D399]">
            ✓ Tối ưu thuật toán (+5 XP Bonus)
          </span>
        ) : (
          <span className="text-xs font-mono font-semibold text-[#B45309] dark:text-[#FBBF24]">
            ⚠ Có thể tối ưu độ phức tạp tốt hơn
          </span>
        )}
      </div>

      {report.diagnostics.length === 0 ? (
        <div className="text-xs font-mono text-[#047857] dark:text-[#34D399] flex items-center gap-1.5">
          <span>✓</span>
          <span>Cú pháp Python 3 chuẩn xác, không phát hiện lỗi thụt lề hoặc hardcode.</span>
        </div>
      ) : (
        <div className="space-y-1.5">
          {report.diagnostics.map((diag, idx) => {
            const isGuard = diag.severity === 'FAIRNESS_GUARD';
            const tone =
              diag.severity === 'ERROR' || isGuard
                ? 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48]/40 text-[#9F1239] dark:text-[#FDA4AF]'
                : diag.severity === 'WARNING'
                ? 'bg-[#FFFBEB] dark:bg-[#D97706]/15 border-[#D97706]/40 text-[#92400E] dark:text-[#FDE68A]'
                : 'bg-[#EEF2FF] dark:bg-[#4F46E5]/15 border-[#4F46E5]/40 text-[#3730A3] dark:text-[#C7D2FE]';
            return (
              <div
                key={`${diag.severity}_${diag.lineNumber}_${idx}`}
                className={`p-2 rounded-lg border font-mono text-xs flex items-start justify-between gap-2 ${tone}`}
              >
                <div>
                  <span className="font-bold mr-1.5">
                    [{diag.severity} · Dòng {diag.lineNumber}]
                  </span>
                  <span>{diag.vietnameseMessage}</span>
                </div>
                <span className="uppercase text-[10px] font-bold shrink-0">
                  {diag.severity}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 20-21. UiverseSocraticChatDrawer & UiverseActivityHeatmap -> Modularized into
// ./SocraticChatDrawer.tsx and ./ActivityHeatmap.tsx (re-exported at top of file)
// ============================================================================

// ============================================================================
// 22. UiverseSrsTimelineBar — Thanh điều phối Ôn tập Ngắt quãng Anki SM-2 (v2.0)
// ============================================================================
interface SrsTimelineBarProps {
  currentCardId: string;
  metadata?: SrsCardMetadata;
  allMetadata: Record<string, SrsCardMetadata>;
  onRateQuality: (quality: 1 | 3 | 4 | 5) => void;
  onResetSchedule?: () => void;
}

export const UiverseSrsTimelineBar: React.FC<SrsTimelineBarProps> = ({
  currentCardId,
  metadata,
  allMetadata,
  onRateQuality,
  onResetSchedule,
}) => {
  const metaList = Object.values(allMetadata);
  const dueToday = metaList.filter((m) => m.intervalDays <= 1).length;
  const due3Days = metaList.filter((m) => m.intervalDays > 1 && m.intervalDays <= 5).length;
  const due7Plus = metaList.filter((m) => m.intervalDays > 5).length;

  const todayKey = getUtcDateKey();
  const baseline = getSm2ReviewBaseline(metadata, currentCardId);
  const previewHard = calculateSm2SrsMetadata(baseline, 3).intervalDays;
  const previewGood = calculateSm2SrsMetadata(baseline, 4).intervalDays;
  const previewEasy = calculateSm2SrsMetadata(baseline, 5).intervalDays;
  const ratedTodayQuality =
    metadata?.lastReviewedDate === todayKey ? metadata.lastQuality : undefined;
  const displayInterval = Math.min(
    MAX_SM2_INTERVAL_DAYS,
    Math.max(1, metadata?.intervalDays ?? 1)
  );

  return (
    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#E6E0D4] dark:border-[#27272A] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-2">
          <span className="text-[#F97316] dark:text-[#FB923C] font-bold">🧠 THUẬT TOÁN ANKI SM-2:</span>
          <span className="text-[#57534E] dark:text-[#A1A1AA]">
            Hệ số EF hiện tại:{' '}
            <strong className="text-[#1C1917] dark:text-[#F4F4F5]">
              {metadata ? metadata.easinessFactor.toFixed(2) : '2.50'}
            </strong>
          </span>
          <span className="text-[#57534E] dark:text-[#A1A1AA]">
            · Chu kỳ: <strong className="text-[#059669] dark:text-[#34D399]">{displayInterval} ngày</strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="text-[#BE123C] dark:text-[#FDA4AF]">Cần ôn hôm nay: {dueToday}</span>
          <span className="text-[#B45309] dark:text-[#FBBF24]">Chu kỳ 2-5 ngày: {due3Days}</span>
          <span className="text-[#047857] dark:text-[#34D399]">Đã nhớ sâu (&gt;5 ngày): {due7Plus}</span>
          {onResetSchedule && metaList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                onResetSchedule();
              }}
              className="px-2 py-0.5 rounded-lg border border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:border-[#F97316]/60 transition-colors cursor-pointer"
            >
              ↺ Đặt lại SM-2
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(1);
          }}
          className={`p-2.5 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 hover:bg-[#FFE4E6] dark:hover:bg-[#E11D48]/25 border border-[#FDA4AF] dark:border-[#E11D48]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 1 ? 'ring-2 ring-[#E11D48] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#BE123C] dark:text-[#FDA4AF]">
            1. Quên hoàn toàn{ratedTodayQuality === 1 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#9F1239] dark:text-[#FECDD3] mt-0.5">
            Ôn lại &lt; 10 phút (Reset 1d)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(3);
          }}
          className={`p-2.5 rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/15 hover:bg-[#FEF3C7] dark:hover:bg-[#D97706]/25 border border-[#FCD34D] dark:border-[#D97706]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 3 ? 'ring-2 ring-[#D97706] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
            2. Nhớ mang máng{ratedTodayQuality === 3 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#92400E] dark:text-[#FDE68A] mt-0.5">
            Chu kỳ ngắn (+{previewHard} ngày)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(4);
          }}
          className={`p-2.5 rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/15 hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/25 border border-[#FDBA74] dark:border-[#F97316]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 4 ? 'ring-2 ring-[#F97316] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
            3. Nhớ tốt{ratedTodayQuality === 4 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#F97316] dark:text-[#FDBA74] mt-0.5">
            Chu kỳ chuẩn (+{previewGood} ngày)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            onRateQuality(5);
          }}
          className={`p-2.5 rounded-xl bg-[#ECFDF5] dark:bg-[#059669]/15 hover:bg-[#D1FAE5] dark:hover:bg-[#059669]/25 border border-[#6EE7B7] dark:border-[#059669]/40 text-left transition-colors cursor-pointer ${
            ratedTodayQuality === 5 ? 'ring-2 ring-[#059669] ring-offset-1 dark:ring-offset-[#1E1E22]' : ''
          }`}
        >
          <div className="text-xs font-bold text-[#047857] dark:text-[#34D399]">
            4. Phản xạ tức thì{ratedTodayQuality === 5 ? ' ✓' : ''}
          </div>
          <div className="text-[11px] font-mono text-[#059669] dark:text-[#6EE7B7] mt-0.5">
            Nhớ sâu (+{previewEasy} ngày · +15 XP)
          </div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 23. UiverseFormulaSheetDrawer -> Modularized into ./FormulaSheetDrawer.tsx (re-exported above)
// ============================================================================

// ============================================================================
// 24. UiverseIntegrityCertificate — Chứng chỉ Học thuật Minh bạch 3D trên nền Trắng Ngà (v2.0)
// ============================================================================
interface IntegrityCertificateProps {
  fullName: string;
  className: string;
  schoolName: string;
  eloRating: number;
  trustScore: number;
  userId: string;
}

export const UiverseIntegrityCertificate: React.FC<IntegrityCertificateProps> = ({
  fullName,
  className,
  schoolName,
  eloRating,
  trustScore,
  userId,
}) => {
  const [copied, setCopied] = useState(false);
  const certHash = `SHA256-THPT-${userId.slice(-6).toUpperCase()}-ELO${eloRating}-TRUST${trustScore}`;

  const handleCopyHash = () => {
    playMechanicalClick();
    try {
      navigator.clipboard?.writeText(certHash);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="relative rounded-2xl p-6 bg-gradient-to-br from-[#FFFDF9] via-[#FAF7F2] to-[#FFF7ED] dark:from-[#18181B] dark:via-[#1E1E24] dark:to-[#0F172A] border border-[#F97316]/35 shadow-[0_12px_32px_-8px_rgba(2,132,199,0.14)] overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-widest font-semibold text-[#F97316] dark:text-[#FB923C]">
            VERIFIED ACADEMIC INTEGRITY CREDENTIAL · GDPT 2018
          </div>
          <h3 className="text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">{fullName}</h3>
          <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            {/^lớp\b/i.test(className) ? className : `Lớp ${className}`} · {schoolName}
          </p>
        </div>
        <div className="text-right font-mono">
          <div className="text-xs text-[#059669] dark:text-[#34D399] font-bold">TRUST SCORE: {trustScore}%</div>
          <div className="text-sm text-[#B45309] dark:text-[#FBBF24] font-bold mt-0.5">{eloRating} ELO</div>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-[#E6E0D4] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-3">
        <div className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
          Mã định danh chống giả mạo:{' '}
          <span className="text-[#1C1917] dark:text-[#F4F4F5] font-semibold">{certHash}</span>
        </div>
        <button
          type="button"
          onClick={handleCopyHash}
          className="px-3.5 py-1.5 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/20 hover:bg-[#FFEDD5] dark:hover:bg-[#F97316]/30 border border-[#F97316]/40 text-xs font-mono font-semibold text-[#C2410C] dark:text-[#FDBA74] transition-colors cursor-pointer"
        >
          {copied ? '✓ Đã sao chép Hash xác thực' : '📋 Sao chép Mã xác thực SHA-256'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 25. UiverseMoodSelector — Thanh Đánh Giá Biểu Cảm 3D (Interactive Reaction Bar)
// ============================================================================
export interface UiverseMoodSelectorProps {
  rating: 1 | 2 | 3 | 4 | 5;
  moodTag: 'MIND_BLOWN' | 'HAPPY' | 'NEUTRAL' | 'CONFUSED' | 'FRUSTRATED';
  onChange: (
    rating: 1 | 2 | 3 | 4 | 5,
    moodTag: 'MIND_BLOWN' | 'HAPPY' | 'NEUTRAL' | 'CONFUSED' | 'FRUSTRATED'
  ) => void;
}

export const UiverseMoodSelector: React.FC<UiverseMoodSelectorProps> = ({
  rating,
  onChange,
}) => {
  const moods: {
    stars: 1 | 2 | 3 | 4 | 5;
    tag: 'FRUSTRATED' | 'CONFUSED' | 'NEUTRAL' | 'HAPPY' | 'MIND_BLOWN';
    emoji: string;
    label: string;
    activeClass: string;
  }[] = [
    {
      stars: 1,
      tag: 'FRUSTRATED',
      emoji: '😤',
      label: 'Chưa hài lòng',
      activeClass:
        'bg-[#FFF1F2] dark:bg-rose-950/60 border-[#E11D48] dark:border-rose-500 text-[#BE123C] dark:text-[#FB7185] shadow-[0_6px_16px_rgba(225,29,72,0.18)]',
    },
    {
      stars: 2,
      tag: 'CONFUSED',
      emoji: '🤔',
      label: 'Khó hiểu / Lỗi nhỏ',
      activeClass:
        'bg-[#FFFBEB] dark:bg-amber-950/60 border-[#D97706] dark:border-amber-500 text-[#B45309] dark:text-[#FBBF24] shadow-[0_6px_16px_rgba(217,119,6,0.18)]',
    },
    {
      stars: 3,
      tag: 'NEUTRAL',
      emoji: '😊',
      label: 'Ổn định',
      activeClass:
        'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#F97316] dark:border-orange-500 text-[#C2410C] dark:text-[#FB923C] shadow-[0_6px_16px_rgba(2,132,199,0.18)]',
    },
    {
      stars: 4,
      tag: 'HAPPY',
      emoji: '🤩',
      label: 'Rất hữu ích',
      activeClass:
        'bg-[#ECFDF5] dark:bg-emerald-950/60 border-[#059669] dark:border-emerald-500 text-[#047857] dark:text-[#34D399] shadow-[0_6px_16px_rgba(5,150,105,0.18)]',
    },
    {
      stars: 5,
      tag: 'MIND_BLOWN',
      emoji: '🚀',
      label: 'Xuất sắc / Đột phá',
      activeClass:
        'bg-[#FFFBEB] dark:bg-amber-950/60 border-[#D97706] dark:border-amber-500 text-[#92400E] dark:text-[#FCD34D] shadow-[0_8px_20px_rgba(217,119,6,0.22)]',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
      {moods.map((m) => {
        const isSelected = rating === m.stars;
        return (
          <button
            key={m.stars}
            type="button"
            onClick={() => {
              playMechanicalClick();
              onChange(m.stars, m.tag);
            }}
            className={`group flex flex-col items-center justify-center p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
              isSelected
                ? `${m.activeClass} -translate-y-1 scale-[1.03] font-bold`
                : 'bg-[#F5F1E8] dark:bg-[#27272A] border-[#DFD7C8] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:bg-[#FFFDF9] dark:hover:bg-[#3F3F46] hover:border-[#C7B99E] hover:-translate-y-0.5'
            }`}
          >
            <span className="text-2xl transition-transform duration-200 group-hover:scale-110">
              {m.emoji}
            </span>
            <span className="font-mono text-[11px] mt-1 font-bold">
              {m.stars} ★
            </span>
            <span className="text-[11px] text-center leading-tight mt-0.5">
              {m.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

// ============================================================================
// 26. UiverseUpvoteButton — Nút Bình Chọn 3D Có Bộ Đếm Nhảy Số (Tactile Counter)
// ============================================================================
export interface UiverseUpvoteButtonProps {
  count: number;
  active: boolean;
  onToggle: () => void;
}

export const UiverseUpvoteButton: React.FC<UiverseUpvoteButtonProps> = ({
  count,
  active,
  onToggle,
}) => {
  return (
    <button
      type="button"
      onClick={() => {
        playMechanicalClick();
        onToggle();
      }}
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-xs font-bold transition-all duration-150 cursor-pointer select-none shadow-xs hover:shadow-sm active:scale-[0.98] ${
        active
          ? 'bg-[#FFEDD5] dark:bg-[#F97316]/25 border-[#F97316] dark:border-[#FB923C] text-[#C2410C] dark:text-[#FDBA74]'
          : 'bg-[#FFFDF9] dark:bg-[#27272A] border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] hover:bg-[#FAF7F2] dark:hover:bg-[#3F3F46] hover:border-[#F97316]'
      }`}
    >
      <span className="text-xs leading-none">{active ? '▲ Đã đồng tình' : '▲ Đồng tình'}</span>
      <span
        className={`px-2 py-0.5 rounded-md text-[11px] tabular-nums ${
          active
            ? 'bg-[#F97316] text-white'
            : 'bg-[#F3EFE6] dark:bg-[#18181B] text-[#1C1917] dark:text-[#F4F4F5] border border-[#DFD7C8] dark:border-[#3F3F46]'
        }`}
      >
        {count}
      </span>
    </button>
  );
};

// ============================================================================
// 27. UiverseFeedbackCard — Thẻ Góp Ý Cộng Đồng & Phản Hồi Từ Super Admin
// ============================================================================
export interface UiverseFeedbackCardProps {
  id: string;
  authorName: string;
  authorClass: string;
  authorSchool: string;
  authorElo: number;
  authorTrustScore: number;
  isVerifiedLearner: boolean;
  category:
    | 'CURRICULUM_CONTENT'
    | 'FAIRPLAY_ANTICHEAT'
    | 'UI_UX_UIVERSE'
    | 'FEATURE_REQUEST'
    | 'BUG_REPORT';
  subjectName?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  moodTag: 'MIND_BLOWN' | 'HAPPY' | 'NEUTRAL' | 'CONFUSED' | 'FRUSTRATED';
  title: string;
  content: string;
  attachedContext?: {
    route: string;
    seedSignature?: string;
    questionId?: string;
  };
  upvoteCount: number;
  isUpvoted: boolean;
  onToggleUpvote: () => void;
  status: 'OPEN' | 'UNDER_REVIEW' | 'PLANNED' | 'IMPLEMENTED' | 'CLOSED';
  isPinned?: boolean;
  adminOfficialReply?: {
    repliedByEmail: string;
    repliedAt: string;
    message: string;
    rewardedXp: number;
  };
  createdAt: string;
}

export const UiverseFeedbackCard: React.FC<UiverseFeedbackCardProps> = ({
  authorName,
  authorClass,
  authorSchool,
  authorElo,
  authorTrustScore,
  isVerifiedLearner,
  category,
  subjectName,
  rating,
  moodTag,
  title,
  content,
  attachedContext,
  upvoteCount,
  isUpvoted,
  onToggleUpvote,
  status,
  isPinned,
  adminOfficialReply,
  createdAt,
}) => {
  const categoryMeta: Record<
    UiverseFeedbackCardProps['category'],
    { label: string; badgeClass: string }
  > = {
    CURRICULUM_CONTENT: {
      label: '📚 Nội dung SGK & Câu hỏi Cấp THPT',
      badgeClass: 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] border-[#FED7AA] dark:border-[#F97316]/40',
    },
    FAIRPLAY_ANTICHEAT: {
      label: '🛡️ Liêm chính & Thẩm định Bất thường',
      badgeClass: 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#6EE7B7] border-[#A7F3D0] dark:border-[#059669]/40',
    },
    UI_UX_UIVERSE: {
      label: '✨ Giao diện Sứ Ngà & 3D Card',
      badgeClass: 'bg-[#F5F3FF] dark:bg-[#7C3AED]/20 text-[#6D28D9] dark:text-[#C4B5FD] border-[#DDD6FE] dark:border-[#7C3AED]/40',
    },
    FEATURE_REQUEST: {
      label: '💡 Đề xuất Tính năng Mới',
      badgeClass: 'bg-[#FFFBEB] dark:bg-[#D97706]/20 text-[#B45309] dark:text-[#FDE68A] border-[#FDE68A] dark:border-[#D97706]/40',
    },
    BUG_REPORT: {
      label: '🐞 Báo lỗi Kỹ thuật (KaTeX / Python)',
      badgeClass: 'bg-[#FFF1F2] dark:bg-[#E11D48]/20 text-[#BE123C] dark:text-[#FDA4AF] border-[#FECDD3] dark:border-[#E11D48]/40',
    },
  };

  const statusMeta: Record<
    UiverseFeedbackCardProps['status'],
    { label: string; badgeClass: string }
  > = {
    OPEN: {
      label: 'ĐANG MỞ BÌNH CHỌN',
      badgeClass: 'bg-[#F3EFE6] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border-[#DFD7C8] dark:border-[#3F3F46]',
    },
    UNDER_REVIEW: {
      label: '🔍 ADMIN ĐANG THẨM ĐỊNH',
      badgeClass: 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#F97316] dark:text-[#FB923C] border-[#FDBA74] dark:border-[#F97316]/40',
    },
    PLANNED: {
      label: '🗓️ ĐÃ ĐƯA VÀO LỘ TRÌNH',
      badgeClass: 'bg-[#F5F3FF] dark:bg-[#4F46E5]/20 text-[#4F46E5] dark:text-[#A5B4FC] border-[#C4B5FD] dark:border-[#4F46E5]/40',
    },
    IMPLEMENTED: {
      label: '✓ ĐÃ TRIỂN KHAI (+50 XP)',
      badgeClass: 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#059669] dark:text-[#34D399] border-[#6EE7B7] dark:border-[#059669]/40',
    },
    CLOSED: {
      label: 'ĐÃ ĐÓNG / GIẢI ĐÁP',
      badgeClass: 'bg-[#F5F1E8] dark:bg-[#27272A] text-[#78716C] dark:text-[#A1A1AA] border-[#E6E0D4] dark:border-[#3F3F46]',
    },
  };

  const moodDisplay: Record<UiverseFeedbackCardProps['moodTag'], string> = {
    MIND_BLOWN: '🚀 Đột phá',
    HAPPY: '🤩 Hài lòng',
    NEUTRAL: '😊 Ổn định',
    CONFUSED: '🤔 Cần rõ hơn',
    FRUSTRATED: '😤 Cần khắc phục',
  };

  return (
    <div
      className={`rounded-2xl p-6 transition-all duration-200 space-y-4 ${
        isPinned
          ? 'bg-gradient-to-br from-[#FFFDF9] via-[#FFFBEB]/60 to-[#FAF7F2] dark:from-[#18181B] dark:via-[#451A03]/25 dark:to-[#18181B] border-2 border-[#D97706]/50 shadow-[0_12px_32px_-8px_rgba(217,119,6,0.16)]'
          : 'bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-[0_8px_24px_-6px_rgba(120,105,80,0.08)] hover:border-[#D5CBB8] dark:hover:border-[#3F3F46]'
      }`}
    >
      {/* Pin Ribbon */}
      {isPinned && (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#FDE68A] dark:border-[#D97706]/40">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#B45309] dark:text-[#FBBF24] uppercase tracking-wider">
            📌 GÓP Ý TIÊU BIỂU TOÀN CẤP THPT · ĐƯỢC GHIM BỞI BAN QUẢN TRỊ
          </span>
          <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{createdAt}</span>
        </div>
      )}

      {/* Header: Student Profile + Verified Badge + Status */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              {authorName}
            </span>
            <span className="text-xs font-medium text-[#57534E] dark:text-[#A1A1AA]">
              {/^lớp\b/i.test(authorClass) ? authorClass : `Lớp ${authorClass}`} · {authorSchool}
            </span>

          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <UiverseEloBadge elo={authorElo} />
            <UiverseTrustShield score={authorTrustScore} />
            {!isPinned && (
              <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">· {createdAt}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1 rounded-lg border font-mono text-[11px] font-bold ${statusMeta[status].badgeClass}`}
          >
            {statusMeta[status].label}
          </span>
        </div>
      </div>

      {/* Category + Subject + Rating Strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span
          className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${categoryMeta[category].badgeClass}`}
        >
          {categoryMeta[category].label}
        </span>

        {subjectName && (
          <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-xs font-semibold text-[#3F3B36] dark:text-[#D4D4D8]">
            Môn: {subjectName}
          </span>
        )}

        <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] dark:bg-[#D97706]/20 border border-[#FDE68A] dark:border-[#D97706]/40 font-mono text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
          {'★'.repeat(rating)}{'☆'.repeat(5 - rating)} ({rating}.0/5) · {moodDisplay[moodTag]}
        </span>

        {attachedContext?.seedSignature && (
          <span className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/40 font-mono text-[11px] text-[#C2410C] dark:text-[#FDBA74]">
            Mã đề: {attachedContext.seedSignature}
          </span>
        )}
      </div>

      {/* Content Body */}
      <div className="space-y-2">
        <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] leading-snug">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed whitespace-pre-line">
          {content}
        </p>
      </div>

      {/* Official Super Admin Reply Box (Golden Ivory) */}
      {adminOfficialReply && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] dark:bg-[#451A03]/30 border border-[#F59E0B]/40 space-y-1.5 shadow-inner">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-extrabold text-[#B45309] dark:text-[#FBBF24]">
              <span>👑 PHẢN HỒI CHÍNH THỨC TỪ SUPER ADMIN ({adminOfficialReply.repliedByEmail})</span>
            </div>
            <div className="flex items-center gap-2">
              {adminOfficialReply.rewardedXp > 0 && (
                <span className="px-2 py-0.5 rounded bg-[#ECFDF5] dark:bg-[#059669]/20 border border-[#059669]/30 font-mono text-[11px] font-bold text-[#047857] dark:text-[#34D399]">
                  +{adminOfficialReply.rewardedXp} XP Chăm chỉ
                </span>
              )}
              <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                {adminOfficialReply.repliedAt}
              </span>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#3F3B36] dark:text-[#E4E4E7] leading-relaxed">
            {adminOfficialReply.message}
          </p>
        </div>
      )}

      {/* Footer: Upvote Button & Context */}
      <div className="pt-3 border-t border-[#E6E0D4] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <UiverseUpvoteButton
            count={upvoteCount}
            active={isUpvoted}
            onToggle={onToggleUpvote}
          />
          <span className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Bình chọn nếu bạn cũng muốn tính năng / nội dung này được ưu tiên
          </span>
        </div>

        {attachedContext?.route && (
          <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
            Ngữ cảnh: /{attachedContext.route}
            {attachedContext.questionId ? ` · ID câu hỏi: ${attachedContext.questionId}` : ''}
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 28. UiverseCanvaEmailAndProofCard — Bộ Nhận Diện Email & Tải Minh Chứng Chuẩn Canva Edu
// ============================================================================
export interface UiverseCanvaEmailAndProofCardProps {
  email: string;
  teacherFullName: string;
  schoolName: string;
  proofDocType:
    | 'TEACHER_ID_CARD'
    | 'VNEDU_SMAS_SCREENSHOT'
    | 'ASSIGNMENT_DECISION_DOC'
    | 'PEDAGOGY_DEGREE_CONTRACT';
  onChangeDocType: (
    type:
      | 'TEACHER_ID_CARD'
      | 'VNEDU_SMAS_SCREENSHOT'
      | 'ASSIGNMENT_DECISION_DOC'
      | 'PEDAGOGY_DEGREE_CONTRACT'
  ) => void;
  proofImageDataUrl: string;
  onChangeProofImage: (dataUrl: string) => void;
}

export const UiverseCanvaEmailAndProofCard: React.FC<
  UiverseCanvaEmailAndProofCardProps
> = ({
  email,
  teacherFullName,
  schoolName,
  proofDocType,
  onChangeDocType,
  proofImageDataUrl,
  onChangeProofImage,
}) => {
  const cleanEmail = email.trim().toLowerCase();
  const [uploadError, setUploadError] = useState('');
  const [isSanitizing, setIsSanitizing] = useState(false);
  const isEduDomain =
    cleanEmail.endsWith('.edu.vn') ||
    cleanEmail.endsWith('.edu') ||
    cleanEmail.includes('.edu.');

  const generateSampleSvg = (
    docTitle: string,
    badgeColor: string,
    typeKey:
      | 'TEACHER_ID_CARD'
      | 'VNEDU_SMAS_SCREENSHOT'
      | 'ASSIGNMENT_DECISION_DOC'
      | 'PEDAGOGY_DEGREE_CONTRACT'
  ) => {
    playMechanicalClick();
    setUploadError('');
    onChangeDocType(typeKey);
    const displayTeacher = teacherFullName.trim() || 'Thầy/Cô Giáo Viên THPT';
    const displaySchool = schoolName.trim() || 'Trường THPT Chuyên';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420">
      <rect width="720" height="420" rx="20" fill="#FFFDF9" stroke="#D8D0C5" stroke-width="4"/>
      <rect x="20" y="20" width="680" height="72" rx="12" fill="${badgeColor}" fill-opacity="0.1" stroke="${badgeColor}" stroke-opacity="0.35"/>
      <text x="44" y="52" font-family="monospace" font-size="13" font-weight="bold" fill="${badgeColor}">EDUCATOR VERIFICATION PROOF · GDPT 2018</text>
      <text x="44" y="76" font-family="sans-serif" font-size="20" font-weight="bold" fill="#1C1917">${docTitle}</text>
      <line x1="40" y1="118" x2="680" y2="118" stroke="#E6E0D4" stroke-width="2"/>
      <text x="44" y="160" font-family="sans-serif" font-size="15" fill="#57534E">1. Họ và tên Giáo viên giảng dạy:</text>
      <text x="310" y="160" font-family="sans-serif" font-size="16" font-weight="bold" fill="#1C1917">${displayTeacher}</text>
      <text x="44" y="205" font-family="sans-serif" font-size="15" fill="#57534E">2. Đơn vị Trường THPT công tác:</text>
      <text x="310" y="205" font-family="sans-serif" font-size="16" font-weight="bold" fill="#F97316">${displaySchool}</text>
      <text x="44" y="250" font-family="sans-serif" font-size="15" fill="#57534E">3. Năm học &amp; Phân công chuyên môn:</text>
      <text x="310" y="250" font-family="monospace" font-size="15" font-weight="bold" fill="#059669">Năm học 2026 - 2027 · Cấp 3 (THPT)</text>
      <rect x="44" y="285" width="430" height="90" rx="12" fill="#FAF7F2" stroke="#E6E0D4"/>
      <text x="62" y="318" font-family="monospace" font-size="12" fill="#57534E">✓ Tiêu chí 1: Khớp Họ tên Giáo viên trên hệ thống</text>
      <text x="62" y="340" font-family="monospace" font-size="12" fill="#57534E">✓ Tiêu chí 2: Khớp Tên Trường THPT công tác</text>
      <text x="62" y="362" font-family="monospace" font-size="12" fill="#059669">✓ Tiêu chí 3: Minh chứng có hiệu lực năm học 2026 - 2027</text>
      <circle cx="590" cy="330" r="52" fill="#FFF1F2" stroke="#E11D48" stroke-width="3" stroke-dasharray="6,4"/>
      <text x="590" y="324" text-anchor="middle" font-family="monospace" font-size="11" font-weight="bold" fill="#E11D48">XÁC NHẬN</text>
      <text x="590" y="342" text-anchor="middle" font-family="monospace" font-size="10" font-weight="bold" fill="#BE123C">NHÀ TRƯỜNG</text>
    </svg>`;
    onChangeProofImage(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadError('');
    if (!file) return;

    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(file.type)) {
      setUploadError('Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WEBP (chặn file SVG/HTML tải lên trực tiếp).');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Ảnh vượt giới hạn 10MB. Hãy chọn ảnh nhỏ hơn.');
      e.target.value = '';
      return;
    }

    setIsSanitizing(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setIsSanitizing(false);
      setUploadError('Không đọc được ảnh. Chọn ảnh khác.');
    };
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setIsSanitizing(false);
        return;
      }
      const img = new Image();
      img.onerror = () => {
        setIsSanitizing(false);
        setUploadError('Tệp ảnh không hợp lệ hoặc bị hỏng cấu trúc.');
      };
      img.onload = () => {
        try {
          const maxWidth = 800;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const targetWidth = Math.max(1, Math.round(img.width * scale));
          const targetHeight = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setIsSanitizing(false);
            setUploadError('Trình duyệt không hỗ trợ xử lý làm sạch ảnh Canvas.');
            return;
          }
          // Re-render onto Canvas to strip EXIF/GPS metadata completely
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          // Apply diagonal verification watermark
          ctx.save();
          ctx.globalAlpha = 0.2;
          ctx.fillStyle = '#1C1917';
          ctx.font = 'bold 14px monospace';
          ctx.translate(targetWidth / 2, targetHeight / 2);
          ctx.rotate(-Math.PI / 6);
          const watermarkLabel = 'DEEP LEARNING THPT • XÁC THỰC GIÁO VIÊN • CHỐNG SAO CHÉP TRÁI PHÉP';
          for (let y = -targetHeight; y <= targetHeight; y += 72) {
            ctx.fillText(watermarkLabel, -targetWidth, y);
          }
          ctx.restore();

          const sanitizedDataUrl = canvas.toDataURL('image/jpeg', 0.78);
          onChangeProofImage(sanitizedDataUrl);
        } catch {
          setUploadError('Không thể chuẩn hóa và đóng dấu ảnh minh chứng.');
        } finally {
          setIsSanitizing(false);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-2xl p-4 bg-[#FAF7F2] dark:bg-[#1E1E22] border border-[#E6E0D4] dark:border-[#27272A] space-y-4">
      {/* Dynamic Email Domain Recognition Banner */}
      {cleanEmail.includes('@') && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium leading-relaxed ${
            isEduDomain
              ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border-[#059669]/40 text-[#065F46] dark:text-[#6EE7B7]'
              : 'bg-[#FFF7ED] dark:bg-[#F97316]/15 border-[#F97316]/40 text-[#C2410C] dark:text-[#FDBA74]'
          }`}
        >
          {isEduDomain ? (
            <span>
              ⚡ <strong>Nhận diện Email Tổ chức Giáo dục:</strong> Hồ sơ của Thầy/Cô được gắn cờ{' '}
              <code className="font-mono font-bold">INSTITUTION_FAST_TRACK</code> ưu tiên duyệt
              nhanh!
            </span>
          ) : (
            <span>
              ✓ <strong>Email hợp lệ (Xác thực Sư phạm):</strong> Hệ thống chấp nhận mọi
              Email cá nhân (<code className="font-mono">@gmail.com, @outlook.com...</code>) kèm
              ảnh chụp giấy tờ xác nhận giảng dạy để Super Admin{' '}
              <code className="font-mono font-bold">quantri.deeplearning@thpt-fpt.edu.vn</code> xét duyệt 3 tiêu chí.
            </span>
          )}
        </div>
      )}

      {/* Proof Document Type Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block">
          Loại giấy tờ minh chứng Sư phạm (Thể hiện rõ: Họ tên + Trường THPT + Năm học):
        </label>
        <select
          aria-label="Chọn loại giấy tờ minh chứng sư phạm"
          value={proofDocType}
          onChange={(e) => onChangeDocType(e.target.value as any)}
          className="w-full rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
        >
          <option value="TEACHER_ID_CARD">
            🪪 Thẻ Giáo viên / Thẻ Viên chức nhà trường THPT
          </option>
          <option value="VNEDU_SMAS_SCREENSHOT">
            💻 Ảnh chụp màn hình Sổ điểm điện tử (vnEdu / SMAS / CSDL Ngành)
          </option>
          <option value="ASSIGNMENT_DECISION_DOC">
            📜 Quyết định phân công giảng dạy Cấp 3 (THPT) có dấu mộc
          </option>
          <option value="PEDAGOGY_DEGREE_CONTRACT">
            🎓 Bằng Đại học Sư phạm / Hợp đồng giảng dạy THPT
          </option>
        </select>
      </div>

      {/* File Upload + Sample Proof Templates */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-xs hover:border-[#F97316] hover:bg-[#FFF7ED] dark:hover:bg-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer transition-all">
            <span>{isSanitizing ? '⏳ Đang xóa EXIF & Đóng dấu...' : '📤 Tải Ảnh Minh Chứng Từ Máy Tính'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
            Tự động lọc EXIF, nén ≤800px & đóng dấu chống sao chép (JPG/PNG/WEBP ≤10MB)
          </span>
        </div>

        {uploadError && (
          <div className="p-2.5 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs font-semibold text-[#BE123C] dark:text-[#FDA4AF]">
            ⚠️ {uploadError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              generateSampleSvg(
                'THẺ VIÊN CHỨC & GIÁO VIÊN THPT',
                '#059669',
                'TEACHER_ID_CARD'
              )
            }
            className="p-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#ECFDF5] dark:hover:bg-[#059669]/20 border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#059669] text-[11px] font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            🪪 Mẫu 1: Thẻ Giáo Viên THPT
          </button>
          <button
            type="button"
            onClick={() =>
              generateSampleSvg(
                'SỔ ĐIỂM ĐIỆN TỬ VNEDU / SMAS CẤP THPT',
                '#F97316',
                'VNEDU_SMAS_SCREENSHOT'
              )
            }
            className="p-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#FFF7ED] dark:hover:bg-[#F97316]/20 border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[11px] font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            💻 Mẫu 2: Ảnh Sổ Điểm vnEdu/SMAS
          </button>
          <button
            type="button"
            onClick={() =>
              generateSampleSvg(
                'QUYẾT ĐỊNH PHÂN CÔNG CHUYÊN MÔN CẤP THPT',
                '#D97706',
                'ASSIGNMENT_DECISION_DOC'
              )
            }
            className="p-2 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] hover:bg-[#FFFBEB] dark:hover:bg-[#D97706]/20 border border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#D97706] text-[11px] font-semibold text-[#1C1917] dark:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            📜 Mẫu 3: Quyết Định Phân Công
          </button>
        </div>
      </div>

      {/* Preview Box */}
      {proofImageDataUrl && (
        <div className="p-3 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#059669] dark:text-[#34D399] font-bold">
            <span>✓ BẢN XEM TRƯỚC ẢNH MINH CHỨNG SƯ PHẠM ĐÍNH KÈM:</span>
            <span>Sẵn sàng gửi tới fptcute@gmail.com</span>
          </div>
          <img
            src={proofImageDataUrl}
            alt="Ảnh minh chứng sư phạm Giáo viên"
            className="w-full max-h-48 object-contain rounded-lg border border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#121214]"
          />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 29. UiverseClassroomInviteTicket — Vé Mời Tham Gia Lớp Học 3D Kèm QR SVG
// ============================================================================
export interface UiverseClassroomInviteTicketProps {
  inviteCode: string;
  className: string;
  schoolName: string;
  teacherFullName: string;
  studentCount: number;
}

export const UiverseClassroomInviteTicket: React.FC<
  UiverseClassroomInviteTicketProps
> = ({ inviteCode, className, schoolName, teacherFullName, studentCount }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    playMechanicalClick();
    try {
      navigator.clipboard?.writeText(inviteCode);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="rounded-2xl p-5 bg-gradient-to-br from-[#FFFDF9] via-[#FAF7F2] to-[#FFF7ED] dark:from-[#18181B] dark:via-[#1E1E24] dark:to-[#0F172A] border-2 border-[#F97316]/40 shadow-[0_10px_28px_-8px_rgba(2,132,199,0.15)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] font-mono text-[11px] font-bold">
          <span>🎟️ VÉ MỜI LỚP HỌC CẤP 3 (THPT) · INVITE CODE</span>
        </div>
        <h3 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
          {className}
        </h3>
        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
          {schoolName} · GV: <strong>{teacherFullName}</strong> · Sĩ số:{' '}
          <strong className="text-[#059669] dark:text-[#34D399]">{studentCount} học sinh</strong>
        </p>
      </div>

      <div className="flex items-center gap-3 self-stretch sm:self-auto justify-between sm:justify-end bg-[#FFFDF9] dark:bg-[#27272A] p-3 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46]">
        <div className="text-right">
          <div className="text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA] uppercase">
            Mã tham gia lớp
          </div>
          <div className="font-mono text-xl font-extrabold text-[#F97316] dark:text-[#FB923C] tracking-wider">
            {inviteCode}
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyCode}
          className="px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] shadow-xs hover:border-[#F97316] hover:bg-[#FFF7ED] dark:hover:bg-[#3F3F46] active:scale-[0.98] font-mono text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer transition-all"
        >
          {copied ? '✓ Đã chép mã' : '📋 Copy Mã'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 30. UiverseAdminCanvaReviewCard — Thẻ Kiểm Duyệt 3 Tiêu Chí Canva Cho fptcute@gmail.com
// ============================================================================
export interface UiverseAdminCanvaReviewCardProps {
  application: {
    id: string;
    fullName: string;
    email: string;
    emailDomainType: 'INSTITUTION_DOMAIN' | 'PERSONAL_EMAIL_WITH_PROOF';
    phoneNumber: string;
    schoolName: string;
    provinceCity: string;
    primarySubjectId: string;
    assignedClassNames: string[];
    yearsOfExperience: number;
    proofDocType: string;
    proofImageDataUrl: string;
    portfolioOrNote: string;
    canvaThreePointCheck: {
      fullNameMatched: boolean;
      schoolNameMatched: boolean;
      activeAcademicYearVerified: boolean;
    };
    status: string;
    submittedAt: string;
    reviewedByAdminEmail?: string;
    reviewedAt?: string;
    adminReviewFeedback?: string;
  };
  onDecision: (
    decision: 'VERIFIED_EDUCATOR' | 'NEEDS_MORE_INFO' | 'REJECTED',
    feedbackMessage: string,
    threePointCheck: {
      fullNameMatched: boolean;
      schoolNameMatched: boolean;
      activeAcademicYearVerified: boolean;
    }
  ) => void;
}

export const UiverseAdminCanvaReviewCard: React.FC<
  UiverseAdminCanvaReviewCardProps
> = ({ application, onDecision }) => {
  const [check1, setCheck1] = useState(
    application.canvaThreePointCheck.fullNameMatched
  );
  const [check2, setCheck2] = useState(
    application.canvaThreePointCheck.schoolNameMatched
  );
  const [check3, setCheck3] = useState(
    application.canvaThreePointCheck.activeAcademicYearVerified
  );
  const [zoomed, setZoomed] = useState(false);
  const [feedbackText, setFeedbackText] = useState(
    application.adminReviewFeedback ||
      'Đã xác minh đầy đủ 3 tiêu chí Sư phạm THPT. Chào mừng Thầy/Cô!'
  );

  const statusBadge = {
    PENDING_REVIEW: 'bg-[#FFFBEB] dark:bg-[#D97706]/20 text-[#B45309] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#D97706]/40',
    VERIFIED_EDUCATOR: 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399] border-[#A7F3D0] dark:border-[#059669]/40',
    NEEDS_MORE_INFO: 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] border-[#FED7AA] dark:border-[#F97316]/40',
    REJECTED: 'bg-[#FFF1F2] dark:bg-[#E11D48]/20 text-[#BE123C] dark:text-[#FDA4AF] border-[#FECDD3] dark:border-[#E11D48]/40',
  }[application.status] || 'bg-[#F3EFE6] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border-[#D8D0C5] dark:border-[#3F3F46]';

  return (
    <div className="rounded-2xl p-6 bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-[0_8px_24px_-6px_rgba(120,105,80,0.08)] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              {application.fullName}
            </span>
            <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
              ({application.email})
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-md border font-mono text-[11px] font-bold ${
                application.emailDomainType === 'INSTITUTION_DOMAIN'
                  ? 'bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399] border-[#A7F3D0] dark:border-[#059669]/40'
                  : 'bg-[#FFF7ED] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] border-[#FED7AA] dark:border-[#F97316]/40'
              }`}
            >
              {application.emailDomainType === 'INSTITUTION_DOMAIN'
                ? '⚡ EMAIL TRƯỜNG (.EDU)'
                : '📧 EMAIL CÁ NHÂN + MINH CHỨNG'}
            </span>
          </div>
          <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Trường: <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{application.schoolName}</strong> (
            {application.provinceCity}) · Kinh nghiệm: {application.yearsOfExperience} năm ·
            Lớp phụ trách: <strong>{application.assignedClassNames.join(', ')}</strong>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-lg border font-mono text-xs font-extrabold ${statusBadge}`}
        >
          {application.status}
        </span>
      </div>

      {/* Grid: Left Proof Image Inspector + Right 3-Point Educator Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2">
          <div className="flex items-center justify-between text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
            <span>LOẠI MINH CHỨNG: {application.proofDocType}</span>
            <button
              type="button"
              onClick={() => setZoomed(!zoomed)}
              className="px-2 py-0.5 rounded bg-[#FFEDD5] dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] cursor-pointer"
            >
              {zoomed ? '🔍 Thu nhỏ' : '🔍 Phóng to soi dấu mộc'}
            </button>
          </div>
          <div className="overflow-hidden rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B]">
            <img
              src={application.proofImageDataUrl}
              alt={`Minh chứng của ${application.fullName}`}
              className={`w-full object-contain transition-transform duration-300 ${
                zoomed ? 'scale-125 py-4' : 'max-h-52'
              }`}
            />
          </div>
          <p className="text-xs text-[#3F3B36] dark:text-[#D4D4D8] italic">
            Ghi chú từ Giáo viên: "{application.portfolioOrNote}"
          </p>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-3">
            <div className="font-mono text-xs font-extrabold text-[#B45309] dark:text-[#FBBF24]">
              🛡️ BẢNG KIỂM ĐỊNH 3 TIÊU CHÍ SƯ PHẠM CẤP THPT:
            </div>

            <UiverseSvgCheckbox
              checked={check1}
              onChange={setCheck1}
              label={`Tiêu chí 1: Khớp Họ tên Giáo viên (${application.fullName})`}
            />
            <UiverseSvgCheckbox
              checked={check2}
              onChange={setCheck2}
              label={`Tiêu chí 2: Khớp Tên Trường THPT công tác (${application.schoolName})`}
            />
            <UiverseSvgCheckbox
              checked={check3}
              onChange={setCheck3}
              label="Tiêu chí 3: Minh chứng có dấu xác nhận / hiệu lực năm học 2026 - 2027"
            />
          </div>

          <UiverseFloatingInput
            label="Ghi chú thẩm định của Super Admin fptcute@gmail.com..."
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <UiverseMagicButton
              variant="emerald"
              size="sm"
              onClick={() =>
                onDecision('VERIFIED_EDUCATOR', feedbackText, {
                  fullNameMatched: check1,
                  schoolNameMatched: check2,
                  activeAcademicYearVerified: check3,
                })
              }
            >
              ✓ Phê Duyệt & Mở Khóa Quyền Giáo Viên
            </UiverseMagicButton>

            <UiverseNeoBrutalButton
              accent="amber"
              size="sm"
              onClick={() =>
                onDecision(
                  'NEEDS_MORE_INFO',
                  feedbackText ||
                    'Ảnh chụp minh chứng bị lóa góc, nhờ Thầy/Cô chụp rõ nét hơn giúp Ban Quản Trị nhé!',
                  {
                    fullNameMatched: check1,
                    schoolNameMatched: check2,
                    activeAcademicYearVerified: check3,
                  }
                )
              }
            >
              📸 Yêu Cầu Bổ Sung Ảnh Rõ Hơn
            </UiverseNeoBrutalButton>

            <UiverseNeoBrutalButton
              accent="rose"
              size="sm"
              onClick={() =>
                onDecision('REJECTED', feedbackText || 'Hồ sơ chưa hợp lệ.', {
                  fullNameMatched: check1,
                  schoolNameMatched: check2,
                  activeAcademicYearVerified: check3,
                })
              }
            >
              ✕ Từ Chối Hồ Sơ
            </UiverseNeoBrutalButton>
          </div>
        </div>
      </div>
    </div>
  );
};

