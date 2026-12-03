import { ClassAdmissionGate } from './components/auth/ClassAdmissionGate';
import React, { Suspense, lazy, useEffect, useState } from 'react';
import type { TeacherTab } from './pages/TeacherPortal';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { UiverseToastStack } from './components/layout/ToastStack';
import { UiverseQuantumLoader } from './components/uiverse/Overlays';
import { LandingPage } from './pages/LandingPage';
import { OfflineIndicator } from './components/uiverse/PWAComponents';
import { PageErrorBoundary } from './components/layout/PageErrorBoundary';

const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const StudentDashboard = lazy(() =>
  import('./pages/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const FocusSession = lazy(() =>
  import('./components/focus/FocusSession').then((m) => ({ default: m.FocusSession }))
);

const SubjectLearning = lazy(() =>
  import('./pages/SubjectLearning').then((m) => ({ default: m.SubjectLearning }))
);
const LabPage = lazy(() =>
  import('./pages/LabPage').then((m) => ({ default: m.LabPage }))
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

const ChatPage = lazy(() =>
  import('./features/chat/ChatPage').then((m) => ({ default: m.ChatPage }))
);

const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center p-8">
    <UiverseQuantumLoader label="Đang tải phân hệ học tập..." />
  </div>
);

const VALID_TEACHER_TABS: TeacherTab[] = [
  'classrooms',
  'requests',
  'roster',
  'assignments',
  'gradebook',
  'analytics',
];

const MainRouter: React.FC = () => {
  const { route, currentUser, setRoute } = useApp();
  const [teacherTab, setTeacherTab] = useState<TeacherTab>(() => {
    try {
      const saved = sessionStorage.getItem('uniknow_teacher_tab') as TeacherTab | null;
      if (saved && VALID_TEACHER_TABS.includes(saved)) return saved;
    } catch {}
    return 'classrooms';
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('uniknow_teacher_tab', teacherTab);
    } catch {}
  }, [teacherTab]);

  return (
    <>
      <OfflineIndicator />
      <ClassAdmissionGate><AppShell teacherTab={teacherTab} onTeacherTabChange={setTeacherTab}>
        <PageErrorBoundary key={route} onReturnHome={() => setRoute('landing')}>
          <Suspense fallback={<PageLoader />}>
            {currentUser && (route === 'dashboard' || route === 'learn') && (
              <FocusSession key={currentUser.id} userId={currentUser.id} />
            )}
            {route === 'not-found' && <main className="min-h-[60vh] flex flex-col items-center justify-center gap-4 p-6 text-center"><h1 className="text-4xl font-bold">404 — Không tìm thấy trang</h1><p>Đường dẫn không tồn tại. Hãy quay lại UniKnow để tiếp tục khám phá.</p><button className="rounded-xl bg-orange-500 px-6 py-3 text-white" onClick={() => setRoute('landing')}>Về trang chủ</button></main>}
            {route === 'landing' && <LandingPage />}
            {route === 'auth' && <AuthPage />}
            {route === 'dashboard' && <StudentDashboard />}
            {route === 'learn' && <SubjectLearning />}
            {route === 'phong-lab' && <LabPage />}
            {route === 'exam_hub' && <ExamHub />}
            {route === 'exam' && <ExamRoom />}
            {route === 'arena' && <Arena1v1 />}
            {route === 'chat' && <ChatPage />}
            {route === 'leaderboard' && <Leaderboard />}
            {route === 'feedback' && <FeedbackHub />}
            {route === 'teacher' && <TeacherPortal activeTab={teacherTab} setActiveTab={setTeacherTab} />}
            {route === 'admin' && <AdminPortal />}
          </Suspense>
        </PageErrorBoundary>
      </AppShell></ClassAdmissionGate>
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
