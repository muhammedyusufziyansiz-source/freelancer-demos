// Shared page behaviour: mobile menu and the teen/adult package toggle.
(function () {
  'use strict';
  // ---------- mobile menu ----------
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('site-nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); btn.focus(); }
    });
  }

  // ---------- audience toggle (teen / adult) ----------
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-audience-btn]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('[data-audience-panel]'));
  function setAudience(aud) {
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-audience-btn') === aud)); });
    panels.forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-audience-panel') === aud); });
    document.documentElement.setAttribute('data-audience', aud);
  }
  if (buttons.length) {
    buttons.forEach(function (b) { b.addEventListener('click', function () { setAudience(b.getAttribute('data-audience-btn')); }); });
    var wanted = new URLSearchParams(location.search).get('for');
    setAudience(wanted === 'adult' ? 'adult' : 'teen');
  }
})();
