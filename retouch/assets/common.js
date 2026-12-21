// Shared helpers for the order and tracking pages: money formatting and the demo order store.
// Demo orders live in localStorage only; nothing is sent anywhere unless an endpoint is configured.
(function () {
  'use strict';
  const cfgEl = document.getElementById('rz-config');
  const cfg = cfgEl ? JSON.parse(cfgEl.textContent) : {};
  const KEY = 'rz-demo-orders';

  const moneyFmt = new Intl.NumberFormat(cfg.locale || 'en-IN', { style: 'currency', currency: cfg.currency || 'INR', minimumFractionDigits: 2 });
  const rupeeFmt = new Intl.NumberFormat(cfg.locale || 'en-IN', { style: 'currency', currency: cfg.currency || 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 });

  // All amounts are handled in paise (integers) so GST rounding is exact.
  function totals(pricePerImage, count, rate) {
    const subtotal = Math.round(pricePerImage * 100) * count;
    const gst = Math.round(subtotal * rate);
    return { subtotal, gst, total: subtotal + gst };
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
  }
  function save(order) {
    const all = load().filter((o) => o.id !== order.id);
    all.unshift(order);
    try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, 20))); return true; } catch { return false; }
  }

  window.Rz = {
    cfg,
    money: (paise) => moneyFmt.format(paise / 100),
    rupees: (n) => rupeeFmt.format(n),
    totals,
    orders: { load, save },
    service: (id) => (cfg.services || []).find((s) => s.id === id),
    plural: (n, one, many) => `${n} ${n === 1 ? one : many}`
  };
})();
