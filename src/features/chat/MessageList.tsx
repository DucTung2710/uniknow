import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, MessageCircle } from 'lucide-react';
import type { ChatMessage, ChatRoom, ChatUser } from './types';
import { MessageBubble } from './MessageBubble';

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
      el.classList.add('ring-2', 'ring-[#F97316]');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-[#F97316]');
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
              className="w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-3 text-[#F97316]"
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
                : 'Hãy gửi tin nhắn đầu tiên hoặc đính kèm tài liệu học tập bên dưới!'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col min-h-full justify-end">
            {filteredMessages.map((msg, index) => {
              const prevMsg = filteredMessages[index - 1];
              const currentDateLabel = formatDateLabel(msg.createdAt);
              const prevDateLabel = prevMsg ? formatDateLabel(prevMsg.createdAt) : null;
              const isNewDay = currentDateLabel !== prevDateLabel;

              return (
                <React.Fragment key={msg.id}>
                  {isNewDay && (
                    <div className="flex items-center gap-3 my-3.5 select-none">
                      <div className="flex-1 h-px" style={{ backgroundColor: 'var(--chat-border)' }} />
                      <span
                        className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--chat-surface)',
                          borderColor: 'var(--chat-border)',
                          color: 'var(--chat-muted)',
                        }}
                      >
                        {currentDateLabel}
                      </span>
                      <div className="flex-1 h-px" style={{ backgroundColor: 'var(--chat-border)' }} />
                    </div>
                  )}

                  <MessageBubble
                    message={msg}
                    room={room}
                    currentUser={currentUser}
                    canPin={canPin}
                    canModerateRemove={canModerateRemove && msg.senderRole === 'student'}
                    isInputLocked={isInputLocked}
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
          className="absolute right-4 bottom-4 z-20 w-10 h-10 rounded-full border shadow-lg flex items-center justify-center cursor-pointer"
          style={{
            backgroundColor: 'var(--chat-surface)',
            borderColor: 'var(--chat-border-strong)',
          }}
          title="Xuống tin nhắn mới nhất"
          aria-label="Xuống tin nhắn mới nhất"
        >
          <ArrowDown className="w-4 h-4 text-[#F97316]" />
        </button>
      )}
    </div>
  );
};
