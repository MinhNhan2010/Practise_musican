import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getStandaloneSignInUrl } from './lib/firebase';
import { Navbar, type AppRoute } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { SongPage } from './pages/SongPage';
import { PracticePage } from './pages/PracticePage';
import { ProgressPage } from './pages/ProgressPage';
import { LoginPage } from './pages/LoginPage';
import { ExternalLink, X } from 'lucide-react';

function resolveRoute(pathname: string): AppRoute {
  if (pathname.startsWith('/bai-hat')) return '/bai-hat';
  if (pathname.startsWith('/luyen-tap')) return '/luyen-tap';
  if (pathname.startsWith('/tien-trinh')) return '/tien-trinh';
  if (pathname.startsWith('/dang-nhap')) return '/dang-nhap';
  return '/trang-chu';
}

function AppShell() {
  const { authNotice, clearAuthNotice } = useAuth();
  const [route, setRoute] = useState<AppRoute>(() => resolveRoute(window.location.pathname));

  useEffect(() => {
    const sync = () => setRoute(resolveRoute(window.location.pathname));
    window.addEventListener('popstate', sync);
    if (window.location.pathname === '/') {
      window.history.replaceState(null, '', '/trang-chu');
      setRoute('/trang-chu');
    }
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const navigate = useCallback((path: string) => {
    window.history.pushState(null, '', path);
    const url = new URL(path, window.location.origin);
    setRoute(resolveRoute(url.pathname));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const titles: Record<AppRoute, string> = {
      '/trang-chu': 'Guitar Coach · Học đệm guitar',
      '/bai-hat': 'Guitar Coach · Bài hát',
      '/luyen-tap': 'Guitar Coach — luyện đệm theo nhịp',
      '/tien-trinh': 'Guitar Coach · Tiến trình luyện tập',
      '/dang-nhap': 'Guitar Coach · Đăng nhập',
    };
    document.title = titles[route];
  }, [route]);

  return (
    <div className="gc-shell">
      <Navbar route={route} onNavigate={navigate} />

      <main className="gc-main">
        {authNotice && route !== '/dang-nhap' && (
          <div className="notice-banner">
            <span>{authNotice.message}</span>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {authNotice.needsExternalBrowser && (
                <a
                  href={getStandaloneSignInUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                >
                  Open in Browser to Sign In <ExternalLink size={13} />
                </a>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={clearAuthNotice}
                aria-label="Đóng thông báo"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        {route === '/trang-chu' && <HomePage onNavigate={navigate} />}
        {route === '/bai-hat' && <SongPage onNavigate={navigate} />}
        {route === '/luyen-tap' && <PracticePage onNavigate={navigate} />}
        {route === '/tien-trinh' && <ProgressPage onNavigate={navigate} />}
        {route === '/dang-nhap' && <LoginPage onNavigate={navigate} />}
      </main>

      <footer className="gc-footer">
        <strong>Guitar Coach</strong> — hệ thống hướng dẫn tự học đệm guitar acoustic cho người mới.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
