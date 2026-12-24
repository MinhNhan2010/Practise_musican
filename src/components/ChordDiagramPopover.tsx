import { useState } from 'react';
import { getChordVoicings } from '../lib/chordDiagrams';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface ChordDiagramPopoverProps {
  chord: string;
  onClose: () => void;
}

const STRINGS = ['E', 'A', 'D', 'G', 'B', 'e'];

export function ChordDiagramPopover({ chord, onClose }: ChordDiagramPopoverProps) {
  const voicings = getChordVoicings(chord);
  const [idx, setIdx] = useState(0);
  const voicing = voicings[idx % voicings.length];

  const baseFret = voicing.baseFret || 1;
  const fretCount = 4;
  const startX = 36;
  const startY = 44;
  const stringGap = 28;
  const fretGap = 32;
  const width = 216;
  const height = 210;

  return (
    <div
      className="chord-popover-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Sơ đồ thế tay hợp âm ${chord}`}
      onClick={onClose}
    >
      <div className="chord-popover" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <div>
            <strong style={{ fontSize: '1.3rem' }}>{chord}</strong>
            {voicing.label && (
              <span style={{ marginLeft: 8, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                {voicing.label}
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            aria-label="Đóng sơ đồ hợp âm"
            style={{ padding: 5 }}
          >
            <X size={16} />
          </button>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          {/* Base fret indicator or nut */}
          {baseFret > 1 ? (
            <text
              x={startX - 16}
              y={startY + fretGap * 0.65}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#5F5B53"
            >
              {baseFret}fr
            </text>
          ) : (
            <rect
              x={startX}
              y={startY - 5}
              width={stringGap * 5}
              height={5}
              fill="#1C1C1A"
              rx="1"
            />
          )}

          {/* Fret lines */}
          {Array.from({ length: fretCount + 1 }, (_, f) => (
            <line
              key={`f-${f}`}
              x1={startX}
              y1={startY + f * fretGap}
              x2={startX + stringGap * 5}
              y2={startY + f * fretGap}
              stroke="#9D9688"
              strokeWidth={f === 0 ? 1.8 : 1.2}
            />
          ))}

          {/* String lines & labels */}
          {STRINGS.map((name, s) => {
            const x = startX + s * stringGap;
            const fret = voicing.frets[s];
            return (
              <g key={`s-${s}`}>
                <line
                  x1={x}
                  y1={startY}
                  x2={x}
                  y2={startY + fretCount * fretGap}
                  stroke="#5F5B53"
                  strokeWidth={1 + (5 - s) * 0.16}
                />
                {fret === -1 && (
                  <text
                    x={x}
                    y={startY - 14}
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight="700"
                    fill="#B91C1C"
                  >
                    ×
                  </text>
                )}
                {fret === 0 && (
                  <circle
                    cx={x}
                    cy={startY - 18}
                    r={5}
                    fill="none"
                    stroke="#0B84A5"
                    strokeWidth={2}
                  />
                )}
                <text
                  x={x}
                  y={startY + fretCount * fretGap + 20}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#857F74"
                >
                  {name}
                </text>
              </g>
            );
          })}

          {/* Finger dots */}
          {voicing.frets.map((fret, s) => {
            if (fret <= 0) return null;
            const relFret = fret - baseFret + 1;
            if (relFret < 1 || relFret > fretCount) return null;
            const cx = startX + s * stringGap;
            const cy = startY + (relFret - 0.5) * fretGap;
            const finger = voicing.fingers[s];
            return (
              <g key={`dot-${s}`}>
                <circle cx={cx} cy={cy} r={10.5} fill="#0B84A5" />
                {finger > 0 && (
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {finger}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 6,
            gap: 8,
          }}
        >
          <button
            type="button"
            className="btn btn-sm"
            disabled={voicings.length <= 1}
            onClick={() => setIdx((i) => (i - 1 + voicings.length) % voicings.length)}
            aria-label="Thế tay trước"
          >
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
            Thế tay {idx + 1}/{voicings.length}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={voicings.length <= 1}
            onClick={() => setIdx((i) => (i + 1) % voicings.length)}
            aria-label="Thế tay tiếp theo"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
