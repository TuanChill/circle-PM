---
title: "PRD — ClassPro (app dạy học): tổng hợp yêu cầu 14–17/12/2026"
date: 2026-12-17
status: draft
owner: Chil
source: "Zalo nhóm 'Làm app dạy học' (15–17/12) + trao đổi trực tiếp (08/12)"
tags: [prd, classpro, teaching-app]
---

# PRD — ClassPro: tổng hợp thay đổi cần làm (14–17/12/2026)

## 1. Bối cảnh

Giáo viên (chị Hà, anh Bình Minh) dùng ClassPro để tạo tài liệu/game, giao cho lớp, học sinh chơi và theo dõi điểm thưởng. Trong tuần 15–17/12 phát sinh một loạt yêu cầu xoay quanh **mô hình 2 loại nội dung**, **gọn UI điểm danh – thưởng điểm**, **upload/xem file**, và **hiển thị mobile**.

Mục tiêu của PRD này: chốt phạm vi, ưu tiên và tiêu chí nghiệm thu trước khi triển khai.

## 2. Nguyên tắc mô hình nội dung (đã thống nhất với anh Bình Minh 15/12)

Có đúng **2 dạng nội dung**, tách bạch theo định dạng file:

| Dạng | Định dạng | Nơi lưu / hiển thị |
|---|---|---|
| Game / Thử thách | file **HTML** | mục Game & Thử thách |
| Tài liệu | **PDF, Word, Excel, MP3, video…** | mục Tài liệu |

Quy trình 5 bước (bước 4–5 chưa làm xong):

1. **Tạo**: 2 sản phẩm cài sẵn trên web — *tạo bài tập nói* và *tạo game từ vựng* — giáo viên tạo file HTML theo ý mình.
2. **Lưu**: file HTML lưu vào các thư mục Game/Thử thách; file văn phòng lưu ở Tài liệu.
3. **Up lên web**: 3 đường — (a) chia sẻ ở Trang chủ, (b) giao ở Bài tập nghe, (c) lưu vào folder liên kết lớp học.
4. **Giao cho lớp** *(chưa xong)*.
5. **Học sinh chơi** *(chưa xong)*.

## 3. Yêu cầu chi tiết

### 3.1 Điểm danh nhanh + thưởng điểm — P0

- Khối **thưởng điểm** đưa ra ngoài, nằm phía trên danh sách — không bắt giáo viên tích từng học sinh rồi mới thêm.
- **Cộng/trừ dứa (điểm thưởng) ngay trên dòng học sinh**.
- Điểm danh mặc định **có mặt**.
- Trạng thái có mặt / vắng chỉ hiển thị **dấu** (✓ / ✗), bỏ chữ để tiết kiệm chỗ.
- Ô "tất cả có mặt" đổi thành hành động **trao huy hiệu lớp** (thay vì điểm danh tất cả).
- Bối cảnh: hiện phải tích chọn từng em mới thêm được điểm, ô "tất cả có mặt" chiếm chỗ vô ích.

**AC**
- Từ danh sách lớp, cộng/trừ dứa cho một học sinh ≤ 2 lần chạm.
- Không có chữ "có mặt/vắng" nào trên hàng học sinh; vẫn phân biệt được bằng dấu + màu.
- Mở màn điểm danh: mọi học sinh đã ở trạng thái có mặt.

### 3.2 Tách Tài liệu và Game/Thử thách — P0

- **Game & Thử thách** gồm 2 phần: trên là **2 ứng dụng cài sẵn** (tạo bài tập nói, tạo game từ vựng), dưới là **các thư mục giáo viên tạo**.
- **Tài liệu** đơn giản: chỉ **tạo folder** và **up file**.
- Folder tài liệu và folder game đều có thể **liên kết tới lớp học**; folder liên kết lớp thì học sinh của lớp đó thấy/ chơi được.
- **"Của tôi"** gồm 3 mục: **Người thân**, **Thư viện của tôi**, **Game/Thử thách**.
- Nội dung cá nhân **chỉ công khai** khi giáo viên chủ động chia sẻ lên Trang chủ, hoặc lưu vào folder liên kết lớp học.

**AC**
- Không còn item HTML trong danh sách Tài liệu, không còn file văn phòng trong Game/Thử thách.
- "Của tôi" hiển thị đúng 3 mục.
- Mặc định nội dung ở trạng thái cá nhân; chỉ hiện công khai sau khi chia sẻ/liên kết lớp.

### 3.3 Điều hướng tab — P1

- **Folder đã thích** chuyển ra tab **Trang chủ**.
- **Xếp hạng điểm học sinh** chuyển sang tab **Giáo viên**.

**AC**: không còn 2 khối này ở vị trí cũ; giáo viên tìm thấy trong 1 lần bấm từ tab tương ứng.

### 3.4 Giao diện mobile — P1

- Các nút nhỏ lại cho gọn.
- Thêm nút "xếp hạng học sinh" **không được đẩy thời khoá biểu xuống** — ưu tiên hiển thị đầy đủ thời khoá biểu.
- Nhóm nút bấm làm dạng **trượt lên/xuống**: mặc định thu gọn, ấn xuống thì mở.

**AC**: mở trang chủ trên điện thoại vẫn thấy trọn khối thời khoá biểu; thanh nút mở/đóng bằng 1 lần chạm.

### 3.5 Upload và xem file — P0 (xem) / P1 (upload)

- Giáo viên **tải được file MP3** lên (nhiều thầy cô cần beat để dạy tiếng Anh — chị Hà yêu cầu 16/12).
- Bấm vào file **xem trực tiếp trên web**, không bắt tải về máy (PDF/ảnh/MP3/HTML).
- **Tải video lên** — cần chốt giới hạn dung lượng/định dạng.
- Ghi chú của anh Bình Minh: nếu làm giống thao tác Facebook càng tốt vì người dùng đã quen.

**AC**
- Upload .mp3 thành công; phát được trong trình duyệt.
- Click file văn phòng/ảnh/HTML mở trình xem trước, không tải xuống.
- Video: có quy định giới hạn và hiển thị tiến trình upload.

### 3.6 Trang chủ — P1

- Chỉnh **màu sắc trẻ trung, tươi sáng** hơn — hiện bị đơn điệu (chị Hà 17/12, có gửi file tham chiếu HTML).

### 3.7 Lỗi — P0

- **Avatar chưa đồng bộ**: mỗi tab hiển thị một hình khác nhau.
- Câu hỏi của chị Hà: **"làm thế nào để xem được các game mình đã tạo?"** → cần đường vào rõ ràng từ menu/màn tài khoản + hướng dẫn ngắn.

## 4. Ưu tiên

| Nhóm | Ưu tiên | Ghi chú |
|---|---|---|
| 3.1 Điểm danh + thưởng điểm | P0 | đang chặn thao tác hằng ngày |
| 3.2 Tách Tài liệu / Game | P0 | nền của cả workflow 5 bước |
| 3.5 Upload MP3 + xem file trực tiếp | P0 | chị Hà cần để share beat |
| 3.7 Bug avatar, lối vào game | P0 | sửa nhanh |
| 3.3 Điều hướng tab | P1 | gọn thông tin |
| 3.4 Mobile | P1 | ảnh hưởng lớn đến giáo viên dùng điện thoại |
| 3.5 Upload video | P1 | cần chốt giới hạn trước |
| 3.6 Màu Trang chủ | P1 | cần file tham chiếu |
| Giao diện kiểu Facebook | P2 | ý tưởng, cần chốt phạm vi |

## 5. Câu hỏi còn mở

1. Giới hạn dung lượng/định dạng cho upload video và MP3 là bao nhiêu?
2. "Người thân" trong mục "Của tôi" là tính năng gì — có cần trong đợt này?
3. Bước 4–5 (giao lớp, học sinh chơi) chốt luồng dữ liệu thế nào trước khi làm?
4. Trạng thái "ưa thích" (đã thích) hiện nằm ở đâu trước khi chuyển ra Trang chủ?

## 6. Đã ghi nhận trước đó (08/12) — issue #2–#15 trong circle-PM

- Bỏ sao → hiện tổng lượt thích + bình luận
- "Xếp hạng giáo viên" → "Danh sách giáo viên"
- Nút Back quay lại trang trước đó
- Tài liệu chỉ chứa document; tách game ra
- Đổi toàn bộ icon sao → icon dứa
- Sửa tên huy hiệu trong bộ mẫu
- Hiện dứa + huy hiệu ở danh sách học sinh của lớp
- Giáo viên publish tài liệu → học sinh thấy ngay
- Chi tiết học sinh: thêm tab Game/Tài liệu; "Kết quả" → "Học phí"
- Giữ tài liệu gán lớp
- Bài tập mặc định thu gọn + màu phân biệt
- Sort/filter bài tập của học sinh
- Tích hợp Maker vào Game & Thử thách
- Phiếu học tập hiện ngày tạo

> Các issue này đã có đủ mô tả + tiêu chí nghiệm thu trong tracker; PRD này không lặp lại chi tiết.
