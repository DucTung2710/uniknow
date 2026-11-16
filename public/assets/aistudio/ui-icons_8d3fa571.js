// Stroke icons for modules that used Unicode glyphs (⌄ ⛶ ⚑ ✧ ↻ ⚗ ▤ ◷ ▲), which many fonts draw as letters or boxes.
const paths={
  chevronDown:'<path d="m6 9 6 6 6-6"/>',
  chevronUp:'<path d="m6 15 6-6 6 6"/>',
  refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  flag:'<path d="M5 21V3c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>',
  spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM20 2v4M18 4h4"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calculator:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 10h1M12 10h1M16 10h.01M8 14h1M12 14h1M16 14v4M8 18h1M12 18h1"/>',
  flask:'<path d="M9 3h6M10 3v7L4 20q-1 1 1 1h14q2 0 1-1l-6-10V3M7 15h10"/>',
  book:'<path d="M3 4c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1zM12 5v15"/>'
};
export const uiIcon=(name,className='')=>`<svg class="icon ui-icon${className?' '+className:''}" viewBox="0 0 24 24" aria-hidden="true">${paths[name]||''}</svg>`;
export const subjectIcon=subject=>uiIcon(/Toán/i.test(subject)?'calculator':/h[oó]a/i.test(subject)?'flask':'book');
// DeepTrack wordmark: the logo's D (same paths as icon.svg) stands in for the first letter; screen readers get "DeepTrack".
let brandCount=0;
export const brandWord=()=>{const id='brand-d-'+(++brandCount);return `<span class="brand-d-sr">DeepTrack</span><svg class="brand-d-mark" viewBox="24 21 89 86" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#0a67d1"/><stop offset=".5" stop-color="#159e8a"/><stop offset="1" stop-color="#f59b32"/></linearGradient></defs><path d="M32 29h26c30 0 47 15 47 35s-17 35-47 35H32V29Z" fill="none" stroke="url(#${id})" stroke-width="15" stroke-linejoin="round"/><path d="m48 76 15-16 12 8 20-23" fill="none" stroke="#126cce" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="95" cy="45" r="7" fill="#f48225"/></svg><span aria-hidden="true">eepTrack</span>`;};
export const brandLink=(href='#overview')=>`<a class="brand brand-d" href="${href}">${brandWord()}</a>`;
