import { parseChord } from './musicTheory';

export interface ChordVoicing {
  /** 6 values for strings E A D G B e: -1 = muted (x), 0 = open (o), >0 = fret number */
  frets: [number, number, number, number, number, number];
  /** Finger numbers matching frets: 0 = open/muted, 1..4 = finger */
  fingers: [number, number, number, number, number, number];
  baseFret?: number;
  label?: string;
}

const VOICING_DB: Record<string, ChordVoicing[]> = {
  Am: [
    { frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], label: 'Thế mở' },
    { frets: [5, 7, 7, 5, 5, 5], fingers: [1, 3, 4, 1, 1, 1], baseFret: 5, label: 'Chặn ngăn 5' },
    { frets: [-1, 0, 7, 5, 5, 5], fingers: [0, 0, 4, 1, 1, 1], baseFret: 5, label: 'Thế cao' },
  ],
  Am7: [
    { frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], label: 'Thế mở' },
    { frets: [5, 7, 5, 5, 5, 5], fingers: [1, 3, 1, 1, 1, 1], baseFret: 5, label: 'Chặn ngăn 5' },
    { frets: [-1, 0, 5, 5, 5, 8], fingers: [0, 0, 1, 1, 1, 4], baseFret: 5, label: 'Màu sáng' },
  ],
  'Am/E': [
    { frets: [0, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], label: 'Bass dây 6' },
    { frets: [0, 3, 2, 2, 1, 0], fingers: [0, 3, 2, 2, 1, 0], label: 'Đảo bass' },
  ],
  C: [
    { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], label: 'Thế mở' },
    { frets: [-1, 3, 5, 5, 5, 3], fingers: [0, 1, 2, 3, 4, 1], baseFret: 3, label: 'Chặn ngăn 3' },
    { frets: [8, 10, 10, 9, 8, 8], fingers: [1, 3, 4, 2, 1, 1], baseFret: 8, label: 'Chặn ngăn 8' },
  ],
  Cmaj7: [
    { frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], label: 'Thế mở' },
    { frets: [-1, 3, 5, 4, 5, 3], fingers: [0, 1, 3, 2, 4, 1], baseFret: 3, label: 'Chặn ngăn 3' },
  ],
  'C/G': [
    { frets: [3, 3, 2, 0, 1, 0], fingers: [3, 4, 2, 0, 1, 0], label: 'Bass G' },
  ],
  G: [
    { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], label: 'Thế 3 ngón' },
    { frets: [3, 2, 0, 0, 3, 3], fingers: [2, 1, 0, 0, 3, 4], label: 'Thế 4 ngón' },
    { frets: [3, 5, 5, 4, 3, 3], fingers: [1, 3, 4, 2, 1, 1], baseFret: 3, label: 'Chặn ngăn 3' },
  ],
  'G/B': [
    { frets: [-1, 2, 0, 0, 3, 3], fingers: [0, 1, 0, 0, 3, 4], label: 'Bass B' },
    { frets: [-1, 2, 0, 0, 0, 3], fingers: [0, 1, 0, 0, 0, 3], label: 'Đơn giản' },
  ],
  G7: [
    { frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], label: 'Thế mở' },
    { frets: [3, 5, 3, 4, 3, 3], fingers: [1, 3, 1, 2, 1, 1], baseFret: 3, label: 'Chặn ngăn 3' },
  ],
  F: [
    { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], label: 'Chặn ngăn 1' },
    { frets: [-1, -1, 3, 2, 1, 1], fingers: [0, 0, 3, 2, 1, 1], label: 'F rút gọn' },
    { frets: [-1, 3, 3, 2, 1, 0], fingers: [0, 3, 4, 2, 1, 0], label: 'Fmaj7 nhẹ' },
  ],
  Fmaj7: [
    { frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], label: 'Thế mở' },
    { frets: [1, 3, 2, 2, 1, 1], fingers: [1, 4, 2, 3, 1, 1], label: 'Chặn ngăn 1' },
  ],
  E: [
    { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], label: 'Thế mở' },
    { frets: [-1, 7, 9, 9, 9, 7], fingers: [0, 1, 2, 3, 4, 1], baseFret: 7, label: 'Chặn ngăn 7' },
  ],
  E7: [
    { frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], label: 'Thế 2 ngón' },
    { frets: [0, 2, 2, 1, 3, 0], fingers: [0, 2, 3, 1, 4, 0], label: 'Thế đầy' },
  ],
  Em: [
    { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], label: 'Thế mở' },
    { frets: [-1, 7, 9, 9, 8, 7], fingers: [0, 1, 3, 4, 2, 1], baseFret: 7, label: 'Chặn ngăn 7' },
  ],
  Em7: [
    { frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], label: 'Thế 1 ngón' },
    { frets: [0, 2, 2, 0, 3, 0], fingers: [0, 1, 2, 0, 4, 0], label: 'Thế đầy' },
  ],
  D: [
    { frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], label: 'Thế mở' },
    { frets: [-1, 5, 7, 7, 7, 5], fingers: [0, 1, 2, 3, 4, 1], baseFret: 5, label: 'Chặn ngăn 5' },
  ],
  'D/F#': [
    { frets: [2, 0, 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3], label: 'Bass F#' },
  ],
  D7: [
    { frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], label: 'Thế mở' },
  ],
  Dm: [
    { frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], label: 'Thế mở' },
    { frets: [-1, 5, 7, 7, 6, 5], fingers: [0, 1, 3, 4, 2, 1], baseFret: 5, label: 'Chặn ngăn 5' },
  ],
  Dm7: [
    { frets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], label: 'Thế mở' },
    { frets: [-1, 5, 7, 5, 6, 5], fingers: [0, 1, 3, 1, 2, 1], baseFret: 5, label: 'Chặn ngăn 5' },
  ],
  A: [
    { frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], label: 'Thế mở' },
    { frets: [5, 7, 7, 6, 5, 5], fingers: [1, 3, 4, 2, 1, 1], baseFret: 5, label: 'Chặn ngăn 5' },
  ],
  A7: [
    { frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], label: 'Thế mở' },
  ],
  B7: [
    { frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], label: 'Thế mở' },
  ],
  Bm: [
    { frets: [-1, 2, 4, 4, 3, 2], fingers: [0, 1, 3, 4, 2, 1], baseFret: 2, label: 'Chặn ngăn 2' },
    { frets: [-1, -1, 4, 4, 3, 2], fingers: [0, 0, 3, 4, 2, 1], baseFret: 2, label: 'Rút gọn' },
  ],
};

function generateBarreVoicings(chord: string): ChordVoicing[] {
  const parsed = parseChord(chord);
  if (!parsed) return [{ frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], label: 'Cơ bản' }];
  // E-shape root offset (E=4)
  const eFret = ((parsed.rootIndex - 4 + 12) % 12) || 12;
  // A-shape root offset (A=9)
  const aFret = ((parsed.rootIndex - 9 + 12) % 12) || 12;

  const isMin = parsed.isMinor;
  const is7 = parsed.quality === '7' || parsed.quality.startsWith('m7');

  const eShape: ChordVoicing = {
    frets: isMin
      ? [eFret, eFret + 2, is7 ? eFret : eFret + 2, eFret, eFret, eFret]
      : [eFret, eFret + 2, is7 ? eFret : eFret + 2, eFret + 1, eFret, eFret],
    fingers: [1, 3, is7 ? 1 : 4, isMin ? 1 : 2, 1, 1],
    baseFret: eFret,
    label: `Chặn ngăn ${eFret}`,
  };

  const aShape: ChordVoicing = {
    frets: isMin
      ? [-1, aFret, aFret + 2, is7 ? aFret : aFret + 2, aFret + 1, aFret]
      : [-1, aFret, aFret + 2, is7 ? aFret : aFret + 2, aFret + 2, aFret],
    fingers: [0, 1, 3, is7 ? 1 : 4, isMin ? 2 : 4, 1],
    baseFret: aFret,
    label: `Dáng A ngăn ${aFret}`,
  };

  return eFret <= aFret ? [eShape, aShape] : [aShape, eShape];
}

export function getChordVoicings(chord: string): ChordVoicing[] {
  const key = chord.trim();
  if (VOICING_DB[key]) return VOICING_DB[key];
  const generated = generateBarreVoicings(key);
  return generated;
}
