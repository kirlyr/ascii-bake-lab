// Binatang roh yang ditunggangi: bentuk disusun ulang tiap gambar dari titik-titik sendi, jadi badan, leher, kaki, dan ekor melentur mulus. Menghadap +z.
// Format titik sama dengan creatures.mjs; bagian 6 = huruf yang lepas. Warna: 0 badan, 1 emas/pucat, 2 gelap/surai, 3 kain pelana, 5 pinggiran yang menyala.
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t), fract = (v) => v - Math.floor(v);
const turn = (p, [cy, cz], a, yaw = 0) => { let y = p[1] - cy, z = p[2] - cz, x = p[0]; const c = Math.cos(a), s = Math.sin(a); [y, z] = [y * c - z * s, z * c + y * s]; if (yaw) { const d = Math.cos(yaw), e = Math.sin(yaw); [x, z] = [x * d + z * e, z * d - x * e]; } return [x, y + cy, z + cz, ...p.slice(3)]; };
// Langkah per laju: [laju, lama satu putaran (dtk), bagian menapak, angkat kaki, geseran fase kaki [belakang kiri, depan kiri, belakang kanan, depan kanan], lentur punggung, pantulan, angguk]
const PACE = [[2.8, 1.02, 0.64, 0.22, [0, 0.25, 0.5, 0.75], 0.02, 0.025, 0.07], [6, 0.72, 0.46, 0.34, [0, 0.5, 0.5, 1], 0.05, 0.07, 0.03], [11.5, 0.56, 0.32, 0.56, [0, 0.5, 0.12, 0.62], 0.24, 0.13, 0.12]];
function paceAt(v) { const i = v < PACE[1][0] ? 0 : 1, a = PACE[i], b = PACE[i + 1], t = ease(clamp((v - a[0]) / (b[0] - a[0]))); return a.map((q, k) => (k === 4 ? q.map((w, j) => mix(w, b[4][j], t)) : mix(q, b[k], t))); }
export const newPose = () => ({ t: 0, v: 0, clock: 0, look: 0, dip: 0, bend: 0 });
/** Majukan langkah. v = laju sekarang; floor(x, z) = beda tinggi tanah di bawah telapak (koordinat binatang). */
export function stride(s, v, dt) { s.clock += dt; s.v = v; s.t += (dt / paceAt(v)[1]) * Math.sqrt(clamp(v / 1.2)); return s; }
const FORM = {
  blackstag: { leg: 1, tone: { body: 0, leg: 2, sock: 1, hoof: 2, mane: 1, tail: 1, hair: 1 }, neck: 0, flat: 0.82, seat: 2.34 },
  unicorn: { leg: 0.9, tone: { body: 0, leg: 0, sock: 5, hoof: 2, mane: 2, tail: 2, hair: 5 }, neck: 0.12, flat: 0.9, seat: 2.14 },
};
export const SEAT = Object.fromEntries(Object.entries(FORM).map(([k, f]) => [k, f.seat]));
const ROUND = [0, TAU], OUT = new Float32Array(27 * 6000), RING = new Float32Array(3 * 16 * 16), COS = new Float32Array(16), SIN = new Float32Array(16);
/** Titik-titik binatang `name` pada pose s. Hasilnya dipakai ulang oleh panggilan berikutnya. */
export function steed(name, s) {
  const F = FORM[name], stag = name === 'blackstag', T = F.tone, O = [0, 0, 0]; let o = 0;
  const v = (x, y, z, tone, part = 0, pivot = O, k = 0) => { OUT[o] = x; OUT[o + 1] = y; OUT[o + 2] = z; OUT[o + 3] = pivot[0]; OUT[o + 4] = pivot[1]; OUT[o + 5] = pivot[2]; OUT[o + 6] = k; OUT[o + 7] = part; OUT[o + 8] = tone; o += 9; };
  /** Tabung melalui titik [x, y, z, jari-jari, lebar terhadap tinggi]; N sisi. Tanpa array baru, karena dipanggil ratusan kali per gambar. */
  const tube = (pts, { tone = 0, N = 10, flat = 1, arc = ROUND } = {}) => {
    const row = (N + 1) * 3, last = pts.length - 1, [a0, a1] = arc;
    for (let j = 0; j <= N; j++) { const w = a0 + (j / N) * (a1 - a0); COS[j] = Math.cos(w); SIN[j] = Math.sin(w); }
    for (let i = 0; i <= last; i++) {
      const p = pts[i], a = pts[i ? i - 1 : 0], b = pts[i < last ? i + 1 : last], r = p[3], f = p[4] ?? flat; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let ex = 1 - tx * tx, ey = -tx * ty, ez = -tx * tz; const m = Math.hypot(ex, ey, ez) || 1; ex /= m; ey /= m; ez /= m; const ux = ty * ez - tz * ey, uy = tz * ex - tx * ez, uz = tx * ey - ty * ex;
      for (let j = 0, q = i * row; j <= N; j++, q += 3) { const c = COS[j] * r * f, n = SIN[j] * r; RING[q] = p[0] + ex * c + ux * n; RING[q + 1] = p[1] + ey * c + uy * n; RING[q + 2] = p[2] + ez * c + uz * n; }
    }
    const put = (q, t) => v(RING[q], RING[q + 1], RING[q + 2], t);
    for (let i = 1; i <= last; i++) { const t = typeof tone === 'number' ? tone : tone[i - 1]; for (let j = 0; j < N; j++) { const a = (i - 1) * row + j * 3, d = i * row + j * 3; put(a, t); put(a + 3, t); put(d + 3, t); put(a, t); put(d + 3, t); put(d, t); } }
  };
  const both = (f) => { f(1); f(-1); }, P = paceAt(s.v), go = clamp(s.v / 2), fast = clamp((s.v - 6) / 5), t = s.t, C = s.clock, floor = s.floor ?? (() => 0);
  const wave = (at, n = 1) => Math.cos(TAU * (t - at) * n), breath = Math.sin(C * 1.7) * (1 - go), K = F.leg;
  // --- Badan: punggung melentur, lalu seluruhnya miring dan memantul.
  const bob = (mix(wave(0.1, 2), wave(0.97), fast) * P[6]) * go - 0.05 * fast, lean = -wave(0.2) * 0.085 * fast * go + (s.tilt ?? 0), hips = -wave(0.97) * P[5] * go * (fast > 0 ? 1 : 0.4), chest = wave(0.97) * P[5] * 0.35 * go, sway = Math.sin(TAU * t) * 0.03 * go * (1 - fast);
  const up = (y) => y * K, MID = [up(1.92), 0], B = (p) => { let q = [p[0], up(p[1]), ...p.slice(2)]; if (q[2] < 0) q = turn(q, MID, hips * ease(clamp(-q[2] / 0.9))); else q = turn(q, MID, chest * ease(clamp(q[2] / 0.8))); q = turn(q, MID, lean); q[0] += sway * (q[2] < 0 ? 1 : -0.6) + s.bend * q[2] * Math.abs(q[2]) * 0.16; q[1] += bob; return q; };
  const fat = 1 + breath * 0.012;
  tube([[0, 2.06, -1.1, 0.08], [0, 2.02, -1.0, 0.25], [0, 1.96, -0.82, 0.37], [0, 1.93, -0.58, 0.40], [0, 1.93, -0.28, 0.365], [0, 1.9, 0, 0.385 * fat], [0, 1.88, 0.28, 0.43 * fat], [0, 1.9, 0.52, 0.45 * fat], [0, 1.96, 0.74, 0.39], [0, 2.0, 0.92, 0.26], [0, 2.0, 1.02, 0.1]].map(B), { flat: F.flat, tone: 0 });
  tube([[0, 2.2, 0.28, 0.12], [0, 2.28, 0.5, 0.17], [0, 2.26, 0.74, 0.15]].map(B), { flat: 0.8, tone: 0 }); // gumba
  // --- Leher dan kepala: tiga sendi; `dip` merunduk, `look` menoleh.
  const J = [[up(1.98), 0.72], [up(2.3), 0.98], [up(2.62), 1.17], [up(2.84), 1.3]], nod = mix(wave(0.3, 2), -wave(0.2), fast) * P[7] * go, drop = (stag ? 0.3 : 0.42) * fast + 0.1 * go + s.dip, A = [drop * 0.55 - lean * 0.6 + nod * 0.5 + F.neck, drop * 0.25 + nod * 0.3, -drop * 0.12 + breath * 0.02, -drop * 0.45 - nod * 0.5 + breath * 0.02 - F.neck * 0.5 + (s.nod ?? 0)], Y = [0.2, 0.25, 0.25, 0.3].map((w) => w * s.look);
  const N_ = (p, k) => { let q = [p[0], up(p[1]), ...p.slice(2)]; for (let j = Math.floor(k); j >= 0; j--) { const w = j === Math.floor(k) ? k - j || 1 : 1; q = turn(q, J[j], A[j] * w, Y[j] * w); } const root = B([0, 1.98, 0.72]); let r = turn(q, J[0], lean + chest * 0.6); r[0] += root[0]; r[1] += root[1] - J[0][0]; r[2] += root[2] - J[0][1]; return r; };
  const neckTone = stag ? [1, 1, 1, 0, 0] : 0, thick = stag ? 1.12 : 1;
  tube([N_([0, 1.9, 0.56, 0.38 * thick], 0), N_([0, 2.1, 0.82, 0.335 * thick], 0.6), N_([0, 2.32, 0.99, 0.275 * thick], 1), N_([0, 2.52, 1.12, 0.225 * thick], 1.6), N_([0, 2.7, 1.2, 0.18], 2), N_([0, 2.86, 1.25, 0.14], 3)], { flat: 0.72, tone: neckTone });
  const H = (p) => N_(p, 3);
  tube([[0, 2.84, 1.16, 0.1], [0, 2.87, 1.26, 0.165], [0, 2.84, 1.4, 0.175], [0, 2.76, 1.56, 0.14], [0, 2.67, 1.72, 0.108], [0, 2.59, 1.86, 0.1], [0, 2.55, 1.93, 0.05]].map(H), { flat: 0.74, tone: stag ? [0, 0, 0, 0, 2, 2] : [0, 0, 0, 0, 1, 1] }); tube([[0, 2.72, 1.3, 0.1], [0, 2.63, 1.5, 0.085], [0, 2.53, 1.78, 0.055]].map(H), { flat: 0.7, N: 8 }); // rahang
  const flick = (q) => (fract(C * 0.23 + q * 0.2) < 0.06 ? 0.16 : 0); both((q) => tube([[q * 0.11, 2.92, 1.22, 0.05], [q * (stag ? 0.27 : 0.14), 3.0 + flick(q) * 0.3, 1.14 - fast * 0.1, 0.07], [q * (stag ? 0.42 : 0.15), stag ? 3.02 : 3.16, 1.08 - fast * 0.2 - flick(q), 0.01]].map(H), { N: 6 }));
  // Rambut: akar ikut tulang, ujungnya tertinggal oleh angin dan melambai dengan jeda.
  const wind = 0.1 + s.v * 0.045, strand = (root, len, r, i, tone, side = 0, fall = 1) => { const pts = [root]; let [x, y, z] = root; const n = 4; for (let k = 1; k <= n; k++) { const a = clamp(wind * (0.5 + k * 0.16), 0, 1.25) + Math.sin(C * (2.4 + s.v * 0.5) - k * 0.9 + i * 0.7) * (0.1 + 0.05 * go), l = len / n; y -= Math.cos(a) * l * fall; z -= Math.sin(a) * l; x += side * l * 0.45 * (1 - k / n) + Math.sin(C * 1.9 - k * 0.8 + i) * 0.015; pts.push([x, y, z, r * (1 - k / (n + 0.15)) + 0.012]); } tube([[...root.slice(0, 3), r * 0.7], ...pts.slice(1)], { tone, N: 4 }); };
  if (stag) {
    for (let i = 0; i < 8; i++) { const k = i / 7; both((q) => strand(N_([q * (0.2 - 0.06 * k), 1.92 + k * 0.62, 1.0 + k * 0.2], k * 2), 0.42 - k * 0.12, 0.1, i + q, 1, q * 0.3)); } // surai dada
    for (let i = 0; i < 9; i++) { const k = i / 8; both((q) => strand(N_([q * 0.07, 2.2 + k * 0.62, 0.62 + k * 0.48], k * 2.4), 0.48, 0.1, i * 1.3 + q, 1, q)); } // tengkuk
    for (let i = 0; i < 5; i++) both((q) => strand(B([q * 0.14, 2.28 - i * 0.02, -0.55 - i * 0.1]), 0.42, 0.085, i + q * 2, 1, q * 1.3)); // pinggul
    both((q) => { const g = (...p) => tube(p.map(([x, y, z, r]) => H([q * (0.08 + (x - 0.08) * 1.3), 2.98 + (y - 2.98) * 1.3, 1.3 + (z - 1.3) * 1.3, r * 1.1])), { tone: 1, N: 6 }); g([0.08, 2.96, 1.3, 0.06], [0.28, 3.2, 1.14, 0.065], [0.55, 3.45, 0.98, 0.062], [0.76, 3.75, 0.94, 0.055], [0.86, 4.1, 1.02, 0.045], [0.82, 4.45, 1.16, 0.012]); g([0.18, 3.08, 1.22, 0.05], [0.26, 3.2, 1.48, 0.045], [0.25, 3.45, 1.7, 0.012]); g([0.46, 3.36, 1.03, 0.05], [0.58, 3.54, 1.32, 0.04], [0.57, 3.82, 1.48, 0.012]); g([0.74, 3.7, 0.95, 0.05], [1.05, 3.92, 0.92, 0.04], [1.24, 4.2, 0.98, 0.012]); g([0.85, 4.05, 1.0, 0.045], [0.66, 4.3, 0.95, 0.035], [0.6, 4.55, 1.0, 0.012]); });
  } else {
    for (let i = 0; i < 12; i++) { const k = i / 11; both((q) => strand(N_([q * 0.05, 2.18 + k * 0.76, 0.58 + k * 0.62], k * 2.7), 0.62, 0.095, i * 1.1 + q, i % 3 === 1 ? 5 : 2, q * 0.8)); }
    strand(H([0, 3.0, 1.3]), 0.34, 0.07, 3, 2, 0.2); tube([[0, 2.96, 1.4, 0.062], [0, 3.24, 1.58, 0.046], [0, 3.52, 1.76, 0.03], [0, 3.82, 1.95, 0.006]].map(H), { tone: 5, N: 6 });
  }
  // --- Kaki: telapak menentukan, sendi mengikuti (IK). Kaki belakang: paha sejajar tulang telapak, seperti kaki kuda sungguhan.
  const leg = (q, hind, off) => {
    const S = P[0] === 0 ? 0 : (s.v * P[1] * P[2]) / Math.sqrt(clamp(s.v / 1.2, 1e-4)), d = P[2], p = fract(t - off), rest = hind ? -0.84 : 0.64, still = 1 - go; let z = rest, y = 0, a = 0.5;
    if (p < d) { const k = p / d; z += S * (0.5 - k); a -= 0.5 * ease(clamp((k - 0.7) / 0.3)) * go; } else { const k = (p - d) / (1 - d); z += S * (ease(k) - 0.5); y = Math.sin(Math.PI * k ** 0.85) * P[3] * (hind ? 0.85 : 1) * go; a = mix(a, a - 0.5 - 1.7 * Math.sin(Math.PI * Math.min(1, k * 1.08)) ** 0.8, go); }
    z += (hind ? 0.16 : 0.08) * fast; if (still > 0.5 && hind && q > 0) { const r = ease(clamp(Math.sin(C * 0.5) * 3)) * still; y += 0.05 * r; a -= 0.55 * r; z += 0.1 * r; } // istirahat satu kaki
    const x = q * 0.19, pas = 0.21 * K, fy = pas * 0.9 + y + floor(x, z), fx = x * (1 - 0.35 * fast), ik = (h, l1, l2, sign) => { const dy = h[1] - fy, dz = z - h[2], D = Math.min(Math.hypot(dy, dz), (l1 + l2) * 0.995), th = Math.atan2(dz, dy), al = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), a1 = th + sign * al, ky = Math.cos(a1) * l1, kz = Math.sin(a1) * l1, r = [Math.cos(th) * D - ky, Math.sin(th) * D - kz]; return [a1, Math.atan2(r[1], r[0])]; };
    const down = (p0, ang, l, xx) => [xx, p0[1] - Math.cos(ang) * l, p0[2] + Math.sin(ang) * l], r = (p0, rad, f) => [...p0, rad, f ?? 1], half = (m, n, k = 0.5) => m.map((w, i) => mix(w, n[i], k));
    let chain, fet;
    if (hind) { const h = B([q * 0.15, 1.9, -0.74]).slice(0, 3), [L1, L2, L3] = [0.6 * K, 0.7 * K, 0.64 * K], [u, w] = ik(h, L1 + L3, L2, 1), st = down(h, u, L1, q * 0.21), ho = down(st, w, L2, x); fet = down(ho, u, L3, fx); chain = [r(h, 0.33, 0.6), r(half(h, st, 0.55), 0.3, 0.62), r(st, 0.2, 0.75), r(half(st, ho), 0.135, 0.8), r(half(st, ho, 0.85), 0.085), r(ho, 0.088), r(half(ho, fet, 0.3), 0.066), r(half(ho, fet, 0.8), 0.058)]; }
    else { const sh = B([q * 0.17, 1.98, 0.66]).slice(0, 3), e = B([q * 0.19, 1.5, 0.5]).slice(0, 3); e[2] += clamp(0.24 * (z - rest), -0.25, 0.25) * go; e[1] += Math.abs(z - rest) * 0.05; const [u, w] = ik(e, 0.78 * K, 0.58 * K, 1), ca = down(e, u, 0.78 * K, x); fet = down(ca, w, 0.58 * K, fx); chain = [r(sh, 0.24, 0.6), r(half(sh, e, 0.6), 0.22, 0.65), r(e, 0.15, 0.85), r(half(e, ca, 0.45), 0.105), r(half(e, ca, 0.9), 0.075), r(ca, 0.08), r(half(ca, fet, 0.3), 0.06), r(half(ca, fet, 0.8), 0.054)]; }
    const toe = down(fet, a, pas, fx); chain.push(r(fet, 0.072), r(half(fet, toe, 0.55), 0.064), r(half(fet, toe, 0.75), 0.095), r(toe, 0.11)); tube(chain, { N: 7, tone: [0, 0, T.leg, T.leg, T.leg, T.leg, T.leg, T.sock, T.sock, T.hoof, T.hoof] });
    for (let i = 0; i < 4; i++) strand([fet[0] + Math.cos(i * 1.6) * 0.05, fet[1] + 0.06, fet[2] - 0.03 + Math.sin(i * 1.6) * 0.04], 0.2, 0.055, i + off * 9, T.sock, Math.cos(i * 1.6) * 0.7); (s.feet ??= {})[`${hind ? 'h' : 'f'}${q}`] = { down: p < d, x: toe[0], y: toe[1], z: toe[2] }; return fet;
  };
  const [lh, lf, rh, rf] = P[4], feet = [leg(1, true, lh), leg(1, false, lf), leg(-1, true, rh), leg(-1, false, rf)];
  // --- Ekor: rantai yang tertinggal.
  const tail = B([0, 2.08, -1.04]); for (let i = 0; i < (stag ? 4 : 9); i++) { const w = (i - (stag ? 1.5 : 4)) / 4, len = stag ? 0.85 : 1.75 - Math.abs(w) * 0.3, n = 6, pts = [[tail[0], tail[1], tail[2], 0.07]]; let [x, y, z] = tail; for (let k = 1; k <= n; k++) { const a = clamp(0.95 - k * 0.14 * (1 - fast * 0.8) + fast * 0.35 + Math.sin(C * (1.6 + s.v * 0.45) - k * 0.75 + i * 0.4) * 0.17, 0.05, 1.5), l = len / n; y -= Math.cos(a) * l; z -= Math.sin(a) * l; x += w * 0.075 + Math.sin(C * 1.5 - k * 0.55 + i * 0.3) * 0.04; pts.push([x, y, z, (0.1 * Math.sin(Math.PI * clamp(k / n * 0.9 + 0.1))) + 0.012]); } tube(pts, { tone: i % 3 === 1 ? T.hair : T.tail, N: 4 }); }
  // --- Kain pelana ikut punggung.
  const cloth = (a, b, grow, tone) => tube([a, (a + b) / 2, b].map((z) => B([0, 1.9, z, (mix(0.375, 0.43, clamp((z + 0.5) / 0.9)) + grow)])), { tone, flat: F.flat + 0.02, arc: [0.04 * -Math.PI, 1.04 * Math.PI] }); cloth(-0.5, 0.34, 0.05, 3); cloth(-0.55, -0.48, 0.07, 5); cloth(0.32, 0.39, 0.07, 5);
  const saddle = B([0, F.seat / K, -0.06]); s.saddle = [saddle[0], saddle[1], saddle[2] + 0.06]; s.tiltNow = lean;
  // --- Huruf yang lepas dari kuku, surai, dan ekor.
  const from = [...feet, ...feet, [0, 1.6, -1.6], N_([0.2, 2.5, 0.8], 1.5), N_([-0.2, 2.5, 0.8], 1.5)]; for (let i = 0; i < 99; i++) { const q = from[i % from.length], h = (k) => fract(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453), c = [q[0] + (h(1) - 0.5) * 0.3, q[1] + (h(2) - 0.5) * 0.3, q[2] + (h(3) - 0.5) * 0.4], w = 0.04 + 0.05 * h(4); v(-w, -w, 0, 1, 6, c, h(5)); v(w, -w, 0, 1, 6, c, h(5)); v(0, w, 0, 1, 6, c, h(5)); }
  return OUT.subarray(0, o);
}
