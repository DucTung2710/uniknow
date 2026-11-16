// Huy hiệu thành tựu DeepTrack vẽ bằng code: mỗi nhóm một khung + một màu token, mỗi thành tựu một glyph 1–2 nét.
// Dữ liệu `icon` (emoji) vẫn giữ ở server để tương thích; giao diện chỉ dùng SVG ở đây. Màu/trạng thái nằm trong CSS (.dt-badge).
export const BADGE_FRAMES={
 learning:'<circle cx="24" cy="24" r="20"/>',
 practice:'<path d="M24 4 40 10v13c0 10-6.5 17-16 21C14.5 40 8 33 8 23V10Z"/>',
 consistency:'<path d="M24 4 41.3 14v20L24 44 6.7 34V14Z"/>',
 community:'<rect x="5" y="5" width="38" height="38" rx="12"/>'
};
const flame='<path d="M24 35c-4.5 0-7.5-3-7.5-7.5 0-5 4-7 5.5-12.5 3.5 3 9.5 6.5 9.5 12.5 0 4.5-3 7.5-7.5 7.5Z"/><path d="M24 35c-1.8 0-3-1.3-3-3.2 0-2.3 3-4.3 3-4.3s3 2 3 4.3c0 1.9-1.2 3.2-3 3.2Z"/>';
const star='<path d="M24 14.5 26.5 21l7 .3-5.5 4.4 1.9 6.8L24 28.6l-5.9 3.9 1.9-6.8-5.5-4.4 7-.3Z"/>';
export const BADGE_GLYPHS={
 'first-checkin':'<path d="M24 34V23"/><path d="M24 26c-6 0-9-3-9-9 6 0 9 3 9 9ZM24 23c0-5 3-8 8-8 0 5-3 8-8 8Z"/>',
 'on-time':'<circle cx="24" cy="24" r="9.5"/><path d="M24 18.5V24l3.8 3.2"/>',
 'first-practice':'<path d="M18 14h8l5 5v15H18Z"/><path d="M26 14v5h5M21.5 25.5h6"/>',
 'five-practices':'<path d="M21 15h10v14"/><path d="M17 19h10v15H17Z"/>',
 'ten-practices':'<circle cx="24" cy="27" r="7"/><path d="M21 20.6 18 14.5M27 20.6l3-6.1M21.5 27h.01M26.5 27h.01"/>',
 'twentyfive-practices':'<path d="M14.5 33h6v-6h6v-6h6v-6h2"/>',
 'first-pass':'<circle cx="24" cy="24" r="9.5"/><circle cx="24" cy="24" r="3.5"/>',
 'perfect-practice':star,
 'study-week':'<path d="M16 17h16v15H16ZM16 22h16M20 14v5M28 14v5"/><path d="M21 27h.01M27 27h.01"/>',
 'steady-four-weeks':flame,
 'helpful-first':'<path d="M18 14h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-5 4v-4a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z"/><path d="m20 21.5 3 3 5-5"/>',
 'helpful-five':'<circle cx="19.5" cy="19" r="3.5"/><circle cx="29" cy="19" r="3.5"/><path d="M13 32c0-4 3-6.5 6.5-6.5S26 28 26 32M24.6 26.4c1.3-.6 2.8-.9 4.4-.9 3.5 0 6.5 2.5 6.5 6.5"/>',
 // Dấu mốc cũ (theo tuần, tiến bộ) chỉ có code trong bảng achievements.
 weekly:'<path d="M16 17h16v15H16ZM16 22h16M20 14v5M28 14v5"/><path d="m20.5 27 2.5 2.5 4.5-4.5"/>',
 consistent:flame,
 improving:'<path d="m14 31 7-7 4 4 9-9"/><path d="M27 19h7v7"/>',
 breakthrough:'<path d="m17 25 7-7 7 7M17 33l7-7 7 7"/>',
 comeback:'<path d="M16 15v6.5h6.5"/><path d="M16.6 21.5A8.5 8.5 0 1 1 19 30.6"/>',
 star
};
const LEGACY_GROUPS={weekly:'consistency',consistent:'consistency',improving:'learning',breakthrough:'learning',comeback:'learning'};
export const badgeKey=code=>{const key=String(code||'').split(':')[0];return BADGE_GLYPHS[key]?key:'star';};
export const badgeGroup=(code,group)=>BADGE_FRAMES[group]?group:LEGACY_GROUPS[badgeKey(code)]||'learning';
export function achievementBadge({code,group}={},earned=false,size=44){
 const g=badgeGroup(code,group),frame=BADGE_FRAMES[g];
 return `<svg class="dt-badge dt-badge-${g} ${earned?'is-earned':'is-locked'}" data-badge="${badgeKey(code)}" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false"><g class="badge-frame">${frame}</g><g class="badge-ring" transform="translate(24 24) scale(.8) translate(-24 -24)">${frame}</g><g class="badge-glyph">${BADGE_GLYPHS[badgeKey(code)]}</g></svg>`;
}
