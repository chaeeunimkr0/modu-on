/*
 * 글 만들기와 글 점검
 *
 * 요청 문안, 문의 답변, 주간 보고, 제출 문서 점검, 멘토링 메모 정리를 맡습니다.
 * 모두 AI 없이 돌아가는 기본 문안이고, 금액과 날짜는 기록에서만 가져옵니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.ModuText = factory(root.ModuRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  const { won, man, day, sum, josa } = R;
  const DAY = 864e5;
  const add = (s, n) => new Date(Date.parse(s) + n * DAY).toISOString().slice(0, 10);
  const week = s => '일월화수목금토'[new Date(s).getUTCDay()];

  /* ---------- 보완 요청 문안 ---------- */
  function request(issue, u, V) {
    const e = issue.entry && u.spend.find(x => x.id === issue.entry);
    const hello = `안녕하세요, ${u.team} 팀. 모두의 창업 운영 담당자입니다.`;
    const bye = '궁금한 점은 이 메시지에 답해 주세요. 감사합니다.';
    const before = add(issue.due, -1);
    const what = e ? `${day(e.date)} '${e.item}' ${won(e.amount)}` : '';
    const body = {
      approval: () => `${e.status === 'planned' ? `${day(e.date)}에 결제할 예정인` : `${day(e.date)}에 결제한`} '${e.item}' ${won(e.amount)}은 1건 ${man(V.approvalOver)}을 넘어서 결제 전에 승인이 필요합니다.\n\n${e.status === 'planned'
        ? `견적서와 작업 내용을 ${day(before)}까지 보내 주세요. 검토한 뒤 결제 예정일 전에 답을 드리겠습니다. 결제는 승인 안내를 받은 다음에 해 주세요.`
        : '승인을 받지 않고 결제한 까닭과 견적서를 보내 주세요. 확인한 뒤 다음 절차를 안내드리겠습니다.'}`,
      online: () => `${what} 결제 건의 증빙이 아직 없습니다. 온라인 결제는 금액이 적어도 건별 증빙이 필요합니다.\n\n주문 내역이나 전자영수증 가운데 하나를 ${day(add(issue.due, -4))}까지 보내 주세요.`,
      evidence: () => `${what} 결제 건의 증빙이 아직 없습니다. ${man(V.evidenceFrom)} 이상 지출은 건별 증빙이 필요합니다.\n\n영수증이나 세금계산서를 ${day(add(issue.due, -4))}까지 보내 주세요.`,
      split: () => {
        const list = u.spend.filter(x => issue.entries.includes(x.id));
        return `${list[0].vendor}에 ${list.map(x => `${day(x.date)} ${won(x.amount)}`).join(', ')}을 결제하셨습니다. 같은 용도라면 합친 금액 ${won(issue.amount)}을 기준으로 보기 때문에 확인이 필요합니다.\n\n두 결제가 서로 다른 작업인지, 계약서나 견적서와 함께 ${day(add(issue.due, -4))}까지 알려 주세요. 잘못을 따지려는 것이 아니라 정산에서 문제가 되지 않게 미리 확인하려는 것입니다.`;
      },
      match: () => `보내 주신 창업활동보고서의 집행 금액은 ${won(u.report.total)}인데, 카드 집행 기록의 합계는 ${won(issue.amount)}입니다. ${won(Math.abs(u.report.total - issue.amount))} 차이가 납니다.\n\n집행 내역과 견주어 보시고, 고친 보고서를 ${day(add(issue.due, -4))}까지 다시 보내 주세요.`,
      sign: () => { const t = u.talks.find(x => x.n === issue.talk); return `${day(t.date)}에 진행한 ${t.n}회차 멘토링 보고서에 서명이 빠져 있습니다. 이 보고서는 다음 라운드 평가 자료로 쓰입니다.\n\n멘토와 참여자 서명을 모두 넣어 ${day(add(issue.due, -4))}까지 다시 보내 주세요.`; },
      count: () => { const done = u.talks.filter(t => t.done).length, booked = u.talks.filter(t => !t.done); return `책임멘토링은 최소 ${V.mentoringMin}회를 기준으로 봅니다. 지금까지 ${done}회를 마쳤고 ${booked.length ? `${booked.map(t => day(t.date)).join(', ')}에 ${booked.length}회가 잡혀 있어` : '잡힌 일정이 없어'} ${issue.need}회가 더 필요합니다.\n\n담당 멘토에게도 함께 알리겠습니다. ${day(issue.due)} 전에 가능한 시간을 두 개 알려 주시면 바로 일정을 잡겠습니다.`; },
      cap: () => `${issue.reason}\n\n결제하기 전에 금액을 줄이거나 다른 지출을 조정해야 합니다. 바뀐 계획을 ${day(before)}까지 알려 주세요.`,
      pledge: () => `${issue.reason}\n\n서명한 서약서를 오늘 안에 보내 주세요.`,
      report: () => `${issue.reason}\n\n지금 바로 제출해 주시고, 어려운 사정이 있다면 답장으로 알려 주세요.`
    };
    const other = () => `${what} 결제 건을 확인했습니다. ${issue.reason}\n\n결제를 취소할 수 있는지 먼저 확인해 주세요. 결과를 알려 주시면 다음 절차를 안내드리겠습니다.`;
    return `${hello}\n\n${(body[issue.rule] || other)()}\n\n${bye}`;
  }

  /* ---------- 문의에 맞는 기준 찾기 ---------- */
  /* 낱말은 띄어쓰기 뒤에서 시작할 때만 찾는다. '출장비'에서 '장비'를 찾으면 엉뚱한 답이 되기 때문이다.
   * 앞에 다른 말이 붙어도 뜻이 같은 낱말에는 *를 붙였다. 예: '전자영수증'의 '영수증' */
  const FAQ = [
    { rule: 'device', words: ['*태블릿', '*노트북', '*모니터', '*이어폰', '*스마트워치', '*휴대폰', '*휴대전화', '*핸드폰', '*컴퓨터', '*전자기기'],
      say: () => '개인용 전자기기는 금액과 관계없이 활동자금으로 살 수 없습니다. 빌려 쓰는 것이 가능한지는 확인한 뒤 다시 안내드리겠습니다.' },
    { rule: 'cash', words: ['*상품권', '*기프트카드', '*기프티콘', '포인트 충전', '귀금속'], say: () => '상품권이나 기프트카드, 포인트 충전처럼 현금으로 바꿀 수 있는 물품은 활동자금으로 살 수 없습니다.' },
    { rule: 'split', words: ['나눠', '나누어', '*분할', '쪼개', '두 번에', '여러 번에'], say: V => `같은 용도의 지출은 나눠 결제해도 합친 금액으로 봅니다. 합쳐서 ${man(V.approvalOver)}을 넘으면 결제하기 전에 승인을 받아 주세요.` },
    { rule: 'approval', words: ['*사전승인', '승인을', '승인이', '승인은', '승인 ', '먼저 결제', '결제부터', '*견적서', '*외주비', '*외주용역비'], say: V => `1건 ${man(V.approvalOver)}을 넘는 지출은 결제 전에 승인을 받아야 합니다. 견적서와 작업 내용을 먼저 보내 주세요.` },
    { rule: 'evidence', words: ['*영수증', '*증빙', '*승인내역', '*세금계산서'], say: V => `매장에서 결제한 ${man(V.evidenceFrom)} 미만 지출은 카드 승인내역으로 갈음합니다. ${man(V.evidenceFrom)} 이상이거나 온라인으로 결제했다면 건별 증빙을 내 주세요.` },
    { rule: 'until', words: ['남은 돈', '남은 활동자금', '남은 자금', '잔액', '언제까지 쓸', '언제까지 써', '언제까지 사용', '마감 뒤에', '마감이 지나', '12월에 써', '12월에 쓰', '이월', '못 쓴', '못 쓰면'], say: V => `활동자금은 ${day(V.until)}까지 쓸 수 있습니다. 이후에는 카드가 정지되고 잔액이 사라집니다.` },
    { rule: 'report', words: ['*보고서', '*사업계획서', '몇 시까지', '제출 마감', '제출 기한'], say: V => `창업활동보고서와 사업계획서는 ${day(V.reportDue)} 13시까지 집행 증빙과 함께 내 주세요.` },
    { rule: 'count', words: ['*멘토링은 몇', '*멘토링 몇', '*멘토링 횟수', '*멘토링을 몇', '*멘토링은 꼭', '*멘토링 최소'], say: V => `책임멘토링은 최소 ${V.mentoringMin}회를 기준으로 봅니다. 남은 일정은 담당 멘토와 정한 뒤 알려 주세요.` },
    { rule: 'sign', words: ['서명', '사인을', '도장'], say: () => '멘토링 보고서에는 멘토와 참여자 서명이 모두 있어야 합니다. 빠진 서명을 넣어 다시 보내 주세요.' },
    { rule: 'asset', words: ['장비', '*프린터', '*촬영장비', '*실험장비', '카메라', '기계를'], say: V => `${man(V.assetMax)}을 넘는 장비는 살 수 없고 빌려 써야 합니다. 필요한 장비와 기간을 알려 주시면 확인해 드리겠습니다.` },
    { rule: 'cap', words: ['얼마까지', '한도가', '한도는', '총 얼마', '지원금이 얼마', '활동자금이 얼마', '활동자금은 얼마'], say: V => `창업활동자금은 한 명당 ${man(V.cap)}까지입니다.` },
    { rule: 'pledge', words: ['*서약서'], say: V => `청렴·윤리 서약서와 부가세 미환급 서약서를 모두 내야 합니다. 마감은 ${day(V.pledgeDue)}입니다.` }
  ];
  function findBasis(q, V) {
    const t = ' ' + String(q).replace(/\s+/g, ' ');
    const has = w => w[0] === '*' ? t.includes(w.slice(1)) : t.includes(' ' + w);
    const hit = FAQ.map((f, i) => ({ f, i, words: f.words.filter(has) })).filter(x => x.words.length)
      .map(x => Object.assign(x, { score: sum(x.words, w => w.length) - x.i * 0.01 })).sort((a, b) => b.score - a.score);
    if (!hit.length) return { found: false, text: '문의하신 내용은 지금 가진 기준에서 근거를 찾지 못했습니다. 확인한 뒤 다시 안내드리겠습니다.' };
    return { found: true, rule: hit[0].f.rule, words: hit[0].words, text: hit[0].f.say(V), also: hit.slice(1, 3).map(x => x.f.rule) };
  }
  const reply = (team, text) => `안녕하세요, ${team} 팀. 모두의 창업 운영 담당자입니다.\n\n${text}\n\n더 궁금한 점은 이 메시지에 답해 주세요. 감사합니다.`;

  /* ---------- 제출 문서 점검 ---------- */
  const DOC_ITEMS = ['문제 인식', '해결 방안', '목표 고객', '수익 모델', '실행 일정', '활동자금 사용 내역'];
  const tight = s => s.replace(/[\s·.,:()\[\]<>「」\-_/]/g, '');
  function checkDoc(text, u, units, V, items) {
    const lines = String(text).split(/\r?\n/);
    const names = (items || DOC_ITEMS).filter(Boolean);
    const at = names.map(n => lines.findIndex(l => { const t = tight(l); return t.length > 0 && t.length <= tight(n).length + 6 && t.includes(tight(n)); }));
    const marks = at.filter(i => i >= 0).sort((a, b) => a - b);
    const part = i => lines.slice(i + 1, marks.find(m => m > i) || lines.length).join('\n');
    const out = names.map((name, k) => {
      if (at[k] < 0) return { name, state: 'missing', note: '항목을 찾지 못했습니다.' };
      const n = tight(part(at[k])).length;
      return n < 20 ? { name, state: 'empty', note: n ? `제목 아래 내용이 ${n}자뿐입니다.` : '제목만 있고 내용이 비어 있습니다.' } : { name, state: 'ok', note: `${n.toLocaleString('ko-KR')}자` };
    });
    const others = units.filter(x => x.no !== u.no && text.includes(x.team)).map(x => x.team);
    if (others.length) out.push({ name: '팀 이름', state: 'warn', note: `다른 팀 이름이 적혀 있습니다: ${others.slice(0, 3).join(', ')}` });
    else out.push(text.includes(u.team) ? { name: '팀 이름', state: 'ok', note: u.team } : { name: '팀 이름', state: 'warn', note: `팀 이름 ${josa(u.team, '을', '를')} 찾지 못했습니다.` });
    const m = /(합계|총액|총\s*집행액?|계)\s*[:：]?\s*([\d,]+(?:\.\d+)?)\s*(만\s*)?원/.exec(text);
    const total = R.total(u);
    if (!m) out.push({ name: '집행 합계', state: 'warn', note: '문서에서 집행 합계를 찾지 못했습니다.' });
    else {
      const v = Math.round(parseFloat(m[2].replace(/,/g, '')) * (m[3] ? 10000 : 1));
      out.push(v === total ? { name: '집행 합계', state: 'ok', note: won(v), total: v } : { name: '집행 합계', state: 'warn', note: `문서는 ${won(v)}, 집행 기록은 ${won(total)}입니다.`, total: v });
    }
    const k = names.findIndex(n => tight(n).includes('사용내역')), late = [];
    if (k >= 0 && at[k] >= 0) part(at[k]).replace(/(\d{1,2})월\s*(\d{1,2})일/g, (_, a, b) => { const d = R.near(a, b); if (d > V.until) late.push(`${+a}월 ${+b}일`); });
    if (late.length) out.push({ name: '사용 날짜', state: 'warn', note: `사용 마감인 ${day(V.until)} 뒤의 날짜가 있습니다: ${late.join(', ')}` });
    return out;
  }
  function docRequest(u, list, V, name) {
    const bad = list.filter(x => x.state !== 'ok');
    const say = x => x.state === 'missing' ? `${x.name}: 항목이 없습니다.` : `${x.name}: ${x.note}`;
    return `안녕하세요, ${u.team} 팀. 모두의 창업 운영 담당자입니다.\n\n보내 주신 ${name || '사업계획서'}를 확인했습니다. 아래 ${bad.length}가지를 고쳐서 ${day(add(V.reportDue, -4))}까지 다시 보내 주세요.\n\n${bad.map((x, i) => `${i + 1}. ${say(x)}`).join('\n')}\n\n나머지 항목은 그대로 두셔도 됩니다. 궁금한 점은 이 메시지에 답해 주세요. 감사합니다.`;
  }

  /* ---------- 멘토링 메모 정리 ----------
   * 줄 맨 앞 기호로 나눈다. - 이야기한 것, ! 막힌 점, > 다음까지 할 일, @ 다음 일정 */
  function memoParts(memo) {
    const p = { talk: [], stuck: [], todo: [], next: [] };
    String(memo).split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach(s => {
      const k = { '!': 'stuck', '>': 'todo', '@': 'next' }[s[0]] || 'talk';
      const t = s.replace(/^[-!>@•·]\s*/, ''); if (t) p[k].push(t);
    });
    return p;
  }
  function memoReport(memo, u, talk) {
    const p = memoParts(memo);
    const list = a => a.length ? a.map(s => `  - ${s}`).join('\n') : '  - (메모에 없음)';
    return `멘토링 보고서 초안\n\n참여자: ${u.team}\n회차와 날짜: ${talk.n}회차, ${day(talk.date)}\n담당: 책임멘토 ${String(u.mentor).padStart(2, '0')}\n\n1. 이야기한 내용\n${list(p.talk)}\n\n2. 막힌 점\n${list(p.stuck)}\n\n3. 다음까지 할 일\n${list(p.todo)}\n\n4. 다음 일정\n${list(p.next)}\n\n5. 멘토 의견\n  (멘토가 직접 적습니다)\n\n서명: 멘토            참여자            `;
  }

  /* ---------- 아침 브리핑 ---------- */
  const inDays = (today, d) => { const n = R.gap(today, d); return n < 0 ? `${-n}일 지남` : ['오늘', '내일', '모레'][n] || `${n}일 뒤`; };
  function brief(view, today) {
    const V = view.V, name = x => view.units[x.unit - 1].team, out = [];
    const soon = view.issues.filter(x => R.gap(today, x.due) <= 2), mid = view.issues.filter(x => R.gap(today, x.due) > 2 && x.due <= V.until), rest = view.issues.filter(x => !soon.includes(x) && !mid.includes(x));
    if (soon.length) {
      const x = soon[0], u = view.units[x.unit - 1], e = u.spend.find(s => s.id === x.entry);
      const more = soon.length > 1 ? ` 이만큼 급한 일이 ${soon.length - 1}건 더 있습니다.` : '';
      out.push({ when: '먼저', text: x.rule === 'approval' && e && e.status === 'planned' && R.gap(today, x.due) > 0
        ? `${josa(u.team, '이', '가')} ${inDays(today, x.due)} ${won(e.amount)}을 결제할 예정입니다. ${inDays(today, add(x.due, -1))}까지 견적서를 받아야 제때 승인할 수 있습니다.${more}`
        : `${name(x)}, ${x.short}. ${day(x.due)}까지입니다.${more}` });
    }
    if (mid.length) out.push({ when: '이어서', text: mid.length === 1 && mid[0].rule === 'count' ? `${name(mid[0])} 팀의 멘토링을 ${day(V.until)} 전에 ${mid[0].need}회 더 잡아야 합니다.` : `${day(V.until)}까지 확인할 일이 ${mid.length}건 있습니다: ${mid.slice(0, 4).map(name).join(', ')}${mid.length > 4 ? ' 등' : ''}` });
    if (rest.length) out.push({ when: '마감 전', text: `보고서 마감인 ${day(V.reportDue)} 13시 전까지 고칠 서류가 ${rest.length}건입니다: ${rest.slice(0, 5).map(name).join(', ')}${rest.length > 5 ? ' 등' : ''}` });
    if (view.open.length) out.push({ when: '답장', text: `답을 기다리는 문의가 ${view.open.length}건 있습니다: ${view.open.map(name).join(', ')}` });
    return out;
  }

  /* 자동 점검이 어디까지 했는지. 마지막 한 줄은 늘 담당자의 몫이다 */
  function autoRun(units, issues, sent) {
    const left = issues.filter(x => !(sent && sent[x.key])).length;
    return [
      { text: `지출 ${sum(units, u => u.spend.length)}건, 멘토링 ${sum(units, u => u.talks.length)}회 대조` },
      { text: `확인할 일 ${issues.length}건 발견` },
      { text: `요청 문안 ${issues.length}건 준비` },
      left ? { text: `담당자 확인 대기 ${left}건`, wait: true } : { text: '담당자 확인 완료' }
    ];
  }

  /* ---------- 주간 보고 ---------- */
  function weekly(view, state, today) {
    const from = add(today, -6), V = view.V;
    const inWeek = d => d >= from && d <= today;
    const rows = view.units.flatMap(u => R.used(u));
    const wk = rows.filter(e => inWeek(e.date));
    const talks = view.units.flatMap(u => u.talks.filter(t => t.done));
    const all = sum(rows, e => e.amount), cap = V.cap * view.units.length;
    const sent = Object.keys(state.sent).length + Object.keys(state.answers).length;
    const fixed = state.log.filter(l => l.lit).length;
    const planned = view.units.flatMap(u => u.spend.filter(e => e.status === 'planned').map(e => ({ u, e })));
    return {
      from, to: today, units: view.units.length, on: view.on, off: view.off.size,
      weekCount: wk.length, weekAmount: sum(wk, e => e.amount), all, rate: Math.round(all / cap * 1000) / 10, cap,
      talksWeek: talks.filter(t => inWeek(t.date)).length, talksAll: talks.length,
      four: view.units.filter(u => u.talks.filter(t => t.done).length >= V.mentoringMin).length,
      reports: view.units.filter(u => u.report.on).length, sent, fixed, issues: view.issues, open: view.open, planned, V
    };
  }
  /* 남은 일 옆에 붙일 금액. 금액이 어긋난 일은 차이를 적는다 */
  const size = x => x.diff ? ` (${won(x.diff)} 차이)` : x.amount ? ` (${won(x.amount)})` : '';
  function weeklyText(w, units) {
    const name = no => units[no - 1].team;
    const lines = [];
    lines.push(`「모두의 창업」 주간 운영 현황 (${day(w.from)} ~ ${day(w.to)})`, '');
    lines.push('□ 운영 현황', ` ○ 참여자 ${w.units}명 중 ${w.on}명 이상 없음, ${w.off}명 확인 필요`, ` ○ 책임멘토링 이번 주 ${w.talksWeek}회, 누적 ${w.talksAll}회 (${w.V.mentoringMin}회를 마친 참여자 ${w.four}명)`, ` ○ 창업활동보고서 접수 ${w.reports}건, 마감 ${day(w.V.reportDue)} 13시`, '');
    lines.push('□ 집행 현황', ` ○ 이번 주 ${w.weekCount}건, ${won(w.weekAmount)}`, ` ○ 누적 ${won(w.all)} (한도 ${won(w.cap)}의 ${w.rate}%)`, '');
    lines.push('□ 보완 현황', w.sent || w.fixed ? ` ○ 요청과 답변 ${w.sent}건 발송, 참여자 ${w.fixed}명 해결` : ' ○ 이번 주에 보낸 요청 없음');
    if (w.issues.length) { lines.push(` ○ 남은 확인 사항 ${w.issues.length}건`); w.issues.forEach(x => lines.push(`  - ${name(x.unit)}: ${x.short}${size(x)}, ${day(x.due)}까지`)); }
    else lines.push(' ○ 남은 확인 사항 없음');
    if (w.open.length) lines.push(` ○ 답변을 기다리는 문의 ${w.open.length}건`);
    lines.push('', '□ 다음 일정');
    w.planned.forEach(p => lines.push(` ○ ${day(p.e.date)} (${week(p.e.date)}) ${p.u.team} ${p.e.item} ${won(p.e.amount)} 결제 예정${p.e.approval ? ', 승인 완료' : ''}`));
    lines.push(` ○ ${day(w.V.until)} (${week(w.V.until)}) 창업활동자금 사용 마감`, ` ○ ${day(w.V.reportDue)} (${week(w.V.reportDue)}) 13시 창업활동보고서와 사업계획서 마감`);
    return lines.join('\n');
  }

  /* ---------- 표 붙여넣기 ---------- */
  const HEAD = { date: /^(날짜|일자|결제일|사용일)/, item: /^(내용|품목|적요|항목)/, vendor: /^(사용처|거래처|가맹점|업체)/, pay: /^(결제|방식|구분)/, amount: /^(금액|결제금액|사용금액|집행)/, evidence: /^(증빙|영수증)/, approval: /^(승인|사전승인)/ };
  function parseRows(text) {
    const lines = String(text).split(/\r?\n/).filter(l => l.trim());
    if (!lines.length) return { rows: [], bad: [] };
    const cut = l => l.includes('\t') ? l.split('\t') : l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    const clean = s => (s || '').trim().replace(/^"|"$/g, '');
    let col = { date: 0, item: 1, vendor: 2, pay: 3, amount: 4, evidence: 5, approval: 6 };
    const first = cut(lines[0]).map(clean);
    const named = {}; first.forEach((c, i) => { for (const k in HEAD) if (named[k] === undefined && HEAD[k].test(c)) { named[k] = i; break; } });
    const head = named.amount !== undefined && named.date !== undefined;
    if (head) { col = named; lines.shift(); }
    const rows = [], bad = [];
    lines.forEach((l, i) => {
      const c = cut(l).map(clean), g = k => col[k] === undefined ? '' : c[col[k]] || '';
      const d = /(?:(\d{4})\D+)?(\d{1,2})\D+(\d{1,2})/.exec(g('date'));
      const a = Number(g('amount').replace(/[^\d.-]/g, ''));
      if (!d || !a || a < 0) { bad.push({ line: i + (head ? 2 : 1), text: l }); return; }
      const iso = d[1] ? `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}` : R.near(d[2], d[3]);
      const ap = /(\d{1,2})\D+(\d{1,2})\s*$/.exec(g('approval'));
      const yes = s => /^(o|ㅇ|있음|제출|완료|y|yes|1|예)$/i.test(s);
      rows.push({ id: String(rows.length + 1), date: iso, item: g('item') || '내용 없음', vendor: g('vendor') || '사용처 없음', pay: /온라인|인터넷|PG|앱/i.test(g('pay')) ? '온라인' : '현장', amount: a, status: 'used', evidence: yes(g('evidence')),
        approval: ap ? R.near(ap[1], ap[2]) : null, asset: /(장비|프린터|카메라|기계)/.test(g('item')) });
    });
    return { rows, bad };
  }
  function checkRows(rows, V) {
    const list = rows.flatMap(e => R.checkRow(e, V).map(x => Object.assign({ entry: e.id, entries: [e.id] }, x)));
    R.findSplit(rows, V).forEach(g => list.push({ rule: 'split', entry: g[0].id, entries: g.map(e => e.id), short: '나눠 결제 확인', reason: `${g[0].vendor}에 나눠 낸 금액을 합치면 ${won(sum(g, e => e.amount))}입니다.` }));
    return list;
  }

  return { request, autoRun, brief, inDays, findBasis, reply, FAQ, DOC_ITEMS, checkDoc, docRequest, memoParts, memoReport, weekly, weeklyText, size, parseRows, checkRows, add, week };
});
