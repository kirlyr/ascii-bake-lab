// Catatan perjalanan: petak yang sudah dipijak tokoh dan area yang sudah ditemukan, disimpan di browser pengunjung (±3 KB).
import { LIMIT, WHOLE } from './world.mjs';
const KEY = 'vastholm-map', CELL = 10, side = (r) => Math.ceil((r + 90) / CELL) * 2 + 1, N = side(WHOLE.half - WHOLE.z), HALF = (N - 1) / 2;
export const SIGHT = 69; // peta terbuka sejauh ini di sekitar jejak (±45 m)

export function openJournal() {
  let steps = new Uint8Array(Math.ceil((N * N) / 8)), found = new Set(), far = null, dirty = false, timer = 0, version = 0;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY)), bytes = raw && Uint8Array.from(atob(raw.steps), (c) => c.charCodeAt(0));
    const old = side(LIMIT), gap = (N - old) / 2; if (raw?.v !== 1 || !Array.isArray(raw.found)) throw 0; if (bytes.length === steps.length) steps = bytes; else if (bytes.length === Math.ceil((old * old) / 8)) for (let k = 0; k < old * old; k++) if ((bytes[k >> 3] >> (k & 7)) & 1) { const q = (k % old) + gap + (Math.floor(k / old) + gap) * N; steps[q >> 3] |= 1 << (q & 7); } // peta sebelum Stillbell Peak lebih kecil
    found = new Set(raw.found);
  } catch { /* penyimpanan diblokir atau rusak: mulai dari peta kosong */ }
  const save = () => { clearTimeout(timer); timer = 0; if (!dirty) return; dirty = false; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, steps: btoa(String.fromCharCode(...steps)), found: [...found] })); } catch { /* berlaku sampai halaman ditutup */ } };
  const later = () => { dirty = true; version++; timer ||= setTimeout(save, 1500); };
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => document.hidden && save());
  const get = (i, j) => (steps[(i + j * N) >> 3] >> ((i + j * N) & 7)) & 1;
  /** Jarak tiap petak ke jejak terdekat (chamfer dua arah). */
  function measure() {
    const d = new Float32Array(N * N).fill(1e4), D = CELL * Math.SQRT2; for (let k = 0; k < N * N; k++) if (get(k % N, (k / N) | 0)) d[k] = 0;
    const pass = (from, to, by) => { for (let j = from; j !== to; j += by) for (let i = from; i !== to; i += by) { const k = i + j * N, at = (a, b, w) => { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N) d[k] = Math.min(d[k], d[x + y * N] + w); }; at(-by, 0, CELL); at(0, -by, CELL); at(-by, -by, D); at(by, -by, D); } };
    pass(0, N, 1); pass(N - 1, -1, -1); return d;
  }
  return {
    found, get version() { return version; },
    /** Mencatat posisi. true = petak baru. */
    step(x, z) { const i = Math.round(x / CELL) + HALF, j = Math.round(z / CELL) + HALF; if (i < 0 || j < 0 || i >= N || j >= N || get(i, j)) return false; steps[(i + j * N) >> 3] |= 1 << ((i + j * N) & 7); far = null; later(); return true; },
    find(key) { if (found.has(key)) return false; found.add(key); later(); return true; },
    /** Jarak titik dunia ke jejak terdekat. */
    away(x, z) { far ??= measure(); const u = x / CELL + HALF, v = z / CELL + HALF, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 1e4; const a = u - i, b = v - j, k = i + j * N; return (far[k] * (1 - a) + far[k + 1] * a) * (1 - b) + (far[k + N] * (1 - a) + far[k + N + 1] * a) * b; },
    each(f) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (get(i, j)) f((i - HALF) * CELL, (j - HALF) * CELL, i, j); },
    clear() { steps.fill(0); found.clear(); far = null; later(); save(); }, save,
  };
}
