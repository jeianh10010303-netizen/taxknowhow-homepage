/*!
 * 세무일정 달력: 월 이동, 대상 필터, 일정 목록, .ics 다운로드, 월별 인쇄
 * 데이터는 data.js(TKH_DATA.SCHEDULE) 한 곳에서 관리합니다.
 */
(function () {
  'use strict';
  var T = window.TKH, D = window.TKH_DATA, doc = document;
  if (!T || !D) return;
  var esc = T.esc;
  var FROM = D.SCHEDULE_RANGE.from, TO = D.SCHEDULE_RANGE.to;
  var FILTERS = { all: null, personal: 'personal', corp: 'corp', wh: 'wh', prop: 'prop' };

  var today = T.today();
  var cur = today.slice(0, 7);
  if (cur < FROM) cur = FROM; if (cur > TO) cur = TO;
  var filter = 'all', selDate = null;

  var grid = doc.getElementById('cal-grid'), title = doc.getElementById('cal-title'), list = doc.getElementById('ev-list'), listTitle = doc.getElementById('list-title');
  var prev = doc.getElementById('cal-prev'), next = doc.getElementById('cal-next'), todayBtn = doc.getElementById('cal-today');

  function monthEvents(ym) {
    return D.SCHEDULE.filter(function (e) { return e.date.slice(0, 7) === ym && (filter === 'all' || e.cat === filter || e.cat === 'all'); });
  }
  function shift(ym, d) { var p = ym.split('-'); var dt = new Date(+p[0], +p[1] - 1 + d, 1); return dt.getFullYear() + '-' + T.pad(dt.getMonth() + 1); }

  function renderGrid() {
    var p = cur.split('-'), y = +p[0], m = +p[1];
    title.textContent = y + '년 ' + m + '월';
    var first = new Date(y, m - 1, 1), startDow = first.getDay(), days = new Date(y, m, 0).getDate();
    var evs = monthEvents(cur), byDate = {};
    evs.forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
    var html = T.dow.map(function (d) { return '<div class="cal-dow">' + d + '</div>'; }).join('');
    var prevDays = new Date(y, m - 1, 0).getDate();
    for (var i = 0; i < startDow; i++) html += '<div class="cal-cell out" aria-hidden="true"><span class="cal-num">' + (prevDays - startDow + 1 + i) + '</span></div>';
    for (var d = 1; d <= days; d++) {
      var ds = cur + '-' + T.pad(d), es = byDate[ds] || [];
      var cls = 'cal-cell' + (ds === today ? ' today' : '') + (es.length ? ' has-ev' : '') + (ds === selDate ? ' sel' : '');
      var inner = '<span class="cal-num">' + d + '</span>';
      if (es.length) {
        inner += '<span class="cal-dots" aria-hidden="true">' + es.map(function (e) { return '<i class="dot ' + e.cat + '"></i>'; }).join('') + '</span>';
        inner += es.slice(0, 2).map(function (e) { return '<span class="cal-ev-mini ' + e.cat + '" aria-hidden="true">' + esc(e.title) + '</span>'; }).join('');
        if (es.length > 2) inner += '<span class="cal-ev-mini" aria-hidden="true">+' + (es.length - 2) + '건</span>';
      }
      var label = m + '월 ' + d + '일' + (es.length ? ', 일정 ' + es.length + '건' : '') + (ds === today ? ', 오늘' : '');
      html += es.length
        ? '<button type="button" class="' + cls + '" data-date="' + ds + '" aria-label="' + label + '">' + inner + '</button>'
        : '<div class="' + cls + '" aria-label="' + label + '" role="group">' + inner + '</div>';
    }
    var total = startDow + days, tail = (7 - (total % 7)) % 7;
    for (var k = 1; k <= tail; k++) html += '<div class="cal-cell out" aria-hidden="true"><span class="cal-num">' + k + '</span></div>';
    grid.innerHTML = html;
    prev.disabled = cur <= FROM; next.disabled = cur >= TO;
    todayBtn.disabled = today.slice(0, 7) < FROM || today.slice(0, 7) > TO;
  }

  function renderList() {
    var p = cur.split('-');
    listTitle.textContent = (+p[0]) + '년 ' + (+p[1]) + '월 세무일정';
    var evs = monthEvents(cur);
    if (!evs.length) { list.innerHTML = '<li class="empty-msg">이 달에는 선택한 구분의 일정이 없습니다.</li>'; return; }
    list.innerHTML = evs.map(function (e) {
      var d = T.dday(e.date), dt = T.parseYmd(e.date), cat = D.CATEGORIES[e.cat];
      var ddayCls = d.n < 0 ? ' past' : (d.n <= 7 ? ' soon' : '');
      return '<li class="ev ' + e.cat + (d.n < 0 ? ' is-past' : '') + (e.date === selDate ? ' is-sel' : '') + '" id="' + e.id + '" data-date="' + e.date + '">' +
        '<div class="ev-date"><b>' + dt.getDate() + '</b><span>' + T.dow[dt.getDay()] + '요일</span></div>' +
        '<div><h3><span class="tag ' + e.cat + '">' + cat.short + '</span>' + esc(e.title) + '</h3><p class="tip">' + esc(e.tip) + (e.src ? ' <a href="' + esc(e.src) + '" target="_blank" rel="noopener noreferrer">출처: 국세청 간이지급명세서(근로소득) 안내</a>' : '') + '</p>' +
        '<button type="button" class="btn btn-outline btn-sm no-print mt-2" data-ics="' + e.id + '"><svg class="icon" aria-hidden="true"><use href="#i-download"/></svg>캘린더에 담기(.ics)</button></div>' +
        '<span class="dday' + ddayCls + '">' + d.label + '</span></li>';
    }).join('');
  }

  function render() { renderGrid(); renderList(); }

  prev.addEventListener('click', function () { if (cur > FROM) { cur = shift(cur, -1); selDate = null; render(); } });
  next.addEventListener('click', function () { if (cur < TO) { cur = shift(cur, 1); selDate = null; render(); } });
  todayBtn.addEventListener('click', function () { cur = today.slice(0, 7); selDate = today; render(); });
  doc.getElementById('cal-filter').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]'); if (!b) return;
    filter = b.getAttribute('data-f');
    this.querySelectorAll('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    render();
  });
  grid.addEventListener('click', function (e) {
    var c = e.target.closest('[data-date]'); if (!c) return;
    selDate = c.getAttribute('data-date'); render();
    var first = list.querySelector('[data-date="' + selDate + '"]');
    if (first) { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });

  /* ---------- .ics ---------- */
  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function ymdCompact(s) { return s.replace(/-/g, ''); }
  function nextDay(s) { var d = T.parseYmd(s); d.setDate(d.getDate() + 1); return T.ymd(d); }
  function stamp() { var n = new Date(); return n.getUTCFullYear() + T.pad(n.getUTCMonth() + 1) + T.pad(n.getUTCDate()) + 'T' + T.pad(n.getUTCHours()) + T.pad(n.getUTCMinutes()) + T.pad(n.getUTCSeconds()) + 'Z'; }
  function makeIcs(e) {
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TaxKnowHow//Tax Calendar//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:' + e.id + '-' + ymdCompact(e.date) + '@taxknowhow.co.kr', 'DTSTAMP:' + stamp(),
      'DTSTART;VALUE=DATE:' + ymdCompact(e.date), 'DTEND;VALUE=DATE:' + ymdCompact(nextDay(e.date)),
      'SUMMARY:' + icsEscape('[세무] ' + e.title),
      'DESCRIPTION:' + icsEscape(e.tip + '\n일반적인 신고·납부기한 기준이며 실제 기한은 국세청 안내로 확인하세요. 택스노하우 https://www.taxknowhow.co.kr/calendar.html'),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape('3일 후 ' + e.title), 'TRIGGER:-P3D', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'];
    return lines.join('\r\n') + '\r\n';
  }
  list.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ics]'); if (!b) return;
    var e = D.SCHEDULE.filter(function (x) { return x.id === b.getAttribute('data-ics'); })[0]; if (!e) return;
    var blob = new Blob([makeIcs(e)], { type: 'text/calendar;charset=utf-8' });
    var a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'taxknowhow-' + e.date + '.ics';
    doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    T.toast('일정 파일을 내려받았습니다');
  });

  /* ---------- 인쇄 ---------- */
  doc.getElementById('cal-print').addEventListener('click', function () { doc.body.classList.add('print-cal'); window.print(); });
  window.addEventListener('afterprint', function () { doc.body.classList.remove('print-cal'); });

  render();
})();
