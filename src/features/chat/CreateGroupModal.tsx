import React, { useMemo, useState } from 'react';
import { X, Users, GraduationCap, BookOpen, Check, Search, Lock, Clock } from 'lucide-react';
import type { ChatGroupType, ChatUser, QuietHoursConfig } from './types';
import { RoleBadge } from './RoleBadge';

interface CreateGroupModalProps {
  isOpen: boolean;
  currentUser: ChatUser;
  users: ChatUser[];
  onClose: () => void;
  onCreate: (payload: {
    groupType: ChatGroupType;
    name: string;
    description?: string;
    memberIds: string[];
    announcementMode?: boolean;
    quietHours?: QuietHoursConfig;
  }) => Promise<void>;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  currentUser,
  users,
  onClose,
  onCreate,
}) => {
  const canCreateClass =
    currentUser.role === 'admin' ||
    (currentUser.role === 'teacher' && currentUser.canManageClasses);

  const [groupType, setGroupType] = useState<ChatGroupType>(canCreateClass ? 'class' : 'study');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [announcementMode, setAnnouncementMode] = useState(false);
  const [quietEnabled, setQuietEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('06:00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const candidateUsers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        u.id !== currentUser.id &&
        (!q ||
          u.fullName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          (u.className || '').toLowerCase().includes(q))
    );
  }, [users, currentUser.id, memberSearch]);

  if (!isOpen) return null;

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Tên nhóm cần ít nhất 2 ký tự.');
      return;
    }
    if (groupType === 'class' && !canCreateClass) {
      setError('Chỉ giáo viên hoặc quản trị viên mới được tạo nhóm Lớp học.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        groupType,
        name: name.trim(),
        description: description.trim() || undefined,
        memberIds: selectedIds,
        announcementMode: groupType === 'class' ? announcementMode : undefined,
        quietHours:
          groupType === 'class' && quietEnabled
            ? { enabled: true, start: quietStart, end: quietEnd }
            : undefined,
      });
      setName('');
      setDescription('');
      setSelectedIds([]);
      setAnnouncementMode(false);
      setQuietEnabled(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo nhóm.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Tạo nhóm trò chuyện mới"
    >
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        style={{
          backgroundColor: 'var(--chat-surface)',
          borderColor: 'var(--chat-border)',
          color: 'var(--chat-ink)',
        }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--chat-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                backgroundColor: 'var(--chat-accent-soft)',
                color: 'var(--chat-accent)',
              }}
            >
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-base">Tạo nhóm mới</h3>
              <p className="text-xs" style={{ color: 'var(--chat-muted)' }}>
                {canCreateClass
                  ? 'Chọn tạo Nhóm Lớp học hoặc Nhóm Học tập'
                  : 'Tạo Nhóm Học tập và mời bạn bè hoặc giáo viên vào hỏi bài'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto chat-scroll">
          {/* Group Type Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
              Loại nhóm
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canCreateClass}
                onClick={() => setGroupType('class')}
                className={`p-3 rounded-xl border text-left transition flex flex-col gap-1 ${
                  !canCreateClass ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  groupType === 'class'
                    ? 'border-[#F97316] bg-[#FFF7ED] dark:bg-[#F97316]/15'
                    : 'border-[var(--chat-border)] bg-[var(--chat-bg)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold">
                    <GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Lớp học
                  </span>
                  {!canCreateClass && <Lock className="w-3.5 h-3.5 text-zinc-400" />}
                </div>
                <span className="text-[11px]" style={{ color: 'var(--chat-muted)' }}>
                  {canCreateClass
                    ? 'Quản lý bởi Giáo viên / Admin'
                    : 'Chỉ Giáo viên / Admin được tạo'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setGroupType('study')}
                className={`p-3 rounded-xl border text-left transition flex flex-col gap-1 cursor-pointer ${
                  groupType === 'study'
                    ? 'border-[#F97316] bg-[#FFF7ED] dark:bg-[#F97316]/15'
                    : 'border-[var(--chat-border)] bg-[var(--chat-bg)]'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-extrabold">
                  <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Nhóm học tập
                </span>
                <span className="text-[11px]" style={{ color: 'var(--chat-muted)' }}>
                  Học sinh & Giáo viên cùng trao đổi
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
              Tên nhóm
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                groupType === 'class' ? 'Ví dụ: Lớp 11A2 · Vật Lý' : 'Ví dụ: Nhóm Ôn Thi Học Kỳ Toán'
              }
              maxLength={100}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#F97316]"
              style={{
                backgroundColor: 'var(--chat-bg)',
                borderColor: 'var(--chat-border)',
                color: 'var(--chat-ink)',
              }}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
              Mô tả (tùy chọn)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mục tiêu thảo luận của nhóm..."
              maxLength={250}
              className="w-full px-3.5 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#F97316]"
              style={{
                backgroundColor: 'var(--chat-bg)',
                borderColor: 'var(--chat-border)',
                color: 'var(--chat-ink)',
              }}
            />
          </div>

          {/* Class Governance Options (Teacher/Admin Only) */}
          {groupType === 'class' && canCreateClass && (
            <div
              className="p-3.5 rounded-xl border space-y-3"
              style={{
                backgroundColor: 'var(--chat-bg)',
                borderColor: 'var(--chat-border)',
              }}
            >
              <label className="flex items-center justify-between gap-2 cursor-pointer text-xs font-semibold">
                <span className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#F97316]" />
                  <span>Chỉ giáo viên được nhắn (announcementMode)</span>
                </span>
                <input
                  type="checkbox"
                  checked={announcementMode}
                  onChange={(e) => setAnnouncementMode(e.target.checked)}
                  className="w-4 h-4 accent-[#F97316]"
                />
              </label>

              <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--chat-border)' }}>
                <label className="flex items-center justify-between gap-2 cursor-pointer text-xs font-semibold">
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Bật giờ giới nghiêm (quietHours)</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={quietEnabled}
                    onChange={(e) => setQuietEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#F97316]"
                  />
                </label>
                {quietEnabled && (
                  <div className="flex items-center gap-2 text-xs">
                    <span>Từ</span>
                    <input
                      type="time"
                      value={quietStart}
                      onChange={(e) => setQuietStart(e.target.value)}
                      className="px-2 py-1 rounded-lg border text-xs"
                      style={{
                        backgroundColor: 'var(--chat-surface)',
                        borderColor: 'var(--chat-border)',
                      }}
                    />
                    <span>đến</span>
                    <input
                      type="time"
                      value={quietEnd}
                      onChange={(e) => setQuietEnd(e.target.value)}
                      className="px-2 py-1 rounded-lg border text-xs"
                      style={{
                        backgroundColor: 'var(--chat-surface)',
                        borderColor: 'var(--chat-border)',
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Member Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--chat-muted)' }}>
                Mời thành viên ({selectedIds.length} đã chọn)
              </label>
            </div>
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl border"
              style={{
                backgroundColor: 'var(--chat-bg)',
                borderColor: 'var(--chat-border)',
              }}
            >
              <Search className="w-3.5 h-3.5" style={{ color: 'var(--chat-muted)' }} />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Tìm học sinh hoặc giáo viên..."
                className="w-full bg-transparent text-xs focus:outline-none"
              />
            </div>

            <div
              className="max-h-44 overflow-y-auto chat-scroll rounded-xl border divide-y"
              style={{
                borderColor: 'var(--chat-border)',
                backgroundColor: 'var(--chat-bg)',
              }}
            >
              {candidateUsers.map((u) => {
                const checked = selectedIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleMember(u.id)}
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer"
                    style={{ borderColor: 'var(--chat-border)' }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#F97316]/15 text-[#F97316] font-bold text-xs flex items-center justify-center shrink-0">
                        {u.fullName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold truncate">{u.fullName}</span>
                          <RoleBadge role={u.role} compact />
                        </div>
                        <span className="text-[10.5px]" style={{ color: 'var(--chat-muted)' }}>
                          @{u.username} {u.className ? `· ${u.className}` : ''}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-[#F97316] border-[#F97316] text-white'
                          : 'border-[var(--chat-border-strong)]'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--chat-border)' }}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="chat-send-btn px-5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Đang tạo...' : 'Tạo nhóm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
