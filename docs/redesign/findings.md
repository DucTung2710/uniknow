# Findings — cập nhật tích hợp

## Xác nhận mới từ parent
- Host browser localhost: viewport 1440/375, search/results/empty state, menu trap/Escape/focus transitions pass.
- Đăng nhập demo thông thường, không challenge. Focus timer/pause/reload/notes reset/export pass.
- Portrait đã đổi sang đúng ảnh được cung cấp, component tối giản dùng chung. Browser retest phiên bản cuối đang chờ.
- Donate Escape đã sửa, regression actual-effect pass; browser chờ.
- Nền trắng logo FPT là chủ ý. Chỉ có lớp 10 trong sample là đúng phạm vi; thiếu 11/12 không phải lý do tạo dữ liệu giả.

## Suite không được mô tả là xanh
Run tích hợp: 71 tổng, 58 pass, 13 fail trước khi bỏ preferences tests không dùng. Cả 13 fail tại kiểm tra đầu do fixture thiếu; assertion grading/security ở phía sau một số test chưa chạy. Không suy diễn “13 lỗi grading” hoặc “security pass”.

## Đang làm và hoãn
Full exam fail-closed guard đang được data agent triển khai, UI thiếu dữ liệu do page agent xử lý. Chờ parent tích hợp và xác nhận. Backend/security/data restore hoãn. Không commit hoặc deploy trong nhiệm vụ.

## Rủi ro kiến trúc cần nêu rõ
Demo users đặc quyền được reseed công khai không điều kiện; role token phát hành từ browser. Hash verifier nguyên trạng không phải production authorization signoff. Chỉ dùng demo local, không dữ liệu học sinh nhạy cảm. Không công bố mật khẩu trong tài liệu.

Nguồn cập nhật là xác nhận tích hợp của parent, không phải agent tài liệu tự chạy lại browser hoặc full suite.
