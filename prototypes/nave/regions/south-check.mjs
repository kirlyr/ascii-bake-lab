// node prototypes/nave/regions/south-check.mjs → jalan tiap peta selatan bisa dilalui bolak-balik, dan tokoh tidak menembus benda atau lahar. Tanpa browser.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { LINES, near } from './south-lines.mjs';
import * as S from './south-walk.mjs';
const SPEED = 3.4, DT = 0.05; let bad = 0; const ok = (n, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', n, info); };
const head = (f) => { const b = gunzipSync(readFileSync(new URL(`../${f}.cells`, import.meta.url))), n = b.readUInt32LE(0); return JSON.parse(b.subarray(4, 4 + n)); };
const push = (p, { colliders, boxes }) => { for (const [x, z, r] of colliders) { const d = Math.hypot(p.x - x, p.z - z), R = r + 0.28; if (d < R) { const k = d > 0.001 ? R / d : 1; p.x = x + (p.x - x) * k; p.z = z + (p.z - z) * k; } } for (const [a, b, c, d] of boxes) { const o = [p.x - a + 0.28, c + 0.28 - p.x, p.z - b + 0.28, d + 0.28 - p.z], k = Math.min(...o), i = o.indexOf(k); if (k > 0) { if (i === 0) p.x -= k; else if (i === 1) p.x += k; else if (i === 2) p.z -= k; else p.z += k; } } return p; };
for (const [name, area, keep, id, end] of [['slag', S.SLAG, S.keepSlag, 9, S.SLAG.end], ['ember', S.EMBER, S.keepEmber, 11, S.EMBER.end], ['cinder', S.CINDER, S.keepCinder, 13, S.CINDER.door]]) {
  const map = head(name), move = (p, dx, dz) => { const d = Math.hypot(dx, dz) || 1, s = Math.min(d, SPEED * DT); return keep(push({ x: p.x + (dx / d) * s, z: p.z + (dz / d) * s }, map)); };
  const mids = LINES[id].road.filter(([x, z]) => x > area.start.x + 1 | z < area.start.z - 1 && z > end.z + 1).filter(([x, z]) => z <= area.start.z && z > end.z + 1 && x > -59), stops = [area.start, ...mids.map(([x, z]) => ({ x, z })), end];
  for (const [dir, list] of [['there', stops], ['back', [...stops].reverse()]]) { let p = { ...list[0] }, t = 0; for (const s of list.slice(1)) { let n = 0; while (Math.hypot(p.x - s.x, p.z - s.z) > 0.4 && n++ < 1200) { p = move(p, s.x - p.x, s.z - p.z); t += DT; } if (n > 1199) { ok(`${name} ${dir}`, false, `stuck at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} toward ${s.x}, ${s.z}`); break; } } ok(`${name} ${dir}`, t < 60, `${t.toFixed(0)} s`); }
  // Jalan acak: posisi selalu waras dan tidak masuk benda besar atau lahar.
  let p = { ...area.start }, deep = 0, lava = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let dx = 1, dz = 0;
  for (let i = 0; i < 40000; i++) { if (i % 60 === 0) { dx = rnd() - 0.5; dz = rnd() - 0.55; } p = move(p, dx * 50, dz * 50); for (const [x, z, r] of map.colliders) if (r > 1 && Math.hypot(p.x - x, p.z - z) < r - 0.4) deep++; if (LINES[id].flow.length && near(LINES[id].flow, p.x, p.z) < 3.4) lava++; if (!Number.isFinite(p.x + p.z)) { ok(`${name} finite`, false); break; } }
  ok(`${name} roams safely`, !deep && !lava, `inside ${deep}, lava ${lava}, end ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
}
process.exit(bad ? 1 : 0);
