// The Chronicle Road (dev only): benda di antara The Glass Nave dan The Buried Reach. Koordinat lokal = dunia - titik asal; tinggi dari worldLand.
import * as THREE from 'three';
import { AREAS, LINKS, ROADS, road, weights, worldLand } from '../world.mjs';
import { M, toolkit } from './rain-kit.mjs';
import { DARK, POSTS } from './eastway.map.mjs';

const PI = Math.PI, [OX, OZ] = LINKS.eastway.at, line = ROADS.find((r) => r.to === 'reach').line.map(([x, z]) => [x - OX, z - OZ]);
const land = (x, z) => worldLand(x + OX, z + OZ), sand = (x, z) => weights(x + OX, z + OZ)[2], toRoad = (x, z) => road(x + OX, z + OZ);
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Titik di jalan pada x dunia, digeser `side` unit ke selatan jalan (negatif = utara). yaw: +x setempat = ke timur sepanjang jalan. */
function onRoad(wx, side = 0) { const x = wx - OX; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; if (x >= a[0] && x <= b[0]) { const t = (x - a[0]) / (b[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return { x: x + nx * side, z: a[1] + (b[1] - a[1]) * t + nz * side, yaw: -Math.atan2(b[1] - a[1], b[0] - a[0]) }; } } throw new Error(`Tidak ada jalan di x ${wx}`); }

export function build() {
  const { W, at, rnd, range, stone, leaf, cyl, rubble, torch, finish } = toolkit(land), used = [];
  const keep = (x, z, r) => used.push([x, z, r]), lean = (k = 0.07) => [range(-k, k), range(-k, k)];

  // --- Tembok relief: tetap setinggi itu, pasirnya yang naik. Dua panel hilang, jadi bisa dilewati ke utara. ---
  const shape = (pts, depth) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); };
  const robe = shape([[-0.224, 0], [0.177, 0], [0.102, 0.55], [0.143, 0.74], [0.122, 0.81], [0.048, 0.84], [-0.054, 0.84], [-0.14, 0.8], [-0.156, 0.7], [-0.122, 0.52]], 1), hood = shape([[-0.092, 0.8], [-0.088, 0.91], [-0.05, 0.98], [0, 1], [0.05, 0.985], [0.075, 0.93], [0.082, 0.8]], 1), disc = new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(PI / 2), halo = new THREE.TorusGeometry(1, 0.2, 4, 16);
  /** Sosok berjubah menghadap ke timur, membawa piringan atau tongkat. */
  const figure = (L, x, y, z, h, round) => {
    L.add(robe, M.trim, x, y, z, { scale: [h, h, 1.1], tone: 1.15 }); L.add(hood, M.trim, x, y, z, { scale: [h, h, 1.5], tone: 1.2 }); L.add(disc, DARK, x + h * 0.013, y + h * 0.895, z + 1.5, { scale: [h * 0.044, h * 0.058, 0.12] });
    for (const [q, l] of [[-0.12, 0.44], [-0.05, 0.5], [0.02, 0.5], [0.085, 0.46]]) L.box(M.wall, x + h * q, y + (h * l) / 2, z + 1.2, h * 0.019, h * l, 0.45, { rot: [0, 0, -q * 0.35], tone: 0.7 });
    L.box(M.trim, x + h * 0.12, y + h * 0.6, z + 1.2, h * 0.24, h * 0.047, 0.85, { rot: [0, 0, 0.3], tone: 1.2 });
    if (round) { L.add(halo, M.trim, x + h * 0.32, y + h * 0.74, z + 1, { scale: [h * 0.12, h * 0.12, 1.2], tone: 1.35 }); L.add(disc, M.trim, x + h * 0.32, y + h * 0.74, z + 0.9, { scale: [h * 0.05, h * 0.05, 1], tone: 1.3 }); } else L.box(M.trim, x + h * 0.245, y + h * 0.48, z + 0.8, h * 0.028, h * 0.96, 0.8, { tone: 1.2 });
  };
  const A = [150 - OX, -4 - OZ], B = [290 - OX, -19 - OZ], N = 8, yaw = -Math.atan2(B[1] - A[1], B[0] - A[0]), CUT = [0, 6, 0, null, 3, 0, null, 0], base = -2;
  CUT.forEach((cut, i) => {
    const t = (i + 0.5) / N, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, deep = 20 * smooth(0.18, 1, t), y = base - deep, L = at(x, z, yaw, y, [0, range(-0.012, 0.012)]), P = Math.hypot(B[0] - A[0], B[1] - A[1]) / N; keep(x, z, 11);
    if (cut === null) { // panel yang roboh: balok besar di kaki tembok
      for (const [a, b, s, r] of [[-5, 1, 3.4, 0.5], [2, -2, 2.6, -0.4], [6, 4, 1.8, 0.9]]) { const [wx, wz] = L.world(a, b), k = s * (1 - t * 0.4), Q = at(wx, wz, yaw + r, land(wx, wz), [r * 0.4, r * 0.5]); Q.box(M.wall, 0, k * 0.25, 0, k * 1.7, k * 1.4, k * 1.2); Q.solid(-k * 0.8, -k * 0.6, k * 0.8, k * 0.6, k * 0.8); }
      rubble(L, 0, 2, 9, 8, 0.8); return;
    }
    const h = 29 - cut; L.box(M.wall, 0, h / 2 - 2, -2, P, h + 4, 5, { tone: 0.95 }); L.solid(-P / 2, -4.6, P / 2, 1.2, h);
    if (!cut) { L.box(M.trim, 0, 30, -1.8, P + 0.3, 2.2, 7); for (const q of [0.4, -4.4]) L.box(M.trim, 0, 27.4, q, P, 0.7, 1); } else for (let j = 0; j < 5; j++) L.box(M.wall, (j - 2) * P * 0.195, h + rnd() * 1.4, -2, P * 0.19, 1.6 + rnd() * 3, 4.6, { tone: 0.95, rot: [0, 0, range(-0.05, 0.05)] });
    for (const s of [-1, 1]) { L.box(M.wall, s * (P / 2 - 0.9), (h - 1) / 2, 0.6, 1.9, h - 1, 2.4); L.box(M.wall, s * P * 0.3, h * 0.42, -5.4, 2.2, h * 0.84, 2.4); L.box(M.trim, s * P * 0.3, h * 0.84, -5.4, 2.6, 0.7, 2.9); } // pilaster depan, penyangga belakang
    L.box(M.wall, 0, 5 + (Math.min(h, 27) - 6) / 2, 0.35, P - 3.2, Math.min(h, 27) - 6, 0.5, { tone: 0.42 }); // latar gelap supaya sosoknya terbaca
    figure(L, -3.6, 6, 0.4, 17, i % 3 === 0); figure(L, 3, 6, 0.4, i % 2 ? 15.5 : 17, i % 3 === 1); L.box(M.carved, 0, 3.6, 0.6, P - 3.4, 3, 0.5); L.box(M.carved, 0, 14, -4.58, P * 0.42, 11, 0.2);
    if (i < 3) { L.box(M.trim, P / 2, 0.8, 3.4, 1.5, 2.2, 1.5); L.box(M.iron, P / 2, 2.1, 3.4, 1.9, 0.5, 1.9); L.solid(P / 2 - 0.9, 2.5, P / 2 + 0.9, 4.3, 2.4); L.light(P / 2, 2.6, 3.4, 'fire'); } // tungku yang menerangi relief di bagian malam
    if (deep < 6) rubble(L, 0, 5, 5, 6, 0.6);
  });

  // --- Tepi jalan ---
  for (const [wx, wz] of POSTS) { const x = wx - OX, z = wz - OZ, L = at(x, z, 0, land(x, z)); keep(x, z, 3); L.box(M.wood, 0, 1.9, 0, 0.24, 4.4, 0.24); L.box(M.trim, 0, 0.1, 0, 0.9, 0.5, 0.9); L.round(0, 0, 0.35, 4);
    for (const [s, y] of [[1, 3.6], [-1, 2.9]]) { L.box(M.wood, s * 0.75, y, 0.16, 1.9, 0.52, 0.1, { tone: 1.25 }); L.box(M.wood, s * 1.68, y, 0.16, 0.37, 0.37, 0.1, { rot: [0, 0, PI / 4], tone: 1.25 }); for (const f of [0.22, 0.1]) L.box(M.trim, s * 0.75, y, f, 1.4, 0.1, 0.02, { tone: 1.4 }); } L.box(M.iron, 0, 4.25, 0, 0.5, 0.1, 0.5); L.light(0, 4.4, 0, 'torch'); }
  // Batu bertulis, sama dengan yang ada di The Buried Reach: makin ke timur makin miring dan tenggelam.
  [[146, -1], [163, 1], [181, -1], [197, 1], [214, -1], [233, 1], [249, -1], [281, 1], [295, -1]].forEach(([wx, s], i) => { const p = onRoad(wx, s * range(4.2, 5)), w = sand(p.x, p.z), h = range(4, 5.4) - w * 1.8, L = at(p.x, p.z, p.yaw + range(-0.2, 0.2), land(p.x, p.z), [range(-1, 1) * (0.03 + 0.14 * w), (i % 2 ? 1 : -1) * (0.02 + 0.16 * w)]); keep(p.x, p.z, 2.4); L.box(M.wall, 0, h / 2 - 1, 0, 2.3, h + 2, 0.9, { tone: 1.1 }); for (const q of [-1, 1]) L.box(M.carved, 0, h / 2 - 0.2, q * 0.48, 1.8, h - 0.4, 0.1); L.box(M.trim, 0, h + 0.12, 0, 2.7, 0.42, 1.25); if (w < 0.6) L.box(M.trim, 0, 0.1, 0, 2.9, 0.7, 1.6); L.solid(-1.2, -0.5, 1.2, 0.5, h); });
  for (const [wx, s] of [[156, 1], [189, -1], [222, 1]]) { const p = onRoad(wx, s * 3.4), L = at(p.x, p.z, p.yaw + (s > 0 ? PI : 0), land(p.x, p.z), lean(0.03)); keep(p.x, p.z, 1.6); L.box(M.wood, 0, 1.6, 0, 0.2, 3.8, 0.2); L.box(M.wood, 0, 3.4, 0.45, 0.14, 0.14, 1.1); L.round(0, 0, 0.3, 3.4); torch(at(...L.world(0, 0.7), p.yaw, land(p.x, p.z)), 0, 3.2); }
  // Tiang berpanji para penggali, menggantikan lentera begitu jalannya hilang di bawah pasir.
  const flag = new THREE.PlaneGeometry(2.9, 0.95, 8, 2); { const p = flag.attributes.position; for (let i = 0; i < p.count; i++) { const t = (1.45 - p.getX(i)) / 2.9; p.setZ(i, Math.sin(t * 8) * 0.28 * t); p.setY(i, p.getY(i) * (1 - t * 0.45) - t * t * 0.55 + Math.sin(t * 9 + 1) * 0.1 * t); } flag.computeVertexNormals(); }
  for (const [wx, s] of [[240, -1], [257, 1], [274, -1], [290, 1]]) { const p = onRoad(wx, s * 3.2), L = at(p.x, p.z, 0, land(p.x, p.z), [0, range(-0.1, 0.1)]); keep(p.x, p.z, 2); L.box(M.wood, 0, 2, 0, 0.17, 5.2, 0.17); L.box(M.wood, -0.35, 4.4, 0, 0.95, 0.12, 0.12); L.add(flag, M.cloth, -1.5, 3.8, 0, { tone: 1.15 }); L.round(0, 0, 0.25, 4); }
  // Mulut jalan: sepasang pilar.
  for (const [s, h] of [[-1, 9], [1, 5.4]]) { const p = onRoad(143, s * 6), L = at(p.x, p.z, p.yaw, land(p.x, p.z), lean(0.03)); keep(p.x, p.z, 3); L.box(M.wall, 0, h / 2 - 1, 0, 2, h + 2, 2); L.box(M.trim, 0, 0.3, 0, 2.8, 1.4, 2.8); if (s < 0) L.box(M.trim, 0, h, 0, 2.5, 0.5, 2.5); else L.box(M.wall, 0.2, h + 0.3, 0, 1.3, 1, 1.5, { rot: [0.1, 0.3, 0.2] }); L.solid(-1.4, -1.4, 1.4, 1.4, h); }
  // Barisan tiang di selatan jalan: utuh di barat, tinggal kepalanya di timur.
  [[196, 7.5], [206, 6.4], [216, 7], [226, 4.2], [236, 4.6], [246, 2.4], [256, 2.8], [266, 1.2]].forEach(([wx, h], i) => { const p = onRoad(wx, 13), L = at(p.x, p.z, 0, land(p.x, p.z), lean(0.04 + i * 0.022)); keep(p.x, p.z, 3); L.add(cyl(0.95, 1.1, h + 2, 10), M.wall, 0, h / 2 - 1, 0); if (i % 3 !== 1) L.add(cyl(1.5, 1.05, 0.8, 10), M.trim, 0, h + 0.3, 0); else rubble(L, 2, 1, 4, 2.4, 0.6); if (h > 4) L.add(cyl(1.4, 1.55, 0.7, 10), M.trim, 0, 0.1, 0); L.round(0, 0, 1.2, h + 0.6); });
  { const p = onRoad(211, 17.5), L = at(p.x, p.z, 0.5, land(p.x, p.z)); keep(p.x, p.z, 5); L.add(cyl(0.95, 1.05, 7, 10).rotateZ(PI / 2 - 0.06), M.wall, 0, 0.5, 0); L.solid(-3.5, -0.9, 3.5, 0.9, 1.3); } // tiang yang rebah
  // Tempat berhenti para penggali: tenda, api, peti.
  { const p = onRoad(236, -9), L = at(p.x, p.z, p.yaw, land(p.x, p.z)); keep(p.x, p.z, 8); L.add(new THREE.ConeGeometry(2.8, 3.4, 4).rotateY(PI / 4), M.cloth, -2.5, 1.5, -1.6, { tone: 1.1 }); L.solid(-4, -3.1, -1, -0.1, 2.4); L.box(M.wood, -2.5, 3.4, -1.6, 0.1, 0.9, 0.1); for (const [x, z, k, r] of [[1.6, -2.4, 1.1, 0.3], [2.9, -1.9, 0.8, -0.4], [1.9, -2.3, 0.7, 0.9]]) L.box(M.wood, x, x === 1.9 ? 1.45 : k / 2 - 0.05, z, k * 1.2, k, k, { rot: [0, r, 0], tone: 1.15 }); L.solid(0.9, -3.1, 3.5, -1.3, 1.6);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; L.box(M.rock, 0.6 + Math.cos(a) * 0.95, 0.12, 1.6 + Math.sin(a) * 0.95, 0.5, 0.4, 0.5, { rot: [0, a, 0] }); } L.light(0.6, 0.35, 1.6, 'fire'); }

  // --- Tangan patung raksasa di gurun selatan: tujuan kecil di luar jalan. ---
  { const wx = 250, wz = 70, x = wx - OX, z = wz - OZ, L = at(x, z, 0.5, land(x, z), [-0.1, 0.1]); keep(x, z, 14);
    const finger = (px, y0, pz, len, r, tilt, curl) => { const N = 12, K = 9, pos = [], idx = []; let y = 0, d = 0; for (let i = 0; i <= N; i++) { const t = i / N, a = curl * (0.35 * smooth(0, 0.12, t) + smooth(0.38, 0.5, t) + 0.8 * smooth(0.68, 0.78, t)), rad = r * (1 - 0.24 * t - (i === 5 || i === 9 ? 0.1 : 0)) * (i === N ? 0.15 : i === N - 1 ? 0.75 : 1); if (i) { y += (len / N) * Math.cos(a); d += (len / N) * Math.sin(a); } for (let j = 0; j < K; j++) { const q = (j / K) * PI * 2; pos.push(Math.cos(q) * rad, y - Math.sin(a) * Math.sin(q) * rad, d + Math.cos(a) * Math.sin(q) * rad); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * K + j, b = i * K + ((j + 1) % K); idx.push(a, a + K, b, b, a + K, b + K); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); L.add(g, M.wall, px, y0, pz, { rot: [0, 0, tilt], tone: 1.1 }); };
    const ball = new THREE.SphereGeometry(1, 18, 12); L.add(ball, M.wall, 0, 1, -0.4, { scale: [7.4, 9, 2.9], tone: 1.1 }); L.add(ball, M.wall, -4.4, 0, 1.4, { scale: [3.2, 6, 2.6], tone: 1.1 });
    for (const [px, len, r, a, y] of [[-4.9, 13, 1.6, 0.2, 6.5], [-1.6, 15.5, 1.75, 0.06, 8.1], [1.9, 14.2, 1.68, -0.07, 7.9], [5.1, 5, 1.5, -0.24, 6.1]]) finger(px, y, -0.4, len, r, a, px > 5 ? 0.1 : 0.42); finger(-6, 0.9, 1.6, 10.5, 1.75, 0.78, 0.3);
    L.solid(-7, -3.2, 7, 2.4, 9); L.solid(-10, 0, -4, 3.6, 7); }

  // --- Tumbuhan dan batu: rumput dan pohon kering di barat, tinggal batu di timur. ---
  const inside = (x, z) => Object.values(AREAS).some(({ at: [a, b], map }) => Math.hypot(x + OX - a, z + OZ - b) < map.edge + 1);
  const scatter = (n, gap, size, fn) => { for (let i = 0, k = 0; i < n && k < n * 25; k++) { const x = range(-92, 72), z = range(-105, 105); if (inside(x, z) || toRoad(x, z) < gap || used.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + size) || fn(x, z, sand(x, z)) === false) continue; used.push([x, z, size]); i++; } };
  const dead = (x, z, h) => { const L = at(x, z, rnd() * 6, land(x, z), lean(0.12)); L.add(cyl(0.1, 0.34, h + 0.8, 6), M.bark, 0, h / 2 - 0.4, 0); for (let i = 0; i < 6; i++) { const a = i * 2.4, l = range(1, 2.3), y = h * (0.45 + i * 0.1); L.add(cyl(0.03, 0.09, l, 4), M.bark, Math.cos(a) * l * 0.38, y + l * 0.3, Math.sin(a) * l * 0.38, { rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] }); } L.round(0, 0, 0.4, h); };
  scatter(36, 4, 3, (x, z, w) => (rnd() > 1.15 - w * 1.1 ? false : dead(x, z, range(3.2, 5.4) * (1 - w * 0.4))));
  scatter(20, 2, 1, (x, z, w) => { if (rnd() < w * 1.6) return false; const r = range(0.4, 0.8), y = land(x, z); for (let i = 0; i < 3; i++) W.add(leaf, M.foliage, x + range(-0.6, 0.6) * r, y + r * range(0.3, 0.6), z + range(-0.6, 0.6) * r, { scale: [r * 0.8, r * range(0.4, 0.6), r * 0.8], tone: range(0.7, 1) }); });
  scatter(40, 1.4, 1.2, (x, z) => { const k = range(0.4, 1.8), y = land(x, z); W.add(stone, M.rock, x, y + k * 0.2, z, { scale: [k, k * range(0.45, 0.85), k * 0.85], rot: [rnd(), rnd() * 3, rnd() * 0.4] }); if (k > 0.6) W.round(x, z, k * 0.8, y + k * 0.8, y - 1); });
  return finish();
}
