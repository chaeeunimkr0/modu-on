/* 운영 화면의 뼈대: 화면 옮기기, 오늘 화면, 참여자 상세 */
(function () {
  'use strict';
  const R = window.ModuRules, D = window.ModuData, T = window.ModuText, S = window.ModuSamples, AI = window.ModuAI;
  const { esc, $, $$, toast, copy, ask, switches, storage } = window.UI;
  const { won, day } = R;
  const store = window.ModuStore.create(storage);
  const app = $('#app'), view = $('#view'), panel = $('#panel');
  const views = {}, drafts = {}, source = {};
  let now = null, name = '', openNo = null, justLit = false, moreTime = false;
  const today = D.today;
  const unit = no => store.view().units[no - 1];
  const wide = () => matchMedia('(min-width: 1240px)').matches;

  /* ---------- 화면 옮기기 ---------- */
  function go(next, quiet) {
    if (!views[next]) next = 'today';
    name = next; now = views[next];
    view.className = 'v-' + next; view.innerHTML = '';
    now.mount(view); now.update && now.update();
    $$('#nav a').forEach(a => a.getAttribute('href') === '#' + next ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    menu(false);
    document.title = `모두on 운영 화면, ${now.title}`;
    if (!quiet) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
  }
  let started = false;
  function route() {
    const h = location.hash.slice(1), quiet = !started; started = true;
    const m = /^unit-(\d{1,2})$/.exec(h);
    if (h === 'tour') { close(); go('today', quiet); window.ModuTour.start(); return; }
    if (m && +m[1] >= 1 && +m[1] <= D.units.length) { go('today', quiet); open(+m[1]); return; }
    if (openNo && !wide()) close();
    go(h || 'today', quiet);
  }
  const menuBtn = $('#menu');
  function menu(on) { app.classList.toggle('menu-on', on); menuBtn.setAttribute('aria-expanded', on); menuBtn.textContent = on ? '닫기' : '메뉴'; }
  menuBtn.addEventListener('click', () => menu(!app.classList.contains('menu-on')));

  /* ---------- 오늘 ---------- */
  const MANY = 12;                                        // 스위치는 많아도 이만큼만 그린다
  let board = null;
  const lead = (x, u) => { const e = x.entry && x.rule !== 'cap' && u.spend.find(s => s.id === x.entry); return e ? `${e.item} ${won(e.amount)}. ` : ''; };
  const inDays = d => T.inDays(today, d);
  views.today = {
    title: '오늘',
    mount(el) {
      el.innerHTML = `<div class="head"><div><h1 id="t-h"></h1><p id="t-sub"></p></div><a class="btn" href="#tour" id="t-tour">60초 시연</a></div>
        <section class="board" aria-label="확인할 사람"><p id="t-cap"></p><div id="t-sws"></div></section>
        <section class="brief" aria-label="오늘의 자동 점검"><h2>오늘의 자동 점검</h2><ol class="run" id="t-run"></ol><dl id="t-brief"></dl></section>
        <section aria-label="챙길 일"><ol class="todos" id="t-list"></ol><div id="t-done"></div></section>`;
      board = switches($('#t-sws'), { label: '확인할 사람의 스위치', pick: open });
    },
    update() {
      const v = store.view(), st = store.state, n = v.issues.length + v.open.length;
      const names = v.units.filter(u => v.off.has(u.no) || st.log.some(l => l.lit && l.unit === u.no)), more = names.length - MANY;
      board.set(more > 0 ? names.filter(u => v.off.has(u.no)).slice(0, MANY) : names, v.off, v.by); board.pick(openNo);
      const all = !n;
      $('#t-h').textContent = all ? '모두 on' : `오늘 챙길 일 ${n}건`;
      $('#t-sub').textContent = all ? '참여자 60명 모두 점검을 통과했고 기다리는 문의도 없습니다.' : `${day(today)} ${T.week(today)}요일. 활동자금 사용 마감까지 ${R.gap(today, v.V.until)}일, 보고서 마감까지 ${R.gap(today, v.V.reportDue)}일 남았습니다.`;
      $('#t-cap').innerHTML = v.off.size ? `참여자 60명 가운데 <b>${v.on}명</b>은 이상이 없습니다. 스위치가 꺼진 <b>${v.off.size}명</b>만 확인하면 됩니다.${more > 0 ? ` 급한 순서는 아래 목록에 있습니다.` : ''}` : '<b>60명 모두</b> 이상이 없습니다.';
      $('.brief').hidden = all;
      $('#t-run').innerHTML = T.autoRun(v.units, v.issues, st.sent).map(r => `<li class="${r.wait ? 'wait' : ''}"><span class="${r.wait ? 'wait' : 'done'}-mark" aria-hidden="true"></span>${esc(r.text)}</li>`).join('');
      $('#t-brief').innerHTML = T.brief(v, today).map(b => `<div><dt>${esc(b.when)}</dt><dd>${esc(b.text)}</dd></div>`).join('');
      $('#t-list').innerHTML = all ? `<li class="alldone"><p>오늘 처리한 일이 주간 보고에 모두 들어갔습니다.</p><p class="row"><a class="btn main" href="#report">주간 보고 보기</a><a class="btn" href="#log">기록 보기</a></p></li>`
        : v.issues.map(x => {
          const u = v.units[x.unit - 1], sent = st.sent[x.key];
          return `<li><button type="button" class="todo${R.gap(today, x.due) <= 2 ? ' hot' : ''}" data-open="${x.unit}"><span class="when"><b>${inDays(x.due)}</b><span>${day(x.due)}</span></span><span class="what"><b>${esc(u.team)}, ${esc(x.short)}</b><span>${esc(lead(x, u))}${esc(x.reason)}</span></span><span class="st${sent ? ' wait' : ''}">${sent ? '답 기다림' : '요청 전'}</span></button></li>`;
        }).join('') + v.open.map(q => `<li><a class="todo" href="#ask"><span class="when"><b>문의</b><span>${esc(q.time)}</span></span><span class="what"><b>${esc(v.units[q.unit - 1].team)}에서 물었습니다</b><span>${esc(q.text)}</span></span><span class="st">답변 전</span></a></li>`).join('');
      const lit = st.log.filter(l => l.lit);
      $('#t-done').innerHTML = lit.length ? `<h2 class="sub">오늘 점검을 통과한 사람</h2><ul class="lit">${lit.map(l => `<li><button type="button" class="link" data-open="${l.unit}">${l.unit}번 ${esc(D.units[l.unit - 1].team)}</button> <span>${esc(l.time)}</span></li>`).join('')}</ul>` : '';
    }
  };

  /* ---------- 참여자 상세 ---------- */
  function open(no, keep) {
    if (openNo !== no) { justLit = false; moreTime = false; }
    openNo = no; if (name === 'today' && board) board.pick(no);
    app.classList.add('with-panel'); panel.hidden = false;
    draw();
    if (!keep) { panel.scrollTop = 0; const h = $('h2', panel); h && h.focus({ preventScroll: true }); }
  }
  function close() {
    const no = openNo; openNo = null; panel.hidden = true; panel.innerHTML = ''; app.classList.remove('with-panel');
    if (board && name === 'today') { board.pick(0); const d = no && board.find(no); d && document.activeElement === document.body && d.focus({ preventScroll: true }); }
  }
  const keyOf = x => x.key;
  const sampleFor = (x, base) => { const s = S.AI_DRAFTS[`${x.unit}:${x.rule}`]; return s && !R.compareNumbers(base, s).length ? s : ''; };
  const mentor = no => `책임멘토 ${String(no).padStart(2, '0')}`;

  /* 답을 받은 뒤 무엇을 기록해야 점검을 통과하는지 */
  function fixForm(x, u, V) {
    const e = x.entry && u.spend.find(s => s.id === x.entry), what = e ? `${u.team} ${e.item} ${won(e.amount)}` : u.team;
    const drop = label => ({ label, make: () => ({ p: { t: 'void', unit: u.no, entry: x.entry }, what: `${what} ${label}` }) });
    const F = {
      approval: () => ({ say: '견적서를 확인하고 승인했다면 날짜를 적습니다.', field: `<label>승인일<input type="date" name="date" value="${today}" min="${R.move('2026-10-28')}" max="${today}" required></label>`, label: '승인 적고 다시 점검', make: f => ({ p: { t: 'approve', unit: u.no, entry: x.entry, date: f.date.value }, what: `${what} 사전승인 (${day(f.date.value)})` }), alt: drop(e && e.status === 'planned' ? '결제 계획 취소' : '결제 취소와 환급 확인') }),
      online: () => ({ say: '주문 내역이나 전자영수증을 확인했다면 누릅니다.', label: '증빙 확인하고 다시 점검', make: () => ({ p: { t: 'evidence', unit: u.no, entry: x.entry }, what: `${what} 증빙 확인` }) }),
      evidence: () => ({ say: '영수증이나 세금계산서를 확인했다면 누릅니다.', label: '증빙 확인하고 다시 점검', make: () => ({ p: { t: 'evidence', unit: u.no, entry: x.entry }, what: `${what} 증빙 확인` }) }),
      split: () => ({ say: '두 결제가 서로 다른 작업인지 확인한 내용을 남깁니다.', field: '<label>확인한 내용<input type="text" name="memo" maxlength="80" placeholder="예: 앱 화면과 인쇄물, 계약서 2건 확인" required></label>', label: '적고 다시 점검', make: f => ({ p: { t: 'splitOk', unit: u.no, entries: x.entries }, what: `${u.team} 나눠 결제 확인: ${f.memo.value.trim()}` }) }),
      match: () => ({ say: '고친 보고서에 적힌 집행 금액을 적습니다. 기록과 같아야 통과합니다.', field: '<label>보고서의 집행 금액<input type="text" name="total" inputmode="numeric" placeholder="예: 1,284,000" required></label>', label: '금액 적고 다시 점검', make: f => { const n = Number(f.total.value.replace(/[^\d]/g, '')); return n ? { p: { t: 'report', unit: u.no, date: today, total: n }, what: `${u.team} 고친 보고서 접수, ${won(n)}` } : { error: '금액을 숫자로 적어 주세요.' }; } }),
      sign: () => ({ say: '멘토와 참여자 서명이 모두 있는지 확인했다면 누릅니다.', label: '서명 확인하고 다시 점검', make: () => ({ p: { t: 'sign', unit: u.no, n: x.talk }, what: `${u.team} ${x.talk}회차 보고서 서명 확인` }) }),
      count: () => ({ say: '멘토와 새로 잡은 날을 적습니다.', field: `<label>멘토링 날짜<input type="date" name="date" value="${V.until}" min="${today}" max="${V.reportDue}" required></label>`, label: '일정 넣고 다시 점검', make: f => ({ p: { t: 'book', unit: u.no, date: f.date.value }, what: `${u.team} 멘토링 일정 추가 (${day(f.date.value)})` }) }),
      pledge: () => ({ say: '서명한 서약서를 받았다면 누릅니다.', label: '서약서 받고 다시 점검', make: () => ({ p: { t: 'pledge', unit: u.no, date: today }, what: `${u.team} 서약서 접수` }) }),
      report: () => ({ say: '보고서를 받아 집행 금액까지 맞춰 봤다면 누릅니다.', label: '보고서 받고 다시 점검', make: () => ({ p: { t: 'report', unit: u.no, date: today, total: R.total(u) }, what: `${u.team} 창업활동보고서 접수` }) })
    };
    if (F[x.rule]) return F[x.rule]();
    if (x.entry) return Object.assign({ say: '결제를 취소하고 돌려받은 것을 확인했다면 누릅니다.' }, drop('결제 취소와 환급 확인'));
    return { say: '이미 쓴 돈이 한도를 넘었습니다. 돌려받을 지출을 정한 뒤 그 지출에서 처리해 주세요.' };
  }

  function facts(x, u) {
    const list = (x.entries || (x.entry ? [x.entry] : [])).map(id => u.spend.find(e => e.id === id)).filter(Boolean);
    if (list.length) return `<table class="facts"><thead><tr><th>날짜</th><th>내용과 사용처</th><th>결제</th><th class="r">금액</th></tr></thead><tbody>${list.map(e => `<tr><td class="num">${day(e.date)}</td><td>${esc(e.item)}<span>${esc(e.vendor)}</span></td><td>${e.pay}<span>${e.status === 'planned' ? '결제 전' : e.evidence ? '증빙 있음' : '증빙 없음'}</span></td><td class="r num">${won(e.amount)}<span>${e.approval ? `${day(e.approval)} 승인` : e.amount > store.view().V.approvalOver ? '승인 없음' : ''}</span></td></tr>`).join('')}</tbody></table>`;
    if (x.rule === 'match') return `<table class="facts"><tbody><tr><td>보고서에 적힌 금액</td><td class="r num">${won(u.report.total)}</td></tr><tr><td>집행 기록 합계 (${R.used(u).length}건)</td><td class="r num">${won(R.total(u))}</td></tr><tr><td><b>차이</b></td><td class="r num"><b>${won(Math.abs(u.report.total - R.total(u)))}</b></td></tr></tbody></table>`;
    if (['sign', 'count'].includes(x.rule)) return `<table class="facts"><thead><tr><th>회차</th><th>날짜</th><th>상태</th></tr></thead><tbody>${u.talks.map(t => `<tr><td>${t.n}회차</td><td class="num">${day(t.date)}</td><td>${t.done ? (t.signed ? '보고서 서명 완료' : '<b class="bad">보고서 서명 없음</b>') : '예정'}</td></tr>`).join('')}</tbody></table>`;
    return '';
  }

  function block(x, u, V, i) {
    const k = keyOf(x), base = T.request(x, u, V), sent = store.state.sent[k], ex = sampleFor(x, base);
    if (drafts[k] === undefined) drafts[k] = base;
    const text = sent ? sent.text : drafts[k], src = source[k] || 'base', f = fixForm(x, u, V), b = R.basis(x.rule, store.state.set), rule = R.RULE[x.rule];
    return `<section class="issue" data-key="${esc(k)}" data-i="${i}">
      <div class="issue-h"><h3>${esc(x.short)}</h3><p class="due${R.gap(today, x.due) <= 2 ? ' hot' : ''}">${inDays(x.due)}, ${day(x.due)}</p></div>
      <p>${esc(x.reason)}</p>${facts(x, u)}
      <p class="basis"><b>기준</b> ${esc(R.say(rule, V))}<span>근거: ${esc(b.doc)}</span><span class="lv ${b.level}">${esc(b.verify)}</span></p>
      <div class="draft">
        <div class="draft-h"><h4 id="d${i}">요청 문안</h4>${sent ? `<span class="sent">${esc(sent.time)}에 보냄</span>` : `<div class="pick" role="group" aria-label="문안 고르기"><button type="button" data-src="base" aria-pressed="${src === 'base'}">기본 문안</button>${ex ? `<button type="button" data-src="ex" aria-pressed="${src === 'ex'}">AI 예시</button>` : ''}${src === 'ai' ? '<button type="button" data-src="ai" aria-pressed="true">AI 초안</button>' : ''}</div>`}</div>
        ${!sent && src === 'ex' ? '<p class="hint">시연용으로 AI가 미리 써 둔 글입니다. 지금 만든 글이 아닙니다.</p>' : ''}
        <textarea aria-labelledby="d${i}" rows="${Math.min(15, text.split('\n').length + 5)}"${sent ? ' readonly' : ''} spellcheck="false">${esc(text)}</textarea>
        <p class="same" role="status"></p>
        <p class="row">${sent ? '<button type="button" class="btn" data-do="copy">문안 복사</button><button type="button" class="btn text" data-do="unsend">보내기 전으로</button>'
          : '<button type="button" class="btn main" data-do="send">보낸 것으로 표시</button><button type="button" class="btn" data-do="copy">문안 복사</button><button type="button" class="btn text" data-do="ai">AI로 다듬기</button>'}</p>
      </div>
      <form class="fix"><h4>답을 받았다면</h4><p>${esc(f.say)}</p>${f.field || ''}<p class="row">${f.label ? `<button type="submit" class="btn${sent ? ' main' : ''}">${esc(f.label)}</button>` : ''}${f.alt ? `<button type="button" class="btn text" data-do="alt">${esc(f.alt.label)}</button>` : ''}</p><p class="err" role="alert"></p></form>
    </section>`;
  }

  function timeline(u) {
    const ev = [], add = (d, text, cls, order) => d && ev.push({ d, text, cls: cls || '', order: order || 0 });
    add(u.pledge.ethics, '청렴·윤리 서약서를 받았습니다'); add(u.pledge.vat, '부가세 미환급 서약서를 받았습니다');
    u.talks.forEach(t => add(t.date, `${t.n}회차 멘토링${t.done ? (t.signed ? '을 마치고 보고서를 받았습니다' : '을 마쳤고 보고서 서명이 없습니다') : '이 잡혀 있습니다'}`, t.done && !t.signed ? 'bad' : ''));
    u.spend.forEach(e => add(e.date, `${e.item} ${won(e.amount)}${e.status === 'planned' ? ' 결제 예정' : ''}${e.approval ? ` (${day(e.approval)} 승인)` : ''}`));
    if (u.report.on) add(u.report.on, `창업활동보고서를 받았습니다. 집행 금액 ${won(u.report.total)}`);
    store.view().inquiries.filter(q => q.unit === u.no).forEach(q => add(q.at, `문의: ${q.text}${q.reply ? '' : ' (답변 전)'}`));
    store.state.log.slice().reverse().forEach((l, i) => l.unit === u.no && l.who === '담당자' && add(l.date, l.what, 'me', i + 1));
    ev.sort((a, b) => a.d === b.d ? b.order - a.order : a.d < b.d ? 1 : -1);
    const cut = moreTime ? ev : ev.slice(0, 7);
    return `<section class="time"><h3>이력</h3><ol>${cut.map(e => `<li class="${e.cls}${e.d > today ? ' next' : ''}"><span class="num">${day(e.d)}</span><span>${esc(e.text)}</span></li>`).join('')}</ol>${ev.length > cut.length ? `<button type="button" class="btn text" data-do="more">이력 ${ev.length}건 모두 보기</button>` : ''}</section>`;
  }

  function draw() {
    if (!openNo) return;
    const v = store.view(), u = v.units[openNo - 1], list = v.by[openNo], nextUp = v.issues.find(x => x.unit !== openNo);
    const field = D.mentors[u.mentor - 1].field, done = u.talks.filter(t => t.done).length;
    panel.innerHTML = `<div class="panel-in">
      <div class="who"><span class="sw one ${list.length ? 'off' : 'on'}" aria-hidden="true"><span class="track"></span></span>
        <div><p>${u.no}번, ${mentor(u.mentor)} (${esc(field)})</p><h2 tabindex="-1">${esc(u.team)}</h2><p>${esc(u.item)}</p></div>
        <button type="button" class="btn text x" data-do="close">닫기</button></div>
      <dl class="sum"><div><dt>집행</dt><dd class="num">${won(R.total(u))}</dd></div><div><dt>멘토링</dt><dd class="num">${done} / ${v.V.mentoringMin}회</dd></div><div><dt>보고서</dt><dd>${u.report.on ? day(u.report.on) + ' 접수' : '접수 전'}</dd></div></dl>
      ${list.length ? list.map((x, i) => block(x, u, v.V, i)).join('') : `<section class="ok"><h3>${justLit ? '점검 완료' : '이상이 없습니다'}</h3><p>${justLit ? '고친 기록으로 다시 점검했고 걸리는 것이 없습니다.' : `지출 ${R.used(u).length}건과 멘토링, 제출물을 점검했고 걸리는 것이 없습니다.`}</p>${justLit || nextUp ? `<p class="row">${nextUp ? `<button type="button" class="btn main" data-open="${nextUp.unit}">다음, ${esc(v.units[nextUp.unit - 1].team)}</button>` : v.open.length ? '<a class="btn main" href="#ask">남은 문의에 답하기</a>' : '<a class="btn main" href="#report">주간 보고 보기</a>'}</p>` : ''}</section>`}
      ${timeline(u)}</div>`;
    $$('.issue', panel).forEach(checkDraft);
    if (justLit) { const d = $('.who .sw', panel); d.classList.remove('on'); d.classList.add('off'); requestAnimationFrame(() => requestAnimationFrame(() => { d.classList.add('on'); d.classList.remove('off'); })); }
  }
  const issueAt = el => { const k = el.closest('.issue').dataset.key; return store.view().issues.find(x => x.key === k); };
  function checkDraft(sec) {
    const x = store.view().issues.find(i => i.key === sec.dataset.key); if (!x) return [];
    const u = unit(x.unit), bad = R.compareNumbers(T.request(x, u, store.view().V), $('textarea', sec).value), p = $('.same', sec);
    p.className = 'same' + (bad.length ? ' bad' : '');
    p.textContent = bad.length ? `보내기 전에 확인하세요. ${bad.join(', ')}` : '문안 속 금액과 날짜가 기록과 같습니다.';
    return bad;
  }
  panel.addEventListener('input', e => { if (e.target.matches('.draft textarea')) { const sec = e.target.closest('.issue'); drafts[sec.dataset.key] = e.target.value; checkDraft(sec); } });
  function applyFix(x, r, sec) {
    if (r.error) { $('.err', sec).textContent = r.error; return; }
    const res = store.fix(r.p, r.what);
    justLit = res.lit; draw();
    if (res.lit) { const h = $('.ok h3', panel); h.tabIndex = -1; panel.scrollTop = 0; h.focus({ preventScroll: true }); toast(res.all && !store.view().open.length ? '60명 모두 점검을 통과했습니다.' : `${unit(x.unit).team} 점검 완료`); }
    else { const still = res.left.find(i => i.rule === x.rule); const s = $$('.issue', panel).find(n => still && n.dataset.key === still.key); if (s) $('.err', s).textContent = `다시 점검했지만 아직 통과하지 못했습니다. ${still.reason}`; else toast(`한 가지를 풀었습니다. ${res.left.length}건 남았습니다.`); }
  }
  panel.addEventListener('submit', e => {
    e.preventDefault();
    const x = issueAt(e.target), u = unit(x.unit);
    applyFix(x, fixForm(x, u, store.view().V).make(e.target.elements), e.target);
  });
  panel.addEventListener('click', async e => {
    const src = e.target.closest('[data-src]');
    if (src) {
      const x = issueAt(src), base = T.request(x, unit(x.unit), store.view().V), k = x.key;
      if (src.dataset.src === 'ai') return;
      source[k] = src.dataset.src; drafts[k] = src.dataset.src === 'ex' ? sampleFor(x, base) : base; redraw(); return;
    }
    const b = e.target.closest('[data-do]'); if (!b) return;
    const act = b.dataset.do;
    if (act === 'close') return close();
    if (act === 'more') { moreTime = true; return redraw(); }
    const sec = b.closest('.issue'), x = issueAt(b), box = $('textarea', sec);
    if (act === 'copy') return void copy(box.value, '문안을 복사했습니다. 메일이나 메시지에 붙여 넣으세요.');
    if (act === 'alt') return applyFix(x, fixForm(x, unit(x.unit), store.view().V).alt.make(), sec);
    if (act === 'unsend') { drafts[x.key] = box.value; store.unsend(x.key); return; }
    if (act === 'send') {
      const bad = checkDraft(sec);
      if (!box.value.trim()) return toast('문안이 비어 있습니다.');
      if (bad.length && !(await ask('기록과 다른 숫자가 있습니다', `<p>${bad.map(esc).join('<br>')}</p><p>일부러 바꾼 것이 맞는지 확인해 주세요.</p>`, [{ label: '돌아가서 고치기', value: false, main: true }, { label: '맞습니다. 보낸 것으로 표시', value: true }]))) return;
      store.send(x, box.value); toast('보낸 것으로 표시했습니다. 답이 오면 아래에 기록해 주세요.'); return;
    }
    if (act === 'ai') {
      if (!AI.on()) return void connect();
      const old = b.textContent; b.disabled = true; b.textContent = '쓰는 중';
      try { const t = await AI.ask('polish', box.value); drafts[x.key] = t; source[x.key] = 'ai'; store.note('담당자', `${unit(x.unit).team} 요청 문안을 AI로 다듬음`, { unit: x.unit }); }
      catch (err) { toast(err.message); }
      finally { b.disabled = false; b.textContent = old; redraw(); }
    }
  });
  function redraw() { const y = panel.scrollTop, w = window.scrollY; draw(); panel.scrollTop = y; window.scrollTo(0, w); }

  /* ---------- AI 연결 ---------- */
  async function connect() {
    if (AI.on()) {
      const r = await ask('AI가 연결되어 있습니다', `<p>${esc(AI.model)} 모델로 문장을 다듬고 있습니다. 연결을 끊으면 키를 바로 지웁니다.</p>`, [{ label: '그대로 두기', value: 0, main: true }, { label: '연결 끊기', value: 1 }]);
      if (r) { AI.off(); badge(); toast('연결을 끊고 키를 지웠습니다.'); }
      return;
    }
    const r = await ask('AI 연결하기', `<p>AI는 문장을 다듬는 데만 씁니다. 연결하지 않아도 점검, 기본 문안, 주간 보고는 똑같이 돌아갑니다.</p>
      <label>Claude API 키<input type="password" name="k" autocomplete="off" spellcheck="false" placeholder="sk-ant-"></label><label>모델<input type="text" name="m" value="${esc(AI.model)}" spellcheck="false"></label>
      <p class="hint">키는 이 탭의 메모리에만 두고 저장하지 않습니다. 새로 고치면 지워집니다. 다듬을 글은 Anthropic 서버로 전송되니 실제 참여자의 정보는 넣지 마세요.</p>`,
      [{ label: '연결하기', main: true, read: d => ({ k: d.querySelector('[name=k]').value, m: d.querySelector('[name=m]').value }) }, { label: '지금은 안 하기', value: null }]);
    if (r && r.k) { AI.connect(r.k, r.m); badge(); toast('AI를 연결했습니다. 이제 AI로 다듬기를 누르면 됩니다.'); }
    else if (r) toast('키가 비어 있어 연결하지 않았습니다.');
  }
  $('#ai-btn').addEventListener('click', connect);
  $('#reset-btn').addEventListener('click', async () => {
    if (await ask('처음 상태로 되돌릴까요?', '<p>지금까지 보낸 표시, 고친 기록, 바꾼 기준이 모두 지워집니다.</p>', [{ label: '되돌리기', value: true, main: true }, { label: '그대로 두기', value: false }])) { reset(); toast('처음 상태로 되돌렸습니다.'); }
  });
  function reset() { Object.keys(drafts).forEach(k => delete drafts[k]); Object.keys(source).forEach(k => delete source[k]); justLit = false; close(); store.reset(); }

  function badge() {
    const v = store.view(), n = v.issues.length + v.open.length;
    const put = (id, c, label) => { const s = $(id); s.textContent = c || ''; s.hidden = !c; c ? s.setAttribute('aria-label', `${c}${label}`) : s.removeAttribute('aria-label'); };
    put('#n-today', n, '건'); put('#n-ask', v.open.length, '건');
    $('#ai-btn').textContent = AI.on() ? 'AI 연결됨' : 'AI 연결하기';
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) { e.preventDefault(); if (justLit && +b.dataset.open !== openNo) justLit = false; open(+b.dataset.open); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openNo && !$('dialog[open]') && !$('.tour')) close(); });
  store.onChange(() => { badge(); now && now.update && now.update(); if (openNo) redraw(); });
  window.addEventListener('hashchange', route);

  window.Desk = { store, views, go, open, close, reset, connect, unit, drafts, source, redraw, mentor, today, get name() { return name; }, get openNo() { return openNo; }, start() { badge(); route(); } };
})();
