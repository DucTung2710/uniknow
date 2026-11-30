import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BarChart3,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  HelpCircle,
  Lock,
  Pencil,
  Play,
  Printer,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { UiverseEmptyState, UiverseGlassModal } from '../uiverse';
import { RichMathText } from '../uiverse/MathFormula';
import {
  buildAssignmentReportCsv,
  buildAssignmentReportSummary,
} from './waygroundHelpers';
import type {
  ClassroomAssignment,
  ClassroomStudentMember,
  GradingRubricCriterion,
  Question,
  StudentHomeworkSubmission,
} from '../../types';

interface WaygroundAssignmentReportProps {
  classroomId: string;
  classroomName: string;
  assignments: ClassroomAssignment[];
  students: ClassroomStudentMember[];
  questions: Question[];
  onCreateNew: () => void;
  onEditAssignment: (asg: ClassroomAssignment) => void;
  onDeleteAssignment: (classroomId: string, assignmentId: string) => void;
  onPrintA4: () => void;
  onOpenGrader: (
    assignmentId: string,
    submission: StudentHomeworkSubmission,
    rubricCriteria: GradingRubricCriterion[]
  ) => void;
  onDuplicateAssignment?: (classroomId: string, assignmentId: string) => void;
  onTogglePublishAssignment?: (classroomId: string, assignmentId: string, isPublished: boolean) => void;
  onExtendDueDate?: (classroomId: string, assignmentId: string, newDueDate: string) => void;
  onSendReminder?: (classroomId: string, assignmentId: string) => void;
}

type ReportSubTab = 'overview' | 'players' | 'questions' | 'anticheat';

export const WaygroundAssignmentReport: React.FC<WaygroundAssignmentReportProps> = ({
  classroomId,
  classroomName,
  assignments,
  students,
  questions,
  onCreateNew,
  onEditAssignment,
  onDeleteAssignment,
  onPrintA4,
  onOpenGrader,
  onDuplicateAssignment,
  onTogglePublishAssignment,
  onExtendDueDate,
  onSendReminder,
}) => {
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [subTab, setSubTab] = useState<ReportSubTab>('overview');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUBMITTED' | 'UNSUBMITTED'>('ALL');
  const [sortBy, setSortBy] = useState<'SCORE_DESC' | 'NAME_ASC'>('SCORE_DESC');
  const [quizPreviewOpen, setQuizPreviewOpen] = useState(false);
  const [dueDateDraft, setDueDateDraft] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const handleCopyExamCode = (id: string, code: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCodeId(id);
    window.setTimeout(() => {
      setCopiedCodeId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === selectedAssignmentId) || null,
    [assignments, selectedAssignmentId]
  );

  const report = useMemo(() => {
    if (!selectedAssignment) return null;
    return buildAssignmentReportSummary(selectedAssignment, students, questions);
  }, [selectedAssignment, students, questions]);

  const visibleRows = useMemo(() => {
    if (!report) return [];
    const filtered = report.rows.filter((r) => {
      if (statusFilter === 'SUBMITTED') return Boolean(r.submission);
      if (statusFilter === 'UNSUBMITTED') return !r.submission;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'NAME_ASC') return a.fullName.localeCompare(b.fullName, 'vi');
      const scoreA = a.score10 ?? -1;
      const scoreB = b.score10 ?? -1;
      return scoreB - scoreA;
    });
  }, [report, statusFilter, sortBy]);

  const assignmentQuestions = useMemo(() => {
    if (!selectedAssignment) return [];
    return selectedAssignment.questionIds
      .map((id) => questions.find((q) => q.id === id))
      .filter((q): q is Question => Boolean(q));
  }, [selectedAssignment, questions]);

  const handleDownloadCsv = () => {
    if (!selectedAssignment || !report) return;
    const csv = buildAssignmentReportCsv(selectedAssignment, report.rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedAssignment.title.replace(/[^\w\-]+/g, '_')}_baocao.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (assignments.length === 0) {
    return (
      <UiverseEmptyState
        emoji="📝"
        title="Lớp học chưa có bài tập nào"
        description="Tạo bài tập hoặc đề kiểm tra mới theo giao diện Wayground cho lớp học."
        actionLabel="+ Tạo bài tập mới"
        onAction={onCreateNew}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Compact Row List (Ảnh 1) — shown until user clicks an assignment */}
      {!selectedAssignment && (
      <div className="rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#141417]">
          <span className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
            Danh sách bài đã giao ({assignments.length})
          </span>
          {checkedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                checkedIds.forEach((id) => onDeleteAssignment(classroomId, id));
                if (selectedAssignmentId && checkedIds.includes(selectedAssignmentId)) {
                  setSelectedAssignmentId(null);
                }
                setCheckedIds([]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#FECDD3] dark:border-rose-800/60 text-xs font-bold text-[#BE123C] dark:text-[#FB7185] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa {checkedIds.length} mục đã chọn
            </button>
          )}
        </div>

        <div className="divide-y divide-[#E6E0D4] dark:divide-[#27272A]">
          {assignments.map((asg) => {
            const isChecked = checkedIds.includes(asg.id);
            return (
              <div
                key={asg.id}
                className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#FAF7F2] dark:hover:bg-[#202024]"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    aria-label={`Chọn ${asg.title}`}
                    checked={isChecked}
                    onChange={() =>
                      setCheckedIds((prev) =>
                        isChecked ? prev.filter((i) => i !== asg.id) : [...prev, asg.id]
                      )
                    }
                    className="w-4 h-4 rounded border-[#D8D0C5] accent-[#F97316] shrink-0 cursor-pointer"
                  />

                  <button
                    type="button"
                    onClick={() => setSelectedAssignmentId(asg.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="font-display text-sm sm:text-[15px] font-extrabold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                      {asg.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#34D399] font-semibold">
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        Đánh giá
                      </span>
                      <span>·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          asg.isPublished
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#B45309] dark:text-[#FBBF24]'
                        }`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        {asg.isPublished ? 'Đang mở' : 'Đã đóng'}
                      </span>
                      <span>· {asg.questionIds.length} câu</span>
                      <span>· Hạn: {asg.dueDate}</span>
                      <span>
                        · {asg.submissions.length}/{students.length} đã nộp
                      </span>
                      {asg.examCode && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-orange-950/50 border border-[#FDBA74] dark:border-orange-700/60 font-mono text-[11px] font-bold text-[#C2410C] dark:text-[#FDBA74]">
                          Mã thi: {asg.examCode}
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {asg.examCode && (
                    <button
                      type="button"
                      onClick={() => handleCopyExamCode(asg.id, asg.examCode || '')}
                      aria-label={`Sao chép mã thi ${asg.examCode}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border bg-[#FFF7ED] dark:bg-orange-950/40 border-[#FDBA74] dark:border-orange-700/60 text-[#C2410C] dark:text-[#FDBA74] hover:border-[#F97316] cursor-pointer"
                    >
                      {copiedCodeId === asg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCodeId === asg.id ? 'Đã chép' : asg.examCode}
                    </button>
                  )}
                  {onDuplicateAssignment && (
                    <button
                      type="button"
                      aria-label={`Nhân bản ${asg.title}`}
                      onClick={() => onDuplicateAssignment(classroomId, asg.id)}
                      className="p-2 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-[#27272A] cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Sửa đề ${asg.title}`}
                    onClick={() => onEditAssignment(asg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border bg-[#FFF7ED] dark:bg-orange-950/30 border-[#FDBA74] dark:border-orange-700/60 hover:border-[#F97316] text-[#C2410C] dark:text-[#FB923C] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Sửa đề
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAssignmentId(asg.id);
                      setDueDateDraft(asg.dueDate);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold border bg-[#FFFDF9] dark:bg-[#202024] border-[#D8D0C5] dark:border-[#3F3F46] hover:border-[#F97316] text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                  >
                    Báo cáo
                  </button>
                  <button
                    type="button"
                    aria-label={`Xóa bài tập ${asg.title}`}
                    onClick={() => {
                      onDeleteAssignment(classroomId, asg.id);
                      if (selectedAssignmentId === asg.id) {
                        setSelectedAssignmentId(null);
                      }
                    }}
                    className="p-2 rounded-lg text-[#BE123C] dark:text-[#FB7185] hover:bg-[#FFF1F2] dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Selected Assignment Detailed Report Panel (Ảnh 2) — only shown after clicking a row */}
      {selectedAssignment && report && (
        <div className="rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] p-4 sm:p-5 space-y-5">
          {/* Status Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedAssignmentId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại danh sách
              </button>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/60 border border-[#A7F3D0] dark:border-emerald-800/60 text-xs font-bold text-[#047857] dark:text-[#34D399]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Được giao quiz
              </span>
              <strong className="text-sm font-extrabold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                {selectedAssignment.title}
              </strong>
              {selectedAssignment.examCode && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopyExamCode(selectedAssignment.id, selectedAssignment.examCode || '')
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/50 border border-[#FDBA74] dark:border-orange-700/60 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FDBA74] cursor-pointer"
                >
                  {copiedCodeId === selectedAssignment.id ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Mã vào thi: {selectedAssignment.examCode}
                </button>
              )}
              <span className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Cập nhật mới nhất: {selectedAssignment.createdAt} · {classroomName}
              </span>
            </div>
          </div>

          {/* 4 Stat Tiles matching Ảnh 3 */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-center text-[#1C1917] dark:text-[#F4F4F5] shrink-0">
                <BarChart3 className="w-5 h-5 text-[#F97316]" />
              </div>
              <div>
                <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Câu đúng</div>
                <div className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                  {report.accuracyPercent}%
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-[#059669]" />
              </div>
              <div>
                <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Tỷ lệ hoàn thành</div>
                <div className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                  {report.completionPercent}%
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-[#F97316]" />
              </div>
              <div>
                <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Tổng số học sinh</div>
                <div className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                  {report.totalStudents}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#3F3F46] flex items-center justify-center shrink-0">
                <HelpCircle className="w-5 h-5 text-[#D97706]" />
              </div>
              <div>
                <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">Câu hỏi</div>
                <div className="font-display text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                  {report.totalQuestions}
                </div>
              </div>
            </div>
          </div>

          {/* Action Row matching Ảnh 3 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6E0D4] dark:border-[#27272A]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQuizPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Xem Quiz
              </button>
              <button
                type="button"
                onClick={() => onEditAssignment(selectedAssignment)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FDBA74] dark:border-orange-700/60 bg-[#FFF7ED] dark:bg-orange-950/30 hover:border-[#F97316] text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Sửa đề
              </button>
              {onDuplicateAssignment && (
                <button
                  type="button"
                  onClick={() => onDuplicateAssignment(classroomId, selectedAssignment.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Nhân bản
                </button>
              )}
              {onTogglePublishAssignment && (
                <button
                  type="button"
                  onClick={() =>
                    onTogglePublishAssignment(
                      classroomId,
                      selectedAssignment.id,
                      !selectedAssignment.isPublished
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    selectedAssignment.isPublished
                      ? 'border-[#FDE68A] dark:border-amber-700/50 bg-[#FFFBEB] dark:bg-amber-950/30 text-[#B45309] dark:text-[#FBBF24]'
                      : 'border-[#A7F3D0] dark:border-emerald-700/50 bg-[#ECFDF5] dark:bg-emerald-950/30 text-[#047857] dark:text-[#34D399]'
                  }`}
                >
                  {selectedAssignment.isPublished ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      Đóng bài
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      Mở lại bài
                    </>
                  )}
                </button>
              )}
              {onSendReminder && (
                <button
                  type="button"
                  onClick={() => onSendReminder(classroomId, selectedAssignment.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FDBA74] dark:border-orange-700/50 bg-[#FFF7ED] dark:bg-orange-950/30 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Nhắc chưa nộp
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onExtendDueDate && (
                <div className="inline-flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A1A1AA]" />
                  <input
                    type="text"
                    aria-label="Gia hạn hạn nộp bài tập"
                    value={dueDateDraft}
                    onChange={(e) => setDueDateDraft(e.target.value)}
                    placeholder="YYYY-MM-DD HH:mm UTC"
                    className="w-40 rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] px-2.5 py-1.5 text-[11px] font-mono text-[#1C1917] dark:text-[#F4F4F5]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!dueDateDraft.trim()) return;
                      onExtendDueDate(classroomId, selectedAssignment.id, dueDateDraft.trim());
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F97316] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Gia hạn
                  </button>
                </div>
              )}
              <button
                type="button"
                aria-label="Xóa bài tập đang xem"
                onClick={() => onDeleteAssignment(classroomId, selectedAssignment.id)}
                className="p-2 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] text-[#BE123C] dark:text-[#FB7185] hover:bg-[#FFF1F2] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="In đề giấy A4"
                onClick={onPrintA4}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                In đề
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#202024] hover:border-[#F97316] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải báo cáo CSV
              </button>
            </div>
          </div>

          {/* Sub-tabs matching Ảnh 3 */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'overview', label: 'Tổng quan' },
                { id: 'players', label: `Người chơi (${report.totalStudents})` },
                { id: 'questions', label: `Câu hỏi (${report.totalQuestions})` },
                {
                  id: 'anticheat',
                  label: `Chống gian lận${report.cheatWarningCount > 0 ? ` (${report.cheatWarningCount})` : ''}`,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  subTab === t.id
                    ? 'bg-[#FFFDF9] dark:bg-[#27272A] border-[#1C1917] dark:border-[#F4F4F5] text-[#1C1917] dark:text-[#F4F4F5] shadow-xs'
                    : 'bg-transparent border-transparent text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#FAF7F2] dark:hover:bg-[#202024]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Filter & Sort Strip matching Ảnh 3 */}
          {(subTab === 'overview' || subTab === 'players') && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#57534E] dark:text-[#A1A1AA] font-semibold">Hiển thị</span>
                <select
                  aria-label="Lọc trạng thái học sinh trong báo cáo"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] px-2.5 py-1.5 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="ALL">Tất cả</option>
                  <option value="SUBMITTED">Đã nộp</option>
                  <option value="UNSUBMITTED">Chưa nộp</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[#57534E] dark:text-[#A1A1AA] font-semibold">
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  Sắp xếp theo:
                </span>
                <select
                  aria-label="Sắp xếp báo cáo bài tập"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="rounded-lg border border-[#D8D0C5] dark:border-[#3F3F46] bg-[#FAF7F2] dark:bg-[#202024] px-2.5 py-1.5 text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]"
                >
                  <option value="SCORE_DESC">Câu đúng (Điểm cao nhất)</option>
                  <option value="NAME_ASC">Tên học sinh (A–Z)</option>
                </select>
              </div>
            </div>
          )}

          {/* TAB: TỔNG QUAN (Participant x Q1..Qn Matrix matching Ảnh 3) */}
          {subTab === 'overview' && (
            <div className="overflow-x-auto rounded-xl border border-[#E6E0D4] dark:border-[#27272A]">
              <table className="w-full text-xs text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-[#FAF7F2] dark:bg-[#202024] border-b border-[#E6E0D4] dark:border-[#27272A]">
                    <th className="py-2.5 px-3 font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      Người tham gia
                    </th>
                    <th className="py-2.5 px-3 font-bold text-[#1C1917] dark:text-[#F4F4F5] text-center">
                      Điểm
                      <div className="text-[10px] font-normal text-[#57534E] dark:text-[#A1A1AA]">
                        Thang 10
                      </div>
                    </th>
                    {selectedAssignment.questionIds.map((qId, idx) => {
                      const pct = report.questionPassRates[idx] ?? 0;
                      const badgeCls =
                        pct >= 70
                          ? 'bg-[#059669] text-white'
                          : pct >= 40
                          ? 'bg-[#D97706] text-white'
                          : 'bg-[#DC2626] text-white';
                      return (
                        <th key={qId} className="py-2 px-2 text-center font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                          <div>Q{idx + 1}</div>
                          <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono ${badgeCls}`}>
                            {pct}%
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D4] dark:divide-[#27272A]">
                  {visibleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={2 + selectedAssignment.questionIds.length}
                        className="py-6 text-center text-[#57534E] dark:text-[#A1A1AA]"
                      >
                        Chưa có học sinh nào khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row) => (
                      <tr key={row.studentId} className="bg-[#FFFDF9] dark:bg-[#18181B]">
                        <td className="py-2.5 px-3 font-bold text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                          {row.fullName}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5] whitespace-nowrap">
                          {row.score10 !== null ? `${row.score10} (${row.scorePercent}%)` : '0'}
                        </td>
                        {row.cells.map((cell, cIdx) => {
                          if (cell === 'correct') {
                            return (
                              <td
                                key={cIdx}
                                className="py-2.5 px-2 text-center bg-[#D1FAE5]/70 dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399]"
                              >
                                <Check className="w-3.5 h-3.5 mx-auto stroke-[2.5]" />
                              </td>
                            );
                          }
                          if (cell === 'wrong') {
                            return (
                              <td
                                key={cIdx}
                                className="py-2.5 px-2 text-center bg-[#FFE4E6]/70 dark:bg-rose-950/50 text-[#BE123C] dark:text-[#FB7185] font-bold"
                              >
                                ✕
                              </td>
                            );
                          }
                          if (cell === 'pending') {
                            return (
                              <td
                                key={cIdx}
                                className="py-2.5 px-2 text-center bg-[#FEF3C7]/70 dark:bg-amber-950/40 text-[#B45309] dark:text-[#FBBF24] font-bold"
                              >
                                •
                              </td>
                            );
                          }
                          return (
                            <td
                              key={cIdx}
                              className="py-2.5 px-2 text-center bg-[#F4F4F5] dark:bg-[#27272A]/80 text-[#71717A] dark:text-[#A1A1AA]"
                            >
                              —
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB: NGƯỜI CHƠI */}
          {subTab === 'players' && (
            <div className="space-y-2">
              {visibleRows.map((row) => (
                <div
                  key={row.studentId}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs"
                >
                  <div>
                    <div className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">{row.fullName}</div>
                    <div className="text-[#57534E] dark:text-[#A1A1AA]">{row.email}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      {row.score10 !== null ? `${row.score10}/10` : 'Chưa nộp'}
                    </span>
                    {row.submission && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenGrader(
                            selectedAssignment.id,
                            row.submission!,
                            selectedAssignment.rubricCriteria
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#F97316] text-white font-bold cursor-pointer"
                      >
                        Chấm bài
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB: CÂU HỎI */}
          {subTab === 'questions' && (
            <div className="space-y-2.5">
              {assignmentQuestions.length === 0 ? (
                <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  Bài tập này chưa gắn câu hỏi ngân hàng nào (chủ yếu dùng tệp đính kèm).
                </p>
              ) : (
                assignmentQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono font-bold">
                      <span className="text-[#F97316] dark:text-[#FB923C]">
                        Q{idx + 1} · {q.questionType}
                      </span>
                      <span className="text-[#059669] dark:text-[#34D399]">
                        Tỷ lệ đúng: {report.questionPassRates[idx] ?? 0}%
                      </span>
                    </div>
                    <div className="font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                      <RichMathText text={q.contentTemplate} />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: CHỐNG GIAN LẬN */}
          {subTab === 'anticheat' && (
            <div className="space-y-2">
              {selectedAssignment.submissions.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] text-xs text-[#57534E] dark:text-[#A1A1AA] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#059669]" />
                  Chưa ghi nhận bài nộp hoặc cảnh báo chuyển tab nào cho bài tập này.
                </div>
              ) : (
                selectedAssignment.submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs"
                  >
                    <span className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                      {sub.studentFullName}
                    </span>
                    <span className="font-mono text-[#57534E] dark:text-[#A1A1AA]">
                      Chuyển tab: {sub.tabSwitchCount} · Thời gian: {Math.round(sub.timeSpentSeconds / 60)} phút ·{' '}
                      <strong className={sub.integrityStatus === 'CLEAN' ? 'text-[#059669]' : 'text-[#BE123C]'}>
                        {sub.integrityStatus}
                      </strong>
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Quick Quiz Preview Modal */}
      <UiverseGlassModal
        isOpen={quizPreviewOpen && Boolean(selectedAssignment)}
        onClose={() => setQuizPreviewOpen(false)}
        title={`👀 Xem Quiz: ${selectedAssignment?.title || ''}`}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3 max-h-[60vh] overflow-y-auto">
          {assignmentQuestions.length === 0 ? (
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Bài tập chưa có câu hỏi trắc nghiệm/tự luận trong ngân hàng.
            </p>
          ) : (
            assignmentQuestions.map((q, i) => (
              <div
                key={q.id}
                className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] text-xs space-y-1.5"
              >
                <div className="font-mono font-bold text-[#F97316]">Câu {i + 1}</div>
                <div className="font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                  <RichMathText text={q.contentTemplate} />
                </div>
              </div>
            ))
          )}
        </div>
      </UiverseGlassModal>
    </div>
  );
};
