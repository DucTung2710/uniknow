import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  UiverseSpotlightBentoCard,
  UiverseSegmentedTabs,
  UiverseMoodSelector,
  UiverseFeedbackCard,
  UiverseFloatingInput,
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseArmorToggle,
  UiverseGlassModal,
  UiverseEmptyState,
} from '../components/uiverse';
import type { FeedbackCategory, FeedbackItem } from '../types';
import { playMechanicalClick } from '../utils/soundEffects';
import { KienMascot } from '../components/mascot/KienMascot';

export const FeedbackHub: React.FC = () => {
  const {
    currentUser,
    subjects,
    feedbackItems,
    submitFeedback,
    toggleFeedbackUpvote,
    setRoute,
    route,
  } = useApp();

  // Filter & Sort State
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'MOST_UPVOTED' | 'NEWEST' | 'ADMIN_REPLIED'>(
    'MOST_UPVOTED'
  );
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  // Detailed Feedback Submission Form State
  const [formCategory, setFormCategory] =
    useState<FeedbackCategory>('CURRICULUM_CONTENT');
  const [formSubjectId, setFormSubjectId] = useState<string>('math10');
  const [formRating, setFormRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [formMoodTag, setFormMoodTag] =
    useState<FeedbackItem['moodTag']>('MIND_BLOWN');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formContent, setFormContent] = useState<string>('');
  const [attachContext, setAttachContext] = useState<boolean>(true);
  const [seedCodeInput, setSeedCodeInput] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Dynamic CSAT & Fair-Play Metrics
  const stats = useMemo(() => {
    const totalCount = feedbackItems.length;
    const avgRating =
      totalCount > 0
        ? (
            feedbackItems.reduce((sum, item) => sum + item.rating, 0) / totalCount
          ).toFixed(1)
        : '4.9';
    const implementedCount = feedbackItems.filter(
      (f) => f.status === 'IMPLEMENTED'
    ).length;
    const rewardedXpTotal = feedbackItems.reduce(
      (sum, item) =>
        sum +
        (item.adminOfficialReply?.rewardedXp ??
          (item.status === 'IMPLEMENTED' ? 50 : 0)),
      0
    );
    return {
      avgRating,
      implementedCount,
      rewardedXpTotal,
    };
  }, [feedbackItems]);

  // Filtered & Sorted Feedback List
  const displayedFeedbacks = useMemo(() => {
    const filtered = feedbackItems.filter((item) => {
      if (activeCategoryTab === 'IMPLEMENTED') {
        if (item.status !== 'IMPLEMENTED') return false;
      } else if (activeCategoryTab !== 'ALL') {
        if (item.category !== activeCategoryTab) return false;
      }

      if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) {
        return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      // Pinned items always on top
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;

      if (sortBy === 'MOST_UPVOTED') {
        return b.upvotedByUserIds.length - a.upvotedByUserIds.length;
      }
      if (sortBy === 'ADMIN_REPLIED') {
        const aHasReply = Boolean(a.adminOfficialReply) ? 1 : 0;
        const bHasReply = Boolean(b.adminOfficialReply) ? 1 : 0;
        if (bHasReply !== aHasReply) return bHasReply - aHasReply;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [feedbackItems, activeCategoryTab, sortBy, subjectFilter]);

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const result = submitFeedback({
      category: formCategory,
      subjectId: formSubjectId,
      rating: formRating,
      moodTag: formMoodTag,
      title: formTitle,
      content: formContent,
      attachedContext: attachContext
        ? {
            route,
            seedSignature: seedCodeInput.trim() || undefined,
          }
        : undefined,
    });

    if (!result.success && result.error) {
      setFormError(result.error);
      return;
    }

    setFormTitle('');
    setFormContent('');
    setSeedCodeInput('');
  };

  const voterId = currentUser?.id || 'guest_browser_voter';

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-8">
      {/* Top Hero Banner */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-3xl">
            <div className="hidden sm:block shrink-0 pt-1">
              <KienMascot expression="wave" size={76} interactive />
            </div>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/40 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
                <span>💬 TRANSPARENT COMMUNITY VOICE HUB · GDPT 2018</span>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tracking-tight">
                Đánh Giá, Góp Ý & Lộ Trình Nâng Cấp Minh Bạch Cấp 3 (THPT)
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                Mọi đóng góp về câu hỏi đẳng cấu, công thức KaTeX, bộ chấm Python AST hay ý tưởng
                đều được thẩm định công khai bởi Quản trị viên Hệ thống (
                <span className="font-mono font-bold text-[#B45309] dark:text-[#FBBF24]">quantri.deeplearning@thpt-fpt.edu.vn</span>).
                Đề xuất được triển khai sẽ nhận ngay{' '}
                <strong className="text-[#059669] dark:text-[#34D399]">+50 XP Chăm chỉ & +2% Trust Score</strong>!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!currentUser ? (
              <UiverseMagicButton size="md" onClick={() => setRoute('auth')}>
                🔐 Đăng Nhập Để Gửi Góp Ý Nhận +50 XP
              </UiverseMagicButton>
            ) : (
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] text-xs space-y-1">
                <div className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  Học sinh xác thực: {currentUser.fullName} ({currentUser.className})
                </div>
                <div className="font-mono text-[#059669] dark:text-[#34D399] font-semibold">
                  ✓ Đủ điều kiện bình chọn & nhận thưởng +50 XP
                </div>
              </div>
            )}
          </div>
        </div>
      </UiverseSpotlightBentoCard>

      {/* 1. Top 4 Bento Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            1. Điểm Hài Lòng Học Sinh (CSAT)
          </div>
          <div className="font-mono text-3xl font-extrabold text-[#B45309] dark:text-[#FBBF24] mt-2 tabular-nums">
            {stats.avgRating} / 5.0 ★
          </div>
          <div className="text-xs text-[#059669] dark:text-[#34D399] font-semibold mt-1">
            100% Đánh giá từ Học sinh Cấp 3 (THPT) thực tế
          </div>
        </UiverseSpotlightBentoCard>

        <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            2. Chỉ Số Tin Cậy Liêm Chính Học Thuật (Integrity Confidence)
          </div>
          <div className="font-mono text-3xl font-extrabold text-[#059669] dark:text-[#34D399] mt-2 tabular-nums">
            99.4%
          </div>
          <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
            Đồng thuận chống học vẹt · Hệ thống khảo thí đồng cấu triệt tiêu sao chép kết quả
          </div>
        </UiverseSpotlightBentoCard>

        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            3. Đề Xuất Đã Triển Khai (Implemented)
          </div>
          <div className="font-mono text-3xl font-extrabold text-[#F97316] dark:text-[#FB923C] mt-2 tabular-nums">
            {stats.implementedCount} Đề xuất
          </div>
          <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
            Đã cập nhật trực tiếp vào Ngân hàng đề Cấp THPT
          </div>
        </UiverseSpotlightBentoCard>

        <UiverseSpotlightBentoCard spotlightColor="rgba(79, 70, 229, 0.14)">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            4. Tổng Thưởng XP Đóng Góp Cộng Đồng
          </div>
          <div className="font-mono text-3xl font-extrabold text-[#4F46E5] dark:text-[#818CF8] mt-2 tabular-nums">
            +{stats.rewardedXpTotal} XP
          </div>
          <div className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-1">
            Cộng XP Chăm chỉ · Giữ nguyên 100% chuẩn ELO
          </div>
        </UiverseSpotlightBentoCard>
      </div>

      {/* Main 12-Column Split: Left 5 Cols Submit Panel + Right 7 Cols Community Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 5 Columns: Detailed Feedback Submission Form */}
        <UiverseSpotlightBentoCard className="lg:col-span-5 space-y-5">
          <div className="space-y-1">
            <span className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C] uppercase tracking-wider">
              VERIFIED STUDENT VOICE FORM
            </span>
            <h2 className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Gửi Đánh Giá, Báo Lỗi Đề Hoặc Đề Xuất Tính Năng Mới
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Chống Spam: Tối đa 3 góp ý/ngày. Góp ý được duyệt{' '}
              <code className="font-mono font-bold text-[#059669] dark:text-[#34D399]">IMPLEMENTED</code> sẽ tự động
              nhận +50 XP.
            </p>
          </div>

          <form onSubmit={handleSubmitForm} className="space-y-4">
            {/* Step 1: 3D Mood & Star Rating Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block">
                1. Mức độ hài lòng & Cảm xúc trải nghiệm của bạn:
              </label>
              <UiverseMoodSelector
                rating={formRating}
                moodTag={formMoodTag}
                onChange={(r, tag) => {
                  setFormRating(r);
                  setFormMoodTag(tag);
                }}
              />
            </div>

            {/* Step 2: Category & Subject Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1.5">
                  2. Danh mục Góp ý
                </label>
                <select
                  aria-label="Chọn danh mục góp ý"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as FeedbackCategory)}
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                >
                  <option value="CURRICULUM_CONTENT">
                    📚 Nội dung SGK & Câu hỏi Cấp THPT
                  </option>
                  <option value="FAIRPLAY_ANTICHEAT">
                    🛡️ Liêm chính &amp; Thẩm định Bất thường
                  </option>
                  <option value="UI_UX_UIVERSE">
                    ✨ Giao diện Trắng Ngà & 3D Card
                  </option>
                  <option value="FEATURE_REQUEST">
                    💡 Đề xuất Tính năng Mới
                  </option>
                  <option value="BUG_REPORT">
                    🐞 Báo lỗi Kỹ thuật (KaTeX / Python)
                  </option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1.5">
                  3. Môn học liên quan
                </label>
                <select
                  aria-label="Chọn môn học liên quan"
                  value={formSubjectId}
                  onChange={(e) => setFormSubjectId(e.target.value)}
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                >
                  <option value="all">Toàn hệ thống (Tất cả 8 môn)</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Step 3: Title & Detailed Content */}
            <UiverseFloatingInput
              label="Tiêu đề tóm tắt (VD: Bổ sung thêm bài tập Định lý Cosin Toán THPT...)"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
            />

            <div>
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1.5">
                Nội dung phân tích chi tiết (Tối thiểu 15 ký tự)
              </label>
              <textarea
                rows={4}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                placeholder="Mô tả rõ chương bài SGK Cấp THPT, ý tưởng nâng cấp hoặc mã đề cần kiểm tra..."
                className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] p-3.5 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#78716C] dark:placeholder:text-[#71717A] outline-none focus:border-[#F97316] focus:bg-[#FFFDF9] dark:focus:bg-[#18181B] transition-colors"
              />
            </div>

            {/* Step 4: Context Attachment Toggle */}
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-3">
              <UiverseArmorToggle
                checked={attachContext}
                onChange={setAttachContext}
                label="Đính kèm ngữ cảnh kỹ thuật (Màn hình hiện tại & Mã đề Seed)"
              />
              {attachContext && (
                <UiverseFloatingInput
                  label="Mã đề Seed hoặc ID câu hỏi (Tùy chọn, VD: SEED-8F9A21C0)"
                  value={seedCodeInput}
                  onChange={(e) => setSeedCodeInput(e.target.value)}
                />
              )}
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#FECDD3] dark:border-[#E11D48]/40 text-xs font-semibold text-[#BE123C] dark:text-[#FB7185]">
                ⚠️ {formError}
              </div>
            )}

            <UiverseMagicButton type="submit" variant="emerald" className="w-full">
              🚀 Đăng Góp Ý Lên Bảng Cộng Đồng (+50 XP Khi Duyệt)
            </UiverseMagicButton>
          </form>
        </UiverseSpotlightBentoCard>

        {/* Right 7 Columns: Filterable & Sortable Community Feedback Feed */}
        <div className="lg:col-span-7 space-y-5">
          {/* Filter & Sort Controls Bar */}
          <UiverseSpotlightBentoCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Tiếng Nói Học Sinh Cấp 3 - THPT ({displayedFeedbacks.length} bài đăng)
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Lọc góp ý theo môn học"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="all">Tất cả môn học</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortName}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sắp xếp danh sách góp ý"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="MOST_UPVOTED">🔥 Được bình chọn nhiều nhất</option>
                  <option value="NEWEST">🕒 Mới nhất</option>
                  <option value="ADMIN_REPLIED">👑 Đã có phản hồi từ Admin</option>
                </select>
              </div>
            </div>

            <UiverseSegmentedTabs
              tabs={[
                { id: 'ALL', label: 'Tất cả', count: feedbackItems.length },
                { id: 'CURRICULUM_CONTENT', label: 'Nội dung Môn học' },
                { id: 'FAIRPLAY_ANTICHEAT', label: 'Liêm chính & Thẩm định Bất thường' },
                { id: 'FEATURE_REQUEST', label: 'Đề xuất Tính năng' },
                {
                  id: 'IMPLEMENTED',
                  label: '✓ Đã Triển Khai',
                  count: stats.implementedCount,
                },
              ]}
              activeId={activeCategoryTab}
              onChange={(id) => setActiveCategoryTab(id)}
            />
          </UiverseSpotlightBentoCard>

          {/* Cards List */}
          <div className="space-y-4">
            {displayedFeedbacks.map((fb) => {
              const subj = subjects.find((s) => s.id === fb.subjectId);
              return (
                <UiverseFeedbackCard
                  key={fb.id}
                  id={fb.id}
                  authorName={fb.authorName}
                  authorClass={fb.authorClass}
                  authorSchool={fb.authorSchool}
                  authorElo={fb.authorElo}
                  authorTrustScore={fb.authorTrustScore}
                  isVerifiedLearner={fb.isVerifiedLearner}
                  category={fb.category}
                  subjectName={subj ? subj.shortName : 'Toàn hệ thống'}
                  rating={fb.rating}
                  moodTag={fb.moodTag}
                  title={fb.title}
                  content={fb.content}
                  attachedContext={fb.attachedContext}
                  upvoteCount={fb.upvotedByUserIds.length}
                  isUpvoted={fb.upvotedByUserIds.includes(voterId)}
                  onToggleUpvote={() => toggleFeedbackUpvote(fb.id)}
                  status={fb.status}
                  isPinned={fb.isPinned}
                  adminOfficialReply={fb.adminOfficialReply}
                  createdAt={fb.createdAt}
                />
              );
            })}

            {displayedFeedbacks.length === 0 && (
              <UiverseEmptyState
                emoji="💬"
                title="Chưa có góp ý nào trong danh mục lọc này"
                description="Hãy gửi đề xuất cải tiến ở khung bên trái để nhận +50 XP khi được duyệt, hoặc xem tất cả góp ý cộng đồng!"
                actionLabel={
                  activeCategoryTab !== 'ALL' || subjectFilter !== 'all'
                    ? 'Xem tất cả danh mục'
                    : undefined
                }
                onAction={
                  activeCategoryTab !== 'ALL' || subjectFilter !== 'all'
                    ? () => {
                        setActiveCategoryTab('ALL');
                        setSubjectFilter('all');
                      }
                    : undefined
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// UiverseFloatingFeedbackWidget — Nút Góp Ý Nhanh Toàn Cục (Bottom-Left)
// ============================================================================
export const UiverseFloatingFeedbackWidget: React.FC = () => {
  const { route, setRoute, currentUser, subjects, submitFeedback } = useApp();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>('CURRICULUM_CONTENT');
  const [subjectId, setSubjectId] = useState<string>('math10');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [moodTag, setMoodTag] = useState<FeedbackItem['moodTag']>('HAPPY');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachRoute, setAttachRoute] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Hide widget inside zero-distraction exam mode
  if (route === 'exam') return null;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const res = submitFeedback({
      category,
      subjectId,
      rating,
      moodTag,
      title,
      content,
      attachedContext: attachRoute ? { route } : undefined,
    });

    if (!res.success && res.error) {
      setErrorMsg(res.error);
      return;
    }

    setTitle('');
    setContent('');
    setOpen(false);
  };

  return (
    <>
      <div className="fixed bottom-5 left-5 z-40">
        <button
          type="button"
          onClick={() => {
            playMechanicalClick();
            setOpen(true);
          }}
          className="group flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#FFFDF9]/95 dark:bg-[#18181B]/95 backdrop-blur-md border border-[#DFD7C8] dark:border-[#3F3F46] text-[#1C1917] dark:text-[#F4F4F5] shadow-[0_10px_28px_-6px_rgba(28,25,23,0.16)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.5)] hover:border-[#F97316] dark:hover:border-[#FB923C] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer"
        >
          <span className="text-base group-hover:scale-110 transition-transform">💬</span>
          <div className="text-left">
            <div className="text-xs font-extrabold leading-none">
              Góp ý & Báo lỗi Đề
            </div>
            <div className="font-mono text-[10px] text-[#059669] dark:text-[#34D399] font-bold mt-0.5">
              +50 XP khi được duyệt
            </div>
          </div>
        </button>
      </div>

      <UiverseGlassModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="💬 Góp Ý Nhanh & Báo Lỗi Câu Hỏi Cấp THPT"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleQuickSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] text-xs">
            <span className="text-[#57534E] dark:text-[#A1A1AA]">
              {currentUser
                ? `Đang gửi dưới tên: ${currentUser.fullName} (${currentUser.className})`
                : 'Bạn đang xem ở chế độ Khách (Cần đăng nhập để gửi)'}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setRoute('feedback');
              }}
              className="font-mono font-bold text-[#F97316] dark:text-[#FB923C] hover:underline cursor-pointer"
            >
              Mở Bảng Cộng Đồng Đầy Đủ →
            </button>
          </div>

          <UiverseMoodSelector
            rating={rating}
            moodTag={moodTag}
            onChange={(r, tag) => {
              setRating(r);
              setMoodTag(tag);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              aria-label="Danh mục góp ý nhanh"
              value={category}
              onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
              className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
            >
              <option value="CURRICULUM_CONTENT">📚 Nội dung Câu hỏi / SGK</option>
              <option value="BUG_REPORT">🐞 Báo lỗi Công thức / Python</option>
              <option value="FEATURE_REQUEST">💡 Đề xuất Tính năng</option>
              <option value="FAIRPLAY_ANTICHEAT">🛡️ Phản ánh Công bằng</option>
              <option value="UI_UX_UIVERSE">✨ Giao diện Trắng Ngà</option>
            </select>

            <select
              aria-label="Môn học góp ý nhanh"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full min-w-0 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
            >
              <option value="all">Tất cả 8 môn</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
          </div>

          <UiverseFloatingInput
            label="Tiêu đề ngắn gọn (Tối thiểu 8 ký tự)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nhập chi tiết góp ý hoặc nội dung câu hỏi cần Ban Quản Trị kiểm tra..."
            className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] p-3 text-xs text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#78716C] dark:placeholder:text-[#71717A] outline-none focus:border-[#F97316]"
          />

          <UiverseArmorToggle
            checked={attachRoute}
            onChange={setAttachRoute}
            label={`Tự động đính kèm trang hiện tại (/${route})`}
          />

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#FECDD3] dark:border-[#E11D48]/40 text-xs font-semibold text-[#BE123C] dark:text-[#FB7185]">
              ⚠️ {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <UiverseNeoBrutalButton
              accent="cyan"
              size="sm"
              onClick={() => {
                setOpen(false);
                setRoute('feedback');
              }}
            >
              Xem Tất Cả Góp Ý
            </UiverseNeoBrutalButton>
            <UiverseMagicButton type="submit" variant="emerald" size="sm">
              🚀 Gửi Ngay
            </UiverseMagicButton>
          </div>
        </form>
      </UiverseGlassModal>
    </>
  );
};
