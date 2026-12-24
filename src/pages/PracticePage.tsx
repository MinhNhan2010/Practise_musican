import { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, Play, Square, Volume2, SlidersHorizontal } from 'lucide-react';
import { db, OperationType, handleFirestoreError } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import {
  PROGRESSION_PRESETS,
  STRUMMING_PATTERNS,
  getPatternById,
} from '../lib/strummingPatterns';
import { transposeProgression } from '../lib/musicTheory';
import { previewPatternAndLoop } from '../lib/audioSynth';
import {
  calibrateLatencyMs,
  recordAndGradePractice,
  runSimulatedGrade,
} from '../lib/micGrader';
import type { GradeResult } from '../lib/types';
import { StrummingDiagram } from '../components/StrummingDiagram';

interface PracticePageProps {
  onNavigate: (path: string) => void;
}

export function PracticePage({ onNavigate }: PracticePageProps) {
  const { user, ensureSignedIn } = useAuth();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);

  const rawLinkedId = params.get('bai') || '';
  const linkedSongId = rawLinkedId.slice(0, 128);
  const linkedSongTitle = (params.get('ten') || '').slice(0, 200);
  const linkedProg = (params.get('vong') || '').slice(0, 400);
  const linkedKey = (params.get('key') || 'C').slice(0, 12);

  const clampBpm = (n: number) => Math.max(30, Math.min(300, Math.round(n || 70)));
  const clampBars = (n: number) => Math.max(1, Math.min(400, Math.round(n || 8)));

  const [styleId, setStyleId] = useState((params.get('dieu') || 'ballad_co_ban').slice(0, 64));
  const [bpm, setBpm] = useState(clampBpm(Number(params.get('bpm')) || 70));
  const [bars, setBars] = useState(clampBars(Number(params.get('bars')) || 8));
  const [presetId, setPresetId] = useState(linkedProg ? 'custom' : 'v1');
  const [customProg, setCustomProg] = useState(linkedProg || 'Am, Am, F, G, C G, Am, F, G');
  const [transposeSemi, setTransposeSemi] = useState(0);

  const [metroSound, setMetroSound] = useState<'click' | 'hihat' | 'speaker_hihat'>('click');
  const [metroVol, setMetroVol] = useState(0.75);
  const [withMetroInSample, setWithMetroInSample] = useState(true);
  const [saveConsent, setSaveConsent] = useState(true);
  const [latencyMs, setLatencyMs] = useState(45);
  const [calibrating, setCalibrating] = useState(false);
  const [calStatus, setCalStatus] = useState('');

  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);
  const [activeBarIdx, setActiveBarIdx] = useState<number | null>(null);
  const [playingSample, setPlayingSample] = useState(false);
  const stopSampleRef = useRef<(() => void) | null>(null);

  const [practicing, setPracticing] = useState(false);
  const [practiceStatus, setPracticeStatus] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [saveNotice, setSaveNotice] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      stopSampleRef.current?.();
      abortRef.current?.abort();
    };
  }, []);

  const pattern = useMemo(() => getPatternById(styleId), [styleId]);

  const baseProg = useMemo(() => {
    if (presetId === 'none') return '';
    if (presetId === 'custom') return customProg;
    return PROGRESSION_PRESETS.find((p) => p.id === presetId)?.progression || 'C, G, Am, F';
  }, [presetId, customProg]);

  const transposedProg = useMemo(() => {
    if (!baseProg) return '';
    return transposeProgression(baseProg, transposeSemi, linkedKey);
  }, [baseProg, transposeSemi, linkedKey]);

  const chordList = useMemo(() => {
    if (!transposedProg) return Array.from({ length: bars }, () => '');
    const tokens = transposedProg
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!tokens.length) return Array.from({ length: bars }, () => 'C');
    return Array.from({ length: bars }, (_, i) => tokens[i % tokens.length].split(/\s+/)[0]);
  }, [transposedProg, bars]);

  const handlePreviewMetronome = () => {
    if (playingSample) {
      stopSampleRef.current?.();
      return;
    }
    setPlayingSample(true);
    stopSampleRef.current = previewPatternAndLoop(
      {
        ...pattern,
        steps: pattern.steps.map((s) => ({ ...s, action: '' })),
      },
      bpm,
      [''],
      2,
      true,
      metroSound,
      metroVol,
      (_b, sIdx) => setActiveStepIdx(sIdx),
      () => {
        setPlayingSample(false);
        setActiveStepIdx(null);
      }
    );
  };

  const handlePlaySample = () => {
    if (playingSample) {
      stopSampleRef.current?.();
      return;
    }
    setPlayingSample(true);
    stopSampleRef.current = previewPatternAndLoop(
      pattern,
      bpm,
      chordList.map((c) => c || 'Am'),
      8,
      withMetroInSample,
      metroSound,
      metroVol,
      (bIdx, sIdx) => {
        setActiveBarIdx(bIdx);
        setActiveStepIdx(sIdx);
      },
      () => {
        setPlayingSample(false);
        setActiveBarIdx(null);
        setActiveStepIdx(null);
      }
    );
  };

  const handleCalibrate = async () => {
    setCalibrating(true);
    setCalStatus('Đang phát 8 tiếng click để đo độ trễ…');
    try {
      const measured = await calibrateLatencyMs((step, total) => {
        setCalStatus(`Đang đo click ${step}/${total}…`);
      });
      setLatencyMs(measured);
      setCalStatus(`Đã hiệu chỉnh độ trễ: ${measured} ms.`);
    } catch {
      setCalStatus('Không thể truy cập micro để hiệu chỉnh. Đang dùng mặc định 45 ms.');
    } finally {
      setCalibrating(false);
    }
  };

  const saveSessionToCloud = async (res: GradeResult) => {
    if (!saveConsent) return;
    const u = user || (await ensureSignedIn());
    if (!u) return;
    try {
      let verifiedSongId = '';
      if (linkedSongId) {
        try {
          const snap = await getDoc(doc(db, 'songs', linkedSongId));
          if (snap.exists()) verifiedSongId = linkedSongId;
        } catch {
          verifiedSongId = '';
        }
      }
      await addDoc(collection(db, 'practiceSessions'), {
        mode: 'drill',
        songId: verifiedSongId,
        songTitle: (linkedSongTitle || `Luyện điệu ${pattern.name}`).slice(0, 200),
        styleId: pattern.id,
        styleName: pattern.name,
        bpm: clampBpm(bpm),
        bars: clampBars(chordList.length),
        chordProgression: (transposedProg || 'Không kiểm tra hợp âm').slice(0, 400),
        rhythmScore: res.rhythmScore,
        chordScore: res.chordScore,
        overallScore: res.overallScore,
        avgOffsetMs: res.avgOffsetMs,
        feedback: res.feedback.slice(0, 500),
        ownerId: u.uid,
        createdAt: new Date().toISOString(),
      });
      setSaveNotice('Đã lưu kết quả buổi tập vào Tiến trình.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'practiceSessions');
    }
  };

  const handleStartPractice = async (simulate = false) => {
    setGrade(null);
    setSaveNotice('');
    if (playingSample) stopSampleRef.current?.();
    setPracticing(true);
    try {
      let result: GradeResult;
      if (simulate) {
        result = runSimulatedGrade(chordList, bpm);
      } else {
        const ctrl = new AbortController();
        abortRef.current = ctrl;
        result = await recordAndGradePractice({
          chords: chordList,
          bpm,
          beatsPerBar: pattern.beatsPerBar,
          latencyMs,
          metronomeSound: metroSound,
          metronomeVolume: metroVol,
          abortSignal: ctrl.signal,
          onBeat: (phase, bar, beat, level) => {
            setMicLevel(level);
            setActiveBarIdx(phase === 'play' ? bar - 1 : null);
            setPracticeStatus(
              phase === 'countin'
                ? `Đếm vào nhịp: ${beat}/${pattern.beatsPerBar}`
                : `Đang ghi ô ${bar}/${chordList.length} · phách ${beat}`
            );
          },
        });
      }
      setGrade(result);
      if (saveConsent && user) {
        await saveSessionToCloud(result);
      }
    } catch (err: unknown) {
      if ((err as Error)?.message !== 'ABORTED') {
        setPracticeStatus('Không truy cập được micro — hãy dùng nút "Chấm thử (bản mô phỏng)".');
      }
    } finally {
      setPracticing(false);
      setActiveBarIdx(null);
      setMicLevel(0);
      abortRef.current = null;
    }
  };

  return (
    <div>
      {linkedSongTitle && (
        <div style={{ marginTop: 10 }}>
          <a
            href={`/bai-hat#${linkedSongId}`}
            className="btn btn-sm"
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`/bai-hat#${linkedSongId}`);
            }}
          >
            <ArrowLeft size={14} /> Quay lại bài: {linkedSongTitle}
          </a>
        </div>
      )}

      <header className="gc-banner">
        <h1>Luyện tập</h1>
        <span className="gc-banner-sub">11 mẫu điệu đệm · đếm nhịp · chấm điểm qua micro</span>
      </header>

      {/* Step 1 */}
      <section className="card">
        <h2 className="section-label">1. CHỌN ĐIỆU</h2>
        <div className="form-grid-3" style={{ marginBottom: 14 }}>
          <div className="form-field">
            <label htmlFor="styleSel">Điệu</label>
            <select
              id="styleSel"
              className="select"
              value={styleId}
              onChange={(e) => setStyleId(e.target.value)}
            >
              {STRUMMING_PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.meter})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="bpmInput">Tốc độ (BPM)</label>
            <input
              id="bpmInput"
              type="number"
              className="input"
              min={40}
              max={200}
              value={bpm}
              onChange={(e) => setBpm(Math.max(40, Math.min(200, Number(e.target.value) || 70)))}
            />
          </div>
          <div className="form-field">
            <label htmlFor="barsSel">Số ô</label>
            <select
              id="barsSel"
              className="select"
              value={bars}
              onChange={(e) => setBars(Number(e.target.value))}
            >
              <option value={4}>4 ô</option>
              <option value={8}>8 ô</option>
              <option value={16}>16 ô</option>
            </select>
          </div>
        </div>

        <div className="form-grid-3" style={{ marginBottom: 14 }}>
          <div className="form-field">
            <label htmlFor="presetSel">Vòng hợp âm</label>
            <select
              id="presetSel"
              className="select"
              value={presetId}
              onChange={(e) => setPresetId(e.target.value)}
            >
              {PROGRESSION_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label>Tông (dịch nửa cung)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setTransposeSemi((s) => s - 1)}
              >
                −
              </button>
              <span className="badge badge-teal" style={{ minWidth: 64, justifyContent: 'center' }}>
                {transposeSemi === 0 ? 'Gốc' : `${transposeSemi > 0 ? '+' : ''}${transposeSemi}`}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setTransposeSemi((s) => s + 1)}
              >
                +
              </button>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="metroSel">Nghe nhịp bằng</label>
            <select
              id="metroSel"
              className="select"
              value={metroSound}
              onChange={(e) =>
                setMetroSound(e.target.value as 'click' | 'hihat' | 'speaker_hihat')
              }
            >
              <option value="click">Tai nghe · click</option>
              <option value="hihat">Tai nghe · hi-hat</option>
              <option value="speaker_hihat">Loa · hi-hat (máy tự lọc)</option>
            </select>
          </div>
        </div>

        {presetId === 'custom' && (
          <div className="form-field" style={{ marginBottom: 14 }}>
            <label htmlFor="customProg">Nhập vòng hợp âm (cách nhau dấu phẩy)</label>
            <input
              id="customProg"
              type="text"
              className="input"
              value={customProg}
              onChange={(e) => setCustomProg(e.target.value)}
            />
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
            <Volume2 size={16} />
            <span>Âm lượng nhịp: {Math.round(metroVol * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={metroVol}
              onChange={(e) => setMetroVol(Number(e.target.value))}
            />
          </label>
          <button type="button" className="btn btn-sm" onClick={handlePreviewMetronome}>
            {playingSample ? <Square size={13} /> : <Play size={13} />} Nghe thử
          </button>
        </div>

        <div
          style={{
            background: '#fff',
            border: '1px solid var(--line)',
            borderRadius: 12,
            padding: 14,
          }}
        >
          <div className="section-label" style={{ marginBottom: 6 }}>
            Cách đánh 1 ô nhịp
          </div>
          <StrummingDiagram pattern={pattern} activeStepIndex={activeStepIdx} />

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              marginTop: 12,
            }}
          >
            <button type="button" className="btn btn-teal btn-sm" onClick={handlePlaySample}>
              {playingSample ? <Square size={13} /> : <Play size={13} />} Nghe mẫu (máy đánh, 8 ô)
            </button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={withMetroInSample}
                onChange={(e) => setWithMetroInSample(e.target.checked)}
              />
              Kèm nhịp
            </label>
          </div>
        </div>
      </section>

      {/* Step 2 */}
      <section className="card">
        <h2 className="section-label">2. TẬP</h2>
        <div className="badges-row" style={{ marginBottom: 12 }}>
          {chordList.map((c, idx) => (
            <span
              key={idx}
              className={`badge${activeBarIdx === idx ? ' badge-amber' : ''}`}
            >
              Ô {idx + 1}: {c || 'Tự do'}
            </span>
          ))}
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontSize: '0.88rem',
            marginBottom: 14,
          }}
        >
          <input
            type="checkbox"
            checked={saveConsent}
            onChange={(e) => setSaveConsent(e.target.checked)}
          />
          <span>Lưu điểm vào Tiến trình (tài khoản Google)</span>
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          {!practicing ? (
            <>
              <button
                type="button"
                className="btn btn-dark"
                onClick={() => handleStartPractice(false)}
              >
                ▶ Bắt đầu: đếm {pattern.beatsPerBar} tiếng rồi vào đàn
              </button>
              <button type="button" className="btn" onClick={() => handleStartPractice(true)}>
                Chấm thử (bản mô phỏng)
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-orange"
              onClick={() => abortRef.current?.abort()}
            >
              <Square size={14} /> Dừng tập
            </button>
          )}
          {practiceStatus && <span className="badge badge-amber">{practiceStatus}</span>}
        </div>

        {practicing && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
              Mức âm thanh micro
            </div>
            <div className="style-bar" style={{ height: 10 }}>
              <div
                className="style-bar-fill"
                style={{ width: `${Math.round(micLevel * 100)}%`, transition: 'width 60ms linear' }}
              />
            </div>
          </div>
        )}

        {grade && (
          <div
            style={{
              marginTop: 16,
              padding: 16,
              borderRadius: 12,
              background: '#ffffff',
              border: '1px solid var(--line)',
            }}
          >
            <div className="badges-row" style={{ marginTop: 0 }}>
              <span className="badge badge-teal">Tổng điểm: {grade.overallScore}/100</span>
              <span className="badge">Nhịp: {grade.rhythmScore}/100</span>
              <span className="badge">Hợp âm: {grade.chordScore}/100</span>
              <span className="badge">Lệch TB: {grade.avgOffsetMs} ms</span>
            </div>
            <p style={{ margin: '6px 0 12px' }}>{grade.feedback}</p>

            <div className="beat-grid" style={{ marginBottom: 12 }}>
              {grade.bars.map((bg) => (
                <div
                  key={bg.bar}
                  className="bar-card"
                  style={{
                    borderColor: bg.chordMatch ? '#86efac' : '#fca5a5',
                    background: bg.chordMatch ? '#f0fdf4' : '#fef2f2',
                  }}
                >
                  <div className="bar-header">
                    <span>Ô {bg.bar}</span>
                    <span>{bg.rhythmScore}đ</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    Mục tiêu: {bg.expectedChord}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    Nghe: {bg.detectedChord} · lệch {bg.avgOffsetMs} ms
                  </div>
                </div>
              ))}
            </div>

            {!user && saveConsent && (
              <button
                type="button"
                className="btn btn-teal btn-sm"
                onClick={() => saveSessionToCloud(grade)}
              >
                Đăng nhập Google để lưu kết quả này
              </button>
            )}
            {saveNotice && <div className="alert-success" style={{ marginTop: 10 }}>{saveNotice}</div>}
          </div>
        )}
      </section>

      {/* Latency calibration */}
      <details className="card">
        <summary
          style={{
            cursor: 'pointer',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <SlidersHorizontal size={16} /> Thiết bị &amp; độ trễ — chỉ cần khi dùng tai nghe (hiện tại:{' '}
          {latencyMs} ms)
        </summary>
        <div style={{ marginTop: 12 }}>
          <p className="helper-text">
            Phát 8 tiếng click liên tiếp qua loa và đo độ trễ phản xạ tới micro để chấm nhịp chính
            xác hơn.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={calibrating}
              onClick={handleCalibrate}
            >
              {calibrating ? 'Đang hiệu chỉnh…' : 'Hiệu chỉnh độ trễ'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setLatencyMs(45);
                setCalStatus('Đã đặt lại độ trễ mặc định (45 ms).');
              }}
            >
              Xoá
            </button>
            {calStatus && <span style={{ fontSize: '0.88rem', color: 'var(--teal-dark)' }}>{calStatus}</span>}
          </div>
        </div>
      </details>
    </div>
  );
}
