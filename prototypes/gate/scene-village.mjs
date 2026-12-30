// Desa di balik gerbang (dev only, dipakai bake). Koordinat sendiri: z desa = z gerbang + 16 (lihat VILLAGE_Z di main.mjs).
import * as THREE from 'three';
import { kit, M } from './scene.mjs';

export const FIRE = [0, 0.85, 0.6];
export const TORCHES = [[-7.0, 2.35, -1.1], [6.95, 2.05, 2.85]];

export function buildScene() {
  const { scene, colliders, drips, rnd, range, add, box, blob, stoneGeo, oct, merlons, arch, leaves, tree } = kit();
  // Tanah berhenti di tembok kastil; sisanya kosong (gelap).
  add(new THREE.PlaneGeometry(60, 39).rotateX(-Math.PI / 2), M.grass, 0, 0, -10.4);

  const roofX = (x, y, z, w, d, rise, tone = 1) => { // bubungan sejajar x: lereng depan terlihat kamera
    const a = Math.atan2(rise, d / 2), l = Math.hypot(rise, d / 2) + 0.35;
    for (const s of [-1, 1]) box(M.roof, x, y + rise / 2 - 0.05, z + s * (d / 4 + 0.08), w, 0.16, l, { rot: [s * a, 0, 0], tone });
    box(M.trim, x, y + rise + 0.08, z, w + 0.1, 0.18, 0.3);
    for (const e of [-1, 1]) { const t = new THREE.Shape(); t.moveTo(-d / 2, 0); t.lineTo(d / 2, 0); t.lineTo(0, rise); t.closePath(); add(new THREE.ExtrudeGeometry(t, { depth: 0.15, bevelEnabled: false }).rotateY(Math.PI / 2), M.wood, x + e * (w / 2 - 0.4), y, z); }
  };
  const roofZ = (x, y, z, w, d, rise, tone = 1) => { // muka segitiga menghadap kamera
    const a = Math.atan2(rise, w / 2), l = Math.hypot(rise, w / 2) + 0.4;
    for (const s of [-1, 1]) box(M.roof, x + s * (w / 4 + 0.1), y + rise / 2 - 0.05, z, l, 0.18, d + 0.5, { rot: [0, 0, -s * a], tone });
    const t = new THREE.Shape(); t.moveTo(-w / 2, 0); t.lineTo(w / 2, 0); t.lineTo(0, rise); t.closePath();
    add(new THREE.ExtrudeGeometry(t, { depth: 0.2, bevelEnabled: false }), M.wall, x, y, z + d / 2 - 0.2);
  };
  const win = (x, y, z, w = 0.8, h = 0.9) => {
    box(M.wood, x, y, z, w + 0.24, h + 0.24, 0.12); box(M.glow, x, y, z + 0.06, w, h, 0.06, { shadow: false });
    box(M.wood, x, y, z + 0.1, 0.08, h, 0.05); box(M.wood, x, y, z + 0.1, w, 0.08, 0.05);
  };
  const door = (x, z, w = 1.1, h = 2.0) => { box(M.trim, x, h / 2, z, w + 0.5, h + 0.3, 0.2); box(M.wood, x, h / 2 - 0.05, z + 0.12, w, h, 0.1, { tone: 0.8 }); box(M.gold, x + w * 0.3, h * 0.45, z + 0.2, 0.12, 0.12, 0.08); box(M.trim, x, 0.08, z + 0.5, w + 0.9, 0.16, 0.8); };
  const barrel = (x, z, h = 0.9) => { add(new THREE.CylinderGeometry(0.36, 0.34, h, 10), M.wood, x, h / 2, z); for (const k of [0.25, 0.75]) add(new THREE.CylinderGeometry(0.39, 0.39, 0.07, 10), M.iron, x, h * k, z); };

  // Tavern
  { const x = -9.4, z = -4, w = 7.2, d = 4.2, f = z + d / 2;
    box(M.trim, x, 0.45, z, w + 0.2, 0.9, d + 0.2); box(M.wall, x, 2.1, z, w, 4.2, d);
    for (let i = 0; i <= 5; i++) box(M.wood, x - w / 2 + (i * w) / 5, 2.5, f + 0.05, 0.2, 3.3, 0.16);
    for (const y of [2.55, 4.1]) box(M.wood, x, y, f + 0.08, w + 0.1, 0.22, 0.18);
    roofX(x, 4.15, z, w + 1, d + 0.9, 2.5);
    door(x + 0.72, f, 1.0, 2.0); for (const q of [-2.88, -1.44, 2.16]) win(x + q, 1.65, f + 0.05, 0.8, 0.85);
    for (const q of [-2.16, 0, 2.16]) win(x + q, 3.35, f + 0.05, 0.6, 0.7);
    box(M.wall, x - 2.4, 6.6, z - 0.4, 0.9, 2.6, 0.9); box(M.trim, x - 2.4, 7.9, z - 0.4, 1.15, 0.2, 1.15);
    box(M.wood, x + 4.05, 3.6, f + 0.3, 1.3, 0.14, 0.14); box(M.wood, x + 4.15, 2.95, f + 0.3, 0.95, 0.85, 0.12);
    box(M.gold, x + 4.08, 2.92, f + 0.4, 0.38, 0.5, 0.08); box(M.gold, x + 4.38, 2.95, f + 0.4, 0.12, 0.28, 0.08); // cangkir
    barrel(x - 3.0, f + 0.75); barrel(x - 2.2, f + 0.95, 0.75); barrel(x + 2.75, f + 0.8);
    box(M.iron, TORCHES[0][0], TORCHES[0][1] - 0.35, TORCHES[0][2] - 0.1, 0.12, 0.5, 0.12, { shadow: false });
  }
  // Perpustakaan
  { const x = 0, z = -8, w = 5.6, d = 4.6, f = z + d / 2;
    box(M.wall, x, 2.6, z, w, 5.2, d); box(M.trim, x, 0.4, z, w + 0.3, 0.8, d + 0.3); roofZ(x, 5.15, z, w + 0.5, d, 3.4);
    const g = arch(1.0, 1.9, 3.3); const ring = new THREE.Shape(arch(1.35, 1.9, 3.75).getPoints(14)); ring.holes.push(g);
    add(new THREE.ExtrudeGeometry(ring, { depth: 0.35, bevelEnabled: false }), M.trim, x, 0, f, { tone: 1.2 });
    add(new THREE.ExtrudeGeometry(new THREE.Shape(g.getPoints(14)), { depth: 0.08, bevelEnabled: false }), M.wood, x, 0, f + 0.03, { tone: 0.8 });
    box(M.iron, x, 1.5, f + 0.14, 0.06, 2.9, 0.06);
    for (const s of [-1, 1]) { box(M.trim, x + s * 2.0, 2.6, f + 0.02, 0.85, 2.5, 0.14); box(M.glow, x + s * 2.0, 2.6, f + 0.1, 0.5, 2.1, 0.06, { shadow: false }); for (const y of [2.1, 2.7, 3.2]) box(M.iron, x + s * 2.0, y, f + 0.15, 0.5, 0.05, 0.04);
      box(M.wall, x + s * 2.95, 2.1, f + 0.1, 0.5, 4.2, 0.9); box(M.trim, x + s * 2.95, 4.25, f + 0.1, 0.65, 0.2, 1.05); }
    add(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 16).rotateX(Math.PI / 2), M.trim, x, 5.55, f + 0.05); add(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 16).rotateX(Math.PI / 2), M.glow, x, 5.55, f + 0.12, { shadow: false });
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) box(M.iron, x, 5.55, f + 0.2, 0.07, 1.36, 0.05, { rot: [0, 0, a] });
    box(M.trim, x, 0.1, f + 0.6, 3.2, 0.2, 1.0);
    // buku terbuka di atas pintu
    for (const s of [-1, 1]) box(M.gold, x + s * 0.27, 4.15, f + 0.2, 0.5, 0.42, 0.08, { rot: [0, 0, s * 0.18] });
  }
  // Menara raven
  const raven = (x, y, z, s, k) => { // s = arah hadap
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.set(s * k, k, k); scene.add(g); const o = { parent: g, tone: 0.62 };
    add(blob, M.iron, 0, 0, 0, { ...o, scale: [0.34, 0.17, 0.17], rot: [0, 0, 0.5] }); add(blob, M.iron, 0.29, 0.29, 0, { ...o, scale: [0.14, 0.13, 0.12] });
    add(new THREE.ConeGeometry(0.055, 0.26, 5).rotateZ(-Math.PI / 2), M.gold, 0.5, 0.27, 0, { parent: g });
    box(M.iron, -0.42, -0.27, 0, 0.46, 0.08, 0.16, { ...o, rot: [0, 0, 0.62] }); for (const q of [-0.05, 0.06]) box(M.iron, 0.04 + q, -0.27, q, 0.035, 0.26, 0.035, o);
  };
  { const x = 9.6, z = -4.2;
    add(oct(1.55, 1.85, 7.2), M.wall, x, 3.6, z); add(oct(2.0, 2.1, 0.8), M.trim, x, 0.4, z); add(oct(2.1, 1.6, 0.6), M.trim, x, 7.1, z);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 8; box(M.wood, x + Math.sin(a) * 1.75, 8.1, z + Math.cos(a) * 1.75, 0.2, 1.6, 0.2); }
    add(oct(1.1, 1.1, 1.5), M.glow, x, 8.1, z, { shadow: false });
    add(oct(0.05, 2.5, 2.8), M.roof, x, 10.2, z); box(M.gold, x, 11.8, z, 0.1, 0.7, 0.1);
    door(x, z + 1.72, 0.95, 1.9); for (const y of [3.7, 5.4]) { box(M.trim, x, y, z + 1.68 - y * 0.035, 0.6, 1.0, 0.2); box(M.glow, x, y, z + 1.79 - y * 0.035, 0.28, 0.7, 0.06, { shadow: false }); }
    box(M.wood, x - 2.4, 5.9, z + 0.8, 1.9, 0.14, 0.14); raven(x - 2.75, 6.5, z + 0.8, -1, 1.35); raven(x + 1.7, 7.85, z + 1.7, 1, 1.25);
  }
  // Papan quest
  { const x = 5.2, z = 2.4; for (const s of [-1, 1]) box(M.wood, x + s * 1.45, 1.35, z, 0.2, 2.7, 0.2);
    box(M.wood, x, 1.55, z, 2.8, 1.6, 0.12, { tone: 0.7 }); for (const s of [-1, 1]) box(M.roof, x, 2.85, z + s * 0.28, 3.5, 0.1, 0.75, { rot: [s * 0.55, 0, 0] });
    for (const [q, y, w, h, r] of [[-0.85, 1.75, 0.6, 0.8, 0.05], [0, 1.6, 0.7, 0.95, -0.04], [0.85, 1.8, 0.55, 0.65, 0.08], [0.85, 1.1, 0.5, 0.4, -0.06], [-0.85, 1.08, 0.5, 0.34, -0.03]]) box(M.trim, x + q, y, z + 0.1, w, h, 0.05, { rot: [0, 0, r], tone: 1.5 });
    box(M.cloth, x, 1.98, z + 0.15, 0.16, 0.16, 0.05);
    box(M.iron, TORCHES[1][0], TORCHES[1][1] - 0.35, TORCHES[1][2] - 0.1, 0.1, 0.5, 0.1, { shadow: false });
  }
  // Tungku alun-alun
  add(new THREE.CylinderGeometry(1.0, 1.05, 0.08, 16), M.ash, 0, 0.04, 0.6, { shadow: false });
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.283; add(stoneGeo, M.rock, Math.cos(a) * 1.12, 0.16, 0.6 + Math.sin(a) * 1.12, { scale: [0.3, range(0.2, 0.3), 0.26], rot: [i, i * 2, 0], tone: 1.1 }); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047; add(new THREE.CylinderGeometry(0.09, 0.11, 1.2, 6), M.wood, Math.cos(a) * 0.27, 0.42, 0.6 + Math.sin(a) * 0.27, { rot: [Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75], shadow: false }); }
  // Sumur, gerobak, rumah latar, tembok
  { const x = -6.6, z = 4.4; add(oct(0.95, 1.0, 0.8), M.rock, x, 0.4, z); add(oct(0.7, 0.7, 0.05), M.void, x, 0.81, z); for (const s of [-1, 1]) box(M.wood, x + s * 0.85, 1.3, z, 0.14, 1.9, 0.14); for (const s of [-1, 1]) box(M.roof, x, 2.4, z + s * 0.35, 2.4, 0.1, 0.95, { rot: [s * 0.6, 0, 0] }); }
  for (const [x, z, w] of [[-16.4, -7.5, 5.5], [16.6, -8, 5.5]]) { box(M.wall, x, 1.7, z, w, 3.4, 3.6); roofX(x, 3.35, z, w + 0.8, 4.4, 2.1, 0.9); door(x, z + 1.8, 0.9, 1.8); win(x - 1.6, 1.9, z + 1.85, 0.7, 0.7); win(x + 1.6, 1.9, z + 1.85, 0.7, 0.7); }
  for (let i = -13; i <= 13; i++) { box(M.wall, i * 1.6, 2.6, -12.5, 1.6, 5.2, 1); merlons(i * 1.6 - 0.75, i * 1.6 + 0.75, 5.2, -12.2, 0.6, 0.4); }
  // Sisi dalam tembok kastil, dipotong rendah supaya desa tetap terlihat. Bukaannya segaris dengan gerbang.
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const x = s * (2.35 + i * 1.5); box(M.wall, x + s * 0.55, 0.26, 8.6, 1.5, range(0.4, 0.62), 0.8); }
  for (const s of [-1, 1]) box(M.trim, s * 1.92, 0.4, 8.62, 0.72, 0.8, 0.95);
  for (const [x, z] of [[14.2, 1.4], [-16.8, 2.2]]) tree(x, z, 3.2, 1.9);
  for (const [x, zz, r] of [[-13.4, -1.4, 0.6], [4.2, -5.2, 0.55], [-4.0, -5.4, 0.6], [12.3, -2.4, 0.6], [6.9, -2.6, 0.5], [9.5, 5.2, 0.6], [-10, 5, 0.6]]) leaves(x, r * 0.55, zz, r, 6, [r, r * 0.3, r * 0.7]);
  for (let i = 0; i < 40; i++) { const x = range(-18, 18), zz = range(-3, 9); if (Math.abs(x) > 5) add(stoneGeo, M.rock, x, 0.06, zz, { scale: [range(0.1, 0.28), range(0.08, 0.2), range(0.1, 0.25)], rot: [rnd() * 3, rnd() * 3, 0] }); }
  for (const d of [-12.4, -11, -7.4, -6.2]) drips.push([d, 4.0, -1.2]);
  drips.push([-2.9, 5.2, -5.2], [2.9, 5.2, -5.2], [8.2, 6.9, -2.5], [11.0, 6.9, -2.5], [3.7, 2.6, 3.1], [6.7, 2.6, 3.1]);
  colliders.push([9.6, -4.2, 2.1], [0, 0.6, 1.4], [-6.6, 4.4, 1.15], [-12.4, -1.1, 0.5], [-6.65, -1.1, 0.4]);
  const boxes = [[-13.2, -6.2, -5.6, -1.9], [-3.1, -10.4, 3.1, -5.5], [3.6, 2.1, 6.8, 2.75], [-19.4, -9.6, -13.4, -5.6], [13.6, -10, 19.6, -6.1]]; // x0, z0, x1, z1
  scene.updateMatrixWorld(true);
  return { scene, colliders, drips, boxes };
}
