// Bahan suara yang dihitung sekali saat suara dinyalakan: derau, tetes hujan, derak api, gema, dan langkah kaki.
// Hanya langkah di batu dan papan kayu yang memakai rekaman; bunyi sintetisnya terdengar palsu (dinilai pemilik).
import { STONE, WOOD } from './steps.mjs';

const TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

/** Isi buffer stereo yang bisa diputar berulang tanpa sambungan terdengar. draw(put, n, kanal) menambah bunyi; ekor yang lewat akhir masuk lagi ke awal. */
function loop(ctx, seconds, draw, peak) {
  const n = Math.round(seconds * ctx.sampleRate), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); draw((i, v) => (d[i % n] += v), n, c); scale(d, peak); }
  return buf;
}
function scale(d, rms) { let s = 0; for (const v of d) s += v * v; const k = rms / Math.sqrt(s / d.length || 1); for (let i = 0; i < d.length; i++) d[i] *= k; }
/** Derau merah muda (Paul Kellet), awal dan akhirnya dileburkan. */
function pink(put, n, rate) {
  const fade = Math.round(rate * 0.8), b = [0, 0, 0]; let low = 0;
  for (let i = -2000; i < n + fade; i++) {
    const w = rnd(1, -1); b[0] = 0.99765 * b[0] + w * 0.099046; b[1] = 0.963 * b[1] + w * 0.2965164; b[2] = 0.57 * b[2] + w * 1.0526913;
    const v = b[0] + b[1] + b[2] + w * 0.1848; low += (v - low) * 0.0008; if (i < 0) continue;
    put(i, (v - low) * (i < fade ? Math.sin((i / fade) * Math.PI / 2) : i >= n ? Math.cos(((i - n) / fade) * Math.PI / 2) : 1));
  }
}
/** Satu tetes: gelembung kecil yang nadanya sedikit naik. */
function drop(put, at, rate, f, amp, decay, rise = 0.25) {
  const len = Math.round(decay * 6 * rate); let ph = rnd(TAU);
  for (let i = 0; i < len; i++) { const t = i / rate; ph += (TAU * f * (1 + rise * Math.min(1, t / (decay * 3)))) / rate; put(at + i, Math.sin(ph) * Math.exp(-t / decay) * Math.min(1, i / 12) * amp); }
}
/** Semburan derau pendek dengan nada rata-rata (lp) dan batas bawah (hp), 0..1 per sampel. */
function puff(put, at, rate, { amp, attack, decay, lp, hp = 0 }) {
  const len = Math.round((attack + decay * 6) * rate); let a = 0, b = 0;
  for (let i = 0; i < len; i++) { const t = i / rate; a += (rnd(1, -1) - a) * lp; b += (a - b) * hp; put(at + i, (hp ? a - b : a) * amp * (t < attack ? t / attack : Math.exp(-(t - attack) / decay))); }
}

export async function makeBuffers(ctx) {
  const R = ctx.sampleRate, rest = () => new Promise((f) => setTimeout(f)), out = {};
  out.wind = loop(ctx, 11, (put, n) => pink(put, n, R), 0.2); await rest();
  // Hujan deras = ribuan tetes jauh di atas desis tipis; `drops` = tetes dekat, terdengar satu-satu.
  out.rain = loop(ctx, 7, (put, n) => { let s = 0; for (let i = 0; i < n; i++) { const w = rnd(1, -1); s += (w - s) * 0.5; put(i, (w - s) * 0.05); } for (let i = 0; i < 7 * 1300; i++) drop(put, rnd(n) | 0, R, 900 * 9 ** rnd(), 0.06 + 0.3 * rnd() ** 6, 0.0012 + 0.003 * rnd(), 0.1); }, 0.12); await rest();
  out.drops = loop(ctx, 9, (put, n) => { for (let i = 0; i < 9 * 16; i++) { const at = rnd(n) | 0, a = 0.15 + rnd() ** 3; puff(put, at, R, { amp: a * 0.5, attack: 0.0005, decay: 0.004, lp: 0.6, hp: 0.15 }); if (rnd() < 0.55) drop(put, at + 200, R, 500 * 5 ** rnd(), a * 0.5, 0.008 + rnd(0.012)); } }, 0.05); await rest();
  out.fire = loop(ctx, 8, (put, n) => {
    let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (rnd(1, -1) - a) * 0.05; b += (a - b) * 0.004; const s = i / n; put(i, (a - b) * (0.35 + 0.18 * Math.sin(TAU * s * 5) + 0.12 * Math.sin(TAU * s * 13 + 1)) * Math.min(1, i / 400, (n - i) / 400)); }
    for (let i = 0; i < 46; i++) { const at = rnd(n) | 0, many = rnd() < 0.35 ? 5 : 1; for (let k = 0; k < many; k++) puff(put, at + ((k * rnd(0.05) * R) | 0), R, { amp: 0.25 + 0.95 * rnd() ** 3, attack: 0.0004, decay: 0.0015 + rnd(0.006), lp: rnd(0.7, 0.25), hp: 0.08 }); }
  }, 0.07); await rest();
  // Gema aula: meluruh sekitar lima detik, makin lama makin gelap.
  { const n = Math.round(5.5 * R), buf = (out.hall = ctx.createBuffer(2, n, R)); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let s = 0; for (let i = 0; i < n; i++) { const t = i / R; s += (rnd(1, -1) - s) * (0.06 + 0.5 * Math.exp(-t * 1.6)); d[i] = s * Math.exp(-t * 1.25) * Math.min(1, t / 0.03) * Math.min(1, (n - i) / 4000); } } }
  await rest();
  // Empat variasi langkah per jenis tanah.
  const heel = (put, k = 1) => { drop(put, 0, R, 105 + rnd(30), 0.8 * k, 0.018, -0.3); puff(put, 0, R, { amp: 0.7 * k, attack: 0.001, decay: 0.009, lp: 0.35, hp: 0.05 }); puff(put, (0.055 * R) | 0, R, { amp: 0.35 * k, attack: 0.002, decay: 0.012, lp: 0.3, hp: 0.05 }); };
  const grit = (put, count, span, o) => { for (let i = 0; i < count; i++) { const s = rnd(); puff(put, (s * span * R) | 0, R, { ...o, amp: o.amp * (0.3 + rnd()) * Math.sin(Math.PI * (0.12 + 0.88 * s)), decay: o.decay * rnd(1.4, 0.6) }); } };
  const splash = (put, k) => { puff(put, 300, R, { amp: 0.7 * k, attack: 0.012, decay: 0.045, lp: 0.7, hp: 0.25 }); for (let i = 0; i < 7; i++) drop(put, (rnd(0.16) * R) | 0, R, 500 * 4 ** rnd(), 0.13 * k, 0.007); };
  const soft = (put, amp, lp) => { drop(put, 0, R, 80 + rnd(20), 0.5, 0.02, -0.3); puff(put, 0, R, { amp, attack: 0.02, decay: 0.035, lp, hp: 0.03 }); puff(put, (0.07 * R) | 0, R, { amp: amp * 0.6, attack: 0.02, decay: 0.03, lp, hp: 0.03 }); };
  const load = (list) => Promise.all(list.map(async (b64) => { const d = (await ctx.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)).getChannelData(0), top = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0); return d.slice(Math.max(0, d.findIndex((v) => Math.abs(v) > top * 0.08) - 60)).map((v) => v / top); })), stone = await load(STONE), wood = await load(WOOD); // hening di depan dibuang supaya pas dengan gambar kaki
  const tread = (put, take, k = 1) => take.forEach((v, i) => put(i, v * k));
  const kinds = {
    stone: (p, i) => tread(p, stone[i]), wet: (p, i) => { tread(p, stone[i], 0.75); splash(p, 0.32); }, plank: (p, i) => { tread(p, wood[i]); splash(p, 0.12); }, puddle: (p) => { heel(p, 0.4); splash(p, 1.1); },
    gravel: (p) => { heel(p, 0.4); grit(p, 26, 0.13, { amp: 0.5, attack: 0.0006, decay: 0.004, lp: 0.45, hp: 0.12 }); },
    grass: (p) => soft(p, 0.8, 0.3), mud: (p) => { soft(p, 0.8, 0.22); splash(p, 0.35); }, sand: (p) => soft(p, 1.1, 0.16),
    snow: (p) => { soft(p, 0.3, 0.1); grit(p, 120, 0.2, { amp: 0.6, attack: 0.0005, decay: 0.0022, lp: 0.3, hp: 0.1 }); },
    ash: (p) => { soft(p, 0.7, 0.14); grit(p, 16, 0.15, { amp: 0.45, attack: 0.0006, decay: 0.004, lp: 0.3, hp: 0.08 }); },
  };
  out.steps = Object.fromEntries(Object.entries(kinds).map(([k, make]) => [k, [0, 1, 2, 3].map((take) => { const n = Math.round(0.42 * R), b = ctx.createBuffer(1, n, R), d = b.getChannelData(0); make((i, v) => { if (i < n) d[i] += v; }, take); scale(d, 0.05); return b; })]));
  return out;
}
