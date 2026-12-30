// Titik tumbuh rumput dan daun dari peta bake (sama dengan ../gate/world.mjs).
export function growBlades(gl, area, count) {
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
    if (z < -17) continue;
    const nx = (a[o + 2] / 255) * 2 - 1, ny = (a[o + 3] / 255) * 2 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    out.set([x, y, z, rnd(), (b[o + 2] >> 4) / 15, (a[o] & 15) / 15, mat === 6 ? 1 : 0, mat === 2 ? 0.7 : a[o + 1] / 255, (b[o + 2] & 15) / 15, (b[o + 3] >> 4) / 15, (b[o + 3] & 15) / 15, nx, ny * cos + nz * sin, -ny * sin + nz * cos], n * 14);
    n++;
  }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, n * 14), gl.STATIC_DRAW);
  [[4, 0], [4, 4], [3, 8], [3, 11]].forEach(([size, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 56, off * 4); gl.vertexAttribDivisor(i, 1); });
  gl.bindVertexArray(null);
  return { vao, n };
}
