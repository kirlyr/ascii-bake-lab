// Siang dan malam. Satu hari di dunia ini = 20 menit, sama untuk semua orang karena dihitung dari UTC; pengunjung bisa memilih jam di tempatnya.
// Urutan area: The Glass Nave, Rainhold, The Broken Span, The Buried Reach, The Ember Flats. Hanya angka: tidak ada mesh yang berubah.
const five = (key, amb, haze, glow, zenith, clouds, fog) => ({ key, amb, haze, glow, zenith, clouds, fog });
const HOURS = {
  day: { stars: 0, paper: 1, fire: 0.35, ...five(
    [[1.02, 0.90, 0.68], [0.62, 0.68, 0.70], [1.02, 1.04, 1.04], [1.30, 1.10, 0.80], [0.72, 0.66, 0.60]],
    [[0.25, 0.28, 0.33], [0.40, 0.45, 0.48], [0.36, 0.42, 0.50], [0.36, 0.35, 0.33], [0.36, 0.34, 0.33]],
    [[0.46, 0.57, 0.70], [0.56, 0.62, 0.66], [0.66, 0.76, 0.88], [0.84, 0.74, 0.56], [0.48, 0.42, 0.37]],
    [[0.20, 0.17, 0.10], [0.08, 0.08, 0.07], [0.12, 0.10, 0.06], [0.18, 0.14, 0.06], [0.14, 0.09, 0.05]],
    [[0.17, 0.33, 0.62], [0.36, 0.42, 0.47], [0.22, 0.37, 0.62], [0.28, 0.42, 0.58], [0.26, 0.24, 0.24]],
    [[0.46, 0.46, 0.44], [0.12, 0.12, 0.12], [0.42, 0.42, 0.42], [0.24, 0.20, 0.14], [0.16, 0.13, 0.11]],
    [0.55, 0.85, 0.7, 0.5, 0.9]) },
  dusk: { stars: 0.35, paper: 0.35, fire: 1, ...five(
    [[1.25, 0.72, 0.42], [0.95, 0.55, 0.36], [1.35, 0.72, 0.46], [1.25, 0.66, 0.34], [1.25, 0.46, 0.22]],
    [[0.17, 0.155, 0.23], [0.30, 0.27, 0.35], [0.28, 0.26, 0.38], [0.22, 0.17, 0.24], [0.20, 0.15, 0.18]],
    [[0.22, 0.17, 0.25], [0.28, 0.23, 0.29], [0.34, 0.26, 0.36], [0.32, 0.21, 0.25], [0.24, 0.13, 0.13]],
    [[0.66, 0.30, 0.05], [0.42, 0.19, 0.05], [0.58, 0.26, 0.08], [0.74, 0.28, 0.02], [0.52, 0.15, 0.02]],
    [[0.07, 0.08, 0.19], [0.10, 0.11, 0.18], [0.08, 0.10, 0.22], [0.12, 0.09, 0.18], [0.07, 0.05, 0.09]],
    [[0.42, 0.17, 0.13], [0.22, 0.13, 0.13], [0.36, 0.18, 0.18], [0.46, 0.17, 0.10], [0.28, 0.09, 0.06]],
    [0.75, 1.0, 0.85, 0.5, 1]) },
  night: { stars: 1, paper: 0, fire: 1, ...five(
    [[0.80, 0.86, 1.02], [0.68, 0.76, 0.96], [0.82, 0.90, 1.02], [0.50, 0.70, 1.16], [0.90, 0.94, 1.04]],
    [[0.150, 0.165, 0.205], [0.36, 0.41, 0.50], [0.20, 0.235, 0.30], [0.135, 0.16, 0.23], [0.135, 0.148, 0.17]],
    [0, 0, 0, [0.080, 0.092, 0.135], 0], [0, 0, 0, [0.045, 0.055, 0.080], 0], // 0 = kabut malam dari peta areanya sendiri
    [[0.026, 0.032, 0.048], [0.026, 0.032, 0.048], [0.026, 0.032, 0.048], [0.018, 0.026, 0.052], [0.03, 0.02, 0.022]],
    [[0.08, 0.09, 0.115], [0.08, 0.09, 0.115], [0.08, 0.09, 0.115], [0.06, 0.07, 0.10], [0.13, 0.065, 0.045]],
    [1, 1.15, 1, 0.5, 1]) },
};
HOURS.dawn = { ...HOURS.dusk, ...Object.fromEntries(['key', 'amb', 'haze', 'glow', 'zenith', 'clouds'].map((k) => [k, HOURS.dusk[k].map(([r, g, b]) => [r * 0.9, g * 1.12, b * 1.18])])) }; // fajar: senja yang lebih dingin

/** Saat u: 0-1 fajar, 1-2 siang, 2-3 senja, 3-4 malam. MINUTES = lamanya dalam satu hari dunia, CLOCK = jam mulainya dalam mode jam setempat. */
export const MINUTES = [2.5, 9, 2.5, 6], CLOCK = [5, 7, 17, 19, 29], DAY = MINUTES.reduce((a, b) => a + b);
export const worldTime = (ms = Date.now()) => { let t = (ms / 60000) % DAY, i = 0; while (t >= MINUTES[i]) t -= MINUTES[i++]; return i + t / MINUTES[i]; };
export const localTime = (d = new Date()) => { const h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600, t = h < CLOCK[0] ? h + 24 : h, i = CLOCK.findLastIndex((c) => c <= t); return i + (t - CLOCK[i]) / (CLOCK[i + 1] - CLOCK[i]); };
/** Contoh tetap untuk pemeriksaan: ?hour=dawn|day|dusk|night. */
export const STILL = { dawn: 0.5, day: 1.35, dusk: 2.5, night: 3.5 };

const KEYS = [[0, 'night'], [0.5, 'dawn'], [1.1, 'day'], [1.9, 'day'], [2.5, 'dusk'], [3, 'night'], [4, 'night']], RISE = 0.2, SET = 2.8;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const minutes = (u) => MINUTES.reduce((s, m, i) => s + m * Math.min(1, Math.max(0, u - i)), 0);
/** Cahaya saat u. `own` = bagian kabut yang masih memakai kabut malam tiap peta. Matahari dan bulan bertukar saat cahayanya padam, jadi arah bayangan tidak melompat. */
export function light(u, moon) {
  const i = KEYS.findLastIndex(([at]) => at <= u), [a, A] = KEYS[i], [b, B] = KEYS[i + 1] ?? KEYS[i], t = b > a ? smooth(a, b, u) : 0, P = HOURS[A], Q = HOURS[B], mix = (x, y) => x + (y - x) * t;
  const flat = (k) => new Float32Array(P[k].flatMap((v, n) => { const w = Q[k][n]; return (v || w || [0, 0, 0]).map((c, j) => mix(c, (w || v || [0, 0, 0])[j])); })), sun = u > RISE && u < SET, q = ((minutes(u) - minutes(RISE)) / (minutes(SET) - minutes(RISE))) * Math.PI; // matahari bergerak sama cepat sepanjang hari
  const lit = Math.min(smooth(0, 0.14, Math.abs(u - RISE)), smooth(0, 0.14, Math.abs(u - SET)));
  return { dir: sun ? [Math.cos(q) * 0.92, 0.05 + Math.sin(q) * 0.74, -0.52] : moon, key: flat('key').map((v) => v * lit), amb: flat('amb'), haze: flat('haze'), glow: flat('glow'), zenith: flat('zenith'), clouds: flat('clouds'), fog: P.fog.map((v, n) => mix(v, Q.fog[n])), stars: mix(P.stars, Q.stars), paper: mix(P.paper, Q.paper), fire: mix(P.fire, Q.fire), own: mix(+(A === 'night'), +(B === 'night')) };
}
