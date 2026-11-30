import React from 'react';
import { ShieldCheck, Lock, FileSpreadsheet, UserCheck, Database } from 'lucide-react';
import { UiverseGlassModal, UiverseMagicButton } from '../uiverse';
import { FptBrandBadge } from '../branding/FptBrandMark';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ isOpen, onClose }) => {
  return (
    <UiverseGlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="🛡️ Chính Sách Bảo Vệ Dữ Liệu Cá Nhân Học Sinh (Nghị định 13/2023/NĐ-CP)"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4 text-xs sm:text-sm text-[#3F3B36] dark:text-[#D4D4D8] leading-relaxed">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FED7AA] dark:border-[#F97316]/35">
          <FptBrandBadge label="TRƯỜNG PHỔ THÔNG FPT · TUÂN THỦ NĐ 13/2023/NĐ-CP" compact />
          <span className="font-mono text-[11px] font-bold text-[#059669] dark:text-[#34D399]">
            100% Học vụ · Phi thương mại
          </span>
        </div>

        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
          Hệ thống học tập &amp; khảo thí đẳng cấu <strong className="text-[#1C1917] dark:text-[#F4F4F5]">Deep Learning THPT</strong> cam kết bảo vệ dữ liệu cá nhân của Học sinh và Giáo viên theo đúng quy định tại{' '}
          <strong className="text-[#1C1917] dark:text-[#F4F4F5]">Nghị định số 13/2023/NĐ-CP</strong> của Chính phủ về bảo vệ dữ liệu cá nhân:
        </p>

        <div className="space-y-3">
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#F97316] dark:text-[#FB923C] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-display font-extrabold text-[#1C1917] dark:text-[#F4F4F5] text-xs sm:text-sm">
                1. Mục đích thu thập &amp; xử lý thuần học vụ phi thương mại
              </h4>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Hệ thống chỉ thu thập họ tên, email trường học, lớp/khối, lịch sử làm bài và điểm số nhằm phục vụ ôn luyện chuyên đề GDPT 2018, giao bài tập đẳng cấu và đánh giá năng lực học sinh. Tuyệt đối <strong>không chia sẻ, mua bán hoặc khai thác dữ liệu</strong> cho bên thứ ba hay mục đích quảng cáo thương mại.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-display font-extrabold text-[#1C1917] dark:text-[#F4F4F5] text-xs sm:text-sm">
                2. Mã hóa mật khẩu PBKDF2 &amp; lưu trữ nội bộ nhà trường
              </h4>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Mật khẩu tài khoản được băm một chiều chuẩn mật mã học <code className="font-mono font-semibold text-[#C2410C] dark:text-[#FDBA74]">PBKDF2-HMAC-SHA256</code> kèm muối ngẫu nhiên (Salt). Cơ sở dữ liệu học tập được lưu trữ cách ly trên hạ tầng máy chủ nội bộ nhà trường, kết nối mã hóa HTTPS/TLS và sao lưu dự phòng định kỳ có mã hóa AES-256.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex items-start gap-3">
            <Database className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-display font-extrabold text-[#1C1917] dark:text-[#F4F4F5] text-xs sm:text-sm">
                3. Thời hạn lưu trữ học bạ số &amp; chế độ Lưu trữ năm học cũ
              </h4>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Khi kết thúc năm học, lớp học cũ được chuyển sang chế độ <strong>Lưu trữ Chỉ đọc (Archive)</strong> để bảo toàn minh chứng điểm số; các tệp đính kèm tin nhắn thảo luận quá 180 ngày được tự động dọn dẹp nhằm tối ưu an toàn lưu trữ.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex items-start gap-3">
            <UserCheck className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-display font-extrabold text-[#1C1917] dark:text-[#F4F4F5] text-xs sm:text-sm">
                4. Quyền của Học sinh &amp; Phụ huynh đối với dữ liệu cá nhân
              </h4>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Theo Điều 9 Nghị định 13/2023/NĐ-CP, Học sinh và Phụ huynh có quyền <strong>xem, tra cứu, trích xuất lịch sử điểm số</strong> cá nhân, cũng như gửi yêu cầu <strong>chỉnh sửa thông tin, cấp lại quyền truy cập hoặc xóa dữ liệu tài khoản</strong> thông qua Giáo viên chủ nhiệm / Giáo viên bộ môn hoặc Ban Giám Hiệu (
                <code className="font-mono font-semibold text-[#C2410C] dark:text-[#FDBA74]">
                  quantri.deeplearning@thpt-fpt.edu.vn
                </code>
                ).
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6E0D4] dark:border-[#27272A]">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" />
            Cập nhật theo chuẩn an toàn thông tin học đường THPT
          </span>
          <UiverseMagicButton size="sm" onClick={onClose}>
            Đã hiểu &amp; Đóng
          </UiverseMagicButton>
        </div>
      </div>
    </UiverseGlassModal>
  );
};
