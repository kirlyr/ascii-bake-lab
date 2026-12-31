// node prototypes/open/maps/ember.check.mjs : pelengkap ../check.mjs: lahar tidak terinjak, roda gigi padat tetapi bisa dilewati di selanya.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { solids } from '../solid.mjs';
import { AREAS, worldLand } from '../world.mjs';
import map, { LAMPS, rift } from './ember.map.mjs';
let bad = 0; const ok = (n, p, i = '') => { if (!p) bad++; console.log(p ? 'ok  ' : 'FAIL', n, i); };
const raw = gunzipSync(readFileSync(new URL('./ember.mesh', import.meta.url))), H = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0))), W = solids((x, z) => worldLand(x + AREAS.ember.at[0], z + AREAS.ember.at[1]), () => map, 1e9); W.add(H.solid, [0, 0]);
ok('triangles', H.indices / 3 < 150000, H.indices / 3); ok('solids', H.solid.length, H.solid.length);
const S = 0.5, seen = new Map(), q = [[0, -236, map.land(0, -118)]]; seen.set('0,-236', q[0][2]);
while (q.length) { const [i, j, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, k = I + ',' + J; if (seen.has(k) || Math.hypot(I, J) * S > map.edge) continue; const r = W.move({ x: i * S, z: j * S, y }, a * S, b * S); if (Math.hypot(r.x - I * S, r.z - J * S) > 0.01) continue; const f = W.ground(r.x, r.z, y); seen.set(k, f); q.push([I, J, f]); } }
const near = (x, z, r) => { for (let i = -r / S; i <= r / S; i++) for (let j = -r / S; j <= r / S; j++) if (seen.has(Math.round(x / S) + i + ',' + (Math.round(z / S) + j))) return true; return false; };
let hot = 0, wide = 0; for (const [k, y] of seen) { const [i, j] = k.split(',').map((v) => v * S); if (rift(i, j) < -0.9 && y < map.land(i, j) + 0.3) { hot++; if (hot < 4) console.log('     hot', i, j); } } for (let x = -20; x <= 20; x += S) if ([-3, -2, -1, 0, 1, 2, 3].every((z) => seen.has(x / S + ',' + z / S))) wide += S;
ok('open ground', seen.size * S * S / (Math.PI * map.edge ** 2) > 0.88, (seen.size * S * S / (Math.PI * map.edge ** 2)).toFixed(2)); ok('never in the lava', !hot, hot); ok('gear is solid with a gap', wide > 1 && wide < 9, `${wide} m`);
ok('every lamp reachable', LAMPS.every(([x, , z]) => near(x, z, 2)));
process.exit(bad ? 1 : 0);
