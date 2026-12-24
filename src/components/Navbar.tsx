import { useAuth } from '../context/AuthContext';

export type AppRoute = '/trang-chu' | '/bai-hat' | '/luyen-tap' | '/tien-trinh' | '/dang-nhap';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (path: string) => void;
}

export function Navbar({ route, onNavigate }: NavbarProps) {
  const { user, logout } = useAuth();

  const linkClass = (target: AppRoute) =>
    `gc-nav-link${route === target ? ' active' : ''}`;

  return (
    <div className="gc-nav-wrap">
      <nav id="gcNav" className="gc-nav" aria-label="Chính">
        <a
          href="/trang-chu"
          className="gc-brand"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/trang-chu');
          }}
        >
          <span>Guitar Coach</span>
        </a>

        <svg
          className="gc-leaf-badge"
          viewBox="0 0 80 64"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M40 4C31 18 25 32 30 56C36 42 39 28 40 4Z"
            fill="#0B84A5"
          />
          <path
            d="M14 22C28 24 38 34 39 58C26 46 18 35 14 22Z"
            fill="#1497BA"
            opacity="0.92"
          />
          <path
            d="M66 22C52 24 42 34 41 58C54 46 62 35 66 22Z"
            fill="#086884"
            opacity="0.9"
          />
        </svg>

        <div className="gc-nav-links">
          <a
            href="/trang-chu"
            className={linkClass('/trang-chu')}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/trang-chu');
            }}
          >
            Trang chủ
          </a>
          <a
            href="/bai-hat"
            className={linkClass('/bai-hat')}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/bai-hat');
            }}
          >
            Chọn bài
          </a>
          <a
            href="/luyen-tap"
            className={linkClass('/luyen-tap')}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/luyen-tap');
            }}
          >
            Luyện tập
          </a>
          <a
            href="/tien-trinh"
            className={linkClass('/tien-trinh')}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/tien-trinh');
            }}
          >
            Tiến trình
          </a>
          {user ? (
            <span className="gc-user-chip">
              <span>{user.displayName?.split(' ').slice(-2).join(' ') || user.email?.split('@')[0]}</span>
              <button type="button" className="gc-user-btn" onClick={() => logout()}>
                Thoát
              </button>
            </span>
          ) : (
            <a
              href={`/dang-nhap?tiep=${encodeURIComponent(window.location.pathname + window.location.hash)}`}
              className={linkClass('/dang-nhap')}
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/dang-nhap');
              }}
            >
              Đăng nhập
            </a>
          )}
        </div>
      </nav>
    </div>
  );
}
