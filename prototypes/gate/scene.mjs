// Scene Three.js untuk bake (dev only). Runtime tidak pernah memuat file ini.
import * as THREE from 'three';

// Id material: 4 bit, dipakai juga oleh shader runtime (main.mjs).
export const M = { void: 0, grass: 1, path: 2, wall: 3, trim: 4, wood: 5, foliage: 6, iron: 7, rock: 8, ash: 9, glow: 10, blade: 11, roof: 12, bark: 13, gold: 14, cloth: 15 };
export const GATE_Z = -8;
export const FIRE = [-5.2, 0.75, 0.6];
export const TORCHES = [[-2.75, 2.75, GATE_Z + 1.55], [2.75, 2.75, GATE_Z + 1.55]];

/** Alat membangun scene yang dipakai gerbang dan desa. */
export function kit() {
  const scene = new THREE.Scene();
  const colliders = [], drips = [];
  let seed = 7;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const range = (a, b) => a + rnd() * (b - a);

  function add(geometry, mat, x, y, z, { parent = scene, shadow = true, ...rest } = {}) {
    const mesh = new THREE.Mesh(geometry);
    mesh.position.set(x, y, z);
    if (rest.rot) mesh.rotation.set(...rest.rot);
    if (rest.scale) mesh.scale.set(...rest.scale);
    mesh.userData = { mat, shadow, tone: rest.tone ?? 1 };
    parent.add(mesh);
    return mesh;
  }
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const box = (mat, x, y, z, w, h, d, opt = {}) => add(cube, mat, x, y, z, { ...opt, scale: [w, h, d] });
  const flat = (g) => { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
  const blob = flat(new THREE.IcosahedronGeometry(1, 2));
  const stoneGeo = flat(new THREE.DodecahedronGeometry(1, 0));
  const oct = (r1, r2, h) => flat(new THREE.CylinderGeometry(r1, r2, h, 8)).rotateY(Math.PI / 8);

  const merlons = (x0, x1, y, z, w = 0.62, gap = 0.5) => {
    for (let x = x0 + w / 2; x <= x1 - w / 2 + 0.01; x += w + gap) if (rnd() > 0.1) box(M.wall, x, y + 0.36, z, w, 0.72 * range(0.75, 1.05), 0.5);
  };
  const arch = (w, spring, top) => {
    const p = new THREE.Path();
    p.moveTo(-w, 0); p.lineTo(-w, spring);
    p.quadraticCurveTo(-w, top - 0.55, 0, top); p.quadraticCurveTo(w, top - 0.55, w, spring);
    p.lineTo(w, 0); p.closePath();
    return p;
  };

  const leaves = (x, y, zz, r, n, spread, tone = 1) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, b = rnd();
      add(blob, M.foliage, x + Math.cos(a) * spread[0] * b, y + range(-1, 1) * spread[1], zz + Math.sin(a) * spread[2] * b, { scale: [r * range(0.6, 1.1), r * range(0.55, 1), r * range(0.6, 1.1)], tone });
    }
  };
  const tree = (x, zz, h, r) => {
    add(new THREE.CylinderGeometry(0.16, 0.36, h, 7), M.bark, x, h / 2, zz, { rot: [0, 0, range(-0.06, 0.06)] });
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.05, 0.12, 1.8, 5), M.bark, x + Math.cos(i * 1.7) * 0.5, h * 0.8, zz + Math.sin(i * 1.7) * 0.5, { rot: [Math.sin(i * 1.7) * 0.8, 0, -Math.cos(i * 1.7) * 0.8] });
    for (let i = 0; i < 26; i++) {
      const t = rnd(), a = rnd() * 6.283, q = r * Math.sin(Math.PI * (0.18 + t * 0.78)) * Math.sqrt(rnd());
      add(blob, M.foliage, x + Math.cos(a) * q, h * 0.72 + t * r * 1.9, zz + Math.sin(a) * q, { scale: [r * range(0.3, 0.46), r * range(0.24, 0.36), r * range(0.3, 0.46)], tone: range(0.75, 1.2) });
    }
    colliders.push([x, zz, 0.55]);
  };
  return { scene, colliders, drips, rnd, range, add, box, flat, blob, stoneGeo, oct, merlons, arch, leaves, tree };
}

export function buildScene() {
  const { scene, colliders, drips, rnd, range, add, box, flat, stoneGeo, oct, merlons, arch, leaves, tree } = kit();
  // Tanah. Jalan batu ditentukan shader bake dari jarak ke jalur.
  add(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), M.grass, 0, 0, 0);

  // Rumah gerbang: dinding dengan bukaan lengkung lancip.
  const z = GATE_Z;
  const face = new THREE.Shape();
  face.moveTo(-3.4, 0); face.lineTo(-3.4, 8.4); face.lineTo(3.4, 8.4); face.lineTo(3.4, 0); face.closePath();
  face.holes.push(arch(1.55, 2.5, 4.5));
  add(new THREE.ExtrudeGeometry(face, { depth: 3, bevelEnabled: false, curveSegments: 14 }), M.wall, 0, 0, z - 2);
  // Bingkai lengkung dua lapis.
  for (const [inner, outer, depth, tone] of [[1.55, 1.95, 0.32, 1.15], [1.95, 2.25, 0.16, 0.9]]) {
    const ring = new THREE.Shape(arch(outer, 2.5, 4.5 + (outer - 1.55) * 1.35).getPoints(14));
    ring.holes.push(arch(inner, 2.5, 4.5 + (inner - 1.55) * 1.35));
    add(new THREE.ExtrudeGeometry(ring, { depth, bevelEnabled: false, curveSegments: 14 }), M.trim, 0, 0, z + 1, { tone });
  }
  box(M.trim, 0, 5.55, z + 1.12, 6.8, 0.22, 0.35);
  box(M.trim, 0, 8.4, z + 1.05, 6.9, 0.28, 0.5);
  merlons(-3.3, 3.3, 8.5, z + 0.95);
  // Portcullis setengah terangkat.
  for (let x = -1.35; x <= 1.4; x += 0.45) {
    box(M.iron, x, 3.85, z + 0.55, 0.12, 2.1, 0.12);
    add(new THREE.ConeGeometry(0.1, 0.3, 4).rotateX(Math.PI), M.iron, x, 2.66, z + 0.55);
  }
  for (const y of [3.05, 3.65, 4.2]) box(M.iron, 0, y, z + 0.55, 2.9, 0.1, 0.1);
  // Jendela sempit bercahaya dan perisai batu di atas gerbang.
  for (const x of [-1.9, 1.9]) {
    box(M.trim, x, 6.85, z + 1.03, 0.62, 1.5, 0.16);
    box(M.glow, x, 6.85, z + 1.13, 0.26, 1.12, 0.06, { shadow: false });
  }
  add(flat(new THREE.CylinderGeometry(0.62, 0.62, 0.2, 6)).rotateX(Math.PI / 2), M.trim, 0, 6.95, z + 1.1, { scale: [1, 1.25, 1], tone: 1.2 });
  box(M.trim, 0, 6.95, z + 1.25, 0.14, 1.1, 0.1, { tone: 1.4 }); box(M.trim, 0, 7.1, z + 1.25, 0.75, 0.14, 0.1, { tone: 1.4 });

  // Dua menara segi delapan.
  for (const s of [-1, 1]) {
    const x = s * 5.35;
    add(oct(2.15, 2.45, 10.4), M.wall, x, 5.2, z);
    add(oct(2.65, 2.75, 0.9), M.trim, x, 0.45, z);
    add(oct(2.3, 2.3, 0.24), M.trim, x, 5.55, z);
    add(oct(2.62, 2.2, 0.8), M.trim, x, 10.5, z);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.0;
      box(M.wall, x + Math.sin(a) * 2.25, 11.3, z + Math.cos(a) * 2.25, 0.95, 0.95, 0.45, { rot: [0, a, 0] });
    }
    for (const y of [3.7, 7.7]) {
      box(M.trim, x, y, z + 2.24 - y * 0.02, 0.6, 1.5, 0.22);
      box(y > 5 ? M.glow : M.void, x, y, z + 2.34 - y * 0.02, 0.22, 1.15, 0.12, { shadow: false });
    }
    colliders.push([x, z, 2.75]);
    // Panji merah.
    const flag = new THREE.PlaneGeometry(1.0, 2.9, 6, 10), pos = flag.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i);
      pos.setZ(i, Math.sin(px * 5 + py) * 0.07 + 0.06);
      if (py < -1.4) pos.setY(i, py + Math.abs(px) * 0.9);
    }
    flag.computeVertexNormals();
    // Penopang (buttress) di antara menara dan gerbang.
    box(M.wall, s * 3.05, 2.6, z + 1.35, 0.72, 5.2, 0.8);
    box(M.trim, s * 3.05, 5.25, z + 1.4, 0.85, 0.25, 0.95);
    add(flag, M.cloth, s * 3.05, 4.45, z + 1.95);
    colliders.push([s * 2.6, z + 1.1, 0.95]);

    // Tembok samping, runtuh sebagian di sisi kanan.
    for (let i = 0; i < 9; i++) {
      const wx = s * (8.2 + i * 1.5), broken = s > 0 && i > 1 && i < 6;
      const h = broken ? [3.6, 2.1, 1.3, 2.7][i - 2] : 5.2;
      box(M.wall, wx, h / 2, z - 0.2, 1.5, h, 1.3);
      if (!broken) { box(M.trim, wx, h, z + 0.35, 1.5, 0.2, 0.5); merlons(wx - 0.7, wx + 0.7, h, z + 0.2, 0.55, 0.35); }
      else for (let k = 0; k < 5; k++) add(stoneGeo, M.rock, wx + range(-0.9, 0.9), 0.2, z + range(0.8, 2.6), { scale: [range(0.2, 0.45), range(0.18, 0.35), range(0.2, 0.4)], rot: [rnd() * 3, rnd() * 3, 0] });
      if (i % 3 === 1 && !broken) box(M.wall, wx, 2, z + 0.75, 0.7, 4, 0.8);
    }
    // Tiang obor.
    const [tx, ty, tz] = TORCHES[s < 0 ? 0 : 1];
    box(M.iron, tx, ty - 0.45, tz - 0.05, 0.1, 0.7, 0.1, { shadow: false }); box(M.iron, tx, ty - 0.12, tz, 0.3, 0.12, 0.3, { shadow: false });
    for (const d of [0.35, 0.9]) drips.push([s * (2.0 + d), 5.4, z + 1.5]);
    drips.push([s * 1.0, 4.2, z + 1.45], [s * 6.6, 10.1, z + 2.0], [s * 4.2, 10.1, z + 2.1], [s * 9.4, 5.1, z + 0.7], [s * 0.35, 8.2, z + 1.4]);
  }
  colliders.push([-3.6, z + 0.2, 1.2], [3.6, z + 0.2, 1.2]);

  // Dedaunan merambat dan pohon: permukaannya menjadi titik tumbuh goresan di runtime.
  leaves(-7.4, 1.6, z + 1.7, 0.5, 16, [0.7, 1.6, 0.3]); leaves(-6.7, 4.2, z + 1.8, 0.32, 9, [0.5, 1.3, 0.2]);
  leaves(7.5, 1.0, z + 1.7, 0.5, 12, [0.8, 0.9, 0.4]);
  tree(-10.6, -3.4, 3.6, 2.1); tree(10.8, -2.2, 3.4, 2.0); tree(-15.2, 1.2, 3.8, 2.3); tree(15.6, 2.6, 3.8, 2.3); tree(-12.6, 6.8, 3.0, 1.9); tree(13.2, 8.2, 3.0, 1.8);
  for (const [x, zz, r] of [[-8.4, -4.9, 0.7], [8.3, -4.6, 0.65], [-8.6, 3.8, 0.6], [9.0, 4.2, 0.7], [-3.9, -5.4, 0.42], [4.1, -5.3, 0.45], [6.8, 7.4, 0.55], [-6.4, 8.2, 0.6]]) {
    leaves(x, r * 0.55, zz, r, 6, [r, r * 0.3, r * 0.7]); colliders.push([x, zz, r]);
  }

  // Api unggun: lingkar batu, kayu, dua batang untuk duduk.
  const [fx, , fz] = FIRE;
  add(new THREE.CylinderGeometry(0.85, 0.9, 0.08, 16), M.ash, fx, 0.04, fz, { shadow: false });
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283; add(stoneGeo, M.rock, fx + Math.cos(a) * 0.92, 0.13, fz + Math.sin(a) * 0.92, { scale: [0.25, range(0.17, 0.26), 0.22], rot: [i, i * 2, 0], tone: 1.1 }); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257; add(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6), M.wood, fx + Math.cos(a) * 0.24, 0.36, fz + Math.sin(a) * 0.24, { rot: [Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75], shadow: false }); }
  add(new THREE.CylinderGeometry(0.24, 0.26, 2.0, 8).rotateZ(Math.PI / 2), M.wood, fx - 1.6, 0.24, fz - 1.35, { rot: [0, 0.55, 0] });
  add(new THREE.CylinderGeometry(0.22, 0.24, 1.7, 8).rotateZ(Math.PI / 2), M.wood, fx - 1.9, 0.22, fz + 1.2, { rot: [0, -0.7, 0] });
  colliders.push([fx, fz, 1.05], [fx - 1.6, fz - 1.35, 0.75], [fx - 1.9, fz + 1.2, 0.7]);

  // Pedang di batu.
  const sx = 5.3, sz = 0.6;
  add(stoneGeo, M.rock, sx, 0.3, sz, { scale: [1.15, 0.62, 0.9], rot: [0.2, 0.6, 0.1], tone: 1.15 });
  add(stoneGeo, M.rock, sx + 0.95, 0.14, sz + 0.45, { scale: [0.5, 0.3, 0.42], rot: [0.5, 0, 0.3] });
  add(stoneGeo, M.rock, sx - 0.9, 0.12, sz + 0.5, { scale: [0.4, 0.26, 0.36], rot: [0, 1, 0.3] });
  const sword = new THREE.Group(); sword.position.set(sx, 0.75, sz); sword.rotation.z = -0.1; scene.add(sword);
  box(M.blade, 0, 0.65, 0, 0.2, 1.5, 0.07, { parent: sword });
  box(M.gold, 0, 1.42, 0, 0.82, 0.13, 0.15, { parent: sword }); box(M.wood, 0, 1.68, 0, 0.12, 0.42, 0.12, { parent: sword }); box(M.gold, 0, 1.95, 0, 0.2, 0.17, 0.17, { parent: sword });
  colliders.push([sx, sz, 1.15]);

  // Nisan, batu lepas, dan pagar kayu sebagai pengisi.
  for (const [x, zz, r] of [[7.6, -1.9, 0.1], [8.7, -0.6, -0.15], [7.9, 1.6, 0.06], [-7.6, -2.2, -0.1]]) {
    box(M.trim, x, 0.5, zz, 0.62, 1.0, 0.2, { rot: [-0.08, r * 2, r] }); add(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12).rotateX(Math.PI / 2), M.trim, x - r, 1.0, zz - 0.04, { rot: [-0.08, r * 2, r] });
    colliders.push([x, zz, 0.45]);
  }
  for (let i = 0; i < 46; i++) { const x = range(-18, 18), zz = range(-6, 13); if (Math.abs(x) > 2.4) add(stoneGeo, M.rock, x, 0.06, zz, { scale: [range(0.1, 0.3), range(0.08, 0.2), range(0.1, 0.25)], rot: [rnd() * 3, rnd() * 3, 0] }); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (2.9 + i * 1.35), zz = 9.2 + i * 0.12;
    box(M.wood, x, 0.55, zz, 0.16, 1.1, 0.16, { rot: [0, 0, range(-0.08, 0.08)] });
    if (i < 4 && !(s > 0 && i === 2)) for (const y of [0.45, 0.85]) box(M.wood, x + s * 0.67, y, zz + 0.05, 1.4, 0.09, 0.07, { rot: [0, 0, range(-0.05, 0.05)] });
    colliders.push([x, zz, 0.6]);
  }
  scene.updateMatrixWorld(true);
  return { scene, colliders, drips };
}
