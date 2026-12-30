// The Glass Nave, contoh gambar: satu jendela mawar bergaris tengah ±40 unit (karakter = 2,75 unit).
import * as THREE from 'three';
export const M = { void: 0, grass: 1, path: 2, wall: 3, trim: 4, wood: 5, foliage: 6, iron: 7, rock: 8, ash: 9, glow: 10, blade: 11, roof: 12, bark: 13, gold: 14, cloth: 15 };
export const FIRE = [-17.5, 1.7, -8], TORCHES = [[19.5, 1.7, -8], [-29, 0.55, 3]];
export function buildScene() {
  const scene = new THREE.Scene(), colliders = [], boxes = [], drips = [[0, 0, -90]];
  const add = (g, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.scale) m.scale.set(...o.scale); m.userData = { mat, shadow: o.shadow ?? true, tone: o.tone ?? 1 }; scene.add(m); return m; };
  const cube = new THREE.BoxGeometry(1, 1, 1), box = (mat, x, y, z, w, h, d, o = {}) => add(cube, mat, x, y, z, { ...o, scale: [w, h, d] });
  const Z = -16, CY = 21.4, K = 20 / 4.7, R = 20;
  add(new THREE.PlaneGeometry(200, 140).rotateX(-Math.PI / 2), M.path, 0, 0, 20);
  const s = new THREE.Shape(); s.moveTo(-60, 0); s.lineTo(60, 0); s.lineTo(60, 92); s.lineTo(-60, 92); s.closePath();
  const B0 = 0.4, B1 = 1.3, TAB = [4.7, 6.2, 5.8, 7.3, 6.7, 8.0, 6.8, 6.3, 4.7].map((v) => v * K); // runtuhan kanan atas, sama dengan tabel di shader
  const rad = (a) => { if (a <= B0 || a >= B1) return R; const t = (a - B0) / (B1 - B0) * 8, i = Math.floor(t); return TAB[i] + (TAB[i + 1] - TAB[i]) * (t - i); };
  const hole = new THREE.Path(Array.from({ length: 320 }, (_, i) => { const a = 6.28318 - (i / 320) * 6.28318; return new THREE.Vector2(Math.cos(a) * rad(a), CY + Math.sin(a) * rad(a)); })); hole.closePath(); s.holes.push(hole);
  add(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }), M.wall, 0, 0, Z - 0.8);
  add(new THREE.PlaneGeometry(76, 76), M.glow, 0, CY, Z - 0.7, { shadow: false });
  for (const [a, b, d, t] of [[R, R + 1.5, 1.7, 1.25], [R + 2.7, R + 3.6, 1.2, 1]]) { const r = new THREE.Shape(); r.absarc(0, 0, b, B1 + 0.05, B0 + 6.2332, false); r.absarc(0, 0, a, B0 + 6.2, B1 + 0.12, true); r.closePath(); add(new THREE.ExtrudeGeometry(r, { depth: d, bevelEnabled: false, curveSegments: 128 }), M.trim, 0, CY, Z + 0.3, { tone: t }); }
  for (const [x, z] of [[-17.5, -8], [19.5, -8]]) colliders.push([x, z, 1.5]);
  for (const [z, x, w] of [[-10, 29, 5], [-1, 37, 6]]) for (const q of [-1, 1]) boxes.push([q * x - w / 2 - 0.7, z - w / 2 - 0.7, q * x + w / 2 + 0.7, z + w / 2 + 0.7]);
  boxes.push([19.8, -5.4, 28.4, -0.6], [27.8, -3.8, 33.2, 0.6]);
  // Panggung rendah di kaki jendela, lebar tetapi anak tangganya setinggi manusia normal.
  for (let i = 0; i < 4; i++) box(M.trim, 0, (4 - i) * 0.15, Z + 1.4 + i * 0.9, 30 + i * 1.6, (4 - i) * 0.3, 1.0, { tone: 0.95 });
  for (const [x, z] of [[-17.5, -8], [19.5, -8]]) { box(M.trim, x, 0.4, z, 2.2, 0.8, 2.2); add(new THREE.CylinderGeometry(0.95, 0.5, 0.8, 8), M.iron, x, 1.2, z, { shadow: false }); }
  // Pilar monolit di kiri dan kanan jendela
  [[-10, 29, 5], [-1, 37, 6], [10, 46, 7]].forEach(([z, x, w], i) => { for (const q of [-1, 1]) {
    if (i === 0 && q > 0) { box(M.wall, x, 6.5, z, w, 13, w); [[-1.8, 13.6, 1.4, 3.2], [-0.4, 14.6, 1.3, 5], [1.0, 13.4, 1.3, 2.6]].forEach(([a, y, b, h]) => box(M.wall, x + a, y, z, b, h, w * 0.8, { rot: [0, 0, 0.05 * a] })); }
    else { box(M.wall, q * x, 46, z, w, 92, w); for (const y of [16, 34, 56]) box(M.trim, q * x, y, z, w + 0.5, 0.8, w + 0.5); }
    box(M.trim, q * x, 0.7, z, w + 1.4, 1.4, w + 1.4);
  } });
  // Pecahan dinding yang jatuh dari bagian atas jendela
  box(M.wall, 24, 1.6, -3, 7.5, 3.4, 3.6, { rot: [0.12, 0.35, 0.09] }); box(M.wall, 30.5, 1.3, -1.6, 4, 3, 3.2, { rot: [0.3, -0.35, 0.16] });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { const k = rnd(), a = 0.2 + k * k * 1.5, x = 21 + (rnd() - 0.5) * 17, z = -11 + rnd() * 13; box(i % 3 ? M.wall : M.trim, x, a * 0.3, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); if (a > 0.75) colliders.push([x, z, a * 0.6]); }
  for (const [x, z, k] of [[-31.5, 1.2, 1.2], [-28.5, 0.8, 1], [-26.4, 2.4, 0.9]]) colliders.push([x, z, 1.1 * k]), add(new THREE.ConeGeometry(1.5 * k, 2.3 * k, 4).rotateY(Math.PI / 4), M.cloth, x, 1.15 * k, z, { tone: 0.7 });
  scene.updateMatrixWorld(true); return { scene, colliders, drips, boxes };
}
