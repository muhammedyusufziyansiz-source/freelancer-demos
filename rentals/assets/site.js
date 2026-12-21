// Shared behaviour on every page: mobile navigation and the listing gallery.
(function () {
  'use strict';
  const toggle = document.querySelector('.nav-toggle');
  const header = document.querySelector('.site-header');
  if (toggle && header) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      header.classList.toggle('nav-open', open);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) {
        header.classList.remove('nav-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  // Gallery: thumbnails switch the large image; arrow keys move between thumbnails.
  document.querySelectorAll('[data-gallery]').forEach((g) => {
    const thumbs = Array.from(g.querySelectorAll('[data-show]'));
    const shots = Array.from(g.querySelectorAll('[data-shot]'));
    const show = (i, focus) => {
      shots.forEach((s, n) => { s.hidden = n !== i; });
      thumbs.forEach((t, n) => t.setAttribute('aria-pressed', String(n === i)));
      if (focus) thumbs[i].focus();
    };
    thumbs.forEach((t, i) => {
      t.addEventListener('click', () => show(i, false));
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          show((i + (e.key === 'ArrowRight' ? 1 : thumbs.length - 1)) % thumbs.length, true);
        }
      });
    });
  });
})();
