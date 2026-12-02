import React, { useMemo, useState } from 'react';
import {
  Check,
  KeyRound,
  Menu,
  MessageCircle,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ChatAvatar } from './ChatAvatar';
import { RoleBadge } from './RoleBadge';
import { FriendCodeLookupPanel, FriendStatusControl } from './FriendCodeSection';
import type { ChatFriendRequest, ChatUser } from './types';

export type ContactsCategory = 'friends' | 'requests' | 'discover';

interface ContactsWorkspaceProps {
  category: ContactsCategory;
  currentUser: ChatUser;
  users: ChatUser[];
  friends: string[];
  friendRequests: ChatFriendRequest[];
  onCategoryChange: (next: ContactsCategory) => void;
  onOpenMobileSidebar: () => void;
  onStartDirectMessage: (user: ChatUser) => void;
  onSendFriendRequest: (user: ChatUser) => void;
  onRespondFriendRequest: (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    partnerName?: string
  ) => void;
  onRemoveFriend: (user: ChatUser) => void;
}

const CATEGORY_META: Record<ContactsCategory, { title: string; subtitle: string }> = {
  friends: {
    title: 'Danh sách bạn bè',
    subtitle: 'Kết nối nhanh với bạn học và giáo viên trong Deep Learning',
  },
  requests: {
    title: 'Lời mời kết bạn',
    subtitle: 'Xác nhận lời mời kết bạn đến và theo dõi lời mời đã gửi',
  },
  discover: {
    title: 'Tìm bạn bằng Mã & Mạng lưới',
    subtitle: 'Tra cứu chính xác bằng Mã kết bạn (UK-...) hoặc Mã số học sinh (MSHS)',
  },
};

/** Spacious Zalo-style right workspace rendered when the Contacts rail section is selected. */
export const ContactsWorkspace: React.FC<ContactsWorkspaceProps> = ({
  category,
  currentUser,
  users,
  friends,
  friendRequests,
  onCategoryChange,
  onOpenMobileSidebar,
  onStartDirectMessage,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
}) => {
  const [searchText, setSearchText] = useState('');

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

  const filteredDirectory = useMemo(() => {
    const q = searchText.trim().toLowerCase();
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
  }, [users, currentUser.id, searchText]);

  const friendUsers = useMemo(
    () => filteredDirectory.filter((u) => friendIdSet.has(u.id)),
    [filteredDirectory, friendIdSet]
  );
  const discoverUsers = useMemo(
    () => filteredDirectory.filter((u) => !friendIdSet.has(u.id)),
    [filteredDirectory, friendIdSet]
  );

  const headerInfo = CATEGORY_META[category];

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
      {/* Header matching ChatHeader height (64px) */}
      <header
        className="h-16 px-4 border-b flex items-center justify-between gap-3 shrink-0"
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-2 -ml-1 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Mở danh mục danh bạ"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="w-10 h-10 rounded-xl bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] flex items-center justify-center shrink-0">
            {category === 'friends' ? (
              <Users className="w-5 h-5" />
            ) : category === 'requests' ? (
              <UserCheck className="w-5 h-5" />
            ) : (
              <KeyRound className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-sm sm:text-[15px] truncate">{headerInfo.title}</h2>
            <p className="text-[11.5px] truncate" style={{ color: 'var(--chat-muted)' }}>
              {headerInfo.subtitle}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 p-1 rounded-xl border" style={{ borderColor: 'var(--chat-border)', backgroundColor: 'var(--chat-bg)' }}>
          {(
            [
              { id: 'friends', label: `Bạn bè (${friends.length})` },
              { id: 'requests', label: `Lời mời (${incomingRequests.length})` },
              { id: 'discover', label: 'Tìm mã / Kết bạn' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onCategoryChange(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                category === item.id ? 'bg-[var(--chat-accent)] text-white shadow-xs' : 'hover:bg-black/5 dark:hover:bg-white/5'
              }`}
              style={category !== item.id ? { color: 'var(--chat-sub)' } : undefined}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto chat-scroll p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-5">
          {category === 'discover' && (
            <div
              className="p-4 sm:p-5 rounded-2xl border shadow-xs"
              style={{
                backgroundColor: 'var(--chat-surface)',
                borderColor: 'var(--chat-border)',
              }}
            >
              <FriendCodeLookupPanel
                currentUser={currentUser}
                friendIdSet={friendIdSet}
                incomingRequestByUserId={incomingRequestByUserId}
                outgoingRequestByUserId={outgoingRequestByUserId}
                onStartDirectMessage={onStartDirectMessage}
                onSendFriendRequest={onSendFriendRequest}
                onRespondFriendRequest={onRespondFriendRequest}
              />
            </div>
          )}

          {category !== 'requests' && (
            <div
              className="flex items-center gap-2.5 px-3.5 h-10 rounded-xl border max-w-md"
              style={{
                backgroundColor: 'var(--chat-surface)',
                borderColor: 'var(--chat-border)',
              }}
            >
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--chat-muted)' }} />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Lọc theo tên, @username, lớp, mã kết bạn hoặc MSHS..."
                className="w-full bg-transparent text-xs focus:outline-none"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="cursor-pointer"
                  style={{ color: 'var(--chat-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {category === 'requests' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
                  Lời mời đã nhận ({incomingRequests.length})
                </h3>
              </div>
              {incomingRequests.length === 0 ? (
                <div
                  className="p-10 rounded-2xl border text-center space-y-2"
                  style={{
                    backgroundColor: 'var(--chat-surface)',
                    borderColor: 'var(--chat-border)',
                  }}
                >
                  <UserCheck className="w-9 h-9 mx-auto opacity-45 text-[var(--chat-accent)]" />
                  <p className="text-sm font-bold">Chưa có lời mời kết bạn nào</p>
                  <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--chat-muted)' }}>
                    Chia sẻ mã <span className="font-mono font-bold text-[var(--chat-accent)]">{currentUser.friendCode}</span> để bạn bè tìm thấy bạn ngay.
                  </p>
                  <button
                    type="button"
                    onClick={() => onCategoryChange('discover')}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--chat-accent)] text-white text-xs font-bold cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Tìm bạn ngay</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {incomingRequests.map((req) => {
                    const sender = users.find((u) => u.id === req.fromUserId);
                    if (!sender) return null;
                    return (
                      <div
                        key={req.id}
                        className="p-4 rounded-2xl border flex flex-col justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--chat-surface)',
                          borderColor: 'var(--chat-border)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ChatAvatar
                            name={sender.fullName}
                            avatar={sender.avatar}
                            sizeClass="w-11 h-11"
                            textSizeClass="text-sm"
                            isOnline={sender.isOnline}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold truncate">{sender.fullName}</span>
                              <RoleBadge role={sender.role} compact />
                            </div>
                            <p className="text-xs truncate mt-0.5" style={{ color: 'var(--chat-muted)' }}>
                              @{sender.username}
                              {sender.className ? ` · ${sender.className}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(req.id, 'accept', sender.fullName)}
                            className="flex-1 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>Đồng ý</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondFriendRequest(req.id, 'reject', sender.fullName)}
                            className="px-4 py-2 rounded-xl border text-xs font-semibold hover:border-rose-500 hover:text-rose-500 cursor-pointer"
                            style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-sub)' }}
                          >
                            Từ chối
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {category === 'friends' && (
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
                Bạn bè ({friendUsers.length})
              </h3>
              {friendUsers.length === 0 ? (
                <div
                  className="p-10 rounded-2xl border text-center space-y-2"
                  style={{
                    backgroundColor: 'var(--chat-surface)',
                    borderColor: 'var(--chat-border)',
                  }}
                >
                  <Users className="w-9 h-9 mx-auto opacity-45 text-[var(--chat-accent)]" />
                  <p className="text-sm font-bold">
                    {searchText ? 'Không tìm thấy bạn bè khớp từ khóa' : 'Danh sách bạn bè đang trống'}
                  </p>
                  <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--chat-muted)' }}>
                    Tìm bạn bằng Mã kết bạn (UK-...) hoặc gửi lời mời cho bạn học cùng lớp.
                  </p>
                </div>
              ) : (
                <div
                  className="rounded-2xl border divide-y overflow-hidden"
                  style={{
                    backgroundColor: 'var(--chat-surface)',
                    borderColor: 'var(--chat-border)',
                  }}
                >
                  {friendUsers.map((u) => (
                    <div
                      key={u.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
                      style={{ borderColor: 'var(--chat-border)' }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ChatAvatar
                          name={u.fullName}
                          avatar={u.avatar}
                          sizeClass="w-10 h-10"
                          textSizeClass="text-sm"
                          isOnline={u.isOnline}
                          tone="emerald"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold truncate">{u.fullName}</span>
                            <RoleBadge role={u.role} compact />
                          </div>
                          <p className="text-[11.5px] truncate mt-0.5" style={{ color: 'var(--chat-muted)' }}>
                            @{u.username}
                            {u.className ? ` · ${u.className}` : ''}
                            {u.schoolStudentCode ? ` · MSHS ${u.schoolStudentCode}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onStartDirectMessage(u)}
                          className="px-3 py-1.5 rounded-xl bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] hover:bg-[var(--chat-accent)] hover:text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Nhắn tin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(u)}
                          title={`Hủy kết bạn với ${u.fullName}`}
                          aria-label={`Hủy kết bạn với ${u.fullName}`}
                          className="p-2 rounded-xl hover:bg-rose-500/12 text-[var(--chat-muted)] hover:text-rose-500 transition cursor-pointer"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {category === 'discover' && (
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
                Thành viên trong Deep Learning ({discoverUsers.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {discoverUsers.map((u) => (
                  <div
                    key={u.id}
                    className="p-3.5 rounded-2xl border flex items-center justify-between gap-3 hover:border-[var(--chat-border-strong)] transition"
                    style={{
                      backgroundColor: 'var(--chat-surface)',
                      borderColor: 'var(--chat-border)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ChatAvatar
                        name={u.fullName}
                        avatar={u.avatar}
                        sizeClass="w-10 h-10"
                        textSizeClass="text-sm"
                        isOnline={u.isOnline}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold truncate">{u.fullName}</span>
                          <RoleBadge role={u.role} compact />
                        </div>
                        <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--chat-muted)' }}>
                          @{u.username}
                          {u.className ? ` · ${u.className}` : ''}
                        </p>
                      </div>
                    </div>
                    <FriendStatusControl
                      targetUser={u}
                      isFriend={false}
                      incomingReq={incomingRequestByUserId.get(u.id)}
                      outgoingReq={outgoingRequestByUserId.get(u.id)}
                      onStartDirectMessage={onStartDirectMessage}
                      onSendFriendRequest={onSendFriendRequest}
                      onRespondFriendRequest={onRespondFriendRequest}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
