// Start today: five-step sign-up with per-step validation, conditional fields, review and demo or real submission.
// Packages, cities and options come from the page (#start-config), which the build writes from content/site.json.
(function () {
  'use strict';
  var form = document.getElementById('start-form');
  if (!form) return;
  var cfg = JSON.parse(document.getElementById('start-config').textContent);
  var endpoint = form.dataset.endpoint || '';
  var f = form.elements;
  var $ = function (id) { return document.getElementById(id); };
  var steps = Array.prototype.slice.call(form.querySelectorAll('.step'));
  var total = steps.length;
  var errorsBox = $('form-errors'), sendError = $('send-error');
  var backBtn = $('back-btn'), nextBtn = $('next-btn'), submitBtn = $('submit-btn');
  var wizard = $('wizard'), success = $('success');
  var current = 1, furthest = 1, sending = false;
  var attempted = {};

  var usd = function (n) { return '$' + n.toLocaleString('en-US'); };
  var radio = function (name) { var el = form.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ''; };
  var checked = function (name) { return Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) { return i.value; }); };
  var pkg = function () { var id = radio('package'); return cfg.packages.filter(function (p) { return p.id === id; })[0] || null; };
  var age = function () { var v = String(f.age.value || '').trim(); return /^\d{1,2}$/.test(v) ? Number(v) : NaN; };
  var isMinor = function () { var a = age(); return !isNaN(a) && a < 18; };
  var digits = function (v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d; };
  var fmtPhone = function (d) { return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6); };
  var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };
  var todayIso = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // ---------- conditional parts ----------
  function show(el, on) {
    el.hidden = !on;
    el.querySelectorAll('input, select, textarea').forEach(function (i) { i.disabled = !on; });
  }
  function applyConditions() {
    var p = pkg();
    var permit = radio('permit');
    form.querySelectorAll('[data-show-when]').forEach(function (el) {
      var parts = el.dataset.showWhen.split('=');
      show(el, radio(parts[0]) === parts[1]);
    });
    form.querySelector('[data-note="no-permit"]').hidden = !(permit === 'none' && (!p || p.hasLessons || p.audience === 'teen'));
    var minor = isMinor();
    show(form.querySelector('[data-minor]'), minor);
    var opt = minor ? ' (optional)' : '';
    form.querySelector('label[for="studentPhone"]').firstChild.textContent = 'Student mobile' + opt;
    form.querySelector('label[for="studentEmail"]').firstChild.textContent = 'Student email' + opt;
    
    var lessons = !p || p.hasLessons;
    show(form.querySelector('[data-lessons]'), lessons);
    form.querySelector('[data-note="no-lessons"]').hidden = lessons;
    form.querySelector('label[for="pickupCity"]').firstChild.textContent = lessons ? 'Pickup city' : 'Your city';
    renderAside();
  }

  function renderAside() {
    var p = pkg();
    var box = $('aside-pkg');
    box.innerHTML = '';
    if (!p) { var e = document.createElement('p'); e.className = 'aside-empty'; e.textContent = 'Choose a package to see what\'s included.'; box.appendChild(e); return; }
    var name = document.createElement('p'); name.className = 'aside-name'; name.textContent = p.name;
    var price = document.createElement('p'); price.className = 'aside-price'; price.textContent = usd(p.price) + ' ';
    var s = document.createElement('span'); s.className = 'pkg-sample'; s.textContent = 'sample price'; price.appendChild(s);
    var aud = document.createElement('p'); aud.className = 'aside-aud'; aud.textContent = p.audience === 'teen' ? 'Teens 15–17' : 'Adults 18+';
    var ul = document.createElement('ul');
    p.points.forEach(function (pt) { var li = document.createElement('li'); li.textContent = pt; ul.appendChild(li); });
    box.append(name, aud, price, ul);
  }

  // ---------- validation ----------
  var fieldsByStep = {
    1: ['package'],
    2: ['firstName', 'lastName', 'age', 'permit', 'permitDate'],
    3: ['guardianName', 'relationship', 'guardianPhone', 'guardianEmail', 'studentPhone', 'studentEmail', 'consent'],
    4: ['pickupCity', 'pickupPlace', 'days', 'times'],
    5: []
  };
  var labels = { package: 'Package', firstName: 'First name', lastName: 'Last name', age: 'Age', permit: 'Permit or license', permitDate: 'Permit issue date', guardianName: 'Parent or guardian name', relationship: 'Relationship', guardianPhone: 'Parent or guardian mobile', guardianEmail: 'Parent or guardian email', studentPhone: 'Student mobile', studentEmail: 'Student email', consent: 'Contact permission', pickupCity: 'City', pickupPlace: 'Pick up from', days: 'Days', times: 'Times' };
  var groupIds = { package: 'group-package', permit: 'group-permit', pickupPlace: 'group-pickupPlace', days: 'group-days', times: 'group-times' };

  function check(name) {
    var p = pkg();
    var el = f[name];
    var v = el && !(el instanceof RadioNodeList) && el.value != null ? String(el.value).trim() : '';
    var minor = isMinor();
    var lessons = !p || p.hasLessons;
    switch (name) {
      case 'package': return p ? '' : 'Choose a package. You can change it later.';
      case 'firstName': return v ? '' : 'Enter the student\'s first name.';
      case 'lastName': return v ? '' : 'Enter the student\'s last name.';
      case 'age': {
        var a = age();
        if (isNaN(a)) return 'Enter the student\'s age in years.';
        if (a < 15) return 'Students need to be at least 15 to sign up.';
        if (p && p.audience === 'teen' && a >= 18) return 'Teen packages are for ages 15–17. Go back to step 1 and choose an adult package.';
        if (p && p.audience === 'adult' && a < 18) return 'Adult packages are for 18 and over. Go back to step 1 and choose a teen package.';
        return '';
      }
      case 'permit': return radio('permit') ? '' : 'Choose whether the student has a permit.';
      case 'permitDate': {
        if (radio('permit') !== 'permit') return '';
        if (!v) return 'Enter the date on the permit.';
        return v <= todayIso() ? '' : 'The permit date can\'t be in the future.';
      }
      case 'guardianName': return !minor || v.length >= 2 ? '' : 'Enter the parent or guardian\'s name.';
      case 'relationship': return !minor || v ? '' : 'Choose the relationship to the student.';
      case 'guardianPhone': return !minor || digits(v).length === 10 ? '' : 'Enter a 10-digit US mobile number, for example (714) 555-0100.';
      case 'guardianEmail': return !minor || emailOk(v) ? '' : 'Enter an email address, for example name@example.com.';
      case 'studentPhone': {
        if (!v) return minor ? '' : 'Enter the student\'s mobile number.';
        return digits(v).length === 10 ? '' : 'Enter a 10-digit US mobile number, for example (714) 555-0100.';
      }
      case 'studentEmail': {
        if (!v) return minor ? '' : 'Enter the student\'s email address.';
        return emailOk(v) ? '' : 'Enter an email address, for example name@example.com.';
      }
      case 'consent': return f.consent.checked ? '' : 'Tick the box so we can contact you about this sign-up.';
      case 'pickupCity': return v ? '' : lessons ? 'Choose the pickup city.' : 'Choose your city.';
      case 'pickupPlace': return !lessons || radio('pickupPlace') ? '' : 'Choose where we pick the student up.';
      case 'days': return !lessons || checked('days').length ? '' : 'Choose at least one day.';
      case 'times': return !lessons || checked('times').length ? '' : 'Choose at least one time.';
      default: return '';
    }
  }

  function inputsFor(name) {
    var el = f[name];
    if (!el) return [];
    if (el instanceof RadioNodeList) return Array.prototype.slice.call(el);
    return el.length && el.tagName !== 'SELECT' ? Array.prototype.slice.call(el) : [el];
  }
  function setError(name, msg) {
    var slot = form.querySelector('[data-error-for="' + name + '"]');
    if (slot) { slot.textContent = msg || ''; slot.id = slot.id || 'err-' + name; }
    inputsFor(name).forEach(function (el) {
      if (msg) { el.setAttribute('aria-invalid', 'true'); if (slot) el.setAttribute('aria-describedby', slot.id); }
      else { el.removeAttribute('aria-invalid'); if (slot && el.getAttribute('aria-describedby') === slot.id) el.removeAttribute('aria-describedby'); }
    });
  }
  function focusTarget(name) {
    if (groupIds[name]) return form.querySelector('#' + groupIds[name] + ' input') || $(groupIds[name]);
    return f[name];
  }
  function validateStep(n) {
    attempted[n] = true;
    var failed = [];
    fieldsByStep[n].forEach(function (name) { var msg = check(name); setError(name, msg); if (msg) failed.push({ name: name, msg: msg }); });
    var list = errorsBox.querySelector('ul');
    list.innerHTML = '';
    failed.forEach(function (x) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      var target = focusTarget(x.name);
      a.href = '#' + (target && target.id ? target.id : 'start-form');
      a.textContent = labels[x.name] + ': ' + x.msg;
      a.addEventListener('click', function (e) { e.preventDefault(); if (target) target.focus(); });
      li.appendChild(a); list.appendChild(li);
    });
    errorsBox.hidden = failed.length === 0;
    return failed.length === 0;
  }
  function revalidate(name) {
    if (!attempted[current] || fieldsByStep[current].indexOf(name) === -1) return;
    var msg = check(name); setError(name, msg);
    if (!errorsBox.hidden) {
      var still = fieldsByStep[current].some(function (n) { return check(n); });
      if (!still) errorsBox.hidden = true;
    }
  }

  // ---------- steps ----------
  function goTo(n, focus) {
    var dir = n > current ? 'step-fwd' : n < current ? 'step-back' : '';
    current = n;
    furthest = Math.max(furthest, n);
    steps.forEach(function (s) {
      s.hidden = Number(s.dataset.step) !== n;
      s.classList.remove('step-fwd', 'step-back');
      // Slide the new step in from the side it comes from (CSS skips this with reduced motion).
      if (!s.hidden && dir) { void s.offsetWidth; s.classList.add(dir); }
    });
    form.querySelectorAll('[data-step-tab]').forEach(function (li) {
      var k = Number(li.dataset.stepTab);
      var b = li.querySelector('button');
      b.disabled = k > furthest || k === n;
      li.classList.toggle('is-current', k === n);
      li.classList.toggle('is-done', k < n || (k <= furthest && k !== n));
      if (k === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('progress-count').textContent = 'Step ' + n + ' of ' + total + ': ' + cfg.steps[n - 1];
    backBtn.hidden = n === 1;
    nextBtn.hidden = n === total;
    submitBtn.hidden = n !== total;
    errorsBox.hidden = true;
    sendError.hidden = true;
    if (n === total) renderReview();
    if (focus !== false) {
      var h = $('s' + n + '-h');
      if (h) h.focus({ preventScroll: true });
      var top = form.getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo({ top: top, behavior: 'instant' });
    }
  }
  function next() {
    if (!validateStep(current)) { errorsBox.focus(); return; }
    // Age and package must agree, so step 1 is checked again whenever the student step is passed.
    goTo(current + 1);
  }
  nextBtn.addEventListener('click', next);
  backBtn.addEventListener('click', function () { goTo(current - 1); });
  form.querySelectorAll('[data-step-tab] button').forEach(function (b) {
    b.addEventListener('click', function () {
      var target = Number(b.closest('[data-step-tab]').dataset.stepTab);
      if (target < current) return goTo(target);
      for (var k = current; k < target; k++) { if (!validateStep(k)) { goTo(k); validateStep(k); errorsBox.focus(); return; } }
      goTo(target);
    });
  });
  form.querySelectorAll('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { goTo(Number(b.dataset.goto)); }); });

  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && current < total && e.target.type !== 'checkbox' && e.target.type !== 'radio') { e.preventDefault(); next(); }
  });
  form.addEventListener('change', function (e) {
    applyConditions();
    if (e.target.name) revalidate(e.target.name);
  });
  form.addEventListener('input', function (e) {
    if (e.target.name === 'age') applyConditions();
    if (e.target.name && e.target.getAttribute('aria-invalid') === 'true') revalidate(e.target.name);
  });

  // ---------- review ----------
  function setSum(key, text) { form.querySelector('[data-sum="' + key + '"]').textContent = text; }
  function renderReview() {
    var p = pkg();
    setSum('package', p ? p.name + ' · ' + usd(p.price) + ' (sample)' : '');
    var permitLabel = (cfg.permitOptions.filter(function (o) { return o.value === radio('permit'); })[0] || {}).label || '';
    var permit = permitLabel + (radio('permit') === 'permit' && f.permitDate.value ? ', issued ' + new Date(f.permitDate.value + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
    setSum('student', f.firstName.value.trim() + ' ' + f.lastName.value.trim() + ', age ' + age() + ' · ' + permit);
    var contact = [];
    if (isMinor()) contact.push(f.guardianName.value.trim() + ' (' + f.relationship.value.toLowerCase() + ') · ' + fmtPhone(digits(f.guardianPhone.value)) + ' · ' + f.guardianEmail.value.trim());
    var st = [f.studentPhone.value ? fmtPhone(digits(f.studentPhone.value)) : '', f.studentEmail.value.trim()].filter(Boolean).join(' · ');
    if (st) contact.push('Student: ' + st);
    setSum('contact', contact.join(' / '));
    var city = (cfg.areas.filter(function (a) { return a.slug === f.pickupCity.value; })[0] || { name: f.pickupCity.value === 'other' ? 'Other city' : '' }).name;
    if (p && !p.hasLessons) setSum('lessons', 'No in-car lessons · ' + city);
    else setSum('lessons', 'Pickup from ' + radio('pickupPlace').toLowerCase() + ' in ' + city + ' · ' + checked('days').join(', ') + ' · ' + checked('times').map(function (t) { return t.replace(/ \(.*\)/, '').toLowerCase(); }).join(', ') + ' · ' + f.language.value + ' instructor');
  }

  // ---------- submit ----------
  function setSending(on) {
    sending = on;
    submitBtn.disabled = on;
    submitBtn.setAttribute('aria-busy', on ? 'true' : 'false');
    submitBtn.innerHTML = on ? '<span class="spinner" aria-hidden="true"></span><span class="btn-label">Sending…</span>' : '<span class="btn-label">Send sign-up</span>';
  }
  var makeRef = function () { return 'HV-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.floor(Math.random() * 90 + 10); };

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (current !== total) { next(); return; }
    if (sending) return;
    for (var k = 1; k < total; k++) { if (!validateStep(k)) { goTo(k); validateStep(k); errorsBox.focus(); return; } }
    sendError.hidden = true;
    var ref = makeRef();
    var data = new FormData(form);
    data.append('reference', ref);
    setSending(true);
    var request = endpoint
      ? fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } }).then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); })
      : new Promise(function (r) { setTimeout(r, 900); }); // demo mode: no backend configured
    request.then(function () {
      setSending(false);
      if (window.halvernTrack) window.halvernTrack('form_submit', { form_id: 'start', package_id: radio('package'), pickup_city: f.pickupCity.value, demo: !endpoint });
      showSuccess(ref, !endpoint);
    }).catch(function () {
      setSending(false);
      sendError.hidden = false;
      sendError.focus();
    });
  });

  function showSuccess(ref, isDemo) {
    $('ref').textContent = ref;
    $('sent-to').textContent = isMinor() ? f.guardianEmail.value.trim() : f.studentEmail.value.trim();
    $('demo-flag').hidden = !isDemo;
    wizard.classList.add('is-done');
    success.hidden = false;
    success.focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  $('another').addEventListener('click', function () {
    form.reset();
    attempted = {};
    Object.keys(labels).forEach(function (n) { setError(n, ''); });
    success.hidden = true;
    wizard.classList.remove('is-done');
    furthest = 1;
    init();
  });

  // ---------- init ----------
  function init() {
    f.permitDate.max = todayIso();
    var params = new URLSearchParams(location.search);
    var pid = params.get('package');
    var r = pid && form.querySelector('input[name="package"][value="' + CSS.escape(pid) + '"]');
    if (r) r.checked = true;
    var city = params.get('city');
    if (city && cfg.areas.some(function (a) { return a.slug === city; })) f.pickupCity.value = city;
    applyConditions();
    goTo(1, false);
  }
  init();
})();
