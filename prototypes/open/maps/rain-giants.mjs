// Peninggalan para pembuat di Rainhold (dev only): tembok penampung air, gerbang timur, dan aula perpustakaan. Warga membangun rumah kecil di kakinya.
// Koordinat scene = koordinat lokal dengan z - OZ, sama dengan rainhold.scene.mjs. Tabrakan hanya dari `solid` / `round`.
import * as THREE from 'three';
import { M } from './rain-kit.mjs';
import { height } from './rainhold.map.mjs';
const PI = Math.PI, PAPER = M.own2, FALL = M.own3;
export const WALL = { z: -92, bay: 27, mid: 6 }, GATE = { x: 66, z: 8 }; // bentang ke-0 berpusat di x = mid

export function giants(K, { win, roof, door }) {
  const { W, at, rnd, range, oct, cyl, rubble } = K;
  /** Isian di antara lengkungan setengah lingkaran selebar 2w dan ambang datarnya. */
  const spandrel = (L, w, y, d, mat = M.wall, o) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, w); s.lineTo(w, w); s.lineTo(w, 0); s.absarc(0, 0, w, 0, PI, false); L.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 9 }), mat, 0, y, -d / 2, o); };
  const ring = (L, w, t, y0, spring, d, z) => { for (const s of [-1, 1]) L.box(M.trim, s * (w + t / 2), (y0 + spring) / 2, z, t, spring - y0, d); const s = new THREE.Shape(); s.absarc(0, 0, w + t, 0, PI, false); s.absarc(0, 0, w, PI, 0, true); L.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }), M.trim, 0, spring, z - d / 2, { tone: 1.1 }); };
  const lamp = (F, x, y, w = 1.3, h = 2) => { F.box(M.void, x, y, 0, w + 0.5, h + 0.5, 0.2); F.box(M.glow, x, y, 0.1, w, h, 0.1, { shadow: false }); };
  /** Rumah kayu. hang = menempel tinggi di batu, dengan lantai dan penyangga; selain itu berdiri di tanah dan berpintu. */
  const hut = (F, x, y, z, w, d, h, hang = true) => {
    const L = at(...F.world(x, z), F.yaw, y), base = hang ? 0 : 1.5; L.box(M.wall, 0, (h - base) / 2, 0, w, h + base, d, { tone: 0.9 }); roof(L, h - 0.05, w, d, 1.9, M.wood); L.solid(-w / 2, -d / 2, w / 2, d / 2, h + 1.2, hang ? -0.3 : -3);
    if (hang) { L.box(M.wood, 0, -0.15, 0.2, w + 1.2, 0.3, d + 1.2); for (const s of [-1, 1]) L.box(M.wood, s * w * 0.42, -1.5, d * 0.2, 0.25, 3.2, 0.25, { rot: [0.5, 0, 0] }); }
    const f = at(...L.world(0, d / 2), F.yaw, y); if (!hang) door(f, 0, 0.95, 2.3); for (const s of [-1, 1]) { win(f, s * w * 0.32, 1.8, 0.75, 0.9); win(at(...L.world((s * w) / 2, 0), F.yaw + (s * PI) / 2, y), 0, 1.8, 0.75, 0.9); }
  };

  // --- Tembok penampung: ±110 unit, dua tingkat lengkungan, jebol di atas waduk. Bentang 0 dan 1 terbuka sampai tanah untuk dilewati ---
  const { z: Z, bay: B, mid } = WALL, TOPS = [46, 70, 98, 66, 74, 106, 112, 112, 104, 82, 96, 58], top = (i) => TOPS[i + 6] ?? 34, S = at(0, Z);
  for (let i = -6; i <= 5; i++) {
    const t = top(i), L = at(i * B + mid, Z), open = i === 0 || i === 1, broken = i === -3 || i === -2, inner = 9, D = 9; // bentang tampak 18 unit di antara tiang
    if (open) { for (const s of [-1, 1]) { L.box(M.wall, s * 8.2, 8, 0, 1.6, 32, D); L.solid(s * 8.2 - 0.8, -4.5, s * 8.2 + 0.8, 4.5, 46); } spandrel(L, 7.4, 24, D); L.box(M.wall, 0, 38.7, 0, inner * 2, 14.6, D); L.solid(-9, -4.5, 9, 4.5, t, 24); }
    else { L.box(M.wall, 0, 19 - 2, broken ? 0 : -2, inner * 2, 46 + 4, broken ? D : 5, { tone: broken ? 1 : 0.8 }); if (!broken) { spandrel(L, 9, 24, 3.2, M.wall); L.box(M.wall, 0, 39.5, 1.6, inner * 2, 13, 3.2); } L.solid(-9, -4.5, 9, 4.5, t); }
    if (!broken) for (const [y, h, d] of [[38, 2, 11.4], [45, 1, 10.4]]) if (y < t) L.box(M.trim, 0, y, 0, inner * 2, h, d);
    if (t > 80) { for (const s of [-1, 1]) L.box(M.wall, s * 8, 57, 0, 2, 22, D); spandrel(L, 7, 68, D); L.box(M.wall, 0, (75 + t) / 2, 0, inner * 2, t - 75, D); L.box(M.trim, 0, 88, 0, inner * 2, 2.2, 11.4); for (let k = 0; k < 6; k++) if (rnd() > 0.25) L.box(M.wall, -8 + k * 3.1, t + range(-0.3, 1.4), range(-1, 1), range(1.8, 2.7), range(2, 4.6), 7, { rot: [0, 0, range(-0.06, 0.06)] }); }
    else { if (t > 47) L.box(M.wall, 0, (43 + t) / 2, 0, inner * 2, t - 43, D); for (let k = 0; k < 5; k++) L.box(M.wall, -7.4 + k * 3.7, t + range(-2, 3) + (k % 3) * 1.6, 0, 3.8, range(4, 9), range(6, 8.4), { rot: [0, 0, range(-0.12, 0.12)] }); }
    const P = at((i - 0.5) * B + mid, Z), q = Math.min(t, top(i - 1)) + 5; let y0 = -8; // tiang bertingkat di sebelah kiri bentang
    for (const [w, d, y1] of [[9, 20, q * 0.42], [8.8, 16, q * 0.74], [8.6, 12.5, q]]) { P.box(M.wall, 0, (y0 + y1) / 2, 1, w, y1 - y0, d); P.box(M.trim, 0, y1, 1, w + 0.8, 1, d + 0.9); P.solid(-w / 2, 1 - d / 2, w / 2, 1 + d / 2, y1, y0); y0 = y1; }
    P.box(M.trim, 0, 1, 1, 10.4, 5, 21.4); P.solid(-5.2, -9.7, 5.2, 11.7, 3.5);
    if (Math.abs(i) < 5) for (let k = 0; k < 7; k++) { const y = range(5, q * 0.4); lamp(at((i - 0.5) * B + mid + range(-3, 3), Z + 11), 0, y); }
  }
  for (const [x, w, t] of [[-76, 7, 66], [-65, 4, 62], [-54, 5.5, 74], [-47, 2, 70]]) { // air yang masih jatuh dari bagian jebol
    const g = new THREE.PlaneGeometry(w, t + 3, 3, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 9 * Math.sqrt(0.5 - p.getY(i) / (t + 3)) + Math.sin(p.getX(i) * 2) * 0.3); g.computeVertexNormals(); W.add(g, FALL, x, t / 2 - 1.5, Z + 4.7, { shadow: false });
  }
  for (const [x, y, z] of [[-7.5, 12, 12.4], [-6.8, 21, 12.4], [20, 9, 12.4], [19.4, 17.5, 12.4], [46.5, 14, 12.4], [47, 24, 12.4], [73.5, 10, 12.4], [-34.5, 15, 12.4], [-34, 27, 12.4], [100, 12, 12.4]]) hut(S, x, y, z, range(4, 5.4), range(3, 3.6), range(3.1, 3.8));
  for (const [x, z] of [[60, 7], [87, 8], [-21, 8]]) hut(S, x, height(x, Z + z), z, range(4.6, 5.6), range(3.4, 4), 3.3, false);
  for (const [x, y0, y1] of [[-4.4, 0, 12], [22.8, 0, 9], [22.4, 9, 17.5], [49.6, 0, 14], [49.8, 14, 24], [-31.4, 0, 15], [-3.8, 12, 21]]) for (let y = y0 + 0.4; y < y1; y += 0.9) S.box(M.wood, x, y, y < 3.6 ? 11.85 : 11.2, 1.5, 0.14, 0.14); // anak tangga di batu
  for (const [x, z] of [[-24, 18], [58, 17], [84, 18], [34, -13], [-14, -14]]) rubble(at(x, Z + z), 0, 0, 7, 5, 1.1);

  // --- Gerbang timur: jalan ke The Glass Nave lewat di bawahnya ---
  { const T = 66, w = 12.5, L = at(GATE.x, GATE.z, PI / 2), F = at(GATE.x, GATE.z, -PI / 2);
    for (const s of [-1, 1]) { L.box(M.wall, s * 19.75, 29.5, 0, 14.5, 73, 13); for (const q of [-1, 1]) { L.box(M.wall, s * 20, 13, q * 7.7, 12, 40, 2.6); L.box(M.trim, s * 20, 33.4, q * 7.7, 13, 1.6, 3.4); } L.box(M.trim, s * 20, 0.6, 0, 14, 5, 20.5); L.solid(s * 20 - 7.4, -9.2, s * 20 + 7.4, 9.2, 34); L.solid(s * 19.75 - 7.25, -6.5, s * 19.75 + 7.25, 6.5, T, 34); ring(L, w, 2, -4, 36, 0.9, s * 6.8); }
    spandrel(L, w, 36, 13); L.box(M.wall, 0, 57.25, 0, w * 2, 17.5, 13); L.solid(-w, -6.5, w, 6.5, T, 40); L.box(M.trim, 0, T - 5, 0, 55, 2, 15);
    for (let k = 0; k < 14; k++) if (k < 9 || k > 11) L.box(M.wall, -25 + k * 3.8, T + range(0, 3), 0, 3.4, range(3, 7), 11, { rot: [0, 0, range(-0.05, 0.05)] });
    for (const q of [-1, 1]) for (const s of [-1, 1]) { const [x, z] = L.world(s * 9.6, q * 11.5), A = at(x, z, 0, height(x, z)); A.add(oct(0.7, 1.1, 1.9), M.trim, 0, 0.3, 0); A.add(oct(1.15, 0.6, 0.7), M.iron, 0, 1.6, 0); A.round(0, 0, 0.9, 1.9, -1); A.light(0, 2, 0, 'fire'); }
    for (const [x, y, z, hang] of [[19.5, 0, 12.4, false], [-20, 9, 10.8, true], [22, 20, 8.4, true]]) { const [X, Zz] = F.world(x, z); hut(F, x, hang ? y : height(X, Zz), z, 4.8, 3.6, 3.3, hang); }
    for (const [x, y] of [[17, 14], [-17, 18], [-22, 24]]) lamp(at(...F.world(x, 9.05), -PI / 2), 0, y, 0.8, 1.5); for (const [x, y] of [[-18, 38], [23, 46]]) lamp(at(...F.world(x, 6.5), -PI / 2), 0, y, 0.8, 1.5); }

  // --- Perpustakaan: aula sisa para pembuat, terbuka ke alun-alun, bisa dimasuki ---
  { const w = 5.6, z0 = -48.6, z1 = -36.8, T = 25, L = at(0, (z0 + z1) / 2), d = z1 - z0, h = d / 2, F = at(0, z1 - 0.6), back = at(0, z0 + 0.95);
    for (const s of [-1, 1]) { L.box(M.wall, s * w, T / 2 - 1, -0.7, 1.2, T + 2, d - 1.4); for (const z of [-4.4, -1.4, 1.6, 4.6]) { L.box(M.wall, s * (w + 1), 8, z, 1.4, 18, 1.1); L.box(M.trim, s * (w + 1), 17, z, 1.7, 0.4, 1.4); L.solid(s * (w + 1) - 0.7, z - 0.55, s * (w + 1) + 0.7, z + 0.55, 17); } L.solid(s * w - 0.6, -h, s * w + 0.6, h, T); F.box(M.wall, s * 5.15, T / 2 - 1, 0, 2.1, T + 2, 1.4); L.solid(s * 5.15 - 1.05, h - 1.3, s * 5.15 + 1.05, h + 0.1, T); }
    L.box(M.wall, 0, T / 2 - 1, -h + 0.4, w * 2 - 1.2, T + 2, 0.8); L.solid(-w, -h, w, -h + 1.45, T); spandrel(F, 4.1, 14.4, 1.4); F.box(M.wall, 0, 21.75, 0, 8.2, 6.5, 1.4); ring(F, 4.1, 0.6, 0, 14.4, 0.5, 0.9);
    F.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-w - 0.6, T], [w + 0.6, T], [1.4, T + 6.4], [0.2, T + 5.2], [-1.6, T + 6]].map((p) => new THREE.Vector2(...p))), { depth: 1.4, bevelEnabled: false }), M.wall, 0, 0, -0.7); F.box(M.trim, 0, T - 0.2, 0.1, w * 2 + 1.8, 0.5, 1.9);
    const rose = (Q, y, z, r) => { Q.add(cyl(r + 0.35, r + 0.35, 0.3, 18).rotateX(PI / 2), M.trim, 0, y, z); Q.add(cyl(r, r, 0.2, 18).rotateX(PI / 2), M.glow, 0, y, z + 0.12, { shadow: false }); for (const a of [0, PI / 3, -PI / 3]) Q.box(M.iron, 0, y, z + 0.24, 0.1, r * 2, 0.05, { rot: [0, 0, a] }); }; rose(F, 21.4, 0.75, 1.15); rose(back, 18.4, 0, 1.8);
    for (const s of [-1, 1]) L.box(M.roof, s * w * 0.52, T + 2.9, -0.8, Math.hypot(6, w) + 0.8, 0.3, d - 1.5, { rot: [0, 0, -s * Math.atan2(6, w)] }); L.solid(-w, -h, w, h, T + 5, T - 1);
    L.box(M.path, 0, 0.02, 0.2, w * 2 - 1.2, 0.36, d); L.solid(-w, -h, w, h + 0.3, 0.2); L.box(M.trim, 0, -0.08, h + 0.9, w * 2 - 1, 0.36, 1.6); L.solid(-w + 0.5, h, w - 0.5, h + 1.7, 0.1);
    const BOOK = [M.cloth, M.wood, M.gold, M.trim, M.cloth, M.wood];
    /** Rak menempel di dinding, muka ke +z. Buku di atas rak ke-6 lebih lebar: hanya terlihat dari jauh. */
    const shelf = (Q, x0, x1, tall) => { const n = Math.floor(tall / 1.25), c = (x0 + x1) / 2, m = Math.round((x1 - x0) / 2.6); Q.box(M.wood, c, tall / 2, -0.02, x1 - x0, tall, 0.1, { tone: 0.45 });
      for (let k = 0; k < n; k++) { Q.box(M.wood, c, 0.3 + k * 1.25, 0.25, x1 - x0, 0.1, 0.5, { tone: 0.9 }); let x = x0 + 0.1; while (x < x1 - 0.4) { const b = k < 5 ? range(0.18, 0.4) : range(0.7, 1.3), hh = range(0.65, 1.02); if (rnd() > 0.16) Q.box(BOOK[Math.floor(rnd() * 6)], x + b / 2, 0.35 + k * 1.25 + hh / 2, 0.27, b, hh, 0.36, { tone: range(0.5, 1.1), shadow: false }); x += b + 0.02; } }
      for (let i = 0; i <= m; i++) Q.box(M.wood, x0 + ((x1 - x0) * i) / m, tall / 2, 0.28, 0.16, tall, 0.6); };
    shelf(back, -w + 0.7, w - 0.7, 13.75); for (const s of [-1, 1]) { shelf(at(s * (w - 0.65), (z0 + z1) / 2, (-s * PI) / 2), s < 0 ? -4.4 : -5, s < 0 ? 5 : 4.4, 12.5); L.solid(s < 0 ? -w : w - 1.25, -h, s < 0 ? -w + 1.25 : w, 4.4 + 0.1, 12.5); }
    for (const s of [-0.45, 0.45]) L.box(M.wood, -3.85, 5.6, 1.4 + s, 0.12, 11.4, 0.12, { rot: [0, 0, 0.085] }); for (let y = 0.5; y < 11; y += 0.6) L.box(M.wood, -3.4 - y * 0.085, y, 1.4, 0.1, 0.09, 0.9); L.solid(-4.4, 0.9, -3.3, 1.9, 4); // tangga rak
    const D = at(0, -40.6, 0, 0.18); D.box(M.wood, 0, 1.2, 0, 3.6, 0.16, 1.7, { tone: 1.1 }); for (const a of [-1.55, 1.55]) for (const b of [-0.6, 0.6]) D.box(M.wood, a, 0.6, b, 0.18, 1.2, 0.18); D.solid(-1.8, -0.85, 1.8, 0.85, 1.3); // meja dan peta kosong
    D.box(PAPER, 0.05, 1.31, 0.12, 2, 0.03, 1.25, { rot: [0, 0.04, 0] }); for (const s of [-1, 1]) D.add(cyl(0.09, 0.09, 1.3, 8).rotateX(PI / 2), PAPER, 0.05 + s, 1.38, 0.12); D.box(M.iron, 1.42, 1.35, 0.3, 0.2, 0.16, 0.2); D.box(M.trim, 1.45, 1.6, 0.3, 0.05, 0.5, 0.05, { rot: [0, 0, 0.35] });
    const lantern = (Q, x, y, z) => { Q.box(M.iron, x, y - 0.26, z, 0.4, 0.1, 0.4); Q.box(M.glow, x, y, z, 0.26, 0.42, 0.26, { shadow: false }); Q.box(M.iron, x, y + 0.28, z, 0.4, 0.12, 0.4); Q.light(x, y - 0.25, z, 'dim'); }; lantern(D, -1.42, 1.62, -0.2);
    { const P = at(0.75, -42.35, -0.1, 0.18), o = (tone, scale) => ({ tone, scale }), ball = (r, y, z, mat, q) => P.add(new THREE.SphereGeometry(r, 9, 7), mat, 0, y, z, q); // penjaga peta
      P.add(new THREE.ConeGeometry(0.72, 2.1, 9, 1, true), M.snow, 0, 1.05, 0, o(0.5)); ball(0.42, 1.8, 0, M.snow, o(0.55, [1.15, 0.8, 0.85])); ball(0.33, 2.3, -0.03, M.snow, o(0.42, [1, 1.15, 1.05])); ball(0.21, 2.28, 0.19, M.trim, o(1.2)); P.box(M.trim, 0, 2.07, 0.3, 0.24, 0.3, 0.12, { tone: 1.4 }); for (const s of [-1, 1]) P.add(cyl(0.12, 0.17, 0.95, 7), M.snow, s * 0.42, 1.55, 0.42, { rot: [1.25, 0, s * -0.25], tone: 0.5 }); P.round(0, 0, 0.6, 2.8); }
    for (const [y, z, xs] of [[7.4, 1.8, [-3.2, -1.2, 1.1, 3.1]], [9.8, -1.2, [-2.6, 0.2, 2.5]], [6.6, -3.4, [-3.4, 3.2]]]) { // peta lama yang luntur, dijemur di tali
      L.box(M.iron, 0, y, z, w * 2 - 1.4, 0.05, 0.05, { shadow: false }); for (const x of xs) { const g = new THREE.PlaneGeometry(range(1.2, 1.7), range(1.7, 2.3), 3, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3 + p.getY(i) * 1.4) * 0.09); g.computeVertexNormals(); L.add(g, PAPER, x, y - 1.05, z, { rot: [0, range(-0.15, 0.15), 0] }); } }
    for (const x of [-2.6, 2.6]) { L.box(M.iron, x, 9.6, 4.4, 0.05, 8, 0.05, { shadow: false }); lantern(L, x, 5.4, 4.4); } L.light(0, 8.4, -h + 3.4, 'dim');
    for (const [x, z] of [[-3.7, -1.6], [3.7, 0.2]]) { for (let k = 0; k < 6; k++) L.box(k % 2 ? M.cloth : M.wood, x + range(-0.1, 0.1), 0.28 + k * 0.17, z, 0.75, 0.16, 0.55, { rot: [0, range(-0.4, 0.4), 0], tone: range(0.6, 1.2) }); L.round(x, z, 0.45, 1.2); }
  }
}
