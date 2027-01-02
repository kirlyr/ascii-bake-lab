// node prototypes/open/ride.check.mjs
import assert from 'node:assert';
import { SPIRITS, ownSpirit, spirit } from './ride.mjs';
import { jump, drop } from './moves.mjs';
import { solids } from './solid.mjs';
import { newPose, steed, stride } from './steed.mjs';
const dt = 1 / 60, box = (x, y, z, w, h, d) => [x, y, z, w / 2, h / 2, d / 2, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0];
{ const mem = {}, store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = v) }, a = ownSpirit(store, () => 0.9); assert(ownSpirit(store, () => 0) === a && a in SPIRITS, 'jenis roh menetap');
  assert(ownSpirit({ getItem() { throw 1; }, setItem() { throw 1; } }, () => 0) in SPIRITS, 'penyimpanan ditutup'); }
for (const k of Object.keys(SPIRITS)) for (const v of [0, 1, 2.8, 6, 9, 11.5]) { const s = newPose(); let slip = 0, n = 0, was = null; for (let i = 0; i < 240; i++) { stride(s, v, dt); const m = steed(k, s); assert(m.every(Number.isFinite), `${k} ${v}`); assert(m.length < 27 * 6000);
  for (const f of Object.keys(s.feet)) { const q = s.feet[f], w = was?.[f]; if (q.down && w?.down) { slip += Math.abs((q.z - w.z) / dt + v); n++; } } was = structuredClone(s.feet); } if (v) assert(slip / n < 0.15 * v + 0.15, `kuku ${k} bergeser ${(slip / n).toFixed(2)} pada laju ${v}`); }
console.log('ok   bentuk binatang dan telapak kakinya');
// Tanah datar: pagar 1,2 (z 20), aula beratap (z 40..60), celah selebar 1,2 (z -20), gerbang tebal 4 (x 20), menara setinggi 20 (x -40), titian sempit (x 60), tebing (x > 90).
const land = (x) => (x > 90 ? Math.min(20, (x - 90) * 3) : 0), body = solids(land, () => ({}), (x, z) => Math.hypot(x, z) - 200);
body.add([box(0, 0.6, 20, 12, 1.2, 0.4), box(0, 9, 50, 24, 1, 20), box(-6.6, 3, -20, 12, 6, 1), box(6.6, 3, -20, 12, 6, 1), box(20, 8, 0, 4, 1, 12), box(-40, 10, 0, 10, 20, 10), box(60, 4, 0, 1.4, 8, 30)], [0, 0]);
const hero = (o) => ({ x: 0, y: 0, z: 0, face: 0, speed: 0, fall: 0, breath: 1, tired: false, air: false, hold: null, ...o });
const ticks = (m, p, secs, [dx, dz] = [0, 0], run = false, each = () => {}) => { for (let i = 0; i < secs * 60; i++) { if (m.state === 'on') m.move(p, dx, dz, !!(dx || dz), run, 1, dt); else if (m.state !== 'hop') drop(p, body.ground(p.x, p.z, p.y), dt, () => false); m.step(p, dt); each(); assert([p.x, p.y, p.z, m.lift, m.bank].every(Number.isFinite)); } };
const up = (o, opt) => { const p = hero(o), m = spirit(body, 'blackstag', opt); assert.equal(m.call(p), null); ticks(m, p, 7); assert.equal(m.state, 'on'); return [p, m]; };
{ const p = hero(), m = spirit(body, 'unicorn'); m.call(p); ticks(m, p, 5.5); assert.equal(m.state, 'call'); ticks(m, p, 1.5); assert.equal(m.state, 'on'); assert(m.lift > 0.7 && m.ride.clip === 'sit'); m.call(p); assert.equal(m.state, 'leave'); assert(p.air); ticks(m, p, 1.2); assert(m.state === 'away' && p.y === 0); m.call(p); ticks(m, p, 3.3); assert.equal(m.state, 'on', 'panggilan berikutnya lebih cepat'); }
{ let ready = false; const p = hero(), m = spirit(body, 'unicorn', { saddled: () => ready }); m.call(p); ticks(m, p, 9); assert.equal(m.state, 'call', 'menunggu gerak menunggang terunduh'); ready = true; ticks(m, p, 1); assert.equal(m.state, 'on'); }
{ const p = hero(), m = spirit(body, 'unicorn'); m.call(p); p.x = 20; ticks(m, p, 30); assert.equal(m.state, 'away', 'ditinggal: bubar sendiri'); }
console.log('ok   memanggil, naik, dan turun');
{ const [p, m] = up({ x: -20, z: -60, face: Math.PI }); ticks(m, p, 3, [0, -1]); assert(Math.abs(p.speed - 6) < 0.1 && m.ride.clip === 'ridetrot'); ticks(m, p, 3, [0, -1], true); assert(Math.abs(p.speed - 11.5) < 0.1 && m.ride.clip === 'ridefast'); const z = p.z; let steps = 0, was = p.face; ticks(m, p, 1.5, [0, 1], true, () => { steps = Math.max(steps, Math.abs(p.face - was)); was = p.face; }); assert(steps < 0.1, 'berbelok, tidak berbalik seketika'); ticks(m, p, 2, [0, 1], true); assert(p.z > z - 12); ticks(m, p, 2); assert(p.speed === 0 && m.ride.clip === 'sit'); }
{ const [p, m] = up({}); let top = 0; m.leap(p); ticks(m, p, 1.5, [0, 0], false, () => (top = Math.max(top, p.y))); assert(top > 1.4 && p.y === 0); ticks(m, p, 4, [0, 1], true, () => p.z > 14 && p.z < 20 && m.leap(p)); assert(p.z > 21, 'melompati pagar'); }
console.log('ok   derap, lari, berbelok, dan lompat');
{ const [p, m] = up({ z: 24 }); ticks(m, p, 6, [0, 1]); assert(m.state === 'away' && p.z < 45, `bubar di ambang aula ${p.z}`); assert.equal(typeof m.call(hero({ z: 50 })), 'string'); }
{ const [p, m] = up({ x: 8 }); ticks(m, p, 4, [1, 0]); assert(m.state === 'on' && p.x > 23, 'lewat di bawah gerbang'); }
{ const [p, m] = up({ z: -10, face: Math.PI }); ticks(m, p, 5, [0, -1]); assert(m.state === 'away' && p.z > -20.6, 'bubar di depan celah sempit'); }
{ const m = spirit(body, 'blackstag'); assert.equal(typeof m.call(hero({ x: 60, y: 8 })), 'string', 'titian sempit'); }
{ const [p, m] = up({ x: 80 }); ticks(m, p, 4, [1, 0], true); assert(p.y < 6, 'tidak memanjat tebing'); assert(!p.tired); }
{ const m = spirit(body, 'blackstag', { indoors: (x) => x > 30 }); assert.equal(typeof m.call(hero({ x: 35 })), 'string', 'ruangan yang ditandai'); }
console.log('ok   aula, gerbang, celah, titian, dan tebing');
{ const p = hero({ x: -34, y: 20 }), m = spirit(body, 'blackstag'); p.air = true; p.fall = 2; ticks(m, p, 0.1); const y = p.y; assert.equal(m.call(p), null); assert(m.state === 'on' && m.quick && Math.abs(p.y + m.lift - y) < 1e-6, 'tidak melonjak'); ticks(m, p, 2.5); assert(m.form === 1 && p.y === 0 && !p.air && m.ride); }
{ const p = hero(), m = spirit(body, 'blackstag'); jump(p); m.call(p); assert(!m.quick, 'lompatan biasa memakai panggilan biasa'); }
{ const [p, m] = up({}, { still: true }); assert(m.state === 'on'); ticks(m, p, 1, [0, 1]); assert.equal(m.pose.clock, 0, 'tanpa animasi'); }
console.log('ok   panggilan di udara dan gerak yang dikurangi');
