import React, { useMemo } from 'react';
import { UserPlus, X } from 'lucide-react';
import { ChatAvatar } from './ChatAvatar';
import { RoleBadge } from './RoleBadge';
import { FriendCodeLookupPanel, FriendStatusControl } from './FriendCodeSection';
import type { ChatFriendRequest, ChatUser } from './types';

interface AddFriendModalProps {
  isOpen: boolean;
  currentUser: ChatUser;
  users: ChatUser[];
  friends: string[];
  friendRequests: ChatFriendRequest[];
  onClose: () => void;
  onStartDirectMessage: (user: ChatUser) => void;
  onSendFriendRequest: (user: ChatUser) => void;
  onRespondFriendRequest: (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    partnerName?: string
  ) => void;
}

/** Zalo-style Add Friend modal powered by personal Friend Code (UK-...) & school MSHS lookup. */
export const AddFriendModal: React.FC<AddFriendModalProps> = ({
  isOpen,
  currentUser,
  users,
  friends,
  friendRequests,
  onClose,
  onStartDirectMessage,
  onSendFriendRequest,
  onRespondFriendRequest,
}) => {
  const friendIdSet = useMemo(() => new Set(friends), [friends]);
  const incomingByUser = useMemo(() => {
    const map = new Map<string, ChatFriendRequest>();
    for (const r of friendRequests) {
      if (r.status === 'pending' && r.toUserId === currentUser.id) map.set(r.fromUserId, r);
    }
    return map;
  }, [friendRequests, currentUser.id]);

  const outgoingByUser = useMemo(() => {
    const map = new Map<string, ChatFriendRequest>();
    for (const r of friendRequests) {
      if (r.status === 'pending' && r.fromUserId === currentUser.id) map.set(r.toUserId, r);
    }
    return map;
  }, [friendRequests, currentUser.id]);

  const suggestedUsers = useMemo(
    () => users.filter((u) => u.id !== currentUser.id && !friendIdSet.has(u.id)).slice(0, 5),
    [users, currentUser.id, friendIdSet]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Thêm bạn mới"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--chat-border)' }}
        >
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <h3 className="font-display font-extrabold text-sm sm:text-base">Thêm bạn</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto chat-scroll space-y-5">
          <FriendCodeLookupPanel
            currentUser={currentUser}
            friendIdSet={friendIdSet}
            incomingRequestByUserId={incomingByUser}
            outgoingRequestByUserId={outgoingByUser}
            onStartDirectMessage={onStartDirectMessage}
            onSendFriendRequest={onSendFriendRequest}
            onRespondFriendRequest={onRespondFriendRequest}
            onAfterAction={onClose}
          />

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
              Có thể bạn quen ({suggestedUsers.length})
            </p>
            {suggestedUsers.length === 0 ? (
              <p className="text-xs py-2" style={{ color: 'var(--chat-muted)' }}>
                Bạn đã kết bạn với tất cả thành viên hiện có.
              </p>
            ) : (
              <div className="space-y-2">
                {suggestedUsers.map((u) => (
                  <div
                    key={u.id}
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2.5"
                    style={{
                      backgroundColor: 'var(--chat-surface-elevated)',
                      borderColor: 'var(--chat-border)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ChatAvatar name={u.fullName} avatar={u.avatar} sizeClass="w-9 h-9" isOnline={u.isOnline} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate">{u.fullName}</span>
                          <RoleBadge role={u.role} compact />
                        </div>
                        <span className="text-[11px] block truncate" style={{ color: 'var(--chat-muted)' }}>
                          @{u.username}
                          {u.className ? ` · ${u.className}` : ''}
                        </span>
                      </div>
                    </div>
                    <FriendStatusControl
                      targetUser={u}
                      isFriend={false}
                      incomingReq={incomingByUser.get(u.id)}
                      outgoingReq={outgoingByUser.get(u.id)}
                      onStartDirectMessage={(target) => {
                        onStartDirectMessage(target);
                        onClose();
                      }}
                      onSendFriendRequest={onSendFriendRequest}
                      onRespondFriendRequest={onRespondFriendRequest}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
