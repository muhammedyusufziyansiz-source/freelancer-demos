// Rotil panel demo: bulk product upload from a supplier CSV, with a row-by-row check before saving,
// and a bulk price change preview. Runs only in the browser.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const cat = JSON.parse($('#catalog').textContent);
  const cats = new Set(cat.categories.map((c) => c.slug));
  const vehicles = new Set(cat.vehicles.map((v) => v.id));
  const existing = new Map(cat.products.map((p) => [p.sku, p]));
  const tl = (n) => n.toLocaleString('tr-TR') + ' TL';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let valid = [];

  function parse(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) return { error: 'Dosya boş.' };
    const delim = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
    const head = lines[0].split(delim).map((h) => h.trim().toLowerCase());
    const missing = cat.upload.columns.filter((c) => !head.includes(c));
    if (missing.length) return { error: `Eksik sütun: ${missing.join(', ')}. İlk satır sütun adlarını içermeli.` };
    const rows = lines.slice(1).map((l, i) => {
      const cells = l.split(delim);
      const r = Object.fromEntries(head.map((h, j) => [h, (cells[j] || '').trim()]));
      return { line: i + 2, ...r };
    });
    return { rows };
  }

  function check(r) {
    const errs = [], warns = [];
    if (!/^[A-Z]{2}-\d{4,6}$/.test(r.stok_kodu)) errs.push('stok kodu biçimi hatalı');
    if (!r.urun_adi) errs.push('ürün adı boş');
    if (!r.marka) errs.push('marka boş');
    if (!r.kategori) errs.push('kategori boş');
    else if (!cats.has(r.kategori)) errs.push(`bilinmeyen kategori “${r.kategori}”`);
    const price = Number(r.fiyat.replace(',', '.'));
    if (!(price > 0)) errs.push('fiyat sayı değil');
    const stock = Number(r.stok);
    if (!Number.isInteger(stock) || stock < 0) errs.push('stok tam sayı değil');
    if (!r.oem) warns.push('OEM yok, aramada bulunması zorlaşır');
    const fits = r.uyumlu_araclar ? r.uyumlu_araclar.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const unknown = fits.filter((f) => !vehicles.has(f));
    if (unknown.length) warns.push(`tanımsız araç: ${unknown.join(', ')}`);
    const old = existing.get(r.stok_kodu);
    return { errs, warns, price, stock, update: !!old, old };
  }

  function report(text) {
    const res = parse(text);
    const rep = $('[data-report]'), emptyEl = $('[data-report-empty]');
    emptyEl.hidden = true; rep.hidden = false;
    if (res.error) {
      $('[data-report-sum]').innerHTML = `<span class="bad">${esc(res.error)}</span>`;
      $('[data-report-body]').innerHTML = ''; $('[data-commit]').disabled = true; valid = []; return;
    }
    valid = [];
    let nNew = 0, nUpd = 0, nErr = 0;
    $('[data-report-body]').innerHTML = res.rows.map((r) => {
      const c = check(r);
      let status;
      if (c.errs.length) { nErr++; status = `<span class="st-err">Hata: ${esc(c.errs.join('; '))}</span>`; }
      else {
        valid.push(r);
        if (c.update) { nUpd++; status = `<span class="st-upd">Güncellenecek: fiyat ${tl(c.old.price)} → ${tl(c.price)}, stok ${c.old.stock} → ${c.stock}</span>`; }
        else { nNew++; status = '<span class="st-ok">Yeni ürün</span>'; }
        if (c.warns.length) status += `<br><small>Uyarı: ${esc(c.warns.join('; '))}</small>`;
      }
      return `<tr><td class="mono">${r.line}</td><td class="mono">${esc(r.stok_kodu || '—')}</td><td>${esc(r.urun_adi || '—')}</td><td class="mono">${esc(r.fiyat || '—')}</td><td>${status}</td></tr>`;
    }).join('');
    $('[data-report-sum]').innerHTML = `${res.rows.length} satır okundu: ${nNew} yeni, ${nUpd} güncelleme` + (nErr ? `, <span class="bad">${nErr} hatalı satır kaydedilmeyecek</span>` : ', hata yok') + '.';
    $('[data-commit]').disabled = !valid.length;
    $('[data-commit]').textContent = valid.length ? `${valid.length} geçerli satırı kaydet` : 'Kaydedilecek satır yok';
  }

  const drop = $('[data-drop]'), file = $('[data-file]');
  const readFile = (f) => { if (!f) return; const rd = new FileReader(); rd.onload = () => report(String(rd.result)); rd.readAsText(f, 'utf-8'); };
  file.addEventListener('change', () => readFile(file.files[0]));
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => readFile(e.dataTransfer.files[0]));
  $('[data-sample]').addEventListener('click', () => report(cat.upload.sample));
  $('[data-commit]').addEventListener('click', (e) => {
    try { localStorage.setItem('rotil-uploaded', JSON.stringify(valid)); } catch {}
    e.target.disabled = true;
    $('[data-report-sum]').innerHTML += ` <b class="st-ok">${valid.length} satır kaydedildi (demo, tarayıcıda).</b>`;
  });

  $('[data-bulk]').addEventListener('submit', (e) => {
    e.preventDefault();
    const c = $('[data-bulk-cat]').value, pct = Number($('[data-bulk-pct]').value);
    const out = $('[data-bulk-out]');
    if (!Number.isFinite(pct) || pct === 0 || pct < -50 || pct > 100) { out.textContent = 'Değişim -50 ile 100 arasında, sıfırdan farklı olmalı.'; return; }
    const items = cat.products.filter((p) => !c || p.cat === c);
    const round = (n) => Math.round(n / 5) * 5;
    const ex = items.slice(0, 3).map((p) => `${p.sku}: ${tl(p.price)} → ${tl(round(p.price * (1 + pct / 100)))}`).join(' · ');
    out.textContent = `${items.length} ürünün fiyatı %${pct} ${pct > 0 ? 'artacak' : 'düşecek'} (5 TL'ye yuvarlanır). Örnek: ${ex}.`;
  });
})();
