export const RES_ICONS: Record<string, string> = {
  food: `<svg viewBox="0 0 20 20" width="16" height="16"><path fill="#e8c35a" d="M10 2c2 2 2 5 0 7-2-2-2-5 0-7zm-4 4c2.5 1 4 3 3 5-2.5-1-4-3-3-5zm8 0c-2.5 1-4 3-3 5 2.5-1 4-3 3-5zm-5 5h2v7H9v-7z"/></svg>`,
  wood: `<svg viewBox="0 0 20 20" width="16" height="16"><rect x="2" y="6" width="16" height="4" rx="1.5" fill="#9e6d3b" stroke="#4a2e16" stroke-width="1"/><rect x="3" y="11" width="14" height="4" rx="1.5" fill="#7d5228" stroke="#4a2e16" stroke-width="1"/></svg>`,
  metal: `<svg viewBox="0 0 20 20" width="16" height="16"><polygon points="4,15 7,6 13,6 16,15" fill="#bcc7d1" stroke="#4a5560" stroke-width="1.2"/><polygon points="7,6 13,6 11,10 9,10" fill="#eef4f9"/></svg>`,
  gold: `<svg viewBox="0 0 20 20" width="16" height="16"><circle cx="10" cy="10" r="7" fill="#ebca5b" stroke="#8a671e" stroke-width="1.5"/><circle cx="10" cy="10" r="4" fill="none" stroke="#fff2b3" stroke-width="1"/></svg>`,
  pop: `<svg viewBox="0 0 20 20" width="16" height="16"><circle cx="10" cy="6" r="3" fill="#e6d3ad"/><path d="M4 17c0-3.5 2.7-6 6-6s6 2.5 6 6H4z" fill="#c7ab7c"/></svg>`,
  trouw: `<svg viewBox="0 0 20 20" width="16" height="16"><path fill="#8ec0e0" d="M10 2l2.4 5 5.6.8-4 3.9.9 5.5L10 14.5 5.1 17.2l.9-5.5-4-3.9 5.6-.8z"/></svg>`,
};

export function getPortraitSvg(kind: 'hero' | 'unit' | 'building', label: string): string {
  if (kind === 'hero') {
    return `<svg viewBox="0 0 64 64" width="60" height="60">
      <defs><radialGradient id="hg" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#e3c582"/><stop offset="100%" stop-color="#4d351d"/></radialGradient></defs>
      <rect width="64" height="64" fill="url(#hg)"/>
      <circle cx="32" cy="24" r="10" fill="#d9ad82" stroke="#5c3c1e" stroke-width="1.5"/>
      <path d="M16 56c0-11 7-18 16-18s16 7 16 18z" fill="#2a5ea8" stroke="#d4b36a" stroke-width="1.8"/>
      <path d="M22 17l10-8 10 8z" fill="#d4b36a"/>
      <text x="32" y="61" text-anchor="middle" fill="#fff6db" font-size="8" font-family="Georgia">${label.slice(0, 9)}</text>
    </svg>`;
  }
  if (kind === 'building') {
    return `<svg viewBox="0 0 64 64" width="60" height="60">
      <rect width="64" height="64" fill="#2b2016"/>
      <rect x="12" y="28" width="40" height="24" fill="#d9c69e" stroke="#6e5738" stroke-width="1.5"/>
      <polygon points="8,28 32,12 56,28" fill="#a84e32" stroke="#d4b36a" stroke-width="1.2"/>
      <rect x="27" y="38" width="10" height="14" fill="#1e140c"/>
      <text x="32" y="61" text-anchor="middle" fill="#f0e2c0" font-size="8" font-family="Georgia">${label.slice(0, 9)}</text>
    </svg>`;
  }
  return `<svg viewBox="0 0 64 64" width="60" height="60">
    <rect width="64" height="64" fill="#261c13"/>
    <circle cx="32" cy="24" r="9" fill="#cf9f74"/>
    <path d="M18 54c0-10 6-16 14-16s14 6 14 16z" fill="#8c6d43" stroke="#d4b36a" stroke-width="1.4"/>
    <line x1="48" y1="10" x2="48" y2="54" stroke="#c5ced6" stroke-width="2.2"/>
    <text x="32" y="61" text-anchor="middle" fill="#f0e2c0" font-size="8" font-family="Georgia">${label.slice(0, 9)}</text>
  </svg>`;
}
