// node prototypes/nave/reach3d/check.mjs → jumlah bentuk, sisi muka, kecuraman pasir, dan apakah semua tempat bisa dicapai. Tanpa browser.
import { gzipSync } from 'node:zlib';
import { build } from './scene.mjs';
import { height, RADIUS } from './ground.mjs';
import { bakeSolid, blocked, slide, CELL } from './solid.mjs';
let bad = 0; const ok = (n, p, i = '') => { if (!p) bad++; console.log(p ? 'ok  ' : 'FAIL', n, i); };
const scene = build(), map = bakeSolid(scene, height, RADIUS), { N, half } = map; let tris = 0, nan = 0;
scene.traverse((o) => { if (!o.isMesh) return; const g = o.geometry; tris += (g.index ?? g.attributes.position).count / 3; for (const v of g.attributes.position.array) if (!Number.isFinite(v)) nan++; });
ok('triangles', tris < 90000 && !nan, `${tris}, collision ${gzipSync(map.bits).length} B gzip`);
let edge = 0; for (let a = 0; a < 360; a++) edge = Math.max(edge, Math.abs(height(Math.cos(a) * RADIUS, Math.sin(a) * RADIUS))); ok('ground reaches 0 at the rim', edge < 1e-6);
let steep = 0, over = 0, n = 0; for (let x = -108; x < 108; x++) for (let z = -108; z < 108; z++) { const s = Math.hypot(height(x + 0.5, z) - height(x - 0.5, z), height(x, z + 0.5) - height(x, z - 0.5)); steep = Math.max(steep, s); n++; if (s > 0.8) over++; } ok('sand can be climbed', steep < 1, `steepest ${steep.toFixed(2)}, above 0.8: ${((100 * over) / n).toFixed(2)}%`);
// Banjiri dari tepi barat
const seen = new Uint8Array(N * N), q = [[2, N / 2]], pos = (i) => (i + 0.5) * CELL - half; seen[(N / 2) * N + 2] = 1; let c = 0;
while (q.length) { const [i, j] = q.pop(); c++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= N || z >= N || seen[z * N + x] || blocked(map, pos(x), pos(z))) continue; seen[z * N + x] = 1; q.push([x, z]); } }
const can = (x, z) => { const i = Math.floor((x + half) / CELL), j = Math.floor((z + half) / CELL); return !!seen[j * N + i]; };
for (const [name, x, z] of [['rose window', -18, -5], ['behind the window', -18, -26], ['face', 28, -5], ['behind the head', 30, -32], ['main tower north', -5, -52], ['inside the arch', -72, 26], ['through the arches', -63, 33], ['fallen tower', 48, 24], ['north rim', 0, -105], ['east rim', 105, 0], ['south rim', 0, 105], ['camp', -30, 7], ['gap in the curtain', 33, -44]]) ok('reach ' + name, can(x, z), `(${x}, ${z})`);
for (const [name, x, z] of [['tower', -5, -42], ['head', 29, -19], ['rose wall', -18, -14.6]]) ok('blocks ' + name, blocked(map, x, z) || !can(x, z));
let through = 0; for (let i = 0; i < 400; i++) { const a = i * 2.4, p = { x: Math.cos(a) * 100, z: Math.sin(a) * 100 }, t = [[-5, -42], [29, -19], [-18, -14.6], [66, 26]][i % 4]; for (let s = 0; s < 400; s++) { const d = Math.hypot(t[0] - p.x, t[1] - p.z); if (d < 1) break; slide(map, p, p.x + ((t[0] - p.x) / d) * 0.9, p.z + ((t[1] - p.z) / d) * 0.9); if (blocked(map, p.x, p.z)) { through++; break; } } } ok('running never enters a wall', !through, `${through}/400`);
process.exit(bad ? 1 : 0);
