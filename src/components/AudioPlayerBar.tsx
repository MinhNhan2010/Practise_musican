import { type RefObject } from 'react';
import {
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Play,
  Square,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import { INSTRUMENT_META } from '../lib/tabData';
import type { Song, TabInstrument } from '../lib/types';

export type AudioSourceMode = 'youtube' | 'tab' | 'file_full' | 'file_vocal';
export type ViewTabMode = 'tab' | 'grid' | 'chords';

interface AudioPlayerBarProps {
  song: Song;
  audioRef: RefObject<HTMLAudioElement | null>;
  localAudioUrl: string;
  audioSource: AudioSourceMode;
  onAudioSourceChange: (src: AudioSourceMode) => void;
  instrument: TabInstrument;
  onInstrumentChange: (inst: TabInstrument) => void;
  viewMode: ViewTabMode;
  onViewModeChange: (m: ViewTabMode) => void;
  showFretboard: boolean;
  onToggleFretboard: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  countingIn: number;
  countInEnabled: boolean;
  onToggleCountIn: () => void;
  withMetronome: boolean;
  onToggleMetronome: () => void;
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  chordMode: 'simple' | 'full';
  onChordModeChange: (m: 'simple' | 'full') => void;
  playbackRate: number;
  onPlaybackRateChange: (r: number) => void;
  reportMode: boolean;
  reportedCount: number;
  onToggleReportMode: () => void;
  onSubmitReport: () => void;
  onOpenTuner: () => void;
  isFavorited: boolean;
  onToggleFavorite: () => void;
  onJumpToCheck: () => void;
  segmentLen: number;
  onSegmentLenChange: (len: number) => void;
  loopRange: [number, number] | null;
  onLoopRangeChange: (range: [number, number] | null) => void;
  onTimeUpdate: () => void;
}

const SPEED_STEPS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3];

export function AudioPlayerBar({
  song,
  audioRef,
  localAudioUrl,
  audioSource,
  onAudioSourceChange,
  instrument,
  onInstrumentChange,
  viewMode,
  onViewModeChange,
  showFretboard,
  onToggleFretboard,
  isPlaying,
  onTogglePlay,
  countingIn,
  countInEnabled,
  onToggleCountIn,
  withMetronome,
  onToggleMetronome,
  autoScroll,
  onToggleAutoScroll,
  chordMode,
  onChordModeChange,
  playbackRate,
  onPlaybackRateChange,
  reportMode,
  reportedCount,
  onToggleReportMode,
  onSubmitReport,
  onOpenTuner,
  isFavorited,
  onToggleFavorite,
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

  const hasUpload = Boolean(song.localFullAudioUrl);
  const hasYoutube = Boolean(song.youtubeId);

  return (
    <div className="player-toolbar" role="toolbar" aria-label="Điều khiển bài hát và Tab">
      {/* Row 1: Primary transport, Audio source & Instrument */}
      <div className="player-row">
        <button
          type="button"
          className={`btn btn-sm${isPlaying ? ' btn-orange' : ' btn-dark'}`}
          onClick={onTogglePlay}
          style={{ minWidth: 96 }}
        >
          {isPlaying ? <Square size={14} /> : <Play size={14} />}
          {countingIn > 0 ? `Đếm ${countingIn}…` : isPlaying ? 'Dừng' : 'Phát'}
        </button>

        <div className="seg" role="group" aria-label="Nguồn âm thanh">
          {hasYoutube && (
            <button
              type="button"
              className={audioSource === 'youtube' ? 'active' : ''}
              onClick={() => onAudioSourceChange('youtube')}
            >
              Bản gốc (YouTube)
            </button>
          )}
          {hasUpload && (
            <>
              <button
                type="button"
                className={audioSource === 'file_full' ? 'active' : ''}
                onClick={() => onAudioSourceChange('file_full')}
              >
                File gốc
              </button>
              <button
                type="button"
                className={audioSource === 'file_vocal' ? 'active' : ''}
                onClick={() => onAudioSourceChange('file_vocal')}
              >
                Chỉ giọng hát
              </button>
            </>
          )}
          <button
            type="button"
            className={audioSource === 'tab' ? 'active' : ''}
            onClick={() => onAudioSourceChange('tab')}
          >
            Tiếng đàn Tab
          </button>
        </div>

        <select
          className="select"
          aria-label="Chọn nhạc cụ"
          style={{ padding: '6px 9px', fontSize: '0.86rem' }}
          value={instrument}
          onChange={(e) => onInstrumentChange(e.target.value as TabInstrument)}
        >
          {(['steel', 'nylon', 'ukulele'] as TabInstrument[]).map((inst) => (
            <option key={inst} value={inst}>
              {INSTRUMENT_META[inst].name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`btn btn-sm${isFavorited ? ' btn-amber-active' : ''}`}
          onClick={onToggleFavorite}
          title={isFavorited ? 'Bỏ khỏi Yêu thích' : 'Lưu vào Yêu thích'}
        >
          <Star size={14} fill={isFavorited ? '#F59E0B' : 'none'} />
          {isFavorited ? 'Đã thích' : 'Yêu thích'}
        </button>

        <button type="button" className="btn btn-sm" onClick={onOpenTuner}>
          <Volume2 size={14} /> Chuẩn dây
        </button>

        <button type="button" className="btn btn-sm btn-teal" onClick={onJumpToCheck}>
          Kiểm tra đệm <ArrowDown size={14} />
        </button>
      </div>

      {/* Native <audio> when playing uploaded file */}
      {(audioSource === 'file_full' || audioSource === 'file_vocal') && localAudioUrl && (
        <div className="player-row">
          <audio
            ref={audioRef}
            className="player-audio"
            controls
            preload="auto"
            src={localAudioUrl}
            onTimeUpdate={onTimeUpdate}
          />
        </div>
      )}

      {/* Row 2: tabs.vn 30%-130% Quick Speed Bar */}
      <div className="speed-strip-row">
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
          Tốc độ:
        </span>
        <div className="speed-strip" role="group" aria-label="Tốc độ phát nhanh">
          {SPEED_STEPS.map((rate) => {
            const pct = Math.round(rate * 100);
            const active = Math.abs(playbackRate - rate) < 0.02;
            return (
              <button
                key={pct}
                type="button"
                className={`speed-pill${active ? ' active' : ''}`}
                onClick={() => onPlaybackRateChange(rate)}
              >
                {pct}%
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: View switcher, detail mode, count-in, metronome, report */}
      <div className="player-row">
        <div className="seg" role="group" aria-label="Chế độ xem">
          <button
            type="button"
            className={viewMode === 'tab' ? 'active' : ''}
            onClick={() => onViewModeChange('tab')}
          >
            Tab tương tác
          </button>
          <button
            type="button"
            className={viewMode === 'grid' ? 'active' : ''}
            onClick={() => onViewModeChange('grid')}
          >
            Hợp âm theo phách
          </button>
          <button
            type="button"
            className={viewMode === 'chords' ? 'active' : ''}
            onClick={() => onViewModeChange('chords')}
          >
            Bản hợp âm (Đổi tông)
          </button>
        </div>

        <button
          type="button"
          className={`btn btn-sm${showFretboard ? ' btn-teal' : ''}`}
          onClick={onToggleFretboard}
        >
          Cần đàn trực quan
        </button>

        {viewMode === 'grid' && (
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
        )}

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.84rem' }}>
          <input type="checkbox" checked={countInEnabled} onChange={onToggleCountIn} />
          Đếm vào nhịp
        </label>

        {audioSource === 'tab' && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.84rem' }}>
            <input type="checkbox" checked={withMetronome} onChange={onToggleMetronome} />
            Gõ nhịp kèm
          </label>
        )}

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.84rem' }}>
          <input type="checkbox" checked={autoScroll} onChange={onToggleAutoScroll} />
          Tự cuộn
        </label>

        {viewMode === 'grid' && (
          <button
            type="button"
            className={`btn btn-sm${reportMode ? ' btn-orange' : ''}`}
            onClick={reportMode ? onSubmitReport : onToggleReportMode}
          >
            <Flag size={14} />
            {reportMode ? `Xong báo sai (${reportedCount})` : 'Báo ô sai'}
          </button>
        )}
      </div>

      {/* Row 4: Section Loop Controls */}
      <div className="loop-row">
        <strong style={{ fontSize: '0.84rem' }}>Lặp đoạn (&lt; &gt;):</strong>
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
            <span className="badge badge-green">
              &lt; Ô {loopRange[0]}–{loopRange[1]} &gt; (
              {(loopRange[1] - loopRange[0] + 1) * song.beatsPerBar} phách)
            </span>
            <button type="button" className="btn btn-sm" onClick={() => onLoopRangeChange(null)}>
              <X size={13} /> Bỏ lặp
            </button>
          </>
        ) : (
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-soft)' }}>
            hoặc kéo chuột qua các ô trên Tab / Lưới
          </span>
        )}
      </div>

      {reportMode && viewMode === 'grid' && (
        <div className="report-banner">
          <span>
            Đang báo sai: chạm vào các ô nghe sai hợp âm (chạm lại để bỏ). Xong bấm{' '}
            <strong>Xong báo sai</strong>.
          </span>
          <button type="button" className="btn btn-sm" onClick={onToggleReportMode}>
            Huỷ
          </button>
        </div>
      )}
    </div>
  );
}
