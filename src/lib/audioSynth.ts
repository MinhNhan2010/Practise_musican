import { getChordMidiNotes } from './musicTheory';
import {
  buildPlaybackSequence,
  INSTRUMENT_TUNING_MIDI,
  tabNoteToMidi,
} from './tabData';
import type { StrummingPattern } from './strummingPatterns';
import type { TabArticulation, TabInstrument, TabMeasure } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface InstrumentVoiceProfile {
  damp: number;
  decayRate: number;
  brightness: number;
  bodyFreq1: number;
  bodyFreq2: number;
  bodyGain: number;
  pickNoise: number;
}

const VOICE_PROFILES: Record<TabInstrument, InstrumentVoiceProfile> = {
  steel: {
    damp: 0.9962,
    decayRate: 1.45,
    brightness: 0.88,
    bodyFreq1: 112,
    bodyFreq2: 224,
    bodyGain: 0.18,
    pickNoise: 0.9,
  },
  nylon: {
    damp: 0.9935,
    decayRate: 2.0,
    brightness: 0.52,
    bodyFreq1: 96,
    bodyFreq2: 196,
    bodyGain: 0.24,
    pickNoise: 0.45,
  },
  ukulele: {
    damp: 0.9942,
    decayRate: 2.4,
    brightness: 0.72,
    bodyFreq1: 285,
    bodyFreq2: 530,
    bodyGain: 0.2,
    pickNoise: 0.6,
  },
};

const sampleBufferCache = new Map<string, AudioBuffer>();
let slapBufferCache: AudioBuffer | null = null;

/** Generates a 50ms acoustic thumb-slap / muted string percussion hit */
function getOrCreateSlapBuffer(ctx: AudioContext): AudioBuffer {
  if (slapBufferCache && slapBufferCache.sampleRate === ctx.sampleRate) return slapBufferCache;
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 0.055);
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  let hpPrev = 0;
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const thump = Math.sin(2 * Math.PI * (120 * Math.exp(-t * 14)) * t) * Math.exp(-t * 48) * 0.72;
    const white = Math.random() * 2 - 1;
    // Crude bandpass click around ~2400 Hz
    lp = lp + 0.35 * (white - lp);
    const click = (white - lp - hpPrev) * Math.exp(-t * 95) * 0.42;
    hpPrev = (white - lp) * 0.2;
    out[i] = Math.max(-1, Math.min(1, thump + click));
  }
  slapBufferCache = buf;
  return buf;
}

/**
 * Generates a realistic 44.1 kHz acoustic plucked string buffer using Extended Karplus-Strong
 * with low-pass pick-position shaping and wooden body resonance harmonics.
 */
function getOrCreateStringBuffer(
  ctx: AudioContext,
  instrument: TabInstrument,
  midi: number,
  articulation: TabArticulation = 'normal'
): AudioBuffer {
  if (articulation === 'mute') return getOrCreateSlapBuffer(ctx);

  const isHarmonic = articulation === 'harmonic';
  const key = `${ctx.sampleRate}:${instrument}:${midi}:${isHarmonic ? 'h' : 'n'}`;
  const cached = sampleBufferCache.get(key);
  if (cached) return cached;

  const sr = ctx.sampleRate;
  const profile = VOICE_PROFILES[instrument];
  const targetFreq = midiToFreq(isHarmonic ? midi + 12 : midi);
  const durSec = isHarmonic ? 2.6 : midi < 50 ? 2.8 : 2.1;
  const totalSamples = Math.floor(durSec * sr);
  const buf = ctx.createBuffer(1, totalSamples, sr);
  const out = buf.getChannelData(0);

  const exactPeriod = sr / targetFreq;
  const intPeriod = Math.max(8, Math.floor(exactPeriod));
  const frac = exactPeriod - intPeriod;
  const ring = new Float32Array(intPeriod + 2);

  let lp = 0;
  for (let i = 0; i < ring.length; i++) {
    const white = (Math.random() * 2 - 1) * profile.pickNoise;
    const excit = isHarmonic
      ? Math.sin((2 * Math.PI * i) / ring.length) * 0.72 + white * 0.08
      : white;
    lp = lp + profile.brightness * (excit - lp);
    ring[i] = lp;
  }

  let idx = 0;
  let prev = 0;
  let body1 = 0;
  let body2 = 0;
  const damp = isHarmonic ? 0.9975 : profile.damp;
  const w1 = (2 * Math.PI * profile.bodyFreq1) / sr;
  const w2 = (2 * Math.PI * profile.bodyFreq2) / sr;
  const a1 = 2 * Math.cos(w1) * 0.985;
  const a2 = 2 * Math.cos(w2) * 0.98;
  let b1p = 0;
  let b2p = 0;

  for (let i = 0; i < totalSamples; i++) {
    const nextIdx = (idx + 1) % ring.length;
    const raw = ring[idx] * (1 - frac) + ring[nextIdx] * frac;
    const filtered = 0.5 * (raw + prev) * damp;
    ring[idx] = filtered;
    prev = raw;
    idx = nextIdx;

    const r1 = a1 * body1 - 0.97 * b1p + raw * 0.05;
    b1p = body1;
    body1 = r1;
    const r2 = a2 * body2 - 0.96 * b2p + raw * 0.04;
    b2p = body2;
    body2 = r2;

    const t = i / sr;
    const env = Math.min(1, t / 0.0028) * Math.exp(-t * (isHarmonic ? 1.1 : profile.decayRate));
    out[i] = (raw + (body1 + body2) * profile.bodyGain) * env * 0.75;
  }

  if (sampleBufferCache.size > 240) {
    sampleBufferCache.clear();
  }
  sampleBufferCache.set(key, buf);
  return buf;
}

let sharedCtx: AudioContext | null = null;
function getSharedCtx(): AudioContext {
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioContext();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/** Schedules a realistic plucked guitar, ukulele, or percussive slap note */
export function schedulePluckedNote(
  ctx: AudioContext,
  when: number,
  instrument: TabInstrument,
  midi: number,
  gain = 0.55,
  articulation: TabArticulation = 'normal',
  pan = 0
) {
  const buf = getOrCreateStringBuffer(ctx, instrument, midi, articulation);
  const src = ctx.createBufferSource();
  src.buffer = buf;

  const g = ctx.createGain();
  const level =
    articulation === 'ghost'
      ? gain * 0.18
      : articulation === 'mute'
      ? gain * 0.85
      : articulation === 'hammer' || articulation === 'pull'
      ? gain * 0.72
      : gain;
  g.gain.setValueAtTime(level, when);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.5, Math.min(0.5, pan)), when);
    src.connect(g).connect(panner).connect(ctx.destination);
  } else {
    src.connect(g).connect(ctx.destination);
  }
  src.start(when);
}

/** Auditions a single clicked note on the SVG Tab or Live Fretboard */
export function playSingleTabNote(
  instrument: TabInstrument,
  stringIdx: number,
  fret: number,
  articulation: TabArticulation = 'normal'
) {
  const ctx = getSharedCtx();
  const midi = tabNoteToMidi(instrument, stringIdx, fret);
  const totalStrings = INSTRUMENT_TUNING_MIDI[instrument].length;
  const pan = (stringIdx / Math.max(1, totalStrings - 1) - 0.5) * 0.45;
  schedulePluckedNote(ctx, ctx.currentTime + 0.01, instrument, midi, 0.7, articulation, pan);
}

/** Plays an open reference string tone for the Guitar/Ukulele Tuner modal */
export function playReferenceString(instrument: TabInstrument, stringIdx: number) {
  const ctx = getSharedCtx();
  const tuning = INSTRUMENT_TUNING_MIDI[instrument];
  const midi = tuning[Math.max(0, Math.min(tuning.length - 1, stringIdx))];
  schedulePluckedNote(ctx, ctx.currentTime + 0.01, instrument, midi, 0.85, 'normal', 0);
}

export function playMetronomeClick(
  ctx: AudioContext,
  when: number,
  accent: boolean,
  sound: 'click' | 'hihat' | 'speaker_hihat',
  volume: number
) {
  if (volume <= 0.01) return;
  if (sound === 'click') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, when);
    g.gain.setValueAtTime(volume * (accent ? 0.34 : 0.2), when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.055);
    osc.connect(g).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.065);
  } else {
    const dur = 0.04;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 170);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = accent ? 6500 : 8200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume * (accent ? 0.28 : 0.16), when);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(when);
  }
}

export function playChordStrumNow(
  ctx: AudioContext,
  when: number,
  chord: string,
  direction: 'D' | 'U' | 'B' | 'P' | 'X',
  _durationSec = 0.45,
  muted = false
) {
  const midiNotes = getChordMidiNotes(chord);
  if (direction === 'X') {
    schedulePluckedNote(ctx, when, 'steel', 40, 0.5, 'mute', 0);
    return;
  }
  const notes =
    direction === 'B'
      ? [midiNotes[0]]
      : direction === 'P'
      ? midiNotes.slice(-3)
      : direction === 'U'
      ? midiNotes.slice(-3).reverse()
      : midiNotes;

  notes.forEach((m, idx) => {
    schedulePluckedNote(
      ctx,
      when + idx * 0.012,
      muted ? 'nylon' : 'steel',
      m,
      direction === 'B' ? 0.65 : 0.42,
      'normal',
      (idx / Math.max(1, notes.length) - 0.5) * 0.35
    );
  });
}

/**
 * Real-time Web Audio lookahead scheduler for interactive SVG Tab playback.
 * Supports repeat expansion (|: M5-M12 :|), instant speed changes (30%-130%),
 * instrument switching, A-B loop, count-in, percussive slap, and metronome overlay.
 */
export class TabPlaybackScheduler {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private running = false;
  private startedAtCtx = 0;
  private startBeat = 0;
  private lastScheduledBeat = -1;

  private measures: TabMeasure[] = [];
  private playSeq: number[] = [];
  private bpm = 120;
  private beatsPerBar = 4;
  private instrument: TabInstrument = 'steel';
  private playbackRate = 1;
  private loopRange: [number, number] | null = null;
  private withMetronome = false;
  private onPosition?: (barIdx: number, beatInBar: number, countingIn: number) => void;
  private onEnd?: () => void;

  configure(opts: {
    measures: TabMeasure[];
    bpm: number;
    beatsPerBar: number;
    instrument: TabInstrument;
    playbackRate: number;
    loopRange: [number, number] | null;
    withMetronome: boolean;
    onPosition?: (barIdx: number, beatInBar: number, countingIn: number) => void;
    onEnd?: () => void;
  }) {
    this.measures = opts.measures;
    this.playSeq = buildPlaybackSequence(opts.measures);
    this.bpm = Math.max(30, opts.bpm);
    this.beatsPerBar = opts.beatsPerBar || 4;
    this.instrument = opts.instrument;
    this.playbackRate = Math.max(0.3, Math.min(1.3, opts.playbackRate));
    this.loopRange = opts.loopRange;
    this.withMetronome = opts.withMetronome;
    this.onPosition = opts.onPosition;
    this.onEnd = opts.onEnd;
  }

  private getActiveSeq(): number[] {
    if (this.loopRange) {
      const s = Math.max(0, this.loopRange[0] - 1);
      const e = Math.min(this.measures.length - 1, this.loopRange[1] - 1);
      const arr: number[] = [];
      for (let i = s; i <= e; i++) arr.push(i);
      return arr;
    }
    return this.playSeq.length ? this.playSeq : this.measures.map((_, i) => i);
  }

  start(fromBarIdx: number, fromBeatInBar = 0, useCountIn = false) {
    this.stop();
    const ctx = getSharedCtx();
    this.ctx = ctx;
    this.running = true;

    const seq = this.getActiveSeq();
    const seqPos = Math.max(0, seq.indexOf(fromBarIdx));
    this.startBeat = seqPos * this.beatsPerBar + fromBeatInBar;
    this.lastScheduledBeat = this.startBeat - 0.001;

    if (useCountIn) {
      const secPerBeat = 60 / (this.bpm * this.playbackRate);
      for (let c = 0; c < this.beatsPerBar; c++) {
        playMetronomeClick(ctx, ctx.currentTime + 0.05 + c * secPerBeat, c === 0, 'click', 0.85);
      }
      this.startedAtCtx = ctx.currentTime + 0.05 + this.beatsPerBar * secPerBeat;
    } else {
      this.startedAtCtx = ctx.currentTime + 0.04;
    }

    const tick = () => {
      if (!this.running || !this.ctx) return;
      const now = this.ctx.currentTime;
      const secPerBeat = 60 / (this.bpm * this.playbackRate);
      const activeSeq = this.getActiveSeq();
      const totalSeqBeats = activeSeq.length * this.beatsPerBar;

      if (now < this.startedAtCtx) {
        const beatsLeft = Math.ceil((this.startedAtCtx - now) / secPerBeat);
        this.onPosition?.(
          fromBarIdx,
          fromBeatInBar,
          Math.min(this.beatsPerBar, Math.max(1, beatsLeft))
        );
        return;
      }

      const curTotalBeat = this.startBeat + (now - this.startedAtCtx) / secPerBeat;
      const lookaheadBeat = curTotalBeat + 0.14 / secPerBeat;

      if (curTotalBeat >= totalSeqBeats) {
        if (this.loopRange) {
          this.startBeat = 0;
          this.lastScheduledBeat = -0.001;
          this.startedAtCtx = now;
          return;
        } else {
          this.stop();
          this.onEnd?.();
          return;
        }
      }

      const startSeqBar = Math.max(0, Math.floor(this.lastScheduledBeat / this.beatsPerBar));
      const endSeqBar = Math.min(activeSeq.length - 1, Math.floor(lookaheadBeat / this.beatsPerBar));
      const totalStrings = INSTRUMENT_TUNING_MIDI[this.instrument].length;

      for (let sBar = startSeqBar; sBar <= endSeqBar; sBar++) {
        const measureIdx = activeSeq[sBar];
        const measure = this.measures[measureIdx];
        if (!measure) continue;
        const barBaseBeat = sBar * this.beatsPerBar;

        if (this.withMetronome) {
          for (let mb = 0; mb < this.beatsPerBar; mb++) {
            const absBeat = barBaseBeat + mb;
            if (absBeat > this.lastScheduledBeat && absBeat <= lookaheadBeat) {
              const when = this.startedAtCtx + (absBeat - this.startBeat) * secPerBeat;
              playMetronomeClick(this.ctx, Math.max(now, when), mb === 0, 'click', 0.55);
            }
          }
        }

        for (const note of measure.notes) {
          const absBeat = barBaseBeat + note.beatOffset;
          if (absBeat > this.lastScheduledBeat && absBeat <= lookaheadBeat) {
            const when = this.startedAtCtx + (absBeat - this.startBeat) * secPerBeat;
            const midi = tabNoteToMidi(this.instrument, note.string, note.fret);
            const pan = (note.string / Math.max(1, totalStrings - 1) - 0.5) * 0.42;
            const vel = note.beatOffset === 0 ? 0.62 : 0.48;
            schedulePluckedNote(
              this.ctx,
              Math.max(now, when),
              this.instrument,
              midi,
              vel,
              note.articulation,
              pan
            );
          }
        }
      }

      this.lastScheduledBeat = lookaheadBeat;
      const curSeqBar = Math.min(activeSeq.length - 1, Math.floor(curTotalBeat / this.beatsPerBar));
      const curMeasureIdx = activeSeq[curSeqBar] ?? 0;
      const curBeat = curTotalBeat - curSeqBar * this.beatsPerBar;
      this.onPosition?.(curMeasureIdx, curBeat, 0);
    };

    tick();
    this.timer = window.setInterval(tick, 28);
  }

  stop() {
    this.running = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  setPlaybackRate(rate: number) {
    const next = Math.max(0.3, Math.min(1.3, rate));
    if (this.running && this.ctx) {
      const now = this.ctx.currentTime;
      if (now >= this.startedAtCtx) {
        const oldSpb = 60 / (this.bpm * this.playbackRate);
        this.startBeat = this.startBeat + (now - this.startedAtCtx) / oldSpb;
        this.startedAtCtx = now;
      }
    }
    this.playbackRate = next;
  }

  setInstrument(inst: TabInstrument) {
    this.instrument = inst;
  }

  setLoopRange(range: [number, number] | null) {
    this.loopRange = range;
  }

  setWithMetronome(enabled: boolean) {
    this.withMetronome = enabled;
  }
}

function encodeWav(left: Float32Array, sampleRate: number): Blob {
  const numSamples = left.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, left[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export function buildVocalStemFromBuffer(audioBuffer: AudioBuffer): string {
  const sr = audioBuffer.sampleRate;
  const len = Math.min(audioBuffer.length, sr * 240);
  const mono = new Float32Array(len);
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;

  let lp = 0;
  let hp = 0;
  let prev = 0;
  const lpAlpha = Math.min(1, (2 * Math.PI * 3400) / sr);
  const hpAlpha = Math.max(0.9, 1 - (2 * Math.PI * 280) / sr);

  for (let i = 0; i < len; i++) {
    const mid = 0.5 * (ch0[i] + ch1[i]);
    const side = 0.5 * (ch0[i] - ch1[i]);
    const focused = mid - side * 0.35;
    lp = lp + lpAlpha * (focused - lp);
    hp = hpAlpha * (hp + lp - prev);
    prev = lp;
    mono[i] = hp * 1.4;
  }
  return URL.createObjectURL(encodeWav(mono, sr));
}

export function previewPatternAndLoop(
  pattern: StrummingPattern,
  bpm: number,
  progression: string[],
  bars: number,
  withMetronome: boolean,
  metronomeSound: 'click' | 'hihat' | 'speaker_hihat',
  volume: number,
  onBeat?: (barIndex: number, stepIndex: number) => void,
  onStop?: () => void
): () => void {
  const ctx = getSharedCtx();
  const secPerBeat = 60 / Math.max(40, bpm);
  const stepsPerBar = pattern.steps.filter((s) => s.bar === undefined || s.bar === 1).length;
  const secPerStep = (pattern.beatsPerBar * secPerBeat) / stepsPerBar;

  let stopped = false;
  const timers: number[] = [];
  const startTime = ctx.currentTime + 0.06;

  for (let bar = 0; bar < bars; bar++) {
    const chord = progression[bar % Math.max(1, progression.length)] || 'Am';
    const barSteps =
      pattern.barsInPattern === 2
        ? pattern.steps.filter((s) => s.bar === (bar % 2) + 1)
        : pattern.steps;

    barSteps.forEach((step, sIdx) => {
      const t = startTime + (bar * stepsPerBar + sIdx) * secPerStep;
      if (withMetronome && (step.label !== '&' || pattern.meter === '6/8')) {
        playMetronomeClick(ctx, t, sIdx === 0, metronomeSound, volume);
      }
      if (step.action) {
        playChordStrumNow(
          ctx,
          t,
          chord,
          step.action,
          Math.max(0.2, secPerStep * 1.6),
          pattern.id === 'palm_mute' || step.action === 'X'
        );
      }
      if (onBeat) {
        const delayMs = Math.max(0, (t - ctx.currentTime) * 1000);
        timers.push(
          window.setTimeout(() => {
            if (!stopped) onBeat(bar, sIdx);
          }, delayMs)
        );
      }
    });
  }

  const endMs = (bars * stepsPerBar * secPerStep + 0.35) * 1000;
  timers.push(
    window.setTimeout(() => {
      if (!stopped) {
        stopped = true;
        onStop?.();
      }
    }, endMs)
  );

  return () => {
    if (stopped) return;
    stopped = true;
    timers.forEach((id) => window.clearTimeout(id));
    onStop?.();
  };
}
