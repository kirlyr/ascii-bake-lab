// The Glass Nave: aula, badan depan, dan reruntuhan di sekelilingnya. Hanya dipakai saat menyusun mesh.
import { road } from '../world.mjs';
import { kit } from '../bake.mjs';
import { LAKE, WATER, land } from './nave.map.mjs';
export function build() {
const { M, box, stand, fire, rnd, rubble: pile, out } = kit(land);
const brazier = (x, z, y0 = land(x, z), s = 1) => { box(M.trim, x, y0 + 0.4 * s, z, 1.9 * s, 0.8 * s, 1.9 * s); box(M.iron, x, y0 + 1.15 * s, z, 1.5 * s, 0.7 * s, 1.5 * s); box(M.iron, x, y0 + 1.35 * s, z, 1.9 * s, 0.3 * s, 1.9 * s); fire(x, y0 + 1.6 * s, z, s); };
const rubble = (n, at, size) => { const from = out.boxes.length; pile(n, at, size, (i) => (i % 3 ? M.wall : M.trim)); out.boxes.push(...out.boxes.splice(from).filter((b) => road(b.c[0], b.c[2]) > Math.max(...b.h))); }; // batu tidak menutupi jalan
// --- Aula: dinding jendela di utara (z -16), dua dinding samping yang runtuh dan bisa dimasuki, dinding depan di selatan (z 24) ---
box(M.rose, 0, 29, -16.7, 74, 66, 1.8);
for (const [x, w, h] of [[-42.5, 11, 78], [42.5, 11, 41]]) stand(M.wall, x, -16.7, w, h, 3, 0);
for (const [x, w, h] of [[-31, 12, 24], [-20, 10, 19], [-9, 12, 21], [2, 10, 11], [11, 8, 4]]) box(M.wall, x, 62 + h / 2, -16.7, w, h, 1.8);
const R = 20, CY = 21.4;
for (let i = 0; i < 96; i++) { const a = ((i + 0.5) / 96) * Math.PI * 2, u = a > Math.PI * 2 ? a - Math.PI * 2 : a; if (u > 0.36 && u < 1.34) continue; for (const [q, w, d] of [[1, 1.5, 1.1], [3.1, 0.9, 0.7]]) for (const s of [-1, 1]) box(M.trim, Math.cos(a) * (R + q * 0.8), CY + Math.sin(a) * (R + q * 0.8), -16.7 + s * (0.9 + d / 2), w, (R + q) * 0.0672, d, { rot: [0, 0, a], tone: 1.15, solid: false }); }
for (let i = 0; i < 4; i++) box(M.trim, 0, (4 - i) * 0.15 - 0.3, -14.6 + i * 0.9, 30 + i * 1.6, (4 - i) * 0.3 + 0.6, 1.0, { tone: 0.95 });
brazier(-17.5, -8, 0, 1.15); brazier(19.5, -8, 0, 1.15);
[[-10, 29, 5], [-1, 37, 6]].forEach(([z, x, w], i) => { for (const q of [-1, 1]) { const h = i === 0 && q > 0 ? 14 : 74 - (q > 0 ? 28 : 0); stand(M.wall, q * x, z, w, h, w, 0); box(M.trim, q * x, 0.7, z, w + 1.4, 1.4, w + 1.4); for (const y of [16, 34, 56]) if (y < h) box(M.trim, q * x, y, z, w + 0.5, 0.8, w + 0.5, { solid: false }); } });
const side = (x, list) => { let z = -15.5; for (const [d, h, t = 4] of list) { if (h) { stand(M.wall, x, z + d / 2, t, h, d, 0, { tone: 0.95 }); box(M.trim, x, 0.8, z + d / 2, t + 1.2, 1.6, Math.max(1, d - 2)); } z += d; } };
side(-46, [[7, 72], [6, 61], [4, 34], [9, 0], [6, 47], [7, 60]]); side(46, [[6, 38], [5, 17], [8, 0], [5, 12], [7, 0], [8, 27]]);
for (const [x, w, h] of [[-8.5, 9, 66], [-17.5, 9, 58], [-27, 10, 61], [-36, 8, 40], [-43, 6, 52], [8.5, 9, 52], [17.5, 9, 34], [36, 9, 15], [43.5, 7, 26]]) stand(M.wall, x, 24, w, h, 3, 0);
box(M.wall, 0, 34, 24, 8, 44, 3); box(M.trim, 0, 11.7, 24, 9, 1.2, 4);
for (const z of [29.5, 34]) for (const q of [-1, 1]) stand(M.wall, q * 9.5, z, 9.5, q > 0 && z > 30 ? 9 : 38, 2.6, 0, { tone: 0.9 });
rubble(90, () => [22 + (rnd() - 0.5) * 24, -11 + rnd() * 16], (k) => 0.2 + k * k * 1.7); rubble(46, () => [46 + (rnd() - 0.5) * 22, -6 + rnd() * 26], (k) => 0.4 + k * k * 2.6); rubble(40, () => [-48 + (rnd() - 0.5) * 20, 3 + rnd() * 12], (k) => 0.3 + k * k * 1.6);
box(M.wall, 25, 1.4, -4, 7.5, 3.4, 3.6, { rot: [0.12, 0.35, 0.09] }); box(M.wall, 31, 1.2, 1, 4, 3, 3.2, { rot: [0.3, -0.35, 0.16] });

// --- Badan depan di selatan, dengan celah tinggi dan pintu kecil ---
for (const q of [-1, 1]) { const L = q < 0;
  stand(M.wall, q * 14.5, 47, 21, L ? 86 : 71, 22); stand(M.wall, q * 30, 50, 12, L ? 66 : 58, 24, -2, { tone: 0.95 }); stand(M.wall, q * 42, 52, 13, L ? 46 : 41, 24, -2, { tone: 0.92 }); stand(M.wall, q * 55, 54, 14, L ? 25 : 17, 24, -2, { tone: 0.88 });
  for (const s of [35.4, 58.4]) box(M.trim, q * 14.5, 22, s, 21.6, 1.6, 1.6); box(M.trim, q * 30, 22, 62.4, 12.6, 1.6, 1.6); box(M.trim, q * 30, 22, 37.6, 12.6, 1.6, 1.6);
  brazier(q * 6.5, 67.5, -2, 1.25); }
box(M.wall, 0, 43, 51, 8.2, 74, 10, { tone: 0.75 }); for (const q of [-1, 1]) box(M.wall, q * 3, 2, 51, 2.4, 9, 10, { tone: 0.8 }); box(M.trim, 0, 6.6, 56.3, 6, 0.9, 1.2);
for (let i = 0; i < 5; i++) box(M.trim, 0, -2 + (5 - i) * 0.2 - 0.4, 59.6 + i * 1.1, 22 + i * 2.4, (5 - i) * 0.4 + 0.8, 1.4);
box(M.trim, 0, -1.2, 58, 22, 2.4, 2.4); // teras: menutup celah antara anak tangga teratas dan pintu
[[8, 74, 7, 8], [13, 72.5, 4, 5], [17.5, 71.8, 5, 2.6], [27, 59.5, 5, 5], [33, 58.6, 4, 2.4], [38, 42, 4, 4], [45, 41.6, 5, 2]].forEach(([x, y, w, h]) => box(M.wall, x, y + h / 2 - 3, 48, w, h, 14));
[[33, 3, 72, 11, 6, 8, 0.3], [46, 2.6, 76, 8, 5, 7, -0.2], [24, 1.8, 75, 6, 4, 5, 0.5], [57, 2, 72, 7, 4, 6, 0.2]].forEach(([x, y, z, w, h, d, r]) => box(M.wall, x, land(x, z) + y - 0.6, z, w, h, d, { rot: [r * 0.5, r * 2, r * 0.7] }));
rubble(70, () => [41 + (rnd() - 0.5) * 48, 68 + rnd() * 22], (k) => 0.4 + k * k * 2.6);
box(M.path, 0, -2.0, 103, 9, 0.16, 82, { solid: false });
[[73, 15, 12], [86, 15, 15], [99, 5, 15], [112, 15, 3.5], [125, 9, 14]].forEach(([z, l, r]) => { for (const [q, h] of [[-1, l], [1, r]]) { const x = q * 11; box(M.trim, x, -1.6, z, 4.4, 1.6, 4.4); stand(M.wall, x, z, 3, h, 3, -1.2); } });
box(M.wall, -19, land(-19, 100) + 1.2, 100, 10, 3, 3, { rot: [0.05, 0.25, 0.04] }); box(M.wall, 19, land(19, 113) + 1.1, 113, 11, 3, 3, { rot: [0.03, -0.3, -0.03] });

// --- Barat: saluran air patah --- Timur: cincin batu yang jatuh --- Tenggara: lingkaran batu --- Timur laut: tangga --- Barat laut: menara miring ---
for (let i = 0; i < 7; i++) { const x = -70 - i * 13, z = 12 + i * 3.4, y = land(x, z), h = [26, 26, 26, 11, 25, 26, 17][i]; box(M.wall, x, h / 2 + Math.min(y, -2) - 1, z, 5, h + 4, 7, { tone: 0.92 }); box(M.trim, x, y + 0.6, z, 6.4, 1.8, 8.4); if (h > 20) box(M.trim, x, h - 1, z, 6, 1.2, 8); if ([0, 1, 4].includes(i)) box(M.wall, x - 6.5, h + 1.4, z + 1.7, 19, 4.6, 7, { rot: [0, 0.256, i === 4 ? 0.03 : 0] }); }
box(M.wall, -114, land(-114, 32) + 1.6, 32, 12, 5, 6, { rot: [0.1, 0.5, 0.2] });
for (let i = 0; i < 52; i++) { const a = ((i + 0.5) / 52) * Math.PI * 2; if (Math.sin(a) < -0.45 || (a > 0.7 && a < 1.15)) continue; const y = 5 + Math.sin(a) * 17, q = Math.cos(a) * 17, lean = 0.22, t = 0.9; box(M.wall, 99 + Math.cos(t) * q + Math.sin(t) * y * lean, y, 14 - Math.sin(t) * q + Math.cos(t) * y * lean, 3, 2.15, 3.6, { rot: [0, t, a], tone: 0.9 + rnd() * 0.15 }); }
rubble(34, () => [99 + (rnd() - 0.5) * 34, 14 + (rnd() - 0.5) * 30], (k) => 0.4 + k * k * 2.8);
for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2, x = 74 + Math.cos(a) * 13, z = 104 + Math.sin(a) * 13, h = [11, 13, 5, 12, 14, 10, 3, 12, 13][i]; stand(M.wall, x, z, 4.2, h, 2, land(x, z), { rot: [0, Math.PI / 2 - a, 0] }); } brazier(74, 104, undefined, 1.4);
{ const x = 74, y = -2.4; for (let i = 0; i < 24; i++) box(M.trim, x, y + (i + 1) * 0.29 - 3, -48 - i * 1.15, 13, (i + 1) * 0.58 + 6, 1.2, { tone: 0.9 + (i % 2) * 0.08 }); const top = y + 24 * 0.58; box(M.wall, x, top / 2 - 3, -84, 20, top + 6, 18.4); for (const q of [-1, 1]) { box(M.wall, x + q * 7.5, top + 8, -90, 3, 16, 3); box(M.wall, x + q * 8.2, top - 4, -61, 3, top + 4, 27, { tone: 0.92 }); } box(M.trim, x, top + 16.6, -90, 20, 1.6, 4); brazier(x, -86, top, 1.3); }
for (const [x, z, w, h, r] of [[-82, -62, 11, 38, 0.13], [-104, -44, 9, 27, -0.1], [-62, -84, 8, 21, 0.2]]) { box(M.wall, x, land(x, z) + h / 2 - 4, z, w, h, w, { rot: [r * 0.6, r * 4, r] }); box(M.trim, x, land(x, z) + 0.6, z, w + 3, 2.4, w + 3, { rot: [0, r * 4, 0] }); }
// --- Barat daya: kemah ---
for (const [x, z, a] of [[-62, 92, 0.4], [-71, 99, 1.7], [-58, 103, 2.7]]) { const y = land(x, z); for (const q of [-1, 1]) box(M.cloth, x + Math.cos(a) * q * 1.05, y + 1.2, z - Math.sin(a) * q * 1.05, 0.14, 3.3, 4.4, { rot: [0, a, q * 0.72] }); } brazier(-64, 98, undefined, 0.8);
for (let i = 0; i < 6; i++) { const x = -20 - i * 7.6, z = 88 + i * 1.6 + (i % 2), y = land(x, z); box(M.wood, x, y + 1.6, z, 0.18, 3.6, 0.18); box(M.wood, x + 0.3, y + 3.3, z, 0.8, 0.12, 0.12, { solid: false }); if (i % 2) fire(x + 0.6, y + 2.7, z, 0.45); }
rubble(230, () => { let x, z; do { const a = rnd() * 6.283, r = 30 + Math.sqrt(rnd()) * 118; x = Math.cos(a) * r; z = Math.sin(a) * r; } while ((Math.abs(x) < 63 && z > -24 && z < 70) || Math.hypot((x - LAKE[0]) / LAKE[2], (z - LAKE[1]) / LAKE[3]) < 1 || (Math.abs(x) < 9 && z > 50)); return [x, z]; }, (k) => 0.3 + k ** 4 * 4.4);

{ const [x, z, a, b] = LAKE; out.quads.push({ mat: M.water, n: [0, 1, 0], p: [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([p, q]) => [x + p * a * 1.2, WATER, z + q * b * 1.2]) }); }
out.quads.push({ mat: M.glass, n: [0, 0, 1], p: [[-36, -15], [36, -15], [36, 58], [-36, 58]].map(([x, y]) => [x, y, -16.7]) });
return out;
}
