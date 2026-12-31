// Rute selatan ke The Cinderworks: slag = peta 1, ember = peta 2, cinder = tujuan. Kamera menghadap selatan, jalan naik ke atas layar.
import * as THREE from 'three';
import { M } from '../scene.mjs';
import { LINES, near } from './south-lines.mjs';
export const kit = (scene, s0 = 11) => {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const add = (g, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.scale) m.scale.set(...o.scale); m.userData = { mat, shadow: o.shadow ?? true, tone: o.tone ?? 1, ghost: o.ghost }; scene.add(m); return m; };
  let seed = s0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (mat, x, y, z, w, h, d, o = {}) => add(cube, mat, x, y, z, { ...o, scale: [w, h, d] });
  const flat = (g) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
  return { scene, add, rnd, box, flat };
};
/** Roda gigi: gigi persegi, jari-jari, lubang poros. skip = jari-jari yang patah, cut = gigi yang hilang. */
export function gear(R, teeth, spokes, thick, { skip = [], cut = [], rim = 0.2, hub = 0.24 } = {}) {
  const s = new THREE.Shape(), step = (Math.PI * 2) / teeth, r0 = R * 0.89;
  for (let i = 0; i < teeth; i++) { const a = i * step, r = cut.includes(i) ? r0 * 0.97 : R; [[r0, 0], [r0, 0.24], [r, 0.31], [r, 0.69], [r0, 0.76]].forEach(([q, t], j) => s[i || j ? 'lineTo' : 'moveTo'](Math.cos(a + t * step) * q, Math.sin(a + t * step) * q)); }
  s.closePath();
  const ri = R * (0.89 - rim), rh = R * hub, sp = (Math.PI * 2) / spokes, w = R * 0.055, hole = (a0, a1) => { const p = new THREE.Path(), n = 14, da = Math.asin(w / ri), db = Math.asin(Math.min(0.9, w / (rh * 1.05))); for (let i = 0; i <= n; i++) { const a = a0 + da + ((a1 - a0 - 2 * da) * i) / n; p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * ri, Math.sin(a) * ri); } for (let i = 0; i <= n; i++) { const a = a1 - db - ((a1 - a0 - 2 * db) * i) / n; p.lineTo(Math.cos(a) * rh * 1.05, Math.sin(a) * rh * 1.05); } p.closePath(); s.holes.push(p); };
  let i = 0; while (skip.includes(i)) i++; const first = i; do { let j = i + 1; while (skip.includes(j % spokes)) j++; hole(i * sp, j * sp); i = j; } while (i < first + spokes);
  const c = new THREE.Path(); c.absarc(0, 0, rh * 0.42, 0, Math.PI * 2, true); s.holes.push(c);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, -thick / 2); return g;
}
const SKY = (add) => { add(new THREE.PlaneGeometry(600, 240).rotateX(-Math.PI / 2), M.rock, 0, 0, 30, { tone: 0.8 }); add(new THREE.PlaneGeometry(600, 400), M.glow, 0, 60, -79, { shadow: false }); };
/** Pipa di antara dua titik, dengan gelang sambungan. */
export function pipes({ add, flat }) {
  return (a, b, r, { mat = M.iron, seg = 14, ring = 9, open = true, tone = 1, r2 = r } = {}) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const put = (g, p, t = tone, m = mat) => { const o = add(g, m, p.x, p.y, p.z, { tone: t }); o.quaternion.copy(q); return o; };
    put(flat(new THREE.CylinderGeometry(r2, r, L, seg, 1, open)), A.clone().add(B).multiplyScalar(0.5));
    for (let t = ring / 2; t < L; t += ring) put(flat(new THREE.CylinderGeometry((r + (r2 - r) * t / L) * 1.13, (r + (r2 - r) * t / L) * 1.13, 1.1, seg)), A.clone().addScaledVector(d, t / L), tone * 1.15, open ? mat : mat).scale.y = 1;
  };
}
/** Cerobong bersegi delapan yang mengecil ke atas. broken = tinggi yang hilang di satu sisi. */
export const stack = ({ add, box, flat, rnd }, x, z, h, r, { broken = false, tone = 1, n = 8 } = {}) => {
  const bands = Math.max(3, Math.round(h / 20)), at = (y) => r * (1 - 0.42 * (y / h));
  add(flat(new THREE.CylinderGeometry(at(h), r, h, n)), M.wall, x, h / 2, z, { tone }); box(M.trim, x, 1.6, z, r * 2.5, 3.2, r * 2.5, { tone });
  for (let i = 1; i <= bands; i++) { const y = (h * i) / bands - 1.2, q = at(y); add(flat(new THREE.CylinderGeometry(q + 0.55, q + 0.55, i === bands ? 2.6 : 1.3, n)), M.iron, x, y, z, { tone }); }
  if (broken) for (let i = 0; i < 5; i++) { const a = i * 0.8 + 2.3, q = at(h) * 0.86; box(M.wall, x + Math.cos(a) * q, h + 1 + rnd() * 2.4, z + Math.sin(a) * q, 1.7, 4 + rnd() * 6, 1.4, { rot: [0, -a, 0], tone }); }
  else add(new THREE.CylinderGeometry(at(h) * 0.8, at(h) * 0.8, 0.7, n), M.glow, x, h + 0.45, z, { shadow: false });
};
export const heap = ({ add, flat, rnd }, x, z, r, h) => { const g = new THREE.ConeGeometry(r, h, 9, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > h / 2 - 0.1) continue; p.setX(i, p.getX(i) * (0.82 + rnd() * 0.36)); p.setZ(i, p.getZ(i) * (0.82 + rnd() * 0.36)); } add(flat(g), M.rock, x, h / 2 - 0.3, z, { tone: 0.95 }); };
export const rubble = ({ box, rnd }, hit, n, [x0, x1], [z0, z1], big, keep = () => true) => { for (let i = 0; i < n; i++) { const a = 0.22 + rnd() ** 2 * big, x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), r = [rnd() - 0.5, rnd() * 3, rnd() - 0.5]; if (keep(x, z, a)) { if (a > 0.6) hit.push([x, z, a * 0.7]); box(i % 4 ? M.wall : M.iron, x, a * 0.3, z, a * 1.3, a * 0.8, a, { rot: r }); } } };
/** Lentera penjaga api: tiang besi dengan anglo. */
export const lamp = ({ box }, [x, y, z]) => { box(M.iron, x, (y - 0.5) / 2, z, 0.18, y - 0.5, 0.18); box(M.iron, x, y - 0.45, z, 0.75, 0.16, 0.75); box(M.trim, x, 0.2, z, 0.9, 0.4, 0.9); };

const BASE = { near: -95, far: 95, sun: 130 };
const SLAG = { ...BASE, lights: [[0, -120, 0], [-24, 3.2, 18], [-17.5, 3.2, -8]], build: slag, area: 9, slab: [4.6, 2.3] };
const EMBER = { ...BASE, lights: [[0, -120, 0], [-1, 3.2, 14], [16, 3.2, -17]], build: ember, area: 11, slab: [4, 2] };
const CINDER = { ...BASE, lights: [[19, 1.7, 10], [-21, 3.4, 9], [-9, 3.4, 9]], build: cinder, area: 13, slab: [8, 4.2] };
export const AREAS = {
  slag: { ...SLAG, map: { u0: -80, v0: -18, u1: 62, v1: 54 }, ppu: 24, parts: [{ world: 'slagnear', lods: [1] }, { world: 'slag', lods: [1.7, 2.6] }] },
  slagnear: { ...SLAG, map: { u0: -80, v0: -18, u1: 34, v1: 28 }, ppu: 28 },
  ember: { ...EMBER, map: { u0: -56, v0: -22, u1: 62, v1: 56 }, ppu: 24, parts: [{ world: 'embernear', lods: [1] }, { world: 'ember', lods: [1.7, 2.6] }] },
  embernear: { ...EMBER, map: { u0: -36, v0: -21, u1: 34, v1: 28 }, ppu: 32 },
  cinder: { ...CINDER, map: { u0: -112, v0: -32, u1: 112, v1: 124 }, ppu: 13, parts: [{ world: 'cindernear', lods: [1.25] }, { world: 'cinder', lods: [3.2, 5.2] }] },
  cindernear: { ...CINDER, map: { u0: -72, v0: -32, u1: 62, v1: 34 }, ppu: 24 },
};

/** Peta 1: ladang terak. Pipa panas raksasa yang patah, dulu mengalirkan panas dari The Cinderworks ke The Glass Nave. */
function slag() {
  const colliders = [], boxes = [], scene = new THREE.Scene(), k = kit(scene, 23), { add, box, rnd } = k, pipe = pipes(k); SKY(add);
  const P = (t) => [54 - t * 0.62, 9.5, 14 - t]; // garis pipa: dari kanan depan ke cakrawala
  pipe(P(-22), P(20), 6, { mat: M.iron, ring: 10 }); pipe([29, 9.5, -27], [16, 6.4, -50], 6, { ring: 9, r2: 3.9 }); pipe([14.6, 6, -53], [6, 2.6, -74], 3.8, { ring: 6, r2: 1.5 });
  pipe([24, 3.6, -11], [9, 4.6, -18], 5.2, { ring: 7 }); for (let t = 0; t <= 1; t += 0.2) colliders.push([24 - 15 * t, -11 - 7 * t, 5.6]); // ruas yang jatuh
  for (const t of [-14, 4, 16]) { const [x, , z] = P(t); for (const q of [-1, 1]) box(M.wall, x + q * 5.4, 4, z, 3, 8, 4.4, { rot: [0, 0.55, -q * 0.12] }); box(M.trim, x, 1.2, z, 16, 2.4, 6, { rot: [0, 0.55, 0] }); }
  for (const [x, z, s] of [[26, -32, 0.95], [18.5, -46, 0.72], [12, -59, 0.5], [8.4, -68, 0.34]]) { for (const q of [-1, 1]) box(M.wall, x + q * 5.4 * s, 4 * s, z, 3 * s, 8 * s, 4 * s, { rot: [0, 0.5, -q * 0.12] }); box(M.trim, x, 1.2 * s, z, 16 * s, 2.4 * s, 5 * s, { rot: [0, 0.5, 0] }); }
  { const [x, y, z] = P(20.6); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; box(M.iron, x + Math.cos(a) * 5.6, y + Math.sin(a) * 5.6, z - 1, 1.6, 0.5, 3 + rnd() * 3, { rot: [rnd() * 0.6, 0.55, a] }); } }
  // Pilon jalan The Glass Nave yang terakhir, lalu tiang besi
  for (const [x, z, h, r] of [[-36, 18.5, 9, 0], [-1, 28, 5, 0.05], [-17, 2, 11, 0], [-2.5, -20, 6, -0.06]]) { boxes.push([x - 1.7, z - 1.7, x + 1.7, z + 1.7]); box(M.trim, x, 0.4, z, 3.4, 0.8, 3.4); box(M.wall, x, h / 2 + 0.8, z, 2.2, h, 2.2, { rot: [0, 0, r] }); }
  box(M.wall, 1.5, 1, 14, 8, 2.1, 2.2, { rot: [0.04, 0.5, 0.03] }); for (const t of [-3, -1, 1, 3]) colliders.push([1.5 + t * 0.88, 14 - t * 0.48, 1.3]);
  // Timbunan terak
  for (const [x, z, r, h] of [[-44, -14, 15, 9], [-28, -30, 13, 8], [-54, -40, 20, 13], [-20, -52, 12, 6], [20, -52, 12, 5], [40, -62, 18, 9], [-36, 38, 9, 3], [30, 31, 10, 4], [-58, 2, 9, 5]]) { heap(k, x, z, r, h); colliders.push([x, z, r * 0.88]); }
  // Pohon hangus
  for (const [x, z, h, r] of [[-26, 10, 6.4, 0.12], [-31, -3, 7, -0.1], [-46, 13, 6, 0.1], [3, 27, 5, -0.14], [18, 22, 6, 0.1], [-9, -34, 6, 0.08], [12, -34, 5, -0.1]]) {
    colliders.push([x, z, 0.4]); add(new THREE.CylinderGeometry(0.1, 0.36, h, 6), M.bark, x, h / 2 - 0.2, z, { rot: [0, 0, r] });
    for (let i = 0; i < 4; i++) { const t = 0.5 + i * 0.11, q = i % 2 ? 1 : -1, l = 1.7 - i * 0.25; add(new THREE.CylinderGeometry(0.03, 0.09, l, 5), M.bark, x - Math.sin(r) * h * (t - 0.5) + q * l * 0.35, h * t + l * 0.3, z, { rot: [(rnd() - 0.5) * 0.5, 0, -q * (0.7 + rnd() * 0.4)] }); }
  }
  for (const l of SLAG.lights.slice(1)) { lamp(k, l); colliders.push([l[0], l[2], 0.6]); }
  rubble(k, colliders, 90, [-60, 60], [-50, 38], 1.5, (x, z, a) => near(LINES[9].road, x, z) > 3.6 + a);
  scene.updateMatrixWorld(true); return { scene, colliders, drips: [[0, 0, -90]], boxes };
}
/** Peta 2: dataran bara. Jalan lewat di antara jari-jari roda gigi raksasa yang setengah terkubur. */
function ember() {
  const colliders = [], boxes = [], scene = new THREE.Scene(), k = kit(scene, 31), { add, box, rnd } = k, pipe = pipes(k); SKY(add);
  // Roda gigi seukuran jendela The Glass Nave; dua jari-jarinya patah, di situlah jalannya lewat.
  add(gear(22, 26, 8, 4.2, { skip: [0], cut: [4, 5, 11] }), M.iron, -2, 5.5, -9, { rot: [-0.06, 0.12, 0.2] });
  add(gear(22, 26, 8, 0.7, { skip: [0], cut: [4, 5, 11], rim: 0.06, hub: 0.3 }), M.iron, -2.2, 5.5, -6.4, { rot: [-0.06, 0.12, 0.2] });
  box(M.iron, 23, 1, 3, 13, 2.2, 3, { rot: [0.1, -0.5, 0.08] });
  // Roda kedua, rebah dan hampir tertutup abu
  add(gear(13, 18, 6, 2.6), M.iron, -38, 0.6, -18, { rot: [-1.32, 0.1, 0.3] }); add(gear(8, 14, 5, 2), M.iron, 39, 3, -24, { rot: [-0.2, -0.5, 0.2] });
  pipe([-62, 3, 12], [-34, 3, 4], 3, { ring: 7 }); pipe([-30, 1.6, 3], [-22, 1.4, 6], 2.8, { ring: 5 }); pipe([34, 2, 14], [64, 3.4, 8], 3, { ring: 7 });
  for (const [x, z, h, w, r] of [[-58, -30, 14, 6, 0.08], [31, -44, 12, 5, -0.12], [52, -34, 18, 6, 0.05], [-26, 26, 3.4, 3, 0.3], [33, 27, 3, 3.4, -0.3]]) box(M.wall, x, h / 2 - 1, z, w, h, w, { rot: [r * 0.4, r * 3, r] });
  for (const [x, z, r, h] of [[26, -58, 16, 5], [58, -58, 16, 7], [-50, 30, 9, 3]]) { heap(k, x, z, r, h); colliders.push([x, z, r * 0.88]); }
  // Cakrawala: cerobong The Cinderworks masih sangat kecil, tepat di ujung jalan.
  const F = -74; for (const [x, h, w] of [[-32.6, 2.6, 0.5], [-31.2, 3.9, 0.6], [-26.4, 4.8, 0.7], [-24.8, 3.6, 0.55], [-23.4, 2, 0.45]]) { box(M.wall, x, h / 2, F, w, h, 1); box(M.glow, x, h + 0.1, F + 0.3, w * 0.9, 0.3, 1, { shadow: false }); }
  box(M.wall, -28.2, 0.75, F, 6.6, 1.5, 1); box(M.wall, -27.8, 1.15, F, 2.8, 2.3, 1); box(M.glow, -27.4, 0.6, F + 0.7, 0.8, 0.8, 0.2, { shadow: false });
  for (const l of EMBER.lights.slice(1)) { lamp(k, l); colliders.push([l[0], l[2], 0.6]); }
  rubble(k, colliders, 110, [-60, 60], [-55, 36], 1.6, (x, z, a) => near(LINES[11].road, x, z) > 3.6 + a);
  scene.updateMatrixWorld(true); return { scene, colliders, drips: [[0, 0, -90]], boxes };
}
/** Tujuan: tungku dan cerobong sebesar gunung, roda gigi sebesar bukit, lahar keluar dari mulut tungku. */
function cinder() {
  const colliders = [], boxes = [], scene = new THREE.Scene(), k = kit(scene, 47), { add, box, rnd } = k, pipe = pipes(k); SKY(add);
  // Badan tungku berundak, dengan mulut di tengah-kanan dan pintu kecil untuk manusia di kiri.
  const Z = 6; // muka depan
  for (const [x, w, h, d, z] of [[-3, 11, 50, 26, -8], [32, 13, 46, 26, -8], [19, 14, 32, 22, -10]]) box(M.wall, x, z === -10 ? 18 + h / 2 : h / 2, z, w, h, d);
  box(M.wall, 10, 9, -7, 5, 18, 24); box(M.wall, 26.4, 9, -7, 2.6, 18, 24); box(M.wall, 45, 17, -9, 14, 34, 24, { tone: 0.92 }); box(M.wall, 57, 9, -8, 12, 18, 24, { tone: 0.88 });
  box(M.wall, -15, 7, -10, 15, 14, 24); box(M.wall, -19.6, 4.5, 4, 5, 9, 6); box(M.wall, -10.4, 4.5, 4, 5, 9, 6); box(M.trim, -15, 9.4, 4.4, 15, 1.4, 7); box(M.glow, -15, 2.6, 2.4, 2.4, 5, 0.3, { shadow: false });
  box(M.trim, 18.5, 18.4, 6.4, 22, 1.8, 4); for (let i = 0; i < 3; i++) box(M.trim, 18.5, 19.8 + i * 5, 5.6 - i * 1.6, 17 - i * 2.4, 1.2, 3);
  box(M.trim, 8, 9, 6.6, 2.2, 18, 3); box(M.trim, 29, 9, 6.6, 2.2, 18, 3);
  box(M.glow, 19, 8, 1.4, 15, 16, 0.4, { shadow: false }); for (let i = 0; i < 6; i++) box(M.iron, 12.4 + i * 2.6, 13.6 + (i % 2) * 0.8, 5.4, 0.7, 7.4, 0.7); box(M.iron, 19, 10.6, 5.5, 17, 0.8, 0.9); // jeruji mulut tungku
  box(M.trim, 14.6, 0.7, 9, 2.6, 1.4, 6); box(M.trim, 23.6, 0.7, 9, 2.6, 1.4, 6);
  for (const [x, y, w, h] of [[-3, 38, 1.6, 8], [-3, 25, 1.6, 6], [32, 36, 1.8, 8], [32, 23, 1.8, 6], [45, 24, 1.6, 6], [14, 40, 1.2, 6], [19, 40, 1.2, 6], [24, 40, 1.2, 6]]) { const z = x === 45 ? 3 : x > 5 && x < 30 ? 1 : 5; box(M.trim, x, y, z + 0.1, w + 1.6, h + 1.6, 0.8); box(M.glow, x, y, z + 0.6, w, h, 0.2, { shadow: false }); }
  // Roda gigi sebesar bukit, setengah di dalam tanah, bertaut dengan roda di atasnya
  add(gear(33, 30, 8, 6, { cut: [9, 10] }), M.iron, -45, 15, -13, { rot: [0, 0.1, 0.12] }); add(gear(33, 30, 8, 1, { cut: [9, 10], rim: 0.05, hub: 0.3 }), M.iron, -44.8, 15, -9.4, { rot: [0, 0.1, 0.12] });
  add(gear(14, 14, 6, 5), M.iron, -14, 47, -12, { rot: [0, 0.1, 0.05] }); add(gear(7.5, 12, 5, 3), M.iron, 45, 40, -4, {});
  add(new THREE.CylinderGeometry(4, 4, 12, 12).rotateX(Math.PI / 2), M.iron, -45, 15, -12);
  // Cerobong
  stack(k, -84, -34, 80, 9, { tone: 0.9 }); stack(k, -68, -48, 118, 9, { tone: 0.85 }); stack(k, 8, -42, 128, 12, { tone: 0.95 }); stack(k, 40, -46, 146, 13, { tone: 0.95 }); stack(k, 66, -34, 84, 10); stack(k, 90, -44, 76, 9, { tone: 0.88 }); stack(k, 101, -26, 38, 7, { broken: true });
  // Pipa raksasa antar bangunan
  pipe([51, 26, -16], [110, 26, -20], 4.4, { ring: 11 }); pipe([51, 12, 0], [74, 12, 0], 3.4, { ring: 8 }); pipe([74, 12, 0], [74, 0, 8], 3.4, { ring: 6 }); pipe([-9, 32, -22], [-84, 38, -30], 4, { ring: 11 }); pipe([-112, 3.4, 26], [-62, 3.4, 20], 3.6, { ring: 8 }); pipe([86, 3, 34], [60, 3, 26], 3.2, { ring: 7 });
  for (const x of [66, 88]) box(M.wall, x, 11, -14, 4, 22, 5);
  for (const [x, z, r, h] of [[-96, 6, 18, 8], [98, 4, 17, 9], [76, 40, 13, 4], [-70, 46, 14, 5], [108, 44, 14, 6]]) { heap(k, x, z, r, h); colliders.push([x, z, r * 0.88]); }
  for (const [x, z, h, r] of [[-33, 50, 9, 0], [-19, 57, 4, 0], [-33, 34, 4, 0.05], [-5.5, 33, 8, 0]]) { boxes.push([x - 2, z - 2, x + 2, z + 2]); box(M.trim, x, 0.5, z, 4, 1, 4); box(M.wall, x, h / 2 + 1, z, 2.6, h, 2.6, { rot: [0, 0, r] }); }
  for (const l of CINDER.lights.slice(1)) { lamp(k, l); colliders.push([l[0], l[2], 0.6]); }
  rubble(k, colliders, 110, [-108, 108], [12, 74], 2.2, (x, z, a) => near(LINES[13].road, x, z) > 4 + a && near(LINES[13].flow, x, z) > 4 + a);
  scene.updateMatrixWorld(true); return { scene, colliders, drips: [[0, 0, -90]], boxes };
}
