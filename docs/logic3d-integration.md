# Lab Mạch số 3D và trình soạn Python

Route: `/#/phong-lab?lab=logic3d`.

Lab dùng scene Three.js hiện có, không nhúng iframe. Mô hình được tổ chức theo 60 họ cho kho 879 linh kiện; nhãn chân giữ tên trong catalog. Các chip phức tạp dùng mô hình đại diện theo chức năng, không phải 879 mô hình CAD hay bộ giả lập firmware độc lập.

## Tương tác và hướng dẫn

- Chạy/Dừng điều khiển trạng thái mô phỏng và đầu ra. Reset dừng, khôi phục đầu vào mặc định và giữ code, linh kiện, vị trí, dây nối.
- Kéo trái xoay camera, cuộn để zoom, kéo phải để pan. Giữ Shift hoặc bật Di chuyển để kéo linh kiện; phím mũi tên dịch 0,1 khi bàn có tiêu điểm; Escape hủy kéo.
- Kéo núm biến trở hoặc Alt+kéo cảm biến để đổi đầu vào. Chọn linh kiện đồng bộ mô hình, nhãn chân và bảng thông tin.
- LED/PWM, servo, động cơ, OLED, relay, buzzer và xung trên dây đọc kết quả mô phỏng tại đúng chân. Buzzer cần người dùng bật Âm thanh.
- Nút Hướng dẫn mở tài liệu gồm bảy mục, giải thích từng nút, camera, nối dây, code và mạch nhiệt độ. Dialog hỗ trợ Escape, trả focus và màn hình nhỏ; mở hướng dẫn vẫn giữ vòng render đang chạy.
- Bốn nút IoT Nhiệt độ, Siêu âm & Servo, Nút nhấn · Relay và Xung 74HC595 đã được bỏ khỏi toolbar theo yêu cầu. Catalog và fixture của các mạch vẫn được giữ. IoT là mạch ban đầu; nút Biến trở · Servo · Quạt vẫn có trên toolbar.

## Thử mạch nhiệt độ

1. Mở Lab, bấm Chạy và chọn DHT22.
2. Kéo Giá trị mô phỏng về 20%: khoảng 24°C, OLED báo OK, LED/còi tắt.
3. Kéo lên 90%: khoảng 56°C, OLED báo HOT, LED/còi được kích. Bấm Âm thanh để nghe còi.
4. Bấm Dừng rồi Reset; đầu vào về 74% (48°C), mạch ở trạng thái dừng.

| Linh kiện | ESP32-C3 |
| --- | --- |
| DHT22 DATA | GPIO2 |
| DHT22 VCC/GND | 3V3/GND |
| OLED SDA/SCL | GPIO0/GPIO3 |
| OLED VCC/GND | 3V3b/GNDb |
| LED A/C | GPIO6/GNDc |
| Buzzer 1/2 | GPIO7/GNDd |

Đầu vào 0–100% tương ứng 15–60°C; code mặc định cảnh báo khi nhiệt độ lớn hơn 40°C. Ngắt dây nguồn, GND, DATA hoặc I2C ảnh hưởng trực tiếp đến kết quả. Khi sửa code, bấm Nạp & Chạy; chân trong code phải khớp dây.

## Vòng đời tài nguyên

Scene giữ một vòng render. Rig được tái sử dụng khi giá trị cảm biến thay đổi; dây chỉ định tuyến lại khi bố trí hoặc kết nối đổi. Xóa linh kiện, chuyển sang 2D hoặc rời Lab giải phóng geometry, material, texture, instance buffer và listener. Âm thanh dừng khi đầu ra tắt hoặc scene bị hủy.

## Nhập Python

`PythonLabPanel.tsx` tách textarea thành các component memo với state riêng. Draft cập nhật ref ngay lập tức, gộp ghi storage sau 750 ms; Chạy, tải file, chuyển bài và pagehide dùng draft mới nhất. Danh sách bài và kết quả không cần render lại theo từng ký tự.

Kiểm tra với draft 21.600 ký tự và 120 phím: một commit của toàn panel, 120 commit của editor, không ghi storage trong lúc gõ. Script browser dùng worker echo để kiểm tra chính xác code/stdin gửi đi, tải file, chuyển bài, đổi chế độ, reload và khôi phục mẫu. Việc chạy Python thật được kiểm tra riêng bằng harness của worker trên 30 lời giải và 120 ca.

## Kiểm tra lại

```sh
npm run lint
node --import tsx --test server/labs/pythonLab.test.ts src/components/labs/workbenchSignalSimulation.test.ts src/components/labs/workbench3dMesh.test.ts src/components/labs/workbench3dCatalogDetails.test.ts src/components/labs/stemLabs3d.test.ts
npm run build
```

Các kiểm thử trên gồm 34 test cho mô phỏng, toàn catalog, 1.500 ví dụ và Python. Trên Windows có thể đặt `PYTHON_LAB_PYTHON` tới Python thật nếu lệnh `python` là alias của Microsoft Store.

Khởi động ứng dụng rồi chạy lần lượt:

```sh
node scripts/test-logic3d-browser.mjs
node scripts/test-logic3d-interactions.mjs
node scripts/test-python-typing-browser.mjs
```

Đặt `LAB_URL` hoặc `PYTHON_LAB_URL` nếu địa chỉ khác mặc định `127.0.0.1:3001`; đặt `CHROME_PATH` nếu Chrome nằm ở nơi khác. Bộ IoT/hướng dẫn có 12 bước, bộ tương tác có sáu bước, trình soạn Python có bảy bước. Đo render Python dùng React development build để giữ tên component. Script ghi báo cáo và ảnh vào `outputs/`, không cần commit các file sinh ra.

Runtime tiếp tục hỗ trợ tập lệnh giáo dục C++/MicroPython của dự án. Các thư viện, giao thức và cơ cấu phức tạp chưa được mô phỏng đầy đủ như SPICE hoặc firmware VM.
