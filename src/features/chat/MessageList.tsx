import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, MessageCircle } from 'lucide-react';
import { MessageBubble } from './MessageBubble';
import type { ChatMessage, ChatRoom, ChatUser } from './types';

interface MessageListProps {
  messages: ChatMessage[];
  room: ChatRoom;
  currentUser: ChatUser;
  canPin: boolean;
  canModerateRemove: boolean;
  isInputLocked: boolean;
  onReply: (message: ChatMessage) => void;
  onEdit: (message: ChatMessage) => void;
  onDelete: (messageId: string) => void;
  onReact: (messageId: string, emoji: string) => void;
  onPin: (messageId: string) => void;
  onReport: (message: ChatMessage) => void;
  onOpenImage: (url: string, name?: string) => void;
  searchFilter?: string;
  messageLayout: 'discord' | 'bubble';
  jumpTargetId?: string | null;
  onJumpComplete?: () => void;
}

const GROUP_WINDOW_MS = 5 * 60 * 1000;

export const MessageList: React.FC<MessageListProps> = ({
  messages,
  room,
  currentUser,
  canPin,
  canModerateRemove,
  isInputLocked,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPin,
  onReport,
  onOpenImage,
  searchFilter = '',
  messageLayout,
  jumpTargetId,
  onJumpComplete,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - (el.scrollTop + el.clientHeight);
    setShowScrollBottom(distanceFromBottom > 140);
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior });
    setShowScrollBottom(false);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - (el.scrollTop + el.clientHeight) < 220;
    if (isNearBottom) {
      scrollToBottom('smooth');
    }
  }, [messages.length, room.id]);

  useEffect(() => {
    scrollToBottom('auto');
  }, [room.id]);

  const handleJumpToMessage = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-[#0068FF]');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-[#0068FF]');
      }, 1500);
    }
  };

  useEffect(() => {
    if (jumpTargetId) {
      handleJumpToMessage(jumpTargetId);
      onJumpComplete?.();
    }
  }, [jumpTargetId, onJumpComplete]);

  const filteredMessages = searchFilter.trim()
    ? messages.filter((m) => {
        const q = searchFilter.toLowerCase();
        return (
          m.text.toLowerCase().includes(q) ||
          (m.senderName || '').toLowerCase().includes(q) ||
          (m.attachment?.name || '').toLowerCase().includes(q)
        );
      })
    : messages;

  const formatDateLabel = (iso: string) => {
    const msgDate = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (msgDate.toDateString() === today.toDateString()) return 'Hôm nay';
    if (msgDate.toDateString() === yesterday.toDateString()) return 'Hôm qua';
    return msgDate.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: msgDate.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
    });
  };

  return (
    <div className="relative flex-1 overflow-hidden flex flex-col" style={{ backgroundColor: 'var(--chat-bg)' }}>
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto chat-scroll px-3 sm:px-5 py-4 flex flex-col"
      >
        {filteredMessages.length === 0 ? (
          <div className="my-auto text-center py-12">
            <div
              className="w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-3 text-[var(--chat-accent)] shadow-xs"
              style={{
                backgroundColor: 'var(--chat-surface)',
                borderColor: 'var(--chat-border)',
              }}
            >
              <MessageCircle className="w-7 h-7" />
            </div>
            <h3 className="font-display font-bold text-sm">
              {searchFilter ? 'Không tìm thấy tin nhắn phù hợp' : 'Chưa có tin nhắn nào'}
            </h3>
            <p className="text-xs mt-1 max-w-xs mx-auto" style={{ color: 'var(--chat-muted)' }}>
              {searchFilter
                ? 'Thử nhập từ khóa khác để tìm kiếm.'
                : 'Hãy gửi lời chào đầu tiên hoặc chia sẻ tài liệu học tập bên dưới.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col min-h-full justify-end">
            {filteredMessages.map((msg, index) => {
              const prevMsg = filteredMessages[index - 1];
              const nextMsg = filteredMessages[index + 1];
              const currentDateLabel = formatDateLabel(msg.createdAt);
              const prevDateLabel = prevMsg ? formatDateLabel(prevMsg.createdAt) : null;
              const nextDateLabel = nextMsg ? formatDateLabel(nextMsg.createdAt) : null;
              const isNewDay = currentDateLabel !== prevDateLabel;

              const currTs = new Date(msg.createdAt).getTime();
              const prevTs = prevMsg ? new Date(prevMsg.createdAt).getTime() : 0;
              const nextTs = nextMsg ? new Date(nextMsg.createdAt).getTime() : 0;

              const sameAsPrev =
                !isNewDay &&
                Boolean(prevMsg) &&
                !prevMsg.removedAt &&
                !msg.removedAt &&
                prevMsg.senderId === msg.senderId &&
                currTs - prevTs <= GROUP_WINDOW_MS;

              const sameAsNext =
                currentDateLabel === nextDateLabel &&
                Boolean(nextMsg) &&
                !nextMsg.removedAt &&
                !msg.removedAt &&
                nextMsg.senderId === msg.senderId &&
                nextTs - currTs <= GROUP_WINDOW_MS;

              return (
                <React.Fragment key={msg.id}>
                  {isNewDay && (
                    <div className="flex justify-center my-4 select-none">
                      <span
                        className="text-[11px] font-semibold px-3 py-1 rounded-full border shadow-2xs backdrop-blur-xs"
                        style={{
                          backgroundColor: 'var(--chat-surface)',
                          borderColor: 'var(--chat-border)',
                          color: 'var(--chat-muted)',
                        }}
                      >
                        {currentDateLabel}
                      </span>
                    </div>
                  )}

                  <MessageBubble
                    message={msg}
                    room={room}
                    currentUser={currentUser}
                    canPin={canPin}
                    canModerateRemove={canModerateRemove && msg.senderRole === 'student'}
                    isInputLocked={isInputLocked}
                    isFirstInGroup={!sameAsPrev}
                    isLastInGroup={!sameAsNext}
                    onReply={onReply}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onReact={onReact}
                    onPin={onPin}
                    onReport={onReport}
                    onOpenImage={onOpenImage}
                    onJumpToMessage={handleJumpToMessage}
                    messageLayout={messageLayout}
                  />
                </React.Fragment>
              );
            })}
            <div ref={bottomRef} className="h-1" />
          </div>
        )}
      </div>

      {showScrollBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom('smooth')}
          className="absolute right-4 bottom-4 z-20 w-10 h-10 rounded-full border shadow-lg flex items-center justify-center cursor-pointer hover:scale-105 transition"
          style={{
            backgroundColor: 'var(--chat-surface)',
            borderColor: 'var(--chat-border-strong)',
          }}
          title="Xuống tin nhắn mới nhất"
          aria-label="Xuống tin nhắn mới nhất"
        >
          <ArrowDown className="w-4 h-4 text-[var(--chat-accent)]" />
        </button>
      )}
    </div>
  );
};
