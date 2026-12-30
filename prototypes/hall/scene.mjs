import * as THREE from 'three';
export const M = { void: 0, grass: 1, path: 2, wall: 3, trim: 4, wood: 5, foliage: 6, iron: 7, rock: 8, ash: 9, glow: 10, blade: 11, roof: 12, bark: 13, gold: 14, cloth: 15 };
export const FIRE = [-6.4, 1.05, -7.2];
export const TORCHES = [[6.4, 1.05, -7.2], [-10.6, 0.55, 0.6]];
export function buildScene() {
  const scene = new THREE.Scene(), colliders = [], drips = [[0, 0, -30]];
  const add = (g, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.scale) m.scale.set(...o.scale); m.userData = { mat, shadow: o.shadow ?? true, tone: o.tone ?? 1 }; scene.add(m); return m; };
  const cube = new THREE.BoxGeometry(1, 1, 1), box = (mat, x, y, z, w, h, d, o = {}) => add(cube, mat, x, y, z, { ...o, scale: [w, h, d] });
  const Z = -16, CY = 10.9, R = 4.7;
  add(new THREE.PlaneGeometry(70, 60).rotateX(-Math.PI / 2), M.path, 0, 0, 0);
  // Dinding belakang dengan satu lubang lingkaran raksasa
  const s = new THREE.Shape(); s.moveTo(-24, 0); s.lineTo(24, 0); s.lineTo(24, 27); s.lineTo(-24, 27); s.closePath();
  const B0 = 0.4, B1 = 1.3, TAB = [4.7, 6.2, 5.8, 7.3, 6.7, 8.0, 6.8, 6.3, 4.7]; // sudut runtuhan kanan atas, sama dengan tabel di shader
  const rad = (a) => { if (a <= B0 || a >= B1) return R; const t = (a - B0) / (B1 - B0) * 8, i = Math.floor(t); return TAB[i] + (TAB[i + 1] - TAB[i]) * (t - i); };
  const ring = (f) => Array.from({ length: 160 }, (_, i) => { const a = -i / 160 * 6.28318 + 6.28318; return new THREE.Vector2(Math.cos(a) * f(a), CY + Math.sin(a) * f(a)); });
  const hole = new THREE.Path(ring(rad)); hole.closePath(); s.holes.push(hole);
  add(new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false, curveSegments: 64 }), M.wall, 0, 0, Z - 0.6);
  add(new THREE.PlaneGeometry(18, 18), M.glow, 0, CY, Z - 0.7, { shadow: false });
  for (const [a, b, d, t] of [[R, R + 0.55, 0.9, 1.25], [R + 0.95, R + 1.25, 0.6, 1]]) { const r = new THREE.Shape(); r.absarc(0, 0, b, B1 + 0.05, B0 + 6.2332, false); r.absarc(0, 0, a, B0 + 6.2, B1 + 0.12, true); r.closePath(); add(new THREE.ExtrudeGeometry(r, { depth: d, bevelEnabled: false, curveSegments: 64 }), M.trim, 0, CY, Z + 0.3, { tone: t }); }
  // Rusuk vertikal polos dan pintu monolit
  for (const q of [-1, 1]) { box(M.wall, q * 7.4, 13, Z + 0.9, 1.5, 27, 1.6); box(M.wall, q * 2.1, 2.9, Z + 0.9, 0.9, 5.2, 1.2); }
  box(M.wall, 0, 5.35, Z + 0.9, 5.1, 0.7, 1.4); box(M.void, 0, 3.0, Z + 0.35, 3.3, 4.2, 0.1);
  box(M.trim, -0.86, 3.1, Z + 0.6, 1.5, 4.0, 0.25, { tone: 0.8 }); box(M.trim, 1.0, 2.75, Z + 0.95, 1.35, 3.9, 0.25, { tone: 0.8, rot: [0, 0.55, -0.09] }); // daun pintu kanan lepas dari engselnya
  for (const y of [1.9, 3.1, 4.3]) box(M.iron, -0.86, y, Z + 0.76, 1.5, 0.16, 0.1);
  // Tangga raksasa
  for (let i = 0; i < 9; i++) { const y = (9 - i) * 0.15; box(M.trim, 0, y / 2, Z + 1.4 + i * 0.72 + 0.4, 10 + i * 0.5, y, 0.8, { tone: 0.95 }); }
  for (const q of [-1, 1]) { box(M.wall, q * 7.6, 0.9, Z + 5.2, 1.6, 1.8, 6.6); add(new THREE.CylinderGeometry(0.55, 0.3, 0.5, 8), M.iron, q * 6.4, 0.7, -7.2, { shadow: false }); box(M.trim, q * 6.4, 0.22, -7.2, 1.0, 0.45, 1.0); }
  // Pilar monolit, melebar ke arah kamera
  [[-11.4, 9.6], [-6.2, 12.2], [-0.6, 15.2], [5.4, 18.4]].forEach(([z, x], i) => { for (const q of [-1, 1]) {
    const w = 2.3 + i * 0.35, cut = i === 1 && q > 0;
    if (cut) { box(M.wall, x, 2.6, z, w, 5.2, w); box(M.trim, x, 0.45, z, w + 0.7, 0.9, w + 0.7); [[-0.9, 5.7, 0.8, 1.6], [-0.2, 6.3, 0.7, 2.6], [0.45, 5.6, 0.6, 1.3], [1.0, 5.4, 0.6, 0.7]].forEach(([a, y, b, h]) => box(M.wall, x + a, y, z - 0.2, b, h, w * 0.8, { rot: [0, 0, 0.06 * a] })); continue; }
    box(M.wall, q * x, 14, z, w, 28, w); box(M.trim, q * x, 0.45, z, w + 0.7, 0.9, w + 0.7); box(M.wall, q * x, 1.15, z, w + 0.35, 0.6, w + 0.35);
    for (const y of [7.5, 15.5]) box(M.trim, q * x, y, z, w + 0.22, 0.35, w + 0.22); box(M.void, q * (x - 0), 4.6, z + w / 2 + 0.01, 0.34, 3.6, 0.04);
  } });
  // Rantai dan lonceng di kiri
  const chain = (x, z, y0) => { for (let y = y0, i = 0; y < 27; y += 0.42, i++) add(new THREE.TorusGeometry(0.2, 0.065, 5, 10), M.iron, x, y, z, { rot: [0, i % 2 ? 1.35 : 0.2, 0], scale: [0.8, 1.35, 1] }); };
  chain(-6.6, -9.5, 13.0); add(new THREE.LatheGeometry([[0.05, 3], [0.55, 2.9], [0.8, 2.3], [0.95, 1.2], [1.25, 0.35], [1.6, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 20), M.gold, -6.6, 10.2, -9.5, { tone: 0.55 });
  chain(6.3, -10.5, 16.5); chain(7.0, -10.2, 15); 
  // Potongan pilar yang tumbang dan puing dari dinding yang jebol
  box(M.wall, 7.6, 1.0, 1.6, 4.6, 2.1, 2.1, { rot: [0.12, 0.28, 0.05] }); box(M.wall, 12.0, 0.85, 2.6, 2.6, 2.0, 2.0, { rot: [0.3, -0.35, 0.16] }); box(M.trim, 10.1, 0.5, 2.4, 0.9, 1.0, 2.3, { rot: [0.1, 0.5, 0.3] });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const k = rnd(), a = 0.16 + k * k * 0.75, x = 5.0 + (rnd() - 0.5) * 5.2, z = Z + 1.8 + rnd() * 7, st = Math.max(0, Math.min(9, 9 - Math.floor((z - Z - 1.4) / 0.72))) * 0.15, on = Math.abs(x) < 5 + (9 - st / 0.15) * 0.25; box(i % 3 ? M.wall : M.trim, x, (on ? st : 0) + a * 0.3, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  for (let i = 0; i < 26; i++) { const a = 0.12 + rnd() * 0.3; box(M.wall, 5.5 + rnd() * 8, a * 0.3, -1 + rnd() * 5.5, a * 1.4, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  // Kemah kecil para penghuni di kaki pilar
  for (const [x, z, k] of [[-11.9, -0.7, 1], [-9.6, -0.9, 0.8], [-7.9, 0.2, 0.7]]) add(new THREE.ConeGeometry(0.75 * k, 1.15 * k, 4).rotateY(Math.PI / 4), M.cloth, x, 0.57 * k, z, { tone: 0.7 });
  for (const [x, z] of [[-10.0, 0.9], [-11.3, 1.1], [-8.6, 1.2]]) box(M.wood, x, 0.14, z, 0.34, 0.28, 0.3);
  scene.updateMatrixWorld(true); return { scene, colliders, drips };
}
