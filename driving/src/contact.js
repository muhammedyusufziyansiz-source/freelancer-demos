// Contact form: validation, error summary, demo or real submission (multipart/form-data).
(function () {
  'use strict';
  var form = document.getElementById('contact-form');
  if (!form) return;
  var endpoint = form.dataset.endpoint || '';
  var $ = function (id) { return document.getElementById(id); };
  var errorsBox = $('c-errors'), sendError = $('c-send-error'), btn = $('c-submit');
  var attempted = false, sending = false;
  var fields = {
    'c-name': { label: 'Your name', test: function (v) { return v.length >= 2 ? '' : 'Enter your name.'; } },
    'c-email': { label: 'Email', test: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter an email address, for example name@example.com.'; } },
    'c-phone': { label: 'Mobile', test: function (v) { if (!v) return ''; var d = v.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? '' : 'Enter a 10-digit US number, or leave it empty.'; } },
    'c-topic': { label: 'Topic', test: function (v) { return v ? '' : 'Choose a topic.'; } },
    'c-message': { label: 'Message', test: function (v) { return v.length >= 10 ? '' : 'Write a short message (at least 10 characters).'; } }
  };
  function setError(id, msg) {
    var el = $(id), slot = form.querySelector('[data-error-for="' + id + '"]');
    slot.textContent = msg; slot.id = slot.id || 'err-' + id;
    if (msg) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', slot.id); }
    else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
  }
  function validate() {
    var failed = [];
    Object.keys(fields).forEach(function (id) { var msg = fields[id].test($(id).value.trim()); setError(id, msg); if (msg) failed.push([id, msg]); });
    var ul = errorsBox.querySelector('ul'); ul.innerHTML = '';
    failed.forEach(function (x) {
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + x[0]; a.textContent = fields[x[0]].label + ': ' + x[1];
      a.addEventListener('click', function (e) { e.preventDefault(); $(x[0]).focus(); });
      li.appendChild(a); ul.appendChild(li);
    });
    errorsBox.hidden = failed.length === 0;
    return failed.length === 0;
  }
  form.addEventListener('input', function (e) { if (attempted && fields[e.target.id]) setError(e.target.id, fields[e.target.id].test(e.target.value.trim())); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    attempted = true;
    sendError.hidden = true;
    if (!validate()) { errorsBox.focus(); return; }
    sending = true; btn.disabled = true;
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="btn-label">Sending…</span>';
    var data = new FormData(form);
    var req = endpoint
      ? fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); })
      : new Promise(function (r) { setTimeout(r, 800); }); // demo mode: nothing leaves the browser
    req.then(function () {
      if (window.halvernTrack) window.halvernTrack('form_submit', { form_id: 'contact', topic: $('c-topic').value, demo: !endpoint });
      $('c-sent-email').textContent = $('c-email').value.trim();
      $('c-demo-flag').hidden = !!endpoint;
      $('contact-wrap').classList.add('is-done');
      $('c-success').hidden = false;
      $('c-success').focus();
    }).catch(function () {
      sendError.hidden = false; sendError.focus();
    }).then(function () {
      sending = false; btn.disabled = false; btn.innerHTML = '<span class="btn-label">Send message</span>';
    });
  });
})();
