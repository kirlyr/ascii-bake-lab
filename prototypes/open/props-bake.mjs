// Batu, pohon, dan semak yang DIGAMBAR huruf: bentuk rinci dihitung dari 16 arah, lalu tiap kotak memakai huruf yang paling mirip isinya. Hanya untuk menyusun (dev).
// node props-bake.mjs sprite <nama> <folder sementara> [arah mulai, arah akhir] | pack <folder sementara> | list <peta...>
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const here = (f) => new URL(f, import.meta.url), { set, cell: [CW, CH], ink } = JSON.parse(readFileSync(here('./props/glyphs.json'))), N = CW * CH, raw = Buffer.from(ink, 'base64'), GLYPH = Array.from(set, (_, i) => Float32Array.from(raw.subarray(i * N, i * N + N), (v) => v / 255)), SOLID = GLYPH.map((g) => g.reduce((a, b) => a + b) / N).sort((a, b) => b - a)[2];
const DIRS = 16, LEVELS = 6, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 97); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
const noise = (x, y, z, s = 0) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z) + s * 131, u = smooth(x - i), v = smooth(y - j), w = smooth(z - Math.floor(z)), e = (c) => mix(mix(hash(i, j, c), hash(i + 1, j, c), u), mix(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v); return mix(e(k), e(k + 1), w); };
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Bongkahan: bola yang dipangkas bidang-bidang, dengan retakan. Jari-jari ±1, tanah di y = 0. */
function rock(seed, [sx, sy, sz]) {
  const r = random(seed), planes = Array.from({ length: 13 }, () => { const a = r() * 6.283, y = -0.15 + 1.1 * r(), q = Math.sqrt(Math.max(0, 1 - y * y)) || 0.1, l = Math.hypot(q, y); return [Math.cos(a) * q / l, y / l, Math.sin(a) * q / l, 0.64 + 0.28 * r()]; });
  const sdf = (x, y, z) => { const a = x / sx, b = (y - 0.35 * sy) / sy, c = z / sz; let d = Math.hypot(a, Math.max(b, 0), c) - 1.02; for (const p of planes) d = Math.max(d, a * p[0] + b * p[1] + c * p[2] - p[3]); d *= Math.min(sx, sy, sz); if (d < 0.25) { d += 0.06 * (noise(x * 3.6, y * 3.6, z * 3.6, seed) - 0.5); const k = Math.abs(noise(x * 1.5 + 3, y * 1.5, z * 1.5, seed + 1) - 0.5); d += 0.08 * clamp(1 - k / 0.035); } return d * 0.75; };
  return { sdf, leafy: () => 0, box: [1.45, -0.12, 1.45 * sy], rows: 32, soft: 0.92, amb: 0.17 };
}
const cloud = (blobs) => (x, y, z) => { let d = 9; for (const [a, b, c, r] of blobs) d = Math.min(d, Math.hypot(x - a, (y - b) / 0.82, z - c) - r); d *= 0.85; if (d < 0.3) d += 0.17 * (noise(x * 4.6, y * 4.6, z * 4.6) - 0.5) + 0.11 * (noise(x * 10, y * 10, z * 10) - 0.5); return d * 0.8; };
/** Pohon dalam satuan jari-jari tajuk: batang 1,45, lalu gumpalan daun. */
function tree(seed) {
  const r = random(seed), blobs = Array.from({ length: 12 }, (_, i) => { const t = (i + r()) / 12, a = i * 2.4 + seed, q = 0.95 * Math.sin(Math.PI * (0.18 + t * 0.78)) * Math.sqrt(0.3 + 0.7 * r()); return [Math.cos(a) * q, 1.5 + t * 1.75, Math.sin(a) * q, 0.40 + 0.16 * r()]; }), leaves = cloud(blobs);
  const trunk = (x, y, z) => { const w = 0.13 + 0.10 * clamp(1 - y / 0.55) ** 2 + 0.02 * Math.abs(Math.sin(Math.atan2(z, x) * 5 + y * 2)), bx = x - 0.07 * Math.sin(y * 1.7 + seed); let d = Math.hypot(bx, z) - w; for (const s of [-1, 1]) { const t = clamp((y - 1.05) / 0.9); d = Math.min(d, Math.max(Math.hypot(x - s * t * 0.55, z - t * 0.3 * s) - 0.07, 1.05 - y, y - 1.95)); } return Math.max(d, y - 2.3) * 0.75; };
  return { sdf: (x, y, z) => Math.min(leaves(x, y, z), trunk(x, y, z)), leafy: (x, y, z) => +(leaves(x, y, z) < trunk(x, y, z)), box: [1.62, -0.12, 3.85], rows: 96, soft: 0.7, amb: 0.24 };
}
function bush(seed) { const r = random(seed), leaves = cloud([[0, 0.42, 0, 0.62], ...Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + r(); return [Math.cos(a) * 0.5, 0.25 + 0.4 * r(), Math.sin(a) * 0.5, 0.34 + 0.14 * r()]; })]); return { sdf: leaves, leafy: () => 1, box: [1.15, -0.1, 1.25], rows: 32, soft: 0.7, amb: 0.24 }; }
export const SHAPES = { rock0: () => rock(4, [1.05, 0.8, 0.95]), rock1: () => rock(11, [1.1, 1.0, 0.85]), rock2: () => rock(23, [1.12, 0.62, 0.95]), tree0: () => tree(1), tree1: () => tree(5), bush0: () => bush(3) };

function blur(a, w, h, s) { const r = Math.ceil(s * 3), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / s) ** 2)), sum = k.reduce((p, q) => p + q); const pass = (src, W, H, at) => { const o = new Float32Array(src.length); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -r; i <= r; i++) { const q = x + i; if (q >= 0 && q < W) v += src[at(q, y)] * k[i + r]; } o[at(x, y)] = v / sum; } return o; }; return pass(pass(a, w, h, (x, y) => y * w + x), h, w, (y, x) => y * w + x); }
/** Satu arah: terang (T), kena (hit), daun, dan arah muka di bidang gambar. */
function draw({ sdf, leafy, box: [R, lo, hi], amb }, W, H, yaw, pitch = 0.2) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), r = [cy, 0, -sy], f = [-sy * cp, -sp, -cy * cp], u = [-sy * sp, cp, -cy * sp], m = (lo + hi) / 2, size = (hi - lo) / H, T = new Float32Array(W * H), hit = new Float32Array(W * H), leaf = new Float32Array(W * H), nx = new Float32Array(W * H), ny = new Float32Array(W * H);
  const L = [0, 1, 2].map((i) => -0.55 * r[i] + 0.75 * u[i] - 0.5 * f[i]), l = Math.hypot(...L).valueOf(); for (let i = 0; i < 3; i++) L[i] /= l;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = (i + 0.5 - W / 2) * size, Y = (H / 2 - j - 0.5) * size; let x = X * r[0] + Y * u[0] - 4 * f[0], y = m + Y * u[1] - 4 * f[1], z = X * r[2] + Y * u[2] - 4 * f[2], t = 0, d = 1;
    for (let n = 0; n < 120 && t < 8; n++) { d = sdf(x + f[0] * t, y + f[1] * t, z + f[2] * t); if (d < 0.004) break; t += d; } if (d >= 0.004) continue;
    x += f[0] * t; y += f[1] * t; z += f[2] * t; if (y < lo * 0.5) continue; const e = 0.012, n = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)], q = Math.hypot(...n) || 1; n.forEach((v, k) => (n[k] = v / q));
    let ao = 0; for (const k of [0.08, 0.2, 0.42]) ao += clamp(1 - sdf(x + n[0] * k, y + n[1] * k, z + n[2] * k) / k) / 3;
    let sh = 1; for (let k = 0.05; k < 1.6; k += 0.12) sh = Math.min(sh, clamp(sdf(x + n[0] * 0.03 + L[0] * k, y + n[1] * 0.03 + L[1] * k, z + n[2] * 0.03 + L[2] * k) / k * 9 + 0.1));
    const o = j * W + i, lit = clamp(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) * (0.25 + 0.75 * sh), up = n[0] * u[0] + n[1] * u[1] + n[2] * u[2];
    T[o] = amb * (0.7 + 0.6 * noise(x * 4.7 + 5, y * 4.7, z * 4.7)) * (1 - 0.5 * ao) + (0.95 * lit + 0.13 * clamp(up)) * (1 - 0.7 * ao) * (0.72 + 0.56 * noise(x * 3.1, y * 3.1, z * 3.1)); hit[o] = 1; leaf[o] = leafy(x, y, z); nx[o] = n[0] * r[0] + n[2] * r[2]; ny[o] = up;
  }
  return { T, hit, leaf, nx, ny };
}
/** Huruf yang paling mirip isi tiap kotak. Keluaran per kotak: huruf, terang, penutup + daun, arah muka. */
function letter(P, W, H, soft) {
  const B = blur(P.T, W, H, 3.5), V = new Float32Array(W * H); for (let i = 0; i < V.length; i++) V[i] = clamp(P.T[i] + soft * 2.2 * (P.T[i] - B[i]), 0, 1.1); const C = blur(V, W, H, 0.8), cols = W / CW, rows = H / CH, out = Buffer.alloc(cols * rows * 4);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = new Float32Array(N); let n = 0, tone = 0, lf = 0, x = 0, y = 0; for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const o = (r * CH + j) * W + c * CW + i; a[j * CW + i] = C[o] * SOLID * 1.12; n += P.hit[o]; tone += P.T[o]; lf += P.leaf[o]; x += P.nx[o]; y += P.ny[o]; } if (n < N * 0.04) continue;
    let best = 1e9, k = 0; GLYPH.forEach((g, q) => { let s = 0; for (let i = 0; i < N; i++) { const d = a[i] - g[i]; s += d * d; } if (s < best) { best = s; k = q; } });
    const o = (r * cols + c) * 4; out[o] = k; out[o + 1] = Math.round(clamp(tone / Math.max(n, N * 0.2)) * 31) * 8; out[o + 2] = Math.round(n / N * 7) * 16 + (lf > n * 0.4 ? 8 : 0); out[o + 3] = Math.round((clamp(x / n, -1, 1) * 0.5 + 0.5) * 15) * 16 + Math.round((clamp(y / n, -1, 1) * 0.5 + 0.5) * 15);
  }
  return { cols, rows, out };
}
const half = (P, W, H) => { const w = W / 2, h = H / 2, f = (a) => { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = (a[2 * y * W + 2 * x] + a[2 * y * W + 2 * x + 1] + a[(2 * y + 1) * W + 2 * x] + a[(2 * y + 1) * W + 2 * x + 1]) / 4; return o; }; return Object.fromEntries(Object.entries(P).map(([k, a]) => [k, f(a)])); };
const even = (v) => Math.ceil(v / 2 ** (LEVELS - 1)) * 2 ** (LEVELS - 1);

const [, , job, ...args] = process.argv;
if (job === 'sprite') {
  const [name, dir, from = 0, to = DIRS, show] = args, S = SHAPES[name](), [R, lo, hi] = S.box, rows = even(S.rows), cols = even(rows * CH / CW * (2 * R) / (hi - lo)), cells = []; mkdirSync(dir, { recursive: true });
  for (let d = 0; d < DIRS; d++) { if (d < +from || d >= +to) continue; let P = draw(S, cols * CW, rows * CH, d / DIRS * 2 * Math.PI), W = cols * CW, H = rows * CH; for (let l = 0; l < LEVELS; l++) { const q = letter(P, W, H, S.soft); cells.push({ cols: q.cols, rows: q.rows, data: q.out.toString('base64') }); if (l < LEVELS - 1) { P = half(P, W, H); W /= 2; H /= 2; } } }
  if (show) { for (const q of cells) { const b = Buffer.from(q.data, 'base64'); console.log(Array.from({ length: q.rows }, (_, r) => Array.from({ length: q.cols }, (_, c) => set[b[(r * q.cols + c) * 4]]).join('').trimEnd()).join('\n')); } }
  else writeFileSync(`${dir}/${name}.${from}.json`, JSON.stringify({ name, lo, hi, wide: cols * CW / CH * (hi - lo) / rows, cells }));
} else if (job === 'pack') {
  // Semua gambar huruf dalam satu tekstur selebar 2048 kotak.
  const WIDE = 2048, all = Object.keys(SHAPES).map((n) => { const parts = readdirSync(args[0]).filter((f) => f.startsWith(`${n}.`)).sort((a, b) => a.split('.')[1] - b.split('.')[1]).map((f) => JSON.parse(readFileSync(`${args[0]}/${f}`))); return { ...parts[0], cells: parts.flatMap((q) => q.cells) }; }), flat = all.flatMap((s) => s.cells).sort((a, b) => b.rows - a.rows); let x = 0, y = 0, tall = 0; for (const q of flat) { if (x + q.cols > WIDE) { x = 0; y += tall; tall = 0; } q.at = [x, y]; x += q.cols; tall = Math.max(tall, q.rows); }
  const h = y + tall, out = Buffer.alloc(WIDE * h * 4); for (const q of flat) { const b = Buffer.from(q.data, 'base64'); for (let r = 0; r < q.rows; r++) b.copy(out, ((q.at[1] + r) * WIDE + q.at[0]) * 4, r * q.cols * 4, (r + 1) * q.cols * 4); }
  const head = Buffer.from(JSON.stringify({ size: [WIDE, h], set, dirs: DIRS, levels: LEVELS, shapes: Object.fromEntries(all.map((s) => [s.name, { lo: s.lo, hi: s.hi, wide: s.wide, cells: s.cells.map((q) => [...q.at, q.cols, q.rows]) }])) })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  // Per saluran, supaya lebih rapat saat dimampatkan.
  const planes = Buffer.alloc(out.length); for (let i = 0, n = out.length / 4; i < n; i++) for (let c = 0; c < 4; c++) planes[c * n + i] = out[i * 4 + c]; const file = gzipSync(Buffer.concat([len, head, planes]), { level: 9 }); writeFileSync(here('./props/props.bin'), file); console.log(`${WIDE} x ${h}, ${Math.round(file.length / 1024)} KB`);
} else if (job === 'list') for (const name of args) { const { build } = await import(here(`./maps/${name}.scene.mjs`)), { props = [] } = build(); writeFileSync(here(`./maps/${name}.props.json`), JSON.stringify(props)); console.log(name, props.length); }
