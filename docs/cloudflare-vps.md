# Bảo vệ UniKnow trên VPS bằng Cloudflare

> Nếu chỉ được cấp subdomain và không quản lý DNS domain gốc, dùng Turnstile độc lập theo [hướng dẫn deeplearning.ap.vn trên Ubuntu](cloudflare-ubuntu-deeplearning.ap.vn.md). Giữ `CLOUDFLARE_ENABLED=false`; chỉ dùng Tunnel khi bên quản lý tên miền phối hợp.

Mã đã hỗ trợ hai lớp: Cloudflare Tunnel đưa web qua Cloudflare và Turnstile kiểm tra bot trước khi đăng nhập, đăng ký học sinh/giáo viên, gửi OTP và đặt lại mật khẩu. Việc bật DNS, Tunnel và WAF trong tài khoản Cloudflare phải thực hiện với domain thật. Thêm file vào repository chưa có nghĩa VPS đang được bảo vệ.

Luồng kết nối:

```text
Trình duyệt --HTTPS--> Cloudflare --tunnel mã hóa--> cloudflared
                                                        |
                                              Caddy:80 (mạng Docker)
                                                        |
                                             Express + PostgreSQL/Redis
```

Ở chế độ Tunnel, cả Caddy và ứng dụng đều không publish cổng ra host. Caddy chỉ tin `CF-Connecting-IP` từ địa chỉ container connector `172.31.254.2`, rồi ghi đè `X-Forwarded-For` gửi đến Express. Giới hạn theo IP dùng IP người dùng, không dùng chung IP của Tunnel và không lấy trực tiếp header Cloudflare từ người gọi API.

## 1. Chuẩn bị trên Cloudflare

1. Thêm domain bạn sở hữu vào Cloudflare và hoàn thành đổi nameserver theo hướng dẫn dashboard. Chọn hostname cho web, ví dụ `hoc.example.com`.
2. Tạo **remotely managed Cloudflare Tunnel**, chọn connector Docker, lấy **tunnel token**. Đây không phải API token toàn tài khoản.
3. Thêm published application route/public hostname `hoc.example.com`, service loại **HTTP**, URL **`caddy:80`**. `localhost:3000` sẽ trỏ vào container connector nên không dùng địa chỉ đó.
4. Nếu hostname đang có bản ghi A/AAAA/CNAME xung đột, thay bản ghi web đó bằng route Tunnel theo dashboard; giữ nguyên bản ghi email và dịch vụ khác. Không để hostname web phụ tiếp tục trỏ thẳng vào IP VPS.
5. Trong **Turnstile**, tạo widget **Managed**, thêm đúng hostname `hoc.example.com`. Lưu site key và secret key. Không dùng test keys cho production.
6. Bật chuyển hướng khách truy cập sang HTTPS (**Always Use HTTPS**) cho hostname web. Không bật tùy chọn xóa visitor IP headers. Nếu dùng Pseudo IPv4, chọn Off hoặc Add Header, tránh Overwrite Headers để giữ IP gốc.

Không gửi tunnel token, Turnstile secret, mật khẩu VPS hoặc private key trong chat; nhập trực tiếp trên VPS hoặc kho secrets của bạn.

## 2. Điền cấu hình trên VPS

Trong thư mục repository trên VPS, giữ `.env` và các bí mật PostgreSQL/session/SMTP hiện có. Nếu đây là lần cài đầu, dùng `.env.example` làm mẫu và hoàn tất toàn bộ cấu hình production trước.

Thêm hoặc sửa các dòng sau trong `.env` bằng giá trị thật:

```dotenv
NODE_ENV=production
VITE_APP_MODE=production
DOMAIN_NAME=hoc.example.com
CORS_ALLOWED_ORIGINS=https://hoc.example.com
GOOGLE_REDIRECT_URI=https://hoc.example.com/api/auth/google/callback
CLOUDFLARE_ENABLED=true
CLOUDFLARE_TUNNEL_TOKEN=DIEN_TUNNEL_TOKEN_TREN_VPS
TURNSTILE_SITE_KEY=DIEN_SITE_KEY
TURNSTILE_SECRET_KEY=DIEN_SECRET_KEY_TREN_VPS
TURNSTILE_ALLOWED_HOSTNAMES=hoc.example.com
```

Các giá trị `DIEN_...` là chỗ điền, không dùng nguyên văn. `GOOGLE_REDIRECT_URI` chỉ cần nếu dùng đăng nhập Google; cập nhật redirect URI tương ứng trong Google Console. Nhiều hostname được ngăn bằng dấu phẩy và phải được thêm vào cả widget Turnstile lẫn `CORS_ALLOWED_ORIGINS` (origins dùng HTTPS đầy đủ).

Secret key chỉ dùng ở backend. Frontend đọc site key công khai từ `/api/security/turnstile`, nên không cần build lại chỉ để đổi key. Server dừng khởi động nếu chỉ điền một phần trong ba biến Turnstile. Cấu hình Tunnel yêu cầu đủ cả ba để tránh chạy mà quên kiểm tra bot.

Quyền truy cập `.env` trên Linux:

```bash
chmod 600 .env
```

## 3. Chạy trên VPS

Yêu cầu Docker Engine và Docker Compose plugin **v2.24.4 trở lên** để xử lý `!reset` khi gỡ toàn bộ port mapping của Caddy.

```bash
docker compose version
docker compose -f docker-compose.yml -f docker-compose.cloudflare.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.cloudflare.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.cloudflare.yml ps
docker compose -f docker-compose.yml -f docker-compose.cloudflare.yml logs --tail=80 cloudflared
```

`config --quiet` xác nhận cấu hình mà không in mật khẩu và tunnel token. Không chia sẻ kết quả `docker compose config` đầy đủ hoặc `docker inspect` vì có thể chứa biến bí mật.

Dashboard cần hiển thị Tunnel kết nối thành công. Cột PORTS của Caddy không được có ánh xạ `0.0.0.0:80->...`, `0.0.0.0:443->...` hoặc `[::]:...`. Port chỉ liệt kê `80/tcp` là cổng trong container, không phải cổng mở trên host.

Nếu mạng `172.31.254.0/29` trùng mạng sẵn có trên VPS/VPN, đổi subnet và hai địa chỉ container trong `docker-compose.cloudflare.yml`, đồng thời đổi `CADDY_TRUSTED_PROXIES` sang đúng IP connector mới, trước khi chạy. Không mở rộng trust thành toàn bộ Internet.

Sau lần bật đầu, `scripts/deploy-vps.sh` tự dùng cả hai file Compose khi `.env` có `CLOUDFLARE_ENABLED=true`, kể cả bước dựng lại Caddy/connector. Khi chạy Docker Compose thủ công, tiếp tục truyền đủ hai file như trên; dùng riêng file gốc sẽ mở lại cổng web của cấu hình cũ.

Có thể đặt `CLOUDFLARED_IMAGE` thành tag/digest đã kiểm tra trước khi triển khai để cố định phiên bản connector.

## 4. Firewall và chống đi vòng qua Cloudflare

Sau khi xác nhận web chạy qua Tunnel:

- Giữ cổng SSH thực tế đang sử dụng; giữ phiên SSH đang mở khi chỉnh firewall.
- Chặn inbound TCP 80/443/3000/5432/6379 và UDP 443 ở firewall/security group của nhà cung cấp VPS nếu không có dịch vụ khác cần chúng. Không chạy một lệnh đóng tất cả cổng khi chưa kiểm tra SSH.
- Cho phép outbound DNS/HTTPS và kết nối Tunnel cổng **7844 TCP/UDP**. Các kết nối DB/Redis trong Compose vẫn ở mạng Docker.
- Kiểm tra và dừng reverse proxy/web server cũ nếu nó vẫn đang public ứng dụng qua IP VPS. File Compose mới không tắt dịch vụ nằm ngoài stack này.

Tunnel không cần mở cổng web inbound. Việc không publish cổng trong Compose giúp tránh đường đi trực tiếp vào origin; firewall của nhà cung cấp là lớp bổ sung. Chưa có thông tin đăng nhập VPS nên cấu hình firewall thực tế chưa được thay đổi.

## 5. Bật WAF và cache trên dashboard

- Bật các **Managed Rules** phù hợp với gói Cloudflare đang dùng, theo dõi Security Events trước khi tăng mức chặn. Kiểm tra False Positive bằng tài khoản giáo viên/học sinh thật trên staging.
- Có thể dùng rule **Managed Challenge** cho lưu lượng nghi vấn đến trang HTML. Tránh challenge HTML trên `/api/*`, `/auth/*`, `/ws/*`, callback Google hoặc file đang tải; API, WebSocket và OAuth cần phản hồi đúng giao thức. Các POST xác thực đã được bảo vệ bằng Turnstile ở server.
- Không bật Under Attack Mode toàn site làm cấu hình thường trực cho LMS. Không áp dụng giới hạn IP quá thấp vì học sinh cùng trường có thể dùng chung mạng.
- Tạo **Cache Rule: Bypass cache** cho `/api/*`, `/auth/*`, `/ws/*`, `/answer-pdfs/*`, `/chat-uploads/*`, `/cdn-cgi/*`, `/sw.js`, `/index.html` và `/`. Không dùng Cache Everything cho HTML hoặc dữ liệu có cookie phiên. Chỉ cache lâu tài nguyên tĩnh có hash dưới `/assets/`.
- Tránh các tối ưu can thiệp script như Rocket Loader cho màn hình xác thực nếu xuất hiện lỗi Turnstile. Script xác minh phải tải trực tiếp từ Cloudflare, không tự host/proxy/cache lại.

WAF và các rule dashboard không được tự tạo bởi repository này. Tính năng/rule quota tùy gói tài khoản; không cần mua gói chỉ để sử dụng cấu hình Tunnel/Turnstile trong mã.

## 6. Kiểm tra sau triển khai

1. Truy cập `https://hoc.example.com/api/security/turnstile`: chỉ thấy `enabled: true` và site key công khai; không có secret key.
2. Truy cập `/api/system/health`: nhận HTTP 200 và `ok: true`.
3. Đăng nhập ở cả trang auth và cửa sổ đăng nhập nhanh; thử tài khoản sai rồi thử lại. Đăng ký học sinh/giáo viên và hai bước quên mật khẩu phải lấy token mới sau mỗi lần gửi. Token dùng một lần và hết hạn sau 5 phút.
4. Thử POST không có token: phải nhận 403 `TURNSTILE_REQUIRED`, không có cookie phiên. Token không hợp lệ/hết hạn/sai hostname/sai action: 403. Cloudflare lỗi/timeout: 503, không cho đi tiếp.

```bash
curl -i https://hoc.example.com/api/auth/login \
  -H 'Content-Type: application/json' \
  --data '{"identifier":"test","password":"test"}'
```

5. Kiểm tra cookie phiên có `Secure`, `HttpOnly`, `SameSite=Lax`; Google login giữ nguyên HTTPS callback. Thử chat và đấu 1v1 để xác nhận WebSocket hoạt động.
6. Từ hai IP/mạng khác nhau, kiểm tra log/giới hạn API hoạt động độc lập. Không công khai endpoint debug IP hoặc ghi token/mật khẩu vào log. Khi cần tăng `RATE_LIMIT_AUTH_MAX` cho mạng trường, đặt giá trị đó trong `.env`; Compose chuyển giá trị tới app.
7. Truy cập IP VPS từ ngoài không được mở ứng dụng, kể cả gửi Host header domain. Xác nhận không có DNS web phụ hoặc container cũ cho phép đi vòng qua Tunnel.

## Phát triển và kiểm thử

Giữ cả ba biến Turnstile trống để chạy môi trường cũ/local không có Cloudflare. Khi dùng widget thật ở staging, đăng ký hostname staging riêng; không thêm localhost vào widget production. Unit/integration tests mô phỏng Siteverify và không dùng secret thật.

```bash
npm run lint
npm run test:security
npm run test:pwa
npm test
npm run test:server
npm run build
```

Service worker bỏ qua script/challenge Cloudflare và callback auth; CSP ở Express và Caddy cho phép script/iframe Turnstile. Không thay đổi phiên đang đăng nhập, quy trình duyệt giáo viên hoặc quyền truy cập lớp học.

Kiểm tra tại workspace ngày 01/12/2026: TypeScript, production build và 165 kiểm thử tự động đạt (111 ứng dụng, 36 backend, 15 bảo mật, 3 PWA). Đã thử giao diện bằng trình duyệt với Turnstile/Siteverify mô phỏng: đăng nhập thường/nhanh, đăng ký học sinh, trạng thái xác minh giáo viên, hai bước khôi phục mật khẩu, cấu hình tắt, lỗi tải cấu hình/script và thử lại. Chưa kiểm tra Tunnel/Siteverify thật hoặc cấu hình Docker/Caddy bằng runtime vì máy phát triển không có Docker/Caddy. Workflow CI đã thêm bước kiểm tra Compose và Caddy trước deploy; kết quả CI chưa được chạy trong phiên này.

## Tài liệu chính thức

- Cloudflare Tunnel: https://developers.cloudflare.com/tunnel/get-started/
- Firewall Tunnel: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-with-firewall/
- Turnstile client: https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/
- Turnstile server: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
- CSP: https://developers.cloudflare.com/turnstile/reference/content-security-policy/
- Caddy trusted proxies: https://caddyserver.com/docs/caddyfile/options#trusted-proxies
- Docker Compose merge/reset: https://docs.docker.com/reference/compose-file/merge/
