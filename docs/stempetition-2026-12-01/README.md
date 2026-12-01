# UniKnow — kiểm chứng STEMPETITION, 2026-12-01

## Phạm vi

Giữ nguyên và tích hợp 26 file sửa có sẵn từ HEAD 23b632d. Bổ sung 25 câu mẫu: đủ 7 môn ngoài Toán cho lớp 10–12, gồm 12 câu KHTN/Tin tham số hóa, 9 câu kỹ năng Văn/Anh/Sử, 3 bài Python với test case, và 1 câu Toán tham số hóa phục vụ demo. Đây là học liệu minh họa, chưa thay thế ngân hàng chương trình đầy đủ hoặc thẩm định chuyên môn của giáo viên.

Khách có thể xem chuyên đề, kho đề và bảng xếp hạng minh họa; không cấp tài khoản hoặc quyền ghi. Dashboard dùng nhiệm vụ ban đầu và trạng thái chưa có dữ liệu cho heatmap/chẩn đoán, không tạo thành tích giả. Đấu Bot không ghi ELO; phòng PIN chờ cả hai hoàn tất hoặc hết hạn. URL sai hiển thị 404.

## Kiểm tra

- TypeScript lint và toàn bộ các lệnh kiểm tra theo yêu cầu.
- 111 test chính (gồm 5 test hồi quy mới), security 8, PWA 3, server 36, chat riêng 12.
- Edge headless: 60 ảnh, Light/Dark thực sự được xác nhận từ DOM, viewport 390/1100/1440; Landing, học liệu, kho đề, bảng xếp hạng, 404, Dashboard, phòng thi, chat, giáo viên và quản trị. Không phát hiện pageerror hoặc tràn ngang. Đây là kiểm tra màn hình chính; chưa phải mọi trạng thái/tương tác trong tất cả phân hệ.
- Báo cáo chi tiết: browser-report.json. Toàn bộ ảnh gốc tại C:/Users/baonam/AppData/Local/Temp/uniknow-browser-IfZ6WV; ảnh tổng hợp đi kèm.
- Python trên Edge: hàm cộng đúng đạt 3/3; hàm trừ sai đạt 1/3. CPython CDN không khả dụng trong môi trường kiểm tra nên kết quả dùng Worker dự phòng (tập con Python THPT), hiển thị rõ trên UI. Chưa xác minh CPython WASM trong mạng có CDN truy cập được.
- Gemini live chưa được kiểm chứng bằng API key thực. Khi AI không sẵn sàng, yêu cầu sinh mới không biến thành câu hỏi giả; bản trích xuất fallback cần giáo viên duyệt.
- Build loại mp4/zip/script cũ khỏi dist/assets/aistudio, vẫn giữ nguồn public và các JSON/PDF/ảnh cần thiết. Giảm khoảng 30.7 MB tài nguyên không dùng; dist đo được khoảng 159 MiB. Không xóa tài nguyên nguồn.

## Trước khi deploy production

Phải cấu hình secret phía server: SYSTEM_PEPPER, VAULT_ENC_SECRET, VAULT_MAC_SECRET, SESSION_JWT_SECRET, EXAM_SEAL_SECRET. Production thiếu secret sẽ từ chối chạy thao tác thay vì dùng fallback dev. Không đưa secret vào biến VITE_. Không đổi pepper của dữ liệu đang tồn tại nếu chưa có kế hoạch di chuyển mật khẩu.

Tài khoản seed mới dùng mật khẩu riêng từ SEED_PASSWORD_U_ADMIN_ROOT, SEED_PASSWORD_U_TEACHER_DEMO, SEED_PASSWORD_U_STUDENT_DEMO; nếu không có sẽ sinh mật khẩu ngẫu nhiên. Mật khẩu tài khoản đã lưu không bị thay. Các fixture mật khẩu dev/test chỉ nằm ở module server. Client không nhúng mật khẩu đăng nhập mẫu; nút tự điền demo cũ đã bị loại bỏ.

RATE_LIMIT_AUTH_MAX mặc định 10 yêu cầu/IP/10 phút cho các endpoint xác thực được bảo vệ. Có thể tăng có chủ đích khi demo dùng chung NAT; không tắt xác thực hoặc phân quyền.

Không commit .env, data/, task_plan.md, findings.md, progress.md hoặc telegram-web/.

## VPS

Đã thử SSH root@161.248.4.242 bằng BatchMode: kết nối timeout. Chưa có thay đổi trên VPS. Khi SSH khả dụng và môi trường production đáp ứng điều kiện trên, dùng đúng lệnh:

cd /var/www/uniknow && git pull origin main && npm install && npm run build && pm2 restart uniknow

Không dùng Docker hoặc pm2 restart all; không tác động ứng dụng meilys.
