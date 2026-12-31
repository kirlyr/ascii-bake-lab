// The Buried Reach: patung ratu yang terkubur sampai dada, aula ingatan di dalamnya, dan para penjaga yang makin tenggelam. Hanya untuk menyusun mesh.
import * as THREE from 'three';
import { M } from '../materials.mjs';
import { land, mix, smooth, DARK } from './reach.map.mjs';

const PI = Math.PI, CUBE = new THREE.BoxGeometry(1, 1, 1);
function kit(scene, seed) {
  const add = (g, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(g); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.scale) m.scale.set(...o.scale); m.userData = { mat, tone: o.tone ?? 1, solid: o.solid ?? (g === CUBE && mat !== DARK), double: !!o.double }; (o.to ?? scene).add(m); return m; };
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const group = (x, y, z, rot = [0, 0, 0], to = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(...rot); to.add(g); return g; };
  const blocks = [];
  /** Kotak tabrakan yang tidak digambar, di dalam grup `to`. */
  const block = (to, x, y, z, w, h, d, rot = 0) => { const b = new THREE.Object3D(); b.position.set(x, y, z); b.rotation.y = rot; b.scale.set(w, h, d); to.add(b); blocks.push(b); };
  const solids = () => blocks.map((b) => { b.updateWorldMatrix(true, false); const e = b.matrixWorld.elements, l = [0, 4, 8].map((i) => Math.hypot(e[i], e[i + 1], e[i + 2])), m = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m.push(e[j * 4 + i] / l[j]); return { c: [e[12], e[13], e[14]], h: l.map((v) => v / 2), r: m }; });
  return { scene, add, rnd, group, block, solids, box: (mat, x, y, z, w, h, d, o = {}) => add(CUBE, mat, x, y, z, { ...o, scale: [w, h, d] }) };
}

/** Menara persegi: jendela, tali batu, dan gerigi di keempat sisi; atasnya berlubang. broken = jumlah gerigi sudut yang hilang. */
function tower({ box, group }, x, y, z, w, h, rot, { n = 4, broken = 0, tone = 1, deep = 7 } = {}) {
  const g = group(x, y, z, rot), c = w / (n * 2 - 1), o = { to: g, tone }, wall = w * 0.16;
  box(M.wall, 0, (h - deep) / 2 - w * 0.1, 0, w, h + deep - w * 0.2, w, o);
  for (const [t, k, s] of [[0.45, 0.06, 1.06], [0.84, 0.05, 1.05]]) box(M.trim, 0, h * t, 0, w * s, w * k, w * s, o);
  for (let q = 0; q < 4; q++) { // satu sisi, diputar empat kali
    const f = group(0, 0, 0, [0, (q * PI) / 2, 0], g), p = { to: f, tone }, e = w / 2;
    box(M.wall, 0, h - w * 0.1, e - wall / 2, w, w * 0.2, wall, p); box(M.trim, 0, h - w * 0.13, e + 0.02 * w, w * 1.14, w * 0.12, w * 0.1, p);
    for (let i = 0; i < n - 1; i++) if (!(q === 1 && i < broken) && !(q === 0 && i >= n - 1 - broken)) box(M.wall, -e + c * (i * 2 + 0.5), h + c * 0.6, e - c / 2, c, c * 1.3, c, p);
    if (w > 4.5) for (const s of [-0.22, 0.22]) { box(M.trim, s * w, h * 0.66, e, w * 0.21, h * 0.25, 0.5, { ...p, solid: false }); box(DARK, s * w, h * 0.66, e + 0.22, w * 0.11, h * 0.19, 0.12, p); box(M.trim, s * w, h * 0.53, e + 0.1, w * 0.27, w * 0.04, 0.9, { ...p, solid: false }); }
  }
  box(DARK, 0, h - w * 0.19, 0, w - wall * 2, 0.1, w - wall * 2, o);
  return g;
}

/** Wajah patung sampai ke belakang telinga; sisanya tertutup kerudung. n, m = kerapatan titik. */
function head(W, H, D, n = 150, m = 130) {
  const g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position, e = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, a = Math.sign(u) * mix(Math.abs(u) * 1.5, 1.95, smooth(0.7, 1, Math.abs(u))), b = p.getY(i) * PI;
    const x = Math.sin(a) * Math.cos(b), y = Math.sin(b), z = Math.cos(a) * Math.cos(b), q = Math.abs(x), front = smooth(0.1, 0.5, z), back = smooth(0.05, -0.35, z);
    const nose = e(x, 0, 0.075 + 0.075 * smooth(0.25, -0.15, y)) * smooth(0.34, 0.24, y) * smooth(-0.21, -0.14, y) * mix(0.35, 1, smooth(0.28, -0.12, y));
    const brow = e(y, 0.31 - 0.25 * (q - 0.3) ** 2, 0.05) * smooth(0.72, 0.5, q), socket = e(q, 0.31, 0.19) * e(y, 0.17, 0.095), lid = e(q, 0.31, 0.15) * e(y, 0.135, 0.055), slit = e(y, 0.085 + 0.5 * (q - 0.31) ** 2, 0.014) * smooth(0.19, 0.13, Math.abs(q - 0.31));
    const lips = e(x, 0, 0.21) * (e(y, -0.335, 0.034) + 0.95 * e(y, -0.42, 0.04)) - 0.8 * smooth(0.27, 0.2, q) * e(y, -0.375, 0.012), chin = e(x, 0, 0.25) * e(y, -0.64, 0.1), cheek = e(q, 0.45, 0.17) * e(y, -0.08, 0.16);
    const hair = 1 + back * (0.05 + 0.035 * Math.sin(a * 22 + Math.sin(y * 7) * 1.2)); // ikal rambut turun ke tengkuk
    p.setXYZ(i, x * W * (1 - 0.16 * smooth(-0.1, -0.9, y)) * hair, y * H, z * D * hair + front * (3.0 * nose + 1.2 * brow - 2.3 * socket + 1.9 * lid - 0.8 * slit + 1.2 * lips + 0.8 * chin + 0.5 * cheek) * (W / 8));
  }
  g.computeVertexNormals(); return g;
}

/** Tiang berpanji, kainnya terlihat dari dua sisi. */
function pole({ box, add, group }, x, z, h, r = 0) {
  const g = group(x, land(x, z) - 0.5, z, [0, 0, r]); box(M.wood, 0, h / 2, 0, 0.17, h, 0.17, { to: g }); box(M.wood, -0.35, h - 0.25, 0, 0.95, 0.12, 0.12, { to: g });
  const c = new THREE.PlaneGeometry(2.9, 0.95, 14, 3), p = c.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (1.45 - p.getX(i)) / 2.9; p.setZ(i, Math.sin(t * 8) * 0.28 * t); p.setY(i, p.getY(i) * (1 - t * 0.45) - t * t * 0.55 + Math.sin(t * 9 + 1) * 0.1 * t); }
  c.computeVertexNormals(); add(c, M.cloth, -1.5, h - 0.85, 0, { to: g, tone: 1.15, double: true });
}


/** Permukaan dari f(u, v) → [x, y, z]; u melingkar ke kanan, v ke atas. skip(x, y, z) = lubang. */
function surf(nu, nv, f, skip) {
  const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1, m = [0, 1, 2].map((q) => (P[a * 3 + q] + P[c * 3 + q]) / 2); if (!skip?.(...m)) I.push(a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Nilai di antara titik [y, nilai…] yang berurutan. */
const curve = (pts, y) => { let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++; const t = smooth(pts[i][0], pts[i + 1][0], y); return pts[i].slice(1).map((v, q) => mix(v, pts[i + 1][q + 1], t)); };
/** Jubah batu berlipit: rx, rz menurut tinggi, lipatan melebar ke bawah. */
const robe = (y0, y1, pts, folds, amp) => (u, v) => { const a = (u - 0.5) * PI * 2, y = mix(y0, y1, v), [rx, rz] = curve(pts, y), k = 1 + amp * Math.sin(a * folds + Math.sin(y * 0.05 + a * 2) * 1.6) * smooth(y1, y0, y) + amp * 0.5 * Math.sin(a * folds * 2.3 + y * 0.03); return [Math.sin(a) * rx * k, y, Math.cos(a) * rz * k]; };

/** Patung kecil berkerudung untuk relung, tinggi 1. */
const robeSmall = surf(7, 6, (u, v) => { const a = (u - 0.5) * PI * 2, r = curve([[0, 0.2], [0.45, 0.15], [0.66, 0.19], [0.75, 0.1], [0.8, 0.085], [0.9, 0.1], [1, 0.012]], v)[0]; return [Math.sin(a) * r, v, Math.cos(a) * r * 0.85]; });
const HALL = { x: 45, half: 23, h: 46, z0: 31, z1: -98 }; // aula di dalam patung; z setempat = ke barat

export function build() {
  const scene = new THREE.Scene(), k = kit(scene, 47), { box, add, rnd, group, block, solids } = k, fires = [];
  /** Bidang satu sisi yang menghadap +z (diputar r terhadap y). */
  const pane = (mat, x, y, z, w, h, o = {}, r = 0, tilt = 0) => add(new THREE.PlaneGeometry(w, h), mat, x, y, z, { ...o, solid: false, rot: [tilt, r, 0] });
  const flame = (g, x, y, z, s) => { const v = new THREE.Vector3(x, y, z); g.updateWorldMatrix(true, false); v.applyMatrix4(g.matrixWorld); fires.push([v.x, v.y, v.z, s]); };
  const bowl = (g, x, y, z, s) => { const o = { to: g }; box(M.trim, x, y + 0.4 * s, z, 1.9 * s, 0.8 * s, 1.9 * s, o); box(M.iron, x, y + 1.15 * s, z, 1.5 * s, 0.7 * s, 1.5 * s, o); box(M.iron, x, y + 1.35 * s, z, 1.9 * s, 0.3 * s, 1.9 * s, o); flame(g, x, y + 1.6 * s, z, s); };
  const Q = group(HALL.x, 0, 0, [0, -PI / 2, 0]), q = { to: Q }; // +z setempat = barat, +x = selatan

  // --- Ratu: dada, bahu, leher, wajah, kerudung, mahkota ---
  const body = [[-8, 70, 45], [30, 67, 43], [52, 62, 38], [63, 48, 31], [70, 27, 24], [76, 19, 19], [92, 17, 17]];
  add(surf(84, 22, robe(-4, 92, body, 17, 0.04), (x, y, z) => (z > 0 && Math.abs(x) < 15 && y < 50) || (z < 0 && Math.abs(x) < 27 && y < 66)), M.wall, 0, 0, 0, { ...q, tone: 1.05 });
  add(head(27, 38, 27, 62, 66), M.wall, 0, 114, 3, { ...q, tone: 0.98, rot: [0.06, 0, 0] });
  add(surf(38, 19, (u, v) => { const a = mix(0.31, 1.69, u) * PI, y = mix(65, 146, v), r = curve([[65, 52, 39], [70, 47, 38], [96, 35, 34], [130, 31, 32], [146, 25, 26]], y), f = 1 + 0.03 * Math.sin(a * 11 + Math.sin(y * 0.06) * 2); return [Math.sin(a) * r[0] * f, y, Math.cos(a) * r[1] * f + 2]; }), M.trim, 0, 0, 0, { ...q, double: true, tone: 0.92 });
  add(new THREE.CylinderGeometry(27.5, 28.5, 7, 40), M.trim, 0, 137, 2, { ...q, solid: false, tone: 1.1 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2, h = i % 2 ? 15 : i === 4 ? 13 : 34 - 6 * Math.abs(Math.sin(a)), c = Math.cos(a) * 25 + 2; add(new THREE.CylinderGeometry(i === 4 ? 4 : 0.9, 5, h, 4, 1).rotateY(PI / 4), M.wall, Math.sin(a) * 25, 140 + h / 2, c, { ...q, rot: [0, a, 0], scale: [1, 1, 0.6], tone: 1.15 }); box(M.trim, Math.sin(a) * 27, 139, Math.cos(a) * 27 + 2, 4, 4, 3, { ...q, rot: [0, a, 0], solid: false }); }
  for (let i = 0; i < 19; i++) { const a = mix(-1.25, 1.25, i / 18), [rx, rz] = curve(body, 60 - Math.cos(a) * 5), y = 61 - Math.cos(a) * 8; box(i % 2 ? M.trim : M.gold, Math.sin(a) * rx * 1.02, y, Math.cos(a) * rz * 1.05 + 1, 6.4, i % 2 ? 8 : 11, 3, { ...q, rot: [-0.5, a, 0], solid: false, tone: i % 2 ? 1.1 : 0.6 }); } // kalung lempeng batu
  // Pintu di dadanya: celah setinggi 46, sebesar gerbang kota
  const arc = (mat, f, n, w, t, o) => { for (let i = 0; i < n; i++) { const a = f(i / n), b = f((i + 1) / n), l = Math.hypot(a[0] - b[0], a[1] - b[1]); box(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2], l * 1.12, t, w, { ...o, solid: false, rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] }); } };
  for (const s of [-1, 1]) { box(M.trim, s * 13.4, 18, 38, 5, 44, 17, q); box(M.wall, s * 18, 20, 36, 6, 52, 16, q); box(M.trim, s * 18, 46.6, 36.4, 8, 2.4, 18, { ...q, solid: false }); box(M.cloth, s * 18, 27, 44.4, 4.6, 34, 0.3, { ...q, solid: false, tone: 1.2 }); bowl(Q, s * 16, 0.3, 53, 2.6); }
  arc(M.trim, (t) => [-12 + 24 * t, 37 + 11 * Math.sin(t * PI) ** 0.75, 38], 12, 18, 3.4, q); for (const s of [-1, 1]) box(M.wall, s * 9.5, 47, 38, 11, 7, 16, { ...q, rot: [0, 0, -s * 0.72], solid: false }); box(M.wall, 0, 52.5, 37, 36, 6, 15, { ...q, solid: false });
  for (let i = 0; i < 5; i++) box(M.trim, 0, 0.8 - i * 0.34 - 1, 47 + i * 1.6, 34 + i * 3, 2, 1.7, q); box(M.trim, 0, -0.2, 38, 24, 2, 17, q);

  for (const s of [-1, 1]) { block(Q, s * 40, 26, 0, 22, 60, 70); block(Q, s * 58, 26, 0, 16, 60, 40); block(Q, s * 33, 26, 36, 32, 60, 8); }
  block(Q, 0, 66, -4, 50, 2, 72); // langit-langit: pasir dan kamera tetap di luar

  // --- Aula ingatan: relung berisi patung kecil di tiap tingkat, lorong leher sampai mahkota di tengahnya ---
  const { half: W, h: H, z0, z1 } = HALL, L = z0 - z1, ZM = (z0 + z1) / 2, PZ = [31, 15, -15, -36, -57, -78, -98];
  box(M.path, 0, -0.2, ZM, W * 2, 2, L, q); box(M.wall, 0, H / 2 + 6, z1 - 2, W * 2 + 8, H + 26, 4, q);
  for (const s of [-1, 1]) { block(Q, s * (W + 4), H / 2, ZM, 4, H + 8, L); box(M.wall, s * 21, 20, z0 + 1.5, 12, 60, 3, q);
    for (const z of PZ) { box(M.trim, s * 19, 2, z, 7.4, 5, 7.4, q); box(M.wall, s * 19, H / 2, z, 5, H, 5, q); for (const c of [-1, 1]) { if (c > 0) box(M.trim, s * 16.2, H / 2, z, 1.2, H, 2.2, { ...q, solid: false }); } box(M.trim, s * 19, H - 1, z, 7.4, 2, 7.4, { ...q, solid: false }); }
    PZ.slice(1).forEach((b, i) => { const a = PZ[i], d = a - b - 5, z = (a + b) / 2, n = Math.round(d / 8.6), c = d / n;
      for (let f = 0; f < 3; f++) { const y = 1 + f * 15; box(M.trim, s * (W - 0.8), y + 14.2, z, 6, 1.4, d, { ...q, solid: false }); pane(DARK, s * (W + 1.8), y + 7, z, d, 14, q, -s * PI / 2);
        for (let e = 0; e <= n; e++) box(M.trim, s * (W + 0.6), y + 6.8, z - d / 2 + e * c, 3.1, 13.6, 1.3, { ...q, solid: false });
        for (let e = 0; e < n; e++) { if (rnd() < 0.08) continue; const x = s * (W + 0.2), v = z - d / 2 + (e + 0.5) * c, h = 9.4 + rnd() * 1.8, o = { ...q, solid: false, tone: 1.1 + rnd() * 0.35 }; box(M.trim, x, y + 0.7, v, 3.4, 1.4, 4.4, o);
          add(robeSmall, M.trim, x, y + 1.4, v, { ...o, scale: [h, h, h], rot: [0, -s * PI / 2, 0] }); if (rnd() < 0.34) flame(Q, x - s * 1.9, y + 1.9, v + 1.4, 0.55); } } }); }
  for (const z of PZ) arc(M.trim, (t) => [-19 * Math.cos(t * PI), H + 15 * Math.sin(t * PI) ** 0.8, z], 14, 4, 3, q); // rusuk
  PZ.slice(1).forEach((b, i) => { if (i !== 1) add(surf(16, Math.ceil((PZ[i] - b) / 5), (u, v) => [(W + 3) * Math.cos(u * PI), H + 17 * Math.sin(u * PI) ** 0.8, mix(b, PZ[i], v)]), M.wall, 0, 0, 0, { ...q, tone: 0.9 }); }); // langit-langit, hanya sisi dalam
  for (let i = 0; i < 4; i++) { const S = group(0, 0, 0, [0, (i * PI) / 2, 0], Q), o = { to: S, solid: false }; box(M.wall, 0, 90, -13.5, 27, 84, 2, o); if (i % 2) box(M.wall, 0, 54, -19.5, 30, 18, 2, o); else box(M.wall, 0, 60, -14, 46, 14, 2, o); // lorong leher
    for (let y = 62; y < 130; y += 14) { box(M.trim, 0, y, -12, 27, 1, 3, o); for (const x of [-8, 0, 8]) pane(DARK, x, y + 5, -12.3, 3.6, 7, o); } }
  // Lempeng ingatan di ujung timur, setinggi rumah bertingkat sepuluh
  box(M.trim, 0, 2, z1 + 7, 34, 5, 12, q); for (let i = 0; i < 4; i++) box(M.trim, 0, 3.2 - i * 0.65, z1 + 14 + i * 1.3, 34 + i * 2, 1.6, 1.4, q);
  box(M.wall, 0, 26, z1 + 5, 25, 46, 4, q); pane(M.carved, 0, 26, z1 + 7.2, 21, 41, q); arc(M.trim, (t) => [-12.5 * Math.cos(t * PI), 48 + 8 * Math.sin(t * PI), z1 + 5], 10, 5, 2.4, q); for (const s of [-1, 1]) bowl(Q, s * 14, 4.5, z1 + 11, 2);
  for (const [x, z, a] of [[-9, 6, 0.2], [9, -4, -0.3], [-8, -44, 0.1], [9, -52, 0.4]]) { const g = group(x, 0.8, z, [0, a, 0], Q), o = { to: g }; box(M.wood, 0, 1.5, 0, 5, 0.25, 2.2, o); for (const s of [-1, 1]) box(M.wood, s * 2, 0.7, 0, 0.3, 1.5, 1.8, o); box(M.trim, 0.6, 1.9, 0, 1.6, 0.6, 1.2, { ...o, solid: false }); flame(g, -1.4, 1.9, 0, 0.45); }
  for (const s of [-1, 1]) for (const z of [15, -36]) { bowl(Q, s * 13, 0.8, z, 1.4); box(M.cloth, s * 16, 32, z, 0.3, 22, 4, { ...q, solid: false }); }

  // Badan aula di luar, di belakang patung: atap pelana batu, penyangga, dan dua menara
  for (const s of [-1, 1]) { box(M.wall, s * 29.5, 24, -70, 3, 62, 62, { ...q, solid: false }); box(M.roof, s * 17, 66, -70, 39, 2, 62, { ...q, rot: [0, 0, -s * 0.5], solid: false }); for (const z of [-48, -69, -90]) { box(M.wall, s * 35, 20, z, 12, 52, 5, q); box(M.trim, s * 35, 46.5, z, 13.5, 1.6, 6.5, { ...q, solid: false }); }
    for (const z of [-58.5, -79.5]) pane(DARK, s * 31.1, 36, z, 6, 24, q, s * PI / 2); } box(M.wall, 0, 62, z1 - 2, 56, 16, 4, { ...q, solid: false });
  tower(k, 104, -6, -58, 25, 128, [0, 0, 0.02], { deep: 8 }); tower(k, 112, -10, 60, 21, 84, [0.02, 0.1, -0.05], { broken: 2, deep: 8 });

  // --- Delapan penjaga ingatan, makin jauh makin tenggelam ---
  const keeper = (x, z, yaw, sink, lean, seed) => { const g = group(x, -sink, z, [lean, yaw, seed % 2 ? 0.02 : -0.02]), o = { to: g };
    const shape = [[0, 24, 20], [60, 20, 17], [84, 19.5, 14], [95, 12, 11], [102, 8.5, 9]];
    add(surf(33, Math.ceil((105 - sink) / 4.4), robe(sink - 3, 102, shape, 8, 0.07)), M.wall, 0, 0, 0, { ...o, tone: 1.02 });
    add(surf(20, 9, (u, v) => { const a = mix(0.24, 1.76, u) * PI, t = v * 1.55, r = Math.cos(t), y = 96 + 34 * Math.sin(t); return [Math.sin(a) * 15.5 * (0.18 + 0.82 * r), y, Math.cos(a) * 14 * (0.2 + 0.8 * r) + 2 + 5 * v]; }), M.trim, 0, 0, 0, { ...o, double: true, tone: 0.95 });
    add(head(9.6, 14, 9.6, sink > 50 ? 20 : 26, sink > 50 ? 22 : 28), M.wall, 0, 110, 3, { ...o, tone: 1.1, rot: [0.2, 0, 0] });
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(4.6, 6, 30, 7, 1, true), M.wall, s * 15, 70, 11, { ...o, rot: [-0.5, 0, s * 0.1], solid: false }); box(M.trim, s * 10, 57, 21, 12, 8, 8, { ...o, rot: [0, s * 0.5, 0], solid: false }); }
    box(M.wall, 0, 70, 23, 19, 31, 3.4, { ...o, rot: [-0.12, 0, 0], solid: false }); pane(M.carved, 0, 70, 24.9, 15.6, 27, o, 0, -0.12);
    if (sink < 100) block(scene, x, 30, z, 33, 90, 30, yaw); };
  const C = [-45, 0], R = 98, SINK = [12, 38, 62, 88];
  for (const s of [-1, 1]) SINK.forEach((sink, i) => { const a = s * (47 + i * 20.5) * PI / 180, x = C[0] + Math.cos(a) * R, z = C[1] + Math.sin(a) * R; keeper(x, z, Math.atan2(C[0] - x, C[1] - z), sink + (s > 0 ? 5 : 0), i === 2 && s > 0 ? 0.12 : 0.02, i + (s > 0 ? 1 : 0));
    // tembok yang menyatukan semuanya
    for (let e = 0; e < 3; e++) { const b = s * (38 + i * 20.5 + e * 6.9) * PI / 180, r = R + 17, h = 100 - i * 23 - e * 6, X = C[0] + Math.cos(b) * r, Z = C[1] + Math.sin(b) * r, g = group(X, 0, Z, [0, Math.atan2(C[0] - X, C[1] - Z), 0]), o = { to: g }; box(M.wall, 0, h / 2 - 2, 0, 14.6, h + 4, 9, o); box(M.trim, 0, h, 0, 15.6, 2.4, 11, o); box(M.trim, 7.2, h / 2 - 2, 3, 2.4, h + 4, 7, { ...o, solid: false }); if (h > 30) pane(DARK, 0, h * 0.8, 4.6, 3.4, h * 0.2, o); for (const c of [-1, 0, 1]) box(M.wall, c * 5, h + 2.6, 0, 2.8, 3.4, 9, { ...o, solid: false }); } });

  // --- Orang yang tinggal di kakinya ---
  // Perancah kayu di sisi utara pintu: sepuluh tanjakan berbelok sampai ke bahu ratu
  { const g = group(-9, 0, -34), o = { to: g }, f = { ...o, solid: false }, y0 = land(-9, -34) + 0.2, T = 9;
    for (const x of [-3.4, 0, 3.4]) for (const z of [-10, 10]) box(M.wood, x, 32, z, 0.45, 66, 0.45, f);
    for (let i = 0; i < T; i++) { const y = y0 + i * 6.6, s = i % 2 ? 1 : -1, L = Math.hypot(15, 6.6); box(M.wood, s * 1.7, y + 3.3 - 0.2, 0, 3.1, 0.35, L + 0.3, { ...o, rot: [i % 2 ? Math.atan2(6.6, 15) : -Math.atan2(6.6, 15), 0, 0] }); box(M.wood, s * 3.3, y + 4.7, 0, 0.15, 0.15, L, { ...f, rot: [i % 2 ? Math.atan2(6.6, 15) : -Math.atan2(6.6, 15), 0, 0] });
      box(M.wood, 0, y + 6.6 - 0.2, -s * 8.9, 7, 0.35, 3.2, o); box(M.wood, 0, y + 7.8, -s * 10.4, 7, 0.15, 0.15, f); if (i % 3 === 1) flame(g, 3, y + 8, -s * 10, 0.8); }
    const top = y0 + T * 6.6; box(M.wood, 14, top - 0.2, 8.9, 24, 0.4, 5, o); for (const z of [6.6, 11.2]) box(M.wood, 14.5, top + 1.3, z, 22, 0.15, 0.15, f); for (const x of [6, 12, 18]) for (const z of [6.6, 11.2]) box(M.wood, x, top + 0.5, z, 0.2, 1.8, 0.2, f);
    box(M.trim, 28, top - 1.4, 8.9, 12, 3, 13, o); bowl(g, 31, top, 13, 1.1); }
  const tent = (x, z, a, s = 1, mat = M.cloth) => { const y = land(x, z), g = group(x, y, z, [0, a, 0]); for (const c of [-1, 1]) box(mat, c * 1.5 * s, 1.7 * s, 0, 0.16, 4.8 * s, 6 * s, { to: g, rot: [0, 0, c * 0.72], solid: false }); block(g, 0, 1.4 * s, 0, 3.4 * s, 3 * s, 5.4 * s); };
  const hut = (x, z, a, w, h) => { const g = group(x, land(x, z) - 0.6, z, [0, a, 0]), o = { to: g }; box(M.wall, 0, h / 2, 0, w, h, w * 0.8, o); box(M.trim, 0, h, 0, w + 0.7, 0.5, w * 0.8 + 0.7, o); box(DARK, 0, 2, w * 0.4 + 0.02, 1.7, 3.4, 0.1, o); box(M.cloth, 0, 4.4, w * 0.4 + 1.3, w * 0.8, 0.14, 2.8, { ...o, rot: [0.25, 0, 0], solid: false }); for (const c of [-1, 1]) box(M.wood, c * w * 0.38, 2.2, w * 0.4 + 2.6, 0.16, 4, 0.16, { ...o, solid: false }); flame(g, w * 0.36, 3.4, w * 0.4 + 0.5, 0.5); };
  for (const [x, z, a, w, h] of [[-20, -26, 1.2, 7, 6], [-24, -38, 0.9, 8, 8], [-34, -47, 0.5, 6.5, 6], [-18, 30, 2, 8, 7], [-26, 41, 2.3, 7, 9], [-38, 49, 2.7, 7, 6], [-52, -53, 0.3, 7, 7], [-54, 54, 2.9, 8, 7]]) hut(x, z, a - 0.2, w, h);
  for (const [x, z, a, s] of [[-38, -22, 0.4, 1], [-46, -30, 1.1, 1.2], [-40, 24, -0.5, 1.1], [-52, 33, 0.3, 1], [-66, -34, 0.8, 1], [-70, 36, -0.2, 1.2]]) tent(x, z, a, s);
  for (const [x, z] of [[-96, 6], [-96, 20], [-72, 3], [-72, 21], [-46, 2], [-46, 16], [-24, -9], [-24, 13]]) { const y = land(x, z); box(M.wood, x, y + 2.4, z, 0.3, 5.4, 0.3); flame(scene, x, y + 5.2, z, 0.7); }
  for (const [x, z, h] of [[-104, -8, 13], [-108, 28, 12], [-60, -16, 10], [-62, 26, 11], [-30, -17, 12], [-30, 20, 12]]) pole(k, x, z, h);
  for (let i = 0; i < 60; i++) { const a = rnd() * PI * 2, r = 50 + rnd() * 96, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.5 + rnd() ** 3 * 4; if (Math.abs(z - 8) < 16 || x > 8) continue; box(i % 3 ? M.wall : M.trim, x, land(x, z) + s * 0.05, z, s * 1.4, s * 0.9, s, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5] }); }
  // Di luar tembok: puncak kota yang sudah lama hilang di pasir
  tower(k, 128, land(128, -52) - 4, -92, 11, 26, [0.12, 0.7, 0.14], { broken: 1 }); tower(k, 20, land(20, 126) - 3, 126, 9, 15, [0.08, 1.1, -0.16], { n: 3, broken: 1 }); tower(k, 14, land(14, -128) - 3, -128, 9, 19, [-0.1, 0.5, 0.12], { n: 3 }); tower(k, -118, land(-118, -70) - 2, -70, 8, 11, [0.1, 0.4, 0.2], { n: 3, broken: 1 });
  scene.updateMatrixWorld(true); return { scene, fires, solids: solids() };
}
