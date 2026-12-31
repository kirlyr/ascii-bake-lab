// Bentuk The Ember Flats: utuh dari setiap sisi, tidak ada jalur yang mengarahkan pemain.
import * as THREE from 'three';
import { M as OLD } from '../../nave/scene.mjs';
import { kit } from '../../nave/regions/south.scene.mjs';
import { M as NEW } from '../materials.mjs';
import { cog, drum, works } from './ember-works.mjs';
import { RIFTS, BRIDGES, LAMPS, plain, height, rift } from './ember.map.mjs';
// Alat bangun dari nave/ memakai nomor bahan lama; diterjemahkan sekali di akhir build().
const M = OLD, SWAP = { [M.wall]: NEW.wall, [M.trim]: NEW.trim, [M.wood]: NEW.wood, [M.iron]: NEW.iron, [M.rock]: NEW.rock, [M.glow]: NEW.own0, [M.bark]: NEW.wood };
/** Permukaan lahar satu celah: pita sedikit di bawah tanah, tepinya tersembunyi di dinding celah. */
function lava({ w, line }) {
  const pos = [], idx = [], pts = []; for (let i = 1; i < line.length; i++) for (let t = 0; t < 1; t += 0.125) pts.push([0, 1].map((k) => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t)); pts.push(line.at(-1));
  pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const q of [1, -1]) { const X = x + nx * q * (w + 1.6), Z = z + nz * q * (w + 1.6); pos.push(X, plain(x, z) - 1.5, Z); } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Pipa berdinding tebal, terbuka di kedua ujung dan terlihat dari dalam. */
export function tube(L, r, { wall = 0.45, seg = 18, ring = 7 } = {}) {
  const o = [[r - wall, -L / 2], [r, -L / 2]]; for (let y = -L / 2 + ring / 2; y < L / 2 - 1; y += ring) o.push([r, y - 0.5], [r + 0.5, y - 0.5], [r + 0.5, y + 0.5], [r, y + 0.5]); o.push([r, L / 2], [r - wall, L / 2], [r - wall, -L / 2]);
  return new THREE.LatheGeometry(o.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}
/** Tabrakan pipa: sepuluh papan melingkar, jadi bagian dalamnya tetap bisa dilewati. */
export const tubeSolids = (m, L, r) => Array.from({ length: 10 }, (_, i) => { const a = i * 0.6283, e = new THREE.Matrix4().compose(m.position, m.quaternion, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(r - 0.1, 0, 0)).elements; return { c: [e[12], e[13], e[14]], h: [0.35, L / 2, r * 0.33], r: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]] }; });
export function build() {
  const scene = new THREE.Scene(), k = kit(scene, 77), { add, box, rnd, flat } = k, gy = plain, solids = [], quads = [], soft = (m) => { m.userData.solid = false; return m; };
  /** Kotak tabrakan dalam koordinat lokal sebuah mesh: c = pusat, h = setengah ukuran, a = putaran terhadap z lokal. */
  const hull = (m, c, h, a = 0) => { m.updateMatrixWorld(true); const e = new THREE.Matrix4().copy(m.matrixWorld).multiply(new THREE.Matrix4().makeRotationZ(a).setPosition(...c)).elements, C = [e[12], e[13], e[14]], reach = Math.hypot(...h); if (C[1] - reach > gy(C[0], C[2]) + 9 || C[1] + Math.abs(e[1]) * h[0] + Math.abs(e[5]) * h[1] + Math.abs(e[9]) * h[2] < gy(C[0], C[2])) return; solids.push({ c: C, h, r: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]] }); };
  const on = (mat, x, z, w, h, d, o = {}) => box(mat, x, gy(x, z) + h / 2 - (o.sink ?? 0.6), z, w, h, d, o);
  const pipe = (a, b, r, o) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), m = soft(add(flat(tube(L, r, o)), M.iron, 0, 0, 0)); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); solids.push(...tubeSolids(m, L, r).filter(({ c: [x, y, z] }) => y > gy(x, z) - 0.6 && y < gy(x, z) + 14)); return m; };
  const wheel = (R, teeth, spokes, thick, x, y, z, rot, o = {}) => { const m = new THREE.Object3D(), T = thick / 2 + 0.6, ri = R * 0.69; m.position.set(x, y, z); m.rotation.set(...rot); m.updateMatrixWorld(true); cog(quads, m.matrixWorld, R, teeth, spokes, thick, o);
    const n = teeth, s = (Math.PI * 2) / n; for (let i = 0; i < n; i++) { const a = (i + 0.5) * s, out = o.cut?.includes(i) ? R * 0.87 : R; hull(m, [Math.cos(a) * (ri + out) / 2, Math.sin(a) * (ri + out) / 2, 0], [(out - ri) / 2, R * 0.89 * Math.sin(s / 2), T], a); }
    for (let i = 0; i < spokes; i++) if (!o.skip?.includes(i)) { const a = (i * Math.PI * 2) / spokes; hull(m, [Math.cos(a) * R * 0.47, Math.sin(a) * R * 0.47, 0], [R * 0.24, R * 0.055, thick / 2], a); } for (let i = 0; i < 4; i++) hull(m, [0, 0, 0], [R * 0.3, R * 0.125, T], i * 0.7854); return m; };
  for (const r of RIFTS) { soft(add(lava(r), M.glow, 0, 0, 0));
    // Penghalang tak terlihat di atas lahar, terputus di jembatan
    const wall = (x, z, l, w, a, deep = 0) => { const near = BRIDGES.some(([bx, bz, , bw, ba]) => { const dx = x - bx, dz = z - bz; return Math.abs(dx * Math.sin(ba) + dz * Math.cos(ba)) < bw + l && Math.hypot(dx, dz) < 9; }); if (near && deep < 3) { for (const q of [-0.5, 0.5]) wall(x + Math.cos(a) * l * q, z + Math.sin(a) * l * q, l / 2, w, a, deep + 1); return; } if (!near) solids.push({ c: [x, gy(x, z) - 0.5, z], h: [l, 2.1, w], rot: [0, -a, 0], ghost: true }); };
    for (const [x, z] of r.line.slice(1, -1)) for (const a of [0, 0.7854]) wall(x, z, r.w * 0.85, r.w * 0.85, a); // tikungan
    r.line.slice(1).forEach(([bx, bz], i) => { const [ax, az] = r.line[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 6), a = Math.atan2(bz - az, bx - ax); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, end = Math.min(i ? 1 : t * 1.6, i < r.line.length - 2 ? 1 : (1 - t) * 1.6, 1); wall(ax + (bx - ax) * t, az + (bz - az) * t, L / n / 2, Math.max(0.5, r.w * (0.25 + 0.75 * end) + 0.75), a); } });
  }
  // Roda gigi raksasa yang jatuh di barat: setengah terkubur, bisa dilewati di antara jari-jarinya
  wheel(44, 34, 8, 7, -84, 12, -36, [-0.1, 0.95, 0.2], { skip: [0], cut: [5, 6, 13] });
  for (const [x, z, a, b] of [[-50, -26, 0.6, 0.2], [-104, -58, 2.1, -0.3]]) on(M.iron, x, z, 8, 6, 7, { rot: [b, a, b * 0.6] });
  // Cawan tuang raksasa yang terguling di timur: orang berkemah di dalamnya
  { const X = 82, Z = -46, g = new THREE.LatheGeometry([[0, -22], [17, -22], [20, -18], [24, 20], [25.4, 20], [25.4, 23], [22.4, 23], [18, -16], [0, -19]].map(([x, y]) => new THREE.Vector2(x, y)), 20), m = soft(add(flat(g), M.iron, X, gy(X, Z) + 19, Z, { rot: [0, 0, 1.5] })); solids.push(...tubeSolids(m, 42, 24).filter(({ c: [x, y, z] }) => y > gy(x, z) + 1 && y < 14)); for (const q of [-1, 1]) soft(box(M.iron, X, gy(X, Z) + 20, Z + q * 25, 7, 7, 5));
    for (const [dx, dz, a] of [[4, -6, 0.3], [9, 5, 1.2]]) { const y = gy(X, Z) + 0.6; for (const q of [-1, 1]) box(M.wood, X + dx + Math.cos(a) * q * 1.1, y + 1.4, Z + dz - Math.sin(a) * q * 1.1, 0.2, 3.6, 4.6, { rot: [0, a, q * 0.7] }); } }
  for (const a of [0.2, 1.3, 2.4]) soft(box(M.wood, 78, gy(78, -46) + 0.6, -46, 2.4, 0.4, 0.4, { rot: [0, a, 0.1] })); // api unggun di dalam cawan
  // Jalur pipa udara panas di atas tiang setinggi 46, menyeberangi dataran
  for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const z0 = 14 - i * 34, x = q * (122 - i * 2); { const a = [x, 46 - i * 3, z0], b = [q * (120 - i * 2), 43 - i * 3, z0 - 32]; drum(quads, NEW.iron, a, b, 7, 7, 14); for (const t of [0.04, 0.35, 0.66, 0.96]) { const c = (u) => a.map((v, j) => v + (b[j] - v) * u); drum(quads, NEW.iron, c(t - 0.02), c(t + 0.02), 8, 8, 14, { tone: 1.2, cap: 1.2 }); } } const z = z0 - 16; for (const s of [-1, 1]) box(M.wall, x + s * 7, 17, z, 4, 42, 5, { rot: [0, 0, s * 0.08] }); on(M.trim, x, z, 26, 3, 9); }
  // Pilon di kedua sisi jalan, setinggi tembok
  for (const [z, a, b] of [[-92, 24, 15], [-54, 30, 30], [-16, 11, 34]]) for (const [q, h] of [[-1, a], [1, b]]) { const x = q * 31; on(M.trim, x, z, 10, 5, 10); on(M.wall, x, z, 6.4, h, 6.4); if (h > 28) { box(M.iron, x, gy(x, z) + h - 0.4, z, 8, 2, 8); soft(box(M.iron, x - q * 4, gy(x, z) + h - 3, z, 9, 1, 1)); } }
  for (const [x, z, l, w, a] of BRIDGES) { box(M.trim, x, plain(x, z), z, l * 2, 0.7, w * 2, { rot: [0, a, 0] }); for (const q of [-1, 1]) box(M.wall, x + Math.sin(a) * q * (w + 0.2), plain(x, z) + 0.2, z + Math.cos(a) * q * (w + 0.2), l * 2, 2.6, 0.5, { rot: [0, a, 0] }); }
  const fires = LAMPS.map(([x, y, z]) => { const g = y - 3.2; box(M.iron, x, g + 1.3, z, 0.2, 2.8, 0.2); box(M.iron, x, y - 0.45, z, 0.8, 0.16, 0.8); box(M.trim, x, g + 0.1, z, 0.9, 0.6, 0.9); return [x, y - 0.3, z, 1]; }); fires.push([78, gy(78, -46) + 0.9, -46, 1.6]);
  for (let i = 0; i < 420; i++) { const a = 0.25 + rnd() ** 2 * 1.7, x = (rnd() - 0.5) * 260, z = (rnd() - 0.5) * 260, r = [rnd() - 0.5, rnd() * 3, rnd() - 0.5]; if (z < 18 - a && Math.abs(x) > 3 && rift(x, z) > a + 0.5 && !LAMPS.some((l) => Math.hypot(l[0] - x, l[2] - z) < 3)) box(i % 4 ? M.rock : M.iron, x, height(x, z) + a * 0.25, z, a * 1.4, a * 0.85, a, { rot: r }).userData.solid = a > 0.9; }
  for (const m of scene.children) m.userData.mat = SWAP[m.userData.mat];
  works(k, fires, solids, quads); return { scene, fires, solids, quads };
}
