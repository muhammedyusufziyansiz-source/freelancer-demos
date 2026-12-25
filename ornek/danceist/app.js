(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // city line drawing lengths
  $$('[data-draw]').forEach((p) => p.style.setProperty('--l', Math.ceil(p.getTotalLength())));

  // headline letters drop in, then hop when touched
  const h = $('[data-bounce]');
  if (!reduce) {
    let i = 0;
    h.innerHTML = h.textContent.split(' ').map((w) => `<span class="w">${[...w].map((c) => `<span class="ch" style="--i:${i++}">${c}</span>`).join('')}</span>`).join(' ');
    const hop = (ch) => { if (!ch || ch.classList.contains('hop')) return; ch.style.animationDelay = '0s'; ch.classList.add('hop'); ch.addEventListener('animationend', () => ch.classList.remove('hop'), { once: true }); };
    h.addEventListener('pointerover', (e) => hop(e.target.closest('.ch')));
    // a gentle wave across the line every few seconds, like a count of eight
    setInterval(() => { if (document.hidden) return; $$('.ch', h).forEach((c, k) => setTimeout(() => hop(c), k * 40)); }, 7000);
  }
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));

  // flip cards: tap toggles on touch screens, keyboard toggles too
  $$('.card').forEach((c) => c.addEventListener('click', () => c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true')));

  // wedding steps
  const steps = $('.steps');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { steps.classList.add('in'); o.disconnect(); } }, { rootMargin: '0px 0px -15% 0px' }).observe(steps);

  // drag-to-scroll photo strip (mouse); touch scrolls natively
  const strip = $('[data-drag]');
  let down = false, sx = 0, sl = 0;
  strip.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; sx = e.clientX; sl = strip.scrollLeft; strip.classList.add('drag'); strip.setPointerCapture(e.pointerId); });
  strip.addEventListener('pointermove', (e) => { if (down) strip.scrollLeft = sl - (e.clientX - sx); });
  const up = () => { down = false; strip.classList.remove('drag'); };
  strip.addEventListener('pointerup', up); strip.addEventListener('pointercancel', up);

  // class finder
  const pick = {}, rt = $('[data-rt]'), res = $('[data-result]');
  const advice = (k, n) => {
    if (k === 'cift' || n === 'dugun') return 'Düğün dansı: şarkınıza özel koreografiyle birebir ders.';
    if (k === 'cocuk') return 'Temel dans ve bale (3–6 yaş), yıl sonunda sahne gösterisiyle.';
    if (k === 'genc') return n === 'sahne' ? 'K-POP sınıfı, ardından sahne gösterilerine katılım.' : 'K-POP sınıfı: Ekim 2026\'da açılan yeni grup.';
    if (n === 'sahne') return 'Latin ve sahne şovu grupları.';
    return 'Yetişkin sınıfları: haftanın yedi günü açık stüdyoda grup dersleri.';
  };
  $$('[data-q]').forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', g).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    pick[g.dataset.q] = b.dataset.v;
    if (pick.kim && pick.ne) { rt.textContent = advice(pick.kim, pick.ne); res.hidden = false; res.style.animation = 'none'; res.offsetHeight; res.style.animation = ''; }
  }));
  $$('[data-q] button').forEach((b) => b.setAttribute('aria-pressed', 'false'));

  // open now + today's row (Istanbul)
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
  const d = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
  const span = d === 0 ? [900, 1140] : d === 6 ? [600, 1200] : [600, 1320];
  const open = m >= span[0] && m < span[1];
  const live = $('[data-live]'); live.classList.toggle('open', open);
  const hh = (x) => String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
  live.textContent = open ? `Şu an açık · ${hh(span[1])}'e kadar` : (m < span[0] ? `Bugün ${hh(span[0])}'da açılıyor` : 'Şu an kapalı');
  $$('.hours tr').forEach((tr) => tr.classList.toggle('today', tr.dataset.d.split(',').includes(String(d))));
})();
