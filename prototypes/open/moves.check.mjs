// node prototypes/open/moves.check.mjs
import assert from 'node:assert';
import { AGAIN, LAST, breathe, drop, jump, leap, skate, travel } from './moves.mjs';
import { solids } from './solid.mjs';
const dt = 1 / 60, fresh = () => ({ y: 0, fall: 0, breath: 1, tired: false, air: false }), free = () => false;
{ const p = fresh(); let t = 0; while (breathe(p, true, dt)) t += dt; assert(Math.abs(t - LAST) < 0.1, `lari ${t} detik`); assert(p.tired); jump(p); assert(!p.air, 'lelah: tidak bisa lompat');
  while (!breathe(p, true, dt)) t += dt; assert(p.breath >= AGAIN - 0.01, 'pulih walau tombol lari tetap ditekan'); }
for (const step of [1 / 144, 1 / 60, 1 / 20]) { const p = fresh(), seen = []; let top = 0, t = 0; jump(p); jump(p); while (p.air) { seen.push(leap(p, false)); drop(p, 0, step, free); top = Math.max(top, p.y); t += step; assert(t < 2); } assert(top > 0.8 && top < 1.2, `tinggi ${top}`); assert(p.y === 0 && leap(p, false) === 3 && leap(p, true) === -1); assert.deepEqual([...new Set(seen)], [0, 1, 2]); drop(p, 0, 0.2, free); assert(leap(p, false) === -1); }
{ const p = fresh(); let top = 0; jump(p); while (p.air) { drop(p, 0, dt, (y) => y > 0.5); top = Math.max(top, p.y); } assert(top <= 0.5, 'atap menahan lompatan'); }
{ const p = { ...fresh(), y: 2 }; for (let i = 0; i < 60; i++) drop(p, 0, dt, free); assert(p.y === 0 && !p.land, 'turun dari tepi tanpa pose mendarat'); }
console.log('ok   tenaga, lompat, atap, dan mendarat');
// Dunia kecil: tebing 3:1 setinggi 15 di x > 40, air dalam di x < -40, dan kotak di tanah datar.
{ const land = (x) => (x > 40 ? Math.min(15, (x - 40) * 3) : x < -40 ? -5 : 0), body = solids(land, () => ({ water: 0 }), (x, z) => Math.hypot(x, z) - 90);
  const box = (x, y, z, w, h, d) => [x, y, z, w / 2, h / 2, d / 2, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]; body.add([box(10, 0.75, 0, 0.3, 1.5, 8) /* pagar */, box(10, 1.5, 20, 6, 3, 6) /* atap rendah */, box(10, 2.5, 40, 6, 5, 6) /* terlalu tinggi */, box(-38, 2, 20, 4, 4, 4) /* dermaga */], [0, 0]);
  const go = (p, dx, dz, secs, leaps = false, run = false) => { Object.assign(p, { ...fresh(), y: p.y ?? 0, ...p }); let top = p.y; for (let i = 0; i < secs * 60; i++) { if (leaps && i % 50 === 20) jump(p); const r = breathe(p, run, dt); travel(p, body, dx, dz, dx || dz ? (r ? 7.6 : 3.4) * dt : 0, dt); drop(p, body.ground(p.x, p.z, p.y), dt, (y) => body.wall(p.x, p.z, y)); top = Math.max(top, p.y); } return { ...p, top }; };
  assert(go({ x: 6, z: 0 }, 1, 0, 3).x < 10 && go({ x: 6, z: 0 }, 1, 0, 3, true).x > 11, 'pagar hanya bisa dilompati');
  assert(go({ x: 5, z: 20 }, 1, 0, 2.3, true).y >= 3, 'naik ke atap rendah'); { const up = solids((x) => Math.max(0, x) * 0.8, () => ({}), () => -1), p = { ...fresh(), x: 1, y: 0.8, z: 0 }; jump(p); for (let i = 0; i < 90; i++) { travel(p, up, 1, 0, 3.4 * dt, dt); drop(p, up.ground(p.x, 0, p.y), dt, () => false); } assert(!p.air, 'mendarat walau sambil menanjak'); }
  assert(go({ x: 5, z: 40 }, 1, 0, 4, true).top < 2, 'atap tinggi tidak terjangkau');
  { const p = go({ x: 10, y: 5, z: 40 }, 1, 0, 3); assert(p.y === 0 && p.x > 13 && !p.air, 'turun dari atap'); }
  assert(go({ x: 38, z: 0 }, 1, 0, 9).y === 15, 'memanjat tebing'); assert(go({ x: 42, y: 6, z: 0 }, 0, 0, 2).y < 0.5, 'meluncur kalau tidak memanjat'); assert(go({ x: 42, y: 6, z: 0, tired: true, breath: 0 }, 1, 0, 1).y < 0.5, 'lelah: tidak bisa memanjat');
  assert(go(go({ x: -37, y: 4, z: 20 }, -1, 0, 4, true, true), 0, 0, 2).x > -41 && go({ x: -35, z: 0 }, -1, 0, 4).y === 0, 'air dalam: kembali ke pijakan kering'); }
console.log('ok   pagar, atap, jatuh, tebing, dan air');
for (const step of [1 / 144, 1 / 20]) { const p = fresh(); assert(skate(p, false, 1, 0, 7.6, step) === null, 'salju: jalan biasa');
  let x = 0; skate(p, true, 1, 0, 7.6, step); for (let t = 0; t < 1; t += step) x += skate(p, true, 0, 0, 0, step)[0] * step; assert(x > 4 && x < 6.5, `meluncur ${x}`);
  for (let t = 0; t < 6; t += step) skate(p, true, 0, 0, 0, step); assert.deepEqual(p.skid, [0, 0], 'akhirnya berhenti');
  skate(p, true, 0, 1, 3.4, 0.2); assert(p.skid[1] > 0.3 && p.skid[1] < 1, 'sulit mulai berjalan'); for (let t = 0; t < 1; t += step) skate(p, false, 0, 1, 3.4, step); assert(!p.skid, 'salju mencengkeram lagi'); }
console.log('ok   es licin');
