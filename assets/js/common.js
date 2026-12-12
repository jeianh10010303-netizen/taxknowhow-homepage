/*!
 * 택스노하우 공통 스크립트
 * - 헤더 메뉴(모바일), 다크모드, 글자 크기, 모바일 하단 바 보조
 * - 공통 유틸: window.TKH (금액 입력 쉼표, 원 단위 읽기, 복사, 토스트, 날짜)
 * - 메인 '다가오는 세무일정' (data.js 가 있을 때)
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 환경 */ } }
  };

  /* ---------- 유틸 ---------- */
  var TKH = window.TKH = {};
  TKH.num = function (v) { var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; };
  TKH.comma = function (n) { return Math.round(n).toLocaleString('ko-KR'); };
  TKH.won = function (n) { return TKH.comma(n) + '원'; };
  TKH.krw = function (n) {
    n = Math.round(n);
    if (!n) return '';
    var eok = Math.floor(n / 100000000), man = Math.floor((n % 100000000) / 10000), rest = n % 10000, parts = [];
    if (eok) parts.push(TKH.comma(eok) + '억');
    if (man) parts.push(TKH.comma(man) + '만');
    if (rest) parts.push(TKH.comma(rest));
    return parts.join(' ') + '원';
  };
  TKH.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  TKH.ymd = function (d) { return d.getFullYear() + '-' + TKH.pad(d.getMonth() + 1) + '-' + TKH.pad(d.getDate()); };
  TKH.today = function () { return TKH.ymd(new Date()); };
  TKH.parseYmd = function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  TKH.diffDays = function (a, b) { // b - a (일)
    var A = TKH.parseYmd(a), B = TKH.parseYmd(b);
    return Math.round((Date.UTC(B.getFullYear(), B.getMonth(), B.getDate()) - Date.UTC(A.getFullYear(), A.getMonth(), A.getDate())) / 86400000);
  };
  TKH.dday = function (dateStr) {
    var d = TKH.diffDays(TKH.today(), dateStr);
    return { n: d, label: d === 0 ? 'D-day' : (d > 0 ? 'D-' + d : 'D+' + Math.abs(d)) };
  };
  TKH.dow = ['일', '월', '화', '수', '목', '금', '토'];
  TKH.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var toastEl, toastTimer;
  TKH.toast = function (msg) {
    if (!toastEl) {
      toastEl = doc.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
      doc.body.appendChild(toastEl);
    }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  };
  TKH.copy = function (text) {
    function fallback() {
      var ta = doc.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      doc.body.appendChild(ta); ta.select();
      var ok = false; try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
      doc.body.removeChild(ta); return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  };

  /* 금액 입력: 자동 쉼표 + 원 단위 읽기 */
  TKH.bindMoney = function (input) {
    var read = input.parentNode.parentNode.querySelector('.krw-read') || (input.closest('.field') && input.closest('.field').querySelector('.krw-read'));
    function render() { if (read) read.textContent = TKH.krw(TKH.num(input.value)); }
    input.addEventListener('input', function () {
      var pos = input.selectionStart, before = input.value, digitsBefore = before.slice(0, pos).replace(/\D/g, '').length;
      var digits = before.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
      var out = digits ? Number(digits).toLocaleString('ko-KR') : '';
      input.value = out;
      var count = 0, np = 0;
      for (; np < out.length && count < digitsBefore; np++) { if (/\d/.test(out[np])) count++; }
      try { input.setSelectionRange(np, np); } catch (e) { /* type 미지원 */ }
      render();
    });
    input.addEventListener('change', render);
    render();
  };
  TKH.initMoney = function (scope) {
    (scope || doc).querySelectorAll('input[data-money]').forEach(function (i) { if (!i.dataset.bound) { i.dataset.bound = '1'; TKH.bindMoney(i); } });
  };

  /* ---------- 다크모드 ---------- */
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function syncThemeBtn() {
    var dark = currentTheme() === 'dark';
    doc.querySelectorAll('[data-action="theme"]').forEach(function (b) {
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
      b.setAttribute('aria-label', dark ? '라이트 모드로 전환' : '다크 모드로 전환');
      b.setAttribute('title', dark ? '라이트 모드' : '다크 모드');
    });
  }
  /* ---------- 글자 크기 ---------- */
  var FS = ['', 'lg', 'xl'], FS_LABEL = ['보통', '크게', '아주 크게'];
  function fsIndex() { var v = root.getAttribute('data-fs') || ''; var i = FS.indexOf(v); return i < 0 ? 0 : i; }
  function syncFsBtn() {
    var i = fsIndex();
    doc.querySelectorAll('[data-action="fontsize"]').forEach(function (b) {
      b.setAttribute('aria-label', '글자 크기 변경 (현재: ' + FS_LABEL[i] + ')');
      b.setAttribute('title', '글자 크기: ' + FS_LABEL[i]);
      var s = b.querySelector('.fs-label'); if (s) s.textContent = i === 0 ? '가' : (i === 1 ? '가+' : '가++');
    });
  }

  doc.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (t) {
      var a = t.getAttribute('data-action');
      if (a === 'theme') {
        var next = currentTheme() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next); store.set('tkh-theme', next); syncThemeBtn();
      } else if (a === 'fontsize') {
        var n = (fsIndex() + 1) % FS.length;
        if (FS[n]) root.setAttribute('data-fs', FS[n]); else root.removeAttribute('data-fs');
        store.set('tkh-fs', FS[n]); syncFsBtn(); TKH.toast('글자 크기: ' + FS_LABEL[n]);
      } else if (a === 'nav') {
        toggleNav();
      } else if (a === 'print') {
        window.print();
      }
    }
    var c = e.target.closest('[data-copy]');
    if (c) {
      TKH.copy(c.getAttribute('data-copy')).then(function (ok) { TKH.toast(ok ? '복사했습니다' : '복사하지 못했습니다. 직접 선택해 복사해 주세요'); });
    }
    var ct = e.target.closest('[data-copy-target]');
    if (ct) {
      var el = doc.getElementById(ct.getAttribute('data-copy-target'));
      if (el) TKH.copy(el.value || el.textContent).then(function (ok) { TKH.toast(ok ? '복사했습니다' : '복사하지 못했습니다. 직접 선택해 복사해 주세요'); });
    }
  });

  /* ---------- 모바일 메뉴 ---------- */
  var nav = doc.getElementById('main-nav'), navBtn = doc.querySelector('.nav-toggle');
  function toggleNav(force) {
    if (!nav || !navBtn) return;
    var open = typeof force === 'boolean' ? force : !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    navBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav && nav.classList.contains('open')) { toggleNav(false); navBtn.focus(); } });
  if (nav) nav.addEventListener('click', function (e) { if (e.target.closest('a')) toggleNav(false); });
  window.addEventListener('resize', function () { if (window.innerWidth >= 1100) toggleNav(false); });

  /* ---------- 메인: 다가오는 세무일정 ---------- */
  function renderUpcoming() {
    var box = doc.getElementById('upcoming');
    if (!box || !window.TKH_DATA) return;
    var today = TKH.today();
    var list = window.TKH_DATA.SCHEDULE.filter(function (e) { return e.date >= today; });
    // 같은 날짜가 여러 건이어도 3건까지
    list = list.slice(0, 3);
    if (!list.length) { box.innerHTML = '<li class="up-item"><div><b>등록된 일정이 모두 지났습니다</b><span class="d">세무일정 페이지에서 최신 안내를 확인해 주세요.</span></div></li>'; return; }
    box.innerHTML = list.map(function (e) {
      var d = TKH.dday(e.date), p = TKH.parseYmd(e.date), cat = window.TKH_DATA.CATEGORIES[e.cat];
      return '<li class="up-item"><span class="dday' + (d.n <= 7 ? ' soon' : '') + '">' + d.label + '</span><div><b>' + TKH.esc(e.title) + '</b><span class="d">' +
        p.getFullYear() + '.' + (p.getMonth() + 1) + '.' + p.getDate() + ' (' + TKH.dow[p.getDay()] + ') · ' + cat.label + '</span></div></li>';
    }).join('');
  }

  function init() {
    syncThemeBtn(); syncFsBtn(); TKH.initMoney(); renderUpcoming();
    doc.querySelectorAll('[data-year]').forEach(function (n) { n.textContent = new Date().getFullYear(); });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
