// Home page behaviour: project filter, hover/focus preview, copy email, contact form.
(function () {
  'use strict';
  // ---------- filter ----------
  const filters = Array.from(document.querySelectorAll('.filter'));
  const rows = Array.from(document.querySelectorAll('.work-row'));
  const empty = document.getElementById('work-empty');
  function applyFilter(id) {
    filters.forEach((f) => f.setAttribute('aria-pressed', String(f.dataset.filter === id)));
    let shown = 0;
    rows.forEach((r) => { const on = id === 'all' || r.dataset.category === id; r.hidden = !on; if (on) shown++; });
    empty.hidden = shown > 0;
    const first = rows.find((r) => !r.hidden);
    if (first) showPreview(first.querySelector('.work-link').dataset.slug);
  }
  filters.forEach((f) => f.addEventListener('click', () => applyFilter(f.dataset.filter)));
  document.querySelectorAll('[data-filter-reset]').forEach((b) => b.addEventListener('click', () => applyFilter('all')));

  // ---------- preview ----------
  const previews = Array.from(document.querySelectorAll('.preview-item'));
  function showPreview(slug) {
    previews.forEach((p) => p.classList.toggle('is-shown', p.dataset.preview === slug));
    rows.forEach((r) => r.classList.toggle('is-active', r.querySelector('.work-link').dataset.slug === slug));
  }
  rows.forEach((r) => {
    const link = r.querySelector('.work-link');
    link.addEventListener('mouseenter', () => showPreview(link.dataset.slug));
    link.addEventListener('focus', () => showPreview(link.dataset.slug));
  });
  if (rows[0]) showPreview(rows[0].querySelector('.work-link').dataset.slug);

  // ---------- copy email ----------
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const status = btn.parentElement.querySelector('.copy-status');
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        status.textContent = 'Email copied';
      } catch (e) {
        status.textContent = 'Copy failed. Select the address above instead.';
      }
      clearTimeout(btn._t);
      btn._t = setTimeout(() => (status.textContent = ''), 3000);
    });
  });

  // ---------- contact form ----------
  const form = document.getElementById('contact-form');
  if (!form) return;
  const status = document.getElementById('c-status');
  const submit = document.getElementById('c-submit');
  const rules = {
    name: (v) => (v.trim().length >= 2 ? '' : 'Enter your name.'),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter an email address like name@example.com.'),
    type: (v) => (v ? '' : 'Choose the type of project.'),
    message: (v) => (v.trim().length >= 20 ? '' : 'Add a little more detail, at least 20 characters.')
  };
  let attempted = false;
  function check(name) {
    const el = form.elements[name];
    const msg = rules[name](el.value);
    const slot = form.querySelector(`[data-err="${name}"]`);
    slot.textContent = msg;
    slot.id = `err-${name}`;
    if (msg) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', slot.id); }
    else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
    return !msg;
  }
  form.addEventListener('input', (e) => { if (attempted && rules[e.target.name]) check(e.target.name); });
  form.addEventListener('change', (e) => { if (attempted && rules[e.target.name]) check(e.target.name); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    attempted = true;
    status.className = 'form-status';
    status.textContent = '';
    const bad = Object.keys(rules).filter((n) => !check(n));
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    submit.disabled = true;
    submit.textContent = 'Sending…';
    const endpoint = form.dataset.endpoint;
    try {
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      } else {
        await new Promise((r) => setTimeout(r, 700));
      }
      const firstName = form.elements.name.value.trim().split(/\s+/)[0];
      form.reset();
      attempted = false;
      status.classList.add('is-ok');
      status.textContent = `Thanks, ${firstName}. Your message is in. Expect a reply within two working days.` + (endpoint ? '' : ' (Demo mode: nothing was sent.)');
    } catch (err) {
      status.classList.add('is-error');
      status.textContent = 'Your message didn\u2019t send. Check your connection and try again, or email directly.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Send message';
      status.focus();
    }
  });
})();
