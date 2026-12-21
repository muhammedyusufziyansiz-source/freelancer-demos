// Quote form: dynamic fields, photo handling, validation and submission.
// Config comes from the page (#quote-config), which the build writes from content/site.json.
(function () {
  'use strict';
  const form = document.getElementById('quote-form');
  if (!form) return;
  const cfg = JSON.parse(document.getElementById('quote-config').textContent);
  const endpoint = form.dataset.endpoint || '';
  const MAX_PHOTOS = Number(form.dataset.maxPhotos) || 5;
  const MAX_BYTES = (Number(form.dataset.maxMb) || 8) * 1024 * 1024;
  const ACCEPT = ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'];
  const ACCEPT_EXT = /\.(jpe?g|png|heic|heif|webp)$/i;

  const $ = (sel, root = form) => root.querySelector(sel);
  const layout = form.closest('.quote-layout');
  const errorsBox = $('#form-errors');
  const sendError = $('#send-error');
  const submitBtn = $('#submit-btn');
  const success = document.getElementById('success');
  let photos = []; // { file, url }
  let attempted = false;

  // ---------- helpers ----------
  const serviceById = (id) => cfg.services.find((s) => s.id === id);
  const selectedService = () => (form.querySelector('input[name="service"]:checked') || {}).value || '';
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d; };

  function setError(name, message) {
    const slot = form.querySelector(`[data-error-for="${name}"]`);
    const field = form.elements.namedItem(name);
    if (slot) slot.textContent = message || '';
    const targets = name === 'service' || !field ? [] : field instanceof RadioNodeList ? Array.from(field) : [field];
    targets.forEach((el) => {
      if (message) {
        el.setAttribute('aria-invalid', 'true');
        if (slot) { slot.id = slot.id || `err-${name}`; el.setAttribute('aria-describedby', slot.id); }
      } else {
        el.removeAttribute('aria-invalid');
        if (slot && el.getAttribute('aria-describedby') === slot.id) el.removeAttribute('aria-describedby');
      }
    });
  }

  // ---------- service -> property types and size fields ----------
  function applyService(id) {
    const s = serviceById(id);
    const select = form.elements.propertyType;
    const previous = select.value;
    select.innerHTML = '';
    if (!s) {
      select.add(new Option('Choose a service first', ''));
    } else {
      select.add(new Option('Select property type', ''));
      cfg.propertyTypes[id].forEach((t) => select.add(new Option(t, t)));
      if (cfg.propertyTypes[id].includes(previous)) select.value = previous;
    }
    form.querySelectorAll('.size-set').forEach((set) => {
      set.hidden = !s || set.dataset.size !== s.sizeField;
    });
    updateSummary();
  }

  form.addEventListener('change', (e) => {
    if (e.target.name === 'service') applyService(e.target.value);
    if (e.target.name === 'suburb') {
      const area = cfg.areas.find((a) => a.slug === e.target.value);
      if (area) form.elements.postcode.value = area.postcode;
      else if (e.target.value === 'other') form.elements.postcode.value = '';
    }
    if (attempted && e.target.name) validateField(e.target.name);
    updateSummary();
  });
  form.addEventListener('input', (e) => {
    if (e.target.name === 'notes') $('#notes-count').textContent = `${e.target.value.length} / ${e.target.maxLength}`;
    if (attempted && e.target.name && e.target.getAttribute('aria-invalid') === 'true') validateField(e.target.name);
    updateSummary();
  });
  form.addEventListener('focusout', (e) => {
    if (attempted && e.target.name) validateField(e.target.name);
  });

  // ---------- photos ----------
  const input = $('#photos');
  const drop = $('#drop');
  const thumbs = $('#thumbs');

  function addFiles(list) {
    const problems = [];
    Array.from(list).forEach((file) => {
      const typeOk = ACCEPT.includes(file.type) || ACCEPT_EXT.test(file.name);
      if (!typeOk) return problems.push(`${file.name} is not a JPG, PNG, WEBP or HEIC image.`);
      if (file.size > MAX_BYTES) return problems.push(`${file.name} is larger than ${form.dataset.maxMb} MB.`);
      if (photos.length >= MAX_PHOTOS) return problems.push(`Only ${MAX_PHOTOS} photos can be added. ${file.name} was skipped.`);
      if (photos.some((p) => p.file.name === file.name && p.file.size === file.size)) return;
      photos.push({ file, url: URL.createObjectURL(file) });
    });
    input.value = '';
    renderThumbs();
    setError('photos', problems.join(' '));
    updateSummary();
  }

  function renderThumbs() {
    thumbs.innerHTML = '';
    photos.forEach((p, i) => {
      const li = document.createElement('li');
      const previewable = /image\/(jpeg|png|webp)/.test(p.file.type);
      if (previewable) {
        const img = document.createElement('img');
        img.src = p.url;
        img.alt = `Photo ${i + 1}: ${p.file.name}`;
        li.appendChild(img);
      } else {
        const fb = document.createElement('div');
        fb.className = 'thumb-fallback';
        fb.textContent = 'Preview not available';
        li.appendChild(fb);
      }
      const name = document.createElement('span');
      name.className = 'thumb-name';
      name.textContent = p.file.name;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '×';
      btn.setAttribute('aria-label', `Remove ${p.file.name}`);
      btn.addEventListener('click', () => {
        URL.revokeObjectURL(p.url);
        photos.splice(i, 1);
        renderThumbs();
        setError('photos', '');
        updateSummary();
        input.focus();
      });
      li.append(name, btn);
      thumbs.appendChild(li);
    });
  }

  input.addEventListener('change', () => addFiles(input.files));
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('is-over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer) addFiles(e.dataTransfer.files); });

  // ---------- summary ----------
  function setSum(key, text) {
    const dd = document.querySelector(`[data-sum="${key}"]`);
    if (!dd) return;
    dd.textContent = text.value;
    dd.classList.toggle('is-empty', text.empty);
  }
  function updateSummary() {
    const f = form.elements;
    const s = serviceById(selectedService());
    setSum('service', s ? { value: s.name } : { value: 'Not chosen yet', empty: true });
    let space = '';
    if (s) {
      const size = s.sizeField === 'rooms' ? `${f.bedrooms.value || 0} bed, ${f.bathrooms.value || 0} bath`
        : s.sizeField === 'area' ? (f.area.value ? `${f.area.value} m²` : '')
        : f.siteArea.value ? `${f.siteArea.value} m²` : '';
      space = [f.propertyType.value, size].filter(Boolean).join(', ');
    }
    setSum('space', space ? { value: `${space} · ${f.frequency.value}` } : { value: 'Not set', empty: true });
    const when = f.date.value ? new Date(f.date.value + 'T00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    setSum('when', when ? { value: `${when}, ${f.timeWindow.value.replace(/ \(.*\)/, '').toLowerCase()}` } : { value: 'Not set', empty: true });
    const area = cfg.areas.find((a) => a.slug === f.suburb.value);
    const where = area ? `${area.name} ${area.postcode}` : f.suburb.value === 'other' ? `Other suburb${f.postcode.value ? ' ' + f.postcode.value : ''}` : '';
    setSum('where', where ? { value: where } : { value: 'Not set', empty: true });
    setSum('photos', photos.length ? { value: `${photos.length} added` } : { value: 'None added', empty: true });
  }

  // ---------- validation ----------
  const labels = { service: 'Service', propertyType: 'Property type', bedrooms: 'Bedrooms', bathrooms: 'Bathrooms', area: 'Floor area', siteArea: 'Area to clean', date: 'Preferred date', suburb: 'Suburb', postcode: 'Postcode', photos: 'Photos', name: 'Full name', phone: 'Mobile', email: 'Email', consent: 'Contact permission' };

  function check(name) {
    const f = form.elements;
    const s = serviceById(selectedService());
    const v = (f[name] && f[name].value != null ? String(f[name].value) : '').trim();
    switch (name) {
      case 'service': return s ? '' : 'Choose the type of cleaning you need.';
      case 'propertyType': return !s || v ? '' : 'Choose the property type.';
      case 'bedrooms':
      case 'bathrooms': {
        if (!s || s.sizeField !== 'rooms') return '';
        const n = Number(v);
        const max = name === 'bedrooms' ? 12 : 8;
        return v !== '' && Number.isInteger(n) && n >= 0 && n <= max ? '' : `Enter a whole number from 0 to ${max}.`;
      }
      case 'area': {
        if (!s || s.sizeField !== 'area') return '';
        const n = Number(v);
        return v && n >= 10 && n <= 20000 ? '' : 'Enter the floor area in m², between 10 and 20,000.';
      }
      case 'siteArea': {
        if (!s || s.sizeField !== 'length') return '';
        const n = Number(v);
        return v && n >= 1 && n <= 100000 ? '' : 'Enter an approximate size, for example 120.';
      }
      case 'date': {
        if (!v) return 'Choose a preferred date.';
        return v >= isoDate(tomorrow()) ? '' : 'Choose a date from tomorrow onwards.';
      }
      case 'suburb': return v ? '' : 'Select your suburb, or "Other suburb".';
      case 'postcode': return /^3\d{3}$/.test(v) ? '' : 'Enter a 4-digit Victorian postcode, for example 3175.';
      case 'name': return v.length >= 2 ? '' : 'Enter your name.';
      case 'phone': {
        const digits = v.replace(/[\s()-]/g, '').replace(/^\+61/, '0');
        return /^0[2-478]\d{8}$/.test(digits) ? '' : 'Enter an Australian phone number, for example 0412 345 678.';
      }
      case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter an email address like name@example.com.';
      case 'consent': return f.consent.checked ? '' : 'Tick this so we can send your quote.';
      default: return '';
    }
  }
  function validateField(name) {
    if (!(name in labels) || name === 'photos') return true;
    const msg = check(name);
    setError(name, msg);
    return !msg;
  }
  function validateAll() {
    const failed = [];
    Object.keys(labels).forEach((name) => {
      if (name === 'photos') return;
      const msg = check(name);
      setError(name, msg);
      if (msg) failed.push({ name, msg });
    });
    const list = errorsBox.querySelector('ul');
    list.innerHTML = '';
    failed.forEach(({ name, msg }) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const target = name === 'service' ? form.querySelector('input[name="service"]') : form.elements[name];
      a.href = `#${target.id || 'group-service'}`;
      a.textContent = `${labels[name]}: ${msg}`;
      a.addEventListener('click', (e) => { e.preventDefault(); target.focus(); });
      li.appendChild(a);
      list.appendChild(li);
    });
    errorsBox.hidden = failed.length === 0;
    return failed.length === 0;
  }

  // ---------- submit ----------
  function setSending(on) {
    submitBtn.disabled = on;
    submitBtn.setAttribute('aria-busy', on ? 'true' : 'false');
    submitBtn.innerHTML = on ? '<span class="spinner" aria-hidden="true"></span><span class="btn-label">Sending…</span>' : '<span class="btn-label">Send quote request</span>';
  }
  const makeRef = () => 'FN-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.floor(Math.random() * 90 + 10);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    attempted = true;
    sendError.hidden = true;
    if (!validateAll()) { errorsBox.focus(); return; }
    const data = new FormData(form);
    data.delete('photos');
    photos.forEach((p) => data.append('photos', p.file, p.file.name));
    setSending(true);
    try {
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } else {
        await new Promise((r) => setTimeout(r, 900)); // demo mode: no backend configured
      }
      showSuccess(!endpoint);
    } catch (err) {
      sendError.hidden = false;
      sendError.focus && sendError.setAttribute('tabindex', '-1');
      sendError.focus();
    } finally {
      setSending(false);
    }
  });

  function showSuccess(isDemo) {
    document.getElementById('ref').textContent = makeRef();
    document.getElementById('sent-email').textContent = form.elements.email.value.trim();
    document.getElementById('demo-flag').hidden = !isDemo;
    layout.classList.add('is-done');
    success.hidden = false;
    success.focus();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  document.getElementById('another').addEventListener('click', () => {
    form.reset();
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    photos = [];
    renderThumbs();
    attempted = false;
    Object.keys(labels).forEach((n) => setError(n, ''));
    errorsBox.hidden = true;
    success.hidden = true;
    layout.classList.remove('is-done');
    init();
    form.querySelector('input[name="service"]').focus();
  });

  // ---------- init ----------
  function init() {
    form.elements.date.min = isoDate(tomorrow());
    const params = new URLSearchParams(location.search);
    const sid = params.get('service');
    const radio = sid && form.querySelector(`input[name="service"][value="${CSS.escape(sid)}"]`);
    if (radio) radio.checked = true;
    const area = cfg.areas.find((a) => a.slug === params.get('area'));
    if (area) { form.elements.suburb.value = area.slug; form.elements.postcode.value = area.postcode; }
    applyService(selectedService());
    $('#notes-count').textContent = `0 / ${form.elements.notes.maxLength}`;
  }
  init();
})();
