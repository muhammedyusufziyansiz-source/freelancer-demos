// Shared behaviour for the concept demos: scroll motion, live "open now" badge,
// list search + category chips, and the WhatsApp message builder (demo: nothing is sent).
(() => {
  const root = document.documentElement;
  const reduce = root.classList.contains('rm');
  const data = JSON.parse(document.getElementById('site-data').textContent);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---- reveal on scroll (checked every scroll frame, so fast scrolling never skips a block) ----
  let pending = $$('[data-reveal]');
  if (reduce) { pending.forEach((el) => el.classList.add('in')); pending = []; }
  const revealCheck = () => {
    if (!pending.length) return;
    const line = innerHeight * 0.9;
    pending = pending.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.height === 0 && r.width === 0) return true; // hidden right now (e.g. another menu section)
      if (r.top < line) { el.classList.add('in'); return false; }
      return true;
    });
  };

  // ---- count-up numbers -----------------------------------------------------
  const counters = $$('[data-count]');
  if (!reduce) {
    const fmt = (v, dec) => dec ? v.toFixed(1).replace('.', ',') : Math.round(v).toLocaleString('tr-TR');
    const run = (el) => {
      const to = parseFloat(el.dataset.count);
      const dec = el.dataset.count.includes('.');
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / 1200)); // rAF time can be a little earlier than t0
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(to * e, dec);
        if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(to, dec);
      };
      requestAnimationFrame(step);
    };
    const cio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { run(e.target); cio.unobserve(e.target); } }));
    counters.forEach((el) => cio.observe(el));
  }

  // ---- scroll-linked effects -----------------------------------------------------
  const progress = $('[data-progress]');
  const top = $('[data-top]');
  const parallax = reduce ? [] : $$('[data-parallax]');
  const tilt = reduce ? null : $('[data-tilt]');
  const pin = $('[data-hpin]');
  const track = pin && $('[data-htrack]', pin);
  const wide = matchMedia('(min-width: 761px)');
  let lastY = scrollY;
  let ticking = false;

  function sizePin() {
    if (!pin) return;
    const on = !reduce && wide.matches;
    pin.classList.toggle('pinned', on);
    pin.style.height = on ? `${track.scrollWidth - innerWidth + innerHeight + 80}px` : '';
    if (!on) track.style.transform = '';
  }

  function frame() {
    ticking = false;
    const y = scrollY;
    const h = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    if (top) {
      top.classList.toggle('scrolled', y > 40);
      const hide = !reduce && y > 400 && y > lastY;
      top.classList.toggle('hide', hide);
      root.classList.toggle('top-hidden', hide);
    }
    lastY = y;
    revealCheck();
    for (const el of parallax) {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) continue;
      const off = (r.top + r.height / 2 - innerHeight / 2) * parseFloat(el.dataset.parallax);
      el.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0) scale(1.12)`;
    }
    if (tilt) {
      const p = Math.min(1, Math.max(0, y / (innerHeight * 0.6)));
      tilt.style.transform = `rotate(${(-5 + 5 * p).toFixed(2)}deg) translateY(${(p * -14).toFixed(1)}px)`;
    }
    if (pin && pin.classList.contains('pinned')) {
      const r = pin.getBoundingClientRect();
      const span = pin.offsetHeight - innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / span));
      track.style.transform = `translate3d(${(-p * (track.scrollWidth - innerWidth + 40)).toFixed(1)}px, 0, 0)`;
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { sizePin(); onScroll(); });
  addEventListener('load', () => { sizePin(); onScroll(); });
  sizePin();
  frame();

  // ---- open now (Istanbul time) ----------------------------------------------------
  const nowMinutes = () => {
    const q = new URLSearchParams(location.search).get('saat');
    const s = q && /^\d\d:\d\d$/.test(q) ? q
      : new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
    const [hh, mm] = s.split(':').map(Number);
    return hh * 60 + mm;
  };
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  for (const el of $$('[data-open]')) {
    const [o, c] = el.dataset.open.split('-');
    const m = nowMinutes(), om = toMin(o), cm = toMin(c);
    const open = cm > om ? m >= om && m < cm : m >= om || m < cm;
    el.classList.add(open ? 'is-open' : 'is-closed');
    $('[data-open-text]', el).textContent = open ? `Şu an açık · kapanış ${c}` : `Şu an kapalı · açılış ${o}`;
  }

  // ---- list search + category chips -------------------------------------------------
  const filter = $('[data-filter]');
  if (filter) {
    const items = $$('[data-item]');
    const groups = $$('[data-group]');
    const chips = $$('[data-cat]');
    const empty = $('[data-empty]');
    let cat = ($('[data-default-cat]') || {}).dataset?.defaultCat || 'all';
    const apply = () => {
      const q = filter.value.trim().toLocaleLowerCase('tr');
      let shown = 0;
      for (const g of groups) {
        const inCat = q !== '' || cat === 'all' || g.dataset.group === cat; // a search looks through every section
        let n = 0;
        for (const li of $$('[data-item]', g)) {
          const hit = inCat && (!q || li.dataset.search.includes(q));
          li.hidden = !hit;
          if (hit) n++;
        }
        g.hidden = n === 0;
        if (n) g.classList.add('in');
        shown += n;
      }
      empty.hidden = shown > 0 || items.length === 0;
      groups[0].parentElement.classList.toggle('single', !q && cat !== 'all');
    };
    filter.addEventListener('input', apply);
    for (const b of chips) {
      b.addEventListener('click', () => {
        cat = b.dataset.cat;
        chips.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        apply();
      });
    }
    apply();
  }

  // ---- form -> prepared WhatsApp message ---------------------------------------------
  const form = $('[data-form]');
  if (!form) return;
  const preview = $('[data-preview]');
  const out = $('[data-message]');
  const error = $('[data-error]');
  const copied = $('[data-copied]');
  const fmtDate = (v) => {
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  };
  const labelOf = (el) => form.querySelector(`label[for="${el.id}"]`).textContent.replace('*', '').replace(/\s*\(.*\)\s*$/, '').trim();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const missing = $$('[required]', form).filter((el) => !el.value.trim());
    $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    if (missing.length) {
      missing.forEach((el) => el.setAttribute('aria-invalid', 'true'));
      error.textContent = 'Lütfen doldurun: ' + missing.map(labelOf).join(', ') + '.';
      error.hidden = false;
      missing[0].focus();
      return;
    }
    error.hidden = true;
    const lines = [data.intro];
    for (const el of form.elements) {
      if (!el.name || (el.type === 'radio' && !el.checked) || !String(el.value).trim()) continue;
      const label = el.type === 'radio' ? el.closest('fieldset').querySelector('legend').textContent : labelOf(el);
      lines.push(`${label}: ${el.type === 'date' ? fmtDate(el.value) : el.value.trim()}`);
    }
    lines.push('Teşekkürler.');
    out.textContent = lines.join('\n');
    form.hidden = true;
    preview.hidden = false;
    copied.textContent = '';
    preview.focus();
  });
  $('[data-edit]').addEventListener('click', () => {
    preview.hidden = true;
    form.hidden = false;
    $('input:not([type=radio]), textarea', form).focus();
  });
  $('[data-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(out.textContent);
      copied.textContent = 'Kopyalandı.';
    } catch {
      copied.textContent = 'Kopyalanamadı; metni seçip kopyalayabilirsiniz.';
    }
  });
})();
