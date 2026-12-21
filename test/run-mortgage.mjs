// End-to-end checks for the mortgage demo. Run: DEMO_DEPS=/path node run-mortgage.mjs
// Builds the site, serves it locally, drives it in headless Chromium and rebuilds demo mode at the end.
import { execFileSync } from 'node:child_process';
import { writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start, received } from './server.mjs';
import { launch } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '  -> ' + detail : ''}`); };
const build = (env = {}) => execFileSync('node', ['build.mjs'], { cwd: join(root, 'mortgage'), env: { ...process.env, ...env }, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

build();
const server = await start();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launch();

async function open(path, { width = 1366, errors, reducedMotion = false } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: width < 600 ? 844 : 900 });
  if (reducedMotion) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  page.on('pageerror', (e) => errors && errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors && errors.push(m.text()));
  await page.goto(base + path, { waitUntil: 'networkidle0' });
  return page;
}
function htmlFiles(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p));
    else if (f.endsWith('.html') && f !== '404.html') out.push(p);
  }
  return out;
}

// ---------- generic checks for every page ----------
const dist = join(root, 'mortgage', 'dist');
const pages = htmlFiles(dist);
ok('build: 7 pages (home, quote, 4 loan pages, 404)', pages.length === 6 && statSync(join(dist, '404.html')).isFile(), String(pages.length));
for (const file of pages) {
  const rel = relative(dist, file).replace(/\\/g, '/');
  const path = `/mortgage/${rel}`;
  for (const width of [1366, 390]) {
    const errors = [];
    const page = await open(path, { width, errors });
    const info = await page.evaluate(async () => {
      const links = Array.from(document.querySelectorAll('a[href]')).map((a) => a.href).filter((h) => h.startsWith(location.origin));
      const broken = [];
      for (const href of new Set(links)) {
        const u = new URL(href);
        if (u.pathname === location.pathname && u.hash) { if (u.hash.length > 1 && !document.getElementById(u.hash.slice(1))) broken.push(href); continue; }
        const r = await fetch(href);
        if (!r.ok) broken.push(href + ' ' + r.status);
        else if (u.hash.length > 1) { const t = await r.text(); if (!t.includes(`id="${u.hash.slice(1)}"`)) broken.push(href + ' (missing anchor)'); }
      }
      const unlabeled = Array.from(document.querySelectorAll('input:not([type=hidden]), select, textarea')).filter((el) => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')).map((el) => el.name || el.id);
      return {
        broken, unlabeled, h1: document.querySelectorAll('h1').length, overflow: document.documentElement.scrollWidth - window.innerWidth,
        title: document.title, desc: !!document.querySelector('meta[name=description]')?.content, canonical: !!document.querySelector('link[rel=canonical]')?.href,
        demo: !!document.querySelector('.demo-bar')?.textContent.includes('fictional')
      };
    });
    const tag = `${path} @${width}`;
    if (width === 1366) {
      ok(`${tag}: no broken internal links`, info.broken.length === 0, info.broken.join(', '));
      ok(`${tag}: every field has a label`, info.unlabeled.length === 0, info.unlabeled.join(', '));
      ok(`${tag}: one h1, title, description, canonical, demo notice`, info.h1 === 1 && info.title && info.desc && info.canonical && info.demo, JSON.stringify(info));
    }
    ok(`${tag}: no console errors`, errors.length === 0, errors.join(' | '));
    ok(`${tag}: no horizontal overflow`, info.overflow <= 0, `overflow ${info.overflow}px`);
    await page.close();
  }
}
{
  // narrowest supported width
  for (const p of ['/mortgage/', '/mortgage/quote/index.html', '/mortgage/loans/fha/index.html']) {
    const page = await open(p, { width: 360 });
    ok(`${p} @360: no horizontal overflow`, (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
    await page.close();
  }
}

// ---------- estimator ----------
{
  const page = await open('/mortgage/');
  const fmt = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  ok('math: $400,000 at 6.5% over 30 years = $2,528.27', (await page.evaluate(() => window.LarkmoorMath.monthlyPayment(400000, 6.5, 30).toFixed(2))) === '2528.27');
  ok('math: zero rate divides evenly ($360,000 / 360 = $1,000)', (await page.evaluate(() => window.LarkmoorMath.monthlyPayment(360000, 0, 30))) === 1000);
  const setRange = (id, v) => page.$eval(id, (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await setRange('#est-price', 500000); await setRange('#est-down', 20); await setRange('#est-rate', 6.5);
  await page.click('label.seg:nth-child(3)');
  const r1 = await page.evaluate(() => ({ m: document.getElementById('est-monthly').textContent, loan: document.getElementById('est-loan').textContent, href: document.getElementById('est-cta').getAttribute('href') }));
  ok('estimator UI: $500k price, 20% down, 6.5%, 30 yr shows $2,528.27 and $400,000 loan', r1.m === '$2,528.27' && r1.loan === '$400,000', JSON.stringify(r1));
  await page.click('label.seg:nth-child(1)');
  const expected15 = await page.evaluate(() => window.LarkmoorMath.monthlyPayment(400000, 6.5, 15));
  ok('estimator UI: switching to 15 years recalculates ($3,484.43)', (await page.$eval('#est-monthly', (e) => e.textContent)) === fmt(Math.round(expected15 * 100) / 100) && fmt(Math.round(expected15 * 100) / 100) === '$3,484.43');
  await page.focus('#est-rate');
  await page.keyboard.press('ArrowRight');
  ok('estimator: keyboard arrow moves the rate slider by one step (6.625%)', (await page.$eval('#est-rate-out', (e) => e.textContent)) === '6.625%');
  ok('estimator: slider has a readable value for screen readers', (await page.$eval('#est-price', (e) => e.getAttribute('aria-valuetext'))) === '$500,000');
  ok('estimator: CTA carries the numbers into the quote link', /price=500000&down=100000&term=15/.test(await page.$eval('#est-cta', (e) => e.getAttribute('href'))));
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#est-cta')]);
  ok('estimator → quote: purchase goal, price, down payment and 15-year preference prefilled', await page.evaluate(() => document.getElementById('goal-purchase').checked && document.getElementById('price').value === '500,000' && document.getElementById('downPayment').value === '100,000' && document.getElementById('loanPref').value === '15-year fixed'));
  await page.close();
}

// ---------- loan pages ----------
{
  const page = await open('/mortgage/loans/30-year-fixed/index.html');
  ok('loan page: 30-year sample payment for $400,000 at 6.500% is $2,528.27', (await page.$eval('[data-example-monthly]', (e) => e.textContent)).startsWith('$2,528.27'));
  ok('loan page: rates labelled as sample/illustrative', await page.evaluate(() => /Sample/.test(document.querySelector('.fact-card').textContent) && /not an offer/i.test(document.querySelector('.fact-note').textContent)));
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('.sub-hero .btn-primary')]);
  ok('loan page → quote: loan preference prefilled', await page.evaluate(() => document.getElementById('loanPref').value === '30-year fixed' && document.getElementById('goal-purchase').checked));
  await page.close();
  const refi = await open('/mortgage/loans/refinance/index.html');
  await Promise.all([refi.waitForNavigation({ waitUntil: 'networkidle0' }), refi.click('.sub-hero .btn-primary')]);
  ok('refinance page → quote: refinance goal selected', await refi.evaluate(() => document.getElementById('goal-refinance').checked));
  await refi.close();
}

// ---------- quote wizard (demo mode) ----------
const visibleStep = (page) => page.evaluate(() => Number(document.querySelector('.step:not([hidden])').dataset.step));
async function fillPurchase(page) {
  await page.click('label.card-opt:nth-child(1)');
  await page.select('#loanPref', '30-year fixed');
  await page.click('#next-btn');
  await page.select('#propertyType', 'Single-family home');
  await page.select('#propertyUse', 'Primary residence');
  await page.type('#zip', '94110');
  await page.type('#price', '500000');
  await page.click('#next-btn');
  await page.type('#downPayment', '100000');
  await page.click('label.pill:nth-child(1)');
  await page.type('#income', '145000');
  await page.select('#employment', 'Salaried employee');
  await page.select('#timeline', 'Within 3 months');
  await page.click('#firstTime');
  await page.click('#next-btn');
  await page.type('#firstName', 'Jordan');
  await page.type('#lastName', 'Ellis');
  await page.type('#email', 'jordan@example.com');
  await page.type('#phone', '4155550199');
  await page.click('#consent');
  await page.click('#next-btn');
}
{
  const page = await open('/mortgage/quote/index.html');
  ok('wizard: starts on step 1 of 5 with progress', (await visibleStep(page)) === 1 && (await page.$eval('#progress-count', (e) => e.textContent)) === 'Step 1 of 5: Goal');
  await page.click('#next-btn');
  ok('wizard: Continue without a goal is blocked with an error summary', (await visibleStep(page)) === 1 && (await page.evaluate(() => !document.getElementById('form-errors').hidden && document.activeElement.id === 'form-errors' && document.querySelector('[data-error-for=goal]').textContent.length > 0)));
  await page.click('label.card-opt:nth-child(1)');
  await page.click('#next-btn');
  ok('wizard: step 2 shown after a valid step 1, heading focused', (await visibleStep(page)) === 2 && (await page.evaluate(() => document.activeElement.id === 's2-h')));
  await page.click('#next-btn');
  const errs = await page.$$eval('#form-errors li', (l) => l.length);
  ok('wizard: empty step 2 lists 4 problems (type, use, ZIP, price)', errs === 4, `errors ${errs}`);
  await page.select('#propertyType', 'Condominium');
  await page.select('#propertyUse', 'Second home');
  await page.type('#zip', '9411');
  await page.type('#price', '450000');
  await page.click('#next-btn');
  ok('wizard: 4-digit ZIP rejected', (await visibleStep(page)) === 2 && (await page.$eval('[data-error-for=zip]', (e) => e.textContent)).includes('5-digit'));
  await page.type('#zip', '0');
  await page.click('#next-btn');
  ok('wizard: step 3 reached', (await visibleStep(page)) === 3);
  await page.type('#downPayment', '500000');
  await page.click('#next-btn');
  ok('wizard: down payment above price rejected', (await page.$eval('[data-error-for=downPayment]', (e) => e.textContent)).includes('less than'));
  await page.click('#back-btn');
  ok('wizard: Back returns to step 2 with values kept', (await visibleStep(page)) === 2 && (await page.evaluate(() => document.getElementById('zip').value === '94110' && document.getElementById('price').value === '450,000' && document.getElementById('propertyType').value === 'Condominium')));
  await page.click('#back-btn');
  await page.click('label.card-opt:nth-child(2)');
  await page.click('#next-btn');
  ok('wizard: refinance swaps price for home value and balance', await page.evaluate(() => document.getElementById('price').closest('[data-when]').hidden && !document.getElementById('homeValue').closest('[data-when]').hidden && document.getElementById('price').disabled));
  await page.click('#back-btn');
  await page.click('label.card-opt:nth-child(1)');
  await page.click('#next-btn');
  await page.click('#next-btn');
  ok('wizard: purchase restores the price field with its value', (await visibleStep(page)) === 3 && (await page.$eval('#price', (e) => e.value)) === '450,000');
  await page.$eval('#downPayment', (e) => { e.value = ''; });
  await page.type('#downPayment', '90000');
  ok('wizard: down payment shows its share of the price (20%)', (await page.$eval('#down-hint', (e) => e.textContent)).startsWith('20%'));
  ok('wizard: timeline options follow the goal', await page.evaluate(() => Array.from(document.getElementById('timeline').options).some((o) => o.value === 'Signed purchase contract')));
  await page.click('label.pill:nth-child(2)');
  await page.type('#income', '120000');
  await page.select('#employment', 'Self-employed');
  await page.select('#timeline', '3–6 months');
  await page.click('#next-btn');
  ok('wizard: step 4 reached', (await visibleStep(page)) === 4);
  await page.type('#firstName', 'Sam');
  await page.type('#lastName', 'Lee');
  await page.type('#email', 'sam@example');
  await page.type('#phone', '555');
  await page.click('#next-btn');
  ok('wizard: bad email, short phone and missing consent block step 4', (await visibleStep(page)) === 4 && (await page.$$eval('#form-errors li', (l) => l.length)) === 3);
  await page.type('#email', '.com');
  await page.$eval('#phone', (e) => { e.value = ''; });
  await page.type('#phone', '+1 415 555 0123');
  await page.click('#consent');
  await page.click('#next-btn');
  const review = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-sum]')).map((d) => [d.dataset.sum, d.textContent])));
  ok('wizard: review step summarises every answer correctly', (await visibleStep(page)) === 5
    && review.goal === 'Buy a home · Not sure yet'
    && review.property === 'Condominium, second home, ZIP 94110'
    && review.amounts === 'Price $450,000 · Down payment $90,000 (20%)'
    && review.finances === 'Credit 700–759 · $120,000/yr · Self-employed · 3–6 months'
    && review.contact === 'Sam Lee · sam@example.com · (415) 555-0123 · Any time', JSON.stringify(review));
  ok('wizard: side panel shows an illustrative payment for the $360,000 loan', await page.evaluate(() => !document.getElementById('side-estimate').hidden && document.getElementById('side-monthly').textContent === window.LarkmoorMath.monthlyPayment(360000, 6.5, 30).toLocaleString('en-US', { style: 'currency', currency: 'USD' })));
  await page.click('.review [data-goto="2"]');
  ok('wizard: Edit jumps back to the step', (await visibleStep(page)) === 2);
  await page.click('[data-step-tab="5"] button');
  ok('wizard: progress tab returns to review when earlier steps are valid', (await visibleStep(page)) === 5);
  await page.click('#submit-btn');
  ok('wizard: sending state disables the button', await page.evaluate(() => document.getElementById('submit-btn').disabled && document.getElementById('submit-btn').textContent.includes('Sending')));
  await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
  ok('wizard: demo submit shows success with LM- reference and demo flag', await page.evaluate(() => /^LM-[A-Z0-9]{4}\d{2}$/.test(document.getElementById('ref').textContent) && !document.getElementById('demo-flag').hidden && document.getElementById('sent-email').textContent === 'sam@example.com' && document.activeElement.id === 'success'));
  await page.click('#another');
  ok('wizard: "Start a new request" resets to an empty step 1', await page.evaluate(() => !document.querySelector('.step[data-step="1"]').hidden && !document.querySelector('input[name=goal]:checked') && document.getElementById('firstName').value === '' && document.getElementById('success').hidden));
  await page.close();
}
{
  // keyboard: Enter in a text field moves forward instead of submitting
  const page = await open('/mortgage/quote/index.html?goal=purchase');
  await page.click('#next-btn');
  await page.select('#propertyType', 'Townhouse'); await page.select('#propertyUse', 'Primary residence');
  await page.type('#zip', '60614'); await page.type('#price', '380000');
  await page.keyboard.press('Enter');
  ok('wizard: Enter in a field advances to the next step', (await visibleStep(page)) === 3);
  await page.close();
}

// ---------- quote wizard against a backend (success and failure) ----------
for (const [status, expectOk] of [[200, true], [500, false]]) {
  build({ QUOTE_ENDPOINT: `/api/quote?status=${status}` });
  const before = received.length;
  const page = await open('/mortgage/quote/index.html');
  await fillPurchase(page);
  await page.click('#submit-btn');
  if (expectOk) {
    await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
    const req = received[received.length - 1];
    ok('backend 200: success shown, demo flag hidden', await page.evaluate(() => document.getElementById('demo-flag').hidden));
    ok('backend 200: one multipart/form-data POST received', received.length === before + 1 && req.type.startsWith('multipart/form-data') && req.size > 500, JSON.stringify(req));
  } else {
    await page.waitForSelector('#send-error:not([hidden])', { timeout: 5000 });
    ok('backend 500: error shown on review, answers kept, button re-enabled', await page.evaluate(() => !document.querySelector('.step[data-step="5"]').hidden && document.getElementById('firstName').value === 'Jordan' && !document.getElementById('submit-btn').disabled && document.getElementById('success').hidden));
  }
  await page.close();
}
build();

// ---------- 3D hero ----------
{
  const page = await open('/mortgage/');
  await sleep(400);
  const s1 = await page.evaluate(() => ({ state: document.getElementById('stage').dataset.state, frames: document.getElementById('stage').frames }));
  if (s1.state === 'fallback') {
    ok('3D hero: no WebGL in this browser, SVG fallback visible', await page.evaluate(() => getComputedStyle(document.querySelector('.stage-fallback')).visibility === 'visible'));
  } else {
    await sleep(500);
    const f2 = await page.evaluate(() => document.getElementById('stage').frames);
    ok('3D hero: WebGL renders and animates while on screen', s1.state === 'animating' && f2 > s1.frames, JSON.stringify({ s1, f2 }));
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(400);
    const p1 = await page.evaluate(() => ({ state: document.getElementById('stage').dataset.state, frames: document.getElementById('stage').frames }));
    await sleep(500);
    const p2 = await page.evaluate(() => document.getElementById('stage').frames);
    ok('3D hero: animation pauses when scrolled offscreen', p1.state === 'paused' && p2 === p1.frames, JSON.stringify({ p1, p2 }));
    const px = await page.evaluate(() => { const c = document.getElementById('stage-canvas'); return c.width > 0 && c.height > 0; });
    ok('3D hero: canvas sized to its box', px);
  }
  ok('3D hero: canvas hidden from screen readers, fallback image has a text alternative', await page.evaluate(() => document.getElementById('stage-canvas').getAttribute('aria-hidden') === 'true' && !!document.querySelector('.house-svg[role=img][aria-label]')));
  await page.close();

  const errors = [];
  const rm = await open('/mortgage/', { reducedMotion: true, errors });
  await sleep(300);
  const a = await rm.evaluate(() => ({ state: document.getElementById('stage').dataset.state, frames: document.getElementById('stage').frames }));
  await sleep(600);
  const b = await rm.evaluate(() => document.getElementById('stage').frames);
  ok('reduced motion: still image (single WebGL frame or SVG), no animation loop', (a.state === 'still' || a.state === 'fallback') && b === a.frames && errors.length === 0, JSON.stringify({ a, b, errors }));
  ok('reduced motion: smooth scrolling off', (await rm.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)) === 'auto');
  await rm.close();

  const nogl = await browser.newPage();
  await nogl.setViewport({ width: 1366, height: 900 });
  const errs2 = [];
  nogl.on('pageerror', (e) => errs2.push(e.message));
  await nogl.evaluateOnNewDocument(() => { const orig = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : orig.call(this, t, ...r); }; });
  await nogl.goto(base + '/mortgage/', { waitUntil: 'networkidle0' });
  ok('no WebGL: SVG house fallback shown, no errors', await nogl.evaluate(() => document.getElementById('stage').dataset.state === 'fallback' && !document.getElementById('stage').classList.contains('has-webgl') && getComputedStyle(document.querySelector('.stage-fallback')).visibility === 'visible' && document.querySelectorAll('.house-svg polygon').length > 20) && errs2.length === 0, errs2.join(' | '));
  await nogl.close();
}

// ---------- SEO files, structured data, 404 ----------
{
  const page = await open('/mortgage/');
  const seo = await page.evaluate(async () => {
    const sm = await (await fetch('/mortgage/sitemap.xml')).text();
    const robots = await (await fetch('/mortgage/robots.txt')).text();
    const fav = (await fetch('/mortgage/assets/favicon.svg')).ok;
    const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent));
    const faq = ld.find((o) => o['@type'] === 'FAQPage');
    const external = Array.from(document.querySelectorAll('script[src], link[href], img[src]')).map((e) => e.src || e.href).filter((u) => u && !u.startsWith(location.origin) && !u.startsWith('https://muhammedyusufziyansiz-source.github.io'));
    return { urls: (sm.match(/<loc>/g) || []).length, robots: robots.includes('Sitemap:'), fav, types: ld.map((o) => o['@type']), faqCount: faq ? faq.mainEntity.length : 0, faqOnPage: document.querySelectorAll('details.faq').length, external };
  });
  ok('SEO: sitemap lists 6 pages, robots points to it, favicon served', seo.urls === 6 && seo.robots && seo.fav, JSON.stringify(seo));
  ok('SEO: FinancialService and FAQPage structured data, FAQ matches the page', seo.types.includes('FinancialService') && seo.types.includes('FAQPage') && seo.faqCount === seo.faqOnPage && seo.faqCount > 0, JSON.stringify(seo));
  ok('no external requests or CDN assets', seo.external.length === 0, seo.external.join(', '));
  ok('sample labels: testimonials and NMLS marked as sample', await page.evaluate(() => document.querySelectorAll('.quote .sample-tag').length === document.querySelectorAll('.quote').length && document.body.textContent.includes('NMLS #000000 (sample)')));
  await page.close();
  const nf = await open('/mortgage/no-such-page/');
  ok('404 page served for unknown URL with links home and to the quote', await nf.evaluate(() => document.querySelector('h1').textContent.includes("isn't here") && !!document.querySelector('a[href="./quote/index.html"]')));
  await nf.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'last-run-mortgage.json'), JSON.stringify({ at: new Date().toISOString(), passed: results.length - failed.length, total: results.length, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
