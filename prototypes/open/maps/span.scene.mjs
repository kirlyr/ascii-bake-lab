// The Broken Span: jembatan dua tingkat buatan raksasa, jalan kota di tingkat bawah, dan tempat di sekitar jurang. Hanya dipakai saat menyusun mesh.
import * as THREE from 'three';
import { kit } from '../bake.mjs';
import { PATHS, axis, half, land } from './span.map.mjs';

const PI = Math.PI, GAP = [-9, 13]; // bagian jalan yang hilang, diseberangi titian tali
const PIERS = [-104, -64, -24, 28, 68, 108], SIDE = 27; // pasangan pilar di kiri dan kanan jalan
const TOP = 104; // tinggi tengah jalan atas; lantainya 4 unit di atas ini
const CLIMB = -64; // pilar selatan yang ditempeli tangga
export function build() {
  const { M, box, fire, rnd, out } = kit(land, 77), scene = (out.scene = new THREE.Scene()), LIT = 25;
  const range = (a, b) => a + rnd() * (b - a), no = { solid: false };
  /** Tabung atau kerucut: jari-jari atas, bawah, tinggi. */
  const round = (mat, x, y, z, r1, r0, h, sides, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, sides)); m.position.set(x, y, z); m.rotation.set(...(o.rot ?? [0, 0, 0])); m.userData = { mat, solid: o.solid ?? true, tone: o.tone ?? 1 }; scene.add(m); };
  const stand = (x, z, r = 1.5) => Math.min(land(x, z), land(x - r, z), land(x + r, z), land(x, z - r), land(x, z + r));
  /** Tiang jalan: lentera dan lonceng kecil terbungkus kain. */
  const post = (x, z, y = land(x, z), q = 1) => { box(M.wood, x, y + 1.7, z, 0.18, 3.4, 0.18); box(M.wood, x + q * 0.3, y + 3.3, z, 1.5, 0.14, 0.14, no); round(M.cloth, x + q * 0.85, y + 2.8, z, 0.06, 0.32, 0.7, 7, no); box(M.iron, x - q * 0.35, y + 2.95, z, 0.3, 0.42, 0.3, no); fire(x - q * 0.35, y + 2.75, z, 0.45); };
  /** Tiang batu para pembuat, utuh dari keempat sisi: alas, badan bertakik, kepala. */
  const pylon = (x, z, h, lean = 0, yaw = 0.1) => {
    const y = stand(x, z, 3); box(M.trim, x, y + 0.2, z, 5.6, 2.4, 5.6, { rot: [0, yaw, 0] }); box(M.wall, x, y + h / 2, z, 3.6, h, 3.6, { rot: [0, yaw, lean] });
    for (const a of [0, 1, 2, 3]) { const t = yaw + (a * PI) / 2; box(M.trim, x + Math.sin(t) * 1.86, y + h * 0.46, z + Math.cos(t) * 1.86, 1.1, h * 0.66, 0.3, { rot: [0, t, 0], tone: 0.62, solid: false }); }
    if (lean === 0) box(M.trim, x, y + h + 0.5, z, 4.4, 1, 4.4, { rot: [0, yaw, 0] });
  };
  /** Lengkungan batu setengah lingkaran. along 'x' = membentang searah jembatan, 'z' = melintang di atas jalan. from..to = bagian yang utuh (0..1). */
  const arch = (along, x, y, z, r, thick, deep, n, from = 0, to = 1, o = {}) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (t < from || t > to) continue; const a = t * PI, c = -Math.cos(a) * (r + thick / 2), h = Math.sin(a) * (r + thick / 2) * (o.rise ?? 1), l = ((r + thick) * PI) / n + 0.3; if (along === 'x') box(M.wall, x + c, y + h, z, thick, l, deep, { rot: [0, 0, PI - a], ...no, tone: 0.95 + (i % 2) * 0.1, ...o }); else box(M.wall, x, y + h, z + c, deep, l, thick, { rot: [a - PI, 0, 0], ...no, tone: 0.95 + (i % 2) * 0.1, ...o }); } };

  // --- Pilar: dari dasar jurang sampai menghilang di awan.
  for (const [i, x] of PIERS.entries()) for (const s of [-1, 1]) {
    const z = SIDE * s, low = Math.min(...[-8, 8].flatMap((a) => [-8, 8].map((b) => land(x + a, z + b)))) - 3, h = 198;
    box(M.wall, x, (low + h) / 2, z, 13, h - low, 13, no); out.solids.push({ c: [x, (low + h) / 2, z], h: [7.5, (h - low) / 2, 7.5] });
    for (const [dx, dz] of [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2]]) box(M.trim, x + dx, (low + h) / 2, z + dz, 4.6, h - low, 4.6, no); // rusuk sudut
    const foot = Math.max(low + 3, land(x, z)); box(M.trim, x, foot - 1, z, 21, 9, 21); box(M.trim, x, foot + 5, z, 17.5, 5, 17.5);
    for (const y of [36, 78, 124]) { box(M.trim, x, y, z, 17, 3, 17, no); box(M.trim, x, y + 2.4, z, 18.6, 1.8, 18.6, no); }
    for (const [y, g] of [[46, 22], [84, 14], [132, 22]]) for (const a of [-1, 1]) { box(M.iron, x, y + g / 2, z + a * 6.6, 3.2, g, 0.3, { ...no, tone: 0.25 }); box(M.iron, x + a * 6.6, y + g / 2, z, 0.3, g, 3.2, { ...no, tone: 0.25 }); } // celah tinggi
  }
  // --- Tingkat atas: lengkungan memanjang dan melintang, lalu jalan yang patah di tengah.
  for (let i = 0; i < PIERS.length; i++) {
    const x = PIERS[i]; arch('z', x, 58, 0, 20, 5, 9, 15); box(M.wall, x, 90, 0, 9, 9, 42, no); // lengkungan di atas jalan
    if (i === PIERS.length - 1) break; const x1 = PIERS[i + 1], mid = (x + x1) / 2, r = (x1 - x) / 2 - 7, broken = i === 2;
    for (const s of [-1, 1]) if (!broken) arch('x', mid, 78, SIDE * s, r, 4.5, 9, 13); else { arch('x', mid, 76, SIDE * s, r, 4.5, 9, 15, 0, s > 0 ? 0.36 : 0.24); arch('x', mid, 76, SIDE * s, r, 4.5, 9, 15, s > 0 ? 0.8 : 0.7, 1); }
  }
  const deck = (a, b, z0, z1, o = {}) => box(M.wall, (a + b) / 2, TOP, (z0 + z1) / 2, b - a, 8, z1 - z0, o);
  deck(-116, -14, -33, 33); deck(20, 120, -33, 33); for (const [a, b, c, d] of [[-14, -5, -33, -12], [-14, -9, 2, 20], [-14, 1, 24, 33], [11, 20, 14, 33], [15, 20, -20, 4], [5, 20, -33, -26]]) deck(a, b, c, d, { tone: 0.9 });
  for (const [a, b] of [[-116, -14], [20, 120]]) for (const s of [-1, 1]) { for (const [c, d] of s > 0 && a < CLIMB ? [[a, CLIMB - 13.4], [CLIMB - 9.2, b]] : [[a, b]]) { box(M.trim, (c + d) / 2, TOP + 5.1, s * 32, d - c, 2.8, 2.2); box(M.trim, (c + d) / 2, TOP + 6.7, s * 32, d - c, 0.5, 2.8, no); } box(M.trim, (a + b) / 2, TOP - 5, s * 33, b - a, 2.4, 3, no); }
  // Rantai raksasa yang menahan dua ujung yang patah.
  for (const z of [-22, 10]) for (let i = 0; i < 19; i++) { const t = (i + 0.5) / 19, x = -20 + t * 44, y = TOP - 5 - Math.sin(t * PI) * 19, k = -Math.cos(t * PI) * 1.0; for (const q of [-1, 1]) if (i % 2) box(M.iron, x, y, z + q * 0.9, 3.4, 0.6, 0.6, { rot: [0, 0, k], ...no, tone: 0.8 }); else box(M.iron, x, y + q * 0.9, z, 3.4, 0.6, 0.6, { rot: [0, 0, k], ...no, tone: 0.8 }); }

  // --- Tingkat bawah: jalan selebar 36 unit di atas lengkungan besar.
  for (const [a, b] of [[-60, GAP[0]], [GAP[1], 64]]) { box(M.wall, (a + b) / 2, -4.1, 0, b - a, 8, 37); box(M.path, (a + b) / 2, 0, 0, b - a, 0.24, 35); for (const s of [-1, 1]) box(M.trim, (a + b) / 2, -8.6, s * 18, b - a, 1.6, 2.4, no); }
  for (const [x0, x1] of [[-112, -60], [64, 116]]) box(M.path, (x0 + x1) / 2, -0.05, 0, x1 - x0, 0.34, 32);
  for (const [a, b] of [[-64, -24], [28, 68]]) for (const z of [-13, 0, 13]) arch('x', (a + b) / 2, -30, z, 15, 5, 7, 11);
  for (const x of [-24, 28]) { const y = land(x, 0) - 3; box(M.wall, x, (y - 8) / 2, 0, 11, -8 - y, 42); } // dinding di antara sepasang pilar
  // Tepi patah: balok bertingkat dan bongkahan yang jatuh ke dasar.
  for (const [x, z, w, d, y] of [[-8, -12, 3, 8, -5.2], [-7.4, 6, 4, 7, -6.4], [11.6, -4, 4, 9, -5.6], [12, 11, 3, 8, -4.6]]) box(M.wall, x, y, z, w, 5, d, { ...no, tone: 0.9 });
  for (const [x, z, k, a, b] of [[-6, 6, 13, 0.3, 0.5], [12, -9, 10, -0.35, 1.1], [4, 30, 8, 0.2, 0.2], [-12, -30, 9, 0.5, 0.8]]) { const y = land(x, z); box(M.wall, x, y + k * 0.25, z, k * 1.6, k * 0.8, k, { rot: [a, b, 0.2] }); }
  // Pagar jalan, terbuka di tepi yang patah.
  for (const s of [-1, 1]) for (const [a, b] of [[-56, GAP[0]], [GAP[1], 60]]) { box(M.trim, (a + b) / 2, 1, s * 17.6, b - a, 2, 1.2); for (let x = a + 3; x < b; x += 6) box(M.trim, x, 1.7, s * 17.6, 1.4, 3.4, 1.7, no); }
  for (const x of [GAP[0] - 0.4, GAP[1] + 0.4]) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = s * (3.2 + i * 2.6); box(M.wood, x, 0.85, z, 0.22, 1.7, 0.22, no); if (i < 5) box(M.wood, x, 1.35, z + s * 1.3, 0.12, 0.14, 2.6, no); }
  for (const x of [GAP[0] - 0.4, GAP[1] + 0.4]) for (const s of [-1, 1]) out.solids.push({ c: [x, 0.9, s * 10], h: [0.2, 0.9, 7.2] });
  // Titian papan dan tali
  const [X0, X1] = GAP, N = 46, sag = (t) => -0.02 - Math.sin(t * PI) * 1.8;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, x = X0 + t * (X1 - X0), r = -Math.cos(t * PI) * 0.25, torn = i === 17 || i === 31; box(M.wood, x, sag(t), torn ? 0.35 : 0, 0.4, 0.14, torn ? 1.7 : 2.9, { rot: [0, (rnd() - 0.5) * 0.1, r], tone: 1.2, solid: false });
    for (const z of [-1.55, 1.55]) { box(M.wood, x, sag(t) + 1.15, z, 0.54, 0.08, 0.08, { rot: [0, 0, r], tone: 1.3, solid: false }); if (i % 6 === 2) box(M.wood, x, sag(t) + 0.55, z, 0.08, 1.15, 0.08, no); }
  }
  // Lantai dan pagar titian: 12 ruas rapat tanpa celah papan
  for (let i = 0; i < 12; i++) { const a = X0 - 0.3 + ((X1 - X0 + 0.6) * i) / 12, b = X0 - 0.3 + ((X1 - X0 + 0.6) * (i + 1)) / 12, y = (x) => sag(Math.max(0, Math.min(1, (x - X0) / (X1 - X0)))), k = Math.atan2(y(b) - y(a), b - a), c = [(a + b) / 2, (y(a) + y(b)) / 2, 0], l = Math.hypot(b - a, y(b) - y(a)) / 2 + 0.05; out.solids.push({ c, h: [l, 0.08, 1.7], rot: [0, 0, k] }); for (const z of [-1.7, 1.7]) out.solids.push({ c: [c[0], c[1] + 0.8, z], h: [l, 0.8, 0.08], rot: [0, 0, k] }); }
  for (const x of [X0 - 0.3, X1 + 0.3]) for (const z of [-1.75, 1.75]) box(M.wood, x, 0.9, z, 0.28, 2.1, 0.28);

  // --- Kota kecil di jalan: rumah menempel di kaki pilar dan pagar, muka menghadap ke tengah jalan.
  /** Rumah kayu dan batu. s = sisi jalan (-1 utara, 1 selatan). */
  const house = (x, s, w, d, h, floors = 1, y0 = 0) => {
    const z = s * (16.6 - d / 2), f = z - (s * d) / 2, y = y0; box(M.wall, x, y + h / 2, z, w, h, d, { tone: 1.05 }); for (const q of [-1, 1]) box(M.wood, x + q * (w / 2 - 0.1), y + h / 2, f - s * 0.05, 0.35, h, 0.35, no); box(M.wood, x, y + h * 0.52, f - s * 0.05, w, 0.3, 0.35, no);
    const p = 0.72, l = d / 2 / Math.cos(p) + 0.7; for (const q of [-1, 1]) { box(M.roof, x, y + h + Math.tan(p) * d * 0.25 + 0.1, z + q * d * 0.25, w + 0.9, 0.28, l, { rot: [q * p, 0, 0], ...no }); box(M.snow, x, y + h + Math.tan(p) * d * 0.25 + 0.36, z + q * d * 0.25, w + 0.7, 0.24, l - 0.3, { rot: [q * p, 0, 0], ...no, tone: 0.56 }); }
    for (const q of [-1, 1]) box(M.wall, x + q * (w / 2 - 0.25), y + h + d * 0.17, z, 0.5, d * 0.36, d * 0.5, no);
    out.solids.push({ c: [x, y + h + d * 0.2, z], h: [w / 2 + 0.4, d * 0.2, d / 2] }); // atap menahan kamera
    box(M.wood, x - w * 0.22, y + 1.5, f - s * 0.08, 1.7, 3, 0.2, { ...no, tone: 0.7 }); for (let k = 0; k < floors; k++) for (const q of k ? [-0.24, 0.24] : [0.24]) { box(LIT, x + w * q, y + 2.1 + k * 3.2, f - s * 0.1, 1.2, 1.3, 0.16, no); box(M.wood, x + w * q, y + 2.1 + k * 3.2, f - s * 0.2, 0.12, 1.4, 0.1, no); box(M.wood, x + w * q, y + 1.35 + k * 3.2, f - s * 0.25, 1.6, 0.16, 0.4, no); }
    box(M.wall, x + w * 0.3, y + h + d * 0.4, z + s * d * 0.2, 1, 3, 1, no);
  };
  for (const [x, s, w, d, h, n] of [[-52, 1, 7, 6, 6.6, 2], [-44.5, 1, 6.4, 5, 4.2, 1], [-52, -1, 8, 5.6, 4.4, 1], [-43, -1, 7, 6.4, 7, 2], [-35.6, -1, 5.6, 5, 4.2, 1], [-14.5, 1, 6, 5, 4.2, 1], [18.5, -1, 6.4, 5.6, 6.8, 2], [40, 1, 7.4, 6, 4.4, 1], [47.6, 1, 6, 6, 7, 2], [54.6, 1, 6.4, 5, 4.2, 1], [42, -1, 6, 5, 4.2, 1], [52, -1, 8, 6.4, 7.2, 2]]) house(x, s, w, d, h, n);
  /** Lapak pasar dengan atap kain. */
  const stall = (x, z, yaw, tone = 1) => { const c = Math.cos(yaw), q = Math.sin(yaw), put = (mat, a, y, b, w, h, d, o = {}) => box(mat, x + a * c + b * q, y, z - a * q + b * c, w, h, d, { ...no, ...o, rot: [o.tilt ?? 0, yaw, 0] }); for (const a of [-1.6, 1.6]) for (const b of [-1, 1]) put(M.wood, a, b > 0 ? 1.25 : 1.5, b, 0.14, b > 0 ? 2.5 : 3, 0.14); put(M.cloth, 0, 2.85, 0, 3.8, 0.1, 2.7, { tilt: 0.22, tone }); out.solids.push({ c: [x, 2.95, z], h: [1.9, 0.25, 1.35], rot: [0, yaw, 0] }); put(M.wood, 0, 0.95, 0.4, 3.2, 0.14, 1.1, { solid: true }); for (let i = 0; i < 5; i++) put(i % 2 ? M.wood : M.cloth, -1.2 + i * 0.6, 1.2, 0.4 + range(-0.2, 0.2), 0.42, 0.4, 0.42, { tone: range(0.8, 1.5) }); };
  for (const [x, z, a, t] of [[-29, 8.6, PI, 1], [-33.6, 9.4, PI + 0.1, 1.5], [-19, -9.4, 0, 1.3], [-26, -9, 0.06, 0.8], [24, 9.2, PI, 1.4], [29.4, 9, PI - 0.08, 0.9], [33, -9.4, 0, 1.2], [-76, 9.5, PI, 1.2], [78, -9.5, 0, 1]]) stall(x, z, a, t);
  for (const [x, z] of [[-48, 8.4], [-38, -8], [-15, 7.6], [18, -7.6], [38, 8], [46, -8.2], [-80, -8.6], [-100, 8.6], [82, 8.6], [102, -8.6]]) post(x, z, 0.12, z > 0 ? 1 : -1);
  // Tali jemuran dan bendera kecil dari pilar ke pilar, jauh di atas kepala.
  for (const x of [-46, 40, -12, 20]) for (let i = 0; i < 17; i++) { const t = (i + 0.5) / 17, z = -20 + t * 40, y = 15 - Math.sin(t * PI) * 3; box(M.wood, x, y, z, 0.07, 0.07, 2.45, { rot: [-Math.cos(t * PI) * -0.23, 0, 0], ...no }); if (i % 2) box(M.cloth, x, y - 0.6, z, 0.06, 1.1, 0.8, { ...no, tone: 0.7 + (i % 3) * 0.4 }); }
  // Rumah gantung dan tangga tali di muka dalam pilar: orang tinggal di sisi bangunan yang bukan untuk mereka.
  for (const [x, s, n] of [[-24, 1, 5], [28, -1, 6], [-64, -1, 4], [68, 1, 5]]) { const f = s * 18.4; for (let i = 0; i < n; i++) { const y = 7 + i * 6, q = i % 2 ? 1 : -1; box(M.wood, x, y + 0.1, f, 13, 0.24, 2.2, no); box(M.wood, x, y + 1.2, f - s, 13, 0.12, 0.12, no); for (const a of [-6, -2, 2, 6]) { box(M.wood, x + a, y + 0.6, f - s, 0.12, 1.2, 0.12, no); box(M.wood, x + a, y - 0.9, f + s * 0.1, 0.16, 2.6, 0.16, { rot: [s * 0.8, 0, 0], ...no }); } for (const e of [-0.35, 0.35]) box(M.wood, x - q * 5.6 + e, y - 2.9, f - s * 1.05, 0.09, 6, 0.09, { ...no, tone: 1.2 }); for (let k = 0; k < 9; k++) box(M.wood, x - q * 5.6, y - 5.6 + k * 0.65, f - s * 1.05, 0.7, 0.08, 0.08, { ...no, tone: 1.2 }); if (i % 2 === 0) { box(M.wood, x - q * 3.4, y + 1.8, f + s * 0.4, 4, 3.4, 1.8, { ...no, tone: 1.2 }); box(M.roof, x - q * 3.4, y + 3.8, f + s * 0.1, 4.6, 0.25, 2.8, { rot: [-s * 0.3, 0, 0], ...no }); box(LIT, x - q * 3.4, y + 2, f - s * 0.55, 1.1, 1.2, 0.12, no); } else box(LIT, x + q * 2.5, y + 2, s * 20.4, 1.2, 1.8, 0.2, no); } }
  for (const x of PIERS) for (const s of [-1, 1]) for (let i = 0; i < 7; i++) if (rnd() < 0.55) box(LIT, x + range(-4, 4), range(12, 34) + (i > 4 ? 30 : 0), s * SIDE + (rnd() < 0.5 ? 1 : -1) * 6.7, 0.9, 1.5, 0.3, no); // jendela kecil yang menyala

  // --- Tangga kayu di muka luar pilar barat daya: 18 ruas dari tanah sampai jalan atas. Tabrakannya papan miring yang rapat; kamera menembusnya.
  { const x0 = CLIMB, Z = [39.2, 41.6], N = 18, y0 = land(x0 - 8, 40), rise = (TOP + 4 - y0) / N, L = 6.6, k = Math.atan2(rise, 2 * L), W = 2.1;
    for (let i = 0; i < N; i++) {
      const y = y0 + i * rise, z = Z[i % 2], q = i % 2 ? -1 : 1; // ruas genap naik ke timur, ganjil ke barat
      for (let j = 0; j < 17; j++) { const t = (j + 0.5) / 17; box(M.wood, x0 + q * (t * 2 - 1) * L, y + t * rise - 0.02, z, 0.7, 0.14, W, { ...no, tone: 1.05 + (j % 3) * 0.1 }); }
      out.solids.push({ c: [x0, y + rise / 2 - 0.1, z], h: [L / Math.cos(k) + 0.1, 0.1, W / 2 + 0.15], rot: [0, 0, q * k], ghost: true });
      for (const e of [-1, 1]) box(M.wood, x0, y + rise / 2 - 0.25, z + e * (W / 2), (2 * L) / Math.cos(k), 0.3, 0.14, { rot: [0, 0, q * k], ...no });
      const rail = z + (i % 2 ? 1 : -1) * (W / 2); box(M.wood, x0, y + rise / 2 + 1.05, rail, (2 * L) / Math.cos(k), 0.1, 0.1, { rot: [0, 0, q * k], tone: 1.25, ...no }); for (let j = 0; j < 5; j++) { const t = j / 4; box(M.wood, x0 + q * (t * 2 - 1) * L, y + t * rise + 0.5, rail, 0.12, 1.1, 0.12, no); }
      const ex = x0 + q * (L + 1.3), ey = y + rise; box(M.wood, ex, ey - 0.12, 40.4, 2.8, 0.2, 4.8, { ...no, tone: 1.15 }); out.solids.push({ c: [ex, ey - 0.12, 40.4], h: [1.4, 0.1, 2.4], ghost: true });
      box(M.wood, ex + q * 1.35, ey + 1.05, 40.4, 0.1, 0.1, 4.8, { ...no, tone: 1.25 }); for (const b of [38.1, 40.4, 42.7]) box(M.wood, ex + q * 1.35, ey + 0.5, b, 0.12, 1.1, 0.12, no); box(M.wood, ex, ey + 1.05, 42.75, 2.8, 0.1, 0.1, { ...no, tone: 1.25 });
      box(M.wood, x0 + q * 6.6, ey - 0.4, 37.6, 0.34, 0.34, 7, no); box(M.wood, x0 + q * 6.6, ey - 2, 37.4, 0.26, 0.26, 7, { rot: [-0.55, 0, 0], ...no }); // balok penyangga dari pilar
      if (i % 4 === 1 && i < N - 1) { box(M.iron, ex + q * 1.1, ey + 2.2, 42.4, 0.3, 0.42, 0.3, no); box(M.wood, ex + q * 1.35, ey + 1.5, 42.7, 0.14, 2.6, 0.14, no); fire(ex + q * 1.1, ey + 2, 42.4, 0.45); }
    }
    for (const a of [-8.8, 8.8]) for (const b of [38.1, 42.7]) box(M.wood, x0 + a, (y0 + TOP) / 2 + 1, b, 0.36, TOP + 4 - y0, 0.36, no);
    const q = -1, ex = x0 + q * (L + 1.3); box(M.wood, ex - 3.4, TOP + 3.88, 40.4, 4.2, 0.2, 4.8, no); out.solids.push({ c: [ex - 3.4, TOP + 3.88, 40.4], h: [2.2, 0.1, 2.4], ghost: true }); // serambi di puncak tangga
    box(M.wood, ex - 3.4, TOP + 3.88, 35.4, 3.6, 0.2, 6, no); out.solids.push({ c: [ex - 3.4, TOP + 3.88, 35.4], h: [1.8, 0.1, 3.2], ghost: true });
    for (const e of [-1.8, 1.8]) box(M.wood, ex - 3.4 + e, TOP + 4.95, 35.6, 0.12, 0.12, 4.6, { ...no, tone: 1.25 });
    post(x0 - 5.5, 46.2, land(x0 - 5.5, 46.2)); }
  // Jalan atas: sunyi, bersalju, dengan api penjaga di dekat bagian yang patah.
  { const y = TOP + 4; for (const x of [-94, -52, 48, 88]) for (const s of [-1, 1]) { box(M.trim, x, y + 1, s * 15, 3.4, 2, 3.4); box(M.wall, x, y + 7, s * 15, 1.8, 11, 1.8); box(M.trim, x, y + 12.7, s * 15, 2.8, 0.8, 2.8, no); }
    round(M.cloth, -29, y + 1.7, 7, 0.05, 2.5, 3.6, 5, { rot: [0, 0.4, 0] }); fire(-24, y + 0.2, 3, 0.9); for (let i = 0; i < 6; i++) box(M.wood, -24 + Math.cos(i) * 0.3, y + 0.12, 3 + Math.sin(i) * 0.3, 1, 0.16, 0.16, { rot: [0, i * 1.05, 0.15], ...no }); box(M.wood, -24.5, y + 0.35, 6.2, 2.6, 0.5, 0.6); box(M.wood, -27.5, y + 0.5, 0.5, 1, 1, 1, { rot: [0, 0.4, 0] }); post(-18, -8, y); post(-76, 26, y);
    for (let i = 0; i < 46; i++) { const x = i % 2 ? range(-112, -20) : range(26, 116), z = range(-29, 29), a = range(0.3, 1.5); if (Math.hypot(x + 25, z - 4) < 8 || PIERS.some((p) => Math.abs(x - p) < 10 && Math.abs(z) > 17) || (Math.abs(x + 76) < 6 && z > 16)) continue; if (i % 3) round(M.snow, x, y - 0.1, z, a * 0.7, a * 2.2, a * 0.5, 7, { ...no, tone: 0.56 }); else box(M.wall, x, y + a * 0.3, z, a * 1.4, a, a, { rot: [rnd() * 0.5, rnd() * 3, rnd() * 0.5], solid: a > 0.6 }); } }

  // --- Tempat di sekitarnya
  { const x0 = -8, z0 = -14, y = land(x0, z0); post(x0 + 2.2, z0 + 1.4); for (const [x, z, k] of [[x0, z0 - 2, 1.5], [x0 - 3.4, z0 + 0.5, 1.2]]) round(M.cloth, x, land(x, z) + 1.1 * k, z, 0.05, 1.6 * k, 2.3 * k, 4, { rot: [0, 0.7, 0] }); box(M.wood, x0 + 4, y + 0.3, z0 - 1.6, 1.8, 0.6, 0.6, { rot: [0, 0.6, 0] }); }
  { const x = -78, z = -58, y = Math.max(land(x, z), stand(x, z, 6) + 0.6); for (const [dx, dz, w, h, d] of [[0, -5, 12, 6, 1.2], [-5.4, 0, 1.2, 7, 9], [5.4, 0, 1.2, 4.4, 9], [-3.9, 5, 4.2, 5.6, 1.2], [3.9, 5, 4.2, 3.4, 1.2]]) box(M.wall, x + dx, y + h / 2 - 0.6, z + dz, w, h, d); box(M.trim, x - 0.6, y + 5.4, z + 5, 4, 0.9, 1.4); box(M.trim, x, y - 0.35, z, 13.6, 1, 12); box(M.trim, x, y - 0.5, z + 7.2, 4, 0.7, 2.6); for (const i of [1, 2]) box(M.trim, x, y - 0.65 - i * 0.48, z + 8.1 + i * 0.9, 4, 1, 1); /* anak tangga ke pintu */ post(x - 3.6, z - 3, y + 0.15); }
  for (const [x, z, h, l] of [[-62, 78, 15, 0], [-36, 118, 18, 0], [-66, 116, 12, 0.03], [80, 62, 14, 0], [66, -92, 15, 0], [30, -122, 11, 0.05], [-96, -70, 12, 0.04], [92, 80, 11, 0]]) pylon(x, z, h, l, rnd());
  for (const [x, z] of [[-76, 50], [-60, 88], [-53, 122], [74, -50], [54, -88], [47, -122]]) post(x, z);
  // Tongkat penanda jalan salju: bergantian di kedua sisi jejak kaki, dengan kain merah supaya terlihat saat badai.
  const poles = (pts) => { for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 9)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, s = (i + k) % 2 ? 2.7 : -2.7, x = ax + (bx - ax) * t + ((bz - az) / l) * s, z = az + (bz - az) * t - ((bx - ax) / l) * s, y = land(x, z); box(M.wood, x, y + 1.1, z, 0.16, 2.8, 0.16, { rot: [(rnd() - 0.5) * 0.16, 0, (rnd() - 0.5) * 0.16], solid: false }); box(M.cloth, x, y + 2.1, z, 0.26, 0.42, 0.26, no); } } };
  PATHS.forEach(poles);
  for (let i = 0; i < 170; i++) { const z = (rnd() - 0.5) * 232, foot = i % 3 !== 0, x = foot ? axis(z) + (rnd() < 0.5 ? -1 : 1) * (half(z) - 9 + rnd() * 5) : (rnd() - 0.5) * 232, a = 0.3 + rnd() ** 3 * (foot ? 3.6 : 1.8); if (Math.abs(z) < 22 && Math.abs(x) > 40) continue; if (Math.hypot(land(x + 1, z) - land(x - 1, z), land(x, z + 1) - land(x, z - 1)) > 2) continue; box(i % 4 ? M.wall : M.trim, x, land(x, z) + a * 0.25, z, a * 1.35, a * 0.9, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5], solid: a >= 0.55 }); }
  return out;
}
