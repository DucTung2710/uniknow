# Kiểm tra và tối ưu Deep Learning — 30/11/2026

## Phạm vi và kết luận

Kiểm tra mã nguồn dự án chính tại thư mục gốc, không phải dự án độc lập `telegram-web`.
Chạy ứng dụng ở localhost với kho dữ liệu thử riêng, không thay đổi dữ liệu đang có.
Kiểm tra trực tiếp trang chủ, trang đăng nhập, các bước biểu mẫu đăng ký trước khi tạo tài khoản,
tìm kiếm môn học, menu di động và chuyển hướng trang yêu cầu đăng nhập.

Trong phạm vi này, giao diện không bị vỡ hàng loạt. Có lỗi điều hướng, trải nghiệm di động,
bộ nhớ đệm và cấu hình build cần sửa. Sau sửa, trang chủ và đăng nhập không tràn ngang ở
24 cấu hình đã kiểm tra; không ghi nhận lỗi JavaScript trong các lượt kiểm tra này.
Đây không phải xác nhận toàn bộ tính năng hoặc máy chủ đang triển khai đã sẵn sàng vận hành.

## Các thay đổi đã thực hiện

| Mức ưu tiên | Vấn đề xác định được | Thay đổi |
| --- | --- | --- |
| Cao | `.env` cục bộ có `NODE_ENV=development`; `vite build` trước đây vẫn có thể đóng gói React development và hướng dẫn kỹ thuật | Thêm `scripts/build.mjs`, đặt `NODE_ENV=production` trước khi nạp Vite. Không thay đổi `.env` |
| Cao | Service Worker xóa mọi cache cùng origin, kể cả cache không thuộc ứng dụng | Chỉ xóa cache cũ có tiền tố của ứng dụng; giữ cache hiện tại và cache khác |
| Cao | Khi cập nhật cache, Service Worker ép mọi tab tải lại, có nguy cơ ngắt bài đang làm | Bỏ thao tác tự điều hướng/tải lại các tab đang mở |
| Vừa | Chọn môn ở bảng tìm kiếm bị thao tác chọn khối ghi đè thành Toán; khách chọn môn ở trang chủ không được giữ lựa chọn trong bộ nhớ ứng dụng | Chọn khối trước rồi chọn môn; lưu lựa chọn cho cả khách. Không thay đổi chốt xác thực |
| Vừa | Form đăng nhập trên điện thoại nằm dưới phần giới thiệu dài | Đưa form lên trước ở màn hình nhỏ, giữ thứ tự hai cột ở desktop. Tại 390px: đầu form từ khoảng 968px lên 183px tính từ mép trên viewport |
| Vừa | Trang chưa có cách phục hồi cục bộ nếu phân hệ render lỗi hoặc tải lazy bundle thất bại | Thêm `PageErrorBoundary`, nút tải lại và về trang chủ; giữ điều hướng bên ngoài vùng lỗi |
| Vừa | Hộp thoại cài PWA thiếu xử lý bàn phím và quản lý focus | Dùng dialog modal gốc, giữ Tab trong hộp thoại, hỗ trợ Escape và trả focus/scroll khi đóng |
| Vừa | Google chưa cấu hình nhưng người dùng gặp hướng dẫn `.env` | Hiện thông báo dự phòng dễ hiểu; chặn bấm lặp lúc kiểm tra; giới hạn thời gian chờ; bản production không hiện hướng dẫn nhà phát triển |
| Tối ưu | Mã đăng nhập, bàn học và phiên tập trung được tải sớm ở trang chủ | Chuyển sang lazy loading trong vùng Suspense và vùng phục hồi lỗi |

Hai lỗi Service Worker đã được tái hiện bằng kiểm thử thất bại trước sửa, rồi qua sau sửa.
Đã thêm kiểm thử giữ lựa chọn môn/khối của khách, học sinh và bảng tìm kiếm.
Pipeline kiểm tra trước triển khai cũng chạy thêm các bộ PWA và máy chủ.

## Hiệu năng build

So sánh build từ các module gốc tại HEAD trước đợt sửa với bản sau sửa, trên cùng máy,
cùng thư viện và cùng cấu hình `.env` cục bộ. Cộng file JavaScript entry và các file
`modulepreload` được liệt kê trong `index.html`; không cộng CSS, font, ảnh hay phân hệ lazy.

| Chỉ số | Trước | Sau | Giảm |
| --- | ---: | ---: | ---: |
| JavaScript tải ban đầu, chưa nén | 1.477.429 byte | 1.074.855 byte | 27,2% |
| Cùng tập file, nén bằng `gzipSync` | 417.923 byte | 322.295 byte | 22,9% |
| Riêng React vendor, chưa nén | 404.379 byte | 210.027 byte | 48,1% |

Đây là số đo dung lượng tài nguyên build, không phải khẳng định thời gian tải nhanh hơn
cùng tỷ lệ. Chưa đo Lighthouse, Core Web Vitals thực tế, tải đồng thời hoặc mạng di động thật.

## Xác minh

- `npm run lint`: qua. Lệnh này kiểm tra TypeScript, không phải bộ quy tắc ESLint.
- `npm test`: 104/104 qua; có thêm các khẳng định hồi quy điều hướng trong bộ tương tác trang.
- `npm run test:pwa`: 3/3 qua.
- `npm run test:server`: 36/36 qua, gồm quyền truy cập, bootstrap, chấm điểm, chat, vận hành và lưu trữ.
- `npm run build`: qua khi `.env` cục bộ vẫn chứa `NODE_ENV=development`; React production đã được đóng gói.
- Chrome tự động: trang chủ và đăng nhập × sáng/tối × 320, 390, 768, 1024, 1440, 1920px = 24 cấu hình không tràn ngang. Đã kiểm tra lớp theme thực tế sau tải lại.
- Tìm kiếm không dấu `vat li` trong khối 12: đúng một môn Vật Lí 12; từ khóa không khớp hiện empty state và nút xóa khôi phục 8 môn.
- Khách mở `#/teacher`: chuyển tới `#/auth`; không vượt chốt xác thực.
- Google chưa cấu hình: thông báo dự phòng xuất hiện; không thấy nút/hướng dẫn Google Cloud trong bản production.
- Harness không có xác thực, dùng các component thật: lỗi React hiển thị trang phục hồi; nút về trang chủ hoạt động; PWA giữ focus, đóng bằng Escape, trả focus và phục hồi scroll.
- Thử Python trên trình duyệt với Worker JS cục bộ: `add(2, 3)` trả `5`, engine `ISOLATED_WORKER_JS`. Chưa xác minh Pyodide/WASM, tải CDN hay mọi cú pháp Python.

Ảnh kiểm tra sau sửa:

![Đăng nhập trên điện thoại 390px](website-audit-2026-11-30/auth-mobile.png)

![Trang chủ desktop ở chế độ tối](website-audit-2026-11-30/landing-desktop-dark.png)

## Những phần còn cần xác minh

1. Chưa kiểm tra E2E trong tài khoản học sinh, giáo viên, quản trị; chưa thực hiện đăng nhập,
   tạo tài khoản, chấp nhận điều khoản, làm/nộp bài hoặc gửi tin nhắn qua giao diện.
   Cơ chế duyệt tự động đã từ chối bước tạo tài khoản thử vì chưa có ủy quyền cụ thể.
2. Google OAuth thật cần cấu hình và kiểm tra bằng tài khoản được cho phép. Bản sửa chỉ xử lý
   trạng thái chưa khả dụng, không tự cấu hình hoặc tuyên bố đăng nhập Google đã hoạt động.
3. Máy chủ production cục bộ phát cảnh báo thiếu `SYSTEM_PEPPER` và dùng giá trị dự phòng.
   Cần rà cấu hình bí mật trên môi trường triển khai thực tế; không suy ra máy chủ từ xa có cùng cấu hình.
4. Ngân hàng demo hiện tối giản: không nên coi màn hình ít câu hỏi/thẻ nhớ là lỗi bố cục.
   Cần bổ sung và duyệt nội dung thật trước khi mở rộng sử dụng.
5. Chưa kiểm tra Safari/Firefox, iPhone thật, luồng thi/chat trên thiết bị thật, tính đầy đủ
   của offline, toàn bộ hộp thoại, tài liệu PDF, backup/restore môi trường thật hoặc tải lớn.

## Tính năng đề xuất, theo thứ tự ưu tiên

Các mục dưới đây là đề xuất tiếp theo, chưa được triển khai trong đợt sửa này.

| Ưu tiên | Tính năng | Phạm vi có ích |
| --- | --- | --- |
| 1 | Sổ lỗi sai liên môn | Tổng hợp câu làm sai qua nhiều phiên; nhóm theo dạng lỗi, cho làm lại và theo dõi lỗi đã khắc phục, mở rộng phần giải thích từng bài hiện có |
| 2 | Lịch bài tập và nhắc hạn | Một lịch chung theo lớp; nhắc trước hạn; thông báo trình duyệt chỉ khi người dùng đồng ý |
| 3 | Kế hoạch ôn 7–14 ngày | Sinh lịch dựa trên mục tiêu, thời gian rảnh và điểm yếu thực tế; tự điều chỉnh sau bài kiểm tra, bổ sung cho nhiệm vụ ngày và SRS hiện có |
| 4 | Gói nội dung học ngoại tuyến | Người dùng chủ động tải/xóa bộ công thức và thẻ nhớ; thấy dung lượng, ngày cập nhật và trạng thái đồng bộ, thay vì chỉ có cache tài nguyên tự động |
| 5 | Báo cáo tiến bộ hằng tuần | Tổng hợp thời gian học, dạng lỗi còn lặp, tiến bộ từng môn; cho người học xuất hoặc chia sẻ báo cáo khi muốn |

Ưu tiên tiếp theo nên là hoàn thiện nội dung và E2E có xác thực, rồi làm sổ lỗi sai và lịch nhắc hạn.
