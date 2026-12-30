/* 첫 화면: 시연 시작 스위치. 영상은 film.js에 있다 */
(function () {
  'use strict';
  const { esc, $ } = window.UI;

  /* ---------- 시연 시작 스위치 ----------
   * 누르면 손잡이가 넘어가 켜지고, 그다음 시연으로 넘어간다. 새 탭으로 열 때는 끼어들지 않는다. */
  const start = $('#start');
  start.addEventListener('click', e => {
    if (start.classList.contains('on')) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault(); start.classList.add('on'); setTimeout(() => start.click(), 420);
  });
  window.addEventListener('pageshow', () => start.classList.remove('on'));

  /* ---------- 만든 사람 ---------- */
  const me = window.MODUON || {};
  if (me.maker || me.email || me.github) {
    const safe = /^https?:\/\//.test(me.github || '') ? me.github : '';
    $('#contact').innerHTML = `${me.maker ? `만든 사람 ${esc(me.maker)}` : ''}${me.email ? `<a href="mailto:${esc(me.email)}">${esc(me.email)}</a>` : ''}${safe ? `<a href="${esc(safe)}">코드 보기</a>` : ''}`;
    $('#contact').hidden = false;
  }
})();
