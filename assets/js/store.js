/*
 * 상태 보관소
 *
 * 원본 데이터는 건드리지 않습니다. 담당자가 한 일은 '고친 기록'으로 쌓고, 볼 때마다 원본에 겹쳐 점검을 다시 돌립니다.
 * 그래서 스위치는 '완료'를 눌러서가 아니라, 고친 기록이 점검을 통과해야 켜집니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'), require('./data.js'));
  else root.ModuStore = factory(root.ModuRules, root.ModuData);
})(typeof self !== 'undefined' ? self : this, function (R, D) {
  'use strict';
  const KEY = 'moduon.v1';
  const copy = x => JSON.parse(JSON.stringify(x));
  const fresh = () => ({ v: 1, day: D.today, set: '2026-2', values: null, patches: [], sent: {}, answers: {}, log: [] });

  /* 고친 기록을 원본에 겹친다 */
  function apply(units, patches) {
    const at = no => units[no - 1];
    patches.forEach(p => {
      const u = at(p.unit); if (!u) return;
      const e = p.entry && u.spend.find(x => x.id === p.entry);
      if (p.t === 'approve' && e) e.approval = p.date;
      else if (p.t === 'evidence' && e) e.evidence = true;
      else if (p.t === 'void') u.spend = u.spend.filter(x => x.id !== p.entry);
      else if (p.t === 'splitOk') u.spend.forEach(x => { if (p.entries.includes(x.id)) x.splitOk = true; });
      else if (p.t === 'report') u.report = { on: p.date, total: p.total };
      else if (p.t === 'sign') { const t = u.talks.find(x => x.n === p.n); if (t) t.signed = true; }
      else if (p.t === 'book') u.talks.push({ n: u.talks.length + 1, date: p.date, done: false, signed: false });
      else if (p.t === 'pledge') u.pledge = { ethics: p.date, vat: p.date };
    });
    return units;
  }

  function create(storage, clock) {
    let s = fresh(), cache = null, listeners = [];
    const time = clock || (() => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); });
    try {
      const raw = storage && storage.getItem(KEY);
      if (raw) { const x = JSON.parse(raw); if (x && x.v === 1 && x.day === D.today && Array.isArray(x.patches) && R.RULESETS[x.set]) s = Object.assign(fresh(), x); }
    } catch (e) { /* 날짜가 바뀌었거나 저장된 값을 읽지 못하면 처음 상태로 시작한다 */ }
    const save = () => { try { storage && storage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장이 막힌 곳에서도 화면은 그대로 돈다 */ } };
    const changed = () => { cache = null; save(); listeners.forEach(f => f()); };
    const note = (who, what, more) => s.log.unshift(Object.assign({ date: D.today, time: time(), who, what }, more));

    const values = () => Object.assign({}, R.RULESETS[s.set].values, s.values || {});
    function view() {
      if (cache) return cache;
      const units = apply(copy(D.units), s.patches);
      const V = values();
      const res = R.checkAll(units, V, D.today);
      const off = new Set(res.issues.map(x => x.unit));
      const inquiries = D.inquiries.map(q => s.answers[q.id] ? Object.assign({}, q, { reply: s.answers[q.id].text, now: true }) : q);
      cache = { units, V, issues: res.issues, by: res.by, off, on: units.length - off.size, inquiries, open: inquiries.filter(q => !q.reply) };
      return cache;
    }

    return {
      today: D.today, view, values,
      get state() { return s; },
      setInfo: () => R.RULESETS[s.set],
      isEdited: () => !!(s.values && Object.keys(s.values).length),
      onChange: f => { listeners.push(f); },

      /* 고친 기록을 넣고 점검을 다시 돌린다. 켜졌는지와 남은 이유를 돌려준다 */
      fix(p, what) {
        const before = view();
        const wasOff = before.off.has(p.unit);
        const team = D.units[p.unit - 1].team;
        s.patches.push(p);
        note('담당자', what, { unit: p.unit });
        cache = null;
        const left = view().by[p.unit];
        const lit = wasOff && !left.length;
        note('점검', lit ? `${team} 다시 점검, 이상 없음` : left.length ? `${team} 다시 점검, ${left.length}건 남음` : `${team} 다시 점검, 이상 없음`, { unit: p.unit, lit });
        changed();
        return { lit, left, all: view().on === view().units.length };
      },
      send(issue, text) {
        s.sent[issue.key] = { text, time: time() };
        note('담당자', `${D.units[issue.unit - 1].team}에 보완 요청 보냄: ${issue.short}`, { unit: issue.unit });
        changed();
      },
      unsend(key) { delete s.sent[key]; changed(); },
      answer(id, text) {
        const q = D.inquiries.find(x => x.id === id);
        s.answers[id] = { text, time: time() };
        note('담당자', `${D.units[q.unit - 1].team} 문의에 답변 보냄`, { unit: q.unit });
        changed();
      },
      useSet(id) {
        if (!R.RULESETS[id] || (id === s.set && !s.values)) return;
        s.set = id; s.values = null;
        note('담당자', `점검 기준을 ${R.RULESETS[id].name}로 바꿈`);
        changed();
      },
      editRules(diff) {
        const base = R.RULESETS[s.set].values, next = {};
        Object.keys(diff).forEach(k => { if (diff[k] !== base[k]) next[k] = diff[k]; });
        s.values = Object.keys(next).length ? next : null;
        note('담당자', s.values ? `점검 기준 ${Object.keys(next).length}개를 고침` : '점검 기준을 처음 값으로 되돌림');
        changed();
      },
      /* 저장하기 전에 몇 명이 걸리는지 미리 본다 */
      preview(diff) {
        const units = apply(copy(D.units), s.patches);
        const res = R.checkAll(units, Object.assign({}, R.RULESETS[s.set].values, diff), D.today);
        const off = new Set(res.issues.map(x => x.unit));
        return { on: units.length - off.size, off, issues: res.issues };
      },
      note(who, what, more) { note(who, what, more); changed(); },
      reset() { s = fresh(); changed(); }
    };
  }
  return { create, apply, KEY };
});
