import React, { useState, useRef, useId } from 'react';
import { playMechanicalClick } from '../../utils/soundEffects';
import { MathFormula, RichMathText } from './MathFormula';

// ============================================================================
// 3. UiverseSpotlightBentoCard — Thẻ Bento Trắng Ngà Ngọc Trai + Ánh nắng ấm
// ============================================================================
export interface SpotlightBentoCardProps {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  enableTilt?: boolean;
  onClick?: () => void;
}

export const UiverseSpotlightBentoCard: React.FC<SpotlightBentoCardProps> = ({
  children,
  className = '',
  spotlightColor = 'rgba(249, 115, 22, 0.06)',
  enableTilt = false,
  onClick,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});

  const canHoverTilt =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHoverTilt) return;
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
      const rotateX = ((y - centerY) / centerY) * -2.5;
      const rotateY = ((x - centerX) / centerX) * 2.5;
      setTiltStyle({
        transform: `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
      });
    }
  };

  const handleMouseLeave = () => {
    if (enableTilt && canHoverTilt) {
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
export interface FloatingInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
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
    { text: 'Rất mạnh', color: 'bg-[#059669]', textCol: 'text-[#059669] dark:text-[#34D399]' },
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
export interface ArmorToggleProps {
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
export interface SvgCheckboxProps {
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
            ? 'bg-[#F97316] border-[#F97316] shadow-[0_4px_12px_rgba(249,115,22,0.22)]'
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
export interface HexagonRadioProps {
  label: 'A' | 'B' | 'C' | 'D';
  text: string;
  latex?: string;
  selected: boolean;
  disabled?: boolean;
  isCorrectAnswer?: boolean;
  isWrongSelection?: boolean;
  shortcutHint?: string;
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
  shortcutHint,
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
      'border-[#F97316] bg-[#FFF7ED] dark:bg-[#F97316]/16 shadow-[0_6px_18px_rgba(249,115,22,0.14)]';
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
      className={`relative w-full text-left p-4 rounded-xl border overflow-hidden flex items-center gap-4 cursor-pointer disabled:cursor-default group transition-colors duration-150 ${borderStyle}`}
    >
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

      {selected ? (
        <span className="text-xs font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] shrink-0">
          ĐÃ CHỌN
        </span>
      ) : shortcutHint ? (
        <kbd className="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-md border border-[#DFD7C8] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#27272A] text-[11px] font-mono text-[#686259] dark:text-[#A1A1AA] shrink-0">
          {shortcutHint}
        </kbd>
      ) : null}
    </button>
  );
};

// ============================================================================
// 9. UiverseFlipFlashcard — Thẻ Học Tập 3D Giấy Mỹ Thuật Trắng Sữa
// ============================================================================
export interface FlipFlashcardProps {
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
        <div
          className="uiverse-backface-hidden absolute inset-0 rounded-2xl bg-gradient-to-br from-[#FFFDF9] to-[#F5F0E6] dark:from-[#1E1E24] dark:to-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] p-6 flex flex-col justify-between hover:border-[#F97316]/60"
          style={{ boxShadow: '0 14px 32px -10px rgba(120, 105, 80, 0.14)' }}
        >
          <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#A1A1AA]">
            <span className="font-medium">{frontTitle}</span>
            <span className="font-mono font-semibold text-[#C2410C] dark:text-[#FB923C]">NHẤN ĐỂ LẬT 3D ↻</span>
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

        <div
          className="uiverse-backface-hidden uiverse-rotate-y-180 absolute inset-0 rounded-2xl bg-gradient-to-br from-[#FFF7ED] via-[#FFFDF9] to-[#FAF7F2] dark:from-[#27272A] dark:via-[#18181B] dark:to-[#202024] border border-[#F97316]/45 dark:border-[#FB923C]/40 p-6 flex flex-col justify-between"
          style={{ boxShadow: '0 16px 36px -10px rgba(249, 115, 22, 0.16)' }}
        >
          <div className="flex items-center justify-between text-xs text-[#C2410C] dark:text-[#FB923C]">
            <span className="font-semibold">{backTitle}</span>
            <span className="font-mono font-semibold">ĐÁP ÁN & CÔNG THỨC ↺</span>
          </div>
          <div className="my-auto space-y-3 text-center">
            <p className="text-sm text-[#3F3B36] dark:text-[#E4E4E7] leading-relaxed">
              <RichMathText text={backExplanation} />
            </p>
            {backLatex && (
              <div className="py-2.5 px-4 rounded-xl bg-[#FFFDF9] dark:bg-[#27272A] border border-[#F97316]/40 dark:border-[#FB923C]/40 inline-block text-[#C2410C] dark:text-[#FDBA74] shadow-sm">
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
    colorClass = 'text-[#C2410C] dark:text-[#FB923C]';
  } else if (elo >= 1400) {
    tierName = 'Giỏi';
    colorClass = 'text-[#7C3AED] dark:text-[#C4B5FD]';
  } else if (elo >= 1300) {
    tierName = 'Khá giỏi';
    colorClass = 'text-[#059669] dark:text-[#34D399]';
  } else if (elo >= 1200) {
    tierName = 'Khá';
    colorClass = 'text-[#B45309] dark:text-[#FBBF24]';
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
    colorClass = 'text-[#B45309] dark:text-[#FBBF24]';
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
// 25. UiverseMoodSelector — Thanh Đánh Giá Biểu Cảm (Interactive Reaction Bar)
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
        'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#F97316] dark:border-orange-500 text-[#C2410C] dark:text-[#FB923C] shadow-[0_6px_16px_rgba(249,115,22,0.18)]',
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
                ? `${m.activeClass} -translate-y-0.5 scale-[1.02] font-bold`
                : 'bg-[#F5F1E8] dark:bg-[#27272A] border-[#DFD7C8] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8] hover:bg-[#FFFDF9] dark:hover:bg-[#3F3F46] hover:border-[#C7B99E] hover:-translate-y-0.5'
            }`}
          >
            <span className="text-2xl transition-transform duration-200 group-hover:scale-105">
              {m.emoji}
            </span>
            <span className="font-mono text-[11px] mt-1 font-bold tabular-nums">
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
