// Stillbell Peak (dev only): menara lonceng yang terbelah, lonceng raksasa yang jatuh, para pertapa, dan jalan berlonceng kain.
import * as THREE from 'three';
import { M, toolkit } from './rain-kit.mjs';
import { BELL, HIGH, PATHS, TURN, away, land, spot } from './still.map.mjs';

const PI = Math.PI, SNOW = M.own0, STONE = M.own2, BRONZE = M.own3;
const FLOOR = 3.6; // tinggi alas menara di atas salju
export function build() {
  const { scene, solids, W, at, rnd, range, stone, leaf, cyl, rubble, finish } = toolkit(land), tilted = [];
  /** Tabrakan kotak yang boleh miring, dalam kerangka L. */
  const slab = (L, x, y, z, w, h, d, rot = [0, 0, 0], o = {}) => { const m = new THREE.Matrix4().makeRotationY(L.yaw).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))), e = m.elements, [X, Z] = L.world(x, z); tilted.push({ c: [X, (L.y ?? 0) + y, Z], h: [w / 2, h / 2, d / 2], r: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]], ...o }); };
  const frame = (x, z, yaw = 0, y = land(x, z)) => Object.assign(at(x, z, yaw, y), { y });
  /** Kotak yang terlihat dan bisa ditabrak; ukuran dari sudut ke sudut. */
  const mass = (L, mat, x0, x1, y0, y1, z0, z1, o = {}) => { L.box(mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, o); if (o.solid !== false) slab(L, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); };
  const drift = (x, z, r, h = r * 0.24) => W.add(leaf, SNOW, x, land(x, z) - h * 0.25, z, { scale: [r, h, r * 0.6], rot: [0, 0.3 + range(-0.3, 0.3), 0] });
  const cap = (L, x, y, z, w, d, h = 0.3) => L.box(SNOW, x, y + h / 2, z, w, h, d);
  const T = frame(0, 0, TURN, HIGH); // menara: x = u (timur), z = v (selatan)

  // --- Alas dua tingkat, dengan tangga di kedua ujung celah.
  mass(T, STONE, -54, 54, -8, 1.8, -39, 39); mass(T, STONE, -49, 49, 1.8, FLOOR, -34, 34);
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const h = FLOOR - i * 0.6, z = 34 + i * 1.7; T.box(M.trim, 0, h / 2 - 2, s * (z + 0.85), 17, h + 4, 1.7); slab(T, 0, h / 2 - 2, s * (z + 0.85), 17, h + 4, 1.7); }
    for (const q of [-1, 1]) { mass(T, STONE, q * 11 - 2.4, q * 11 + 2.4, -4, 5.4, s * 40 - 6, s * 40 + 5); cap(T, q * 11, 5.4, s * 39.5, 4.4, 10, 0.4); } }
  for (const [x, z, w, d] of [[-32, 36.4, 38, 4], [33, 36.6, 36, 3.6], [-51.6, -4, 3.6, 60], [51.6, 6, 3.6, 50], [-30, -36.6, 36, 3.6], [30, -36.4, 34, 4]]) cap(T, x, 1.8, z, w, d, 0.4);

  // --- Kedua belahan: dinding luar setebal 6 dalam tiga tingkat, dan dinding celah dari balok patah.
  const TIERS = [[FLOOR, 72, 0], [72, 146, 1.6], [146, 222, 3.2]];
  /** Muka tembok dari kolom; top = tinggi tiap kolom. axis 'v' = tembok utara/selatan (kolom berjajar di u). */
  const face = (axis, fixed, dir, from, to, tops) => { const n = tops.length, w = (to - from) / n; tops.forEach((top, i) => { const a = from + i * w, b = a + w; for (const [y0, y1, inset] of TIERS) { if (top <= y0) continue; const out = fixed - dir * inset, back = fixed - dir * 7.4, [p, q] = [Math.min(out, back), Math.max(out, back)], h = Math.min(y1, top); if (axis === 'v') mass(T, STONE, a, b, y0, h, p, q); else mass(T, STONE, p, q, y0, h, a, b); } if (top < 215) { if (axis === 'v') cap(T, (a + b) / 2, top, fixed - dir * 4.6, w * 0.92, 4.6, 0.7); else cap(T, fixed - dir * 4.6, top, (a + b) / 2, 4.6, w, 0.7); } }); };
  /** Tembok luar kiri dengan bukaan lonceng yang tinggi dan gelap di tingkat atas. */
  const belfry = (axis, fixed, dir, from, to, wide) => { const mid = (from + to) / 2, put = (a, b, y0, y1, inset) => { const [p, q] = [fixed - dir * inset, fixed - dir * 7.4].sort((m, n) => m - n); if (axis === 'v') mass(T, STONE, a, b, y0, y1, p, q); else mass(T, STONE, p, q, y0, y1, a, b); };
    put(from, to, FLOOR, 72, 0); put(from, to, 72, 146, 1.6); put(from, mid - wide / 2, 146, 222, 3.2); put(mid + wide / 2, to, 146, 222, 3.2); put(mid - wide / 2, mid + wide / 2, 146, 156, 3.2); put(mid - wide / 2, mid + wide / 2, 206, 222, 3.2);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(...[mid + s * (wide / 2 - i * wide * 0.13), mid + s * (wide / 2 - (i + 1) * wide * 0.13)].sort((m, n) => m - n), 200 - [9, 4, 1.5][i], 206, 3.2); };
  belfry('v', 28, 1, -43, -10, 15); belfry('v', -28, -1, -43, -10, 15); belfry('u', -43, -1, -21, 21, 17);
  face('v', 28, 1, 10, 43, [146, 128, 111]); face('v', -28, -1, 10, 43, [168, 158, 140]); face('u', 43, 1, -21, 21, [131, 112, 99.6, 99.6, 99.6, 106]);
  // Gelang batu di setiap tingkat.
  for (const [y, k] of [[70.5, 1.2], [144.5, -0.4]]) for (const s of [-1, 1]) { T.box(M.trim, -26.5, y, s * (28 + k - 0.9), 34 + k * 2, 3, 3); if (y < 100) T.box(M.trim, 26.5, y, s * (28 + k - 0.9), 34 + k * 2, 3, 3); } T.box(M.trim, -42.6 - 0.6, 70.5, 0, 3, 3, 58); T.box(M.trim, -41.2, 144.5, 0, 3, 3, 55); T.box(M.trim, 43.2, 70.5, 0, 3, 3, 58);
  for (const s of [-1, 1]) T.box(M.trim, -26, 220.5, s * 25.4, 30, 4, 4); T.box(M.trim, -40.4, 220.5, 0, 4, 4, 52); for (const [u, v, h] of [[-39, 24, 7], [-39, 8, 5], [-39, -10, 7], [-39, -24, 4], [-26, 24.5, 6], [-14, 24.5, 3], [-22, -24.5, 6]]) { T.box(STONE, u, 220 + h / 2, v, 6, h, 6); }
  // Dinding celah: balok besar yang patah tidak rata, dengan lubang ke dalam. door = lubang masuk di tengah.
  for (const s of [-1, 1]) for (let y = FLOOR, i = 0; y < (s < 0 ? 218 : 150); i++) { const h = range(7, 11), top = Math.min(y + h, s < 0 ? 220 : 156);
    for (let k = 0; k < 6; k++) { const a = -22 + k * 7.34, b = a + 7.34, mid = (a + b) / 2, limit = s < 0 ? 222 - Math.abs(mid) * 0.4 : 118 - mid * 1.5; if (y > limit || (y < 13 && Math.abs(mid) < 4)) continue; if (y > 16 && rnd() < (y > 150 ? 0.62 : 0.26)) continue; const j = range(-1.7, 1.5), wide = range(4.2, 5.4), u0 = 7.4 - j * 0.8, u1 = u0 + wide; mass(T, STONE, ...(s < 0 ? [-u1, -u0] : [u0, u1]), y, top, a, b, { tone: range(0.86, 1.08) }); }
    y = top; if (top >= (s < 0 ? 220 : 156)) break; }
  for (const s of [-1, 1]) for (const v of [-25, 25]) for (let y = FLOOR; y < (s < 0 ? 216 : v < 0 ? 150 : 126); ) { const h = range(9, 16), j = range(0, 3); mass(T, STONE, ...(s < 0 ? [-11, -7 + j * 0.8 - 1] : [7 - j * 0.8 + 1, 11]), y, y + h, v - 3 + range(-0.6, 0.4), v + 3); y += h; } // tepi muka yang retak
  for (const s of [-1, 1]) { T.box(M.trim, s * 9.6, 14.2, 0, 7, 2.4, 11); for (const v of [-4.9, 4.9]) mass(T, M.trim, s * 9.6 - 2.8, s * 9.6 + 2.8, FLOOR, 13.2, v - 1, v + 1); } // ambang pintu

  // Balok penggantung lonceng yang patah, dengan sisa rantai.
  T.box(M.wood, -12, 211, 0, 44, 5, 5.4, { rot: [0, 0, -0.07] }); T.box(M.wood, 10.6, 208.7, 0.6, 5, 2.6, 2.6, { rot: [0.3, 0.2, -0.3] }); for (const x of [-20, -5, 4]) T.box(M.iron, x, 211.5 - (x + 12) * 0.07, 0, 1.6, 6, 6.4, { rot: [0, 0, -0.07] });
  for (const [x, z, n] of [[-1, -1.6, 14], [4.4, 1.6, 9]]) for (let i = 0; i < n; i++) for (const q of [-1, 1]) T.box(M.iron, x + (i % 2 ? 0 : q * 0.9), 206 - i * 3.3, z + (i % 2 ? q * 0.9 : 0), 0.6, 4, 0.6, { tone: 0.8 });
  T.box(M.wood, 26, 104, -14, 38, 3.4, 3.4, { rot: [0.1, 0.5, 0.32] }); // balok lain jatuh menyilang di belahan kanan

  // --- Belahan kanan: tangga kayu menempel dinding, sampai lantai atas yang tembok timurnya runtuh.
  { const LOW = 13, RISE = 16, N = 25, A = 33, B = 16; // dua lajur di u 33 dan 16
    for (let f = 0; f < 6; f++) { const u = f % 2 ? B : A, s = f % 2 ? -1 : 1, y0 = FLOOR + f * RISE, run = 33; // s = arah naik di v
      for (let i = 0; i < N; i++) T.box(M.wood, u, y0 + (i + 1) * (RISE / N) - 0.12, s * (-run / 2 + (i + 0.5) * (run / N)), 5, 0.24, run / N + 0.12, { tone: range(0.85, 1.15) });
      for (const q of [-1, 1]) T.box(M.wood, u + q * 2.5, y0 + RISE / 2 - 0.4, 0, 0.3, 1, Math.hypot(run, RISE), { rot: [-s * Math.atan2(RISE, run), 0, 0] });
      const inner = u === A ? -1 : 1; T.box(M.wood, u + inner * 2.4, y0 + RISE / 2 + 1.5, 0, 0.16, 0.16, Math.hypot(run, RISE), { rot: [-s * Math.atan2(RISE, run), 0, 0] }); for (let i = 0; i <= 6; i++) T.box(M.wood, u + inner * 2.4, y0 + (i / 6) * RISE + 0.7, s * (-run / 2 + (i / 6) * run), 0.16, 1.7, 0.16);
      slab(T, u, y0 + RISE / 2 - 0.42, 0, 5, 0.8, Math.hypot(run, RISE) + 0.6, [-s * Math.atan2(RISE, run), 0, 0], { ghost: true });
      if (f < 5) { mass(T, M.wood, LOW, 37, y0 + RISE - 0.5, y0 + RISE, s > 0 ? run / 2 : -21.5, s > 0 ? 21.5 : -run / 2); for (const x of [15, 25, 35]) T.box(M.wood, x, y0 + RISE - 2, s * 20.4, 0.6, 3.4, 0.6, { rot: [s * 0.6, 0, 0] }); T.box(M.wood, 24.6, y0 + RISE + 1.5, s * (run / 2 + 0.1), 11.6, 0.16, 0.16); slab(T, 24.6, y0 + RISE + 0.9, s * (run / 2 + 0.1), 11.6, 1.8, 0.2, [0, 0, 0], { ghost: true }); T.light(25, y0 + RISE + 0.6, s * 19.5, 'torch'); T.box(M.iron, 25, y0 + RISE + 0.3, s * 19.5, 0.5, 0.6, 0.5); } }
    const y = FLOOR + 6 * RISE; mass(T, M.wood, 19, 37, y - 0.6, y, -21.5, 21.5); mass(T, M.wood, LOW, 19, y - 0.6, y, -21.5, -16.4); mass(T, M.wood, LOW, 19, y - 0.6, y, 17.4, 21.5); T.box(M.wood, 19.1, y + 1.4, 0.6, 0.18, 0.18, 33); for (let v = -16; v <= 17; v += 5.5) T.box(M.wood, 19.1, y + 0.7, v, 0.18, 1.6, 0.18); slab(T, 19.1, y + 0.8, 0.6, 0.2, 1.7, 33, [0, 0, 0], { ghost: true });
    // Titian yang menjorok ke luar dari tembok runtuh, tepat di atas lonceng.
    for (let u = 42.4; u < 57.5; u += 0.9) T.box(M.wood, u + 0.42, y + 0.5, 6.5 + range(-0.2, 0.2), 0.84, 0.3, 5.4, { tone: range(0.8, 1.15) }); slab(T, 47, y + 0.35, 6.5, 22, 0.6, 5.4); for (const v of [4.4, 8.6]) { T.box(M.wood, 47, y + 0.05, v, 22, 0.7, 0.6); T.box(M.wood, 48.6, y - 5.2, v, 0.7, 15, 0.7, { rot: [0, 0, -0.85] }); }
    for (let v = -18; v <= 18; v += 9) T.box(M.wood, 25, y - 1.4, v, 24, 1.6, 1.2); T.light(30, y + 0.5, -17, 'fire'); for (let i = 0; i < 5; i++) T.box(M.wood, 30 + Math.cos(i) * 0.3, y + 0.2, -17 + Math.sin(i) * 0.3, 1.1, 0.2, 0.2, { rot: [0, i * 1.2, 0.2] }); }

  /** Pertapa: jubah kerucut, tudung, muka gelap. Tidak bergerak. */
  const monk = (x, z, yaw, y = land(x, z), h = range(2.6, 3.1)) => { const L = frame(x, z, yaw, y); L.add(cyl(0.34, 0.86, h * 0.78, 8), M.cloth, 0, h * 0.36, 0, { tone: range(0.6, 0.85) }); L.add(leaf, M.cloth, 0, h * 0.84, 0, { scale: [0.36, 0.42, 0.38], tone: 0.75 }); L.box(M.iron, 0, h * 0.82, 0.33, 0.34, 0.42, 0.12, { tone: 0.12 }); L.box(M.cloth, 0, h * 0.52, 0.42, 0.8, 0.26, 0.4, { tone: 0.55 }); L.round(0, 0, 0.6, h); };
  const camp = (L, x, y, z, big = 1) => { for (let i = 0; i < 7; i++) L.box(M.wood, x + Math.cos(i * 0.9) * 0.4 * big, y + 0.2, z + Math.sin(i * 0.9) * 0.4 * big, 1.6 * big, 0.24, 0.24, { rot: [0, i * 0.9, 0.25] }); for (let i = 0; i < 9; i++) L.add(stone, M.rock, x + Math.cos(i * 0.7) * 1.5 * big, y + 0.1, z + Math.sin(i * 0.7) * 1.5 * big, { scale: [0.34, 0.28, 0.34] }); L.light(x, y + 0.4, z, 'fire'); };
  // Belahan kiri: ruang tinggi yang kosong sampai ke tempat lonceng dulu tergantung; para pertapa berjaga di dasarnya.
  { camp(T, -24, FLOOR, 0, 1.4); for (const v of [-19, 19]) { T.box(M.iron, -34, FLOOR + 2.6, v, 0.3, 5.2, 0.3); T.light(-34, FLOOR + 5.2, v, 'fire'); } for (const [u, v] of [[-24, 5], [-28.6, 2.4], [-28.4, -2.8], [-23, -5]]) { const [x, z] = T.world(u, v); monk(x, z, TURN + Math.atan2(-24 - u, -v), HIGH + FLOOR); }
    for (const v of [-15, -10, 10, 15]) { T.box(M.wood, -32.5, FLOOR + 0.2, v, 5, 0.3, 2.4); T.box(M.cloth, -32.3, FLOOR + 0.45, v, 4.6, 0.3, 2.1, { tone: 0.7 }); } for (const [y, z] of [[60, -8], [104, 7], [140, -5]]) T.box(M.wood, -25, y, z, 26, 1.8, 1.8); }

  // --- Lonceng: dibubut mengelilingi sumbunya, rebah dengan mulut ke barat daya, sebagian terbenam salju.
  { const { at: [bx, bz], r, long, face } = BELL, G = new THREE.Group(), base = land(bx, bz), prof = [[0, 0.34], [0.05, 0.45], [0.13, 0.53], [0.3, 0.575], [0.5, 0.63], [0.68, 0.70], [0.82, 0.80], [0.92, 0.92], [1, 1]]; // jarak dari mahkota, jari-jari
    const lift = Math.asin((r * 0.40) / long); // mulut lebih tinggi karena bibirnya lebih lebar
    G.position.set(bx, base + r * 0.63, bz); G.rotation.set(PI / 2 - lift, face, 0, 'YXZ'); scene.add(G);
    const add = (geo, mat, x, y, z, o = {}) => W.add(geo, mat, x, y, z, { ...o, parent: G });
    const outer = prof.map(([t, k]) => new THREE.Vector2(k * r, (t - 0.5) * long)), inner = prof.slice(1).map(([t, k]) => new THREE.Vector2(k * r - 2.4, (t - 0.5) * long)).reverse();
    add(new THREE.LatheGeometry([new THREE.Vector2(0.01, -0.5 * long), ...outer], 40), BRONZE, 0, 0, 0); add(new THREE.LatheGeometry([outer.at(-1), ...inner, new THREE.Vector2(0.01, -0.44 * long)], 40), BRONZE, 0, 0, 0, { tone: 0.62 });
    for (const [t, k, w] of [[0.15, 0.56, 1], [0.2, 0.57, 0.7], [0.66, 0.71, 1], [0.72, 0.745, 0.7], [0.955, 0.985, 1.6]]) add(new THREE.TorusGeometry(k * r, w, 6, 40).rotateX(PI / 2), BRONZE, 0, (t - 0.5) * long, 0, { tone: t > 0.9 ? 1.5 : 1.25 }); // gelang hiasan
    for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; add(new THREE.TorusGeometry(3.6, 1.1, 6, 10, PI), BRONZE, Math.cos(a) * 4.2, -0.5 * long, Math.sin(a) * 4.2, { rot: [PI, -a, 0] }); } // telinga penggantung
    G.updateMatrixWorld(true); const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    for (let i = 1; i < prof.length; i++) for (let a = 0; a < 16; a++) { const [t0, k0] = prof[i - 1], [t1, k1] = prof[i], q = (a / 16) * PI * 2, R = ((k0 + k1) / 2) * r - 1.2, y = ((t0 + t1) / 2 - 0.5) * long, tilt = Math.atan2((k1 - k0) * r, (t1 - t0) * long), m = new THREE.Matrix4().makeTranslation(Math.sin(q) * R, y, Math.cos(q) * R).multiply(new THREE.Matrix4().makeRotationY(q)).multiply(new THREE.Matrix4().makeRotationX(tilt)).premultiply(G.matrixWorld), e = m.elements; if (e[13] < base - 2) continue; tilted.push({ c: [e[12], e[13], e[14]], h: [R * Math.tan(PI / 16) + 0.9, Math.hypot((t1 - t0) * long, (k1 - k0) * r) / 2 + 0.2, 1.3], r: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]] }); }
    { const c = v3(0, -0.5 * long + 1, 0).applyMatrix4(G.matrixWorld), d = v3(0, 1, 0).transformDirection(G.matrixWorld); tilted.push({ c: [c.x, c.y, c.z], h: [r * 0.36, r * 0.36, 2.4], r: (() => { const e = new THREE.Matrix4().makeRotationY(Math.atan2(d.x, d.z)).elements; return [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]]; })() }); }
    // Anak lonceng tergeletak di dalam, dan salju yang masuk lewat mulut.
    const dir = [Math.sin(face), Math.cos(face)], along = (k, s = 0) => [bx + dir[0] * k + dir[1] * s, bz + dir[1] * k - dir[0] * s], C = frame(...along(6, 9), face + 0.35); C.add(cyl(1.3, 1.7, 30, 10).rotateX(PI / 2 - 0.1), M.iron, 0, 3.6, -6, { tone: 1.1 }); C.add(new THREE.SphereGeometry(5, 14, 10), M.iron, 0, 2.6, 11, { tone: 1.1 }); C.add(cyl(1.6, 2.2, 5, 10).rotateX(PI / 2), M.iron, 0, 2.2, 17); C.round(0, 11, 4.4, 7); C.solid(-1.6, -20, 1.6, 9, 5);
    for (const [k, s, q, h] of [[35, -23, 9, 3.4], [36, 24, 10, 4], [31, 30, 8, 5], [4, 27, 12, 6], [-18, 21, 11, 5], [6, -28, 12, 5.5], [-20, -20, 11, 5], [-38, 0, 13, 6]]) { const [x, z] = along(k, s); if (away(x, z) > q + 1) drift(x, z, q, h); }
    for (const [k, s, a] of [[46, -9, 0.4], [50, 7, -0.3], [43, 13, -0.6]]) { const [x, z] = along(k, s); monk(x, z, face + PI + a); }
    { const [x, z] = along(48, -2); const L = frame(x, z); camp(L, 3, 0, 1, 0.9); } }

  // --- Reruntuhan bagian atas yang jatuh di antara menara dan lonceng, dan di utara.
  for (const [u, v, k, a, b, c] of [[50, 47, 13, 0.3, 0.5, 0.2], [62, -6, 15, -0.25, 1, 0.3], [34, 52, 8, 0.5, 0.2, 0.4], [57, 26, 7, 0.1, 0.8, 0.5], [70, -26, 11, 0.4, 0.3, 0.1], [46, -48, 12, 0.2, 1.2, -0.3], [24, -52, 7, 0.6, 0.4, 0.2], [-34, -52, 9, 0.2, 0.7, 0.3], [-62, 20, 8, 0.4, 0.2, 0.2], [28, 66, 5, 0.3, 0.9, 0.1]]) { const [x, z] = spot(u, v), y = land(x, z), rot = [a, b, c], L = frame(x, z, 0, y); L.box(STONE, 0, k * 0.28, 0, k * 1.5, k * 0.85, k, { rot }); slab(L, 0, k * 0.28, 0, k * 1.5, k * 0.85, k, rot); drift(x - k * 0.5, z + k * 0.6, k * 0.95, k * 0.3); rubble(L, 0, 0, 7, k * 1.4, k * 0.12); }
  for (const [u, v, k] of [[4.6, 12, 2.6], [-4.4, -9, 3], [4.8, -22, 2.2], [-4.8, 24, 2]]) { const rot = [0.3, u, 0.25]; T.box(STONE, u, FLOOR + k * 0.3, v, k * 1.3, k * 0.9, k, { rot }); slab(T, u, FLOOR + k * 0.3, v, k * 1.3, k * 0.9, k, rot); }
  for (const [u, v, r] of [[-5, 4, 3.4], [5.4, -12, 3], [-5.6, -20, 3.6], [5.6, 24, 2.8]]) T.add(leaf, SNOW, u, FLOOR, v, { scale: [r * 0.8, 0.7, r * 1.6] });

  // --- Tiang-tiang batu polos di lembah, sebagian patah atau rebah.
  for (const [x, z, h, lean] of [[-64, 118, 40, 0], [-12, 128, 34, 0.03], [-86, 84, 44, 0], [-74, 40, 22, -0.05], [-92, -8, 38, 0], [66, 118, 38, 0], [28, 132, 17, 0.06], [-78, -58, 40, 0], [-30, -98, 36, 0], [40, -96, 42, 0], [78, -56, 24, 0.05]]) { if (away(x, z) < 6) continue; const y = land(x, z), L = frame(x, z, range(-0.2, 0.2), y); L.box(M.trim, 0, 0.6, 0, 9.4, 4, 9.4); slab(L, 0, 0.6, 0, 9.4, 4, 9.4); L.box(STONE, 0, h / 2, 0, 6, h, 6, { rot: [0, 0, lean] }); slab(L, 0, h / 2, 0, 6, h, 6, [0, 0, lean]); if (h > 32) { L.box(M.trim, 0, h + 0.8, 0, 7.6, 1.8, 7.6); cap(L, 0, h + 1.7, 0, 7, 7, 0.7); } else rubble(L, 5, 3, 9, 6, 1.4); cap(L, 0, 2.6, 4, 8.6, 1.3, 0.4); drift(x - 3, z + 5.5, 7, 1.8); }
  { const [x, z] = [-44, 62], L = frame(x, z, 0.7); for (let i = 0; i < 3; i++) { L.box(STONE, -14 + i * 13, 2, i === 2 ? 2 : 0, 12, 6, 6, { rot: [0.12 * i, i === 2 ? 0.25 : 0, 0] }); slab(L, -14 + i * 13, 2, i === 2 ? 2 : 0, 12, 6, 6); cap(L, -14 + i * 13, 5, i === 2 ? 2 : 0, 10, 4.6, 0.4); } drift(x, z + 6, 11, 2); }

  // --- Jalan: salju yang terinjak, ditandai tali dengan lonceng kecil terbungkus kain; setiap beberapa tiang ada lentera.
  const line = (path, gap, side, from = 0) => { const pts = []; let left = from; for (let i = 1; i < path.length; i++) { const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; for (; left < l; left += gap) pts.push([a[0] + ((b[0] - a[0]) * left) / l + n[0] * side, a[1] + ((b[1] - a[1]) * left) / l + n[1] * side]); left -= l; }
    let was = null; pts.forEach(([x, z], i) => { if (away(x, z) < 3.4) { was = null; return; } const y = land(x, z); W.box(M.wood, x, y + 1.2, z, 0.2, 4, 0.2, { rot: [range(-0.05, 0.05), 0, range(-0.05, 0.05)] }); W.round(x, z, 0.3, y + 3, y - 1); drift(x, z, 1.4, 0.5); cap(W, x, y + 3.2, z, 0.34, 0.34, 0.14); if (i % 3 === 0) { W.box(M.iron, x, y + 3.6, z, 0.42, 0.56, 0.42); W.light(x, y + 3.5, z, 'torch'); }
      if (was) { const [u, w, v] = was; for (let k = 0; k < 4; k++) { const p = (t) => [u + (x - u) * t, w + (y - w) * t + 2.9 - Math.sin(t * PI) * 0.7, v + (z - v) * t], a = p(k / 4), b = p((k + 1) / 4), m = a.map((q, i) => (q + b[i]) / 2), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz); W.box(M.cloth, m[0], m[1], m[2], 0.09, 0.09, Math.hypot(l, dy) + 0.05, { rot: [-Math.atan2(dy, l), Math.atan2(dx, dz), 0], tone: 0.9 }); if (k) { W.add(cyl(0.08, 0.34, 0.72, 6), M.cloth, a[0], a[1] - 0.42, a[2], { tone: range(0.8, 1.15) }); } } } was = [x, y, z]; }); };
  line(PATHS[0].slice(0, 4), 9, -4.2, 6); line(PATHS[1].slice(0, 3), 9, 4.2, 6); line(PATHS[2], 9, 4.4, 8);
  // Halaman utara: lingkaran tiang dengan lonceng-lonceng terbungkus, menghadap pegunungan.
  { const [x, z] = spot(4, -100); for (let i = 0; i < 9; i++) { const a = PI * (0.02 + 0.96 * (i / 8)), px = x + Math.cos(a) * 15, pz = z - Math.sin(a) * 15, h = 5 + (i % 3) * 1.4, L = frame(px, pz, Math.atan2(x - px, z - pz)); if (away(px, pz) < 3) continue; for (const s of [-1, 1]) L.box(M.wood, s * 1.5, h / 2 - 0.5, 0, 0.34, h + 1, 0.34); L.box(M.wood, 0, h, 0, 4.2, 0.4, 0.5); cap(L, 0, h + 0.2, 0, 4, 0.5, 0.24); L.add(cyl(0.3, 1.05, 2.2, 8), M.cloth, 0, h - 1.7, 0, { tone: range(0.8, 1.1) }); L.box(M.cloth, 0, h - 2.6, 0, 1.7, 0.2, 1.7, { rot: [0, 0.6, 0], tone: 0.55 }); L.solid(-1.8, -0.4, 1.8, 0.4, h); } const L = frame(x, z); camp(L, 0, 0, 0); monk(x - 3.4, z + 1.5, 2); monk(x + 3.2, z + 1, -2); }

  // Batu dan gundukan salju di lembah.
  const clear = (x, z, r) => away(x, z) > r + 2.6 && !solids.some((s) => Math.hypot(x - s.x, z - s.z) < (s.r ?? Math.max(s.hx, s.hz)) + r) && !tilted.some((s) => Math.hypot(x - s.c[0], z - s.c[2]) < Math.min(20, Math.hypot(s.h[0], s.h[2])) + r) && (Math.abs(x) > 58 || Math.abs(z) > 50);
  for (let i = 0; i < 260; i++) { const a = rnd() * 6.28, q = 52 + 88 * Math.sqrt(rnd()), x = Math.cos(a) * q, z = Math.sin(a) * q, k = range(0.6, 2.4); if (!clear(x, z, k * 1.4)) continue; if (i % 3) drift(x, z, k * 2.6); else { const y = land(x, z); W.add(stone, M.rock, x, y + k * 0.2, z, { scale: [k, k * 0.7, k * 0.85], rot: [rnd(), rnd() * 3, rnd()] }); W.add(leaf, SNOW, x, y + k * 0.62, z, { scale: [k * 0.7, k * 0.24, k * 0.6] }); if (k > 0.8) W.round(x, z, k * 0.75, y + k * 0.7, y - 1); } }
  const made = finish(); made.solids.push(...tilted); return made;
}
