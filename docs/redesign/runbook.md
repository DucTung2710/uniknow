# Runbook local — chưa deploy

## Chuẩn bị
Dùng Node/npm tương thích dự án. Mở PowerShell tại thư mục repo. Không sử dụng dữ liệu học sinh thật hoặc đưa môi trường demo công khai lên Internet.

```powershell
cd E:\ai\lee\uniknow
npm ci
npm run dev
```

`npm run dev` chạy `tsx server.ts`, server mặc định cổng 3000. Mở http://localhost:3000 trong trình duyệt. Không cần thêm `3000` sau lệnh npm: code đọc biến `PORT`, mặc định 3000.

> [!IMPORTANT]
> Agent tài liệu không chạy `npm ci`. Tại thời điểm kiểm tra cây repo chỉ thấy bun.lock, chưa thấy package-lock.json. `npm ci` yêu cầu npm lockfile đồng bộ; nếu thiếu, dừng và yêu cầu maintainer cung cấp lockfile được duyệt. Không tự chạy npm install để đổi dependency/lockfile ngoài phạm vi. Môi trường hiện có node_modules đã chạy dev/build phục vụ QA.

Nếu cần chỉ rõ cổng trong PowerShell:

```powershell
$env:PORT = '3000'
npm run dev
```

## Kiểm tra
```powershell
npm run lint
npm run build
npm test
```

Lint là TypeScript check. Full suite chưa xanh: parent báo run 71/58/13 trước khi bỏ preferences tests không dùng; ghi lại số mới sau verify cuối. Thiếu fixture có thể ngăn các assertion security/grading phía sau chạy. Không dùng exit status build thay kết quả suite.

## Smoke test
- 1440px/375px: search, kết quả, empty state, menu trap/Escape/focus.
- Login demo qua UI; focus timer/pause/reload/notes/reset/export.
- Retest ảnh nhân vật cuối, Donate Escape và full exam thiếu dữ liệu sau guard.
- Không bypass auth, không sửa localStorage để giả role. Chỉ kiểm tra quản trị bằng luồng được phép.

## Không thuộc bàn giao
Không deploy/commit. Backend auth/role token, bảo mật production, phục hồi fixture và dữ liệu thật cần kế hoạch riêng. Server hiện listen 0.0.0.0: cân nhắc network/firewall khi chạy local; không mở công khai môi trường demo này.
