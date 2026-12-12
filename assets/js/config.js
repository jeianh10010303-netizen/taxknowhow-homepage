/*!
 * 택스노하우 사이트 설정
 * FORM_ENDPOINT 가 비어 있으면 상담 신청은 메일(mailto)로 작성됩니다.
 * Google Forms 연결 방법:
 *  1) 구글 폼을 만들고 '미리 채워진 링크 받기'로 각 문항의 entry.숫자 를 확인합니다.
 *  2) FORM_ENDPOINT 에 https://docs.google.com/forms/d/e/폼ID/formResponse 를 넣습니다.
 *  3) FORM_FIELDS 에 각 항목의 entry.숫자 를 넣습니다.
 */
window.TKH_CONFIG = {
  SITE_URL: 'https://www.taxknowhow.co.kr',
  OFFICE: {
    name: '제이앤에이치세무회계',
    nameEn: 'J&H Tax & Accounting',
    brand: '택스노하우',
    ceo: '한명숙',
    zip: '12063',
    address: '경기도 남양주시 진접읍 경복대로 202, 비에스빌딩 4층 405호',
    tel: '031-544-5780',
    fax: '031-527-5781',
    email: 'mshan@taxknow.net'
  },
  FORM_ENDPOINT: '',
  FORM_FIELDS: {
    name: '',
    phone: '',
    topic: '',
    time: '',
    message: ''
  },
  MAIL_TO: 'mshan@taxknow.net'
};
