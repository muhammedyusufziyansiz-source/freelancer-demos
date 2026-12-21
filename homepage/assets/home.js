// Homepage concept behaviour: live schedule demo, plan choice, trial form, UX notes overlay.
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);

  // ---------- schedule demo ----------
  const boardData = JSON.parse($('#board-data').textContent);
  const unassigned = $('#unassigned');
  const toast = $('#board-toast');
  const count = $('#board-count');
  const reset = $('#board-reset');
  const nj = boardData.unassigned;

  function makeJob() {
    const li = document.createElement('li');
    li.className = 'job is-added';
    li.dataset.added = 'true';
    li.innerHTML = '<span class="job-time"></span><span class="job-title"></span><span class="job-place"></span>';
    li.children[0].textContent = nj.time;
    li.children[1].textContent = nj.title;
    li.children[2].textContent = nj.place;
    return li;
  }
  document.querySelectorAll('.assign-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tech = boardData.technicians.find((t) => t.id === btn.dataset.tech);
      const list = $(`[data-lane="${tech.id}"] .lane-jobs`);
      const free = list.querySelector('.lane-free');
      if (free) free.hidden = true;
      const li = makeJob();
      const after = Array.from(list.querySelectorAll('.job')).find((j) => j.querySelector('.job-time').textContent > nj.time);
      list.insertBefore(li, after || null);
      unassigned.hidden = true;
      count.textContent = 'All jobs assigned';
      toast.textContent = `Assigned to ${tech.name}. ${nj.customer} gets an SMS with the time and ${tech.name}'s name.`;
      reset.hidden = false;
      reset.focus();
    });
  });
  reset.addEventListener('click', () => {
    document.querySelectorAll('[data-added]').forEach((n) => n.remove());
    document.querySelectorAll('.lane-free').forEach((n) => (n.hidden = false));
    unassigned.hidden = false;
    count.textContent = '1 job waiting';
    toast.textContent = '';
    reset.hidden = true;
    $('.assign-btn').focus();
  });

  // ---------- plan choice from pricing ----------
  const planInput = $('#plan');
  const planChosen = $('#plan-chosen');
  document.querySelectorAll('[data-plan]').forEach((a) => {
    a.addEventListener('click', () => {
      planInput.value = a.dataset.plan;
      planChosen.textContent = `Plan: ${a.dataset.plan}, change any time during the trial.`;
    });
  });

  // ---------- trial form ----------
  const form = $('#signup');
  const msg = $('#s-msg');
  const submit = $('#s-submit');
  const rules = {
    business: (v) => (v.trim().length >= 2 ? '' : 'Enter your business name.'),
    contact: (v) => {
      const t = v.trim();
      const phone = t.replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
      if (/^[6-9]\d{9}$/.test(phone)) return '';
      if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return '';
      return 'Enter a 10-digit mobile number or an email address.';
    },
    teamSize: (v) => (v ? '' : 'Choose your team size.')
  };
  let attempted = false;
  function check(name) {
    const el = form.elements[name];
    const m = rules[name](el.value);
    const slot = form.querySelector(`[data-err="${name}"]`);
    slot.textContent = m;
    slot.id = `err-${name}`;
    if (m) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', slot.id); }
    else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
    return !m;
  }
  ['input', 'change'].forEach((t) => form.addEventListener(t, (e) => { if (attempted && rules[e.target.name]) check(e.target.name); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    attempted = true;
    msg.className = 'form-msg';
    msg.textContent = '';
    const bad = Object.keys(rules).filter((n) => !check(n));
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    submit.disabled = true;
    submit.textContent = 'Creating your account…';
    const endpoint = form.dataset.endpoint;
    try {
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      } else {
        await new Promise((r) => setTimeout(r, 800));
      }
      form.classList.add('is-done');
      msg.classList.add('is-ok');
      msg.textContent = `Your ${planInput.value} trial for ${form.elements.business.value.trim()} is ready. We've sent a sign-in link to ${form.elements.contact.value.trim()}.` + (endpoint ? '' : ' (Demo mode: no account was created.)');
    } catch (err) {
      msg.classList.add('is-error');
      msg.textContent = 'We couldn\u2019t create your account just now. Check your connection and try again.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Start free trial';
      msg.focus();
    }
  });

  // ---------- UX notes ----------
  const toggle = $('#ux-toggle');
  const panel = $('#ux-panel');
  function setUx(on) {
    document.body.classList.toggle('ux-on', on);
    panel.hidden = !on;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = on ? 'Hide UX notes' : 'Show UX notes';
  }
  toggle.addEventListener('click', () => setUx(toggle.getAttribute('aria-pressed') !== 'true'));
  $('#ux-close').addEventListener('click', () => { setUx(false); toggle.focus(); });
  document.querySelectorAll('.ux-pin').forEach((pin) => {
    pin.addEventListener('click', () => {
      const li = document.getElementById(`ux-note-${pin.dataset.note}`);
      document.querySelectorAll('.ux-list li').forEach((n) => n.classList.toggle('is-current', n === li));
      li.scrollIntoView({ block: 'nearest' });
    });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { setUx(false); toggle.focus(); } });
  if (new URLSearchParams(location.search).has('notes')) setUx(true);
})();
