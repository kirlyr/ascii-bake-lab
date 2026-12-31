// Bentuk The Ember Flats: utuh dari setiap sisi, tidak ada jalur yang mengarahkan pemain.
import * as THREE from 'three';
import { M as OLD } from '../../nave/scene.mjs';
import { kit, gear, stack } from '../../nave/regions/south.scene.mjs';
import { M as NEW } from '../materials.mjs';
import { AREAS, worldLand } from '../world.mjs';
import { RIFTS, BRIDGES, LAMPS, plain, height, rift } from './ember.map.mjs';
// Alat bangun dari nave/ memakai nomor bahan lama; diterjemahkan sekali di akhir build().
const M = OLD, SWAP = { [M.wall]: NEW.wall, [M.trim]: NEW.trim, [M.wood]: NEW.wood, [M.iron]: NEW.iron, [M.rock]: NEW.rock, [M.glow]: NEW.own0, [M.bark]: NEW.wood };
/** Permukaan lahar satu celah: pita sedikit di bawah tanah, tepinya tersembunyi di dinding celah. */
function lava({ w, line }) {
  const pos = [], idx = [], pts = []; for (let i = 1; i < line.length; i++) for (let t = 0; t < 1; t += 0.125) pts.push([0, 1].map((k) => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t)); pts.push(line.at(-1));
  pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const q of [1, -1]) { const X = x + nx * q * (w + 1.6), Z = z + nz * q * (w + 1.6); pos.push(X, plain(x, z) - 1.5, Z); } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** The Cinderworks di lereng selatan. Pemain bisa sampai di depannya; bangunannya sendiri tertutup. */
function cinderworks(k, fires) {
  const [ax, az] = AREAS.ember.at, land = (x, z) => worldLand(x + ax, z + az), { box } = k, glow = (...a) => { box(M.glow, ...a).userData.solid = false; };
  for (const [x, z, h, r] of [[-46, 222, 56, 5.4], [-34, 230, 78, 6], [8, 232, 88, 7.4], [27, 228, 96, 8], [47, 222, 60, 6]]) { const y = land(x, z), n = k.scene.children.length; stack(k, x, z, h, r); for (const m of k.scene.children.slice(n)) m.position.y += y - 2; }
  const F = 203, blocks = [[-24, 20, 17, 0], [-6, 17, 36, 1.4], [12, 20, 27, 0], [29, 15, 31, 1], [43, 13, 15, 0]]; // muka depan: x, lebar, tinggi, maju
  for (const [x, w, h, out] of blocks) { const y = land(x, F); box(M.wall, x, y + h / 2 - 5, F + 9 - out, w, h + 10, 18 + out); box(M.trim, x, y + h + 0.3, F + 9 - out, w + 1, 1.2, 19 + out); box(M.trim, x, y - 0.4, F - 0.6 - out, w + 0.8, 3.4, 2); }
  { const y = land(12, F); glow(12, y + 6, F - 0.15, 11, 12.4, 0.3); for (const q of [-1, 1]) box(M.trim, 12 + q * 6.6, y + 6, F - 1, 2.4, 14.4, 3); box(M.trim, 12, y + 13.6, F - 1.2, 16.4, 2.6, 3.6); for (let i = 0; i < 6; i++) box(M.iron, 7.4 + i * 1.84, y + 6.3, F - 1.3, 0.45, 12.4, 0.45); for (const h of [3.4, 8.6]) box(M.iron, 12, y + h, F - 1.3, 11.2, 0.5, 0.6); box(M.trim, 12, y - 0.2, F - 2.4, 14, 1, 4.4); }
  for (const [x, h, w, t, out] of [[-6, 11, 2, 6, 1.4], [-6, 24, 2, 6, 1.4], [29, 13, 2, 6, 1], [29, 22, 2, 5, 1], [-28, 9, 1.6, 4, 0], [-20, 9, 1.6, 4, 0], [12, 20.5, 5, 2, 0], [43, 9, 1.8, 3.4, 0]]) { const y = land(blocks.find(([a, b]) => Math.abs(a - x) < b / 2)[0], F); box(M.trim, x, y + h, F - out - 0.1, w + 1.2, t + 1.2, 0.7); glow(x, y + h, F - out - 0.5, w, t, 0.2); }
  // Tiang-tiang pengantar di lereng menuju mulut tungku, sebagian patah
  for (const [z, a, b] of [[140, 5, 9], [156, 10, 4], [172, 11, 11], [188, 7, 12]]) for (const [q, h] of [[-1, a], [1, b]]) { const x = 12 + q * 10, y = land(x, z); box(M.wall, x, y + h / 2 - 1.5, z, 2.4, h + 3, 2.4, { rot: [0, 0, h < 6 ? q * 0.08 : 0] }); box(M.trim, x, y + 0.2, z, 3.6, 2.2, 3.6); if (h > 8) box(M.iron, x, y + h + 0.2, z, 3, 0.6, 3); }
  { const x = -24, y = land(x, F); box(M.trim, x, y + 2.4, F - 0.4, 4, 5.6, 1.2); box(M.wood, x, y + 1.9, F - 1.05, 2.1, 4, 0.2); box(M.iron, x, y + 2.6, F - 1.2, 2.1, 0.2, 0.12); for (const q of [-1, 1]) { const X = x + q * 4, Y = land(X, F - 3); box(M.iron, X, Y + 1.3, F - 3, 0.2, 2.8, 0.2); box(M.iron, X, Y + 2.75, F - 3, 0.8, 0.16, 0.8); fires.push([X, Y + 2.9, F - 3, 1]); } }
}
/** Pipa berdinding tebal, terbuka di kedua ujung dan terlihat dari dalam. */
export function tube(L, r, { wall = 0.45, seg = 18, ring = 7 } = {}) {
  const o = [[r - wall, -L / 2], [r, -L / 2]]; for (let y = -L / 2 + ring / 2; y < L / 2 - 1; y += ring) o.push([r, y - 0.5], [r + 0.5, y - 0.5], [r + 0.5, y + 0.5], [r, y + 0.5]); o.push([r, L / 2], [r - wall, L / 2], [r - wall, -L / 2]);
  return new THREE.LatheGeometry(o.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}
/** Tabrakan pipa: sepuluh papan melingkar, jadi bagian dalamnya tetap bisa dilewati. */
export const tubeSolids = (m, L, r) => Array.from({ length: 10 }, (_, i) => { const a = i * 0.6283, e = new THREE.Matrix4().compose(m.position, m.quaternion, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(r - 0.1, 0, 0)).elements; return { c: [e[12], e[13], e[14]], h: [0.35, L / 2, r * 0.33], r: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]] }; });
export function build() {
  const scene = new THREE.Scene(), k = kit(scene, 77), { add, box, rnd, flat } = k, gy = plain, solids = [], soft = (m) => { m.userData.solid = false; return m; };
  /** Kotak tabrakan dalam koordinat lokal sebuah mesh: c = pusat, h = setengah ukuran, a = putaran terhadap z lokal. */
  const hull = (m, c, h, a = 0) => { m.updateMatrixWorld(true); const e = new THREE.Matrix4().copy(m.matrixWorld).multiply(new THREE.Matrix4().makeRotationZ(a).setPosition(...c)).elements, C = [e[12], e[13], e[14]], reach = Math.hypot(...h); if (C[1] - reach > gy(C[0], C[2]) + 9 || C[1] + Math.abs(e[1]) * h[0] + Math.abs(e[5]) * h[1] + Math.abs(e[9]) * h[2] < gy(C[0], C[2])) return; solids.push({ c: C, h, r: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]] }); };
  const on = (mat, x, z, w, h, d, o = {}) => box(mat, x, gy(x, z) + h / 2 - (o.sink ?? 0.6), z, w, h, d, o);
  const pipe = (a, b, r, o) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), m = soft(add(flat(tube(L, r, o)), M.iron, 0, 0, 0)); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); solids.push(...tubeSolids(m, L, r).filter(({ c: [x, y, z] }) => y > gy(x, z) - 0.6 && y < gy(x, z) + 14)); return m; };
  const wheel = (R, teeth, spokes, thick, x, y, z, rot, o = {}) => { const m = soft(add(gear(R, teeth, spokes, thick, o), M.iron, x, y, z, { rot })), T = thick / 2 + 0.6, ri = R * 0.69; for (const q of [-1, 1]) { const f = soft(add(gear(R, teeth, spokes, 0.7, { ...o, rim: 0.06, hub: 0.3 }), M.iron, 0, 0, 0)); f.position.copy(new THREE.Vector3(0, 0, q * (thick / 2 + 0.3)).applyEuler(m.rotation).add(m.position)); f.rotation.copy(m.rotation); }
    const n = teeth, s = (Math.PI * 2) / n; for (let i = 0; i < n; i++) { const a = (i + 0.5) * s, out = o.cut?.includes(i) ? R * 0.87 : R; hull(m, [Math.cos(a) * (ri + out) / 2, Math.sin(a) * (ri + out) / 2, 0], [(out - ri) / 2, R * 0.89 * Math.sin(s / 2), T], a); }
    for (let i = 0; i < spokes; i++) if (!o.skip?.includes(i)) { const a = (i * Math.PI * 2) / spokes; hull(m, [Math.cos(a) * R * 0.47, Math.sin(a) * R * 0.47, 0], [R * 0.24, R * 0.055, thick / 2], a); } for (let i = 0; i < 4; i++) hull(m, [0, 0, 0], [R * 0.3, R * 0.125, T], i * 0.7854); return m; };
  for (const r of RIFTS) { soft(add(lava(r), M.glow, 0, 0, 0));
    // Penghalang tak terlihat di atas lahar, terputus di jembatan
    const wall = (x, z, l, w, a, deep = 0) => { const near = BRIDGES.some(([bx, bz, , bw, ba]) => { const dx = x - bx, dz = z - bz; return Math.abs(dx * Math.sin(ba) + dz * Math.cos(ba)) < bw + l && Math.hypot(dx, dz) < 9; }); if (near && deep < 3) { for (const q of [-0.5, 0.5]) wall(x + Math.cos(a) * l * q, z + Math.sin(a) * l * q, l / 2, w, a, deep + 1); return; } if (!near) solids.push({ c: [x, gy(x, z) - 0.5, z], h: [l, 2.1, w], rot: [0, -a, 0], ghost: true }); };
    for (const [x, z] of r.line.slice(1, -1)) for (const a of [0, 0.7854]) wall(x, z, r.w * 0.85, r.w * 0.85, a); // tikungan
    r.line.slice(1).forEach(([bx, bz], i) => { const [ax, az] = r.line[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 6), a = Math.atan2(bz - az, bx - ax); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, end = Math.min(i ? 1 : t * 1.6, i < r.line.length - 2 ? 1 : (1 - t) * 1.6, 1); wall(ax + (bx - ax) * t, az + (bz - az) * t, L / n / 2, Math.max(0.5, r.w * (0.25 + 0.75 * end) + 0.75), a); } });
  }
  // Penanda utama: roda gigi raksasa setengah terkubur. Bisa dikelilingi, dan dilewati di antara jari-jarinya.
  wheel(22, 26, 8, 4.2, 0, 5.5, 0, [-0.06, 0.12, 0.2], { skip: [0], cut: [4, 5, 11] });
  for (const [x, z, a, b] of [[27, 6, 0.6, 0.2], [-29, -8, 2.1, -0.3], [18, -19, 1.2, 0.1]]) on(M.iron, x, z, 4.6, 3.4, 4, { rot: [b, a, b * 0.6] }); // gigi yang lepas
  // Roda rebah di barat, roda kecil di timur laut
  wheel(14, 18, 6, 2.6, -62, 1.6, 14, [-1.36, 0.1, 0.3]); wheel(9, 14, 5, 2, 62, gy(62, -40) + 4, -40, [-0.2, 0.9, 0.2], { cut: [3] });
  // Saluran panas: ruas utuh di atas penyangga (bisa dilewati di bawahnya), lalu ruas jatuh yang bisa dimasuki
  pipe([-128, 12, -70], [-78, 12, -62], 4.2); pipe([-74, 9.5, -61], [-52, 1.4 + gy(-52, -57), -57], 4.2);
  for (const x of [-118, -98, -82]) { const z = -70 + (x + 128) * 0.16; for (const q of [-1, 1]) box(M.wall, x, 4, z + q * 4.2, 3, 13, 2.4, { rot: [q * -0.1, -0.16, 0] }); on(M.trim, x, z, 5, 2, 13, { rot: [0, -0.16, 0] }); }
  { const x = -34, z = -70, y = gy(x, z) + 2.7; pipe([x - 9, y, z - 3], [x + 9, y, z + 3], 4.2); } { const x = 88, z = -14, y = gy(x, z) + 2.4; pipe([x - 6, y, z + 8], [x + 6, y, z - 8], 3.8); }
  // Rumah tuang yang runtuh: empat sisi dengan tiga jalan masuk
  { const X = 56, Z = 48, w = (dx, dz, a, h, d, o) => on(M.wall, X + dx, Z + dz, a, h, d, o);
    // Dinding dari petak batu setinggi berbeda (tepi atas patah), dengan jendela tinggi yang bolong.
    const wall = (x0, z0, x1, z1, h0, h1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 2.6)), sx = Math.abs(x1 - x0) > Math.abs(z1 - z0), c = L / n; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, h = h0 + (h1 - h0) * t + (rnd() - 0.5) * 3.4, y = gy(X, Z), put = (a, b, d = 2.2) => box(M.wall, X + x, y + (a + b) / 2, Z + z, sx ? c : d, b - a, sx ? d : c); if (i % 3 === 1 && h > 9) { put(-1.2, 3.4); put(7.6, h); } else put(-1.2, h, i % 3 ? 2.2 : 2.9); } };
    wall(-18, -13, -8, -13, 18, 12); wall(1, -13, 18, -13, 6, 14); wall(-18, -11, -18, 13, 17, 9); wall(18, -12, 18, -2, 13, 6); wall(18, 4, 18, 13, 12, 21); wall(-16, 14, 5, 14, 9, 5); wall(9, 14, 19, 14, 11, 19);
    for (const [dx, dz, h] of [[-8, -5, 13], [7, -5, 7], [-8, 6, 9], [7, 6, 15]]) { on(M.trim, X + dx, Z + dz, 3.4, 1.5, 3.4); w(dx, dz, 2.2, h, 2.2); } on(M.iron, X, Z + 1, 6, 2.6, 5); box(M.glow, X, gy(X, Z) + 2.1, Z + 1, 4.6, 0.3, 3.6, { shadow: false }); }
  // Cerobong roboh: pangkal masih berdiri, badannya terbaring dalam tiga ruas
  { const x = -78, z = -96; stack(k, x, z, 17, 6, { broken: true }); let px = x + 12; for (const [L, r] of [[17, 5.2], [14, 4.6], [10, 4]]) { const z2 = z + (px - x) * 0.35; pipe([px, gy(px, z2) + r - 1.4, z2], [px + L, gy(px + L, z2 + L * 0.35) + r - 1.4, z2 + L * 0.35], r, { ring: 6, seg: 8 }); px += L + 4; } }
  // Pilon dan dinding tersebar, tidak membentuk jalur
  for (const [x, z, h, w, r] of [[-14, -46, 11, 3, 0.05], [12, -58, 7, 3, -0.1], [84, -74, 18, 6, 0.06], [100, 52, 15, 6, -0.08], [-96, 70, 17, 6, 0.07], [-8, 98, 9, 3.4, 0.05], [12, 104, 13, 3.4, -0.04], [-70, 84, 6, 4, 0.2], [30, 36, 5, 3, 0.14], [-42, 8, 6, 3, -0.12], [66, -100, 9, 4, 0.1], [-108, 8, 11, 5, -0.06]]) { on(M.wall, x, z, w, h, w, { rot: [r * 0.5, r * 7, r], sink: 1.2 }); on(M.trim, x, z, w + 1.6, 1.8, w + 1.6, { rot: [0, r * 7, 0] }); }
  for (const [x, z, h, r] of [[-31, 22, 6, 0.1], [-8, 41, 5, -0.12], [20, 26, 6.6, 0.08], [-24, -60, 6, -0.1], [50, -66, 7, 0.1], [78, 34, 6, 0.12], [-80, 60, 6.4, -0.1], [36, 118, 6, 0.1], [-100, -44, 7, 0.08], [6, -100, 6, -0.08], [104, -40, 6, 0.1]]) { const y = gy(x, z); add(new THREE.CylinderGeometry(0.1, 0.38, h, 6), M.bark, x, y + h / 2 - 0.3, z, { rot: [0, 0, r] }); for (let i = 0; i < 5; i++) { const t = 0.48 + i * 0.1, a = i * 2.3, l = 2 - i * 0.25; const m = soft(add(new THREE.CylinderGeometry(0.03, 0.1, l, 5), M.bark, x - Math.sin(r) * h * (t - 0.5), y + h * t, z)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8)); m.position.add(new THREE.Vector3(0, l / 2, 0).applyQuaternion(m.quaternion)); } }
  // Kemah penjaga api di dekat roda gigi: peti, bangku batu, dan tungku kecil
  for (const [x, z, a, h, d, t] of [[-24, 27, 1.5, 1.2, 1.2, 0.4], [-25, 28.6, 1, 0.9, 1, 1.1], [-17, 34, 3.4, 0.6, 0.9, 0.2], [-15.5, 30, 0.9, 0.6, 3, 0.3]]) on(M.wood, x, z, a, h, d, { rot: [0, t, 0], sink: 0.05 }); on(M.iron, -19.5, 30.5, 1.8, 0.9, 1.8, { sink: 0.1 }); box(M.glow, -19.5, gy(-19.5, 30.5) + 0.85, 30.5, 1.3, 0.2, 1.3, { shadow: false });
  for (const [x, z, l, w, a] of BRIDGES) { box(M.trim, x, plain(x, z), z, l * 2, 0.7, w * 2, { rot: [0, a, 0] }); for (const q of [-1, 1]) box(M.wall, x + Math.sin(a) * q * (w + 0.2), plain(x, z) + 0.2, z + Math.cos(a) * q * (w + 0.2), l * 2, 2.6, 0.5, { rot: [0, a, 0] }); }
  const fires = LAMPS.map(([x, y, z]) => { const g = y - 3.2; box(M.iron, x, g + 1.3, z, 0.2, 2.8, 0.2); box(M.iron, x, y - 0.45, z, 0.8, 0.16, 0.8); box(M.trim, x, g + 0.1, z, 0.9, 0.6, 0.9); return [x, y - 0.3, z, 1]; });
  for (let i = 0; i < 420; i++) { const a = 0.25 + rnd() ** 2 * 1.7, x = (rnd() - 0.5) * 260, z = (rnd() - 0.5) * 260, r = [rnd() - 0.5, rnd() * 3, rnd() - 0.5]; if (rift(x, z) > a + 0.5 && !LAMPS.some((l) => Math.hypot(l[0] - x, l[2] - z) < 3)) box(i % 4 ? M.rock : M.iron, x, height(x, z) + a * 0.25, z, a * 1.4, a * 0.85, a, { rot: r }).userData.solid = a > 0.9; }
  cinderworks(k, fires);
  for (const m of scene.children) m.userData.mat = SWAP[m.userData.mat]; return { scene, fires, solids };
}
