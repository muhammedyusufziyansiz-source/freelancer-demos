// Demo admin panel: edits are stored in localStorage and read by the public pages.
(function () {
  'use strict';
  var STORE = 'tevra-admin-v1';
  var base = window.TEVRA_PRODUCTS || [];
  var langs = ['tr', 'en', 'de', 'ru'];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function load() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { localStorage.setItem(STORE, JSON.stringify(o)); }
  function merged(p, o) {
    var x = o[p.id] || {};
    return { id: p.id, code: p.code, name: Object.assign({}, p.name, x.name || {}), range: x.range || p.range, visible: x.visible !== false };
  }

  var tbody = $('.admin-table tbody');
  var panel = $('.admin-edit');
  var form = $('form', panel);
  var editing = null;

  function render() {
    var o = load();
    tbody.innerHTML = '';
    base.forEach(function (p) {
      var m = merged(p, o);
      var tr = document.createElement('tr');
      tr.innerHTML = '<td class="mono"></td><td></td><td class="mono"></td><td><span class="status"></span></td><td><button type="button" class="link-btn">Düzenle</button></td>';
      tr.children[0].textContent = m.code;
      tr.children[1].textContent = m.name.tr;
      tr.children[2].textContent = m.range;
      var st = tr.querySelector('.status');
      st.textContent = m.visible ? 'Yayında' : 'Gizli';
      st.classList.toggle('off', !m.visible);
      tr.querySelector('button').addEventListener('click', function () { open(p); });
      tbody.appendChild(tr);
    });
    $('[data-count]').textContent = base.length;
  }

  function open(p) {
    editing = p;
    var m = merged(p, load());
    $('[data-code]', panel).textContent = m.code;
    langs.forEach(function (l) { form.elements['name_' + l].value = m.name[l] || ''; });
    form.elements.range.value = m.range;
    form.elements.visible.checked = m.visible;
    $('.saved', panel).hidden = true;
    panel.hidden = false;
    form.elements.name_tr.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;
    var o = load();
    var name = {};
    langs.forEach(function (l) { name[l] = form.elements['name_' + l].value.trim(); });
    o[editing.id] = { name: name, range: form.elements.range.value.trim(), visible: form.elements.visible.checked };
    save(o);
    render();
    $('.saved', panel).hidden = false;
  });
  $('[data-cancel]', panel).addEventListener('click', function () { panel.hidden = true; });
  $('[data-reset]').addEventListener('click', function () { localStorage.removeItem(STORE); panel.hidden = true; render(); });
  render();
})();
