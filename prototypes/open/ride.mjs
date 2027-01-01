// Menunggang binatang roh: memanggil, naik, berlari, lompat, dan turun. Tanpa DOM dan WebGL, supaya bisa diperiksa dengan `node ride.check.mjs`.
// Roh hanya lewat di tempat yang muat dan terbuka. Di aula, tempat sempit, dan papan tinggi ia bubar jadi huruf dan tokoh turun sendiri.
import { newPose, steed, stride } from './steed.mjs';
import { drop, travel } from './moves.mjs';
export const SPIRITS = { blackstag: 'Black stag', unicorn: 'Silver unicorn' };
const FIRST = 6, AGAIN = 2.5, QUICK = 1, GONE = 0.9, HOP = 0.55, WAIT = 15; // detik: panggilan pertama, berikutnya, di udara, bubar, naik ke pelana, roh menunggu tokoh yang menjauh
const STEP = 2.8, TROT = 6, GALLOP = 11.5, PUSH = 5.5, BRAKE = 9, LEAP = 8.6, HIPS = 1.02; // laju, percepatan, laju awal lompat, tinggi panggul di gambar tokoh
const FALL = 3, HALL = 5, ROOF = 16, TALL = 2, NOSE = 1.25, WIDE = 0.5; // jatuh minimal untuk panggilan cepat, setengah lebar dan tinggi atap yang dihitung aula, pemeriksaan kepala penunggang, moncong, setengah lebar badan
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

/** Jenis roh seorang pemain: acak sekali, lalu menetap. */
export function ownSpirit(store, random = Math.random) {
  const all = Object.keys(SPIRITS); let k = null; try { k = store.getItem('vastholm-spirit'); } catch { /* penyimpanan ditutup */ }
  if (!all.includes(k)) { k = all[Math.floor(random() * all.length)]; try { store.setItem('vastholm-spirit', k); } catch { /* penyimpanan ditutup */ } } return k;
}
/** indoors(x, z) = ruangan yang ditandai di peta (`indoors`). saddled() = gerak menunggang sudah diunduh. still = prefers-reduced-motion. */
export function spirit(body, kind, { indoors = () => false, saddled = () => true, still = false } = {}) {
  const m = { kind, state: 'away', form: 0, quick: false, met: false, x: 0, y: 0, z: 0, yaw: 0, bank: 0, lift: 0, hoof: 0, pose: newPose(), ride: null, t: 0, get riding() { return m.state === 'on' || m.state === 'hop'; } }; let pull = { x: 0, v: 0 }, caught = 0, from = null;
  const saddle = () => { m.mesh = steed(m.kind, m.pose); return m.pose.saddle[1] - HIPS; };
  /** Di bawah atap yang lebar. Gerbang dan lengkungan boleh dilewati. */
  const hall = (x, z, y) => [[0, 0], [HALL, 0], [-HALL, 0], [0, HALL], [0, -HALL]].every(([a, b]) => body.covered(x + a, z + b, y + 1, ROOF));
  /** Papan atau jembatan sempit: di kiri dan kanannya jatuh. */
  const narrow = (x, z, y, yaw) => [1, -1].every((q) => y - body.ground(x + Math.cos(yaw) * q * 1.1, z - Math.sin(yaw) * q * 1.1, y) > 1.5);
  const tight = (x, z, y, yaw) => { const s = Math.sin(yaw), c = Math.cos(yaw); return [[0, 0], [NOSE, 0], [-NOSE * 0.8, 0], [0.5, WIDE], [0.5, -WIDE]].some(([a, b]) => { const px = x + s * a + c * b, pz = z + c * a - s * b; return body.wall(px, pz, y + 0.5) || body.wall(px, pz, y + TALL); }); };
  const barred = (x, z, y, yaw) => indoors(x, z) || hall(x, z, y) || narrow(x, z, y, yaw);
  // Aturan gerak tokoh, ditambah badan binatang. Yang sudah terjepit boleh keluar.
  const big = { ...body, ledge: () => null, bold: (x, z, y, p) => body.bold(x, z, y, p) && (!tight(x, z, body.ground(x, z, y), m.yaw) || tight(p.x, p.z, p.y, m.yaw)) };
  const leave = () => { m.state = 'leave'; m.ride = null; m.lift = 0; };
  /** Turun dari pelana dengan lompatan kecil; kakinya mulai dari tinggi pelana. */
  const off = (p) => { const y = p.y + m.lift; if (!body.wall(p.x, p.z, y)) { p.y = y; p.air = true; p.from = m.y; p.fall = -2.2; } p.speed = Math.min(p.speed, 7.6); leave(); };
  function floorOf() { const s = Math.sin(m.yaw), c = Math.cos(m.yaw); m.pose.floor = (x, z) => clamp(body.ground(m.x + x * c + z * s, m.z + z * c - x * s, m.y + 0.4) - m.y, -0.5, 0.5); }
  floorOf();
  return Object.assign(m, {
    /** Panggil, atau lepaskan kalau sudah ada. Mengembalikan alasan kalau tidak bisa. */
    call(p) {
      if (m.state === 'on') { off(p); return null; } if (m.state === 'call') { leave(); return null; } if (m.state !== 'away') return null;
      const yaw = p.face, high = p.y - body.ground(p.x, p.z, p.y); Object.assign(m, { pose: newPose(), form: 0, t: 0, yaw, bank: 0, quick: false }); pull = { x: 0, v: 0 };
      if (p.hold != null || p.climb) return 'Both hands are busy.';
      if (p.air && high > FALL && saddled()) { m.lift = saddle(); m.quick = true; m.state = 'on'; p.y -= m.lift; p.from = p.y; Object.assign(m, { x: p.x, y: p.y, z: p.z }); floorOf(); return null; }
      if (barred(p.x, p.z, p.y, yaw)) return 'Your spirit will not come in here.';
      for (const a of [1.57, -1.57, 0.6, -0.6, 2.4, -2.4, 0, 3.14]) { // di samping dulu, lalu di depan atau di belakang
        const x = p.x + Math.sin(yaw + a) * 1.9, z = p.z + Math.cos(yaw + a) * 1.9, y = body.ground(x, z, p.y + 0.8);
        if (Math.abs(y - p.y) < 1.2 && !body.deep(x, z, y) && !tight(x, z, y, yaw) && !barred(x, z, y, yaw)) { Object.assign(m, { x, y, z, state: 'call' }); floorOf(); return null; }
      }
      return 'There is no room for your spirit here.';
    },
    /** Gerak selama menunggang, pengganti travel + drop tokoh. (dx, dz) = arah yang diminta, push 0..1. Mengembalikan jarak tempuh. */
    move(p, dx, dz, on, run, push, dt, rush = 1, toGo = Infinity) {
      const off_ = on ? wrap(Math.atan2(dx, dz) - p.face) : 0, turn = clamp(off_, -1, 1) * mix(5, 2.6, clamp(p.speed / GALLOP)) * dt; if (on) p.face += Math.abs(turn) > Math.abs(off_) ? off_ : turn; m.yaw = p.face;
      const want = on ? Math.min(run ? GALLOP : push < 0.7 ? STEP : TROT, Math.max(1, toGo * 1.6)) * clamp(Math.cos(off_) * 1.3, 0.12, 1) : 0, was = p.speed; p.speed += clamp(want - p.speed, -BRAKE * dt, PUSH * dt); if (!on && p.speed < 0.15) p.speed = 0;
      const total = p.speed * rush * dt, sx = Math.sin(p.face), sz = Math.cos(p.face), tired = p.tired, y0 = p.y; p.tired = true; /* roh tidak memanjat tebing */ const went = travel(p, big, sx, sz, total, dt, rush > 1); p.tired = tired;
      drop(p, body.ground(p.x, p.z, p.y), dt, (y) => body.wall(p.x, p.z, y + TALL)); if (total > 0 && went < total * 0.3 && !p.air) p.speed = Math.max(Math.min(p.speed, 1), p.speed - 30 * dt);
      const k = 1 - Math.exp(-dt * 6), slope = p.air ? clamp(p.fall * 0.03, -0.3, 0.3) : clamp(Math.atan2(y0 - p.y, Math.max(went, 0.02)), -0.45, 0.45) * (went > 0.01 ? 0.7 : 0);
      m.pose.tilt = mix(m.pose.tilt ?? 0, slope, k); m.bank = mix(m.bank, clamp((-turn / dt) * p.speed * 0.006, -0.13, 0.13), k); m.pose.bend = mix(m.pose.bend, clamp(turn / dt / 3, -1, 1) * 0.5, k); m.pose.look = mix(m.pose.look, clamp(off_, -0.7, 0.7), k);
      pull.v += ((-((p.speed - was) / dt) * 0.008 - pull.x) * 60 - pull.v * 7) * dt; pull.x += pull.v * dt;
      // Di depan aula atau papan sempit roh bubar; begitu juga di celah yang hanya muat untuk tokoh.
      const ahead = 0.6 + p.speed * 0.12, nx = p.x + sx * ahead, nz = p.z + sz * ahead; caught = on && total > 0 && went < total * 0.25 && !p.air && body.bold(p.x + sx * 0.3, p.z + sz * 0.3, p.y, p) ? caught + dt : 0;
      if (!p.air && (barred(p.x, p.z, p.y, p.face) || (on && barred(nx, nz, body.ground(nx, nz, p.y), p.face)) || caught > 0.35)) { caught = 0; off(p); }
      return went;
    },
    stop() { Object.assign(m, { state: 'away', form: 0, ride: null, lift: 0 }); },
    /** Lompatan binatang, lebih tinggi dari lompatan tokoh. */
    leap(p) { if (m.state !== 'on' || p.air) return; p.air = true; p.fall = -LEAP; },
    /** Majukan roh satu gambar; dipanggil setelah tokoh bergerak. */
    step(p, dt) {
      if (m.state === 'away') return; m.t += dt; const on = m.state === 'on', s = m.pose, v = on ? p.speed : 0;
      if (on) Object.assign(m, { x: p.x, y: p.y, z: p.z, yaw: p.face });
      if (!still) { stride(s, v, dt * (p.air && on ? 0.25 : 1)); if (!on) { const c = s.clock; s.look = Math.sin(c * 0.5) * 0.5; s.bend *= 1 - dt; } m.hoof += v > 0.3 && !(on && p.air) ? dt * (v < 4 ? 3.9 : v < 8.6 ? 2.8 : 5.4) : 0; /* ketukan kuku */ }
      const top = saddle();
      if (m.state === 'leave') { m.form -= dt / (still ? 0.2 : GONE); if (m.form <= 0) { m.form = 0; m.state = 'away'; } return; }
      if (m.state === 'call') {
        m.form = Math.min(1, m.form + dt / (still ? 0.3 : m.met ? AGAIN : FIRST)); const d = Math.hypot(p.x - m.x, p.z - m.z); if (m.form < 1) m.t = 0;
        if (m.t > WAIT || d > 40) leave(); else if (m.form === 1 && saddled() && d < 3.2 && Math.abs(p.y - m.y) < 1.5 && !p.air && !p.hold && !p.climb) { m.state = 'hop'; m.met = true; m.t = 0; from = [p.x, p.y, p.z, p.face]; p.speed = 0; }
      } else if (m.state === 'hop') {
        const k = Math.min(1, m.t / (still ? 0.01 : HOP)), e = ease(k); p.x = mix(from[0], m.x, e); p.z = mix(from[2], m.z, e); p.y = mix(from[1], m.y, e); p.face = from[3] + wrap(m.yaw - from[3]) * e; m.lift = top * e + Math.sin(Math.PI * k) * 0.4; if (k === 1) m.state = 'on';
      } else m.form = Math.min(1, m.form + dt / (still ? 0.1 : QUICK));
      if (m.state === 'on') {
        m.lift = top; const clip = v < 0.6 ? 'sit' : v < 4.4 ? 'ridewalk' : v < 8.6 ? 'ridetrot' : 'ridefast';
        m.ride = m.quick && m.form < 0.3 ? null : { clip, phase: still ? 0 : (clip === 'sit' ? s.clock / 2.4 : s.t) % 1, tilt: still ? 0 : clamp((s.tiltNow ?? 0) * 0.5 + pull.x, -0.12, 0.12) };
      }
    },
  });
}
