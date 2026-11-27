/** Seedable PRNG (mulberry32) so battles and tests are reproducible. */
export class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  /** Float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  /** Roll `count` dice with `sides` sides. */
  dice(count: number, sides: number): number {
    let total = 0;
    for (let i = 0; i < count; i++) total += this.int(1, sides);
    return total;
  }
  /** True with the given probability (0..1). */
  chance(p: number): boolean {
    return this.next() < p;
  }
}
