/**
 * Backend đăng ký chỗ ngồi phòng máy - Trường THPT Nguyễn Khuyến.
 * Cuối file là phần sổ điểm cộng · điểm trừ, dùng chung bảng tính và bản triển khai.
 *
 * Mỗi sơ đồ chỗ ngồi được tính riêng theo cặp (phòng máy, nhóm tự chọn),
 * nên cùng một máy có thể được nhóm TC_TIN_13 và TC_TIN_14 dùng ở hai buổi khác nhau.
 *
 * Cấu hình ROOMS phải khớp với file data/phong-may.js của trang web.
 */
var SETTINGS = {
  sheetName: "DangKyChoNgoi",
  paymentSheetName: "ThuTienDeCuong",
  pairPositions: [1, 2],
  courses: ["TC_TIN_13", "TC_TIN_14", "TC_TIN_15", "TC_MOS_13", "TC_MOS_14", "TC_MOS_15"],
  rooms: {
    PM1: { name: "Phòng máy 1", rowCount: 4, seatsPerRow: 10, sharedSeats: true },
    PM2: { name: "Phòng máy 2", rowCount: 5, seatsPerRow: 10, sharedSeats: true },
    PM3: { name: "Phòng máy 3", rowCount: 4, seatsPerRow: 10, sharedSeats: true },
    PM4: { name: "Phòng máy 4", rowCount: 4, seatsPerRow: 10, sharedSeats: true },
    PM5: { name: "Phòng máy 5 - Phòng LAB", rowCount: 6, seatsPerRow: 8, sharedSeats: false }
  }
};

var HEADERS = [
  "Thời gian",
  "Mã phòng",
  "Phòng máy",
  "Nhóm tự chọn",
  "Lớp học",
  "Họ và tên",
  "Máy",
  "Dãy",
  "Vị trí trong dãy",
  "Suất"
];

var PAYMENT_HEADERS = [
  "Thời gian xác nhận",
  "Họ và tên",
  "Lớp",
  "Nhóm tự chọn",
  "Hình thức",
  "Số tiền",
  "Ghi chú"
];

/**
 * Mật khẩu giáo viên KHÔNG nằm trong mã nguồn, vì file này được đẩy lên
 * GitHub công khai. Đặt nó trong Apps Script:
 *   Cài đặt dự án > Thuộc tính tập lệnh > thêm TEACHER_PASSWORD
 * Chưa đặt thì mọi yêu cầu ghi nhận thu tiền đều bị từ chối.
 */
function teacherPassword_() {
  return PropertiesService.getScriptProperties().getProperty("TEACHER_PASSWORD") || "";
}

function setup() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Hãy tạo mã này từ menu Tiện ích mở rộng > Apps Script của Google Sheet.");
  PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID", spreadsheet.getId());

  var sheet = spreadsheet.getSheetByName(SETTINGS.sheetName) || spreadsheet.insertSheet(SETTINGS.sheetName);
  if (sheet.getLastRow() > 1) {
    throw new Error("Trang tính đã có " + (sheet.getLastRow() - 1) + " dòng dữ liệu cũ. "
      + "Hãy xóa hết các dòng đó (giữ lại hàng tiêu đề) rồi chạy lại setup, vì cấu trúc cột đã thay đổi.");
  }

  sheet.clear();
  sheet.appendRow(HEADERS);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold").setBackground("#256f69").setFontColor("#ffffff");
  sheet.autoResizeColumns(1, HEADERS.length);
  setupPayments_(spreadsheet);

  return "Đã khởi tạo dữ liệu cho " + Object.keys(SETTINGS.rooms).length + " phòng máy và "
    + SETTINGS.courses.length + " nhóm tự chọn.";
}

/**
 * Tạo trang tính danh sách nộp tiền đề cương nếu chưa có.
 * Giáo viên tự nhập từng dòng sau khi đối chiếu giao dịch; trang web chỉ đọc.
 * Gọi riêng hàm này nếu Sheet đã có dữ liệu chỗ ngồi nên không chạy được setup.
 */
function setupPayments() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Hãy chạy hàm này từ Apps Script của Google Sheet.");
  PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID", spreadsheet.getId());
  return setupPayments_(spreadsheet);
}

function setupPayments_(spreadsheet) {
  var sheet = spreadsheet.getSheetByName(SETTINGS.paymentSheetName);
  if (sheet) {
    if (sheet.getLastRow() > 1) {
      return "Trang tính " + SETTINGS.paymentSheetName + " đã có dữ liệu, giữ nguyên.";
    }
    // Chưa có dòng nào nên ghi lại hàng tiêu đề cho khớp cấu trúc cột mới.
    sheet.clear();
  } else {
    sheet = spreadsheet.insertSheet(SETTINGS.paymentSheetName);
  }

  sheet.appendRow(PAYMENT_HEADERS);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, PAYMENT_HEADERS.length).setFontWeight("bold").setBackground("#a95b28").setFontColor("#ffffff");
  sheet.autoResizeColumns(1, PAYMENT_HEADERS.length);
  return "Đã tạo/cập nhật trang tính " + SETTINGS.paymentSheetName + " với " + PAYMENT_HEADERS.length + " cột.";
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    if (params.action === "payments") return jsonResponse_(buildPaymentList_());
    var room = SETTINGS.rooms[cleanText_(params.room, 10)];
    var course = cleanText_(params.course, 30);
    if (!room) return jsonResponse_({ ok: false, message: "Không tìm thấy phòng máy." });
    if (SETTINGS.courses.indexOf(course) === -1) return jsonResponse_({ ok: false, message: "Nhóm tự chọn không hợp lệ." });
    return jsonResponse_(buildPublicState_(cleanText_(params.room, 10), room, course));
  } catch (error) {
    return jsonResponse_({ ok: false, message: "Không thể đọc dữ liệu đăng ký." });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var payload = JSON.parse((e.postData && e.postData.contents) || "{}");
    // Tải tệp lên Drive mất nhiều giây nên tự khoá ở bước cần thiết, không giữ khoá chung.
    if (NOP_BAI_ACTIONS.indexOf(payload.action) !== -1) return jsonResponse_(nopBaiPost_(payload));
    lock.waitLock(15000);
    if (DIEM_CONG_ACTIONS.indexOf(payload.action) !== -1) return jsonResponse_(diemCongPost_(payload));
    if (payload.action === "addPayment") return jsonResponse_(addPayment_(payload));
    if (payload.action === "kttxSubmit") return jsonResponse_(kttxSubmit_(payload));
    if (payload.action === "mosThiThu") return jsonResponse_(mosThiThu_(payload));
    if (payload.action !== "register") return jsonResponse_({ ok: false, message: "Yêu cầu không hợp lệ." });
    return jsonResponse_(register_(payload));
  } catch (error) {
    return jsonResponse_({ ok: false, message: "Hệ thống đang bận. Vui lòng tải lại sơ đồ và thử lại." });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function register_(payload) {
  var roomId = cleanText_(payload.roomId, 10);
  var room = SETTINGS.rooms[roomId];
  var course = cleanText_(payload.course, 30);
  var studentName = cleanText_(payload.studentName, 80);
  var studentClass = cleanText_(payload.studentClass, 20);
  var seatId = Number(payload.seatId);

  if (!room) return { ok: false, message: "Không tìm thấy phòng máy." };
  if (SETTINGS.courses.indexOf(course) === -1) return { ok: false, message: "Nhóm tự chọn không hợp lệ." };
  if (studentName.length < 2) return { ok: false, message: "Vui lòng nhập đầy đủ họ tên." };
  if (studentClass.length < 1) return { ok: false, message: "Vui lòng nhập lớp học." };

  var totalSeats = room.rowCount * room.seatsPerRow;
  if (!Number.isInteger(seatId) || seatId < 1 || seatId > totalSeats) {
    return { ok: false, message: "Số máy không hợp lệ." };
  }

  var sheet = getSheet_();
  var records = readRecords_(sheet);

  var duplicateStudent = records.some(function (record) {
    return record.course === course
      && record.studentClass.toLowerCase() === studentClass.toLowerCase()
      && record.studentName.toLowerCase() === studentName.toLowerCase();
  });
  if (duplicateStudent) return { ok: false, message: "Bạn đã đăng ký chỗ ngồi cho nhóm này rồi." };

  var scoped = records.filter(function (record) {
    return record.roomId === roomId && record.course === course && record.seatId <= totalSeats;
  });
  var seatRecords = scoped.filter(function (record) { return record.seatId === seatId; });

  var position = ((seatId - 1) % room.seatsPerRow) + 1;
  var row = Math.floor((seatId - 1) / room.seatsPerRow) + 1;
  var slot = 1;

  if (seatRecords.length > 0) {
    if (!room.sharedSeats) {
      return { ok: false, code: "SEAT_TAKEN", message: "Máy này vừa có bạn đăng ký trước. Hãy chọn một máy khác." };
    }
    // Máy hỏng nên hai máy đầu mỗi dãy cho hai bạn ngồi chung ngay từ đầu,
    // không phải chờ tới khi cả phòng kín chỗ.
    if (SETTINGS.pairPositions.indexOf(position) === -1) {
      return {
        ok: false,
        code: "SEAT_TAKEN",
        message: "Máy này vừa có bạn đăng ký trước. Hãy chọn một máy khác."
      };
    }
    if (seatRecords.length >= 2) return { ok: false, code: "SEAT_FULL", message: "Máy này đã đủ hai bạn. Hãy chọn chỗ khác." };
    slot = 2;
  }

  sheet.appendRow([
    new Date(),
    roomId,
    room.name,
    course,
    safeCellText_(studentClass),
    safeCellText_(studentName),
    seatId,
    row,
    position,
    slot
  ]);

  return { ok: true, seatId: seatId, row: row, position: position, slot: slot };
}

function buildPublicState_(roomId, room, course) {
  var totalSeats = room.rowCount * room.seatsPerRow;
  var records = readRecords_(getSheet_()).filter(function (record) {
    return record.roomId === roomId && record.course === course
      && record.seatId >= 1 && record.seatId <= totalSeats;
  });

  var counts = {};
  var occupants = {};
  var primarySeatIds = {};
  records.forEach(function (record) {
    counts[record.seatId] = (counts[record.seatId] || 0) + 1;
    if (!occupants[record.seatId]) occupants[record.seatId] = [];
    occupants[record.seatId].push(record.studentName);
    if (record.slot === 1) primarySeatIds[record.seatId] = true;
  });
  var primaryOccupied = Object.keys(primarySeatIds).length;

  var seats = [];
  for (var seatId = 1; seatId <= totalSeats; seatId += 1) {
    seats.push({
      seatId: seatId,
      occupantCount: counts[seatId] || 0,
      occupants: occupants[seatId] || []
    });
  }

  return {
    ok: true,
    roomId: roomId,
    roomName: room.name,
    course: course,
    seats: seats,
    primaryOccupied: primaryOccupied,
    totalRegistrations: records.length,
    pairEnabled: Boolean(room.sharedSeats),
    updatedAt: new Date().toISOString()
  };
}

function addPayment_(payload) {
  var password = teacherPassword_();
  if (!password) {
    return { ok: false, message: "Chưa đặt mật khẩu giáo viên trong Thuộc tính tập lệnh (TEACHER_PASSWORD)." };
  }
  if (String(payload.password || "") !== password) {
    return { ok: false, message: "Mật khẩu không đúng." };
  }

  var studentName = cleanText_(payload.studentName, 80);
  var studentClass = cleanText_(payload.studentClass, 20);
  var course = cleanText_(payload.course, 30);
  var method = cleanText_(payload.method, 20) || "Tiền mặt";
  var amount = Number(payload.amount);
  var note = cleanText_(payload.note, 120);

  if (studentName.length < 2) return { ok: false, message: "Vui lòng nhập đầy đủ họ tên học sinh." };
  if (studentClass.length < 1) return { ok: false, message: "Vui lòng nhập lớp của học sinh." };
  if (SETTINGS.courses.indexOf(course) === -1) return { ok: false, message: "Nhóm tự chọn không hợp lệ." };
  if (!isFinite(amount) || amount <= 0) amount = 25000;

  var spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) return { ok: false, message: "Chưa chạy hàm setup()." };
  var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  var sheet = spreadsheet.getSheetByName(SETTINGS.paymentSheetName);
  if (!sheet) {
    setupPayments_(spreadsheet);
    sheet = spreadsheet.getSheetByName(SETTINGS.paymentSheetName);
  }

  var existing = buildPaymentList_().payments || [];
  var duplicate = existing.some(function (item) {
    return item.studentName.toLowerCase() === studentName.toLowerCase()
      && item.studentClass.toLowerCase() === studentClass.toLowerCase()
      && item.course === course;
  });
  if (duplicate) return { ok: false, message: "Học sinh này đã có trong danh sách đã nộp của nhóm " + course + "." };

  sheet.appendRow([
    new Date(),
    safeCellText_(studentName),
    safeCellText_(studentClass),
    course,
    method,
    amount,
    safeCellText_(note)
  ]);

  return {
    ok: true,
    payment: { studentName: studentName, studentClass: studentClass, course: course, method: method }
  };
}

function buildPaymentList_() {
  var spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) return { ok: false, message: "Chưa chạy hàm setup()." };

  var sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(SETTINGS.paymentSheetName);
  if (!sheet || sheet.getLastRow() < 2) {
    return { ok: true, payments: [], total: 0, updatedAt: new Date().toISOString() };
  }

  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, PAYMENT_HEADERS.length).getValues();
  var payments = values.map(function (row) {
    return {
      studentName: String(row[1] || "").replace(/^'/, "").trim(),
      studentClass: String(row[2] || "").replace(/^'/, "").trim(),
      course: String(row[3] || "").trim(),
      method: String(row[4] || "").trim()
    };
  }).filter(function (item) { return item.studentName.length > 0; });

  return { ok: true, payments: payments, total: payments.length, updatedAt: new Date().toISOString() };
}

function getSheet_() {
  var spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) throw new Error("Chưa chạy hàm setup().");
  var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  var sheet = spreadsheet.getSheetByName(SETTINGS.sheetName);
  if (!sheet) throw new Error("Không tìm thấy trang tính dữ liệu.");
  return sheet;
}

function readRecords_(sheet) {
  if (sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues().map(function (row) {
    return {
      roomId: String(row[1] || "").trim(),
      course: String(row[3] || "").trim(),
      studentClass: String(row[4] || "").replace(/^'/, "").trim(),
      studentName: String(row[5] || "").replace(/^'/, "").trim(),
      seatId: Number(row[6]),
      slot: Number(row[9])
    };
  }).filter(function (record) { return record.seatId >= 1; });
}

function cleanText_(value, maxLength) {
  return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function safeCellText_(value) {
  var text = String(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

/* =====================================================================
 * SỔ ĐIỂM CỘNG · ĐIỂM TRỪ (trang diem-cong.html)
 *
 * Dùng chung bảng tính và bản triển khai với phần đăng ký chỗ ngồi ở trên,
 * ghi vào hai trang tính DiemCongTru và LichSu. doPost ở trên chuyển các
 * yêu cầu "login", "pull", "apply" xuống đây.
 *
 * Mọi yêu cầu (trừ "login") phải kèm mã đồng bộ. Địa chỉ /exec là công khai
 * nên thiếu mã này thì không ai đọc hay sửa được điểm của học sinh. Trang không
 * bắt cô nhập mã: khi cô mở sổ bằng mật khẩu, trang gửi mật khẩu về đây và
 * nhận lại mã đồng bộ.
 * ===================================================================== */

var DIEM_CONG_ACTIONS = ["login", "pull", "apply"];

function diemCongPost_(payload) {
  try {
    if (payload.action === "login") return dcLogin_(payload);
    var key = PropertiesService.getScriptProperties().getProperty("SYNC_KEY");
    if (!key || String(payload.key || "") !== key) {
      return { ok: false, code: "bad-key", message: "Mã đồng bộ không đúng." };
    }
    if (payload.action === "pull") return dcPull_();
    return dcApply_(payload);
  } catch (error) {
    return { ok: false, message: "Google Sheet đang bận hoặc gặp lỗi: " + error.message };
  }
}

var DC_SETTINGS = {
  // Bảng tính đích: https://docs.google.com/spreadsheets/d/1akRVIQ0bPx2hOC40epQJE-ycTMb7sCzrGHkCEIMQUYw/
  spreadsheetId: "1akRVIQ0bPx2hOC40epQJE-ycTMb7sCzrGHkCEIMQUYw",
  entrySheetName: "DiemCongTru",
  historySheetName: "LichSu",
  historyLimit: 1000,
  // Mã băm SHA-256 của mật khẩu mở sổ, trùng DEFAULT_PASS_HASH trong diem-cong.html.
  passHash: "617d0f7a1a2697a7745a81a9169ebd058f6a9fd5a478493ae5909d2c8d5bdb0e",
  // Sai mật khẩu quá số lần này trong 15 phút thì tạm khóa, chống dò mật khẩu.
  maxLoginFailures: 10,
  // Một ô Google Sheet chứa tối đa 50 000 ký tự nên dữ liệu hoàn tác dài được chia ra nhiều ô.
  chunkSize: 45000
};

var DC_ENTRY_HEADERS = ["Mã ghi nhận", "Ngày", "Họ và tên", "Lớp", "Môn học", "Cột kiểm tra", "Loại", "Điểm", "Lý do", "Ghi lúc"];
var DC_HISTORY_HEADERS = ["Mã", "Thời gian", "Thao tác", "Nội dung", "Số lượt", "Đã hoàn tác", "Dữ liệu (để hoàn tác)"];
var DC_HISTORY_DATA_COLUMN = 7;
var DC_CHUNK_MARK = "~";

var DC_ACTION_LABELS = {
  add: "Ghi nhận",
  "delete": "Xóa",
  clear: "Xóa toàn bộ",
  "import": "Khôi phục từ file",
  restore: "Hoàn tác",
  upload: "Tải lên từ máy"
};

function setupDiemCong() {
  var spreadsheet = DC_SETTINGS.spreadsheetId
    ? SpreadsheetApp.openById(DC_SETTINGS.spreadsheetId)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Chưa xác định được Google Sheet dùng để lưu sổ điểm.");
  var props = PropertiesService.getScriptProperties();
  props.setProperty("SPREADSHEET_ID", spreadsheet.getId());

  dcPrepareSheet_(spreadsheet, DC_SETTINGS.entrySheetName, DC_ENTRY_HEADERS, "#256f69");
  dcPrepareSheet_(spreadsheet, DC_SETTINGS.historySheetName, DC_HISTORY_HEADERS, "#34618f");

  var entrySheet = spreadsheet.getSheetByName(DC_SETTINGS.entrySheetName);
  // Cột chữ để dạng văn bản thuần, tránh Sheet tự đổi "1/2" thành ngày hay "10" thành số.
  entrySheet.getRange("A:A").setNumberFormat("@");
  entrySheet.getRange("C:G").setNumberFormat("@");
  entrySheet.getRange("I:I").setNumberFormat("@");
  entrySheet.getRange("B:B").setNumberFormat("dd/mm/yyyy");
  entrySheet.getRange("H:H").setNumberFormat("+0.##;-0.##;0");
  entrySheet.getRange("J:J").setNumberFormat("dd/mm/yyyy hh:mm");
  var historySheet = spreadsheet.getSheetByName(DC_SETTINGS.historySheetName);
  historySheet.getRange("A:A").setNumberFormat("@");
  historySheet.getRange("C:D").setNumberFormat("@");
  historySheet.getRange("B:B").setNumberFormat("dd/mm/yyyy hh:mm");

  if (!props.getProperty("SYNC_KEY")) props.setProperty("SYNC_KEY", newKey_());
  return showSyncKey();
}

/** Chạy hàm này bất cứ lúc nào để xem lại mã đồng bộ (trong Nhật ký thực thi). */
function showSyncKey() {
  var key = PropertiesService.getScriptProperties().getProperty("SYNC_KEY");
  var message = key
    ? "Mã đồng bộ của sổ điểm: " + key + "  (trang tự lấy mã này khi cô mở sổ bằng mật khẩu, không cần nhập)"
    : "Chưa có mã đồng bộ. Hãy chạy hàm setupDiemCong trước.";
  console.log(message);
  return message;
}

/** Tạo mã mới khi nghi mã cũ bị lộ; các máy đang dùng mã cũ sẽ phải nhập lại. */
function resetSyncKey() {
  PropertiesService.getScriptProperties().setProperty("SYNC_KEY", newKey_());
  return showSyncKey();
}


/* ---------- Mở sổ bằng mật khẩu ---------- */

function dcLogin_(payload) {
  var cache = CacheService.getScriptCache();
  var failures = Number(cache.get("diemCongLoginFailures")) || 0;
  if (failures >= DC_SETTINGS.maxLoginFailures) {
    return { ok: false, code: "locked", message: "Nhập sai mật khẩu quá nhiều lần. Cô thử lại sau 15 phút." };
  }

  if (sha256Hex_(String(payload.passcode || "")) !== DC_SETTINGS.passHash) {
    cache.put("diemCongLoginFailures", String(failures + 1), 15 * 60);
    return { ok: false, code: "bad-pass", message: "Mật khẩu không đúng." };
  }

  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty("SYNC_KEY");
  if (!key) {
    key = newKey_();
    props.setProperty("SYNC_KEY", key);
  }
  return { ok: true, key: key };
}

function sha256Hex_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(function (byte) { return ("0" + ((byte + 256) % 256).toString(16)).slice(-2); })
    .join("");
}

/* ---------- Đọc toàn bộ dữ liệu ---------- */

function dcPull_() {
  var spreadsheet = dcSpreadsheet_();
  var entrySheet = spreadsheet.getSheetByName(DC_SETTINGS.entrySheetName);
  var historySheet = spreadsheet.getSheetByName(DC_SETTINGS.historySheetName);
  var tz = Session.getScriptTimeZone();

  var entries = dataRows_(entrySheet).filter(function (row) { return row[0]; }).map(function (row) {
    var signed = Number(row[7]) || 0;
    return {
      id: String(row[0]),
      date: row[1] instanceof Date ? Utilities.formatDate(row[1], tz, "yyyy-MM-dd") : String(row[1]),
      name: String(row[2]),
      className: String(row[3]),
      subject: String(row[4]),
      column: String(row[5]),
      type: row[6] === "Điểm trừ" || signed < 0 ? "tru" : "cong",
      points: Math.abs(signed),
      reason: String(row[8] || ""),
      createdAt: row[9] instanceof Date ? row[9].getTime() : Number(row[9]) || 0
    };
  });

  var history = dataRows_(historySheet).filter(function (row) { return row[0]; }).map(function (row) {
    var json = row.slice(DC_HISTORY_DATA_COLUMN - 1).map(function (cell) {
      var text = String(cell);
      return text.charAt(0) === DC_CHUNK_MARK ? text.slice(1) : text;
    }).join("");
    var list = [];
    try { list = json ? JSON.parse(json) : []; } catch (error) { list = []; }
    return {
      id: String(row[0]),
      at: row[1] instanceof Date ? row[1].getTime() : Number(row[1]) || 0,
      action: actionFromLabel_(row[2]),
      undone: row[5] === "Có",
      entries: list
    };
  });
  history.sort(function (a, b) { return b.at - a.at; });

  return { ok: true, entries: entries, history: history.slice(0, DC_SETTINGS.historyLimit) };
}

/* ---------- Ghi thay đổi ---------- */

function dcApply_(payload) {
  var spreadsheet = dcSpreadsheet_();
  var entrySheet = spreadsheet.getSheetByName(DC_SETTINGS.entrySheetName);
  var historySheet = spreadsheet.getSheetByName(DC_SETTINGS.historySheetName);

  removeEntries_(entrySheet, toArray_(payload.remove).map(String));
  upsertEntries_(entrySheet, toArray_(payload.upsert));
  appendHistory_(historySheet, toArray_(payload.history));
  markUndone_(historySheet, toArray_(payload.markUndone).map(String));
  return { ok: true };
}

function removeEntries_(sheet, ids) {
  if (!ids.length) return;
  var wanted = {};
  ids.forEach(function (id) { wanted[id] = true; });
  var column = idColumn_(sheet);
  var rows = [];
  column.forEach(function (id, index) { if (wanted[id]) rows.push(index + 2); });
  if (!rows.length) return;

  if (rows.length === column.length) {
    sheet.deleteRows(2, column.length);
    return;
  }
  rows.sort(function (a, b) { return b - a; }).forEach(function (row) { sheet.deleteRow(row); });
}

function upsertEntries_(sheet, entries) {
  if (!entries.length) return;
  var column = idColumn_(sheet);
  var rowById = {};
  column.forEach(function (id, index) { rowById[id] = index + 2; });

  var appended = [];
  entries.forEach(function (entry) {
    if (!entry || !entry.id) return;
    var values = entryRow_(entry);
    var row = rowById[String(entry.id)];
    if (row) sheet.getRange(row, 1, 1, values.length).setValues([values]);
    else appended.push(values);
  });
  if (appended.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, appended.length, DC_ENTRY_HEADERS.length).setValues(appended);
  }
}

function entryRow_(entry) {
  var points = Math.abs(Number(entry.points)) || 0;
  var minus = entry.type === "tru";
  return [
    String(entry.id),
    dateFromIso_(entry.date),
    safeCellText_(cleanText_(entry.name, 80)),
    safeCellText_(cleanText_(entry.className, 30)),
    safeCellText_(cleanText_(entry.subject, 60)),
    safeCellText_(cleanText_(entry.column, 40)),
    minus ? "Điểm trừ" : "Điểm cộng",
    minus ? -points : points,
    safeCellText_(cleanText_(entry.reason, 300)),
    entry.createdAt ? new Date(Number(entry.createdAt)) : new Date()
  ];
}

function appendHistory_(sheet, items) {
  items.forEach(function (item) {
    if (!item || !item.id) return;
    if (idColumn_(sheet).indexOf(String(item.id)) !== -1) return;
    var list = toArray_(item.entries);
    var json = JSON.stringify(list);
    var chunks = [];
    // Mỗi mảnh bắt đầu bằng "~" để Sheet không hiểu nhầm mảnh nào đó (vd. bắt đầu bằng "=") là công thức.
    for (var start = 0; start < json.length; start += DC_SETTINGS.chunkSize) {
      chunks.push(DC_CHUNK_MARK + json.slice(start, start + DC_SETTINGS.chunkSize));
    }
    var values = [
      String(item.id),
      new Date(Number(item.at) || Date.now()),
      DC_ACTION_LABELS[item.action] || cleanText_(item.action, 30),
      safeCellText_(cleanText_(item.summary, 500)),
      list.length,
      item.undone ? "Có" : ""
    ].concat(chunks);
    if (values.length > sheet.getMaxColumns()) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), values.length - sheet.getMaxColumns());
    }
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, values.length).setValues([values]);
  });
}

function markUndone_(sheet, ids) {
  if (!ids.length) return;
  var column = idColumn_(sheet);
  ids.forEach(function (id) {
    var index = column.indexOf(id);
    if (index !== -1) sheet.getRange(index + 2, 6).setValue("Có");
  });
}

/* ---------- Tiện ích ---------- */

function dcSpreadsheet_() {
  // Ưu tiên ID cố định để không bao giờ ghi nhầm vào Sheet của dự án khác.
  var id = DC_SETTINGS.spreadsheetId || PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!id) throw new Error("Chưa chạy hàm setupDiemCong.");
  return SpreadsheetApp.openById(id);
}

function dcPrepareSheet_(spreadsheet, name, headers, color) {
  var sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
  else sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground(color).setFontColor("#ffffff");
  sheet.autoResizeColumns(1, headers.length);
}

function dataRows_(sheet) {
  var lastRow = sheet.getLastRow();
  var lastColumn = sheet.getLastColumn();
  if (lastRow < 2 || lastColumn < 1) return [];
  return sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
}

function idColumn_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, 1).getValues().map(function (row) { return String(row[0]); });
}

function dateFromIso_(iso) {
  var parts = String(iso || "").split("-");
  if (parts.length !== 3) return String(iso || "");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

function actionFromLabel_(label) {
  for (var key in DC_ACTION_LABELS) {
    if (DC_ACTION_LABELS[key] === label) return key;
  }
  return String(label || "");
}

function toArray_(value) {
  return Array.isArray(value) ? value : [];
}


function newKey_() {
  return Utilities.getUuid().replace(/-/g, "").slice(0, 16).toUpperCase();
}


/* =====================================================================
 * KẾT QUẢ BÀI TẬP CỘNG ĐIỂM KTTX
 *   - kttx1-tin10    : bai-tap/kttx1-cong-diem-tin-hoc-10.html (Bài 16–20)
 *   - kttx-xau-tin10 : bai-tap/kttx-xau-ki-tu-tin-hoc-10.html (Bài 24–25)
 *   - kttx-ds-tin10  : bai-tap/kttx-danh-sach-tin-hoc-10.html (Bài 22–23, chỉ trắc nghiệm)
 *   - kttx-ham-tin10 : bai-tap/kttx-ham-tin-hoc-10.html (Bài 26, chỉ trắc nghiệm)
 *
 * Học sinh nộp bài thì trang gửi một yêu cầu "kttxSubmit" kèm mã bài (quiz);
 * mỗi lần nộp ghi thành một dòng ở trang tính của bài đó (KTTX_QUIZZES, tự tạo nếu chưa có),
 * trong cùng bảng tính với sổ điểm cộng. Không cần mã đồng bộ vì chỉ ghi thêm,
 * không đọc hay sửa được dòng nào. Cột "Lần nộp" đếm theo họ tên + lớp để cô
 * nhận ra học sinh nộp nhiều lần.
 * ===================================================================== */

// Mỗi bài cộng điểm ghi vào một trang tính riêng
var KTTX_QUIZZES = {
  // mcqOnly: bài chỉ có trắc nghiệm (20 câu, 10 điểm), không có phần tự luận
  // bonusFactor: điểm bài tập (thang 10) nhân hệ số này rồi cộng vào điểm KTTX
  "kttx1-tin10": { sheetName: "KTTX1_Tin10", bonusFactor: 0.2, bonusHeader: "Cộng vào KTTX1 (× 0,2)" },
  "kttx-xau-tin10": { sheetName: "KTTX_Xau_Tin10", bonusFactor: 0.3, bonusHeader: "Cộng vào KTTX2/KTTX3 (× 0,3)" },
  "kttx-ds-tin10": { sheetName: "KTTX_DanhSach_Tin10", bonusFactor: 0.2, bonusHeader: "Cộng vào KTTX2/KTTX3 (× 0,2)", mcqOnly: true, mcqMax: 10, mcqCount: 20 },
  "kttx-ham-tin10": { sheetName: "KTTX_Ham_Tin10", bonusFactor: 0.2, bonusHeader: "Cộng vào KTTX2/KTTX3 (× 0,2)", mcqOnly: true, mcqMax: 10, mcqCount: 20 }
};

var KTTX_SETTINGS = {
  classes: ["TC_TIN_13", "TC_TIN_14", "TC_TIN_15", "Lớp khác"],
  mcqMax: 9,
  mcqCount: 18,
  essayMax: 1
};

var KTTX_HEADERS = [
  "Thời gian nộp",
  "Lớp",
  "Họ và tên",
  "Lần nộp",
  "Mã đề",
  "Điểm trắc nghiệm",
  "Số câu đúng",
  "Điểm tự luận",
  "Số test đúng",
  "Tổng điểm",
  "Cộng vào KTTX (× 0,2)", // thay bằng bonusHeader của từng bài
  "Thời gian làm (phút)",
  "Bài tự luận",
  "Chi tiết trắc nghiệm",
  "Chương trình Python"
];

function kttxHeaders_(quiz) {
  var headers = KTTX_HEADERS.slice();
  headers[10] = quiz.bonusHeader;
  return headers;
}

function kttxSubmit_(payload) {
  var quizId = cleanText_(payload.quiz, 30);
  var quiz = Object.prototype.hasOwnProperty.call(KTTX_QUIZZES, quizId) ? KTTX_QUIZZES[quizId] : null;
  if (!quiz) return { ok: false, message: "Bài kiểm tra không hợp lệ." };
  var headers = kttxHeaders_(quiz);
  var cls = cleanText_(payload.cls, 30);
  var name = cleanText_(payload.name, 80);
  if (KTTX_SETTINGS.classes.indexOf(cls) === -1) return { ok: false, message: "Lớp không hợp lệ." };
  if (!name) return { ok: false, message: "Thiếu họ tên." };

  var mcq = Number(payload.mcq);
  var correct = Number(payload.correct);
  var essay = quiz.mcqOnly || payload.essay === null || payload.essay === undefined ? null : Number(payload.essay);
  var passed = Number(payload.passed);
  if (!(mcq >= 0 && mcq <= (quiz.mcqMax || KTTX_SETTINGS.mcqMax)) ||
      !(correct >= 0 && correct <= (quiz.mcqCount || KTTX_SETTINGS.mcqCount))) {
    return { ok: false, message: "Điểm trắc nghiệm không hợp lệ." };
  }
  if (essay !== null && !(essay >= 0 && essay <= KTTX_SETTINGS.essayMax)) {
    return { ok: false, message: "Điểm tự luận không hợp lệ." };
  }

  var spreadsheet = dcSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(quiz.sheetName);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(quiz.sheetName);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#34618f").setFontColor("#ffffff");
    sheet.getRange("A:A").setNumberFormat("dd/mm/yyyy hh:mm:ss");
    sheet.getRange("B:C").setNumberFormat("@");
    sheet.getRange("E:E").setNumberFormat("@");
    sheet.getRange("M:O").setNumberFormat("@").setWrap(false);
  }
  kttxAddBonusColumn_(sheet, quiz);

  var key = (cls + "|" + name).toUpperCase();
  var attempt = 1;
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 2, sheet.getLastRow() - 1, 2).getValues().forEach(function (row) {
      if ((String(row[0]) + "|" + String(row[1])).toUpperCase() === key) attempt++;
    });
  }

  var minutes = Number(payload.minutes);
  sheet.appendRow([
    new Date(),
    safeCellText_(cls),
    safeCellText_(name),
    attempt,
    safeCellText_(cleanText_(payload.seed, 10)),
    mcq,
    correct,
    quiz.mcqOnly ? "Không có" : essay === null ? "Chưa chấm" : essay,
    essay === null ? "" : passed,
    mcq + (essay || 0),
    kttxBonus_(mcq + (essay || 0), quiz.bonusFactor),
    minutes >= 0 ? Math.round(minutes * 10) / 10 : "",
    safeCellText_(cleanText_(payload.problem, 80)),
    safeCellText_(cleanText_(payload.detail, 2000)),
    // Giữ xuống dòng của chương trình; một ô chứa tối đa 50 000 ký tự.
    safeCellText_(String(payload.code == null ? "" : payload.code).slice(0, 8000))
  ]);
  return { ok: true, attempt: attempt };
}

function kttxBonus_(total, factor) {
  return Math.round(Number(total) * factor * 100) / 100;
}

/**
 * Cột K là "Cộng vào KTTX… (× hệ số)". Trang tính tạo trước khi có cột này thì
 * chèn cột ngay sau "Tổng điểm" (cột J); nếu cột đã có nhưng ghi hệ số cũ thì
 * sửa tiêu đề. Cả hai trường hợp đều tính lại điểm cộng cho các dòng đã có.
 */
function kttxAddBonusColumn_(sheet, quiz) {
  var header = quiz.bonusHeader;
  var current = String(sheet.getRange(1, 11).getValue());
  if (current === header) return;
  if (current.indexOf("Cộng vào KTTX") === 0) {
    sheet.getRange(1, 11).setValue(header);
  } else {
    sheet.insertColumnAfter(10);
    sheet.getRange(1, 11).setValue(header).setFontWeight("bold").setBackground("#34618f").setFontColor("#ffffff");
  }
  var rows = sheet.getLastRow() - 1;
  if (rows < 1) return;
  var bonus = sheet.getRange(2, 10, rows, 1).getValues().map(function (row) {
    return [row[0] === "" ? "" : kttxBonus_(row[0], quiz.bonusFactor)];
  });
  sheet.getRange(2, 11, rows, 1).setNumberFormat("0.##").setValues(bonus);
}

/* =====================================================================
 * NỘP BÀI THỰC HÀNH GIMP VÀO GOOGLE DRIVE (bai-tap/nop-bai.js)
 *
 * Tệp lưu trong Drive của cô: Nộp bài GIMP Tin học 11 / Bài 25 / 11A4 / tệp.
 * Trang web gửi từng tệp ("nopBaiTep"), sau đó gửi "nopBaiXong" để ghi một
 * dòng vào trang tính NopBai_GIMP_Tin11. Tên tệp có mã lần nộp nên gửi lại khi
 * mạng chập chờn không tạo tệp hay dòng trùng.
 *
 * Lần đầu: chạy hàm setupNopBai một lần để cấp quyền Drive, rồi triển khai
 * phiên bản mới.
 * ===================================================================== */

var NOP_BAI_ACTIONS = ["nopBaiTep", "nopBaiXong"];

var NOP_BAI = {
  rootFolderName: "Nộp bài GIMP Tin học 11",
  sheetName: "NopBai_GIMP_Tin11",
  lessons: ["25", "26", "27"],
  classes: ["11A4", "11A6", "11H", "11L3", "11L4", "Lớp khác"],
  exercises: 3,
  filesPerExercise: 3,
  maxBytes: 10 * 1024 * 1024,
  maxSubmissions: 20, // số lần nộp tối đa của một em cho một bài
  types: { jpg: "image/jpeg", png: "image/png", xcf: "image/x-xcf" }
};

var NOP_BAI_HEADERS = [
  "Thời gian nộp", "Bài", "Lớp", "Họ và tên", "Lần nộp",
  "Thực hành 1", "Thực hành 2", "Thực hành 3",
  "Số bước đã đánh dấu", "Điểm trắc nghiệm",
  "Trả lời 1", "Trả lời 2", "Trả lời 3", "Mã lần nộp"
];

/** Chạy một lần trong trình soạn thảo Apps Script để cấp quyền và tạo thư mục, trang tính. */
function setupNopBai() {
  nopBaiSheet_();
  console.log("Thư mục nộp bài: " + nopBaiRoot_().getUrl());
}

function nopBaiPost_(payload) {
  try {
    var info = {
      lesson: cleanText_(payload.lesson, 5),
      cls: cleanText_(payload.cls, 30),
      name: cleanText_(payload.name, 60).replace(/[\\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim().toUpperCase(),
      id: String(payload.id || "")
    };
    if (NOP_BAI.lessons.indexOf(info.lesson) === -1) return { ok: false, message: "Bài không hợp lệ." };
    if (NOP_BAI.classes.indexOf(info.cls) === -1) return { ok: false, message: "Lớp không hợp lệ." };
    if (!info.name) return { ok: false, message: "Thiếu họ tên." };
    if (!/^\d{6}-\d{6}$/.test(info.id)) return { ok: false, message: "Mã lần nộp không hợp lệ." };
    return payload.action === "nopBaiTep" ? nopBaiTep_(payload, info) : nopBaiXong_(payload, info);
  } catch (error) {
    console.error(error);
    return { ok: false, message: "Google Drive đang bận. Em chờ một chút rồi bấm nộp lại." };
  }
}

function nopBaiTep_(payload, info) {
  var fileName = nopBaiFileName_(info, payload);
  if (!fileName) return { ok: false, message: "Tệp không hợp lệ. Chỉ nhận ảnh jpg, png hoặc tệp xcf." };
  var data = String(payload.data || "");
  if (data.length > Math.ceil(NOP_BAI.maxBytes / 3) * 4) return { ok: false, message: "Tệp lớn hơn 10 MB." };
  if (nopBaiRows_(nopBaiSheet_(), info).length >= NOP_BAI.maxSubmissions) {
    return { ok: false, message: "Em đã nộp bài này quá nhiều lần. Hãy báo cô." };
  }
  var ext = String(payload.ext);
  var bytes = Utilities.base64Decode(data);
  if (!nopBaiSignatureOk_(bytes, ext)) return { ok: false, message: "Nội dung tệp không đúng định dạng " + ext + "." };

  var folder = nopBaiFolder_(info);
  if (!folder.getFilesByName(fileName).hasNext()) {
    folder.createFile(Utilities.newBlob(bytes, NOP_BAI.types[ext], fileName));
  }
  return { ok: true };
}

function nopBaiXong_(payload, info) {
  var folder = nopBaiFolder_(info);
  var links = [[], [], []];
  var files = toArray_(payload.files).slice(0, NOP_BAI.exercises * NOP_BAI.filesPerExercise);
  if (!files.length) return { ok: false, message: "Chưa có tệp nào." };
  for (var i = 0; i < files.length; i++) {
    var fileName = nopBaiFileName_(info, files[i] || {});
    var found = fileName ? folder.getFilesByName(fileName) : null;
    if (!found || !found.hasNext()) return { ok: false, code: "missing-file", message: "Có tệp chưa tải lên được. Em bấm nộp lại." };
    links[Number(files[i].exercise) - 1].push(found.next().getUrl());
  }

  var score = payload.score === null || payload.score === undefined ? null : Number(payload.score);
  var notes = toArray_(payload.notes);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = nopBaiSheet_();
    var rows = nopBaiRows_(sheet, info);
    for (var j = 0; j < rows.length; j++) {
      if (String(rows[j][13]) === info.id) return { ok: true, attempt: Number(rows[j][4]) };
    }
    var attempt = rows.length + 1;
    sheet.appendRow([
      new Date(), "Bài " + info.lesson, info.cls, safeCellText_(info.name), attempt,
      links[0].join("\n"), links[1].join("\n"), links[2].join("\n"),
      safeCellText_(cleanText_(payload.steps, 10)),
      score !== null && score >= 0 && score <= 10 ? score : "Chưa chấm",
      safeCellText_(cleanText_(notes[0], 1000)),
      safeCellText_(cleanText_(notes[1], 1000)),
      safeCellText_(cleanText_(notes[2], 1000)),
      info.id
    ]);
    SpreadsheetApp.flush();
    return { ok: true, attempt: attempt };
  } finally {
    lock.releaseLock();
  }
}

/** Ví dụ: "NGUYỄN VĂN A - TH 25.1 - 261229-143005.jpg"; tệp thứ hai của cùng bài thêm "(2)". */
function nopBaiFileName_(info, file) {
  var exercise = Number(file.exercise);
  var index = Number(file.index);
  var ext = String(file.ext || "");
  if ([1, 2, 3].indexOf(exercise) === -1) return "";
  if (!(index >= 1 && index <= NOP_BAI.filesPerExercise && index === Math.floor(index))) return "";
  if (!Object.prototype.hasOwnProperty.call(NOP_BAI.types, ext)) return "";
  return info.name + " - TH " + info.lesson + "." + exercise + " - " + info.id + (index > 1 ? " (" + index + ")" : "") + "." + ext;
}

function nopBaiSignatureOk_(bytes, ext) {
  var head = bytes.slice(0, 8).map(function (value) { return value & 255; });
  if (ext === "jpg") return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (ext === "png") return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  return String.fromCharCode.apply(null, head) === "gimp xcf";
}

function nopBaiRows_(sheet, info) {
  return dataRows_(sheet).filter(function (row) {
    return String(row[1]) === "Bài " + info.lesson && String(row[2]) === info.cls && String(row[3]) === info.name;
  });
}

function nopBaiSheet_() {
  var spreadsheet = dcSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(NOP_BAI.sheetName);
  if (sheet) return sheet;
  var lock = LockService.getScriptLock();
  var held = lock.hasLock();
  if (!held) lock.waitLock(20000);
  try {
    sheet = spreadsheet.getSheetByName(NOP_BAI.sheetName);
    if (sheet) return sheet;
    dcPrepareSheet_(spreadsheet, NOP_BAI.sheetName, NOP_BAI_HEADERS, "#173c73");
    sheet = spreadsheet.getSheetByName(NOP_BAI.sheetName);
    sheet.getRange("A:A").setNumberFormat("dd/mm/yyyy hh:mm:ss");
    sheet.getRange("B:D").setNumberFormat("@");
    sheet.getRange("I:I").setNumberFormat("@");
    sheet.getRange("K:N").setNumberFormat("@");
    SpreadsheetApp.flush();
    return sheet;
  } finally {
    if (!held) lock.releaseLock();
  }
}

function nopBaiRoot_() {
  return nopBaiCachedFolder_("NOP_BAI_ROOT", function () { return DriveApp.createFolder(NOP_BAI.rootFolderName); });
}

function nopBaiFolder_(info) {
  return nopBaiCachedFolder_("NOP_BAI_" + info.lesson + "_" + info.cls, function () {
    var lesson = nopBaiCachedFolder_("NOP_BAI_" + info.lesson, function () {
      return nopBaiRoot_().createFolder("Bài " + info.lesson);
    });
    return lesson.createFolder(info.cls);
  });
}

/** Nhớ mã thư mục để hai em nộp cùng lúc không tạo hai thư mục; thư mục bị xoá thì tạo lại. */
function nopBaiCachedFolder_(key, create) {
  var properties = PropertiesService.getScriptProperties();
  var folder = nopBaiFolderById_(properties.getProperty(key));
  if (folder) return folder;
  var lock = LockService.getScriptLock();
  var held = lock.hasLock();
  if (!held) lock.waitLock(20000);
  try {
    folder = nopBaiFolderById_(properties.getProperty(key));
    if (!folder) {
      folder = create();
      properties.setProperty(key, folder.getId());
    }
    return folder;
  } finally {
    if (!held) lock.releaseLock();
  }
}

function nopBaiFolderById_(id) {
  if (!id) return null;
  try {
    var folder = DriveApp.getFolderById(id);
    return folder.isTrashed() ? null : folder;
  } catch (error) {
    // Mất mạng tạm thời thì báo lỗi để nộp lại, không tạo thư mục mới.
    if (/not found|No item with the given ID|không tìm thấy/i.test(String(error && error.message))) return null;
    throw error;
  }
}

/* =====================================================================
 * LỊCH SỬ THI THỬ MOS WORD (bai-tap/thi-thu-mos-word-45-phut.html)
 *
 * Mỗi lượt làm bài là một dòng trong trang tính MOS_ThiThu_Word, nhận ra nhau
 * bằng "Mã lượt". Trang gửi yêu cầu "mosThiThu" khi bắt đầu, sau mỗi lần nộp
 * tệp và khi kết thúc; dòng đã "Đã kết thúc" thì không sửa được nữa. Điểm do
 * phần này tính từ kết quả từng task. Chỉ ghi, không trả về dữ liệu của ai.
 *
 * Lần đầu: chạy hàm setupMosThiThu một lần rồi triển khai phiên bản mới.
 * ===================================================================== */

var MOS_THI_THU = {
  sheetName: "MOS_ThiThu_Word",
  exams: ["1", "2"],
  projects: 6,
  tasksPerProject: 5,
  passScore: 700
};

var MOS_THI_THU_HEADERS = [
  "Bắt đầu", "Cập nhật lần cuối", "Lớp", "Họ và tên", "Đề", "Chế độ", "Lần làm", "Trạng thái",
  "Điểm (thang 1000)", "Điểm (thang 10)", "Kết quả", "Số task đúng", "Thời gian làm (phút)",
  "Project 1", "Project 2", "Project 3", "Project 4", "Project 5", "Project 6",
  "Task chưa đúng", "Mã lượt"
];

function setupMosThiThu() {
  mosThiThuSheet_();
  return "Đã sẵn sàng ghi lịch sử vào trang tính " + MOS_THI_THU.sheetName + ".";
}

function mosThiThuSheet_() {
  var spreadsheet = dcSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(MOS_THI_THU.sheetName);
  if (sheet) return sheet;
  dcPrepareSheet_(spreadsheet, MOS_THI_THU.sheetName, MOS_THI_THU_HEADERS, "#256f69");
  sheet = spreadsheet.getSheetByName(MOS_THI_THU.sheetName);
  sheet.getRange("A:B").setNumberFormat("dd/mm/yyyy hh:mm:ss");
  sheet.getRange("C:F").setNumberFormat("@");
  sheet.getRange("T:U").setNumberFormat("@");
  return sheet;
}

/** payload.results: 30 ký tự theo thứ tự task, "1" đúng, "0" sai, "-" chưa nộp tệp của project đó. */
function mosThiThu_(payload) {
  var id = cleanText_(payload.id, 40);
  var cls = cleanText_(payload.cls, 10).toUpperCase().replace(/\s/g, "");
  var name = cleanText_(payload.name, 60).normalize("NFC").toUpperCase();
  var exam = cleanText_(payload.exam, 5);
  var results = String(payload.results || "");
  var total = MOS_THI_THU.projects * MOS_THI_THU.tasksPerProject;
  if (!/^[a-z0-9-]{16,40}$/i.test(id)) return { ok: false, message: "Mã lượt làm bài không hợp lệ." };
  if (!cls || !name) return { ok: false, message: "Thiếu họ tên hoặc lớp." };
  if (MOS_THI_THU.exams.indexOf(exam) === -1) return { ok: false, message: "Đề không hợp lệ." };
  if (results.length !== total || /[^01-]/.test(results)) return { ok: false, message: "Kết quả không hợp lệ." };

  var mode = payload.mode === "practice" ? "Luyện tập" : "Thi 45 phút";
  var examLabel = "Đề " + exam;
  var sheet = mosThiThuSheet_();
  var rows = dataRows_(sheet);
  var rowNumber = 0;
  var attempt = 1;
  var now = new Date();
  var start = new Date(Number(payload.start));
  // Đồng hồ máy học sinh có thể sai: chỉ dùng khi hợp lí.
  if (!(start.getTime() <= now.getTime() && now.getTime() - start.getTime() < 7 * 86400000)) start = now;

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][20]) === id) {
      if (String(rows[i][7]) === "Đã kết thúc") return { ok: true, attempt: Number(rows[i][6]) };
      rowNumber = i + 2;
      start = rows[i][0];
      attempt = Number(rows[i][6]);
      break;
    }
    if (String(rows[i][2]) === cls && String(rows[i][3]) === name && String(rows[i][4]) === examLabel && String(rows[i][5]) === mode) attempt++;
  }

  var correct = results.replace(/[^1]/g, "").length;
  var score = Math.round(correct / total * 1000);
  var minutes = Number(payload.minutes);
  var perProject = [];
  for (var p = 0; p < MOS_THI_THU.projects; p++) {
    var part = results.substr(p * MOS_THI_THU.tasksPerProject, MOS_THI_THU.tasksPerProject);
    perProject.push(part.indexOf("-") !== -1 ? "Chưa nộp" : part.replace(/[^1]/g, "").length);
  }
  var done = payload.done === true;
  var row = [
    start, now, safeCellText_(cls), safeCellText_(name), examLabel, mode, attempt,
    done ? "Đã kết thúc" : "Đang làm",
    score, Math.round(correct / total * 100) / 10,
    done ? (score >= MOS_THI_THU.passScore ? "Đạt" : "Chưa đạt") : "",
    correct,
    minutes >= 0 && minutes < 100000 ? Math.round(minutes * 10) / 10 : ""
  ].concat(perProject, [safeCellText_(cleanText_(payload.wrong, 1500)), id]);

  if (rowNumber) sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
  else sheet.appendRow(row);
  SpreadsheetApp.flush();
  return { ok: true, attempt: attempt };
}
