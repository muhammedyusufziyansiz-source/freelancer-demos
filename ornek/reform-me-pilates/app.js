(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ist = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));

  // Hours: Mon-Thu 09-21, Fri 09-20, Sat 09-13, Sun closed
  const close = [0, 1260, 1260, 1260, 1260, 1200, 780];
  const live = document.querySelector('[data-live]');
  const fmt = m => String(m / 60).padStart(2, '0') + ':00';
  const setLive = () => {
    const d = ist(), day = d.getDay(), m = d.getHours() * 60 + d.getMinutes();
    document.querySelectorAll('.days li').forEach(li => li.classList.toggle('today', +li.dataset.d === day));
    const open = day !== 0 && m >= 540 && m < close[day];
    live.classList.toggle('open', open); live.classList.toggle('closed', !open);
    if (open) { live.textContent = 'Şu an açık · ' + fmt(close[day]) + (close[day] === 1200 ? '’ye' : '’e') + ' kadar'; return; }
    const next = day !== 0 && m < 540 ? 'bugün 09:00’da' : (day === 6 || day === 0 ? 'pazartesi 09:00’da' : 'yarın 09:00’da');
    live.textContent = 'Şu an kapalı · ' + next + ' açılıyor';
  };
  setLive(); setInterval(setLive, 60000);

  // Reformer: carriage slides with scroll, springs stretch between carriage and foot bar
  const carriage = document.querySelector('.carriage');
  const springs = [...document.querySelectorAll('.spring')];
  const machine = document.querySelector('.machine');
  const zig = (x1, x2, y, coils = 16, a = 6) => {
    let d = `M${x1} ${y}`; const step = (x2 - x1) / (coils * 2);
    for (let i = 1; i <= coils * 2; i++) d += ` L${x1 + step * i} ${y + (i === coils * 2 ? 0 : (i % 2 ? -a : a))}`;
    return d;
  };
  const place = x => {
    carriage.setAttribute('transform', `translate(${x} 0)`);
    const end = x + 300;
    springs.forEach((s, i) => s.setAttribute('d', zig(end, 1100, 130 + i * 12, 14 + i * 2, 5)));
  };
  let cur = 60, target = 60, raf = 0;
  const animate = () => { cur += (target - cur) * 0.12; place(cur); raf = Math.abs(target - cur) > 0.3 ? requestAnimationFrame(animate) : 0; };
  const setTarget = x => { target = x; if (!raf) raf = requestAnimationFrame(animate); };
  place(60);
  if (!reduce) {
    const onScroll = () => {
      const r = machine.getBoundingClientRect(), vh = innerHeight;
      const t = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      setTarget(60 + Math.sin(t * Math.PI) * 600);
    };
    addEventListener('scroll', onScroll, { passive: true });
    setTimeout(() => setTarget(420), 500); setTimeout(onScroll, 1700);
  }

  // Reveal
  const targets = document.querySelectorAll('[data-up], .pane, .days');
  if (reduce || !('IntersectionObserver' in window)) { targets.forEach(t => t.classList.add('on')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
  }), { threshold: 0.2 });
  targets.forEach((t, i) => { if (t.matches('[data-up]')) t.style.transitionDelay = (i % 4) * 90 + 'ms'; io.observe(t); });
})();
