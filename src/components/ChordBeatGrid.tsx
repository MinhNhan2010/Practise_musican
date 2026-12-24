import { useRef } from 'react';

interface ChordBeatGridProps {
  grid: string[][];
  beatsPerBar: number;
  activeBar: number | null;
  activeBeat: number | null;
  loopRange: [number, number] | null;
  reportMode: boolean;
  reportedBars: Set<number>;
  editMode: boolean;
  onToggleReportBar: (barNum: number) => void;
  onSelectLoopRange: (start: number, end: number) => void;
  onSeekBeat: (barIndex: number, beatIndex: number) => void;
  onEditCell: (barIndex: number, beatIndex: number, value: string) => void;
}

export function ChordBeatGrid({
  grid,
  beatsPerBar,
  activeBar,
  activeBeat,
  loopRange,
  reportMode,
  reportedBars,
  editMode,
  onToggleReportBar,
  onSelectLoopRange,
  onSeekBeat,
  onEditCell,
}: ChordBeatGridProps) {
  const dragStartBar = useRef<number | null>(null);
  const dragging = useRef(false);

  const handleBarPointerDown = (barNum: number) => {
    if (reportMode || editMode) return;
    dragStartBar.current = barNum;
    dragging.current = false;
  };

  const handleBarPointerEnter = (barNum: number) => {
    if (dragStartBar.current === null || reportMode || editMode) return;
    if (barNum !== dragStartBar.current) {
      dragging.current = true;
      const start = Math.min(dragStartBar.current, barNum);
      const end = Math.max(dragStartBar.current, barNum);
      onSelectLoopRange(start, end);
    }
  };

  const handlePointerUp = () => {
    dragStartBar.current = null;
  };

  return (
    <div
      className="beat-grid-wrap"
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <div className="beat-grid">
        {grid.map((barChords, barIdx) => {
          const barNum = barIdx + 1;
          const inLoop =
            loopRange !== null && barNum >= loopRange[0] && barNum <= loopRange[1];
          const isReported = reportedBars.has(barNum);

          return (
            <div
              key={barNum}
              className={`bar-card${inLoop ? ' in-loop' : ''}${isReported ? ' reported' : ''}`}
              onPointerDown={() => handleBarPointerDown(barNum)}
              onPointerEnter={() => handleBarPointerEnter(barNum)}
              onClick={() => {
                if (dragging.current) {
                  dragging.current = false;
                  return;
                }
                if (reportMode) {
                  onToggleReportBar(barNum);
                }
              }}
            >
              <div className="bar-header">
                <span>Ô {barNum}</span>
                {isReported && <span style={{ color: 'var(--orange)' }}>Báo sai</span>}
              </div>
              <div
                className="bar-beats"
                style={{ gridTemplateColumns: `repeat(${beatsPerBar}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: beatsPerBar }, (_, beatIdx) => {
                  const val = barChords[beatIdx] || '';
                  const isActiveBeat = activeBar === barIdx && activeBeat === beatIdx;
                  if (editMode) {
                    return (
                      <input
                        key={beatIdx}
                        type="text"
                        className="beat-edit-input"
                        value={val}
                        placeholder="—"
                        maxLength={10}
                        aria-label={`Ô ${barNum} phách ${beatIdx + 1}`}
                        onChange={(e) => onEditCell(barIdx, beatIdx, e.target.value)}
                      />
                    );
                  }
                  return (
                    <div
                      key={beatIdx}
                      className={`beat-cell${!val ? ' empty' : ''}${isActiveBeat ? ' active-beat' : ''}`}
                      onClick={(e) => {
                        if (reportMode) return;
                        e.stopPropagation();
                        onSeekBeat(barIdx, beatIdx);
                      }}
                    >
                      {val || '·'}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
