(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  requestAnimationFrame(() => document.body.classList.add('ready'));

  // header border after scroll
  const top = $('[data-top]');
  addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 10), { passive: true });

  // live open/closed badge (Istanbul time). Closed on Tuesday, otherwise 09:00–20:00.
  const live = $('[data-live]');
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
  const day = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();
  const open = day !== 2 && mins >= 540 && mins < 1200;
  live.classList.toggle('open', open);
  live.querySelector('b').textContent = open ? 'Şu an açık' : (day === 2 ? 'Bugün kapalı' : 'Şu an kapalı');
  const row = $(`[data-hours] tr[data-d="${day}"]`); if (row) row.classList.add('today');

  // reveal on scroll
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  $$('[data-rise]:not(.hero [data-rise]), [data-wipe]').forEach((el) => io.observe(el));

  // count up
  $$('[data-count]').forEach((el) => {
    if (reduce) return;
    const to = parseFloat(el.dataset.count), dec = el.dataset.count.includes('.');
    const t0 = performance.now() + 500;
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 1400)), v = to * (1 - Math.pow(1 - p, 3));
      el.textContent = dec ? v.toFixed(1).replace('.', ',') : Math.round(v);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  // tone picker: new photo opens as a circle from the pressed chip's side, background takes the tone
  const sec = $('[data-tones]'), frame = $('[data-frame]'), name = $('[data-tone-name]');
  let busy = false;
  $$('.chip').forEach((chip) => chip.addEventListener('click', (ev) => {
    if (chip.classList.contains('on') || busy) return;
    $$('.chip').forEach((c) => c.classList.toggle('on', c === chip));
    sec.style.backgroundColor = chip.dataset.bg;
    name.textContent = chip.dataset.label;
    const fr = frame.getBoundingClientRect(), cr = chip.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((cr.left + cr.width / 2 - fr.left) / fr.width) * 100));
    const y = Math.min(100, Math.max(0, ((cr.top + cr.height / 2 - fr.top) / fr.height) * 100));
    const img = new Image();
    img.src = `img/${chip.dataset.tone}-1300.webp`; img.alt = chip.dataset.label; img.width = 868; img.height = 800;
    if (reduce) { frame.replaceChildren(img); return; }
    busy = true;
    img.className = 'incoming'; img.style.setProperty('--x', x + '%'); img.style.setProperty('--y', y + '%');
    img.decode().catch(() => {}).then(() => {
      frame.appendChild(img);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('go')));
      setTimeout(() => { [...frame.children].slice(0, -1).forEach((n) => n.remove()); img.className = ''; busy = false; }, 1050);
    });
  }));

  // services: a small arched photo follows the pointer over each row
  const peek = $('[data-peek]');
  if (peek && matchMedia('(hover: hover)').matches && !reduce) {
    let tx = 0, ty = 0, x = 0, y = 0, raf;
    const loop = () => { x += (tx - x) * .18; y += (ty - y) * .18; peek.style.left = x + 'px'; peek.style.top = y + 'px'; raf = requestAnimationFrame(loop); };
    $$('[data-svc] li').forEach((li) => {
      li.addEventListener('mouseenter', (e) => { peek.src = li.dataset.img; tx = x = e.clientX + 140; ty = y = e.clientY; peek.classList.add('show'); cancelAnimationFrame(raf); loop(); });
      li.addEventListener('mousemove', (e) => { tx = e.clientX + 140; ty = e.clientY; });
      li.addEventListener('mouseleave', () => { peek.classList.remove('show'); setTimeout(() => cancelAnimationFrame(raf), 400); });
    });
  }
})();
