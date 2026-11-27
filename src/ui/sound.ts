/** Sound hooks. Uses tiny synthesized WebAudio tones by default; swap `Sound.handler` to plug in real audio. */
export type SoundName = "hit" | "crit" | "miss" | "heal" | "death" | "turn" | "cast" | "status" | "victory" | "defeat" | "click";

const TONES: Record<SoundName, [number, number, OscillatorType][]> = {
  hit: [[180, 0.07, "square"]],
  crit: [[260, 0.06, "sawtooth"], [120, 0.1, "square"]],
  miss: [[420, 0.05, "sine"]],
  heal: [[520, 0.08, "sine"], [700, 0.1, "sine"]],
  death: [[200, 0.12, "sawtooth"], [90, 0.25, "sawtooth"]],
  turn: [[600, 0.04, "triangle"]],
  cast: [[340, 0.08, "triangle"]],
  status: [[300, 0.05, "triangle"]],
  victory: [[520, 0.12, "triangle"], [660, 0.12, "triangle"], [780, 0.2, "triangle"]],
  defeat: [[300, 0.2, "sawtooth"], [220, 0.3, "sawtooth"]],
  click: [[800, 0.02, "square"]],
};

let ctx: AudioContext | null = null;
export const Sound = {
  muted: false,
  handler: null as null | ((n: SoundName) => void),
  play(n: SoundName): void {
    if (this.muted) return;
    if (this.handler) return this.handler(n);
    try {
      ctx ??= new AudioContext();
      let t = ctx.currentTime;
      for (const [f, d, type] of TONES[n]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.value = f;
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + d);
        t += d * 0.8;
      }
    } catch {
      /* audio unavailable */
    }
  },
};
