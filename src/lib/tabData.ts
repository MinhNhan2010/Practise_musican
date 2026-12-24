import { getChordVoicings } from './chordDiagrams';
import { transposeChord } from './musicTheory';
import type { Song, TabInstrument, TabMeasure, TabNote } from './types';

/** Standard open-string MIDI pitches, ordered from highest string (index 0) to lowest */
export const INSTRUMENT_TUNING_MIDI: Record<TabInstrument, number[]> = {
  // e4 B3 G3 D3 A2 E2
  steel: [64, 59, 55, 50, 45, 40],
  nylon: [64, 59, 55, 50, 45, 40],
  // Ukulele Tenor high-G: A4 E4 C4 G4
  ukulele: [69, 64, 60, 67],
};

export const INSTRUMENT_STRING_LABELS: Record<TabInstrument, string[]> = {
  steel: ['e', 'B', 'G', 'D', 'A', 'E'],
  nylon: ['e', 'B', 'G', 'D', 'A', 'E'],
  ukulele: ['A', 'E', 'C', 'G'],
};

export const INSTRUMENT_META: Record<
  TabInstrument,
  { name: string; shortName: string; strings: number; tuningLabel: string }
> = {
  steel: {
    name: 'Guitar (steel) · Dây sắt',
    shortName: 'Guitar sắt',
    strings: 6,
    tuningLabel: 'E A D G B e',
  },
  nylon: {
    name: 'Guitar (nylon) · Cổ điển',
    shortName: 'Guitar nilon',
    strings: 6,
    tuningLabel: 'E A D G B e',
  },
  ukulele: {
    name: 'Ukulele (tenor) · 4 dây',
    shortName: 'Ukulele 4 dây',
    strings: 4,
    tuningLabel: 'G C E A',
  },
};

export function tabNoteToMidi(instrument: TabInstrument, stringIdx: number, fret: number): number {
  const tuning = INSTRUMENT_TUNING_MIDI[instrument];
  const base = tuning[Math.max(0, Math.min(tuning.length - 1, stringIdx))];
  return base + fret;
}

/** Converts a guitar MIDI pitch into the best playable Ukulele Tenor (string, fret) */
function midiToUkulelePosition(midi: number): { string: number; fret: number } {
  const ukeTuning = INSTRUMENT_TUNING_MIDI.ukulele; // [69(A4), 64(E4), 60(C4), 67(G4)]
  // Fold very low guitar bass notes up into ukulele register
  let pitch = midi;
  while (pitch < 60) pitch += 12;
  while (pitch > 81) pitch -= 12;

  let bestString = 0;
  let bestFret = 12;
  for (let s = 0; s < ukeTuning.length; s++) {
    const f = pitch - ukeTuning[s];
    if (f >= 0 && f <= 12 && f < bestFret) {
      bestFret = f;
      bestString = s;
    }
  }
  return { string: bestString, fret: bestFret };
}

/** Adapts a single 6-string guitar note (with optional transposition) to target instrument */
function adaptNote(
  note: TabNote,
  instrument: TabInstrument,
  transposeSemi: number
): TabNote {
  if (instrument === 'ukulele') {
    const guitarMidi = tabNoteToMidi('steel', note.string, note.fret) + transposeSemi;
    const pos = midiToUkulelePosition(guitarMidi);
    const slideToFret =
      note.slideToFret !== undefined
        ? midiToUkulelePosition(
            tabNoteToMidi('steel', note.string, note.slideToFret) + transposeSemi
          ).fret
        : undefined;
    return {
      ...note,
      string: pos.string,
      fret: pos.fret,
      slideToFret,
    };
  }

  // Guitar steel/nylon: keep exact authentic fret when transpose == 0
  if (transposeSemi === 0) return { ...note };
  const shifted = Math.max(0, note.fret + transposeSemi);
  const shiftedSlide =
    note.slideToFret !== undefined ? Math.max(0, note.slideToFret + transposeSemi) : undefined;
  return { ...note, fret: shifted, slideToFret: shiftedSlide };
}

/** Helper shorthand: s=0 is high e, s=1 B, s=2 G, s=3 D, s=4 A, s=5 low E */
function n(
  beatOffset: number,
  durationBeats: number,
  string: number,
  fret: number,
  articulation: TabNote['articulation'] = 'normal',
  slideToFret?: number
): TabNote {
  return slideToFret !== undefined
    ? { beatOffset, durationBeats, string, fret, articulation, slideToFret }
    : { beatOffset, durationBeats, string, fret, articulation };
}

/**
 * Authentic Sunflower fingerstyle intro + main theme extracted from tabs.vn/sunflower-tab-sBKAAOt1.
 * Measures 1-16 preserve the exact string/fret positions, ties, hammer-ons, pull-offs, slides & 12th-fret harmonics.
 */
function buildSunflowerGuitarCore(): TabMeasure[] {
  return [
    // Intro M1-M4 (Am add9 ambient arpeggio)
    {
      number: 1,
      chord: 'Am',
      notes: [
        n(0, 1.5, 4, 0, 'tie'),   // A:0 pedal
        n(0, 0.5, 3, 7),          // D:7
        n(0.5, 0.5, 2, 5),        // G:5
        n(1.0, 0.5, 1, 0),        // B:0
        n(1.5, 0.5, 2, 5),        // G:5
        n(2.0, 0.5, 3, 7),        // D:7
        n(2.5, 1.5, 0, 0, 'tie'), // e:0~
        n(3.0, 1.0, 4, 0),        // A:0
      ],
    },
    {
      number: 2,
      chord: 'Am',
      notes: [
        n(0, 1.0, 0, 0, 'tie'),
        n(0.5, 0.5, 3, 7),
        n(1.0, 0.5, 2, 5),
        n(1.5, 1.0, 1, 0, 'tie'),
        n(2.0, 1.0, 2, 5, 'tie'),
        n(3.0, 1.0, 4, 0),
      ],
    },
    {
      number: 3,
      chord: 'F',
      notes: [
        n(0, 0.5, 3, 7),
        n(0.5, 0.5, 2, 5),
        n(1.0, 0.5, 1, 0),
        n(1.5, 0.5, 2, 5, 'tie'),
        n(2.0, 2.0, 0, 0, 'tie'),
        n(2.0, 2.0, 1, 0, 'tie'),
        n(2.5, 1.5, 2, 5, 'tie'),
        n(3.0, 1.0, 3, 7, 'tie'),
        n(3.0, 1.0, 4, 0, 'tie'),
      ],
    },
    {
      number: 4,
      chord: 'G',
      notes: [
        n(0, 3.0, 0, 0, 'tie'),
        n(0, 3.0, 1, 0, 'tie'),
        n(0, 3.0, 2, 5, 'tie'),
        n(0, 3.0, 3, 7, 'tie'),
        n(0, 3.0, 4, 0, 'tie'),
      ],
    },

    // Main Theme / Verse |: M5-M12 :|
    {
      number: 5,
      chord: 'Am',
      repeatStart: true,
      notes: [
        n(0, 0.5, 0, 0),
        n(0.5, 0.5, 3, 2),
        n(1.0, 1.0, 1, 1, 'tie'),
        n(1.0, 1.0, 2, 0, 'tie'),
        n(1.5, 0.5, 0, 5, 'pull'),
        n(2.0, 0.5, 0, 3, 'pull'),
        n(2.5, 0.5, 0, 0),
        n(3.0, 0.5, 1, 3),
        n(3.5, 0.5, 4, 0),
      ],
    },
    {
      number: 6,
      chord: 'F',
      notes: [
        n(0, 0.5, 1, 1),
        n(0.5, 0.5, 3, 3),
        n(1.0, 0.5, 2, 0, 'hammer'),
        n(1.5, 0.5, 2, 2),
        n(2.0, 0.75, 1, 1, 'tie'),
        n(2.75, 0.75, 1, 3, 'tie'),
        n(3.5, 0.5, 5, 1),
      ],
    },
    {
      number: 7,
      chord: 'G',
      notes: [
        n(0, 0.5, 3, 0),
        n(0.5, 1.0, 2, 0, 'tie'),
        n(1.25, 0.75, 1, 5, 'slide', 8),
        n(2.0, 1.5, 0, 0, 'tie'),
        n(3.25, 0.75, 5, 3),
      ],
    },
    {
      number: 8,
      chord: 'Am',
      notes: [
        n(0, 1.0, 2, 12, 'harmonic'),
        n(1.0, 1.5, 0, 12, 'harmonic'),
        n(1.0, 1.5, 1, 12, 'harmonic'),
        n(2.5, 0.75, 5, 8, 'tie'),
        n(3.25, 0.75, 5, 7, 'tie'),
      ],
    },
    {
      number: 9,
      chord: 'F',
      notes: [
        n(0, 0.5, 0, 0),
        n(0.5, 0.5, 3, 2),
        n(1.0, 1.0, 1, 1, 'tie'),
        n(1.0, 1.0, 2, 0, 'tie'),
        n(1.5, 0.5, 0, 5, 'pull'),
        n(2.0, 0.5, 0, 3, 'pull'),
        n(2.5, 0.5, 0, 0),
        n(3.0, 0.5, 1, 3),
        n(3.5, 0.5, 4, 0),
      ],
    },
    {
      number: 10,
      chord: 'G',
      notes: [
        n(0, 0.5, 1, 1),
        n(0.5, 0.5, 3, 3),
        n(1.0, 0.5, 2, 0, 'hammer'),
        n(1.5, 0.5, 2, 2),
        n(2.0, 0.75, 1, 1, 'tie'),
        n(2.75, 0.75, 1, 3, 'tie'),
        n(3.5, 0.5, 5, 1),
      ],
    },
    {
      number: 11,
      chord: 'C G',
      notes: [
        n(0, 0.75, 3, 0),
        n(0.75, 0.75, 2, 0, 'tie'),
        n(1.5, 0.75, 1, 0, 'tie'),
        n(2.25, 1.75, 5, 3, 'tie'),
        n(2.25, 1.75, 3, 2, 'tie'),
        n(2.25, 1.75, 2, 2, 'tie'),
      ],
    },
    {
      number: 12,
      chord: 'Am',
      repeatEnd: true,
      notes: [
        n(0, 0.5, 3, 2),
        n(0.5, 0.5, 2, 2),
        n(1.0, 1.0, 1, 0, 'tie'),
        n(2.0, 1.0, 1, 8, 'tie'),
        n(3.0, 1.0, 4, 0),
      ],
    },

    // Continuation M13-M16
    {
      number: 13,
      chord: 'F',
      notes: [
        n(0, 0.5, 3, 2),
        n(0.5, 0.5, 2, 2),
        n(1.0, 0.5, 1, 0, 'hammer'),
        n(1.5, 0.5, 1, 1, 'pull'),
        n(2.0, 0.5, 1, 0),
        n(2.5, 0.5, 2, 2, 'pull'),
        n(3.0, 0.5, 2, 0),
        n(3.5, 0.5, 4, 0),
      ],
    },
    {
      number: 14,
      chord: 'G',
      notes: [
        n(0, 0.5, 0, 0),
        n(0.5, 0.5, 3, 3),
        n(1.0, 0.5, 1, 0, 'hammer'),
        n(1.0, 0.5, 2, 0, 'hammer'),
        n(1.5, 0.5, 1, 1, 'tie'),
        n(1.5, 0.5, 2, 2, 'tie'),
        n(2.25, 0.75, 1, 3, 'tie'),
        n(2.25, 0.75, 2, 4, 'tie'),
        n(3.25, 0.75, 5, 1),
      ],
    },
    {
      number: 15,
      chord: 'E',
      notes: [
        n(0, 0.5, 3, 0),
        n(0.5, 0.75, 1, 3, 'tie'),
        n(0.5, 0.75, 2, 4, 'tie'),
        n(1.5, 0.75, 1, 5, 'slide', 8),
        n(2.25, 1.0, 0, 0, 'tie'),
        n(3.25, 0.75, 5, 3),
      ],
    },
    {
      number: 16,
      chord: 'Am/E',
      notes: [
        n(0, 1.0, 2, 12, 'harmonic'),
        n(1.0, 1.0, 0, 12, 'harmonic'),
        n(1.0, 1.0, 1, 12, 'harmonic'),
        n(2.0, 0.5, 2, 0),
        n(2.5, 0.5, 1, 0),
        n(3.0, 1.0, 5, 8),
      ],
    },
  ];
}

/** Generates a realistic picking/strumming TabMeasure from a chord voicing */
function chordToTabMeasure(
  measureNum: number,
  barChords: string[],
  beatsPerBar: number,
  styleId: string
): TabMeasure {
  const mainChord = barChords[0] || 'Am';
  const voicing = getChordVoicings(mainChord)[0];
  // voicing.frets is ordered [E(5), A(4), D(3), G(2), B(1), e(0)]
  const getFret = (sIdx: number) => voicing.frets[5 - sIdx];
  const playable = [5, 4, 3, 2, 1, 0].filter((s) => getFret(s) >= 0);
  const bass = playable[0] ?? 4;
  const trebles = playable.filter((s) => s <= 2);
  const t1 = trebles[0] ?? 2;
  const t2 = trebles[1] ?? 1;
  const t3 = trebles[2] ?? 0;

  const notes: TabNote[] = [];

  if (styleId === 'slow_rock_68' || beatsPerBar === 6) {
    notes.push(
      n(0, 1.5, bass, getFret(bass)),
      n(1, 1.0, t1, getFret(t1)),
      n(2, 1.0, t2, getFret(t2)),
      n(3, 1.0, t3, getFret(t3)),
      n(4, 1.0, t2, getFret(t2)),
      n(5, 1.0, t1, getFret(t1))
    );
  } else if (styleId === 'valse_34' || beatsPerBar === 3) {
    notes.push(
      n(0, 1.0, bass, getFret(bass)),
      n(1, 0.9, t1, getFret(t1)),
      n(1, 0.9, t2, getFret(t2)),
      n(1, 0.9, t3, getFret(t3)),
      n(2, 0.9, t1, getFret(t1)),
      n(2, 0.9, t2, getFret(t2)),
      n(2, 0.9, t3, getFret(t3))
    );
  } else if (styleId === 'bossa_nova') {
    notes.push(
      n(0, 1.5, bass, getFret(bass)),
      n(0.5, 0.8, t1, getFret(t1)),
      n(0.5, 0.8, t2, getFret(t2)),
      n(1.5, 0.8, t2, getFret(t2)),
      n(1.5, 0.8, t3, getFret(t3)),
      n(2.0, 1.5, bass, getFret(bass)),
      n(3.0, 0.9, t1, getFret(t1)),
      n(3.0, 0.9, t2, getFret(t2)),
      n(3.0, 0.9, t3, getFret(t3))
    );
  } else if (styleId === 'ballad_tia') {
    // Classic 4/4 arpeggio: Bass - 3 - 2 - 3 - 1 - 3 - 2 - 3
    notes.push(
      n(0, 1.5, bass, getFret(bass)),
      n(0.5, 0.8, t1, getFret(t1)),
      n(1.0, 0.8, t2, getFret(t2)),
      n(1.5, 0.8, t1, getFret(t1)),
      n(2.0, 1.0, t3, getFret(t3)),
      n(2.5, 0.8, t1, getFret(t1)),
      n(3.0, 0.8, t2, getFret(t2)),
      n(3.5, 0.8, t1, getFret(t1))
    );
  } else {
    // Dynamic strummed/palm-muted arpeggio pattern matching bar chords
    let activeChord = mainChord;
    for (let b = 0; b < beatsPerBar; b++) {
      if (barChords[b]) activeChord = barChords[b];
      const v = getChordVoicings(activeChord)[0];
      const f = (s: number) => v.frets[5 - s];
      const avail = [5, 4, 3, 2, 1, 0].filter((s) => f(s) >= 0);
      const bStr = avail[0] ?? 4;
      if (b === 0 || b === 2) {
        avail.slice(0, 5).forEach((s, idx) => {
          notes.push(n(b + idx * 0.03, 0.95, s, f(s)));
        });
      } else {
        notes.push(n(b, 0.55, bStr, f(bStr)));
        avail.slice(-3).forEach((s, idx) => {
          notes.push(n(b + 0.5 + idx * 0.02, 0.5, s, f(s)));
        });
      }
    }
  }

  return {
    number: measureNum,
    chord: barChords.filter(Boolean).join(' ') || mainChord,
    notes,
  };
}

/**
 * Returns full song tablature measures adapted for the selected instrument
 * (`steel`, `nylon`, or 4-string `ukulele`) and transposition offset.
 */
export function getSongTabMeasures(
  song: Song,
  grid: string[][],
  instrument: TabInstrument,
  transposeSemi = 0
): TabMeasure[] {
  const total = Math.max(1, song.totalBars);
  const styleId = song.recommendedStyles[0]?.id || 'ballad_co_ban';

  let baseMeasures: TabMeasure[];
  if (song.id === 'uzOE3c12w0U') {
    const core = buildSunflowerGuitarCore();
    baseMeasures = [];
    for (let m = 1; m <= total; m++) {
      const barChord = (grid[m - 1] || []).filter(Boolean).join(' ');
      if (m <= 16) {
        const src = core[m - 1];
        baseMeasures.push({
          ...src,
          number: m,
          chord: barChord || src.chord,
        });
      } else if (m >= total - 3) {
        // Outro cadence returning gently to intro motif
        const src = core[(m - (total - 3)) % 4];
        baseMeasures.push({
          ...src,
          number: m,
          repeatStart: false,
          repeatEnd: m === total,
          chord: barChord || src.chord,
        });
      } else {
        // Cycle authentic Paddy Sun verse/theme measures 5-16 across middle sections
        const src = core[4 + ((m - 17) % 12)];
        baseMeasures.push({
          ...src,
          number: m,
          repeatStart: (m - 17) % 12 === 0,
          repeatEnd: (m - 17) % 12 === 11,
          chord: barChord || src.chord,
        });
      }
    }
  } else {
    baseMeasures = [];
    for (let m = 1; m <= total; m++) {
      const barChords = grid[m - 1] || [song.key];
      baseMeasures.push(chordToTabMeasure(m, barChords, song.beatsPerBar || 4, styleId));
    }
  }

  return baseMeasures.map((measure) => ({
    ...measure,
    chord: measure.chord
      .split(/\s+/)
      .filter(Boolean)
      .map((c) => transposeChord(c, transposeSemi))
      .join(' '),
    notes: measure.notes.map((note) => adaptNote(note, instrument, transposeSemi)),
  }));
}
