import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  CornerDownRight,
  ExternalLink,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Pin,
  PinOff,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          videoId: string;
          height?: string | number;
          width?: string | number;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
            onError?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        PLAYING: number;
        PAUSED: number;
        ENDED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
  cueVideoById?: (videoId: string) => void;
}

export interface YouTubeSyncHandle {
  play: () => void;
  pause: () => void;
  seekTo: (sec: number) => void;
  setRate: (rate: number) => void;
  getCurrentTime: () => number;
}

interface YouTubeSyncPlayerProps {
  youtubeId: string;
  youtubeUrl: string;
  title: string;
  playbackRate: number;
  beatOffsetSec: number;
  onBeatOffsetChange: (sec: number) => void;
  onTime: (sec: number, duration: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onEmbedError: (code: number) => void;
  onSwitchToTabAudio: () => void;
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (!ytApiPromise) {
    ytApiPromise = new Promise<void>((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve();
      };
      const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
      if (!existing) {
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.async = true;
        s.onerror = () => {
          ytApiPromise = null;
          reject(new Error('YT_API_LOAD_FAILED'));
        };
        document.head.appendChild(s);
      }
      window.setTimeout(() => {
        if (window.YT?.Player) resolve();
      }, 4000);
    });
  }
  return ytApiPromise;
}

export const YouTubeSyncPlayer = forwardRef<YouTubeSyncHandle, YouTubeSyncPlayerProps>(
  function YouTubeSyncPlayer(
    {
      youtubeId,
      youtubeUrl,
      title,
      playbackRate,
      beatOffsetSec,
      onBeatOffsetChange,
      onTime,
      onPlayingChange,
      onEmbedError,
      onSwitchToTabAudio,
    },
    ref
  ) {
    const anchorRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const mountRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const readyRef = useRef(false);
    const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

    const [expanded, setExpanded] = useState(false);
    const [embedErr, setEmbedErr] = useState<number | null>(null);
    const [loadingApi, setLoadingApi] = useState(true);

    // Scroll-following floating mini-player state
    const [scrolledPast, setScrolledPast] = useState(false);
    const [pinnedFloat, setPinnedFloat] = useState(false);
    const [dismissedWhileScrolled, setDismissedWhileScrolled] = useState(false);
    const [reservedHeight, setReservedHeight] = useState<number | undefined>(undefined);
    const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    const isFloating = pinnedFloat || (scrolledPast && !dismissedWhileScrolled);

    useImperativeHandle(ref, () => ({
      play: () => {
        if (readyRef.current) playerRef.current?.playVideo();
      },
      pause: () => {
        if (readyRef.current) playerRef.current?.pauseVideo();
      },
      seekTo: (sec: number) => {
        if (readyRef.current) playerRef.current?.seekTo(Math.max(0, sec), true);
      },
      setRate: (rate: number) => {
        if (readyRef.current) {
          const nearest = Math.max(0.25, Math.min(2, rate));
          playerRef.current?.setPlaybackRate(nearest);
        }
      },
      getCurrentTime: () => {
        if (!readyRef.current) return 0;
        return playerRef.current?.getCurrentTime?.() || 0;
      },
    }));

    // Track scroll position to auto-float the YouTube card without reloading the iframe
    useEffect(() => {
      const checkScroll = () => {
        const anchor = anchorRef.current;
        if (!anchor) return;
        const rect = anchor.getBoundingClientRect();
        const past = rect.bottom < 76;
        setScrolledPast((prev) => {
          if (prev !== past) {
            if (!past) {
              setDismissedWhileScrolled(false);
            }
            return past;
          }
          return prev;
        });
      };

      const clampDragIntoViewport = () => {
        setDragPos((prev) => {
          if (!prev || !cardRef.current) return prev;
          const r = cardRef.current.getBoundingClientRect();
          const maxX = Math.max(8, window.innerWidth - r.width - 8);
          const maxY = Math.max(8, window.innerHeight - r.height - 8);
          return {
            x: Math.max(8, Math.min(maxX, prev.x)),
            y: Math.max(8, Math.min(maxY, prev.y)),
          };
        });
      };

      checkScroll();
      window.addEventListener('scroll', checkScroll, { passive: true });
      window.addEventListener('resize', checkScroll, { passive: true });
      window.addEventListener('resize', clampDragIntoViewport, { passive: true });
      return () => {
        window.removeEventListener('scroll', checkScroll);
        window.removeEventListener('resize', checkScroll);
        window.removeEventListener('resize', clampDragIntoViewport);
      };
    }, []);

    // Reserve inline slot height before floating so page scroll never jumps
    useEffect(() => {
      if (!isFloating && cardRef.current) {
        const h = cardRef.current.offsetHeight;
        if (h > 0) setReservedHeight(h);
      }
    }, [isFloating, expanded, embedErr]);

    // Mount YouTube IFrame API player once per video ID
    useEffect(() => {
      let cancelled = false;
      setEmbedErr(null);
      setLoadingApi(true);
      readyRef.current = false;

      loadYouTubeIframeApi()
        .then(() => {
          if (cancelled || !mountRef.current || !window.YT?.Player) return;
          if (playerRef.current) {
            try {
              playerRef.current.destroy();
            } catch {
              // ignore destroy error
            }
            playerRef.current = null;
          }
          mountRef.current.innerHTML = '';
          const inner = document.createElement('div');
          mountRef.current.appendChild(inner);

          playerRef.current = new window.YT.Player(inner, {
            videoId: youtubeId,
            width: '100%',
            height: '100%',
            playerVars: {
              playsinline: 1,
              rel: 0,
              modestbranding: 1,
              origin: window.location.origin,
            },
            events: {
              onReady: (e) => {
                if (cancelled) return;
                readyRef.current = true;
                setLoadingApi(false);
                try {
                  e.target.setPlaybackRate(playbackRate);
                } catch {
                  // ignore rate error
                }
              },
              onStateChange: (e) => {
                if (cancelled) return;
                onPlayingChange(e.data === 1);
              },
              onError: (e) => {
                if (cancelled) return;
                setEmbedErr(e.data);
                setLoadingApi(false);
                onEmbedError(e.data);
              },
            },
          });
        })
        .catch(() => {
          if (!cancelled) {
            setEmbedErr(-1);
            setLoadingApi(false);
            onEmbedError(-1);
          }
        });

      return () => {
        cancelled = true;
        readyRef.current = false;
        if (playerRef.current) {
          try {
            playerRef.current.destroy();
          } catch {
            // ignore
          }
          playerRef.current = null;
        }
      };
    }, [youtubeId]);

    useEffect(() => {
      if (readyRef.current) {
        try {
          playerRef.current?.setPlaybackRate(Math.max(0.25, Math.min(2, playbackRate)));
        } catch {
          // ignore
        }
      }
    }, [playbackRate]);

    // Smooth ~25fps polling for cursor sync with official YouTube recording
    useEffect(() => {
      const id = window.setInterval(() => {
        if (!readyRef.current || !playerRef.current) return;
        try {
          const t = playerRef.current.getCurrentTime?.() || 0;
          const d = playerRef.current.getDuration?.() || 0;
          onTime(t, d);
        } catch {
          // ignore
        }
      }, 40);
      return () => window.clearInterval(id);
    }, [onTime]);

    // Drag handlers for floating mini-player header
    const handleDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isFloating || !cardRef.current) return;
      if ((e.target as HTMLElement).closest('button, a')) return;
      const rect = cardRef.current.getBoundingClientRect();
      dragOffsetRef.current = {
        dx: e.clientX - rect.left,
        dy: e.clientY - rect.top,
      };
      setDragPos({ x: rect.left, y: rect.top });
      setIsDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handleDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isDragging || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - rect.width - 8);
      const maxY = Math.max(8, window.innerHeight - rect.height - 8);
      const x = Math.max(8, Math.min(maxX, e.clientX - dragOffsetRef.current.dx));
      const y = Math.max(8, Math.min(maxY, e.clientY - dragOffsetRef.current.dy));
      setDragPos({ x, y });
    };

    const handleDragEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isDragging) return;
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    };

    const floatingStyle: CSSProperties | undefined =
      isFloating && dragPos
        ? {
            left: dragPos.x,
            top: dragPos.y,
            right: 'auto',
            bottom: 'auto',
          }
        : undefined;

    const handleDismissFloat = () => {
      setPinnedFloat(false);
      if (scrolledPast) setDismissedWhileScrolled(true);
    };

    return (
      <>
        <div
          ref={anchorRef}
          className="yt-slot-anchor"
          style={isFloating && reservedHeight ? { minHeight: reservedHeight } : undefined}
        >
          <div
            ref={cardRef}
            className={`yt-sync-card${isFloating ? ' is-floating' : ''}${
              isFloating && expanded ? ' is-expanded' : ''
            }${isDragging ? ' is-dragging' : ''}`}
            style={floatingStyle}
          >
            {isFloating && (
              <div
                className="yt-floating-header"
                onPointerDown={handleDragStart}
                onPointerMove={handleDragMove}
                onPointerUp={handleDragEnd}
                onPointerCancel={handleDragEnd}
                title="Kéo để di chuyển video YouTube"
              >
                <div className="yt-floating-title">
                  <GripHorizontal size={15} />
                  <span>{title}</span>
                </div>
                <div className="yt-floating-actions">
                  {dragPos && (
                    <button
                      type="button"
                      className="yt-icon-btn"
                      onClick={() => setDragPos(null)}
                      title="Đưa về góc dưới bên phải"
                      aria-label="Đưa về góc dưới bên phải"
                    >
                      <CornerDownRight size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    className={`yt-icon-btn${pinnedFloat ? ' active' : ''}`}
                    onClick={() => setPinnedFloat((p) => !p)}
                    title={pinnedFloat ? 'Bỏ ghim nổi' : 'Ghim nổi cố định'}
                    aria-label={pinnedFloat ? 'Bỏ ghim nổi' : 'Ghim nổi cố định'}
                  >
                    {pinnedFloat ? <PinOff size={13} /> : <Pin size={13} />}
                  </button>
                  <button
                    type="button"
                    className="yt-icon-btn"
                    onClick={() => setExpanded((x) => !x)}
                    title={expanded ? 'Thu gọn video' : 'Mở rộng video'}
                    aria-label={expanded ? 'Thu gọn video' : 'Mở rộng video'}
                  >
                    {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                  </button>
                  <button
                    type="button"
                    className="yt-icon-btn"
                    onClick={handleDismissFloat}
                    title="Thu về đầu trang"
                    aria-label="Thu về đầu trang"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            )}

            <div
              className={`yt-frame-box${expanded ? ' expanded' : ''}`}
              aria-label={`Bản gốc YouTube: ${title}`}
            >
              <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
            </div>

            <div className="yt-sync-meta">
              {!isFloating && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="badge badge-green">● Âm thanh gốc YouTube</span>
                  {loadingApi && embedErr === null && (
                    <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                      Đang tải trình phát bản gốc…
                    </span>
                  )}
                  <button
                    type="button"
                    className={`btn btn-sm${pinnedFloat ? ' btn-teal' : ''}`}
                    onClick={() => {
                      setDismissedWhileScrolled(false);
                      setPinnedFloat((p) => !p);
                    }}
                  >
                    {pinnedFloat ? <PinOff size={13} /> : <Pin size={13} />}
                    {pinnedFloat ? 'Bỏ ghim nổi' : 'Ghim nổi'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setExpanded((x) => !x)}
                  >
                    {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    {expanded ? 'Thu gọn video' : 'Mở rộng video'}
                  </button>
                  {youtubeUrl && (
                    <a
                      href={youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm"
                    >
                      Mở YouTube <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              )}

              <div className="yt-offset-row">
                <span style={{ fontSize: isFloating ? '0.76rem' : '0.82rem', color: 'var(--ink-muted)' }}>
                  {isFloating ? 'Offset:' : 'Đồng bộ ô 1 (Offset):'}{' '}
                  <strong>{beatOffsetSec.toFixed(1)}s</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={isFloating ? { padding: '3px 7px', fontSize: '0.76rem' } : undefined}
                  onClick={() => onBeatOffsetChange(Math.round((beatOffsetSec - 0.2) * 10) / 10)}
                >
                  −0.2s
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={isFloating ? { padding: '3px 7px', fontSize: '0.76rem' } : undefined}
                  onClick={() => onBeatOffsetChange(Math.round((beatOffsetSec + 0.2) * 10) / 10)}
                >
                  +0.2s
                </button>
                {!isFloating && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const nowSec = readyRef.current ? playerRef.current?.getCurrentTime?.() || 0 : 0;
                      onBeatOffsetChange(Math.round(nowSec * 10) / 10);
                    }}
                  >
                    Đặt ô 1 tại vị trí đang phát
                  </button>
                )}
                {beatOffsetSec !== 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={isFloating ? { padding: '3px 6px' } : undefined}
                    onClick={() => onBeatOffsetChange(0)}
                    aria-label="Đặt lại offset về 0 giây"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>

              {embedErr !== null && (
                <div className="alert-error" style={{ marginTop: 4, marginBottom: 0 }}>
                  Video gốc tạm không nhúng được (mã {embedErr}).{' '}
                  <button
                    type="button"
                    className="btn btn-sm btn-teal"
                    style={{ marginLeft: 4 }}
                    onClick={onSwitchToTabAudio}
                  >
                    Chuyển sang Tiếng đàn Tab
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {scrolledPast && dismissedWhileScrolled && !pinnedFloat && (
          <button
            type="button"
            className="btn btn-teal yt-reopen-pill"
            onClick={() => setDismissedWhileScrolled(false)}
          >
            <Play size={14} /> Hiện video YouTube nổi
          </button>
        )}
      </>
    );
  }
);
