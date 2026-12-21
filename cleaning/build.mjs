// Static site generator for the Fennick Cleaning concept demo.
// All content lives in content/site.json; this file only turns it into HTML.
// Usage: node build.mjs            -> writes ./dist
//        QUOTE_ENDPOINT=/api/quote node build.mjs   (overrides form endpoint, used by tests)
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const data = JSON.parse(await readFile(join(here, 'content/site.json'), 'utf8'));
if (process.env.QUOTE_ENDPOINT !== undefined) data.quoteForm.endpoint = process.env.QUOTE_ENDPOINT;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { brand, site } = data;

const icons = {
  house: '<path d="M6 22V12l10-7 10 7v10" /><path d="M4 26h24" /><path d="M13 26v-7h6v7" />',
  building: '<path d="M7 27V6h12v21" /><path d="M19 13h6v14" /><path d="M4 27h24" /><path d="M11 10h4M11 14h4M11 18h4M11 22h4" />',
  box: '<path d="M5 11l11-5 11 5v11l-11 5-11-5z" /><path d="M5 11l11 5 11-5" /><path d="M16 16v11" />',
  street: '<path d="M4 25h24" /><path d="M8 25l3-18h10l3 18" /><path d="M16 9v3M16 15v3M16 21v2" />',
  phone: '<path d="M9 5h4l2 6-3 2a14 14 0 0 0 7 7l2-3 6 2v4a3 3 0 0 1-3 3A20 20 0 0 1 6 8a3 3 0 0 1 3-3z" />',
  check: '<path d="M6 16l6 6 14-14" />'
};
const icon = (name, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${icons[name]}</svg>`;

// Pages live in folders (page/index.html) so URLs stay clean on any static host.
function page({ path, title, description, body, depth, jsonLd = [], scripts = [], current = '' }) {
  const root = depth === 0 ? './' : '../'.repeat(depth);
  const canonical = `${site.baseUrl}/${path}`;
  const homeHref = depth === 0 ? '' : `${root}index.html`;
  const nav = data.nav.map((n) => `<a href="${homeHref}${n.href}">${esc(n.label)}</a>`).join('');
  const fullTitle = title ? `${title} | ${brand.name}` : `${brand.name} | ${brand.tagline}`;
  const ld = [localBusiness(), ...jsonLd].map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta name="theme-color" content="#F5C518">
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
    <a class="logo" href="${root}index.html" aria-label="${esc(brand.name)} home"><span class="logo-mark" aria-hidden="true"></span>${esc(brand.short)}<span class="logo-sub">Cleaning</span></a>
    <nav class="main-nav" aria-label="Main">${nav}</nav>
    <div class="header-actions">
      <a class="tel" href="tel:${brand.phoneHref}">${icon('phone', 'icon icon-sm')}<span>${esc(brand.phone)}</span></a>
      <a class="btn btn-red" href="${root}quote/index.html">Get a quote</a>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
${footer(root)}
<div class="mobile-cta" aria-label="Quick actions">
  <a class="btn btn-ink" href="tel:${brand.phoneHref}">Call</a>
  <a class="btn btn-red" href="${root}quote/index.html">Get a quote</a>
</div>
${scripts.map((s) => `<script src="${root}assets/${s}" defer></script>`).join('\n')}
</body>
</html>
`;
}

function footer(root) {
  const services = data.services.map((s) => `<li><a href="${root}services/${s.slug}/index.html">${esc(s.name)}</a></li>`).join('');
  const areas = data.areas.map((a) => `<li><a href="${root}areas/${a.slug}/index.html">${esc(a.name)}</a></li>`).join('');
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="footer-brand">${esc(brand.name)}</p>
      <p>${esc(brand.tagline)}.</p>
      <p><a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a><br><a href="mailto:${brand.email}">${esc(brand.email)}</a><br>${esc(brand.hours)}</p>
    </div>
    <nav aria-label="Services"><p class="footer-head">Services</p><ul>${services}</ul></nav>
    <nav aria-label="Areas"><p class="footer-head">Areas we clean</p><ul>${areas}</ul></nav>
  </div>
  <div class="wrap footer-note">${esc(site.demoNotice)}</div>
</footer>`;
}

function localBusiness() {
  return {
    '@context': 'https://schema.org',
    '@type': 'HouseCleaningService',
    name: brand.name,
    url: site.baseUrl + '/',
    telephone: brand.phoneHref,
    email: brand.email,
    areaServed: data.areas.map((a) => ({ '@type': 'City', name: `${a.name} ${brand.state} ${a.postcode}` })),
    address: { '@type': 'PostalAddress', addressRegion: brand.state, addressCountry: brand.country },
    openingHours: 'Mo-Sa 07:00-18:00'
  };
}

const quoteHref = (root, serviceId, areaSlug) => {
  const q = new URLSearchParams();
  if (serviceId) q.set('service', serviceId);
  if (areaSlug) q.set('area', areaSlug);
  const qs = q.toString();
  return `${root}quote/index.html${qs ? '?' + qs : ''}`;
};

function serviceList(root, areaSlug) {
  return `<ul class="service-list">${data.services
    .map(
      (s) => `<li class="service-row">
      ${icon(s.icon, 'icon icon-lg')}
      <div class="service-text"><h3><a href="${root}services/${s.slug}/index.html">${esc(s.name)}</a></h3><p>${esc(s.short)}</p></div>
      <a class="link-quote" href="${quoteHref(root, s.id, areaSlug)}" aria-label="Get a quote for ${esc(s.name.toLowerCase())}">Quote this</a>
    </li>`
    )
    .join('')}</ul>`;
}

function quoteStarter(root, areaSlug) {
  const opts = data.services
    .map((s, i) => `<label class="pick"><input type="radio" name="service" value="${s.id}"${i === 0 ? ' checked' : ''}><span>${icon(s.icon)}${esc(s.name)}</span></label>`)
    .join('');
  return `<form class="ticket" action="${root}quote/index.html" method="get">
    <p class="ticket-title" id="starter-title">What needs cleaning?</p>
    <fieldset class="picks" aria-labelledby="starter-title">${opts}</fieldset>
    ${areaSlug ? `<input type="hidden" name="area" value="${areaSlug}">` : ''}
    <button class="btn btn-red btn-block" type="submit">Continue to your quote</button>
    <p class="ticket-foot">Written quote within one business day. No obligation.</p>
  </form>`;
}

const processBlock = () => `<section class="band band-paper" id="process" aria-labelledby="process-h">
  <div class="wrap">
    <h2 id="process-h">How quotes work</h2>
    <ol class="steps">${data.process.map((p) => `<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('')}</ol>
  </div>
</section>`;

const faqBlock = () => `<section class="band band-paper" id="faq" aria-labelledby="faq-h">
  <div class="wrap narrow">
    <h2 id="faq-h">Questions people ask</h2>
    ${data.faq.map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
  </div>
</section>`;

const ctaBand = (root, label = 'Tell us about the job and get a fixed price by tomorrow.') => `<section class="band band-red">
  <div class="wrap cta-inner">
    <p class="cta-text">${esc(label)}</p>
    <a class="btn btn-yellow" href="${root}quote/index.html">Start your quote</a>
  </div>
</section>`;

const faqLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: data.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
});

// ---------- pages ----------
function homePage() {
  const root = './';
  const body = `<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <h1>Clean homes, offices and streets across Melbourne's south-east.</h1>
      <p class="lede">Send a few photos, get a fixed written price. Our insured, police-checked teams clean ${data.areas.map((a) => esc(a.name)).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p>
      <ul class="trust">${data.trust.map((t) => `<li>${icon('check', 'icon icon-sm')}${esc(t)}</li>`).join('')}</ul>
    </div>
    ${quoteStarter(root)}
  </div>
</section>
<section class="band band-butter" id="services" aria-labelledby="services-h">
  <div class="wrap">
    <h2 id="services-h">What we clean</h2>
    ${serviceList(root)}
  </div>
</section>
${processBlock()}
<section class="band band-yellow" id="areas" aria-labelledby="areas-h">
  <div class="wrap">
    <h2 id="areas-h">Areas we cover</h2>
    <ul class="area-grid">${data.areas
      .map((a) => `<li><a href="areas/${a.slug}/index.html"><span class="area-name">${esc(a.name)}</span><span class="area-pc">${a.postcode}</span><span class="area-near">Also ${a.nearby.slice(0, 3).map(esc).join(', ')}</span></a></li>`)
      .join('')}</ul>
    <p class="area-more">Outside these areas? <a href="quote/index.html">Request a quote</a> and choose "Other suburb"; we'll confirm whether we can reach you.</p>
  </div>
</section>
${faqBlock()}
${ctaBand(root)}`;
  return page({ path: '', title: '', description: `${brand.tagline}. Insured, police-checked cleaners. Send photos and get a fixed written quote within one business day.`, body, depth: 0, jsonLd: [faqLd()], current: 'home' });
}

function servicePage(s) {
  const root = '../../';
  const others = data.services.filter((o) => o.id !== s.id);
  const body = `<section class="hero hero-sub">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">${esc(s.name)}</span></nav>
      <h1>${esc(s.name)}</h1>
      <p class="lede">${esc(s.intro)}</p>
      <a class="btn btn-red" href="${quoteHref(root, s.id)}">Get a ${esc(s.name.toLowerCase())} quote</a>
    </div>
    <div class="hero-icon" aria-hidden="true">${icon(s.icon, 'icon icon-xl')}</div>
  </div>
</section>
<section class="band band-paper">
  <div class="wrap two-col">
    <div>
      <h2>What's included</h2>
      <ul class="checks">${s.includes.map((i) => `<li>${icon('check', 'icon icon-sm')}${esc(i)}</li>`).join('')}</ul>
    </div>
    <div>
      <h2>Good for</h2>
      <ul class="plain">${s.goodFor.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
      <h2 class="mt">Available in</h2>
      <ul class="chips">${data.areas.map((a) => `<li><a href="${root}areas/${a.slug}/index.html">${esc(a.name)}</a></li>`).join('')}</ul>
    </div>
  </div>
</section>
${processBlock()}
<section class="band band-butter">
  <div class="wrap">
    <h2>Other services</h2>
    <ul class="service-list compact">${others.map((o) => `<li class="service-row">${icon(o.icon, 'icon icon-lg')}<div class="service-text"><h3><a href="${root}services/${o.slug}/index.html">${esc(o.name)}</a></h3><p>${esc(o.short)}</p></div></li>`).join('')}</ul>
  </div>
</section>
${ctaBand(root, `Send photos of the space and get a fixed price for ${s.name.toLowerCase()}.`)}`;
  const ld = { '@context': 'https://schema.org', '@type': 'Service', name: s.name, description: s.seoDescription, provider: { '@type': 'HouseCleaningService', name: brand.name }, areaServed: data.areas.map((a) => a.name) };
  return page({ path: `services/${s.slug}/`, title: `${s.seoTitle} in ${brand.region}`, description: s.seoDescription, body, depth: 2, jsonLd: [ld], current: 'service' });
}

function areaPage(a) {
  const root = '../../';
  const body = `<section class="hero hero-sub">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><a href="${root}index.html#areas">Areas</a><span aria-hidden="true">/</span><span aria-current="page">${esc(a.name)}</span></nav>
      <h1>Cleaning in ${esc(a.name)} ${a.postcode}</h1>
      <p class="lede">${esc(a.note)} We also clean in ${a.nearby.map(esc).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p>
    </div>
    ${quoteStarter(root, a.slug)}
  </div>
</section>
<section class="band band-butter">
  <div class="wrap">
    <h2>Services in ${esc(a.name)}</h2>
    ${serviceList(root, a.slug)}
  </div>
</section>
${processBlock()}
<section class="band band-paper">
  <div class="wrap">
    <h2>Nearby areas</h2>
    <ul class="chips">${data.areas.filter((o) => o.slug !== a.slug).map((o) => `<li><a href="${root}areas/${o.slug}/index.html">${esc(o.name)}</a></li>`).join('')}</ul>
  </div>
</section>
${ctaBand(root, `Need a cleaner in ${a.name}? Send photos and get a fixed price.`)}`;
  return page({
    path: `areas/${a.slug}/`,
    title: `Cleaners in ${a.name} ${brand.state} ${a.postcode}`,
    description: `Home, office, end-of-lease and street cleaning in ${a.name} and nearby ${a.nearby.slice(0, 2).join(' and ')}. Insured cleaners, fixed written quotes.`,
    body,
    depth: 2,
    current: 'area'
  });
}

function quotePage() {
  const root = '../';
  const q = data.quoteForm;
  const serviceTiles = data.services
    .map((s) => `<label class="pick"><input type="radio" name="service" value="${s.id}" required><span>${icon(s.icon)}${esc(s.name)}</span></label>`)
    .join('');
  const areaOptions = data.areas.map((a) => `<option value="${a.slug}">${esc(a.name)} ${a.postcode}</option>`).join('');
  const opt = (arr) => arr.map((v) => `<option>${esc(v)}</option>`).join('');
  const body = `<section class="quote-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Get a quote</span></nav>
    <h1>Get a written quote</h1>
    <p class="lede">About two minutes. We reply with a fixed price within one business day.</p>
  </div>
</section>
<section class="band band-paper quote-band">
  <div class="wrap quote-layout">
    <form id="quote-form" class="quote-form" novalidate data-endpoint="${esc(q.endpoint)}" data-max-photos="${q.maxPhotos}" data-max-mb="${q.maxPhotoMB}">
      <div class="form-errors" id="form-errors" tabindex="-1" hidden>
        <p class="form-errors-title">Check these fields before sending</p>
        <ul></ul>
      </div>

      <fieldset class="group" id="group-service">
        <legend><span class="step-n">1</span>Service</legend>
        <div class="picks picks-wide" role="radiogroup" aria-label="Service type" data-field="service">${serviceTiles}</div>
        <p class="field-error" data-error-for="service"></p>
      </fieldset>

      <fieldset class="group">
        <legend><span class="step-n">2</span>The space</legend>
        <div class="field">
          <label for="propertyType">Property type</label>
          <select id="propertyType" name="propertyType" required><option value="">Choose a service first</option></select>
          <p class="field-error" data-error-for="propertyType"></p>
        </div>
        <div class="size-set" data-size="rooms">
          <div class="field-row">
            <div class="field"><label for="bedrooms">Bedrooms</label><input id="bedrooms" name="bedrooms" type="number" inputmode="numeric" min="0" max="12" value="2"><p class="field-error" data-error-for="bedrooms"></p></div>
            <div class="field"><label for="bathrooms">Bathrooms</label><input id="bathrooms" name="bathrooms" type="number" inputmode="numeric" min="0" max="8" value="1"><p class="field-error" data-error-for="bathrooms"></p></div>
          </div>
        </div>
        <div class="size-set" data-size="area" hidden>
          <div class="field"><label for="area">Floor area <span class="hint">m²</span></label><input id="area" name="area" type="number" inputmode="numeric" min="10" max="20000" placeholder="e.g. 250"><p class="field-error" data-error-for="area"></p></div>
        </div>
        <div class="size-set" data-size="length" hidden>
          <div class="field"><label for="siteArea">Area to clean <span class="hint">approx. m², or metres of footpath</span></label><input id="siteArea" name="siteArea" type="number" inputmode="numeric" min="1" max="100000" placeholder="e.g. 120"><p class="field-error" data-error-for="siteArea"></p></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="frequency">How often</label><select id="frequency" name="frequency">${opt(q.frequencies)}</select></div>
          <div class="field"><label for="duration">Expected duration</label><select id="duration" name="duration">${opt(q.durations)}</select></div>
        </div>
      </fieldset>

      <fieldset class="group">
        <legend><span class="step-n">3</span>When and where</legend>
        <div class="field-row">
          <div class="field"><label for="date">Preferred date</label><input id="date" name="date" type="date" required><p class="field-error" data-error-for="date"></p></div>
          <div class="field"><label for="timeWindow">Time window</label><select id="timeWindow" name="timeWindow">${opt(q.timeWindows)}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="suburb">Suburb</label><select id="suburb" name="suburb" required><option value="">Select a suburb</option>${areaOptions}<option value="other">Other suburb</option></select><p class="field-error" data-error-for="suburb"></p></div>
          <div class="field"><label for="postcode">Postcode</label><input id="postcode" name="postcode" inputmode="numeric" maxlength="4" autocomplete="postal-code" required><p class="field-error" data-error-for="postcode"></p></div>
        </div>
        <div class="field"><label for="address">Street address <span class="hint">optional, helps us plan travel</span></label><input id="address" name="address" autocomplete="street-address"></div>
      </fieldset>

      <fieldset class="group">
        <legend><span class="step-n">4</span>Photos and details</legend>
        <div class="field">
          <span class="label" id="photos-label">Photos <span class="hint">up to ${q.maxPhotos}, ${q.maxPhotoMB} MB each, JPG, PNG or HEIC</span></span>
          <div class="drop" id="drop">
            <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/heic,image/heif,image/webp" multiple aria-labelledby="photos-label" aria-describedby="photos-help">
            <label for="photos" class="drop-label"><strong>Add photos</strong><span id="photos-help">or drag them here. Wide shots of the main rooms or area work best.</span></label>
          </div>
          <ul class="thumbs" id="thumbs" aria-live="polite"></ul>
          <p class="field-error" data-error-for="photos"></p>
        </div>
        <div class="field"><label for="notes">Special requests <span class="hint">optional</span></label><textarea id="notes" name="notes" rows="4" maxlength="1000" placeholder="Pets, parking, access codes to share later, areas to skip, products to avoid"></textarea><p class="counter" id="notes-count" aria-live="polite">0 / 1000</p></div>
      </fieldset>

      <fieldset class="group">
        <legend><span class="step-n">5</span>Your details</legend>
        <div class="field"><label for="name">Full name</label><input id="name" name="name" autocomplete="name" required><p class="field-error" data-error-for="name"></p></div>
        <div class="field-row">
          <div class="field"><label for="phone">Mobile</label><input id="phone" name="phone" type="tel" autocomplete="tel" placeholder="04xx xxx xxx" required><p class="field-error" data-error-for="phone"></p></div>
          <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required><p class="field-error" data-error-for="email"></p></div>
        </div>
        <label class="check"><input type="checkbox" name="consent" id="consent" required><span>You can contact me about this quote by phone or email.</span></label>
        <p class="field-error" data-error-for="consent"></p>
      </fieldset>

      <div class="submit-row">
        <button class="btn btn-red btn-lg" type="submit" id="submit-btn"><span class="btn-label">Send quote request</span></button>
        <p class="submit-note">Photos are used only to prepare your quote.</p>
      </div>
      <div class="send-error" id="send-error" role="alert" hidden>
        <p><strong>Your request didn't send.</strong> Check your connection and send it again. Nothing you entered was lost.</p>
        <p>You can also call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>.</p>
      </div>
    </form>

    <aside class="summary" aria-label="Quote summary">
      <p class="summary-title">Your request</p>
      <dl id="summary-list">
        <div><dt>Service</dt><dd data-sum="service">Not chosen yet</dd></div>
        <div><dt>Space</dt><dd data-sum="space">Not set</dd></div>
        <div><dt>When</dt><dd data-sum="when">Not set</dd></div>
        <div><dt>Where</dt><dd data-sum="where">Not set</dd></div>
        <div><dt>Photos</dt><dd data-sum="photos">None added</dd></div>
      </dl>
      <p class="summary-help">Questions first? Call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>, ${esc(brand.hours)}.</p>
    </aside>

    <div class="success" id="success" tabindex="-1" hidden>
      <div class="success-mark">${icon('check', 'icon icon-xl')}</div>
      <h2>Quote request sent</h2>
      <p>Your reference is <strong id="ref"></strong>. We'll email a fixed price to <strong id="sent-email"></strong> within one business day.</p>
      <p class="demo-flag" id="demo-flag" hidden>Demo mode: this request was not sent anywhere. In a live site it goes to the business inbox.</p>
      <div class="success-actions"><a class="btn btn-ink" href="${root}index.html">Back to home</a><button class="btn btn-ghost" type="button" id="another">Request another quote</button></div>
    </div>
  </div>
</section>
<script type="application/json" id="quote-config">${JSON.stringify({
    services: data.services.map((s) => ({ id: s.id, name: s.name, sizeField: s.sizeField })),
    propertyTypes: q.propertyTypes,
    areas: data.areas.map((a) => ({ slug: a.slug, name: a.name, postcode: a.postcode }))
  }).replace(/</g, '\\u003c')}</script>`;
  return page({ path: 'quote/', title: 'Get a cleaning quote', description: `Request a fixed written cleaning quote with photos. ${brand.name} replies within one business day.`, body, depth: 1, scripts: ['quote.js'], current: 'quote' });
}

function notFound() {
  const body = `<section class="hero hero-sub"><div class="wrap narrow"><h1>That page isn't here</h1><p class="lede">The link may be old or mistyped. Start from the home page or go straight to a quote.</p><p class="row-actions"><a class="btn btn-ink" href="./index.html">Home</a> <a class="btn btn-red" href="./quote/index.html">Get a quote</a></p></div></section>`;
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
await write('index.html', homePage());
for (const s of data.services) await write(`services/${s.slug}/index.html`, servicePage(s));
for (const a of data.areas) await write(`areas/${a.slug}/index.html`, areaPage(a));
await write('quote/index.html', quotePage());
await write('404.html', notFound());
const urls = ['', 'quote/', ...data.services.map((s) => `services/${s.slug}/`), ...data.areas.map((a) => `areas/${a.slug}/`)];
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.baseUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
await mkdir(join(out, 'assets/fonts'), { recursive: true });
await cp(join(here, 'src/styles.css'), join(out, 'assets/styles.css'));
await cp(join(here, 'src/quote.js'), join(out, 'assets/quote.js'));
await cp(join(here, 'src/favicon.svg'), join(out, 'assets/favicon.svg'));
await cp(join(here, 'src/fonts/archivo-var.woff2'), join(out, 'assets/fonts/archivo-var.woff2'));
console.log(`Built ${urls.length + 1} pages into dist/`);
