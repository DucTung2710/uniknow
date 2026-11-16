import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { UiverseToastStack } from './components/layout/TopNavbar';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { SubjectLearning } from './pages/SubjectLearning';
import { ExamRoom } from './pages/ExamRoom';
import { Arena1v1 } from './pages/Arena1v1';
import { Leaderboard } from './pages/Leaderboard';
import { AdminPortal } from './pages/AdminPortal';
import { FeedbackHub } from './pages/FeedbackHub';
import { TeacherPortal } from './pages/TeacherPortal';
import { ExamHub } from './pages/ExamHub';
import { OfflineIndicator } from './components/uiverse/PWAComponents';

const MainRouter: React.FC = () => {
  const { route } = useApp();

  return (
    <>
      <OfflineIndicator />
      <AppShell>
        {route === 'landing' && <LandingPage />}
        {route === 'auth' && <AuthPage />}
        {route === 'dashboard' && <StudentDashboard />}
        {route === 'learn' && <SubjectLearning />}
        {route === 'exam_hub' && <ExamHub />}
        {route === 'exam' && <ExamRoom />}
        {route === 'arena' && <Arena1v1 />}
        {route === 'leaderboard' && <Leaderboard />}
        {route === 'feedback' && <FeedbackHub />}
        {route === 'teacher' && <TeacherPortal />}
        {route === 'admin' && <AdminPortal />}
      </AppShell>
      <UiverseToastStack />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}

export default App;
