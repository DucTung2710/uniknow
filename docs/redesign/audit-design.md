# Redesign — audit & thiết kế

## Phạm vi
Audit mã nguồn landing cũ, router, AppContext, mascot và các diff giao diện. Không coi kiểm tra mã là kiểm thử trình duyệt. Mục tiêu: không gian học tập rõ ràng cho học sinh Việt Nam, giữ nguyên nghiệp vụ và quyền.

## 11 route / luồng được giữ
| Route | Luồng hiện hữu |
|---|---|
| landing | Giới thiệu → chọn lớp/tìm môn → học |
| auth | Đăng nhập; đăng ký học sinh/giáo viên; validation |
| dashboard | Bàn học → nhiệm vụ, tiến độ, hoạt động tiếp theo |
| learn | Môn/chuyên đề → lý thuyết, flashcard, trợ lý, Python |
| exam_hub | Kho đề → nội dung tham khảo/luyện tập |
| exam | Phòng thi → làm bài → nộp/xem kết quả |
| arena | Tạo/tham gia đấu trí 1–1 qua mã |
| leaderboard | Xem thứ hạng học thuật |
| feedback | Góp ý và hỗ trợ |
| teacher | Lớp học, giao bài, sinh/in đề, theo dõi học sinh |
| admin | Quản trị tài khoản, nội dung và xử lý nghiệp vụ |

AppContext vẫn thực hiện auth gate, hash navigation và pending route. Không thay bằng chỉnh trạng thái đăng nhập; quyền server vẫn phải được kiểm tra độc lập.

## Bốn điểm yếu ưu tiên
1. Hero có quá nhiều CTA/huy hiệu cùng trọng lượng → một CTA chính, khám phá môn và lối đi theo mục tiêu.
2. Thuật ngữ đẳng cấu/SM-2/AST trước lợi ích → câu ngắn về hiểu bài, luyện tập; chi tiết kỹ thuật xuống góc trải nghiệm.
3. XP/streak/số tổng cố định dễ hiểu nhầm là thành tích → bỏ khỏi hero, thông báo dữ liệu minh họa.
4. Prompt điền sẵn nhưng không được truyền tiếp; chữ nhỏ, mật độ cao → tìm môn/chuyên đề thật có không dấu và empty state; tăng mô tả/nút/input lên14px, nhãn phụ12px, mobile thẻ môn một cột.

## Hệ thống thiết kế
Giấy ấm #f8f7f2, bề mặt #fffefb, navy #182b35, teal #146c60; cam chỉ nhấn nhỏ. Noto Sans hiện hữu; không thêm dependency. Nội dung tối đa1200px; hero hai cột→một cột. Môn desktop4, tablet2, mobile1 cột. Focus ring, controls44px, reduced-motion và dark theme.

## Quyết định nhân vật mới nhất
Dùng đúng ảnh người dùng cung cấp: public asset `companion-reference.png`,468×475, nguồn `media_1795762399014_37e47b82.jpg` trong vùng upload của parent. Không tự vẽ đám mây, không gọi Mây; giữ Kiến hoặc Bạn đồng hành. Parent đã xác nhận component dùng đúng ảnh thật, tối giản và dùng chung; browser retest sau thay đổi này còn chờ. Nền trắng phía sau logo FPT là chủ ý thiết kế, không phải lỗi render.

## Ưu tiên tính năng
| Mức | Tính năng | Trạng thái trung thực |
|---|---|---|
| P0 | Tìm môn/chuyên đề thật, lọc lớp, không dấu, empty state | Đã triển khai; self-check và browser tìm kiếm/kết quả/empty state pass tại 1440px và 375px |
| P0 | Lối đi học/kho đề/thi/đấu trí/xếp hạng/giáo viên | Đã triển khai landing, giữ route |
| P0 | Minh bạch dữ liệu mẫu | Đã thêm notice; bỏ XP/thống kê hero giả |
| P1 | Góc tập trung, mục tiêu/ghi chú | Đã tích hợp; browser timer/pause/reload/ghi chú/reset/export pass theo parent |
| P1 | Bạn đồng hành từ ảnh cung cấp | Component ảnh thật dùng chung đã hoàn tất; browser retest ảnh mới còn chờ |
| P2 | Bài đã lưu/lịch sử đồng bộ đa thiết bị | Đề xuất chưa làm; cần API, chính sách riêng tư và mô hình dữ liệu |

Không bổ sung AI search giả, social proof giả hoặc bảo đảm công bằng/bảo mật tuyệt đối.

Dataset minh họa hiện chỉ có lớp 10. Không có lớp 11/12 không tự thân là lỗi giao diện; không tạo dữ liệu giả để lấp tab.

