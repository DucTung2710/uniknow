import React, { useRef, useState } from 'react';
import { Camera, Check, Trash2, Upload, X } from 'lucide-react';

export interface AvatarPresetItem {
  id: string;
  label: string;
  bg: string;
  emoji: string;
}

export const AVATAR_PRESETS: AvatarPresetItem[] = [
  { id: 'preset:fox', label: 'Cáo Cam', bg: '#FFEDD5', emoji: '🦊' },
  { id: 'preset:owl', label: 'Cú Tri Thức', bg: '#DBEAFE', emoji: '🦉' },
  { id: 'preset:cat', label: 'Mèo Học Giả', bg: '#FCE7F3', emoji: '🐱' },
  { id: 'preset:rocket', label: 'Tên Lửa', bg: '#E0E7FF', emoji: '🚀' },
  { id: 'preset:star', label: 'Ngôi Sao', bg: '#FEF3C7', emoji: '⭐' },
  { id: 'preset:book', label: 'Sách Hay', bg: '#D1FAE5', emoji: '📚' },
];

interface ChatAvatarProps {
  name: string;
  avatar?: string;
  sizeClass?: string;
  textSizeClass?: string;
  isOnline?: boolean;
  tone?: 'orange' | 'emerald';
}

/** Shared rounded avatar renderer supporting uploaded data images, built-in presets, and initial fallback. */
export const ChatAvatar: React.FC<ChatAvatarProps> = ({
  name,
  avatar,
  sizeClass = 'w-8 h-8',
  textSizeClass = 'text-xs',
  isOnline,
  tone = 'orange',
}) => {
  const preset = avatar ? AVATAR_PRESETS.find((p) => p.id === avatar) : undefined;
  const isImage = Boolean(avatar && avatar.startsWith('data:image/'));
  const toneClass =
    tone === 'emerald'
      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
      : 'bg-[#F97316]/15 text-[#F97316]';

  return (
    <div className="relative shrink-0 inline-flex">
      {isImage ? (
        <img
          src={avatar}
          alt={name}
          className={`${sizeClass} rounded-full object-cover border border-[#E6E0D4] dark:border-[#3F3F46]`}
        />
      ) : preset ? (
        <div
          className={`${sizeClass} rounded-full flex items-center justify-center border border-black/10 dark:border-white/10 select-none ${textSizeClass}`}
          style={{ backgroundColor: preset.bg }}
          aria-label={name}
        >
          <span>{preset.emoji}</span>
        </div>
      ) : (
        <div
          className={`${sizeClass} ${toneClass} rounded-full font-extrabold ${textSizeClass} flex items-center justify-center select-none`}
        >
          {(name || 'U').charAt(0).toUpperCase()}
        </div>
      )}
      {isOnline && (
        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--chat-surface)]" />
      )}
    </div>
  );
};

async function cropSquareDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
      el.src = objectUrl;
    });

    const side = Math.min(img.width, img.height);
    const sx = Math.max(0, Math.floor((img.width - side) / 2));
    const sy = Math.max(0, Math.floor((img.height - side) / 2));

    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 192, 192);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface AvatarPickerModalProps {
  isOpen: boolean;
  currentName: string;
  currentAvatar?: string;
  onClose: () => void;
  onSave: (avatarUrl: string | null) => Promise<void>;
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  isOpen,
  currentName,
  currentAvatar,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<string | null>(currentAvatar || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Ảnh gốc tối đa 5MB.');
      return;
    }
    try {
      const dataUrl = await cropSquareDataUrl(file);
      setDraft(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xử lý được ảnh.');
    }
  };

  const handleSubmit = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave(draft);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu ảnh đại diện.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Thay đổi ảnh đại diện"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-2xl"
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#F97316]" />
            <h3 className="font-display font-extrabold text-base">Thay đổi ảnh đại diện</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-3 py-2">
          <ChatAvatar
            name={currentName}
            avatar={draft || undefined}
            sizeClass="w-24 h-24"
            textSizeClass="text-3xl"
          />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FDBA74] dark:border-[#F97316]/40 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:border-[#F97316] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Tải ảnh từ máy</span>
            </button>
            {draft && (
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold hover:border-rose-500 hover:text-rose-500 cursor-pointer"
                style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-sub)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Dùng chữ cái</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
            Hoặc chọn biểu tượng nhanh
          </div>
          <div className="grid grid-cols-6 gap-2">
            {AVATAR_PRESETS.map((p) => {
              const selected = draft === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDraft(p.id)}
                  title={p.label}
                  className={`h-11 rounded-xl border flex items-center justify-center text-xl cursor-pointer transition ${
                    selected
                      ? 'border-[#F97316] ring-2 ring-[#F97316]/30 scale-105'
                      : 'border-transparent hover:border-[#F97316]/60'
                  }`}
                  style={{ backgroundColor: p.bg }}
                >
                  {p.emoji}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-500">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--chat-border)' }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
            style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-sub)' }}
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="chat-send-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{saving ? 'Đang lưu...' : 'Lưu ảnh đại diện'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
