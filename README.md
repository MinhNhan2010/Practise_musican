# Guitar Coach (`Practise_musican`)

Ứng dụng web tự học đệm guitar acoustic bằng tiếng Việt: phân tích bài hát (tông, BPM, capo, điệu nên đệm, hợp âm theo phách), trình phát **Cả bài / Chỉ giọng hát** đồng bộ lưới hợp âm, lặp đoạn A–B, sơ đồ thế tay guitar SVG, luyện tập **11 mẫu điệu** và chấm điểm đệm đàn qua microphone.

Xem tài liệu phân tích chi tiết hệ thống và thuật toán xử lý tín hiệu âm thanh tại [docs/PHAN_TICH_HE_THONG.md](docs/PHAN_TICH_HE_THONG.md).

## Tính năng chính

- **Chọn & Phân tích bài hát (`/bai-hat#<id>`)**:
  - Hỗ trợ bài mẫu tham chiếu **`(Paddy Sun) Sunflower - Original Music`** (`/bai-hat#uzOE3c12w0U`) cùng nhiều bài nhạc Việt/acoustic quen thuộc.
  - Dán link YouTube hoặc gõ `"Tên bài + ca sĩ"` để phân tích nhanh.
  - Tải file nhạc trực tiếp (`.mp3`, `.wav`, `.m4a`, `.ogg`) để phân tích DSP thật ngay trên trình duyệt (BPM autocorrelation, Krumhansl-Schmuckler Key, Chroma 12 bậc, gợi ý Capo, xếp hạng điệu đệm và 4 bài tập từ dễ đến khó).
  - Tìm kiếm tức thì và sắp xếp danh mục theo **Mới nhất**, **Tên**, **Tông**, **Điệu**.
- **Hiểu bài & Lưới hợp âm theo phách**:
  - Xếp hạng Top 3 **Điệu nên đệm** có phần trăm phù hợp và nút nhảy thẳng sang `/luyen-tap`.
  - Danh sách **Hợp âm trong bài** kèm bậc la mã (viền nét đứt cho hợp âm ngoài tông). Nhấp vào hợp âm mở **Sơ đồ thế tay Guitar SVG** với 2–3 thế bấm (`◁ Thế tay 1/3 ▷`).
  - Trình phát `<audio>` tổng hợp âm thanh guitar acoustic đồng bộ thời gian thực, hỗ trợ chuyển **Cả bài / Chỉ giọng hát**, **Đơn giản / Đầy đủ** (mở rộng hợp âm 7 và slash chord), **Tốc độ `50%–125%`**, **Báo ô sai**, và **Tập từng đoạn (A–B loop)** bằng menu chọn hoặc kéo chuột trực tiếp trên lưới ô nhịp.
  - Hỗ trợ tạo **`+ Bản mới`** chỉnh sửa hợp âm trực tiếp trên từng phách và lưu bản riêng theo tài khoản.
- **Luyện tập 11 mẫu điệu (`/luyen-tap`)**:
  - *Ballad cơ bản*, *Ballad biến tấu 1/2/4/5 (2 ô)*, *Ballad tỉa*, *Slow rock 6/8 (rải)*, *Bossa nova*, *Valse 3/4*, *Blues cơ bản*, *Palm mute cơ bản*.
  - Biểu đồ quạt dây `↓ / ↑` trực quan, nghe thử metronome (`click` / `hi-hat`), nghe mẫu máy đánh 8 ô, chuyển tông (`−` / `+` nửa cung), vòng hợp âm mẫu hoặc tự nhập.
  - **Hiệu chỉnh độ trễ loa–mic (8 tiếng click)**.
  - **Chấm điểm đệm đàn qua Microphone** (đếm 4 tiếng chuẩn bị, đo lệch nhịp `ms`, kiểm tra độ khớp hợp âm từng ô nhịp), kèm chế độ mô phỏng để kiểm thử không cần mic vật lý.
- **Tiến trình luyện tập (`/tien-trinh`) & Đăng nhập (`/dang-nhap`)**:
  - Đăng nhập bằng tài khoản Google để lưu bài hát mới phân tích, bản sửa hợp âm, báo cáo ô sai và lịch sử luyện tập/kiểm tra đệm.

## Chạy cục bộ

```bash
# Cài đặt phụ thuộc
npm install   # hoặc: bun install

# Xây dựng giao diện và chạy máy chủ
npm run build
npm start
```

Mở trình duyệt tại `http://localhost:8080/bai-hat#uzOE3c12w0U`.

## Lệnh hữu ích

- `npm run dev`: chạy môi trường phát triển frontend.
- `npm run build`: kiểm tra TypeScript và đóng gói giao diện vào `dist/`.
- `npm start`: chạy máy chủ Express phục vụ API và giao diện tại cổng `PORT` (mặc định `8080`).
- `npm run lint:rules`: kiểm tra cú pháp và quy tắc bảo mật trong `firestore.rules`.

## Cập nhật: Âm thanh bản gốc (YouTube Sync) & Trình phát Tab đa nhạc cụ (`tabs.vn`)

- **Nghe đúng bản nhạc gốc (`Bản gốc (YouTube)`)**: phát trực tiếp bản ghi chính thức từ YouTube (gồm `(Paddy Sun) Sunflower - Original Music` — `uzOE3c12w0U`), đồng bộ con trỏ chạy trên Tab và hỗ trợ chỉnh **`Đồng bộ ô 1 (Offset)`** (`−0.2s / +0.2s`).
- **Tab tương tác SVG đa nhạc cụ**: `Guitar (steel)` · `Guitar (nylon)` · `Ukulele (tenor) 4 dây` với vạch lặp, luyến `h/p`, trượt `/`, bồi âm `<12>`, khung lặp xanh `< ... >`, con trỏ chạy mượt, tự cuộn, bấm nốt để nghe thử & tua nhanh.
- **Bộ tổng hợp dây đàn 44.1 kHz nâng cấp**: thay thế hoàn toàn sóng sine cũ bằng Extended Karplus-Strong có cộng hưởng thùng đàn riêng cho từng nhạc cụ, chạy thời gian thực qua `TabPlaybackScheduler`.
- **Thanh tốc độ nhanh `30%–130%`** (bước 10%), **Đếm vào nhịp**, **Gõ nhịp kèm**, **Cần đàn trực quan 15 ngăn**, **Bản hợp âm & Đổi tông (`♭ / ♯`)**, **Máy chỉnh dây đàn (440 Hz + Micro dò cents)** và **★ Yêu thích**.
