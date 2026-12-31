// Perilaku binatang berkaki empat: merumput, berjalan, duduk, menengok, dan lari. Tanpa DOM dan WebGL (diperiksa flock.check.mjs).
// Data di file peta (koordinat lokal): { kind, n, home: [x, z, jari-jari] }. Gerakannya memakai aturan tabrakan yang sama dengan tokoh.
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** shy = jarak mulai takut, still = kegiatan saat diam, step = panjang langkah (unit per putaran kaki), swing = ayunan kaki berjalan dan lari, hop = tinggi lompatan saat lari. */
export const WALKERS = {
  cat: { size: 1.25, walk: 1.5, run: 6.5, turn: 5, shy: 0, still: ['sit', 'sit', 'sit', 'look'], rest: [5, 12], step: 1.1, swing: [0.5, 0.9], hop: 0.06 },
  deer: { size: 1.05, walk: 1.5, run: 11, turn: 3, shy: 17, still: ['graze', 'graze', 'graze', 'look'], rest: [4, 10], step: 2.4, swing: [0.38, 0.85], hop: 0.5 },
  fox: { size: 1.3, walk: 2.6, run: 9.5, turn: 4.5, shy: 11, still: ['look', 'sniff'], rest: [1.5, 4], step: 1.5, swing: [0.5, 0.95], hop: 0.14 },
  lizard: { size: 1.2, walk: 3.4, run: 6.5, turn: 9, shy: 5, still: ['bask'], rest: [2, 8], step: 0.7, swing: [0.6, 0.8], hop: 0 },
};
export function herd(spec, [ox, oz], body, land, rnd = Math.random) {
  const K = WALKERS[spec.kind], range = ([a, b]) => mix(a, b, rnd()), home = { x: spec.home[0] + ox, z: spec.home[1] + oz, r: spec.home[2] }, birds = [], floor = (x, z, y) => body.ground(x, z, y);
  const inside = () => { for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * home.r, x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r, y = floor(x, z, land(x, z) + 0.6); if (!body.wall(x, z, y)) return { x, z, y }; } return { ...home, y: floor(home.x, home.z, land(home.x, home.z) + 0.6) }; };
  for (let i = 0; i < spec.n; i++) birds.push({ kind: spec.kind, shape: spec.kind === 'deer' && i === 0 ? 'stag' : spec.kind, size: K.size * mix(0.9, 1.08, rnd()) * (spec.kind === 'deer' && i === 0 ? 1.12 : 1), ...inside(), yaw: rnd() * TAU, pitch: 0, bank: 0, head: 0, a: 0, b: 0, fold: 0, legs: 0, up: 0, v: 0, gait: rnd(), act: K.still[0], wait: range(K.rest), fear: -1, t: rnd() * 9 });
  const start = (b, act, wait) => Object.assign(b, { act, wait, shape: b.kind === 'cat' ? (act === 'sit' ? 'catSit' : 'cat') : b.shape });
  function one(b, dt, hero) {
    b.t += dt; b.wait -= dt; const d = dist(b, hero), near = Math.abs(hero.y - b.y) < 6, cat = b.kind === 'cat', shy = cat ? (hero.speed > 5 ? 3.2 : 0) : K.shy * (hero.speed > 5 ? 1.35 : hero.speed > 0.5 ? 1 : 0.6);
    if (b.act !== 'run' && b.fear < 0 && near && d < shy) { b.fear = rnd() * 0.15; for (const o of birds) if (o !== b && o.act !== 'run' && o.fear < 0 && b.kind !== 'lizard' && dist(o, b) < 30) o.fear = 0.15 + rnd() * 0.5; }
    if (b.fear >= 0 && (b.fear -= dt) < 0) { const out = Math.atan2(b.x - hero.x, b.z - hero.z), back = Math.atan2(home.x - b.x, home.z - b.z); b.aim = out + (dist(b, home) > home.r ? clamp(wrap(back - out), -1.1, 1.1) : (rnd() - 0.5) * 0.7); start(b, 'run', b.kind === 'lizard' ? range([0.5, 1.1]) : range([2.2, 3.4])); }
    let want = 0, head = 0, tail = Math.sin(b.t * 1.3) * 0.25;
    if (b.act === 'run') { want = K.run; tail = Math.sin(b.t * 5) * 0.12; if (b.wait < 0) start(b, 'look', range([1.5, 3])), b.aim = Math.atan2(hero.x - b.x, hero.z - b.z); }
    else if (b.act === 'walk') { want = K.walk; const to = Math.hypot(b.to.x - b.x, b.to.z - b.z); b.aim = Math.atan2(b.to.x - b.x, b.to.z - b.z); if (to < (b.to.near ?? 0.6) || b.wait < 0) start(b, b.to.near ? 'sit' : K.still[Math.floor(rnd() * K.still.length)], range(K.rest)); }
    else {
      // Kucing penasaran: duduk memandang tokoh, dan mendekat kalau tokoh diam.
      if (cat && near && d < 12) { b.aim = Math.atan2(hero.x - b.x, hero.z - b.z); if (hero.speed < 0.5) b.calm = (b.calm ?? 0) + dt; else b.calm = 0; if (b.calm > 2.5 && d > 3.4 && dist(hero, home) < home.r * 1.6) { b.calm = 0; b.to = { x: hero.x, z: hero.z, near: 2.5 }; start(b, 'walk', 9); } }
      if (b.act === 'graze') head = 1.25 + Math.sin(b.t * 2.6) * 0.08; else if (b.act === 'sniff') head = 0.6 + Math.sin(b.t * 6) * 0.12; else if (b.act === 'bask') head = Math.sin(b.t * 1.7) > 0.9 ? -0.35 : -0.12; else head = Math.sin(b.t * 0.7) * 0.06;
      if (b.act !== 'walk' && b.wait < 0) { if (rnd() < 0.62) { b.to = inside(); start(b, 'walk', b.kind === 'lizard' ? range([0.4, 1.1]) : 14); } else { start(b, K.still[Math.floor(rnd() * K.still.length)], range(K.rest)); if (!cat) b.aim = b.yaw + (rnd() - 0.5) * 1.6; } }
    }
    const turn = wrap((b.aim ?? b.yaw) - b.yaw), turned = b.act === 'sit' ? 0 : clamp(turn * 4, -K.turn, K.turn) * dt; b.yaw += b.act === 'sit' ? clamp(turn, -0.8 * dt, 0.8 * dt) : turned; if (Math.abs(turn) > 1.2 && b.act !== 'run') want *= 0.35;
    b.v += (want - b.v) * (1 - Math.exp(-dt * (b.kind === 'lizard' ? 20 : 5))); let went = 0;
    if (b.v > 0.05) { const l = b.v * dt, n = Math.ceil(l / 0.3); for (let i = 0; i < n; i++) { const p = body.move(b, (Math.sin(b.yaw) * l) / n, (Math.cos(b.yaw) * l) / n); went += Math.hypot(p.x - b.x, p.z - b.z); b.x = p.x; b.z = p.z; b.y = floor(p.x, p.z, b.y); } if (went < l * 0.35 && want) { b.stuck = (b.stuck ?? 0) + dt; if (b.stuck > 0.25) { b.stuck = 0; if (b.act === 'run') b.aim = b.yaw + (rnd() < 0.5 ? 1.3 : -1.3); else start(b, K.still[0], range(K.rest)); } } else b.stuck = 0; }
    const pace = clamp((b.v - K.walk) / (K.run - K.walk), 0, 1), s = K.size, k = 1 - Math.exp(-dt * 9); b.gait = (b.gait + went / (K.step * s * mix(1, 2.1, pace))) % 1;
    b.a = Math.sin(b.gait * TAU) * mix(K.swing[0], K.swing[1], pace) * clamp(b.v / (K.walk * 0.6), 0, 1); b.up = Math.max(0, Math.sin(b.gait * TAU + 0.9)) * K.hop * pace; b.head = mix(b.head, head, 1 - Math.exp(-dt * 4)); b.b = mix(b.b, tail, k);
    const e = 0.7 * s, rise = body.ground(b.x + Math.sin(b.yaw) * e, b.z + Math.cos(b.yaw) * e, b.y) - body.ground(b.x - Math.sin(b.yaw) * e, b.z - Math.cos(b.yaw) * e, b.y); b.pitch = mix(b.pitch, clamp(-rise / (2 * e), -0.5, 0.5) - Math.cos(b.gait * TAU + 0.9) * 0.16 * pace * +(K.hop > 0), k);
  }
  return { birds, mid: home, update(dt, hero) { for (const b of birds) one(b, dt, hero); } };
}
