/* Khoá / mở các bài tập cộng điểm KTTX Tin học 10.
   true = đang khoá, false = đang mở. Chỉ cần sửa ở đây: thẻ "Làm bài" ở hai
   trang mục lục và chính trang bài tập đều đọc theo file này. */
window.KTTX_KHOA = {
  'kttx1-cong-diem-tin-hoc-10': true,    // KTTX lần 1 · Bài 16–20
  'kttx-xau-ki-tu-tin-hoc-10': false,    // KTTX lần 2/3 · Bài 24–25
  'kttx-danh-sach-tin-hoc-10': false,    // KTTX lần 2/3 (Lần 2) · Bài 22–23
  'kttx-ham-tin-hoc-10': false           // KTTX lần 2/3 (Lần 3) · Bài 26
};

/* Trang mục lục: thay nút "Làm bài" của bài đang khoá bằng nhãn "Đã khoá" */
Object.keys(window.KTTX_KHOA).forEach(function (key) {
  if (!window.KTTX_KHOA[key]) return;
  document.querySelectorAll('a[href$="' + key + '.html"]').forEach(function (link) {
    var label = document.createElement('span');
    label.className = link.classList.contains('lesson-status')
      ? 'lesson-status lesson-status--pending' : 'resource-link resource-link--locked';
    label.textContent = '🔒 Đã khoá';
    link.replaceWith(label);
  });
});
