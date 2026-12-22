// Analytics placeholder. Loads no third-party script.
// It pushes the conversion events the client asked for to window.dataLayer:
//   call_click   any element with data-track="call_click" (Call now buttons, phone links)
//   start_click  any element with data-track="start_click" (Start today buttons, package buttons)
//   form_submit  sent by start.js and contact.js after a successful submission
// To go live, put the GA4, GTM and Meta Pixel IDs in content/site.json -> analytics and add the
// GTM container snippet behind a consent banner. GTM then forwards these dataLayer events to GA4
// (as events/conversions) and to the Meta Pixel (e.g. Lead, Contact), so the page code doesn't change.
(function () {
  'use strict';
  var el = document.getElementById('analytics-config');
  var cfg = {};
  try { cfg = el ? JSON.parse(el.textContent) : {}; } catch (e) { cfg = {}; }
  window.dataLayer = window.dataLayer || [];

  function track(event, params) {
    var entry = { event: event, page_path: location.pathname };
    Object.keys(params || {}).forEach(function (k) { if (params[k] !== undefined && params[k] !== '') entry[k] = params[k]; });
    window.dataLayer.push(entry);
    return entry;
  }
  window.halvernTrack = track;
  window.halvernAnalyticsConfig = cfg;

  document.addEventListener('click', function (e) {
    var target = e.target.closest && e.target.closest('[data-track]');
    if (!target) return;
    track(target.getAttribute('data-track'), {
      link_text: (target.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      link_url: target.getAttribute('href') || undefined,
      cta_location: target.getAttribute('data-where') || undefined,
      package_id: target.getAttribute('data-package') || undefined
    });
  });
})();
