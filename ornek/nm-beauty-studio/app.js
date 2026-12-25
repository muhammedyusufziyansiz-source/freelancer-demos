(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const steps = [...document.querySelectorAll('.steps li')];
  let tick = false;
  const frame = () => { tick = false; steps.forEach(li => li.classList.toggle('on', li.getBoundingClientRect().top < innerHeight * 0.75)); };
  if (reduce) steps.forEach(li => li.classList.add('on'));
  else { addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(frame); } }, { passive: true }); frame(); }
  steps.forEach((li, i) => li.querySelector('.fill').style.transitionDelay = i * 150 + 'ms');

  // Service links open their entry in the guide
  const openHz = id => { const d = document.getElementById(id); if (d && d.tagName === 'DETAILS') { d.open = true; return d; } };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#hz-"]'); if (!a) return;
    const d = openHz(a.getAttribute('href').slice(1)); if (!d) return;
    e.preventDefault(); history.replaceState(null, '', '#' + d.id);
    d.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });
  if (location.hash.startsWith('#hz-')) openHz(location.hash.slice(1));

  // Reveal
  // The photo cells start clipped (clip-path), which hides them from an observer,
  // so the grid itself is watched and opens its cells in turn.
  const tiles = [...document.querySelectorAll('.sv.photo')];
  const targets = [...document.querySelectorAll('[data-up]'), document.querySelector('.phi')];
  const open = t => t.classList.add('on');
  if (reduce || !('IntersectionObserver' in window)) { targets.forEach(open); return; }
  tiles.forEach((w, i) => w.style.transitionDelay = i * 130 + 'ms');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { open(e.target); io.unobserve(e.target); }
  }), { threshold: 0.12 });
  targets.forEach((t, i) => { if (!t.classList.contains('phi')) t.style.transitionDelay = (i % 6) * 80 + 'ms'; io.observe(t); });
})();
