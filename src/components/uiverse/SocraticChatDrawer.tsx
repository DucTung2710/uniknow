import React, { useState, useEffect } from 'react';
import { playMechanicalClick } from '../../utils/soundEffects';
import { MathFormula, RichMathText } from './MathFormula';
import {
  generateSocraticTutorResponse,
  generateIsomorphicQuestion,
} from '../../utils/fairnessEngine';
import { askGeminiSocraticMentor } from '../../services/geminiService';
import type { Question, GeneratedQuestionInstance } from '../../types';

export interface SocraticChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  question: Question | GeneratedQuestionInstance | null;
  studentAnswer?: string;
  isLockedDuringRankedExam?: boolean;
}

export const UiverseSocraticChatDrawer: React.FC<SocraticChatDrawerProps> = ({
  isOpen,
  onClose,
  question,
  studentAnswer = '',
  isLockedDuringRankedExam = false,
}) => {
  const [unlockedStep, setUnlockedStep] = useState<1 | 2 | 3>(1);
  const [aiStepMessages, setAiStepMessages] = useState<Partial<Record<1 | 2 | 3, string>>>({});
  const [isLoadingAiStep, setIsLoadingAiStep] = useState<1 | 2 | 3 | null>(null);
  const [practiceVariant, setPracticeVariant] = useState<GeneratedQuestionInstance | null>(null);
  const [variantSeedCounter, setVariantSeedCounter] = useState(1);
  const [variantInput, setVariantInput] = useState('');
  const [variantChecked, setVariantChecked] = useState(false);

  const qKey = question
    ? 'instanceId' in question
      ? question.instanceId
      : question.id
    : '';

  useEffect(() => {
    setUnlockedStep(1);
    setAiStepMessages({});
    setIsLoadingAiStep(null);
    setPracticeVariant(null);
    setVariantInput('');
    setVariantChecked(false);
  }, [qKey, isOpen]);

  const instanceObj: GeneratedQuestionInstance | null = question
    ? 'instanceId' in question
      ? question
      : generateIsomorphicQuestion(question, 'socratic_preview_seed')
    : null;

  useEffect(() => {
    if (!isOpen || !instanceObj || isLockedDuringRankedExam) return;
    if (aiStepMessages[unlockedStep]) return;

    let cancelled = false;
    setIsLoadingAiStep(unlockedStep);
    askGeminiSocraticMentor({
      questionContent: instanceObj.renderedContent,
      subjectName: instanceObj.topicName,
      studentAnswer: String(studentAnswer || ''),
      stepNumber: unlockedStep,
    })
      .then((reply) => {
        if (!cancelled && reply) {
          setAiStepMessages((prev) => ({ ...prev, [unlockedStep]: reply }));
        }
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
    studentAnswer,
    aiStepMessages,
  ]);

  if (!isOpen || !question || !instanceObj) return null;

  const step1Msg = generateSocraticTutorResponse({
    instance: instanceObj,
    studentAnswer,
    hintStep: 1,
    isLockedDuringRankedExam,
  });
  const step2Msg = generateSocraticTutorResponse({
    instance: instanceObj,
    studentAnswer,
    hintStep: 2,
    isLockedDuringRankedExam,
  });
  const step3Msg = generateSocraticTutorResponse({
    instance: instanceObj,
    studentAnswer,
    hintStep: 3,
    isLockedDuringRankedExam,
  });

  const handleSpawnSimilarProblem = () => {
    playMechanicalClick();
    const nextCounter = variantSeedCounter + 1;
    setVariantSeedCounter(nextCounter);
    const inst =
      'instanceId' in question
        ? question
        : generateIsomorphicQuestion(question, `mentor_clone_${Date.now()}_${nextCounter}`);
    setPracticeVariant(inst);
    setVariantInput('');
    setVariantChecked(false);
  };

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
                  DEEP-MENTOR SOCRATIC AI ENGINE v2.0
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-[#F97316]/20 border border-[#FED7AA] dark:border-[#F97316]/40 font-mono text-[10px] font-bold text-[#C2410C] dark:text-[#FDBA74]">
                  ⚡ Powered by Gemini AI Socratic Engine
                </span>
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
              {/* Current Question Context */}
              <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A]/70 border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2">
                <div className="text-xs font-mono text-[#57534E] dark:text-[#A1A1AA]">
                  ĐỀ BÀI ĐANG PHÂN TÍCH:
                </div>
                <p className="text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                  <RichMathText text={instanceObj.renderedContent} />
                </p>
                {studentAnswer !== undefined && studentAnswer !== '' && (
                  <div className="text-xs font-mono text-[#B45309] dark:text-[#FBBF24]">
                    Phương án bạn đã chọn/nhập: <span className="font-bold">{String(studentAnswer)}</span>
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
                    <RichMathText text={aiStepMessages[1] || step1Msg.content} />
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
                      <RichMathText text={aiStepMessages[2] || step2Msg.content} />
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
                      <RichMathText text={aiStepMessages[3] || step3Msg.content} />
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
                    <p className="text-sm text-[#1C1917] dark:text-[#F4F4F5] leading-relaxed">
                      <RichMathText text={practiceVariant.renderedContent} />
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={variantInput}
                        onChange={(e) => setVariantInput(e.target.value)}
                        placeholder="Nhập đáp số của bạn..."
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
                      <div className="text-xs font-mono text-[#047857] dark:text-[#34D399]">
                        Lời giải chuẩn của biến thể này:{' '}
                        <span className="font-bold">
                          {practiceVariant.expectedNumericAnswer ?? (
                            <RichMathText text={practiceVariant.explanationText} />
                          )}
                        </span>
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
