import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { ExternalLink, Upload, Plus, Save, Play, Square } from 'lucide-react';
import {
  db,
  OperationType,
  handleFirestoreError,
  serializeSongClient,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { analyzeAudioFile } from '../lib/audioAnalyzer';
import { renderSongAudioBlobUrl } from '../lib/audioSynth';
import { STRUMMING_PATTERNS } from '../lib/strummingPatterns';
import { runSimulatedGrade, recordAndGradePractice } from '../lib/micGrader';
import type { ChordVersion, GradeResult, Song } from '../lib/types';
import { ChordDiagramPopover } from '../components/ChordDiagramPopover';
import { AudioPlayerBar } from '../components/AudioPlayerBar';
import { ChordBeatGrid } from '../components/ChordBeatGrid';

interface SongPageProps {
  onNavigate: (path: string) => void;
}

function safeParseGrid(json: string, fallback: string[][]): string[][] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function SongPage({ onNavigate }: SongPageProps) {
  const { user, ensureSignedIn } = useAuth();
  const [catalog, setCatalog] = useState<Song[]>([]);
  const [userSongs, setUserSongs] = useState<Song[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(
    () => window.location.hash.replace(/^#/, '') || 'uzOE3c12w0U'
  );
  const [searchQ, setSearchQ] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'title' | 'key' | 'style'>('newest');

  const [newInput, setNewInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Detail states
  const [chordMode, setChordMode] = useState<'simple' | 'full'>('simple');
  const [stem, setStem] = useState<'full' | 'vocal'>('full');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [segmentLen, setSegmentLen] = useState(4);
  const [loopRange, setLoopRange] = useState<[number, number] | null>(null);
  const [activeBar, setActiveBar] = useState<number | null>(null);
  const [activeBeat, setActiveBeat] = useState<number | null>(null);
  const [selectedChordDiagram, setSelectedChordDiagram] = useState<string | null>(null);

  // Error reporting
  const [reportMode, setReportMode] = useState(false);
  const [reportedBars, setReportedBars] = useState<Set<number>>(new Set());

  // Chord versions & inline editing
  const [versions, setVersions] = useState<ChordVersion[]>([]);
  const [activeVersionId, setActiveVersionId] = useState<string>('auto');
  const [editMode, setEditMode] = useState(false);
  const [draftSimple, setDraftSimple] = useState<string[][]>([]);
  const [draftFull, setDraftFull] = useState<string[][]>([]);
  const [versionNameInput, setVersionNameInput] = useState('');

  // Song accompaniment check
  const [monitorMode, setMonitorMode] = useState('speaker_vocal');
  const [metroLevel, setMetroLevel] = useState('off');
  const [targetStyleId, setTargetStyleId] = useState('auto');
  const [consentSave, setConsentSave] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checkBeatMsg, setCheckBeatMsg] = useState('');
  const [checkResult, setCheckResult] = useState<GradeResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const checkCardRef = useRef<HTMLElement>(null);

  // Sync URL hash changes
  useEffect(() => {
    const onHash = () => {
      const id = window.location.hash.replace(/^#/, '');
      if (id) setSelectedId(id);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Load shared public catalog from backend API (backed by Firestore Admin SDK)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const resp = await fetch('/api/v1/songs');
        if (!resp.ok) throw new Error('API lỗi');
        const data = await resp.json();
        if (alive && Array.isArray(data.songs)) {
          setCatalog(data.songs);
        }
      } catch {
        if (alive) {
          setStatusMsg({ type: 'err', text: 'Không thể tải danh sách bài hát lúc này.' });
        }
      } finally {
        if (alive) setLoadingCatalog(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Load user's private songs & chord versions only when authenticated
  useEffect(() => {
    if (!user) {
      setUserSongs([]);
      setVersions([]);
      return;
    }
    const qSongs = query(collection(db, 'songs'), where('ownerId', '==', user.uid));
    const unsubSongs = onSnapshot(
      qSongs,
      (snap) => {
        const items: Song[] = snap.docs.map((d) => {
          const data = d.data();
          const parse = (s: string, fb: unknown) => {
            try {
              return JSON.parse(s);
            } catch {
              return fb;
            }
          };
          return {
            id: d.id,
            title: data.title,
            artist: data.artist,
            sourceType: data.sourceType,
            youtubeId: data.youtubeId || '',
            youtubeUrl: data.youtubeUrl || '',
            key: data.key,
            bpm: Number(data.bpm) || 90,
            beatsPerBar: Number(data.beatsPerBar) || 4,
            totalBars: Number(data.totalBars) || 32,
            durationSec: Number(data.durationSec) || 120,
            capoText: data.capoText,
            mainLoopStart: Number(data.mainLoopStart) || 1,
            mainLoopEnd: Number(data.mainLoopEnd) || 8,
            recommendedStyles: parse(data.recommendedStylesJson, []),
            chordsSummary: parse(data.chordsSummaryJson, []),
            beatsSimple: parse(data.beatsSimpleJson, []),
            beatsFull: parse(data.beatsFullJson, []),
            exercises: parse(data.exercisesJson, []),
            analyzedAt: data.analyzedAt || '',
            isPublic: Boolean(data.isPublic),
            ownerId: data.ownerId,
            createdAt: data.createdAt || '',
          };
        });
        setUserSongs(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'songs')
    );

    const qVer = query(collection(db, 'chordVersions'), where('ownerId', '==', user.uid));
    const unsubVer = onSnapshot(
      qVer,
      (snap) => {
        const list: ChordVersion[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChordVersion, 'id'>),
        }));
        setVersions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chordVersions')
    );

    return () => {
      unsubSongs();
      unsubVer();
    };
  }, [user]);

  const allSongs = useMemo(() => {
    const map = new Map<string, Song>();
    for (const s of catalog) map.set(s.id, s);
    for (const s of userSongs) map.set(s.id, s);
    return Array.from(map.values());
  }, [catalog, userSongs]);

  const filteredSongs = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    let list = allSongs.filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.key.toLowerCase().includes(q)
    );
    list = [...list];
    if (sortBy === 'title') list.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    else if (sortBy === 'key') list.sort((a, b) => a.key.localeCompare(b.key));
    else if (sortBy === 'style') {
      list.sort((a, b) =>
        (a.recommendedStyles[0]?.name || '').localeCompare(b.recommendedStyles[0]?.name || '', 'vi')
      );
    } else {
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }
    return list;
  }, [allSongs, searchQ, sortBy]);

  const activeSong = useMemo(() => {
    return (
      allSongs.find((s) => s.id === selectedId) ||
      allSongs.find((s) => s.id === 'uzOE3c12w0U') ||
      allSongs[0] ||
      null
    );
  }, [allSongs, selectedId]);

  // Reset per-song local UI states on song change
  useEffect(() => {
    setLoopRange(null);
    setActiveBar(null);
    setActiveBeat(null);
    setReportedBars(new Set());
    setReportMode(false);
    setActiveVersionId('auto');
    setEditMode(false);
    setCheckResult(null);
  }, [activeSong?.id]);

  const songVersions = useMemo(
    () => versions.filter((v) => activeSong && v.songId === activeSong.id),
    [versions, activeSong]
  );

  const displayedGrid = useMemo(() => {
    if (!activeSong) return [];
    if (editMode) return chordMode === 'full' ? draftFull : draftSimple;
    const chosenVer = songVersions.find((v) => v.id === activeVersionId);
    if (chosenVer) {
      return chordMode === 'full'
        ? safeParseGrid(chosenVer.beatsFullJson, activeSong.beatsFull)
        : safeParseGrid(chosenVer.beatsSimpleJson, activeSong.beatsSimple);
    }
    return chordMode === 'full' ? activeSong.beatsFull : activeSong.beatsSimple;
  }, [activeSong, chordMode, editMode, draftSimple, draftFull, songVersions, activeVersionId]);

  // Audio Blob URL synchronized with current song & stem
  const audioUrl = useMemo(() => {
    if (!activeSong) return '';
    return renderSongAudioBlobUrl(activeSong, stem, chordMode);
  }, [activeSong, stem, chordMode]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioUrl]);

  const selectSong = (id: string) => {
    setSelectedId(id);
    window.history.replaceState(null, '', `/bai-hat#${id}`);
  };

  const handleAnalyzeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = newInput.trim();
    if (!q) return;
    setAnalyzing(true);
    setStatusMsg(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        const token = await user.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      }
      const resp = await fetch('/api/v1/analyze-query', {
        method: 'POST',
        headers,
        body: JSON.stringify({ query: q }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Phân tích thất bại');
      const analyzed: Song = data.song;
      setCatalog((prev) => [analyzed, ...prev.filter((s) => s.id !== analyzed.id)]);
      selectSong(analyzed.id);
      setNewInput('');
      setStatusMsg({
        type: 'ok',
        text: data.saved
          ? `Đã phân tích và lưu "${analyzed.title}".`
          : `Đã phân tích nhanh "${analyzed.title}". Đăng nhập để lưu lâu dài vào tài khoản.`,
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể phân tích bài hát.',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setAnalyzing(true);
    setStatusMsg(null);
    try {
      const analyzed = await analyzeAudioFile(file);
      setCatalog((prev) => [analyzed, ...prev.filter((s) => s.id !== analyzed.id)]);
      selectSong(analyzed.id);
      setStatusMsg({
        type: 'ok',
        text: `Đã phân tích file "${file.name}": Tông ${analyzed.key}, ~${analyzed.bpm} BPM, ${analyzed.totalBars} ô. Nhấn "Lưu vào tài khoản" nếu muốn giữ lại.`,
      });
    } catch {
      setStatusMsg({
        type: 'err',
        text: 'Không thể giải mã file âm thanh. Vui lòng thử file MP3 hoặc WAV chuẩn.',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const ensureSongPersisted = async (song: Song, uid: string): Promise<string> => {
    if (song.isPublic === true || song.ownerId === uid) return song.id;
    const prefix = `u-${uid}-`;
    const cleanBase = song.id.replace(/[^A-Za-z0-9_-]/g, '-');
    const docId = (cleanBase.startsWith(prefix) ? cleanBase : `${prefix}${cleanBase}`).slice(0, 128);
    const ref = doc(db, 'songs', docId);
    let createdAt = song.createdAt || new Date().toISOString();
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        const d = existing.data();
        if (d.ownerId === uid && typeof d.createdAt === 'string') {
          createdAt = d.createdAt;
        }
      }
    } catch {
      // Document may not exist yet; proceed with create
    }
    await setDoc(
      ref,
      serializeSongClient({
        ...song,
        createdAt,
        ownerId: uid,
        isPublic: false,
      })
    );
    if (docId !== song.id) {
      const persisted: Song = { ...song, id: docId, ownerId: uid, isPublic: false, createdAt };
      setUserSongs((prev) => [persisted, ...prev.filter((s) => s.id !== docId)]);
      setSelectedId(docId);
      window.history.replaceState(null, '', `/bai-hat#${docId}`);
    }
    return docId;
  };

  const handleSaveCurrentSong = async () => {
    if (!activeSong) return;
    const u = await ensureSignedIn();
    if (!u) return;
    try {
      await ensureSongPersisted(activeSong, u.uid);
      setStatusMsg({ type: 'ok', text: `Đã lưu bài "${activeSong.title}" vào tài khoản của bạn.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `songs/${activeSong.id}`);
    }
  };

  const handleAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !activeSong) return;
    const secPerBeat = 60 / (activeSong.bpm || 90);
    const barDur = secPerBeat * (activeSong.beatsPerBar || 4);

    if (loopRange) {
      const loopStartSec = (loopRange[0] - 1) * barDur;
      const loopEndSec = loopRange[1] * barDur;
      if (audio.currentTime >= loopEndSec || audio.currentTime < loopStartSec - 0.15) {
        audio.currentTime = loopStartSec;
      }
    }

    const totalBeats = Math.floor(audio.currentTime / secPerBeat);
    const bIdx = Math.floor(totalBeats / (activeSong.beatsPerBar || 4));
    const beatIdx = totalBeats % (activeSong.beatsPerBar || 4);
    if (bIdx < activeSong.totalBars) {
      setActiveBar(bIdx);
      setActiveBeat(beatIdx);
    }
  };

  const handleSeekBeat = (barIdx: number, beatIdx: number) => {
    const audio = audioRef.current;
    if (!audio || !activeSong) return;
    const secPerBeat = 60 / (activeSong.bpm || 90);
    audio.currentTime = (barIdx * activeSong.beatsPerBar + beatIdx) * secPerBeat;
    setActiveBar(barIdx);
    setActiveBeat(beatIdx);
  };

  const handleToggleReportBar = (barNum: number) => {
    setReportedBars((prev) => {
      const next = new Set(prev);
      if (next.has(barNum)) next.delete(barNum);
      else next.add(barNum);
      return next;
    });
  };

  const handleSubmitReport = async () => {
    if (!activeSong) return;
    if (reportedBars.size === 0) {
      setReportMode(false);
      return;
    }
    const u = await ensureSignedIn();
    if (!u) return;
    const sorted = Array.from(reportedBars).sort((a, b) => a - b);
    let barNumbersStr = '';
    for (const n of sorted) {
      const next = barNumbersStr ? `${barNumbersStr}, ${n}` : String(n);
      if (next.length > 500) break;
      barNumbersStr = next;
    }
    try {
      const persistedSongId = await ensureSongPersisted(activeSong, u.uid);
      await addDoc(collection(db, 'barReports'), {
        songId: persistedSongId,
        songTitle: activeSong.title.slice(0, 200),
        barNumbers: barNumbersStr,
        note: `Người dùng đánh dấu ${sorted.length} ô cần rà soát lại hợp âm.`,
        ownerId: u.uid,
        createdAt: new Date().toISOString(),
      });
      setStatusMsg({
        type: 'ok',
        text: `Đã gửi báo cáo sai ở các ô: ${barNumbersStr}. Cảm ơn bạn đóng góp!`,
      });
      setReportMode(false);
      setReportedBars(new Set());
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'barReports');
    }
  };

  const startNewVersionEdit = async () => {
    if (!activeSong) return;
    const u = await ensureSignedIn();
    if (!u) return;
    setDraftSimple(activeSong.beatsSimple.map((r) => [...r]));
    setDraftFull(activeSong.beatsFull.map((r) => [...r]));
    setVersionNameInput(`Bản sửa ${songVersions.length + 1}`);
    setEditMode(true);
  };

  const saveNewVersion = async () => {
    if (!activeSong) return;
    const u = await ensureSignedIn();
    if (!u) return;
    const now = new Date().toISOString();
    try {
      const persistedSongId = await ensureSongPersisted(activeSong, u.uid);
      const docRef = await addDoc(collection(db, 'chordVersions'), {
        songId: persistedSongId,
        songTitle: activeSong.title.slice(0, 200),
        versionName: (versionNameInput.trim() || `Bản sửa ${songVersions.length + 1}`).slice(0, 100),
        beatsSimpleJson: JSON.stringify(draftSimple).slice(0, 20000),
        beatsFullJson: JSON.stringify(draftFull).slice(0, 20000),
        ownerId: u.uid,
        createdAt: now,
        updatedAt: now,
      });
      setActiveVersionId(docRef.id);
      setEditMode(false);
      setStatusMsg({ type: 'ok', text: 'Đã lưu bản hợp âm mới thành công.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'chordVersions');
    }
  };

  const handleEditCell = (barIdx: number, beatIdx: number, val: string) => {
    if (chordMode === 'full') {
      setDraftFull((prev) =>
        prev.map((row, r) =>
          r === barIdx ? row.map((c, i) => (i === beatIdx ? val : c)) : row
        )
      );
    } else {
      setDraftSimple((prev) =>
        prev.map((row, r) =>
          r === barIdx ? row.map((c, i) => (i === beatIdx ? val : c)) : row
        )
      );
    }
  };

  const buildPracticeLink = (styleId: string, bpm: number, bars: number, progression: string) => {
    if (!activeSong) return '/luyen-tap';
    const qs = new URLSearchParams({
      dieu: styleId,
      vong: progression,
      bpm: String(Math.round(bpm)),
      bars: String(bars),
      bai: activeSong.id,
      ten: activeSong.title,
      key: activeSong.key,
    });
    return `/luyen-tap?${qs.toString()}`;
  };

  const handleStartCheck = async (simulate = false) => {
    if (!activeSong) return;
    setCheckResult(null);
    const startBar = loopRange ? loopRange[0] : activeSong.mainLoopStart;
    const endBar = loopRange ? loopRange[1] : activeSong.mainLoopEnd;
    const barChords = displayedGrid
      .slice(Math.max(0, startBar - 1), Math.min(displayedGrid.length, endBar))
      .slice(0, 400)
      .map((r) => r[0] || activeSong.key);
    if (barChords.length === 0) {
      setStatusMsg({ type: 'err', text: 'Bài hát chưa có dữ liệu ô nhịp để kiểm tra.' });
      return;
    }
    const styleObj =
      STRUMMING_PATTERNS.find((p) => p.id === targetStyleId) ||
      STRUMMING_PATTERNS.find((p) => p.id === activeSong.recommendedStyles[0]?.id) ||
      STRUMMING_PATTERNS[0];

    setChecking(true);
    let result: GradeResult | null = null;
    try {
      if (simulate) {
        result = runSimulatedGrade(barChords, activeSong.bpm);
      } else {
        const ctrl = new AbortController();
        abortRef.current = ctrl;
        const vol =
          metroLevel === 'low' ? 0.25 : metroLevel === 'mid' ? 0.55 : metroLevel === 'high' ? 0.85 : 0;
        result = await recordAndGradePractice({
          chords: barChords,
          bpm: activeSong.bpm,
          beatsPerBar: activeSong.beatsPerBar,
          latencyMs: 45,
          metronomeSound: monitorMode === 'headphones_full' ? 'click' : 'speaker_hihat',
          metronomeVolume: vol,
          abortSignal: ctrl.signal,
          onBeat: (phase, bar, beat) => {
            setCheckBeatMsg(
              phase === 'countin'
                ? `Đếm vào nhịp: ${beat}/${activeSong.beatsPerBar}`
                : `Đang ghi ô ${startBar + bar - 1} · phách ${beat}`
            );
          },
        });
      }
      setCheckResult(result);
    } catch (err: unknown) {
      if ((err as Error)?.message !== 'ABORTED') {
        setStatusMsg({
          type: 'err',
          text: 'Không truy cập được micro. Bạn có thể bấm "Chấm thử (bản mô phỏng)" để xem báo cáo mẫu.',
        });
      }
    } finally {
      setChecking(false);
      setCheckBeatMsg('');
      abortRef.current = null;
    }

    if (result && consentSave && user) {
      try {
        const persistedSongId = await ensureSongPersisted(activeSong, user.uid);
        await addDoc(collection(db, 'practiceSessions'), {
          mode: 'song_check',
          songId: persistedSongId,
          songTitle: activeSong.title.slice(0, 200),
          styleId: styleObj.id,
          styleName: styleObj.name,
          bpm: Math.max(30, Math.min(300, Math.round(activeSong.bpm))),
          bars: barChords.length,
          chordProgression: barChords.join(', ').slice(0, 400),
          rhythmScore: result.rhythmScore,
          chordScore: result.chordScore,
          overallScore: result.overallScore,
          avgOffsetMs: result.avgOffsetMs,
          feedback: result.feedback.slice(0, 500),
          ownerId: user.uid,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'practiceSessions');
      }
    }
  };

  const mainLoopProg = activeSong
    ? activeSong.beatsSimple
        .slice(activeSong.mainLoopStart - 1, activeSong.mainLoopEnd)
        .map((r) => r.filter(Boolean).join(' ') || activeSong.key)
        .join(', ')
    : '';

  return (
    <div>
      <header className="gc-banner">
        <h1>Chọn bài</h1>
        <span className="gc-banner-sub">Hợp âm · điệu nên đệm · bài tập cho một bài hát</span>
      </header>

      {statusMsg && (
        <div className={statusMsg.type === 'ok' ? 'alert-success' : 'alert-error'}>
          {statusMsg.text}
        </div>
      )}

      {/* New Song & Catalog Card */}
      <section className="card">
        <div className="section-label">BÀI HÁT MỚI</div>
        <p className="helper-text">
          Dán link YouTube, gõ tên bài + ca sĩ, hoặc tải file nhạc — khoảng nửa phút.
        </p>

        <form id="f" className="analyze-row" onSubmit={handleAnalyzeSubmit}>
          <input
            id="nhap"
            type="text"
            className="input"
            placeholder="Link YouTube hoặc tên bài, vd: Một nhà Da Lab"
            value={newInput}
            onChange={(e) => setNewInput(e.target.value)}
            maxLength={300}
          />
          <button id="go" type="submit" className="btn btn-dark" disabled={analyzing}>
            {analyzing ? 'Đang phân tích…' : 'Phân tích'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn"
            disabled={analyzing}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Tải file nhạc
          </button>
        </form>

        <div className="section-label">
          BÀI ĐÃ CÓ · {allSongs.length} bài
        </div>
        <div className="catalog-toolbar">
          <input
            id="songQ"
            type="search"
            className="input"
            placeholder="Tìm tên bài…"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          <div id="songSort" className="seg" role="group" aria-label="Sắp xếp">
            {(
              [
                ['newest', 'Mới nhất'],
                ['title', 'Tên'],
                ['key', 'Tông'],
                ['style', 'Điệu'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={sortBy === val ? 'active' : ''}
                onClick={() => setSortBy(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div id="songs" className="song-list">
          {loadingCatalog && (
            <div style={{ padding: 14, color: 'var(--ink-muted)' }}>Đang tải danh sách bài…</div>
          )}
          {!loadingCatalog &&
            filteredSongs.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`song-row${activeSong?.id === s.id ? ' active' : ''}`}
                onClick={() => selectSong(s.id)}
              >
                <span className="song-row-title">{s.title}</span>
                <span className="song-row-key">{s.key}</span>
                <span className="song-row-style">{s.recommendedStyles[0]?.name || 'Ballad'}</span>
                <span className="song-row-bpm">{s.bpm} BPM</span>
              </button>
            ))}
        </div>
      </section>

      {activeSong && (
        <>
          {/* Song Summary */}
          <section id="res" className="card card-white">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <h2
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  fontWeight: 400,
                  fontSize: 'clamp(1.5rem, 3vw, 2.1rem)',
                  margin: 0,
                }}
              >
                {activeSong.title}
              </h2>
              {activeSong.sourceType === 'upload' && (
                <button type="button" className="btn btn-sm" onClick={handleSaveCurrentSong}>
                  <Save size={14} /> Lưu vào tài khoản
                </button>
              )}
            </div>

            <div className="badges-row">
              <span className="badge">Tông {activeSong.key}</span>
              <span className="badge">~{activeSong.bpm} BPM</span>
              <span className="badge">{activeSong.beatsPerBar} phách/ô</span>
              <span className="badge">{activeSong.totalBars} ô</span>
              <span className="badge badge-teal">{activeSong.capoText}</span>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 14,
                fontSize: '0.88rem',
                color: 'var(--ink-muted)',
              }}
            >
              {activeSong.youtubeUrl && (
                <a
                  href={activeSong.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}
                >
                  Nghe trên YouTube <ExternalLink size={14} />
                </a>
              )}
              <span>
                phân tích lúc {activeSong.analyzedAt || 'mới đây'} · máy có thể nghe sai, tai bạn
                quyết định.
              </span>
            </div>
          </section>

          {/* Two-Column Analysis */}
          <div className="analysis-grid">
            <section className="card" style={{ marginBottom: 0 }}>
              <h3 className="section-label">ĐIỆU NÊN ĐỆM</h3>
              {activeSong.recommendedStyles.map((st, idx) => (
                <div key={st.id} className="style-item">
                  <div className="style-head">
                    <span>
                      {idx + 1}. {st.name}
                    </span>
                    <span style={{ color: 'var(--teal-dark)' }}>{st.score}%</span>
                  </div>
                  <div className="style-bar">
                    <div className="style-bar-fill" style={{ width: `${Math.min(100, st.score)}%` }} />
                  </div>
                  <p style={{ margin: '0 0 9px', fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                    {st.description}
                  </p>
                  <a
                    href={buildPracticeLink(st.id, Math.round(activeSong.bpm * 0.75), 8, mainLoopProg)}
                    className="btn btn-sm"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(
                        buildPracticeLink(st.id, Math.round(activeSong.bpm * 0.75), 8, mainLoopProg)
                      );
                    }}
                  >
                    Tập vòng của bài với mẫu {st.name}
                  </a>
                </div>
              ))}
            </section>

            <section className="card" style={{ marginBottom: 0 }}>
              <h3 className="section-label">HỢP ÂM TRONG BÀI</h3>
              <p className="helper-text" style={{ fontSize: '0.84rem' }}>
                Bậc theo tông; viền đứt = ngoài tông. Chạm vào hợp âm để xem thế tay guitar.
              </p>
              <div className="chord-pills">
                {activeSong.chordsSummary.map((cs) => (
                  <button
                    key={cs.chord}
                    type="button"
                    className={`chord-pill${!cs.diatonic ? ' non-diatonic' : ''}${
                      selectedChordDiagram === cs.chord ? ' active' : ''
                    }`}
                    onClick={() => setSelectedChordDiagram(cs.chord)}
                  >
                    <span className="chord-pill-name">{cs.chord}</span>
                    <span className="chord-pill-meta">
                      {cs.degree} · {cs.percent}%
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Sticky Playback & Loop Toolbar */}
          <AudioPlayerBar
            song={activeSong}
            audioRef={audioRef}
            audioUrl={audioUrl}
            chordMode={chordMode}
            onChordModeChange={setChordMode}
            stem={stem}
            onStemChange={setStem}
            playbackRate={playbackRate}
            onPlaybackRateChange={setPlaybackRate}
            reportMode={reportMode}
            reportedCount={reportedBars.size}
            onToggleReportMode={() => {
              setReportMode((m) => !m);
              if (reportMode) setReportedBars(new Set());
            }}
            onSubmitReport={handleSubmitReport}
            onJumpToCheck={() =>
              checkCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            segmentLen={segmentLen}
            onSegmentLenChange={setSegmentLen}
            loopRange={loopRange}
            onLoopRangeChange={setLoopRange}
            onTimeUpdate={handleAudioTimeUpdate}
          />

          {/* Beat-Synchronized Chord Grid */}
          <section className="card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <h3 className="section-label" style={{ margin: 0 }}>
                HỢP ÂM THEO PHÁCH
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <label
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}
                >
                  <span>Bản</span>
                  <select
                    className="select"
                    style={{ padding: '5px 8px' }}
                    value={activeVersionId}
                    disabled={editMode}
                    onChange={async (e) => {
                      const val = e.target.value;
                      if (val === '__new__') {
                        await startNewVersionEdit();
                      } else {
                        setActiveVersionId(val);
                      }
                    }}
                  >
                    <option value="auto">Máy nghe</option>
                    {songVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.versionName}
                      </option>
                    ))}
                    <option value="__new__">+ Tạo bản mới…</option>
                  </select>
                </label>

                {!editMode ? (
                  <button type="button" className="btn btn-sm" onClick={startNewVersionEdit}>
                    <Plus size={14} /> Bản mới
                  </button>
                ) : (
                  <>
                    <input
                      type="text"
                      className="input"
                      style={{ padding: '5px 9px', width: 150, fontSize: '0.85rem' }}
                      placeholder="Tên bản sửa…"
                      value={versionNameInput}
                      onChange={(e) => setVersionNameInput(e.target.value)}
                      maxLength={80}
                    />
                    <button type="button" className="btn btn-sm btn-teal" onClick={saveNewVersion}>
                      <Save size={14} /> Lưu thành bản mới
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setEditMode(false)}
                    >
                      Huỷ
                    </button>
                  </>
                )}
              </div>
            </div>

            <ChordBeatGrid
              grid={displayedGrid}
              beatsPerBar={activeSong.beatsPerBar}
              activeBar={activeBar}
              activeBeat={activeBeat}
              loopRange={loopRange}
              reportMode={reportMode}
              reportedBars={reportedBars}
              editMode={editMode}
              onToggleReportBar={handleToggleReportBar}
              onSelectLoopRange={(start, end) => setLoopRange([start, end])}
              onSeekBeat={handleSeekBeat}
              onEditCell={handleEditCell}
            />
          </section>

          {/* Song Accompaniment Check */}
          <section ref={checkCardRef} className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <h3 className="section-label" style={{ margin: 0 }}>
                KIỂM TRA ĐỆM BÀI
              </h3>
              <span className="badge badge-amber">thử nghiệm</span>
            </div>

            <div className="form-grid-3" style={{ marginBottom: 12 }}>
              <div className="form-field">
                <label htmlFor="monitorMode">Nghe bài bằng</label>
                <select
                  id="monitorMode"
                  className="select"
                  value={monitorMode}
                  onChange={(e) => setMonitorMode(e.target.value)}
                >
                  <option value="speaker_vocal">Loa · chỉ giọng hát (khuyên dùng)</option>
                  <option value="headphones_full">Tai nghe · cả bài (chấm chuẩn nhất)</option>
                  <option value="speaker_full">Loa · cả bài (để thử)</option>
                  <option value="none">Không phát nhạc (chỉ đếm 4 tiếng)</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="metroLevel">Nhịp giữ tempo</label>
                <select
                  id="metroLevel"
                  className="select"
                  value={metroLevel}
                  onChange={(e) => setMetroLevel(e.target.value)}
                >
                  <option value="off">Tắt</option>
                  <option value="low">Bật · nhỏ</option>
                  <option value="mid">Bật · vừa</option>
                  <option value="high">Bật · to</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="targetStyle">Điệu bạn định đệm</label>
                <select
                  id="targetStyle"
                  className="select"
                  value={targetStyleId}
                  onChange={(e) => setTargetStyleId(e.target.value)}
                >
                  <option value="auto">Tự do — máy nhận xét</option>
                  {STRUMMING_PATTERNS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.88rem',
                marginBottom: 12,
              }}
            >
              <input
                type="checkbox"
                checked={consentSave}
                onChange={(e) => setConsentSave(e.target.checked)}
              />
              <span>Lưu kết quả kiểm tra vào trang Tiến trình (khi đã đăng nhập)</span>
            </label>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                Thời gian kiểm tra khoảng{' '}
                <strong>
                  {loopRange
                    ? Math.round(
                        ((loopRange[1] - loopRange[0] + 1) * activeSong.beatsPerBar * 60) /
                          activeSong.bpm
                      )
                    : activeSong.durationSec}{' '}
                  s
                </strong>
              </span>
              {!checking ? (
                <>
                  <button
                    type="button"
                    className="btn btn-dark"
                    onClick={() => handleStartCheck(false)}
                  >
                    ● Bắt đầu kiểm tra
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleStartCheck(true)}
                  >
                    <Play size={14} /> Chấm thử (bản mô phỏng)
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-orange"
                  onClick={() => abortRef.current?.abort()}
                >
                  <Square size={14} /> Dừng kiểm tra
                </button>
              )}
              {checkBeatMsg && <span className="badge badge-amber">{checkBeatMsg}</span>}
            </div>

            {checkResult && (
              <div
                style={{
                  marginTop: 14,
                  padding: 14,
                  borderRadius: 12,
                  background: '#ffffff',
                  border: '1px solid var(--line)',
                }}
              >
                <div className="badges-row" style={{ marginTop: 0 }}>
                  <span className="badge badge-teal">Tổng điểm: {checkResult.overallScore}/100</span>
                  <span className="badge">Nhịp: {checkResult.rhythmScore}/100</span>
                  <span className="badge">Hợp âm: {checkResult.chordScore}/100</span>
                  <span className="badge">Độ lệch TB: {checkResult.avgOffsetMs} ms</span>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.92rem' }}>{checkResult.feedback}</p>
              </div>
            )}
          </section>

          {/* Progressive Exercises */}
          <section className="card">
            <h3 className="section-label">BÀI TẬP TỪ DỄ ĐẾN KHÓ</h3>
            <div id="steps" className="exercises-grid">
              {activeSong.exercises.map((ex) => {
                const url = buildPracticeLink(ex.styleId, ex.bpm, ex.bars, ex.progression);
                return (
                  <div key={ex.step} className="exercise-card">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 6 }}>
                        <span className="exercise-step">{ex.step}</span>
                        <strong style={{ fontSize: '0.96rem' }}>{ex.title}</strong>
                      </div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', paddingLeft: 32 }}>
                        {ex.bpm} BPM · {ex.bars} ô · {ex.displayProgression}
                      </div>
                    </div>
                    <div style={{ paddingLeft: 32 }}>
                      <a
                        href={url}
                        className="btn btn-sm btn-teal"
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(url);
                        }}
                      >
                        Tập
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {selectedChordDiagram && (
        <ChordDiagramPopover
          chord={selectedChordDiagram}
          onClose={() => setSelectedChordDiagram(null)}
        />
      )}
    </div>
  );
}
