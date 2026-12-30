// Rute timur, gambar contoh: `chronicle` = The Chronicle Road (peta 1), `drift` = The Long Drift (peta 2), `reach` = The Buried Reach.
import * as THREE from 'three';
import { M } from './scene.mjs';

const kit = (scene, seed = 23) => {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const add = (g, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.scale) m.scale.set(...o.scale); m.userData = { mat, shadow: o.shadow ?? true, tone: o.tone ?? 1 }; (o.to ?? scene).add(m); return m; };
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return { add, rnd, box: (mat, x, y, z, w, h, d, o = {}) => add(cube, mat, x, y, z, { ...o, scale: [w, h, d] }) };
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

/** Bukit pasir dengan punggung tajam. Kameranya ortografik, jadi bukit di kejauhan dibuat makin kecil dan rapat supaya terasa jauh. */
function dune(x, z, amp) {
  const far = Math.max(0, -z), s = 1 / (1 + far * 0.045), X = x * (1 + far * 0.03), Z = z - 0.0225 * far * far;
  const wave = (kx, kz, w, o) => { const p = X * kx + Z * kz + w * noise(X * 0.035 + o, Z * 0.05 + o), t = p - Math.floor(p); return (t < 0.7 ? smooth(0, 0.7, t) : 1 - smooth(0.7, 1, t)) * (0.35 + 0.95 * noise(X * 0.05 + o + 9, Z * 0.06)); };
  return amp * s * (wave(0.022, 0.062, 1.5, 3) + 0.35 * wave(-0.05, 0.13, 1.1, 40));
}
function sand(add, height, map) {
  const x0 = map.u0 - 4, x1 = map.u1 + 4, z0 = -77, z1 = 86, d = 0.4, nx = Math.ceil((x1 - x0) / d), nz = Math.ceil((z1 - z0) / d);
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position; g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); add(g, M.ash, 0, 0, 0);
  add(new THREE.PlaneGeometry(600, 400), M.glow, 0, 0, -78, { shadow: false });
}
const done = (scene, height) => { scene.updateMatrixWorld(true); return { scene, height, colliders: [], drips: [[0, 0, -90]], boxes: [] }; };

/** Sosok berjubah dalam relief, menghadap ke timur. Sebagian membawa piringan. */
function figure({ box, add }, x, y, z, h, disc) {
  const w = h * 0.34, o = { tone: 1.15 };
  const s = new THREE.Shape(); s.moveTo(-w * 0.66, 0); s.lineTo(w * 0.52, 0); s.lineTo(w * 0.3, h * 0.55); s.lineTo(w * 0.42, h * 0.74); s.quadraticCurveTo(w * 0.36, h * 0.82, w * 0.14, h * 0.84); s.lineTo(-w * 0.16, h * 0.84); s.quadraticCurveTo(-w * 0.44, h * 0.81, -w * 0.46, h * 0.7); s.lineTo(-w * 0.36, h * 0.52); s.closePath();
  add(new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false }), M.trim, x, y, z, o);
  for (const [q, l] of [[-0.36, 0.44], [-0.16, 0.5], [0.05, 0.5], [0.25, 0.46]]) box(M.wall, x + w * q, y + h * l / 2, z + 1.2, w * 0.055, h * l, 0.45, { rot: [0, 0, -q * 0.12], tone: 1.1 }); // lipatan jubah
  const c = new THREE.Shape(); c.moveTo(-w * 0.27, h * 0.8); c.quadraticCurveTo(-w * 0.3, h * 0.97, 0, h); c.quadraticCurveTo(w * 0.2, h * 0.985, w * 0.22, h * 0.93); c.lineTo(w * 0.24, h * 0.8); c.closePath(); add(new THREE.ExtrudeGeometry(c, { depth: 1.5, bevelEnabled: false }), M.trim, x, y, z, { tone: 1.2 }); // tudung
  add(new THREE.CylinderGeometry(1, 1, 0.1, 20).rotateX(Math.PI / 2), M.void, x + w * 0.04, y + h * 0.895, z + 1.55, { scale: [w * 0.13, h * 0.058, 1] }); if (!disc) box(M.trim, x + w * 0.3, y + h * 0.6, z + 1.2, w * 0.7, h * 0.045, 0.8, { rot: [0, 0, 0.25], tone: 1.2 });
  if (disc) { box(M.trim, x + w * 0.42, y + h * 0.6, z + 1.1, w * 0.75, h * 0.05, 0.9, { rot: [0, 0, 0.35], tone: 1.2 }); add(new THREE.TorusGeometry(h * 0.13, h * 0.026, 6, 28), M.trim, x + w * 0.95, y + h * 0.74, z + 1, { tone: 1.35 }); add(new THREE.CylinderGeometry(h * 0.05, h * 0.05, 1, 12).rotateX(Math.PI / 2), M.trim, x + w * 0.95, y + h * 0.74, z + 0.8, { tone: 1.3 }); }
  else box(M.trim, x + w * 0.72, y + h * 0.48, z + 0.8, h * 0.028, h * 0.96, 0.8, { tone: 1.2 }); // tongkat
}

/** Peta 1: tembok relief sepanjang jalan. Temboknya tetap setinggi itu; pasirnyalah yang naik ke arah timur. */
const CHRON = { u0: -72, v0: -16, u1: 72, v1: 50 };
function chronicle() {
  const scene = new THREE.Scene(), k = kit(scene), { box, add, rnd } = k, Z = -22;
  const rise = (x) => 19 * smooth(-6, 66, x);
  const height = (x, z) => {
    const e = smooth(-46, 34, x), wall = rise(x) * smooth(-6, -21, z) * (z < -30 ? 0.75 : 1), open = smooth(3.4, 7.5, Math.abs(z - 11));
    const drift = smooth(0.5, 0.68, noise(x * 0.09 + 5, z * 0.16) + 0.42 * smooth(8, 66, x)) * 0.55 * smooth(-14, 14, x); // lidah pasir di atas jalan
    return -0.12 + wall + dune(x, z, 3.4 * e) * mix(0.03, 1, open) * (z > 11 ? 0.45 : 1) + 0.5 * noise(x * 0.2, z * 0.3) * open + drift * (1 - open);
  };
  sand(add, height, CHRON);
  for (let i = 0, x = -76; x < 76; i++) { const w = 2.6 + rnd() * 2.2; for (const q of [-1, 0, 1]) if (rnd() > 0.05 + 0.2 * smooth(0, 60, x)) box(M.path, x + w / 2, 0.02, 11 + q * 2.7 + (rnd() - 0.5) * 0.2, w - 0.12, 0.34, 2.55, { rot: [(rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.03] }); x += w; }
  // Tembok: panel antar pilaster, beberapa bagian atas runtuh
  const cut = { [-3]: 0, [-2]: 6, [-1]: 0, 0: 0, 1: 11, 2: 0, 3: 3 };
  for (let i = -4; i <= 4; i++) {
    const x = i * 17, h = 29 - (cut[i] ?? 0); box(M.wall, x, h / 2, Z - 2, 17, h, 5, { tone: 0.95 });
    if (!cut[i]) { box(M.trim, x, 30, Z - 1.6, 17.4, 2.2, 7); box(M.trim, x, 27.4, Z + 0.4, 17, 0.7, 1); } else for (let j = 0; j < 5; j++) box(M.wall, x - 6.6 + j * 3.3, h + rnd() * 1.6, Z - 2, 3.1, 1.6 + rnd() * 3, 4.6, { tone: 0.95, rot: [0, 0, (rnd() - 0.5) * 0.08] });
    box(M.wall, x - 8.5, (h - 1) / 2, Z + 0.6, 2.2, h - 1, 2.4); box(M.trim, x - 8.5, 1, Z + 0.8, 3.4, 2, 3.4);
    if (i !== 1) { figure(k, x - 3.4, 6, Z + 0.4, 17, (i + 8) % 3 === 0); figure(k, x + 3, 6, Z + 0.4, i % 2 ? 15.5 : 17, (i + 8) % 3 === 1); }
    box(M.roof, x, 3.6, Z + 0.6, 14.6, 3, 0.5); // pita tulisan
  }
  // Batu bertulis di tepi jalan
  [[-60, 7, 0], [-44, 9, 0.02], [-28, 6, -0.03], [-11, 8.5, 0.03], [7, 7.5, -0.09], [24, 8, 0.12], [41, 8, -0.2], [58, 8.5, 0.24]].forEach(([x, h, r], i) => {
    const sink = 0.55 * i * smooth(-10, 40, x), g = new THREE.Group(); g.position.set(x, -sink, 3.2); g.rotation.set(r * 0.5, r * 1.4, r); scene.add(g);
    box(M.wall, 0, h / 2, 0, 3.1, h, 1.1, { to: g, tone: 1.1 }); box(M.roof, 0, h * 0.54, 0.6, 2.5, h * 0.76, 0.16, { to: g }); box(M.trim, 0, 0.4, 0, 4, 0.8, 2, { to: g }); box(M.trim, 0, h + 0.2, 0, 3.6, 0.5, 1.5, { to: g });
  });
  // Runtuhan panel ke-1
  [[15, 3.4, -14, 8, 6, 3.4, 0.5], [22, 3.4, -11, 5, 4, 3, -0.4], [9, 1.6, -12, 4, 3, 3, 0.9]].forEach(([x, y, z, w, h, d, r]) => box(M.wall, x, y, z, w, h, d, { rot: [r * 0.5, r, r * 0.7] }));
  for (let i = 0; i < 60; i++) { const a = 0.25 + rnd() ** 2 * 1.3, x = -70 + rnd() * 140, z = i % 3 ? -16 + rnd() * 17 : 18 + rnd() * 14; box(i % 3 ? M.wall : M.trim, x, height(x, z) + a * 0.15, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  for (const x of [-36, 16]) { box(M.wood, x, 1.7, 7, 0.16, 3.4, 0.16); }
  return done(scene, height);
}

/** Jari: tabung menerus yang menekuk ke depan, menebal di sendi, membulat di ujung. curl = tekukan tiap sendi. */
function finger({ add }, to, x, z, len, r, lean, curl) {
  const N = 60, K = 18, pos = [], idx = []; let y = 0, d = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = curl * (0.35 * smooth(0, 0.12, t) + smooth(0.38, 0.5, t) + 0.8 * smooth(0.68, 0.78, t)), e = (v) => Math.exp(-(((t - v) / 0.045) ** 2));
    const crease = 0.1 * (e(0.43) + e(0.73)), swell = 0.07 * (Math.exp(-(((t - 0.22) / 0.13) ** 2)) + Math.exp(-(((t - 0.58) / 0.1) ** 2)) + Math.exp(-(((t - 0.88) / 0.07) ** 2)));
    const rad = r * (1 - 0.24 * t - crease + swell) * Math.sqrt(Math.max(0, 1 - smooth(0.9, 1, t) ** 2 * 1)); if (i) { y += (len / N) * Math.cos(a); d += (len / N) * Math.sin(a); }
    for (let j = 0; j < K; j++) { const q = (j / K) * Math.PI * 2, u = Math.cos(q) * rad, w = Math.sin(q) * rad * 0.92; pos.push(x + u + lean * y, y - Math.sin(a) * w, z + d + Math.cos(a) * w); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * K + j, b = i * K + ((j + 1) % K); idx.push(a, a + K, b, b, a + K, b + K); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, M.wall, 0, 0, 0, { to, tone: 1.1 });
}

function towerTop({ box, rnd, scene }, x, y, z, w, h, rot, o = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(...rot); scene.add(g); const n = o.n ?? 4, t = o.tone ?? 1, c = w / (n * 2 - 1);
  box(M.wall, 0, h / 2 - 6, 0, w, h + 12, w, { to: g, tone: t }); box(M.trim, 0, h - w * 0.16, 0, w * 1.14, w * 0.12, w * 1.14, { to: g, tone: t }); box(M.trim, 0, h * 0.45, 0, w * 1.06, w * 0.06, w * 1.06, { to: g, tone: t });
  for (let i = 0; i < n; i++) for (const q of [-1, 1]) { if (o.broken && i >= n - o.broken) continue; box(M.wall, -w / 2 + c * (i * 2 + 0.5), h + c * 0.6, q * (w / 2 - c / 2), c, c * 1.3, c, { to: g, tone: t }); if (i && i < n - 1) box(M.wall, q * (w / 2 - c / 2), h + c * 0.6, -w / 2 + c * (i * 2 + 0.5), c, c * 1.3, c, { to: g, tone: t }); }
  if (w > 3) for (const q of [-0.22, 0.22]) { box(M.trim, q * w, h * 0.68, w / 2 + 0.05, w * 0.2, h * 0.24, 0.3, { to: g, tone: t }); box(M.void, q * w, h * 0.68, w / 2 + 0.22, w * 0.11, h * 0.19, 0.1, { to: g }); }
  return g;
}
/** Penunjuk jalan para penggali: tiang kayu dengan kain panjang yang tertiup ke barat. */
function pole({ box, add, scene }, x, y, z, h, r = 0, cloth = true) {
  const g = new THREE.Group(); g.position.set(x, y - 0.5, z); g.rotation.z = r; scene.add(g); box(M.wood, 0, h / 2, 0, 0.17, h, 0.17, { to: g }); box(M.wood, -0.35, h - 0.25, 0, 0.95, 0.12, 0.12, { to: g });
  if (!cloth) return; const c = new THREE.PlaneGeometry(2.9, 0.95, 24, 6), p = c.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (1.45 - p.getX(i)) / 2.9; p.setZ(i, Math.sin(t * 8) * 0.28 * t); p.setY(i, p.getY(i) * (1 - t * 0.45) - t * t * 0.55 + Math.sin(t * 9 + 1) * 0.1 * t); } c.computeVertexNormals();
  add(c, M.cloth, -1.5, h - 0.85, 0, { to: g, tone: 1.15 });
}

/** Peta 2: tidak ada jalan lagi, hanya tiang berpanji. Tujuan masih sangat kecil di cakrawala kanan. */
const DRIFT = { u0: -72, v0: -20, u1: 72, v1: 52 };
function drift() {
  const scene = new THREE.Scene(), k = { ...kit(scene, 31), scene }, { box, add, rnd } = k;
  const height = (x, z) => dune(x, z, 7.5) * mix(0.2, 1, smooth(2, 11, Math.abs(z - 11))) * (z > 11 ? 0.55 : 1) + 3.6 * bump(x, z, -6, -22, 15, 7) + 0.35 * noise(x * 0.12, z * 0.2);
  sand(add, height, DRIFT);
  // Tangan patung raksasa
  const g = new THREE.Group(); g.position.set(-7, 2.4, -23); g.rotation.set(-0.12, 0.3, 0.12); scene.add(g);
  { const p = new THREE.SphereGeometry(1, 40, 28); add(p, M.wall, 0, 1.5, -0.4, { to: g, scale: [7.4, 9, 2.9], tone: 1.1 }); add(p, M.wall, -4.4, 0, 1.4, { to: g, scale: [3.2, 6, 2.6], tone: 1.1 }); } // telapak dan pangkal ibu jari
  [[-4.9, 13, 1.6, -0.2, 7], [-1.6, 15.5, 1.75, -0.06, 8.6], [1.9, 14.2, 1.68, 0.07, 8.4]].forEach(([x, l, r, a, y]) => { const f = new THREE.Group(); f.position.y = y; g.add(f); finger(k, f, x, -0.4, l, r, a, 0.42); });
  { const f = new THREE.Group(); f.position.y = 6.6; g.add(f); finger(k, f, 5.1, -0.4, 5, 1.5, 0.24, 0.1); } // jari yang patah
  { const t = new THREE.Group(); t.position.set(-6, 1.4, 1.6); t.rotation.z = 0.78; g.add(t); finger(k, t, 0, 0, 10.5, 1.75, 0, 0.3); }
  { const t = new THREE.Group(); t.position.set(12, height(12, -11) + 0.5, -11); t.rotation.set(0.15, 0.5, -1.45); scene.add(t); finger(k, t, 0, 0, 9, 1.5, 0, 0.25); } // ujung jari yang jatuh
  // Sisa Chronicle Wall: hanya puncaknya, makin ke kanan makin habis
  [[-66, 5.4, 12], [-52, 3.4, 11], [-39, 1.8, 9]].forEach(([x, h, w], i) => { const y = height(x, -30); box(M.wall, x, y + h / 2 - 1.5, -31, w, h + 3, 4, { rot: [0, 0, -0.02 * i] }); box(M.trim, x, y + h, -30.8, w + 0.5, 1.3, 5, { rot: [0, 0, -0.02 * i] }); });
  // Batu bertulis yang tinggal kepalanya
  [[-46, 2.6, -2, 0.12], [-24, 2, 1, -0.2], [22, 2.2, -1, 0.3], [47, 1.6, -4, -0.25]].forEach(([x, h, z, r]) => { const q = new THREE.Group(); q.position.set(x, height(x, z), z); q.rotation.set(r * 0.4, r * 1.6, r); scene.add(q); box(M.wall, 0, h / 2 - 1, 0, 3.1, h + 2, 1.1, { to: q, tone: 1.1 }); box(M.roof, 0, h / 2 - 0.7, 0.6, 2.5, h + 0.8, 0.16, { to: q }); box(M.trim, 0, h + 0.15, 0, 3.6, 0.5, 1.5, { to: q }); });
  [[-62, 7.4], [-47, 7.8], [-31, 7.2], [-15, 7.6], [2, 7.3], [18, 7.8], [34, 7.2], [50, 7.7], [65, 7.4]].forEach(([x, z], i) => pole(k, x, height(x, z), z, 4.6 + rnd() * 0.6, (rnd() - 0.5) * 0.22, i !== 3));
  for (let i = 0; i < 22; i++) { const a = 0.25 + rnd() ** 2 * 1.1, x = -68 + rnd() * 136, z = -30 + rnd() * 55; box(M.wall, x, height(x, z) + a * 0.1, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  // Cakrawala: ujung menara The Buried Reach
  const F = -75, y = 1.1; [[32, 0.8, 2.2, -0.05], [33.6, 1.15, 4, 0.03], [38.6, 0.85, 2.7, 0.14], [41.4, 0.6, 1.5, -0.12]].forEach(([x, w, h, r]) => { box(M.wall, x, y + h / 2, F, w, h + 1, 0.8, { rot: [0, 0, r], tone: 0.9 }); box(M.wall, x - Math.sin(r) * h * 0.5, y + h + 0.45, F, w * 1.25, 0.35, 0.9, { rot: [0, 0, r], tone: 0.9 }); }); add(new THREE.SphereGeometry(1.45, 20, 12), M.wall, 36.2, y + 0.4, F, { tone: 0.9 });
  return done(scene, height);
}

/** Wajah patung: elipsoid yang didorong oleh hidung, alis, kelopak mata tertutup, bibir, dan dagu. */
function face(W, H, D) {
  const n = 190, m = 230, g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position, e = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) * 3.7, b = p.getY(i) * 3.0, x = Math.sin(a) * Math.cos(b), y = Math.sin(b), z = Math.cos(a) * Math.cos(b), q = Math.abs(x), front = smooth(0.1, 0.5, z);
    const nose = e(x, 0, 0.075 + 0.075 * smooth(0.25, -0.15, y)) * smooth(0.34, 0.24, y) * smooth(-0.21, -0.14, y) * mix(0.35, 1, smooth(0.28, -0.12, y));
    const brow = e(y, 0.31 - 0.25 * (q - 0.3) ** 2, 0.05) * smooth(0.72, 0.5, q), socket = e(q, 0.31, 0.19) * e(y, 0.17, 0.095), lid = e(q, 0.31, 0.15) * e(y, 0.135, 0.055), slit = e(y, 0.085 + 0.5 * (q - 0.31) ** 2, 0.014) * smooth(0.19, 0.13, Math.abs(q - 0.31));
    const lips = e(x, 0, 0.21) * (e(y, -0.335, 0.034) + 0.95 * e(y, -0.42, 0.04)) - 0.8 * smooth(0.27, 0.2, q) * e(y, -0.375, 0.012), chin = e(x, 0, 0.25) * e(y, -0.64, 0.1), cheek = e(q, 0.45, 0.17) * e(y, -0.08, 0.16);
    p.setXYZ(i, x * W * (1 - 0.16 * smooth(-0.1, -0.9, y)), y * H, z * D + front * (3.0 * nose + 1.2 * brow - 2.3 * socket + 1.9 * lid - 0.8 * slit + 1.2 * lips + 0.8 * chin + 0.5 * cheek) * (W / 8));
  }
  g.computeVertexNormals(); return g;
}

/** Tujuan: yang terlihat hanya puncak kastil, wajah patung, dan tembok jendela yang sedang digali. */
const REACH = { u0: -72, v0: -20, u1: 72, v1: 54 };
function reach() {
  const scene = new THREE.Scene(), k = { ...kit(scene, 47), scene }, { box, add, rnd } = k;
  const height = (x, z) => dune(x, z, 5.6) * mix(0.16, 1, smooth(3, 12, Math.abs(z - 10))) * (z > 11 ? 0.5 : 1) * (1 - 0.85 * bump(x, z, -18, -4, 15, 11)) + 5 * bump(x, z, -10, -36, 26, 9) + 2.4 * bump(x, z, 28, -15, 14, 7) + 3 * bump(x, z, 2, -17, 7, 8) + 0.3 * noise(x * 0.14, z * 0.2);
  sand(add, height, REACH);
  // Puncak kastil: menara utama masih tinggi, yang lain miring
  towerTop(k, -5, 1, -38, 11, 31, [0, 0.12, 0.025], { n: 4, broken: 1 }); towerTop(k, 12.5, 2, -42, 7.5, 18, [0.05, -0.3, -0.16]); towerTop(k, -20.5, 2, -45, 6, 21, [0, 0.2, 0.05], { n: 3 });
  towerTop(k, 51, 1, -34, 8, 20, [0.06, -0.25, -0.2], { broken: 1 }); towerTop(k, -58, 1, -40, 8, 13, [0, 0.4, 0.26], { n: 3, broken: 1 }); towerTop(k, 62, 1, -44, 6, 11, [0, 0.2, 0.12], { n: 3, tone: 0.9 }); towerTop(k, -65, 0, -52, 5, 8, [0, 0, -0.1], { n: 3, tone: 0.9 });
  // Kubah
  add(new THREE.SphereGeometry(11, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), M.wall, -39, 2, -44, { scale: [1, 1.12, 1] }); for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(11.15, 0.42, 6, 40, Math.PI), M.trim, -39, 2, -44, { rot: [0, (i / 8) * Math.PI + 0.2, 0], scale: [1, 1.12, 1] }); box(M.trim, -39, 15, -44, 2.4, 2.6, 2.4);
  box(M.wall, -14, 6.5, -40, 20, 9, 5, { tone: 0.95 }); for (let i = 0; i < 7; i++) box(M.wall, -23 + i * 3.1, 11.8, -38.5, 1.9, 2, 1.6); // tembok penghubung, hanya tepi atasnya
  // Wajah patung
  { const g = new THREE.Group(); g.position.set(29, 11.6, -18); g.rotation.set(-0.2, 0.2, -0.13); scene.add(g); add(face(8.6, 13, 8), M.wall, 0, 0, 0, { to: g, tone: 1.1 }); box(M.trim, 0, 7.6, 0.2, 16.4, 2, 13.2, { to: g }); for (let i = 0; i < 5; i++) box(M.wall, -5.6 + i * 2.8, 10 + (i === 2 ? 0.8 : 0) - (i === 4 ? 1 : 0), 3.2, 2.1, 4.6 + (i === 2 ? 1.6 : 0), 6, { to: g }); }
  // Tembok dengan ukiran bentuk jendela asli
  { const g = new THREE.Group(); g.position.set(-18, 2.6, -14); g.rotation.set(-0.12, 0.08, 0.05); scene.add(g); const R = 9.6, ring = (a, b, d, t) => { const s = new THREE.Shape(); s.absarc(0, 0, b, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, a, 0, Math.PI * 2, true); s.holes.push(h); add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 80 }), M.trim, 0, 3, 0.9, { to: g, tone: t }); };
    box(M.wall, 0, 2.6, -0.6, 27, 24, 3, { to: g }); box(M.trim, -0.6, 15, -0.4, 28, 1.6, 4, { to: g }); for (const q of [-1, 1]) box(M.wall, q * 13, 3, 0.6, 2.4, 23, 2.6, { to: g });
    ring(R, R + 1.1, 1.2, 1.3); ring(7.2, 7.75, 0.8, 1.2); ring(4.7, 5.25, 0.8, 1.2); ring(2.3, 2.9, 0.9, 1.25); add(new THREE.CylinderGeometry(1.15, 1.15, 1, 20).rotateX(Math.PI / 2), M.trim, 0, 3, 1.3, { to: g, tone: 1.35 });
    for (const [n, a, b, o] of [[32, 7.75, R, 0], [16, 5.25, 7.2, 0], [16, 2.9, 4.7, 0.5], [8, 1.2, 2.3, 0]]) for (let i = 0; i < n; i++) { const t = ((i + o) / n) * Math.PI * 2; box(M.trim, Math.cos(t) * (a + b) / 2, 3 + Math.sin(t) * (a + b) / 2, 1.2, b - a, n > 16 ? 0.22 : 0.3, 0.6, { to: g, rot: [0, 0, t], tone: 1.2 }); }
    for (const q of [-1, 1]) box(M.roof, q * 13, 4, 1.96, 1.5, 17, 0.12, { to: g }); }
  { const box = (m, x, ...r) => k.box(m, x - 40, ...r), add = (g, m, x, ...r) => k.add(g, m, x - 40, ...r), at = (x, z) => height(x - 40, z);
  // Perancah kayu di sisi kanan tembok
  for (const x of [27.5, 31.5, 35.5]) for (const z of [-9.6, -7.6]) box(M.wood, x, 5.4, z, 0.24, 13, 0.24, { rot: [0, 0, 0.01 * (x - 31)] }); for (const y of [3.4, 7, 10.6]) { box(M.wood, 31.5, y, -8.6, 9, 0.2, 2.3); box(M.wood, 31.5, y + 1.1, -7.5, 9, 0.12, 0.12); } box(M.wood, 29.5, 5.2, -7.5, 0.16, 5, 0.16, { rot: [0, 0, 0.75] });
  for (const q of [-0.35, 0.35]) box(M.wood, 26 + q, 3.6, -7.2, 0.12, 8, 0.12, { rot: [-0.18, 0, 0] }); for (let i = 0; i < 11; i++) box(M.wood, 26, 0.5 + i * 0.66, -6.65 - i * 0.12, 0.8, 0.1, 0.1);
  // Kemah penggali
  for (const [x, z, s, r] of [[1, 1.5, 1.35, 0.2], [6.4, 0.2, 1.1, -0.3], [35.5, 2, 1.25, 0.5]]) { const y = at(x, z); add(new THREE.ConeGeometry(2.1 * s, 2.7 * s, 4).rotateY(Math.PI / 4 + r), M.cloth, x, y + 1.25 * s, z, { tone: 1.1 }); box(M.wood, x, y + 2.8 * s, z, 0.1, 0.9, 0.1); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; box(M.rock, 12 + Math.cos(a) * 0.95, at(12, 4) + 0.12, 4 + Math.sin(a) * 0.95, 0.5, 0.4, 0.5, { rot: [0, a, 0] }); }
  for (const x of [20, 33]) box(M.wood, x, at(x, -5) + 1.4, -5, 0.16, 3, 0.16);
  }
  [[-64, 7], [-50, 7.4], [-6, 7], [9, 7.4], [24, 7.2], [39, 7.5], [54, 7.2]].forEach(([x, z]) => pole(k, x, height(x, z), z, 4.8, (rnd() - 0.5) * 0.2)); for (const [x, z] of [[-3, -9]]) pole(k, x, height(x, z), z, 5, 0.06);
  for (let i = 0; i < 46; i++) { const a = 0.25 + rnd() ** 2 * 1.2, x = -68 + rnd() * 136, z = i % 2 ? -30 + rnd() * 34 : 17 + rnd() * 14; box(i % 3 ? M.wall : M.trim, x, height(x, z) + a * 0.1, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  return done(scene, height);
}

const SUN = [0.8, 0.4, 0.34], base = { near: -85, far: 95, sun: 120, moon: SUN, slab: [4.2, 2.1], sand: true };
const wide = (name, build, area, lights, map, near) => ({
  [name]: { ...base, build, area, lights, map, ppu: 24, parts: [{ world: name + 'near', lods: [1] }, { world: name, lods: [1.7, 2.6] }] },
  [name + 'near']: { ...base, build, area, lights, map: near, ppu: 36 },
});
export const EAST = {
  ...wide('chronicle', chronicle, 9, [[0, -120, 0], [-36, 3.45, 7], [16, 3.45, 7]], CHRON, { u0: -4, v0: -9, u1: 48, v1: 26 }),
  ...wide('drift', drift, 11, [[0, -120, 0], [0, -120, 0], [0, -120, 0]], DRIFT, { u0: -34, v0: -10, u1: 20, v1: 26 }),
  ...wide('reach', reach, 13, [[-28, 0.75, 4], [-20, 3.1, -5], [-7, 3.1, -5]], REACH, { u0: -48, v0: -10, u1: 6, v1: 26 }),
};
