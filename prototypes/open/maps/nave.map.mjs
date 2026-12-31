// The Glass Nave: bentuk tanah (y = tinggi) dan data peta. Dipakai saat menyusun mesh dan saat bermain, tanpa Three.js.
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
export const WATER = -3.1, LAKE = [6, -92, 40, 27]; // tinggi air, danau (x, z, jari-jari)
export function land(x, z) {
  const r = Math.hypot(x, z), dx = Math.max(0, Math.abs(x) - 50), dz = z > 57 ? (z - 57) * 14 : Math.max(0, -21 - z), sd = Math.hypot(dx, dz);
  const road = Math.min(Math.abs(x), 60) + Math.max(0, 50 - z), wild = smooth(18, 62, sd) * (z > 40 ? smooth(9, 34, road) : 1);
  const hills = (vn(x * 0.022 + 9, z * 0.022 + 4) - 0.42) * 11 + (vn(x * 0.07, z * 0.07 + 30) - 0.5) * 2.2;
  const lake = Math.hypot((x - LAKE[0]) / LAKE[2], (z - LAKE[1]) / LAKE[3]);
  let y = -2 + 2 * smooth(17, 1, sd) + hills * wild + smooth(142, 185, r) * (8 + 22 * vn(x * 0.035, z * 0.035 + 7));
  y = y + (Math.min(y, -5.4) - y) * smooth(1.05, 0.72, lake); // cekungan danau
  if (lake < 1.7) y += (Math.max(WATER + 0.5, Math.min(y, -1.2)) - y) * smooth(1.7, 1.15, lake) * smooth(0.98, 1.1, lake);
  return y;
}
export default { title: 'The Glass Nave', edge: 158, land, start: { x: 0, z: 128, yaw: 180, pitch: -1 }, moon: [0.13, 0.66, -0.74], weather: 'none', places: [['aula', 0, -5], ['pintu selatan', 0, 56], ['celah dinding barat', -46, 4], ['celah dinding timur', 46, 0], ['puncak tangga', 74, -82], ['cincin batu', 99, 14], ['kemah', -62, 101]], dust: true, shaft: true };
