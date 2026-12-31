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
// Badan aula: lima pasang pilar utuh, balkon lantai dua di kedua sisi, jendela kaca tinggi, atap runcing. Satu lubang di atap.
const PIERS = [-9, 11, 31, 51, 71, 94, 107], DECK = 34, BAYS = PIERS.slice(1).map((z, i) => [PIERS[i], z]);
for (const q of [-1, 1]) {
  const X = q * 38, W = q * 68;
  for (const z of PIERS.slice(1, 6)) { box(M.trim, X, 1.6, z, 13, 3.6, 13); box(M.trim, X, 4.2, z, 11, 2, 11); stand(M.wall, X, z, 7, 134, 7, 0); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stand(M.wall, X + i * 3.5, z + j * 3.5, 2.6, 134, 2.6, 0, { tone: 1.1 }); for (const y of [30, 60, 98, 132]) box(M.trim, X, y, z, 11, 1.8, 11, { solid: false }); }
  for (const [i, [z0, z1]] of BAYS.entries()) { const d = z1 - z0, z = (z0 + z1) / 2, g = d - 7, last = i === 5, door = i === 4;
    // sisi dalam: lengkung di bawah balkon, lengkung tinggi di atasnya, dinding sampai atap
    if (!last) { for (const [y, h, t, w] of [[20, 9.5, 2.2, 5], [92, 17, 2.6, 5]]) arc(M.trim, (u) => [X, y + h * Math.sin(u * Math.PI) ** 0.8, z0 + 3.5 + g * u], 10, w, t); for (const s of [0, 1]) box(M.wall, X, 28, z0 + 3.5 + (s ? g - 1.4 : 1.4), 4, 9, 2.8, { solid: false }); }
    box(M.wall, X, 122, z, 5, 24, d, { solid: false }); box(M.trim, X, 111, z, 6.4, 1.4, d, { solid: false });
    // balkon: lantai, pagar, balok
    box(M.trim, q * 47.2, DECK - 1, z, 11.8, 2, d); if (z1 <= 11 || z0 >= 71) box(M.trim, q * 59, DECK - 1, z, 12, 2, d); box(M.wall, q * 53, DECK - 3, z1, 30, 3, 3, { solid: false });
    box(M.trim, q * 41.8, DECK + 2.2, z, 0.9, 0.5, d); for (let k = 1; k < d / 2; k++) box(M.trim, q * 41.8, DECK + 1, z0 + k * 2, 0.5, 2, 0.5, { solid: false });
    // dinding luar: jendela kaca setinggi 68 di atas balkon; ruas kelima punya gerbang di bawahnya
    if (last) box(M.wall, W, 58, z, 6, 120, d + 6); else { box(M.wall, W, door ? 35 : 19.5, z, 6, door ? 13 : 44, g + 1); box(M.trim, W, 41.8, z, 7.4, 1.2, g, { solid: false }); if (door) arc(M.trim, (u) => [W, 21 + 8 * Math.sin(u * Math.PI), z0 + 3.5 + g * u], 9, 7.4, 2.2);
      arc(M.trim, (u) => [W, 96 + 13 * Math.sin(u * Math.PI) ** 0.8, z0 + 3.5 + g * u], 10, 7, 2.2); box(M.wall, W, 116, z, 6, 9, d, { solid: false }); for (const s of [0, 1]) box(M.wall, W, 107, z0 + 3.5 + (s ? g - 1.3 : 1.3), 5, 14, 2.6, { solid: false });
      box(M.trim, W, 74, z, 1.6, 66, 1, { solid: false }); for (const y of [62, 82]) box(M.trim, W, y, z, 1.4, 0.8, g, { solid: false });
      out.quads.push({ mat: M.glass, n: [-q, 0, 0], p: [[z0 + 3, 42], [z1 - 3, 42], [z1 - 3, 111], [z0 + 3, 111]].map(([v, y]) => [W, y, v]) }); }
  }
  for (const z of PIERS.slice(0, 6)) { stand(M.wall, W, z, 9, 124, 7, 0); box(M.trim, W, 1.4, z, 11, 3, 9.4); stand(M.wall, q * 76, z, 9, 74, 5, -2, { tone: 0.9 }); box(M.trim, q * 76, 74, z, 10.4, 1.8, 6.4, { solid: false }); stand(M.trim, W, z, 4, 138, 4, 0, { solid: false }); }
  box(M.wall, W, 58, -13, 6, 120, 8);
  // tangga ke balkon, menempel di dinding luar: naik dari selatan ke utara
  for (let i = 0; i < 57; i++) box(M.trim, q * 57.6, (i + 1) * (DECK / 57) - 1.6, 63.6 - i * 0.93, 8, 3.2, 1, { tone: 0.94 + (i % 2) * 0.08 });
  box(M.trim, q * 57.6, DECK - 1, 10.6, 9, 2, 1.4); box(M.trim, q * 53.2, DECK + 2.2, 38, 0.6, 0.5, 52); for (let k = 0; k < 18; k++) box(M.trim, q * 53.2, DECK + 1, 13 + k * 3, 0.5, 2, 0.5, { solid: false }); box(M.trim, q * 58.5, DECK + 1.4, 71.4, 11, 2.6, 0.7);
  // atap sisi dan atap luar
  box(M.roof, q * 61, 127, 47, 30, 1.6, 126, { rot: [0, 0, -q * 0.6], solid: false });
  for (const [z, d] of [[17, 68], [89, 36]]) box(M.roof, q * 27.5, 169, z, 90, 2, d, { rot: [0, 0, -q * 0.914], solid: false }); if (q < 0) box(M.roof, q * 27.5, 169, 61, 90, 2, 20, { rot: [0, 0, 0.914], solid: false });
  for (const [z, h, y] of [[11, 46, 92], [51, 52, 92], [94, 46, 92]]) box(M.cloth, q * 33.8, y - h / 2, z, 0.3, h, 5, { solid: false }); // kain panjang di pilar
  for (const z of [21, 61]) { const x = q * 19, y = 44; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; box(M.iron, x + Math.cos(a) * 5, y, z + Math.sin(a) * 5, 0.6, 0.9, 3.4, { rot: [0, -a, 0], solid: false }); if (i % 5 === 0) fire(x + Math.cos(a) * 5, y + 0.6, z + Math.sin(a) * 5, 1.5); } box(M.iron, x, y + 57, z, 0.35, 114, 0.35, { solid: false }); for (const a of [0, 1.57]) box(M.iron, x, y, z, 10, 0.4, 0.4, { rot: [0, a, 0], solid: false }); }
  for (const z of [1, 82]) brazier(q * 44.4, z, DECK, 1); for (const z of [51, 94]) brazier(q * 29, z, 0, 1.5); brazier(q * 51, 69, 0, 1.2);
  for (const [z, y] of [[56, 13], [36, 25], [14, 39]]) { box(M.iron, q * 63.4, y, z, 1.6, 0.5, 1.4, { solid: false }); fire(q * 63, y + 0.4, z, 1); } // obor di dinding tangga
}
// Atap runcing: rusuk di tiap pilar, bidang batu di antaranya, balok puncak
const N = 11, vault = (u) => { const t = u * Math.PI; return [-38 * Math.cos(t), 134 + 42 * Math.sin(t) ** 0.85]; };
for (const z of PIERS) arc(M.trim, (u) => [...vault(u), z], 16, 4, 4.6);
for (const [i, [z0, z1]] of BAYS.entries()) { const z = (z0 + z1) / 2, d = z1 - z0; for (let k = 0; k < N; k++) { if (i === 3 && (k === 7 || k === 8)) continue; const a = vault(k / N), b = vault((k + 1) / N); box(M.wall, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1.6, z, Math.hypot(a[0] - b[0], a[1] - b[1]) + 1, 1.6, d, { rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], solid: false, tone: 0.9 }); }
  for (const s of [-1, 1]) { const p = (u) => [...vault(u), s > 0 ? z0 + d * u : z1 - d * u]; for (let k = 0; k < 14; k++) { const a = p(k / 14), b = p((k + 1) / 14), h = Math.hypot(b[0] - a[0], b[2] - a[2]), l = Math.hypot(h, b[1] - a[1]); box(M.trim, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.4, (a[2] + b[2]) / 2, l * 1.06, 2, 1.8, { rot: [0, -Math.atan2(b[2] - a[2], b[0] - a[0]), Math.atan2(b[1] - a[1], h)], solid: false }); } } }
box(M.trim, 0, 175, 49, 3, 3, 118, { solid: false }); box(M.wall, 0, 170, RZ, 84, 16, 3.4); box(M.wall, 0, 162, 109, 76, 44, 5);
for (const [y, w] of [[186, 46], [196, 24]]) { box(M.wall, 0, y, RZ, w, 12, 3.4); box(M.wall, 0, y, 109, w, 12, 5); }
for (let i = 0; i < 16; i++) box(M.trim, 0, -0.03, -1 + i * 6.8, 0.5, 0.1, 6.2, { solid: false });
rubble(46, () => [20 + (rnd() - 0.5) * 26, 61 + (rnd() - 0.5) * 24], (k) => 0.25 + k ** 3 * 3.4); // jatuhan dari lubang atap
box(M.wall, 24, 2, 60, 7, 6, 13, { rot: [0.2, 0.6, 0.3] });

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
