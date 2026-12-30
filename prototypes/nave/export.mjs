// nave.world → nave.cells: huruf, warna, dan depth tiap sel untuk tiga jarak pandang, cahaya sudah dihitung.
// Runtime tinggal menempel huruf, jadi jendela sebesar ini tetap ringan. Pergantian jarak pandang ada di main.mjs.
import { unpackWorld } from './format.mjs';
import { FULL_VERT, CELL_FRAG } from './shaders.mjs';
import { RATIO, SIZES, buildCells } from './cells.mjs';
import { AREAS as FRONT } from './scene-front.mjs';
import { SOUTH } from './scene-south.mjs';
import { southCells } from './south-shaders.mjs';
const AREAS = { ...FRONT, ...SOUTH };
import { b64encode } from '/src/shared/format.ts';

const NAME = new URLSearchParams(location.search).get('area'), AREA = AREAS[NAME], PARTS = AREA?.parts ?? [{ world: 'nave', lods: [1, 1.9, 3.6] }]; // pengali ukuran huruf: dekat, sedang, jauh
async function run() {
  const load = async (name) => { const buf = await (await fetch(`./${name}.world`)).blob(); return unpackWorld(new Uint8Array(await new Response(buf.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); };
  const maps = await Promise.all(PARTS.map((p) => load(p.world))), H = maps.at(-1).header;
  const gl = document.createElement('canvas').getContext('webgl2'), p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, FULL_VERT], [gl.FRAGMENT_SHADER, AREA?.area >= 9 ? southCells(CELL_FRAG, AREA.area) : CELL_FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
  const tex = (unit, w, h, data) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
  const u = (n) => gl.getUniformLocation(p, n), mapW = H.width / H.ppu, mapH = H.height / H.ppu;
  gl.uniform1i(u('uA'), 0); gl.uniform1i(u('uB'), 1); gl.uniform1i(u('uCell'), 2);
  gl.uniform4f(u('uMap'), H.u0, H.v0, mapW, mapH); gl.uniform4f(u('uProj'), H.sin, H.cos, H.near, H.far); gl.uniform4f(u('uView'), 0, 0, 60, 3);
  gl.uniform3fv(u('uMoon'), H.moon);  gl.uniform3f(u('uPlayer'), 0, 0, 900); gl.uniform1fv(u('uPower'), [1, 1, 1, 0, 0]); gl.uniform3f(u('uBack'), 0, 0.35, 0);
  gl.uniform3fv(u('uLight'), [...H.lights.flat(), 0, -50, 0, 0, -50, 0]); gl.uniform3fv(u('uCol'), [1.75, 0.72, 0.2, 2.1, 0.92, 0.28, 2.1, 0.92, 0.28, 0, 0, 0, 0, 0, 0]);
  const lods = [], planes = [];
  for (const [part, zoom] of PARTS.flatMap((p, i) => p.lods.map((z) => [i, z]))) {
    const map = maps[part], h = map.header, box = [h.u0, h.v0, h.width / h.ppu, h.height / h.ppu]; tex(0, h.width, h.height, map.a); tex(1, h.width, h.height, map.b); gl.uniform4f(u('uMap'), ...box);
    gl.uniform1f(u('uArea'), AREA?.area ?? 0); gl.uniform1f(u('uFar'), !AREA && zoom > 1 ? (zoom > 3 ? 1 : 0.6) : 0); const grids = [];
    buildCells(map, zoom).forEach((g, k) => {
      const { cols, rows } = g, n = cols * rows, fb = gl.createFramebuffer(), color = [3, 4, 5].map((i) => tex(i, cols, rows, null)); tex(2, cols, rows, g.data);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); color.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i));
      gl.viewport(0, 0, cols, rows); gl.uniform4f(u('uGrid'), g.x0, g.y0, SIZES[k] * zoom, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const [a, b, c] = [0, 1, 2].map((i) => { const d = new Uint8Array(n * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; });
      // Plane: merah, hijau, biru (5 bit), depth 12 bit (atas, bawah), isian<<4|baris atlas, terisi<<6|kaca<<5|kolom atlas.
      const out = Array.from({ length: 7 }, () => new Uint8Array(n));
      for (let i = 0; i < n; i++) { const o = i * 4; if (!a[o + 3]) continue; for (let q = 0; q < 3; q++) out[q][i] = a[o + q] >> 3; out[3][i] = c[o]; out[4][i] = c[o + 1]; out[5][i] = (b[o + 3] & 240) | b[o + 1]; out[6][i] = 64 | (c[o + 2] ? 32 : 0) | (b[o] & 31); }
      for (const pl of out) for (let y = 0; y < rows; y++) { let v = 0; for (let x = 0; x < cols; x++) { const q = pl[y * cols + x]; pl[y * cols + x] = q - v; v = q; } }
      planes.push(...out); grids.push({ cols, rows, x0: g.x0, y0: g.y0, w: SIZES[k] * zoom, box }); color.forEach((t) => gl.deleteTexture(t));
    });
    lods.push(grids);
  }
  const { sin, cos, near, far, moon, lights, colliders, boxes } = H;
  const head = new TextEncoder().encode(JSON.stringify({ ratio: RATIO, lods, u0: H.u0, v0: H.v0, width: mapW, height: mapH, sin, cos, near, far, moon, lights, colliders, boxes }));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length, true);
  const gz = new Uint8Array(await new Response(new Blob([len, head, ...planes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  window.__worldBake = b64encode(gz); document.getElementById('status').textContent = `Complete: ${Math.round(gz.length / 1024)} KB, ${lods.flat().map((g) => g.cols + 'x' + g.rows).join(' ')}, error ${gl.getError()}`;
}
run().catch((e) => { document.getElementById('status').textContent = window.__worldError = String(e.stack ?? e); });
