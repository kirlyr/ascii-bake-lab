// Runtime area gerbang: WebGL2 polos, tanpa Three.js. Environment dari gate.world, karakter dari .bake.
import { unpackFrames, unpackWorld } from './format.mjs';
import * as SH from './shaders.mjs';
import { SIZES, buildCells } from './cells.mjs';
import { EMPTY_DEPTH, loadBake } from '/src/shared/format.ts';
import { activeLayers, composeFrame, createGrid } from '/src/shared/compose.ts';
import { AsciiCanvas } from '/src/shared/ascii-canvas.ts';
import { normYaw, turnCols, turnSprites } from '/src/shared/turn.ts';
import { loadLoadout, materialsFor } from '/src/shared/loadout.ts';
import { DYEABLE, lookFor } from '/src/shared/materials.ts';
import { AURAS, RUNES } from '/src/shared/runes.ts';
import { SETS } from './sets.mjs';
import { composeLayers, unpackLayer } from './layers.mjs';

/**
 * Pasang gerbang + desa ke `root` (document atau shadow root dengan markup index.html). Dipakai demo ini dan The Glass Nave.
 * opts: set = tokoh awal; figure = tokoh yang sudah ditumpuk ({ header, data, spots, tint }); onLeave = pemain pergi lewat jalan timur;
 * speed = pengali laju jalan (uji); paused = siapkan semuanya tanpa menggambar sampai resume().
 */
export function createGate(root, opts = {}) {
const $ = (id) => root.getElementById(id);
const stage = $('stage'), canvas = $('view');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ZOOM = { min: 0.8, max: 17, start: 13, vista: 19.5 }; // tinggi layar dalam unit dunia
const SPEED = 3.4, HERO_HEIGHT = 2.75;
// Gerbang dan desa berbagi satu koordinat pemain (milik gerbang). Peta desa punya koordinat sendiri: z desa = z + VILLAGE_Z.
const VILLAGE_Z = 16, WALL = -6.6, DOOR = 1.2; // batas depan tembok dan setengah lebar bukaan
const SITE = 'https://atsal.web.id';
const PLACES = [
  { name: 'Campfire', text: 'Still warm', act: 'Look', x: -5.2, z: 0.6, r: 2.3, lines: ['The fire is fresh, but there are no footprints around it.'] },
  { name: 'Sword in the Stone', text: 'Something is carved here', act: 'Read', x: 5.3, z: 0.6, r: 2.3, lines: ['The carving is almost gone. Only one line is left.', '"Leave it where the light can find it."'] },
];
// tag = posisi papan nama (x, tinggi, z) di peta desa.
const VILLAGE_PLACES = [
  { name: 'Quest Board', page: 'Work', text: 'See the projects', href: '/quests', x: 5.2, z: 3.5, r: 1.9, tag: [5.2, 3.35, 2.4] },
  { name: 'Tavern', page: 'Customize', text: 'Customize the hero', href: '/tavern', x: -8.7, z: -0.9, r: 2, tag: [-9.4, 5.2, -2] },
  { name: 'The Library', page: 'About', text: 'Read the lore', href: '/lore', x: 0, z: -4.3, r: 2, tag: [0, 7.3, -5.6] },
  { name: 'Raven Tower', page: 'Contact', text: 'Send a raven', href: '/raven', x: 9.6, z: -1.6, r: 2, tag: [9.6, 6.6, -2.6] },
  { name: 'Maren', text: 'Gatekeeper', act: 'Talk', x: -2.7, z: 2.2, r: 1.8, npc: 'keeper', lines: [
    'You came through the gate. Nobody has done that in a long time.',
    'I open it at dawn and close it at dusk. My mother did the same. No one remembers why.',
    'The rain never stops here. If you want dry ground, follow the light east, to the Glass Nave.',
  ] },
].map((p) => ({ ...p, z: p.z - VILLAGE_Z }));
const NPC = VILLAGE_PLACES.find((p) => p.npc), LINKS = VILLAGE_PLACES.filter((p) => p.href);
// Titik pandang: kamera mundur pelan selama pemain berdiri di sini, lalu kembali ke jarak semula.
const VISTAS = [{ x: 0, z: 8, r: 2.6 }, { x: 9.2, z: -0.4 - VILLAGE_Z, r: 2.8 }, { x: 0, z: -3.6 - VILLAGE_Z, r: 2 }];

const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
const player = { x: 0.2, z: 1.9, yaw: 180 }, follow = { x: 0.2, z: 1.9 }, keys = new Set();
let zoom = ZOOM.start, targetZoom = ZOOM.start, destination = null, vista = 0, vistaOff = false, moving = false, raining = true, wet = 1, time = 3, stuck = 0;
let shown = ZOOM.start;
const stick = { on: false, id: -1, x0: 0, y0: 0, x: 0, y: 0, at: 0 };
let world, ppu = 60, cam = [0, 0];
// Area = peta + tekstur + rumputnya. `inside` 0..1 = posisi kamera; `crossing` = detik berjalan dalam transisi pintu.
let gate, village = null, crossing = 0, inside = 0, entered = false;
// Gerbang: tertutup di awal, tetap terbuka sampai ditutup lagi. lift 0 = tertutup, 1 = terbuka penuh.
let open = false, lift = 0;
const passable = () => village && lift > 0.8;
const CROSS = 1.25, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Zoom dekat: kamera bergeser ke arah kursor supaya wajah, pedang, dan sayap bisa diperiksa.
const look = { x: 0, y: 0, tx: 0, ty: 0 };

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
  return { p, u };
}
function texture(unit, w, h, data, filter = gl.NEAREST) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
  return t;
}

// Atlas 32×8: per baris satu material, 8 tingkat terang × 4 variasi glyph.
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
function buildAtlas() {
  const tw = 32, th = 52, c = document.createElement('canvas'); c.width = tw * 32; c.height = th * 16;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff'; x.font = '700 47px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const put = (g, i, row) => { x.save(); x.beginPath(); x.rect(i * tw, row * th, tw, th); x.clip(); x.fillText(g, i * tw + tw / 2, row * th + th / 2 + 2); x.restore(); };
  RAMPS.forEach((ramp, row) => ramp.forEach((set, level) => [...set].forEach((g, v) => put(g, level * 4 + v, row))));
  [...'||‾‾'].forEach((g, i) => put(g, i, 7));
  [...'^*"\'A^&*'].forEach((g, i) => put(g, 16 + i, 7));
  [...'*o°.'].forEach((g, i) => put(g, 28 + i, 7));
  [...SH.RAIN_GLYPHS].forEach((g, i) => put(g, 4 + i, 7));
  [...'/\\'].forEach((g, i) => put(g, i, 11));
  SH.SHAPE_ROW.forEach((g, i) => put(g, i, 15));
  for (const def of [...Object.values(RUNES), ...Object.values(AURAS)]) for (const g of def.glyphs) if (!motes.glyphs.includes(g)) motes.glyphs.push(g);
  motes.glyphs.forEach((g, i) => put(g, i % 32, 12 + (i >> 5)));
  const t = texture(2, 0, 0, null, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
  return t;
}

const toMap = (x, y, z) => [x, y * world.header.cos - z * world.header.sin];

// Titik tumbuh: titik acak pada peta yang materialnya rumput/daun. Posisi dunia dari depth.
function growBlades(count, area) {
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
    if (z < -13) continue;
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

// Karakter versi world: tumpukan frame data (part, normal, AO, depth) + tabel warna dan baris huruf per part.
const ROW = { skin: 9, hair: 10, leather: 9, hilt: 9, wood: 2, cloth: 3, cloak: 3, wool: 3, linen: 3, feather: 8, plume: 8, gem: 5, armor: 5, helmet: 5, trim: 5, blade: 5, shield: 2 };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const LAYERED = new URLSearchParams(location.search).has('layers'), figures = new Map();
let current = opts.set ?? 'angel', figure = null, keeper = null;
async function loadFigure(key) {
  if (!figures.has(key)) figures.set(key, (async () => {
    const read = async (url) => { const res = await fetch(url); if (!res.ok) throw new Error(`${url} is missing.`); return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };
    // ?layers = tokoh ditumpuk dari item Tavern (layers/*.layer), selain itu bake satu paket (*.hero).
    const given = key === opts.set && opts.figure, { header, data } = given ? given : LAYERED && !SETS[key].npc ? composeLayers(await Promise.all(['body', ...Object.values(SETS[key].equip)].map(async (k) => unpackLayer(await read(new URL(`./layers/${k}.layer`, import.meta.url)))))) : unpackFrames(await read(new URL(`./${key}.hero`, import.meta.url)));
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, header.width, header.height, header.frames, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST);
    const set = SETS[key], dyes = Object.fromEntries(Object.entries(set.dye).map(([p, k]) => [p, DYEABLE[p].palette[k]])), look = lookFor(header.parts, { ...dyes, blade: set.blade });
    const tint = new Float32Array(48), row = new Float32Array(16);
    header.parts.forEach((p, i) => { const c = look[p].colors, a = hex(c[Math.floor((c.length - 1) / 2)]), b = hex(c.at(-1)); tint.set(a.map((v, k) => (v * 0.72 + b[k] * 0.28) ** 1.35 * 1.9), i * 3); row[i] = ROW[p] ?? 5; });
    // Titik pancar: piksel blade untuk rune, piksel tepi sayap untuk aura.
    const spots = (part, edge) => {
      const id = header.parts.map((p, i) => (part.includes(p) ? i : -1)).filter((i) => i >= 0), cache = new Map(), { width: w, height: h } = header;
      return (f) => {
        if (!cache.has(f)) { const list = []; for (let i = 0; i < w * h; i++) { const o = (f * w * h + i) * 4; if (data[o + 3] && id.includes(data[o] >> 4) && (!edge || i < w || i >= w * (h - 1) || !data[o - 4 + 3] || !data[o + 7] || !data[o - w * 4 + 3] || !data[o + w * 4 + 3])) list.push(i); } cache.set(f, list); }
        return cache.get(f);
      };
    };
    const wing = ['plume', 'feather'];
    return { key, header, data, tex, tint: given ? given.tint : tint, row, axis: given || set.equip.weapon === 'scythe' ? () => null : bladeAxis(header, spots(['blade'], false), spots(['hilt'], false)), blade: header.parts.indexOf('blade'), rune: set.rune && { def: RUNES[set.rune], spots: given ? given.spots : spots(['blade'], false), rate: 1.5 }, aura: set.auras.back && { def: AURAS[set.auras.back], spots: spots(wing, true), rate: 1.1 } };
  })());
  return figures.get(key);
}
/** Sumbu bilah lurus per frame [pusat, arah], [panjang/2, lebar/2, sel]. Terlalu pendek (menghadap kamera) = null. */
function bladeAxis({ width: w, height: h, box, parts }, spots, hilts) {
  const cache = new Map(); if (!parts.includes('blade')) return () => null;
  return (f) => {
    if (cache.has(f)) return cache.get(f);
    const pts = spots(f).map((i) => [box[0] + ((i % w + 0.5) / w) * box[2], box[1] + ((Math.floor(i / w) + 0.5) / h) * box[3]]), n = pts.length; let out = null;
    if (n > 20) {
      const cx = pts.reduce((a, p) => a + p[0], 0) / n, cy = pts.reduce((a, p) => a + p[1], 0) / n; let xx = 0, yy = 0, xy = 0;
      for (const [x, y] of pts) { xx += (x - cx) ** 2; yy += (y - cy) ** 2; xy += (x - cx) * (y - cy); }
      const t = Math.atan2(2 * xy, xx - yy) / 2; let ax = Math.cos(t), ay = Math.sin(t);
      // Ujung bilah = sisi yang jauh dari tengah badan.
      if (ax * cx + ay * (cy - 0.8) < 0) { ax = -ax; ay = -ay; }
      const a = pts.map(([x, y]) => (x - cx) * ax + (y - cy) * ay), b = pts.map(([x, y]) => (y - cy) * ax - (x - cx) * ay), lo = Math.min(...a), hi = Math.max(...a), px = box[2] / w;
      const wide = Math.sqrt(b.reduce((s, v) => s + v * v, 0) / n) * 3.46 + px * 0.5, bent = Math.max(...b) - Math.min(...b), len = hi - lo + px;
      if (len > wide * 3 && bent < wide * 1.9) {
        // Tiga baris (mata, alur, mata) kalau bilah cukup lebar di layar, selain itu satu baris.
        const three = wide > 0.06, ch = three ? Math.max(wide / 3, 0.03) : Math.max(wide, 0.04), cw = len / Math.max(4, Math.round(len / (ch / 1.62)));
        // Gagang pedang ikut sumbu bilah; kalau tertutup tangan, hanya bilahnya.
        const grip = hilts(f).map((i) => [box[0] + ((i % w + 0.5) / w) * box[2] - cx, box[1] + ((Math.floor(i / w) + 0.5) / h) * box[3] - cy]).map(([x, y]) => [x * ax + y * ay, y * ax - x * ay]);
        const far = Math.min(lo, ...grip.map((p) => p[0])), side = Math.max(0, ...grip.map((p) => Math.abs(p[1]))), sword = grip.length > 4 && lo - far < 0.75 && side < 0.45 && Math.max(...grip.map((p) => p[0])) < lo + len * 0.3;
        const back = sword ? Math.ceil((lo - far) / cw) : 0, half = Math.max(three ? 1 : 0, sword ? Math.round(side / ch) : 0), mid = (lo + hi - back * cw) / 2;
        out = [[cx + ax * mid, cy + ay * mid, ax, ay], [(len + back * cw) / 2, ((half * 2 + 1) * ch) / 2, cw, ch], [sword ? parts.indexOf('hilt') : -1, back, three ? 1 : 0]];
      }
    }
    cache.set(f, out); return out;
  };
}
function figureFrame(fig = figure, who = player, walking = moving) {
  const { clips, views } = fig.header, c = clips[walking ? 'walk' : 'idle'], v = views.indexOf(((Math.round(who.yaw / 45) * 45) % 360 + 360) % 360);
  return c.start + v * c.count + (reduced ? 0 : Math.floor(time * c.fps * (walking ? 1.05 : 1)) % c.count);
}

// Partikel rune/aura dalam satuan peta. Lahir di piksel item pada frame yang sedang tampil, jadi ikut ayunan senjata.
const motes = { glyphs: [], list: [], carry: { rune: 0, aura: 0 }, center: { rune: null, aura: null }, MAX: 700 };
const CELL = 0.045;
function updateMotes(dt) {
  for (const p of motes.list) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  motes.list = motes.list.filter((p) => p.age < p.life);
  motes.center.rune = motes.center.aura = null;
  if (!figure) return;
  const { header, data } = figure, { width: w, height: h, box, range } = header, f = figureFrame(), [fu, fv] = toMap(player.x, 0, player.z), foot = -player.z * world.header.cos;
  const locate = (i, rnd = Math.random) => { const x = box[0] + (((i % w) + rnd()) / w) * box[2], y = box[1] + ((Math.floor(i / w) + rnd()) / h) * box[3], z = (((data[(f * w * h + i) * 4 + 3] - 1) / 253) * 2 - 1) * range; return [x, y, z]; };
  for (const kind of ['rune', 'aura']) {
    const e = figure[kind]; if (!e) continue;
    const list = e.spots(f); if (!list.length) continue;
    const mid = [0, 0, 0]; for (let k = 0; k < 12; k++) locate(list[Math.floor(((k + 0.5) / 12) * list.length)], () => 0.5).forEach((v, a) => (mid[a] += v / 12));
    motes.center[kind] = mid;
    if (reduced) continue;
    motes.carry[kind] = Math.min(motes.carry[kind] + e.def.rate * e.rate * dt, 20);
    while (motes.carry[kind] >= 1 && motes.list.length < motes.MAX) {
      motes.carry[kind]--;
      const [x, y, z] = locate(list[Math.floor(Math.random() * list.length)]), j = e.def.jitter * CELL, big = Math.random() < 0.1;
      motes.list.push({ x: fu + x, y: fv + y, d: foot + z - (kind === 'rune' ? 0.06 : 0.03), vx: (Math.random() * 2 - 1) * j, vy: -e.def.vel[1] * CELL + (Math.random() * 2 - 1) * j, age: 0, life: e.def.life[0] + Math.random() * (e.def.life[1] - e.def.life[0]), size: CELL * (big ? 2 : 1), def: e.def });
    }
  }
}
let moteBuf, moteVao, moteData;
function initMotes() {
  moteData = new Float32Array(motes.MAX * 8); moteVao = gl.createVertexArray(); moteBuf = gl.createBuffer();
  gl.bindVertexArray(moteVao); gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf); gl.bufferData(gl.ARRAY_BUFFER, moteData.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
}
function fillMotes(dz) {
  const { near, far, sin, cos } = world.header;
  motes.list.forEach((p, i) => {
    const k = p.age / p.life, g = p.def.glyphs, t = k * (p.def.colors.length - 1), a = hex(p.def.colors[Math.floor(t)]), b = hex(p.def.colors[Math.min(p.def.colors.length - 1, Math.floor(t) + 1)]), m = t % 1;
    moteData.set([p.x, p.y - dz * sin, (p.d - dz * cos - near) / (far - near), p.size, ...a.map((v, c) => (v + (b[c] - v) * m) * 1.15), motes.glyphs.indexOf(g[Math.min(g.length - 1, Math.floor(k * g.length))])], i * 8);
  });
  gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, moteData, 0, motes.list.length * 8);
}
/** Lampu rune/aura: titik tengah item di dunia. */
function glowLight(kind, dz) {
  const c = motes.center[kind]; if (!figure?.[kind] || !c) return { at: [0, -50, 0], power: 0, color: [0, 0, 0] };
  const { sin, cos } = world.header, [x, y, z] = c;
  return { at: [player.x + x, y * cos - z * sin, player.z + dz - y * sin - z * cos], power: (kind === 'rune' ? 1 : 0.5) * (reduced ? 1 : 0.88 + Math.sin(time * 13) * 0.07 + Math.sin(time * 31) * 0.05), color: hex(figure[kind].def.glow).map((v) => v ** 1.4 * 1.5) };
}

let hero;
async function loadHero() {
  const bake = await loadBake(new URL('../courtyard/courtyard-hero.bake', import.meta.url).href);
  if (!bake) throw new Error('Hero bake unavailable.');
  const file = bake.data.views[0], off = document.createElement('canvas');
  const lo = loadLoadout(file, {
    equip: { hair: 'hair_long', helmet: 'helmet2', torso: 'ranger_torso', shoulder: 'ranger_pauldron', legs: 'ranger_legs', feet: 'ranger_feet', back: 'cloak', weapon: 'sword', offhand: null },
    dye: { cloak: 'crimson', cloth: 'charcoal', armor: 'steel', hair: 'grey' }, blade: 'steel',
  });
  const grid = createGrid(turnCols(file, bake.data) * 2, file.rows), view = new AsciiCanvas(off, file.cellAspect, 9, 'rgba(0,0,0,0)');
  view.resize(grid.cols, grid.rows);
  view.setLook({ parts: file.parts, ramp: file.ramp, materials: materialsFor(file, lo) });
  hero = { file, views: turnSprites(bake.data, bake.planes), off, grid, view, lo, key: '', tex: texture(3, 0, 0, null, gl.LINEAR) };
}
function drawHeroCanvas() {
  const { file, grid, view, lo } = hero, clip = moving ? 'walk' : 'idle';
  const frame = reduced ? 0 : Math.floor(time * (moving ? 8.5 : file.fps)), yaw = normYaw(Math.round(player.yaw / 45) * 45), key = clip + frame + '/' + yaw;
  if (key === hero.key) return;
  hero.key = key;
  const sprite = hero.views.get(yaw), [ox, oy] = sprite.file.origin ?? [sprite.file.cols / 2, sprite.file.rows];
  composeFrame(sprite, grid, clip, frame, activeLayers(sprite.file, lo.equip), false, Math.round(grid.cols / 2 - ox), Math.round((file.origin?.[1] ?? grid.rows) - oy));
  const { ctx, cellW, cellH } = view;
  ctx.clearRect(0, 0, grid.cols * cellW, grid.rows * cellH);
  ctx.fillStyle = '#0a0809';
  for (let y = 0; y < grid.rows; y++) for (let x = 0; x < grid.cols; x++) {
    if (grid.depth[y * grid.cols + x] === EMPTY_DEPTH) continue;
    const s = x; while (x < grid.cols && grid.depth[y * grid.cols + x] !== EMPTY_DEPTH) x++;
    ctx.fillRect(s * cellW, y * cellH, (x - s) * cellW, cellH + 0.5);
  }
  view.draw(grid, 'material');
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, hero.tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hero.off); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}
/** Langit, bulan, dan visibilitas lampu di kaki karakter, dihaluskan supaya tidak melompat antar piksel. */
function heroEnv(area, who = player, keep = area) {
  const { u0, v0, ppu: k, width: w, height: h } = world.header, [u, v] = toMap(who.x, 0.05, who.z + area.dz);
  const o = (clamp(Math.floor((v - v0) * k), 0, h - 1) * w + clamp(Math.floor((u - u0) * k), 0, w - 1)) * 4, { a, b } = world;
  const now = [b[o + 2] >> 4, a[o] & 15, b[o + 2] & 15, b[o + 3] >> 4, b[o + 3] & 15].map((x) => x / 15);
  return (keep.env = keep.env && !reduced ? keep.env.map((p, i) => p + (now[i] - p) * 0.15) : now);
}
/** Cahaya di posisi karakter gaya lama: satu warna untuk seluruh badan. */
function heroGlow(power, area) {
  const { u0, v0, ppu: k, width: w, height: h, lights } = world.header, [u, v] = toMap(player.x, 0.05, player.z + area.dz);
  const o = (clamp(Math.floor((v - v0) * k), 0, h - 1) * w + clamp(Math.floor((u - u0) * k), 0, w - 1)) * 4;
  const vis = [world.b[o + 2] & 15, world.b[o + 3] >> 4, world.b[o + 3] & 15], sky = (world.b[o + 2] >> 4) / 15, moon = (world.a[o] & 15) / 15;
  const c = [0.66, 0.62, 0.68].map((b) => b * (0.45 + 0.55 * sky) + moon * 0.5);
  lights.forEach(([x, y, z], i) => { const r2 = (x - player.x) ** 2 + (y - 1) ** 2 + (z - player.z - area.dz) ** 2, f = (power[i] * vis[i]) / 15 / (1 + r2 * (i ? 0.3 : 0.2)); c[0] += f * 1.25; c[1] += f * 0.72; c[2] += f * 0.34; });
  return (area.glow = area.glow ? area.glow.map((p, i) => p + (c[i] - p) * 0.12) : c);
}

/** Geser titik keluar dari benda di satu area. dz = selisih z area itu terhadap koordinat pemain. */
function pushOut(p, { header: H }, dz) {
  for (const [x, z, r] of H.colliders) {
    const dx = p.x - x, dy = p.z + dz - z, d = Math.hypot(dx, dy), R = r + 0.28;
    if (d < R) { const k = d > 0.001 ? R / d : 1; p.x = x + dx * k; p.z = z + dy * k - dz; }
  }
  for (const [x0, z0, x1, z1] of H.boxes ?? []) {
    const z = p.z + dz, out = [p.x - x0 + 0.28, x1 + 0.28 - p.x, z - z0 + 0.28, z1 + 0.28 - z], m = Math.min(...out);
    if (m > 0) { const i = out.indexOf(m); if (i === 0) p.x -= m; else if (i === 1) p.x += m; else if (i === 2) p.z -= m; else p.z += m; }
  }
}
function collide(p) {
  // Lorong gerbang: satu-satunya jalan tembus. Selama peta desa belum siap, pemain tertahan di ambang.
  const back = WALL - 1.2, was = player.z;
  if (was >= WALL) {
    p.x = clamp(p.x, -13, opts.onLeave ? 14 : 13); p.z = Math.min(p.z, 9.6); pushOut(p, gate.world, 0);
    if (p.z < WALL && (Math.abs(p.x) > DOOR || !passable())) p.z = WALL;
  } else if (was <= back) {
    p.x = clamp(p.x, -15, 15); p.z = Math.max(p.z, -9 - VILLAGE_Z); pushOut(p, village.world, VILLAGE_Z);
    if (p.z > back && (Math.abs(p.x) > DOOR || !passable())) p.z = back;
  }
  if (p.z < WALL && p.z > back) p.x = clamp(p.x, -DOOR, DOOR);
  return p;
}
function update(dt) {
  let dx = +keys.has('d') - +keys.has('a'), dz = +keys.has('s') - +keys.has('w');
  if (dx || dz) destination = null;
  let pace = 1;
  if (stick.on && Math.hypot(stick.x, stick.y) > 0.18) { destination = null; dx = stick.x; dz = stick.y; pace = clamp(Math.hypot(dx, dz), 0.45, 1); }
  if (destination) { dx = destination.x - player.x; dz = destination.z - player.z; if (Math.hypot(dx, dz) < 0.12) { destination = null; dx = dz = 0; } }
  moving = false;
  const d = Math.hypot(dx, dz);
  if (d) {
    const want = Math.min(SPEED * pace * (opts.speed?.() ?? 1) * dt, destination ? d : Infinity), n = Math.max(1, Math.ceil(want / 0.3)), step = want / n; let went = 0; // langkah kecil, supaya laju uji tidak melompati dinding
    for (let i = 0; i < n; i++) { const next = collide({ x: player.x + (dx / d) * step, z: player.z + (dz / d) * step }); went += Math.hypot(next.x - player.x, next.z - player.z); player.x = next.x; player.z = next.z; }
    moving = went > want * 0.15;
    stuck = went < want * 0.3 ? stuck + dt : 0;
    if (stuck > 0.4) { destination = null; stuck = 0; }
    player.yaw = normYaw(Math.round((Math.atan2(-dx, dz) * 180) / Math.PI / 45) * 45);
  }
  if (opts.onLeave && player.x > 13.4 && dx > 0) opts.onLeave();
  const ease = reduced ? 1 : 1 - Math.exp(-dt * 5);
  follow.x += (player.x - follow.x) * ease; follow.z += (player.z - follow.z) * ease;
  zoom += (targetZoom - zoom) * (reduced ? 1 : 1 - Math.exp(-dt * 5)); look.x += (look.tx - look.x) * ease; look.y += (look.ty - look.y) * ease; wet += ((raining ? 1 : 0.35) - wet) * dt * 0.4;
  // Lewat pintu: histeresis kecil supaya berdiri di ambang tidak bolak-balik.
  const now = village && (!passable() ? player.z < WALL - 0.6 : entered ? player.z < -5.5 : player.z < -5.9 && (Math.abs(player.x) < 1.6 || player.z < WALL - 0.2));
  entered = !!now;
  if (village) lift = reduced ? +open : clamp(lift + (open ? dt / 1.6 : -dt / 0.8), 0, 1);
  crossing = reduced ? (entered ? CROSS : 0) : clamp(crossing + (entered ? dt : -dt), 0, CROSS);
  inside += ((entered ? 1 : 0) - inside) * (reduced ? 1 : 1 - Math.exp(-dt * 1.8));
  const far = (p) => Math.hypot(p.x - player.x, p.z - player.z);
  const near = (entered ? VILLAGE_PLACES : PLACES).filter((p) => far(p) < p.r).sort((a, b) => far(a) - far(b))[0];
  // Titik pandang. Zoom manual di dalamnya menang sampai pemain pergi.
  const seen = VISTAS.some((p) => far(p) < p.r); if (!seen) vistaOff = false;
  vista += ((seen && !vistaOff ? 1 : 0) - vista) * (reduced ? 1 : 1 - Math.exp(-dt * 1.3)); if (vista < 0.001) vista = 0;
  NPC.yaw = far(NPC) < 3.2 ? normYaw(Math.round((Math.atan2(NPC.x - player.x, player.z - NPC.z) * 180) / Math.PI / 45) * 45) : 0;
  // Kartu gerbang muncul di kedua sisi pintu. Saat terbuka, tunggu pemain berhenti supaya tidak mengganggu yang lewat.
  const atDoor = Math.abs(player.x) < 2 && player.z < -4.2 && player.z > -10.4 && (!open || !moving);
  if (talk && near !== talk.place) endTalk();
  showCard(talk ? null : near ?? (atDoor ? DOOR_CARD : null));
}
/** Satu tombol interaksi (E, Enter, atau ketuk): tautan ke halaman situs, buka/tutup gerbang, bicara, atau baca. */
const DOOR_CARD = { name: 'Castle Gate' };
let card = null, cardKey = '';
function showCard(place) {
  const door = place === DOOR_CARD, key = place ? place.name + (door ? `${open}${!!village}` : '') : '';
  if (key === cardKey) return;
  card = place; cardKey = key; $('card').hidden = !place; if (!place) return;
  $('enter').hidden = !place.href; $('door').hidden = !!place.href; $('card-name').textContent = place.name;
  if (door) { $('card-text').textContent = !open ? 'The gate is closed' : village ? 'The gate is open' : 'The gate is opening…'; $('door').textContent = open ? 'Close' : 'Open'; return; }
  $('card-text').textContent = place.text; if (!place.href) { $('door').textContent = place.act; return; }
  $('enter').href = SITE + place.href; $('enter').setAttribute('aria-label', `Enter ${place.name}: ${place.text} (opens in a new tab)`);
}
/** Tidak menutup selama pemain berada tepat di bawah jeruji: ia digeser dulu ke sisi terdekat. */
function toggleDoor() {
  open = !open;
  if (!open && player.z < WALL && player.z > WALL - 1.2) player.z = player.z > WALL - 0.7 ? WALL : WALL - 1.2;
}
/** Percakapan: satu kalimat per ketukan. Berjalan menjauh menutupnya. */
let talk = null;
function sayLine() { $('talk-name').textContent = talk.place.name; $('talk-text').textContent = talk.place.lines[talk.i]; $('next').textContent = talk.i < talk.place.lines.length - 1 ? 'Next' : 'Close'; }
function endTalk() { talk = null; $('talk').hidden = true; }
function nextLine() { if (++talk.i < talk.place.lines.length) sayLine(); else endTalk(); }
$('next').addEventListener('click', nextLine);
$('door').addEventListener('click', () => {
  if (card === DOOR_CARD) return toggleDoor();
  if (!card?.lines) return;
  destination = null; talk = { place: card, i: 0 }; sayLine(); $('talk').hidden = false; showCard(null);
});
const interact = () => { if (talk) nextLine(); else if (card) $(card.href ? 'enter' : 'door').click(); };
/** Papan nama di atas bangunan. Tautan biasa, jadi halaman bisa dibuka tanpa berjalan. */
const tags = LINKS.map((p) => {
  const a = document.createElement('a'); a.href = SITE + p.href; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = '<b></b><span></span>';
  a.firstChild.textContent = p.name; a.lastChild.textContent = p.page; $('tags').append(a); return a;
});
function placeTags() {
  const k = ppu / (canvas.width / stage.clientWidth), show = entered && inside > 0.8;
  $('tags').hidden = !show; if (!show) return;
  LINKS.forEach((p, i) => {
    const [u, v] = toMap(p.tag[0], p.tag[1], p.tag[2] - VILLAGE_Z), x = stage.clientWidth / 2 + (u - cam[0]) * k, y = stage.clientHeight / 2 - (v - cam[1]) * k;
    tags[i].style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(y, 118))}px) translate(-50%,-100%)`;
    tags[i].classList.toggle('off', p === card || x < 60 || x > stage.clientWidth - 60 || y < 40 || y > stage.clientHeight);
  });
}

let progs, empty;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
const zoomBy = (k) => { if (vista > 0.3 && !vistaOff) { vistaOff = true; zoom = targetZoom = shown; vista = 0; } targetZoom = clamp(targetZoom * k, ZOOM.min, ZOOM.max); };
function render() {
  const w = canvas.width, h = canvas.height, map = (a) => { const { u0, v0, width, height, ppu: k } = a.world.header; return { u0, v0: v0 + a.dz * a.world.header.sin, w: width / k, h: height / k }; };
  // Zoom dibatasi agar tepi peta tidak terlihat, termasuk di layar lebar.
  const G = map(gate), limit = Math.min(ZOOM.max, (G.w - 6) * (h / w), G.h - 5);
  targetZoom = clamp(targetZoom, Math.min(ZOOM.min, limit), limit); zoom = Math.min(zoom, limit);
  const wide = Math.min(ZOOM.vista, (G.w - 6) * (h / w), G.h - 5); shown = zoom + Math.max(0, wide - zoom) * vista;
  ppu = h / shown;
  const hw = w / ppu / 2, hh = shown / 2, close = clamp((4.5 - shown) / 2.5, 0, 1), [fu, fv] = toMap(follow.x + look.x * 1.5 * close, 1.1 + (0.45 + look.y * 1.2) * close, follow.z);
  const aim = (M, up) => [clamp(fu, M.u0 + 3 + hw, M.u0 + M.w - 3 - hw), clamp(fv + Math.max(0, shown - 5) * up, M.v0 + 1 + hh, M.v0 + M.h - hh)];
  cam = aim(G, 0.3);
  if (village && inside > 0.001) { const b = aim(map(village), 0.3), k = inside * inside * (3 - 2 * inside); cam = cam.map((v, i) => v + (b[i] - v) * k); }
  // Di dekat pintu kedua area digambar lalu digabung; selain itu cukup satu.
  const frameKeep = smooth(5.6, 7.8, player.z + VILLAGE_Z), both = village && crossing > 0 && (crossing < CROSS || frameKeep > 0);
  if (both) {
    const t = targets(w, h);
    for (const [i, a] of [gate, village].entries()) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); renderArea(a);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.out[i].fb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    t.out.forEach((o, i) => { gl.activeTexture(gl.TEXTURE9 + i); gl.bindTexture(gl.TEXTURE_2D, o.tex); });
    const { p, u } = progs.door, H = gate.world.header; gl.useProgram(p); gl.bindVertexArray(empty);
    gl.uniform1i(u.uOut, 9); gl.uniform1i(u.uIn, 10); gl.uniform4f(u.uCam, cam[0], cam[1], ppu, frameKeep); gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uTilt, H.sin, H.cos);
    const c = crossing;
    gl.uniform4f(u.uFade, smooth(0, 0.6, c), smooth(0.3, 1.15, c), 1 - 0.8 * smooth(0, 0.95, c), 0.3 + 0.7 * smooth(0.1, 1.1, c));
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  } else renderArea(crossing > 0 && village ? village : gate);
  placeTags();
}
/** Target gambar untuk transisi: satu MSAA bersama, dua hasil. Dibuat saat pertama kali diperlukan. */
let shared = null;
function targets(w, h) {
  if (shared?.w === w && shared.h === h) return shared;
  if (shared) { gl.deleteFramebuffer(shared.fb); shared.rb.forEach((x) => gl.deleteRenderbuffer(x)); shared.out.forEach((o) => { gl.deleteFramebuffer(o.fb); gl.deleteTexture(o.tex); }); }
  const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const rb = [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([format, at]) => { const x = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, x); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, x); return x; });
  const out = [0, 1].map((i) => { const tex = texture(9 + i, 0, 0, null); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { fb: f, tex }; });
  return (shared = { w, h, fb, rb, out });
}
function renderArea(area) {
  world = area.world;
  const H = world.header, w = canvas.width, h = canvas.height, mapW = H.width / H.ppu, mapH = H.height / H.ppu, dz = area.dz, { cells, blades } = area;
  area.tex.forEach(([unit, tex]) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); });
  const t = reduced ? 3 : time, camV = cam[1] - dz * H.sin;
  const glows = [glowLight('rune', dz), glowLight('aura', dz)];
  const power = [0, 1, 2].map((i) => 1 + Math.sin(t * 9 + i * 2) * 0.05 + Math.sin(t * 23 + i) * 0.05 + Math.sin(t * 3.1 + i * 5) * 0.07);
  if (figure) fillMotes(dz); else drawHeroCanvas();
  const lightAt = [...H.lights, ...glows.map((g) => g.at)].flat(), lightCol = [1.75, 0.72, 0.2, 2.1, 0.92, 0.28, 2.1, 0.92, 0.28, ...glows.flatMap((g) => g.color)], lightPow = [...power, ...glows.map((g) => g.power)];

  const use = ({ p, u }, kind) => {
    gl.useProgram(p);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uAtlas, 2); gl.uniform1i(u.uHero, 3);
    gl.uniform4f(u.uMap, H.u0, H.v0, mapW, mapH); gl.uniform4f(u.uProj, H.sin, H.cos, H.near, H.far);
    gl.uniform4f(u.uView, cam[0], camV, ppu, t); gl.uniform2f(u.uRes, w, h);
    gl.uniform3fv(u.uMoon, H.moon); gl.uniform3f(u.uPlayer, player.x, 0, player.z + dz); gl.uniform3f(u.uNpc, NPC.x, 0, area === village ? NPC.z + dz : -90); gl.uniform1fv(u.uPower, lightPow);
    gl.uniform3fv(u.uLight, lightAt); gl.uniform3fv(u.uCol, lightCol); gl.uniform1i(u.uFig, 4); gl.uniform3f(u.uBack, 0, wet, reduced ? 0 : raining ? 1 : 0.5);
    if (kind !== undefined) gl.uniform2f(u.uKind, kind, 0);
    return u;
  };
  gl.viewport(0, 0, w, h);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.bindVertexArray(empty);
  { const u = use(progs.world); for (let i = 0; i < 4; i++) gl.uniform1i(u['uCell' + i], 5 + i); gl.uniform4fv(u.uGrid, cells.flatMap((g, i) => [g.x0, g.y0, SIZES[i], 0])); }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(blades.vao); use(progs.blade); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, blades.n);
  gl.bindVertexArray(empty);
  // Jeruji. Dari dalam desa hanya terlihat selama bingkai pintunya terlihat.
  const solid = area === gate ? 1 : smooth(5.6, 7.8, player.z + VILLAGE_Z);
  if (solid > 0) {
    const e = lift * lift * (3 - 2 * lift), u = use(progs.bars), shake = lift > 0 && lift < 1 && !reduced ? Math.sin(time * 55) * 0.012 : 0;
    gl.uniform4f(u.uBars, e * 2.75 + shake, -7.45 + dz, solid, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
  }
  if (area === village && keeper) drawFigure(use, area, keeper, NPC, false, glows);
  if (figure) drawFigure(use, area, figure, player, moving, glows);
  else {
    const u = use(progs.hero), g = hero.grid, hhU = HERO_HEIGHT * H.cos, wU = (hhU * g.cols * hero.view.cellW) / (g.rows * hero.view.cellH), foot = 1 - (hero.file.origin?.[1] ?? g.rows) / g.rows;
    gl.uniform4f(u.uBox, -wU / 2, -foot * hhU, wU, hhU); gl.uniform3fv(u.uGlow, heroGlow(power, area));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  use(progs.fire, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 170);
  use(progs.fire, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 3);
  if (figure && motes.list.length) {
    gl.bindVertexArray(moteVao);
    use(progs.mote, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, motes.list.length);
    use(progs.mote, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, motes.list.length);
    gl.bindVertexArray(empty);
  }
  if (raining && !reduced) {
    const area = clamp((w / ppu) * shown, 60, 420);
    use(progs.rain, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(area * 1.6) * 4);
    use(progs.rain, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(area * 1.6) * 7);
    gl.bindVertexArray(area.drips); use(progs.drip); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, H.drips.length);
  }
  gl.bindVertexArray(null);
}

/** Satu karakter (pemain atau penduduk) di posisi `who`. */
function drawFigure(use, area, fig, who, walking, glows) {
  const u = use(progs.fig), F = fig.header, e = heroEnv(area, who, who === player ? area : fig), f = figureFrame(fig, who, walking);
  gl.uniform3f(u.uPlayer, who.x, 0, who.z + area.dz);
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, fig.tex);
  gl.uniform4fv(u.uBox, F.box); gl.uniform1f(u.uFrame, f); gl.uniform1f(u.uRange, F.range);
  gl.uniform3fv(u.uTint, fig.tint); gl.uniform1fv(u.uRow, fig.row);
  gl.uniform4f(u.uEnv, e[0], e[1], 0, fig.blade); gl.uniform3f(u.uEnvVis, e[2], e[3], e[4]);
  gl.uniform3fv(u.uBladeGlow, fig.rune ? glows[0].color.map((v) => v * 0.5) : [0, 0, 0]);
  const ax = fig.axis(f) ?? [[0, 0, 1, 0], [0, 0, 1, 1], [-1, 0, 0]];
  gl.uniform3fv(u.uHilt, ax[2]);
  gl.uniform4fv(u.uBlade, ax[0]); gl.uniform4fv(u.uBladeSize, ax[1]);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
}

let last = 0, running = false, raf = 0;
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  time += dt; update(dt); updateMotes(dt); resize(); render();
}

const KEYS = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd', w: 'w', a: 'a', s: 's', d: 'd' };
addEventListener('keydown', (e) => { if (!running) return; if (e.key.toLowerCase() === 'e' && !e.repeat && !e.ctrlKey && !e.metaKey) interact(); const k = KEYS[e.key.toLowerCase()]; if (k && !e.ctrlKey && !e.metaKey) { e.preventDefault(); keys.add(k); } if (e.key === 'Enter' && !e.repeat && e.target === document.body) interact(); if (e.key === '+' || e.key === '=') zoomBy(1 / 1.25); if (e.key === '-') zoomBy(1.25); });
addEventListener('keyup', (e) => keys.delete(KEYS[e.key.toLowerCase()]));
addEventListener('blur', () => keys.clear());
stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(1.12 ** clamp(e.deltaY / 100, -2, 2)); }, { passive: false });
stage.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = canvas.getBoundingClientRect(); look.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); look.ty = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1); });
stage.addEventListener('pointerleave', () => { look.tx = look.ty = 0; });
const walkTo = (e) => {
  const r = canvas.getBoundingClientRect(), k = canvas.width / r.width;
  const v = cam[1] + (r.height / 2 - (e.clientY - r.top)) * k / ppu;
  destination = { x: cam[0] + ((e.clientX - r.left - r.width / 2) * k) / ppu, z: -v / gate.world.header.sin }; stuck = 0;
};
// Layar sentuh: analog bebas muncul di titik sentuh. Mouse: klik tanah untuk berjalan.
const REACH = 56;
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') { if (e.button === 0) walkTo(e); return; }
  if (stick.on) return;
  Object.assign(stick, { on: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, at: performance.now() });
  try { stage.setPointerCapture(e.pointerId); } catch { /* pointer sudah lepas */ }
  drawStick();
});
stage.addEventListener('pointermove', (e) => {
  if (!stick.on || e.pointerId !== stick.id) return;
  const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, d = Math.hypot(dx, dy), k = 1 / Math.max(d, REACH);
  stick.x = dx * k; stick.y = dy * k; drawStick();
});
const letGo = (e) => {
  if (!stick.on || e.pointerId !== stick.id) return;
  // Ketukan singkat tanpa geser tetap berarti "jalan ke sini".
  const tap = e.type === 'pointerup' && Math.hypot(stick.x, stick.y) < 0.18 && performance.now() - stick.at < 300;
  Object.assign(stick, { on: false, id: -1, x: 0, y: 0 }); drawStick(); if (tap) walkTo(e);
};
stage.addEventListener('pointerup', letGo); stage.addEventListener('pointercancel', letGo);
function drawStick() {
  $('stick').hidden = !stick.on; if (!stick.on) return;
  $('stick').style.transform = `translate(${stick.x0}px,${stick.y0}px)`; $('knob').style.transform = `translate(${stick.x * REACH}px,${stick.y * REACH}px)`;
}
$('rain').addEventListener('click', () => { raining = !raining; $('rain').setAttribute('aria-pressed', String(raining)); });
// Ganti karakter. `old` = ksatria gaya lama (.bake 90 baris) sebagai pembanding.
const CHOICES = ['angel', 'reaper', 'knight', 'old'];
async function choose(key) {
  current = key;
  for (const b of $('sets').children) b.setAttribute('aria-pressed', String(b.dataset.set === key));
  if (key === 'old') { hero ?? (await loadHero()); if (current === key) { figure = null; motes.list = []; } return; }
  const f = await loadFigure(key); if (current === key) { figure = f; motes.list = []; }
}
for (const key of CHOICES) {
  const b = document.createElement('button'); b.dataset.set = key; b.textContent = SETS[key]?.label ?? 'Red Knight (old style)';
  // Di HP hanya karakter aktif yang terlihat; mengetuknya memilih karakter berikutnya.
  b.addEventListener('click', () => choose(key === current && matchMedia('(max-width:720px)').matches ? CHOICES[(CHOICES.indexOf(key) + 1) % CHOICES.length] : key).catch((e) => console.error(e))); $('sets').append(b);
}
$('in').addEventListener('click', () => zoomBy(1 / 1.35)); $('out').addEventListener('click', () => zoomBy(1.35));

async function loadArea(url, dz) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${url.pathname.split('/').pop()} is missing.`);
  const map = unpackWorld(new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())), { width, height, drips } = map.header;
  await new Promise((f) => setTimeout(f)); // beri jeda antar langkah berat supaya gambar tidak tersendat
  const cells = buildCells(map); await new Promise((f) => setTimeout(f));
  const tex = cells.map((g, i) => [5 + i, texture(5 + i, g.cols, g.rows, g.data)]);
  tex.push([0, texture(0, width, height, map.a)], [1, texture(1, width, height, map.b)]);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(drips.flat()), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  return { dz, world: map, cells, tex, drips: vao, blades: growBlades(150000, map) };
}

async function start() {
  if (!gl) throw new Error('This world needs WebGL 2, which this browser does not offer.');
  [gate] = await Promise.all([loadArea(new URL('./gate.world', import.meta.url), 0), document.fonts.load('700 40px "JetBrains Mono"')]);
  world = gate.world; buildAtlas(); initMotes(); await choose(current);
  progs = { world: program(SH.FULL_VERT, SH.WORLD_FRAG), blade: program(SH.BLADE_VERT, SH.BLADE_FRAG), hero: program(SH.HERO_VERT, SH.HERO_FRAG), fig: program(SH.FIG_VERT, SH.FIG_FRAG), mote: program(SH.MOTE_VERT, SH.MOTE_FRAG), fire: program(SH.FIRE_VERT, SH.FIRE_FRAG), rain: program(SH.RAIN_VERT, SH.RAIN_FRAG), drip: program(SH.DRIP_VERT, SH.DRIP_FRAG), door: program(SH.FULL_VERT, SH.DOOR_FRAG), bars: program(SH.BARS_VERT, SH.BARS_FRAG) };
  empty = gl.createVertexArray();
  $('loading').hidden = true;
  window.__gate = { player, follow, get zoom() { return zoom; }, set zoom(v) { zoom = targetZoom = v; }, get moving() { return moving; }, get shown() { return shown; }, get talk() { return talk ? $('talk-text').textContent : null; }, blades: gate.blades.n, choose, get inside() { return entered && crossing === CROSS; }, get village() { return !!village; }, get card() { return card?.name ?? null; }, get cam() { return cam; }, get open() { return open; }, get lift() { return lift; }, get motes() { return motes.list.length; }, get set() { return current; }, error: () => gl.getError() };
  if (!opts.paused) resume();
  // Desa dimuat diam-diam setelah gerbang tampil. Kalau gagal, gerbang tetap tertutup.
  loadArea(new URL('./village.world', import.meta.url), VILLAGE_Z).then(async (a) => { a.world.header.colliders.push([NPC.x, NPC.z + VILLAGE_Z, 0.4]); keeper = await loadFigure('keeper').catch((e) => (console.error(e), null)); village = a; }).catch((e) => console.error(e));
}
function pause() { running = false; cancelAnimationFrame(raf); keys.clear(); destination = null; Object.assign(stick, { on: false, id: -1, x: 0, y: 0 }); drawStick(); endTalk(); }
/** Lanjutkan. `at` = { x, z, to }: pemain muncul di x, z lalu berjalan sendiri ke `to`; input apa pun mengambil alih. */
function resume(at) {
  if (at) { Object.assign(player, { x: at.x, z: at.z, yaw: 90 }); follow.x = at.x; follow.z = at.z; destination = at.to ?? null; vista = 0; }
  if (running) return; running = true; raf = requestAnimationFrame((t) => { last = t; frame(t); });
}
const ready = start(); ready.catch((e) => { $('loading').hidden = false; $('loading').textContent = e.message; console.error(e); });
return { ready, pause, resume };
}
