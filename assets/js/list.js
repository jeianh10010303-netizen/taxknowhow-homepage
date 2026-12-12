/*!
 * 목록 검색·필터 (FAQ, 세무노하우 가이드)
 * 대상 요소: [data-list-item] (data-cat, data-text), 입력: #list-search, 필터: #list-filter [data-c]
 */
(function () {
  'use strict';
  var doc = document;
  var items = Array.prototype.slice.call(doc.querySelectorAll('[data-list-item]'));
  if (!items.length) return;
  var input = doc.getElementById('list-search'), filterBox = doc.getElementById('list-filter'), emptyMsg = doc.getElementById('list-empty'), count = doc.getElementById('list-count');
  var cat = 'all';

  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' '); }
  function apply() {
    var q = norm(input ? input.value : '').trim(), n = 0;
    var terms = q ? q.split(' ') : [];
    items.forEach(function (it) {
      var okCat = cat === 'all' || it.getAttribute('data-cat') === cat;
      var text = norm(it.getAttribute('data-text'));
      var okQ = terms.every(function (t) { return text.indexOf(t) > -1; });
      var show = okCat && okQ;
      it.hidden = !show; if (show) n++;
      if (q && show && it.tagName === 'DETAILS' && it.classList.contains('faq-item')) it.open = true;
    });
    if (emptyMsg) emptyMsg.hidden = n > 0;
    if (count) count.textContent = n + '건';
  }
  if (input) input.addEventListener('input', apply);
  if (filterBox) filterBox.addEventListener('click', function (e) {
    var b = e.target.closest('[data-c]'); if (!b) return;
    cat = b.getAttribute('data-c');
    filterBox.querySelectorAll('[data-c]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    apply();
  });
  // 해시로 특정 항목 열기 (예: guide.html#g6)
  function openHash() {
    var h = (location.hash || '').replace('#', '');
    if (!h) return;
    var t = doc.getElementById(h);
    if (!t || !t.hasAttribute('data-list-item')) return;
    if (t.hidden) { if (input) input.value = ''; cat = 'all'; if (filterBox) filterBox.querySelectorAll('[data-c]').forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-c') === 'all' ? 'true' : 'false'); }); apply(); }
    var d = t.tagName === 'DETAILS' ? t : t.querySelector('details');
    if (d) d.open = true;
    t.scrollIntoView();
  }
  window.addEventListener('hashchange', openHash);
  apply();
  openHash();
})();
