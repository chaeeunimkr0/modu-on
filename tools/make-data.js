/*
 * 가상 데이터 만들기: node tools/make-data.js
 *
 * 팀명, 아이템, 금액, 일자는 시연을 위해 구성한 가상의 정보입니다. 같은 씨앗값을 쓰기 때문에 다시 돌려도 결과가 같습니다.
 * 아래 seeds에 심은 실수 여섯 건과 문의 한 건 말고는 점검에 걸리는 것이 없어야 합니다.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('../assets/js/rules.js');

const TODAY = '2026-11-25';
let seed = 20261125;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[int(0, a.length - 1)];
const plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const weekday = s => { const d = new Date(s).getUTCDay(); return d > 0 && d < 6; };
const between = (a, b) => { for (;;) { const d = plus(a, int(0, R.gap(a, b))); if (weekday(d)) return d; } };

const TEAMS = `달팽이금고|자투리 돈을 모으는 저축 앱
모과장부|골목 가게 매출 장부
새벽정산|배달 매장 정산 금액 대조
도토리셈|어린이 용돈 교육
물결송금|외국인 근로자 해외송금 비교
반딧불보험|하루 단위 보험 추천
까치영수증|종이 영수증 자동 정리
느티나무연금|1인 사업자 노후 자금 계산
조약돌투자|소액 투자 공부 모임
두레통장|모임 회비 관리
단비대출|대출 조건 비교와 상환 계획
솔잎세금|프리랜서 세금 예상
징검다리신용|금융 이력이 짧은 사람의 신용 쌓기
수수깡계약|소상공인 계약서 보관과 알림
모래시계월급|월급날 전 급여 계산
콩나물가계|1인 가구 가계부
바람개비카드|카드 혜택 자동 선택
호미거래|농산물 직거래 대금 보관
나침반청약|청약 일정과 자금 계획
물레지갑|여러 은행 계좌 모아 보기
돌담알림|금융사기 문자 판별
우물모금|동네 가게 후원 모금
고래상환|학자금 상환 계획
별밤구독|새는 구독료 찾기
참깨결제|시장 상인용 간편 결제
마중물보증|보증금 반환 확인
구름창고|작은 쇼핑몰 재고와 자금 흐름
푸른식탁|식당 식재료 구매 자금 예측
산들환전|여행 환전 시점 안내
토란기부|기부금 사용 내역 공개
볏짚공구|공동구매 대금 정산
하늘자리|공유 공간 보증금 관리
오솔길상속|상속 절차와 서류 안내
다람쥐적금|목표별 적금 나누기
가온명세|급여명세서 자동 작성
여울자산|부부 공동 자산 관리
나루수출|소규모 수출 대금 확인
노을청구|고령자 보험 청구 안내
들꽃데이터|흩어진 금융 데이터 모으기
소나기알바|단기 근로 급여 정산
봄동장보기|장보기 예산 관리
잔디후불|후불 결제 한도 관리
먹구름예보|가게 현금 부족 예보
책갈피장학|장학금 찾기
온돌월세|월세 납부와 관리비 정산
한뼘풀이|주식 용어 풀이
자갈길창구|이동이 어려운 사람의 은행 업무 예약
풀잎탄소|탄소 배출 기록과 녹색금융 신청
메아리상담|금융 상담 기록 요약
실타래규정|법인카드 사용 규칙 관리
너울환율|소규모 무역 환율 알림
보름달계|동네 계모임 안전 관리
쪽빛확인|비대면 본인확인 보조
누룽지매출|식당 매출 예측
솟대공시|공시 자료 쉬운 말 요약
억새경매|중고 장비 경매 대금 보관
고드름이체|자동이체 실패 알림
미나리견적|창업 비용 견적 비교
아람목록|디지털 자산 목록 정리
시냇물배당|배당 일정 관리`.split('\n').map(s => s.split('|'));

const FIELDS = ['결제', '보험', '자산관리', '금융규제', '개발', '마케팅', '투자유치', '데이터'];

/* 지출 틀: 비목, 내용, 사용처, 결제 방식, 최소·최대 금액(천 원) */
const T = [
  ['지급수수료', '도메인 등록', '웹자리 호스팅', '온라인', 18, 38],
  ['지급수수료', '서버 이용료', '웹자리 호스팅', '온라인', 33, 96],
  ['지급수수료', '설문 도구 이용료', '물음표 설문', '온라인', 39, 88],
  ['지급수수료', '문자 발송료', '한줄 문자', '온라인', 22, 77],
  ['지급수수료', '상표 출원 수수료', '글씨 특허사무소', '현장', 180, 320],
  ['지급수수료', '규제 자문료', '바른길 법률상담', '현장', 220, 440],
  ['재료구입비', '시제품 부품 묶음', '너트와볼트 상사', '현장', 60, 290],
  ['재료구입비', '카드 단말 시험 부품', '너트와볼트 상사', '현장', 110, 380],
  ['재료구입비', '안내물 시안 인쇄', '한가람 인쇄소', '현장', 45, 180],
  ['외주용역비', '로고 디자인', '세모 스튜디오', '온라인', 150, 420],
  ['외주용역비', '사용자 조사 정리', '귀담아 리서치', '현장', 200, 460],
  ['외주용역비', '화면 디자인 외주', '두물 디자인', '현장', 240, 480],
  ['문헌구입비', '금융 규제 해설서', '글밭 서점', '현장', 28, 62],
  ['문헌구입비', '시장 보고서 구입', '숫자읽기 자료실', '온라인', 77, 240],
  ['여비·회의비', '사용자 인터뷰 교통비', '철도 승차권', '현장', 24, 92],
  ['여비·회의비', '팀 회의 다과', '모퉁이 카페', '현장', 14, 46],
  ['여비·회의비', '회의실 대관', '빈의자 공유공간', '온라인', 30, 95],
  ['여비·회의비', '박람회 참관 교통비', '철도 승차권', '현장', 38, 97]
];

const row = (id, date, t, amount, more) => Object.assign({ id, date, cat: t[0], item: t[1], vendor: t[2], pay: t[3], amount, status: 'used', evidence: true, approval: null }, more);

/* 심어 둔 실수 */
const seeds = {
  28: u => { u.spend.push({ id: 'p1', date: '2026-11-27', cat: '외주용역비', item: '화면 디자인 외주', vendor: '두물 디자인', pay: '현장', amount: 620000, status: 'planned', evidence: false, approval: null }); },
  9:  u => { u.talks[2].signed = false; },
  16: u => { u.spend.push({ id: 's1', date: '2026-11-19', cat: '지급수수료', item: '설문 도구 이용료', vendor: '물음표 설문', pay: '온라인', amount: 80000, status: 'used', evidence: false, approval: null }); },
  43: u => {
    u.spend.push({ id: 's1', date: '2026-11-17', cat: '외주용역비', item: '화면 디자인 1차', vendor: '세모 스튜디오', pay: '온라인', amount: 450000, status: 'used', evidence: true, approval: null });
    u.spend.push({ id: 's2', date: '2026-11-19', cat: '외주용역비', item: '화면 디자인 2차', vendor: '세모 스튜디오', pay: '온라인', amount: 380000, status: 'used', evidence: true, approval: null });
  },
  35: u => { u.report = { on: '2026-11-24', total: 1248000 }; },
  52: u => { u.talks = u.talks.slice(0, 2).concat([{ n: 3, date: '2026-11-27', done: false, signed: false }]); }
};

function make(no) {
  const u = { no, team: TEAMS[no - 1][0], item: TEAMS[no - 1][1], mentor: Math.ceil(no / 3), pledge: { ethics: '2026-10-' + int(20, 26), vat: '2026-10-' + int(20, 26) }, spend: [], talks: [], report: { on: null, total: 0 } };
  /* 멘토링: 네 번 가운데 마지막 한 번은 다음 주에 잡혀 있기도 하다 */
  const start = plus('2026-10-19', int(0, 4));
  for (let n = 1; n <= 4; n++) {
    let d = plus(start, (n - 1) * 10 + int(0, 3));
    while (!weekday(d)) d = plus(d, 1);
    if (n === 4 && rnd() < 0.42) { d = pick(['2026-11-26', '2026-11-27', '2026-11-30']); }
    const done = d <= TODAY;
    u.talks.push({ n, date: d, done, signed: done });
  }
  /* 집행 */
  const target = [28, 43].includes(no) ? int(850, 1050) * 1000 : int(1050, 1880) * 1000;
  const bag = T.slice().sort(() => rnd() - 0.5);
  let sum = 0, k = 0;
  if (no % 5 === 2 && no !== 52) {                 // 사전승인을 제대로 받은 큰 지출
    const d = between('2026-11-05', '2026-11-20');
    const a = int(520, 760) * 1000;
    u.spend.push(row('a' + ++k, d, T[11], a, { approval: plus(d, -int(2, 5)) })); sum += a;
  }
  for (const t of bag) {
    if (u.spend.some(e => e.vendor === t[2])) continue;
    if ((no === 28 && t[2] === '두물 디자인') || (no === 16 && t[2] === '물음표 설문') || (no === 43 && t[2] === '세모 스튜디오')) continue;
    const a = int(t[4], t[5]) * 1000;
    if (sum + a > target) continue;
    const d = between('2026-10-28', TODAY);
    const small = t[3] === '현장' && a < 100000;
    u.spend.push(row('r' + ++k, d, t, a, { evidence: small ? rnd() < 0.35 : true })); sum += a;
    if (k >= 8) break;
  }
  if (no === 35) {                                   // 합계를 1,284,000원으로 맞춘다
    u.spend = [
      row('r1', '2026-10-30', T[0], 27000), row('r2', '2026-11-03', T[10], 430000), row('r3', '2026-11-06', T[1], 66000),
      row('r4', '2026-11-11', T[5], 385000), row('r5', '2026-11-13', T[14], 58000, { evidence: false }), row('r6', '2026-11-18', T[13], 187000),
      row('r7', '2026-11-20', T[8], 131000)
    ];
  }
  if (no === 27) u.spend[1].amount += 13000;            // 다른 팀과 합계가 우연히 같아지지 않게
  if (seeds[no]) seeds[no](u);
  u.spend.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  if (!u.report.on && no !== 27 && (no % 10 === 4 || no % 10 === 7 || no === 1 || no === 30 || no === 60)) {
    if (!u.spend.some(e => e.status === 'planned')) u.report = { on: '2026-11-' + int(23, 25), total: R.total(u) };
  }
  u.spend.forEach((e, i) => { e.id = String(i + 1); });
  return u;
}

const units = TEAMS.map((_, i) => make(i + 1));
const mentors = Array.from({ length: 20 }, (_, i) => ({ no: i + 1, field: FIELDS[i % FIELDS.length] }));

const inquiries = [
  { id: 'q6', unit: 17, at: '2026-11-25', time: '09:12', text: '회의 때 화면을 보여 줄 태블릿을 활동자금으로 살 수 있나요? 30만 원대입니다.', reply: null },
  { id: 'q5', unit: 22, at: '2026-11-24', time: '15:40', text: '9만 5천 원짜리 부품을 매장에서 샀는데 영수증을 따로 내야 하나요?', reply: '매장에서 결제한 10만 원 미만 지출은 카드 승인내역으로 갈음합니다. 따로 내실 서류는 없습니다.', rule: 'evidence' },
  { id: 'q4', unit: 6, at: '2026-11-23', time: '11:05', text: '남은 활동자금은 마감 뒤에 써도 되나요?', reply: '활동자금은 11월 30일까지 쓸 수 있고, 이후에는 카드가 정지되고 잔액이 사라집니다.', rule: 'until' },
  { id: 'q3', unit: 58, at: '2026-11-20', time: '14:22', text: '보고서는 몇 시까지 내면 되나요?', reply: '창업활동보고서와 사업계획서는 12월 1일 13시까지 집행 증빙과 함께 내 주세요.', rule: 'report' },
  { id: 'q2', unit: 12, at: '2026-11-19', time: '10:31', text: '디자인 외주비가 58만 원인데 먼저 결제하고 나중에 말씀드려도 되나요?', reply: '1건 50만 원을 넘는 지출은 결제 전에 승인을 받아야 합니다. 견적서를 먼저 보내 주세요.', rule: 'approval' },
  { id: 'q1', unit: 39, at: '2026-11-18', time: '16:48', text: '멘토링은 몇 번까지 받아야 하나요?', reply: '책임멘토링은 최소 4회를 기준으로 봅니다. 남은 일정은 담당 멘토와 정한 뒤 알려 주세요.', rule: 'count' }
];

/* 심은 것만 걸리는지 확인한다 */
const res = R.checkAll(units, R.RULESETS['2026-2'].values, TODAY);
const got = res.issues.map(x => x.unit + ':' + x.rule).sort().join(' ');
const want = ['16:online', '28:approval', '35:match', '43:split', '52:count', '9:sign'].sort().join(' ');
if (got !== want) { console.error('심은 실수와 다릅니다\n  나온 것:', got, '\n  기대한 것:', want); process.exit(1); }
if (R.checkLoad(units, R.RULESETS['2026-2'].values).length) throw new Error('멘토 배정이 기준을 넘습니다');

const line = u => '    ' + JSON.stringify(u);
const out = `/* 가상 데이터. 팀명, 아이템, 금액, 일자는 시연을 위해 구성한 가상의 정보이며, 실제 기업·기관·개인과 관련이 없습니다.
 * tools/make-data.js로 만들었습니다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ModuData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return {
  today: '${TODAY}',
  budget: 'cap',
  mentors: ${JSON.stringify(mentors)},
  units: [
${units.map(line).join(',\n')}
  ],
  inquiries: [
${inquiries.map(q => '    ' + JSON.stringify(q)).join(',\n')}
  ]
  };
});
`;
fs.writeFileSync(path.join(__dirname, '../assets/js/data.js'), out);
const rows = units.reduce((n, u) => n + u.spend.length, 0);
console.log('참여자', units.length, '지출', rows, '집행 합계', R.won(units.reduce((n, u) => n + R.total(u), 0)), '보고서 접수', units.filter(u => u.report.on).length,
  '4회 완료', units.filter(u => u.talks.filter(t => t.done).length >= 4).length, '걸린 것', got);
