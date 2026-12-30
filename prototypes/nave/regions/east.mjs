// Tinggi pasir rute timur, dipakai bersama oleh east.region.mjs (pijakan) dan east.scene.mjs (bentuk). Tanpa Three.js.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

/** Bukit pasir dengan punggung tajam. Kameranya ortografik, jadi bukit di kejauhan dibuat makin kecil dan rapat supaya terasa jauh. */
function dune(x, z, amp) {
  const far = Math.max(0, -z), s = 1 / (1 + far * 0.045), X = x * (1 + far * 0.03), Z = z - 0.0225 * far * far;
  const wave = (kx, kz, w, o) => { const p = X * kx + Z * kz + w * noise(X * 0.035 + o, Z * 0.05 + o), t = p - Math.floor(p); return (t < 0.7 ? smooth(0, 0.7, t) : 1 - smooth(0.7, 1, t)) * (0.35 + 0.95 * noise(X * 0.05 + o + 9, Z * 0.06)); };
  return amp * s * (wave(0.022, 0.062, 1.5, 3) + 0.35 * wave(-0.05, 0.13, 1.1, 40));
}

const rise = (x) => 19 * smooth(-6, 66, x);
const chronicle = (x, z) => {
    const e = smooth(-46, 34, x), wall = rise(x) * smooth(-6, -21, z) * (z < -30 ? 0.75 : 1), open = smooth(3.4, 7.5, Math.abs(z - 11));
    const drift = smooth(0.5, 0.68, noise(x * 0.09 + 5, z * 0.16) + 0.42 * smooth(8, 66, x)) * 0.55 * smooth(-14, 14, x); // lidah pasir di atas jalan
    return -0.12 + wall + dune(x, z, 3.4 * e) * mix(0.03, 1, open) * (z > 11 ? 0.45 : 1) + 0.5 * noise(x * 0.2, z * 0.3) * open + drift * (1 - open);
  };
/** Pasir landai di daerah yang bisa dijalani, supaya bukit di depan tidak menutupi tokoh; bukit penuh baru di belakangnya. */
const calm = (z, low, a, b) => (z > 11 ? mix(low, 0.3, smooth(26, 48, z)) : mix(low, 1, smooth(a, b, z)));
/** Tinggi pasir tiap peta (koordinat area). */
export const HEIGHT = {
  chronicle,
  drift: (x, z) => dune(x, z, 7.5) * calm(z, 0.14, 4, -13) + 3.6 * bump(x, z, -6, -22, 15, 7) + 0.35 * noise(x * 0.12, z * 0.2),
  reach: (x, z) => dune(x, z, 5.6) * calm(z, 0.14, 4, -13) * (1 - 0.85 * bump(x, z, -18, -4, 15, 11)) + 5 * bump(x, z, -10, -36, 26, 9) + 2.4 * bump(x, z, 28, -15, 14, 7) + 3 * bump(x, z, 2, -17, 7, 8) + 0.3 * noise(x * 0.14, z * 0.2),
};
