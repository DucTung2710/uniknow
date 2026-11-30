import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  GraduationCap,
  LayoutList,
  Lock,
  MessageCircle,
  PanelRight,
  Pin,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ChatAvatar } from './ChatAvatar';
import { RoleBadge } from './RoleBadge';
import type { ChatRoom, ChatTypingState } from './types';

interface ChatHeaderProps {
  room: ChatRoom;
  typingUser: ChatTypingState | null;
  canPin: boolean;
  isDetailsOpen: boolean;
  onOpenMobileSidebar: () => void;
  onToggleSearch: () => void;
  isSearchOpen: boolean;
  searchInChatText: string;
  onSearchInChatChange: (text: string) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onToggleDetails: () => void;
  messageLayout: 'discord' | 'bubble';
  onToggleMessageLayout: () => void;
  onJumpToMessage: (messageId: string) => void;
  onUnpinMessage: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  room,
  typingUser,
  canPin,
  isDetailsOpen,
  onOpenMobileSidebar,
  onToggleSearch,
  isSearchOpen,
  searchInChatText,
  onSearchInChatChange,
  soundEnabled,
  onToggleSound,
  onToggleDetails,
  messageLayout,
  onToggleMessageLayout,
  onJumpToMessage,
  onUnpinMessage,
}) => {
  const isClass = room.kind === 'group' && room.groupType === 'class';
  const isStudy = room.kind === 'group' && room.groupType === 'study';
  const isDirect = room.kind === 'direct';
  const announcementActive = isClass && Boolean(room.announcementOnly || room.announcementMode);
  const quietActive = isClass && Boolean(room.quietHoursActive);

  return (
    <header
      className="sticky top-0 z-20 border-b flex flex-col shrink-0"
      style={{
        backgroundColor: 'var(--chat-surface)',
        borderColor: 'var(--chat-border)',
      }}
    >
      {/* Top 64px Header Bar */}
      <div className="h-16 px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-2 -ml-1 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            title="Mở danh sách hội thoại"
            aria-label="Mở danh sách hội thoại"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onToggleDetails}
            className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden text-left cursor-pointer group"
          >
            {isClass ? (
              <div className="w-10 h-10 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
            ) : isStudy ? (
              <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
            ) : (
              <ChatAvatar
                name={room.name}
                avatar={room.partnerAvatar}
                sizeClass="w-10 h-10"
                textSizeClass="text-sm"
                isOnline={room.partnerOnline}
              />
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="font-display font-bold text-sm sm:text-[15.5px] truncate group-hover:text-[var(--chat-accent)] transition-colors">
                  {room.name}
                </h2>
                {isDirect && room.partnerRole && <RoleBadge role={room.partnerRole} compact />}
                {isClass && (
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/12 text-blue-600 dark:text-blue-300 border border-blue-500/25 shrink-0">
                    Lớp học
                  </span>
                )}
                {isStudy && (
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                    Nhóm học
                  </span>
                )}
              </div>

              {typingUser && typingUser.isTyping ? (
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--chat-accent)]">
                  <span className="truncate">{typingUser.fullName} đang soạn tin</span>
                  <span className="flex items-center gap-0.5 pt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--chat-accent)] chat-typing-dot-1" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--chat-accent)] chat-typing-dot-2" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--chat-accent)] chat-typing-dot-3" />
                  </span>
                </div>
              ) : (
                <p className="text-[11.5px] truncate" style={{ color: 'var(--chat-muted)' }}>
                  {isDirect
                    ? room.partnerOnline
                      ? 'Vừa mới truy cập · Đang trực tuyến'
                      : 'Trò chuyện 1-1'
                    : `${room.memberIds.length} thành viên${
                        room.description ? ` · ${room.description}` : ''
                      }`}
                </p>
              )}
            </div>
          </button>
        </div>

        {/* Right Icon Controls (Zalo crisp utility cluster) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleSearch}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
            style={{
              backgroundColor: isSearchOpen ? 'var(--chat-accent-soft)' : undefined,
              color: isSearchOpen ? 'var(--chat-accent)' : 'var(--chat-sub)',
            }}
            title="Tìm kiếm tin nhắn trong hội thoại"
            aria-label="Tìm tin nhắn"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMessageLayout}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
            style={{ color: 'var(--chat-sub)' }}
            title="Chuyển kiểu hiển thị Bong bóng / Danh sách"
          >
            {messageLayout === 'bubble' ? (
              <>
                <MessageCircle className="w-4 h-4 text-[var(--chat-accent)]" />
                <span className="hidden 2xl:inline">Zalo</span>
              </>
            ) : (
              <>
                <LayoutList className="w-4 h-4 text-[var(--chat-accent)]" />
                <span className="hidden 2xl:inline">Danh sách</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh chat' : 'Bật âm thanh chat'}
            aria-label="Âm thanh chat"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-500" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleDetails}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
            style={{
              backgroundColor: isDetailsOpen ? 'var(--chat-accent-soft)' : undefined,
              color: isDetailsOpen ? 'var(--chat-accent)' : 'var(--chat-sub)',
            }}
            title="Thông tin hội thoại"
            aria-label="Thông tin hội thoại"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {isSearchOpen && (
        <div
          className="px-4 py-2 border-t flex items-center gap-2"
          style={{
            backgroundColor: 'var(--chat-surface-elevated)',
            borderColor: 'var(--chat-border)',
          }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--chat-muted)' }} />
          <input
            type="text"
            placeholder="Nhập từ khóa để lọc tin nhắn trong hội thoại..."
            value={searchInChatText}
            onChange={(e) => onSearchInChatChange(e.target.value)}
            className="w-full bg-transparent text-xs focus:outline-none"
            autoFocus
          />
          {searchInChatText && (
            <button
              type="button"
              onClick={() => onSearchInChatChange('')}
              className="text-xs font-semibold hover:underline cursor-pointer shrink-0"
              style={{ color: 'var(--chat-muted)' }}
            >
              Xóa
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSearch}
            className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Đóng tìm kiếm"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Class Governance Notice Strip */}
      {(announcementActive || quietActive) && (
        <div
          className="px-4 py-1.5 border-t flex flex-wrap items-center gap-2 text-[11px] font-semibold"
          style={{
            backgroundColor: 'var(--chat-surface-elevated)',
            borderColor: 'var(--chat-border)',
          }}
        >
          {announcementActive && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-600 dark:text-amber-300">
              <Lock className="w-3 h-3" />
              <span>Chỉ giáo viên được nhắn trong lớp này</span>
            </span>
          )}
          {quietActive && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-300">
              <Clock className="w-3 h-3" />
              <span>
                Giờ giới nghiêm ({room.quietHours?.start} – {room.quietHours?.end})
              </span>
            </span>
          )}
        </div>
      )}

      {/* Zalo-style Compact Pinned Message Strip */}
      {room.pinnedMessage && !room.pinnedMessage.removedAt && (
        <div
          className="px-4 py-2 border-t flex items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor: 'var(--chat-surface)',
            borderColor: 'var(--chat-border)',
          }}
        >
          <button
            type="button"
            onClick={() => onJumpToMessage(room.pinnedMessage!.id)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
          >
            <div className="w-6 h-6 rounded-md bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] flex items-center justify-center shrink-0">
              <Pin className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex items-center gap-1.5">
              <span className="font-bold text-[var(--chat-accent)] shrink-0">Tin ghim:</span>
              <span className="truncate group-hover:underline" style={{ color: 'var(--chat-sub)' }}>
                {room.pinnedMessage.text ||
                  room.pinnedMessage.attachment?.name ||
                  'Tin nhắn đã ghim'}
              </span>
            </div>
          </button>
          {canPin && (
            <button
              type="button"
              onClick={onUnpinMessage}
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              title="Bỏ ghim tin nhắn"
              aria-label="Bỏ ghim tin nhắn"
            >
              <X className="w-3.5 h-3.5" style={{ color: 'var(--chat-muted)' }} />
            </button>
          )}
        </div>
      )}
    </header>
  );
};
