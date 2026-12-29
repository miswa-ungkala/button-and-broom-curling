// Deterministic seeded random: the same seed always deals the same match,
// so screenshots, tests and replays agree byte for byte.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Roughly bell-shaped error in [-1, 1] for the AI skip's release.
export function gauss(rng) { return (rng() + rng() + rng()) / 1.5 - 1; }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
