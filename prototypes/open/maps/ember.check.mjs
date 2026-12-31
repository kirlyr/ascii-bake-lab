// node prototypes/open/maps/ember.check.mjs : pelengkap ../check.mjs: lahar tidak terinjak, aula, kedua balkon, jembatan, sela roda gigi, dan cawan bisa didatangi.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { solids } from '../solid.mjs';
import { AREAS, worldLand } from '../world.mjs';
import map, { LAMPS, rift } from './ember.map.mjs';
let bad = 0; const ok = (n, p, i = '') => { if (!p) bad++; console.log(p ? 'ok  ' : 'FAIL', n, i); };
const raw = gunzipSync(readFileSync(new URL('./ember.mesh', import.meta.url))), H = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0))), W = solids((x, z) => worldLand(x + AREAS.ember.at[0], z + AREAS.ember.at[1]), () => map, 1e9); W.add(H.solid, [0, 0]);
ok('triangles', H.indices / 3 < 185000, H.indices / 3); ok('solids', H.solid.length, H.solid.length);
const S = 0.5, seen = new Map(), q = [[0, -236, map.land(0, -118)]]; seen.set('0,-236,0', q[0][2]);
while (q.length) { const [i, j, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, k0 = I + ',' + J; if (Math.hypot(I, J) * S > map.edge + 40 || (Math.hypot(I, J) * S > map.edge && Math.abs(I * S) > 80)) continue; const r = W.move({ x: i * S, z: j * S, y }, a * S, b * S); if (Math.hypot(r.x - I * S, r.z - J * S) > 0.01) continue; const f = W.ground(r.x, r.z, y), k = k0 + ',' + Math.round(f / 12); if (seen.has(k)) continue; seen.set(k, f); q.push([I, J, f]); } }
const near = (x, z, r, y) => [...seen].some(([k, v]) => { const [i, j] = k.split(',').map((n) => n * S); return Math.hypot(i - x, j - z) < r && (y === undefined || Math.abs(v - y) < 1.5); });
let hot = 0; for (const [k, y] of seen) { const [i, j] = k.split(',').map((v) => v * S); if ((rift(i, j) < -0.9 && y < map.land(i, j) + 0.3) || (Math.abs(Math.abs(i) - 30) < 5 && j > 46 && j < 160 && y < 6)) { hot++; if (hot < 4) console.log('     hot', i, j, y); } }
const flat = new Set([...seen.keys()].map((k) => k.slice(0, k.lastIndexOf(',')))).size * S * S / (Math.PI * map.edge ** 2);
ok('open ground', flat > 0.5, flat.toFixed(2)); ok('never in the lava', !hot, hot);
for (const [n, x, z, r, y] of [['hall', 0, 100, 2, 7], ['sword', 0, 118, 2, 7], ['west aisle', -60, 100, 3, 7], ['east aisle', 60, 100, 3, 7], ['west balcony', -52, 105, 2, 36], ['east balcony', 52, 105, 2, 36], ['west top balcony', -52, 105, 2, 66], ['east top balcony', 52, 105, 2, 66], ['far end of the top balcony', 52, 152, 3, 66], ['under the fallen gear', -84, -36, 8], ['inside the ladle', 84, -46, 4], ['west bridge', -69, 8, 2], ['east bridge', 71, 8, 2]]) ok('reach', near(x, z, r, y), n);
ok('every lamp reachable', LAMPS.every(([x, , z]) => near(x, z, 2)));
process.exit(bad ? 1 : 0);
