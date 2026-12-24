import { ArrowRight, Music, Headphones, Award } from 'lucide-react';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <div>
      <section className="hero-card">
        <div>
          <span className="badge badge-teal" style={{ marginBottom: 14 }}>
            Tự học đệm guitar acoustic
          </span>
          <h1 className="hero-title">Học đệm guitar</h1>
          <p
            style={{
              fontSize: '1.18rem',
              color: 'var(--ink-muted)',
              margin: '0 0 22px',
              maxWidth: 480,
            }}
          >
            Tự học đệm một bài mới từ con số 0: nghe rõ hợp âm theo phách, chọn đúng điệu quạt,
            chia đoạn để tập chậm và kiểm tra nhịp bằng micro.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <a
              href="/bai-hat#uzOE3c12w0U"
              className="btn btn-teal"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/bai-hat#uzOE3c12w0U');
              }}
            >
              Bắt đầu ngay <ArrowRight size={16} />
            </a>
            <a
              href="/luyen-tap"
              className="btn btn-dark"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/luyen-tap');
              }}
            >
              Vào luyện tập →
            </a>
          </div>
        </div>

        <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center' }}>
          <svg
            viewBox="0 0 360 280"
            style={{ width: '100%', maxWidth: 340, height: 'auto' }}
            fill="none"
          >
            <ellipse cx="195" cy="145" rx="135" ry="110" fill="#DFF2F7" />
            <circle cx="95" cy="80" r="46" fill="#FEF3C7" />
            <circle cx="285" cy="210" r="36" fill="#FFEDD5" />
            {/* Stylized Acoustic Guitar */}
            <g transform="translate(115, 22) rotate(18 70 120)">
              <rect x="61" y="0" width="18" height="122" rx="4" fill="#1C1C1A" />
              <rect x="57" y="-6" width="26" height="22" rx="5" fill="#0B84A5" />
              <circle cx="62" cy="2" r="2.2" fill="#FEF3C7" />
              <circle cx="78" cy="2" r="2.2" fill="#FEF3C7" />
              <circle cx="62" cy="10" r="2.2" fill="#FEF3C7" />
              <circle cx="78" cy="10" r="2.2" fill="#FEF3C7" />
              <path
                d="M70 100C40 100 28 118 32 138C35 152 44 156 40 168C24 182 18 206 32 226C44 242 58 248 70 248C82 248 96 242 108 226C122 206 116 182 100 168C96 156 105 152 108 138C112 118 100 100 70 100Z"
                fill="#D97706"
              />
              <path
                d="M70 112C48 112 40 126 43 142C45 152 52 156 49 166C36 178 32 198 43 215C52 229 61 234 70 234C79 234 88 229 97 215C108 198 104 178 91 166C88 156 95 152 97 142C100 126 92 112 70 112Z"
                fill="#F59E0B"
                opacity="0.9"
              />
              <circle cx="70" cy="152" r="18" fill="#1C1C1A" stroke="#FEF3C7" strokeWidth="3" />
              <rect x="48" y="200" width="44" height="9" rx="3" fill="#1C1C1A" />
              <line x1="65" y1="12" x2="65" y2="202" stroke="#FAF8F5" strokeWidth="1" opacity="0.8" />
              <line x1="70" y1="12" x2="70" y2="202" stroke="#FAF8F5" strokeWidth="1" opacity="0.8" />
              <line x1="75" y1="12" x2="75" y2="202" stroke="#FAF8F5" strokeWidth="1" opacity="0.8" />
            </g>
          </svg>
        </div>
      </section>

      <h2 className="section-label" style={{ marginBottom: 12 }}>
        Cách học 3 bước
      </h2>
      <div className="steps-grid">
        <div className="step-card">
          <div className="step-num">1</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Music size={18} color="#0B84A5" />
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Chọn bài</h3>
          </div>
          <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: '0.94rem' }}>
            Dán link YouTube, nhập tên bài + ca sĩ, tải file nhạc trực tiếp hoặc chọn từ kho bài
            đã phân tích sẵn.
          </p>
        </div>

        <div className="step-card">
          <div className="step-num">2</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Headphones size={18} color="#0B84A5" />
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Hiểu bài</h3>
          </div>
          <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: '0.94rem' }}>
            Xem tông, nhịp BPM, gợi ý capo, top 3 điệu nên đệm, sơ đồ thế tay hợp âm SVG và nghe
            lưới hợp âm theo từng phách.
          </p>
        </div>

        <div className="step-card">
          <div className="step-num">3</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Award size={18} color="#0B84A5" />
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Tập và được chấm</h3>
          </div>
          <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: '0.94rem' }}>
            Tập 11 mẫu điệu theo vòng hợp âm của bài, hiệu chỉnh độ trễ loa–mic và xem điểm nhịp,
            độ khớp hợp âm theo từng ô.
          </p>
        </div>
      </div>
    </div>
  );
}
