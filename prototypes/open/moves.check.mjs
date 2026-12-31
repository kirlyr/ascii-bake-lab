// node prototypes/open/moves.check.mjs
import assert from 'node:assert';
import { AGAIN, LAST, breathe, drop, jump, leap } from './moves.mjs';
const dt = 1 / 60, fresh = () => ({ y: 0, fall: 0, breath: 1, tired: false, air: false }), free = () => false;
{ const p = fresh(); let t = 0; while (breathe(p, true, dt)) t += dt; assert(Math.abs(t - LAST) < 0.1, `lari ${t} detik`); assert(p.tired); jump(p); assert(!p.air, 'lelah: tidak bisa lompat');
  while (!breathe(p, true, dt)) t += dt; assert(p.breath >= AGAIN - 0.01, 'pulih walau tombol lari tetap ditekan'); }
for (const step of [1 / 144, 1 / 60, 1 / 20]) { const p = fresh(), seen = []; let top = 0, t = 0; jump(p); jump(p); while (p.air) { seen.push(leap(p, false)); drop(p, 0, step, free); top = Math.max(top, p.y); t += step; assert(t < 2); } assert(top > 0.8 && top < 1.2, `tinggi ${top}`); assert(p.y === 0 && leap(p, false) === 3 && leap(p, true) === -1); assert.deepEqual([...new Set(seen)], [0, 1, 2]); drop(p, 0, 0.2, free); assert(leap(p, false) === -1); }
{ const p = fresh(); let top = 0; jump(p); while (p.air) { drop(p, 0, dt, (y) => y > 0.5); top = Math.max(top, p.y); } assert(top <= 0.5, 'atap menahan lompatan'); }
{ const p = { ...fresh(), y: 2 }; for (let i = 0; i < 60; i++) drop(p, 0, dt, free); assert(p.y === 0 && !p.land, 'turun dari tepi tanpa pose mendarat'); }
console.log('ok   tenaga, lompat, atap, dan mendarat');
