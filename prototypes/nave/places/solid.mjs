// Tempat 3D tanpa Three.js: medan (grid tinggi) + daftar bentuk. Tabrakan dihitung dari bentuk yang sama dengan yang digambar.
const { sin, cos, floor, max, min, abs, hypot } = Math;
export const STEP = 0.75, TALL = 2.1, GIRTH = 0.45, STEEP = 1.15; // anak tangga tertinggi, tinggi dan jari-jari tokoh, lereng tercuram (naik/datar)
const h2 = (x, y) => { const n = sin(x * 127.1 + y * 311.7) * 43758.5453; return n - floor(n); };
export const vn = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
export const ridge = (x, z) => { let s = 0, a = 0.5; for (let i = 0, k = 1; i < 5; i++, k *= 2.07, a *= 0.5) s += a * (1 - abs(vn(x * k + i * 17, z * k + 5) * 2 - 1)); return s; };
export const ss = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Matriks putar 3×3 (kolom), urutan XYZ seperti Euler bawaan Three.js. */
export function turn([x, y, z]) {
  const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z);
  return [c * e, a * f + b * e * d, b * f - a * e * d, -c * f, a * e - b * f * d, b * e + a * f * d, d, -b * c, a * c];
}
/** Medan: grid (n+1)² titik berjarak `step`, berpusat di 0. Tiap petak dibelah dari (x, z+1) ke (x+1, z), sama dengan PlaneGeometry. */
export function terrain(size, step, f) {
  const n = Math.round(size / step), data = new Float32Array((n + 1) ** 2), half = size / 2;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) data[j * (n + 1) + i] = f(i * step - half, j * step - half);
  const at = (x, z) => {
    const u = max(0, min(n - 1e-4, (x + half) / step)), v = max(0, min(n - 1e-4, (z + half) / step)), i = floor(u), j = floor(v), a = u - i, b = v - j, k = j * (n + 1) + i, h10 = data[k + 1], h01 = data[k + n + 1];
    return a + b <= 1 ? data[k] + (h10 - data[k]) * a + (h01 - data[k]) * b : data[k + n + 2] + (h01 - data[k + n + 2]) * (1 - a) + (h10 - data[k + n + 2]) * (1 - b);
  };
  return { size, step, n, data, at };
}
/**
 * Kumpulan bentuk. box(bahan, x, y, z, lebar, tinggi, dalam, { rot, tone, ghost }); round(bahan, x, y, z, r atas, r bawah, tinggi, sisi, {…}).
 * ghost = hanya digambar, tidak menghalangi. Angka y = titik tengah.
 */
export function shapes(seed) {
  const parts = [], rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const put = (kind, mat, p, s, o = {}) => { const q = { kind, mat, p, s, rot: o.rot ?? [0, 0, 0], tone: o.tone ?? 1, ghost: !!o.ghost, sides: o.sides ?? 0, top: o.top ?? 1 }; parts.push(q); return q; };
  return { parts, rnd, box: (mat, x, y, z, w, h, d, o) => put('box', mat, [x, y, z], [w, h, d], o), round: (mat, x, y, z, r1, r0, h, sides, o) => put('round', mat, [x, y, z], [r0 * 2, h, r0 * 2], { ...o, sides, top: r1 / r0 }) };
}
const CELL = 8;
/** Tabrakan. floor(x, z, y) = lantai tertinggi yang bisa diinjak dari ketinggian y. move(p, dx, dz) = langkah bebas, meluncur di sisi benda dan lereng. */
export function solid(land, parts, reach = land.size / 2 - 4) {
  const cells = new Map(), key = (i, j) => i * 4096 + j;
  for (const q of parts) if (!q.ghost) {
    q.m = turn(q.rot); const e = [0, 2].map((r) => abs(q.m[r]) * q.s[0] / 2 + abs(q.m[3 + r]) * q.s[1] / 2 + abs(q.m[6 + r]) * q.s[2] / 2 + GIRTH);
    for (let i = floor((q.p[0] - e[0]) / CELL); i <= floor((q.p[0] + e[0]) / CELL); i++) for (let j = floor((q.p[2] - e[1]) / CELL); j <= floor((q.p[2] + e[1]) / CELL); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
  }
  /** Selang tinggi [bawah, atas] tempat garis tegak di (x, z) menembus kotak yang dilebarkan r, atau null. */
  const pierce = (q, x, z, r) => {
    const m = q.m, dx = x - q.p[0], dz = z - q.p[2]; let lo = -1e9, hi = 1e9;
    for (let a = 0; a < 3; a++) { const o = m[a * 3] * dx + m[a * 3 + 2] * dz, d = m[a * 3 + 1], h = q.s[a] / 2 + r * hypot(m[a * 3], m[a * 3 + 2]); if (abs(d) < 1e-5) { if (abs(o) > h) return null; } else { const t0 = (-h - o) / d, t1 = (h - o) / d; lo = max(lo, min(t0, t1)); hi = min(hi, max(t0, t1)); } }
    return lo < hi ? [lo + q.p[1], hi + q.p[1]] : null;
  };
  const near = (x, z) => cells.get(key(floor(x / CELL), floor(z / CELL))) ?? [];
  const floorOf = (x, z, y) => { let best = land.at(x, z); for (const q of near(x, z)) { const s = pierce(q, x, z, 0.1); if (s && s[1] <= y + STEP && s[1] > best) best = s[1]; } return best; };
  const free = (x, z, y) => { if (abs(x) > reach || abs(z) > reach || land.at(x, z) > y + STEP) return false; for (const q of near(x, z)) { const s = pierce(q, x, z, GIRTH); if (s && s[1] > y + STEP && s[0] < y + TALL) return false; } return true; };
  const can = (p, x, z) => {
    if (!free(x, z, p.y)) return null; const y = floorOf(x, z, p.y), d = hypot(x - p.x, z - p.z);
    if (y - p.y > max(d * STEEP, 0) && floorOf(x, z, p.y) === land.at(x, z)) return null; // lereng terlalu curam
    if (p.y - y > 1.6) return null; // tidak melompat ke jurang
    return { x, z, y };
  };
  const move = (p, dx, dz) => {
    let q = { x: p.x, y: p.y ?? floorOf(p.x, p.z, 1e3), z: p.z }; const n = max(1, Math.ceil(hypot(dx, dz) / 0.2)), ux = dx / n, uz = dz / n;
    for (let i = 0; i < n; i++) { let next = can(q, q.x + ux, q.z + uz); for (const a of [0.5, -0.5, 1, -1, 1.4, -1.4]) { if (next) break; const c = cos(a), s = sin(a), k = c; next = can(q, q.x + (ux * c - uz * s) * k, q.z + (ux * s + uz * c) * k); } if (!next) break; q = next; }
    return q;
  };
  /** Jarak bebas dari `a` ke arah satuan `d` (untuk kamera, supaya tidak masuk tembok atau tanah). */
  const ray = (a, d, far) => { for (let t = 0.4; t < far; t += 0.4) { const x = a[0] + d[0] * t, y = a[1] + d[1] * t, z = a[2] + d[2] * t; if (y < land.at(x, z) + 0.3) return t - 0.4; for (const q of near(x, z)) { const s = pierce(q, x, z, 0.2); if (s && y > s[0] - 0.2 && y < s[1] + 0.2) return t - 0.4; } } return far; };
  return { floor: floorOf, free, move, ray };
}
