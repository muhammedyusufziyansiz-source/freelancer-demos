// Static site generator for the "Rotil Yedek Parça" concept demo (Turkish spare-parts shop).
// Content and configuration live in content/site.json; this file only turns them into HTML.
// Usage: node build.mjs   -> writes ./dist
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawing } from './src/drawings.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// Version tag on asset URLs, so a new build is never hidden behind a browser's cached copy.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const V = createHash('sha1').update(['styles.css', 'shop.js', 'panel.js', 'hero3d.js'].map((f) => readFileSync(join(here, 'src', f))).join('')).digest('hex').slice(0, 8);
const out = join(here, 'dist');
const data = JSON.parse(await readFile(join(here, 'content/site.json'), 'utf8'));
const { brand } = data;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = (n) => n.toLocaleString('tr-TR') + ' TL';
const catBySlug = Object.fromEntries(data.categories.map((c) => [c.slug, c]));
const vehById = Object.fromEntries(data.vehicles.map((v) => [v.id, v]));
const vehLabel = (v) => `${v.make} ${v.model} ${v.engine} (${v.years})`;
const stockText = (n) => (n === 0 ? 'Tükendi' : n < 10 ? `Son ${n} adet` : 'Stokta');
const stockCls = (n) => (n === 0 ? 'out' : n < 10 ? 'low' : 'in');

const ico = {
  search: '<circle cx="14" cy="14" r="8"/><path d="M20 20l7 7"/>',
  cart: '<path d="M4 6h4l3 14h14l3-10H10"/><circle cx="13" cy="26" r="1.6"/><circle cx="24" cy="26" r="1.6"/>',
  car: '<path d="M5 20v-4l3-6h16l3 6v4z"/><circle cx="10" cy="21" r="2.4"/><circle cx="22" cy="21" r="2.4"/>',
  phone: '<path d="M9 5h4l2 6-3 2a14 14 0 0 0 7 7l2-3 6 2v4a3 3 0 0 1-3 3A20 20 0 0 1 6 8a3 3 0 0 1 3-3z"/>',
  up: '<path d="M16 25V8M9 14l7-7 7 7"/><path d="M6 27h20"/>'
};
const icon = (n) => `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">${ico[n]}</svg>`;

function page({ title, desc, root, body, path, scripts = ['shop.js'], modules = [], bodyClass = '' }) {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/barlow-condensed-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/styles.css?v=${V}">
</head>
<body class="${bodyClass}" data-root="${root}" data-path="${path}">
<a class="skip" href="#main">İçeriğe geç</a>
<div class="demo-note" role="note">${esc(data.notice)}</div>
<div class="utility">
  <div class="wrap utility-in">
    <p class="cutoff" data-cutoff="${brand.cutoff}"><span class="dot" aria-hidden="true"></span><span data-cutoff-text>Hafta içi ${brand.cutoff}'e kadar verilen siparişler aynı gün kargoda</span></p>
    <p class="u-right"><a href="tel:${brand.phoneHref}">${icon('phone')}${esc(brand.phone)}</a><span class="sep" aria-hidden="true">·</span><span>${esc(brand.hours)}</span></p>
  </div>
</div>
<header class="masthead">
  <div class="wrap mast-in">
    <a class="logo" href="${root}index.html" aria-label="${esc(brand.name)} ana sayfa"><span class="logo-mark" aria-hidden="true">${drawing('balljoint', 'logo-svg')}</span><span class="logo-word">ROTİL<small>YEDEK PARÇA</small></span></a>
    <form class="search" role="search" action="${root}ara/index.html" method="get">
      <label class="sr" for="q">Parça ara</label>
      <input id="q" name="q" type="search" placeholder="Ürün adı, stok kodu ya da OEM numarası" autocomplete="off" data-search>
      <button type="submit">${icon('search')}<span class="sr">Ara</span></button>
      <div class="suggest" data-suggest hidden></div>
    </form>
    <a class="cart-link" href="${root}sepet/index.html">${icon('cart')}<span>Sepet</span><b data-cart-count>0</b></a>
  </div>
  <div class="garage" data-garage>
    <div class="wrap garage-in">
      <span class="garage-label">${icon('car')}<span>Aracım</span></span>
      <span class="garage-current" data-garage-current>Araç seçilmedi. Aracınızı seçin, uyan parçaları işaretleyelim.</span>
      <form class="garage-form" data-garage-form>
        <label class="sr" for="g-make">Marka</label>
        <select id="g-make" data-g="make"><option value="">Marka</option></select>
        <label class="sr" for="g-model">Model</label>
        <select id="g-model" data-g="model" disabled><option value="">Model</option></select>
        <label class="sr" for="g-engine">Motor</label>
        <select id="g-engine" data-g="engine" disabled><option value="">Motor</option></select>
        <button type="submit" class="btn-dark" data-g-save disabled>Seç</button>
        <button type="button" class="btn-link" data-g-clear hidden>Aracı kaldır</button>
      </form>
    </div>
  </div>
  <nav class="catnav" aria-label="Kategoriler">
    <div class="wrap catnav-in">
      ${data.categories.map((c) => `<a href="${root}kategori/${c.slug}/index.html"${path === 'kategori/' + c.slug ? ' aria-current="page"' : ''}>${esc(c.name)}</a>`).join('')}
      <a class="panel-link" href="${root}panel/urun-yukle/index.html"${path === 'panel' ? ' aria-current="page"' : ''}>${icon('up')}Ürün yükle</a>
    </div>
  </nav>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap foot-in">
    <div>
      <p class="foot-brand">${esc(brand.name)}</p>
      <p>${esc(brand.address)}</p>
      <p><a href="tel:${brand.phoneHref}">${esc(brand.phone)}</a> · <a href="mailto:${brand.email}">${esc(brand.email)}</a></p>
    </div>
    <div>
      <p class="foot-h">Alışveriş</p>
      <ul>${data.promises.map((p) => `<li>${esc(p.title)}</li>`).join('')}<li>${tl(brand.freeShipping)} üzeri kargo bedava</li></ul>
    </div>
    <div>
      <p class="foot-h">Kategoriler</p>
      <ul>${data.categories.map((c) => `<li><a href="${root}kategori/${c.slug}/index.html">${esc(c.name)}</a></li>`).join('')}</ul>
    </div>
  </div>
  <p class="wrap foot-note">${esc(data.notice)}</p>
</footer>
<a class="wa" href="https://wa.me/${brand.whatsapp}?text=${encodeURIComponent('Merhaba, parça sormak istiyorum.')}" aria-label="WhatsApp ile parça sor">WhatsApp ile sor</a>
<script type="application/json" id="catalog">${JSON.stringify({ products: data.products.map(({ sku, cat, name, brand: b, oem, price, stock, fits }) => ({ sku, cat, name, brand: b, oem, price, stock, fits })), vehicles: data.vehicles, categories: data.categories.map(({ slug, name }) => ({ slug, name })), shop: { freeShipping: brand.freeShipping, shippingFee: brand.shippingFee, cutoff: brand.cutoff }, upload: data.upload }).replace(/</g, '\\u003c')}</script>
${scripts.map((s) => `<script src="${root}assets/${s}?v=${V}" defer></script>`).join('\n')}
${modules.map((s) => `<script type="module" src="${root}assets/${s}?v=${V}"></script>`).join('\n')}
</body>
</html>`;
}

function productRow(p, root) {
  const c = catBySlug[p.cat];
  return `<li class="prow" data-sku="${p.sku}" data-fits="${p.fits.join(' ')}" data-brand="${esc(p.brand)}" data-price="${p.price}" data-stock="${p.stock}">
  <a class="prow-img" href="${root}urun/${p.sku.toLowerCase()}/index.html" tabindex="-1" aria-hidden="true">${drawing(p.drawing, 'thumb')}</a>
  <div class="prow-main">
    <p class="prow-meta"><span class="mono">${p.sku}</span><span>${esc(c.name)}</span></p>
    <h3><a href="${root}urun/${p.sku.toLowerCase()}/index.html">${esc(p.name)}</a> <span class="prow-brand">${esc(p.brand)}</span></h3>
    <p class="prow-oem">OEM <span class="mono">${p.oem.map(esc).join(' · ')}</span></p>
    <p class="fit-flag" data-fit-flag hidden></p>
  </div>
  <div class="prow-buy">
    <p class="price">${tl(p.price)}<small>KDV dahil</small></p>
    <p class="stock ${stockCls(p.stock)}">${stockText(p.stock)}</p>
    <button class="btn-add" type="button" data-add="${p.sku}"${p.stock === 0 ? ' disabled' : ''}>${p.stock === 0 ? 'Gelince haber ver' : 'Sepete ekle'}</button>
  </div>
</li>`;
}

// ---------- pages ----------
function home() {
  const root = './';
  const popular = ['RT-10421', 'RT-20110', 'RT-30210', 'RT-40110', 'RT-50110', 'RT-60110'].map((s) => data.products.find((p) => p.sku === s));
  const body = `
<section class="hero">
  <div class="wrap hero-in">
    <div class="hero-copy">
      <p class="kicker">Ümraniye sanayiden · ${data.products.length} ürün listede (demo)</p>
      <h1>Doğru parça, <span class="hl">ilk seferde.</span></h1>
      <p class="lede">${esc(brand.tagline)}. Aracınızı seçin ya da OEM numarasını yazın; uyan parçaları ve muadillerini yan yana görün.</p>
      <div class="hero-actions">
        <a class="btn-dark" href="#kategoriler">Kategorilere bak</a>
        <a class="btn-line" href="https://wa.me/${brand.whatsapp}?text=${encodeURIComponent('Merhaba, şasi numaramla parça sormak istiyorum.')}">Şasi no ile sor</a>
      </div>
    </div>
    <figure class="hero-fig">
      <div class="hero3d" data-hero3d>${drawing('balljoint', 'hero-svg')}</div>
      <ol class="hero3d-legend mono" data-hero3d-legend>
        <li><span>1</span>Gövde ve flanş</li><li><span>2</span>Küresel mafsal</li><li><span>3</span>Toz körüğü</li><li><span>4</span>Konik pim</li><li><span>5</span>Pul ve somun</li>
      </ol>
      <figcaption class="mono"><span>ŞEKİL 1 · ROTİL · RT-30224 · <a href="urun/rt-30224/index.html">ürüne git</a></span><button type="button" class="hero3d-btn" data-hero3d-toggle aria-pressed="false" hidden>Parçalarına ayır</button></figcaption>
    </figure>
  </div>
</section>
<section class="promises">
  <ul class="wrap promise-list">${data.promises.map((p, i) => `<li><span class="num mono">0${i + 1}</span><div><h2>${esc(p.title)}</h2><p>${esc(p.text)}</p></div></li>`).join('')}</ul>
</section>
<section class="wrap block" id="kategoriler" aria-labelledby="cat-h">
  <div class="block-head"><h2 id="cat-h">Kategoriler</h2><p>Her kategoride uyumluluk aracınıza göre işaretlenir.</p></div>
  <ul class="cat-grid">${data.categories.map((c) => {
    const n = data.products.filter((p) => p.cat === c.slug).length;
    return `<li><a href="${root}kategori/${c.slug}/index.html"><span class="cat-draw">${drawing(c.drawing, 'cat-svg')}</span><span class="cat-name">${esc(c.name)}</span><span class="cat-note">${esc(c.note)}</span><span class="cat-count mono">${n} ürün</span></a></li>`;
  }).join('')}</ul>
</section>
<section class="wrap block" aria-labelledby="pop-h">
  <div class="block-head"><h2 id="pop-h">Bu hafta çok satanlar</h2><p>Örnek liste. Fiyatlar KDV dahildir.</p></div>
  <ul class="plist">${popular.map((p) => productRow(p, root)).join('')}</ul>
</section>
<section class="wrap block faq" aria-labelledby="faq-h">
  <div class="block-head"><h2 id="faq-h">Sık sorulanlar</h2></div>
  ${data.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
</section>`;
  return page({ title: `${brand.name} | Oto yedek parça, aynı gün kargo`, desc: brand.tagline, root, body, path: '', modules: ['hero3d.js'] });
}

function category(c) {
  const root = '../../';
  const items = data.products.filter((p) => p.cat === c.slug);
  const brands = [...new Set(items.map((p) => p.brand))].sort();
  const body = `
<div class="wrap crumbs"><a href="${root}index.html">Ana sayfa</a> / <span>${esc(c.name)}</span></div>
<div class="wrap listing">
  <details class="filters" data-filters open>
    <summary><h2>Filtrele</h2></summary>
    <fieldset><legend>Uyumluluk</legend><label><input type="checkbox" data-f="fits"> Sadece aracıma uyanlar</label></fieldset>
    <fieldset><legend>Stok</legend><label><input type="checkbox" data-f="instock"> Stokta olanlar</label></fieldset>
    <fieldset><legend>Marka</legend>${brands.map((b) => `<label><input type="checkbox" data-f="brand" value="${esc(b)}"> ${esc(b)}</label>`).join('')}</fieldset>
  </details>
  <section class="results" aria-labelledby="list-h">
    <div class="results-head">
      <h1 id="list-h">${esc(c.name)}</h1>
      <p class="count" data-count aria-live="polite">${items.length} ürün</p>
      <label class="sort"><span>Sırala</span><select data-sort><option value="rel">Önerilen</option><option value="asc">Fiyat artan</option><option value="desc">Fiyat azalan</option></select></label>
    </div>
    <ul class="plist" data-list>${items.map((p) => productRow(p, root)).join('')}</ul>
    <p class="empty" data-empty hidden>Bu filtrelerle ürün kalmadı. Filtreleri kaldırın ya da <a href="https://wa.me/${brand.whatsapp}">WhatsApp'tan sorun</a>, tedarik edelim.</p>
  </section>
</div>`;
  return page({ title: `${c.name} | ${brand.name}`, desc: `${c.name}: ${c.note}. Aracınıza uyan parçalar, OEM numaraları ve stok durumu.`, root, body, path: 'kategori/' + c.slug });
}

function product(p) {
  const root = '../../';
  const c = catBySlug[p.cat];
  const alts = data.products.filter((x) => x.cat === p.cat && x.sku !== p.sku && x.fits.some((f) => p.fits.includes(f)));
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: `${p.brand} ${p.name}`, sku: p.sku, brand: { '@type': 'Brand', name: p.brand }, mpn: p.oem[0], offers: { '@type': 'Offer', priceCurrency: 'TRY', price: p.price, availability: p.stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } };
  const body = `
<div class="wrap crumbs"><a href="${root}index.html">Ana sayfa</a> / <a href="${root}kategori/${c.slug}/index.html">${esc(c.name)}</a> / <span>${esc(p.name)}</span></div>
<article class="wrap pdp" data-sku="${p.sku}" data-fits="${p.fits.join(' ')}">
  <figure class="pdp-fig">${drawing(p.drawing, 'pdp-svg')}<figcaption class="mono">${p.sku} · ölçekli değildir</figcaption></figure>
  <div class="pdp-info">
    <p class="prow-meta"><span class="mono">${p.sku}</span><span>${esc(p.brand)}</span></p>
    <h1>${esc(p.name)}</h1>
    <p class="fit-flag big" data-fit-flag hidden></p>
    <div class="pdp-buy">
      <p class="price">${tl(p.price)}<small>KDV dahil</small></p>
      <p class="stock ${stockCls(p.stock)}">${stockText(p.stock)}</p>
      <div class="qty"><label for="qty">Adet</label><input id="qty" type="number" min="1" max="${Math.max(p.stock, 1)}" value="1" data-qty></div>
      <button class="btn-add big" type="button" data-add="${p.sku}"${p.stock === 0 ? ' disabled' : ''}>${p.stock === 0 ? 'Tükendi' : 'Sepete ekle'}</button>
    </div>
    <p class="ship-line" data-ship-line></p>
    ${p.note ? `<p class="note"><b>Montaj notu:</b> ${esc(p.note)}</p>` : ''}
    <h2>Teknik özellikler</h2>
    <table class="spec"><tbody>${Object.entries(p.specs).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}<tr><th scope="row">Üretici</th><td>${esc(p.brand)}</td></tr></tbody></table>
    <h2>OEM / orijinal numaralar</h2>
    <ul class="oem-list">${p.oem.map((o) => `<li><span class="mono">${esc(o)}</span><button type="button" class="btn-link" data-copy="${esc(o)}">Kopyala</button></li>`).join('')}</ul>
    <h2>Uyumlu araçlar</h2>
    <table class="spec fit"><thead><tr><th scope="col">Marka / model</th><th scope="col">Motor</th><th scope="col">Yıl</th></tr></thead><tbody>${p.fits.map((id) => { const v = vehById[id]; return `<tr data-veh="${id}"><td>${esc(v.make)} ${esc(v.model)}</td><td>${esc(v.engine)}</td><td>${esc(v.years)}</td></tr>`; }).join('')}</tbody></table>
  </div>
</article>
${alts.length ? `<section class="wrap block" aria-labelledby="alt-h"><div class="block-head"><h2 id="alt-h">Aynı araç için muadiller</h2></div><ul class="plist">${alts.map((a) => productRow(a, root)).join('')}</ul></section>` : ''}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
  return page({ title: `${p.brand} ${p.name} ${p.oem[0]} | ${brand.name}`, desc: `${p.brand} ${p.name}. OEM ${p.oem.join(', ')}. ${p.fits.map((f) => vehById[f].make + ' ' + vehById[f].model).join(', ')} ile uyumlu.`, root, body, path: 'urun' });
}

function searchPage() {
  const root = '../';
  const body = `
<div class="wrap crumbs"><a href="${root}index.html">Ana sayfa</a> / <span>Arama</span></div>
<section class="wrap block results" aria-labelledby="s-h">
  <div class="results-head"><h1 id="s-h" data-search-title>Arama</h1><p class="count" data-count aria-live="polite"></p></div>
  <ul class="plist" data-search-results></ul>
  <p class="empty" data-empty hidden>Bu aramayla eşleşen parça bulamadık. OEM numarasını boşluksuz deneyin ya da <a href="https://wa.me/${brand.whatsapp}">WhatsApp'tan sorun</a>.</p>
  <template id="row-tpl">${productRow({ sku: 'SKU', cat: data.categories[0].slug, name: 'NAME', brand: 'BRAND', oem: ['OEM'], price: 0, stock: 1, fits: [], drawing: 'filter' }, root)}</template>
</section>`;
  return page({ title: `Arama | ${brand.name}`, desc: 'Ürün adı, stok kodu ya da OEM numarasıyla parça arayın.', root, body, path: 'ara' });
}

function cartPage() {
  const root = '../';
  const body = `
<div class="wrap crumbs"><a href="${root}index.html">Ana sayfa</a> / <span>Sepet</span></div>
<section class="wrap cart" aria-labelledby="c-h">
  <h1 id="c-h">Sepet</h1>
  <div class="cart-grid">
    <div>
      <table class="cart-table" data-cart-table hidden><thead><tr><th scope="col">Ürün</th><th scope="col">Adet</th><th scope="col">Tutar</th><th scope="col"><span class="sr">Kaldır</span></th></tr></thead><tbody data-cart-body></tbody></table>
      <p class="empty" data-cart-empty>Sepetiniz boş. <a href="${root}index.html#kategoriler">Kategorilere göz atın</a>.</p>
    </div>
    <aside class="summary" aria-label="Sipariş özeti" data-summary hidden>
      <h2>Özet</h2>
      <dl><dt>Ara toplam</dt><dd data-sub></dd><dt>Kargo</dt><dd data-ship></dd><dt class="total">Toplam</dt><dd class="total" data-total></dd></dl>
      <div class="free-bar" aria-hidden="true"><span data-free-fill></span></div>
      <p class="free-note" data-free-note></p>
      <form class="checkout" data-checkout novalidate>
        <label for="vin">Şasi numarası <span class="opt">(isteğe bağlı, uyum kontrolü için)</span></label>
        <input id="vin" name="vin" maxlength="17" autocomplete="off" placeholder="17 haneli VIN" data-vin>
        <p class="field-err" data-vin-err hidden>Şasi numarası 17 karakter olmalı; I, O ve Q harfleri kullanılmaz.</p>
        <button class="btn-dark big" type="submit">Siparişi tamamla</button>
        <p class="demo-small">Demo: ödeme alınmaz, sipariş gönderilmez.</p>
      </form>
      <div class="done" data-done hidden tabindex="-1"><h3>Sipariş alındı (demo)</h3><p data-done-text></p></div>
    </aside>
  </div>
</section>`;
  return page({ title: `Sepet | ${brand.name}`, desc: 'Sepetinizdeki parçalar ve kargo bilgisi.', root, body, path: 'sepet' });
}

function panelPage() {
  const root = '../../';
  const body = `
<div class="wrap crumbs"><a href="${root}index.html">Ana sayfa</a> / <span>Panel</span> / <span>Ürün yükle</span></div>
<section class="wrap panel" aria-labelledby="p-h">
  <div class="panel-head">
    <h1 id="p-h">Toplu ürün yükleme</h1>
    <p>Tedarikçi listenizi Excel'den CSV olarak kaydedip buraya bırakın. Yüklemeden önce her satır kontrol edilir; hatalı satırlar işaretlenir, mevcut stok kodları güncellenir.</p>
  </div>
  <div class="panel-grid">
    <div>
      <label class="drop" data-drop>
        <input type="file" accept=".csv,text/csv" data-file class="sr">
        ${icon('up')}<span><b>CSV dosyasını sürükleyin</b> ya da seçmek için tıklayın</span>
        <small class="mono">Sütunlar: ${data.upload.columns.join(' ; ')}</small>
      </label>
      <button type="button" class="btn-line" data-sample>Örnek tedarikçi listesini dene</button>
      <div class="bulk">
        <h2>Toplu fiyat güncelle</h2>
        <form data-bulk>
          <label for="bulk-cat">Kategori</label>
          <select id="bulk-cat" data-bulk-cat><option value="">Tümü</option>${data.categories.map((c) => `<option value="${c.slug}">${esc(c.name)}</option>`).join('')}</select>
          <label for="bulk-pct">Değişim (%)</label>
          <input id="bulk-pct" type="number" step="0.5" value="8" data-bulk-pct>
          <button class="btn-dark" type="submit">Önizle</button>
        </form>
        <p class="bulk-out" data-bulk-out aria-live="polite"></p>
      </div>
    </div>
    <div>
      <div class="report" data-report hidden aria-live="polite">
        <p class="report-sum" data-report-sum></p>
        <table class="cart-table up-table"><thead><tr><th scope="col">Satır</th><th scope="col">Stok kodu</th><th scope="col">Ürün</th><th scope="col">Fiyat</th><th scope="col">Durum</th></tr></thead><tbody data-report-body></tbody></table>
        <button class="btn-dark" type="button" data-commit disabled>Geçerli satırları kaydet</button>
        <p class="demo-small">Demo: kayıt tarayıcıda kalır, sunucuya gönderilmez.</p>
      </div>
      <p class="panel-empty" data-report-empty>Henüz dosya yüklenmedi. Sağdaki kontrol raporu dosyayı bıraktığınızda burada görünür.</p>
    </div>
  </div>
</section>`;
  return page({ title: `Ürün yükle | ${brand.name} panel`, desc: 'Toplu ürün yükleme ve fiyat güncelleme (demo).', root, body, path: 'panel', scripts: ['shop.js', 'panel.js'], bodyClass: 'is-panel' });
}

function notFound() {
  return page({ title: `Sayfa bulunamadı | ${brand.name}`, desc: 'Sayfa bulunamadı.', root: '/freelancer-demos/parts/', path: '404', body: `<section class="wrap block"><h1>Bu sayfa yok</h1><p>Aradığınız parça başka bir sayfaya taşınmış olabilir. <a href="/freelancer-demos/parts/index.html">Ana sayfaya dönün</a> ya da üstteki aramayı kullanın.</p></section>` });
}

// ---------- write ----------
await rm(out, { recursive: true, force: true });
const write = async (rel, html) => { const f = join(out, rel); await mkdir(dirname(f), { recursive: true }); await writeFile(f, html); };
await write('index.html', home());
for (const c of data.categories) await write(`kategori/${c.slug}/index.html`, category(c));
for (const p of data.products) await write(`urun/${p.sku.toLowerCase()}/index.html`, product(p));
await write('ara/index.html', searchPage());
await write('sepet/index.html', cartPage());
await write('panel/urun-yukle/index.html', panelPage());
await write('404.html', notFound());
await mkdir(join(out, 'assets'), { recursive: true });
for (const f of ['styles.css', 'shop.js', 'panel.js', 'favicon.svg']) await cp(join(here, 'src', f), join(out, 'assets', f));
await cp(join(here, 'src/fonts'), join(out, 'assets/fonts'), { recursive: true });
// The 3D ball joint on the home page is bundled with three.js. Install once: npm i three@0.170.0 esbuild@0.24.0
// in a folder outside the repo and point PARTS_DEPS at its node_modules.
{
  const deps = process.env.PARTS_DEPS || '/tmp/p3d/node_modules';
  const { build: esbuild } = await import(join(deps, 'esbuild/lib/main.js'));
  await esbuild({ entryPoints: [join(here, 'src/hero3d.js')], bundle: true, minify: true, format: 'esm', target: 'es2020', outfile: join(out, 'assets/hero3d.js'), nodePaths: [deps], legalComments: 'eof', logLevel: 'warning' });
}
console.log(`Built ${data.categories.length + data.products.length + 5} pages into dist/`);
