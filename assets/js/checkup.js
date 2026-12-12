/*!
 * 세무 자가진단 마법사 6종
 * 결과는 '판정'이 아니라 확인할 사항·준비서류·상담 권유입니다. 입력값은 서버로 전송되지 않습니다.
 */
(function () {
  'use strict';
  var T = window.TKH, C = window.TaxCalc, D = window.TKH_DATA, doc = document;
  if (!T || !C || !D) return;
  var esc = T.esc, won = C.won;

  function opt(v, l, s) { return { v: v, l: l, s: s || '' }; }
  var YN = [opt('yes', '예'), opt('no', '아니오')];
  var YNU = [opt('yes', '예'), opt('no', '아니오'), opt('unknown', '잘 모르겠어요')];

  /* ---------- 마법사 정의 ---------- */
  var W = {};

  W.bookkeeping = {
    title: '기장 의무 확인', desc: '간편장부대상자인지 복식부기의무자인지 큰 틀을 확인합니다.', topic: 'bookkeeping',
    steps: [
      { id: 'isNew', q: '올해 새로 사업을 시작하셨나요?', type: 'choice', options: [opt('yes', '예, 신규 사업자입니다'), opt('no', '아니오, 이전부터 사업을 해 왔습니다')] },
      { id: 'isPro', q: '의사·변호사·세무사 등 전문직 사업자이신가요?', type: 'choice', options: [opt('yes', '예, 전문직 사업자입니다'), opt('no', '아니오')] },
      { id: 'group', q: '주된 업종이 어느 쪽에 가까운가요?', type: 'choice', hint: '겸업이라면 가장 비중이 큰 업종을 고르세요. 겸업 시 환산 계산, 업종 세부 예외(상품중개업, 비주거용 건물 건설업, 욕탕업 등)는 상담이 필요합니다.', options: [
        opt('A', '농업·임업·어업·광업·도매·소매업·부동산매매업 등'),
        opt('B', '제조업·숙박·음식점업·전기가스·수도·건설업·운수업·정보통신업·금융보험업 등'),
        opt('C', '부동산임대업·전문과학기술서비스·사업시설관리·교육·보건·예술스포츠·협회단체·수리 및 기타 개인서비스업 등')] },
      { id: 'prev', q: '직전연도(작년) 수입금액은 얼마인가요?', type: 'number', hint: '부가가치세 신고 등 작년 매출(수입금액) 합계를 입력하세요.', when: function (a) { return a.isNew === 'no' && a.isPro === 'no'; } },
      { id: 'cur', q: '올해 예상 수입금액은 얼마인가요? (선택)', type: 'number', optional: true, hint: '성실신고확인 대상 여부를 가늠하는 용도입니다. 모르시면 비워 두고 넘어가세요.' }
    ],
    result: function (a) {
      var r = C.bookkeeping({ group: a.group, isNew: a.isNew === 'yes', isPro: a.isPro === 'yes', prevIncome: a.prev, currentIncome: a.cur });
      var secs = [];
      var head = r.type === 'simple' ? '일반 기준으로는 간편장부대상자에 해당합니다' : '일반 기준으로는 복식부기의무자에 해당합니다';
      var sum = r.reason;
      secs.push({ h: '확인할 사항', items: [
        '선택하신 업종군의 간편장부대상자 기준은 직전연도 수입금액 ' + won(r.simpleLimit) + ' 미만입니다.',
        '업종 분류와 겸업 시 환산 계산은 사실관계에 따라 달라지므로 상담이 필요합니다.',
        r.exceptionNote,
        '전문직 사업자는 수입금액과 관계없이 복식부기의무자입니다. 신규 사업자는 원칙적으로 간편장부대상자로 시작합니다.'] });
      if (r.sincere) secs.push({ h: '성실신고확인 대상 안내', items: ['해당연도 수입금액이 ' + won(r.sincereLimit) + ' 이상이면 성실신고확인 대상이 될 수 있습니다. 입력하신 올해 예상 수입금액이 이 기준 이상입니다. 신고 일정이 달라지므로 일찍 상담하시기를 권합니다.'] });
      else if (r.sincereNear) secs.push({ h: '성실신고확인 대상 안내', items: ['성실신고확인 기준은 해당연도 수입금액 ' + won(r.sincereLimit) + ' 이상입니다. 올해 예상 수입금액이 기준의 80% 이상으로, 연말 전에 점검해 보시기를 권합니다(80%는 택스노하우 자체 안내 기준이며 법정 기준이 아닙니다).'] });
      else secs.push({ h: '성실신고확인 대상 안내', items: ['해당연도 수입금액이 ' + won(r.sincereLimit) + ' 이상이면 성실신고확인 대상이 될 수 있습니다. 업종 세부 예외는 상담이 필요합니다.'] });
      secs.push({ h: '준비하면 좋은 서류', items: ['사업자등록증', '매출·매입 세금계산서 및 카드·현금영수증 내역', '사업용 계좌 거래내역', '임대차계약서, 인건비 관련 자료'] });
      return { head: head, sum: sum, secs: secs };
    }
  };

  W.newbiz = {
    title: '신규 사업자 (일반 vs 간이)', desc: '일반과세와 간이과세를 고를 때 고려할 점을 확인합니다.', topic: 'bookkeeping',
    steps: [
      { id: 'sales', q: '예상 연매출(공급대가)은 얼마인가요?', type: 'number', hint: '부가가치세가 포함된 1년 예상 매출액을 입력하세요.' },
      { id: 'special', q: '다음 업종에 해당하나요?', type: 'choice', options: [opt('none', '해당 없음'), opt('rental', '부동산임대업'), opt('entertain', '과세유흥장소'), opt('unknown', '잘 모르겠어요')] },
      { id: 'clients', q: '주된 거래처는 누구인가요?', type: 'choice', options: [opt('biz', '주로 사업자 (세금계산서가 필요합니다)'), opt('consumer', '주로 일반 소비자'), opt('mixed', '비슷하게 섞여 있습니다')] },
      { id: 'big', q: '초기 인테리어·설비 등 큰 지출 계획이 있나요?', type: 'choice', options: YN }
    ],
    result: function (a) {
      var special = a.special === 'rental' || a.special === 'entertain';
      var limit = special ? 48000000 : 104000000;
      var sales = a.sales || 0, secs = [], head, sum;
      if (sales < limit) { head = '간이과세 적용을 검토할 수 있는 범위입니다'; sum = '예상 연매출 ' + won(sales) + '은 선택하신 업종의 간이과세 기준(공급대가 ' + won(limit) + ' 미만)보다 작습니다.'; }
      else { head = '일반과세 대상일 가능성이 높습니다'; sum = '예상 연매출 ' + won(sales) + '은 선택하신 업종의 간이과세 기준(공급대가 ' + won(limit) + ' 미만) 이상입니다.'; }
      var pts = [];
      if (sales < limit && sales < 48000000) pts.push('간이과세자는 해당 과세기간 공급대가가 4,800만원 미만이면 부가가치세 납부의무가 면제됩니다.');
      pts.push('간이과세는 개인사업자에게만 해당합니다. 신규 개업·휴업·폐업·과세유형 전환이 있는 해에는 납부의무 면제 기준을 12개월로 환산한 공급대가로 판단합니다.');
      if (a.clients === 'biz') pts.push('거래처가 대부분 사업자라면 세금계산서 발급과 수취가 중요하므로 일반과세가 어울리는지 검토해 보세요.');
      if (a.big === 'yes') pts.push('인테리어 등 큰 지출이 예정되어 있다면, 일반과세자는 매입세액을 환급받을 수 있어 유리할 수 있습니다.');
      if (a.clients === 'consumer' && a.big === 'no' && sales < limit) pts.push('일반 소비자 거래가 중심이고 초기 지출이 크지 않다면 간이과세가 부담이 적을 수 있습니다.');
      if (a.special === 'unknown') pts.push('업종이 부동산임대업이나 과세유흥장소에 해당하는지에 따라 기준 금액이 달라집니다. 업종 확인이 필요합니다.');
      pts.push('업종에 따라 간이과세가 적용되지 않는 경우가 있고, 신규 사업자의 기준 적용 방법은 사실관계에 따라 달라집니다. 사업자등록 전에 상담하시기를 권합니다.');
      secs.push({ h: '고려할 포인트', items: pts });
      secs.push({ h: '사업자등록 체크리스트', items: ['사업 형태(개인·법인)와 과세유형 결정', '업종과 인허가 필요 여부 확인', '임대차계약서와 사업장 주소', '사업용 계좌·카드 준비', '초기 지출의 세금계산서·현금영수증 수취', '공동사업이면 동업 약정 정리'] });
      return { head: head, sum: sum, secs: secs };
    }
  };

  W.realestate = {
    title: '부동산 양도 전 체크', desc: '주택·토지·상가를 팔기 전에 확인할 사항을 정리합니다.', topic: 'transfer',
    steps: [
      { id: 'type', q: '양도하려는 자산은 무엇인가요?', type: 'choice', options: [opt('house', '주택'), opt('land', '토지'), opt('farm', '농지'), opt('shop', '상가·건물')] },
      { id: 'houses', q: '현재 세대가 보유한 주택은 양도하려는 주택을 포함해 모두 몇 채인가요?', type: 'choice', when: function (a) { return a.type === 'house'; }, options: [opt('1', '1채'), opt('2', '2채'), opt('3', '3채 이상')] },
      { id: 'zone', q: '양도하려는 주택이 조정대상지역에 있나요?', type: 'choice', when: function (a) { return a.type === 'house'; }, options: YNU },
      { id: 'hold', q: '보유 기간은 어느 정도인가요?', type: 'choice', options: [opt('lt1', '1년 미만'), opt('lt2', '1년 이상 2년 미만'), opt('ge2', '2년 이상'), opt('unknown', '잘 모르겠어요')] },
      { id: 'resid', q: '그 주택에 직접 거주한 기간은 어느 정도인가요?', type: 'choice', when: function (a) { return a.type === 'house'; }, options: [opt('none', '거주한 적 없음'), opt('lt2', '2년 미만'), opt('ge2', '2년 이상')] },
      { id: 'acq', q: '취득 경위는 무엇인가요?', type: 'choice', options: [opt('buy', '매매로 취득'), opt('inherit', '상속'), opt('gift', '증여')] },
      { id: 'timing', q: '양도(잔금) 예정 시기는 언제인가요?', type: 'choice', options: [opt('y26', '2026년 안'), opt('h127', '2027년 상반기'), opt('h227', '2027년 하반기 이후'), opt('tbd', '아직 정하지 못했습니다')] }
    ],
    result: function (a) {
      var secs = [], house = a.type === 'house';
      var base = ['양도 시기(통상 잔금청산일과 등기접수일 중 빠른 날)를 계약서와 함께 확인합니다.', '예정신고 기한은 양도일이 속하는 달의 말일부터 2개월입니다.', '취득 당시 계약서, 중개수수료·법무사비 등 취득·양도 비용 증빙을 모아 두세요.'];
      if (a.timing === 'tbd') base.push('계약 일정이 정해지기 전에 상담하시면 시기별 차이를 미리 비교할 수 있습니다.');
      secs.push({ h: '공통 확인 사항', items: base });
      var pts = [];
      if (house) {
        pts.push('1세대1주택 비과세 여부는 세대 구성, 취득 시기, 보유·거주 기간, 양도가액 등에 따라 달라집니다.');
        if (a.houses !== '1') pts.push('2채 이상 보유하셨다면 일시적 2주택 등 비과세 특례와 다주택 중과 적용 여부를 확인해야 합니다.');
        if (a.houses !== '1' && a.zone !== 'no') {
          pts.push('조정대상지역 다주택자 양도세 중과의 적용 여부와 배제 요건은 상담에서 확인이 필요합니다.');
          pts.push('2027년 양도분은 중과 한시 완화가 예정되어 있습니다(2주택 +5%p, 3주택 이상 +10%p. 2028년에는 +10%p·+15%p). 이는 국회 통과 기준이며 시행령 확정 전입니다.');
        }
        if (a.resid === 'none' || a.resid === 'lt2') pts.push('거주 기간이 짧으면 비과세나 장기보유특별공제 적용에 영향이 있을 수 있습니다.');
        pts.push('양도가액이 큰 고가주택은 비과세 범위가 제한될 수 있습니다.');
        pts.push('2028년 이후 양도분부터는 1세대1주택 장기보유특별공제가 거주 중심으로 바뀌는 개정이 국회를 통과했습니다(시행령 확정 전).');
      } else if (a.type === 'farm') {
        pts.push('농지는 8년 이상 재촌·자경 등 요건을 충족하면 감면을 검토할 수 있습니다. 자가진단의 \'농지·토지 양도\' 메뉴에서 더 자세히 확인해 보세요.');
      } else {
        pts.push('토지·상가는 사용 현황에 따라 비사업용 토지 여부와 세율 적용이 달라질 수 있습니다. 실제 이용 현황 자료를 준비하세요.');
      }
      if (a.hold === 'lt1' || a.hold === 'lt2') pts.push('보유 기간이 짧으면 세율이 달라질 수 있으므로 양도 시기를 계약 전에 점검하세요.');
      if (a.hold === 'unknown') pts.push('보유 기간은 등기부등본의 취득 시기와 계약서로 확인할 수 있습니다.');
      secs.push({ h: '자산·상황별 확인 사항', items: pts });
      var acq = [];
      if (a.acq === 'inherit') acq.push('상속받은 경우 상속 당시 재산평가 자료와 상속세 신고자료가 필요합니다. 상속 시점과 평가 내용을 먼저 확인하세요.');
      if (a.acq === 'gift') acq.push('증여받은 자산을 양도하는 경우 취득가액 계산 특례(이월과세 등) 적용 여부와 증여세 신고 내역을 확인해야 합니다.');
      if (a.acq === 'buy') acq.push('매매로 취득했다면 취득 계약서와 대금 지급 증빙이 기본 자료입니다.');
      secs.push({ h: '취득 경위별 준비 서류', items: acq });
      secs.push({ h: '권장 사항', items: ['매매계약서를 쓰기 전에 상담하시면 확인할 사항을 정리해 드립니다.'] });
      return { head: '양도 전에 확인할 사항을 정리했습니다', sum: '과세·비과세 여부를 판정하는 것이 아니라, 상담 전에 챙기실 항목입니다.', secs: secs };
    }
  };

  W.farmland = {
    title: '농지·토지 양도', desc: '자경농지 감면을 검토하기 전에 확인할 요건과 증빙을 알아봅니다.', topic: 'transfer',
    steps: [
      { id: 'acq', q: '농지를 어떻게 취득하셨나요?', type: 'choice', options: [opt('buy', '매매'), opt('inherit', '상속'), opt('gift', '증여'), opt('unknown', '잘 모르겠어요')] },
      { id: 'years', q: '직접 경작한 기간은 어느 정도인가요?', type: 'choice', options: [opt('lt8', '8년 미만'), opt('ge8', '8년 이상'), opt('unknown', '잘 모르겠어요')] },
      { id: 'resident', q: '경작한 기간 동안 농지가 있는 지역(또는 인접 지역)에 거주하셨나요?', type: 'choice', options: [opt('yes', '계속 거주했습니다'), opt('part', '일부 기간만 거주했습니다'), opt('no', '거주하지 않았습니다')] },
      { id: 'income', q: '경작 기간에 농업 외 다른 소득(직장 급여, 사업소득 등)이 있었나요?', type: 'choice', options: [opt('yes', '예'), opt('no', '아니오'), opt('unknown', '잘 모르겠어요')] },
      { id: 'use', q: '현재 농지의 이용 현황은 어떤가요?', type: 'choice', options: [opt('self', '직접 경작 중'), opt('rent', '임대 또는 다른 사람이 경작'), opt('idle', '휴경·방치'), opt('other', '건축 등 다른 용도로 사용 또는 변경')] }
    ],
    result: function (a) {
      var secs = [];
      secs.push({ h: '알아두실 점', items: ['자경농지 감면은 8년 이상 재촌·자경 등 요건이 엄격하고, 연간 한도와 5년간 한도가 있습니다.', '이 진단은 감면 가능 여부를 판정하지 않습니다. 아래는 상담 전에 확인하실 사항입니다.'] });
      var pts = [];
      if (a.years !== 'ge8') pts.push('직접 경작한 기간이 8년 이상인지 정확히 확인해야 합니다. 상속받은 농지라면 피상속인의 경작 기간을 합산할 수 있는지 함께 확인하세요.');
      if (a.resident !== 'yes') pts.push('재촌(농지가 있는 지역에 거주) 요건은 기간별로 확인합니다. 거주하지 않은 기간이 있다면 주민등록 이력을 준비하세요.');
      if (a.income !== 'no') pts.push('경작 기간에 다른 소득이 있었다면 자경으로 인정되는 기간에 영향을 줄 수 있습니다. 해당 기간의 소득 자료를 확인하세요.');
      if (a.use === 'rent') pts.push('임대하거나 다른 사람이 경작한 기간은 자경으로 인정받기 어려울 수 있습니다.');
      if (a.use === 'idle') pts.push('휴경·방치 상태라면 실제 경작 사실을 어떻게 입증할지 확인이 필요합니다.');
      if (a.use === 'other') pts.push('건축 등 다른 용도로 쓰거나 용도 변경된 경우 농지로 보는지 여부가 달라질 수 있습니다. 현황 사진과 인허가 자료를 준비하세요.');
      if (a.acq === 'gift') pts.push('증여받은 농지라면 증여자의 경작 기간과 증여 시기, 이월과세 등 취득가액 특례를 확인해야 합니다.');
      if (!pts.length) pts.push('입력하신 내용을 바탕으로 아래 증빙을 먼저 준비해 두시고, 구체적인 요건은 상담에서 확인하세요.');
      secs.push({ h: '확인할 사항', items: pts });
      secs.push({ h: '경작 증빙 준비', items: ['농지원부, 농업경영체 등록 확인서', '농약·비료·종자 구입 내역', '수매·판매 내역, 농협 거래 자료', '주민등록 초본(거주 이력)', '토지 이용 현황 사진, 항공사진 등'] });
      return { head: '경작 증빙부터 차근차근 준비해 보세요', sum: '감면 여부는 실제 경작·거주 요건과 증빙에 따라 달라집니다. 계약 전에 상담하시기를 권합니다.', secs: secs };
    }
  };

  W.gift = {
    title: '증여 준비', desc: '증여재산공제 한도와 신고 기한, 준비할 자료를 확인합니다.', topic: 'inheritance',
    steps: [
      { id: 'rel', q: '증여받는 분과의 관계는 어떻게 되나요?', type: 'choice', hint: '증여재산공제는 배우자 / 직계존속 / 직계비속 / 기타 친족 그룹별로 한도가 따로 적용됩니다.', options: [opt('spouse', '배우자'), opt('asc_adult', '부모·조부모 등 직계존속이 성년 자녀·손자녀에게'), opt('asc_minor', '직계존속이 미성년 자녀·손자녀에게'), opt('desc', '자녀 등 직계비속이 부모에게'), opt('relatives', '기타 친족 (4촌 이내 혈족, 3촌 이내 인척)'), opt('other', '그 외')] },
      { id: 'asset', q: '증여하려는 재산은 무엇인가요?', type: 'choice', options: [opt('cash', '현금·예금'), opt('estate', '부동산'), opt('stock', '주식')] },
      { id: 'prior', q: '증여일 전 10년 이내에 같은 분(증여자가 직계존속이면 그 배우자 포함)으로부터 받은 증여가 있나요?', type: 'choice', hint: '합산 대상은 10년 이내 동일인으로부터 받은 증여재산 합계가 1천만원 이상인 경우입니다.', options: YNU },
      { id: 'marry', q: '혼인 또는 출산에 따른 증여를 계획하고 계신가요?', type: 'choice', hint: '직계존속으로부터 받는 경우에만 해당합니다.', when: function (a) { return a.rel === 'asc_adult' || a.rel === 'asc_minor'; }, options: YN }
    ],
    result: function (a) {
      var rel = C.GIFT_RELATIONS[a.rel] || C.GIFT_RELATIONS.other;
      var secs = [], lim = [];
      lim.push('선택하신 관계(' + rel.label + ')의 증여재산공제 한도는 ' + (rel.limit ? won(rel.limit) : '없음') + '입니다. 이 한도는 같은 공제 그룹(배우자 / 직계존속 / 직계비속 / 기타 친족)에서 10년 내 이미 공제받은 금액을 뺀 만큼만 남습니다.');
      if (a.marry === 'yes') lim.push('혼인·출산 증여공제는 직계존속 증여에 한해 최대 1억원까지 검토할 수 있습니다. 적용 요건과 기간은 확인이 필요합니다.');
      if (a.prior !== 'no') lim.push('10년 내 증여가 있다면 같은 공제 그룹에서 이미 공제받은 금액을 먼저 확인해야 합니다. 또한 증여일 전 10년 이내 동일인(증여자가 직계존속이면 그 배우자 포함)으로부터 받은 증여재산 합계가 1천만원 이상이면 합산되어 세율 구간이 올라갈 수 있습니다. 공제 그룹과 합산 기준은 서로 다른 개념입니다.');
      secs.push({ h: '공제 한도 안내', items: lim });
      var assetItems = [];
      if (a.asset === 'cash') assetItems.push('현금은 이체 내역(보낸 사람·받는 사람·일자)을 남기고, 자금의 성격과 사용 목적을 설명할 수 있어야 합니다.');
      if (a.asset === 'estate') assetItems.push('부동산은 평가 방법(시가, 감정평가 등)에 따라 세액이 달라집니다. 등기부등본, 공시가격, 임대차 내역을 준비하세요. 취득세 등 부대비용도 함께 검토하세요.');
      if (a.asset === 'stock') assetItems.push('주식은 상장 여부와 평가 방법에 따라 가액이 달라집니다. 주식 평가 자료와 발행회사 재무 자료가 필요할 수 있습니다.');
      assetItems.push('자금출처 확인 대상이 될 수 있으므로 소득·자산 형성 과정을 보여 주는 자료를 정리해 두세요.');
      secs.push({ h: '재산 종류별 확인 사항', items: assetItems });
      secs.push({ h: '신고 기한', items: ['증여일이 속하는 달의 말일부터 3개월 이내에 신고합니다.'] });
      return { head: '증여 전에 한도와 증빙을 먼저 점검하세요', sum: '아래는 일반적인 안내이며 실제 세액은 합산·평가에 따라 달라집니다. 계산기에서 간이 모의계산을 해 보실 수 있습니다.', secs: secs, extraLink: { href: 'calculators.html#gift', text: '증여세 간이 계산해 보기' } };
    }
  };

  W.inherit = {
    title: '상속 준비', desc: '상속세 신고를 위해 정리할 재산·채무·서류를 확인합니다.', topic: 'inheritance',
    steps: [
      { id: 'assets', q: '상속재산은 주로 어떤 구성인가요?', type: 'choice', options: [opt('estate', '부동산 중심'), opt('fin', '예금·보험 등 금융재산 중심'), opt('biz', '사업체·비상장주식 포함'), opt('mixed', '여러 종류가 섞여 있습니다')] },
      { id: 'debt', q: '채무(대출, 보증 등)가 있나요?', type: 'choice', options: YNU },
      { id: 'spouse', q: '배우자가 생존해 계신가요?', type: 'choice', options: YN },
      { id: 'prior', q: '돌아가신 분이 생전에 증여한 재산이 있나요?', type: 'choice', hint: '상속인에게는 10년, 그 외 사람에게는 5년 이내 증여가 상속재산에 합산됩니다.', options: YNU }
    ],
    result: function (a) {
      var secs = [];
      secs.push({ h: '신고 기한', items: ['상속개시일(사망일)이 속하는 달의 말일부터 6개월 이내에 신고합니다.', '상속재산 파악과 평가에 시간이 걸리므로 가능한 한 일찍 자료를 모으세요.'] });
      var docs = ['가족관계를 확인할 수 있는 서류(기본증명서, 가족관계증명서 등)', '금융재산, 부동산, 채무 조회 자료'];
      if (a.assets === 'estate' || a.assets === 'mixed') docs.push('부동산 등기부등본, 공시가격 자료, 필요 시 감정평가 자료');
      if (a.assets === 'fin' || a.assets === 'mixed') docs.push('사망일 기준 예금·보험·증권 잔액 자료');
      if (a.assets === 'biz') docs.push('사업체 재무제표, 비상장주식 평가 자료, 주주명부');
      if (a.debt !== 'no') docs.push('채무 금액을 확인할 수 있는 증빙(대출 잔액, 보증 내역, 임대보증금 등)');
      docs.push('장례비용 영수증');
      secs.push({ h: '준비 서류', items: docs });
      var chk = [];
      if (a.prior !== 'no') chk.push('생전 증여가 있다면 합산 대상 기간(상속인 10년, 그 외 5년)과 이미 신고한 증여세 내역을 확인해야 합니다.');
      if (a.spouse === 'yes') chk.push('배우자가 생존해 계시면 배우자 상속 몫에 따른 공제 검토가 필요합니다. 재산 분할 방법에 따라 세액이 달라질 수 있습니다.');
      else chk.push('배우자가 없는 경우 공제 구조가 달라지므로 상속인 구성을 먼저 정리하세요.');
      if (a.assets === 'biz') chk.push('사업체나 비상장주식은 평가 방법에 따라 가액이 크게 달라질 수 있어 사전 검토가 필요합니다.');
      if (a.assets === 'estate' || a.assets === 'mixed') chk.push('부동산은 시가 확인 방법(매매사례, 감정평가 등)에 따라 신고 가액이 달라질 수 있습니다.');
      secs.push({ h: '확인할 사항', items: chk });
      return { head: '상속 신고를 위해 재산·채무·서류부터 정리하세요', sum: '아래는 일반적인 준비 안내이며 세액을 판정하는 것이 아닙니다.', secs: secs };
    }
  };

  var ORDER = ['bookkeeping', 'newbiz', 'realestate', 'farmland', 'gift', 'inherit'];
  // 해시 이름 → 키
  var HASH = { bookkeeping: 'bookkeeping', newbiz: 'newbiz', realestate: 'realestate', farmland: 'farmland', gift: 'gift', inherit: 'inherit' };

  /* ---------- 렌더링 ---------- */
  var menu = doc.getElementById('wiz-menu'), host = doc.getElementById('wiz-host');
  var state = null;

  function visible(w, a) { return w.steps.filter(function (s) { return !s.when || s.when(a); }); }

  function start(key, scroll) {
    if (!W[key]) return;
    state = { key: key, ans: {}, cur: W[key].steps[0].id, hist: [] };
    menu.querySelectorAll('[data-w]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-w') === key ? 'true' : 'false'); });
    history.replaceState(null, '', '#' + key);
    render();
    if (scroll) host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function render() {
    var w = W[state.key], vs = visible(w, state.ans), step = vs.filter(function (s) { return s.id === state.cur; })[0];
    if (!step) { return renderResult(); }
    var idx = vs.indexOf(step), pct = Math.round((idx / vs.length) * 100);
    var html = '<div class="wizard" id="wizard" role="region" aria-label="' + esc(w.title) + ' 자가진단"><div class="row" style="justify-content:space-between"><span class="badge teal">' + esc(w.title) + '</span><span class="progress-label" aria-live="polite">' + (idx + 1) + ' / ' + vs.length + ' 단계</span></div>' +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + Math.max(pct, 6) + '%"></i></div>' +
      '<form id="wiz-form" novalidate><fieldset><legend class="wiz-q" id="wiz-q" tabindex="-1">' + esc(step.q) + '</legend>' + (step.hint ? '<p class="hint">' + esc(step.hint) + '</p>' : '');
    var saved = state.ans[step.id];
    if (step.type === 'choice') {
      html += '<div class="options">' + step.options.map(function (o, i) {
        return '<label class="opt"><input type="radio" name="v" value="' + esc(o.v) + '"' + (saved === o.v ? ' checked' : '') + '><span>' + esc(o.l) + (o.s ? '<small>' + esc(o.s) + '</small>' : '') + '</span></label>';
      }).join('') + '</div>';
    } else {
      html += '<div class="field" style="max-width:420px;margin:18px 0"><label for="wiz-num" class="sr-only">금액</label><div class="input-unit"><input type="text" id="wiz-num" inputmode="numeric" data-money autocomplete="off" placeholder="0" value="' + (saved ? esc(T.comma(saved)) : '') + '"><span class="unit">원</span></div><div class="krw-read" aria-live="polite"></div></div>';
    }
    html += '<p class="error-msg" id="wiz-err" role="alert" hidden>' + (step.type === 'choice' ? '항목을 하나 선택해 주세요.' : '금액을 입력해 주세요.') + '</p></fieldset>' +
      '<div class="wiz-nav"><button type="button" class="btn btn-outline" data-back' + (state.hist.length ? '' : ' disabled') + '>이전</button><button type="submit" class="btn btn-primary">' + (idx === vs.length - 1 ? '결과 보기' : (step.optional ? '다음 (건너뛰기 가능)' : '다음')) + '</button></div></form></div>';
    host.innerHTML = html;
    T.initMoney(host);
    var q = doc.getElementById('wiz-q'); if (q) q.focus({ preventScroll: true });
  }

  function renderResult() {
    var w = W[state.key], r = w.result(state.ans);
    var html = '<div class="wizard wiz-result" id="wizard"><div class="progress"><i style="width:100%"></i></div><div class="progress-label">진단 완료 · ' + esc(w.title) + '</div>' +
      '<div class="headline mt-2"><h3 id="wiz-q" tabindex="-1">' + esc(r.head) + '</h3><p>' + esc(r.sum) + '</p></div>';
    r.secs.forEach(function (s) {
      if (!s.items || !s.items.length) return;
      html += '<h3>' + esc(s.h) + '</h3><ul class="check-list">' + s.items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
    });
    html += '<div class="notice warn mt-3"><svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><p><strong>판정이 아닌 일반 안내입니다.</strong> 실제 적용 여부는 사실관계와 증빙에 따라 달라집니다. 중요한 결정 전에는 세무사와 상담하세요.</p></div>' +
      '<div class="result-actions no-print"><a class="btn btn-primary" href="contact.html?topic=' + w.topic + '">이 내용으로 상담 신청</a>' +
      (r.extraLink ? '<a class="btn btn-teal" href="' + r.extraLink.href + '">' + esc(r.extraLink.text) + '</a>' : '') +
      '<button type="button" class="btn btn-outline" data-restart>다시 하기</button><button type="button" class="btn btn-outline" data-action="print">결과 인쇄</button>' +
      '<button type="button" class="btn btn-outline" data-back>이전 질문으로</button></div>' +
      '<p class="disclaimer">' + esc(D.NOTICE.A) + '</p></div>';
    host.innerHTML = html;
    var q = doc.getElementById('wiz-q'); if (q) q.focus({ preventScroll: true });
  }

  host.addEventListener('submit', function (e) {
    e.preventDefault();
    var w = W[state.key], vs = visible(w, state.ans), step = vs.filter(function (s) { return s.id === state.cur; })[0];
    var err = doc.getElementById('wiz-err');
    if (step.type === 'choice') {
      var c = host.querySelector('input[name="v"]:checked');
      if (!c) { err.hidden = false; return; }
      state.ans[step.id] = c.value;
    } else {
      var n = T.num(doc.getElementById('wiz-num').value);
      if (!n && !step.optional) { err.hidden = false; return; }
      state.ans[step.id] = n;
    }
    err.hidden = true;
    state.hist.push(step.id);
    var nv = visible(w, state.ans), i = -1;
    nv.forEach(function (s, k) { if (s.id === step.id) i = k; });
    state.cur = nv[i + 1] ? nv[i + 1].id : '__result';
    render();
  });
  host.addEventListener('click', function (e) {
    if (e.target.closest('[data-back]') && state && state.hist.length) { state.cur = state.hist.pop(); render(); }
    if (e.target.closest('[data-restart]')) { start(state.key, false); }
  });
  host.addEventListener('change', function (e) { var er = doc.getElementById('wiz-err'); if (er) er.hidden = true; });

  menu.addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (b) start(b.getAttribute('data-w'), true); });

  function fromHash() { var h = (location.hash || '').replace('#', ''); if (HASH[h]) start(HASH[h], false); }
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
