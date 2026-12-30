/* 두 화면이 함께 쓰는 작은 도구: 글자 바꿔 쓰기, 알림, 복사, 대화 상자, 스위치 그리기 */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  /* 이 브라우저에서 보관을 막아 두었으면 없는 채로 돈다 */
  const storage = (() => { try { const s = window.localStorage; s.setItem('moduon.test', '1'); s.removeItem('moduon.test'); return s; } catch (e) { return null; } })();

  let timer;
  function toast(text) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    const home = $('dialog[open]') || document.body;       // 열린 대화 상자 뒤로 숨지 않게 한다
    if (t.parentNode !== home) home.appendChild(t);
    t.textContent = text; requestAnimationFrame(() => t.classList.add('show'));
    clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  async function copy(text, done) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const a = document.createElement('textarea'); a.value = text; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      ($('dialog[open]') || document.body).appendChild(a); a.select();
      try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
      a.remove();
    }
    toast(ok ? done || '복사했습니다.' : '복사하지 못했습니다. 글을 직접 골라 복사해 주세요.');
    return ok;
  }
  function save(name, text, type) {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(`${name} 파일로 저장합니다. 저장되지 않으면 복사를 써 주세요.`);
    } catch (e) { toast('파일로 저장하지 못했습니다. 복사를 써 주세요.'); }
  }
  /* 화면 안에서 묻는 상자. 고른 버튼의 값을 돌려준다 */
  function ask(title, html, buttons) {
    return new Promise(res => {
      const d = document.createElement('dialog');
      d.innerHTML = `<h2>${esc(title)}</h2><div>${html}</div><div class="row">${buttons.map((b, i) => `<button type="button" class="btn${b.main ? ' main' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`;
      document.body.appendChild(d);
      let v = null;
      d.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { v = buttons[+b.dataset.i].value; const box = d; const r = buttons[+b.dataset.i].read ? buttons[+b.dataset.i].read(box) : v; v = r; d.close(); } });
      d.addEventListener('close', () => { d.remove(); res(v); });
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    });
  }

  /* ---------- 스위치 ----------
   * 확인할 사람만 스위치로 그린다. 사람이 그대로면 다시 그리지 않고 켜지는 움직임만 보여 준다. */
  function switches(el, opt) {
    let shown = '';
    el.classList.add('sws'); el.setAttribute('role', 'group'); el.setAttribute('aria-label', opt.label);
    el.addEventListener('click', e => { const d = e.target.closest('.sw'); if (d) opt.pick(+d.dataset.no); });
    const find = no => $(`.sw[data-no="${no}"]`, el);
    return {
      find,
      set(units, off, by) {
        const key = units.map(u => u.no).join();
        if (key !== shown) { shown = key; el.innerHTML = units.map(u => `<button type="button" class="sw" data-no="${u.no}"><span class="track" aria-hidden="true"></span><span class="who-no" aria-hidden="true">${esc(u.team)}</span></button>`).join(''); }
        units.forEach(u => {
          const d = find(u.no), no = off.has(u.no);
          d.classList.toggle('on', !no); d.classList.toggle('off', no);
          d.setAttribute('aria-label', `${u.team}, ${no ? '확인 필요: ' + (by[u.no] || []).map(x => x.short).join(', ') : '점검 통과'}`);
        });
      },
      pick: no => $$('.sw', el).forEach(d => d.classList.toggle('picked', +d.dataset.no === no))
    };
  }

  root.UI = { esc, $, $$, storage, toast, copy, save, ask, switches };
})(window);
