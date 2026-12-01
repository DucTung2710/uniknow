# Security audit và bản vá — 01/12/2026

Phạm vi: ứng dụng LMS chạy từ `server.ts`, Backend `src/server/`, `server/`, Frontend `src/`, cấu hình Docker/Caddy. Bản vá tích hợp phần chỉnh sửa bảo mật đã có trong workspace. Các file ghi chú và thư mục `telegram-web/` chưa được Git quản lý không nằm trong bản phát hành này.

## Phát hiện và cách xử lý

| Mức độ | Phát hiện trong code trước khi hoàn tất bản vá | Bản sửa |
| --- | --- | --- |
| Cao | Mã đề đã phát hành có thể mở được từ lớp khác; mã lớp bật `autoApproveJoinRequests` có thể tự ghi học sinh vào roster. | Kiểm tra quyền của đúng lớp cho cả `resolve-code` và `enter-by-code`; bỏ tự duyệt khi vào thi. Học sinh phải có trong roster của lớp đang mở. |
| Cao | API đồng bộ lớp trả lại toàn bộ lớp, dù giáo viên chỉ được sửa lớp của mình. Giáo viên cũng có thể thay `teacherId` của lớp mình qua sync. | Phản hồi qua projection theo người dùng; cấm chuyển quyền sở hữu qua API giáo viên. Chỉ Admin được phân công lại giáo viên. |
| Cao | Bootstrap có thể chứa câu hỏi riêng của giáo viên khác; dữ liệu phụ của lớp chờ duyệt có thể lọt qua phép spread object. | Giới hạn câu hỏi theo người tạo hoặc bài đã công bố của lớp đã được duyệt. Lớp chưa được duyệt chỉ trả metadata cần cho trạng thái yêu cầu. Chặn gắn câu hỏi riêng của người khác vào bài tập. |
| Cao | Đường Caddy `authorize-asset?kind=chat-upload` chỉ kiểm tra đăng nhập. | Đối chiếu attachment, tên tệp, phòng, thành viên/quyền quản lý và trạng thái gỡ tệp/tin nhắn. |
| Cao | Frontend lưu/khôi phục token từ localStorage/sessionStorage; các API auth trả token và WebSocket đưa token vào URL. | Chuyển sang cookie HttpOnly, SameSite=Lax, Path=/, Secure trong production hoặc HTTPS. Frontend xóa token cũ và hydrate bằng `/api/auth/me`. WebSocket dùng cookie. API auth không trả token trong JSON; Backend vẫn nhận Bearer cho client API có quyền. |
| Cao | Có OAuth state ở server nhưng chưa hoàn chỉnh việc gắn state với trình duyệt; thao tác GET rồi DELETE cho mã dùng một lần có thể đua giữa worker. | Cookie state ngẫu nhiên 192 bit, hạn 5 phút; kiểm tra cookie trước khi gọi Google; tiêu thụ state/code nguyên tử bằng Redis Lua hoặc bộ nhớ. Mã exchange hạn 60 giây và gắn với cookie phiên nhận callback. |
| Trung bình | Logout chỉ xóa cookie, JWT cũ còn dùng được. | Thu hồi JTI đến khi JWT hết hạn; middleware HTTP, tải tệp và bắt đầu WebSocket kiểm tra kho thu hồi dùng chung. Tài khoản không hoạt động bị từ chối. |
| Trung bình | Học sinh còn lớp được duyệt khác có thể tiếp tục gửi nháp/nộp/xem đáp án cho phiên của lớp đã bị loại khỏi roster. | Kiểm tra lại quyền của lớp gắn với phiên khi lưu nháp, nộp bài và tải PDF đáp án. |
| Trung bình | Rate limiting chưa phủ API chung, OAuth, các alias vào lớp/nộp bài; cấu hình proxy loopback không nhận đúng IP sau Caddy trong Docker. | API chung 180 request/phút/IP. OAuth và đăng ký 10 request/10 phút/IP. Vào lớp/nộp bài 10 request/10 phút/user và 100 request/10 phút/IP khi đã đăng nhập, tránh chặn cả trường dùng chung NAT; các alias dùng chung bộ đếm. Có 429 và Retry-After; kho giới hạn lỗi thì từ chối xử lý. Docker chỉ tin proxy trong mạng riêng và không mở cổng Node ra Internet. |
| Trung bình | Chưa có chính sách CORS/CSRF đầy đủ và validate chung; nhánh fallback MathFormula có thể đưa chuỗi thô vào HTML. | Allowlist origin chính xác, credentials=true, không wildcard; kiểm tra nguồn của mutation dùng cookie, hỗ trợ preflight. Giới hạn kích thước, độ sâu, độ dài và kiểu trường; chặn khóa prototype, loại markup khỏi văn bản thường; escape fallback HTML và tắt trust của KaTeX. Mật khẩu/source code giữ nguyên nội dung. |
| Trung bình | Frontend có thể rơi về đăng nhập/đăng ký cục bộ khi server lỗi. | Chỉ cho phép fallback trong chế độ demo; production yêu cầu phản hồi xác thực của Backend. |

Các API Admin đã có router kiểm tra token và `SUPER_ADMIN`; các API tạo/sửa lớp, bài tập, câu hỏi, chấm bài đã có kiểm tra role/quyền sở hữu ở nhiều vị trí. Bản vá giữ các chốt này và bổ sung việc từ chối giáo viên chưa được duyệt tại middleware role. Thiếu hoặc sai token trả 401; tài khoản sai role, giáo viên chưa duyệt, hoặc truy cập chéo lớp trả 403.

Không tìm thấy truy vấn SQL nối dữ liệu request trực tiếp trong `server/storage/StorageAdapter.ts`: các giá trị dùng placeholders `$1`, `$2`, … và mảng tham số. SQL trong migration là file tĩnh của repository. Không thay đổi truy vấn đã được parameterize.

## File đã thay đổi hoặc thêm

- Middleware/config: `server/security/httpSecurity.ts`, `src/server/sessionHttp.ts`, `server.ts`, `.env.example`, `docker-compose.yml`, `Caddyfile`.
- Auth, RBAC và dữ liệu: `src/server/adminRoutes.ts`, `src/server/classAdmission.ts`, `src/server/serverVault.ts`, `server/storage/redisRuntime.ts`.
- Chat/WebSocket: `server/chat/index.ts`, `server/chat/types.ts`, `server/chat/socket.ts`, `src/features/chat/chatApi.ts`, `src/utils/duelNetworkEngine.ts`.
- Frontend: `src/context/AppContext.tsx`, `src/utils/securityCrypto.ts`, `src/components/uiverse/MathFormula.tsx`.
- Kiểm thử: `server/security/securityAudit.test.ts`, `server/test/sessionFixture.ts`, `server/chat/chatIntegration.test.ts`, `server/storage/vpsScaleIntegration.test.ts`, `server/ops/day2Operations.test.ts`, `src/server/adminApi.test.ts`, `src/server/bootstrapSnapshot.test.ts`, `src/server/classAdmission.test.ts`, `src/context/AppContext.test.ts`, `package.json`.
- Báo cáo: `docs/security-audit-2026-12-01.md`.

## Kiểm thử tự động

```sh
npm run lint
npm test
npm run test:server
npm run test:security
npm run test:pwa
npm run build
git diff --check
```

Kết quả: 106 kiểm thử ứng dụng, 36 kiểm thử Backend, 8 nhóm kiểm thử bảo mật và 3 kiểm thử PWA đạt; TypeScript và production build đạt. Bộ bảo mật dùng HTTP thật với vault tạm: thiếu token, sai role, truy cập chéo lớp, trạng thái none/pending, gỡ quyền sau khi mở phiên, CORS, CSRF, cookie flags, logout/replay, malformed input, XSS và ngưỡng rate limit. Bộ Frontend kiểm tra đăng nhập thành công khi JSON không chứa token, xóa token cũ và từ chối fallback khi server lỗi. Bộ chat kiểm tra cả URL tải tệp API và đường forward_auth. Bộ nhiều worker dùng kho giả lập chung cho JTI, xác nhận đăng xuất worker 1 bị từ chối tại worker 2.

Google token exchange/userinfo được giả lập trong test; PostgreSQL/Redis thật và OAuth Google thật cần kiểm tra trên staging. Kiểm tra SQL là rà soát source, không phải thử xâm nhập database production.

## Kiểm thử lại trên staging

1. Đặt `NODE_ENV=production`, cấu hình `CORS_ALLOWED_ORIGINS` bằng danh sách HTTPS chính xác; điền Google client/secret/redirect URI. Chỉ để Node nhận traffic từ reverse proxy đáng tin; Compose hiện không publish cổng Node. Dùng Redis chung cho mọi worker.
2. Đăng nhập bằng tài khoản học sinh, giáo viên, Admin. Trong DevTools xác nhận `uniknow_session` có HttpOnly, Secure, SameSite=Lax, Path=/; không có token trong localStorage/sessionStorage hay JSON auth. Cookie mới chỉ thuộc host đang đăng nhập; cookie `.ap.vn` cũ được hết hạn khi đăng nhập/đăng xuất.
3. Học sinh none/pending gọi API học/thi phải nhận 403 và bootstrap không có bài học/đề. Sau khi được duyệt lớp A, mở/nộp bài A được phép; mã đề/mã lớp B phải nhận 403 kể cả B bật tự duyệt. Loại khỏi A trong khi vẫn là thành viên lớp khác rồi thử lưu nháp/nộp/xem đáp án của phiên A: nhận 403.
4. Giáo viên A chỉ xem/duyệt yêu cầu, sửa lớp, giao bài và chấm bài lớp A. Thay ID lớp B hoặc dùng tài khoản học sinh phải nhận 403. Sync lớp không được trả roster/yêu cầu/bài nộp của B.
5. Đăng nhập Google thật; callback thiếu/sai state phải bị chặn trước khi đổi mã với Google. State/code cũ không dùng lại được. Kiểm tra chat và đấu 1v1 sau reload; URL WebSocket không có token. Đăng xuất rồi gửi lại cookie cũ đến worker khác phải nhận 401.
6. Gửi Origin ngoài allowlist: 403. Gửi preflight từ domain hợp lệ: 204 và đúng origin cụ thể. Mutation mang cookie nhưng không có Origin hay header `X-Requested-With: UniKnow` bị từ chối. Vượt 10 lần vào lớp/nộp bài trong 10 phút của cùng user: 429 kèm Retry-After. Vượt 180 API/phút/IP: 429.
7. Gửi tên/tin nhắn chứa markup và chuỗi XSS, thử JSON sai kiểu hoặc quá dài. Xác nhận văn bản không chạy script; dữ liệu sai nhận 400. Người ngoài phòng không tải được tệp chat qua cả hai đường phục vụ.

Việc cập nhật GitHub không tự triển khai cấu hình/cookie mới lên VPS. Cookie chỉ thuộc host nên người dùng đăng nhập riêng trên từng domain frontend.
