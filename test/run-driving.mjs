// End-to-end checks for the driving school demo. Run: DEMO_DEPS=/path node run-driving.mjs
// Builds the site, serves it locally, drives it in headless Chromium and rebuilds demo mode at the end.
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start, received } from './server.mjs';
import { launch } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '  -> ' + detail : ''}`); };
const build = (env = {}) => execFileSync('node', ['build.mjs'], { cwd: join(root, 'driving'), env: { ...process.env, START_ENDPOINT: '', CONTACT_ENDPOINT: '', ...env }, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const content = JSON.parse(readFileSync(join(root, 'driving/content/site.json'), 'utf8'));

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
  // The site scrolls smoothly (e.g. when the error summary takes focus). Let any scroll settle
  // before each click, so a click is never aimed at a target that is still moving.
  const click = page.click.bind(page);
  page.click = async (sel, opts) => {
    await page.evaluate(() => new Promise((done) => { let y = scrollY, still = 0; const tick = () => { if (scrollY === y) still++; else { still = 0; y = scrollY; } if (still > 2) done(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
    return click(sel, opts);
  };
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
const visible = (page, sel) => page.$eval(sel, (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length) && getComputedStyle(e).visibility !== 'hidden');
const lastEvent = (page) => page.evaluate(() => window.dataLayer[window.dataLayer.length - 1] || null);
// Stop link navigation (tel:, next page) after analytics has seen the click, so the dataLayer can be read.
const holdLinks = (page) => page.evaluate(() => window.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }));

// ---------- generic checks for every page ----------
const dist = join(root, 'driving', 'dist');
const pages = htmlFiles(dist);
ok('build: 13 pages (home, 3 landing, packages, start, contact, 6 areas) plus 404', pages.length === 13 && statSync(join(dist, '404.html')).isFile(), String(pages.length));
for (const file of pages) {
  const rel = relative(dist, file).replace(/\\/g, '/');
  const path = `/driving/${rel}`;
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
      const ids = Array.from(document.querySelectorAll('[id]')).map((e) => e.id);
      const dupIds = ids.filter((id, i) => ids.indexOf(id) !== i);
      const unnamedLinks = Array.from(document.querySelectorAll('a[href], button')).filter((a) => !(a.textContent.trim() || a.getAttribute('aria-label'))).length;
      return {
        broken, unlabeled, dupIds, unnamedLinks, h1: document.querySelectorAll('h1').length, overflow: document.documentElement.scrollWidth - window.innerWidth,
        title: document.title, desc: !!document.querySelector('meta[name=description]')?.content, canonical: !!document.querySelector('link[rel=canonical]')?.href,
        og: !!document.querySelector('meta[property="og:title"]'), demo: !!document.querySelector('.demo-bar')?.textContent.includes('fictional')
      };
    });
    const tag = `${path} @${width}`;
    if (width === 1366) {
      ok(`${tag}: no broken internal links`, info.broken.length === 0, info.broken.join(', '));
      ok(`${tag}: every field labelled, no duplicate ids, no unnamed links/buttons`, info.unlabeled.length === 0 && info.dupIds.length === 0 && info.unnamedLinks === 0, JSON.stringify({ u: info.unlabeled, d: info.dupIds, n: info.unnamedLinks }));
      ok(`${tag}: one h1, title, description, canonical, og, demo notice`, info.h1 === 1 && info.title && info.desc && info.canonical && info.og && info.demo, JSON.stringify(info));
    }
    ok(`${tag}: no console errors`, errors.length === 0, errors.join(' | '));
    ok(`${tag}: no horizontal overflow`, info.overflow <= 0, `overflow ${info.overflow}px`);
    await page.close();
  }
}
for (const p of ['/driving/', '/driving/packages/index.html', '/driving/start/index.html?package=teen-starter', '/driving/areas/yorba-linda/index.html', '/driving/contact/index.html']) {
  const page = await open(p, { width: 360 });
  ok(`${p} @360: no horizontal overflow`, (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  await page.close();
}

// ---------- mobile: sticky Call now / Start today, menu ----------
{
  const page = await open('/driving/', { width: 390 });
  const bar = await page.evaluate(() => { const b = document.querySelector('.mobile-cta'); const s = getComputedStyle(b); return { pos: s.position, display: s.display, call: !!b.querySelector('a[href^="tel:"]'), start: !!b.querySelector('a[href*="start/"]') }; });
  ok('mobile: sticky bar with Call now and Start today is fixed at the bottom', bar.pos === 'fixed' && bar.display !== 'none' && bar.call && bar.start, JSON.stringify(bar));
  ok('mobile: nav hidden behind a Menu button', !(await visible(page, '#site-nav')) && (await visible(page, '.menu-btn')));
  await page.click('.menu-btn');
  ok('mobile: Menu opens the nav and sets aria-expanded', (await visible(page, '#site-nav')) && (await page.$eval('.menu-btn', (b) => b.getAttribute('aria-expanded'))) === 'true');
  await page.keyboard.press('Escape');
  ok('mobile: Escape closes the menu', !(await visible(page, '#site-nav')));
  await page.close();
  const st = await open('/driving/start/index.html', { width: 390 });
  ok('mobile: sticky bar hidden on the sign-up page', (await st.$eval('.mobile-cta', (b) => getComputedStyle(b).display)) === 'none');
  await st.close();
  const desk = await open('/driving/');
  ok('desktop: sticky bar hidden, Call and Start today in the header', (await desk.$eval('.mobile-cta', (b) => getComputedStyle(b).display)) === 'none' && (await visible(desk, '.header-actions .btn-go')) && (await visible(desk, '.header-actions .tel-num')));
  await desk.close();
}

// ---------- package toggle ----------
{
  const page = await open('/driving/');
  const shown = () => page.evaluate(() => Array.from(document.querySelectorAll('#packages [data-audience-panel]')).filter((p) => getComputedStyle(p).display !== 'none').map((p) => p.dataset.audiencePanel));
  ok('home packages: teen shown by default, 3 cards', JSON.stringify(await shown()) === '["teen"]' && (await page.$$eval('#packages [data-audience-panel=teen] .pkg', (l) => l.length)) === 3);
  await page.click('#packages [data-audience-btn=adult]');
  ok('home packages: Adults 18+ switches the cards and pressed state', JSON.stringify(await shown()) === '["adult"]' && (await page.$eval('#packages [data-audience-btn=adult]', (b) => b.getAttribute('aria-pressed'))) === 'true' && (await page.$eval('#packages [data-audience-btn=teen]', (b) => b.getAttribute('aria-pressed'))) === 'false');
  ok('home packages: adult card Start today links to sign-up with its package', (await page.$eval('#packages [data-audience-panel=adult] .pkg a', (a) => a.getAttribute('href'))) === './start/index.html?package=adult-refresher');
  await page.close();

  const pk = await open('/driving/packages/index.html?for=adult');
  const pkShown = await pk.evaluate(() => Array.from(document.querySelectorAll('[data-audience-panel]')).filter((p) => getComputedStyle(p).display !== 'none').map((p) => p.dataset.audiencePanel + ':' + p.className));
  ok('packages page: ?for=adult opens adult cards and adult comparison table', pkShown.length === 2 && pkShown.every((s) => s.startsWith('adult')), JSON.stringify(pkShown));
  await pk.click('[data-audience-btn=teen]');
  const table = await pk.evaluate(() => { const t = Array.from(document.querySelectorAll('.table-wrap')).find((w) => getComputedStyle(w).display !== 'none'); return { aud: t.dataset.audiencePanel, cols: t.querySelectorAll('thead th').length, rows: t.querySelectorAll('tbody tr').length, starts: Array.from(t.querySelectorAll('tfoot a')).map((a) => a.getAttribute('href')), yes: t.querySelectorAll('.yes').length, sr: t.querySelectorAll('.sr-only').length }; });
  ok('packages page: teen table has 3 package columns, 7 feature rows, Start per package', table.aud === 'teen' && table.cols === 3 && table.rows === 7 && table.starts.join() === '../start/index.html?package=teen-course,../start/index.html?package=teen-starter,../start/index.html?package=teen-complete', JSON.stringify(table));
  ok('packages page: check/dash icons have screen-reader text', table.sr >= 21, String(table.sr));
  ok('packages page: prices marked as sample', await pk.evaluate(() => document.querySelectorAll('.pkg-sample').length >= 6 && /sample prices/i.test(document.querySelector('caption').textContent)));
  await pk.close();
  const pk390 = await open('/driving/packages/index.html', { width: 390 });
  ok('packages page @390: comparison table fits without its own scrollbar', await pk390.evaluate(() => { const w = Array.from(document.querySelectorAll('.table-wrap')).find((x) => getComputedStyle(x).display !== 'none'); return w.scrollWidth <= w.clientWidth; }));
  await pk390.close();
}

// ---------- language toggle ----------
{
  const es = content.i18n.es, en = content.i18n.en;
  const page = await open('/driving/');
  await page.evaluate(() => localStorage.removeItem('halvern-lang'));
  await page.click('[data-lang-btn=es]');
  const s1 = await page.evaluate(() => ({ h1: document.querySelector('h1').textContent, lang: document.querySelector('h1').getAttribute('lang'), start: document.querySelector('.hero .btn-go').textContent.trim(), sticky: document.querySelector('.mobile-cta .btn-go').textContent.trim(), how: document.getElementById('how-h').textContent, note: !document.querySelector('.lang-note').hidden, pressed: document.querySelector('[data-lang-btn=es]').getAttribute('aria-pressed'), toggle: document.querySelector('#packages [data-audience-btn=teen]').textContent }));
  ok('language: Español switches hero, CTAs, steps and toggle labels to Spanish', s1.h1 === es['hero.title'] && s1.start === es['cta.start'] && s1.sticky === es['cta.start'] && s1.how === es['how.title'] && s1.toggle === es['toggle.teen'], JSON.stringify(s1));
  ok('language: translated elements carry lang="es", note shown, button pressed', s1.lang === 'es' && s1.note && s1.pressed === 'true');
  await page.reload({ waitUntil: 'networkidle0' });
  ok('language: choice remembered after reload', (await page.$eval('h1', (h) => h.textContent)) === es['hero.title']);
  await page.click('[data-lang-btn=en]');
  ok('language: English restores text and removes lang attributes', await page.evaluate((t) => document.querySelector('h1').textContent === t && !document.querySelector('[data-i18n][lang]') && document.querySelector('.lang-note').hidden, en['hero.title']));
  ok('language: every Spanish key has an English counterpart', Object.keys(es).every((k) => k in en) && Object.keys(en).every((k) => k in es));
  await page.close();
  const q = await open('/driving/?lang=es');
  ok('language: ?lang=es opens in Spanish', (await q.$eval('h1', (h) => h.textContent)) === es['hero.title']);
  await q.evaluate(() => localStorage.removeItem('halvern-lang'));
  await q.close();
}

// ---------- analytics dataLayer ----------
{
  const page = await open('/driving/');
  await holdLinks(page);
  const cfg = await page.evaluate(() => window.halvernAnalyticsConfig);
  ok('analytics: config read from JSON, IDs empty in the demo', cfg && cfg.ga4Id === '' && cfg.gtmId === '' && cfg.metaPixelId === '' && cfg.events.includes('form_submit'), JSON.stringify(cfg));
  await page.click('.hero a[data-track=call_click]');
  const e1 = await lastEvent(page);
  ok('analytics: Call now pushes call_click with location', e1 && e1.event === 'call_click' && e1.cta_location === 'hero' && e1.link_url === 'tel:' + content.brand.phoneHref, JSON.stringify(e1));
  await page.click('#packages [data-audience-panel=teen] .pkg.is-featured a');
  const e2 = await lastEvent(page);
  ok('analytics: package Start today pushes start_click with package_id', e2 && e2.event === 'start_click' && e2.package_id === 'teen-starter' && e2.cta_location === 'package-card', JSON.stringify(e2));
  await page.click('.header-actions .btn-go');
  ok('analytics: header Start today pushes start_click', (await lastEvent(page)).cta_location === 'header');
  const scripts = await page.evaluate(() => Array.from(document.scripts).filter((s) => s.src).map((s) => new URL(s.src).pathname));
  ok('analytics: no third-party tag loaded (only local scripts)', scripts.every((s) => s.startsWith('/driving/assets/')), scripts.join(', '));
  await page.close();
}

// ---------- registration flow (demo mode) ----------
const stepNow = (page) => page.evaluate(() => Number(document.querySelector('.step:not([hidden])').dataset.step));
const errCount = (page) => page.$$eval('#form-errors li', (l) => l.length);
const isoDays = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const setVal = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
{
  const page = await open('/driving/start/index.html');
  ok('sign-up: starts on step 1 of 5, no package chosen, aside empty', (await stepNow(page)) === 1 && (await page.$eval('#progress-count', (e) => e.textContent)) === 'Step 1 of 5: Package' && !(await page.$('input[name=package]:checked')) && !!(await page.$('#aside-pkg .aside-empty')));
  await page.click('#next-btn');
  ok('sign-up: Continue without a package is blocked, error summary focused', (await stepNow(page)) === 1 && (await page.evaluate(() => !document.getElementById('form-errors').hidden && document.activeElement.id === 'form-errors' && document.querySelector('[data-error-for=package]').textContent.length > 0)));
  await page.close();
}
{
  const errors = [];
  const page = await open('/driving/start/index.html?package=teen-starter', { errors });
  ok('sign-up: ?package=teen-starter preselects the package and fills the aside', await page.evaluate(() => document.querySelector('input[value=teen-starter]').checked && document.querySelector('.aside-name').textContent === 'Permit to Practice' && document.querySelector('.aside-price').textContent.startsWith('$449')));
  await page.click('#next-btn');
  ok('sign-up: step 2 shown, heading focused, progress updated', (await stepNow(page)) === 2 && (await page.evaluate(() => document.activeElement.id === 's2-h' && document.getElementById('progress-count').textContent === 'Step 2 of 5: Student' && document.querySelector('[data-step-tab="1"]').classList.contains('is-done'))));
  await page.click('#next-btn');
  ok('sign-up: empty step 2 lists 4 problems (first, last, age, permit)', (await errCount(page)) === 4, String(await errCount(page)));
  await page.type('#firstName', 'Maya');
  await page.type('#lastName', 'Ortiz');
  await page.type('#age', '25');
  await page.click('#permit-none');
  ok('sign-up: no permit shows the reassurance note', await visible(page, '[data-note="no-permit"]'));
  await page.click('#next-btn');
  ok('sign-up: age 25 with a teen package is rejected with a pointer to adult packages', (await stepNow(page)) === 2 && /adult package/.test(await page.$eval('[data-error-for=age]', (e) => e.textContent)));
  await page.$eval('#age', (e) => { e.value = ''; });
  await page.type('#age', '13');
  await page.click('#next-btn');
  ok('sign-up: age under 15 rejected', /at least 15/.test(await page.$eval('[data-error-for=age]', (e) => e.textContent)));
  await page.$eval('#age', (e) => { e.value = ''; });
  await page.type('#age', '16');
  await page.click('#permit-permit');
  ok('sign-up: "Has a permit" reveals the permit date field', await visible(page, '#permitDate'));
  await page.click('#next-btn');
  ok('sign-up: permit date required when the student has a permit', (await stepNow(page)) === 2 && (await errCount(page)) === 1 && (await page.$eval('[data-error-for=permitDate]', (e) => e.textContent)).length > 0);
  await setVal(page, '#permitDate', isoDays(3));
  await page.click('#next-btn');
  ok('sign-up: future permit date rejected', /future/.test(await page.$eval('[data-error-for=permitDate]', (e) => e.textContent)));
  await setVal(page, '#permitDate', isoDays(-20));
  await page.click('#next-btn');
  ok('sign-up: step 3 reached', (await stepNow(page)) === 3);
  ok('sign-up: under 18 shows parent/guardian fields and marks student contact optional', (await visible(page, '#guardianName')) && (await visible(page, '#guardianEmail')) && (await page.$eval('label[for=studentEmail]', (l) => l.textContent)).includes('optional'));
  await page.click('#next-btn');
  ok('sign-up: empty guardian section + consent = 5 problems', (await errCount(page)) === 5, String(await errCount(page)));
  await page.type('#guardianName', 'Elena Ortiz');
  await page.select('#relationship', 'Parent');
  await page.type('#guardianPhone', '714555');
  await page.type('#guardianEmail', 'elena@example');
  await page.click('#consent');
  await page.click('#next-btn');
  ok('sign-up: short phone and bad email rejected', (await stepNow(page)) === 3 && (await errCount(page)) === 2);
  await page.type('#guardianPhone', '0177');
  await page.type('#guardianEmail', '.com');
  await page.click('#next-btn');
  ok('sign-up: step 4 reached once guardian details are valid', (await stepNow(page)) === 4);
  await page.click('#next-btn');
  ok('sign-up: empty lessons step lists city, pickup place, days, times', (await errCount(page)) === 4, String(await errCount(page)));
  await page.select('#pickupCity', 'fullerton');
  await page.click('#pickupPlace-school');
  await page.click('#days-1');
  await page.click('#days-3');
  await page.click('#times-2');
  await page.select('#language', 'Spanish');
  await page.click('#next-btn');
  const review = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-sum]')).map((d) => [d.dataset.sum, d.textContent])));
  ok('sign-up: review summarises every answer', (await stepNow(page)) === 5
    && review.package === 'Permit to Practice · $449 (sample)'
    && /^Maya Ortiz, age 16 · Has an instruction permit, issued /.test(review.student)
    && review.contact === 'Elena Ortiz (parent) · (714) 555-0177 · elena@example.com'
    && review.lessons === 'Pickup from school in Fullerton · Tue, Thu · after school · Spanish instructor', JSON.stringify(review));
  ok('sign-up: review names where the existing shop and student login connect', await page.evaluate(() => /existing online shop/.test(document.querySelector('.systems').textContent) && /existing student portal/.test(document.querySelector('.systems').textContent)));
  await page.click('#back-btn');
  await page.click('#back-btn');
  ok('sign-up: Back keeps entered values', (await stepNow(page)) === 3 && (await page.evaluate(() => document.getElementById('guardianName').value === 'Elena Ortiz' && document.getElementById('relationship').value === 'Parent' && document.getElementById('consent').checked)));
  await page.click('[data-step-tab="5"] button');
  ok('sign-up: progress tab jumps forward to review when steps are valid', (await stepNow(page)) === 5);
  await page.click('[data-goto="2"]');
  ok('sign-up: Edit on review returns to that step with values', (await stepNow(page)) === 2 && (await page.$eval('#firstName', (e) => e.value)) === 'Maya');
  await page.click('[data-step-tab="5"] button');
  await page.click('#submit-btn');
  ok('sign-up: sending state disables the button', await page.evaluate(() => document.getElementById('submit-btn').disabled && document.getElementById('submit-btn').textContent.includes('Sending')));
  await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
  ok('sign-up: demo success with HV- reference, demo flag and guardian email', await page.evaluate(() => /^HV-[A-Z0-9]{4}\d{2}$/.test(document.getElementById('ref').textContent) && !document.getElementById('demo-flag').hidden && /nothing was sent/.test(document.getElementById('demo-flag').textContent) && document.getElementById('sent-to').textContent === 'elena@example.com' && document.activeElement.id === 'success' && getComputedStyle(document.getElementById('start-form')).display === 'none'));
  const ev = await lastEvent(page);
  ok('sign-up: form_submit pushed to dataLayer with package and city', ev && ev.event === 'form_submit' && ev.form_id === 'start' && ev.package_id === 'teen-starter' && ev.pickup_city === 'fullerton' && ev.demo === true, JSON.stringify(ev));
  await page.click('#another');
  ok('sign-up: "Sign up another student" resets to step 1', await page.evaluate(() => !document.querySelector('.step[data-step="1"]').hidden && document.getElementById('firstName').value === '' && document.getElementById('success').hidden));
  ok('sign-up: no console errors during the flow', errors.length === 0, errors.join(' | '));
  await page.close();
}
{
  // adult: no guardian fields, student contact required, city prefilled from area page link
  const page = await open('/driving/start/index.html?package=adult-confidence&city=orange');
  await page.click('#next-btn');
  await page.type('#firstName', 'Daniel'); await page.type('#lastName', 'Kim'); await page.type('#age', '34');
  await page.click('#permit-permit');
  await page.click('#back-btn');
  await page.click('label.pick:nth-child(1)');
  await page.click('#next-btn');
  ok('sign-up adult: back keeps student values after changing package', (await page.$eval('#age', (e) => e.value)) === '34' && (await page.$eval('#permit-permit', (e) => e.checked)));
  await page.click('#back-btn');
  await page.click('input[value=adult-confidence]');
  await page.click('#next-btn');
  await page.click('#permit-license');
  ok('sign-up adult: permit date hidden again when "license" chosen', !(await visible(page, '[data-show-when]')) && (await page.$eval('#permitDate', (e) => e.disabled)));
  await page.click('#next-btn');
  ok('sign-up adult: 18+ hides guardian fields', (await stepNow(page)) === 3 && !(await visible(page, '[data-minor]')) && (await page.$eval('#guardianName', (e) => e.disabled)));
  await page.click('#next-btn');
  ok('sign-up adult: student phone, email and consent required', (await errCount(page)) === 3, String(await errCount(page)));
  await page.type('#studentPhone', '+1 714 555 0123'); await page.type('#studentEmail', 'daniel@example.com'); await page.click('#consent');
  await page.click('#next-btn');
  ok('sign-up adult: city prefilled from ?city=orange', (await stepNow(page)) === 4 && (await page.$eval('#pickupCity', (e) => e.value)) === 'orange');
  await page.click('#pickupPlace-work'); await page.click('#days-5'); await page.click('#times-0');
  // Enter in a text field advances instead of submitting
  await page.focus('#pickupCity');
  await page.click('#notes'); await page.type('#notes', 'Freeway practice please');
  await page.click('#next-btn');
  const review = await page.evaluate(() => document.querySelector('[data-sum=contact]').textContent);
  ok('sign-up adult: review shows student contact only', review === 'Student: (714) 555-0123 · daniel@example.com', review);
  await page.click('#submit-btn');
  await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
  ok('sign-up adult: success addressed to the student email', (await page.$eval('#sent-to', (e) => e.textContent)) === 'daniel@example.com');
  await page.close();
}
{
  // course-only package: no lesson fields; Enter key advances
  const page = await open('/driving/start/index.html?package=teen-course');
  await page.click('#next-btn');
  await page.type('#firstName', 'Ana'); await page.type('#lastName', 'Ruiz'); await page.type('#age', '15');
  await page.click('#permit-none');
  await page.focus('#lastName');
  await page.keyboard.press('Enter');
  ok('sign-up: Enter in a text field advances to the next step', (await stepNow(page)) === 3);
  await page.type('#guardianName', 'Luis Ruiz'); await page.select('#relationship', 'Guardian'); await page.type('#guardianPhone', '7145550190'); await page.type('#guardianEmail', 'luis@example.com'); await page.click('#consent');
  await page.click('#next-btn');
  ok('sign-up: course-only package hides lesson fields and shows a note', (await stepNow(page)) === 4 && !(await visible(page, '[data-lessons]')) && (await visible(page, '[data-note="no-lessons"]')) && (await page.$eval('label[for=pickupCity]', (l) => l.textContent)) === 'Your city');
  await page.click('#next-btn');
  ok('sign-up: course-only needs just the city', (await errCount(page)) === 1);
  await page.select('#pickupCity', 'brea');
  await page.click('#next-btn');
  ok('sign-up: course-only review says no in-car lessons', (await page.$eval('[data-sum=lessons]', (e) => e.textContent)) === 'No in-car lessons · Brea');
  await page.close();
}

// ---------- contact form (demo) ----------
{
  const page = await open('/driving/contact/index.html');
  await page.click('#c-submit');
  ok('contact: empty form lists 4 problems and focuses the summary', (await page.$$eval('#c-errors li', (l) => l.length)) === 4 && (await page.evaluate(() => document.activeElement.id === 'c-errors')));
  await page.type('#c-name', 'Rosa Diaz'); await page.type('#c-email', 'rosa@example.com'); await page.type('#c-phone', '123');
  await page.select('#c-topic', 'DMV test day'); await page.type('#c-message', 'Can my daughter take the test in your car next month?');
  await page.click('#c-submit');
  ok('contact: invalid optional phone rejected', (await page.$$eval('#c-errors li', (l) => l.length)) === 1);
  await page.$eval('#c-phone', (e) => { e.value = ''; });
  await page.click('input[value=Spanish]');
  await page.click('#c-submit');
  await page.waitForSelector('#c-success:not([hidden])', { timeout: 5000 });
  ok('contact: demo success says nothing was sent', await page.evaluate(() => !document.getElementById('c-demo-flag').hidden && document.getElementById('c-sent-email').textContent === 'rosa@example.com'));
  const ev = await lastEvent(page);
  ok('contact: form_submit pushed to dataLayer', ev && ev.event === 'form_submit' && ev.form_id === 'contact' && ev.topic === 'DMV test day', JSON.stringify(ev));
  await page.close();
}

// ---------- forms against a backend ----------
build({ START_ENDPOINT: '/api/start?status=200', CONTACT_ENDPOINT: '/api/contact?status=200' });
{
  const before = received.length;
  const page = await open('/driving/start/index.html?package=adult-refresher&city=brea');
  await page.click('#next-btn');
  await page.type('#firstName', 'Tom'); await page.type('#lastName', 'Hale'); await page.type('#age', '41'); await page.click('#permit-license');
  await page.click('#next-btn');
  await page.type('#studentPhone', '7145550111'); await page.type('#studentEmail', 'tom@example.com'); await page.click('#consent');
  await page.click('#next-btn');
  await page.click('#pickupPlace-home'); await page.click('#days-0'); await page.click('#times-1');
  await page.click('#next-btn');
  await page.click('#submit-btn');
  await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
  const req = received[received.length - 1];
  ok('backend 200 (sign-up): one multipart POST to /api/start, demo flag hidden', received.length === before + 1 && req.path === '/api/start' && req.type.startsWith('multipart/form-data') && req.size > 300 && (await page.$eval('#demo-flag', (e) => e.hidden)), JSON.stringify(req));
  await page.close();
  const c = await open('/driving/contact/index.html');
  await c.type('#c-name', 'Rosa Diaz'); await c.type('#c-email', 'rosa@example.com'); await c.select('#c-topic', 'Something else'); await c.type('#c-message', 'Do you teach on Sundays?');
  await c.click('#c-submit');
  await c.waitForSelector('#c-success:not([hidden])', { timeout: 5000 });
  const r2 = received[received.length - 1];
  ok('backend 200 (contact): multipart POST to /api/contact, demo flag hidden', r2.path === '/api/contact' && r2.type.startsWith('multipart/form-data') && (await c.$eval('#c-demo-flag', (e) => e.hidden)), JSON.stringify(r2));
  await c.close();
}
build({ START_ENDPOINT: '/api/start?status=500', CONTACT_ENDPOINT: '/api/contact?status=500' });
{
  const page = await open('/driving/start/index.html?package=adult-refresher&city=brea');
  await page.click('#next-btn');
  await page.type('#firstName', 'Tom'); await page.type('#lastName', 'Hale'); await page.type('#age', '41'); await page.click('#permit-license');
  await page.click('#next-btn');
  await page.type('#studentPhone', '7145550111'); await page.type('#studentEmail', 'tom@example.com'); await page.click('#consent');
  await page.click('#next-btn');
  await page.click('#pickupPlace-home'); await page.click('#days-0'); await page.click('#times-1');
  await page.click('#next-btn');
  await page.click('#submit-btn');
  await page.waitForSelector('#send-error:not([hidden])', { timeout: 5000 });
  ok('backend 500 (sign-up): error shown on review, answers kept, button re-enabled, no form_submit', await page.evaluate(() => !document.querySelector('.step[data-step="5"]').hidden && document.getElementById('firstName').value === 'Tom' && !document.getElementById('submit-btn').disabled && document.getElementById('success').hidden && !window.dataLayer.some((e) => e.event === 'form_submit')));
  await page.close();
  const c = await open('/driving/contact/index.html');
  await c.type('#c-name', 'Rosa Diaz'); await c.type('#c-email', 'rosa@example.com'); await c.select('#c-topic', 'Something else'); await c.type('#c-message', 'Do you teach on Sundays?');
  await c.click('#c-submit');
  await c.waitForSelector('#c-send-error:not([hidden])', { timeout: 5000 });
  ok('backend 500 (contact): error shown, message kept, button re-enabled', await c.evaluate(() => document.getElementById('c-message').value.includes('Sundays') && !document.getElementById('c-submit').disabled && document.getElementById('c-success').hidden));
  await c.close();
}
build();

// ---------- structured data, SEO files, llms.txt, 404 ----------
{
  const ldOf = (page) => page.evaluate(() => Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent)));
  const page = await open('/driving/');
  const ld = await ldOf(page);
  const school = ld.find((o) => o['@type'] === 'DrivingSchool');
  const faq = ld.find((o) => o['@type'] === 'FAQPage');
  ok('JSON-LD home: DrivingSchool with phone, address, hours and 6 served cities', school && school.telephone === content.brand.phoneHref && school.address.addressLocality === 'Brea' && school.openingHours && school.areaServed.length === 6, JSON.stringify(school));
  ok('JSON-LD home: FAQPage matches the FAQ on the page', faq && faq.mainEntity.length === (await page.$$eval('details.faq', (l) => l.length)) && faq.mainEntity.length === content.faq.length);
  const seo = await page.evaluate(async () => ({
    sm: await (await fetch('/driving/sitemap.xml')).text(), robots: await (await fetch('/driving/robots.txt')).text(), llms: await (await fetch('/driving/llms.txt')).text(), fav: (await fetch('/driving/assets/favicon.svg')).ok,
    external: Array.from(document.querySelectorAll('script[src], link[href], img[src]')).map((e) => e.src || e.href).filter((u) => u && !u.startsWith(location.origin) && !u.startsWith('https://muhammedyusufziyansiz-source.github.io'))
  }));
  const locs = (seo.sm.match(/<loc>/g) || []).length;
  ok('SEO: sitemap lists 13 pages, robots points to it, favicon served', locs === 13 && seo.robots.includes('Sitemap: https://') && seo.fav, String(locs));
  ok('llms.txt: brand, summary, every page, every city and the sample notice', seo.llms.startsWith('# Halvern Driving School') && /\n> /.test(seo.llms) && ['/lessons/', '/online-course/', '/adults/', '/packages/', '/start/', '/contact/'].every((p) => seo.llms.includes(p)) && content.areas.every((a) => seo.llms.includes(`/areas/${a.slug}/`)) && /fictional/.test(seo.llms));
  ok('no external requests or CDN assets', seo.external.length === 0, seo.external.join(', '));
  ok('sample labels: reviews tagged as sample', await page.evaluate(() => document.querySelectorAll('.review .sample-tag').length === document.querySelectorAll('.review').length && document.querySelectorAll('.review').length === 3));
  ok('phone numbers use the fictional 555-01xx range', await page.evaluate(() => Array.from(document.querySelectorAll('a[href^="tel:"]')).every((a) => /^tel:\+171455501\d\d$/.test(a.getAttribute('href')))));
  await page.close();

  const area = await open('/driving/areas/fullerton/index.html');
  const ald = await ldOf(area);
  ok('JSON-LD area: DrivingSchool scoped to Fullerton plus local FAQPage', ald.some((o) => o['@type'] === 'DrivingSchool' && o.areaServed && o.areaServed.name === 'Fullerton, CA') && ald.some((o) => o['@type'] === 'FAQPage' && o.mainEntity[0].name.includes('Fullerton')));
  ok('area page: h1, ZIPs, Start today and package buttons carry the city', await area.evaluate(() => document.querySelector('h1').textContent === 'Driving lessons in Fullerton, CA' && document.body.textContent.includes('92831') && document.querySelector('.sub-hero .btn-go').getAttribute('href') === '../../start/index.html?city=fullerton' && Array.from(document.querySelectorAll('.pkg a')).every((a) => a.getAttribute('href').endsWith('&city=fullerton'))));
  await area.close();
  const pageTitles = [];
  for (const a of content.areas) { const p = await open(`/driving/areas/${a.slug}/index.html`); pageTitles.push(await p.title()); await p.close(); }
  ok('area pages: six unique titles', new Set(pageTitles).size === 6, pageTitles.join(' | '));
  const course = await open('/driving/online-course/index.html');
  ok('JSON-LD online course: Course with online CourseInstance and offer', (await ldOf(course)).some((o) => o['@type'] === 'Course' && o.hasCourseInstance.courseMode === 'online' && o.offers.price === '79'));
  ok('landing page: "In short" answer block and quick facts for AI/search', await course.evaluate(() => document.querySelector('.answer').textContent.length > 80 && document.querySelectorAll('.facts dl div').length === 5));
  await course.close();
  const pk = await open('/driving/packages/index.html');
  ok('JSON-LD packages: OfferCatalog with all 6 packages', (await ldOf(pk)).some((o) => o['@type'] === 'OfferCatalog' && o.itemListElement.length === 6));
  await pk.close();

  const nf = await open('/driving/no-such-page/');
  ok('404 page served for unknown URL with links home and to sign-up', await nf.evaluate(() => document.querySelector('h1').textContent.includes("isn't here") && !!document.querySelector('a[href="./start/index.html"]')));
  await nf.close();

  const errors = [];
  const rm = await open('/driving/', { reducedMotion: true, errors });
  ok('reduced motion: smooth scrolling off, no errors', (await rm.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)) === 'auto' && errors.length === 0);
  await rm.close();
}

// ---------- motion: hero road, reveals, reduced motion, no-JS, CLS ----------
{
  const ONLY_TRANSFORM_OPACITY = () => document.getAnimations().every((a) => !a.effect || a.effect.getKeyframes().every((k) => Object.keys(k).every((p) => ['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity'].includes(p))));
  const sceneAnims = (page) => page.evaluate(() => document.querySelector('.drive-scene').getAnimations({ subtree: true }).map((a) => a.playState));
  const errors = [];
  const page = await open('/driving/', { errors });
  const scene = await page.evaluate(() => ({
    hidden: document.querySelector('.drive-scene').getAttribute('aria-hidden'), signs: Array.from(document.querySelectorAll('.drive-signs [data-road-sign]')).map((s) => s.querySelector('.dsign-name').textContent),
    car: !!document.querySelector('.drive-car svg .wheel'), toggle: !document.querySelector('.drive-toggle').hidden, label: document.querySelector('.drive-toggle').textContent.trim(), first: !!document.querySelector('.drive').compareDocumentPosition(document.getElementById('how-h')) & 4
  }));
  const en = content.i18n.en;
  ok('hero road: decorative scene (aria-hidden) with car, pause button and 2 × 4 signs from site.json', scene.hidden === 'true' && scene.car && scene.toggle && scene.label === en['road.pause'] && scene.signs.length === 8 && scene.signs.slice(0, 4).join() === [1, 2, 3, 4].map((n) => en[`road.${n}.name`]).join(), JSON.stringify(scene));
  const before = await page.evaluate(() => ({ heroRv: document.querySelectorAll('.hero .rv').length, exit: document.querySelector('#areas .exit-grid > li').className, op: getComputedStyle(document.querySelector('#areas .exit-grid > li')).opacity, review: getComputedStyle(document.querySelector('#reviews .reviews > li')).opacity }));
  const running = await sceneAnims(page);
  ok('hero road: layers, dashes, wheels and car are animating', running.length >= 8 && running.every((s) => s === 'running'), running.join());
  ok('motion: every animation on the home page moves only transform/opacity', await page.evaluate(ONLY_TRANSFORM_OPACITY));
  await page.waitForFunction(() => document.querySelector('[data-drive]').hasAttribute('data-road-state'), { timeout: 9000 }).catch(() => {});
  const lit = await page.evaluate(() => ({ state: document.querySelector('[data-drive]').getAttribute('data-road-state'), here: document.querySelectorAll('.route-stop.is-here').length, fill: getComputedStyle(document.querySelector('.route-list')).getPropertyValue('--fill') }));
  ok('hero road: when the car passes a sign, that step lights up and the centre line fills to it', lit.state === '1' && lit.here === 1 && Number(lit.fill) > 0 && Number(lit.fill) < 1, JSON.stringify(lit));
  await page.click('.drive-toggle');
  const pausedByUser = await sceneAnims(page);
  ok('hero road: pause button stops every loop and reports aria-pressed', pausedByUser.every((s) => s === 'paused') && (await page.$eval('.drive-toggle', (b) => b.getAttribute('aria-pressed'))) === 'true', pausedByUser.join());
  await page.click('.drive-toggle');
  ok('hero road: pressing again resumes', (await sceneAnims(page)).every((s) => s === 'running'));
  await page.evaluate(() => window.scrollTo({ top: 3000, behavior: 'instant' }));
  await sleep(400);
  ok('hero road: loops pause while the scene is off-screen', (await sceneAnims(page)).every((s) => s === 'paused'));
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await sleep(400);
  ok('hero road: loops resume when it scrolls back into view', (await sceneAnims(page)).every((s) => s === 'running'));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok('hero road: loops pause when the tab is hidden', (await sceneAnims(page)).every((s) => s === 'paused'));
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  ok('hero road: loops resume when the tab is visible again', (await sceneAnims(page)).every((s) => s === 'running'));
  await page.click('[data-lang-btn=es]');
  ok('hero road: sign labels switch to Spanish with the page', (await page.$eval('.drive-signs .dsign-name', (e) => e.textContent)) === content.i18n.es['road.1.name']);
  await page.click('[data-lang-btn=en]');
  await page.evaluate(() => localStorage.removeItem('halvern-lang'));
  const pill = await page.evaluate(() => { const b = document.querySelector('#packages [data-audience-btn=teen]'); const p = b.parentNode.querySelector('.seg-pill'); return !!p && Math.abs(new DOMMatrix(getComputedStyle(p).transform).m41 - b.offsetLeft) < 1; });
  ok('toggles: a pill sits under the pressed option', pill);

  // reveals
  ok('reveal: below-the-fold area signs and reviews wait hidden; nothing in the hero is held back', before.heroRv === 0 && /\brv\b/.test(before.exit) && before.op === '0' && before.review === '0', JSON.stringify(before));
  await page.evaluate(() => document.getElementById('areas').scrollIntoView({ behavior: 'instant' }));
  await sleep(1700);
  const after = await page.evaluate(() => Array.from(document.querySelectorAll('#areas .exit-grid > li')).map((li) => [getComputedStyle(li).opacity, getComputedStyle(li).transform, li.className]));
  ok('reveal: area signs are fully visible after scrolling into view (classes cleaned up)', after.every(([o, t, c]) => o === '1' && t === 'none' && !/\brv/.test(c)), JSON.stringify(after));
  await page.evaluate(() => document.getElementById('reviews').scrollIntoView({ behavior: 'instant' }));
  await sleep(1700);
  ok('reveal: reviews visible after scrolling', await page.evaluate(() => Array.from(document.querySelectorAll('#reviews .reviews > li')).every((li) => getComputedStyle(li).opacity === '1')));
  await page.evaluate(() => document.getElementById('packages').scrollIntoView({ behavior: 'instant' }));
  await sleep(1500);
  await page.click('#packages [data-audience-btn=adult]');
  const swap = await page.evaluate(() => Array.from(document.querySelectorAll('#packages [data-audience-panel=adult] .pkg')).map((p) => p.classList.contains('swap-in')));
  await sleep(900);
  const swapped = await page.evaluate(() => Array.from(document.querySelectorAll('#packages [data-audience-panel=adult] .pkg')).map((p) => [getComputedStyle(p).opacity, p.className]));
  ok('packages: switching audience staggers the new cards in, then they rest fully visible', swap.every(Boolean) && swapped.every(([o, c]) => o === '1' && !/swap-in|\brv/.test(c)), JSON.stringify({ swap, swapped }));
  ok('packages: the switch animates only transform/opacity', await page.evaluate(ONLY_TRANSFORM_OPACITY));
  ok('motion: no console errors on the animated home page', errors.length === 0, errors.join(' | '));
  await page.close();

  // layout stability: animations must not shift content
  for (const width of [1366, 390]) {
    const cp = await open('/driving/', { width });
    const cls = await cp.evaluate(() => new Promise((res) => { let v = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) v += e.value; }).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => res(v), 3500); }));
    ok(`motion @${width}: cumulative layout shift under 0.01 while the hero animates`, cls < 0.01, String(cls));
    await cp.close();
  }

  // mobile bar
  const mb = await open('/driving/', { width: 390 });
  const bar0 = await mb.$eval('.mobile-cta', (b) => ({ tucked: b.classList.contains('is-tucked'), vis: getComputedStyle(b).visibility }));
  await mb.evaluate(() => window.scrollTo({ top: 1400, behavior: 'instant' }));
  await sleep(700);
  const bar1 = await mb.$eval('.mobile-cta', (b) => ({ tucked: b.classList.contains('is-tucked'), vis: getComputedStyle(b).visibility, t: getComputedStyle(b).transform }));
  ok('mobile: Call/Start bar stays tucked while the hero buttons show, slides in after', bar0.tucked && bar0.vis === 'hidden' && !bar1.tucked && bar1.vis === 'visible' && (bar1.t === 'none' || /, 0\)$/.test(bar1.t)), JSON.stringify({ bar0, bar1 }));
  await mb.close();

  // wizard transitions + success scene
  const wz = await open('/driving/start/index.html?package=teen-course');
  await wz.click('#next-btn');
  const fwd = await wz.$eval('.step[data-step="2"]', (s) => s.classList.contains('step-fwd'));
  await sleep(700);
  const bar = await wz.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('[data-step-tab="1"]'), '::before').transform).a);
  await wz.click('#back-btn');
  const back = await wz.$eval('.step[data-step="1"]', (s) => s.classList.contains('step-back'));
  ok('sign-up: steps slide in from the direction of travel; finished steps fill the progress bar', fwd && back && bar > 0, JSON.stringify({ fwd, back, bar }));
  await wz.evaluate(() => { document.getElementById('wizard').classList.add('is-done'); document.getElementById('success').hidden = false; });
  const fin = await wz.evaluate(() => ({ car: document.querySelector('.finish-car').getAnimations().length, sign: document.querySelector('.finish-sign').getAnimations().length, text: document.querySelector('.fs-name').textContent, hidden: document.querySelector('.finish').getAttribute('aria-hidden') }));
  ok('sign-up success: car crosses the chequered line and the next-exit sign drops in (decorative)', fin.car === 1 && fin.sign === 1 && fin.text === content.startForm.successSign.name && fin.hidden === 'true', JSON.stringify(fin));
  ok('sign-up success: animations move only transform/opacity', await wz.evaluate(ONLY_TRANSFORM_OPACITY));
  await sleep(2600);
  ok('sign-up success: no animation keeps running after the intro', (await wz.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)) === 0);
  await wz.close();

  // reduced motion: everything visible at once, nothing loops
  for (const path of ['/driving/', '/driving/packages/index.html', '/driving/areas/brea/index.html']) {
    const rm = await open(path, { reducedMotion: true });
    await rm.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 30)); } });
    const r = await rm.evaluate(() => ({
      rv: document.querySelectorAll('.rv').length,
      faded: Array.from(document.querySelectorAll('main *')).filter((e) => !e.closest('[aria-hidden="true"]') && e.getClientRects().length && Number(getComputedStyle(e).opacity) < 0.8).map((e) => e.className || e.tagName).slice(0, 5),
      anims: document.getAnimations().length,
      toggle: document.querySelector('.drive-toggle') ? document.querySelector('.drive-toggle').hidden : true
    }));
    ok(`reduced motion ${path}: all content visible, no animations or loops, no pause button needed`, r.rv === 0 && r.faded.length === 0 && r.anims === 0 && r.toggle, JSON.stringify(r));
    await rm.close();
  }
  const rmw = await open('/driving/start/index.html', { reducedMotion: true });
  await rmw.evaluate(() => { document.getElementById('wizard').classList.add('is-done'); document.getElementById('success').hidden = false; });
  ok('reduced motion: sign-up success shows its final state with no animation', (await rmw.evaluate(() => document.getAnimations().length)) === 0);
  await rmw.close();

  // JS disabled: content visible, road scene static
  const nj = await browser.newPage();
  await nj.setJavaScriptEnabled(false);
  await nj.setViewport({ width: 1366, height: 900 });
  await nj.goto(base + '/driving/', { waitUntil: 'networkidle0' });
  const noJs = await nj.evaluate(() => ({ rv: document.querySelectorAll('.rv').length, exitOp: getComputedStyle(document.querySelector('.exit')).opacity, anims: document.getAnimations().length, toggle: getComputedStyle(document.querySelector('.drive-toggle')).display }));
  ok('no JavaScript: every section visible, road scene static, pause button not shown', noJs.rv === 0 && noJs.exitOp === '1' && noJs.anims === 0 && noJs.toggle === 'none', JSON.stringify(noJs));
  await nj.close();

  const motionBytes = statSync(join(dist, 'assets/motion.js')).size;
  ok('motion.js stays small (under 8 KB, no libraries)', motionBytes < 8192, String(motionBytes));
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'last-run-driving.json'), JSON.stringify({ at: new Date().toISOString(), passed: results.length - failed.length, total: results.length, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
