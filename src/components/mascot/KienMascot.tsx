import React, { useEffect, useState } from 'react';
import './KienMascot.css';

export type KienExpression =
  | 'neutral'
  | 'wave'
  | 'guide'
  | 'think'
  | 'hint'
  | 'praise'
  | 'encourage'
  | 'surprise'
  | 'wink'
  | 'worry'
  | 'celebrate'
  | 'sleep';

export const KIEN_EXPRESSION_LABELS: Record<KienExpression, string> = {
  neutral: 'Sẵn sàng học',
  wave: 'Chào bạn mới!',
  guide: 'Bước tiếp theo',
  think: 'Đang suy nghĩ...',
  hint: 'Có gợi ý hay!',
  praise: 'Tuyệt vời lắm!',
  encourage: 'Thử lại nhé!',
  surprise: 'Bất ngờ chưa!',
  wink: 'Mẹo nhỏ nè',
  worry: 'Sắp hết giờ rồi',
  celebrate: 'Phá đảo!',
  sleep: 'Nghỉ ngơi chút...',
};

export const KIEN_EXPRESSION_CYCLE: KienExpression[] = [
  'wave',
  'guide',
  'think',
  'hint',
  'praise',
  'wink',
  'celebrate',
  'encourage',
];

const EXPRESSION_SPRITES: Record<KienExpression, string> = {
  neutral: 'neutral', wave: 'neutral', guide: 'reading', think: 'magnifier',
  hint: 'reading', praise: 'heart', encourage: 'determined', surprise: 'confused',
  wink: 'whistling', worry: 'panicked', celebrate: 'excited', sleep: 'sleep',
};
export interface KienMascotProps {
  expression?: KienExpression;
  size?: number;
  animate?: boolean;
  interactive?: boolean;
  headOnly?: boolean;
  speech?: string;
  className?: string;
  onExpressionChange?: (next: KienExpression) => void;
}

export const KienMascot: React.FC<KienMascotProps> = ({
  expression = 'wave', size = 96, animate = true, interactive = false,
  headOnly = false, speech, className = '', onExpressionChange,
}) => {
  const [localExpr, setLocalExpr] = useState<KienExpression>(expression);
  useEffect(() => setLocalExpr(expression), [expression]);

  const nextExpression = () => {
    const index = KIEN_EXPRESSION_CYCLE.indexOf(localExpr);
    const next = KIEN_EXPRESSION_CYCLE[(index + 1) % KIEN_EXPRESSION_CYCLE.length];
    setLocalExpr(next);
    onExpressionChange?.(next);
  };

  const frameSize = { width: size, height: headOnly ? Math.round(size * 0.87) : Math.round(size * 1.04) };
  const label = `Bạn đồng hành: ${KIEN_EXPRESSION_LABELS[localExpr]}. Bấm để đổi tư thế.`;

  return (
    <div className={`kien-companion ${animate ? 'kien-companion--animated' : ''} ${className}`}>
      <span className="kien-companion__avatar-wrap" style={frameSize}>
        {interactive ? (
          <button type="button" className="kien-companion__avatar" onClick={nextExpression} aria-label={label} title={KIEN_EXPRESSION_LABELS[localExpr]}>
            <img src={`/assets/companion/${EXPRESSION_SPRITES[localExpr]}.png?v=clean2`} alt="Bạn đồng hành" draggable={false} className="kien-companion__portrait" />
          </button>
        ) : (
          <img src={`/assets/companion/${EXPRESSION_SPRITES[localExpr]}.png?v=clean2`} alt="Bạn đồng hành" draggable={false} className="kien-companion__portrait" />
        )}

      </span>
      {speech && <div className="kien-companion__speech">{speech}</div>}
    </div>
  );
};

// ============================================================================
// 4-FRAME DEEPTRACK ACHIEVEMENT BADGE SVG
// ============================================================================
export const AchievementBadgeSvg: React.FC<{
  code: string;
  group: 'learning' | 'practice' | 'consistency' | 'community';
  earned?: boolean;
  size?: number;
}> = ({ code, group, earned = false, size = 44 }) => {
  const renderFrame = () => {
    switch (group) {
      case 'learning':
        return <circle cx={24} cy={24} r={20} />;
      case 'practice':
        return <path d="M24 4 40 10v13c0 10-6.5 17-16 21C14.5 40 8 33 8 23V10Z" />;
      case 'consistency':
        return <path d="M24 4 41.3 14v20L24 44 6.7 34V14Z" />;
      case 'community':
        return <rect x={5} y={5} width={38} height={38} rx={12} />;
    }
  };

  const renderGlyph = () => {
    switch (code) {
      case 'first-checkin':
        return (
          <>
            <path d="M24 34V23" />
            <path d="M24 26c-6 0-9-3-9-9 6 0 9 3 9 9ZM24 23c0-5 3-8 8-8 0 5-3 8-8 8Z" />
          </>
        );
      case 'first-pass':
        return (
          <>
            <circle cx={24} cy={24} r={9.5} />
            <circle cx={24} cy={24} r={3.5} />
          </>
        );
      case 'steady-four-weeks':
        return (
          <>
            <path d="M24 35c-4.5 0-7.5-3-7.5-7.5 0-5 4-7 5.5-12.5 3.5 3 9.5 6.5 9.5 12.5 0 4.5-3 7.5-7.5 7.5Z" />
            <path d="M24 35c-1.8 0-3-1.3-3-3.2 0-2.3 3-4.3 3-4.3s3 2 3 4.3c0 1.9-1.2 3.2-3 3.2Z" />
          </>
        );
      case 'twentyfive-practices':
        return <path d="M14.5 33h6v-6h6v-6h6v-6h2" />;
      case 'helpful-five':
        return (
          <>
            <circle cx={19.5} cy={19} r={3.5} />
            <circle cx={29} cy={19} r={3.5} />
            <path d="M13 32c0-4 3-6.5 6.5-6.5S26 28 26 32M24.6 26.4c1.3-.6 2.8-.9 4.4-.9 3.5 0 6.5 2.5 6.5 6.5" />
          </>
        );
      case 'perfect-practice':
      default:
        return <path d="M24 14.5 26.5 21l7 .3-5.5 4.4 1.9 6.8L24 28.6l-5.9 3.9 1.9-6.8-5.5-4.4 7-.3Z" />;
    }
  };

  return (
    <svg
      className={`dt-badge dt-badge-${group} ${earned ? 'is-earned' : 'is-locked'}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g className="badge-frame">{renderFrame()}</g>
      <g className="badge-ring" transform="translate(24 24) scale(.8) translate(-24 -24)">
        {renderFrame()}
      </g>
      <g className="badge-glyph">{renderGlyph()}</g>
    </svg>
  );
};
