import path from 'path';
import { isTeacherVerifiedStatus } from '../../src/utils/fairnessEngine';
import type { User } from '../../src/types';
import {
  ChatError,
  type ChatGroupType,
  type ChatMessage,
  type ChatRole,
  type ChatRoom,
  type ChatUser,
  type QuietHoursConfig,
} from './types';

export const MAX_CHAT_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const TEACHER_REMOVED_TEXT = 'Tin nhắn đã bị giáo viên gỡ bỏ';
export const ADMIN_REMOVED_TEXT = 'Tin nhắn đã bị quản trị viên gỡ bỏ';

export const ALLOWED_IMAGE_MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export const ALLOWED_DOC_MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
};

const BLOCKED_EXECUTABLE_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.bash', '.zsh', '.ps1', '.psm1',
  '.msi', '.msp', '.vbs', '.vbe', '.js', '.mjs', '.cjs', '.jse',
  '.ts', '.tsx', '.jsx', '.jar', '.com', '.scr', '.pif', '.cpl',
  '.dll', '.so', '.dylib', '.sys', '.drv', '.app', '.dmg', '.pkg',
  '.deb', '.rpm', '.apk', '.ipa', '.hta', '.wsf', '.wsh', '.reg',
  '.php', '.py', '.rb', '.pl', '.cgi', '.asp', '.aspx', '.jsp',
  '.html', '.htm', '.xhtml', '.svg', '.xml',
]);

/** Map uniknow platform User to scoped ChatUser with RBAC capabilities. */
export function mapUserToChatUser(user: User, isOnline = false): ChatUser {
  let role: ChatRole = 'student';
  let canManageClasses = false;

  if (user.role === 'SUPER_ADMIN') {
    role = 'admin';
    canManageClasses = true;
  } else if (user.role === 'TEACHER') {
    role = 'teacher';
    canManageClasses = isTeacherVerifiedStatus(user.teacherStatus);
  }

  return {
    id: user.id,
    fullName: user.fullName || user.username,
    username: user.username,
    avatar: user.avatarUrl,
    friendCode: user.friendCode,
    schoolStudentCode: user.schoolStudentCode,
    role,
    canManageClasses,
    className: user.className,
    schoolName: user.schoolName,
    grade: user.grade,
    isOnline,
  };
}

export function isClassManager(user: ChatUser): boolean {
  return user.role === 'admin' || (user.role === 'teacher' && user.canManageClasses);
}

/** Validate 24h HH:mm time string. */
export function isValidTimeHHmm(value: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

export function normalizeQuietHours(raw?: Partial<QuietHoursConfig> | null): QuietHoursConfig | undefined {
  if (!raw) return undefined;
  const enabled = Boolean(raw.enabled);
  const start = typeof raw.start === 'string' ? raw.start.trim() : '22:00';
  const end = typeof raw.end === 'string' ? raw.end.trim() : '06:00';
  if (!isValidTimeHHmm(start) || !isValidTimeHHmm(end)) {
    throw new ChatError(400, 'Khung giờ giới nghiêm phải có định dạng HH:mm (ví dụ 22:00 - 06:00).');
  }
  return { enabled, start, end };
}

/** Check whether a given timestamp falls inside configured quiet hours (supports overnight wrap). */
export function isWithinQuietHours(quietHours?: QuietHoursConfig | null, now: Date = new Date()): boolean {
  if (!quietHours || !quietHours.enabled) return false;
  if (!isValidTimeHHmm(quietHours.start) || !isValidTimeHHmm(quietHours.end)) return false;

  const [sh, sm] = quietHours.start.split(':').map(Number);
  const [eh, em] = quietHours.end.split(':').map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

export function sanitizeChatText(raw: unknown, maxLength = 4000): string {
  if (typeof raw !== 'string') return '';
  // Strip NUL, dangerous C0 controls (keep \n and \t), and directional override chars (U+202A..U+202E, U+2066..U+2069)
  const cleaned = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
    .trim();
  if (cleaned.length > maxLength) {
    throw new ChatError(400, `Nội dung vượt quá giới hạn ${maxLength} ký tự.`);
  }
  return cleaned;
}

export function sanitizeRoomName(raw: unknown): string {
  const cleaned = sanitizeChatText(raw, 100).replace(/\s+/g, ' ');
  if (cleaned.length < 2) {
    throw new ChatError(400, 'Tên nhóm phải có ít nhất 2 ký tự.');
  }
  return cleaned;
}

export function canAccessRoom(user: ChatUser, room: ChatRoom): boolean {
  if (room.kind === 'direct') {
    return room.memberIds.includes(user.id);
  }
  if (user.role === 'admin') {
    return true;
  }
  return room.memberIds.includes(user.id);
}

export function assertRoomAccess(user: ChatUser, room: ChatRoom): void {
  if (!canAccessRoom(user, room)) {
    throw new ChatError(403, 'Bạn không phải thành viên của phòng chat này.');
  }
}

export function assertCanCreateGroup(user: ChatUser, groupType: ChatGroupType): void {
  if (groupType === 'class' && !isClassManager(user)) {
    throw new ChatError(403, 'Chỉ giáo viên đã xác minh hoặc quản trị viên mới được tạo nhóm Lớp học.');
  }
  // 'study' groups are allowed for student, teacher, admin
}

export function assertCanManageClassRoom(user: ChatUser, room: ChatRoom): void {
  if (room.kind !== 'group' || room.groupType !== 'class') {
    throw new ChatError(400, 'Thao tác này chỉ áp dụng cho nhóm Lớp học.');
  }
  if (!isClassManager(user)) {
    throw new ChatError(403, 'Chỉ giáo viên hoặc quản trị viên mới có quyền quản lý nhóm Lớp học.');
  }
  if (user.role !== 'admin' && room.ownerId !== user.id) {
    throw new ChatError(403, 'Chỉ giáo viên phụ trách lớp hoặc quản trị viên mới có quyền quản lý lớp học này.');
  }
}

export function assertCanManageGroupRoom(user: ChatUser, room: ChatRoom): void {
  if (room.kind !== 'group') {
    throw new ChatError(403, 'Không thể chỉnh sửa thiết lập nhóm trên hội thoại 1-1.');
  }
  if (room.groupType === 'class') {
    assertCanManageClassRoom(user, room);
    return;
  }
  // study group: owner or admin only
  if (user.role !== 'admin' && room.ownerId !== user.id) {
    throw new ChatError(403, 'Chỉ chủ nhóm hoặc quản trị viên mới được quản lý nhóm Học tập này.');
  }
}

export function isClassRoomModerator(user: ChatUser, room: ChatRoom): boolean {
  if (user.role === 'admin') return true;
  if (!isClassManager(user)) return false;
  return room.ownerId === user.id || Boolean(room.moderatorIds?.includes(user.id));
}

export function canViewRoomModeration(user: ChatUser, room: ChatRoom): boolean {
  if (user.role === 'admin') return true;
  if (!isClassManager(user)) return false;
  if (room.kind === 'group' && room.groupType === 'class') {
    return isClassRoomModerator(user, room);
  }
  if (room.kind === 'group') {
    return room.ownerId === user.id;
  }
  return false;
}

export function assertCanPinMessage(user: ChatUser, room: ChatRoom): void {
  assertRoomAccess(user, room);
  if (room.kind === 'direct') {
    return;
  }
  if (room.groupType === 'class') {
    if (!isClassRoomModerator(user, room)) {
      throw new ChatError(403, 'Chỉ giáo viên phụ trách hoặc điều phối lớp mới được ghim tin nhắn.');
    }
    return;
  }
  assertCanManageGroupRoom(user, room);
}

export function getStudentPostBlockReason(
  user: ChatUser,
  room: ChatRoom,
  now: Date = new Date()
): string | null {
  if (room.kind !== 'group' || room.groupType !== 'class') return null;
  if (user.role !== 'student') return null;

  if (room.announcementOnly || room.announcementMode) {
    return 'Nhóm lớp đang bật chế độ Chỉ giáo viên được nhắn.';
  }
  if (isWithinQuietHours(room.quietHours, now)) {
    return `Đang trong giờ giới nghiêm (${room.quietHours?.start} – ${room.quietHours?.end}). Học sinh tạm thời không thể gửi tin nhắn.`;
  }
  return null;
}

export function assertCanSendMessage(user: ChatUser, room: ChatRoom, now: Date = new Date()): void {
  assertRoomAccess(user, room);
  const blockReason = getStudentPostBlockReason(user, room, now);
  if (blockReason) {
    throw new ChatError(403, blockReason);
  }
}

export function assertCanEditMessage(
  user: ChatUser,
  room: ChatRoom,
  message: ChatMessage,
  now: Date = new Date()
): void {
  assertRoomAccess(user, room);
  if (message.removedAt) {
    throw new ChatError(400, 'Không thể chỉnh sửa tin nhắn đã bị gỡ bỏ.');
  }
  if (message.senderId !== user.id) {
    throw new ChatError(403, 'Bạn chỉ có thể chỉnh sửa tin nhắn của chính mình.');
  }
  const blockReason = getStudentPostBlockReason(user, room, now);
  if (blockReason) {
    throw new ChatError(403, blockReason);
  }
}

export type DeleteOutcomeMode = 'self_delete' | 'moderator_remove';

export function resolveDeletePermission(
  actor: ChatUser,
  room: ChatRoom,
  message: ChatMessage,
  senderRole: ChatRole
): DeleteOutcomeMode {
  assertRoomAccess(actor, room);

  if (message.removedAt) {
    throw new ChatError(400, 'Tin nhắn này đã được gỡ bỏ trước đó.');
  }

  if (message.senderId === actor.id) {
    return 'self_delete';
  }

  if (room.kind === 'group' && room.groupType === 'class') {
    if (actor.role === 'admin') {
      return 'moderator_remove';
    }
    if (isClassRoomModerator(actor, room)) {
      if (senderRole === 'student') {
        return 'moderator_remove';
      }
      throw new ChatError(403, 'Giáo viên chỉ được gỡ tin nhắn của học sinh trong lớp.');
    }
  }

  throw new ChatError(403, 'Bạn không có quyền gỡ hoặc xóa tin nhắn này.');
}

export interface ValidatedUploadInfo {
  kind: 'image' | 'file';
  ext: string;
  mimeType: string;
  safeOriginalName: string;
}

/** Validate upload extension, size, MIME, and file header signatures; reject executables/scripts. */
export function validateChatUpload(params: {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): ValidatedUploadInfo {
  const { originalName, mimeType, buffer } = params;
  if (!buffer || buffer.length === 0) {
    throw new ChatError(400, 'Tệp tải lên bị rỗng.');
  }
  if (buffer.length > MAX_CHAT_UPLOAD_BYTES) {
    throw new ChatError(413, 'Dung lượng tệp vượt quá giới hạn 10MB.');
  }

  const baseName = path.basename(String(originalName || 'file')).replace(/[^\w.\-\s()[\]]+/g, '_').trim();
  const safeOriginalName = baseName || 'attachment';
  const ext = path.extname(safeOriginalName).toLowerCase();

  // Check double extension attacks like shell.exe.png or payload.js
  const lowerName = safeOriginalName.toLowerCase();
  if (BLOCKED_EXECUTABLE_EXTS.has(ext) || /\.(exe|bat|cmd|sh|ps1|msi|vbs|js|mjs|jar|dll|com|scr|php|html|svg)\./i.test(lowerName)) {
    throw new ChatError(400, 'Tệp thực thi hoặc mã kịch bản bị chặn vì lý do an toàn.');
  }

  const normalizedMime = String(mimeType || '').split(';')[0].trim().toLowerCase();

  // Block dangerous binary magic headers immediately (MZ / ELF / Mach-O / shebang)
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    throw new ChatError(400, 'Phát hiện định dạng tệp thực thi (PE/EXE) bị chặn.');
  }
  if (buffer.length >= 4 && buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) {
    throw new ChatError(400, 'Phát hiện định dạng tệp thực thi (ELF) bị chặn.');
  }
  if (buffer.length >= 2 && buffer[0] === 0x23 && buffer[1] === 0x21) {
    throw new ChatError(400, 'Phát hiện tệp script (#!) bị chặn.');
  }

  if (ext in ALLOWED_IMAGE_MIME_BY_EXT) {
    const expectedMime = ALLOWED_IMAGE_MIME_BY_EXT[ext];
    if (normalizedMime && normalizedMime !== 'application/octet-stream' && normalizedMime !== expectedMime && !(ext === '.jpg' && normalizedMime === 'image/jpg')) {
      throw new ChatError(400, 'Định dạng MIME ảnh không khớp với phần mở rộng.');
    }
    validateImageMagicBytes(ext, buffer);
    return { kind: 'image', ext, mimeType: expectedMime, safeOriginalName };
  }

  if (ext in ALLOWED_DOC_MIME_BY_EXT) {
    const expectedMime = ALLOWED_DOC_MIME_BY_EXT[ext];
    validateDocMagicBytes(ext, buffer);
    return { kind: 'file', ext, mimeType: expectedMime, safeOriginalName };
  }

  throw new ChatError(
    400,
    'Chỉ cho phép tải lên ảnh (jpg, png, webp) và tài liệu (pdf, docx, xlsx, pptx, txt) tối đa 10MB.'
  );
}

function validateImageMagicBytes(ext: string, buf: Buffer): void {
  if (ext === '.jpg' || ext === '.jpeg') {
    if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
      throw new ChatError(400, 'Tệp JPG không đúng chữ ký nhị phân hợp lệ.');
    }
    return;
  }
  if (ext === '.png') {
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (buf.length < 8 || !sig.every((b, i) => buf[i] === b)) {
      throw new ChatError(400, 'Tệp PNG không đúng chữ ký nhị phân hợp lệ.');
    }
    return;
  }
  if (ext === '.webp') {
    if (
      buf.length < 12 ||
      buf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      buf.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      throw new ChatError(400, 'Tệp WEBP không đúng chữ ký nhị phân hợp lệ.');
    }
  }
}

function validateDocMagicBytes(ext: string, buf: Buffer): void {
  if (ext === '.pdf') {
    if (buf.length < 5 || buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new ChatError(400, 'Tệp PDF không hợp lệ.');
    }
    return;
  }
  if (ext === '.docx' || ext === '.xlsx' || ext === '.pptx') {
    // OOXML files are ZIP containers starting with PK\x03\x04
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
      throw new ChatError(400, `Tệp ${ext.toUpperCase()} không đúng cấu trúc Office Open XML.`);
    }
    return;
  }
  if (ext === '.txt') {
    if (buf.includes(0x00)) {
      throw new ChatError(400, 'Tệp TXT chứa dữ liệu nhị phân không hợp lệ.');
    }
  }
}
