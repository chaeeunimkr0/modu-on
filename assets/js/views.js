/* 나머지 화면: 참여자, 서류, 집행, 멘토링, 문의, 주간 보고, 기준표, 기록 */
(function () {
  'use strict';
  const R = window.ModuRules, D = window.ModuData, T = window.ModuText, S = window.ModuSamples, Rd = window.ModuReader, AI = window.ModuAI;
  const { esc, $, $$, toast, copy, save, ask } = window.UI;
  const { won, man, day } = R;
  const Desk = window.Desk, { store, views, today, mentor } = Desk;
  const doneTalks = u => u.talks.filter(t => t.done).length;
  const opt = (list, v) => list.map(([a, b]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('');
  const teamOptions = v => opt(D.units.map(u => [String(u.no), `${u.no}번 ${u.team}`]), String(v));
  const cell = s => { s = String(s); return /^[=+\-@]/.test(s) ? "'" + s : s; };   // 엑셀이 글을 수식으로 읽지 않게 한다
  const csv = rows => '\ufeff' + rows.map(r => r.map(c => `"${cell(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const tsv = rows => rows.map(r => r.map(c => cell(c).replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
  /* AI에게 맡기는 버튼 하나. 꺼져 있으면 연결 상자를 연다 */
  async function run(btn, job, text, done) {
    if (!AI.on()) return void Desk.connect();
    const old = btn.textContent; btn.disabled = true; btn.textContent = '쓰는 중';
    try { done(await AI.ask(job, text)); } catch (e) { toast(e.message); } finally { btn.disabled = false; btn.textContent = old; }
  }

  /* ---------- 참여자 ---------- */
  const P = { q: '', state: 'all', sort: 'no' };
  views.people = {
    title: '참여자',
    mount(el) {
      el.innerHTML = `<div class="head"><div><h1>참여자 60명</h1><p>한 사람이 한 줄입니다. 누르면 집행, 멘토링, 제출물, 주고받은 연락을 한 이력으로 봅니다.</p></div></div>
        <div class="tools"><label>찾기<input type="search" id="p-q" placeholder="팀 이름, 아이템, 번호" value="${esc(P.q)}"></label><label>상태<select id="p-s">${opt([['all', '모두'], ['off', '확인할 사람'], ['on', '이상 없음'], ['wait', '답 기다림'], ['rep', '보고서 접수 전']], P.state)}</select></label><label>순서<select id="p-o">${opt([['no', '번호'], ['low', '집행이 적은 순'], ['talk', '멘토링이 적은 순']], P.sort)}</select></label><p id="p-n" role="status"></p></div>
        <table class="grid people"><thead><tr><th>번호</th><th>팀</th><th>멘토</th><th>집행</th><th>멘토링</th><th>보고서</th><th>상태</th></tr></thead><tbody id="p-b"></tbody></table>`;
      $('#p-q').addEventListener('input', e => { P.q = e.target.value; this.update(); });
      $('#p-s').addEventListener('change', e => { P.state = e.target.value; this.update(); });
      $('#p-o').addEventListener('change', e => { P.sort = e.target.value; this.update(); });
      $('#p-b').addEventListener('click', e => { const r = e.target.closest('tr[data-no]'); if (r && !e.target.closest('button')) Desk.open(+r.dataset.no); });
    },
    update() {
      const v = store.view(), sent = store.state.sent, q = P.q.trim();
      const waiting = u => v.by[u.no].length && v.by[u.no].every(x => sent[x.key]);
      let list = v.units.filter(u => (!q || (u.team + u.item + u.no).includes(q)) && ({ all: 1, off: v.off.has(u.no), on: !v.off.has(u.no), wait: waiting(u), rep: !u.report.on }[P.state]));
      if (P.sort === 'low') list = list.slice().sort((a, b) => R.total(a) - R.total(b));
      if (P.sort === 'talk') list = list.slice().sort((a, b) => doneTalks(a) - doneTalks(b));
      $('#p-n').textContent = `${list.length}명`;
      $('#p-b').innerHTML = list.map(u => {
        const t = R.total(u), pct = Math.min(100, t / v.V.cap * 100), n = doneTalks(u), bad = v.by[u.no];
        return `<tr data-no="${u.no}"><td class="num">${u.no}</td><td><button type="button" class="link" data-open="${u.no}">${esc(u.team)}</button><span>${esc(u.item)}</span></td><td>${mentor(u.mentor).slice(4)}</td><td class="use"><span class="num">${won(t)}</span><i><b style="width:${pct.toFixed(1)}%"></b></i></td><td class="num">${n}회</td><td>${u.report.on ? '접수' : '접수 전'}</td><td>${bad.length ? `<b class="bad">${esc(bad[0].short)}${bad.length > 1 ? ` 외 ${bad.length - 1}건` : ''}</b>${waiting(u) ? '<span>답 기다림</span>' : ''}` : '이상 없음'}</td></tr>`;
      }).join('') || '<tr class="none"><td colspan="7">맞는 참여자가 없습니다. 찾는 말이나 상태를 바꿔 보세요.</td></tr>';
    }
  };

  /* ---------- 서류 ---------- */
  const K = { unit: 27, text: '', file: '', items: T.DOC_ITEMS.join('\n'), out: null, sample: '', msg: '', ai: '' };
  views.docs = {
    title: '서류',
    mount(el) {
      el.innerHTML = `<div class="head"><div><h1>서류 점검</h1><p>사업계획서를 넣으면 빠진 항목, 다른 팀 이름, 기록과 다른 금액을 찾습니다. 한글(.hwp, .hwpx)과 워드(.docx) 파일을 이 브라우저 안에서 읽고 어디로도 보내지 않습니다.</p></div></div>
        <div class="split"><section class="in"><h2>넣기</h2>
          <label>누구의 서류인가요<select id="k-u">${teamOptions(K.unit)}</select></label>
          <div class="drop" id="k-drop"><p>파일을 여기에 끌어다 놓거나</p><label class="btn">파일 고르기<input type="file" id="k-f" class="sr" accept=".hwp,.hwpx,.docx,.txt,.md"></label><p id="k-name" class="hint" role="status">${esc(K.file)}</p></div>
          <label>또는 글 붙여 넣기<textarea id="k-t" rows="10" spellcheck="false" placeholder="사업계획서 내용을 붙여 넣으세요">${esc(K.text)}</textarea></label>
          <div class="chips"><span>가상 문서로 해 보기</span>${S.DOCS.map(d => `<button type="button" class="btn small" data-doc="${d.id}">${esc(d.label)}</button>`).join('')}</div>
          <details><summary>필수 항목 고치기</summary><label>한 줄에 하나씩<textarea id="k-i" rows="7">${esc(K.items)}</textarea></label><p class="hint">지금 항목은 시연을 위해 정한 것입니다. 실제 양식의 항목 이름으로 바꿔 쓰세요.</p></details>
          <p class="row"><button type="button" class="btn main" id="k-go">점검하기</button></p></section>
        <section class="out" id="k-out" aria-live="polite"></section></div>`;
      const read = async f => {
        if (!f) return;
        $('#k-name').textContent = `${f.name} 읽는 중`;
        try { K.text = await Rd.read(f.name, await f.arrayBuffer()); K.file = `${f.name}에서 ${K.text.length.toLocaleString('ko-KR')}자를 읽었습니다.`; K.sample = ''; $('#k-t').value = K.text; const hit = D.units.find(u => K.text.includes(u.team)); if (hit) { K.unit = hit.no; $('#k-u').value = String(hit.no); } check(); }
        catch (e) { K.file = e.friendly ? e.message : '파일을 읽지 못했습니다. 글을 복사해 붙여 넣어 주세요.'; K.out = null; paint(); }
        $('#k-name').textContent = K.file; $('#k-f').value = '';
      };
      const check = () => { K.text = $('#k-t').value; K.items = $('#k-i').value; K.unit = +$('#k-u').value; K.ai = ''; if (!K.text.trim()) { toast('점검할 글이 없습니다. 파일을 고르거나 글을 붙여 넣으세요.'); return; } const v = store.view(); K.out = T.checkDoc(K.text, v.units[K.unit - 1], v.units, v.V, K.items.split('\n').map(s => s.trim())); K.msg = T.docRequest(v.units[K.unit - 1], K.out, v.V); paint(); };
      const paint = () => { $('#k-out').innerHTML = result(); };
      const result = () => {
        if (!K.out) return '<h2>결과</h2><p class="empty">아직 점검한 서류가 없습니다. 왼쪽에서 가상 문서를 하나 골라 보세요.</p>';
        const v = store.view(), u = v.units[K.unit - 1], bad = K.out.filter(x => x.state !== 'ok'), d = S.DOCS.find(x => x.id === K.sample);
        const word = { missing: '빠짐', empty: '비어 있음', warn: '맞지 않음' };
        return `<h2>${esc(u.team)}, ${bad.length ? `고칠 곳 ${bad.length}가지` : '고칠 곳 없음'}</h2>
          ${bad.length ? `<ul class="marks">${bad.map(x => `<li class="bad"><b>${esc(x.name)}</b><span>${word[x.state]}</span><p>${esc(x.note)}</p></li>`).join('')}</ul>` : ''}
          <p class="fine-list"><b>맞는 것 ${K.out.length - bad.length}가지</b> ${K.out.filter(x => x.state === 'ok').map(x => `${esc(x.name)} (${esc(x.note)})`).join(', ')}</p>
          ${K.ai || d ? `<div class="memo"><h3>${K.ai ? 'AI 요약' : 'AI 요약 예시'}</h3>${K.ai ? '' : '<p class="hint">시연용으로 AI가 미리 써 둔 요약입니다. 지금 만든 글이 아닙니다.</p>'}<p class="pre">${esc(K.ai || d.brief)}</p></div>` : ''}
          ${bad.length ? `<div class="draft"><h3 id="k-mh">보완 요청 문안</h3><textarea id="k-m" rows="14" aria-labelledby="k-mh" spellcheck="false">${esc(K.msg)}</textarea><p class="row"><button type="button" class="btn main" data-k="copy">문안 복사</button><button type="button" class="btn text" data-k="brief">AI로 요약하기</button></p></div>`
            : `<p>${u.report.on ? `이미 ${day(u.report.on)}에 접수한 서류가 있습니다.` : '담당자가 내용을 읽고 확인했다면 접수로 표시합니다.'}</p><p class="row">${u.report.on ? '' : '<button type="button" class="btn main" data-k="take">접수로 표시</button>'}<button type="button" class="btn text" data-k="brief">AI로 요약하기</button></p>`}
          <p class="hint">빠진 것과 다른 것만 찾습니다. 내용이 좋은지 나쁜지, 통과할지는 판단하지 않습니다.</p>`;
      };
      $('#k-f').addEventListener('change', e => read(e.target.files[0]));
      const drop = $('#k-drop');
      ['dragover', 'dragenter'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
      drop.addEventListener('drop', e => read(e.dataTransfer.files[0]));
      $('#k-go').addEventListener('click', () => { K.sample = S.DOCS.some(d => d.id === K.sample && d.text(store.view().units[d.unit - 1]) === $('#k-t').value) ? K.sample : ''; check(); });
      el.addEventListener('click', e => {
        const s = e.target.closest('[data-doc]');
        if (s) { const d = S.DOCS.find(x => x.id === s.dataset.doc); K.unit = d.unit; K.sample = d.id; K.file = ''; $('#k-u').value = String(d.unit); $('#k-t').value = d.text(store.view().units[d.unit - 1]); $('#k-name').textContent = ''; check(); return; }
        const b = e.target.closest('[data-k]'); if (!b) return;
        if (b.dataset.k === 'copy') { copy($('#k-m').value, '문안을 복사했습니다.'); store.note('담당자', `${D.units[K.unit - 1].team} 사업계획서 보완 요청 문안 복사`, { unit: K.unit }); }
        if (b.dataset.k === 'take') { const u = store.view().units[K.unit - 1]; store.fix({ t: 'report', unit: u.no, date: today, total: R.total(u) }, `${u.team} 사업계획서와 보고서 접수`); paint(); toast('접수로 표시했습니다.'); }
        if (b.dataset.k === 'brief') run(b, 'brief', K.text, t => { K.ai = t; paint(); });
      });
      paint();
    }
  };

  /* ---------- 집행 ---------- */
  const M = { tab: 'all', q: '', cat: 'all', only: true, n: 40, paste: '', out: null };
  const CATS = ['재료구입비', '외주용역비', '문헌구입비', '지급수수료', '여비·회의비'];
  const tabs = (list, cur, name) => `<div class="tabs" role="group" aria-label="${name}">${list.map(([k, t]) => `<button type="button" data-tab="${k}" aria-pressed="${k === cur}">${t}</button>`).join('')}</div>`;
  views.money = {
    title: '집행',
    mount(el) {
      el.innerHTML = `<div class="head"><div><h1>활동자금 집행</h1><p id="m-sub"></p></div></div>${tabs([['all', '집행 기록 보기'], ['paste', '표 붙여 넣어 점검']], M.tab, '집행 화면 고르기')}<div id="m-body"></div>`;
      $('.tabs', el).addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; M.tab = b.dataset.tab; $$('[data-tab]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); this.body(); this.update(); });
      this.body();
    },
    body() {
      const b = $('#m-body');
      if (M.tab === 'all') {
        b.innerHTML = `<div class="tools"><label>찾기<input type="search" id="m-q" placeholder="팀, 내용, 사용처" value="${esc(M.q)}"></label><label>비목<select id="m-c">${opt([['all', '모두']].concat(CATS.map(c => [c, c])), M.cat)}</select></label><label class="tick"><input type="checkbox" id="m-o"${M.only ? ' checked' : ''}> 기준에 걸린 줄만</label><p id="m-n" role="status"></p></div>
          <table class="grid money"><thead><tr><th>날짜</th><th>팀</th><th>내용</th><th>비목</th><th>결제</th><th class="r">금액</th><th>점검</th></tr></thead><tbody id="m-b"></tbody></table><p class="row"><button type="button" class="btn" id="m-more">더 보기</button></p>`;
        $('#m-q').addEventListener('input', e => { M.q = e.target.value; M.n = 40; if (M.q && M.only) { M.only = false; $('#m-o').checked = false; } this.update(); });
        $('#m-c').addEventListener('change', e => { M.cat = e.target.value; M.n = 40; this.update(); });
        $('#m-o').addEventListener('change', e => { M.only = e.target.checked; M.n = 40; this.update(); });
        $('#m-more').addEventListener('click', () => { M.n += 80; this.update(); });
      } else {
        b.innerHTML = `<div class="split wide"><section class="in"><h2>붙여 넣기</h2><p>엑셀에서 날짜, 내용, 사용처, 결제, 금액, 증빙, 승인일 칸을 골라 그대로 붙여 넣으세요. 첫 줄에 칸 이름이 있으면 순서가 달라도 알아봅니다.</p>
          <label class="sr" for="m-t">지출 표</label><textarea id="m-t" rows="13" spellcheck="false" class="num wide-text" wrap="off" placeholder="날짜&#9;내용&#9;사용처&#9;결제&#9;금액&#9;증빙&#9;승인일">${esc(M.paste)}</textarea>
          <p class="row"><button type="button" class="btn main" id="m-go">점검하기</button><button type="button" class="btn" id="m-ex">예시 넣기</button></p><p class="hint">붙여 넣은 내용은 저장하지 않습니다.</p></section><section class="out" id="m-out" aria-live="polite"></section></div>`;
        const go = () => {
          M.paste = $('#m-t').value; const p = T.parseRows(M.paste);
          if (!p.rows.length) { M.out = null; $('#m-out').innerHTML = `<h2>결과</h2><p class="empty">${p.bad.length ? '날짜와 금액을 알아볼 수 있는 줄이 없습니다. 칸 순서를 확인해 주세요.' : '붙여 넣은 표가 없습니다. 예시 넣기로 먼저 살펴보세요.'}</p>`; return; }
          const hits = T.checkRows(p.rows, store.view().V), of = id => hits.filter(h => h.entries.includes(id));
          const rows = [['날짜', '내용', '사용처', '결제', '금액', '점검 결과']].concat(p.rows.map(e => [e.date, e.item, e.vendor, e.pay, e.amount, of(e.id).map(h => h.reason).join(' ') || '이상 없음']));
          $('#m-out').innerHTML = `<h2>${p.rows.length}줄 가운데 ${new Set(hits.flatMap(h => h.entries)).size}줄 확인 필요</h2>${p.bad.length ? `<p class="same bad">읽지 못한 줄이 ${p.bad.length}개 있습니다: ${p.bad.slice(0, 5).map(b => b.line + '번째').join(', ')}</p>` : ''}
            <table class="grid pasted"><thead><tr><th>날짜</th><th>내용</th><th class="r">금액</th><th>점검</th></tr></thead><tbody>${p.rows.map(e => `<tr class="${of(e.id).length ? 'bad-row' : ''}"><td class="num">${e.date.slice(5).replace('-', '.')}</td><td>${esc(e.item)}<span>${esc(e.vendor)}, ${e.pay}</span></td><td class="r num">${won(e.amount)}</td><td>${of(e.id).map(h => `<b class="bad">${esc(h.short)}</b><span>${esc(h.reason)}</span>`).join('') || '이상 없음'}</td></tr>`).join('')}</tbody></table>
            <p class="row"><button type="button" class="btn" id="m-copy">결과를 표로 복사</button><button type="button" class="btn text" id="m-csv">CSV로 저장</button></p>`;
          $('#m-copy').onclick = () => copy(tsv(rows), '표를 복사했습니다. 엑셀이나 한글에 붙여 넣으세요.'); $('#m-csv').onclick = () => save('집행점검결과.csv', csv(rows), 'text/csv;charset=utf-8');
        };
        $('#m-go').addEventListener('click', go); $('#m-ex').addEventListener('click', () => { $('#m-t').value = S.PASTE; go(); });
        if (M.paste) go(); else $('#m-out').innerHTML = '<h2>결과</h2><p class="empty">표를 붙여 넣고 점검하기를 누르면 기준에 걸린 줄이 여기에 나옵니다.</p>';
      }
    },
    update() {
      const v = store.view(), all = v.units.flatMap(u => u.spend.map(e => ({ u, e }))), sum = R.sum(v.units, R.total);
      $('#m-sub').textContent = `지출 ${all.length}줄, 쓴 돈 ${won(sum)}. 전체 한도의 ${(sum / (v.V.cap * v.units.length) * 100).toFixed(1)}%입니다.`;
      if (M.tab !== 'all') return;
      const hit = {}; v.issues.forEach(x => (x.entries || [x.entry]).filter(Boolean).forEach(id => { (hit[x.unit + ':' + id] = hit[x.unit + ':' + id] || []).push(x); }));
      const q = M.q.trim(), rows = all.filter(({ u, e }) => (!M.only || hit[u.no + ':' + e.id]) && (M.cat === 'all' || e.cat === M.cat) && (!q || (u.team + e.item + e.vendor).includes(q))).sort((a, b) => a.e.date < b.e.date ? 1 : a.e.date > b.e.date ? -1 : a.u.no - b.u.no);
      const proof = e => e.status === 'planned' ? '결제 전' : e.evidence ? '증빙 있음' : e.pay === '온라인' || e.amount >= v.V.evidenceFrom ? '증빙 없음' : '승인내역으로 갈음';
      $('#m-n').textContent = `${rows.length}줄`;
      $('#m-b').innerHTML = rows.slice(0, M.n).map(({ u, e }) => { const h = hit[u.no + ':' + e.id]; return `<tr class="${h ? 'bad-row' : ''}"><td class="num">${day(e.date)}</td><td><button type="button" class="link" data-open="${u.no}">${esc(u.team)}</button></td><td>${esc(e.item)}<span>${esc(e.vendor)}</span></td><td>${esc(e.cat)}</td><td>${e.pay}<span>${proof(e)}</span></td><td class="r num">${won(e.amount)}</td><td>${h ? h.map(x => `<b class="bad">${esc(x.short)}</b>`).join('') : e.approval ? `${day(e.approval)} 승인` : '이상 없음'}</td></tr>`; }).join('') || `<tr class="none"><td colspan="7">${M.only ? '기준에 걸린 지출이 없습니다.' : '맞는 지출이 없습니다.'}</td></tr>`;
      $('#m-more').hidden = rows.length <= M.n;
    }
  };

  /* ---------- 멘토링 ---------- */
  const N = { tab: 'who', unit: 27, n: 3, memo: S.MEMO, draft: '', live: false };
  views.mentoring = {
    title: '멘토링',
    mount(el) {
      el.innerHTML = `<div class="head"><div><h1>책임멘토링</h1><p id="n-sub"></p></div></div>${tabs([['who', '멘토별 현황'], ['memo', '메모를 보고서로']], N.tab, '멘토링 화면 고르기')}<div id="n-body"></div>`;
      $('.tabs', el).addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; N.tab = b.dataset.tab; $$('[data-tab]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); this.body(); this.update(); });
      this.body();
    },
    body() {
      const b = $('#n-body');
      if (N.tab === 'who') { b.innerHTML = '<table class="grid mentors"><thead><tr><th>멘토</th><th>맡은 팀과 마친 횟수</th><th>다음 일정</th><th>확인할 것</th></tr></thead><tbody id="n-b"></tbody></table>'; return; }
      b.innerHTML = `<div class="split"><section class="in"><h2>멘토링 메모</h2><p>줄 맨 앞에 기호를 붙여 적으면 보고서 칸에 맞춰 나눠 담습니다. <b>-</b> 이야기한 내용, <b>!</b> 막힌 점, <b>&gt;</b> 다음까지 할 일, <b>@</b> 다음 일정</p>
        <div class="pair"><label>참여자<select id="n-u">${teamOptions(N.unit)}</select></label><label>회차<select id="n-t"></select></label></div>
        <label>메모<textarea id="n-m" rows="10" spellcheck="false">${esc(N.memo)}</textarea></label>
        <p class="row"><button type="button" class="btn main" id="n-go">보고서 초안 만들기</button><button type="button" class="btn text" id="n-ai">기호 없는 메모를 AI로 나누기</button></p></section>
        <section class="out"><h2>보고서 초안</h2><textarea id="n-o" rows="24" aria-label="멘토링 보고서 초안" spellcheck="false" placeholder="초안이 여기에 나옵니다">${esc(N.draft)}</textarea><p class="row"><button type="button" class="btn" id="n-copy">초안 복사</button></p><p class="hint">멘토 의견과 서명은 비워 둡니다. 도구가 대신 쓰지 않습니다. 보고서 항목은 시연을 위해 정한 것이라 실제 양식에 맞춰 고쳐 쓰세요.</p></section></div>`;
      const turns = () => { const u = store.view().units[N.unit - 1]; if (!u.talks.some(t => t.n === N.n)) N.n = u.talks.length; $('#n-t').innerHTML = opt(u.talks.map(t => [String(t.n), `${t.n}회차, ${day(t.date)}`]), String(N.n)); };
      const go = () => { N.memo = $('#n-m').value; if (!N.memo.trim()) return toast('메모가 비어 있습니다.'); const u = store.view().units[N.unit - 1]; N.draft = T.memoReport(N.memo, u, u.talks.find(t => t.n === N.n)); $('#n-o').value = N.draft; };
      turns(); if (!N.draft) go();
      $('#n-u').addEventListener('change', e => { N.unit = +e.target.value; turns(); go(); });
      $('#n-t').addEventListener('change', e => { N.n = +e.target.value; go(); });
      $('#n-go').addEventListener('click', () => { go(); toast('초안을 만들었습니다.'); });
      $('#n-o').addEventListener('input', e => { N.draft = e.target.value; });
      $('#n-copy').addEventListener('click', () => { copy($('#n-o').value, '초안을 복사했습니다.'); });
      $('#n-ai').addEventListener('click', e => run(e.target, 'memo', $('#n-m').value, t => { $('#n-m').value = t; go(); toast('메모를 나눴습니다. 빠진 내용이 없는지 읽어 보세요.'); }));
    },
    update() {
      const v = store.view(), talks = v.units.flatMap(u => u.talks), done = talks.filter(t => t.done).length;
      $('#n-sub').textContent = `멘토 ${D.mentors.length}명이 60명을 맡고 있습니다. 지금까지 ${done}회를 마쳤고 ${talks.length - done}회가 잡혀 있습니다.`;
      if (N.tab !== 'who') return;
      const over = R.checkLoad(v.units, v.V);
      $('#n-b').innerHTML = D.mentors.map(m => {
        const mine = v.units.filter(u => u.mentor === m.no), next = mine.flatMap(u => u.talks.filter(t => !t.done).map(t => ({ u, t }))).sort((a, b) => a.t.date < b.t.date ? -1 : 1);
        const bad = mine.flatMap(u => v.by[u.no].filter(x => x.group === '멘토링').map(x => ({ u, x }))), many = over.find(o => o.mentor === m.no);
        return `<tr><td>${mentor(m.no)}<span>${esc(m.field)}</span></td><td>${mine.map(u => `<div><button type="button" class="link" data-open="${u.no}">${esc(u.team)}</button> <span class="in num">${doneTalks(u)}회</span></div>`).join('')}</td><td>${next.map(n => `<div><span class="num in">${day(n.t.date)}</span> ${esc(n.u.team)}</div>`).join('') || '모두 마침'}</td><td>${bad.map(b => `<b class="bad">${esc(b.u.team)}, ${esc(b.x.short)}</b>`).join('') + (many ? `<b class="bad">맡은 팀 ${many.count}곳, 기준 초과</b>` : '') || '없음'}</td></tr>`;
      }).join('');
    }
  };

  /* ---------- 문의 ---------- */
  const Q = { id: null, own: '', drafts: {}, res: null };
  views.ask = {
    title: '문의',
    mount(el) {
      el.innerHTML = `<div class="head"><div><h1>문의</h1><p>기준표에서 근거를 찾아 답을 씁니다. 근거를 찾지 못하면 지어내지 않고 확인이 필요하다고 적습니다.</p></div></div>
        <div class="split"><section class="in"><h2>받은 문의</h2><ul class="mails" id="q-l"></ul></section><section class="out" id="q-o" aria-live="polite"></section></div>
        <section class="try"><h2>아무 질문이나 넣어 보기</h2><div class="askbar"><label class="sr" for="q-t">질문</label><input type="text" id="q-t" placeholder="예: 외주비를 두 번에 나눠서 내도 되나요?" value="${esc(Q.own)}"><button type="button" class="btn main" id="q-go">근거 찾기</button></div><div class="chips"><span>이런 질문도 해 보세요</span>${['상품권으로 인터뷰 사례를 드려도 되나요?', '60만 원짜리 장비를 살 수 있나요?', '해외 출장비도 되나요?'].map(s => `<button type="button" class="btn small" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div><div id="q-r" aria-live="polite"></div></section>`;
      $('#q-l').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { Q.id = b.dataset.id; this.update(); } });
      const find = () => { Q.own = $('#q-t').value.trim(); if (!Q.own) return toast('질문을 적어 주세요.'); $('#q-r').innerHTML = basisHtml(T.findBasis(Q.own, store.view().V)); };
      $('#q-go').addEventListener('click', find); $('#q-t').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) find(); });
      el.addEventListener('click', e => {
        const s = e.target.closest('[data-q]'); if (s) { $('#q-t').value = s.dataset.q; return find(); }
        const b = e.target.closest('[data-a]'); if (!b) return;
        const v = store.view(), q = v.inquiries.find(x => x.id === Q.id), box = $('#q-m');
        if (b.dataset.a === 'copy') copy(box ? box.value : T.reply(v.units[q.unit - 1].team, q.reply), '답변을 복사했습니다.');
        if (b.dataset.a === 'send') { if (!box.value.trim()) return toast('답변이 비어 있습니다.'); store.answer(q.id, box.value); toast(store.view().issues.length ? '답변을 보낸 것으로 표시했습니다.' : '60명 모두 점검을 통과했습니다.'); }
        if (b.dataset.a === 'ai') run(b, 'answer', box.value, t => { Q.drafts[q.id] = t; this.update(); });
      });
      el.addEventListener('input', e => { if (e.target.id === 'q-m') { Q.drafts[Q.id] = e.target.value; same(); } });
      const v = store.view(); if (!Q.id || (v.open.length && !v.open.some(q => q.id === Q.id))) Q.id = (v.open[0] || v.inquiries[0]).id;
      if (Q.own) find();
    },
    update() {
      const v = store.view(), q = v.inquiries.find(x => x.id === Q.id), u = v.units[q.unit - 1], b = T.findBasis(q.text, v.V);
      $('#q-l').innerHTML = v.inquiries.map(x => `<li><button type="button" data-id="${x.id}" aria-pressed="${x.id === Q.id}"><b>${esc(v.units[x.unit - 1].team)}</b><span class="num">${day(x.at)} ${x.time}</span><span class="t">${esc(x.text)}</span><i class="${x.reply ? '' : 'bad'}">${x.reply ? '답변함' : '답변 전'}</i></button></li>`).join('');
      if (Q.drafts[q.id] === undefined) Q.drafts[q.id] = T.reply(u.team, b.text);
      $('#q-o').innerHTML = `<h2>${esc(u.team)} <button type="button" class="link small" data-open="${u.no}">참여자 보기</button></h2><blockquote>${esc(q.text)}</blockquote>${q.reply ? `<p class="pre">${esc(q.reply)}</p><p class="hint">${q.now ? '방금' : day(q.at) + '에'} 답변했습니다.</p>` : `${basisHtml(b, true)}<div class="draft"><h3 id="q-mh">답변 문안</h3><textarea id="q-m" rows="9" aria-labelledby="q-mh" spellcheck="false">${esc(Q.drafts[q.id])}</textarea><p class="same" id="q-s" role="status"></p><p class="row"><button type="button" class="btn main" data-a="send">보낸 것으로 표시</button><button type="button" class="btn" data-a="copy">답변 복사</button><button type="button" class="btn text" data-a="ai">AI로 다듬기</button></p></div>`}`;
      same();
    }
  };
  function same() {
    const box = $('#q-m'); if (!box) return;
    const v = store.view(), q = v.inquiries.find(x => x.id === Q.id), bad = R.compareNumbers(q.text + '\n' + T.findBasis(q.text, v.V).text, box.value), p = $('#q-s');
    p.className = 'same' + (bad.length ? ' bad' : ''); p.textContent = bad.length ? `기준에 없는 숫자가 있습니다. ${bad.join(', ')}` : '답변 속 숫자가 기준과 같습니다.';
  }
  function basisHtml(b, short) {
    if (!b.found) return `<div class="basis none"><p><b>근거를 찾지 못했습니다.</b> 기준표에 없는 내용이라 답을 지어내지 않습니다. 담당자가 확인해야 합니다.</p>${short ? '' : `<p class="pre">${esc(b.text)}</p>`}</div>`;
    const r = R.RULE[b.rule], x = R.basis(b.rule, store.state.set);
    return `<div class="basis"><p><b>찾은 기준, ${esc(r.name)}</b> ${esc(R.say(r, store.view().V))}<span>근거: ${esc(x.doc)}</span><span class="lv ${x.level}">${esc(x.verify)}</span></p>${short ? '' : `<p class="pre">${esc(b.text)}</p>`}${b.also && b.also.length ? `<p class="hint">함께 볼 기준: ${b.also.map(k => esc(R.RULE[k].name)).join(', ')}</p>` : ''}</div>`;
  }

  /* ---------- 주간 보고 ---------- */
  views.report = {
    title: '주간 보고',
    mount(el) {
      el.innerHTML = `<div class="head"><div><h1>주간 보고</h1><p>숫자는 모두 기록에서 바로 셉니다. 고친 기록이 있으면 여기도 바로 바뀝니다. 한글에 그대로 붙여 넣을 수 있는 개조식입니다.</p></div><p class="row noprint"><button type="button" class="btn main" id="r-copy">글로 복사</button><button type="button" class="btn" id="r-print">인쇄</button><button type="button" class="btn text" id="r-save">파일로 저장</button></p></div><article class="sheet" id="r-s"></article>`;
      const text = () => T.weeklyText(T.weekly(store.view(), store.state, today), store.view().units);
      $('#r-copy').addEventListener('click', () => copy(text(), '주간 보고를 복사했습니다. 한글에 붙여 넣으세요.'));
      $('#r-save').addEventListener('click', () => save(`주간보고_${today.slice(5).replace('-', '')}.txt`, text()));
      $('#r-print').addEventListener('click', () => { try { window.print(); } catch (e) { toast('이 화면에서는 인쇄할 수 없습니다. 글로 복사해 주세요.'); } });
    },
    update() {
      const v = store.view(), w = T.weekly(v, store.state, today), team = no => esc(v.units[no - 1].team);
      const row = (a, b, c) => `<tr><th scope="row">${a}</th><td class="num">${b}</td><td>${c}</td></tr>`;
      $('#r-s').innerHTML = `<h2>「모두의 창업」 주간 운영 현황</h2><p class="when">${day(w.from)} ~ ${day(w.to)}, 가상 데이터로 만든 시연용 보고서</p>
        <h3>□ 운영 현황</h3><table><tbody>${row('참여자', `${w.units}명`, `이상 없음 ${w.on}명, 확인 필요 ${w.off}명`)}${row('책임멘토링', `이번 주 ${w.talksWeek}회`, `누적 ${w.talksAll}회, ${w.V.mentoringMin}회를 마친 참여자 ${w.four}명`)}${row('활동보고서', `${w.reports}건 접수`, `마감 ${day(w.V.reportDue)} 13시`)}</tbody></table>
        <h3>□ 집행 현황</h3><table><tbody>${row('이번 주', won(w.weekAmount), `${w.weekCount}건`)}${row('누적', won(w.all), `한도 ${won(w.cap)}의 ${w.rate}%`)}</tbody></table>
        <section id="r-fix"><h3>□ 보완 현황</h3><ul><li>${w.sent || w.fixed ? `요청과 답변 ${w.sent}건을 보냈고 참여자 ${w.fixed}명의 문제를 풀었습니다.` : '이번 주에 보낸 요청이 아직 없습니다.'}</li>${w.issues.length ? `<li>남은 확인 사항 ${w.issues.length}건<ul>${w.issues.map(x => `<li>${team(x.unit)}, ${esc(x.short)}${T.size(x)}, ${day(x.due)}까지</li>`).join('')}</ul></li>` : '<li>남은 확인 사항이 없습니다.</li>'}${w.open.length ? `<li>답변을 기다리는 문의 ${w.open.length}건</li>` : ''}</ul></section>
        <h3>□ 다음 일정</h3><ul>${w.planned.map(p => `<li>${day(p.e.date)} (${T.week(p.e.date)}) ${esc(p.u.team)} ${esc(p.e.item)} ${won(p.e.amount)} 결제 예정${p.e.approval ? ', 승인 완료' : ''}</li>`).join('')}<li>${day(w.V.until)} (${T.week(w.V.until)}) 창업활동자금 사용 마감</li><li>${day(w.V.reportDue)} (${T.week(w.V.reportDue)}) 13시 창업활동보고서와 사업계획서 마감</li></ul>`;
    }
  };

  /* ---------- 기준표 ---------- */
  let edit = null;
  views.rules = {
    title: '기준표',
    mount(el) {
      edit = Object.assign({}, store.values());
      el.innerHTML = `<div class="head"><div><h1>기준표</h1><p>점검은 모두 이 표를 읽습니다. 값을 바꾸면 저장하기 전에 누가 걸리는지 먼저 보여 줍니다.</p></div></div>
        <fieldset class="sets"><legend>어느 해의 기준으로 볼까요</legend>${['2026-2', '2027'].map(id => R.RULESETS[id]).map(s => `<label><input type="radio" name="set" value="${s.id}"${s.id === store.state.set ? ' checked' : ''}><b>${esc(s.name)}</b><span>${esc(s.scope)}</span></label>`).join('')}</fieldset><p id="u-note" class="same"></p>
        <table class="grid rules"><thead><tr><th>기준</th><th>값</th><th>근거와 확인 상태</th></tr></thead><tbody id="u-b"></tbody></table><div class="savebar" id="u-bar"></div>`;
      $('.sets', el).addEventListener('change', async e => {
        const id = e.target.value;
        if (store.isEdited() && !(await ask('고친 기준을 버릴까요?', '<p>다른 해의 기준으로 바꾸면 지금 고쳐 둔 값은 사라집니다.</p>', [{ label: '바꾸기', value: true, main: true }, { label: '그대로 두기', value: false }]))) { $(`[name=set][value="${store.state.set}"]`).checked = true; return; }
        store.useSet(id); edit = Object.assign({}, store.values()); this.table(); this.update();
      });
      $('#u-b').addEventListener('input', e => {
        const i = e.target, r = R.RULES.find(x => x.key === i.dataset.key); if (!r) return;
        if (r.type === 'bool') edit[r.key] = i.checked;
        else if (r.type === 'date') { if (i.value) edit[r.key] = i.value; }
        else { const n = Math.round(Number(i.value.replace(/[^\d.]/g, '')) * (r.type === 'won' ? 10000 : 1)); if (n > 0) edit[r.key] = n; }
        if (r.type === 'bool') i.nextElementSibling.textContent = i.checked ? r.on : r.off;
        $(`[data-say="${r.key}"]`).textContent = R.say(r, edit);
        this.bar();
      });
      $('#u-bar').addEventListener('click', e => {
        const b = e.target.closest('[data-r]'); if (!b) return;
        if (b.dataset.r === 'save') { store.editRules(edit); toast('기준을 저장하고 60명을 다시 점검했습니다.'); }
        if (b.dataset.r === 'undo') { edit = Object.assign({}, store.values()); this.table(); }
        if (b.dataset.r === 'base') { store.editRules(R.RULESETS[store.state.set].values); edit = Object.assign({}, store.values()); this.table(); toast('처음 값으로 되돌렸습니다.'); }
        this.bar();
      });
      this.table();
    },
    table() {
      const set = store.state.set;
      $('#u-b').innerHTML = R.RULES.map(r => {
        const b = R.basis(r.id, set), v = edit[r.key], id = 'u-' + r.id;
        const input = r.type === 'bool' ? `<label class="tick"><input type="checkbox" data-key="${r.key}"${v ? ' checked' : ''} aria-label="${esc(r.name)}"> <span>${v ? r.on : r.off}</span></label>`
          : r.type === 'date' ? `<span class="val"><input type="date" id="${id}" data-key="${r.key}" value="${v}" aria-label="${esc(r.name)}">${r.time || ''}</span><span>시연용 일정입니다. 실제 2기는 ${day(R.REAL[r.key])}</span>`
            : `<span class="val"><input type="text" inputmode="decimal" class="num short" id="${id}" data-key="${r.key}" value="${r.type === 'won' ? (v / 10000).toLocaleString('ko-KR') : v}" aria-label="${esc(r.name)}">${r.type === 'won' ? '만 원 ' + r.tail : r.unit}</span>`;
        return `<tr><td><b>${esc(r.name)}</b><span data-say="${r.key}">${esc(R.say(r, edit))}</span></td><td>${input}</td><td>${esc(b.doc)}<span class="lv ${b.level}">${esc(b.verify)}</span></td></tr>`;
      }).join('');
      const s = R.RULESETS[set]; $('#u-note').textContent = s.note; $('#u-note').hidden = !s.note;
      this.bar();
    },
    bar() {
      const cur = store.values(), diff = R.RULES.filter(r => edit[r.key] !== cur[r.key]), v = store.view(), bar = $('#u-bar');
      if (!diff.length) { bar.className = 'savebar'; bar.innerHTML = `<p>지금 기준으로 ${v.off.size}명을 확인해야 합니다.</p>${store.isEdited() ? '<button type="button" class="btn" data-r="base">처음 값으로 되돌리기</button>' : ''}`; return; }
      const p = store.preview(edit), more = p.off.size - v.off.size;
      bar.className = 'savebar on';
      bar.innerHTML = `<p><b>${diff.map(r => esc(r.name)).join(', ')}</b>을 바꾸면 확인할 사람이 ${v.off.size}명${more ? `에서 <b>${p.off.size}명</b>으로 ${more > 0 ? '늘어납니다' : '줄어듭니다'}` : ' 그대로입니다'}.</p><button type="button" class="btn main" data-r="save">저장하고 다시 점검</button><button type="button" class="btn" data-r="undo">취소</button>`;
    },
    update() { if ($('#u-bar')) this.bar(); }
  };

  /* ---------- 기록 ---------- */
  views.log = {
    title: '기록',
    mount(el) {
      el.innerHTML = '<div class="head"><div><h1>기록</h1><p>누가 언제 무엇을 했는지 남습니다. 담당자가 바뀌어도 왜 그렇게 처리했는지 알 수 있습니다.</p></div><p class="row"><button type="button" class="btn" id="l-copy">표로 복사</button><button type="button" class="btn text" id="l-csv">CSV로 저장</button></p></div><table class="grid log"><thead><tr><th>시각</th><th>누가</th><th>무엇을</th></tr></thead><tbody id="l-b"></tbody></table>';
      const rows = () => [['날짜', '시각', '누가', '무엇을']].concat(store.state.log.slice().reverse().map(l => [l.date, l.time, l.who, l.what]));
      $('#l-copy').addEventListener('click', () => copy(tsv(rows()), '기록을 복사했습니다.'));
      $('#l-csv').addEventListener('click', () => save('처리기록.csv', csv(rows()), 'text/csv;charset=utf-8'));
    },
    update() {
      const log = store.state.log;
      $('#l-copy').disabled = $('#l-csv').disabled = !log.length;
      $('#l-b').innerHTML = log.map(l => `<tr><td class="num">${esc(l.time)}</td><td>${esc(l.who)}</td><td>${l.unit ? `<button type="button" class="link" data-open="${l.unit}">${esc(l.what)}</button>` : esc(l.what)}</td></tr>`).join('') || '<tr class="none"><td colspan="3">아직 처리한 일이 없습니다. <a href="#today">오늘 챙길 일</a>에서 시작해 보세요.</td></tr>';
    }
  };
})();
