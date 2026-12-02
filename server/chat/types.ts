export type ChatRole = 'admin' | 'teacher' | 'student';
export type ChatGroupType = 'class' | 'study';

export interface QuietHoursConfig {
  enabled: boolean;
  start: string; // HH:mm (24h), e.g. "22:00"
  end: string;   // HH:mm (24h), e.g. "06:00"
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

export interface ChatAuthProvider {
  authenticate(token: string | undefined): ChatUser | null;
  authenticateAsync?(token: string | undefined): Promise<ChatUser | null>;
  listUsers(): ChatUser[];
  findUserById?(id: string): ChatUser | null;
  updateUserAvatar?(userId: string, avatarUrl?: string | null): ChatUser | null;
  getVisibleUserIds?(
    actor: ChatUser,
    roomMemberIds: Set<string>,
    friendAndRequestUserIds: Set<string>
  ): Set<string> | null;
  canViewStudentCode?(actor: ChatUser, targetUserId: string): boolean;
}

export interface ChatRoom {
  id: string;
  kind: 'direct' | 'group';
  groupType?: ChatGroupType;
  name: string;
  description?: string;
  ownerId: string;
  moderatorIds?: string[];
  memberIds: string[];
  announcementOnly: boolean;
  announcementMode?: boolean;
  quietHours?: QuietHoursConfig;
  pinnedMessageId?: string;
  createdAt: string;
  updatedAt: string;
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
  storedFilename: string;
  createdAt: string;
  removedAt?: string;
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

export interface ChatReport {
  id: string;
  roomId: string;
  messageId: string;
  reporterId: string;
  reporterName?: string;
  reason: string;
  createdAt: string;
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

export type ChatFriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface ChatFriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: ChatFriendRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ChatState {
  version: 1;
  nextSequence: number;
  rooms: ChatRoom[];
  messages: ChatMessage[];
  attachments: ChatAttachment[];
  readReceipts: Record<string, Record<string, number>>;
}

export interface ChatEvent {
  type: 'chat.changed';
  roomId: string;
  reason?: string;
}

export type ChatPublish = (roomId: string, recipientIds: string[], reason?: string) => void;

export class ChatError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ChatError';
  }
}
