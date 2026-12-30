/* 첫 화면의 시연 영상. 실제 화면 그림을 이어 그려서, 소리 없이 바로 돌아간다.
 * 속도는 index.html의 data-speed에서 바꾼다. 아래의 초는 모두 1배속 기준이다. */
(function () {
  'use strict';
  const box = document.getElementById('film'), cv = box && box.querySelector('canvas');
  if (!cv || !cv.getContext) return;
  const c = cv.getContext('2d', { alpha: false }), btn = document.getElementById('film-btn'), bar = document.getElementById('film-bar');
  const SPEED = Math.min(4, Math.max(.5, +box.dataset.speed || 1)), DIR = 'assets/film/', FW = 1920, FH = 1080, END = 55.2, A = .08;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 화면 그림: [파일, x, y, 너비, 높이, 처음 쓰는 때] ---------- */
  const PIC = {
    today: ['today', 0, 0, 1600, 1000, 0], todoHover: ['todo-hover', 252, 548, 1092, 82, 8.18],
    mainOpen: ['main-open', 208, 0, 892, 1000, 8.48], panel: ['panel-base', 1100, 0, 500, 1500, 8.48],
    aiHover: ['ai-hover', 1420, 540, 170, 52, 15.38], panelAi: ['panel-ai', 1100, 530, 500, 970, 15.68], edit: ['edit', 1112, 606, 476, 372, 18.4],
    pick1: ['num-s1a', 1300, 674, 216, 34, 18.5], pick2: ['num-s1', 1300, 674, 216, 34, 18.6], wrong1: ['num-w1', 1300, 674, 216, 34, 19.2],
    belowBad: ['below-bad', 1112, 1028, 476, 118, 19.2], warn20: ['warn-20', 1112, 978, 476, 50, 19.2],
    wrong2: ['num-w2', 1300, 674, 216, 34, 19.5], warn260: ['warn-260', 1112, 978, 476, 50, 19.5],
    pick3: ['num-s2a', 1300, 674, 216, 34, 22.1], pick4: ['num-s2', 1300, 674, 216, 34, 22.2], right1: ['num-r1', 1300, 674, 216, 34, 22.8], warn60: ['warn-60', 1112, 978, 476, 50, 22.8],
    sendHover: ['send-hover', 1118, 1010, 170, 60, 24.38], mainSent: ['main-sent', 208, 0, 892, 1000, 24.68], panelSent: ['panel-sent', 1100, 530, 500, 970, 24.68],
    submitHover: ['submit-hover', 1118, 1224, 176, 60, 30.98], passed: ['passed', 0, 0, 1600, 1000, 31.28], closed: ['closed', 208, 0, 1392, 1000, 35.48],
    rest1: ['rest-1', 208, 0, 1392, 660, 37.8], rest2: ['rest-2', 208, 0, 1392, 660, 38.4], rest3: ['rest-3', 208, 0, 1392, 660, 39], rest4: ['rest-4', 208, 0, 1392, 660, 39.6], rest5: ['rest-5', 208, 0, 1392, 660, 40.2],
    allOn: ['all-on', 0, 0, 1600, 1000, 40.88], reportHover: ['report-hover', 244, 327, 146, 60, 43.58], report: ['report', 0, 0, 1600, 1000, 43.88]
  };
  const KEYS = Object.keys(PIC), P = {}, small = innerWidth < 760;
  async function load(k) {
    const im = new Image(); im.decoding = 'async'; im.src = DIR + PIC[k][0] + '.webp'; await im.decode();
    if (small && window.createImageBitmap) {          // 휴대폰에서는 작은 그림으로 바꿔 들고 있는다
      try { P[k] = await createImageBitmap(im, { resizeWidth: Math.round(im.naturalWidth * .55), resizeHeight: Math.round(im.naturalHeight * .55), resizeQuality: 'high' }); return; } catch (e) { /* 안 되면 원래 그림을 쓴다 */ }
    }
    P[k] = im;
  }
  const ready = t => KEYS.every(k => PIC[k][5] > t || P[k]);

  /* ---------- 시간표 ---------- */
  const K = { open: 8.4, scroll1: 12.6, ai: 15.6, pick: 18.6, type1: 19.2, type2: 19.5, pickB: 22.2, type3: 22.8, type4: 23.1, send: 24.6, scroll2: 28.2, submit: 31.2, esc: 35.4, rest: [37.8, 38.4, 39, 39.6, 40.2], all: 40.8, report: 43.8, lamp: 50.4 };
  const START = [810, 344, 1.6], CAM = [
    [0, 3.6, [800, 331, 1.67], 'drift'], [3.6, 1.5, [800, 500, .94]], [5.4, 1.2, [914, 560, 1.4]], [9, 1.2, [1200, 322, 2.4]], [16.2, 1.2, [1102, 430, 1.93]],
    [27, 1.2, [914.5, 402, 1.41]], [31.8, 1.2, [656.5, 242, 2.25]], [35.7, 1, [710, 270, 2]], [44.4, 1.2, [690, 690, 2]], [48, 1.2, [800, 500, .94]], [49.2, 1.15, [800, -720, .94]]];
  const CUR0 = [1180, 930], GO = [[K.open, 640, 604, 'click'], [10.9, 1566, 378], [11.9, 1500, 438], [K.ai, 1546, 192, 'click'], [K.pick - .25, 1316, 314, 'click'], [K.pick + .1, 1335, 314], [K.pickB - .25, 1316, 314, 'click'], [K.pickB + .1, 1335, 314],
    [K.send, 1206, 664, 'click'], [28, 1440, 640], [K.submit, 1214, 700, 'click'], [K.report, 322, 362, 'click'], [46.4, 706, 716]];
  const SHOW = [[6.2, 19], [21.5, 22.65], [23.6, 32.6], [42.4, 48.4]];
  const LABEL = [[-1, 3.4, '모두on, 지원사업 운영 지원 툴', 1310, 103], [6.4, 8.3, '가장 급한 일부터', 1325, 379], [10.2, 12.4, '걸린 이유와 기준', 330, 396], [13.1, 15.3, '요청 글도 미리 준비', 1218, 216],
    [17.3, 19, 'AI는 초안만', 470, 330], [19.8, 22.1, '틀린 금액은 바로 알림', 440, 914], [25, 26.9, '보내는 건 담당자', 450, 936], [28.8, 30.7, '견적서를 받은 뒤', 1637, 677],
    [33, 35.2, '통과해야 켜집니다', 1137, 580], [36.5, 40.4, '나머지 5명도 같은 순서로', 1520, 104], [45.6, 47.9, '보고서까지 자동 정리', 1330, 570]];
  const FOCUS = [[9.3, 27.1, [1100, 0, 500, 1000]], [35.9, 40.95, [150, -60, 1500, 318]]];

  /* ---------- 그리는 도구 ---------- */
  const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x, lerp = (a, b, p) => a + (b - a) * p, out = x => 1 - Math.pow(1 - c01(x), 3);
  const bez = (x1, y1, x2, y2) => x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, m, u; for (let i = 0; i < 20; i++) { m = (a + b) / 2; u = 1 - m; (3 * u * u * m * x1 + 3 * u * m * m * x2 + m * m * m < x) ? a = m : b = m; } return 3 * u * u * m * y1 + 3 * u * m * m * y2 + m * m * m; };
  const glide = bez(.6, 0, .2, 1), knobEase = bez(.3, .7, .2, 1), soft = bez(.25, .1, .25, 1);
  const RED = [176, 48, 32], NAVY = [6, 50, 139], DEEP = [4, 31, 92], WHITE = [255, 255, 255], LAMP = [255, 214, 107], DIM = [92, 124, 196];
  const mix = (a, b, p, o) => `rgba(${a.map((v, i) => Math.round(lerp(v, b[i], p))).join(',')},${o === undefined ? 1 : o})`;
  const SANS = "'Moduon Text', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", HEAD = "Hahmlet, 'Moduon Text', serif";
  function rr(x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const fillRR = (x, y, w, h, r) => { c.beginPath(); rr(x, y, w, h, r); c.fill(); };
  const put = k => { const p = PIC[k]; if (P[k]) c.drawImage(P[k], p[1], p[2], p[3], p[4]); };
  function line(s, x, top, size, lh, font, color, track) {
    c.font = font; if ('letterSpacing' in c) c.letterSpacing = (track || 0) * size + 'px';
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = color; const m = c.measureText('모두on'), a = m.fontBoundingBoxAscent || size * .88, d = m.fontBoundingBoxDescent || size * .22;
    c.fillText(s, x, top + (lh - a - d) / 2 + a); if ('letterSpacing' in c) c.letterSpacing = '0px';
  }
  function chip(s, x, y, o, key) {
    c.save(); c.globalAlpha = o; c.font = `700 44px ${SANS}`; const w = c.measureText(s).width + (key ? 60 : 68), h = 84, r = key ? 16 : 42, dy = (1 - o) * 10;
    c.shadowColor = 'rgba(4,31,92,.28)'; c.shadowBlur = 30 * S; c.shadowOffsetY = 10 * S; c.fillStyle = key ? mix(DIM, DIM, 0) : mix(LAMP, LAMP, 0); fillRR(x - w / 2, y - h / 2 + dy + (key ? 5 : 0), w, h, r);
    c.shadowColor = 'transparent'; c.fillStyle = key ? '#f8fafe' : mix(LAMP, LAMP, 0); fillRR(x - w / 2, y - h / 2 + dy, w, h, r);
    c.fillStyle = '#0c1f58'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y + dy + 2); c.restore();
  }
  function flip(x, y, s) {                              // 스위치 하나가 켜지는 0.3초
    if (s >= .32) return; const k = knobEase(s / .3), q = soft(s / .25);
    c.fillStyle = '#fff'; c.fillRect(x - 1, y - 1, 46, 27); c.fillStyle = mix(RED, NAVY, q); fillRR(x, y, 44, 25, 12.5);
    c.fillStyle = mix(WHITE, NAVY, q); fillRR(x + 2, y + 2, 40, 21, 10.5); c.fillStyle = mix(RED, LAMP, q); c.beginPath(); c.arc(x + 12.8 + 18.4 * k, y + 12.5, 8.4, 0, 7); c.fill();
  }
  const TRACK = [281.5, 438.6, 595.8, 739.1, 882.4, 1039.5], TY = 192.5, REST = [5, 0, 1, 3, 4];
  const wheel = (t, at) => 1 - Math.pow(1 - c01((t - at) / .55), 3), scroll = t => 380 * wheel(t, K.scroll1) + 180 * wheel(t, K.scroll2);

  /* ---------- 창 안 ---------- */
  function screen(t) {
    if (t < K.open + A) { put('today'); if (t > K.open - .22) put('todoHover'); return; }
    if (t < K.submit + A) {
      put('today'); put(t < K.send + A ? 'mainOpen' : 'mainSent');
      c.save(); c.beginPath(); c.rect(1100, 0, 500, 1000); c.clip(); c.fillStyle = '#fff'; c.fillRect(1100, 0, 500, 1000); c.translate(0, -scroll(t)); put('panel');
      if (t < K.ai + A) { if (t > K.ai - .22) put('aiHover'); }
      else if (t < K.send + A) {
        put('panelAi');
        if (t >= K.type1 && t < K.type4 && P.panelAi) {
          const p = P.panelAi, z = (p.naturalWidth || p.width) / 500; c.drawImage(p, 0, 556 * z, 500 * z, 414 * z, 1100, 1106, 500, 414);
          put('belowBad'); put(t < K.type2 ? 'warn20' : t < K.type3 ? 'warn260' : 'warn60');
        }
        if (t >= K.pick - .2) {
          put('edit'); const n = t < K.pick - .1 ? '' : t < K.pick ? 'pick1' : t < K.type1 ? 'pick2' : t < K.type2 ? 'wrong1' : t < K.pickB - .1 ? 'wrong2' : t < K.pickB ? 'pick3' : t < K.type3 ? 'pick4' : t < K.type4 ? 'right1' : '';
          if (n) put(n);
        }
        if (t > K.send - .22) put('sendHover');
      } else { put('panelSent'); if (t > K.submit - .22) put('submitHover'); }
      c.restore(); return;
    }
    if (t < K.esc + A) { put('passed'); const s = t - K.submit - A; flip(TRACK[2], TY, s); flip(1125, 26, s); return; }
    if (t < K.all + A) { put('passed'); put('closed'); K.rest.forEach((at, i) => { if (t >= at) { put('rest' + (i + 1)); flip(TRACK[REST[i]], TY, t - at); } }); return; }
    if (t < K.report + A) { put('allOn'); if (t > K.report - .22) put('reportHover'); return; }
    put('report');
  }

  /* ---------- 카메라와 커서 ---------- */
  function cam(t) {
    let v = START;
    for (const [at, d, to, kind] of CAM) {
      if (t < at) break; const p = kind ? c01((t - at) / d) : glide((t - at) / d);
      const w = lerp(1 / v[2], 1 / to[2], p); v = [lerp(v[0], to[0], p), lerp(v[1], to[1], p), 1 / w];
    }
    return v;
  }
  function pointer(t) {
    let x = CUR0[0], y = CUR0[1], prev = 0, press = 0;
    for (const [at, X, Y, kind] of GO) {
      const far = Math.hypot(X - x, Y - y), arrive = at - (kind ? .16 : 0), d = Math.min(.35 + far / 900, Math.max(.1, arrive - prev - .05));
      if (t <= arrive - d) break;
      const p = glide((t - arrive + d) / d), bow = Math.sin(Math.PI * p) * Math.min(26, far * .05);
      if (kind && t > at - .04 && t < at + .16) press = 1;
      const nx = lerp(x, X, p) - (Y - y) / (far || 1) * bow, ny = lerp(y, Y, p) + (X - x) / (far || 1) * bow;
      if (p < 1) return [nx, ny, press];
      x = X; y = Y; prev = at;
    }
    return [x, y, press];
  }
  const ARROW = window.Path2D ? new Path2D('M0 0v26.500l6.300-5.800 4.200 9.900 5.200-2.200-4.200-9.700h8.500z') : null;

  /* ---------- 한 장면 ---------- */
  let S = 1;
  const oval = (x, y, rx, ry, a, b, stop) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, a); g.addColorStop(stop, b); c.fillStyle = g; c.fillRect(-9, -9, 18, 18); c.restore(); };
  function draw(t) {
    S = cv.width / FW; c.setTransform(S, 0, 0, S, 0, 0); c.imageSmoothingQuality = 'high';
    const [cx, cy, z] = cam(t), edge = 1 / z, L = 960 - cx * z, U = 540 - cy * z, full = L < 0 && U < 0 && L + 1600 * z > FW && U + 1000 * z > FH;
    if (!full) {                                        // 창 뒤의 커다란 스위치
      const on = knobEase((t - K.lamp) / .42), lit = out((t - K.lamp - .16) / .75);
      oval(960, 432, 2304, 1296, mix(NAVY, NAVY, 0), mix(DEEP, DEEP, 0), 1);
      if (lit > 0) { c.save(); c.beginPath(); c.arc(614 + 692 * on, 540, 1720 * lit, 0, 7); c.clip(); oval(1305.6, 540, 1728, 1188, '#ffe9a6', '#ffd66b', .62); c.restore(); }
      c.fillStyle = mix(DEEP, NAVY, .4 + .6 * on); fillRR(130, 56, 1660, 968, 484);
      if (on < 1) { c.strokeStyle = mix(DIM, DIM, 0, .7 * (1 - on)); c.lineWidth = 10; c.beginPath(); rr(135, 61, 1650, 958, 479); c.stroke(); }
      c.fillStyle = mix(DIM, LAMP, on); c.beginPath(); c.arc(614 + 692 * on, 540, 346, 0, 7); c.fill();
    }
    if (U < FH && U + 1000 * z > 0) {
      c.save(); c.translate(L, U); c.scale(z, z);
      if (!full) { c.save(); c.shadowColor = 'rgba(2,14,48,.45)'; c.shadowBlur = 70 * S; c.shadowOffsetY = 26 * S; c.fillStyle = '#f8fafe'; fillRR(0, 0, 1600, 1000, 18); c.restore(); }
      c.beginPath(); rr(0, 0, 1600, 1000, 18); c.clip(); screen(t);
      for (const [a, b, h] of FOCUS) { const o = Math.min(c01((t - a) / .5), 1 - c01((t - b) / .4)); if (o > 0 && t > a) { c.fillStyle = `rgba(238,243,252,${.86 * o})`; c.beginPath(); c.rect(0, 0, 1600, 1000); c.rect(h[0], h[1], h[2], h[3]); c.fill('evenodd'); } }
      c.restore();
    }
    const seen = SHOW.reduce((m, [a, b]) => Math.max(m, Math.min(c01((t - a) / .2), 1 - c01((t - b) / .2))), 0);
    if (seen > 0 && ARROW) {
      const [x, y, down] = pointer(t), k = (z < 1.2 ? 1.25 : 1.65) * (down ? .88 : 1); c.save(); c.globalAlpha = seen; c.translate(L + x * z, U + y * z); c.scale(k, k);
      c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6 * S; c.shadowOffsetY = 2 * S; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 3.6; c.stroke(ARROW); c.shadowColor = 'transparent'; c.fillStyle = '#0b1020'; c.fill(ARROW); c.restore();
    }
    for (const [a, b, s, x, y] of LABEL) { const o = Math.min(out((t - a) / .3), 1 - c01((t - b) / .25)); if (t > a && o > 0) chip(s, x, y, o); }
    const esc = Math.min(out((t - 35.15) / .15), 1 - c01((t - 36) / .2)); if (t > 35.15 && esc > 0) chip('Esc', 1111, 119, esc, 1);
    if (t > 51) {
      const p = out((t - 51) / .6), q = out((t - 51.6) / .6), x = 268 - 34 * (1 - p), y = 268 - 24 * (1 - q); c.save();
      c.globalAlpha = p; line('모두on', x, 306, 190, 212.8, `700 190px ${HEAD}`, '#f8fafe', -.03); line('빠짐없이, 마감 전에', x, 532.8, 60, 78, `700 60px ${SANS}`, '#ffd66b');
      c.globalAlpha = q; line('임채은이 만든 비공식 개인 시제품', y, 634, 36, 50.4, `500 36px ${SANS}`, '#d6deee'); line('화면 속 정보는 모두 가상입니다', y, 690.4, 36, 50.4, `500 36px ${SANS}`, '#d6deee'); c.restore();
    }
    if (tail && t < .9) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - soft(t / .9); c.drawImage(tail, 0, 0, cv.width, cv.height); c.restore(); }
  }

  /* ---------- 재생 ---------- */
  let t = 0, last = 0, want = !still.matches, near = true, raf = 0, tail = null, begun = false;
  function size() { const w = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)); if (w && Math.abs(w - cv.width) > 1) { cv.width = w; cv.height = Math.round(w * FH / FW); if (begun) draw(t); } }
  function tick(now) {
    raf = 0; if (!want || !near || document.hidden) return;
    const d = Math.min(.1, last ? (now - last) / 1000 : 0) * SPEED; last = now;
    if (ready(t + d)) t += d;                           // 아직 못 받은 그림이 있으면 그 자리에서 기다린다
    if (t >= END) { tail = tail || document.createElement('canvas'); tail.width = cv.width; tail.height = cv.height; draw(END - .01); tail.getContext('2d').drawImage(cv, 0, 0); t = 0; }
    draw(t); if (bar) bar.style.transform = `scaleX(${t / END})`; raf = requestAnimationFrame(tick);
  }
  function go() { if (begun && !raf && want && near && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  function say() { box.classList.toggle('playing', want); btn.querySelector('span').textContent = want ? '멈추기' : '재생하기'; }
  function toggle() { want = !want; say(); go(); }
  btn.addEventListener('click', toggle); cv.addEventListener('click', toggle); document.addEventListener('visibilitychange', go); say();
  if ('IntersectionObserver' in window) new IntersectionObserver(e => { near = e[e.length - 1].isIntersecting; go(); }, { threshold: .15 }).observe(cv);
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else addEventListener('resize', size);
  const fonts = document.fonts ? Promise.race([Promise.all([document.fonts.load(`700 44px ${SANS}`, '모두on, 지원사업 운영 지원 툴'), document.fonts.load(`500 36px ${SANS}`, '임채은이'), document.fonts.load(`700 190px ${HEAD}`, '모두on')]), new Promise(r => setTimeout(r, 1500))]).catch(() => {}) : 0;
  (async function () {
    size(); await Promise.all([load('today'), fonts]); begun = true; box.classList.add('ready'); size(); draw(0); go();
    for (let i = 1; i < KEYS.length; i += 4) await Promise.all(KEYS.slice(i, i + 4).map(k => load(k).catch(() => load(k)).catch(() => {})));
  })().catch(() => { box.hidden = true; });
  box.film = { seek(x) { want = false; say(); t = x; draw(t); }, ready: () => ready(END), get t() { return t; } };
})();
