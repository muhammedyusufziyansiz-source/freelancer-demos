// Motion layer. Everything here is optional polish: with JS off or reduced motion on, every element is
// already visible in its final state. Only transform and opacity move; loops pause off-screen and in hidden tabs.
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var inView = function (el) { var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight * 0.92; };

  // ---------- mobile Call / Start bar: tucked away while the page's own CTA row is on screen ----------
  var bar = document.querySelector('.mobile-cta');
  var heroCtas = document.querySelector('.hero .cta-row, .sub-hero .cta-row');
  if (bar && heroCtas && hasIO) {
    bar.classList.toggle('is-tucked', inView(heroCtas));
    new IntersectionObserver(function (entries) {
      bar.classList.toggle('is-tucked', entries[entries.length - 1].isIntersecting);
    }).observe(heroCtas);
  }

  if (reduce) return;

  // ---------- reveal on scroll (only for content that starts below the fold) ----------
  var groups = [
    ['.section-head, .band > .wrap > h2, .faq-layout > h2', ''],
    ['.pkg-grid > .pkg, .service-list > li, .reviews > li, .points > li, .chips > li, .faq-list > .faq', ''],
    ['.exit-grid > li', 'rv-flip'],
    ['.table-wrap, .final-inner, .answer, .notes', '']
  ];
  var io = hasIO && new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      io.unobserve(el);
      el.classList.add('rv-in', 'is-seen');
      // Drop the reveal classes once done so hover transitions aren't delayed by the stagger.
      setTimeout(function () { el.classList.remove('rv', 'rv-flip', 'rv-in'); el.style.removeProperty('--rv-i'); }, 1400);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  groups.forEach(function (g) {
    $$(g[0]).forEach(function (el) {
      if (!io || inView(el) || el.closest('.hero')) { el.classList.add('is-seen'); return; }
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty('--rv-i', String(Math.min(i, 6)));
      el.classList.add('rv');
      if (g[1]) el.classList.add(g[1]);
      io.observe(el);
    });
  });

  // ---------- segmented toggles: a pill slides between the options ----------
  $$('.seg').forEach(function (seg) {
    var pill = document.createElement('span');
    pill.className = 'seg-pill';
    pill.setAttribute('aria-hidden', 'true');
    seg.insertBefore(pill, seg.firstChild);
    seg.classList.add('has-pill');
    var last = null;
    function place(animate) {
      var b = seg.querySelector('[aria-pressed="true"]');
      if (!b || !b.offsetWidth) return;
      var box = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight };
      pill.style.width = box.w + 'px';
      pill.style.height = box.h + 'px';
      var to = 'translate(' + box.x + 'px,' + box.y + 'px)';
      var slide = animate && last && (last.x !== box.x || last.y !== box.y);
      pill.style.transition = 'none';
      pill.style.transform = slide ? 'translate(' + last.x + 'px,' + last.y + 'px) scaleX(' + (last.w / box.w) + ')' : to;
      void pill.offsetWidth;
      pill.style.transition = '';
      pill.style.transform = to;
      last = box;
    }
    place(false);
    new MutationObserver(function () { place(true); }).observe(seg, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
    window.addEventListener('resize', function () { place(false); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(false); });
  });

  // ---------- teen / adult switch: the new cards settle in one after another ----------
  var html = document.documentElement;
  var lastAud = html.getAttribute('data-audience');
  new MutationObserver(function () {
    var aud = html.getAttribute('data-audience');
    if (aud === lastAud) return;
    lastAud = aud;
    $$('[data-audience-panel].is-active').forEach(function (panel) {
      var kids = panel.classList.contains('pkg-grid') ? Array.prototype.slice.call(panel.children) : [panel];
      kids.forEach(function (el, i) {
        el.classList.remove('rv', 'rv-flip', 'rv-in', 'swap-in');
        if (io) io.unobserve(el);
        el.classList.add('is-seen');
        el.style.setProperty('--rv-i', String(i));
        void el.offsetWidth;
        el.classList.add('swap-in');
        el.addEventListener('animationend', function done(ev) { if (ev.target !== el) return; el.classList.remove('swap-in'); el.removeEventListener('animationend', done); });
      });
    });
  }).observe(html, { attributes: true, attributeFilter: ['data-audience'] });

  // ---------- hero road: pause control, off-screen/hidden-tab pause, steps light up as signs pass ----------
  var drive = document.querySelector('[data-drive]');
  if (!drive) return;
  var toggle = drive.querySelector('.drive-toggle');
  var layer = drive.querySelector('.drive-signs');
  var car = drive.querySelector('.drive-car');
  var stops = $$('.route-stop');
  var list = document.querySelector('.route-list');
  var userPaused = false, visible = true, timer = null, state = 0;
  toggle.hidden = false;

  function apply() {
    var paused = userPaused || !visible || document.hidden;
    drive.classList.toggle('is-paused', paused);
    toggle.setAttribute('aria-pressed', String(userPaused));
    if (paused) { clearInterval(timer); timer = null; } else if (!timer) { timer = setInterval(sync, 200); sync(); }
  }
  toggle.addEventListener('click', function () { userPaused = !userPaused; apply(); });
  document.addEventListener('visibilitychange', apply);
  if (hasIO) new IntersectionObserver(function (entries) { visible = entries[entries.length - 1].isIntersecting; apply(); }).observe(drive);

  // Which sign did the car pass last? 1–3 light that step, 4 ("Licensed") marks all three done.
  function sync() {
    var anim = layer.getAnimations ? layer.getAnimations()[0] : null;
    if (!anim || anim.currentTime == null) return;
    var dur = anim.effect.getComputedTiming().duration;
    var tile = layer.offsetWidth / 2;
    var shift = ((anim.currentTime % dur) / dur) * tile;
    var carX = car.offsetLeft + car.offsetWidth * 0.31;
    var best = null, bestD = Infinity;
    $$('[data-road-sign]', layer).forEach(function (s) {
      if (s.offsetLeft >= tile) return;
      var d = (((carX - (s.offsetLeft + s.offsetWidth / 2 - shift)) % tile) + tile) % tile;
      if (d < bestD) { bestD = d; best = Number(s.getAttribute('data-road-sign')); }
    });
    // Until the first sign has gone by, nothing is lit.
    if (!state && best !== 1) return;
    if (best === state) return;
    state = best;
    stops.forEach(function (li, i) {
      var n = i + 1;
      li.classList.toggle('is-past', n < state || state === 4);
      li.classList.toggle('is-here', n === state);
    });
    var fill = 1;
    if (state < 4) {
      var num = stops[state - 1].querySelector('.route-num');
      fill = (num.offsetTop + stops[state - 1].offsetTop + num.offsetHeight / 2) / list.offsetHeight;
    }
    list.style.setProperty('--fill', fill.toFixed(3));
    drive.setAttribute('data-road-state', String(state));
  }
  apply();
})();
