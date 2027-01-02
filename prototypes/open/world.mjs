// Satu daratan Vastholm: letak area, jalan, tinggi tanah, dan bobot suasana. Dipakai saat menyusun mesh, saat bermain, dan oleh peta dunia.
// Koordinat dunia: The Glass Nave di (0, 0), x ke timur, z ke SELATAN (utara = -z), y ke atas. Koordinat lokal area = dunia - at.
import nave from './maps/nave.map.mjs';
import rainhold from './maps/rainhold.map.mjs';
import span from './maps/span.map.mjs';
import reach from './maps/reach.map.mjs';
import ember from './maps/ember.map.mjs';
import still from './maps/still.map.mjs';

/** Area utama. id = nomor di shader, at = titik tengah di dunia, map.edge = jari-jarinya. */
export const AREAS = {
  nave: { id: 0, at: [0, 0], map: nave }, rainhold: { id: 1, at: [-430, 0], map: rainhold }, span: { id: 2, at: [0, -450], map: span },
  reach: { id: 3, at: [450, 0], map: reach }, ember: { id: 4, at: [0, 430], map: ember },
  still: { id: 2, at: [100, -775], map: still, kin: true },
};
/** Area dengan nomor shader sendiri. Yang `kin` meminjam nomor, suasana, dan shader wilayah lain. */
export const MAIN = Object.values(AREAS).filter((a) => !a.kin);
/** Daerah penghubung: hanya benda (maps/<nama>.scene.mjs), tanahnya digambar mesin. at = titik asal koordinat lokalnya. */
export const LINKS = { westway: { at: [-225, 20], name: 'The Drowned Road', to: 'rainhold' }, northway: { at: [10, -230], name: 'The Frost Steps', to: 'span' }, eastway: { at: [230, 10], name: 'The Chronicle Road', to: 'reach' }, southway: { at: [0, 230], name: 'The Slag Road', to: 'ember' } };
/** Jalan di dunia: w = setengah lebar, line = [x, z] dari The Glass Nave ke area tujuan. */
export const ROADS = [
  { to: 'rainhold', w: 1.9, line: [[-4, 84], [-24, 83], [-52, 82], [-70, 80], [-84, 72], [-116, 48], [-150, 20], [-186, 25], [-226, 12], [-262, 27], [-292, 35], [-312, 34]] },
  { to: 'reach', w: 1.9, line: [[4, 84], [26, 83], [54, 83], [74, 81], [92, 68], [122, 44], [158, 14], [204, 18], [250, 4], [306, 13]] },
  { to: 'span', w: 1.9, line: [[122, 44], [126, 0], [112, -64], [84, -122], [54, -164], [30, -214], [-8, -262], [-46, -300], [-50, -322]] },
  { to: 'ember', w: 1.9, line: [[0, 144], [6, 184], [-8, 232], [4, 276], [0, 312]] },
];
export const LIMIT = 625, OUTPOST = 186; // jari-jari dunia yang bisa dijelajahi, dan jari-jari lembah Stillbell Peak
/** Jarak ke pusat dunia, dibandingkan dengan LIMIT. Lembah Stillbell Peak menonjol ke luar lingkaran itu di utara. */
export const rim = (x, z) => Math.min(Math.hypot(x, z), Math.hypot(x - AREAS.still.at[0], z - AREAS.still.at[1]) + LIMIT - OUTPOST);
/** Tengah dan setengah tinggi seluruh dunia yang bisa dijelajahi, untuk peta. */
export const WHOLE = { z: -169, half: 794 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const OUTER = MAIN.filter((a) => a.id), ALL = Object.values(AREAS);
/** Mulai berubah di jarak FADE[id][0] dari pusat area, penuh di FADE[id][1] (= tepi area). */
export const FADE = Object.fromEntries(OUTER.map((a) => [a.id, [Math.hypot(...a.at) - 130, a.map.edge]]));
/** Wilayah yang meminjam suasana: penuh sampai pegunungan di luar tepinya. */
export const KIN = ALL.filter((a) => a.kin).map((a) => ({ ...a, fade: [a.map.edge + 190, a.map.edge + 110] }));
/** Bobot suasana [rainhold, span, reach, ember], 0..1. Sama dengan `areas(p)` di shader. Sisanya milik The Glass Nave. */
export const weights = (x, z) => OUTER.map((a) => Math.max(smooth(...FADE[a.id], Math.hypot(x - a.at[0], z - a.at[1])), ...KIN.filter((k) => k.id === a.id).map((k) => smooth(...k.fade, Math.hypot(x - k.at[0], z - k.at[1])))));
const segs = ROADS.flatMap((r) => r.line.slice(1).map((b, i) => [...r.line[i], ...b, r.w]));
/** Jarak ke tepi jalan terdekat (negatif = di atas jalan), paling jauh 40. */
export function road(x, z) {
  let d = 40; for (const [ax, az, bx, bz, w] of segs) { if (Math.min(ax, bx) - x > 40 || x - Math.max(ax, bx) > 40 || Math.min(az, bz) - z > 40 || z - Math.max(az, bz) > 40) continue; const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - w); }
  return d;
}
/** Kolam beku di wilayah salju: [x, z, jari-jari]. Letaknya datar dan kosong (selisih tinggi < 0,7), jadi tanah dan .mesh tidak berubah. */
export const ICE = [[-8, -256, 8], [0, -300, 11], [-64, -348, 8], [-128, -424, 8], [132, -468, 8], [88, -492, 8], [100, -860, 8]];
/** Jarak ke tepi es terdekat, negatif = di atas es. Sama dengan frozen() di shader. */
export const icy = (x, z) => Math.min(...ICE.map(([cx, cz, r]) => { const a = Math.atan2(z - cz, x - cx); return Math.hypot(x - cx, z - cz) - r * (0.86 + 0.09 * Math.sin(3 * a + cx) + 0.05 * Math.sin(5 * a + cz)); }));
/** Tanah liar di antara area: bergelombang, tenang di sekitar jalan, gunung di batas dunia. */
function wild(x, z) {
  const calm = smooth(2, 24, road(x, z)), r = rim(x, z);
  return -1.2 + (vn(x * 0.011 + 3, z * 0.011 + 8) - 0.5) * 6 * (0.35 + 0.65 * calm) + ((vn(x * 0.03 + 9, z * 0.03) - 0.42) * 9 + (vn(x * 0.09, z * 0.09 + 5) - 0.5) * 1.6) * calm + smooth(590, 720, r) * (40 + 60 * vn(x * 0.013, z * 0.013 + 2));
}
/** Tinggi tanah di seluruh dunia. Di dalam area = land area itu; melewati tepinya menyatu dengan tanah liar dalam 36 unit. */
export function worldLand(x, z) {
  let sum = 1, y = 0; // dua area yang bersentuhan dicampur menurut dekatnya ke tepi masing-masing
  for (const { at: [ax, az], map } of ALL) { const r = Math.hypot(x - ax, z - az); if (r <= map.edge) return map.land(x - ax, z - az); if (r < map.edge + 36) { const k = 1 / Math.max(1e-6, smooth(map.edge, map.edge + 36, r)) - 1; y += map.land(x - ax, z - az) * k; sum += k; } }
  return (y + wild(x, z)) / sum;
}
/** Area atau penghubung tempat titik ini berada, untuk judul dan peta. */
export function placeAt(x, z) {
  for (const [key, a] of Object.entries(AREAS)) if (Math.hypot(x - a.at[0], z - a.at[1]) < a.map.edge) return { key, name: a.map.title };
  if ((z > 472 && Math.abs(x) < 70) || (z > 556 && Math.abs(x) < 170)) return { key: 'ember', name: 'The Cinderworks' };
  const w = weights(x, z), i = w.indexOf(Math.max(...w)); if (w[i] > 0.01) { const to = Object.keys(AREAS)[i + 1], [key, l] = Object.entries(LINKS).find(([, l]) => l.to === to); return { key, name: l.name }; }
  return { key: 'wild', name: 'The Open Night' };
}
