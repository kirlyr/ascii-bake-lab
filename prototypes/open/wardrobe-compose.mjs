// Buka, tumpuk, dan siapkan titik pancar efek. Dijalankan di Web Worker (wardrobe-worker.mjs), atau di halaman kalau worker tidak tersedia.
import { composeLayers, unpackLayer } from '../gate/layers.mjs';

const MOST = 160; // titik pancar paling banyak per frame
const gunzip = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());

/** Piksel tempat efek lahir, paling banyak MOST per frame: x, y (dari kiri bawah), depth. Untuk aura hanya tepi item. */
function spotsOf({ header: { width: w, height: h, frames, parts }, data, owner }, { layer, only, edge }) {
  const ids = only && new Set(only.map((p) => parts.indexOf(p))), at = new Uint16Array(frames * MOST * 3), count = new Uint16Array(frames), list = new Uint32Array(w * h);
  const mine = (i) => data[i * 4 + 3] && owner[i] === layer && (!ids || ids.has(data[i * 4] >> 4));
  for (let f = 0; f < frames; f++) {
    const base = f * w * h; let n = 0;
    for (let y = 0, i = base; y < h; y++) for (let x = 0; x < w; x++, i++) if (mine(i) && (!edge || !x || !y || x === w - 1 || y === h - 1 || !mine(i - 1) || !mine(i + 1) || !mine(i - w) || !mine(i + w))) list[n++] = i;
    const m = (count[f] = Math.min(n, MOST));
    for (let k = 0; k < m; k++) { const i = list[Math.floor((k * n) / m)], o = (f * MOST + k) * 3; at[o] = (i - base) % w; at[o + 1] = Math.floor((i - base) / w); at[o + 2] = data[i * 4 + 3]; }
  }
  return { at, count };
}

/** files = isi .layer yang dipakai. effects = [{ layer: indeks file, only: nama part atau null, edge }]. */
export async function compose({ files, effects }) {
  const all = await Promise.all(files.map(async (b) => unpackLayer(await gunzip(b)))), least = all.reduce((a, b) => (b.header.frames < a.header.frames ? b : a)).header;
  for (const { header: h } of all) Object.assign(h, { frames: least.frames, clips: least.clips, rest: least.rest }); // berkas utuh dari cache lama boleh bercampur dengan yang sudah dibelah
  const { header, data, owner } = composeLayers(all, [2, 5, 8]);
  return { header: { ...header, rest: all[0].header.rest }, data, spots: effects.map((e) => spotsOf({ header, data, owner }, e)) };
}
