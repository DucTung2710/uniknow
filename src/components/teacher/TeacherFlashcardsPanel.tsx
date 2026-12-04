import React, { useState } from 'react';
import { BookOpen, Plus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { canManageClassroomSubject } from '../../server/classAdmission';
import type { ClassroomGrade10 } from '../../types';

export function TeacherFlashcardsPanel({ classroom }: { classroom: ClassroomGrade10 }) {
  const { currentUser, subjects, flashcards, teacherCreateFlashcard } = useApp();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [subjectId, setSubjectId] = useState(classroom.primarySubjectId);
  const [chapterNumber, setChapterNumber] = useState('');
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const allowed = subjects.filter(subject => (!classroom.grade || !subject.grade || subject.grade === classroom.grade)
    && canManageClassroomSubject(currentUser, classroom, subject.id));
  const selected = allowed.find(subject => subject.id === subjectId) || allowed[0];
  const chapter = selected?.chapters.find(chapter => String(chapter.number) === chapterNumber) || selected?.chapters[0];
  const cards = flashcards.filter(card => card.classroomId === classroom.id);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !selected || !chapter) return;
    setSaving(true); setError('');
    try {
      const card = await teacherCreateFlashcard({ classroomId: classroom.id, subjectId: selected.id,
        chapterNumber: chapter.number, frontTitle: title, frontPrompt: prompt, backExplanation: answer });
      if (!card) { setError('Chưa lưu được thẻ. Kiểm tra kết nối và quyền phụ trách lớp, rồi thử lại.'); return; }
      setTitle(''); setPrompt(''); setAnswer(''); setOpen(false);
    } catch { setError('Không kết nối được máy chủ. Nội dung đang viết được giữ lại để thử lại.'); }
    finally { setSaving(false); }
  };
  return <section className="teacher-flashcards" aria-labelledby="teacher-flashcards-title">
    <header><div><h2 id="teacher-flashcards-title"><BookOpen size={19} aria-hidden="true" />Thẻ ghi nhớ cho học sinh</h2>
      <p>Thẻ dành riêng cho {classroom.className}. Học sinh mở môn tương ứng → Thẻ ghi nhớ để ôn tập.</p></div>
      <button type="button" disabled={classroom.isArchived || !allowed.length || saving} onClick={() => { setOpen(!open); setError(''); }}>
        {open ? <X size={16} /> : <Plus size={16} />}{open ? 'Đóng biểu mẫu' : 'Thêm thẻ ghi nhớ'}</button></header>
    {classroom.isArchived && <p role="status">Lớp đã lưu trữ, chỉ xem thẻ đã tạo.</p>}
    {open && <form onSubmit={submit}>
      <fieldset disabled={saving}><legend className="sr-only">Tạo thẻ ghi nhớ cho lớp</legend>
        <div className="teacher-flashcard-selects">
          <label>Môn học<select value={selected?.id || ''} onChange={event => { setSubjectId(event.target.value); setChapterNumber(''); }} required>
            {allowed.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>
          <label>Chương<select value={chapter?.number || ''} onChange={event => setChapterNumber(event.target.value)} required>
            {selected?.chapters.map(chapter => <option key={chapter.number} value={chapter.number}>{chapter.number}. {chapter.title}</option>)}</select></label>
        </div>
        <label>Tiêu đề thẻ<input value={title} onChange={event => setTitle(event.target.value)} maxLength={200} required placeholder="Ví dụ: Định luật II Newton" /></label>
        <label>Mặt trước · Câu hỏi<textarea value={prompt} onChange={event => setPrompt(event.target.value)} maxLength={3000} rows={3} required placeholder="Học sinh cần nhớ hoặc giải thích điều gì?" /></label>
        <label>Mặt sau · Đáp án và giải thích<textarea value={answer} onChange={event => setAnswer(event.target.value)} maxLength={6000} rows={4} required placeholder="Nhập đáp án và giải thích ngắn gọn" /></label>
        <button type="submit" disabled={!chapter || !title.trim() || !prompt.trim() || !answer.trim()}>{saving ? 'Đang lưu…' : 'Lưu thẻ cho học sinh'}</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>}
    <p className="teacher-flashcard-count">{cards.length} thẻ đã thêm cho lớp</p>
    {cards.length > 0 && <ul>{cards.map(card => <li key={card.id}><strong>{card.frontTitle}</strong><span>{subjects.find(subject => subject.id === card.subjectId)?.name} · Chương {card.chapterNumber}</span><p>{card.frontPrompt}</p><details><summary>Xem đáp án</summary><p>{card.backExplanation}</p></details></li>)}</ul>}
  </section>;
}
