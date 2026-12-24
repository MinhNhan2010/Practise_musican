import { useAuth } from '../context/AuthContext';
import { getStandaloneSignInUrl, isEmbeddedIframe } from '../lib/firebase';
import { CheckCircle2, ExternalLink } from 'lucide-react';

interface LoginPageProps {
  onNavigate: (path: string) => void;
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const { user, signIn, logout, authNotice } = useAuth();
  const embedded = isEmbeddedIframe();
  const standaloneUrl = getStandaloneSignInUrl();

  const handleGoogleLogin = async () => {
    const res = await signIn();
    if (res.ok) {
      const tiep = new URLSearchParams(window.location.search).get('tiep');
      onNavigate(tiep && tiep.startsWith('/') ? tiep : '/tien-trinh');
    }
  };

  return (
    <div style={{ marginTop: 18 }}>
      <div className="login-split">
        <div className="login-left">
          <h1
            style={{
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontWeight: 400,
              fontSize: '2.4rem',
              margin: 0,
            }}
          >
            Chào bạn!
          </h1>
          <p style={{ margin: 0, opacity: 0.9, fontSize: '1.02rem' }}>
            Đăng nhập để lưu lại hành trình tự học đệm guitar của riêng bạn:
          </p>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.9, opacity: 0.92 }}>
            <li>Lưu các bài hát bạn đã phân tích và bản sửa hợp âm riêng.</li>
            <li>Theo dõi điểm nhịp, độ lệch phách và hợp âm theo tuần.</li>
            <li>Gửi báo cáo ô nhịp sai để cải thiện chất lượng hợp âm.</li>
          </ul>
        </div>

        <div className="login-right">
          {user ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CheckCircle2 size={24} color="#15803D" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    Đã đăng nhập: {user.displayName || user.email}
                  </div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>{user.email}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-teal"
                  onClick={() => onNavigate('/tien-trinh')}
                >
                  Xem tiến trình
                </button>
                <button type="button" className="btn" onClick={() => logout()}>
                  Đăng xuất
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Đăng nhập</h2>
              <p className="helper-text" style={{ margin: 0 }}>
                Sử dụng tài khoản Google để đồng bộ nhanh và an toàn.
              </p>

              {(authNotice || embedded) && (
                <div className="notice-banner" style={{ marginBottom: 0 }}>
                  <span>
                    {authNotice?.message ||
                      'Nếu đang mở trong khung xem trước, hãy mở tab trình duyệt riêng để đăng nhập Google.'}
                  </span>
                  <a
                    href={standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    Open in Browser to Sign In <ExternalLink size={13} />
                  </a>
                </div>
              )}

              <button
                type="button"
                className="btn btn-dark"
                style={{ width: '100%', padding: '12px 16px' }}
                onClick={handleGoogleLogin}
              >
                Sign in with Google
              </button>

              <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                <a
                  href="/luyen-tap"
                  style={{ fontWeight: 600, fontSize: '0.94rem', textDecoration: 'none' }}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/luyen-tap');
                  }}
                >
                  Dùng thử không cần tài khoản →
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
