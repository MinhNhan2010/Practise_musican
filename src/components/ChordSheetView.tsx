import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { transposeChord } from '../lib/musicTheory';

interface ChordSheetViewProps {
  baseKey: string;
  grid: string[][];
  activeBar: number | null;
  transposeSemi: number;
  onTransposeChange: (semi: number) => void;
  onChordClick: (chord: string) => void;
  onSeekBar: (barIdx: number) => void;
}

export function ChordSheetView({
  baseKey,
  grid,
  activeBar,
  transposeSemi,
  onTransposeChange,
  onChordClick,
  onSeekBar,
}: ChordSheetViewProps) {
  const [autoScroll, setAutoScroll] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(2);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll) return;
    const id = window.setInterval(() => {
      if (boxRef.current) {
        boxRef.current.scrollTop += scrollSpeed * 0.7;
      }
    }, 45);
    return () => window.clearInterval(id);
  }, [autoScroll, scrollSpeed]);

  const currentKey = transposeChord(baseKey, transposeSemi);

  // Group into 4-bar lines (sections)
  const lines: Array<{ startBar: number; chords: string[] }> = [];
  for (let i = 0; i < grid.length; i += 4) {
    const slice = grid.slice(i, i + 4).map((bar) => {
      const chords = bar.filter(Boolean).map((c) => transposeChord(c, transposeSemi));
      return chords.length ? chords.join(' ') : '—';
    });
    lines.push({ startBar: i, chords: slice });
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '0.88rem' }}>Đổi tông (Transpose):</strong>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onTransposeChange(transposeSemi - 1)}
          >
            <ArrowDown size={13} /> ♭ Giảm ½ cung
          </button>
          <span className="badge badge-teal">
            Tông {currentKey} {transposeSemi !== 0 ? `(${transposeSemi > 0 ? '+' : ''}${transposeSemi})` : ''}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onTransposeChange(transposeSemi + 1)}
          >
            <ArrowUp size={13} /> ♯ Tăng ½ cung
          </button>
          {transposeSemi !== 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onTransposeChange(0)}
            >
              <RotateCcw size={13} /> Tông gốc
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            Tự cuộn
          </label>
          {autoScroll && (
            <input
              type="range"
              min={1}
              max={6}
              value={scrollSpeed}
              onChange={(e) => setScrollSpeed(Number(e.target.value))}
              aria-label="Tốc độ tự cuộn"
              style={{ width: 80 }}
            />
          )}
        </div>
      </div>

      <div ref={boxRef} className="chord-sheet-box">
        {lines.map((line) => (
          <div key={line.startBar} className="chord-sheet-line">
            <span className="chord-sheet-num">Ô {line.startBar + 1}</span>
            <div className="chord-sheet-bars">
              {line.chords.map((barText, offset) => {
                const barIdx = line.startBar + offset;
                const isActive = activeBar === barIdx;
                const tokens = barText.split(/\s+/).filter((t) => t && t !== '—');
                return (
                  <div
                    key={barIdx}
                    className={`chord-sheet-cell${isActive ? ' active' : ''}`}
                    onClick={() => onSeekBar(barIdx)}
                  >
                    {tokens.length === 0 ? (
                      <span style={{ color: 'var(--ink-soft)' }}>—</span>
                    ) : (
                      tokens.map((tok, ti) => (
                        <button
                          key={ti}
                          type="button"
                          className="chord-inline-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onChordClick(tok);
                          }}
                        >
                          {tok}
                        </button>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
