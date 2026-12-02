import { SHOWCASE_STUDENTS } from '../data/showcaseData';
import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  UiverseSpotlightBentoCard,
  UiverseSegmentedTabs,
  UiverseTrustShield,
  UiverseFloatingInput,
  UiverseEmptyState,
} from '../components/uiverse';
import { calculateNormalizedClassClanStandings, isStudentRankingEligible } from '../utils/fairnessEngine';
import { KienMascot } from '../components/mascot/KienMascot';
import { getKienRankInfo } from '../utils/kienRanks';

export const Leaderboard: React.FC = () => {
  const { users: realUsers, currentUser } = useApp();
  const users = currentUser ? realUsers : SHOWCASE_STUDENTS;

  const [boardMode, setBoardMode] = useState<'clans' | 'students'>('clans');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter out admin/non-ranked accounts
  const eligibleStudents = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return users
      .filter(isStudentRankingEligible)
      .filter((u) => selectedClass === 'ALL' || u.className === selectedClass)
      .filter(
        (u) =>
          (u.fullName || '').toLowerCase().includes(q) ||
          (u.className || '').toLowerCase().includes(q) ||
          (u.schoolName || '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.eloRating - a.eloRating || b.xpPoints - a.xpPoints);
  }, [users, selectedClass, searchQuery]);

  // Class standings
  const classClans = useMemo(() => {
    return calculateNormalizedClassClanStandings(users);
  }, [users]);

  const classOptions = useMemo(() => {
    const names = new Set<string>();
    users
      .filter((u) => isStudentRankingEligible(u) && u.className)
      .forEach((u) => names.add(u.className));
    return Array.from(names).sort();
  }, [users]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <UiverseSpotlightBentoCard spotlightColor="rgba(79, 70, 229, 0.14)" className="!p-4 sm:!p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:block shrink-0">
              <KienMascot expression="celebrate" size={52} interactive />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Bảng xếp hạng lớp
              </h1>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Theo dõi điểm ELO trung bình, điểm chăm chỉ (XP) và thi đua giữa các lớp.
              </p>
            </div>
          </div>

          <UiverseSegmentedTabs
            tabs={[
              {
                id: 'clans',
                label: '🏫 Xếp hạng các lớp',
                count: classClans.length,
              },
              {
                id: 'students',
                label: '🎓 Thành viên lớp',
                count: eligibleStudents.length,
              },
            ]}
            activeId={boardMode}
            onChange={(id) => setBoardMode(id as 'clans' | 'students')}
          />
        </div>
      </UiverseSpotlightBentoCard>

      {!currentUser && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs font-medium text-amber-900 dark:text-amber-200"
        >
          ℹ️ Bạn đang xem dữ liệu minh họa (Chế độ khách). Đăng nhập tài khoản để xem bảng xếp hạng thực tế của lớp và trường.
        </div>
      )}

      {boardMode === 'clans' ? (
        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)" className="!p-4 sm:!p-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D4] dark:border-[#27272A] pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Bảng thi đua các lớp ({classClans.length} lớp)
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                  Tính theo ELO trung bình và mức độ tin cậy của thành viên trong lớp.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6]/60 dark:bg-[#27272A]/60 text-xs font-mono font-bold text-[#57534E] dark:text-[#A1A1AA]">
                    <th className="py-2.5 px-3">HẠNG</th>
                    <th className="py-2.5 px-3">LỚP</th>
                    <th className="py-2.5 px-3">TRƯỜNG</th>
                    <th className="py-2.5 px-3 text-right">SĨ SỐ</th>
                    <th className="py-2.5 px-3 text-right">ELO TRUNG BÌNH</th>
                    <th className="py-2.5 px-3 text-right">XP TB TÍCH LŨY</th>
                    <th className="py-2.5 px-3 text-right">ĐỘ TIN CẬY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A] text-sm">
                  {classClans.length > 0 ? (
                    classClans.map((clan, idx) => {
                      const isMyClass = currentUser?.className === clan.className;
                      return (
                        <tr
                          key={clan.id}
                          onClick={() => {
                            setSelectedClass(clan.className);
                            setBoardMode('students');
                          }}
                          className={`hover:bg-[#FAF7F2] dark:hover:bg-[#27272A]/50 transition-colors cursor-pointer ${
                            isMyClass ? 'bg-[#FFF7ED] dark:bg-[#F97316]/15' : ''
                          }`}
                        >
                          <td className="py-3 px-3 font-mono font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                            #{idx + 1}
                          </td>
                          <td className="py-3 px-3 font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                            <span>Lớp {clan.className}</span>
                            {isMyClass && (
                              <span className="ml-2 text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                                (Lớp của bạn)
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                            {clan.schoolName}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-[#3F3B36] dark:text-[#D4D4D8] tabular-nums">
                            {clan.memberCount} bạn
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-extrabold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                            {clan.normalizedSquadElo} ELO
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                            ⚡ {clan.weeklyNormalizedXp.toLocaleString()} XP
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                            {clan.fairPlayRate}%
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="p-4">
                        <UiverseEmptyState
                          compact
                          emoji="🏫"
                          title="Chưa có lớp nào được xếp hạng"
                          description="Đăng ký tài khoản học sinh và chọn lớp để tham gia bảng xếp hạng."
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      ) : (
        <UiverseSpotlightBentoCard className="!p-4 sm:!p-5">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                Thành viên {selectedClass === 'ALL' ? 'tất cả các lớp' : `Lớp ${selectedClass}`} ({eligibleStudents.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Lọc theo lớp"
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="ALL">Tất cả các lớp</option>
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      Lớp {cls}
                    </option>
                  ))}
                </select>
                <div className="w-full sm:w-64">
                  <UiverseFloatingInput
                    label="Tìm theo tên hoặc lớp..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6]/60 dark:bg-[#27272A]/60 text-xs font-mono font-bold text-[#57534E] dark:text-[#A1A1AA]">
                    <th className="py-2.5 px-3">HẠNG</th>
                    <th className="py-2.5 px-3">THÀNH VIÊN</th>
                    <th className="py-2.5 px-3">LỚP / TRƯỜNG</th>
                    <th className="py-2.5 px-3 text-right">ELO</th>
                    <th className="py-2.5 px-3 text-right">XP</th>
                    <th className="py-2.5 px-3 text-right">STREAK</th>
                    <th className="py-2.5 px-3 text-right">ĐỘ TIN CẬY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A] text-sm">
                  {eligibleStudents.length > 0 ? (
                    eligibleStudents.map((stu, idx) => {
                      const isMe = currentUser?.id === stu.id;
                      const rank = getKienRankInfo(stu.xpPoints, stu.role);
                      return (
                        <tr
                          key={stu.id}
                          className={`hover:bg-[#FAF7F2] dark:hover:bg-[#27272A]/50 transition-colors ${
                            isMe ? 'bg-[#FFF7ED] dark:bg-[#F97316]/15' : ''
                          }`}
                        >
                          <td className="py-3 px-3 font-mono font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                            #{idx + 1}
                          </td>
                          <td className="py-3 px-3 font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{stu.fullName}</span>
                              <span className={`title-user-comment ${rank.cls}`}>
                                {rank.title}
                              </span>
                              {isMe && (
                                <span className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                                  (Bạn)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                            Lớp {stu.className} · {stu.schoolName}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                            {stu.eloRating} ELO
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                            {stu.xpPoints.toLocaleString()} XP
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                            🔥 {stu.streakDays} ngày
                          </td>
                          <td className="py-3 px-3 text-right">
                            <UiverseTrustShield score={stu.trustScore} />
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="p-4">
                        <UiverseEmptyState
                          compact
                          emoji="🔍"
                          title="Không tìm thấy thành viên phù hợp"
                          description="Thử chọn lớp khác hoặc xóa từ khóa tìm kiếm."
                          actionLabel={searchQuery || selectedClass !== 'ALL' ? 'Xem tất cả' : undefined}
                          onAction={
                            searchQuery || selectedClass !== 'ALL'
                              ? () => {
                                  setSearchQuery('');
                                  setSelectedClass('ALL');
                                }
                              : undefined
                          }
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      )}
    </div>
  );
};
