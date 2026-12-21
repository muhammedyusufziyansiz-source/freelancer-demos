// Before/after comparison: drag anywhere on the image, or focus the divider and use the keyboard.
// Left/Right and Up/Down move 5%, PageUp/PageDown 20%, Home/End jump to the edges.
(function () {
  'use strict';
  document.querySelectorAll('[data-ba]').forEach((fig) => {
    const frame = fig.querySelector('.ba-frame');
    const handle = fig.querySelector('.ba-handle');
    if (!frame || !handle) return;
    let pos = 50;
    let dragging = false;

    function set(value) {
      pos = Math.max(0, Math.min(100, Math.round(value)));
      frame.style.setProperty('--pos', pos + '%');
      handle.setAttribute('aria-valuenow', String(pos));
      handle.setAttribute('aria-valuetext', `${pos}% before, ${100 - pos}% after`);
    }
    const fromEvent = (e) => {
      const r = frame.getBoundingClientRect();
      return ((e.clientX - r.left) / r.width) * 100;
    };

    frame.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      frame.classList.add('is-dragging');
      frame.setPointerCapture(e.pointerId);
      set(fromEvent(e));
      handle.focus({ preventScroll: true });
      e.preventDefault();
    });
    frame.addEventListener('pointermove', (e) => { if (dragging) set(fromEvent(e)); });
    const stop = (e) => {
      if (!dragging) return;
      dragging = false;
      frame.classList.remove('is-dragging');
      if (frame.hasPointerCapture(e.pointerId)) frame.releasePointerCapture(e.pointerId);
    };
    frame.addEventListener('pointerup', stop);
    frame.addEventListener('pointercancel', stop);

    handle.addEventListener('keydown', (e) => {
      const steps = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 };
      if (e.key in steps) set(pos + steps[e.key]);
      else if (e.key === 'Home') set(0);
      else if (e.key === 'End') set(100);
      else return;
      e.preventDefault();
    });
    set(50);
  });
})();
