import type { PersonId } from './data';
import lines from './voice.json';

/** One recorded line. `open` and `round` say what the speaker's mouth does, 25 times a second, 0 to 9. */
export interface Line { at: number; seconds: number; by: string; text: string; open?: string; round?: string }
export const LINES = lines as Line[];
const FPS = 25;

const read = (s: string, x: number) => {
  // Neighbours are blended, so the mouth glides instead of jumping.
  const at = (i: number) => Number(s[Math.max(0, Math.min(s.length - 1, i))] ?? 0) / 9;
  const i = Math.floor(x), k = x - i;
  return (at(i - 1) * (1 - k) + at(i) * 2 + at(i + 1) * (1 + k)) / 4;
};
/** What a person's mouth does at a moment of the film, and how much they are in the middle of saying something. */
export function speech(id: PersonId, t: number) {
  const l = LINES.find((x) => x.by === id && t > x.at - 0.4 && t < x.at + x.seconds + 0.5);
  if (!l?.open || !l.round) return { open: 0, round: 0, talking: 0 };
  const x = t - l.at, talking = Math.min(1, Math.max(0, (x + 0.4) / 0.4)) * Math.min(1, Math.max(0, (l.seconds + 0.5 - x) / 0.5));
  return x < 0 || x > l.seconds ? { open: 0, round: 0, talking } : { open: read(l.open, x * FPS), round: read(l.round, x * FPS), talking };
}

/** The film's voices. While they play, the film takes its time from them, so lips and words cannot drift apart. */
export class Voice {
  private ctx?: AudioContext;
  private gain?: GainNode;
  private sound?: AudioBuffer;
  private source?: AudioBufferSourceNode;
  private began = 0;
  private from = 0;
  muted = false;

  /** True while the recording is being fetched. The film waits for it. */
  loading = false;

  /** Browsers allow sound only after a click or a key, so call this from one. */
  async start() {
    try {
      if (!this.ctx) { this.ctx = new AudioContext(); this.gain = this.ctx.createGain(); this.gain.gain.value = this.muted ? 0 : 1; this.gain.connect(this.ctx.destination); }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      if (this.sound || this.loading) return;
      this.loading = true;
      const { default: url } = await import('@/assets/voice/english.mp3?inline');
      this.sound = await this.ctx.decodeAudioData(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer);
    } catch { /* No sound here. The film still runs, with its captions. */ } finally { this.loading = false; }
  }
  mute(on: boolean) { this.muted = on; if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.02); }
  stop() { try { this.source?.stop(); } catch { /* already ended */ } this.source?.disconnect(); this.source = undefined; }
  /** The film's time according to the voice, or null when the voice is not running and the film keeps its own time. */
  now(t: number): number | null {
    if (!this.ctx || !this.sound || !this.gain || this.ctx.state !== 'running' || t >= this.sound.duration - 0.05) return null;
    if (!this.source) {
      this.source = this.ctx.createBufferSource(); this.source.buffer = this.sound; this.source.connect(this.gain);
      this.began = this.ctx.currentTime; this.from = t; this.source.start(0, t);
    }
    return this.from + Math.max(0, this.ctx.currentTime - this.began - (this.ctx.outputLatency || 0));
  }
  dispose() { this.stop(); void this.ctx?.close().catch(() => undefined); this.ctx = undefined; }
}
