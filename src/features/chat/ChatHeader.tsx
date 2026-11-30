import React from 'react';
import {
  ArrowLeft,
  Search,
  Volume2,
  VolumeX,
  X,
  Users,
  GraduationCap,
  BookOpen,
  LayoutList,
  MessageCircle,
  Pin,
  Lock,
  Clock,
} from 'lucide-react';
import type { ChatRoom, ChatTypingState } from './types';
import { RoleBadge } from './RoleBadge';

interface ChatHeaderProps {
  room: ChatRoom;
  typingUser: ChatTypingState | null;
  canPin: boolean;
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
      className="sticky top-0 z-20 border-b px-3 sm:px-4 py-2.5 flex flex-col gap-2"
      style={{
        backgroundColor: 'var(--chat-surface)',
        borderColor: 'var(--chat-border)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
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
            className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden text-left cursor-pointer"
          >
            {isClass ? (
              <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
            ) : isStudy ? (
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
            ) : (
              <div className="relative w-9 h-9 rounded-full bg-[#F97316]/15 text-[#F97316] font-extrabold text-sm flex items-center justify-center shrink-0">
                {room.name.charAt(0).toUpperCase()}
                {room.partnerOnline && (
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--chat-surface)]" />
                )}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="font-display font-extrabold text-sm sm:text-[15px] truncate">
                  {room.name}
                </h2>
                {isDirect && room.partnerRole && <RoleBadge role={room.partnerRole} compact />}
                {isClass && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/35 shrink-0">
                    Lớp học
                  </span>
                )}
                {isStudy && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35 shrink-0">
                    Nhóm học tập
                  </span>
                )}
              </div>

              {typingUser && typingUser.isTyping ? (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F97316]">
                  <span className="truncate">{typingUser.fullName} đang nhập</span>
                  <span className="flex items-center gap-0.5 pt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] chat-typing-dot-1" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] chat-typing-dot-2" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] chat-typing-dot-3" />
                  </span>
                </div>
              ) : (
                <p className="text-[11px] truncate" style={{ color: 'var(--chat-muted)' }}>
                  {isDirect
                    ? room.partnerOnline
                      ? 'Trò chuyện 1-1 · Đang trực tuyến'
                      : 'Trò chuyện 1-1'
                    : `${room.memberIds.length} thành viên${
                        room.description ? ` · ${room.description}` : ''
                      }`}
                </p>
              )}
            </div>
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <div
            className="hidden 2xl:flex items-center rounded-xl border px-2.5 py-1.5 w-44 focus-within:w-56 transition-all"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
            }}
          >
            <input
              type="text"
              placeholder="Tìm tin nhắn..."
              value={searchInChatText}
              onChange={(e) => onSearchInChatChange(e.target.value)}
              className="w-full bg-transparent text-xs focus:outline-none"
            />
            {searchInChatText ? (
              <button
                type="button"
                onClick={() => onSearchInChatChange('')}
                className="ml-1 cursor-pointer"
                style={{ color: 'var(--chat-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <Search className="w-3.5 h-3.5 ml-1 shrink-0" style={{ color: 'var(--chat-muted)' }} />
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSearch}
            className="2xl:hidden p-2 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: isSearchOpen ? 'var(--chat-accent-soft)' : 'var(--chat-bg)',
              borderColor: isSearchOpen ? 'var(--chat-accent)' : 'var(--chat-border)',
            }}
            title="Tìm trong hội thoại"
            aria-label="Tìm trong hội thoại"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMessageLayout}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
            }}
            title="Đổi kiểu hiển thị tin nhắn"
          >
            {messageLayout === 'bubble' ? (
              <>
                <MessageCircle className="w-3.5 h-3.5 text-[#F97316]" />
                <span className="hidden 2xl:inline">Bong bóng</span>
              </>
            ) : (
              <>
                <LayoutList className="w-3.5 h-3.5 text-[#F97316]" />
                <span className="hidden 2xl:inline">Danh sách</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-2 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
            }}
            title={soundEnabled ? 'Tắt âm thanh chat' : 'Bật âm thanh chat'}
            aria-label="Âm thanh chat"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleDetails}
            className="p-2 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
            }}
            title="Chi tiết phòng & thành viên"
            aria-label="Chi tiết phòng"
          >
            <Users className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Compact Search Row */}
      {isSearchOpen && (
        <div
          className="2xl:hidden flex items-center gap-2 px-3 py-1.5 rounded-xl border"
          style={{
            backgroundColor: 'var(--chat-bg)',
            borderColor: 'var(--chat-border)',
          }}
        >
          <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--chat-muted)' }} />
          <input
            type="text"
            placeholder="Tìm tin nhắn trong phòng..."
            value={searchInChatText}
            onChange={(e) => onSearchInChatChange(e.target.value)}
            className="w-full bg-transparent text-xs focus:outline-none"
            autoFocus
          />
          {searchInChatText && (
            <button
              type="button"
              onClick={() => onSearchInChatChange('')}
              className="cursor-pointer"
              style={{ color: 'var(--chat-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Class Governance Notice Strip (Announcement Mode / Quiet Hours) */}
      {(announcementActive || quietActive) && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {announcementActive && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-700 dark:text-amber-300">
              <Lock className="w-3.5 h-3.5" />
              <span>Chế độ Chỉ giáo viên được nhắn đang bật</span>
            </span>
          )}
          {quietActive && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-300">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Đang trong giờ giới nghiêm ({room.quietHours?.start} – {room.quietHours?.end})
              </span>
            </span>
          )}
        </div>
      )}

      {/* Pinned Message Banner */}
      {room.pinnedMessage && !room.pinnedMessage.removedAt && (
        <div
          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--chat-bg)',
            borderColor: 'var(--chat-border)',
          }}
        >
          <button
            type="button"
            onClick={() => onJumpToMessage(room.pinnedMessage!.id)}
            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
          >
            <Pin className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
            <span className="font-bold text-[#F97316] shrink-0">Tin ghim:</span>
            <span className="truncate" style={{ color: 'var(--chat-sub)' }}>
              {room.pinnedMessage.text ||
                room.pinnedMessage.attachment?.name ||
                'Tin nhắn đã ghim'}
            </span>
          </button>
          {canPin && (
            <button
              type="button"
              onClick={onUnpinMessage}
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              title="Bỏ ghim tin nhắn"
              aria-label="Bỏ ghim tin nhắn"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </header>
  );
};
