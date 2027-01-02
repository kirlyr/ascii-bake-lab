// Batu, pohon, dan semak untuk ?grass=9 (dev only): satu bentuk 3D rinci per jenis, disusun dari rumus (SDF) menjadi jaring segitiga, dekat dan jauh.
// Hurufnya TIDAK ditentukan di sini: props.mjs memilihnya dari bentuk dan cahaya yang terlihat. Yang ikut disimpan hanya tabel pick: terang di 6 bagian kotak ke huruf yang paling mirip.
// node props-bake.mjs shapes | list <peta...>
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const here = (f) => new URL(f, import.meta.url), { set, cell: [GW, GH], ink } = JSON.parse(readFileSync(here('./props/glyphs.json'))), N = GW * GH, raw = Buffer.from(ink, 'base64'), GLYPH = Array.from(set, (_, i) => Float32Array.from(raw.subarray(i * N, i * N + N), (v) => v / 255)), SOLID = GLYPH.map((g) => g.reduce((a, b) => a + b) / N).sort((a, b) => b - a)[2];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 97); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
const noise = (x, y, z, s = 0) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z) + s * 131, u = smooth(x - i), v = smooth(y - j), w = smooth(z - Math.floor(z)), e = (c) => mix(mix(hash(i, j, c), hash(i + 1, j, c), u), mix(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v); return mix(e(k), e(k + 1), w); };
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Bongkahan: bola yang dipangkas bidang-bidang, dengan retakan. Jari-jari ±1, tanah di y = 0. */
function rock(seed, [sx, sy, sz]) {
  const r = random(seed), planes = Array.from({ length: 13 }, () => { const a = r() * 6.283, y = -0.15 + 1.1 * r(), q = Math.sqrt(Math.max(0, 1 - y * y)) || 0.1, l = Math.hypot(q, y); return [Math.cos(a) * q / l, y / l, Math.sin(a) * q / l, 0.64 + 0.28 * r()]; });
  const sdf = (x, y, z) => { const a = x / sx, b = (y - 0.35 * sy) / sy, c = z / sz; let d = Math.hypot(a, Math.max(b, 0), c) - 1.02; for (const p of planes) d = Math.max(d, a * p[0] + b * p[1] + c * p[2] - p[3]); d *= Math.min(sx, sy, sz); if (d < 0.25) { d += 0.06 * (noise(x * 3.6, y * 3.6, z * 3.6, seed) - 0.5); const k = Math.abs(noise(x * 1.5 + 3, y * 1.5, z * 1.5, seed + 1) - 0.5); d += 0.08 * clamp(1 - k / 0.035); } return d * 0.75; };
  return { sdf, leafy: () => 0, box: [1.45, -0.7, 1.45 * sy], step: 0.09, round: 0.05, mid: 0.2 };
}
const cloud = (blobs) => (x, y, z) => { let d = 9; for (const [a, b, c, r] of blobs) d = Math.min(d, Math.hypot(x - a, (y - b) / 0.82, z - c) - r); d *= 0.85; if (d < 0.3) d += 0.17 * (noise(x * 4.6, y * 4.6, z * 4.6) - 0.5) + 0.11 * (noise(x * 10, y * 10, z * 10) - 0.5); return d * 0.8; };
/** Pohon dalam satuan jari-jari tajuk: batang 1,45, lalu gumpalan daun. */
function tree(seed) {
  // Gumpalan disusun melingkar merata, supaya siluetnya hampir sama dari semua arah.
  const r = random(seed), blobs = [[5, 0.62, 1.72, 0.46], [6, 0.78, 2.22, 0.46], [5, 0.56, 2.76, 0.44], [1, 0, 3.15, 0.46], [1, 0, 2.3, 0.7]].flatMap(([n, q, y, k], j) => Array.from({ length: n }, (_, i) => { const a = (i + j * 0.5) / n * 6.283 + seed; return [Math.cos(a) * q, y + 0.16 * (r() - 0.5), Math.sin(a) * q, k + 0.08 * (r() - 0.5)]; })), leaves = cloud(blobs);
  const trunk = (x, y, z) => { const w = 0.13 + 0.10 * clamp(1 - y / 0.55) ** 2 + 0.02 * Math.abs(Math.sin(Math.atan2(z, x) * 5 + y * 2)), bx = x - 0.03 * Math.sin(y * 1.7 + seed); let d = Math.hypot(bx, z) - w; for (const s of [-1, 1]) { const t = clamp((y - 1.05) / 0.9); d = Math.min(d, Math.max(Math.hypot(x - s * t * 0.55, z - t * 0.3 * s) - 0.07, 1.05 - y, y - 1.95)); } return Math.max(d, y - 2.3) * 0.75; };
  return { sdf: (x, y, z) => Math.min(leaves(x, y, z), trunk(x, y, z)), leafy: (x, y, z) => +(leaves(x, y, z) < trunk(x, y, z)), box: [1.62, -0.35, 3.85], step: 0.12, round: 0.9, mid: 2.2 };
}
function bush(seed) { const r = random(seed), leaves = cloud([[0, 0.42, 0, 0.62], ...Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + r(); return [Math.cos(a) * 0.5, 0.25 + 0.4 * r(), Math.sin(a) * 0.5, 0.34 + 0.14 * r()]; })]); return { sdf: leaves, leafy: () => 1, box: [1.15, -0.1, 1.25], step: 0.12, round: 0.9, mid: 0.2 }; }
export const SHAPES = { rock0: () => rock(4, [1.05, 0.8, 0.95]), rock1: () => rock(11, [1.1, 1.0, 0.85]), rock2: () => rock(23, [1.12, 0.62, 0.95]), tree0: () => tree(1), tree1: () => tree(5), bush0: () => bush(3) };

/** Jaring dari rumus (surface nets). Tiap titik: letak, teduh lipatan, daun, arah muka. round = seberapa jauh arah muka mengikuti bentuk besarnya, supaya sisi terang dan gelapnya jelas. */
function mesh({ sdf, leafy, box: [R, lo, hi], round, mid }, h) {
  const n = Math.ceil((2 * R) / h) + 2, m = Math.ceil((hi - lo) / h) + 3, x0 = -n * h / 2, y0 = lo - h, at = (i, j, k) => (j * n + k) * n + i, V = new Float32Array(n * n * m), id = new Int32Array(n * n * m).fill(-1), P = [], I = [], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); }, e = 0.02;
  const grad = ([x, y, z]) => [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)];
  for (let j = 0; j < m; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) V[at(i, j, k)] = Math.max(sdf(x0 + i * h, y0 + j * h, x0 + k * h), lo - (y0 + j * h));
  for (let j = 0; j < m - 1; j++) for (let k = 0; k < n - 1; k++) for (let i = 0; i < n - 1; i++) {
    const c = Array.from({ length: 8 }, (_, q) => V[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); if (c.every((v) => v > 0) || c.every((v) => v <= 0)) continue; const s = [0, 0, 0]; let t = 0;
    for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) { const o = a | 1 << b; if (o === a || c[a] > 0 === c[o] > 0) continue; const w = c[a] / (c[a] - c[o]); for (let q = 0; q < 3; q++) s[q] += (a >> q & 1) + (q === b ? w : 0); t++; }
    const p = [x0 + (i + s[0] / t) * h, y0 + (j + s[1] / t) * h, x0 + (k + s[2] / t) * h], g = unit(grad(p)), lf = leafy(...p); let ao = 0; for (const q of [0.08, 0.2, 0.42]) ao += clamp(1 - sdf(p[0] + g[0] * q, p[1] + g[1] * q, p[2] + g[2] * q) / q) / 3;
    const big = unit([p[0], lf || mid < 1 ? p[1] - mid : 0, p[2]]); id[at(i, j, k)] = P.length; P.push([...p, 1 - 0.8 * ao, lf, ...unit(g.map((v, q) => v + big[q] * round))]);
  }
  for (let j = 1; j < m - 1; j++) for (let k = 1; k < n - 1; k++) for (let i = 1; i < n - 1; i++) { const a = V[at(i, j, k)] > 0; for (const [o, l] of [[at(i + 1, j, k), [[0, 0, 0], [0, -1, 0], [0, -1, -1], [0, 0, -1]]], [at(i, j + 1, k), [[0, 0, 0], [0, 0, -1], [-1, 0, -1], [-1, 0, 0]]], [at(i, j, k + 1), [[0, 0, 0], [-1, 0, 0], [-1, -1, 0], [0, -1, 0]]]]) { if (a === V[o] > 0) continue; const q = l.map(([x, y, z]) => id[at(i + x, j + y, k + z)]); if (q.some((v) => v < 0)) continue; if (a) q.reverse(); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  return { P, I };
}
/** Tabel huruf: terang di 6 bagian kotak (masing-masing 5 tingkat) ke huruf yang paling mirip. */
function pick() {
  const out = Buffer.alloc(125 * 125); for (let i = 0; i < 15625; i++) {
    const v = Array.from({ length: 6 }, (_, k) => Math.floor(i / 5 ** k) % 5 / 4), a = new Float32Array(N); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const fx = clamp((x + 0.5) / GW * 2 - 0.5), fy = clamp((y + 0.5) / GH * 3 - 0.5, 0, 2), j = Math.min(1, Math.floor(fy)), w = fy - j, at = (r) => mix(v[r * 2], v[r * 2 + 1], fx); a[y * GW + x] = mix(at(j), at(j + 1), w) * SOLID * 1.12; }
    let best = 1e9; GLYPH.forEach((g, q) => { let s = 0; for (let k = 0; k < N; k++) s += (a[k] - g[k]) ** 2; if (s < best) { best = s; out[i] = q; } });
  } return out;
}

const [, , job, ...args] = process.argv;
if (job === 'shapes') {
  const verts = [], index = [], shapes = {};
  for (const [name, make] of Object.entries(SHAPES)) { const S = make(), lods = [1, 2].map((k) => { const { P, I } = mesh(S, S.step * k), base = verts.length, lod = { at: index.length, n: I.length }; verts.push(...P); index.push(...I.map((i) => i + base)); return lod; }); shapes[name] = { lo: S.box[1], hi: S.box[2], wide: S.box[0], lods }; console.log(name, lods.map((l) => l.n / 3).join(' / '), 'segitiga'); }
  const V = Buffer.alloc(verts.length * 12); verts.forEach(([x, y, z, ao, lf, ...n], i) => { [x, y, z].forEach((v, k) => V.writeInt16LE(Math.round(v * 8000), i * 12 + k * 2)); V[i * 12 + 6] = Math.round(clamp(ao) * 255); V[i * 12 + 7] = lf * 255; n.forEach((v, k) => V.writeInt8(Math.round(v * 127), i * 12 + 8 + k)); });
  const J = Buffer.from(new Uint32Array(index).buffer); let text = JSON.stringify({ set, vertices: verts.length, indices: index.length, shapes }); while ((Buffer.byteLength(text) + 4) % 4) text += ' ';
  const head = Buffer.from(text), len = Buffer.alloc(4); len.writeUInt32LE(head.length); const file = gzipSync(Buffer.concat([len, head, V, J, pick()]), { level: 9 }); writeFileSync(here('./props/props.bin'), file); console.log(`${Math.round(file.length / 1024)} KB`);
} else if (job === 'list') for (const name of args) { const { build } = await import(here(`./maps/${name}.scene.mjs`)), { props = [] } = build(); writeFileSync(here(`./maps/${name}.props.json`), JSON.stringify(props)); console.log(name, props.length); }
