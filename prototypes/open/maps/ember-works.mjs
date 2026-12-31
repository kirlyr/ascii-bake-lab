// The Cinderworks: pabrik logam raksasa di sisi selatan The Ember Flats, dengan aula yang bisa dimasuki. Hanya dipakai saat menyusun mesh.
// Koordinat lokal The Ember Flats. Gerbang di z 40, lantai aula di y 7, mulut tungku di z 158.
import * as THREE from 'three';
import { M } from '../materials.mjs';
import { plain } from './ember.map.mjs';
import { FLOOR as F, PIERS, MOUTH, SWORD, POUR } from './ember.map.mjs';
const LAVA = M.own0, SMOKE = M.own2, HOT = M.own3, PI = Math.PI;

/** Tabung dari bidang datar yang tidak dibelah saat menyusun mesh: jauh lebih ringan daripada CylinderGeometry. a, b = ujung, ra, rb = jari-jari, cap = tutup cincin. */
export function drum(quads, mat, a, b, ra, rb, n = 12, { tone = 1, cap = 0 } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); d.normalize(); const u = new THREE.Vector3(...(Math.abs(d.y) > 0.9 ? [1, 0, 0] : [0, 1, 0])).cross(d).normalize(), v = d.clone().cross(u);
  const at = (c, r, t) => c.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r).toArray(), ray = (t, k) => u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)).addScaledVector(d, k).normalize().toArray();
  for (let i = 0; i < n; i++) { const t = (i / n) * PI * 2, w = ((i + 1) / n) * PI * 2; quads.push({ mat, tone, n: ray((t + w) / 2, (ra - rb) / L), p: [at(A, ra, t), at(A, ra, w), at(B, rb, w), at(B, rb, t)] }); if (cap) for (const [c, r, k] of [[A, ra, -1], [B, rb, 1]]) quads.push({ mat, tone, n: d.toArray().map((x) => x * k), p: [at(c, r, t), at(c, r, w), at(c, r - cap, w), at(c, r - cap, t)] }); }
}
/** Roda gigi dari bidang datar. m = Matrix4 letaknya, sumbu roda = z lokal. skip = jari-jari yang patah, cut = gigi yang hilang. */
export function cog(quads, m, R, teeth, spokes, t, { skip = [], cut = [], tone = 1 } = {}) {
  const N = new THREE.Matrix3().getNormalMatrix(m), face = (p, n, k = tone) => quads.push({ mat: M.iron, tone: k, n: new THREE.Vector3(...n).applyMatrix3(N).normalize().toArray(), p: p.map((v) => new THREE.Vector3(...v).applyMatrix4(m).toArray()) });
  const at = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z], h = t / 2, r1 = R * 0.89, r0 = R * 0.69, s = (PI * 2) / teeth, dir = (a, k = 1) => [Math.cos(a) * k, Math.sin(a) * k, 0];
  for (let i = 0; i < teeth; i++) { const a = i * s, b = a + s, c = a + s * 0.26, d = a + s * 0.74, c1 = a + s * 0.32, d1 = a + s * 0.68;
    for (const z of [-1, 1]) { const n = [0, 0, z]; face([at(r0, a, z * h), at(r1, a, z * h), at(r1, b, z * h), at(r0, b, z * h)], n); face([at(R * 0.735, a, z * (h + 0.7)), at(R * 0.80, a, z * (h + 0.7)), at(R * 0.80, b, z * (h + 0.7)), at(R * 0.735, b, z * (h + 0.7))], n, tone * 1.25); if (!cut.includes(i)) face([at(r1, c, z * h), at(R, c1, z * h), at(R, d1, z * h), at(r1, d, z * h)], n); }
    face([at(r0, a, -h), at(r0, b, -h), at(r0, b, h), at(r0, a, h)], dir((a + b) / 2, -1)); face([at(r1, a, -h), at(r1, b, -h), at(r1, b, h), at(r1, a, h)], dir((a + b) / 2));
    if (!cut.includes(i)) { face([at(R, c1, -h), at(R, d1, -h), at(R, d1, h), at(R, c1, h)], dir((a + b) / 2)); face([at(r1, c, -h), at(R, c1, -h), at(R, c1, h), at(r1, c, h)], dir(c - PI / 2)); face([at(r1, d, -h), at(R, d1, -h), at(R, d1, h), at(r1, d, h)], dir(d + PI / 2)); } }
  for (let i = 0; i < spokes; i++) if (!skip.includes(i)) { const a = (i * PI * 2) / spokes, w = R * 0.055, k = h * 0.8, p = (r, q, z) => [Math.cos(a) * r - Math.sin(a) * q, Math.sin(a) * r + Math.cos(a) * q, z]; for (const q of [-1, 1]) { face([p(R * 0.2, -w, q * k), p(r0, -w, q * k), p(r0, w, q * k), p(R * 0.2, w, q * k)], [0, 0, q]); face([p(R * 0.2, q * w, -k), p(r0, q * w, -k), p(r0, q * w, k), p(R * 0.2, q * w, k)], dir(a + (q * PI) / 2)); } }
  const end = (z) => new THREE.Vector3(0, 0, z).applyMatrix4(m).toArray(); drum(quads, M.iron, end(-h - 0.4), end(h + 0.4), R * 0.27, R * 0.27, 14, { cap: R * 0.17, tone }); drum(quads, M.iron, end(-h - 3), end(h + 3), R * 0.11, R * 0.11, 10, { cap: R * 0.11, tone: tone * 1.2 });
}
export function works({ box, add, flat, rnd }, fires, solids, quads) {
  const ghostly = { soft: true }, put = (mat, x, y, z, w, h, d, o = {}) => { const m = box(mat, x, y, z, w, h, d, o); if (o.soft) m.userData.solid = false; return m; };
  const soft = (mat, x, y, z, w, h, d, o = {}) => put(mat, x, y, z, w, h, d, { ...o, ...ghostly });
  const cast = (g, mat, x, y, z, o) => { const m = add(g, mat, x, y, z, o); m.userData.solid = false; return m; };
  const cyl = (mat, x, y0, y1, z, r0, r1, n = 12, o) => drum(quads, mat, [x, y0, z], [x, y1, z], r0, r1, n, { cap: y1 - y0 < 4 ? 2.2 : 0, ...o });
  const core = (x, z, r, y1, y0 = -8) => { for (const a of [0, PI / 4]) solids.push({ c: [x, (y0 + y1) / 2, z], h: [r * 0.86, (y1 - y0) / 2, r * 0.86], rot: [0, a, 0] }); };
  const lamp = (x, y, z, s = 1, post = true) => { if (post) soft(M.iron, x, y - 1.4, z, 0.2, 2.8, 0.2); soft(M.iron, x, y, z, 0.8 * s, 0.2, 0.8 * s); fires.push([x, y + 0.2, z, s]); };
  const brazier = (x, y, z, s) => { box(M.trim, x, y + 0.5 * s, z, 2 * s, s, 2 * s); box(M.iron, x, y + 1.3 * s, z, 1.7 * s, 0.7 * s, 1.7 * s); fires.push([x, y + 1.7 * s, z, s]); };
  /** Lengkungan dari kotak: f(u) = [x, y, z], w = tebal ke arah lain, t = tebal. */
  const arc = (mat, f, n, w, t, o = {}) => { for (let i = 0; i < n; i++) { const a = f(i / n), b = f((i + 1) / n), l = Math.hypot(...a.map((v, k) => v - b[k])) * 1.08, front = Math.abs(a[2] - b[2]) < 0.01; soft(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, front ? l : w, t, front ? w : l, { rot: front ? [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] : [-Math.atan2(b[1] - a[1], b[2] - a[2]), 0, 0], ...o }); } };
  const chain = (x, z, y0, y1, s = 1) => { for (let y = y0, i = 0; y < y1; y += 2.7 * s, i++) for (const q of [-1, 1]) { const w = q * 0.75 * s; soft(M.iron, x + (i % 2 ? w : 0), y + 1.6 * s, z + (i % 2 ? 0 : w), 0.5 * s, 3.4 * s, 0.5 * s); } };
  const window_ = (x, y, z, w, h, face = -1) => { soft(M.trim, x, y, z, w + 1.6, h + 1.6, 1.2); soft(HOT, x, y, z + face * 0.5, w, h, 0.6); for (let i = 1; i < h / 5; i++) soft(M.iron, x, y - h / 2 + i * 5, z + face * 0.9, w, 0.5, 0.4); soft(M.iron, x, y, z + face * 0.9, 0.5, h, 0.4); };
  const wheel = (R, n, sp, t, x, y, z, a = 0) => cog(quads, new THREE.Matrix4().makeRotationZ(a).setPosition(x, y, z), R, n, sp, t);
  /** Rumah kecil penjaga api: ukuran untuk manusia. */
  const hut = (x, y, z, w = 5, a = 0, o = {}) => { const h = 3.2; box(M.wood, x, y + h / 2, z, w, h, 4, { rot: [0, a, 0] }); const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c + v * s, z - u * s + v * c]; for (const q of [-1, 1]) { const [X, Z] = at(0, q * 1.2); soft(M.roof, X, y + h + 0.8, Z, w + 1, 0.3, 3.2, { rot: [q * 0.62, a, 0] }); const [U, V] = at(q * w * 0.28, -2.05); soft(HOT, U, y + 1.7, V, 0.8, 1, 0.15, { rot: [0, a, 0] }); } const [X, Z] = at(0, -2.05); soft(M.iron, X, y + 1.1, Z, 1.1, 2.2, 0.15, { rot: [0, a, 0] }); if (!o.dark) { const [U, V] = at(w * 0.7, -2.6); lamp(U, y + 2.6, V, 0.7); } };

  // --- Undakan dan lantai: dua parit lahar mengapit jalan tengah ---
  for (let i = 0; i < 18; i++) box(M.trim, 0, F - (17 - i) * 0.52 - 4, 18.6 + i * 1.5, 50, 8, 1.6, { tone: 0.94 + (i % 2) * 0.1 });
  for (const [x, w] of [[0, 48], [-57, 42], [57, 42]]) box(M.trim, x, F - 4, 105, w, 8, 121, { tone: 0.8 });
  for (const q of [-1, 1]) { box(LAVA, q * 30, F - 3.2, 104, 12, 2, 124).userData.solid = false; for (const [a, b] of [[42, 56.3], [63.7, 122.3], [129.7, 165]]) solids.push({ c: [q * 30, F, (a + b) / 2], h: [5.8, 2.4, (b - a) / 2], ghost: true }); for (const s of [-1, 1]) for (let z = 66; z < 160; z += 22) soft(M.iron, q * 30 + s * 5.8, F + 0.2, z + 8, 0.8, 0.8, 20);
    for (const z of [60, 126]) { box(M.iron, q * 30, F - 0.2, z, 13, 0.8, 7); for (const s of [-1, 1]) { soft(M.iron, q * 30, F + 1.2, z + s * 3.3, 13, 0.3, 0.3); for (const x of [-6, 0, 6]) soft(M.iron, q * 30 + x, F + 0.7, z + s * 3.3, 0.3, 1.2, 0.3); } } }
  // --- Muka depan: gerbang setinggi 78, dua tiang gerbang, roda gigi besar di atasnya ---
  for (const q of [-1, 1]) {
    box(M.wall, q * 33, 74, 52, 26, 164, 24); for (const [y, w] of [[10, 5], [58, 2.6], [100, 2.6], [150, 4]]) soft(M.trim, q * 33, y, 51, 26 + w, w === 5 ? 10 : 2.6, 24 + w);
    for (const [x, t] of [[22, 88], [44, 146]]) { box(M.wall, q * x, t / 2 - 4, 38, 5, t + 8, 8, { tone: 1.1 }); soft(M.trim, q * x, t + 1, 38, 6.4, 2.4, 9.6); } for (const y of [34, 78, 122]) window_(q * 33, y, 39.6, 6, 26);
    // saluran tempat lahar jatuh dari muka bangunan
    soft(M.iron, q * 33, 15.5, 36, 10, 1.6, 10); soft(M.iron, q * 28.4, 17, 36, 1, 3, 10); soft(M.iron, q * 37.6, 17, 36, 1, 3, 10); soft(HOT, q * 33, 16.6, 36, 8, 0.6, 9); soft(HOT, q * 33, 7.6, 31, 8, 18, 0.8);
  }
  soft(M.wall, 0, 122, 52, 42, 60, 20); arc(M.trim, (u) => [-20 + 40 * u, 74 + 17 * Math.sin(u * PI) ** 0.8, 41], 12, 5, 4); arc(M.wall, (u) => [-20 + 40 * u, 82 + 17 * Math.sin(u * PI) ** 0.8, 52], 10, 18, 9);
  for (const [y, w] of [[158, 66], [170, 44], [180, 22]]) { soft(M.wall, 0, y, 52, w, 12, 20); soft(M.trim, 0, y + 6.4, 52, w + 2, 1.6, 22); }
  cast(new THREE.CylinderGeometry(23, 23, 0.8, 24), HOT, 0, 126, 41.4, { rot: [PI / 2, 0, 0] }); wheel(28, 28, 8, 5, 0, 126, 34, 0.1); wheel(14, 16, 6, 4, 38.5, 146, 35, 0.05); wheel(11, 14, 5, 4, -36.5, 106, 35, 0.2);
  for (let i = -3; i <= 3; i++) if (i) soft(M.iron, i * 5, 84 - Math.abs(i) * 1.6, 46, 1.4, 16, 1.4); // pintu besi yang terangkat
  soft(M.iron, 0, 77, 46, 38, 1.6, 1.8); for (const q of [-1, 1]) { chain(q * 17, 40, 76, 118, 1.3); brazier(q * 14, F, 47, 2.4); brazier(q * 36, plain(q * 36, 20) - 0.4, 17, 2); }

  // --- Badan aula: pilar, dua tingkat balkon, dinding, atap runcing berusuk besi ---
  const X = 46, W = 76, vault = (u) => { const t = u * PI; return [-X * Math.cos(t), 122 + 44 * Math.sin(t) ** 0.85]; };
  for (const [i, z] of PIERS.entries()) {
    for (const q of [-1, 1]) { box(M.trim, q * X, F + 2, z, 13, 5, 13); box(M.wall, q * X, 64, z, 8, 118, 8); for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) drum(quads, M.wall, [q * X + a * 3.8, F, z + b * 3.8], [q * X + a * 3.8, 123, z + b * 3.8], 1.7, 1.7, 8, { tone: 0.5 }); for (const y of [30, 52, 74, 96, 120]) soft(M.iron, q * X, y, z, 10.8, 2, 10.8); box(M.wall, q * W, 52, z, 8, 104, 8); for (const k of [-5.4, 5.4]) lamp(q * (X + k), F + 7, z, 1, false); soft(M.iron, q * (X + 15), 78, z, 30, 2.4, 2); }
    arc(M.iron, (u) => [...vault(u), z], 18, 3.4, 4, { tone: 0.95 }); soft(M.iron, 0, 124, z, 88, 2, 2); for (const x of [-22, 22]) soft(M.iron, x, 140, z, 1.4, 32, 1.4);
    const z1 = PIERS[i + 1]; if (!z1) continue; const m = (z + z1) / 2, d = z1 - z;
    for (const q of [-1, 1]) {
      arc(M.trim, (u) => [q * X, 74 + 13 * Math.sin(u * PI) ** 0.8, z + 4 + (d - 8) * u], 10, 5, 2.6); soft(M.wall, q * X, 106, m, 5, 32, d); soft(M.trim, q * (X - 0.4), 91, m, 6.4, 1.6, d);
      for (const [y, w] of [[36, 1], [66, 0.8]]) { box(M.trim, q * (X + 9), y - 1, m, 14, 2, d); soft(M.iron, q * (X + 2.4), y + 2.2, m, 0.4, 0.4, d); for (let k = 1; k < d / 2.4; k++) soft(M.iron, q * (X + 2.4), y + 1, z + k * 2.4, 0.3, 2.2, 0.3); soft(M.wall, q * (X + 16), y - 3, m, 2, 4, d); if (w === 1) lamp(q * (X + 3.4), y + 3, m, 0.9); }
      box(M.wall, q * W, 14, m, 6, 44, d); soft(M.wall, q * W, 96, m, 6, 18, d); for (const o of [-0.5, 0.5]) soft(M.wall, q * W, 62, m + o * (d - 5), 5, 54, 5); soft(M.iron, q * W, 62, m, 0.6, 54, 0.8); for (const y of [48, 62, 76]) soft(M.iron, q * W, y, m, 0.8, 0.8, d);
      soft(M.roof, q * 62, 108, m, 38, 1.6, d, { rot: [0, 0, -q * 0.42] });
    }
    for (let k = 0; k < 11; k++) { if (k === 5 && i % 2) continue; const a = vault(k / 11), b = vault((k + 1) / 11); { const l = Math.hypot(a[0] - b[0], a[1] - b[1]); quads.push({ mat: M.wall, tone: 0.8, n: [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0], p: [[a[0], a[1] + 2, z], [b[0], b[1] + 2, z], [b[0], b[1] + 2, z1], [a[0], a[1] + 2, z1]] }); } }
  }
  for (const q of [-1, 1]) {
    box(M.wall, q * 62, 52, 163, 26, 106, 5); box(M.wall, q * 61, 52, 66, 30, 106, 5);
    for (const [n, y0, y1] of [[48, F, 36], [48, 36, 66]]) { for (let i = 0; i < n; i++) box(M.trim, q * 68, y0 + ((i + 1) * (y1 - y0)) / n - 0.8, 136 - i * 0.98, 7, 1.6, 1.05, { tone: 0.92 + (i % 2) * 0.12 }); box(M.trim, q * 66.8, y1 - 1, 82.5, 10.2, 2, 15); soft(M.iron, q * 64.4, (y0 + y1) / 2 + 2.4, 112.6, 0.4, 0.4, Math.hypot(47, y1 - y0), { rot: [Math.atan2(y1 - y0, 47), 0, 0] }); for (let i = 0; i < n; i += 4) soft(M.iron, q * 64.4, y0 + ((i + 1) * (y1 - y0)) / n + 1.1, 136 - i * 0.98, 0.3, 2.4, 0.3); }
    box(M.trim, q * 66.8, 35, 143.5, 10.2, 2, 14); soft(M.iron, q * 38, 108, 114, 3, 4, 90); for (const z of PIERS) soft(M.trim, q * 40.5, 105, z, 6, 3, 5); }

  // --- Ujung aula: mulut tungku sebesar jendela The Glass Nave, bertirai besi ---
  const [mz, mw, my] = MOUTH; soft(HOT, 0, my / 2 + 6, mz + 1, mw * 2, my + 8, 1); for (const q of [-1, 1]) { box(M.wall, q * (mw + 13), 64, mz, 26, 116, 10); soft(M.trim, q * (mw + 2), 40, mz - 5, 5, 68, 4); wheel(17, 18, 6, 4, q * (mw + 15), 88, mz - 9, q * 0.1); }
  arc(M.trim, (u) => [-mw * Math.cos(u * PI), my - 16 + 24 * Math.sin(u * PI), mz - 5], 14, 4, 5); for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 12, x = -mw * Math.cos(u * PI), y = my - 16 + 24 * Math.sin(u * PI); soft(M.wall, x, (y + 128) / 2, mz - 0.6, 9, 128 - y, 3.6); }
  soft(M.wall, 0, 146, mz, 70, 40, 8); for (let i = -4; i <= 4; i++) soft(M.iron, i * 6, my / 2 + 6, mz - 1.6, 1.3, my - 2 - Math.abs(i) * 3, 1.3); for (const y of [22, 40, 58]) soft(M.iron, 0, y, mz - 1.8, mw * 2, 1.3, 1.6);
  for (let i = 0; i < 6; i++) box(M.trim, 0, F + 0.5 * (i + 1) - 1.5, mz - 13 + i * 1.6, 46 - i * 1.6, 3, 1.7);

  solids.push({ c: [0, 40, mz], h: [mw + 2, 50, 2], ghost: true });
  // --- Pedang raksasa yang belum selesai, tergantung rantai di depan mulut tungku ---
  { const [sz, tip, hilt] = SWORD, L = hilt - tip, s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(4, 8); s.lineTo(4.8, L); s.lineTo(-4.8, L); s.lineTo(-4, 8); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.01, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -0.8); cast(g, M.iron, 0, tip, sz, { tone: 1.3 });
    for (const f of [-1, 1]) soft(M.trim, 0, tip + L / 2 + 6, sz + f * 1.8, 1.4, L - 16, 0.5, { tone: 0.5 });
    for (const q of [-1, 1]) { soft(M.iron, q * 7, hilt + 1.6, sz, 15, 3.6, 4.4, { rot: [0, 0, -q * 0.12], tone: 1.2 }); soft(M.trim, q * 14.6, hilt + 0.6, sz, 3.4, 5.6, 5.4); chain(q * 11.4, sz, hilt + 4, 164, 1.4); } cyl(M.wood, 0, hilt + 3, hilt + 21, sz, 1.8, 1.5, 8); for (let i = 0; i < 4; i++) cyl(M.iron, 0, hilt + 5 + i * 4, hilt + 6 + i * 4, sz, 2.4, 2.4, 8); cast(new THREE.IcosahedronGeometry(3.4, 1), M.gold, 0, hilt + 23.4, sz);
    cyl(M.iron, 0, F - 1, F + 3.4, sz, 13, 14, 16); cyl(M.trim, 0, F + 3.2, F + 3.4, sz, 14.4, 14.4, 16); cast(new THREE.CylinderGeometry(13.4, 13.4, 0.4, 16), LAVA, 0, F + 3, sz); core(0, sz, 14, F + 6, F - 2); }
  // --- Derek dan cawan tuang di sisi timur, menuang ke parit ---
  { const [px, py, pz] = POUR; soft(M.iron, 0, 111, pz - 3, 80, 5, 5); soft(M.iron, 0, 111, pz + 3, 80, 5, 1.4); soft(M.iron, px - 15, 106, pz, 12, 6, 12); for (const q of [-1, 1]) chain(px - 15, pz + q * 11.6, py + 12, 104, 1.2);
    const b = cast(flat(new THREE.LatheGeometry([[0, -11], [8, -11], [10, -9], [11.6, 10], [12.4, 10], [12.4, 11.6], [10.6, 11.6], [10, 7], [0, 6.8]].map(([x, y]) => new THREE.Vector2(x, y)), 16)), M.iron, px - 15, py + 1, pz, { rot: [0, 0, -0.62] }); b.userData.tone = 1.1; cast(new THREE.CylinderGeometry(10.4, 10.4, 0.6, 16), HOT, px - 15 + 4.9, py + 7.9, pz, { rot: [0, 0, -0.62] });
    for (const q of [-1, 1]) soft(M.iron, px - 15, py + 5, pz + q * 11.6, 3, 16, 1.6); soft(HOT, px, (py + F) / 2 - 1, pz, 2.6, py - F + 6, 2.6); soft(HOT, px - 1.6, py + 1.4, pz, 4, 1.8, 3.4, { rot: [0, 0, -0.5] }); }
  // Landasan dan palu jatuh di sisi barat
  { const x = -57, z = 105; box(M.iron, x, F + 3, z, 9, 6, 9); box(M.iron, x, F + 7, z, 15, 3, 9, { tone: 1.2 }); soft(M.iron, x, 27, z, 10, 11, 9); soft(M.iron, x, 34, z, 3, 6, 3); }

  // --- Tanur bulat di kedua sisi, sayap bangunan, dan cerobong yang hilang ke dalam asap ---
  for (const q of [-1, 1]) {
    const x = q * 74, z = 40; cyl(M.wall, x, -6, 30, z, 25, 22, 14); cyl(M.wall, x, 30, 84, z, 22, 26, 14); cyl(M.wall, x, 84, 142, z, 26, 14, 14); for (const [y, r] of [[2, 26.4], [30, 23.4], [57, 25.4], [84, 27.4], [112, 21.6], [142, 16]]) cyl(M.iron, x, y - 1.6, y + 1.6, z, r, r, 14); core(x, z, 25, 60);
    for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i - 2) * 0.62, r = 23.4, c = [x + Math.cos(a) * r, z + Math.sin(a) * r]; soft(M.trim, c[0], 16, c[1], 7, 13, 2.4, { rot: [0, -a - PI / 2, 0] }); soft(HOT, c[0] + Math.cos(a) * 1.1, 15.4, c[1] + Math.sin(a) * 1.1, 4.6, 10, 0.6, { rot: [0, -a - PI / 2, 0] }); }
    cyl(M.iron, x, 142, 168, z, 9, 9, 12); drum(quads, M.iron, [q * 74, 169, z + 8], [q * 20, 159, z + 8], 6, 6);
    // sayap: atap gergaji, jendela tinggi, tiang penahan
    for (const [i, [a, w, h]] of [[116, 34, 74], [150, 34, 60], [184, 34, 46]].entries()) { box(M.wall, q * a, h / 2 - 4, 88, w, h + 8, 64, { tone: 0.95 }); for (const s of [-1, 0, 1]) { box(M.wall, q * a + s * 13, h * 0.44, 54, 3.6, h * 0.92 + 8, 7); if (s) window_(q * a + s * 6.6, h * 0.55, 55.8, 6, h * 0.5); } soft(M.trim, q * a, h, 88, w + 1.6, 2.6, 66); soft(M.roof, q * a, h + 8, 88, w, 1.6, 64, { rot: [0, 0, q * 0.5] }); soft(M.wall, q * (a - w / 2 + 1), h + 8, 88, 1.6, 17, 62); if (!i) window_(q * a, 14, 55.6, 12, 16); }
    for (const [cx, cz, h, r] of [[104, 122, 236, 15], [138, 108, 204, 13], [172, 128, 226, 14], [58, 186, 250, 17], [22, 196, 244, 13]]) { const cx1 = q * cx + (q > 0 ? 5 : 0), h1 = h - (q > 0 ? 14 : 0); cyl(M.wall, cx1, 0, h1, cz, r, r * 0.6, 12); core(cx1, cz, r, 60); for (let k = 1; k <= 5; k++) { const y = (h1 * k) / 5 - 2, R = r * (1 - 0.4 * (y / h1)) + 0.9; cyl(M.iron, cx1, y - 1.4, y + 1.4, cz, R, R, 12, { tone: 1.2 }); } }
    // pipa udara panas dari tanur ke sayap
    for (const [y0, y1, r] of [[103, 81, 4.5], [54, 46, 3.4]]) drum(quads, M.iron, [q * 95, y0, 47], [q * 173, y1, 47], r, r, 10);
  }

  // Asap: satu bidang mendatar di atas cerobong dan satu bidang tegak di belakangnya, kepadatannya dihitung di ember.map.mjs
  quads.push({ mat: SMOKE, n: [0, -1, 0], p: [[-250, 232, 40], [250, 232, 40], [250, 232, 250], [-250, 232, 250]] }, { mat: SMOKE, n: [0, 0, -1], p: [[-250, 130, 248], [250, 130, 248], [250, 252, 248], [-250, 252, 248]] });
  // --- Yang hidup di kakinya: rumah, tangga kayu, tali jemuran, lampu ---
  for (const [x, z, w, a] of [[-46, 13, 5, 0.3], [-54, 5, 4.4, 0.7], [47, 12, 5.4, -0.3], [56, 4, 4.6, -0.8], [40, 4, 4, -0.2]]) hut(x, plain(x, z) - 0.2, z, w, a);
  for (const [x, z, a] of [[-18, 80, 0.4], [18, 92, -0.4]]) hut(x, F, z, 5, a + PI * 0); for (const q of [-1, 1]) for (const [y, z] of [[36, 105], [36, 127]]) hut(q * (X + 12), y, z, 4.6, q * PI / 2, { dark: true });
  for (const q of [-1, 1]) { const x = q * 44; for (const y of [24, 40, 56]) { soft(M.wood, x, y, 32.5, 8, 0.5, 4); soft(M.wood, x, y - 7, 32, 0.3, 16, 0.3); soft(M.wood, x + 1.4, y - 7, 32, 0.3, 16, 0.3); for (let k = 0; k < 12; k++) soft(M.wood, x + 0.7, y - 14 + k * 1.3, 32, 1.4, 0.2, 0.2); } hut(x, 24.3, 32.4, 4, 0, { dark: true }); hut(x, 56.3, 32.4, 4, 0, { dark: true }); }
  for (const [x, z] of [[-10, 74], [-8, 96], [10, 72], [9, 110], [-12, 118]]) { box(M.wood, x, F + 0.6, z, 1.5, 1.2, 1.2, { rot: [0, x, 0] }); lamp(x + 2, F + 3, z, 0.8); }
}
