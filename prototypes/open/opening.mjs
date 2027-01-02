// Pembuka: adegan memuat yang sudah bergerak (huruf jadi + hujan dan api di canvas 2D), lalu tokoh melangkah melewati kamera dan menghadap ke dunia.
// Adegannya disalin dari dunia asli lewat opening-bake.mjs, dari kamera yang sama, jadi pergantiannya ke dunia asli tidak terlihat.
import { RAMPS } from './letters.mjs';
import { EDGE_ROW } from './shaders.mjs';
import { grab } from './fetching.mjs';
/** Kamera pembuka terhadap titik awal: mundur, tinggi dari lantai, mendongak. Diubah = jalankan opening-bake.mjs lagi. */
export const SHOT = { back: 4.966, up: 0.28, pitch: -0.2 };
const SCENES = import.meta.glob('./opening/*.mesh', { query: '?url', import: 'default' }), clamp = (v) => Math.max(0, Math.min(1, v)), ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); }, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** Adegan yang paling dekat dengan jam dunia u (hours.mjs). */
export const sceneAt = (u) => (u > 0.25 && u < 0.85 ? 'dawn' : u >= 0.85 && u < 2.15 ? 'day' : u >= 2.15 && u < 2.8 ? 'dusk' : 'night');
export const eyeOf = (spot, yaw) => [spot.x - Math.sin(yaw) * SHOT.back, spot.y + SHOT.up, spot.z + Math.cos(yaw) * SHOT.back];

const h11 = (p) => { p = (p * 0.1031) % 1; p *= p + 33.33; p *= p + p; return p % 1; }, rgb = (c) => `rgb(${c.map((v) => Math.round(clamp(v) * 255)).join()})`, FONT = '"JetBrains Mono", monospace';
/** Huruf siap tempel, supaya tiap frame hanya menyalin gambar kecil. */
const stamp = (g, color) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 32; c.height = 52; x.fillStyle = color; x.font = `700 47px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(g, 16, 28); return c; };
function paintCells(canvas, { cols, rows, w: W, h: H, at: [fx, fy], cell: [bw, bh] }, px, cw, ch) {
  const x = canvas.getContext('2d', { alpha: false }), { width: w, height: h } = canvas, n = cols * rows, zoom = H / h * (h > w ? 1.25 : 1), top = (r) => h - (r + 1) * ch; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${ch * 47 / 52}px ${FONT}`;
  for (let r = 0; r * ch < h; r++) for (let c = 0; c * cw < w; c++) {
    const X = Math.floor((((c + 0.5) * cw - w / 2) * zoom + W / 2 + fx) / bw), Y = Math.floor((((r + 0.5) * ch - h / 2) * zoom + H / 2 + fy) / bh), i = Math.max(0, Math.min(rows - 1, Y)) * cols + Math.max(0, Math.min(cols - 1, X)), q = px[i], row = px[n + i], fill = px[2 * n + i] / 255, ink = [3, 4, 5].map((p) => px[p * n + i] / 255), g = row === 15 ? EDGE_ROW[q] : RAMPS[row]?.[q >> 2]?.[q & 3];
    x.fillStyle = rgb(ink.map((v) => v * fill)); x.fillRect(c * cw, top(r), cw, ch); if (g && g !== ' ') { x.fillStyle = rgb(ink.map((v) => v * px[6 * n] * 1.25)); x.fillText(g, (c + 0.5) * cw, top(r) + ch / 2 + 1); }
  }
}
/** Mulai adegan memuat. Selesai setelah beberapa gambar pertama tampil, dengan fungsi untuk menghentikannya. */
export async function playScene(u, still, rain, { coarse, reduced }) {
  const raw = await grab(await SCENES[`./opening/${sceneAt(u)}.mesh`]()), b = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), len = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + len))), n = head.cols * head.rows, px = new Float32Array(6 * n + 1);
  await document.fonts.load(`700 40px ${FONT}`); px.set(b.subarray(4 + len, 4 + len + 6 * n)); px[6 * n] = head.pen; const paint = await createImageBitmap(new Blob([b.subarray(4 + len + 6 * n)], { type: 'image/webp' })); // rumput, pohon, dan tanah
  let gone = false, size = '', drawn = 0, shown; const first = new Promise((k) => (shown = k));
  // Dasar terang (siang): pena lebih tipis dan tingkat huruf dibalik, sama dengan SCREEN_FRAG.
  for (let i = 0; i < n; i++) if (head.pen < px[2 * n + i] / 255 && px[n + i] < 12) px[i] = (7 - (px[i] >> 2)) * 4 + (px[i] & 3);
  const flames = Array.from({ length: 28 }, (_, i) => { const k = (7 - (i >> 2) - 0.5) / 7, t = clamp(k / 0.4), s = smooth(0.45, 1, k); return stamp(RAMPS[1][1 + (i >> 2)][i & 3], rgb([1.5, 1.1, 0.5].map((v, c) => mix(v, mix([1.35, 0.5, 0.12][c], [0.6, 0.08, 0.03][c], s), t)))); }), drop = stamp('|', rgb([0.58, 0.69, 0.86]));
  const { f, r, up, eye, tan } = head.cam, ctx = rain.getContext('2d'), DROPS = coarse ? 3000 : 7500, seeds = Float32Array.from({ length: DROPS * 3 }, (_, i) => h11((i / 3 | 0) * [1.3, 2.7, 4.1][i % 3]) * [44, 22, 44][i % 3]), wrap = (v, m) => ((v % m) + m) % m;
  (function frame(now) {
    if (gone) return; requestAnimationFrame(frame); const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr), key = `${w},${h}`;
    if (size !== key) { size = key; for (const c of [still, rain]) { c.width = w; c.height = h; } const cw = Math.max(5, Math.round((coarse ? 5.5 : 6) * dpr)); paintCells(still, head, px, cw, Math.round(cw * 1.62)); const k = h / head.h / (h > w ? 1.25 : 1); still.getContext('2d').drawImage(paint, (w - head.w * k) / 2, (h - head.h * k) / 2, head.w * k, head.h * k); still.parentElement.classList.add('on'); }
    const t = reduced ? 3 : now / 1000, fl = h / 2 / (tan * (h > w ? 1.25 : 1)); ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = 'lighter';
    if (!reduced) for (let i = 0; i < DROPS; i++) {
      const o = i * 3, x = f[0] * 14 - 22 + wrap(seeds[o] + 2.4 * t - eye[0] - f[0] * 14, 44), y = f[1] * 14 - 11 + wrap(seeds[o + 1] - 19 * t - eye[1] - f[1] * 14, 22), z = f[2] * 14 - 22 + wrap(seeds[o + 2] - eye[2] - f[2] * 14, 44), d = x * f[0] + y * f[1] + z * f[2]; if (d < 3.5 || d > 26) continue;
      const a = smooth(26, 10, d) * head.rain, s = (0.18 * fl) / d, X = w / 2 + ((x * r[0] + z * r[2]) * fl) / d, Y = h / 2 - ((x * up[0] + y * up[1] + z * up[2]) * fl) / d; if (a < 0.03 || X < 0 || X > w || Y < 0 || Y > h) continue; ctx.globalAlpha = a; ctx.drawImage(drop, X - s / 2, Y - s * 0.8, s, s * 1.6);
    }
    head.fires.forEach(([x, y, unit, s], n) => { for (let i = 0; i < (coarse ? 30 : 60); i++) { const id = i * 32 + n, a = h11(id * 1.7), k = (h11(id) + t * (0.75 + 0.6 * h11(id * 3))) % 1, g = a * 6.283, z = Math.max(4.5 * dpr, 0.11 * s * (1.2 - k * 0.6) * unit * h), X = w / 2 + x * h + (Math.cos(g) * 0.62 * Math.sqrt(h11(id * 5)) * (1 - k * 0.85) + Math.sin(t * 3 + id) * 0.1 * k) * s * unit * h, Y = h / 2 - y * h - (k * k * 2.3 + 0.05) * s * unit * h; ctx.globalAlpha = 0.9; ctx.drawImage(flames[(6 - Math.min(6, Math.floor(k * 7))) * 4 + (i & 3)], X - z / 2, Y - z * 0.8, z, z * 1.6); } }); ctx.globalAlpha = 1; if (++drawn === 8) shown();
  })(performance.now());
  await first; return () => { gone = true; };
}

/** Tokoh masuk dari belakang kamera, berhenti di titik awal, lalu kamera mundur ke posisi bermain. skip() = kendali langsung ke pemain. */
export function enter({ hero, player, view, done }) {
  const { loop, go, fps, count } = hero.enter.header.clips.enter, STEPS = 3 * loop + count - loop, cum = [0]; for (let i = 0; i < STEPS; i++) cum.push(cum[i] + go[i < 3 * loop ? i % loop : i - 2 * loop]);
  const spot = { x: player.x, y: player.y, z: player.z }, yaw = view.yaw, total = cum[STEPS], halt = (3 * loop) / fps + 0.2, f = [Math.sin(yaw), -Math.cos(yaw)], shot = (view.shot = { k: 1, pitch: SHOT.pitch, eye: eyeOf(spot, yaw) }); let t = 0, left = 0;
  const set = () => { const i = Math.min(STEPS, Math.max(0, t - 0.2) * fps), a = Math.floor(i), d = cum[a] + (cum[Math.min(STEPS, a + 1)] - cum[a]) * (i - a) - total, side = 0.14 * (1 - ease(1 + d / total)); player.x = spot.x + f[0] * d + Math.cos(yaw) * side; player.z = spot.z + f[1] * d + Math.sin(yaw) * side; player.face = Math.PI - yaw; if (i >= STEPS) delete shot.frame; else shot.frame = a < 3 * loop ? a % loop : a - 2 * loop; self.walking = t > 0.2 && t < halt + 0.8; self.phase = (a % loop) / (loop / 8); };
  const stop = () => { delete view.shot; done(); }, self = {
    walking: false, phase: 0, stop,
    step(dt) { if (left) { shot.k = ease((left -= dt) / 0.7); if (left <= 0) stop(); return; } t += dt; set(); shot.k = 1 - ease((t - halt + 0.5) / 3.7); if (t > halt + 3.2) stop(); },
    skip() { if (left) return; left = 0.7; self.walking = false; delete shot.frame; },
  }; set(); return self;
}
