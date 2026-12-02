import { getClientAuthHeaders } from '../../utils/securityCrypto';
import type {
  ChatAttachment,
  ChatAuditLogEntry,
  ChatBootstrapResponse,
  ChatFriendRequest,
  ChatGroupType,
  ChatMessage,
  ChatReport,
  ChatRoom,
  QuietHoursConfig,
} from './types';

export const CHAT_UNREAD_EVENT = 'uniknow:chat-unread';
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_UPLOAD_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
  '.docx',
  '.xlsx',
  '.pptx',
  '.txt',
];
const BLOCKED_EXECUTABLE_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.ps1', '.msi', '.vbs', '.js', '.mjs', '.cjs',
  '.ts', '.jar', '.com', '.scr', '.pif', '.dll', '.so', '.dylib', '.app', '.dmg',
  '.php', '.py', '.rb', '.pl', '.html', '.htm', '.svg',
]);

export function dispatchUnreadCount(totalUnread: number): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CHAT_UNREAD_EVENT, { detail: { totalUnread } }));
}

export function validateClientUploadFile(file: File): string | null {
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Tệp vượt quá dung lượng tối đa 10MB.';
  }
  if (file.size === 0) {
    return 'Tệp bị rỗng, vui lòng chọn tệp hợp lệ.';
  }
  const lower = file.name.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';
  if (BLOCKED_EXECUTABLE_EXTENSIONS.has(ext) || !ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) {
    return 'Chỉ cho phép ảnh (jpg, png, webp) và tài liệu (pdf, docx, xlsx, pptx, txt). Tệp thực thi bị chặn.';
  }
  return null;
}

async function chatFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...getClientAuthHeaders(),
    ...(init.headers as Record<string, string> | undefined),
  };
  if (!(init.body instanceof FormData) && init.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Lỗi kết nối (${res.status})`);
  }
  return data;
}

export const chatApi = {
  bootstrap(): Promise<ChatBootstrapResponse> {
    return chatFetch<ChatBootstrapResponse>('/api/chat/bootstrap');
  },

  async fetchUnreadCount(): Promise<number> {
    const res = await chatFetch<{ totalUnread: number }>('/api/chat/unread');
    return res.totalUnread || 0;
  },

  createDirectRoom(targetUserId: string): Promise<{ room: ChatRoom }> {
    return chatFetch('/api/chat/rooms/direct', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
  },

  createGroupRoom(payload: {
    groupType: ChatGroupType;
    name: string;
    description?: string;
    memberIds: string[];
    announcementMode?: boolean;
    quietHours?: QuietHoursConfig;
  }): Promise<{ room: ChatRoom }> {
    return chatFetch('/api/chat/rooms', {
      method: 'POST',
      body: JSON.stringify({ kind: 'group', ...payload }),
    });
  },

  updateRoom(
    roomId: string,
    payload: {
      name?: string;
      description?: string;
      announcementMode?: boolean;
      quietHours?: QuietHoursConfig | null;
    }
  ): Promise<{ room: ChatRoom }> {
    return chatFetch(`/api/chat/rooms/${encodeURIComponent(roomId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  addMembers(roomId: string, userIds: string[]): Promise<{ room: ChatRoom }> {
    return chatFetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/members`, {
      method: 'POST',
      body: JSON.stringify({ userIds }),
    });
  },

  removeMember(roomId: string, userId: string): Promise<{ room: ChatRoom }> {
    return chatFetch(
      `/api/chat/rooms/${encodeURIComponent(roomId)}/members/${encodeURIComponent(userId)}`,
      { method: 'DELETE' }
    );
  },

  getRoomMessages(roomId: string): Promise<{ room: ChatRoom; messages: ChatMessage[] }> {
    return chatFetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/messages`);
  },

  sendMessage(
    roomId: string,
    payload: { text: string; attachmentId?: string; replyToId?: string }
  ): Promise<{ message: ChatMessage }> {
    return chatFetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  editMessage(roomId: string, messageId: string, text: string): Promise<{ message: ChatMessage }> {
    return chatFetch(
      `/api/chat/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ text }),
      }
    );
  },

  deleteMessage(roomId: string, messageId: string): Promise<{ success: boolean }> {
    return chatFetch(
      `/api/chat/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}`,
      { method: 'DELETE' }
    );
  },

  toggleReaction(
    roomId: string,
    messageId: string,
    emoji: string
  ): Promise<{ message: ChatMessage }> {
    return chatFetch(
      `/api/chat/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}/react`,
      {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }
    );
  },

  pinMessage(roomId: string, messageId: string | null): Promise<{ room: ChatRoom }> {
    return chatFetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/pin`, {
      method: 'POST',
      body: JSON.stringify({ messageId }),
    });
  },

  markRoomRead(roomId: string, sequence?: number): Promise<{ success: boolean }> {
    return chatFetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/read`, {
      method: 'POST',
      body: JSON.stringify({ sequence }),
    });
  },

  uploadAttachment(roomId: string, file: File): Promise<{ attachment: ChatAttachment }> {
    const form = new FormData();
    form.append('file', file);
    return chatFetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/uploads`, {
      method: 'POST',
      body: form,
    });
  },

  reportMessage(
    roomId: string,
    messageId: string,
    reason: string
  ): Promise<{ report: ChatReport }> {
    return chatFetch(
      `/api/chat/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}/report`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
  },

  getAuditLogs(roomId?: string): Promise<{ items: ChatAuditLogEntry[] }> {
    const qs = roomId ? `?roomId=${encodeURIComponent(roomId)}` : '';
    return chatFetch(`/api/chat/audit${qs}`);
  },

  getReports(roomId?: string): Promise<{ items: ChatReport[] }> {
    const qs = roomId ? `?roomId=${encodeURIComponent(roomId)}` : '';
    return chatFetch(`/api/chat/reports${qs}`);
  },

  getFriends(): Promise<{ friends: string[]; friendRequests: ChatFriendRequest[] }> {
    return chatFetch('/api/chat/friends');
  },

  lookupFriendByCode(code: string): Promise<{ user: ChatBootstrapResponse['currentUser'] }> {
    return chatFetch(`/api/chat/friends/lookup?code=${encodeURIComponent(code.trim())}`);
  },

  sendFriendRequest(
    target: string | { targetUserId?: string; code?: string }
  ): Promise<{ request: ChatFriendRequest; autoAccepted: boolean }> {
    const body = typeof target === 'string' ? { targetUserId: target } : target;
    return chatFetch('/api/chat/friends/request', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  respondFriendRequest(
    requestId: string,
    action: 'accept' | 'reject' | 'cancel'
  ): Promise<{ success: boolean }> {
    return chatFetch(`/api/chat/friends/requests/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  removeFriend(friendUserId: string): Promise<{ success: boolean }> {
    return chatFetch(`/api/chat/friends/${encodeURIComponent(friendUserId)}`, {
      method: 'DELETE',
    });
  },

  setBlocked(userId: string, blocked: boolean): Promise<{ success: boolean; blockedUserIds: string[] }> {
    return chatFetch(`/api/chat/blocks/${encodeURIComponent(userId)}`, {
      method: blocked ? 'POST' : 'DELETE',
    });
  },

  updateAvatar(avatarUrl: string | null): Promise<{ user: ChatBootstrapResponse['currentUser'] }> {
    return chatFetch('/api/chat/profile/avatar', {
      method: 'POST',
      body: JSON.stringify({ avatarUrl }),
    });
  },
};

const MAX_BLOB_CACHE_ENTRIES = 60;
const blobUrlCache = new Map<string, string>();

export function clearChatMediaBlobCache(): void {
  for (const objUrl of blobUrlCache.values()) {
    try {
      URL.revokeObjectURL(objUrl);
    } catch {}
  }
  blobUrlCache.clear();
}

export async function fetchAuthorizedMediaBlobUrl(url: string): Promise<string> {
  if (url.startsWith('blob:') || url.startsWith('data:')) return url;
  const cached = blobUrlCache.get(url);
  if (cached) return cached;

  const res = await fetch(url, { headers: getClientAuthHeaders() });
  if (!res.ok) throw new Error('Không thể tải tệp đính kèm');
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  if (blobUrlCache.size >= MAX_BLOB_CACHE_ENTRIES) {
    const oldest = blobUrlCache.entries().next().value;
    if (oldest) {
      blobUrlCache.delete(oldest[0]);
      try {
        URL.revokeObjectURL(oldest[1]);
      } catch {}
    }
  }
  blobUrlCache.set(url, objUrl);
  return objUrl;
}

export async function downloadAuthorizedAttachment(url: string, filename: string): Promise<void> {
  const objUrl = await fetchAuthorizedMediaBlobUrl(url);
  const link = document.createElement('a');
  link.href = objUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildChatWebSocketUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/chat`;
}
