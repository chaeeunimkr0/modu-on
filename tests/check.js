/*
 * 스스로 점검
 *
 * 1) 가상 데이터에 심어 둔 실수 여섯 건만 정확히 걸리는지
 * 2) 깨끗한 참여자에게 실수를 아무렇게나 심어도 그 실수만 걸리는지
 * 시험 코드에서만 씁니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../assets/js/rules.js'), require('../assets/js/data.js'));
  else root.ModuCheck = factory(root.ModuRules, root.ModuData);
})(typeof self !== 'undefined' ? self : this, function (R, D) {
  'use strict';
  const V = R.RULESETS['2026-2'].values;
  const SEEDED = { 28: 'approval', 52: 'count', 9: 'sign', 16: 'online', 35: 'match', 43: 'split' };
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const rows = D.units.reduce((n, u) => n + u.spend.length, 0);

  function seeded() {
    const res = R.checkAll(D.units, V, D.today);
    const want = Object.keys(SEEDED);
    const found = want.filter(no => (res.by[no] || []).some(x => x.rule === SEEDED[no])).length;
    const loops = 20, t = now();
    for (let i = 0; i < loops; i++) R.checkAll(D.units, V, D.today);
    return { want: want.length, found, extra: res.issues.length - found, rows, ms: (now() - t) / loops };
  }

  const add = (u, o) => u.spend.push(Object.assign({ id: 'x' + u.spend.length, date: R.move('2026-11-24'), cat: '지급수수료', item: '시험 지출', vendor: '시험 상사', pay: '현장', amount: 50000, status: 'used', evidence: true, approval: null }, o));
  /* 심는 실수 열네 가지: [걸려야 할 규칙, 심는 방법]. 심을 자리가 없으면 false */
  const KINDS = [
    ['online', (u, r) => { const l = u.spend.filter(e => e.pay === '온라인'); if (!l.length) return false; l[r(l.length)].evidence = false; }],
    ['evidence', (u, r) => { const l = u.spend.filter(e => e.pay === '현장' && e.amount >= V.evidenceFrom); if (!l.length) return false; l[r(l.length)].evidence = false; }],
    ['approval', (u, r) => { add(u, { amount: V.approvalOver + 1000 + r(50) * 1000 }); }],
    ['approval', (u, r) => { add(u, { amount: V.approvalOver + 1000 + r(50) * 1000, approval: R.move('2026-11-25') }); }],
    ['split', (u, r) => { add(u, { date: R.move('2026-11-19'), amount: 260000 + r(20) * 1000 }); add(u, { date: R.move('2026-11-20'), amount: 260000 + r(20) * 1000 }); }],
    ['device', (u, r) => { add(u, { item: ['태블릿', '중고 노트북', '보조 모니터', '무선 이어폰'][r(4)], amount: 90000 + r(90) * 1000 }); }],
    ['cash', (u, r) => { add(u, { item: ['모바일 상품권', '기프트카드', '포인트 충전'][r(3)], amount: 30000 + r(50) * 1000 }); }],
    ['asset', (u, r) => { add(u, { item: '시험용 장비', asset: true, amount: V.assetMax + 1000 + r(50) * 1000 }); }],
    ['until', (u, r) => { add(u, { date: R.move('2026-12-0' + (1 + r(9))) }); }],
    ['cap', (u) => { const left = V.cap - R.total(u) - R.sum(u.spend.filter(e => e.status === 'planned'), e => e.amount); add(u, { date: R.move('2026-11-27'), status: 'planned', amount: left + 1000, approval: R.move('2026-11-20') }); }],
    ['match', (u, r) => { u.report = { on: R.move('2026-11-25'), total: R.total(u) + (r(2) ? 1 : -1) * (1 + r(90)) * 1000 }; }],
    ['sign', (u, r) => { const l = u.talks.filter(t => t.done); l[r(l.length)].signed = false; }],
    ['count', (u) => { u.talks = u.talks.slice(0, V.mentoringMin - 1); }],
    ['pledge', (u, r) => { u.pledge[r(2) ? 'ethics' : 'vat'] = null; }]
  ];

  function planted(n, seed) {
    let s = (seed || 7) >>> 0;
    const r = k => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor(s / 4294967296 * k); };
    const clean = D.units.filter(u => !SEEDED[u.no] && !u.report.on && R.total(u) < V.cap - 600000);
    let tried = 0, found = 0, extra = 0; const missed = [], t = now();
    for (let i = 0; tried < n && i < n * 5; i++) {
      const kind = KINDS[i % KINDS.length], u = JSON.parse(JSON.stringify(clean[r(clean.length)]));
      if (kind[1](u, r) === false) continue;
      tried++;
      const got = R.checkUnit(u, V, D.today);
      if (got.some(x => x.rule === kind[0])) found++; else missed.push(kind[0]);
      extra += got.filter(x => x.rule !== kind[0]).length;
    }
    return { tried, found, extra, missed, kinds: KINDS.length, ms: now() - t };
  }
  return { seeded, planted, SEEDED, rows };
});
