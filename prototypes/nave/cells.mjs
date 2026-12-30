// Pembagian huruf dunia, dihitung sekali saat peta dimuat. Tiap ukuran huruf punya grid sendiri; satu sel dimiliki satu benda,
// jadi hurufnya selalu utuh. Tekstur: R material (0 = kosong), G huruf tepi (255 = isi biasa), B titik contoh, A jarak dari tepi
// benda (0 = ujung, 255 = tengah) untuk gradasi huruf dan warna isian.
import { SHAPES } from './shaders.mjs';

export const SIZES = [0.0608, 0.0725, 0.098, 0.1098]; // logam + batu halus, kayu + kain + batu, tembok, jalan
export const RATIO = 1.62;
const CLASSES = [2, -1, 3, 2, 0, 1, -1, 0, 1, 2, 2, 0, 2, 1, 0, 1]; // urut id material di scene.mjs
const GROUND = CLASSES.map((c, m) => (m === 2 || m === 8 ? 2 : c)); // `soft`: tanah, batu, dan jalan satu grid, sambungannya tanpa celah
const NEED = { 2: 9, 7: 3, 8: 5, 9: 4, 13: 5, 15: 5, 11: 4, 14: 10 }; // jumlah titik minimum (dari 15) supaya sel menjadi huruf
// Garis luar hanya untuk benda yang bentuknya perlu dikenali. Jalan, batu, abu, kulit kayu, dan kain memudar lewat gradasi huruf.
const OUTLINE = new Set([3, 4, 5, 7, 11, 12, 14]);
const REACH = 4; // lebar gradasi dalam sel
const bits = (v) => { let n = 0; while (v) { v &= v - 1; n++; } return n; };

export function buildCells({ header: H, a, b }, zoom = 1, soft = false) {
  const CLASS = soft ? GROUND : CLASSES;
  const shape = new Uint8Array(1 << 15).fill(255), { width: w, height: h, ppu, near, far } = H, unit = (far - near) / 65535;
  const shapeOf = (mask) => { if (shape[mask] === 255) { let best = 99; for (const [m, g] of SHAPES) { const d = bits(m ^ mask); if (d < best) { best = d; shape[mask] = g; } } } return shape[mask]; };
  return SIZES.map((v, k) => {
    const cw = v * zoom;
    const ch = cw * RATIO, x0 = Math.floor(H.u0 / cw), y0 = Math.floor(H.v0 / ch), cols = Math.ceil(w / ppu / cw) + 1, rows = Math.ceil(h / ppu / ch) + 1;
    const out = new Uint8Array(cols * rows * 4), mat = new Uint8Array(15), dep = new Float32Array(15), count = new Uint8Array(16);
    const full = new Uint8Array(cols * rows), mid = new Float32Array(cols * rows), own_ = new Float32Array(cols * rows), dist = new Uint8Array(cols * rows).fill(REACH);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      count.fill(0); let any = false;
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) {
        const px = Math.min(w - 1, Math.max(0, Math.floor(((x + x0 + (i + 0.5) / 3) * cw - H.u0) * ppu))), py = Math.min(h - 1, Math.max(0, Math.floor(((y + y0 + (j + 0.5) / 5) * ch - H.v0) * ppu)));
        const o = (py * w + px) * 4, s = j * 3 + i; mat[s] = a[o] >> 4; dep[s] = (b[o] * 256 + b[o + 1]) * unit; count[mat[s]]++; if (CLASS[mat[s]] === k) any = true;
      }
      mid[y * cols + x] = dep[7];
      if (!any) continue;
      let own = -1, total = 0; for (let m = 0; m < 16; m++) if (CLASS[m] === k) { total += count[m]; if (own < 0 || count[m] > count[own]) own = m; }
      let mean = 0, mask = 0, rep = 7, best = 99;
      for (let s = 0; s < 15; s++) if (CLASS[mat[s]] === k) mask |= 1 << s;
      for (let s = 0; s < 15; s++) if (mat[s] === own) { mean += dep[s] / count[own]; const r = Math.hypot((s % 3) - 1, (Math.floor(s / 3) - 2) * 0.7); if (r < best) { best = r; rep = s; } }
      let front = 0; for (let s = 0; s < 15; s++) { const c = CLASS[mat[s]]; if (c !== k && (dep[s] < mean - 0.06 || (c >= 0 && c < k && dep[s] < mean + 0.3))) front++; }
      if (total < (own !== 2 && front > 1 ? 13 : NEED[own] ?? 6)) continue;
      const o = (y * cols + x) * 4; out[o] = own; out[o + 1] = OUTLINE.has(own) && total < 13 ? shapeOf(mask) : 255; out[o + 2] = rep; full[y * cols + x] = total; own_[y * cols + x] = mean;
    }
    // Jarak ke tepi. Sel kosong yang tertutup benda di depannya bukan tepi, jadi batu di belakang pedang tidak ikut memudar.
    for (let n = 1; n < REACH; n++) for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x; if (!full[i] || dist[i] < n) continue;
      if ([i - 1, i + 1, i - cols, i + cols].some((q) => (n === 1 ? !full[q] && mid[q] > own_[i] - 0.25 : full[q] && dist[q] === n - 1))) dist[i] = n;
    }
    for (let i = 0; i < full.length; i++) if (full[i]) out[i * 4 + 3] = Math.round((255 * (dist[i] - 1 + full[i] / 15)) / REACH);
    return { cols, rows, x0, y0, data: out };
  });
}
