import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AnimatedRoseBackdrop } from './components/AnimatedRoseBackdrop';
import { BotanicalLoader } from './components/BotanicalLoader';
import { LandingPage } from './components/LandingPage';
import { LoginView } from './components/LoginView';
import { MemberDashboard } from './components/MemberDashboard';
import { ToastContainer, type ToastItem } from './components/Toast';
import { api, getAuthToken, setAuthToken } from './services/api';
import type { AuthSession, PublicUser } from './types/gardenind';

type ViewState = 'landing' | 'login-member' | 'login-admin' | 'admin' | 'member';
type ThemeMode = 'light' | 'dark';

export default function App() {
  const [view, setView] = useState<ViewState>('landing');
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [theme, setTheme] = useState<ThemeMode>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light',
  );

  // 5-second loader on website open AND when entering Admin/Member Dashboard
  const [splashDone, setSplashDone] = useState(false);
  const [dashboardTransitionRole, setDashboardTransitionRole] = useState<'ADMIN' | 'MEMBER' | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    let active = true;
    api
      .getSession()
      .then((res) => {
        if (!active) return;
        setCurrentUser(res.user);
        setView(res.user.USER_ROLE === 'ADMIN' ? 'admin' : 'member');
      })
      .catch(() => {
        if (!active) return;
        setAuthToken(null);
        setCurrentUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('gardenind_theme', theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const addToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleLoginSuccess = useCallback(
    (session: AuthSession) => {
      setAuthToken(session.token);
      setCurrentUser(session.user);
      setDashboardTransitionRole(session.user.USER_ROLE);
      addToast('success', `Selamat datang, ${session.user.FULL_NAME}.`);
    },
    [addToast],
  );

  const handleDashboardLoaderComplete = useCallback(() => {
    setDashboardTransitionRole((role) => {
      if (role === 'ADMIN') setView('admin');
      else if (role === 'MEMBER') setView('member');
      return null;
    });
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken(null);
    setCurrentUser(null);
    setDashboardTransitionRole(null);
    setView('landing');
    addToast('success', 'Anda telah keluar dari portal.');
  }, [addToast]);

  return (
    <>
      <AnimatedRoseBackdrop />

      {!splashDone && (
        <BotanicalLoader
          durationMs={5000}
          title="GARDENIND MEMBER HUB"
          subtitle="Your Trusted Gardening Partner."
          onComplete={() => setSplashDone(true)}
        />
      )}

      {splashDone && dashboardTransitionRole && (
        <BotanicalLoader
          durationMs={5000}
          title={dashboardTransitionRole === 'ADMIN' ? 'MEMBUKA KONSOLE ADMIN' : 'MEMBUKA PORTAL MEMBER'}
          subtitle={
            currentUser
              ? `Selamat datang, ${currentUser.FULL_NAME} (${currentUser.MEMBER_ID})`
              : 'Your Trusted Gardening Partner.'
          }
          onComplete={handleDashboardLoaderComplete}
        />
      )}

      {view === 'landing' && (
        <LandingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onNavigateMemberLogin={() => setView('login-member')}
          onNavigateAdminLogin={() => setView('login-admin')}
        />
      )}

      {(view === 'login-member' || view === 'login-admin') && (
        <LoginView
          mode={view === 'login-admin' ? 'admin' : 'member'}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => setView('landing')}
          onSwitchMode={(nextMode) => setView(nextMode === 'admin' ? 'login-admin' : 'login-member')}
          onLoginSuccess={handleLoginSuccess}
        />
      )}

      {view === 'admin' && currentUser && currentUser.USER_ROLE === 'ADMIN' && (
        <AdminDashboard
          user={currentUser}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          onToast={addToast}
        />
      )}

      {view === 'member' && currentUser && currentUser.USER_ROLE === 'MEMBER' && (
        <MemberDashboard
          user={currentUser}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          onToast={addToast}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

