// Listings page: search, filters and sort (mirrored in the URL), list/map toggle and card-to-pin linking.
// Cards are rendered by the build, so the list works without JavaScript; this script filters and reorders them.
(function () {
  'use strict';
  const form = document.getElementById('filters');
  const list = document.getElementById('results');
  if (!form || !list) return;
  const cards = Array.from(list.querySelectorAll('.card'));
  cards.forEach((c, i) => { c.dataset.order = i; });
  const pins = Array.from(document.querySelectorAll('.pin'));
  const pinFor = (slug) => pins.find((p) => p.dataset.slug === slug);
  const cardFor = (slug) => cards.find((c) => c.dataset.slug === slug);
  const info = JSON.parse(document.getElementById('listing-data').textContent);
  const count = document.getElementById('result-count');
  const empty = document.getElementById('empty');
  const listings = document.getElementById('listings');
  const pop = document.getElementById('map-pop');
  const total = cards.length;
  const defaults = { q: '', type: '', beds: '', max: '', sort: 'recommended' };
  const allowed = {
    type: Array.from(form.querySelectorAll('input[name=type]')).map((r) => r.value),
    beds: Array.from(form.elements.beds.options).map((o) => o.value),
    max: Array.from(form.elements.max.options).map((o) => o.value),
    sort: Array.from(form.elements.sort.options).map((o) => o.value)
  };

  const read = () => ({
    q: form.elements.q.value.trim(),
    type: (form.querySelector('input[name=type]:checked') || {}).value || '',
    beds: form.elements.beds.value,
    max: form.elements.max.value,
    sort: form.elements.sort.value
  });

  function write(state) {
    form.elements.q.value = state.q;
    const radio = form.querySelector(`input[name=type][value="${CSS.escape(state.type)}"]`);
    if (radio) radio.checked = true;
    form.elements.beds.value = state.beds;
    form.elements.max.value = state.max;
    form.elements.sort.value = state.sort;
  }

  function fromUrl() {
    const p = new URLSearchParams(location.search);
    const s = { ...defaults };
    if (p.get('q')) s.q = p.get('q').slice(0, 80);
    ['type', 'beds', 'max', 'sort'].forEach((k) => { const v = p.get(k); if (v !== null && allowed[k].includes(v)) s[k] = v; });
    return s;
  }

  function toUrl(state) {
    const p = new URLSearchParams();
    Object.keys(defaults).forEach((k) => { if (state[k] !== defaults[k]) p.set(k, state[k]); });
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  function apply(updateUrl = true) {
    const s = read();
    const words = s.q.toLowerCase().split(/\s+/).filter(Boolean);
    const visible = [];
    cards.forEach((c) => {
      const d = c.dataset;
      const show = (!s.type || d.type === s.type)
        && (!s.beds || Number(d.beds) >= Number(s.beds))
        && (!s.max || Number(d.price) <= Number(s.max))
        && words.every((w) => d.search.includes(w));
      c.hidden = !show;
      const pin = pinFor(d.slug);
      if (pin) pin.hidden = !show;
      if (show) visible.push(c);
    });
    const sorters = {
      recommended: (a, b) => a.dataset.order - b.dataset.order,
      'price-asc': (a, b) => a.dataset.price - b.dataset.price || a.dataset.order - b.dataset.order,
      'price-desc': (a, b) => b.dataset.price - a.dataset.price || a.dataset.order - b.dataset.order,
      available: (a, b) => a.dataset.avail.localeCompare(b.dataset.avail) || a.dataset.order - b.dataset.order
    };
    cards.slice().sort(sorters[s.sort] || sorters.recommended).forEach((c) => list.appendChild(c));
    const n = visible.length;
    count.textContent = n === total ? `${total} homes` : `${n} of ${total} homes`;
    empty.hidden = n > 0;
    list.hidden = n === 0;
    if (pop && !pop.hidden && pinFor(pop.dataset.slug).hidden) closePop();
    if (updateUrl) toUrl(s);
  }

  form.addEventListener('input', (e) => { if (e.target.name === 'q') apply(); });
  form.addEventListener('change', () => apply());
  form.addEventListener('submit', (e) => { e.preventDefault(); apply(); });
  const clear = () => { write(defaults); apply(); form.elements.q.focus(); };
  document.getElementById('clear-filters').addEventListener('click', clear);
  document.getElementById('empty-clear').addEventListener('click', clear);

  // ---------- card <-> pin linking ----------
  function link(slug, on) {
    const pin = pinFor(slug), card = cardFor(slug);
    if (pin) pin.classList.toggle('is-linked', on);
    if (card) card.classList.toggle('is-linked', on);
  }
  cards.forEach((c) => {
    const slug = c.dataset.slug;
    c.addEventListener('mouseenter', () => link(slug, true));
    c.addEventListener('mouseleave', () => link(slug, false));
    c.addEventListener('focusin', () => link(slug, true));
    c.addEventListener('focusout', () => link(slug, false));
  });

  function openPop(slug) {
    const d = info.find((x) => x.slug === slug);
    const card = cardFor(slug);
    if (!d || !pop) return;
    pop.dataset.slug = slug;
    document.getElementById('map-pop-price').textContent = `${d.price} pcm`;
    document.getElementById('map-pop-title').textContent = d.title;
    document.getElementById('map-pop-meta').textContent = d.meta;
    document.getElementById('map-pop-link').href = card.querySelector('.card-title a').getAttribute('href');
    pop.hidden = false;
    pins.forEach((p) => { p.classList.toggle('is-selected', p.dataset.slug === slug); p.setAttribute('aria-expanded', String(p.dataset.slug === slug)); });
    cards.forEach((c) => c.classList.toggle('is-selected', c.dataset.slug === slug));
  }
  function closePop(focusPin) {
    if (!pop || pop.hidden) return;
    const slug = pop.dataset.slug;
    pop.hidden = true;
    pins.forEach((p) => { p.classList.remove('is-selected'); p.setAttribute('aria-expanded', 'false'); });
    cards.forEach((c) => c.classList.remove('is-selected'));
    if (focusPin && pinFor(slug)) pinFor(slug).focus();
  }

  pins.forEach((pin) => {
    const slug = pin.dataset.slug;
    pin.setAttribute('aria-expanded', 'false');
    pin.setAttribute('aria-controls', 'map-pop');
    pin.addEventListener('mouseenter', () => link(slug, true));
    pin.addEventListener('mouseleave', () => link(slug, false));
    pin.addEventListener('focus', () => link(slug, true));
    pin.addEventListener('blur', () => link(slug, false));
    pin.addEventListener('click', () => {
      openPop(slug);
      if (listings.dataset.view !== 'map' || window.matchMedia('(min-width: 961px)').matches) {
        const card = cardFor(slug);
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        card.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      }
    });
  });
  if (pop) {
    pop.querySelector('.map-pop-close').addEventListener('click', () => closePop(true));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(true); });
  }

  // ---------- list / map toggle (small screens) ----------
  const toggles = Array.from(document.querySelectorAll('.vt-btn'));
  toggles.forEach((b) => b.addEventListener('click', () => {
    listings.dataset.view = b.dataset.view;
    toggles.forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
    if (b.dataset.view === 'list') closePop();
  }));

  write(fromUrl());
  apply(false);
})();
