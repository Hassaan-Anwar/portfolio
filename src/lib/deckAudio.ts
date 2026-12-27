import { Howler, type Howl } from 'howler';
import { useMusicStore } from '@/store/musicStore';

/**
 * The physical side of playback: the motor slowing down and spinning up, and
 * scratching. Scratching never moves the song. Letting go carries on from the
 * exact spot the record was grabbed.
 */

/** Degrees per second at normal speed. The disc and the scratch sound share it. */
export const DISC_SPEED = 360 / 2.8;
export const WIND_DOWN_MS = 700;
const SPIN_UP_MS = 350;
/** Seconds of song kept on each side of the needle while scratching. */
const CLIP_REACH = 4;

// Howler has no API for the live source node, so these fields are read defensively.
type HowlInternals = { _sounds?: { _node?: { bufferSource?: AudioBufferSourceNode | null } }[] };

let track: Howl | null = null;
let buffer: AudioBuffer | null = null;
let scratch: AudioWorkletNode | null = null;
let scratchGain: GainNode | null = null;
let loading = false;
let held = false;
let clipAt = 0;

function source(howl: Howl) {
  return (howl as unknown as HowlInternals)._sounds?.[0]?._node?.bufferSource ?? null;
}

function rampSpeed(howl: Howl, from: number | null, to: number, ms: number) {
  const speed = source(howl)?.playbackRate;
  if (!speed) return;
  const now = Howler.ctx.currentTime;
  const start = from ?? speed.value;
  speed.cancelScheduledValues(now);
  speed.setValueAtTime(start, now);
  speed.linearRampToValueAtTime(to, now + ms / 1000);
}

async function loadScratch() {
  const ctx = Howler.ctx;
  if (scratch || loading || !ctx?.audioWorklet) return;
  loading = true;
  try {
    await ctx.audioWorklet.addModule('/scratch-worklet.js');
    scratch = new AudioWorkletNode(ctx, 'scratch', { numberOfInputs: 0, outputChannelCount: [1] });
    scratchGain = ctx.createGain();
    scratch.connect(scratchGain);
    scratchGain.connect(Howler.masterGain);
  } catch {
    // Without a worklet the record still stops under the hand, just silently.
  } finally {
    loading = false;
  }
}

/** Tell the deck which song is on it. */
export function setTrack(howl: Howl | null) {
  track = howl;
  buffer = null;
  if (!howl) return;
  howl.on('play', () => {
    if (track !== howl) return;
    buffer = source(howl)?.buffer ?? buffer;
    loadScratch();
  });
}

/**
 * Take a song off the deck for good. When the browser resumes audio, Howler starts the song
 * from a timer that can't be cancelled, and that start throws if the song is already unloaded.
 * So a loaded song is silenced now and unloaded once any such timer has run.
 */
export function retireTrack(howl: Howl) {
  if (track === howl) setTrack(null);
  howl.off();
  if (howl.state() !== 'loaded') {
    howl.unload();
    return;
  }
  howl.pause();
  howl.mute(true);
  setTimeout(() => howl.unload(), 100);
}

/** Cut the motor: pitch and volume sag together. The caller pauses once it has stopped. */
export function windDown(howl: Howl, volume: number) {
  rampSpeed(howl, null, 0.05, WIND_DOWN_MS);
  howl.fade(volume, 0, WIND_DOWN_MS);
}

export function spinUp(howl: Howl, volume: number) {
  const running = howl.playing();
  if (!running) howl.play();
  rampSpeed(howl, running ? null : 0.4, 1, SPIN_UP_MS);
  howl.fade(running ? howl.volume() : 0, volume, SPIN_UP_MS);
}

/** A hand lands on the record. */
export function grabRecord() {
  held = true;
  const howl = track;
  if (!howl) return;
  const moving = howl.playing();
  const position = howl.seek();
  if (moving) howl.pause();
  if (!scratch || !scratchGain || !buffer) return;

  const { sampleRate, length } = buffer;
  const needle = Math.floor((position % buffer.duration) * sampleRate);
  const from = Math.max(0, needle - CLIP_REACH * sampleRate);
  const clip = buffer.getChannelData(0).slice(from, Math.min(length, needle + CLIP_REACH * sampleRate));
  clipAt = (needle - from) / sampleRate;
  scratchGain.gain.value = useMusicStore.getState().volume;
  scratch.port.postMessage({ type: 'grab', clip, at: clipAt, rate: moving ? 1 : 0 }, [clip.buffer]);
}

/** `degrees` is how far the record has been turned since it was grabbed. */
export function turnRecord(degrees: number) {
  if (held) scratch?.port.postMessage({ type: 'move', hand: clipAt + degrees / DISC_SPEED });
}

export function releaseRecord() {
  if (!held) return;
  held = false;
  scratch?.port.postMessage({ type: 'release' });
  const { isPlaying, volume } = useMusicStore.getState();
  if (isPlaying && track) spinUp(track, volume);
}
