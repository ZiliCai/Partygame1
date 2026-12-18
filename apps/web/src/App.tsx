import { Suspense } from 'react';
import { createBrowserRouter, RouterProvider, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InviteGate } from './components/InviteGate';
import { AuthProvider, useAuth } from './context/AuthContext';
import { lazyPage } from './lib/lazyPage';
import { HomePage } from './pages/HomePage';

const ReportsPage = lazyPage(() => import('./pages/ReportsPage'), 'ReportsPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'), 'ProfilePage');
const LookPage = lazyPage(() => import('./pages/LookPage'), 'LookPage');
const LeaderboardPage = lazyPage(() => import('./pages/LeaderboardPage'), 'LeaderboardPage');
const BadgesPage = lazyPage(() => import('./pages/BadgesPage'), 'BadgesPage');
const HistoryPage = lazyPage(() => import('./pages/HistoryPage'), 'HistoryPage');
const RoomPage = lazyPage(() => import('./pages/RoomPage'), 'RoomPage');
const PrivacyPage = lazyPage(() => import('./pages/PrivacyPage'), 'PrivacyPage');

function Loading() {
  return (
    <div className="app-shell flex items-center justify-center text-sm text-[#574C41]">
      <span className="on-table rounded-full px-4 py-2">正在打开…</span>
    </div>
  );
}

function Pages() {
  const { needsInvite, user } = useAuth();
  const { pathname } = useLocation();
  // The address stays as it is, so a shared room link opens that room right after the code is accepted.
  if (needsInvite && !user && pathname !== '/privacy') return <InviteGate />;
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/profile/look" element={<LookPage />} />
      <Route path="/leaderboard" element={<LeaderboardPage />} />
      <Route path="/profile/badges" element={<BadgesPage />} />
      <Route path="/profile/history" element={<HistoryPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/room/:code" element={<RoomPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// A data router lets the room protect browser back and in-app links with the same leave dialog.
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <Suspense fallback={<Loading />}>
        <Pages />
      </Suspense>
    ),
  },
]);

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ErrorBoundary>
  );
}
