// Jalan ke utara (gambar contoh): undakan raksasa → jembatan patah → Stillbell Peak. Salju ditambahkan otomatis di bake.mjs (`north`).
import * as THREE from 'three';
import { M } from './scene.mjs';

const kit = (seed) => {
  const scene = new THREE.Scene(), cube = new THREE.BoxGeometry(1, 1, 1), rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (g, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.scale) m.scale.set(...o.scale); m.userData = { mat, shadow: o.shadow ?? true, tone: o.tone ?? 1 }; scene.add(m); return m; };
  const box = (mat, x, y, z, w, h, d, o = {}) => add(cube, mat, x, y, z, { ...o, scale: [w, h, d] });
  // Medan: y = f(x, z).
  const land = (f, x0, x1, z0, z1, step, o = {}) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.round((x1 - x0) / step), Math.round((z1 - z0) / step)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return add(g, M.rock, 0, 0, 0, o); };
  const rubble = (n, at, k = 1) => { for (let i = 0; i < n; i++) { const a = (0.2 + rnd() ** 2 * 1.5) * k, [x, y, z] = at(rnd, a); box(i % 3 ? M.wall : M.trim, x, y + a * 0.25, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); } };
  // Tiang jalan: lentera, dan lonceng kecil yang dibungkus kain supaya tidak berbunyi.
  const post = (x, y, z, q = 1) => { box(M.wood, x, y + 1.7, z, 0.17, 3.4, 0.17); box(M.wood, x + q * 0.35, y + 3.3, z, 1.3, 0.14, 0.14); add(new THREE.ConeGeometry(0.34, 0.75, 7), M.cloth, x + q * 0.8, y + 2.8, z, { shadow: false }); };
  const done = () => { scene.updateMatrixWorld(true); return { scene, colliders: [], drips: [[0, 0, -90]], boxes: [] }; };
  return { scene, add, box, rnd, land, rubble, post, done };
};
const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const ridge = (x, z) => { let s = 0, a = 0.5; for (let i = 0, k = 1; i < 5; i++, k *= 2.07, a *= 0.5) s += a * (1 - Math.abs(vn(x * k + i * 17, z * k + 5) * 2 - 1)); return s; };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const backdrop = (add) => add(new THREE.PlaneGeometry(400, 400), M.glow, 0, 40, -97, { shadow: false });
const RISE = 6, DEEP = 13, FACE = 4, TOP = 5; // tinggi, kedalaman, z muka undakan pertama, jumlah undakan
const STAIRS = [[-15, 1], [13, -1], [-10, 1], [11, -1], [-4, 1]]; // [x kaki tangga kecil, arah naik] tiap undakan
const POSTS = [[-17.6, 0, 8.2, 1], [15.8, 12, FACE - 26 + 3.4, -1], [14.6, 6, FACE - 13 + 3.2, -1]];
/** Peta 1: undakan para pembuat setinggi dua orang lebih, naik ke celah gunung; tangga kecil dipahat orang sesudahnya. */
export function steps() {
  const { add, box, rnd, land, rubble, post, done } = kit(21);
  land((x, z) => (vn(x * 0.13, z * 0.13) - 0.5) * 1.1 * ss(1.5, 6, Math.abs(x + 15 - Math.max(0, z - 8) * 0.25)) - 0.15, -92, 92, FACE - 6, 110, 0.9);
  // Lereng gunung yang mengapit undakan
  land((x, z) => { const half = 29 - ss(6, -62, z) * 11, d = Math.abs(x) - half + (ridge(x * 0.05, z * 0.09) - 0.6) * 9, up = ss(12, -8, z); return -6 + ss(-2, 5, d) * 6 + Math.max(0, d) * (0.35 + 0.95 * up) * (0.55 + ridge(x * 0.045 + 7, z * 0.045) * 0.85) + ss(14, -66, z) * ss(-1, 6, d) * 26 - (1 - ss(-2, 5, d)) * 6; }, -92, 92, -76, 22, 0.8);
  for (let i = 0; i < TOP; i++) {
    const face = FACE - DEEP * i, top = RISE * (i + 1), half = 31 - i * 2.3, [sx, q] = STAIRS[i];
    for (let x = -half - rnd() * 3; x < half; ) {
      const w = 7 + rnd() * 6, near = x - 2 < Math.max(sx, sx + q * 10) && x + w + 2 > Math.min(sx, sx + q * 10), out = near ? 0 : rnd() < 0.3 ? 1 : 0;
      const gone = !near && rnd() < 0.2, sink = near ? 0 : rnd() ** 2 * 1.8;
      box(M.wall, x + w / 2, gone ? top - 5.6 : top / 2 - sink / 2 - 2, face - DEEP / 2 - 8 + out - (gone ? 2.4 : 0), w - 0.16, gone ? 6 : top - sink + 4, DEEP + 16, { tone: 0.85 + rnd() * 0.3, rot: [0, near ? 0 : (rnd() - 0.5) * 0.04, near ? 0 : (rnd() - 0.5) * 0.035] });
      if (gone || out) for (let j = 0; j < 4; j++) { const a = 0.9 + rnd() * 2.2, bx = x + rnd() * w; if (POSTS.some(([px, , pz]) => Math.abs(bx - px) < 6 && Math.abs(face + 3 - pz) < 4)) continue; box(M.wall, bx, top - RISE + a * 0.3, face + 1.6 + rnd() * 3.4, a * 1.3, a, a, { rot: [rnd(), rnd() * 3, rnd()] }); }
      x += w;
    }
    // Tangga kecil menyamping di muka undakan, lalu jalur setapak ke tangga berikutnya
    const N = 20, y0 = RISE * i, next = STAIRS[i + 1]?.[0] ?? 0;
    for (let n = 0; n < N; n++) box(M.trim, sx + q * (n + 0.5) * 0.46, y0 + ((n + 1) * RISE) / N / 2, face + 1.05, 0.46, ((n + 1) * RISE) / N, 2.1, { tone: n % 2 ? 1.25 : 1.6 });
    const tx = sx + q * (N + 1.5) * 0.46, lo = Math.min(tx, next) - 1, hi = Math.max(tx, next) + 1; box(M.trim, tx, y0 + RISE / 2, face + 1.05, 1.4, RISE, 2.1, { tone: 1.2 });
    box(M.path, (lo + hi) / 2, top + 0.02, face - 5.5, hi - lo, 0.12, 2.6); box(M.path, tx, top + 0.02, face - 2, 2.2, 0.12, 5); box(M.path, next, top + 0.02, face - 9, 2.2, 0.12, 6);
  }
  for (let i = 0; i < 26; i++) box(M.path, -15 + i * i * 0.035 + (rnd() - 0.5) * 0.3, 0.02, 7 + i * 2.1, 4 + rnd(), 0.2, 2.05, { rot: [0, (rnd() - 0.5) * 0.12, 0] });
  for (const p of POSTS) post(...p);
  // Gapura polos di celah gunung: satu-satunya jalan ke peta berikutnya
  for (const [x, h, r] of [[-8.5, 15, 0], [8.5, 11, 0.02]]) { box(M.trim, x, RISE * TOP + 0.6, -62, 6.4, 1.4, 6.4); box(M.wall, x, RISE * TOP + h / 2, -62, 4.6, h, 5, { rot: [0, 0, r] }); }
  box(M.wall, -3.2, RISE * TOP + 13.4, -62, 7, 3.4, 5); box(M.wall, 4.6, RISE * TOP + 1.4, -57, 6, 2.6, 3.4, { rot: [0.1, 0.4, 0.2] });
  for (const [x, y, z, h, r] of [[-26, 0, 11, 14, 0.02], [27, 0, 13, 6, -0.06], [-24.5, 6, -4, 10, 0], [25, 6, -5, 15, 0.03], [-22, 12, -18, 13, -0.03], [21, 18, -31, 12, 0]]) { box(M.trim, x, y + 0.5, z, 5, 1, 5); box(M.wall, x, y + h / 2, z, 3.4, h, 3.4, { rot: [0, 0.1, r] }); }
  box(M.wall, 17, 1.6, 14, 11, 3.2, 3.4, { rot: [0.05, -0.3, 0.06] });
  rubble(60, (r) => { const i = Math.floor(r() * 5), x = (r() < 0.5 ? -1 : 1) * (15 + r() * 14); return [Math.abs(x) < 22 ? x * 1.35 : x, RISE * i, i ? FACE - DEEP * i + 1 + r() * 5 : 6 + r() * 20]; });
  backdrop(add);
  return done();
}
/** Peta 2: jurang yang memanjang ke utara, dilintasi jembatan raksasa yang patah. */
export function span() {
  const { add, box, rnd, land, rubble, post, done } = kit(77);
  const mid = (z) => 1 + Math.sin(z * 0.06 + 0.4) * 5 * ss(4, -30, z), wide = (z) => 25 - ss(-8, -70, z) * 11;
  const ground = (x, z) => { const d = Math.abs(x - mid(z)) + (ridge(x * 0.03 + 5, z * 0.1) - 0.6) * 12 * ss(-6, -20, z), e = ss(wide(z) - 5, wide(z) + 5 + ridge(x * 0.05, z * 0.07) * 3, d), far = ss(-8, -60, z); return -52 + e * 52 + e * far * (ridge(x * 0.055 + 2, z * 0.05) * 34 - 3) * ss(20, 60, d + 14) + e * (vn(x * 0.2, z * 0.2) - 0.5) * 1.2 * ss(4, 9, Math.abs(z)) + (1 - e) * far * 14; };
  land(ground, -92, 92, -72, 110, 0.8); backdrop(add);
  // Punggung gunung di ujung jurang; menara masih sangat kecil di puncaknya.
  const TX = 1, top = (x) => 24 * Math.exp(-Math.abs(x - TX) / 13) + 13 * Math.exp(-(((x + 34) / 14) ** 2)) + 17 * Math.exp(-(((x - 42) / 17) ** 2)) + ridge(x * 0.09, 3) * 11 * ss(0, 9, Math.abs(x - TX)) - 26;
  land((x, z) => top(x) - (z + 88) * 0.9 + (ridge(x * 0.11, z * 0.13) - 0.6) * 7, -92, 92, -88, -72, 0.6);
  const ty = top(TX) - 1; box(M.wall, TX - 0.52, ty + 2.2, -86, 0.7, 5.2, 1); box(M.wall, TX + 0.52, ty + 1.6, -86, 0.62, 3.9, 1, { rot: [0, 0, -0.03] }); box(M.trim, TX, ty - 0.2, -86, 2.4, 0.7, 2);
  // Jembatan: balok lurus di atas pilar, bagian tengahnya hilang.
  const pier = (x, h, r = 0) => { box(M.wall, x, -5 - h / 2, 0, 5.4, h, 8, { rot: [0, 0, r] }); box(M.trim, x, -6, 0, 7.4, 1.6, 9.6, { rot: [0, 0, r] }); };
  pier(-23, 60); pier(24, 60); box(M.wall, 1.5, -39, 0, 5.4, 40, 8, { rot: [0, 0, 0.03] }); box(M.wall, 2.6, -18.4, 0.6, 3, 3, 5, { rot: [0.2, 0.2, 0.5] });
  for (const [x, w] of [[-37, 16.8], [-23.2, 10.6], [-13.6, 8.4], [18.5, 9], [28, 9.6], [38.6, 11.4]]) { box(M.wall, x, -2.7, 0, w - 0.12, 5, 8.4, { tone: 0.95 + rnd() * 0.12 }); box(M.path, x, -0.12, 0, w - 0.1, 0.3, 6.6); for (const z of [-3.8, 3.8]) if (rnd() < 0.8 || z < 0) box(M.trim, x, 0.25, z, w - 0.3, 0.9, 0.8); }
  for (const [x, y, w, h, r] of [[-8.4, -3.4, 2.6, 3.4, -0.1], [-7.2, -4.4, 2, 1.6, -0.3], [-9, -0.9, 1.6, 1.7, -0.08], [13, -3.6, 2.6, 3, 0.12], [11.8, -4.4, 1.7, 1.5, 0.35], [13.7, -1, 1.4, 1.8, 0.05]]) box(M.wall, x, y, 0, w, h, 7.6, { rot: [0, 0, r] });
  box(M.wall, -9, -29, 3, 17, 5, 8, { rot: [0.1, 0.2, 0.75] }); box(M.wall, 12, -37, 5, 12, 5, 8, { rot: [0.2, -0.3, -0.4] });
  // Titian kayu dan tali di atas celah, buatan orang yang lewat sesudahnya
  const sag = (t) => -0.1 - Math.sin(t * Math.PI) * 1.9, X0 = -8.6, X1 = 13.2, N = 42;
  for (let i = 0; i < N; i++) { if (i === 17 || i === 30) continue; const t = (i + 0.5) / N; box(M.wood, X0 + t * (X1 - X0), sag(t), 1.6, 0.36, 0.13, 2.1, { rot: [0, (rnd() - 0.5) * 0.1, -Math.cos(t * Math.PI) * 0.25], tone: 1.2 }); }
  for (const z of [0.5, 2.7]) for (let i = 0; i < N; i++) { const t = (i + 0.5) / N; box(M.wood, X0 + t * (X1 - X0), sag(t) + 1.15, z, 0.56, 0.08, 0.08, { rot: [0, 0, -Math.cos(t * Math.PI) * 0.27], tone: 1.3 }); if (i % 6 === 2) box(M.wood, X0 + t * (X1 - X0), sag(t) + 0.55, z, 0.08, 1.15, 0.08); }
  for (const x of [X0 - 0.3, X1 + 0.3]) for (const z of [0.4, 2.8]) box(M.wood, x, 0.8, z, 0.26, 2, 0.26);
  post(-13.4, 0, -2.2); post(17.6, 0, -2.2, -1);
  for (let i = 0; i < 16; i++) box(M.path, -42 - Math.max(0, i - 2) * 0.5 + rnd() * 0.3, 0.05, 1 + i * 2.1, 5, 0.3, 2, { rot: [0, rnd() * 0.1, 0] });
  for (let i = 0; i < 22; i++) { const z = -4 - i * 2, x = 41 - Math.sin(i * 0.16) * 6; box(M.path, x, ground(x, z) + 0.12, z, 3.4, 0.5, 2, { rot: [0, rnd() * 0.12, 0] }); }
  for (const [x, z, h, r] of [[-33, -9, 14, 0.03], [34, -11, 19, -0.02], [-50, -13, 9, 0.05], [52, -8, 11, 0.02], [-36, 13, 7, -0.06]]) { const y = ground(x, z); box(M.trim, x, y + 0.4, z, 5, 1.4, 5); box(M.wall, x, y + h / 2, z, 3.4, h, 3.4, { rot: [0, 0.1, r] }); }
  rubble(60, (r) => { const x = (r() < 0.5 ? -1 : 1) * (31 + r() * 34), z = r() < 0.6 ? -7 - r() * 26 : 7 + r() * 16; return [x, ground(x, z), z]; });
  return done();
}
/** Stillbell Peak: menara polos yang terbelah lonceng terbesarnya. Cahaya bulan lewat celahnya jatuh tepat di jalan. */
export function peak() {
  const { add, box, rnd, land, rubble, post, done } = kit(5);
  const TZ = -30, lane = (z) => (z - TZ) * -0.176; // garis cahaya dari celah (arah bulan di bake.mjs)
  const ground = (x, z) => { const d = Math.abs(x - lane(z)); return (vn(x * 0.1, z * 0.1) - 0.5) * 1.8 * ss(2.5, 9, d) + ss(16, 70, Math.abs(x)) * (4 + vn(x * 0.05, z * 0.05) * 9) - ss(-46, -70, z) * 30 * ss(20, 60, Math.abs(x) + 30); };
  land(ground, -110, 110, -74, 112, 1); backdrop(add);
  land((x, z) => -34 + ridge(x * 0.028 + 4, z * 0.03) * 52 - (z + 92) * 0.6 - Math.exp(-((x / 26) ** 2)) * 14, -110, 110, -92, -74, 0.9);
  // Badan menara: dua belahan, tanpa hiasan sama sekali.
  const HL = 98, HR = 77;
  box(M.wall, -10.6, HL / 2 - 2, TZ, 15.4, HL + 4, 18); box(M.wall, 11.4, HR / 2 - 2, TZ, 14.6, HR + 4, 18, { rot: [0, 0, -0.022] });
  for (let y = 0; y < HL; ) { const h = 3 + rnd() * 5, w = 0.4 + rnd() * 1.6 * (1 - y / 160); box(M.wall, -3 + w / 2, y + h / 2, TZ, w, h, 17 - rnd() * 2); y += h; }
  for (let y = 0; y < HR - 4; ) { const h = 3 + rnd() * 5, w = 0.4 + rnd() * 1.8; box(M.wall, 4.3 + y * 0.022 - w / 2, y + h / 2, TZ, w, h, 17 - rnd() * 2); y += h; }
  for (const [x, y, w, h] of [[7, HR, 3, 5], [11, HR, 4.5, 8], [15.4, HR, 3.4, 4], [18.4, HR, 2.4, 2.4], [-5, HL, 3.2, 3], [-15.6, HL, 3, 2.2]]) box(M.wall, x + 1, y + h / 2 - 1, TZ - 1, w, h + 2, 14, { rot: [0, 0, (rnd() - 0.5) * 0.06] });
  // Ruang lonceng yang kosong di puncak, dengan sisa balok penggantungnya
  box(M.void, -10.6, HL - 15, TZ + 9.05, 7.4, 17, 0.3); box(M.trim, -10.6, HL - 5.6, TZ + 9.3, 9.4, 1.2, 0.8); box(M.wood, -6, HL - 9, TZ + 9, 15, 1.5, 1.5, { rot: [0, 0, -0.12], tone: 1.2 });
  for (const [x, w] of [[-10.6, 18.4], [12.4, 17.6]]) { box(M.trim, x, 1, TZ, w, 4, 21); box(M.trim, x, 0.2, TZ + 1.6, w + 2.4, 2, 22); }
  for (let i = 0; i < 6; i++) box(M.trim, lane(TZ + 12) + 0.8, (6 - i) * 0.15 - 0.1, TZ + 8 + i * 1.1, 7 + i * 0.7, (6 - i) * 0.3, 1.3);
  // Lonceng yang jatuh: bergaris tengah ±20 unit, tertancap miring di salju
  const prof = [[0, 17.4], [2.4, 17.2], [4.4, 16.2], [5.4, 14.4], [5.9, 11.5], [6.6, 8], [7.7, 4.6], [9.3, 1.8], [10.4, 0], [9.4, 0.1], [8.2, 2], [6.6, 5], [5.4, 9], [4.4, 14], [0, 15.6]].map(([r, y]) => new THREE.Vector2(r, y));
  const bell = new THREE.Group(); const put = (g, y, s = 1) => { const m = new THREE.Mesh(g); m.position.y = y; m.scale.setScalar(s); m.userData = { mat: M.gold, shadow: true, tone: s === 1 ? 0.8 : 1 }; bell.add(m); };
  put(new THREE.LatheGeometry(prof, 72), 0); for (const [r, y] of [[10.1, 1], [8.35, 3.8], [6, 12]]) put(new THREE.TorusGeometry(r, 0.24, 6, 72).rotateX(Math.PI / 2), y, 1.001); put(new THREE.TorusGeometry(1.7, 0.55, 8, 20), 18.4, 1.001);
  bell.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.62, 0.42, -0.66).normalize()); bell.position.set(24, 7.2, -1); add(new THREE.BufferGeometry(), M.gold, 0, 0, 0).add(bell);
  // Pecahan menara di antara menara dan lonceng
  for (const [x, y, z, w, h, d, r] of [[23, 2.2, -17, 9, 6, 7, 0.3], [35, 1.8, -16, 7, 5, 6, -0.4], [42, 2.4, -4, 6, 4, 5, 0.5], [15, 1.4, -10, 4.6, 3.6, 4, -0.3], [44, 1.6, 9, 4.4, 3, 4, 0.2], [-27, 2, -22, 7, 4.6, 5, -0.25]]) box(M.wall, x, y, z, w, h, d, { rot: [r * 0.6, r * 2, r] });
  rubble(70, (r) => { const x = 8 + r() * 50, z = -20 + r() * 34; return [x, ground(x, z), z]; });
  // Pertapaan: beberapa tenda rendah dan pertapa yang berdiri diam menghadap menara
  for (const [x, z, k] of [[-27, -3, 1.5], [-31.5, -1, 1.2], [-23.6, -5.4, 1.1]]) add(new THREE.ConeGeometry(1.5 * k, 2.3 * k, 4).rotateY(Math.PI / 4), M.cloth, x, ground(x, z) + 1.1 * k, z);
  const cloaked = new THREE.LatheGeometry([[0.74, 0], [0.6, 0.45], [0.48, 1.05], [0.4, 1.5], [0.31, 1.74], [0.27, 1.92], [0.2, 2.1], [0.08, 2.26], [0, 2.32]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  for (const [x, z] of [[-17, -2], [-14.6, -4.6], [-18.8, -6.2], [7.5, 2.6]]) { const y = ground(x, z); add(cloaked, M.cloth, x, y - 0.05, z, { rot: [-0.1, 0, 0] }); }
  post(-21, ground(-21, 0.6), 0.6);
  for (let z = -17, i = 0; z < 60; i++) { box(M.path, lane(z) + (rnd() - 0.5) * 0.5, 0.0, z, 4.4 + rnd() * 0.7, 0.3, 2, { rot: [0, (rnd() - 0.5) * 0.14, 0] }); z += 2.12; }
  for (const [x, z, h, r] of [[-34, 14, 10, 0.03], [30, 20, 5, -0.07], [-46, -12, 15, 0.02], [58, -14, 12, -0.03], [-62, 2, 8, 0.05]]) { const y = ground(x, z); box(M.trim, x, y + 0.4, z, 5, 1.4, 5); box(M.wall, x, y + h / 2, z, 3.4, h, 3.4, { rot: [0, 0.1, r] }); }
  return done();
}
const lamp = (x, y, z) => [x, y + 3.05, z + 0.22], OFF = [0, -120, 0];
const area = (build, id, o) => ({ near: -115, far: 118, sun: 130, build, area: id, slab: [5, 2.6], north: true, ...o });
const S = area(steps, 9, { lights: [OFF, lamp(-17.6, 0, 8.2), lamp(15.8, 12, -18.6)], slab: [4.6, 2] });
const P = area(span, 11, { lights: [OFF, lamp(-13.4, 0, -2.2), lamp(17.6, 0, -2.2)] });
const T = area(peak, 13, { lights: [OFF, lamp(-21, 0.2, 0.6), OFF], slab: [6.2, 3.4] });
export const NORTH = {
  steps: { ...S, map: { u0: -56, v0: -14, u1: 56, v1: 66 }, ppu: 24, parts: [{ world: 'stepsnear', lods: [1] }, { world: 'steps', lods: [1.7] }] },
  stepsnear: { ...S, map: { u0: -32, v0: -8, u1: 24, v1: 24 }, ppu: 36 },
  span: { ...P, map: { u0: -52, v0: -28, u1: 52, v1: 42 }, ppu: 25, parts: [{ world: 'spannear', lods: [1] }, { world: 'span', lods: [1.7] }] },
  spannear: { ...P, map: { u0: -28, v0: -18, u1: 32, v1: 18 }, ppu: 36 },
  peak: { ...T, map: { u0: -98, v0: -18, u1: 98, v1: 112 }, ppu: 16, parts: [{ world: 'peaknear', lods: [1] }, { world: 'peak', lods: [3.3] }] },
  peaknear: { ...T, map: { u0: -36, v0: -10, u1: 44, v1: 34 }, ppu: 32 },
};
