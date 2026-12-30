/* Đề thi thử MOS Word 45 phút: nội dung Đề 1 (6 project / 30 task) và bộ chấm tệp .docx dùng chung cho các đề.
   Tệp học sinh nộp được đọc ngay trong trình duyệt, không gửi lên máy chủ.
   Mỗi task có check(d) trả về danh sách [đạt?, "điều còn thiếu"]; task đạt khi mọi mục đều đạt. */
(function () {
  'use strict';

  /* ---------- Đọc tệp .docx (ZIP) ---------- */
  async function unzip(buffer) {
    const v = new DataView(buffer), files = {};
    let e = buffer.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Tệp không phải là tài liệu Word .docx hợp lệ (hoặc đang được đặt mật khẩu).');
    const count = v.getUint16(e + 10, true);
    let p = v.getUint32(e + 16, true);
    for (let i = 0; i < count; i++) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const off = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buffer, p + 46, nl));
      if (/\.(xml|rels)$/i.test(name)) {
        const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
        const raw = new Blob([new Uint8Array(buffer, start, size)]);
        files[name.replace(/^\//, '')] = method === 0 ? await raw.text()
          : await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
      p += 46 + nl + xl + cl;
    }
    return files;
  }

  /* ---------- Tiện ích XML (so theo tên cục bộ, bỏ qua tiền tố) ---------- */
  const all = (n, name) => n ? Array.from(n.getElementsByTagNameNS('*', name)) : [];
  const kid = (n, name) => n ? Array.from(n.children).find(c => c.localName === name) || null : null;
  const kids = (n, name) => n ? Array.from(n.children).filter(c => c.localName === name) : [];
  const at = (n, name) => {
    if (!n) return null;
    const a = Array.from(n.attributes).find(x => x.localName === name);
    return a ? a.value : null;
  };
  const isOn = n => !!n && !['0', 'false', 'off', 'none'].includes(at(n, 'val'));
  const up = (n, name) => { while (n && n.localName !== name) n = n.parentElement; return n; };
  const clean = s => (s || '').normalize('NFC').replace(/[\u00a0\s]+/g, ' ').trim();
  const low = s => clean(s).toLowerCase();
  const same = (a, b) => low(a).replace(/[.\s]+$/, '') === low(b).replace(/[.\s]+$/, '');
  const near = (a, b, t) => a !== null && a !== '' && Math.abs(Number(a) - b) <= t;

  /* Chữ của riêng đoạn p (không lấy chữ trong text box lồng bên trong, không lấy chữ đã xoá) */
  function ptext(p) {
    let s = '';
    (function walk(n) {
      for (const c of n.children) {
        const k = c.localName;
        if (k === 'p' || k === 'del' || k === 'moveFrom' || k === 'pPr' || k === 'rPr') continue;
        if (k === 't') s += c.textContent;
        else if (k === 'tab' || k === 'br') s += ' ';
        else if (k === 'noBreakHyphen') s += '-';
        else if (k === 'sym') s += String.fromCharCode(parseInt(at(c, 'char') || '20', 16));
        else walk(c);
      }
    })(p);
    return clean(s);
  }

  class Docx {
    static async open(buffer) {
      if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này quá cũ để chấm bài. Hãy dùng Chrome hoặc Edge bản mới.');
      const d = new Docx();
      d.files = await unzip(buffer);
      d.cache = {};
      const root = d.rels('');
      const main = root.find(r => /\/officeDocument$/.test(r.type));
      if (!main) throw new Error('Tệp không phải là tài liệu Word .docx.');
      d.mainPath = main.target;
      d.doc = d.xml(main.target);
      if (!d.doc) throw new Error('Không đọc được nội dung tài liệu.');
      all(d.doc, 'Fallback').forEach(n => n.remove());
      d.body = all(d.doc, 'body')[0];
      d.mainRels = d.rels(main.target);
      const core = root.find(r => /core-properties$/.test(r.type));
      d.core = core && d.xml(core.target);
      d.styles = d.part('styles'); d.numbering = d.part('numbering'); d.settings = d.part('settings');
      d.comments = d.part('comments'); d.commentsEx = d.part('commentsExtended'); d.footnotes = d.part('footnotes');
      d.paras = all(d.body, 'p').map(el => ({ el, text: ptext(el), sec: 0 }));
      // Gán số thứ tự section cho từng đoạn
      d.sects = [];
      d.paras.forEach(q => {
        if (up(q.el.parentElement, 'txbxContent')) return;
        q.sec = d.sects.length;
        const s = kid(kid(q.el, 'pPr'), 'sectPr');
        if (s) d.sects.push(s);
      });
      const last = kid(d.body, 'sectPr');
      if (last) d.sects.push(last);
      return d;
    }
    rels(path) {
      const i = path.lastIndexOf('/'), dir = path.slice(0, i + 1);
      const x = this.xml(dir + '_rels/' + path.slice(i + 1) + '.rels');
      return all(x, 'Relationship').map(r => {
        let t = at(r, 'Target') || '';
        if (at(r, 'TargetMode') !== 'External') {
          const seg = (t[0] === '/' ? t.slice(1) : dir + t).split('/'), out = [];
          seg.forEach(s => s === '..' ? out.pop() : s !== '.' && out.push(s));
          t = out.join('/');
        }
        return { id: at(r, 'Id'), type: at(r, 'Type') || '', target: t };
      });
    }
    xml(path) {
      if (!(path in this.cache)) {
        const s = this.files[path];
        const x = s ? new DOMParser().parseFromString(s, 'application/xml') : null;
        this.cache[path] = x && !x.getElementsByTagName('parsererror').length ? x : null;
      }
      return this.cache[path];
    }
    part(type) { const r = this.mainRels.find(r => r.type.endsWith('/' + type)); return r ? this.xml(r.target) : null; }
    parts(type) { return this.mainRels.filter(r => r.type.endsWith('/' + type)).map(r => this.xml(r.target)).filter(Boolean); }
    get text() { return low(this.paras.map(p => p.text).join('\n')); }
    para(start) { const s = low(start); return this.paras.find(p => low(p.text).startsWith(s)) || null; }
    // Tiêu đề trong bài, bỏ qua dòng cùng chữ nằm trong mục lục
    heading(t) { return this.paras.filter(p => same(p.text, t) && !/^toc/.test(this.styleOf(p.el))).pop() || null; }
    styleOf(p) {
      const id = at(kid(kid(p, 'pPr'), 'pStyle'), 'val');
      if (!id) return 'normal';
      const s = all(this.styles, 'style').find(x => at(x, 'styleId') === id);
      return low(s ? at(kid(s, 'name'), 'val') : id);
    }
    tables() { return all(this.body, 'tbl'); }
    tableBy(first) { return this.tables().find(t => same(this.rows(t)[0] && this.rows(t)[0][0], first)) || null; }
    trs(t) { return all(t, 'tr').filter(r => up(r, 'tbl') === t); }
    rows(t) { return this.trs(t).map(r => all(r, 'tc').map(c => clean(all(c, 'p').map(ptext).join(' ')))); }
    numbering_of(p) {
      const np = kid(kid(p, 'pPr'), 'numPr');
      const id = at(kid(np, 'numId'), 'val'), lv = at(kid(np, 'ilvl'), 'val') || '0';
      const num = all(this.numbering, 'num').find(n => at(n, 'numId') === id);
      if (!num) return null;
      const ov = kids(num, 'lvlOverride').find(o => at(o, 'ilvl') === lv);
      const ab = all(this.numbering, 'abstractNum').find(a => at(a, 'abstractNumId') === at(kid(num, 'abstractNumId'), 'val'));
      const l = kid(ov, 'lvl') || kids(ab, 'lvl').find(x => at(x, 'ilvl') === lv);
      const so = at(kid(ov, 'startOverride'), 'val');
      return l && { id, start: Number(so !== null ? so : at(kid(l, 'start'), 'val')), font: at(kid(kid(l, 'rPr'), 'rFonts'), 'ascii'), fmt: at(kid(l, 'numFmt'), 'val'), text: at(kid(l, 'lvlText'), 'val') };
    }
    diagramTexts() {
      return this.parts('diagramData').map(x => all(x, 'pt').map(p => clean(all(p, 't').filter(t => !t.children.length).map(t => t.textContent).join(''))).filter(Boolean));
    }
    commentList() {
      return all(this.comments, 'comment').map(c => {
        const ps = all(c, 'p');
        return { id: at(c, 'id'), text: clean(ps.map(ptext).join(' ')), paraIds: ps.map(p => at(p, 'paraId')).filter(Boolean) };
      });
    }
    commentEx(c) { return c && all(this.commentsEx, 'commentEx').find(x => c.paraIds.includes(at(x, 'paraId'))) || null; }
    // Phần chữ được bôi chọn khi gắn bình luận
    commentAnchor(id) {
      let on = false, s = '';
      const w = this.doc.createTreeWalker(this.body, 1);
      while (w.nextNode()) {
        const n = w.currentNode;
        if (n.localName === 'commentRangeStart' && at(n, 'id') === id) on = true;
        else if (n.localName === 'commentRangeEnd' && at(n, 'id') === id) break;
        else if (on && n.localName === 't') s += n.textContent;
      }
      return clean(s);
    }
  }

  const cp = s => '<button type="button" class="cp" title="Bấm để sao chép">' + s + '</button>';
  const ui = s => '<b>' + s + '</b>';
  const missing = what => [[false, 'Không tìm thấy ' + what + ' trong tệp.']];

  /* ---------- Đề thi ---------- */
  const SKILLS = {
    1: 'Quản lý tài liệu', 2: 'Văn bản, đoạn văn, section', 3: 'Bảng và danh sách',
    4: 'Tham chiếu', 5: 'Thành phần đồ họa', 6: 'Cộng tác trên tài liệu'
  };
  const FILES = '../documents/mos-word/de-thi-thu/mo-phong-45-phut/';

  const PROJECTS = [
    {
      name: 'Khoa học trẻ', file: 'Project1_KhoaHocTre.docx',
      intro: 'Em đang hoàn thiện bản tin của Câu lạc bộ Khoa học trước khi phát hành.',
      marks: ['câu lạc bộ có gì?', 'góc thử nghiệm tại nhà', 'dự án nổi bật'],
      tasks: [
        { skill: 1, title: 'Lề trang',
          text: `Đặt lề ${ui('Top')} và ${ui('Bottom')} là ${cp('0.75"')}, lề ${ui('Left')} và ${ui('Right')} là ${cp('1"')} cho toàn bộ tài liệu.`,
          steps: 'Layout → Margins → Custom Margins… → nhập Top, Bottom 0.75", Left, Right 1" → Apply to: Whole document → OK.',
          check: d => {
            const m = d.sects.map(s => kid(s, 'pgMar')), ok = (k, v) => m.length > 0 && m.every(x => near(at(x, k), v, 15));
            return [[ok('top', 1080) && ok('bottom', 1080), 'Lề Top/Bottom chưa phải 0.75".'], [ok('left', 1440) && ok('right', 1440), 'Lề Left/Right chưa phải 1".']];
          } },
        { skill: 1, title: 'Viền trang',
          text: `Thêm viền trang (${ui('Page Border')}) kiểu ${ui('Shadow')}, nét liền, màu ${ui('Blue')} (nhóm Standard Colors), độ dày ${ui('1½ pt')} cho toàn bộ tài liệu.`,
          steps: 'Design → Page Borders → Setting: Shadow → Style: nét liền → Color: Blue (Standard Colors) → Width: 1½ pt → Apply to: Whole document → OK.',
          check: d => {
            const sides = d.sects.flatMap(s => ['top', 'left', 'bottom', 'right'].map(k => kid(kid(s, 'pgBorders'), k)));
            const ev = f => sides.length > 0 && sides.every(b => b && f(b));
            return [[ev(b => at(b, 'val') === 'single'), 'Chưa có đủ 4 cạnh viền trang nét liền.'],
              [ev(b => ['1', 'true', 'on'].includes(at(b, 'shadow'))), 'Kiểu viền chưa phải Shadow.'],
              [ev(b => (at(b, 'color') || '').toUpperCase() === '0070C0'), 'Màu viền chưa phải Blue trong Standard Colors.'],
              [ev(b => at(b, 'sz') === '12'), 'Độ dày viền chưa phải 1½ pt.']];
          } },
        { skill: 1, title: 'Số trang',
          text: `Chèn số trang ở cuối trang (${ui('Bottom of Page')}) theo mẫu ${ui('Plain Number 2')}.`,
          steps: 'Insert → Page Number → Bottom of Page → Plain Number 2.',
          check: d => {
            const ps = d.parts('footer').flatMap(f => all(f, 'p')).filter(p =>
              all(p, 'instrText').some(i => /\bPAGE\b/.test(i.textContent)) || all(p, 'fldSimple').some(i => /\bPAGE\b/.test(at(i, 'instr') || '')));
            return [[ps.length > 0, 'Chưa có số trang ở chân trang (footer).'],
              [ps.some(p => at(kid(kid(p, 'pPr'), 'jc'), 'val') === 'center'), 'Số trang chưa nằm giữa như mẫu Plain Number 2.']];
          } },
        { skill: 1, title: 'Liên kết',
          text: `Trong đoạn đầu tiên, tạo siêu liên kết cho cụm từ “lịch sinh hoạt” để khi bấm sẽ đi tới tiêu đề ${ui('Lịch sinh hoạt')} trong chính tài liệu này.`,
          steps: 'Bôi chọn “lịch sinh hoạt” trong đoạn đầu → Insert → Link → Place in This Document → Headings → Lịch sinh hoạt → OK.',
          check: d => {
            const h = d.heading('Lịch sinh hoạt');
            const link = all(d.body, 'hyperlink').find(l => low(all(l, 't').map(t => t.textContent).join('')).includes('lịch sinh hoạt'));
            const name = at(link, 'anchor');
            const bm = name && all(d.body, 'bookmarkStart').find(b => at(b, 'name') === name);
            let p = bm && up(bm, 'p');
            if (bm && !p) { p = bm.nextElementSibling; while (p && p.localName !== 'p') p = p.nextElementSibling; }
            return [[!!link, 'Cụm từ “lịch sinh hoạt” chưa có liên kết.'], [!!p && !!h && p === h.el, 'Liên kết chưa trỏ tới tiêu đề “Lịch sinh hoạt”.']];
          } },
        { skill: 1, title: 'Thuộc tính',
          text: `Đặt thuộc tính ${ui('Title')} của tài liệu là ${cp('Bản tin Khoa học trẻ')}.`,
          steps: 'File → Info → ở cột Properties bên phải, bấm vào ô Title → nhập nội dung → bấm ra ngoài rồi lưu tệp.',
          check: d => [[same(all(d.core, 'title').map(n => n.textContent).join(''), 'Bản tin Khoa học trẻ'), 'Thuộc tính Title chưa đúng “Bản tin Khoa học trẻ”.']] }
      ]
    },
    {
      name: 'An toàn mạng', file: 'Project2_AnToanMang.docx',
      intro: 'Em biên tập cẩm nang an toàn mạng phát cho học sinh khối 10.',
      marks: ['bảo vệ tài khoản', 'mười quy tắc vàng', 'khi gặp sự cố'],
      tasks: [
        { skill: 2, title: 'Thay thế',
          text: `Dùng một thao tác để thay tất cả từ ${cp('password')} thành ${cp('mật khẩu')} trong toàn bộ tài liệu.`,
          steps: 'Home → Replace (Ctrl+H) → Find what: password, Replace with: mật khẩu → Replace All.',
          check: d => [[!d.text.includes('password'), 'Vẫn còn từ “password” trong tài liệu.'], [d.text.split('mật khẩu').length - 1 >= 7, 'Chưa đủ 7 chỗ được thay bằng “mật khẩu”.']] },
        { skill: 2, title: 'Giãn dòng',
          text: `Với đoạn bắt đầu bằng “Tin nhắn lừa đảo thường…”, đặt thụt đầu dòng (${ui('First line')}) ${cp('0.5"')}, khoảng cách dòng ${ui('1.5 lines')} và khoảng cách sau đoạn (${ui('After')}) ${cp('12 pt')}.`,
          steps: 'Đặt con trỏ trong đoạn → mở hộp thoại Paragraph → Special: First line, By: 0.5" → After: 12 pt → Line spacing: 1.5 lines → OK.',
          check: d => {
            const p = d.para('Tin nhắn lừa đảo thường'); if (!p) return missing('đoạn “Tin nhắn lừa đảo thường…”');
            const pr = kid(p.el, 'pPr'), sp = kid(pr, 'spacing');
            return [[near(at(kid(pr, 'ind'), 'firstLine'), 720, 10), 'Thụt đầu dòng chưa phải 0.5".'],
              [near(at(sp, 'line'), 360, 1) && (at(sp, 'lineRule') || 'auto') === 'auto', 'Khoảng cách dòng chưa phải 1.5 lines.'],
              [near(at(sp, 'after'), 240, 1), 'Khoảng cách sau đoạn chưa phải 12 pt.']];
          } },
        { skill: 2, title: 'Kiểu định dạng',
          text: `Áp dụng kiểu (Style) ${ui('Intense Quote')} cho đoạn “Hãy dừng lại, kiểm tra và hỏi người lớn…”.`,
          steps: 'Đặt con trỏ trong đoạn → Home → nhóm Styles → mở rộng danh sách → Intense Quote.',
          check: d => {
            const p = d.para('Hãy dừng lại, kiểm tra'); if (!p) return missing('đoạn “Hãy dừng lại, kiểm tra…”');
            return [[d.styleOf(p.el) === 'intense quote', 'Đoạn chưa dùng kiểu Intense Quote.']];
          } },
        { skill: 2, title: 'Chia cột',
          text: `Chia các đoạn từ “Quy tắc 1…” đến “Quy tắc 10…” thành ${ui('2 cột')} bằng nhau, có đường kẻ giữa hai cột (${ui('Line between')}). Không chia cột phần còn lại.`,
          steps: 'Bôi chọn từ Quy tắc 1 đến Quy tắc 10 → Layout → Columns → More Columns… → Two → chọn Line between → Apply to: Selected text → OK.',
          check: d => {
            const r = d.paras.filter(p => /^quy tắc \d+:/.test(low(p.text))); if (r.length < 10) return missing('đủ 10 quy tắc');
            const c = r.map(p => kid(d.sects[p.sec], 'cols')), two = x => Number(at(x, 'num') || 1) === 2;
            const out = [d.para('Cẩm nang an toàn mạng'), d.heading('Khi gặp sự cố')].filter(Boolean);
            return [[c.every(two), '10 quy tắc chưa được chia thành 2 cột.'],
              [c.every(x => ['1', 'true', 'on'].includes(at(x, 'sep'))), 'Chưa có đường kẻ giữa hai cột.'],
              [c.every(x => !['0', 'false', 'off'].includes(at(x, 'equalWidth'))), 'Hai cột chưa bằng nhau.'],
              [out.every(p => !two(kid(d.sects[p.sec], 'cols'))), 'Phần ngoài 10 quy tắc cũng bị chia cột.']];
          } },
        { skill: 2, title: 'Xóa định dạng',
          text: `Xóa toàn bộ định dạng của đoạn “Việc đầu tiên là đổi…” dưới tiêu đề ${ui('Khi gặp sự cố')}.`,
          steps: 'Bôi chọn cả đoạn → Home → Clear All Formatting (biểu tượng chữ A có cục tẩy).',
          check: d => {
            const p = d.para('Việc đầu tiên là đổi'); if (!p) return missing('đoạn “Việc đầu tiên là đổi…”');
            const bad = kids(p.el, 'r').some(r => ['b', 'i', 'color', 'sz'].some(k => kid(kid(r, 'rPr'), k)));
            const jc = at(kid(kid(p.el, 'pPr'), 'jc'), 'val');
            return [[!bad, 'Đoạn vẫn còn định dạng chữ (đậm, nghiêng, màu hoặc cỡ chữ).'], [d.styleOf(p.el) === 'normal' && (!jc || jc === 'left' || jc === 'start'), 'Đoạn vẫn còn định dạng căn lề hoặc kiểu.']];
          } }
      ]
    },
    {
      name: 'Báo cáo thư viện', file: 'Project3_ThuVien.docx',
      intro: 'Em trình bày lại các bảng và danh sách trong báo cáo thư viện học kì 1.',
      marks: ['sách mới nhập', 'nội quy phòng đọc', 'lượt mượn theo lớp'],
      tasks: [
        { skill: 3, title: 'Chữ thành bảng',
          text: `Dưới tiêu đề ${ui('Sách mới nhập')}, chuyển các dòng từ “Mã sách…” đến “S05…” thành một bảng ${ui('4 cột')}, dùng ${ui('Tabs')} làm dấu ngăn cách.`,
          steps: 'Bôi chọn 6 dòng → Insert → Table → Convert Text to Table… → Number of columns: 4 → Separate text at: Tabs → OK.',
          check: d => {
            const t = d.tableBy('Mã sách'), r = t ? d.rows(t) : [];
            return [[!!t, 'Chưa có bảng bắt đầu bằng ô “Mã sách”.'], [r.length === 6 && r.every(x => x.length === 4), 'Bảng chưa đúng 4 cột, 6 hàng.'],
              [r.length === 6 && r[5][0] === 'S05' && r[5][3] === '8', 'Dữ liệu chưa nằm đúng ô.']];
          } },
        { skill: 3, title: 'Kiểu đánh số',
          text: `Đổi kiểu đánh số của danh sách dưới tiêu đề ${ui('Nội quy phòng đọc')} thành ${ui('a) b) c)')}.`,
          steps: 'Bôi chọn 4 mục → Home → mũi tên cạnh Numbering → trong Numbering Library chọn a) b) c).',
          check: d => {
            const ps = ['Giữ yên lặng', 'Không mang đồ ăn', 'Đặt sách về', 'Trả sách đúng hạn'].map(s => d.para(s)); if (ps.some(p => !p)) return missing('đủ 4 mục nội quy');
            const n = ps.map(p => d.numbering_of(p.el));
            return [[n.every(x => x && x.fmt === 'lowerLetter' && clean(x.text) === '%1)'), 'Cả 4 mục chưa được đánh số dạng a) b) c).']];
          } },
        { skill: 3, title: 'Gộp ô',
          text: `Trong bảng dưới tiêu đề ${ui('Lịch trực thư viện')}, gộp tất cả các ô của hàng đầu tiên thành một ô.`,
          steps: 'Bôi chọn hàng đầu tiên → Layout (của bảng) → Merge Cells.',
          check: d => {
            const t = d.tableBy('Lịch trực tháng 1'); if (!t) return missing('bảng “Lịch trực tháng 1”');
            const c = all(d.trs(t)[0], 'tc');
            return [[c.length === 1 && Number(at(kid(kid(c[0], 'tcPr'), 'gridSpan'), 'val')) >= 4, 'Hàng đầu tiên chưa được gộp thành một ô.'], [d.rows(t).length === 4 && d.rows(t)[1].length === 4, 'Các hàng còn lại của bảng đã bị thay đổi.']];
          } },
        { skill: 3, title: 'Sắp xếp',
          text: `Sắp xếp bảng dưới tiêu đề ${ui('Lượt mượn theo lớp')} theo cột ${ui('Số lượt mượn')}, thứ tự giảm dần. Giữ nguyên hàng tiêu đề.`,
          steps: 'Bấm vào bảng → Layout (của bảng) → Sort → My list has: Header row → Sort by: Số lượt mượn, Type: Number → Descending → OK.',
          check: d => {
            const t = d.tableBy('Lớp'); if (!t) return [[false, 'Hàng tiêu đề của bảng không còn ở vị trí đầu tiên.']];
            const v = d.rows(t).slice(1).map(r => Number(r[1]));
            return [[v.length === 36, 'Bảng không còn đủ 36 lớp.'], [v.every((x, i) => !i || v[i - 1] >= x), 'Cột “Số lượt mượn” chưa giảm dần.']];
          } },
        { skill: 3, title: 'Lặp tiêu đề',
          text: `Thiết lập để hàng tiêu đề của bảng dưới tiêu đề ${ui('Lượt mượn theo lớp')} tự động lặp lại ở đầu mỗi trang.`,
          steps: 'Bấm vào hàng đầu tiên của bảng → Layout (của bảng) → Repeat Header Rows.',
          check: d => {
            const t = d.tables().find(t => (d.rows(t)[0] || []).some(c => same(c, 'Số lượt mượn'))); if (!t) return missing('bảng “Số lượt mượn”');
            return [[isOn(kid(kid(d.trs(t)[0], 'trPr'), 'tblHeader')), 'Hàng tiêu đề chưa được đặt lặp lại (Repeat Header Rows).']];
          } }
      ]
    },
    {
      name: 'Một ngày ở Cần Thơ', file: 'Project4_CanTho.docx',
      intro: 'Em trang trí tờ gợi ý tham quan Cần Thơ cho chuyến đi của lớp.',
      marks: ['chợ nổi cái răng', 'bến ninh kiều', 'lưu ý khi đi'],
      tasks: [
        { skill: 5, title: 'Vị trí ảnh',
          text: `Đặt ảnh chợ nổi ở vị trí ${ui('Position in Top Right with Square Text Wrapping')}.`,
          steps: 'Chọn ảnh → Picture Format → Position → nhóm With Text Wrapping → ô trên cùng bên phải.',
          check: d => {
            const a = up(all(d.body, 'pic')[0], 'anchor'), al = k => clean((all(kid(a, k), 'align')[0] || {}).textContent);
            return [[!!a && !!kid(a, 'wrapSquare'), 'Ảnh chưa có kiểu ngắt dòng Square.'], [!!a && al('positionH') === 'right' && al('positionV') === 'top', 'Ảnh chưa nằm ở góc trên bên phải theo mẫu Position.']];
          } },
        { skill: 5, title: 'Kiểu ảnh',
          text: `Áp dụng kiểu ảnh (${ui('Picture Style')}) ${ui('Rounded Diagonal Corner, White')} cho ảnh chợ nổi.`,
          steps: 'Chọn ảnh → Picture Format → Picture Styles → mở rộng danh sách → Rounded Diagonal Corner, White.',
          check: d => [[at(all(all(d.body, 'pic')[0], 'prstGeom')[0], 'prst') === 'round2DiagRect', 'Ảnh chưa dùng kiểu Rounded Diagonal Corner, White.']] },
        { skill: 5, title: 'Văn bản thay thế',
          text: `Thêm văn bản thay thế (${ui('Alt Text')}) cho ảnh: ${cp('Chợ nổi Cái Răng buổi sáng')}.`,
          steps: 'Bấm phải vào ảnh → View Alt Text (hoặc Edit Alt Text) → nhập nội dung vào ô mô tả.',
          check: d => {
            const pic = all(d.body, 'pic')[0], box = up(pic, 'anchor') || up(pic, 'inline');
            return [[same(at(kid(box, 'docPr'), 'descr'), 'Chợ nổi Cái Răng buổi sáng'), 'Alt Text của ảnh chưa đúng nội dung yêu cầu.']];
          } },
        { skill: 5, title: 'SmartArt',
          text: `Tại dòng trống dưới câu “Lớp có thể đi theo ba chặng chính…”, chèn SmartArt ${ui('Basic Process')} gồm ba ô lần lượt là ${cp('Chợ nổi')}, ${cp('Vườn trái cây')} và ${cp('Bến Ninh Kiều')}.`,
          steps: 'Đặt con trỏ ở dòng trống → Insert → SmartArt → Process → Basic Process → OK → nhập chữ vào ba ô.',
          check: d => {
            const lay = d.parts('diagramLayout').some(x => /\/layout\/process1$/.test(at(x.documentElement, 'uniqueId') || ''));
            const txt = d.diagramTexts();
            const want = ['Chợ nổi', 'Vườn trái cây', 'Bến Ninh Kiều'];
            return [[txt.length > 0, 'Chưa có SmartArt trong tài liệu.'], [lay, 'SmartArt chưa phải kiểu Basic Process.'],
              [txt.some(t => t.length === 3 && want.every(w => t.some(x => same(x, w)))), 'Ba ô của SmartArt chưa đúng nội dung (hoặc thừa ô).']];
          } },
        { skill: 5, title: 'Hình khối',
          text: `Vẽ hình ${ui('Rectangle: Rounded Corners')} ở vùng trống cuối trang và nhập vào hình dòng chữ ${cp('Hẹn gặp ở Cần Thơ!')}.`,
          steps: 'Insert → Shapes → Rectangles → Rectangle: Rounded Corners → kéo để vẽ ở cuối trang → bấm phải vào hình → Add Text → nhập chữ.',
          check: d => {
            const s = all(d.body, 'wsp').filter(w => at(all(w, 'prstGeom')[0], 'prst') === 'roundRect');
            return [[s.length > 0, 'Chưa có hình Rectangle: Rounded Corners.'], [s.some(w => same(all(w, 'p').map(ptext).join(' '), 'Hẹn gặp ở Cần Thơ!')), 'Chữ trong hình chưa đúng “Hẹn gặp ở Cần Thơ!”.']];
          } }
      ]
    },
    {
      name: 'Kế hoạch hội trại', file: 'Project5_HoiTraiXuan.docx',
      intro: 'Ban tổ chức đang cùng góp ý trên bản thảo kế hoạch hội trại xuân.',
      marks: ['nội dung chính', 'hậu cần', 'kinh phí'],
      tasks: [
        { skill: 6, title: 'Duyệt thay đổi',
          text: `${ui('Chấp nhận')} (Accept) các thay đổi dưới tiêu đề ${ui('Thời gian và địa điểm')} và ${ui('từ chối')} (Reject) các thay đổi dưới tiêu đề ${ui('Kinh phí')}.`,
          steps: 'Bôi chọn đoạn dưới “Thời gian và địa điểm” → Review → Accept. Bôi chọn đoạn dưới “Kinh phí” → Review → Reject.',
          check: d => {
            const a = d.para('Hội trại diễn ra trong'), b = d.para('Mỗi lớp đóng góp'); if (!a || !b) return missing('hai đoạn có thay đổi');
            const pend = p => all(p.el, 'ins').length + all(p.el, 'del').length > 0;
            return [[!pend(a) && low(a.text).startsWith('hội trại diễn ra trong hai ngày,'), 'Chưa chấp nhận hết thay đổi ở “Thời gian và địa điểm”.'],
              [!pend(b) && low(b.text).startsWith('mỗi lớp đóng góp 500.000 đồng'), 'Chưa từ chối hết thay đổi ở “Kinh phí”.']];
          } },
        { skill: 6, title: 'Thêm bình luận',
          text: `Dưới tiêu đề ${ui('Hậu cần')}, thêm bình luận ${cp('Kiểm tra lại số lượng')} vào cụm từ “200 suất ăn trưa”.`,
          steps: 'Bôi chọn “200 suất ăn trưa” → Review → New Comment → nhập nội dung → bấm nút gửi (Post) hoặc Ctrl+Enter.',
          check: d => {
            const c = d.commentList().filter(c => same(c.text, 'Kiểm tra lại số lượng'));
            return [[c.length > 0, 'Chưa có bình luận “Kiểm tra lại số lượng”.'], [c.some(x => low(d.commentAnchor(x.id)).includes('200 suất ăn trưa')), 'Bình luận chưa gắn vào cụm từ “200 suất ăn trưa”.']];
          } },
        { skill: 6, title: 'Trả lời bình luận',
          text: `Trả lời bình luận “Chủ đề này đã được duyệt chưa?” của Minh Anh với nội dung ${cp('Đã được duyệt')}.`,
          steps: 'Bấm vào bình luận của Minh Anh → ô Reply → nhập nội dung → gửi.',
          check: d => {
            const l = d.commentList(), o = l.find(c => same(c.text, 'Chủ đề này đã được duyệt chưa?')), r = l.find(c => same(c.text, 'Đã được duyệt'));
            const pid = at(d.commentEx(r), 'paraIdParent');
            return [[!!r, 'Chưa có nội dung trả lời “Đã được duyệt”.'], [!!pid && !!o && o.paraIds.includes(pid), 'Nội dung chưa phải là trả lời (Reply) cho bình luận của Minh Anh.']];
          } },
        { skill: 6, title: 'Đóng bình luận',
          text: `Đánh dấu bình luận “Nhớ liên hệ bác bảo vệ để mở kho.” của Quốc Bảo là đã giải quyết (${ui('Resolve')}). Không xóa bình luận.`,
          steps: 'Bấm vào bình luận của Quốc Bảo → dấu ba chấm (More thread actions) → Resolve thread.',
          check: d => {
            const c = d.commentList().find(c => same(c.text, 'Nhớ liên hệ bác bảo vệ để mở kho.'));
            return [[!!c, 'Bình luận của Quốc Bảo đã bị xóa.'], [['1', 'true', 'on'].includes(at(d.commentEx(c), 'done')), 'Bình luận của Quốc Bảo chưa được đánh dấu Resolve.']];
          } },
        { skill: 6, title: 'Theo dõi thay đổi',
          text: `Bật ${ui('Track Changes')} để những chỉnh sửa sau này của mọi người đều được ghi lại. Làm bước này sau cùng.`,
          steps: 'Review → Track Changes → For Everyone (hoặc bấm Track Changes cho nút sáng lên).',
          check: d => [[isOn(all(d.settings, 'trackRevisions')[0]), 'Track Changes chưa được bật cho tài liệu.']] }
      ]
    },
    {
      name: 'Điện mặt trời', file: 'Project6_DienMatTroi.docx',
      intro: 'Nhóm em hoàn thiện báo cáo dự án trước khi nộp cho giáo viên.',
      marks: ['nguyên lí hoạt động', 'bộ biến tần', 'lợi ích'],
      tasks: [
        { skill: 4, title: 'Mục lục',
          text: `Tại dòng trống dưới chữ ${ui('Mục lục')}, chèn mục lục tự động chỉ hiển thị ${ui('2 cấp')} tiêu đề (${ui('Show levels: 2')}).`,
          steps: 'Đặt con trỏ ở dòng trống → References → Table of Contents → Custom Table of Contents… → Show levels: 2 → OK.',
          check: d => {
            const code = all(d.body, 'instrText').map(i => i.textContent).join('') + all(d.body, 'fldSimple').map(i => at(i, 'instr')).join(' ');
            return [[/\bTOC\b/.test(code), 'Chưa có mục lục tự động.'], [/\bTOC\b[^]*?\\o\s*"1-2"/.test(code), 'Mục lục chưa giới hạn ở 2 cấp.']];
          } },
        { skill: 4, title: 'Cước chú',
          text: `Chèn cước chú (${ui('Footnote')}) ngay sau cụm từ “hiệu ứng quang điện” với nội dung ${cp('Hiện tượng ánh sáng tạo ra dòng điện trong vật liệu bán dẫn.')}`,
          steps: 'Đặt con trỏ ngay sau “quang điện” → References → Insert Footnote → nhập nội dung ở cuối trang.',
          check: d => {
            const f = all(d.footnotes, 'footnote').find(n => same(all(n, 'p').map(ptext).join(' '), 'Hiện tượng ánh sáng tạo ra dòng điện trong vật liệu bán dẫn.'));
            const ref = f && all(d.body, 'footnoteReference').find(r => at(r, 'id') === at(f, 'id')), p = ref && up(ref, 'p');
            let before = '';
            if (p) for (const t of all(p, 't')) { if (t.compareDocumentPosition(ref) & 4) before += t.textContent; }
            return [[!!f, 'Chưa có cước chú đúng nội dung.'], [low(before).endsWith('hiệu ứng quang điện'), 'Cước chú chưa đặt ngay sau “hiệu ứng quang điện”.']];
          } },
        { skill: 2, title: 'Section ngang',
          text: `Chèn ngắt section ${ui('Next Page')} ngay trước tiêu đề ${ui('Phụ lục')}, sau đó đổi hướng trang của riêng section chứa Phụ lục thành ${ui('Landscape')}.`,
          steps: 'Đặt con trỏ trước chữ “Phụ lục” → Layout → Breaks → Next Page. Giữ con trỏ ở section mới → Layout → Orientation → Landscape.',
          check: d => {
            const h = d.heading('Phụ lục'), b = d.heading('Lợi ích'); if (!h || !b) return missing('tiêu đề “Phụ lục” và “Lợi ích”');
            const s = d.sects[h.sec], land = x => at(kid(x, 'pgSz'), 'orient') === 'landscape';
            const first = d.paras.find(p => p.sec === h.sec && p.text);
            return [[h.sec > b.sec && first === h && (at(kid(s, 'type'), 'val') || 'nextPage') === 'nextPage', 'Chưa có ngắt section Next Page ngay trước “Phụ lục”.'],
              [land(s), 'Trang Phụ lục chưa ở hướng Landscape.'], [!land(d.sects[b.sec]) && !land(d.sects[0]), 'Các trang trước Phụ lục cũng bị đổi hướng.']];
          } },
        { skill: 2, title: 'Ký hiệu',
          text: `Ở dòng cuối cùng của tài liệu, chèn ký hiệu ${ui('©')} (Copyright Sign) ngay trước số 2027.`,
          steps: 'Đặt con trỏ trước 2027 → Insert → Symbol → More Symbols… → Special Characters → Copyright → Insert.',
          check: d => {
            const p = d.para('Bản quyền'); if (!p) return missing('dòng “Bản quyền 2027…”');
            return [[/[©\uf0d3\uf0e3]\s*2027/.test(p.text), 'Chưa có ký hiệu © ngay trước 2027.']];
          } },
        { skill: 1, title: 'Watermark',
          text: `Thêm watermark dạng chữ với nội dung ${cp('BẢN NHÁP')} cho tài liệu, các tùy chọn khác để mặc định.`,
          steps: 'Design → Watermark → Custom Watermark… → Text watermark → Text: BẢN NHÁP → OK.',
          check: d => {
            const t = d.parts('header').flatMap(h => all(h, 'textpath').map(x => at(x, 'string')).concat(all(h, 'p').map(ptext)));
            return [[t.some(x => same(x, 'BẢN NHÁP')), 'Chưa có watermark “BẢN NHÁP”.']];
          } }
      ]
    }
  ];

  async function grade(index, buffer) {
    const PROJECTS = window.MOSWord.PROJECTS, pr = PROJECTS[index], d = await Docx.open(buffer);
    const hit = x => x.marks.filter(m => d.text.includes(m)).length;
    if (hit(pr) < 2) {
      const other = PROJECTS.findIndex(x => hit(x) >= 2);
      throw new Error(other >= 0 ? 'Đây là tệp của Project ' + (other + 1) + ', không phải Project ' + (index + 1) + '.' : 'Tệp này không phải tệp dữ liệu ' + pr.file + '.');
    }
    return pr.tasks.map(t => {
      let r;
      try { r = t.check(d); } catch (e) { console.error(t.title, e); r = [[false, 'Không đọc được phần này trong tệp.']]; }
      const fails = r.filter(x => !x[0]).map(x => x[1]);
      return { ok: !fails.length, fails };
    });
  }

  /* Mỗi đề là một mục trong EXAMS; tệp đề khác (vd. thi-thu-mos-word-de-2.js) tự thêm vào đây.
     use(n) chọn đề đang thi. h là các hàm dùng chung để viết check. */
  window.MOSWord = {
    MINUTES: 45, PASS: 700, SKILLS, grade,
    EXAMS: { 1: { files: FILES, zip: 'ThiThu_MOS_Word_45Phut.zip', projects: PROJECTS } },
    use(n) { const e = this.EXAMS[n]; this.FILES = e.files; this.ZIP = e.zip; this.PROJECTS = e.projects; },
    h: { all, kid, kids, at, isOn, up, clean, low, same, near, ptext, cp, ui, missing }
  };
})();
