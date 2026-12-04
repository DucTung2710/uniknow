import crypto from 'node:crypto';
import type { Express } from 'express';
import type { FlashcardItem, User, ClassroomGrade10 } from '../types';
import type { ServerVault } from './serverVault';
import { createRequireAuthMiddleware, requireRole, type AuthenticatedRequest } from './adminRoutes';
import { canManageClassroomSubject, canTeachClassroom } from './classAdmission';

export function visibleFlashcards(cards: FlashcardItem[], user: User, rooms: ClassroomGrade10[]): FlashcardItem[] {
  return cards.filter(card => {
    if (!card.classroomId || user.role === 'SUPER_ADMIN') return true;
    const room = rooms.find(room => room.id === card.classroomId);
    if (!room || room.isArchived) return false;
    return user.role === 'TEACHER' ? canTeachClassroom(user, room)
      : room.students.some(student => student.userId === user.id);
  });
}

export function mountTeacherFlashcardRoutes(app: Express, vault: ServerVault): void {
  const auth = createRequireAuthMiddleware(vault);
  app.get('/api/flashcards', auth, (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ items: vault.getSnapshotForUser({ sub: user.id }).flashcards });
  });
  app.post('/api/teacher/flashcards', auth, requireRole('TEACHER', 'SUPER_ADMIN'), (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const body = req.body || {};
    const room = vault.getClassrooms().find(room => room.id === body.classroomId);
    if (!room) { res.status(404).json({ error: 'Không tìm thấy lớp học.' }); return; }
    if (room.isArchived || !canManageClassroomSubject(user, room, body.subjectId)) {
      res.status(403).json({ error: 'Không có quyền tạo thẻ cho lớp hoặc môn này.' }); return;
    }
    const subject = vault.getSubjects().find(subject => subject.id === body.subjectId);
    const chapter = subject?.chapters.find(chapter => chapter.number === body.chapterNumber);
    if (!subject || !chapter || (room.grade && subject.grade && room.grade !== subject.grade)) {
      res.status(400).json({ error: 'Môn học hoặc chương không phù hợp với lớp.' }); return;
    }
    const text = (key: string, max: number, required = false) => {
      const value = body[key];
      if (value === undefined && !required) return '';
      if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw new Error('INVALID');
      return value.trim();
    };
    let card: FlashcardItem;
    try {
      card = {
        id: `fc_teacher_${crypto.randomUUID()}`, classroomId: room.id,
        createdByTeacherId: user.id, createdAt: new Date().toISOString(),
        subjectId: subject.id, grade: subject.grade, chapterNumber: chapter.number,
        frontTitle: text('frontTitle', 200, true), frontPrompt: text('frontPrompt', 3000, true),
        frontLatex: text('frontLatex', 3000), backTitle: text('backTitle', 200) || 'Đáp án & giải thích',
        backExplanation: text('backExplanation', 6000, true), backLatex: text('backLatex', 3000), status: 'FORGOT',
      };
    } catch { res.status(400).json({ error: 'Nhập tiêu đề, câu hỏi và đáp án hợp lệ; kiểm tra giới hạn độ dài.' }); return; }
    vault.createTeacherFlashcard(user.email, card);
    res.status(201).json({ item: card });
  });
}
