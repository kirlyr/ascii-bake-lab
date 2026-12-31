// The Buried Reach, dunia terbuka: tinggi pasir (x timur, z selatan, titik tengah wilayah 0,0). Tanpa Three.js; dipakai bentuk dan pijakan.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const RADIUS = 110; // di luar ini tinggi tanah 0, jadi menyambung dari arah mana pun
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
/** Bukit bertepi tajam: landai di sisi angin (timur), curam di sisi barat. */
function ridge(x, z, kx, kz, w, o) {
  const p = x * kx + z * kz + w * noise(x * 0.018 + o, z * 0.022 + o), t = p - Math.floor(p);
  return (t < 0.64 ? smooth(0, 0.64, t) : 1 - smooth(0.64, 1, t)) * smooth(0.18, 0.75, noise(x * 0.026 + o + 9, z * 0.026));
}
/** Tempat yang digali atau dipijak orang: pasirnya hampir rata. [x, z, jari-jari x, jari-jari z] */
const FLAT = [[-14, 4, 34, 15], [27, -6, 17, 12], [-4, -29, 26, 10]];
export function height(x, z) {
  const r = Math.hypot(x, z), rim = 1 - smooth(70, RADIUS, r); if (rim <= 0) return 0;
  let calm = 1; for (const [cx, cz, rx, rz] of FLAT) calm = Math.min(calm, mix(0.06, 1, smooth(0.65, 1.5, Math.hypot((x - cx) / rx, (z - cz) / rz))));
  const dune = 4.7 * ridge(x, z, 0.03, 0.012, 1.3, 3) + 1.5 * ridge(x, z, 0.022, -0.055, 0.9, 40);
  // Pasir menumpuk di sisi timur bangunan besar; lekukan = parit galian di depan jendela dan di depan wajah.
  const pile = 2.9 * bump(x, z, 9, -36, 9, 9) + 3 * bump(x, z, -30, -30, 12, 7) + 2.6 * bump(x, z, 44, -28, 11, 9) + 4.2 * bump(x, z, -60, -36, 12, 12) + 1.9 * bump(x, z, 36, -31, 9, 8) + 2.6 * bump(x, z, 70, 27, 11, 8);
  const pit = 1.5 * bump(x, z, -18, -6, 12, 4.5) + 1.1 * bump(x, z, 27, -7, 7, 4);
  return rim * (0.5 + dune * calm + pile - pit + 0.35 * noise(x * 0.12, z * 0.12));
}
