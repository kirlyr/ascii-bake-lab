// Rumput goresan di tepi air. Titik tumbuhnya dipilih dari peta bake (blades-cli.mjs → marsh.blades), runtime hanya membukanya.
const CHUNK = 10, XYZ = 200; // lebar satu potong (unit) dan ketelitian letak
/** Titik tumbuh dari peta bake, sama dengan ../gate/world.mjs, lalu dipadatkan: 3 × int16 letak, 8 × uint8, 3 × int8 normal. */
export function packBlades(area, count) {
  const { width: w, height: h, near, far, sin, cos } = area.header, { a, b } = area, map = area.header;
  const out = new Float32Array(count * 14); let n = 0, seed = 99;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    const px = Math.floor(rnd() * w), py = Math.floor(rnd() * h), o = (py * w + px) * 4, mat = a[o] >> 4;
    // Rumput menjalar sedikit ke pinggir jalan, supaya batu yang memudar bertemu rumput, bukan garis hitam.
    if (mat === 2) {
      const an = rnd() * 6.283, r = rnd() * 0.45 * map.ppu, qx = Math.round(px + Math.cos(an) * r), qy = Math.round(py + Math.sin(an) * r);
      if (qx < 0 || qy < 0 || qx >= w || qy >= h || a[(qy * w + qx) * 4] >> 4 !== 1) continue;
    } else if (mat !== 1 && mat !== 6) continue;
    const u = map.u0 + (px + rnd()) / map.ppu, v = map.v0 + (py + rnd()) / map.ppu;
    const d = near + ((b[o] * 256 + b[o + 1]) / 65535) * (far - near);
    const x = u, y = v * cos - d * sin, z = -v * sin - d * cos;
    if (z < -45) continue;
    const nx = (a[o + 2] / 255) * 2 - 1, ny = (a[o + 3] / 255) * 2 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    out.set([x, y, z, rnd(), (b[o + 2] >> 4) / 15, (a[o] & 15) / 15, mat === 6 ? 1 : 0, mat === 2 ? 0.7 : a[o + 1] / 255, (b[o + 2] & 15) / 15, (b[o + 3] >> 4) / 15, (b[o + 3] & 15) / 15, nx, ny * cos + nz * sin, -ny * sin + nz * cos], n * 14);
    n++;
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => out[p * 14] - out[q * 14]), buf = new ArrayBuffer(4 + n * 17), at = new Int16Array(buf, 4, n * 3), u8 = new Uint8Array(buf, 4 + n * 6, n * 8), i8 = new Int8Array(buf, 4 + n * 14, n * 3);
  new DataView(buf).setUint32(0, n, true);
  order.forEach((k, i) => { for (let c = 0; c < 14; c++) { const v = out[k * 14 + c]; if (c < 3) at[c * n + i] = Math.round(v * XYZ); else if (c < 11) u8[(c - 3) * n + i] = Math.round(v * 255); else i8[(c - 11) * n + i] = Math.round(v * 127); } });
  return new Uint8Array(buf);
}
/** Satu VAO per potong 10 unit, supaya yang di luar layar tidak digambar. */
export function unpackBlades(gl, bytes) {
  const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true), b = bytes.slice(4).buffer, at = new Int16Array(b, 0, n * 3), u8 = new Uint8Array(b, n * 6, n * 8), i8 = new Int8Array(b, n * 14, n * 3), all = new Float32Array(n * 14), chunks = [];
  for (let i = 0; i < n; i++) for (let c = 0; c < 14; c++) all[i * 14 + c] = c < 3 ? at[c * n + i] / XYZ : c < 11 ? u8[(c - 3) * n + i] / 255 : i8[(c - 11) * n + i] / 127;
  for (let i = 0; i < n;) {
    const slot = Math.floor(all[i * 14] / CHUNK), from = i; while (i < n && Math.floor(all[i * 14] / CHUNK) === slot) i++;
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, all.subarray(from * 14, i * 14), gl.STATIC_DRAW);
    [[4, 0], [4, 4], [3, 8], [3, 11]].forEach(([size, off], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, gl.FLOAT, false, 56, off * 4); gl.vertexAttribDivisor(k, 1); });
    chunks.push({ vao, buf, n: i - from, x: (slot + 0.5) * CHUNK, r: CHUNK / 2 });
  }
  gl.bindVertexArray(null); return chunks;
}
