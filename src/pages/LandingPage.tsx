import React, { Suspense, lazy, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Search, Sparkles, Swords, Library, ShieldCheck, ChevronDown, Compass, Code2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { KienMascot, KIEN_EXPRESSION_LABELS, type KienExpression } from '../components/mascot/KienMascot';
import { UiverseSpotlightBentoCard, UiverseFlipFlashcard, UiverseHexagonRadio } from '../components/uiverse/Cards';
import { MathFormula, RichMathText } from '../components/uiverse/MathFormula';
import { generateIsomorphicQuestion } from '../utils/fairnessEngine';
import { playSuccessChime, playMechanicalClick } from '../utils/soundEffects';
import './landing.css';

const LazyCodeTerminal = lazy(() =>
  import('../components/uiverse/CodeTerminal').then((m) => ({ default: m.UiverseCodeTerminal }))
);

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export const LandingPage: React.FC = () => {
  const { setRoute, currentUser, demoJudgeEnabled, loginAsJudgeDemo, questions, subjects, setActiveSubjectId, setSelectedGrade } = useApp();
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState(10);
  const [companionExpression, setCompanionExpression] = useState<KienExpression>('wave');
  const [heroAnswer, setHeroAnswer] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [isomorphicSeedTick, setIsomorphicSeedTick] = useState(1);
  const heroQuestion = questions.find(q => q.isParameterized && q.questionType === 'MULTIPLE_CHOICE') ?? questions[0];
  const heroInstance = useMemo(() => heroQuestion ? generateIsomorphicQuestion(heroQuestion, `hero_guest_${isomorphicSeedTick}`) : null, [heroQuestion, isomorphicSeedTick]);
  const demoPairQuestion = questions.find(q => q.isParameterized && q.questionType === 'MULTIPLE_CHOICE') ?? questions[0];
  const pair = useMemo(() => demoPairQuestion ? ['A', 'B'].map((student) => generateIsomorphicQuestion(demoPairQuestion, `student_${student}_${isomorphicSeedTick}`)) : [], [demoPairQuestion, isomorphicSeedTick]);
  const pythonDemoQuestion = questions.find((question) => question.questionType === 'PYTHON_CODING');
  const pythonPreview = pythonDemoQuestion ?? {
    contentTemplate:
      'Bài mẫu thực hành Python: Viết hàm `tong_so_chan(nums)` trả về tổng các số chẵn trong danh sách số nguyên `nums`.',
    starterCode:
      'def tong_so_chan(nums):\n    s = 0\n    for x in nums:\n        if x % 2 == 0:\n            s = s + x\n    return s',
    functionName: 'tong_so_chan',
    testCases: [
      {
        id: 'landing_py_sample_1',
        input: '[1, 2, 3, 4, 6]',
        expectedOutput: '12',
        description: 'Tổng các số chẵn trong [1, 2, 3, 4, 6] = 12',
      },
      {
        id: 'landing_py_sample_2',
        input: '[1, 3, 5]',
        expectedOutput: '0',
        description: 'Danh sách toàn số lẻ trả về 0',
      },
    ],
  };
  const grades = [...new Set(subjects.map((subject) => subject.grade ?? 10))].sort((a, b) => a - b);
  const visibleSubjects = useMemo(() => subjects.filter((subject) => (subject.grade ?? 10) === grade && normalize(`${subject.name} ${subject.shortName} ${subject.description} ${subject.chapters.map((chapter) => chapter.title).join(' ')}`).includes(normalize(search.trim()))), [subjects, grade, search]);
  const openSubject = (id: string) => {
    const subject = subjects.find((item) => item.id === id);
    if (subject?.grade) setSelectedGrade(subject.grade);
    setActiveSubjectId(id);
    setRoute('learn');
  };
  return (
    <div className="study-landing" lang="vi">
      {/* HERO SECTION (DEEPTRACK STORYTELLING + COMPANION + SUBJECT SEARCH) */}
      <section className="study-hero study-shell">
        <div className="study-hero-copy">
          <div className="study-eyebrow"><span /> KHÔNG GIAN HỌC TẬP CỦA BẠN</div>
          <h1>Học rõ từng bước.<br /><em>Tiến bộ mỗi ngày.</em></h1>
          <p className="study-intro">Một nơi để hiểu bài, luyện tập và tự tin hơn.<br className="study-desktop-break" /> Bắt đầu từ điều bạn muốn học hôm nay.</p>
          {/* Primary CTAs */}
          <div className="study-actions">
            <button type="button" className="study-button study-button-primary" onClick={() => setRoute(currentUser ? 'dashboard' : 'learn')}>{currentUser ? 'Vào bàn học' : 'Tham quan Giám khảo'}<ArrowRight size={18} /></button>
            <a href="#mon-hoc" onClick={(event) => { event.preventDefault(); document.getElementById('mon-hoc')?.scrollIntoView({ behavior: 'smooth' }); }} className="study-button study-button-quiet">Khám phá môn học <span>↗</span></a>
          </div>
          {!currentUser && demoJudgeEnabled && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loginAsJudgeDemo('STUDENT')}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
              >
                🎓 Demo Học sinh (Đã vào lớp)
              </button>
              <button
                type="button"
                onClick={() => void loginAsJudgeDemo('TEACHER')}
                className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer"
              >
                👩‍🏫 Demo Giáo viên (LMS)
              </button>
            </div>
          )}
          <p className="study-hero-note"><BookOpen size={15} /> Hiểu bản chất · Luyện từng bước · Học theo nhịp của bạn</p>
        </div>
        {/* Right Column: Interactive Companion Stage */}
        <div className="study-companion">
          <div className="study-companion-top"><span className="study-tiny-label">NGƯỜI BẠN HỌC TẬP</span><span className="study-status"><span /> Luôn sẵn sàng cùng bạn</span></div>
          <div className="study-speech" aria-live="polite">{companionExpression === 'wave' ? 'Chào bạn! Hôm nay mình cùng học gì nhỉ?' : KIEN_EXPRESSION_LABELS[companionExpression]}<span>Chạm để đổi tư thế của bạn đồng hành</span></div>
          <div className="study-mascot-stage"><div className="study-mascot-halo" /><KienMascot expression={companionExpression} size={240} interactive onExpressionChange={setCompanionExpression} /></div>
          <div className="study-companion-bottom"><span><Sparkles size={17} /> Một chút tò mò. Một bước tiến mới.</span><span className="study-orange-star">✳</span></div>
        </div>
      </section>

      {/* SUBJECT GRID (#mon-hoc): actual subjects and chapter metadata */}
      <section id="mon-hoc" className="study-subjects study-shell">
        <div className="study-section-heading"><div><p className="study-eyebrow">BẮT ĐẦU TỪ ĐÂY</p><h2>Hôm nay, bạn muốn học gì?</h2></div><p>Chọn môn học. Tìm điều bạn chưa hiểu.</p></div>
        <div className="study-subject-toolbar">
          <div className="study-grades" aria-label="Chọn khối lớp">{grades.map((item) => <button type="button" key={item} aria-pressed={grade === item} onClick={() => setGrade(item)}>Lớp {item}</button>)}</div>
          <label className="study-search"><Search size={18} /><span className="sr-only">Tìm môn học hoặc chuyên đề</span><input type="search" placeholder="Tìm môn học hoặc chuyên đề…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </div>
        <div className="study-subject-grid">
          {visibleSubjects.map((subject, index) => <button className="study-subject-card" type="button" key={subject.id} onClick={() => openSubject(subject.id)}><span className={`study-subject-symbol study-subject-symbol-${index % 4}`} data-subject={subject.baseCode}>{subject.baseCode === 'math' ? 'ƒ' : subject.baseCode === 'phys' ? '↗' : subject.baseCode === 'chem' ? 'H₂' : subject.baseCode === 'cs' ? '</>' : subject.baseCode === 'eng' ? 'Aa' : subject.baseCode === 'bio' ? '✳' : subject.baseCode === 'lit' ? '“' : '◎'}</span><div><h3>{subject.name}</h3><p>{subject.chapters.length} chuyên đề · {subject.isMandatory ? 'Bắt buộc' : 'Tự chọn'}</p></div><ArrowRight size={17} className="study-subject-arrow" /></button>)}
        </div>
        {visibleSubjects.length === 0 && <div className="study-empty"><Search size={22} /><h3>Chưa tìm thấy môn phù hợp</h3><p>Thử tên môn khác, tên chuyên đề hoặc đổi khối lớp.</p><button type="button" onClick={() => setSearch('')}>Xóa tìm kiếm</button></div>}
        <p className="study-data-note"><span>i</span> Bản trải nghiệm sử dụng dữ liệu minh họa. Nội dung và kết quả mẫu không phải thành tích học tập của bạn.</p>
      </section>

      {/* LEARNING PATH (#lo-trinh): all existing learning and assessment routes */}
      <section className="study-path-section" id="lo-trinh"><div className="study-shell">
        <div className="study-section-heading"><div><p className="study-eyebrow">MỖI NGÀY MỘT CHÚT</p><h2>Một cách học hợp với bạn.</h2></div><p>Ôn lại, thử sức, rồi tiến thêm một bước.</p></div>
        <div className="study-path-grid">
          {[{ icon: Compass, label: 'Hiểu bài cùng Kiến', text: 'Ôn lý thuyết, lật thẻ ghi nhớ và tìm gợi ý để tự giải bài.', route: 'learn' as const, action: 'Khám phá bài học' }, { icon: Library, label: 'Luyện tập chủ động', text: 'Tìm đề tham khảo và chọn nội dung bạn muốn luyện thêm.', route: 'exam_hub' as const, action: 'Mở kho đề' }, { icon: ShieldCheck, label: 'Thử sức trong phòng thi', text: 'Làm bài với biến số riêng và xem lại cách giải sau khi nộp.', route: 'exam' as const, action: 'Vào phòng thi' }].map((item, index) => <button type="button" className="study-path-card" key={item.route} onClick={() => setRoute(item.route)}><div className="study-path-top"><item.icon size={24} /><span>0{index + 1}</span></div><h3>{item.label}</h3><p>{item.text}</p><span className="study-path-action">{item.action}<ArrowRight size={16} /></span></button>)}
        </div>
        <div className="study-community"><div><Swords size={22} /><span><strong>Học cùng nhau, tiến bộ cùng nhau.</strong><small>Thử đấu trí học thuật hoặc khám phá bảng xếp hạng.</small></span></div><div className="study-community-actions"><button type="button" onClick={() => setRoute('arena')}>Đấu trí 1–1 <ArrowRight size={15} /></button><button type="button" onClick={() => setRoute('leaderboard')}>Bảng xếp hạng <ArrowRight size={15} /></button></div></div>
      </div></section>

      <section className="study-shell study-lab" id="tinh-nang"><details><summary><span><Code2 size={20} /><span><strong>Góc trải nghiệm</strong><small>Thử bài tập, thẻ ghi nhớ và thực hành Python</small></span></span><ChevronDown size={20} /></summary><div className="study-lab-content">
          {/* ================================================================== */}
          {/* INTERACTIVE LIVE SANDBOX: ISOMORPHIC QUIZ + 3D FLIP FLASHCARD      */}
          {/* ================================================================== */}
          <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-12 space-y-6">
          {heroInstance ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-mono font-bold text-[#C2410C] dark:text-[#FB923C] uppercase tracking-wider">
                    {currentUser ? 'TRẢI NGHIỆM TRỰC TIẾP · ĐÃ MỞ KHÓA THÀNH VIÊN' : 'TRẢI NGHIỆM TRỰC TIẾP · DÙNG THỬ KHÔNG CẦN ĐĂNG NHẬP'}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-1">
                    Thử Nghiệm Đề Toán Đẳng Cấu & Thẻ Lật 3D SM-2
                  </h2>
                </div>
                <KienMascot
                  expression={heroAnswer === heroInstance.correctOptionLabel ? 'praise' : 'guide'}
                  size={60}
                  interactive
                  speech="Thử chọn đáp án bên dưới nhé!"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <UiverseSpotlightBentoCard
                  enableTilt
                  spotlightColor="rgba(249, 115, 22, 0.10)"
                  className="lg:col-span-7 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-mono font-semibold text-[#C2410C] dark:text-[#FB923C]">
                        TOÁN CẤP 3 (THPT) · ĐỘNG CƠ SINH SỐ LIỆU ĐỘC LẬP
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playMechanicalClick();
                          setHeroAnswer(null);
                          setIsomorphicSeedTick((t) => t + 1);
                        }}
                        className="px-3 py-1 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] hover:bg-[#F3EFE6] dark:hover:bg-[#3F3F46] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs font-mono text-[#3F3B36] dark:text-[#E4E4E7] cursor-pointer"
                      >
                        🎲 Đổi biến số (#Seed {isomorphicSeedTick})
                      </button>
                    </div>

                    <p className="text-sm sm:text-base text-[#1C1917] dark:text-[#F4F4F5] font-medium leading-relaxed">
                      <RichMathText text={heroInstance.renderedContent} />
                    </p>

                    {heroInstance.formulaLatex && (
                      <div className="px-3 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-center text-[#1C1917] dark:text-[#F4F4F5]">
                        <MathFormula latex={heroInstance.formulaLatex} />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {heroInstance.shuffledOptions?.map((opt) => {
                        const isSelected = heroAnswer === opt.label;
                        const isCorrect =
                          heroAnswer !== null && opt.label === heroInstance.correctOptionLabel;
                        const isWrong = isSelected && opt.label !== heroInstance.correctOptionLabel;

                        return (
                          <UiverseHexagonRadio
                            key={opt.label}
                            label={opt.label}
                            text={opt.text}
                            selected={isSelected}
                            isCorrectAnswer={isCorrect}
                            isWrongSelection={isWrong}
                            onSelect={() => {
                              setHeroAnswer(opt.label);
                              if (opt.label === heroInstance.correctOptionLabel) {
                                playSuccessChime();
                              }
                            }}
                          />
                        );
                      })}
                    </div>

                    {heroAnswer && (
                      <div
                        className={`p-3.5 rounded-xl border text-xs ${
                          heroAnswer === heroInstance.correctOptionLabel
                            ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border-[#059669]/40 text-[#065F46] dark:text-[#34D399]'
                            : 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 border-[#E11D48]/40 text-[#9F1239] dark:text-[#FB7185]'
                        }`}
                      >
                        <div className="font-bold">
                          {heroAnswer === heroInstance.correctOptionLabel
                            ? '🎉 Chính xác tuyệt đối! Bạn vừa giải đề sinh tự động.'
                            : `Chưa chính xác! Đáp án đúng của mã đề này là ${heroInstance.correctOptionLabel}.`}
                        </div>
                        <div className="mt-1 opacity-90">
                          <RichMathText text={heroInstance.explanationText} />
                        </div>
                        {heroInstance.explanationLatex && (
                          <div className="mt-2">
                            <MathFormula latex={heroInstance.explanationLatex} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </UiverseSpotlightBentoCard>

                <div className="lg:col-span-5 flex flex-col justify-center">
                  <UiverseFlipFlashcard
                    frontTitle="Thẻ Lật 3D · Vật Lí THPT (Chạm để lật)"
                    frontPrompt="Định luật II Newton và mối liên hệ giữa Hợp lực F, khối lượng m và gia tốc a?"
                    frontLatex="\vec{a} = \frac{\vec{F}_{hl}}{m}"
                    backTitle="Công Thức Trọng Tâm Chương 2"
                    backExplanation="Gia tốc của một vật cùng hướng với lực tác dụng lên vật. Độ lớn của gia tốc tỉ lệ thuận với độ lớn của lực và tỉ lệ nghịch với khối lượng của vật."
                    backLatex="F = m \cdot a \quad (\text{Đơn vị: } 1\text{ N} = 1\text{ kg}\cdot\text{m/s}^2)"
                  />
                </div>
              </div>
            </>
          ) : null}
      </section>


          {/* Independent question variants remain available in the practice lab. */}
          <div className="study-pair"><div className="study-section-heading"><h3>Cùng kiến thức, biến số khác nhau</h3><button type="button" className="study-button study-button-quiet" onClick={() => setIsomorphicSeedTick((value) => value + 1)}>Đổi biến số</button></div><div className="study-pair-grid">{pair.map((instance, index) => <article key={index}><strong>Bài mẫu {index === 0 ? 'A' : 'B'}</strong><p><RichMathText text={instance.renderedContent} /></p>{instance.formulaLatex && <div className="my-2"><MathFormula latex={instance.formulaLatex} /></div>}{instance.shuffledOptions?.map((option) => <p key={option.label}>{option.label}. {option.latex ? <MathFormula latex={option.latex} /> : <RichMathText text={option.text} />}</p>)}</article>)}</div></div>
          {/* Python practice reuses the existing terminal and question bank, with a clean sample fallback when absent. */}
          <div className="study-python">
            <h3>Thực hành Python{!pythonDemoQuestion ? ' (Bài mẫu minh họa)' : ''}</h3>
            <p>{pythonPreview.contentTemplate}</p>
            <Suspense fallback={<div className="rounded-2xl border border-[#E6E0D4] dark:border-[#27272A] bg-[#FFFDF9] dark:bg-[#18181B] p-6 text-xs font-mono text-[#57534E] dark:text-[#A1A1AA]">Đang tải trình thực hành Python...</div>}>
              <LazyCodeTerminal
                starterCode={pythonPreview.starterCode ?? ''}
                functionName={pythonPreview.functionName ?? 'solve'}
                testCases={pythonPreview.testCases ?? []}
              />
            </Suspense>
            <button
              type="button"
              className="study-button study-button-quiet"
              onClick={() => {
                const subject = subjects.find((item) => item.baseCode === 'cs' && (item.grade ?? 10) === grade);
                if (subject) openSubject(subject.id);
                else setRoute('learn');
              }}
            >
              Mở chuyên đề Tin học <ArrowRight size={16} />
            </button>
          </div>
          <p className="study-data-note">Đây là bài tập minh họa. Kết quả không được ghi vào thành tích của bạn.</p>
        </div></details></section>
    </div>
  );
};
