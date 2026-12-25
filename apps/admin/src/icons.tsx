// Íconos de trazo del panel (24 x 24, mismo grosor que los del riel).
const P: Record<string, string> = {
  desktop: 'M3 4h18v12H3zM8 20h8M12 16v4',
  mobile: 'M7 2h10v20H7zM11 18h2',
  tablet: 'M5 2h14v20H5zM11 18h2',
  view: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  event: 'M13 2L4 14h7l-1 8 9-12h-7z',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  pages: 'M6 3h9l4 4v14H6zM14 3v5h5',
  globe: 'M12 2a10 10 0 100 20 10 10 0 000-20zM2 12h20M12 2c3 3 3 17 0 20M12 2c-3 3-3 17 0 20',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 100-6M22 21c0-3-2-5-5-5.5',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  money: 'M12 2v20M17 6H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
  bounce: 'M4 14l4-4 4 4 8-8M14 6h6v6',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6L6 18',
  minus: 'M6 12h12',
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  bug: 'M12 3l10 18H2zM12 10v5M12 18v.5',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-5 0-5-5-2-4 2 .6 2 4 2 4s0-3.4 2-4c3-1 3 4-2 4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  key: 'M14 4a6 6 0 11-4.5 10L4 19.5V22h3v-2h2v-2h2l1-1A6 6 0 0114 4zM16 8h.01',
  lock: 'M6 11h12v9H6zM8 11V7a4 4 0 018 0v4M12 15v2',
  plus: 'M12 5v14M5 12h14',
  up: 'M12 20V5M6 11l6-6 6 6',
  diagram: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13.5a3 3 0 110 6 3 3 0 010-6z',
};

export function Icon({ name, size }: { name: keyof typeof P | string; size?: number }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" style={size ? { width: size, height: size } : undefined}><path d={P[name] ?? P.event} /></svg>;
}
