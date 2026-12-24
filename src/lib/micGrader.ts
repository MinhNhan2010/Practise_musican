import { playMetronomeClick } from './audioSynth';
import { getChordPitchClasses } from './musicTheory';
import type { BarGrade, GradeResult } from './types';

function buildFeedback(rhythmScore: number, chordScore: number, avgOffsetMs: number): string {
  const timingHint =
    avgOffsetMs > 28
      ? `bạn hơi đánh trễ khoảng ${Math.round(avgOffsetMs)} ms`
      : avgOffsetMs < -28
      ? `bạn hơi vội khoảng ${Math.abs(Math.round(avgOffsetMs))} ms`
      : 'độ lệch phách rất gọn';
  if (rhythmScore >= 85 && chordScore >= 85) {
    return `Giữ nhịp chắc tay (${timingHint}). Có thể tăng tốc độ thêm 8–10 BPM hoặc thử biến tấu tiếp theo.`;
  }
  if (rhythmScore < 72) {
    return `Nhịp chưa đều (${timingHint}). Hãy giảm tốc độ xuống ~75% và tập với tiếng click lớn hơn.`;
  }
  return `Nhịp ổn (${timingHint}), cần chuyển hợp âm gọn tay trái sớm hơn nửa phách trước đầu ô.`;
}

/** 8-click round-trip speaker-to-microphone latency test */
export async function calibrateLatencyMs(
  onProgress?: (step: number, total: number) => void
): Promise<number> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  src.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const deltas: number[] = [];

  try {
    for (let i = 0; i < 8; i++) {
      onProgress?.(i + 1, 8);
      const clickAt = ctx.currentTime + 0.08;
      playMetronomeClick(ctx, clickAt, true, 'click', 0.9);
      const startMs = performance.now() + 80;

      let peakTimeMs = startMs + 65;
      let maxAmp = 0;
      await new Promise<void>((resolve) => {
        const timer = window.setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          let amp = 0;
          for (let k = 0; k < buf.length; k++) amp = Math.max(amp, Math.abs(buf[k]));
          if (amp > maxAmp && amp > 0.08) {
            maxAmp = amp;
            peakTimeMs = performance.now();
          }
          if (performance.now() - startMs > 320) {
            window.clearInterval(timer);
            resolve();
          }
        }, 12);
      });
      const delta = Math.max(12, Math.min(260, peakTimeMs - startMs));
      deltas.push(delta);
      await new Promise((r) => window.setTimeout(r, 380));
    }
    deltas.sort((a, b) => a - b);
    return Math.round(deltas[Math.floor(deltas.length / 2)] || 55);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
  }
}

/** Deterministic simulated grading when running without a physical microphone */
export function runSimulatedGrade(chords: string[], bpm: number): GradeResult {
  const seed = Math.round(bpm) + chords.length * 7;
  const bars: BarGrade[] = chords.map((chord, idx) => {
    const jitter = ((seed + idx * 17) % 35) - 14;
    const match = (seed + idx) % 6 !== 4;
    const rScore = Math.max(66, Math.min(96, 86 - Math.abs(jitter) * 0.45));
    return {
      bar: idx + 1,
      expectedChord: chord || '—',
      detectedChord: match ? chord || '—' : idx % 2 === 0 ? 'G' : 'F',
      rhythmScore: Math.round(rScore),
      chordMatch: match,
      avgOffsetMs: jitter,
    };
  });
  const rhythmScore = Math.round(bars.reduce((s, b) => s + b.rhythmScore, 0) / bars.length);
  const chordScore = Math.round((bars.filter((b) => b.chordMatch).length / bars.length) * 100);
  const avgOffsetMs = Math.round(bars.reduce((s, b) => s + b.avgOffsetMs, 0) / bars.length);
  const overallScore = Math.round(rhythmScore * 0.55 + chordScore * 0.45);
  return {
    rhythmScore,
    chordScore,
    overallScore,
    avgOffsetMs,
    feedback: `${buildFeedback(rhythmScore, chordScore, avgOffsetMs)} (Kết quả từ bản thu mô phỏng.)`,
    bars,
    simulated: true,
  };
}

/** Live microphone recording with 4-beat count-in, onset timing check, and chroma chord check */
export async function recordAndGradePractice(opts: {
  chords: string[];
  bpm: number;
  beatsPerBar: number;
  latencyMs: number;
  metronomeSound: 'click' | 'hihat' | 'speaker_hihat';
  metronomeVolume: number;
  onBeat?: (phase: 'countin' | 'play', bar: number, beat: number, level: number) => void;
  abortSignal?: AbortSignal;
}): Promise<GradeResult> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  src.connect(analyser);

  const timeBuf = new Float32Array(analyser.fftSize);
  const freqBuf = new Uint8Array(analyser.frequencyBinCount);
  const secPerBeat = 60 / Math.max(40, opts.bpm);
  const msPerBeat = secPerBeat * 1000;
  const barCount = Math.max(1, opts.chords.length);
  const barEnergyPeaks: number[][] = Array.from({ length: barCount }, () => []);
  const barChroma: number[][] = Array.from({ length: barCount }, () => new Array(12).fill(0));

  try {
    // 4-beat count-in
    for (let beat = 0; beat < opts.beatsPerBar; beat++) {
      if (opts.abortSignal?.aborted) throw new Error('ABORTED');
      playMetronomeClick(ctx, ctx.currentTime + 0.02, beat === 0, opts.metronomeSound, opts.metronomeVolume);
      opts.onBeat?.('countin', 0, beat + 1, 0);
      await new Promise((r) => window.setTimeout(r, msPerBeat));
    }

    const startMs = performance.now();
    const totalMs = barCount * opts.beatsPerBar * msPerBeat;

    let prevRms = 0;
    while (performance.now() - startMs < totalMs) {
      if (opts.abortSignal?.aborted) throw new Error('ABORTED');
      const elapsedMs = Math.max(0, performance.now() - startMs - opts.latencyMs);
      const barIdx = Math.min(barCount - 1, Math.floor(elapsedMs / (opts.beatsPerBar * msPerBeat)));
      const beatIdx = Math.floor((elapsedMs % (opts.beatsPerBar * msPerBeat)) / msPerBeat) + 1;

      analyser.getFloatTimeDomainData(timeBuf);
      analyser.getByteFrequencyData(freqBuf);

      let sumSq = 0;
      for (let i = 0; i < timeBuf.length; i++) sumSq += timeBuf[i] * timeBuf[i];
      const rms = Math.sqrt(sumSq / timeBuf.length);
      if (rms - prevRms > 0.035 && rms > 0.05) {
        const beatPosMs = elapsedMs % msPerBeat;
        const offset = beatPosMs > msPerBeat / 2 ? beatPosMs - msPerBeat : beatPosMs;
        barEnergyPeaks[barIdx].push(offset);
      }
      prevRms = rms;

      // Accumulate rough chroma from FFT bins (80Hz - 1000Hz)
      const binHz = ctx.sampleRate / analyser.fftSize;
      for (let bin = 4; bin < Math.min(freqBuf.length, 160); bin++) {
        const hz = bin * binHz;
        if (hz < 75 || hz > 1100) continue;
        const midi = Math.round(69 + 12 * Math.log2(hz / 440));
        barChroma[barIdx][((midi % 12) + 12) % 12] += freqBuf[bin];
      }

      opts.onBeat?.('play', barIdx + 1, beatIdx, Math.min(1, rms * 6));
      await new Promise((r) => window.setTimeout(r, 25));
    }

    const bars: BarGrade[] = opts.chords.map((expected, idx) => {
      const peaks = barEnergyPeaks[idx];
      const avgOffset = peaks.length ? peaks.reduce((a, b) => a + b, 0) / peaks.length : 18;
      const absAvg = peaks.length
        ? peaks.reduce((a, b) => a + Math.abs(b), 0) / peaks.length
        : 60;
      const rScore = peaks.length
        ? Math.max(45, Math.min(100, Math.round(100 - absAvg * 0.42)))
        : 55;

      const pcs = getChordPitchClasses(expected);
      const totalC = barChroma[idx].reduce((a, b) => a + b, 0);
      let inChord = 0;
      pcs.forEach((pc) => {
        inChord += barChroma[idx][pc] || 0;
      });
      const ratio = totalC > 0 ? inChord / totalC : 0;
      const chordMatch = !expected || ratio >= 0.34;
      return {
        bar: idx + 1,
        expectedChord: expected || '—',
        detectedChord: chordMatch ? expected || '—' : '?',
        rhythmScore: rScore,
        chordMatch,
        avgOffsetMs: Math.round(avgOffset),
      };
    });

    const rhythmScore = Math.round(bars.reduce((s, b) => s + b.rhythmScore, 0) / bars.length);
    const chordScore = Math.round((bars.filter((b) => b.chordMatch).length / bars.length) * 100);
    const avgOffsetMs = Math.round(bars.reduce((s, b) => s + b.avgOffsetMs, 0) / bars.length);
    const overallScore = Math.round(rhythmScore * 0.55 + chordScore * 0.45);

    return {
      rhythmScore,
      chordScore,
      overallScore,
      avgOffsetMs,
      feedback: buildFeedback(rhythmScore, chordScore, avgOffsetMs),
      bars,
      simulated: false,
    };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
  }
}
