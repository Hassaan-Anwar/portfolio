import { Howler } from 'howler';
import { useMusicStore } from '@/store/musicStore';

/**
 * One analyser on the master output, sampled once per frame and shared by
 * everything that moves with the music. Subscribers write straight to the DOM
 * or a canvas, so none of this goes through React state.
 */
export interface AudioFrame {
  /** Log-spaced bands, low to high, each 0–1. */
  bands: Float32Array;
  /** 0–1 */
  bass: number;
  /** 0–1 */
  treble: number;
  /** Overall loudness, 0–1. */
  energy: number;
  /** Jumps to 1 on a kick, then decays to 0. */
  beat: number;
  /** True only on the frame a kick lands. */
  kick: boolean;
}

type Listener = (frame: AudioFrame) => void;

export const BAND_COUNT = 18;
const MIN_HZ = 45;
// Above this, most of these tracks are too quiet to move a bar.
const MAX_HZ = 4200;
const MIN_KICK_GAP_MS = 190;

const frame: AudioFrame = {
  bands: new Float32Array(BAND_COUNT),
  bass: 0,
  treble: 0,
  energy: 0,
  beat: 0,
  kick: false,
};

const listeners = new Set<Listener>();
let analyser: AnalyserNode | null = null;
let tap: GainNode | null = null;
let bins: Uint8Array<ArrayBuffer> | null = null;
let ranges: [number, number][] = [];
let rafId = 0;
let lastTime = 0;
let lastKick = 0;
let slowBass = 0;
let slowEnergy = 0;

// Each band is scaled against its own recent peak, so quiet songs still move.
const peaks = new Float32Array(BAND_COUNT).fill(0.35);

function connect(): boolean {
  if (analyser) return true;
  // Howler only creates its audio context once the first sound exists.
  if (!Howler.ctx || !Howler.masterGain) return false;

  const ctx = Howler.ctx;
  tap = ctx.createGain();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.55;
  analyser.minDecibels = -85;
  analyser.maxDecibels = -18;
  // A side branch: the speakers are still fed by masterGain directly.
  Howler.masterGain.connect(tap);
  tap.connect(analyser);

  bins = new Uint8Array(analyser.frequencyBinCount);
  const hzPerBin = ctx.sampleRate / analyser.fftSize;
  const step = Math.pow(MAX_HZ / MIN_HZ, 1 / BAND_COUNT);
  ranges = Array.from({ length: BAND_COUNT }, (_, i) => {
    const from = Math.floor((MIN_HZ * step ** i) / hzPerBin);
    const to = Math.ceil((MIN_HZ * step ** (i + 1)) / hzPerBin);
    return [from, Math.max(from + 1, to)];
  });
  return true;
}

function mean(values: Float32Array, from: number, to: number) {
  let sum = 0;
  for (let i = from; i < to; i++) sum += values[i];
  return sum / (to - from);
}

function sample(now: number) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  frame.kick = false;
  frame.beat *= Math.exp(-dt * 7);

  const { isPlaying, volume } = useMusicStore.getState();
  const live = isPlaying && volume > 0.005 && connect();

  if (live && analyser && tap && bins) {
    // Undo the volume dial so the visuals look the same at 10% and 100%.
    tap.gain.value = Math.min(20, 1 / volume);
    analyser.getByteFrequencyData(bins);
  }

  for (let i = 0; i < BAND_COUNT; i++) {
    let target = 0;
    if (live && bins) {
      const [from, to] = ranges[i];
      let sum = 0;
      for (let b = from; b < to; b++) sum += bins[b];
      const raw = sum / (to - from) / 255;
      peaks[i] = Math.max(raw, 0.25, peaks[i] - dt * 0.04);
      target = Math.pow(raw / peaks[i], 2.2);
    }
    // Fast up, slower down.
    const rate = target > frame.bands[i] ? 28 : 9;
    frame.bands[i] += (target - frame.bands[i]) * (1 - Math.exp(-dt * rate));
  }

  frame.bass = mean(frame.bands, 0, 4);
  frame.treble = mean(frame.bands, 12, BAND_COUNT);
  frame.energy = mean(frame.bands, 0, BAND_COUNT);

  slowBass += (frame.bass - slowBass) * (1 - Math.exp(-dt * 2.5));
  slowEnergy += (frame.energy - slowEnergy) * (1 - Math.exp(-dt * 2.5));
  const bassHit = frame.bass > 0.3 && frame.bass > slowBass * 1.18;
  // Intros without a bassline still have hits worth reacting to.
  const softHit = slowBass < 0.15 && frame.energy > 0.2 && frame.energy > slowEnergy * 1.35;
  if (live && (bassHit || softHit) && now - lastKick > MIN_KICK_GAP_MS) {
    lastKick = now;
    frame.kick = true;
    frame.beat = 1;
  }
}

function loop(now: number) {
  sample(now);
  listeners.forEach((listener) => listener(frame));
  rafId = requestAnimationFrame(loop);
}

/** Runs `listener` every animation frame. Returns the unsubscribe function. */
export function onAudioFrame(listener: Listener): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) cancelAnimationFrame(rafId);
  };
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
