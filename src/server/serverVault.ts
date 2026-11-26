import fs from 'fs';
import path from 'path';
import {
  SEED_USERS,
  SEED_CLASSROOMS,
  SEED_EXAM_ATTEMPTS,
} from '../data/seedData';
import type {
  User,
  ClassroomGrade10,
  Question,
  ExamAttempt,
  StudentHomeworkSubmission,
  ClassroomAssignment,
} from '../types';

export interface ServerVaultData {
  version: number;
  updatedAt: string;
  users: User[];
  classrooms: ClassroomGrade10[];
  customQuestions: Question[];
  examAttempts: ExamAttempt[];
}

export interface ServerVaultOptions {
  filePath?: string;
}

const DEFAULT_VAULT_PATH = path.resolve(process.cwd(), 'data', 'server-vault.json');

function createInitialVaultData(): ServerVaultData {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    users: structuredClone(SEED_USERS),
    classrooms: structuredClone(SEED_CLASSROOMS),
    customQuestions: [],
    examAttempts: structuredClone(SEED_EXAM_ATTEMPTS),
  };
}

/**
 * Atomic File-Backed Server Vault for Production Cross-Device Persistence.
 * Stores Users (with PBKDF2 password hashes), Classrooms, Assignments,
 * Student Submissions, Custom Questions, and Server-Graded Exam Attempts.
 */
export class ServerVault {
  private readonly filePath: string;
  private data: ServerVaultData;

  constructor(options?: ServerVaultOptions) {
    this.filePath = options?.filePath || DEFAULT_VAULT_PATH;
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): ServerVaultData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<ServerVaultData>;
        const seed = createInitialVaultData();

        // Ensure seeded users & classrooms exist alongside persisted records
        const usersById = new Map<string, User>();
        for (const u of seed.users) usersById.set(u.id, u);
        if (Array.isArray(parsed.users)) {
          for (const u of parsed.users) {
            if (u && u.id) usersById.set(u.id, u);
          }
        }

        const classroomsById = new Map<string, ClassroomGrade10>();
        for (const c of seed.classrooms) classroomsById.set(c.id, c);
        if (Array.isArray(parsed.classrooms)) {
          for (const c of parsed.classrooms) {
            if (c && c.id) classroomsById.set(c.id, c);
          }
        }

        return {
          version: parsed.version || 1,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          users: Array.from(usersById.values()),
          classrooms: Array.from(classroomsById.values()),
          customQuestions: Array.isArray(parsed.customQuestions)
            ? parsed.customQuestions
            : [],
          examAttempts: Array.isArray(parsed.examAttempts)
            ? parsed.examAttempts
            : seed.examAttempts,
        };
      }
    } catch (err) {
      console.warn(
        '[ServerVault] Failed reading vault file, initializing clean seed vault:',
        err instanceof Error ? err.message : String(err)
      );
    }

    const initial = createInitialVaultData();
    this.persistToDisk(initial);
    return initial;
  }

  private persistToDisk(target: ServerVaultData = this.data): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      target.updatedAt = new Date().toISOString();
      const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(target, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.filePath);
    } catch (err) {
      console.error(
        '[ServerVault] Atomic disk write failed:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  public getSnapshot(): ServerVaultData {
    return structuredClone(this.data);
  }

  public getUsers(): User[] {
    return structuredClone(this.data.users);
  }

  public getClassrooms(): ClassroomGrade10[] {
    return structuredClone(this.data.classrooms);
  }

  public getCustomQuestions(): Question[] {
    return structuredClone(this.data.customQuestions);
  }

  public getExamAttempts(): ExamAttempt[] {
    return structuredClone(this.data.examAttempts);
  }

  public upsertUser(user: User): User {
    const idx = this.data.users.findIndex(
      (u) =>
        u.id === user.id ||
        u.email.toLowerCase() === user.email.toLowerCase()
    );
    if (idx >= 0) {
      // Preserve immutable root role safety
      const existing = this.data.users[idx];
      this.data.users[idx] = existing.isImmutableRoot
        ? {
            ...existing,
            ...user,
            role: 'SUPER_ADMIN',
            isImmutableRoot: true,
            isBanned: false,
          }
        : { ...existing, ...user };
    } else {
      this.data.users.push(user);
    }
    this.persistToDisk();
    return structuredClone(user);
  }

  public syncUsers(incomingUsers: User[]): User[] {
    for (const u of incomingUsers) {
      if (!u || !u.id || !u.email) continue;
      const idx = this.data.users.findIndex((x) => x.id === u.id);
      if (idx >= 0) {
        const existing = this.data.users[idx];
        this.data.users[idx] = existing.isImmutableRoot
          ? {
              ...existing,
              ...u,
              role: 'SUPER_ADMIN',
              isImmutableRoot: true,
              isBanned: false,
            }
          : { ...existing, ...u };
      } else {
        this.data.users.push(u);
      }
    }
    this.persistToDisk();
    return this.getUsers();
  }

  public upsertClassroom(classroom: ClassroomGrade10): ClassroomGrade10 {
    const idx = this.data.classrooms.findIndex((c) => c.id === classroom.id);
    if (idx >= 0) {
      // Merge assignments & submissions cleanly so cross-device student submissions aren't overwritten
      const existing = this.data.classrooms[idx];
      const mergedAssignments = this.mergeAssignments(
        existing.assignments || [],
        classroom.assignments || []
      );
      const studentsMap = new Map((existing.students || []).map((s) => [s.userId, s]));
      for (const st of classroom.students || []) {
        studentsMap.set(st.userId, st);
      }
      this.data.classrooms[idx] = {
        ...existing,
        ...classroom,
        students: Array.from(studentsMap.values()),
        assignments: mergedAssignments,
      };
    } else {
      const normalizedClassroom: ClassroomGrade10 = {
        ...classroom,
        students: Array.isArray(classroom.students) ? classroom.students : [],
        assignments: (Array.isArray(classroom.assignments) ? classroom.assignments : []).map(
          (a) => ({
            ...a,
            submissions: Array.isArray(a.submissions) ? a.submissions : [],
          })
        ),
      };
      this.data.classrooms.unshift(normalizedClassroom);
    }
    this.persistToDisk();
    return structuredClone(
      this.data.classrooms.find((c) => c.id === classroom.id) || classroom
    );
  }

  private mergeAssignments(
    existingList: ClassroomAssignment[],
    incomingList: ClassroomAssignment[]
  ): ClassroomAssignment[] {
    const byId = new Map<string, ClassroomAssignment>();
    for (const asg of existingList || []) {
      byId.set(asg.id, {
        ...asg,
        submissions: Array.isArray(asg.submissions) ? asg.submissions : [],
      });
    }

    for (const inc of incomingList || []) {
      const incSubs = Array.isArray(inc.submissions) ? inc.submissions : [];
      const prev = byId.get(inc.id);
      if (!prev) {
        byId.set(inc.id, { ...inc, submissions: incSubs });
        continue;
      }
      const subMap = new Map<string, StudentHomeworkSubmission>();
      for (const s of prev.submissions || []) subMap.set(s.id, s);
      for (const s of incSubs) {
        const old = subMap.get(s.id);
        if (!old) {
          subMap.set(s.id, s);
        } else if (
          s.gradingStatus === 'GRADED_BY_TEACHER' ||
          old.gradingStatus !== 'GRADED_BY_TEACHER'
        ) {
          subMap.set(s.id, { ...old, ...s });
        }
      }
      byId.set(inc.id, {
        ...prev,
        ...inc,
        submissions: Array.from(subMap.values()),
      });
    }
    return Array.from(byId.values());
  }

  public syncClassrooms(incomingClassrooms: ClassroomGrade10[]): ClassroomGrade10[] {
    for (const cls of incomingClassrooms) {
      if (!cls || !cls.id) continue;
      this.upsertClassroom(cls);
    }
    return this.getClassrooms();
  }

  public addHomeworkSubmission(
    classroomId: string,
    assignmentId: string,
    submission: StudentHomeworkSubmission
  ): { success: boolean; submission?: StudentHomeworkSubmission; error?: string } {
    const cls = this.data.classrooms.find((c) => c.id === classroomId);
    if (!cls) {
      return { success: false, error: `Không tìm thấy lớp học ${classroomId}.` };
    }
    const assignments = Array.isArray(cls.assignments) ? cls.assignments : [];
    const asg = assignments.find((a) => a.id === assignmentId);
    if (!asg) {
      return { success: false, error: `Không tìm thấy bài tập ${assignmentId}.` };
    }

    const existingSubs = Array.isArray(asg.submissions) ? asg.submissions : [];
    const otherSubs = existingSubs.filter(
      (s) => s.studentUserId !== submission.studentUserId && s.id !== submission.id
    );
    asg.submissions = [submission, ...otherSubs];

    // Update student submission count if present in roster
    const roster = Array.isArray(cls.students) ? cls.students : [];
    const rosterStudent = roster.find(
      (st) => st.userId === submission.studentUserId
    );
    if (rosterStudent) {
      rosterStudent.assignmentsSubmitted = assignments.reduce(
        (acc, a) =>
          acc + ((a.submissions || []).some((s) => s.studentUserId === rosterStudent.userId) ? 1 : 0),
        0
      );
    }

    this.persistToDisk();
    return { success: true, submission: structuredClone(submission) };
  }

  public gradeHomeworkSubmission(
    submissionId: string,
    payload: {
      classroomId?: string;
      assignmentId?: string;
      finalScoreScale10: number;
      rubricScores?: Record<string, number>;
      teacherFeedbackComment: string;
      xpBonusAwarded: number;
    }
  ): { success: boolean; submission?: StudentHomeworkSubmission; error?: string } {
    for (const cls of this.data.classrooms) {
      if (payload.classroomId && cls.id !== payload.classroomId) continue;
      for (const asg of cls.assignments || []) {
        if (payload.assignmentId && asg.id !== payload.assignmentId) continue;
        const subs = Array.isArray(asg.submissions) ? asg.submissions : [];
        const idx = subs.findIndex((s) => s.id === submissionId);
        if (idx >= 0) {
          const updated: StudentHomeworkSubmission = {
            ...subs[idx],
            gradingStatus: 'GRADED_BY_TEACHER',
            finalScoreScale10: Number(payload.finalScoreScale10),
            rubricScores: payload.rubricScores ?? subs[idx].rubricScores,
            teacherFeedbackComment: payload.teacherFeedbackComment.trim(),
            xpBonusAwarded: Number(payload.xpBonusAwarded || 0),
          };
          subs[idx] = updated;
          asg.submissions = subs;

          // Award XP bonus to student account on server vault as well
          if (updated.xpBonusAwarded > 0) {
            const stu = this.data.users.find((u) => u.id === updated.studentUserId);
            if (stu) {
              stu.xpPoints += updated.xpBonusAwarded;
            }
          }

          this.persistToDisk();
          return { success: true, submission: structuredClone(updated) };
        }
      }
    }
    return { success: false, error: `Không tìm thấy bài nộp ${submissionId}.` };
  }

  public syncCustomQuestions(incoming: Question[]): Question[] {
    const byId = new Map<string, Question>();
    for (const q of this.data.customQuestions) byId.set(q.id, q);
    for (const q of incoming) {
      if (q && q.id) byId.set(q.id, q);
    }
    this.data.customQuestions = Array.from(byId.values());
    this.persistToDisk();
    return this.getCustomQuestions();
  }

  public recordExamAttempt(attempt: ExamAttempt): ExamAttempt {
    const existingIdx = this.data.examAttempts.findIndex((a) => a.id === attempt.id);
    if (existingIdx >= 0) {
      this.data.examAttempts[existingIdx] = attempt;
    } else {
      this.data.examAttempts.unshift(attempt);
      if (this.data.examAttempts.length > 200) {
        this.data.examAttempts = this.data.examAttempts.slice(0, 200);
      }
    }

    // Reflect authoritative ELO/XP/Trust update on the stored server user
    const user = this.data.users.find((u) => u.id === attempt.userId);
    if (user) {
      let penalty = 0;
      if (attempt.tabSwitchCount === 1) penalty = 2;
      else if (attempt.tabSwitchCount === 2) penalty = 7;
      else if (attempt.tabSwitchCount >= 3) penalty = 22;

      const nextElo = user.isImmutableRoot
        ? user.eloRating
        : Math.max(800, user.eloRating + attempt.eloDelta);

      user.eloRating = nextElo;
      user.xpPoints += attempt.xpEarned;
      user.trustScore = Math.max(0, user.trustScore - penalty);
      user.calibrationMatchesPlayed += 1;
      user.eloHistory = [
        ...user.eloHistory,
        {
          date: 'Hôm nay',
          elo: nextElo,
          label: attempt.examTitle,
        },
      ].slice(-30);
    }

    this.persistToDisk();
    return structuredClone(attempt);
  }
}
