import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { ExternalLink, Upload, Plus, Save, Play, Square, Star } from 'lucide-react';
import {
  db,
  OperationType,
  handleFirestoreError,
  serializeSongClient,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { analyzeAudioFile } from '../lib/audioAnalyzer';
import { TabPlaybackScheduler } from '../lib/audioSynth';
import {
  buildPlaybackSequence,
  getSongTabMeasures,
  INSTRUMENT_META,
  isAuthenticSoloTab,
} from '../lib/tabData';
import { STRUMMING_PATTERNS } from '../lib/strummingPatterns';
import { runSimulatedGrade, recordAndGradePractice } from '../lib/micGrader';
import type {
  ChordVersion,
  FavoriteSong,
  GradeResult,
  Song,
  TabInstrument,
} from '../lib/types';
import { ChordDiagramPopover } from '../components/ChordDiagramPopover';
import { AudioPlayerBar, type AudioSourceMode, type ViewTabMode } from '../components/AudioPlayerBar';
import { ChordBeatGrid } from '../components/ChordBeatGrid';
import { InteractiveTabPlayer } from '../components/InteractiveTabPlayer';
import { LiveFretboard } from '../components/LiveFretboard';
import { ChordSheetView } from '../components/ChordSheetView';
import { TunerModal } from '../components/TunerModal';
import { YouTubeSyncPlayer, type YouTubeSyncHandle } from '../components/YouTubeSyncPlayer';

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
  const [favorites, setFavorites] = useState<FavoriteSong[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(
    () => window.location.hash.replace(/^#/, '') || 'uzOE3c12w0U'
  );
  const [searchQ, setSearchQ] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'title' | 'key' | 'style' | 'fav'>('newest');

  const [newInput, setNewInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Audio, Tab, Instrument & View states
  const [audioSource, setAudioSource] = useState<AudioSourceMode>('youtube');
  const [instrument, setInstrument] = useState<TabInstrument>('steel');
  const [viewMode, setViewMode] = useState<ViewTabMode>('tab');
  const [showFretboard, setShowFretboard] = useState(true);
  const [chordMode, setChordMode] = useState<'simple' | 'full'>('simple');
  const [transposeSemi, setTransposeSemi] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [beatOffsetSec, setBeatOffsetSec] = useState(0);
  const [segmentLen, setSegmentLen] = useState(4);
  const [loopRange, setLoopRange] = useState<[number, number] | null>(null);
  const [countInEnabled, setCountInEnabled] = useState(false);
  const [withMetronome, setWithMetronome] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [countingIn, setCountingIn] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeBar, setActiveBar] = useState<number | null>(0);
  const [activeBeatFloat, setActiveBeatFloat] = useState(0);

  const [selectedChordDiagram, setSelectedChordDiagram] = useState<string | null>(null);
  const [showTuner, setShowTuner] = useState(false);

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
  const ytRef = useRef<YouTubeSyncHandle>(null);
  const checkCardRef = useRef<HTMLElement>(null);
  const tabSchedulerRef = useRef<TabPlaybackScheduler | null>(null);

  useEffect(() => {
    const sched = new TabPlaybackScheduler();
    tabSchedulerRef.current = sched;
    return () => sched.stop();
  }, []);

  useEffect(() => {
    const onHash = () => {
      const id = window.location.hash.replace(/^#/, '');
      if (id) setSelectedId(id);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Load shared public catalog from backend API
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

  // Load user's private songs, chord versions & favorites strictly inside auth listener
  useEffect(() => {
    if (!user) {
      setUserSongs([]);
      setVersions([]);
      setFavorites([]);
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
        setVersions(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChordVersion, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chordVersions')
    );

    const qFav = query(collection(db, 'favoriteSongs'), where('ownerId', '==', user.uid));
    const unsubFav = onSnapshot(
      qFav,
      (snap) => {
        setFavorites(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FavoriteSong, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'favoriteSongs')
    );

    return () => {
      unsubSongs();
      unsubVer();
      unsubFav();
    };
  }, [user]);

  const allSongs = useMemo(() => {
    const map = new Map<string, Song>();
    for (const s of catalog) map.set(s.id, s);
    for (const s of userSongs) map.set(s.id, s);
    return Array.from(map.values());
  }, [catalog, userSongs]);

  const favSongIdSet = useMemo(() => new Set(favorites.map((f) => f.songId)), [favorites]);

  const filteredSongs = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    let list = allSongs.filter(
      (s) =>
        (!q ||
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q) ||
          s.key.toLowerCase().includes(q)) &&
        (sortBy !== 'fav' || favSongIdSet.has(s.id))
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
  }, [allSongs, searchQ, sortBy, favSongIdSet]);

  const activeSong = useMemo(() => {
    return (
      allSongs.find((s) => s.id === selectedId) ||
      allSongs.find((s) => s.id === 'uzOE3c12w0U') ||
      allSongs[0] ||
      null
    );
  }, [allSongs, selectedId]);

  const activeFavDoc = useMemo(
    () => (activeSong ? favorites.find((f) => f.songId === activeSong.id) || null : null),
    [favorites, activeSong]
  );

  // Stop all playback & choose best default audio source whenever activeSong changes
  useEffect(() => {
    tabSchedulerRef.current?.stop();
    setIsPlaying(false);
    setCountingIn(0);
    setLoopRange(null);
    setActiveBar(0);
    setActiveBeatFloat(0);
    setBeatOffsetSec(activeSong?.id === 'uzOE3c12w0U' ? 1.2 : 0);
    setTransposeSemi(0);
    setReportedBars(new Set());
    setReportMode(false);
    setActiveVersionId('auto');
    setEditMode(false);
    setCheckResult(null);

    if (activeSong) {
      if (activeSong.localFullAudioUrl) setAudioSource('file_full');
      else if (activeSong.youtubeId) setAudioSource('youtube');
      else setAudioSource('tab');
    }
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

  const tabMeasures = useMemo(() => {
    if (!activeSong) return [];
    return getSongTabMeasures(activeSong, displayedGrid, instrument, transposeSemi);
  }, [activeSong, displayedGrid, instrument, transposeSemi]);

  const playSeq = useMemo(() => buildPlaybackSequence(tabMeasures), [tabMeasures]);

  const activeNotes = useMemo(() => {
    if (activeBar === null || !tabMeasures[activeBar]) return [];
    return tabMeasures[activeBar].notes.filter(
      (n) => Math.abs(n.beatOffset - activeBeatFloat) < 0.45
    );
  }, [tabMeasures, activeBar, activeBeatFloat]);

  const localAudioUrl = useMemo(() => {
    if (!activeSong) return '';
    return audioSource === 'file_vocal'
      ? activeSong.localVocalAudioUrl || activeSong.localFullAudioUrl || ''
      : activeSong.localFullAudioUrl || '';
  }, [activeSong, audioSource]);

  // Keep TabPlaybackScheduler live params synced
  useEffect(() => {
    const sched = tabSchedulerRef.current;
    if (!sched || !activeSong) return;
    sched.setPlaybackRate(playbackRate);
    sched.setInstrument(instrument);
    sched.setLoopRange(loopRange);
    sched.setWithMetronome(withMetronome);
  }, [playbackRate, instrument, loopRange, withMetronome, activeSong]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, localAudioUrl]);

  // Sync playhead from YouTube Original Audio
  const handleYouTubeTime = useCallback(
    (sec: number) => {
      if (audioSource !== 'youtube' || !activeSong) return;
      const adjusted = Math.max(0, sec - beatOffsetSec);
      const beatsPerBar = activeSong.beatsPerBar || 4;
      const secPerBeat = 60 / (activeSong.bpm || 90);
      const barDur = secPerBeat * beatsPerBar;

      if (loopRange) {
        const startSeqIdx = Math.max(0, playSeq.indexOf(loopRange[0] - 1));
        const spanBars = Math.max(1, loopRange[1] - loopRange[0] + 1);
        const loopStart = beatOffsetSec + startSeqIdx * barDur;
        const loopEnd = loopStart + spanBars * barDur;
        if (sec >= loopEnd) {
          ytRef.current?.seekTo(loopStart);
          return;
        }
      }

      const totalBeats = adjusted / secPerBeat;
      const seqLen = Math.max(1, playSeq.length);
      const seqStep = Math.min(seqLen - 1, Math.floor(totalBeats / beatsPerBar));
      const bIdx = playSeq[seqStep] ?? 0;
      const bFloat = Math.max(0, Math.min(beatsPerBar - 0.01, totalBeats - seqStep * beatsPerBar));
      setActiveBar(bIdx);
      setActiveBeatFloat(bFloat);
    },
    [audioSource, activeSong, beatOffsetSec, loopRange, playSeq]
  );

  const handleAudioSourceChange = (next: AudioSourceMode) => {
    tabSchedulerRef.current?.stop();
    ytRef.current?.pause();
    audioRef.current?.pause();
    setIsPlaying(false);
    setCountingIn(0);
    setAudioSource(next);
  };

  const handleTogglePlay = () => {
    if (!activeSong) return;
    if (audioSource === 'youtube') {
      if (isPlaying) {
        ytRef.current?.pause();
        setIsPlaying(false);
      } else {
        ytRef.current?.play();
        setIsPlaying(true);
      }
      return;
    }
    if (audioSource === 'file_full' || audioSource === 'file_vocal') {
      const a = audioRef.current;
      if (!a) return;
      if (a.paused) {
        a.play().catch(() => {});
        setIsPlaying(true);
      } else {
        a.pause();
        setIsPlaying(false);
      }
      return;
    }
    // Tab Synth playback via TabPlaybackScheduler
    const sched = tabSchedulerRef.current;
    if (!sched) return;
    if (isPlaying) {
      sched.stop();
      setIsPlaying(false);
      setCountingIn(0);
    } else {
      sched.configure({
        measures: tabMeasures,
        bpm: activeSong.bpm,
        beatsPerBar: activeSong.beatsPerBar || 4,
        instrument,
        playbackRate,
        loopRange,
        withMetronome,
        onPosition: (bIdx, beatInBar, countVal) => {
          setCountingIn(countVal);
          setActiveBar(bIdx);
          setActiveBeatFloat(beatInBar);
        },
        onEnd: () => {
          setIsPlaying(false);
          setCountingIn(0);
        },
      });
      const startBar = loopRange && (activeBar === null || activeBar + 1 < loopRange[0] || activeBar + 1 > loopRange[1])
        ? loopRange[0] - 1
        : activeBar ?? 0;
      sched.start(startBar, 0, countInEnabled);
      setIsPlaying(true);
    }
  };

  const handleSeekBeat = (barIdx: number, beatOffset: number) => {
    if (!activeSong) return;
    setActiveBar(barIdx);
    setActiveBeatFloat(beatOffset);
    const beatsPerBar = activeSong.beatsPerBar || 4;
    const secPerBeat = 60 / (activeSong.bpm || 90);
    const targetSec = (barIdx * beatsPerBar + beatOffset) * secPerBeat;

    if (audioSource === 'youtube') {
      const seqIdx = Math.max(0, playSeq.indexOf(barIdx));
      const ytSec = (seqIdx * beatsPerBar + beatOffset) * secPerBeat;
      ytRef.current?.seekTo(beatOffsetSec + ytSec);
    } else if (audioSource === 'file_full' || audioSource === 'file_vocal') {
      if (audioRef.current) audioRef.current.currentTime = targetSec;
    } else if (tabSchedulerRef.current && isPlaying) {
      tabSchedulerRef.current.start(barIdx, beatOffset, false);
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

    const totalBeats = audio.currentTime / secPerBeat;
    const bIdx = Math.min(
      activeSong.totalBars - 1,
      Math.floor(totalBeats / (activeSong.beatsPerBar || 4))
    );
    const bFloat = totalBeats - bIdx * (activeSong.beatsPerBar || 4);
    setActiveBar(bIdx);
    setActiveBeatFloat(bFloat);
    setIsPlaying(!audio.paused);
  };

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
        text: `Đã phân tích file "${file.name}": Tông ${analyzed.key}, ~${analyzed.bpm} BPM, ${analyzed.totalBars} ô.`,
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
      // ignore not-found lookup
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
      setStatusMsg({ type: 'ok', text: `Đã lưu bài "${activeSong.title}" vào tài khoản.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `songs/${activeSong.id}`);
    }
  };

  const handleToggleFavorite = async () => {
    if (!activeSong) return;
    const u = await ensureSignedIn();
    if (!u) return;
    try {
      if (activeFavDoc) {
        await deleteDoc(doc(db, 'favoriteSongs', activeFavDoc.id));
        setStatusMsg({ type: 'ok', text: `Đã bỏ "${activeSong.title}" khỏi Yêu thích.` });
      } else {
        const persistedSongId = await ensureSongPersisted(activeSong, u.uid);
        await addDoc(collection(db, 'favoriteSongs'), {
          songId: persistedSongId,
          songTitle: activeSong.title.slice(0, 200),
          ownerId: u.uid,
          createdAt: new Date().toISOString(),
        });
        setStatusMsg({ type: 'ok', text: `Đã thêm "${activeSong.title}" vào Yêu thích.` });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'favoriteSongs');
    }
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
        text: `Đã gửi báo cáo sai ở các ô: ${barNumbersStr}.`,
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
    setViewMode('grid');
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
        prev.map((row, r) => (r === barIdx ? row.map((c, i) => (i === beatIdx ? val : c)) : row))
      );
    } else {
      setDraftSimple((prev) =>
        prev.map((row, r) => (r === barIdx ? row.map((c, i) => (i === beatIdx ? val : c)) : row))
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
        <span className="gc-banner-sub">
          Âm thanh gốc · Tab đa nhạc cụ · Điệu đệm · Bài tập từng đoạn
        </span>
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
          Dán link YouTube để nghe đúng bản gốc, gõ tên bài + ca sĩ, hoặc tải file nhạc.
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

        <div className="section-label">BÀI ĐÃ CÓ · {allSongs.length} bài</div>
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
                ['fav', `★ (${favorites.length})`],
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
          {!loadingCatalog && filteredSongs.length === 0 && (
            <div style={{ padding: 14, color: 'var(--ink-muted)' }}>
              {sortBy === 'fav'
                ? 'Bạn chưa lưu bài hát yêu thích nào.'
                : 'Không tìm thấy bài hát phù hợp.'}
            </div>
          )}
          {!loadingCatalog &&
            filteredSongs.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`song-row${activeSong?.id === s.id ? ' active' : ''}`}
                onClick={() => selectSong(s.id)}
              >
                <span className="song-row-title">
                  {favSongIdSet.has(s.id) && (
                    <Star
                      size={13}
                      fill="#F59E0B"
                      color="#D97706"
                      style={{ marginRight: 6, verticalAlign: '-2px' }}
                    />
                  )}
                  {s.title}
                </span>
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
              <span className="badge">{INSTRUMENT_META[instrument].shortName}</span>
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
                {activeSong.id === 'uzOE3c12w0U'
                  ? 'Bản gốc YouTube + Tab fingerstyle Guitar sắt/nilon & chuyển soạn Ukulele 4 dây.'
                  : `phân tích lúc ${activeSong.analyzedAt || 'mới đây'} · chuyển giữa Bản gốc (YouTube) và Tiếng đàn Tab bất cứ lúc nào.`}
              </span>
            </div>
          </section>

          {/* Official YouTube Original Audio Sync Player */}
          {audioSource === 'youtube' && activeSong.youtubeId && (
            <YouTubeSyncPlayer
              ref={ytRef}
              youtubeId={activeSong.youtubeId}
              youtubeUrl={activeSong.youtubeUrl}
              title={activeSong.title}
              playbackRate={playbackRate}
              beatOffsetSec={beatOffsetSec}
              onBeatOffsetChange={setBeatOffsetSec}
              onTime={handleYouTubeTime}
              onPlayingChange={setIsPlaying}
              onEmbedError={() => {}}
              onSwitchToTabAudio={() => handleAudioSourceChange('tab')}
            />
          )}

          {/* Unified Sticky Playback, Instrument, Speed 30-130%, Loop & View Toolbar */}
          <AudioPlayerBar
            song={activeSong}
            audioRef={audioRef}
            localAudioUrl={localAudioUrl}
            audioSource={audioSource}
            onAudioSourceChange={handleAudioSourceChange}
            instrument={instrument}
            onInstrumentChange={setInstrument}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            showFretboard={showFretboard}
            onToggleFretboard={() => setShowFretboard((x) => !x)}
            isPlaying={isPlaying}
            onTogglePlay={handleTogglePlay}
            countingIn={countingIn}
            countInEnabled={countInEnabled}
            onToggleCountIn={() => setCountInEnabled((x) => !x)}
            withMetronome={withMetronome}
            onToggleMetronome={() => setWithMetronome((x) => !x)}
            autoScroll={autoScroll}
            onToggleAutoScroll={() => setAutoScroll((x) => !x)}
            chordMode={chordMode}
            onChordModeChange={setChordMode}
            playbackRate={playbackRate}
            onPlaybackRateChange={setPlaybackRate}
            reportMode={reportMode}
            reportedCount={reportedBars.size}
            onToggleReportMode={() => {
              setReportMode((m) => !m);
              if (reportMode) setReportedBars(new Set());
            }}
            onSubmitReport={handleSubmitReport}
            onOpenTuner={() => setShowTuner(true)}
            isFavorited={Boolean(activeFavDoc)}
            onToggleFavorite={handleToggleFavorite}
            onJumpToCheck={() =>
              checkCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            segmentLen={segmentLen}
            onSegmentLenChange={setSegmentLen}
            loopRange={loopRange}
            onLoopRangeChange={setLoopRange}
            onTimeUpdate={handleAudioTimeUpdate}
          />

          {/* Live Interactive Fretboard */}
          {showFretboard && (
            <section className="card card-white" style={{ padding: '14px 16px' }}>
              <LiveFretboard
                instrument={instrument}
                activeNotes={activeNotes}
                activeChord={
                  activeBar !== null ? tabMeasures[activeBar]?.chord || activeSong.key : activeSong.key
                }
              />
            </section>
          )}

          {/* Main Interactive View: Tab / Beat Grid / Chord Sheet */}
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
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <h3 className="section-label" style={{ margin: 0 }}>
                  {viewMode === 'tab'
                    ? `TAB ${INSTRUMENT_META[instrument].name.toUpperCase()} (${tabMeasures.length} Ô)`
                    : viewMode === 'chords'
                    ? 'BẢN HỢP ÂM & ĐỔI TÔNG (TRANSPOSE)'
                    : 'HỢP ÂM THEO PHÁCH'}
                </h3>
                {viewMode === 'tab' &&
                  (isAuthenticSoloTab(activeSong.id) ? (
                    <span className="badge badge-teal">
                      ★ Tab Fingerstyle nguyên bản ({tabMeasures.length} ô · đầy đủ Intro, Slap, Điệp khúc, Kết)
                    </span>
                  ) : (
                    <span className="badge">
                      Tab mẫu đệm gợi ý theo cấu trúc bài (Intro · Phiên khúc · Điệp khúc · Kết)
                    </span>
                  ))}
              </div>

              {viewMode === 'tab' && (
                <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  Chạm nốt để nghe &amp; tua · Kéo qua các ô để lặp đoạn &lt; &gt;
                </span>
              )}

              {viewMode === 'grid' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.86rem',
                    }}
                  >
                    <span>Bản</span>
                    <select
                      className="select"
                      style={{ padding: '5px 8px' }}
                      value={activeVersionId}
                      disabled={editMode}
                      onChange={async (e) => {
                        const val = e.target.value;
                        if (val === '__new__') await startNewVersionEdit();
                        else setActiveVersionId(val);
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
                      <button type="button" className="btn btn-sm" onClick={() => setEditMode(false)}>
                        Huỷ
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {viewMode === 'tab' && (
              <InteractiveTabPlayer
                measures={tabMeasures}
                instrument={instrument}
                beatsPerBar={activeSong.beatsPerBar || 4}
                activeBar={activeBar}
                activeBeatFloat={activeBeatFloat}
                loopRange={loopRange}
                autoScroll={autoScroll}
                onSeekNote={handleSeekBeat}
                onSelectLoopRange={(start, end) => setLoopRange([start, end])}
              />
            )}

            {viewMode === 'grid' && (
              <ChordBeatGrid
                grid={displayedGrid}
                beatsPerBar={activeSong.beatsPerBar}
                activeBar={activeBar}
                activeBeat={Math.floor(activeBeatFloat)}
                loopRange={loopRange}
                reportMode={reportMode}
                reportedBars={reportedBars}
                editMode={editMode}
                onToggleReportBar={handleToggleReportBar}
                onSelectLoopRange={(start, end) => setLoopRange([start, end])}
                onSeekBeat={handleSeekBeat}
                onEditCell={handleEditCell}
              />
            )}

            {viewMode === 'chords' && (
              <ChordSheetView
                baseKey={activeSong.key}
                grid={displayedGrid}
                activeBar={activeBar}
                transposeSemi={transposeSemi}
                onTransposeChange={setTransposeSemi}
                onChordClick={(chord) => setSelectedChordDiagram(chord)}
                onSeekBar={(barIdx) => handleSeekBeat(barIdx, 0)}
              />
            )}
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

      {showTuner && (
        <TunerModal instrument={instrument} onClose={() => setShowTuner(false)} />
      )}
    </div>
  );
}
