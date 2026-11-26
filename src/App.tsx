import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { UiverseToastStack } from './components/layout/ToastStack';
import { UiverseQuantumLoader } from './components/uiverse';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { OfflineIndicator } from './components/uiverse/PWAComponents';

const SubjectLearning = lazy(() =>
  import('./pages/SubjectLearning').then((m) => ({ default: m.SubjectLearning }))
);
const ExamHub = lazy(() =>
  import('./pages/ExamHub').then((m) => ({ default: m.ExamHub }))
);
const ExamRoom = lazy(() =>
  import('./pages/ExamRoom').then((m) => ({ default: m.ExamRoom }))
);
const Arena1v1 = lazy(() =>
  import('./pages/Arena1v1').then((m) => ({ default: m.Arena1v1 }))
);
const Leaderboard = lazy(() =>
  import('./pages/Leaderboard').then((m) => ({ default: m.Leaderboard }))
);
const FeedbackHub = lazy(() =>
  import('./pages/FeedbackHub').then((m) => ({ default: m.FeedbackHub }))
);
const TeacherPortal = lazy(() =>
  import('./pages/TeacherPortal').then((m) => ({ default: m.TeacherPortal }))
);
const AdminPortal = lazy(() =>
  import('./pages/AdminPortal').then((m) => ({ default: m.AdminPortal }))
);

const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center p-8">
    <UiverseQuantumLoader label="Đang tải phân hệ học tập..." />
  </div>
);

const MainRouter: React.FC = () => {
  const { route } = useApp();

  return (
    <>
      <OfflineIndicator />
      <AppShell>
        <Suspense fallback={<PageLoader />}>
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
        </Suspense>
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
