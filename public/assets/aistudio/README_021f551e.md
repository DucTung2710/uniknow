# DeepTrack · Không gian tự học (Cloned Web & Extension)

Toàn bộ mã nguồn phía client (Frontend SPA), tài nguyên tĩnh (Fonts, Images, Videos, CSS, JS Modules) và Chrome Extension đã được tải về đầy đủ tại thư mục này.

---

## 📁 Cấu trúc thư mục

- **Trang chính & SPA Application**:
  - `index.html`: Entry point của ứng dụng SPA (`#overview`, v.v.).
  - `app.js`: Module điều phối chính của toàn bộ giao diện và luồng ứng dụng.
  - Các module JS tính năng:
    - `community.js`: Không gian cộng đồng, bảng xếp hạng kiến (Ant ranks).
    - `classroom-ui.js`, `teacher-dashboard.js`: Giao diện lớp học & bảng điều khiển giáo viên.
    - `native-quiz.js`, `quiz-question.js`, `retry-round.js`: Hệ thống làm bài trắc nghiệm & ôn tập.
    - `document-quiz-ui.js`: Trắc nghiệm theo tài liệu.
    - `study-ai.js`: Đề xuất lộ trình và gợi ý học tập AI.
    - `kien-rig.js`, `kien-motion.js`: Animation & mascot Kiến đồng hành.
    - `practice-clock.js`: Đồng hồ tính giờ làm bài.
    - `symbol-input.js`, `math-notation.js`, `vendor/katex.mjs`: Soạn thảo và hiển thị công thức toán học (KaTeX).
    - `i18n.js`: Hệ thống đa ngôn ngữ (Tiếng Việt / English).
    - `features.js`, `lesson-files.js`, `work-review.js`, `support.js`, `bug-reports.js`, `admin-ui.js`, v.v.

- **Các trang tài liệu & giới thiệu**:
  - `about.html` (`/about`): Giới thiệu "DeepTrack · Học cùng Kiến".
  - `gioi-thieu.html` (`/gioi-thieu`): Trang giới thiệu.
  - `huong-dan-extension.html` (`/huong-dan-extension`): Hướng dẫn cài đặt & sử dụng Chrome Extension.
  - `privacy.html` (`/privacy`): Chính sách quyền riêng tư.
  - `terms.html` (`/terms`): Điều khoản sử dụng.

- **Styles & Giao diện**:
  - `fonts.css`, `design-tokens.css`, `styles.css`, `theme.css`, `landing.css`, `community-reference.css`, `learning-ui.css`, `kien-ui.css`, `ui-refresh.css`, v.v.

- **Tài nguyên**:
  - `fonts/`: Toàn bộ 17 file font Inter / Brand web fonts định dạng WOFF2 (`ui-0.woff2` đến `ui-16.woff2`).
  - `video/`: Video hướng dẫn `kien-huong-dan.mp4`.
  - `screens/`, `huong-dan/`, `mascots/`: Toàn bộ ảnh chụp màn hình, tài liệu hướng dẫn và mascot.
  - `favicon.ico`, `favicon.png`, `icon.svg`, `apple-touch-icon.png`.

- **Chrome Extension**:
  - `extension.zip`: File zip tiện ích gốc.
  - `extension/`: Mã nguồn đã giải nén của Chrome Extension (`manifest.json`, `popup.html`, `popup.js`, `popup.css`, `extractor.js`, fonts, icons).

---

## 🚀 Cách chạy thử cục bộ (Local Server)

Vì ứng dụng sử dụng ES Modules (`<script type="module" src="/app.js">`) và đường dẫn gốc `/`, cần chạy qua một HTTP server cục bộ:

### Cách 1: Sử dụng Python
```bash
python -m http.server 3000
```
Sau đó mở trình duyệt tại: [http://localhost:3000](http://localhost:3000) hoặc [http://localhost:3000/#overview](http://localhost:3000/#overview)

### Cách 2: Sử dụng Node.js (npx)
```bash
npx serve -p 3000 .
```

---

> [!NOTE]
> Mã nguồn backend và API (`/api/`, `/auth/`) nằm trên máy chủ server của DeepTrack và trả về dữ liệu động theo phiên xác thực của người dùng. Bản sao chép này bao gồm toàn bộ 100% mã nguồn frontend, logic giao diện, styling, assets và Chrome Extension.

