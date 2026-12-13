/**
 * Small seeded random number generator (mulberry32).
 * The same seed always gives the same sequence, so the village looks identical on every load.
 * @param {number} seed
 * @returns {() => number} function returning a float in [0, 1)
 */
export function createRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stable pseudo-random value for a grid cell. Used for small details like grass speckles.
 * @returns {number} float in [0, 1)
 */
export function hashCell(col, row, salt = 0) {
  let h = Math.imul(col, 374761393) + Math.imul(row, 668265263) + Math.imul(salt, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
