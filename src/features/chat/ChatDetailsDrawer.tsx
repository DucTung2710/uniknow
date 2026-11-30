import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Image as ImageIcon,
  FileText,
  Users,
  Lock,
  Clock,
  UserPlus,
  UserMinus,
  Edit3,
  Check,
  ShieldAlert,
  Flag,
} from 'lucide-react';
import type {
  ChatAuditLogEntry,
  ChatMessage,
  ChatReport,
  ChatRoom,
  ChatUser,
  QuietHoursConfig,
} from './types';
import { RoleBadge } from './RoleBadge';
import { AuthorizedImage } from './AuthorizedImage';
import { chatApi, downloadAuthorizedAttachment } from './chatApi';

interface ChatDetailsDrawerProps {
  room: ChatRoom;
  messages: ChatMessage[];
  users: ChatUser[];
  currentUser: ChatUser;
  isOpen: boolean;
  canManageGroup: boolean;
  canManageClass: boolean;
  onClose: () => void;
  onOpenImage: (url: string, name?: string) => void;
  onStartDirectMessage: (user: ChatUser) => void;
  onRenameGroup: (name: string) => Promise<void>;
  onUpdateClassPolicy: (payload: {
    announcementMode?: boolean;
    quietHours?: QuietHoursConfig;
  }) => Promise<void>;
  onAddMembers: (userIds: string[]) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
}

export const ChatDetailsDrawer: React.FC<ChatDetailsDrawerProps> = ({
  room,
  messages,
  users,
  currentUser,
  isOpen,
  canManageGroup,
  canManageClass,
  onClose,
  onOpenImage,
  onStartDirectMessage,
  onRenameGroup,
  onUpdateClassPolicy,
  onAddMembers,
  onRemoveMember,
}) => {
  const [activeTab, setActiveTab] = useState<'members' | 'media' | 'files' | 'moderation'>('members');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(room.name);
  const [showAddMember, setShowAddMember] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [quietEnabled, setQuietEnabled] = useState(Boolean(room.quietHours?.enabled));
  const [quietStart, setQuietStart] = useState(room.quietHours?.start || '22:00');
  const [quietEnd, setQuietEnd] = useState(room.quietHours?.end || '06:00');
  const [auditLogs, setAuditLogs] = useState<ChatAuditLogEntry[]>([]);
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNameDraft(room.name);
    setEditingName(false);
    setQuietEnabled(Boolean(room.quietHours?.enabled));
    setQuietStart(room.quietHours?.start || '22:00');
    setQuietEnd(room.quietHours?.end || '06:00');
  }, [room.id, room.name, room.quietHours?.enabled, room.quietHours?.start, room.quietHours?.end]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'moderation' || !canManageClass) return;
    let active = true;
    Promise.all([chatApi.getAuditLogs(room.id), chatApi.getReports(room.id)])
      .then(([aud, rep]) => {
        if (!active) return;
        setAuditLogs(aud.items);
        setReports(rep.items);
      })
      .catch(() => {
        // ignore if forbidden
      });
    return () => {
      active = false;
    };
  }, [isOpen, activeTab, canManageClass, room.id]);

  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const roomMembers = useMemo(
    () => room.memberIds.map((id) => usersById.get(id)).filter((u): u is ChatUser => Boolean(u)),
    [room.memberIds, usersById]
  );

  const nonMembers = useMemo(() => {
    const memberSet = new Set(room.memberIds);
    const q = addSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        !memberSet.has(u.id) &&
        (!q ||
          u.fullName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          (u.className || '').toLowerCase().includes(q))
    );
  }, [users, room.memberIds, addSearch]);

  if (!isOpen) return null;

  const isClass = room.kind === 'group' && room.groupType === 'class';
  const mediaItems = messages
    .filter((m) => !m.removedAt && m.attachment && m.attachment.kind === 'image')
    .map((m) => m.attachment!);
  const fileItems = messages
    .filter((m) => !m.removedAt && m.attachment && m.attachment.kind === 'file')
    .map((m) => m.attachment!);

  const handleSaveName = async () => {
    if (!nameDraft.trim() || busy) return;
    setBusy(true);
    try {
      await onRenameGroup(nameDraft.trim());
      setEditingName(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveQuietHours = async (nextEnabled: boolean, start = quietStart, end = quietEnd) => {
    setBusy(true);
    try {
      await onUpdateClassPolicy({
        quietHours: { enabled: nextEnabled, start, end },
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-30 bg-black/35 2xl:hidden backdrop-blur-xs"
      />
      <aside
        className="fixed 2xl:static inset-y-0 right-0 z-40 w-80 sm:w-[340px] max-w-[90vw] h-full border-l flex flex-col shrink-0 shadow-2xl 2xl:shadow-none"
      style={{
        backgroundColor: 'var(--chat-surface)',
        borderColor: 'var(--chat-border)',
      }}
      aria-label="Chi tiết phòng chat"
    >
      {/* Header */}
      <div className="p-4 border-b space-y-3" style={{ borderColor: 'var(--chat-border)' }}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold focus:outline-none focus:border-[#F97316]"
                  style={{
                    backgroundColor: 'var(--chat-bg)',
                    borderColor: 'var(--chat-border)',
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveName()}
                  className="p-1.5 rounded-lg bg-[#F97316] text-white cursor-pointer"
                  title="Lưu tên nhóm"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <h3 className="font-display font-extrabold text-sm truncate">{room.name}</h3>
                {canManageGroup && room.kind === 'group' && (
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                    title="Đổi tên nhóm"
                  >
                    <Edit3 className="w-3.5 h-3.5" style={{ color: 'var(--chat-muted)' }} />
                  </button>
                )}
              </div>
            )}
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--chat-muted)' }}>
              {room.kind === 'direct'
                ? 'Hội thoại 1-1'
                : isClass
                ? `Nhóm Lớp học · ${roomMembers.length} thành viên`
                : `Nhóm Học tập · ${roomMembers.length} thành viên`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Đóng bảng thông tin"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {room.description && (
          <p
            className="text-xs p-2.5 rounded-xl border"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
              color: 'var(--chat-sub)',
            }}
          >
            {room.description}
          </p>
        )}

        {/* Class Governance Panel (Teacher / Admin Only) */}
        {isClass && canManageClass && (
          <div
            className="p-3 rounded-xl border space-y-2.5 text-xs"
            style={{
              backgroundColor: 'var(--chat-bg)',
              borderColor: 'var(--chat-border)',
            }}
          >
            <div className="font-bold text-[11px] uppercase tracking-wider text-[#F97316]">
              Quản trị Lớp học
            </div>

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="flex items-center gap-1.5 font-semibold">
                <Lock className="w-3.5 h-3.5 text-amber-500" />
                <span>Chỉ giáo viên được nhắn</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(room.announcementOnly || room.announcementMode)}
                disabled={busy}
                onChange={(e) =>
                  void onUpdateClassPolicy({ announcementMode: e.target.checked })
                }
                className="w-4 h-4 accent-[#F97316] cursor-pointer"
              />
            </label>

            <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--chat-border)' }}>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-rose-500" />
                  <span>Giờ giới nghiêm</span>
                </span>
                <input
                  type="checkbox"
                  checked={quietEnabled}
                  disabled={busy}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setQuietEnabled(next);
                    void handleSaveQuietHours(next);
                  }}
                  className="w-4 h-4 accent-[#F97316] cursor-pointer"
                />
              </label>

              <div className="flex items-center gap-1.5">
                <input
                  type="time"
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                  className="px-2 py-1 rounded-lg border text-[11px]"
                  style={{
                    backgroundColor: 'var(--chat-surface)',
                    borderColor: 'var(--chat-border)',
                  }}
                />
                <span>–</span>
                <input
                  type="time"
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                  className="px-2 py-1 rounded-lg border text-[11px]"
                  style={{
                    backgroundColor: 'var(--chat-surface)',
                    borderColor: 'var(--chat-border)',
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveQuietHours(quietEnabled, quietStart, quietEnd)}
                  className="ml-auto px-2.5 py-1 rounded-lg bg-[#F97316] text-white text-[11px] font-bold cursor-pointer"
                >
                  Lưu giờ
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div
        className="flex border-b px-2 pt-2 text-[11px] font-bold gap-1 overflow-x-auto"
        style={{ borderColor: 'var(--chat-border)' }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`pb-2 px-2.5 border-b-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'members'
              ? 'border-[#F97316] text-[#F97316]'
              : 'border-transparent opacity-70 hover:opacity-100'
          }`}
        >
          Thành viên ({roomMembers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={`pb-2 px-2.5 border-b-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'media'
              ? 'border-[#F97316] text-[#F97316]'
              : 'border-transparent opacity-70 hover:opacity-100'
          }`}
        >
          Ảnh ({mediaItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('files')}
          className={`pb-2 px-2.5 border-b-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'files'
              ? 'border-[#F97316] text-[#F97316]'
              : 'border-transparent opacity-70 hover:opacity-100'
          }`}
        >
          Tài liệu ({fileItems.length})
        </button>
        {canManageClass && (
          <button
            type="button"
            onClick={() => setActiveTab('moderation')}
            className={`pb-2 px-2.5 border-b-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'moderation'
                ? 'border-[#F97316] text-[#F97316]'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            Kiểm duyệt
          </button>
        )}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto chat-scroll p-3">
        {activeTab === 'members' && (
          <div className="space-y-2.5">
            {canManageGroup && room.kind === 'group' && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowAddMember((v) => !v)}
                  className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 hover:border-[#F97316] transition cursor-pointer"
                  style={{
                    backgroundColor: 'var(--chat-bg)',
                    borderColor: 'var(--chat-border)',
                  }}
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>
                    {showAddMember
                      ? 'Đóng danh sách thêm thành viên'
                      : isClass
                      ? 'Thêm học sinh / giáo viên'
                      : 'Mời bạn bè / giáo viên vào nhóm'}
                  </span>
                </button>

                {showAddMember && (
                  <div
                    className="mt-2 p-2.5 rounded-xl border space-y-2"
                    style={{
                      backgroundColor: 'var(--chat-bg)',
                      borderColor: 'var(--chat-border)',
                    }}
                  >
                    <input
                      type="text"
                      value={addSearch}
                      onChange={(e) => setAddSearch(e.target.value)}
                      placeholder="Tìm theo tên hoặc username..."
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none focus:border-[#F97316]"
                      style={{
                        backgroundColor: 'var(--chat-surface)',
                        borderColor: 'var(--chat-border)',
                      }}
                    />
                    <div className="max-h-40 overflow-y-auto chat-scroll space-y-1">
                      {nonMembers.length === 0 ? (
                        <p className="text-[11px] py-2 text-center" style={{ color: 'var(--chat-muted)' }}>
                          Không còn thành viên nào để thêm.
                        </p>
                      ) : (
                        nonMembers.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => void onAddMembers([u.id])}
                            className="w-full px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold truncate">{u.fullName}</span>
                              <RoleBadge role={u.role} compact />
                            </div>
                            <span className="text-[11px] font-bold text-[#F97316] shrink-0">
                              + Thêm
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              {roomMembers.map((member) => {
                const isSelf = member.id === currentUser.id;
                const isOwner = member.id === room.ownerId;
                const canKick =
                  canManageGroup &&
                  room.kind === 'group' &&
                  !isSelf &&
                  (!isOwner || currentUser.role === 'admin');

                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!isSelf) {
                          onStartDirectMessage(member);
                          onClose();
                        }
                      }}
                      className={`flex items-center gap-2.5 min-w-0 flex-1 text-left ${
                        isSelf ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div className="w-8 h-8 rounded-full bg-[#F97316]/15 text-[#F97316] font-bold text-xs flex items-center justify-center">
                          {member.fullName.charAt(0).toUpperCase()}
                        </div>
                        {member.isOnline && (
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--chat-surface)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold truncate">
                            {member.fullName}
                            {isSelf ? ' (Bạn)' : ''}
                          </span>
                          <RoleBadge role={member.role} compact />
                        </div>
                        <span className="text-[10.5px]" style={{ color: 'var(--chat-muted)' }}>
                          {isOwner && room.kind === 'group' ? 'Chủ nhóm · ' : ''}
                          @{member.username}
                        </span>
                      </div>
                    </button>

                    {canKick && (
                      <button
                        type="button"
                        onClick={() => void onRemoveMember(member.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer shrink-0"
                        title="Xóa khỏi nhóm"
                        aria-label={`Xóa ${member.fullName}`}
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'media' && (
          <div>
            {mediaItems.length === 0 ? (
              <div className="text-center py-10 text-xs" style={{ color: 'var(--chat-muted)' }}>
                <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
                Chưa có hình ảnh nào được chia sẻ
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {mediaItems.map((media) => (
                  <AuthorizedImage
                    key={media.id}
                    src={media.url}
                    alt={media.name}
                    onClick={() => onOpenImage(media.url, media.name)}
                    className="w-full aspect-square object-cover rounded-xl border cursor-pointer hover:scale-105 transition"
                    style={{ borderColor: 'var(--chat-border)' }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'files' && (
          <div className="space-y-2">
            {fileItems.length === 0 ? (
              <div className="text-center py-10 text-xs" style={{ color: 'var(--chat-muted)' }}>
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                Chưa có tài liệu nào được chia sẻ
              </div>
            ) : (
              fileItems.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => void downloadAuthorizedAttachment(file.url, file.name)}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-xl border text-left hover:border-[#F97316] transition cursor-pointer"
                  style={{
                    backgroundColor: 'var(--chat-bg)',
                    borderColor: 'var(--chat-border)',
                  }}
                >
                  <FileText className="w-5 h-5 text-[#F97316] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{file.name}</p>
                    <p className="text-[10.5px] font-mono" style={{ color: 'var(--chat-muted)' }}>
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {activeTab === 'moderation' && canManageClass && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <ShieldAlert className="w-4 h-4 text-[#F97316]" />
                <span>Nhật ký gỡ tin nhắn ({auditLogs.length})</span>
              </div>
              {auditLogs.length === 0 ? (
                <p className="text-[11px]" style={{ color: 'var(--chat-muted)' }}>
                  Chưa có hành động gỡ tin nhắn nào.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl border text-[11px] space-y-1"
                    style={{
                      backgroundColor: 'var(--chat-bg)',
                      borderColor: 'var(--chat-border)',
                    }}
                  >
                    <div className="font-bold">{log.actorName}</div>
                    <div style={{ color: 'var(--chat-sub)' }}>{log.details}</div>
                    <div className="font-mono text-[10px]" style={{ color: 'var(--chat-muted)' }}>
                      {new Date(log.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--chat-border)' }}>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Flag className="w-4 h-4 text-amber-500" />
                <span>Báo cáo vi phạm ({reports.length})</span>
              </div>
              {reports.length === 0 ? (
                <p className="text-[11px]" style={{ color: 'var(--chat-muted)' }}>
                  Chưa có báo cáo tin nhắn nào.
                </p>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-2.5 rounded-xl border text-[11px] space-y-1"
                    style={{
                      backgroundColor: 'var(--chat-bg)',
                      borderColor: 'var(--chat-border)',
                    }}
                  >
                    <div className="font-bold">Người báo cáo: {rep.reporterName || rep.reporterId}</div>
                    <div style={{ color: 'var(--chat-sub)' }}>Lý do: {rep.reason}</div>
                    <div className="font-mono text-[10px]" style={{ color: 'var(--chat-muted)' }}>
                      {new Date(rep.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
    </>
  );
};
