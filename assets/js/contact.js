/*!
 * 상담 신청 폼
 * - config.js 의 FORM_ENDPOINT 가 비어 있으면: mailto 로 메일 작성 + 복사용 박스 표시
 * - FORM_ENDPOINT 가 있으면: fetch(no-cors) POST 후 접수 완료 메시지 (Google Forms 등)
 * 입력값은 위 방식 외에는 어디로도 전송되지 않습니다.
 */
(function () {
  'use strict';
  var T = window.TKH, D = window.TKH_DATA, CFG = window.TKH_CONFIG || {}, doc = document;
  var form = doc.getElementById('consult-form');
  if (!form || !T) return;

  var topicSel = form.elements.topic;
  var q = new URLSearchParams(location.search).get('topic');
  if (q && D.TOPICS.some(function (t) { return t.key === q; })) topicSel.value = q;

  function topicLabel(v) { var t = D.TOPICS.filter(function (x) { return x.key === v; })[0]; return t ? t.label : ''; }
  function setErr(name, msg) {
    var el = form.elements[name], err = doc.getElementById('err-' + name);
    if (el && el.setAttribute) { if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
    if (err) { err.textContent = msg || ''; err.hidden = !msg; }
  }
  function validate() {
    var ok = true, first = null;
    function fail(n, m) { setErr(n, m); if (!first) first = form.elements[n]; ok = false; }
    var name = form.elements.name.value.trim(), phone = form.elements.phone.value.replace(/[^\d]/g, '');
    setErr('name', ''); setErr('phone', ''); setErr('topic', ''); setErr('consent', '');
    if (!name) fail('name', '성함 또는 호칭을 입력해 주세요.');
    if (phone.length < 9 || phone.length > 11) fail('phone', '연락 가능한 전화번호를 숫자로 입력해 주세요. 예: 010-1234-5678');
    if (!form.elements.topic.value) fail('topic', '상담 분야를 선택해 주세요.');
    if (!form.elements.consent.checked) fail('consent', '개인정보 수집·이용에 동의해 주세요.');
    if (first && first.focus) first.focus();
    return ok;
  }
  function buildText(v) {
    return ['[택스노하우 상담 신청]', '성함/호칭: ' + v.name, '연락처: ' + v.phone, '상담 분야: ' + topicLabel(v.topic), '연락 희망 시간대: ' + (v.optIn ? (v.time || '(선택 안 함)') : '(선택 항목 미동의로 미포함)'), '', '문의 내용:', (v.optIn ? (v.message || '(내용 없음)') : '(선택 항목 미동의로 미포함)'), '', '※ [필수] 개인정보 수집·이용에 동의함', '※ [선택] 연락 희망 시간대·문의 내용 수집·이용: ' + (v.optIn ? '동의함' : '동의하지 않음'), '※ 주민등록번호·계좌번호·인증서·비밀번호 등 민감정보는 적지 않았습니다.'].join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (form.elements.website && form.elements.website.value) return; // 스팸 방지 함정 필드
    if (!validate()) return;
    var optIn = !!form.elements.consentOpt.checked; // 선택 동의가 없으면 선택 항목은 보내지 않음
    var v = { name: form.elements.name.value.trim(), phone: form.elements.phone.value.trim(), topic: form.elements.topic.value, optIn: optIn, time: optIn ? form.elements.time.value : '', message: optIn ? form.elements.message.value.trim() : '' };
    if (!optIn && (form.elements.time.value || form.elements.message.value.trim())) T.toast('선택 동의가 없어 연락 희망 시간대와 문의 내용은 보내지 않습니다');
    var text = buildText(v), result = doc.getElementById('submit-result');
    var btn = form.querySelector('[type="submit"]'); btn.disabled = true;

    if (CFG.FORM_ENDPOINT) {
      var body = new URLSearchParams(), F = CFG.FORM_FIELDS || {};
      if (F.name) body.append(F.name, v.name);
      if (F.phone) body.append(F.phone, v.phone);
      if (F.topic) body.append(F.topic, topicLabel(v.topic));
      if (F.time) body.append(F.time, v.time);
      if (F.message) body.append(F.message, v.message);
      fetch(CFG.FORM_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
        .then(function () {
          result.innerHTML = '<div class="success-box" role="status"><h3>상담 신청이 접수되었습니다</h3><p>내용을 확인한 후 남겨 주신 연락처로 연락드리겠습니다. 신청만으로 상담 일정이 확정되거나 세무업무 위임계약이 체결되는 것은 아닙니다.</p></div>';
          form.reset(); btn.disabled = false; result.scrollIntoView({ behavior: 'smooth', block: 'center' });
        })
        .catch(function () {
          btn.disabled = false;
          result.innerHTML = '<div class="notice danger"><p>전송하지 못했습니다. 잠시 후 다시 시도하시거나 전화(' + T.esc(CFG.OFFICE.tel) + ')로 문의해 주세요.</p></div>';
        });
      return;
    }

    // 메일 방식
    var subject = '[택스노하우 상담 신청] ' + v.name + ' / ' + topicLabel(v.topic);
    var mailto = 'mailto:' + (CFG.MAIL_TO || 'mshan@taxknow.net') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
    result.innerHTML =
      '<div class="mail-fallback" role="status"><h3 class="mt-0">메일 작성 화면을 열었습니다</h3>' +
      '<p>메일 앱이 열리지 않으면 아래 내용을 복사해 <strong>' + T.esc(CFG.MAIL_TO || 'mshan@taxknow.net') + '</strong> 로 보내 주세요. 전화(' + T.esc(CFG.OFFICE.tel) + ')로 말씀해 주셔도 됩니다.</p>' +
      '<label for="mail-text" class="sr-only">상담 신청 내용</label><textarea id="mail-text" readonly>' + T.esc(text) + '</textarea>' +
      '<div class="row mt-2"><button type="button" class="btn btn-gold" data-copy-target="mail-text">내용 복사</button>' +
      '<a class="btn btn-outline" href="' + mailto + '">메일 앱 다시 열기</a></div>' +
      '<p class="small muted mt-2">신청만으로 상담 일정이 확정되거나 세무업무 위임계약이 체결되는 것은 아닙니다. 메일을 실제로 보내셔야 접수됩니다.</p></div>';
    btn.disabled = false;
    result.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.location.href = mailto;
  });
  form.addEventListener('input', function (e) { if (e.target.name) setErr(e.target.name, ''); });
  form.addEventListener('change', function (e) { if (e.target.name) setErr(e.target.name, ''); });
})();
