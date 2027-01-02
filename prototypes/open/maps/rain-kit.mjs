// Alat menyusun bentuk untuk Rainhold dan jalan ke sana (dev only). land(x, z) = tinggi tanah di koordinat scene.
import * as THREE from 'three';
import { kit } from '../../gate/scene.mjs';
import { M as SHARED } from '../materials.mjs';
export const M = { ...SHARED, void: SHARED.own0, glow: SHARED.own1, blade: SHARED.iron, bark: SHARED.wood };
const PI = Math.PI;

export function toolkit(height) {
  const { scene, rnd, range, add: put, flat, arch, oct } = kit(), props = []; // props = benda yang bisa digambar huruf (lihat props.mjs): jenis, letak, ukuran
  const solids = [], lights = [];
  const cube = new THREE.BoxGeometry(1, 1, 1), stone = flat(new THREE.DodecahedronGeometry(1, 0)), leaf = new THREE.IcosahedronGeometry(1.12, 0);
  { const p = leaf.attributes.position, n = leaf.attributes.normal; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } } // normal bulat: titik dipakai bersama, file lebih kecil
  const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n);
  const open = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n, 1, true);
  const span = (a, b) => [(a + b) / 2, b - a];

  /** Kerangka setempat: +z = muka depan, yaw memutar melawan jarum jam dilihat dari atas. */
  function at(X, Z, yaw = 0, Y = 0, tilt = [0, 0]) {
    const g = new THREE.Group(); g.position.set(X, Y, Z); g.rotation.set(tilt[0], yaw, tilt[1], 'YXZ'); scene.add(g);
    const c = Math.cos(yaw), s = Math.sin(yaw), world = (x, z) => [X + x * c + z * s, Z - x * s + z * c];
    const add = (geo, mat, x, y, z, o = {}) => put(geo, mat, x, y, z, { parent: g, ...o });
    return {
      yaw, world, add,
      box: (mat, x, y, z, w, h, d, o = {}) => add(cube, mat, x, y, z, { ...o, scale: [w, h, d] }),
      solid: (x0, z0, x1, z1, y1 = 20, y0 = -12, o = {}) => { const [x, w] = span(x0, x1), [z, d] = span(z0, z1), [wx, wz] = world(x, z); solids.push({ x: wx, z: wz, hx: w / 2, hz: d / 2, yaw, y0: Y + y0, y1: Y + y1, ...o }); },
      /** Papan padat yang miring ke depan atau belakang sebesar `a`, untuk atap yang bisa diinjak. */
      slab: (x, y, z, w, h, d, a) => { const [wx, wz] = world(x, z), p = Math.cos(a), q = Math.sin(a); solids.push({ c: [wx, Y + y, wz], h: [w / 2, h / 2, d / 2], r: [c, s * q, s * p, 0, p, -q, -s, c * q, c * p] }); },
      round: (x, z, r, y1 = 20, y0 = -12) => { const [wx, wz] = world(x, z); solids.push({ x: wx, z: wz, r, y0: Y + y0, y1: Y + y1 }); },
      light: (x, y, z, kind) => { const [wx, wz] = world(x, z); lights.push({ at: [wx, Y + y, wz], kind }); },
    };
  }
  const W = at(0, 0);
  const rubble = (L, x, z, n, r, size = 0.4) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, q = r * Math.sqrt(rnd()), k = size * range(0.5, 1.2), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, [wx, wz] = L.world(px, pz); W.add(stone, M.rock, wx, height(wx, wz) + k * 0.3, wz, { scale: [k, k * 0.75, k * 0.9], rot: [rnd() * 3, rnd() * 3, 0] }); } };
  const torch = (F, x, y) => { F.box(M.iron, x, y - 0.45, 0.3, 0.1, 0.7, 0.1, { shadow: false }); F.box(M.iron, x, y - 0.7, 0.15, 0.08, 0.08, 0.35, { shadow: false }); F.box(M.iron, x, y - 0.12, 0.3, 0.3, 0.12, 0.3, { shadow: false }); F.light(x, y + 0.1, 0.3, 'torch'); };
  const bush = (x, z, r) => { const y = height(x, z); props.push(['bush', x, y, z, r, 0]); for (let i = 0; i < 5; i++) { const a = rnd() * 6.28, b = rnd() * 0.8; W.add(leaf, M.foliage, x + Math.cos(a) * r * b, y + r * range(0.35, 0.75), z + Math.sin(a) * r * b, { scale: [r * range(0.55, 0.85), r * range(0.45, 0.7), r * range(0.55, 0.85)], tone: range(0.8, 1.15) }); } W.round(x, z, r * 0.7, y + r, y - 1); };
  const tree = (x, z, h, r) => { const y = height(x, z), L = at(x, z, 0, y); props.push(['tree', x, y, z, r, h]); L.add(open(0.16, 0.36, h + 0.6, 6), M.bark, 0, h / 2 - 0.3, 0); for (let i = 0; i < 3; i++) L.add(open(0.05, 0.12, 1.8, 4), M.bark, Math.cos(i * 2.1) * 0.5, h * 0.8, Math.sin(i * 2.1) * 0.5, { rot: [Math.sin(i * 2.1) * 0.8, 0, -Math.cos(i * 2.1) * 0.8] });
    for (let i = 0; i < 10; i++) { const t = (i + rnd()) / 10, a = i * 2.4, q = r * Math.sin(PI * (0.18 + t * 0.78)) * Math.sqrt(0.3 + 0.7 * rnd()); L.add(leaf, M.foliage, Math.cos(a) * q, h * 0.72 + t * r * 1.9, Math.sin(a) * q, { scale: [r * range(0.42, 0.58), r * range(0.32, 0.45), r * range(0.42, 0.58)], tone: range(0.75, 1.2) }); } L.round(0, 0, 0.5, h); L.solid(-r * 0.72, -r * 0.72, r * 0.72, r * 0.72, h * 0.72 + r * 1.8, 2.7); }; // tajuk menahan kamera, tokoh lewat di bawahnya
  /** Ke format bersama: tabrakan hanya dari `solids`, lingkaran = satu kotak kecil atau dua kotak bersilang. dz = geser scene ke selatan. */
  const finish = (dz = 0) => {
    scene.position.z = dz;
    scene.traverse((o) => { if (o.isMesh) Object.assign(o.userData, { solid: false, double: o.geometry.type === 'PlaneGeometry' }); });
    const boxes = solids.flatMap((o) => o.c ? [{ ...o, c: [o.c[0], o.c[1], o.c[2] + dz] }] : [o].flatMap(({ x, z, r, hx = r * 0.82, hz = r * 0.82, yaw = 0, y0, y1 }) => (r > 0.7 ? [0, PI / 4] : [yaw]).map((a) => ({ c: [x, (y0 + y1) / 2, z + dz], h: [hx, (y1 - y0) / 2, hz], rot: [0, a, 0] }))));
    scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh && o.geometry === stone && o.userData.mat === M.rock && o.scale.x >= 0.4) { const p = o.getWorldPosition(new THREE.Vector3()); props.push(['rock', p.x, p.y, p.z - dz, o.scale.x, o.scale.y]); } });
    return { scene, props: props.map(([k, x, y, z, ...s]) => [k, ...[x, y, z + dz, ...s].map((v) => +v.toFixed(2))]), solids: boxes, fires: lights.map(({ at: [x, y, z], kind }) => [x, y, z + dz, { fire: 1, torch: 0.45, dim: 0.24 }[kind]]) };
  };
  return { scene, solids, W, at, put, rnd, range, flat, arch, oct, cube, stone, leaf, cyl, span, rubble, torch, bush, tree, finish };
}
