// Rotil Yedek Parça demo: garage (vehicle picker), fitment flags, search, filters, cart and checkout.
// Everything runs in the browser; cart and garage live in localStorage. Nothing is sent anywhere.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const cat = JSON.parse($('#catalog').textContent);
  const root = document.body.dataset.root;
  const bySku = Object.fromEntries(cat.products.map((p) => [p.sku, p]));
  const vehById = Object.fromEntries(cat.vehicles.map((v) => [v.id, v]));
  const tl = (n) => n.toLocaleString('tr-TR') + ' TL';
  const norm = (s) => String(s).toLocaleLowerCase('tr-TR').replace(/[\s\-.]/g, '');
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  // ---------- toast ----------
  let toastEl, toastT;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // ---------- same-day cutoff ----------
  const cutEl = $('[data-cutoff]');
  function tickCutoff() {
    if (!cutEl) return;
    const [h, m] = cat.shop.cutoff.split(':').map(Number);
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
    const day = now.getDay();
    const end = new Date(now); end.setHours(h, m, 0, 0);
    const txt = $('[data-cutoff-text]', cutEl);
    if (day >= 1 && day <= 5 && now < end) {
      const mins = Math.ceil((end - now) / 60000);
      const hh = Math.floor(mins / 60), mm = mins % 60;
      txt.textContent = `Aynı gün kargo için ${hh ? hh + ' sa ' : ''}${mm} dk kaldı (${cat.shop.cutoff}'e kadar)`;
      cutEl.classList.remove('closed');
    } else {
      txt.textContent = `Şimdi verilen siparişler ilk iş günü ${cat.shop.cutoff}'e kadar kargoda`;
      cutEl.classList.add('closed');
    }
  }
  tickCutoff(); setInterval(tickCutoff, 30000);

  // ---------- garage ----------
  const garage = $('[data-garage]');
  const sel = { make: $('[data-g="make"]'), model: $('[data-g="model"]'), engine: $('[data-g="engine"]') };
  const fill = (el, opts, ph) => { el.innerHTML = `<option value="">${ph}</option>` + opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join(''); };
  const makes = [...new Set(cat.vehicles.map((v) => v.make))].sort();
  fill(sel.make, makes.map((m) => [m, m]), 'Marka');
  sel.make.addEventListener('change', () => {
    const models = [...new Set(cat.vehicles.filter((v) => v.make === sel.make.value).map((v) => v.model))];
    fill(sel.model, models.map((m) => [m, m]), 'Model'); sel.model.disabled = !sel.make.value;
    fill(sel.engine, [], 'Motor'); sel.engine.disabled = true; $('[data-g-save]').disabled = true;
  });
  sel.model.addEventListener('change', () => {
    const list = cat.vehicles.filter((v) => v.make === sel.make.value && v.model === sel.model.value);
    fill(sel.engine, list.map((v) => [v.id, `${v.engine} · ${v.years}`]), 'Motor'); sel.engine.disabled = !sel.model.value;
    $('[data-g-save]').disabled = true;
  });
  sel.engine.addEventListener('change', () => { $('[data-g-save]').disabled = !sel.engine.value; });
  $('[data-garage-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!sel.engine.value) return;
    store.set('rotil-car', sel.engine.value); garage.classList.remove('editing'); applyCar();
    toast('Aracınız kaydedildi. Uyan parçalar işaretlendi.');
  });
  $('[data-g-clear]').addEventListener('click', () => { store.set('rotil-car', null); applyCar(); sel.make.focus(); });

  function applyCar() {
    const id = store.get('rotil-car', null);
    const v = id && vehById[id];
    garage.classList.toggle('has-car', !!v);
    $('[data-g-clear]').hidden = !v;
    $('[data-garage-current]').innerHTML = v
      ? `<b>${v.make} ${v.model}</b> ${v.engine} · ${v.years} <button type="button" class="btn-link" data-g-edit>Değiştir</button>`
      : 'Araç seçilmedi. Aracınızı seçin, uyan parçaları işaretleyelim.';
    const edit = $('[data-g-edit]');
    if (edit) edit.addEventListener('click', () => { garage.classList.add('editing'); sel.make.focus(); });
    $$('[data-fits]').forEach((row) => {
      const flag = $('[data-fit-flag]', row);
      if (!flag) return;
      if (!v) { flag.hidden = true; row.classList.remove('dim-row'); return; }
      const ok = row.dataset.fits.split(' ').includes(id);
      flag.hidden = false; flag.className = 'fit-flag' + (flag.classList.contains('big') ? ' big' : '') + (ok ? ' yes' : ' no');
      flag.textContent = ok ? `✓ ${v.make} ${v.model} ${v.engine} ile uyumlu` : `✕ ${v.make} ${v.model} için uygun değil`;
    });
    $$('tr[data-veh]').forEach((tr) => tr.classList.toggle('mine', !!v && tr.dataset.veh === id));
    if (typeof applyFilters === 'function') applyFilters();
  }

  // ---------- cart ----------
  const getCart = () => store.get('rotil-cart', {});
  const setCart = (c) => { store.set('rotil-cart', c); renderCount(); };
  function renderCount() {
    const n = Object.values(getCart()).reduce((a, b) => a + b, 0);
    $$('[data-cart-count]').forEach((el) => (el.textContent = n));
  }
  function add(sku, qty = 1) {
    const p = bySku[sku]; if (!p || p.stock === 0) return;
    const c = getCart(); c[sku] = Math.min((c[sku] || 0) + qty, p.stock); setCart(c);
    const link = $('.cart-link'); link.classList.remove('bump'); void link.offsetWidth; link.classList.add('bump');
    toast(`${p.brand} ${p.name} sepete eklendi`);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (b && !b.disabled) {
      const q = $('[data-qty]'); const qty = q && b.closest('.pdp') ? Math.max(1, parseInt(q.value, 10) || 1) : 1;
      add(b.dataset.add, qty);
      const t = b.textContent; b.classList.add('added'); b.textContent = 'Eklendi ✓';
      setTimeout(() => { b.classList.remove('added'); b.textContent = t; }, 1400);
    }
    const cp = e.target.closest('[data-copy]');
    if (cp) { navigator.clipboard?.writeText(cp.dataset.copy).catch(() => {}); toast(`${cp.dataset.copy} kopyalandı`); }
  });
  renderCount();

  // ---------- shipping line on product page ----------
  const shipLine = $('[data-ship-line]');
  if (shipLine) {
    const p = bySku[$('.pdp').dataset.sku];
    shipLine.textContent = p.stock === 0 ? 'Şu an stokta yok. WhatsApp’tan sorarsanız tedarik süresini söyleriz.'
      : p.price >= cat.shop.freeShipping ? `Kargo bedava. ${$('[data-cutoff-text]').textContent}.` : `${tl(cat.shop.freeShipping)} üzeri siparişlerde kargo bedava.`;
  }

  // ---------- search ----------
  function search(q) {
    const n = norm(q); if (n.length < 2) return [];
    return cat.products.map((p) => {
      let score = 0;
      if (norm(p.sku) === n || p.oem.some((o) => norm(o) === n)) score = 100;
      else if (p.oem.some((o) => norm(o).includes(n)) || norm(p.sku).includes(n)) score = 60;
      else if (norm(p.name).includes(n)) score = 40;
      else if (norm(p.brand).includes(n)) score = 30;
      else { const words = q.toLocaleLowerCase('tr-TR').split(/\s+/).filter(Boolean); if (words.length && words.every((w) => `${p.name} ${p.brand} ${p.cat}`.toLocaleLowerCase('tr-TR').includes(w))) score = 20; }
      return { p, score };
    }).filter((r) => r.score).sort((a, b) => b.score - a.score).map((r) => r.p);
  }
  const input = $('[data-search]'), box = $('[data-suggest]');
  let active = -1;
  input.addEventListener('input', () => {
    const res = search(input.value).slice(0, 6); active = -1;
    if (input.value.trim().length < 2) { box.hidden = true; return; }
    box.innerHTML = res.length ? res.map((p) => `<a href="${root}urun/${p.sku.toLowerCase()}/index.html"><span>${p.brand} ${p.name}</span><span class="s-meta">${p.sku} · OEM ${p.oem[0]}</span><span class="s-price">${tl(p.price)}</span></a>`).join('') : '<p class="s-none">Eşleşen parça yok. Enter ile tüm sonuçlara bakın.</p>';
    box.hidden = false;
  });
  input.addEventListener('keydown', (e) => {
    const links = $$('a', box);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!links.length) return;
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((l, i) => l.setAttribute('aria-selected', i === active));
    } else if (e.key === 'Enter' && active >= 0 && links[active]) { e.preventDefault(); location.href = links[active].href; }
    else if (e.key === 'Escape') box.hidden = true;
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) box.hidden = true; });

  const resultsEl = $('[data-search-results]');
  if (resultsEl) {
    const q = new URLSearchParams(location.search).get('q') || '';
    input.value = q;
    const res = search(q);
    $('[data-search-title]').textContent = q ? `“${q}” için sonuçlar` : 'Arama';
    $('[data-count]').textContent = `${res.length} ürün`;
    $('[data-empty]').hidden = res.length > 0;
    const tpl = $('#row-tpl').innerHTML;
    resultsEl.innerHTML = res.map((p) => {
      const cname = cat.categories.find((c) => c.slug === p.cat).name;
      const el = document.createElement('template');
      el.innerHTML = tpl.replaceAll('urun/sku/', `urun/${p.sku.toLowerCase()}/`).replaceAll('SKU', p.sku).replaceAll('NAME', p.name).replaceAll('BRAND', p.brand).replace(/>OEM <span class="mono">OEM</, `>OEM <span class="mono">${p.oem.join(' · ')}<`);
      const li = el.content.firstElementChild;
      li.dataset.fits = p.fits.join(' '); li.dataset.brand = p.brand; li.dataset.price = p.price; li.dataset.stock = p.stock;
      $('.prow-meta span:last-child', li).textContent = cname;
      $('.price', li).firstChild.textContent = tl(p.price);
      const st = $('.stock', li); st.className = 'stock ' + (p.stock === 0 ? 'out' : p.stock < 10 ? 'low' : 'in'); st.textContent = p.stock === 0 ? 'Tükendi' : p.stock < 10 ? `Son ${p.stock} adet` : 'Stokta';
      const btn = $('[data-add]', li); btn.dataset.add = p.sku; if (p.stock === 0) { btn.disabled = true; btn.textContent = 'Gelince haber ver'; }
      return li.outerHTML;
    }).join('');
  }

  // ---------- filters & sort on category pages ----------
  const list = $('[data-list]');
  var applyFilters = list ? function () {
    const car = store.get('rotil-car', null);
    const onlyFit = $('[data-f="fits"]').checked, inStock = $('[data-f="instock"]').checked;
    const brands = $$('[data-f="brand"]:checked').map((i) => i.value);
    let shown = 0;
    $$('.prow', list).forEach((row) => {
      const ok = (!onlyFit || (car && row.dataset.fits.split(' ').includes(car))) && (!inStock || +row.dataset.stock > 0) && (!brands.length || brands.includes(row.dataset.brand));
      row.hidden = !ok; if (ok) shown++;
    });
    $('[data-count]').textContent = `${shown} ürün`;
    $('[data-empty]').hidden = shown > 0;
  } : null;
  const filtersEl = $('[data-filters]');
  if (filtersEl && matchMedia('(max-width: 900px)').matches) filtersEl.open = false;
  if (filtersEl) filtersEl.querySelector('summary').addEventListener('click', (e) => { if (!matchMedia('(max-width: 900px)').matches) e.preventDefault(); });
  if (list) {
    const fitBox = $('[data-f="fits"]');
    $$('[data-f]').forEach((i) => i.addEventListener('change', () => {
      if (i === fitBox && fitBox.checked && !store.get('rotil-car', null)) { fitBox.checked = false; toast('Önce üstten aracınızı seçin.'); sel.make.focus(); return; }
      applyFilters();
    }));
    const original = $$('.prow', list);
    $('[data-sort]').addEventListener('change', (e) => {
      const v = e.target.value;
      const rows = v === 'rel' ? original : [...original].sort((a, b) => (v === 'asc' ? 1 : -1) * (a.dataset.price - b.dataset.price));
      rows.forEach((r) => list.append(r));
    });
  }

  applyCar();

  // ---------- cart page ----------
  const body = $('[data-cart-body]');
  if (body) {
    function renderCart() {
      const c = getCart(); const items = Object.entries(c).filter(([s]) => bySku[s]);
      $('[data-cart-table]').hidden = !items.length; $('[data-cart-empty]').hidden = !!items.length; $('[data-summary]').hidden = !items.length;
      body.innerHTML = items.map(([s, q]) => { const p = bySku[s]; return `<tr><td class="c-name"><a href="${root}urun/${s.toLowerCase()}/index.html">${p.brand} ${p.name}</a><small>${s} · OEM ${p.oem[0]}</small></td><td><label class="sr" for="q-${s}">Adet</label><input id="q-${s}" type="number" min="1" max="${p.stock}" value="${q}" data-cq="${s}"></td><td class="mono">${tl(p.price * q)}</td><td><button type="button" class="btn-link" data-rm="${s}">Kaldır</button></td></tr>`; }).join('');
      const sub = items.reduce((a, [s, q]) => a + bySku[s].price * q, 0);
      const ship = sub >= cat.shop.freeShipping ? 0 : cat.shop.shippingFee;
      $('[data-sub]').textContent = tl(sub); $('[data-ship]').textContent = ship ? tl(ship) : 'Bedava'; $('[data-total]').textContent = tl(sub + ship);
      $('[data-free-fill]').style.width = Math.min(100, (sub / cat.shop.freeShipping) * 100) + '%';
      $('[data-free-note]').textContent = ship ? `Kargonun bedava olması için ${tl(cat.shop.freeShipping - sub)} daha ekleyin.` : 'Kargo bedava.';
    }
    body.addEventListener('change', (e) => {
      const s = e.target.dataset.cq; if (!s) return;
      const c = getCart(); c[s] = Math.max(1, Math.min(bySku[s].stock, parseInt(e.target.value, 10) || 1)); setCart(c); renderCart();
    });
    body.addEventListener('click', (e) => { const s = e.target.dataset.rm; if (!s) return; const c = getCart(); delete c[s]; setCart(c); renderCart(); });
    $('[data-checkout]').addEventListener('submit', (e) => {
      e.preventDefault();
      const vin = $('[data-vin]'); const v = vin.value.trim().toUpperCase();
      const bad = v && !/^[A-HJ-NPR-Z0-9]{17}$/.test(v);
      vin.setAttribute('aria-invalid', bad ? 'true' : 'false'); $('[data-vin-err]').hidden = !bad;
      if (bad) { vin.focus(); return; }
      const no = 'RT' + Date.now().toString().slice(-6);
      e.target.hidden = true;
      const done = $('[data-done]'); done.hidden = false;
      $('[data-done-text]').textContent = `Sipariş no ${no}. ${v ? 'Şasi numaranızla uyumu kontrol edip' : 'Siparişinizi hazırlayıp'} kargo takip numarasını SMS ile göndereceğiz. (Demo: gerçek sipariş oluşmadı.)`;
      done.focus(); setCart({});
    });
    renderCart();
  }

  // ---------- hero drawing: draw the lines once ----------
  const hero = $('.hero-svg');
  if (hero && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    $$('circle, line, rect, path', hero).forEach((el, i) => {
      const len = el.getTotalLength ? el.getTotalLength() : 0; if (!len) return;
      el.style.strokeDasharray = len; el.style.strokeDashoffset = len;
      el.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 900, delay: 120 + i * 28, easing: 'ease-out', fill: 'forwards' })
        .finished.then(() => { el.style.strokeDasharray = ''; el.style.strokeDashoffset = ''; }).catch(() => {});
    });
  }
})();
