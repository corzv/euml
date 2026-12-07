// Láminas de cabecera de los correos, dibujadas en la notación (objetos, estados, paquetes, clases, secuencia).
// Son la fuente de los PNG en apps/web/public/email: scripts/email-assets.mjs las renderiza a 2x. Cada una tiene la
// versión ancha (560) y la de teléfono (360, apilada). Los textos son genéricos: la misma imagen le llega a todos.

const INK = '#262624', INK2 = '#5e5e5a', INK3 = '#8c8c87', PLATE = '#f7f7f5';
const SANS = 'IBM Plex Sans, Arial, sans-serif', COND = 'IBM Plex Sans Condensed, Arial Narrow, sans-serif', MONO = 'IBM Plex Mono, Consolas, monospace';

type TextOpts = { size?: number; fam?: string; w?: number; fill?: string; anchor?: 'start' | 'middle' | 'end'; extra?: string };
const t = (x: number, y: number, s: string, { size = 11, fam = SANS, w = 400, fill = INK, anchor = 'start', extra = '' }: TextOpts = {}) =>
  `<text x="${x}" y="${y}" font-family="${fam}" font-size="${size}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}" ${extra}>${s}</text>`;
const line = (d: string, { w = 1.5, dash = '', color = INK } = {}) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const head = (x: number, y: number, dir: 'r' | 'l' | 'd' | 'u', open = false) => {
  const d = { r: `M${x - 8} ${y - 4.5}L${x} ${y}L${x - 8} ${y + 4.5}`, l: `M${x + 8} ${y - 4.5}L${x} ${y}L${x + 8} ${y + 4.5}`, d: `M${x - 4.5} ${y - 8}L${x} ${y}L${x + 4.5} ${y - 8}`, u: `M${x - 4.5} ${y + 8}L${x} ${y}L${x + 4.5} ${y + 8}` }[dir];
  return open ? `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.5"/>` : `<path d="${d}Z" fill="${INK}"/>`;
};
const box = (x: number, y: number, w: number, h: number, { rx = 6, fill = '#fff', sw = 1.5, dash = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${INK}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const tick = (cx: number, cy: number, r = 7) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${INK}"/><path d="m${cx - 3.5} ${cy} 2.4 2.4 4.6-4.6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
const cross = (cx: number, cy: number) => `<circle cx="${cx}" cy="${cy}" r="9" fill="#fff" stroke="${INK}" stroke-width="1.5"/><path d="m${cx - 4} ${cy - 4} 8 8m0-8-8 8" stroke="${INK}" stroke-width="1.5"/>`;

/** Marco de lámina: fondo liso con retícula de puntos, marcas de corte y número de figura. */
function plate(inner: string, fig: string, w: number, h: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="#d9d9d4"/></pattern></defs>
<rect width="${w}" height="${h}" fill="${PLATE}"/><rect width="${w}" height="${h}" fill="url(#dots)"/>
${line(`M12 22V12h10M${w - 12} 22V12h-10M12 ${h - 22}v10h10M${w - 12} ${h - 22}v10h-10`, { w: 1, color: INK3 })}
${t(28, 20, fig, { size: 9, fam: MONO, fill: INK3 })}
${inner}</svg>`;
}

// ---------------------------------------------------------------- patrones

type Row = [string, string, ('strong' | 'muted')?];
/** Un objeto UML (nombre subrayado y atributos clave = valor). */
function object(x: number, y: number, w: number, name: string, rows: Row[], { strong = false, big = false, done = false } = {}) {
  const fs = big ? 12.5 : 10.5, lh = big ? 20 : 20, hh = big ? 36 : 36, h = hh + 14 + rows.length * lh;
  return box(x, y, w, h, { sw: strong ? 2.2 : 1.5 }) +
    t(x + w / 2, y + 24, name, { size: big ? 16 : 14, fam: COND, w: 700, anchor: 'middle', extra: 'text-decoration="underline"' }) +
    line(`M${x} ${y + hh}H${x + w}`, { w: 1.2 }) +
    rows.map(([k, v, tone], i) => {
      const ty = y + hh + 22 + i * lh, kx = x + 14, label = `${k} = `;
      return t(kx, ty, label, { size: fs, fam: MONO, fill: INK2 }) +
        t(kx + label.length * fs * 0.6, ty, v, { size: fs, fam: MONO, fill: tone === 'muted' ? INK3 : tone === 'strong' ? INK : INK2, w: tone === 'strong' ? 600 : 400 });
    }).join('') + (done ? tick(x + w - 18, y + h - 18, big ? 8 : 7) : '');
}
const objHeight = (rows: number) => 50 + rows * 20;

/** Antes y después del mismo objeto, unidos por un mensaje. */
function objectChange(fig: string, name: string, before: Row[], after: Row[], label: string) {
  const n = Math.max(before.length, after.length), oh = objHeight(n);
  const lgY = Math.round((230 - oh) / 2) + 4, mid = lgY + oh / 2;
  const lg = plate(
    object(44, lgY, 196, name, before) + line(`M240 ${mid}H316`) + head(324, mid, 'r', true) + t(282, mid - 9, label, { size: 10, fam: MONO, fill: INK2, anchor: 'middle' }) +
    object(324, lgY, 196, name, after, { strong: true, done: true }), fig, 560, 230);
  const smH = 40 + oh + 58 + oh + 30;
  const sm = plate(
    object(40, 40, 280, name, before, { big: true }) + line(`M180 ${40 + oh}V${40 + oh + 50}`) + head(180, 40 + oh + 58, 'd', true) +
    t(192, 40 + oh + 33, label, { size: 12, fam: MONO, fill: INK2 }) +
    object(40, 40 + oh + 58, 280, name, after, { strong: true, big: true, done: true }), fig.split(',')[0]!, 360, smH);
  return { lg, sm };
}

/** Máquina de estados: inicio, estados con transiciones rotuladas y fin. */
function stateFlow(fig: string, states: string[], labels: string[], note?: string) {
  // Ancha: en fila.
  const sw = 132, gap = (432 - states.length * sw) / (states.length - 1), y = 115;
  let lg = `<circle cx="34" cy="${y}" r="8" fill="${INK}"/>` + line(`M42 ${y}H${50 - 8 + 4}`) + head(54, y, 'r');
  states.forEach((s, i) => {
    const x = 54 + i * (sw + gap);
    lg += box(x, y - 24, sw, 48, { rx: 22, sw: i === states.length - 1 ? 2.2 : 1.5 }) + t(x + sw / 2, y + 5, s, { size: 13, fam: COND, w: 700, anchor: 'middle' });
    if (i < states.length - 1) {
      const x2 = x + sw + gap;
      lg += line(`M${x + sw} ${y}H${x2 - 8}`) + head(x2, y, 'r') + t(x + sw + gap / 2, y - 10, labels[i]!, { size: 10, fam: MONO, fill: INK2, anchor: 'middle' });
    }
  });
  const end = 54 + states.length * sw + (states.length - 1) * gap;
  lg += line(`M${end} ${y}H${end + 14}`) + head(end + 22, y, 'r') + `<circle cx="${end + 32}" cy="${y}" r="10" fill="none" stroke="${INK}" stroke-width="1.5"/><circle cx="${end + 32}" cy="${y}" r="5.5" fill="${INK}"/>`;
  if (note) lg += t(280, 190, note, { size: 9.5, fam: MONO, fill: INK3, anchor: 'middle' });
  // Teléfono: en columna.
  let sm = `<circle cx="180" cy="46" r="8" fill="${INK}"/>` + line('M180 54V74') + head(180, 82, 'd');
  let yy = 82;
  states.forEach((s, i) => {
    sm += box(90, yy, 180, 46, { rx: 22, sw: i === states.length - 1 ? 2.2 : 1.5 }) + t(180, yy + 28, s, { size: 15, fam: COND, w: 700, anchor: 'middle' });
    yy += 46;
    if (i < states.length - 1) { sm += line(`M180 ${yy}V${yy + 50}`) + head(180, yy + 58, 'd') + t(192, yy + 33, labels[i]!, { size: 12, fam: MONO, fill: INK2 }); yy += 58; }
  });
  sm += line(`M180 ${yy}V${yy + 18}`) + head(180, yy + 26, 'd') + `<circle cx="180" cy="${yy + 36}" r="10" fill="none" stroke="${INK}" stroke-width="1.5"/><circle cx="180" cy="${yy + 36}" r="5.5" fill="${INK}"/>`;
  if (note) sm += t(180, yy + 68, note, { size: 11, fam: MONO, fill: INK3, anchor: 'middle' });
  return { lg: plate(lg, fig, 560, 230), sm: plate(sm, fig.split(',')[0]!, 360, yy + (note ? 90 : 66)) };
}

/** Generalización entre planes: el plan nuevo hereda todo lo del anterior. */
function planHero(fig: string, base: [string, string[]], plan: [string, string[]]) {
  const cls = (x: number, y: number, w: number, [name, attrs]: [string, string[]], dark: boolean, big: boolean) => {
    const fs = big ? 12 : 10.5, lh = big ? 18 : 18, h = 56 + attrs.length * lh + 10;
    return (dark
      ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#fff" stroke="${INK}" stroke-width="2.2"/><path d="M${x} ${y + 6}a6 6 0 0 1 6-6h${w - 12}a6 6 0 0 1 6 6v46H${x}z" fill="${INK}"/>`
      : box(x, y, w, h) + line(`M${x} ${y + 52}H${x + w}`, { w: 1.2 })) +
      t(x + w / 2, y + 20, '«plan»', { size: big ? 11 : 9.5, fam: MONO, fill: dark ? '#bdbdb7' : INK3, anchor: 'middle' }) +
      t(x + w / 2, y + 40, name, { size: big ? 17 : 15, fam: COND, w: 700, fill: dark ? '#fff' : INK, anchor: 'middle' }) +
      attrs.map((a, i) => t(x + 14, y + 72 + i * lh, `+ ${a}`, { size: fs, fam: MONO, fill: i === 0 && dark ? INK : INK2, w: i === 0 && dark ? 600 : 400 })).join('');
  };
  const hb = 56 + base[1].length * 18 + 10, hp = 56 + plan[1].length * 18 + 10;
  const yb = Math.round((230 - hb) / 2) + 4, yp = Math.round((230 - hp) / 2) + 4, mid = yb + hb / 2;
  const lg = plate(cls(40, yb, 180, base, false, false) + line(`M322 ${mid}H236`) + `<path d="M220 ${mid}l16-8v16z" fill="#fff" stroke="${INK}" stroke-width="1.5"/>` +
    t(278, mid - 10, 'extends', { size: 10, fam: MONO, fill: INK2, anchor: 'middle' }) + cls(322, yp, 198, plan, true, false), fig, 560, 230);
  const by = 40, py = by + hb + 58;
  const sm = plate(cls(60, by, 240, base, false, true) + line(`M180 ${py}V${by + hb + 16}`) + `<path d="M180 ${by + hb}l-8 16h16z" fill="#fff" stroke="${INK}" stroke-width="1.5"/>` +
    t(192, by + hb + 40, 'extends', { size: 12, fam: MONO, fill: INK2 }) + cls(40, py, 280, plan, true, true), fig.split(',')[0]!, 360, py + hp + 30);
  return { lg, sm };
}

// ---------------------------------------------------------------- láminas fijas

function invite() {
  const members = (cx0: number, cy: number, step: number, r: number, size: number) =>
    [1, 1, 0, 1, 0].map((on, i) => `<circle cx="${cx0 + i * step}" cy="${cy}" r="${r}" fill="${on ? INK : '#fff'}" stroke="${INK}" stroke-width="1.5"/>`).join('') +
    t(cx0 + 5 * step - step / 2 + 6, cy + 4, '+', { size, fam: MONO, fill: INK3 });
  const lg = plate(
    line('M44 46h96l8 16', { w: 1.5 }).replace('fill="none"', 'fill="#fff"') + box(44, 62, 300, 128, { rx: 3 }) + t(54, 58, '«workspace»', { size: 9, fam: MONO, fill: INK3 }) +
    t(60, 92, 'Your team', { size: 17, fam: COND, w: 700 }) + t(60, 108, 'members, projects, diagrams', { size: 9.5, fam: MONO, fill: INK3 }) + members(82, 150, 44, 16, 13) +
    `<circle cx="470" cy="126" r="24" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3"/>` + t(470, 130, 'you', { size: 11, fam: MONO, w: 600, anchor: 'middle' }) +
    line('M446 126H352', { dash: '5 4' }) + head(346, 126, 'l', true) + t(398, 116, '«invite»', { size: 10, fam: MONO, fill: INK2, anchor: 'middle' }),
    'fig. 01 — package diagram, team', 560, 230);
  const sm = plate(
    line('M40 40h96l8 16').replace('fill="none"', 'fill="#fff"') + box(40, 56, 280, 124, { rx: 3 }) + t(50, 52, '«workspace»', { size: 10.5, fam: MONO, fill: INK3 }) +
    t(56, 88, 'Your team', { size: 19, fam: COND, w: 700 }) + t(56, 106, 'members, projects', { size: 11.5, fam: MONO, fill: INK3 }) + members(76, 146, 42, 17, 15) +
    line('M180 232V188', { dash: '5 4' }) + head(180, 182, 'u', true) + t(192, 214, '«invite»', { size: 12, fam: MONO, fill: INK2 }) +
    `<circle cx="180" cy="262" r="26" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3"/>` + t(180, 267, 'you', { size: 13, fam: MONO, w: 600, anchor: 'middle' }),
    'fig. 01 — package diagram', 360, 312);
  return { lg, sm };
}

function paymentFailed() {
  const life = (cols: [string, number][], y0: number, bw: number, bh: number, size: number, end: number) =>
    cols.map(([n, x]) => box(x - bw / 2, y0, bw, bh, { rx: 4 }) + t(x, y0 + bh / 2 + size / 3, n, { size, fam: COND, w: 700, anchor: 'middle' }) + line(`M${x} ${y0 + bh}V${end}`, { w: 1, dash: '4 3', color: INK3 })).join('');
  const lg = plate(
    life([['eUML', 110], ['Stripe', 280], ['Your bank', 450]], 34, 104, 28, 12, 214) +
    line('M110 92H272') + head(280, 92, 'r') + t(195, 85, 'charge', { size: 10, fam: MONO, fill: INK2, anchor: 'middle' }) +
    line('M280 122H442') + head(450, 122, 'r') + t(365, 115, 'authorize', { size: 10, fam: MONO, fill: INK2, anchor: 'middle' }) +
    line('M450 152H288', { dash: '5 4' }) + head(280, 152, 'l', true) + t(365, 145, 'declined', { size: 10, fam: MONO, w: 600, anchor: 'middle' }) + cross(280, 152) +
    line('M280 186H118', { dash: '5 4' }) + head(110, 186, 'l', true) + t(195, 179, 'retry soon', { size: 10, fam: MONO, fill: INK2, anchor: 'middle' }),
    'fig. 01 — sequence diagram, renewal', 560, 230);
  const sm = plate(
    life([['eUML', 66], ['Stripe', 180], ['Bank', 294]], 36, 84, 30, 13.5, 250) +
    line('M66 100H172') + head(180, 100, 'r') + t(123, 92, 'charge', { size: 11.5, fam: MONO, fill: INK2, anchor: 'middle' }) +
    line('M180 140H286') + head(294, 140, 'r') + t(237, 132, 'authorize', { size: 11.5, fam: MONO, fill: INK2, anchor: 'middle' }) +
    line('M294 180H188', { dash: '5 4' }) + head(180, 180, 'l', true) + t(237, 172, 'declined', { size: 11.5, fam: MONO, w: 600, anchor: 'middle' }) + cross(180, 180) +
    line('M180 222H74', { dash: '5 4' }) + head(66, 222, 'l', true) + t(123, 214, 'retry', { size: 11.5, fam: MONO, fill: INK2, anchor: 'middle' }),
    'fig. 01 — sequence diagram', 360, 270);
  return { lg, sm };
}

// ---------------------------------------------------------------- catálogo

export const HEROES: Record<string, { lg: string; sm: string }> = {
  // Cuenta.
  confirm: objectChange('fig. 01 — object diagram, your account', 'you : User', [['email', 'your address'], ['status', 'pending', 'muted']], [['email', 'your address'], ['status', 'active', 'strong']], '«confirm»'),
  recovery: stateFlow('fig. 01 — state machine, password', ['Locked out', 'New password'], ['reset link'], 'ignore this email and nothing changes'),
  magic: stateFlow('fig. 01 — state machine, sign in', ['Signed out', 'Signed in'], ['magic link'], 'the link works once'),
  welcome: stateFlow('fig. 01 — state machine, invitation', ['Invited', 'Member'], ['accept'], 'set a password when you join'),
  'email-change': objectChange('fig. 01 — object diagram, your account', 'you : User', [['email', 'current address', 'muted']], [['email', 'new address', 'strong']], '«change email»'),
  'mfa-email': stateFlow('fig. 01 — state machine, two-step sign in', ['Password ok', 'Signed in'], ['code by email'], 'the code expires in 10 minutes'),
  reauth: stateFlow('fig. 01 — state machine, verification', ['Change requested', 'Verified'], ['one-time code'], 'the code expires soon'),
  // Avisos de seguridad.
  'password-changed': objectChange('fig. 01 — object diagram, your account', 'you : User', [['password', '••••••••', 'muted'], ['changed', 'before', 'muted']], [['password', '••••••••', 'strong'], ['changed', 'just now', 'strong']], '«update»'),
  'email-changed': objectChange('fig. 01 — object diagram, your account', 'you : User', [['email', 'old address', 'muted']], [['email', 'new address', 'strong']], '«changed»'),
  'identity-linked': objectChange('fig. 01 — object diagram, sign-in methods', 'you : User', [['identities', '1', 'muted']], [['identities', '2', 'strong']], '«link»'),
  'identity-unlinked': objectChange('fig. 01 — object diagram, sign-in methods', 'you : User', [['identities', '2', 'muted']], [['identities', '1', 'strong']], '«unlink»'),
  'mfa-on': objectChange('fig. 01 — object diagram, sign-in security', 'you : User', [['factors', '1', 'muted'], ['level', 'aal1', 'muted']], [['factors', '2', 'strong'], ['level', 'aal2', 'strong']], '«enroll»'),
  'mfa-off': objectChange('fig. 01 — object diagram, sign-in security', 'you : User', [['factors', '2', 'muted'], ['level', 'aal2', 'muted']], [['factors', '1', 'strong'], ['level', 'aal1', 'strong']], '«remove»'),
  // Plataforma.
  invite: invite(),
  'plan-pro': planHero('fig. 01 — class diagram, your plan', ['Free', ['cloud: 3', 'export: .euml', 'editor: full']], ['Pro Personal', ['cloud: unlimited', 'export: png | svg | pdf', 'docs: generated', 'price: $8 / month']]),
  'plan-team': planHero('fig. 01 — class diagram, your plan', ['Pro Personal', ['cloud: unlimited', 'export: png | svg | pdf', 'docs: generated']], ['Team', ['workspaces: shared', 'members: invite + roles', 'everything in Pro', 'price: $12 / seat']]),
  'payment-failed': paymentFailed(),
};
