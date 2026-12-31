// Musik Vastholm, disusun sendiri dan dimainkan langsung oleh browser. Kelima wilayah memakai satu tema: The Glass Nave memainkannya utuh dan
// tipis, tiap wilayah lain hanya sepotong dengan alat musiknya sendiri. Di jalan antararea musiknya hilang, tinggal cuaca.
const midi = (n) => 440 * 2 ** ((n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[(Math.random() * l.length) | 0];

/** Tema: empat bagian, tiap bagian = akor (dari bawah) dan nada [ketukan, nada MIDI, panjang]. D minor alami. */
const THEME = [
  { chord: [38, 45, 57, 64], line: [[1, 69, 2], [3, 74, 2], [5, 76, 1], [6, 77, 3], [9, 76, 4]] },
  { chord: [41, 48, 57, 60], line: [[1, 74, 2], [3, 72, 2], [5, 69, 5]] },
  { chord: [34, 46, 53, 62], line: [[1, 70, 2], [3, 74, 2], [5, 81, 3], [8, 79, 1], [9, 77, 4]] },
  { chord: [38, 45, 53, 57], line: [[1, 76, 2], [3, 77, 1], [4, 76, 1], [5, 74, 6]] },
];
const BEAT = 0.95, BAR = 13;

export function createScore(ctx, dry, hall) {
  const bus = (wet, direct) => { const g = ctx.createGain(), w = ctx.createGain(), d = ctx.createGain(); g.gain.value = 0; w.gain.value = wet; d.gain.value = direct; g.connect(w).connect(hall); g.connect(d).connect(dry); return g; };
  const osc = (type, f, t, end, to, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o; };
  const swell = (t, attack, hold, release, level, to) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setValueAtTime(level, t + attack + hold); g.gain.exponentialRampToValueAtTime(1e-4, t + attack + hold + release); g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };

  /** Gelas yang digesek: hampir sinus murni, dua sumber yang berbeda sedikit sehingga berdenyut pelan. */
  const glass = (to, n, t, len, k) => { const f = midi(n), g = swell(t, 0.35, len * 0.5, 2.6, 0.075 * k, to), end = t + len + 4; for (const [r, a, d] of [[1, 1, -2], [1, 0.6, 3], [2.004, 0.16, 0], [3.01, 0.05, 0]]) { const p = ctx.createGain(); p.gain.value = a; p.connect(g); osc('sine', f * r, t, end, p, d); } };
  /** Paduan suara jauh: gergaji disaring di dua formant vokal "o". */
  const choir = (to, n, t, len, k) => { const f = midi(n), g = swell(t, 4, len - 4, 5, 0.05 * k, to), end = t + len + 6, low = filter('bandpass', 430, 1.6, g), high = ctx.createGain(); high.gain.value = 0.35; high.connect(g); const top = filter('bandpass', 850, 5, high); for (const d of [-9, 1, 8]) { const o = osc('sawtooth', f, t, end, low, d); o.connect(top); const v = ctx.createGain(); v.gain.value = 5; osc('sine', rnd(4.2, 5.4), t, end, v); v.connect(o.detune); } };
  /** Lonceng: nada-nada sampingan yang meluruh dengan laju berbeda. */
  const bell = (to, n, t, k, long = 7) => { const f = midi(n); for (const [r, a, d] of [[0.5, 0.5, 1], [1, 1, 0.8], [1.19, 0.55, 0.6], [1.5, 0.25, 0.5], [2, 0.6, 0.45], [2.51, 0.2, 0.3], [3.01, 0.18, 0.22], [4.17, 0.1, 0.12]]) { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * k * 0.07, t + 0.006); g.gain.exponentialRampToValueAtTime(1e-5, t + long * d); g.connect(to); osc('sine', f * r, t, t + long * d, g, rnd(-3, 3)); } };
  /** Senar petik (Karplus-Strong), dihitung sekali per nada. */
  const strings = new Map();
  const pluck = (to, n, t, k) => {
    if (!strings.has(n)) { const R = ctx.sampleRate, len = (R * 2.6) | 0, b = ctx.createBuffer(1, len, R), d = b.getChannelData(0), p = R / midi(n) - 0.5, m = Math.floor(p), z = new Float32Array(m + 1); let s = 0, last = 0, was = 0; for (let i = 0; i <= m; i++) { s += (rnd(-1, 1) - s) * 0.45; z[i] = s; } const a = (1 - (p - m)) / (1 + (p - m)); let ap = 0; for (let i = 0; i < len; i++) { const j = i % m, x = z[j], y = (x + last) * 0.4985; last = x; const q = a * (y - ap) + was; was = y; ap = q; z[j] = q; d[i] = x * Math.min(1, (len - i) / 3000); } strings.set(n, b); }
    const o = ctx.createBufferSource(), g = ctx.createGain(); o.buffer = strings.get(n); g.gain.value = 0.42 * k; o.connect(g).connect(to); o.start(t);
  };
  /** Suling: satu napas untuk seluruh frasa, nadanya meluncur. */
  const flute = (to, line, t, k) => {
    const len = Math.max(...line.map(([b, , d]) => b + d)) * BEAT, end = t + len + 1.5, g = ctx.createGain(), body = ctx.createGain(); g.gain.value = 1; g.connect(to); body.gain.setValueAtTime(0, t); body.connect(g);
    const o = osc('triangle', midi(line[0][1]), t, end, filter('lowpass', 1500, 0.4, body)), v = ctx.createGain(); v.gain.setValueAtTime(0, t); osc('sine', 4.8, t, end, v); v.connect(o.detune);
    for (const [b, n, d] of line) { const s = t + b * BEAT, e = s + d * BEAT; o.frequency.setTargetAtTime(midi(n), s, 0.05); body.gain.setTargetAtTime(0.085 * k, s, 0.13); body.gain.setTargetAtTime(0.05 * k, e - 0.35, 0.12); v.gain.setTargetAtTime(2, s, 0.05); v.gain.setTargetAtTime(d > 1.5 ? 20 : 8, s + 0.5, 0.4); }
    body.gain.setTargetAtTime(0, t + len - 0.1, 0.3);
  };
  /** Tiupan rendah yang membuka pelan. */
  const horn = (to, n, t, len, k) => { const g = swell(t, 2.2, len - 2, 3, 0.11 * k, to), f = filter('lowpass', 130, 0.8, g); f.frequency.setValueAtTime(130, t); f.frequency.linearRampToValueAtTime(620, t + 2.8); f.frequency.linearRampToValueAtTime(160, t + len + 3); for (const d of [-6, 5]) osc('sawtooth', midi(n), t, t + len + 4, f, d); };
  /** Besi dipukul di kejauhan. */
  const iron = (to, t, k) => { const f = rnd(150, 190); for (const [r, a, d] of [[1, 0.7, 2.4], [2.76, 0.6, 1.6], [5.4, 0.35, 0.8], [8.93, 0.12, 0.35]]) { const g = ctx.createGain(); g.gain.setValueAtTime(a * k * 0.06, t); g.gain.exponentialRampToValueAtTime(1e-5, t + d); g.connect(to); osc('sine', f * r, t, t + d, g); } };

  // --- The Glass Nave: dengung organ, paduan suara, dan gelas ---
  const nave = bus(0.9, 0.45), veil = filter('lowpass', 6000, 0.3, nave); let part = 0;
  for (const [n, k] of [[38, 0.03], [45, 0.02], [50, 0.012]]) for (const d of [-3, 3]) { const g = ctx.createGain(); g.gain.value = k; g.connect(veil); const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = midi(n); o.detune.value = d; o.connect(g); o.start(); }
  const holy = (t) => {
    const { chord, line } = THEME[part % 4], len = BAR * BEAT; chord.slice(1).forEach((n, i) => choir(veil, n, t, len, [0.9, 0.8, 0.5][i]));
    if (part % 8 < 6) for (const [b, n, d] of line) glass(veil, n, t + b * BEAT + rnd(-0.04, 0.04), d * BEAT, rnd(0.8, 1)); // dua dari delapan bagian hanya paduan suara
    part++; return len;
  };
  // --- Wilayah lain: satu frasa pendek, lalu diam lama ---
  const play = (line, note) => { for (const [b, n, d] of line) note(n, b, d); return Math.max(...line.map(([b, , d]) => b + d)) * BEAT; };
  const LUTE = [[[0, 50, 1], [0.5, 57, 1], [1, 62, 1], [2, 65, 1], [3, 64, 1], [4, 62, 3]], [[0, 45, 1], [0.5, 57, 1], [1, 62, 1], [2, 64, 1], [2.5, 65, 1], [3, 64, 1], [4, 60, 1], [5, 57, 3]], [[0, 46, 1], [0.5, 53, 1], [1, 58, 1], [2, 62, 1], [3, 69, 2], [4.5, 67, 1], [5, 65, 3]]];
  const BELLS = [[[0, 62, 4], [4, 60, 4], [8, 57, 6]], [[0, 50, 8]], [[0, 69, 3], [3, 62, 6]]];
  const FLUTE = [[[0, 69, 2], [2, 70, 0.5], [2.5, 69, 2], [5, 67, 1], [6, 65, 1], [7, 69, 4]], [[0, 62, 1.5], [1.5, 63, 0.5], [2, 62, 2], [4.5, 65, 1], [5.5, 63, 1], [6.5, 62, 4]], [[0, 74, 3], [3, 72, 0.7], [3.7, 70, 0.7], [4.4, 69, 4]]];
  const HORN = [[[0, 38, 5], [6, 45, 5]], [[0, 41, 4], [5, 38, 7]], [[0, 34, 5], [6, 38, 6]]];
  const tracks = {
    nave: { out: nave, level: 0.36, gap: () => 0, play: holy },
    rainhold: { out: bus(0.35, 0.8), level: 0.36, gap: () => rnd(9, 18), play: (t, to) => play(pick(LUTE), (n, b) => pluck(to, n, t + b * BEAT * 0.72 + rnd(0, 0.03), rnd(0.7, 1))) },
    span: { out: bus(1, 0.25), level: 0.7, gap: () => rnd(9, 20), play: (t, to) => play(pick(BELLS), (n, b) => bell(to, n, t + b * BEAT, rnd(0.6, 0.9), 9)) },
    reach: { out: bus(0.6, 0.5), level: 0.4, gap: () => rnd(12, 24), play: (t, to) => { const l = pick(FLUTE); flute(to, l, t, 1); return Math.max(...l.map(([b, , d]) => b + d)) * BEAT; } },
    ember: { out: bus(0.6, 0.6), level: 0.36, gap: () => rnd(8, 16), play: (t, to) => { if (Math.random() < 0.7) for (let i = 0, n = pick([1, 2, 3]); i < n; i++) iron(to, t + 3 + i * BEAT * 2, rnd(0.5, 0.9) / (1 + i * 0.4)); return play(pick(HORN), (n, b, d) => horn(to, n, t + b * BEAT, d * BEAT, 1)); } },
  };
  for (const [k, s] of Object.entries(tracks)) s.next = k === 'nave' ? 0 : -1;
  return {
    /** want = { nave, rainhold, span, reach, ember } 0..1; open = 0 di luar tembok .. 1 di dalam aula. */
    update(want, open) {
      const now = ctx.currentTime; veil.frequency.setTargetAtTime(480 * 14 ** open, now, 0.5);
      for (const [k, s] of Object.entries(tracks)) {
        const v = want[k] ?? 0; s.out.gain.setTargetAtTime(v * s.level, now, 1.2); if (v < 0.04) { if (k !== 'nave') s.next = -1; continue; }
        if (s.next < 0) s.next = now + rnd(2, 6); // baru tiba: cuaca dulu, lalu musik
        if (now + 0.15 >= s.next) { const t = Math.max(now + 0.05, s.next); s.next = t + s.play(t, k === 'nave' ? veil : s.out) + s.gap(); }
      }
    },
  };
}
