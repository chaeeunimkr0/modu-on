/* 60초 시연: 외주비 62만 원 한 건이 풀리는 과정을 따라간다 */
(function () {
  'use strict';
  const { $, ask, toast } = window.UI, Desk = window.Desk, R = window.ModuRules;
  const NO = 28;
  const key = () => { const x = Desk.store.view().by[NO][0]; return x && x.key; };
  const box = () => $('#panel .draft textarea');
  const type = v => { const t = box(); if (t) { t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); } };
  let right = '';
  const steps = [
    { on: '.board', title: '오늘 확인할 사람만 보여 줍니다', text: '참여자 60명을 모두 점검했습니다. 이상이 없는 54명은 접어 두고, 스위치가 꺼진 여섯 명만 꺼내 놓았습니다.', before: () => { Desk.close(); Desk.go('today', true); } },
    { on: '#t-list li:first-child', title: '가장 급한 일이 맨 위에 옵니다', text: '푸른식탁이 모레 외주비 62만 원을 결제할 예정인데 사전승인이 없습니다. 결제한 뒤에 알면 되돌리기 어렵습니다.', next: '자세히 보기' },
    { on: '#panel .basis', title: '왜 걸렸는지 기준과 근거가 함께 나옵니다', text: '기준마다 출처와 확인 상태를 적어 두었습니다. 담당자가 근거를 보고 판단할 수 있어야 하기 때문입니다.', before: () => Desk.open(NO) },
    { on: '#panel .draft', title: '요청 문안은 이미 써 두었습니다', text: '그대로 보내도 되고 고쳐 보내도 됩니다. 이번에는 금액을 일부러 틀리게 바꿔 보겠습니다.', next: '26만 원으로 바꿔 보기', before: () => { right = box() ? box().value : ''; } },
    { on: '#panel .draft', title: '기록과 다른 숫자를 알려 줍니다', text: 'AI가 쓴 글이든 사람이 고친 글이든, 보내기 전에 금액과 날짜를 기록과 한 번 더 맞춰 봅니다.', next: '되돌리고 보내기', before: () => type(right.replace('620,000원', '260,000원')) },
    { on: '#panel .fix', title: '답을 받으면 승인일을 적습니다', text: '견적서를 확인하고 승인하는 일은 담당자의 몫입니다. 도구가 대신 정하지 않습니다.', next: '승인 적고 다시 점검', before: () => { type(right); const x = Desk.store.view().by[NO][0]; if (x) Desk.store.send(x, right); } },
    { on: '#panel .who', wide: '.board', title: '점검을 통과하면 스위치가 켜집니다', text: '완료 단추를 눌러서가 아니라, 고친 기록으로 점검을 다시 돌려 통과했기 때문입니다.', before: () => { const f = $('#panel .fix'); if (f && key()) { f.requestSubmit ? f.requestSubmit() : f.querySelector('[type=submit]').click(); } } },
    { on: '#r-fix', title: '방금 한 일이 보고서에 들어갔습니다', text: '주간 보고의 숫자는 모두 기록에서 셉니다. 같은 표를 매주 다시 만들지 않아도 됩니다.', before: () => { Desk.close(); Desk.go('report', true); } },
    { on: '.sets', title: '기준이 바뀌면 표만 고칩니다', text: '2027년에는 활동자금이 500만 원으로 오를 예정입니다. 지침이 나오면 이 표의 값만 바꾸면 됩니다.', before: () => Desk.go('rules', true) },
    { on: '#t-list', title: '이제 직접 해 보세요', text: '남은 다섯 명의 문제를 풀고 문의 한 건에 답하면 스위치가 모두 켜집니다.', next: '시작하기', before: () => Desk.go('today', true) }
  ];

  let i = -1, layer = null, last = null, timer = 0;
  async function start() {
    try { history.replaceState(null, '', '#today'); } catch (e) { /* 주소를 못 바꿔도 시연은 된다 */ }
    const s = Desk.store.state;
    if (s.patches.length || s.values || s.set !== '2026-2' || Object.keys(s.sent).length || Object.keys(s.answers).length) {
      if (!(await ask('시연은 처음 상태에서 시작합니다', '<p>지금까지 처리한 내용은 지워집니다.</p>', [{ label: '시연 시작하기', value: true, main: true }, { label: '그만두기', value: false }]))) return;
    }
    Desk.reset(); last = document.activeElement;
    if (layer) layer.remove();
    layer = document.createElement('div'); layer.className = 'tour';
    layer.innerHTML = '<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-h" aria-describedby="tour-p"><p class="tour-n num"></p><h2 id="tour-h" tabindex="-1"></h2><p id="tour-p"></p><p class="row"><button type="button" class="btn main" data-t="next"></button><button type="button" class="btn text" data-t="back">이전</button><button type="button" class="btn text" data-t="end">그만 보기</button></p></div>';
    document.body.appendChild(layer); document.body.classList.add('touring');
    layer.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) ({ next: () => move(1), back: () => move(-1), end })[b.dataset.t](); });
    window.addEventListener('resize', place); document.addEventListener('keydown', keys, true);
    i = -1; move(1);
  }
  function move(d) {
    if (i + d >= steps.length) return end(true);
    i += d; const s = steps[i];
    if (d < 0 && i <= 6) { replay(); } else if (s.before) s.before();
    $('.tour-n', layer).textContent = `${i + 1} / ${steps.length}`;
    $('#tour-h', layer).textContent = s.title; $('#tour-p', layer).textContent = s.text;
    $('[data-t=next]', layer).textContent = s.next || '다음'; $('[data-t=back]', layer).hidden = i === 0; $('[data-t=end]', layer).hidden = i === steps.length - 1;
    const t = target(); if (t) t.scrollIntoView({ block: innerWidth < 700 ? 'start' : 'center', inline: 'nearest' });
    place(); clearTimeout(timer); timer = setTimeout(place, 80);
    $('#tour-h', layer).focus({ preventScroll: true });
  }
  /* 뒤로 갈 때는 처음부터 그 자리까지 다시 밟아 화면을 똑같이 만든다 */
  function replay() { const to = i; Desk.reset(); for (let k = 0; k <= to; k++) steps[k].before && steps[k].before(); }
  const target = () => { const s = steps[i]; return (s.wide && innerWidth >= 1240 && $(s.wide)) || $(s.on); };
  function place() {
    if (!layer) return;
    const t = target(), hole = $('.tour-hole', layer), card = $('.tour-card', layer); if (!t) return;
    const r = t.getBoundingClientRect(), pad = 6, W = innerWidth, H = innerHeight, small = W < 700;
    const top = Math.max(0, r.top - pad), left = Math.max(0, r.left - pad), bottom = Math.min(H, r.bottom + pad), right = Math.min(W, r.right + pad);
    hole.style.cssText = `top:${top}px;left:${left}px;width:${Math.max(0, right - left)}px;height:${Math.max(0, bottom - top)}px`;
    const cw = card.offsetWidth, ch = card.offsetHeight; let x, y;
    if (small) { x = (W - cw) / 2; y = H - ch - 12; }
    else if (left - cw - 20 > 0) { x = left - cw - 18; y = Math.min(Math.max(16, top), H - ch - 16); }
    else if (right + cw + 20 < W) { x = right + 18; y = Math.min(Math.max(16, top), H - ch - 16); }
    else { x = Math.min(left, W - cw - 16); y = bottom + ch + 18 < H ? bottom + 14 : Math.max(16, top - ch - 14); if (y === 16 && top < ch + 30) { x = W - cw - 24; y = H - ch - 24; } }
    card.style.transform = `translate(${Math.round(Math.max(12, x))}px, ${Math.round(y)}px)`;
  }
  function keys(e) {
    if (!layer) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return end(); }
    if (e.key === 'Tab') {                                        // 시연하는 동안 초점이 상자 밖으로 나가지 않게 한다
      const f = Array.from(layer.querySelectorAll('button:not([hidden])')); if (!f.length) return;
      const at = f.indexOf(document.activeElement);
      e.preventDefault(); f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  }
  function end(done) {
    if (!layer) return;
    layer.remove(); layer = null; clearTimeout(timer); document.body.classList.remove('touring');
    window.removeEventListener('resize', place); document.removeEventListener('keydown', keys, true);
    if (done === true) { window.scrollTo(0, 0); const b = $('#t-list [data-open]'); b && b.focus({ preventScroll: true }); toast('남은 일을 하나씩 눌러 보세요.'); }
    else if (last && last.isConnected && last.focus) last.focus({ preventScroll: true });
  }
  window.ModuTour = { start, get step() { return i; } };
  Desk.start();
})();
