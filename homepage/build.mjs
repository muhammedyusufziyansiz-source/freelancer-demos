// Static generator for the homepage-refresh concept. Content: content/home.json.
// Usage: node build.mjs   (SIGNUP_ENDPOINT=/api/signup node build.mjs to point the trial form at a backend)
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const d = JSON.parse(await readFile(join(here, 'content/home.json'), 'utf8'));
if (process.env.SIGNUP_ENDPOINT !== undefined) d.signup.endpoint = process.env.SIGNUP_ENDPOINT;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const icons = {
  calendar: '<rect x="4" y="6" width="20" height="18" rx="3"/><path d="M4 11h20M10 3v5M18 3v5"/>',
  link: '<path d="M12 16l4-4"/><path d="M10 12l-2 2a3.5 3.5 0 0 0 5 5l2-2"/><path d="M18 16l2-2a3.5 3.5 0 0 0-5-5l-2 2"/>',
  phone: '<rect x="8" y="3" width="12" height="22" rx="3"/><path d="M13 21h2"/>',
  receipt: '<path d="M7 3h14v22l-3.5-2-3.5 2-3.5-2L7 25z"/><path d="M11 9h6M11 13h6M11 17h3"/>',
  bell: '<path d="M8 19V13a6 6 0 0 1 12 0v6l2 2H6z"/><path d="M12 24h4"/>',
  chart: '<path d="M5 24h18"/><path d="M8 20v-6M14 20V8M20 20v-9"/>',
  check: '<path d="M6 14l5 5 11-11"/>'
};
const icon = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 28 28" aria-hidden="true" focusable="false">${icons[n]}</svg>`;
const note = (target) => {
  const i = d.uxNotes.findIndex((n) => n.target === target);
  return i < 0 ? '' : `<button type="button" class="ux-pin" data-note="${i}" aria-label="UX note ${i + 1}: ${esc(d.uxNotes[i].title)}">${i + 1}</button>`;
};

const job = (j, extra = '') => `<li class="job"${extra}><span class="job-time">${esc(j.time)}</span><span class="job-title">${esc(j.title)}</span><span class="job-place">${esc(j.place)}</span></li>`;

const board = `<div class="board" id="board" data-ux="board">
  ${note('board')}
  <div class="board-head"><span class="board-date">${esc(d.board.date)}</span><span class="board-count" id="board-count" aria-live="polite">1 job waiting</span></div>
  <div class="unassigned" id="unassigned">
    <p class="unassigned-label">New booking</p>
    <div class="job job-new" id="new-job">
      <span class="job-time">${esc(d.board.unassigned.time)}</span><span class="job-title">${esc(d.board.unassigned.title)}</span><span class="job-place">${esc(d.board.unassigned.place)}, ${esc(d.board.unassigned.customer)}</span>
    </div>
    <div class="assign" role="group" aria-label="Assign this job">
      ${d.board.technicians.map((t) => `<button type="button" class="assign-btn" data-tech="${t.id}">Assign to ${esc(t.name)}</button>`).join('')}
    </div>
  </div>
  <div class="lanes">${d.board.technicians
    .map((t) => `<div class="lane" data-lane="${t.id}"><p class="lane-name"><span class="avatar" aria-hidden="true">${esc(t.name[0])}</span>${esc(t.name)}</p><ul class="lane-jobs">${t.jobs.map((j) => job(j)).join('')}${t.jobs.length ? '' : '<li class="lane-free">Free all day</li>'}</ul></div>`)
    .join('')}</div>
  <p class="board-toast" id="board-toast" role="status" aria-live="polite"></p>
  <button type="button" class="board-reset" id="board-reset" hidden>Reset demo</button>
</div>`;

const html = `<!doctype html>
<html lang="${d.site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.brand.name)}: ${esc(d.brand.tagline)}</title>
<meta name="description" content="${esc(d.hero.text)}">
<link rel="canonical" href="${d.site.baseUrl}/">
<meta property="og:title" content="${esc(d.brand.name)}: ${esc(d.brand.tagline)}">
<meta property="og:description" content="${esc(d.hero.title)}">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/onest-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="concept-bar" role="note"><span>${esc(d.site.demoNotice)}</span><button type="button" class="ux-toggle" id="ux-toggle" aria-pressed="false" aria-controls="ux-panel">Show UX notes</button></div>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="#main"><span class="logo-mark" aria-hidden="true"></span>${esc(d.brand.name)}</a>
    <nav class="nav" aria-label="Main">${d.nav.map((n) => `<a href="${n.href}">${esc(n.label)}</a>`).join('')}</nav>
    <a class="btn btn-primary btn-sm header-cta" href="#start">Start free trial</a>
  </div>
</header>
<main id="main">
<section class="hero" data-ux="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      ${note('hero')}
      <h1>${esc(d.hero.title)}</h1>
      <p class="lede">${esc(d.hero.text)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="${d.hero.primary.href}">${esc(d.hero.primary.label)}</a>
        <a class="btn btn-quiet" href="${d.hero.secondary.href}">${esc(d.hero.secondary.label)}</a>
      </div>
      <p class="hero-note">${icon('check', 'ico ico-sm')}${esc(d.hero.note)}</p>
    </div>
    ${board}
  </div>
</section>

<section class="section" id="outcomes" data-ux="outcomes" aria-labelledby="outcomes-h">
  <div class="wrap">
    ${note('outcomes')}
    <h2 id="outcomes-h">What changes for your team</h2>
    <div class="outcomes">${d.outcomes.map((o) => `<div class="outcome"><h3>${esc(o.title)}</h3><p>${esc(o.text)}</p></div>`).join('')}</div>
  </div>
</section>

<section class="section section-tint" id="how" data-ux="how" aria-labelledby="how-h">
  <div class="wrap">
    ${note('how')}
    <h2 id="how-h">Up and running in an afternoon</h2>
    <ol class="steps">${d.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="section" id="features" aria-labelledby="features-h">
  <div class="wrap">
    <h2 id="features-h">Everything a service team needs, nothing it doesn't</h2>
    <ul class="features">${d.features.map((f) => `<li>${icon(f.icon)}<div><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></div></li>`).join('')}</ul>
  </div>
</section>

<section class="section section-tint" id="pricing" data-ux="pricing" aria-labelledby="pricing-h">
  <div class="wrap">
    ${note('pricing')}
    <h2 id="pricing-h">Simple pricing, per technician</h2>
    <p class="section-lede">Prices exclude GST. Both plans start with the same free 14-day trial.</p>
    <div class="plans">${d.plans
      .map((p) => `<div class="plan${p.featured ? ' plan-featured' : ''}">
        ${p.featured ? '<p class="plan-flag">Recommended</p>' : ''}
        <h3>${esc(p.name)}</h3>
        <p class="plan-price"><span>${esc(p.price)}</span> ${esc(p.unit)}</p>
        <p class="plan-text">${esc(p.text)}</p>
        <ul>${p.items.map((i) => `<li>${icon('check', 'ico ico-sm')}${esc(i)}</li>`).join('')}</ul>
        <a class="btn ${p.featured ? 'btn-primary' : 'btn-outline'} btn-block" href="#start" data-plan="${esc(p.name)}">${esc(p.cta)}</a>
      </div>`)
      .join('')}</div>
  </div>
</section>

<section class="section" id="faq" aria-labelledby="faq-h">
  <div class="wrap narrow">
    <h2 id="faq-h">Common questions</h2>
    ${d.faq.map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
  </div>
</section>

<section class="section section-start" id="start" data-ux="start" aria-labelledby="start-h">
  <div class="wrap start-grid">
    <div>
      ${note('start')}
      <h2 id="start-h">Start your free trial</h2>
      <p>14 days, every feature, no card. We'll call once to help you set up, only if you want us to.</p>
    </div>
    <form id="signup" class="signup" novalidate data-endpoint="${esc(d.signup.endpoint)}">
      <input type="hidden" name="plan" id="plan" value="Growth">
      <div class="field"><label for="s-business">Business name</label><input id="s-business" name="business" autocomplete="organization" required><p class="err" data-err="business"></p></div>
      <div class="field"><label for="s-contact">Mobile number or email</label><input id="s-contact" name="contact" autocomplete="email" required placeholder="98xxx xxxxx or you@business.in"><p class="err" data-err="contact"></p></div>
      <div class="field"><label for="s-size">Team size</label><select id="s-size" name="teamSize" required><option value="">Choose one</option>${d.signup.teamSizes.map((t) => `<option>${esc(t)}</option>`).join('')}</select><p class="err" data-err="teamSize"></p></div>
      <p class="plan-chosen" id="plan-chosen">Plan: Growth, change any time during the trial.</p>
      <button class="btn btn-primary btn-block" type="submit" id="s-submit">Start free trial</button>
      <p class="form-msg" id="s-msg" role="status" aria-live="polite" tabindex="-1"></p>
    </form>
  </div>
</section>
</main>
<footer class="site-footer"><div class="wrap footer-inner"><p><strong>${esc(d.brand.name)}</strong>. ${esc(d.brand.tagline)}.</p><p>${esc(d.site.demoNotice)}</p></div></footer>

<aside class="ux-panel" id="ux-panel" aria-label="UX notes" hidden>
  <div class="ux-panel-head"><p class="ux-panel-title">Why this layout</p><button type="button" class="ux-close" id="ux-close" aria-label="Hide UX notes">Close</button></div>
  <ol class="ux-list">${d.uxNotes.map((n, i) => `<li id="ux-note-${i}"><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p><a href="#${n.target === 'board' ? 'board' : n.target === 'hero' ? 'main' : n.target}" data-jump="${n.target}">Show on page</a></li>`).join('')}</ol>
</aside>
<script type="application/json" id="board-data">${JSON.stringify(d.board).replace(/</g, '\\u003c')}</script>
<script src="assets/home.js" defer></script>
</body>
</html>
`;

try { await rm(out, { recursive: true, force: true }); } catch { /* some network drives refuse fast deletes; files are overwritten below */ }
await mkdir(join(out, 'assets/fonts'), { recursive: true });
await writeFile(join(out, 'index.html'), html);
for (const f of ['styles.css', 'home.js', 'favicon.svg']) await cp(join(here, 'src', f), join(out, 'assets', f));
await cp(join(here, 'src/fonts/onest-var.woff2'), join(out, 'assets/fonts/onest-var.woff2'));
console.log('Built index.html into dist/');
