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
  const [visibleCount, setVisibleCount] = useState<number>(20);

  // Dynamic CSAT & Fair-Play Metrics
  const stats = useMemo(() => {
    const totalCount = feedbackItems.length;
    const avgRating =
      totalCount > 0
        ? (
            feedbackItems.reduce((sum, item) => sum + item.rating, 0) / totalCount
          ).toFixed(1)
        : '—';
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
    const avgTrustScore =
      totalCount > 0
        ? Math.round(
            feedbackItems.reduce((sum, item) => sum + (item.authorTrustScore ?? 100), 0) /
              totalCount
          )
        : null;
    return {
      avgRating,
      avgTrustScore,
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
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Top Hero Banner */}
      <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)" className="!p-4 sm:!p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 max-w-2xl">
            <div className="hidden sm:block shrink-0">
              <KienMascot expression="wave" size={52} interactive />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tracking-tight">
                Góp ý để học tốt hơn
              </h1>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Báo lỗi câu hỏi, KaTeX, Python hoặc đề xuất tính năng · Nhận{' '}
                <strong className="text-[#059669] dark:text-[#34D399]">+50 XP & +2% Trust Score</strong> khi được triển khai.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!currentUser ? (
              <UiverseMagicButton size="sm" onClick={() => setRoute('auth')}>
                🔐 Đăng nhập để gửi góp ý
              </UiverseMagicButton>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] text-xs flex items-center gap-2">
                <span className="font-mono text-[#059669] dark:text-[#34D399] font-bold">✓</span>
                <span className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                  {currentUser.fullName} ({currentUser.className})
                </span>
              </div>
            )}
          </div>
        </div>
      </UiverseSpotlightBentoCard>

      {/* 1. Compact 4 Bento Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <UiverseSpotlightBentoCard spotlightColor="rgba(217, 119, 6, 0.14)" className="!p-3.5">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            Hài lòng (CSAT)
          </div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#B45309] dark:text-[#FBBF24] mt-1 tabular-nums">
            {stats.avgRating} / 5.0 ★
          </div>
        </UiverseSpotlightBentoCard>

        <UiverseSpotlightBentoCard spotlightColor="rgba(5, 150, 105, 0.14)" className="!p-3.5">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            Tin cậy học thuật
          </div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#059669] dark:text-[#34D399] mt-1 tabular-nums">
            {stats.avgTrustScore !== null
              ? `${stats.avgTrustScore}%`
              : currentUser
              ? `${currentUser.trustScore}%`
              : 'Chưa có dữ liệu'}
          </div>
        </UiverseSpotlightBentoCard>

        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)" className="!p-3.5">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            Đã triển khai
          </div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#F97316] dark:text-[#FB923C] mt-1 tabular-nums">
            {stats.implementedCount} đề xuất
          </div>
        </UiverseSpotlightBentoCard>

        <UiverseSpotlightBentoCard spotlightColor="rgba(79, 70, 229, 0.14)" className="!p-3.5">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            Tổng thưởng XP
          </div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#4F46E5] dark:text-[#818CF8] mt-1 tabular-nums">
            +{stats.rewardedXpTotal} XP
          </div>
        </UiverseSpotlightBentoCard>
      </div>

      {/* Main 12-Column Split: Left 5 Cols Submit Panel + Right 7 Cols Community Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 5 Columns: Compact Feedback Submission Form */}
        <UiverseSpotlightBentoCard className="lg:col-span-5 space-y-4 !p-4 sm:!p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
              Gửi góp ý mới
            </h2>
            <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
              Tối đa 3/ngày · +50 XP
            </span>
          </div>

          <form onSubmit={handleSubmitForm} className="space-y-3.5">
            {/* Step 1: 3D Mood & Star Rating Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block">
                Mức độ hài lòng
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
                <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1">
                  Danh mục
                </label>
                <select
                  aria-label="Chọn danh mục góp ý"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as FeedbackCategory)}
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                >
                  <option value="CURRICULUM_CONTENT">
                    📚 Nội dung SGK & Câu hỏi
                  </option>
                  <option value="FAIRPLAY_ANTICHEAT">
                    🛡️ Liêm chính &amp; Thẩm định
                  </option>
                  <option value="UI_UX_UIVERSE">
                    ✨ Giao diện Trắng Ngà & 3D
                  </option>
                  <option value="FEATURE_REQUEST">
                    💡 Đề xuất Tính năng
                  </option>
                  <option value="BUG_REPORT">
                    🐞 Báo lỗi (KaTeX / Python)
                  </option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1">
                  Môn học
                </label>
                <select
                  aria-label="Chọn môn học liên quan"
                  value={formSubjectId}
                  onChange={(e) => setFormSubjectId(e.target.value)}
                  className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-3 py-2 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                >
                  <option value="all">Toàn hệ thống ({subjects.length} môn)</option>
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
              label="Tiêu đề tóm tắt"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
            />

            <div>
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] block mb-1">
                Nội dung chi tiết (tối thiểu 15 ký tự)
              </label>
              <textarea
                rows={3}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                placeholder="Mô tả rõ vấn đề, câu hỏi hoặc ý tưởng nâng cấp..."
                className="w-full rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] p-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#78716C] dark:placeholder:text-[#71717A] outline-none focus:border-[#F97316] focus:bg-[#FFFDF9] dark:focus:bg-[#18181B] transition-colors"
              />
            </div>

            {/* Step 4: Context Attachment Toggle */}
            <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2.5">
              <UiverseArmorToggle
                checked={attachContext}
                onChange={setAttachContext}
                label="Đính kèm ngữ cảnh & mã đề Seed"
              />
              {attachContext && (
                <UiverseFloatingInput
                  label="Mã đề Seed / ID câu hỏi (tùy chọn)"
                  value={seedCodeInput}
                  onChange={(e) => setSeedCodeInput(e.target.value)}
                />
              )}
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#FECDD3] dark:border-[#E11D48]/40 text-xs font-semibold text-[#BE123C] dark:text-[#FB7185]">
                ⚠️ {formError}
              </div>
            )}

            <UiverseMagicButton type="submit" variant="emerald" className="w-full">
              🚀 Gửi góp ý
            </UiverseMagicButton>
          </form>
        </UiverseSpotlightBentoCard>

        {/* Right 7 Columns: Filterable & Sortable Community Feedback Feed */}
        <div className="lg:col-span-7 space-y-4">
          {/* Filter & Sort Controls Bar */}
          <UiverseSpotlightBentoCard className="space-y-3 !p-4 sm:!p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="font-display text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                Góp ý cộng đồng ({displayedFeedbacks.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Lọc góp ý theo môn học"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="all">Tất cả môn</option>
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
                  className="rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#D8D0C5] dark:border-[#3F3F46] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="MOST_UPVOTED">🔥 Bình chọn nhiều</option>
                  <option value="NEWEST">🕒 Mới nhất</option>
                  <option value="ADMIN_REPLIED">👑 Admin đã trả lời</option>
                </select>
              </div>
            </div>

            <UiverseSegmentedTabs
              tabs={[
                { id: 'ALL', label: 'Tất cả', count: feedbackItems.length },
                { id: 'CURRICULUM_CONTENT', label: 'Môn học' },
                { id: 'FAIRPLAY_ANTICHEAT', label: 'Liêm chính' },
                { id: 'FEATURE_REQUEST', label: 'Tính năng' },
                {
                  id: 'IMPLEMENTED',
                  label: '✓ Đã triển khai',
                  count: stats.implementedCount,
                },
              ]}
              activeId={activeCategoryTab}
              onChange={(id) => setActiveCategoryTab(id)}
            />
          </UiverseSpotlightBentoCard>

          {/* Cards List */}
          <div className="space-y-3">
            {displayedFeedbacks.slice(0, visibleCount).map((fb) => {
              const subj = subjects.find((s) => s.id === fb.subjectId);
              return (
                <UiverseFeedbackCard
                  key={fb.id}
                  id={fb.id}
                  authorName={fb.authorName}
                  authorEmail={fb.authorEmail}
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

            {displayedFeedbacks.length > visibleCount && (
              <div className="flex justify-center pt-2">
                <UiverseNeoBrutalButton
                  accent="indigo"
                  size="sm"
                  onClick={() => setVisibleCount((prev) => prev + 20)}
                >
                  Xem thêm đánh giá ({displayedFeedbacks.length - visibleCount} còn lại)
                </UiverseNeoBrutalButton>
              </div>
            )}

            {displayedFeedbacks.length === 0 && (
              <UiverseEmptyState
                emoji="💬"
                title="Chưa có góp ý nào trong mục này"
                description="Hãy gửi góp ý đầu tiên ở biểu mẫu bên cạnh."
                actionLabel={
                  activeCategoryTab !== 'ALL' || subjectFilter !== 'all'
                    ? 'Xem tất cả'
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
              +50 XP khi triển khai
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
              <option value="all">Tất cả {subjects.length} môn</option>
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
