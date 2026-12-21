// End-to-end checks for the rentals demo (Quayward Lettings).
// Run: DEMO_DEPS=/path node run-rentals.mjs   (or npm install here, then node run-rentals.mjs)
// Builds the site, serves it locally, drives it in headless Chromium and rebuilds demo mode at the end.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { start, received } from './server.mjs';
import { launch } from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '  -> ' + detail : ''}`); };
const build = (env = {}) => execFileSync('node', ['build.mjs'], { cwd: join(root, 'rentals'), env: { ...process.env, ...env }, stdio: 'pipe' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const tmp = mkdtempSync(join(tmpdir(), 'rentals-'));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photo1 = join(tmp, 'leak.png'); writeFileSync(photo1, png);
const photo2 = join(tmp, 'ceiling.png'); writeFileSync(photo2, png);
const textFile = join(tmp, 'notes.txt'); writeFileSync(textFile, 'not an image');

build();
const server = await start();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launch();

async function open(path, { width = 1366, errors } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: width < 600 ? 844 : 900 });
  page.on('pageerror', (e) => errors && errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors && errors.push(m.text()));
  await page.goto(base + path, { waitUntil: 'networkidle0' });
  return page;
}
const dateIn = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const setVal = (page, sel, v) => page.$eval(sel, (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.trim());
const visibleSlugs = (page) => page.$$eval('#results .card', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.slug));
const visiblePrices = (page) => page.$$eval('#results .card', (cs) => cs.filter((c) => !c.hidden).map((c) => Number(c.dataset.price)));
const errorCount = (page, form) => page.$$eval(`#${form} [data-errors] li`, (l) => l.length);
const query = (page) => page.evaluate(() => location.search);

function htmlFiles(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p));
    else if (f.endsWith('.html') && f !== '404.html') out.push(p);
  }
  return out;
}

// ---------- generic checks on every page ----------
const dist = join(root, 'rentals', 'dist');
for (const file of htmlFiles(dist)) {
  const path = `/rentals/${relative(dist, file).replace(/\\/g, '/')}`;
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
      const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
      return {
        broken, unlabeled, dupes,
        h1: document.querySelectorAll('h1').length,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        title: document.title, desc: !!document.querySelector('meta[name=description]')?.content,
        canonical: document.querySelector('link[rel=canonical]')?.href || '',
        og: !!document.querySelector('meta[property="og:title"]'),
        demo: !!document.querySelector('.demo-bar')
      };
    });
    const tag = `${path} @${width}`;
    if (width === 1366) {
      ok(`${tag}: no broken internal links`, info.broken.length === 0, info.broken.join(', '));
      ok(`${tag}: every field has a label`, info.unlabeled.length === 0, info.unlabeled.join(', '));
      ok(`${tag}: one h1, title, description, canonical, og, demo notice`, info.h1 === 1 && info.title && info.desc && info.canonical.startsWith('https://muhammedyusufziyansiz-source.github.io/freelancer-demos/rentals/') && info.og && info.demo, JSON.stringify(info));
      ok(`${tag}: no duplicate element ids`, info.dupes.length === 0, info.dupes.slice(0, 5).join(', '));
    }
    ok(`${tag}: no console errors`, errors.length === 0, errors.join(' | '));
    ok(`${tag}: no horizontal overflow`, info.overflow <= 0, `overflow ${info.overflow}px`);
    await page.close();
  }
}
{
  const errors = [];
  const page = await open('/rentals/', { width: 360, errors });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const p2 = await open('/rentals/properties/', { width: 360 });
  const over2 = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const p3 = await open('/rentals/apply/', { width: 360 });
  const over3 = await p3.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('360px: home, listings and apply have no horizontal overflow', over <= 0 && over2 <= 0 && over3 <= 0, `${over}/${over2}/${over3}`);
  await Promise.all([page.close(), p2.close(), p3.close()]);
}

// ---------- SEO + structured data ----------
{
  const page = await open('/rentals/');
  const seo = await page.evaluate(async () => {
    const sm = await (await fetch('/rentals/sitemap.xml')).text();
    const robots = await (await fetch('/rentals/robots.txt')).text();
    const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent));
    return { urls: (sm.match(/<loc>/g) || []).length, robots: robots.includes('Sitemap: https://muhammedyusufziyansiz-source.github.io/freelancer-demos/rentals/sitemap.xml'), ld };
  });
  ok('SEO: sitemap lists 15 pages and robots points to it', seo.urls === 15 && seo.robots, JSON.stringify({ urls: seo.urls, robots: seo.robots }));
  ok('SEO: RealEstateAgent structured data on home', seo.ld.some((o) => o['@type'] === 'RealEstateAgent' && o.areaServed.length === 6));
  ok('home: three audience paths link to rent, landlords and tenants', await page.evaluate(() => {
    const hrefs = Array.from(document.querySelectorAll('.path .btn')).map((a) => a.getAttribute('href'));
    return hrefs.length === 3 && hrefs[0].startsWith('properties/') && hrefs[1].startsWith('landlords/') && hrefs[2].startsWith('tenants/');
  }));
  ok('home: featured listings shown (4 cards with prices)', (await page.$$eval('.cards-4 .card .card-price strong', (e) => e.filter((x) => /^£\d/.test(x.textContent)).length)) === 4);
  await page.type('#hs-q', 'common');
  await page.select('#hs-type', 'flat');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('.hero-search button[type=submit]')]);
  ok('home search: lands on listings with q and type applied', (await visibleSlugs(page)).join() === 'hollin-green-garden-flat' && (await page.$eval('#f-q', (e) => e.value)) === 'common' && (await page.$eval('input[name=type]:checked', (e) => e.value)) === 'flat', (await visibleSlugs(page)).join());
  await page.close();
  const t = await open('/rentals/tenants/');
  ok('SEO: FAQPage structured data on tenants page matches the visible FAQ', await t.evaluate(() => {
    const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent)).find((o) => o['@type'] === 'FAQPage');
    return ld && ld.mainEntity.length === document.querySelectorAll('details.faq').length && ld.mainEntity.length >= 5;
  }));
  await t.close();
  const d = await open('/rentals/properties/canal-view-elder-wharf/index.html');
  ok('SEO: detail page has residence structured data and price in title', await d.evaluate(() => document.title.includes('£2,100 pcm') && Array.from(document.querySelectorAll('script[type="application/ld+json"]')).some((s) => JSON.parse(s.textContent).numberOfBedrooms === 2)));
  await d.close();
}

// ---------- listings: filters, sort, URL ----------
{
  const page = await open('/rentals/properties/');
  ok('listings: 10 homes and 10 pins on load, count says 10 homes', (await visibleSlugs(page)).length === 10 && (await page.$$('.pin')).length === 10 && (await text(page, '#result-count')) === '10 homes');
  await page.click('.chip:nth-child(2)');
  ok('filter type=house: 3 houses, other pins hidden', (await visibleSlugs(page)).length === 3 && (await page.$$eval('.pin', (ps) => ps.filter((p) => !p.hidden).length)) === 3 && (await text(page, '#result-count')) === '3 of 10 homes');
  ok('filter type=house: URL shows ?type=house', (await query(page)) === '?type=house');
  await page.click('.chip:nth-child(1)');
  await page.select('#f-beds', '2');
  ok('filter beds 2+: studios and 1-beds hidden', (await page.$$eval('#results .card', (cs) => cs.filter((c) => !c.hidden).every((c) => Number(c.dataset.beds) >= 2))) && (await visibleSlugs(page)).length === 6);
  await page.select('#f-max', '2500');
  ok('filter max £2,500: every visible rent ≤ 2500', (await visiblePrices(page)).every((p) => p <= 2500) && (await visibleSlugs(page)).length === 3, (await visiblePrices(page)).join());
  await page.select('#f-sort', 'price-asc');
  const asc = await visiblePrices(page);
  ok('sort price low to high', asc.join() === [...asc].sort((a, b) => a - b).join() && asc.length === 3, asc.join());
  await page.select('#f-sort', 'price-desc');
  const desc = await visiblePrices(page);
  ok('sort price high to low', desc.join() === [...desc].sort((a, b) => b - a).join(), desc.join());
  ok('URL reflects beds, max and sort', (await query(page)) === '?beds=2&max=2500&sort=price-desc', await query(page));
  await page.select('#f-sort', 'available');
  const avail = await page.$$eval('#results .card', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.avail));
  ok('sort available soonest', avail.join() === [...avail].sort().join(), avail.join());
  await page.click('#clear-filters');
  ok('clear filters: all 10 back, URL clean', (await visibleSlugs(page)).length === 10 && (await query(page)) === '');
  await page.type('#f-q', 'canal');
  ok('text search "canal" finds the canal-view flat', (await visibleSlugs(page)).join() === 'canal-view-elder-wharf', (await visibleSlugs(page)).join());
  ok('text search is in the URL', (await query(page)) === '?q=canal');
  await setVal(page, '#f-q', 'Ravens Quay');
  ok('multi-word search matches area', (await visibleSlugs(page)).sort().join() === 'quayside-penthouse,ravens-quay-studio', (await visibleSlugs(page)).join());
  await setVal(page, '#f-q', 'castle moat');
  ok('no match: empty state shown, list hidden, count 0', await page.evaluate(() => !document.getElementById('empty').hidden && document.getElementById('results').hidden && document.getElementById('result-count').textContent === '0 of 10 homes'));
  await page.click('#empty-clear');
  ok('empty state "Clear filters" restores all homes', (await visibleSlugs(page)).length === 10 && await page.evaluate(() => document.getElementById('empty').hidden));
  await page.close();

  const p2 = await open('/rentals/properties/?type=flat&beds=2&max=2500&sort=price-desc');
  ok('URL params round-trip: controls set from URL', await p2.evaluate(() => document.querySelector('input[name=type]:checked').value === 'flat' && document.getElementById('f-beds').value === '2' && document.getElementById('f-max').value === '2500' && document.getElementById('f-sort').value === 'price-desc'));
  ok('URL params round-trip: results match (flats, 2+ beds, ≤ £2,500, high to low)', (await visibleSlugs(p2)).join() === 'fenwick-park-maisonette,canal-view-elder-wharf', (await visibleSlugs(p2)).join());
  await p2.reload({ waitUntil: 'networkidle0' });
  ok('URL params survive reload', (await visibleSlugs(p2)).join() === 'fenwick-park-maisonette,canal-view-elder-wharf');
  await p2.close();
  const p3 = await open('/rentals/properties/?type=castle&beds=99&sort=nonsense');
  ok('invalid URL params are ignored', (await visibleSlugs(p3)).length === 10 && await p3.evaluate(() => document.querySelector('input[name=type]:checked').value === ''));
  await p3.close();
  const p4 = await open('/rentals/index.html');
  await Promise.all([p4.waitForNavigation({ waitUntil: 'networkidle0' }), p4.click('.site-footer a[href$="properties/index.html?type=studio"]')]);
  ok('footer "Studios" link opens listings filtered to studios', (await visibleSlugs(p4)).length === 2 && (await visibleSlugs(p4)).every((s) => s.includes('studio') || s.includes('loft')));
  await p4.close();
}

// ---------- listings: card <-> pin linking ----------
{
  const page = await open('/rentals/properties/');
  await page.hover('.card[data-slug="marsh-row-cottage"]');
  ok('hovering a card highlights its pin', await page.evaluate(() => document.querySelector('.pin[data-slug="marsh-row-cottage"]').classList.contains('is-linked') && document.querySelectorAll('.pin.is-linked').length === 1));
  await page.hover('.page-head');
  ok('leaving the card clears the highlight', await page.evaluate(() => document.querySelectorAll('.pin.is-linked').length === 0));
  await page.hover('.pin[data-slug="copper-basin-one-bed"]');
  ok('hovering a pin highlights its card', await page.evaluate(() => document.querySelector('.card[data-slug="copper-basin-one-bed"]').classList.contains('is-linked')));
  await page.focus('.card[data-slug="ravens-quay-studio"] .card-title a');
  ok('keyboard focus on a card highlights its pin', await page.evaluate(() => document.querySelector('.pin[data-slug="ravens-quay-studio"]').classList.contains('is-linked')));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('.pin[data-slug="hollin-green-garden-flat"]');
  await page.waitForFunction(() => { const r = document.querySelector('.card[data-slug="hollin-green-garden-flat"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, { timeout: 4000 }).catch(() => {});
  const sel = await page.evaluate(() => {
    const card = document.querySelector('.card[data-slug="hollin-green-garden-flat"]');
    const r = card.getBoundingClientRect();
    const pop = document.getElementById('map-pop');
    return { selected: card.classList.contains('is-selected'), inView: r.top < innerHeight && r.bottom > 0, pop: !pop.hidden, title: document.getElementById('map-pop-title').textContent, link: document.getElementById('map-pop-link').getAttribute('href'), expanded: document.querySelector('.pin[data-slug="hollin-green-garden-flat"]').getAttribute('aria-expanded') };
  });
  ok('clicking a pin selects its card and scrolls it into view', sel.selected && sel.inView, JSON.stringify(sel));
  ok('clicking a pin opens the map summary with a link to the listing', sel.pop && sel.title === 'One-bed garden flat in Hollin Green' && sel.link.endsWith('hollin-green-garden-flat/index.html') && sel.expanded === 'true', JSON.stringify(sel));
  await page.keyboard.press('Escape');
  ok('Escape closes the summary and returns focus to the pin', await page.evaluate(() => document.getElementById('map-pop').hidden && document.activeElement.dataset.slug === 'hollin-green-garden-flat'));
  await page.focus('.pin[data-slug="quayside-penthouse"]');
  await page.keyboard.press('Enter');
  ok('a pin opens from the keyboard', await page.evaluate(() => !document.getElementById('map-pop').hidden && document.getElementById('map-pop-title').textContent.includes('penthouse')));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('.chip:nth-child(2)');
  ok('filtering out the open home closes its summary', await page.evaluate(() => document.getElementById('map-pop').hidden));
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('.card[data-slug="brook-terrace-hollin-green"] .card-art')]);
  ok('clicking anywhere on a card opens its detail page', page.url().endsWith('/properties/brook-terrace-hollin-green/index.html'), page.url());
  await page.close();
}

// ---------- listings: mobile list/map toggle ----------
{
  const page = await open('/rentals/properties/', { width: 390 });
  const vis = (sel) => page.$eval(sel, (e) => e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none');
  ok('mobile: list shown, map hidden, toggle visible', (await vis('.list-col')) && !(await vis('.map-col')) && (await vis('.view-toggle')));
  await page.click('.vt-btn[data-view=map]');
  ok('mobile: Map button shows the map and hides the list', (await vis('.map-col')) && !(await vis('.list-col')) && (await page.$eval('.vt-btn[data-view=map]', (b) => b.getAttribute('aria-pressed'))) === 'true');
  ok('mobile: pins are compact dots, prices kept for screen readers', await page.evaluate(() => { const p = document.querySelector('.pin'); const r = p.getBoundingClientRect(); return r.width <= 26 && p.getAttribute('aria-label').includes('£'); }));
  await page.click('.pin[data-slug="fenwick-park-maisonette"]');
  ok('mobile: tapping a pin shows the summary with a link', await page.evaluate(() => !document.getElementById('map-pop').hidden && document.getElementById('map-pop-link').getAttribute('href').includes('fenwick-park-maisonette')));
  await page.click('.vt-btn[data-view=list]');
  ok('mobile: List button brings the list back and closes the summary', (await vis('.list-col')) && !(await vis('.map-col')) && await page.evaluate(() => document.getElementById('map-pop').hidden));
  const navOpen = async () => page.$eval('#main-nav', (n) => getComputedStyle(n).display !== 'none');
  ok('mobile: nav collapsed behind Menu', !(await navOpen()));
  await page.click('.nav-toggle');
  ok('mobile: Menu opens the nav', (await navOpen()) && (await page.$eval('.nav-toggle', (b) => b.getAttribute('aria-expanded'))) === 'true');
  await page.keyboard.press('Escape');
  ok('mobile: Escape closes the nav', !(await navOpen()));
  await page.close();
}

// ---------- detail page: gallery + enquiry ----------
{
  const page = await open('/rentals/properties/elder-wharf-warehouse-loft/index.html');
  ok('detail: key facts include deposit (5 weeks), council tax band and EPC', await page.evaluate(() => { const t = document.querySelector('.keyfacts').textContent; return t.includes('£1,788') && t.includes('Council tax band') && t.includes('Energy rating (EPC)'); }));
  ok('detail: apply link carries the property', (await page.$eval('.side-card a.btn-primary', (a) => a.getAttribute('href'))) === '../../apply/index.html?property=elder-wharf-warehouse-loft');
  ok('detail: location mini-map rendered with an accessible label', await page.evaluate(() => document.querySelector('.minimap svg[role=img]').getAttribute('aria-label').includes('Elder Wharf')));
  await page.click('.thumb[data-show="2"]');
  ok('gallery: thumbnail shows the kitchen image', await page.evaluate(() => !document.querySelector('[data-shot="2"]').hidden && document.querySelector('[data-shot="0"]').hidden && document.querySelector('.thumb[data-show="2"]').getAttribute('aria-pressed') === 'true'));
  await page.keyboard.press('ArrowRight');
  ok('gallery: arrow key moves to the next image', await page.evaluate(() => !document.querySelector('[data-shot="3"]').hidden && document.activeElement.dataset.show === '3' && document.querySelector('[data-shot="3"] figcaption').textContent.startsWith('Shower room')));
  await page.click('#enquiry-form [data-submit]');
  ok('enquiry: empty submit lists 3 problems and focuses the summary', (await errorCount(page, 'enquiry-form')) === 3 && await page.evaluate(() => document.activeElement.matches('#enquiry-form [data-errors]')), String(await errorCount(page, 'enquiry-form')));
  ok('enquiry: invalid fields marked aria-invalid with message linked', await page.evaluate(() => { const el = document.getElementById('enquiry-form-email'); return el.getAttribute('aria-invalid') === 'true' && el.getAttribute('aria-describedby').includes('enquiry-form-email-error'); }));
  await page.type('#enquiry-form-name', 'Amara Okafor');
  await page.type('#enquiry-form-email', 'amara@example.com');
  await page.type('#enquiry-form-phone', '07700 900123');
  ok('enquiry: fixing a field clears its error', await page.evaluate(() => document.getElementById('enquiry-form-email').getAttribute('aria-invalid') === null));
  await page.select('#enquiry-form-viewingTime', 'Saturday morning');
  await page.type('#enquiry-form-message', 'Moving in March, two of us.');
  ok('enquiry: message counter updates', (await text(page, '[data-counter-for=message]')) === '27 / 600');
  await page.click('#enquiry-form [data-submit]');
  await page.waitForSelector('[data-success-for="enquiry-form"]:not([hidden])', { timeout: 5000 });
  ok('enquiry: demo success with reference and demo notice', await page.evaluate(() => { const s = document.querySelector('[data-success-for="enquiry-form"]'); return /^QW-E-/.test(s.querySelector('[data-ref]').textContent) && !s.querySelector('[data-demo-flag]').hidden && document.getElementById('enquiry-form').hidden; }));
  await wait(1000); // let the smooth scroll to the success message finish before clicking
  await page.click('[data-success-for="enquiry-form"] [data-reset]');
  const reset = await page.evaluate(() => [document.getElementById('enquiry-form').hidden, document.getElementById('enquiry-form-name').value, document.querySelector('[data-counter-for=message]').textContent]);
  ok('enquiry: "Send another" resets the form', reset[0] === false && reset[1] === '' && reset[2] === '0 / 600', JSON.stringify(reset));
  await page.close();
}

// ---------- application wizard ----------
{
  const page = await open('/rentals/apply/index.html?property=canal-view-elder-wharf');
  const step = () => page.$$eval('.step', (s) => s.findIndex((x) => !x.hidden));
  ok('apply: property preselected from ?property=', (await page.$eval('#apply-form-property', (e) => e.value)) === 'canal-view-elder-wharf');
  ok('apply: side card shows the chosen home', await page.evaluate(() => !document.querySelector('[data-prop="canal-view-elder-wharf"]').hidden && document.querySelector('[data-prop-none]').hidden));
  ok('apply: starts on step 1, Back hidden, stepper marks step 1', (await step()) === 0 && await page.evaluate(() => document.querySelector('[data-back]').hidden && document.querySelector('.stepper li[aria-current=step]').dataset.stepIndex === '0'));
  await page.click('[data-next]');
  ok('apply step 1: missing date, stay and adults block Continue', (await step()) === 0 && (await errorCount(page, 'apply-form')) === 3, String(await errorCount(page, 'apply-form')));
  await setVal(page, '#apply-form-moveIn', dateIn(-1));
  await page.select('#apply-form-plannedStay', '1–2 years');
  await page.type('#apply-form-adults', '9');
  await page.click('[data-next]');
  ok('apply step 1: past date and out-of-range adults rejected', (await text(page, '[data-field=moveIn] .field-error')).includes('tomorrow') && (await text(page, '[data-field=adults] .field-error')).includes('1 to 8'));
  await setVal(page, '#apply-form-moveIn', dateIn(20));
  await setVal(page, '#apply-form-adults', '2');
  await page.click('[data-next]');
  ok('apply: valid step 1 moves to step 2', (await step()) === 1 && await page.evaluate(() => !document.querySelector('[data-back]').hidden && document.querySelector('.stepper li.is-done') !== null));
  await page.type('#apply-form-firstName', 'Jonah');
  await page.type('#apply-form-lastName', 'Reyes');
  await page.type('#apply-form-email', 'jonah@example');
  await page.type('#apply-form-phone', '12345');
  await page.type('#apply-form-currentAddress', '14 Sample Road');
  await page.type('#apply-form-currentPostcode', 'NOTAPC');
  await page.select('#apply-form-timeAtAddress', '1–3 years');
  await page.click('[data-next]');
  const errs2 = await page.$$eval('#apply-form [data-errors] li', (l) => l.map((x) => x.textContent));
  ok('apply step 2: bad email, phone and postcode rejected', (await step()) === 1 && errs2.length === 3, `step ${await step()}: ${errs2.join(' | ')}`);
  await setVal(page, '#apply-form-email', 'jonah@example.com');
  await setVal(page, '#apply-form-phone', '+44 7700 900456');
  await setVal(page, '#apply-form-currentPostcode', 'e14 2ab');
  await page.click('[data-back]');
  const back = [await step(), await page.$eval('#apply-form-adults', (e) => e.value), await page.$eval('#apply-form-plannedStay', (e) => e.value)];
  ok('apply: Back returns to step 1 with answers kept', back[0] === 0 && back[1] === '2' && back[2] === '1–2 years', JSON.stringify(back));
  await page.click('[data-next]');
  ok('apply: forward again keeps step 2 answers', (await step()) === 1 && (await page.$eval('#apply-form-firstName', (e) => e.value)) === 'Jonah');
  await page.click('[data-next]');
  ok('apply: step 3 reached', (await step()) === 2);
  await page.select('#apply-form-employment', 'Employed full time');
  await page.type('#apply-form-employer', 'Northgate Studio');
  await page.type('#apply-form-income', '48,000');
  ok('apply: income below 30× rent shows guideline and guarantor note', await page.evaluate(() => { const a = document.getElementById('afford'); return !a.hidden && a.textContent.includes('£63,000') && a.textContent.includes('guarantor') && !a.classList.contains('is-ok'); }));
  await setVal(page, '#apply-form-income', '72000');
  ok('apply: income above guideline is confirmed', await page.evaluate(() => document.getElementById('afford').classList.contains('is-ok')));
  await page.click('[data-next]');
  ok('apply: step 4 (references) reached', (await step()) === 3);
  await page.type('#apply-form-landlordEmail', 'not-an-email');
  await page.click('[data-next]');
  ok('apply step 4: optional landlord email still validated; referee required', (await step()) === 3 && (await errorCount(page, 'apply-form')) === 3);
  await setVal(page, '#apply-form-landlordEmail', '');
  await page.type('#apply-form-refereeName', 'Priya Shah');
  await page.type('#apply-form-refereeEmail', 'priya@example.com');
  await page.click('[data-next]');
  ok('apply: step 5 (declarations) reached', (await step()) === 4);
  ok('apply: right-to-rent declaration is worded as the applicant\'s own', (await text(page, '[data-field=rightToRent] label')).includes('This is my own declaration'));
  await page.click('#apply-form-referencing');
  await page.click('[data-next]');
  const errs5 = await page.$$eval('#apply-form [data-errors] li', (l) => l.map((x) => x.textContent));
  ok('apply step 5: unticked right-to-rent and accuracy boxes block review', (await step()) === 4 && errs5.length === 2 && (await text(page, '[data-field=rightToRent] .field-error')).includes('right-to-rent'), `step ${await step()}: ${errs5.join(' | ')}`);
  await page.click('#apply-form-rightToRent');
  await page.click('#apply-form-accurate');
  await page.click('[data-next]');
  ok('apply: review step shows submit instead of Continue', (await step()) === 5 && await page.evaluate(() => !document.querySelector('[data-submit]').hidden && document.querySelector('[data-next]').hidden));
  const review = await page.$eval('#review', (e) => e.textContent);
  ok('apply review: shows property, name, formatted income and declarations', review.includes('Canal-view flat at Lockside House') && review.includes('Jonah') && review.includes('£72,000') && review.includes('Confirmed') && review.includes('Not given'), review.slice(0, 300));
  await page.click('.review-block:nth-child(2) .review-head button');
  ok('apply review: Edit jumps to that step', (await step()) === 1);
  await setVal(page, '#apply-form-firstName', 'Jonah Lee');
  for (let i = 0; i < 4; i++) await page.click('[data-next]');
  ok('apply review: edited answer appears after returning', (await step()) === 5 && (await page.$eval('#review', (e) => e.textContent)).includes('Jonah Lee'));
  await page.click('[data-submit]');
  await page.waitForSelector('[data-success-for="apply-form"]:not([hidden])', { timeout: 5000 });
  ok('apply: demo submit shows reference, email and demo notice', await page.evaluate(() => { const s = document.querySelector('[data-success-for="apply-form"]'); return /^QW-A-/.test(s.querySelector('[data-ref]').textContent) && s.querySelector('[data-sent-email]').textContent === 'jonah@example.com' && !s.querySelector('[data-demo-flag]').hidden && document.querySelector('.stepper').hidden; }));
  await page.close();
  const p2 = await open('/rentals/apply/');
  ok('apply without ?property=: nothing preselected, prompt shown', await p2.evaluate(() => document.getElementById('apply-form-property').value === '' && !document.querySelector('[data-prop-none]').hidden));
  await p2.select('#apply-form-property', 'marsh-row-cottage');
  ok('apply: choosing a home updates the side card', await p2.evaluate(() => !document.querySelector('[data-prop="marsh-row-cottage"]').hidden));
  await p2.close();
  const p3 = await open('/rentals/apply/?property=not-a-home');
  ok('apply: unknown ?property= is ignored', await p3.evaluate(() => document.getElementById('apply-form-property').value === ''));
  await p3.close();
}

// ---------- tenants: maintenance request ----------
async function fillRepair(page, { photos = true } = {}) {
  await page.type('#repair-form-address', 'Flat 3, 12 Sample Street');
  await page.type('#repair-form-postcode', 'E3 4QW');
  await page.select('#repair-form-category', 'Plumbing or leak');
  await page.click('label.choice[data-value="urgent"]');
  await page.type('#repair-form-description', 'Water dripping through the kitchen ceiling since last night.');
  if (photos) await (await page.$('#repair-form-photos')).uploadFile(photo1);
  await page.click('[data-field=access] label.choice:nth-child(2)');
  await page.type('#repair-form-name', 'Sam Patel');
  await page.type('#repair-form-email', 'sam@example.com');
  await page.type('#repair-form-phone', '020 7946 0123');
}
{
  const page = await open('/rentals/tenants/index.html');
  await page.click('#repair-form [data-submit]');
  ok('repair: empty submit lists every required field (9)', (await errorCount(page, 'repair-form')) === 9, String(await errorCount(page, 'repair-form')));
  await page.click('label.choice[data-value="emergency"]');
  ok('repair: choosing Emergency shows the call-now notice', await page.evaluate(() => !document.getElementById('emergency-callout').hidden));
  await page.click('label.choice[data-value="routine"]');
  ok('repair: choosing Routine hides it again', await page.evaluate(() => document.getElementById('emergency-callout').hidden));
  const input = await page.$('#repair-form-photos');
  await input.uploadFile(textFile);
  ok('repair: non-image file rejected with a message', (await text(page, '[data-field=photos] .field-error')).includes("isn't a photo") && (await page.$$('[data-thumbs] li')).length === 0);
  await input.uploadFile(photo1, photo2);
  ok('repair: two photos show as thumbnails', (await page.$$('[data-thumbs] li')).length === 2);
  await page.click('[data-thumbs] li button');
  ok('repair: a photo can be removed', (await page.$$('[data-thumbs] li')).length === 1);
  await page.type('#repair-form-description', 'Leak');
  await page.click('#repair-form [data-submit]');
  ok('repair: too-short description asks for more detail', (await text(page, '[data-field=description] .field-error')).includes('at least 15'));
  await setVal(page, '#repair-form-description', '');
  await page.evaluate(() => { document.querySelectorAll('[data-thumbs] button').forEach((b) => b.click()); });
  await fillRepair(page);
  await page.click('#repair-form [data-submit]');
  await page.waitForSelector('[data-success-for="repair-form"]:not([hidden])', { timeout: 5000 });
  ok('repair: demo submit shows reference and demo notice', await page.evaluate(() => { const s = document.querySelector('[data-success-for="repair-form"]'); return /^QW-R-/.test(s.querySelector('[data-ref]').textContent) && !s.querySelector('[data-demo-flag]').hidden; }));
  await wait(1000);
  await page.click('[data-success-for="repair-form"] [data-reset]');
  ok('repair: "Send another" clears fields and photos', await page.evaluate(() => document.getElementById('repair-form-address').value === '' && document.querySelectorAll('[data-thumbs] li').length === 0));
  await page.close();
}

// ---------- landlords: valuation ----------
{
  const page = await open('/rentals/landlords/index.html');
  ok('landlords: three packages with fees', (await page.$$eval('.package .package-fee strong', (e) => e.map((x) => x.textContent))).join() === '8%,10%,14%');
  await page.click('.package [data-package="Fully managed"]');
  ok('landlords: package button preselects that service in the form', (await page.$eval('#valuation-form input[name=service]:checked', (e) => e.value)) === 'Fully managed');
  await page.click('#valuation-form [data-submit]');
  ok('valuation: empty submit lists 8 problems', (await errorCount(page, 'valuation-form')) === 8, String(await errorCount(page, 'valuation-form')));
  await page.type('#valuation-form-address', '7 Example Mews');
  await page.type('#valuation-form-postcode', 'E2 7QX');
  await page.select('#valuation-form-propertyType', 'House');
  await page.type('#valuation-form-bedrooms', '3');
  await page.select('#valuation-form-status', 'Empty now');
  await page.type('#valuation-form-name', 'Helen Marsh');
  await page.type('#valuation-form-email', 'helen@example.com');
  await page.type('#valuation-form-phone', '07700900789');
  await page.click('#valuation-form [data-submit]');
  await page.waitForSelector('[data-success-for="valuation-form"]:not([hidden])', { timeout: 5000 });
  ok('valuation: demo submit shows reference and demo notice', await page.evaluate(() => { const s = document.querySelector('[data-success-for="valuation-form"]'); return /^QW-V-/.test(s.querySelector('[data-ref]').textContent) && !s.querySelector('[data-demo-flag]').hidden; }));
  await page.close();
}

// ---------- backend: repair form against a real endpoint (200 and 500) ----------
for (const [status, expectOk] of [[200, true], [500, false]]) {
  build({ MAINTENANCE_ENDPOINT: `/api/repair?status=${status}` });
  const before = received.length;
  const page = await open('/rentals/tenants/index.html');
  await fillRepair(page);
  await page.click('#repair-form [data-submit]');
  if (expectOk) {
    await page.waitForSelector('[data-success-for="repair-form"]:not([hidden])', { timeout: 5000 });
    const req = received[received.length - 1];
    ok('repair backend 200: success shown without the demo notice', await page.evaluate(() => document.querySelector('[data-success-for="repair-form"] [data-demo-flag]').hidden));
    ok('repair backend 200: one multipart request with the photo received', received.length === before + 1 && req.path === '/api/repair' && req.type.startsWith('multipart/form-data') && req.size > 900, JSON.stringify(req));
  } else {
    await page.waitForSelector('#repair-form [data-send-error]:not([hidden])', { timeout: 5000 });
    ok('repair backend 500: error shown, entries and photo kept, button re-enabled', await page.evaluate(() => document.getElementById('repair-form-name').value === 'Sam Patel' && !document.querySelector('#repair-form [data-submit]').disabled && document.querySelectorAll('[data-thumbs] li').length === 1 && !document.getElementById('repair-form').hidden));
  }
  await page.close();
}
build({ APPLY_ENDPOINT: '/api/apply?status=200' });
{
  // the wizard uses the same send path; check its request reaches the backend too
  const before = received.length;
  const page = await open('/rentals/apply/?property=ravens-quay-studio');
  await setVal(page, '#apply-form-moveIn', dateIn(10));
  await page.select('#apply-form-plannedStay', 'Under a year');
  await page.type('#apply-form-adults', '1');
  await page.click('[data-next]');
  for (const [id, v] of [['firstName', 'Lea'], ['lastName', 'Brandt'], ['email', 'lea@example.com'], ['phone', '07700 900321'], ['currentAddress', '2 Sample Close'], ['currentPostcode', 'N1 9GU']]) await page.type(`#apply-form-${id}`, v);
  await page.select('#apply-form-timeAtAddress', 'More than 3 years');
  await page.click('[data-next]');
  await page.select('#apply-form-employment', 'Student');
  await page.type('#apply-form-income', '0');
  await page.click('[data-next]');
  await page.type('#apply-form-refereeName', 'Dr Ola Ade');
  await page.type('#apply-form-refereeEmail', 'ola@example.com');
  await page.click('[data-next]');
  for (const id of ['rightToRent', 'referencing', 'accurate']) await page.click(`#apply-form-${id}`);
  await page.click('[data-next]');
  await page.click('[data-submit]');
  await page.waitForSelector('[data-success-for="apply-form"]:not([hidden])', { timeout: 5000 });
  const req = received[received.length - 1];
  ok('apply backend 200: application posted as multipart, demo notice hidden', received.length === before + 1 && req.path === '/api/apply' && req.type.startsWith('multipart/form-data') && await page.evaluate(() => document.querySelector('[data-success-for="apply-form"] [data-demo-flag]').hidden), JSON.stringify(req));
  await page.close();
}
build();

// ---------- 404 + reduced motion ----------
{
  const nf = await open('/rentals/no-such-home/');
  ok('404 page served for an unknown URL', await nf.evaluate(() => document.querySelector('h1').textContent.includes("isn't here")));
  await nf.close();
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(base + '/rentals/properties/', { waitUntil: 'networkidle0' });
  ok('reduced motion: transitions switched off', await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.card')).transitionDuration) < 0.001 && getComputedStyle(document.documentElement).scrollBehavior !== 'smooth'));
  await page.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
writeFileSync(join(here, 'last-run-rentals.json'), JSON.stringify({ at: new Date().toISOString(), passed: results.length - failed.length, total: results.length, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
