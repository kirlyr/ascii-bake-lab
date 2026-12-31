// Peta → mesh. Benda = kotak (kit) dan/atau THREE.Scene. Dihitung di sini: keterbukaan ke langit dan ke api tiap titik. Hanya untuk dev.
import { ROSE } from './maps/nave.map.mjs';
import { gzipSync } from 'node:zlib';
import { M } from './materials.mjs';
import { AREAS, road, worldLand } from './world.mjs';
export { M };
const mul = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
const euler = ([x = 0, y = 0, z = 0]) => { const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]; return mul(mul([1, 0, 0, 0, a, -b, 0, b, a], [c, 0, d, 0, 1, 0, -d, 0, c]), [e, -f, 0, f, e, 0, 0, 0, 1]); };

/** Alat membangun tanpa Three.js. Semua ukuran penuh (bukan setengah), y ke atas, tokoh = 2,75 unit. */
export function kit(land = () => 0, seed = 5) {
  const out = { boxes: [], quads: [], fires: [], solids: [], scene: null }, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (mat, x, y, z, w, h, d, o = {}) => out.boxes.push({ mat, c: [x, y, z], h: [w / 2, h / 2, d / 2], r: euler(o.rot ?? []), tone: o.tone ?? 1, solid: o.solid ?? true });
  /** Kotak yang berdiri dari bawah tanah sampai tinggi h di atas y0. */
  const stand = (mat, x, z, w, h, d, y0 = -2, o) => box(mat, x, y0 + h / 2 - 1.5, z, w, h + 3, d, o);
  const fire = (x, y, z, k = 1) => out.fires.push([x, y, z, k]);
  const rubble = (n, at, size, mat = () => M.rock) => { for (let i = 0; i < n; i++) { const [x, z] = at(), a = size(rnd()); box(mat(i), x, land(x, z) + a * 0.22, z, a * 1.3, a * 0.85, a, { rot: [rnd() - 0.5, rnd() * 3, rnd() - 0.5], solid: a > 0.9 }); } };
  return { M, out, rnd, box, stand, fire, rubble };
}

/** THREE.Scene → kotak (BoxGeometry) atau segitiga. userData: { mat, tone, solid, double }. */
function fromScene(scene, boxes, tris) {
  scene.updateMatrixWorld(true);
  scene.traverse((m) => {
    if (!m.isMesh || !m.userData.mat) return; const { mat, tone = 1, solid = true, double = false } = m.userData, g = m.geometry;
    const each = (e) => {
      const at = (x, y, z) => [0, 1, 2].map((i) => e[i] * x + e[i + 4] * y + e[i + 8] * z + e[i + 12]);
      g.computeBoundingBox(); const { min, max } = g.boundingBox, len = [0, 1, 2].map((i) => Math.hypot(e[i * 4], e[i * 4 + 1], e[i * 4 + 2])), r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(e[j * 4 + i] / len[j]);
      const obb = { mat, tone, solid, c: at((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2), h: [((max.x - min.x) / 2) * len[0], ((max.y - min.y) / 2) * len[1], ((max.z - min.z) / 2) * len[2]].map((v) => Math.max(v, 0.02)), r };
      if (g.type === 'BoxGeometry') { boxes.push(obb); return; }
      if (solid) boxes.push({ ...obb, hidden: true });
      const P = g.attributes.position, N = g.attributes.normal, ix = g.index, n = ix ? ix.count : P.count, flip = e[0] * (e[5] * e[10] - e[9] * e[6]) - e[4] * (e[1] * e[10] - e[9] * e[2]) + e[8] * (e[1] * e[6] - e[5] * e[2]) < 0;
      for (let i = 0; i < n; i += 3) {
        const k = [0, 1, 2].map((q) => (ix ? ix.getX(i + q) : i + q)), p = k.map((q) => at(P.getX(q), P.getY(q), P.getZ(q)));
        let nn = k.map((q) => { if (!N) return null; const l = [N.getX(q) / len[0], N.getY(q) / len[1], N.getZ(q) / len[2]], v = [0, 1, 2].map((a) => r[a * 3] * l[0] + r[a * 3 + 1] * l[1] + r[a * 3 + 2] * l[2]), s = Math.hypot(...v) || 1; return v.map((x) => x / s); });
        if (flip) { p.reverse(); nn.reverse(); }
        const u = [0, 1, 2].map((a) => p[1][a] - p[0][a]), v = [0, 1, 2].map((a) => p[2][a] - p[0][a]), f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], s = Math.hypot(...f); if (s < 1e-7) continue;
        if (!nn[0]) nn = [f, f, f].map((x) => x.map((y) => y / s));
        tris.push({ p, n: nn, mat, tone }); if (double) tris.push({ p: [...p].reverse(), n: [...nn].reverse().map((x) => x.map((y) => -y)), mat, tone });
      }
    };
    if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { const w = m.matrixWorld.elements, l = m.instanceMatrix.array.subarray(i * 16, i * 16 + 16), e = []; for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) e.push(w[q] * l[c * 4] + w[q + 4] * l[c * 4 + 1] + w[q + 8] * l[c * 4 + 2] + w[q + 12] * l[c * 4 + 3]); each(e); }
    else each(m.matrixWorld.elements);
  });
}

// --- Sinar: BVH berisi kotak dan segitiga ---
const TAB = [4.7, 6.2, 5.8, 7.3, 6.7, 8.0, 6.8, 6.3, 4.7].map((v) => v * ROSE.k), inRose = (x, y) => { const a = Math.atan2(y - ROSE.cy, x), t = ((a - 0.4) / 0.9) * 8, r = Math.hypot(x, y - ROSE.cy); if (t <= 0 || t >= 8) return r < ROSE.k * 4.7; const i = Math.floor(t); return r < TAB[i] + (TAB[i + 1] - TAB[i]) * (t - i); };
const tree = (list) => { const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const b of list) for (let i = 0; i < 6; i++) B[i] = i < 3 ? Math.min(B[i], b.b[i]) : Math.max(B[i], b.b[i]); if (list.length < 5) return { B, list }; const s = [0, 1, 2].map((i) => B[i + 3] - B[i]), k = s.indexOf(Math.max(...s)); list.sort((a, b) => a.b[k] + a.b[k + 3] - b.b[k] - b.b[k + 3]); const m = list.length >> 1; return { B, l: tree(list.slice(0, m)), r: tree(list.slice(m)) }; };
function hit(q, o, d, max) {
  if (q.p) { // segitiga
    const [a, b, c] = q.p, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], k = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(k) < 1e-9) return false;
    const s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / k; if (u < 0 || u > 1) return false; const g = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d[0] * g[0] + d[1] * g[1] + d[2] * g[2]) / k; if (v < 0 || u + v > 1) return false; const t = (f[0] * g[0] + f[1] * g[1] + f[2] * g[2]) / k; return t > 0.02 && t < max;
  }
  const { c, h, r, mat } = q; let a = 0, b = max; const w = [o[0] - c[0], o[1] - c[1], o[2] - c[2]]; for (let i = 0; i < 3; i++) { const s = w[0] * r[i] + w[1] * r[3 + i] + w[2] * r[6 + i], v = d[0] * r[i] + d[1] * r[3 + i] + d[2] * r[6 + i] || 1e-9, m = (-h[i] - s) / v, p = (h[i] - s) / v; a = Math.max(a, Math.min(m, p)); b = Math.min(b, Math.max(m, p)); } if (a > b) return false; return mat !== M.rose || !inRose(o[0] + d[0] * a, o[1] + d[1] * a);
}
function blocked(o, d, max, n) {
  let t0 = 0, t1 = max; for (let i = 0; i < 3; i++) { const k = 1 / (d[i] || 1e-9), a = (n.B[i] - o[i]) * k, b = (n.B[i + 3] - o[i]) * k; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 > t1) return false;
  return n.list ? n.list.some((q) => hit(q, o, d, max)) : blocked(o, d, max, n.l) || blocked(o, d, max, n.r);
}
const RAYS = Array.from({ length: 44 }, (_, i) => { const y = 0.06 + 0.94 * ((i + 0.5) / 44), a = i * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });

/** at = titik asal di dunia, ground = false untuk penghubung (tanahnya digambar mesin). map = maps/<nama>.map.mjs, made = hasil build() dari maps/<nama>.scene.mjs. */
export function bake(map, { boxes = [], quads = [], fires = [], solids = [], scene = null }, { at: [ox, oz] = [0, 0], ground = true } = {}) {
  /** Titik di tanah milik area lain yang bersentuhan: digambar area itu saja. */
  const taken = ([i, j], G) => Object.values(AREAS).some((a) => a.map !== map && Math.hypot(i * G + ox - a.at[0], j * G + oz - a.at[1]) - a.map.edge < Math.min(6, Math.hypot(i * G, j * G) - map.edge));
  const landAt = (x, z) => worldLand(x + ox, z + oz);
  const tris = []; boxes = [...boxes]; if (scene) fromScene(scene, boxes, tris);
  const shown = boxes.filter((b) => !b.hidden);
  for (const b of shown) { const e = [0, 1, 2].map((i) => Math.abs(b.r[i * 3]) * b.h[0] + Math.abs(b.r[i * 3 + 1]) * b.h[1] + Math.abs(b.r[i * 3 + 2]) * b.h[2]); b.b = [...b.c.map((v, i) => v - e[i]), ...b.c.map((v, i) => v + e[i])]; }
  for (const t of tris) t.b = [...[0, 1, 2].map((i) => Math.min(t.p[0][i], t.p[1][i], t.p[2][i])), ...[0, 1, 2].map((i) => Math.max(t.p[0][i], t.p[1][i], t.p[2][i]))];
  const root = tree([...shown, ...tris]), P = [], I = [], range = ground ? map.edge + 40 : Math.min(205, 12 + Math.max(...[...shown, ...tris].map((q) => Math.max(...q.b.filter((_, i) => i % 3 !== 1).map(Math.abs)))));
  function vertex(p, n, mat, tone, lit = true, k = 40) {
    if (p.some((v) => Math.abs(v) > 255)) throw new Error(`Titik di luar ±255: ${p}`);
    const o = [p[0] + n[0] * 0.12, p[1] + n[1] * 0.12, p[2] + n[2] * 0.12]; let sky = 0, all = 0, vis = 0;
    if (lit) { for (const d of RAYS) { const w = Math.max(0, d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) + 0.12; all += w; if (!blocked(o, d, 90, root)) sky += w; } sky /= all; let near = 30, f = null; for (const q of fires) { const l = Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]); if (l < near) { near = l; f = q; } } if (f) vis = near > 1.3 && blocked(o, [0, 1, 2].map((i) => (f[i] + (i === 1 ? 0.5 : 0) - o[i]) / near), near - 1.3, root) ? 0 : 1; } else { sky = 1; vis = 1; }
    P.push([...p, mat, tone, ...n, sky, vis, k]); return P.length - 1;
  }
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  for (const { mat, c, h, r, tone } of shown) for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, step = Math.max(...h) > 26 ? 6 : Math.max(...h) > 3 ? 3.2 : 99, nu = Math.ceil((h[u] * 2) / step), nv = Math.ceil((h[v] * 2) / step), n = [r[ax] * s, r[3 + ax] * s, r[6 + ax] * s], id = [];
    if (n[1] < -0.9 && c[1] - h[1] < landAt(c[0], c[2])) continue; // sisi bawah yang tertanam
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = [0, 0, 0]; q[ax] = h[ax] * s; q[u] = -h[u] + (2 * h[u] * i) / nu; q[v] = -h[v] + (2 * h[v] * j) / nv; id.push(vertex([0, 1, 2].map((k) => c[k] + r[k * 3] * q[0] + r[k * 3 + 1] * q[1] + r[k * 3 + 2] * q[2]), n, mat, tone)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, k = [id[a], id[a + 1], id[a + nu + 2], id[a + nu + 1]]; if (s > 0) quad(...k); else quad(k[0], k[3], k[2], k[1]); }
  }
  { // segitiga bebas: sisi panjang dibelah supaya cahaya langitnya halus, titik yang sama dipakai bersama
    const seen = new Map(), id = (p, n, m, t) => { const k = [...p.map((v) => Math.round(v * 128)), ...n.map((v) => Math.round(v * 60)), m, t].join(); if (!seen.has(k)) seen.set(k, vertex(p, n, m, t)); return seen.get(k); }, mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    const cut = (p, n, m, t, deep) => {
      const L = [0, 1, 2].map((i) => Math.hypot(...p[i].map((v, k) => v - p[(i + 1) % 3][k]))), k = L.indexOf(Math.max(...L));
      if (L[k] < 4.5 || deep > 9) { I.push(...p.map((q, i) => id(q, n[i], m, t))); return; }
      const a = k, b = (k + 1) % 3, c = (k + 2) % 3, q = mid(p[a], p[b]), s = mid(n[a], n[b]), l = Math.hypot(...s) || 1, w = s.map((v) => v / l); cut([p[a], q, p[c]], [n[a], w, n[c]], m, t, deep + 1); cut([q, p[b], p[c]], [w, n[b], n[c]], m, t, deep + 1);
    };
    for (const t of tris) cut(t.p, t.n, t.mat, t.tone, 0); }
  const soil = [I.length, 0]; // potongan indeks milik tanah, supaya blueprint bisa memotong benda tanpa memotong bukit
  if (ground) { const G = map.grid ?? 2.2, N = Math.ceil((map.edge + 6) / G), id = new Map(), land = landAt; // tanah area, sampai sedikit di luar tepinya
    for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) { const x = i * G, z = j * G; if (Math.hypot(x, z) > map.edge + 6) continue; const e = 0.7, nx = land(x - e, z) - land(x + e, z), nz = land(x, z - e) - land(x, z + e), l = Math.hypot(nx, 2 * e, nz), [mat, tone] = map.cover?.(...[x, z].map((v) => v * Math.min(1, map.edge / (Math.hypot(x, z) || 1)))) ?? [M.ground, 1]; id.set(`${i},${j}`, vertex([x, land(x, z), z], [nx / l, (2 * e) / l, nz / l], mat, tone, true, road(x + ox, z + oz))); }
    for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) { const c = [[0, 0], [0, 1], [1, 1], [1, 0]]; if (c.every(([a, b]) => taken([i + a, j + b], G))) continue; const k = c.map(([a, b]) => id.get(`${i + a},${j + b}`)); if (k.every((v) => v !== undefined)) quad(...k); } }
  soil[1] = I.length - soil[0];
  for (const { mat, n, p, tone = 1 } of quads) { const k = p.map((q) => vertex(q, n, mat, tone, false)); quad(...k); quad(...[...k].reverse()); } // bidang datar besar: air, kaca

  const V = new ArrayBuffer(P.length * 16), D = new DataView(V), q8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255), f2 = (v) => +v.toFixed(3);
  P.forEach(([x, y, z, mat, tone, nx, ny, nz, sky, vis, k], i) => { const o = i * 16; [x, y, z].forEach((v, k) => D.setInt16(o + k * 2, Math.round(v * 128), true)); D.setUint8(o + 6, mat); D.setUint8(o + 7, q8(tone / 1.5)); [nx, ny, nz].forEach((v, k) => D.setInt8(o + 8 + k, Math.round(v * 127))); D.setUint8(o + 12, q8(sky)); D.setUint8(o + 13, q8(vis)); D.setUint8(o + 14, q8((k + 2) / 42)); });
  const solid = [...boxes.filter((b) => b.solid), ...solids.map((s) => ({ ghost: s.ghost, c: s.c, h: s.h, r: s.r ?? euler(s.rot ?? []) }))].map(({ c, h, r, mat, ghost }) => [...c, ...h, ...r, ghost ? 2 : +(mat === M.rose)].map(f2));
  const head = Buffer.from(JSON.stringify({ vertices: P.length, indices: I.length, fires: fires.map((f) => f.map(f2)), solid, range, soil })), pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(head.length + pad.length);
  return { file: gzipSync(Buffer.concat([len, head, pad, Buffer.from(V), Buffer.from(new Uint32Array(I).buffer)]), { level: 9 }), note: `${shown.length} boxes, ${tris.length} source triangles, ${P.length} vertices, ${I.length / 3} triangles, ${solid.length} solids, ${fires.length} fires` };
}
