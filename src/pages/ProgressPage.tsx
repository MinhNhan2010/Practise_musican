import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import type { BarReport, ChordVersion, PracticeSession } from '../lib/types';

interface ProgressPageProps {
  onNavigate: (path: string) => void;
}

export function ProgressPage({ onNavigate }: ProgressPageProps) {
  const { user, loading } = useAuth();
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [versions, setVersions] = useState<ChordVersion[]>([]);
  const [reports, setReports] = useState<BarReport[]>([]);

  useEffect(() => {
    if (!user) {
      setSessions([]);
      setVersions([]);
      setReports([]);
      return;
    }

    const qSess = query(collection(db, 'practiceSessions'), where('ownerId', '==', user.uid));
    const unsubSess = onSnapshot(
      qSess,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PracticeSession, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setSessions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'practiceSessions')
    );

    const qVer = query(collection(db, 'chordVersions'), where('ownerId', '==', user.uid));
    const unsubVer = onSnapshot(
      qVer,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChordVersion, 'id'>) }))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setVersions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chordVersions')
    );

    const qRep = query(collection(db, 'barReports'), where('ownerId', '==', user.uid));
    const unsubRep = onSnapshot(
      qRep,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BarReport, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setReports(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'barReports')
    );

    return () => {
      unsubSess();
      unsubVer();
      unsubRep();
    };
  }, [user]);

  if (loading) {
    return (
      <div>
        <header className="gc-banner">
          <h1>Tiến trình</h1>
          <span className="gc-banner-sub">Đánh giá quá trình luyện tập và đệm bài</span>
        </header>
        <div className="card">Đang tải…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div>
        <header className="gc-banner">
          <h1>Tiến trình</h1>
          <span className="gc-banner-sub">Đánh giá quá trình luyện tập và đệm bài</span>
        </header>
        <div className="card">
          <p className="helper-text">
            Đăng nhập bằng Google để xem lại lịch sử luyện điệu, điểm nhịp trung bình, bản hợp âm
            tự sửa và các ô bạn đã báo sai.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a
              href="/dang-nhap"
              className="btn btn-dark"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/dang-nhap');
              }}
            >
              Đăng nhập
            </a>
            <a
              href="/luyen-tap"
              className="btn"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/luyen-tap');
              }}
            >
              Dùng thử không cần tài khoản →
            </a>
          </div>
        </div>
      </div>
    );
  }

  const avgRhythm = sessions.length
    ? Math.round(sessions.reduce((s, x) => s + x.rhythmScore, 0) / sessions.length)
    : 0;
  const avgChord = sessions.length
    ? Math.round(sessions.reduce((s, x) => s + x.chordScore, 0) / sessions.length)
    : 0;

  return (
    <div>
      <header className="gc-banner">
        <h1>Tiến trình</h1>
        <span className="gc-banner-sub">Đánh giá quá trình luyện tập và đệm bài</span>
      </header>

      <div className="stats-grid">
        <div className="stat-box">
          <div className="stat-value">{sessions.length}</div>
          <div className="stat-label">Buổi đã lưu</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{avgRhythm}</div>
          <div className="stat-label">Điểm nhịp TB</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{avgChord}</div>
          <div className="stat-label">Điểm hợp âm TB</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{versions.length}</div>
          <div className="stat-label">Bản hợp âm riêng</div>
        </div>
      </div>

      <section className="card">
        <h2 className="section-label">LỊCH SỬ LUYỆN TẬP &amp; KIỂM TRA</h2>
        {sessions.length === 0 ? (
          <p className="helper-text" style={{ marginBottom: 0 }}>
            Chưa có buổi tập nào. Hãy vào trang <a href="/luyen-tap" onClick={(e) => { e.preventDefault(); onNavigate('/luyen-tap'); }}>Luyện tập</a> hoặc <a href="/bai-hat#uzOE3c12w0U" onClick={(e) => { e.preventDefault(); onNavigate('/bai-hat#uzOE3c12w0U'); }}>Chọn bài</a> để bắt đầu!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {sessions.slice(0, 15).map((s) => (
              <div
                key={s.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--line)',
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 4,
                  }}
                >
                  <strong>{s.songTitle}</strong>
                  <span className="badge badge-teal">{s.overallScore}/100</span>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
                  {s.styleName} · {s.bpm} BPM · {s.bars} ô · Nhịp {s.rhythmScore}đ · Hợp âm{' '}
                  {s.chordScore}đ · Lệch {s.avgOffsetMs} ms
                </div>
                <div style={{ fontSize: '0.86rem' }}>{s.feedback}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="analysis-grid">
        <section className="card" style={{ marginBottom: 0 }}>
          <h2 className="section-label">BẢN HỢP ÂM ĐÃ SỬA ({versions.length})</h2>
          {versions.length === 0 ? (
            <p className="helper-text" style={{ marginBottom: 0 }}>
              Chưa có bản chỉnh sửa riêng nào.
            </p>
          ) : (
            versions.map((v) => (
              <div key={v.id} className="style-item">
                <div className="style-head">
                  <span>{v.versionName}</span>
                  <a
                    href={`/bai-hat#${v.songId}`}
                    className="btn btn-sm"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`/bai-hat#${v.songId}`);
                    }}
                  >
                    Mở bài
                  </a>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>{v.songTitle}</div>
              </div>
            ))
          )}
        </section>

        <section className="card" style={{ marginBottom: 0 }}>
          <h2 className="section-label">BÁO CÁO Ô SAI ({reports.length})</h2>
          {reports.length === 0 ? (
            <p className="helper-text" style={{ marginBottom: 0 }}>
              Chưa có báo cáo nào.
            </p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="style-item">
                <strong>{r.songTitle}</strong>
                <div style={{ fontSize: '0.84rem', color: 'var(--orange)' }}>
                  Ô đánh dấu: {r.barNumbers}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
