/*!
 * 택스노하우 계산 로직 (순수 함수, DOM 의존 없음)
 * 브라우저: window.TaxCalc / Node: module.exports
 * 적용 기준: 2026년 귀속 / 최종 검토일 2026-12-12
 * 근거: 국세청 세율표, 한국세무사회 논평(2026.12.3), 지시서 검증 항목
 * 주의: 모의계산이며 신고용 자료가 아닙니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  if (typeof window !== 'undefined') { window.TaxCalc = api; }
})(this, function () {
  'use strict';

  var BASIS = { year: '2026년 귀속', reviewed: '2026-12-12' };

  function toNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function floor10(n) { return Math.floor(n / 10) * 10; }
  function won(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }

  /* ---------- 1) 부가가치세 ---------- */
  function vat(opt) {
    var mode = opt.mode === 'total' ? 'total' : 'supply';
    var amount = Math.max(0, Math.round(toNum(opt.amount)));
    var supply, tax, total, steps = [];
    if (mode === 'supply') {
      supply = amount;
      tax = Math.round(supply * 0.1);
      total = supply + tax;
      steps.push('공급가액 ' + won(supply));
      steps.push('부가가치세 = 공급가액 × 10% = ' + won(tax) + ' (원 미만 반올림)');
      steps.push('합계금액 = 공급가액 + 부가가치세 = ' + won(total));
    } else {
      total = amount;
      supply = Math.round(total / 1.1);
      tax = total - supply;
      steps.push('합계금액 ' + won(total));
      steps.push('공급가액 = 합계금액 ÷ 1.1 = ' + won(supply) + ' (원 미만 반올림)');
      steps.push('부가가치세 = 합계금액 − 공급가액 = ' + won(tax));
    }
    return { mode: mode, supply: supply, vat: tax, total: total, steps: steps };
  }

  /* ---------- 2) 원천징수 ---------- */
  // 인적용역 사업소득: 2026년 지급분 3%(+0.3%), 2027.1.1 이후 지급분 2%(+0.2%), 일부 업종은 3% 유지
  function withholdingBusiness(opt) {
    var amount = Math.max(0, Math.round(toNum(opt.amount)));
    var period = opt.period === '2027' ? '2027' : '2026';
    var keep3 = !!opt.keep3;
    var rate = (period === '2027' && !keep3) ? 0.02 : 0.03;
    var incomeTax = floor10(amount * rate);
    var localTax = floor10(incomeTax * 0.1);
    var total = incomeTax + localTax;
    var pct = (rate * 100).toFixed(0);
    var steps = [
      '지급액 ' + won(amount),
      '소득세 = 지급액 × ' + pct + '% = ' + won(incomeTax) + ' (10원 미만 절사)',
      '지방소득세 = 소득세 × 10% = ' + won(localTax) + ' (10원 미만 절사)',
      '원천징수 합계 = ' + won(total) + ' (실지급액 ' + won(amount - total) + ')'
    ];
    return {
      amount: amount, period: period, keep3: keep3, rate: rate,
      effectiveRate: (rate * 1.1 * 100),
      incomeTax: incomeTax, localTax: localTax, total: total, net: amount - total,
      pendingLaw: period === '2027' && !keep3,
      steps: steps
    };
  }

  // 기타소득(필요경비 60% 의제 가정): 소득세 = 지급액 × 40% × 20%
  function withholdingOther(opt) {
    var amount = Math.max(0, Math.round(toNum(opt.amount)));
    // 기타소득금액 = 지급액 × 40% (소수점 유지: 지급액 × 4 / 10). 먼저 절사하지 않고 5만원 이하 여부를 판단한다.
    // 지급액 125,000원 이하이면 기타소득금액 50,000원 이하 → 과세최저한(원천징수 없음)
    var income = Math.floor(amount * 4 / 10);
    var steps = ['지급액 ' + won(amount), '기타소득금액 = 지급액 × 40% (필요경비 60% 의제 가정) = ' + (amount * 4 / 10).toLocaleString('ko-KR') + '원'];
    if (amount * 4 <= 500000) {
      steps.push('기타소득금액이 5만원 이하(지급액 125,000원 이하)이므로 과세최저한에 해당하여 원천징수하지 않습니다.');
      return { amount: amount, otherIncome: income, exempt: true, incomeTax: 0, localTax: 0, total: 0, net: amount, steps: steps };
    }
    var incomeTax = floor10(Math.floor(amount * 8 / 100));
    var localTax = floor10(incomeTax * 0.1);
    var total = incomeTax + localTax;
    steps.push('소득세 = 지급액 × 40% × 20% = ' + won(incomeTax) + ' (원 미만 및 10원 미만 절사)');
    steps.push('지방소득세 = 소득세 × 10% = ' + won(localTax) + ' (10원 미만 절사)');
    steps.push('원천징수 합계 = ' + won(total) + ' (실지급액 ' + won(amount - total) + ')');
    return { amount: amount, otherIncome: income, exempt: false, incomeTax: incomeTax, localTax: localTax, total: total, net: amount - total, steps: steps };
  }

  /* ---------- 공통: 누진 구간 ---------- */
  function bracketTax(base, table) {
    for (var i = 0; i < table.length; i++) {
      if (base <= table[i].upTo) return { idx: i, row: table[i] };
    }
    return { idx: table.length - 1, row: table[table.length - 1] };
  }

  /* ---------- 3) 종합소득세 (2026년 귀속 기본세율) ---------- */
  var INCOME_TABLE = [
    { upTo: 14000000, rate: 0.06, ded: 0 },
    { upTo: 50000000, rate: 0.15, ded: 1260000 },
    { upTo: 88000000, rate: 0.24, ded: 5760000 },
    { upTo: 150000000, rate: 0.35, ded: 15440000 },
    { upTo: 300000000, rate: 0.38, ded: 19940000 },
    { upTo: 500000000, rate: 0.40, ded: 25940000 },
    { upTo: 1000000000, rate: 0.42, ded: 35940000 },
    { upTo: Infinity, rate: 0.45, ded: 45940000 }
  ];
  function incomeTax(opt) {
    var base = Math.max(0, Math.round(toNum(opt.base)));
    var b = bracketTax(base, INCOME_TABLE);
    var r = b.row;
    var tax = Math.max(0, Math.floor(base * r.rate - r.ded));
    var local = Math.floor(tax * 0.1);
    var steps = [
      '과세표준 ' + won(base) + ' → 적용 구간 ' + (b.idx + 1) + ' (세율 ' + Math.round(r.rate * 100) + '%)',
      '산출세액 = ' + won(base) + ' × ' + Math.round(r.rate * 100) + '% − 누진공제 ' + won(r.ded) + ' = ' + won(tax),
      '지방소득세 = 산출세액 × 10% = ' + won(local),
      '합계(소득세 + 지방소득세) = ' + won(tax + local)
    ];
    return { base: base, bracket: b.idx + 1, rate: r.rate, deduction: r.ded, tax: tax, localTax: local, total: tax + local, steps: steps };
  }

  /* ---------- 4) 법인세 (2026.1.1 이후 개시 사업연도) ---------- */
  var CORP_TABLE = [
    { upTo: 200000000, rate: 0.10, ded: 0 },
    { upTo: 20000000000, rate: 0.20, ded: 20000000 },
    { upTo: 300000000000, rate: 0.22, ded: 420000000 },
    { upTo: Infinity, rate: 0.25, ded: 9420000000 }
  ];
  // 성실신고확인대상 소규모법인(부동산임대업 위주 등)
  var CORP_TABLE_SMALL = [
    { upTo: 20000000000, rate: 0.20, ded: 0 },
    { upTo: 300000000000, rate: 0.22, ded: 400000000 },
    { upTo: Infinity, rate: 0.25, ded: 9400000000 }
  ];
  function corpTax(opt) {
    var base = Math.max(0, Math.round(toNum(opt.base)));
    var small = !!opt.small;
    var table = small ? CORP_TABLE_SMALL : CORP_TABLE;
    var b = bracketTax(base, table);
    var r = b.row;
    var tax = Math.max(0, Math.floor(base * r.rate - r.ded));
    var local = Math.floor(tax * 0.1);
    var steps = [
      '과세표준 ' + won(base) + ' → 적용 구간 ' + (b.idx + 1) + ' (세율 ' + (r.rate * 100) + '%)' + (small ? ' [성실신고확인대상 소규모법인 세율표]' : ''),
      '산출세액 = ' + won(base) + ' × ' + (r.rate * 100) + '% − 누진공제 ' + won(r.ded) + ' = ' + won(tax),
      '법인지방소득세 = 산출세액 × 10% 상당 = ' + won(local),
      '합계(법인세 + 법인지방소득세) = ' + won(tax + local)
    ];
    return { base: base, small: small, bracket: b.idx + 1, rate: r.rate, deduction: r.ded, tax: tax, localTax: local, total: tax + local, steps: steps };
  }

  /* ---------- 5) 증여세 (간이) ---------- */
  var GIFT_RELATIONS = {
    // 공제 그룹(상증법 제53조): 배우자 / 직계존속(수증자의 직계존속과 혼인 중인 배우자 포함) / 직계비속(수증자와 혼인 중인 배우자의 직계비속 포함) / 기타친족 — 각각 별도 한도
    spouse:    { label: '배우자', limit: 600000000, group: 'spouse' },
    asc_adult: { label: '직계존속(부모·조부모 등)으로부터 성년 수증자', limit: 50000000, group: 'ascendant' },
    asc_minor: { label: '직계존속(부모·조부모 등)으로부터 미성년 수증자', limit: 20000000, group: 'ascendant' },
    desc:      { label: '직계비속(자녀 등)으로부터 증여받는 경우', limit: 50000000, group: 'descendant' },
    relatives: { label: '기타 친족 (4촌 이내 혈족, 3촌 이내 인척)', limit: 10000000, group: 'relatives' },
    other:     { label: '그 외 (공제 없음)', limit: 0, group: 'other' }
  };
  var GIFT_TABLE = [
    { upTo: 100000000, rate: 0.10, ded: 0 },
    { upTo: 500000000, rate: 0.20, ded: 10000000 },
    { upTo: 1000000000, rate: 0.30, ded: 60000000 },
    { upTo: 3000000000, rate: 0.40, ded: 160000000 },
    { upTo: Infinity, rate: 0.50, ded: 460000000 }
  ];
  function giftTax(opt) {
    var amount = Math.max(0, Math.round(toNum(opt.amount)));
    var rel = GIFT_RELATIONS[opt.relation] || GIFT_RELATIONS.other;
    var prior = Math.max(0, Math.round(toNum(opt.priorUsed)));
    var isAscendant = (opt.relation === 'asc_adult' || opt.relation === 'asc_minor');
    var marriage = isAscendant ? Math.min(100000000, Math.max(0, Math.round(toNum(opt.marriageBirth)))) : 0;
    // 세대생략 할증은 직계존속 → 수증자(조부모 등 자녀를 건너뛴 증여)일 때만 적용. 40%는 수증자 미성년 & 증여재산가액 20억 초과 시 자동.
    var skipRequested = !!opt.generationSkip;
    var skip = skipRequested && isAscendant;
    var minorOver20 = opt.relation === 'asc_minor' && amount > 2000000000;

    var relDed = Math.min(Math.max(0, rel.limit - prior), amount);
    var afterRel = amount - relDed;
    var marDed = Math.min(marriage, afterRel);
    var base = Math.max(0, afterRel - marDed);
    var steps = [
      '증여재산가액 ' + won(amount),
      '증여재산공제(관계: ' + rel.label + ') = 한도 ' + won(rel.limit) + ' − 같은 공제 그룹에서 10년 내 이미 공제받은 금액 ' + won(prior) + ' → 이번 공제 ' + won(relDed)
    ];
    if (skipRequested && !isAscendant) steps.push('세대생략 할증은 직계존속으로부터 받는 경우에만 적용하므로 이 관계에서는 반영하지 않았습니다.');
    if (isAscendant) steps.push('혼인·출산 증여재산공제(직계존속 증여, 최대 1억원) = ' + won(marDed));
    steps.push('과세표준 = ' + won(base));

    var tax = 0, surcharge = 0, credit = 0, pay = 0, b = null, small = false;
    if (base < 500000) {
      small = true;
      steps.push('과세표준이 50만원 미만이므로 증여세 산출세액이 없습니다.');
    } else {
      b = bracketTax(base, GIFT_TABLE);
      var r = b.row;
      tax = Math.max(0, Math.floor(base * r.rate - r.ded));
      steps.push('산출세액 = ' + won(base) + ' × ' + Math.round(r.rate * 100) + '% − 누진공제 ' + won(r.ded) + ' = ' + won(tax));
      if (skip) {
        var pct = minorOver20 ? 0.4 : 0.3;
        surcharge = Math.floor(tax * pct);
        steps.push('세대생략 할증 = 산출세액 × ' + Math.round(pct * 100) + '% = ' + won(surcharge));
      }
      credit = Math.floor((tax + surcharge) * 0.03);
      pay = floor10(tax + surcharge - credit); // 국고금 관리법: 10원 미만 절사
      steps.push('신고세액공제 = (산출세액 + 할증세액) × 3% = ' + won(credit) + ' (기한 내 신고 전제)');
      steps.push('납부할 세액(추정) = ' + won(pay) + ' (10원 미만 절사)');
    }
    return {
      amount: amount, relationLabel: rel.label, relationDeduction: relDed, marriageDeduction: marDed,
      base: base, rate: b ? b.row.rate : 0, bracketDeduction: b ? b.row.ded : 0,
      tax: tax, surcharge: surcharge, surchargeRate: skip ? (minorOver20 ? 0.4 : 0.3) : 0, skipApplied: skip, skipIgnored: skipRequested && !isAscendant,
      credit: credit, pay: pay, noTax: small,
      steps: steps
    };
  }

  /* ---------- 자가진단: 기장 의무 ---------- */
  var BOOK_GROUPS = {
    A: { label: '농업·임업·어업·광업·도매·소매업·부동산매매업 등', simple: 300000000, sincere: 1500000000 },
    B: { label: '제조업·숙박·음식점업·전기가스·수도·건설업·운수업·정보통신업·금융보험업 등', simple: 150000000, sincere: 750000000 },
    C: { label: '부동산임대업·전문과학기술서비스·사업시설관리·교육·보건·예술스포츠·협회단체·수리 및 기타 개인서비스업 등', simple: 75000000, sincere: 500000000 }
  };
  var BOOK_EXCEPTION_NOTE = '업종 세부 예외(예: 상품중개업, 비주거용 건물 건설업, 욕탕업 등)는 업종 분류가 달라질 수 있어 상담이 필요합니다.';
  function bookkeeping(opt) {
    var g = BOOK_GROUPS[opt.group] || BOOK_GROUPS.C;
    var prev = Math.max(0, Math.round(toNum(opt.prevIncome)));
    var cur = Math.max(0, Math.round(toNum(opt.currentIncome)));
    var out = { group: opt.group, groupLabel: g.label, simpleLimit: g.simple, sincereLimit: g.sincere, isPro: !!opt.isPro, isNew: !!opt.isNew };
    if (opt.isPro) {
      out.type = 'double'; out.reason = '전문직 사업자는 수입금액과 관계없이 복식부기의무자에 해당합니다.';
    } else if (opt.isNew) {
      out.type = 'simple'; out.reason = '신규 사업자는 원칙적으로 간편장부대상자로 시작합니다.';
    } else if (prev < g.simple) {
      out.type = 'simple'; out.reason = '직전연도 수입금액이 ' + won(g.simple) + ' 미만이므로 간편장부대상자 기준에 해당합니다.';
    } else {
      out.type = 'double'; out.reason = '직전연도 수입금액이 ' + won(g.simple) + ' 이상이므로 복식부기의무자 기준에 해당합니다.';
    }
    out.sincere = cur > 0 && cur >= g.sincere;
    out.sincereNear = cur > 0 && !out.sincere && cur >= g.sincere * 0.8; // 택스노하우 자체 안내 기준(법정 기준 아님)
    out.exceptionNote = BOOK_EXCEPTION_NOTE;
    return out;
  }

  return {
    BASIS: BASIS,
    toNum: toNum, floor10: floor10, won: won,
    vat: vat, withholdingBusiness: withholdingBusiness, withholdingOther: withholdingOther,
    incomeTax: incomeTax, corpTax: corpTax, giftTax: giftTax, bookkeeping: bookkeeping,
    TABLES: { income: INCOME_TABLE, corp: CORP_TABLE, corpSmall: CORP_TABLE_SMALL, gift: GIFT_TABLE },
    GIFT_RELATIONS: GIFT_RELATIONS, BOOK_GROUPS: BOOK_GROUPS, BOOK_EXCEPTION_NOTE: BOOK_EXCEPTION_NOTE
  };
});
