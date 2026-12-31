// Rainhold 3D (dev only): kastil, desa, dan tanah terbuka, utuh dari semua sisi. Medan dan data: rainhold.map.mjs.
import * as THREE from 'three';
import { kit } from '../../gate/scene.mjs';
import { M as SHARED } from '../materials.mjs';
import { EDGE, LAKE, OZ, RING, WATER, height, lake, pathMask } from './rainhold.map.mjs';

const M = { ...SHARED, void: SHARED.own0, glow: SHARED.own1, blade: SHARED.iron, bark: SHARED.wood };
const PI = Math.PI;

export function build() {
  const { scene, rnd, range, add: put, flat, arch, oct } = kit();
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
      round: (x, z, r, y1 = 20, y0 = -12) => { const [wx, wz] = world(x, z); solids.push({ x: wx, z: wz, r, y0: Y + y0, y1: Y + y1 }); },
      light: (x, y, z, kind) => { const [wx, wz] = world(x, z); lights.push({ at: [wx, Y + y, wz], kind }); },
    };
  }
  const W = at(0, 0);
  /** Panggil fn di keempat muka kotak w × d; tiap muka punya kerangka sendiri dengan z = 0 di permukaannya. */
  const faces = (L, w, d, fn) => [[0, d / 2, w], [PI / 2, w / 2, d], [PI, d / 2, w], [-PI / 2, w / 2, d]].forEach(([a, off, len], i) => {
    const [x, z] = L.world(Math.sin(a) * off, Math.cos(a) * off); fn(at(x, z, L.yaw + a), len, i);
  });

  // --- bagian bangunan ---
  const win = (F, x, y, w = 0.8, h = 0.9) => { F.box(M.wood, x, y, 0, w + 0.24, h + 0.24, 0.14); F.box(M.glow, x, y, 0.07, w, h, 0.06, { shadow: false }); F.box(M.wood, x, y, 0.11, 0.08, h, 0.05); F.box(M.wood, x, y, 0.11, w, 0.08, 0.05); };
  const slit = (F, x, y, lit, h = 1.15) => { F.box(M.trim, x, y, 0, 0.6, h + 0.35, 0.22); F.box(lit ? M.glow : M.void, x, y, 0.1, 0.24, h, 0.12, { shadow: false }); };
  const door = (F, x, w = 1.1, h = 2.6) => { F.box(M.trim, x, h / 2, 0, w + 0.5, h + 0.3, 0.24); F.box(M.wood, x, h / 2 - 0.05, 0.1, w, h, 0.12, { tone: 0.8 }); F.box(M.gold, x + w * 0.3, h * 0.42, 0.18, 0.12, 0.12, 0.08); F.box(M.trim, x, 0.08, 0.5, w + 0.9, 0.16, 0.9); };
  /** Atap pelana: bubungan sejajar x, dua lereng dan dua dinding segitiga. */
  const roof = (L, y, w, d, rise, gable = M.wood, tone = 1) => {
    const a = Math.atan2(rise, d / 2), l = Math.hypot(rise, d / 2) + 0.55, t = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
    for (const s of [-1, 1]) L.box(M.roof, 0, y + rise / 2 - 0.02, s * (d / 4 + 0.12), w + 0.9, 0.18, l, { rot: [s * a, 0, 0], tone });
    L.box(M.trim, 0, y + rise + 0.1, 0, w + 1, 0.18, 0.3);
    L.add(new THREE.ExtrudeGeometry(t, { depth: w - 0.06, bevelEnabled: false }).rotateY(PI / 2).translate(-(w - 0.06) / 2, 0, 0), gable, 0, y - 0.02, 0);
  };
  const barrel = (L, x, z, h = 0.95) => { L.add(cyl(0.36, 0.34, h, 9), M.wood, x, h / 2, z); for (const k of [0.25, 0.75]) L.add(cyl(0.39, 0.39, 0.07, 9), M.iron, x, h * k, z); L.round(x, z, 0.4, h); };
  const crate = (L, x, z, s = 0.8, y = 0) => { L.box(M.wood, x, y + s / 2, z, s, s, s, { rot: [0, rnd(), 0], tone: 0.9 }); if (!y) L.round(x, z, s * 0.6, s); };
  const rubble = (L, x, z, n, r, size = 0.4) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, q = r * Math.sqrt(rnd()), k = size * range(0.5, 1.2), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, [wx, wz] = L.world(px, pz); W.add(stone, M.rock, wx, height(wx, wz) + k * 0.3, wz, { scale: [k, k * 0.75, k * 0.9], rot: [rnd() * 3, rnd() * 3, 0] }); } };
  const torch = (F, x, y) => { F.box(M.iron, x, y - 0.45, 0.3, 0.1, 0.7, 0.1, { shadow: false }); F.box(M.iron, x, y - 0.7, 0.15, 0.08, 0.08, 0.35, { shadow: false }); F.box(M.iron, x, y - 0.12, 0.3, 0.3, 0.12, 0.3, { shadow: false }); F.light(x, y + 0.1, 0.3, 'torch'); };
  const merlons = (L, x0, x1, y, z) => { const n = Math.max(1, Math.round((x1 - x0) / 1.15)), s = (x1 - x0) / n; for (let i = 0; i < n; i++) if (rnd() > 0.08) L.box(M.wall, x0 + (i + 0.5) * s, y + 0.35, z, s * 0.56, 0.7 * range(0.8, 1.05), 0.5); };

  // --- tembok ---
  const H = 5.2, T = 2.6;
  /** Tembok lurus dari lx0 ke lx1 di kerangka L (+z = luar). Puncaknya bisa dilalui; pagar batu hanya di sisi luar. */
  const wall = (L, x0, x1, buttress = true) => {
    const [x, w] = span(x0, x1);
    L.box(M.wall, x, H / 2 - 1, 0, w, H + 2, T); L.solid(x0, -T / 2, x1, T / 2, H);
    L.box(M.trim, x, 0.3, 0, w, 0.6, T + 0.36); L.box(M.trim, x, H - 0.12, 0, w, 0.24, T + 0.3);
    L.box(M.wall, x, H + 0.3, T / 2 - 0.2, w, 0.6, 0.5); merlons(L, x0, x1, H + 0.55, T / 2 - 0.2); L.solid(x0, T / 2 - 0.45, x1, T / 2 + 0.05, H + 1.3, H - 0.5);
    if (buttress) for (let i = Math.floor(w / 5), k = 0; k < i; k++) { const bx = x0 + ((k + 0.5) * w) / i; L.box(M.wall, bx, 1.4, T / 2 + 0.4, 1, 4.8, 0.9); L.box(M.trim, bx, 3.85, T / 2 + 0.4, 1.15, 0.22, 1.05); L.solid(bx - 0.5, T / 2, bx + 0.5, T / 2 + 0.85, 4); }
  };
  /** Ujung runtuh: deret kolom yang makin rendah menjauhi `x`. */
  const broken = (L, x, dir, tops) => tops.forEach((h, i) => { const a = x + dir * i * 1.3, b = a + dir * 1.3, x0 = Math.min(a, b), x1 = Math.max(a, b); L.box(M.wall, (x0 + x1) / 2, h / 2 - 1, 0, 1.32, h + 2, T * range(0.86, 1)); L.box(M.wall, (x0 + x1) / 2 + 0.2, h + 0.15, range(-0.6, 0.6), 0.7, 0.5, 0.9, { rot: [0, rnd(), 0.1] }); L.solid(x0, -T / 2, x1, T / 2, h); });
  /** Rumah gerbang dengan lorong lengkung tembus; bingkai di kedua muka. Lorong selebar w*2, dalam `deep`, tinggi `top`. */
  const gatehouse = (L, half, w, spring, top, tall, deep) => {
    const f = new THREE.Shape(); f.moveTo(-half, -1); f.lineTo(-half, tall); f.lineTo(half, tall); f.lineTo(half, -1); f.closePath(); f.holes.push(arch(w, spring, top));
    L.add(new THREE.ExtrudeGeometry(f, { depth: deep, bevelEnabled: false, curveSegments: 8 }), M.wall, 0, 0, -deep / 2);
    L.box(M.path, 0, -0.02, 0, w * 2, 0.1, deep); // lantai lorong; lubang lengkung mulai dari y = 0
    for (const s of [1, -1]) {
      const F = at(...L.world(0, (s * deep) / 2), L.yaw + (s < 0 ? PI : 0));
      for (const [i, o, d, tone] of [[w, w + 0.4, 0.32, 1.15], [w + 0.4, w + 0.7, 0.16, 0.9]]) { const ring = new THREE.Shape(arch(o, spring, top + (o - w) * 1.35).getPoints(8)); ring.holes.push(arch(i, spring, top + (i - w) * 1.35)); F.add(new THREE.ExtrudeGeometry(ring, { depth: d, bevelEnabled: false, curveSegments: 8 }), M.trim, 0, 0, 0, { tone }); }
      F.box(M.trim, 0, tall - 0.1, 0.05, half * 2 + 0.1, 0.28, 0.5); F.box(M.wall, 0, tall + 0.3, -0.2, half * 2, 0.6, 0.5); merlons(F, -half, half, tall + 0.55, -0.2);
      L.solid(s < 0 ? -half : w, -deep / 2, s < 0 ? -w : half, deep / 2, tall); // dua sisi lorong
    }
    L.solid(-w, -deep / 2, w, deep / 2, tall, top - 0.6); // di atas lorong
    return (s) => at(...L.world(0, (s * deep) / 2), L.yaw + (s < 0 ? PI : 0));
  };
  const tower = (x, z, r, tall, lit = [], deep = 1) => { // menara segi delapan utuh, jendela di empat arah
    const L = at(x, z);
    L.add(oct(r * 0.88, r, tall + deep), M.wall, 0, (tall - deep) / 2, 0); L.add(oct(r * 1.09, r * 1.13, 0.9 + deep), M.trim, 0, 0.45 - deep / 2, 0); L.add(oct(r * 0.96, r * 0.96, 0.24), M.trim, 0, tall * 0.54, 0); L.add(oct(r * 1.07, r * 0.9, 0.8), M.trim, 0, tall, 0);
    for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; L.box(M.wall, Math.sin(a) * r * 0.93, tall + 0.8, Math.cos(a) * r * 0.93, r * 0.4, 0.95, 0.45, { rot: [0, a, 0] }); }
    for (let i = 0; i < 4; i++) for (const y of [tall * 0.36, tall * 0.74]) { const a = (i * PI) / 2, q = (r - (r * 0.12 * (y + deep)) / (tall + deep)) * Math.cos(PI / 8); slit(at(x + Math.sin(a) * q, z + Math.cos(a) * q, a), 0, y, lit.includes(i) && y > tall / 2); }
    L.round(0, 0, r * 1.05, tall + 1.4);
    return L;
  };
  const stairs = (L, x, z, w, rise, run, n) => { for (let i = 0; i < n; i++) { const h = ((i + 1) * rise) / n, a = x + (i * run) / n, b = x + run; if (Math.abs(run) < 0.1) continue; const x0 = Math.min(a, b), x1 = Math.max(a, b); L.box(M.trim, (x0 + x1) / 2, h / 2 - 0.5, z, x1 - x0, h + 1, w, { tone: 0.85 + (i % 2) * 0.15 }); L.solid(x0, z - w / 2, x1, z + w / 2, h); } };

  const { x: RX, z0: Z0, z1: Z1 } = RING, S = at(0, Z1), E = at(RX, (Z0 + Z1) / 2, PI / 2), N = at(0, Z0, PI), Wt = at(-RX, (Z0 + Z1) / 2, -PI / 2), half = (Z1 - Z0) / 2;
  // Selatan: gerbang utama, dua menara, tembok kiri utuh (tangga ke atas tembok), tembok kanan jebol di x 12..18.
  {
    const G = at(0, -8.5), face = gatehouse(G, 3.4, 1.55, 2.5, 4.5, 8.4, 3);
    for (const s of [1, -1]) {
      const F = face(s);
      F.box(M.trim, 0, 5.55, 0.1, 6.8, 0.22, 0.35);
      for (const x of [-1.9, 1.9]) slit(F, x, 6.85, true);
      F.add(flat(cyl(0.62, 0.62, 0.2, 6)).rotateX(PI / 2), M.trim, 0, 6.95, 0.08, { scale: [1, 1.25, 1], tone: 1.2 }); F.box(M.trim, 0, 6.95, 0.22, 0.14, 1.1, 0.1, { tone: 1.4 }); F.box(M.trim, 0, 7.1, 0.22, 0.75, 0.14, 0.1, { tone: 1.4 });
      for (const q of [-1, 1]) {
        F.box(M.wall, q * 3.05, 2.6, 0.35, 0.72, 5.2, 0.8); F.box(M.trim, q * 3.05, 5.25, 0.4, 0.85, 0.25, 0.95); F.solid(q * 3.05 - 0.4, 0, q * 3.05 + 0.4, 0.8, 5.4);
        const flag = new THREE.PlaneGeometry(1, 2.9, 4, 6), p = flag.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 5 + y) * 0.07 + 0.06); if (y < -1.4) p.setY(i, y + Math.abs(x) * 0.9); }
        flag.computeVertexNormals(); F.add(flag, M.cloth, q * 3.05, 4.05, 0.85);
        torch(F, q * 2.45, 2.75);
      }
    }
    // Jeruji terangkat: gerbang terbuka. Ujung bawahnya masih terlihat di puncak lengkungan.
    for (let i = -3; i <= 3; i++) W.box(M.iron, i * 0.44, 5.2, -8.5, 0.11, 3.6, 0.11);
    for (const y of [3.75, 4.35]) W.box(M.iron, 0, y, -8.5, 3.05, 0.1, 0.1);
    for (const s of [-1, 1]) tower(s * 5.35, -8.5, 2.45, 10.4, [0, 2]);
    wall(S, -RX, -7.6); wall(S, 7.6, 10.4, false); broken(S, 10.4, 1, [3.6, 2.1]); broken(S, 19.6, -1, [4.1, 2.4, 1.2]); wall(S, 19.6, RX, false); rubble(S, 14.4, 0.2, 34, 3.6, 0.42);
    stairs(at(0, 0), -10.2, -10.75, 1.7, H, -7.2, 12);
  }
  // Timur: gerbang kecil tanpa pintu, jalan dari The Glass Nave lewat sini.
  { const G = at(RX, -26, PI / 2), face = gatehouse(G, 2.6, 1.4, 2.3, 4.1, 7, 3), c = (Z0 + Z1) / 2 + 26; // lx timur = -z
    for (const s of [1, -1]) { const F = face(s); torch(F, 1.95, 2.7); F.box(M.trim, 0, 5.3, 0.1, 5.2, 0.2, 0.3); slit(F, 0, 6, true, 0.8); }
    wall(E, -half, -c * -1 - 2.6 - 0); wall(E, c + 2.6, half); }
  // Utara: gerbang kecil ke arah waduk dan saluran air.
  { const G = at(-15, Z0, PI), face = gatehouse(G, 2.3, 1.15, 2.2, 3.8, 6.4, 3); for (const s of [1, -1]) torch(face(s), 1.7, 2.6); wall(N, -RX, 15 - 2.3); wall(N, 15 + 2.3, RX); }
  // Barat: tembok amblas ke arah waduk, bisa dilewati lewat air dangkal.
  { wall(Wt, -half, 6.5); }
  scene.updateMatrixWorld(true);
  { const l = (z) => z - (Z0 + Z1) / 2; broken(Wt, l(-23), 1, [4.2, 2.8, 1.5]); broken(Wt, l(-10.2) - 5, -1, [3.9, 2.0]); wall(Wt, l(-10.2) - 5, half, false); rubble(Wt, l(-17), 0, 26, 3, 0.45); }
  // Empat menara sudut: dua bastion setinggi jalan tembok, dua menara tinggi.
  for (const [x, z] of [[-RX, Z1], [RX, Z1]]) { const L = at(x, z); L.add(oct(3.2, 3.5, H + 2), M.wall, 0, H / 2 - 1, 0); L.add(oct(3.4, 3.3, 0.3), M.trim, 0, H - 0.12, 0); L.round(0, 0, 3.2, H); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, wx = Math.sin(a), wz = Math.cos(a); if (wx * Math.sign(x) > 0.5 || wz > 0.5) { L.box(M.wall, wx * 2.9, H + 0.5, wz * 2.9, 1.7, 1, 0.5, { rot: [0, a, 0] }); solids.push({ x: x + wx * 2.9, z: z + wz * 2.9, hx: 1.15, hz: 0.25, yaw: a, y0: H - 0.5, y1: H + 1.3 }); } } }
  tower(-RX, Z0, 3.2, 12.5, [0]); tower(RX, Z0, 2.9, 9.4, [3]);

  // --- desa ---
  const face2 = (x, z) => Math.atan2(-x, -26 - z); // menghadap alun-alun
  { // Tavern
    const w = 8, d = 5.4, L = at(-14, -27, PI / 2);
    L.box(M.trim, 0, 0.35, 0, w + 0.2, 1.1, d + 0.2); L.box(M.wall, 0, 2.4, 0, w, 4.8, d); L.solid(-w / 2, -d / 2, w / 2, d / 2);
    faces(L, w, d, (F, len, i) => {
      const n = Math.round(len / 1.45); for (let k = 0; k <= n; k++) F.box(M.wood, -len / 2 + (k * len) / n, 2.9, 0.02, 0.22, 3.8, 0.16);
      for (const y of [2.95, 4.7]) F.box(M.wood, 0, y, 0.05, len + 0.2, 0.22, 0.18);
      const s = len / n; for (let k = 0; k < n; k++) { const x = -len / 2 + (k + 0.5) * s, isDoor = (i === 0 && k === 3) || (i === 2 && k === 1); if (!isDoor) win(F, x, 1.8, 0.75, 0.85); if (k % 2 === 0) win(F, x, 3.85, 0.6, 0.7); }
      if (i === 0) door(F, -len / 2 + 3.5 * s, 1.0, 2.5); if (i === 2) door(F, -len / 2 + 1.5 * s, 0.9, 2.4);
    });
    roof(L, 4.75, w, d + 0.5, 2.9);
    L.box(M.wall, -2.4, 6.4, -1.3, 0.95, 3.8, 0.95); L.box(M.trim, -2.4, 8.35, -1.3, 1.2, 0.2, 1.2);
    const f = d / 2; L.box(M.wood, w / 2 + 0.4, 3.9, f + 0.3, 1.4, 0.14, 0.14); L.box(M.wood, w / 2 + 0.55, 3.2, f + 0.3, 0.95, 0.85, 0.12); for (const s of [0.09, -0.09]) { L.box(M.gold, w / 2 + 0.5, 3.17, f + 0.3 + s, 0.38, 0.5, 0.05); L.box(M.gold, w / 2 + 0.8, 3.2, f + 0.3 + s, 0.12, 0.28, 0.05); }
    for (const x of [-3.2, -2.35]) barrel(L, x, f + 0.6); barrel(L, 3.1, f + 0.6, 0.8); crate(L, 1.6, -f - 0.7); crate(L, 2.5, -f - 0.7, 0.65);
    torch(at(...L.world(1.65, f), L.yaw), 0, 2.4);
  }
  { // Perpustakaan: bubungan memanjang utara-selatan, rusuk penopang di kedua sisi
    const w = 6.4, d = 8.6, L = at(0, -41.5); // muka depan z = -37.2
    L.box(M.wall, 0, 2.7, 0, w, 5.8, d); L.box(M.trim, 0, 0.4, 0, w + 0.3, 0.8, d + 0.3); L.solid(-w / 2, -d / 2, w / 2, d / 2);
    roof(at(0, -41.5, PI / 2), 5.55, d, w + 0.4, 4.1, M.wall);
    faces(L, w, d, (F, len, i) => {
      if (i % 2) { for (const x of [-3, -1, 1, 3]) { F.box(M.trim, x, 2.9, 0, 0.9, 2.8, 0.16); F.box(M.glow, x, 2.9, 0.07, 0.52, 2.3, 0.08, { shadow: false }); for (const y of [2.3, 3, 3.6]) F.box(M.iron, x, y, 0.12, 0.52, 0.05, 0.05); } for (const x of [-4, -2, 0, 2, 4]) { F.box(M.wall, x, 2.1, 0.35, 0.5, 4.2, 0.9); F.box(M.trim, x, 4.25, 0.35, 0.65, 0.2, 1.05); F.solid(x - 0.3, 0, x + 0.3, 0.85); } return; }
      F.add(cyl(1.05, 1.05, 0.2, 16).rotateX(PI / 2), M.trim, 0, 6.1, 0.02); F.add(cyl(0.76, 0.76, 0.14, 16).rotateX(PI / 2), M.glow, 0, 6.1, 0.09, { shadow: false }); for (const a of [0, PI / 3, -PI / 3]) F.box(M.iron, 0, 6.1, 0.18, 0.07, 1.5, 0.05, { rot: [0, 0, a] });
      for (const s of [-1, 1]) { F.box(M.trim, s * 2.25, 2.7, 0, 0.85, 2.5, 0.16); F.box(M.glow, s * 2.25, 2.7, 0.07, 0.5, 2.1, 0.08, { shadow: false }); for (const y of [2.2, 2.8, 3.3]) F.box(M.iron, s * 2.25, y, 0.12, 0.5, 0.05, 0.05); }
      if (i) return;
      const g = arch(1, 1.9, 3.3), ring = new THREE.Shape(arch(1.35, 1.9, 3.75).getPoints(8)); ring.holes.push(g);
      F.add(new THREE.ExtrudeGeometry(ring, { depth: 0.35, bevelEnabled: false }), M.trim, 0, 0, 0, { tone: 1.2 }); F.add(new THREE.ExtrudeGeometry(new THREE.Shape(g.getPoints(8)), { depth: 0.08, bevelEnabled: false }), M.wood, 0, 0, 0.03, { tone: 0.8 }); F.box(M.iron, 0, 1.5, 0.14, 0.06, 2.9, 0.06);
      F.box(M.trim, 0, 0.1, 0.7, 3.2, 0.2, 1.2); F.box(M.trim, 0, 0.05, 1.5, 3.8, 0.1, 0.8);
      for (const s of [-1, 1]) F.box(M.gold, s * 0.27, 4.4, 0.12, 0.5, 0.42, 0.08, { rot: [0, 0, s * 0.18] });
      torch(F, 1.65, 2.6);
    });
  }
  const raven = (L, x, y, z, a, k) => { // tubuh memanjang ke +x setempat
    const g = new THREE.Group(), [wx, wz] = L.world(x, z); g.position.set(wx, y, wz); g.rotation.y = L.yaw + a; g.scale.setScalar(k); scene.add(g); const o = { parent: g, tone: 0.62 };
    put(leaf, M.iron, 0, 0, 0, { ...o, scale: [0.34, 0.17, 0.17], rot: [0, 0, 0.5] }); put(leaf, M.iron, 0.29, 0.29, 0, { ...o, scale: [0.14, 0.13, 0.12] }); put(new THREE.ConeGeometry(0.055, 0.26, 5).rotateZ(-PI / 2), M.gold, 0.5, 0.27, 0, { parent: g });
    put(cube, M.iron, -0.42, -0.27, 0, { ...o, scale: [0.46, 0.08, 0.16], rot: [0, 0, 0.62] }); for (const q of [-0.05, 0.06]) put(cube, M.iron, 0.04 + q, -0.27, q, { ...o, scale: [0.035, 0.26, 0.035] });
  };
  { // Menara raven
    const L = at(13, -38, face2(13, -38)), r = 2, t = 8.4;
    L.add(oct(1.7, r, t + 1), M.wall, 0, t / 2 - 0.5, 0); L.add(oct(2.2, 2.3, 1.4), M.trim, 0, 0.1, 0); L.add(oct(2.35, 1.75, 0.6), M.trim, 0, t, 0); L.round(0, 0, 2.25);
    for (let i = 0; i < 8; i++) { const a = (i * PI) / 4 + PI / 8; L.box(M.wood, Math.sin(a) * 1.95, t + 1.1, Math.cos(a) * 1.95, 0.2, 1.7, 0.2); }
    L.add(oct(1.15, 1.15, 1.6), M.glow, 0, t + 1.1, 0, { shadow: false }); L.add(oct(0.05, 2.75, 3.1), M.roof, 0, t + 3.4, 0); L.box(M.gold, 0, t + 5.2, 0, 0.1, 0.8, 0.1);
    for (let i = 0; i < 4; i++) { const a = L.yaw + (i * PI) / 2, F = (y) => { const q = (r - (0.3 * (y + 1)) / (t + 1)) * Math.cos(PI / 8), [x, z] = [13 + Math.sin(a) * q, -38 + Math.cos(a) * q]; return at(x, z, a); }; if (i === 0) door(at(13 + Math.sin(a) * 2.14, -38 + Math.cos(a) * 2.14, a), 0, 0.95, 2.4); for (const y of i ? [2.6, 4.4, 6.2] : [4.4, 6.2]) { const f = F(y); f.box(M.trim, 0, y, 0, 0.6, 1, 0.2); f.box(M.glow, 0, y, 0.09, 0.28, 0.7, 0.08, { shadow: false }); } }
    L.box(M.wood, -2.6, 7, 0.4, 2.1, 0.14, 0.14); raven(L, -3.1, 7.6, 0.4, PI, 1.35); raven(L, 1.5, t + 0.75, 1.7, -0.6, 1.2); raven(L, -0.8, t + 0.75, -2.1, 1.9, 1.1);
  }
  { // Papan quest, kertas di kedua sisi
    const L = at(7, -21, face2(7, -21)); for (const s of [-1, 1]) L.box(M.wood, s * 1.45, 1.35, 0, 0.2, 2.8, 0.2); L.box(M.wood, 0, 1.55, 0, 2.8, 1.6, 0.12, { tone: 0.7 }); for (const s of [-1, 1]) L.box(M.roof, 0, 2.85, s * 0.28, 3.5, 0.1, 0.75, { rot: [s * 0.55, 0, 0] }); L.solid(-1.6, -0.2, 1.6, 0.2, 3);
    for (const [q, y, w, h, r] of [[-0.85, 1.75, 0.6, 0.8, 0.05], [0, 1.6, 0.7, 0.95, -0.04], [0.85, 1.8, 0.55, 0.65, 0.08], [0.85, 1.1, 0.5, 0.4, -0.06], [-0.85, 1.08, 0.5, 0.34, -0.03]]) L.box(M.trim, q, y, 0.08, w, h, 0.05, { rot: [0, 0, r], tone: 1.5 }); L.box(M.trim, 0.4, 1.7, -0.08, 0.6, 0.7, 0.05, { tone: 1.4 }); L.box(M.cloth, 0, 1.98, 0.13, 0.16, 0.16, 0.05);
    torch(at(...L.world(1.75, -0.1), L.yaw), 0, 2.2);
  }
  const firepit = (x, z, r, kind) => { const L = at(x, z, 0, height(x, z)); L.add(cyl(r * 0.92, r * 0.97, 0.08, 14), M.ash, 0, 0.04, 0, { shadow: false }); const n = Math.round(r * 12); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; L.add(stone, M.rock, Math.cos(a) * r, 0.14, Math.sin(a) * r, { scale: [0.28, range(0.18, 0.28), 0.24], rot: [i, i * 2, 0], tone: 1.1 }); } for (let i = 0; i < 6; i++) { const a = i * 1.047; L.add(cyl(0.08, 0.1, 1.1, 6), M.wood, Math.cos(a) * 0.25, 0.38, Math.sin(a) * 0.25, { rot: [Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75], shadow: false }); } L.round(0, 0, r + 0.15, 0.9, -1); L.light(0, 0.8, 0, kind); return L; };
  { const L = firepit(0, -26, 1.12, 'fire'); for (const a of [0.7, 2.4, 3.9, 5.5]) { const x = Math.cos(a) * 2.9, z = Math.sin(a) * 2.9; L.box(M.wood, x, 0.45, z, 1.7, 0.12, 0.42, { rot: [0, PI / 2 - a, 0] }); for (const s of [-0.6, 0.6]) L.box(M.wood, x - Math.sin(a) * s, 0.2, z + Math.cos(a) * s, 0.14, 0.44, 0.36, { rot: [0, PI / 2 - a, 0] }); solids.push({ x, z: z - 26, hx: 0.85, hz: 0.21, yaw: PI / 2 - a, y0: -1, y1: 0.7 }); } }
  { const L = at(-6.5, -19); L.add(oct(0.95, 1.0, 0.95), M.rock, 0, 0.42, 0); L.add(oct(0.7, 0.7, 0.05), M.void, 0, 0.9, 0); for (const s of [-1, 1]) { L.box(M.wood, s * 0.85, 1.3, 0, 0.14, 1.9, 0.14); L.box(M.roof, 0, 2.4, s * 0.35, 2.4, 0.1, 0.95, { rot: [s * 0.6, 0, 0] }); } L.box(M.wood, 0, 2, 0, 1.7, 0.12, 0.12); L.round(0, 0, 1.05, 2.6); } // sumur
  // Rumah warga: tiga ukuran, muka menghadap alun-alun, jendela di semua sisi.
  for (const [x, z, w, d, turn, chimney] of [[-19.5, -15.5, 5.6, 4.2, 0.15, 1], [-20.5, -37.5, 5.8, 4.4, -0.1, -1], [9.6, -14.6, 5, 4, 0.1, 1], [21, -16.5, 5.4, 4.2, -0.12, -1], [21.3, -33.6, 5.6, 4.2, 0.05, 1], [20.4, -44.6, 5, 3.8, -0.1, -1]]) {
    const L = at(x, z, face2(x, z) + turn); L.box(M.wall, 0, 1.6, 0, w, 3.6, d); L.box(M.trim, 0, 0.1, 0, w + 0.2, 0.9, d + 0.2); L.solid(-w / 2, -d / 2, w / 2, d / 2); roof(L, 3.38, w, d + 0.3, 2.4, M.wood, 0.9);
    faces(L, w, d, (F, len, i) => { for (const s of [-1, 1]) F.box(M.wood, s * (len / 2 - 0.05), 1.9, 0, 0.24, 3, 0.18); F.box(M.wood, 0, 3.3, 0.02, len, 0.2, 0.16); if (i === 0) { door(F, 0, 0.95, 2.35); win(F, -len * 0.33, 1.9, 0.7, 0.75); win(F, len * 0.33, 1.9, 0.7, 0.75); } else if (i === 2) win(F, 0.5, 1.9, 0.7, 0.75); else win(F, 0, 1.9, 0.6, 0.7); });
    L.box(M.wall, chimney * w * 0.28, 4.9, -0.7, 0.75, 2.8, 0.75); L.box(M.trim, chimney * w * 0.28, 6.35, -0.7, 0.95, 0.16, 0.95);
    if (rnd() > 0.4) barrel(L, w / 2 - 0.5, d / 2 + 0.55); else crate(L, -w / 2 + 0.5, d / 2 + 0.6);
    for (let i = 0; i < 9; i++) L.add(cyl(0.13, 0.13, 0.9, 6).rotateX(PI / 2), M.bark, -w / 2 + 0.5 + (i % 5) * 0.28 + (i > 4 ? 0.14 : 0), 0.14 + (i > 4 ? 0.24 : 0), -d / 2 - 0.6); L.solid(-w / 2 + 0.2, -d / 2 - 1.1, -w / 2 + 2, -d / 2, 0.5);
  }
  { // Kolam batu dan saluran dari tembok utara: air waduk masih mengalir ke desa.
    const L = at(-7.6, -39.5), rim = (x0, z0, x1, z1) => { const [x, w] = span(x0, x1), [z, d] = span(z0, z1); L.box(M.trim, x, 0.1, z, w, 0.6, d); L.solid(x0, z0, x1, z1, 0.4); };
    rim(-2, 2.6, 2, 3); rim(-2, -3, -1.6, 2.6); rim(1.6, -3, 2, 2.6); rim(-1.6, -3, -0.6, -2.6); rim(0.6, -3, 1.6, -2.6); rim(-0.9, -9.3, -0.6, -3); rim(0.6, -9.3, 0.9, -3);
    L.box(M.water, 0, 0.12, 0, 3.2, 0.1, 5.2, { shadow: false }); L.box(M.water, 0, 0.12, -6, 1.2, 0.1, 6.6, { shadow: false }); L.box(M.trim, 0, 1.2, -9.25, 1.8, 1.5, 0.3); L.box(M.void, 0, 0.9, -9.12, 1.1, 0.9, 0.1); for (const x of [-0.3, 0, 0.3]) L.box(M.iron, x, 0.9, -9.06, 0.07, 0.9, 0.07);
  }
  { const L = at(4.5, -31.5, 0.5); L.box(M.wood, 0, 0.85, 0, 2.4, 0.12, 1.3); for (const s of [-1, 1]) { L.box(M.wood, 0, 1.1, s * 0.62, 2.4, 0.4, 0.08); L.add(cyl(0.6, 0.6, 0.12, 12).rotateX(PI / 2), M.wood, -0.2, 0.6, s * 0.78); L.box(M.wood, 1.9, 0.6, s * 0.45, 1.6, 0.1, 0.1, { rot: [0, 0, -0.3] }); } L.solid(-1.3, -0.9, 1.3, 0.9, 1.5); crate(at(4.5, -31.5, 0.5, 0.9), -0.5, 0.1, 0.6); } // gerobak
  for (const [x, z, w, d] of [[-21, -28, 4, 3.4], [15.4, -19.5, 3.2, 3], [-21.5, -46, 4.4, 3]]) { const L = at(x, z); for (let k = 0; k < 4; k++) { const pz = -d / 2 + (k + 0.5) * (d / 4); L.box(M.ash, 0, 0.06, pz, w - 0.5, 0.18, 0.42); for (let i = 0; i < 6; i++) L.add(leaf, M.foliage, -w / 2 + 0.6 + (i * (w - 1.2)) / 5, 0.28, pz, { scale: [0.2, range(0.16, 0.3), 0.2] }); } for (const s of [-1, 1]) { L.box(M.wood, 0, 0.45, (s * d) / 2, w, 0.08, 0.08); L.box(M.wood, (s * w) / 2, 0.45, 0, 0.08, 0.08, d); for (const q of [-1, 1]) L.box(M.wood, (s * w) / 2, 0.35, (q * d) / 2, 0.13, 0.75, 0.13); } L.solid(-w / 2, -d / 2, w / 2, d / 2, 0.8); } // kebun
  solids.push({ x: -2.9, z: -13.4, r: 0.4, y0: -1, y1: 2.8 });

  // --- halaman depan dan tanah terbuka ---
  { const L = firepit(-5.2, 0.6, 0.92, 'fire'); for (const [x, z, l, a] of [[-1.6, -1.35, 2, 0.55], [-1.9, 1.2, 1.7, -0.7]]) { L.add(cyl(0.24, 0.26, l, 8).rotateZ(PI / 2), M.wood, x, 0.24, z, { rot: [0, a, 0] }); solids.push({ x: x - 5.2, z: z + 0.6, hx: l / 2, hz: 0.24, yaw: a, y0: -1, y1: 0.5 }); } }
  { const L = at(5.3, 0.6); for (const [x, y, z, s, r, t] of [[0, 0.3, 0, [1.15, 0.62, 0.9], [0.2, 0.6, 0.1], 1.15], [0.95, 0.14, 0.45, [0.5, 0.3, 0.42], [0.5, 0, 0.3], 1], [-0.9, 0.12, 0.5, [0.4, 0.26, 0.36], [0, 1, 0.3], 1]]) L.add(stone, M.rock, x, y, z, { scale: s, rot: r, tone: t });
    const B = at(5.3, 0.6, 0, 0.75, [0, -0.1]); B.box(M.blade, 0, 0.65, 0, 0.2, 1.5, 0.07); B.box(M.gold, 0, 1.42, 0, 0.82, 0.13, 0.15); B.box(M.wood, 0, 1.68, 0, 0.12, 0.42, 0.12); B.box(M.gold, 0, 1.95, 0, 0.2, 0.17, 0.17); L.round(0, 0, 1.1, 2.6); }
  for (const [x, z, r] of [[8.6, -1.9, 0.1], [9.9, -0.4, -0.15], [11.6, -1.6, 0.06], [12.6, 0.6, -0.1], [10.8, 7.2, 0.08], [12.4, 7.9, -0.06]]) { const L = at(x, z, r * 3, height(x, z), [-0.08, r]); L.box(M.trim, 0, 0.4, 0, 0.62, 1.2, 0.2); L.add(cyl(0.31, 0.31, 0.2, 12).rotateX(PI / 2), M.trim, 0, 1, 0); L.round(0, 0, 0.4, 1.4, -1); }
  const bush = (x, z, r) => { const y = height(x, z); for (let i = 0; i < 5; i++) { const a = rnd() * 6.28, b = rnd() * 0.8; W.add(leaf, M.foliage, x + Math.cos(a) * r * b, y + r * range(0.35, 0.75), z + Math.sin(a) * r * b, { scale: [r * range(0.55, 0.85), r * range(0.45, 0.7), r * range(0.55, 0.85)], tone: range(0.8, 1.15) }); } W.round(x, z, r * 0.7, y + r, y - 1); };
  const tree = (x, z, h, r) => { const y = height(x, z), L = at(x, z, 0, y); L.add(open(0.16, 0.36, h + 0.6, 6), M.bark, 0, h / 2 - 0.3, 0); for (let i = 0; i < 3; i++) L.add(open(0.05, 0.12, 1.8, 4), M.bark, Math.cos(i * 2.1) * 0.5, h * 0.8, Math.sin(i * 2.1) * 0.5, { rot: [Math.sin(i * 2.1) * 0.8, 0, -Math.cos(i * 2.1) * 0.8] });
    for (let i = 0; i < 13; i++) { const t = (i + rnd()) / 13, a = i * 2.4, q = r * Math.sin(PI * (0.18 + t * 0.78)) * Math.sqrt(0.3 + 0.7 * rnd()); L.add(leaf, M.foliage, Math.cos(a) * q, h * 0.72 + t * r * 1.9, Math.sin(a) * q, { scale: [r * range(0.42, 0.58), r * range(0.32, 0.45), r * range(0.42, 0.58)], tone: range(0.75, 1.2) }); } L.round(0, 0, 0.5, h); L.solid(-r * 0.72, -r * 0.72, r * 0.72, r * 0.72, h * 0.72 + r * 1.8, 2.7); }; // tajuk menahan kamera, tokoh lewat di bawahnya
  for (const [x, z] of [[-23.4, -22.5], [23.6, -23], [5.5, -45.5], [-12.5, -46.5]]) tree(x, z, 3.2, 1.8);
  for (const [x, z, r] of [[-9.6, -5.6, 0.8], [9.2, -5.6, 0.7], [-20, -5, 0.9], [3.8, -36, 0.55], [-3.9, -36, 0.55], [15.8, -30, 0.6], [24, -29.5, 0.6], [-24.5, -32, 0.7]]) bush(x, z, r);

  // Saluran air raksasa: 22 unit, melintas di utara kastil lalu putus di tengah.
  const AQ = { z: -78, step: 15, pier: 4.4, top: 19 };
  for (let i = 0; i < 9; i++) {
    const x = -28 + i * AQ.step, y = height(x, AQ.z), gone = i === 4, L = at(x, AQ.z), t = gone ? 7 : AQ.top;
    L.box(M.wall, 0, (t + y - 3) / 2, 0, AQ.pier, t - y + 3, 5.4); L.box(M.trim, 0, y + 0.4, 0, AQ.pier + 1.2, 2.4, 6.6); L.solid(-AQ.pier / 2 - 0.6, -3.3, AQ.pier / 2 + 0.6, 3.3, y + 1.6); L.solid(-AQ.pier / 2, -2.7, AQ.pier / 2, 2.7, t);
    if (gone) { L.box(M.wall, 0.6, 7.6, 0.4, 2.6, 2.4, 3.2, { rot: [0.1, 0.2, 0.12] }); rubble(L, 4, 1, 22, 9, 1.1); for (const [q, z, k, a] of [[7, 3.5, 2.2, 0.5], [-6, 6, 1.8, 1.2], [10, -5, 1.6, 0.2]]) { const wx = x + q, wz = AQ.z + z; at(wx, wz, a, height(wx, wz), [0.3, 0.2]).box(M.wall, 0, k * 0.5, 0, k * 1.6, k * 1.5, k * 1.3); W.round(wx, wz, k * 1.05, 6); } continue; }
    if (i === 8 || i === 3) { L.box(M.wall, 0, 20.6, 0, 5.4, 3.4, 5.4); continue; }
    const s = new THREE.Shape(), a = AQ.pier / 2, b = AQ.step - a, m = AQ.step / 2, R = b - m; s.moveTo(-a, 19); s.lineTo(-a, 22.4); s.lineTo(AQ.step - a, 22.4); s.lineTo(AQ.step - a, 19); s.lineTo(b, 13); s.absarc(m, 13, R, 0, PI, false); s.lineTo(a, 19); s.closePath();
    L.add(new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false, curveSegments: 9 }), M.wall, 0, 0, -2.5);
    for (const q of [-1, 1]) { L.box(M.trim, m - a, 22.5, q * 2.5, AQ.step, 0.5, 0.7); L.box(M.wall, m - a, 23.3, q * 2.3, AQ.step, 1.3, 0.6); }
  }
  // Bendungan waduk: balok raksasa di tepi barat, selatan, dan utara. Bagian selatan bisa dinaiki.
  for (let i = 0; i < 22; i++) {
    const a = 0.42 * PI + (i / 22) * 1.3 * PI, x = LAKE.x + Math.cos(a) * (LAKE.rx + 3), z = LAKE.z + Math.sin(a) * (LAKE.rz + 3), dam = i < 4, t = dam ? 5.4 : range(3, 8.5); if (!dam && rnd() < 0.18) { rubble(at(x, z), 0, 0, 10, 4, 1); continue; }
    const yaw = Math.atan2(Math.cos(a) / LAKE.rx, Math.sin(a) / LAKE.rz), L = at(x, z, yaw), w = 10.6; L.box(M.wall, 0, t / 2 - 4, 0, w, t + 8, 4.6); L.box(M.trim, 0, t - 0.15, 0, w + 0.1, 0.3, 5); L.solid(-w / 2, -2.5, w / 2, 2.5, t, -14);
    if (i) { L.box(M.wall, -w / 2, t / 2 - 4, 2.6, 1.6, t + 6, 1.4); L.solid(-w / 2 - 0.8, 2, -w / 2 + 0.8, 3.3, t - 1); } // sambungan pertama kosong untuk tangga
    if (dam) { L.box(M.trim, 0, t + 0.45, -2.2, w, 0.9, 0.4); L.solid(-w / 2, -2.4, w / 2, -2, t + 0.9, t - 1); }
    if (i === 1) { const y = height(...L.world(0, 5)); stairs(at(...L.world(0, 0), yaw, y), 4.4, 3.4, 1.9, t - y, -7.6, 14); }
  }
  // Menara pembuat yang tenggelam di waduk.
  for (const [x, z, r, t, a, b] of [[-62, -46, 4.6, 15, 0.1, 0.09], [-80, -70, 6, 24, -0.05, 0.08], [-54, -80, 3.8, 9, 0.16, -0.12], [-90, -44, 4, 12, 0.02, -0.14]]) {
    const L = at(x, z, rnd() * 3, 0, [a, b]); L.add(oct(r * 0.86, r, t + 9), M.wall, 0, t / 2 - 4.5, 0); L.add(oct(r * 1.02, r * 0.88, 0.9), M.trim, 0, t, 0); L.add(oct(r * 0.95, r * 0.95, 0.5), M.trim, 0, t * 0.5, 0);
    for (let i = 0; i < 8; i++) { const q = (i * PI) / 4; if (rnd() > 0.35) L.box(M.wall, Math.sin(q) * r * 0.86, t + range(0.6, 1.4), Math.cos(q) * r * 0.86, r * 0.42, 1.8, 0.8, { rot: [0, q, 0] }); if (i % 2 === 0) for (const y of [t * 0.3, t * 0.72]) { const e = (r - (r * 0.14 * (y + 9)) / (t + 9)) * Math.cos(PI / 8); L.box(M.trim, Math.sin(q) * e, y, Math.cos(q) * e, 1.3, 2.8, 0.3, { rot: [0, q, 0] }); L.box(M.void, Math.sin(q) * (e + 0.1), y, Math.cos(q) * (e + 0.1), 0.8, 2.3, 0.2, { rot: [0, q, 0] }); } }
  }
  // Tumbuhan dan batu tersebar di tanah terbuka, tidak di jalan, air, atau dekat bangunan.
  const free = (x, z, gap) => pathMask(x, z) > gap && lake(x, z) > 1.16 && !(Math.abs(x) < 33 && z > -56 && z < 11) && Math.abs(z + 78) > 6 && !(x < -44 && x > -92 && z > -18 && z < -2);
  const scatter = (n, gap, fn) => { for (let i = 0, k = 0; i < n && k < n * 20; k++) { const a = rnd() * 6.283, q = (EDGE + 18) * Math.sqrt(rnd()), x = Math.cos(a) * q, z = Math.sin(a) * q - OZ; if (free(x, z, gap)) { fn(x, z); i++; } } };
  scatter(95, 2.6, (x, z) => tree(x, z, range(2.9, 4.3), range(1.7, 2.6)));
  scatter(55, 1.6, (x, z) => bush(x, z, range(0.5, 1)));
  scatter(34, 2.2, (x, z) => { const k = range(0.7, 1.9), y = height(x, z); W.add(stone, M.rock, x, y + k * 0.25, z, { scale: [k, k * range(0.5, 0.9), k * 0.85], rot: [rnd(), rnd() * 3, rnd() * 0.4] }); W.round(x, z, k * 0.85, y + k * 0.8, y - 1); });
  scatter(70, 0.2, (x, z) => W.add(stone, M.rock, x, height(x, z) + 0.05, z, { scale: [range(0.1, 0.32), range(0.08, 0.2), range(0.1, 0.26)], rot: [rnd() * 3, rnd() * 3, 0] }));

  W.add(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), M.water, LAKE.x, WATER, LAKE.z, { scale: [LAKE.rx * 1.14, 1, LAKE.rz * 1.14] });

  // Ke format bersama: tabrakan hanya dari `solids`, lingkaran = satu kotak kecil atau dua kotak bersilang.
  scene.position.z = OZ;
  scene.traverse((o) => { if (o.isMesh) Object.assign(o.userData, { solid: false, double: o.userData.mat === M.cloth }); });
  const boxes = solids.flatMap(({ x, z, r, hx = r * 0.82, hz = r * 0.82, yaw = 0, y0, y1 }) => (r > 0.7 ? [0, PI / 4] : [yaw]).map((a) => ({ c: [x, (y0 + y1) / 2, z + OZ], h: [hx, (y1 - y0) / 2, hz], rot: [0, a, 0] })));
  return { scene, solids: boxes, fires: lights.map(({ at: [x, y, z], kind }) => [x, y, z + OZ, kind === 'fire' ? 1 : 0.45]) };
}
