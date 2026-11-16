// Kiến rig: the code-drawn DeepTrack robot split into named, transformable parts.
// Pure module: no DOM, no timers, no randomness. The web app and the Remotion
// film both call kienPose(expression, t) and get the same frame for the same input.

export const KIEN_VIEWBOX = '0 0 260 270';

const INK = '#1E293B', EYE = '#0F172A', WHITE = '#FFFFFF', PLATE = '#FFEDD5', BLUE = '#0066B2', GOLD = '#FACC15';

// Neutral pose: every part at rest. Rendering it reproduces the original robot.
const NEUTRAL = {
  root: {x: 0, y: 0, rotate: 0, sx: 1, sy: 1}, // pivot: between the feet (130, 248)
  body: {y: 0},                                // torso bob; legs stay planted
  head: {x: 0, y: 0, rotate: 0},               // pivot: neck (130, 150)
  antennaL: 0, antennaR: 0, glow: 0,           // degrees around each stem base; glow lights the tips
  eyeL: {open: 1, shape: 'round', x: 0, y: 0, scale: 1, lid: 0},
  eyeR: {open: 1, shape: 'round', x: 0, y: 0, scale: 1, lid: 0},
  brows: 0, browL: {y: 0, rotate: 0}, browR: {y: 0, rotate: 0}, // rotate > 0 lifts the inner end
  mouth: 'smile',
  armL: {rotate: 0, reach: 1, bend: 0, hand: 'fist', hold: ''}, // hold: '' | 'notebook' | 'notebook-check'
  armR: {rotate: 0, reach: 1, bend: 0, hand: 'fist', hold: ''},
  legL: {x: 0, y: 0, rotate: 0}, legR: {x: 0, y: 0, rotate: 0}, // pivots: hips (110, 205), (150, 205)
  badge: 0,
  accent: '', accentAmount: 0
};

const clone = value => JSON.parse(JSON.stringify(value));
const merge = (base, patch = {}) => {
  const out = clone(base);
  for (const [key, value] of Object.entries(patch)) out[key] = value && typeof value === 'object' ? {...out[key], ...value} : value;
  return out;
};
const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
// 0 → 1 → 0 hump between start and start + length.
const pulse = (t, start, length) => t < start || t > start + length ? 0 : Math.sin(Math.PI * (t - start) / length);
// 1 while the gesture runs, easing to 0 over the last `tail` seconds.
const settle = (t, duration, tail = 0.35) => clamp01((duration - t) / tail);
const swing = (t, period) => Math.sin(2 * Math.PI * t / period);

// Each expression: a settled pose plus a finite motion that mutates a copy of it.
// The motion must leave the pose unchanged once t >= duration.
const DEFS = {
  neutral: {label: 'Bình thường', use: 'Trạng thái nghỉ, giống hệt Kiến cũ.', duration: 0, pose: {}},
  wave: {
    label: 'Chào · vẫy tay', use: 'Lần đầu mở trang, chào buổi học mới.', duration: 1.5, pose: {},
    motion(p, t) {
      const on = smooth(t / 0.15) * settle(t, 1.5, 0.4);
      p.armL.rotate += 16 * swing(t, 0.5) * on;
      p.head.rotate -= 3 * on;
      p.antennaR += 6 * swing(t, 0.5) * on;
      if (t < 1.2) p.mouth = 'grin';
    }
  },
  guide: {
    label: 'Chỉ hướng', use: 'Chỉ sang việc nên làm tiếp theo.', duration: 1,
    pose: {head: {rotate: -3}, eyeL: {x: -4}, eyeR: {x: -4}, armL: {rotate: -49}},
    motion(p, t) {
      p.armL.reach += 0.08 * (pulse(t, 0.15, 0.3) + pulse(t, 0.5, 0.3));
      p.head.rotate -= 2 * pulse(t, 0.1, 0.6);
    }
  },
  think: {
    label: 'Suy nghĩ', use: 'Đang chờ AI trả lời, đang đọc bài của em.', duration: 1.6,
    pose: {head: {rotate: -5}, eyeL: {x: -3, y: -5}, eyeR: {x: -3, y: -5}, brows: 1, browL: {y: -3}, browR: {rotate: -6}, mouth: 'hmm', antennaL: -4, armL: {rotate: -88, reach: 0.75, hold: 'notebook'}, armR: {rotate: -100, reach: 0.95, bend: 10}, accent: 'dots', accentAmount: 1},
    motion(p, t) {
      p.accentAmount = clamp01((t - 0.2) / 1.1);
      p.eyeL.x -= 2 * pulse(t, 0.3, 0.9); p.eyeR.x -= 2 * pulse(t, 0.3, 0.9);
      p.head.rotate += 3 * (1 - smooth(t / 0.6));
    }
  },
  hint: {
    label: 'Gợi ý', use: 'Đưa một gợi ý nhỏ, không đưa đáp án.', duration: 1.4,
    pose: {head: {rotate: 3}, eyeL: {x: 2, y: -3}, eyeR: {x: 2, y: -3}, brows: 1, browL: {y: -3}, browR: {y: -3}, mouth: 'talk', glow: 1, antennaR: 6, armR: {rotate: -95, reach: 2.4, bend: -6, hand: 'point'}, accent: 'idea', accentAmount: 1},
    motion(p, t) {
      const ring = settle(t, 1.4, 0.6);
      p.antennaL += 10 * swing(t, 0.3) * ring; p.antennaR -= 10 * swing(t, 0.3) * ring;
      p.glow = t < 0.6 ? 0.4 + 0.6 * Math.abs(Math.sin(Math.PI * t / 0.3)) : 1;
      p.armR.rotate += 14 * (1 - smooth(t / 0.35));
      p.accentAmount = smooth((t - 0.25) / 0.3);
    }
  },
  praise: {
    label: 'Khen', use: 'Ghi nhận tiến bộ cụ thể: làm xong, đúng hơn lần trước.', duration: 1.4,
    pose: {head: {rotate: 4}, eyeL: {shape: 'happy'}, eyeR: {shape: 'happy'}, mouth: 'grin', armL: {rotate: -88, reach: 0.75, hold: 'notebook-check'}, armR: {rotate: -66, reach: 1.7, hand: 'thumb'}, accent: 'sparkle', accentAmount: 0.75},
    motion(p, t) {
      p.head.y += 4 * pulse(t, 0.1, 0.35) + 3 * pulse(t, 0.45, 0.35);
      p.badge = pulse(t, 0.3, 0.5);
      p.armR.rotate += 12 * (1 - smooth(t / 0.3));
      p.accentAmount *= smooth((t - 0.2) / 0.4);
      if (t < 0.55) p.armL.hold = 'notebook';
    }
  },
  encourage: {
    label: 'Động viên khi sai', use: 'Sau câu sai: ấm áp, mời thử lại, không buồn, không trách.', duration: 1.6,
    pose: {head: {rotate: 6}, eyeL: {x: -1, y: 1}, eyeR: {x: -1, y: 1}, brows: 1, browL: {rotate: 5, y: -1}, browR: {rotate: 5, y: -1}, mouth: 'warm', armL: {rotate: -91, reach: 0.65}, armR: {rotate: -54, reach: 1.1, bend: -4}},
    motion(p, t) {
      p.head.y += 3 * (pulse(t, 0.15, 0.5) + pulse(t, 0.7, 0.5));
      p.armR.rotate -= 6 * pulse(t, 0.2, 0.8);
    }
  },
  surprise: {
    label: 'Ngạc nhiên', use: 'Kết quả vượt mong đợi, phát hiện điều mới.', duration: 0.9,
    pose: {eyeL: {scale: 1.15}, eyeR: {scale: 1.15}, brows: 1, browL: {y: -4}, browR: {y: -4}, mouth: 'open', antennaL: -10, antennaR: 10, armL: {reach: 1.2}, armR: {rotate: -75, reach: 1.85}},
    motion(p, t) {
      const ring = settle(t, 0.9, 0.6);
      p.root.y -= 12 * pulse(t, 0, 0.35);
      p.eyeL.scale += 0.12 * pulse(t, 0.05, 0.3); p.eyeR.scale += 0.12 * pulse(t, 0.05, 0.3);
      p.antennaL -= 12 * swing(t, 0.25) * ring; p.antennaR += 12 * swing(t, 0.25) * ring;
    }
  },
  wink: {
    label: 'Nháy mắt', use: 'Mẹo nhỏ, lời nhắc thân thiện.', duration: 0.9,
    pose: {head: {rotate: 5}, eyeR: {shape: 'happy'}, brows: 1, browL: {y: -2}, browR: {y: 2}, mouth: 'smirk', armR: {rotate: -50, reach: 1.5, hand: 'thumb'}},
    motion(p, t) {
      if (t < 0.18) { p.eyeR.shape = 'round'; p.eyeR.open = 1 - t / 0.18; }
      p.head.rotate += 4 * pulse(t, 0.1, 0.4);
      p.armR.rotate += 10 * (1 - smooth(t / 0.3));
    }
  },
  worry: {
    label: 'Lo nhẹ · sắp hết giờ', use: 'Nhắc còn ít thời gian, giọng bình tĩnh.', duration: 1.2,
    pose: {eyeL: {x: -3}, eyeR: {x: -3}, brows: 1, browL: {rotate: 10, y: -2}, browR: {rotate: 10, y: -2}, mouth: 'wobble', antennaL: -4, antennaR: 4, armR: {rotate: -63, reach: 0.75, bend: 4}, accent: 'drop', accentAmount: 1},
    motion(p, t) {
      const glance = 6 * pulse(t, 0.2, 0.5);
      p.eyeL.x += glance; p.eyeR.x += glance;
      p.antennaL -= 6 * pulse(t, 0.1, 0.15); p.antennaR += 6 * pulse(t, 0.1, 0.15);
      p.accentAmount = smooth((t - 0.3) / 0.4);
    }
  },
  celebrate: {
    label: 'Ăn mừng', use: 'Hoàn thành mọi nhiệm vụ, đạt mốc lớn.', duration: 1.8,
    pose: {eyeL: {shape: 'happy'}, eyeR: {shape: 'happy'}, mouth: 'grin', antennaL: -8, antennaR: 8, armL: {rotate: 11, reach: 1.69}, armR: {rotate: -93.5, reach: 2.78, bend: -4}, accent: 'sparkle', accentAmount: 1},
    motion(p, t) {
      const on = settle(t, 1.8, 0.7), hop = Math.abs(Math.sin(Math.PI * t / 0.55));
      p.root.y -= 14 * hop * on;
      p.root.sy -= 0.06 * Math.pow(1 - hop, 4) * on; p.root.sx += 0.04 * Math.pow(1 - hop, 4) * on;
      p.armL.rotate += 8 * swing(t, 0.55) * on; p.armR.rotate -= 8 * swing(t, 0.55) * on;
      p.accentAmount = smooth(t / 0.5);
    }
  },
  sleep: {
    label: 'Chờ · ngủ', use: 'Không có gì cần làm; chờ em quay lại.', duration: 4.8, period: 2.4,
    pose: {head: {y: 4, rotate: 7}, eyeL: {open: 0}, eyeR: {open: 0}, mouth: 'sleep', antennaL: -14, antennaR: 12, armL: {rotate: -91, reach: 0.65}, armR: {rotate: 18, reach: 1.1}, accent: 'zzz', accentAmount: 1},
    motion(p, t) {
      p.body.y += 1.5 * Math.sin(2 * Math.PI * t / 2.4);
      p.head.y += 1.5 * Math.sin(2 * Math.PI * t / 2.4 - 0.5);
      p.accentAmount = 0.7 + 0.3 * Math.cos(2 * Math.PI * t / 2.4);
    }
  }
};

const POSES = Object.fromEntries(Object.entries(DEFS).map(([id, def]) => [id, merge(NEUTRAL, def.pose)]));

export const KIEN_EXPRESSIONS = Object.freeze(Object.fromEntries(Object.entries(DEFS).map(([id, {label, use, duration, period}]) => [id, Object.freeze({id, label, use, duration, period: period || 0})])));

// Old companionRobot(pose) names → expressions. Unknown poses keep the old default gesture.
export const LEGACY_POSES = Object.freeze({welcome: 'wave', thinking: 'think', celebrate: 'celebrate', guide: 'guide'});
export const resolveExpression = name => DEFS[name] ? name : LEGACY_POSES[name] || 'guide';

function blend(a, b, k) {
  if (typeof b === 'number') return a + (b - a) * k;
  if (b && typeof b === 'object') return Object.fromEntries(Object.keys(b).map(key => [key, blend(a[key], b[key], k)]));
  return k < 0.5 ? a : b;
}
function blendPose(a, b, k) {
  const out = blend(a, b, k);
  if (a.accent !== b.accent) {
    out.accent = k < 0.5 ? a.accent : b.accent;
    out.accentAmount = k < 0.5 ? a.accentAmount * (1 - 2 * k) : b.accentAmount * (2 * k - 1);
  }
  // A round eye closes before turning into a happy arc (and opens after), like a quick squint.
  for (const side of ['eyeL', 'eyeR']) if (a[side].shape !== b[side].shape) {
    const eye = k < 0.5 ? a[side] : b[side];
    out[side].shape = eye.shape;
    if (eye.shape === 'round') out[side].open = eye.open * (k < 0.5 ? 1 - 2 * k : 2 * k - 1);
  }
  return out;
}

// mulberry32: a tiny integer PRNG, identical in every JS engine.
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let r = Math.imul(seed ^ seed >>> 15, 1 | seed); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };

// How closed the lids are (0..1) for a deterministic idle blink every ~3–6 s.
export function kienBlinkAt(t, seed = 1) {
  const next = random(seed), length = 0.16;
  for (let at = 2 + next() * 2; at <= t; at += 3 + next() * 3) if (t < at + length) return Math.sin(Math.PI * (t - at) / length);
  return 0;
}

export function kienBlink(pose, amount) {
  const out = clone(pose);
  for (const side of ['eyeL', 'eyeR']) if (out[side].shape === 'round') out[side].open *= 1 - clamp01(amount);
  return out;
}

/**
 * Part parameters for `expression` at `t` seconds after it started.
 * t omitted → the settled still. Options:
 *  from: a previous pose to blend out of over `transition` seconds,
 *  loop: repeat periodic expressions (sleep) instead of settling,
 *  blink: add the deterministic idle blink (seeded by `seed`).
 */
export function kienPose(expression = 'neutral', t, {from, transition = 0.28, loop = false, blink = false, seed = 1} = {}) {
  const id = resolveExpression(expression), def = DEFS[id];
  let pose = clone(POSES[id]);
  if (t != null && Number.isFinite(t) && t >= 0) {
    const local = loop && def.period ? t % def.period : t;
    if (def.motion && local < def.duration) def.motion(pose, local);
    if (from) pose = blendPose(from, pose, smooth(t / transition));
    if (blink) pose = kienBlink(pose, kienBlinkAt(t, seed));
  }
  return pose;
}

// ── Rendering ────────────────────────────────────────────────────────────────

const fmt = n => { const v = Math.round(n * 100) / 100; return Object.is(v, -0) ? '0' : String(v); };
const on = v => Math.abs(v) >= 0.005;
const translate = (x, y) => on(x) || on(y) ? `translate(${fmt(x)} ${fmt(y)})` : '';
const rotate = (a, cx, cy) => on(a) ? `rotate(${fmt(a)} ${cx} ${cy})` : '';
const scaleAt = (sx, sy, cx, cy) => on(sx - 1) || on(sy - 1) ? `translate(${cx} ${cy}) scale(${fmt(sx)} ${fmt(sy)}) translate(${-cx} ${-cy})` : '';
const transform = (...parts) => { const value = parts.filter(Boolean).join(' '); return value ? ` transform="${value}"` : ''; };
const group = (part, inner, ...parts) => `<g data-kien-part="${part}"${transform(...parts)}>${inner}</g>`;
const opacity = v => v < 0.995 ? ` opacity="${fmt(clamp01(v))}"` : '';
const mix = (from, to, k) => {
  if (k <= 0) return from;
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map(i => Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * clamp01(k)).toString(16).padStart(2, '0').toUpperCase()).join('');
};

// Original drawing, kept verbatim so the neutral pose is the robot students already know.
const BODY_BACK = '<rect x="85" y="135" width="90" height="65" rx="22" fill="#0DB14B" stroke="#1E293B" stroke-width="5"/>';
const HEADPHONES = '<rect x="40" y="88" width="24" height="44" rx="12" fill="#0DB14B" stroke="#1E293B" stroke-width="5"/> <rect x="196" y="88" width="24" height="44" rx="12" fill="#0DB14B" stroke="#1E293B" stroke-width="5"/>';
const LEG_LEFT = '<rect x="95" y="205" width="30" height="32" rx="8" fill="#D97706" stroke="#1E293B" stroke-width="5"/> <path d="M85 242C85 232 96 228 110 228H126V248H85V242Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>';
const LEG_RIGHT = '<rect x="135" y="205" width="30" height="32" rx="8" fill="#D97706" stroke="#1E293B" stroke-width="5"/> <path d="M175 242C175 232 164 228 150 228H134V248H175V242Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>';
const TORSO = '<path d="M88 152C88 145 94 140 102 140H158C166 140 172 145 172 152L176 210H84L88 152Z" fill="#F37021" stroke="#1E293B" stroke-width="5"/>';
const BADGE = '<rect x="130" y="160" width="32" height="17" rx="4" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.4"/><g transform="translate(146 168.5) skewX(-14)"><path d="M-9.8 -4.2 H-4.6 V2.6 A2.2 2.2 0 0 1 -6.8 4.8 H-12.0 V-2.0 A2.2 2.2 0 0 1 -9.8 -4.2 Z" fill="#0066B2"/><path d="M-1.3 -6.0 H3.7 V3.6 A2.4 2.4 0 0 1 1.3 6.0 H-3.7 V-3.6 A2.4 2.4 0 0 1 -1.3 -6.0 Z" fill="#F37021"/><path d="M6.8 -3.6 H12.0 V3.0 A2.2 2.2 0 0 1 9.8 5.2 H4.6 V-1.4 A2.2 2.2 0 0 1 6.8 -3.6 Z" fill="#0DB14B"/><path d="M-9.8 2.5 V-1.2 Q-9.8 -1.8 -9.2 -1.8 H-6.5 M-9.8 0.3 H-7.1 M-1.6 2.5 V-1.8 H0.8 A1.1 1.1 0 0 1 0.8 0.4 H-1.6 M6.5 -1.4 H10.1 M8.3 -1.4 V2.7" stroke="#FFFFFF" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>';
const HEAD = '<rect x="56" y="46" width="148" height="110" rx="52" fill="#F37021" stroke="#1E293B" stroke-width="5"/> <rect x="70" y="72" width="120" height="68" rx="34" fill="#FFEDD5" stroke="#EA580C" stroke-width="2"/>';

const antenna = (stem, tip, glow) => `<path d="${stem}" stroke="#1E293B" stroke-width="5.5" stroke-linecap="round"/> <rect ${tip} fill="${mix(BLUE, GOLD, glow)}" stroke="#1E293B" stroke-width="4.5"/>`;

const EYES = {eyeL: [102, 105], eyeR: [158, 105]};
function eye(e, [cx, cy]) {
  const x = cx + e.x, y = cy + e.y, s = e.scale;
  if (e.shape === 'happy') return `<path d="M${fmt(x - 13)} ${fmt(y + 5)}Q${fmt(x)} ${fmt(y - 13)} ${fmt(x + 13)} ${fmt(y + 5)}" stroke="${EYE}" stroke-width="5.5" stroke-linecap="round"/>`;
  if (e.open <= 0.06) return `<path d="M${fmt(x - 13)} ${fmt(y + 3)}Q${fmt(x)} ${fmt(y + 9)} ${fmt(x + 13)} ${fmt(y + 3)}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
  const rx = 16 * s, ry = 19 * s;
  let out = `<ellipse cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="${EYE}"/> <circle cx="${fmt(x - 5 * s)}" cy="${fmt(y - 7 * s)}" r="${fmt(6 * s)}" fill="${WHITE}"/>`;
  if (e.open < 0.995 || on(e.lid)) out += lid(x, y, rx + 1, ry + 1, y - ry - 1 + 2 * (ry + 1) * (1 - e.open), e.lid);
  return out;
}
// Upper lid: the part of the eye above a (possibly tilted) line, painted in the face colour.
function lid(cx, cy, rx, ry, lineY, tilt) {
  const a = tilt * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a), side = ([px, py]) => (px - cx) * nx + (py - lineY) * ny;
  const ring = Array.from({length: 32}, (_, i) => [cx + rx * Math.cos(i * Math.PI / 16), cy + ry * Math.sin(i * Math.PI / 16)]);
  const shape = [], edge = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], dp = side(p), dq = side(q);
    if (dp < 0) shape.push(p);
    if ((dp < 0) !== (dq < 0)) { const k = dp / (dp - dq), cut = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; shape.push(cut); edge.push(cut); }
  });
  if (shape.length < 3) return '';
  const d = shape.map(([px, py], i) => `${i ? 'L' : 'M'}${fmt(px)} ${fmt(py)}`).join('') + 'Z';
  const line = edge.length === 2 ? ` <path d="M${fmt(edge[0][0])} ${fmt(edge[0][1])}L${fmt(edge[1][0])} ${fmt(edge[1][1])}" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` : '';
  return ` <path d="${d}" fill="${PLATE}" stroke="${PLATE}" stroke-width="1.5"/>${line}`;
}

function brows(p) {
  if (p.brows < 0.005) return '';
  const one = ({y, rotate: r}, cx, sign) => `<path d="M${cx - 10} ${fmt(80 + y)}Q${cx} ${fmt(76 + y)} ${cx + 10} ${fmt(80 + y)}" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"${transform(rotate(sign * r, cx, fmt(79 + y)))}/>`;
  return `<g data-kien-part="brows"${opacity(p.brows)}>${one(p.browL, 102, -1)}${one(p.browR, 158, 1)}</g>`;
}

const MOUTHS = {
  smile: '<path d="M120 121C125 128 135 128 140 121" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/>',
  grin: '<path d="M117 118C121 134 139 134 143 118Z" fill="#1E293B" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/> <path d="M124 129Q130 124 136 129Q130 132 124 129Z" fill="#FB7185"/>',
  talk: '<path d="M122 120C125 129 135 129 138 120Z" fill="#1E293B" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>',
  open: '<ellipse cx="130" cy="125" rx="5.5" ry="7" fill="#1E293B"/>',
  hmm: '<path d="M123 124Q131 121 138 125" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/>',
  warm: '<path d="M118 120C124 129 136 129 142 120" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/>',
  smirk: '<path d="M121 122C127 128 136 127 141 119" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/>',
  wobble: '<path d="M121 125Q125.5 121 130 125T139 125" stroke="#1E293B" stroke-width="4" stroke-linecap="round"/>',
  sleep: '<ellipse cx="130" cy="124" rx="3.5" ry="3" fill="#1E293B"/>'
};
export const KIEN_MOUTHS = Object.freeze(Object.keys(MOUTHS));

// Arms are the original cubic curves, rotated around the shoulder and stretched by `reach`.
const ARMS = {
  armL: {shoulder: [88, 162], curve: [[-23, -10], [-36, -27], [-42, -44]], hand: [-44, -47]},
  armR: {shoulder: [172, 162], curve: [[14, 6], [24, 14], [30, 22]], hand: [30, 22]}
};
// Kiến's study notebook, held up by its bottom edge; the fist is drawn over it.
// It stands for notes Kiến keeps *for* the student, never a record *about* them.
const notebook = (hx, hy, check) => `<g data-kien-part="notebook" transform="translate(${fmt(hx)} ${fmt(hy - 24)}) rotate(-8)">`
  + `<rect x="-17" y="-22" width="34" height="42" rx="5" fill="${BLUE}" stroke="${INK}" stroke-width="4"/>`
  + `<rect x="-12" y="-17" width="25" height="31" rx="2" fill="${WHITE}"/>`
  + [-10, -3, 4].map(y => `<path d="M-7 ${y}H8" stroke="#CBD5E1" stroke-width="2.5" stroke-linecap="round"/>`).join('')
  + [-9, 0, 9].map(x => `<path d="M${x} -26V-18" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`).join('')
  + (check ? `<path d="M-6 0L-1 6L9 -9" stroke="#0DB14B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>` : '')
  + '</g>';
function arm(a, {shoulder: [sx, sy], curve, hand}) {
  const r = a.rotate * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), end = curve[2], length = Math.hypot(...end);
  const nx = -end[1] / length, ny = end[0] / length;
  const at = ([x, y], bend = 0) => { x = (x + nx * bend) * a.reach; y = (y + ny * bend) * a.reach; return [sx + x * c - y * s, sy + x * s + y * c]; };
  const pt = ([x, y]) => `${fmt(x)} ${fmt(y)}`;
  const d = `M${sx} ${sy}C${pt(at(curve[0], a.bend * 0.8))} ${pt(at(curve[1], a.bend * 0.6))} ${pt(at(end))}`, [hx, hy] = at(hand);
  const finger = a.hand === 'thumb' || a.hand === 'point' ? `<rect x="${fmt(hx - 5.5)}" y="${fmt(hy - 30)}" width="11" height="20" rx="5.5" fill="${WHITE}" stroke="${INK}" stroke-width="4"/>` : '';
  return `<path d="${d}" stroke="#1E293B" stroke-width="18" stroke-linecap="round"/> <path d="${d}" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round"/> ${a.hold ? notebook(hx, hy, a.hold === 'notebook-check') : ''}${finger}<circle cx="${fmt(hx)}" cy="${fmt(hy)}" r="15" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>`;
}

const star = (x, y, r) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${GOLD}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
const zee = (x, y, size) => `<path d="M${x} ${y}H${x + size}L${x} ${y + size}H${x + size}" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const ACCENTS = {
  sparkle: k => [star(18, 44, 10), star(240, 34, 9), star(238, 186, 7)].map(s => `<g${opacity(k)}>${s}</g>`).join(''),
  dots: k => [[198, 58, 3], [209, 44, 4.5], [223, 29, 6]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"${opacity(clamp01(k * 3 - i))}/>`).join(''),
  idea: k => `<g${opacity(k)}>` + [-60, -15, 30].map(deg => { const r = deg * Math.PI / 180, x = 176, y = 18; return `<path d="M${fmt(x + 17 * Math.sin(r))} ${fmt(y - 17 * Math.cos(r))}L${fmt(x + 25 * Math.sin(r))} ${fmt(y - 25 * Math.cos(r))}" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>`; }).join('') + '</g>',
  drop: k => `<path d="M214 ${fmt(54 + 6 * k)}C218 ${fmt(60 + 6 * k)} 220 ${fmt(63 + 6 * k)} 220 ${fmt(66 + 6 * k)}A6 6 0 0 1 208 ${fmt(66 + 6 * k)}C208 ${fmt(63 + 6 * k)} 210 ${fmt(60 + 6 * k)} 214 ${fmt(54 + 6 * k)}Z" fill="#7DD3FC" stroke="${INK}" stroke-width="2.5"${opacity(k)}/>`,
  zzz: k => `<g${opacity(k)}>${zee(196, 40, 10)}${zee(212, 18, 14)}</g>`
};
export const KIEN_ACCENTS = Object.freeze(Object.keys(ACCENTS));

/** Inner SVG markup (everything inside <svg>) for a pose from kienPose(). */
export function kienMarkup(p) {
  const body = translate(0, p.body.y);
  const head = [body, translate(p.head.x, p.head.y), rotate(p.head.rotate, 130, 150)];
  const root = [translate(p.root.x, p.root.y), rotate(p.root.rotate, 130, 248), scaleAt(p.root.sx, p.root.sy, 130, 248)];
  const accent = p.accent && p.accentAmount > 0.005 ? ACCENTS[p.accent](clamp01(p.accentAmount)) : '';
  return group('root', [
    group('body-back', BODY_BACK, body),
    `<g class="kien-antennae" data-kien-part="antennae"${transform(...head)}>`
      + group('antenna-left', antenna('M98 55L86 24', 'x="75" y="12" width="18" height="22" rx="6" transform="rotate(-18 75 12)"', p.glow), rotate(p.antennaL, 98, 55))
      + group('antenna-right', antenna('M162 55L172 22', 'x="163" y="10" width="18" height="22" rx="6" transform="rotate(16 163 10)"', p.glow), rotate(p.antennaR, 162, 55)) + '</g>',
    group('headphones', HEADPHONES, ...head),
    group('arm-left', arm(p.armL, ARMS.armL), body),
    group('legs', group('leg-left', LEG_LEFT, translate(p.legL.x, p.legL.y), rotate(p.legL.rotate, 110, 205)) + ' ' + group('leg-right', LEG_RIGHT, translate(p.legR.x, p.legR.y), rotate(p.legR.rotate, 150, 205))),
    group('body', TORSO, body),
    `<g class="companion-badge" data-kien-part="badge"${transform(body, scaleAt(1 + 0.3 * p.badge, 1 + 0.3 * p.badge, 146, 168.5))}>${BADGE}</g>`,
    group('head', HEAD + group('eyes', group('eye-left', eye(p.eyeL, EYES.eyeL)) + group('eye-right', eye(p.eyeR, EYES.eyeR))) + brows(p) + group('mouth', MOUTHS[p.mouth] || MOUTHS.smile), ...head),
    group('arm-right', arm(p.armR, ARMS.armR), body),
    accent && group('accent', accent, ...(p.accent === 'sparkle' ? [] : head))
  ].filter(Boolean).join(''), ...root);
}

const cleanClass = value => String(value).replace(/[^a-z0-9-]/gi, '');

/** A complete <svg> for an expression (or a legacy pose name) at time t; see kienPose for options. */
export function kienSvg(expression = 'neutral', t, options = {}) {
  const id = resolveExpression(expression), {className = ''} = options;
  return `<svg class="companion-robot mascot-viewport kien-rig${className ? ' ' + className : ''}" data-kien-expression="${id}" aria-hidden="true" viewBox="${KIEN_VIEWBOX}" fill="none" xmlns="http://www.w3.org/2000/svg">${kienMarkup(kienPose(id, t, options))}</svg>`;
}

/** Drop-in for the old companionRobot(pose): same viewBox and classes, settled pose. */
export const kienRobot = (pose = 'welcome') => kienSvg(pose, undefined, {className: 'pose-' + cleanClass(pose)});

// ── Film actions (frame-based, 30 fps) ──────────────────────────────────────
// `walk` is a seamless cycle facing right; the others are one-shots that start
// and end on the exact neutral pose, so they chain after a walk (ease the walk
// into neutral with kienBlendPose over a few frames before starting one).

export const KIEN_FPS = 30;
const WALK_FRAMES = 18;
const STAND = POSES.neutral;
// 0 at both ends, 1 in the middle; eases in over `ease` frames and out over the last `ease`.
const hold = (f, frames, ease = 8) => smooth(f / ease) * smooth((frames - f) / ease);

const WALK_BASE = merge(NEUTRAL, {root: {rotate: 3}, eyeL: {x: 4}, eyeR: {x: 4}, armL: {rotate: -91, reach: 0.65}});
const ACTIONS = {
  walk: {
    label: 'Đi bộ (vòng lặp)', frames: WALK_FRAMES, loop: true,
    pose(f) {
      const a = 2 * Math.PI * f / WALK_FRAMES, p = clone(WALK_BASE), s = Math.sin(a), c = Math.cos(a);
      p.legL = {x: 5 * c, y: -7 * Math.max(0, s), rotate: 6 * c};
      p.legR = {x: -5 * c, y: -7 * Math.max(0, -s), rotate: -6 * c};
      p.body.y = -2.5 * Math.abs(s);
      p.head.rotate = 1.5 * Math.sin(2 * a - 0.6);
      p.armL.rotate += 12 * s; p.armR.rotate -= 12 * s;
      p.antennaL = -6 * Math.sin(a - 0.9); p.antennaR = -6 * Math.sin(a - 0.9);
      return p;
    }
  },
  notebook: {
    label: 'Mở vở', frames: 36,
    pose(f) {
      const target = merge(NEUTRAL, {head: {rotate: -4}, eyeL: {x: -3, y: 4}, eyeR: {x: -3, y: 4}, armL: {rotate: -88, reach: 0.75, hold: 'notebook'}});
      const p = blendPose(STAND, target, hold(f, 36));
      p.head.y += 2.5 * Math.sin(Math.PI * clamp01((f - 12) / 14)); // a small reading nod
      return p;
    }
  },
  tick: {
    label: 'Giơ dấu tích xanh', frames: 36,
    pose(f) {
      const target = merge(NEUTRAL, {head: {rotate: 4}, eyeL: {shape: 'happy'}, eyeR: {shape: 'happy'}, mouth: 'grin', armL: {rotate: -88, reach: 0.75, hold: f >= 14 ? 'notebook-check' : 'notebook'}, armR: {rotate: -66, reach: 1.7, hand: 'thumb'}});
      const p = blendPose(STAND, target, hold(f, 36));
      p.badge = Math.sin(Math.PI * clamp01((f - 14) / 10));
      return p;
    }
  },
  wink: {
    label: 'Nháy mắt', frames: 27,
    pose(f) {
      return blendPose(STAND, merge(NEUTRAL, {head: {rotate: 5}, eyeR: {shape: 'happy'}, brows: 1, browL: {y: -2}, browR: {y: 2}, mouth: 'smirk'}), hold(f, 27, 7));
    }
  },
  goodbye: {
    label: 'Vẫy tay tạm biệt', frames: 36,
    pose(f) {
      const k = hold(f, 36), p = blendPose(STAND, merge(NEUTRAL, {head: {rotate: -3}, mouth: 'grin', armR: {rotate: -95, reach: 2.3, bend: -6}}), k);
      p.armR.rotate += 14 * Math.sin(2 * Math.PI * (f - 8) / 10) * smooth((f - 6) / 4) * smooth((30 - f) / 4);
      return p;
    }
  }
};

export const KIEN_ACTIONS = Object.freeze(Object.fromEntries(Object.entries(ACTIONS).map(([id, {label, frames, loop}]) => [id, Object.freeze({id, label, frames, loop: Boolean(loop)})])));

/** Part parameters for a film action at `frame` (30 fps) within it. Walk wraps; one-shots clamp to neutral outside their range. */
export function kienActionPose(name, frame = 0) {
  const action = ACTIONS[name];
  if (!action) throw new Error('Unknown Kiến action: ' + name);
  if (action.loop) return action.pose(((frame % action.frames) + action.frames) % action.frames);
  return frame <= 0 || frame >= action.frames ? clone(STAND) : action.pose(frame);
}

/** A complete <svg> for a film action frame. */
export const kienActionSvg = (name, frame = 0, {className = ''} = {}) => `<svg class="kien-rig${className ? ' ' + className : ''}" data-kien-action="${name}" aria-hidden="true" viewBox="${KIEN_VIEWBOX}" fill="none" xmlns="http://www.w3.org/2000/svg">${kienMarkup(kienActionPose(name, frame))}</svg>`;

/** Blend two poses (k = 0 → a, 1 → b), e.g. to ease from the walk into neutral before an action. */
export const kienBlendPose = (a, b, k) => blendPose(a, b, clamp01(k));
