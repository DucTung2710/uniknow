import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Copy,
  CornerDownRight,
  Download,
  Edit2,
  FileText,
  Flag,
  MoreHorizontal,
  Pin,
  Reply,
  ShieldAlert,
  Smile,
  Trash2,
} from 'lucide-react';
import { AuthorizedImage } from './AuthorizedImage';
import { ChatAvatar } from './ChatAvatar';
import { RoleBadge } from './RoleBadge';
import { downloadAuthorizedAttachment } from './chatApi';
import type { ChatMessage, ChatRoom, ChatUser } from './types';

interface MessageBubbleProps {
  message: ChatMessage;
  room: ChatRoom;
  currentUser: ChatUser;
  canPin: boolean;
  canModerateRemove: boolean;
  isInputLocked: boolean;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  onReply: (message: ChatMessage) => void;
  onEdit: (message: ChatMessage) => void;
  onDelete: (messageId: string) => void;
  onReact: (messageId: string, emoji: string) => void;
  onPin: (messageId: string) => void;
  onReport: (message: ChatMessage) => void;
  onOpenImage: (url: string, name?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  messageLayout?: 'discord' | 'bubble';
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '👏', '🎉'];

/**
 * XSS-safe formatter: parses fenced ```code``` and inline `code` strictly into React JSX nodes.
 */
function renderSafeFormattedText(text: string) {
  if (!text) return null;
  const blockParts = text.split(/(```[\s\S]*?```)/g);
  return blockParts.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```') && part.length >= 6) {
      const codeContent = part.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
      return (
        <pre
          key={idx}
          className="chat-code-block my-1.5 p-2.5 rounded-xl text-xs overflow-x-auto select-text"
        >
          <code>{codeContent}</code>
        </pre>
      );
    }
    const inlineParts = part.split(/(`[^`]+`)/g);
    return (
      <React.Fragment key={idx}>
        {inlineParts.map((sub, subIdx) => {
          if (sub.startsWith('`') && sub.endsWith('`') && sub.length >= 2) {
            return (
              <code
                key={subIdx}
                className="chat-code-block px-1.5 py-0.5 mx-0.5 rounded-md text-[12px]"
              >
                {sub.slice(1, -1)}
              </code>
            );
          }
          return <span key={subIdx}>{sub}</span>;
        })}
      </React.Fragment>
    );
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  room,
  currentUser,
  canPin,
  canModerateRemove,
  isInputLocked,
  isFirstInGroup = true,
  isLastInGroup = true,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPin,
  onReport,
  onOpenImage,
  onJumpToMessage,
  messageLayout = 'bubble',
}) => {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const bubbleRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!actionsOpen && !showEmojiPicker) return;
    const handleOutsidePointer = (event: PointerEvent) => {
      if (bubbleRootRef.current && !bubbleRootRef.current.contains(event.target as Node)) {
        setActionsOpen(false);
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => document.removeEventListener('pointerdown', handleOutsidePointer);
  }, [actionsOpen, showEmojiPicker]);

  const isOutgoing = message.senderId === currentUser.id;
  const isRemoved = Boolean(message.removedAt);
  const isPinned = room.pinnedMessageId === message.id;

  const mentionsCurrentUser =
    !isRemoved &&
    (message.text.toLowerCase().includes(`@${currentUser.username.toLowerCase()}`) ||
      message.text.toLowerCase().includes(`@${currentUser.fullName.toLowerCase()}`));

  const timeString = new Date(message.createdAt).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleCopy = () => {
    if (!message.text || isRemoved) return;
    navigator.clipboard?.writeText(message.text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1400);
  };

  if (isRemoved) {
    return (
      <div
        id={`msg-${message.id}`}
        className={`flex my-1.5 ${isOutgoing ? 'justify-end' : 'justify-start'}`}
      >
        <div
          className="px-3.5 py-2 rounded-xl border text-xs italic flex items-center gap-2"
          style={{
            backgroundColor: 'var(--chat-surface-elevated)',
            borderColor: 'var(--chat-border)',
            color: 'var(--chat-muted)',
          }}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>{message.text || 'Tin nhắn đã bị giáo viên gỡ bỏ'}</span>
        </div>
      </div>
    );
  }

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([, userIds]) => userIds.length > 0
  );

  const canDeleteOrModerate =
    isOutgoing || (canModerateRemove && message.senderRole === 'student');
  const canEdit = isOutgoing && !isInputLocked;

  const toggleMobileActions = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActionsOpen((v) => !v);
    setShowEmojiPicker(false);
  };

  const mobileActionsTrigger = (
    <button
      type="button"
      onClick={toggleMobileActions}
      className="inline-flex sm:hidden [@media(hover:none)]:inline-flex items-center justify-center p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
      title="Thao tác tin nhắn"
      aria-label="Thao tác tin nhắn"
      aria-expanded={actionsOpen}
    >
      <MoreHorizontal className="w-3.5 h-3.5" />
    </button>
  );

  const actionToolbar = (
    <div
      className={`items-center gap-0.5 flex-wrap sm:flex-nowrap max-w-[calc(100vw-2.5rem)] rounded-xl border px-1 py-0.5 shadow-lg ${
        actionsOpen
          ? 'flex'
          : 'hidden group-hover/bubble:flex group-focus-within/bubble:flex'
      } ${
        messageLayout === 'discord'
          ? 'absolute -top-3 right-3 z-20'
          : `absolute -top-8 ${isOutgoing ? 'right-0' : 'left-0'} z-20`
      }`}
      style={{
        backgroundColor: 'var(--chat-surface)',
        borderColor: 'var(--chat-border-strong)',
      }}
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowEmojiPicker((v) => !v)}
          aria-label="Thả cảm xúc"
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          title="Thả cảm xúc"
        >
          <Smile className="w-3.5 h-3.5" />
        </button>
        {showEmojiPicker && (
          <div
            className="absolute bottom-8 left-0 flex items-center gap-1 border rounded-xl p-1.5 shadow-xl z-40"
            style={{
              backgroundColor: 'var(--chat-surface)',
              borderColor: 'var(--chat-border-strong)',
            }}
          >
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`Thả cảm xúc ${emoji}`}
                onClick={() => {
                  onReact(message.id, emoji);
                  setShowEmojiPicker(false);
                  setActionsOpen(false);
                }}
                className="p-1 hover:scale-125 transition text-sm rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          onReply(message);
          setActionsOpen(false);
        }}
        aria-label="Trả lời"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
        title="Trả lời"
      >
        <Reply className="w-3.5 h-3.5" />
      </button>

      {message.text && (
        <button
          type="button"
          onClick={() => {
            handleCopy();
            setActionsOpen(false);
          }}
          aria-label="Sao chép"
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          title="Sao chép"
        >
          {isCopied ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      {canPin && (
        <button
          type="button"
          onClick={() => {
            onPin(message.id);
            setActionsOpen(false);
          }}
          aria-label={isPinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
          className={`p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${
            isPinned ? 'text-[var(--chat-accent)]' : ''
          }`}
          title={isPinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
      )}

      {canEdit && (
        <button
          type="button"
          onClick={() => {
            onEdit(message);
            setActionsOpen(false);
          }}
          aria-label="Chỉnh sửa"
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          title="Chỉnh sửa"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      )}

      {canDeleteOrModerate && (
        <button
          type="button"
          onClick={() => {
            onDelete(message.id);
            setActionsOpen(false);
          }}
          aria-label={isOutgoing ? 'Xóa tin nhắn' : 'Gỡ tin nhắn học sinh'}
          className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 cursor-pointer"
          title={isOutgoing ? 'Xóa tin nhắn' : 'Gỡ tin nhắn học sinh'}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}

      {!isOutgoing && (
        <button
          type="button"
          onClick={() => {
            onReport(message);
            setActionsOpen(false);
          }}
          aria-label="Báo cáo tin nhắn"
          className="p-1.5 rounded-lg hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 cursor-pointer"
          title="Báo cáo tin nhắn"
        >
          <Flag className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const renderAttachment = () => {
    if (!message.attachment) return null;
    if (message.attachment.kind === 'image') {
      return (
        <div className="my-1">
          <AuthorizedImage
            src={message.attachment.url}
            alt={message.attachment.name}
            onClick={() => onOpenImage(message.attachment!.url, message.attachment!.name)}
            className="max-h-72 w-auto max-w-full object-cover rounded-xl border cursor-pointer hover:opacity-95 transition"
            style={{ borderColor: 'var(--chat-border)' }}
          />
        </div>
      );
    }

    return (
      <div
        className="my-1 p-2.5 max-w-sm rounded-xl border flex items-center gap-3"
        style={{
          backgroundColor: 'var(--chat-surface-elevated)',
          borderColor: 'var(--chat-border)',
          color: 'var(--chat-ink)',
        }}
      >
        <div className="w-9 h-9 rounded-lg bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold truncate">{message.attachment.name}</p>
          <p className="text-[10.5px] font-mono" style={{ color: 'var(--chat-muted)' }}>
            {formatBytes(message.attachment.size)}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            void downloadAuthorizedAttachment(message.attachment!.url, message.attachment!.name)
          }
          className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          title="Tải tệp xuống"
          aria-label={`Tải ${message.attachment.name}`}
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    );
  };

  const renderReactions = () => {
    if (reactionEntries.length === 0) return null;
    return (
      <div className={`flex flex-wrap gap-1 mt-1 ${isOutgoing ? 'justify-end' : 'justify-start'}`}>
        {reactionEntries.map(([emoji, userIds]) => {
          const reacted = userIds.includes(currentUser.id);
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact(message.id, emoji)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition cursor-pointer shadow-2xs ${
                reacted
                  ? 'border-[var(--chat-accent)] bg-[var(--chat-accent-soft)] font-bold'
                  : 'border-[var(--chat-border)] bg-[var(--chat-surface)] hover:border-[var(--chat-border-strong)]'
              }`}
            >
              <span>{emoji}</span>
              <span className="text-[10.5px] font-mono">{userIds.length}</span>
            </button>
          );
        })}
      </div>
    );
  };

  if (messageLayout === 'discord') {
    return (
      <div
        ref={bubbleRootRef}
        id={`msg-${message.id}`}
        className={`group/bubble relative px-3.5 py-2.5 my-1 rounded-xl border transition ${
          mentionsCurrentUser ? 'chat-mention-highlight' : ''
        }`}
        style={{
          backgroundColor: isOutgoing ? 'var(--chat-bubble-out)' : 'var(--chat-surface)',
          borderColor: isPinned
            ? 'var(--chat-accent)'
            : isOutgoing
            ? 'var(--chat-bubble-out-border)'
            : 'var(--chat-border)',
        }}
      >
        {message.replyTo && (
          <button
            type="button"
            onClick={() => onJumpToMessage?.(message.replyTo!.id)}
            className="flex items-center gap-1.5 text-xs mb-1.5 pl-2 cursor-pointer text-left max-w-full"
            style={{ color: 'var(--chat-muted)' }}
          >
            <CornerDownRight className="w-3.5 h-3.5 text-[var(--chat-accent)] shrink-0" />
            <span className="font-bold text-[var(--chat-accent)] shrink-0">
              {message.replyTo.senderName}:
            </span>
            <span className="truncate italic">{message.replyTo.text}</span>
          </button>
        )}

        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0">
            <ChatAvatar
              name={message.senderName || 'U'}
              avatar={message.senderAvatar}
              sizeClass="w-9 h-9"
              textSizeClass="text-xs"
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-0.5">
              <span className="font-bold text-sm">{message.senderName || 'Thành viên'}</span>
              {message.senderRole && <RoleBadge role={message.senderRole} compact />}
              <span className="text-[11px] font-mono" style={{ color: 'var(--chat-muted)' }}>
                {timeString}
              </span>
              {message.isEdited && (
                <span className="text-[10.5px] italic" style={{ color: 'var(--chat-muted)' }}>
                  (đã sửa)
                </span>
              )}
              {isPinned && <Pin className="w-3 h-3 text-[var(--chat-accent)]" />}
              {isOutgoing && <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />}
              <span className="ml-auto">{mobileActionsTrigger}</span>
            </div>

            {renderAttachment()}

            {message.text && (
              <div className="text-[13.5px] whitespace-pre-wrap leading-relaxed select-text break-words">
                {renderSafeFormattedText(message.text)}
              </div>
            )}

            {renderReactions()}
          </div>
        </div>

        {actionToolbar}
      </div>
    );
  }

  /* Zalo-style Grouped Message Card */
  const bubbleRadius = isOutgoing
    ? `${isFirstInGroup ? 'rounded-2xl' : 'rounded-2xl rounded-tr-md'} ${
        isLastInGroup ? '' : 'rounded-br-md'
      }`
    : `${isFirstInGroup ? 'rounded-2xl' : 'rounded-2xl rounded-tl-md'} ${
        isLastInGroup ? '' : 'rounded-bl-md'
      }`;

  return (
    <div
      ref={bubbleRootRef}
      id={`msg-${message.id}`}
      className={`group/bubble relative flex flex-col ${isLastInGroup ? 'mb-3' : 'mb-1'} ${
        isOutgoing ? 'items-end' : 'items-start'
      }`}
    >
      <div
        className={`flex items-start gap-2.5 max-w-[88%] sm:max-w-[76%] md:max-w-[66%] ${
          isOutgoing ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {!isOutgoing && (
          <div className="w-8 shrink-0 flex justify-center">
            {isFirstInGroup && (
              <ChatAvatar
                name={message.senderName || 'U'}
                avatar={message.senderAvatar}
                sizeClass="w-8 h-8"
                textSizeClass="text-xs"
              />
            )}
          </div>
        )}

        <div className="relative flex flex-col min-w-0">
          {!isOutgoing && isFirstInGroup && (
            <div className="flex items-center gap-1.5 flex-wrap mb-1 px-0.5">
              <span className="text-xs font-bold" style={{ color: 'var(--chat-sub)' }}>
                {message.senderName || 'Thành viên'}
              </span>
              {message.senderRole && <RoleBadge role={message.senderRole} compact />}
            </div>
          )}

          <div
            className={`relative px-3.5 py-2 border shadow-2xs text-sm break-words ${bubbleRadius} ${
              mentionsCurrentUser ? 'chat-mention-highlight' : ''
            }`}
            style={{
              backgroundColor: isOutgoing ? 'var(--chat-bubble-out)' : 'var(--chat-bubble-in)',
              color: isOutgoing ? 'var(--chat-bubble-out-ink)' : 'var(--chat-ink)',
              borderColor: isPinned
                ? 'var(--chat-accent)'
                : isOutgoing
                ? 'var(--chat-bubble-out-border)'
                : 'var(--chat-bubble-in-border)',
            }}
          >
            {message.replyTo && (
              <button
                type="button"
                onClick={() => onJumpToMessage?.(message.replyTo!.id)}
                className="w-full text-left mb-2 pl-2.5 py-1.5 pr-2.5 rounded-lg border-l-2 border-[var(--chat-accent)] bg-black/5 dark:bg-white/10 text-xs cursor-pointer"
              >
                <p className="font-bold text-[11px] text-[var(--chat-accent)] truncate">
                  {message.replyTo.senderName}
                </p>
                <p className="text-[11px] truncate opacity-80">{message.replyTo.text}</p>
              </button>
            )}

            {renderAttachment()}

            {message.text && (
              <div className="text-[13.5px] whitespace-pre-wrap leading-relaxed select-text">
                {renderSafeFormattedText(message.text)}
              </div>
            )}

            {isLastInGroup || isPinned || message.isEdited ? (
              <div
                className="flex items-center justify-end gap-1 text-[10px] tabular-nums mt-1 select-none"
                style={{
                  color: isOutgoing ? 'var(--chat-bubble-out-meta)' : 'var(--chat-muted)',
                }}
              >
                {isPinned && <Pin className="w-2.5 h-2.5 text-[var(--chat-accent)]" />}
                {message.isEdited && <span className="italic">đã sửa ·</span>}
                <span>{timeString}</span>
                {isOutgoing && isLastInGroup && (
                  <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                )}
                {mobileActionsTrigger}
              </div>
            ) : (
              <div
                className="flex sm:hidden [@media(hover:none)]:flex items-center justify-end mt-0.5 select-none"
                style={{
                  color: isOutgoing ? 'var(--chat-bubble-out-meta)' : 'var(--chat-muted)',
                }}
              >
                {mobileActionsTrigger}
              </div>
            )}
          </div>

          {renderReactions()}
          {actionToolbar}
        </div>
      </div>
    </div>
  );
};
