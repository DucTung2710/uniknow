import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Menu, Flag, X, Loader2 } from 'lucide-react';
import './chat.css';
import { useApp } from '../../context/AppContext';
import { buildChatWebSocketUrl, chatApi, dispatchUnreadCount } from './chatApi';
import { ZaloNavRail, type ZaloNavSection } from './ZaloNavRail';
import { Sidebar } from './Sidebar';
import { ContactsWorkspace, type ContactsCategory } from './ContactsWorkspace';
import { AddFriendModal } from './AddFriendModal';
import { ChatHeader } from './ChatHeader';
import { MessageList } from './MessageList';
import { ChatComposer } from './ChatComposer';
import { ChatDetailsDrawer } from './ChatDetailsDrawer';
import { ImageViewerModal } from './ImageViewerModal';
import { CreateGroupModal } from './CreateGroupModal';
import { AvatarPickerModal } from './ChatAvatar';
import { playReactionSound, playReceivedSound, playSentSound } from './sound';
import type {
  ChatFriendRequest,
  ChatMessage,
  ChatRoom,
  ChatTypingState,
  ChatUser,
  QuietHoursConfig,
  SidebarFilter,
} from './types';

function checkQuietHoursClient(quietHours?: QuietHoursConfig): boolean {
  if (!quietHours || !quietHours.enabled) return false;
  if (!/^\d{2}:\d{2}$/.test(quietHours.start) || !/^\d{2}:\d{2}$/.test(quietHours.end)) {
    return false;
  }
  const [sh, sm] = quietHours.start.split(':').map(Number);
  const [eh, em] = quietHours.end.split(':').map(Number);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (startMin === endMin) return true;
  if (startMin < endMin) return nowMin >= startMin && nowMin < endMin;
  return nowMin >= startMin || nowMin < endMin;
}

export const ChatPage: React.FC = () => {
  const { currentUser: appUser, addToast, isSoundMuted, setRoute, systemSettings } = useApp();

  const [loading, setLoading] = useState(true);
  const [chatUser, setChatUser] = useState<ChatUser | null>(null);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [friends, setFriends] = useState<string[]>([]);
  const [friendRequests, setFriendRequests] = useState<ChatFriendRequest[]>([]);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messagesByRoom, setMessagesByRoom] = useState<Record<string, ChatMessage[]>>({});
  const [typingByRoom, setTypingByRoom] = useState<Record<string, ChatTypingState | null>>({});

  const [navSection, setNavSection] = useState<ZaloNavSection>('messages');
  const [contactsCategory, setContactsCategory] = useState<ContactsCategory>('friends');
  const [filter, setFilter] = useState<SidebarFilter>('all');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchInChatText, setSearchInChatText] = useState('');
  const [messageLayout, setMessageLayout] = useState<'discord' | 'bubble'>(() => {
    try {
      return localStorage.getItem('uniknow_chat_layout') === 'discord' ? 'discord' : 'bubble';
    } catch {
      return 'bubble';
    }
  });
  const [localSoundEnabled, setLocalSoundEnabled] = useState(!isSoundMuted);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; name?: string } | null>(null);
  const [reportingMsg, setReportingMsg] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [jumpTargetId, setJumpTargetId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const activeRoomRef = useRef<string | null>(null);
  const soundEnabledRef = useRef<boolean>(localSoundEnabled);
  const chatRootRef = useRef<HTMLDivElement | null>(null);
  const [topOffsetPx, setTopOffsetPx] = useState<number>(() =>
    systemSettings?.maintenanceMode ? 140 : 64
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const measureOffset = () => {
      const el = chatRootRef.current;
      if (!el) return;
      const docTop = Math.round(el.getBoundingClientRect().top + window.scrollY);
      if (docTop >= 48 && docTop <= 280) {
        setTopOffsetPx(docTop);
      }
    };
    measureOffset();
    const raf = window.requestAnimationFrame(measureOffset);
    window.addEventListener('resize', measureOffset);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined' && chatRootRef.current?.parentElement) {
      observer = new ResizeObserver(measureOffset);
      observer.observe(chatRootRef.current.parentElement);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measureOffset);
      observer?.disconnect();
    };
  }, [systemSettings?.maintenanceMode, systemSettings?.maintenanceMessage, loading]);

  useEffect(() => {
    activeRoomRef.current = activeRoomId;
  }, [activeRoomId]);

  useEffect(() => {
    soundEnabledRef.current = localSoundEnabled && !isSoundMuted;
  }, [localSoundEnabled, isSoundMuted]);

  const loadRoomMessages = useCallback(async (roomId: string) => {
    const res = await chatApi.getRoomMessages(roomId);
    setMessagesByRoom((prev) => ({ ...prev, [roomId]: res.messages }));
    setRooms((prev) => prev.map((r) => (r.id === roomId ? { ...res.room, unreadCount: 0 } : r)));
    const lastSeq = res.messages[res.messages.length - 1]?.sequence;
    if (lastSeq !== undefined) {
      await chatApi.markRoomRead(roomId, lastSeq).catch(() => {});
    }
  }, []);

  const loadBootstrap = useCallback(
    async (preserveActive = true) => {
      const boot = await chatApi.bootstrap();
      setChatUser(boot.currentUser);
      setUsers(boot.users);
      setRooms(boot.rooms);
      setFriends(boot.friends || []);
      setFriendRequests(boot.friendRequests || []);
      setBlockedUserIds(boot.blockedUserIds || []);
      dispatchUnreadCount(boot.totalUnread);

      setActiveRoomId((prev) => {
        if (preserveActive && prev && boot.rooms.some((r) => r.id === prev)) {
          return prev;
        }
        return boot.rooms[0]?.id || null;
      });
    },
    []
  );

  // Initial load
  useEffect(() => {
    if (!appUser) return;
    let active = true;
    setLoading(true);
    loadBootstrap(false)
      .catch((err) => {
        if (active) {
          addToast('error', 'Lỗi tải tin nhắn', err instanceof Error ? err.message : 'Vui lòng thử lại.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appUser?.id, loadBootstrap, addToast]);

  // Load messages when active room changes
  useEffect(() => {
    if (!activeRoomId || !appUser) return;
    setReplyingTo(null);
    setEditingMessage(null);
    setSearchInChatText('');
    void loadRoomMessages(activeRoomId).catch(() => {});
  }, [activeRoomId, appUser?.id, loadRoomMessages]);

  // Real-time WebSocket /ws/chat subscription
  useEffect(() => {
    if (!appUser) return;
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      const wsUrl = buildChatWebSocketUrl();
      if (!wsUrl) return;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as {
            type?: string;
            roomId?: string;
            reason?: string;
            onlineUserIds?: string[];
            totalUnread?: number;
            userId?: string;
            username?: string;
            fullName?: string;
            isTyping?: boolean;
            message?: ChatMessage;
          };

          if (payload.type === 'connected' || payload.type === 'presence') {
            const onlineSet = new Set(payload.onlineUserIds || []);
            setUsers((prev) => prev.map((u) => ({ ...u, isOnline: onlineSet.has(u.id) })));
            setRooms((prev) =>
              prev.map((r) =>
                r.kind === 'direct' && r.partnerId
                  ? { ...r, partnerOnline: onlineSet.has(r.partnerId) }
                  : r
              )
            );
            if (typeof payload.totalUnread === 'number') {
              dispatchUnreadCount(payload.totalUnread);
            }
          } else if (payload.type === 'unread_sync' && typeof payload.totalUnread === 'number') {
            dispatchUnreadCount(payload.totalUnread);
          } else if (payload.type === 'user_typing' && payload.roomId) {
            setTypingByRoom((prev) => ({
              ...prev,
              [payload.roomId!]: payload.isTyping
                ? {
                    roomId: payload.roomId!,
                    userId: payload.userId || '',
                    username: payload.username || '',
                    fullName: payload.fullName || payload.username || 'Ai đó',
                    isTyping: true,
                  }
                : null,
            }));
          } else if (payload.type === 'chat.changed' && payload.roomId) {
            if (
              payload.reason === 'message_created' &&
              payload.message &&
              payload.message.senderId !== appUser.id &&
              soundEnabledRef.current
            ) {
              playReceivedSound();
            }
            void loadBootstrap(true);
            if (activeRoomRef.current === payload.roomId) {
              void loadRoomMessages(payload.roomId);
            }
          }
        } catch {
          // ignore malformed ws frame
        }
      };

      ws.onclose = () => {
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [appUser?.id, loadBootstrap, loadRoomMessages]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) || null,
    [rooms, activeRoomId]
  );

  const activeMessages = activeRoom ? messagesByRoom[activeRoom.id] || [] : [];
  const activeTyping = activeRoom ? typingByRoom[activeRoom.id] || null : null;

  // Derive RBAC permissions for the active room on frontend (mirrored & enforced by backend 403)
  const isClassManager = Boolean(
    chatUser && (chatUser.role === 'admin' || (chatUser.role === 'teacher' && chatUser.canManageClasses))
  );
  const canManageActiveClass = Boolean(
    activeRoom && activeRoom.kind === 'group' && activeRoom.groupType === 'class' && isClassManager
  );
  const canManageActiveGroup = Boolean(
    chatUser &&
      activeRoom &&
      activeRoom.kind === 'group' &&
      (activeRoom.groupType === 'class'
        ? isClassManager
        : chatUser.role === 'admin' || activeRoom.ownerId === chatUser.id)
  );
  const canPinInActiveRoom = Boolean(
    activeRoom && (activeRoom.kind === 'direct' || canManageActiveGroup)
  );

  const directPartnerId =
    activeRoom?.kind === 'direct' ? activeRoom.memberIds.find((id) => id !== chatUser?.id) : undefined;
  const isPartnerBlocked = Boolean(directPartnerId && blockedUserIds.includes(directPartnerId));

  const inputLockReason = useMemo(() => {
    if (!chatUser || !activeRoom) return null;
    if (isPartnerBlocked) return 'Bạn đã chặn người này. Bỏ chặn để tiếp tục nhắn tin.';
    if (activeRoom.kind !== 'group' || activeRoom.groupType !== 'class') return null;
    if (chatUser.role !== 'student') return null;
    if (activeRoom.announcementOnly || activeRoom.announcementMode) {
      return 'Nhóm lớp đang bật chế độ Chỉ giáo viên được nhắn.';
    }
    if (activeRoom.quietHoursActive || checkQuietHoursClient(activeRoom.quietHours)) {
      return `Đang trong giờ giới nghiêm (${activeRoom.quietHours?.start} – ${activeRoom.quietHours?.end}). Học sinh tạm thời không thể gửi tin nhắn.`;
    }
    return null;
  }, [chatUser, activeRoom, isPartnerBlocked]);

  const handleStartDirectMessage = async (target: ChatUser) => {
    try {
      const res = await chatApi.createDirectRoom(target.id);
      await loadBootstrap(true);
      setNavSection('messages');
      setActiveRoomId(res.room.id);
    } catch (err) {
      addToast('error', 'Không thể mở hội thoại', err instanceof Error ? err.message : 'Lỗi kết nối.');
    }
  };

  const handleCreateGroup = async (payload: Parameters<typeof chatApi.createGroupRoom>[0]) => {
    const res = await chatApi.createGroupRoom(payload);
    await loadBootstrap(true);
    setNavSection('messages');
    setActiveRoomId(res.room.id);
    addToast('success', 'Đã tạo nhóm', `Nhóm "${res.room.name}" đã sẵn sàng.`);
  };

  const handleSendMessage = async (text: string, attachmentId?: string, replyToId?: string) => {
    if (!activeRoom) return;
    await chatApi.sendMessage(activeRoom.id, { text, attachmentId, replyToId });
    if (soundEnabledRef.current) playSentSound();
    await loadRoomMessages(activeRoom.id);
    await loadBootstrap(true);
  };

  const handleEditMessage = async (messageId: string, newText: string) => {
    if (!activeRoom) return;
    await chatApi.editMessage(activeRoom.id, messageId, newText);
    await loadRoomMessages(activeRoom.id);
    await loadBootstrap(true);
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeRoom) return;
    try {
      await chatApi.deleteMessage(activeRoom.id, messageId);
      await loadRoomMessages(activeRoom.id);
      await loadBootstrap(true);
    } catch (err) {
      addToast('error', 'Không thể gỡ tin nhắn', err instanceof Error ? err.message : 'Lỗi phân quyền.');
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (!activeRoom) return;
    try {
      if (soundEnabledRef.current) playReactionSound();
      await chatApi.toggleReaction(activeRoom.id, messageId, emoji);
      await loadRoomMessages(activeRoom.id);
    } catch (err) {
      addToast('error', 'Lỗi thả cảm xúc', err instanceof Error ? err.message : 'Lỗi kết nối.');
    }
  };

  const handlePinMessage = async (messageId: string | null) => {
    if (!activeRoom) return;
    try {
      await chatApi.pinMessage(activeRoom.id, messageId);
      await loadBootstrap(true);
      await loadRoomMessages(activeRoom.id);
    } catch (err) {
      addToast('error', 'Không thể ghim tin nhắn', err instanceof Error ? err.message : 'Thiếu quyền.');
    }
  };

  const sendTypingFrame = (isTyping: boolean) => {
    if (!activeRoom || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'typing', roomId: activeRoom.id, isTyping }));
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !reportingMsg || reportSubmitting) return;
    if (reportReason.trim().length < 3) {
      addToast('warning', 'Thiếu lý do', 'Vui lòng nhập lý do báo cáo (ít nhất 3 ký tự).');
      return;
    }
    setReportSubmitting(true);
    try {
      await chatApi.reportMessage(activeRoom.id, reportingMsg.id, reportReason.trim());
      addToast('success', 'Đã gửi báo cáo', 'Báo cáo tin nhắn đã được ghi nhận.');
      setReportingMsg(null);
      setReportReason('');
    } catch (err) {
      addToast('error', 'Không thể báo cáo', err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleSendFriendRequest = async (target: ChatUser) => {
    try {
      const res = await chatApi.sendFriendRequest(target.id);
      await loadBootstrap(true);
      addToast(
        'success',
        res.autoAccepted ? `Đã trở thành bạn bè với ${target.fullName}` : 'Đã gửi lời mời kết bạn',
        res.autoAccepted
          ? 'Hai bạn đã có thể nhắn tin 1-1 nhanh trong mục Bạn bè.'
          : `Đang chờ ${target.fullName} chấp nhận.`
      );
    } catch (err) {
      addToast('error', 'Không thể gửi lời mời', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    }
  };

  const handleRespondFriendRequest = async (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    partnerName?: string
  ) => {
    try {
      await chatApi.respondFriendRequest(requestId, action);
      await loadBootstrap(true);
      if (action === 'accept') {
        addToast(
          'success',
          'Đã đồng ý kết bạn',
          partnerName ? `Bạn và ${partnerName} đã là bạn bè.` : 'Đã thêm vào danh sách bạn bè.'
        );
      } else if (action === 'reject') {
        addToast('warning', 'Đã từ chối lời mời kết bạn', 'Lời mời đã được gỡ khỏi danh sách chờ.');
      } else {
        addToast('warning', 'Đã thu hồi lời mời kết bạn', 'Bạn có thể gửi lại lời mời bất kỳ lúc nào.');
      }
    } catch (err) {
      addToast('error', 'Không thể xử lý lời mời', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    }
  };

  const handleToggleBlock = async () => {
    if (!directPartnerId) return;
    const name = users.find((u) => u.id === directPartnerId)?.fullName || 'người này';
    if (!isPartnerBlocked && !window.confirm(`Chặn ${name}? Hai bạn sẽ không nhắn tin hay kết bạn được với nhau.`)) return;
    try {
      const res = await chatApi.setBlocked(directPartnerId, !isPartnerBlocked);
      setBlockedUserIds(res.blockedUserIds);
      await loadBootstrap(true);
      addToast('warning', isPartnerBlocked ? 'Đã bỏ chặn' : 'Đã chặn', name);
    } catch (err) {
      addToast('error', 'Không thể cập nhật chặn', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    }
  };

  const handleRemoveFriend = async (target: ChatUser) => {
    try {
      await chatApi.removeFriend(target.id);
      await loadBootstrap(true);
      addToast('warning', 'Đã hủy kết bạn', `Đã xóa ${target.fullName} khỏi danh sách bạn bè.`);
    } catch (err) {
      addToast('error', 'Không thể hủy kết bạn', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    }
  };

  const totalUnreadMessages = useMemo(
    () => rooms.reduce((sum, r) => sum + (r.unreadCount || 0), 0),
    [rooms]
  );

  const pendingFriendRequestsCount = useMemo(
    () =>
      chatUser
        ? friendRequests.filter((r) => r.status === 'pending' && r.toUserId === chatUser.id).length
        : 0,
    [friendRequests, chatUser]
  );

  if (!appUser) {
    return (
      <div className="uniknow-chat-root p-8 flex flex-col items-center justify-center min-h-[60vh] text-center gap-3">
        <MessageSquare className="w-10 h-10 text-[var(--chat-accent)]" />
        <h2 className="font-display font-bold text-lg">Vui lòng đăng nhập để sử dụng Tin nhắn</h2>
        <button
          type="button"
          onClick={() => setRoute('auth')}
          className="chat-send-btn px-5 py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer"
        >
          Đăng nhập ngay
        </button>
      </div>
    );
  }

  if (loading || !chatUser) {
    return (
      <div
        ref={chatRootRef}
        className="uniknow-chat-root min-h-[320px] flex items-center justify-center"
        style={{ height: `calc(100dvh - ${topOffsetPx}px)` }}
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--chat-accent)]" />
          <span>Đang tải hệ thống tin nhắn nội bộ...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={chatRootRef}
      className="uniknow-chat-root min-h-[320px] flex overflow-hidden relative border-t border-[var(--chat-border)]"
      style={{ height: `calc(100dvh - ${topOffsetPx}px)` }}
    >
      <ZaloNavRail
        currentUser={chatUser}
        activeSection={navSection}
        totalUnread={totalUnreadMessages}
        pendingRequestsCount={pendingFriendRequestsCount}
        soundEnabled={localSoundEnabled && !isSoundMuted}
        onSelectSection={(section) => setNavSection(section)}
        onOpenAvatarModal={() => setIsAvatarModalOpen(true)}
        onOpenAddFriend={() => setIsAddFriendOpen(true)}
        onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
        onToggleSound={() => setLocalSoundEnabled((v) => !v)}
      />

      <Sidebar
        currentUser={chatUser}
        navSection={navSection}
        contactsCategory={contactsCategory}
        rooms={rooms}
        users={users}
        friends={friends}
        friendRequests={friendRequests}
        activeRoomId={activeRoomId}
        filter={filter}
        onSelectNavSection={(section) => setNavSection(section)}
        onSelectContactsCategory={(cat) => setContactsCategory(cat)}
        onFilterChange={setFilter}
        onSelectRoom={(id) => {
          setNavSection('messages');
          setActiveRoomId(id);
        }}
        onStartDirectMessage={(u) => void handleStartDirectMessage(u)}
        onSendFriendRequest={(u) => void handleSendFriendRequest(u)}
        onRespondFriendRequest={(requestId, action, partnerName) =>
          void handleRespondFriendRequest(requestId, action, partnerName)
        }
        onOpenAddFriend={() => setIsAddFriendOpen(true)}
        onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
        onOpenAvatarModal={() => setIsAvatarModalOpen(true)}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      <section className="flex-1 flex flex-col h-full min-w-0 relative">
        {navSection === 'contacts' ? (
          <ContactsWorkspace
            category={contactsCategory}
            currentUser={chatUser}
            users={users}
            friends={friends}
            friendRequests={friendRequests}
            onCategoryChange={setContactsCategory}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            onStartDirectMessage={(u) => void handleStartDirectMessage(u)}
            onSendFriendRequest={(u) => void handleSendFriendRequest(u)}
            onRespondFriendRequest={(requestId, action, partnerName) =>
              void handleRespondFriendRequest(requestId, action, partnerName)
            }
            onRemoveFriend={(u) => void handleRemoveFriend(u)}
          />
        ) : activeRoom ? (
          <>
            <ChatHeader
              room={activeRoom}
              typingUser={activeTyping}
              canPin={canPinInActiveRoom}
              isDetailsOpen={isDetailsOpen}
              onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
              onToggleSearch={() => setIsSearchOpen((v) => !v)}
              isSearchOpen={isSearchOpen}
              searchInChatText={searchInChatText}
              onSearchInChatChange={setSearchInChatText}
              soundEnabled={localSoundEnabled && !isSoundMuted}
              onToggleSound={() => setLocalSoundEnabled((v) => !v)}
              onToggleDetails={() => setIsDetailsOpen((v) => !v)}
              messageLayout={messageLayout}
              onToggleMessageLayout={() => {
                setMessageLayout((prev) => {
                  const next = prev === 'bubble' ? 'discord' : 'bubble';
                  try {
                    localStorage.setItem('uniknow_chat_layout', next);
                  } catch {}
                  return next;
                });
              }}
              onJumpToMessage={(id) => setJumpTargetId(id)}
              onUnpinMessage={() => void handlePinMessage(null)}
            />

            <MessageList
              messages={activeMessages}
              room={activeRoom}
              currentUser={chatUser}
              canPin={canPinInActiveRoom}
              canModerateRemove={canManageActiveClass}
              isInputLocked={Boolean(inputLockReason)}
              onReply={(msg) => {
                setReplyingTo(msg);
                setEditingMessage(null);
              }}
              onEdit={(msg) => {
                setEditingMessage(msg);
                setReplyingTo(null);
              }}
              onDelete={(id) => void handleDeleteMessage(id)}
              onReact={(id, em) => void handleReact(id, em)}
              onPin={(id) =>
                void handlePinMessage(activeRoom.pinnedMessageId === id ? null : id)
              }
              onReport={(msg) => {
                setReportingMsg(msg);
                setReportReason('');
              }}
              onOpenImage={(url, name) => setPreviewImage({ url, name })}
              searchFilter={searchInChatText}
              messageLayout={messageLayout}
              jumpTargetId={jumpTargetId}
              onJumpComplete={() => setJumpTargetId(null)}
            />

            <ChatComposer
              roomId={activeRoom.id}
              roomName={activeRoom.name}
              lockReason={inputLockReason}
              onSendMessage={handleSendMessage}
              onEditMessage={handleEditMessage}
              replyingTo={replyingTo}
              onCancelReply={() => setReplyingTo(null)}
              editingMessage={editingMessage}
              onCancelEdit={() => setEditingMessage(null)}
              onTyping={() => sendTypingFrame(true)}
              onStopTyping={() => sendTypingFrame(false)}
              onError={(msg) => addToast('error', 'Lỗi gửi tin', msg)}
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="md:hidden inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--chat-surface)',
                borderColor: 'var(--chat-border)',
              }}
            >
              <Menu className="w-4 h-4" />
              <span>Mở danh sách tin nhắn</span>
            </button>
            <div className="w-16 h-16 rounded-2xl bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] flex items-center justify-center">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h3 className="font-display font-extrabold text-base">
              Chào mừng đến với Tin nhắn Deep Learning
            </h3>
            <p className="text-xs max-w-sm" style={{ color: 'var(--chat-muted)' }}>
              Chọn cuộc trò chuyện bên trái hoặc bấm Thêm bạn bằng Mã kết bạn / MSHS để bắt đầu.
            </p>
          </div>
        )}
      </section>

      {navSection === 'messages' && activeRoom && (
        <ChatDetailsDrawer
          room={activeRoom}
          messages={activeMessages}
          users={users}
          currentUser={chatUser}
          isOpen={isDetailsOpen}
          canManageGroup={canManageActiveGroup}
          canManageClass={canManageActiveClass}
          soundEnabled={localSoundEnabled && !isSoundMuted}
          onToggleSound={() => setLocalSoundEnabled((v) => !v)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onClose={() => setIsDetailsOpen(false)}
          onOpenImage={(url, name) => setPreviewImage({ url, name })}
          onStartDirectMessage={(u) => void handleStartDirectMessage(u)}
          isPartnerBlocked={isPartnerBlocked}
          onToggleBlock={() => void handleToggleBlock()}
          onRenameGroup={async (name) => {
            await chatApi.updateRoom(activeRoom.id, { name });
            await loadBootstrap(true);
            await loadRoomMessages(activeRoom.id);
          }}
          onUpdateClassPolicy={async (payload) => {
            await chatApi.updateRoom(activeRoom.id, payload);
            await loadBootstrap(true);
            await loadRoomMessages(activeRoom.id);
          }}
          onAddMembers={async (userIds) => {
            await chatApi.addMembers(activeRoom.id, userIds);
            await loadBootstrap(true);
            await loadRoomMessages(activeRoom.id);
          }}
          onRemoveMember={async (userId) => {
            await chatApi.removeMember(activeRoom.id, userId);
            await loadBootstrap(true);
            await loadRoomMessages(activeRoom.id);
          }}
        />
      )}

      <AddFriendModal
        isOpen={isAddFriendOpen}
        currentUser={chatUser}
        users={users}
        friends={friends}
        friendRequests={friendRequests}
        onClose={() => setIsAddFriendOpen(false)}
        onStartDirectMessage={(u) => void handleStartDirectMessage(u)}
        onSendFriendRequest={(u) => void handleSendFriendRequest(u)}
        onRespondFriendRequest={(requestId, action, partnerName) =>
          void handleRespondFriendRequest(requestId, action, partnerName)
        }
      />

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        currentUser={chatUser}
        users={users}
        onClose={() => setIsCreateGroupOpen(false)}
        onCreate={handleCreateGroup}
      />

      <AvatarPickerModal
        key={chatUser.avatar || 'none'}
        isOpen={isAvatarModalOpen}
        currentName={chatUser.fullName}
        currentAvatar={chatUser.avatar}
        onClose={() => setIsAvatarModalOpen(false)}
        onSave={async (avatarUrl) => {
          const res = await chatApi.updateAvatar(avatarUrl);
          setChatUser(res.user);
          await loadBootstrap(true);
          if (activeRoomId) {
            await loadRoomMessages(activeRoomId);
          }
          addToast(
            'success',
            'Đã cập nhật ảnh đại diện',
            avatarUrl ? 'Ảnh đại diện mới đã đồng bộ trên Tin nhắn.' : 'Đã chuyển về hiển thị chữ cái mặc định.'
          );
        }}
      />

      {previewImage && (
        <ImageViewerModal
          imageUrl={previewImage.url}
          imageName={previewImage.name}
          onClose={() => setPreviewImage(null)}
        />
      )}

      {/* Report Message Modal */}
      {reportingMsg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Báo cáo tin nhắn vi phạm"
        >
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--chat-surface)',
              borderColor: 'var(--chat-border)',
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-500" />
                <h3 className="font-display font-extrabold text-sm">Báo cáo tin nhắn</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportingMsg(null)}
                aria-label="Đóng cửa sổ báo cáo tin nhắn"
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="p-3 rounded-xl border text-xs truncate"
              style={{
                backgroundColor: 'var(--chat-bg)',
                borderColor: 'var(--chat-border)',
                color: 'var(--chat-sub)',
              }}
            >
              “{reportingMsg.text || reportingMsg.attachment?.name || 'Nội dung'}”
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold" style={{ color: 'var(--chat-sub)' }}>
                Lý do báo cáo
              </label>
              <textarea
                rows={3}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Mô tả nội dung spam, ngôn từ không phù hợp hoặc quấy rối..."
                className="w-full p-3 rounded-xl border text-xs focus:outline-none focus:border-[#F97316]"
                style={{
                  backgroundColor: 'var(--chat-bg)',
                  borderColor: 'var(--chat-border)',
                }}
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportingMsg(null)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--chat-border)' }}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={reportSubmitting}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {reportSubmitting ? 'Đang gửi...' : 'Gửi báo cáo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
