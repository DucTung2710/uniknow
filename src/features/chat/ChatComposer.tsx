import React, { useEffect, useRef, useState } from 'react';
import {
  Edit2,
  FileText,
  Loader2,
  Lock,
  Paperclip,
  Reply,
  Send,
  Smile,
  X,
} from 'lucide-react';
import { AuthorizedImage } from './AuthorizedImage';
import { ALLOWED_UPLOAD_EXTENSIONS, chatApi, validateClientUploadFile } from './chatApi';
import type { ChatAttachment, ChatMessage } from './types';

interface ChatComposerProps {
  roomId: string;
  roomName?: string;
  lockReason: string | null;
  onSendMessage: (
    text: string,
    attachmentId?: string,
    replyToId?: string
  ) => Promise<void>;
  onEditMessage: (messageId: string, newText: string) => Promise<void>;
  replyingTo: ChatMessage | null;
  onCancelReply: () => void;
  editingMessage: ChatMessage | null;
  onCancelEdit: () => void;
  onTyping: () => void;
  onStopTyping: () => void;
  onError: (msg: string) => void;
}

const EMOJI_GRID = [
  '👍', '❤️', '😂', '😮', '😢', '🔥', '👏', '🎉',
  '💡', '✅', '📚', '✏️', '🧮', '🔬', '💻', '🏆',
  '🙏', '🤝', '😊', '🤔', '😎', '🥳', '💯', '🚀',
];

export const ChatComposer: React.FC<ChatComposerProps> = ({
  roomId,
  roomName,
  lockReason,
  onSendMessage,
  onEditMessage,
  replyingTo,
  onCancelReply,
  editingMessage,
  onCancelEdit,
  onTyping,
  onStopTyping,
  onError,
}) => {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isLocked = Boolean(lockReason);

  useEffect(() => {
    setAttachment(null);
    setShowEmojiPicker(false);
  }, [roomId]);

  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.text);
      textareaRef.current?.focus();
    }
  }, [editingMessage]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 130)}px`;
    }
  }, [text]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    if (!isLocked) {
      onTyping();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        onStopTyping();
      }, 1200);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isLocked) return;

    const validationError = validateClientUploadFile(file);
    if (validationError) {
      onError(validationError);
      return;
    }

    setUploading(true);
    try {
      const res = await chatApi.uploadAttachment(roomId, file);
      setAttachment(res.attachment);
      setShowEmojiPicker(false);
      textareaRef.current?.focus();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Không thể tải tệp lên.');
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async () => {
    if (isLocked || sending || uploading) return;
    const trimmed = text.trim();
    if (!trimmed && !attachment) return;

    setSending(true);
    try {
      if (editingMessage) {
        await onEditMessage(editingMessage.id, trimmed);
        onCancelEdit();
      } else {
        await onSendMessage(trimmed, attachment?.id, replyingTo?.id);
        if (replyingTo) onCancelReply();
      }
      setText('');
      setAttachment(null);
      setShowEmojiPicker(false);
      onStopTyping();
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  if (isLocked) {
    return (
      <div
        className="px-4 py-3 border-t shrink-0"
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border)',
        }}
      >
        <div
          className="px-4 py-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/30"
          role="status"
        >
          <Lock className="w-4 h-4 shrink-0" />
          <span>{lockReason}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative z-20 border-t shrink-0"
      style={{
        backgroundColor: 'var(--chat-surface)',
        borderColor: 'var(--chat-border)',
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_UPLOAD_EXTENSIONS.join(',')}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Tier 1: Zalo Action Toolbar Bar */}
      <div
        className="px-3 sm:px-4 h-10 border-b flex items-center justify-between gap-2 relative"
        style={{ borderColor: 'var(--chat-border)' }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={uploading || Boolean(editingMessage)}
            onClick={() => fileInputRef.current?.click()}
            className="w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center transition cursor-pointer disabled:opacity-40"
            style={{ color: 'var(--chat-sub)' }}
            title="Đính kèm ảnh hoặc tài liệu (<= 10MB)"
            aria-label="Đính kèm tệp"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[var(--chat-accent)]" />
            ) : (
              <Paperclip className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowEmojiPicker((v) => !v)}
            className="w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
            style={{ color: showEmojiPicker ? 'var(--chat-accent)' : 'var(--chat-sub)' }}
            title="Chèn biểu tượng cảm xúc"
            aria-label="Chèn biểu tượng"
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>

        <span className="hidden lg:inline text-[11px]" style={{ color: 'var(--chat-muted)' }}>
          Enter để gửi · Shift + Enter xuống dòng
        </span>

        {showEmojiPicker && (
          <div
            className="absolute bottom-full left-3 mb-2 w-64 rounded-2xl border shadow-xl p-2.5 grid grid-cols-6 gap-1.5 z-30"
            style={{
              backgroundColor: 'var(--chat-surface)',
              borderColor: 'var(--chat-border-strong)',
            }}
          >
            {EMOJI_GRID.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  setText((prev) => prev + em);
                  textareaRef.current?.focus();
                }}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-lg hover:scale-110 transition cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Optional Reply / Edit / Attachment Strip */}
      {replyingTo && (
        <div
          className="px-4 py-2 border-b flex items-center justify-between text-xs"
          style={{
            backgroundColor: 'var(--chat-surface-elevated)',
            borderColor: 'var(--chat-border)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Reply className="w-4 h-4 text-[var(--chat-accent)] shrink-0" />
            <div className="border-l-2 border-[var(--chat-accent)] pl-2 min-w-0">
              <p className="font-bold text-[var(--chat-accent)] truncate">
                Trả lời {replyingTo.senderName || 'Thành viên'}
              </p>
              <p className="truncate" style={{ color: 'var(--chat-muted)' }}>
                {replyingTo.text || replyingTo.attachment?.name || 'Tệp đính kèm'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="Hủy trả lời"
            className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {editingMessage && (
        <div
          className="px-4 py-2 border-b flex items-center justify-between text-xs"
          style={{
            backgroundColor: 'var(--chat-surface-elevated)',
            borderColor: 'var(--chat-border)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Edit2 className="w-4 h-4 text-[var(--chat-accent)] shrink-0" />
            <div className="border-l-2 border-[var(--chat-accent)] pl-2 min-w-0">
              <p className="font-bold text-[var(--chat-accent)]">Đang chỉnh sửa tin nhắn</p>
              <p className="truncate" style={{ color: 'var(--chat-muted)' }}>
                {editingMessage.text}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onCancelEdit();
              setText('');
            }}
            aria-label="Hủy chỉnh sửa"
            className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {attachment && (
        <div
          className="px-4 py-2 border-b flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--chat-surface-elevated)',
            borderColor: 'var(--chat-border)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {attachment.kind === 'image' ? (
              <AuthorizedImage
                src={attachment.url}
                alt={attachment.name}
                className="w-11 h-11 object-cover rounded-xl border"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate max-w-xs">{attachment.name}</p>
              <p className="text-[10.5px] font-mono" style={{ color: 'var(--chat-muted)' }}>
                {(attachment.size / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="Bỏ tệp đính kèm"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            title="Bỏ tệp đính kèm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tier 2: Text Input & Zalo Blue Send Button */}
      <div className="px-3 sm:px-4 py-2.5 flex items-end gap-2">
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={`Nhập @, tin nhắn tới ${roomName || 'cuộc trò chuyện'}...`}
          className="flex-1 bg-transparent text-sm focus:outline-none resize-none max-h-32 py-1.5 select-text"
        />

        <button
          type="button"
          disabled={sending || uploading || (!text.trim() && !attachment)}
          onClick={() => void handleSend()}
          className="chat-send-btn h-9 px-3.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          title="Gửi tin nhắn"
          aria-label="Gửi tin nhắn"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span className="hidden sm:inline">Gửi</span>
        </button>
      </div>
    </div>
  );
};
