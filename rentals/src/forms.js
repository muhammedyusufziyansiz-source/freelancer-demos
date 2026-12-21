// Shared form engine: validation from data attributes, error summary, photo uploads and submission.
// The build writes each field's rules (data-type, data-required, data-min ...) from content/site.json.
// With no endpoint the form runs in demo mode; with one it POSTs multipart/form-data.
(function () {
  'use strict';
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
  const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
  const IMG_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const minDate = (box) => { const d = new Date(); d.setDate(d.getDate() + Number(box.dataset.minOffset || 0)); return isoDate(d); };
  const phoneOk = (v) => /^(?:0|\+44)\d{9,10}$/.test(v.replace(/[\s().-]/g, ''));
  const photoStore = new WeakMap();

  function value(form, name) {
    const el = form.elements.namedItem(name);
    if (!el) return '';
    if (typeof RadioNodeList !== 'undefined' && el instanceof RadioNodeList) return el.value;
    if (el.type === 'checkbox') return el.checked ? 'yes' : '';
    return String(el.value || '').trim();
  }

  function check(form, box) {
    const type = box.dataset.type;
    if (type === 'file' || type === 'hidden') return '';
    const v = value(form, box.dataset.field);
    if (!v) return box.dataset.required === 'true' ? box.dataset.empty : '';
    switch (type) {
      case 'email':
      case 'email-optional': return EMAIL.test(v) ? '' : 'Enter an email address like name@example.com.';
      case 'tel': return phoneOk(v) ? '' : 'Enter a UK phone number, for example 07700 900123.';
      case 'postcode': return POSTCODE.test(v) ? '' : 'Enter a UK postcode, for example E14 2AB.';
      case 'number': {
        const n = Number(v), min = Number(box.dataset.min), max = Number(box.dataset.max);
        return /^\d+$/.test(v) && n >= min && n <= max ? '' : `Enter a whole number from ${min} to ${max}.`;
      }
      case 'money': {
        const c = v.replace(/[£,\s]/g, ''), n = Number(c);
        return /^\d+(\.\d{1,2})?$/.test(c) && n >= Number(box.dataset.min || 0) && n <= Number(box.dataset.max || 1e9) ? '' : 'Enter an amount in pounds, for example 42000.';
      }
      case 'date': return v >= minDate(box) ? '' : 'Choose a date from tomorrow onwards.';
      case 'textarea': {
        const ml = Number(box.dataset.minlength || 0);
        return v.length >= ml ? '' : `Add a little more detail (at least ${ml} characters).`;
      }
      default: return '';
    }
  }

  function setError(box, msg) {
    const slot = box.querySelector('[data-error-for]');
    if (slot) slot.textContent = msg || '';
    box.classList.toggle('has-error', !!msg);
    box.querySelectorAll('input:not([type=file]), select, textarea').forEach((el) => {
      if (el.dataset.desc === undefined) el.dataset.desc = el.getAttribute('aria-describedby') || '';
      if (msg) {
        el.setAttribute('aria-invalid', 'true');
        el.setAttribute('aria-describedby', [el.dataset.desc, slot && slot.id].filter(Boolean).join(' '));
      } else {
        el.removeAttribute('aria-invalid');
        if (el.dataset.desc) el.setAttribute('aria-describedby', el.dataset.desc); else el.removeAttribute('aria-describedby');
      }
    });
  }

  function validate(form, boxes) {
    const failed = [];
    boxes.forEach((box) => {
      const msg = check(form, box);
      setError(box, msg);
      if (msg) failed.push({ box, msg });
    });
    return failed;
  }

  function showSummary(form, failed) {
    const panel = form.querySelector('[data-errors]');
    if (!panel) return;
    const list = panel.querySelector('ul');
    list.innerHTML = '';
    failed.forEach(({ box, msg }) => {
      const target = box.querySelector('input:not([type=hidden]), select, textarea');
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `#${target.id}`;
      a.textContent = `${box.dataset.label.replace(/\.$/, '').slice(0, 60)}${box.dataset.label.length > 60 ? '…' : ''}: ${msg}`;
      a.addEventListener('click', (e) => { e.preventDefault(); target.focus(); });
      li.appendChild(a);
      list.appendChild(li);
    });
    panel.hidden = failed.length === 0;
    if (failed.length) panel.focus();
  }

  // Re-check a field that is showing an error as the user fixes it. Fields without an error are only
  // checked on Continue/Send, so a message never appears on blur and shifts the button being clicked.
  function live(form) {
    const recheck = (e) => {
      if (!form.dataset.attempted || !e.target.name) return;
      const box = e.target.closest('[data-field]');
      if (!box || box.dataset.type === 'file' || !box.classList.contains('has-error')) return;
      setError(box, check(form, box));
    };
    ['input', 'change', 'focusout'].forEach((t) => form.addEventListener(t, recheck));
    form.addEventListener('input', (e) => {
      const c = form.querySelector(`[data-counter-for="${e.target.name}"]`);
      if (c) c.textContent = `${e.target.value.length} / ${e.target.maxLength}`;
    });
    form.querySelectorAll('[data-min-offset] input[type=date]').forEach((el) => { el.min = minDate(el.closest('[data-field]')); });
  }

  // ---------- photos ----------
  function photos(form) {
    const box = form.querySelector('[data-type=file]');
    if (!box) return null;
    const input = box.querySelector('input[type=file]');
    const drop = box.querySelector('[data-drop]');
    const thumbs = box.querySelector('[data-thumbs]');
    const max = Number(form.dataset.maxPhotos) || 4;
    const maxMb = Number(form.dataset.maxMb) || 8;
    let items = [];
    const render = () => {
      thumbs.innerHTML = '';
      items.forEach((p, i) => {
        const li = document.createElement('li');
        if (/image\/(jpeg|png|webp)/.test(p.file.type)) {
          const img = document.createElement('img');
          img.src = p.url;
          img.alt = `Photo ${i + 1}: ${p.file.name}`;
          li.appendChild(img);
        } else {
          const fb = document.createElement('span');
          fb.className = 'thumb-fallback';
          fb.textContent = 'No preview';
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
          items.splice(i, 1);
          render();
          setError(box, '');
          input.focus();
        });
        li.append(name, btn);
        thumbs.appendChild(li);
      });
    };
    const add = (list) => {
      const problems = [];
      Array.from(list).forEach((file) => {
        if (!(IMG_TYPES.includes(file.type) || IMG_EXT.test(file.name))) return problems.push(`${file.name} isn't a photo. Use JPG, PNG, WEBP or HEIC.`);
        if (file.size > maxMb * 1024 * 1024) return problems.push(`${file.name} is larger than ${maxMb} MB.`);
        if (items.length >= max) return problems.push(`You can add up to ${max} photos. ${file.name} was skipped.`);
        if (items.some((p) => p.file.name === file.name && p.file.size === file.size)) return;
        items.push({ file, url: URL.createObjectURL(file) });
      });
      input.value = '';
      render();
      setError(box, problems.join(' '));
    };
    input.addEventListener('change', () => add(input.files));
    ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('is-over')));
    drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer) add(e.dataTransfer.files); });
    const api = { files: () => items.map((p) => p.file), reset: () => { items.forEach((p) => URL.revokeObjectURL(p.url)); items = []; render(); setError(box, ''); } };
    photoStore.set(form, api);
    return api;
  }

  // ---------- submit ----------
  function setSending(btn, on) {
    btn.disabled = on;
    btn.setAttribute('aria-busy', String(on));
    btn.innerHTML = on ? '<span class="spinner" aria-hidden="true"></span><span class="btn-label">Sending…</span>' : `<span class="btn-label">${btn.dataset.label}</span>`;
  }
  const makeRef = (prefix) => `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(Math.random() * 90 + 10)}`;

  async function send(form, { refPrefix = 'QW', beforeSuccess } = {}) {
    const endpoint = form.dataset.endpoint || '';
    const btn = form.querySelector('[data-submit]');
    const sendError = form.querySelector('[data-send-error]');
    sendError.hidden = true;
    const body = new FormData(form);
    const ph = photoStore.get(form);
    if (ph) { body.delete('photos'); ph.files().forEach((f) => body.append('photos', f, f.name)); }
    setSending(btn, true);
    try {
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } else {
        await new Promise((r) => setTimeout(r, 800)); // demo mode: nothing leaves the browser
      }
      const success = document.querySelector(`[data-success-for="${form.id}"]`);
      success.querySelector('[data-ref]').textContent = makeRef(refPrefix);
      success.querySelector('[data-demo-flag]').hidden = !!endpoint;
      if (beforeSuccess) beforeSuccess(success);
      form.hidden = true;
      success.hidden = false;
      success.focus();
      success.scrollIntoView({ block: 'center' });
      return true;
    } catch (err) {
      sendError.hidden = false;
      sendError.focus();
      return false;
    } finally {
      setSending(btn, false);
    }
  }

  function init(form) {
    live(form);
    const ph = photos(form);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.dataset.attempted = '1';
      const failed = validate(form, Array.from(form.querySelectorAll('[data-field]')));
      showSummary(form, failed);
      if (failed.length) return;
      send(form, { refPrefix: form.dataset.refPrefix });
    });
    const success = document.querySelector(`[data-success-for="${form.id}"]`);
    const again = success && success.querySelector('[data-reset]');
    if (again) again.addEventListener('click', () => {
      form.reset();
      if (ph) ph.reset();
      delete form.dataset.attempted;
      form.querySelectorAll('[data-field]').forEach((b) => setError(b, ''));
      form.querySelector('[data-errors]').hidden = true;
      form.querySelectorAll('[data-counter-for]').forEach((c) => { c.textContent = c.textContent.replace(/^\d+/, '0'); });
      success.hidden = true;
      form.hidden = false;
      const first = form.querySelector('input:not([type=hidden]), select, textarea');
      if (first) first.focus();
      form.dispatchEvent(new Event('change'));
    });
  }

  window.QW = { check, validate, setError, showSummary, live, send, value };
  document.querySelectorAll('form[data-form]').forEach(init);

  // Repair form: an emergency gets the phone number straight away.
  const callout = document.getElementById('emergency-callout');
  const repair = document.getElementById('repair-form');
  if (callout && repair) {
    repair.addEventListener('change', () => { callout.hidden = value(repair, 'urgency') !== 'emergency'; });
  }
  // Landlord package buttons preselect the service in the valuation form.
  document.querySelectorAll('[data-package]').forEach((a) => a.addEventListener('click', () => {
    const radio = document.querySelector(`#valuation-form input[name=service][value="${CSS.escape(a.dataset.package)}"]`);
    if (radio) radio.checked = true;
  }));
})();
