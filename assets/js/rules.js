/*
 * 모두on 규칙 점검기
 *
 * 화면과 떨어진 순수 함수만 모았습니다. 브라우저와 Node가 같은 파일을 씁니다.
 * 금액과 기한은 코드에 박지 않고 RULESETS 표에서 읽습니다.
 * 기준이 바뀌면 표의 값만 고치면 됩니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ModuRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- 근거 문서 ---------- */
  const DOCS = {
    fund: '2기 창업활동자금 안내자료(일반·기술), 창업진흥원 공지, 2026.10.7',
    notice: '2차 통합 모집공고, 중소벤처기업부, 2026.8.20',
    fund1: '1기 창업활동자금 안내책자의 합산 원칙',
    first: '1차 추진계획의 책임멘토링 횟수, 중소벤처기업부',
    org27: '2027년 멘토기관 모집공고, 중소벤처기업부, 2026.12',
    plus: '2027년 확대 계획 발표, 정책브리핑, 2026.12.10',
    desk: '운영 담당자가 정하는 내부 기준'
  };

  /* 기준을 어디까지 확인했는지. 화면에 그대로 보여 준다. */
  const VERIFY = {
    official: '공식 발표에서 확인',
    secondary: '해설 자료로 확인, 원문 대조 전',
    demo: '시연을 위해 정한 값',
    pending: '2027년 지침 공개 전, 2기 값 유지'
  };

  /* ---------- 규칙 목록 ---------- */
  const RULES = [
    { id: 'evidence', group: '집행', name: '건별 증빙 기준 금액', key: 'evidenceFrom', type: 'won', tail: '이상', doc: 'fund', verify: 'secondary',
      say: '1건 {v} 이상이면 건별 증빙을 냅니다. 매장에서 쓴 그 아래 금액은 카드 승인내역으로 갈음합니다.' },
    { id: 'online', group: '집행', name: '온라인 결제 증빙', key: 'online', type: 'bool', on: '금액과 관계없이 필요', off: '따로 보지 않음', doc: 'fund', verify: 'secondary',
      say: '온라인 결제는 금액과 관계없이 건별로 증빙합니다.' },
    { id: 'approval', group: '집행', name: '사전승인 기준 금액', key: 'approvalOver', type: 'won', tail: '초과', doc: 'fund', verify: 'secondary',
      say: '1건이 {v}을 넘으면 결제하기 전에 멘토기관 승인을 받습니다.' },
    { id: 'cap', group: '집행', name: '활동자금 한도', key: 'cap', type: 'won', tail: '까지', doc: 'notice', verify: 'official',
      say: '한 명이 {v}까지 쓸 수 있습니다. 결제 예정 금액까지 더해 봅니다.' },
    { id: 'until', group: '집행', name: '활동자금 사용 마감', key: 'until', type: 'date', doc: 'fund', verify: 'secondary',
      say: '{v}까지 쓸 수 있습니다. 지나면 카드가 정지되고 잔액이 사라집니다.' },
    { id: 'split', group: '집행', name: '나눠 결제로 보는 기간', key: 'splitDays', type: 'num', unit: '일 안', doc: 'fund1', verify: 'demo',
      say: '같은 곳에 {v}일 안에 나눠 낸 금액을 합쳐 사전승인 기준과 견줍니다. 합쳐 보는 원칙은 1기 안내책자에 있고, 기간은 임의로 정했습니다.' },
    { id: 'device', group: '집행', name: '개인용 전자기기 구입', key: 'device', type: 'bool', on: '금액과 관계없이 불가', off: '따로 보지 않음', doc: 'fund', verify: 'secondary',
      say: '노트북, 태블릿, 모니터, 스마트워치, 이어폰, 휴대전화 등은 살 수 없습니다.' },
    { id: 'cash', group: '집행', name: '상품권 등 환금성 물품', key: 'cash', type: 'bool', on: '불가', off: '따로 보지 않음', doc: 'fund', verify: 'secondary',
      say: '상품권, 기프트카드, 포인트 충전, 귀금속은 집행할 수 없습니다.' },
    { id: 'asset', group: '집행', name: '자산성 물품 구입 한도', key: 'assetMax', type: 'won', tail: '까지', doc: 'fund', verify: 'secondary',
      say: '{v}을 넘는 장비는 살 수 없고 빌려 씁니다. 그 이하는 자산 보유 서약서를 받고 삽니다.' },
    { id: 'pledge', group: '서류', name: '서약서 제출 마감', key: 'pledgeDue', type: 'date', doc: 'fund', verify: 'secondary',
      say: '청렴·윤리 서약서와 부가세 미환급 서약서를 {v}까지 냅니다.' },
    { id: 'report', group: '서류', name: '보고서·사업계획서 마감', key: 'reportDue', type: 'date', time: '13시', doc: 'fund', verify: 'secondary',
      say: '창업활동보고서와 사업계획서를 집행 증빙과 함께 {v} 13시까지 냅니다.' },
    { id: 'match', group: '서류', name: '보고서 금액 대조', key: 'match', type: 'bool', on: '집행 합계와 같아야 함', off: '따로 보지 않음', doc: 'desk', verify: 'demo',
      say: '창업활동보고서에 적은 금액이 실제 집행 합계와 같은지 봅니다.' },
    { id: 'sign', group: '멘토링', name: '멘토링 보고서 서명', key: 'sign', type: 'bool', on: '멘토와 참여자 모두 필요', off: '따로 보지 않음', doc: 'desk', verify: 'demo',
      say: '멘토링 보고서는 다음 라운드 평가 자료로 쓰입니다. 서명이 빠진 보고서를 찾습니다.' },
    { id: 'count', group: '멘토링', name: '책임멘토링 최소 횟수', key: 'mentoringMin', type: 'num', unit: '회', doc: 'first', verify: 'secondary',
      say: '마친 횟수와 잡아 둔 일정을 더해 {v}회에 모자라는지 봅니다. 1차 기준이라 차수마다 확인해야 합니다.' },
    { id: 'load', group: '멘토링', name: '멘토 한 명이 맡는 참여자', key: 'mentees', type: 'num', unit: '명까지', doc: 'org27', verify: 'demo',
      say: '책임멘토 한 명이 참여자를 {v}명까지 맡는지 봅니다.' }
  ];
  const RULE = Object.fromEntries(RULES.map(r => [r.id, r]));

  /* ---------- 연도·차수별 기준표 ---------- */
  const second = {
    evidenceFrom: 100000, online: true, approvalOver: 500000, cap: 2000000, until: '2026-11-30', splitDays: 3,
    device: true, cash: true, assetMax: 500000, pledgeDue: '2026-10-27', reportDue: '2026-12-01', match: true,
    sign: true, mentoringMin: 4, mentees: 3
  };
  const RULESETS = {
    '2026-2': { id: '2026-2', name: '2026년 2기', scope: '일반·기술트랙 1라운드', values: second, note: '' },
    '2027': {
      id: '2027', name: '2027년 예고', scope: '세부 지침 공개 전',
      values: Object.assign({}, second, { cap: 5000000 }),
      announced: { cap: ['plus', 'official'], mentees: ['org27', 'secondary'] },   // 2027년에 이미 발표된 값: [근거, 확인 상태]
      note: '창업활동자금 500만 원과 멘토 한 명당 세 명 기준만 발표됐습니다. 나머지는 지침이 나올 때까지 2기 값을 그대로 두었습니다.'
    }
  };
  /* 규칙 하나의 근거와 확인 상태를 기준표에 맞춰 돌려준다 */
  function basis(ruleId, setId) {
    const r = RULE[ruleId];
    if (setId === '2027') {
      const a = RULESETS['2027'].announced[r.key];
      return a ? { doc: DOCS[a[0]], verify: VERIFY[a[1]], level: a[1] } : { doc: DOCS[r.doc], verify: VERIFY.pending, level: 'pending' };
    }
    return { doc: DOCS[r.doc], verify: VERIFY[r.verify], level: r.verify };
  }

  /* ---------- 시연용 날짜 ----------
   * 가상 데이터는 2026-11-25를 오늘로 두고 만들었다. clock.js가 접속한 날에 맞춰 모든 날짜를 같은 날수만큼 옮긴다.
   * REAL은 옮기기 전, 곧 실제 2기의 마감일이다. */
  const BASE = '2026-11-25', REAL = { pledgeDue: second.pledgeDue, until: second.until, reportDue: second.reportDue };
  let offset = 0;
  const plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
  const move = s => plus(s, offset);
  const now = () => move(BASE);
  const setToday = iso => { offset = Math.round((Date.parse(iso) - Date.parse(BASE)) / 864e5); Object.values(RULESETS).forEach(x => Object.keys(REAL).forEach(k => { x.values[k] = move(REAL[k]); })); };
  /* 연도 없이 적힌 날짜는 오늘과 가장 가까운 해로 본다 */
  const near = (m, d) => { const t = now(), md = '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); return [-1, 0, 1].map(k => (Number(t.slice(0, 4)) + k) + md).filter(x => !isNaN(Date.parse(x))).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(t)) - Math.abs(Date.parse(b) - Date.parse(t)))[0] || t.slice(0, 4) + md; };
  const pad = n => String(n).padStart(2, '0');
  const moveText = s => offset ? String(s).replace(/(\d{1,2})월 (\d{1,2})일/g, (_, m, d) => day(move('2026-' + pad(m) + '-' + pad(d)))) : s;

  /* ---------- 표기 ---------- */
  const won = n => Number(n).toLocaleString('ko-KR') + '원';
  const man = n => (n && n % 10000 === 0) ? (n / 10000).toLocaleString('ko-KR') + '만 원' : won(n);
  const day = s => { const p = s.split('-'); return Number(p[1]) + '월 ' + Number(p[2]) + '일'; };
  const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
  /* 받침에 따라 조사를 고른다: josa('태블릿', '은', '는') → '태블릿은' */
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };

  const DEVICE = /(노트북|데스크톱|모니터|태블릿|스마트워치|이어폰|휴대전화|휴대폰|스마트폰)/;
  const PART = /(거치대|케이스|필름|임차|대여|렌탈)/;
  const CASH = /(상품권|기프트|포인트\s?충전|귀금속|골드바)/;

  /* 규칙 설명에 지금 값을 채운다 */
  const say = (r, V) => r.say.replace('{v}', r.type === 'won' ? man(V[r.key]) : r.type === 'date' ? day(V[r.key]) : V[r.key]);

  /* ---------- 지출 한 줄 ---------- */
  function checkRow(e, R) {
    const out = [];
    const text = e.item + ' ' + (e.vendor || '');
    const add = (rule, short, reason, due) => out.push({ rule, short, reason, due });
    if (R.cash && CASH.test(text)) add('cash', '환금성 물품', `${josa(e.item, '은', '는')} 집행할 수 없는 품목입니다.`, e.date);
    if (R.device && DEVICE.test(text) && !PART.test(text)) add('device', '개인용 전자기기', `${josa(e.item, '은', '는')} 금액과 관계없이 살 수 없는 품목입니다.`, e.date);
    if (e.asset && e.amount > R.assetMax) add('asset', '자산 구입 한도 초과', `${man(R.assetMax)}을 넘는 장비는 살 수 없습니다. 빌리는 방법을 안내해야 합니다.`, e.date);
    if (e.date > R.until) add('until', '사용 마감 뒤 결제', `사용 마감인 ${day(R.until)}이 지난 결제입니다.`, R.until);
    if (out.length) return out;                           // 쓸 수 없는 지출이면 증빙은 따지지 않는다
    if (e.amount > R.approvalOver && (!e.approval || e.approval > e.date)) {
      add('approval', '사전승인 없음', `1건 ${man(R.approvalOver)}을 넘는 지출은 결제 전에 승인이 필요합니다.`, e.date);
    }
    if (e.status !== 'planned' && !e.evidence) {
      if (R.online && e.pay === '온라인') add('online', '온라인 결제 증빙 없음', '온라인 결제는 금액과 관계없이 증빙이 필요합니다.', R.reportDue);
      else if (e.amount >= R.evidenceFrom) add('evidence', '증빙 없음', `${man(R.evidenceFrom)} 이상 지출은 건별 증빙이 필요합니다.`, R.reportDue);
    }
    return out;
  }

  /* 나눠 결제: 같은 곳에 며칠 안에 나눠 낸 금액을 합쳐 본다 */
  function findSplit(rows, R) {
    const found = [];
    const small = rows.filter(e => e.amount <= R.approvalOver && !e.splitOk && !e.approval);
    const by = {};
    small.forEach(e => { (by[e.vendor] = by[e.vendor] || []).push(e); });
    Object.values(by).forEach(list => {
      list.sort((a, b) => a.date < b.date ? -1 : 1);
      for (let i = 0; i < list.length; i++) {
        const near = list.slice(i).filter(e => gap(list[i].date, e.date) <= R.splitDays);
        if (near.length > 1 && sum(near, e => e.amount) > R.approvalOver) { found.push(near); break; }
      }
    });
    return found;
  }

  const used = u => u.spend.filter(e => e.status !== 'planned');
  const total = u => sum(used(u), e => e.amount);

  /* ---------- 참여자 한 명 ---------- */
  function checkUnit(u, R, today) {
    const out = [];
    const push = (rule, ref, short, reason, due, extra) =>
      out.push(Object.assign({ key: [u.no, rule, ref].join(':'), unit: u.no, rule, group: RULE[rule].group, ref, short, reason, due }, extra));

    u.spend.forEach(e => checkRow(e, R).forEach(x => push(x.rule, e.id, x.short, x.reason, x.due, { entry: e.id, amount: e.amount })));

    findSplit(u.spend, R).forEach(list => {
      const s = sum(list, e => e.amount);
      push('split', list[0].id, '나눠 결제 확인',
        `${list[0].vendor}에 ${list.map(e => `${day(e.date)} ${won(e.amount)}`).join(', ')}을 냈습니다. 합치면 ${won(s)}으로 사전승인 기준을 넘습니다.`,
        R.reportDue, { entries: list.map(e => e.id), amount: s });
    });

    const planned = u.spend.filter(e => e.status === 'planned');
    const all = total(u) + sum(planned, e => e.amount);
    if (all > R.cap) {
      const p = planned[planned.length - 1];
      push('cap', 'all', p ? '잔액보다 큰 결제 예정' : '한도 초과',
        p ? `남은 금액은 ${won(Math.max(0, R.cap - total(u)))}인데 ${day(p.date)}에 ${won(p.amount)} 결제가 예정돼 있습니다.`
          : `집행 합계 ${won(all)}이 한도 ${won(R.cap)}을 넘습니다.`,
        p ? p.date : R.until, { entry: p && p.id, amount: p ? p.amount : all });
    }

    if (today > R.pledgeDue) {
      const miss = [!u.pledge.ethics && '청렴·윤리 서약서', !u.pledge.vat && '부가세 미환급 서약서'].filter(Boolean);
      if (miss.length) push('pledge', 'doc', '서약서 미제출', `${miss.join(', ')}가 없습니다. 마감은 ${day(R.pledgeDue)}이었습니다.`, R.pledgeDue);
    }
    if (today > R.reportDue && !u.report.on) push('report', 'doc', '보고서 미제출', `창업활동보고서 마감인 ${day(R.reportDue)}이 지났습니다.`, R.reportDue);
    if (R.match && u.report.on && u.report.total !== total(u)) {
      push('match', 'doc', '보고서 금액 불일치',
        `보고서에는 ${won(u.report.total)}, 집행 합계는 ${won(total(u))}입니다. ${won(Math.abs(u.report.total - total(u)))} 차이가 납니다.`, R.reportDue,
        { amount: total(u), diff: Math.abs(u.report.total - total(u)) });
    }

    if (R.sign) {
      u.talks.filter(t => t.done && !t.signed).forEach(t =>
        push('sign', String(t.n), '멘토링 보고서 서명 빠짐', `${t.n}회차(${day(t.date)}) 멘토링 보고서에 서명이 없습니다.`, R.reportDue, { talk: t.n }));
    }
    const done = u.talks.filter(t => t.done).length;
    const booked = u.talks.filter(t => !t.done && t.date <= R.reportDue).length;
    if (done + booked < R.mentoringMin) {
      push('count', 'talk', '멘토링 횟수 부족',
        `책임멘토링을 ${done}회 마쳤고 ${booked ? `잡힌 일정은 ${booked}회입니다` : '잡힌 일정이 없습니다'}. ${R.mentoringMin}회를 채우려면 ${R.mentoringMin - done - booked}회가 더 필요합니다.`,
        R.until, { need: R.mentoringMin - done - booked });
    }
    return out;
  }

  /* ---------- 전체 ---------- */
  function checkAll(units, R, today) {
    const issues = [], by = {};
    units.forEach(u => { const x = checkUnit(u, R, today); by[u.no] = x; issues.push(...x); });
    issues.sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.unit < b.unit ? -1 : 1);
    return { issues, by };
  }
  function checkLoad(units, R) {
    const n = {};
    units.forEach(u => { n[u.mentor] = (n[u.mentor] || 0) + 1; });
    return Object.keys(n).filter(m => n[m] > R.mentees).map(m => ({ mentor: Number(m), count: n[m] }));
  }

  /* ---------- 숫자 대조 ----------
   * 보내기 전 문장에 적힌 금액과 날짜가 기록과 같은지 본다.
   * AI가 쓴 문장이든 사람이 고친 문장이든 똑같이 거친다. */
  function numbers(text) {
    const amount = new Set(), date = new Set();
    let t = String(text).replace(/(\d{1,2})월\s*(\d{1,2})일/g, (_, m, d) => { date.add(`${+m}월 ${+d}일`); return ' '; });
    t = t.replace(/([\d,]+(?:\.\d+)?)\s*만\s*(?:([\d,]+)\s*)?원/g, (_, a, b) => { amount.add(Math.round(parseFloat(a.replace(/,/g, '')) * 10000) + (b ? +b.replace(/,/g, '') : 0)); return ' '; });
    t.replace(/([\d,]{3,})\s*원/g, (_, a) => { amount.add(+a.replace(/,/g, '')); return ' '; });
    return { amount, date };
  }
  function compareNumbers(base, text) {
    const a = numbers(base), b = numbers(text), out = [];
    b.amount.forEach(x => { if (!a.amount.has(x)) out.push(`기록에 없는 금액: ${won(x)}`); });
    b.date.forEach(x => { if (!a.date.has(x)) out.push(`기록에 없는 날짜: ${x}`); });
    return out;
  }

  return { DOCS, VERIFY, RULES, RULE, RULESETS, REAL, setToday, now, move, moveText, near, basis, say, checkRow, checkUnit, checkAll, checkLoad, findSplit, compareNumbers, numbers, used, total, won, man, day, gap, sum, josa };
});
