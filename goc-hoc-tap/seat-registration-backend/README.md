# Backend đăng ký chỗ ngồi phòng máy

Trang đăng ký trên GitHub Pages cần Google Apps Script để lưu dữ liệu chung và khóa chống đăng ký trùng.

Một sơ đồ chỗ ngồi được tính riêng cho từng cặp **(phòng máy, nhóm tự chọn)**, nên nhóm TC_TIN_13 và TC_TIN_14 vẫn dùng được cùng một máy ở hai buổi khác nhau.

## Lần đầu cài đặt

1. Tạo một Google Sheet trống, đặt tên `Đăng ký chỗ ngồi phòng máy`.
2. Trong Sheet, mở **Tiện ích mở rộng > Apps Script**.
3. Thay nội dung `Code.gs` bằng nội dung của file `Code.gs` trong thư mục này.
4. Chạy hàm `setup` một lần và cấp quyền cho script.
5. Chọn **Triển khai > Bản triển khai mới > Ứng dụng web**.
6. Chọn **Thực thi với tư cách: Tôi** và **Ai có quyền truy cập: Bất kỳ ai**.
7. Sao chép URL kết thúc bằng `/exec` và thay giá trị `apiUrl` trong `../seat-registration-config.js`.

## Mỗi lần sửa `Code.gs`

**Triển khai > Quản lý bản triển khai > (bút chì) > Phiên bản: Phiên bản mới > Triển khai.**
URL `/exec` giữ nguyên nên không phải sửa lại `seat-registration-config.js`.

## Cấu trúc trang tính

Hàm `setup` tạo trang tính `DangKyChoNgoi` với 10 cột:

| Cột | Nội dung |
|---|---|
| Thời gian | lúc học sinh bấm đăng ký |
| Mã phòng | `PM1`…`PM5`, dùng để đối chiếu dữ liệu |
| Phòng máy | tên đầy đủ cho dễ đọc |
| Nhóm tự chọn | `TC_TIN_13`…`TC_MOS_15` |
| Lớp học | lớp chính khóa của học sinh |
| Họ và tên | |
| Máy | số máy trong phòng |
| Dãy, Vị trí trong dãy | suy ra từ số máy |
| Suất | `1` là người ngồi chính, `2` là người ngồi ghép |

`setup` từ chối chạy nếu trang tính đã có dữ liệu, để không ghi đè lên đăng ký cũ. Muốn đổi cấu trúc cột thì xóa hết các dòng dữ liệu (giữ hàng tiêu đề) rồi chạy lại.

## Quy tắc chỗ ngồi

- Mỗi máy ưu tiên một học sinh.
- Phòng máy 1–4 (`sharedSeats: true`): hai máy đầu mỗi dãy (`pairPositions`) nhận tối đa 2 học sinh ngay từ đầu, vì phòng có máy hỏng nên phải ngồi chung. Các máy còn lại chỉ 1 học sinh.
- Phòng máy 5 / phòng LAB (`sharedSeats: false`): không ghép chung.
- Một học sinh (trùng họ tên và lớp) chỉ đăng ký được một chỗ cho mỗi nhóm tự chọn.

Hệ thống dùng `LockService` để kiểm tra và ghi trong cùng một khóa giao dịch. Nếu hai học sinh chọn cùng lúc, chỉ yêu cầu đến trước được ghi; yêu cầu còn lại nhận thông báo chọn máy khác.

## Giữ đồng bộ với trang web

Danh sách phòng và số máy nằm ở hai nơi và **phải khớp nhau**:

- `SETTINGS.rooms` và `SETTINGS.courses` trong `Code.gs`
- `window.PHONG_MAY` trong `../data/phong-may.js`

Mã phòng (`PM1`…`PM5`) là khóa đối chiếu, đổi ở một bên thì phải đổi ở bên kia.

## Sổ điểm cộng · điểm trừ (cùng file `Code.gs`)

Phần cuối `Code.gs` phục vụ trang `diem-cong.html`, dùng **chung bảng tính và chung bản triển khai** với đăng ký chỗ ngồi (`../diem-cong-config.js` trỏ cùng URL `/exec`). Dữ liệu nằm ở hai trang tính:

- `DiemCongTru`: mỗi dòng một lượt ghi nhận (điểm trừ ghi số âm). Tải về dạng Excel bằng **Tệp > Tải xuống > Microsoft Excel**.
- `LichSu`: mỗi thao tác ghi nhận, xóa, hoàn tác. Từ cột G trở đi là dữ liệu để hoàn tác, **không sửa tay**.

Lần đầu: chạy hàm `setupDiemCong` một lần (tạo tiêu đề, định dạng cột và mã đồng bộ). Không chạy `setup`, vì hàm đó dành cho trang tính đăng ký chỗ ngồi.

Trang không có ô nhập mã: khi cô mở sổ bằng mật khẩu, trang gửi mật khẩu về Apps Script (so với `DC_SETTINGS.passHash`, trùng `DEFAULT_PASS_HASH` trong `diem-cong.html`) và nhận lại mã đồng bộ. Mật khẩu không được lưu. Sai 10 lần trong 15 phút thì tạm khóa đăng nhập. Nghi mã bị lộ thì chạy `resetSyncKey`, rồi trên mỗi máy bấm **Khóa lại** và mở sổ lại bằng mật khẩu.

## Kết quả bài tập cộng điểm KTTX (cùng file `Code.gs`)

Trang `bai-tap/kttx1-cong-diem-tin-hoc-10.html` gửi yêu cầu `kttxSubmit` khi học sinh nộp bài (dùng chung URL `/exec` trong `../diem-cong-config.js`). Mỗi lần nộp ghi một dòng vào trang tính `KTTX1_Tin10` của bảng tính sổ điểm cộng; trang tính tự tạo ở lần nộp đầu tiên, không cần chạy hàm setup nào.

Cột `Cộng vào KTTX1 (× 0,2)` = `Tổng điểm` × 0,2 (hệ số `KTTX_SETTINGS.bonusFactor`), là số điểm cộng vào KTTX lần 1. Trang tính tạo trước khi có cột này sẽ được tự chèn cột và tính lại ở lần nộp kế tiếp.

Cột `Lần nộp` đếm theo họ tên + lớp: nếu một em nộp nhiều lần (ví dụ xóa dữ liệu trình duyệt để làm lại), cô lấy dòng có `Lần nộp = 1`. Cột `Chi tiết trắc nghiệm` ghi dạng `3.B18#05:C✓` = câu 3 của đề là câu số 5 của Bài 18 trong ngân hàng, em chọn C, đúng.

Trang `bai-tap/kttx-danh-sach-tin-hoc-10.html` (Bài 22–23, mã `kttx-ds-tin10`) chỉ có 20 câu trắc nghiệm, thang 10, hệ số × 0,2; kết quả ghi vào trang tính `KTTX_DanhSach_Tin10`. Trang `bai-tap/kttx-ham-tin-hoc-10.html` (Bài 26, mã `kttx-ham-tin10`) cùng cấu trúc, ghi vào trang tính `KTTX_Ham_Tin10`. Sau khi thêm bài mới vào `KTTX_QUIZZES` phải dán lại `Code.gs` và triển khai **phiên bản mới** thì bài mới gửi được điểm.

## Nộp bài thực hành GIMP vào Google Drive (cùng file `Code.gs`)

Phiếu `bai-tap/bai-tap-bai-25…27-tin-hoc-11.html` có phần **Nộp bài cho cô** (`bai-tap/nop-bai.js`), dùng chung URL `/exec` trong `../diem-cong-config.js`. Học sinh không cần tài khoản Google.

Cài đặt lần đầu:

1. Dán lại toàn bộ `Code.gs` vào Apps Script và lưu.
2. Chọn hàm `setupNopBai`, bấm **Chạy** và **cấp quyền Google Drive** khi được hỏi. Nhật ký thực thi in ra đường dẫn thư mục nộp bài.
3. **Triển khai > Quản lý bản triển khai > (bút chì) > Phiên bản mới > Triển khai.**

Tệp lưu ở `Nộp bài GIMP Tin học 11 / Bài 25 / 11A4 / NGUYỄN VĂN A - TH 25.1 - 261229-143005.jpg`, chỉ chủ Drive xem được. Có thể đổi tên hoặc di chuyển thư mục vì script nhớ theo mã thư mục. Mỗi lần nộp ghi một dòng vào trang tính `NopBai_GIMP_Tin11` kèm liên kết tới từng tệp, điểm trắc nghiệm và câu trả lời.

Giới hạn: tệp jpg, png, xcf; tối đa 10 MB mỗi tệp, 3 tệp mỗi bài thực hành, 20 lần nộp mỗi bài. Thêm lớp hoặc bài mới: sửa `NOP_BAI.classes`, `NOP_BAI.lessons` (và `CLASSES` trong `nop-bai.js`) rồi triển khai phiên bản mới.

## Lịch sử thi thử MOS Word (cùng file `Code.gs`)

Trang `bai-tap/thi-thu-mos-word-45-phut.html` (Đề 1 và Đề 2) gửi yêu cầu `mosThiThu`, dùng chung URL `/exec` trong `../diem-cong-config.js`. Mỗi lượt làm bài là một dòng trong trang tính `MOS_ThiThu_Word`, cùng bảng tính với sổ điểm cộng.

Cài đặt lần đầu:

1. Dán lại toàn bộ `Code.gs` vào Apps Script và lưu.
2. Chọn hàm `setupMosThiThu`, bấm **Chạy** và cấp quyền nếu được hỏi. Trang tính `MOS_ThiThu_Word` được tạo.
3. **Triển khai > Quản lý bản triển khai > (bút chì) > Phiên bản mới > Triển khai.**

Cách đọc: `Trạng thái` là `Đang làm` cho tới khi học sinh bấm Kết thúc hoặc hết giờ, nên dòng `Đang làm` cũ là em đã bỏ dở. `Lần làm` đếm theo họ tên, lớp, đề và chế độ. Cột `Project 1…6` là số task đúng trên 5, hoặc `Chưa nộp`. Không sửa cột `Mã lượt`. Tệp Word của học sinh không được gửi lên.

Thêm đề mới: thêm số đề vào `MOS_THI_THU.exams` rồi triển khai phiên bản mới.
