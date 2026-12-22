// TEVRA concept demo: progressive enhancement only. The page works without this file.
(function () {
  'use strict';
  var scriptBase = document.currentScript ? document.currentScript.src : location.href;
  var doc = document.documentElement;
  doc.classList.add('js');
  var lang = doc.lang || 'tr';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // 1. Admin overrides (demo panel stores edits in this browser only).
  var STORE = 'tevra-admin-v1';
  var overrides = {};
  try { overrides = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { overrides = {}; }
  $$('.card').forEach(function (card) {
    var o = overrides[card.dataset.id];
    if (!o) return;
    if (o.name && o.name[lang]) {
      card.querySelector('[data-field="name"]').textContent = o.name[lang];
      var opt = $('.quote-form option[value="' + card.querySelector('.code').textContent + '"]');
      if (opt) opt.textContent = card.querySelector('.code').textContent + ' · ' + o.name[lang];
    }
    if (o.range) card.querySelector('[data-field="range"]').textContent = o.range;
    if (o.visible === false) { card.dataset.adminHidden = '1'; card.hidden = true; }
  });

  // 2a. Hero headline: split into words that rise in.
  var h1 = $('.hero h1');
  if (h1 && !reduce) {
    var words = h1.textContent.trim().split(/\s+/);
    h1.setAttribute('aria-label', h1.textContent.trim());
    h1.innerHTML = words.map(function (w, i) { return '<span class="w" aria-hidden="true"><span style="--d:' + i + '">' + w.replace(/</g, '&lt;') + '</span></span>'; }).join(' ');
  }

  // 2b. Quality steps: line fills and steps light up while scrolling through.
  var steps = $('.steps');
  if (steps) {
    var items = $$('li', steps);
    var onScrollSteps = function () {
      var r = steps.getBoundingClientRect();
      var vertical = window.matchMedia('(max-width: 1080px)').matches;
      var p = vertical ? (innerHeight * 0.65 - r.top) / r.height : (innerHeight * 0.75 - r.top) / (r.height + innerHeight * 0.3);
      p = Math.max(0, Math.min(1, p));
      steps.style.setProperty('--p', reduce ? 1 : p);
      items.forEach(function (li, i) { li.classList.toggle('on', reduce || p >= i / items.length + 0.02); });
    };
    window.addEventListener('scroll', onScrollSteps, { passive: true });
    onScrollSteps();
  }

  // 2. Hero drawing draws itself in.
  var hero = $('.hero-drawing');
  if (hero && !reduce) hero.classList.add('draw-in');

  // 3. Reveal on scroll + card drawings + export bars + counters.
  var counted = new WeakSet();
  function countUp(el) {
    if (counted.has(el)) return;
    counted.add(el);
    var to = +el.dataset.to, plain = el.dataset.plain === '1';
    var fmt = new Intl.NumberFormat(el.dataset.locale || undefined);
    var from = plain && to > 1000 ? to - 40 : 0;
    if (reduce) return;
    var start = null, dur = 1400;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      el.textContent = plain ? String(v) : fmt.format(v);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      if (e.target.classList.contains('card') && !reduce) e.target.querySelector('.drawing').classList.add('draw-in');
      $$('.count', e.target).forEach(countUp);
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }) : null;
  $$('.reveal').forEach(function (el) { io ? io.observe(el) : el.classList.add('in'); });

  // 4. Product filter.
  var chips = $$('.chip');
  var result = $('.result b');
  var empty = $('.empty');
  function applyFilter(f) {
    var n = 0;
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.filter === f)); });
    $$('.card').forEach(function (card) {
      var show = card.dataset.adminHidden !== '1' && (f === 'all' || card.dataset.apps.split(' ').indexOf(f) > -1);
      card.hidden = !show;
      if (show) { n++; card.classList.add('in'); }
    });
    if (result) result.textContent = n;
    if (empty) empty.hidden = n > 0;
  }
  chips.forEach(function (c) { c.addEventListener('click', function () { applyFilter(c.dataset.filter); }); });
  var reset = $('[data-filter-reset]');
  if (reset) reset.addEventListener('click', function () { applyFilter('all'); });
  applyFilter('all');

  // 5. Product datasheet dialog.
  var dialog = $('.product-dialog');
  var current = null;
  $$('[data-open]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var card = btn.closest('.card');
      current = card;
      var inner = $('.dialog-inner', dialog);
      inner.innerHTML = '';
      inner.appendChild(card.querySelector('template.detail').content.cloneNode(true));
      var nameEl = card.querySelector('[data-field="name"]');
      var h = inner.querySelector('h3'); if (h) h.textContent = nameEl.textContent;
      if (!reduce) inner.querySelector('.drawing').classList.add('draw-in');
      if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
      dialog.scrollTop = 0;
      var cb = $('[data-close]', dialog); if (cb) cb.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    });
  });
  if (dialog) {
    $('[data-close]', dialog).addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    $('[data-print]', dialog).addEventListener('click', function () { window.print(); });
    $('[data-quote]', dialog).addEventListener('click', function () {
      if (current) {
        var sel = $('.quote-form select[name="product"]');
        sel.value = current.querySelector('.code').textContent;
      }
      dialog.close();
    });
  }

  // 6. Mobile menu.
  var menuBtn = $('.menu-btn'), mobileNav = $('#mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', function () {
      var open = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!open));
      mobileNav.hidden = open;
    });
    $$('a', mobileNav).forEach(function (a) {
      a.addEventListener('click', function () { menuBtn.setAttribute('aria-expanded', 'false'); mobileNav.hidden = true; });
    });
  }

  // 7. Active section in the header nav.
  var navLinks = $$('.main-nav a');
  if (io && navLinks.length) {
    var navIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { navIo.observe(s); });
  }

  // 8. Quote form (demo mode: validates and shows a summary, sends nothing).
  var form = $('.quote-form');
  if (form) {
    var done = $('.form-done', form);
    var msgRequired = form.dataset.required, msgEmail = form.dataset.invalidEmail;
    function setError(field, msg) {
      var label = field.closest('label');
      var err = label.querySelector('.err');
      if (msg) {
        field.setAttribute('aria-invalid', 'true');
        if (!err) { err = document.createElement('span'); err.className = 'err'; label.appendChild(err); }
        err.textContent = msg;
      } else {
        field.removeAttribute('aria-invalid');
        if (err) err.remove();
      }
    }
    function check(field) {
      var v = field.value.trim();
      if (field.required && !v) return setError(field, msgRequired), false;
      if (field.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return setError(field, msgEmail), false;
      if (field.type === 'number' && v && !(+v >= 1)) return setError(field, msgRequired), false;
      setError(field, null);
      return true;
    }
    $$('input, select, textarea', form).forEach(function (f) {
      f.addEventListener('blur', function () { if (f.value) check(f); });
      f.addEventListener('input', function () { if (f.getAttribute('aria-invalid')) check(f); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = $$('input, select, textarea', form);
      var ok = fields.map(check).every(Boolean);
      if (!ok) { var first = $('[aria-invalid="true"]', form); if (first) first.focus(); return; }
      var lines = fields.map(function (f) {
        var label = f.closest('label').firstChild.textContent.trim();
        var val = f.tagName === 'SELECT' ? f.options[f.selectedIndex].text : f.value.trim();
        return val ? label + ': ' + val : null;
      }).filter(Boolean);
      var bl = $$('.form-basket li', form).map(function (li) { return '• ' + li.textContent; });
      if (bl.length) lines.splice(5, 0, $('.form-basket legend', form).textContent + ':\n' + bl.join('\n'));
      $('.summary', done).textContent = lines.join('\n');
      done.hidden = false;
      $('h3', done).setAttribute('tabindex', '-1');
      $('h3', done).focus();
    });
    $('[data-form-reset]', form).addEventListener('click', function () { form.reset(); done.hidden = true; });
  }
  // 9. Quote list (basket): products with quantity and size, kept in this browser.
  var BKEY = 'tevra-basket-v1';
  var basketEl = $('#basket'), fab = $('.basket-fab');
  var labels = basketEl ? JSON.parse(basketEl.dataset.labels) : {};
  var basket = [];
  try { basket = JSON.parse(localStorage.getItem(BKEY) || '[]') || []; } catch (e) { basket = []; }
  function cardOf(id) { return $('.card[data-id="' + id + '"]'); }
  basket = basket.filter(function (b) { return cardOf(b.id); });
  function saveBasket() { try { localStorage.setItem(BKEY, JSON.stringify(basket)); } catch (e) {} }
  function renderBasket(bump) {
    if (!basketEl) return;
    var list = $('.basket-items', basketEl);
    list.innerHTML = '';
    basket.forEach(function (b) {
      var card = cardOf(b.id);
      var li = document.createElement('li');
      li.innerHTML = '<div class="bi-head"><span class="bi-code"></span><strong class="bi-name"></strong><button type="button" class="bi-remove"></button></div>' +
        '<div class="bi-fields"><label><span></span><input type="number" min="1" step="100" inputmode="numeric" class="bi-qty"></label>' +
        '<label><span></span><input class="bi-size"></label></div>';
      $('.bi-code', li).textContent = card.dataset.code;
      $('.bi-name', li).textContent = $('[data-field="name"]', card).textContent;
      var rm = $('.bi-remove', li); rm.textContent = labels.remove;
      var spans = $$('label > span', li); spans[0].textContent = labels.qty; spans[1].textContent = labels.size;
      var q = $('.bi-qty', li), z = $('.bi-size', li);
      q.value = b.qty; z.value = b.size || ''; z.placeholder = labels.sizePh;
      q.addEventListener('input', function () { b.qty = Math.max(1, parseInt(q.value, 10) || 1); saveBasket(); syncForm(); });
      z.addEventListener('input', function () { b.size = z.value.trim(); saveBasket(); syncForm(); });
      rm.addEventListener('click', function () { toggleBasket(b.id); });
      list.appendChild(li);
    });
    $('.basket-empty', basketEl).hidden = basket.length > 0;
    $('.basket-foot', basketEl).hidden = basket.length === 0;
    fab.hidden = basket.length === 0;
    $('.fab-count', fab).textContent = basket.length;
    if (bump && !reduce) { fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump'); }
    $$('[data-basket]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(basket.some(function (b) { return b.id === btn.dataset.basket; })));
    });
    syncForm();
  }
  function syncForm() {
    var fs = $('.form-basket');
    if (!fs) return;
    var ul = $('ul', fs);
    ul.innerHTML = '';
    basket.forEach(function (b) {
      var card = cardOf(b.id), li = document.createElement('li');
      li.textContent = card.dataset.code + ' · ' + $('[data-field="name"]', card).textContent + ' · ' + labels.qty + ': ' + b.qty + (b.size ? ' · ' + b.size : '');
      ul.appendChild(li);
    });
    fs.hidden = basket.length === 0;
  }
  function toggleBasket(id) {
    var i = basket.findIndex(function (b) { return b.id === id; });
    if (i > -1) basket.splice(i, 1); else basket.push({ id: id, qty: 1000, size: '' });
    saveBasket();
    renderBasket(i === -1);
  }
  function setBasketOpen(open) {
    basketEl.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    if (open) { var f = $('input, button', basketEl); if (f) f.focus(); }
  }
  if (basketEl) {
    $$('[data-basket]').forEach(function (btn) { btn.addEventListener('click', function () { toggleBasket(btn.dataset.basket); }); });
    fab.addEventListener('click', function () { setBasketOpen(basketEl.hidden); });
    $('[data-basket-close]', basketEl).addEventListener('click', function () { setBasketOpen(false); fab.focus(); });
    $('[data-basket-request]', basketEl).addEventListener('click', function () { setBasketOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !basketEl.hidden) { setBasketOpen(false); fab.focus(); } });
    renderBasket(false);
  }

  // 10. Market map: loads the SVG when the section comes near, shows a card per country.
  var mapWrap = $('.map-wrap'), mdataEl = $('#markets-data');
  if (mapWrap && mdataEl) {
    var mdata = JSON.parse(mdataEl.textContent);
    var byIso = {};
    mdata.markets.forEach(function (m) { byIso[m.iso] = m; });
    var card = $('.map-card', mapWrap), svgHost = $('.map-svg', mapWrap);
    var activeIso = null, needMove = false;
    // After a click the page scrolls under a still pointer; ignore hover until the pointer really moves.
    document.addEventListener('mousemove', function (e) { if (e.movementX || e.movementY) needMove = false; }, { passive: true });
    var hoverOk = function () { return !needMove; };
    var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    function show(iso) {
      activeIso = iso;
      $$('path.on', svgHost).forEach(function (p) { p.classList.remove('on'); });
      $$('.market-list button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.iso === iso)); });
      var path = $('path[data-iso="' + iso + '"]', svgHost);
      if (path) path.classList.add('on');
      var L = mdata.labels;
      if (iso === mdata.home.iso || !byIso[iso]) {
        card.innerHTML = '<p class="mc-region">' + esc(L.home) + '</p><h3>' + esc(mdata.home.name) + '</h3><p class="mc-note">' + esc(L.homeNote) + '</p>';
      } else {
        var m = byIso[iso];
        card.innerHTML = '<p class="mc-region">' + esc(m.region) + '</p><h3>' + esc(m.name) + '</h3>' +
          '<dl><div><dt>' + esc(L.since) + '</dt><dd>' + m.since + '</dd></div>' +
          '<div><dt>' + esc(L.products) + '</dt><dd>' + m.products.map(esc).join('<br>') + '</dd></div>' +
          '<div><dt>' + esc(L.certs) + '</dt><dd class="certs-list">' + m.certs.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</dd></div></dl>';
      }
      if (path) {
        var c = path.getAttribute('data-c').split(',').map(Number);
        mapWrap.style.setProperty('--cx', (c[0] / 960 * 100) + '%');
        mapWrap.style.setProperty('--cy', (c[1] / 470 * 100) + '%');
      }
      card.classList.add('show');
    }
    function loadMap() {
      fetch(new URL(mapWrap.dataset.src, location.href)).then(function (r) { return r.text(); }).then(function (txt) {
        svgHost.innerHTML = txt;
        var svg = $('svg', svgHost);
        svg.setAttribute('aria-hidden', 'true');
        // Draw routes from home to each market.
        var home = $('path[data-iso="' + mdata.home.iso + '"]', svg).getAttribute('data-c').split(',').map(Number);
        var ns = 'http://www.w3.org/2000/svg', routes = document.createElementNS(ns, 'g');
        routes.setAttribute('class', 'routes');
        mdata.markets.forEach(function (m, i) {
          var p = $('path[data-iso="' + m.iso + '"]', svg);
          if (!p) return;
          var c = p.getAttribute('data-c').split(',').map(Number);
          var mx = (home[0] + c[0]) / 2, my = (home[1] + c[1]) / 2 - Math.hypot(c[0] - home[0], c[1] - home[1]) * 0.28;
          var r = document.createElementNS(ns, 'path');
          r.setAttribute('d', 'M' + home[0] + ' ' + home[1] + 'Q' + mx + ' ' + my + ' ' + c[0] + ' ' + c[1]);
          r.setAttribute('pathLength', '1');
          r.style.setProperty('--i', i);
          routes.appendChild(r);
          var dot = document.createElementNS(ns, 'circle');
          dot.setAttribute('cx', c[0]); dot.setAttribute('cy', c[1]); dot.setAttribute('r', '3.2');
          dot.setAttribute('class', 'mdot');
          routes.appendChild(dot);
        });
        var hd = document.createElementNS(ns, 'circle');
        hd.setAttribute('cx', home[0]); hd.setAttribute('cy', home[1]); hd.setAttribute('r', '5'); hd.setAttribute('class', 'hdot');
        routes.appendChild(hd);
        svg.appendChild(routes);
        $$('path.mk, path.home', svg).forEach(function (p) {
          p.addEventListener('mouseenter', function () { if (hoverOk()) show(p.dataset.iso); });
          p.addEventListener('click', function () { needMove = true; show(p.dataset.iso); });
        });
        mapWrap.classList.add('ready');
        show(mdata.home.iso);
      }).catch(function () { mapWrap.hidden = true; });
    }
    $$('.market-list button').forEach(function (b) {
      b.addEventListener('click', function () { needMove = true; show(b.dataset.iso); mapWrap.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); });
      b.addEventListener('mouseenter', function () { if (svgHost.firstChild && hoverOk()) show(b.dataset.iso); });
    });
    if ('IntersectionObserver' in window) {
      var mio = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { mio.disconnect(); loadMap(); } }, { rootMargin: '400px 0px' });
      mio.observe(mapWrap);
    } else loadMap();
  }

  // 11. Per-product 3D viewer inside the datasheet dialog (lazy-loaded).
  var viewerMod = null, viewer = null;
  var vLabels = dialog ? JSON.parse(dialog.dataset.viewer) : {};
  function disposeViewer() { if (viewer) { viewer.dispose(); viewer = null; } }
  if (dialog) {
    dialog.addEventListener('close', disposeViewer);
    new MutationObserver(function () {
      var art = $('.dialog-inner .sheet-art', dialog);
      if (!art || art.dataset.tabs) return;
      art.dataset.tabs = '1';
      disposeViewer();
      var kind = current ? current.dataset.drawing : 'worm';
      var tabs = document.createElement('div');
      tabs.className = 'view-tabs';
      tabs.innerHTML = '<button type="button" data-view="3d" aria-pressed="false"></button><button type="button" data-view="drawing" aria-pressed="true"></button>';
      tabs.children[0].textContent = vLabels.tab3d;
      tabs.children[1].textContent = vLabels.tabDrawing;
      var hostEl = document.createElement('div');
      hostEl.className = 'viewer-host';
      hostEl.hidden = true;
      var hint = document.createElement('p');
      hint.className = 'viewer-hint';
      hint.hidden = true;
      art.appendChild(tabs); art.appendChild(hostEl); art.appendChild(hint);
      function set3d(on) {
        tabs.children[0].setAttribute('aria-pressed', String(on));
        tabs.children[1].setAttribute('aria-pressed', String(!on));
        $('.drawing', art).style.visibility = on ? 'hidden' : '';
        hostEl.hidden = !on; hint.hidden = !on;
        if (!on) { disposeViewer(); return; }
        hint.textContent = vLabels.loading;
        art.classList.add('loading');
        var load = viewerMod ? Promise.resolve(viewerMod) : import(new URL('viewer3d.js', scriptBase).href);
        load.then(function (mod) {
          viewerMod = mod;
          if (hostEl.hidden) return;
          viewer = mod.openViewer(hostEl, kind);
          art.classList.remove('loading');
          if (!viewer) { set3d(false); hint.hidden = false; hint.textContent = vLabels.fail; return; }
          hint.textContent = vLabels.hint;
        }).catch(function () { art.classList.remove('loading'); set3d(false); hint.hidden = false; hint.textContent = vLabels.fail; });
      }
      tabs.children[0].addEventListener('click', function () { set3d(true); });
      tabs.children[1].addEventListener('click', function () { set3d(false); });
      if (!reduce) set3d(true);
    }).observe($('.dialog-inner', dialog), { childList: true });
  }
})();
