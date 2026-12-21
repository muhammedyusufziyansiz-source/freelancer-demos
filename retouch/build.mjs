// Static site generator for the Rangrez Retouch Studio concept demo.
// All content and configuration live in content/site.json; before/after artwork is drawn by art.mjs.
// Usage: node build.mjs                                  -> writes ./dist in demo mode
//        ORDER_ENDPOINT=/api/order node build.mjs        (order form POSTs multipart to this URL; used by tests)
//        TIME_SCALE=240 node build.mjs                   (tracking demo runs 240x faster; used by tests)
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { art } from './art.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const data = JSON.parse(await readFile(join(here, 'content/site.json'), 'utf8'));
if (process.env.ORDER_ENDPOINT !== undefined) data.order.endpoint = process.env.ORDER_ENDPOINT;
if (process.env.TIME_SCALE !== undefined) data.tracking.timeScale = Number(process.env.TIME_SCALE) || 1;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const { brand, site } = data;
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');
const money = (paise) => new Intl.NumberFormat(site.locale, { style: 'currency', currency: site.currency, minimumFractionDigits: 2 }).format(paise / 100);
const fromPrice = (s) => Math.min(...s.packages.map((p) => p.price));
const serviceById = (id) => data.services.find((s) => s.id === id);

const icons = {
  check: '<path d="M6 16l6 6 14-14" />',
  arrow: '<path d="M6 16h20" /><path d="M19 9l7 7-7 7" />',
  upload: '<path d="M16 22V6" /><path d="M9 13l7-7 7 7" /><path d="M5 22v4h22v-4" />',
  pay: '<rect x="4" y="8" width="24" height="17" rx="2" /><path d="M4 13h24" /><path d="M9 20h5" />',
  track: '<circle cx="16" cy="16" r="11" /><path d="M16 9v7l5 3" />',
  download: '<path d="M16 5v16" /><path d="M9 14l7 7 7-7" /><path d="M5 22v4h22v-4" />',
  whatsapp: '<path d="M6 26l1.6-5A10.5 10.5 0 1 1 11 24.4z" /><path d="M12 12.5c0 4 3.5 7.5 7.5 7.5l1.5-2-3-1.5-1 1c-1.5-.5-3-2-3.5-3.5l1-1-1.5-3z" />',
  heart: '<path d="M16 26s-10-6-10-13a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 7-10 13-10 13z" />',
  comment: '<path d="M6 25l1.5-4.5A10 10 0 1 1 11 24z" />',
  send: '<path d="M27 5L14 18" /><path d="M27 5l-8 22-5-9-9-5z" />',
  save: '<path d="M8 4h16v24l-8-6-8 6z" />'
};
const stepIcons = ['upload', 'pay', 'track', 'download'];
const icon = (name, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${icons[name]}</svg>`;
const logoMark = '<span class="logo-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

// ---------- shell ----------
function page({ path, title, description, body, depth, jsonLd = [], scripts = [], current = '' }) {
  const root = depth === 0 ? './' : '../'.repeat(depth);
  const canonical = `${site.baseUrl}/${path}`;
  const homeHref = depth === 0 ? '' : `${root}index.html`;
  const nav = data.nav.map((n) => {
    const href = n.href.startsWith('#') ? `${homeHref}${n.href}` : `${root}${n.href}`;
    const isCurrent = !n.href.startsWith('#') && n.href.startsWith(current + '/');
    return `<a href="${href}"${isCurrent ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`;
  }).join('');
  const fullTitle = title ? `${title} | ${brand.name}` : `${brand.name} | ${brand.tagline}`;
  const ld = [business(), ...jsonLd].map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n');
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
<meta property="og:locale" content="${site.lang.replace('-', '_')}">
<meta name="theme-color" content="#F3F1EC">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/schibsted-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/styles.css">
${ld}
</head>
<body data-page="${current}">
<a class="skip" href="#main">Skip to content</a>
<div class="demo-bar" role="note">${esc(site.demoNotice)}</div>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="${root}index.html" aria-label="${esc(brand.name)} home">${logoMark}<span class="logo-word">${esc(brand.short)}</span><span class="logo-sub">Retouch</span></a>
    <nav class="main-nav" aria-label="Main">${nav}</nav>
    <div class="header-actions">
      <a class="link-track" href="${root}track/index.html"${current === 'track' ? ' aria-current="page"' : ''}>Track order</a>
      <a class="btn btn-accent btn-sm" href="${root}order/index.html" aria-label="Start an order"><span class="btn-long">Start an order</span><span class="btn-short">Order</span></a>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
${footer(root)}
${scripts.map((s) => `<script src="${root}assets/${s}" defer></script>`).join('\n')}
</body>
</html>
`;
}

function footer(root) {
  const services = data.services.map((s) => `<li><a href="${root}services/${s.slug}/index.html">${esc(s.name)}</a></li>`).join('');
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="footer-brand">${logoMark}${esc(brand.name)}</p>
      <p>${esc(brand.tagline)}. Based in ${esc(brand.city)}, working with clients across India.</p>
      <p><a href="mailto:${brand.email}">${esc(brand.email)}</a><br>WhatsApp <a href="https://wa.me/${brand.whatsappHref.replace('+', '')}">${esc(brand.whatsapp)}</a><br>${esc(brand.hours)}</p>
    </div>
    <nav aria-label="Services"><p class="footer-head">Services</p><ul>${services}</ul></nav>
    <nav aria-label="Orders"><p class="footer-head">Orders</p><ul>
      <li><a href="${root}order/index.html">Start an order</a></li>
      <li><a href="${root}track/index.html">Track an order</a></li>
      <li><a href="${root}index.html#pricing">Pricing</a></li>
      <li><a href="${root}social/index.html">Social media kit</a></li>
    </ul></nav>
  </div>
  <div class="wrap footer-note">${esc(site.demoNotice)}</div>
</footer>`;
}

function business() {
  const prices = data.services.flatMap((s) => s.packages.map((p) => p.price));
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: brand.name,
    url: site.baseUrl + '/',
    email: brand.email,
    telephone: brand.whatsappHref,
    priceRange: `${rupees(Math.min(...prices))}–${rupees(Math.max(...prices))} per image`,
    address: { '@type': 'PostalAddress', addressLocality: brand.city, addressCountry: 'IN' },
    areaServed: 'IN'
  };
}

// ---------- components ----------
let uidCounter = 0;
function slider(s, { size = '' } = {}) {
  const uid = `${s.art.slice(0, 2)}${++uidCounter}`;
  const a = art(s.art, uid, s.beforeAlt, s.afterAlt);
  return `<figure class="ba ${size}" data-ba>
  <div class="ba-frame" style="--pos:50%">
    <div class="ba-layer ba-after">${a.after}</div>
    <div class="ba-layer ba-before">${a.before}</div>
    <span class="ba-tag ba-tag-before" aria-hidden="true">Before</span>
    <span class="ba-tag ba-tag-after" aria-hidden="true">After</span>
    <div class="ba-handle" role="slider" tabindex="0" aria-label="Before and after comparison, ${esc(s.nav.toLowerCase())}. Arrow keys move the divider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-valuetext="50% before, 50% after" aria-orientation="horizontal">
      <span class="ba-knob" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg></span>
    </div>
  </div>
</figure>`;
}

const orderHref = (root, sid, pid) => {
  const q = new URLSearchParams();
  if (sid) q.set('service', sid);
  if (pid) q.set('package', pid);
  const qs = q.toString();
  return `${root}order/index.html${qs ? '?' + qs : ''}`;
};

function stepsBlock(root) {
  return `<section class="band" id="how" aria-labelledby="how-h">
  <div class="wrap">
    <div class="section-head"><p class="kicker">How it works</p><h2 id="how-h">Upload, pay, track, download</h2></div>
    <ol class="flow">${data.steps.map((s, i) => `<li>${icon(stepIcons[i], 'icon icon-lg')}<h3><span class="flow-n">${i + 1}</span>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
  </div>
</section>`;
}

function rateTable(s, root, { link = true } = {}) {
  return `<table class="rates">
    <caption class="sr-only">${esc(s.name)} prices per image</caption>
    <thead><tr><th scope="col">Package</th><th scope="col">Turnaround</th><th scope="col">Revisions</th><th scope="col" class="num">Per image</th></tr></thead>
    <tbody>${s.packages.map((p) => `<tr><th scope="row">${link ? `<a href="${orderHref(root, s.id, p.id)}">${esc(p.name)}</a>` : esc(p.name)}</th><td>${p.turnaroundHours} h</td><td>${p.revisions}</td><td class="num">${rupees(p.price)}</td></tr>`).join('')}</tbody>
  </table>`;
}

function pricingBlock(root) {
  return `<section class="band band-white" id="pricing" aria-labelledby="pricing-h">
  <div class="wrap">
    <div class="section-head"><p class="kicker">Pricing</p><h2 id="pricing-h">Per-image prices, three packages</h2><p class="section-lede">${esc(site.priceNote)} ${esc(site.gstLabel)} is added at checkout and shown before you pay.</p></div>
    <div class="rate-grid">${data.services.map((s) => `<div class="rate-card"><h3><a href="${root}services/${s.slug}/index.html">${esc(s.name)}</a></h3>${rateTable(s, root)}</div>`).join('')}</div>
    <div class="turnaround" aria-labelledby="ta-h">
      <h3 id="ta-h">${esc(data.turnaround.title)}</h3>
      <ul>${data.turnaround.items.map((t) => `<li><span class="ta-value">${esc(t.value)}</span><span class="ta-label">${esc(t.label)}</span></li>`).join('')}</ul>
      <p>${esc(data.turnaround.note)}</p>
    </div>
  </div>
</section>`;
}

const faqBlock = () => `<section class="band" id="faq" aria-labelledby="faq-h">
  <div class="wrap faq-wrap">
    <div class="section-head"><p class="kicker">FAQ</p><h2 id="faq-h">Before you order</h2></div>
    <div>${data.faq.map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
  </div>
</section>`;

const ctaBand = (root, text = 'Send your first photos today and get them back edited within three days.') => `<section class="band band-ink">
  <div class="wrap cta-inner">
    <p class="cta-text">${esc(text)}</p>
    <div class="row-actions"><a class="btn btn-accent btn-lg" href="${root}order/index.html">Start an order</a><a class="btn btn-ghost-light btn-lg" href="${root}track/index.html">Track an order</a></div>
  </div>
</section>`;

const faqLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: data.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
});

function sampleTicket(root) {
  const t = data.tracking.sample;
  const s = serviceById(t.service);
  const p = s.packages.find((x) => x.id === t.package);
  const sub = p.price * 100 * t.files.length;
  const gst = Math.round(sub * site.gstRate);
  const q = new URLSearchParams({ id: t.id, email: t.email }).toString();
  return `<aside class="ticket" aria-labelledby="ticket-h">
    <div class="ticket-top"><p class="ticket-id" id="ticket-h">Example order <span>${esc(t.id)}</span></p><span class="badge badge-ok">Ready</span></div>
    <p class="ticket-service">${esc(s.name)}<br><span>${esc(p.name)} · ${p.turnaroundHours} h · ${p.revisions} revisions</span></p>
    <dl class="ticket-lines">
      <div><dt>${t.files.length} images × ${rupees(p.price)}</dt><dd>${money(sub)}</dd></div>
      <div><dt>${esc(site.gstLabel)}</dt><dd>${money(gst)}</dd></div>
      <div class="is-total"><dt>Paid</dt><dd>${money(sub + gst)}</dd></div>
    </dl>
    <ol class="mini-track" aria-label="Order progress">${data.tracking.stages.map((st) => `<li class="is-done">${esc(st.label)}</li>`).join('')}</ol>
    <a class="btn btn-ink btn-block" href="${root}track/index.html?${q.replace(/&/g, '&amp;')}">Open this order ${icon('arrow', 'icon icon-sm')}</a>
  </aside>`;
}

// ---------- pages ----------
function homePage() {
  const root = './';
  const body = `<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="kicker">${esc(brand.name)}</p>
      <h1>${esc(data.hero.title)}</h1>
      <p class="lede">${esc(data.hero.lede)}</p>
      <div class="row-actions"><a class="btn btn-accent btn-lg" href="order/index.html">Start an order</a><a class="btn btn-ghost btn-lg" href="#services">See before and after</a></div>
      <ul class="points">${data.hero.points.map((p) => `<li>${icon('check', 'icon icon-sm')}${esc(p)}</li>`).join('')}</ul>
    </div>
    ${sampleTicket(root)}
  </div>
</section>
<section class="band" id="services" aria-labelledby="services-h">
  <div class="wrap">
    <div class="section-head"><p class="kicker">Services</p><h2 id="services-h">Three kinds of editing, one way to order</h2><p class="section-lede">Drag the divider, or focus it and use the arrow keys, to compare the original with the edit. Illustrations stand in for client photos in this demo.</p></div>
    <ul class="service-grid">${data.services.map((s) => `<li class="service-card">
      ${slider(s)}
      <div class="service-body">
        <h3><a href="services/${s.slug}/index.html">${esc(s.name)}</a></h3>
        <p>${esc(s.short)}</p>
        <p class="from">From <strong>${rupees(fromPrice(s))}</strong> per image</p>
        <div class="row-actions"><a class="btn btn-ink btn-sm" href="${orderHref(root, s.id)}">Order</a><a class="text-link" href="services/${s.slug}/index.html">Details and packages</a></div>
      </div>
    </li>`).join('')}</ul>
  </div>
</section>
${stepsBlock(root)}
${pricingBlock(root)}
${faqBlock()}
${ctaBand(root)}`;
  return page({ path: '', title: '', description: `Order portrait, product and real estate photo editing online. Upload, pay, track and download, from ${rupees(Math.min(...data.services.map(fromPrice)))} per image with 24 to 72 hour turnaround.`, body, depth: 0, jsonLd: [faqLd()], scripts: ['slider.js'], current: 'home' });
}

function servicePage(s) {
  const root = '../../';
  const others = data.services.filter((o) => o.id !== s.id);
  const body = `<section class="hero hero-sub">
  <div class="wrap hero-grid hero-grid-service">
    <div class="hero-copy">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><a href="${root}index.html#services">Services</a><span aria-hidden="true">/</span><span aria-current="page">${esc(s.nav)}</span></nav>
      <h1>${esc(s.name)}</h1>
      <p class="lede">${esc(s.intro)}</p>
      <div class="row-actions"><a class="btn btn-accent btn-lg" href="${orderHref(root, s.id)}">Order from ${rupees(fromPrice(s))} per image</a></div>
    </div>
    ${slider(s, { size: 'ba-lg' })}
  </div>
</section>
<section class="band band-white" aria-labelledby="pk-h">
  <div class="wrap">
    <div class="section-head"><p class="kicker">Packages</p><h2 id="pk-h">Choose how much editing each image gets</h2><p class="section-lede">${esc(site.priceNote)}</p></div>
    <ul class="packages">${s.packages.map((p, i) => `<li class="package${i === 1 ? ' is-popular' : ''}">
      ${i === 1 ? '<p class="badge">Most chosen</p>' : ''}
      <h3>${esc(p.name)}</h3>
      <p class="pk-price"><strong>${rupees(p.price)}</strong> per image</p>
      <p class="pk-meta">${p.turnaroundHours} hour turnaround · ${p.revisions} revision${p.revisions > 1 ? 's' : ''}</p>
      <ul class="checks">${p.features.map((f) => `<li>${icon('check', 'icon icon-sm')}${esc(f)}</li>`).join('')}</ul>
      <a class="btn ${i === 1 ? 'btn-accent' : 'btn-ink'} btn-block" href="${orderHref(root, s.id, p.id)}">Choose ${esc(p.name)}</a>
    </li>`).join('')}</ul>
  </div>
</section>
<section class="band" aria-labelledby="inc-h">
  <div class="wrap two-col">
    <div>
      <h2 id="inc-h">What the editing covers</h2>
      <ul class="checks checks-lg">${s.includes.map((i) => `<li>${icon('check', 'icon icon-sm')}${esc(i)}</li>`).join('')}</ul>
    </div>
    <div>
      <h2>Good for</h2>
      <ul class="plain">${s.goodFor.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
      <h2 class="mt">Other services</h2>
      <ul class="plain">${others.map((o) => `<li><a href="${root}services/${o.slug}/index.html">${esc(o.name)}</a> <span class="muted">from ${rupees(fromPrice(o))}</span></li>`).join('')}</ul>
    </div>
  </div>
</section>
${stepsBlock(root)}
${ctaBand(root, `Upload your ${s.nav.toLowerCase()} and get them back in 24 to 72 hours.`)}`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: s.name,
    description: s.seoDescription,
    provider: { '@type': 'ProfessionalService', name: brand.name },
    areaServed: 'IN',
    offers: s.packages.map((p) => ({ '@type': 'Offer', name: `${s.name}, ${p.name}`, price: p.price, priceCurrency: site.currency }))
  };
  return page({ path: `services/${s.slug}/`, title: s.seoTitle, description: s.seoDescription, body, depth: 2, jsonLd: [ld], scripts: ['slider.js'], current: 'service' });
}

function orderPage() {
  const root = '../';
  const o = data.order;
  const stepNames = ['Service', 'Photos', 'Details', 'Review and pay'];
  const serviceTiles = data.services.map((s) => `<label class="pick"><input type="radio" name="service" value="${s.id}"><span><strong>${esc(s.name)}</strong><small>From ${rupees(fromPrice(s))} per image</small></span></label>`).join('');
  const body = `<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Start an order</span></nav>
    <h1>Start an order</h1>
    <p class="lede">Four steps. You see the full price with GST before you pay.</p>
  </div>
</section>
<section class="band band-tight">
  <div class="wrap order-layout" id="order-layout">
    <div class="order-main">
      <ol class="stepper" id="stepper" aria-label="Order steps">${stepNames.map((n, i) => `<li><button type="button" data-goto="${i + 1}"${i === 0 ? ' aria-current="step"' : ' disabled'}><span class="stepper-n">${i + 1}</span><span class="stepper-label">${esc(n)}</span></button></li>`).join('')}</ol>
      <noscript><p class="notice">The order form needs JavaScript. You can also order on WhatsApp at ${esc(brand.whatsapp)}.</p></noscript>
      <form id="order-form" class="order-form" novalidate data-endpoint="${esc(o.endpoint)}">
        <div class="form-errors" id="form-errors" tabindex="-1" hidden>
          <p class="form-errors-title">Check these before continuing</p>
          <ul></ul>
        </div>

        <section class="step" data-step="1" aria-labelledby="s1-h">
          <h2 id="s1-h" tabindex="-1"><span class="step-of">Step 1 of 4</span>Choose a service and package</h2>
          <fieldset class="group">
            <legend>Service</legend>
            <div class="picks" data-field="service">${serviceTiles}</div>
            <p class="field-error" data-error-for="service"></p>
          </fieldset>
          <fieldset class="group">
            <legend>Package</legend>
            <div class="picks picks-3" id="package-options" data-field="package"><p class="muted">Choose a service to see its packages.</p></div>
            <p class="field-error" data-error-for="package"></p>
          </fieldset>
        </section>

        <section class="step" data-step="2" aria-labelledby="s2-h" hidden>
          <h2 id="s2-h" tabindex="-1"><span class="step-of">Step 2 of 4</span>Upload your photos</h2>
          <div class="field">
            <span class="label" id="photos-label">Photos <span class="hint">up to ${o.maxFiles} files, ${o.maxFileMB} MB each: JPG, PNG, WEBP, HEIC or TIFF</span></span>
            <div class="drop" id="drop">
              <input id="photos" name="photos" type="file" accept="${o.acceptMime.join(',')},${o.acceptExt.map((e) => '.' + e).join(',')}" multiple aria-labelledby="photos-label" aria-describedby="photos-help">
              <div class="drop-label" aria-hidden="true">${icon('upload', 'icon icon-lg')}<strong>Drop photos here</strong><span>or click to choose files</span></div>
              <p class="sr-only" id="photos-help">Choose one or more image files. Drag and drop also works.</p>
            </div>
            <p class="field-error" data-error-for="photos" role="alert"></p>
            <ul class="thumbs" id="thumbs" aria-label="Added photos"></ul>
            <p class="price-line" id="price-line" aria-live="polite"></p>
          </div>
          <div class="field">
            <label for="instructions">Instructions for the editor <span class="hint">optional, applies to the whole order</span></label>
            <textarea id="instructions" name="instructions" rows="4" maxlength="${o.instructionsMax}" placeholder="Background colour, crop size, a reference look, anything to keep or remove"></textarea>
            <p class="counter" id="instructions-count" aria-live="polite">0 / ${o.instructionsMax}</p>
          </div>
        </section>

        <section class="step" data-step="3" aria-labelledby="s3-h" hidden>
          <h2 id="s3-h" tabindex="-1"><span class="step-of">Step 3 of 4</span>Your details</h2>
          <div class="field"><label for="name">Full name</label><input id="name" name="name" autocomplete="name"><p class="field-error" data-error-for="name"></p></div>
          <div class="field-row">
            <div class="field"><label for="email">Email <span class="hint">for the receipt and delivery link</span></label><input id="email" name="email" type="email" autocomplete="email" inputmode="email"><p class="field-error" data-error-for="email"></p></div>
            <div class="field"><label for="phone">WhatsApp or mobile number</label><input id="phone" name="phone" type="tel" autocomplete="tel" placeholder="98765 43210"><p class="field-error" data-error-for="phone"></p></div>
          </div>
          <label class="check"><input type="checkbox" name="whatsappUpdates" id="whatsappUpdates" checked><span>Send order updates on WhatsApp as well as email</span></label>
        </section>

        <section class="step" data-step="4" aria-labelledby="s4-h" hidden>
          <h2 id="s4-h" tabindex="-1"><span class="step-of">Step 4 of 4</span>Review and pay</h2>
          <dl class="review" id="review"></dl>
          <table class="invoice" id="invoice">
            <caption class="sr-only">Price breakdown</caption>
            <thead><tr><th scope="col">Item</th><th scope="col" class="num">Amount</th></tr></thead>
            <tbody></tbody>
          </table>
          <label class="check"><input type="checkbox" name="rights" id="rights"><span>I own these photos or have permission to have them edited.</span></label>
          <p class="field-error" data-error-for="rights"></p>
          <div class="paybox">
            <p class="paybox-title">${icon('pay', 'icon')}Payment</p>
            <p>${esc(o.gatewayNote)}</p>
            <button class="btn btn-accent btn-lg btn-block" type="submit" id="pay-btn"><span class="btn-label">Pay</span></button>
            <p class="paybox-note">${esc(o.demoPayNote)}</p>
          </div>
        </section>

        <div class="step-nav" id="step-nav">
          <button class="btn btn-ghost" type="button" id="back-btn" hidden>Back</button>
          <button class="btn btn-ink" type="button" id="next-btn">Continue</button>
        </div>
        <div class="send-error" id="send-error" role="alert" tabindex="-1" hidden>
          <p><strong>Your order didn't go through, and nothing was charged.</strong> Check your connection and try again. Everything you entered is still here.</p>
          <p>You can also order on WhatsApp at <a href="https://wa.me/${brand.whatsappHref.replace('+', '')}">${esc(brand.whatsapp)}</a>.</p>
        </div>
      </form>
    </div>

    <aside class="summary" aria-labelledby="sum-h">
      <p class="summary-title" id="sum-h">Your order</p>
      <dl>
        <div><dt>Service</dt><dd data-sum="service">Not chosen yet</dd></div>
        <div><dt>Package</dt><dd data-sum="package">Not chosen yet</dd></div>
        <div><dt>Photos</dt><dd data-sum="count">None added</dd></div>
        <div><dt>Subtotal</dt><dd data-sum="subtotal">${money(0)}</dd></div>
        <div><dt>${esc(site.gstLabel)}</dt><dd data-sum="gst">${money(0)}</dd></div>
        <div class="is-total"><dt>Total</dt><dd data-sum="total">${money(0)}</dd></div>
      </dl>
      <p class="summary-help">Questions first? WhatsApp <a href="https://wa.me/${brand.whatsappHref.replace('+', '')}">${esc(brand.whatsapp)}</a>, ${esc(brand.hours)}.</p>
    </aside>

    <div class="success" id="success" tabindex="-1" hidden>
      <div class="success-mark">${icon('check', 'icon icon-xl')}</div>
      <h2>Order confirmed</h2>
      <p class="success-id">Order <strong id="order-id"></strong></p>
      <p>Total <strong id="order-total"></strong>. Updates go to <strong id="sent-email"></strong>.</p>
      <p class="demo-flag" id="demo-flag" hidden>Demo mode: no photos were uploaded and nothing was charged. This order is saved only in this browser so you can try tracking it.</p>
      <p class="demo-flag" id="pay-flag" hidden>Your order details were sent. No payment was taken: the payment gateway isn't connected in this concept.</p>
      <div class="row-actions center"><a class="btn btn-accent" id="track-link" href="${root}track/index.html">Track this order</a><button class="btn btn-ghost" type="button" id="another">Start another order</button></div>
    </div>
  </div>
</section>
<script type="application/json" id="rz-config">${json({
    locale: site.locale,
    currency: site.currency,
    gstRate: site.gstRate,
    gstLabel: site.gstLabel,
    order: { maxFiles: o.maxFiles, maxFileMB: o.maxFileMB, acceptMime: o.acceptMime, acceptExt: o.acceptExt, idPrefix: o.idPrefix },
    services: data.services.map((s) => ({ id: s.id, name: s.name, packages: s.packages }))
  })}</script>`;
  return page({ path: 'order/', title: 'Start a photo editing order', description: 'Choose a service and package, upload your photos, and pay online. See the full price with GST before you pay.', body, depth: 1, scripts: ['common.js', 'order.js'], current: 'order' });
}

function trackPage() {
  const root = '../';
  const t = data.tracking;
  const sample = t.sample;
  const afterArt = Object.fromEntries(data.services.map((s) => [s.id, art(s.art, 'dl', s.beforeAlt, s.afterAlt).after.replace(' role="img"', '')]));
  const body = `<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Track an order</span></nav>
    <h1>Track your order</h1>
    <p class="lede">Enter the order ID from your confirmation and the email you ordered with.</p>
  </div>
</section>
<section class="band band-tight">
  <div class="wrap track-layout">
    <form class="track-form" id="track-form" novalidate>
      <div class="field"><label for="order-id-input">Order ID</label><input id="order-id-input" name="orderId" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RZ-00000"><p class="field-error" data-error-for="orderId"></p></div>
      <div class="field"><label for="track-email">Email</label><input id="track-email" name="email" type="email" autocomplete="email" inputmode="email"><p class="field-error" data-error-for="email"></p></div>
      <button class="btn btn-ink btn-block" type="submit" id="track-btn">Show order status</button>
      <p class="lookup-error" id="lookup-error" role="alert" hidden></p>
    </form>
    <aside class="sample-card" aria-labelledby="sample-h">
      <p class="sample-title" id="sample-h">Try the sample order</p>
      <dl class="sample-dl"><div><dt>Order ID</dt><dd><code>${esc(sample.id)}</code></dd></div><div><dt>Email</dt><dd><code>${esc(sample.email)}</code></dd></div></dl>
      <button class="btn btn-ghost btn-block" type="button" id="use-sample">Use the sample order</button>
      <div id="recent" hidden>
        <p class="sample-title">Orders placed in this browser</p>
        <ul class="recent-list" id="recent-list"></ul>
      </div>
    </aside>
  </div>
  <div class="wrap">
    <section class="result" id="result" aria-labelledby="result-h" tabindex="-1" hidden>
      <div class="result-head">
        <div><h2 id="result-h"></h2><p class="result-meta" id="result-meta"></p></div>
        <span class="badge" id="result-badge"></span>
      </div>
      <ol class="timeline" id="timeline"></ol>
      <p class="status-line" id="status-line" aria-live="polite"></p>
      <div class="download" id="download" hidden>
        <ul class="finished" id="finished" aria-label="Finished photos"></ul>
        <button class="btn btn-accent btn-lg" type="button" id="dl-btn">${icon('download', 'icon')}<span id="dl-label">Download finished photos</span></button>
        <p class="dl-note" id="dl-note" aria-live="polite"></p>
      </div>
      <p class="demo-flag">${esc(t.demoNote)} Downloads contain sample edited images, not your uploads.</p>
    </section>
  </div>
</section>
<script type="application/json" id="rz-config">${json({
    locale: site.locale,
    currency: site.currency,
    gstRate: site.gstRate,
    tracking: { timeScale: t.timeScale, stages: t.stages, sample },
    brand: { name: brand.name, short: brand.short },
    services: data.services.map((s) => ({ id: s.id, name: s.name, packages: s.packages.map((p) => ({ id: p.id, name: p.name, price: p.price })) })),
    afterArt
  })}</script>`;
  return page({ path: 'track/', title: 'Track your order', description: 'Check the status of a photo editing order and download the finished photos when they are ready.', body, depth: 1, scripts: ['common.js', 'track.js'], current: 'track' });
}

function igCard(m, i) {
  const header = `<div class="ig-head"><span class="ig-avatar" aria-hidden="true">${logoMark}</span><span class="ig-handle">${esc(brand.handle)}</span><span class="ig-tag">${esc(m.likes)}</span></div>`;
  let media;
  if (m.kind === 'split') {
    const s = data.services.find((x) => x.art === m.art);
    const a = art(m.art, `ig${i}`, s.beforeAlt, s.afterAlt);
    media = `<div class="ig-media ig-split"><div class="ba-layer">${a.after}</div><div class="ba-layer ig-before">${a.before}</div><span class="ba-tag ba-tag-before">Before</span><span class="ba-tag ba-tag-after">After</span></div>`;
  } else {
    media = `<div class="ig-media ig-type"><span class="logo-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><p class="ig-headline">${esc(m.headline)}</p><p class="ig-sub">${esc(m.sub)}</p><p class="ig-url">Link in bio</p></div>`;
  }
  return `<li class="ig">
    ${header}
    ${media}
    <div class="ig-actions" aria-hidden="true">${icon('heart')}${icon('comment')}${icon('send')}<span class="ig-spacer"></span>${icon('save')}</div>
    <p class="ig-caption"><strong>${esc(brand.handle)}</strong> ${esc(m.caption)}</p>
    <p class="ig-tags">${esc(m.tags)}</p>
  </li>`;
}

function socialPage() {
  const root = '../';
  const s = data.social;
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const pillarLabel = Object.fromEntries(s.pillars.map((p) => [p.id, p.label]));
  const weeks = s.weeks.map((w, wi) => `<li class="cal-week">
    <h3 class="cal-theme"><span>Week ${wi + 1}</span>${esc(w.theme)}</h3>
    <ul class="cal-days">${days.map((d) => {
      const post = w.posts.find((p) => p.day === d);
      return post
        ? `<li class="cal-day has-post pillar-${post.pillar}"><span class="cal-d">${d}</span><span class="cal-format">${esc(post.format)}</span><span class="cal-title">${esc(post.title)}</span><span class="cal-pillar">${esc(pillarLabel[post.pillar])}</span></li>`
        : `<li class="cal-day is-empty"><span class="cal-d">${d}</span><span class="sr-only">No post</span></li>`;
    }).join('')}</ul>
  </li>`).join('');
  const total = s.weeks.reduce((n, w) => n + w.posts.length, 0);
  const body = `<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Social media kit</span></nav>
    <h1>${esc(s.title)}</h1>
    <p class="lede">${esc(s.lede)}</p>
  </div>
</section>
<section class="band band-tight" aria-labelledby="setup-h">
  <div class="wrap">
    <h2 id="setup-h">Set up before the first post</h2>
    <ul class="setup-grid">${s.setup.map((x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></li>`).join('')}</ul>
  </div>
</section>
<section class="band band-white" aria-labelledby="cal-h">
  <div class="wrap">
    <div class="section-head"><p class="kicker">Content calendar</p><h2 id="cal-h">Four weeks, ${total} posts</h2><p class="section-lede">Every post links to the order page with a tracked link. Content pillars:</p>
      <ul class="pillars">${s.pillars.map((p) => `<li class="pillar-${p.id}">${esc(p.label)}</li>`).join('')}</ul>
    </div>
    <ol class="cal">${weeks}</ol>
  </div>
</section>
<section class="band" aria-labelledby="posts-h">
  <div class="wrap">
    <div class="section-head"><p class="kicker">Post templates</p><h2 id="posts-h">Three of the twelve templates</h2><p class="section-lede">Square feed posts built from the brand's type and colours. Before/after posts use the client's real edits once available.</p></div>
    <ul class="ig-grid">${s.mockups.map(igCard).join('')}</ul>
  </div>
</section>
${ctaBand(root, 'Every post ends in the same place: the order page.')}`;
  return page({ path: 'social/', title: 'Social media launch kit', description: 'Concept social media launch kit for a photo editing studio: profile setup, a 4-week content calendar and post templates that lead to online orders.', body, depth: 1, current: 'social' });
}

function notFound() {
  const body = `<section class="page-head page-404"><div class="wrap"><h1>That page isn't here</h1><p class="lede">The link may be old or mistyped. Start from the home page, place an order or track one.</p><p class="row-actions"><a class="btn btn-ink" href="./index.html">Home</a> <a class="btn btn-accent" href="./order/index.html">Start an order</a> <a class="btn btn-ghost" href="./track/index.html">Track an order</a></p></div></section>`;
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
await write('order/index.html', orderPage());
await write('track/index.html', trackPage());
await write('social/index.html', socialPage());
await write('404.html', notFound());
const urls = ['', 'order/', 'track/', 'social/', ...data.services.map((s) => `services/${s.slug}/`)];
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.baseUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
await mkdir(join(out, 'assets/fonts'), { recursive: true });
for (const f of ['styles.css', 'common.js', 'slider.js', 'order.js', 'track.js', 'favicon.svg']) await cp(join(here, 'src', f), join(out, 'assets', f));
await cp(join(here, 'src/fonts/schibsted-var.woff2'), join(out, 'assets/fonts/schibsted-var.woff2'));
console.log(`Built ${urls.length + 1} pages into dist/${data.order.endpoint ? ` (order endpoint ${data.order.endpoint})` : ''}${data.tracking.timeScale !== 1 ? ` (time scale ${data.tracking.timeScale})` : ''}`);
