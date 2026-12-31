// Gerakan tokoh selain jalan: tenaga untuk berlari, lompat, dan pilihan clip-nya. Tanpa DOM dan WebGL, supaya bisa diperiksa dengan `node moves.check.mjs`.
export const LAST = 20, REST = 7, AGAIN = 0.4; // detik lari sampai habis, detik pulih dari kosong, tenaga yang harus kembali sebelum boleh lari lagi
const LEAP = 7, PULL = 22, COST = 0.05, LAND = 0.14; // laju awal lompat, gravitasi, tenaga sekali lompat, lama pose mendarat (detik)

/** Tenaga berkurang selama berlari dan pulih saat jalan atau diam, dan tetap selama di udara. Mengembalikan boleh tidaknya berlari. */
export function breathe(p, wants, dt) {
  if (p.tired && p.breath >= AGAIN) p.tired = false;
  const run = wants && !p.tired; if (!p.air) p.breath = Math.min(1, Math.max(0, p.breath + (run ? -dt / LAST : dt / REST))); if (p.breath === 0) p.tired = true;
  return run && !p.tired;
}
/** Mulai melompat. Hanya dari lantai, dan tidak saat lelah. */
export function jump(p) { if (p.air || p.tired) return; p.air = true; p.fall = -LEAP; p.breath = Math.max(0, p.breath - COST); }
/** Tinggi tokoh terhadap lantai g. blocked(y) = kepala membentur sesuatu kalau kaki di y. */
export function drop(p, g, dt, blocked) {
  p.land = Math.max(0, (p.land ?? 0) - dt);
  if (p.air || p.y > g + 0.02) { p.fall += dt * PULL; const y = p.y - p.fall * dt; if (p.fall < 0 && blocked(y)) p.fall = 0; else p.y = Math.max(g, y); if (p.fall > 0 && p.y <= g) { if (p.air) p.land = LAND; p.air = false; p.fall = 0; } } else { p.fall = 0; p.y = g; }
}
/** Gambar clip `jump` saat ini (0 ancang-ancang, 1 naik, 2 turun, 3 mendarat), atau -1. */
export const leap = (p, moving) => (p.air ? (p.fall < -LEAP * 0.85 ? 0 : p.fall < 0 ? 1 : 2) : p.land > 0 && !moving ? 3 : -1);
