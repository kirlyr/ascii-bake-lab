// Suara dunia Vastholm: cuaca, api, langkah kaki, dan musik, dibuat browser (Web Audio). Hanya langkah di batu dan papan memakai rekaman CC0. Bawaannya MATI.
// Pasang: const sound = mountSound(); lalu tiap gambar sound.update({ x, y, z, yaw, moods, gait, phase, fires }).
import { makeBuffers } from './sound/buffers.mjs';
import { createScore } from './sound/score.mjs';
import { pathMask, OZ, RING } from './maps/rainhold.map.mjs';
import { AREAS, icy, road, worldLand } from './world.mjs';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rnd = (a, b) => a + Math.random() * (b - a);
/** Jarak ke The Glass Nave: 0 di dalam aula dan lorongnya. */
const fromHall = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - 65), Math.max(0, -16 - z, z - 108));
/** Hembusan angin 0..1, tidak pernah berulang persis. */
const wave = (t, s) => 0.5 + 0.25 * Math.sin(t * 0.41 + s) + 0.16 * Math.sin(t * 0.97 + s * 2.3) + 0.09 * Math.sin(t * 2.13 + s * 4.1);

/** Bunyi langkah di titik ini. y = tinggi kaki; lantai bangunan selalu batu. */
export function groundAt(x, z, y, [rain, snow, sand, ash]) {
  const [cx, cz] = AREAS.rainhold.at, town = Math.abs(x - cx) < RING.x && z - cz > RING.z0 + OZ && z - cz < RING.z1 + OZ; // di dalam tembok Rainhold jalannya batu, di luar papan kayu
  const built = y !== undefined && y > worldLand(x, z) + 0.05, way = Math.hypot(x - cx, z - cz) < AREAS.rainhold.map.edge ? pathMask(x - cx, z - cz - OZ) : road(x, z);
  if (built || fromHall(x, z) === 0) return rain > 0.4 ? 'wet' : 'stone';
  if (snow > 0.35) return icy(x, z) < 0 ? 'stone' : 'snow'; if (sand > 0.4) return 'sand'; if (ash > 0.4) return 'ash';
  if (way < 0 && !town && rain > 0.24) return 'plank'; if (way < 0) return rain > 0.55 ? 'wet' : 'gravel'; if (Math.abs(x) < 7 && z > 127 && z < 168) return 'gravel';
  return rain > 0.4 ? 'mud' : 'grass';
}

/** Mesin suara tanpa tombol. ctx boleh OfflineAudioContext (pemeriksaan). levels = { weather, fire, steps, music } 0..1, boleh diubah kapan saja. */
export async function createSound(ctx, levels = { weather: 1, fire: 1, steps: 1, music: 1 }) {
  const B = await makeBuffers(ctx), master = ctx.createGain(), limit = ctx.createDynamicsCompressor(), hall = ctx.createConvolver(), bus = {}, send = ctx.createGain();
  limit.threshold.value = -9; limit.ratio.value = 12; limit.attack.value = 0.003; limit.knee.value = 6; master.gain.value = 0.9; master.connect(limit).connect(ctx.destination);
  hall.buffer = B.hall;
  for (const k of Object.keys(levels)) { bus[k] = ctx.createGain(); bus[k].gain.value = levels[k]; bus[k].connect(master); }
  hall.connect(bus.music); // gema langkah punya jalur sendiri di bawah, supaya ikut tombol langkah
  const echo = ctx.createConvolver(); echo.buffer = B.hall; echo.connect(bus.steps); send.gain.value = 0; send.connect(echo);
  const loop = (buffer, to, { type, f = 1000, q = 0.7, rate = 1 } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; g.gain.value = 0; let b = null; if (type) { b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); } else s.connect(g); g.connect(to); s.start(0, rnd(0, buffer.duration)); return { s, g, b }; };
  const W = bus.weather, beds = {
    rain: loop(B.rain, W, { type: 'lowpass', f: 3000, q: 0.3 }), body: loop(B.wind, W, { type: 'lowpass', f: 420, q: 0.3, rate: 0.9 }), drops: loop(B.drops, W),
    air: loop(B.wind, W, { type: 'bandpass', f: 320, q: 0.7 }), howl: loop(B.wind, W, { type: 'bandpass', f: 560, q: 9, rate: 1.1 }), howl2: loop(B.wind, W, { type: 'bandpass', f: 830, q: 12, rate: 0.83 }),
    sand: loop(B.wind, W, { type: 'highpass', f: 2600, q: 0.4, rate: 1.2 }), deep: loop(B.wind, W, { type: 'lowpass', f: 170, q: 0.9, rate: 0.55 }), crust: loop(B.fire, W, { type: 'lowpass', f: 1400, rate: 0.62 }),
  };
  const slots = [0, 1, 2, 3].map(() => { const pan = ctx.createStereoPanner(); pan.connect(bus.fire); return { pan, ...loop(B.fire, pan, { rate: rnd(0.9, 1.1) }), at: null }; }), score = createScore(ctx, bus.music, hall);
  const set = (p, v, t, k = 0.25) => p.setTargetAtTime(v, t, k); let beat = 0, last = -1, storm = 0, first = true;
  const thunder = (t, k) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = B.wind; s.playbackRate.value = 0.5; f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(70, t + 6); g.gain.setValueAtTime(0, t); let at = t; for (let i = 0; i < 5; i++) { at += rnd(0.25, 1); g.gain.linearRampToValueAtTime(k * rnd(0.35, 1) / (1 + i * 0.35), at); } g.gain.exponentialRampToValueAtTime(1e-4, at + 4); s.connect(f).connect(g).connect(W); s.start(t, rnd(0, 4), 12); };
  const step = (kind, t, run) => { const l = B.steps[kind], s = ctx.createBufferSource(), g = ctx.createGain(); let i = (Math.random() * 4) | 0; if (i === last) i = (i + 1) % 4; last = i; s.buffer = l[i]; s.playbackRate.value = rnd(0.93, 1.07) * (run ? 1.06 : 1); g.gain.value = (run ? 0.62 : 0.4) * rnd(0.85, 1.1); s.connect(g); g.connect(bus.steps); g.connect(send); s.start(t); };
  return {
    levels,
    update({ x, y, z, yaw = 0, moods, gait = 'idle', phase = 0, fires = [] }) {
      const t = ctx.currentTime, [rain, snow, sand, ash] = moods, calm = Math.max(0, 1 - rain - snow - sand - ash), d = fromHall(x, z), inside = smooth(14, 0, d), k = first ? 0.05 : 0.25, a = wave(t, 1), b = wave(t * 1.3, 7), go = (bed, v) => set(bed.g.gain, v, t, k); first = false;
      for (const n of Object.keys(bus)) set(bus[n].gain, levels[n], t, 0.1);
      // Hujan: tetes satu-satu dulu, baru desis, baru deras.
      go(beds.drops, 0.36 * smooth(0.02, 0.3, rain)); go(beds.rain, 0.16 * smooth(0.12, 1, rain) * (0.88 + 0.24 * a)); set(beds.rain.b.frequency, 2400 + 6500 * rain, t, k); go(beds.body, 0.14 * smooth(0.4, 1, rain));
      // Angin: pelan di padang, melolong di salju, menderu di gurun. Di dalam aula hampir hilang.
      const blow = (calm * 0.1 + rain * 0.08 + snow * 0.4 + sand * 0.26 + ash * 0.1) * (1 - 0.65 * inside); go(beds.air, blow * (0.35 + 1.1 * a)); set(beds.air.b.frequency, 230 + (180 + 260 * (snow + sand)) * a, t, 0.4);
      go(beds.howl, (snow * 0.75 + sand * 0.12 + calm * 0.04 * (1 - inside)) * a * a); set(beds.howl.b.frequency, 420 + 330 * a, t, 0.5); go(beds.howl2, snow * 0.65 * b * b); set(beds.howl2.b.frequency, 660 + 420 * b, t, 0.5);
      go(beds.sand, sand * (0.05 + 0.26 * a * a)); go(beds.deep, ash * (0.24 + 0.12 * a) + sand * 0.12); go(beds.crust, ash * 0.2);
      if (rain > 0.75) { storm ||= t + rnd(12, 30); if (t > storm) { thunder(t, rnd(0.5, 1)); storm = t + rnd(35, 90); } } else storm = 0;
      // Api terdekat: makin keras saat didekati, dari arah yang benar terhadap kamera.
      const seen = fires.map((q) => q.f ?? q); for (const s of slots) if (s.at && !seen.includes(s.at)) { go(s, 0); s.at = null; s.free = t + 1; }
      for (const f of seen) { const s = slots.find((o) => o.at === f) ?? slots.find((o) => !o.at && !(o.free > t)); if (!s) continue; s.at = f; const dx = f[0] - x, dz = f[2] - z, r = Math.hypot(dx, dz, y === undefined ? 0 : f[1] - y); go(s, (0.5 * Math.sqrt(f[3])) / (1 + (r / 4.5) ** 2) * smooth(48, 26, r)); set(s.pan.pan, clamp(((dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(r, 4)) * 0.8, -0.8, 0.8), t, 0.1); }
      // Kaki menyentuh tanah di gambar ke-2 dan ke-6 dari delapan gambar per putaran.
      set(send.gain, 0.16 * inside, t, 0.2); const n = gait === 'idle' ? -1 : Math.floor((phase - 2) / 4); if (n >= 0 && n !== beat) step(groundAt(x, z, y, moods), t, gait === 'run'); beat = n;
      // Musik: The Glass Nave terdengar dari jauh lewat temboknya, wilayah lain hanya setelah benar-benar sampai.
      const near = (v) => smooth(0.55, 1, v); score.update({ nave: calm * (1 - smooth(6, 105, d)), rainhold: near(rain), span: near(snow), reach: near(sand), ember: near(ash) }, smooth(34, 0, d));
    },
  };
}

const KEY = 'ascii-sound', CSS = '#sound{position:fixed;right:24px;top:128px;z-index:2;border:1px solid var(--line,#ffffff2e);background:#141312cc}#sound[aria-pressed=true]{color:var(--gold,#d4a64a)}@media (max-width:720px){#sound{right:16px;top:64px}}';
/** Tombol Sound + mesin suara. Pilihan diingat di browser; browser baru mengizinkan bunyi setelah klik atau tombol pertama. */
export function mountSound({ parent = document.body, levels } = {}) {
  let on = false, ctx = null, engine = null; try { on = localStorage.getItem(KEY) === '1'; } catch { /* penyimpanan diblokir: mulai mati */ }
  const button = Object.assign(document.createElement('button'), { id: 'sound', type: 'button' }), label = () => { button.textContent = on ? '♪ Sound on' : '♪ Sound off'; button.setAttribute('aria-pressed', on); };
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); parent.append(button); label();
  const sync = () => { if (on && !document.hidden) { if (!ctx) { ctx = new AudioContext({ latencyHint: 'interactive' }); createSound(ctx, levels).then((e) => (engine = e)).catch((e) => console.error('sound:', e)); } ctx.resume().catch(() => {}); } else ctx?.suspend(); };
  button.onclick = () => { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* berlaku sampai halaman ditutup */ } label(); sync(); button.blur(); };
  const wake = () => { if (on && ctx?.state !== 'running') sync(); }; addEventListener('pointerdown', (e) => { if (e.target !== button) wake(); }); addEventListener('keydown', wake); document.addEventListener('visibilitychange', () => { if (ctx) sync(); });
  return { update(s) { if (on && engine && ctx.state === 'running') engine.update(s); }, get on() { return on; }, get state() { return ctx?.state ?? 'none'; } };
}
