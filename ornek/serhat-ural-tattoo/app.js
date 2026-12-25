(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // count up
  if (!reduce) $$('[data-count]').forEach((el) => {
    const to = parseFloat(el.dataset.count), dec = el.dataset.count.includes('.');
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const step = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / 1300)), v = to * (1 - Math.pow(1 - p, 4));
        el.textContent = dec ? v.toFixed(1).replace('.', ',') : Math.round(v); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }); io.observe(el);
  });

  // ink bleed: each photo arrives through its own turbulence filter that settles to zero
  const base = $('#ink');
  $$('[data-ink]').forEach((fig, i) => {
    const img = $('img', fig);
    if (reduce) { fig.classList.add('in'); return; }
    const f = base.cloneNode(true); f.id = 'ink' + i; base.parentNode.appendChild(f);
    const disp = f.querySelector('feDisplacementMap'), turb = f.querySelector('feTurbulence');
    turb.setAttribute('seed', String(3 + i * 5));
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      img.style.filter = `url(#ink${i})`;
      fig.classList.add('in');
      const t0 = performance.now();
      const step = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / 1500)), k = 1 - Math.pow(1 - p, 3);
        disp.setAttribute('scale', String(110 * (1 - k))); if (p < 1) requestAnimationFrame(step); else img.style.filter = 'none'; };
      requestAnimationFrame(step);
    }, { rootMargin: '0px 0px -12% 0px' });
    io.observe(fig);
  });

  // spotlight that follows the pointer on photos
  if (matchMedia('(hover: hover)').matches && !reduce) $$('[data-spot]').forEach((el) => {
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); el.classList.add('lit'); });
    el.addEventListener('pointerleave', () => el.classList.remove('lit'));
  });

  // reveal blocks; style rows fill on scroll for touch screens (hover does it for a mouse)
  const touch = !matchMedia('(hover: hover)').matches;
  const ups = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); ups.unobserve(e.target); } }), { rootMargin: '0px 0px -15% 0px' });
  $$('[data-up]').forEach((el) => ups.observe(el));
  if (touch || reduce) $$('.style-list li').forEach((el) => ups.observe(el));

  // process: the needle line draws with scroll, steps light up as it passes them
  const proc = $('[data-process]'), path = $('.needle path', proc), steps = $$('.steps li', proc);
  const onScroll = () => {
    const r = $('.steps', proc).getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * .65 - r.top) / r.height));
    path.style.setProperty('--p', reduce ? 1 : p);
    steps.forEach((li) => li.classList.toggle('on', reduce || li.getBoundingClientRect().top < innerHeight * .65));
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // booking form -> WhatsApp text (demo: nothing is sent)
  const form = $('[data-form]');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ad = form.elements.ad; const ok = !!ad.value.trim();
    ad.classList.toggle('bad', !ok);
    if (!ok) { ad.focus(); return; }
    const d = Object.fromEntries(new FormData(form));
    const msg = `Merhaba Serhat Ural Tattoo, ben ${d.ad.trim()}.\nDüşündüğüm: ${d.stil}\nBölge: ${d.bolge.trim() || 'belirtmedim'}\nBoyut: ${d.boyut}` +
      (d.fikir.trim() ? `\nFikrim: ${d.fikir.trim()}` : '') + `\nUygun bir randevu günü öğrenebilir miyim?`;
    $('[data-msg]').textContent = msg; $('[data-preview]').hidden = false;
  });
})();
