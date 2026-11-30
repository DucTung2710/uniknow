# Tiến độ & handoff

## Bằng chứng landing và tích hợp
- Landing: TypeScript (`npm run lint` = `tsc --noEmit`), build, diff whitespace và self-check normalize/route đã pass ở vòng kiểm tra của agent landing.
- Browser host đã thăm localhost, kiểm tra 1440px/375px: tìm kiếm, kết quả, empty state, menu focus trap, Escape và chuyển focus pass theo xác nhận parent.
- Đăng nhập bằng luồng demo thông thường thành công, không có challenge; không chỉnh trạng thái để bypass.
- Focus: timer, pause, reload, ghi chú, reset và export pass trên browser theo parent.
- Portrait: component ảnh thật tối giản dùng chung đã hoàn tất. Browser retest sau lần thay portrait cuối còn chờ.
- Donate: đã sửa Escape; regression kiểm tra actual effect pass, browser retest còn chờ.
- Nền trắng sau logo FPT là chủ ý. Sample chỉ có lớp 10; không tạo lớp 11/12 giả.

## Suite và khoảng trống bằng chứng
Lần tích hợp được parent báo: 71 tests, 58 pass, 13 fail, trước khi bỏ các test preferences không còn dùng. Không coi đây là tổng cuối cùng. Cả 13 test đều dừng ở assertion đầu vì thiếu fixture. Một số assertion grading/security phía sau chưa được chạy: không chứng minh chúng an toàn hoặc sai. Parent đang chạy xác minh cuối.

Full exam đang được thêm fail-closed guard ở data layer và UI thông báo lỗi ở page layer. Đang thực hiện, chưa xác nhận hoàn tất/test/browser. Không dùng việc thiếu fixture làm lý do dựng lại dữ liệu giả.

## Cảnh báo dữ liệu và bảo mật
> [!WARNING]
> Dataset minh họa/tổng hợp, không phải thành tích học sinh thật. Chưa có production signoff. Các tài khoản demo đặc quyền được reseed công khai không điều kiện và role token do trình duyệt phát hành là rủi ro kiến trúc cần xử lý phía backend.

Hash verifier thông thường vẫn nguyên nhưng không xóa được các rủi ro trên. LocalStorage không phải kho bí mật hoặc ranh giới quyền. Không ghi mật khẩu demo vào tài liệu. Build vẫn cảnh báo Vite externalize node:vm ở Python sandbox; build pass không chứng minh cô lập code không đáng tin.

## Còn chờ parent
- Retest ảnh portrait cuối và Donate Escape trong browser.
- Hoàn tất/kiểm tra fail-closed full exam và UI thiếu dữ liệu.
- Chạy lint/build/test cuối, ghi số test mới sau bỏ test preferences không dùng.
- Review bảo mật backend, quyền/role tokens, khôi phục fixture và dữ liệu thật là công việc hoãn, không thuộc chứng nhận release này.

Không commit, không deploy. Xem runbook.md để chạy local. Trạng thái cập nhật theo xác nhận parent ngày 2026-11-27.

## Cập nhật theo yêu cầu ngày 2026-11-27 14:29
- Đã thay sheet mới bằng 15 ảnh tư thế riêng trong public/assets/companion/; component dùng mapping biểu cảm → ảnh, không render nguyên sheet nữa.
- Neutral/chào: đứng; hướng dẫn/gợi ý: đọc sách; suy nghĩ: kính lúp; khen: trái tim; động viên: quyết tâm; bất ngờ: bối rối; lo lắng: hoảng; ăn mừng: hào hứng; nghỉ: nằm nghỉ.
- Theo yêu cầu người dùng, bỏ qua kiểm thử tiếp theo. Các con số kiểm thử trước đó không xác nhận thay đổi ảnh mới này.
- Giữ dữ liệu và luồng hiện có. Chưa xác minh trực quan độ sát của từng crop; không tuyên bố production-ready.
- 14:31: Làm sạch nền ngoài và mảnh rời của 15 sprite, thêm padding trong suốt; bỏ khung cam gây cắt tai/chân, đổi version URL tránh cache. Không chạy kiểm thử theo yêu cầu. Các chi tiết rời như dấu hỏi/nốt nhạc bị loại cùng mảnh nền để giữ riêng nhân vật.

## Kiểm thử được bật lại — 2026-11-27 14:36
- TypeScript, production build và git diff --check: PASS.
- npm test: 78 tests, 65 PASS, 13 FAIL; các lỗi corpus/fixture đã biết vẫn còn. Không xem các assertion grading/security chưa chạy hết là đạt.
- Browser localhost:3000: desktop1440×900/mobile375×812 ảnh nhân vật riêng, trong suốt; không dính giày, không cắt tai/chân, không chồng lời thoại hay tràn ngang. Nhấn nhân vật đổi ảnh/lời thoại, các ảnh trong chu kỳ trả200.
- FULL22 sau khởi động lại máy chủ: chặn đề thiếu dữ liệu, cảnh báo rõ, không mở đề12câu sai cấu trúc. API vẫn trả500 cho tình huống học liệu không đủ: còn cần phân loại lỗi nghiệp vụ phù hợp; UI đã xử lý.
- Donate Escape: PASS. Landing được để mở ở1440×900.
- Hướng dẫn và gợi ý cùng dùng tư thế đọc sách là mapping có chủ ý, không phải lỗi tải ảnh.
- Chưa production-ready: thiếu dữ liệu gốc và kiến trúc tài khoản demo/quyền cần xử lý riêng. Không commit/deploy.