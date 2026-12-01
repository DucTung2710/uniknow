import type http from 'http';
import {readSessionToken} from '../../src/server/sessionHttp';
import type stream from 'stream';
import { WebSocketServer, WebSocket } from 'ws';
import { canAccessRoom, getStudentPostBlockReason } from './rbac';
import type { ChatStorage } from './storage';
import type { ChatAuthProvider, ChatUser } from './types';
import type { RuntimeCacheAndBus } from '../storage/redisRuntime';

export interface ChatSocketHub {
  wss: WebSocketServer;
  handleUpgrade(req: http.IncomingMessage, socket: stream.Duplex, head: Buffer): void;
  publishRoomChange(
    roomId: string,
    recipientIds: string[],
    reason?: string,
    extra?: Record<string, unknown>
  ): void;
  sendUnreadSync(userId: string): void;
  getOnlineUserIds(): string[];
  close(): void;
}

export function createChatSocketHub(deps: {
  authProvider: ChatAuthProvider;
  storage: ChatStorage;
  runtimeBus?: RuntimeCacheAndBus;
}): ChatSocketHub {
  const { authProvider, storage, runtimeBus } = deps;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const userSockets = new Map<string, Set<WebSocket>>();
  const socketToUser = new Map<WebSocket, ChatUser>();
  let unsubBus: (() => void) | null = null;

  const computeUnreadSummary = (user: ChatUser) => {
    const rooms = storage.listRooms().filter((r) => canAccessRoom(user, r));
    const unreadByRoom: Record<string, number> = {};
    let totalUnread = 0;
    for (const r of rooms) {
      const count = storage.getUnreadCount(r.id, user.id);
      unreadByRoom[r.id] = count;
      totalUnread += count;
    }
    return { unreadByRoom, totalUnread };
  };

  const sendJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastPresence = () => {
    const onlineUserIds = Array.from(userSockets.keys());
    const frame = JSON.stringify({ type: 'presence', onlineUserIds });
    for (const sock of wss.clients) {
      if (sock.readyState === WebSocket.OPEN && socketToUser.has(sock)) {
        sock.send(frame);
      }
    }
  };

  const bindAuthenticatedSocket = (ws: WebSocket, user: ChatUser) => {
    const existing = socketToUser.get(ws);
    if (existing && existing.id === user.id) return;

    if (existing) {
      const prevSockets = userSockets.get(existing.id);
      prevSockets?.delete(ws);
      if (prevSockets && prevSockets.size === 0) {
        userSockets.delete(existing.id);
      }
    }

    socketToUser.set(ws, user);
    let set = userSockets.get(user.id);
    if (!set) {
      set = new Set();
      userSockets.set(user.id, set);
    }
    set.add(ws);

    const summary = computeUnreadSummary(user);
    sendJson(ws, {
      type: 'connected',
      userId: user.id,
      onlineUserIds: Array.from(userSockets.keys()),
      ...summary,
    });
    broadcastPresence();
  };

  const sendUnreadSync = (userId: string) => {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    const user = authProvider.findUserById?.(userId);
    if (!user) return;
    const summary = computeUnreadSummary(user);
    for (const ws of sockets) {
      sendJson(ws, { type: 'unread_sync', ...summary });
    }
  };

  const deliverLocalRoomChange = (
    roomId: string,
    recipientIds: string[],
    reason = 'updated',
    extra?: Record<string, unknown>
  ) => {
    const uniqueIds = Array.from(new Set(recipientIds));
    for (const uid of uniqueIds) {
      const sockets = userSockets.get(uid);
      if (sockets && sockets.size > 0) {
        for (const ws of sockets) {
          sendJson(ws, {
            type: 'chat.changed',
            roomId,
            reason,
            ...extra,
          });
        }
      }
      sendUnreadSync(uid);
    }
  };

  if (runtimeBus) {
    void runtimeBus
      .subscribeEvents('ws:chat:events', (evt) => {
        if (evt.kind === 'room_change' && typeof evt.roomId === 'string' && Array.isArray(evt.recipientIds)) {
          deliverLocalRoomChange(
            evt.roomId,
            evt.recipientIds as string[],
            typeof evt.reason === 'string' ? evt.reason : 'updated',
            evt.extra && typeof evt.extra === 'object' ? (evt.extra as Record<string, unknown>) : undefined
          );
        }
      })
      .then((unsub) => {
        unsubBus = unsub;
      });
  }

  const publishRoomChange = (
    roomId: string,
    recipientIds: string[],
    reason = 'updated',
    extra?: Record<string, unknown>
  ) => {
    deliverLocalRoomChange(roomId, recipientIds, reason, extra);
    if (runtimeBus) {
      void runtimeBus.publishEvent('ws:chat:events', {
        kind: 'room_change',
        roomId,
        recipientIds,
        reason,
        extra,
      });
    }
  };

  const extractToken = (req: http.IncomingMessage): string | undefined => {
    return readSessionToken(req.headers);
  };

  wss.on('connection', async (ws, req) => {
    const initialToken = extractToken(req);
    let initialUser: ChatUser | null = null;
    try { initialUser = initialToken ? await (authProvider.authenticateAsync?.(initialToken) ?? authProvider.authenticate(initialToken)) : null; }
    catch { ws.close(1011, 'Authentication unavailable'); return; }

    if (initialUser) {
      bindAuthenticatedSocket(ws, initialUser);
    } else if (initialToken) {
      // Explicit invalid token supplied on upgrade
      ws.close(4001, 'Unauthorized');
      return;
    }

    const authTimeout = !initialUser
      ? setTimeout(() => {
          if (!socketToUser.has(ws) && ws.readyState === WebSocket.OPEN) {
            ws.close(4001, 'Authentication timeout');
          }
        }, 5000)
      : null;

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          token?: string;
          roomId?: string;
          isTyping?: boolean;
        };

        if (msg.type === 'auth' && msg.token) {
          const authed = await (authProvider.authenticateAsync?.(msg.token) ?? authProvider.authenticate(msg.token));
          if (!authed) {
            ws.close(4001, 'Unauthorized');
            return;
          }
          if (authTimeout) clearTimeout(authTimeout);
          bindAuthenticatedSocket(ws, authed);
          return;
        }

        const actor = socketToUser.get(ws);
        if (!actor) {
          ws.close(4001, 'Unauthorized');
          return;
        }

        if (msg.type === 'ping') {
          sendJson(ws, { type: 'pong', serverTime: Date.now() });
          return;
        }

        if (msg.type === 'typing' && msg.roomId) {
          const room = storage.findRoomById(msg.roomId);
          if (!room || !canAccessRoom(actor, room)) return;
          if (msg.isTyping && getStudentPostBlockReason(actor, room)) return;
          if (room.kind === 'direct' && room.memberIds.some((id) => id !== actor.id && storage.isBlockedBetween(actor.id, id))) return;

          const frame = JSON.stringify({
            type: 'user_typing',
            roomId: room.id,
            userId: actor.id,
            username: actor.username,
            fullName: actor.fullName,
            isTyping: Boolean(msg.isTyping),
          });
          for (const memberId of room.memberIds) {
            if (memberId === actor.id) continue;
            const sockets = userSockets.get(memberId);
            if (!sockets) continue;
            for (const targetWs of sockets) {
              if (targetWs.readyState === WebSocket.OPEN) {
                targetWs.send(frame);
              }
            }
          }
        }
      } catch {
        // Ignore malformed JSON frames
      }
    });

    ws.on('close', () => {
      if (authTimeout) clearTimeout(authTimeout);
      const actor = socketToUser.get(ws);
      if (actor) {
        socketToUser.delete(ws);
        const set = userSockets.get(actor.id);
        set?.delete(ws);
        if (set && set.size === 0) {
          userSockets.delete(actor.id);
          broadcastPresence();
        }
      }
    });
  });

  return {
    wss,
    handleUpgrade(req, socket, head) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    },
    publishRoomChange,
    sendUnreadSync,
    getOnlineUserIds() {
      return Array.from(userSockets.keys());
    },
    close() {
      if (unsubBus) {
        unsubBus();
        unsubBus = null;
      }
      for (const client of wss.clients) {
        try {
          client.terminate();
        } catch {
          // ignore
        }
      }
      wss.close();
    },
  };
}
