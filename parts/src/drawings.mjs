// Line drawings of parts in a technical-drawing style. Used instead of stock photos in the demo.
// Every drawing sits in a 200x140 box and uses currentColor, so CSS sets its colour.
const center = (x1, y1, x2, y2) => `<line class="cl" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const dim = (x1, x2, y, label) => `<g class="dim"><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/><path d="M${x1 + 5} ${y - 3}L${x1} ${y}l5 3M${x2 - 5} ${y - 3}L${x2} ${y}l-5 3"/><line x1="${x1}" y1="${y - 6}" x2="${x1}" y2="${y + 4}"/><line x1="${x2}" y1="${y - 6}" x2="${x2}" y2="${y + 4}"/><text x="${(x1 + x2) / 2}" y="${y - 5}">${label}</text></g>`;

const parts = {
  disc: () => `${center(62, 8, 62, 132)}${center(4, 70, 120, 70)}
<circle cx="62" cy="70" r="56"/><circle cx="62" cy="70" r="46" class="thin"/><circle cx="62" cy="70" r="22"/><circle cx="62" cy="70" r="9"/>
${[0, 72, 144, 216, 288].map((a) => { const r = (a * Math.PI) / 180; return `<circle cx="${(62 + 15.5 * Math.cos(r)).toFixed(1)}" cy="${(70 + 15.5 * Math.sin(r)).toFixed(1)}" r="2.6"/>`; }).join('')}
${Array.from({ length: 18 }, (_, i) => { const r = (i * 20 * Math.PI) / 180; return `<line class="thin" x1="${(62 + 26 * Math.cos(r)).toFixed(1)}" y1="${(70 + 26 * Math.sin(r)).toFixed(1)}" x2="${(62 + 44 * Math.cos(r)).toFixed(1)}" y2="${(70 + 44 * Math.sin(r)).toFixed(1)}"/>`; }).join('')}
<rect x="150" y="14" width="22" height="112"/><rect x="157" y="14" width="8" height="112" class="thin"/>${center(161, 6, 161, 134)}
<line class="thin" x1="150" y1="48" x2="172" y2="48"/><line class="thin" x1="150" y1="92" x2="172" y2="92"/>`,
  pad: () => `<path d="M20 92c0-40 34-64 80-64s80 24 80 64z"/><path class="thin" d="M30 92c2-32 32-54 70-54s68 22 70 54"/>
<rect x="14" y="92" width="172" height="14" rx="2"/><line class="thin" x1="100" y1="40" x2="100" y2="92"/>
<circle cx="56" cy="99" r="3"/><circle cx="144" cy="99" r="3"/>${dim(14, 186, 124, '123,1')}`,
  filter: () => `${center(100, 6, 100, 134)}<rect x="62" y="22" width="76" height="96" rx="6"/>
${Array.from({ length: 9 }, (_, i) => `<line class="thin" x1="${70 + i * 7.5}" y1="30" x2="${70 + i * 7.5}" y2="104"/>`).join('')}
<rect x="58" y="104" width="84" height="16" rx="3"/><ellipse cx="100" cy="112" rx="18" ry="3" class="thin"/>
${dim(62, 138, 14, 'Ø64,5')}<g class="dim"><line x1="152" y1="22" x2="152" y2="120"/><text x="168" y="74">141</text></g>`,
  airfilter: () => `<path d="M20 44l20-18h140l-20 18z" class="thin"/><rect x="20" y="44" width="140" height="64"/><path d="M160 108l20-18V26"/>
${Array.from({ length: 15 }, (_, i) => `<path class="thin" d="M${28 + i * 9} 50l4.5 52l4.5-52"/>`).join('')}${dim(20, 160, 126, '246')}`,
  shock: () => `${center(100, 4, 100, 136)}<rect x="86" y="10" width="28" height="10" rx="2"/><line x1="100" y1="20" x2="100" y2="48"/>
<rect x="80" y="48" width="40" height="70" rx="4"/><rect x="84" y="56" width="32" height="6" class="thin"/>
<path class="thin" d="M70 30h60M70 36h60M70 42h60"/><circle cx="100" cy="126" r="8"/><circle cx="100" cy="126" r="3.5"/>
<path d="M60 40c-8 4-8 10 0 14M140 40c8 4 8 10 0 14" class="thin"/>`,
  balljoint: () => `<circle cx="70" cy="70" r="26"/><circle cx="70" cy="70" r="12" class="thin"/><path d="M96 62h60l10 8-10 8H96"/>
<line class="thin" x1="120" y1="62" x2="120" y2="78"/><line class="thin" x1="132" y1="62" x2="132" y2="78"/><path d="M58 44l-10-28h44l-10 28" class="thin"/>${center(70, 6, 70, 134)}`,
  arm: () => `<path d="M24 98L100 34l76 30-20 34z"/><circle cx="36" cy="94" r="12"/><circle cx="36" cy="94" r="5" class="thin"/>
<circle cx="164" cy="80" r="12"/><circle cx="164" cy="80" r="5" class="thin"/><circle cx="100" cy="40" r="9"/><path class="thin" d="M48 92L100 50l52 22"/>`,
  plug: () => `${center(100, 4, 100, 136)}<rect x="92" y="8" width="16" height="16"/><path d="M86 24h28l-4 34H90z"/>
<path class="thin" d="M89 30h22M89 36h22M89 42h22M89 48h22"/><path d="M80 58h40v12H80z"/><rect x="88" y="70" width="24" height="40"/>
${Array.from({ length: 6 }, (_, i) => `<line class="thin" x1="88" y1="${74 + i * 6}" x2="112" y2="${77 + i * 6}"/>`).join('')}<path d="M100 110v10h10"/>`,
  coil: () => `<rect x="30" y="30" width="140" height="30" rx="4"/>${[50, 83, 117, 150].map((x) => `<rect x="${x - 7}" y="60" width="14" height="52" rx="3"/><line class="thin" x1="${x}" y1="64" x2="${x}" y2="108"/>`).join('')}
<rect x="80" y="16" width="40" height="14" rx="2"/><path class="thin" d="M88 22h24"/>`,
  belt: () => `<circle cx="52" cy="70" r="30"/><circle cx="52" cy="70" r="6"/><circle cx="152" cy="50" r="22"/><circle cx="152" cy="50" r="5"/>
<circle cx="140" cy="112" r="12" class="thin"/><path d="M52 38L152 26M52 102l90 20M174 52l-22 70" class="thin"/><path d="M48 36L150 24M48 104l90 22M178 50l-24 74"/>`,
  bulb: () => `${center(100, 4, 100, 136)}<path d="M78 56a22 22 0 1 1 44 0c0 10-8 16-10 26H88c-2-10-10-16-10-26z"/>
<path class="thin" d="M92 64l8-10 8 10"/><rect x="88" y="82" width="24" height="10"/><rect x="84" y="92" width="32" height="8"/>
<path d="M92 100v20M108 100v20"/><circle cx="92" cy="122" r="2"/><circle cx="108" cy="122" r="2"/>`
};

export function drawing(name, cls = '') {
  const draw = parts[name] || parts.filter;
  return `<svg class="drw ${cls}" viewBox="0 0 200 140" role="img" aria-label="Parça çizimi" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${draw()}</g></svg>`;
}
