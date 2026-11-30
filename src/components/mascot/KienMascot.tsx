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

const FoxScholarSvg: React.FC<{ expr: KienExpression; headOnly: boolean }> = ({ expr, headOnly }) => {
  const isSleep = expr === 'sleep';
  const isWink = expr === 'wink';
  const isPraise = expr === 'praise' || expr === 'celebrate';
  const isWorry = expr === 'worry';
  const isSurprise = expr === 'surprise';
  const isThink = expr === 'think';

  const renderEyes = () => {
    if (isSleep) {
      return (
        <g stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M40 53q5 4 10 0" />
          <path d="M70 53q5 4 10 0" />
        </g>
      );
    }
    if (isPraise) {
      return (
        <g stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M40 54q5-6 10 0" />
          <path d="M70 54q5-6 10 0" />
        </g>
      );
    }
    if (isWink) {
      return (
        <g>
          <circle cx="45" cy="52" r="4.6" fill="#1C1917" />
          <circle cx="46.6" cy="50.4" r="1.6" fill="#FFFDF9" />
          <path d="M69 53q5-5 10 0" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </g>
      );
    }
    if (isSurprise) {
      return (
        <g>
          <circle cx="45" cy="52" r="5.6" fill="#1C1917" />
          <circle cx="46.8" cy="50" r="2" fill="#FFFDF9" />
          <circle cx="75" cy="52" r="5.6" fill="#1C1917" />
          <circle cx="76.8" cy="50" r="2" fill="#FFFDF9" />
        </g>
      );
    }
    return (
      <g>
        <circle cx="45" cy={isThink ? 50.5 : 52} r="4.5" fill="#1C1917" />
        <circle cx="46.5" cy={isThink ? 49 : 50.5} r="1.5" fill="#FFFDF9" />
        <circle cx="75" cy={isThink ? 50.5 : 52} r="4.5" fill="#1C1917" />
        <circle cx="76.5" cy={isThink ? 49 : 50.5} r="1.5" fill="#FFFDF9" />
      </g>
    );
  };

  const renderMouth = () => {
    if (isSurprise) {
      return <ellipse cx="60" cy="65.5" rx="3.4" ry="4.2" fill="#9A3412" stroke="#1C1917" strokeWidth="1.6" />;
    }
    if (isWorry) {
      return <path d="M54 66q3-3 6 0t6 0" fill="none" stroke="#1C1917" strokeWidth="2.1" strokeLinecap="round" />;
    }
    if (isThink) {
      return <path d="M56 65.5h8" stroke="#1C1917" strokeWidth="2.1" strokeLinecap="round" />;
    }
    if (isSleep) {
      return <circle cx="60" cy="65.5" r="2.2" fill="#EA580C" opacity="0.8" />;
    }
    return (
      <path
        d={isPraise ? 'M52 63q8 7 16 0' : 'M54 63.5q6 5 12 0'}
        fill={isPraise ? '#FB7185' : 'none'}
        stroke="#1C1917"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    );
  };

  const renderProps = () => {
    switch (expr) {
      case 'hint':
        return (
          <g className="fox-prop-float" transform="translate(86, 12)">
            <circle cx="10" cy="10" r="9.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
            <path d="M10 4.5v5.5m0 3.2v.4" stroke="#D97706" strokeWidth="2.3" strokeLinecap="round" />
            <path d="M3 10h2m12 0h2m-9-7V1m5.5 3.5 1.4-1.4M4.5 4.5 3.1 3.1" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'think':
        return (
          <g className="fox-prop-float" transform="translate(86, 14)">
            <circle cx="6" cy="14" r="2.2" fill="#FFEDD5" stroke="#EA580C" strokeWidth="1.4" />
            <circle cx="12" cy="8" r="4" fill="#FFFDF9" stroke="#EA580C" strokeWidth="1.6" />
            <text x="10.2" y="10.4" fontSize="6" fontWeight="800" fill="#EA580C">?</text>
          </g>
        );
      case 'praise':
        return (
          <g className="fox-prop-float" transform="translate(85, 13)">
            <path
              d="M11 19.5s-7.5-4.7-7.5-10A4.2 4.2 0 0 1 11 6.8a4.2 4.2 0 0 1 7.5 2.7c0 5.3-7.5 10-7.5 10Z"
              fill="#F43F5E"
              stroke="#9F1239"
              strokeWidth="1.4"
            />
          </g>
        );
      case 'celebrate':
        return (
          <g>
            {/* Graduation cap tilted cheerfully */}
            <g transform="translate(60, 14) rotate(-6) translate(-60, -14)">
              <polygon points="60,8 84,16 60,24 36,16" fill="#1C1917" stroke="#F97316" strokeWidth="1.6" />
              <path d="M47 20v6c0 3 26 3 26 0v-6" fill="#292524" stroke="#1C1917" strokeWidth="1.4" />
              <path d="M81 17v9" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
              <circle cx="81" cy="27" r="2.2" fill="#FBBF24" />
            </g>
            <path d="M22 24l2-4 2 4 4 2-4 2-2 4-2-4-4-2Z" fill="#FBBF24" />
            <path d="M98 28l1.6-3.2 1.6 3.2 3.2 1.6-3.2 1.6-1.6 3.2-1.6-3.2-3.2-1.6Z" fill="#FB923C" />
          </g>
        );
      case 'sleep':
        return (
          <g className="fox-prop-float" fill="#EA580C" fontFamily="monospace" fontWeight="800">
            <text x="86" y="28" fontSize="11">Z</text>
            <text x="95" y="19" fontSize="8.5" opacity="0.8">z</text>
          </g>
        );
      case 'worry':
        return (
          <path
            className="fox-prop-float"
            d="M90 36c3 4 4.5 6.8 4.5 9a4.5 4.5 0 0 1-9 0c0-2.2 1.5-5 4.5-9Z"
            fill="#38BDF8"
            stroke="#0284C7"
            strokeWidth="1.4"
          />
        );
      case 'surprise':
        return (
          <text className="fox-prop-float" x="88" y="28" fontSize="16" fontWeight="900" fill="#EA580C">
            !
          </text>
        );
      case 'wink':
        return (
          <path
            className="fox-prop-float"
            d="M89 27V17l9-2.2v10M89 27a2.8 2.8 0 1 1-2.8-2.8A2.8 2.8 0 0 1 89 27Zm9-2.2a2.8 2.8 0 1 1-2.8-2.8 2.8 2.8 0 0 1 2.8 2.8Z"
            fill="none"
            stroke="#EA580C"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'guide':
        return (
          <g className="fox-prop-float" transform="translate(82, 72)">
            <rect x="0" y="0" width="22" height="16" rx="3" fill="#FFFDF9" stroke="#1C1917" strokeWidth="1.8" />
            <path d="M11 2v12M4 5h4M4 9h4M14 5h4M14 9h4" stroke="#F97316" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <svg
      viewBox={headOnly ? '10 8 100 84' : '8 6 106 116'}
      className="kien-companion__portrait"
      role="img"
      aria-label="Linh vật Cáo Cam Học Giả UniKnow"
    >
      <defs>
        <linearGradient id="foxCoat" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="foxScarf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>

      {!headOnly && (
        <>
          {/* Fluffy Tail */}
          <g className="fox-tail">
            <path
              d="M84 98c15-3 22-17 15-26-5-6-13-1-16 8-3 8-4 14 1 18Z"
              fill="url(#foxCoat)"
              stroke="#1C1917"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M96 71c4 3 4 9 0 13-3-2-5-6-3-10 1-1.5 2-2.5 3-3Z"
              fill="#FFFDF9"
            />
          </g>

          {/* Torso & Belly */}
          <path
            d="M36 82c0-7 10-12 24-12s24 5 24 12l4 24c1 6-4 10-10 10H42c-6 0-11-4-10-10l4-24Z"
            fill="url(#foxCoat)"
            stroke="#1C1917"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <ellipse cx="60" cy="98" rx="14" ry="13" fill="#FFFDF9" />

          {/* Teal Scholar Scarf */}
          <path
            d="M37 76c14 7 32 7 46 0l3 8c-16 8-36 8-52 0l3-8Z"
            fill="url(#foxScarf)"
            stroke="#1C1917"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M66 82l8 16-8 3-5-16Z"
            fill="#0F766E"
            stroke="#1C1917"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Paws (waving if 'wave' or 'celebrate') */}
          {expr === 'wave' || expr === 'celebrate' ? (
            <g className="fox-paw-wave">
              <ellipse cx="26" cy="70" rx="6.5" ry="9" transform="rotate(-24 26 70)" fill="url(#foxCoat)" stroke="#1C1917" strokeWidth="2.2" />
              <circle cx="24" cy="66" r="2.2" fill="#FFFDF9" />
            </g>
          ) : (
            <ellipse cx="34" cy="92" rx="6" ry="8" transform="rotate(14 34 92)" fill="url(#foxCoat)" stroke="#1C1917" strokeWidth="2.2" />
          )}
          <ellipse cx="86" cy="92" rx="6" ry="8" transform="rotate(-14 86 92)" fill="url(#foxCoat)" stroke="#1C1917" strokeWidth="2.2" />
        </>
      )}

      {/* Fox Ears */}
      <path d="M28 44 21 15l24 14Z" fill="url(#foxCoat)" stroke="#1C1917" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M29.5 39 25.5 21 40 29Z" fill="#FEF3C7" />
      <path d="M92 44 99 15 75 29Z" fill="url(#foxCoat)" stroke="#1C1917" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M90.5 39 94.5 21 80 29Z" fill="#FEF3C7" />

      {/* Fox Head */}
      <path
        d="M24 52c0-17 16-28 36-28s36 11 36 28c0 15-15 24-36 24S24 67 24 52Z"
        fill="url(#foxCoat)"
        stroke="#1C1917"
        strokeWidth="2.5"
      />

      {/* Cream Fox Cheeks Mask */}
      <path
        d="M26 55c7-6 18-3 24 4 4 4 6 5 10 5s6-1 10-5c6-7 17-10 24-4-3 13-16 20-34 20S29 68 26 55Z"
        fill="#FFFDF9"
      />

      {/* Soft Blush & Eyebrows */}
      <ellipse cx="36" cy="61" rx="4.5" ry="2.4" fill="#FB7185" opacity="0.45" />
      <ellipse cx="84" cy="61" rx="4.5" ry="2.4" fill="#FB7185" opacity="0.45" />
      {expr === 'encourage' && (
        <g stroke="#1C1917" strokeWidth="2.2" strokeLinecap="round">
          <path d="M39 42l10 3" />
          <path d="M81 42l-10 3" />
        </g>
      )}
      {isWorry && (
        <g stroke="#1C1917" strokeWidth="2" strokeLinecap="round">
          <path d="M39 44l9-3" />
          <path d="M81 44l-9-3" />
        </g>
      )}

      {/* Eyes & Scholar Glasses */}
      {renderEyes()}
      <g fill="none" stroke="#1C1917" strokeWidth="2">
        <circle cx="45" cy="52" r="10.5" fill="#FFFDF9" fillOpacity="0.14" />
        <circle cx="75" cy="52" r="10.5" fill="#FFFDF9" fillOpacity="0.14" />
        <path d="M55.5 52h9" strokeLinecap="round" />
      </g>

      {/* Nose & Mouth */}
      <ellipse cx="60" cy="59.5" rx="3.4" ry="2.4" fill="#1C1917" />
      {renderMouth()}

      {/* Expression Props */}
      {renderProps()}
    </svg>
  );
};

export const KienMascot: React.FC<KienMascotProps> = ({
  expression = 'wave',
  size = 96,
  animate = true,
  interactive = false,
  headOnly = false,
  speech,
  className = '',
  onExpressionChange,
}) => {
  const [localExpr, setLocalExpr] = useState<KienExpression>(expression);
  useEffect(() => setLocalExpr(expression), [expression]);

  const nextExpression = () => {
    const index = KIEN_EXPRESSION_CYCLE.indexOf(localExpr);
    const next = KIEN_EXPRESSION_CYCLE[(index + 1) % KIEN_EXPRESSION_CYCLE.length];
    setLocalExpr(next);
    onExpressionChange?.(next);
  };

  const frameSize = {
    width: size,
    height: headOnly ? Math.round(size * 0.87) : Math.round(size * 1.04),
  };
  const label = `Linh vật Cáo Cam: ${KIEN_EXPRESSION_LABELS[localExpr]}. Bấm để đổi tư thế.`;

  return (
    <div className={`kien-companion ${animate ? 'kien-companion--animated' : ''} ${className}`}>
      <span className="kien-companion__avatar-wrap" style={frameSize}>
        {interactive ? (
          <button
            type="button"
            className="kien-companion__avatar"
            onClick={nextExpression}
            aria-label={label}
            title={KIEN_EXPRESSION_LABELS[localExpr]}
          >
            <FoxScholarSvg expr={localExpr} headOnly={headOnly} />
          </button>
        ) : (
          <FoxScholarSvg expr={localExpr} headOnly={headOnly} />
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
