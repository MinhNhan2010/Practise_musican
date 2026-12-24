# Phân Tích Hệ Thống & Thiết Kế Kiến Trúc — Guitar Coach (`Practise_musican`)

Tài liệu phân tích chi tiết ứng dụng tham chiếu **Guitar Coach** (`/bai-hat#uzOE3c12w0U`) và thiết kế kiến trúc xây dựng lại đầy đủ cho kho mã nguồn **Practise_musican**.

---

## 1. Tổng Quan Sản Phẩm & Mục Tiêu

**Guitar Coach** là nền tảng tự học đệm hát guitar acoustic bằng tiếng Việt, hướng tới người mới và người chơi bán chuyên muốn tự chuyển thể một bài hát bất kỳ sang vòng hợp âm, điệu đệm phù hợp và luyện tập theo nhịp có phản hồi chấm điểm thời gian thực.

### Luồng người dùng 3 bước
1. **Chọn bài (`/bai-hat#<id>`)**: Dán liên kết YouTube, nhập tên bài hát + ca sĩ, tải tệp âm thanh (`.mp3`, `.wav`, `.m4a`, `.ogg`) hoặc chọn từ kho bài đã phân tích (tìm kiếm tức thì, sắp xếp theo *Mới nhất*, *Tên*, *Tông*, *Điệu*).
2. **Hiểu bài (`/bai-hat#<id>`)**:
   - Thông tin nhạc lý tổng quan: **Tông (`Am`)**, **BPM (`~123.5 BPM`)**, **Số phách/ô (`4 phách/ô`)**, **Tổng số ô (`112 ô`)**, **Gợi ý Capo (`Không cần capo`)**, liên kết nghe gốc trên YouTube.
   - **Điệu nên đệm**: Xếp hạng Top 3 điệu phù hợp kèm tỷ lệ phần trăm và giải thích ngắn gọn (vd: *Palm mute 41%*, *Ballad 29%*, *Bossa nova 22%*), nút chuyển nhanh sang `/luyen-tap` giữ nguyên vòng hợp âm và tông.
   - **Hợp âm trong bài**: Hiển thị tỷ lệ xuất hiện và bậc la mã theo tông (`i`, `VII`, `VI`, `V`, `III`), viền đứt cho hợp âm mượn ngoài tông. Nhấp vào hợp âm mở **Sơ đồ thế tay Guitar SVG** có phân trang (`◁ Thế tay 1/3 ▷`), ký hiệu dây câm (`×`), dây buông (`○`), số ngăn và số ngón bấm.
   - **Thanh điều khiển & trình phát gắn cố định**:
     - `<audio controls>` phát **Cả bài** hoặc **Chỉ giọng hát**.
     - Chuyển mức chi tiết hợp âm **Đơn giản** (3 nốt cơ bản) ↔ **Đầy đủ** (hợp âm màu 7, sus, slash `Am/E`).
     - Điều chỉnh tốc độ phát (`50%` → `125%`).
     - **Báo ô sai**: chạm trực tiếp vào ô nhịp nghi ngờ sai để gửi báo cáo.
     - **Tập từng đoạn (A–B loop)**: chọn `Cả bài`, `Vòng chính`, chọn độ dài đoạn (`2 / 4 / 8 ô / đoạn`), chuyển `‹ Đoạn trước` / `Đoạn sau ›`, hoặc kéo chuột quét trực tiếp nhiều ô trên lưới.
   - **Lưới hợp âm theo phách (`HỢP ÂM THEO PHÁCH`)**: 4 ô/dòng × 4 phách/ô, tô vàng phách đang phát, bấm vào ô để tua ngay đến vị trí tương ứng. Hỗ trợ chuyển đổi `Máy nghe` ↔ `Bản mới` để người dùng chỉnh sửa hợp âm và lưu bản riêng.
   - **Bài tập từ dễ đến khó**: 4 bài tập tăng dần từ chậm (60 BPM đổi tay trái) → luyện 2 hợp âm → cả vòng chậm (92 BPM) → tốc độ gốc (124 BPM).
3. **Luyện tập & Chấm điểm (`/luyen-tap`, `/bai-hat#kiem-tra`, `/tien-trinh`)**:
   - Thư viện **11 mẫu điệu chuẩn**: *Ballad cơ bản*, *Ballad biến tấu 1/2/4/5 (2 ô)*, *Ballad tỉa*, *Slow rock 6/8 (rải)*, *Bossa nova*, *Valse 3/4*, *Blues cơ bản*, *Palm mute cơ bản*.
   - Biểu đồ mũi tên quạt dây trực quan (`↓ quạt xuống`, `↑ quạt lên`, nốt bass/tỉa), phát mẫu máy đánh 8 ô kèm metronome (`click` / `hi-hat`).
   - Vòng hợp âm mẫu (`V1`, `V2`, `V3 blues`, `Canon`, `Tự nhập…`, `Không kiểm tra hợp âm`) kèm chuyển tông (`−` / `+` nửa cung).
   - **Hiệu chỉnh độ trễ loa–mic (8-click Latency Calibration)**.
   - **Ghi âm & Chấm điểm thời gian thực qua Microphone** (đếm 4 tiếng vào nhịp, đo độ lệch phách `ms`, kiểm tra độ khớp hợp âm theo ô nhịp) và lưu kết quả vào `/tien-trinh`.

---

## 2. Phân Tích Các Trang & Ranh Giới Xác Thực

| Đường dẫn | Mục đích | Chế độ khách (chưa đăng nhập) | Khi đăng nhập Google |
| :--- | :--- | :--- | :--- |
| `/` → `/trang-chu` | Trang giới thiệu & điều hướng 3 bước | Đầy đủ | Đầy đủ |
| `/bai-hat#<id>` | Phân tích bài hát, lưới hợp âm, trình phát & kiểm tra đệm | Xem kho bài, nghe full/vocal, lặp đoạn, xem thế tay SVG, phân tích thử file nhạc | Lưu bài hát mới phân tích, lưu `Bản mới` hợp âm, gửi `Báo ô sai`, lưu kết quả kiểm tra đệm |
| `/luyen-tap` | Luyện 11 mẫu điệu, nghe mẫu, hiệu chỉnh độ trễ, chấm điểm mic | Đầy đủ chế độ tập & chấm điểm tức thì | Lưu lịch sử buổi tập vào tiến trình |
| `/tien-trinh` | Thống kê số buổi, điểm nhịp/hợp âm trung bình, biểu đồ tuần | Hiển thị nút chuyển sang đăng nhập | Truy xuất toàn bộ lịch sử, bản sửa và báo cáo |
| `/dang-nhap` | Đăng nhập tài khoản Google & liên kết dùng thử | Có liên kết *Dùng thử không cần tài khoản →* | Hiển thị trạng thái phiên hiện tại |

---

## 3. Phân Tích Thuật Toán Xử Lý Tín Hiệu Âm Thanh (DSP) & Nhạc Lý

### 3.1. Phân tích tệp âm thanh trực tiếp trên trình duyệt (`src/lib/audioAnalyzer.ts`)
- **Giải mã âm thanh**: `AudioContext.decodeAudioData` → tín hiệu mono (downmix L+R) kèm lưu tín hiệu stereo để tách dải giọng hát.
- **Nhận diện Tempo (BPM)**: Tính năng lượng sai phân khung thời gian (spectral flux / onset envelope) rồi chạy **Autocorrelation** trong miền `60–200 BPM` để tìm chu kỳ phách trội, quy chuẩn nhịp 4/4 và phân đoạn ô nhịp.
- **Trích xuất Chroma 12 bậc**: Biến đổi phổ rời rạc (DFT tại các dải tần nốt nhạc `C2–B5`) tổng hợp thành vector năng lượng 12 lớp cao độ cho từng phách.
- **Khớp mẫu hợp âm (`Đơn giản` vs `Đầy đủ`)**: So sánh tương quan cosine với template hợp âm trưởng/thứ cơ bản (phiên bản *Đơn giản*) và mở rộng sang `7`, `m7`, `maj7`, `sus2`, `sus4`, `dim` và bass đảo `slash` (phiên bản *Đầy đủ*), áp dụng lọc mượt theo ô nhịp để giảm nhiễu nhảy hợp âm.
- **Ước lượng Tông (Key Estimation)**: Áp dụng hồ sơ **Krumhansl-Schmuckler** đối chiếu phân phối chroma toàn bài với 24 tông trưởng/thứ, đồng thời đánh dấu hợp âm ngoài tông (viền nét đứt).
- **Gợi ý Capo tối ưu**: Chấm điểm tổ hợp `capo ∈ [0..7]` dựa trên tỷ lệ hợp âm mở dễ bấm (`C, G, Am, Em, F, Dm, D, A, E`) để trả về `"Không cần capo"` hoặc `"Kẹp capo ngăn N"`.
- **Gợi ý Điệu đệm (`Điệu nên đệm`)**: Phân loại dựa trên BPM, số phách/ô và mật độ biến thiên năng lượng (onset density) theo phách chẵn/lẻ.

### 3.2. Tổng hợp âm thanh Acoustic & Tách giọng hát (`src/lib/audioSynth.ts`)
- **Karplus-Strong Plucked String Synthesis**: Sinh sóng WAV stereo PCM cho từng hợp âm đệm trong lưới phách để mọi bài hát trong danh mục đều có âm thanh **Cả bài** đồng bộ tuyệt đối với thanh thời gian `<audio controls>` và tốc độ phát (`playbackRate`).
- **Vocal / Melody Guide Stem**: Tách kênh giai điệu dẫn (đối với bài trong danh mục) hoặc lọc dải tần giữa **Mid-channel Bandpass (`300–3400 Hz`)** bằng phép trừ/cộng pha L/R (đối với file nhạc người dùng tải lên) để phát ở chế độ **Chỉ giọng hát**.

### 3.3. Hiệu chỉnh độ trễ & Chấm điểm Microphone (`src/lib/micGrader.ts`)
- **Hiệu chỉnh độ trễ 8-click**: Phát 8 tiếng click chuẩn qua loa, ghi âm lại phản xạ từ microphone để tính khoảng trễ khứ hồi trung vị (`ms`), giúp loại bỏ sai số phần cứng.
- **Chấm điểm nhịp & hợp âm**:
  - Đếm 4 tiếng chuẩn bị (`Count-in`).
  - Phát hiện thời điểm gảy đàn (onset detection) so với lưới phách chuẩn sau khi trừ độ trễ, tính **Điểm nhịp (0–100)** và **Độ lệch trung bình (`ms`)**.
  - Trích xuất chroma từng ô nhịp từ `AnalyserNode` đối chiếu hợp âm mục tiêu để tính **Điểm hợp âm (0–100)**.
  - Cung cấp tùy chọn **Mô phỏng bản thu mẫu** phục vụ kiểm thử trong môi trường không có microphone vật lý.

---

## 4. Thiết Kế Dữ Liệu & Kiến Trúc Bảo Mật

### 4.1. Cấu trúc Collections (Firestore)
- `songs/{songId}`: Dữ liệu phân tích bài hát (tên, nghệ sĩ, nguồn, YouTube ID, tông, BPM, capo, vòng chính, top 3 điệu, thống kê hợp âm, lưới phách *Đơn giản* / *Đầy đủ*, 4 bài tập gợi ý, `isPublic`, `ownerId`, `createdAt`).
- `chordVersions/{versionId}`: Các bản chỉnh sửa lưới hợp âm do người dùng tự lưu (`songId`, `versionName`, `beatsSimpleJson`, `beatsFullJson`, `ownerId`, `createdAt`, `updatedAt`).
- `practiceSessions/{sessionId}`: Kết quả các buổi luyện điệu và kiểm tra đệm bài (`mode`, `songId`, `styleId`, `bpm`, `bars`, `chordProgression`, `rhythmScore`, `chordScore`, `overallScore`, `avgOffsetMs`, `feedback`, `ownerId`, `createdAt`).
- `barReports/{reportId}`: Báo cáo ô nhịp hợp âm sai (`songId`, `barNumbers`, `note`, `ownerId`, `createdAt`).

### 4.2. Thiết kế giao diện
- Tông màu nền kem ấm (`#EFECE6`), thẻ trắng ngà (`#FFFFFF` / `#FAF8F5`), thanh điều hướng dạng viên thuốc tối màu (`#1C1C1A`) kèm biểu tượng 3 lá màu xanh teal (`#0B84A5`), nhấn vàng hổ phách (`#F59E0B`) cho mục đang chọn và ô nhịp hiện tại.
- Font hệ thống kết hợp serif thanh lịch cho tiêu đề lớn và sans-serif rõ ràng cho chỉ số/phách, đáp ứng tốt cả màn hình desktop lẫn mobile (`375px`).

---

## 5. Cấu Trúc Thư Mục Ứng Dụng

```text
Practise_musican/
├── docs/PHAN_TICH_HE_THONG.md    # Tài liệu phân tích chi tiết
├── server/seedSongs.js           # Danh mục bài hát mẫu (gồm #uzOE3c12w0U)
├── server.js                     # Express API, static server, seed dữ liệu & xác thực token
├── firebase-blueprint.json       # Lược đồ dữ liệu chuẩn
├── firestore.rules               # Quy tắc bảo mật truy cập dữ liệu
├── src/
│   ├── lib/
│   │   ├── firebase.ts           # Khởi tạo Auth/Firestore & xử lý lỗi có cấu trúc
│   │   ├── types.ts              # Định nghĩa kiểu dữ liệu TypeScript
│   │   ├── musicTheory.ts        # Chuyển tông, bậc hợp âm, gợi ý capo
│   │   ├── chordDiagrams.ts      # Cơ sở dữ liệu thế tay guitar (2-3 thế/hợp âm)
│   │   ├── strummingPatterns.ts  # 11 mẫu điệu đệm chuẩn
│   │   ├── audioSynth.ts         # Tổng hợp Karplus-Strong WAV & tách melody/vocal
│   │   ├── audioAnalyzer.ts      # DSP phân tích BPM, Key, Chroma, Capo từ file âm thanh
│   │   └── micGrader.ts          # Hiệu chỉnh độ trễ 8-click & chấm điểm qua Microphone
│   ├── context/AuthContext.tsx   # Trạng thái đăng nhập Google & listener theo phiên
│   ├── components/
│   │   ├── Navbar.tsx            # Thanh điều hướng pill tối màu + biểu tượng 3 lá
│   │   ├── ChordDiagramPopover.tsx # Sơ đồ thế tay SVG phân trang
│   │   ├── StrummingDiagram.tsx  # Biểu đồ mũi tên quạt dây trực quan
│   │   ├── AudioPlayerBar.tsx    # Thanh công cụ nghe, stem, tốc độ, báo sai, lặp A-B
│   │   └── ChordBeatGrid.tsx     # Lưới hợp âm 4 ô/dòng × 4 phách/ô, kéo chọn lặp & sửa ô
│   └── pages/
│       ├── HomePage.tsx          # /trang-chu
│       ├── SongPage.tsx          # /bai-hat#<id>
│       ├── PracticePage.tsx      # /luyen-tap
│       ├── ProgressPage.tsx      # /tien-trinh
│       └── LoginPage.tsx         # /dang-nhap
└── package.json
```

---

## 6. Phân Tích Tính Năng Tích Hợp Từ `tabs.vn` & `Songsterr` (Âm Thanh Gốc + Tab Đa Nhạc Cụ)

### 6.1. Nguyên nhân âm thanh cũ chưa giống bản gốc
Trước đây trang `/bai-hat#uzOE3c12w0U` phát âm thanh tổng hợp 22 kHz kèm nốt dẫn sóng sine (`addVocalTone`) và quạt hợp âm chung chung thay vì **bản thu âm gốc** của nghệ sĩ hoặc **tab fingerstyle từng nốt**.

### 6.2. Các chức năng phân tích được từ `tabs.vn` (`sunflower-tab-sBKAAOt1/2/3`, `sunflower-chord-sKSJFE`)
- **Trình phát SVG Tablature tương tác (`#boxTabs`)**:
  - Vẽ dòng kẻ 6 dây (`e B G D A E` cho *Guitar sắt / nilon*) hoặc 4 dây (`A E C G` cho *Ukulele tenor*).
  - Ký hiệu nốt, số ô nhịp, vạch lặp (`|:` / `:|`), cung nối (`tie` / `hammer-on` / `pull-off`), luyến trượt (`slide /`) và bồi âm tự nhiên (`<12>`).
  - Con trỏ chạy (`#Cursor`) đồng bộ nhịp, chạm trực tiếp vào từng nốt để nghe thử & tua ngay tới vị trí đó.
- **Chuyển đổi đa nhạc cụ (`#btnTypeDan`)**:
  - `Guitar (steel)` (`sBKAAOt1`), `Guitar (nylon)` (`sBKAAOt2`), `Ukulele (tenor)` (`sBKAAOt3` — tự động chuyển soạn từ 6 dây sang 4 dây).
- **Thanh tốc độ nhanh `30% → 130%` (`#groupSpeed`)**: bước nhảy 10%, đổi tốc độ mượt trực tiếp trong lúc phát.
- **Khung lặp đoạn A–B màu xanh lá (`#group_repeat`)**: dấu `<` bắt đầu và `>` kết thúc, kéo quét chọn trực tiếp trên các ô nhịp.
- **Đếm vào nhịp (`Count in on/off`)**: đếm đủ 1 ô trước khi bắt đầu phát để người tập kịp đặt tay lên đàn.
- **Chế độ Bản hợp âm & Đổi tông (`sunflower-chord-sKSJFE`)**: xem gọn tiến trình hợp âm, đổi tông `♭ / ♯` nửa cung, bật tự cuộn (`Auto-scroll`), nhấn vào hợp âm mở sơ đồ thế tay SVG.
- **Chuẩn dây đàn (`#btnRetune`)**: nâng cấp thành hộp thoại **Âm chuẩn từng dây (440 Hz)** + **Micro dò cao độ tự động** (hiển thị Hz và kim lệch cents `-50..+50`).
- **Yêu thích (`#btnFavorites`)**: lưu bài hát yêu thích (`★ Yêu thích`) theo tài khoản người dùng vào `favoriteSongs`.
- *(Lưu ý kỹ thuật khi khảo sát: `songsterr.com/a/wsa/paddy-sun-sunflower-tab-s81414` chặn truy cập tự động bằng xác minh reCAPTCHA; `tabs.vn` không nhúng âm thanh gốc YouTube nên hệ thống này kết hợp cả **Original Audio Sync từ YouTube** lẫn **Tab đa nhạc cụ 44.1 kHz**.)*

### 6.3. Cách hoạt động trong `Practise_musican`
- **Nguồn âm `Bản gốc (YouTube)` (`src/components/YouTubeSyncPlayer.tsx`)**: nhúng trực tiếp bản thu chính thức trên YouTube (đã xác minh HTTP 200 oEmbed cho toàn bộ 12 bài hát mẫu, gồm `uzOE3c12w0U` của Paddy Sun), kèm nút **Đồng bộ ô 1 (`−0.2s / +0.2s` / Đặt ô 1 tại vị trí đang phát)** và tự gợi ý chuyển sang `Tiếng đàn Tab` nếu video không cho phép nhúng.
- **Nguồn âm `Tiếng đàn Tab` (`src/lib/audioSynth.ts` + `src/lib/tabData.ts`)**: bộ tổng hợp **44.1 kHz Extended Karplus-Strong** có cộng hưởng thùng đàn riêng cho *Guitar sắt*, *Guitar nilon* và *Ukulele 4 dây*, tái hiện bồi âm 12th-fret tự nhiên, chạy theo bộ lập lịch thời gian thực `TabPlaybackScheduler` (đổi tốc độ `30%–130%` tức thì mà không phải tạo lại file WAV).
- **Cần đàn trực quan (`src/components/LiveFretboard.tsx`)**: hiển thị 15 ngăn đàn làm sáng trực tiếp các nốt đang phát theo thời gian thực.
