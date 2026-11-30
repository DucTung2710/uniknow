import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  Clock,
  Contact2,
  GraduationCap,
  KeyRound,
  Lock,
  MessageCircle,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { ChatAvatar } from './ChatAvatar';
import { FriendStatusControl } from './FriendCodeSection';
import { RoleBadge } from './RoleBadge';
import type { ContactsCategory } from './ContactsWorkspace';
import type { ZaloNavSection } from './ZaloNavRail';
import type { ChatFriendRequest, ChatRoom, ChatUser, SidebarFilter } from './types';

interface SidebarProps {
  currentUser: ChatUser;
  navSection: ZaloNavSection;
  contactsCategory: ContactsCategory;
  rooms: ChatRoom[];
  users: ChatUser[];
  friends: string[];
  friendRequests: ChatFriendRequest[];
  activeRoomId: string | null;
  filter: SidebarFilter;
  onSelectNavSection: (section: ZaloNavSection) => void;
  onSelectContactsCategory: (category: ContactsCategory) => void;
  onFilterChange: (next: SidebarFilter) => void;
  onSelectRoom: (roomId: string) => void;
  onStartDirectMessage: (targetUser: ChatUser) => void;
  onSendFriendRequest: (targetUser: ChatUser) => void;
  onRespondFriendRequest: (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    partnerName?: string
  ) => void;
  onOpenAddFriend: () => void;
  onOpenCreateGroup: () => void;
  onOpenAvatarModal: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const MESSAGE_TABS: { id: Exclude<SidebarFilter, 'friends'>; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'class', label: 'Lớp' },
  { id: 'study', label: 'Nhóm' },
  { id: 'direct', label: '1-1' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  navSection,
  contactsCategory,
  rooms,
  users,
  friends,
  friendRequests,
  activeRoomId,
  filter,
  onSelectNavSection,
  onSelectContactsCategory,
  onFilterChange,
  onSelectRoom,
  onStartDirectMessage,
  onSendFriendRequest,
  onRespondFriendRequest,
  onOpenAddFriend,
  onOpenCreateGroup,
  onOpenAvatarModal,
  isOpenMobile,
  onCloseMobile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const effectiveMessageTab: Exclude<SidebarFilter, 'friends'> =
    filter === 'friends' ? 'all' : filter;

  const friendIdSet = useMemo(() => new Set(friends), [friends]);
  const incomingRequests = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.toUserId === currentUser.id),
    [friendRequests, currentUser.id]
  );
  const outgoingRequestByUserId = useMemo(() => {
    const map = new Map<string, ChatFriendRequest>();
    for (const r of friendRequests) {
      if (r.status === 'pending' && r.fromUserId === currentUser.id) map.set(r.toUserId, r);
    }
    return map;
  }, [friendRequests, currentUser.id]);
  const incomingRequestByUserId = useMemo(() => {
    const map = new Map<string, ChatFriendRequest>();
    for (const r of incomingRequests) map.set(r.fromUserId, r);
    return map;
  }, [incomingRequests]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((room) => {
      if (effectiveMessageTab === 'class' && !(room.kind === 'group' && room.groupType === 'class')) {
        return false;
      }
      if (effectiveMessageTab === 'study' && !(room.kind === 'group' && room.groupType === 'study')) {
        return false;
      }
      if (effectiveMessageTab === 'direct' && room.kind !== 'direct') {
        return false;
      }
      if (!q) return true;
      return (
        room.name.toLowerCase().includes(q) ||
        (room.description || '').toLowerCase().includes(q) ||
        (room.lastMessage?.text || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, effectiveMessageTab, searchQuery]);

  const matchingUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return users.filter(
      (u) =>
        u.id !== currentUser.id &&
        (u.fullName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          (u.className || '').toLowerCase().includes(q) ||
          (u.friendCode || '').toLowerCase().includes(q) ||
          (u.schoolStudentCode || '').toLowerCase().includes(q))
    );
  }, [users, currentUser.id, searchQuery]);

  const unreadCountsByTab = useMemo(() => {
    const counts: Record<Exclude<SidebarFilter, 'friends'>, number> = {
      all: 0,
      class: 0,
      study: 0,
      direct: 0,
    };
    for (const r of rooms) {
      const c = r.unreadCount || 0;
      counts.all += c;
      if (r.kind === 'direct') counts.direct += c;
      else if (r.groupType === 'class') counts.class += c;
      else counts.study += c;
    }
    return counts;
  }, [rooms]);

  const formatTime = (iso?: string) => {
    if (!iso) return '';
    const date = new Date(iso);
    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();
    if (isToday) {
      return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  };

  return (
    <>
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/50 md:hidden backdrop-blur-xs"
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-[276px] lg:w-[300px] max-w-[88vw] h-full border-r flex flex-col shrink-0 transition-transform duration-200 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border)',
        }}
      >
        {/* Mobile Mini Account + Rail Switcher */}
        <div
          className="md:hidden px-3 py-2.5 border-b flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--chat-rail-bg)',
            borderColor: 'var(--chat-rail-border)',
            color: 'var(--chat-rail-ink)',
          }}
        >
          <button
            type="button"
            onClick={onOpenAvatarModal}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <ChatAvatar name={currentUser.fullName} avatar={currentUser.avatar} sizeClass="w-8 h-8" isOnline />
            <span className="text-xs font-bold truncate">{currentUser.fullName}</span>
            <Camera className="w-3.5 h-3.5 opacity-80 shrink-0" />
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onSelectNavSection('messages')}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                navSection === 'messages' ? 'bg-white/25' : 'opacity-75'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectNavSection('contacts')}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                navSection === 'contacts' ? 'bg-white/25' : 'opacity-75'
              }`}
            >
              <Contact2 className="w-3.5 h-3.5" />
              <span>Bạn bè</span>
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              aria-label="Đóng thanh bên"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Zalo Top Search Bar + Quick Add Friend & Create Group Icons (64px height) */}
        <div
          className="h-16 px-3 border-b flex items-center gap-2 shrink-0"
          style={{ borderColor: 'var(--chat-border)' }}
        >
          <div
            className="flex-1 h-9 flex items-center gap-2 px-3 rounded-lg border focus-within:border-[var(--chat-accent)] transition min-w-0"
            style={{
              backgroundColor: 'var(--chat-surface-elevated)',
              borderColor: 'var(--chat-border)',
            }}
          >
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--chat-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm"
              className="w-full bg-transparent text-xs focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer"
                style={{ color: 'var(--chat-muted)' }}
                aria-label="Xóa tìm kiếm"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAddFriend}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition shrink-0 cursor-pointer"
            style={{ color: 'var(--chat-sub)' }}
            title="Thêm bạn bằng Mã kết bạn / MSHS"
            aria-label="Thêm bạn"
          >
            <UserPlus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenCreateGroup}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition shrink-0 cursor-pointer"
            style={{ color: 'var(--chat-sub)' }}
            title="Tạo nhóm chat"
            aria-label="Tạo nhóm chat"
          >
            <UsersRound className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1: Messages Conversation List */}
        {navSection === 'messages' ? (
          <>
            {/* Zalo Underline Sub-tabs */}
            <div
              className="px-3 flex items-center gap-1 border-b shrink-0"
              style={{ borderColor: 'var(--chat-border)' }}
              role="tablist"
              aria-label="Phân loại cuộc trò chuyện"
            >
              {MESSAGE_TABS.map((tab) => {
                const active = effectiveMessageTab === tab.id;
                const badgeCount = unreadCountsByTab[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onFilterChange(tab.id)}
                    className={`relative py-2.5 px-2.5 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                      active ? 'text-[var(--chat-accent)] font-bold' : 'hover:opacity-90'
                    }`}
                    style={!active ? { color: 'var(--chat-muted)' } : undefined}
                  >
                    <span>{tab.label}</span>
                    {badgeCount > 0 && (
                      <span className="min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-mono font-bold flex items-center justify-center">
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                    {active && (
                      <span className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-[var(--chat-accent)]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto chat-scroll py-1.5">
              {/* Quick People Match when typing in Search */}
              {searchQuery.trim().length > 0 && (
                <div className="px-2 pb-2 mb-1 border-b space-y-1" style={{ borderColor: 'var(--chat-border)' }}>
                  <p className="px-2 py-1 text-[10.5px] font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
                    Thành viên khớp ({matchingUsers.length})
                  </p>
                  {matchingUsers.slice(0, 6).map((u) => (
                    <div
                      key={u.id}
                      className="px-2 py-1.5 rounded-xl flex items-center justify-between gap-2 hover:bg-black/5 dark:hover:bg-white/5 transition"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onStartDirectMessage(u);
                          setSearchQuery('');
                          onCloseMobile();
                        }}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <ChatAvatar name={u.fullName} avatar={u.avatar} sizeClass="w-9 h-9" isOnline={u.isOnline} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold truncate">{u.fullName}</span>
                            <RoleBadge role={u.role} compact />
                          </div>
                          <span className="text-[10.5px] truncate block" style={{ color: 'var(--chat-muted)' }}>
                            @{u.username}
                            {u.friendCode ? ` · ${u.friendCode}` : ''}
                          </span>
                        </div>
                      </button>
                      <FriendStatusControl
                        targetUser={u}
                        isFriend={friendIdSet.has(u.id)}
                        incomingReq={incomingRequestByUserId.get(u.id)}
                        outgoingReq={outgoingRequestByUserId.get(u.id)}
                        onStartDirectMessage={(target) => {
                          onStartDirectMessage(target);
                          setSearchQuery('');
                          onCloseMobile();
                        }}
                        onSendFriendRequest={onSendFriendRequest}
                        onRespondFriendRequest={onRespondFriendRequest}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Room Rows */}
              {filteredRooms.length === 0 ? (
                <div className="text-center py-12 px-5">
                  <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-40 text-[var(--chat-accent)]" />
                  <p className="text-xs font-semibold" style={{ color: 'var(--chat-sub)' }}>
                    Không có cuộc trò chuyện nào
                  </p>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--chat-muted)' }}>
                    Nhấn biểu tượng thêm bạn hoặc tạo nhóm ở phía trên để bắt đầu.
                  </p>
                </div>
              ) : (
                filteredRooms.map((room) => {
                  const isActive = room.id === activeRoomId;
                  const unread = room.unreadCount || 0;
                  const isClass = room.kind === 'group' && room.groupType === 'class';
                  const isStudy = room.kind === 'group' && room.groupType === 'study';

                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        onSelectRoom(room.id);
                        onCloseMobile();
                      }}
                      className={`relative w-full px-3 py-2.5 flex items-center gap-3 text-left transition cursor-pointer ${
                        isActive ? '' : 'hover:bg-black/[0.035] dark:hover:bg-white/[0.04]'
                      }`}
                      style={{
                        backgroundColor: isActive ? 'var(--chat-active-row)' : undefined,
                      }}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--chat-accent)]" />
                      )}

                      <div className="relative shrink-0">
                        {isClass ? (
                          <div className="w-11 h-11 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                            <GraduationCap className="w-5 h-5" />
                          </div>
                        ) : isStudy ? (
                          <div className="w-11 h-11 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <BookOpen className="w-5 h-5" />
                          </div>
                        ) : (
                          <ChatAvatar
                            name={room.name}
                            avatar={room.partnerAvatar}
                            sizeClass="w-11 h-11"
                            textSizeClass="text-sm"
                            isOnline={room.kind === 'direct' && room.partnerOnline}
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`text-[13.5px] truncate ${unread > 0 ? 'font-bold' : 'font-semibold'}`}>
                              {room.name}
                            </span>
                            {room.kind === 'direct' && room.partnerRole && (
                              <RoleBadge role={room.partnerRole} compact />
                            )}
                          </div>
                          <span
                            className="text-[10.5px] tabular-nums shrink-0"
                            style={{ color: 'var(--chat-muted)' }}
                          >
                            {formatTime(room.lastMessage?.createdAt || room.updatedAt)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-xs truncate ${unread > 0 ? 'font-semibold' : ''}`}
                            style={{ color: unread > 0 ? 'var(--chat-ink)' : 'var(--chat-muted)' }}
                          >
                            {room.lastMessage
                              ? room.lastMessage.removedAt
                                ? room.lastMessage.text
                                : `${
                                    room.lastMessage.senderId === currentUser.id
                                      ? 'Bạn'
                                      : room.lastMessage.senderName || 'Thành viên'
                                  }: ${
                                    room.lastMessage.text ||
                                    (room.lastMessage.attachment ? `📎 ${room.lastMessage.attachment.name}` : '')
                                  }`
                              : room.description || `${room.memberIds.length} thành viên`}
                          </p>

                          <div className="flex items-center gap-1 shrink-0">
                            {isClass && (room.announcementOnly || room.announcementMode) && (
                              <Lock className="w-3 h-3 text-amber-500" />
                            )}
                            {isClass && room.quietHoursActive && (
                              <Clock className="w-3 h-3 text-rose-500" />
                            )}
                            {unread > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                                {unread > 99 ? '99+' : unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        ) : (
          /* Section 2: Zalo Contacts Categories Navigation */
          <div className="flex-1 flex flex-col justify-between overflow-y-auto chat-scroll py-2">
            <div className="space-y-0.5">
              {(
                [
                  {
                    id: 'friends' as const,
                    label: 'Danh sách bạn bè',
                    icon: Users,
                    count: friends.length,
                    highlight: false,
                  },
                  {
                    id: 'requests' as const,
                    label: 'Lời mời kết bạn',
                    icon: UserCheck,
                    count: incomingRequests.length,
                    highlight: incomingRequests.length > 0,
                  },
                  {
                    id: 'discover' as const,
                    label: 'Tìm bạn bằng Mã & Lớp',
                    icon: KeyRound,
                    count: undefined,
                    highlight: false,
                  },
                ]
              ).map((item) => {
                const Icon = item.icon;
                const active = contactsCategory === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectContactsCategory(item.id);
                      onCloseMobile();
                    }}
                    className={`relative w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                      active ? '' : 'hover:bg-black/[0.035] dark:hover:bg-white/[0.04]'
                    }`}
                    style={{ backgroundColor: active ? 'var(--chat-active-row)' : undefined }}
                  >
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--chat-accent)]" />
                    )}
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: active ? 'var(--chat-accent)' : 'var(--chat-sub)' }}
                      />
                      <span className={`text-xs truncate ${active ? 'font-bold text-[var(--chat-accent)]' : 'font-semibold'}`}>
                        {item.label}
                      </span>
                    </div>
                    {item.count !== undefined && (
                      <span
                        className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10.5px] font-mono font-bold flex items-center justify-center ${
                          item.highlight
                            ? 'bg-rose-500 text-white'
                            : 'bg-black/5 dark:bg-white/10'
                        }`}
                        style={!item.highlight ? { color: 'var(--chat-muted)' } : undefined}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="m-3 p-3 rounded-xl border space-y-1" style={{ borderColor: 'var(--chat-border)', backgroundColor: 'var(--chat-surface-elevated)' }}>
              <p className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
                Mã kết bạn của bạn
              </p>
              <p className="font-mono text-xs font-extrabold text-[var(--chat-accent)] select-all">
                {currentUser.friendCode || 'Đang cấp'}
              </p>
              {currentUser.schoolStudentCode && (
                <p className="font-mono text-[11px]" style={{ color: 'var(--chat-sub)' }}>
                  MSHS: {currentUser.schoolStudentCode}
                </p>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
