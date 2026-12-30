// Wilayah tambahan ditemukan otomatis: tiap `regions/<nama>.region.mjs` (runtime, tanpa Three.js). Cara membuat: regions/README.md.
export const REGIONS = Object.entries(import.meta.glob('./*.region.mjs', { eager: true })).map(([path, m]) => ({ name: path.slice(2, -11), ...m.default }));
/** Batas jalan dari beberapa persegi [x0, z0, x1, z1] yang saling bertumpuk: titik terdekat di dalam gabungannya (langkah ≤ 0,3 unit, jadi tidak melompat antar jalan). */
export function lanes(rects) {
  return (p) => {
    let best = null, d = Infinity; for (const [x0, z0, x1, z1] of rects) { const x = Math.max(x0, Math.min(x1, p.x)), z = Math.max(z0, Math.min(z1, p.z)), e = Math.hypot(x - p.x, z - p.z); if (e < d) { d = e; best = { x, z }; } } return best;
  };
}
