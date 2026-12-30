/* Đề 2 của bài thi thử MOS Word 45 phút. Dùng chung bộ chấm trong thi-thu-mos-word-45-phut.js. */
(function () {
  'use strict';
  const { all, kid, kids, at, isOn, up, clean, low, same, near, ptext, cp, ui, missing } = window.MOSWord.h;
  const before = (a, b) => !!(a.compareDocumentPosition(b) & 4);
  const textRuns = p => kids(p.el, 'r').filter(r => all(r, 't').some(t => clean(t.textContent)));

  window.MOSWord.EXAMS[2] = {
    files: '../documents/mos-word/de-thi-thu/mo-phong-45-phut-de-2/', zip: 'ThiThu_MOS_Word_45Phut_De2.zip',
    projects: [
      {
        name: 'Sổ tay phòng máy', file: 'De2_Project1_SoTayPhongMay.docx',
        intro: 'Em hoàn thiện sổ tay phòng máy để in và dán tại lớp.',
        marks: ['trước giờ học', 'trong giờ học', 'sau giờ học'],
        tasks: [
          { skill: 1, title: 'Khổ giấy',
            text: `Đổi khổ giấy (${ui('Size')}) của tài liệu thành ${ui('A4')}, giữ nguyên hướng giấy dọc.`,
            steps: 'Layout → Size → A4 (21 cm x 29.7 cm).',
            check: d => {
              const z = d.sects.map(s => kid(s, 'pgSz'));
              return [[z.length > 0 && z.every(x => near(at(x, 'w'), 11906, 20) && near(at(x, 'h'), 16838, 20)), 'Khổ giấy chưa phải A4 hướng dọc.']];
            } },
          { skill: 1, title: 'Đầu trang',
            text: `Chèn đầu trang (${ui('Header')}) mẫu ${ui('Blank')} với nội dung ${cp('Tổ Tin học')}.`,
            steps: 'Insert → Header → Blank → nhập nội dung vào ô [Type here] → Close Header and Footer.',
            check: d => [[d.parts('header').some(h => all(h, 'p').some(p => same(ptext(p), 'Tổ Tin học'))), 'Đầu trang chưa có đúng nội dung “Tổ Tin học”.']] },
          { skill: 1, title: 'Màu trang',
            text: `Đặt màu nền trang (${ui('Page Color')}) là ${ui('White, Background 1, Darker 5%')}.`,
            steps: 'Design → Page Color → Theme Colors: cột đầu tiên, ô ngay dưới màu trắng (White, Background 1, Darker 5%).',
            check: d => [[(at(kid(d.doc.documentElement, 'background'), 'color') || '').toUpperCase() === 'F2F2F2', 'Màu nền trang chưa phải White, Background 1, Darker 5%.']] },
          { skill: 1, title: 'Bookmark',
            text: `Tạo bookmark tên ${cp('LienHe')} tại tiêu đề ${ui('Liên hệ')}.`,
            steps: 'Bôi chọn tiêu đề “Liên hệ” → Insert → Bookmark → Bookmark name: LienHe → Add.',
            check: d => {
              const b = all(d.body, 'bookmarkStart').find(x => low(at(x, 'name')) === 'lienhe'), h = d.heading('Liên hệ');
              let p = b && up(b, 'p');
              if (b && !p) { p = b.nextElementSibling; while (p && p.localName !== 'p') p = p.nextElementSibling; }
              return [[!!b, 'Chưa có bookmark tên LienHe.'], [!!p && !!h && p === h.el, 'Bookmark chưa đặt tại tiêu đề “Liên hệ”.']];
            } },
          { skill: 1, title: 'Thẻ tài liệu',
            text: `Thêm thẻ (${ui('Tags')}) ${cp('phòng máy')} vào thuộc tính của tài liệu.`,
            steps: 'File → Info → ở cột Properties bên phải, bấm vào ô Tags → nhập nội dung → bấm ra ngoài rồi lưu tệp.',
            check: d => [[all(d.core, 'keywords').some(k => k.textContent.split(/[;,]/).some(x => same(x, 'phòng máy'))), 'Thuộc tính Tags chưa có “phòng máy”.']] }
        ]
      },
      {
        name: 'Ngày hội đọc sách', file: 'De2_Project2_NgayHoiDocSach.docx',
        intro: 'Em trình bày thư ngỏ của thư viện gửi học sinh toàn trường.',
        marks: ['địa điểm tổ chức', 'chương trình trong ngày', 'phiếu đăng kí'],
        tasks: [
          { skill: 2, title: 'Giãn ký tự',
            text: `Giãn khoảng cách ký tự (${ui('Character Spacing')}) của tiêu đề “Ngày hội đọc sách” theo kiểu ${ui('Expanded')}, ${cp('3 pt')}.`,
            steps: 'Bôi chọn tiêu đề → mở hộp thoại Font (Ctrl+D) → thẻ Advanced → Spacing: Expanded, By: 3 pt → OK.',
            check: d => {
              const p = d.para('Ngày hội đọc sách'); if (!p) return missing('tiêu đề “Ngày hội đọc sách”');
              const r = textRuns(p);
              return [[r.length > 0 && r.every(x => near(at(kid(kid(x, 'rPr'), 'spacing'), 'val'), 60, 1)), 'Khoảng cách ký tự của tiêu đề chưa phải Expanded 3 pt.']];
            } },
          { skill: 2, title: 'Căn đoạn',
            text: `Với đoạn bắt đầu bằng “Mỗi cuốn sách là một chuyến đi…”, căn đều hai bên (${ui('Justify')}) và đặt thụt lề ${ui('Left')}, ${ui('Right')} đều là ${cp('0.5"')}.`,
            steps: 'Đặt con trỏ trong đoạn → mở hộp thoại Paragraph → Alignment: Justified → Indentation: Left 0.5", Right 0.5" → OK.',
            check: d => {
              const p = d.para('Mỗi cuốn sách là'); if (!p) return missing('đoạn “Mỗi cuốn sách là…”');
              const pr = kid(p.el, 'pPr'), i = kid(pr, 'ind'), v = (a, b) => at(i, a) !== null ? at(i, a) : at(i, b);
              return [[at(kid(pr, 'jc'), 'val') === 'both', 'Đoạn chưa căn đều hai bên (Justify).'],
                [near(v('left', 'start'), 720, 10) && near(v('right', 'end'), 720, 10), 'Thụt lề Left/Right chưa phải 0.5".']];
            } },
          { skill: 2, title: 'Thay ký tự đặc biệt',
            text: `Dưới tiêu đề ${ui('Địa điểm tổ chức')}, bốn dòng đang được ngắt bằng Shift+Enter. Dùng ${ui('Replace')} để thay tất cả ${ui('Manual Line Break')} thành ${ui('Paragraph Mark')}.`,
            steps: 'Ctrl+H → Find what: ^l → Replace with: ^p → Replace All. (Hoặc chọn hai ký tự này trong More → Special.)',
            check: d => {
              const w = ['Sân trường: gian hàng đổi sách', 'Hội trường A: kể chuyện sách', 'Thư viện: góc đọc yên tĩnh', 'Phòng máy 2: thiết kế bìa sách'];
              return [[!all(d.body, 'br').some(b => !['page', 'column'].includes(at(b, 'type'))), 'Vẫn còn ngắt dòng thủ công (Manual Line Break).'],
                [w.every(t => d.paras.some(p => same(p.text, t))), 'Bốn địa điểm chưa nằm trong bốn đoạn riêng.']];
            } },
          { skill: 2, title: 'Sao chép định dạng',
            text: `Dùng ${ui('Format Painter')} để sao chép định dạng của dòng “Buổi sáng” sang dòng “Buổi chiều”.`,
            steps: 'Bôi chọn “Buổi sáng” → Home → Format Painter → quét chuột qua “Buổi chiều”.',
            check: d => {
              const p = d.paras.find(x => same(x.text, 'Buổi chiều')); if (!p) return missing('dòng “Buổi chiều”');
              const r = textRuns(p).map(x => kid(x, 'rPr'));
              return [[r.length > 0 && r.every(x => isOn(kid(x, 'b')) && (at(kid(x, 'color'), 'val') || '').toUpperCase() === '0070C0' && at(kid(x, 'sz'), 'val') === '28'), '“Buổi chiều” chưa có cùng định dạng (đậm, màu xanh, cỡ 14) như “Buổi sáng”.']];
            } },
          { skill: 2, title: 'Ngắt trang',
            text: `Chèn ngắt trang (${ui('Page Break')}) để tiêu đề ${ui('Phiếu đăng kí')} bắt đầu ở trang mới.`,
            steps: 'Đặt con trỏ ngay trước chữ “Phiếu đăng kí” → Insert → Page Break (hoặc Ctrl+Enter).',
            check: d => {
              const h = d.heading('Phiếu đăng kí'), g = d.para('Giao lưu với tác giả'); if (!h || !g) return missing('tiêu đề “Phiếu đăng kí”');
              const ht = all(h.el, 't')[0], gt = all(g.el, 't').pop();
              const ok = isOn(kid(kid(h.el, 'pPr'), 'pageBreakBefore')) || all(d.body, 'br').some(b => at(b, 'type') === 'page' && before(gt, b) && before(b, ht));
              return [[ok, 'Chưa có Page Break ngay trước tiêu đề “Phiếu đăng kí”.']];
            } }
        ]
      },
      {
        name: 'Giải thể thao', file: 'De2_Project3_GiaiTheThao.docx',
        intro: 'Em chỉnh lại bảng và danh sách trong thông báo của giải thể thao.',
        marks: ['các đội cần chuẩn bị', 'thủ tục đăng kí', 'kết quả năm trước'],
        tasks: [
          { skill: 3, title: 'Bảng thành chữ',
            text: `Chuyển bảng dưới tiêu đề ${ui('Ban tổ chức')} thành văn bản, dùng dấu phẩy (${ui('Commas')}) để ngăn cách.`,
            steps: 'Bấm vào bảng → Layout (của bảng) → Convert to Text → Commas → OK.',
            check: d => {
              const has = (a, b) => d.paras.some(p => { const x = p.text.split(','); return !up(p.el, 'tbl') && x.length === 2 && same(x[0], a) && same(x[1], b); });
              return [[!d.tableBy('Nhiệm vụ'), 'Bảng “Ban tổ chức” vẫn chưa được chuyển thành văn bản.'],
                [has('Nhiệm vụ', 'Phụ trách') && has('Điều hành chung', 'Thầy Minh') && has('Trọng tài', 'Cô Hạnh') && has('Y tế', 'Cô Thu'), 'Nội dung chưa đủ 4 dòng ngăn cách bằng dấu phẩy.']];
            } },
          { skill: 3, title: 'Ký hiệu đầu dòng',
            text: `Đổi ký hiệu đầu dòng của danh sách dưới tiêu đề ${ui('Các đội cần chuẩn bị')} thành dấu tích: font ${ui('Wingdings')}, mã ký tự ${cp('252')}.`,
            steps: 'Bôi chọn 3 mục → Home → mũi tên cạnh Bullets → Define New Bullet… → Symbol… → Font: Wingdings, Character code: 252 → OK.',
            check: d => {
              const ps = ['Áo thi đấu', 'Giày thể thao', 'Nước uống cá nhân'].map(s => d.para(s)); if (ps.some(p => !p)) return missing('đủ 3 mục chuẩn bị');
              const n = ps.map(p => d.numbering_of(p.el));
              return [[n.every(x => x && x.fmt === 'bullet' && /^[\u00fc\uf0fc]$/.test(x.text) && /wingdings$/i.test(x.font || '')), 'Cả 3 mục chưa dùng ký hiệu Wingdings 252.']];
            } },
          { skill: 3, title: 'Số bắt đầu',
            text: `Cho danh sách đánh số dưới tiêu đề ${ui('Thủ tục đăng kí')} bắt đầu từ số ${ui('5')}, để ba mục lần lượt là 5, 6, 7.`,
            steps: 'Bấm phải vào số 1 của danh sách → Set Numbering Value… → Start new list → Set value to: 5 → OK.',
            check: d => {
              const ps = ['Nộp danh sách cầu thủ', 'Bốc thăm chia bảng', 'Nhận lịch thi đấu'].map(s => d.para(s)); if (ps.some(p => !p)) return missing('đủ 3 bước đăng kí');
              const n = ps.map(p => d.numbering_of(p.el));
              return [[!!n[0] && n[0].start === 5, 'Danh sách chưa bắt đầu từ số 5.'], [n.every(x => x && x.fmt === 'decimal' && x.id === n[0].id), 'Ba mục không còn cùng một danh sách đánh số.']];
            } },
          { skill: 3, title: 'Tách bảng',
            text: `Tách bảng dưới tiêu đề ${ui('Lịch thi đấu vòng bảng')} thành hai bảng, sao cho hàng “Khối 11” là hàng đầu tiên của bảng thứ hai.`,
            steps: 'Đặt con trỏ trong hàng “Khối 11” → Layout (của bảng) → Split Table.',
            check: d => {
              const a = d.tableBy('Trận'), b = d.tableBy('Khối 11');
              return [[!!b, 'Hàng “Khối 11” chưa là hàng đầu của một bảng riêng.'], [!!a && d.trs(a).length === 4 && !!b && d.trs(b).length === 3, 'Hai bảng chưa đủ số hàng (4 hàng và 3 hàng).']];
            } },
          { skill: 3, title: 'Lề trong ô',
            text: `Với bảng dưới tiêu đề ${ui('Kết quả năm trước')}, đặt lề trong ô (${ui('Default cell margins')}) ${ui('Left')} và ${ui('Right')} là ${cp('0.2"')}.`,
            steps: 'Bấm vào bảng → Layout (của bảng) → Cell Margins → Default cell margins: Left 0.2", Right 0.2" → OK.',
            check: d => {
              const t = d.tableBy('Hạng'); if (!t) return missing('bảng “Hạng”');
              const m = kid(kid(t, 'tblPr'), 'tblCellMar'), v = (a, b) => at(kid(m, a) || kid(m, b), 'w');
              return [[near(v('left', 'start'), 288, 6) && near(v('right', 'end'), 288, 6), 'Lề trong ô Left/Right chưa phải 0.2".']];
            } }
        ]
      },
      {
        name: 'Góc xanh lớp học', file: 'De2_Project4_GocXanh.docx',
        intro: 'Em thiết kế tờ hướng dẫn trồng cây trong chai nhựa tái chế.',
        marks: ['bốn bước thực hiện', 'tưới nước hai ngày', 'thi đua'],
        tasks: [
          { skill: 5, title: 'Kích thước ảnh',
            text: `Đổi chiều rộng (${ui('Width')}) của ảnh chậu cây thành ${cp('3"')}, giữ nguyên tỉ lệ ảnh.`,
            steps: 'Chọn ảnh → Picture Format → nhóm Size → Width: 3" → Enter.',
            check: d => {
              const pic = all(d.body, 'pic')[0], e = kid(up(pic, 'anchor') || up(pic, 'inline'), 'extent');
              return [[near(at(e, 'cx'), 2743200, 15000), 'Chiều rộng ảnh chưa phải 3".'], [Math.abs(at(e, 'cy') / at(e, 'cx') - 0.7) < 0.02, 'Ảnh đã bị méo tỉ lệ.']];
            } },
          { skill: 5, title: 'Hiệu ứng nghệ thuật',
            text: `Áp dụng hiệu ứng ${ui('Artistic Effects')} kiểu ${ui('Pencil Sketch')} cho ảnh chậu cây.`,
            steps: 'Chọn ảnh → Picture Format → Artistic Effects → Pencil Sketch.',
            check: d => [[all(all(d.body, 'pic')[0], 'artisticPencilSketch').length > 0, 'Ảnh chưa có hiệu ứng Pencil Sketch.']] },
          { skill: 5, title: 'SmartArt',
            text: `Tại dòng trống dưới câu “Các tổ làm lần lượt theo bốn bước:”, chèn SmartArt ${ui('Basic Block List')} gồm bốn ô ${cp('Rửa chai')}, ${cp('Cắt chai')}, ${cp('Cho đất')} và ${cp('Trồng cây')}. Xóa ô thừa.`,
            steps: 'Đặt con trỏ ở dòng trống → Insert → SmartArt → List → Basic Block List → OK → nhập chữ vào bốn ô → chọn ô thứ năm và bấm Delete.',
            check: d => {
              const lay = d.parts('diagramLayout').some(x => /\/layout\/default(#\d+)?$/.test(at(x.documentElement, 'uniqueId') || ''));
              const txt = d.diagramTexts(), want = ['Rửa chai', 'Cắt chai', 'Cho đất', 'Trồng cây'];
              const nodes = d.parts('diagramData').map(x => all(x, 'pt').filter(p => ['node', null].includes(at(p, 'type'))).length);
              return [[txt.length > 0, 'Chưa có SmartArt trong tài liệu.'], [lay, 'SmartArt chưa phải kiểu Basic Block List.'],
                [txt.some(t => t.length === 4 && want.every(w => t.some(x => same(x, w)))), 'Bốn ô của SmartArt chưa đúng nội dung.'], [nodes.includes(4), 'SmartArt còn thừa hoặc thiếu ô.']];
            } },
          { skill: 5, title: 'Màu hình khối',
            text: `Đổi màu nền (${ui('Shape Fill')}) của ngôi sao cuối trang thành ${ui('Orange')} trong nhóm Standard Colors.`,
            steps: 'Chọn ngôi sao → Shape Format → Shape Fill → Standard Colors: Orange (ô thứ ba).',
            check: d => {
              const s = all(d.body, 'wsp').find(w => at(all(w, 'prstGeom')[0], 'prst') === 'star5'); if (!s) return missing('hình ngôi sao');
              return [[(at(all(kid(kid(s, 'spPr'), 'solidFill'), 'srgbClr')[0], 'val') || '').toUpperCase() === 'FFC000', 'Màu nền ngôi sao chưa phải Orange trong Standard Colors.']];
            } },
          { skill: 5, title: 'Hộp văn bản',
            text: `Vẽ một hộp văn bản (${ui('Draw Text Box')}) ở vùng trống cuối trang và nhập ${cp('Mỗi tổ một chậu cây')}.`,
            steps: 'Insert → Text Box → Draw Text Box → kéo để vẽ ở cuối trang → nhập chữ.',
            check: d => {
              const b = all(d.body, 'wsp').filter(w => ['1', 'true'].includes(at(kid(w, 'cNvSpPr'), 'txBox')));
              return [[b.length > 0, 'Chưa có hộp văn bản (Text Box).'], [b.some(w => same(all(w, 'p').map(ptext).join(' '), 'Mỗi tổ một chậu cây')), 'Chữ trong hộp văn bản chưa đúng “Mỗi tổ một chậu cây”.']];
            } }
        ]
      },
      {
        name: 'Đề cương thuyết trình', file: 'De2_Project5_DeCuongThuyetTrinh.docx',
        intro: 'Nhóm em cùng góp ý cho đề cương thuyết trình về trí tuệ nhân tạo. Nên làm các task theo đúng thứ tự.',
        marks: ['đề cương thuyết trình', 'toàn bài thuyết trình', 'nhóm nhắc lại'],
        tasks: [
          { skill: 6, title: 'Chấp nhận thay đổi',
            text: `${ui('Chấp nhận tất cả')} các thay đổi đang có trong tài liệu (${ui('Accept All Changes')}).`,
            steps: 'Review → mũi tên dưới nút Accept → Accept All Changes.',
            check: d => {
              const a = d.para('Nhóm giới thiệu chủ đề'), b = d.para('Mỗi ví dụ được minh họa'); if (!a || !b) return missing('hai đoạn có thay đổi');
              const ok = (p, t) => !all(p.el, 'ins').length && !all(p.el, 'del').length && low(p.text).startsWith(t);
              return [[ok(a, 'nhóm giới thiệu chủ đề bằng một câu hỏi khảo sát dành'), 'Thay đổi ở phần Mở đầu chưa được chấp nhận.'],
                [ok(b, 'mỗi ví dụ được minh họa bằng hình ảnh trên'), 'Thay đổi ở phần Nội dung chính chưa được chấp nhận.']];
            } },
          { skill: 6, title: 'Xóa bình luận',
            text: `Xóa bình luận “Đã sửa xong, có thể xóa ghi chú này.” của Quốc Bảo. Giữ lại bình luận của Minh Anh.`,
            steps: 'Bấm vào bình luận của Quốc Bảo → Review → Delete (hoặc dấu ba chấm → Delete thread).',
            check: d => {
              const l = d.commentList(), has = t => l.some(c => same(c.text, t));
              return [[!has('Đã sửa xong, có thể xóa ghi chú này.'), 'Bình luận của Quốc Bảo chưa được xóa.'], [has('Nên có một ví dụ về môn Toán.'), 'Bình luận của Minh Anh đã bị xóa.']];
            } },
          { skill: 6, title: 'Thêm bình luận',
            text: `Thêm bình luận ${cp('Cần tập trước ở nhà')} vào cụm từ “15 phút” dưới tiêu đề ${ui('Thời lượng')}.`,
            steps: 'Bôi chọn “15 phút” → Review → New Comment → nhập nội dung → bấm nút gửi (Post) hoặc Ctrl+Enter.',
            check: d => {
              const c = d.commentList().filter(c => same(c.text, 'Cần tập trước ở nhà'));
              return [[c.length > 0, 'Chưa có bình luận “Cần tập trước ở nhà”.'], [c.some(x => low(d.commentAnchor(x.id)).includes('15 phút')), 'Bình luận chưa gắn vào cụm từ “15 phút”.']];
            } },
          { skill: 6, title: 'Xóa có theo dõi',
            text: `Bật ${ui('Track Changes')}, sau đó xóa câu “Phần này có thể bỏ nếu thiếu thời gian.” để thao tác xóa được ghi lại.`,
            steps: 'Review → Track Changes → bôi chọn cả câu → bấm Delete. Câu sẽ bị gạch ngang chứ không biến mất.',
            check: d => {
              const s = low(all(d.body, 'delText').map(t => t.textContent).join(''));
              return [[s.includes('phần này có thể bỏ nếu thiếu thời gian'), 'Việc xóa câu chưa được ghi lại bằng Track Changes.'], [isOn(all(d.settings, 'trackRevisions')[0]), 'Track Changes chưa được bật.']];
            } },
          { skill: 6, title: 'Khóa theo dõi',
            text: `Khóa chế độ theo dõi thay đổi (${ui('Lock Tracking')}) với mật khẩu ${cp('123')}. Làm bước này sau cùng.`,
            steps: 'Review → mũi tên dưới Track Changes → Lock Tracking → nhập mật khẩu 123 hai lần → OK.',
            check: d => {
              const p = all(d.settings, 'documentProtection')[0];
              return [[at(p, 'edit') === 'trackedChanges' && ['1', 'true', 'on'].includes(at(p, 'enforcement')), 'Track Changes chưa được khóa (Lock Tracking).']];
            } }
        ]
      },
      {
        name: 'Bảo tồn rùa biển', file: 'De2_Project6_RuaBien.docx',
        intro: 'Em hoàn thiện báo cáo tìm hiểu về rùa biển Côn Đảo trước khi chia sẻ.',
        marks: ['mối đe dọa', 'ánh sáng ven biển', 'giải pháp'],
        tasks: [
          { skill: 2, title: 'Kiểu tiêu đề',
            text: `Áp dụng kiểu (Style) ${ui('Heading 2')} cho dòng “Rác thải nhựa”.`,
            steps: 'Đặt con trỏ trong dòng → Home → nhóm Styles → Heading 2.',
            check: d => [[d.paras.some(p => same(p.text, 'Rác thải nhựa') && d.styleOf(p.el) === 'heading 2'), 'Dòng “Rác thải nhựa” chưa dùng kiểu Heading 2.']] },
          { skill: 4, title: 'Mục lục mẫu',
            text: `Tại dòng trống phía trên tiêu đề ${ui('Giới thiệu')}, chèn mục lục theo mẫu ${ui('Automatic Table 1')}.`,
            steps: 'Đặt con trỏ ở dòng trống → References → Table of Contents → Automatic Table 1.',
            check: d => {
              const g = d.heading('Giới thiệu');
              const s = all(d.body, 'sdt').find(x => /table of contents/i.test(at(all(x, 'docPartGallery')[0], 'val') || '') && all(x, 'instrText').some(i => /\bTOC\b/.test(i.textContent)));
              return [[!!s, 'Chưa có mục lục theo mẫu Automatic Table.'], [!!s && !!g && before(s, g.el), 'Mục lục chưa nằm phía trên tiêu đề “Giới thiệu”.']];
            } },
          { skill: 4, title: 'Kiểu số cước chú',
            text: `Đổi định dạng số (${ui('Number format')}) của các cước chú trong tài liệu thành ${ui('a, b, c, …')}.`,
            steps: 'References → mở hộp thoại Footnote and Endnote (mũi tên góc nhóm Footnotes) → chọn Footnotes → Number format: a, b, c, … → Apply.',
            check: d => {
              const f = d.sects.map(s => kid(s, 'footnotePr')).concat(kid(d.settings && d.settings.documentElement, 'footnotePr'));
              return [[f.some(x => at(kid(x, 'numFmt'), 'val') === 'lowerLetter'), 'Cước chú chưa được đánh theo a, b, c.']];
            } },
          { skill: 4, title: 'Chú thích cuối',
            text: `Chèn chú thích cuối tài liệu (${ui('Endnote')}) ngay sau cụm từ “tại đây là vích” với nội dung ${cp('Vích có tên khoa học là Chelonia mydas.')}`,
            steps: 'Đặt con trỏ ngay sau chữ “vích” → References → Insert Endnote → nhập nội dung ở cuối tài liệu.',
            check: d => {
              const n = all(d.part('endnotes'), 'endnote').find(x => same(all(x, 'p').map(ptext).join(' '), 'Vích có tên khoa học là Chelonia mydas.'));
              const ref = n && all(d.body, 'endnoteReference').find(r => at(r, 'id') === at(n, 'id')), p = ref && up(ref, 'p');
              const s = p ? all(p, 't').filter(t => before(t, ref)).map(t => t.textContent).join('') : '';
              return [[!!n, 'Chưa có chú thích cuối đúng nội dung.'], [low(s).endsWith('tại đây là vích'), 'Chú thích chưa đặt ngay sau “tại đây là vích”.']];
            } },
          { skill: 1, title: 'Kiểm tra tài liệu',
            text: `Dùng ${ui('Document Inspector')} để xóa ${ui('Document Properties and Personal Information')}. Không xóa nội dung khác. Làm bước này sau cùng.`,
            steps: 'Lưu tệp → File → Info → Check for Issues → Inspect Document → Inspect → ở mục Document Properties and Personal Information bấm Remove All → Close → lưu lại.',
            check: d => [[isOn(all(d.settings, 'removePersonalInformation')[0]) || !clean(all(d.core, 'creator').map(n => n.textContent).join('')), 'Thông tin cá nhân (tên tác giả) vẫn còn trong tệp.']] }
        ]
      }
    ]
  };
})();
