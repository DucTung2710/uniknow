import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as icons from 'lucide-react';

const root = fileURLToPath(new URL('../', import.meta.url));
const lab = path.join(root, 'public/labs/jetbotsim');
const contents = await Promise.all(['index.html', 'js/app.js', 'js/lab-bridge.js', 'js/challenge-catalog.js'].map(async (name) => ({
  content: await fs.readFile(path.join(lab, name), 'utf8'), extension: path.extname(name).slice(1),
})));
const scanner = new Scanner({ sources: [] });
const candidates = scanner.scanFiles(contents);
const compiler = await compile('@import "tailwindcss" source(none);', { base: root, onDependency() {} });
const css = optimize(compiler.build(candidates), { minify: true }).code;
await fs.writeFile(path.join(lab, 'css/utilities.css'), css);

// Data fonts keep the same typeface as the LMS inside the opaque-origin sandbox.
let fontCss = '/* Local Noto Sans, SIL Open Font License; see LICENSES.txt. */\n';
for (const weight of [400, 600, 700]) {
  for (const subset of ['latin', 'vietnamese']) {
    const bytes = await fs.readFile(path.join(root, `node_modules/@fontsource/noto-sans/files/noto-sans-${subset}-${weight}-normal.woff2`));
    const range = subset === 'vietnamese' ? 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB' : 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
    fontCss += `@font-face{font-family:'Noto Sans';font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2');unicode-range:${range}}\n`;
  }
}
await fs.writeFile(path.join(lab, 'css/fonts.css'), fontCss);

// Preserve source icon class names, using local Lucide SVGs instead of a CDN font.
const mapping = {
  'arrow-rotate-right': 'RotateCw', 'arrows-left-right': 'ArrowLeftRight', award: 'Award',
  'bars-staggered': 'List', 'border-none': 'Grid2X2', brain: 'Brain', broom: 'BrushCleaning',
  camera: 'Camera', 'caret-down': 'ChevronDown', 'caret-left': 'ChevronLeft',
  'caret-right': 'ChevronRight', 'caret-up': 'ChevronUp', 'chalkboard-user': 'Presentation',
  check: 'Check', circle: 'Circle', dice: 'Dices', 'door-open': 'DoorOpen', eraser: 'Eraser',
  expand: 'Maximize', eye: 'Eye', 'eye-slash': 'EyeOff', flag: 'Flag', gamepad: 'Gamepad2',
  'graduation-cap': 'GraduationCap', 'hand-pointer': 'Hand', images: 'Images', key: 'KeyRound',
  'layer-group': 'Layers', link: 'Link', 'link-slash': 'Unlink', lock: 'Lock', 'lock-open': 'LockOpen',
  minus: 'Minus', 'mouse-pointer': 'MousePointer', 'network-wired': 'Network', 'paper-plane': 'Send',
  play: 'Play', playstation: 'Gamepad2', plug: 'Plug', plus: 'Plus', radar: 'Radar', road: 'Route',
  robot: 'Bot', 'rotate-left': 'RotateCcw', 'rotate-right': 'RotateCw', 'satellite-dish': 'SatelliteDish',
  shuffle: 'Shuffle', spinner: 'LoaderCircle', square: 'Square', stop: 'Square', stopwatch: 'Timer',
  'toggle-off': 'ToggleLeft', 'toggle-on': 'ToggleRight', 'trash-can': 'Trash2', trophy: 'Trophy',
  'unlock-keyhole': 'LockKeyholeOpen', 'up-left-and-down-right-and-down-left-and-up-right': 'Minimize',
  'user-graduate': 'GraduationCap', users: 'Users', video: 'Video', 'volume-high': 'Volume2',
  'volume-xmark': 'VolumeX', 'wave-square': 'Activity',
};
const names = new Set(contents.flatMap(({ content }) => [...content.matchAll(/\bfa-([a-z0-9-]+)/g)].map((match) => match[1])));
let iconCss = '/* Local Lucide icons; see LICENSES.txt. */\n.fa-solid,.fa-regular,.fa-brands{display:inline-block;width:1em;height:1em;vertical-align:-.125em;flex-shrink:0}.fa-solid::before,.fa-regular::before,.fa-brands::before{content:"";display:block;width:100%;height:100%;background:currentColor;mask:var(--lab-icon) center/contain no-repeat}.fa-spin{animation:lab-spin 1s linear infinite}@keyframes lab-spin{to{transform:rotate(360deg)}}\n';
for (const name of names) {
  if (['solid', 'regular', 'brands', 'spin'].includes(name)) continue;
  const Icon = icons[mapping[name]];
  if (!Icon) throw new Error(`Missing local JetBot icon: ${name}`);
  const svg = renderToStaticMarkup(React.createElement(Icon, { size: 24, color: 'black' }));
  iconCss += `.fa-${name}{--lab-icon:url("data:image/svg+xml,${encodeURIComponent(svg)}")}\n`;
}
await fs.writeFile(path.join(lab, 'css/icons.css'), iconCss);
const licenses = await Promise.all(['lucide-react/LICENSE', '@fontsource/noto-sans/LICENSE'].map((name) => fs.readFile(path.join(root, 'node_modules', name), 'utf8')));
await fs.writeFile(path.join(lab, 'LICENSES.txt'), licenses.join('\n\n---\n\n'));
console.log(`JetBot assets: ${candidates.length} utility candidates, ${names.size - 4} local icons, no CDN runtime.`);
