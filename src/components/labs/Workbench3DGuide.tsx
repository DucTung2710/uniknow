import React, { useEffect, useRef } from 'react';
import { BookOpen, Cable, CheckCircle2, ChevronRight, Code2, MousePointer2, Play, X } from 'lucide-react';
import './workbench3dGuide.css';

export interface Workbench3DGuideProps {
  open: boolean;
  onClose: () => void;
}

const sections = [
  ['start', 'Bắt đầu trong 5 bước'],
  ['toolbar', 'Từng nút trên thanh công cụ'],
  ['camera', 'Camera & di chuyển'],
  ['wiring', 'Chọn linh kiện & nối dây'],
  ['code', 'Kho linh kiện, ví dụ & code'],
  ['signals', 'Đọc hoạt ảnh & tín hiệu'],
  ['help', 'Khi mạch chưa hoạt động'],
] as const;

const toolbar = [
  ['Chạy / Dừng', 'Chạy bắt đầu mô phỏng với code và kết nối hiện tại. Khi nút đổi thành Dừng, bấm để ngắt đầu ra: LED, còi, màn hình và động cơ dừng nhận tín hiệu.'],
  ['Reset', 'Dừng mô phỏng, đưa cảm biến và công tắc về giá trị ban đầu, xóa thời gian chạy và nhật ký hiện tại. Code, linh kiện, vị trí và dây nối vẫn được giữ. Bấm Chạy để thử lại.'],
  ['Âm thanh: Tắt / Bật', 'Bấm để cho phép hoặc tắt tiếng buzzer. Âm thanh chỉ phát khi còi có nguồn, đường hồi GND và tín hiệu điều khiển. Bật âm thanh không tự bật còi.'],
  ['3D / 2D Sơ đồ', '3D để xem mô hình và hoạt ảnh. 2D Sơ đồ để nhìn rõ đường nối, kéo sắp xếp linh kiện và chọn chân dễ hơn. Hai chế độ dùng chung mạch, code và giá trị cảm biến.'],
  ['Biến trở · Servo · Quạt', 'Nạp sẵn một mạch có biến trở, servo, quạt và LED. Bấm Chạy rồi kéo núm biến trở: góc servo thay đổi từ 0–180°, tốc độ quạt và độ sáng LED từ 0–100%. Nạp mạch này sẽ thay mạch đang đặt trên bàn.'],
  ['Xung 1Hz', 'Bật hoặc tạm dừng nguồn xung Clock. Khi Clock đang bật, mức HIGH/LOW thay đổi mỗi nửa giây. Nút này điều khiển linh kiện Clock; không thay thế nút Chạy / Dừng của toàn mạch.'],
  ['Nối dây', 'Bật chế độ nối, chọn chân nguồn rồi chọn chân đích. Dòng hướng dẫn dưới bàn cho biết chân đang chờ nối. Bấm Escape để thoát hoặc hủy đầu dây đang chọn.'],
  ['Di chuyển', 'Trong 3D, bật nút rồi kéo thân linh kiện trên mặt bàn. Dây đi theo vị trí mới. Có thể giữ Shift và kéo để di chuyển nhanh mà không cần bật nút.'],
  ['Xóa sạch', 'Dừng mô phỏng và xóa toàn bộ linh kiện, dây nối trên bàn để bắt đầu mạch mới. Muốn chỉ xóa một linh kiện, hãy chọn nó và dùng nút thùng rác ở bảng thông tin bên phải.'],
  ['Hướng dẫn', 'Mở tài liệu này. Bấm Đóng hướng dẫn, phím Escape hoặc vùng tối bên ngoài để trở lại bàn mạch.'],
  ['Toàn màn hình / Thu gọn', 'Ở đầu phòng Lab, bấm Toàn màn hình để mở rộng không gian làm việc; bấm Thu gọn để trở lại bố cục thông thường.'],
] as const;

function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="wb-guide-key">{children}</kbd>;
}

function SectionTitle({ children, eyebrow }: { children: React.ReactNode; eyebrow: string }) {
  return <div className="wb-guide-section-heading"><span>{eyebrow}</span><h3>{children}</h3></div>;
}

/** Opening help leaves the circuit and its existing animation loop intact. */
export const Workbench3DGuide = React.memo(function Workbench3DGuide({ open, onClose }: Workbench3DGuideProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!dialog.open) dialog.showModal();
    closeButtonRef.current?.focus({ preventScroll: true });
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className="wb-guide-dialog"
      aria-labelledby="wb-guide-title"
      aria-describedby="wb-guide-description"
      onCancel={(event) => { event.preventDefault(); onCloseRef.current(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onCloseRef.current();
      }}
    >
      <div className="wb-guide-shell">
        <header className="wb-guide-header">
          <div className="wb-guide-title-row">
            <span className="wb-guide-book"><BookOpen size={23} aria-hidden="true" /></span>
            <div><p className="wb-guide-eyebrow">PHÒNG LAB · MẠCH SỐ 3D</p><h2 id="wb-guide-title">Hướng dẫn sử dụng</h2></div>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Đóng hướng dẫn" className="wb-guide-close"><X size={20} aria-hidden="true" /><span>Đóng</span></button>
        </header>
        <p id="wb-guide-description" className="wb-guide-intro">Chọn đúng chân, chạy mạch và quan sát kết quả. Bạn có thể tra từng nút hoặc làm theo mạch mẫu dưới đây.</p>
        <div className="wb-guide-layout">
          <nav className="wb-guide-nav" aria-label="Các mục hướng dẫn">
            {sections.map(([id, title], index) => <button type="button" key={id} onClick={() => dialogRef.current?.querySelector(`[data-guide-section="${id}"]`)?.scrollIntoView({ block: 'start' })}><span>{String(index + 1).padStart(2, '0')}</span>{title}<ChevronRight size={14} aria-hidden="true" /></button>)}
          </nav>
          <div className="wb-guide-content" tabIndex={0} aria-label="Nội dung hướng dẫn">
            <section data-guide-section="start">
              <SectionTitle eyebrow="01 · THỬ MẠCH ĐẦU TIÊN">Bắt đầu trong 5 bước</SectionTitle>
              <p>Khi vừa mở Lab, bàn có sẵn mạch ESP32 đo nhiệt độ với DHT22, OLED, LED và buzzer.</p>
              <ol className="wb-guide-steps">
                <li><strong>Bấm Chạy.</strong><span>Mạch bắt đầu đọc cảm biến. Màn hình OLED hiện nhiệt độ; LED và còi phản ứng theo code trên ESP32.</span></li>
                <li><strong>Chọn DHT22.</strong><span>Bấm mô hình cảm biến hoặc tên của nó bên dưới bàn. Ở bảng bên phải, kéo thanh <b>Giá trị mô phỏng</b> để đổi nhiệt độ.</span></li>
                <li><strong>Thử hai mức nhiệt.</strong><span>Đặt khoảng 20% để có 24°C: OLED báo OK, LED và còi tắt. Đặt khoảng 90% để có 56°C: OLED báo HOT, LED sáng và còi được kích hoạt. Code mẫu cảnh báo khi nhiệt độ lớn hơn 40°C.</span></li>
                <li><strong>Bật tiếng nếu muốn nghe còi.</strong><span>Bấm <b>Âm thanh: Tắt</b> để chuyển sang Bật. Còi chỉ kêu trong lúc tín hiệu báo động đang bật.</span></li>
                <li><strong>Bấm Dừng, rồi Reset.</strong><span>Dừng để quan sát trạng thái tắt. Reset đưa cảm biến về giá trị ban đầu và giữ lại mạch; bấm Chạy để bắt đầu lượt thử mới.</span></li>
              </ol>
              <div className="wb-guide-tip"><CheckCircle2 size={18} aria-hidden="true" /><p>Mở hướng dẫn không thay đổi mạch hoặc giá trị đang thử. Đóng tài liệu để tiếp tục thao tác trực tiếp trên bàn.</p></div>
            </section>

            <section data-guide-section="toolbar">
              <SectionTitle eyebrow="02 · ĐIỀU KHIỂN MẠCH">Từng nút trên thanh công cụ</SectionTitle>
              <dl className="wb-guide-controls">{toolbar.map(([name, description]) => <div key={name}><dt>{name}</dt><dd>{description}</dd></div>)}</dl>
            </section>

            <section data-guide-section="camera">
              <SectionTitle eyebrow="03 · QUAN SÁT & SẮP XẾP">Camera & di chuyển</SectionTitle>
              <div className="wb-guide-card-grid">
                <article className="wb-guide-card"><MousePointer2 size={20} aria-hidden="true" /><h4>Nhìn quanh bàn 3D</h4><ul><li><b>Kéo chuột trái:</b> xoay góc nhìn.</li><li><b>Cuộn chuột:</b> phóng to hoặc thu nhỏ.</li><li><b>Kéo chuột phải:</b> dịch khung nhìn sang bên.</li><li><b>Góc 3D:</b> đưa toàn mạch về góc nhìn chéo.</li><li><b>Từ trên:</b> nhìn thẳng từ trên xuống để kiểm tra vị trí và dây.</li><li><b>Cận cảnh:</b> đưa camera đến linh kiện đang chọn.</li></ul></article>
                <article className="wb-guide-card"><Cable size={20} aria-hidden="true" /><h4>Sắp xếp linh kiện</h4><ul><li>Bật <b>Di chuyển</b> rồi kéo thân linh kiện, hoặc giữ <Key>Shift</Key> và kéo trong 3D.</li><li>Vị trí được đặt theo bước 0,1; dây tự cập nhật theo linh kiện.</li><li>Khi đã chọn linh kiện và bàn đang có tiêu điểm, dùng <Key>←</Key> <Key>↑</Key> <Key>↓</Key> <Key>→</Key> trong chế độ Di chuyển để chỉnh từng bước.</li><li><Key>Escape</Key> trong lúc kéo sẽ trả về vị trí trước khi kéo.</li><li>Trong <b>2D Sơ đồ</b>, kéo linh kiện để di chuyển ngay trên lưới.</li></ul></article>
              </div>
            </section>

            <section data-guide-section="wiring">
              <SectionTitle eyebrow="04 · THAO TÁC VỚI LINH KIỆN">Chọn linh kiện & nối dây</SectionTitle>
              <h4>Chọn và điều chỉnh</h4>
              <p>Bấm thân mô hình để chọn. Khung sáng và các nhãn chân giúp bạn biết linh kiện nào đang được chọn; tên, giá trị và các chân điều khiển xuất hiện ở bảng bên phải. Bấm tên linh kiện ở dải trạng thái dưới bàn cũng chọn đúng mô hình đó.</p>
              <ul className="wb-guide-list"><li><b>Cảm biến / biến trở:</b> kéo thanh Giá trị mô phỏng. Trong 3D, kéo núm biến trở trực tiếp; giữ <Key>Alt</Key> và kéo cảm biến để đổi giá trị.</li><li><b>Công tắc / nút nhấn / nguồn:</b> bấm công tắc trong bảng thông tin để bật hoặc tắt. Nút nhấn và công tắc trên mô hình cũng nhận thao tác bấm.</li><li><b>Xoay 90°:</b> bấm biểu tượng mũi tên tròn trong bảng thông tin. Dây vẫn nối đúng chân sau khi xoay.</li><li><b>Xóa linh kiện:</b> bấm biểu tượng thùng rác trong bảng thông tin; các dây gắn vào linh kiện đó cũng được xóa.</li></ul>
              <h4>Nối một dây mới</h4>
              <ol className="wb-guide-numbered"><li>Bấm <b>Nối dây</b>, hoặc bấm trực tiếp một chân có nhãn trên mô hình.</li><li>Chọn <b>đúng tên chân nguồn</b>, ví dụ GPIO6 trên ESP32.</li><li>Chọn <b>đúng tên chân đích</b>, ví dụ A của LED. Có thể bấm tên chân ở bảng bên phải thay cho chân nhỏ trên mô hình.</li><li>Nối thêm đường hồi, ví dụ C của LED đến GND. Cảm biến, màn hình và servo còn cần chân cấp nguồn VCC phù hợp.</li><li>Muốn tháo dây, chọn linh kiện và bấm mục kết nối tương ứng ở cuối bảng thông tin. Dùng <Key>Escape</Key> để hủy một đầu dây chưa nối xong.</li></ol>
              <div className="wb-guide-pin-table"><table><caption>Các chân của mạch nhiệt độ mặc định</caption><thead><tr><th>Linh kiện</th><th>Kết nối với ESP32</th></tr></thead><tbody><tr><td>DHT22</td><td>DATA → GPIO2 · VCC → 3V3 · GND → GND</td></tr><tr><td>OLED</td><td>SDA → GPIO0 · SCL → GPIO3 · VCC → 3V3 · GND → GND</td></tr><tr><td>LED</td><td>A → GPIO6 · C → GND</td></tr><tr><td>Buzzer</td><td>1 → GPIO7 · 2 → GND</td></tr></tbody></table></div>
            </section>

            <section data-guide-section="code">
              <SectionTitle eyebrow="05 · XÂY DỰNG MẠCH CỦA BẠN">Kho linh kiện, ví dụ & code</SectionTitle>
              <dl className="wb-guide-controls">
                <div><dt>Kho 879</dt><dd>Tìm theo tên như ESP32, cảm biến, LED hoặc mã IC. Chọn nhóm để thu hẹp kết quả, bấm linh kiện hoặc dấu cộng để thêm vào bàn. Dùng Xem thêm để mở tiếp các kết quả.</dd></div>
                <div><dt>Ví dụ (1500)</dt><dd>Tìm và lọc mạch mẫu rồi nạp ví dụ cần học. Ví dụ thay các linh kiện và dây hiện tại bằng mạch của ví dụ, đồng bộ 2D/3D và bắt đầu mô phỏng. Xem code và các kết nối sau khi nạp để hiểu mạch.</dd></div>
                <div><dt>Code</dt><dd>Chọn bo mạch cần lập trình ở đầu bảng. Mỗi bo mạch có phần code riêng. Chọn C++ (.ino) hoặc Python (.py), sửa code rồi bấm Nạp & Chạy. Khi báo lỗi cú pháp, sửa dòng được báo và nạp lại.</dd></div>
                <div><dt>Mẫu / + Thư viện</dt><dd>Mẫu thay code của bo mạch bằng chương trình mẫu đã chọn. + Thư viện chèn dòng khai báo hoặc import. Hãy chọn code phù hợp với đúng chân bạn đã nối trên mạch.</dd></div>
                <div><dt>main.py / sketch.ino</dt><dd>Hiển thị trình viết code. Cỡ chữ code bo mạch giúp tăng giảm chữ; phím Tab chèn khoảng trắng. diagram.json cho xem mô tả linh kiện và dây của mạch hiện tại.</dd></div>
              </dl>
              <div className="wb-guide-tip"><Code2 size={18} aria-hidden="true" /><p><b>Code và dây phải khớp nhau.</b> Ví dụ <code>analogWrite(6, 128)</code> điều khiển GPIO6 với khoảng 50% mức PWM. LED chỉ phản ứng nếu chân A nối GPIO6 và chân C nối GND.</p></div>
              <h4>Màn hình nối tiếp (Serial Monitor)</h4>
              <p>Xem thông báo chương trình, dữ liệu đo và lỗi ở cuối Lab. <b>Tạm dừng đọc</b> giữ phần nhật ký đang xem, không dừng mạch; bấm lại để tiếp tục cập nhật. <b>Xóa log</b> chỉ xóa nhật ký. Ô gửi lệnh chuyển nội dung tới chương trình mô phỏng; lệnh có tác dụng khi code hỗ trợ xử lý lệnh đó.</p>
            </section>

            <section data-guide-section="signals">
              <SectionTitle eyebrow="06 · HIỂU KẾT QUẢ">Đọc hoạt ảnh & tín hiệu</SectionTitle>
              <div className="wb-guide-card-grid">
                <article className="wb-guide-card"><Play size={20} aria-hidden="true" /><h4>Điều gì đang chuyển động?</h4><ul><li><b>LED:</b> sáng/tắt theo chân điều khiển; PWM thay đổi độ sáng; code tạo xung làm LED nhấp nháy.</li><li><b>Servo:</b> cánh tay quay đến góc được code đặt.</li><li><b>Động cơ / quạt:</b> quay theo tốc độ và chiều của tín hiệu điều khiển được hỗ trợ.</li><li><b>OLED:</b> hiển thị nội dung được chương trình gửi khi đủ nguồn và đúng chân dữ liệu.</li><li><b>Buzzer:</b> có vòng sóng khi được kích; tiếng còn phụ thuộc nút Âm thanh.</li><li><b>Relay:</b> tiếp điểm chuyển khi cuộn điều khiển được kích.</li></ul></article>
                <article className="wb-guide-card"><Cable size={20} aria-hidden="true" /><h4>Nhìn vào chân và dây</h4><ul><li>Rê chuột lên chân hoặc chọn linh kiện để xem tên chân.</li><li><b>HIGH:</b> chân đang ở mức cao. <b>LOW:</b> chân đang ở mức thấp. <b>PWM:</b> phần trăm mức điều khiển.</li><li>Chân HIGH có điểm nhấn xanh; PWM có điểm nhấn vàng. Nhãn và phần trăm giúp bạn kiểm tra chính xác.</li><li>Xung sáng chạy dọc dây cho biết đường dây đang mang tín hiệu trong mô phỏng.</li><li>Dải trạng thái dưới bàn ghi giá trị từng linh kiện; mục Điều khiển ở bảng bên phải ghi bo mạch và chân đang điều khiển nó.</li></ul></article>
              </div>
              <p className="wb-guide-muted">Mỗi họ linh kiện phản hồi theo các tín hiệu mà Lab hỗ trợ. Mô hình của một chip phức tạp không đồng nghĩa mọi thư viện và giao thức của chip đó đều đã được mô phỏng.</p>
            </section>

            <section data-guide-section="help">
              <SectionTitle eyebrow="07 · KIỂM TRA NHANH">Khi mạch chưa hoạt động</SectionTitle>
              <dl className="wb-guide-controls">
                <div><dt>LED hoặc quạt không chạy</dt><dd>Kiểm tra nút Chạy, code đã nạp, chân điều khiển và đường GND. Với module quạt hoặc servo, kiểm tra thêm VCC. Xem trạng thái chân ở bảng thông tin để biết code có đang phát tín hiệu không.</dd></div>
                <div><dt>OLED trống hoặc báo NO I2C DATA</dt><dd>Kiểm tra VCC/GND và cả SDA/SCL. Hai chân này phải trùng khai báo trong code; mạch nhiệt độ mặc định dùng SDA = GPIO0, SCL = GPIO3.</dd></div>
                <div><dt>Còi có tín hiệu nhưng không nghe tiếng</dt><dd>Bấm Âm thanh để chuyển sang Bật, kiểm tra âm lượng trình duyệt/máy tính. Đổi nhiệt độ vượt ngưỡng báo động nếu đang dùng mạch nhiệt độ mặc định.</dd></div>
                <div><dt>Không chọn được chân nhỏ</dt><dd>Chọn linh kiện rồi bấm Cận cảnh, hoặc chuyển 2D Sơ đồ. Bạn cũng có thể nối bằng các nút tên chân ở bảng thông tin.</dd></div>
                <div><dt>Kéo chuột nhưng linh kiện không đi</dt><dd>Kéo thường xoay camera. Giữ Shift hoặc bật Di chuyển để kéo linh kiện; khi cần chỉnh mịn, chọn linh kiện và dùng các phím mũi tên trong chế độ Di chuyển.</dd></div>
              </dl>
              <button type="button" className="wb-guide-finish" onClick={onClose}><CheckCircle2 size={17} aria-hidden="true" />Đã hiểu, trở lại bàn mạch</button>
            </section>
          </div>
        </div>
      </div>
    </dialog>
  );
});
