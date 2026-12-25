export interface RecommendedStyle {
  id: string;
  name: string;
  score: number;
  description: string;
}

export interface ChordSummary {
  chord: string;
  degree: string;
  percent: number;
  diatonic: boolean;
}

export interface SongExercise {
  step: number;
  title: string;
  styleId: string;
  styleName: string;
  bpm: number;
  bars: number;
  progression: string;
  displayProgression: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  sourceType: 'youtube' | 'upload' | 'catalog';
  youtubeId: string;
  youtubeUrl: string;
  key: string;
  bpm: number;
  beatsPerBar: number;
  totalBars: number;
  durationSec: number;
  capoText: string;
  mainLoopStart: number;
  mainLoopEnd: number;
  recommendedStyles: RecommendedStyle[];
  chordsSummary: ChordSummary[];
  beatsSimple: string[][];
  beatsFull: string[][];
  exercises: SongExercise[];
  analyzedAt: string;
  isPublic?: boolean;
  ownerId?: string;
  createdAt?: string;
  /** Optional in-memory WAV blob URLs for user-uploaded files */
  localFullAudioUrl?: string;
  localVocalAudioUrl?: string;
}

export interface ChordVersion {
  id: string;
  songId: string;
  songTitle: string;
  versionName: string;
  beatsSimpleJson: string;
  beatsFullJson: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PracticeSession {
  id: string;
  mode: 'drill' | 'song_check';
  songId?: string;
  songTitle: string;
  styleId: string;
  styleName: string;
  bpm: number;
  bars: number;
  chordProgression: string;
  rhythmScore: number;
  chordScore: number;
  overallScore: number;
  avgOffsetMs: number;
  feedback: string;
  ownerId: string;
  createdAt: string;
}

export interface BarReport {
  id: string;
  songId: string;
  songTitle: string;
  barNumbers: string;
  note: string;
  ownerId: string;
  createdAt: string;
}

export interface FavoriteSong {
  id: string;
  songId: string;
  songTitle: string;
  ownerId: string;
  createdAt: string;
}

export type TabInstrument = 'steel' | 'nylon' | 'ukulele';

export type TabArticulation =
  | 'normal'
  | 'tie'
  | 'hammer'
  | 'pull'
  | 'slide'
  | 'harmonic'
  | 'mute'
  | 'ghost';

export interface TabNote {
  /** Beat offset within the measure (0 .. beatsPerBar) */
  beatOffset: number;
  /** Note sustain duration in beats */
  durationBeats: number;
  /** String index: 0 = highest string (e for guitar, A for ukulele) */
  string: number;
  fret: number;
  articulation?: TabArticulation;
  slideToFret?: number;
}

export interface TabMeasure {
  number: number;
  chord: string;
  sectionLabel?: string;
  repeatStart?: boolean;
  repeatEnd?: boolean;
  notes: TabNote[];
}

export interface BarGrade {
  bar: number;
  expectedChord: string;
  detectedChord: string;
  rhythmScore: number;
  chordMatch: boolean;
  avgOffsetMs: number;
}

export interface GradeResult {
  rhythmScore: number;
  chordScore: number;
  overallScore: number;
  avgOffsetMs: number;
  feedback: string;
  bars: BarGrade[];
  simulated: boolean;
}
