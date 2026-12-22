// EN/ES switch for the home page's key content. Strings come from content/site.json (i18n),
// written into the page as #i18n. The choice is remembered on this device.
(function () {
  'use strict';
  var src = document.getElementById('i18n');
  if (!src) return;
  var dict = JSON.parse(src.textContent);
  var KEY = 'halvern-lang';
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-lang-btn]'));

  function apply(lang) {
    if (!dict[lang]) lang = 'en';
    var strings = dict[lang];
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (!(k in strings)) return;
      el.textContent = strings[k];
      if (lang === 'en') el.removeAttribute('lang'); else el.setAttribute('lang', lang);
      if (k === 'lang.note') el.hidden = !strings[k];
    });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang-btn') === lang)); });
    document.documentElement.setAttribute('data-content-lang', lang);
    try { localStorage.setItem(KEY, lang); } catch (e) { /* storage blocked: choice lasts for this view */ }
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-lang-btn')); }); });
  var fromUrl = new URLSearchParams(location.search).get('lang');
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { saved = null; }
  var initial = fromUrl || saved || 'en';
  if (initial !== 'en') apply(initial);
})();
