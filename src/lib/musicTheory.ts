import type { ChordSummary } from './types';

export const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const NOTE_TO_INDEX: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'E#': 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

const OPEN_FRIENDLY_ROOTS = new Set(['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F']);

export interface ParsedChord {
  root: string;
  rootIndex: number;
  quality: string;
  bass?: string;
  bassIndex?: number;
  isMinor: boolean;
}

export function parseChord(raw: string): ParsedChord | null {
  const chord = raw.trim();
  if (!chord) return null;
  const m = chord.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  if (!m) return null;
  const root = m[1];
  const quality = m[2] || '';
  const bass = m[3];
  const rootIndex = NOTE_TO_INDEX[root];
  if (rootIndex === undefined) return null;
  const bassIndex = bass !== undefined ? NOTE_TO_INDEX[bass] : undefined;
  const isMinor = quality.startsWith('m') && !quality.startsWith('maj');
  return { root, rootIndex, quality, bass, bassIndex, isMinor };
}

export function transposeNote(note: string, semitones: number, preferFlat = false): string {
  const idx = NOTE_TO_INDEX[note];
  if (idx === undefined) return note;
  const shifted = (idx + semitones + 120) % 12;
  return preferFlat ? NOTE_NAMES_FLAT[shifted] : NOTE_NAMES_SHARP[shifted];
}

export function transposeChord(chord: string, semitones: number, preferFlat = false): string {
  if (!semitones) return chord;
  const parsed = parseChord(chord);
  if (!parsed) return chord;
  const newRoot = transposeNote(parsed.root, semitones, preferFlat);
  const newBass = parsed.bass ? `/${transposeNote(parsed.bass, semitones, preferFlat)}` : '';
  return `${newRoot}${parsed.quality}${newBass}`;
}

export function transposeProgression(prog: string, semitones: number, key?: string): string {
  const preferFlat = key ? FLAT_KEYS.has(transposeChord(key, semitones)) : false;
  return prog
    .split(',')
    .map((bar) =>
      bar
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((c) => transposeChord(c, semitones, preferFlat))
        .join(' ')
    )
    .join(', ');
}

export function simplifyChord(chord: string): string {
  const parsed = parseChord(chord);
  if (!parsed) return chord;
  if (parsed.isMinor) return `${parsed.root}m`;
  if (parsed.quality.includes('dim')) return `${parsed.root}dim`;
  return parsed.root;
}

export function getChordPitchClasses(chord: string): number[] {
  const parsed = parseChord(chord);
  if (!parsed) return [];
  const q = parsed.quality;
  let intervals: number[];
  if (q.startsWith('maj7')) intervals = [0, 4, 7, 11];
  else if (q.startsWith('m7')) intervals = [0, 3, 7, 10];
  else if (q.startsWith('dim')) intervals = [0, 3, 6];
  else if (q.startsWith('sus2')) intervals = [0, 2, 7];
  else if (q.startsWith('sus4')) intervals = [0, 5, 7];
  else if (q === '7') intervals = [0, 4, 7, 10];
  else if (parsed.isMinor) intervals = [0, 3, 7];
  else intervals = [0, 4, 7];

  const pcs = intervals.map((i) => (parsed.rootIndex + i) % 12);
  if (parsed.bassIndex !== undefined && !pcs.includes(parsed.bassIndex)) {
    pcs.unshift(parsed.bassIndex);
  }
  return pcs;
}

export function getDegreeAndDiatonic(
  chord: string,
  key: string
): { degree: string; diatonic: boolean } {
  const pKey = parseChord(key);
  const pChord = parseChord(chord);
  if (!pKey || !pChord) return { degree: '?', diatonic: true };

  const interval = (pChord.rootIndex - pKey.rootIndex + 12) % 12;
  const suffix = pChord.quality.includes('7') ? '7' : '';

  if (pKey.isMinor) {
    const minorMap: Record<number, { num: string; expectMinor: boolean }> = {
      0: { num: 'i', expectMinor: true },
      2: { num: 'ii°', expectMinor: true },
      3: { num: 'III', expectMinor: false },
      5: { num: 'iv', expectMinor: true },
      7: { num: 'v', expectMinor: true },
      8: { num: 'VI', expectMinor: false },
      10: { num: 'VII', expectMinor: false },
    };
    const info = minorMap[interval];
    if (!info) {
      return { degree: `${pChord.isMinor ? 'b' : ''}${interval}`, diatonic: false };
    }
    const isDomV = interval === 7 && !pChord.isMinor;
    const label = isDomV ? `V${suffix}` : `${info.num}${suffix}`;
    const diatonic = pChord.isMinor === info.expectMinor && !isDomV;
    return { degree: label, diatonic };
  } else {
    const majorMap: Record<number, { num: string; expectMinor: boolean }> = {
      0: { num: 'I', expectMinor: false },
      2: { num: 'ii', expectMinor: true },
      4: { num: 'iii', expectMinor: true },
      5: { num: 'IV', expectMinor: false },
      7: { num: 'V', expectMinor: false },
      9: { num: 'vi', expectMinor: true },
      11: { num: 'vii°', expectMinor: true },
    };
    const info = majorMap[interval];
    if (!info) {
      return { degree: `?`, diatonic: false };
    }
    return { degree: `${info.num}${suffix}`, diatonic: pChord.isMinor === info.expectMinor };
  }
}

export function recommendCapo(key: string, chords: string[]): string {
  const unique = chords.filter(Boolean).slice(0, 6);
  if (!unique.length) return 'Không cần capo';
  const scoreForCapo = (fret: number) => {
    let score = 0;
    const tKey = transposeChord(key, -fret, false);
    if (['C', 'G', 'Am', 'Em', 'D', 'A', 'E'].includes(tKey)) score += 3;
    for (const c of unique) {
      const s = simplifyChord(transposeChord(c, -fret, false));
      if (OPEN_FRIENDLY_ROOTS.has(s)) score += 2;
      if (s.includes('#') || s.includes('b')) score -= 2;
    }
    return score;
  };

  let bestFret = 0;
  let bestScore = scoreForCapo(0);
  for (let fret = 1; fret <= 7; fret++) {
    const s = scoreForCapo(fret);
    if (s > bestScore + 1) {
      bestScore = s;
      bestFret = fret;
    }
  }
  if (bestFret === 0) return 'Không cần capo';
  const shapeKey = transposeChord(key, -bestFret, false);
  return `Kẹp capo ngăn ${bestFret} → bấm thế ${shapeKey}`;
}

export function summarizeChordsFromGrid(grid: string[][], key: string): ChordSummary[] {
  const counts = new Map<string, number>();
  let total = 0;
  for (const bar of grid) {
    let active = bar[0] || '';
    for (const cell of bar) {
      if (cell) active = cell;
      if (active) {
        const simple = simplifyChord(active);
        counts.set(simple, (counts.get(simple) || 0) + 1);
        total++;
      }
    }
  }
  if (!total) return [];
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([chord, count]) => {
      const { degree, diatonic } = getDegreeAndDiatonic(chord, key);
      return {
        chord,
        degree,
        percent: Math.round((count / total) * 100),
        diatonic,
      };
    });
}

export function formatTimeSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function getChordMidiNotes(chord: string): number[] {
  const parsed = parseChord(chord);
  if (!parsed) return [45, 52, 57, 60, 64]; // fallback Am
  const baseMidi = 40 + ((parsed.rootIndex - 4 + 12) % 12); // E2..D#3 bass range
  const rootBass = parsed.bassIndex !== undefined ? 40 + ((parsed.bassIndex - 4 + 12) % 12) : baseMidi;
  const q = parsed.quality;
  let upper: number[];
  if (q.startsWith('maj7')) upper = [0, 4, 7, 11, 12];
  else if (q.startsWith('m7')) upper = [0, 3, 7, 10, 12];
  else if (q.startsWith('dim')) upper = [0, 3, 6, 12];
  else if (q.startsWith('sus2')) upper = [0, 2, 7, 12];
  else if (q.startsWith('sus4')) upper = [0, 5, 7, 12];
  else if (q === '7') upper = [0, 4, 7, 10, 12];
  else if (parsed.isMinor) upper = [0, 3, 7, 12, 15];
  else upper = [0, 4, 7, 12, 16];

  const notes = [rootBass, ...upper.map((iv) => Math.min(72, baseMidi + 12 + iv))];
  return Array.from(new Set(notes)).slice(0, 6);
}
