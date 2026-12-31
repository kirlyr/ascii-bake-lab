// node prototypes/open/maps/ember.check.mjs : bisa dijelajahi dari segala arah, tidak ada kantong buntu, lahar tidak terinjak.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import map, { LAMPS, rift } from './ember.map.mjs';
let bad = 0; const ok = (n, p, i = '') => { if (!p) bad++; console.log(p ? 'ok  ' : 'FAIL', n, i); };
const raw = gunzipSync(readFileSync(new URL('./ember.mesh', import.meta.url))), H = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0))), R = 0.45, B = 8, bins = new Map();
ok('triangles', H.indices / 3 < 150000, H.indices / 3); ok('solids', H.solid.length, H.solid.length);
for (const s of H.solid) { const r = Math.hypot(s[3], s[4], s[5]); for (let i = Math.floor((s[0] - r) / B); i <= (s[0] + r) / B; i++) for (let j = Math.floor((s[2] - r) / B); j <= (s[2] + r) / B; j++) { const k = i + ',' + j; bins.has(k) || bins.set(k, []); bins.get(k).push(s); } }
/** Rentang tinggi kotak pada garis tegak di x, z (kotak dilebarkan pad). */
const span = (s, x, z, pad) => { let a = -1e9, b = 1e9; const d = [x - s[0], -s[1], z - s[2]]; for (let i = 0; i < 3; i++) { const o = d[0] * s[6 + i] + d[1] * s[9 + i] + d[2] * s[12 + i], v = s[9 + i], h = s[3 + i] + pad; if (Math.abs(v) < 1e-6) { if (Math.abs(o) > h) return null; continue; } const p = (-h - o) / v, q = (h - o) / v; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } return a < b ? [a, b] : null; };
const at = (x, z) => bins.get(Math.floor(x / B) + ',' + Math.floor(z / B)) ?? [];
const stepTo = (x, z, y) => { let f = map.land(x, z); for (const s of at(x, z)) { const q = span(s, x, z, 0); if (q && q[1] <= y + 0.7 && q[1] > f) f = q[1]; } if (y - f > map.drop || f - y > 1.2) return null; for (const s of at(x, z)) { const q = span(s, x, z, R); if (q && q[1] - R > f + 0.7 && q[0] + R < f + 2.6) return null; } return f; };
const S = 0.5, seen = new Map(), q = [[0, -236, map.land(0, -118)]]; seen.set('0,-236', q[0][2]);
while (q.length) { const [i, j, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, k = I + ',' + J; if (seen.has(k) || Math.hypot(I, J) * S > map.edge) continue; const f = stepTo(I * S, J * S, y); if (f === null) continue; seen.set(k, f); q.push([I, J, f]); } }
const near = (x, z, r) => { for (let i = -r / S; i <= r / S; i++) for (let j = -r / S; j <= r / S; j++) if (seen.has(Math.round(x / S) + i + ',' + (Math.round(z / S) + j))) return true; return false; };
let hot = 0, wide = 0; for (const [k, y] of seen) { const [i, j] = k.split(',').map((v) => v * S); if (rift(i, j) < -0.9 && y < map.land(i, j) + 0.3) { hot++; if (hot < 4) console.log('     hot', i, j); } } for (let x = -20; x <= 20; x += S) if ([-3, -2, -1, 0, 1, 2, 3].every((z) => seen.has(x / S + ',' + z / S))) wide += S;
ok('open ground', seen.size * S * S / (Math.PI * map.edge ** 2) > 0.88, (seen.size * S * S / (Math.PI * map.edge ** 2)).toFixed(2)); ok('never in the lava', !hot, hot); ok('walks through the great gear', wide > 1, `${wide} m`);
for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ok(`edge at ${i * 30}°`, near(Math.sin(a) * 126, -Math.cos(a) * 126, 2)); }
for (const [n, x, z] of [['foundry', 56, 54], ['camp', -20, 28], ['bridge west', -62, -33], ['bridge east', 65, 13.4], ['bridge south', -28.2, 66], ['inside the fallen pipe', -34, -70], ['on the heap', 70, 96]]) ok(n, near(x, z, 0.5)); ok('every lamp reachable', LAMPS.every(([x, , z]) => near(x, z, 2)));
process.exit(bad ? 1 : 0);
