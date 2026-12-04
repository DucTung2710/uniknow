import React, { useState } from 'react';
import { ArrowRight, BookOpen, Code2, FlaskConical, Layers, PencilLine, Search } from 'lucide-react';
import type { FlashcardItem, GradeLevel, Question, Subject } from '../types';
import { MathFormula, RichMathText } from '../components/uiverse/MathFormula';
import { createStudyHash } from '../utils/hashRouter';
import { getSelfStudyResources } from './selfStudy';

interface SelfStudyPanelProps {
  subjects: Subject[];
  questions: Question[];
  flashcards: FlashcardItem[];
  grade: GradeLevel;
  activeSubjectId: string;
  onSelectGrade: (grade: GradeLevel) => void;
  onOpenSubject: (subject: Subject) => void;
}
const normalize = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export function SelfStudyPanel({ subjects, questions, flashcards, grade, activeSubjectId, onSelectGrade, onOpenSubject }: SelfStudyPanelProps) {
  const [selectedId, setSelectedId] = useState(activeSubjectId);
  const [query, setQuery] = useState('');
  const gradeSubjects = subjects.filter((subject) => (subject.grade ?? 10) === grade);
  const visibleSubjects = gradeSubjects.filter((subject) => normalize(`${subject.name} ${subject.shortName}`).includes(normalize(query.trim())));
  const selected = gradeSubjects.find((subject) => subject.id === selectedId) || gradeSubjects.find((subject) => subject.id === activeSubjectId) || gradeSubjects[0];
  const resources = selected ? getSelfStudyResources(selected, questions, flashcards) : null;
  const preview = resources?.formulas[0];

  return <section className="student-self-study" aria-labelledby="student-self-study-title">
    <header className="self-study-heading"><div><h2 id="student-self-study-title">Tự học</h2><p>Chọn lớp, chọn môn rồi bắt đầu với kiến thức, thẻ ghi nhớ hoặc bài luyện tập.</p></div>
      <div className="self-study-grades" role="group" aria-label="Chọn khối tự học">{([10, 11, 12] as const).map((value) => <button key={value} type="button" aria-pressed={grade === value} onClick={() => { setQuery(''); onSelectGrade(value); }}>Lớp {value}</button>)}</div>
    </header>
    <div className="self-study-layout">
      <aside className="self-study-subjects" aria-label="Môn tự học">
        <label className="self-study-search"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Tìm môn tự học" placeholder="Tìm môn học…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <p className="self-study-list-label">Môn học lớp {grade}</p>
        <div className="self-study-subject-list">{visibleSubjects.map((subject) => {
          const counts = getSelfStudyResources(subject, questions, flashcards);
          return <button key={subject.id} type="button" aria-pressed={selected?.id === subject.id} onClick={() => setSelectedId(subject.id)}>
            <span><strong>{subject.name}</strong><small>{counts.formulas.length} mục kiến thức · {counts.questionCount} bài tập</small></span><ArrowRight size={15} aria-hidden="true" />
          </button>;
        })}</div>
        {!visibleSubjects.length && <div className="self-study-empty"><p>{query ? 'Không tìm thấy môn phù hợp.' : 'Chưa có môn học cho khối này.'}</p>{query && <button type="button" onClick={() => setQuery('')}>Xóa tìm kiếm</button>}</div>}
      </aside>
      <div className="self-study-content">
        {selected && resources ? <>
          <div className="self-study-subject-heading"><span>Lớp {grade} · Tự học theo môn</span><h3>{selected.name}</h3><p>{selected.description}</p></div>
          <div className="self-study-actions">
            {([
              { mode: 'theory', icon: BookOpen, title: 'Học kiến thức', count: resources.formulas.length, unit: 'mục kiến thức', description: 'Đọc nội dung trọng tâm, công thức và ghi chú theo chương.', action: 'Mở bài học' },
              { mode: 'flashcards', icon: Layers, title: 'Ôn thẻ ghi nhớ', count: resources.cardCount, unit: 'thẻ ghi nhớ', description: 'Lật thẻ để tự kiểm tra và ghi nhớ kiến thức.', action: 'Bắt đầu ôn thẻ' },
              { mode: 'sandbox', icon: PencilLine, title: 'Luyện tập', count: resources.questionCount, unit: 'bài tập', description: 'Làm bài, kiểm tra đáp án và xem phần giải thích.', action: 'Làm bài ngay' },
            ] as const).map((item) => <article key={item.mode}>
              <item.icon size={21} aria-hidden="true" /><h4>{item.title}</h4><strong className="self-study-count">{item.count} {item.unit}</strong><p>{item.description}</p>
              {item.count > 0 ? <a href={createStudyHash(selected.id, item.mode)} onClick={() => onOpenSubject(selected)}>{item.action}<ArrowRight size={15} aria-hidden="true" /></a> : <span className="self-study-unavailable">Chưa có nội dung cho môn này</span>}
            </article>)}
          </div>
          {preview && <section className="self-study-preview" aria-label="Xem trước kiến thức"><div><span>Học thử ngay · {preview.chapter}</span><h4>{preview.title}</h4></div>
            {preview.latex && <div className="self-study-formula"><MathFormula latex={preview.latex} block /></div>}
            <p><RichMathText text={preview.note} /></p>
            <a href={createStudyHash(selected.id, 'theory')} onClick={() => onOpenSubject(selected)}>Xem toàn bộ bài học <ArrowRight size={15} aria-hidden="true" /></a>
          </section>}
          {!preview && resources.cards[0] && <section className="self-study-preview"><span>Gợi ý ôn tập</span><h4>{resources.cards[0].frontTitle}</h4><p>{resources.cards[0].frontPrompt}</p><a href={createStudyHash(selected.id, 'flashcards')} onClick={() => onOpenSubject(selected)}>Mở thẻ để xem đáp án <ArrowRight size={15} aria-hidden="true" /></a></section>}
        </> : <div className="self-study-empty"><p>Chọn một khối có nội dung để bắt đầu tự học.</p><a href="#/learn">Khám phá bài học</a></div>}
        <div className="self-study-tools">
          <a href="#/phong-lab?lab=python"><Code2 size={22} aria-hidden="true" /><span><strong>Thực hành Python</strong><small>30 bài tập, viết code tự do và chạy thử ngay.</small></span><ArrowRight size={16} aria-hidden="true" /></a>
          <a href="#/phong-lab"><FlaskConical size={22} aria-hidden="true" /><span><strong>Khám phá Phòng Lab</strong><small>Điều khiển JetBot và lắp mạch số 3D.</small></span><ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </div>
    </div>
  </section>;
}
