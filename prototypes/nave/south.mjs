// Wilayah selatan: The Slag Road → The Ember Flats → The Cinderworks. Data dan batas jalan dalam koordinat area (x, z). Tanpa DOM dan tanpa Three.js.
import { LINES, near } from './south-lines.mjs';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Titik terdekat di garis jalan. */
function onLine(line, x, z) {
  let best = 1e9, at = null;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; at = [ax + dx * t, az + dz * t]; }
  }
  return [best, at];
}
/** Tahan tokoh dalam jarak r dari garis jalan. */
const leash = (p, line, r) => { const [d, [x, z]] = onLine(line, p.x, p.z); if (d > r) { p.x = x + ((p.x - x) * r) / d; p.z = z + ((p.z - z) * r) / d; } };
/** Dorong tokoh keluar dari garis lahar. */
const repel = (p, line, r) => { const [d, [x, z]] = onLine(line, p.x, p.z); if (d < r) { const k = d > 0.001 ? r / d : 1; p.x = x + (p.x - x) * k; p.z = z + (p.z - z) * k; } };
const slack = (v, a, b, wide, slim) => slim + (wide - slim) * clamp((v - a) / (b - a), 0, 1); // jalan menyempit menjelang tepi peta

// Tepi peta: at = garis tempat peta berganti, land = tempat tiba dari peta sebelahnya. Kabut menutup penuh di `at`.
export const SLAG = { id: 9, start: { x: -58, z: 25 }, end: { x: 3.2, z: -50 } };
export const EMBER = { id: 11, start: { x: -3.6, z: 42 }, end: { x: -12, z: -48 } };
export const CINDER = { id: 13, start: { x: -26, z: 80 }, door: { x: -15, z: 4.6 } };

export function keepSlag(p) {
  const road = LINES[9].road; p.x = Math.max(p.x, SLAG.start.x); p.z = Math.max(p.z, SLAG.end.z);
  leash(p, road, Math.min(slack(p.x, SLAG.start.x + 3, SLAG.start.x + 18, 13, 2.2), slack(p.z, SLAG.end.z + 3, SLAG.end.z + 16, 13, 2.2))); return p;
}
export function keepEmber(p) {
  const road = LINES[11].road; p.z = clamp(p.z, EMBER.end.z, EMBER.start.z); leash(p, road, 3.6);
  if (p.z < -4 && p.z > -13) p.x = clamp(p.x, 9.1, 11.6); // sela jari-jari roda gigi
  return p;
}
export function keepCinder(p) {
  p.z = Math.min(p.z, CINDER.start.z); const wide = slack(p.z, 76, 60, 36, 2.4); p.x = clamp(p.x, Math.max(-46, -26 - wide), Math.min(42, -26 + wide * 2.2));
  repel(p, LINES[13].flow, 4);
  const inDoor = Math.abs(p.x + 15) < 1.75; p.z = Math.max(p.z, inDoor ? CINDER.door.z : 9.2); if (p.z < 9.2) p.x = clamp(p.x, -16.75, -13.25);
  return p;
}
