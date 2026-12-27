// Plays a few seconds of the current song under the visitor's hand.
// `hand` is where the record has been dragged to, in seconds; the needle chases it,
// so speed and direction of the sound come straight from the movement.
class Scratch extends AudioWorkletProcessor {
  constructor() {
    super();
    this.clip = null;
    this.at = 0;
    this.hand = 0;
    this.rate = 0;
    this.held = false;
    this.port.onmessage = ({ data }) => {
      if (data.type === 'grab') {
        this.clip = data.clip;
        this.at = this.hand = data.at;
        this.rate = data.rate;
        this.held = true;
      } else if (data.type === 'move') {
        this.hand = data.hand;
      } else {
        this.held = false;
      }
    };
  }

  process(_inputs, outputs) {
    const out = outputs[0][0];
    const { clip } = this;
    if (!clip || (!this.held && Math.abs(this.rate) < 0.001)) return true;

    const settle = 1 - Math.exp(-1 / (sampleRate * 0.012));
    for (let i = 0; i < out.length; i++) {
      const want = this.held ? Math.max(-6, Math.min(6, (this.hand - this.at) * 32)) : 0;
      this.rate += (want - this.rate) * settle;
      this.at += this.rate / sampleRate;

      const p = (((this.at * sampleRate) % clip.length) + clip.length) % clip.length;
      const k = Math.floor(p);
      const a = clip[k];
      const b = clip[(k + 1) % clip.length];
      // A record that is barely moving makes no sound.
      out[i] = (a + (b - a) * (p - k)) * Math.min(1, Math.abs(this.rate) * 5);
    }
    return true;
  }
}

registerProcessor('scratch', Scratch);
