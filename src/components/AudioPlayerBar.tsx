import { type RefObject } from 'react';
import { ArrowDown, ChevronLeft, ChevronRight, Flag, X } from 'lucide-react';
import type { Song } from '../lib/types';

interface AudioPlayerBarProps {
  song: Song;
  audioRef: RefObject<HTMLAudioElement | null>;
  audioUrl: string;
  chordMode: 'simple' | 'full';
  onChordModeChange: (m: 'simple' | 'full') => void;
  stem: 'full' | 'vocal';
  onStemChange: (s: 'full' | 'vocal') => void;
  playbackRate: number;
  onPlaybackRateChange: (r: number) => void;
  reportMode: boolean;
  reportedCount: number;
  onToggleReportMode: () => void;
  onSubmitReport: () => void;
  onJumpToCheck: () => void;
  segmentLen: number;
  onSegmentLenChange: (len: number) => void;
  loopRange: [number, number] | null;
  onLoopRangeChange: (range: [number, number] | null) => void;
  onTimeUpdate: () => void;
}

const SPEED_OPTIONS = [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.25];

export function AudioPlayerBar({
  song,
  audioRef,
  audioUrl,
  chordMode,
  onChordModeChange,
  stem,
  onStemChange,
  playbackRate,
  onPlaybackRateChange,
  reportMode,
  reportedCount,
  onToggleReportMode,
  onSubmitReport,
  onJumpToCheck,
  segmentLen,
  onSegmentLenChange,
  loopRange,
  onLoopRangeChange,
  onTimeUpdate,
}: AudioPlayerBarProps) {
  const ranges: Array<{ label: string; value: string; start: number; end: number }> = [];
  for (let start = 1; start <= song.totalBars; start += segmentLen) {
    const end = Math.min(song.totalBars, start + segmentLen - 1);
    ranges.push({ label: `Ô ${start}–${end}`, value: `${start}-${end}`, start, end });
  }

  const currentSelectValue = !loopRange
    ? 'all'
    : loopRange[0] === song.mainLoopStart && loopRange[1] === song.mainLoopEnd
    ? 'main'
    : `${loopRange[0]}-${loopRange[1]}`;

  const shiftSegment = (delta: number) => {
    if (!loopRange) {
      const start = delta >= 0 ? 1 : Math.max(1, song.totalBars - segmentLen + 1);
      onLoopRangeChange([start, Math.min(song.totalBars, start + segmentLen - 1)]);
      return;
    }
    const nextStart = Math.max(
      1,
      Math.min(song.totalBars - segmentLen + 1, loopRange[0] + delta * segmentLen)
    );
    const nextEnd = Math.min(song.totalBars, nextStart + segmentLen - 1);
    onLoopRangeChange([nextStart, nextEnd]);
  };

  return (
    <div className="player-toolbar" role="toolbar" aria-label="Điều khiển bài hát">
      <div className="player-row">
        <audio
          ref={audioRef}
          className="player-audio"
          controls
          preload="auto"
          src={audioUrl}
          onTimeUpdate={onTimeUpdate}
        />

        <div className="seg" role="group" aria-label="Mức chi tiết hợp âm">
          <button
            type="button"
            className={chordMode === 'simple' ? 'active' : ''}
            onClick={() => onChordModeChange('simple')}
          >
            Đơn giản
          </button>
          <button
            type="button"
            className={chordMode === 'full' ? 'active' : ''}
            onClick={() => onChordModeChange('full')}
          >
            Đầy đủ
          </button>
        </div>

        <div className="seg" role="group" aria-label="Nguồn âm thanh">
          <button
            type="button"
            className={stem === 'full' ? 'active' : ''}
            onClick={() => onStemChange('full')}
          >
            Cả bài
          </button>
          <button
            type="button"
            className={stem === 'vocal' ? 'active' : ''}
            onClick={() => onStemChange('vocal')}
          >
            Chỉ giọng hát
          </button>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
          <span>Tốc độ</span>
          <select
            className="select"
            style={{ padding: '6px 8px' }}
            value={playbackRate}
            onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
          >
            {SPEED_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {Math.round(r * 100)}%
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={`btn btn-sm${reportMode ? ' btn-orange' : ''}`}
          onClick={reportMode ? onSubmitReport : onToggleReportMode}
        >
          <Flag size={14} />
          {reportMode ? `Xong báo sai (${reportedCount})` : 'Báo ô sai'}
        </button>

        <button type="button" className="btn btn-sm btn-teal" onClick={onJumpToCheck}>
          Kiểm tra đệm <ArrowDown size={14} />
        </button>
      </div>

      <div className="loop-row">
        <strong style={{ fontSize: '0.84rem' }}>Tập từng đoạn:</strong>
        <select
          className="select"
          aria-label="Chọn đoạn để lặp"
          style={{ padding: '6px 9px', fontSize: '0.86rem' }}
          value={currentSelectValue}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'all') onLoopRangeChange(null);
            else if (v === 'main') onLoopRangeChange([song.mainLoopStart, song.mainLoopEnd]);
            else {
              const [s, en] = v.split('-').map(Number);
              if (s && en) onLoopRangeChange([s, en]);
            }
          }}
        >
          <option value="all">Cả bài (không lặp)</option>
          <option value="main">
            Vòng chính · ô {song.mainLoopStart}–{song.mainLoopEnd}
          </option>
          {ranges.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label="Độ dài mỗi đoạn"
          style={{ padding: '6px 9px', fontSize: '0.86rem' }}
          value={segmentLen}
          onChange={(e) => onSegmentLenChange(Number(e.target.value))}
        >
          <option value={2}>2 ô / đoạn</option>
          <option value={4}>4 ô / đoạn</option>
          <option value={8}>8 ô / đoạn</option>
        </select>

        <button type="button" className="btn btn-sm" onClick={() => shiftSegment(-1)}>
          <ChevronLeft size={14} /> Đoạn trước
        </button>
        <button type="button" className="btn btn-sm" onClick={() => shiftSegment(1)}>
          Đoạn sau <ChevronRight size={14} />
        </button>

        {loopRange ? (
          <>
            <span className="badge badge-teal">
              Đang lặp ô {loopRange[0]}–{loopRange[1]} (
              {(loopRange[1] - loopRange[0] + 1) * song.beatsPerBar} phách)
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onLoopRangeChange(null)}
            >
              <X size={13} /> Bỏ chọn
            </button>
          </>
        ) : (
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-soft)' }}>
            hoặc kéo qua các ô trên lưới
          </span>
        )}
      </div>

      {reportMode && (
        <div className="report-banner">
          <span>
            Đang báo sai: vừa đánh vừa nghe, ô nào hợp âm nghe sai thì chạm vào ô đó (chạm lại để
            bỏ). Nhạc vẫn chạy. Xong bấm <strong>Xong báo sai</strong>.
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onToggleReportMode}
          >
            Huỷ
          </button>
        </div>
      )}
    </div>
  );
}
