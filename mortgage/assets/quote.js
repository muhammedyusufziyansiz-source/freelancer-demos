// Quote wizard: five steps with per-step validation, review, demo or real submission.
// Options come from the page (#quote-config), which the build writes from content/site.json.
(function () {
  'use strict';
  const form = document.getElementById('quote-form');
  if (!form) return;
  const cfg = JSON.parse(document.getElementById('quote-config').textContent);
  const endpoint = form.dataset.endpoint || '';
  const $ = (id) => document.getElementById(id);
  const f = form.elements;
  const steps = Array.from(form.querySelectorAll('.step'));
  const names = ['Goal', 'Property', 'Finances', 'Contact', 'Review'];
  const errorsBox = $('form-errors');
  const backBtn = $('back-btn'), nextBtn = $('next-btn'), submitBtn = $('submit-btn');
  const wizard = $('wizard'), success = $('success');
  let current = 1, furthest = 1, sending = false;
  const attempted = new Set();

  const usd = (n, cents) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const num = (name) => { const v = String(f[name].value || '').replace(/[^\d]/g, ''); return v === '' ? NaN : Number(v); };
  const goal = () => (form.querySelector('input[name="goal"]:checked') || {}).value || '';
  const radio = (name) => (form.querySelector(`input[name="${name}"]:checked`) || {}).value || '';
  const phoneDigits = (v) => { let d = v.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d; };
  const fmtPhone = (d) => `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;

  // ---------- conditional fields ----------
  function applyGoal() {
    const g = goal();
    form.querySelectorAll('[data-when]').forEach((el) => {
      const on = el.dataset.when === (g || 'purchase');
      el.hidden = !on;
      el.querySelectorAll('input, select, textarea').forEach((i) => { i.disabled = !on; });
    });
    const tl = f.timeline, prev = tl.value;
    tl.innerHTML = '';
    tl.add(new Option('Select a timeline', ''));
    (cfg.timelines[g || 'purchase'] || []).forEach((t) => tl.add(new Option(t, t)));
    if (Array.from(tl.options).some((o) => o.value === prev)) tl.value = prev;
  }

  // ---------- validation ----------
  const fieldsByStep = {
    1: ['goal'],
    2: ['propertyType', 'propertyUse', 'zip', 'price', 'homeValue', 'balance'],
    3: ['downPayment', 'creditBand', 'income', 'employment', 'timeline'],
    4: ['firstName', 'lastName', 'email', 'phone', 'consent'],
    5: []
  };
  const labels = { goal: 'Goal', propertyType: 'Property type', propertyUse: 'How you\'ll use it', zip: 'ZIP code', price: 'Purchase price', homeValue: 'Home value', balance: 'Loan balance', downPayment: 'Down payment', creditBand: 'Credit score band', income: 'Income', employment: 'Employment', timeline: 'Timeline', firstName: 'First name', lastName: 'Last name', email: 'Email', phone: 'Phone', consent: 'Contact permission' };

  function check(name) {
    const g = goal();
    const v = f[name] && f[name].value != null ? String(f[name].value).trim() : '';
    switch (name) {
      case 'goal': return g ? '' : 'Choose whether you\'re buying or refinancing.';
      case 'propertyType': return v ? '' : 'Choose the property type.';
      case 'propertyUse': return v ? '' : 'Choose how you\'ll use the property.';
      case 'zip': return /^\d{5}$/.test(v) ? '' : 'Enter a 5-digit ZIP code, for example 94110.';
      case 'price': {
        if (g !== 'purchase') return '';
        const n = num('price');
        return n >= 50000 && n <= 10000000 ? '' : 'Enter a price between $50,000 and $10,000,000.';
      }
      case 'homeValue': {
        if (g !== 'refinance') return '';
        const n = num('homeValue');
        return n >= 50000 && n <= 10000000 ? '' : 'Enter a value between $50,000 and $10,000,000.';
      }
      case 'balance': {
        if (g !== 'refinance') return '';
        const n = num('balance'), hv = num('homeValue');
        if (!(n > 0)) return 'Enter your current loan balance.';
        return hv > 0 && n >= hv ? 'The balance should be less than the home value.' : '';
      }
      case 'downPayment': {
        if (g !== 'purchase') return '';
        const n = num('downPayment'), p = num('price');
        if (isNaN(n)) return 'Enter your down payment. Enter 0 if you\'re not sure yet.';
        return p > 0 && n >= p ? 'The down payment should be less than the purchase price.' : '';
      }
      case 'creditBand': return radio('creditBand') ? '' : 'Choose the band closest to your credit score.';
      case 'income': { const n = num('income'); return n > 0 && n < 100000000 ? '' : 'Enter your yearly household income before tax.'; }
      case 'employment': return v ? '' : 'Choose your employment type.';
      case 'timeline': return v ? '' : 'Choose a timeline.';
      case 'firstName': return v ? '' : 'Enter your first name.';
      case 'lastName': return v ? '' : 'Enter your last name.';
      case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter an email address like name@example.com.';
      case 'phone': { const d = phoneDigits(v); return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? '' : 'Enter a 10-digit US phone number, for example (415) 555-0199.'; }
      case 'consent': return f.consent.checked ? '' : 'Tick this so a loan officer can send your quotes.';
      default: return '';
    }
  }
  function setError(name, msg) {
    const slot = form.querySelector(`[data-error-for="${name}"]`);
    if (slot) { slot.textContent = msg || ''; slot.id = slot.id || `err-${name}`; }
    const el = f[name];
    const targets = !el ? [] : el instanceof RadioNodeList ? Array.from(el) : [el];
    targets.forEach((t) => {
      if (msg) { t.setAttribute('aria-invalid', 'true'); t.setAttribute('aria-describedby', slot.id); }
      else { t.removeAttribute('aria-invalid'); if (slot && t.getAttribute('aria-describedby') === slot.id) t.removeAttribute('aria-describedby'); }
    });
  }
  function firstControl(name) {
    const el = f[name];
    return el instanceof RadioNodeList ? el[0] : el;
  }
  function validateStep(n, report) {
    const failed = [];
    fieldsByStep[n].forEach((name) => {
      const msg = check(name);
      setError(name, msg);
      if (msg) failed.push({ name, msg });
    });
    if (report) {
      const list = errorsBox.querySelector('ul');
      list.innerHTML = '';
      failed.forEach(({ name, msg }) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        const target = firstControl(name);
        a.href = `#${target.id || ''}`;
        a.textContent = `${labels[name]}: ${msg}`;
        a.addEventListener('click', (e) => { e.preventDefault(); target.focus(); });
        li.appendChild(a); list.appendChild(li);
      });
      errorsBox.hidden = failed.length === 0;
    }
    return failed.length === 0;
  }

  // Focus without the CSS smooth scroll, then bring the element into view at once.
  function focusNow(el) {
    el.focus({ preventScroll: true });
    const r = el.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight) window.scrollTo({ top: r.top + window.scrollY - 100, behavior: 'instant' });
  }

  // ---------- navigation ----------
  function show(n, { focus = true } = {}) {
    current = n;
    furthest = Math.max(furthest, n);
    steps.forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
    errorsBox.hidden = true;
    backBtn.hidden = n === 1;
    nextBtn.hidden = n === steps.length;
    submitBtn.hidden = n !== steps.length;
    $('send-error').hidden = true;
    $('progress-count').textContent = `Step ${n} of ${steps.length}: ${names[n - 1]}`;
    $('progress-fill').style.width = `${(n / steps.length) * 100}%`;
    document.querySelectorAll('[data-step-tab]').forEach((li) => {
      const i = Number(li.dataset.stepTab);
      li.classList.toggle('is-done', i < n || (i <= furthest && i !== n));
      if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.querySelector('button').disabled = i > furthest || i === n;
    });
    if (n === steps.length) renderReview();
    if (focus) {
      const h = steps[n - 1].querySelector('h2');
      h.focus({ preventScroll: true });
      // 'instant' so the page doesn't glide under the pointer (the site sets smooth scrolling in CSS).
      const top = wizard.getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
    }
  }
  function next() {
    attempted.add(current);
    if (!validateStep(current, true)) { focusNow(errorsBox); return; }
    show(current + 1);
  }
  nextBtn.addEventListener('click', next);
  backBtn.addEventListener('click', () => show(current - 1));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => {
    const target = Number(b.dataset.goto);
    // Going forward through the tabs still requires every step in between to be valid.
    for (let i = current; i < target; i++) if (!validateStep(i, i === current)) { if (i !== current) show(i); focusNow(errorsBox); return; }
    show(target);
  }));
  // Enter in a text field moves to the next step instead of submitting early.
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox]):not([type=radio])') && current < steps.length) { e.preventDefault(); next(); }
  });

  // ---------- live updates ----------
  form.addEventListener('change', (e) => {
    if (e.target.name === 'goal') { applyGoal(); updateSide(); }
    if (attempted.has(current) && e.target.name in labels) setError(e.target.name, check(e.target.name));
    updateSide();
  });
  form.addEventListener('input', (e) => {
    if (e.target.name in labels && e.target.getAttribute('aria-invalid') === 'true') setError(e.target.name, check(e.target.name));
    if (e.target.name === 'downPayment' || e.target.name === 'price') updateDownHint();
    updateSide();
  });
  form.addEventListener('focusout', (e) => {
    if (e.target.hasAttribute && e.target.hasAttribute('data-money')) {
      const n = num(e.target.name);
      if (!isNaN(n)) e.target.value = n.toLocaleString('en-US');
    }
    if (e.target.name === 'phone') { const d = phoneDigits(e.target.value); if (d.length === 10) e.target.value = fmtPhone(d); }
    if (attempted.has(current) && e.target.name in labels) setError(e.target.name, check(e.target.name));
  });

  function updateDownHint() {
    const p = num('price'), d = num('downPayment');
    $('down-hint').textContent = p > 0 && d >= 0 && d < p ? `${((d / p) * 100).toFixed(1).replace(/\.0$/, '')}% of the purchase price` : '';
  }
  function loanFor() {
    const pref = f.loanPref.value;
    if (goal() === 'refinance') return cfg.loans.find((l) => l.slug === 'refinance');
    return cfg.loans.find((l) => l.name === pref) || cfg.loans[0];
  }
  function updateSide() {
    const g = goal();
    const principal = g === 'refinance' ? num('balance') : num('price') - (num('downPayment') || 0);
    const box = $('side-estimate');
    if (!(principal > 0) || !g) { box.hidden = true; return; }
    const l = loanFor();
    const m = window.LarkmoorMath ? window.LarkmoorMath.monthlyPayment(principal, l.rate, l.years) : 0;
    box.hidden = !(m > 0);
    $('side-monthly').textContent = usd(m, true);
    $('side-basis').textContent = `${usd(principal)} over ${l.years} years at the ${l.rate.toFixed(3)}% sample ${l.name.toLowerCase()} rate. Principal and interest only; not a quote.`;
  }

  // ---------- review ----------
  function renderReview() {
    const g = goal();
    const goalLabel = (cfg.goals.find((x) => x.value === g) || {}).label || '';
    const set = (key, text) => { form.querySelector(`[data-sum="${key}"]`).textContent = text; };
    set('goal', `${goalLabel} · ${f.loanPref.value}`);
    set('property', `${f.propertyType.value}, ${f.propertyUse.value.toLowerCase()}, ZIP ${f.zip.value.trim()}`);
    if (g === 'purchase') {
      const p = num('price'), d = num('downPayment');
      set('amounts', `Price ${usd(p)} · Down payment ${usd(d)} (${((d / p) * 100).toFixed(1).replace(/\.0$/, '')}%)`);
    } else {
      set('amounts', `Home value ${usd(num('homeValue'))} · Balance ${usd(num('balance'))}`);
    }
    const ft = g === 'purchase' && f.firstTime.checked ? ' · First-time buyer' : '';
    set('finances', `Credit ${radio('creditBand')} · ${usd(num('income'))}/yr · ${f.employment.value} · ${f.timeline.value}${ft}`);
    const d = phoneDigits(f.phone.value);
    set('contact', `${f.firstName.value.trim()} ${f.lastName.value.trim()} · ${f.email.value.trim()} · ${d.length === 10 ? fmtPhone(d) : f.phone.value} · ${f.contactTime.value}`);
  }

  // ---------- submit ----------
  function setSending(on) {
    sending = on;
    submitBtn.disabled = on; backBtn.disabled = on;
    submitBtn.setAttribute('aria-busy', on ? 'true' : 'false');
    submitBtn.innerHTML = on ? '<span class="spinner" aria-hidden="true"></span><span class="btn-label">Sending…</span>' : '<span class="btn-label">Send my quote request</span>';
  }
  const makeRef = () => 'LM-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.floor(Math.random() * 90 + 10);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    if (current !== steps.length) { next(); return; }
    for (let i = 1; i < steps.length; i++) if (!validateStep(i, false)) { show(i); validateStep(i, true); focusNow(errorsBox); return; }
    const data = new FormData(form);
    ['price', 'homeValue', 'balance', 'downPayment', 'income'].forEach((k) => { if (data.has(k)) data.set(k, String(num(k))); });
    setSending(true);
    try {
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } else {
        await new Promise((r) => setTimeout(r, 900)); // demo mode: no backend configured
      }
      setSending(false);
      showSuccess(!endpoint);
    } catch (err) {
      setSending(false);
      const se = $('send-error');
      se.hidden = false;
      focusNow(se);
    }
  });

  function showSuccess(isDemo) {
    $('ref').textContent = makeRef();
    $('sent-email').textContent = f.email.value.trim();
    $('demo-flag').hidden = !isDemo;
    form.hidden = true;
    document.querySelector('.progress').hidden = true;
    success.hidden = false;
    success.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  $('another').addEventListener('click', () => {
    form.reset();
    attempted.clear();
    Object.keys(labels).forEach((n) => setError(n, ''));
    success.hidden = true;
    form.hidden = false;
    document.querySelector('.progress').hidden = false;
    furthest = 1;
    applyGoal(); updateDownHint(); updateSide();
    show(1);
  });

  // ---------- init: prefill from links (loan pages, estimator) ----------
  function init() {
    const q = new URLSearchParams(location.search);
    const g = q.get('goal');
    if (g === 'purchase' || g === 'refinance') form.querySelector(`input[name="goal"][value="${g}"]`).checked = true;
    const loan = cfg.loans.find((l) => l.slug === q.get('loan'));
    if (loan && loan.slug !== 'refinance') f.loanPref.value = loan.name;
    else if (q.get('term') === '15') f.loanPref.value = '15-year fixed';
    else if (q.get('term') === '30' && g === 'purchase') f.loanPref.value = '30-year fixed';
    if (loan && loan.slug === 'refinance' && !g) form.querySelector('input[name="goal"][value="refinance"]').checked = true;
    const price = Number(q.get('price')), down = Number(q.get('down'));
    if (price > 0) f.price.value = price.toLocaleString('en-US');
    if (down >= 0 && q.has('down')) f.downPayment.value = down.toLocaleString('en-US');
    applyGoal();
    updateDownHint();
    updateSide();
    show(1, { focus: false });
  }
  init();
})();
