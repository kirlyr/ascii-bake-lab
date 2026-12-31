// The Glass Nave: jalan luar → lorong → aula, dan jalan ke barat → rawa → Rainhold (rainhold.mjs). Satu koordinat (milik aula), kecuali rawa dan wilayah lain (regions/): peta terpisah di balik kabut. WebGL2 polos; lingkungan = huruf yang sudah jadi (*.cells),
// tokoh dan api digambar langsung.
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/cinzel/latin-600.css';
import { normYaw } from '/src/shared/turn.ts';
import * as SH from './shaders.mjs';
import { RAIN_GLYPHS, SHAPE_ROW } from '../gate/shaders.mjs';
import { loadHero } from './hero.mjs';
import { unpackBlades } from './grass.mjs';
import { mountRainhold } from './rainhold.mjs';
import { REGIONS, lanes } from './regions/index.mjs';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('view');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SPEED = 3.4, START = 13, MIN = 1.2; // tinggi layar awal dan terdekat (unit)
const portrait = () => canvas.height > canvas.width;
// off = letak area di dunia (x, y, z). roam = saat mundur penuh kamera tetap mengikuti tokoh, di antara dua batas x (area). edges = batas tinggi layar antar ukuran huruf. far = bidikan kamera saat mundur penuh. vista = titik mundur sendiri.
const AREAS = {
  front: { url: new URL('./front.cells', import.meta.url), id: 1, off: [0, -2, 59], edges: [20, 36, 66], gain: [1.6, 2, 2.6, 2.6], far: { h: 108, v: 37, up: 0.38 }, max: () => clamp(75 * (canvas.height / canvas.width), 108, 142), vista: { x: 0, z: 105, r: 8 } },
  tunnel: { url: new URL('./tunnel.cells', import.meta.url), id: 2, off: [0, 0, 0], edges: [17], gain: [1.5, 1.7, 1.7, 1.7], far: { h: 23, v: -3.6, up: 0 }, max: () => (portrait() ? 30 : 23), vista: { x: 0, z: 45, r: 7 } },
  nave: { url: new URL('./nave.cells', import.meta.url), id: 0, off: [0, 0, 0], edges: [20, 36], gain: [1.75, 2, 3.2, 3.2], far: { h: 56, v: 23, up: 0.26 }, max: () => Math.max(56, 50 * (canvas.height / canvas.width)), vista: { x: 0, z: 0, r: 3 } },
  west: { url: new URL('./west.cells', import.meta.url), id: 3, off: [-96, -2, 68.5], edges: [21, 40], gain: [1.6, 2, 2.6, 2.6], far: { h: 54, v: 18.5, up: 0.3, roam: [-34, 60] }, max: () => (portrait() ? 76 : 60), vista: { x: -88, z: 79.5, r: 8 }, name: 'Road to Rainhold' },
  side: { url: new URL('./side.cells', import.meta.url), id: 5, off: [72, -2, 68.5], edges: [21, 40], gain: [1.6, 2, 2.6, 2.6], far: { h: 58, v: 16, up: 0.3, roam: [-14, 14] }, max: () => (portrait() ? 74 : 62), vista: { x: 72, z: 96, r: 7 }, name: 'The Fallen Side' },
  marsh: { url: new URL('./marsh.cells', import.meta.url), id: 7, off: [-330, -2, 68.5], edges: [24, 40], gain: [1.6, 2, 2.6, 2.6], far: { h: 47, v: 12.5, up: 0.3, roam: [-30, 30] }, max: () => (portrait() ? 64 : 48), vista: { x: -330, z: 79.5, r: 8 }, name: 'The Drowned Road', blades: new URL('./marsh.blades', import.meta.url), rain: 999, fire: 'camp', power: [1, 1.7, 1.7], fires: 1 },
};
const LANE = [73.9, 85.5], PATH = 79.5; // jalan barat: batas z dan tengahnya
const PLACE = 'The Glass Nave', MIST = [0.42, 0.47, 0.55];
/**
 * Pintu keluar tiap peta. side = arah keluar (w e n s), at = letak tepinya, lo..hi = lebar jalan di sumbu lain (kosong = semua),
 * to = peta tujuan, x/z = letak tiba (kosong = tetap), high = tinggi tirai kabut di atas jalan (kosong = seluruh layar).
 * Tiga gerbang pusat (gate) dibuka oleh wilayah di regions/; selama belum ada, jalannya berakhir di kabut.
 */
const EDGE = { west: -142, east: -272, hold: -388 }; // x tepi peta: ujung jalan barat = tepi timur rawa, lalu tepi barat rawa = Rainhold
const EXITS = {
  west: [{ side: 'w', at: EDGE.west, to: 'marsh', x: EDGE.east - 1 }],
  marsh: [{ side: 'e', at: EDGE.east, to: 'west', x: EDGE.west + 1 }, { side: 'w', at: EDGE.hold, to: 'rainhold' }],
  side: [{ gate: 'east', side: 'e', at: 96, lo: 101.2, hi: 109.8 }, { gate: 'north', side: 'n', at: 25, lo: 67.8, hi: 76.2, high: 24, wide: [62, 1e5] }],
  front: [{ gate: 'south', side: 'e', at: 42, lo: 127.8, hi: 136.2, high: 7 }],
};
const GATES = { east: { map: 'side', x: 94.5, z: 105.5, yaw: 90 }, north: { map: 'side', x: 72, z: 26.5, yaw: 0 }, south: { map: 'front', x: 40.5, z: 132, yaw: 90 } }; // letak kembali ke peta pusat
const NEAR = { front: ['tunnel', 'nave', 'west', 'side'], tunnel: ['front', 'nave'], nave: ['tunnel', 'front'], west: ['front', 'side'], side: ['front', 'west'], marsh: [] }; // peta yang tersambung tanpa kabut
for (const [k, e] of Object.entries(EXITS)) AREAS[k].exits = e;
AREAS.side.walk = lanes([[20, 101.2, 96, 109.8], [67.8, 25, 76.2, 109.8]]);
AREAS.front.signs = [[-6, 79.5, 9, '← Rainhold'], [6, 105.5, 8, '→ The Buried Reach · Stillbell Peak'], [2, 131.5, 7, '→ The Cinderworks']]; AREAS.side.signs = [[72, 105.5, 9, '↑ Stillbell Peak · The Buried Reach →']];
for (const R of REGIONS) {
  for (const [k, a] of Object.entries(R.maps)) AREAS[k] = { off: [0, 0, 0], edges: [22, 40], gain: [1.6, 2, 2.6, 2.6], max: () => a.far.h * (portrait() ? 1.35 : 1.02), ...a, region: R };
  for (const [k, g] of Object.entries(R.gates)) Object.assign(Object.values(EXITS).flat().find((e) => e.gate === k), g);
}
for (const [k, a] of Object.entries(AREAS)) { a.key = k; a.exits ??= []; for (const e of a.exits) if (GATES[e.to]) { const { map: to, ...at } = GATES[e.to]; Object.assign(e, { to, ...at }); } }
let halted = false, rush = 1;
const FIG = [20, 36, 66], FIG_CELL = [0.024, 0.045, 0.09, 0.16];
const FADE = 1.1, LETTERS = 0.7; // detik: pindah area, ganti ukuran huruf
let D0 = -155, D1 = 65; // rentang depth bersama peta pusat; wilayah lain memakai rentangnya sendiri
const useDepth = (a) => { [D0, D1] = a.region ? [a.map.near + a.dd, a.map.far + a.dd] : [-155, 65]; };

const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const player = { x: 0, y: -2, z: 121, yaw: 180 }, follow = { x: 0, z: 121 }, keys = new Set(), look = { x: 0, y: 0, tx: 0, ty: 0 };
let zoom = START, target = START, shown = START, vista = 0, vistaOff = false, destination = null, moving = false, stuck = 0, time = 0;
let map, hero, progs, empty, moteVao, moteBuf, ppu = 60, cam = [0, 0], swap = 1, fading = false;
let area = AREAS.front, now = { area, lod: 0 }, old = now, shift = [0, 0]; // shift = sisa selisih kamera setelah pindah area
const widest = () => area.max();
/** Batas zoom manual: tokoh tidak pernah lebih kecil dari 18 px. Pemandangan penuh tetap muncul di titik pandang. */
const farthest = () => Math.min(widest(), (stage.clientHeight * 1.75) / 18);
const toMap = (x, y, z) => [x, y * map.cos - z * map.sin];
const fail = (e) => { console.error(e); $('loading').classList.remove('done'); $('loading').textContent = 'The hall could not be drawn here. Try a newer browser.'; };

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
  return { p, u };
}
const gunzip = async (url) => { const res = await fetch(url); if (!res.ok) throw new Error(`${url} is missing.`); return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };

// Dikerjakan sedikit demi sedikit (maksimal ±5 ms per giliran), karena lorong dan aula dimuat saat pemain sudah berjalan.
async function loadArea(a, calm = true) {
  const buf = await gunzip(a.url), len = new DataView(buf.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))), lods = [], BAND = 24;
  let o = 4 + len, t0 = performance.now(); map ??= head;
  const [, dy, dz] = a.off; a.dv = dy * head.cos - dz * head.sin; a.dd = -dy * head.sin - dz * head.cos;
  for (const grids of head.lods) {
    const set = []; lods.push(set);
    for (const [i, g] of grids.entries()) {
      const { cols, rows } = g, n = cols * rows, P = Array.from({ length: 7 }, () => buf.subarray(o, (o += n))), tex = gl.createTexture(), d = new Uint32Array(cols * BAND * 2), v = new Uint8Array(7);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32UI, cols, rows);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (let y = 0; y < rows; y += BAND) {
        const h = Math.min(BAND, rows - y);
        for (let r = 0, q = 0; r < h; r++) {
          v.fill(0); // tiap plane = selisih mendatar
          for (let x = 0, k = (y + r) * cols; x < cols; x++, k++, q += 2) {
            for (let c = 0; c < 7; c++) v[c] += P[c][k];
            // R: baris atlas 4 | depth 12 | merah 5 | hijau 5 | biru 5. G: kolom 5 | kaca 1 | terisi 1 | (kosong) | isian 4.
            d[q] = v[6] ? (v[5] & 15) | ((v[4] >> 4) << 4) | (v[3] << 8) | (v[0] << 16) | (v[1] << 21) | (v[2] << 26) : 0; d[q + 1] = v[6] ? v[6] | ((v[5] >> 4) << 8) : 0;
          }
        }
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, cols, h, gl.RG_INTEGER, gl.UNSIGNED_INT, d, 0);
        if (calm && performance.now() - t0 > 5) { await new Promise((f) => setTimeout(f)); t0 = performance.now(); }
      }
      set.push({ tex, grid: [g.x0, g.y0, g.w, i * 0.0003], box: g.box ?? [head.u0, head.v0, head.width, head.height] });
    }
  }
  Object.assign(a, { map: head, lods });
}
/** Pola kaca → tekstur 1024², sekali saat mulai. */
function drawGlass() {
  const { p } = program(SH.FULL_VERT, SH.GLASS_FRAG), tex = gl.createTexture(), fb = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 1024);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.viewport(0, 0, 1024, 1024); gl.useProgram(p); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(p);
}

// Atlas 32×16, susunannya sama dengan Castle Gate: per baris satu bahan, 8 tingkat terang × 4 variasi huruf.
const RAMPS = [
  [' .. ', '-:-.', '=-/=', '=%=/', '%=%8', '8%88', '8888', '88B8'], ['  . ', '.,:.', 'crvx', 'apqd', 'wsoz', 'QO0D', '8&%#', '@M#B'],
  [' .| ', '|:!|', '|!l|', '|lI|', 'l|1I', 'HI1l', 'HNHI', 'HMHN'], [' .: ', ':;:;', ';i;|', 'i|j;', 'S5sj', 'S$5S', '$S&$', '$&S$'],
  [' .. ', '.:.-', ':-=:', '=+x=', 'xoa+', 'o8xa', '8&80', '@8&#'], ['.:.-', ':=-:', '=+*=', '*x#+', '#%#*', '%@#%', '@%@#', '@@%@'],
  ['....', '::.:', '|:|:', '+|+|', '#+|#', '#H#+', 'H#H#', '#H##'], [], ["..'.", ".',`", "',;`", '/;\\/', 'v/\\Y', 'vVYv', 'VWYV', 'WMVW'],
  [' .. ', '.,.-', '-~:c', 'c~ov', 'ocao', 'aeoa', '0a8o', '80@8'], [" .' ", ".|'/", '/|\\|', '|/\\(', '(|)/', '{|}(', 'S{}|', 'S&{}'],
];
function buildAtlas() {
  const tw = 32, th = 52, c = document.createElement('canvas'); c.width = tw * 32; c.height = th * 16;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff'; x.font = '700 47px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const put = (g, i, row) => { x.save(); x.beginPath(); x.rect(i * tw, row * th, tw, th); x.clip(); x.fillText(g, i * tw + tw / 2, row * th + th / 2 + 2); x.restore(); };
  RAMPS.forEach((ramp, row) => ramp.forEach((set, level) => [...set].forEach((g, v) => put(g, level * 4 + v, row))));
  [...'||‾‾'].forEach((g, i) => put(g, i, 7)); [...'^*"\'A^&*'].forEach((g, i) => put(g, 16 + i, 7)); [...'*o°.'].forEach((g, i) => put(g, 28 + i, 7)); [...RAIN_GLYPHS].forEach((g, i) => put(g, 4 + i, 7)); put('\\', 1, 11);
  hero.glyphs.forEach((g, i) => put(g, i, 12)); SHAPE_ROW.forEach((g, i) => put(g, i, 15));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
}

// Tinggi lantai dunia: tangga luar (5 anak, scene-front.mjs) dan tangga di kaki jendela (4 anak, scene.mjs).
function ground(x, z) {
  if (area.region) return area.ground(x - area.off[0], z - area.off[2], player.y - area.off[1]) + area.off[1];
  if (area === AREAS.marsh) return -1.65; // lempeng jalan di rawa
  if (area === AREAS.side) return -2;
  if (z > 58.9) { for (let i = 0; i < 5; i++) if (z - 59 < 1.3 + i * 1.1 && Math.abs(x) < 11 + i * 1.2) return -0.4 * i; return -2; }
  for (let i = 0; i < 4; i++) if (z < -14.1 + i * 0.9 && Math.abs(x) < 15 + i * 0.8) return (4 - i) * 0.3;
  return 0;
}
// Bukaan: [z, setengah lebar, sisi lapang]. Dari sisi lapang hanya bisa masuk lewat lebar bukaan.
const DOORS = [[22.2, 2.65, -1], [25.8, 2.65, 1], [54, 1.45, -1], [58.4, 1.45, 1]];
const RIBS = [3, 3.9, 5, 6.3, 7.8, 9.6]; // setengah lebar lorong tiap 5,2 unit mulai z 24
function pushOut(p, { off: [ox, , dz], map: m }) {
  if (!m) return; p.x -= ox;
  for (const [x, z, r] of m.colliders) { const dx = p.x - x, dy = p.z - dz - z, d = Math.hypot(dx, dy), R = r + 0.28; if (d < R) { const k = d > 0.001 ? R / d : 1; p.x = x + dx * k; p.z = z + dz + dy * k; } }
  for (const [x0, z0, x1, z1] of m.boxes) {
    const out = [p.x - x0 + 0.28, x1 + 0.28 - p.x, p.z - dz - z0 + 0.28, z1 + 0.28 - p.z + dz], k = Math.min(...out), i = out.indexOf(k);
    if (k > 0) { if (i === 0) p.x -= k; else if (i === 1) p.x += k; else if (i === 2) p.z -= k; else p.z += k; }
  }
  p.x += ox;
}
/** Jalan ke barat, menyempit ke lebar jalan rawa menjelang kabut. */
function collideWest(p) {
  pushOut(p, AREAS.west); p.x = Math.max(p.x, EDGE.west); const k = smooth(EDGE.west + 18, EDGE.west + 3, p.x);
  p.z = clamp(p.z, mix(LANE[0], PATH - 2, k), mix(LANE[1], PATH + 2, k)); return p;
}
function collide(p, from = player) {
  if (area.region || area === AREAS.side) { pushOut(p, area); const [ox, , oz] = area.off; if (area === AREAS.side) { p = area.walk(p, from); if (p.x < 23.5) p.z = clamp(p.z, 101.2, 109.8); return p; } const q = area.walk({ x: p.x - ox, z: p.z - oz }, { x: from.x - ox, z: from.z - oz }); return { x: q.x + ox, z: q.z + oz }; }
  if (area === AREAS.marsh) { p.x = clamp(p.x, EDGE.hold, EDGE.east); p.z = clamp(p.z, PATH - 2, PATH + 2); return p; }
  // Cabang ke barat terbuka di antara dua pilon, begitu gambarnya selesai dimuat.
  if (from.z > 58.4 && p.x < -23) { if (from.x < -23 || (AREAS.west.lods && p.z > 75.6 && p.z < 83.4)) return collideWest(p); p.x = -23; }
  // Cabang timur, dan belokan jalan selatan.
  if (from.z > 58.4 && p.x > 23) { if (AREAS.side.lods && p.z > 101.2 && p.z < 109.8 && from.z > 101.2 && from.z < 109.8) return { x: p.x, z: p.z }; if (from.z > 127.8 && from.x > 22.9) return { x: clamp(p.x, 22.95, 42), z: clamp(p.z, 127.8, 136.2) }; p.x = 23; }
  if (p.z > 58) pushOut(p, AREAS.front); else if (p.z > 25) pushOut(p, AREAS.tunnel); else pushOut(p, AREAS.nave);
  for (const [z, half, side] of DOORS) if (Math.abs(p.x) > half && (from.z - z) * side >= 0 && (p.z - z) * side < 0) p.z = z;
  const back = !AREAS.tunnel.lods ? 57.4 : !AREAS.nave.lods ? 27 : -14.7; // area berikutnya belum selesai dimuat
  p.z = clamp(p.z, Math.min(back, from.z), 137);
  const half = p.z >= 58.4 ? 23 : p.z > 54 ? 1.45 : p.z >= 25.8 ? RIBS[Math.min(5, Math.ceil((p.z - 25.6) / 5.2))] - 0.35 : p.z > 22.2 ? 2.65 : 26;
  p.x = clamp(p.x, -half, half);
  return p;
}
/** Area menurut posisi, dengan jeda kecil supaya berdiri di ambang tidak bolak-balik. */
function areaAt(z, x) {
  if (area === AREAS.marsh || area.region) return area;
  if (area === AREAS.side) return x < 22.5 ? AREAS.front : area;
  if (area === AREAS.west) return x > -22.5 ? AREAS.front : area;
  if (area === AREAS.front && x < -24 && z > 58.4 && AREAS.west.lods) return AREAS.west;
  if (area === AREAS.front && x > 24 && z < 120 && AREAS.side.lods) return AREAS.side;
  if (area === AREAS.front) return z < 56.2 && AREAS.tunnel.lods ? AREAS.tunnel : area;
  if (area === AREAS.tunnel) return z > 57 ? AREAS.front : z < 22.6 && AREAS.nave.lods ? AREAS.nave : area;
  return z > 56.6 ? AREAS.front : z > 23.4 ? AREAS.tunnel : area;
}
const stick = { on: false, id: -1, x0: 0, y0: 0, x: 0, y: 0, at: 0 };
function update(dt) {
  let dx = +keys.has('d') - +keys.has('a'), dz = +keys.has('s') - +keys.has('w'), pace = 1;
  if (dx || dz) destination = null;
  if (stick.on && Math.hypot(stick.x, stick.y) > 0.18) { destination = null; dx = stick.x; dz = stick.y; pace = clamp(Math.hypot(dx, dz), 0.45, 1); }
  if (destination) { dx = destination.x - player.x; dz = destination.z - player.z; if (Math.hypot(dx, dz) < 0.12) { destination = null; dx = dz = 0; } }
  moving = false;
  const d = Math.hypot(dx, dz);
  if (d) {
    const want = Math.min(SPEED * pace * rush * dt, destination ? d : Infinity), n = Math.max(1, Math.ceil(want / 0.3)), step = want / n; let went = 0; // langkah kecil, supaya laju ×6 tidak melompati dinding
    for (let i = 0; i < n; i++) { const next = collide({ x: player.x + (dx / d) * step, z: player.z + (dz / d) * step }); went += Math.hypot(next.x - player.x, next.z - player.z); player.x = next.x; player.z = next.z; }
    moving = went > want * 0.15; stuck = went < want * 0.3 ? stuck + dt : 0; if (stuck > 0.4) { destination = null; stuck = 0; }
    player.yaw = normYaw(Math.round((Math.atan2(-dx, dz) * 180) / Math.PI / 45) * 45);
    if (moving) $('help').style.opacity = 0;
  }
  const at = (k) => (reduced ? 1 : 1 - Math.exp(-dt * k));
  player.y += (ground(player.x, player.z) - player.y) * at(14);
  const tail = at(rush > 1 ? 9 : 5); follow.x += (player.x - follow.x) * tail; follow.z += (player.z - follow.z) * tail; look.x += (look.tx - look.x) * at(5); look.y += (look.ty - look.y) * at(5);
  zoom += (target - zoom) * at(5);
  enter(areaAt(player.z, player.x)); if (!away) journey();
  // Titik pandang. Zoom manual di dalamnya menang sampai pemain pergi.
  const { vista: V, off: O } = area, inside = !!V && Math.hypot(player.x - V.x - (area.region ? O[0] : 0), player.z - V.z - (area.region ? O[2] : 0)) < V.r; if (!inside) vistaOff = false;
  vista += ((inside && !vistaOff ? 1 : 0) - vista) * at(1.3); if (vista < 0.001) vista = 0;
}
/** Pindah area: gambar lama memudar, kamera menyusul pelan dari bidikan lama. */
function enter(next) {
  if (next === area) return;
  const was = aim(shown); area = next; const is = aim(shown); shift = shift.map((v, i) => v + was[i] - is[i]);
  zoom = shown; vista = 0; vistaOff = false; target = Math.min(target, widest()); settle();
  if (fading && swap < 1 && old.area === next) { [now, old] = [old, now]; swap = 1 - swap; } else { old = now; now = { area, lod: lodFor(area, 0) }; swap = 0; }
  fading = true; if (reduced) { swap = 1; shift = [0, 0]; }
}
const zoomBy = (k) => { if (k > 1 && vista > 0.05 && !vistaOff) return; if (vista > 0.05 && !vistaOff) { vistaOff = true; zoom = target = shown; vista = 0; } target = clamp(target * k, MIN, farthest()); $('in').disabled = target <= MIN; $('out').disabled = target >= farthest(); };

const lodFor = ({ edges }, was) => { let i = 0; while (i < edges.length && shown > edges[i] * (was > i ? 0.94 : 1.06)) i++; return i; };
/** Pusat kamera di peta dunia untuk tinggi layar h: karakter di sepertiga bawah, lalu bergeser ke bidikan jauh area. */
function aim(h) {
  const [u, v] = toMap(follow.x, player.y, follow.z), { far } = area, wide = smooth(START, far.h, h), close = clamp((4.5 - h) / 2.5, 0, 1);
  const hub = far.roam ? clamp(u, area.off[0] + far.roam[0], area.off[0] + far.roam[1]) : 0;
  // Bidikan jauh boleh bergeser dari tokoh, tetapi tokoh selalu tinggal di bagian tengah layar dan tidak pernah menempel di tepi.
  const side = (h * stage.clientWidth) / stage.clientHeight * 0.2, x = mix(u, hub, wide), y = mix(v + Math.max(1.3, h * 0.32), area.dv + far.v + Math.max(0, h - far.h) * far.up, wide);
  return [clamp(x, u - side, u + side) + look.x * 1.2 * close, clamp(y, v - h * 0.2, v + h * 0.38) + look.y * close];
}
function camera(w, h, dt) {
  const max = widest(); target = Math.min(target, farthest());
  // Campuran logaritmik: mundurnya terasa rata dari dekat sampai jauh.
  shown = Math.exp(mix(Math.log(zoom), Math.log(Math.max(max, zoom)), vista * vista * (3 - 2 * vista))); ppu = h / shown;
  shift = shift.map((v) => v * Math.exp(-dt * 2.2)); cam = aim(shown).map((v, i) => v + shift[i]);
  // Pergantian ukuran huruf, dengan jeda di sekitar batas supaya tidak bolak-balik.
  if (swap < 1) swap = Math.min(1, swap + dt / (fading ? FADE : LETTERS));
  if (swap >= 1) { const want = lodFor(area, now.lod); fading = false; if (want !== now.lod) { old = now; now = { area, lod: want }; swap = reduced ? 1 : 0; } }
}
function render() {
  const w = canvas.width, h = canvas.height, flick = (k) => (reduced ? 0 : Math.sin(time * 9 + k * 4) * 0.05 + Math.sin(time * 23 + k * 9) * 0.04);
  // Selama pindah area, tokoh dan api ikut area lama sampai setengah jalan.
  const on = fading && swap < 0.5 ? old.area : area, m = on.map, [ox, dy, dz] = on.off, here = [player.x - ox, player.y - dy, player.z - dz], size = FIG.filter((e) => shown > e).length;
  const c = hero.center, glow = c ? [here[0] + c[0], here[1] + c[1] * map.cos - c[2] * map.sin, here[2] - c[1] * map.sin - c[2] * map.cos] : [0, -50, 0];
  const at = [...m.lights.flat(), ...glow, 0, -50, 0], P = on.power ?? [1, 1, 1], G = gear(on), pow = [P[0] + (P[0] ? flick(0) : 0), P[1] + (P[1] ? flick(1) : 0), P[2], c ? 0.9 : 0, 0], col = [1.75, 0.72, 0.2, 2.1, 0.92, 0.28, 2.1, 0.92, 0.28, ...hero.glow, 0, 0, 0];
  const use = ({ p, u }, kind, world = false) => {
    gl.useProgram(p); gl.uniform1i(u.uAtlas, 0); gl.uniform1i(u.uFig, 1); gl.uniform1i(u.uGlass, 10); const du = world ? 0 : ox, dv = world ? 0 : on.dv, dd = world ? 0 : on.dd;
    gl.uniform4f(u.uProj, map.sin, map.cos, D0 - dd, D1 - dd); gl.uniform4f(u.uView, cam[0] - du, cam[1] - dv, ppu, reduced ? 3 : time); gl.uniform2f(u.uRes, w, h);
    gl.uniform3fv(u.uMoon, map.moon); gl.uniform3fv(u.uPlayer, here); gl.uniform3fv(u.uLight, at); gl.uniform1fv(u.uPower, pow); gl.uniform3fv(u.uCol, col); gl.uniform3f(u.uBack, 0, 0, 0); gl.uniform1f(u.uFar, 0); gl.uniform1f(u.uArea, on.id);
    if (kind !== undefined) gl.uniform2f(u.uKind, kind, 0);
    return u;
  };
  gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(empty);
  { const u = use(progs.hall, undefined, true), sets = [now, old], grids = sets.map((q) => q.area.lods[q.lod]);
    grids.forEach((set, k) => set.forEach((g, i) => { const unit = 2 + k * 4 + i; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, g.tex); gl.uniform1i(u[`u${k ? 'Old' : 'Now'}${i}`], unit); }));
    gl.uniform4fv(u.uGrid, grids.flatMap((set) => set.flatMap((g) => g.grid))); gl.uniform4fv(u.uBox, grids.flatMap((set) => set[0].box));
    gl.uniform4fv(u.uSet, sets.flatMap(({ area: a }) => [a.map.near, a.map.far, a.dv, a.id])); gl.uniform2fv(u.uDepth, sets.flatMap(({ area: a }) => [(a.map.far - a.map.near) / (D1 - D0), (a.map.near + a.dd - D0) / (D1 - D0)]));
    gl.uniform3fv(u.uHero, sets.flatMap(({ area: a }) => [player.x - a.off[0], player.y - a.off[1], player.z - a.off[2]])); gl.uniform3fv(u.uFires, sets.flatMap(({ area: a }) => a.map.lights.slice(a.fires ?? 0, 2 + (a.fires ?? 0)).flat()));
    gl.uniform1fv(u.uSide, sets.map(({ area: a }) => a.off[0])); gl.uniform1fv(u.uDim, sets.map(({ area: a }) => a.dim ?? 1)); gl.uniform1f(u.uFade, +fading); gl.uniform1f(u.uSwap, swap); gl.uniform1f(u.uCalm, smooth(START, 30, shown)); gl.uniform2f(u.uFlick, flick(0) * 2, flick(1) * 2); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  if (on.reeds) { const u = use(G.blade), half = w / ppu / 2 + 2; gl.uniform3f(u.uBack, 0, 0, reduced ? 0 : 1); for (const g of on.reeds) if (Math.abs(g.x + ox - cam[0]) < half + g.r) { gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, g.n); } gl.bindVertexArray(empty); }
  { // kabut di tepi peta, di belakang tokoh supaya ia tetap terlihat berjalan
    const k = thick(), hw = w / ppu / 2 + 16, hh = shown / 2 + 5, rects = on.exits.map((e) => curtain(on, e)).filter(([x0, v0, x1, v1]) => x0 < cam[0] + hw && x1 > cam[0] - hw && v0 < cam[1] + hh && v1 > cam[1] - hh).slice(0, 3);
    if (k > 0 || rects.length) {
      const u = use(progs.mist, undefined, true); while (rects.length < 3) rects.push([1e6, 1e6, 1e6, 1e6]);
      gl.uniform1f(u.uThick, k); gl.uniform1f(u.uSoft, 10); gl.uniform4fv(u.uRect, rects.flat()); gl.uniform2fv(u.uShift, mistAt); gl.uniform3fv(u.uTone, tone(on));
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    } }
  { const u = use(G.fig), F = hero.header;
    gl.uniform4fv(u.uBox, F.box); gl.uniform1f(u.uFrame, frameNo()); gl.uniform1f(u.uRange, F.range); gl.uniform3fv(u.uTint, hero.tint); gl.uniform1fv(u.uRow, hero.row);
    gl.uniform4f(u.uEnv, on.env?.[0] ?? [1, 0.6, 0.8, 0.6, 0, 0.6, 0, 0.7][on.id] ?? 0.6, on.env?.[1] ?? [1, 0, smooth(38, 31, player.z)][on.id] ?? 0, 0, hero.blade); gl.uniform3f(u.uEnvVis, 1, 1, 1); gl.uniform3fv(u.uBladeGlow, hero.glow.map((v) => v * 0.5)); gl.uniform2f(u.uLook, FIG_CELL[size], on.gain[size]);
    gl.uniform3f(u.uHilt, -1, 0, 0); gl.uniform4f(u.uBlade, 0, 0, 1, 0); gl.uniform4f(u.uBladeSize, 0, 0, 1, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  gl.depthMask(false); { const k = fading ? Math.abs(swap * 2 - 1) : 1; gl.blendColor(k, k, k, k); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_SRC_ALPHA); }
  if (on.fire !== 'none') { const f = on.fire === 'camp' ? progs.camp : progs.fire; use(f, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 170); use(f, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 3); }
  if (hero.list.length) {
    hero.fill(D0, D1, [1, 1.3, 2, 3][size]); gl.bindVertexArray(moteVao); gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, hero.floats, 0, hero.list.length * 8);
    for (const k of [0, 1]) { use(progs.mote, k, true); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, hero.list.length); } gl.bindVertexArray(empty);
  }
  if (!(on.id % 2)) { use(progs.dust, 0.1 * Math.max(1, shown / 18)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 260); }
  const rain = on.rain ?? (on === AREAS.west ? -12 : null);
  if (rain !== null && !reduced) for (const [k, n] of [[0, 1400 * 4], [1, 500 * 5]]) { const u = use(progs.rain, k); gl.uniform2f(u.uKind, k, rain); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  if (G.weather && !reduced) { const u = use(G.weather), n = on.region.weather.set(gl, u, { shown, id: on.id, time }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  // Penanda kecil di atas kepala saat karakter tinggal beberapa huruf.
  const [mu, mv] = toMap(player.x, player.y + 2.9, player.z), k = canvas.clientHeight / shown;
  $('mark').style.opacity = smooth(20, 28, shown); $('mark').style.fontSize = `${mix(16, 26, smooth(50, 18, 1.75 * k))}px`; $('mark').style.transform = `translate(${canvas.clientWidth / 2 + (mu - cam[0]) * k}px,${canvas.clientHeight / 2 - (mv - cam[1]) * k}px) translate(-50%,-100%)`;
}
const frameNo = () => hero.frame(player.yaw, moving, reduced ? 0 : time);

// Ketajaman menyesuaikan perangkat: turun setingkat kalau gambar di bawah ±45 fps, dan kembali kalau itu ternyata tidak menolong
// (misalnya layar yang memang dibatasi 30 fps).
const SHARP = [2, 1.6, 1.3, 1], pace = { level: matchMedia('(pointer: coarse)').matches ? 1 : 0, n: 0, sum: 0, was: 0, done: false };
function tune(ms) {
  if (pace.done || ms > 250 || !AREAS.west.lods && area === AREAS.front) return; // jeda tab dan pemuatan tidak dihitung
  pace.sum += ms; if (++pace.n < 50) return;
  const mean = pace.sum / pace.n; pace.n = pace.sum = 0;
  if (pace.was) { if (mean > pace.was * 0.92) { pace.level--; pace.done = true; return; } pace.was = 0; }
  if (mean > 22 && pace.level < SHARP.length - 1) { pace.was = mean; pace.level++; }
}
let last = 0;
function frame(now) {
  if (halted) return; requestAnimationFrame(frame); tune(now - last);
  const dt = Math.min(0.05, (now - last) / 1000), dpr = Math.min(devicePixelRatio || 1, SHARP[pace.level]), w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr); last = now; time += dt;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  update(dt);
  hero.motes(dt, frameNo(), toMap(player.x, player.y, player.z), -player.y * map.sin - player.z * map.cos, reduced);
  camera(w, h, dt); render();
}

// Pindah peta: di tepi peta kabut menutup layar menurut letak tokoh, peta berganti di baliknya, dan tokoh terus berjalan ke arah yang
// sama. Peta dimuat saat pemain mendekat; kalau belum selesai, tokoh tertahan di dalam kabut sampai siap. Peta yang jauh dilepas dari memori.
let away = false, passing = false, rainhold = null, place = '', gears = new Map();
const mistAt = [0, 0];
const wait = (ms) => new Promise((f) => setTimeout(f, reduced ? 0 : ms)), VEIL = 1100;
const prepare = () => (rainhold ??= mountRainhold($('rainhold'), { figure: hero.source, speed: () => rush, onLeave: () => travel(false) }));
const tone = (a) => a.mist ?? MIST;
/** Program gambar yang memakai cahaya wilayah: satu set per wilayah. */
function gear({ region: R }) {
  if (!R) return progs; if (gears.has(R)) return gears.get(R);
  const lit = (src) => SH.withRegion(src, R.glsl), g = { fig: program(lit(SH.FIG_VERT), lit(SH.FIG_FRAG)), blade: program(lit(SH.BLADE_VERT), SH.BLADE_FRAG) };
  if (R.weather) g.weather = program(lit(R.weather.vert(SH.LIT)), R.weather.frag === 'rain' ? SH.RAIN_FRAG : SH.MOTE_FRAG);
  gears.set(R, g); return g;
}
/** Muat satu peta sekali; aman dipanggil tiap frame. */
function ensure(a) {
  return (a.job ??= (async () => { await loadArea(a); if (a.blades) a.reeds = unpackBlades(gl, await gunzip(a.blades)); gear(a); a.ready = true; })().catch((e) => { console.error(e); setTimeout(() => { a.job = null; }, 4000); }));
}
function release(a) {
  for (const g of a.lods?.flat() ?? []) gl.deleteTexture(g.tex); for (const g of a.reeds ?? []) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.buf); }
  a.lods = a.reeds = a.job = null; a.ready = false;
}
/** Muat tetangga peta ini berurutan, lalu lepas yang sudah jauh. Jalan luar selalu disimpan. */
async function settle() {
  const at = area, keep = new Set([at, AREAS.front, now.area, old.area, ...(NEAR[at.key] ?? []).map((k) => AREAS[k]), ...at.exits.map((e) => AREAS[e.to]).filter(Boolean)]);
  for (const a of Object.values(AREAS)) if (a.ready && !keep.has(a)) release(a);
  for (const k of NEAR[at.key] ?? []) { if (area !== at) return; await ensure(AREAS[k]); }
}
function named(name) { if (name === place) return; place = name; $('place').textContent = document.title = name; }
/** Jarak tokoh ke tepi (positif = masih di dalam), dan apakah ia berada di jalurnya. */
function gap(e, a = area) {
  const [ox, , oz] = a.region ? a.off : [0, 0, 0], x = player.x - ox, z = player.z - oz, side = e.side === 'w' || e.side === 'e' ? z : x;
  return { d: { w: x - e.at, e: e.at - x, n: z - e.at, s: e.at - z }[e.side], ok: e.lo === undefined || (side > e.lo - 3 && side < e.hi + 3) };
}
/** Tebal kabut di tempat tokoh berdiri: 1 = seluruh layar tertutup. */
const thick = () => Math.max(0, ...area.exits.map((e) => { const { d, ok } = gap(e); return ok ? smooth(10, 2.5, d) : 0; }));
/** Petak tirai kabut satu pintu di peta layar. */
function curtain(a, e) {
  const [ox, oy, oz] = a.region ? a.off : [0, a.off[1], 0], v = (z) => (oy + (a.region ? a.ground(e.x0 ?? 0, z, e.y ?? 0) : 0)) * map.cos - (z + oz) * map.sin, B = 1e5;
  if (e.rect) return [e.rect[0] + ox, e.rect[1] + a.dv, e.rect[2] + ox, e.rect[3] + a.dv];
  if (e.side === 'w' || e.side === 'e') { const [v0, v1] = e.high ? [v(e.hi) - 1, v(e.lo) + e.high] : [-B, B]; return e.side === 'e' ? [e.at + 1 + ox, v0, B, v1] : [-B, v0, e.at - 1 + ox, v1]; }
  const [x0, x1] = e.wide ? e.wide.map((x) => x + ox) : e.lo === undefined ? [-B, B] : [e.lo - 2 + ox, e.hi + 2 + ox]; return e.side === 'n' ? [x0, v(e.at) + 1, x1, e.high ? v(e.at) + e.high : B] : [x0, -B, x1, v(e.at) - 1];
}
function cross(next, e) {
  const was = aim(shown), [ox, , oz] = next.region ? next.off : [0, 0, 0], x = e.x === undefined ? player.x : e.x + ox, z = e.z === undefined ? player.z : e.z + oz, dx = x - player.x, dz = z - player.z;
  Object.assign(player, { x, z }); if (e.yaw !== undefined && !moving) player.yaw = e.yaw; follow.x += dx; follow.z += dz; if (destination) { destination.x += dx; destination.z += dz; }
  area = next; useDepth(area); now = old = { area, lod: lodFor(area, 0) }; swap = 1; fading = false; shift = [0, 0]; vista = 0; vistaOff = false; zoom = shown; target = Math.min(target, widest()); player.y = (e.y ?? 0) + area.off[1]; player.y = ground(player.x, player.z);
  aim(shown).forEach((v, i) => { mistAt[i] += was[i] - v; }); settle();
}
function journey() {
  named(area.name ?? PLACE);
  const sign = area.signs?.find(([x, z, r]) => Math.hypot(player.x - x - (area.region ? area.off[0] : 0), player.z - z - (area.region ? area.off[2] : 0)) < r); $('sign').hidden = !sign; if (sign) $('sign').textContent = sign[3];
  if (area === AREAS.marsh && player.x < EDGE.hold + 70) prepare();
  for (const e of area.exits) {
    const { d, ok } = gap(e), to = AREAS[e.to]; if (!ok) continue;
    if (to && d < 80) ensure(to);
    if (d < 0.05) { if (e.to === 'rainhold') { if (!passing) travel(true); } else if (to?.ready) { cross(to, e); return; } }
  }
}
async function travel(west) {
  if (passing) return; passing = true;
  if (west) {
    try { await prepare().ready; } catch { player.x = follow.x = EDGE.hold + 12; destination = null; passing = false; return; }
    if (player.x > EDGE.hold + 3) { passing = false; return; } // sudah berbalik selagi menunggu
    away = true; keys.clear(); dropStick(); destination = null; document.body.classList.add('away'); named('Rainhold'); rainhold.resume({ x: 13.4, z: 3.8, to: { x: 7.6, z: 2.7 } });
    await wait(VEIL); if (away) halted = true;
  } else {
    halted = false; keys.clear(); Object.assign(player, { x: EDGE.hold + 1.2, z: PATH, yaw: 270 }); follow.x = player.x; follow.z = PATH; destination = { x: EDGE.hold + 9, z: PATH };
    requestAnimationFrame((t) => { last = t; frame(t); }); document.body.classList.remove('away'); away = false; await wait(VEIL); rainhold.pause();
  }
  passing = false;
}

const KEYS = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd', w: 'w', a: 'a', s: 's', d: 'd' };
addEventListener('keydown', (e) => { if (away || e.ctrlKey || e.metaKey) return; const k = KEYS[e.key.toLowerCase()]; if (k) { e.preventDefault(); keys.add(k); } if (e.key === '+' || e.key === '=') zoomBy(1 / 1.25); if (e.key === '-') zoomBy(1.25); });
addEventListener('keyup', (e) => keys.delete(KEYS[e.key.toLowerCase()])); addEventListener('blur', () => keys.clear());
stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(1.15 ** clamp(e.deltaY / 100, -2, 2)); }, { passive: false });
$('pace').onclick = () => { rush = rush > 1 ? 1 : 6; $('pace').setAttribute('aria-pressed', rush > 1); };
$('in').onclick = () => zoomBy(1 / 1.5); $('out').onclick = () => zoomBy(1.5);
const walkTo = (e) => { const r = canvas.getBoundingClientRect(), k = shown / r.height, v = cam[1] + (r.height / 2 - (e.clientY - r.top)) * k; destination = { x: cam[0] + (e.clientX - r.left - r.width / 2) * k, z: Math.max(area.region ? -Infinity : -14.7, (player.y * map.cos - v) / map.sin) }; stuck = 0; };
// Layar sentuh: satu jari = analog bebas, dua jari = zoom. Mouse: klik lantai untuk berjalan.
const REACH = 56, touches = new Map(); let pinch = 0;
const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const drawStick = () => { $('stick').hidden = !stick.on; if (!stick.on) return; $('stick').style.transform = `translate(${stick.x0}px,${stick.y0}px)`; $('knob').style.transform = `translate(${stick.x * REACH}px,${stick.y * REACH}px)`; };
const dropStick = () => { Object.assign(stick, { on: false, id: -1, x: 0, y: 0 }); drawStick(); };
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') { if (e.button === 0) walkTo(e); return; }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { stage.setPointerCapture(e.pointerId); } catch { /* pointer sudah lepas */ }
  if (touches.size === 2) { dropStick(); pinch = spread(); $('help').style.opacity = 0; }
  else if (touches.size === 1) { Object.assign(stick, { on: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, at: performance.now() }); drawStick(); }
});
stage.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { const r = canvas.getBoundingClientRect(); look.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); look.ty = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1); return; }
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2 && pinch) { const s = Math.max(20, spread()); zoomBy(clamp(pinch / s, 0.7, 1.4)); pinch = s; return; }
  if (!stick.on || e.pointerId !== stick.id) return;
  const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, k = 1 / Math.max(Math.hypot(dx, dy), REACH); stick.x = dx * k; stick.y = dy * k; drawStick();
});
const letGo = (e) => {
  touches.delete(e.pointerId); if (touches.size < 2) pinch = 0;
  if (!stick.on || e.pointerId !== stick.id) return;
  const tap = e.type === 'pointerup' && Math.hypot(stick.x, stick.y) < 0.18 && performance.now() - stick.at < 300; dropStick(); if (tap) walkTo(e);
};
stage.addEventListener('pointerup', letGo); stage.addEventListener('pointercancel', letGo); stage.addEventListener('pointerleave', () => { look.tx = look.ty = 0; });

async function start() {
  if (!gl) throw new Error('WebGL 2 is not available.');
  [hero] = await Promise.all([loadHero(gl, gunzip), loadArea(AREAS.front, false), document.fonts.load('700 40px "JetBrains Mono"')]);
  buildAtlas(); progs = { hall: program(SH.FULL_VERT, SH.HALL_FRAG), fig: program(SH.FIG_VERT, SH.FIG_FRAG), fire: program(SH.FIRE_VERT, SH.FIRE_FRAG), mote: program(SH.MOTE_VERT, SH.MOTE_FRAG), dust: program(SH.DUST_VERT, SH.MOTE_FRAG), rain: program(SH.RAIN_VERT, SH.RAIN_FRAG), blade: program(SH.BLADE_VERT, SH.BLADE_FRAG), camp: program(SH.CAMP_VERT, SH.FIRE_FRAG), mist: program(SH.FULL_VERT, SH.MIST_FRAG) };
  empty = gl.createVertexArray(); drawGlass(); moteVao = gl.createVertexArray(); moteBuf = gl.createBuffer(); gl.bindVertexArray(moteVao); gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf); gl.bufferData(gl.ARRAY_BUFFER, hero.floats.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
  requestAnimationFrame((t) => { last = t; frame(t); $('loading').classList.add('done'); });
  // Peta di sekitar jalan luar dimuat diam-diam. Sampai selesai, karakter tertahan di pintu.
  AREAS.front.ready = true; AREAS.front.job = Promise.resolve(); settle();
}
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('context lost'); });
// Untuk pemeriksaan otomatis (check.mjs).
const place_ = (o) => { // letak langsung: { map, x, z } (koordinat peta itu untuk wilayah di regions/)
  const a = o.map ? AREAS[o.map] : player.x < -200 ? AREAS.marsh : player.x > 23.2 && player.z < 120 ? AREAS.side : player.x < -23.2 && player.z > 58.4 ? AREAS.west : AREAS.front;
  if (a.region) { player.x += a.off[0]; player.z += a.off[2]; player.y = (o.y ?? 0) + a.off[1]; } area = a; if (!o.map) { area = areaAt(player.z, player.x); area = areaAt(player.z, player.x); }
  follow.x = player.x; follow.z = player.z; destination = null; useDepth(area); now = old = { area, lod: 0 }; swap = 1; fading = false; shift = [0, 0]; vista = 0; player.y = ground(player.x, player.z);
};
window.__nave = {
  EDGE, AREAS, keys, player, pace, draw: render, thick, get reeds() { return (AREAS.marsh.reeds ?? []).reduce((n, g) => n + g.n, 0); }, load: (k) => ensure(AREAS[k]), loaded: (k) => !!AREAS[k].ready, get rush() { return rush; }, set rush(v) { rush = v; },
  get away() { return away; }, get passing() { return passing; }, get ready() { return !!(AREAS.west.lods && AREAS.side.lods); },
  get state() { return { cam: [...cam], area: area.id, map: area.key, fading, shown, target, lod: now.lod, swap, vista, moving, y: player.y, x: player.x, z: player.z, error: gl.getError() }; },
  set(o) { const { map: _, ...p } = o; Object.assign(player, p); place_(o); }, zoom(h) { vistaOff = true; vista = 0; zoom = target = h; },
  step(n, dt = 0.05) { for (let i = 0; i < n; i++) { time += dt; update(dt); camera(canvas.width, canvas.height, dt); } return this.state; },
};
start().catch(fail);
