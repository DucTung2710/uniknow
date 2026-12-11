import express from 'express';
import multer from 'multer';
import {
  ADMIN_REMOVED_TEXT,
  MAX_CHAT_UPLOAD_BYTES,
  TEACHER_REMOVED_TEXT,
  assertCanCreateGroup,
  assertCanEditMessage,
  assertCanManageClassRoom,
  assertCanManageGroupRoom,
  assertCanPinMessage,
  assertCanSendMessage,
  assertRoomAccess,
  canAccessRoom,
  canViewRoomModeration,
  isClassManager,
  isWithinQuietHours,
  normalizeQuietHours,
  resolveDeletePermission,
  sanitizeChatText,
  sanitizeRoomName,
  validateChatUpload,
} from './rbac';
import type { ChatSocketHub } from './socket';
import type { ChatStorage } from './storage';
import {
  ChatError,
  type ChatAuthProvider,
  type ChatGroupType,
  type ChatMessage,
  type ChatRoom,
  type ChatUser,
} from './types';

interface ChatAuthedRequest extends express.Request {
  chatUser?: ChatUser;
}

function getBearerToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim() || undefined;
  }
  return undefined;
}

function wrapAsync(
  handler: (req: express.Request, res: express.Response) => Promise<void> | void
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
  };
}

export function createChatRouter(deps: {
  authProvider: ChatAuthProvider;
  storage: ChatStorage;
  socketHub: ChatSocketHub;
}): express.Router {
  const { authProvider, storage, socketHub } = deps;
  const router = express.Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_CHAT_UPLOAD_BYTES,
      files: 1,
    },
  });

  // Ensure every /api/chat route is strictly authenticated
  router.use((req, res, next) => {
    const existingAuthUser = (req as { authUser?: { id: string; role?: string } }).authUser;
    let chatUser: ChatUser | null = null;
    if (existingAuthUser?.id && authProvider.findUserById) {
      chatUser = authProvider.findUserById(existingAuthUser.id);
      if (!chatUser && existingAuthUser.role === 'TEACHER') {
        res.status(403).json({
          error: 'Tài khoản giáo viên cần được phê duyệt trước khi sử dụng Tin nhắn.',
        });
        return;
      }
    }
    if (!chatUser) {
      chatUser = authProvider.authenticate(getBearerToken(req));
    }
    if (!chatUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    (req as ChatAuthedRequest).chatUser = chatUser;
    next();
  });

  const buildUsersMap = () => {
    const onlineSet = new Set(socketHub.getOnlineUserIds());
    const users = authProvider.listUsers().map((u) => ({
      ...u,
      isOnline: onlineSet.has(u.id),
    }));
    const map = new Map<string, ChatUser>();
    for (const u of users) map.set(u.id, u);
    return { users, map, onlineSet };
  };

  const enrichMessage = (msg: ChatMessage, usersMap: Map<string, ChatUser>): ChatMessage => {
    const sender = usersMap.get(msg.senderId);
    const isRemoved = Boolean(msg.removedAt);
    return {
      ...msg,
      senderName: sender?.fullName || msg.senderName || 'Người dùng',
      senderAvatar: sender?.avatar,
      senderRole: sender?.role || msg.senderRole || 'student',
      text: isRemoved
        ? msg.removedByRole === 'admin'
          ? ADMIN_REMOVED_TEXT
          : TEACHER_REMOVED_TEXT
        : msg.text,
      attachment: isRemoved ? undefined : msg.attachment,
      attachmentId: isRemoved ? undefined : msg.attachmentId,
    };
  };

  const enrichRoom = (
    room: ChatRoom,
    actor: ChatUser,
    usersMap: Map<string, ChatUser>,
    onlineSet: Set<string>
  ) => {
    const lastRaw = storage.getLastRoomMessage(room.id);
    const lastMessage = lastRaw ? enrichMessage(lastRaw, usersMap) : undefined;
    const pinnedRaw = room.pinnedMessageId
      ? storage.findMessageById(room.id, room.pinnedMessageId)
      : undefined;
    const pinnedMessage =
      pinnedRaw && !pinnedRaw.removedAt ? enrichMessage(pinnedRaw, usersMap) : undefined;

    let displayName = room.name;
    let partner: ChatUser | undefined;
    if (room.kind === 'direct') {
      const partnerId = room.memberIds.find((id) => id !== actor.id) || actor.id;
      partner = usersMap.get(partnerId);
      if (partner) {
        displayName = partner.fullName;
      }
    }

    const quietActive =
      room.kind === 'group' && room.groupType === 'class' && isWithinQuietHours(room.quietHours);

    return {
      ...room,
      name: displayName,
      announcementMode: Boolean(room.announcementOnly),
      quietHoursActive: quietActive,
      unreadCount: storage.getUnreadCount(room.id, actor.id),
      lastMessage,
      pinnedMessage,
      partnerId: partner?.id,
      partnerAvatar: partner?.avatar,
      partnerRole: partner?.role,
      partnerOnline: partner ? onlineSet.has(partner.id) : false,
    };
  };

  const filterDirectoryUsers = (
    actor: ChatUser,
    allUsers: ChatUser[],
    accessibleRooms: ChatRoom[]
  ): ChatUser[] => {
    const roomMemberIds = new Set<string>();
    for (const r of accessibleRooms) {
      for (const id of r.memberIds) roomMemberIds.add(id);
    }
    const friendIds = new Set<string>(storage.getAcceptedFriendIds(actor.id));
    for (const fr of storage.listFriendRequestsForUser(actor.id)) {
      friendIds.add(fr.fromUserId);
      friendIds.add(fr.toUserId);
    }
    const visibleIds = authProvider.getVisibleUserIds
      ? authProvider.getVisibleUserIds(actor, roomMemberIds, friendIds)
      : null;

    return allUsers
      .filter((u) => !visibleIds || visibleIds.has(u.id))
      .map((u) => {
        if (authProvider.canViewStudentCode && !authProvider.canViewStudentCode(actor, u.id)) {
          const { schoolStudentCode: _omitted, ...rest } = u;
          return rest;
        }
        return u;
      });
  };

  const getBootstrapPayload = (actor: ChatUser) => {
    const { users: allUsers, map, onlineSet } = buildUsersMap();
    const accessibleRooms = storage
      .listRooms()
      .filter((r) => canAccessRoom(actor, r));
    const rooms = accessibleRooms
      .map((r) => enrichRoom(r, actor, map, onlineSet))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const unreadByRoom: Record<string, number> = {};
    let totalUnread = 0;
    for (const r of rooms) {
      unreadByRoom[r.id] = r.unreadCount;
      totalUnread += r.unreadCount;
    }

    return {
      currentUser: map.get(actor.id) || actor,
      users: filterDirectoryUsers(actor, allUsers, accessibleRooms),
      rooms,
      unreadByRoom,
      totalUnread,
      friends: storage.getAcceptedFriendIds(actor.id),
      friendRequests: storage.listFriendRequestsForUser(actor.id),
      blockedUserIds: storage.listBlockedIds(actor.id),
    };
  };

  // GET /api/chat/bootstrap
  router.get('/bootstrap', (req, res) => {
    const actor = (req as ChatAuthedRequest).chatUser!;
    res.json(getBootstrapPayload(actor));
  });

  // GET /api/chat/unread
  router.get('/unread', (req, res) => {
    const actor = (req as ChatAuthedRequest).chatUser!;
    const { unreadByRoom, totalUnread } = getBootstrapPayload(actor);
    res.json({ unreadByRoom, totalUnread });
  });

  // GET /api/chat/users
  router.get('/users', (req, res) => {
    const actor = (req as ChatAuthedRequest).chatUser!;
    const { users: allUsers } = buildUsersMap();
    const accessibleRooms = storage.listRooms().filter((r) => canAccessRoom(actor, r));
    res.json({ users: filterDirectoryUsers(actor, allUsers, accessibleRooms) });
  });

  // GET /api/chat/rooms
  router.get('/rooms', (req, res) => {
    const actor = (req as ChatAuthedRequest).chatUser!;
    const { rooms, unreadByRoom, totalUnread } = getBootstrapPayload(actor);
    res.json({ rooms, unreadByRoom, totalUnread });
  });

  // POST /api/chat/rooms/direct (1-1 across all roles)
  router.post(
    '/rooms/direct',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const targetUserId = String(req.body?.targetUserId || '').trim();
      if (!targetUserId) {
        throw new ChatError(400, 'Thiếu targetUserId để tạo hội thoại 1-1.');
      }
      if (targetUserId === actor.id) {
        throw new ChatError(400, 'Không thể tự tạo hội thoại 1-1 với chính mình.');
      }
      const { map, onlineSet } = buildUsersMap();
      const target = map.get(targetUserId);
      if (!target) {
        throw new ChatError(404, 'Không tìm thấy người dùng.');
      }

      const existing = storage.findDirectRoom(actor.id, target.id);
      const room = existing || storage.createDirectRoom(actor.id, target.id, target.fullName);
      if (!existing) {
        socketHub.publishRoomChange(room.id, room.memberIds, 'room_created');
      }
      res.status(existing ? 200 : 201).json({
        room: enrichRoom(room, actor, map, onlineSet),
      });
    })
  );

  // POST /api/chat/rooms (create 'class' or 'study' group, or 'direct')
  router.post(
    '/rooms',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const body = req.body || {};

      if (body.kind === 'direct') {
        const targetUserId = String(body.targetUserId || '').trim();
        if (!targetUserId || targetUserId === actor.id) {
          throw new ChatError(400, 'targetUserId không hợp lệ.');
        }
        const { map, onlineSet } = buildUsersMap();
        const target = map.get(targetUserId);
        if (!target) {
          throw new ChatError(404, 'Không tìm thấy người dùng.');
        }
        const existing = storage.findDirectRoom(actor.id, target.id);
        const room = existing || storage.createDirectRoom(actor.id, target.id, target.fullName);
        if (!existing) {
          socketHub.publishRoomChange(room.id, room.memberIds, 'room_created');
        }
        res.status(existing ? 200 : 201).json({
          room: enrichRoom(room, actor, map, onlineSet),
        });
        return;
      }

      const groupType: ChatGroupType = body.groupType === 'class' ? 'class' : 'study';
      assertCanCreateGroup(actor, groupType);

      const name = sanitizeRoomName(body.name);
      const description = body.description ? sanitizeChatText(body.description, 300) : undefined;
      const { map, onlineSet } = buildUsersMap();
      const rawMembers = Array.isArray(body.memberIds) ? body.memberIds : [];
      const validMemberIds = rawMembers
        .map((id: unknown) => String(id || '').trim())
        .filter((id: string) => id && map.has(id));

      const announcementOnly =
        groupType === 'class' ? Boolean(body.announcementMode ?? body.announcementOnly) : false;
      const quietHours =
        groupType === 'class' && body.quietHours ? normalizeQuietHours(body.quietHours) : undefined;

      const room = storage.createGroupRoom({
        groupType,
        name,
        description,
        ownerId: actor.id,
        memberIds: validMemberIds,
        announcementOnly,
        quietHours,
      });

      socketHub.publishRoomChange(room.id, room.memberIds, 'room_created');
      res.status(201).json({ room: enrichRoom(room, actor, map, onlineSet) });
    })
  );

  // PATCH /api/chat/rooms/:roomId (rename, announcementMode, quietHours)
  router.patch(
    '/rooms/:roomId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) {
        throw new ChatError(404, 'Không tìm thấy phòng chat.');
      }

      const body = req.body || {};
      const hasAnnouncementUpdate =
        body.announcementMode !== undefined || body.announcementOnly !== undefined;
      const hasQuietHoursUpdate = body.quietHours !== undefined;
      const hasModeratorUpdate = body.moderatorIds !== undefined;
      const hasMetaUpdate = body.name !== undefined || body.description !== undefined;

      if (hasAnnouncementUpdate || hasQuietHoursUpdate || hasModeratorUpdate) {
        assertCanManageClassRoom(actor, room);
      }
      if (hasMetaUpdate) {
        assertCanManageGroupRoom(actor, room);
      }
      if (!hasAnnouncementUpdate && !hasQuietHoursUpdate && !hasModeratorUpdate && !hasMetaUpdate) {
        throw new ChatError(400, 'Không có trường dữ liệu cần cập nhật.');
      }

      const { map, onlineSet } = buildUsersMap();
      const nextModeratorIds: string[] | undefined = hasModeratorUpdate
        ? Array.from(
            new Set<string>(
              (Array.isArray(body.moderatorIds) ? body.moderatorIds : [])
                .map((id: unknown) => String(id || '').trim())
                .filter((id: string) => {
                  if (!id || !room.memberIds.includes(id) || id === room.ownerId) return false;
                  const member = map.get(id);
                  return Boolean(member && isClassManager(member));
                })
            )
          )
        : room.moderatorIds;

      const nextName = body.name !== undefined ? sanitizeRoomName(body.name) : room.name;
      const nextDesc =
        body.description !== undefined
          ? sanitizeChatText(body.description, 300) || undefined
          : room.description;
      const nextAnnouncement = hasAnnouncementUpdate
        ? Boolean(body.announcementMode ?? body.announcementOnly)
        : room.announcementOnly;
      const nextQuietHours = hasQuietHoursUpdate
        ? body.quietHours === null
          ? undefined
          : normalizeQuietHours(body.quietHours)
        : room.quietHours;

      const updated = storage.updateRoom(room.id, (prev) => ({
        ...prev,
        name: nextName,
        description: nextDesc,
        announcementOnly: nextAnnouncement,
        announcementMode: nextAnnouncement,
        quietHours: nextQuietHours,
        ...(hasModeratorUpdate ? { moderatorIds: nextModeratorIds } : {}),
      }))!;

      socketHub.publishRoomChange(updated.id, updated.memberIds, 'room_updated');
      res.json({ room: enrichRoom(updated, actor, map, onlineSet) });
    })
  );

  // POST /api/chat/rooms/:roomId/members
  router.post(
    '/rooms/:roomId/members',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');

      assertCanManageGroupRoom(actor, room);

      const { map, onlineSet } = buildUsersMap();
      const incomingIds: string[] = Array.isArray(req.body?.userIds)
        ? req.body.userIds.map((x: unknown) => String(x || '').trim())
        : req.body?.userId
        ? [String(req.body.userId).trim()]
        : [];

      const validAdd = incomingIds.filter((id) => id && map.has(id));
      if (validAdd.length === 0) {
        throw new ChatError(400, 'Vui lòng chọn ít nhất một thành viên hợp lệ.');
      }

      const updated = storage.updateRoom(room.id, (prev) => ({
        ...prev,
        memberIds: Array.from(new Set([...prev.memberIds, ...validAdd])),
      }))!;

      socketHub.publishRoomChange(updated.id, updated.memberIds, 'members_updated');
      res.json({ room: enrichRoom(updated, actor, map, onlineSet) });
    })
  );

  // DELETE /api/chat/rooms/:roomId/members/:userId
  router.delete(
    '/rooms/:roomId/members/:userId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');
      if (room.kind !== 'group') {
        throw new ChatError(403, 'Không thể xóa thành viên khỏi hội thoại 1-1.');
      }

      const targetUserId = req.params.userId;
      if (room.groupType === 'class') {
        assertCanManageClassRoom(actor, room);
      } else if (targetUserId !== actor.id) {
        assertCanManageGroupRoom(actor, room);
      }

      if (targetUserId === room.ownerId && actor.role !== 'admin') {
        throw new ChatError(400, 'Không thể xóa chủ nhóm khỏi nhóm.');
      }

      const prevMembers = [...room.memberIds];
      const updated = storage.updateRoom(room.id, (prev) => ({
        ...prev,
        memberIds: prev.memberIds.filter((id) => id !== targetUserId),
      }))!;

      const { map, onlineSet } = buildUsersMap();
      socketHub.publishRoomChange(
        updated.id,
        Array.from(new Set([...prevMembers, ...updated.memberIds])),
        'members_updated'
      );
      res.json({ room: enrichRoom(updated, actor, map, onlineSet) });
    })
  );

  // GET /api/chat/rooms/:roomId/messages
  router.get(
    '/rooms/:roomId/messages',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');
      assertRoomAccess(actor, room);

      const { map, onlineSet } = buildUsersMap();
      const messages = storage
        .listRoomMessages(room.id)
        .map((m) => enrichMessage(m, map));
      const members = room.memberIds
        .map((id) => map.get(id))
        .filter((u): u is ChatUser => Boolean(u));

      res.json({
        room: enrichRoom(room, actor, map, onlineSet),
        messages,
        members,
      });
    })
  );

  // POST /api/chat/rooms/:roomId/messages
  router.post(
    '/rooms/:roomId/messages',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');

      assertCanSendMessage(actor, room);
      if (room.kind === 'direct') {
        const otherId = room.memberIds.find((id) => id !== actor.id);
        if (otherId && storage.isBlockedBetween(actor.id, otherId)) {
          throw new ChatError(403, 'Không thể gửi tin nhắn: một trong hai người đã chặn người kia.');
        }
      }

      const text = sanitizeChatText(req.body?.text ?? '');
      const attachmentId = req.body?.attachmentId
        ? String(req.body.attachmentId).trim()
        : undefined;

      if (!text && !attachmentId) {
        throw new ChatError(400, 'Vui lòng nhập nội dung tin nhắn hoặc đính kèm tệp.');
      }

      if (attachmentId) {
        const att = storage.findAttachmentById(attachmentId);
        if (!att || att.roomId !== room.id || att.uploaderId !== actor.id) {
          throw new ChatError(403, 'Tệp đính kèm không hợp lệ hoặc không thuộc phòng chat này.');
        }
      }

      let replyTo: ChatMessage['replyTo'];
      if (req.body?.replyToId || req.body?.replyTo?.id) {
        const refId = String(req.body?.replyToId || req.body?.replyTo?.id);
        const refMsg = storage.findMessageById(room.id, refId);
        if (refMsg && !refMsg.removedAt) {
          const { map } = buildUsersMap();
          const refSender = map.get(refMsg.senderId);
          replyTo = {
            id: refMsg.id,
            senderId: refMsg.senderId,
            senderName: refSender?.fullName || 'Người dùng',
            text: refMsg.text
              ? refMsg.text.slice(0, 120)
              : refMsg.attachment?.name || 'Tệp đính kèm',
          };
        }
      }

      const created = storage.addMessage({
        roomId: room.id,
        senderId: actor.id,
        text,
        attachmentId,
        replyTo,
      });

      const { map } = buildUsersMap();
      const enriched = enrichMessage(created, map);
      socketHub.publishRoomChange(room.id, room.memberIds, 'message_created', {
        message: enriched,
      });
      res.status(201).json({ message: enriched });
    })
  );

  // PATCH /api/chat/rooms/:roomId/messages/:messageId
  router.patch(
    '/rooms/:roomId/messages/:messageId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');
      const existing = storage.findMessageById(room.id, req.params.messageId);
      if (!existing) throw new ChatError(404, 'Không tìm thấy tin nhắn.');

      assertCanEditMessage(actor, room, existing);

      const newText = sanitizeChatText(req.body?.text ?? '');
      if (!newText && !existing.attachmentId) {
        throw new ChatError(400, 'Nội dung tin nhắn không được để trống.');
      }

      const updated = storage.updateMessage(room.id, existing.id, (prev) => ({
        ...prev,
        text: newText,
        isEdited: true,
        editedAt: new Date().toISOString(),
      }))!;

      const { map } = buildUsersMap();
      const enriched = enrichMessage(updated, map);
      socketHub.publishRoomChange(room.id, room.memberIds, 'message_updated', {
        message: enriched,
      });
      res.json({ message: enriched });
    })
  );

  // DELETE /api/chat/rooms/:roomId/messages/:messageId
  router.delete(
    '/rooms/:roomId/messages/:messageId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');
      const existing = storage.findMessageById(room.id, req.params.messageId);
      if (!existing) throw new ChatError(404, 'Không tìm thấy tin nhắn.');

      const { map } = buildUsersMap();
      const sender = map.get(existing.senderId);
      const senderRole = sender?.role || 'student';

      const mode = resolveDeletePermission(actor, room, existing, senderRole);
      if (mode === 'self_delete') {
        storage.deleteMessageHard(room.id, existing.id);
        socketHub.publishRoomChange(room.id, room.memberIds, 'message_deleted', {
          messageId: existing.id,
        });
        res.json({ success: true, mode, deletedId: existing.id });
        return;
      }

      // Teacher / Admin moderation removal in Class group
      const removedText = actor.role === 'admin' ? ADMIN_REMOVED_TEXT : TEACHER_REMOVED_TEXT;
      const originalSnippet = existing.text.slice(0, 120);
      if (existing.attachmentId) {
        storage.markAttachmentRemoved(existing.attachmentId);
      }
      const updated = storage.updateMessage(room.id, existing.id, (prev) => ({
        ...prev,
        text: removedText,
        attachmentId: undefined,
        removedAt: new Date().toISOString(),
        removedBy: actor.id,
        removedByRole: actor.role,
      }))!;

      if (room.pinnedMessageId === existing.id) {
        storage.updateRoom(room.id, (prev) => ({ ...prev, pinnedMessageId: undefined }));
      }

      const auditEntry = storage.appendAuditLog({
        action: 'REMOVE_STUDENT_MESSAGE',
        actorId: actor.id,
        actorRole: actor.role,
        actorName: actor.fullName,
        roomId: room.id,
        targetMessageId: existing.id,
        targetUserId: existing.senderId,
        details: `Gỡ tin nhắn "${originalSnippet || '[Tệp đính kèm]'}" trong "${room.name}"`,
      });

      const enriched = enrichMessage(updated, map);
      socketHub.publishRoomChange(room.id, room.memberIds, 'message_removed', {
        message: enriched,
      });
      res.json({ success: true, mode, message: enriched, auditLog: auditEntry });
    })
  );

  // POST /api/chat/rooms/:roomId/messages/:messageId/react
  router.post(
    '/rooms/:roomId/messages/:messageId/react',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');
      assertRoomAccess(actor, room);

      const existing = storage.findMessageById(room.id, req.params.messageId);
      if (!existing || existing.removedAt) {
        throw new ChatError(404, 'Không tìm thấy tin nhắn hợp lệ để thả cảm xúc.');
      }

      const emoji = sanitizeChatText(req.body?.emoji, 16);
      if (!emoji) throw new ChatError(400, 'Thiếu emoji hợp lệ.');

      const updated = storage.updateMessage(room.id, existing.id, (prev) => {
        const nextReactions = { ...(prev.reactions || {}) };
        const users = [...(nextReactions[emoji] || [])];
        const idx = users.indexOf(actor.id);
        if (idx >= 0) {
          users.splice(idx, 1);
          if (users.length === 0) delete nextReactions[emoji];
          else nextReactions[emoji] = users;
        } else {
          users.push(actor.id);
          nextReactions[emoji] = users;
        }
        return { ...prev, reactions: nextReactions };
      })!;

      const { map } = buildUsersMap();
      const enriched = enrichMessage(updated, map);
      socketHub.publishRoomChange(room.id, room.memberIds, 'message_reacted', {
        message: enriched,
      });
      res.json({ message: enriched });
    })
  );

  // POST /api/chat/rooms/:roomId/pin
  router.post(
    '/rooms/:roomId/pin',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');

      assertCanPinMessage(actor, room);

      const messageId = req.body?.messageId ? String(req.body.messageId).trim() : undefined;
      if (messageId) {
        const msg = storage.findMessageById(room.id, messageId);
        if (!msg || msg.removedAt) {
          throw new ChatError(404, 'Không tìm thấy tin nhắn hợp lệ để ghim.');
        }
      }

      const updated = storage.updateRoom(room.id, (prev) => ({
        ...prev,
        pinnedMessageId: messageId || undefined,
      }))!;

      const { map, onlineSet } = buildUsersMap();
      socketHub.publishRoomChange(updated.id, updated.memberIds, 'room_pinned');
      res.json({ room: enrichRoom(updated, actor, map, onlineSet) });
    })
  );

  // POST /api/chat/rooms/:roomId/read
  router.post(
    '/rooms/:roomId/read',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');
      assertRoomAccess(actor, room);

      const seq = req.body?.sequence !== undefined ? Number(req.body.sequence) : undefined;
      const readSequence = storage.markRoomRead(room.id, actor.id, seq);
      socketHub.sendUnreadSync(actor.id);
      res.json({ success: true, readSequence });
    })
  );

  // Shared upload handler for /rooms/:roomId/uploads and /uploads
  const handleFileUpload: express.RequestHandler = (req, res, next) => {
    upload.single('file')(req, res, (multerErr: unknown) => {
      if (multerErr) {
        if (multerErr instanceof multer.MulterError && multerErr.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'Dung lượng tệp vượt quá giới hạn tối đa 10MB.' });
          return;
        }
        res.status(400).json({
          error: multerErr instanceof Error ? multerErr.message : 'Lỗi tải tệp lên.',
        });
        return;
      }

      try {
        const actor = (req as ChatAuthedRequest).chatUser!;
        const roomId = String(req.params.roomId || req.body?.roomId || req.query?.roomId || '').trim();
        if (!roomId) {
          throw new ChatError(400, 'Thiếu roomId khi tải tệp lên.');
        }
        const room = storage.findRoomById(roomId);
        if (!room) {
          throw new ChatError(404, 'Không tìm thấy phòng chat.');
        }

        assertCanSendMessage(actor, room);

        const file = req.file;
        if (!file) {
          throw new ChatError(400, 'Vui lòng chọn tệp để tải lên.');
        }

        const validated = validateChatUpload({
          originalName: file.originalname,
          mimeType: file.mimetype,
          buffer: file.buffer,
        });

        const attachment = storage.saveAttachment({
          roomId: room.id,
          uploaderId: actor.id,
          originalName: validated.safeOriginalName,
          mimeType: validated.mimeType,
          kind: validated.kind,
          ext: validated.ext,
          buffer: file.buffer,
        });

        res.status(201).json({ attachment });
      } catch (err) {
        next(err);
      }
    });
  };

  router.post('/rooms/:roomId/uploads', handleFileUpload);
  router.post('/uploads', handleFileUpload);

  // GET /api/chat/uploads/:attachmentId
  router.get(
    '/uploads/:attachmentId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const att = storage.findAttachmentById(req.params.attachmentId);
      if (!att) {
        throw new ChatError(404, 'Không tìm thấy tệp đính kèm.');
      }
      const room = storage.findRoomById(att.roomId);
      if (!room) {
        throw new ChatError(404, 'Phòng chat của tệp không tồn tại.');
      }
      assertRoomAccess(actor, room);

      const parentMsg = storage
        .listRoomMessages(room.id)
        .find((m) => m.attachmentId === att.id);
      if (att.removedAt || parentMsg?.removedAt) {
        throw new ChatError(404, 'Tệp đính kèm không còn khả dụng vì tin nhắn đã bị gỡ bỏ.');
      }

      const filePath = storage.resolveAttachmentFilePath(att);
      if (!filePath) {
        throw new ChatError(404, 'Tệp trên máy chủ không tồn tại.');
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('Content-Type', att.mimeType);
      const safeDownloadName = att.name.replace(/["\r\n]/g, '_');
      res.setHeader(
        'Content-Disposition',
        att.kind === 'image'
          ? `inline; filename="${safeDownloadName}"`
          : `attachment; filename="${safeDownloadName}"`
      );
      res.sendFile(filePath);
    })
  );

  // POST /api/chat/rooms/:roomId/messages/:messageId/report
  router.post(
    '/rooms/:roomId/messages/:messageId/report',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const room = storage.findRoomById(req.params.roomId);
      if (!room) throw new ChatError(404, 'Không tìm thấy phòng chat.');
      assertRoomAccess(actor, room);

      const msg = storage.findMessageById(room.id, req.params.messageId);
      if (!msg) throw new ChatError(404, 'Không tìm thấy tin nhắn để báo cáo.');
      if (msg.removedAt) {
        throw new ChatError(400, 'Không thể báo cáo tin nhắn đã bị gỡ bỏ.');
      }

      const existingReports = storage.listReports(room.id);
      if (existingReports.some((r) => r.messageId === msg.id && r.reporterId === actor.id)) {
        throw new ChatError(409, 'Bạn đã báo cáo tin nhắn này trước đó.');
      }

      const reason = sanitizeChatText(req.body?.reason, 500);
      if (reason.length < 3) {
        throw new ChatError(400, 'Vui lòng nhập lý do báo cáo (tối thiểu 3 ký tự).');
      }

      const report = storage.appendReport({
        roomId: room.id,
        messageId: msg.id,
        reporterId: actor.id,
        reporterName: actor.fullName,
        reason,
      });

      res.status(201).json({ report });
    })
  );

  // GET /api/chat/audit (room manager / admin moderation logs)
  router.get(
    '/audit',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      if (!isClassManager(actor)) {
        throw new ChatError(403, 'Chỉ giáo viên hoặc quản trị viên mới được xem nhật ký kiểm duyệt.');
      }
      const roomId = typeof req.query.roomId === 'string' ? req.query.roomId : undefined;
      if (roomId && actor.role !== 'admin') {
        const room = storage.findRoomById(roomId);
        if (!room || !canViewRoomModeration(actor, room)) {
          throw new ChatError(403, 'Chỉ giáo viên quản lý phòng hoặc quản trị viên mới được xem nhật ký kiểm duyệt của phòng này.');
        }
      }
      let logs = storage.listAuditLogs(roomId);
      if (actor.role !== 'admin') {
        const managedIds = new Set(
          storage.listRooms().filter((r) => canViewRoomModeration(actor, r)).map((r) => r.id)
        );
        logs = logs.filter((l) => managedIds.has(l.roomId));
      }
      res.json({ items: logs });
    })
  );

  // GET /api/chat/reports (room manager / admin view)
  router.get(
    '/reports',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      if (!isClassManager(actor)) {
        throw new ChatError(403, 'Chỉ giáo viên hoặc quản trị viên mới được xem danh sách báo cáo.');
      }
      const roomId = typeof req.query.roomId === 'string' ? req.query.roomId : undefined;
      if (roomId && actor.role !== 'admin') {
        const room = storage.findRoomById(roomId);
        if (!room || !canViewRoomModeration(actor, room)) {
          throw new ChatError(403, 'Chỉ giáo viên quản lý phòng hoặc quản trị viên mới được xem báo cáo của phòng này.');
        }
      }
      let reports = storage.listReports(roomId);
      if (actor.role !== 'admin') {
        const managedIds = new Set(
          storage.listRooms().filter((r) => canViewRoomModeration(actor, r)).map((r) => r.id)
        );
        reports = reports.filter((r) => managedIds.has(r.roomId));
      }
      res.json({ items: reports });
    })
  );

  // ============================================================================
  // FRIENDS & FRIEND REQUESTS ROUTES
  // ============================================================================
  router.get('/friends', (req, res) => {
    const actor = (req as ChatAuthedRequest).chatUser!;
    res.json({
      friends: storage.getAcceptedFriendIds(actor.id),
      friendRequests: storage.listFriendRequestsForUser(actor.id),
      blockedUserIds: storage.listBlockedIds(actor.id),
    });
  });

  router.get(
    '/friends/lookup',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const rawCode = String(req.query?.code || '').trim().toUpperCase();
      if (!rawCode) {
        throw new ChatError(400, 'Vui lòng nhập mã kết bạn hoặc mã số học sinh.');
      }
      const { users } = buildUsersMap();
      const matched = users.find(
        (u) =>
          (u.friendCode || '').toUpperCase() === rawCode ||
          (u.schoolStudentCode || '').toUpperCase() === rawCode
      );
      if (!matched) {
        throw new ChatError(404, `Không tìm thấy tài khoản nào với mã "${rawCode}".`);
      }
      if (matched.id === actor.id) {
        throw new ChatError(400, 'Đây chính là mã tài khoản của bạn.');
      }
      res.json({ user: matched });
    })
  );

  router.post(
    '/friends/request',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const rawTargetId = String(req.body?.targetUserId || '').trim();
      const rawCode = String(req.body?.code || '').trim().toUpperCase();
      const { users, map } = buildUsersMap();

      let targetUserId = rawTargetId;
      if (!targetUserId && rawCode) {
        const matched = users.find(
          (u) =>
            (u.friendCode || '').toUpperCase() === rawCode ||
            (u.schoolStudentCode || '').toUpperCase() === rawCode
        );
        if (!matched) {
          throw new ChatError(404, `Không tìm thấy tài khoản nào với mã "${rawCode}".`);
        }
        targetUserId = matched.id;
      }

      if (!targetUserId) {
        throw new ChatError(400, 'Thiếu targetUserId hoặc mã kết bạn để gửi lời mời.');
      }
      if (targetUserId === actor.id) {
        throw new ChatError(400, 'Không thể tự gửi lời mời kết bạn cho chính mình.');
      }
      if (!map.has(targetUserId)) {
        throw new ChatError(404, 'Không tìm thấy người dùng muốn kết bạn.');
      }
      if (storage.isBlockedBetween(actor.id, targetUserId)) {
        throw new ChatError(403, 'Không thể gửi lời mời kết bạn tới người dùng này.');
      }
      const result = storage.sendFriendRequest(actor.id, targetUserId);
      socketHub.publishRoomChange('friends', [actor.id, targetUserId], 'friend_updated');
      res.status(result.autoAccepted ? 200 : 201).json(result);
    })
  );

  router.post(
    '/friends/requests/:requestId/respond',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const action = String(req.body?.action || '').trim();
      if (action !== 'accept' && action !== 'reject' && action !== 'cancel') {
        throw new ChatError(400, 'Hành động phản hồi kết bạn không hợp lệ.');
      }
      const outcome = storage.respondFriendRequest(req.params.requestId, actor.id, action);
      if (!outcome.ok) {
        throw new ChatError(outcome.status, outcome.error);
      }
      const item = outcome.request || outcome.removed;
      if (item) {
        socketHub.publishRoomChange('friends', [item.fromUserId, item.toUserId], 'friend_updated');
      }
      res.json({ success: true });
    })
  );

  router.delete(
    '/friends/:friendUserId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const friendUserId = String(req.params.friendUserId || '').trim();
      if (!friendUserId) {
        throw new ChatError(400, 'Thiếu mã người bạn cần hủy.');
      }
      storage.removeFriend(actor.id, friendUserId);
      socketHub.publishRoomChange('friends', [actor.id, friendUserId], 'friend_updated');
      res.json({ success: true });
    })
  );

  router.post(
    '/blocks/:userId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      const targetId = String(req.params.userId || '').trim();
      if (!targetId || targetId === actor.id) {
        throw new ChatError(400, 'Không thể chặn tài khoản này.');
      }
      if (!buildUsersMap().map.has(targetId)) {
        throw new ChatError(404, 'Không tìm thấy người dùng cần chặn.');
      }
      storage.blockUser(actor.id, targetId);
      socketHub.publishRoomChange('friends', [actor.id, targetId], 'friend_updated');
      res.json({ success: true, blockedUserIds: storage.listBlockedIds(actor.id) });
    })
  );

  router.delete(
    '/blocks/:userId',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      storage.unblockUser(actor.id, String(req.params.userId || '').trim());
      socketHub.publishRoomChange('friends', [actor.id], 'friend_updated');
      res.json({ success: true, blockedUserIds: storage.listBlockedIds(actor.id) });
    })
  );

  router.post(
    '/profile/avatar',
    wrapAsync((req, res) => {
      const actor = (req as ChatAuthedRequest).chatUser!;
      if (!authProvider.updateUserAvatar) {
        throw new ChatError(501, 'Máy chủ chưa hỗ trợ cập nhật ảnh đại diện.');
      }
      const raw = req.body?.avatarUrl;
      if (raw !== null && raw !== undefined && typeof raw !== 'string') {
        throw new ChatError(400, 'Định dạng ảnh đại diện không hợp lệ.');
      }
      const updated = authProvider.updateUserAvatar(actor.id, raw);
      if (!updated) {
        throw new ChatError(400, 'Ảnh đại diện không hợp lệ hoặc vượt quá dung lượng cho phép.');
      }
      const { users } = buildUsersMap();
      socketHub.publishRoomChange(
        'profile',
        users.map((u) => u.id),
        'avatar_updated'
      );
      res.json({ user: updated });
    })
  );

  // Centralized error formatter for ChatError & unexpected errors
  router.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof ChatError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('[chat-api] Unhandled error:', err);
      res.status(500).json({ error: 'Lỗi máy chủ nội bộ trong phân hệ Tin nhắn.' });
    }
  );

  return router;
}
