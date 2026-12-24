import { getChordMidiNotes } from './musicTheory';
import { getPatternById, type StrummingPattern } from './strummingPatterns';
import type { Song } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Synthesizes a plucked acoustic guitar note into a mono Float32 buffer slice */
function addPluck(
  buf: Float32Array,
  sampleRate: number,
  startSample: number,
  freq: number,
  durationSec: number,
  gain: number,
  muted = false
) {
  const len = Math.floor(durationSec * sampleRate);
  if (startSample >= buf.length || len <= 16) return;
  const end = Math.min(buf.length, startSample + len);
  const period = Math.max(8, Math.round(sampleRate / freq));
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) {
    ring[i] = (Math.random() * 2 - 1) * (muted ? 0.55 : 0.9);
  }
  const damp = muted ? 0.945 : 0.992;
  let prev = 0;
  let idx = 0;
  for (let i = startSample; i < end; i++) {
    const val = ring[idx];
    const next = 0.5 * (val + prev) * damp;
    ring[idx] = next;
    prev = val;
    idx = (idx + 1) % period;
    const t = (i - startSample) / sampleRate;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * (muted ? 14 : 2.1));
    buf[i] += val * gain * env;
  }
}

/** Synthesizes a warm vocal/melody formant guide note */
function addVocalTone(
  buf: Float32Array,
  sampleRate: number,
  startSample: number,
  freq: number,
  durationSec: number,
  gain: number
) {
  const len = Math.floor(durationSec * sampleRate);
  if (startSample >= buf.length || len <= 16) return;
  const end = Math.min(buf.length, startSample + len);
  for (let i = startSample; i < end; i++) {
    const t = (i - startSample) / sampleRate;
    const vib = Math.sin(2 * Math.PI * 5.2 * t) * 0.006 * Math.min(1, t * 2);
    const f = freq * (1 + vib);
    const wave =
      0.65 * Math.sin(2 * Math.PI * f * t) +
      0.24 * Math.sin(2 * Math.PI * f * 2 * t) +
      0.11 * Math.sin(2 * Math.PI * f * 3 * t);
    const attack = Math.min(1, t / 0.04);
    const release = Math.min(1, Math.max(0, (durationSec - t) / 0.08));
    buf[i] += wave * gain * attack * release;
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
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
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

const wavCache = new Map<string, string>();

/** Renders full-mix or vocal-guide WAV Blob URL synchronized strictly to the song beat grid */
export function renderSongAudioBlobUrl(
  song: Song,
  stem: 'full' | 'vocal',
  mode: 'simple' | 'full' = 'simple'
): string {
  if (stem === 'full' && song.localFullAudioUrl) return song.localFullAudioUrl;
  if (stem === 'vocal' && song.localVocalAudioUrl) return song.localVocalAudioUrl;

  const cacheKey = `${song.id}:${stem}:${mode}:${song.bpm}:${song.totalBars}`;
  const cached = wavCache.get(cacheKey);
  if (cached) return cached;

  const sampleRate = 22050;
  const beatsPerBar = song.beatsPerBar || 4;
  const secPerBeat = 60 / (song.bpm || 90);
  const totalSec = Math.max(8, song.totalBars * beatsPerBar * secPerBeat + 0.5);
  const totalSamples = Math.floor(totalSec * sampleRate);
  const buf = new Float32Array(totalSamples);

  const grid = mode === 'full' ? song.beatsFull : song.beatsSimple;
  const pattern = getPatternById(song.recommendedStyles[0]?.id || 'ballad_co_ban');

  for (let b = 0; b < song.totalBars; b++) {
    const barChords = grid[b] || ['Am', '', '', ''];
    let activeChord = barChords[0] || song.key || 'Am';
    const barStartSec = b * beatsPerBar * secPerBeat;

    for (let beat = 0; beat < beatsPerBar; beat++) {
      if (barChords[beat]) activeChord = barChords[beat];
      const midiNotes = getChordMidiNotes(activeChord);
      const beatStartSec = barStartSec + beat * secPerBeat;

      // Guide melody / vocal stem
      const melodyMidi = midiNotes[beat % midiNotes.length] + (beat === 0 ? 12 : 24);
      const clampedMelody = melodyMidi > 79 ? melodyMidi - 12 : melodyMidi;
      if (stem === 'vocal' || b % 2 === 0 || beat === 0) {
        addVocalTone(
          buf,
          sampleRate,
          Math.floor(beatStartSec * sampleRate),
          midiToFreq(clampedMelody),
          secPerBeat * (beat % 2 === 0 ? 0.92 : 0.72),
          stem === 'vocal' ? 0.24 : 0.08
        );
      }

      if (stem === 'full') {
        // Acoustic guitar strumming per beat/half-beat
        const subSteps = pattern.steps.filter((s) => s.bar === undefined || s.bar === 1);
        const stepIdx = Math.min(subSteps.length - 1, beat * 2);
        const s1 = subSteps[stepIdx];
        if (s1 && s1.action) {
          const isMuted = pattern.id === 'palm_mute' || s1.action === 'X';
          midiNotes.forEach((m, idx) => {
            addPluck(
              buf,
              sampleRate,
              Math.floor((beatStartSec + idx * 0.011) * sampleRate),
              midiToFreq(m),
              isMuted ? 0.26 : secPerBeat * 1.4,
              s1.accent ? 0.14 : 0.1,
              isMuted
            );
          });
        }
        const s2 = subSteps[stepIdx + 1];
        if (s2 && s2.action && beatsPerBar === 4) {
          const isMuted = pattern.id === 'palm_mute' || s2.action === 'X';
          const subset = s2.action === 'U' ? midiNotes.slice(-3).reverse() : midiNotes.slice(0, 3);
          subset.forEach((m, idx) => {
            addPluck(
              buf,
              sampleRate,
              Math.floor((beatStartSec + secPerBeat * 0.5 + idx * 0.009) * sampleRate),
              midiToFreq(m),
              isMuted ? 0.18 : secPerBeat * 0.75,
              0.085,
              isMuted
            );
          });
        }
      }
    }
  }

  // Soft peak normalization
  let peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  if (peak > 0.92) {
    const scale = 0.9 / peak;
    for (let i = 0; i < buf.length; i++) buf[i] *= scale;
  }

  const blob = encodeWav(buf, sampleRate);
  const url = URL.createObjectURL(blob);
  wavCache.set(cacheKey, url);
  return url;
}

/** Extracts mid-channel vocal bandpass (300Hz-3400Hz) WAV URL from an AudioBuffer */
export function buildVocalStemFromBuffer(audioBuffer: AudioBuffer): string {
  const sr = audioBuffer.sampleRate;
  const len = Math.min(audioBuffer.length, sr * 240);
  const mono = new Float32Array(len);
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;

  // Center-channel emphasis + simple high-pass / low-pass bandpass (approx 300-3400 Hz)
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
    g.gain.setValueAtTime(volume * (accent ? 0.38 : 0.22), when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.065);
    osc.connect(g).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.075);
  } else {
    const dur = 0.045;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 180);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = accent ? 6500 : 8200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume * (accent ? 0.32 : 0.18), when);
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
  durationSec = 0.45,
  muted = false
) {
  const midiNotes = getChordMidiNotes(chord);
  const notes =
    direction === 'B'
      ? [midiNotes[0]]
      : direction === 'P'
      ? midiNotes.slice(-3)
      : direction === 'U'
      ? midiNotes.slice(-3).reverse()
      : midiNotes;

  notes.forEach((m, idx) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = direction === 'B' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(midiToFreq(m), when + idx * 0.014);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(muted ? 900 : 2400, when + idx * 0.014);
    filt.frequency.exponentialRampToValueAtTime(420, when + idx * 0.014 + durationSec);
    const peak = direction === 'X' || muted ? 0.065 : direction === 'B' ? 0.16 : 0.085;
    g.gain.setValueAtTime(0.001, when + idx * 0.014);
    g.gain.linearRampToValueAtTime(peak, when + idx * 0.014 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, when + idx * 0.014 + (muted ? 0.16 : durationSec));
    osc.connect(filt).connect(g).connect(ctx.destination);
    osc.start(when + idx * 0.014);
    osc.stop(when + idx * 0.014 + durationSec + 0.05);
  });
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
  const ctx = new AudioContext();
  const secPerBeat = 60 / Math.max(40, bpm);
  const stepsPerBar = pattern.steps.filter((s) => s.bar === undefined || s.bar === 1).length;
  const secPerStep = (pattern.beatsPerBar * secPerBeat) / stepsPerBar;

  let stopped = false;
  const timers: number[] = [];
  const startTime = ctx.currentTime + 0.06;

  for (let bar = 0; bar < bars; bar++) {
    const chord = progression[bar % Math.max(1, progression.length)] || 'Am';
    const barSteps = pattern.barsInPattern === 2
      ? pattern.steps.filter((s) => s.bar === (bar % 2) + 1)
      : pattern.steps;

    barSteps.forEach((step, sIdx) => {
      const t = startTime + (bar * stepsPerBar + sIdx) * secPerStep;
      if (withMetronome && (step.label !== '&' || pattern.meter === '6/8')) {
        const isAccent = sIdx === 0;
        playMetronomeClick(ctx, t, isAccent, metronomeSound, volume);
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
        ctx.close().catch(() => {});
        onStop?.();
      }
    }, endMs)
  );

  return () => {
    if (stopped) return;
    stopped = true;
    timers.forEach((id) => window.clearTimeout(id));
    ctx.close().catch(() => {});
    onStop?.();
  };
}
