// A small seeded random number generator (mulberry32): the same seed gives the same
// ice, the same AI mistakes and the same screenshot scenes, every time.

export function createRandom(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [lo, hi) from the seeded generator. */
export function range(next, lo, hi) {
  return lo + next() * (hi - lo);
}

/** A roughly bell-shaped error in [-1, 1], for AI delivery mistakes. */
export function bell(next) {
  return (next() + next() + next()) / 1.5 - 1;
}
