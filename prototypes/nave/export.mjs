// Aula Kaca → hall.scene untuk Home di portfolio: tiap sel = huruf + warna + depth, cahaya sudah dihitung.
// Situs cukup menempel huruf ke canvas 2D, jadi tidak perlu WebGL dan ringan di HP.
import { unpackWorld } from './format.mjs';
import { FULL_VERT, CELL_FRAG, SHAPE_ROW } from './shaders.mjs';
import { RATIO, SIZES, buildCells } from './cells.mjs';
import { b64encode } from '/src/shared/format.ts';

const FAR = Number(new URLSearchParams(location.search).get('zoom') ?? 1), HERO = FAR > 1 ? [3, 0, 1] : [1.2, 0, -8]; // tempat karakter berdiri: bayangannya ikut di-bake
// Baris = material, 8 tingkat terang × 4 variasi.
const RAMPS = [
  [' .. ', '-:-.', '=-/=', '=%=/', '%=%8', '8%88', '8888', '88B8'],       // dinding
  ['  . ', '.,:.', 'crvx', 'apqd', 'wsoz', 'QO0D', '8&%#', '@M#B'],       // jalan batu
  [' .| ', '|:!|', '|!l|', '|lI|', 'l|1I', 'HI1l', 'HNHI', 'HMHN'],       // kayu
  [' .: ', ':;:;', ';i;|', 'i|j;', 'S5sj', 'S$5S', '$S&$', '$&S$'],       // kain
  [' .. ', '.:.-', ':-=:', '=+x=', 'xoa+', 'o8xa', '8&80', '@8&#'],       // batu halus
  ['.:.-', ':=-:', '=+*=', '*x#+', '#%#*', '%@#%', '@%@#', '@@%@'],       // logam terang
  ['....', '::.:', '|:|:', '+|+|', '#+|#', '#H#+', 'H#H#', '#H##'],       // besi
  [],                                                                    // 7: garis tepi, api, percikan
  ["..'.", ".',`", "',;`", '/;\\/', 'v/\\Y', 'vVYv', 'VWYV', 'WMVW'],  // 8: bulu
  [' .. ', '.,.-', '-~:c', 'c~ov', 'ocao', 'aeoa', '0a8o', '80@8'],       // 9: kulit dan samak
  [" .' ", ".|'/", '/|\\|', '|/\\(', '(|)/', '{|}(', 'S{}|', 'S&{}'],  // 10: rambut
];
function glyph(tile, row) {
  if (row === 15) return SHAPE_ROW[tile] ?? ' ';
  if (row === 7) return '|';
  return RAMPS[row]?.[tile >> 2]?.[tile & 3] ?? ' ';
}
async function run() {
  const buf = await (await fetch('./nave.world')).blob(), map = unpackWorld(new Uint8Array(await new Response(buf.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())), H = map.header;
  const gl = document.createElement('canvas').getContext('webgl2'), p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, FULL_VERT], [gl.FRAGMENT_SHADER, CELL_FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
  const tex = (unit, w, h, data) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
  tex(0, H.width, H.height, map.a); tex(1, H.width, H.height, map.b);
  const u = (n) => gl.getUniformLocation(p, n), mapW = H.width / H.ppu, mapH = H.height / H.ppu;
  gl.uniform1i(u('uA'), 0); gl.uniform1i(u('uB'), 1); gl.uniform1i(u('uCell'), 2);
  gl.uniform4f(u('uMap'), H.u0, H.v0, mapW, mapH); gl.uniform4f(u('uProj'), H.sin, H.cos, H.near, H.far); gl.uniform4f(u('uView'), 0, 0, 60, 3);
  gl.uniform3fv(u('uMoon'), H.moon); gl.uniform1f(u('uFar'), FAR > 1 ? 1 : 0); gl.uniform3fv(u('uPlayer'), HERO); gl.uniform1fv(u('uPower'), [1, 1, 1, 0, 0]); gl.uniform3f(u('uBack'), 0, 0.35, 0);
  gl.uniform3fv(u('uLight'), [...H.lights.flat(), 0, -50, 0, 0, -50, 0]); gl.uniform3fv(u('uCol'), [1.75, 0.72, 0.2, 2.1, 0.92, 0.28, 2.1, 0.92, 0.28, 0, 0, 0, 0, 0, 0]);
  const chars = [' '], idx = (c) => (chars.includes(c) ? chars.indexOf(c) : chars.push(c) - 1), grids = [], planes = [];
  buildCells(map, FAR).forEach((g, k) => {
    const { cols, rows } = g, n = cols * rows, fb = gl.createFramebuffer(), color = [tex(3, cols, rows, null), tex(4, cols, rows, null)]; tex(2, cols, rows, g.data);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); color.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, cols, rows); gl.uniform4f(u('uGrid'), g.x0, g.y0, SIZES[k] * FAR, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const [a, b] = [0, 1].map((i) => { const d = new Uint8Array(n * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; });
    // Plane: huruf, merah, hijau, biru, depth, warna isian. Warna 5 bit; sel gelap dianggap kosong tetapi tetap menutupi yang di belakangnya.
    const out = Array.from({ length: 6 }, () => new Uint8Array(n));
    for (let i = 0; i < n; i++) { const o = i * 4; if (!a[o + 3]) continue; out[0][i] = 1 + idx(glyph(b[o], b[o + 1])); for (let c = 0; c < 3; c++) out[1 + c][i] = a[o + c] >> 3; out[4][i] = b[o + 2]; out[5][i] = b[o + 3] >> 4; }
    for (const pl of out) for (let y = 0; y < rows; y++) { let v = 0; for (let x = 0; x < cols; x++) { const c = pl[y * cols + x]; pl[y * cols + x] = c - v; v = c; } }
    planes.push(...out); grids.push({ cols, rows, x0: g.x0, y0: g.y0, w: SIZES[k] * FAR });
  });
  const toMap = ([x, y, z]) => [x, y * H.cos - z * H.sin].map((v) => +v.toFixed(3));
  const head = new TextEncoder().encode(JSON.stringify({ ratio: RATIO, chars: chars.join(''), grids, box: [H.u0, H.v0, mapW, mapH], fires: H.lights.map(toMap), hero: toMap(HERO) }));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length, true);
  const gz = new Uint8Array(await new Response(new Blob([len, head, ...planes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  window.__worldBake = b64encode(gz); document.getElementById('status').textContent = `Complete: ${Math.round(gz.length / 1024)} KB, ${grids.map((g) => g.cols + 'x' + g.rows).join(' ')}, error ${gl.getError()}`;
}
run().catch((e) => { document.getElementById('status').textContent = window.__worldError = String(e.stack ?? e); });
