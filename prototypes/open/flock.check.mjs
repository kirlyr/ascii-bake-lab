// node prototypes/open/flock.check.mjs: burung kabur saat didekati, kembali saat sepi, tidak menembus tanah, dan elang tetap di sekitar lingkarannya.
import assert from 'node:assert/strict';
import { flock } from './flock.mjs';
import { herd } from './herd.mjs';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, land = (x, z) => Math.sin(x * 0.1) + Math.cos(z * 0.1), body = { ground: land, wall: () => false, reach: (o, d, max) => max };
const f = flock({ kind: 'crow', n: 6, ground: [0, 0, 4], perches: [[20, 0, 6], [-20, 0, 6], [0, 22, 6], [0, -22, 6], [30, 5, 9], [-30, 5, 9], [25, 25, 7]] }, [100, 50], body, land, rnd), hero = { x: 100, y: 1, z: 90, speed: 0 }, down = () => f.birds.filter((b) => !b.perch).length;
const run = (g, s, h) => { for (let i = 0; i < s * 20; i++) { g.update(0.05, h); for (const b of g.birds) { assert.ok([b.x, b.y, b.z, b.yaw, b.pitch, b.bank, b.a, b.b, b.fold].every(Number.isFinite)); assert.ok(b.y > land(b.x, b.z) - 0.6, 'di bawah tanah'); } } };
run(f, 5, hero); const calm = down(); assert.ok(calm >= 3, 'ada yang di tanah'); hero.z = 52; hero.speed = 3.4; run(f, 8, hero); assert.equal(down(), 0, 'semua kabur'); assert.ok(f.birds.every((b) => Math.hypot(b.x - hero.x, b.z - hero.z) > 5)); assert.equal(new Set(f.birds.map((b) => b.perch)).size, 6, 'satu tempat satu burung');
hero.z = 120; run(f, 90, hero); assert.ok(down() >= 2, 'kembali saat sepi');
const e = flock({ kind: 'eagle', n: 1, circle: [0, 0, 32, 24], looks: 90 }, [0, 0], body, land, rnd), h = { x: 40, y: 0, z: 0, speed: 0 }; let close = 1e9, far = 0; for (let i = 0; i < 100; i++) { run(e, 1, h); const b = e.birds[0]; close = Math.min(close, Math.hypot(b.x - h.x, b.y - h.y, b.z - h.z)); far = Math.max(far, Math.hypot(b.x, b.z)); } assert.ok(close < 22 && far < 100, `elang ${close} ${far}`);
const open = { ...body, move: (p, dx, dz) => ({ x: p.x + dx, z: p.z + dz }) }, deer = herd({ kind: 'deer', n: 4, home: [0, 0, 15] }, [200, 0], open, land, rnd), man = { x: 200, y: 0, z: 90, speed: 0 }, mean = (g, h) => g.birds.reduce((s, b) => s + Math.hypot(b.x - h.x, b.z - h.z), 0) / g.birds.length;
run(deer, 60, man); assert.ok(mean(deer, { x: 200, z: 0 }) < 20, 'rusa di tempatnya'); Object.assign(man, { z: deer.birds[0].z + 6, x: deer.birds[0].x, speed: 3.4 }); run(deer, 5, man); assert.ok(deer.birds.every((b) => Math.hypot(b.x - man.x, b.z - man.z) > 12), 'rusa kabur'); man.z = 300; run(deer, 90, man); assert.ok(mean(deer, { x: 200, z: 0 }) < 22, 'rusa kembali');
const cat = herd({ kind: 'cat', n: 1, home: [0, 0, 4] }, [0, 0], open, land, rnd), guest = { x: 6, y: 0, z: 0, speed: 0 }; run(cat, 40, guest); assert.ok(mean(cat, guest) < 6 && mean(cat, guest) > 1.5, 'kucing mendekat');
console.log('ok   rusa kabur bersama lalu kembali; kucing mendekati tokoh yang diam');
console.log('ok   gagak kabur, berbagi tempat, dan kembali; elang melintas lalu kembali');
