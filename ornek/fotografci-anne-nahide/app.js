(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ist = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));

  // Hours: Mon-Fri 09-20, Sat 09-17, Sun closed
  const live = document.querySelector('[data-live]');
  const close = d => d === 0 ? 0 : d === 6 ? 1020 : 1200;
  const setLive = () => {
    const d = ist(), day = d.getDay(), m = d.getHours() * 60 + d.getMinutes();
    document.querySelectorAll('.hours li').forEach(li => li.classList.toggle('today', +li.dataset.d === day));
    const open = day !== 0 && m >= 540 && m < close(day);
    live.classList.toggle('open', open); live.classList.toggle('closed', !open);
    if (open) { live.textContent = 'Şu an açık · ' + (day === 6 ? '17:00' : '20:00') + '’ye kadar'; return; }
    const next = day !== 0 && m < 540 ? 'bugün 09:00’da' : (day === 6 || day === 0 ? 'pazartesi 09:00’da' : 'yarın 09:00’da');
    live.textContent = 'Şu an kapalı · ' + next + ' açılıyor';
  };
  setLive(); setInterval(setLive, 60000);

  // Story: words light up as you read
  const line = document.querySelector('[data-words]');
  line.innerHTML = line.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
  const words = [...line.querySelectorAll('.w')];

  // Journey: butterfly rides the dotted path
  const wrap = document.querySelector('.path-wrap'), svg = wrap.querySelector('.path'), path = svg.querySelector('path');
  const rider = wrap.querySelector('.rider'), len = path.getTotalLength();
  const stops = [...wrap.querySelectorAll('.stops li')];

  let tick = false;
  const frame = () => {
    tick = false;
    const vh = innerHeight;
    const lr = line.getBoundingClientRect();
    const lp = Math.min(1, Math.max(0, (vh * 0.85 - lr.top) / (lr.height + vh * 0.35)));
    const n = Math.round(lp * words.length);
    words.forEach((w, i) => w.classList.toggle('lit', i < n));

    const wr = wrap.getBoundingClientRect(), sr = svg.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (vh * 0.55 - wr.top) / wr.height));
    const p = path.getPointAtLength(len * t), q = path.getPointAtLength(Math.min(len, len * t + 4));
    const sx = sr.width / 400, sy = sr.height / 1400;
    const x = sr.left - wr.left + p.x * sx, y = p.y * sy;
    const ang = Math.atan2((q.y - p.y) * sy, (q.x - p.x) * sx) * 180 / Math.PI - 90;
    rider.style.transform = `translate(${x}px,${y}px) rotate(${ang * 0.35}deg)`;
    stops.forEach(li => li.classList.toggle('on', li.getBoundingClientRect().top < vh * 0.72));
  };
  if (reduce) { words.forEach(w => w.classList.add('lit')); stops.forEach(li => li.classList.add('on')); rider.style.display = 'none'; }
  else { addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(frame); } }, { passive: true }); addEventListener('resize', frame); frame(); }

  // Carousel
  const slides = [...document.querySelectorAll('[data-carousel] p')], dots = [...document.querySelectorAll('.dots i')];
  let k = 0;
  if (!reduce) setInterval(() => {
    slides[k].classList.remove('on'); dots[k].classList.remove('on');
    k = (k + 1) % slides.length;
    const n = k;
    setTimeout(() => { slides[n].classList.add('on'); void dots[n].offsetWidth; dots[n].classList.add('on'); }, 550);
  }, 4500);

  // Reveal
  const targets = document.querySelectorAll('[data-up], .card');
  if (reduce || !('IntersectionObserver' in window)) { targets.forEach(t => t.classList.add('on')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
  }), { threshold: 0.2 });
  targets.forEach((t, i) => { t.style.transitionDelay = (t.classList.contains('card') ? (i % 3) * 160 : (i % 6) * 90) + 'ms'; io.observe(t); });
})();
