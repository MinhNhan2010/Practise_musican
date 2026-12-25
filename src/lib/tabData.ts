import { getChordVoicings } from './chordDiagrams';
import { transposeChord } from './musicTheory';
import { buildSunflower145Measures } from './sunflowerTab';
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

export function isAuthenticSoloTab(songId: string): boolean {
  return songId === 'uzOE3c12w0U';
}

export function tabNoteToMidi(instrument: TabInstrument, stringIdx: number, fret: number): number {
  const tuning = INSTRUMENT_TUNING_MIDI[instrument];
  const base = tuning[Math.max(0, Math.min(tuning.length - 1, stringIdx))];
  return base + fret;
}

/**
 * Expands any |: repeatStart .. repeatEnd :| section once so playback order
 * matches the real performance (e.g. Sunflower M1-M145 -> 153 played bars).
 */
export function buildPlaybackSequence(measures: TabMeasure[]): number[] {
  const seq: number[] = [];
  let repeatStartIdx: number | null = null;
  let alreadyRepeated = false;

  for (let i = 0; i < measures.length; i++) {
    const m = measures[i];
    if (m.repeatStart) {
      repeatStartIdx = i;
      alreadyRepeated = false;
    }
    seq.push(i);
    if (m.repeatEnd && repeatStartIdx !== null && !alreadyRepeated) {
      for (let r = repeatStartIdx; r <= i; r++) {
        seq.push(r);
      }
      alreadyRepeated = true;
      repeatStartIdx = null;
    }
  }
  return seq;
}

/** Converts a guitar MIDI pitch into the best playable Ukulele Tenor (string, fret) */
function midiToUkulelePosition(midi: number): { string: number; fret: number } {
  const ukeTuning = INSTRUMENT_TUNING_MIDI.ukulele;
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
  if (note.articulation === 'mute') {
    const maxS = INSTRUMENT_TUNING_MIDI[instrument].length - 1;
    return {
      ...note,
      string: Math.min(maxS, Math.max(0, note.string % (maxS + 1))),
      fret: 0,
    };
  }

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

  if (transposeSemi === 0) return { ...note };
  const shifted = Math.max(0, note.fret + transposeSemi);
  const shiftedSlide =
    note.slideToFret !== undefined ? Math.max(0, note.slideToFret + transposeSemi) : undefined;
  return { ...note, fret: shifted, slideToFret: shiftedSlide };
}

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
 * Generates section-aware, non-monotonous picking/strumming TabMeasures
 * (Intro, Phiên khúc, Điệp khúc, Bridge, Kết bài) with 4-bar phrase fills.
 */
function chordToTabMeasure(
  measureNum: number,
  totalBars: number,
  barChords: string[],
  beatsPerBar: number,
  styleId: string
): TabMeasure {
  const mainChord = barChords[0] || 'Am';
  const voicing = getChordVoicings(mainChord)[0];
  const getFret = (sIdx: number) => voicing.frets[5 - sIdx];
  const playable = [5, 4, 3, 2, 1, 0].filter((s) => getFret(s) >= 0);
  const bass = playable[0] ?? 4;
  const altBass = playable[1] ?? bass;
  const trebles = playable.filter((s) => s <= 2);
  const t1 = trebles[0] ?? 2;
  const t2 = trebles[1] ?? 1;
  const t3 = trebles[2] ?? 0;

  let sectionLabel: string | undefined;
  let section: 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro' = 'verse';
  if (measureNum <= 4) {
    section = 'intro';
    if (measureNum === 1) sectionLabel = 'Intro';
  } else if (measureNum > totalBars - 4) {
    section = 'outro';
    if (measureNum === totalBars - 3) sectionLabel = 'Kết bài';
  } else if (measureNum <= 20) {
    section = 'verse';
    if (measureNum === 5) sectionLabel = 'Phiên khúc 1';
  } else if (measureNum <= 36) {
    section = 'chorus';
    if (measureNum === 21) sectionLabel = 'Điệp khúc';
  } else if (measureNum <= Math.max(40, totalBars - 16)) {
    section = 'bridge';
    if (measureNum === 37) sectionLabel = 'Chuyển đoạn · Phiên khúc 2';
  } else {
    section = 'chorus';
    if (measureNum === Math.max(41, totalBars - 15)) sectionLabel = 'Điệp khúc cuối';
  }

  const notes: TabNote[] = [];
  const isTurnaround = measureNum % 4 === 0;
  const isEven = measureNum % 2 === 0;

  if (styleId === 'slow_rock_68' || beatsPerBar === 6) {
    if (section === 'intro' || section === 'outro') {
      notes.push(
        n(0, 2.0, bass, getFret(bass)),
        n(1.5, 1.5, t1, getFret(t1)),
        n(3.0, 1.5, t2, getFret(t2)),
        n(4.5, 1.5, t3, getFret(t3), 'tie')
      );
    } else if (isTurnaround) {
      notes.push(
        n(0, 1.5, bass, getFret(bass)),
        n(1, 1.0, t1, getFret(t1)),
        n(2, 1.0, t2, getFret(t2)),
        n(3, 1.0, t3, getFret(t3)),
        n(4, 1.0, t2, getFret(t2)),
        n(5, 1.0, altBass, getFret(altBass))
      );
    } else {
      notes.push(
        n(0, 1.5, bass, getFret(bass)),
        n(1, 1.0, isEven ? t2 : t1, getFret(isEven ? t2 : t1)),
        n(2, 1.0, t3, getFret(t3)),
        n(3, 1.0, t1, getFret(t1)),
        n(4, 1.0, t2, getFret(t2)),
        n(5, 1.0, t1, getFret(t1))
      );
    }
  } else if (styleId === 'valse_34' || beatsPerBar === 3) {
    notes.push(
      n(0, 1.0, isEven && !isTurnaround ? altBass : bass, getFret(isEven && !isTurnaround ? altBass : bass)),
      n(1, 0.9, t1, getFret(t1)),
      n(1, 0.9, t2, getFret(t2)),
      n(1, 0.9, t3, getFret(t3)),
      n(2, 0.9, t1, getFret(t1)),
      n(2, 0.9, t2, getFret(t2)),
      ...(section === 'chorus' ? [n(2.5, 0.5, t3, getFret(t3))] : [n(2, 0.9, t3, getFret(t3))])
    );
  } else if (section === 'intro') {
    if (measureNum === 4) {
      notes.push(
        n(0, 2.5, bass, getFret(bass), 'tie'),
        n(0.5, 2.0, t1, getFret(t1), 'tie'),
        n(1.0, 1.5, t2, getFret(t2), 'tie'),
        n(2.0, 2.0, t3, getFret(t3), 'tie')
      );
    } else {
      notes.push(
        n(0, 1.2, bass, getFret(bass)),
        n(1.0, 0.9, t1, getFret(t1)),
        n(1.5, 0.9, t2, getFret(t2)),
        n(2.0, 1.0, t3, getFret(t3), isEven ? 'tie' : 'normal'),
        n(3.0, 0.9, t2, getFret(t2))
      );
    }
  } else if (section === 'outro') {
    if (measureNum === totalBars) {
      playable.forEach((s, idx) => {
        notes.push(n(idx * 0.08, 3.8, s, getFret(s), 'tie'));
      });
    } else {
      notes.push(
        n(0, 1.5, bass, getFret(bass)),
        n(1.0, 1.0, t1, getFret(t1)),
        n(2.0, 1.2, t2, getFret(t2)),
        n(3.0, 1.2, t3, getFret(t3), 'tie')
      );
    }
  } else if (section === 'verse' || section === 'bridge' || styleId === 'ballad_tia') {
    if (styleId === 'bossa_nova') {
      notes.push(
        n(0, 1.5, bass, getFret(bass)),
        n(0.5, 0.8, t1, getFret(t1)),
        n(0.5, 0.8, t2, getFret(t2)),
        n(1.5, 0.8, t2, getFret(t2)),
        n(1.5, 0.8, t3, getFret(t3)),
        n(2.0, 1.5, isEven ? altBass : bass, getFret(isEven ? altBass : bass)),
        n(3.0, 0.9, t1, getFret(t1)),
        n(3.0, 0.9, t2, getFret(t2)),
        ...(isTurnaround ? [n(3.5, 0.5, t3, getFret(t3))] : [n(3.0, 0.9, t3, getFret(t3))])
      );
    } else if (isTurnaround) {
      notes.push(
        n(0, 1.2, bass, getFret(bass)),
        n(0.5, 0.8, t1, getFret(t1)),
        n(1.0, 0.8, t2, getFret(t2)),
        n(1.5, 0.8, t3, getFret(t3)),
        n(2.0, 0.8, t2, getFret(t2)),
        n(2.5, 0.8, t3, getFret(t3)),
        n(3.0, 0.8, t1, getFret(t1)),
        n(3.5, 0.5, altBass, getFret(altBass))
      );
    } else if (isEven) {
      notes.push(
        n(0, 1.5, bass, getFret(bass)),
        n(0.5, 0.8, t2, getFret(t2)),
        n(1.0, 0.8, t3, getFret(t3)),
        n(1.5, 0.8, t1, getFret(t1)),
        n(2.0, 1.0, t2, getFret(t2)),
        n(2.5, 0.8, t3, getFret(t3)),
        n(3.0, 0.8, t2, getFret(t2)),
        n(3.5, 0.8, t1, getFret(t1))
      );
    } else {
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
    }
  } else {
    // Chorus: fuller strumming with rhythmic contrast & 4-bar fill
    let activeChord = mainChord;
    for (let b = 0; b < beatsPerBar; b++) {
      if (barChords[b]) activeChord = barChords[b];
      const v = getChordVoicings(activeChord)[0];
      const f = (s: number) => v.frets[5 - s];
      const avail = [5, 4, 3, 2, 1, 0].filter((s) => f(s) >= 0);
      if (b === 0 || (b === 2 && !isEven) || (isTurnaround && b === 3)) {
        avail.slice(0, 5).forEach((s, idx) => {
          notes.push(n(b + idx * 0.025, 0.9, s, f(s)));
        });
      } else if (b === 1 && isEven) {
        notes.push(n(b, 0.4, avail[0] ?? 4, 0, 'mute'));
        avail.slice(-3).forEach((s, idx) => {
          notes.push(n(b + 0.5 + idx * 0.02, 0.45, s, f(s)));
        });
      } else {
        avail.slice(-3).forEach((s, idx) => {
          notes.push(n(b + idx * 0.02, 0.45, s, f(s)));
        });
        notes.push(n(b + 0.5, 0.45, avail[avail.length - 1] ?? 0, f(avail[avail.length - 1] ?? 0)));
      }
    }
  }

  return {
    number: measureNum,
    chord: barChords.filter(Boolean).join(' ') || mainChord,
    sectionLabel,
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
  const baseMeasures: TabMeasure[] =
    song.id === 'uzOE3c12w0U'
      ? buildSunflower145Measures()
      : Array.from({ length: Math.max(1, song.totalBars) }, (_, idx) => {
          const m = idx + 1;
          const barChords = grid[idx] || [song.key];
          return chordToTabMeasure(
            m,
            song.totalBars,
            barChords,
            song.beatsPerBar || 4,
            song.recommendedStyles[0]?.id || 'ballad_co_ban'
          );
        });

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
