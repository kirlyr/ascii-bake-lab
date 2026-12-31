// The Buried Reach: semua bangunan lengkap dari segala arah. Hanya untuk menyusun mesh.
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

/** Kepala patung lengkap: wajah di depan, rambut berombak di belakang. */
function head(W, H, D) {
  const n = 150, m = 130, g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position, e = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, a = Math.sign(u) * (Math.abs(u) < 0.7 ? Math.abs(u) * 1.9 : mix(1.33, PI, (Math.abs(u) - 0.7) / 0.3)), b = p.getY(i) * PI; // titik lebih rapat di wajah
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

const ring = (a, b, d) => { const s = new THREE.Shape(); s.absarc(0, 0, b, 0, PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, a, 0, PI * 2, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 40 }); };
const arch = (w, h, W, H, d) => { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -d / 2); return g; };

/** Tembok jendela mawar yang sedang digali. Depan (selatan) berukir penuh, belakang bertopang tiang penyangga. */
function rose(k) {
  const { box, add, group } = k, g = group(-18, 2.6, -14, [-0.1, 0.08, 0.05]), R = 9.6, to = { to: g }, CY = 3;
  box(M.wall, 0, 2.6, -0.6, 27, 24, 3, to); box(M.trim, -0.6, 15, -0.6, 28, 1.6, 4.4, to); for (const q of [-1, 1]) box(M.wall, q * 13, 3, -0.6, 2.4, 23, 5, to);
  for (const [a, b, d, t] of [[R, R + 1.1, 1.2, 1.3], [7.2, 7.75, 0.8, 1.2], [4.7, 5.25, 0.8, 1.2], [2.3, 2.9, 0.9, 1.25]]) add(ring(a, b, d), M.trim, 0, CY, 0.9, { to: g, tone: t });
  add(new THREE.CylinderGeometry(1.15, 1.15, 1, 16).rotateX(PI / 2), M.trim, 0, CY, 1.3, { to: g, tone: 1.35 });
  for (const [n, a, b, o] of [[32, 7.75, R, 0], [16, 5.25, 7.2, 0], [16, 2.9, 4.7, 0.5], [8, 1.2, 2.3, 0]]) for (let i = 0; i < n; i++) { const t = ((i + o) / n) * PI * 2; box(M.trim, Math.cos(t) * (a + b) / 2, CY + Math.sin(t) * (a + b) / 2, 1.2, b - a, n > 16 ? 0.22 : 0.3, 0.6, { to: g, rot: [0, 0, t], tone: 1.2, solid: false }); }
  for (const q of [-1, 1]) for (const s of [2, -3.2]) box(M.carved, q * 13, 4, s, 1.5, 17, 0.12, { to: g, solid: false });
  // Sisi belakang: bingkai lingkaran polos, delapan jari-jari batu, dan penyangga miring.
  add(ring(R, R + 1.3, 0.8), M.trim, 0, CY, -2.8, { to: g, tone: 1.1 }); add(ring(2, 3, 0.8), M.trim, 0, CY, -2.8, { to: g, tone: 1.1 });
  for (let i = 0; i < 8; i++) { const t = (i / 8) * PI * 2; box(M.trim, Math.cos(t) * 6.3, CY + Math.sin(t) * 6.3, -2.4, 6.6, 0.6, 0.8, { to: g, rot: [0, 0, t], solid: false }); }
  for (const x of [-11.6, 11.6]) { box(M.wall, x, 0, -5, 2, 18, 6, { to: g, rot: [0.24, 0, 0] }); box(M.trim, x, 9.3, -3.4, 2.5, 0.8, 4.6, { to: g, rot: [0.5, 0, 0] }); }
}

function scaffold({ box }) { // perancah di sisi kanan tembok
  for (const x of [-12.5, -8.5, -4.5]) for (const z of [-9.6, -7.6]) box(M.wood, x, 5.4, z, 0.24, 13, 0.24);
  for (const y of [3.4, 7, 10.6]) { box(M.wood, -8.5, y, -8.6, 9, 0.2, 2.3); box(M.wood, -8.5, y + 1.1, -7.5, 9, 0.12, 0.12); }
  for (const z of [-7.5, -9.7]) box(M.wood, -10.5, 5.2, z, 0.16, 5, 0.16, { rot: [0, 0, 0.75] });
  for (let i = 0; i < 7; i++) box(M.wood, -3.6 + i * 0.75, 3.1 - i * 0.44, -8.6, 0.77, 0.16, 1.7); for (const z of [-9.4, -7.8]) box(M.wood, -1.5, 1.6, z, 5.6, 0.14, 0.14, { rot: [0, 0, -0.53], solid: false }); // tangga naik dari timur
}

export function build() {
  const scene = new THREE.Scene(), k = kit(scene, 47), { box, add, rnd, group, block, solids } = k;
  tower(k, -5, 1, -42, 11, 31, [0, 0.12, 0.025], { broken: 1 }); tower(k, 16, 2, -50, 7.5, 18, [0.05, -0.3, -0.16]); tower(k, -24, 2, -56, 6, 21, [0, 0.2, 0.05], { n: 3 });
  tower(k, 53, 1, -36, 8, 20, [0.06, -0.25, -0.2], { broken: 1 }); tower(k, -62, 1, -38, 8, 13, [0, 0.4, 0.26], { n: 3, broken: 1 });
  // Kubah di atas tembok bundar, retak di sisi utara: orang bisa mengintip ke dalam
  { const g = group(-44, 1.5, -50), a0 = 0.35 - PI / 2, open = 0.36, up = [1, 1.12, 1], phi = (p, r) => [-Math.cos(p) * r, Math.sin(p) * r];
    add(new THREE.SphereGeometry(11, 40, 14, a0 + open, PI * 2 - open * 2, 0, PI / 2), M.wall, 0, 0, 0, { to: g, scale: up, double: true });
    for (let i = 0; i < 16; i++) { const p = a0 + ((i + 0.5) / 16) * PI * 2, [x, z] = phi(p, 1), r = [0, Math.atan2(-z, x), 0]; add(new THREE.TorusGeometry(11.15, 0.42, 5, 14, PI / 2), M.trim, 0, 0, 0, { to: g, rot: r, scale: up }); }
    for (let i = 1; i < 16; i++) { const p = a0 + (i / 16) * PI * 2, [x, z] = phi(p, 11), r = -Math.atan2(z, x) + PI / 2; block(g, x, 3, z, 4.4, 9, 0.9, r); box(M.trim, x, 0.6, z, 4.5, 1.4, 1.5, { to: g, rot: [0, r, 0] }); }
    add(new THREE.CylinderGeometry(1.5, 1.9, 2.6, 8), M.trim, 0, 13, 0, { to: g }); }
  // Sisa tembok kastil di antara menara: berlubang, jadi bisa dilewati dari utara maupun selatan
  const curtain = (x0, z0, x1, z1, tops) => { const n = tops.length, L = Math.hypot(x1 - x0, z1 - z0) / n, r = -Math.atan2(z1 - z0, x1 - x0); tops.forEach((h, i) => { if (!h) return; const t = (i + 0.5) / n, x = mix(x0, x1, t), z = mix(z0, z1, t), y = land(x, z), g = group(x, y, z, [0, r, (rnd() - 0.5) * 0.04]); box(M.wall, 0, h / 2 - 2, 0, L + 0.1, h + 4, 3.4, { to: g, tone: 0.95 }); box(M.trim, 0, h, 0, L + 0.2, 0.7, 4.2, { to: g }); if (h > 5) for (const q of [-1, 1]) for (const s of [-0.3, 0.22]) box(M.wall, s * L, h + 1.1, q * 1.5, L * 0.28, 1.6, 0.9, { to: g }); }); };
  curtain(-19, -56, -10, -45, [7, 5.5]); curtain(1, -43, 13, -48, [6, 3.5, 4.5]); curtain(20, -50, 49, -38, [6, 7, 0, 0, 4, 6]);
  // Deretan lengkungan setengah terkubur di barat daya; tokoh bisa berjalan di bawahnya
  for (let i = 0; i < 5; i++) { const x = -72 + i * 8.6, z = 26 + i * 1.5, s = [0, -0.6, 0.3, -1.6, 0.2][i], g = group(x, land(x, z) + s, z, [0, -0.17, (rnd() - 0.5) * 0.05]); if (i === 3) { for (const q of [-1, 1]) box(M.wall, q * 3.4, 1 + q, 0, 1.8, 6 + q * 2, 3, { to: g }); continue; } add(arch(5, 6.4, 8.6, 9, 3), M.wall, 0, -1, 0, { to: g }); for (const q of [-1, 1]) block(g, q * 3.4, 3, 0, 1.8, 10, 3); block(g, 0, 6.9, 0, 8.6, 2.4, 3); box(M.trim, 0, 8.2, 0, 8.9, 0.8, 3.8, { to: g }); for (const q of [-1, 1]) box(M.trim, q * 3.45, 2.8, 0, 2.1, 0.5, 3.6, { to: g, solid: false }); }
  // Menara yang rebah di tenggara: rongganya menghadap barat
  { const g = group(66, land(66, 26) + 2.6, 26, [0.12, 0.35, -PI / 2 + 0.1]); for (const q of [-1, 1]) { box(M.wall, q * 3.4, 0, 0, 1.2, 26, 8, { to: g }); box(M.wall, 0, 0, q * 3.4, 5.6, 26, 1.2, { to: g }); } for (const y of [-8, 2, 10]) for (const q of [-1, 1]) { box(M.trim, q * 4.1, y, 0, 0.5, 0.8, 8.8, { to: g }); box(M.trim, 0, y, q * 4.1, 8.6, 0.8, 0.5, { to: g }); } }
  // Batu-batu bertulis, sisa Chronicle Road dari arah barat
  [[-88, 4, 6, 0.1], [-70, 5, 4.6, -0.16], [-52, 9, 3.6, 0.2], [40, 20, 4.2, -0.22], [6, 40, 5, 0.12], [-26, 58, 3.4, -0.2], [34, 62, 4.4, 0.18], [84, -6, 5, -0.12], [4, -78, 4.4, 0.16]].forEach(([x, z, h, r]) => { const g = group(x, land(x, z), z, [r * 0.4, r * 5, r]); box(M.wall, 0, h / 2 - 1, 0, 3.1, h + 2, 1.1, { to: g, tone: 1.1 }); for (const q of [-1, 1]) box(M.carved, 0, h / 2 - 0.4, q * 0.58, 2.5, h + 0.2, 0.12, { to: g }); box(M.trim, 0, h + 0.15, 0, 3.6, 0.5, 1.5, { to: g }); });
  { // kepala patung: mahkota melingkar penuh
    const g = group(29, 10.3, -19, [-0.2, 0.2, -0.13]); add(head(8.6, 13, 8.4), M.wall, 0, 0, 0, { to: g, tone: 1.1 }); add(new THREE.CylinderGeometry(8.3, 8.5, 2, 24), M.trim, 0, 7.6, 0, { to: g });
    for (const a of [0, PI / 4]) block(scene, 28, 9, -17.6, 12.4, 30, 12.4, 0.2 + a); // tegak: sisi yang miring bisa dipanjat
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, h = [6.2, 4.6, 5, 2.2][i % 4] * (i === 5 ? 0.4 : 1); box(M.wall, Math.sin(a) * 7, 8.4 + h / 2, Math.cos(a) * 7, 2.4, h, 1.6, { to: g, rot: [0, a, 0] }); } }
  rose(k); scaffold(k);
  for (const [x, z, s, r] of [[-39, 1.5, 1.35, 0.2], [-33.6, 0.2, 1.1, -0.3], [-4.5, 2, 1.25, 0.5], [22, 5, 1.2, 0.1], [-40, 9, 1, 0.7]]) { const y = land(x, z); add(new THREE.ConeGeometry(2.1 * s, 2.7 * s, 4).rotateY(PI / 4 + r), M.cloth, x, y + 1.25 * s, z, { tone: 1.1 }); block(scene, x, y + 0.9 * s, z, 2.3 * s, 2.2 * s, 2.3 * s, r); box(M.wood, x, y + 2.8 * s, z, 0.1, 0.9, 0.1); }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; box(M.rock, -28 + Math.cos(a) * 0.95, land(-28, 4) + 0.12, 4 + Math.sin(a) * 0.95, 0.5, 0.4, 0.5, { rot: [0, a, 0] }); }
  for (const [x, z] of TORCHES) box(M.wood, x, land(x, z) + 1.4, z, 0.16, 3, 0.16);
  // Panji penunjuk jalan ke empat arah
  for (const [x, z] of [[-137, 9], [-115, 16], [-92, 12], [-78, 13], [-60, 14], [-46, 13], [-8, 13], [12, 11], [38, 6], [62, 4], [90, 4], [-2, 28], [-8, 52], [-2, 78], [34, -62], [22, -80], [-3, -30]]) pole(k, x, z, 4.8, (rnd() - 0.5) * 0.2);
  for (let i = 0; i < 90; i++) { const a = 0.3 + rnd() ** 2 * 1.5, q = rnd() * PI * 2, near = i % 3, r = near ? 14 + rnd() * 50 : rnd() * 95, x = Math.cos(q) * r + (near ? -4 : 0), z = Math.sin(q) * r - (near ? 20 : 0); if (Math.hypot(x + 28, z - 4) < 4) continue; box(i % 3 ? M.wall : M.trim, x, land(x, z) + a * 0.1, z, a * 1.3, a * 0.8, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5], solid: a > 0.9 }); }
  // Tujuan kecil di tiap arah, jauh dari kastil
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2 + 0.3, x = -14 + Math.cos(a) * 10, z = 112 + Math.sin(a) * 10, h = 3 + rnd() * 4, g = group(x, land(x, z), z, [(rnd() - 0.5) * 0.3, -a, (rnd() - 0.5) * 0.3]); box(M.wall, 0, h / 2 - 1, 0, 1.2, h + 2, 2.8, { to: g, tone: 1.1 }); for (const q of [-1, 1]) box(M.carved, q * 0.62, h / 2, 0, 0.12, h - 0.8, 2.1, { to: g, solid: false }); } // lingkaran batu, selatan
  { const g = group(112, land(112, 34) + 1, 34, [0, -PI / 2 + 0.3, 0.05]); add(arch(8, 13, 15, 17, 4.5), M.wall, 0, -3, 0, { to: g }); for (const q of [-1, 1]) { block(g, q * 5.75, 4, 0, 3.5, 16, 4.5); box(M.trim, q * 5.75, 6.2, 0, 4, 0.8, 5.2, { to: g, solid: false }); } block(g, 0, 12.3, 0, 15, 3.4, 4.5); box(M.trim, 0, 14.4, 0, 16, 1.2, 5.6, { to: g }); } // gapura, timur
  tower(k, 14, land(14, -112) - 1, -112, 7, 12, [-0.12, 0.5, 0.18], { n: 3, broken: 1 }); curtain(-14, -116, 6, -112, [3, 0, 4.5]); // menara pos, utara
  for (let i = 0; i < 6; i++) { const x = -124 + i * 9, z = -20 - i * 3, g = group(x, land(x, z), z, [(rnd() - 0.5) * 0.16, 0.3, (rnd() - 0.5) * 0.24]), h = [7, 3, 8, 5, 2, 6][i]; add(new THREE.CylinderGeometry(1, 1.15, h + 2, 12), M.wall, 0, h / 2 - 1, 0, { to: g }); add(new THREE.CylinderGeometry(1.5, 1.1, 0.8, 12), M.trim, 0, h + 0.3, 0, { to: g }); block(g, 0, h / 2, 0, 1.8, h + 2, 1.8); } // barisan tiang, barat
  // Tepi wilayah: puncak menara yang hampir hilang, dan pecahan batu sampai ke gurun terbuka.
  tower(k, 104, land(104, -74) - 1, -74, 7, 8, [0.14, 0.7, 0.2], { n: 3, broken: 1 }); tower(k, -92, land(-92, 92) - 1, 92, 6, 6, [-0.1, 0.3, -0.24], { n: 3 }); tower(k, 74, land(74, 104) - 2.6, 104, 8, 5, [0.08, 1.1, 0.1], { n: 4, broken: 1 });
  curtain(112, -66, 128, -52, [2.4, 0, 3.2]); curtain(-84, 100, -66, 112, [3, 1.6, 0, 2.2]);
  for (let i = 0; i < 46; i++) { const q = rnd() * PI * 2, r = 92 + rnd() * 54, x = Math.cos(q) * r, z = Math.sin(q) * r, a = 0.5 + rnd() ** 2 * 1.9; if (x < -100 && Math.abs(z - 13) < 6) continue; box(i % 3 ? M.wall : M.trim, x, land(x, z) + a * 0.05, z, a * 1.4, a * 0.9, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5], solid: a > 0.9 }); }
  const fires = [[-28, land(-28, 4) + 0.5, 4, 1], ...TORCHES.map(([x, z]) => [x, land(x, z) + 3.1, z, 0.7])];
  scene.updateMatrixWorld(true); return { scene, fires, solids: solids() };
}
const TORCHES = [[-20, -5], [-7, -5], [21, -8]];
