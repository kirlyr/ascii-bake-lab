// The Drowned Road (dev only): benda di antara The Glass Nave dan Rainhold. Koordinat lokal = dunia - titik asal; tinggi dari worldLand.
import * as THREE from 'three';
import { AREAS, LINKS, ROADS, road, weights, worldLand } from '../world.mjs';
import { M, toolkit } from './rain-kit.mjs';

const PI = Math.PI, [OX, OZ] = LINKS.westway.at, line = ROADS.find((r) => r.to === 'rainhold').line.map(([x, z]) => [x - OX, z - OZ]);
const land = (x, z) => worldLand(x + OX, z + OZ), wet = (x, z) => weights(x + OX, z + OZ)[0], toRoad = (x, z) => road(x + OX, z + OZ);
/** Titik di jalan pada x lokal, dan arah jalannya (yaw: +z setempat = ke barat sepanjang jalan). */
function onRoad(x) { for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; if (x <= a[0] && x >= b[0]) { const t = (x - a[0]) / (b[0] - a[0]); return { x, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } } throw new Error(`Tidak ada jalan di x ${x}`); }

export function build() {
  const { solids, W, at, rnd, range, oct, stone, leaf, cyl, rubble, torch, bush, tree, finish } = toolkit(land);
  const lean = () => [range(-0.07, 0.07), range(-0.07, 0.07)];

  // Papan arah: tiang dengan dua papan panah. Papan atas menunjuk ke barat (Rainhold), papan bawah ke timur (The Glass Nave).
  for (const [x, z] of [[82, -2], [-32, 11]]) {
    const L = at(x, z, 0, land(x, z)); L.box(M.wood, 0, 1.9, 0, 0.24, 4.4, 0.24); L.box(M.trim, 0, 0.1, 0, 0.9, 0.5, 0.9); L.round(0, 0, 0.35, 4);
    for (const [s, y] of [[-1, 3.6], [1, 2.9]]) { L.box(M.wood, s * 0.75, y, 0.16, 1.9, 0.52, 0.1, { tone: 1.25 }); L.box(M.wood, s * 1.68, y, 0.16, 0.37, 0.37, 0.1, { rot: [0, 0, PI / 4], tone: 1.25 }); for (const f of [0.22, 0.1]) L.box(M.trim, s * 0.75, y, f, 1.4, 0.1, 0.02, { tone: 1.4 }); }
    L.box(M.iron, 0, 4.25, 0, 0.5, 0.1, 0.5); L.light(0, 4.4, 0, 'torch');
  }
  // Patok batu di kedua sisi jalan: jarang dan miring, jadi jalan tetap terbaca dari jauh.
  for (let x = 66, i = 0; x > -80; x -= range(9, 13), i++) { const p = onRoad(x), s = i % 2 ? 1 : -1, px = p.x + Math.cos(p.yaw) * 3 * s, pz = p.z - Math.sin(p.yaw) * 3 * s, h = range(0.7, 1.5), L = at(px, pz, p.yaw + range(-0.2, 0.2), land(px, pz), lean()); L.box(M.trim, 0, h / 2 - 0.3, 0, 0.55, h + 0.6, 0.45); L.box(M.trim, 0, h, 0, 0.7, 0.16, 0.6); L.round(0, 0, 0.4, h); }
  // Lentera di jalan yang basah, saat langit mulai gelap.
  for (const x of [12, -58]) { const p = onRoad(x), px = p.x + Math.cos(p.yaw) * 3.6, pz = p.z - Math.sin(p.yaw) * 3.6, L = at(px, pz, p.yaw, land(px, pz)); L.box(M.wood, 0, 1.6, 0, 0.2, 3.8, 0.2); L.box(M.wood, -0.45, 3.4, 0, 1.1, 0.14, 0.14); L.round(0, 0, 0.3, 3.4); torch(at(...L.world(-0.9, -0.3), p.yaw, land(px, pz)), 0, 3.2); }

  // Lengkungan para pembuat yang melintasi jalan: separuhnya runtuh.
  {
    const p = onRoad(-8), y = land(p.x, p.z), L = at(p.x, p.z, p.yaw, y), R = 8.5, top = 9;
    for (const s of [-1, 1]) { L.box(M.wall, s * R, top / 2 - 2, 0, 4, top + 4, 5); L.box(M.trim, s * R, 0.4, 0, 5, 2.4, 6); L.box(M.trim, s * R, top, 0, 4.4, 0.5, 5.4); L.solid(s * R - 2.4, -3, s * R + 2.4, 3, 1.6); L.solid(s * R - 2, -2.5, s * R + 2, 2.5, top); }
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 11) * PI, r = R; L.box(M.wall, -Math.cos(a) * r, top + Math.sin(a) * r, 0, 2.7, 3.6, 4.6 - (i > 5 ? 1.2 : 0), { rot: [0, 0, PI / 2 - a] }); }
    L.box(M.wall, R - 0.4, top + 1.2, 0.3, 3, 2.6, 4.2, { rot: [0.05, 0.1, -0.12] });
    for (const [x, z, k, a] of [[5.2, 6.5, 2.1, 0.5], [8.5, 9.5, 1.5, 1.3], [12.6, 3.4, 1.8, 0.2]]) { const [wx, wz] = L.world(x, z), B = at(wx, wz, a, land(wx, wz), [0.25, 0.18]); B.box(M.wall, 0, k * 0.45, 0, k * 1.7, k * 1.3, k * 1.3); solids.push({ x: wx, z: wz, r: k, y0: y - 3, y1: y + k * 1.2 }); }
    rubble(L, 9, 5, 16, 6, 0.8);
  }
  // Sisa saluran air: menyambung dari Rainhold, makin pendek dan jarang ke arah The Glass Nave.
  const run = [[-96, -76, 19], [-82, -74, 19], [-68, -71, 18], [-54, -68, 13], [-40, -65, 16], [-26, -62, 9], [-2, -58, 12], [18, -55, 5], [44, -51, 8], [70, -48, 3]];
  run.forEach(([x, z, t], i) => {
    const y = land(x, z), L = at(x, z, 0.21, y); L.box(M.wall, 0, t / 2 - 2, 0, 4.4, t + 4, 5.4); L.box(M.trim, 0, 0.4, 0, 5.6, 2.4, 6.6); L.solid(-2.8, -3.3, 2.8, 3.3, 1.6); L.solid(-2.2, -2.7, 2.2, 2.7, t);
    if (t > 15 && run[i + 1]?.[2] > 15) { const n = run[i + 1], q = at((x + n[0]) / 2, (z + n[1]) / 2, 0.21, (y + land(n[0], n[1])) / 2); q.box(M.wall, 0, 20, 0, 14.6, 3, 5); for (const s of [-1, 1]) { q.box(M.wall, s * 4.1, 17.2, 0, 2.4, 3.4, 4.8, { rot: [0, 0, s * 0.75] }); q.box(M.trim, 0, 21.7, s * 2.4, 14.6, 0.5, 0.6); } }
    else { L.box(M.wall, 0.5, t + 0.5, 0.3, 2.8, 1.8, 3.4, { rot: [0.08, 0.2, 0.12] }); rubble(L, range(-3, 3), 6, 9, 6, 0.9); }
  });
  // Pilar pembuka di sisi The Glass Nave, supaya mulut jalan terlihat dari halamannya.
  { const p = onRoad(70); for (const s of [-1, 1]) { const x = p.x + Math.cos(p.yaw) * 5.4 * s, z = p.z - Math.sin(p.yaw) * 5.4 * s, h = s > 0 ? 8.5 : 5.6, L = at(x, z, p.yaw, land(x, z)); L.box(M.wall, 0, h / 2 - 1, 0, 2, h + 2, 2); L.box(M.trim, 0, 0.3, 0, 2.8, 1.4, 2.8); if (s > 0) L.box(M.trim, 0, h, 0, 2.5, 0.5, 2.5); else L.box(M.wall, 0.2, h + 0.3, 0, 1.3, 1, 1.5, { rot: [0.1, 0.3, 0.2] }); L.solid(-1.4, -1.4, 1.4, 1.4, h); } }
  // Tempat berhenti di tengah jalan: atap kecil, bangku, gerobak yang ditinggalkan.
  { const x = -44, p = onRoad(x), z = p.z + 9, y = land(x, z), L = at(x, z, PI, y); for (const a of [-1.9, 1.9]) for (const b of [-1.2, 1.2]) L.box(M.wood, a, 1.4, b, 0.2, 3.2, 0.2); for (const s of [-1, 1]) L.box(M.roof, 0, 3.35, s * 0.85, 4.8, 0.14, 2.1, { rot: [s * 0.5, 0, 0] }); L.box(M.wood, 0, 0.55, -0.9, 3.4, 0.14, 0.6); L.box(M.wood, 0, 1.5, -1.25, 3.8, 1.9, 0.1, { tone: 0.85 }); L.solid(-2, -1.4, 2, -0.6, 3); for (const a of [-1.9, 1.9]) L.round(a, 1.2, 0.2, 3); L.light(1.2, 0.95, -0.9, 'torch');
    const [cx, cz] = L.world(-5.4, 1), C = at(cx, cz, 0.7, land(cx, cz), [0.02, 0.16]); C.box(M.wood, 0, 0.9, 0, 2.6, 0.14, 1.4); for (const s of [-1, 1]) C.box(M.wood, 0, 1.15, s * 0.68, 2.6, 0.45, 0.08); C.add(cyl(0.62, 0.62, 0.12, 12).rotateX(PI / 2), M.wood, -0.3, 0.6, 0.86); C.add(cyl(0.62, 0.62, 0.12, 12).rotateX(PI / 2), M.wood, 0.9, 0.1, -1.5, { rot: [1.35, 0, 0.2] }); C.solid(-1.4, -0.9, 1.4, 0.9, 1.5); }

  // Tumbuhan mengikuti basahnya tanah: pohon kering di timur, pohon rindang dan alang-alang di barat.
  const inside = (x, z) => Object.values(AREAS).some(({ at: [a, b], map }) => Math.hypot(x + OX - a, z + OZ - b) < map.edge + 1), used = [];
  const scatter = (n, gap, size, fn) => { for (let i = 0, k = 0; i < n && k < n * 25; k++) { const x = range(-98, 98), z = range(-118, 118); if (inside(x, z) || toRoad(x, z) < gap || run.some(([a, b]) => Math.hypot(x - a, z - b) < 6 + size) || used.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + size) || Math.hypot(x + 44, z - onRoad(-44).z - 9) < 7 + size) continue; if (fn(x, z, wet(x, z)) === false) continue; used.push([x, z, size]); i++; } };
  const dead = (x, z, h) => { const L = at(x, z, rnd() * 6, land(x, z), lean()); L.add(cyl(0.1, 0.34, h + 0.8, 6), M.bark, 0, h / 2 - 0.4, 0); for (let i = 0; i < 6; i++) { const a = i * 2.4, l = range(1, 2.1), y = h * (0.45 + i * 0.1); L.add(cyl(0.03, 0.09, l, 4), M.bark, Math.cos(a) * l * 0.38, y + l * 0.3, Math.sin(a) * l * 0.38, { rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] }); } L.round(0, 0, 0.4, h); };
  scatter(46, 4, 3, (x, z, w) => (rnd() < 0.25 + w * 0.65 ? tree(x, z, range(2.9, 4.2), range(1.6, 2.4)) : dead(x, z, range(3.2, 5))));
  scatter(44, 2, 1, (x, z, w) => (rnd() < 0.3 + w ? bush(x, z, range(0.45, 0.95)) : false));
  scatter(40, 1.4, 1.2, (x, z) => { const k = range(0.4, 1.5), y = land(x, z); W.add(stone, M.rock, x, y + k * 0.25, z, { scale: [k, k * range(0.5, 0.9), k * 0.85], rot: [rnd(), rnd() * 3, rnd() * 0.4] }); if (k > 0.6) W.round(x, z, k * 0.8, y + k * 0.8, y - 1); });
  const blade = new THREE.ConeGeometry(0.07, 1, 3, 1, true).translate(0, 0.5, 0);
  scatter(90, 0.6, 0.9, (x, z, w) => { if (w < 0.25 || rnd() > w) return false; const y = land(x, z); for (let i = 0; i < 9; i++) W.add(blade, M.foliage, x + range(-0.7, 0.7), y - 0.05, z + range(-0.7, 0.7), { scale: [1, range(0.9, 1.9), 1], rot: [range(-0.18, 0.18), 0, range(-0.18, 0.18)], tone: range(0.8, 1.2) }); });
  return finish();
}
