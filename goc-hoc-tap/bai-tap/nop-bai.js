/* Phần "Nộp bài cho cô" của phiếu thực hành GIMP (Bài 25–28 Tin học 11).
   Gửi từng tệp về Apps Script để lưu vào Google Drive, rồi ghi một dòng vào
   trang tính. Phía máy chủ: mục NỘP BÀI trong seat-registration-backend/Code.gs.
   Tệp này đọc lastScore, stepBoxes, essayBoxes của phiếu. */
(function () {
  "use strict";

  const root = document.getElementById("nop-bai");
  const apiUrl = (window.DIEM_CONG_CONFIG && window.DIEM_CONG_CONFIG.apiUrl) || "";
  if (!root || !apiUrl) return; // phiếu tải về máy: giữ lời nhắc mở trên web

  // Phải khớp với NOP_BAI trong Code.gs.
  const CLASSES = ["11A4", "11A6", "11H", "11L3", "11L4", "Lớp khác"];
  const MAX_BYTES = 10 * 1024 * 1024;
  const MAX_FILES = 3;
  const lesson = root.dataset.lesson;
  const animated = lesson === "28"; // Bài 28 nộp ảnh động
  const TYPES = animated ? ["gif", "xcf"] : ["jpg", "png", "xcf"];
  const rosters = window.STUDENT_ROSTERS || {};
  const titles = Array.from(document.querySelectorAll(".practice-card h3")).map(h => h.textContent);
  const nameInput = document.getElementById("student-name");
  const classInput = document.getElementById("student-class");

  const chosen = titles.map(() => []); // tệp đã chọn theo từng bài thực hành
  let submission = null;               // lần nộp đang dở, giữ lại để bấm nộp lại không gửi trùng
  let sending = false;

  const style = document.createElement("style");
  style.textContent = `
    .submit-card { padding: clamp(19px, 4vw, 28px); background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: 0 7px 22px rgba(20, 51, 91, .055); }
    .submit-who { display: grid; grid-template-columns: 1fr 2fr; gap: 14px; margin-bottom: 8px; }
    .submit-who label { display: block; margin-bottom: 7px; color: var(--muted); font-size: .9rem; font-weight: 700; }
    .submit-who select, .submit-who input { width: 100%; min-height: 48px; padding: 10px 13px; font: inherit; color: var(--ink); background: #f8fbff; border: 1px solid #c9d7e6; border-radius: 12px; }
    .submit-row { padding: 14px 0; border-top: 1px solid var(--line); }
    .submit-row > label { display: block; margin-bottom: 8px; font-weight: 700; }
    .submit-row input { max-width: 100%; font: inherit; }
    .submit-files { margin: 8px 0 0; padding: 0; list-style: none; }
    .submit-files li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 4px 0; overflow-wrap: anywhere; }
    .submit-files button { min-height: 36px; padding: 4px 11px; color: var(--danger); background: #fff; border: 1px solid #e19a94; border-radius: 9px; cursor: pointer; }
    .submit-hint { margin: 0 0 14px; color: var(--muted); }
    .submit-status { margin: 14px 0 0; padding: 12px 15px; border-radius: 12px; font-weight: 700; color: var(--navy); background: var(--sky); }
    .submit-status[data-kind="ok"] { color: var(--success); background: var(--success-soft); }
    .submit-status[data-kind="error"] { color: #782d28; background: var(--danger-soft); }
    .submit-card .btn { margin-top: 14px; }
    .submit-card .btn:disabled { opacity: .55; cursor: default; }
    @media (max-width: 640px) { .submit-who { grid-template-columns: 1fr; } }
    @media print { #nop-bai { display: none; } }`;
  document.head.appendChild(style);

  root.innerHTML = `
    <h2 class="part-title">Phần 3 · Nộp bài cho cô</h2>
    <div class="submit-card">
      <p class="submit-hint">Chọn ${animated ? "ảnh động em đã xuất từ GIMP (gif)" : "ảnh em đã xuất từ GIMP (jpg, png)"} hoặc tệp xcf. Mỗi bài thực hành tối đa ${MAX_FILES} tệp, mỗi tệp không quá 10 MB. Điểm trắc nghiệm và câu trả lời của em được gửi kèm.</p>
      <div class="submit-who">
        <div><label for="submit-class">Lớp</label><select id="submit-class"><option value="">Chọn lớp</option>${CLASSES.map(c => `<option>${c}</option>`).join("")}</select></div>
        <div><label for="submit-name">Họ và tên</label><input id="submit-name" type="text" maxlength="60" list="submit-names" autocomplete="off" placeholder="Chọn lớp trước, rồi chọn tên của em"><datalist id="submit-names"></datalist></div>
      </div>
      <div id="submit-rows"></div>
      <button class="btn btn-primary" id="submit-send" type="button">Nộp bài</button>
      <p class="submit-status" id="submit-status" role="status" hidden></p>
    </div>`;

  const $ = id => document.getElementById(id);
  const rowsBox = $("submit-rows");
  const classSelect = $("submit-class");
  const submitName = $("submit-name");
  const sendButton = $("submit-send");

  titles.forEach((title, i) => {
    const row = document.createElement("div");
    row.className = "submit-row";
    row.innerHTML = `<label for="submit-file-${i}"></label><input id="submit-file-${i}" type="file" multiple accept="${animated ? ".gif,.xcf" : ".jpg,.jpeg,.png,.xcf"}"><ul class="submit-files"></ul>`;
    row.querySelector("label").textContent = title;
    row.querySelector("input").addEventListener("change", event => {
      addFiles(i, Array.from(event.target.files));
      event.target.value = "";
    });
    rowsBox.appendChild(row);
  });

  function extOf(file) {
    const ext = file.name.split(".").pop().toLowerCase();
    return ext === "jpeg" ? "jpg" : ext;
  }

  function sizeText(bytes) {
    return bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1).replace(".", ",")} MB`;
  }

  function status(text, kind) {
    const box = $("submit-status");
    box.hidden = !text;
    box.textContent = text;
    box.dataset.kind = kind || "";
  }

  function changed() {
    submission = null;
    status("");
  }

  function addFiles(i, files) {
    if (sending || !files.length) return;
    changed();
    const problems = [];
    files.forEach(file => {
      if (!TYPES.includes(extOf(file))) problems.push(`${file.name}: chỉ nhận ${TYPES.join(", ")}`);
      else if (file.size > MAX_BYTES) problems.push(`${file.name}: lớn hơn 10 MB`);
      else if (!file.size) problems.push(`${file.name}: tệp rỗng`);
      else if (chosen[i].length >= MAX_FILES) problems.push(`${file.name}: đã đủ ${MAX_FILES} tệp`);
      else chosen[i].push(file);
    });
    renderFiles(i);
    if (problems.length) status(`Chưa thêm được: ${problems.join("; ")}.`, "error");
  }

  function renderFiles(i) {
    const list = rowsBox.children[i].querySelector(".submit-files");
    list.textContent = "";
    chosen[i].forEach((file, index) => {
      const item = document.createElement("li");
      const text = document.createElement("span");
      text.textContent = `${file.name} (${sizeText(file.size)})`;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Bỏ";
      remove.setAttribute("aria-label", `Bỏ tệp ${file.name}`);
      remove.addEventListener("click", () => {
        if (sending) return;
        chosen[i].splice(index, 1);
        changed();
        renderFiles(i);
      });
      item.append(text, remove);
      list.appendChild(item);
    });
  }

  const rosterNames = () => ((rosters[classSelect.value] || {}).students || []).map(student => student.name);

  function fillNames() {
    $("submit-names").replaceChildren(...rosterNames().map(name => {
      const option = document.createElement("option");
      option.value = name;
      return option;
    }));
  }

  // Lấy sẵn tên, lớp em đã ghi ở đầu phiếu.
  function copyFromTop() {
    const typed = classInput.value.trim().toUpperCase();
    if (CLASSES.includes(typed)) classSelect.value = typed;
    submitName.value = nameInput.value.trim();
    fillNames();
  }
  copyFromTop();
  [nameInput, classInput].forEach(input => input.addEventListener("input", () => { if (!sending) { copyFromTop(); changed(); } }));
  classSelect.addEventListener("change", () => { fillNames(); changed(); });
  submitName.addEventListener("input", changed);

  function readBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(",") + 1));
      reader.onerror = () => reject(new Error(`Không đọc được tệp ${file.name}. Em chọn lại tệp này.`));
      reader.readAsDataURL(file);
    });
  }

  async function post(body) {
    let result;
    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error();
      result = await response.json();
    } catch (_) {
      throw new Error("Không kết nối được. Em kiểm tra mạng rồi bấm Nộp lại.");
    }
    if (result.ok) return result;
    if (result.code === "missing-file") submission.sent.clear();
    // Bản Apps Script cũ chưa có chức năng nộp bài, hoặc chưa có bài này.
    if (["Yêu cầu không hợp lệ.", "Bài không hợp lệ."].includes(result.message)) throw new Error("Cổng nộp bài chưa mở. Em giữ lại tệp và báo cô nhé.");
    throw new Error(result.message || "Chưa nộp được bài.");
  }

  function newId() {
    const now = new Date();
    const two = value => String(value).padStart(2, "0");
    return two(now.getFullYear() % 100) + two(now.getMonth() + 1) + two(now.getDate()) + "-" +
      two(now.getHours()) + two(now.getMinutes()) + two(now.getSeconds());
  }

  function lock(on) {
    sending = on;
    root.querySelectorAll("input, select, button").forEach(control => { control.disabled = on; });
  }

  sendButton.addEventListener("click", async () => {
    if (sending) return;
    const cls = classSelect.value;
    const name = submitName.value.replace(/\s+/g, " ").trim().toUpperCase();
    if (!cls) { status("Em chưa chọn lớp.", "error"); classSelect.focus(); return; }
    if (!name) { status("Em chưa ghi họ và tên.", "error"); submitName.focus(); return; }
    const files = chosen.flatMap((list, i) => list.map((file, k) => ({ file, exercise: i + 1, index: k + 1, ext: extOf(file) })));
    if (!files.length) { status("Em chưa chọn tệp nào để nộp.", "error"); return; }

    if (!submission) {
      const warnings = [];
      const names = rosterNames();
      if (names.length && !names.includes(name)) warnings.push(`Tên này không có trong danh sách lớp ${cls}.`);
      const missing = chosen.map((list, i) => list.length ? "" : `${lesson}.${i + 1}`).filter(Boolean);
      if (missing.length) warnings.push(`Chưa có tệp cho Thực hành ${missing.join(", ")}.`);
      if (lastScore === null) warnings.push("Em chưa chấm phần trắc nghiệm.");
      if (!window.confirm(`Nộp ${files.length} tệp với tên ${name}, lớp ${cls}?${warnings.length ? "\n\nLưu ý:\n- " + warnings.join("\n- ") : ""}`)) return;
      submission = { id: newId(), sent: new Set() };
    }

    const base = { lesson, cls, name, id: submission.id };
    lock(true);
    try {
      for (let i = 0; i < files.length; i++) {
        if (submission.sent.has(i)) continue;
        const { file, exercise, index, ext } = files[i];
        status(`Đang gửi tệp ${i + 1}/${files.length}: ${file.name}. Em đừng đóng trang.`);
        await post({ action: "nopBaiTep", ...base, exercise, index, ext, data: await readBase64(file) });
        submission.sent.add(i);
      }
      status("Đang ghi nhận bài nộp…");
      const result = await post({
        action: "nopBaiXong", ...base,
        files: files.map(({ exercise, index, ext }) => ({ exercise, index, ext })),
        score: lastScore,
        steps: `${stepBoxes.filter(box => box.checked).length}/${stepBoxes.length}`,
        notes: essayBoxes.map(box => box.value)
      });
      submission = null;
      chosen.forEach((list, i) => { list.length = 0; renderFiles(i); });
      sendButton.textContent = "Nộp bài";
      status(`✓ Cô đã nhận ${files.length} tệp của ${name}, lớp ${cls} (lần nộp thứ ${result.attempt}).`, "ok");
    } catch (error) {
      sendButton.textContent = "Nộp lại";
      status(error.message, "error");
    } finally {
      lock(false);
    }
  });

  window.addEventListener("beforeunload", event => { if (sending) event.preventDefault(); });
})();
