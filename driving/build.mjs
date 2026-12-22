// Static site generator for the Halvern Driving School concept demo.
// All content and configuration live in content/site.json; this file only turns it into HTML.
// Usage: node build.mjs                                   -> writes ./dist (demo mode, forms send nothing)
//        START_ENDPOINT=/api/start CONTACT_ENDPOINT=/api/contact node build.mjs   (form endpoints, used by tests)
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const data = JSON.parse(await readFile(join(here, 'content/site.json'), 'utf8'));
if (process.env.START_ENDPOINT !== undefined) data.startForm.endpoint = process.env.START_ENDPOINT;
if (process.env.CONTACT_ENDPOINT !== undefined) data.contact.endpoint = process.env.CONTACT_ENDPOINT;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonScript = (id, obj) => `<script type="application/json" id="${id}">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const { brand, site } = data;
const en = data.i18n.en;
const allPackages = [...data.packages.teen.map((p) => ({ ...p, audience: 'teen' })), ...data.packages.adult.map((p) => ({ ...p, audience: 'adult' }))];
const pkgById = Object.fromEntries(allPackages.map((p) => [p.id, p]));
const areaBySlug = Object.fromEntries(data.areas.map((a) => [a.slug, a]));
const usd = (n) => '$' + n.toLocaleString('en-US');
const listJoin = (arr) => (arr.length < 2 ? arr.join('') : `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`);
const cityNames = data.areas.map((a) => a.name);

const icons = {
  phone: '<path d="M9 5h4l2 6-3 2a14 14 0 0 0 7 7l2-3 6 2v4a3 3 0 0 1-3 3A20 20 0 0 1 6 8a3 3 0 0 1 3-3z" />',
  check: '<path d="M6 16l6 6 14-14" />',
  dash: '<path d="M9 16h14" />',
  arrow: '<path d="M6 16h19" /><path d="M18 9l7 7-7 7" />',
  menu: '<path d="M5 9h22M5 16h22M5 23h22" />'
};
const icon = (name, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${icons[name]}</svg>`;
// Home page strings carry data-i18n so lang.js can switch them to Spanish.
const t = (key, i18n) => (i18n ? ` data-i18n="${key}"` : '');

// ---------- shared blocks ----------
function drivingSchool(extra = {}) {
  const a = brand.address;
  return {
    '@context': 'https://schema.org',
    '@type': 'DrivingSchool',
    name: brand.name,
    url: site.baseUrl + '/',
    telephone: brand.phoneHref,
    email: brand.email,
    priceRange: brand.priceRange,
    address: { '@type': 'PostalAddress', streetAddress: a.street, addressLocality: a.city, addressRegion: a.region, postalCode: a.zip, addressCountry: a.country },
    openingHours: brand.hoursSchema,
    availableLanguage: ['English', 'Spanish'],
    areaServed: data.areas.map((ar) => ({ '@type': 'City', name: `${ar.name}, CA` })),
    ...extra
  };
}
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });

function integrationItem(key, root) {
  const it = data.integrations[key];
  return it.url
    ? `<a href="${esc(it.url)}">${esc(it.label)}</a>`
    : `<span class="integration">${esc(it.label)} <span class="integration-note">(links to the ${esc(it.where)})</span></span>`;
}

function page({ path, title, description, body, depth, jsonLd = [], scripts = [], current = '', i18n = false, ogTitle }) {
  const root = depth === 0 ? './' : '../'.repeat(depth);
  const canonical = `${site.baseUrl}/${path}`;
  const fullTitle = title ? `${title} | ${brand.name}` : `${brand.name} | ${brand.tagline}`;
  const nav = data.nav.map((n) => `<a href="${root}${n.href}"${n.href.startsWith(current + '/') ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`).join('');
  const ld = [drivingSchool(), ...jsonLd].map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  const allScripts = ['analytics.js', 'site.js', 'motion.js', ...scripts];
  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(brand.name)}">
<meta property="og:title" content="${esc(ogTitle || fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta name="theme-color" content="#1B1F24">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/onest-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/styles.css">
<script>document.documentElement.classList.add('js')</script>
${ld}
</head>
<body data-page="${current || 'home'}">
<a class="skip" href="#main">Skip to content</a>
<div class="demo-bar" role="note">${esc(site.demoNotice)}</div>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="${root}index.html" aria-label="${esc(brand.name)} home"><span class="logo-mark" aria-hidden="true"></span><span class="logo-text">${esc(brand.short)}<span class="logo-sub">Driving School</span></span></a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav">${icon('menu', 'icon icon-sm')}<span>Menu</span></button>
    <nav class="main-nav" id="site-nav" aria-label="Main">${nav}</nav>
    <div class="header-actions">
      <a class="tel" href="tel:${brand.phoneHref}" data-track="call_click" data-where="header" aria-label="Call ${esc(brand.phone)}">${icon('phone', 'icon icon-sm')}<span class="tel-num">${esc(brand.phone)}</span></a>
      <a class="btn btn-go btn-sm" href="${root}start/index.html" data-track="start_click" data-where="header"${t('cta.start', i18n)}>${esc(en['cta.start'])}</a>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
${footer(root)}
<div class="mobile-cta" aria-label="Quick actions">
  <a class="btn btn-call" href="tel:${brand.phoneHref}" data-track="call_click" data-where="sticky">${icon('phone', 'icon icon-sm')}<span${t('cta.call', i18n)}>${esc(en['cta.call'])}</span></a>
  <a class="btn btn-go" href="${root}start/index.html" data-track="start_click" data-where="sticky"${t('cta.start', i18n)}>${esc(en['cta.start'])}</a>
</div>
${jsonScript('analytics-config', { ga4Id: data.analytics.ga4Id, gtmId: data.analytics.gtmId, metaPixelId: data.analytics.metaPixelId, events: data.analytics.events })}
${allScripts.map((s) => `<script src="${root}assets/${s}" defer></script>`).join('\n')}
</body>
</html>
`;
}

function footer(root) {
  const learn = data.services.map((s) => `<li><a href="${root}${s.slug}/index.html${s.anchor || ''}">${esc(s.name)}</a></li>`).join('');
  const areas = data.areas.map((a) => `<li><a href="${root}areas/${a.slug}/index.html">${esc(a.name)}</a></li>`).join('');
  const a = brand.address;
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="footer-brand">${esc(brand.name)}</p>
      <p><a href="tel:${brand.phoneHref}" data-track="call_click" data-where="footer">${esc(brand.phone)}</a><br><a href="mailto:${brand.email}">${esc(brand.email)}</a><br>${esc(brand.hours)}</p>
      <p>${esc(a.street)}<br>${esc(a.city)}, ${esc(a.region)} ${esc(a.zip)}</p>
    </div>
    <nav aria-label="Lessons"><p class="footer-head">Learn to drive</p><ul>${learn}</ul></nav>
    <nav aria-label="Areas"><p class="footer-head">Pickup areas</p><ul>${areas}</ul></nav>
    <div><p class="footer-head">Students</p><ul><li>${integrationItem('studentLogin', root)}</li><li>${integrationItem('shop', root)}</li><li><a href="${root}contact/index.html">Contact us</a></li><li><a href="${root}llms.txt">llms.txt</a></li></ul></div>
  </div>
  <div class="wrap footer-note"><p>${esc(site.demoNotice)}</p><p>${esc(site.dmvNote)}</p></div>
</footer>`;
}

const ctaRow = (root, { pkg, where, i18n = false, city } = {}) => {
  const q = new URLSearchParams();
  if (pkg) q.set('package', pkg);
  if (city) q.set('city', city);
  const qs = q.toString();
  return `<div class="cta-row">
    <a class="btn btn-go btn-lg" href="${root}start/index.html${qs ? '?' + qs : ''}" data-track="start_click" data-where="${where}"${pkg ? ` data-package="${pkg}"` : ''}><span${t('cta.start', i18n)}>${esc(en['cta.start'])}</span>${icon('arrow', 'icon icon-sm')}</a>
    <a class="btn btn-call btn-lg" href="tel:${brand.phoneHref}" data-track="call_click" data-where="${where}">${icon('phone', 'icon icon-sm')}<span${t('cta.call', i18n)}>${esc(en['cta.call'])}</span> <span class="btn-num">${esc(brand.phone)}</span></a>
  </div>`;
};

function packageCard(p, root, city) {
  const headingLevel = 3;
  const h = `h${headingLevel}`;
  return `<article class="pkg${p.badge ? ' is-featured' : ''}">
    <div class="pkg-head">
      ${p.badge ? `<p class="pkg-badge">${esc(p.badge)}</p>` : ''}
      <${h} class="pkg-name">${esc(p.name)}</${h}>
      <p class="pkg-price"><span class="pkg-amount">${usd(p.price)}</span> <span class="pkg-sample">sample price</span></p>
    </div>
    <p class="pkg-summary">${esc(p.summary)}</p>
    <ul class="pkg-points">${p.points.map((x) => `<li>${icon('check', 'icon icon-sm')}${esc(x)}</li>`).join('')}</ul>
    <a class="btn ${p.badge ? 'btn-go' : 'btn-line'} btn-block" href="${root}start/index.html?package=${p.id}${city ? `&amp;city=${city}` : ''}" data-track="start_click" data-where="package-card" data-package="${p.id}">Start today<span class="sr-only"> with ${esc(p.name)}</span></a>
  </article>`;
}

function audienceToggle(i18n = false, label = 'Who is learning?') {
  return `<div class="seg" role="group" aria-label="${esc(label)}">
    <button type="button" class="seg-btn" data-audience-btn="teen" aria-pressed="true"${t('toggle.teen', i18n)}>${esc(en['toggle.teen'])}</button>
    <button type="button" class="seg-btn" data-audience-btn="adult" aria-pressed="false"${t('toggle.adult', i18n)}>${esc(en['toggle.adult'])}</button>
  </div>`;
}

const packageCards = (root, audience, city) => `<div class="pkg-grid" data-audience-panel="${audience}"${audience === 'teen' ? ' data-default' : ''}>${data.packages[audience].map((p) => packageCard(p, root, city)).join('')}</div>`;

function compareTable(root, audience) {
  const pk = data.packages[audience];
  const cell = (v) => (v === true ? `${icon('check', 'icon icon-sm yes')}<span class="sr-only">Included</span>` : v === false ? `${icon('dash', 'icon icon-sm no')}<span class="sr-only">Not included</span>` : esc(v));
  return `<div class="table-wrap" data-audience-panel="${audience}"${audience === 'teen' ? ' data-default' : ''}>
  <table class="compare">
    <caption>Compare ${audience === 'teen' ? 'teen' : 'adult'} packages (sample prices)</caption>
    <thead><tr><td class="compare-corner"></td>${pk.map((p) => `<th scope="col"><span class="c-name">${esc(p.name)}</span><span class="c-price">${usd(p.price)}</span></th>`).join('')}</tr></thead>
    <tbody>${data.packageRows.map((r) => `<tr><th scope="row">${esc(r.label)}</th>${pk.map((p) => `<td>${cell(p.features[r.key])}</td>`).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><td></td>${pk.map((p) => `<td><a class="btn btn-go btn-sm" href="${root}start/index.html?package=${p.id}" data-track="start_click" data-where="compare-table" data-package="${p.id}">Start<span class="sr-only"> ${esc(p.name)}</span></a></td>`).join('')}</tr></tfoot>
  </table>
</div>`;
}

const faqBlock = (faq, title = 'Questions people ask', i18nKey) => `<section class="band" id="faq" aria-labelledby="faq-h">
  <div class="wrap faq-layout">
    <h2 id="faq-h"${i18nKey ? ` data-i18n="${i18nKey}"` : ''}>${esc(title)}</h2>
    <div class="faq-list">${faq.map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
  </div>
</section>`;

const finalCta = (root, text, opts = {}) => `<section class="band band-sign final" aria-label="Get started">
  <div class="wrap final-inner">
    <p class="final-text"${opts.i18n ? ' data-i18n="final.text"' : ''}>${esc(text)}</p>
    ${ctaRow(root, { where: 'final', ...opts })}
  </div>
</section>`;

const areaChips = (root, exclude) => `<ul class="chips">${data.areas.filter((a) => a.slug !== exclude).map((a) => `<li><a href="${root}areas/${a.slug}/index.html">${esc(a.name)}</a></li>`).join('')}</ul>`;

const crumbs = (root, items) => `<nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a>${items.map((it) => `<span aria-hidden="true">/</span>${it.href ? `<a href="${it.href}">${esc(it.label)}</a>` : `<span aria-current="page">${esc(it.label)}</span>`}`).join('')}</nav>`;


// ---------- hero road scene ----------
// A side-on drive past guide signs. Decorative (aria-hidden); the sign labels are i18n strings from site.json.
// Every moving layer holds two identical 2000px tiles and slides by one tile, so the loop is seamless.
// Motion is pure CSS transform; motion.js only pauses it off-screen, in a hidden tab or on request.
const TILE = 2000;
const num = (n) => Math.round(n * 10) / 10;
function hillPath(base, parts, height) {
  const pts = [];
  for (let x = 0; x <= TILE * 2; x += 25) {
    const y = base - parts.reduce((acc, [amp, cycles, phase]) => acc + amp * Math.sin((2 * Math.PI * cycles * x) / TILE + phase), 0);
    pts.push(`${x} ${num(y)}`);
  }
  return `M0 ${height}L${pts.join('L')}L${TILE * 2} ${height}Z`;
}
function palm(x, s, lean) {
  const fronds = [[-36, 12], [-30, -6], [-12, -17], [10, -18], [29, -7], [37, 11], [-20, 18], [22, 17]];
  const leaf = ([ex, ey]) => `<path d="M0 0Q${num(ex * 0.45)} ${num(ey * 0.5 - 12)} ${ex} ${ey}Q${num(ex * 0.55)} ${num(ey * 0.5 - 5)} 0 0Z"/>`;
  return `<g transform="translate(${x} 120) scale(${s})"><path d="M-3 0C-2 -38 ${lean - 3} -72 ${lean} -96L${lean + 3} -95C${lean - 1} -72 1 -38 3 0Z"/><g transform="translate(${lean + 1.5} -96)">${fronds.map(leaf).join('')}</g></g>`;
}
// Side view of the school's car (white hatchback, green stripe, roof sign with the logo arrow), facing right.
function carShape() {
  const wheel = (cx) => `<g class="wheel"><circle cx="${cx}" cy="46" r="9" fill="#111417"/><circle cx="${cx}" cy="46" r="5.2" fill="#A9B1B0"/><path d="M${cx - 5} 46H${cx + 5}M${cx} 41V51" stroke="#5E666C" stroke-width="1.6"/><circle cx="${cx}" cy="46" r="1.6" fill="#5E666C"/></g>`;
  return `<g class="car-body">
<path d="M8 27C8 24 10 23 13 22.6L24 21.5L35 11C37 9.2 39.5 8.5 42 8.5H76C79 8.5 81.5 9.5 83.5 11.5L94 21.5L110 23.5C114 24 117 26.5 117 30V40C117 42 115.6 43 114 43H11C9 43 8 42 8 40Z" fill="#F6F6F2"/>
<path d="M27 21.5L37.5 12.2C38.6 11.3 39.6 11 41 11H56.5V21.5Z" fill="#20262C"/>
<path d="M60 11H75.5C77.4 11 78.8 11.6 80 12.8L89.5 21.5H60Z" fill="#20262C"/>
<rect x="8" y="30" width="109" height="3.2" fill="#0A6847"/>
<rect x="112" y="25.5" width="5" height="3.6" rx="1.2" fill="#FFE9A3"/>
<rect x="8" y="25.5" width="3.6" height="3.6" rx="1" fill="#D9473B"/>
<rect x="44" y="2.5" width="22" height="6.5" rx="1.6" fill="#0A6847"/>
<path d="M55 7.6V4.2M53.2 5.8L55 4L56.8 5.8" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M58 23V40" stroke="#C9CEC6" stroke-width="1"/>
</g>${wheel(31)}${wheel(95)}`;
}
// Sign-up success: the car drives over a chequered line and the "next exit" sign drops into place.
function finishScene() {
  const ss = data.startForm.successSign;
  const checks = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) if ((r + c) % 2 === 0) checks.push(`<rect x="${118 + c * 6}" y="${60 + r * 6}" width="6" height="6"/>`);
  const dashes = [];
  for (let x = 6; x + 18 <= 334; x += 32) dashes.push(`<rect x="${x}" y="73.5" width="18" height="3" rx="1"/>`);
  return `<div class="finish" aria-hidden="true"><svg class="finish-svg" viewBox="0 0 340 96" focusable="false">
<defs><linearGradient id="finish-road" x1="0" x2="1"><stop offset="0" stop-color="#3A4049" stop-opacity="0"/><stop offset="0.22" stop-color="#3A4049"/></linearGradient></defs>
<path d="M272 44V62M314 44V62" stroke="#5B636C" stroke-width="3"/>
<g class="finish-sign"><rect x="248" y="2" width="90" height="44" rx="5" fill="#0A6847"/><rect x="250.5" y="4.5" width="85" height="39" rx="3.5" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="256" y="10" width="${Math.round(ss.tab.length * 5.2 + 10)}" height="11" rx="2" fill="#fff"/><text x="261" y="18.2" class="fs-tab">${esc(ss.tab.toUpperCase())}</text><text x="256" y="36" class="fs-name">${esc(ss.name)}</text></g>
<rect x="0" y="60" width="340" height="30" rx="6" fill="url(#finish-road)"/>
<g fill="#F1B814">${dashes.join('')}</g>
<g class="finish-line" fill="#fff">${checks.join('')}</g>
<g class="finish-car"><g transform="translate(140 26)"><ellipse cx="62" cy="55" rx="58" ry="3" fill="#000" opacity="0.3"/>${carShape()}</g></g>
</svg></div>`;
}
function driveScene() {
  const twice = (fn) => [0, TILE].map((off) => fn(off)).join('');
  const hills = `<svg class="drive-svg" width="${TILE * 2}" height="90" viewBox="0 0 ${TILE * 2} 90" focusable="false"><path class="hill-far" d="${hillPath(44, [[12, 3, 0.4], [6, 7, 1.9]], 90)}"/><path class="hill-near" d="${hillPath(62, [[14, 2, 0.7], [7, 5, 2.1], [3, 11, 0.3]], 90)}"/></svg>`;
  const palmSpots = [[180, 1, 6], [236, 0.78, -5], [640, 0.92, 7], [1150, 1.05, -6], [1205, 0.8, 5], [1620, 0.95, 6]];
  const palms = `<svg class="drive-svg" width="${TILE * 2}" height="120" viewBox="0 0 ${TILE * 2} 120" focusable="false"><g class="palm">${twice((off) => palmSpots.map(([x, sc, l]) => palm(x + off, sc, l)).join(''))}</g></svg>`;
  const signs = twice((off) => [1, 2, 3, 4].map((n) => `<div class="dsign${n === 4 ? ' dsign-goal' : ''}" data-road-sign="${n}" style="left:${off + 250 + (n - 1) * 500}px"><span class="dsign-tab" data-i18n="road.${n}.tab">${esc(en[`road.${n}.tab`])}</span><span class="dsign-name" data-i18n="road.${n}.name">${esc(en[`road.${n}.name`])}</span></div>`).join(''));
  const car = `<svg class="car-svg" viewBox="0 0 200 58" width="200" height="58" focusable="false">
<defs><linearGradient id="beam" x1="0" x2="1"><stop offset="0" stop-color="#FFF4CF" stop-opacity="0.42"/><stop offset="1" stop-color="#FFF4CF" stop-opacity="0"/></linearGradient></defs>
<path d="M116 30L198 18V50L116 36Z" fill="url(#beam)"/>
<ellipse cx="62" cy="55" rx="58" ry="3" fill="#000" opacity="0.35"/>
${carShape()}
</svg>`;
  return `<div class="drive" data-drive>
  <div class="drive-scene" aria-hidden="true">
    <div class="drive-layer drive-hills">${hills}</div>
    <div class="drive-layer drive-palms">${palms}</div>
    <div class="drive-layer drive-signs">${signs}</div>
    <div class="drive-road"><span class="drive-dashes"></span></div>
    <div class="drive-car">${car}</div>
  </div>
  <button class="drive-toggle" type="button" aria-pressed="false" hidden><svg class="icon icon-sm i-pause" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M12 9v14M20 9v14"/></svg><svg class="icon icon-sm i-play" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M11 8l14 8-14 8z"/></svg><span class="sr-only" data-i18n="road.pause">${esc(en['road.pause'])}</span></button>
</div>`;
}

// ---------- pages ----------
function homePage() {
  const root = './';
  const i = true;
  const body = `<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <div class="lang-row">
        <div class="seg seg-dark" role="group" aria-label="Language" data-i18n-group>
          <button type="button" class="seg-btn" data-lang-btn="en" aria-pressed="true" lang="en">English</button>
          <button type="button" class="seg-btn" data-lang-btn="es" aria-pressed="false" lang="es">Español</button>
        </div>
        <p class="lang-note" data-i18n="lang.note" hidden></p>
      </div>
      <p class="eyebrow" data-i18n="hero.eyebrow">${esc(en['hero.eyebrow'])}</p>
      <h1 data-i18n="hero.title">${esc(en['hero.title'])}</h1>
      <p class="lede" data-i18n="hero.lede">${esc(en['hero.lede'])}</p>
      ${ctaRow(root, { where: 'hero', i18n: i })}
      <ul class="trust">${[1, 2, 3, 4].map((n) => `<li>${icon('check', 'icon icon-sm')}<span data-i18n="trust.${n}">${esc(en['trust.' + n])}</span></li>`).join('')}</ul>
    </div>
    <section class="route" id="how" aria-labelledby="how-h">
      ${driveScene()}
      <h2 id="how-h" data-i18n="how.title">${esc(en['how.title'])}</h2>
      <ol class="route-list">${[1, 2, 3].map((n) => `<li class="route-stop"><span class="route-num" aria-hidden="true">${n}</span><div class="sign"><h3 data-i18n="how.${n}.title">${esc(en[`how.${n}.title`])}</h3><p data-i18n="how.${n}.text">${esc(en[`how.${n}.text`])}</p></div></li>`).join('')}</ol>
    </section>
  </div>
</section>
<section class="band" id="packages" aria-labelledby="pk-h">
  <div class="wrap">
    <div class="section-head">
      <div><h2 id="pk-h" data-i18n="packages.title">${esc(en['packages.title'])}</h2><p class="section-intro" data-i18n="packages.intro">${esc(en['packages.intro'])}</p></div>
      ${audienceToggle(i)}
    </div>
    ${packageCards(root, 'teen')}${packageCards(root, 'adult')}
    <p class="more-link"><a href="packages/index.html#compare">Compare every feature side by side</a></p>
  </div>
</section>
<section class="band band-tint" id="services" aria-labelledby="sv-h">
  <div class="wrap">
    <h2 id="sv-h">What we teach</h2>
    <ul class="service-list">${data.services.map((s) => `<li><a class="service-row" href="${s.slug}/index.html${s.anchor || ''}"><span class="service-text"><span class="service-name">${esc(s.name)}</span><span class="service-short">${esc(s.short)}</span></span>${icon('arrow')}</a></li>`).join('')}</ul>
  </div>
</section>
<section class="band" id="areas" aria-labelledby="ar-h">
  <div class="wrap">
    <h2 id="ar-h">Pickup areas</h2>
    <p class="section-intro">Free pickup from home, school or work in six North Orange County cities.</p>
    <ul class="exit-grid">${data.areas.map((a) => `<li><a class="exit" href="areas/${a.slug}/index.html"><span class="exit-tab">ZIP ${esc(a.zips[0])}${a.zips.length > 1 ? '+' : ''}</span><span class="exit-name">${esc(a.name)}</span><span class="exit-sub">${a.home ? 'Home base' : 'Pickup area'}</span></a></li>`).join('')}</ul>
  </div>
</section>
<section class="band band-tint" id="reviews" aria-labelledby="rv-h">
  <div class="wrap">
    <h2 id="rv-h" data-i18n="reviews.title">${esc(en['reviews.title'])}</h2>
    <ul class="reviews">${data.reviews.map((r) => `<li><figure class="review"><blockquote><p>${esc(r.text)}</p></blockquote><figcaption><span>${esc(r.who)}</span><span class="sample-tag">Sample review</span></figcaption></figure></li>`).join('')}</ul>
  </div>
</section>
${faqBlock(data.faq, en['faq.title'], 'faq.title')}
${finalCta(root, en['final.text'], { i18n: true })}
${jsonScript('i18n', { en: data.i18n.en, es: data.i18n.es })}`;
  return page({ path: '', title: '', description: `Driving lessons with free pickup and online drivers ed for teens and adults in ${listJoin(cityNames)}. Compare packages and start today.`, body, depth: 0, jsonLd: [faqLd(data.faq)], scripts: ['lang.js'], current: '', i18n: true });
}

function landingPage(slug) {
  const L = data.landing[slug];
  const root = '../';
  const pkgs = data.packages[L.audience];
  const ld = slug === 'online-course'
    ? { '@context': 'https://schema.org', '@type': 'Course', name: 'Online drivers education', description: L.description, provider: { '@type': 'DrivingSchool', name: brand.name, url: site.baseUrl + '/' }, offers: { '@type': 'Offer', price: String(pkgById['teen-course'].price), priceCurrency: 'USD', category: 'Sample price' }, hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online' } }
    : { '@context': 'https://schema.org', '@type': 'Service', name: L.eyebrow, description: L.description, provider: { '@type': 'DrivingSchool', name: brand.name }, areaServed: cityNames.map((c) => `${c}, CA`), offers: pkgs.map((p) => ({ '@type': 'Offer', name: p.name, price: String(p.price), priceCurrency: 'USD' })) };
  const body = `<section class="sub-hero">
  <div class="wrap sub-grid">
    <div>
      ${crumbs(root, [{ label: L.eyebrow }])}
      <p class="eyebrow eyebrow-tab">${esc(L.eyebrow)}</p>
      <h1>${esc(L.h1)}</h1>
      <p class="lede">${esc(L.lede)}</p>
      ${ctaRow(root, { pkg: L.startPackage, where: 'landing-hero' })}
    </div>
    <aside class="facts" aria-label="Quick facts"><p class="facts-title">Quick facts</p><dl>${L.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></aside>
  </div>
</section>
<section class="band band-answer" aria-labelledby="answer-h">
  <div class="wrap narrow"><h2 id="answer-h" class="label-h">In short</h2><p class="answer">${esc(L.answer)}</p></div>
</section>
<section class="band" aria-labelledby="why-h">
  <div class="wrap">
    <h2 id="why-h">How it works</h2>
    <ul class="points">${L.points.map((p) => `<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('')}</ul>
  </div>
</section>
<section class="band band-tint" aria-labelledby="lp-pk-h">
  <div class="wrap">
    <div class="section-head"><div><h2 id="lp-pk-h">${L.audience === 'teen' ? 'Teen packages' : 'Adult packages'}</h2><p class="section-intro">Sample prices for this demo. Pay in full or in two parts.</p></div></div>
    <div class="pkg-grid">${pkgs.map((p) => packageCard(p, root)).join('')}</div>
    <p class="more-link"><a href="${root}packages/index.html${L.audience === 'adult' ? '?for=adult' : ''}#compare">Compare packages side by side</a></p>
  </div>
</section>
<section class="band band-tight" aria-labelledby="lp-ar-h">
  <div class="wrap"><h2 id="lp-ar-h">Lessons in</h2>${areaChips(root)}</div>
</section>
${faqBlock(L.faq)}
${finalCta(root, 'Sign up in about three minutes. We call within one business day to book the first lesson.', { pkg: L.startPackage })}`;
  return page({ path: `${slug}/`, title: L.seoTitle, description: L.description, body, depth: 1, jsonLd: [ld, faqLd(L.faq)], current: slug });
}

function packagesPage() {
  const root = '../';
  const body = `<section class="sub-hero sub-hero-short">
  <div class="wrap">
    ${crumbs(root, [{ label: 'Packages' }])}
    <h1>Driving lesson packages and prices</h1>
    <p class="lede">Pick who is learning, compare what each package includes, and start today. Prices are sample prices for this demo.</p>
  </div>
</section>
<section class="band" aria-labelledby="pp-h">
  <div class="wrap">
    <div class="section-head"><h2 id="pp-h">Packages</h2>${audienceToggle()}</div>
    ${packageCards(root, 'teen')}${packageCards(root, 'adult')}
  </div>
</section>
<section class="band band-tint" id="compare" aria-labelledby="cmp-h">
  <div class="wrap">
    <h2 id="cmp-h">Compare side by side</h2>
    ${compareTable(root, 'teen')}${compareTable(root, 'adult')}
    <ul class="notes">
      <li>Payment runs through the ${esc(data.integrations.shop.where)}: in full or in two parts.</li>
      <li>DMV test services: a warm-up drive before the test and our car and instructor at the DMV office, in Road Test Ready and Test Day.</li>
      <li>${esc(site.dmvNote)}</li>
    </ul>
  </div>
</section>
${finalCta(root, 'Not sure which package fits? Call and we will help you choose in five minutes.')}`;
  const ld = { '@context': 'https://schema.org', '@type': 'OfferCatalog', name: `${brand.name} packages (sample prices)`, itemListElement: allPackages.map((p) => ({ '@type': 'Offer', name: p.name, price: String(p.price), priceCurrency: 'USD', description: p.summary })) };
  return page({ path: 'packages/', title: 'Driving lesson packages and prices', description: 'Compare teen and adult driving lesson packages: online drivers ed, behind-the-wheel hours, pickup, mock road test and DMV test-day car. Start today.', body, depth: 1, jsonLd: [ld], current: 'packages' });
}

function areaPage(a) {
  const root = '../../';
  const near = a.nearby.map((s) => areaBySlug[s]);
  const localFaq = [
    { q: `Do you pick up in ${a.name}?`, a: `Yes. Lessons start from home, school or work anywhere in ${a.name} (ZIP ${a.zips.join(', ')}), and we drop the student back where they choose.` },
    { q: `Do you teach in Spanish in ${a.name}?`, a: `Yes. Choose Spanish when you sign up and a Spanish-speaking instructor picks you up in ${a.name}.` },
    { q: `How soon can lessons start in ${a.name}?`, a: 'Most students have their first lesson within a week of signing up (sample).' }
  ];
  const ld = drivingSchool({ '@id': `${site.baseUrl}/areas/${a.slug}/#school`, name: `${brand.name} – ${a.name}`, url: `${site.baseUrl}/areas/${a.slug}/`, areaServed: { '@type': 'City', name: `${a.name}, CA` } });
  const body = `<section class="sub-hero">
  <div class="wrap sub-grid">
    <div>
      ${crumbs(root, [{ label: 'Pickup areas', href: `${root}index.html#areas` }, { label: a.name }])}
      <p class="eyebrow eyebrow-tab">${esc(a.name)}, CA · ZIP ${esc(a.zips.join(', '))}</p>
      <h1>Driving lessons in ${esc(a.name)}, CA</h1>
      <p class="lede">${esc(a.note)} Pickup from home, school or work, in English or Spanish.</p>
      ${ctaRow(root, { where: 'area-hero', city: a.slug })}
    </div>
    <aside class="facts" aria-label="${esc(a.name)} quick facts"><p class="facts-title">${esc(a.name)} at a glance</p><dl>
      <div><dt>ZIP codes</dt><dd>${esc(a.zips.join(', '))}</dd></div>
      <div><dt>Pickup</dt><dd>Home, school or work</dd></div>
      <div><dt>Lessons</dt><dd>2 hours, Mon–Sat</dd></div>
      <div><dt>Languages</dt><dd>English or Spanish</dd></div>
      <div><dt>Packages from</dt><dd>${usd(Math.min(...allPackages.map((p) => p.price)))} (sample)</dd></div>
    </dl></aside>
  </div>
</section>
<section class="band band-answer" aria-labelledby="answer-h">
  <div class="wrap narrow"><h2 id="answer-h" class="label-h">In short</h2><p class="answer">${esc(brand.name)} teaches teens and adults to drive in ${esc(a.name)}, California. Teens can take online drivers ed and behind-the-wheel lessons; adults can book refreshers or road test preparation. Every lesson includes pickup in ${esc(a.name)}.</p></div>
</section>
<section class="band" aria-labelledby="as-h">
  <div class="wrap">
    <h2 id="as-h">What we teach in ${esc(a.name)}</h2>
    <ul class="service-list">${data.services.map((s) => `<li><a class="service-row" href="${root}${s.slug}/index.html${s.anchor || ''}"><span class="service-text"><span class="service-name">${esc(s.name)}</span><span class="service-short">${esc(s.short)}</span></span>${icon('arrow')}</a></li>`).join('')}</ul>
  </div>
</section>
<section class="band band-tint" aria-labelledby="apk-h">
  <div class="wrap">
    <div class="section-head"><div><h2 id="apk-h">Packages for ${esc(a.name)} students</h2><p class="section-intro">Same prices in every city. Sample prices for this demo.</p></div>${audienceToggle()}</div>
    ${packageCards(root, 'teen', a.slug)}${packageCards(root, 'adult', a.slug)}
  </div>
</section>
${faqBlock(localFaq, `Driving lessons in ${a.name}: questions`)}
<section class="band band-tint" aria-labelledby="near-h">
  <div class="wrap"><h2 id="near-h">Nearby pickup areas</h2><ul class="chips">${near.map((n) => `<li><a href="${root}areas/${n.slug}/index.html">${esc(n.name)}</a></li>`).join('')}</ul></div>
</section>
${finalCta(root, `Learning to drive in ${a.name}? Sign up today and we'll pick you up.`, { city: a.slug })}`;
  return page({
    path: `areas/${a.slug}/`,
    title: `Driving lessons in ${a.name}, CA`,
    description: `Driving lessons and online drivers ed in ${a.name}, CA (${a.zips[0]}). Pickup from home, school or work, lessons in English or Spanish, DMV test-day car.`,
    body, depth: 2, jsonLd: [ld, faqLd(localFaq)], current: 'areas'
  });
}

function startPage() {
  const root = '../';
  const sf = data.startForm;
  const radioCards = (aud) => data.packages[aud].map((p) => `<label class="pick"><input type="radio" name="package" value="${p.id}" required><span class="pick-body"><span class="pick-name">${esc(p.name)}</span><span class="pick-price">${usd(p.price)} <span class="pkg-sample">sample</span></span><span class="pick-sum">${esc(p.summary)}</span></span></label>`).join('');
  const opt = (arr, placeholder) => `${placeholder ? `<option value="">${esc(placeholder)}</option>` : ''}${arr.map((v) => `<option>${esc(v)}</option>`).join('')}`;
  const field = (id, label, input, hint = '') => `<div class="field"><label for="${id}">${esc(label)}${hint ? ` <span class="hint">${esc(hint)}</span>` : ''}</label>${input}<p class="field-error" data-error-for="${id}"></p></div>`;
  const checks = (name, arr) => arr.map((v, i) => `<label class="chip-check"><input type="checkbox" name="${name}" value="${esc(v)}" id="${name}-${i}"><span>${esc(v)}</span></label>`).join('');
  const body = `<section class="start-head">
  <div class="wrap">
    ${crumbs(root, [{ label: 'Start today' }])}
    <h1>Start today</h1>
    <p class="lede">Five short steps, about three minutes. We call or email within one business day to book the first lesson.</p>
  </div>
</section>
<section class="band start-band">
  <div class="wrap start-layout" id="wizard">
    <form id="start-form" class="start-form" novalidate data-endpoint="${esc(sf.endpoint)}">
      <ol class="progress" aria-label="Sign-up steps">${sf.steps.map((s, i) => `<li data-step-tab="${i + 1}"><button type="button" disabled><span class="progress-n">${i + 1}</span><span class="progress-label">${esc(s)}</span></button></li>`).join('')}</ol>
      <p class="progress-count" id="progress-count" aria-live="polite">Step 1 of ${sf.steps.length}: ${esc(sf.steps[0])}</p>
      <div class="form-errors" id="form-errors" tabindex="-1" hidden><p class="form-errors-title">Check these before you continue</p><ul></ul></div>

      <section class="step" data-step="1" aria-labelledby="s1-h">
        <h2 id="s1-h" tabindex="-1">Choose a package</h2>
        <fieldset class="pick-group" id="group-package"><legend>Teen packages, ages 15–17</legend><div class="picks">${radioCards('teen')}</div></fieldset>
        <fieldset class="pick-group"><legend>Adult packages, 18 and over</legend><div class="picks">${radioCards('adult')}</div></fieldset>
        <p class="field-error" data-error-for="package"></p>
      </section>

      <section class="step" data-step="2" aria-labelledby="s2-h" hidden>
        <h2 id="s2-h" tabindex="-1">About the student</h2>
        <div class="field-row">
          ${field('firstName', 'First name', '<input id="firstName" name="firstName" autocomplete="given-name" required>')}
          ${field('lastName', 'Last name', '<input id="lastName" name="lastName" autocomplete="family-name" required>')}
        </div>
        ${field('age', 'Age', '<input id="age" name="age" type="number" inputmode="numeric" min="15" max="99" required aria-describedby="age-help"><p class="help" id="age-help">Teen packages are for ages 15–17, adult packages for 18 and over.</p>')}
        <fieldset class="field" id="group-permit"><legend class="label">Permit or license</legend>
          <div class="radios">${sf.permitOptions.map((o) => `<label class="radio"><input type="radio" name="permit" value="${o.value}" id="permit-${o.value}"><span>${esc(o.label)}</span></label>`).join('')}</div>
          <p class="field-error" data-error-for="permit"></p>
        </fieldset>
        <div data-show-when="permit=permit" hidden>${field('permitDate', 'Permit issue date', '<input id="permitDate" name="permitDate" type="date">')}</div>
        <p class="info" data-note="no-permit" hidden>That's fine. You can sign up now; in-car lessons are booked once the permit is issued.</p>
      </section>

      <section class="step" data-step="3" aria-labelledby="s3-h" hidden>
        <h2 id="s3-h" tabindex="-1">Contact details</h2>
        <fieldset class="subgroup" data-minor hidden><legend>Parent or guardian <span class="hint">needed for students under 18</span></legend>
          <div class="field-row">
            ${field('guardianName', 'Parent or guardian name', '<input id="guardianName" name="guardianName" autocomplete="name">')}
            ${field('relationship', 'Relationship to student', `<select id="relationship" name="relationship">${opt(sf.relationships, 'Select')}</select>`)}
          </div>
          <div class="field-row">
            ${field('guardianPhone', 'Parent or guardian mobile', '<input id="guardianPhone" name="guardianPhone" type="tel" autocomplete="tel" placeholder="(714) 555-0100">')}
            ${field('guardianEmail', 'Parent or guardian email', '<input id="guardianEmail" name="guardianEmail" type="email" autocomplete="email">')}
          </div>
        </fieldset>
        <fieldset class="subgroup"><legend id="student-contact-legend">Student</legend>
          <div class="field-row">
            ${field('studentPhone', 'Student mobile', '<input id="studentPhone" name="studentPhone" type="tel" placeholder="(714) 555-0100">', '')}
            ${field('studentEmail', 'Student email', '<input id="studentEmail" name="studentEmail" type="email">', '')}
          </div>
        </fieldset>
        <label class="check"><input type="checkbox" id="consent" name="consent"><span>You can call, text or email about this sign-up.</span></label>
        <p class="field-error" data-error-for="consent"></p>
      </section>

      <section class="step" data-step="4" aria-labelledby="s4-h" hidden>
        <h2 id="s4-h" tabindex="-1">Lessons and pickup</h2>
        <p class="info" data-note="no-lessons" hidden>This package has no in-car lessons, so pickup times aren't needed. Add lessons any time later.</p>
        ${field('pickupCity', 'Pickup city', `<select id="pickupCity" name="pickupCity" required><option value="">Select a city</option>${data.areas.map((a) => `<option value="${a.slug}">${esc(a.name)}</option>`).join('')}<option value="other">Other city</option></select>`)}
        <div data-lessons>
          <fieldset class="field" id="group-pickupPlace"><legend class="label">Pick up from</legend><div class="radios radios-inline">${sf.pickupPlaces.map((p) => `<label class="radio"><input type="radio" name="pickupPlace" value="${esc(p)}" id="pickupPlace-${p.toLowerCase()}"><span>${esc(p)}</span></label>`).join('')}</div><p class="field-error" data-error-for="pickupPlace"></p></fieldset>
          <fieldset class="field" id="group-days"><legend class="label">Days that work <span class="hint">choose all that apply</span></legend><div class="chip-checks">${checks('days', sf.days)}</div><p class="field-error" data-error-for="days"></p></fieldset>
          <fieldset class="field" id="group-times"><legend class="label">Times that work</legend><div class="chip-checks">${checks('times', sf.times)}</div><p class="field-error" data-error-for="times"></p></fieldset>
          ${field('language', 'Instructor language', `<select id="language" name="language">${opt(sf.languages)}</select>`)}
        </div>
        ${field('notes', 'Anything we should know?', '<textarea id="notes" name="notes" rows="3" maxlength="600"></textarea>', 'optional')}
      </section>

      <section class="step" data-step="5" aria-labelledby="s5-h" hidden>
        <h2 id="s5-h" tabindex="-1">Check and send</h2>
        <dl class="review-list">
          ${['package', 'student', 'contact', 'lessons'].map((k, i) => `<div><dt>${['Package', 'Student', 'Contact', 'Lessons'][i]}</dt><dd data-sum="${k}"></dd><button type="button" class="link-btn" data-goto="${i + 1}">Edit<span class="sr-only"> ${['package', 'student', 'contact details', 'lessons'][i]}</span></button></div>`).join('')}
        </dl>
        <div class="systems"><p class="systems-title">After you send</p><ul>
          <li>Payment: ${integrationItem('shop', root)}, in full or in two parts.</li>
          <li>Lesson times and progress: ${integrationItem('studentLogin', root)}.</li>
          <li>Your sign-up goes to the ${esc(data.integrations.registration.where.replace(/ \(.*\)/, ''))}.</li>
        </ul></div>
      </section>

      <div class="wizard-nav">
        <button class="btn btn-line" type="button" id="back-btn" hidden>Back</button>
        <button class="btn btn-go" type="button" id="next-btn">Continue</button>
        <button class="btn btn-go btn-lg" type="submit" id="submit-btn" hidden><span class="btn-label">Send sign-up</span></button>
      </div>
      <div class="send-error" id="send-error" role="alert" tabindex="-1" hidden>
        <p><strong>Your sign-up didn't send.</strong> Check your connection and try again. Nothing you entered was lost.</p>
        <p>Or call <a href="tel:${brand.phoneHref}" data-track="call_click" data-where="start-error">${esc(brand.phone)}</a>.</p>
      </div>
    </form>

    <aside class="start-aside" aria-label="Your package">
      <p class="aside-title">Your package</p>
      <div id="aside-pkg"><p class="aside-empty">Choose a package to see what's included.</p></div>
      <p class="aside-help">Questions first? Call <a href="tel:${brand.phoneHref}" data-track="call_click" data-where="start-aside">${esc(brand.phone)}</a>, ${esc(brand.hours)}.</p>
    </aside>

    <div class="success" id="success" tabindex="-1" hidden>
      ${finishScene()}
      <h2>You're signed up</h2>
      <p>Your reference is <strong id="ref"></strong>. We'll contact <strong id="sent-to"></strong> within one business day to book the first lesson.</p>
      <p class="demo-flag" id="demo-flag" hidden>Demo mode: nothing was sent. On the live site this sign-up goes to the ${esc(data.integrations.registration.where.replace(/ \(.*\)/, ''))}.</p>
      <ul class="success-next"><li>Pay: ${integrationItem('shop', root)}</li><li>Track lessons: ${integrationItem('studentLogin', root)}</li></ul>
      <div class="success-actions"><a class="btn btn-line" href="${root}index.html">Back to home</a><button class="btn btn-go" type="button" id="another">Sign up another student</button></div>
    </div>
  </div>
</section>
${jsonScript('start-config', { packages: allPackages.map((p) => ({ id: p.id, name: p.name, price: p.price, audience: p.audience, hasLessons: p.hasLessons, points: p.points })), areas: data.areas.map((a) => ({ slug: a.slug, name: a.name })), steps: sf.steps, permitOptions: sf.permitOptions })}`;
  return page({ path: 'start/', title: 'Start today: sign up for driving lessons', description: `Sign up for online drivers ed or behind-the-wheel lessons with ${brand.name} in about three minutes. Choose a package, add the student and pick lesson times.`, body, depth: 1, scripts: ['start.js'], current: 'start' });
}

function contactPage() {
  const root = '../';
  const c = data.contact;
  const body = `<section class="sub-hero sub-hero-short">
  <div class="wrap">
    ${crumbs(root, [{ label: 'Contact' }])}
    <h1>Ask us anything</h1>
    <p class="lede">Questions about packages, the online course or test day. We reply within one business day, in English or Spanish.</p>
  </div>
</section>
<section class="band">
  <div class="wrap contact-layout" id="contact-wrap">
    <form id="contact-form" class="contact-form" novalidate data-endpoint="${esc(c.endpoint)}">
      <div class="form-errors" id="c-errors" tabindex="-1" hidden><p class="form-errors-title">Check these before sending</p><ul></ul></div>
      <div class="field-row">
        <div class="field"><label for="c-name">Your name</label><input id="c-name" name="name" autocomplete="name" required><p class="field-error" data-error-for="c-name"></p></div>
        <div class="field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" required><p class="field-error" data-error-for="c-email"></p></div>
      </div>
      <div class="field-row">
        <div class="field"><label for="c-phone">Mobile <span class="hint">optional</span></label><input id="c-phone" name="phone" type="tel" autocomplete="tel"><p class="field-error" data-error-for="c-phone"></p></div>
        <div class="field"><label for="c-topic">Topic</label><select id="c-topic" name="topic" required><option value="">Select a topic</option>${c.topics.map((x) => `<option>${esc(x)}</option>`).join('')}</select><p class="field-error" data-error-for="c-topic"></p></div>
      </div>
      <fieldset class="field"><legend class="label">Reply in</legend><div class="radios radios-inline"><label class="radio"><input type="radio" name="replyLanguage" value="English" checked><span>English</span></label><label class="radio"><input type="radio" name="replyLanguage" value="Spanish"><span lang="es">Español</span></label></div></fieldset>
      <div class="field"><label for="c-message">Message</label><textarea id="c-message" name="message" rows="5" maxlength="1500" required></textarea><p class="field-error" data-error-for="c-message"></p></div>
      <div class="submit-row"><button class="btn btn-go btn-lg" type="submit" id="c-submit"><span class="btn-label">Send message</span></button></div>
      <div class="send-error" id="c-send-error" role="alert" tabindex="-1" hidden><p><strong>Your message didn't send.</strong> Try again, or call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>.</p></div>
    </form>
    <aside class="contact-aside" aria-label="Other ways to reach us">
      <p class="aside-title">Call or visit</p>
      <p><a class="big-tel" href="tel:${brand.phoneHref}" data-track="call_click" data-where="contact">${esc(brand.phone)}</a></p>
      <p>${esc(brand.hours)}<br><a href="mailto:${brand.email}">${esc(brand.email)}</a></p>
      <p>${esc(brand.address.street)}<br>${esc(brand.address.city)}, ${esc(brand.address.region)} ${esc(brand.address.zip)}</p>
      <p class="aside-help">Ready to sign up? <a href="${root}start/index.html" data-track="start_click" data-where="contact">Start today</a> takes about three minutes.</p>
    </aside>
    <div class="success" id="c-success" tabindex="-1" hidden>
      <div class="success-mark">${icon('check', 'icon icon-xl')}</div>
      <h2>Message sent</h2>
      <p>Thanks. We'll reply to <strong id="c-sent-email"></strong> within one business day.</p>
      <p class="demo-flag" id="c-demo-flag" hidden>Demo mode: this message was not sent anywhere. On the live site it goes to the school's inbox.</p>
      <div class="success-actions"><a class="btn btn-line" href="${root}index.html">Back to home</a></div>
    </div>
  </div>
</section>`;
  return page({ path: 'contact/', title: 'Contact', description: `Contact ${brand.name} in Brea, CA: call ${brand.phone} or send a message about driving lessons, online drivers ed and DMV test day.`, body, depth: 1, scripts: ['contact.js'], current: 'contact' });
}

function notFound() {
  const body = `<section class="sub-hero sub-hero-short"><div class="wrap narrow"><h1>That page isn't here</h1><p class="lede">The link may be old or mistyped. Start from the home page, or sign up directly.</p><div class="cta-row"><a class="btn btn-line" href="./index.html">Home</a><a class="btn btn-go" href="./start/index.html">Start today</a></div></div></section>`;
  // GitHub Pages serves 404.html at any missing path, so relative links resolve against the site root via <base>.
  const basePath = new URL(site.baseUrl + '/').pathname;
  return page({ path: '404.html', title: 'Page not found', description: 'Page not found.', body, depth: 0, current: '404' }).replace('<head>', `<head>\n<base href="${basePath}">`);
}

function llmsTxt() {
  const b = site.baseUrl;
  const L = data.landing;
  return `# ${brand.name}

> ${brand.tagline}. Online drivers ed for teens, behind-the-wheel lessons with pickup from home, school or work, adult lessons and DMV road test services in ${listJoin(cityNames)}, California. Lessons in English or Spanish.

Note: this is a concept demo. ${brand.name} is fictional; prices, reviews and phone numbers are sample content.

## Key facts
- Phone: ${brand.phone}
- Email: ${brand.email}
- Hours: ${brand.hours}
- Address: ${brand.address.street}, ${brand.address.city}, ${brand.address.region} ${brand.address.zip}
- Languages: English, Spanish
- Lessons: 2 hours, dual-control cars, pickup included
- ${site.dmvNote}

## Pages
- [Home](${b}/): overview, packages, how it works, FAQ
- [Behind-the-wheel lessons](${b}/lessons/): ${L.lessons.answer}
- [Online drivers ed](${b}/online-course/): ${L['online-course'].answer}
- [Adult lessons](${b}/adults/): ${L.adults.answer}
- [Packages and prices](${b}/packages/): teen and adult packages compared
- [Start today](${b}/start/): online sign-up
- [Contact](${b}/contact/)

## Packages (sample prices, USD)
${allPackages.map((p) => `- ${p.name} (${p.audience === 'teen' ? 'teens 15–17' : 'adults 18+'}): ${usd(p.price)}. ${p.summary}`).join('\n')}

## Pickup areas
${data.areas.map((a) => `- [${a.name}, CA](${b}/areas/${a.slug}/): ZIP ${a.zips.join(', ')}. ${a.note}`).join('\n')}

## FAQ
${data.faq.map((f) => `- ${f.q} ${f.a}`).join('\n')}
`;
}

// ---------- write ----------
async function write(rel, content) {
  const file = join(out, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

try { await rm(out, { recursive: true, force: true }); } catch { /* some network drives refuse fast deletes; files are overwritten below */ }
const landingSlugs = Object.keys(data.landing);
await write('index.html', homePage());
for (const s of landingSlugs) await write(`${s}/index.html`, landingPage(s));
await write('packages/index.html', packagesPage());
await write('start/index.html', startPage());
await write('contact/index.html', contactPage());
for (const a of data.areas) await write(`areas/${a.slug}/index.html`, areaPage(a));
await write('404.html', notFound());
const urls = ['', ...landingSlugs.map((s) => `${s}/`), 'packages/', 'start/', 'contact/', ...data.areas.map((a) => `areas/${a.slug}/`)];
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.baseUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
await write('llms.txt', llmsTxt());
await mkdir(join(out, 'assets/fonts'), { recursive: true });
for (const f of ['styles.css', 'analytics.js', 'site.js', 'lang.js', 'start.js', 'contact.js', 'motion.js', 'favicon.svg']) await cp(join(here, 'src', f), join(out, 'assets', f));
await cp(join(here, 'src/fonts/onest-var.woff2'), join(out, 'assets/fonts/onest-var.woff2'));
console.log(`Built ${urls.length} pages + 404, sitemap, robots.txt and llms.txt into dist/`);
