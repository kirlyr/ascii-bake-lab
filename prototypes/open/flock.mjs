// Perilaku burung: hinggap, berjalan, mematuk, kabur dari tokoh, dan melayang. Tanpa DOM dan WebGL, supaya bisa diperiksa dengan `node flock.check.mjs`.
// Data ada di file peta (koordinat lokal): creatures: [{ kind, n, ground: [x, z, jari-jari], perches: [[x, z, y permukaan yang terlihat]] } atau { kind, n, circle: [x, z, jari-jari, tinggi], looks }]
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const KINDS = {
  crow: { size: 1.4, speed: 8.5, turn: 1.5, climb: 4, beat: 3.6, rest: [0.6, 2], work: [1.5, 4], shy: 6.5 },
  dove: { size: 1.45, speed: 8, turn: 1.2, climb: 4, beat: 4.2, rest: [0.4, 1.4], work: [2, 5], shy: 6 },
  eagle: { size: 6.4, speed: 13, turn: 0.62, climb: 5, beat: 1.05, rest: [5, 11], work: [2, 3.2], shy: 0 },
};
/** Satu kawanan. body = tabrakan (solid.mjs), land = tinggi tanah, [ox, oz] = titik asal area. */
export function flock(spec, [ox, oz], body, land, rnd = Math.random) {
  const K = KINDS[spec.kind], range = ([a, b]) => mix(a, b, rnd()), birds = [], floor = (x, z, y) => body.ground(x, z, y ?? land(x, z) + 0.6);
  const perches = (spec.perches ?? []).map(([x, z, y]) => ({ x: x + ox, z: z + oz, y, who: null })), g = spec.ground && { x: spec.ground[0] + ox, z: spec.ground[1] + oz, r: spec.ground[2] };
  const spot = () => { for (let i = 0; i < 12; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * g.r, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r, y = floor(x, z); if (Math.abs(y - floor(g.x, g.z)) < 1.2 && !body.wall(x, z, y)) return { x, z, y }; } return { x: g.x, z: g.z, y: floor(g.x, g.z) }; };
  const free = () => perches.filter((p) => !p.who), circle = spec.circle && { x: spec.circle[0] + ox, z: spec.circle[1] + oz, r: spec.circle[2], y: spec.circle[3] };
  for (let i = 0; i < spec.n; i++) {
    const b = { kind: spec.kind, size: K.size * (spec.big ?? 1) * mix(0.92, 1.1, rnd()), yaw: rnd() * TAU, pitch: 0, bank: 0, head: 0, a: 0, b: 0, fold: 1, legs: 1, beat: rnd(), wait: range([0.5, 4]), stay: range([12, 40]), fear: -1, act: '' };
    if (circle) { const t = (i / spec.n) * TAU + rnd() * 0.6; Object.assign(b, { state: 'soar', x: circle.x + Math.cos(t) * circle.r, z: circle.z + Math.sin(t) * circle.r, y: circle.y, yaw: -t, r: circle.r * mix(0.8, 1.15, rnd()), high: circle.y + (rnd() - 0.5) * 5 * (spec.n > 1), fold: 0, legs: 0, rest: 1, look: range([6, 14]), flap: 0, turning: 0 }); }
    else { const p = g && (i < spec.n * 0.6 || !free().length) ? null : free()[Math.floor(rnd() * free().length)], s = p ?? spot(); if (p) p.who = b; Object.assign(b, { state: 'stand', perch: p, x: s.x, y: s.y, z: s.z }); }
    birds.push(b);
  }
  /** Jalur lengkung dari tempat berdiri ke tujuan. blocked = ada benda di tengah jalannya. */
  const route = (b, to, lift) => {
    const d = Math.hypot(to.x - b.x, to.z - b.z), h = Math.max(b.y, to.y) + lift + d * 0.12, P = [[b.x, b.y, b.z], [mix(b.x, to.x, 0.25), h, mix(b.z, to.z, 0.25)], [mix(b.x, to.x, 0.8), mix(to.y, h, 0.7), mix(b.z, to.z, 0.8)], [to.x, to.y, to.z]];
    const at = (t) => { const u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1, 2].map((i) => P.reduce((s, p, k) => s + p[i] * w[k], 0)); };
    let long = 0, blocked = false, was = at(0.04); for (let i = 1; i <= 8; i++) { const p = at(0.04 + i * 0.115), v = p.map((q, k) => q - was[k]), l = Math.hypot(...v); if (body.reach(was, v.map((q) => q / l), l) < l - 0.05) blocked = true; long += l; was = p; } return { at, long, blocked };
  };
  const leave = (b, hero, home) => {
    const safe = (p) => dist(p, hero) > 13, list = home ? [spot()] : free().filter((p) => p !== b.perch).sort((p, q) => (safe(q) - safe(p)) || (dist(p, b) * (0.6 + rnd()) - dist(q, b) * (0.6 + rnd()))).slice(0, 8); if (!list.length) return false;
    let best = null; for (const to of list) for (const lift of [1.5, 5, 10]) { if (best) break; const r = route(b, to, lift); if (!r.blocked) best = [to, r]; } if (!best) { if (home) return false; best = [list[0], route(b, list[0], 14)]; }
    if (b.perch) b.perch.who = null; b.perch = home ? null : best[0]; if (b.perch) b.perch.who = b; Object.assign(b, { state: 'fly', path: best[1], t: 0, fear: -1, act: '', pant: 1 }); return true;
  };
  /** Sayap: naik turun, ujungnya tertinggal. power 0 = membentang diam. */
  const wings = (b, dt, power, lift = 0.1) => { b.beat = (b.beat + dt * K.beat * mix(0.6, 1, power)) % 1; const s = b.beat * TAU, k = 1 - Math.exp(-dt * 12), big = b.kind === 'eagle' ? 0.55 : 0.85; b.a = mix(b.a, lift + Math.sin(s) * big * power + 0.06 * power, k); b.b = mix(b.b, -lift * 0.4 + Math.sin(s - 1.1) * big * 0.75 * power, k); };
  function stand(b, dt, hero) {
    const d = dist(b, hero), near = Math.abs(hero.y - b.y) < 5, shy = K.shy * (hero.speed > 5 ? 1.45 : hero.speed > 0.5 ? 1 : 0.55); b.wait -= dt; b.stay -= dt;
    if (b.fear < 0 && near && d < shy) { b.fear = rnd() * 0.22; for (const o of birds) if (o !== b && o.state === 'stand' && o.fear < 0 && dist(o, b) < 6) o.fear = 0.1 + rnd() * 0.6; } // satu kaget, yang lain ikut
    if (b.fear >= 0 && (b.fear -= dt) < 0) { if (!leave(b, hero, false)) b.fear = -1; return; }
    const k = 1 - Math.exp(-dt * 9); b.fold = mix(b.fold, 1, k); b.legs = mix(b.legs, 1, k); b.a = mix(b.a, 0, k); b.b = mix(b.b, 0, k); b.bank = mix(b.bank, 0, k);
    if (b.stay < 0) { b.stay = range([14, 45]); const low = birds.filter((o) => !o.perch).length; if (b.perch && g && low < birds.length * 0.7 && dist(g, hero) > g.r + 11) { if (leave(b, hero, true)) return; } else if (perches.length && rnd() < 0.5 && leave(b, hero, false)) return; }
    if (b.wait < 0) { // kegiatan kecil berikutnya
      const p = rnd(); b.act = d < shy * 1.6 && near ? 'watch' : b.perch ? (p < 0.75 ? 'look' : 'preen') : p < 0.4 ? 'peck' : p < 0.75 ? 'walk' : 'look'; b.wait = b.act === 'peck' ? range([1.2, 2.6]) : b.act === 'walk' ? range([0.8, 2]) : range([1, 4]); b.t = 0; b.aim = b.yaw + (rnd() - 0.5) * (b.perch ? 1.2 : 2.6);
      if (b.act === 'walk' && Math.hypot(b.x - g.x, b.z - g.z) > g.r) b.aim = Math.atan2(g.x - b.x, g.z - b.z); if (b.act === 'watch') { b.aim = Math.atan2(hero.x - b.x, hero.z - b.z) + 0.7; b.wait = 0.8; }
    }
    b.t = (b.t ?? 0) + dt; b.yaw += wrap((b.aim ?? b.yaw) - b.yaw) * (1 - Math.exp(-dt * 6)); let head = 0, pitch = -0.42;
    if (b.act === 'peck') { const s = Math.max(0, Math.sin(b.t * 7)); head = 0.75 * s; pitch = 0.1 + 0.45 * s; } else if (b.act === 'preen') head = 0.8; else if (b.act === 'watch') pitch = -0.6;
    else if (b.act === 'walk') { const v = 0.75 * dt, x = b.x + Math.sin(b.yaw) * v, z = b.z + Math.cos(b.yaw) * v, y = floor(x, z, b.y + 0.2); if (Math.abs(y - b.y) < 0.3 && !body.wall(x, z, y)) { b.x = x; b.z = z; b.y = y; } else b.wait = 0; pitch = -0.25; head = 0.22 * Math.sin(b.t * 13); }
    b.head = mix(b.head, head, 1 - Math.exp(-dt * 18)); b.pitch = mix(b.pitch, pitch, 1 - Math.exp(-dt * 10));
  }
  function fly(b, dt) {
    b.t += dt; const total = b.path.long / K.speed + 0.5, u = clamp(b.t / total, 0, 1), s = u * mix(0.75 + 0.25 * u, 1, smooth(0.5, 1, u)), p = b.path.at(s), v = [p[0] - b.x, p[1] - b.y, p[2] - b.z], flat = Math.hypot(v[0], v[2]), k = 1 - Math.exp(-dt * 8);
    if (flat > 1e-4) { const turn = wrap(Math.atan2(v[0], v[2]) - b.yaw) * k; b.yaw += turn; b.bank = mix(b.bank, clamp(-turn / dt * 0.35, -0.7, 0.7), k); } const flare = smooth(0.86, 0.98, u); b.pitch = mix(b.pitch, flare ? -0.75 * flare : clamp(-Math.atan2(v[1], flat) * 0.7, -0.7, 0.5), k);
    [b.x, b.y, b.z] = p; b.fold = mix(b.fold, 0, 1 - Math.exp(-dt * 16)); b.legs = mix(b.legs, u > 0.88 || b.t < 0.15 ? 1 : 0, k); b.head = mix(b.head, 0, k); wings(b, dt, u < 0.62 ? 1 : flare ? 0.8 : 0.12 + 0.88 * smooth(0.75, 0.62, u), 0.16);
    if (u === 1) { Object.assign(b, { state: 'stand', act: 'look', wait: range([0.6, 2]), stay: range([14, 45]), aim: b.yaw }); }
  }
  function soar(b, dt, hero) {
    // Elang sesekali turun melintas di atas tokoh, lalu kembali ke lingkarannya.
    const c = circle, away = Math.hypot(hero.x - c.x, hero.z - c.z); if (spec.looks && !b.goal && (b.look -= dt) < 0 && away < spec.looks) b.goal = 12; let to;
    if (b.goal > 0) { b.goal -= dt; to = { x: hero.x, y: hero.y + 8.5, z: hero.z }; if (dist(b, hero) < 7 || b.goal <= 0 || away > spec.looks) { b.goal = 0; b.look = range([22, 40]); } }
    else { const t = Math.atan2(b.z - c.z, b.x - c.x) + 0.62; to = { x: c.x + Math.cos(t) * b.r, y: b.high + Math.sin(t * 2 + b.r) * 2.2, z: c.z + Math.sin(t) * b.r }; }
    const want = clamp(wrap(Math.atan2(to.x - b.x, to.z - b.z) - b.yaw) * 1.6, -K.turn, K.turn); b.turning = mix(b.turning, want, 1 - Math.exp(-dt * 2.2)); b.yaw += b.turning * dt;
    const up = clamp((Math.max(to.y, land(b.x, b.z) + 5) - b.y) * 0.6, -K.climb, K.climb); b.rise = mix(b.rise ?? 0, up, 1 - Math.exp(-dt * 1.6)); b.x += Math.sin(b.yaw) * K.speed * dt; b.z += Math.cos(b.yaw) * K.speed * dt; b.y += b.rise * dt;
    b.bank = mix(b.bank, clamp(-b.turning * 0.95, -0.85, 0.85), 1 - Math.exp(-dt * 3)); b.pitch = mix(b.pitch, -b.rise * 0.05, 1 - Math.exp(-dt * 3)); if ((b.rest -= dt) < 0) { b.flap = b.flap ? 0 : 1; b.rest = range(b.flap ? K.work : K.rest); }
    b.pow = mix(b.pow ?? 0, Math.max(b.flap, +(b.rise > K.climb * 0.6)), 1 - Math.exp(-dt * 4)); wings(b, dt, b.pow, b.kind === 'eagle' ? 0.13 : 0.2);
  }
  return { birds, circle, perches, mid: circle ?? g ?? perches[0], update(dt, hero) { for (const b of birds) if (b.state === 'soar') soar(b, dt, hero); else if (b.state === 'fly') fly(b, dt); else stand(b, dt, hero); } };
}
