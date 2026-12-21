// Static site generator for the Quayward Lettings concept demo.
// All content and configuration lives in content/site.json; this file turns it into HTML in dist/.
// Usage: node build.mjs
// Endpoint overrides (used by tests): ENQUIRY_ENDPOINT, VALUATION_ENDPOINT, MAINTENANCE_ENDPOINT, APPLY_ENDPOINT
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { elevation, gallery, areaMap, resetIds } from './art.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const data = JSON.parse(await readFile(join(here, 'content/site.json'), 'utf8'));
for (const key of ['enquiry', 'valuation', 'maintenance', 'apply']) {
  const env = process.env[`${key.toUpperCase()}_ENDPOINT`];
  if (env !== undefined) data.forms[key].endpoint = env;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { brand, site } = data;
const money = (n) => '£' + Math.round(n).toLocaleString('en-GB');
const areaName = (id) => (data.areas.find((a) => a.id === id) || {}).name || id;
const typeOf = (id) => data.types.find((t) => t.id === id);
const deposit = (p) => Math.floor(((p.price * 12) / 52) * 5); // capped at five weeks' rent (Tenant Fees Act 2019)
const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const bedsLabel = (p) => (p.beds === 0 ? 'Studio' : `${p.beds} bed${p.beds > 1 ? 's' : ''}`);
const jsonScript = (id, obj) => `<script type="application/json" id="${id}">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

const icons = {
  bed: '<path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M3 18v2M21 18v2M6 10V7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />',
  bath: '<path d="M3 12h18v3a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2" />',
  size: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />',
  train: '<rect x="6" y="3" width="12" height="13" rx="3" /><path d="M6 11h12M9 20l-2 2M15 20l2 2M9 16v0M15 16v0" />',
  phone: '<path d="M6 3h3l2 5-2 1.5a11 11 0 0 0 5.5 5.5L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z" />',
  check: '<path d="M5 12l5 5 9-10" />',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" />',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6" />',
  key: '<circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 6l3 3M15 8l2 2" />',
  wrench: '<path d="M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2z" />',
  home: '<path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-5h4v5" />',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" />',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1" />',
  alert: '<path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v0" />',
  close: '<path d="M6 6l12 12M18 6L6 18" />',
  menu: '<path d="M4 7h16M4 12h16M4 17h16" />'
};
const icon = (name, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icons[name]}</svg>`;
const logoMark = '<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="4" fill="#15221D"/><path d="M7 17l9-8 9 8v8H7z" fill="none" stroke="#F3F0E9" stroke-width="2.4" stroke-linejoin="round"/><path d="M4 26.5c3-2 5-2 8 0s5 2 8 0 5-2 8 0" fill="none" stroke="#C96A4B" stroke-width="2.4" stroke-linecap="round"/></svg>';

// ---------- page shell ----------
function page({ path, title, description, body, depth, jsonLd = [], scripts = [], current = '' }) {
  const root = depth === 0 ? './' : '../'.repeat(depth);
  const canonical = `${site.baseUrl}/${path}`;
  const nav = data.nav.map((n) => `<a href="${root}${n.href}"${n.page === current ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`).join('');
  const fullTitle = title ? `${title} | ${brand.name}` : `${brand.name} | ${brand.tagline}`;
  const ld = jsonLd.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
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
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta name="theme-color" content="#15221D">
<script>document.documentElement.classList.add('js')</script>
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/archivo-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/styles.css">
${ld}
</head>
<body data-page="${current}">
<a class="skip" href="#main">Skip to content</a>
<div class="demo-bar" role="note">${esc(site.demoNotice)}</div>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="${root}index.html">${logoMark}<span class="logo-name">${esc(brand.short)}</span><span class="logo-sub">Lettings</span></a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav">${icon('menu')}<span>Menu</span></button>
    <nav class="main-nav" id="main-nav" aria-label="Main">${nav}<a class="nav-tel" href="tel:${brand.phoneHref}">${icon('phone', 'icon icon-sm')}${esc(brand.phone)}</a></nav>
  </div>
</header>
<main id="main">
${body}
</main>
${footer(root)}
<script src="${root}assets/site.js" defer></script>
${scripts.map((s) => `<script src="${root}assets/${s}" defer></script>`).join('\n')}
</body>
</html>
`;
}

function footer(root) {
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="footer-brand">${logoMark}${esc(brand.name)}</p>
      <p>${esc(brand.tagline)}.</p>
      <p>${esc(brand.office)}<br><a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a><br><a href="mailto:${brand.email}">${esc(brand.email)}</a><br>${esc(brand.hours)}</p>
    </div>
    <nav aria-label="Renters"><p class="footer-head">Renters</p><ul>
      <li><a href="${root}properties/index.html">Homes to rent</a></li>
      ${data.types.map((t) => `<li><a href="${root}properties/index.html?type=${t.id}">${esc(t.label)}</a></li>`).join('')}
      <li><a href="${root}apply/index.html">Apply online</a></li>
    </ul></nav>
    <nav aria-label="Landlords and tenants"><p class="footer-head">Landlords &amp; tenants</p><ul>
      <li><a href="${root}landlords/index.html">Management packages</a></li>
      <li><a href="${root}landlords/index.html#valuation">Request a valuation</a></li>
      <li><a href="${root}tenants/index.html#repair">Report a repair</a></li>
      <li><a href="${root}tenants/index.html#faq">Tenant questions</a></li>
    </ul></nav>
  </div>
  <div class="wrap footer-note">
    <p>${esc(site.demoNotice)}</p>
    <p>On a live site this footer also carries the agent's fees page, client money protection and redress scheme membership, which UK letting agents must display.</p>
  </div>
</footer>`;
}

// ---------- shared components ----------
const plate = (p, withType = true) => `<span class="plate"><span class="plate-name">${esc(areaName(p.area))}</span>${withType ? `<span class="plate-type">${esc(p.subtype)}</span>` : ''}</span>`;

function factsLine(p) {
  return `<ul class="facts">
    <li>${icon('bed', 'icon icon-sm')}<span>${p.beds === 0 ? 'Studio' : `${p.beds} bed`}</span></li>
    <li>${icon('bath', 'icon icon-sm')}<span>${p.baths} bath</span></li>
    <li>${icon('size', 'icon icon-sm')}<span>${p.sqft.toLocaleString('en-GB')} sq ft</span></li>
  </ul>`;
}

function card(p, root, { tag = 'h3', withData = false } = {}) {
  const href = `${root}properties/${p.slug}/index.html`;
  const attrs = withData
    ? ` data-slug="${p.slug}" data-type="${p.type}" data-beds="${p.beds}" data-price="${p.price}" data-avail="${p.availableFrom}" data-search="${esc([p.title, p.subtype, areaName(p.area), p.station, typeOf(p.type).single, p.summary, ...p.features].join(' ').toLowerCase())}"`
    : '';
  return `<li class="card"${attrs}>
    <div class="card-art">${elevation(p, `Illustration of ${p.title}`, 'art')}<span class="card-avail">From ${fmtDate(p.availableFrom)}</span></div>
    <div class="card-body">
      <p class="card-price"><strong>${money(p.price)}</strong> pcm</p>
      <${tag} class="card-title"><a href="${href}">${esc(p.title)}</a></${tag}>
      <p class="card-where">${plate(p, false)}<span class="card-type">${esc(p.subtype)}</span></p>
      ${factsLine(p)}
      <p class="card-station">${icon('train', 'icon icon-sm')}${p.walkMins} min walk to ${esc(p.station)}</p>
    </div>
  </li>`;
}

// ---------- forms (definitions come from JSON) ----------
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
function emptyMsg(f) {
  if (f.empty) return f.empty;
  if (f.error) return f.error;
  const l = lowerFirst(f.label).replace(/\?$/, '').replace(/^your /, '');
  if (['select', 'radio', 'property'].includes(f.type)) return `Choose ${l}.`;
  if (f.type === 'number' || f.type === 'money') return `Enter ${l}.`;
  return `Enter your ${l}.`;
}

function renderField(formId, f, ctx = {}) {
  const id = `${formId}-${f.name}`;
  const err = `<p class="field-error" id="${id}-error" data-error-for="${f.name}" aria-live="polite"></p>`;
  // half-width fields show the hint under the input so paired inputs stay aligned
  const hintText = f.hint ? `<p class="hint${f.half ? ' hint-after' : ''}" id="${id}-hint">${esc(f.hint)}</p>` : '';
  const hint = f.half ? '' : hintText;
  const hintAfter = f.half ? hintText : '';
  const describedBy = f.hint ? ` aria-describedby="${id}-hint"` : '';
  const req = f.required ? ' required' : '';
  const optional = !f.required && !['checkbox', 'file', 'hidden'].includes(f.type) ? ' <span class="optional">(optional)</span>' : '';
  const dataAttrs = `data-field="${f.name}" data-type="${f.type}"${f.required ? ' data-required="true"' : ''} data-empty="${esc(emptyMsg(f))}"${f.min !== undefined ? ` data-min="${f.min}"` : ''}${f.max !== undefined ? ` data-max="${f.max}"` : ''}${f.minLength ? ` data-minlength="${f.minLength}"` : ''}${f.minOffsetDays !== undefined ? ` data-min-offset="${f.minOffsetDays}"` : ''}${f.error ? ` data-error="${esc(f.error)}"` : ''} data-label="${esc(f.label)}"`;
  const cls = `field${f.half ? ' field-half' : ''}`;
  const inputTypes = { text: 'text', email: 'email', 'email-optional': 'email', tel: 'tel', postcode: 'text', number: 'text', money: 'text', date: 'date' };

  if (f.type === 'hidden') return `<input type="hidden" name="${f.name}" value="${esc(f.value || '')}">`;
  if (inputTypes[f.type]) {
    const extra = (f.type === 'number' || f.type === 'money') ? ' inputmode="numeric"' : f.type === 'postcode' ? ' autocapitalize="characters" spellcheck="false"' : '';
    return `<div class="${cls}" ${dataAttrs}><label for="${id}">${esc(f.label)}${optional}</label>${hint}<input id="${id}" name="${f.name}" type="${inputTypes[f.type]}"${f.autocomplete ? ` autocomplete="${f.autocomplete}"` : ''}${extra}${f.default !== undefined ? ` value="${esc(f.default)}"` : ''}${describedBy}${req}>${hintAfter}${err}</div>`;
  }
  if (f.type === 'select' || f.type === 'property') {
    const opts = f.type === 'property'
      ? ctx.properties.map((p) => `<option value="${p.slug}">${esc(p.title)} · ${money(p.price)} pcm</option>`).join('')
      : f.options.map((o) => `<option>${esc(o)}</option>`).join('');
    return `<div class="${cls}" ${dataAttrs}><label for="${id}">${esc(f.label)}${optional}</label>${hint}<select id="${id}" name="${f.name}"${describedBy}${req}><option value="">${esc(f.placeholder || 'Choose a property')}</option>${opts}</select>${hintAfter}${err}</div>`;
  }
  if (f.type === 'textarea') {
    return `<div class="${cls}" ${dataAttrs}><label for="${id}">${esc(f.label)}${optional}</label>${hint}<textarea id="${id}" name="${f.name}" rows="5"${f.maxLength ? ` maxlength="${f.maxLength}"` : ''}${describedBy}${req}></textarea>${f.maxLength ? `<p class="counter" data-counter-for="${f.name}" aria-hidden="true">0 / ${f.maxLength}</p>` : ''}${err}</div>`;
  }
  if (f.type === 'radio') {
    const opts = f.options.map((o, i) => {
      const v = typeof o === 'string' ? o : o.value;
      const label = typeof o === 'string' ? o : o.label;
      const ohint = typeof o === 'object' && o.hint ? `<span class="choice-hint">${esc(o.hint)}</span>` : '';
      const checked = f.default === v ? ' checked' : '';
      return `<label class="choice${ohint ? ' choice-rich' : ''}" data-value="${esc(v)}"><input type="radio" id="${id}-${i}" name="${f.name}" value="${esc(v)}"${checked}${i === 0 ? req : ''}><span class="choice-text"><span class="choice-label">${esc(label)}</span>${ohint}</span></label>`;
    }).join('');
    return `<fieldset class="${cls} choices${f.options.some((o) => typeof o === 'object') ? ' choices-rich' : ''}" ${dataAttrs} id="${id}-group"><legend>${esc(f.label)}${optional}</legend>${hint}<div class="choice-list">${opts}</div>${err}</fieldset>`;
  }
  if (f.type === 'checkbox') {
    return `<div class="${cls} field-check" ${dataAttrs}><label class="check" for="${id}"><input type="checkbox" id="${id}" name="${f.name}" value="yes"${req}><span>${esc(f.label)}</span></label>${err}</div>`;
  }
  if (f.type === 'file') {
    return `<div class="${cls}" ${dataAttrs}><span class="label" id="${id}-label">${esc(f.label)}${optional}</span>${hint}
      <div class="drop" data-drop>
        <input id="${id}" name="${f.name}" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" multiple aria-labelledby="${id}-label ${id}-cta"${describedBy}>
        <label class="drop-label" for="${id}"><strong id="${id}-cta">Add photos</strong><span>or drag them here</span></label>
      </div>
      <ul class="thumbs" data-thumbs aria-label="Photos added"></ul>${err}</div>`;
  }
  throw new Error(`Unknown field type ${f.type}`);
}

function formShell(id, def, { inner, hidden = '', note = '', successTitle, successText, refPrefix }) {
  return `<form id="${id}" class="form" novalidate data-form data-endpoint="${esc(def.endpoint || '')}" data-ref-prefix="${refPrefix}"${def.maxPhotos ? ` data-max-photos="${def.maxPhotos}" data-max-mb="${def.maxPhotoMB}"` : ''}>
    <div class="form-errors" tabindex="-1" data-errors hidden><p class="form-errors-title">Check these before sending</p><ul></ul></div>
    ${hidden}
    ${inner}
    <div class="submit-row">
      <button class="btn btn-primary btn-lg" type="submit" data-submit data-label="${esc(def.submitLabel)}"><span class="btn-label">${esc(def.submitLabel)}</span></button>
      ${note ? `<p class="submit-note">${note}</p>` : ''}
    </div>
    <div class="send-error" data-send-error role="alert" tabindex="-1" hidden>
      <p><strong>That didn't send.</strong> Check your connection and try again. Everything you entered is still here.</p>
      <p>You can also call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>.</p>
    </div>
  </form>
  <div class="success" data-success-for="${id}" tabindex="-1" hidden>
    <div class="success-mark">${icon('check', 'icon icon-xl')}</div>
    <h2>${esc(successTitle)}</h2>
    <p>${successText} Your reference is <strong data-ref></strong>.</p>
    <p class="demo-flag" data-demo-flag hidden>Demo mode: nothing was sent. On the live site this goes straight to the Quayward team.</p>
    <button class="btn btn-ghost" type="button" data-reset>Send another</button>
  </div>`;
}
const renderFields = (formId, fields, ctx) => {
  // half-width fields sit in pairs
  let html = '', buf = [];
  const flush = () => { if (buf.length) { html += `<div class="field-row">${buf.join('')}</div>`; buf = []; } };
  for (const f of fields) {
    if (f.half) { buf.push(renderField(formId, f, ctx)); if (buf.length === 2) flush(); }
    else { flush(); html += renderField(formId, f, ctx); }
  }
  flush();
  return html;
};

// ---------- structured data ----------
const agentLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'RealEstateAgent',
  name: brand.name,
  url: site.baseUrl + '/',
  telephone: brand.phoneHref,
  email: brand.email,
  address: { '@type': 'PostalAddress', streetAddress: brand.office, addressLocality: 'London', addressCountry: brand.country },
  areaServed: data.areas.map((a) => ({ '@type': 'Place', name: a.name })),
  openingHoursSpecification: [
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:00' },
    { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '10:00', closes: '14:00' }
  ]
});

// ---------- pages ----------
function streetscape() {
  // A row of three elevations, like an architect's street drawing.
  const picks = ['brook-terrace-hollin-green', 'canal-view-elder-wharf', 'elder-wharf-warehouse-loft'].map((s) => data.properties.find((p) => p.slug === s));
  return `<div class="street" aria-hidden="true">${picks.map((p) => `<div class="street-item">${elevation(p, p.title, 'art')}</div>`).join('')}</div>`;
}

function homePage() {
  const root = './';
  const h = data.home;
  const featured = data.properties.filter((p) => p.featured);
  const typeOpts = data.types.map((t) => `<option value="${t.id}">${esc(t.label)}</option>`).join('');
  const body = `<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="kicker">${esc(brand.region)} lettings</p>
      <h1>${esc(h.title)}</h1>
      <p class="lede">${esc(h.lede)}</p>
      <form class="hero-search" action="properties/index.html" method="get" role="search" aria-label="Search homes to rent">
        <div class="hs-field"><label for="hs-q">Area, station or street</label><input id="hs-q" name="q" type="text" placeholder="e.g. Hollin Green"></div>
        <div class="hs-field"><label for="hs-type">Type</label><select id="hs-type" name="type"><option value="">All homes</option>${typeOpts}</select></div>
        <button class="btn btn-primary" type="submit">Search homes</button>
      </form>
    </div>
    ${streetscape()}
  </div>
</section>
<section class="band" aria-labelledby="paths-h">
  <div class="wrap">
    <h2 id="paths-h" class="section-title">What brings you here?</h2>
    <ul class="paths">${h.audiences.map((a) => `<li class="path path-${a.id}">
      <span class="path-icon">${icon(a.id === 'rent' ? 'key' : a.id === 'landlords' ? 'home' : 'wrench', 'icon icon-lg')}</span>
      <p class="kicker">${esc(a.kicker)}</p>
      <h3>${esc(a.title)}</h3>
      <p>${esc(a.text)}</p>
      <div class="path-links">${a.links.map((l) => `<a class="${l.primary ? 'btn btn-primary' : 'link-arrow'}" href="${l.href}">${esc(l.label)}${l.primary ? '' : icon('arrow', 'icon icon-sm')}</a>`).join('')}</div>
    </li>`).join('')}</ul>
  </div>
</section>
<section class="band band-stone" aria-labelledby="featured-h">
  <div class="wrap">
    <div class="section-head"><h2 id="featured-h" class="section-title">Available now</h2><a class="link-arrow" href="properties/index.html">All ${data.properties.length} homes on the map${icon('arrow', 'icon icon-sm')}</a></div>
    <ul class="cards cards-4">${featured.map((p) => card(p, root)).join('')}</ul>
  </div>
</section>
<section class="band" aria-labelledby="steps-h">
  <div class="wrap">
    <h2 id="steps-h" class="section-title">Renting with us, step by step</h2>
    <ol class="steps">${h.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
  </div>
</section>
<section class="band band-dark" aria-labelledby="ll-h">
  <div class="wrap split">
    <div>
      <p class="kicker">For landlords</p>
      <h2 id="ll-h">Let it, or let us run it.</h2>
      <p class="lede">${esc(h.landlordPitch)}</p>
      <p class="row-actions"><a class="btn btn-light" href="landlords/index.html#valuation">Request a free valuation</a><a class="link-arrow" href="landlords/index.html#packages">Compare packages${icon('arrow', 'icon icon-sm')}</a></p>
    </div>
    <ul class="mini-packages">${data.landlords.packages.map((p) => `<li><span class="mp-name">${esc(p.name)}</span><span class="mp-fee">${esc(p.fee)}</span><span class="mp-note">${esc(p.feeNote)}</span></li>`).join('')}</ul>
  </div>
</section>
<section class="band band-stone" aria-labelledby="tn-h">
  <div class="wrap split split-tight">
    <div>
      <h2 id="tn-h" class="section-title">Already renting from us?</h2>
      <p>Report a repair with photos and we'll confirm the visit by text. For emergencies out of hours call <a href="tel:${brand.emergencyPhoneHref}">${esc(brand.emergencyPhone)}</a>.</p>
    </div>
    <p class="row-actions"><a class="btn btn-primary" href="tenants/index.html#repair">Report a repair</a><a class="btn btn-ghost" href="tenants/index.html#faq">Tenant questions</a></p>
  </div>
</section>`;
  return page({ path: '', title: '', description: `${brand.tagline}. Browse houses, flats and studios on a map, apply online, or find management for your property.`, body, depth: 0, jsonLd: [agentLd()], current: 'home' });
}

function propertiesPage() {
  const root = '../';
  const f = data.filters;
  const counts = Object.fromEntries(data.types.map((t) => [t.id, data.properties.filter((p) => p.type === t.id).length]));
  const typeChips = [{ id: '', label: 'All', n: data.properties.length }, ...data.types.map((t) => ({ id: t.id, label: t.label, n: counts[t.id] }))]
    .map((t, i) => `<label class="chip"><input type="radio" name="type" value="${t.id}"${i === 0 ? ' checked' : ''}><span>${esc(t.label)} <span class="chip-n">${t.n}</span></span></label>`).join('');
  const sel = (name, label, opts) => `<div class="filter"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}">${opts.map((o) => `<option value="${o.value}">${esc(o.label)}</option>`).join('')}</select></div>`;
  const pins = data.properties.map((p) => `<button class="pin" type="button" data-slug="${p.slug}" style="left:${(p.x / data.map.width) * 100}%;top:${(p.y / data.map.height) * 100}%" aria-label="${esc(`${p.title}, ${money(p.price)} pcm, ${bedsLabel(p)}`)}"><span class="pin-price">${money(p.price)}</span></button>`).join('');
  const body = `<section class="page-head page-head-compact">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Homes to rent</span></nav>
    <h1>Homes to rent in ${esc(brand.region)}</h1>
    <p class="lede">Rent, deposit, council tax band and energy rating on every listing, and every home on the map.</p>
  </div>
</section>
<section class="listings-wrap">
  <div class="wrap">
    <form class="filters" id="filters" role="search" aria-label="Filter homes" action="index.html" method="get">
      <div class="filter-row">
      <div class="filter filter-q"><label for="f-q">Search</label><input id="f-q" name="q" type="search" placeholder="Area, station, street or feature" autocomplete="off"></div>
      <fieldset class="filter filter-type"><legend>Property type</legend><div class="chips">${typeChips}</div></fieldset>
      </div>
      <div class="filter-row filter-row-2">
      ${sel('beds', 'Bedrooms', f.beds)}
      ${sel('max', 'Max rent', f.maxPrice)}
      ${sel('sort', 'Sort by', f.sort)}
      <button class="btn btn-ghost btn-sm filter-clear" type="button" id="clear-filters">Clear filters</button>
      <button class="btn btn-primary btn-sm filter-apply" type="submit">Show homes</button>
      </div>
    </form>
    <div class="results-bar">
      <p class="count" id="result-count" aria-live="polite">${data.properties.length} homes</p>
      <div class="view-toggle" role="group" aria-label="Show results as">
        <button type="button" class="vt-btn" data-view="list" aria-pressed="true">${icon('list', 'icon icon-sm')}List</button>
        <button type="button" class="vt-btn" data-view="map" aria-pressed="false">${icon('map', 'icon icon-sm')}Map</button>
      </div>
    </div>
    <div class="listings" id="listings" data-view="list">
      <div class="list-col">
        <ul class="cards cards-2" id="results">${data.properties.map((p) => card(p, root, { withData: true })).join('')}</ul>
        <div class="empty" id="empty" hidden>
          <h2>No homes match those filters</h2>
          <p>Try a higher maximum rent or fewer bedrooms. New homes are listed most weeks.</p>
          <button class="btn btn-primary" type="button" id="empty-clear">Clear filters</button>
        </div>
      </div>
      <div class="map-col">
        <div class="map" id="map">
          <div class="map-canvas" style="aspect-ratio:${data.map.width}/${data.map.height}">
            ${areaMap(data, { decorative: true })}
            <div class="pins" role="group" aria-label="Homes on the map">${pins}</div>
          </div>
          <div class="map-pop" id="map-pop" role="dialog" aria-modal="false" aria-labelledby="map-pop-title" hidden>
            <button class="map-pop-close" type="button" aria-label="Close">${icon('close', 'icon icon-sm')}</button>
            <p class="map-pop-price" id="map-pop-price"></p>
            <p class="map-pop-title" id="map-pop-title"></p>
            <p class="map-pop-meta" id="map-pop-meta"></p>
            <a class="btn btn-primary btn-sm" id="map-pop-link" href="#">View home</a>
          </div>
          <p class="map-note">${esc(site.mapNote)}</p>
        </div>
      </div>
    </div>
  </div>
</section>
${jsonScript('listing-data', data.properties.map((p) => ({ slug: p.slug, title: p.title, price: money(p.price), meta: `${bedsLabel(p)} · ${areaName(p.area)} · ${p.walkMins} min to ${p.station}` })))}`;
  return page({ path: 'properties/', title: 'Homes to rent in East London', description: `Search ${data.properties.length} houses, flats and studios to rent across ${brand.region}. Filter by type, bedrooms and rent, and see each home on the map.`, body, depth: 1, scripts: ['listings.js'], current: 'properties' });
}

function detailPage(p) {
  const root = '../../';
  const shots = gallery(p);
  const t = typeOf(p.type);
  const viewW = 620, viewH = 340;
  const vx = Math.max(-60, Math.min(data.map.width - viewW + 60, p.x - viewW / 2));
  const vy = Math.max(-40, Math.min(data.map.height - viewH + 40, p.y - viewH / 2 - 10));
  const similar = data.properties.filter((o) => o.slug !== p.slug).sort((a, b) => (b.type === p.type) - (a.type === p.type) || Math.abs(a.price - p.price) - Math.abs(b.price - p.price)).slice(0, 3);
  const keyFacts = [
    ['Rent', `${money(p.price)} pcm`],
    ['Deposit', `${money(deposit(p))} (5 weeks' rent)`],
    ['Available from', fmtDate(p.availableFrom)],
    ['Property type', p.subtype],
    ['Bedrooms', p.beds === 0 ? 'Studio' : String(p.beds)],
    ['Bathrooms', String(p.baths)],
    ['Size', `${p.sqft.toLocaleString('en-GB')} sq ft (${Math.round(p.sqft * 0.0929)} m²)`],
    ['Furnishing', p.furnished],
    ['Council tax band', p.councilTax],
    ['Energy rating (EPC)', p.epc],
    ['Tenancy', 'Periodic (rolling)']
  ];
  const enquiry = data.forms.enquiry;
  const formId = 'enquiry-form';
  const body = `<section class="detail-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><a href="${root}properties/index.html">Homes to rent</a><span aria-hidden="true">/</span><a href="${root}properties/index.html?type=${p.type}">${esc(t.label)}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(p.title)}</span></nav>
    <div class="detail-title">
      <div>
        ${plate(p)}
        <h1>${esc(p.title)}</h1>
        <p class="lede">${esc(p.summary)}</p>
      </div>
      <div class="detail-price"><p class="price-big"><strong>${money(p.price)}</strong> pcm</p><p class="price-sub">${money(Math.round((p.price * 12) / 52))} per week · Deposit ${money(deposit(p))}</p></div>
    </div>
  </div>
</section>
<section class="band band-tight">
  <div class="wrap detail-grid">
    <div class="detail-main">
      <div class="gallery" data-gallery>
        <div class="gallery-stage">${shots.map((s, i) => `<figure class="gallery-shot" data-shot="${i}" id="shot-${i}"${i ? ' hidden' : ''}>${s.render('art')}<figcaption>${esc(s.caption)}<span class="gallery-note">${esc(site.illustrationNote)}</span></figcaption></figure>`).join('')}</div>
        <div class="gallery-thumbs" role="group" aria-label="Choose an image">${shots.map((s, i) => `<button type="button" class="thumb" data-show="${i}" aria-controls="shot-${i}" aria-pressed="${i === 0}" aria-label="Show ${esc(s.caption.toLowerCase())}">${s.render('art art-thumb')}</button>`).join('')}</div>
      </div>
      ${factsLine(p)}
      <h2>About this home</h2>
      <p class="prose">${esc(p.description)}</p>
      <h2>Features</h2>
      <ul class="checks">${p.features.map((x) => `<li>${icon('check', 'icon icon-sm')}${esc(x)}</li>`).join('')}</ul>
      <h2>Key facts</h2>
      <dl class="keyfacts">${keyFacts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <h2>Location</h2>
      <figure class="minimap">
        ${areaMap(data, { viewBox: `${vx} ${vy} ${viewW} ${viewH}`, cls: 'map-svg', label: `Map showing the approximate location in ${areaName(p.area)}, ${p.walkMins} minutes' walk from ${p.station} station`, pin: { x: p.x, y: p.y } })}
        <figcaption>${icon('train', 'icon icon-sm')}Approximate location in ${esc(areaName(p.area))}, ${p.walkMins} min walk to ${esc(p.station)} station. ${esc(site.mapNote)}</figcaption>
      </figure>
    </div>
    <aside class="detail-side" aria-label="Next steps">
      <div class="side-card">
        <p class="side-price"><strong>${money(p.price)}</strong> pcm</p>
        <p class="side-avail">${icon('calendar', 'icon icon-sm')}Available from ${fmtDate(p.availableFrom)}</p>
        <a class="btn btn-primary btn-block" href="${root}apply/index.html?property=${p.slug}">Apply for this property</a>
        <a class="btn btn-ghost btn-block" href="#enquiry">Book a viewing</a>
        <p class="side-help">Questions? Call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>, ${esc(brand.hours)}.</p>
      </div>
    </aside>
  </div>
</section>
<section class="band band-stone" id="enquiry" aria-labelledby="enquiry-h">
  <div class="wrap form-layout">
    <div class="form-intro">
      <h2 id="enquiry-h">Book a viewing or ask a question</h2>
      <p>We reply within one working day, usually sooner. Evening and Saturday viewings are available.</p>
      <p class="muted">Ready to go ahead? You can <a href="${root}apply/index.html?property=${p.slug}">apply online</a> without a viewing.</p>
    </div>
    <div class="form-card">
      ${formShell(formId, enquiry, {
        inner: renderFields(formId, enquiry.fields),
        hidden: `<input type="hidden" name="property" value="${p.slug}">`,
        note: 'We only use your details to reply about this home.',
        successTitle: 'Enquiry sent',
        successText: `Thanks. We'll reply about ${esc(p.title)} within one working day.`,
        refPrefix: 'QW-E'
      })}
    </div>
  </div>
</section>
<section class="band" aria-labelledby="similar-h">
  <div class="wrap">
    <h2 id="similar-h" class="section-title">Similar homes</h2>
    <ul class="cards cards-3">${similar.map((o) => card(o, root)).join('')}</ul>
  </div>
</section>`;
  const residenceType = p.type === 'house' ? 'House' : p.type === 'studio' ? 'Apartment' : 'Apartment';
  const ld = {
    '@context': 'https://schema.org',
    '@type': residenceType,
    name: p.title,
    description: p.description,
    numberOfRooms: p.beds + 1,
    numberOfBedrooms: p.beds,
    numberOfBathroomsTotal: p.baths,
    floorSize: { '@type': 'QuantitativeValue', value: p.sqft, unitCode: 'FTK' },
    address: { '@type': 'PostalAddress', addressLocality: areaName(p.area), addressRegion: 'London', addressCountry: 'GB' }
  };
  return page({ path: `properties/${p.slug}/`, title: `${p.title}, ${money(p.price)} pcm`, description: `${bedsLabel(p)} ${p.subtype.toLowerCase()} to rent in ${areaName(p.area)}, ${money(p.price)} pcm. ${p.summary}`, body, depth: 2, jsonLd: [ld], scripts: ['forms.js'], current: 'properties' });
}

function applyPage() {
  const root = '../';
  const def = data.forms.apply;
  const formId = 'apply-form';
  const steps = def.steps;
  const stepper = [...steps.map((s) => s.title), 'Review'].map((t, i) => `<li data-step-index="${i}"${i === 0 ? ' aria-current="step"' : ''}><span class="st-n">${i + 1}</span><span class="st-t">${esc(t)}</span></li>`).join('');
  const stepHtml = steps.map((s, i) => `<fieldset class="step" data-step="${i}"${i ? ' hidden' : ''}>
      <legend class="step-legend"><span class="step-count">Step ${i + 1} of ${steps.length + 1}</span>${esc(s.title)}</legend>
      ${renderFields(formId, s.fields, { properties: data.properties })}
      ${s.id === 'income' ? '<p class="afford" id="afford" aria-live="polite" hidden></p>' : ''}
    </fieldset>`).join('');
  const sideCards = data.properties.map((p) => `<div class="apply-prop" data-prop="${p.slug}" hidden>${elevation(p, `Illustration of ${p.title}`, 'art')}<p class="ap-price"><strong>${money(p.price)}</strong> pcm</p><p class="ap-title">${esc(p.title)}</p><p class="ap-meta">${bedsLabel(p)} · ${esc(areaName(p.area))} · From ${fmtDate(p.availableFrom)}</p><a href="${root}properties/${p.slug}/index.html">View listing</a></div>`).join('');
  const body = `<section class="page-head page-head-compact">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Apply online</span></nav>
    <h1>Apply for a home</h1>
    <p class="lede">About ten minutes. You can go back to any step before you send, and nothing is shared until you do.</p>
  </div>
</section>
<section class="band band-tight">
  <div class="wrap apply-layout">
    <div class="apply-main">
      <ol class="stepper" aria-label="Application progress">${stepper}</ol>
      <form id="${formId}" class="form wizard" novalidate data-endpoint="${esc(def.endpoint || '')}" data-income-multiple="${def.incomeMultiple}">
        <div class="form-errors" tabindex="-1" data-errors hidden><p class="form-errors-title">Check these before continuing</p><ul></ul></div>
        ${stepHtml}
        <section class="step" data-step="${steps.length}" hidden aria-labelledby="review-h">
          <h2 class="step-legend" id="review-h" tabindex="-1"><span class="step-count">Step ${steps.length + 1} of ${steps.length + 1}</span>Review and send</h2>
          <p>Check your answers. Use Edit to change anything.</p>
          <div id="review"></div>
        </section>
        <div class="wizard-nav">
          <button class="btn btn-ghost" type="button" data-back hidden>Back</button>
          <button class="btn btn-primary btn-lg" type="button" data-next>Continue</button>
          <button class="btn btn-primary btn-lg" type="submit" data-submit data-label="Send application" hidden><span class="btn-label">Send application</span></button>
        </div>
        <div class="send-error" data-send-error role="alert" tabindex="-1" hidden>
          <p><strong>Your application didn't send.</strong> Check your connection and try again. Your answers are still here.</p>
          <p>You can also call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>.</p>
        </div>
      </form>
      <div class="success" data-success-for="${formId}" tabindex="-1" hidden>
        <div class="success-mark">${icon('check', 'icon icon-xl')}</div>
        <h2>Application sent</h2>
        <p>Your reference is <strong data-ref></strong>. We'll email <strong data-sent-email></strong> within two working days with the referencing result and next steps.</p>
        <p class="demo-flag" data-demo-flag hidden>Demo mode: nothing was sent. On the live site the application goes to the lettings team and the referencing partner.</p>
        <a class="btn btn-ghost" href="${root}properties/index.html">Back to homes</a>
      </div>
    </div>
    <aside class="apply-side" aria-label="The home you're applying for">
      <p class="side-label">Applying for</p>
      <p class="apply-none" data-prop-none>Choose a home in step 1, or <a href="${root}properties/index.html">browse homes</a> first.</p>
      ${sideCards}
      <div class="side-note">
        <p><strong>What happens next</strong></p>
        <ol><li>We check your answers and contact your referees.</li><li>A holding deposit of up to one week's rent reserves the home while referencing runs.</li><li>Before the tenancy starts we check right-to-rent documents in person or online.</li></ol>
      </div>
    </aside>
  </div>
</section>
${jsonScript('apply-data', { properties: data.properties.map((p) => ({ slug: p.slug, title: p.title, price: p.price })), steps: steps.map((s) => s.title) })}`;
  return page({ path: 'apply/', title: 'Apply online for a rental home', description: `Apply online for a ${brand.name} rental in about ten minutes: your details, income, references and right-to-rent declaration.`, body, depth: 1, scripts: ['forms.js', 'apply.js'], current: 'apply' });
}

function landlordsPage() {
  const root = '../';
  const L = data.landlords;
  const def = data.forms.valuation;
  const formId = 'valuation-form';
  const body = `<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Landlords</span></nav>
    <h1>Letting and property management</h1>
    <p class="lede">${esc(L.lede)}</p>
    <p class="row-actions"><a class="btn btn-primary" href="#valuation">Request a free valuation</a><a class="btn btn-ghost" href="#packages">Compare packages</a></p>
  </div>
</section>
<section class="band" id="packages" aria-labelledby="pk-h">
  <div class="wrap">
    <h2 id="pk-h" class="section-title">Three packages, fixed percentages</h2>
    <ul class="packages">${L.packages.map((p) => `<li class="package${p.featured ? ' package-featured' : ''}">
      ${p.featured ? '<p class="package-tag">Most landlords choose this</p>' : ''}
      <h3>${esc(p.name)}</h3>
      <p class="package-fee"><strong>${esc(p.fee)}</strong> <span>${esc(p.feeNote)}</span></p>
      <p class="package-for">${esc(p.for)}</p>
      <ul class="checks">${p.includes.map((i) => `<li>${icon('check', 'icon icon-sm')}${esc(i)}</li>`).join('')}</ul>
      <a class="btn ${p.featured ? 'btn-primary' : 'btn-ghost'} btn-block" href="#valuation" data-package="${esc(p.name)}">Ask about ${esc(p.name.toLowerCase())}</a>
    </li>`).join('')}</ul>
    <p class="muted small">Sample fees for this demo. A live site lists every fee in full on a fees page, as UK law requires.</p>
  </div>
</section>
<section class="band band-stone" aria-labelledby="cmp-h">
  <div class="wrap">
    <h2 id="cmp-h" class="section-title">Compliance we handle on managed homes</h2>
    <ul class="grid-4">${L.compliance.map((c) => `<li><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></li>`).join('')}</ul>
  </div>
</section>
<section class="band" id="valuation" aria-labelledby="val-h">
  <div class="wrap form-layout">
    <div class="form-intro">
      <h2 id="val-h">Request a free rental valuation</h2>
      <p>Tell us about the property. A local valuer calls within one working day to arrange a visit, then sends a written rent range and the package that fits.</p>
      <ul class="checks"><li>${icon('check', 'icon icon-sm')}No obligation to instruct us</li><li>${icon('check', 'icon icon-sm')}Rent range based on homes let nearby</li><li>${icon('check', 'icon icon-sm')}Advice on licensing and safety work</li></ul>
    </div>
    <div class="form-card">
      ${formShell(formId, def, { inner: renderFields(formId, def.fields), note: 'We use your details only to arrange the valuation.', successTitle: 'Valuation requested', successText: 'Thanks. A valuer will call you within one working day.', refPrefix: 'QW-V' })}
    </div>
  </div>
</section>`;
  return page({ path: 'landlords/', title: 'Letting and property management for landlords', description: `Let only, rent collection or fully managed lettings in ${brand.region}. Fixed percentage fees, compliance handled. Request a free rental valuation.`, body, depth: 1, scripts: ['forms.js'], current: 'landlords' });
}

function tenantsPage() {
  const root = '../';
  const T = data.tenants;
  const def = data.forms.maintenance;
  const formId = 'repair-form';
  const body = `<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Tenant support</span></nav>
    <h1>Tenant support</h1>
    <p class="lede">${esc(T.lede)}</p>
    <p class="row-actions"><a class="btn btn-primary" href="#repair">Report a repair</a><a class="btn btn-ghost" href="#faq">Questions and answers</a></p>
  </div>
</section>
<section class="band band-tight">
  <div class="wrap">
    <div class="emergency" role="note">
      ${icon('alert', 'icon icon-lg')}
      <div><p class="emergency-title">Emergency?</p><p>${esc(T.emergencyText)}</p></div>
      <a class="btn btn-primary" href="tel:${brand.emergencyPhoneHref}">${icon('phone', 'icon icon-sm')}${esc(brand.emergencyPhone)}</a>
    </div>
    <h2 class="section-title mt">How quickly we respond</h2>
    <ul class="times">${T.responseTimes.map((r) => `<li><p class="time-label">${esc(r.label)}</p><p class="time-time">${esc(r.time)}</p><p class="time-note">${esc(r.note)}</p></li>`).join('')}</ul>
  </div>
</section>
<section class="band band-stone" id="repair" aria-labelledby="repair-h">
  <div class="wrap form-layout">
    <div class="form-intro">
      <h2 id="repair-h">Report a repair</h2>
      <p>One problem per request works best. We confirm by email straight away and text you when a contractor is booked.</p>
      <p class="muted">Not one of our tenants? Contact your own landlord or agent.</p>
    </div>
    <div class="form-card">
      <div class="urgent-callout" id="emergency-callout" role="alert" hidden><p><strong>For an emergency, call us now on <a href="tel:${brand.emergencyPhoneHref}">${esc(brand.emergencyPhone)}</a>.</strong> You can still send this form with photos so the contractor has the details.</p></div>
      ${formShell(formId, def, { inner: renderFields(formId, def.fields), note: 'Photos are only shared with the contractor doing the job.', successTitle: 'Repair request sent', successText: "Thanks. We'll confirm the visit by text and email.", refPrefix: 'QW-R' })}
    </div>
  </div>
</section>
<section class="band" id="faq" aria-labelledby="faq-h">
  <div class="wrap narrow">
    <h2 id="faq-h" class="section-title">Questions tenants ask</h2>
    ${T.faq.map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
  </div>
</section>`;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: T.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  return page({ path: 'tenants/', title: 'Tenant support and repairs', description: `Report a repair with photos, see response times and get answers about rent, deposits and moving out. Support for ${brand.name} tenants.`, body, depth: 1, jsonLd: [faqLd], scripts: ['forms.js'], current: 'tenants' });
}

function notFound() {
  const body = `<section class="page-head page-404"><div class="wrap narrow"><h1>That page isn't here</h1><p class="lede">The home may have been let, or the link is mistyped. Start from the listings or the home page.</p><p class="row-actions"><a class="btn btn-primary" href="./properties/index.html">See homes to rent</a><a class="btn btn-ghost" href="./index.html">Home page</a></p></div></section>`;
  // GitHub Pages serves 404.html at any missing path, so relative links resolve against the site root via <base>.
  const basePath = new URL(site.baseUrl + '/').pathname;
  return page({ path: '404.html', title: 'Page not found', description: 'Page not found.', body, depth: 0, current: '404' }).replace('<head>', `<head>\n<base href="${basePath}">`);
}

// ---------- write ----------
async function write(rel, html) {
  const file = join(out, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

try { await rm(out, { recursive: true, force: true }); } catch { /* some network drives refuse fast deletes; files are overwritten below */ }
const pages = [
  ['index.html', homePage],
  ['properties/index.html', propertiesPage],
  ...data.properties.map((p) => [`properties/${p.slug}/index.html`, () => detailPage(p)]),
  ['apply/index.html', applyPage],
  ['landlords/index.html', landlordsPage],
  ['tenants/index.html', tenantsPage],
  ['404.html', notFound]
];
for (const [rel, fn] of pages) { resetIds(); await write(rel, fn()); }
const urls = ['', 'properties/', ...data.properties.map((p) => `properties/${p.slug}/`), 'apply/', 'landlords/', 'tenants/'];
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.baseUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
await mkdir(join(out, 'assets/fonts'), { recursive: true });
for (const f of ['styles.css', 'site.js', 'forms.js', 'listings.js', 'apply.js', 'favicon.svg']) await cp(join(here, 'src', f), join(out, 'assets', f));
await cp(join(here, 'src/fonts/archivo-var.woff2'), join(out, 'assets/fonts/archivo-var.woff2'));
console.log(`Built ${pages.length} pages into dist/`);
