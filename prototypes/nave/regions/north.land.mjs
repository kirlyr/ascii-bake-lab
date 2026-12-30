// Wilayah utara, tanpa Three.js: bentuk medan dan jalur yang bisa diinjak. Dipakai north.scene.mjs (bake) dan north.region.mjs (runtime). Koordinat = milik tiap peta.
const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
export const ridge = (x, z) => { let s = 0, a = 0.5; for (let i = 0, k = 1; i < 5; i++, k *= 2.07, a *= 0.5) s += a * (1 - Math.abs(vn(x * k + i * 17, z * k + 5) * 2 - 1)); return s; };
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Petak = [x0, z0, x1, z1, tinggi(x, z)].
const pad = (x0, z0, x1, z1, y) => [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), typeof y === 'function' ? y : () => y];
const inside = ([x0, z0, x1, z1], x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

// --- The Frost Steps
export const RISE = 6, DEEP = 13, FACE = 4, TOP = 5, RUN = 9.2; // tinggi, kedalaman, z muka undakan pertama, jumlah undakan, panjang tangga kecil
export const STAIRS = [[-15, 1], [13, -1], [-10, 1], [11, -1], [-4, 1]]; // [x kaki tangga kecil, arah naik] tiap undakan
export const meadow = (x, z) => (vn(x * 0.13, z * 0.13) - 0.5) * 1.1 * ss(1.5, 6, Math.abs(x + 15 - Math.max(0, z - 8) * 0.25)) - 0.1;
/** Bagian undakan i yang harus utuh: dari ujung tangga sampai kaki tangga berikutnya. */
export function terrace(i) {
  const [sx, q] = STAIRS[i], tx = sx + q * (RUN + 0.7), [nx, nq] = STAIRS[i + 1] ?? [0, 0], foot = nx - nq * 3.2, xs = [tx, nx, foot];
  return { sx, q, tx, nx, nq, foot, face: FACE - DEEP * i, top: RISE * (i + 1), lo: Math.min(...xs) - 2, hi: Math.max(...xs) + 2 };
}
const stepsPads = [pad(-24, 6.4, 13, 34, meadow), pad(-19, 4.3, -15, 7, meadow)];
for (let i = 0; i < TOP; i++) {
  const { sx, q, nx, foot, face, top, lo, hi } = terrace(i), last = i === TOP - 1;
  stepsPads.push(pad(sx, face + 0.2, sx + q * RUN, face + 1.95, (x) => RISE * i + clamp(((x - sx) * q) / RUN, 0, 1) * RISE), pad(sx + q * RUN, face - 1, sx + q * (RUN + 1.35), face + 1.95, top), pad(lo, face - 10.6, hi, face - 0.45, top));
  if (last) stepsPads.push(pad(-5.6, -68, 5.6, face - 10.6, top)); else stepsPads.push(pad(nx, face - 12.75, foot, face - 10.5, top));
}
// --- The Broken Span
const mid = (z) => 1 + Math.sin(z * 0.06 + 0.4) * 5 * ss(4, -30, z), wide = (z) => 25 - ss(-8, -70, z) * 11;
/** Jalur ke utara di tepi timur jurang, z negatif. */
export const ledge = (z) => 41 - Math.sin(clamp((-4 - z) / 2, 0, 40) * 0.12) * 5;
const gorge = (x, z) => { const d = Math.abs(x - mid(z)) + (ridge(x * 0.03 + 5, z * 0.1) - 0.6) * 12 * ss(-6, -20, z), e = ss(wide(z) - 5, wide(z) + 5 + ridge(x * 0.05, z * 0.07) * 3, d), far = ss(-8, -60, z); return -52 + e * 52 + e * far * (ridge(x * 0.055 + 2, z * 0.05) * 34 - 3) * ss(20, 60, d + 14) + e * (vn(x * 0.2, z * 0.2) - 0.5) * 1.2 * ss(4, 9, Math.abs(z)) + (1 - e) * far * 14; };
const climb = (z) => ss(-4, -52, z) * 9; // jalurnya naik rata, medan di sekitarnya dipotong mengikuti
export const gorgeGround = (x, z) => { const k = z < -2 ? ss(7.5, 3.2, Math.abs(x - ledge(z))) * ss(-2, -5, z) : 0, g = gorge(x, z); return g + (climb(z) - g) * k; };
export const ROPE = [-8.6, 13.2], sag = (t) => -0.1 - Math.sin(t * Math.PI) * 1.9;
const spanPads = [pad(-60, 2.5, -31.5, 34, (x, z) => gorgeGround(x, z)), pad(-46, -2.9, -8.6, 3, 0.03), pad(-9.2, 0.8, 13.8, 2.4, (x) => sag(clamp((x - ROPE[0]) / (ROPE[1] - ROPE[0]), 0, 1)) + 0.07), pad(13.2, -3.1, 44, 3, 0.03)];
for (let z = -3; z > -56; z -= 1) spanPads.push(pad(ledge(z - 0.5) - 2.6, z - 1.02, ledge(z - 0.5) + 2.6, z + 0.02, (_, q) => climb(q) + 0.2));
// --- Stillbell Peak
export const TZ = -30, lane = (z) => (z - TZ) * -0.176; // garis cahaya dari celah menara (arah bulan di bake.mjs)
export const plateau = (x, z) => { const d = Math.abs(x - lane(z)); return (vn(x * 0.1, z * 0.1) - 0.5) * 1.8 * ss(2.5, 9, d) + ss(16, 70, Math.abs(x)) * (4 + vn(x * 0.05, z * 0.05) * 9) - ss(-46, -70, z) * 30 * ss(20, 60, Math.abs(x) + 30); };
export const STOOP = 0.7; // tangga di kaki celah
const stoop = (_, z) => clamp(Math.ceil((-15.2 - z) / 1.1), 0, 6) * 0.3 - 0.1;
const peakPads = [pad(-46, -16.7, 54, 56, (x, z) => plateau(x, z) + 0.05), pad(STOOP - 3, -22.4, STOOP + 3, -15, stoop)];

/** Tempat berdiri: tinggi lantai, atau null kalau tidak bisa diinjak. */
export const floorAt = (pads, x, z, y) => { let best = null; for (const p of pads) if (inside(p, x, z)) { const h = p[4](x, z); if (best === null || Math.abs(h - y) < Math.abs(best - y)) best = h; } return best; };
/** Langkah dari `from` ke `p` ({x, z}); terhalang tepi dan beda tinggi, meluncur di sepanjang sisinya. */
export function step(pads, p, from) {
  const y = floorAt(pads, from.x, from.z, from.y ?? 0), ok = (x, z) => { const h = floorAt(pads, x, z, y); return h !== null && Math.abs(h - y) < 0.75; };
  if (y === null) return p;
  // Langkah panjang (tombol percepat) dipecah supaya tidak melompati tepi.
  const n = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.z - from.z) / 0.25)); if (n > 1) { let q = { ...from, y }; for (let i = 0; i < n; i++) { const s = step(pads, { x: q.x + (p.x - from.x) / n, z: q.z + (p.z - from.z) / n }, q); if (s.x === q.x && s.z === q.z) break; q = { x: s.x, z: s.z, y: floorAt(pads, s.x, s.z, q.y) }; } p.x = q.x; p.z = q.z; return p; }
  if (ok(p.x, p.z)) return p; if (ok(p.x, from.z)) { p.z = from.z; return p; } if (ok(from.x, p.z)) { p.x = from.x; return p; }
  p.x = from.x; p.z = from.z; return p;
}
// Tepi peta: south = datang dari selatan, north = ke peta berikutnya. at = letak masuk.
export const WALK = {
  steps: { pads: stepsPads, south: 27, north: -66, at: { south: [-11.2, 26], north: [0, -65] } },
  span: { pads: spanPads, south: 32, north: -52, at: { south: [-48, 31], north: [ledge(-51), -51] } },
  peak: { pads: peakPads, south: 52, at: { south: [lane(51), 51] } },
};
