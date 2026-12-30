/* 접속한 날을 오늘로 삼고, 가상 데이터의 지출일, 멘토링 일정, 마감일을 함께 옮긴다.
 * 그래서 언제 열어도 활동자금 사용 마감 5일 전 상황으로 보인다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else { const d = new Date(), p = n => String(n).padStart(2, '0'); factory(root.ModuRules, root.ModuData, d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())); }
})(typeof self !== 'undefined' ? self : this, function (R, D, today) {
  'use strict';
  R.setToday(today);
  const m = s => s && R.move(s);
  D.today = today;
  D.units.forEach(u => {
    u.pledge.ethics = m(u.pledge.ethics); u.pledge.vat = m(u.pledge.vat); u.report.on = m(u.report.on);
    u.spend.forEach(e => { e.date = m(e.date); e.approval = m(e.approval); });
    u.talks.forEach(t => { t.date = m(t.date); });
  });
  D.inquiries.forEach(q => { q.at = m(q.at); q.reply = q.reply && R.moveText(q.reply); });
});
