// End-to-end checks for the three demos. Run: npm test (or DEMO_DEPS=/path node run-tests.mjs)
// Builds each site, serves it locally, drives it in headless Chromium and rebuilds demo mode at the end.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { start, received } from './server.mjs';
import { launch } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '  -> ' + detail : ''}`); };
const build = (site, env = {}) => execFileSync('node', ['build.mjs'], { cwd: join(root, site), env: { ...process.env, ...env }, stdio: 'pipe' });

// sample upload files
const tmp = mkdtempSync(join(tmpdir(), 'demo-'));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photo1 = join(tmp, 'kitchen.png'); writeFileSync(photo1, png);
const photo2 = join(tmp, 'bathroom.png'); writeFileSync(photo2, png);
const textFile = join(tmp, 'notes.txt'); writeFileSync(textFile, 'not an image');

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
const tomorrowPlus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };
const setDate = (page, sel, v) => page.$eval(sel, (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, v);

function htmlFiles(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p));
    else if (f.endsWith('.html') && f !== '404.html') out.push(p);
  }
  return out;
}

// ---------- generic page checks for every page of every site ----------
for (const site of ['cleaning', 'portfolio', 'homepage']) build(site);
for (const site of ['cleaning', 'portfolio', 'homepage']) {
  const dist = join(root, site, 'dist');
  for (const file of htmlFiles(dist)) {
    const rel = relative(dist, file).replace(/\\/g, '/');
    const path = `/${site}/${rel}`;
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
        const unlabeled = Array.from(document.querySelectorAll('input:not([type=hidden]), select, textarea')).filter((el) => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')).map((el) => el.name);
        return { broken, unlabeled, h1: document.querySelectorAll('h1').length, overflow: document.documentElement.scrollWidth - window.innerWidth, title: document.title, desc: !!document.querySelector('meta[name=description]')?.content };
      });
      const tag = `${path} @${width}`;
      if (width === 1366) {
        ok(`${tag}: no broken internal links`, info.broken.length === 0, info.broken.join(', '));
        ok(`${tag}: every field has a label`, info.unlabeled.length === 0, info.unlabeled.join(', '));
        ok(`${tag}: exactly one h1, title and description`, info.h1 === 1 && info.title && info.desc, JSON.stringify(info));
      }
      ok(`${tag}: no console errors`, errors.length === 0, errors.join(' | '));
      ok(`${tag}: no horizontal overflow`, info.overflow <= 0, `overflow ${info.overflow}px`);
      await page.close();
    }
  }
}

// ---------- cleaning: quote form in demo mode ----------
{
  const page = await open('/cleaning/quote/index.html?service=home&area=dandenong');
  ok('quote: service and suburb prefilled from link', await page.evaluate(() => document.querySelector('input[name=service]:checked').value === 'home' && document.getElementById('suburb').value === 'dandenong' && document.getElementById('postcode').value === '3175'));
  await page.click('#submit-btn');
  const errs = await page.$$eval('#form-errors li', (l) => l.length);
  ok('quote: empty submit lists missing fields and focuses summary', errs >= 5 && (await page.evaluate(() => document.activeElement.id === 'form-errors')), `errors ${errs}`);
  await page.click('label.pick:nth-child(2)');
  ok('quote: switching to office shows floor-area field and office property types', await page.evaluate(() => !document.querySelector('[data-size=area]').hidden && document.querySelector('[data-size=rooms]').hidden && Array.from(document.getElementById('propertyType').options).some((o) => o.value === 'Clinic or studio')));
  await page.click('label.pick:nth-child(1)');
  await page.select('#propertyType', 'House');
  await setDate(page, '#date', yesterday());
  await page.click('#submit-btn');
  ok('quote: past date rejected', (await page.$eval('[data-error-for=date]', (e) => e.textContent)).includes('tomorrow'));
  await setDate(page, '#date', tomorrowPlus(3));
  const input = await page.$('#photos');
  await input.uploadFile(textFile);
  ok('quote: non-image file rejected', (await page.$eval('[data-error-for=photos]', (e) => e.textContent)).includes('not a JPG'));
  await input.uploadFile(photo1, photo2);
  ok('quote: two photos show as thumbnails', (await page.$$('#thumbs li')).length === 2);
  await page.click('#thumbs li button');
  ok('quote: photo can be removed', (await page.$$('#thumbs li')).length === 1);
  await page.type('#notes', 'Two cats, please keep the laundry door closed.');
  ok('quote: character counter updates', (await page.$eval('#notes-count', (e) => e.textContent)).startsWith('46'));
  await page.type('#name', 'Sam Taylor');
  await page.type('#phone', '0412 345');
  await page.type('#email', 'sam@example');
  await page.click('#submit-btn');
  ok('quote: bad phone and email rejected', (await page.$eval('[data-error-for=phone]', (e) => e.textContent)) && (await page.$eval('[data-error-for=email]', (e) => e.textContent)));
  await page.type('#phone', ' 678');
  await page.type('#email', '.com');
  await page.click('#consent');
  ok('quote: summary reflects entries', await page.evaluate(() => document.querySelector('[data-sum=service]').textContent === 'Home cleaning' && document.querySelector('[data-sum=photos]').textContent === '1 added' && document.querySelector('[data-sum=where]').textContent.includes('Dandenong')));
  await page.click('#submit-btn');
  await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
  ok('quote: demo submit shows success with reference and demo flag', await page.evaluate(() => /^FN-/.test(document.getElementById('ref').textContent) && !document.getElementById('demo-flag').hidden && document.getElementById('sent-email').textContent === 'sam@example.com'));
  await page.click('#another');
  ok('quote: "Request another" resets the form', await page.evaluate(() => document.getElementById('success').hidden && document.getElementById('name').value === '' && document.querySelectorAll('#thumbs li').length === 0));
  await page.close();
}

// ---------- cleaning: quote form against a backend (success and failure) ----------
async function fillQuote(page) {
  await page.click('label.pick:nth-child(4)');
  await page.select('#propertyType', 'Car park');
  await page.type('#siteArea', '600');
  await setDate(page, '#date', tomorrowPlus(5));
  await page.select('#suburb', 'frankston');
  await (await page.$('#photos')).uploadFile(photo1);
  await page.type('#name', 'Priya Nair');
  await page.type('#phone', '+61 3 5550 0199');
  await page.type('#email', 'priya@example.com');
  await page.click('#consent');
}
for (const [status, expectOk] of [[200, true], [500, false]]) {
  build('cleaning', { QUOTE_ENDPOINT: `/api/quote?status=${status}` });
  const before = received.length;
  const page = await open('/cleaning/quote/index.html');
  await fillQuote(page);
  await page.click('#submit-btn');
  if (expectOk) {
    await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
    const req = received[received.length - 1];
    ok('quote backend 200: success shown, demo flag hidden', await page.evaluate(() => document.getElementById('demo-flag').hidden));
    ok('quote backend 200: multipart request with photo received', received.length === before + 1 && req.type.startsWith('multipart/form-data') && req.size > 1000, JSON.stringify(req));
  } else {
    await page.waitForSelector('#send-error:not([hidden])', { timeout: 5000 });
    ok('quote backend 500: error shown, entries kept, button re-enabled', await page.evaluate(() => document.getElementById('name').value === 'Priya Nair' && !document.getElementById('submit-btn').disabled && document.querySelectorAll('#thumbs li').length === 1));
  }
  await page.close();
}
build('cleaning');

// ---------- cleaning: SEO files ----------
{
  const page = await open('/cleaning/');
  const seo = await page.evaluate(async () => {
    const sm = await (await fetch('/cleaning/sitemap.xml')).text();
    const robots = await (await fetch('/cleaning/robots.txt')).text();
    const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent)['@type']);
    return { urls: (sm.match(/<loc>/g) || []).length, robots: robots.includes('Sitemap:'), ld };
  });
  ok('cleaning SEO: sitemap lists 10 pages, robots points to it', seo.urls === 10 && seo.robots, JSON.stringify(seo));
  ok('cleaning SEO: LocalBusiness and FAQ structured data on home', seo.ld.includes('HouseCleaningService') && seo.ld.includes('FAQPage'), seo.ld.join(','));
  const area = await open('/cleaning/areas/berwick/index.html');
  ok('cleaning area page: title and h1 name the town', await area.evaluate(() => document.title.includes('Berwick') && document.querySelector('h1').textContent.includes('Berwick 3806')));
  const nf = await open('/cleaning/no-such-page/');
  ok('cleaning 404 page served for unknown URL', await nf.evaluate(() => document.querySelector('h1').textContent.includes("isn't here")));
  await Promise.all([page.close(), area.close(), nf.close()]);
}

// ---------- portfolio ----------
{
  const ctx = browser.defaultBrowserContext();
  await ctx.overridePermissions(base, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const page = await open('/portfolio/');
  await page.click('.filter[data-filter=brand]');
  ok('portfolio: brand filter shows 2 projects', (await page.$$eval('.work-row', (r) => r.filter((x) => !x.hidden).length)) === 2);
  ok('portfolio: preview follows the first visible project', await page.evaluate(() => document.querySelector('.preview-item.is-shown').dataset.preview === 'quill-and-quarry'));
  await page.hover('.work-row:not([hidden]):nth-of-type(6) .work-link');
  ok('portfolio: hovering a row swaps the preview', await page.evaluate(() => document.querySelector('.preview-item.is-shown').dataset.preview === 'saltpan-studio'));
  await page.click('.filter[data-filter=all]');
  ok('portfolio: all filter shows 6', (await page.$$eval('.work-row', (r) => r.filter((x) => !x.hidden).length)) === 6);
  await page.click('[data-theme-toggle]');
  await page.reload({ waitUntil: 'networkidle0' });
  ok('portfolio: dark theme persists after reload', await page.evaluate(() => document.documentElement.dataset.theme === 'dark'));
  await page.click('[data-theme-toggle]');
  await page.click('[data-copy]');
  await new Promise((r) => setTimeout(r, 200));
  ok('portfolio: copy email confirms', (await page.$eval('.copy-status', (e) => e.textContent)) === 'Email copied');
  await page.click('#c-submit');
  ok('portfolio contact: empty submit shows 4 errors', (await page.$$eval('.err', (e) => e.filter((x) => x.textContent).length)) === 4);
  await page.type('#c-name', 'Arjun Mehta');
  await page.type('#c-email', 'arjun@example.com');
  await page.select('#c-type', 'Website');
  await page.type('#c-msg', 'I need a portfolio site for my architecture work, launching in March.');
  await page.click('#c-submit');
  await page.waitForFunction(() => document.getElementById('c-status').textContent.length > 0, { timeout: 5000 });
  ok('portfolio contact: demo submit confirms and resets', await page.evaluate(() => document.getElementById('c-status').textContent.startsWith('Thanks, Arjun') && document.getElementById('c-name').value === ''));
  await page.close();
  build('portfolio', { CONTACT_ENDPOINT: '/api/contact?status=500' });
  const p2 = await open('/portfolio/');
  await p2.type('#c-name', 'Arjun Mehta'); await p2.type('#c-email', 'arjun@example.com'); await p2.select('#c-type', 'Website'); await p2.type('#c-msg', 'I need a portfolio site for my architecture work.');
  await p2.click('#c-submit');
  await p2.waitForFunction(() => document.getElementById('c-status').classList.contains('is-error'), { timeout: 5000 });
  ok('portfolio contact: backend failure shows error and keeps entries', await p2.evaluate(() => document.getElementById('c-name').value === 'Arjun Mehta'));
  await p2.close();
  build('portfolio');
  const c = await open('/portfolio/work/fieldkit/index.html');
  ok('portfolio case study: next/previous links point to neighbours', await c.evaluate(() => document.querySelector('a[rel=next]').href.includes('saltpan-studio') && document.querySelector('a[rel=prev]').href.includes('monsoon-table')));
  await c.close();
}

// ---------- homepage ----------
{
  const page = await open('/homepage/');
  await page.click('.assign-btn[data-tech=imran]');
  ok('homepage board: job lands in Imran\'s lane, booking box closes, toast explains', await page.evaluate(() => document.querySelector('[data-lane=imran] .job') && document.getElementById('unassigned').hidden && document.getElementById('board-toast').textContent.startsWith('Assigned to Imran')));
  await page.click('#board-reset');
  ok('homepage board: reset restores the demo', await page.evaluate(() => !document.getElementById('unassigned').hidden && !document.querySelector('[data-lane=imran] .job')));
  await page.click('.assign-btn[data-tech=salma]');
  ok('homepage board: job sorted by time in Salma\'s lane', await page.evaluate(() => Array.from(document.querySelectorAll('[data-lane=salma] .job-time')).map((e) => e.textContent).join(',') === '10:30,12:00,15:00'));
  await page.click('#ux-toggle');
  ok('homepage notes: toggle opens panel and shows 6 pins', await page.evaluate(() => !document.getElementById('ux-panel').hidden && Array.from(document.querySelectorAll('.ux-pin')).filter((p) => getComputedStyle(p).display !== 'none').length === 6));
  await page.click('.ux-pin[data-note="4"]');
  ok('homepage notes: pin highlights its note', await page.evaluate(() => document.getElementById('ux-note-4').classList.contains('is-current')));
  await page.keyboard.press('Escape');
  ok('homepage notes: Escape closes panel', await page.evaluate(() => document.getElementById('ux-panel').hidden));
  await page.click('.plan:not(.plan-featured) [data-plan]');
  ok('homepage pricing: choosing Starter carries into the form', await page.evaluate(() => document.getElementById('plan').value === 'Starter'));
  await page.click('#s-submit');
  ok('homepage signup: empty submit shows 3 errors', (await page.$$eval('.err', (e) => e.filter((x) => x.textContent).length)) === 3);
  await page.type('#s-business', 'CoolFix Services');
  await page.type('#s-contact', '98200 12345');
  await page.select('#s-size', '2–5 technicians');
  await page.click('#s-submit');
  await page.waitForFunction(() => document.getElementById('s-msg').classList.contains('is-ok'), { timeout: 5000 });
  ok('homepage signup: demo submit confirms with plan and business', await page.evaluate(() => document.getElementById('s-msg').textContent.includes('Starter trial for CoolFix Services')));
  await page.close();
  build('homepage', { SIGNUP_ENDPOINT: '/api/signup?status=503' });
  const p2 = await open('/homepage/');
  await p2.type('#s-business', 'CoolFix'); await p2.type('#s-contact', 'owner@coolfix.in'); await p2.select('#s-size', 'Just me');
  await p2.click('#s-submit');
  await p2.waitForFunction(() => document.getElementById('s-msg').classList.contains('is-error'), { timeout: 5000 });
  ok('homepage signup: backend failure shows error and keeps entries', await p2.evaluate(() => document.getElementById('s-business').value === 'CoolFix'));
  await p2.close();
  build('homepage');
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'last-run.json'), JSON.stringify({ at: new Date().toISOString(), passed: results.length - failed.length, total: results.length, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
