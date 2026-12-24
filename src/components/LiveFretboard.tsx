import { INSTRUMENT_STRING_LABELS } from '../lib/tabData';
import { playSingleTabNote } from '../lib/audioSynth';
import type { TabInstrument, TabNote } from '../lib/types';

interface LiveFretboardProps {
  instrument: TabInstrument;
  activeNotes: TabNote[];
  activeChord?: string;
}

const FRETS = 15;
const MARKERS = new Set([3, 5, 7, 9, 12, 15]);

export function LiveFretboard({ instrument, activeNotes, activeChord }: LiveFretboardProps) {
  const stringLabels = INSTRUMENT_STRING_LABELS[instrument];
  const stringCount = stringLabels.length;
  const startX = 44;
  const startY = 28;
  const fretW = 48;
  const strGap = 24;
  const width = startX + FRETS * fretW + 20;
  const height = startY + (stringCount - 1) * strGap + 38;

  const activeSet = new Set(activeNotes.map((n) => `${n.string}:${n.fret}`));

  return (
    <div className="fretboard-wrap">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 6,
          fontSize: '0.84rem',
        }}
      >
        <strong style={{ color: 'var(--ink)' }}>
          Cần đàn trực quan ({stringCount} dây · bấm nốt để nghe thử)
        </strong>
        {activeChord && <span className="badge badge-teal">Hợp âm: {activeChord}</span>}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', minWidth: 520 }}
      >
        {/* Wood neck background */}
        <rect
          x={startX}
          y={startY - 6}
          width={FRETS * fretW}
          height={(stringCount - 1) * strGap + 12}
          rx={6}
          fill="#2B231D"
        />
        {/* Nut */}
        <rect
          x={startX - 5}
          y={startY - 6}
          width={6}
          height={(stringCount - 1) * strGap + 12}
          fill="#F6F3ED"
          rx={2}
        />

        {/* Fret lines & inlay dots */}
        {Array.from({ length: FRETS }, (_, f) => {
          const fretNum = f + 1;
          const x = startX + fretNum * fretW;
          const cx = x - fretW / 2;
          const midY = startY + ((stringCount - 1) * strGap) / 2;
          return (
            <g key={fretNum}>
              <line
                x1={x}
                y1={startY - 6}
                x2={x}
                y2={startY + (stringCount - 1) * strGap + 6}
                stroke="#B5AA9A"
                strokeWidth={1.6}
              />
              {MARKERS.has(fretNum) && fretNum !== 12 && (
                <circle cx={cx} cy={midY} r={5} fill="#EFECE6" opacity="0.28" />
              )}
              {fretNum === 12 && (
                <>
                  <circle cx={cx} cy={midY - strGap * 0.8} r={4.5} fill="#EFECE6" opacity="0.32" />
                  <circle cx={cx} cy={midY + strGap * 0.8} r={4.5} fill="#EFECE6" opacity="0.32" />
                </>
              )}
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#857F74"
              >
                {fretNum}
              </text>
            </g>
          );
        })}

        {/* Strings */}
        {stringLabels.map((lbl, s) => {
          const y = startY + s * strGap;
          const openActive = activeSet.has(`${s}:0`);
          return (
            <g key={s}>
              <line
                x1={startX}
                y1={y}
                x2={startX + FRETS * fretW}
                y2={y}
                stroke="#D6CFC4"
                strokeWidth={1 + s * 0.35}
              />
              {/* Open string button */}
              <g
                style={{ cursor: 'pointer' }}
                onClick={() => playSingleTabNote(instrument, s, 0)}
              >
                <circle
                  cx={startX - 20}
                  cy={y}
                  r={10}
                  fill={openActive ? '#F59E0B' : '#FFFFFF'}
                  stroke={openActive ? '#D97706' : '#CBC4B6'}
                  strokeWidth={1.5}
                />
                <text
                  x={startX - 20}
                  y={y + 4}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill={openActive ? '#FFFFFF' : '#1E1E1C'}
                >
                  {lbl}
                </text>
              </g>
            </g>
          );
        })}

        {/* Active fretted notes */}
        {activeNotes.map((nt, i) => {
          if (nt.fret <= 0 || nt.fret > FRETS) return null;
          const cx = startX + (nt.fret - 0.5) * fretW;
          const cy = startY + nt.string * strGap;
          return (
            <g
              key={`an-${i}`}
              style={{ cursor: 'pointer' }}
              onClick={() => playSingleTabNote(instrument, nt.string, nt.fret, nt.articulation)}
            >
              <circle cx={cx} cy={cy} r={10.5} fill="#0B84A5" stroke="#FFFFFF" strokeWidth={2} />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                fill="#FFFFFF"
              >
                {nt.fret}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
