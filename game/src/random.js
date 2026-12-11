// Seeded random numbers (mulberry32): the same seed builds the same mountain pass,
// which is what makes runs repeatable and screenshots deterministic.
export function mulberry32(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed >>> 0);
  return {
    next,
    /** Integer in [0, n). */
    int(n) {
      return Math.floor(next() * n);
    },
    /** True with probability p. */
    chance(p) {
      return next() < p;
    },
    /** A random element of arr. */
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    /** A new array with arr's elements shuffled. */
    shuffle(arr) {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}
