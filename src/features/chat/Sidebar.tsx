import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  Plus,
  GraduationCap,
  BookOpen,
  MessageCircle,
  Lock,
  Clock,
  UserPlus,
  UserCheck,
  UserMinus,
  Check,
  Camera,
  Copy,
  KeyRound,
} from 'lucide-react';
import type { ChatFriendRequest, ChatRoom, ChatUser, SidebarFilter } from './types';
import { RoleBadge } from './RoleBadge';
import { ChatAvatar } from './ChatAvatar';
import { chatApi } from './chatApi';

interface SidebarProps {
  currentUser: ChatUser;
  rooms: ChatRoom[];
  users: ChatUser[];
  friends: string[];
  friendRequests: ChatFriendRequest[];
  activeRoomId: string | null;
  filter: SidebarFilter;
  onFilterChange: (next: SidebarFilter) => void;
  onSelectRoom: (roomId: string) => void;
  onStartDirectMessage: (targetUser: ChatUser) => void;
  onSendFriendRequest: (targetUser: ChatUser) => void;
  onRespondFriendRequest: (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    partnerName?: string
  ) => void;
  onRemoveFriend: (targetUser: ChatUser) => void;
  onOpenCreateGroup: () => void;
  onOpenAvatarModal: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const FILTER_TABS: { id: SidebarFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'class', label: 'Lớp' },
  { id: 'study', label: 'Nhóm' },
  { id: 'direct', label: '1-1' },
  { id: 'friends', label: 'Kết bạn' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  rooms,
  users,
  friends,
  friendRequests,
  activeRoomId,
  filter,
  onFilterChange,
  onSelectRoom,
  onStartDirectMessage,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onOpenCreateGroup,
  onOpenAvatarModal,
  isOpenMobile,
  onCloseMobile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showPeoplePicker, setShowPeoplePicker] = useState(false);
  const [codeQuery, setCodeQuery] = useState('');
  const [codeLookupLoading, setCodeLookupLoading] = useState(false);
  const [codeLookupError, setCodeLookupError] = useState('');
  const [codeLookupResult, setCodeLookupResult] = useState<ChatUser | null>(null);
  const [copiedMyCode, setCopiedMyCode] = useState(false);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((room) => {
      if (filter === 'class' && !(room.kind === 'group' && room.groupType === 'class')) {
        return false;
      }
      if (filter === 'study' && !(room.kind === 'group' && room.groupType === 'study')) {
        return false;
      }
      if (filter === 'direct' && room.kind !== 'direct') {
        return false;
      }
      if (!q) return true;
      return (
        room.name.toLowerCase().includes(q) ||
        (room.description || '').toLowerCase().includes(q) ||
        (room.lastMessage?.text || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, filter, searchQuery]);

  const directoryUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter(
      (u) =>
        u.id !== currentUser.id &&
        (!q ||
          u.fullName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          (u.className || '').toLowerCase().includes(q) ||
          (u.friendCode || '').toLowerCase().includes(q) ||
          (u.schoolStudentCode || '').toLowerCase().includes(q))
    );
  }, [users, currentUser.id, searchQuery]);

  const handleLookupByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeQuery.trim().toUpperCase();
    setCodeLookupError('');
    setCodeLookupResult(null);
    if (!clean) {
      setCodeLookupError('Vui lòng nhập mã kết bạn hoặc mã số học sinh.');
      return;
    }
    setCodeLookupLoading(true);
    try {
      const res = await chatApi.lookupFriendByCode(clean);
      setCodeLookupResult(res.user);
    } catch (err) {
      setCodeLookupError(err instanceof Error ? err.message : 'Không tìm thấy tài khoản.');
    } finally {
      setCodeLookupLoading(false);
    }
  };

  const handleCopyMyCode = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedMyCode(true);
      setTimeout(() => setCopiedMyCode(false), 1800);
    } catch {}
  };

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

  const friendIdSet = useMemo(() => new Set(friends), [friends]);
  const incomingRequests = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.toUserId === currentUser.id),
    [friendRequests, currentUser.id]
  );
  const outgoingRequestByUserId = useMemo(() => {
    const map = new Map<string, ChatFriendRequest>();
    for (const r of friendRequests) {
      if (r.status === 'pending' && r.fromUserId === currentUser.id) {
        map.set(r.toUserId, r);
      }
    }
    return map;
  }, [friendRequests, currentUser.id]);
  const incomingRequestByUserId = useMemo(() => {
    const map = new Map<string, ChatFriendRequest>();
    for (const r of incomingRequests) {
      map.set(r.fromUserId, r);
    }
    return map;
  }, [incomingRequests]);

  const unreadCountsByTab = useMemo(() => {
    const counts: Record<SidebarFilter, number> = {
      all: 0,
      class: 0,
      study: 0,
      direct: 0,
      friends: incomingRequests.length,
    };
    for (const r of rooms) {
      const c = r.unreadCount || 0;
      counts.all += c;
      if (r.kind === 'direct') counts.direct += c;
      else if (r.groupType === 'class') counts.class += c;
      else counts.study += c;
    }
    return counts;
  }, [rooms, incomingRequests.length]);

  return (
    <>
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/50 md:hidden backdrop-blur-xs"
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-[310px] sm:w-[328px] max-w-[88vw] h-full border-r flex flex-col shrink-0 transition-transform duration-200 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border)',
        }}
      >
        {/* Top Header + Actions */}
        <div className="p-3.5 border-b space-y-3" style={{ borderColor: 'var(--chat-border)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onOpenAvatarModal}
                title="Thay đổi ảnh đại diện"
                aria-label="Thay đổi ảnh đại diện"
                className="relative group/avatar shrink-0 rounded-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              >
                <ChatAvatar
                  name={currentUser.fullName}
                  avatar={currentUser.avatar}
                  sizeClass="w-10 h-10"
                  textSizeClass="text-sm"
                  isOnline
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#1C1917] dark:bg-[#27272A] text-white border border-white dark:border-[#3F3F46] flex items-center justify-center shadow-xs group-hover/avatar:bg-[#F97316] transition-colors">
                  <Camera className="w-2.5 h-2.5" />
                </span>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display font-extrabold text-sm truncate">Tin nhắn nội bộ</h2>
                  <RoleBadge role={currentUser.role} compact />
                </div>
                <div className="flex items-center gap-2 text-[11px] truncate mt-0.5" style={{ color: 'var(--chat-muted)' }}>
                  <span>{users.filter((u) => u.isOnline).length} trực tuyến</span>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={onOpenAvatarModal}
                    className="text-[#EA580C] dark:text-[#FB923C] font-semibold hover:underline cursor-pointer"
                  >
                    Đổi ảnh đại diện
                  </button>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowPeoplePicker((v) => !v)}
                className="p-2 rounded-xl border text-xs font-semibold hover:border-[#F97316] transition cursor-pointer"
                style={{
                  backgroundColor: showPeoplePicker
                    ? 'var(--chat-accent-soft)'
                    : 'var(--chat-bg)',
                  borderColor: showPeoplePicker ? 'var(--chat-accent)' : 'var(--chat-border)',
                  color: showPeoplePicker ? 'var(--chat-accent)' : 'var(--chat-ink)',
                }}
                title="Nhắn 1-1 mới"
                aria-label="Nhắn 1-1 mới"
              >
                <UserPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenCreateGroup}
                className="chat-send-btn px-2.5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="Tạo nhóm mới"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tạo nhóm</span>
              </button>
            </div>
          </div>

          {/* Search */}
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl border focus-within:border-[#F97316] transition"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
            }}
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--chat-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm cuộc trò chuyện hoặc thành viên..."
              className="w-full bg-transparent text-xs focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs cursor-pointer"
                style={{ color: 'var(--chat-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 5 Filter Tabs: Tất cả | Lớp | Nhóm | 1-1 | Kết bạn */}
          <div
            className="grid grid-cols-5 gap-1 p-1 rounded-xl border"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
            }}
            role="tablist"
            aria-label="Bộ lọc cuộc trò chuyện"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              const badgeCount = unreadCountsByTab[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onFilterChange(tab.id)}
                  className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                    active
                      ? 'bg-[#F97316] text-white shadow-xs'
                      : 'hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                  style={!active ? { color: 'var(--chat-sub)' } : undefined}
                >
                  <span className="truncate">{tab.label}</span>
                  {badgeCount > 0 && (
                    <span
                      className={`px-1 rounded-full text-[9px] font-mono ${
                        active ? 'bg-white/25 text-white' : 'bg-[#F97316] text-white'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Direct Message Quick Directory when toggled or searching */}
        {(showPeoplePicker || searchQuery.trim().length > 0) && (
          <div
            className="px-3 py-2.5 border-b max-h-52 overflow-y-auto chat-scroll space-y-1"
            style={{
              borderColor: 'var(--chat-border)',
              backgroundColor: 'var(--chat-bg)',
            }}
          >
            <div className="flex items-center justify-between px-1 mb-1">
              <span
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--chat-muted)' }}
              >
                Bắt đầu chat 1-1 ({directoryUsers.length})
              </span>
              {showPeoplePicker && (
                <button
                  type="button"
                  onClick={() => setShowPeoplePicker(false)}
                  className="text-[10px] font-semibold text-[#F97316] cursor-pointer"
                >
                  Thu gọn
                </button>
              )}
            </div>
            {directoryUsers.length === 0 ? (
              <p className="text-xs px-2 py-1" style={{ color: 'var(--chat-muted)' }}>
                Không tìm thấy thành viên phù hợp.
              </p>
            ) : (
              directoryUsers.map((u) => {
                const isFriend = friendIdSet.has(u.id);
                const outReq = outgoingRequestByUserId.get(u.id);
                const inReq = incomingRequestByUserId.get(u.id);
                return (
                  <div
                    key={u.id}
                    className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 hover:bg-black/5 dark:hover:bg-white/5 transition"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onStartDirectMessage(u);
                        setShowPeoplePicker(false);
                        setSearchQuery('');
                        onCloseMobile();
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <ChatAvatar
                        name={u.fullName}
                        avatar={u.avatar}
                        sizeClass="w-8 h-8"
                        isOnline={u.isOnline}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate">{u.fullName}</span>
                          <RoleBadge role={u.role} compact />
                        </div>
                        <span className="text-[10.5px]" style={{ color: 'var(--chat-muted)' }}>
                          @{u.username} {u.className ? `· ${u.className}` : ''}
                        </span>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {isFriend ? (
                        <span
                          title="Đã kết bạn"
                          className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                        </span>
                      ) : inReq ? (
                        <button
                          type="button"
                          onClick={() => onRespondFriendRequest(inReq.id, 'accept', u.fullName)}
                          title="Chấp nhận lời mời kết bạn"
                          className="p-1.5 rounded-lg bg-[#059669] text-white hover:bg-[#047857] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      ) : outReq ? (
                        <button
                          type="button"
                          onClick={() => onRespondFriendRequest(outReq.id, 'cancel', u.fullName)}
                          title="Thu hồi lời mời kết bạn"
                          className="px-1.5 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer"
                          style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-muted)' }}
                        >
                          Đã gửi
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSendFriendRequest(u)}
                          title={`Kết bạn với ${u.fullName}`}
                          aria-label={`Kết bạn với ${u.fullName}`}
                          className="p-1.5 rounded-lg border hover:border-[#F97316] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#F97316] cursor-pointer"
                          style={{ borderColor: 'var(--chat-border)' }}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onStartDirectMessage(u);
                          setShowPeoplePicker(false);
                          setSearchQuery('');
                          onCloseMobile();
                        }}
                        title={`Nhắn tin 1-1 với ${u.fullName}`}
                        aria-label={`Nhắn tin 1-1 với ${u.fullName}`}
                        className="p-1.5 rounded-lg text-[#F97316] hover:bg-[#F97316]/15 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Rooms List OR Kết bạn (Friends) Tab */}
        <div className="flex-1 overflow-y-auto chat-scroll p-2.5 space-y-3">
          {filter === 'friends' ? (
            <>
              {/* 0. My Unique Friend Code + School Student Code & Lookup By Code */}
              <div
                className="p-3 rounded-xl border space-y-2.5"
                style={{
                  backgroundColor: 'var(--chat-bg)',
                  borderColor: 'var(--chat-border)',
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#C2410C] dark:text-[#FB923C]">
                      <KeyRound className="w-3 h-3" />
                      Mã kết bạn của bạn (1 mã duy nhất)
                    </span>
                    {currentUser.friendCode && (
                      <button
                        type="button"
                        onClick={() => void handleCopyMyCode(currentUser.friendCode!)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#EA580C] dark:text-[#FB923C] hover:underline cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedMyCode ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FDBA74] dark:border-[#F97316]/35 font-mono text-xs font-extrabold text-[#C2410C] dark:text-[#FB923C]">
                      {currentUser.friendCode || 'Đang cấp'}
                    </span>
                    {currentUser.schoolStudentCode && (
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/30 font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400">
                        MSHS: {currentUser.schoolStudentCode}
                      </span>
                    )}
                  </div>
                </div>

                <form onSubmit={(e) => void handleLookupByCode(e)} className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={codeQuery}
                      onChange={(e) => {
                        setCodeQuery(e.target.value.toUpperCase());
                        if (codeLookupError) setCodeLookupError('');
                      }}
                      placeholder="Nhập mã kết bạn (UK-...) hoặc MSHS"
                      className="min-w-0 flex-1 h-8 px-2.5 rounded-lg border text-[11px] font-mono uppercase focus:outline-none focus:border-[#F97316]"
                      style={{
                        backgroundColor: 'var(--chat-surface)',
                        borderColor: 'var(--chat-border)',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={codeLookupLoading}
                      className="h-8 px-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {codeLookupLoading ? '...' : 'Tìm mã'}
                    </button>
                  </div>
                  {codeLookupError && (
                    <p className="text-[11px] text-rose-500 font-semibold">{codeLookupError}</p>
                  )}
                </form>

                {codeLookupResult && (
                  <div
                    className="p-2 rounded-lg border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--chat-surface)',
                      borderColor: 'var(--chat-border)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ChatAvatar
                        name={codeLookupResult.fullName}
                        avatar={codeLookupResult.avatar}
                        sizeClass="w-8 h-8"
                        isOnline={codeLookupResult.isOnline}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold truncate">{codeLookupResult.fullName}</span>
                          <RoleBadge role={codeLookupResult.role} compact />
                        </div>
                        <div className="text-[10px] font-mono truncate" style={{ color: 'var(--chat-muted)' }}>
                          {codeLookupResult.friendCode}
                          {codeLookupResult.schoolStudentCode
                            ? ` · MSHS ${codeLookupResult.schoolStudentCode}`
                            : ''}
                        </div>
                      </div>
                    </div>
                    {friendIdSet.has(codeLookupResult.id) ? (
                      <button
                        type="button"
                        onClick={() => onStartDirectMessage(codeLookupResult)}
                        className="px-2 py-1 rounded-lg bg-[#F97316]/15 text-[#F97316] text-[10.5px] font-bold shrink-0 cursor-pointer"
                      >
                        Nhắn tin
                      </button>
                    ) : incomingRequestByUserId.get(codeLookupResult.id) ? (
                      <button
                        type="button"
                        onClick={() =>
                          onRespondFriendRequest(
                            incomingRequestByUserId.get(codeLookupResult.id)!.id,
                            'accept',
                            codeLookupResult.fullName
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-[#059669] text-white text-[10.5px] font-bold shrink-0 cursor-pointer"
                      >
                        Đồng ý
                      </button>
                    ) : outgoingRequestByUserId.get(codeLookupResult.id) ? (
                      <button
                        type="button"
                        onClick={() =>
                          onRespondFriendRequest(
                            outgoingRequestByUserId.get(codeLookupResult.id)!.id,
                            'cancel',
                            codeLookupResult.fullName
                          )
                        }
                        className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold shrink-0 cursor-pointer"
                        style={{ borderColor: 'var(--chat-border)' }}
                      >
                        Đã gửi
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSendFriendRequest(codeLookupResult)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EA580C] text-white text-[10.5px] font-bold shrink-0 cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Kết bạn</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 1. Incoming Friend Requests */}
              <div className="space-y-1.5">
                <div className="px-1.5 flex items-center justify-between">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--chat-muted)' }}
                  >
                    Lời mời kết bạn ({incomingRequests.length})
                  </span>
                </div>
                {incomingRequests.length === 0 ? (
                  <p className="text-[11px] px-2 py-1" style={{ color: 'var(--chat-muted)' }}>
                    Chưa có lời mời kết bạn nào đang chờ.
                  </p>
                ) : (
                  incomingRequests.map((req) => {
                    const sender = users.find((u) => u.id === req.fromUserId);
                    if (!sender) return null;
                    return (
                      <div
                        key={req.id}
                        className="p-2.5 rounded-xl border space-y-2"
                        style={{
                          backgroundColor: 'var(--chat-bg)',
                          borderColor: 'var(--chat-border)',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ChatAvatar
                            name={sender.fullName}
                            avatar={sender.avatar}
                            sizeClass="w-8 h-8"
                            isOnline={sender.isOnline}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold truncate">{sender.fullName}</span>
                              <RoleBadge role={sender.role} compact />
                            </div>
                            <span className="text-[10.5px]" style={{ color: 'var(--chat-muted)' }}>
                              @{sender.username} {sender.className ? `· ${sender.className}` : ''}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(req.id, 'accept', sender.fullName)}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Đồng ý</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(req.id, 'reject', sender.fullName)}
                            className="py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold hover:border-rose-500 hover:text-rose-500 cursor-pointer"
                            style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-sub)' }}
                          >
                            Từ chối
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* 2. Accepted Friends */}
              <div className="space-y-1.5">
                <div className="px-1.5">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--chat-muted)' }}
                  >
                    Bạn bè ({directoryUsers.filter((u) => friendIdSet.has(u.id)).length})
                  </span>
                </div>
                {directoryUsers.filter((u) => friendIdSet.has(u.id)).length === 0 ? (
                  <p className="text-[11px] px-2 py-1" style={{ color: 'var(--chat-muted)' }}>
                    Chưa có bạn bè nào. Gửi lời mời ở danh sách bên dưới!
                  </p>
                ) : (
                  directoryUsers
                    .filter((u) => friendIdSet.has(u.id))
                    .map((u) => (
                      <div
                        key={u.id}
                        className="p-2 rounded-xl border flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: 'var(--chat-bg)',
                          borderColor: 'var(--chat-border)',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ChatAvatar
                            name={u.fullName}
                            avatar={u.avatar}
                            sizeClass="w-8 h-8"
                            isOnline={u.isOnline}
                            tone="emerald"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-bold truncate">{u.fullName}</span>
                              <RoleBadge role={u.role} compact />
                            </div>
                            <span className="text-[10.5px]" style={{ color: 'var(--chat-muted)' }}>
                              @{u.username} {u.className ? `· ${u.className}` : ''}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onStartDirectMessage(u);
                              onCloseMobile();
                            }}
                            title={`Nhắn tin 1-1 với ${u.fullName}`}
                            className="p-1.5 rounded-lg bg-[#F97316]/15 text-[#F97316] hover:bg-[#F97316] hover:text-white transition cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFriend(u)}
                            title={`Hủy kết bạn với ${u.fullName}`}
                            aria-label={`Hủy kết bạn với ${u.fullName}`}
                            className="p-1.5 rounded-lg text-[#78716C] hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                )}
              </div>

              {/* 3. Find & Add Friends */}
              <div className="space-y-1.5">
                <div className="px-1.5">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--chat-muted)' }}
                  >
                    Tìm bạn mới ({directoryUsers.filter((u) => !friendIdSet.has(u.id)).length})
                  </span>
                </div>
                {directoryUsers
                  .filter((u) => !friendIdSet.has(u.id))
                  .map((u) => {
                    const outReq = outgoingRequestByUserId.get(u.id);
                    const inReq = incomingRequestByUserId.get(u.id);
                    return (
                      <div
                        key={u.id}
                        className="p-2 rounded-xl border flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: 'var(--chat-bg)',
                          borderColor: 'var(--chat-border)',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="relative shrink-0">
                            <div className="w-8 h-8 rounded-full bg-[#F97316]/15 text-[#F97316] font-bold text-xs flex items-center justify-center">
                              {u.fullName.charAt(0).toUpperCase()}
                            </div>
                            {u.isOnline && (
                              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--chat-surface)]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-bold truncate">{u.fullName}</span>
                              <RoleBadge role={u.role} compact />
                            </div>
                            <span className="text-[10.5px]" style={{ color: 'var(--chat-muted)' }}>
                              @{u.username} {u.className ? `· ${u.className}` : ''}
                            </span>
                          </div>
                        </div>
                        {inReq ? (
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(inReq.id, 'accept', u.fullName)}
                            className="px-2 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[10.5px] font-bold shrink-0 cursor-pointer"
                          >
                            Đồng ý
                          </button>
                        ) : outReq ? (
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(outReq.id, 'cancel', u.fullName)}
                            className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold hover:border-rose-500 hover:text-rose-500 shrink-0 cursor-pointer"
                            style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-sub)' }}
                          >
                            Đã gửi · Hủy
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSendFriendRequest(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#FDBA74] dark:border-[#F97316]/35 text-[#C2410C] dark:text-[#FB923C] hover:bg-[#F97316] hover:text-white text-[10.5px] font-bold shrink-0 transition cursor-pointer"
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Kết bạn</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </>
          ) : filteredRooms.length === 0 ? (
            <div className="text-center py-10 px-4">
              <MessageCircle
                className="w-8 h-8 mx-auto mb-2 opacity-40"
                style={{ color: 'var(--chat-muted)' }}
              />
              <p className="text-xs font-semibold" style={{ color: 'var(--chat-sub)' }}>
                Chưa có cuộc trò chuyện nào trong mục này
              </p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--chat-muted)' }}>
                Bấm nút + hoặc Tạo nhóm để bắt đầu trao đổi.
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
                  className={`w-full p-2.5 rounded-xl flex items-start gap-2.5 text-left transition cursor-pointer border ${
                    isActive
                      ? 'bg-[#FFF7ED] dark:bg-[#F97316]/15 border-[#FED7AA] dark:border-[#F97316]/40'
                      : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="relative shrink-0 mt-0.5">
                    {isClass ? (
                      <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                    ) : isStudy ? (
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <BookOpen className="w-5 h-5" />
                      </div>
                    ) : (
                      <ChatAvatar
                        name={room.name}
                        avatar={room.partnerAvatar}
                        sizeClass="w-10 h-10"
                        textSizeClass="text-sm"
                        isOnline={room.kind === 'direct' && room.partnerOnline}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-bold truncate">{room.name}</span>
                        {room.kind === 'direct' && room.partnerRole && (
                          <RoleBadge role={room.partnerRole} compact />
                        )}
                      </div>
                      <span
                        className="text-[10px] font-mono shrink-0"
                        style={{ color: 'var(--chat-muted)' }}
                      >
                        {formatTime(room.lastMessage?.createdAt || room.updatedAt)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 mt-0.5">
                      <p className="text-[11.5px] truncate" style={{ color: 'var(--chat-muted)' }}>
                        {room.lastMessage
                          ? room.lastMessage.removedAt
                            ? room.lastMessage.text
                            : `${
                                room.lastMessage.senderId === currentUser.id
                                  ? 'Bạn'
                                  : room.lastMessage.senderName || 'Thành viên'
                              }: ${
                                room.lastMessage.text ||
                                (room.lastMessage.attachment
                                  ? `📎 ${room.lastMessage.attachment.name}`
                                  : '')
                              }`
                          : room.description || `${room.memberIds.length} thành viên`}
                      </p>

                      <div className="flex items-center gap-1 shrink-0">
                        {isClass && (room.announcementOnly || room.announcementMode) && (
                          <span title="Chỉ giáo viên được nhắn">
                            <Lock className="w-3 h-3 text-amber-500" />
                          </span>
                        )}
                        {isClass && room.quietHoursActive && (
                          <span title="Đang trong giờ giới nghiêm">
                            <Clock className="w-3 h-3 text-rose-500" />
                          </span>
                        )}
                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-mono font-bold flex items-center justify-center">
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
      </aside>
    </>
  );
};
