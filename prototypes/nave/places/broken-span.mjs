// The Broken Span, terbuka dari semua arah: jurang memanjang utara-selatan yang landai di kedua ujungnya, jembatan raksasa yang patah di tengahnya.
// Tiga cara menyeberang: titian tali, dasar jurang di bawah jembatan, atau memutari ujung jurang. x timur, z selatan, jembatan di z 0.
import { shapes, terrain, solid, vn, ridge, ss } from './solid.mjs';

const M = { path: 2, wall: 3, trim: 4, wood: 5, iron: 7, rock: 8, snow: 9, cloth: 15 };
export const SIZE = 256, DEEP = 44, name = 'The Broken Span';
/** Garis tengah jurang, setengah lebar, dan dalamnya. */
export const axis = (z) => 10 * Math.sin(z * 0.028) + 4 * Math.sin(z * 0.07);
const half = (z) => 26 + 3 * Math.sin(z * 0.05 + 1) + ss(50, 115, z) * 16, deep = (z) => DEEP * (1 - ss(14, 116, z)) * (1 - ss(-24, -116, z));
function height(x, z) {
  const d = Math.abs(x - axis(z)), w = half(z), rough = (ridge(x * 0.05, z * 0.06) - 0.6) * 8 * ss(5, 16, Math.abs(z)), e = ss(w - 6, w + 4, d + rough);
  const roll = (vn(x * 0.045 + 3, z * 0.045) - 0.5) * 5 + (vn(x * 0.16, z * 0.16) - 0.5) * 0.9, calm = ss(6, 20, Math.abs(z)) + ss(60, 80, Math.abs(x)); // datar di sekitar jembatan
  // Gunung hanya di utara, dengan celah ke Stillbell Peak di x 44. Arah lain terbuka.
  const pass = ss(7, 24, Math.abs(x - 44 - Math.sin(z * 0.06) * 4)), peak = ss(-62, -124, z) * pass * (14 + ridge(x * 0.022 + 5, z * 0.03) * 46) * ss(0, 26, d - 10), rise = ss(-30, -120, z) * 9;
  return -deep(z) * (1 - e) + (roll * Math.min(1, calm) + rise + peak) * (0.25 + 0.75 * e) + (1 - e) * (vn(x * 0.2, z * 0.2) - 0.5) * 0.8;
}
export const land = terrain(SIZE, 2, height);
/** Bahan tanah: salju di tempat landai, batu di tebing. */
export const cover = (x, z, up) => (up > 0.74 + (vn(x * 0.3, z * 0.3) - 0.5) * 0.16 ? M.snow : M.rock);

const S = shapes(77), { box, round, rnd, parts } = S;
export const lamps = [];
const stand = (x, z, r = 1.5) => Math.min(land.at(x, z), land.at(x - r, z), land.at(x + r, z), land.at(x, z - r), land.at(x, z + r));
/** Tiang jalan: lentera dan lonceng kecil terbungkus kain. */
const post = (x, z, y = land.at(x, z), q = 1) => { box(M.wood, x, y + 1.7, z, 0.18, 3.4, 0.18); box(M.wood, x + q * 0.3, y + 3.3, z, 1.5, 0.14, 0.14, { ghost: true }); round(M.cloth, x + q * 0.85, y + 2.8, z, 0.06, 0.32, 0.7, 7, { ghost: true }); box(M.iron, x - q * 0.35, y + 2.95, z, 0.3, 0.42, 0.3, { ghost: true }); lamps.push([x - q * 0.35, y + 2.95, z]); };
/** Tiang batu para pembuat, utuh dari keempat sisi: alas, badan bertakik, kepala. */
const pylon = (x, z, h, lean = 0, yaw = 0.1) => {
  const y = stand(x, z, 3); box(M.trim, x, y + 0.2, z, 5.6, 2.4, 5.6, { rot: [0, yaw, 0] }); box(M.wall, x, y + h / 2, z, 3.6, h, 3.6, { rot: [0, yaw, lean] });
  for (const a of [0, 1, 2, 3]) { const t = yaw + (a * Math.PI) / 2; box(M.trim, x + Math.sin(t) * 1.86, y + h * 0.46, z + Math.cos(t) * 1.86, 1.1, h * 0.66, 0.3, { rot: [0, t, 0], tone: 0.62, ghost: true }); }
  if (lean === 0) box(M.trim, x, y + h + 0.5, z, 4.4, 1, 4.4, { rot: [0, yaw, 0] });
};
// --- Jembatan: balok lurus di atas pilar, bagian tengahnya hilang.
export const GAP = [-9, 13];
for (const [x, h, tilt] of [[-17, 0, 0], [21, 0, 0], [2, -18, 0.03]]) {
  const foot = stand(x, 0, 4) - 2, top = h || -5.2; box(M.wall, x, (foot + top) / 2, 0, 5.4, top - foot, 8, { rot: [0, 0, tilt] }); box(M.trim, x, foot + 3, 0, 8, 4, 11);
  if (!h) { box(M.trim, x, -6, 0, 7.6, 1.6, 9.8); for (const z of [-4.3, 4.3]) box(M.trim, x, (foot + top) / 2 + 2, z, 2.2, (top - foot) * 0.8, 0.7, { tone: 0.8 }); }
}
for (const [x, w] of [[-56, 13], [-43, 12.8], [-30.4, 12], [-16.8, 15], [20, 13.6], [32.6, 11.4], [45, 13.2], [57.8, 12.2]]) {
  box(M.wall, x, -2.6, 0, w - 0.12, 5, 8.4, { tone: 0.95 + rnd() * 0.12 }); box(M.path, x, 0, 0, w - 0.1, 0.24, 6.6);
  for (const z of [-3.8, 3.8]) { const gone = Math.abs(x) > 40 && rnd() < 0.45; if (!gone) { box(M.trim, x, 0.55, z, w - 0.3, 1.1, 0.8); for (let k = -1; k < 2; k++) box(M.trim, x + k * w * 0.34, 0.85, z, 0.9, 1.7, 1.1, { tone: 1.12 }); } }
  for (const z of [-2.6, 0, 2.6]) box(M.trim, x, -5.4, z, w - 0.6, 0.7, 0.8, { tone: 0.7, ghost: true }); // rusuk, terlihat dari bawah
}
for (const [x, y, w, h, r] of [[-8.7, -3.4, 2.4, 3.2, -0.1], [-7.6, -4.6, 1.8, 1.4, -0.3], [12.4, -3.6, 2.4, 2.8, 0.12], [11.6, -4.7, 1.6, 1.4, 0.35]]) box(M.wall, x, y, 0, w, h, 7.4, { rot: [0, 0, r] });
for (const x of [-60, 61]) for (const z of [-7.4, 7.4]) pylon(x, z, x < 0 && z > 0 ? 9 : 17, x > 0 && z > 0 ? 0.05 : 0, 0);
// Bentang yang jatuh, tergeletak di dasar jurang
{ const y = land.at(-3, 14); box(M.wall, -5, y + 2, 15, 17, 5, 8.4, { rot: [0.12, 0.5, 0.14] }); box(M.path, -5.1, y + 4.55, 14.7, 16.6, 0.24, 6.6, { rot: [0.12, 0.5, 0.14] }); box(M.wall, 11, land.at(11, -13) + 1.6, -13, 11, 5, 8, { rot: [0.3, -0.4, -0.2] }); box(M.trim, 3, land.at(3, 24) + 0.6, 24, 7, 1.7, 1.2, { rot: [0, 1, 0.08] }); }
// Titian papan dan tali
const [X0, X1] = GAP, N = 46; export const sag = (t) => -0.02 - Math.sin(t * Math.PI) * 1.8;
for (let i = 0; i < N; i++) {
  const t = (i + 0.5) / N, x = X0 + t * (X1 - X0), r = -Math.cos(t * Math.PI) * 0.25; const torn = i === 17 || i === 31; box(M.wood, x, sag(t), torn ? 0.35 : 0, 0.4, 0.14, torn ? 1.4 : 2.2, { rot: [0, (rnd() - 0.5) * 0.1, r], tone: 1.2 });
  for (const z of [-1.15, 1.15]) { box(M.wood, x, sag(t) + 1.15, z, 0.54, 0.08, 0.08, { rot: [0, 0, r], tone: 1.3 }); if (i % 6 === 2) box(M.wood, x, sag(t) + 0.55, z, 0.08, 1.15, 0.08); }
}
for (const x of [X0 - 0.3, X1 + 0.3]) for (const z of [-1.4, 1.4]) box(M.wood, x, 0.9, z, 0.28, 2.1, 0.28);
post(-14, -2.6, 0.12); post(18, 2.6, 0.12, -1);
// --- Tempat di sekitarnya
// Perkemahan peziarah di kaki pilar barat, di dasar jurang
{ const x0 = -11, z0 = -9, y = land.at(x0, z0); post(x0 + 2.2, z0 + 1.4); for (const [x, z, k] of [[x0, z0 - 2, 1.5], [x0 - 3.4, z0 + 0.5, 1.2]]) round(M.cloth, x, land.at(x, z) + 1.1 * k, z, 0.05, 1.6 * k, 2.3 * k, 4, { rot: [0, 0.7, 0] }); box(M.wood, x0 + 4, y + 0.3, z0 - 1.6, 1.8, 0.6, 0.6, { rot: [0, 0.6, 0] }); }
// Rumah jaga tanpa atap di barat laut: empat dinding, satu pintu, bisa dimasuki
{ const x = -66, z = -44, y = stand(x, z, 6); for (const [dx, dz, w, h, d] of [[0, -5, 12, 6, 1.2], [-5.4, 0, 1.2, 7, 9], [5.4, 0, 1.2, 4.4, 9], [-3.9, 5, 4.2, 5.6, 1.2], [3.9, 5, 4.2, 3.4, 1.2]]) box(M.wall, x + dx, y + h / 2 - 0.6, z + dz, w, h, d); box(M.trim, x - 0.6, y + 5.4, z + 5, 4, 0.9, 1.4); box(M.trim, x, y - 0.35, z, 13.6, 1, 12); box(M.trim, x, y - 0.5, z + 7.2, 4, 0.7, 2.6); post(x - 3.6, z - 3, y + 0.15); }
// Tiang raksasa yang rebah di timur: tiga potong bulat, bisa dikelilingi
for (const [x, z, l, r] of [[74, 34, 13, 0.4], [85.5, 41, 8, 0.7], [66, 26.5, 4, 0.1]]) round(M.wall, x, land.at(x, z) + 1.7, z, 2.6, 2.6, l, 12, { rot: [0, -r, Math.PI / 2] });
box(M.trim, 60, stand(60, 20, 3) + 0.8, 20, 7, 3.2, 7, { rot: [0, 0.5, 0] });
// Undakan sisa di barat daya, bisa dinaiki sampai puncaknya
{ const x = -58, z = 52, y = stand(x, z, 7); for (let i = 0; i < 9; i++) box(M.trim, x, y - 0.15 + i * 0.185, z - i * 1.1, 9, 1 + i * 0.37, 1.2, { tone: i % 2 ? 1.05 : 1.25 }); box(M.wall, x, y + 1.35, z - 13.4, 11, 3.9, 8); pylon(x - 9, z - 12, 13, -0.04); }
for (const [x, z, h, l] of [[-34, -24, 14, 0.03], [46, -30, 18, -0.03], [-88, 12, 11, 0], [92, -18, 15, 0], [38, 58, 8, 0.07], [-30, 88, 12, -0.03], [34, -92, 13, 0], [55, -92, 9, 0.06], [-96, -70, 10, 0.04], [88, 84, 9, 0]]) pylon(x, z, h, l, rnd());
for (const [x, z] of [[-70, 4], [70, -4], [44, -46], [40, -72], [8, 70], [-14, 104], [-40, 34], [24, -22 - 40]]) post(x, z);
// Jalan batu yang hampir tertimbun: petunjuk, bukan batas
const slabs = (pts) => { for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 2.3), a = Math.atan2(bx - ax, bz - az); for (let i = 0; i < n; i++) { if (rnd() < 0.22) continue; const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, e = 0.9, px = (land.at(x + e, z) - land.at(x - e, z)) / (2 * e), pz = (land.at(x, z + e) - land.at(x, z - e)) / (2 * e); box(M.path, x + (rnd() - 0.5) * 0.6, land.at(x, z) + 0.02, z, 3.6 + rnd(), 0.3, 2, { rot: [Math.atan(pz * Math.cos(a) + px * Math.sin(a)), a + (rnd() - 0.5) * 0.2, 0], ghost: true }); } } };
slabs([[-124, 6], [-88, 3], [-63, 0]]); slabs([[64, 0], [90, 3], [124, -6]]); slabs([[66, -4], [56, -40], [46, -70], [44, -122]]); slabs([[-63, 4], [-58, 34], [-50, 124]]);
// Bongkahan: banyak di kaki tebing, jarang di dataran
for (let i = 0; i < 190; i++) { const z = (rnd() - 0.5) * 232, foot = i % 3 !== 0, x = foot ? axis(z) + (rnd() < 0.5 ? -1 : 1) * (half(z) - 9 + rnd() * 5) : (rnd() - 0.5) * 232, a = 0.3 + rnd() ** 3 * (foot ? 3 : 1.8); if (Math.abs(z) < 9 && Math.abs(x) > 24) continue; box(i % 4 ? M.wall : M.trim, x, land.at(x, z) + a * 0.25, z, a * 1.35, a * 0.9, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5], ghost: a < 0.55 }); }

export { parts };
export const body = solid(land, parts);
/** Arah masuk: letak tiba di tiap sisi peta. */
export const gates = { west: [-118, 6], east: [118, -5], south: [-51, 118], mouth: [axis(116), 116], north: [44, -116] };
