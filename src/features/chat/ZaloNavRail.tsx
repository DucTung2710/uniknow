import React from 'react';
import {
  Camera,
  Contact2,
  MessageCircle,
  UserPlus,
  UsersRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChatAvatar } from './ChatAvatar';
import type { ChatUser } from './types';

export type ZaloNavSection = 'messages' | 'contacts';

interface ZaloNavRailProps {
  currentUser: ChatUser;
  activeSection: ZaloNavSection;
  totalUnread: number;
  pendingRequestsCount: number;
  soundEnabled: boolean;
  onSelectSection: (section: ZaloNavSection) => void;
  onOpenAvatarModal: () => void;
  onOpenAddFriend: () => void;
  onOpenCreateGroup: () => void;
  onToggleSound: () => void;
}

/** Zalo-inspired leftmost primary navigation rail (desktop 64px bar + mobile strip). */
export const ZaloNavRail: React.FC<ZaloNavRailProps> = ({
  currentUser,
  activeSection,
  totalUnread,
  pendingRequestsCount,
  soundEnabled,
  onSelectSection,
  onOpenAvatarModal,
  onOpenAddFriend,
  onOpenCreateGroup,
  onToggleSound,
}) => {
  const navBtnClass = (active: boolean) =>
    `relative w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
      active ? 'shadow-sm' : 'hover:bg-white/15'
    }`;

  return (
    <nav
      aria-label="Thanh điều hướng tin nhắn"
      className="hidden md:flex w-14 lg:w-16 h-full shrink-0 flex-col items-center justify-between py-3 border-r select-none"
      style={{
        backgroundColor: 'var(--chat-rail-bg)',
        borderColor: 'var(--chat-rail-border)',
        color: 'var(--chat-rail-ink)',
      }}
    >
      {/* Top: Personal Avatar & Primary Zalo Sections */}
      <div className="flex flex-col items-center gap-3 w-full">
        <button
          type="button"
          onClick={onOpenAvatarModal}
          title={`${currentUser.fullName} · Đổi ảnh đại diện`}
          aria-label="Đổi ảnh đại diện"
          className="relative group/avatar rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ChatAvatar
            name={currentUser.fullName}
            avatar={currentUser.avatar}
            sizeClass="w-11 h-11"
            textSizeClass="text-sm"
            isOnline
          />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-900/90 text-white border border-white/60 flex items-center justify-center opacity-90 group-hover/avatar:bg-[#0068FF] transition-colors">
            <Camera className="w-2.5 h-2.5" />
          </span>
        </button>

        <div className="w-8 h-px my-1 bg-white/15" />

        <button
          type="button"
          onClick={() => onSelectSection('messages')}
          className={navBtnClass(activeSection === 'messages')}
          style={{
            backgroundColor: activeSection === 'messages' ? 'var(--chat-rail-active)' : undefined,
            color: activeSection === 'messages' ? 'var(--chat-rail-ink)' : 'var(--chat-rail-muted)',
          }}
          title="Tin nhắn"
          aria-label="Tin nhắn"
          aria-current={activeSection === 'messages' ? 'page' : undefined}
        >
          <MessageCircle className="w-5 h-5" />
          {totalUnread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-bold flex items-center justify-center shadow">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('contacts')}
          className={navBtnClass(activeSection === 'contacts')}
          style={{
            backgroundColor: activeSection === 'contacts' ? 'var(--chat-rail-active)' : undefined,
            color: activeSection === 'contacts' ? 'var(--chat-rail-ink)' : 'var(--chat-rail-muted)',
          }}
          title="Danh bạ & Kết bạn"
          aria-label="Danh bạ và Kết bạn"
          aria-current={activeSection === 'contacts' ? 'page' : undefined}
        >
          <Contact2 className="w-5 h-5" />
          {pendingRequestsCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-bold flex items-center justify-center shadow">
              {pendingRequestsCount > 99 ? '99+' : pendingRequestsCount}
            </span>
          )}
        </button>
      </div>

      {/* Bottom Utilities */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onOpenAddFriend}
          className={navBtnClass(false)}
          style={{ color: 'var(--chat-rail-muted)' }}
          title="Thêm bạn bằng Mã kết bạn / MSHS"
          aria-label="Thêm bạn"
        >
          <UserPlus className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onOpenCreateGroup}
          className={navBtnClass(false)}
          style={{ color: 'var(--chat-rail-muted)' }}
          title="Tạo nhóm chat mới"
          aria-label="Tạo nhóm mới"
        >
          <UsersRound className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className={navBtnClass(false)}
          style={{ color: 'var(--chat-rail-muted)' }}
          title={soundEnabled ? 'Tắt âm thông báo' : 'Bật âm thông báo'}
          aria-label="Âm thanh tin nhắn"
        >
          {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-rose-300" />}
        </button>
      </div>
    </nav>
  );
};
