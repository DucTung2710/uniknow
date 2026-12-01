export type ChatRole = 'admin' | 'teacher' | 'student';
export type ChatGroupType = 'class' | 'study';
export type SidebarFilter = 'all' | 'class' | 'study' | 'direct' | 'friends';

export type ChatFriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface ChatFriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: ChatFriendRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface QuietHoursConfig {
  enabled: boolean;
  start: string;
  end: string;
}

export interface ChatUser {
  id: string;
  fullName: string;
  username: string;
  avatar?: string;
  friendCode?: string;
  schoolStudentCode?: string;
  role: ChatRole;
  canManageClasses: boolean;
  className?: string;
  schoolName?: string;
  grade?: number;
  isOnline?: boolean;
}

export interface ChatAttachment {
  id: string;
  roomId: string;
  uploaderId: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'file';
  url: string;
  createdAt: string;
}

export interface ChatReplyPreview {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  senderRole?: ChatRole;
  text: string;
  attachmentId?: string;
  attachment?: ChatAttachment;
  replyTo?: ChatReplyPreview;
  reactions?: Record<string, string[]>;
  createdAt: string;
  editedAt?: string;
  isEdited?: boolean;
  sequence: number;
  removedAt?: string;
  removedBy?: string;
  removedByRole?: ChatRole;
}

export interface ChatRoom {
  id: string;
  kind: 'direct' | 'group';
  groupType?: ChatGroupType;
  name: string;
  description?: string;
  ownerId: string;
  memberIds: string[];
  announcementOnly: boolean;
  announcementMode?: boolean;
  quietHours?: QuietHoursConfig;
  quietHoursActive?: boolean;
  pinnedMessageId?: string;
  pinnedMessage?: ChatMessage;
  createdAt: string;
  updatedAt: string;
  unreadCount?: number;
  lastMessage?: ChatMessage;
  partnerId?: string;
  partnerAvatar?: string;
  partnerRole?: ChatRole;
  partnerOnline?: boolean;
}

export interface ChatTypingState {
  roomId: string;
  userId: string;
  username: string;
  fullName: string;
  isTyping: boolean;
}

export interface ChatAuditLogEntry {
  id: string;
  action: string;
  actorId: string;
  actorRole: ChatRole;
  actorName: string;
  roomId: string;
  targetMessageId?: string;
  targetUserId?: string;
  details?: string;
  createdAt: string;
}

export interface ChatReport {
  id: string;
  roomId: string;
  messageId: string;
  reporterId: string;
  reporterName?: string;
  reason: string;
  createdAt: string;
}

export interface ChatBootstrapResponse {
  currentUser: ChatUser;
  users: ChatUser[];
  rooms: ChatRoom[];
  unreadByRoom: Record<string, number>;
  totalUnread: number;
  friends?: string[];
  friendRequests?: ChatFriendRequest[];
  blockedUserIds?: string[];
}
