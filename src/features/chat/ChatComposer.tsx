import React, { useEffect, useRef, useState } from 'react';
import {
  Paperclip,
  Smile,
  Send,
  X,
  Edit2,
  Reply,
  FileText,
  Lock,
  Loader2,
} from 'lucide-react';
import { ALLOWED_UPLOAD_EXTENSIONS, chatApi, validateClientUploadFile } from './chatApi';
import { AuthorizedImage } from './AuthorizedImage';
import type { ChatAttachment, ChatMessage } from './types';

interface ChatComposerProps {
  roomId: string;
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
  '👍', '❤️', '🔥', '👏', '😂', '🎉', '💡', '✅',
  '📚', '✏️', '🧮', '🔬', '💻', '🏆', '🙏', '🤝',
  '😊', '🤔', '😎', '🥳', '💯', '⚡', '✨', '🚀',
];

export const ChatComposer: React.FC<ChatComposerProps> = ({
  roomId,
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
        className="px-3 sm:px-4 py-3 border-t"
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border)',
        }}
      >
        <div
          className="max-w-4xl mx-auto px-4 py-3 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/30"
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
      className="relative z-20 px-3 sm:px-4 pb-3 pt-2 border-t"
      style={{
        backgroundColor: 'var(--chat-surface)',
        borderColor: 'var(--chat-border)',
      }}
    >
      <div
        className="max-w-4xl mx-auto rounded-2xl border focus-within:border-[#F97316] transition relative"
        style={{
          backgroundColor: 'var(--chat-bg)',
          borderColor: 'var(--chat-border)',
        }}
      >
        {replyingTo && (
          <div
            className="px-3.5 py-2 border-b flex items-center justify-between text-xs"
            style={{ borderColor: 'var(--chat-border)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Reply className="w-4 h-4 text-[#F97316] shrink-0" />
              <div className="border-l-2 border-[#F97316] pl-2 min-w-0">
                <p className="font-bold text-[#F97316] truncate">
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
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {editingMessage && (
          <div
            className="px-3.5 py-2 border-b flex items-center justify-between text-xs"
            style={{ borderColor: 'var(--chat-border)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Edit2 className="w-4 h-4 text-[#F97316] shrink-0" />
              <div className="border-l-2 border-[#F97316] pl-2 min-w-0">
                <p className="font-bold text-[#F97316]">Đang chỉnh sửa tin nhắn</p>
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
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {attachment && (
          <div
            className="px-3.5 py-2 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--chat-border)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {attachment.kind === 'image' ? (
                <AuthorizedImage
                  src={attachment.url}
                  alt={attachment.name}
                  className="w-11 h-11 object-cover rounded-xl border"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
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
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              title="Bỏ tệp đính kèm"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {showEmojiPicker && (
          <div
            className="absolute bottom-full right-0 mb-2 w-64 rounded-2xl border shadow-xl p-2.5 grid grid-cols-6 gap-1.5 z-30"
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

        <div className="px-2.5 py-2 flex items-end gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_UPLOAD_EXTENSIONS.join(',')}
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading || Boolean(editingMessage)}
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition shrink-0 cursor-pointer disabled:opacity-40"
            style={{ color: 'var(--chat-sub)' }}
            title="Đính kèm ảnh (jpg/png/webp) hoặc tài liệu (pdf/docx/xlsx/pptx/txt) <= 10MB"
            aria-label="Đính kèm tệp"
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#F97316]" />
            ) : (
              <Paperclip className="w-5 h-5" />
            )}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter xuống dòng)"
            className="flex-1 bg-transparent text-sm focus:outline-none resize-none max-h-32 py-1.5 select-text"
          />

          <button
            type="button"
            onClick={() => setShowEmojiPicker((v) => !v)}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition shrink-0 cursor-pointer"
            style={{ color: showEmojiPicker ? 'var(--chat-accent)' : 'var(--chat-sub)' }}
            title="Chèn biểu tượng cảm xúc"
            aria-label="Chèn biểu tượng"
          >
            <Smile className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={sending || uploading || (!text.trim() && !attachment)}
            onClick={() => void handleSend()}
            className="chat-send-btn w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title="Gửi tin nhắn"
            aria-label="Gửi tin nhắn"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
