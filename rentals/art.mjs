// Generated artwork for the Quayward Lettings demo: property elevations, room drawings and the area map.
// Everything is drawn from the parameters in content/site.json, so no photos or map tiles are needed.
// A live site replaces these with the property's own photographs and a real map provider.

let counter = 0;
const uid = (p) => `${p}${++counter}`;
export const resetIds = () => { counter = 0; };

// ---------- colour helpers ----------
const toRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r) => '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mix = (a, b, t) => { const x = toRgb(a), y = toRgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const darken = (c, t) => mix(c, '#000000', t);
const lighten = (c, t) => mix(c, '#FFFFFF', t);

const INK = '#1E2A26';
const SKY = '#E3E9E6';
const GLASS = '#A9BEC2';
const SLATE = '#4B5553';
const HEDGE = '#6F8B5D';
const PAVE = '#D2CCBE';
const line = `stroke="${INK}" stroke-opacity=".5" stroke-width="1.4" stroke-linejoin="round"`;

const svgOpen = (label, cls = 'art') =>
  `<svg class="${cls}" viewBox="0 0 400 280" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label.replace(/"/g, '&quot;')}" focusable="false">`;

function brick(id, op = 0.1) {
  return `<pattern id="${id}" width="24" height="10" patternUnits="userSpaceOnUse"><path d="M0 .5H24M0 5.5H24M.5 0V5M12.5 5V10" stroke="#000" stroke-opacity="${op}" fill="none"/></pattern>`;
}

function sash(x, y, w, h, trim) {
  const g = 4;
  return `<g ${line}><rect x="${x - 3}" y="${y - 5}" width="${w + 6}" height="5" fill="${trim}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${trim}"/>` +
    `<rect x="${x + g}" y="${y + g}" width="${w - 2 * g}" height="${h - 2 * g}" fill="${GLASS}"/>` +
    `<path d="M${x + g} ${y + h / 2}H${x + w - g}M${x + w / 2} ${y + g}V${y + h - g}" fill="none"/>` +
    `<path d="M${x + g + 4} ${y + h - g - 6}L${x + w / 2 - 4} ${y + g + 6}" stroke="#fff" stroke-opacity=".55" fill="none"/>` +
    `<rect x="${x - 4}" y="${y + h}" width="${w + 8}" height="4" fill="${trim}"/></g>`;
}

function lamp(x) {
  return `<g ${line}><path d="M${x} 252V150" fill="none" stroke-width="2.4" stroke-opacity=".8"/><path d="M${x - 7} 150h14l-3 -12h-8z" fill="#2E3A36"/><rect x="${x - 4}" y="250" width="8" height="4" fill="#2E3A36"/></g>`;
}

function ground() {
  return `<rect x="0" y="250" width="400" height="30" fill="${PAVE}"/><path d="M0 268H400" stroke="${INK}" stroke-opacity=".25"/>`;
}

// ---------- elevations ----------
function terrace(p, id) {
  const { wall, trim, door } = p.look;
  const floors = p.look.floors || 2;
  const L = 70, R = 330, gTop = 158, base = 250;
  const h = floors === 3 ? 62 : 86;
  const top = gTop - h * (floors - 1);
  const roofTop = top - 32;
  let s = `<defs>${brick(id)}</defs><rect width="400" height="280" fill="${SKY}"/>`;
  // neighbours
  const nb = mix(wall, SKY, 0.55);
  s += `<rect x="-2" y="${top + 6}" width="72" height="${base - top}" fill="${nb}"/><rect x="330" y="${top + 6}" width="72" height="${base - top}" fill="${nb}"/>`;
  for (let i = 0; i < floors; i++) {
    const wy = (i === 0 ? gTop + 18 : gTop - h * i + 14);
    s += `<rect x="16" y="${wy}" width="34" height="${i === 0 ? 50 : h * 0.55}" fill="${mix(GLASS, SKY, 0.5)}"/><rect x="350" y="${wy}" width="34" height="${i === 0 ? 50 : h * 0.55}" fill="${mix(GLASS, SKY, 0.5)}"/>`;
  }
  // roof + chimney
  s += `<g ${line}><rect x="${R - 66}" y="${roofTop - 16}" width="28" height="30" fill="${darken(wall, 0.15)}"/><rect x="${R - 62}" y="${roofTop - 24}" width="7" height="9" fill="#B5643F"/><rect x="${R - 50}" y="${roofTop - 22}" width="7" height="7" fill="#B5643F"/>` +
    `<path d="M${L - 8} ${top}L${L + 22} ${roofTop}H${R - 22}L${R + 8} ${top}Z" fill="${SLATE}"/></g>`;
  // facade
  s += `<g ${line}><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="${wall}"/></g><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="url(#${id})"/>`;
  s += `<g ${line}><rect x="${L - 6}" y="${top}" width="${R - L + 12}" height="8" fill="${trim}"/>`;
  for (let i = 1; i < floors; i++) s += `<rect x="${L - 3}" y="${gTop - h * (i - 1) - 6}" width="${R - L + 6}" height="5" fill="${trim}"/>`;
  s += `</g>`;
  // upper windows
  for (let i = 1; i < floors; i++) {
    const y = gTop - h * i + 16;
    const wh = h - 34;
    [96, 168, 250].forEach((x) => { s += sash(x, y, 44, wh, trim); });
  }
  // bay window
  s += `<g ${line}><path d="M82 ${gTop + 8}H218L208 ${gTop - 4}H92Z" fill="${SLATE}"/><rect x="88" y="${gTop + 8}" width="124" height="80" fill="${trim}"/>` +
    [94, 128, 178].map((x, i) => `<rect x="${x}" y="${gTop + 16}" width="${i === 1 ? 44 : 28}" height="50" fill="${GLASS}"/>`).join('') +
    `<path d="M94 ${gTop + 34}H206" fill="none"/><rect x="94" y="${gTop + 72}" width="112" height="10" fill="${darken(trim, 0.06)}"/></g>`;
  // door
  s += `<g ${line}><rect x="240" y="${base - 6}" width="62" height="6" fill="#BDB6A8"/><rect x="244" y="${gTop + 2}" width="54" height="${base - gTop - 8}" fill="${trim}"/>` +
    `<path d="M252 ${gTop + 30}A19 19 0 0 1 290 ${gTop + 30}Z" fill="${GLASS}"/><rect x="252" y="${gTop + 30}" width="38" height="${base - gTop - 36}" fill="${door}"/>` +
    `<rect x="258" y="${gTop + 38}" width="11" height="22" fill="none"/><rect x="273" y="${gTop + 38}" width="11" height="22" fill="none"/><rect x="258" y="${gTop + 66}" width="26" height="12" fill="none"/>` +
    `<circle cx="285" cy="${gTop + 62}" r="2" fill="#D9B45A"/></g>`;
  // front wall + hedge
  s += ground();
  s += `<g ${line}><rect x="${L}" y="238" width="160" height="14" fill="${darken(wall, 0.12)}"/><rect x="${L + 6}" y="226" width="146" height="16" rx="8" fill="${HEDGE}"/></g>`;
  s += lamp(366);
  return s;
}

function semi(p, id) {
  const { wall, trim, door } = p.look;
  const L = 46, R = 290, gTop = 160, base = 250, top = 72;
  let s = `<defs>${brick(id)}</defs><rect width="400" height="280" fill="${SKY}"/>`;
  s += `<rect x="-2" y="${top + 4}" width="48" height="${base - top}" fill="${mix(wall, SKY, 0.55)}"/>`;
  s += `<g ${line}><rect x="${L + 30}" y="18" width="26" height="40" fill="${darken(wall, 0.15)}"/><path d="M${L - 10} ${top}L${L + 40} 30H${R - 40}L${R + 10} ${top}Z" fill="${SLATE}"/></g>`;
  s += `<g ${line}><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="${wall}"/></g><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="url(#${id})"/>`;
  s += `<g ${line}><rect x="${L - 4}" y="${gTop - 6}" width="${R - L + 8}" height="5" fill="${trim}"/></g>`;
  [70, 140, 222].forEach((x) => { s += sash(x, top + 18, 46, 52, trim); });
  // bay + door
  s += `<g ${line}><path d="M60 ${gTop + 8}H190L180 ${gTop - 4}H70Z" fill="${SLATE}"/><rect x="66" y="${gTop + 8}" width="118" height="80" fill="${trim}"/>` +
    [72, 104, 152].map((x, i) => `<rect x="${x}" y="${gTop + 16}" width="${i === 1 ? 44 : 26}" height="52" fill="${GLASS}"/>`).join('') + `</g>`;
  s += `<g ${line}><rect x="214" y="${gTop + 2}" width="54" height="${base - gTop - 6}" fill="${trim}"/><path d="M222 ${gTop + 14}H260V${base - 4}H222Z" fill="${door}"/><rect x="226" y="${gTop + 20}" width="30" height="20" fill="${GLASS}"/><circle cx="255" cy="${gTop + 56}" r="2" fill="#D9B45A"/><path d="M206 ${gTop + 2}H276L270 ${gTop - 8}H212Z" fill="${SLATE}"/></g>`;
  s += ground();
  // driveway and car
  s += `<rect x="296" y="246" width="104" height="8" fill="#C4BDAE"/>`;
  s += `<g ${line}><path d="M304 238C306 222 316 214 330 212H360C374 214 384 224 390 238V246H304Z" fill="#5E7286"/><path d="M318 224C322 218 328 216 336 216H356C364 217 370 220 374 226Z" fill="${GLASS}"/><circle cx="322" cy="246" r="8" fill="#2A302E"/><circle cx="374" cy="246" r="8" fill="#2A302E"/></g>`;
  s += `<g ${line}><rect x="${L}" y="238" width="150" height="14" fill="${darken(wall, 0.12)}"/><rect x="${L + 6}" y="226" width="138" height="16" rx="8" fill="${HEDGE}"/></g>`;
  return s;
}

function cottage(p, id) {
  const { wall, trim, door } = p.look;
  const L = 96, R = 304, gTop = 172, base = 250, top = 100;
  let s = `<defs>${brick(id, 0.07)}</defs><rect width="400" height="280" fill="${SKY}"/>`;
  s += `<rect x="-2" y="${top + 6}" width="98" height="${base - top}" fill="${mix(wall, SKY, 0.45)}"/>`;
  s += `<g ${line}><rect x="${R - 40}" y="54" width="24" height="34" fill="${darken(wall, 0.2)}"/><path d="M${L - 8} ${top}L${L + 26} 64H${R}V${top}Z" fill="${SLATE}"/><path d="M${R} 64L${R + 10} ${top}H${R}Z" fill="${darken(SLATE, 0.2)}"/></g>`;
  s += `<g ${line}><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="${wall}"/></g><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="url(#${id})"/>`;
  [120, 238].forEach((x) => { s += sash(x, top + 14, 44, 46, trim); });
  s += sash(120, gTop + 6, 44, 50, trim);
  s += `<g ${line}><rect x="226" y="${gTop - 2}" width="52" height="${base - gTop}" fill="${trim}"/><rect x="234" y="${gTop + 6}" width="36" height="${base - gTop - 8}" fill="${door}"/><rect x="240" y="${gTop + 12}" width="24" height="12" fill="${GLASS}"/><circle cx="265" cy="${gTop + 44}" r="2" fill="#2B2B2B"/></g>`;
  s += ground();
  s += `<g ${line}><circle cx="350" cy="196" r="34" fill="${HEDGE}"/><circle cx="374" cy="214" r="24" fill="${darken(HEDGE, 0.12)}"/><path d="M352 250V218" stroke-width="4"/></g>`;
  s += lamp(40);
  return s;
}

function block(p, id) {
  const { wall, trim } = p.look;
  const floors = p.look.floors || 6;
  const penthouse = /penthouse/i.test(p.subtype);
  const L = 56, R = 344, gTop = 204, base = 250;
  const h = (gTop - 38) / (floors - 1);
  const top = gTop - h * (floors - 1);
  const panel = `<pattern id="${id}" width="18" height="${h}" patternUnits="userSpaceOnUse"><path d="M.5 0V${h}" stroke="#000" stroke-opacity=".06"/></pattern>`;
  let s = `<defs>${panel}</defs><rect width="400" height="280" fill="${SKY}"/>`;
  s += `<rect x="12" y="${top + 26}" width="60" height="${base - top}" fill="${mix(wall, SKY, 0.6)}"/><rect x="322" y="${top + 40}" width="70" height="${base - top}" fill="${mix(trim, SKY, 0.75)}"/>`;
  const bodyTop = penthouse ? top + h : top;
  s += `<g ${line}><rect x="${L}" y="${bodyTop}" width="${R - L}" height="${base - bodyTop}" fill="${wall}"/></g><rect x="${L}" y="${bodyTop}" width="${R - L}" height="${base - bodyTop}" fill="url(#${id})"/>`;
  if (penthouse) {
    s += `<g ${line}><rect x="${L + 34}" y="${top}" width="${R - L - 68}" height="${h}" fill="${lighten(wall, 0.2)}"/>` +
      [0, 1, 2, 3].map((i) => `<rect x="${L + 44 + i * 54}" y="${top + 6}" width="44" height="${h - 10}" fill="${GLASS}"/>`).join('') +
      `<rect x="${L - 4}" y="${top + h - 4}" width="${R - L + 8}" height="5" fill="${trim}"/>` +
      `<path d="M${L} ${top + h - 4}V${top + h - 18}H${R}V${top + h - 4}" fill="none"/>` +
      Array.from({ length: 24 }, (_, i) => `<path d="M${L + 6 + i * 12} ${top + h - 18}V${top + h - 4}" fill="none" stroke-opacity=".3"/>`).join('') + `</g>`;
  } else {
    s += `<g ${line}><rect x="${L - 4}" y="${top - 4}" width="${R - L + 8}" height="6" fill="${trim}"/></g>`;
  }
  const colW = (R - L) / 4;
  for (let f = penthouse ? 1 : 0; f < floors - 1; f++) {
    const y = top + f * h;
    for (let c = 0; c < 4; c++) {
      const x = L + c * colW + (colW - 42) / 2;
      const wh = h * 0.66;
      s += `<g ${line}><rect x="${x}" y="${y + h * 0.16}" width="42" height="${wh}" fill="${GLASS}"/><path d="M${x + 21} ${y + h * 0.16}V${y + h * 0.16 + wh}" fill="none"/>`;
      if (c === 1 || c === 3) {
        const by = y + h * 0.16 + wh;
        s += `<rect x="${x - 8}" y="${by - 1}" width="58" height="4" fill="${trim}"/><rect x="${x - 6}" y="${by - h * 0.32}" width="54" height="${h * 0.32}" fill="${lighten(GLASS, 0.4)}" fill-opacity=".55"/>`;
      }
      s += `</g>`;
    }
    s += `<path d="M${L} ${y + h}H${R}" stroke="#000" stroke-opacity=".12"/>`;
  }
  // ground floor
  s += `<g ${line}><rect x="${L}" y="${gTop}" width="${R - L}" height="${base - gTop}" fill="${darken(trim, 0.05)}"/>` +
    Array.from({ length: 7 }, (_, i) => `<rect x="${L + 6 + i * 40.5}" y="${gTop + 6}" width="34" height="${base - gTop - 6}" fill="${GLASS}"/>`).join('') +
    `<rect x="${L + 112}" y="${gTop - 6}" width="70" height="8" fill="${trim}"/></g>`;
  s += ground();
  // street trees
  s += `<g ${line}><path d="M30 252V214" stroke-width="3"/><circle cx="30" cy="204" r="22" fill="${HEDGE}"/><path d="M372 252V210" stroke-width="3"/><circle cx="372" cy="198" r="24" fill="${darken(HEDGE, 0.1)}"/></g>`;
  return s;
}

function warehouse(p, id) {
  const { wall, trim, door } = p.look;
  const floors = p.look.floors || 3;
  const L = 48, R = 352, base = 250;
  const h = floors >= 4 ? 40 : 50;
  const top = base - h * floors;
  const ghost = /loft/i.test(p.slug) ? 'WHARF WORKS' : 'GRAIN STORE';
  let s = `<defs>${brick(id, 0.12)}</defs><rect width="400" height="280" fill="${SKY}"/>`;
  s += `<g ${line}><path d="M${L} ${top}V${top - 18}H170L200 ${top - 46}L230 ${top - 18}H${R}V${top}Z" fill="${darken(wall, 0.06)}"/><circle cx="200" cy="${top - 22}" r="9" fill="${GLASS}"/></g>`;
  s += `<g ${line}><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="${wall}"/></g><rect x="${L}" y="${top}" width="${R - L}" height="${base - top}" fill="url(#${id})"/>`;
  s += `<rect x="${L + 20}" y="${top - 16}" width="${R - L - 40}" height="14" fill="${lighten(wall, 0.1)}" stroke="none"/><text x="200" y="${top - 5}" text-anchor="middle" font-size="12" font-weight="700" letter-spacing="6" fill="#FFFFFF" fill-opacity=".55" font-family="Archivo, Arial, sans-serif">${ghost}</text>`;
  const cols = 5, colW = (R - L) / cols;
  for (let f = 0; f < floors - 1; f++) {
    const y = top + f * h + 8;
    const wh = h - 16;
    for (let c = 0; c < cols; c++) {
      const w = 30, x = L + c * colW + (colW - w) / 2, r = w / 2;
      s += `<g ${line}><path d="M${x - 3} ${y + wh + 3}V${y + r}A${r + 3} ${r + 3} 0 0 1 ${x + w + 3} ${y + r}V${y + wh + 3}Z" fill="${darken(wall, 0.18)}"/>` +
        `<path d="M${x} ${y + wh}V${y + r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + wh}Z" fill="${GLASS}"/>` +
        `<path d="M${x + w / 2} ${y + 1}V${y + wh}M${x} ${y + r + 4}H${x + w}M${x} ${y + r + (wh - r) / 2 + 2}H${x + w}" fill="none" stroke="${trim}" stroke-opacity=".9"/></g>`;
    }
  }
  // ground floor: carriage door and windows
  const gy = base - h + 6;
  s += `<g ${line}><path d="M176 ${base}V${gy + 16}A24 24 0 0 1 224 ${gy + 16}V${base}Z" fill="${door}"/><path d="M200 ${gy - 8}V${base}" fill="none" stroke="#fff" stroke-opacity=".3"/>` +
    [L + 20, L + 74, 252, 306].map((x) => `<rect x="${x}" y="${gy}" width="30" height="${h - 12}" fill="${GLASS}"/><path d="M${x + 15} ${gy}V${gy + h - 12}M${x} ${gy + (h - 12) / 2}H${x + 30}" fill="none" stroke="${trim}" stroke-opacity=".9"/>`).join('') + `</g>`;
  s += ground();
  s += `<g ${line}><rect x="356" y="236" width="36" height="14" fill="#6E5A44"/><circle cx="364" cy="230" r="8" fill="${HEDGE}"/><circle cx="380" cy="228" r="10" fill="${darken(HEDGE, 0.1)}"/></g>`;
  return s;
}

export function elevation(p, label, cls) {
  const id = uid('a');
  let body;
  if (p.type === 'studio') body = warehouse(p, id);
  else if (p.type === 'flat' && /maisonette|garden/i.test(p.subtype)) body = terrace({ ...p, look: { ...p.look, floors: /maisonette/i.test(p.subtype) ? 3 : 2 } }, id);
  else if (p.type === 'flat') body = block(p, id);
  else if (/semi/i.test(p.subtype)) body = semi(p, id);
  else if (/cottage/i.test(p.subtype)) body = cottage(p, id);
  else body = terrace(p, id);
  return `${svgOpen(label, cls)}${body}</svg>`;
}

// ---------- interiors ----------
function room(p) {
  const accent = p.look.accent;
  return { accent, wallTint: mix(accent, '#F4F1EA', 0.86), soft: mix(accent, '#FFFFFF', 0.55), deep: darken(accent, 0.18) };
}
const floorWood = () => `<rect x="0" y="206" width="400" height="74" fill="#C9AC82"/><path d="M0 222H400M0 242H400M0 264H400M60 206L40 280M170 206L160 280M280 206L290 280" stroke="#000" stroke-opacity=".07" fill="none"/><rect x="0" y="200" width="400" height="7" fill="#F6F2EA"/>`;
function windowPane(x, y, w, h) {
  return `<g ${line}><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#F7F4EC"/><rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" fill="#CFDDE0"/>` +
    `<circle cx="${x + w * 0.7}" cy="${y + h * 0.72}" r="${w * 0.22}" fill="#A9BF9A" stroke="none"/><path d="M${x + w / 2} ${y + 7}V${y + h - 7}M${x + 7} ${y + h * 0.42}H${x + w - 7}" fill="none" stroke-width="3" stroke="#F7F4EC" stroke-opacity="1"/>` +
    `<rect x="${x - 6}" y="${y + h}" width="${w + 12}" height="6" fill="#F7F4EC"/></g>`;
}

function living(p, label, cls) {
  const c = room(p);
  return `${svgOpen(label, cls)}<rect width="400" height="206" fill="${c.wallTint}"/>${floorWood()}${windowPane(244, 44, 116, 136)}` +
    `<g ${line}><rect x="72" y="58" width="78" height="56" fill="#FBFAF6"/><rect x="80" y="66" width="62" height="40" fill="${c.soft}"/><circle cx="102" cy="88" r="11" fill="${c.accent}"/><path d="M80 100L106 82L142 104" fill="none"/>` +
    `<ellipse cx="140" cy="250" rx="124" ry="17" fill="${c.soft}"/>` +
    `<rect x="42" y="132" width="172" height="46" rx="10" fill="${c.accent}"/><rect x="36" y="166" width="184" height="32" rx="8" fill="${c.deep}"/>` +
    `<rect x="26" y="146" width="24" height="54" rx="10" fill="${c.accent}"/><rect x="206" y="146" width="24" height="54" rx="10" fill="${c.accent}"/>` +
    `<rect x="58" y="146" width="40" height="26" rx="6" fill="${c.soft}"/><rect x="160" y="146" width="40" height="26" rx="6" fill="#EFE8DA"/>` +
    `<path d="M40 200V210M216 200V210" fill="none" stroke-width="3"/>` +
    `<rect x="96" y="222" width="88" height="7" fill="#7A5B3C"/><path d="M104 229V246M176 229V246" fill="none" stroke-width="3"/>` +
    `<path d="M232 206V96" stroke-width="2.5" fill="none"/><path d="M220 96H244L238 76H226Z" fill="#F3E3B5"/>` +
    `<rect x="356" y="184" width="28" height="24" fill="#B66E4E"/><ellipse cx="362" cy="166" rx="9" ry="20" fill="${HEDGE}"/><ellipse cx="378" cy="168" rx="8" ry="18" fill="${darken(HEDGE, 0.12)}"/></g></svg>`;
}

function kitchen(p, label, cls) {
  const c = room(p);
  const tiles = uid('t');
  const doors = Array.from({ length: 6 }, (_, i) => `<rect x="${24 + i * 59}" y="180" width="55" height="54" fill="none"/><path d="M${44 + i * 59} 188H${58 + i * 59}" stroke-width="3" fill="none"/>`).join('');
  return `${svgOpen(label, cls)}<defs><pattern id="${tiles}" width="22" height="12" patternUnits="userSpaceOnUse"><path d="M0 .5H22M.5 0V12" stroke="#000" stroke-opacity=".1" fill="none"/></pattern></defs>` +
    `<rect width="400" height="240" fill="${c.wallTint}"/><rect x="20" y="108" width="360" height="62" fill="#F3F0E8"/><rect x="20" y="108" width="360" height="62" fill="url(#${tiles})"/>` +
    `<rect x="0" y="238" width="400" height="42" fill="#DAD3C6"/><path d="M0 252H400M0 266H400M50 238V280M120 238V280M190 238V280M260 238V280M330 238V280" stroke="#000" stroke-opacity=".07" fill="none"/>` +
    `${windowPane(226, 26, 100, 74)}` +
    `<g ${line}><rect x="24" y="30" width="180" height="66" fill="${c.soft}"/><path d="M84 30V96M144 30V96" fill="none"/><path d="M76 84V92M92 84V92M136 84V92M152 84V92" fill="none" stroke-width="2.5"/>` +
    `<rect x="20" y="176" width="360" height="62" fill="${c.accent}"/>${doors}<rect x="142" y="186" width="50" height="40" fill="#2E3532"/>` +
    `<rect x="16" y="168" width="368" height="9" fill="#ECE7DC"/>` +
    `<ellipse cx="156" cy="166" rx="12" ry="3" fill="#2E3532"/><ellipse cx="182" cy="166" rx="12" ry="3" fill="#2E3532"/>` +
    `<rect x="262" y="164" width="56" height="6" fill="#B9C2C1"/><path d="M290 164V146H302V152" fill="none" stroke-width="3"/>` +
    `<path d="M56 166V150H76V166Z" fill="#F7F4EC"/><circle cx="352" cy="160" r="9" fill="#E0A63A"/><circle cx="342" cy="162" r="7" fill="#C96A3E"/></g></svg>`;
}

function bedroom(p, label, cls) {
  const c = room(p);
  return `${svgOpen(label, cls)}<rect width="400" height="206" fill="${c.wallTint}"/><path d="M0 54H400" stroke="#FFFFFF" stroke-width="4"/>${floorWood()}` +
    `${windowPane(290, 52, 86, 120)}<g ${line}><rect x="278" y="44" width="16" height="140" fill="${c.soft}"/><rect x="372" y="44" width="16" height="140" fill="${c.soft}"/>` +
    `<rect x="72" y="108" width="172" height="76" rx="8" fill="${c.accent}"/><rect x="60" y="164" width="196" height="48" rx="6" fill="#F7F4EE"/><rect x="60" y="190" width="196" height="18" fill="${c.soft}"/>` +
    `<rect x="86" y="146" width="62" height="24" rx="8" fill="#FFFFFF"/><rect x="166" y="146" width="62" height="24" rx="8" fill="#FFFFFF"/><path d="M64 212V222M252 212V222" stroke-width="3" fill="none"/>` +
    `<rect x="18" y="170" width="38" height="40" fill="#8C6A48"/><path d="M37 170V146" fill="none" stroke-width="2"/><path d="M27 146H47L43 130H31Z" fill="#F3E3B5"/>` +
    `<rect x="258" y="176" width="30" height="34" fill="#8C6A48"/></g></svg>`;
}

function bathroom(p, label, cls) {
  const c = room(p);
  const tiles = uid('t');
  return `${svgOpen(label, cls)}<defs><pattern id="${tiles}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 .5H20M.5 0V20" stroke="#000" stroke-opacity=".09" fill="none"/></pattern></defs>` +
    `<rect width="400" height="280" fill="${c.wallTint}"/><rect y="120" width="400" height="160" fill="#F1EEE7"/><rect y="120" width="400" height="160" fill="url(#${tiles})"/><rect y="236" width="400" height="44" fill="#CFC8BB"/>` +
    `<g ${line}><path d="M28 172H236V214C236 228 226 236 212 236H52C38 236 28 228 28 214Z" fill="#FBFAF6"/><rect x="22" y="166" width="220" height="8" rx="3" fill="#FFFFFF"/>` +
    `<path d="M60 166V140H76" fill="none" stroke-width="3"/><rect x="214" y="58" width="5" height="110" fill="#CFDDE0"/><path d="M196 58V44H150" fill="none" stroke-width="3"/><ellipse cx="150" cy="48" rx="12" ry="4" fill="#B9C2C1"/>` +
    `<rect x="276" y="160" width="96" height="58" fill="${c.accent}"/><path d="M324 160V218" fill="none"/><rect x="270" y="152" width="108" height="9" fill="#F6F3EC"/><ellipse cx="324" cy="152" rx="22" ry="5" fill="#FFFFFF"/>` +
    `<rect x="292" y="56" width="64" height="80" rx="30" fill="#DCE6E7"/><rect x="380" y="90" width="12" height="70" fill="${c.soft}"/></g></svg>`;
}

export function gallery(p) {
  const lastRoom = p.beds === 0 ? ['Shower room', bathroom] : ['Bedroom', bedroom];
  const living1 = p.beds === 0 ? 'Living and sleeping area' : 'Living room';
  return [
    { caption: 'Front of the building', render: (cls) => elevation(p, `Illustration: front of ${p.title}`, cls) },
    { caption: living1, render: (cls) => living(p, `Illustration: ${living1.toLowerCase()}`, cls) },
    { caption: 'Kitchen', render: (cls) => kitchen(p, 'Illustration: kitchen', cls) },
    { caption: lastRoom[0], render: (cls) => lastRoom[1](p, `Illustration: ${lastRoom[0].toLowerCase()}`, cls) }
  ];
}

// ---------- map ----------
export function areaMap(data, { viewBox, cls = 'map-svg', label = '', pin = null, decorative = false } = {}) {
  const m = data.map;
  const gid = uid('g');
  const vb = viewBox || `0 0 ${m.width} ${m.height}`;
  const a11y = decorative ? 'aria-hidden="true"' : `role="img" aria-label="${label.replace(/"/g, '&quot;')}"`;
  let s = `<svg class="${cls}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" ${a11y} focusable="false">`;
  s += `<defs><pattern id="${gid}" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(8)"><path d="M0 .5H34M.5 0V34" stroke="#3B3A30" stroke-opacity=".07" fill="none"/></pattern></defs>`;
  s += `<rect x="-200" y="-200" width="${m.width + 400}" height="${m.height + 400}" fill="#ECE8DD"/><rect x="-200" y="-200" width="${m.width + 400}" height="${m.height + 400}" fill="url(#${gid})"/>`;
  s += m.parks.map((pk) => `<path d="${pk.path}" fill="#CBDABD" stroke="#A9BF98" stroke-width="2"/>`).join('');
  s += `<path d="${m.canal.path}" fill="none" stroke="#B4CBD2" stroke-width="13" stroke-linecap="round"/>`;
  s += `<path d="${m.river.path}" fill="#B4CBD2"/><rect x="${m.basin.x}" y="${m.basin.y}" width="${m.basin.w}" height="${m.basin.h}" rx="6" fill="#B4CBD2"/><path d="M${m.basin.x + 40} ${m.basin.y + m.basin.h}V${m.basin.y + m.basin.h + 40}" stroke="#B4CBD2" stroke-width="20"/>`;
  s += m.roads.map((r) => `<path d="${r.path}" fill="none" stroke="#D6CDBB" stroke-width="${r.major ? 17 : 10}" stroke-linecap="round"/>`).join('');
  s += m.roads.map((r) => `<path d="${r.path}" fill="none" stroke="#FBF9F4" stroke-width="${r.major ? 13 : 7}" stroke-linecap="round"/>`).join('');
  m.rail.forEach((r, i) => {
    if (i === 0) s += `<path d="${r.path}" stroke="#4F5A55" stroke-width="5" fill="none"/><path d="${r.path}" stroke="#ECE8DD" stroke-width="2.4" stroke-dasharray="10 10" fill="none"/>`;
    else s += `<path d="${r.path}" stroke="#2F6F73" stroke-width="4" fill="none"/>`;
  });
  s += m.roads.filter((r) => r.labelX).map((r) => `<text class="m-road" x="${r.labelX}" y="${r.labelY}" transform="rotate(${r.labelAngle || 0} ${r.labelX} ${r.labelY})">${r.name}</text>`).join('');
  s += m.parks.filter((pk) => !pk.hideLabel).map((pk) => `<text class="m-park" x="${pk.labelX}" y="${pk.labelY}" text-anchor="middle">${pk.name}</text>`).join('');
  s += `<text class="m-water" x="${m.river.labelX}" y="${m.river.labelY}" text-anchor="middle">${m.river.name}</text>`;
  s += `<text class="m-water" x="${m.canal.labelX}" y="${m.canal.labelY}" transform="rotate(84 ${m.canal.labelX} ${m.canal.labelY})">${m.canal.name}</text>`;
  s += data.areas.map((a) => `<text class="m-area" x="${a.x}" y="${a.y}" text-anchor="middle">${a.name.toUpperCase()}</text>`).join('');
  m.rail.forEach((r, i) => r.stations.forEach((st) => {
    s += `<circle cx="${st.x}" cy="${st.y}" r="8" fill="#FFFFFF" stroke="${i === 0 ? '#1E2A26' : '#2F6F73'}" stroke-width="3.5"/>`;
    s += `<text class="m-station" x="${st.x + st.labelDx}" y="${st.y + st.labelDy}" text-anchor="${st.anchor}">${st.name}</text>`;
  }));
  if (pin) {
    const { x, y } = pin;
    s += `<circle cx="${x}" cy="${y}" r="46" fill="#A8432A" fill-opacity=".12" stroke="#A8432A" stroke-opacity=".5" stroke-dasharray="4 5"/>`;
    s += `<path d="M${x} ${y}c-9 -13 -17 -21 -17 -31a17 17 0 1 1 34 0c0 10 -8 18 -17 31z" fill="#A8432A" stroke="#FFFFFF" stroke-width="3"/><circle cx="${x}" cy="${y - 31}" r="6" fill="#FFFFFF"/>`;
  }
  return s + '</svg>';
}
