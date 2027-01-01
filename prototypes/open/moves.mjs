// Gerakan tokoh selain jalan: tenaga untuk berlari, lompat, dan pilihan clip-nya. Tanpa DOM dan WebGL, supaya bisa diperiksa dengan `node moves.check.mjs`.
export const LAST = 20, REST = 7, AGAIN = 0.4; // detik lari sampai habis, detik pulih dari kosong, tenaga yang harus kembali sebelum boleh lari lagi
const LEAP = 7, PULL = 22, COST = 0.05, LAND = 0.14; // laju awal lompat, gravitasi, tenaga sekali lompat, lama pose mendarat (detik)
const EASY = 0.9, STEEP = 1.6, CLIMB = 2.6, ARM = 3.3, PULLUP = 5, EDGE = 4, SLIDE = 14, FAST = 40, DROP = 0.7; // kemiringan yang mulai memperlambat, kemiringan tebing, laju memanjat, jangkauan tangan, laju menarik badan, laju menggeser keluar emperan, laju meluncur dan jatuh terbesar, tinggi yang dihitung jatuh

/** Tenaga berkurang selama berlari dan pulih saat jalan atau diam, dan tetap selama di udara. Mengembalikan boleh tidaknya berlari. */
export function breathe(p, wants, dt) {
  if (p.tired && p.breath >= AGAIN) p.tired = false;
  const run = wants && !p.tired; if (!p.air) p.breath = Math.min(1, Math.max(0, p.breath + (run || p.climb ? -dt / LAST : dt / REST))); if (p.breath === 0) p.tired = true;
  return run && !p.tired;
}
/** Pindahkan tokoh sejauh total ke arah (dx, dz): menanjak lebih pelan, tebing dipanjat selama ada tenaga atau diluncuri, tepi benda diraih dari udara, dan jatuh dari tepi. Mengembalikan jarak tempuh. */
export function travel(p, body, dx, dz, total, dt, rush = false) {
  body.apart(p); const hill = p.air || rush ? null : body.hill(p), k = hill ? Math.hypot(...hill) : 0, rise = hill ? hill[0] * dx + hill[1] * dz : 0;
  p.climb = k > STEEP && total > 0 && !p.tired && rise > -0.3 * k; p.slide = k > STEEP && !p.climb ? Math.min(SLIDE, (p.slide ?? 0) + PULL * dt) : 0;
  if (p.climb) total = Math.min(total, (CLIMB * dt) / k); else if (p.slide) { dx = -hill[0] / k; dz = -hill[1] / k; total = (p.slide * dt) / Math.hypot(1, k); } else if (rise > EASY) total *= EASY / rise;
  const x0 = p.x, y0 = p.y, z0 = p.z, n = total > 0 && !(p.air && p.hold != null) /* bergantung: naik dulu */ ? Math.ceil((total * Math.max(1, k)) / 0.28) : 0; let went = 0;
  for (let i = 0; i < n; i++) {
    const q = body.move(p, (dx * total) / n, (dz * total) / n, body.bold); went += Math.hypot(q.x - p.x, q.z - p.z); p.x = q.x; p.z = q.z; if (p.air) continue;
    const g = body.ground(p.x, p.z, p.y); if (g > p.y) p.y = Math.min(g, p.y + Math.max(0.12, total * Math.max(1, k))); else if (rush) p.y = g; else if (p.y - g > DROP) p.air = true; else p.y = Math.max(g, p.y - Math.max(0.1, total * Math.max(1.4, k)));
  }
  if (!p.air || !total) p.hold = null; else if (went < total * 0.3) p.hold ??= body.ledge(p, dx, dz, ARM); // sekali meraih, tarik badan sampai setinggi tepi
  if (p.hold != null) { const y = Math.min(p.hold, p.y + PULLUP * dt); if (!body.wall(p.x, p.z, y)) { p.y = y; p.fall = 0; if (y === p.hold) p.hold = null; } else { // emperan di atas kepala: mundur dulu supaya bisa naik lewat luarnya
    const x = p.x - dx * EDGE * dt, z = p.z - dz * EDGE * dt; if ((p.back = (p.back ?? 0) + EDGE * dt) > 1.2 || body.wall(x, z, p.y)) p.hold = null; else { p.x = x; p.z = z; p.fall = 0; } } } else p.back = 0;
  if (p.hold != null) went = Math.max(went, total);
  // Di air dalam: kembali ke pijakan kering terakhir, karena tokoh tidak berenang.
  if (!p.air) { if (!body.deep(p.x, p.z, p.y)) p.dry = [p.x, p.y, p.z]; else if (p.dry) { [p.x, p.y, p.z] = p.dry; return 0; } }
  return Math.max(went, Math.hypot(p.x - x0, p.air ? 0 : p.y - y0, p.z - z0));
}
/** Mulai melompat. Hanya dari lantai, dan tidak saat lelah. */
export function jump(p) { if (p.air || p.tired) return; p.air = true; p.fall = -LEAP; p.breath = Math.max(0, p.breath - COST); }
/** Tinggi tokoh terhadap lantai g. blocked(y) = kepala membentur sesuatu kalau kaki di y. */
export function drop(p, g, dt, blocked) {
  p.land = Math.max(0, (p.land ?? 0) - dt);
  if (p.air || p.y > g + 0.02) { p.fall = Math.min(FAST, p.fall + dt * PULL); const y = p.y - p.fall * dt; if (p.fall < 0 && blocked(y)) p.fall = 0; else p.y = Math.max(g, y); if (p.fall > 0 && p.y <= g) { if (p.air) p.land = LAND * Math.min(3, Math.max(1, p.fall / 10)); p.air = false; p.fall = 0; } } else { p.fall = 0; p.y = g; }
}
/** Gambar clip `jump` saat ini (0 ancang-ancang, 1 naik, 2 turun, 3 mendarat), atau -1. */
export const leap = (p, moving) => (p.slide ? 2 : p.air ? (p.fall < -LEAP * 0.85 ? 0 : p.fall < 0 ? 1 : 2) : p.land > 0 && !moving ? 3 : -1);
