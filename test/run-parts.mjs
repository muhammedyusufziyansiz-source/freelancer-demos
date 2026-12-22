// End-to-end checks for the Rotil spare-parts demo. Run: DEMO_DEPS=/path node run-parts.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from './server.mjs';
import { launch } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '  -> ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
execFileSync('node', ['build.mjs'], { cwd: join(root, 'parts'), stdio: 'pipe' });
const content = JSON.parse(readFileSync(join(root, 'parts/content/site.json'), 'utf8'));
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
const htmlFiles = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? htmlFiles(p) : f.endsWith('.html') && f !== '404.html' ? [p] : []; });
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.trim());

// ---------- every page ----------
const dist = join(root, 'parts', 'dist');
const pages = htmlFiles(dist);
const expected = 1 + content.categories.length + content.products.length + 3;
ok(`build: ${expected} pages plus 404`, pages.length === expected && statSync(join(dist, '404.html')).isFile(), String(pages.length));
for (const file of pages) {
  const rel = relative(dist, file).replace(/\\/g, '/');
  for (const width of [1366, 390]) {
    const errors = [];
    const page = await open(`/parts/${rel}`, { width, errors });
    const info = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      h1: document.querySelectorAll('h1').length,
      title: document.title,
      lang: document.documentElement.lang,
      fonts: [...document.fonts].filter((f) => f.status === 'error').length,
      hiddenShown: [...document.querySelectorAll('[hidden]')].filter((e) => getComputedStyle(e).display !== 'none').length
    }));
    if (width === 1366) {
      ok(`${rel}: one h1, Turkish, title set`, info.h1 === 1 && info.lang === 'tr' && info.title.length > 10, JSON.stringify(info));
      const links = await page.$$eval('a[href]', (as) => as.map((a) => a.href).filter((h) => h.startsWith(location.origin)));
      const bad = [];
      for (const href of [...new Set(links)]) { const r = await fetch(href.split('#')[0]); if (r.status !== 200) bad.push(href); }
      ok(`${rel}: all internal links resolve`, !bad.length, bad.join(', '));
    }
    ok(`${rel} @${width}: no console errors, no font errors, no sideways scroll`, !errors.length && info.fonts === 0 && info.hiddenShown === 0 && info.overflow <= 1, JSON.stringify({ errors, ...info }));
    await page.close();
  }
}

// ---------- garage and fitment ----------
{
  const page = await open('/parts/kategori/fren/index.html');
  ok('garage: model and engine start disabled', await page.$eval('#g-model', (e) => e.disabled) && await page.$eval('#g-engine', (e) => e.disabled));
  await page.select('#g-make', 'Renault');
  await page.select('#g-model', 'Clio V');
  await page.select('#g-engine', 'clio5-10');
  await page.click('[data-g-save]');
  ok('garage: chosen car shows in the bar', (await text(page, '[data-garage-current]')).includes('Clio V'));
  const flags = await page.$$eval('.prow', (rows) => rows.map((r) => ({ sku: r.dataset.sku, cls: r.querySelector('[data-fit-flag]').className, hidden: r.querySelector('[data-fit-flag]').hidden })));
  const want = content.products.filter((p) => p.cat === 'fren').map((p) => ({ sku: p.sku, fits: p.fits.includes('clio5-10') }));
  ok('fitment: each brake part is flagged fits / does not fit correctly', want.every((w) => { const f = flags.find((x) => x.sku === w.sku); return f && !f.hidden && f.cls.includes(w.fits ? 'yes' : 'no'); }), JSON.stringify(flags));
  await page.click('[data-f="fits"]');
  const shown = await page.$$eval('.prow:not([hidden])', (r) => r.map((x) => x.dataset.sku));
  ok('filter: "only fits my car" leaves exactly the matching parts', shown.join() === want.filter((w) => w.fits).map((w) => w.sku).join(), shown.join());
  ok('filter: count updates', (await text(page, '[data-count]')) === `${shown.length} ürün`);
  await page.click('[data-f="fits"]');
  await page.click('[data-f="instock"]');
  const inStock = await page.$$eval('.prow:not([hidden])', (r) => r.map((x) => +x.dataset.stock));
  ok('filter: in-stock hides sold-out parts', inStock.length && inStock.every((s) => s > 0));
  await page.click('[data-f="instock"]');
  await page.select('[data-sort]', 'asc');
  const prices = await page.$$eval('.prow', (r) => r.map((x) => +x.dataset.price));
  ok('sort: price ascending', prices.every((p, i) => !i || prices[i - 1] <= p), prices.join());
  await page.goto(base + '/parts/urun/rt-10421/index.html', { waitUntil: 'networkidle0' });
  ok('garage persists across pages and flags the product page', (await page.$eval('.pdp [data-fit-flag]', (e) => !e.hidden && e.className.includes('yes'))));
  ok('product page: my car is highlighted in the fitment table', await page.$eval('tr[data-veh="clio5-10"]', (e) => e.classList.contains('mine')));
  await page.click('[data-g-edit]');
  await page.click('[data-g-clear]');
  ok('garage: car can be removed', (await text(page, '[data-garage-current]')).startsWith('Araç seçilmedi'));
  await page.close();
}
// Filter by fit with no car chosen asks for a car instead of emptying the list.
{
  const page = await open('/parts/kategori/filtre/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('[data-f="fits"]');
  ok('filter: "only fits" without a car stays off and asks for a car', !(await page.$eval('[data-f="fits"]', (e) => e.checked)) && (await page.$eval('.toast', (e) => e.textContent)).includes('aracınızı'));
  await page.close();
}

// ---------- search ----------
{
  const page = await open('/parts/index.html');
  await page.type('[data-search]', '03N115562B');
  await sleep(100);
  const sug = await page.$$eval('.suggest a', (a) => a.map((x) => x.textContent));
  ok('search: OEM number without spaces finds the oil filter', sug.length && sug[0].includes('RT-20110'), sug.join(' | '));
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await page.waitForNavigation({ waitUntil: 'networkidle0' });
  ok('search: keyboard selection opens the product', page.url().endsWith('/urun/rt-20110/index.html'), page.url());
  await page.goto(base + '/parts/ara/index.html?q=balata', { waitUntil: 'networkidle0' });
  const res = await page.$$eval('[data-search-results] .prow', (r) => r.map((x) => x.dataset.sku));
  const wantB = content.products.filter((p) => p.name.toLowerCase().includes('balata')).map((p) => p.sku);
  ok('search page: "balata" lists all brake pads', wantB.every((s) => res.includes(s)) && res.length === wantB.length, res.join());
  const firstHref = await page.$eval('[data-search-results] .prow h3 a', (a) => a.getAttribute('href'));
  ok('search page: result links point to the right product', firstHref.includes(res[0].toLowerCase()), firstHref);
  await page.goto(base + '/parts/ara/index.html?q=xyzxyz', { waitUntil: 'networkidle0' });
  ok('search page: no results shows the help text', await page.$eval('[data-empty]', (e) => !e.hidden));
  await page.close();
}

// ---------- cart and checkout ----------
{
  const page = await open('/parts/urun/rt-20110/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.$eval('[data-qty]', (e) => (e.value = '2'));
  await page.click('.pdp [data-add]');
  ok('cart: header count shows quantity added', (await text(page, '[data-cart-count]')) === '2');
  await page.goto(base + '/parts/urun/rt-10458/index.html', { waitUntil: 'networkidle0' });
  ok('cart: sold-out part cannot be added', await page.$eval('.pdp [data-add]', (b) => b.disabled));
  await page.goto(base + '/parts/sepet/index.html', { waitUntil: 'networkidle0' });
  const p = content.products.find((x) => x.sku === 'RT-20110');
  const sub = p.price * 2, ship = sub >= content.brand.freeShipping ? 0 : content.brand.shippingFee;
  ok('cart: subtotal and shipping fee are correct under the free-shipping threshold', (await text(page, '[data-sub]')) === sub.toLocaleString('tr-TR') + ' TL' && (await text(page, '[data-total]')) === (sub + ship).toLocaleString('tr-TR') + ' TL', await text(page, '[data-total]'));
  ok('cart: tells how much more for free shipping', (await text(page, '[data-free-note]')).includes((content.brand.freeShipping - sub).toLocaleString('tr-TR')));
  await page.$eval('[data-cq="RT-20110"]', (e) => { e.value = '5'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  ok('cart: changing quantity to pass the threshold makes shipping free', (await text(page, '[data-ship]')) === 'Bedava');
  await page.type('[data-vin]', 'ABC123');
  await page.click('[data-checkout] button[type=submit]');
  ok('checkout: short VIN is rejected with a message', await page.$eval('[data-vin-err]', (e) => !e.hidden) && await page.$eval('[data-vin]', (e) => e.getAttribute('aria-invalid') === 'true'));
  await page.$eval('[data-vin]', (e) => (e.value = ''));
  await page.type('[data-vin]', 'VF1RJA00X12345678');
  await page.click('[data-checkout] button[type=submit]');
  ok('checkout: valid VIN completes the demo order and mentions the fitment check', await page.$eval('[data-done]', (e) => !e.hidden) && (await text(page, '[data-done-text]')).includes('Şasi numaranızla'));
  ok('checkout: cart empties after the order', (await text(page, '[data-cart-count]')) === '0');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('[data-g-clear]').catch(() => {});
  ok('cart: empty state shows after reload', await page.$eval('[data-cart-empty]', (e) => !e.hidden));
  await page.close();
}

// ---------- panel: bulk upload ----------
{
  const page = await open('/parts/panel/urun-yukle/index.html');
  await page.click('[data-sample]');
  const sum = await text(page, '[data-report-sum]');
  ok('upload: sample list gives 2 new, 1 update, 2 errors', sum.includes('5 satır') && sum.includes('2 yeni') && sum.includes('1 güncelleme') && sum.includes('2 hatalı'), sum);
  const rows = await page.$$eval('[data-report-body] tr', (r) => r.map((x) => x.textContent));
  ok('upload: missing category and non-number price are named', rows[1].includes('kategori boş') && rows[2].includes('bilinmeyen kategori') && rows[2].includes('fiyat sayı değil'), rows.join(' | '));
  ok('upload: existing stock code shows old → new price', rows[3].includes('Güncellenecek') && rows[3].includes('340') && rows[3].includes('355'));
  ok('upload: missing OEM is a warning, not an error', rows[4].includes('Yeni ürün') && rows[4].includes('OEM yok'));
  ok('upload: save button counts only valid rows', (await text(page, '[data-commit]')) === '3 geçerli satırı kaydet');
  await page.click('[data-commit]');
  ok('upload: saving stores the valid rows', (await page.evaluate(() => JSON.parse(localStorage.getItem('rotil-uploaded')).length)) === 3);
  const input = await page.$('[data-file]');
  writeFileSync('/tmp/rotil-bad.csv', 'kod;ad\nX;Y');
  await input.uploadFile('/tmp/rotil-bad.csv');
  await sleep(200);
  ok('upload: file with wrong columns is refused with the missing columns named', (await text(page, '[data-report-sum]')).includes('Eksik sütun'));
  await page.select('[data-bulk-cat]', 'filtre');
  await page.$eval('[data-bulk-pct]', (e) => (e.value = '10'));
  await page.click('[data-bulk] button');
  const nF = content.products.filter((p) => p.cat === 'filtre').length;
  ok('bulk price: preview counts the category and shows rounded new prices', (await text(page, '[data-bulk-out]')).startsWith(`${nF} ürünün fiyatı %10 artacak`) && (await text(page, '[data-bulk-out]')).includes('340 TL → 375 TL'), await text(page, '[data-bulk-out]'));
  await page.close();
}

// ---------- 3D ball joint on the home page ----------
{
  const errors = [];
  const page = await open('/parts/index.html', { errors });
  ok('3D: the ball joint renders on a canvas in place of the drawing', await page.$eval('[data-hero3d]', (e) => e.classList.contains('is-3d') && !!e.querySelector('canvas') && e.querySelector('canvas').width > 100));
  await page.waitForFunction(() => document.querySelector('[data-hero3d]').dataset.intro === 'done', { timeout: 8000 });
  ok('3D: the intro ends with the part assembled', await page.evaluate(() => window.__rotil3d.explode === 0 && document.querySelector('[data-hero3d]').dataset.state === 'assembled'));
  await page.click('[data-hero3d-toggle]');
  await page.waitForFunction(() => window.__rotil3d.explode > 0.98, { timeout: 4000 });
  ok('3D: "Parçalarına ayır" spreads the parts, shows the numbered legend and turns into "Birleştir"', await page.evaluate(() => document.querySelector('[data-hero3d-legend]').classList.contains('on') && document.querySelector('[data-hero3d-toggle]').textContent === 'Birleştir' && [...document.querySelectorAll('.hero3d-marker')].filter((m) => +m.style.opacity > 0.9).length === 5));
  const inside = await page.evaluate(() => { const r = document.querySelector('[data-hero3d]').getBoundingClientRect(); return [...document.querySelectorAll('.hero3d-marker')].every((m) => { const b = m.getBoundingClientRect(); return b.left >= r.left - 2 && b.right <= r.right + 2 && b.top >= r.top - 2 && b.bottom <= r.bottom + 2; }); });
  ok('3D: every part number stays inside the frame when taken apart', inside);
  await page.click('[data-hero3d-toggle]');
  await page.waitForFunction(() => window.__rotil3d.explode < 0.02, { timeout: 4000 });
  ok('3D: "Birleştir" puts it back together', await page.evaluate(() => !document.querySelector('[data-hero3d-legend]').classList.contains('on')));
  ok('3D: no console errors', !errors.length, errors.join(' | '));
  await page.close();
  const rm = await browser.newPage();
  await rm.setViewport({ width: 390, height: 844 });
  await rm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await rm.goto(base + '/parts/index.html', { waitUntil: 'networkidle0' });
  ok('3D, reduced motion: shown assembled at once, no spin', await rm.evaluate(() => window.__rotil3d && window.__rotil3d.explode === 0 && document.querySelector('[data-hero3d]').dataset.intro === 'done'));
  await rm.close();
}

// ---------- structured data ----------
{
  const html = readFileSync(join(dist, 'urun/rt-10421/index.html'), 'utf8');
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  ok('product page: Product schema with price in TRY and stock', ld['@type'] === 'Product' && ld.offers.priceCurrency === 'TRY' && ld.offers.price === 1240);
}

await browser.close(); server.close();
const passed = results.filter((r) => r.pass).length;
console.log(`\n${passed}/${results.length} passed`);
writeFileSync(join(root, 'test/last-run-parts.json'), JSON.stringify({ at: new Date().toISOString(), passed, total: results.length, results }, null, 2));
process.exit(passed === results.length ? 0 : 1);
