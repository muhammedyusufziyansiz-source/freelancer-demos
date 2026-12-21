// Static site generator for the Larkmoor Home Loans concept demo.
// All content lives in content/site.json; this file only turns it into HTML.
// Usage: node build.mjs            -> writes ./dist
//        QUOTE_ENDPOINT=/api/quote node build.mjs   (overrides the quote endpoint, used by tests)
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { houseFaces, svgFallback, triangles } from './src/house-model.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const data = JSON.parse(await readFile(join(here, 'content/site.json'), 'utf8'));
if (process.env.QUOTE_ENDPOINT !== undefined) data.quoteForm.endpoint = process.env.QUOTE_ENDPOINT;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { brand, site } = data;
const usd = (n, cents = false) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
// Standard amortization formula, same as src/estimator.js.
const monthly = (P, annualRate, years) => {
  const n = years * 12, r = annualRate / 100 / 12;
  return r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
};
const rateStr = (r) => `${r.toFixed(3)}%`;

const logoMark = '<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M5 15 16 6l11 9" /><path d="M9 13v13h14V13" /><rect x="14" y="18" width="4" height="8" /></svg>';
const arrow = '<svg class="arrow" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4 10h11M11 5l5 5-5 5" /></svg>';

function organization() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FinancialService',
    name: brand.name,
    url: site.baseUrl + '/',
    telephone: brand.phoneHref,
    email: brand.email,
    description: `${brand.tagline}. Concept demo for a fictional lender.`,
    areaServed: { '@type': 'Country', name: 'United States' }
  };
}

// Pages live in folders (page/index.html) so URLs stay clean on any static host.
function page({ path, title, description, body, depth, jsonLd = [], scripts = [], current = '', head = '' }) {
  const root = depth === 0 ? './' : '../'.repeat(depth);
  const canonical = `${site.baseUrl}/${path}`;
  const homeHref = `${root}index.html`;
  const nav = data.nav.map((n) => `<a href="${current === 'home' ? '' : homeHref}${n.href}">${esc(n.label)}</a>`).join('');
  const fullTitle = title ? `${title} | ${brand.name}` : `${brand.name} | ${brand.tagline}`;
  const ld = [organization(), ...jsonLd].map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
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
<meta name="theme-color" content="#14231E">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/archivo-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/styles.css">
${head}${ld}
</head>
<body data-page="${current}">
<a class="skip" href="#main">Skip to content</a>
<div class="demo-bar" role="note">${esc(site.demoNotice)}</div>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="${homeHref}" aria-label="${esc(brand.name)} home">${logoMark}<span class="logo-word">${esc(brand.short)}</span><span class="logo-sub">Home Loans</span></a>
    <nav class="main-nav" aria-label="Main">${nav}</nav>
    <div class="header-actions">
      <a class="tel" href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>
      ${current === 'quote' ? '' : `<a class="btn btn-primary btn-sm" href="${root}quote/index.html">Get my quote</a>`}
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
  const loans = data.loans.map((l) => `<li><a href="${root}loans/${l.slug}/index.html">${esc(l.name)}</a></li>`).join('');
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="footer-brand">${logoMark}${esc(brand.name)}</p>
      <p>${esc(brand.tagline)}.</p>
      <p><a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a><br><a href="mailto:${brand.email}">${esc(brand.email)}</a><br>${esc(brand.hours)}</p>
    </div>
    <nav aria-label="Loan options"><p class="footer-head">Loan options</p><ul>${loans}</ul></nav>
    <nav aria-label="Get started"><p class="footer-head">Get started</p><ul>
      <li><a href="${root}quote/index.html">Request a quote</a></li>
      <li><a href="${root}quote/index.html?goal=refinance">Refinance quote</a></li>
      <li><a href="${root}index.html#estimate">Payment estimator</a></li>
      <li><a href="${root}index.html#faq">Questions</a></li>
    </ul></nav>
  </div>
  <div class="wrap footer-legal">
    <p>${esc(brand.name)} · ${esc(brand.nmls)} · Equal Housing Opportunity (sample disclosure). ${esc(site.rateNote)} Payment estimates show principal and interest only.</p>
    <p class="footer-demo">${esc(site.demoNotice)}</p>
  </div>
</footer>`;
}

const sampleTag = '<span class="sample-tag">Sample</span>';

const faqLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: data.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
});

const ctaBand = (root, text = 'Four short screens. Written quotes within one business day.', href = 'quote/index.html') => `<section class="band band-ink cta-band" aria-label="Request a quote">
  <div class="wrap cta-inner">
    <p class="cta-text">${esc(text)}</p>
    <a class="btn btn-primary btn-lg" href="${root}${href}">Get my quote ${arrow}</a>
  </div>
</section>`;

// ---------- home ----------
function homePage() {
  const root = './';
  const h = data.hero;
  const e = data.estimator;
  const geo = triangles(houseFaces());
  const loanRows = data.loans
    .map((l) => `<li class="loan-row">
      <div class="loan-main">
        <h3><a href="loans/${l.slug}/index.html">${esc(l.name)}</a></h3>
        <p>${esc(l.short)}</p>
      </div>
      <dl class="loan-meta">
        <div><dt>Sample rate</dt><dd>${rateStr(l.sampleRate)}</dd></div>
        <div><dt>Sample APR</dt><dd>${esc(l.sampleApr)}</dd></div>
        <div><dt>${l.id === 'refinance' ? 'Cash-out' : 'Min. down'}</dt><dd>${esc(l.minDown)}</dd></div>
      </dl>
      <a class="loan-go" href="loans/${l.slug}/index.html" aria-label="${esc(l.name)} details">${arrow}</a>
    </li>`)
    .join('');
  const termRadios = e.terms
    .map((t) => `<label class="seg"><input type="radio" name="term" value="${t}"${t === e.term ? ' checked' : ''}><span>${t} yr</span></label>`)
    .join('');
  const range = (id, label, cfg, unit) => `<div class="slider">
      <div class="slider-head"><label for="${id}">${label}</label><output for="${id}" id="${id}-out" class="slider-val"></output></div>
      <input type="range" id="${id}" name="${id}" min="${cfg.min}" max="${cfg.max}" step="${cfg.step}" value="${cfg.value}" data-unit="${unit}">
    </div>`;
  const body = `<section class="hero" aria-labelledby="hero-h">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="eyebrow">${esc(h.eyebrow)}</p>
      <h1 id="hero-h">${esc(h.title)}</h1>
      <p class="lede">${esc(h.lede)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="quote/index.html">Get my quote ${arrow}</a>
        <a class="btn btn-quiet btn-lg" href="#estimate">Estimate a payment</a>
      </div>
      <ul class="hero-facts">${h.facts.map((f) => `<li><strong>${esc(f.value)}</strong><span>${esc(f.label)}</span></li>`).join('')}</ul>
    </div>
    <div class="hero-visual">
      <div class="stage" id="stage" data-state="fallback">
        <div class="stage-fallback">${svgFallback(houseFaces())}</div>
        <canvas class="stage-canvas" id="stage-canvas" aria-hidden="true"></canvas>
      </div>
      <div class="rate-card">
        <p class="rate-card-top"><span>${esc(h.rateCard.loan)}</span>${sampleTag}</p>
        <p class="rate-card-rate">${esc(h.rateCard.rate)}</p>
        <p class="rate-card-apr">${esc(h.rateCard.apr)} · illustrative, not an offer</p>
      </div>
    </div>
  </div>
  <script type="application/json" id="house-geo">${JSON.stringify(geo)}</script>
</section>

<section class="band" id="how" aria-labelledby="how-h">
  <div class="wrap">
    <div class="section-head">
      <h2 id="how-h">How a quote works</h2>
      <p>No account, no Social Security number, no hard credit check to start.</p>
    </div>
    <ol class="steps">${data.steps.map((s, i) => `<li><span class="step-num">0${i + 1}</span><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
    <p class="after-steps"><a class="btn btn-ink" href="quote/index.html">Start my request ${arrow}</a><span>About four minutes.</span></p>
  </div>
</section>

<section class="band band-stone" id="loans" aria-labelledby="loans-h">
  <div class="wrap">
    <div class="section-head">
      <h2 id="loans-h">Loan options</h2>
      <p>${esc(site.rateNote)}</p>
    </div>
    <ul class="loan-list">${loanRows}</ul>
  </div>
</section>

<section class="band" id="estimate" aria-labelledby="est-h">
  <div class="wrap est-grid">
    <div class="est-intro">
      <h2 id="est-h">Estimate your monthly payment</h2>
      <p>Move the sliders to see principal and interest for a fixed-rate loan. The rate is a sample you control, not a quote.</p>
      <p class="est-formula">Calculated with the standard amortization formula: <span class="nowrap">M = P · r(1+r)<sup>n</sup> / ((1+r)<sup>n</sup> − 1)</span>.</p>
    </div>
    <form class="est" id="est" aria-label="Payment estimator" onsubmit="return false">
      <div class="est-controls">
        ${range('est-price', 'Home price', e.price, 'usd')}
        ${range('est-down', 'Down payment', e.downPct, 'pct')}
        <fieldset class="seg-group"><legend>Loan term</legend><div class="segs">${termRadios}</div></fieldset>
        ${range('est-rate', 'Sample interest rate', e.rate, 'rate')}
      </div>
      <div class="est-result">
        <p class="est-label" id="est-monthly-label">Estimated monthly payment</p>
        <p class="est-monthly" aria-live="polite" aria-labelledby="est-monthly-label"><span id="est-monthly">${usd(monthly(e.price.value * (1 - e.downPct.value / 100), e.rate.value, e.term), true)}</span><span class="per">/mo</span></p>
        <p class="est-sub">Principal and interest only. Taxes, insurance and any mortgage insurance are added in your quote.</p>
        <div class="split" aria-hidden="true"><span class="split-p" id="split-p"></span><span class="split-i" id="split-i"></span></div>
        <dl class="est-figs">
          <div><dt><span class="key key-p"></span>Loan amount</dt><dd id="est-loan"></dd></div>
          <div><dt><span class="key key-i"></span>Total interest</dt><dd id="est-interest"></dd></div>
          <div><dt>Total of payments</dt><dd id="est-total"></dd></div>
        </dl>
        <a class="btn btn-primary btn-block" id="est-cta" href="quote/index.html?goal=purchase">Quote with these numbers ${arrow}</a>
      </div>
    </form>
  </div>
</section>

<section class="band band-ink" id="trust" aria-labelledby="trust-h">
  <div class="wrap">
    <div class="section-head">
      <h2 id="trust-h">What you can count on</h2>
      <p>${esc(brand.nmls)}. Licensing details would be listed here on a live site.</p>
    </div>
    <ul class="trust-grid">${data.trust.map((t) => `<li><h3>${esc(t.title)}</h3><p>${esc(t.text)}</p></li>`).join('')}</ul>
    <div class="quotes">${data.testimonials.map((t) => `<figure class="quote"><blockquote><p>${esc(t.quote)}</p></blockquote><figcaption>${esc(t.who)} <span class="sample-tag sample-tag-dark">Sample testimonial, fictional customer</span></figcaption></figure>`).join('')}</div>
  </div>
</section>

<section class="band" id="faq" aria-labelledby="faq-h">
  <div class="wrap faq-grid">
    <h2 id="faq-h">Questions</h2>
    <div>${data.faq.map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
  </div>
</section>
${ctaBand(root)}`;
  return page({ path: '', title: '', description: `${brand.tagline}. Request purchase or refinance quotes in four minutes, estimate your payment, and compare written quotes from a licensed loan officer.`, body, depth: 0, jsonLd: [faqLd()], scripts: ['estimator.js', 'hero3d.js'], current: 'home' });
}

// ---------- loan pages ----------
function loanPage(l) {
  const root = '../../';
  const P = data.examples.loanAmount;
  const m = monthly(P, l.sampleRate, l.termYears);
  const others = data.loans.filter((o) => o.id !== l.id);
  const goal = l.id === 'refinance' ? 'refinance' : 'purchase';
  const quoteHref = `quote/index.html?goal=${goal}&amp;loan=${l.slug}`;
  const body = `<section class="sub-hero">
  <div class="wrap sub-grid">
    <div>
      <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><a href="${root}index.html#loans">Loan options</a><span aria-hidden="true">/</span><span aria-current="page">${esc(l.name)}</span></nav>
      <h1>${esc(l.name)}</h1>
      <p class="lede">${esc(l.intro)}</p>
      <a class="btn btn-primary btn-lg" href="${root}${quoteHref}">Get ${/^FHA/.test(l.name) ? 'an' : 'a'} ${esc(l.name.replace(' loan', ''))} quote ${arrow}</a>
    </div>
    <aside class="fact-card" aria-label="${esc(l.name)} sample figures">
      <p class="fact-card-head">At a glance ${sampleTag}</p>
      <dl>
        <div><dt>Sample rate</dt><dd>${rateStr(l.sampleRate)}</dd></div>
        <div><dt>Sample APR</dt><dd>${esc(l.sampleApr)}</dd></div>
        <div><dt>Term</dt><dd>${l.termYears} years</dd></div>
        <div><dt>${l.id === 'refinance' ? 'Cash-out needs' : 'Minimum down'}</dt><dd>${esc(l.minDown)}</dd></div>
      </dl>
      <p class="fact-note">${esc(site.rateNote)}</p>
    </aside>
  </div>
</section>
<section class="band">
  <div class="wrap two-col">
    <div>
      <h2>Who it suits</h2>
      <ul class="ticks">${l.suits.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </div>
    <div>
      <h2>Worth knowing</h2>
      <ul class="dashes">${l.considerations.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </div>
  </div>
</section>
<section class="band band-stone">
  <div class="wrap example">
    <div>
      <h2>A sample payment</h2>
      <p>A ${usd(P)} loan at the ${rateStr(l.sampleRate)} sample rate over ${l.termYears} years.</p>
      <a class="text-link" href="${root}index.html#estimate">Try your own numbers ${arrow}</a>
    </div>
    <dl class="example-figs">
      <div class="big"><dt>Principal and interest</dt><dd data-example-monthly>${usd(m, true)}<span>/mo</span></dd></div>
      <div><dt>Total interest</dt><dd>${usd(m * l.termYears * 12 - P)}</dd></div>
      <div><dt>Payments</dt><dd>${l.termYears * 12}</dd></div>
    </dl>
  </div>
</section>
<section class="band">
  <div class="wrap">
    <h2>Other options</h2>
    <ul class="other-loans">${others.map((o) => `<li><a href="${root}loans/${o.slug}/index.html"><strong>${esc(o.name)}</strong><span>${esc(o.short)}</span>${arrow}</a></li>`).join('')}</ul>
  </div>
</section>
${ctaBand(root, `Get a written ${l.name.replace(' loan', '')} quote within one business day.`, quoteHref)}`;
  const ld = { '@context': 'https://schema.org', '@type': 'LoanOrCredit', name: l.name, description: l.seoDescription, loanTerm: { '@type': 'QuantitativeValue', value: l.termYears, unitCode: 'ANN' }, provider: { '@type': 'FinancialService', name: brand.name } };
  return page({ path: `loans/${l.slug}/`, title: l.seoTitle, description: l.seoDescription, body, depth: 2, jsonLd: [ld], current: 'loan' });
}

// ---------- quote wizard ----------
function quotePage() {
  const root = '../';
  const q = data.quoteForm;
  const opt = (arr, placeholder) => (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') + arr.map((v) => `<option>${esc(v)}</option>`).join('');
  const err = (name) => `<p class="field-error" data-error-for="${name}"></p>`;
  const money = (id, label, hint = '') => `<div class="field"><label for="${id}">${label}${hint ? ` <span class="hint">${hint}</span>` : ''}</label><div class="money"><span aria-hidden="true">$</span><input id="${id}" name="${id}" inputmode="numeric" autocomplete="off" data-money></div>${err(id)}</div>`;
  const stepNames = ['Goal', 'Property', 'Finances', 'Contact', 'Review'];
  const body = `<section class="quote-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Get my quote</span></nav>
    <h1>Request your mortgage quote</h1>
    <p class="lede">Five short steps, about four minutes. No credit check and no Social Security number.</p>
  </div>
</section>
<section class="band quote-band">
  <div class="wrap quote-layout">
    <div class="wizard" id="wizard">
      <div class="progress" aria-label="Progress">
        <p class="progress-count" id="progress-count" aria-live="polite">Step 1 of 5: Goal</p>
        <div class="progress-bar" aria-hidden="true"><span id="progress-fill"></span></div>
        <ol class="progress-steps">${stepNames.map((n, i) => `<li data-step-tab="${i + 1}"${i === 0 ? ' aria-current="step"' : ''}><button type="button" data-goto="${i + 1}"${i === 0 ? '' : ' disabled'}><span class="ps-n">${i + 1}</span><span class="ps-l">${n}</span></button></li>`).join('')}</ol>
      </div>

      <form id="quote-form" class="quote-form" novalidate data-endpoint="${esc(q.endpoint)}">
        <div class="form-errors" id="form-errors" tabindex="-1" hidden>
          <p class="form-errors-title">Check these before you continue</p>
          <ul></ul>
        </div>

        <section class="step" data-step="1" aria-labelledby="s1-h">
          <h2 id="s1-h" tabindex="-1">What would you like to do?</h2>
          <fieldset class="cards" aria-labelledby="s1-h" data-field="goal">
            ${q.goals.map((g) => `<label class="card-opt"><input type="radio" name="goal" id="goal-${g.value}" value="${g.value}"><span class="card-opt-body"><strong>${esc(g.label)}</strong><span>${esc(g.text)}</span></span></label>`).join('')}
          </fieldset>
          ${err('goal')}
          <div class="field"><label for="loanPref">Loan type you're considering</label><select id="loanPref" name="loanPref">${opt(q.loanPrefs)}</select></div>
        </section>

        <section class="step" data-step="2" aria-labelledby="s2-h" hidden>
          <h2 id="s2-h" tabindex="-1">About the property</h2>
          <div class="field-row">
            <div class="field"><label for="propertyType">Property type</label><select id="propertyType" name="propertyType">${opt(q.propertyTypes, 'Select a type')}</select>${err('propertyType')}</div>
            <div class="field"><label for="propertyUse">How you'll use it</label><select id="propertyUse" name="propertyUse">${opt(q.uses, 'Select a use')}</select>${err('propertyUse')}</div>
          </div>
          <div class="field field-short"><label for="zip">Property ZIP code <span class="hint">or the area you're buying in</span></label><input id="zip" name="zip" inputmode="numeric" maxlength="5" autocomplete="postal-code">${err('zip')}</div>
          <div data-when="purchase">${money('price', 'Purchase price', 'an estimate is fine')}</div>
          <div data-when="refinance" hidden>
            <div class="field-row">${money('homeValue', 'Estimated home value')}${money('balance', 'Current loan balance')}</div>
          </div>
        </section>

        <section class="step" data-step="3" aria-labelledby="s3-h" hidden>
          <h2 id="s3-h" tabindex="-1">Your finances</h2>
          <div data-when="purchase">${money('downPayment', 'Down payment', '')}<p class="calc-hint" id="down-hint" aria-live="polite"></p></div>
          <fieldset class="bands" data-field="creditBand">
            <legend>Credit score band <span class="hint">your best guess</span></legend>
            <div class="band-opts">${q.creditBands.map((b, i) => `<label class="pill"><input type="radio" name="creditBand" id="credit-${i + 1}" value="${esc(b)}"><span>${esc(b)}</span></label>`).join('')}</div>
          </fieldset>
          ${err('creditBand')}
          <div class="field-row">
            ${money('income', 'Annual household income', 'before tax')}
            <div class="field"><label for="employment">Employment</label><select id="employment" name="employment">${opt(q.employment, 'Select one')}</select>${err('employment')}</div>
          </div>
          <div class="field"><label for="timeline">Timeline</label><select id="timeline" name="timeline"></select>${err('timeline')}</div>
          <div data-when="purchase"><label class="check"><input type="checkbox" id="firstTime" name="firstTime" value="yes"><span>I'm a first-time home buyer</span></label></div>
        </section>

        <section class="step" data-step="4" aria-labelledby="s4-h" hidden>
          <h2 id="s4-h" tabindex="-1">Where should we send your quotes?</h2>
          <div class="field-row">
            <div class="field"><label for="firstName">First name</label><input id="firstName" name="firstName" autocomplete="given-name">${err('firstName')}</div>
            <div class="field"><label for="lastName">Last name</label><input id="lastName" name="lastName" autocomplete="family-name">${err('lastName')}</div>
          </div>
          <div class="field-row">
            <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email">${err('email')}</div>
            <div class="field"><label for="phone">Phone</label><input id="phone" name="phone" type="tel" autocomplete="tel" placeholder="(415) 555-0199">${err('phone')}</div>
          </div>
          <div class="field field-short"><label for="contactTime">Best time to call</label><select id="contactTime" name="contactTime">${opt(q.contactTimes)}</select></div>
          <label class="check"><input type="checkbox" id="consent" name="consent" value="yes"><span>${esc(brand.short)} may contact me about this quote by phone, text or email. Consent isn't a condition of any loan.</span></label>
          ${err('consent')}
        </section>

        <section class="step" data-step="5" aria-labelledby="s5-h" hidden>
          <h2 id="s5-h" tabindex="-1">Check your request</h2>
          <dl class="review" id="review">
            <div><dt>Goal</dt><dd data-sum="goal"></dd><button type="button" class="edit" data-goto="1">Edit<span class="vh"> goal</span></button></div>
            <div><dt>Property</dt><dd data-sum="property"></dd><button type="button" class="edit" data-goto="2">Edit<span class="vh"> property</span></button></div>
            <div><dt>Amounts</dt><dd data-sum="amounts"></dd><button type="button" class="edit" data-goto="2">Edit<span class="vh"> amounts</span></button></div>
            <div><dt>Finances</dt><dd data-sum="finances"></dd><button type="button" class="edit" data-goto="3">Edit<span class="vh"> finances</span></button></div>
            <div><dt>Contact</dt><dd data-sum="contact"></dd><button type="button" class="edit" data-goto="4">Edit<span class="vh"> contact details</span></button></div>
          </dl>
          <p class="review-note">Sending this doesn't commit you to anything or check your credit.</p>
          <div class="send-error" id="send-error" role="alert" tabindex="-1" hidden>
            <p><strong>Your request didn't send.</strong> Check your connection and try again. Everything you entered is still here.</p>
            <p>You can also call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>.</p>
          </div>
        </section>

        <div class="wizard-nav">
          <button type="button" class="btn btn-ghost" id="back-btn" hidden>Back</button>
          <button type="button" class="btn btn-ink" id="next-btn">Continue ${arrow}</button>
          <button type="submit" class="btn btn-primary" id="submit-btn" hidden><span class="btn-label">Send my quote request</span></button>
        </div>
      </form>

      <div class="success" id="success" tabindex="-1" hidden>
        <p class="success-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M7 16.5l6 6L25 10" /></svg></p>
        <h2>Request received</h2>
        <p>Your reference is <strong id="ref"></strong>. A loan officer will email written quotes to <strong id="sent-email"></strong> within one business day.</p>
        <p class="demo-flag" id="demo-flag" hidden>Demo mode: nothing was sent. On a live site this request goes to the lender's quote inbox.</p>
        <div class="success-actions"><a class="btn btn-ink" href="${root}index.html">Back to home</a><button class="btn btn-ghost" type="button" id="another">Start a new request</button></div>
      </div>
    </div>

    <aside class="side" aria-label="About your request">
      <div class="side-card" id="side-estimate" hidden>
        <p class="side-head">Illustrative payment ${sampleTag}</p>
        <p class="side-figure"><span id="side-monthly"></span><span class="per">/mo</span></p>
        <p class="side-note" id="side-basis"></p>
      </div>
      <div class="side-card">
        <p class="side-head">What happens next</p>
        <ol class="side-steps"><li>A licensed loan officer reviews your answers.</li><li>You get written quotes by email within one business day.</li><li>Nothing goes further unless you choose a loan.</li></ol>
        <p class="side-note">Questions first? Call <a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a>, ${esc(brand.hours)}.</p>
      </div>
    </aside>
  </div>
</section>
<script type="application/json" id="quote-config">${JSON.stringify({
    timelines: q.timelines,
    goals: q.goals.map((g) => ({ value: g.value, label: g.label })),
    loans: data.loans.map((l) => ({ slug: l.slug, name: l.name, rate: l.sampleRate, years: l.termYears }))
  }).replace(/</g, '\\u003c')}</script>`;
  return page({ path: 'quote/', title: 'Request a mortgage quote', description: `Request purchase or refinance quotes from ${brand.name} in five short steps. No credit check to start; written quotes within one business day.`, body, depth: 1, scripts: ['estimator.js', 'quote.js'], current: 'quote' });
}

function notFound() {
  const body = `<section class="sub-hero"><div class="wrap narrow"><h1>That page isn't here</h1><p class="lede">The link may be old or mistyped. Start from the home page or go straight to a quote.</p><p class="row-actions"><a class="btn btn-ink" href="./index.html">Home</a> <a class="btn btn-primary" href="./quote/index.html">Get my quote</a></p></div></section>`;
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
for (const l of data.loans) await write(`loans/${l.slug}/index.html`, loanPage(l));
await write('quote/index.html', quotePage());
await write('404.html', notFound());
const urls = ['', 'quote/', ...data.loans.map((l) => `loans/${l.slug}/`)];
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.baseUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
await mkdir(join(out, 'assets/fonts'), { recursive: true });
for (const f of ['styles.css', 'estimator.js', 'hero3d.js', 'quote.js', 'favicon.svg']) await cp(join(here, 'src', f), join(out, 'assets', f));
await cp(join(here, 'src/fonts/archivo-var.woff2'), join(out, 'assets/fonts/archivo-var.woff2'));
console.log(`Built ${urls.length + 1} pages into dist/`);
