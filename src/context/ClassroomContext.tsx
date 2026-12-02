import React, { createContext, useContext } from 'react';
import type {
  AssignmentDeliveryMode,
  ClassroomAssignment,
  ClassroomGrade10,
  GradingRubricCriterion,
  TextbookSet,
  UploadedAttachmentFile,
} from '../types';

export interface ClassroomContextValue {
  classrooms: ClassroomGrade10[];
  teacherCreateClassroom: (payload: {
    className: string;
    schoolName: string;
    textbookSet: TextbookSet;
    primarySubjectId: string;
    announcementBanner: string;
  }) => ClassroomGrade10 | null;
  teacherCreateAssignment: (
    classroomId: string,
    payload: {
      title: string;
      description: string;
      subjectId: string;
      chapterNumber: number;
      deliveryMode: AssignmentDeliveryMode;
      durationMinutes: number;
      dueDate: string;
      strictAntiCheat: boolean;
      allowFormulaSheet: boolean;
      questionIds: string[];
      attachments: UploadedAttachmentFile[];
      rubricCriteria: GradingRubricCriterion[];
    }
  ) => void;
  teacherUpdateAssignment: (
    classroomId: string,
    assignmentId: string,
    updates: Partial<
      Pick<
        ClassroomAssignment,
        | 'title'
        | 'description'
        | 'subjectId'
        | 'chapterNumber'
        | 'deliveryMode'
        | 'durationMinutes'
        | 'dueDate'
        | 'strictAntiCheat'
        | 'allowFormulaSheet'
        | 'questionIds'
        | 'attachments'
        | 'rubricCriteria'
        | 'isPublished'
      >
    >
  ) => void;
  teacherDeleteAssignment: (classroomId: string, assignmentId: string) => void;
  studentJoinClassroom: (inviteCode: string) => Promise<{
    success: boolean;
    error?: string;
    classroom?: ClassroomGrade10;
  }>;
  studentSubmitAssignment: (
    classroomId: string,
    assignmentId: string,
    payload: {
      autoGradedScore10?: number;
      writtenWorkLatexOrText?: string;
      pythonCodeSubmitted?: string;
      tabSwitchCount?: number;
      timeSpentSeconds?: number;
    }
  ) => Promise<boolean>;
}

const ClassroomContext = createContext<ClassroomContextValue | null>(null);

export const ClassroomProvider: React.FC<{
  value: ClassroomContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <ClassroomContext.Provider value={value}>{children}</ClassroomContext.Provider>
);

export function useClassroom(): ClassroomContextValue {
  const ctx = useContext(ClassroomContext);
  if (!ctx) throw new Error('useClassroom must be used inside ClassroomProvider');
  return ctx;
}
