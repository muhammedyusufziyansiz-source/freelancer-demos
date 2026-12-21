// Payment estimator: principal and interest for a fixed-rate loan, using the standard amortization formula
// M = P · r(1+r)^n / ((1+r)^n − 1), where r is the monthly rate and n the number of monthly payments.
(function () {
  'use strict';
  function monthlyPayment(principal, annualRatePct, years) {
    const n = Math.round(years * 12);
    const r = annualRatePct / 100 / 12;
    if (!(principal > 0) || !(n > 0)) return 0;
    if (r === 0) return principal / n;
    const g = Math.pow(1 + r, n);
    return (principal * r * g) / (g - 1);
  }
  window.LarkmoorMath = { monthlyPayment };

  const form = document.getElementById('est');
  if (!form) return;
  const usd = (n, cents) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const price = form.elements['est-price'], down = form.elements['est-down'], rate = form.elements['est-rate'];
  const $ = (id) => document.getElementById(id);
  const cta = $('est-cta');
  const ctaBase = cta.getAttribute('href').split('?')[0];

  function fill(el) {
    const pct = ((el.value - el.min) / (el.max - el.min)) * 100;
    el.style.setProperty('--fill', pct + '%');
  }
  function update() {
    const P0 = Number(price.value), d = Number(down.value), R = Number(rate.value);
    const term = Number((form.querySelector('input[name="term"]:checked') || {}).value || 30);
    const downAmt = Math.round((P0 * d) / 100);
    const loan = P0 - downAmt;
    const m = monthlyPayment(loan, R, term);
    const total = m * term * 12;
    const interest = Math.max(0, total - loan);

    $('est-price-out').textContent = usd(P0);
    $('est-down-out').textContent = `${d}% · ${usd(downAmt)}`;
    $('est-rate-out').textContent = `${R.toFixed(3)}%`;
    price.setAttribute('aria-valuetext', usd(P0));
    down.setAttribute('aria-valuetext', `${d} percent, ${usd(downAmt)}`);
    rate.setAttribute('aria-valuetext', `${R.toFixed(3)} percent`);
    [price, down, rate].forEach(fill);

    $('est-monthly').textContent = usd(m, true);
    $('est-loan').textContent = usd(loan);
    $('est-interest').textContent = usd(interest);
    $('est-total').textContent = usd(total);
    const pShare = total > 0 ? (loan / total) * 100 : 100;
    $('split-p').style.width = pShare + '%';
    $('split-i').style.width = 100 - pShare + '%';

    const q = new URLSearchParams({ goal: 'purchase', price: String(P0), down: String(downAmt), term: String(term) });
    cta.setAttribute('href', `${ctaBase}?${q}`);
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
})();
