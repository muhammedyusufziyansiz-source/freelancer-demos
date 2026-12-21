// Order flow: service and package -> photos -> details -> review and demo payment.
// Config comes from #rz-config, which the build writes from content/site.json.
(function () {
  'use strict';
  const form = document.getElementById('order-form');
  if (!form || !window.Rz) return;
  const { cfg, money, rupees, totals, plural } = window.Rz;
  const oc = cfg.order;
  const endpoint = form.dataset.endpoint || '';
  const MAX_BYTES = oc.maxFileMB * 1024 * 1024;
  const extRe = new RegExp(`\\.(${oc.acceptExt.join('|')})$`, 'i');

  const $ = (id) => document.getElementById(id);
  const layout = $('order-layout');
  const stepper = $('stepper');
  const errorsBox = $('form-errors');
  const sendError = $('send-error');
  const nextBtn = $('next-btn');
  const backBtn = $('back-btn');
  const payBtn = $('pay-btn');
  const success = $('success');
  const steps = Array.from(form.querySelectorAll('.step'));
  let current = 1;
  let reached = 1;
  let photos = []; // { file, url }

  // ---------- state helpers ----------
  const service = () => window.Rz.service((form.querySelector('input[name="service"]:checked') || {}).value);
  const pkg = () => {
    const s = service();
    const id = (form.querySelector('input[name="package"]:checked') || {}).value;
    return s && s.packages.find((p) => p.id === id);
  };
  const price = () => {
    const p = pkg();
    return totals(p ? p.price : 0, photos.length, cfg.gstRate);
  };

  function setError(name, message) {
    const slot = form.querySelector(`[data-error-for="${name}"]`);
    if (slot) { slot.textContent = message || ''; slot.id = slot.id || `err-${name}`; }
    const field = form.elements.namedItem(name);
    const els = !field ? [] : field instanceof RadioNodeList ? Array.from(field) : [field];
    els.forEach((el) => {
      if (message) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', slot ? slot.id : ''); }
      else { el.removeAttribute('aria-invalid'); if (slot && el.getAttribute('aria-describedby') === slot.id) el.removeAttribute('aria-describedby'); }
    });
  }

  // ---------- step 1: service and package ----------
  function renderPackages(keepId) {
    const s = service();
    const box = $('package-options');
    box.innerHTML = '';
    if (!s) { box.innerHTML = '<p class="muted">Choose a service to see its packages.</p>'; return; }
    s.packages.forEach((p) => {
      const label = document.createElement('label');
      label.className = 'pick pick-pkg';
      label.innerHTML = `<input type="radio" name="package" value="${p.id}"><span><strong>${p.name}</strong><em>${rupees(p.price)} <small>per image</small></em><small>${p.turnaroundHours} h turnaround · ${plural(p.revisions, 'revision', 'revisions')}</small><small class="pk-features">${p.features.join(' · ')}</small></span>`;
      box.appendChild(label);
    });
    const keep = keepId && box.querySelector(`input[value="${CSS.escape(keepId)}"]`);
    if (keep) keep.checked = true;
  }

  form.addEventListener('change', (e) => {
    if (e.target.name === 'service') {
      const prev = (form.querySelector('input[name="package"]:checked') || {}).value;
      renderPackages(prev);
      setError('service', '');
    }
    if (e.target.name === 'package') setError('package', '');
    if (e.target.name === 'rights' && e.target.checked) setError('rights', '');
    update();
  });
  form.addEventListener('input', (e) => {
    if (e.target.name === 'instructions') $('instructions-count').textContent = `${e.target.value.length} / ${e.target.maxLength}`;
    if (e.target.getAttribute('aria-invalid') === 'true') setError(e.target.name, check(e.target.name));
  });
  form.addEventListener('focusout', (e) => {
    if (['name', 'email', 'phone'].includes(e.target.name) && e.target.value) setError(e.target.name, check(e.target.name));
  });

  // ---------- step 2: photos ----------
  const input = $('photos');
  const drop = $('drop');
  const thumbs = $('thumbs');
  const mb = (n) => (n / 1024 / 1024).toFixed(1);

  function addFiles(list) {
    const problems = [];
    Array.from(list).forEach((file) => {
      const typeOk = oc.acceptMime.includes(file.type) || extRe.test(file.name);
      if (!typeOk) return problems.push(`${file.name} is not a supported image. Use JPG, PNG, WEBP, HEIC or TIFF.`);
      if (file.size > MAX_BYTES) return problems.push(`${file.name} is ${mb(file.size)} MB; the limit is ${oc.maxFileMB} MB per file.`);
      if (file.size === 0) return problems.push(`${file.name} is empty.`);
      if (photos.length >= oc.maxFiles) return problems.push(`An order can hold ${oc.maxFiles} photos. ${file.name} was not added.`);
      if (photos.some((p) => p.file.name === file.name && p.file.size === file.size)) return;
      photos.push({ file, url: URL.createObjectURL(file) });
    });
    input.value = '';
    renderThumbs();
    setError('photos', problems.join(' '));
    update();
  }

  function renderThumbs() {
    thumbs.innerHTML = '';
    photos.forEach((p, i) => {
      const li = document.createElement('li');
      if (/image\/(jpeg|png|webp)/.test(p.file.type)) {
        const img = document.createElement('img');
        img.src = p.url;
        img.alt = '';
        li.appendChild(img);
      } else {
        const fb = document.createElement('div');
        fb.className = 'thumb-fallback';
        fb.textContent = (p.file.name.split('.').pop() || 'file').toUpperCase();
        li.appendChild(fb);
      }
      const name = document.createElement('span');
      name.className = 'thumb-name';
      name.textContent = p.file.name;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
      btn.setAttribute('aria-label', `Remove ${p.file.name}`);
      btn.addEventListener('click', () => {
        URL.revokeObjectURL(p.url);
        photos.splice(i, 1);
        renderThumbs();
        setError('photos', '');
        update();
        const next = thumbs.querySelectorAll('button')[Math.min(i, photos.length - 1)];
        (next || input).focus();
      });
      li.append(name, btn);
      thumbs.appendChild(li);
    });
  }

  input.addEventListener('change', () => addFiles(input.files));
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('is-over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer) addFiles(e.dataTransfer.files); });

  // ---------- live price and summary ----------
  function setSum(key, value, empty) {
    const dd = document.querySelector(`[data-sum="${key}"]`);
    if (!dd) return;
    dd.textContent = value;
    dd.classList.toggle('is-empty', !!empty);
  }
  function update() {
    const s = service();
    const p = pkg();
    const t = price();
    setSum('service', s ? s.name : 'Not chosen yet', !s);
    setSum('package', p ? `${p.name}, ${rupees(p.price)} per image` : 'Not chosen yet', !p);
    setSum('count', photos.length ? plural(photos.length, 'photo', 'photos') : 'None added', !photos.length);
    setSum('subtotal', money(t.subtotal));
    setSum('gst', money(t.gst));
    setSum('total', money(t.total));
    const line = $('price-line');
    if (!p) line.textContent = 'Choose a package in step 1 to see the price.';
    else if (!photos.length) line.textContent = `${p.name}: ${rupees(p.price)} per image. Add photos to see your total.`;
    else line.innerHTML = `<span>${plural(photos.length, 'image', 'images')} × ${rupees(p.price)}</span> = <strong>${money(t.subtotal)}</strong> <span class="muted">+ ${cfg.gstLabel} ${money(t.gst)}</span>`;
    payBtn.querySelector('.btn-label').textContent = p && photos.length ? `Pay ${money(t.total)}` : 'Pay';
  }

  // ---------- validation ----------
  const labels = { service: 'Service', package: 'Package', photos: 'Photos', name: 'Full name', email: 'Email', phone: 'WhatsApp or mobile number', rights: 'Photo rights' };
  const stepFields = { 1: ['service', 'package'], 2: ['photos'], 3: ['name', 'email', 'phone'], 4: ['rights'] };

  function phoneDigits(v) {
    let d = v.replace(/[\s().-]/g, '');
    if (/^\+91/.test(d)) d = d.slice(3);
    else if (/^91\d{10}$/.test(d)) d = d.slice(2);
    else if (/^0\d{10}$/.test(d)) d = d.slice(1);
    return d;
  }
  function check(name) {
    const f = form.elements;
    const v = f[name] && typeof f[name].value === 'string' ? f[name].value.trim() : '';
    switch (name) {
      case 'service': return service() ? '' : 'Choose the kind of editing you need.';
      case 'package': return pkg() ? '' : 'Choose a package.';
      case 'photos': return photos.length ? '' : 'Add at least one photo.';
      case 'name': return v.length >= 2 ? '' : 'Enter your name.';
      case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter an email address like name@example.com.';
      case 'phone': return /^[6-9]\d{9}$/.test(phoneDigits(v)) ? '' : 'Enter a 10-digit Indian mobile number, for example 98765 43210.';
      case 'rights': return f.rights.checked ? '' : 'Confirm you can have these photos edited.';
      default: return '';
    }
  }
  function focusTarget(name) {
    if (name === 'service') return form.querySelector('input[name="service"]:checked') || form.querySelector('input[name="service"]');
    if (name === 'package') return form.querySelector('input[name="package"]:checked') || form.querySelector('input[name="package"]') || form.querySelector('input[name="service"]');
    if (name === 'photos') return input;
    return form.elements[name];
  }
  function validateStep(n) {
    const failed = [];
    stepFields[n].forEach((name) => {
      const msg = check(name);
      if (name !== 'photos' || msg) setError(name, msg);
      if (msg) failed.push({ name, msg });
    });
    const list = errorsBox.querySelector('ul');
    list.innerHTML = '';
    failed.forEach(({ name, msg }) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const target = focusTarget(name);
      a.href = `#${target.id || 'order-form'}`;
      a.textContent = `${labels[name]}: ${msg}`;
      a.addEventListener('click', (e) => { e.preventDefault(); target.focus(); });
      li.appendChild(a);
      list.appendChild(li);
    });
    errorsBox.hidden = failed.length === 0;
    if (failed.length) errorsBox.focus();
    return failed.length === 0;
  }

  // ---------- step navigation ----------
  function show(n, { focus = true } = {}) {
    current = n;
    reached = Math.max(reached, n);
    steps.forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
    stepper.querySelectorAll('button').forEach((b) => {
      const k = Number(b.dataset.goto);
      b.disabled = k > reached;
      b.classList.toggle('is-done', k < n || (k <= reached && k !== n));
      if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    backBtn.hidden = n === 1;
    nextBtn.hidden = n === 4;
    errorsBox.hidden = true;
    sendError.hidden = true;
    if (n === 4) renderReview();
    if (focus) {
      const h = steps[n - 1].querySelector('h2');
      h.focus({ preventScroll: true });
      const top = stepper.getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo({ top, behavior: 'auto' });
    }
  }
  nextBtn.addEventListener('click', () => { if (validateStep(current)) show(current + 1); });
  backBtn.addEventListener('click', () => show(current - 1));
  stepper.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-goto]');
    if (!b || b.disabled) return;
    const k = Number(b.dataset.goto);
    if (k > current) { for (let i = current; i < k; i++) if (!validateStep(i)) { if (i !== current) show(i); return; } }
    show(k);
  });

  // ---------- step 4: review ----------
  function renderReview() {
    const s = service();
    const p = pkg();
    const t = price();
    const f = form.elements;
    const rows = [
      ['Service', s.name, 1],
      ['Package', `${p.name}: ${p.turnaroundHours} h turnaround, ${plural(p.revisions, 'revision', 'revisions')}`, 1],
      ['Photos', `${plural(photos.length, 'photo', 'photos')}: ${photos.slice(0, 3).map((x) => x.file.name).join(', ')}${photos.length > 3 ? ` and ${photos.length - 3} more` : ''}`, 2],
      ['Instructions', f.instructions.value.trim() || 'None', 2],
      ['Contact', `${f.name.value.trim()}, ${f.email.value.trim()}, ${f.phone.value.trim()}${f.whatsappUpdates.checked ? ' (WhatsApp updates on)' : ''}`, 3]
    ];
    const dl = $('review');
    dl.innerHTML = '';
    rows.forEach(([k, v, step]) => {
      const div = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'text-btn';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', `Edit ${k.toLowerCase()}`);
      edit.addEventListener('click', () => show(step));
      div.append(dt, dd, edit);
      dl.appendChild(div);
    });
    const tbody = $('invoice').querySelector('tbody');
    tbody.innerHTML = '';
    const line = (label, amount, cls = '') => {
      const tr = document.createElement('tr');
      if (cls) tr.className = cls;
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = label;
      const td = document.createElement('td');
      td.className = 'num';
      td.textContent = amount;
      tr.append(th, td);
      tbody.appendChild(tr);
    };
    line(`${s.name}, ${p.name}: ${plural(photos.length, 'image', 'images')} × ${rupees(p.price)}`, money(t.subtotal));
    line(cfg.gstLabel, money(t.gst));
    line('Total to pay', money(t.total), 'is-total');
  }

  // ---------- pay (demo) and submit ----------
  function setSending(on) {
    payBtn.disabled = on;
    nextBtn.disabled = on;
    backBtn.disabled = on;
    payBtn.setAttribute('aria-busy', on ? 'true' : 'false');
    if (on) payBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="btn-label">Processing payment…</span>';
    else { payBtn.innerHTML = '<span class="btn-label"></span>'; update(); }
  }
  const makeId = () => oc.idPrefix + (Date.now() % 1e9).toString(36).toUpperCase().slice(-4) + String(Math.floor(Math.random() * 90 + 10));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (current !== 4) { nextBtn.click(); return; }
    for (let i = 1; i <= 4; i++) if (!validateStep(i)) { if (i !== 4) show(i, { focus: false }); errorsBox.hidden = false; errorsBox.focus(); return; }
    sendError.hidden = true;
    const s = service();
    const p = pkg();
    const t = price();
    const f = form.elements;
    const id = makeId();
    const data = new FormData();
    data.append('orderId', id);
    data.append('service', s.id);
    data.append('package', p.id);
    data.append('imageCount', String(photos.length));
    data.append('instructions', f.instructions.value.trim());
    data.append('name', f.name.value.trim());
    data.append('email', f.email.value.trim());
    data.append('phone', f.phone.value.trim());
    data.append('whatsappUpdates', f.whatsappUpdates.checked ? 'yes' : 'no');
    data.append('subtotalPaise', String(t.subtotal));
    data.append('gstPaise', String(t.gst));
    data.append('totalPaise', String(t.total));
    photos.forEach((ph) => data.append('photos', ph.file, ph.file.name));
    setSending(true);
    try {
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } else {
        await new Promise((r) => setTimeout(r, 1100)); // demo mode: no gateway, no backend
      }
      const order = {
        id,
        email: f.email.value.trim().toLowerCase(),
        name: f.name.value.trim(),
        service: s.id,
        package: p.id,
        files: photos.map((ph) => ph.file.name),
        totalPaise: t.total,
        createdAt: Date.now()
      };
      window.Rz.orders.save(order);
      showSuccess(order, !endpoint);
    } catch (err) {
      sendError.hidden = false;
      sendError.focus();
    } finally {
      setSending(false);
    }
  });

  function showSuccess(order, isDemo) {
    $('order-id').textContent = order.id;
    $('order-total').textContent = money(order.totalPaise);
    $('sent-email').textContent = order.email;
    $('demo-flag').hidden = !isDemo;
    $('pay-flag').hidden = isDemo;
    $('track-link').href = `../track/index.html?${new URLSearchParams({ id: order.id, email: order.email })}`;
    layout.classList.add('is-done');
    success.hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    success.focus();
  }

  $('another').addEventListener('click', () => {
    form.reset();
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    photos = [];
    renderThumbs();
    Object.keys(labels).forEach((n) => setError(n, ''));
    success.hidden = true;
    layout.classList.remove('is-done');
    reached = 1;
    init();
    show(1);
  });

  // ---------- init ----------
  function init() {
    const params = new URLSearchParams(location.search);
    const sid = params.get('service');
    const radio = sid && form.querySelector(`input[name="service"][value="${CSS.escape(sid)}"]`);
    if (radio) radio.checked = true;
    renderPackages(params.get('package') || (radio ? 'standard' : ''));
    $('instructions-count').textContent = `0 / ${form.elements.instructions.maxLength}`;
    update();
  }
  init();
  show(1, { focus: false });
})();
