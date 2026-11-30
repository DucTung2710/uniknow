import React, { createContext, useContext } from 'react';
import type {
  ExamAttempt,
  LiveTournament,
  NoctoriumExamSessionRequest,
  Question,
} from '../types';

export interface ExamContextValue {
  questions: Question[];
  examAttempts: ExamAttempt[];
  recordExamAttempt: (attempt: ExamAttempt) => void;
  liveTournaments: LiveTournament[];
  noctoriumExamRequest: NoctoriumExamSessionRequest | null;
  launchNoctoriumExam: (req: NoctoriumExamSessionRequest) => void;
  clearNoctoriumExam: () => void;
}

const ExamContext = createContext<ExamContextValue | null>(null);

export const ExamProvider: React.FC<{
  value: ExamContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <ExamContext.Provider value={value}>{children}</ExamContext.Provider>
);

export function useExam(): ExamContextValue {
  const ctx = useContext(ExamContext);
  if (!ctx) throw new Error('useExam must be used inside ExamProvider');
  return ctx;
}
