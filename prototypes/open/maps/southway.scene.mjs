// The Slag Road (dev only): benda di antara The Glass Nave dan The Ember Flats. Koordinat lokal = dunia - titik asal; tinggi dari worldLand.
import * as THREE from 'three';
import { AREAS, LINKS, ROADS, road, weights, worldLand } from '../world.mjs';
import { M, toolkit } from './rain-kit.mjs';
import { tube, tubeSolids } from './ember.scene.mjs';
import { noise } from './ember.map.mjs';
import map from './southway.map.mjs';

const PI = Math.PI, [OX, OZ] = LINKS.southway.at, line = ROADS.find((r) => r.to === 'ember').line.map(([x, z]) => [x - OX, z - OZ]);
const land = (x, z) => worldLand(x + OX, z + OZ), heat = (x, z) => weights(x + OX, z + OZ)[3], toRoad = (x, z) => road(x + OX, z + OZ);
/** Titik di jalan pada z lokal, dan arah jalannya (yaw: +z setempat = ke selatan sepanjang jalan). */
function onRoad(z) { for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; if (z >= a[1] && z <= b[1]) { const t = (z - a[1]) / (b[1] - a[1]); return { x: a[0] + (b[0] - a[0]) * t, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } } throw new Error(`Tidak ada jalan di z ${z}`); }

export function build() {
  const { solids, W, at, rnd, range, flat, stone, cyl, rubble, torch, bush, tree, finish } = toolkit(land), planks = [], taken = [];
  const lean = () => [range(-0.07, 0.07), range(-0.07, 0.07)], side = (z, off) => { const p = onRoad(z); return [p.x + Math.cos(p.yaw) * off, p.z - Math.sin(p.yaw) * off, p.yaw]; };

  // Papan arah: papan atas ke selatan (The Ember Flats), papan bawah ke utara (The Glass Nave).
  for (const [wx, wz] of [...new Map(map.signs.map((s) => [s.z, [s.x, s.z]])).values()]) {
    const x = wx - OX, z = wz - OZ, L = at(x, z, 0, land(x, z)); L.box(M.wood, 0, 1.9, 0, 0.24, 4.4, 0.24); L.box(M.trim, 0, 0.1, 0, 0.9, 0.5, 0.9); L.round(0, 0, 0.35, 4); taken.push([x, z, 3]);
    for (const [s, y] of [[1, 3.6], [-1, 2.9]]) { L.box(M.wood, 0.16, y, s * 0.75, 0.1, 0.52, 1.9, { tone: 1.25 }); L.box(M.wood, 0.16, y, s * 1.68, 0.1, 0.37, 0.37, { rot: [PI / 4, 0, 0], tone: 1.25 }); for (const f of [0.1, 0.22]) L.box(M.trim, f, y, s * 0.75, 0.02, 0.1, 1.4, { tone: 1.4 }); }
    L.box(M.iron, 0, 4.25, 0, 0.5, 0.1, 0.5); L.light(0, 4.4, 0, 'torch');
  }
  // Pilar pembuka di sisi The Glass Nave: batu bersih, tanpa besi.
  for (const s of [-1, 1]) { const [x, z, yaw] = side(-68, 5.4 * s), h = s < 0 ? 8.5 : 5, L = at(x, z, yaw, land(x, z)); L.box(M.wall, 0, h / 2 - 1, 0, 2, h + 2, 2); L.box(M.trim, 0, 0.3, 0, 2.8, 1.4, 2.8); if (s < 0) L.box(M.trim, 0, h, 0, 2.5, 0.5, 2.5); else L.box(M.wall, 0.2, h + 0.3, 0, 1.3, 1, 1.5, { rot: [0.1, 0.3, 0.2] }); L.solid(-1.4, -1.4, 1.4, 1.4, h); taken.push([x, z, 3]); }
  // Patok batu di kedua sisi, makin miring dan terbenam ke selatan.
  for (let z = -76, i = 0; z < 78; z += range(9, 13), i++) { const [x, Z, yaw] = side(z, i % 2 ? 3.1 : -3.1), w = heat(x, Z), h = range(0.9, 1.6) - w * 0.5, L = at(x, Z, yaw + range(-0.2, 0.2), land(x, Z), [range(-0.07, 0.07) * (1 + w * 3), range(-0.07, 0.07) * (1 + w * 3)]); L.box(M.trim, 0, h / 2 - 0.3, 0, 0.55, h + 0.6, 0.45); L.box(M.trim, 0, h, 0, 0.7, 0.16, 0.6); L.round(0, 0, 0.4, h); }
  for (const [z, s] of [[-40, 1], [-6, -1], [40, 1]]) { const [x, Z, yaw] = side(z, 3.7 * s), L = at(x, Z, yaw, land(x, Z)), w = heat(x, Z), m = w > 0.3 ? M.iron : M.wood; L.box(m, 0, 1.6, 0, 0.2, 3.8, 0.2); L.box(m, -0.45 * s, 3.4, 0, 1.1, 0.14, 0.14); L.round(0, 0, 0.3, 3.4); torch(at(...L.world(-0.9 * s, -0.3), yaw, land(x, Z)), 0, 3.2); taken.push([x, Z, 2]); }

  // Saluran panas raksasa: utuh dan melintasi jalan di selatan, lalu patah menjadi ruas-ruas yang makin jarang ke arah The Glass Nave.
  const pipe = (a, b, r, o) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), n = d.length(), m = W.add(tube(n, r, { seg: 12, ring: 9, ...o }), M.iron, 0, 0, 0, { tone: 0.72 }); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); planks.push(...tubeSolids(m, n, r)); for (let t = 0; t <= n; t += 4) taken.push([a[0] + (b[0] - a[0]) * t / n, a[2] + (b[2] - a[2]) * t / n, r + 1.5]); return m; };
  const fallen = (x, z, yaw, n, r, sink = 1.3, tip = 0) => { const dx = Math.sin(yaw) * n / 2, dz = Math.cos(yaw) * n / 2; return pipe([x - dx, land(x - dx, z - dz) + r - sink, z - dz], [x + dx, land(x + dx, z + dz) + r - sink + tip, z + dz], r); };
  { const from = [92, 62], to = [-34, 14], y = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => land(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t))) + 10.5, on = (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], yaw = Math.atan2(to[0] - from[0], to[1] - from[1]);
    const P = (t, h = y) => { const [x, z] = on(t); return [x, h, z]; }; pipe(P(0), P(0.42), 4.2); pipe(P(0.43), P(0.93), 4.2);
    { const [x, z] = on(1.13); pipe(P(0.955, y - 1.6), [x, land(x, z) + 2.4, z], 4.2); }
    for (const t of [0.05, 0.2, 0.34, 0.5, 0.63, 0.88]) { const [x, z] = on(t), g = land(x, z), L = at(x, z, yaw, g), h = y - 3.6 - g; for (const s of [-1, 1]) { L.box(M.wall, s * 3.6, h / 2 - 1, 0, 2.4, h + 3.4, 3, { rot: [0, 0, s * 0.1] }); L.solid(s * 3.6 - 1.5, -1.6, s * 3.6 + 1.5, 1.6, h); } L.box(M.trim, 0, 0.1, 0, 11.5, 1.8, 4.6); L.solid(-5.75, -2.3, 5.75, 2.3, 1); taken.push([x, z, 7]); }
    { const [x, z] = on(0.945), L = at(x, z, yaw, land(x, z)); rubble(L, 0, 0, 14, 7, 1); for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; const m = W.add(new THREE.BoxGeometry(1.8, 3 + rnd() * 2, 0.3), M.iron, x + Math.cos(a) * 5.5, land(x + Math.cos(a) * 5.5, z + Math.sin(a) * 5.5) + 0.7, z + Math.sin(a) * 5.5); m.rotation.set(range(-0.7, 0.7), a, range(-0.9, 0.9)); } } }
  fallen(27, -7, 0.5, 15, 3.9); fallen(-31, -22, -0.9, 13, 3.9, 1.6, 1.2); fallen(-66, -2, 1.35, 17, 4.1); fallen(22, -41, 1.2, 7, 3.4, 2.6);
  // Terak yang dulu masih cair: membeku dengan sisa bara di mulut pipa.
  for (const [x, z, n] of [[-45, 11, 8], [31, 1.5, 5]]) for (let i = 0; i < n; i++) { const a = rnd() * 6.28, q = 4 * Math.sqrt(rnd()), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, k = range(0.5, 1.4); W.add(stone, i % 3 ? M.rock : M.ember, X, land(X, Z) + (i % 3 ? 0.05 : 0.02), Z, { scale: [k, i % 3 ? 0.35 : 0.22, k * 0.8], rot: [0, rnd() * 3, 0], tone: 0.6 }); }

  // Timbunan terak, makin banyak dan tinggi ke selatan
  for (const [x, z, r, h] of [[-23, 50, 12, 6.5], [-44, 62, 15, 9], [30, 72, 13, 6], [58, 30, 13, 7], [-66, 34, 11, 5], [44, -14, 8, 3.4], [-20, 17, 6, 2.4], [84, 6, 12, 5]]) {
    const y = land(x, z), g = new THREE.ConeGeometry(r, h + 3, 14, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), Y = p.getY(i), q = 0.86 + noise(X * 0.35 + x, Z * 0.35 + z) * 0.3; p.setXYZ(i, X * q, Y - Math.max(0, Y - h * 0.38) * 0.35, Z * q); }
    W.add(flat(g), M.ash, x, y + (h + 3) / 2 - 3, z, { tone: 0.75 }); for (const t of [0.18, 0.42, 0.66]) W.round(x, z, r * (1 - t) * 0.92, y + h * t, y - 4); rubble(W, x, z, 7, r + 2, 0.9); taken.push([x, z, r + 1]);
  }
  // Cerobong kecil yang patah: bangunan pertama milik The Cinderworks di sepanjang jalan.
  { const x = -62, z = 62 - 78, y = land(x, z), L = at(x, z, 0.3, y); L.box(M.trim, 0, 0.8, 0, 8, 3.6, 8); L.add(flat(cyl(2.4, 3.2, 15, 8)), M.wall, 0, 8.5, 0); for (const [h, r] of [[6, 3.05], [12, 2.7]]) L.add(flat(cyl(r, r, 0.8, 8)), M.iron, 0, h, 0); for (const a of [0.4, 1.3, 2.4]) L.box(M.wall, Math.cos(a) * 1.9, 16.4 + a * 0.5, Math.sin(a) * 1.9, 1.3, 3 + a, 1.1, { rot: [0, -a, 0] }); L.solid(-4, -4, 4, 4, 2.6); L.round(0, 0, 3.3, 17); rubble(L, 5, 4, 10, 6, 0.9); taken.push([x, z, 9]); }
  // Gerobak terak yang ditinggalkan dan bangku pengangkut
  { const [x, z, yaw] = side(12, 7.5), L = at(x, z, yaw + 0.5, land(x, z), [0.03, -0.08]); L.box(M.wood, 0, 1, 0, 1.7, 0.16, 3); for (const s of [-1, 1]) { L.box(M.wood, s * 0.8, 1.4, 0, 0.1, 0.8, 3); L.box(M.wood, 0, 1.4, s * 1.45, 1.7, 0.8, 0.1); for (const q of [-0.9, 0.9]) L.add(cyl(0.65, 0.65, 0.14, 12).rotateZ(PI / 2), M.wood, s * 1, 0.6, q); L.box(M.wood, s * 0.5, 0.8, 2.6, 0.12, 0.12, 2.4, { rot: [0.2, 0, 0] }); } for (let i = 0; i < 7; i++) L.add(stone, M.rock, range(-0.5, 0.5), 1.55 + rnd() * 0.25, range(-1.1, 1.1), { scale: [0.4, 0.32, 0.4], rot: [rnd() * 3, rnd() * 3, 0], tone: 0.7 }); L.solid(-1.1, -1.6, 1.1, 1.6, 2); taken.push([x, z, 5]);
    const B = at(...side(17, 6.4), land(...side(17, 6.4))); B.box(M.trim, 0, 0.45, 0, 0.9, 0.3, 2.6); for (const s of [-1, 1]) B.box(M.trim, 0, 0.1, s * 0.9, 0.7, 0.7, 0.4); B.solid(-0.45, -1.3, 0.45, 1.3, 0.6); taken.push([...side(17, 6.4).slice(0, 2), 3]); }

  // Tumbuhan: rindang di utara, kering di tengah, lalu tinggal batang hangus dan tunggul.
  const inside = (x, z) => Object.values(AREAS).some(({ at: [a, b], map: m }) => Math.hypot(x + OX - a, z + OZ - b) < m.edge + 1);
  const scatter = (n, gap, size, fn) => { for (let i = 0, k = 0; i < n && k < n * 30; k++) { const x = range(-98, 98), z = range(-96, 92); if (inside(x, z) || toRoad(x, z) < gap || taken.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + size)) continue; if (fn(x, z, heat(x, z)) === false) continue; taken.push([x, z, size]); i++; } };
  const dead = (x, z, h, w) => { const L = at(x, z, rnd() * 6, land(x, z), [range(-0.07, 0.07) * (1 + w * 2), range(-0.07, 0.07) * (1 + w * 2)]), tone = 1 - w * 0.55, n = Math.round(6 - w * 3); L.add(cyl(0.1, 0.36, h + 0.8, 6), M.bark, 0, h / 2 - 0.4, 0, { tone }); for (let i = 0; i < n; i++) { const a = i * 2.4, l = range(1, 2.1), y = h * (0.45 + i * 0.1); L.add(cyl(0.03, 0.09, l, 4), M.bark, Math.cos(a) * l * 0.38, y + l * 0.3, Math.sin(a) * l * 0.38, { rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], tone }); } L.round(0, 0, 0.4, h); };
  const stump = (x, z) => { const L = at(x, z, 0, land(x, z), lean()), h = range(0.6, 1.5); L.add(flat(cyl(0.34, 0.5, h + 0.6, 7)), M.bark, 0, h / 2 - 0.3, 0, { tone: 0.45 }); L.round(0, 0, 0.5, h); if (rnd() < 0.5) { const t = L.add(cyl(0.16, 0.3, 4.4, 6).rotateX(PI / 2), M.bark, 1.2, 0.25, 2.6, { tone: 0.45 }); t.rotation.y = 0.3; } };
  scatter(36, 4, 2.6, (x, z, w) => (w < 0.12 && rnd() < 0.35 ? tree(x, z, range(2.9, 4.2), range(1.6, 2.3)) : w > 0.35 && rnd() < 0.4 ? stump(x, z) : dead(x, z, range(3.4, 5.6), Math.min(1, w * 1.8))));
  scatter(20, 2, 1, (x, z, w) => (w < 0.1 ? bush(x, z, range(0.45, 0.9)) : false));
  scatter(60, 1.4, 1.2, (x, z, w) => { const k = range(0.4, 1.6), y = land(x, z), iron = rnd() < w * 0.4; W.add(iron ? new THREE.BoxGeometry(1.6, 0.7, 1.1) : stone, iron ? M.iron : M.rock, x, y + k * 0.22, z, { scale: [k, k * range(0.5, 0.9), k * 0.85], rot: [rnd(), rnd() * 3, rnd() * 0.4], tone: 1 - w * 0.25 }); if (k > 0.6) W.round(x, z, k * 0.8, y + k * 0.7, y - 1); });
  const made = finish(); made.solids.push(...planks.filter(({ c: [x, y, z] }) => y > land(x, z) - 0.6)); return made;
}
