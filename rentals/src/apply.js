// Rental application wizard. One form split into steps: each step is validated before moving on,
// Back keeps every answer, and the last step shows a review with Edit links. Uses window.QW from forms.js.
(function () {
  'use strict';
  const form = document.getElementById('apply-form');
  if (!form || !window.QW) return;
  const QW = window.QW;
  const cfg = JSON.parse(document.getElementById('apply-data').textContent);
  const steps = Array.from(form.querySelectorAll('.step'));
  const last = steps.length - 1;
  const stepper = Array.from(document.querySelectorAll('.stepper li'));
  const backBtn = form.querySelector('[data-back]');
  const nextBtn = form.querySelector('[data-next]');
  const submitBtn = form.querySelector('[data-submit]');
  const errors = form.querySelector('[data-errors]');
  const afford = document.getElementById('afford');
  const multiple = Number(form.dataset.incomeMultiple) || 30;
  const money = (n) => '£' + Math.round(n).toLocaleString('en-GB');
  let current = 0;
  let reached = 0;

  QW.live(form);
  const boxesIn = (i) => Array.from(steps[i].querySelectorAll('[data-field]'));
  const property = () => cfg.properties.find((p) => p.slug === form.elements.property.value);

  function go(i, focus = true) {
    current = i;
    reached = Math.max(reached, i);
    steps.forEach((s, n) => { s.hidden = n !== i; });
    stepper.forEach((li, n) => {
      li.classList.toggle('is-done', n < i);
      if (n === i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    backBtn.hidden = i === 0;
    nextBtn.hidden = i === last;
    submitBtn.hidden = i !== last;
    errors.hidden = true;
    form.querySelector('[data-send-error]').hidden = true;
    if (i === last) renderReview();
    if (focus) {
      const heading = steps[i].querySelector('.step-legend');
      const target = i === last ? heading : steps[i].querySelector('input:not([type=hidden]), select, textarea');
      if (target) target.focus({ preventScroll: true });
      const top = form.getBoundingClientRect().top + window.scrollY - 110;
      if (window.scrollY > top) window.scrollTo({ top, behavior: 'auto' });
    }
  }

  function validStep(i) {
    form.dataset.attempted = '1';
    const failed = QW.validate(form, boxesIn(i));
    QW.showSummary(form, failed);
    return failed.length === 0;
  }

  nextBtn.addEventListener('click', () => { if (validStep(current)) go(current + 1); });
  backBtn.addEventListener('click', () => go(current - 1));

  // ---------- review ----------
  function display(box) {
    const name = box.dataset.field;
    const el = form.elements.namedItem(name);
    const v = QW.value(form, name);
    if (box.dataset.type === 'checkbox') return v ? 'Confirmed' : 'Not confirmed';
    if (!v) return 'Not given';
    if (el && el.tagName === 'SELECT') return el.options[el.selectedIndex].text;
    if (box.dataset.type === 'money') return money(Number(v.replace(/[£,\s]/g, '')));
    if (box.dataset.type === 'date') return new Date(v + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    return v;
  }
  function renderReview() {
    const out = document.getElementById('review');
    out.innerHTML = '';
    for (let i = 0; i < last; i++) {
      const sec = document.createElement('section');
      sec.className = 'review-block';
      const head = document.createElement('div');
      head.className = 'review-head';
      const h = document.createElement('h3');
      h.textContent = cfg.steps[i];
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'btn btn-ghost btn-sm';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', `Edit ${cfg.steps[i].toLowerCase()}`);
      edit.addEventListener('click', () => go(i));
      head.append(h, edit);
      const dl = document.createElement('dl');
      boxesIn(i).forEach((box) => {
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = box.dataset.type === 'checkbox' ? box.dataset.label.split(/[.,]/)[0] : box.dataset.label;
        dd.textContent = display(box);
        row.append(dt, dd);
        dl.appendChild(row);
      });
      sec.append(head, dl);
      out.appendChild(sec);
    }
  }

  // ---------- side card and income guideline ----------
  function syncProperty() {
    const p = property();
    document.querySelectorAll('[data-prop]').forEach((el) => { el.hidden = !p || el.dataset.prop !== p.slug; });
    document.querySelector('[data-prop-none]').hidden = !!p;
    syncAfford();
  }
  function syncAfford() {
    const p = property();
    const raw = QW.value(form, 'income').replace(/[£,\s]/g, '');
    if (!p || raw === '' || isNaN(Number(raw))) { afford.hidden = true; return; }
    const need = p.price * multiple;
    const income = Number(raw);
    afford.hidden = false;
    afford.classList.toggle('is-ok', income >= need);
    afford.textContent = income >= need
      ? `Your income meets the usual referencing guideline for this home (about ${money(need)} a year, ${multiple} × the monthly rent).`
      : `Referencing usually looks for about ${money(need)} a year (${multiple} × the monthly rent) for this home. You can still apply: a guarantor, savings or a joint application can make up the difference.`;
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'property') syncProperty(); });
  form.addEventListener('input', (e) => { if (e.target.name === 'income') syncAfford(); });

  // ---------- submit ----------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (current !== last) { if (validStep(current)) go(current + 1); return; }
    // re-check everything in case an earlier answer was cleared
    for (let i = 0; i < last; i++) {
      if (QW.validate(form, boxesIn(i)).length) { go(i); validStep(i); return; }
    }
    QW.send(form, {
      refPrefix: 'QW-A',
      beforeSuccess: (success) => {
        success.querySelector('[data-sent-email]').textContent = QW.value(form, 'email');
        document.querySelector('.stepper').hidden = true;
      }
    });
  });

  // ---------- init ----------
  const slug = new URLSearchParams(location.search).get('property');
  if (slug && cfg.properties.some((p) => p.slug === slug)) form.elements.property.value = slug;
  syncProperty();
  go(0, false);
})();
