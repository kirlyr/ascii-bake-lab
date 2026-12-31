// Format .layer: gzip( u32 panjang header | header JSON | 5 plane ). Satu file = satu item Tavern, semua frame, tiap frame dipotong ke
// kotaknya sendiri (header.boxes = x, y, lebar, tinggi per frame). Plane: part + 1 (0 = kosong), normalX, normalY (4 bit), depth 11 bit
// (byte atas, byte bawah). Yang disimpan adalah selisih dari tebakan piksel tetangga yang terisi, supaya gzip bekerja lebih baik.
const rows = (boxes, frames, visit) => { let i = 0; for (let f = 0; f < frames; f++) { const w = boxes[f * 4 + 2], h = boxes[f * 4 + 3]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) visit(i++, x, y, w); } };
/** Tebakan: bidang miring dari tiga tetangga, kalau tidak ada pakai kiri, lalu bawah. */
const guess = (A, P, i, x, y, w) => (x && P[i - 1] ? (y && P[i - w] && P[i - w - 1] ? A[i - 1] + A[i - w] - A[i - w - 1] : A[i - 1]) : y && P[i - w] ? A[i - w] : 0);

export function packLayer(header, frames) {
  const boxes = frames.flatMap((f) => f.box), n = frames.reduce((s, f) => s + f.px.length / 4, 0), head = new TextEncoder().encode(JSON.stringify({ ...header, frames: frames.length, boxes }));
  const P = new Uint8Array(n), N = [new Uint8Array(n), new Uint8Array(n)], D = new Uint16Array(n), out = new Uint8Array(4 + head.length + n * 5); let k = 0;
  for (const { px } of frames) for (let o = 0; o < px.length; o += 4, k++) if (px[o + 3]) { P[k] = (px[o] >> 4) + 1; N[0][k] = px[o + 1] >> 4; N[1][k] = px[o + 2] >> 4; D[k] = ((px[o + 3] << 4) | (px[o] & 15)) >> 1; }
  new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4);
  const at = 4 + head.length;
  rows(boxes, frames.length, (i, x, y, w) => {
    out[at + i] = P[i] - (x ? P[i - 1] : 0); if (!P[i]) return;
    N.forEach((A, c) => { out[at + n * (1 + c) + i] = A[i] - guess(A, P, i, x, y, w); });
    const v = D[i] - guess(D, P, i, x, y, w), z = v < 0 ? -v * 2 - 1 : v * 2; out[at + n * 3 + i] = z >> 8; out[at + n * 4 + i] = z & 255;
  });
  return out;
}
/** data: part<<4|depth bawah, normalX, normalY, depth atas (0 = kosong). start: indeks piksel pertama tiap frame. */
export function unpackLayer(buf) {
  const len = new DataView(buf.buffer, buf.byteOffset).getUint32(0, true), header = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len)));
  const { boxes, frames } = header, start = new Uint32Array(frames + 1), at = 4 + len;
  for (let f = 0; f < frames; f++) start[f + 1] = start[f] + boxes[f * 4 + 2] * boxes[f * 4 + 3];
  const n = start[frames], data = new Uint8Array(n * 4), P = new Uint8Array(n), N = [new Uint8Array(n), new Uint8Array(n)], D = new Uint16Array(n);
  rows(boxes, frames, (i, x, y, w) => {
    P[i] = buf[at + i] + (x ? P[i - 1] : 0); if (!P[i]) return;
    for (let c = 0; c < 2; c++) data[i * 4 + 1 + c] = ((N[c][i] = buf[at + n * (1 + c) + i] + guess(N[c], P, i, x, y, w)) << 4) | 8;
    const z = (buf[at + n * 3 + i] << 8) | buf[at + n * 4 + i], d = ((D[i] = guess(D, P, i, x, y, w) + (z & 1 ? -(z + 1) / 2 : z / 2)) << 1) | 1;
    data[i * 4] = ((P[i] - 1) << 4) | (d & 15); data[i * 4 + 3] = d >> 4;
  });
  return { header, data, start };
}

const ringOf = (radii) => radii.flatMap((r) => Array.from({ length: 8 }, (_, i) => [Math.round(Math.cos(i * 0.785 + r) * r), Math.round(Math.sin(i * 0.785 + r) * r)]));
/** Tumpuk layer: piksel terdekat menang, lalu AO dihitung dari depth gabungan. Hasilnya berbentuk sama dengan isi file .hero. radii = jangkauan AO dalam piksel. */
export function composeLayers(all, radii = [3, 7, 12]) {
  const hidden = new Set(all.flatMap((l) => l.header.hides)), layers = all.filter((l) => !hidden.has(l.header.slot)), H = layers[0].header, n = H.frames;
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (const { header: { boxes: b } } of layers) for (let f = 0; f < n; f++) { const o = f * 4; if (!b[o + 2]) continue; x0 = Math.min(x0, b[o]); y0 = Math.min(y0, b[o + 1]); x1 = Math.max(x1, b[o] + b[o + 2]); y1 = Math.max(y1, b[o + 1] + b[o + 3]); }
  const w = x1 - x0, h = y1 - y0, out = new Uint8Array(w * h * n * 4), owner = new Uint8Array(w * h * n);
  const low = new Uint8Array(w * h), ring = ringOf(radii).map(([x, y]) => [x, y, y * w + x]);
  for (let f = 0; f < n; f++) {
    const at = f * w * h; low.fill(0);
    layers.forEach(({ header: { boxes: b }, data, start }, li) => {
      const [bx, by, bw, bh] = b.slice(f * 4, f * 4 + 4); let s = start[f] * 4;
      for (let y = 0; y < bh; y++) { let i = (y + by - y0) * w + bx - x0; for (let x = 0; x < bw; x++, i++, s += 4) {
        const z = data[s + 3]; if (!z) continue;
        const o = (at + i) * 4, old = out[o + 3], fine = data[s] & 15; if (old && (old < z || (old === z && low[i] <= fine))) continue;
        out[o] = data[s]; out[o + 1] = data[s + 1]; out[o + 2] = data[s + 2]; out[o + 3] = z; low[i] = fine; owner[at + i] = li;
      } }
    });
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const o = (at + i) * 4, z = out[o + 3]; if (!z) continue; let occ = 0;
      for (const [dx, dy, di] of ring) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = out[(at + i + di) * 4 + 3], c = q ? z - q : 0; if (c > 2) occ += c < 28 ? Math.min(1, c / 9) : 0.25; }
      out[o] = (out[o] & 0xf0) | Math.round(15 * Math.max(0, 1 - (occ / ring.length) * 1.5));
    }
  }
  const header = { width: w, height: h, frames: n, views: H.views, clips: H.clips, parts: H.parts, box: [H.origin[0] + x0 * H.unit, H.origin[1] + y0 * H.unit, w * H.unit, h * H.unit], range: H.range };
  return { header, data: out, owner, layers: layers.map((l) => l.header) };
}
