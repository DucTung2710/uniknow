import React, { createContext, useContext } from 'react';
import type { ClientUser, TeacherProofDocumentType, TextbookSet } from '../types';

export interface AuthContextValue {
  currentUser: ClientUser | null;
  login: (
    identifier: string,
    password: string,
    rememberDevice?: boolean,
    mathChallengeAnswer?: string,
    turnstileToken?: string
  ) => Promise<{
    success: boolean;
    error?: string;
    isBanned?: boolean;
    bannedUser?: ClientUser;
    user?: ClientUser;
    requiresMathChallenge?: boolean;
    lockedSecondsRemaining?: number;
  }>;
  logout: () => void;
  registerStudent: (payload: {
    turnstileToken?: string;
    fullName: string;
    username: string;
    email: string;
    password: string;
    schoolName: string;
    className: string;
    textbookSet: TextbookSet;
    selectedSubjects: string[];
  }) => Promise<{ success: boolean; error?: string; user?: ClientUser }>;
  registerTeacherCanvaFlow: (payload: {
    turnstileToken?: string;
    fullName: string;
    username: string;
    email: string;
    password: string;
    phoneNumber: string;
    schoolName: string;
    provinceCity: string;
    primarySubjectId: string;
    assignedClassNames: string[];
    yearsOfExperience: number;
    proofDocType: TeacherProofDocumentType;
    proofImageDataUrl: string;
    portfolioOrNote: string;
  }) => Promise<{ success: boolean; error?: string; user?: ClientUser }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{
  value: AuthContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
