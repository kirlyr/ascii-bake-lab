// Satu daratan Vastholm: letak area, jalan, tinggi tanah, dan bobot suasana. Dipakai saat menyusun mesh, saat bermain, dan oleh peta dunia.
// Koordinat dunia: The Glass Nave di (0, 0), x ke timur, z ke SELATAN (utara = -z), y ke atas. Koordinat lokal area = dunia - at.
import nave from './maps/nave.map.mjs';
import rainhold from './maps/rainhold.map.mjs';
import span from './maps/span.map.mjs';
import reach from './maps/reach.map.mjs';
import ember from './maps/ember.map.mjs';

/** Area utama. id = nomor di shader, at = titik tengah di dunia, map.edge = jari-jarinya. */
export const AREAS = {
  nave: { id: 0, at: [0, 0], map: nave }, rainhold: { id: 1, at: [-430, 0], map: rainhold }, span: { id: 2, at: [0, -450], map: span },
  reach: { id: 3, at: [450, 0], map: reach }, ember: { id: 4, at: [0, 430], map: ember },
};
/** Daerah penghubung: hanya benda (maps/<nama>.scene.mjs), tanahnya digambar mesin. at = titik asal koordinat lokalnya. */
export const LINKS = { westway: { at: [-225, 20], name: 'The Drowned Road', to: 'rainhold' }, northway: { at: [10, -230], name: 'The Frost Steps', to: 'span' }, eastway: { at: [230, 10], name: 'The Chronicle Road', to: 'reach' }, southway: { at: [0, 230], name: 'The Slag Road', to: 'ember' } };
/** Jalan di dunia: w = setengah lebar, line = [x, z] dari The Glass Nave ke area tujuan. */
export const ROADS = [
  { to: 'rainhold', w: 1.9, line: [[-4, 84], [-24, 83], [-52, 82], [-70, 80], [-84, 72], [-116, 48], [-150, 20], [-186, 25], [-226, 12], [-262, 27], [-292, 35], [-312, 34]] },
  { to: 'reach', w: 1.9, line: [[4, 84], [26, 83], [54, 83], [74, 81], [92, 68], [122, 44], [158, 14], [204, 18], [250, 4], [306, 13]] },
  { to: 'span', w: 1.9, line: [[122, 44], [126, 0], [112, -64], [84, -122], [54, -164], [30, -214], [-8, -262], [-46, -300], [-50, -322]] },
  { to: 'ember', w: 1.9, line: [[0, 144], [6, 184], [-8, 232], [4, 276], [0, 312]] },
];
export const LIMIT = 625; // jari-jari dunia yang bisa dijelajahi

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const OUTER = Object.values(AREAS).filter((a) => a.id), ALL = Object.values(AREAS);
/** Mulai berubah di jarak FADE[id][0] dari pusat area, penuh di FADE[id][1] (= tepi area). */
export const FADE = Object.fromEntries(OUTER.map((a) => [a.id, [Math.hypot(...a.at) - 130, a.map.edge]]));
/** Bobot suasana [rainhold, span, reach, ember], 0..1. Sama dengan `areas(p)` di shader. Sisanya milik The Glass Nave. */
export const weights = (x, z) => OUTER.map((a) => smooth(...FADE[a.id], Math.hypot(x - a.at[0], z - a.at[1])));
const segs = ROADS.flatMap((r) => r.line.slice(1).map((b, i) => [...r.line[i], ...b, r.w]));
/** Jarak ke tepi jalan terdekat (negatif = di atas jalan), paling jauh 40. */
export function road(x, z) {
  let d = 40; for (const [ax, az, bx, bz, w] of segs) { if (Math.min(ax, bx) - x > 40 || x - Math.max(ax, bx) > 40 || Math.min(az, bz) - z > 40 || z - Math.max(az, bz) > 40) continue; const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - w); }
  return d;
}
/** Tanah liar di antara area: bergelombang, tenang di sekitar jalan, gunung di batas dunia. */
function wild(x, z) {
  const calm = smooth(2, 24, road(x, z)), r = Math.hypot(x, z);
  return -1.2 + (vn(x * 0.011 + 3, z * 0.011 + 8) - 0.5) * 6 * (0.35 + 0.65 * calm) + ((vn(x * 0.03 + 9, z * 0.03) - 0.42) * 9 + (vn(x * 0.09, z * 0.09 + 5) - 0.5) * 1.6) * calm + smooth(590, 720, r) * (40 + 60 * vn(x * 0.013, z * 0.013 + 2));
}
/** Tinggi tanah di seluruh dunia. Di dalam area = land area itu; melewati tepinya menyatu dengan tanah liar dalam 36 unit. */
export function worldLand(x, z) {
  for (const { at: [ax, az], map } of ALL) { const r = Math.hypot(x - ax, z - az); if (r <= map.edge) return map.land(x - ax, z - az); if (r < map.edge + 36) { const k = smooth(map.edge, map.edge + 36, r); return map.land(x - ax, z - az) * (1 - k) + wild(x, z) * k; } }
  return wild(x, z);
}
/** Area atau penghubung tempat titik ini berada, untuk judul dan peta. */
export function placeAt(x, z) {
  for (const [key, a] of Object.entries(AREAS)) if (Math.hypot(x - a.at[0], z - a.at[1]) < a.map.edge) return { key, name: a.map.title };
  if ((z > 472 && Math.abs(x) < 70) || (z > 556 && Math.abs(x) < 170)) return { key: 'ember', name: 'The Cinderworks' };
  const w = weights(x, z), i = w.indexOf(Math.max(...w)); if (w[i] > 0.01) { const to = Object.keys(AREAS)[i + 1], [key, l] = Object.entries(LINKS).find(([, l]) => l.to === to); return { key, name: l.name }; }
  return { key: 'wild', name: 'The Open Night' };
}
