import React, { useState, useEffect, useMemo, useRef } from 'react';
import { playMechanicalClick } from '../../utils/soundEffects';
import { MathFormula, RichMathText } from './MathFormula';
import {
  generateSocraticTutorResponse,
  generateIsomorphicQuestion,
  gradeQuestionInstance,
} from '../../utils/fairnessEngine';
import { findNoctoriumTemplateById } from '../../utils/noctoriumBankEngine';
import {
  askGeminiSocraticMentorDetailed,
  type SocraticMentorReply,
} from '../../services/geminiService';
import type { Question, GeneratedQuestionInstance } from '../../types';

export interface SocraticChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  question: Question | GeneratedQuestionInstance | null;
  studentAnswer?: unknown;
  isLockedDuringRankedExam?: boolean;
  questionBank?: Question[];
}

function formatStudentAnswerForDisplay(ans: unknown): string {
  if (ans === undefined || ans === null || ans === '') return '';
  if (typeof ans === 'object' && !Array.isArray(ans)) {
    const entries = Object.entries(ans as Record<string, unknown>);
    if (entries.length === 0) return '';
    return entries
      .map(([k, v]) => `${k.toUpperCase()}: ${v === true ? 'Đúng' : v === false ? 'Sai' : String(v)}`)
      .join(' · ');
  }
  if (Array.isArray(ans)) {
    return ans.map((v) => String(v)).join(', ');
  }
  return String(ans);
}

function buildQuestionTemplateFromInstance(inst: GeneratedQuestionInstance): Question {
  return {
    id: inst.questionId,
    subjectId: inst.subjectId,
    chapterNumber: inst.chapterNumber,
    topicName: inst.topicName,
    maDang: inst.maDang,
    baiHoc: inst.baiHoc,
    sourceExamName: inst.sourceExamName,
    examSection: inst.examSection,
    questionType: inst.questionType,
    difficultyTier: inst.difficultyTier,
    estimatedSeconds: inst.estimatedSeconds,
    textbookSet: 'ALL',
    isParameterized: false,
    contentTemplate: inst.renderedContent,
    formulaLatex: inst.formulaLatex,
    staticOptions: inst.shuffledOptions?.map((opt) => ({
      id: opt.optionId,
      text: opt.text,
      latex: opt.latex,
      isCorrect: Boolean(opt.isCorrect) || opt.label === inst.correctOptionLabel,
    })),
    statementsPayload: inst.statements,
    correctShortAnswer: inst.expectedNumericAnswer,
    shortAnswerTolerance: inst.numericTolerance,
    starterCode: inst.starterCode,
    functionName: inst.functionName,
    testCases: inst.testCases,
    explanationText: inst.explanationText,
    explanationLatex: inst.explanationLatex,
    isVerified: true,
  };
}

export const UiverseSocraticChatDrawer: React.FC<SocraticChatDrawerProps> = ({
  isOpen,
  onClose,
  question,
  studentAnswer = '',
  isLockedDuringRankedExam = false,
  questionBank,
}) => {
  const [unlockedStep, setUnlockedStep] = useState<1 | 2 | 3>(1);
  const [aiStepReplies, setAiStepReplies] = useState<Partial<Record<1 | 2 | 3, SocraticMentorReply>>>(
    {}
  );
  const [isLoadingAiStep, setIsLoadingAiStep] = useState<1 | 2 | 3 | null>(null);
  const [aiErrorNote, setAiErrorNote] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [practiceVariant, setPracticeVariant] = useState<GeneratedQuestionInstance | null>(null);
  const [variantSeedCounter, setVariantSeedCounter] = useState(1);
  const [variantInput, setVariantInput] = useState('');
  const [variantChecked, setVariantChecked] = useState(false);
  const requestedStepsRef = useRef<Set<string>>(new Set());

  const qKey = question
    ? 'instanceId' in question
      ? question.instanceId
      : question.id
    : '';

  const formattedStudentAnswer = useMemo(
    () => formatStudentAnswerForDisplay(studentAnswer),
    [studentAnswer]
  );

  useEffect(() => {
    setUnlockedStep(1);
    setAiStepReplies({});
    setIsLoadingAiStep(null);
    setAiErrorNote(null);
    setPracticeVariant(null);
    setVariantInput('');
    setVariantChecked(false);
    requestedStepsRef.current.clear();
  }, [qKey, isOpen]);

  const instanceObj: GeneratedQuestionInstance | null = useMemo(() => {
    if (!question) return null;
    return 'instanceId' in question
      ? question
      : generateIsomorphicQuestion(question, 'socratic_preview_seed');
  }, [question]);

  useEffect(() => {
    if (!isOpen || !instanceObj || isLockedDuringRankedExam) return;
    const stepKey = `${qKey}:${unlockedStep}`;
    if (requestedStepsRef.current.has(stepKey)) return;
    requestedStepsRef.current.add(stepKey);

    let cancelled = false;
    setIsLoadingAiStep(unlockedStep);
    setAiErrorNote(null);

    askGeminiSocraticMentorDetailed({
      questionContent: instanceObj.renderedContent,
      subjectName: instanceObj.topicName,
      studentAnswer: formattedStudentAnswer,
      stepNumber: unlockedStep,
    })
      .then((reply) => {
        if (cancelled) return;
        setAiStepReplies((prev) => ({ ...prev, [unlockedStep]: reply }));
        if (reply.error) {
          setAiErrorNote('Không thể kết nối Gemini AI — đang dùng gợi ý Socratic cục bộ.');
        }
      })
      .catch(() => {
        if (cancelled) return;
        requestedStepsRef.current.delete(stepKey);
        setAiErrorNote('Kết nối Gemini AI gián đoạn — đang hiển thị gợi ý Socratic cục bộ.');
        setAiStepReplies((prev) => ({
          ...prev,
          [unlockedStep]: { text: '', mode: 'fallback', error: 'fetch_failed' },
        }));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAiStep(null);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    unlockedStep,
    qKey,
    isLockedDuringRankedExam,
    instanceObj,
    formattedStudentAnswer,
    retryTick,
  ]);

  if (!isOpen || !question || !instanceObj) return null;

  const step1Msg = generateSocraticTutorResponse({
    instance: instanceObj,
    studentAnswer: formattedStudentAnswer,
    hintStep: 1,
    isLockedDuringRankedExam,
  });
  const step2Msg = generateSocraticTutorResponse({
    instance: instanceObj,
    studentAnswer: formattedStudentAnswer,
    hintStep: 2,
    isLockedDuringRankedExam,
  });
  const step3Msg = generateSocraticTutorResponse({
    instance: instanceObj,
    studentAnswer: formattedStudentAnswer,
    hintStep: 3,
    isLockedDuringRankedExam,
  });

  const activeReply = aiStepReplies[unlockedStep];
  const isLiveMode = activeReply?.mode === 'live';

  const getStepDisplayText = (step: 1 | 2 | 3, fallbackContent: string) => {
    const reply = aiStepReplies[step];
    if (reply?.mode === 'live' && reply.text) {
      return reply.text;
    }
    return fallbackContent || reply?.text || '';
  };

  const handleSpawnSimilarProblem = () => {
    playMechanicalClick();
    const nextCounter = variantSeedCounter + 1;
    setVariantSeedCounter(nextCounter);
    const seed = `mentor_clone_${Date.now()}_${nextCounter}`;
    let inst: GeneratedQuestionInstance;
    if ('instanceId' in question) {
      const matchedBase =
        questionBank?.find((q) => q.id === question.questionId) ||
        findNoctoriumTemplateById(question.questionId);
      const baseTemplate = matchedBase || buildQuestionTemplateFromInstance(question);
      inst = generateIsomorphicQuestion(baseTemplate, seed);
    } else {
      inst = generateIsomorphicQuestion(question, seed);
    }
    setPracticeVariant(inst);
    setVariantInput('');
    setVariantChecked(false);
  };

  const variantGrade =
    practiceVariant && variantChecked
      ? gradeQuestionInstance(practiceVariant, variantInput)
      : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/35 dark:bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-xl bg-[#FFFDF9] dark:bg-[#18181B] border-l border-[#E6E0D4] dark:border-[#27272A] h-full flex flex-col justify-between overflow-y-auto p-6 shadow-2xl text-[#1C1917] dark:text-[#F4F4F5]">
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E6E0D4] dark:border-[#27272A]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] animate-pulse" />
                <span className="font-mono text-xs uppercase tracking-wider font-semibold text-[#F97316] dark:text-[#FB923C]">
                  DEEP-MENTOR SOCRATIC ENGINE v2.0
                </span>
                {isLockedDuringRankedExam ? (
                  <span className="px-2 py-0.5 rounded-md bg-[#FFF1F2] dark:bg-[#E11D48]/20 border border-[#FECDD3] dark:border-[#E11D48]/40 font-mono text-[10px] font-bold text-[#BE123C] dark:text-[#FDA4AF]">
                    🔒 Fair-Play Lock
                  </span>
                ) : isLoadingAiStep !== null ? (
                  <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300">
                    ⏳ Đang kết nối Gemini AI...
                  </span>
                ) : isLiveMode ? (
                  <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800 font-mono text-[10px] font-bold text-[#047857] dark:text-[#34D399]">
                    ⚡ Gemini AI (Live{typeof activeReply?.latencyMs === 'number' ? ` · ${activeReply.latencyMs}ms` : ''})
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300">
                    🧭 Gợi ý Socratic cục bộ (chưa kết nối Gemini AI)
                  </span>
                )}
              </div>
              <h3 className="text-lg font-bold text-[#1C1917] dark:text-[#F4F4F5] mt-1">
                Gia Sư Gợi Mở 3 Bước — {question.topicName}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-mono text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              Đóng ✕
            </button>
          </div>

          {/* Fair-Play Guard Banner */}
          {isLockedDuringRankedExam ? (
            <div className="p-4 rounded-2xl bg-[#FFF1F2] dark:bg-[#E11D48]/15 border border-[#E11D48]/40 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#BE123C] dark:text-[#FDA4AF]">
                <span>🔒</span>
                <span>CHẾ ĐỘ KHÓA GIA SƯ AI TRONG PHÒNG THI XẾP HẠNG (FAIR-PLAY LOCK)</span>
              </div>
              <p className="text-xs text-[#9F1239] dark:text-[#FECDD3] leading-relaxed">
                {step1Msg.content}
              </p>
            </div>
          ) : (
            <>
              {(aiErrorNote || (!isLoadingAiStep && !isLiveMode)) && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs font-medium text-amber-800 dark:text-amber-200">
                  <span>{aiErrorNote || 'Đang hiển thị gợi ý Socratic cục bộ.'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      requestedStepsRef.current.delete(`${qKey}:${unlockedStep}`);
                      setRetryTick((t) => t + 1);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181B] border border-amber-300 dark:border-amber-700 text-[11px] font-bold cursor-pointer hover:bg-amber-100"
                  >
                    🔄 Thử kết nối lại Gemini AI
                  </button>
                </div>
              )}

              {/* Current Question Context */}
              <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2">
                <div className="text-xs font-mono text-[#57534E] dark:text-[#A1A1AA]">
                  ĐỀ BÀI ĐANG PHÂN TÍCH:
                </div>
                <p className="text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                  <RichMathText text={instanceObj.renderedContent} />
                </p>
                {formattedStudentAnswer !== '' && (
                  <div className="text-xs font-mono text-[#B45309] dark:text-[#FBBF24]">
                    Phương án bạn đã chọn/nhập:{' '}
                    <span className="font-bold">{formattedStudentAnswer}</span>
                  </div>
                )}
              </div>

              {/* 3-Step Progressive Socratic Cards */}
              <div className="space-y-3">
                {/* Step 1 */}
                <div className="p-4 rounded-xl bg-[#EEF2FF] dark:bg-[#4F46E5]/15 border border-[#4F46E5]/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[#3730A3] dark:text-[#C7D2FE]">
                      BƯỚC 1/3 · CÂU HỎI GỢI MỞ KHÁI NIỆM (SOCRATIC INQUIRY)
                    </span>
                    <span className="text-[11px] font-mono text-[#4F46E5] dark:text-[#A5B4FC]">
                      {isLoadingAiStep === 1 ? 'Đang suy luận...' : 'Đã mở'}
                    </span>
                  </div>
                  <p className="text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                    <RichMathText text={getStepDisplayText(1, step1Msg.content)} />
                  </p>
                </div>

                {/* Step 2 */}
                {unlockedStep >= 2 ? (
                  <div className="p-4 rounded-xl bg-[#FFF7ED] dark:bg-[#F97316]/15 border border-[#F97316]/35 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-[#C2410C] dark:text-[#FDBA74]">
                        BƯỚC 2/3 · ĐỊNH HƯỚNG CÔNG THỨC &amp; PHÁT HIỆN BẪY TƯ DUY
                      </span>
                      <span className="text-[11px] font-mono text-[#F97316] dark:text-[#FB923C]">
                        {isLoadingAiStep === 2 ? 'Đang suy luận...' : 'Đã mở'}
                      </span>
                    </div>
                    <p className="text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                      <RichMathText text={getStepDisplayText(2, step2Msg.content)} />
                    </p>
                    {step2Msg.formulaLatex && (
                      <div className="p-2.5 rounded-lg bg-[#FFFDF9] dark:bg-[#1E293B] border border-[#E6E0D4] dark:border-[#3F3F46]">
                        <MathFormula latex={step2Msg.formulaLatex} />
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playMechanicalClick();
                      setUnlockedStep(2);
                    }}
                    className="w-full p-3.5 rounded-xl border border-dashed border-[#F97316]/60 text-xs font-mono font-semibold text-[#F97316] dark:text-[#FB923C] hover:bg-[#FFF7ED] dark:hover:bg-[#F97316]/15 transition-colors cursor-pointer"
                  >
                    💡 Mở Bước 2: Định hướng Công thức &amp; Phân tích lỗi sai thường gặp
                  </button>
                )}

                {/* Step 3 */}
                {unlockedStep >= 3 ? (
                  <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-[#059669]/15 border border-[#059669]/35 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-[#047857] dark:text-[#6EE7B7]">
                        BƯỚC 3/3 · KIỂM CHỨNG ĐÁP SỐ &amp; LỜI GIẢI CHI TIẾT
                      </span>
                      <span className="text-[11px] font-mono text-[#059669] dark:text-[#34D399]">
                        {isLoadingAiStep === 3 ? 'Đang suy luận...' : 'Hoàn tất'}
                      </span>
                    </div>
                    <p className="text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                      <RichMathText text={getStepDisplayText(3, step3Msg.content)} />
                    </p>
                    {step3Msg.formulaLatex && (
                      <div className="p-2.5 rounded-lg bg-[#FFFDF9] dark:bg-[#1E293B] border border-[#E6E0D4] dark:border-[#3F3F46]">
                        <MathFormula latex={step3Msg.formulaLatex} />
                      </div>
                    )}
                  </div>
                ) : (
                  unlockedStep >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        playMechanicalClick();
                        setUnlockedStep(3);
                      }}
                      className="w-full p-3.5 rounded-xl border border-dashed border-[#059669]/60 text-xs font-mono font-semibold text-[#059669] dark:text-[#34D399] hover:bg-[#ECFDF5] dark:hover:bg-[#059669]/15 transition-colors cursor-pointer"
                    >
                      🔓 Mở Bước 3: Kiểm chứng đáp số cuối cùng
                    </button>
                  )
                )}
              </div>

              {/* Isomorphic Twin Generator inside Drawer */}
              <div className="pt-3 border-t border-[#E6E0D4] dark:border-[#27272A] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#57534E] dark:text-[#A1A1AA]">
                    LUYỆN THÊM BIẾN THỂ ĐẲNG CẤU CÙNG DẠNG:
                  </span>
                  <button
                    type="button"
                    onClick={handleSpawnSimilarProblem}
                    className="px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm"
                  >
                    🎲 Cho em 1 bài tương tự đổi số khác!
                  </button>
                </div>

                {practiceVariant && (
                  <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#4F46E5]/35 space-y-3">
                    <div className="text-xs font-mono font-semibold text-[#4F46E5] dark:text-[#A5B4FC]">
                      Biến thể đẳng cấu #{variantSeedCounter} (Mã biến thể: {practiceVariant.instanceId}):
                    </div>
                    {practiceVariant.renderedContent === instanceObj.renderedContent && (
                      <div className="text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                        Câu gốc là câu hỏi tĩnh (chưa tham số hóa) — đã xáo trộn lại thứ tự phương án để em tự luyện lại.
                      </div>
                    )}
                    <p className="text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                      <RichMathText text={practiceVariant.renderedContent} />
                    </p>
                    {practiceVariant.questionType === 'MULTIPLE_CHOICE' &&
                      practiceVariant.shuffledOptions && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {practiceVariant.shuffledOptions.map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                setVariantInput(opt.label);
                                setVariantChecked(false);
                              }}
                              className={`p-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                                variantInput === opt.label
                                  ? 'border-[#F97316] bg-[#FFF7ED] dark:bg-[#F97316]/20 font-bold'
                                  : 'border-[#E6E0D4] dark:border-[#3F3F46] bg-[#FFFDF9] dark:bg-[#18181B]'
                              }`}
                            >
                              <span className="font-mono font-bold mr-1.5">{opt.label}.</span>
                              <RichMathText text={opt.text} />
                            </button>
                          ))}
                        </div>
                      )}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={variantInput}
                        onChange={(e) => {
                          setVariantInput(e.target.value);
                          setVariantChecked(false);
                        }}
                        placeholder={
                          practiceVariant.questionType === 'MULTIPLE_CHOICE'
                            ? 'Chọn A/B/C/D hoặc nhập đáp án...'
                            : 'Nhập đáp số của bạn...'
                        }
                        className="flex-1 px-3 py-2 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-mono text-[#1C1917] dark:text-[#F4F4F5] outline-none focus:border-[#F97316]"
                      />
                      <button
                        type="button"
                        onClick={() => setVariantChecked(true)}
                        className="px-3.5 py-2 rounded-lg bg-[#F97316] text-white font-mono text-xs font-bold cursor-pointer"
                      >
                        Xem giải
                      </button>
                    </div>
                    {variantChecked && (
                      <div className="space-y-1.5 text-xs">
                        {variantGrade && (
                          <div
                            className={`font-mono font-bold ${
                              variantGrade.isFullyCorrect
                                ? 'text-[#047857] dark:text-[#34D399]'
                                : 'text-[#BE123C] dark:text-[#FB7185]'
                            }`}
                          >
                            {variantGrade.isFullyCorrect
                              ? `✓ Chính xác! (${variantGrade.detail})`
                              : `✗ Chưa đúng (${variantGrade.detail})`}
                          </div>
                        )}
                        <div className="font-mono text-[#047857] dark:text-[#34D399]">
                          Lời giải chuẩn của biến thể này:{' '}
                          <span className="font-bold">
                            {practiceVariant.expectedNumericAnswer ??
                              practiceVariant.correctOptionLabel ??
                              ''}{' '}
                            <RichMathText text={practiceVariant.explanationText} />
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="pt-4 border-t border-[#E6E0D4] dark:border-[#27272A] text-[11px] font-mono text-[#686259] dark:text-[#A1A1AA] flex items-center justify-between">
          <span>Zero-Spoiler Socratic Pedagogy</span>
          <span>GDPT 2018 Chuẩn Hóa</span>
        </div>
      </div>
    </div>
  );
};
