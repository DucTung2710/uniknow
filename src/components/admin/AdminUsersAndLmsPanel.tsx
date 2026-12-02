import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseFloatingInput,
  UiverseTrustShield,
} from '../uiverse';
import type {
  ClassroomStaffAssignment,
  ClassroomStaffRole,
  ClientUser,
  GradeLevel,
  TextbookSet,
  UserRole,
} from '../../types';

// ==============================================================================
// TAB 4: FULL USER & ROLE MANAGEMENT PANEL
// ==============================================================================
export const AdminUsersPanel: React.FC = () => {
  const {
    currentUser,
    users,
    classrooms,
    adminCreateUser,
    adminUpdateUser,
    adminRefreshUsers,
    adminDeleteUser,
    adminResetUserPassword,
    adminTransferTeacherClassrooms,
    setRoute,
  } = useApp();

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole | 'ADMIN_QUEUE'>('ALL');
  const [banFilter, setBanFilter] = useState<'ALL' | 'ACTIVE' | 'BANNED'>('ALL');

  // Quick assign existing (Google / password) account + Admin queue
  const [quickLookup, setQuickLookup] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [refreshingUsers, setRefreshingUsers] = useState(false);

  const isGoogleAccount = (u: Pick<ClientUser, 'id' | 'authProvider'>) =>
    u.authProvider === 'GOOGLE' || u.id.startsWith('usr_google_');

  const runUserAction = async (userId: string, updates: Parameters<typeof adminUpdateUser>[1]) => {
    setBusyUserId(userId);
    try {
      return await adminUpdateUser(userId, updates);
    } finally {
      setBusyUserId(null);
    }
  };

  const adminQueueUsers = useMemo(
    () =>
      users
        .filter((u) => Boolean(u.pendingAdminPromotion) && u.role !== 'SUPER_ADMIN' && !u.isImmutableRoot)
        .sort((a, b) => (b.adminQueueRequestedAt || '').localeCompare(a.adminQueueRequestedAt || '')),
    [users]
  );

  const quickMatches = useMemo(() => {
    const q = quickLookup.trim().toLowerCase();
    if (!q) return [];
    const exact = (u: ClientUser) =>
      u.email.toLowerCase() === q ||
      u.username.toLowerCase() === q ||
      (u.friendCode || '').toLowerCase() === q;
    return users
      .filter(
        (u) =>
          !u.isImmutableRoot &&
          u.id !== currentUser?.id &&
          `${u.email} ${u.username} ${u.friendCode || ''} ${u.fullName}`.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(exact(b)) - Number(exact(a)))
      .slice(0, 5);
  }, [users, quickLookup, currentUser?.id]);

  // Create User Panel
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [cFullName, setCFullName] = useState('');
  const [cUsername, setCUsername] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPassword, setCPassword] = useState('Matkhau123!');
  const [cRole, setCRole] = useState<UserRole>('STUDENT');
  const [cGrade, setCGrade] = useState<GradeLevel>(10);
  const [cClass, setCClass] = useState('10A1');
  const [cSchool, setCSchool] = useState('THPT FPT');
  const [cStudentCode, setCStudentCode] = useState('');
  const [cElo, setCElo] = useState(1200);
  const [cXp, setCXp] = useState(100);
  const [cTrust, setCTrust] = useState(100);
  const [createErr, setCreateErr] = useState('');

  // Inline Edit User Modal State
  const [editingUser, setEditingUser] = useState<ClientUser | null>(null);
  const [eFullName, setEFullName] = useState('');
  const [eUsername, setEUsername] = useState('');
  const [eEmail, setEEmail] = useState('');
  const [eRole, setERole] = useState<UserRole>('STUDENT');
  const [eGrade, setEGrade] = useState<GradeLevel>(10);
  const [eClass, setEClass] = useState('');
  const [eSchool, setESchool] = useState('');
  const [eStudentCode, setEStudentCode] = useState('');
  const [eElo, setEElo] = useState(1200);
  const [eXp, setEXp] = useState(0);
  const [eTrust, setETrust] = useState(100);
  const [eBanReason, setEBanReason] = useState('');

  // Password Reset & Handover Inline State
  const [pwdUserId, setPwdUserId] = useState<string | null>(null);
  const [newPwdValue, setNewPwdValue] = useState('');
  const [handoverFromId, setHandoverFromId] = useState<string | null>(null);
  const [handoverToId, setHandoverToId] = useState('');

  const verifiedStaffTargets = useMemo(
    () =>
      users.filter(
        (t) =>
          !t.isBanned &&
          t.isActive !== false &&
          (t.role === 'SUPER_ADMIN' || (t.role === 'TEACHER' && t.teacherStatus === 'VERIFIED_EDUCATOR'))
      ),
    [users]
  );

  const activeOwnedClassCountByTeacher = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of classrooms) {
      if (!c.isArchived) {
        map.set(c.teacherId, (map.get(c.teacherId) || 0) + 1);
      }
    }
    return map;
  }, [classrooms]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'ADMIN_QUEUE') {
        if (!u.pendingAdminPromotion || u.role === 'SUPER_ADMIN' || u.isImmutableRoot) return false;
      } else if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (banFilter === 'ACTIVE' && u.isBanned) return false;
      if (banFilter === 'BANNED' && !u.isBanned) return false;
      if (!q) return true;
      return `${u.fullName} ${u.email} ${u.username} ${u.className} ${u.schoolName} ${u.friendCode || ''} ${u.schoolStudentCode || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [users, userSearch, roleFilter, banFilter]);

  const startEdit = (u: ClientUser) => {
    setEditingUser(u);
    setEFullName(u.fullName);
    setEUsername(u.username);
    setEEmail(u.email);
    setERole(u.role);
    setEGrade((u.grade === 11 || u.grade === 12 ? u.grade : 10) as GradeLevel);
    setEClass(u.className);
    setESchool(u.schoolName);
    setEStudentCode(u.schoolStudentCode || '');
    setEElo(u.eloRating);
    setEXp(u.xpPoints);
    setETrust(u.trustScore);
    setEBanReason(u.banReason || '');
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr('');
    const res = await adminCreateUser({
      fullName: cFullName,
      username: cUsername,
      email: cEmail,
      password: cPassword,
      role: cRole,
      grade: cGrade,
      className: cClass,
      schoolName: cSchool,
      schoolStudentCode: cStudentCode.trim() || undefined,
      eloRating: Number(cElo) || 1200,
      xpPoints: Number(cXp) || 0,
      trustScore: Number(cTrust) || 100,
    });
    if (!res.success) {
      setCreateErr(res.error || 'Không thể tạo tài khoản.');
      return;
    }
    setCFullName('');
    setCUsername('');
    setCEmail('');
    setCStudentCode('');
    setShowCreateForm(false);
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const res = await adminUpdateUser(editingUser.id, {
      fullName: eFullName.trim(),
      username: eUsername.trim(),
      email: eEmail.trim(),
      role: eRole,
      grade: eGrade,
      className: eClass.trim(),
      schoolName: eSchool.trim(),
      schoolStudentCode: eStudentCode.trim(),
      eloRating: Number(eElo),
      xpPoints: Number(eXp),
      trustScore: Number(eTrust),
      banReason: eBanReason,
    });
    if (res.success) {
      setEditingUser(null);
    }
  };

  return (
    <UiverseSpotlightBentoCard>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
              👥 Quản Lý Người Dùng &amp; Phân Quyền ({filteredUsers.length}/{users.length})
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Tạo mới, sửa hồ sơ, đổi vai trò (STUDENT / TEACHER / SUPER_ADMIN), chỉnh ELO/XP/Trust tùy ý và đặt lại mật khẩu.
            </p>
          </div>
          <UiverseMagicButton
            type="button"
            variant="emerald"
            size="sm"
            onClick={() => setShowCreateForm((v) => !v)}
          >
            {showCreateForm ? '✕ Đóng form tạo mới' : '+ Tạo Tài Khoản Mới'}
          </UiverseMagicButton>
        </div>

        {/* Create New User Panel */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateUserSubmit}
            className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] space-y-3"
          >
            <div className="text-xs font-bold text-[#047857] dark:text-[#34D399]">
              Khởi tạo người dùng mới (băm PBKDF2 tự động trên Server):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <UiverseFloatingInput label="Họ và tên" value={cFullName} onChange={(e) => setCFullName(e.target.value)} />
              <UiverseFloatingInput label="Username" value={cUsername} onChange={(e) => setCUsername(e.target.value)} />
              <UiverseFloatingInput label="Email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
              <UiverseFloatingInput label="Mật khẩu (>=8 ký tự)" value={cPassword} onChange={(e) => setCPassword(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Vai trò</label>
                <select
                  aria-label="Vai trò tài khoản mới"
                  value={cRole}
                  onChange={(e) => setCRole(e.target.value as UserRole)}
                  className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2.5 text-xs font-semibold"
                >
                  <option value="STUDENT">STUDENT</option>
                  <option value="TEACHER">TEACHER</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Khối</label>
                <select
                  value={cGrade}
                  onChange={(e) => setCGrade(Number(e.target.value) as GradeLevel)}
                  className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2.5 text-xs font-semibold"
                >
                  <option value={10}>10</option>
                  <option value={11}>11</option>
                  <option value={12}>12</option>
                </select>
              </div>
              <UiverseFloatingInput label="Lớp" value={cClass} onChange={(e) => setCClass(e.target.value)} />
              <UiverseFloatingInput label="Trường THPT" value={cSchool} onChange={(e) => setCSchool(e.target.value)} />
              <UiverseFloatingInput label="ELO" type="number" value={String(cElo)} onChange={(e) => setCElo(Number(e.target.value))} />
              <UiverseFloatingInput label="XP" type="number" value={String(cXp)} onChange={(e) => setCXp(Number(e.target.value))} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span>Trust Score:</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={cTrust}
                  onChange={(e) => setCTrust(Number(e.target.value))}
                  className="w-20 h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={cStudentCode}
                  onChange={(e) => setCStudentCode(e.target.value)}
                  placeholder="Mã số HS trường cấp (nếu có)"
                  className="h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2.5 font-mono text-xs min-w-[190px]"
                />
              </div>
              {createErr && <span className="text-xs font-semibold text-[#BE123C]">{createErr}</span>}
              <UiverseMagicButton type="submit" size="sm">
                ✓ Lưu &amp; Tạo Tài Khoản
              </UiverseMagicButton>
            </div>
          </form>
        )}

        {/* Quick assign existing Google / password account */}
        <div className="p-4 rounded-2xl bg-[#F0F9FF] dark:bg-[#0EA5E9]/10 border border-[#BAE6FD] dark:border-[#0EA5E9]/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-[#0369A1] dark:text-[#38BDF8]">
                ➕ Thêm &amp; Phân Quyền Tài Khoản Đã Đăng Nhập (Google / Email-MK)
              </div>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Nhập Email, Username hoặc Mã TK của người đã đăng nhập, rồi nâng lên Giáo viên hoặc đưa vào hàng chờ Admin.
              </p>
            </div>
            <UiverseNeoBrutalButton
              accent="cyan"
              size="sm"
              disabled={refreshingUsers}
              onClick={async () => {
                setRefreshingUsers(true);
                try {
                  await adminRefreshUsers();
                } finally {
                  setRefreshingUsers(false);
                }
              }}
            >
              🔄 Tải lại DS
            </UiverseNeoBrutalButton>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <UiverseFloatingInput
              label="Email / Username / Mã TK người đã đăng nhập"
              value={quickLookup}
              onChange={(e) => setQuickLookup(e.target.value)}
            />
            <UiverseFloatingInput
              label="Ghi chú khi đưa vào hàng chờ Admin (tùy chọn)"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
            />
          </div>
          {quickLookup.trim() && quickMatches.length === 0 && (
            <div className="text-xs text-[#78716C] border border-dashed rounded-xl p-3">
              Không tìm thấy tài khoản. Người đó cần đăng nhập Google hoặc đăng ký Email/Mật khẩu trước, sau đó bấm “🔄 Tải lại DS”.
            </div>
          )}
          {quickMatches.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]"
            >
              <div className="text-xs space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-sm">{u.fullName}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold text-[10px]">{u.role}</span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-mono font-bold text-[10px]">
                    {isGoogleAccount(u) ? 'Google' : 'Email/MK'}
                  </span>
                  {u.pendingAdminPromotion && u.role !== 'SUPER_ADMIN' && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-mono font-bold text-[10px]">⏳ Chờ Admin</span>
                  )}
                </div>
                <div className="text-[#57534E] dark:text-[#A1A1AA]">
                  {u.email} (@{u.username}){u.friendCode ? ` · ${u.friendCode}` : ''}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(u.role !== 'TEACHER' || u.teacherStatus !== 'VERIFIED_EDUCATOR') && u.role !== 'SUPER_ADMIN' && (
                  <UiverseNeoBrutalButton
                    accent="emerald"
                    size="sm"
                    disabled={busyUserId === u.id}
                    onClick={() => void runUserAction(u.id, { role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR' })}
                  >
                    ⬆️ Nâng lên Giáo viên
                  </UiverseNeoBrutalButton>
                )}
                {u.role !== 'SUPER_ADMIN' && !u.pendingAdminPromotion && !u.isBanned && (
                  <UiverseNeoBrutalButton
                    accent="amber"
                    size="sm"
                    disabled={busyUserId === u.id}
                    onClick={async () => {
                      const res = await runUserAction(u.id, {
                        pendingAdminPromotion: true,
                        adminQueueNote: quickNote.trim() || undefined,
                      });
                      if (res.success) setQuickNote('');
                    }}
                  >
                    🕒 Thêm vào Hàng chờ Admin
                  </UiverseNeoBrutalButton>
                )}
                {u.role === 'SUPER_ADMIN' && (
                  <UiverseNeoBrutalButton
                    accent="amber"
                    size="sm"
                    disabled={busyUserId === u.id}
                    onClick={() => void runUserAction(u.id, { role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR' })}
                  >
                    ⬇️ Hạ xuống Giáo viên
                  </UiverseNeoBrutalButton>
                )}
                {u.role !== 'STUDENT' && (
                  <UiverseNeoBrutalButton
                    accent="rose"
                    size="sm"
                    disabled={busyUserId === u.id}
                    onClick={() => void runUserAction(u.id, { role: 'STUDENT' })}
                  >
                    ⬇️ Hạ xuống Học sinh
                  </UiverseNeoBrutalButton>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Admin account queue */}
        <div className="p-4 rounded-2xl bg-[#FFFBEB] dark:bg-[#F59E0B]/10 border border-[#FDE68A] dark:border-[#F59E0B]/30 space-y-3">
          <div className="text-sm font-bold text-[#B45309] dark:text-[#FBBF24]">
            ⏳ Hàng Chờ Tài Khoản Admin ({adminQueueUsers.length})
          </div>
          {adminQueueUsers.length === 0 ? (
            <div className="text-xs text-[#78716C] border border-dashed rounded-xl p-3">
              Chưa có tài khoản nào. Thêm bằng ô tìm kiếm phía trên hoặc nút “🕒 Chờ Admin” trên từng dòng người dùng.
            </div>
          ) : (
            adminQueueUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]"
              >
                <div className="text-xs space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-sm">{u.fullName}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono font-bold text-[10px]">{u.role}</span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-mono font-bold text-[10px]">
                      {isGoogleAccount(u) ? 'Google' : 'Email/MK'}
                    </span>
                  </div>
                  <div className="text-[#57534E] dark:text-[#A1A1AA]">
                    {u.email} (@{u.username}){u.friendCode ? ` · Mã TK: ${u.friendCode}` : ''}
                  </div>
                  <div className="text-[#78716C]">
                    Yêu cầu bởi {u.adminQueueRequestedBy || '—'}
                    {u.adminQueueRequestedAt ? ` · ${u.adminQueueRequestedAt.slice(0, 16).replace('T', ' ')}` : ''}
                    {u.adminQueueNote ? ` · “${u.adminQueueNote}”` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <UiverseMagicButton
                    type="button"
                    variant="emerald"
                    size="sm"
                    disabled={busyUserId === u.id}
                    onClick={() => void runUserAction(u.id, { role: 'SUPER_ADMIN', pendingAdminPromotion: false })}
                  >
                    ✅ Duyệt lên Admin
                  </UiverseMagicButton>
                  <UiverseNeoBrutalButton
                    accent="rose"
                    size="sm"
                    disabled={busyUserId === u.id}
                    onClick={() => void runUserAction(u.id, { pendingAdminPromotion: false })}
                  >
                    ✕ Gỡ khỏi hàng chờ
                  </UiverseNeoBrutalButton>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-[200px]">
            <UiverseFloatingInput
              label="Tìm tên, email, username, lớp..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Lọc theo vai trò"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole | 'ADMIN_QUEUE')}
            className="h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 text-xs font-semibold"
          >
            <option value="ALL">Mọi vai trò</option>
            <option value="STUDENT">Học sinh (STUDENT)</option>
            <option value="TEACHER">Giáo viên (TEACHER)</option>
            <option value="SUPER_ADMIN">Quản trị (SUPER_ADMIN)</option>
            <option value="ADMIN_QUEUE">⏳ Hàng chờ Admin ({adminQueueUsers.length})</option>
          </select>
          <select
            aria-label="Lọc theo trạng thái khóa"
            value={banFilter}
            onChange={(e) => setBanFilter(e.target.value as 'ALL' | 'ACTIVE' | 'BANNED')}
            className="h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 text-xs font-semibold"
          >
            <option value="ALL">Mọi trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="BANNED">Đang bị khóa</option>
          </select>
        </div>

        {/* Edit User Drawer/Form */}
        {editingUser && (
          <form
            onSubmit={handleSaveEditUser}
            className="p-4 rounded-2xl bg-[#FFF7ED] dark:bg-[#F97316]/10 border border-[#FED7AA] dark:border-[#F97316]/40 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
                ✏️ Sửa hồ sơ &amp; chỉ số: {editingUser.email}
              </span>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-xs font-semibold underline cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <UiverseFloatingInput label="Họ và tên" value={eFullName} onChange={(e) => setEFullName(e.target.value)} />
              <UiverseFloatingInput label="Username" value={eUsername} onChange={(e) => setEUsername(e.target.value)} />
              <UiverseFloatingInput label="Email" value={eEmail} onChange={(e) => setEEmail(e.target.value)} />
              <UiverseFloatingInput label="Trường" value={eSchool} onChange={(e) => setESchool(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Vai trò</label>
                <select
                  aria-label="Sửa vai trò"
                  value={eRole}
                  onChange={(e) => setERole(e.target.value as UserRole)}
                  className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2 text-xs font-semibold"
                >
                  <option value="STUDENT">STUDENT</option>
                  <option value="TEACHER">TEACHER</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Khối</label>
                <select
                  value={eGrade}
                  onChange={(e) => setEGrade(Number(e.target.value) as GradeLevel)}
                  className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2 text-xs font-semibold"
                >
                  <option value={10}>10</option>
                  <option value={11}>11</option>
                  <option value={12}>12</option>
                </select>
              </div>
              <UiverseFloatingInput label="Lớp" value={eClass} onChange={(e) => setEClass(e.target.value)} />
              <UiverseFloatingInput label="ELO (cố định)" type="number" value={String(eElo)} onChange={(e) => setEElo(Number(e.target.value))} />
              <UiverseFloatingInput label="XP (cố định)" type="number" value={String(eXp)} onChange={(e) => setEXp(Number(e.target.value))} />
              <UiverseFloatingInput label="Trust (0-100)" type="number" value={String(eTrust)} onChange={(e) => setETrust(Number(e.target.value))} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="w-56">
                <UiverseFloatingInput
                  label="Mã số HS trường cấp"
                  value={eStudentCode}
                  onChange={(e) => setEStudentCode(e.target.value)}
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <UiverseFloatingInput label="Lý do khóa / Ghi chú (nếu khóa)" value={eBanReason} onChange={(e) => setEBanReason(e.target.value)} />
              </div>
              <UiverseMagicButton type="submit" size="sm">
                💾 Lưu Thay Đổi Hồ Sơ
              </UiverseMagicButton>
            </div>
          </form>
        )}

        {/* User List */}
        <div className="space-y-3">
          {filteredUsers.map((u) => {
            const isSelf = currentUser?.id === u.id;
            const isProtected = Boolean(u.isImmutableRoot);
            return (
              <div
                key={u.id}
                className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1C1917] dark:text-[#F4F4F5]">{u.fullName}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-mono font-bold">
                      {u.role}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/50 border border-sky-300/60 text-[10px] font-mono font-bold text-sky-800 dark:text-sky-300">
                        {isGoogleAccount(u) ? 'Google' : 'Email/MK'}
                      </span>
                      {u.role === 'TEACHER' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-[10px] font-mono font-bold text-emerald-800">
                          {u.teacherStatus === 'VERIFIED_EDUCATOR' ? 'GV Đã xác minh' : `GV ${u.teacherStatus || 'PENDING_REVIEW'}`}
                        </span>
                      )}
                      {u.pendingAdminPromotion && u.role !== 'SUPER_ADMIN' && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-[10px] font-mono font-bold text-amber-800">
                          ⏳ Chờ duyệt Admin
                        </span>
                      )}
                      {u.friendCode && (
                        <span className="px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950/50 border border-orange-300/60 dark:border-orange-700/50 text-[10px] font-mono font-bold text-[#C2410C] dark:text-[#FB923C]">
                          Mã TK: {u.friendCode}
                        </span>
                      )}
                      {u.schoolStudentCode && (
                        <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/50 border border-blue-300/60 dark:border-blue-700/50 text-[10px] font-mono font-bold text-blue-700 dark:text-blue-300">
                          MSHS: {u.schoolStudentCode}
                        </span>
                      )}
                      {u.isImmutableRoot && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-[10px] font-mono font-bold text-amber-800">
                          ROOT BẤT KHẢ XÂM PHẠM
                        </span>
                      )}
                      {u.isBanned && (
                        <span className="px-2 py-0.5 rounded bg-rose-100 border border-rose-300 text-[10px] font-mono font-bold text-rose-700">
                          ĐÃ KHÓA
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      {u.email} (@{u.username}) · {u.className} · {u.schoolName} · ELO{' '}
                      <strong className="text-[#1C1917] dark:text-[#F4F4F5]">{u.eloRating}</strong> ·{' '}
                      <strong className="text-[#047857] dark:text-[#34D399]">{u.xpPoints} XP</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <UiverseTrustShield score={u.trustScore} />
                    {isProtected ? (
                      <UiverseNeoBrutalButton accent="amber" size="sm" onClick={() => setRoute('leaderboard')}>
                        Kiểm tra ẩn khỏi BXH
                      </UiverseNeoBrutalButton>
                    ) : (
                      <>
                        {!isSelf && u.role === 'STUDENT' && (
                          <UiverseNeoBrutalButton
                            accent="emerald"
                            size="sm"
                            disabled={busyUserId === u.id}
                            onClick={() => void runUserAction(u.id, { role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR' })}
                          >
                            ⬆️ Lên GV
                          </UiverseNeoBrutalButton>
                        )}
                        {!isSelf && u.role === 'TEACHER' && u.teacherStatus !== 'VERIFIED_EDUCATOR' && (
                          <UiverseNeoBrutalButton
                            accent="emerald"
                            size="sm"
                            disabled={busyUserId === u.id}
                            onClick={() => void runUserAction(u.id, { role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR' })}
                          >
                            ✅ Kích hoạt GV
                          </UiverseNeoBrutalButton>
                        )}
                        {!isSelf && u.role === 'TEACHER' && (activeOwnedClassCountByTeacher.get(u.id) || 0) > 0 && (
                          <UiverseNeoBrutalButton
                            accent="cyan"
                            size="sm"
                            onClick={() => {
                              setHandoverFromId(handoverFromId === u.id ? null : u.id);
                              setHandoverToId('');
                            }}
                          >
                            🔄 Bàn giao lớp ({activeOwnedClassCountByTeacher.get(u.id)})
                          </UiverseNeoBrutalButton>
                        )}
                        {!isSelf && u.role === 'TEACHER' && (
                          <UiverseNeoBrutalButton
                            accent="amber"
                            size="sm"
                            disabled={busyUserId === u.id}
                            onClick={() => void runUserAction(u.id, { role: 'STUDENT' })}
                          >
                            ⬇️ Hạ xuống HS
                          </UiverseNeoBrutalButton>
                        )}
                        {!isSelf && u.role === 'SUPER_ADMIN' && (
                          <>
                            <UiverseNeoBrutalButton
                              accent="amber"
                              size="sm"
                              disabled={busyUserId === u.id}
                              onClick={() => void runUserAction(u.id, { role: 'TEACHER', teacherStatus: 'VERIFIED_EDUCATOR' })}
                            >
                              ⬇️ Hạ xuống GV
                            </UiverseNeoBrutalButton>
                            <UiverseNeoBrutalButton
                              accent="rose"
                              size="sm"
                              disabled={busyUserId === u.id}
                              onClick={() => void runUserAction(u.id, { role: 'STUDENT' })}
                            >
                              ⬇️ Hạ xuống HS
                            </UiverseNeoBrutalButton>
                          </>
                        )}
                        {!isSelf && u.role !== 'SUPER_ADMIN' && !u.pendingAdminPromotion && !u.isBanned && (
                          <UiverseNeoBrutalButton
                            accent="indigo"
                            size="sm"
                            disabled={busyUserId === u.id}
                            onClick={() => void runUserAction(u.id, { pendingAdminPromotion: true })}
                          >
                            🕒 Chờ Admin
                          </UiverseNeoBrutalButton>
                        )}
                        <UiverseNeoBrutalButton accent="cyan" size="sm" onClick={() => startEdit(u)}>
                          ✏️ Sửa / Phân quyền
                        </UiverseNeoBrutalButton>
                        <UiverseNeoBrutalButton
                          accent="indigo"
                          size="sm"
                          onClick={() => {
                            setPwdUserId(pwdUserId === u.id ? null : u.id);
                            setNewPwdValue('');
                          }}
                        >
                          🔑 Đổi MK
                        </UiverseNeoBrutalButton>
                        <UiverseNeoBrutalButton
                          accent={u.isBanned ? 'emerald' : 'rose'}
                          size="sm"
                          onClick={() =>
                            void adminUpdateUser(u.id, {
                              isBanned: !u.isBanned,
                              banReason: !u.isBanned
                                ? 'Admin tạm khóa để kiểm tra liêm chính.'
                                : undefined,
                            })
                          }
                        >
                          {u.isBanned ? 'Mở khóa' : 'Khóa TK'}
                        </UiverseNeoBrutalButton>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => void adminDeleteUser(u.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-xs font-bold cursor-pointer"
                          >
                            🗑️ Xóa
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {pwdUserId === u.id && !isProtected && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E0D4] dark:border-[#3F3F46]">
                    <input
                      type="text"
                      placeholder="Nhập mật khẩu mới (>= 8 ký tự)..."
                      value={newPwdValue}
                      onChange={(e) => setNewPwdValue(e.target.value)}
                      className="flex-1 min-w-[200px] h-9 rounded-lg bg-white dark:bg-[#18181B] border px-3 text-xs font-mono"
                    />
                    <UiverseMagicButton
                      type="button"
                      size="sm"
                      onClick={async () => {
                        const res = await adminResetUserPassword(u.id, newPwdValue);
                        if (res.success) setPwdUserId(null);
                      }}
                    >
                      Xác nhận đặt lại MK
                    </UiverseMagicButton>
                  </div>
                )}

                {handoverFromId === u.id && !isProtected && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E0D4] dark:border-[#3F3F46]">
                    <select
                      aria-label={`Chọn giáo viên nhận bàn giao từ ${u.fullName}`}
                      value={handoverToId}
                      onChange={(e) => setHandoverToId(e.target.value)}
                      className="flex-1 min-w-[220px] h-9 rounded-lg bg-white dark:bg-[#18181B] border px-3 text-xs font-semibold"
                    >
                      <option value="">-- Chọn giáo viên nhận bàn giao --</option>
                      {verifiedStaffTargets
                        .filter((t) => t.id !== u.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.fullName} ({t.email})
                          </option>
                        ))}
                    </select>
                    <UiverseMagicButton
                      type="button"
                      size="sm"
                      disabled={!handoverToId || busyUserId === u.id}
                      onClick={async () => {
                        if (!handoverToId) return;
                        setBusyUserId(u.id);
                        try {
                          const res = await adminTransferTeacherClassrooms(u.id, handoverToId);
                          if (res.success) {
                            setHandoverFromId(null);
                            setHandoverToId('');
                          }
                        } finally {
                          setBusyUserId(null);
                        }
                      }}
                    >
                      ✓ Xác nhận bàn giao
                    </UiverseMagicButton>
                    <button
                      type="button"
                      onClick={() => setHandoverFromId(null)}
                      className="text-xs underline cursor-pointer px-2"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </UiverseSpotlightBentoCard>
  );
};

// ==============================================================================
// TAB 8: TEACHER APPLICATION KYB REVIEW + ADMIN CLASSROOM / ASSIGNMENT LMS CRUD
// ==============================================================================
export const AdminTeacherLmsPanel: React.FC = () => {
  const {
    users,
    subjects,
    classrooms,
    teacherApplications,
    adminReviewTeacherApplication,
    adminCreateClassroom,
    adminUpdateClassroom,
    adminDeleteClassroom,
    adminUpdateAssignment,
    adminDeleteAssignment,
    setRoute,
  } = useApp();

  const [kybFilter, setKybFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [checksMap, setChecksMap] = useState<
    Record<string, { fullNameMatched: boolean; schoolNameMatched: boolean; activeAcademicYearVerified: boolean }>
  >({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  // Classroom Create / Edit State
  const [showClsCreate, setShowClsCreate] = useState(false);
  const [cName, setCName] = useState('');
  const [cSchool, setCSchool] = useState('THPT FPT');
  const [cGrade, setCGrade] = useState<GradeLevel>(10);
  const [cSubject, setCSubject] = useState(subjects[0]?.id || 'math10');
  const [cTextbook, setCTextbook] = useState<TextbookSet>('KNTT');
  const [cTeacherId, setCTeacherId] = useState('');
  const [cBanner, setCBanner] = useState('');

  const [editingClsId, setEditingClsId] = useState<string | null>(null);
  const [eClsName, setEClsName] = useState('');
  const [eClsSchool, setEClsSchool] = useState('');
  const [eClsTeacherId, setEClsTeacherId] = useState('');
  const [eClsBanner, setEClsBanner] = useState('');
  const [eClsStaff, setEClsStaff] = useState<ClassroomStaffAssignment[]>([]);
  const [newStaffTeacherId, setNewStaffTeacherId] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<ClassroomStaffRole>('SUBJECT_TEACHER');
  const [newStaffSubjectId, setNewStaffSubjectId] = useState(subjects[0]?.id || 'math10');
  const [newStaffUntil, setNewStaffUntil] = useState('');
  const [expandedClsId, setExpandedClsId] = useState<string | null>(null);

  const teacherUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          !u.isBanned &&
          u.isActive !== false &&
          (u.role === 'SUPER_ADMIN' || (u.role === 'TEACHER' && u.teacherStatus === 'VERIFIED_EDUCATOR'))
      ),
    [users]
  );

  const visibleApps = useMemo(() => {
    if (kybFilter === 'ALL') return teacherApplications;
    return teacherApplications.filter(
      (a) => a.status === 'PENDING_REVIEW' || a.status === 'NEEDS_MORE_INFO'
    );
  }, [teacherApplications, kybFilter]);

  const pendingCount = useMemo(
    () =>
      teacherApplications.filter(
        (a) => a.status === 'PENDING_REVIEW' || a.status === 'NEEDS_MORE_INFO'
      ).length,
    [teacherApplications]
  );

  const getChecks = (appId: string, existing?: { fullNameMatched: boolean; schoolNameMatched: boolean; activeAcademicYearVerified: boolean }) =>
    checksMap[appId] ||
    existing || {
      fullNameMatched: true,
      schoolNameMatched: true,
      activeAcademicYearVerified: true,
    };

  const handleCreateClassroomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const created = await adminCreateClassroom({
      className: cName.trim(),
      schoolName: cSchool.trim(),
      grade: cGrade,
      primarySubjectId: cSubject,
      textbookSet: cTextbook,
      teacherId: cTeacherId || undefined,
      announcementBanner: cBanner.trim() || undefined,
    });
    if (created) {
      setCName('');
      setCBanner('');
      setShowClsCreate(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION A: CANVA TEACHER KYB REVIEW QUEUE */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.12)">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                🎓 Kiểm Duyệt Hồ Sơ Giáo Viên (Chờ duyệt: {pendingCount})
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Đối soát 3 tiêu chí minh chứng trước khi mở khóa tài khoản Giáo viên VERIFIED_EDUCATOR và tự tạo lớp học.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setKybFilter('PENDING')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  kybFilter === 'PENDING'
                    ? 'bg-[#FFF7ED] border-[#F97316] text-[#C2410C]'
                    : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8]'
                }`}
              >
                Chờ xử lý ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setKybFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  kybFilter === 'ALL'
                    ? 'bg-[#FFF7ED] border-[#F97316] text-[#C2410C]'
                    : 'bg-[#FAF7F2] dark:bg-[#202024] border-[#E6E0D4] dark:border-[#3F3F46] text-[#57534E] dark:text-[#D4D4D8]'
                }`}
              >
                Tất cả ({teacherApplications.length})
              </button>
            </div>
          </div>

          {visibleApps.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#78716C] border border-dashed rounded-2xl">
              Hiện không có hồ sơ Giáo viên nào trong bộ lọc này.
            </div>
          ) : (
            <div className="space-y-4">
              {visibleApps.map((app) => {
                const checks = getChecks(app.id, app.canvaThreePointCheck);
                const msg =
                  feedbackMap[app.id] ??
                  app.adminReviewFeedback ??
                  'Đã kiểm tra hồ sơ công tác hợp lệ.';
                return (
                  <div
                    key={app.id}
                    className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                            {app.fullName}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-[#18181B] border text-[10px] font-mono font-bold">
                            {app.status}
                          </span>
                          <span className="text-[11px] font-mono text-[#78716C]">{app.emailDomainType}</span>
                        </div>
                        <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                          {app.email} · Trường: <strong>{app.schoolName}</strong> ({app.provinceCity}) · Lớp: {app.assignedClassNames.join(', ')} · {app.yearsOfExperience} năm KN
                        </div>
                        <div className="text-xs text-[#3F3B36] dark:text-[#D4D4D8]">
                          Minh chứng: <strong>{app.proofDocType}</strong> {app.portfolioOrNote ? `— "${app.portfolioOrNote}"` : ''}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-[#78716C]">{app.submittedAt}</span>
                    </div>

                    {app.proofImageDataUrl && (
                      <div className="p-2 rounded-xl bg-white dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A]">
                        <img
                          src={app.proofImageDataUrl}
                          alt={`Minh chứng của ${app.fullName}`}
                          className="max-h-40 rounded-lg object-contain"
                        />
                      </div>
                    )}

                    {/* 3-Point Verification Checklist */}
                    <div className="flex flex-wrap gap-3 text-xs">
                      {(
                        [
                          ['fullNameMatched', 'Họ tên khớp giấy tờ'],
                          ['schoolNameMatched', 'Đúng Trường THPT công tác'],
                          ['activeAcademicYearVerified', 'Đang công tác năm 2026-2027'],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checks[key]}
                            onChange={(e) =>
                              setChecksMap((prev) => ({
                                ...prev,
                                [app.id]: { ...checks, [key]: e.target.checked },
                              }))
                            }
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Nhận xét gửi Giáo viên..."
                        value={msg}
                        onChange={(e) =>
                          setFeedbackMap((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        className="flex-1 min-w-[200px] h-9 rounded-xl bg-white dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 text-xs"
                      />
                      <UiverseNeoBrutalButton
                        accent="emerald"
                        size="sm"
                        onClick={() =>
                          void adminReviewTeacherApplication(app.id, 'VERIFIED_EDUCATOR', msg, checks)
                        }
                      >
                        ✓ Duyệt VERIFIED
                      </UiverseNeoBrutalButton>
                      <UiverseNeoBrutalButton
                        accent="amber"
                        size="sm"
                        onClick={() =>
                          void adminReviewTeacherApplication(app.id, 'NEEDS_MORE_INFO', msg, checks)
                        }
                      >
                        Yêu cầu bổ sung
                      </UiverseNeoBrutalButton>
                      <UiverseNeoBrutalButton
                        accent="rose"
                        size="sm"
                        onClick={() =>
                          void adminReviewTeacherApplication(app.id, 'REJECTED', msg, checks)
                        }
                      >
                        Từ chối
                      </UiverseNeoBrutalButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </UiverseSpotlightBentoCard>

      {/* SECTION B: FULL LMS CLASSROOM & ASSIGNMENT CRUD */}
      <UiverseSpotlightBentoCard>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                🏫 Quản Lý Lớp Học &amp; Kiểm Duyệt Bài Tập ({classrooms.length} lớp)
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Tạo lớp mới, đổi giáo viên phụ trách, ẩn/xóa bài tập ngay tại cổng Admin.
              </p>
            </div>
            <div className="flex gap-2">
              <UiverseMagicButton
                type="button"
                variant="emerald"
                size="sm"
                onClick={() => setShowClsCreate((v) => !v)}
              >
                {showClsCreate ? '✕ Đóng form lớp' : '+ Tạo Lớp Học Mới'}
              </UiverseMagicButton>
              <UiverseNeoBrutalButton accent="amber" size="sm" onClick={() => setRoute('teacher')}>
                Mở Cổng Giáo Viên &rarr;
              </UiverseNeoBrutalButton>
            </div>
          </div>

          {showClsCreate && (
            <form
              onSubmit={handleCreateClassroomSubmit}
              className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#D8D0C5] dark:border-[#3F3F46] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <UiverseFloatingInput label="Tên lớp (VD: 12A1 — Chuyên Toán)" value={cName} onChange={(e) => setCName(e.target.value)} />
                <UiverseFloatingInput label="Trường THPT" value={cSchool} onChange={(e) => setCSchool(e.target.value)} />
                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Khối lớp</label>
                  <select
                    value={cGrade}
                    onChange={(e) => setCGrade(Number(e.target.value) as GradeLevel)}
                    className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2.5 text-xs font-semibold"
                  >
                    <option value={10}>Khối 10</option>
                    <option value={11}>Khối 11</option>
                    <option value={12}>Khối 12</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Giáo viên phụ trách</label>
                  <select
                    value={cTeacherId}
                    onChange={(e) => setCTeacherId(e.target.value)}
                    className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2.5 text-xs font-semibold"
                  >
                    <option value="">-- Mặc định Admin tạo --</option>
                    {teacherUsers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName} ({t.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Môn chính</label>
                  <select
                    value={cSubject}
                    onChange={(e) => setCSubject(e.target.value)}
                    className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2.5 text-xs font-semibold"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        K{s.grade} · {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Bộ SGK</label>
                  <select
                    value={cTextbook}
                    onChange={(e) => setCTextbook(e.target.value as TextbookSet)}
                    className="w-full h-11 rounded-xl bg-white dark:bg-[#18181B] border px-2.5 text-xs font-semibold"
                  >
                    <option value="KNTT">Kết nối tri thức</option>
                    <option value="CD">Cánh diều</option>
                    <option value="CTST">Chân trời sáng tạo</option>
                  </select>
                </div>
                <UiverseFloatingInput label="Thông báo lớp" value={cBanner} onChange={(e) => setCBanner(e.target.value)} />
              </div>
              <div className="flex justify-end">
                <UiverseMagicButton type="submit" size="sm">
                  ✓ Khởi Tạo Lớp Học
                </UiverseMagicButton>
              </div>
            </form>
          )}

          {classrooms.map((cls) => (
            <div
              key={cls.id}
              className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    {cls.className}{' '}
                    <span className="text-xs font-mono text-[#047857] dark:text-[#34D399]">
                      ({cls.inviteCode})
                    </span>
                  </div>
                  <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    GV: <strong>{cls.teacherFullName}</strong> ({cls.teacherEmail}) · {cls.schoolName} · {cls.students.length} HS · {cls.assignments.length} bài tập
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExpandedClsId(expandedClsId === cls.id ? null : cls.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-xs font-semibold cursor-pointer"
                  >
                    📋 Bài tập ({cls.assignments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClsId(cls.id);
                      setEClsName(cls.className);
                      setEClsSchool(cls.schoolName);
                      setEClsTeacherId(cls.teacherId);
                      setEClsBanner(cls.announcementBanner);
                      setEClsStaff(cls.staffAssignments || []);
                      setNewStaffTeacherId('');
                      setNewStaffUntil('');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-xs font-semibold cursor-pointer"
                  >
                    ✏️ Sửa / Đổi GV
                  </button>
                  <button
                    type="button"
                    onClick={() => void adminDeleteClassroom(cls.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] text-xs font-semibold cursor-pointer"
                  >
                    🗑️ Xóa lớp
                  </button>
                </div>
              </div>

              {editingClsId === cls.id && (
                <div className="p-3 rounded-xl bg-white dark:bg-[#18181B] border border-[#FED7AA] space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <UiverseFloatingInput label="Tên lớp" value={eClsName} onChange={(e) => setEClsName(e.target.value)} />
                    <UiverseFloatingInput label="Trường" value={eClsSchool} onChange={(e) => setEClsSchool(e.target.value)} />
                    <div>
                      <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8] block mb-1">Chuyển giáo viên phụ trách</label>
                      <select
                        value={eClsTeacherId}
                        onChange={(e) => setEClsTeacherId(e.target.value)}
                        className="w-full h-11 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border px-2.5 text-xs font-semibold"
                      >
                        {teacherUsers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.fullName} ({t.email})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2">
                    <div className="text-[11px] font-bold text-[#57534E] dark:text-[#D4D4D8]">
                      👩‍🏫 Phân công GVBM / Dạy thay (Kiêm nhiệm):
                    </div>
                    {eClsStaff.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {eClsStaff.map((st, idx) => (
                          <span
                            key={`${st.teacherId}_${st.role}_${st.subjectId || ''}_${idx}`}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-[#18181B] border text-[11px] font-semibold"
                          >
                            <span>
                              {st.teacherFullName} · {st.role === 'SUBJECT_TEACHER' ? `GVBM (${st.subjectId})` : st.role === 'CO_TEACHER' ? 'Dạy thay / Đồng giảng' : 'GVCN'}
                              {st.effectiveUntil ? ` · đến ${st.effectiveUntil}` : ''}
                            </span>
                            <button
                              type="button"
                              aria-label={`Gỡ phân công ${st.teacherFullName}`}
                              onClick={() => setEClsStaff((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-rose-600 font-bold cursor-pointer"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                      <select
                        aria-label="Chọn giáo viên phân công"
                        value={newStaffTeacherId}
                        onChange={(e) => setNewStaffTeacherId(e.target.value)}
                        className="h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2 text-xs font-semibold sm:col-span-2"
                      >
                        <option value="">-- Chọn GV đã duyệt --</option>
                        {teacherUsers
                          .filter((t) => t.id !== eClsTeacherId)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.fullName} ({t.email})
                            </option>
                          ))}
                      </select>
                      <select
                        aria-label="Vai trò trong lớp"
                        value={newStaffRole}
                        onChange={(e) => setNewStaffRole(e.target.value as ClassroomStaffRole)}
                        className="h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2 text-xs font-semibold"
                      >
                        <option value="SUBJECT_TEACHER">GVBM</option>
                        <option value="CO_TEACHER">Dạy thay / Đồng giảng</option>
                      </select>
                      {newStaffRole === 'SUBJECT_TEACHER' ? (
                        <select
                          aria-label="Môn học phân công"
                          value={newStaffSubjectId}
                          onChange={(e) => setNewStaffSubjectId(e.target.value)}
                          className="h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2 text-xs font-semibold"
                        >
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              K{s.grade} · {s.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="date"
                          aria-label="Hết hạn dạy thay"
                          value={newStaffUntil}
                          onChange={(e) => setNewStaffUntil(e.target.value)}
                          className="h-9 rounded-lg bg-white dark:bg-[#18181B] border px-2 text-xs"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const picked = teacherUsers.find((t) => t.id === newStaffTeacherId);
                          if (!picked) return;
                          setEClsStaff((prev) => [
                            ...prev,
                            {
                              teacherId: picked.id,
                              teacherFullName: picked.fullName,
                              teacherEmail: picked.email,
                              role: newStaffRole,
                              ...(newStaffRole === 'SUBJECT_TEACHER' ? { subjectId: newStaffSubjectId } : {}),
                              assignedAt: new Date().toISOString().slice(0, 10),
                              ...(newStaffRole === 'CO_TEACHER' && newStaffUntil ? { effectiveUntil: newStaffUntil } : {}),
                            },
                          ]);
                          setNewStaffTeacherId('');
                          setNewStaffUntil('');
                        }}
                        className="h-9 rounded-lg bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-xs font-bold cursor-pointer"
                      >
                        + Phân công
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex-1 min-w-[200px]">
                      <UiverseFloatingInput label="Banner thông báo" value={eClsBanner} onChange={(e) => setEClsBanner(e.target.value)} />
                    </div>
                    <UiverseMagicButton
                      type="button"
                      size="sm"
                      onClick={async () => {
                        const ok = await adminUpdateClassroom(cls.id, {
                          className: eClsName,
                          schoolName: eClsSchool,
                          teacherId: eClsTeacherId,
                          announcementBanner: eClsBanner,
                          staffAssignments: eClsStaff,
                        });
                        if (ok) setEditingClsId(null);
                      }}
                    >
                      💾 Lưu lớp học
                    </UiverseMagicButton>
                    <button
                      type="button"
                      onClick={() => setEditingClsId(null)}
                      className="text-xs underline cursor-pointer px-2"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}

              {expandedClsId === cls.id && (
                <div className="space-y-2 pt-2 border-t border-[#E6E0D4] dark:border-[#3F3F46]">
                  {cls.assignments.length === 0 ? (
                    <div className="text-xs text-[#78716C]">Lớp này chưa có bài tập nào.</div>
                  ) : (
                    cls.assignments.map((asg) => (
                      <div
                        key={asg.id}
                        className="p-2.5 rounded-xl bg-white dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">{asg.title}</span>{' '}
                          <span className="font-mono text-[10px] text-[#78716C]">
                            ({asg.subjectId} · {asg.durationMinutes}p · {asg.isPublished ? 'Đang hiển thị' : 'Đã ẩn'})
                          </span>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void adminUpdateAssignment(cls.id, asg.id, { isPublished: !asg.isPublished })
                            }
                            className="px-2 py-1 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] font-semibold cursor-pointer"
                          >
                            {asg.isPublished ? '🙈 Ẩn bài' : '👁️ Hiện bài'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void adminDeleteAssignment(cls.id, asg.id)}
                            className="px-2 py-1 rounded bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] font-semibold cursor-pointer"
                          >
                            🗑️ Xóa bài
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </UiverseSpotlightBentoCard>
    </div>
  );
};
