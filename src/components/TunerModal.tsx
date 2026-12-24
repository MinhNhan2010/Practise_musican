import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X } from 'lucide-react';
import { INSTRUMENT_STRING_LABELS, INSTRUMENT_TUNING_MIDI } from '../lib/tabData';
import { playReferenceString } from '../lib/audioSynth';
import type { TabInstrument } from '../lib/types';

interface TunerModalProps {
  instrument: TabInstrument;
  onClose: () => void;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function detectPitchAutocorrelation(buf: Float32Array, sampleRate: number): number | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.015) return null;

  const minLag = Math.floor(sampleRate / 1000);
  const maxLag = Math.floor(sampleRate / 65);
  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag < Math.min(maxLag, buf.length / 2); lag++) {
    let corr = 0;
    for (let i = 0; i < buf.length - lag; i++) {
      corr += buf[i] * buf[i + lag];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }
  if (bestLag <= 0) return null;
  return sampleRate / bestLag;
}

export function TunerModal({ instrument, onClose }: TunerModalProps) {
  const labels = INSTRUMENT_STRING_LABELS[instrument];
  const tunings = INSTRUMENT_TUNING_MIDI[instrument];
  const [micOn, setMicOn] = useState(false);
  const [detected, setDetected] = useState<{ note: string; freq: number; cents: number } | null>(
    null
  );
  const [error, setError] = useState('');
  const cleanupRef = useRef<(() => void) | null>(null);

  const stopMic = () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    setMicOn(false);
  };

  useEffect(() => () => stopMic(), []);

  const toggleMic = async () => {
    if (micOn) {
      stopMic();
      return;
    }
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setMicOn(true);

      const timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        const freq = detectPitchAutocorrelation(buf, ctx.sampleRate);
        if (!freq) return;
        const midiFloat = 69 + 12 * Math.log2(freq / 440);
        const midiRound = Math.round(midiFloat);
        const cents = Math.round((midiFloat - midiRound) * 100);
        const octave = Math.floor(midiRound / 12) - 1;
        setDetected({
          note: `${NOTE_NAMES[((midiRound % 12) + 12) % 12]}${octave}`,
          freq: Math.round(freq * 10) / 10,
          cents: Math.max(-50, Math.min(50, cents)),
        });
      }, 90);

      cleanupRef.current = () => {
        window.clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
      };
    } catch {
      setError('Không thể truy cập micro. Bạn vẫn có thể bấm các dây bên trên để nghe âm chuẩn.');
    }
  };

  return (
    <div
      className="chord-popover-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Máy chỉnh dây đàn"
      onClick={onClose}
    >
      <div className="chord-popover" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <strong style={{ fontSize: '1.15rem' }}>
            Chuẩn dây đàn ({instrument === 'ukulele' ? 'Ukulele' : 'Guitar'})
          </strong>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: 5 }}>
            <X size={16} />
          </button>
        </div>

        <p className="helper-text" style={{ fontSize: '0.86rem' }}>
          Bấm từng dây để nghe âm chuẩn (440 Hz):
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {labels.map((lbl, sIdx) => {
            const midi = tunings[sIdx];
            const freq = Math.round(440 * Math.pow(2, (midi - 69) / 12));
            return (
              <button
                key={sIdx}
                type="button"
                className="btn btn-sm"
                onClick={() => playReferenceString(instrument, sIdx)}
              >
                <Volume2 size={14} /> {lbl} ({freq} Hz)
              </button>
            );
          })}
        </div>

        <div
          style={{
            background: 'var(--bg-soft)',
            border: '1px solid var(--line)',
            borderRadius: 12,
            padding: 14,
            textAlign: 'center',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm${micOn ? ' btn-orange' : ' btn-teal'}`}
            onClick={toggleMic}
          >
            {micOn ? <MicOff size={14} /> : <Mic size={14} />}
            {micOn ? 'Tắt micro dò cao độ' : 'Bật micro dò dây tự động'}
          </button>

          {error && <div className="alert-error" style={{ marginTop: 10, marginBottom: 0 }}>{error}</div>}

          {detected && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: Math.abs(detected.cents) <= 5 ? 'var(--green)' : 'var(--teal-dark)' }}>
                {detected.note}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                {detected.freq} Hz · {detected.cents > 0 ? `+${detected.cents}` : detected.cents} cents
              </div>
              <div className="tuner-meter">
                <div className="tuner-center" />
                <div
                  className="tuner-needle"
                  style={{ left: `${50 + detected.cents}%` }}
                />
              </div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: Math.abs(detected.cents) <= 5 ? 'var(--green)' : 'var(--ink-muted)' }}>
                {Math.abs(detected.cents) <= 5
                  ? 'Chuẩn dây!'
                  : detected.cents < 0
                  ? 'Hơi trầm — siết căng dây thêm'
                  : 'Hơi cao — nới lỏng dây một chút'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
