/*
 * 제출 파일에서 글자 꺼내기
 *
 * 한글(.hwp, .hwpx), 워드(.docx), 글자 파일(.txt, .md, .csv)을 브라우저 안에서 읽습니다.
 * 파일은 어디로도 보내지 않습니다. 바깥 라이브러리도 쓰지 않습니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ModuReader = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const fail = m => { const e = new Error(m); e.friendly = true; return e; };
  const LIMIT = 20 * 1024 * 1024;

  async function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') throw fail('이 브라우저에서는 압축된 문서를 풀 수 없습니다. 글을 복사해 붙여 넣어 주세요.');
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter();
    w.write(bytes).catch(() => {}); w.close().catch(() => {});
    const out = []; let n = 0; const r = ds.readable.getReader();
    try {
      for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); n += value.length; if (n > LIMIT * 5) throw fail('문서가 너무 큽니다.'); }
    } catch (e) { if (e.friendly) throw e; if (!n) throw fail('문서의 압축을 풀지 못했습니다. 파일이 깨졌는지 확인해 주세요.'); }
    const all = new Uint8Array(n); let p = 0; out.forEach(b => { all.set(b, p); p += b.length; });
    return all;
  }
  const utf8 = b => new TextDecoder('utf-8').decode(b);
  const entity = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');

  /* ---------- 압축 묶음(.hwpx, .docx) ---------- */
  function unzipList(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let end = -1;
    for (let i = b.length - 22; i >= 0 && i > b.length - 66000; i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw fail('문서 묶음을 읽지 못했습니다.');
    const n = v.getUint16(end + 10, true); let p = v.getUint32(end + 16, true);
    const list = {};
    for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      list[utf8(b.subarray(p + 46, p + 46 + nl))] = { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) };
      p += 46 + nl + xl + cl;
    }
    return { list, get: async name => {
      const f = list[name]; if (!f) return null;
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
      const raw = b.subarray(s, s + f.size);
      return f.method === 8 ? inflate(raw) : raw;
    } };
  }
  const strip = (xml, p, t, tab) => entity(xml.replace(tab, '<' + t + '>\t</' + t + '>')
    .replace(new RegExp('</' + p + '>', 'g'), '<' + t + '>\n</' + t + '>')
    .match(new RegExp('<' + t + '(?:\\s[^>]*)?>[\\s\\S]*?</' + t + '>', 'g'))?.map(s => s.replace(/<[^>]+>/g, '')).join('') || '');
  async function hwpx(b) {
    const z = unzipList(b);
    const names = Object.keys(z.list).filter(n => /Contents\/section\d+\.xml$/i.test(n)).sort((a, c) => parseInt(a.match(/(\d+)\.xml/)[1]) - parseInt(c.match(/(\d+)\.xml/)[1]));
    if (!names.length) throw fail('한글 문서의 본문을 찾지 못했습니다.');
    const out = []; for (const n of names) out.push(strip(utf8(await z.get(n)), 'hp:p', 'hp:t', /<hp:tab\b[^>]*\/>/g));
    return out.join('\n');
  }
  async function docx(b) {
    const x = await unzipList(b).get('word/document.xml');
    if (!x) throw fail('워드 문서의 본문을 찾지 못했습니다.');
    return strip(utf8(x), 'w:p', 'w:t', /<w:tab\/>/g);
  }

  /* ---------- 한글 5.0(.hwp) ----------
   * 복합 문서 안의 BodyText/Section 흐름을 찾아 압축을 풀고, 문단 글자 레코드만 읽는다. */
  function compound(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const ss = 1 << v.getUint16(30, true), ms = 1 << v.getUint16(32, true), cut = v.getUint32(56, true), END = 0xFFFFFFFA;
    const off = s => (s + 1) * ss;
    const fatAt = []; for (let i = 0; i < 109; i++) { const s = v.getUint32(76 + i * 4, true); if (s < END) fatAt.push(s); }
    let d = v.getUint32(68, true);
    for (let g = 0; d < END && g < 4096; g++) { for (let i = 0; i < ss / 4 - 1; i++) { const s = v.getUint32(off(d) + i * 4, true); if (s < END) fatAt.push(s); } d = v.getUint32(off(d) + ss - 4, true); }
    const fat = []; fatAt.forEach(s => { for (let i = 0; i < ss / 4; i++) fat.push(v.getUint32(off(s) + i * 4, true)); });
    const chain = s => { const out = []; for (let g = 0; s < END && g < 1e6; g++) { out.push(s); s = fat[s]; if (s === undefined) break; } return out; };
    const join = (list, size, at, src) => { const o = new Uint8Array(list.length * size); list.forEach((s, i) => o.set(src.subarray(at(s), at(s) + size), i * size)); return o; };
    const dir = join(chain(v.getUint32(48, true)), ss, off, b), dv = new DataView(dir.buffer);
    const ents = [];
    for (let i = 0; i + 128 <= dir.length; i += 128) {
      const nl = dv.getUint16(i + 64, true); let name = '';
      for (let k = 0; k < nl / 2 - 1; k++) name += String.fromCharCode(dv.getUint16(i + k * 2, true));
      ents.push({ name, type: dir[i + 66], left: dv.getUint32(i + 68, true), right: dv.getUint32(i + 72, true), child: dv.getUint32(i + 76, true), start: dv.getUint32(i + 116, true), size: dv.getUint32(i + 120, true) });
    }
    const mfat = []; const mf = join(chain(v.getUint32(60, true)), ss, off, b), mv = new DataView(mf.buffer); for (let i = 0; i + 4 <= mf.length; i += 4) mfat.push(mv.getUint32(i, true));
    const mini = join(chain(ents[0].start), ss, off, b);
    const read = e => {
      if (e.size >= cut) return join(chain(e.start), ss, off, b).subarray(0, e.size);
      const l = []; let s = e.start; for (let g = 0; s < END && g < 1e5; g++) { l.push(s); s = mfat[s]; if (s === undefined) break; }
      return join(l, ms, x => x * ms, mini).subarray(0, e.size);
    };
    const kids = i => { const out = [], go = k => { if (k >= ents.length) return; go(ents[k].left); out.push(ents[k]); go(ents[k].right); }; go(ents[i].child); return out; };
    return { ents, read, root: () => kids(0), kids: name => { const i = ents.findIndex(e => e.name === name && e.type === 1); return i < 0 ? [] : kids(i); } };
  }
  const EXT = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  function paraText(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let s = '';
    for (let i = 0; i + 2 <= b.length; i += 2) {
      const c = v.getUint16(i, true);
      if (c === 9) { s += '\t'; i += 14; } else if (EXT.has(c)) i += 14;
      else if (c === 10) s += '\n'; else if (c === 24) s += '-'; else if (c === 30 || c === 31) s += ' '; else if (c >= 32) s += String.fromCharCode(c);
    }
    return s;
  }
  async function hwp(b) {
    const c = compound(b);
    const head = c.root().find(e => e.name === 'FileHeader');
    if (!head) throw fail('한글 문서 형식이 아닙니다.');
    const flag = new DataView(c.read(head).slice().buffer).getUint32(36, true);
    if (flag & 2) throw fail('암호가 걸린 한글 문서입니다. 암호를 풀고 다시 넣어 주세요.');
    if (flag & 4) throw fail('배포용으로 저장된 한글 문서는 읽을 수 없습니다. 일반 문서로 다시 받아 주세요.');
    const secs = c.kids('BodyText').filter(e => /^Section\d+$/.test(e.name)).sort((a, d) => +a.name.slice(7) - +d.name.slice(7));
    if (!secs.length) throw fail('한글 문서의 본문을 찾지 못했습니다.');
    const out = [];
    for (const e of secs) {
      const raw = c.read(e), s = flag & 1 ? await inflate(raw) : raw, v = new DataView(s.buffer, s.byteOffset, s.byteLength);
      for (let p = 0; p + 4 <= s.length;) {
        const h = v.getUint32(p, true); let n = h >>> 20; p += 4;
        if (n === 0xFFF) { n = v.getUint32(p, true); p += 4; }
        if ((h & 0x3FF) === 67) out.push(paraText(s.subarray(p, p + n)));
        p += n;
      }
    }
    return out.join('\n');
  }

  function plain(b) {
    if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
    catch (e) { return new TextDecoder('euc-kr').decode(b); }          // 옛 메모장으로 저장한 글
  }

  async function read(name, buffer) {
    const b = new Uint8Array(buffer);
    if (!b.length) throw fail('빈 파일입니다.');
    if (b.length > LIMIT) throw fail('20MB가 넘는 파일은 읽지 않습니다. 그림을 뺀 문서를 넣어 주세요.');
    let text;
    if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) {
      if (/\.(doc|xls|ppt)$/i.test(name)) throw fail('옛 오피스 형식은 읽지 못합니다. .docx로 저장하거나 글을 붙여 넣어 주세요.');
      text = await hwp(b);
    } else if (b[0] === 0x50 && b[1] === 0x4B) {
      const names = Object.keys(unzipList(b).list);
      if (names.some(n => /Contents\/section\d+\.xml$/i.test(n))) text = await hwpx(b);
      else if (names.includes('word/document.xml')) text = await docx(b);
      else throw fail('한글이나 워드 문서가 아닙니다.');
    } else if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) throw fail('PDF는 읽지 못합니다. PDF를 열어 글을 복사한 뒤 붙여 넣어 주세요.');
    else if (/\.(txt|md|csv|tsv)$/i.test(name)) text = plain(b);
    else throw fail('한글(.hwp, .hwpx), 워드(.docx), 글자 파일(.txt)만 읽을 수 있습니다.');
    text = text.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) throw fail('문서에서 글자를 찾지 못했습니다. 그림으로만 된 문서일 수 있습니다.');
    return text;
  }
  return { read };
});
