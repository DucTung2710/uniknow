import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  UiverseSpotlightBentoCard,
  UiverseSegmentedTabs,
  UiverseEloBadge,
  UiverseTrustShield,
  UiverseFloatingInput,
  UiverseEmptyState,
} from '../components/uiverse';
import { calculateNormalizedClassClanStandings } from '../utils/fairnessEngine';
import { KienMascot } from '../components/mascot/KienMascot';
import { FptBrandBadge } from '../components/branding/FptBrandMark';
import { getKienRankInfo } from '../utils/kienRanks';

export const Leaderboard: React.FC = () => {
  const { users, currentUser } = useApp();

  const [boardMode, setBoardMode] = useState<'elo' | 'hardwork' | 'clans'>('elo');
  const [searchQuery, setSearchQuery] = useState('');

  // Spec 4.1 & 5.6: Filter out Super Admin (isRankedEligible = false / isImmutableRoot = true)
  const eligibleStudents = useMemo(() => {
    return users
      .filter((u) => u.isRankedEligible && !u.isImmutableRoot)
      .filter(
        (u) =>
          u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.className.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.schoolName.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .sort((a, b) =>
        boardMode === 'elo'
          ? b.eloRating - a.eloRating
          : b.xpPoints - a.xpPoints
      );
  }, [users, boardMode, searchQuery]);

  // v2.0 Module 6: Normalized Class Clan Standings
  const classClans = useMemo(() => {
    return calculateNormalizedClassClanStandings(users);
  }, [users]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-8">
      <UiverseSpotlightBentoCard spotlightColor="rgba(79, 70, 229, 0.14)">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="hidden sm:block shrink-0 pt-1">
              <KienMascot expression="celebrate" size={72} interactive />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <FptBrandBadge label="BẢNG VÀNG FPT SCHOOL · THPT" compact />
                <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                  CƠ CHẾ CÔNG BẰNG SỐ 6 · TÁCH BẠCH ELO · XP
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Bảng Xếp Hạng Vinh Danh Toàn Cấp 3 (THPT)
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-3xl">
                Tài khoản Quản trị viên hệ thống được khóa cờ{' '}
                <code className="text-[#F97316] dark:text-[#FB923C] font-bold">is_ranked_eligible = false</code>{' '}
                để tuyệt đối không chiếm vị trí xếp hạng của học sinh.
              </p>
            </div>
          </div>

          <UiverseSegmentedTabs
            tabs={[
              { id: 'elo', label: '🏆 Bảng Thực Lực (ELO)' },
              { id: 'hardwork', label: '🔥 Bảng Chăm Chỉ (XP & Streak)' },
              {
                id: 'clans',
                label: '🛡️ Bảng Thi đua Năng lực Tập thể Lớp',
                count: classClans.length,
              },
            ]}
            activeId={boardMode}
            onChange={(id) => setBoardMode(id as 'elo' | 'hardwork' | 'clans')}
          />
        </div>
      </UiverseSpotlightBentoCard>

      {boardMode === 'clans' ? (
        <div className="space-y-6">
          <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.12)">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                    CÔNG THỨC CHUẨN HÓA TẬP THỂ LỚP: Avg(ELO) × Hệ số Liêm chính
                  </span>
                  <h2 className="text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                    Bảng Thi Đua Năng Lực Tập Thể Lớp Chuẩn Hóa Công Bằng
                  </h2>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                    Điểm tập thể lớp được tính theo trung bình cộng chuẩn hóa nhân với Hệ số
                    Liêm chính Học thuật, đảm bảo lớp ít học sinh vẫn thi đua sòng phẳng với lớp đông.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6]/60 dark:bg-[#27272A]/60 text-xs font-mono font-bold text-[#57534E] dark:text-[#A1A1AA]">
                      <th className="py-3 px-4">HẠNG TẬP THỂ LỚP</th>
                      <th className="py-3 px-4">TẬP THỂ LỚP THPT</th>
                      <th className="py-3 px-4">TRƯỜNG THPT</th>
                      <th className="py-3 px-4 text-right">SĨ SỐ THAM GIA</th>
                      <th className="py-3 px-4 text-right">ĐIỂM ELO CHUẨN HÓA</th>
                      <th className="py-3 px-4 text-right">XP TRUNG BÌNH / TUẦN</th>
                      <th className="py-3 px-4 text-right">CHUẨN MỰC LIÊM CHÍNH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A] text-sm">
                    {classClans.length > 0 ? (
                      classClans.map((clan, idx) => (
                        <tr key={clan.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#27272A]/50 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                            #{idx + 1}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                            Lớp {clan.className}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                            {clan.schoolName}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-[#3F3B36] dark:text-[#D4D4D8] tabular-nums">
                            {clan.memberCount} thành viên
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-extrabold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                            {clan.normalizedSquadElo} ELO
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                            ⚡ {clan.weeklyNormalizedXp.toLocaleString()} XP
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                            {clan.fairPlayRate}% Tuân thủ Chuẩn mực Liêm chính
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="p-4">
                          <UiverseEmptyState
                            compact
                            emoji="🛡️"
                            title="Chưa có tập thể lớp được xếp hạng"
                            description="Đăng ký tài khoản học sinh và tham gia lớp học để đại diện cho lớp và trường THPT của bạn trên bảng thi đua."
                          />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          {eligibleStudents.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {eligibleStudents.slice(0, 3).map((stu, idx) => (
                <UiverseSpotlightBentoCard
                  key={stu.id}
                  spotlightColor={
                    idx === 0
                      ? 'rgba(217, 119, 6, 0.14)'
                      : 'rgba(249, 115, 22, 0.12)'
                  }
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#D97706]">
                        {idx === 0 ? '🥇 HẠNG 1 TOÀN CẤP THPT' : idx === 1 ? '🥈 Á QUÂN' : '🥉 HẠNG 3'}
                      </span>
                      <UiverseTrustShield score={stu.trustScore} />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">{stu.fullName}</h2>
                        {(() => {
                          const rank = getKienRankInfo(stu.xpPoints, stu.role);
                          return (
                            <span className={`title-user-comment ${rank.cls}`}>
                              {rank.title}
                            </span>
                          );
                        })()}
                      </div>
                      <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
                        Lớp {stu.className} · {stu.schoolName} · Bộ SGK {stu.textbookSet}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E6E0D4] dark:border-[#27272A] flex items-center justify-between">
                      <UiverseEloBadge elo={stu.eloRating} />
                      <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                        ⚡ {stu.xpPoints.toLocaleString()} XP · 🔥 {stu.streakDays}d
                      </span>
                    </div>
                  </div>
                </UiverseSpotlightBentoCard>
              ))}
            </div>
          )}

          {/* Full Searchable Ranking Table */}
          <UiverseSpotlightBentoCard>
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Danh Sách Xếp Hạng Minh Bạch ({eligibleStudents.length} Học sinh đủ điều kiện)
                </h2>
                <div className="w-full sm:w-80">
                  <UiverseFloatingInput
                    label="Tìm theo tên học sinh, lớp hoặc trường THPT..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6]/60 dark:bg-[#27272A]/60 text-xs font-mono font-bold text-[#57534E] dark:text-[#A1A1AA]">
                      <th className="py-3 px-4">HẠNG</th>
                      <th className="py-3 px-4">HỌC SINH CẤP THPT</th>
                      <th className="py-3 px-4">TRƯỜNG / LỚP</th>
                      <th className="py-3 px-4 text-right">ĐIỂM ELO THỰC LỰC</th>
                      <th className="py-3 px-4 text-right">ĐIỂM CHĂM CHỈ (XP)</th>
                      <th className="py-3 px-4 text-right">CHUỖI STREAK</th>
                      <th className="py-3 px-4 text-right">TRUST SCORE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A] text-sm">
                    {eligibleStudents.length > 0 ? (
                      eligibleStudents.map((stu, idx) => {
                        const isMe = currentUser?.id === stu.id;
                        return (
                          <tr
                            key={stu.id}
                            className={`hover:bg-[#FAF7F2] dark:hover:bg-[#27272A]/50 transition-colors ${
                              isMe ? 'bg-[#FFF7ED] dark:bg-[#F97316]/15' : ''
                            }`}
                          >
                            <td className="py-3.5 px-4 font-mono font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                              #{idx + 1}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span>{stu.fullName}</span>
                                {(() => {
                                  const rank = getKienRankInfo(stu.xpPoints, stu.role);
                                  return (
                                    <span className={`title-user-comment ${rank.cls}`}>
                                      {rank.title}
                                    </span>
                                  );
                                })()}
                                {isMe && (
                                  <span className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                                    (Bạn)
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                              Lớp {stu.className} · {stu.schoolName}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                              {stu.eloRating} ELO
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-[#F97316] dark:text-[#FB923C] tabular-nums">
                              {stu.xpPoints.toLocaleString()} XP
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                              🔥 {stu.streakDays} ngày
                            </td>
                            <td className="py-3.5 px-4 text-right">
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
                            title={
                              searchQuery
                                ? 'Không tìm thấy học sinh phù hợp'
                                : 'Chưa có học sinh trong bảng xếp hạng'
                            }
                            description={
                              searchQuery
                                ? `Không có học sinh, lớp hoặc trường nào khớp với từ khóa "${searchQuery}".`
                                : 'Hãy đăng ký tài khoản học sinh và hoàn thành bài luyện đề đầu tiên để ghi danh trên bảng vàng.'
                            }
                            actionLabel={searchQuery ? 'Xóa bộ lọc tìm kiếm' : undefined}
                            onAction={searchQuery ? () => setSearchQuery('') : undefined}
                          />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </UiverseSpotlightBentoCard>
        </>
      )}
    </div>
  );
};
