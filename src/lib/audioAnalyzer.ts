import { buildVocalStemFromBuffer } from './audioSynth';
import { NOTE_NAMES_SHARP, recommendCapo, summarizeChordsFromGrid } from './musicTheory';
import type { RecommendedStyle, Song } from './types';

// Krumhansl-Schmuckler major & minor key profiles
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function cosineSim(a: number[], b: number[]): number {
  let dot = 0;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    ma += a[i] * a[i];
    mb += b[i] * b[i];
  }
  return ma && mb ? dot / (Math.sqrt(ma) * Math.sqrt(mb)) : 0;
}

function estimateKey(chroma: number[]): string {
  let bestKey = 'Am';
  let bestScore = -Infinity;
  for (let root = 0; root < 12; root++) {
    const rotated = Array.from({ length: 12 }, (_, i) => chroma[(root + i) % 12]);
    const maj = cosineSim(rotated, MAJOR_PROFILE);
    if (maj > bestScore) {
      bestScore = maj;
      bestKey = NOTE_NAMES_SHARP[root];
    }
    const min = cosineSim(rotated, MINOR_PROFILE);
    if (min > bestScore) {
      bestScore = min;
      bestKey = `${NOTE_NAMES_SHARP[root]}m`;
    }
  }
  return bestKey;
}

/** Goertzel energy across MIDI notes 40..76 mapped into 12 pitch classes */
function computeChroma(signal: Float32Array, sampleRate: number, start: number, len: number): number[] {
  const chroma = new Array<number>(12).fill(0);
  const end = Math.min(signal.length, start + len);
  const n = end - start;
  if (n < 256) return chroma;

  for (let midi = 40; midi <= 76; midi++) {
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const omega = (2 * Math.PI * freq) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    let q0 = 0;
    let q1 = 0;
    let q2 = 0;
    for (let i = start; i < end; i++) {
      const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * (i - start)) / n);
      q0 = coeff * q1 - q2 + signal[i] * w;
      q2 = q1;
      q1 = q0;
    }
    const power = Math.max(0, q1 * q1 + q2 * q2 - q1 * q2 * coeff);
    chroma[midi % 12] += Math.sqrt(power);
  }
  return chroma;
}

function classifyChord(chroma: number[], includeExtended: boolean): string {
  let best = 'Am';
  let bestScore = -1;
  const qualities: Array<{ suffix: string; intervals: number[] }> = [
    { suffix: '', intervals: [0, 4, 7] },
    { suffix: 'm', intervals: [0, 3, 7] },
  ];
  if (includeExtended) {
    qualities.push(
      { suffix: '7', intervals: [0, 4, 7, 10] },
      { suffix: 'm7', intervals: [0, 3, 7, 10] },
      { suffix: 'maj7', intervals: [0, 4, 7, 11] }
    );
  }
  for (let root = 0; root < 12; root++) {
    for (const q of qualities) {
      const tmpl = new Array<number>(12).fill(0);
      q.intervals.forEach((iv) => {
        tmpl[(root + iv) % 12] = 1;
      });
      const score = cosineSim(chroma, tmpl) - (q.suffix.includes('7') ? 0.04 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = `${NOTE_NAMES_SHARP[root]}${q.suffix}`;
      }
    }
  }
  return best;
}

function estimateBpm(mono: Float32Array, sr: number): number {
  const hop = Math.floor(sr * 0.02); // 50 fps envelope
  const maxFrames = Math.min(2000, Math.floor(mono.length / hop));
  const env = new Float32Array(maxFrames);
  let prevEnergy = 0;
  for (let f = 0; f < maxFrames; f++) {
    let e = 0;
    const base = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = mono[base + i] || 0;
      e += v * v;
    }
    const flux = Math.max(0, e - prevEnergy);
    env[f] = flux;
    prevEnergy = e;
  }

  // Autocorrelation between 60 BPM (lag 50) and 180 BPM (lag 17)
  let bestLag = 30;
  let bestCorr = -1;
  for (let lag = 17; lag <= 50; lag++) {
    let sum = 0;
    for (let i = 0; i < maxFrames - lag; i++) sum += env[i] * env[i + lag];
    if (sum > bestCorr) {
      bestCorr = sum;
      bestLag = lag;
    }
  }
  const bpm = Math.round(((50 * 60) / bestLag) * 2) / 2;
  return Math.max(60, Math.min(180, bpm || 92));
}

function recommendStylesFromBpm(bpm: number): RecommendedStyle[] {
  if (bpm >= 112) {
    return [
      { id: 'palm_mute', name: 'Palm mute', score: 46, description: '4/4 nhanh, chặn nhẹ cạnh bàn tay tạo nhịp rõ nét.' },
      { id: 'ballad_bt1', name: 'Ballad', score: 31, description: 'Quạt móc đều tay cho đoạn chuyển nhẹ nhàng.' },
      { id: 'bossa_nova', name: 'Bossa nova', score: 20, description: 'Biến tấu nghịch phách thư giãn.' },
    ];
  }
  if (bpm <= 76) {
    return [
      { id: 'ballad_tia', name: 'Ballad tỉa', score: 49, description: 'Tỉa arpeggio êm tai, hợp tempo chậm rãi.' },
      { id: 'ballad_co_ban', name: 'Ballad', score: 35, description: 'Quạt nhẹ 4/4 cho người mới bắt đầu.' },
      { id: 'slow_rock_68', name: 'Slow rock 6/8 (rải)', score: 16, description: 'Thử nghiệm rải 6 phách sâu lắng.' },
    ];
  }
  return [
    { id: 'ballad_co_ban', name: 'Ballad', score: 44, description: '4/4 tốc độ vừa, kiểu đệm thông dụng nhất.' },
    { id: 'bossa_nova', name: 'Bossa nova', score: 32, description: 'Bass xen chập tạo cảm giác acoustic tươi mới.' },
    { id: 'palm_mute', name: 'Palm mute', score: 24, description: 'Dứt khoát hơn cho đoạn điệp khúc.' },
  ];
}

export async function analyzeAudioFile(file: File): Promise<Song> {
  const ctx = new AudioContext();
  try {
    const rawBuf = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(rawBuf);
    const sr = audioBuffer.sampleRate;
    const len = audioBuffer.length;
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;

    const mono = new Float32Array(len);
    for (let i = 0; i < len; i++) mono[i] = 0.5 * (ch0[i] + ch1[i]);

    const bpm = estimateBpm(mono, sr);
    const beatsPerBar = 4;
    const secPerBar = (60 / bpm) * beatsPerBar;
    const durationSec = Math.min(240, audioBuffer.duration);
    const totalBars = Math.max(8, Math.min(120, Math.round(durationSec / secPerBar)));

    const globalChroma = new Array<number>(12).fill(0);
    const beatsSimple: string[][] = [];
    const beatsFull: string[][] = [];

    const winLen = Math.min(Math.floor(sr * 0.45), Math.floor(sr * secPerBar));
    for (let b = 0; b < totalBars; b++) {
      const start = Math.floor(b * secPerBar * sr);
      const barChroma = computeChroma(mono, sr, start, winLen);
      for (let i = 0; i < 12; i++) globalChroma[i] += barChroma[i];
      const simple = classifyChord(barChroma, false);
      const full = classifyChord(barChroma, true);
      beatsSimple.push([simple, '', '', '']);
      beatsFull.push([full, '', '', '']);
    }

    const key = estimateKey(globalChroma);
    const chordsSummary = summarizeChordsFromGrid(beatsSimple, key);
    const capoText = recommendCapo(
      key,
      chordsSummary.map((c) => c.chord)
    );
    const recommendedStyles = recommendStylesFromBpm(bpm);

    const loopStart = Math.min(totalBars, 1);
    const loopEnd = Math.min(totalBars, 8);
    const loopChords = beatsSimple.slice(loopStart - 1, loopEnd).map((r) => r[0] || key);
    const drillProg = loopChords.join(', ');
    const drillDisplay = loopChords.join(' | ');
    const two = [loopChords[0] || key, loopChords[1] || loopChords[0] || key];

    const title = file.name.replace(/\.[^/.]+$/, '').slice(0, 160) || 'Bản thu tải lên';
    const id = `up-${Date.now().toString(36)}`;
    const now = new Date();
    const analyzedAt = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')} ${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;

    const localFullAudioUrl = URL.createObjectURL(file);
    const localVocalAudioUrl = buildVocalStemFromBuffer(audioBuffer);

    return {
      id,
      title,
      artist: 'Tệp tải lên',
      sourceType: 'upload',
      youtubeId: '',
      youtubeUrl: '',
      key,
      bpm,
      beatsPerBar,
      totalBars,
      durationSec: Math.round(audioBuffer.duration),
      capoText,
      mainLoopStart: loopStart,
      mainLoopEnd: loopEnd,
      recommendedStyles,
      chordsSummary,
      beatsSimple,
      beatsFull,
      exercises: [
        {
          step: 1,
          title: 'Chỉ lo tay trái: đổi hợp âm theo ô, điệu Ballad cơ bản thật chậm',
          styleId: 'ballad_co_ban',
          styleName: 'Ballad cơ bản',
          bpm: 60,
          bars: loopChords.length,
          progression: drillProg,
          displayProgression: drillDisplay,
        },
        {
          step: 2,
          title: `${recommendedStyles[0].name} trên 2 hợp âm ${two[0]} – ${two[1]}`,
          styleId: recommendedStyles[0].id,
          styleName: recommendedStyles[0].name,
          bpm: 64,
          bars: 4,
          progression: `${two[0]}, ${two[1]}, ${two[0]}, ${two[1]}`,
          displayProgression: `${two[0]} | ${two[1]} | ${two[0]} | ${two[1]}`,
        },
        {
          step: 3,
          title: `${recommendedStyles[0].name} cả vòng, chậm`,
          styleId: recommendedStyles[0].id,
          styleName: recommendedStyles[0].name,
          bpm: Math.max(60, Math.round(bpm * 0.78)),
          bars: loopChords.length,
          progression: drillProg,
          displayProgression: drillDisplay,
        },
        {
          step: 4,
          title: `${recommendedStyles[0].name} cả vòng, tốc độ bài (~${Math.round(bpm)} BPM)`,
          styleId: recommendedStyles[0].id,
          styleName: recommendedStyles[0].name,
          bpm: Math.round(bpm),
          bars: loopChords.length,
          progression: drillProg,
          displayProgression: drillDisplay,
        },
      ],
      analyzedAt,
      createdAt: now.toISOString(),
      localFullAudioUrl,
      localVocalAudioUrl,
    };
  } finally {
    ctx.close().catch(() => {});
  }
}
