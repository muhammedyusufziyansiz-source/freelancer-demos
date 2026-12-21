// Order tracking: look up an order by ID and email, show its status timeline, and when it's ready,
// build the finished files into a ZIP in the browser. Demo orders advance on a simulated clock.
(function () {
  'use strict';
  const form = document.getElementById('track-form');
  if (!form || !window.Rz) return;
  const { cfg, money, plural } = window.Rz;
  const tr = cfg.tracking;
  const $ = (id) => document.getElementById(id);
  const result = $('result');
  const lookupError = $('lookup-error');
  const timelineEl = $('timeline');
  const statusLine = $('status-line');
  const download = $('download');
  const dlBtn = $('dl-btn');
  const dlNote = $('dl-note');
  let active = null; // { order, stageTimes }
  let timer = null;
  let lastStage = -1;

  const fmtTime = (ms) => new Date(ms).toLocaleString(cfg.locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  // ---------- lookup ----------
  function sampleOrder() {
    const s = tr.sample;
    const now = Date.now();
    return { order: { id: s.id, email: s.email, name: s.name, service: s.service, package: s.package, files: s.files, createdAt: now - s.stageHoursAgo[0] * 3600e3, sample: true }, stageTimes: s.stageHoursAgo.map((h) => now - h * 3600e3) };
  }
  function find(id, email) {
    id = id.toUpperCase();
    email = email.toLowerCase();
    if (id === tr.sample.id && email === tr.sample.email.toLowerCase()) return sampleOrder();
    const o = window.Rz.orders.load().find((x) => x.id === id && x.email === email);
    if (!o) return null;
    return { order: o, stageTimes: tr.stages.map((st) => o.createdAt + (st.atMinutes * 60e3) / (tr.timeScale || 1)) };
  }

  function setError(name, msg) {
    const slot = form.querySelector(`[data-error-for="${name}"]`);
    const el = form.elements[name];
    slot.textContent = msg;
    slot.id = slot.id || `err-${name}`;
    if (msg) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', slot.id); }
    else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    lookup(true);
  });
  form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid') === 'true') setError(e.target.name, ''); });

  function lookup(focusResult) {
    const id = form.elements.orderId.value.trim();
    const email = form.elements.email.value.trim();
    const idMsg = !id ? 'Enter your order ID.' : /^RZ-[A-Z0-9]{4,8}$/i.test(id) ? '' : 'Order IDs look like RZ-48213.';
    const emMsg = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'Enter the email you ordered with.';
    setError('orderId', idMsg);
    setError('email', emMsg);
    lookupError.hidden = true;
    if (idMsg || emMsg) { (idMsg ? form.elements.orderId : form.elements.email).focus(); return; }
    const found = find(id, email);
    if (!found) {
      stop();
      result.hidden = true;
      lookupError.textContent = `We couldn't find order ${id.toUpperCase()} for that email. Check both against your confirmation. Demo orders are only stored in the browser they were placed in.`;
      lookupError.hidden = false;
      return;
    }
    active = found;
    lastStage = -1;
    renderHead();
    tick();
    stop();
    timer = setInterval(tick, 1000);
    result.hidden = false;
    if (focusResult) result.focus();
  }
  const stop = () => { if (timer) clearInterval(timer); timer = null; };

  // ---------- rendering ----------
  function renderHead() {
    const o = active.order;
    const s = window.Rz.service(o.service);
    const p = s.packages.find((x) => x.id === o.package);
    $('result-h').textContent = `Order ${o.id}`;
    const total = o.totalPaise != null ? o.totalPaise : window.Rz.totals(p.price, o.files.length, cfg.gstRate).total;
    $('result-meta').textContent = `${s.name}, ${p.name} · ${plural(o.files.length, 'image', 'images')} · ${money(total)} · placed ${fmtTime(o.createdAt)}${o.sample ? ' · sample order' : ''}`;
    dlNote.textContent = '';
    $('dl-label').textContent = `Download finished photos (ZIP, ${plural(o.files.length, 'file', 'files')})`;
  }

  function stageIndex(now) {
    let idx = 0;
    active.stageTimes.forEach((t, i) => { if (now >= t) idx = i; });
    return idx;
  }

  function tick() {
    if (!active) return;
    const now = Date.now();
    const idx = stageIndex(now);
    if (idx === lastStage) return;
    lastStage = idx;
    timelineEl.innerHTML = '';
    tr.stages.forEach((st, i) => {
      const li = document.createElement('li');
      li.className = i < idx || (i === idx && i === tr.stages.length - 1) ? 'is-done' : i === idx ? 'is-current' : 'is-next';
      li.dataset.stage = st.id;
      if (i === idx) li.setAttribute('aria-current', 'step');
      const when = active.stageTimes[i];
      li.innerHTML = `<span class="tl-dot" aria-hidden="true"></span><div><p class="tl-label"></p><p class="tl-text"></p><p class="tl-time"></p></div>`;
      li.querySelector('.tl-label').textContent = st.label + (li.className === 'is-done' ? '' : li.className === 'is-current' ? ' (now)' : '');
      li.querySelector('.tl-text').textContent = st.text;
      li.querySelector('.tl-time').textContent = i <= idx ? fmtTime(when) : `Expected around ${fmtTime(when)}`;
      timelineEl.appendChild(li);
    });
    const st = tr.stages[idx];
    const ready = idx === tr.stages.length - 1;
    const badge = $('result-badge');
    badge.textContent = st.label;
    badge.className = 'badge' + (ready ? ' badge-ok' : '');
    statusLine.textContent = ready ? 'Your photos are ready. Download them below; you can ask for changes within 7 days.' : `Status: ${st.label}. ${st.text}`;
    download.hidden = !ready;
    if (ready) { renderFinished(); stop(); }
  }

  function renderFinished() {
    const o = active.order;
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cfg.afterArt[o.service]);
    const list = $('finished');
    list.innerHTML = '';
    o.files.slice(0, 6).forEach((name) => {
      const li = document.createElement('li');
      const img = document.createElement('img');
      img.src = src;
      img.alt = `Edited: ${name}`;
      img.width = 160;
      img.height = 120;
      const cap = document.createElement('span');
      cap.textContent = name;
      li.append(img, cap);
      list.appendChild(li);
    });
    if (o.files.length > 6) {
      const li = document.createElement('li');
      li.className = 'finished-more';
      li.textContent = `+${o.files.length - 6} more`;
      list.appendChild(li);
    }
  }

  // ---------- ZIP (store method, no compression; enough for SVG files) ----------
  const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    const enc = new TextEncoder();
    const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [];
    const central = [];
    let offset = 0;
    files.forEach((f) => {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
      local.setUint16(10, time, true); local.setUint16(12, date, true); local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true); local.setUint32(22, data.length, true); local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
      parts.push(new Uint8Array(local.buffer), name, data);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true); cd.setUint16(10, 0, true);
      cd.setUint16(12, time, true); cd.setUint16(14, date, true); cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true);
      cd.setUint16(28, name.length, true); cd.setUint16(30, 0, true); cd.setUint16(32, 0, true); cd.setUint16(34, 0, true); cd.setUint16(36, 0, true); cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
      central.push(new Uint8Array(cd.buffer), name);
      offset += 30 + name.length + data.length;
    });
    const cdSize = central.reduce((n, p) => n + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }

  dlBtn.addEventListener('click', () => {
    if (!active) return;
    const o = active.order;
    const s = window.Rz.service(o.service);
    const svg = cfg.afterArt[o.service];
    const pad = (n) => String(n).padStart(2, '0');
    const files = o.files.map((name, i) => ({ name: `${pad(i + 1)}-${name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-')}-edited.svg`, data: `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n` }));
    files.push({
      name: 'README.txt',
      data: `${cfg.brand.name} (concept demo)\r\nOrder ${o.id}: ${s.name}\r\n\r\nThis ZIP was generated in your browser for the demo. The files are sample edited illustrations, not your uploaded photos.\r\nIn the live service this download holds your finished full-resolution images.\r\n`
    });
    const blob = zip(files);
    const filename = `${cfg.brand.short.toLowerCase()}-${o.id}.zip`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    dlNote.textContent = `Downloaded ${filename}: ${plural(o.files.length, 'edited image', 'edited images')} and a README.`;
  });

  // ---------- sample, recent orders, link prefill ----------
  function fill(id, email) {
    form.elements.orderId.value = id;
    form.elements.email.value = email;
    lookup(true);
  }
  $('use-sample').addEventListener('click', () => fill(tr.sample.id, tr.sample.email));

  const recent = window.Rz.orders.load();
  if (recent.length) {
    const list = $('recent-list');
    recent.slice(0, 5).forEach((o) => {
      const s = window.Rz.service(o.service);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'text-btn';
      b.textContent = `${o.id} · ${s ? s.name.split(' ')[0] : ''} · ${plural(o.files.length, 'image', 'images')}`;
      b.addEventListener('click', () => fill(o.id, o.email));
      li.appendChild(b);
      list.appendChild(li);
    });
    $('recent').hidden = false;
  }

  const params = new URLSearchParams(location.search);
  if (params.get('id') && params.get('email')) {
    form.elements.orderId.value = params.get('id');
    form.elements.email.value = params.get('email');
    lookup(false);
  }
})();
