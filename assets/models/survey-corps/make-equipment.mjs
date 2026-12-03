// Original low-poly fan meshes in model space. Run with Node from a checkout with npm dependencies installed.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// GLTFExporter uses FileReader to unwrap the final GLB blob.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const hair = (armin) => {
  const geometry = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI - 0.001);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const from = new THREE.Vector3().fromBufferAttribute(positions, i);
    const theta = Math.atan2(from.x, from.z);
    const t = Math.acos(from.y) / Math.PI;
    const front = Math.max(0, Math.cos(theta));
    const locks = Math.cos(theta * (armin ? 5 : 4) + (armin ? 1.25 : -0.65) - t * 1.2);
    const part = armin ? 0 : 0.30 * Math.exp(-(theta * theta) / 0.11);
    const hem = (armin ? 2.40 - 0.79 * front : 2.15 - 0.52 * front) - part;
    const angle = t * (hem + (armin ? 0.065 : 0.32) * locks * front);
    const detail = Math.sin(angle) * (armin ? 0.005 : 0.009 + 0.012 * front) * locks;
    positions.setXYZ(i,
      ((armin ? 0.114 : 0.106) + detail) * Math.sin(angle) * Math.sin(theta),
      1.715 + (armin ? 0.159 : 0.154) * Math.cos(angle) + detail,
      -0.023 + ((armin ? 0.130 : 0.125) + detail) * Math.sin(angle) * Math.cos(theta));
  }
  geometry.computeVertexNormals();
  return geometry;
};

const ackermanHair = (cut) => {
  const geometry = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI - 0.001);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(positions, i);
    const theta = Math.atan2(p.x, p.z);
    const t = Math.acos(p.y) / Math.PI;
    const front = Math.max(0, Math.cos(theta));
    const center = Math.exp(-((theta + (cut === 'levi' ? 0.04 : 0.22)) ** 2) / 0.07);
    const ridges = Math.cos(7 * theta - 1.5 * t);
    const angle = t * (cut === 'levi'
      ? 1.62 + front * (0.29 - 0.52 * center)
      : 2.24 - 0.60 * front - 0.21 * center + 0.10 * ridges);
    const r = (cut === 'levi' ? 0.106 : 0.111) + 0.007 * ridges;
    const length = cut === 'long' ? 0.35 * t ** 4 * (1 - front ** 4) : 0;
    positions.setXYZ(i,
      r * Math.sin(angle) * Math.sin(theta),
      1.72 + 0.151 * Math.cos(angle) - length,
      -0.025 + (r + 0.018) * Math.sin(angle) * Math.cos(theta) - 0.23 * length,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
};

const box = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const strap = (a, b, width, depth) => {
  const start = new THREE.Vector3(...a);
  const delta = new THREE.Vector3(...b).sub(start);
  const center = start.addScaledVector(delta, 0.5);
  return new THREE.BoxGeometry(width, delta.length(), depth)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()))
    .translate(...center);
};

const wings = [
  '..B.........W..',
  '..BB.......WW..',
  '.BBBB.....WWWW.',
  '..BBBB...WWWW..',
  '.BBBBB..WWWWW..',
  '..BBBB.WWWWW...',
  '..BBBBWWWWWW...',
  '...BBWWWWWW....',
  '..BBWWWWWWW....',
  '...BWWWWWW.....',
  '...WWWWWWB.....',
  '...WWWWWBBB....',
  '..WWWWWBBBBB...',
  '.WWW....BBBBB..',
  'WW.........BBB.',
];
const unicorn = [
  'W........W..W..',
  '.W..G...WWWWW..',
  '..W.GG.WWWWWWW.',
  '...W.GGWWW.WWWW',
  '....WGGGWW.WWW.',
  '....GGGGGWWWWWW',
  '...GGGGGGGWWWW.',
  '..GGGGGGGGGWWWW',
  '.GGGGG.GGGGWWW.',
  '.GGGG..GGGGWWWW',
  '..GG...GGGWWWW.',
  '......GGGGWWWW.',
  '.....GGGGWWWW..',
  '....WWGGWWWWW..',
  '..WWWWWWWWWW...',
];
const roses = [
  '.........RRR...',
  '........RRRRR..',
  '.......RRWWRRR.',
  '....W..RWRRRWR.',
  '.....W.RRWRRWR.',
  '.......RRWWWRR.',
  '..RRR...RRRRR.W',
  '.RRRRR.....WW..',
  'RRWWRRR..WW.W..',
  'RWRRRWR.W...W..',
  'RRWRRWR....W...',
  'RRWWWRR...W....',
  '.RRRRR...W.....',
  '....WW..W......',
  '.....WWWW......',
  '....WW..WW.....',
];
const cadetSwords = [
  '.W...........W.',
  '.WW.........WW.',
  '..WW.......WW..',
  '..WWW.....WWW..',
  '...WWW...WWW...',
  '....WWW.WWW....',
  '.....WWWWW.....',
  '......WWW......',
  '.....WWWWW.....',
  '....WWW.WWW....',
  '...WWW...WWW...',
  '.OOO.......OOO.',
  '..O.........O..',
  '.OO.........OO.',
  '.O...........O.',
];
const inks = {
  W: ['Ivory', 0xece9de], B: ['Blue', 0x577cac], G: ['Green', 0x6c9b84],
  R: ['Red', 0xe7554b], O: ['Rim', 0xa29b8c],
};
const crestSize = 15;
const shield = (r, c) => {
  const edge = 1 + Math.max(0, r - 11) * 2;
  return r > 0 && r < 15 && c >= edge && c < crestSize - edge;
};
const crestInk = (pattern, r, c) => {
  const color = pattern[r]?.[c];
  if (color && color !== '.') return color;
  if (shield(r, c) && ![[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].every(([y, x]) => shield(y, x))) return 'O';
  return null;
};

// Vertex colors carry the emblem through cloth motion. The bake maps the blue channel to the regiment accent.
const cape = (pattern, accent, long = false) => {
  const mesh = new THREE.BufferGeometry();
  const positions = [], indices = [], colors = [];
  const rows = long ? 48 : 32, cols = 40;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const shoulder = Math.min(1, t / (long ? 0.15 : 0.24));
    for (let col = 0; col <= cols; col++) {
      const u = 2 * col / cols - 1;
      const angle = u * (long ? 2.55 + 0.18 * Math.sin(t * Math.PI) - 0.35 * t : 2.5 - 1.2 * shoulder);
      const fold = 0.019 * Math.cos(u * 5 * Math.PI) * t * Math.min(1, Math.abs(u) * 3 + Math.max(0, t - 0.72) * 4);
      positions.push(
        Math.sin(angle) * (0.14 + (long ? 0.30 : 0.17) * shoulder + 0.04 * t + fold),
        1.54 - (long ? 1.16 : 0.55) * t + 0.05 * t * u * u,
        -0.058 - Math.cos(angle) * (0.095 + (long ? 0.24 : 0.10) * shoulder + 0.04 * t + fold),
      );
      // The outside is seen from behind, where model-space X is reversed.
      const ink = crestInk(pattern, Math.floor((row - 5) / (long ? 1 : 1.65)),
        crestSize - 1 - Math.floor(long ? (col - 14) / 0.8 : (col - 5) / 2));
      colors.push(...(ink === 'W' ? [1, 1, 1]
        : ink === accent ? [0.15, 0.38, 1]
          : ink === 'O' ? [0.57, 0.52, 0.39] : long ? [0.22, 0.42, 0.15] : [0.13, 0.27, 0.10]));
      if (row < rows && col < cols) {
        const stride = cols + 1;
        const i = row * stride + col;
        indices.push(i, i + stride, i + 1, i + 1, i + stride, i + stride + 1);
      }
    }
  }
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
};

const crest = (pattern) => {
  assert.ok(pattern.every((row) => row.length === crestSize), 'Each crest row must use the entire grid');
  const backing = [];
  const stitches = Object.fromEntries(Object.keys(inks).map((ink) => [ink, []]));
  for (const [x, y, z, w, h, side] of [[0, 1.325, -0.222, 0.023, 0.021, -1], [0.115, 1.40, 0.185, 0.008, 0.007, 1]]) {
    for (let r = 0; r < pattern.length; r++) {
      for (let c = 0; c < crestSize; c++) {
        const px = x + side * (c - (crestSize - 1) / 2) * w;
        const py = y + (7 - r) * h;
        if (shield(r, c)) backing.push(box(px, py, z, w, h, 0.012));
        const mark = crestInk(pattern, r, c);
        if (mark) stitches[mark].push(box(px, py, z + side * 0.008, w, h, 0.005));
      }
    }
  }
  const parts = { Patch: [0x4c4844, backing] };
  for (const [ink, [name, color]] of Object.entries(inks)) {
    if (stitches[ink].length) parts[name] = [color, stitches[ink]];
  }
  return parts;
};

const jacket = [], harness = [], hardware = [], cases = [], panels = [];
for (const s of [-1, 1]) {
  jacket.push(box(s * 0.119, 1.342, 0.128, 0.089, 0.06, 0.018));
  harness.push(
    strap([s * 0.134, 1.49, 0.032], [s * 0.107, 1.28, 0.154], 0.031, 0.027),
    strap([s * 0.107, 1.28, 0.154], [s * 0.083, 1.158, 0.117], 0.031, 0.027),
  );
  cases.push(box(s * 0.300, 0.755, -0.055, 0.166, 0.236, 0.56));
  panels.push(
    box(s * 0.382, 0.727, -0.055, 0.024, 0.096, 0.42),
    box(s * 0.300, 0.754, 0.225, 0.181, 0.245, 0.044),
    box(s * 0.300, 0.754, -0.335, 0.181, 0.245, 0.045),
    box(s * 0.300, 0.857, -0.04, 0.177, 0.044, 0.43),
  );
  hardware.push(new THREE.CylinderGeometry(0.055, 0.049, 0.30, 14).rotateX(Math.PI / 2).translate(s * 0.208, 0.895, -0.195));
}
harness.push(box(0, 1.163, 0.112, 0.277, 0.042, 0.024));

const blade = new THREE.Shape();
blade.moveTo(-0.033, 0.10);
blade.lineTo(0.033, 0.10);
blade.lineTo(0.033, 0.69);
blade.lineTo(-0.033, 0.75);
blade.closePath();
const bladeMesh = new THREE.ExtrudeGeometry(blade, { depth: 0.011, bevelEnabled: false })
  .rotateX(Math.PI / 2).translate(0, 0.0055, 0);
const grip = [box(0, 0, 0, 0.032, 0.034, 0.19), box(0, 0, 0.09, 0.116, 0.037, 0.025)];
const tread = new THREE.CylinderGeometry(0.090, 0.074, 0.13, 16).translate(0, 0.39, -0.041);
const cuff = new THREE.CylinderGeometry(0.092, 0.087, 0.039, 16).translate(0, 0.446, -0.041);
const thighStrap = new THREE.CylinderGeometry(0.096, 0.094, 0.035, 16).translate(0, 0.74, -0.036);
const neckWrap = (radius, thickness, y, z) =>
  new THREE.TorusGeometry(radius, thickness, 8, 32).rotateX(Math.PI / 2).translate(0, y, z);
const fabricFold = (size, tilt, position) =>
  new THREE.SphereGeometry(1, 16, 10).scale(...size).rotateZ(tilt).translate(...position);
const looseEnd = (from, to, topWidth, tipWidth) => {
  const grid = new THREE.PlaneGeometry(1, 1, 8, 14);
  const pos = grid.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const t = 0.5 - pos.getY(i);
    pos.setXYZ(i,
      THREE.MathUtils.lerp(from[0], to[0], t) + u * THREE.MathUtils.lerp(topWidth, tipWidth, t),
      THREE.MathUtils.lerp(from[1], to[1], t) + 0.025 * u * t,
      THREE.MathUtils.lerp(from[2], to[2], t) + 0.016 * Math.cos(u * Math.PI * 2) * Math.sin(t * Math.PI),
    );
  }
  grid.computeVertexNormals();
  return grid;
};

const equipment = {
  ErenHair: { Hair: [0x463528, [hair(false)]] },
  ArminHair: { Hair: [0xbea668, [hair(true)]] },
  MikasaShortHair: { Hair: [0x323240, [ackermanHair('short')]] },
  MikasaLongHair: {
    Hair: [0x323240, [ackermanHair('long')]],
    LeftLock: [0x323240, [looseEnd([-0.102, 1.65, 0.10], [-0.126, 1.31, 0.156], 0.073, 0.029)]],
    RightLock: [0x323240, [looseEnd([0.105, 1.65, 0.10], [0.123, 1.33, 0.142], 0.067, 0.021)]],
  },
  LeviHair: { Hair: [0x33323b, [ackermanHair('levi')]] },
  MikasaScarf: {
    Cloth: [0x9f2638, [
      neckWrap(0.091, 0.035, 1.542, 0.019), neckWrap(0.095, 0.028, 1.504, 0.025),
      fabricFold([0.102, 0.043, 0.034], 0.28, [0, 1.515, 0.102]),
    ]],
    Tail: [0x9f2638, [looseEnd([0.024, 1.53, 0.139], [0.099, 1.315, 0.169], 0.092, 0.080)]],
  },
  LeviCravat: {
    Cloth: [0xece9d9, [
      neckWrap(0.074, 0.019, 1.50, 0.017),
      fabricFold([0.049, 0.035, 0.026], 0.32, [0, 1.493, 0.106]),
    ]],
    Tail: [0xece9d9, [looseEnd([0.003, 1.495, 0.135], [-0.014, 1.357, 0.155], 0.068, 0.105)]],
  },
  SurveyCloak: {
    Cloth: [0xc0cea1, [cape(wings, 'B')]],
    Hood: [0x8ba16d, [new THREE.TorusGeometry(0.119, 0.029, 8, 24, Math.PI * 1.25).rotateZ(Math.PI * 0.05).rotateX(Math.PI / 2).translate(0, 1.535, -0.049)]],
  },
  SurveyLongCloak: { Cloth: [0xc0cea1, [cape(wings, 'B', true)]] },
  PoliceLongCloak: { Cloth: [0xc0cea1, [cape(unicorn, 'G', true)]] },
  GarrisonLongCloak: { Cloth: [0xc0cea1, [cape(roses, 'R', true)]] },
  SurveyJacket: { Leather: [0x986639, jacket], Straps: [0x443c32, harness], Buckle: [0xa79a73, [box(0, 1.167, 0.132, 0.047, 0.048, 0.017)]] },
  SurveyCrest: crest(wings),
  MilitaryPoliceCrest: crest(unicorn),
  GarrisonCrest: crest(roses),
  CadetCrest: crest(cadetSwords),
  ODMGear: { Steel: [0x8f9a9c, cases], Panels: [0x51595a, panels], Canisters: [0xb6b8b0, hardware] },
  ODMBlade: { Blade: [0xbec9cd, [bladeMesh]], Grip: [0x5a4a38, grip], Guard: [0x818a86, [box(0, -0.027, 0.031, 0.051, 0.034, 0.10)]] },
  SurveyBootCuff: { Leather: [0x755335, [tread]], Cuff: [0x46372b, [cuff]] },
  SurveyLegStrap: { Strap: [0x483d30, [thighStrap]] },
};

for (const [name, parts] of Object.entries(equipment)) {
  const scene = new THREE.Scene();
  for (const [part, [color, geometries]] of Object.entries(parts)) {
    const geometry = geometries.length > 1 ? mergeGeometries(geometries) : geometries[0];
    assert.ok(geometry?.attributes.position.count, `${name} ${part} needs geometry`);
    const material = new THREE.MeshStandardMaterial({ name: part, color, vertexColors: geometry.hasAttribute('color'), side: THREE.DoubleSide });
    scene.add(new THREE.Mesh(geometry, material));
  }
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  writeFileSync(new URL(`${name}.glb`, import.meta.url), new Uint8Array(glb));
}
