// The Glass Nave: aula, badan depan, dan reruntuhan di sekelilingnya. Hanya dipakai saat menyusun mesh.
import { road } from '../world.mjs';
import { kit } from '../bake.mjs';
import { LAKE, ROSE, WATER, land } from './nave.map.mjs';
export function build() {
const { M, box, stand, fire, rnd, rubble: pile, out } = kit(land);
const brazier = (x, z, y0 = land(x, z), s = 1) => { box(M.trim, x, y0 + 0.4 * s, z, 1.9 * s, 0.8 * s, 1.9 * s); box(M.iron, x, y0 + 1.15 * s, z, 1.5 * s, 0.7 * s, 1.5 * s); box(M.iron, x, y0 + 1.35 * s, z, 1.9 * s, 0.3 * s, 1.9 * s); fire(x, y0 + 1.6 * s, z, s); };
const rubble = (n, at, size) => { const from = out.boxes.length; pile(n, at, size, (i) => (i % 3 ? M.wall : M.trim)); out.boxes.push(...out.boxes.splice(from).filter((b) => road(b.c[0], b.c[2]) > Math.max(...b.h))); }; // batu tidak menutupi jalan
// --- Aula raksasa: jendela di utara (z -16,7), lima ruas pilar, dinding samping berjendela tinggi, muka selatan (z 108-126) ---
const { k: RK, cy: CY, z: RZ } = ROSE, R = RK * 4.7;
const arc = (mat, f, n, w, t, o = {}) => { for (let i = 0; i < n; i++) { const a = f(i / n), b = f((i + 1) / n), l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), flat = Math.abs(a[2] - b[2]) < 0.01; box(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, flat ? l * 1.08 : w, t, flat ? w : l * 1.08, { solid: false, rot: flat ? [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] : [-Math.atan2(b[1] - a[1], b[2] - a[2]), 0, 0], ...o }); } };
box(M.rose, 0, 78, RZ, 150, 172, 3.4);
for (const [x, w, h] of [[-70, 20, 204], [70, 20, 96]]) { stand(M.wall, x, RZ, w, h, 12, 0); box(M.trim, x, 1, RZ, w + 3, 3, 15); for (const y of [44, 88, 132, 176]) if (y < h) box(M.trim, x, y, RZ, w + 1.6, 1.8, 13.6, { solid: false }); }
for (const [x, w, h] of [[-52, 16, 34], [-36, 14, 22], [-22, 12, 27], [-8, 14, 16], [6, 12, 9]]) box(M.wall, x, 164 + h / 2, RZ, w, h, 3.4);
for (let i = 0; i < 120; i++) { const a = ((i + 0.5) / 120) * Math.PI * 2; if (a > 0.36 && a < 1.34) continue; for (const [q, w, d] of [[2, 3.6, 3], [6.4, 2.2, 2]]) for (const s of [-1, 1]) box(M.trim, Math.cos(a) * (R + q), CY + Math.sin(a) * (R + q), RZ + s * (1.7 + d / 2), w, (R + q) * 0.054, d, { rot: [0, 0, a], tone: 1.15, solid: false }); }
for (const q of [-1, 1]) for (const [z, t] of [[-34, 0.52], [-34, 0.52]].slice(q > 0 ? 1 : 0, 1)) { stand(M.wall, q * 62, z - 22, 9, 96, 12, -2); arc(M.wall, (u) => [q * 62, 88 + 44 * Math.sin(u * 1.5), z - 18 + 24 * (1 - Math.cos(u * 1.5)) * 0.9], 8, 6, 5); }
// Altar: undakan selebar jendela, di kakinya orang masih menyalakan api kecil
for (let i = 0; i < 9; i++) box(M.trim, 0, (9 - i) * 0.18 - 1, -9.5 + i * 1.5, 74 + i * 3.4, (9 - i) * 0.36 + 2, 1.6, { tone: 0.95 }); box(M.trim, 0, 1.12, -12.6, 74, 4.3, 5);
for (const q of [-1, 1]) { brazier(q * 30, 9, 0, 1.9); brazier(q * 12, 9, 0, 1.2); }
// Pilar: gugus empat batang di atas alas yang lebih tinggi dari tokoh. h = tinggi yang masih berdiri.
const PILLARS = [[8, 136, 58], [31, 136, 136], [54, 136, 92], [77, 74, 136], [100, 128, 136]];
for (const [z, west, east] of PILLARS) for (const [q, h] of [[-1, west], [1, east]]) { const x = q * 38; box(M.trim, x, 1.6, z, 15, 3.6, 15); box(M.trim, x, 4.2, z, 12.6, 2, 12.6); stand(M.wall, x, z, 7.4, h, 7.4, 0);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stand(M.wall, x + a * 3.7, z + b * 3.7, 3, h - (h < 130 ? rnd() * 16 : 0), 3, 0, { tone: 1.08 }); for (const y of [40, 80, 118]) if (y < h - 4) box(M.trim, x, y, z, 11.8, 1.8, 11.8, { solid: false }); if (h > 130) box(M.trim, x, h, z, 14, 4, 14, { solid: false }); }
// Rusuk atap yang tersisa: lengkung runcing dari pilar ke pilar, sebagian putus di tengah
const rib = (z, q, to) => arc(M.trim, (u) => { const t = u * to * 1.571; return [q * 38 * Math.cos(t), 134 + 42 * Math.sin(t), z]; }, Math.round(11 * to), 4.4, 5);
for (const [z, a, b] of [[8, 0.62, 0], [31, 1, 1], [54, 0.5, 0], [77, 0, 0.44], [100, 1, 1]]) { if (a) rib(z, -1, a); if (b) rib(z, 1, b); }
for (const [q, a, b] of [[-1, 8, 31], [-1, 31, 54], [1, 77, 100]]) arc(M.wall, (u) => [q * 38, 112 + 20 * Math.sin(u * Math.PI), a + (b - a) * u], 10, 5, 5);
// Dinding samping: satu jendela tinggi per ruas, dua ruas runtuh sampai tanah menjadi jalan masuk dari barat dan timur
const bay = (x, z, d, h, open) => { const q = Math.sign(x); stand(M.wall, x, z, 9, h, 7, 0); box(M.trim, x, 1.4, z, 11, 3, 9.4); stand(M.wall, x + q * 8, z, 8, h * 0.62, 5, -2, { tone: 0.9 }); box(M.trim, x, h * 0.62, z, 10.4, 1.8, 8.4, { solid: false });
  if (open === 0) return; box(M.wall, x, 7, z + d / 2, 6, 17, d - 7); box(M.trim, x, 15.8, z + d / 2, 7.6, 1.4, d - 7, { solid: false }); if (h > 88) { arc(M.trim, (u) => [x, 74 + 11 * Math.sin(u * Math.PI), z + 3.5 + (d - 7) * u], 8, 5, 2.4); box(M.wall, x, h - 5 - open, z + d / 2, 6, 14, d - 6, { solid: false }); } box(M.trim, x, 44, z + d / 2, 1.2, 58, 1.2, { solid: false }); };
for (const [z, h, open] of [[-9, 126, 2], [14, 126, 1], [37, 104, 3], [60, 92, 0], [97, 118, 1]]) bay(-68, z, z === 97 ? 14 : 23, h, open);
for (const [z, h, open] of [[-9, 92, 2], [14, 58, 1], [37, 34, 1], [60, 70, 1], [71, 74, 0], [101, 110, 1]]) bay(68, z, z === 60 ? 11 : z === 101 ? 10 : 23, h, open);
for (let i = 0; i < 16; i++) { box(M.trim, 0, -0.03, -1 + i * 6.8, 0.5, 0.1, 6.2, { solid: false }); }
// Kain panjang di pilar barat
for (const [z, h, y] of [[31, 62, 108], [100, 48, 104], [8, 40, 112]]) box(M.cloth, -33.6, y - h / 2, z, 0.3, h, 5.4, { solid: false });
rubble(150, () => [42 + (rnd() - 0.5) * 50, 6 + rnd() * 56], (k) => 0.3 + k ** 3 * 6); rubble(90, () => [-66 + (rnd() - 0.5) * 34, 60 + rnd() * 34], (k) => 0.3 + k ** 3 * 5); rubble(60, () => [(rnd() - 0.5) * 60, 30 + rnd() * 60], (k) => 0.2 + k ** 4 * 2.6);
{ const y = 3.4; box(M.wall, 40, y, 43, 7.4, 7.4, 30, { rot: [0.05, 0.35, 0.05] }); box(M.wall, 47, y + 1, 66, 7.4, 26, 7.4, { rot: [1.35, 0.3, 0.1] }); box(M.trim, 24, 2.4, 60, 14, 4, 14, { rot: [0.24, 0.7, 0.15] }); } // potongan pilar yang rebah

// --- Muka selatan: dua menara, gerbang celah setinggi 70, dan dua penjaga batu ---
for (const q of [-1, 1]) { const L = q < 0;
  stand(M.wall, q * 23, 117, 26, L ? 168 : 146, 20, -2); stand(M.wall, q * 50, 118, 30, L ? 222 : 128, 24, -2, { tone: 0.96 }); stand(M.wall, q * 74, 119, 20, L ? 112 : 84, 22, -2, { tone: 0.92 }); stand(M.wall, q * 90, 120, 13, L ? 52 : 34, 20, -2, { tone: 0.88 });
  for (const y of [30, 74, 120, 164]) { if (y < (L ? 222 : 128)) box(M.trim, q * 50, y, 118, 32, 2.4, 26, { solid: false }); if (y < 146) box(M.trim, q * 23, y, 117, 27, 2, 22, { solid: false }); }
  for (const a of [-9, 0, 9]) box(M.iron, q * 50 + a, L ? 138 : 98, 130.3, 3, 40, 0.8, { solid: false, tone: 0.4 }); for (const a of [-6, 6]) box(M.iron, q * 23 + a, 96, 127.3, 2.6, 34, 0.8, { solid: false, tone: 0.4 });
  // penjaga: sosok berjubah yang duduk, kepala yang kanan sudah jatuh
  const x = q * 31, z = 137; box(M.trim, x, 1, z, 19, 8, 17); box(M.wall, x, 14, z - 1, 15, 20, 12); box(M.wall, x, 12, z + 6, 13, 14, 6); for (const s of [-1, 1]) { box(M.wall, x + s * 3.8, 10, z + 7, 5, 12, 7); box(M.wall, x + s * 8.4, 25, z + 1.5, 3.6, 14, 6, { rot: [-0.35, 0, s * 0.12] }); } box(M.wall, x, 30, z - 2.5, 14, 22, 9, { rot: [-0.05, 0, 0] }); box(M.trim, x, 41, z - 2.5, 17, 4, 10);
  if (L) { box(M.wall, x, 48, z - 1.8, 7.4, 11, 8); box(M.trim, x, 49, z - 2.6, 10, 15, 8, { tone: 0.8 }); } else box(M.wall, 44, 2.4, 149, 8, 11, 8, { rot: [1.2, 0.5, 0.4] });
  brazier(q * 12, 139, -2, 2.6); brazier(q * 60, 136, -2, 2.6); }
box(M.wall, 0, 108, 117, 22, 72, 16, { tone: 0.8 }); arc(M.trim, (u) => [-10 + 20 * u, 66 + 9 * Math.sin(u * Math.PI), 126.6], 9, 2, 3); box(M.wall, -7.4, 33, 121, 5.2, 72, 2, { rot: [0, 0.5, 0], tone: 0.75 }); // daun pintu yang masih menggantung
for (let i = 0; i < 6; i++) box(M.trim, 0, -2 + (6 - i) * 0.17 - 1, 128.6 + i * 1.3, 40 + i * 2, (6 - i) * 0.34 + 2, 1.5); box(M.trim, 0, -1, 127, 40, 2, 3);
rubble(90, () => [62 + (rnd() - 0.5) * 60, 128 + rnd() * 20], (k) => 0.4 + k ** 2 * 3.6);
box(M.path, 0, -2.0, 151, 15, 0.16, 34, { solid: false });

// --- Barat: saluran air patah --- Timur: cincin batu yang jatuh --- Tenggara: lingkaran batu --- Timur laut: tangga --- Barat laut: menara miring ---
for (let i = 1; i < 7; i++) { const x = -70 - i * 13, z = 12 + i * 3.4, y = land(x, z), h = [26, 26, 26, 11, 25, 26, 17][i]; box(M.wall, x, h / 2 + Math.min(y, -2) - 1, z, 5, h + 4, 7, { tone: 0.92 }); box(M.trim, x, y + 0.6, z, 6.4, 1.8, 8.4); if (h > 20) box(M.trim, x, h - 1, z, 6, 1.2, 8); if ([0, 1, 4].includes(i)) box(M.wall, x - 6.5, h + 1.4, z + 1.7, 19, 4.6, 7, { rot: [0, 0.256, i === 4 ? 0.03 : 0] }); }
box(M.wall, -114, land(-114, 32) + 1.6, 32, 12, 5, 6, { rot: [0.1, 0.5, 0.2] });
for (let i = 0; i < 52; i++) { const a = ((i + 0.5) / 52) * Math.PI * 2; if (Math.sin(a) < -0.45 || (a > 0.7 && a < 1.15)) continue; const y = 5 + Math.sin(a) * 17, q = Math.cos(a) * 17, lean = 0.22, t = 0.9; box(M.wall, 99 + Math.cos(t) * q + Math.sin(t) * y * lean, y, 14 - Math.sin(t) * q + Math.cos(t) * y * lean, 3, 2.15, 3.6, { rot: [0, t, a], tone: 0.9 + rnd() * 0.15 }); }
rubble(34, () => [99 + (rnd() - 0.5) * 34, 14 + (rnd() - 0.5) * 30], (k) => 0.4 + k * k * 2.8);
for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2, x = 118 + Math.cos(a) * 13, z = 84 + Math.sin(a) * 13, h = [11, 13, 5, 12, 14, 10, 3, 12, 13][i]; stand(M.wall, x, z, 4.2, h, 2, land(x, z), { rot: [0, Math.PI / 2 - a, 0] }); } brazier(118, 84, undefined, 1.4);
{ const x = 74, y = -2.4; for (let i = 0; i < 24; i++) box(M.trim, x, y + (i + 1) * 0.29 - 3, -48 - i * 1.15, 13, (i + 1) * 0.58 + 6, 1.2, { tone: 0.9 + (i % 2) * 0.08 }); const top = y + 24 * 0.58; box(M.wall, x, top / 2 - 3, -84, 20, top + 6, 18.4); for (const q of [-1, 1]) { box(M.wall, x + q * 7.5, top + 8, -90, 3, 16, 3); box(M.wall, x + q * 8.2, top - 4, -61, 3, top + 4, 27, { tone: 0.92 }); } box(M.trim, x, top + 16.6, -90, 20, 1.6, 4); brazier(x, -86, top, 1.3); }
for (const [x, z, w, h, r] of [[-82, -62, 11, 38, 0.13], [-104, -44, 9, 27, -0.1], [-62, -84, 8, 21, 0.2]]) { box(M.wall, x, land(x, z) + h / 2 - 4, z, w, h, w, { rot: [r * 0.6, r * 4, r] }); box(M.trim, x, land(x, z) + 0.6, z, w + 3, 2.4, w + 3, { rot: [0, r * 4, 0] }); }
// --- Barat daya: kemah ---
for (const [x, z, a] of [[-108, 84, 0.4], [-117, 91, 1.7], [-104, 95, 2.7]]) { const y = land(x, z); for (const q of [-1, 1]) box(M.cloth, x + Math.cos(a) * q * 1.05, y + 1.2, z - Math.sin(a) * q * 1.05, 0.14, 3.3, 4.4, { rot: [0, a, q * 0.72] }); } brazier(-110, 90, undefined, 0.8);
for (let i = 0; i < 6; i++) { const x = -78 - i * 6, z = 80 - i * 4 + (i % 2), y = land(x, z); box(M.wood, x, y + 1.6, z, 0.18, 3.6, 0.18); box(M.wood, x + 0.3, y + 3.3, z, 0.8, 0.12, 0.12, { solid: false }); if (i % 2) fire(x + 0.6, y + 2.7, z, 0.45); }
rubble(230, () => { let x, z; do { const a = rnd() * 6.283, r = 30 + Math.sqrt(rnd()) * 118; x = Math.cos(a) * r; z = Math.sin(a) * r; } while ((Math.abs(x) < 100 && z > -24 && z < 150) || Math.hypot((x - LAKE[0]) / LAKE[2], (z - LAKE[1]) / LAKE[3]) < 1 || (Math.abs(x) < 9 && z > 50)); return [x, z]; }, (k) => 0.3 + k ** 4 * 4.4);

{ const [x, z, a, b] = LAKE; out.quads.push({ mat: M.water, n: [0, 1, 0], p: [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([p, q]) => [x + p * a * 1.2, WATER, z + q * b * 1.2]) }); }
out.quads.push({ mat: M.glass, n: [0, 0, 1], p: [[-75, 6], [75, 6], [75, 163], [-75, 163]].map(([x, y]) => [x, y, RZ]) });
return out;
}
