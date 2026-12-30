/* 실행: node --test   (Node 18 이상, 설치할 것 없음) */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../assets/js/rules.js');
const D = require('../assets/js/data.js');
const T = require('../assets/js/text.js');
const S = require('../assets/js/samples.js');
const C = require('./check.js');
const Store = require('../assets/js/store.js');
const Reader = require('../assets/js/reader.js');

const V = R.RULESETS['2026-2'].values;
const row = o => Object.assign({ id: '1', date: '2026-11-12', item: '시험 지출', vendor: '시험 상사', pay: '현장', amount: 50000, status: 'used', evidence: true, approval: null }, o);
const rules = e => R.checkRow(row(e), V).map(x => x.rule);

test('경계값: 10만 원 미만 매장 결제는 증빙이 없어도 된다', () => {
  assert.deepEqual(rules({ amount: 99999, evidence: false }), []);
  assert.deepEqual(rules({ amount: 100000, evidence: false }), ['evidence']);
});
test('온라인 결제는 금액이 적어도 증빙이 필요하다', () => {
  assert.deepEqual(rules({ pay: '온라인', amount: 1000, evidence: false }), ['online']);
});
test('경계값: 딱 50만 원은 사전승인이 필요 없고, 1원이라도 넘으면 필요하다', () => {
  assert.deepEqual(rules({ amount: 500000 }), []);
  assert.deepEqual(rules({ amount: 500001 }), ['approval']);
});
test('결제한 뒤에 받은 승인은 사전승인이 아니다', () => {
  assert.deepEqual(rules({ amount: 600000, approval: '2026-11-12' }), []);
  assert.deepEqual(rules({ amount: 600000, approval: '2026-11-13' }), ['approval']);
});
test('전자기기는 걸리지만 거치대와 임차는 걸리지 않는다', () => {
  assert.deepEqual(rules({ item: '발표용 태블릿' }), ['device']);
  assert.deepEqual(rules({ item: '태블릿 거치대' }), []);
  assert.deepEqual(rules({ item: '노트북 임차료' }), []);
});
test('상품권은 증빙이 있어도 쓸 수 없다', () => assert.deepEqual(rules({ item: '모바일 상품권' }), ['cash']));
test('사용 마감 날은 되고 다음 날부터 안 된다', () => {
  assert.deepEqual(rules({ date: '2026-11-30' }), []);
  assert.deepEqual(rules({ date: '2026-12-01' }), ['until']);
});
test('나눠 결제: 같은 곳, 3일 안, 합쳐서 50만 원을 넘을 때만 걸린다', () => {
  const two = (d, v, a) => R.findSplit([row({ amount: 300000 }), row({ id: '2', date: d, vendor: v || '시험 상사', amount: a || 300000 })], V).length;
  assert.equal(two('2026-11-15'), 1);
  assert.equal(two('2026-11-16'), 0);
  assert.equal(two('2026-11-13', '다른 상사'), 0);
  assert.equal(two('2026-11-13', '시험 상사', 200000), 0);
});

test('가상 데이터: 심어 둔 실수 여섯 건만 정확히 걸린다', () => {
  const r = C.seeded();
  assert.deepEqual([r.want, r.found, r.extra], [6, 6, 0]);
});
test('무작위로 실수 2,800개를 심어도 그 실수만 찾는다', () => {
  for (const seed of [1, 2, 3, 4]) { const r = C.planted(700, seed); assert.deepEqual([r.tried, r.found, r.extra], [700, 700, 0], `씨앗값 ${seed}: ${r.missed}`); }
});
test('가상 데이터의 모양: 60명, 멘토 20명, 한 명당 세 팀', () => {
  assert.equal(D.units.length, 60); assert.equal(D.mentors.length, 20);
  assert.equal(new Set(D.units.map(u => u.team)).size, 60);
  assert.deepEqual(R.checkLoad(D.units, V), []);
  D.units.forEach(u => assert.ok(R.total(u) <= V.cap, u.team));
});

test('요청 문안과 AI 예시에 적힌 숫자는 모두 기록에 있다', () => {
  const issues = R.checkAll(D.units, V, D.today).issues;
  assert.equal(issues.length, 6);
  issues.forEach(x => { const base = T.request(x, D.units[x.unit - 1], V), ai = S.AI_DRAFTS[`${x.unit}:${x.rule}`]; assert.ok(ai, x.short); assert.deepEqual(R.compareNumbers(base, ai), []); });
});
test('숫자 대조: 금액과 날짜가 달라지면 잡고, 표기만 다르면 넘어간다', () => {
  const base = '11월 27일 620,000원';
  assert.deepEqual(R.compareNumbers(base, '11월 27일에 62만 원을'), []);
  assert.deepEqual(R.compareNumbers(base, '11월 27일 260,000원'), ['기록에 없는 금액: 260,000원']);
  assert.deepEqual(R.compareNumbers(base, '11월 28일 620000원'), ['기록에 없는 날짜: 11월 28일']);
  assert.deepEqual(R.compareNumbers('1만 5,000원', '15,000원'), []);
});

test('고친 기록이 점검을 통과해야 스위치가 켜진다', () => {
  const s = Store.create(null, () => '09:00');
  assert.equal(s.view().on, 54);
  assert.equal(s.fix({ t: 'report', unit: 35, date: D.today, total: 1248000 }, '틀린 금액').lit, false);
  assert.equal(s.fix({ t: 'report', unit: 35, date: D.today, total: 1284000 }, '맞는 금액').lit, true);
  assert.equal(s.fix({ t: 'approve', unit: 28, entry: '9', date: '2026-11-28' }, '결제 뒤 승인').lit, false);
  const e = s.view().issues.find(x => x.unit === 28).entry;
  assert.equal(s.fix({ t: 'approve', unit: 28, entry: e, date: '2026-11-25' }, '사전승인').lit, true);
  s.fix({ t: 'book', unit: 52, date: '2026-11-30' }, '일정'); s.fix({ t: 'sign', unit: 9, n: 3 }, '서명');
  const x16 = s.view().issues.find(x => x.unit === 16), x43 = s.view().issues.find(x => x.unit === 43);
  s.fix({ t: 'evidence', unit: 16, entry: x16.entry }, '증빙');
  assert.equal(s.fix({ t: 'splitOk', unit: 43, entries: x43.entries }, '확인').all, true);
  assert.equal(D.units[27].spend.find(x => x.status === 'planned').approval, null, '원본 데이터는 바뀌지 않아야 한다');
});
test('상태를 저장했다가 그대로 불러온다', () => {
  const box = {}, storage = { getItem: k => box[k] || null, setItem: (k, v) => { box[k] = v; } };
  const a = Store.create(storage, () => '09:00'); a.fix({ t: 'sign', unit: 9, n: 3 }, '서명'); a.useSet('2027');
  const b = Store.create(storage, () => '09:01'); assert.equal(b.view().on, 55); assert.equal(b.view().V.cap, 5000000);
  box[Store.KEY] = '{깨진 값'; assert.equal(Store.create(storage).view().on, 54);
});
test('기준을 바꾸면 저장하기 전에 몇 명이 걸리는지 미리 센다', () => {
  const s = Store.create(null, () => '09:00'), p = s.preview(Object.assign({}, V, { approvalOver: 300000 }));
  assert.ok(p.off.size > 6); assert.equal(s.view().off.size, 6);
});

test('문의: 근거가 있으면 기준을 찾고, 없으면 없다고 한다', () => {
  const want = { '태블릿을 사도 되나요?': 'device', '전자영수증도 되나요?': 'evidence', '외주비를 두 번에 나눠서 내도 되나요?': 'split', '60만 원짜리 장비를 살 수 있나요?': 'asset', '잔액은 어떻게 되나요?': 'until' };
  for (const q in want) assert.equal(T.findBasis(q, V).rule, want[q], q);
  ['해외 출장비도 되나요?', '주차비는요?', '팀원 식비를 써도 되나요?', '멘토링 장소는 어디인가요?'].forEach(q => assert.equal(T.findBasis(q, V).found, false, q));
});
test('제출 문서: 빠진 항목, 섞인 팀 이름, 다른 금액을 찾는다', () => {
  const bad = id => { const d = S.DOCS.find(x => x.id === id), u = D.units[d.unit - 1]; return T.checkDoc(d.text(u), u, D.units, V).filter(x => x.state !== 'ok').map(x => x.name); };
  assert.deepEqual(bad('gap'), ['수익 모델', '실행 일정', '사용 날짜']);
  assert.deepEqual(bad('mixed'), ['팀 이름', '집행 합계']);
  assert.deepEqual(bad('clean'), []);
});
test('표 붙여넣기: 엑셀 표와 CSV를 모두 읽고, 못 읽은 줄을 알려 준다', () => {
  const p = T.parseRows(S.PASTE); assert.equal(p.rows.length, 10); assert.equal(p.bad.length, 0);
  assert.equal(new Set(T.checkRows(p.rows, V).flatMap(x => x.entries)).size, 6);
  const q = T.parseRows('금액,날짜,내용\n"1,200,000",11/12,서버\n없음'); assert.equal(q.rows[0].amount, 1200000); assert.equal(q.bad.length, 1);
});
test('주간 보고의 합계는 기록을 직접 더한 값과 같다', () => {
  const s = Store.create(null, () => '09:00'), w = T.weekly(s.view(), s.state, D.today);
  let all = 0, week = 0; D.units.forEach(u => u.spend.forEach(e => { if (e.status === 'planned') return; all += e.amount; if (e.date >= '2026-11-19' && e.date <= '2026-11-25') week += e.amount; }));
  assert.equal(w.all, all); assert.equal(w.weekAmount, week); assert.ok(T.weeklyText(w, D.units).includes(R.won(all)));
});
test('파일 읽기: 글자 파일은 읽고, 읽지 못하는 형식은 이유를 말한다', async () => {
  const buf = s => { const b = Buffer.from(s); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  assert.equal(await Reader.read('a.txt', buf('구름창고')), '구름창고');
  await assert.rejects(Reader.read('a.pdf', buf('%PDF-1.7')), /PDF는 읽지 못합니다/);
  await assert.rejects(Reader.read('a.txt', buf('')), /빈 파일/);
});

test('날짜: 언제 접속해도 심어 둔 여섯 건만 걸리고, 예시 글의 날짜도 기록과 맞는다', () => {
  const load = f => { const p = require.resolve(f); delete require.cache[p]; return require(f); };
  const start = Date.parse('2026-12-20');
  for (let i = 0; i < 400; i++) {
    const today = new Date(start + i * 864e5).toISOString().slice(0, 10);
    const R2 = load('../assets/js/rules.js'), D2 = load('../assets/js/data.js');
    require('../assets/js/clock.js')(R2, D2, today);
    const T2 = load('../assets/js/text.js'), S2 = load('../assets/js/samples.js'), C2 = load('./check.js'), V2 = R2.RULESETS['2026-2'].values;
    const c = C2.seeded(); assert.deepEqual([c.found, c.extra], [6, 0], today);
    const p = C2.planted(14, i + 1); assert.deepEqual([p.found, p.extra], [14, 0], today);
    R2.checkAll(D2.units, V2, today).issues.forEach(x => assert.deepEqual(R2.compareNumbers(T2.request(x, D2.units[x.unit - 1], V2), S2.AI_DRAFTS[`${x.unit}:${x.rule}`]), [], today));
    const bad = id => { const d = S2.DOCS.find(x => x.id === id), u = D2.units[d.unit - 1]; return T2.checkDoc(d.text(u), u, D2.units, V2).filter(x => x.state !== 'ok').length; };
    assert.deepEqual(['gap', 'mixed', 'clean'].map(bad), [3, 2, 0], today);
    const r = T2.parseRows(S2.PASTE).rows; assert.equal(new Set(T2.checkRows(r, V2).flatMap(x => x.entries)).size, 6, today);
    assert.equal(R2.gap(today, V2.until), 5);
  }
});
