# Phòng thực hành Python

Mở `/#/phong-lab?lab=python` hoặc chọn **03 · Lập trình Python**.

- 30 bài, chia đều ba cấp: Cơ bản, Trung cấp, Vận dụng; tổng cộng 120 ca kiểm thử.
- Đề, định dạng dữ liệu, ví dụ, code khởi đầu và gợi ý bằng tiếng Việt.
- Chạy thử với stdin tự nhập hoặc chấm tất cả test; chế độ viết tự do dùng `input()` / `print()`.
- Python thật chạy bằng Pyodide 0.27.2 trong Web Worker; tải khi bấm chạy lần đầu. Cần Internet tới `cdn.jsdelivr.net`. Tải thất bại sẽ báo lỗi, không tự chuyển sang một tập con ngôn ngữ khác.
- Giới hạn chạy 2 giây / lượt, tách khỏi thời gian tải tối đa 60 giây. Dừng hoặc timeout hủy worker; lần chạy sau tạo worker mới.
- Tối đa 32.000 ký tự code, 16.000 ký tự stdin và 64.000 ký tự đầu ra. Không gửi code học sinh lên VPS.
- Hỗ trợ 43 thư viện chuẩn (bao gồm `__future__`, `sys` mở rộng với `exit`/`set_int_max_str_digits`, `io.StringIO`/`BytesIO`, `csv`, `graphlib`, `calendar`, `unicodedata`, `hashlib`, `base64`, `secrets`, `time`, ...) và tự động tải theo nhu cầu các thư viện khoa học (`numpy`, `sympy`, `mpmath`, `pandas`, `scipy`, `matplotlib`, `networkx`, `scikit-learn`, `Pillow`) kèm hiển thị biểu đồ `matplotlib` dạng PNG. Không cung cấp `pip`, đọc/ghi tệp hay kết nối mạng cho bài thực hành. Đây là môi trường luyện tập phía trình duyệt, không phải hệ thống chấm thi đối kháng.
- Code và tiến độ lưu ở localStorage theo tài khoản, riêng cho từng bài và vùng tự do. Không đồng bộ giữa thiết bị; tải `.py` để giữ bản sao. Tiến độ chỉ phục vụ tự luyện, không cộng XP hay ELO.
- Nút khôi phục yêu cầu xác nhận. Nút tải `.py` giữ nguyên nội dung code đang viết.

Trong **Mạch số 3D → Code**, khung soạn thảo được mở rộng, cao ít nhất 440 px; mặc định chữ 16 px, chọn 14 / 16 / 18 / 20 px. Số dòng cuộn đồng bộ với code. Khi màn hình hẹp, khung code nằm dưới bàn mạch để giữ chiều rộng đọc.

## Kiểm thử

```bash
npm run test:python-lab
npm run lint
npm run build
```

Kiểm thử Python dùng `python3` trên Linux và `python` trên Windows. Nếu cần chỉ định executable khác, đặt biến `PYTHON_LAB_PYTHON` thành đường dẫn Python 3. Lời giải tham chiếu chỉ nằm trong `server/labs/pythonLabSolutions.ts`, không được import vào giao diện.

Kiểm thử trình duyệt tùy chọn: chạy website cổng 3000 rồi dùng Node hỗ trợ TypeScript type stripping:

```bash
node --experimental-strip-types scripts/qa-python-lab.mjs
```

Script dùng Playwright được cài sẵn; có thể đặt `PYTHON_LAB_PLAYWRIGHT` thành đường dẫn `playwright/index.mjs` và `PYTHON_LAB_BROWSER` thành channel trình duyệt (mặc định `msedge`). `PYTHON_LAB_QA_QUICK=1` chỉ chạy lại bài đầu cùng các tương tác; chế độ đầy đủ chạy cả 30 bài. Ảnh kiểm tra được ghi vào `outputs/python-lab/`.

## Kết quả kiểm tra 2026-12-04

- 28/28 kiểm thử Python, JetBot và mạch số đạt; có kiểm tra toàn bộ 1.500 ví dụ mạch.
- Lint và build thành công; worker có trong `dist/labs/python/`.
- Edge thực thi đúng 30/30 bài, 120/120 test bằng Pyodide.
- Kiểm tra lại lỗi cú pháp, vòng lặp vô hạn, nút Dừng, tải file, khôi phục/hủy, tìm kiếm, lưu nháp khi chuyển phòng và khi tải lại trang ngay sau khi nhập: đạt.
- Màn hình 390 px: vùng Python không tràn ngang (clientWidth = scrollWidth = 372 px).
- Khung code bo mạch ở viewport 1440 px: vùng nhập 453 × 598 px, chữ 16 px và đổi được sang 20 px.
- Không có JavaScript pageerror trong hành trình kiểm tra. API đăng nhập có phản hồi 401 khi dùng phiên khách; không thuộc bộ chạy Python.
