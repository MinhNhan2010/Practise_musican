import { useEffect, useRef } from 'react';
import { INSTRUMENT_STRING_LABELS } from '../lib/tabData';
import { playSingleTabNote } from '../lib/audioSynth';
import type { TabInstrument, TabMeasure, TabNote } from '../lib/types';

interface InteractiveTabPlayerProps {
  measures: TabMeasure[];
  instrument: TabInstrument;
  beatsPerBar: number;
  activeBar: number | null;
  activeBeatFloat: number;
  loopRange: [number, number] | null;
  autoScroll: boolean;
  onSeekNote: (barIdx: number, beatOffset: number) => void;
  onSelectLoopRange: (start: number, end: number) => void;
}

const MEASURES_PER_ROW = 4;
const ROW_PADDING_LEFT = 42;
const MEASURE_WIDTH = 240;
const LINE_GAP = 16;

export function InteractiveTabPlayer({
  measures,
  instrument,
  beatsPerBar,
  activeBar,
  activeBeatFloat,
  loopRange,
  autoScroll,
  onSeekNote,
  onSelectLoopRange,
}: InteractiveTabPlayerProps) {
  const stringLabels = INSTRUMENT_STRING_LABELS[instrument];
  const stringCount = stringLabels.length;
  const staffHeight = (stringCount - 1) * LINE_GAP;
  const rowHeight = staffHeight + 76;
  const topOffset = 34;

  const activeRowRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledRow = useRef<number>(-1);
  const dragStartBar = useRef<number | null>(null);

  const activeRowIdx = activeBar !== null ? Math.floor(activeBar / MEASURES_PER_ROW) : -1;

  useEffect(() => {
    if (!autoScroll || activeRowIdx < 0 || activeRowIdx === lastScrolledRow.current) return;
    lastScrolledRow.current = activeRowIdx;
    activeRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeRowIdx, autoScroll]);

  const rows: TabMeasure[][] = [];
  for (let i = 0; i < measures.length; i += MEASURES_PER_ROW) {
    rows.push(measures.slice(i, i + MEASURES_PER_ROW));
  }

  const handleNoteClick = (barIdx: number, note: TabNote) => {
    playSingleTabNote(instrument, note.string, note.fret, note.articulation);
    onSeekNote(barIdx, note.beatOffset);
  };

  return (
    <div
      className="tab-scroll-wrap"
      onPointerUp={() => {
        dragStartBar.current = null;
      }}
      onPointerLeave={() => {
        dragStartBar.current = null;
      }}
    >
      {rows.map((rowMeasures, rowIdx) => {
        const isCurrentRow = rowIdx === activeRowIdx;
        const svgWidth = ROW_PADDING_LEFT + rowMeasures.length * MEASURE_WIDTH + 10;

        return (
          <div
            key={rowIdx}
            ref={isCurrentRow ? activeRowRef : null}
            className={`tab-row-box${isCurrentRow ? ' active-row' : ''}`}
          >
            <svg
              viewBox={`0 0 ${svgWidth} ${rowHeight}`}
              className="tab-svg"
              role="img"
              aria-label={`Dòng tab ô ${rowMeasures[0]?.number} đến ${rowMeasures[rowMeasures.length - 1]?.number}`}
            >
              {/* T A B Clef */}
              {stringLabels.map((lbl, s) => (
                <text
                  key={`lbl-${s}`}
                  x={12}
                  y={topOffset + s * LINE_GAP + 4}
                  fontSize="11"
                  fontWeight="700"
                  fill="#0B84A5"
                  textAnchor="middle"
                >
                  {lbl}
                </text>
              ))}

              {/* Horizontal string lines */}
              {stringLabels.map((_, s) => (
                <line
                  key={`str-${s}`}
                  x1={ROW_PADDING_LEFT - 14}
                  y1={topOffset + s * LINE_GAP}
                  x2={svgWidth - 8}
                  y2={topOffset + s * LINE_GAP}
                  stroke="#9C9588"
                  strokeWidth={1 + s * 0.16}
                />
              ))}

              {/* Measures */}
              {rowMeasures.map((measure, mInRow) => {
                const barIdx = measure.number - 1;
                const mx = ROW_PADDING_LEFT + mInRow * MEASURE_WIDTH;
                const inLoop =
                  loopRange !== null &&
                  measure.number >= loopRange[0] &&
                  measure.number <= loopRange[1];
                const isLoopStart = loopRange !== null && measure.number === loopRange[0];
                const isLoopEnd = loopRange !== null && measure.number === loopRange[1];
                const isActiveMeasure = activeBar === barIdx;
                const cursorX =
                  mx + 14 + (Math.max(0, Math.min(beatsPerBar, activeBeatFloat)) / beatsPerBar) * (MEASURE_WIDTH - 28);

                // Group hammer/pull/tie arcs between adjacent notes on the same string
                const notesByString = new Map<number, TabNote[]>();
                measure.notes.forEach((nt) => {
                  const arr = notesByString.get(nt.string) || [];
                  arr.push(nt);
                  notesByString.set(nt.string, arr);
                });

                return (
                  <g
                    key={measure.number}
                    onPointerDown={() => {
                      dragStartBar.current = measure.number;
                    }}
                    onPointerEnter={() => {
                      if (dragStartBar.current !== null && dragStartBar.current !== measure.number) {
                        onSelectLoopRange(
                          Math.min(dragStartBar.current, measure.number),
                          Math.max(dragStartBar.current, measure.number)
                        );
                      }
                    }}
                  >
                    {/* Loop region tint & green tabs.vn brackets */}
                    {inLoop && (
                      <rect
                        x={mx}
                        y={topOffset - 12}
                        width={MEASURE_WIDTH}
                        height={staffHeight + 24}
                        fill="#10B981"
                        opacity="0.11"
                      />
                    )}
                    {isLoopStart && (
                      <g>
                        <line
                          x1={mx + 2}
                          y1={topOffset - 16}
                          x2={mx + 2}
                          y2={topOffset + staffHeight + 16}
                          stroke="#059669"
                          strokeWidth={3}
                        />
                        <text x={mx + 5} y={topOffset - 10} fontSize="12" fontWeight="800" fill="#059669">
                          &lt;
                        </text>
                      </g>
                    )}
                    {isLoopEnd && (
                      <g>
                        <line
                          x1={mx + MEASURE_WIDTH - 2}
                          y1={topOffset - 16}
                          x2={mx + MEASURE_WIDTH - 2}
                          y2={topOffset + staffHeight + 16}
                          stroke="#059669"
                          strokeWidth={3}
                        />
                        <text
                          x={mx + MEASURE_WIDTH - 13}
                          y={topOffset - 10}
                          fontSize="12"
                          fontWeight="800"
                          fill="#059669"
                        >
                          &gt;
                        </text>
                      </g>
                    )}

                    {/* Measure hit area for click-to-seek */}
                    <rect
                      x={mx}
                      y={topOffset - 12}
                      width={MEASURE_WIDTH}
                      height={staffHeight + 24}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSeekNote(barIdx, 0)}
                    />

                    {/* Barlines & repeat dots */}
                    <line
                      x1={mx}
                      y1={topOffset}
                      x2={mx}
                      y2={topOffset + staffHeight}
                      stroke="#5F5B53"
                      strokeWidth={measure.repeatStart ? 3 : 1.2}
                    />
                    <line
                      x1={mx + MEASURE_WIDTH}
                      y1={topOffset}
                      x2={mx + MEASURE_WIDTH}
                      y2={topOffset + staffHeight}
                      stroke="#5F5B53"
                      strokeWidth={measure.repeatEnd ? 3 : 1.2}
                    />
                    {measure.repeatStart && (
                      <>
                        <circle cx={mx + 8} cy={topOffset + staffHeight * 0.35} r={2.2} fill="#1C1C1A" />
                        <circle cx={mx + 8} cy={topOffset + staffHeight * 0.65} r={2.2} fill="#1C1C1A" />
                      </>
                    )}
                    {measure.repeatEnd && (
                      <>
                        <circle
                          cx={mx + MEASURE_WIDTH - 8}
                          cy={topOffset + staffHeight * 0.35}
                          r={2.2}
                          fill="#1C1C1A"
                        />
                        <circle
                          cx={mx + MEASURE_WIDTH - 8}
                          cy={topOffset + staffHeight * 0.65}
                          r={2.2}
                          fill="#1C1C1A"
                        />
                      </>
                    )}

                    {/* Measure number, chord symbol & section label */}
                    <text x={mx + 4} y={14} fontSize="10" fontWeight="700" fill="#857F74">
                      {measure.number}
                    </text>
                    <text
                      x={mx + 26}
                      y={14}
                      fontSize="12"
                      fontWeight="700"
                      fill="#0B84A5"
                    >
                      {measure.chord}
                    </text>
                    {measure.sectionLabel && (
                      <text
                        x={mx + MEASURE_WIDTH - 6}
                        y={13}
                        fontSize="9.5"
                        fontWeight="700"
                        fill="#92400E"
                        textAnchor="end"
                      >
                        {measure.sectionLabel}
                      </text>
                    )}

                    {/* Animated Playhead Cursor */}
                    {isActiveMeasure && (
                      <rect
                        x={cursorX - 2}
                        y={topOffset - 12}
                        width={4}
                        height={staffHeight + 24}
                        rx={2}
                        fill="#2563EB"
                        opacity="0.72"
                      />
                    )}

                    {/* Articulation arcs (tie/hammer/pull) and slide lines */}
                    {Array.from(notesByString.entries()).map(([sIdx, sNotes]) => {
                      const sorted = [...sNotes].sort((a, b) => a.beatOffset - b.beatOffset);
                      const sy = topOffset + sIdx * LINE_GAP;
                      return sorted.slice(0, -1).map((nt, i) => {
                        const nxt = sorted[i + 1];
                        const x1 = mx + 14 + (nt.beatOffset / beatsPerBar) * (MEASURE_WIDTH - 28);
                        const x2 = mx + 14 + (nxt.beatOffset / beatsPerBar) * (MEASURE_WIDTH - 28);
                        if (x2 - x1 < 8) return null;
                        if (nt.articulation === 'slide') {
                          return (
                            <line
                              key={`sld-${sIdx}-${i}`}
                              x1={x1 + 7}
                              y1={sy + 3}
                              x2={x2 - 7}
                              y2={sy - 3}
                              stroke="#0B84A5"
                              strokeWidth={1.6}
                            />
                          );
                        }
                        if (nt.articulation !== 'hammer' && nt.articulation !== 'pull' && nt.articulation !== 'tie') {
                          return null;
                        }
                        const bend = nt.articulation === 'tie' ? 11 : -11;
                        return (
                          <path
                            key={`arc-${sIdx}-${i}`}
                            d={`M ${x1 + 5} ${sy + (bend > 0 ? 4 : -4)} Q ${(x1 + x2) / 2} ${sy + bend} ${x2 - 5} ${sy + (bend > 0 ? 4 : -4)}`}
                            stroke={nt.articulation === 'tie' ? '#5F5B53' : '#0B84A5'}
                            strokeWidth={1.3}
                            fill="none"
                          />
                        );
                      });
                    })}

                    {/* Tab Notes */}
                    {measure.notes.map((nt, nIdx) => {
                      const nx = mx + 14 + (nt.beatOffset / beatsPerBar) * (MEASURE_WIDTH - 28);
                      const ny = topOffset + nt.string * LINE_GAP;
                      const isActiveNote =
                        isActiveMeasure &&
                        Math.abs(activeBeatFloat - nt.beatOffset) < 0.35;
                      const label =
                        nt.articulation === 'mute'
                          ? 'X'
                          : nt.articulation === 'ghost'
                          ? `(${nt.fret})`
                          : nt.articulation === 'harmonic'
                          ? `<${nt.fret}>`
                          : String(nt.fret);
                      const pillW = Math.max(16, label.length * 7 + 5);

                      return (
                        <g
                          key={`n-${nIdx}`}
                          style={{ cursor: 'pointer' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNoteClick(barIdx, nt);
                          }}
                        >
                          <rect
                            x={nx - pillW / 2}
                            y={ny - 8}
                            width={pillW}
                            height={16}
                            rx={4}
                            fill={isActiveNote ? '#FEF3C7' : '#FFFFFF'}
                            stroke={isActiveNote ? '#D97706' : 'transparent'}
                            strokeWidth={isActiveNote ? 1.5 : 0}
                          />
                          <text
                            x={nx}
                            y={ny + 4}
                            textAnchor="middle"
                            fontSize="11.5"
                            fontWeight={isActiveNote ? '800' : '700'}
                            fill={
                              isActiveNote
                                ? '#92400E'
                                : nt.articulation === 'mute'
                                ? '#B91C1C'
                                : nt.articulation === 'ghost'
                                ? '#857F74'
                                : '#1E1E1C'
                            }
                          >
                            {label}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
