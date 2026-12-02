import React, { useState } from 'react';
import { X, Download, ZoomIn, ZoomOut, RotateCw } from 'lucide-react';
import { AuthorizedImage } from './AuthorizedImage';
import { downloadAuthorizedAttachment } from './chatApi';

interface ImageViewerModalProps {
  imageUrl: string;
  imageName?: string;
  onClose: () => void;
}

export const ImageViewerModal: React.FC<ImageViewerModalProps> = ({
  imageUrl,
  imageName = 'image.png',
  onClose,
}) => {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);

  const handleDownload = async () => {
    try {
      await downloadAuthorizedAttachment(imageUrl, imageName);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-between p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh phóng to"
    >
      <div className="w-full max-w-4xl flex items-center justify-between text-white py-2.5 px-4 rounded-2xl bg-zinc-900/90 border border-white/15 shadow-2xl">
        <span className="text-xs sm:text-sm font-semibold truncate max-w-md font-mono">
          {imageName}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(s + 0.25, 3))}
            aria-label="Phóng to"
            className="p-2 rounded-xl hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
            title="Phóng to"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(s - 0.25, 0.5))}
            aria-label="Thu nhỏ"
            className="p-2 rounded-xl hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
            title="Thu nhỏ"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="Xoay 90°"
            className="p-2 rounded-xl hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
            title="Xoay 90°"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Tải ảnh gốc"
            className="p-2 rounded-xl hover:bg-emerald-500/20 text-emerald-400 transition cursor-pointer"
            title="Tải ảnh gốc"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem ảnh"
            className="p-2 rounded-xl hover:bg-rose-500/20 text-zinc-300 hover:text-rose-400 transition ml-1 cursor-pointer"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        className="flex-1 w-full flex items-center justify-center overflow-hidden cursor-zoom-out"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            transform: `scale(${scale}) rotate(${rotation}deg)`,
            transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <AuthorizedImage
            src={imageUrl}
            alt={imageName}
            className="max-h-[78vh] max-w-[90vw] object-contain rounded-xl shadow-2xl border border-white/10 select-none"
          />
        </div>
      </div>

      <div className="text-xs text-zinc-400 pb-1">Nhấn ra ngoài để đóng trình xem ảnh</div>
    </div>
  );
};
