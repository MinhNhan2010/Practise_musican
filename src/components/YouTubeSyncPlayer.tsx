import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { ExternalLink, Maximize2, Minimize2, RotateCcw } from 'lucide-react';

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
    const mountRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const readyRef = useRef(false);
    const [expanded, setExpanded] = useState(false);
    const [embedErr, setEmbedErr] = useState<number | null>(null);
    const [loadingApi, setLoadingApi] = useState(true);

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
          // YouTube supports rates in [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]
          const nearest = Math.max(0.25, Math.min(2, rate));
          playerRef.current?.setPlaybackRate(nearest);
        }
      },
      getCurrentTime: () => {
        if (!readyRef.current) return 0;
        return playerRef.current?.getCurrentTime?.() || 0;
      },
    }));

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
          // Create fresh target div inside container so YT.Player replaces it safely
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
                const playing = e.data === 1;
                onPlayingChange(playing);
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

    return (
      <div className="yt-sync-card">
        <div
          className={`yt-frame-box${expanded ? ' expanded' : ''}`}
          aria-label={`Bản gốc YouTube: ${title}`}
        >
          <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
        </div>

        <div className="yt-sync-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-green">● Âm thanh gốc YouTube</span>
            {loadingApi && embedErr === null && (
              <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Đang tải trình phát bản gốc…
              </span>
            )}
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

          <div className="yt-offset-row">
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              Đồng bộ ô 1 (Offset): <strong>{beatOffsetSec.toFixed(1)}s</strong>
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onBeatOffsetChange(Math.round((beatOffsetSec - 0.2) * 10) / 10)}
            >
              −0.2s
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onBeatOffsetChange(Math.round((beatOffsetSec + 0.2) * 10) / 10)}
            >
              +0.2s
            </button>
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
            {beatOffsetSec !== 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onBeatOffsetChange(0)}
                aria-label="Đặt lại offset về 0 giây"
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>

          {embedErr !== null && (
            <div className="alert-error" style={{ marginTop: 6, marginBottom: 0 }}>
              Video gốc tạm không nhúng được trong trình duyệt này (mã {embedErr}). Bạn có thể{' '}
              <button
                type="button"
                className="btn btn-sm btn-teal"
                style={{ marginLeft: 4 }}
                onClick={onSwitchToTabAudio}
              >
                Chuyển sang Tiếng đàn Tab
              </button>{' '}
              hoặc mở trực tiếp trên YouTube.
            </div>
          )}
        </div>
      </div>
    );
  }
);
