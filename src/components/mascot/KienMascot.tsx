import React, { useEffect, useState, useMemo } from 'react';
import { useReducedMotion } from 'motion/react';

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

const INK = '#1E293B';
const EYE = '#0F172A';
const WHITE = '#FFFFFF';
const PLATE = '#FFEDD5';
const BLUE = '#0066B2';
const GOLD = '#FACC15';

interface EyePose {
  open: number;
  shape: 'round' | 'happy';
  x: number;
  y: number;
  scale: number;
}

interface ArmPose {
  rotate: number;
  reach: number;
  bend: number;
  hand: 'fist' | 'thumb' | 'point';
  hold: '' | 'notebook' | 'notebook-check';
}

interface KienPoseState {
  root: { x: number; y: number; rotate: number; sx: number; sy: number };
  body: { y: number };
  head: { x: number; y: number; rotate: number };
  antennaL: number;
  antennaR: number;
  glow: number;
  eyeL: EyePose;
  eyeR: EyePose;
  brows: number;
  browL: { y: number; rotate: number };
  browR: { y: number; rotate: number };
  mouth: 'smile' | 'grin' | 'talk' | 'open' | 'hmm' | 'warm' | 'smirk' | 'wobble' | 'sleep';
  armL: ArmPose;
  armR: ArmPose;
  accent: '' | 'sparkle' | 'dots' | 'idea' | 'drop' | 'zzz';
  accentAmount: number;
  badge: number;
}

const NEUTRAL_POSE: KienPoseState = {
  root: { x: 0, y: 0, rotate: 0, sx: 1, sy: 1 },
  body: { y: 0 },
  head: { x: 0, y: 0, rotate: 0 },
  antennaL: 0,
  antennaR: 0,
  glow: 0,
  eyeL: { open: 1, shape: 'round', x: 0, y: 0, scale: 1 },
  eyeR: { open: 1, shape: 'round', x: 0, y: 0, scale: 1 },
  brows: 0,
  browL: { y: 0, rotate: 0 },
  browR: { y: 0, rotate: 0 },
  mouth: 'smile',
  armL: { rotate: 0, reach: 1, bend: 0, hand: 'fist', hold: '' },
  armR: { rotate: 0, reach: 1, bend: 0, hand: 'fist', hold: '' },
  accent: '',
  accentAmount: 0,
  badge: 0,
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};
const pulse = (t: number, start: number, len: number) =>
  t < start || t > start + len ? 0 : Math.sin((Math.PI * (t - start)) / len);
const settle = (t: number, duration: number, tail = 0.35) =>
  clamp01((duration - t) / tail);
const swing = (t: number, period: number) => Math.sin((2 * Math.PI * t) / period);
const fmt = (n: number) => {
  const v = Math.round(n * 100) / 100;
  return Object.is(v, -0) ? '0' : String(v);
};

function clonePose(p: KienPoseState): KienPoseState {
  return {
    root: { ...p.root },
    body: { ...p.body },
    head: { ...p.head },
    antennaL: p.antennaL,
    antennaR: p.antennaR,
    glow: p.glow,
    eyeL: { ...p.eyeL },
    eyeR: { ...p.eyeR },
    brows: p.brows,
    browL: { ...p.browL },
    browR: { ...p.browR },
    mouth: p.mouth,
    armL: { ...p.armL },
    armR: { ...p.armR },
    accent: p.accent,
    accentAmount: p.accentAmount,
    badge: p.badge,
  };
}

function buildSettledPose(expr: KienExpression): KienPoseState {
  const p = clonePose(NEUTRAL_POSE);
  switch (expr) {
    case 'guide':
      p.head.rotate = -3;
      p.eyeL.x = -4;
      p.eyeR.x = -4;
      p.armL.rotate = -49;
      break;
    case 'think':
      p.head.rotate = -5;
      p.eyeL = { ...p.eyeL, x: -3, y: -5 };
      p.eyeR = { ...p.eyeR, x: -3, y: -5 };
      p.brows = 1;
      p.browL.y = -3;
      p.browR.rotate = -6;
      p.mouth = 'hmm';
      p.antennaL = -4;
      p.armL = { ...p.armL, rotate: -88, reach: 0.75, hold: 'notebook' };
      p.armR = { ...p.armR, rotate: -100, reach: 0.95, bend: 10 };
      p.accent = 'dots';
      p.accentAmount = 1;
      break;
    case 'hint':
      p.head.rotate = 3;
      p.eyeL = { ...p.eyeL, x: 2, y: -3 };
      p.eyeR = { ...p.eyeR, x: 2, y: -3 };
      p.brows = 1;
      p.browL.y = -3;
      p.browR.y = -3;
      p.mouth = 'talk';
      p.glow = 1;
      p.antennaR = 6;
      p.armR = { rotate: -95, reach: 2.4, bend: -6, hand: 'point', hold: '' };
      p.accent = 'idea';
      p.accentAmount = 1;
      break;
    case 'praise':
      p.head.rotate = 4;
      p.eyeL.shape = 'happy';
      p.eyeR.shape = 'happy';
      p.mouth = 'grin';
      p.armL = { ...p.armL, rotate: -88, reach: 0.75, hold: 'notebook-check' };
      p.armR = { ...p.armR, rotate: -66, reach: 1.7, hand: 'thumb' };
      p.accent = 'sparkle';
      p.accentAmount = 0.8;
      break;
    case 'encourage':
      p.head.rotate = 6;
      p.eyeL = { ...p.eyeL, x: -1, y: 1 };
      p.eyeR = { ...p.eyeR, x: -1, y: 1 };
      p.brows = 1;
      p.browL = { rotate: 5, y: -1 };
      p.browR = { rotate: 5, y: -1 };
      p.mouth = 'warm';
      p.armL = { ...p.armL, rotate: -91, reach: 0.65 };
      p.armR = { ...p.armR, rotate: -54, reach: 1.1, bend: -4 };
      break;
    case 'surprise':
      p.eyeL.scale = 1.15;
      p.eyeR.scale = 1.15;
      p.brows = 1;
      p.browL.y = -4;
      p.browR.y = -4;
      p.mouth = 'open';
      p.antennaL = -10;
      p.antennaR = 10;
      p.armL.reach = 1.2;
      p.armR = { ...p.armR, rotate: -75, reach: 1.85 };
      break;
    case 'wink':
      p.head.rotate = 5;
      p.eyeR.shape = 'happy';
      p.brows = 1;
      p.browL.y = -2;
      p.browR.y = 2;
      p.mouth = 'smirk';
      p.armR = { ...p.armR, rotate: -50, reach: 1.5, hand: 'thumb' };
      break;
    case 'worry':
      p.eyeL.x = -3;
      p.eyeR.x = -3;
      p.brows = 1;
      p.browL = { rotate: 10, y: -2 };
      p.browR = { rotate: 10, y: -2 };
      p.mouth = 'wobble';
      p.antennaL = -4;
      p.antennaR = 4;
      p.armR = { ...p.armR, rotate: -63, reach: 0.75, bend: 4 };
      p.accent = 'drop';
      p.accentAmount = 1;
      break;
    case 'celebrate':
      p.eyeL.shape = 'happy';
      p.eyeR.shape = 'happy';
      p.mouth = 'grin';
      p.antennaL = -8;
      p.antennaR = 8;
      p.armL = { ...p.armL, rotate: 11, reach: 1.69 };
      p.armR = { ...p.armR, rotate: -93.5, reach: 2.78, bend: -4 };
      p.accent = 'sparkle';
      p.accentAmount = 1;
      break;
    case 'sleep':
      p.head = { x: 0, y: 4, rotate: 7 };
      p.eyeL.open = 0;
      p.eyeR.open = 0;
      p.mouth = 'sleep';
      p.antennaL = -14;
      p.antennaR = 12;
      p.armL = { ...p.armL, rotate: -91, reach: 0.65 };
      p.armR = { ...p.armR, rotate: 18, reach: 1.1 };
      p.accent = 'zzz';
      p.accentAmount = 1;
      break;
    default:
      break;
  }
  return p;
}

function computeAnimatedPose(expr: KienExpression, t: number, shouldBlink: boolean): KienPoseState {
  const p = buildSettledPose(expr);
  switch (expr) {
    case 'wave': {
      const cycle = t % 2.4;
      if (cycle < 1.5) {
        const on = smooth(cycle / 0.15) * settle(cycle, 1.5, 0.4);
        p.armL.rotate += 16 * swing(cycle, 0.5) * on;
        p.head.rotate -= 3 * on;
        p.antennaR += 6 * swing(cycle, 0.5) * on;
        if (cycle < 1.2) p.mouth = 'grin';
      }
      break;
    }
    case 'guide': {
      const cycle = t % 2.2;
      if (cycle < 1.0) {
        p.armL.reach += 0.08 * (pulse(cycle, 0.15, 0.3) + pulse(cycle, 0.5, 0.3));
        p.head.rotate -= 2 * pulse(cycle, 0.1, 0.6);
      }
      break;
    }
    case 'think': {
      const cycle = t % 2.6;
      p.accentAmount = 0.45 + 0.55 * clamp01((cycle - 0.1) / 1.1);
      p.eyeL.x -= 2 * pulse(cycle, 0.3, 0.9);
      p.eyeR.x -= 2 * pulse(cycle, 0.3, 0.9);
      p.head.rotate += 2 * Math.sin((Math.PI * 2 * t) / 2.6);
      break;
    }
    case 'hint': {
      const cycle = t % 2.4;
      const ring = settle(cycle, 1.6, 0.6);
      p.antennaL += 8 * swing(cycle, 0.35) * ring;
      p.antennaR -= 8 * swing(cycle, 0.35) * ring;
      p.glow = 0.55 + 0.45 * Math.abs(Math.sin((Math.PI * t) / 0.8));
      break;
    }
    case 'praise': {
      const cycle = t % 2.4;
      p.head.y += 3.5 * pulse(cycle, 0.1, 0.4) + 2.5 * pulse(cycle, 0.5, 0.4);
      p.badge = pulse(cycle, 0.2, 0.8);
      break;
    }
    case 'celebrate': {
      const hop = Math.abs(Math.sin((Math.PI * t) / 0.7));
      p.root.y -= 10 * hop;
      p.armL.rotate += 7 * swing(t, 0.7);
      p.armR.rotate -= 7 * swing(t, 0.7);
      break;
    }
    case 'sleep': {
      p.body.y += 1.5 * Math.sin((2 * Math.PI * t) / 2.4);
      p.head.y += 1.5 * Math.sin((2 * Math.PI * t) / 2.4 - 0.5);
      p.accentAmount = 0.65 + 0.35 * Math.cos((2 * Math.PI * t) / 2.4);
      break;
    }
    default: {
      p.body.y += 1.2 * Math.sin((2 * Math.PI * t) / 3.2);
      break;
    }
  }

  // Subtle idle blink every 3.6s
  if (shouldBlink) {
    const blinkCycle = t % 3.6;
    if (blinkCycle > 3.44) {
      const k = Math.sin((Math.PI * (blinkCycle - 3.44)) / 0.16);
      if (p.eyeL.shape === 'round') p.eyeL.open *= 1 - clamp01(k);
      if (p.eyeR.shape === 'round') p.eyeR.open *= 1 - clamp01(k);
    }
  }
  return p;
}

const mixColor = (from: string, to: string, k: number) => {
  if (k <= 0.01) return from;
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const clamped = clamp01(k);
  return (
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(ch(from, i) + (ch(to, i) - ch(from, i)) * clamped)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};

function ArmSvg({ arm, side }: { arm: ArmPose; side: 'left' | 'right' }) {
  const spec =
    side === 'left'
      ? {
          shoulder: [88, 162] as [number, number],
          curve: [
            [-23, -10],
            [-36, -27],
            [-42, -44],
          ] as [number, number][],
          hand: [-44, -47] as [number, number],
        }
      : {
          shoulder: [172, 162] as [number, number],
          curve: [
            [14, 6],
            [24, 14],
            [30, 22],
          ] as [number, number][],
          hand: [30, 22] as [number, number],
        };

  const [sx, sy] = spec.shoulder;
  const rad = (arm.rotate * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const end = spec.curve[2];
  const length = Math.hypot(end[0], end[1]) || 1;
  const nx = -end[1] / length;
  const ny = end[0] / length;

  const at = ([x, y]: [number, number], bend = 0): [number, number] => {
    const px = (x + nx * bend) * arm.reach;
    const py = (y + ny * bend) * arm.reach;
    return [sx + px * c - py * s, sy + px * s + py * c];
  };

  const p0 = at(spec.curve[0], arm.bend * 0.8);
  const p1 = at(spec.curve[1], arm.bend * 0.6);
  const p2 = at(end, 0);
  const [hx, hy] = at(spec.hand, 0);
  const d = `M${sx} ${sy}C${fmt(p0[0])} ${fmt(p0[1])} ${fmt(p1[0])} ${fmt(p1[1])} ${fmt(p2[0])} ${fmt(p2[1])}`;

  return (
    <g>
      <path d={d} stroke={INK} strokeWidth={18} strokeLinecap="round" />
      <path d={d} stroke={WHITE} strokeWidth={10} strokeLinecap="round" />
      {arm.hold && (
        <g transform={`translate(${fmt(hx)} ${fmt(hy - 24)}) rotate(-8)`}>
          <rect x={-17} y={-22} width={34} height={42} rx={5} fill={BLUE} stroke={INK} strokeWidth={4} />
          <rect x={-12} y={-17} width={25} height={31} rx={2} fill={WHITE} />
          <path d="M-7 -10H8M-7 -3H8M-7 4H8" stroke="#CBD5E1" strokeWidth={2.5} strokeLinecap="round" />
          <path d="M-9 -26V-18M0 -26V-18M9 -26V-18" stroke={INK} strokeWidth={3} strokeLinecap="round" />
          {arm.hold === 'notebook-check' && (
            <path
              d="M-6 0L-1 6L9 -9"
              stroke="#0DB14B"
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </g>
      )}
      {(arm.hand === 'thumb' || arm.hand === 'point') && (
        <rect
          x={hx - 5.5}
          y={hy - 30}
          width={11}
          height={20}
          rx={5.5}
          fill={WHITE}
          stroke={INK}
          strokeWidth={4}
        />
      )}
      <circle cx={hx} cy={hy} r={15} fill={WHITE} stroke={INK} strokeWidth={5} />
    </g>
  );
}

function EyeSvg({ pose, cx, cy }: { pose: EyePose; cx: number; cy: number }) {
  const x = cx + pose.x;
  const y = cy + pose.y;
  const s = pose.scale;

  if (pose.shape === 'happy') {
    return (
      <path
        d={`M${fmt(x - 13)} ${fmt(y + 5)}Q${fmt(x)} ${fmt(y - 13)} ${fmt(x + 13)} ${fmt(y + 5)}`}
        stroke={EYE}
        strokeWidth={5.5}
        strokeLinecap="round"
      />
    );
  }
  if (pose.open <= 0.14) {
    return (
      <path
        d={`M${fmt(x - 13)} ${fmt(y + 3)}Q${fmt(x)} ${fmt(y + 9)} ${fmt(x + 13)} ${fmt(y + 3)}`}
        stroke={INK}
        strokeWidth={5}
        strokeLinecap="round"
      />
    );
  }

  const rx = 16 * s;
  const ry = 19 * s * pose.open;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={EYE} />
      <circle cx={x - 5 * s} cy={y - 7 * s * pose.open} r={6 * s * Math.min(1, pose.open + 0.25)} fill={WHITE} />
    </g>
  );
}

function MouthSvg({ type }: { type: KienPoseState['mouth'] }) {
  switch (type) {
    case 'grin':
      return (
        <g>
          <path d="M117 118C121 134 139 134 143 118Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d="M124 129Q130 124 136 129Q130 132 124 129Z" fill="#FB7185" />
        </g>
      );
    case 'talk':
      return (
        <path d="M122 120C125 129 135 129 138 120Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      );
    case 'open':
      return <ellipse cx={130} cy={125} rx={5.5} ry={7} fill={INK} />;
    case 'hmm':
      return <path d="M123 124Q131 121 138 125" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    case 'warm':
      return <path d="M118 120C124 129 136 129 142 120" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    case 'smirk':
      return <path d="M121 122C127 128 136 127 141 119" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    case 'wobble':
      return <path d="M121 125Q125.5 121 130 125T139 125" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 'sleep':
      return <ellipse cx={130} cy={124} rx={3.5} ry={3} fill={INK} />;
    default:
      return <path d="M120 121C125 128 135 128 140 121" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
  }
}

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
  expression = 'wave',
  size = 96,
  animate = true,
  interactive = false,
  headOnly = false,
  speech,
  className = '',
  onExpressionChange,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [localExpr, setLocalExpr] = useState<KienExpression>(expression);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setLocalExpr(expression);
  }, [expression]);

  useEffect(() => {
    if (!animate || shouldReduceMotion) {
      setElapsed(0);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setElapsed((now - start) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animate, shouldReduceMotion, localExpr]);

  const pose = useMemo(() => {
    if (!animate || shouldReduceMotion) return buildSettledPose(localExpr);
    return computeAnimatedPose(localExpr, elapsed, true);
  }, [animate, shouldReduceMotion, localExpr, elapsed]);

  const tipColor = mixColor(BLUE, GOLD, pose.glow);
  const bodyTransform = pose.body.y ? `translate(0 ${fmt(pose.body.y)})` : undefined;
  const headTransform = `translate(${fmt(pose.head.x)} ${fmt(pose.head.y + pose.body.y)}) rotate(${fmt(pose.head.rotate)} 130 150)`;
  const rootTransform = `translate(${fmt(pose.root.x)} ${fmt(pose.root.y)}) rotate(${fmt(pose.root.rotate)} 130 248) translate(130 248) scale(${fmt(pose.root.sx)} ${fmt(pose.root.sy)}) translate(-130 -248)`;

  const handleCycle = () => {
    if (!interactive) return;
    const idx = KIEN_EXPRESSION_CYCLE.indexOf(localExpr);
    const next = KIEN_EXPRESSION_CYCLE[(idx + 1) % KIEN_EXPRESSION_CYCLE.length];
    setLocalExpr(next);
    onExpressionChange?.(next);
  };

  return (
    <div
      className={`inline-flex items-center gap-2.5 select-none ${interactive ? 'cursor-pointer group' : ''} ${className}`}
      onClick={interactive ? handleCycle : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Linh vật Kiến: ${KIEN_EXPRESSION_LABELS[localExpr]}. Bấm để đổi biểu cảm.` : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCycle();
              }
            }
          : undefined
      }
      title={interactive ? `${KIEN_EXPRESSION_LABELS[localExpr]} (Bấm để tương tác với Kiến)` : undefined}
    >
      <svg
        width={size}
        height={headOnly ? Math.round(size * 0.87) : Math.round(size * 1.04)}
        viewBox={headOnly ? '35 0 190 165' : '0 0 260 270'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`shrink-0 drop-shadow-[0_6px_14px_rgba(243,112,33,0.18)] transition-transform ${
          interactive ? 'group-hover:scale-105' : ''
        }`}
      >
        <g transform={rootTransform}>
          {/* Backpack */}
          <g transform={bodyTransform}>
            <rect x={85} y={135} width={90} height={65} rx={22} fill="#0DB14B" stroke={INK} strokeWidth={5} />
          </g>

          {/* Antennae */}
          <g transform={headTransform}>
            <g transform={pose.antennaL ? `rotate(${fmt(pose.antennaL)} 98 55)` : undefined}>
              <path d="M98 55L86 24" stroke={INK} strokeWidth={5.5} strokeLinecap="round" />
              <rect
                x={75}
                y={12}
                width={18}
                height={22}
                rx={6}
                transform="rotate(-18 75 12)"
                fill={tipColor}
                stroke={INK}
                strokeWidth={4.5}
              />
            </g>
            <g transform={pose.antennaR ? `rotate(${fmt(pose.antennaR)} 162 55)` : undefined}>
              <path d="M162 55L172 22" stroke={INK} strokeWidth={5.5} strokeLinecap="round" />
              <rect
                x={163}
                y={10}
                width={18}
                height={22}
                rx={6}
                transform="rotate(16 163 10)"
                fill={tipColor}
                stroke={INK}
                strokeWidth={4.5}
              />
            </g>
          </g>

          {/* Headphones */}
          <g transform={headTransform}>
            <rect x={40} y={88} width={24} height={44} rx={12} fill="#0DB14B" stroke={INK} strokeWidth={5} />
            <rect x={196} y={88} width={24} height={44} rx={12} fill="#0DB14B" stroke={INK} strokeWidth={5} />
          </g>

          {/* Left Arm */}
          <g transform={bodyTransform}>
            <ArmSvg arm={pose.armL} side="left" />
          </g>

          {/* Legs */}
          {!headOnly && (
            <g>
              <rect x={95} y={205} width={30} height={32} rx={8} fill="#D97706" stroke={INK} strokeWidth={5} />
              <path d="M85 242C85 232 96 228 110 228H126V248H85V242Z" fill={WHITE} stroke={INK} strokeWidth={5} />
              <rect x={135} y={205} width={30} height={32} rx={8} fill="#D97706" stroke={INK} strokeWidth={5} />
              <path d="M175 242C175 232 164 228 150 228H134V248H175V242Z" fill={WHITE} stroke={INK} strokeWidth={5} />
            </g>
          )}

          {/* Torso & FPT Mini Badge */}
          <g transform={bodyTransform}>
            <path
              d="M88 152C88 145 94 140 102 140H158C166 140 172 145 172 152L176 210H84L88 152Z"
              fill="#F37021"
              stroke={INK}
              strokeWidth={5}
            />
            <g transform={`translate(146 168.5) scale(${fmt(1 + 0.28 * pose.badge)}) translate(-146 -168.5)`}>
              <rect x={130} y={160} width={32} height={17} rx={4} fill={WHITE} stroke={INK} strokeWidth={2.4} />
              <g transform="translate(146 168.5) skewX(-14)">
                <path d="M-9.8 -4.2 H-4.6 V2.6 A2.2 2.2 0 0 1 -6.8 4.8 H-12.0 V-2.0 A2.2 2.2 0 0 1 -9.8 -4.2 Z" fill="#0066B2" />
                <path d="M-1.3 -6.0 H3.7 V3.6 A2.4 2.4 0 0 1 1.3 6.0 H-3.7 V-3.6 A2.4 2.4 0 0 1 -1.3 -6.0 Z" fill="#F37021" />
                <path d="M6.8 -3.6 H12.0 V3.0 A2.2 2.2 0 0 1 9.8 5.2 H4.6 V-1.4 A2.2 2.2 0 0 1 6.8 -3.6 Z" fill="#0DB14B" />
              </g>
            </g>
          </g>

          {/* Head + Face */}
          <g transform={headTransform}>
            <rect x={56} y={46} width={148} height={110} rx={52} fill="#F37021" stroke={INK} strokeWidth={5} />
            <rect x={70} y={72} width={120} height={68} rx={34} fill={PLATE} stroke="#EA580C" strokeWidth={2} />
            <EyeSvg pose={pose.eyeL} cx={102} cy={105} />
            <EyeSvg pose={pose.eyeR} cx={158} cy={105} />
            {pose.brows > 0.05 && (
              <g opacity={pose.brows}>
                <path
                  d={`M92 ${fmt(80 + pose.browL.y)}Q102 ${fmt(76 + pose.browL.y)} 112 ${fmt(80 + pose.browL.y)}`}
                  stroke={INK}
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  transform={`rotate(${fmt(-pose.browL.rotate)} 102 ${fmt(79 + pose.browL.y)})`}
                />
                <path
                  d={`M148 ${fmt(80 + pose.browR.y)}Q158 ${fmt(76 + pose.browR.y)} 168 ${fmt(80 + pose.browR.y)}`}
                  stroke={INK}
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  transform={`rotate(${fmt(pose.browR.rotate)} 158 ${fmt(79 + pose.browR.y)})`}
                />
              </g>
            )}
            <MouthSvg type={pose.mouth} />
          </g>

          {/* Right Arm */}
          <g transform={bodyTransform}>
            <ArmSvg arm={pose.armR} side="right" />
          </g>

          {/* Contextual Accents */}
          {pose.accent === 'sparkle' && pose.accentAmount > 0.05 && (
            <g opacity={pose.accentAmount}>
              <path d="M18 34Q18 44 28 44Q18 44 18 54Q18 44 8 44Q18 44 18 34Z" fill={GOLD} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
              <path d="M240 25Q240 34 249 34Q240 34 240 43Q240 34 231 34Q240 34 240 25Z" fill={GOLD} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
            </g>
          )}
          {pose.accent === 'dots' && pose.accentAmount > 0.05 && (
            <g transform={headTransform}>
              <circle cx={198} cy={58} r={3} fill={WHITE} stroke={INK} strokeWidth={2.5} opacity={clamp01(pose.accentAmount * 2)} />
              <circle cx={209} cy={44} r={4.5} fill={WHITE} stroke={INK} strokeWidth={2.5} opacity={clamp01(pose.accentAmount * 1.5)} />
              <circle cx={223} cy={29} r={6} fill={WHITE} stroke={INK} strokeWidth={2.5} opacity={pose.accentAmount} />
            </g>
          )}
          {pose.accent === 'idea' && pose.accentAmount > 0.05 && (
            <g transform={headTransform} opacity={pose.accentAmount}>
              <path d="M161 10L154 3M176 1V-7M191 10L198 3" stroke="#F59E0B" strokeWidth={4} strokeLinecap="round" />
            </g>
          )}
          {pose.accent === 'drop' && pose.accentAmount > 0.05 && (
            <g transform={headTransform} opacity={pose.accentAmount}>
              <path d="M214 58C218 64 220 67 220 70A6 6 0 0 1 208 70C208 67 210 64 214 58Z" fill="#7DD3FC" stroke={INK} strokeWidth={2.5} />
            </g>
          )}
          {pose.accent === 'zzz' && pose.accentAmount > 0.05 && (
            <g transform={headTransform} opacity={pose.accentAmount}>
              <path d="M196 40H206L196 50H206" stroke={INK} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
              <path d="M212 18H226L212 32H226" stroke={INK} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )}
        </g>
      </svg>

      {speech && (
        <div className="relative px-3.5 py-2 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] shadow-xs text-xs text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
          {speech}
        </div>
      )}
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
