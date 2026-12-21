// End-to-end checks for the retouch demo. Run: DEMO_DEPS=/path node run-retouch.mjs
// Builds the site, serves it locally, drives it in headless Chromium and rebuilds demo mode at the end.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, readdirSync, statSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { start, received } from './server.mjs';
import { launch } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '  -> ' + detail : ''}`); };
const build = (env = {}) => execFileSync('node', ['build.mjs'], { cwd: join(root, 'retouch'), env: { ...process.env, ORDER_ENDPOINT: '', TIME_SCALE: '', ...env }, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// sample upload files
const tmp = mkdtempSync(join(tmpdir(), 'retouch-'));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photos = ['saree-front.png', 'saree-back.png', 'blouse-detail.png', 'model-full.png'].map((n) => { const p = join(tmp, n); writeFileSync(p, png); return p; });
const textFile = join(tmp, 'brief.txt'); writeFileSync(textFile, 'not an image');
const bigFile = join(tmp, 'huge-scan.jpg'); writeFileSync(bigFile, Buffer.alloc(26 * 1024 * 1024));
const downloads = mkdtempSync(join(tmpdir(), 'retouch-dl-'));

const server = await start();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launch();

async function open(path, { width = 1366, errors, external } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: width < 600 ? 844 : 900 });
  page.on('pageerror', (e) => errors && errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors && errors.push(m.text()));
  page.on('request', (r) => { const u = r.url(); if (external && !u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  await page.goto(base + path, { waitUntil: 'networkidle0' });
  return page;
}
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.trim());
const visible = (page, sel) => page.$eval(sel, (e) => !e.closest('[hidden]') && getComputedStyle(e).display !== 'none');

function htmlFiles(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p));
    else if (f.endsWith('.html') && f !== '404.html') out.push(p);
  }
  return out;
}

// ---------- every page at desktop and mobile width ----------
build();
const dist = join(root, 'retouch', 'dist');
const pages = htmlFiles(dist);
ok('build: 7 pages generated (home, 3 services, order, track, social)', pages.length === 7, pages.map((p) => relative(dist, p)).join(', '));
for (const file of pages) {
  const rel = relative(dist, file).replace(/\\/g, '/');
  const path = `/retouch/${rel}`;
  for (const width of [1366, 390]) {
    const errors = [];
    const external = [];
    const page = await open(path, { width, errors, external });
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
      return {
        broken, unlabeled, dupIds,
        h1: document.querySelectorAll('h1').length,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        title: document.title,
        desc: !!document.querySelector('meta[name=description]')?.content,
        canonical: document.querySelector('link[rel=canonical]')?.href || '',
        og: !!document.querySelector('meta[property="og:title"]') && !!document.querySelector('meta[property="og:description"]'),
        demoBar: !!document.querySelector('.demo-bar') && document.querySelector('.demo-bar').textContent.includes('Concept demo'),
        font: document.fonts.check('16px "Schibsted Grotesk"')
      };
    });
    const tag = `${path} @${width}`;
    if (width === 1366) {
      ok(`${tag}: no broken internal links`, info.broken.length === 0, info.broken.join(', '));
      ok(`${tag}: every field has a label`, info.unlabeled.length === 0, info.unlabeled.join(', '));
      ok(`${tag}: one h1, title, description, canonical, og tags, demo notice`, info.h1 === 1 && info.title && info.desc && info.canonical.startsWith('https://muhammedyusufziyansiz-source.github.io/freelancer-demos/retouch/') && info.og && info.demoBar, JSON.stringify(info));
      ok(`${tag}: no duplicate element ids`, info.dupIds.length === 0, info.dupIds.slice(0, 5).join(', '));
      ok(`${tag}: only same-origin requests (self-hosted font, no CDN)`, external.length === 0 && info.font, external.join(', '));
    }
    ok(`${tag}: no console errors`, errors.length === 0, errors.join(' | '));
    ok(`${tag}: no horizontal overflow`, info.overflow <= 0, `overflow ${info.overflow}px`);
    await page.close();
  }
}
{
  const page = await open('/retouch/order/index.html', { width: 360 });
  ok('order page @360: no horizontal overflow', (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  await page.close();
}

// ---------- SEO files and structured data ----------
{
  const page = await open('/retouch/');
  const seo = await page.evaluate(async () => {
    const sm = await (await fetch('/retouch/sitemap.xml')).text();
    const robots = await (await fetch('/retouch/robots.txt')).text();
    const fav = (await fetch('/retouch/assets/favicon.svg')).ok;
    const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent));
    return { urls: (sm.match(/<loc>/g) || []).length, robots: robots.includes('Sitemap: https://muhammedyusufziyansiz-source.github.io/freelancer-demos/retouch/sitemap.xml'), fav, types: ld.map((o) => o['@type']), faqCount: (ld.find((o) => o['@type'] === 'FAQPage') || { mainEntity: [] }).mainEntity.length };
  });
  ok('SEO: sitemap lists 7 pages, robots points to it, favicon served', seo.urls === 7 && seo.robots && seo.fav, JSON.stringify(seo));
  ok('SEO: ProfessionalService and FAQPage (6 questions) structured data on home', seo.types.includes('ProfessionalService') && seo.types.includes('FAQPage') && seo.faqCount === 6, JSON.stringify(seo));
  ok('home: three services, each with a before/after slider', (await page.$$('.service-card [data-ba] [role=slider]')).length === 3);
  ok('home: pricing shows 9 packages in INR', await page.evaluate(() => document.querySelectorAll('.rates tbody tr').length === 9 && document.querySelector('.rates td.num').textContent.startsWith('₹')));
  const svc = await open('/retouch/services/real-estate-photo-editing/index.html');
  const sld = await svc.evaluate(() => Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent)).find((o) => o['@type'] === 'Service'));
  ok('service page: Service structured data with 3 INR offers', sld && sld.offers.length === 3 && sld.offers.every((o) => o.priceCurrency === 'INR'), JSON.stringify(sld));
  ok('service page: package buttons link into the order flow with service and package', await svc.evaluate(() => Array.from(document.querySelectorAll('.package a')).map((a) => new URL(a.href).search).join('|') === '?service=property&package=basic|?service=property&package=standard|?service=property&package=premium'));
  const nf = await open('/retouch/no-such-page/');
  ok('404 page served for unknown URL', await nf.evaluate(() => document.querySelector('h1').textContent.includes("isn't here")));
  await Promise.all([page.close(), svc.close(), nf.close()]);
}

// ---------- before/after slider: drag and keyboard ----------
{
  const page = await open('/retouch/');
  const fig = '.service-card:nth-child(2) [data-ba]';
  await page.$eval(fig, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await sleep(100);
  const box = await (await page.$(`${fig} .ba-frame`)).boundingBox();
  const handle = `${fig} .ba-handle`;
  ok('slider: starts at 50 with slider role and value text', await page.$eval(handle, (h) => h.getAttribute('role') === 'slider' && h.getAttribute('aria-valuenow') === '50' && h.getAttribute('aria-valuetext') === '50% before, 50% after'));
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();
  const dragged = await page.$eval(handle, (h) => Number(h.getAttribute('aria-valuenow')));
  const clip = await page.$eval(`${fig} .ba-before`, (e) => getComputedStyle(e).clipPath);
  ok('slider: dragging to 20% moves divider and clips the before image', Math.abs(dragged - 20) <= 2 && /inset/.test(clip), `value ${dragged}, clip ${clip}`);
  ok('slider: dragging focuses the handle', await page.$eval(handle, (h) => document.activeElement === h));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  ok('slider: ArrowRight twice adds 10', (await page.$eval(handle, (h) => Number(h.getAttribute('aria-valuenow')))) === dragged + 10);
  await page.keyboard.press('Home');
  ok('slider: Home goes to 0', (await page.$eval(handle, (h) => h.getAttribute('aria-valuenow'))) === '0');
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowLeft');
  ok('slider: End then ArrowLeft gives 95 and value text updates', await page.$eval(handle, (h) => h.getAttribute('aria-valuenow') === '95' && h.getAttribute('aria-valuetext') === '95% before, 5% after'));
  await page.focus('.service-card:nth-child(1) .ba-handle');
  await page.keyboard.press('PageDown');
  ok('slider: sliders are independent; PageDown moves 20', await page.evaluate(() => document.querySelector('.service-card:nth-child(1) .ba-handle').getAttribute('aria-valuenow') === '30' && document.querySelector('.service-card:nth-child(2) .ba-handle').getAttribute('aria-valuenow') === '95'));
  const sl = await open('/retouch/services/portrait-beauty-retouching/index.html', { width: 390 });
  const fb = await (await sl.$('.ba-frame')).boundingBox();
  await sl.mouse.move(fb.x + fb.width * 0.5, fb.y + fb.height / 2);
  await sl.mouse.down();
  await sl.mouse.move(fb.x + fb.width * 0.8, fb.y + fb.height / 2, { steps: 4 });
  await sl.mouse.up();
  ok('slider @390: drag works on the service page', Math.abs(Number(await sl.$eval('.ba-handle', (h) => h.getAttribute('aria-valuenow'))) - 80) <= 2);
  await Promise.all([page.close(), sl.close()]);
}

// ---------- reduced motion ----------
{
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(base + '/retouch/', { waitUntil: 'networkidle0' });
  ok('reduced motion: smooth scrolling and knob transition turned off', await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior === 'auto' && getComputedStyle(document.querySelector('.ba-knob')).transitionDuration === '0s'));
  await page.close();
}

// ---------- order flow (demo mode, fast tracking clock) ----------
build({ TIME_SCALE: '60' }); // 4 demo minutes -> 4 seconds
const stepShown = (page) => page.evaluate(() => Number(document.querySelector('.step:not([hidden])').dataset.step));
let createdOrder = null;
{
  const page = await open('/retouch/order/index.html');
  ok('order: no card fields anywhere in the flow', await page.evaluate(() => document.querySelectorAll('input[autocomplete^="cc-"], input[name*="card" i], input[id*="card" i], input[name*="cvv" i]').length === 0));
  await page.click('#next-btn');
  ok('order step 1: continue with nothing chosen lists service and package errors, focuses summary', (await page.$$eval('#form-errors li', (l) => l.length)) === 2 && (await page.evaluate(() => document.activeElement.id === 'form-errors')) && (await stepShown(page)) === 1);
  await page.click('input[name=service][value=portrait]');
  ok('order step 1: choosing portrait shows its 3 packages', (await page.$$('input[name=package]')).length === 3 && (await text(page, '#package-options')).includes('₹299'));
  await page.click('#next-btn');
  ok('order step 1: package still required', (await page.$$eval('#form-errors li', (l) => l.map((x) => x.textContent))).join() === 'Package: Choose a package.');
  await page.click('input[name=package][value=standard]');
  ok('order summary: service and package shown', (await text(page, '[data-sum=service]')) === 'Portrait & beauty retouching' && (await text(page, '[data-sum=package]')).startsWith('Standard, ₹299'));
  await page.click('input[name=service][value=product]');
  ok('order step 1: switching service keeps the package tier and reprices', (await page.$eval('input[name=package]:checked', (e) => e.value)) === 'standard' && (await text(page, '[data-sum=package]')).startsWith('Standard, ₹99'));
  await page.click('input[name=service][value=portrait]');
  await page.click('#next-btn');
  ok('order step 2: shown with its heading focused', (await stepShown(page)) === 2 && (await page.evaluate(() => document.activeElement.id === 's2-h')));
  await page.click('#next-btn');
  ok('order step 2: at least one photo required', (await text(page, '[data-error-for=photos]')) === 'Add at least one photo.' && (await stepShown(page)) === 2);
  const input = await page.$('#photos');
  await input.uploadFile(textFile);
  ok('order step 2: non-image file rejected', (await text(page, '[data-error-for=photos]')).includes('brief.txt is not a supported image') && (await page.$$('#thumbs li')).length === 0);
  await input.uploadFile(bigFile);
  ok('order step 2: oversized file rejected (26 MB > 25 MB)', (await text(page, '[data-error-for=photos]')).includes('the limit is 25 MB') && (await page.$$('#thumbs li')).length === 0);
  await input.uploadFile(photos[0], photos[1], photos[2]);
  ok('order step 2: three photos show as thumbnails with image previews', (await page.$$('#thumbs li img')).length === 3 && (await page.$eval('[data-error-for=photos]', (e) => e.textContent)) === '');
  ok('order step 2: price = 3 × ₹299 = ₹897.00 plus GST', (await text(page, '#price-line')).replace(/\s+/g, ' ') === '3 images × ₹299 = ₹897.00 + GST 18% ₹161.46');
  await page.click('#thumbs li:nth-child(2) button');
  ok('order step 2: remove a photo updates thumbnails and price', (await page.$$('#thumbs li')).length === 2 && (await text(page, '#price-line')).includes('₹598.00') && (await page.evaluate(() => !Array.from(document.querySelectorAll('.thumb-name')).some((n) => n.textContent === 'saree-back.png'))));
  await input.uploadFile(photos[0]);
  ok('order step 2: the same file is not added twice', (await page.$$('#thumbs li')).length === 2);
  await input.uploadFile(photos[3]);
  await page.type('#instructions', 'Keep the saree colour exactly as shot, soft natural skin.');
  ok('order step 2: instructions counter updates', (await text(page, '#instructions-count')).startsWith('57 /'));
  ok('order summary: 3 photos, subtotal, GST and total', (await text(page, '[data-sum=count]')) === '3 photos' && (await text(page, '[data-sum=subtotal]')) === '₹897.00' && (await text(page, '[data-sum=gst]')) === '₹161.46' && (await text(page, '[data-sum=total]')) === '₹1,058.46');
  await page.click('#next-btn');
  await page.click('#next-btn');
  ok('order step 3: empty details show 3 errors', (await page.$$eval('#form-errors li', (l) => l.length)) === 3 && (await stepShown(page)) === 3);
  await page.type('#name', 'Meera Iyer');
  await page.type('#email', 'meera@example');
  await page.type('#phone', '12345 67890');
  await page.click('#next-btn');
  ok('order step 3: bad email and non-Indian mobile rejected', (await text(page, '[data-error-for=email]')).includes('name@example.com') && (await text(page, '[data-error-for=phone]')).includes('10-digit Indian mobile') && (await stepShown(page)) === 3);
  await page.type('#email', '.com');
  await page.$eval('#phone', (e) => { e.value = ''; });
  await page.type('#phone', '+91 98765 43210');
  await page.click('#next-btn');
  ok('order step 4: review shown after valid details (+91 number accepted)', (await stepShown(page)) === 4);
  const invoice = await page.$$eval('#invoice tbody tr', (rows) => rows.map((r) => [r.querySelector('th').textContent, r.querySelector('td').textContent]));
  ok('order step 4: itemised invoice with GST from JSON rate', invoice.length === 3 && invoice[0][0].includes('3 images × ₹299') && invoice[0][1] === '₹897.00' && invoice[1][0] === 'GST 18%' && invoice[1][1] === '₹161.46' && invoice[2][1] === '₹1,058.46', JSON.stringify(invoice));
  ok('order step 4: pay button shows the total and explains the gateway', (await text(page, '#pay-btn')) === 'Pay ₹1,058.46' && (await text(page, '.paybox')).includes('Razorpay'));
  ok('order step 4: review lists contact details', (await text(page, '#review')).includes('meera@example.com') && (await text(page, '#review')).includes('saree-front.png'));
  await page.click('#review div:nth-child(3) .text-btn');
  ok('order: "Edit" in review jumps back to the photos step with photos kept', (await stepShown(page)) === 2 && (await page.$$('#thumbs li')).length === 3);
  await page.click('#stepper button[data-goto="4"]');
  ok('order: stepper returns to review', (await stepShown(page)) === 4);
  await page.click('#pay-btn');
  ok('order step 4: photo rights confirmation required before paying', (await text(page, '[data-error-for=rights]')).length > 0 && (await page.$eval('#success', (e) => e.hidden)));
  await page.click('#rights');
  await page.click('#pay-btn');
  ok('order: pay shows processing state', (await text(page, '#pay-btn')).includes('Processing payment') && (await page.$eval('#pay-btn', (b) => b.disabled)));
  await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
  createdOrder = await page.evaluate(() => ({ id: document.getElementById('order-id').textContent, href: document.getElementById('track-link').href, stored: JSON.parse(localStorage.getItem('rz-demo-orders') || '[]') }));
  ok('order: demo payment succeeds with an order ID', /^RZ-[A-Z0-9]{6}$/.test(createdOrder.id), createdOrder.id);
  ok('order: success says nothing was uploaded or charged', (await visible(page, '#demo-flag')) && (await text(page, '#demo-flag')).includes('nothing was charged') && (await page.$eval('#pay-flag', (e) => e.hidden)) && (await text(page, '#order-total')) === '₹1,058.46');
  ok('order: order saved in this browser for tracking', createdOrder.stored.length === 1 && createdOrder.stored[0].id === createdOrder.id && createdOrder.stored[0].files.length === 3 && createdOrder.stored[0].email === 'meera@example.com');
  ok('order: "Track this order" link carries ID and email', createdOrder.href.includes(`id=${createdOrder.id}`) && createdOrder.href.includes('email=meera%40example.com'));
  await page.click('#another');
  ok('order: "Start another order" resets to step 1', (await stepShown(page)) === 1 && (await page.$$('#thumbs li')).length === 0 && (await page.$eval('#name', (e) => e.value)) === '' && (await page.$eval('#success', (e) => e.hidden)));
  await page.close();

  const pre = await open('/retouch/order/index.html?service=product&package=premium');
  ok('order: service and package prefilled from link', await pre.evaluate(() => document.querySelector('input[name=service]:checked').value === 'product' && document.querySelector('input[name=package]:checked').value === 'premium' && document.querySelector('[data-sum=package]').textContent.startsWith('Premium, ₹199')));
  await pre.close();
}

// ---------- tracking ----------
async function enableDownloads(page) {
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: true });
}
async function waitForFile(name, ms = 8000) {
  const p = join(downloads, name);
  for (let t = 0; t < ms; t += 200) { if (existsSync(p) && statSync(p).size > 0 && !existsSync(p + '.crdownload')) return p; await sleep(200); }
  return null;
}
function zipList(file) {
  try {
    const test = execFileSync('unzip', ['-t', file], { encoding: 'utf8' });
    const names = execFileSync('zipinfo', ['-1', file], { encoding: 'utf8' }).trim().split('\n');
    return { ok: /No errors detected/.test(test), names };
  } catch (e) { return { ok: false, names: [], err: String(e.stdout || e) }; }
}
{
  const page = await open('/retouch/track/index.html');
  await enableDownloads(page);
  await page.click('#track-btn');
  ok('track: empty lookup shows ID and email errors', (await text(page, '[data-error-for=orderId]')) === 'Enter your order ID.' && (await text(page, '[data-error-for=email]')).length > 0);
  await page.type('#order-id-input', 'ABC');
  await page.type('#track-email', 'someone@example.com');
  await page.click('#track-btn');
  ok('track: malformed ID explained', (await text(page, '[data-error-for=orderId]')) === 'Order IDs look like RZ-48213.');
  await page.$eval('#order-id-input', (e) => { e.value = 'RZ-ZZZZ99'; });
  await page.click('#track-btn');
  ok('track: unknown order ID shows not-found error, no result', (await visible(page, '#lookup-error')) && (await text(page, '#lookup-error')).includes("couldn't find order RZ-ZZZZ99") && (await page.$eval('#result', (e) => e.hidden)));
  await page.$eval('#order-id-input', (e) => { e.value = 'RZ-48213'; });
  await page.click('#track-btn');
  ok('track: sample ID with the wrong email is not shown', (await visible(page, '#lookup-error')) && (await page.$eval('#result', (e) => e.hidden)));
  await page.click('#use-sample');
  ok('track: sample order shows a 4-stage timeline, all done, Ready', await page.evaluate(() => {
    const li = Array.from(document.querySelectorAll('#timeline li'));
    return !document.getElementById('result').hidden && li.length === 4 && li.every((l) => l.className === 'is-done') && li.map((l) => l.dataset.stage).join() === 'received,editing,qc,ready' && document.getElementById('result-badge').textContent === 'Ready';
  }));
  ok('track: sample shows finished previews and the download button', (await visible(page, '#dl-btn')) && (await page.$$('#finished img')).length === 4 && (await text(page, '#dl-label')) === 'Download finished photos (ZIP, 4 files)');
  await page.click('#dl-btn');
  const sampleZip = await waitForFile('rangrez-RZ-48213.zip');
  const sz = sampleZip ? zipList(sampleZip) : { ok: false, names: [] };
  ok('track: sample download produces a valid ZIP (4 edited SVGs + README)', sz.ok && sz.names.length === 5 && sz.names.filter((n) => n.endsWith('-edited.svg')).length === 4 && sz.names.includes('README.txt'), JSON.stringify(sz));
  if (sampleZip) {
    const svgs = execFileSync('unzip', ['-p', sampleZip, '01-kurta-front-edited.svg'], { encoding: 'utf8' });
    ok('track: downloaded file is a real SVG image', svgs.startsWith('<?xml') && svgs.includes('<svg') && svgs.includes('</svg>'));
  }
  ok('track: download confirmed on page', (await text(page, '#dl-note')).startsWith('Downloaded rangrez-RZ-48213.zip'));
  await page.close();

  // the order placed above, opened from its confirmation link
  const t2 = await open(new URL(createdOrder.href).pathname + new URL(createdOrder.href).search);
  await enableDownloads(t2);
  ok('track: newly created order found from its confirmation link', await t2.evaluate((id) => !document.getElementById('result').hidden && document.getElementById('result-h').textContent === `Order ${id}` && document.getElementById('result-meta').textContent.includes('3 images'), createdOrder.id));
  ok('track: this browser\'s orders listed for one-click lookup', (await text(t2, '#recent-list')).includes(createdOrder.id));
  // a brand-new order placed right now advances through the stages on the simulated clock
  const freshId = 'RZ-FRESH1';
  await t2.evaluate((id) => {
    const all = JSON.parse(localStorage.getItem('rz-demo-orders') || '[]');
    all.unshift({ id, email: 'meera@example.com', name: 'Meera Iyer', service: 'property', package: 'basic', files: ['hall.jpg', 'kitchen.jpg'], totalPaise: 18644, createdAt: Date.now() });
    localStorage.setItem('rz-demo-orders', JSON.stringify(all));
  }, freshId);
  await t2.$eval('#order-id-input', (e, id) => { e.value = id; }, freshId);
  await t2.click('#track-btn');
  const early = await t2.evaluate(() => ({ badge: document.getElementById('result-badge').textContent, dl: document.getElementById('download').hidden, current: document.querySelector('#timeline [aria-current]')?.dataset.stage }));
  ok('track: a new order starts before Ready with no download yet', early.badge !== 'Ready' && early.dl && ['received', 'editing'].includes(early.current), JSON.stringify(early));
  await t2.waitForFunction(() => document.querySelector('#timeline [aria-current]')?.dataset.stage === 'qc', { timeout: 6000 }).catch(() => {});
  ok('track: order advances to Quality check over simulated time', await t2.evaluate(() => document.querySelector('#timeline .is-current')?.dataset.stage === 'qc' && document.getElementById('status-line').textContent.startsWith('Status: Quality check')));
  await t2.waitForSelector('#download:not([hidden])', { timeout: 8000 }).catch(() => {});
  ok('track: order reaches Ready and offers the download', (await text(t2, '#result-badge')) === 'Ready' && (await visible(t2, '#dl-btn')));
  await t2.click('#dl-btn');
  const freshZip = await waitForFile(`rangrez-${freshId}.zip`);
  const fz = freshZip ? zipList(freshZip) : { ok: false, names: [] };
  ok('track: download for the new order names files after the uploads', fz.ok && fz.names.join() === '01-hall-edited.svg,02-kitchen-edited.svg,README.txt', JSON.stringify(fz));
  await t2.close();
}

// ---------- social kit ----------
{
  const page = await open('/retouch/social/index.html');
  ok('social: 4-week calendar with 16 posts from JSON', await page.evaluate(() => document.querySelectorAll('.cal-week').length === 4 && document.querySelectorAll('.cal-day.has-post').length === 16 && document.querySelectorAll('.cal-day').length === 28));
  ok('social: 3 square post mockups', await page.evaluate(() => { const m = Array.from(document.querySelectorAll('.ig .ig-media')); return m.length === 3 && m.every((x) => Math.abs(x.offsetWidth - x.offsetHeight) <= 1); }));
  await page.close();
  const m = await open('/retouch/social/index.html', { width: 390 });
  ok('social @390: empty calendar days hidden on mobile', await m.evaluate(() => Array.from(document.querySelectorAll('.cal-day.is-empty')).every((d) => getComputedStyle(d).display === 'none')));
  await m.close();
}

// ---------- order form against a backend (success and failure) ----------
async function completeOrder(page) {
  await page.click('input[name=service][value=product]');
  await page.click('input[name=package][value=basic]');
  await page.click('#next-btn');
  await (await page.$('#photos')).uploadFile(photos[0], photos[1]);
  await page.click('#next-btn');
  await page.type('#name', 'Ravi Shah');
  await page.type('#email', 'ravi@example.com');
  await page.type('#phone', '91234 56789');
  await page.click('#next-btn');
  await page.click('#rights');
  await page.click('#pay-btn');
}
for (const [status, expectOk] of [[200, true], [500, false]]) {
  build({ ORDER_ENDPOINT: `/api/order?status=${status}` });
  const before = received.length;
  const page = await open('/retouch/order/index.html');
  await completeOrder(page);
  if (expectOk) {
    await page.waitForSelector('#success:not([hidden])', { timeout: 5000 });
    const req = received[received.length - 1];
    ok('order backend 200: success shown, demo flag hidden, no-payment note shown', await page.evaluate(() => document.getElementById('demo-flag').hidden && !document.getElementById('pay-flag').hidden));
    ok('order backend 200: multipart request with both photos received', received.length === before + 1 && req.path === '/api/order' && req.type.startsWith('multipart/form-data') && req.size > 2 * png.length, JSON.stringify(req));
  } else {
    await page.waitForSelector('#send-error:not([hidden])', { timeout: 5000 });
    ok('order backend 500: error shown, still on review, entries kept, pay re-enabled', await page.evaluate(() => !document.querySelector('.step[data-step="4"]').hidden && document.getElementById('name').value === 'Ravi Shah' && document.querySelectorAll('#thumbs li').length === 2 && !document.getElementById('pay-btn').disabled && document.getElementById('pay-btn').textContent.includes('₹115.64') && document.getElementById('success').hidden));
    ok('order backend 500: error says nothing was charged', (await text(page, '#send-error')).includes('nothing was charged'));
  }
  await page.close();
}
build();

await browser.close();
server.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'last-run-retouch.json'), JSON.stringify({ at: new Date().toISOString(), passed: results.length - failed.length, total: results.length, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
