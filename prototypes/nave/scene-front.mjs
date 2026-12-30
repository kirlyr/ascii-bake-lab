// Jalan masuk The Glass Nave: `front` = bangunan dan jalan di luar, `tunnel` = lorong menuju aula. Letaknya di dunia ada di main.mjs.
import * as THREE from 'three';
import { M, buildScene } from './scene.mjs';
import { NORTH } from './scene-north.mjs';
import { buildScene as buildGate } from '../gate/scene.mjs';

const kit = (scene) => {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const add = (g, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.scale) m.scale.set(...o.scale); m.userData = { mat, shadow: o.shadow ?? true, tone: o.tone ?? 1, ghost: o.ghost }; scene.add(m); return m; };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return { add, rnd, box: (mat, x, y, z, w, h, d, o = {}) => add(cube, mat, x, y, z, { ...o, scale: [w, h, d] }) };
};
// parts: peta sumber untuk tiap ukuran huruf. Jarak dekat di luar cukup sekitar jalan (road), jarak jauh seluruh bangunan (front).
const OUT = { near: -95, far: 95, sun: 130, lights: [[-6.5, 2.6, 8], [6.5, 2.6, 8], [0, -120, 0]], build: front, area: 1, slab: [9, 5.2] };
const WEST = { near: -85, far: 95, sun: 150, lights: [[-41.6, 3.2, -5], [-30.4, 3.2, -5], [0, -120, 0]], build: west, area: 3, slab: [6.4, 3] };
// Rainhold dari sudut kamera jalan (gambar contoh). Lampu: api unggun, dua obor gerbang. `castle` = letak peta gerbang di area ini.
export const CASTLE = [-36, -4];
const HOLD = { near: -85, far: 95, sun: 150, lights: [[-41.2, 0.75, -3.4], [-38.75, 2.75, -10.45], [-33.25, 2.75, -10.45]], build: hold, area: 5, slab: [4.2, 2.1], castle: CASTLE };
// Rawa berkabut di antara jalan saluran air dan Rainhold (gambar contoh).
const MARSH = { near: -85, far: 95, sun: 120, lights: [[0, -120, 0], [-17, 3.05, 8.2], [31, 3.05, 8.2]], build: marsh, area: 7, slab: [3.6, 1.8], water: true };
export const AREAS = {
  ...NORTH,
  marsh: { ...MARSH, map: { u0: -70, v0: -20, u1: 70, v1: 52 }, ppu: 24, parts: [{ world: 'marshnear', lods: [1] }, { world: 'marsh', lods: [1.7, 2.6] }] },
  marshnear: { ...MARSH, map: { u0: -36, v0: -10, u1: 20, v1: 26 }, ppu: 36 },
  hold: { ...HOLD, map: { u0: -100, v0: -18, u1: 60, v1: 68 }, ppu: 22, parts: [{ world: 'holdnear', lods: [1] }, { world: 'hold', lods: [2, 3] }] },
  holdnear: { ...HOLD, map: { u0: -66, v0: -8, u1: -6, v1: 32 }, ppu: 34 },
  front: { ...OUT, map: { u0: -96, v0: -22, u1: 96, v1: 122 }, ppu: 14, parts: [{ world: 'road', lods: [1, 1.9] }, { world: 'front', lods: [3.6, 6.2] }] },
  road: { ...OUT, map: { u0: -46, v0: -22, u1: 46, v1: 32 }, ppu: 24 },
  west: { ...WEST, map: { u0: -78, v0: -18, u1: 112, v1: 66 }, ppu: 18, parts: [{ world: 'lane', lods: [1.15] }, { world: 'west', lods: [2, 3.5] }] },
  lane: { ...WEST, map: { u0: -78, v0: -18, u1: 112, v1: 25 }, ppu: 22 },
  tunnel: { map: { u0: -34, v0: -20, u1: 34, v1: 20 }, ppu: 24, near: -75, far: 60, sun: 85, lights: [[-6.4, 2.1, 44], [6.4, 2.1, 44], [0, -90, 0]], build: tunnel, parts: [{ world: 'tunnel', lods: [1, 1.7] }], area: 2, slab: [3.2, 1.5] },
};
function front() {
  const scene = new THREE.Scene(), { add, box, rnd } = kit(scene), colliders = [[-6.5, 8, 1.3], [6.5, 8, 1.3]], boxes = [[-24.2, 38.6, -13.8, 43.4], [13.4, 51.4, 24.6, 56.6], [20.4, 12.6, 27.6, 19.4]];
  add(new THREE.PlaneGeometry(400, 240).rotateX(-Math.PI / 2), M.rock, 0, 0, 30, { tone: 0.8 });
  add(new THREE.PlaneGeometry(400, 300), M.glow, 0, 60, -78, { shadow: false });
  // Jalan dan tangga lebar menuju pintu
  box(M.path, 0, 0.05, 42, 9, 0.12, 74);
  for (let i = 0; i < 5; i++) box(M.trim, 0, (5 - i) * 0.2, 0.6 + i * 1.1, 22 + i * 2.4, (5 - i) * 0.4, 1.4);
  box(M.trim, 0, 1, -1.6, 8, 2, 3.4); // ambang pintu, setinggi anak tangga teratas
  box(M.path, -46, 0.05, 20.5, 84, 0.11, 8.8); // cabang ke barat, menuju Rainhold
  // Badan utama: celah dalam setinggi bangunan di tengah, pintunya kecil di dasar celah.
  for (const q of [-1, 1]) {
    const h = q < 0 ? 86 : 71; box(M.wall, q * 14.5, h / 2, -12, 21, h, 22);
    box(M.wall, q * 30, (q < 0 ? 66 : 58) / 2, -9, 12, q < 0 ? 66 : 58, 24, { tone: 0.95 });
    box(M.wall, q * 42, (q < 0 ? 46 : 41) / 2, -7, 13, q < 0 ? 46 : 41, 24, { tone: 0.9 });
    box(M.wall, q * 55, (q < 0 ? 25 : 17) / 2, -5, 14, q < 0 ? 25 : 17, 24, { tone: 0.85 });
    box(M.trim, q * 14.5, 24, -0.6, 21.6, 1.6, 1.6); box(M.trim, q * 30, 24, 3.4, 12.6, 1.6, 1.6); // satu garis datar yang menyatukan massa
    add(new THREE.CylinderGeometry(1, 0.6, 1.1, 8), M.iron, q * 6.5, 1.6, 8, { shadow: false }); box(M.trim, q * 6.5, 0.5, 8, 2, 1, 2);
  }
  box(M.wall, 0, 45, -8, 8.2, 74, 10, { tone: 0.6 }); box(M.wall, -3, 4, -8, 2.4, 8, 10, { tone: 0.6 }); box(M.wall, 3, 4, -8, 2.4, 8, 10, { tone: 0.6 }); add(new THREE.PlaneGeometry(3.6, 6), M.glow, 0, 5, -3.6, { shadow: false });
  box(M.trim, 0, 8.4, -2.7, 6, 0.9, 1.2);
  // Sudut kanan atas runtuh
  [[8, 74, 7, 8], [13, 72.5, 4, 5], [17.5, 71.8, 5, 2.6], [22, 71, 3, 1.4], [27, 59.5, 5, 5], [33, 58.6, 4, 2.4], [38, 42, 4, 4], [45, 41.6, 5, 2]].forEach(([x, y, w, h]) => box(M.wall, x, y + h / 2 - 1, -11, w, h, 14, { rot: [0, 0, (rnd() - 0.5) * 0.05] }));
  [[33, 3, 13, 11, 6, 8, 0.3], [46, 2.6, 17, 8, 5, 7, -0.2], [24, 1.8, 16, 6, 4, 5, 0.5], [57, 2, 13, 7, 4, 6, 0.2], [40, 1.4, 25, 5, 3, 4, -0.4]].forEach(([x, y, z, w, h, d, r]) => box(M.wall, x, y, z, w, h, d, { rot: [r * 0.5, r * 2, r * 0.7] }));
  for (let i = 0; i < 80; i++) { const a = 0.4 + rnd() ** 2 * 2.6, x = 41 + (rnd() - 0.5) * 48, z = 9 + rnd() * 24; if (a > 0.8 && x < 27) colliders.push([x, z, a * 0.6]); box(i % 3 ? M.wall : M.trim, x, a * 0.3, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  // Deretan pilon di sepanjang jalan, sebagian patah atau roboh
  [[14, 15, 12], [27, 15, 15], [40, 5, 15], [53, 15, 3.5], [66, 9, 14]].forEach(([z, l, r]) => { for (const [q, h] of [[-1, l], [1, r]]) { boxes.push([q * 11 - 2.2, z - 2.2, q * 11 + 2.2, z + 2.2]); box(M.trim, q * 11, 0.5, z, 4.4, 1, 4.4); box(M.wall, q * 11, h / 2 + 1, z, 3, h, 3, { rot: [0, 0, h < 8 ? q * 0.04 : 0] }); } });
  box(M.wall, -19, 1.5, 41, 10, 3, 3, { rot: [0.05, 0.25, 0.04] }); box(M.wall, 19, 1.4, 54, 11, 3, 3, { rot: [0.03, -0.3, -0.03] });
  // Reruntuhan jauh
  [[-84, 30, 13], [-70, 17, 9], [78, 24, 10], [90, 38, 12]].forEach(([x, h, w]) => box(M.wall, x, h / 2, -55, w, h, 8, { tone: 0.7 }));
  scene.updateMatrixWorld(true); return { scene, colliders, drips: [[0, 0, -90]], boxes };
}
function tunnel() {
  const { scene } = buildScene(), { add, box, rnd } = kit(scene), colliders = [[-6.4, 44, 0.9], [6.4, 44, 0.9]];
  // Dinding depan aula dengan bukaan sempit yang tinggi, lalu rusuk lorong yang makin menyempit ke arah aula.
  const z0 = 24, wide = [3, 3.9, 5, 6.3, 7.8, 9.6];
  for (const q of [-1, 1]) box(M.wall, q * 33, 46, z0, 60, 92, 3); box(M.wall, 0, 52, z0, 6.2, 80, 3); box(M.trim, 0, 11.6, z0 + 1.6, 8, 1.2, 1);
  wide.forEach((w, i) => { if (i) for (const q of [-1, 1]) { const broken = i === 4 && q > 0; box(M.wall, q * (w + 15), broken ? 3.2 : 20, z0 + i * 5.2, 30, broken ? 6.4 : 40, 3.2, { tone: 1 - i * 0.06 }); box(M.trim, q * (w + 0.6), 0.35, z0 + i * 5.2 + 0.4, 1.8, 0.7, 3.6); } });
  box(M.wall, 0, 26, z0 + 16, 60, 2, 34, { ghost: true }); // atap: hanya menahan cahaya, tidak digambar
  for (const q of [-1, 1]) { box(M.trim, q * 6.4, 0.5, 44, 1.2, 1, 1.2); add(new THREE.CylinderGeometry(0.6, 0.35, 0.7, 8), M.iron, q * 6.4, 1.3, 44, { shadow: false }); }
  for (let i = 0; i < 46; i++) { const a = 0.15 + rnd() ** 2 * 0.95, q = rnd() < 0.72 ? 1 : -1, x = q * (3.6 + rnd() * 4.6), z = 36 + rnd() * 16; if (a > 0.45) colliders.push([x, z, a * 0.6]); box(i % 3 ? M.wall : M.trim, x, a * 0.3, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  scene.updateMatrixWorld(true); return { scene, colliders, drips: [[0, 0, -90]], boxes: [] };
}
/** Rawa: jalan batu yang setengah tenggelam. Genangan = lubang di tanah (bake.mjs), pantulannya = seluruh scene yang dicerminkan di bawah y 0. */
function marsh() {
  const scene = new THREE.Scene(), world = new THREE.Group(), { add, box, rnd } = kit(world);
  // Cincin batu raksasa yang setengah tenggelam, seukuran jendela The Glass Nave; pantulannya melengkapi lingkarannya.
  const R = 17, CX = -5, CY = 2.4, N = 56, Z = -22;
  for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * Math.PI * 2; if (Math.sin(a) < -0.3 || (a > 0.62 && a < 1.02)) continue; box(M.wall, CX + Math.cos(a) * R, CY + Math.sin(a) * R, Z, 3, 2.05, 3.4, { rot: [0, 0, a], tone: 0.9 + rnd() * 0.15 }); if (i % 7 === 0) box(M.trim, CX + Math.cos(a) * R, CY + Math.sin(a) * R, Z, 4, 1.1, 4.2, { rot: [0, 0, a] }); }
  for (const [a, l] of [[1.57, 9], [2.36, 6], [0.2, 4.5]]) box(M.wall, CX + Math.cos(a) * (R - l / 2 - 1), CY + Math.sin(a) * (R - l / 2 - 1), Z, l, 0.9, 1.4, { rot: [0, 0, a] }); // sisa jari-jari
  [[9, 1, -15, 3.4, 3, 3.6, 0.5], [13.5, 0.4, -12, 2.8, 2.6, 3.2, 1.1], [4, 0.3, -11, 2.4, 1.8, 2.8, 0.3]].forEach(([x, y, z, w, h, d, r]) => box(M.wall, x, y, z, w, h, d, { rot: [r * 0.6, r, r] }));
  // Balok miring dan menara yang tenggelam
  [[23, 2, -30, 4.4, 10, 5, -0.2], [-41, 2, -22, 4, 9, 4, 0.22], [-50, 1, -29, 7, 5, 6, -0.08], [46, 3, -20, 5, 11, 5, 0.24], [-56, 3, -16, 6, 10, 6, -0.12], [-26, 0.6, -9, 3, 3.2, 3, 0.3], [40, 0.4, -5, 3.6, 3, 3, -0.35], [16, 0.4, 24, 3, 2.4, 3, 0.4], [-22, 0.3, 27, 4, 2.2, 3, -0.3]].forEach(([x, y, z, w, h, d, r]) => box(M.wall, x, y, z, w, h, d, { rot: [r * 0.4, r * 2, r] }));
  // Jalan batu: lempeng miring dengan celah
  for (let i = 0, x = 72; x > -72; i++) { const w = 3 + rnd() * 2.6, low = i % 7 === 3; box(M.path, x - w / 2, low ? -0.12 : 0.1, 11 + (rnd() - 0.5) * 0.5, w, 0.55, 5 + rnd() * 0.8, { rot: [(rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.06] }); x -= w + (low ? 0.7 : 0.16); }
  // Tiang lentera di tepi jalan
  for (const x of [-17, 31]) { box(M.wood, x, 1.7, 8, 0.16, 3.4, 0.16); box(M.wood, x, 3.35, 8.1, 0.14, 0.14, 0.7); }
  // Pohon mati
  for (const [x, z, h, r] of [[-13, 1, 6, 0.1], [20, -3, 7, -0.12], [-30, 3, 5, 0.16], [37, 2, 6.4, 0.08], [-48, -4, 7, -0.1], [8, 20, 4.4, 0.14], [54, 0, 6, -0.1]]) {
    add(new THREE.CylinderGeometry(0.09, 0.32, h, 6), M.bark, x, h / 2 - 0.2, z, { rot: [0, 0, r] });
    for (let i = 0; i < 6; i++) { const t = 0.45 + i * 0.09, q = i % 2 ? 1 : -1, l = 1.9 - i * 0.2; add(new THREE.CylinderGeometry(0.03, 0.08, l, 5), M.bark, x - Math.sin(r) * h * (t - 0.5) + q * l * 0.35, h * t + l * 0.3, z + (rnd() - 0.5) * 0.5, { rot: [(rnd() - 0.5) * 0.6, 0, -q * (0.75 + rnd() * 0.4)] }); }
  }
  for (let i = 0; i < 38; i++) { const a = 0.2 + rnd() ** 2 * 1.1, x = -68 + rnd() * 136, z = i % 3 ? -34 + rnd() * 40 : 16 + rnd() * 18; box(i % 3 ? M.wall : M.trim, x, a * 0.1, z, a * 1.4, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  // Cakrawala: Rainhold masih sangat kecil di barat, The Glass Nave dan saluran airnya sudah jauh di timur.
  const FAR = -73; for (const [x, w, h] of [[-31, 2, 2.7], [-31.6, 0.9, 4.2], [-30.2, 0.7, 3.4], [-32.8, 0.8, 3.1], [-29, 0.8, 2.6], [-34, 1.8, 1.5], [-28, 2.2, 1.2]]) box(M.wall, x, h / 2, FAR, w, h, 1, { tone: 0.9 });
  for (const [x, y] of [[-31.6, 3.4], [-30.7, 1.9], [-31.4, 1.9], [-32.8, 2.4]]) box(M.glow, x, y, FAR + 0.6, 0.22, 0.42, 0.1, { shadow: false });
  for (const [x, w, h] of [[33.6, 1.5, 3.9], [35.4, 1.5, 3.3], [32.2, 1.1, 2.7], [36.9, 1.3, 1.9], [34.5, 5.6, 1.2]]) box(M.wall, x, h / 2, FAR, w, h, 1); for (let i = 0; i < 5; i++) box(M.wall, 31.2 - i * 1.5, 0.9, FAR, 0.4, 1.8, 0.6); box(M.wall, 29, 2, FAR, 6, 0.4, 0.6);
  scene.add(world); world.updateMatrixWorld(true);
  const mirror = world.clone(true); mirror.scale.y = -1; mirror.traverse((m) => { if (m.isMesh) m.userData = { ...m.userData, shadow: false }; }); scene.add(mirror);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(500, 160).rotateX(-Math.PI / 2)); m.position.set(0, 0, 2); m.userData = { mat: M.rock, shadow: true, tone: 0.81 }; scene.add(m); }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(500, 400)); m.position.set(0, 0, -78); m.userData = { mat: M.glow, shadow: false, tone: 1 }; scene.add(m); }
  scene.updateMatrixWorld(true); return { scene, colliders: [], drips: [[0, 0, -90]], boxes: [] };
}
/** Rainhold menyatu dengan jalan: gerbang yang sama (../gate/scene.mjs), di belakangnya benteng raksasa yang terlihat dari jauh. */
function hold() {
  const scene = new THREE.Scene(), { add, box, rnd } = kit(scene), [cx, cz] = CASTLE;
  add(new THREE.PlaneGeometry(500, 240).rotateX(-Math.PI / 2), M.rock, 0, 0, 30, { tone: 0.8 }); add(new THREE.PlaneGeometry(500, 300), M.glow, 0, 60, -78, { shadow: false });
  const g = buildGate().scene; g.position.set(cx, 0.02, cz); scene.add(g);
  const nave = front().scene; nave.children.filter((m) => m.position.z === -55 || (m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width > 100)).forEach((m) => nave.remove(m)); nave.position.set(96, 0, -9.5); scene.add(nave);
  box(M.path, 7, 0.05, 11, 94, 0.12, 8.8); box(M.path, cx, 0.05, 6.4, 3.4, 0.13, 2.4);
  // Saluran air: dari benteng ke The Glass Nave.
  for (const x of [-6, 9, 24]) { box(M.wall, x, 13.5, -24, 5, 27, 7, { tone: 0.9 }); box(M.trim, x, 0.8, -24, 6.4, 1.6, 8.4); box(M.trim, x, 26, -24, 6, 1.2, 8); }
  box(M.wall, -7, 30, -24, 34, 6, 8, { tone: 0.95 }); box(M.wall, 12.5, 29.4, -24, 7, 4.8, 7.4, { rot: [0, 0, -0.03] }); box(M.wall, 41, 30, -24, 20, 6, 8, { tone: 0.95 });
  box(M.wall, 19, 2.6, -13, 13, 5, 7, { rot: [0.1, 0.4, 0.22] }); box(M.wall, 28.5, 1.8, -9, 6, 3.6, 5, { rot: [0.2, -0.5, -0.1] });
  // Benteng: [x, lebar, tinggi, z, dalam, runtuh]. Merlon besar supaya siluetnya terbaca sebagai kastil.
  const keep = (x, w, h, z, d, broken = 0, tone = 1) => {
    box(M.wall, x, h / 2, z, w, h, d, { tone }); box(M.trim, x, h - 2.4, z + 0.2, w + 0.9, 0.9, d + 0.5);
    const n = Math.max(3, Math.round(w / 3)); for (let i = 0; i < n; i++) { const q = (i + 0.5) / n; if (broken && q > 1 - broken) continue; box(M.wall, x - w / 2 + q * w, h + 0.9, z + d / 2 - 0.7, (w / n) * 0.58, 1.9, 1.4, { tone }); }
    if (broken) for (let i = 0; i < 4; i++) box(M.wall, x + w / 2 - broken * w * (i / 4 + 0.12), h + 1.2 - i * 0.2 + rnd(), z, broken * w * 0.2, 2.4 + i * 0.7, d * 0.8, { tone, rot: [0, 0, (rnd() - 0.5) * 0.2] });
  };
  const lit = (x, y, z, w = 0.7, h = 2.6) => { box(M.trim, x, y, z, w + 0.8, h + 0.8, 0.3); box(M.glow, x, y, z + 0.2, w, h, 0.1, { shadow: false }); };
  keep(-36, 24, 34, -34, 12); keep(-40, 11, 47, -37, 10, 0.35); keep(-51, 9, 40, -32, 9); keep(-22, 9, 37, -31, 10); keep(-63, 14, 24, -30, 10, 0.4); keep(-74, 9, 31, -34, 9, 0, 0.95); keep(-86, 14, 16, -30, 9, 0.5, 0.9);
  keep(-30, 6, 41, -36, 7); keep(-58, 7, 13, -20, 6, 0.3); keep(-14, 7, 15, -20, 6);
  for (const [x, y, z] of [[-45.6, 28, -27.8], [-40.8, 28, -27.8], [-31.2, 28, -27.8], [-26.4, 28, -27.8], [-36, 20, -27.8], [-41.5, 41, -31.8], [-38, 41, -31.8], [-51, 33, -27.3], [-51, 24, -27.3], [-22, 30, -25.8], [-22, 21, -25.8], [-64, 17, -24.8], [-74, 25, -29.3], [-40.8, 9.5, -27.8], [-36, 9.5, -27.8], [-31.2, 9.5, -27.8], [-51, 13, -27.3], [-22, 11, -25.8]]) lit(x, y, z);
  for (let i = 0; i < 6; i++) { box(M.wall, -48 + i * 4.8, 15, -27.4, 1.5, 30, 1.6); box(M.trim, -48 + i * 4.8, 24.6, -27.3, 2, 0.7, 2); } // penopang tegak di muka benteng
  for (let x = -37.35; x < -34.6; x += 0.45) box(M.iron, x, 2.2, -11.6, 0.09, 4.4, 0.09); for (const y of [0.9, 1.9, 2.9, 3.8]) box(M.iron, -36, y, -11.55, 3, 0.09, 0.09); // jeruji
  // Atap desa mengintip di atas tembok
  for (const [x, z, w, h] of [[-47, -20, 6, 5.4], [-41, -23, 7, 7], [-31.5, -22, 6, 6.2], [-25, -19.5, 5.5, 5]]) { box(M.wall, x, h / 2, z, w, h, 5, { tone: 1.1 }); add(new THREE.CylinderGeometry(0.01, w * 0.62, 3.2, 4).rotateY(Math.PI / 4), M.roof, x, h + 1.6, z, { scale: [1.15, 1, 0.9] }); box(M.glow, x + 0.9, h - 1, z + 2.56, 0.6, 0.8, 0.1, { shadow: false }); }
  // Pilon di sepanjang jalan
  [[62, 9], [38, 13], [3, 4], [-14, 11]].forEach(([x, h]) => { box(M.trim, x, 0.4, 3.4, 3.4, 0.8, 3.4); box(M.wall, x, h / 2 + 0.8, 3.4, 2.2, h, 2.2, { rot: [0, 0, h < 8 ? 0.05 : 0] }); });
  box(M.wall, 13, 1.1, 3.8, 7.6, 2.2, 2.2, { rot: [0.04, 0.22, 0.03] });
  for (let i = 0; i < 90; i++) { const a = 0.25 + rnd() ** 2 * 1.7, x = -96 + rnd() * 156, z = i % 4 ? -17 + rnd() * 16 : 18 + rnd() * 13; if (x > -60 && x < -12) continue; box(i % 3 ? M.wall : M.trim, x, a * 0.3, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  scene.updateMatrixWorld(true); return { scene, colliders: [], drips: [[0, 0, -90]], boxes: [] };
}
/** Jalan ke barat: iklim berganti dari malam terang (kanan) ke kabut dan hujan (kiri), lalu mulut terowongan menuju Rainhold. */
function west() {
  const scene = new THREE.Scene(), { add, box, rnd } = kit(scene), colliders = [[-41.6, -5, 0.9], [-30.4, -5, 0.9]], boxes = [];
  add(new THREE.PlaneGeometry(500, 240).rotateX(-Math.PI / 2), M.rock, 0, 0, 30, { tone: 0.8 }); add(new THREE.PlaneGeometry(500, 300), M.glow, 0, 60, -78, { shadow: false });
  // The Glass Nave di ujung kanan = bangunan yang sama dengan area luar, di letak yang sama (selisih kedua area di main.mjs).
  const nave = front().scene; nave.children.filter((m) => m.position.z === -55 || (m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width > 100)).forEach((m) => nave.remove(m)); nave.position.set(96, 0, -9.5); scene.add(nave);
  box(M.path, 7, 0.05, 11, 94, 0.12, 8.8); box(M.path, -36, 0.05, 4, 7, 0.13, 20);
  // Saluran air raksasa yang patah: dulu membawa air dari Rainhold ke The Glass Nave.
  for (const x of [-6, 9, 24]) { box(M.wall, x, 13.5, -24, 5, 27, 7, { tone: 0.9 }); box(M.trim, x, 0.8, -24, 6.4, 1.6, 8.4); box(M.trim, x, 26, -24, 6, 1.2, 8); }
  box(M.wall, -9, 30, -24, 38, 6, 8, { tone: 0.95 }); box(M.wall, 12.5, 29.4, -24, 7, 4.8, 7.4, { rot: [0, 0, -0.03] }); box(M.wall, 41, 30, -24, 20, 6, 8, { tone: 0.95 }); box(M.wall, 30.4, 29.2, -24, 3, 4, 7, { rot: [0, 0, 0.05] });
  box(M.wall, 19, 2.6, -13, 13, 5, 7, { rot: [0.1, 0.4, 0.22] }); box(M.wall, 28.5, 1.8, -9, 6, 3.6, 5, { rot: [0.2, -0.5, -0.1] });
  // Tebing berundak dan mulut terowongan: bingkai dalam bingkai, seperti lorong The Glass Nave.
  const F = -8; [[8.6, 21, 4.4], [6.6, 17, 2.6], [4.9, 13.4, 0.8]].forEach(([w, h, d], i) => { for (const q of [-1, 1]) box(M.wall, -36 + q * (w + 1.5), h / 2, F + d - 3, 3.4, h, 6, { tone: 1 - i * 0.08 }); box(M.wall, -36, h - 1.4, F + d - 3, w * 2 + 6, 2.8, 6, { tone: 1 - i * 0.08 }); });
  box(M.void, -36, 6, F - 3, 9.6, 12, 0.6);
  for (const [x, w, h, z] of [[-51, 14, 31, -14], [-64, 14, 43, -17], [-76, 12, 36, -12], [-36, 26, 38, -19], [-22.5, 7, 29, -15], [-44, 9, 47, -26], [-27, 13, 45, -27]]) box(M.wall, x, h / 2, z, w, h, 14, { tone: 0.9 });
  box(M.wall, -36, 28, F - 4, 21, 16, 8, { tone: 0.9 });
  for (const q of [-1, 1]) { box(M.trim, -36 + q * 5.6, 1.1, -5, 1.3, 2.2, 1.3); add(new THREE.CylinderGeometry(0.62, 0.36, 0.7, 8), M.iron, -36 + q * 5.6, 2.5, -5, { shadow: false }); }
  // Pilon di sepanjang jalan, satu roboh
  [[62, 9], [38, 13], [3, 4], [-17, 11]].forEach(([x, h]) => { boxes.push([x - 1.7, 1.7, x + 1.7, 5.1]); box(M.trim, x, 0.4, 3.4, 3.4, 0.8, 3.4); box(M.wall, x, h / 2 + 0.8, 3.4, 2.2, h, 2.2, { rot: [0, 0, h < 8 ? 0.05 : 0] }); });
  box(M.wall, 13, 1.1, 3.8, 7.6, 2.2, 2.2, { rot: [0.04, 0.22, 0.03] }); boxes.push([9, 2, 17, 5.6]);
  for (let i = 0; i < 90; i++) { const a = 0.25 + rnd() ** 2 * 1.7, x = -72 + rnd() * 136, z = i % 4 ? -17 + rnd() * 16 : 18 + rnd() * 13; if (Math.abs(x + 36) < 10) continue; box(i % 3 ? M.wall : M.trim, x, a * 0.3, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  scene.updateMatrixWorld(true); return { scene, colliders, drips: [[0, 0, -90]], boxes };
}
