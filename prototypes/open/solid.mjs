// Lantai, tabrakan, dan sinar terhadap kotak yang boleh miring ke segala arah (header mesh: `solid`).
import { ROSE } from './maps/nave.map.mjs';
const BIN = 8, BODY = 2.1, RAD = 0.32; export const STEP = 0.7;
/** Tabrakan seluruh dunia. past(x, z) > 0 = di luar batas dunia. at(x, z) = data area di titik itu ({ drop, water }). add() menambah benda satu area, titik asalnya di (ox, oz). */
export function solids(land, at, past) {
  const all = [], bins = new Map();
  const add = (list, [ox, oz]) => { const fresh = list.map((v) => { v = [...v]; v[0] += ox; v[2] += oz; const h = v.slice(3, 6), r = v.slice(6, 15), e = [0, 1, 2].map((i) => Math.abs(r[i * 3]) * h[0] + Math.abs(r[i * 3 + 1]) * h[1] + Math.abs(r[i * 3 + 2]) * h[2]); return { c: v.slice(0, 3), h, r, e, open: v[15] === 1, ghost: v[15] === 2, far: e[0] + e[1] + e[2] }; });
  for (const b of fresh) all.push(b);
  for (const b of fresh) for (let i = Math.floor((b.c[0] - b.e[0] - 1) / BIN); i <= Math.floor((b.c[0] + b.e[0] + 1) / BIN); i++) for (let j = Math.floor((b.c[2] - b.e[2] - 1) / BIN); j <= Math.floor((b.c[2] + b.e[2] + 1) / BIN); j++) { const k = i * 4096 + j; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(b); } };
  const near = (x, z) => bins.get(Math.floor(x / BIN) * 4096 + Math.floor(z / BIN)) ?? [];
  /** Potongan garis o + d·t dengan kotak (dilebarkan `grow`), atau null. */
  const cut = ({ c, h, r }, o, d, grow, t0 = -1e9, t1 = 1e9) => {
    let face = 0; // sumbu sisi tempat garis keluar
    for (let i = 0; i < 3; i++) { const s = (o[0] - c[0]) * r[i] + (o[1] - c[1]) * r[3 + i] + (o[2] - c[2]) * r[6 + i], v = d[0] * r[i] + d[1] * r[3 + i] + d[2] * r[6 + i], q = h[i] + grow; if (Math.abs(v) < 1e-7) { if (Math.abs(s) > q) return null; continue; } const a = (-q - s) / v, b = (q - s) / v; t0 = Math.max(t0, Math.min(a, b)); const far = Math.max(a, b); if (far < t1) { t1 = far; face = i; } if (t0 > t1) return null; }
    return [t0, t1, face];
  };
  const UP = [0, 1, 0];
  /** Lantai tertinggi yang bisa diinjak dari ketinggian kaki y. */
  const ground = (x, z, y) => { let g = land(x, z); for (const b of near(x, z)) { if (b.open) continue; const k = cut(b, [x, 0, z], UP, 0.02); if (k && Math.abs(b.r[3 + k[2]]) > 0.6 /* sisi curam bukan lantai */ && k[1] - 0.02 > g && k[1] - 0.02 <= y + STEP) g = k[1] - 0.02; } return g; };
  const wall = (x, z, y) => near(x, z).some((b) => { if (b.open) return Math.abs(z - b.c[2]) < b.h[2] + RAD && Math.abs(x) < b.h[0] && y < 60; const k = cut(b, [x, 0, z], UP, RAD); return k && k[0] < y + BODY && k[1] - RAD > y + STEP && k[1] - k[0] > 0.05; });
  /** Ada atap di atas titik ini, paling tinggi `high` unit di atas kaki? */
  const covered = (x, z, y, high = 1e9) => near(x, z).some((b) => { if (b.open || b.ghost) return false; const k = cut(b, [x, 0, z], UP, 0); return k && k[1] > y + 0.4 && k[0] < y + high; });
  const walkable = (x, z, y, from) => {
    const map = at(x, z); if (past(x, z) > 0 && past(x, z) > past(from.x, from.z)) return false; const g = ground(x, z, y); if ((wall(x, z, y) || wall(x, z, g)) && !wall(from.x, from.z, y)) return false; // diperiksa juga di tinggi pijakan baru
    const d = Math.hypot(x - from.x, z - from.z), was = ground(from.x, from.z, y); return y - g < (map.drop ?? 3) && (Math.abs(g - land(x, z)) + Math.abs(was - land(from.x, from.z)) < 0.01 ? Math.abs(g - was) <= d * 1.15 + 1e-4 : g - was < STEP + 0.05) && !(g < (map.water ?? -1e9) - 0.75 && g < was);
  };
  const deep = (x, z, y) => y < (at(x, z).water ?? -1e9) - 0.75;
  /** Aturan tokoh: lereng apa pun boleh (lajunya diatur moves.mjs) dan tepi tinggi boleh dilewati. careful = tidak turun dari tepi, untuk jalan ke titik yang diklik. */
  const bold = (x, z, y, from) => {
    if (past(x, z) > 0 && past(x, z) > past(from.x, from.z)) return false; const g = ground(x, z, y);
    return !((wall(x, z, y) || (y - g < STEP && wall(x, z, g) /* lebih rendah dari itu: jatuh dulu, apart() menjauhkan dari sisinya */)) && !wall(from.x, from.z, y)) && g - y < STEP + 0.05 && (from.air || ((!from.careful || y - g < (at(x, z).drop ?? 3)) && !(deep(x, z, g) && g < y)));
  };
  /** Badan masuk ke sisi benda (saat jatuh di tepinya): geser ke tempat kosong terdekat. */
  const apart = (p) => { if (!wall(p.x, p.z, p.y)) return; for (const r of [0.1, 0.2, 0.35, 0.6, 1]) for (let i = 0; i < 16; i++) { const x = p.x + Math.sin(i * 0.3927) * r, z = p.z + Math.cos(i * 0.3927) * r; if (!wall(x, z, p.y) && past(x, z) <= 0) { p.x = x; p.z = z; return; } } };
  /** Kemiringan tanah di kaki [x, z], atau null kalau berdiri di atas benda. */
  const hill = ({ x, z, y }) => (y - land(x, z) > 0.05 ? null : [(land(x + 0.4, z) - land(x - 0.4, z)) / 0.8, (land(x, z + 0.4) - land(x, z - 0.4)) / 0.8]);
  /** Tinggi tepi benda di depan tokoh yang masih terjangkau tangan dan cukup lapang untuk diinjak, atau null. */
  const ledge = (p, dx, dz, arm) => { for (const k of [0.45, 0.6, 0.8]) { const x = p.x + dx * k, z = p.z + dz * k, g = ground(x, z, p.y + arm - STEP); if (g > p.y + STEP && g > land(x, z) + 0.05 && !wall(x, z, g)) return g; } return null; };
  /** Geser sejauh (dx, dz); kalau terhalang, menyusuri dinding. */
  const move = (p, dx, dz, free = walkable) => { for (const a of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15, 1.45, -1.45]) { const c = Math.cos(a), s = Math.sin(a), k = Math.max(c, 0.12), x = p.x + (dx * c - dz * s) * k, z = p.z + (dx * s + dz * c) * k; if (free(x, z, p.y, p)) return { x, z }; } return { x: p.x, z: p.z }; };
  /** Jarak bebas kamera dari o ke arah d. */
  const reach = (o, d, max) => { let t = max; for (const b of all) { if (b.ghost || (b.open && Math.hypot(o[0], o[1] - ROSE.cy) < ROSE.k * 4.5)) continue; if (Math.hypot(b.c[0] - o[0], b.c[1] - o[1], b.c[2] - o[2]) > t + b.far) continue; let k = cut(b, o, d, 0.25, 0, t); if (k && k[0] <= 0) k = cut(b, o, d, 0.02, 0, t); /* bidikan menempel di benda */ if (k && k[0] > 0) t = Math.max(0.02, k[0] - 0.1); } return t; };
  return { add, apart, bold, covered, deep, ground, hill, ledge, wall, move, reach, all };
}
