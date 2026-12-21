// Procedural before/after artwork, drawn as SVG at build time. No photos are downloaded or embedded.
// Each function returns { before, after } SVG strings. `uid` keeps gradient/filter ids unique when
// several copies of the same artwork appear on one page.
const W = 800;
const H = 600;

const svg = (uid, label, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label.replace(/"/g, '&quot;')}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;

// Small deterministic generator so blemishes and dust land in the same place on every build.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ---------- product: serum bottle and carton ----------
function productGroup(u) {
  return `<g>
    <path d="M515 318 l40 -22 h104 l-40 22 z" fill="#E4DACA"/>
    <path d="M619 318 l40 -22 v188 l-40 22 z" fill="#CFC3AF"/>
    <rect x="515" y="318" width="104" height="188" fill="url(#${u}-box)"/>
    <rect x="531" y="352" width="72" height="8" rx="2" fill="#1F4F4C"/>
    <rect x="531" y="368" width="48" height="5" rx="2" fill="#7F8F8C"/>
    <circle cx="567" cy="440" r="20" fill="none" stroke="#1F4F4C" stroke-width="3"/>
    <path d="M557 440 q10 -14 20 0 q-10 14 -20 0" fill="#1F4F4C"/>
    <rect x="370" y="168" width="60" height="48" fill="#1A1A1A"/>
    <rect x="352" y="104" width="96" height="74" rx="12" fill="url(#${u}-cap)"/>
    <rect x="362" y="112" width="10" height="58" rx="5" fill="#FFFFFF" opacity="0.18"/>
    <path d="M336 250 q0 -36 40 -36 h48 q40 0 40 36 v236 q0 22 -22 22 h-84 q-22 0 -22 -22 z" fill="url(#${u}-glass)"/>
    <rect x="348" y="300" width="104" height="132" rx="6" fill="#F7F2E8"/>
    <rect x="364" y="322" width="72" height="11" rx="2" fill="#173F3D"/>
    <rect x="364" y="341" width="52" height="6" rx="2" fill="#6E7F7C"/>
    <rect x="364" y="390" width="72" height="4" rx="2" fill="#B9B2A4"/>
    <rect x="364" y="400" width="60" height="4" rx="2" fill="#B9B2A4"/>
    <rect x="364" y="410" width="66" height="4" rx="2" fill="#B9B2A4"/>
    <circle cx="400" cy="368" r="9" fill="#C8361C"/>
    <rect x="346" y="232" width="13" height="262" rx="6.5" fill="#FFFFFF" opacity="0.32"/>
    <rect x="444" y="246" width="5" height="236" rx="2.5" fill="#FFFFFF" opacity="0.16"/>
  </g>`;
}
function productDefs(u) {
  return `<linearGradient id="${u}-glass" x1="0" x2="1"><stop offset="0" stop-color="#16524F"/><stop offset="0.45" stop-color="#2D8A83"/><stop offset="1" stop-color="#123F3D"/></linearGradient>
  <linearGradient id="${u}-cap" x1="0" x2="1"><stop offset="0" stop-color="#333"/><stop offset="1" stop-color="#0E0E0E"/></linearGradient>
  <linearGradient id="${u}-box" x1="0" x2="1"><stop offset="0" stop-color="#F6F0E4"/><stop offset="1" stop-color="#E9E0CF"/></linearGradient>`;
}
export function product(uid = 'p') {
  const u = uid;
  const r = rng(7);
  let dust = '';
  for (let i = 0; i < 26; i++) dust += `<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * H).toFixed(1)}" r="${(1 + r() * 2.2).toFixed(1)}" fill="#3A372F" opacity="${(0.25 + r() * 0.35).toFixed(2)}"/>`;
  const before = svg(
    `${u}-b`,
    '',
    `${productDefs(u + 'b')}<linearGradient id="${u}b-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8E8A7E"/><stop offset="1" stop-color="#5F5B52"/></linearGradient>
     <radialGradient id="${u}b-vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#${u}b-bg)"/>
     <rect y="430" width="${W}" height="170" fill="#57534A"/>
     <rect y="426" width="${W}" height="6" fill="#6C685E"/>
     <path d="M-10 560 C 120 470, 220 600, 330 520 S 520 600, 600 470" fill="none" stroke="#26241F" stroke-width="7" stroke-linecap="round"/>
     <path d="M48 470 l40 -26 l38 10 l22 30 l-18 34 l-46 8 l-34 -20 z" fill="#C9C4B8"/>
     <path d="M60 474 l30 -10 l20 22 M98 490 l28 -6" stroke="#9E998D" stroke-width="2" fill="none"/>
     <circle cx="745" cy="70" r="70" fill="#4B4840"/><circle cx="745" cy="70" r="34" fill="#8E8A7E"/>
     <path d="M200 120 h120 v70 h-120 z" fill="#A39F92" opacity="0.6" transform="rotate(-12 260 155)"/>
     <path d="M400 530 L 680 560 L 640 510 L 450 498 z" fill="#1C1A16" opacity="0.5"/>
     <g transform="rotate(-4 420 420) translate(-24 8)">${productGroup(u + 'b')}</g>
     ${dust}
     <rect width="${W}" height="${H}" fill="#E0AE4E" opacity="0.42" style="mix-blend-mode:multiply"/>
     <rect width="${W}" height="${H}" fill="url(#${u}b-vig)"/>`
  );
  const after = svg(
    `${u}-a`,
    '',
    `${productDefs(u + 'a')}<radialGradient id="${u}a-sh" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#000" stop-opacity="0.26"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="#FFFFFF"/>
     <ellipse cx="400" cy="510" rx="104" ry="16" fill="url(#${u}a-sh)"/>
     <ellipse cx="590" cy="508" rx="96" ry="14" fill="url(#${u}a-sh)"/>
     ${productGroup(u + 'a')}`
  );
  return { before, after };
}

// ---------- property: living room ----------
function roomGroup(u) {
  let planks = '';
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    planks += `<line x1="${120 + 560 * t}" y1="430" x2="${800 * t}" y2="600" stroke="#9C7550" stroke-width="1.5" opacity="0.45"/>`;
  }
  return `<g>
    <rect x="120" y="60" width="560" height="370" fill="#F1ECE4"/>
    <polygon points="0,0 120,60 120,430 0,600" fill="#E3DCD1"/>
    <polygon points="800,0 680,60 680,430 800,600" fill="#E8E1D7"/>
    <polygon points="0,0 800,0 680,60 120,60" fill="#F8F5F0"/>
    <polygon points="0,600 120,430 680,430 800,600" fill="url(#${u}-floor)"/>
    ${planks}
    <rect x="120" y="418" width="560" height="12" fill="#E6DFD4"/>
    <rect x="430" y="104" width="196" height="214" fill="url(#${u}-sky)"/>
    <circle cx="560" cy="268" r="46" fill="#6E9A5B"/><circle cx="600" cy="250" r="34" fill="#5D8A4D"/><circle cx="520" cy="290" r="30" fill="#7FA968"/>
    <rect x="430" y="300" width="196" height="18" fill="#B9C9A3"/>
    <rect x="430" y="104" width="196" height="214" fill="none" stroke="#FFFFFF" stroke-width="10"/>
    <line x1="528" y1="104" x2="528" y2="318" stroke="#FFFFFF" stroke-width="7"/>
    <line x1="430" y1="210" x2="626" y2="210" stroke="#FFFFFF" stroke-width="7"/>
    <polygon points="430,430 626,430 700,560 380,560" fill="#FFFFFF" opacity="0.22"/>
    <rect x="206" y="138" width="138" height="96" fill="#FFFFFF" stroke="#2E2E2E" stroke-width="6"/>
    <circle cx="250" cy="190" r="22" fill="#C8361C"/><rect x="270" y="160" width="56" height="56" fill="#D9A441"/><rect x="226" y="206" width="90" height="10" fill="#2E3A44"/>
    <ellipse cx="290" cy="512" rx="210" ry="44" fill="#D9CFC1"/>
    <ellipse cx="290" cy="512" rx="170" ry="32" fill="none" stroke="#C3B6A5" stroke-width="3"/>
    <rect x="160" y="300" width="250" height="62" rx="14" fill="#6E7D8B"/>
    <rect x="152" y="346" width="266" height="76" rx="12" fill="#5E6C79"/>
    <rect x="140" y="330" width="34" height="92" rx="12" fill="#56636F"/>
    <rect x="396" y="330" width="34" height="92" rx="12" fill="#56636F"/>
    <rect x="186" y="318" width="64" height="40" rx="10" fill="#D9A441"/>
    <rect x="318" y="318" width="64" height="40" rx="10" fill="#E2DCD0"/>
    <rect x="164" y="420" width="8" height="18" fill="#2B2620"/><rect x="398" y="420" width="8" height="18" fill="#2B2620"/>
    <rect x="236" y="470" width="132" height="12" rx="3" fill="#3B3128"/>
    <rect x="246" y="482" width="7" height="34" fill="#3B3128"/><rect x="351" y="482" width="7" height="34" fill="#3B3128"/>
    <rect x="276" y="452" width="40" height="18" rx="4" fill="#F1ECE4"/>
    <line x1="640" y1="250" x2="640" y2="440" stroke="#2B2B2B" stroke-width="5"/>
    <polygon points="612,250 668,250 656,206 624,206" fill="#EDE3CF"/>
    <ellipse cx="640" cy="442" rx="26" ry="6" fill="#2B2B2B"/>
    <rect x="72" y="452" width="56" height="64" rx="6" fill="#B8754E"/>
    <ellipse cx="86" cy="420" rx="20" ry="42" fill="#4F7A43" transform="rotate(-20 86 420)"/>
    <ellipse cx="112" cy="414" rx="18" ry="46" fill="#5E8C4F" transform="rotate(18 112 414)"/>
    <ellipse cx="100" cy="404" rx="14" ry="48" fill="#6B9B5A"/>
  </g>`;
}
function roomDefs(u) {
  return `<linearGradient id="${u}-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9A27A"/><stop offset="1" stop-color="#B0855B"/></linearGradient>
  <linearGradient id="${u}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9D2EE"/><stop offset="1" stop-color="#E4F1FA"/></linearGradient>`;
}
export function property(uid = 'r') {
  const u = uid;
  const before = svg(
    `${u}-b`,
    '',
    `${roomDefs(u + 'b')}<radialGradient id="${u}b-bloom" cx="0.5" cy="0.5" r="0.5"><stop offset="0.35" stop-color="#FFFFFF" stop-opacity="1"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
     <radialGradient id="${u}b-vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></radialGradient>`,
    `<g transform="rotate(3.2 400 300) translate(400 300) scale(1.09) translate(-400 -300)">
       ${roomGroup(u + 'b')}
     </g>
     <rect width="${W}" height="${H}" fill="#F09A45" opacity="0.5" style="mix-blend-mode:multiply"/>
     <rect width="${W}" height="${H}" fill="#000" opacity="0.36"/>
     <rect width="${W}" height="${H}" fill="url(#${u}b-vig)"/>
     <g transform="rotate(3.2 400 300) translate(400 300) scale(1.09) translate(-400 -300)">
       <ellipse cx="528" cy="211" rx="190" ry="200" fill="url(#${u}b-bloom)" opacity="0.75"/>
       <rect x="425" y="99" width="206" height="224" fill="#FFFDF8"/>
     </g>`
  );
  const after = svg(`${u}-a`, '', roomDefs(u + 'a'), roomGroup(u + 'a'));
  return { before, after };
}

// ---------- portrait: illustrated face ----------
function faceGroup(u, { clean }) {
  const r = rng(42);
  let blemish = '';
  let flyaway = '';
  if (!clean) {
    for (let i = 0; i < 20; i++) {
      // points inside the face ellipse, avoiding the eyes and mouth
      let x, y, tries = 0;
      do { x = 400 + (r() * 2 - 1) * 92; y = 262 + (r() * 2 - 1) * 120; tries++; } while ((((x - 400) / 92) ** 2 + ((y - 262) / 120) ** 2 > 0.85 || (Math.abs(y - 250) < 18 && Math.abs(Math.abs(x - 400) - 40) < 28) || (Math.abs(y - 340) < 16 && Math.abs(x - 400) < 34)) && tries < 50);
      blemish += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.6 + r() * 2.4).toFixed(1)}" fill="#8A4433" opacity="${(0.45 + r() * 0.3).toFixed(2)}"/>`;
    }
    for (let i = 0; i < 9; i++) {
      const sx = 300 + r() * 200;
      const sy = 120 + r() * 40;
      flyaway += `<path d="M${sx.toFixed(0)} ${sy.toFixed(0)} q ${(r() * 40 - 20).toFixed(0)} -${(20 + r() * 30).toFixed(0)} ${(r() * 60 - 30).toFixed(0)} -${(30 + r() * 30).toFixed(0)}" stroke="#1E1714" stroke-width="1.6" fill="none" opacity="0.8"/>`;
    }
  }
  return `<g>
    <path d="M270 600 q10 -110 130 -128 q120 18 130 128 z" fill="url(#${u}-hairback)"/>
    <path d="M196 600 q16 -96 132 -112 l72 -6 l72 6 q116 16 132 112 z" fill="#2F4858"/>
    <path d="M330 600 q20 -60 70 -66 q50 6 70 66 z" fill="#263B48"/>
    <path d="M368 360 h64 v100 q-32 26 -64 0 z" fill="#A86E4C"/>
    <ellipse cx="302" cy="276" rx="14" ry="26" fill="#B47A57"/>
    <ellipse cx="498" cy="276" rx="14" ry="26" fill="#B47A57"/>
    <circle cx="300" cy="306" r="5" fill="#D9A441"/><circle cx="500" cy="306" r="5" fill="#D9A441"/>
    <ellipse cx="400" cy="262" rx="100" ry="132" fill="url(#${u}-skin)"/>
    ${clean ? '' : `<ellipse cx="352" cy="300" rx="30" ry="22" fill="#B4553F" opacity="0.32"/><ellipse cx="450" cy="306" rx="28" ry="20" fill="#B4553F" opacity="0.3"/><ellipse cx="400" cy="372" rx="30" ry="14" fill="#B4553F" opacity="0.28"/><ellipse cx="392" cy="176" rx="40" ry="16" fill="#B4553F" opacity="0.2"/>`}
    ${clean ? `<ellipse cx="352" cy="302" rx="26" ry="16" fill="#D9846B" opacity="0.18"/><ellipse cx="448" cy="302" rx="26" ry="16" fill="#D9846B" opacity="0.18"/>` : ''}
    <ellipse cx="360" cy="268" rx="20" ry="${clean ? 6 : 9}" fill="#6E4331" opacity="${clean ? 0.12 : 0.34}"/>
    <ellipse cx="440" cy="268" rx="20" ry="${clean ? 6 : 9}" fill="#6E4331" opacity="${clean ? 0.12 : 0.34}"/>
    ${clean ? '' : `<ellipse cx="400" cy="190" rx="34" ry="12" fill="#FFFFFF" opacity="0.28"/><ellipse cx="404" cy="296" rx="8" ry="14" fill="#FFFFFF" opacity="0.3"/>`}
    ${blemish}
    <path d="M300 230 q-6 -150 100 -156 q106 6 100 156 q-24 -76 -100 -84 q-76 8 -100 84 z" fill="url(#${u}-hair)"/>
    <path d="M306 200 q40 -64 120 -60" stroke="#3A2A22" stroke-width="3" fill="none" opacity="0.5"/>
    ${flyaway}
    <path d="M334 226 q26 -14 52 -2" stroke="#2A1D17" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M414 224 q26 -12 52 2" stroke="#2A1D17" stroke-width="7" stroke-linecap="round" fill="none"/>
    <ellipse cx="360" cy="252" rx="19" ry="10" fill="${clean ? '#FBF7F2' : '#EADFD2'}"/>
    <ellipse cx="440" cy="252" rx="19" ry="10" fill="${clean ? '#FBF7F2' : '#EADFD2'}"/>
    <circle cx="360" cy="252" r="8.5" fill="#3B2A20"/><circle cx="440" cy="252" r="8.5" fill="#3B2A20"/>
    <circle cx="360" cy="252" r="3.6" fill="#120C09"/><circle cx="440" cy="252" r="3.6" fill="#120C09"/>
    ${clean ? `<circle cx="363" cy="249" r="2.4" fill="#FFFFFF"/><circle cx="443" cy="249" r="2.4" fill="#FFFFFF"/>` : ''}
    <path d="M340 248 q20 -16 40 0" stroke="#2A1D17" stroke-width="3" fill="none"/>
    <path d="M420 248 q20 -16 40 0" stroke="#2A1D17" stroke-width="3" fill="none"/>
    <path d="M400 262 q-6 34 -14 44 q14 8 28 0" stroke="#7E4E37" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M368 338 q32 -12 64 0 q-32 30 -64 0 z" fill="#9C4F4A"/>
    <path d="M368 338 q32 6 64 0" stroke="#6F3431" stroke-width="2" fill="none"/>
    ${clean ? `<path d="M386 342 q14 4 28 0" stroke="#FFFFFF" stroke-width="2" opacity="0.35" fill="none"/>` : ''}
  </g>`;
}
function faceDefs(u, clean) {
  return `<radialGradient id="${u}-skin" cx="0.46" cy="0.42" r="0.62"><stop offset="0" stop-color="${clean ? '#D29C77' : '#C08A66'}"/><stop offset="1" stop-color="${clean ? '#B27A56' : '#A06B4B'}"/></radialGradient>
  <linearGradient id="${u}-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B201B"/><stop offset="1" stop-color="#16100D"/></linearGradient>
  <linearGradient id="${u}-hairback" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22190F"/><stop offset="1" stop-color="#120D09"/></linearGradient>`;
}
export function portrait(uid = 'f') {
  const u = uid;
  const before = svg(
    `${u}-b`,
    '',
    `${faceDefs(u + 'b', false)}`,
    `<rect width="${W}" height="${H}" fill="#B3ADA3"/>
     <rect x="0" y="0" width="${W}" height="${H}" fill="#8E9A86" opacity="0.18"/>
     <g transform="translate(400 300) scale(1.02) translate(-400 -300)">${faceGroup(u + 'b', { clean: false })}</g>
     <rect width="${W}" height="${H}" fill="#7F8A6A" opacity="0.12" style="mix-blend-mode:multiply"/>`
  );
  const after = svg(
    `${u}-a`,
    '',
    `${faceDefs(u + 'a', true)}<radialGradient id="${u}a-bg" cx="0.5" cy="0.4" r="0.75"><stop offset="0" stop-color="#F1E7DA"/><stop offset="1" stop-color="#C9B8A2"/></radialGradient>
     <radialGradient id="${u}a-glow" cx="0.5" cy="0.45" r="0.5"><stop offset="0" stop-color="#FFF6EA" stop-opacity="0.35"/><stop offset="1" stop-color="#FFF6EA" stop-opacity="0"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#${u}a-bg)"/>
     <g transform="translate(400 300) scale(1.02) translate(-400 -300)">${faceGroup(u + 'a', { clean: true })}</g>
     <rect width="${W}" height="${H}" fill="url(#${u}a-glow)"/>`
  );
  return { before, after };
}

export const artworks = { product, property, portrait };

// Return before/after with accessible labels filled in.
export function art(kind, uid, beforeAlt, afterAlt) {
  const { before, after } = artworks[kind](uid);
  return {
    before: before.replace('aria-label=""', `aria-label="${beforeAlt.replace(/"/g, '&quot;')}"`),
    after: after.replace('aria-label=""', `aria-label="${afterAlt.replace(/"/g, '&quot;')}"`)
  };
}
