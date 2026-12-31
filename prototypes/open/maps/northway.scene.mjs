// The Frost Steps (dev only): benda di antara The Glass Nave dan The Broken Span. Koordinat lokal = dunia - titik asal; tinggi dari worldLand.
import * as THREE from 'three';
import { AREAS, LINKS, ROADS, road, weights, worldLand } from '../world.mjs';
import { M, toolkit } from './rain-kit.mjs';

const PI = Math.PI, [OX, OZ] = LINKS.northway.at, line = ROADS.find((r) => r.to === 'span').line;
const land = (x, z) => worldLand(x + OX, z + OZ), cold = (x, z) => weights(x + OX, z + OZ)[1], toRoad = (x, z) => road(x + OX, z + OZ);
/** Titik di jalan pada z DUNIA (jalan selalu menuju utara), hasil lokal. side(q) = titik q unit di timur jalan. yaw: +z setempat = ke utara sepanjang jalan. */
function onRoad(Z) {
  for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; if (Z <= a[1] && Z >= b[1]) { const t = (Z - a[1]) / (b[1] - a[1]), x = a[0] + (b[0] - a[0]) * t - OX, z = Z - OZ, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return { x, z, yaw, side: (q) => [x - Math.cos(yaw) * q, z + Math.sin(yaw) * q] }; } }
  throw new Error(`Tidak ada jalan di z ${Z}`);
}

export function build() {
  const { solids, W, at, rnd, range, stone, leaf, cyl, rubble, torch, finish } = toolkit(land);
  const lean = (k = 0.07) => [range(-k, k), range(-k, k)];
  /** Gundukan salju rendah yang memanjang mengikuti angin. Tidak menghalangi. */
  const drift = (x, z, r, h = r * 0.22) => W.add(leaf, M.snow, x, land(x, z) - h * 0.25, z, { scale: [r, h, r * 0.55], rot: [0, 0.35 + range(-0.25, 0.25), 0], tone: 0.56 });
  /** Salju di atas benda. */
  const cap = (L, x, y, z, w, d, h = 0.16) => L.box(M.snow, x, y + h / 2, z, w, h, d, { tone: 0.56 });

  // Papan arah: papan atas ke utara (The Broken Span), papan bawah kembali ke The Glass Nave.
  for (const [X, Z, a] of [[98, -84, 0.45], [-34, -296, 0.6]]) {
    const x = X - OX, z = Z - OZ, L = at(x, z, a, land(x, z)); L.box(M.wood, 0, 1.9, 0, 0.24, 4.4, 0.24); L.box(M.trim, 0, 0.1, 0, 0.9, 0.5, 0.9); L.round(0, 0, 0.35, 4);
    for (const [s, y] of [[-1, 3.6], [1, 2.9]]) { L.box(M.wood, s * 0.75, y, 0.16, 1.9, 0.52, 0.1, { tone: 1.25 }); L.box(M.wood, s * 1.68, y, 0.16, 0.37, 0.37, 0.1, { rot: [0, 0, PI / 4], tone: 1.25 }); for (const f of [0.22, 0.1]) L.box(M.trim, s * 0.75, y, f, 1.4, 0.1, 0.02, { tone: 1.4 }); if (cold(x, z) > 0.3) cap(L, s * 0.75, y + 0.26, 0.16, 1.8, 0.16, 0.1); }
    L.box(M.iron, 0, 4.25, 0, 0.5, 0.1, 0.5); L.light(0, 4.4, 0, 'torch');
  }

  // Patok batu di kedua sisi jalan; di salju diganti tongkat penanda berkain merah.
  for (let Z = -92, i = 0; Z > -292; Z -= range(8, 12), i++) { if (Z < -132 && Z > -166) continue; const [x, z] = onRoad(Z).side(i % 2 ? 3.1 : -3.1), w = cold(x, z), h = range(0.8, 1.6) * (1 - w * 0.35), L = at(x, z, onRoad(Z).yaw + range(-0.2, 0.2), land(x, z), lean()); if (w > 0.2) { L.box(M.wood, 0, 1.1, 0, 0.16, 2.8, 0.16); L.box(M.cloth, 0, 2.1, 0, 0.26, 0.42, 0.26); drift(x + 0.3, z + 0.5, 1.1 + w, 0.35 + w * 0.2); L.round(0, 0, 0.2, 2.4); continue; } L.box(M.trim, 0, h / 2 - 0.3, 0, 0.55, h + 0.6, 0.45); L.box(M.trim, 0, h, 0, 0.7, 0.16, 0.6); L.round(0, 0, 0.4, h); }

  // Tiang lentera dengan lonceng kecil terbungkus kain, sama dengan di The Broken Span.
  for (const [Z, s] of [[-178, 1], [-206, -1], [-236, 1], [-268, -1]]) { const p = onRoad(Z), [x, z] = p.side(3.6 * s), y = land(x, z), L = at(x, z, p.yaw, y); L.box(M.wood, 0, 1.7, 0, 0.2, 4, 0.2); L.box(M.wood, 0, 3.35, 0, 1.9, 0.14, 0.14); L.add(cyl(0.06, 0.32, 0.7, 7), M.cloth, -0.75 * s, 2.85, 0); L.box(M.iron, 0.6 * s, 2.98, 0, 0.32, 0.44, 0.32); L.light(0.6 * s, 2.78, 0, 'torch'); cap(L, 0, 3.42, 0, 1.8, 0.2, 0.1); L.round(0, 0, 0.3, 3.4); drift(x, z, 1.5, 0.4); }

  // The Frost Steps: undakan balok kayu di lereng tempat embun beku mulai, lalu undakan salju padat bertepi balok di utara.
  const flight = (from, to, gap, wide, snowy) => { for (let Z = from, i = 0; Z > to; Z -= gap, i++) {
    const p = onRoad(Z), n = onRoad(Z - gap), len = Math.hypot(n.x - p.x, n.z - p.z), x = (p.x + n.x) / 2, z = (p.z + n.z) / 2, y = Math.max(land(p.x, p.z), land(n.x, n.z), land(x, z)) + 0.1, L = at(x, z, p.yaw, y), w = wide + range(-0.5, 0.5);
    for (let k = -1; k <= 1; k++) L.box(snowy ? M.snow : M.wood, (k * w) / 3 + range(-0.04, 0.04), -0.8, 0, w / 3 - 0.08, 1.6, len + 0.25, { tone: snowy ? 0.5 : range(0.8, 1.1) });
    L.box(M.wood, 0, -0.08, -len / 2 - 0.1, w + 0.4, 0.3, 0.34, { tone: 1.45 }); L.solid(-w / 2, -len / 2 - 0.12, w / 2, len / 2 + 0.12, 0, -2);
    for (const s of [-1, 1]) if (snowy || i % 3 === 0) L.add(leaf, M.snow, s * (w / 2 - 0.2), -0.02, range(-0.6, 0.6), { scale: [range(0.7, 1.2) * (snowy ? 1.2 : 0.8), snowy ? 0.24 : 0.14, len * 0.55], tone: 0.56 });
  } };
  flight(-137, -159, 1.7, 6.6, false); flight(-271, -297, 4.2, 6.2, true);
  // Tembok sisi undakan dan sepasang menhir di puncaknya.
  for (const s of [-1, 1]) for (const [a, b, h] of [[-137, -143, 1.5], [-143.4, -149, 1.2], [-150.5, -157, s > 0 ? 1.6 : 0.7]]) { const [ax, az] = onRoad(a).side(4.3 * s), [bx, bz] = onRoad(b).side(4.3 * s), x = (ax + bx) / 2, z = (az + bz) / 2, y = Math.max(land(ax, az), land(bx, bz)), l = Math.hypot(bx - ax, bz - az), L = at(x, z, Math.atan2(bx - ax, bz - az), y); L.box(M.wall, 0, h / 2 - 2, 0, 1, h + 4, l); L.box(M.trim, 0, h, 0, 1.25, 0.24, l + 0.1); cap(L, 0, h + 0.12, range(-0.4, 0.4), 1.05, l * 0.8, 0.12); L.solid(-0.6, -l / 2, 0.6, l / 2, h + 0.15); }
  for (const s of [-1, 1]) { const [x, z] = onRoad(-161.5).side(5 * s), h = s > 0 ? 9 : 5.4, L = at(x, z, onRoad(-161.5).yaw, land(x, z), s > 0 ? [0, 0.03] : [0.05, -0.06]); L.box(M.wall, 0, h / 2 - 1, 0, 2.2, h + 2, 1.8); L.box(M.trim, 0, 0.3, 0, 3, 1.4, 2.6); L.box(M.trim, 0, h * 0.62, 0, 2.4, 0.4, 2); if (s > 0) { L.box(M.trim, 0, h, 0, 2.8, 0.5, 2.3); cap(L, 0, h + 0.25, 0, 2.6, 2.1, 0.25); } else { L.box(M.wall, 0.3, h + 0.2, 0, 1.4, 0.9, 1.5, { rot: [0.1, 0.3, 0.25] }); rubble(at(x, z, 0, 0), 0, 3, 9, 3.5, 0.8); } cap(L, 0, 1, 1.05, 2.6, 0.5, 0.2); L.solid(-1.5, -1.3, 1.5, 1.3, h); if (s > 0) torch(at(...L.world(-1.2, -1), onRoad(-161.5).yaw + PI, land(x, z)), 0, 3); drift(x, z - 1.6, 3, 0.7); }

  // Sisa The Glass Nave di selatan: tembok berjendela kosong, tiang tumbang, dan dasar tiang yang berderet ke utara.
  { const p = onRoad(-104), [x, z] = p.side(15), L = at(x, z, p.yaw + PI / 2 + 0.1, land(x, z)); // muka tembok menghadap jalan
    for (const [a, w, h] of [[-9, 3, 11], [-3, 3, 14.5], [3, 3, 8.5], [9, 3, 4.5]]) { L.box(M.wall, a, h / 2 - 2, 0, w, h + 4, 2); L.box(M.trim, a, 0.5, 0, w + 0.7, 2, 2.8); L.solid(a - w / 2 - 0.3, -1.4, a + w / 2 + 0.3, 1.4, h); }
    for (const a of [-6, 0, 6]) { L.box(M.wall, a, 0.2, 0, 3, 3, 1.8); L.solid(a - 1.5, -0.9, a + 1.5, 0.9, 1.7); }
    for (const [a, y, r] of [[-7.1, 10, -0.7], [-4.9, 10.2, 0.7]]) L.box(M.wall, a, y, 0, 1.5, 3, 1.8, { rot: [0, 0, r] }); L.box(M.trim, -6, 11.4, 0, 2, 1.2, 2.2);
    L.box(M.wall, -6, 13, 0, 9, 1.8, 2); rubble(L, 5, 3, 22, 7, 1); }
  { const [x, z] = onRoad(-112).side(-9), L = at(x, z, 0.5, land(x, z)); for (let i = 0; i < 4; i++) { const q = i * 3.5 - 5, [wx, wz] = L.world(q, i === 3 ? 1.2 : 0); at(wx, wz, 0.5 + (i === 3 ? 0.5 : 0), land(wx, wz)).add(cyl(1.25, 1.3, 3.2, 10).rotateZ(PI / 2), M.wall, 0, 0.85, 0, { rot: [i * 0.6, 0, range(-0.05, 0.05)] }); solids.push({ x: wx, z: wz, hx: 1.6, hz: 1.2, yaw: 0.5 + (i === 3 ? 0.5 : 0), y0: land(wx, wz) - 3, y1: land(wx, wz) + 2 }); } rubble(L, 7, 2, 10, 4, 0.7); }
  for (const [Z, q, h] of [[-90, -8, 6.5], [-126, 9, 7.5], [-130, -9, 2.4], [-172, 11, 4.2], [-196, -12, 6], [-226, 12, 3.2], [-250, -11, 4.6]]) { const [x, z] = onRoad(Z).side(q), w = cold(x, z), L = at(x, z, onRoad(Z).yaw, land(x, z), lean(0.04)); L.box(M.trim, 0, 0, 0, 3.6, 2, 3.6); L.add(cyl(1.15, 1.25, h + 1, 10), M.wall, 0, h / 2, 0); if (h > 5) L.box(M.trim, 0, h + 0.7, 0, 3.1, 0.6, 3.1); if (w > 0.03) { L.add(cyl(0.95, 1.1, 0.24, 10), M.snow, 0, h + (h > 5 ? 1.1 : 0.6), 0, { tone: 0.56 }); drift(x - 0.8, z + 1.6, 3.2 + w * 1.5, 0.7 + w * 0.7); } L.solid(-1.8, -1.8, 1.8, 1.8, 1); L.round(0, 0, 1.25, h + 1); if (rnd() < 0.7) rubble(L, 2.5, 2, 6, 2.5, 0.6); }

  // Tempat berteduh di tengah salju: tiga dinding rendah, atap miring tertimbun, api, dan kereta luncur.
  { const p = onRoad(-218), [x, z] = p.side(-11), L = at(x, z, p.yaw - PI / 2 , land(x, z)); // muka menghadap jalan
    L.box(M.wall, 0, 0.9, -2.2, 6, 4.2, 0.7); for (const s of [-1, 1]) { L.box(M.wall, s * 2.8, 0.6, -0.6, 0.7, 3.4, 3); L.box(M.wood, s * 2.8, 1.5, 1.7, 0.24, 3.6, 0.24); L.solid(s * 2.8 - 0.4, -2.2, s * 2.8 + 0.4, 1.9, 3); } L.solid(-3.1, -2.6, 3.1, -1.8, 3.4);
    L.box(M.roof, 0, 3.35, -0.2, 6.8, 0.18, 5.2, { rot: [-0.09, 0, 0] }); L.box(M.snow, 0, 3.62, -0.25, 6.6, 0.4, 5, { rot: [-0.09, 0, 0], tone: 0.56 }); L.box(M.wood, 0, 0.55, -1.4, 4, 0.14, 0.7); for (const s of [-1.6, 1.6]) L.box(M.wood, s, 0.2, -1.4, 0.16, 0.7, 0.5); L.solid(-2, -1.8, 2, -1.05, 0.65);
    for (let i = 0; i < 6; i++) L.box(M.wood, Math.cos(i) * 0.25, 0.14, 1.1 + Math.sin(i) * 0.25, 0.9, 0.16, 0.16, { rot: [0, i * 1.05, 0.2] }); L.light(0, 0.3, 1.1, 'fire'); drift(...L.world(-4.2, -1.6), 3, 1); drift(...L.world(3.8, -3), 3.4, 1.1);
    const S = at(...L.world(5.2, 2.4), p.yaw + 0.5, land(...L.world(5.2, 2.4)), [0.03, 0.05]); for (const s of [-1, 1]) { S.box(M.wood, s * 0.55, 0.12, 0, 0.12, 0.12, 3); S.box(M.wood, s * 0.55, 0.42, 1.62, 0.12, 0.12, 0.8, { rot: [-0.9, 0, 0] }); S.box(M.wood, s * 0.55, 0.32, -0.6, 0.1, 0.4, 0.1); } S.box(M.wood, 0, 0.55, -0.2, 1.4, 0.1, 2.4); S.box(M.cloth, 0, 0.9, -0.5, 1.1, 0.6, 1.4); cap(S, 0, 1.2, -0.5, 1, 1.3, 0.12); S.solid(-0.7, -1.5, 0.7, 1.5, 1.2); }

  // Pohon gundul, batu, dan gundukan salju: makin ke utara makin putih.
  const inside = (x, z) => Object.values(AREAS).some(({ at: [a, b], map }) => Math.hypot(x + OX - a, z + OZ - b) < map.edge + 1), used = [];
  const scatter = (n, gap, size, fn) => { for (let i = 0, k = 0; i < n && k < n * 25; k++) { const x = range(-120, 120), z = range(-70, 165); if (inside(x, z) || toRoad(x, z) < gap || solids.some((s) => Math.hypot(x - s.x, z - s.z) < (s.r ?? Math.max(s.hx, s.hz)) + size) || used.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + size)) continue; if (fn(x, z, cold(x, z)) === false) continue; used.push([x, z, size]); i++; } };
  scatter(52, 3.4, 2.4, (x, z, w) => { const h = range(3.4, 6.2), L = at(x, z, rnd() * 6, land(x, z), lean()); L.add(cyl(0.09, 0.32, h + 0.8, 6), M.bark, 0, h / 2 - 0.4, 0); for (let i = 0; i < 7; i++) { const a = i * 2.4, l = range(1.1, 2.4) * (1.15 - i * 0.09), y = h * (0.4 + i * 0.09), r = [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]; L.add(cyl(0.03, 0.09, l, 4), M.bark, Math.cos(a) * l * 0.38, y + l * 0.3, Math.sin(a) * l * 0.38, { rot: r }); if (w > 0.35 && i % 2) L.add(cyl(0.05, 0.08, l * 0.7, 3), M.snow, Math.cos(a) * l * 0.38, y + l * 0.3 + 0.1, Math.sin(a) * l * 0.38, { rot: r, tone: 0.56 }); } L.round(0, 0, 0.4, h); if (w > 0.25) drift(x, z, range(1, 1.7), 0.35); });
  scatter(46, 1.6, 1.3, (x, z, w) => { const k = range(0.45, 1.7), y = land(x, z); W.add(stone, M.rock, x, y + k * 0.25, z, { scale: [k, k * range(0.5, 0.9), k * 0.85], rot: [rnd() * 0.5, rnd() * 3, rnd() * 0.4] }); if (w > 0.15) W.add(leaf, M.snow, x, y + k * 0.72, z, { scale: [k * 0.66, k * 0.22, k * 0.56], tone: 0.56 }); if (k > 0.6) W.round(x, z, k * 0.8, y + k * 0.8, y - 1); if (w > 0.3) drift(x + k * 0.5, z + k * 0.7, k * 1.7, 0.4); });
  scatter(60, 1.8, 2.2, (x, z, w) => { if (rnd() > w * 1.4) return false; drift(x, z, range(2, 4.6)); });
  return finish();
}
