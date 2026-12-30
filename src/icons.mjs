const shapes = {
  design:'<path d="M4 21h15a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-4m-8 6 12-12-4-4-6 6"/><rect x="2" y="3" width="7" height="18" rx="2"/><circle cx="5.5" cy="17.5" r=".9"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.2" ry="9"/><path d="M3 12h18"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  night:'<path d="M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/>',
  save:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4 2.2q-1.5 1-1.5 2.3m0 3h.01"/>',
  cloud:'<path d="M8 19a6 6 0 1 1 5.58-8.25A4.5 4.5 0 1 1 17 19Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m3 0h1m3 0h1M7 17h1m4 0h1"/>',
  link:'<path d="M10 14l4-4m-7 2-2.2 2.2a4 4 0 1 0 5.6 5.6L14 16m3-4 2.2-2.2a4 4 0 1 0-5.6-5.6L10 8"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  arrow:'<path d="M12 2 20 21 12 17 4 21Z" fill="currentColor" stroke="none"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  right:'<path d="m5 12 14 0m-6-6 6 6-6 6"/>',
  spark:'<path d="M12 1Q13 11 21 12Q13 13 12 23Q11 13 3 12Q11 11 12 1Z" fill="currentColor" stroke="none"/>'
};
export function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+shapes[name]+'</svg>';
}
