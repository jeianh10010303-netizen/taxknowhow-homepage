/*!
 * 계산기 화면 로직 (탭, 입력 읽기, 결과 렌더링). 계산 자체는 calc.js(window.TaxCalc)
 * 입력값은 브라우저 안에서만 계산되며 서버로 전송되지 않습니다.
 */
(function () {
  'use strict';
  var C = window.TaxCalc, T = window.TKH, doc = document;
  if (!C || !T) return;
  var esc = T.esc, won = C.won;

  var BASIS = '<div class="basis-line"><span class="badge">적용 기준: ' + C.BASIS.year + '</span><span>최종 검토일 ' + C.BASIS.reviewed + '</span></div>';
  var DISC = '<p class="disclaimer">' + esc(window.TKH_DATA.NOTICE.B) + '</p>';
  var TOPIC = { vat: 'bookkeeping', wh: 'income', income: 'income', corp: 'corporate', gift: 'inheritance' };

  function rows(arr) {
    return '<table class="kv"><tbody>' + arr.map(function (r) {
      return '<tr' + (r[2] ? ' class="total"' : '') + '><th scope="row">' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  function steps(list) { return '<h4>산출 과정</h4><ol class="steps">' + list.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>'; }
  function actions(key) {
    return '<div class="result-actions no-print"><button type="button" class="btn btn-outline btn-sm" data-print-calc>' +
      '<svg class="icon" aria-hidden="true"><use href="#i-printer"/></svg>결과 인쇄</button>' +
      '<a class="btn btn-primary btn-sm" href="contact.html?topic=' + TOPIC[key] + '">이 내용으로 상담 신청</a></div>';
  }
  function wrap(key, big, label, inner, extra) {
    return '<div class="result-box"><div class="print-only small">출력일 ' + T.today() + ' · 택스노하우(제이앤에이치세무회계)</div>' + BASIS +
      '<div class="big-label">' + esc(label) + '</div><div class="big-number">' + esc(big) + '</div>' + inner + (extra || '') + actions(key) + DISC + '</div>';
  }
  function empty(msg) { return '<div class="result-box empty">' + esc(msg || '금액을 입력하면 결과가 여기에 표시됩니다.') + '</div>'; }
  function out(key, html) { doc.getElementById('res-' + key).innerHTML = html; }
  function val(f, name) { var el = f.elements[name]; if (!el) return ''; if (el.length && el[0] && el[0].type === 'radio') { return (f.querySelector('input[name="' + name + '"]:checked') || {}).value || ''; } return el.type === 'checkbox' ? el.checked : el.value; }

  function bracketTable(table, idx, fmt) {
    var prev = 0;
    var body = table.map(function (r, i) {
      var range = (i === 0 ? '' : fmt(prev) + ' 초과 ') + (r.upTo === Infinity ? '' : fmt(r.upTo) + ' 이하');
      prev = r.upTo;
      return '<tr' + (i === idx ? ' class="is-current"' : '') + '><td>' + esc(range.trim()) + '</td><td>' + Math.round(r.rate * 1000) / 10 + '%</td><td>' + (r.ded ? fmt(r.ded) : '-') + '</td></tr>';
    }).join('');
    return '<h4>세율표 (현재 적용 구간 강조)</h4><div class="table-wrap"><table class="table" style="min-width:0"><thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th></tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  var calc = {
    vat: function (f) {
      var amount = T.num(val(f, 'amount'));
      if (!amount) return out('vat', empty());
      var mode = val(f, 'mode') || 'supply';
      var r = C.vat({ mode: mode, amount: amount });
      out('vat', wrap('vat', won(r.vat), '부가가치세(세액)',
        rows([['공급가액', won(r.supply)], ['부가가치세(10%)', won(r.vat)], ['합계금액', won(r.total), true]]) + steps(r.steps),
        '<p class="small muted">실제 세금계산서는 품목별로 원 단위를 처리하므로 1원 정도 차이가 날 수 있습니다. 면세 품목이나 영세율은 반영되지 않았습니다.</p>'));
    },
    wh: function (f) {
      var kind = val(f, 'kind') || 'biz';
      var period = val(f, 'period') || '2026';
      var biz = kind === 'biz';
      f.querySelectorAll('[data-biz]').forEach(function (n) { n.hidden = !biz; });
      var keepWrap = f.querySelector('[data-keep3]'); if (keepWrap) keepWrap.hidden = !(biz && period === '2027');
      var amount = T.num(val(f, 'amount'));
      if (!amount) return out('wh', empty());
      if (biz) {
        var r = C.withholdingBusiness({ amount: amount, period: period, keep3: val(f, 'keep3') });
        var extra = r.pendingLaw
          ? '<div class="notice warn mt-2"><svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><p><strong>국회 통과 기준, 시행령 확정 전</strong> 2027년 1월 1일 이후 지급분 2%(지방소득세 포함 2.2%)는 2026년 12월 2일 국회를 통과했으나 아직 공포 전입니다(출처: 한국세무사회 논평 2026.12.3). 보험모집·방문판매·음료품배달 등 일부 업종은 3%가 유지되므로 해당 여부를 확인하세요.</p></div>'
          : '<p class="small muted">보험모집·방문판매·음료품배달 등 일부 업종은 별도 세율이 적용될 수 있습니다. 지급 대상과 소득 구분은 상담이 필요합니다.</p>';
        out('wh', wrap('wh', won(r.total), '원천징수 합계 (소득세 + 지방소득세)',
          rows([['지급액', won(r.amount)], ['소득세(' + Math.round(r.rate * 100) + '%)', won(r.incomeTax)], ['지방소득세(소득세의 10%)', won(r.localTax)], ['원천징수 합계', won(r.total), true], ['실지급액', won(r.net)]]) + steps(r.steps), extra));
      } else {
        var o = C.withholdingOther({ amount: amount });
        var ex = '<p class="small muted">일시적 강연료·원고료 등 필요경비 60%를 의제하는 기타소득을 가정한 계산입니다. 소득 종류에 따라 필요경비 인정 방식이 다르므로 상담이 필요합니다.</p>';
        out('wh', wrap('wh', won(o.total), o.exempt ? '원천징수 없음 (과세최저한)' : '원천징수 합계 (소득세 + 지방소득세)',
          rows([['지급액', won(o.amount)], ['기타소득금액(지급액의 40%)', won(o.otherIncome)], ['소득세', won(o.incomeTax)], ['지방소득세', won(o.localTax)], ['원천징수 합계', won(o.total), true], ['실지급액', won(o.net)]]) + steps(o.steps), ex));
      }
    },
    income: function (f) {
      var base = T.num(val(f, 'base'));
      if (!base) return out('income', empty('과세표준을 입력하면 산출세액이 표시됩니다.'));
      var r = C.incomeTax({ base: base });
      out('income', wrap('income', won(r.tax), '종합소득 산출세액',
        rows([['과세표준', won(r.base)], ['적용 세율', Math.round(r.rate * 100) + '%'], ['누진공제', won(r.deduction)], ['산출세액', won(r.tax)], ['지방소득세(10%)', won(r.localTax)], ['합계', won(r.total), true]]) + steps(r.steps) + bracketTable(C.TABLES.income, r.bracket - 1, won),
        '<p class="small muted">소득공제·세액공제·감면, 가산세, 기납부세액은 반영하지 않았습니다. 과세표준 산정(소득금액 − 소득공제)은 상담이 필요합니다.</p>'));
    },
    corp: function (f) {
      var base = T.num(val(f, 'base'));
      if (!base) return out('corp', empty('과세표준을 입력하면 산출세액이 표시됩니다.'));
      var small = !!val(f, 'small');
      var r = C.corpTax({ base: base, small: small });
      out('corp', wrap('corp', won(r.tax), '법인세 산출세액',
        rows([['과세표준', won(r.base)], ['적용 세율', Math.round(r.rate * 1000) / 10 + '%'], ['누진공제', won(r.deduction)], ['산출세액', won(r.tax)], ['법인지방소득세(10% 상당)', won(r.localTax)], ['합계', won(r.total), true]]) + steps(r.steps) + bracketTable(small ? C.TABLES.corpSmall : C.TABLES.corp, r.bracket - 1, won),
        '<p class="small muted">2026년 1월 1일 이후 개시 사업연도 기준입니다. 사업연도가 1년 미만인 경우의 환산, 최저한세, 공제·감면, 가산세는 반영하지 않았습니다.</p>'));
    },
    gift: function (f) {
      var amount = T.num(val(f, 'amount'));
      var rel = val(f, 'relation');
      var asc = rel === 'asc_adult' || rel === 'asc_minor';
      f.querySelectorAll('[data-asc]').forEach(function (n) { n.hidden = !asc; });
      // 세대생략 할증: 직계존속 관계일 때만 선택 가능 (그 외 관계에서는 비활성화·해제)
      var cb = f.elements.generationSkip;
      if (cb) { cb.disabled = !asc; if (!asc) cb.checked = false; var cw = cb.closest('[data-skipwrap]'); if (cw) cw.style.opacity = asc ? '' : '.55'; }
      var skip = asc && !!val(f, 'generationSkip');
      if (!amount) return out('gift', empty('증여재산가액을 입력하면 결과가 표시됩니다.'));
      var r = C.giftTax({ amount: amount, relation: rel, priorUsed: T.num(val(f, 'priorUsed')), marriageBirth: T.num(val(f, 'marriageBirth')), generationSkip: skip });
      var list = [['증여재산가액', won(r.amount)], ['증여재산공제(같은 공제 그룹 잔여 한도)', '− ' + won(r.relationDeduction)]];
      if (asc) list.push(['혼인·출산 증여공제', '− ' + won(r.marriageDeduction)]);
      list.push(['과세표준', won(r.base)]);
      if (!r.noTax) { list.push(['산출세액', won(r.tax)]); if (r.skipApplied) list.push(['세대생략 할증(' + Math.round(r.surchargeRate * 100) + '%)', '+ ' + won(r.surcharge)]); list.push(['신고세액공제(3%)', '− ' + won(r.credit)]); }
      list.push(['납부할 세액(추정, 10원 미만 절사)', won(r.pay), true]);
      var skipNote = r.skipApplied ? '<p class="small muted">세대생략 할증은 ' + Math.round(r.surchargeRate * 100) + '%가 자동 적용되었습니다(수증자가 미성년이고 증여재산가액이 20억원을 초과하면 40%). 증여자의 자녀(수증자의 부모)가 사망하여 그 손자녀가 받는 경우 등은 할증 예외에 해당할 수 있어 상담이 필요합니다.</p>' : '';
      out('gift', wrap('gift', won(r.pay), '증여세 납부세액 (추정)', rows(list) + steps(r.steps) + bracketTable(C.TABLES.gift, r.noTax ? -1 : bracketIdx(r.base), won) + skipNote,
        '<div class="notice warn mt-2"><svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><p>수증자가 거주자인 경우 기준의 간이 계산입니다. 증여일 전 10년 이내 동일인(증여자가 직계존속이면 그 배우자 포함)으로부터 받은 증여재산 합계가 1천만원 이상이면 합산하지만, 이 계산에는 <strong>합산이 반영되지 않습니다.</strong> 기납부세액공제, 재산평가(시가·보충적 평가), 부담부증여도 반영되지 않았으며, 신고세액공제 3%는 법정 신고기한 내 신고를 전제로 합니다. 실제 신고 전에는 상담이 필요합니다. 신고기한은 증여일이 속하는 달의 말일부터 3개월입니다.</p></div>'));
    }
  };
  function bracketIdx(base) { var t = C.TABLES.gift; for (var i = 0; i < t.length; i++) { if (base <= t[i].upTo) return i; } return t.length - 1; }

  /* ---------- 폼 바인딩 ---------- */
  var KEYS = ['vat', 'wh', 'income', 'corp', 'gift'];
  KEYS.forEach(function (k) {
    var f = doc.getElementById('f-' + k);
    if (!f) return;
    f.addEventListener('input', function () { calc[k](f); });
    f.addEventListener('change', function () { calc[k](f); });
    f.addEventListener('submit', function (e) { e.preventDefault(); calc[k](f); });
    f.addEventListener('reset', function () { setTimeout(function () { T.initMoney(f); f.querySelectorAll('.krw-read').forEach(function (n) { n.textContent = ''; }); calc[k](f); }, 0); });
    calc[k](f);
  });

  /* ---------- 탭 ---------- */
  var tabs = Array.prototype.slice.call(doc.querySelectorAll('[role="tab"]'));
  function select(id, focus) {
    if (KEYS.indexOf(id) < 0) id = 'vat';
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    KEYS.forEach(function (k) { var p = doc.getElementById('panel-' + k); if (p) p.hidden = (k !== id); });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { var id = t.getAttribute('data-tab'); select(id); history.replaceState(null, '', '#' + id); });
    t.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); var id = tabs[n].getAttribute('data-tab'); select(id, true); history.replaceState(null, '', '#' + id); }
    });
  });
  select((location.hash || '').replace('#', '') || 'vat');
  window.addEventListener('hashchange', function () { select((location.hash || '').replace('#', '') || 'vat'); });
  doc.querySelectorAll('[data-goto-tab]').forEach(function (a) { a.addEventListener('click', function () { select(a.getAttribute('data-goto-tab')); }); });

  /* ---------- 인쇄 ---------- */
  doc.addEventListener('click', function (e) {
    if (e.target.closest('[data-print-calc]')) { doc.body.classList.add('print-calc'); window.print(); }
  });
  window.addEventListener('afterprint', function () { doc.body.classList.remove('print-calc'); });
})();
