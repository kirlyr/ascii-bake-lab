// Dunia 3D yang digambar langsung sebagai huruf. WebGL 2 polos, tanpa Three.js. Satu daratan (world.mjs); ?map=<nama> = mulai di area itu.
import { meadowShaders, sprouts, tracks, trod } from './meadow.mjs';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/cinzel/latin-600.css';
import { mountChart } from './chart.mjs';
import { grab, step, watch } from './fetching.mjs';
import { EDGE_ROW, MOOD, SX, SY, bases, noise, shaders } from './shaders.mjs';
import { RAMPS } from './letters.mjs';
import { enter, playScene } from './opening.mjs';
import { solids } from './solid.mjs';
import { creatureShaders, mountCreatures } from './creatures.mjs';
import { mountSurvey } from './survey.mjs';
import { mountSound } from './sound.mjs';
import { mountPicker } from './hero-picker.mjs';
import { breathe, drop, grip, jump, leap, skate, travel } from './moves.mjs';
import { inside, listOf, mountProps, propShaders } from './props.mjs';
import { ownSpirit, spirit } from './ride.mjs';
import { effectShaders, loadWorn, mountEffects } from './wardrobe.mjs';
import { AREAS, FADE, KIN, LIMIT, LINKS, MAIN, icy, placeAt, rim, road, weights, worldLand } from './world.mjs';
import { STILL, light, localTime, worldTime } from './hours.mjs';

const $ = (id) => document.getElementById(id), stage = $('stage'), canvas = $('view'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), RAD = Math.PI / 180;
const MAPS = import.meta.glob('./maps/*.map.mjs'), MESH = import.meta.glob('./maps/*.mesh', { query: '?url', import: 'default' });
const WALK = 3.4, RUN = 7.6, NEAR = 3, FAR = 46, LENS = 25 * RAD, EYE = 1.75; // laju, batas jarak kamera, setengah sudut pandang, tinggi bidikan
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const fail = (e) => { console.error(e); $('loading').className = 'failed'; $('news').textContent = 'The world could not be drawn here. Try a newer browser.'; };

const player = { x: 0, y: 0, z: 0, face: 0, gait: 'idle', speed: 0, phase: 0, fall: 0, breath: 1, tired: false, air: false, land: 0 }, keys = new Set(), stick = { on: false, id: -1, x0: 0, y0: 0, x: 0, y: 0, at: 0 };
const view = { yaw: 0, pitch: 11 * RAD, dist: 12, want: 12, now: 12, focus: [0, 0, 0], idle: 9, eye: [0, 0, 0] }; // yaw 0 = melihat ke utara, + ke timur
const areaAt = (x, z) => Object.values(AREAS).find((a) => Math.hypot(x - a.at[0], z - a.at[1]) < a.map.edge), body = solids(worldLand, (x, z) => areaAt(x, z)?.map ?? {}, (x, z) => rim(x, z) - LIMIT);
/** Potongan dunia yang sudah dimuat: lima area dan penghubungnya. */
const pieces = new Map(), moods = [0, 0, 0, 0]; let progs, props = null, hero, act = null, effects, creatures, chart, survey, here = '', target = null, time = 0, destination = null, rush = 1, lit = [], prevBase = null;
/** Roh yang ditunggangi (ride.mjs). Jenisnya acak sekali, lalu menetap di browser ini. */
const mount = spirit(body, ownSpirit({ getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) }), { indoors: (x, z) => { const a = areaAt(x, z); return !!a?.map.indoors?.some(([x0, z0, x1, z1]) => x - a.at[0] > x0 && x - a.at[0] < x1 && z - a.at[1] > z0 && z - a.at[1] < z1); }, saddled: () => !!hero?.saddled, still: reduced });

/** Di Windows (D3D11) satu program besar bisa disusun belasan detik. Hanya beberapa yang dikirim bersamaan: Chrome memakai antrean yang sama untuk programnya sendiri,
 * jadi kalau semua inti prosesor terisi, gambar di layar berhenti (terukur ±7 detik di Intel HD 620; dengan batas ini tidak). window.__lanes = ubah jumlahnya untuk mengukur. */
let lanes = window.__lanes ?? Math.max(2, (navigator.hardwareConcurrency || 4) - 2); const queue = [];
const quick = gl?.getExtension('KHR_parallel_shader_compile');
function submit(vs, fs) {
  const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); return { p, parts };
}
async function program(vs, fs) {
  if (lanes > 0) lanes--; else await new Promise((go) => queue.push(go));
  const { p, parts } = submit(vs, fs); while (quick && !gl.isContextLost() && !gl.getProgramParameter(p, quick.COMPLETION_STATUS_KHR)) await pause(16);
  if (queue.length) queue.shift()(); else lanes++;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map((s) => gl.getShaderInfoLog(s) ?? '').join('') + gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
  return { p, u };
}
const gunzip = async (url) => new Uint8Array(await new Response(new Blob([await grab(url)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const texture = (unit, format, w, h, filter = gl.NEAREST) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
const UNIT = { uAtlas: 0, uFig: 1, uShadow: 2, uPrevInk: 3, uG: 4, uPrev: 5, uInk: 6, uGlyph: 7, uShadowB: 8, uShadowS: 9, uRose: 10, uNoise: 11, uHaze: 12, uPick: 14 };

// --- Muat peta, tokoh, dan huruf ---
const attributes = () => [[0, 3, gl.SHORT, false, 0], [1, 2, gl.UNSIGNED_BYTE, false, 6], [2, 3, gl.BYTE, true, 8], [3, 2, gl.UNSIGNED_BYTE, true, 12], [4, 1, gl.UNSIGNED_BYTE, true, 14]].forEach(([i, n, type, norm, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, 16, at); });
/** Segitiga dikelompokkan per petak 26 unit (tiga bagian: benda, tanah, bidang), supaya yang di luar pandangan tidak digambar dan yang dekat digambar dulu. */
function cluster(P, I, [from, n], drawn) { // drawn = benda yang digambar huruf: segitiganya dipisah, supaya bisa disembunyikan
  const out = new Uint32Array(I.length), groups = []; let o = 0;
  const isProp = new Uint8Array(I.length / 3); if (drawn) for (let i = 0; i < I.length; i += 3) { const [v, w, q] = [I[i] * 8, I[i + 1] * 8, I[i + 2] * 8], f = (k) => (P[v + k] + P[w + k] + P[q + k]) / 384; isProp[i / 3] = +drawn(P[v + 3] & 255, f(0), f(1), f(2)); }
  for (const [a, b, soil] of [[0, from, 0], [from, from + n, 1], [from + n, I.length, 0]]) for (const prop of drawn && !soil ? [0, 1] : [0]) for (const glass of prop ? [0] : [0, 1]) {
    const bins = new Map(); for (let i = a; i < b; i += 3) { const v = I[i] * 8; if (drawn && isProp[i / 3] !== prop && !soil) continue; if (glass !== +[8, 10].includes(P[v + 3] & 255)) continue; const w = I[i + 1] * 8, q = I[i + 2] * 8, f = (k) => Math.floor((P[v + k] + P[w + k] + P[q + k]) / 384 / 26), key = f(0) + 50 + (f(1) + 50) * 128 + (f(2) + 50) * 16384; let l = bins.get(key); if (!l) bins.set(key, (l = [])); l.push(i); }
    for (const l of bins.values()) { const g = { at: o, n: l.length * 3, soil, glass, prop }, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of l) for (let k = 0; k < 3; k++) { const v = I[i + k]; out[o++] = v; for (let c = 0; c < 3; c++) { const x = P[v * 8 + c] / 128; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; } } g.mid = lo.map((v, c) => (v + hi[c]) / 2); g.far = Math.hypot(...lo.map((v, c) => (hi[c] - v) / 2)); groups.push(g); }
  }
  return [out, groups];
}
async function loadMesh(file, drawn) {
  const buf = await file, len = new DataView(buf.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))), o = 4 + len, vao = gl.createVertexArray();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(o, o + head.vertices * 16), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); const at = buf.byteOffset + o, cut = at + head.vertices * 16, [order, groups] = cluster(new Int16Array(buf.buffer.slice(at, cut)), new Uint32Array(buf.buffer.slice(cut, cut + head.indices * 4)), head.soil, drawn); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  attributes();
  gl.bindVertexArray(null); return { ...head, groups, vao, fires: head.fires };
}
function buildAtlas() {
  const tw = 32, th = 52, c = document.createElement('canvas'); c.width = tw * 32; c.height = th * 16;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = '700 47px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const put = (g, i, row) => { x.save(); x.beginPath(); x.rect(i * tw, row * th, tw, th); x.clip(); x.fillText(g, i * tw + tw / 2, row * th + th / 2 + 2); x.restore(); };
  RAMPS.forEach((ramp, row) => ramp.forEach((set, level) => [...set].forEach((g, v) => put(g, level * 4 + v, row)))); hero.glyphs.forEach((g, i) => put(g, i, 12)); props?.glyphs.forEach((g, i) => put(g, i % 32, 13 + (i >> 5))); EDGE_ROW.forEach((g, i) => put(g, i, 15));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
}
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// --- Waktu: hari dunia 20 menit (bawaan) atau jam di tempat pengunjung. SUNWARD = arah matahari, atau bulan saat malam. ---
const FIXED = STILL[new URLSearchParams(location.search).get('hour')], HOME = norm(AREAS.nave.map.moon), SUNWARD = [...HOME], clock = { u: null, local: false, fixed: FIXED }; let sky;
try { clock.local = localStorage.getItem('vastholm-time') === 'local'; } catch { /* penyimpanan ditutup */ }
function tick(dt = 0) {
  const goal = clock.fixed ?? (clock.local ? localTime() : worldTime()), off = clock.u === null ? 0 : ((goal - clock.u + 6) % 4) - 2; // ganti pilihan: waktu berlari ke jam baru lewat jalan terdekat
  clock.u = clock.u === null || Math.abs(off) < 0.02 || reduced ? goal : (clock.u + Math.sign(off) * Math.min(Math.abs(off), dt * 0.7) + 4) % 4; sky = light(clock.u, HOME); SUNWARD.splice(0, 3, ...norm(sky.dir));
}
tick();
const setLocal = (on) => { clock.local = on; $('time').textContent = on ? 'Time: your clock' : 'Time: 20-minute day'; $('time').setAttribute('aria-pressed', on); try { localStorage.setItem('vastholm-time', on ? 'local' : 'world'); } catch { /* penyimpanan ditutup */ } };
/** Bayangan satu potongan, digambar ulang saat matahari sudah bergeser (lihat follow). */
function drawShadow(L) {
  const size = coarse ? 1536 : 2048, m = [...SUNWARD], r = norm(cross([0, 1, 0], m)), u = cross(m, r), R = Math.min(L.range, 205), D = 330, [x, z] = L.at, off = (v) => -(v[0] * x + v[2] * z), sun = new Float32Array([r[0] / R, u[0] / R, -m[0] / D, 0, r[1] / R, u[1] / R, -m[1] / D, 0, r[2] / R, u[2] / R, -m[2] / D, 0, off(r) / R, off(u) / R, -off(m) / D, 1]);
  const t = L.shadow ?? texture(2, gl.DEPTH_COMPONENT16, size, size, gl.LINEAR), fb = gl.createFramebuffer(); if (!L.shadow) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.viewport(0, 0, size, size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(progs.depth.p); gl.uniform3f(progs.depth.u.uAt, x, 0, z); gl.uniformMatrix4fv(progs.depth.u.uSun, false, sun); gl.bindVertexArray(L.vao); gl.drawElements(gl.TRIANGLES, L.indices, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); return { sun, shadow: t, cast: m };
}
/** Bayangan mengikuti matahari: paling banyak satu potongan per gambar, yang paling tertinggal dulu. Saat malam bulan diam, jadi tidak ada yang digambar ulang. */
function follow(all) {
  for (;;) { let worst = null, low = STEP; for (const p of pieces.values()) { const c = dot(p.cast, SUNWARD); if (c < low && Math.hypot(p.at[0] - player.x, p.at[1] - player.z) < p.range + 300) { low = c; worst = p; } } if (!worst) return; Object.assign(worst, drawShadow(worst)); if (!all) return; }
}
const STEP = Math.cos(0.25 * RAD);
const pause = (ms) => new Promise((f) => setTimeout(f, ms)), has = (name) => MESH[`./maps/${name}.mesh`] && MAPS[`./maps/${name}.map.mjs`];
/** Program per wilayah (0 = versi sederhana, dipakai wilayah mana pun yang programnya belum siap). Disiapkan di belakang layar oleh driver. */
const lands = [], lawns = [], brews = new Map(); let home = 0; const pick = (list, own) => list[own] ?? list[0] ?? list[home]; // home = wilayah awal, pengganti sampai yang lain siap
let S, hazeOf = '';
const brew = (own) => { if (!brews.has(own)) brews.set(own, Promise.all([program(S.MESH_VERT, S.meshFrag(own)).then((r) => (lands[own] = r)), program(S.grassVert(own), S.GRASS_FRAG).then((r) => (lawns[own] = r))])); return brews.get(own); };
/** Wilayah yang tanahnya paling terasa di titik ini, 0 = The Glass Nave. */
const owner = (x, z) => { const w = weights(x, z), i = w.indexOf(Math.max(...w)); return w[i] > 0.001 ? i + 1 : 0; };
/** Gambar satu shader layar penuh ke tekstur kecil. */
function paint({ p, u }, t, w, h) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p); for (const [k, v] of Object.entries(UNIT)) if (u[k]) gl.uniform1i(u[k], v); gl.uniform4fv(u.uMood ?? null, moods); if (u.uHz) { gl.uniform1f(u.uOwn, sky.own); gl.uniform3fv(u.uHz, sky.haze); gl.uniform3fv(u.uHg, sky.glow); gl.uniform3fv(u.uMoon, SUNWARD); } gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
let hazeMap; const HAZE_W = 256, HAZE_H = 64;
const paintHaze = () => { const key = [...moods.map((v) => v.toFixed(3)), sky.own === 1 ? 'night' : Math.round(clock.u * 200)].join(); if (key === hazeOf) return; hazeOf = key; bind(12, null); paint(progs.haze, hazeMap, HAZE_W, HAZE_H); bind(12, hazeMap); };
async function buildPrograms(first) {
  const links = await Promise.all(Object.entries(LINKS).map(async ([name, l]) => ({ ...l, to: AREAS[l.to].id, map: MAPS[`./maps/${name}.map.mjs`] ? (await MAPS[`./maps/${name}.map.mjs`]()).default : null }))); S = shaders({ areas: [...MAIN, ...KIN], fade: FADE, links });
  { const t = texture(11, gl.R8, 256, 256, gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RED, gl.UNSIGNED_BYTE, noise()); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT); bind(11, t); hazeMap = texture(12, gl.RGBA8, HAZE_W, HAZE_H, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); }
  home = first; const own = step(brew(first)); // yang terbesar dulu
  progs = Object.fromEntries(await Promise.all(Object.entries({ glass: [S.MESH_VERT, S.GLASS_FRAG], depth: [S.DEPTH_VERT, S.DEPTH_FRAG], sky: [S.FULL_VERT, S.SKY_FRAG], haze: [S.FULL_VERT, S.HAZE_FRAG], cell: [S.FULL_VERT, S.CELL_FRAG], screen: [S.FULL_VERT, S.SCREEN_FRAG], plain: [S.FULL_VERT, S.PLAIN_FRAG], hero: [S.HERO_VERT, S.HERO_FRAG], mote: [S.MOTE_VERT, S.MOTE_FRAG], splash: [S.SPLASH_VERT, S.MOTE_FRAG], rose: [S.FULL_VERT, S.ROSE_FRAG], effect: effectShaders(SX, SY), ...(meadow.on ? { meadow: meadowShaders(S, SX, SY) } : {}), creature: creatureShaders(S), ...(meadow.drawn ? propShaders(S) : {}) }).map(async ([k, l]) => [k, await step(program(...l))])));
  const rose = texture(10, gl.RGBA8, 256, 256, gl.LINEAR); bind(10, null); paint(progs.rose, rose, 256, 256); bind(10, rose);
  effects = mountEffects(gl); await own;
  brew(0).catch((e) => console.warn(`The Glass Nave: ${e.message}`)); // jauh dari titik awal, jadi menyusul sambil bermain
}
/** Unduh satu area atau penghubung lalu letakkan di dunia. */
let built; // selesai saat program dasar siap dipakai
const meshOf = async (name) => gunzip(await MESH[`./maps/${name}.mesh`]());
async function load(name, file = meshOf(name)) {
  if (pieces.has(name)) return; const area = AREAS[name], { at } = area ?? LINKS[name], m = area ? area.map : (await MAPS[`./maps/${name}.map.mjs`]()).default, list = meadow.drawn ? await listOf(name) : [], raw = await loadMesh(file, list.length ? inside(list) : null); await pause(30);
  const L = { name, at, map: m, area: area ? area.id : 6, vao: raw.vao, indices: raw.indices, soil: raw.soil, groups: raw.groups, range: raw.range, sunny: name === 'reach', base: bases(m), fires: raw.fires.map(([x, y, z, k]) => [x + at[0], y, z + at[1], k]), list };
  body.add(raw.solid, at); await built; Object.assign(L, drawShadow(L)); pieces.set(name, L); casters.clear();
}
/** Wilayah lain diunduh saat didekati: sedikit sebelum jaraknya cukup dekat untuk terlihat. Satu per satu, yang terdekat dulu. */
let busy = false; const later = new Map();
function approach() {
  if (busy) return; const at = middle(), now = performance.now(), far = (n) => { const { at: [x, z] } = AREAS[n] ?? LINKS[n]; return Math.hypot(x - at.x, z - at.z) - (AREAS[n] ? 200 : 160); };
  const name = [...Object.keys(AREAS), ...Object.keys(LINKS)].filter((n) => has(n) && !pieces.has(n) && (later.get(n) ?? 0) < now && far(n) < sight() + 30).sort((a, b) => far(a) - far(b))[0]; if (!name) return;
  busy = true; load(name).then(() => { if (AREAS[name]) brew(AREAS[name].id); if (survey.isOpen) survey.touch(); }, (e) => { console.warn(`${name}: ${e.message}`); later.set(name, performance.now() + 8000); }).finally(() => { busy = false; });
}
// Peta bayangan tetap per benda, jadi bayangannya tidak pernah berganti saat berjalan: dua potongan bulan terdekat, dan matahari.
const casters = new Map(); let noShadow;
const castersAt = (x, z) => { const moon = [...pieces.values()].filter((p) => !p.sunny).map((p) => [Math.hypot(x - p.at[0], z - p.at[1]) - p.range, p]).filter((q) => q[0] < 48).sort((a, b) => a[0] - b[0]).slice(0, 2).map((q) => q[1]), sun = pieces.get('reach'); return [moon[0], moon[1], sun && Math.hypot(x - sun.at[0], z - sun.at[1]) < sun.range + 48 ? sun : null]; };
function shine(key, x, z, u) {
  if (!casters.has(key)) casters.set(key, castersAt(x, z)); const c = casters.get(key); gl.uniform3f(u.uCast, +!!c[0], +!!c[1], +!!c[2]);
  const m = new Float32Array(48); c.forEach((p, i) => { bind([2, 8, 9][i], p ? p.shadow : noShadow); if (p) m.set(p.sun, i * 16); }); gl.uniformMatrix4fv(u.uSuns, false, m);
}

// --- Tanah liar di antara area: dibuat per petak di sekitar tokoh, dari fungsi tinggi tanah yang sama dengan tabrakan ---
const TILE = 96, GRID = 3.2, SEE = 330, tiles = new Map(), wildBase = bases({ base: { 16: AREAS.span.map.base?.[16], 17: AREAS.reach.map.base[17], 18: AREAS.ember.map.base[18], 24: AREAS.ember.map.base[24], 25: AREAS.ember.map.base[25] } });
function makeTile(i, j) {
  const n = TILE / GRID, X = i * TILE, Z = j * TILE, W = n + 3, H = new Float32Array(W * W), out = new Uint8Array(W * W), V = new ArrayBuffer((n + 1) ** 2 * 16), D = new DataView(V), I = []; let lo = 1e9, hi = -1e9;
  if (Object.values(AREAS).some((a) => [[0, 0], [TILE, 0], [0, TILE], [TILE, TILE]].every(([x, z]) => Math.hypot(X + x - a.at[0], Z + z - a.at[1]) < a.map.edge - 1))) return { empty: true };
  for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) { const x = X + (a - 1) * GRID, z = Z + (b - 1) * GRID, k = b * W + a; let y = worldLand(x, z); out[k] = 1; for (const q of Object.values(AREAS)) { const r = Math.hypot(x - q.at[0], z - q.at[1]) - q.map.edge; if (r < 5) { y -= 0.7 * smooth(5, 1, r); if (r < -1) out[k] = 0; } } H[k] = y; } // di bawah tepi area
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const k = (b + 1) * W + a + 1, o = (b * (n + 1) + a) * 16, y = H[k], nx = H[k - 1] - H[k + 1], nz = H[k - W] - H[k + W], l = Math.hypot(nx, 2 * GRID, nz); lo = Math.min(lo, y); hi = Math.max(hi, y);
    D.setInt16(o, a * GRID * 128, true); D.setInt16(o + 2, Math.round(y * 128), true); D.setInt16(o + 4, b * GRID * 128, true); D.setUint8(o + 6, 1); D.setUint8(o + 7, 170); D.setInt8(o + 8, (nx / l) * 127); D.setInt8(o + 9, (2 * GRID * 127) / l); D.setInt8(o + 10, (nz / l) * 127); D.setUint8(o + 12, 245); D.setUint8(o + 13, 255); D.setUint8(o + 14, Math.round((clamp(road(X + a * GRID, Z + b * GRID), -2, 40) + 2) / 42 * 255));
    if (a < n && b < n && out[k] + out[k + 1] + out[k + W] + out[k + W + 1]) { const p = b * (n + 1) + a, q = p + n + 1; I.push(p, q, q + 1, p, q + 1, p + 1); } }
  const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); attributes(); gl.bindVertexArray(null);
  return { vao, vb, ib, count: I.length, at: [X, Z], mid: [X + TILE / 2, (lo + hi) / 2, Z + TILE / 2], far: Math.hypot(TILE / 2, (hi - lo) / 2, TILE / 2) };
}
/** Pusat gambar: tokoh, atau tengah blueprint. */
const sight = () => (survey?.look === 'plan' ? Math.min(720, Math.max(SEE, survey.plan.half * 1.9)) : SEE); // sejauh mana tanah liar digambar
const middle = () => (survey?.look === 'plan' ? survey.plan : player);
/** Siapkan petak di sekitar tokoh, yang terdekat dulu; paling banyak `most` per panggilan. */
function pave(most) {
  const player = middle(), SEE = sight(), ci = Math.floor(player.x / TILE), cj = Math.floor(player.z / TILE), n = Math.ceil(SEE / TILE), need = [];
  for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) { const d = Math.hypot((i + 0.5) * TILE - player.x, (j + 0.5) * TILE - player.z); if (d < SEE + 60 && !tiles.has(`${i},${j}`)) need.push([d, i, j]); }
  need.sort((a, b) => a[0] - b[0]).slice(0, most).forEach(([, i, j]) => tiles.set(`${i},${j}`, makeTile(i, j)));
  if (tiles.size > 110) for (const [k, t] of tiles) if (!t.empty && Math.hypot(t.mid[0] - player.x, t.mid[2] - player.z) > SEE + 200) { gl.deleteVertexArray(t.vao); gl.deleteBuffer(t.vb); gl.deleteBuffer(t.ib); tiles.delete(k); casters.delete(k); }
}
// --- Rumpun rumput dan titik percikan hujan: kisi kecil di sekitar tokoh, disebar acak tetapi selalu sama ---
const CELL = 24, NEARBY = 62, cells = new Map(), AT = new Float32Array(21); MAIN.forEach((a) => AT.set([a.at[0], 0, a.at[1]], a.id * 3));
function sow(i, j) {
  let seed = ((i * 73856093) ^ (j * 19349663)) & 0x7fffffff || 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, T = [], n = 17, step = CELL / n; for (let q = 0; q < 6; q++) rnd();
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const x = i * CELL + (a + rnd()) * step, z = j * CELL + (b + rnd()) * step, low = worldLand(x, z), y = body.ground(x, z, low), slab = y > low + 0.02, area = areaAt(x, z), k = road(x, z); if (body.covered(x, z, y)) continue; // slab = lantai batu: kena percikan, tanpa rumput
    T.push(x, y, z, k, area ? area.id : 5, slab ? 3 : area ? area.map.cover?.(x - area.at[0], z - area.at[1])[0] ?? 1 : 1, worldLand(x + 0.5, z) - worldLand(x - 0.5, z), worldLand(x, z + 0.5) - worldLand(x, z - 0.5));
  }
  const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(T), gl.STATIC_DRAW);
  [[0, 4, 0], [1, 4, 16]].forEach(([l, c, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
  return { vao, vb, n: T.length / 8, bare: !T.some((m, q) => q % 8 === 5 && !(m === 3 || (m >= 16 && m <= 18) || m === 25)), mid: [(i + 0.5) * CELL, 0, (j + 0.5) * CELL], y: worldLand((i + 0.5) * CELL, (j + 0.5) * CELL), parts: pieces.size };
}
function plant(most) {
  const ci = Math.floor(player.x / CELL), cj = Math.floor(player.z / CELL), n = Math.ceil(NEARBY / CELL), need = [];
  for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) { const d = Math.hypot((i + 0.5) * CELL - player.x, (j + 0.5) * CELL - player.z), old = cells.get(`${i},${j}`); if (d < NEARBY + 16 && (!old || old.parts !== pieces.size)) need.push([d + (old ? 99 : 0), i, j]); } // disebar ulang setelah area baru selesai dimuat
  const drop = (k, c) => { gl.deleteVertexArray(c.vao); gl.deleteBuffer(c.vb); cells.delete(k); };
  need.sort((a, b) => a[0] - b[0]).slice(0, most).forEach(([, i, j]) => { const k = `${i},${j}`; if (cells.has(k)) drop(k, cells.get(k)); cells.set(k, sow(i, j)); });
  if (cells.size > 70) for (const [k, c] of cells) if (Math.hypot(c.mid[0] - player.x, c.mid[2] - player.z) > NEARBY + 60) { drop(k, c); casters.delete(`g${k}`); }
}
/** Suasana di tempat tokoh berdiri: campuran area di sekitarnya. */
const air = {};
function mood() {
  weights(player.x, player.z).forEach((v, i) => (moods[i] = v)); const w = [Math.max(0, 1 - moods.reduce((a, b) => a + b)), ...moods];
  const at = (k) => [0, 1, 2].map((c) => w.reduce((s, v, i) => s + v * sky[k][i * 3 + c], 0)), b = smooth(0.3, 0.7, moods[2]), key = at('key'); Object.assign(air, { zenith: at('zenith'), clouds: at('clouds'), stars: sky.stars, fog: w.reduce((s, v, i) => s + v * sky.fog[i], 0), a: 1 - b, b, moon: key.map((v) => v * (1 - b)), sun: key.map((v) => v * b) });
  const { name } = placeAt(player.x, player.z); if (name !== here) { here = name; $('place').textContent = name; document.title = name; }
}

// --- Gerak ---
/** Mode tenang untuk main lama: huruf berganti pelan, permukaan lebih sederhana, kamera tidak berputar sendiri saat berjalan menyamping. Tombol C. */
let calm = false, drawnAt = 0; try { calm = localStorage.getItem('vastholm-calm') === '1'; } catch { /* penyimpanan ditutup */ }
const setCalm = (on) => { calm = on; $('calm').setAttribute('aria-pressed', on); $('calm').textContent = on ? 'Calm letters on' : 'Calm letters off'; try { localStorage.setItem('vastholm-calm', on ? '1' : '0'); } catch { /* penyimpanan ditutup */ } };
$('calm').addEventListener('click', () => setCalm(!calm)); setCalm(calm);
/** Pemandangan jauh: bentuk 3D dengan huruf samar di atasnya. Tombol F. */
let soft = false; try { soft = localStorage.getItem('vastholm-soft') === '1'; } catch { /* penyimpanan ditutup */ }
const setSoft = (on) => { soft = on; $('soft').setAttribute('aria-pressed', on); $('soft').textContent = on ? 'Far letters: faint' : 'Far letters: full'; try { localStorage.setItem('vastholm-soft', on ? '1' : '0'); } catch { /* penyimpanan ditutup */ } };
$('soft').addEventListener('click', () => setSoft(!soft)); setSoft(soft);
// Huruf melembut hanya selama kamera bergerak, dan kamera tidak berputar sendiri (bawaan menyala, dipilih user 1 Jan 2027).
const gentle = { on: true, now: 0, live: 0, was: null }; try { gentle.on = localStorage.getItem('vastholm-gentle') !== '0'; } catch { /* penyimpanan ditutup */ }
const setGentle = (on) => { gentle.on = on; $('gentle').setAttribute('aria-pressed', on); $('gentle').textContent = on ? 'Soft motion on' : 'Soft motion off'; try { localStorage.setItem('vastholm-gentle', on ? '1' : '0'); } catch { /* penyimpanan ditutup */ } };
$('gentle').addEventListener('click', () => setGentle(!gentle.on)); setGentle(gentle.on);
/** Seberapa cepat kamera bergerak, 0..1. Naik cepat, turun pelan. */
function moving(dt) { const p = [...view.focus, view.yaw, view.pitch], q = gentle.was ?? p; gentle.was = p; const go = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / dt, turn = Math.hypot(p[3] - q[3], p[4] - q[4]) / dt, raw = clamp(go / 4.5 + turn / 0.7, 0, 1), want = gentle.on ? raw : 0; gentle.live = Math.max(raw, gentle.live - dt * 4); gentle.now += (want - gentle.now) * (1 - Math.exp(-dt * (want > gentle.now ? 9 : 4))); if (gentle.now < 0.004) gentle.now = 0; }
const lifted = (e) => { // titik di tanah yang ditunjuk
  const r = canvas.getBoundingClientRect(), a = view.axes, x = (((e.clientX - r.left) / r.width) * 2 - 1) * a.tx, y = (1 - ((e.clientY - r.top) / r.height) * 2) * a.ty, d = norm(a.f.map((v, i) => v + a.r[i] * x + a.u[i] * y));
  for (let t = 1; t < 90; t += 0.4) { const p = view.eye.map((v, i) => v + d[i] * t); if (p[1] < body.ground(p[0], p[2], player.y)) return { x: p[0], z: p[2] }; } return null;
};
function update(dt) {
  let sx = +keys.has('d') - +keys.has('a'), sz = +keys.has('w') - +keys.has('s'), run = keys.has('shift'), push = 1, left = Infinity; // left = sisa jarak ke titik yang diklik
  const turn = +keys.has('e') - +keys.has('q'); if (turn) { view.idle = 0; } view.turn = calm ? mix(view.turn ?? 0, turn, 1 - Math.exp(-dt * 6)) : turn; view.yaw += view.turn * dt * (calm ? 1.35 : 1.9);
  if (stick.on && Math.hypot(stick.x, stick.y) > 0.16) { sx = stick.x; sz = -stick.y; push = Math.hypot(sx, sz); run = push > 0.9; push = run ? 1 : clamp(push / 0.75, 0.4, 1); }
  let dx = 0, dz = 0; const l = Math.hypot(sx, sz), s = Math.sin(view.yaw), c = Math.cos(view.yaw);
  if (l) { destination = null; dx = (sx * c + sz * s) / l; dz = (sx * s - sz * c) / l; }
  else if (destination) { dx = destination.x - player.x; dz = destination.z - player.z; const d = Math.hypot(dx, dz); if (d < (player.skid ? 3 : 0.25)) { destination = null; dx = dz = 0; } else { dx /= d; dz /= d; run = d > (mount.riding ? 25 : 9) || (player.gait === 'run' && d > 3); left = d; if (mount.riding && d < 1.2) { destination = null; dx = dz = 0; } } }
  const on = !!(dx || dz); if (mount.riding) return ride(dt, dx, dz, on, run, push, left);
  if (rush === 1) run = breathe(player, run && on, dt); $('breath').hidden = player.breath === 1; $('level').style.width = `${player.breath * 100}%`; $('breath').classList.toggle('tired', player.tired);
  const want = on ? (run ? RUN : WALK * push) : 0; player.speed += (want - player.speed) * (1 - Math.exp(-dt * 10)); if (!on && player.speed < 0.3) player.speed = 0;
  const slick = rush === 1 && icy(player.x, player.z) < 0 && player.y - worldLand(player.x, player.z) < 0.05, v = skate(player, slick, dx, dz, on ? player.speed : 0, dt), pace = v && Math.hypot(...v), x0 = player.x, z0 = player.z;
  const total = v ? pace * dt : on ? player.speed * rush * dt : 0; player.careful = !!destination; const went = pace ? travel(player, body, v[0] / pace, v[1] / pace, total, dt) : travel(player, body, dx, dz, total, dt, rush > 1);
  if (pace && Math.hypot(player.x - x0, player.z - z0) < total * 0.8) player.skid = [(player.x - x0) / dt, (player.z - z0) / dt]; // membentur sesuatu: luncurannya hilang
  if (on) {
    const goal = Math.atan2(dx, dz); player.face += wrap(goal - player.face) * (1 - Math.exp(-dt * 13));
    if (went < total * 0.1) { player.stuck = (player.stuck ?? 0) + dt; if (player.stuck > 0.5) destination = null; } else player.stuck = 0;
    if (went > 0.01) $('help').style.opacity = 0;
    // Kamera perlahan ikut ke belakang tokoh, kecuali pemain baru saja memutarnya atau tokoh berjalan ke arah kamera.
    view.idle += dt; const off = wrap(Math.atan2(dx, -dz) - view.yaw); if (!gentle.on && view.idle > 1.4 && Math.abs(off) < (calm ? 0.9 : 2)) view.yaw += off * dt * (run ? 0.85 : 0.5) * (calm ? 0.45 : 1) * smooth(1.4, 3, view.idle);
  }
  drop(player, body.ground(player.x, player.z, player.y), dt, (y) => body.wall(player.x, player.z, y));
  const held = grip(player), k = held >= 0 ? held : leap(player, on), gait = held >= 0 ? 'climb' : k >= 0 ? 'jump' : (!on || went / dt < 0.4) && player.tired ? 'tired' : !on || went / dt < 0.4 ? 'idle' : player.speed > 5 ? 'run' : 'walk'; if (gait !== player.gait) { player.gait = gait; player.phase = 0; }
  if (k >= 0) player.phase = k; else { const { clip, as } = hero.pick(gait); player.phase += dt * clip.fps * (as === 'walk' ? clamp(player.speed / WALK, 0.5, gait === 'run' ? 2 : 1.1) : 1); }
  mount.step(player, dt); creatures?.update(dt, player);
}
/** Gambar yang sama dengan update(), tetapi selama naik ke pelana dan menunggang: kaki binatang yang menentukan. */
function ride(dt, dx, dz, on, run, push, left) {
  player.skid = null;
  breathe(player, false, dt); $('breath').hidden = player.breath === 1; $('level').style.width = `${player.breath * 100}%`; $('breath').classList.toggle('tired', player.tired);
  if (mount.state === 'on') { const went = mount.move(player, dx, dz, on, run, push, dt, rush, left); if (on && went < 0.01) { player.stuck = (player.stuck ?? 0) + dt; if (player.stuck > 0.5) destination = null; } else player.stuck = 0; if (went > 0.01) $('help').style.opacity = 0; }
  mount.step(player, dt); if (player.gait !== 'jump') { player.gait = 'jump'; player.phase = 0; } player.phase = mount.state === 'hop' && mount.t < 0.3 ? 1 : 2; creatures?.update(dt, player);
}
const note = (text) => { $('note').textContent = text; clearTimeout(note.off); note.off = setTimeout(() => ($('note').textContent = ''), 3500); };
const callSpirit = () => { if (act || !hero || chart?.isOpen || survey?.isOpen) return; const why = mount.call(player); if (why) note(why); };
function camera(dt) {
  const at = (k) => (reduced ? 1 : 1 - Math.exp(-dt * k)), w = canvas.width, h = canvas.height; view.dist += (view.want - view.dist) * at(7);
  const far = smooth(12, FAR, view.dist), goal = [player.x, player.y + mount.lift * 0.6 + EYE + far * 3, player.z], k = at(rush > 1 ? 30 : 12); view.focus = view.focus.map((v, i) => v + (goal[i] - v) * (i === 1 ? at(calm ? 4 : 8) : k));
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), shot = view.shot, tilt = shot ? mix(view.pitch, shot.pitch, shot.k) : view.pitch, cp = Math.cos(tilt), sp = Math.sin(tilt), f = [sy * cp, -sp, -cy * cp], r = [cy, 0, sy], u = cross(r, f), low = Math.max(view.pitch, -16 * RAD), back = [-sy * Math.cos(low), Math.sin(low), cy * Math.cos(low)]; // mendongak: kamera berhenti turun dan hanya menengadah, tokoh tetap di bawah gambar
  // Terhalang bangunan: mendekat. Terhalang tanah: naik dulu sedikit, baru mendekat.
  let free = Math.max(body.reach(view.focus, back, view.dist), Math.min(NEAR, view.dist)), lift = 0; const land = (p) => worldLand(p[0], p[2]);
  const least = Math.min(NEAR, view.dist); for (let t = free; t > least; t -= 0.6) { const p = view.focus.map((v, i) => v + back[i] * t); lift = Math.max(0, land(p) + 0.6 - p[1]); if (lift < t * 0.3 && [0.3, 0.55, 0.8].every((q) => { const o = view.focus.map((v, i) => v + (p[i] + (i === 1 ? lift : 0) - v) * q); return o[1] > land(o) + 0.15; })) { free = t; break; } free = Math.max(least, t - 0.6); }
  view.now = free < view.now ? mix(view.now, free, at(22)) : mix(view.now, free, at(calm ? 2 : 4)); view.now = Math.min(view.now, free + 0.15); view.eye = view.focus.map((v, i) => v + back[i] * view.now); view.lift = mix(view.lift ?? 0, lift, at(8)); view.eye[1] = Math.max(view.eye[1] + view.lift, land(view.eye) + 0.3);
  { const v = view.eye.map((q, i) => q - view.focus[i]), l = Math.hypot(...v), d = v.map((q) => q / l), t = body.reach(view.focus, d, l), k = Math.min(l, Math.max(t, NEAR)); if (k < l) view.eye = view.focus.map((q, i) => q + d[i] * k); view.near = t < k - 0.01 ? clamp(k - t + 0.1, 0.15, k - 0.7) : 0.15; } // setelah dinaikkan, jangan masuk ke benda. Punggung tokoh menempel tembok: jarak tetap NEAR, dan yang ada di antara kamera dan tokoh tidak digambar
  if (shot) { view.eye = view.eye.map((v, i) => mix(v, shot.eye[i], shot.k)); view.near = 0.08; } // kamera pembuka (opening.mjs)
  const ty = Math.tan(LENS) * (h > w ? 1.25 : 1), tx = (ty * w) / h, n = view.near, F = 700, e = view.eye, A = [r.map((v) => v / tx), u.map((v) => v / ty), f.map((v) => (v * (F + n)) / (F - n)), f];
  const d = [-dot(r, e) / tx, -dot(u, e) / ty, (-dot(f, e) * (F + n)) / (F - n) - (2 * F * n) / (F - n), -dot(f, e)]; const vp = new Float32Array(16); for (let i = 0; i < 4; i++) { for (let j = 0; j < 3; j++) vp[j * 4 + i] = A[i][j]; vp[12 + i] = d[i]; }
  moving(Math.max(dt, 1e-3)); if (meadow.on && dt) meadow.prints.step(player.x, player.y, player.z, worldLand(player.x, player.z), Math.min(dt, 0.1)), meadow.tracks.step(player.x, player.z, player.y - worldLand(player.x, player.z) < 0.5, dt);
  view.axes = { f, r, u, tx, ty, vp };
  // Empat api terdekat menerangi sekitarnya; pergantiannya memudar.
  const p = [player.x, player.y, player.z], best = [...pieces.values()].flatMap((q) => q.fires).map((q) => [Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), q]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((q) => q[1]);
  for (const q of lit) q.k = clamp(q.k + (best.includes(q.f) ? dt : -dt) * 2, 0, 1); lit = lit.filter((q) => q.k > 0 || best.includes(q.f)); for (const q of best) if (lit.length < 4 && !lit.some((o) => o.f === q)) lit.push({ f: q, k: time < 0.2 ? 1 : 0 });
}

/** Kamera blueprint: tepat di atas, tanpa perspektif, utara di atas layar. */
function above() {
  const { x, z, half } = survey.plan, H = 330, ty = half / H, w = canvas.width / canvas.height * half; view.eye = [x, H, z];
  view.axes = { f: [0, -1, 0], r: [1, 0, 0], u: [0, 0, -1], tx: w / H, ty, vp: new Float32Array([1 / w, 0, 0, 0, 0, 0, -1 / 400, 0, 0, -1 / half, 0, 0, -x / w, z / half, H / 400 - 1, 1]) };
}

// --- Gambar ---
const grass = new URLSearchParams(location.search).get('grass') ?? '9', meadow = { on: /^[1-9]$/.test(grass), style: +grass, drawn: grass === '9', get look() { return this.style === 9 ? 4 : this.style; }, /* 9 = gaya 4 + tanah satu warna + batu dan pohon yang digambar huruf */ show: true, prints: trod(), tracks: tracks() }; // rumput, salju, pasir, abu, dan air dari karakter; ?grass=0 mematikannya sama sekali
try { meadow.show = localStorage.getItem('vastholm-ground') !== '0'; } catch { /* penyimpanan ditutup */ }
const setGround = (on) => { meadow.show = on; $('ground').setAttribute('aria-pressed', on); $('ground').textContent = on ? 'New ground on' : 'New ground off'; try { localStorage.setItem('vastholm-ground', on ? '1' : '0'); } catch { /* penyimpanan ditutup */ } };
/** Batu, pohon, dan tanah satu warna (gaya 9), atau tampilan sebelumnya (gaya 4). */
const setDrawn = (on) => { meadow.style = on ? 9 : 4; $('drawn').setAttribute('aria-pressed', on); $('drawn').textContent = on ? 'Drawn rocks on' : 'Drawn rocks off'; try { localStorage.setItem('vastholm-drawn', on ? '1' : '0'); } catch { /* penyimpanan ditutup */ } };
if (meadow.drawn) { let on = true; try { on = localStorage.getItem('vastholm-drawn') !== '0'; } catch { /* penyimpanan ditutup */ } setDrawn(on); $('drawn').addEventListener('click', () => setDrawn(meadow.style !== 9)); } else $('drawn').hidden = true;
$('ground').addEventListener('click', () => setGround(!meadow.show)); setGround(meadow.show);
function resize(cw, ch) {
  const w = canvas.width, h = canvas.height, cols = Math.ceil(w / cw) + 2, rows = Math.ceil(h / ch) + 2; if (target && target.cols === cols && target.rows === rows && target.cw === cw) return;
  if (target) { target.tex.forEach((t) => gl.deleteTexture(t)); target.fbs.forEach((f) => gl.deleteFramebuffer(f)); gl.deleteRenderbuffer(target.rb); }
  const W = cols * SX, H = rows * SY, g = texture(4, gl.RGBA32UI, W, H), rb = gl.createRenderbuffer(), make = (...t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  const scene = make(g); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  const ink = [0, 1].map(() => texture(6, gl.RGBA8, cols, rows)), glyph = [0, 1].map(() => texture(7, gl.RGBA8, cols, rows)), cells = [0, 1].map((i) => make(ink[i], glyph[i]));
  target = { cols, rows, cw, ch, W, H, rb, scene, cells, ink, glyph, tex: [g, ...ink, ...glyph], fbs: [scene, ...cells], flip: 0 }; prevBase = null;
}
const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
let drawProps = [];
function render() {
  const w = canvas.width, h = canvas.height, dpr = w / stage.clientWidth, bare = survey.look !== 'letters', plan = survey.look === 'plan', cw = bare ? SX * Math.max(1, Math.round(dpr)) : Math.max(5, Math.round((coarse ? 5.5 : 6) * dpr)) + pace.now.wide, ch = bare ? (cw / SX) * SY : Math.round(cw * 1.62), mid = middle(); resize(cw, ch);
  const { cols, rows, W, H } = target, a = view.axes, fl = (h / 2) / a.ty, ox = plan ? 0 : view.yaw * fl, oy = plan ? 0 : -view.pitch * fl, base = [Math.floor(ox / cw), Math.floor(oy / ch)], fx = Math.floor(ox - base[0] * cw), fy = Math.floor(oy - base[1] * ch), iw = cols * cw, ih = rows * ch, t = reduced ? 3 : time;
  if (window.__open) Object.assign(window.__open, { grid: { at: [fx, fy], cell: [cw, ch] }, pen: mix(mix(1.12, 1, +calm), 0.42, smooth(0.62, 0.8, sky.paper)) });
  const grid = [w / iw, h / ih, (w + 2 * fx) / iw - 1, (h + 2 * fy) / ih - 1], flick = (i) => (reduced ? 1 : 1 + (Math.sin(t * 9 + i * 4) * 0.07 + Math.sin(t * 23 + i * 9) * 0.05) * (calm ? 0.25 : 1));
  const fire = new Float32Array(16); lit.forEach(({ f, k }, i) => fire.set([f[0], f[1] + 0.6, f[2], f[3] * k * flick(i) * sky.fire], i * 4));
  const flat = meadow.style === 9 && meadow.show && !bare, drawing = flat && !!props, fresh = new Set(), use = ({ p, u }) => {
    gl.useProgram(p); if (fresh.has(p)) return u; fresh.add(p); for (const [k, v] of Object.entries(UNIT)) if (u[k]) gl.uniform1i(u[k], v);
    if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, a.vp); gl.uniform3fv(u.uEye ?? null, view.eye); gl.uniform3fv(u.uRight ?? null, a.r); gl.uniform3fv(u.uUp ?? null, a.u); gl.uniform3fv(u.uFwd ?? null, a.f);
    gl.uniform3fv(u.uAmb ?? null, sky.amb); gl.uniform3fv(u.uKey ?? null, sky.key); gl.uniform1f(u.uPaper ?? null, sky.paper); gl.uniform4fv(u.uMood ?? null, moods); gl.uniform3fv(u.uZenith ?? null, air.zenith); gl.uniform3fv(u.uClouds ?? null, air.clouds); gl.uniform3fv(u.uMoonCol ?? null, air.moon); gl.uniform3fv(u.uSunCol ?? null, air.sun); gl.uniform2f(u.uAir ?? null, air.stars, air.fog); gl.uniform3fv(u.uMoon ?? null, SUNWARD); gl.uniform3fv(u.uSunny ?? null, SUNWARD); gl.uniform3f(u.uHero ?? null, player.x, player.y, player.z); gl.uniform1f(u.uSlim ?? null, mount.riding ? 0.42 : 1); gl.uniform4fv(u.uFire ?? null, fire); gl.uniform1f(u.uTime ?? null, t); gl.uniform2f(u.uLens ?? null, a.tx, a.ty); gl.uniform2f(u.uFit ?? null, meadow.style > 5 ? w / (meadow.look > 6 ? 12 : 14) / dpr : 0, h / (meadow.look > 6 ? 20 : 24) / dpr); /* huruf 7 x 12 */ gl.uniform1f(u.uFlat ?? null, +flat); gl.uniform4fv(u.uGrid ?? null, grid); gl.uniform4f(u.uView ?? null, fx, fy, cw, ch); gl.uniform1i(u.uLook ?? null, plan ? 2 : +bare); gl.uniform1f(u.uCut ?? null, 1e4); gl.uniform1f(u.uCalm ?? null, +calm); gl.uniform1f(u.uClear ?? null, +(meadow.on && meadow.show && meadow.style > 3)); return u;
  };
  // Helai di belakang tokoh digambar sebelum tokoh, yang di depannya sesudahnya.
  const lawn = (side) => { if (!meadow.on || !meadow.show || bare) return; const u = use(progs.meadow); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uSide, side); gl.uniform1f(u.uStyle, meadow.look); gl.uniform3fv(u.uTrod, meadow.prints.data); for (const c of target.seen) { const d = Math.hypot(c.mid[0] - view.eye[0], c.mid[2] - view.eye[2]) - CELL * 0.72; if (d > 52) continue; const ahead = dot([c.mid[0] - player.x, 0, c.mid[2] - player.z], a.f); if (ahead * side > CELL * 0.72 + 4) continue; /* seluruh petak di sisi lain tokoh */ gl.bindVertexArray(c.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, sprouts(meadow.look, d, c.bare), c.n); } gl.bindVertexArray(null); gl.enable(gl.BLEND); };
  paintHaze(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.bindFramebuffer(gl.FRAMEBUFFER, target.scene); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);
  { let drawn = 0; const FARTHEST = 560, seen = ([x, y, z], r) => { if (plan) return true; const v = [x - view.eye[0], y - view.eye[1], z - view.eye[2]], d = dot(v, a.f), sx = Math.hypot(1, a.tx), sy = Math.hypot(1, a.ty); return d > -r && Math.abs(dot(v, a.r)) - d * a.tx < r * sx && Math.abs(dot(v, a.u)) - d * a.ty < r * sy; }; gl.enable(gl.CULL_FACE);
    const near = [...pieces.values()].map((p) => [Math.hypot(p.at[0] - mid.x, p.at[1] - mid.z), p]).filter(([d, p]) => (plan || d < p.range + 300) && seen([p.at[0], 20, p.at[1]], p.range * 1.2 + 40)).sort((p, q) => p[0] - q[0]);
    const dress = (prog, p, area, base, key, x, z) => { const u = use(prog); gl.uniform3f(u.uAt ?? null, p.at[0], 0, p.at[1]); gl.uniform1i(u.uArea ?? null, area); gl.uniform3fv(u.uBase ?? null, base); shine(key, x, z, u); gl.uniform1f(u.uCut ?? null, 1e4); return u; };
    for (const [, p] of near) for (const glass of [0, 1]) { const X = view.eye[0] - p.at[0], Y = view.eye[1], Z = view.eye[2] - p.at[1], show = p.groups.filter((g) => { if (g.glass !== glass || (g.prop && drawing)) return false; g.d = Math.hypot(g.mid[0] - X, g.mid[1] - Y, g.mid[2] - Z) - g.far; return plan || (g.d < FARTHEST && seen([g.mid[0] + p.at[0], g.mid[1], g.mid[2] + p.at[1]], g.far)); }); if (!show.length) continue;
      const u = dress(glass ? progs.glass : pick(lands, p.area), p, p.area, p.base, p.name, ...p.at); gl.bindVertexArray(p.vao); show.sort((a, b) => a.d - b.d);
      for (const g of show) { if (plan) gl.uniform1f(u.uCut ?? null, g.soil ? 1e4 : survey.plan.cut); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, g.at * 4); drawn += g.n / 3; } } // blueprint: benda dipotong, tanah tidak
    for (const [k, t] of tiles) if (!t.empty && Math.hypot(t.mid[0] - mid.x, t.mid[2] - mid.z) < sight() + 60 && seen(t.mid, t.far)) { t.own ??= [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].map(([i, j]) => owner(t.at[0] + i * TILE, t.at[1] + j * TILE)).find(Boolean) ?? 0; dress(pick(lands, t.own), t, 5, wildBase, k, t.mid[0], t.mid[2]); gl.bindVertexArray(t.vao); gl.drawElements(gl.TRIANGLES, t.count, gl.UNSIGNED_SHORT, 0); }
    gl.disable(gl.CULL_FACE); const v = use(pick(lawns, owner(player.x, player.z))); gl.uniform3fv(v.uAt, AT); gl.uniform3fv(v.uBase, wildBase); target.seen = [];
    if (!bare) for (const [k, c] of cells) { c.mid[1] = c.y; if (!c.n || (pace.now.lush < 1 && Math.hypot(c.mid[0] - player.x, c.mid[2] - player.z) > 20 + 50 * pace.now.lush) || !seen(c.mid, CELL * 0.9)) continue; target.seen.push(c); if (meadow.on && meadow.show) continue; shine(`g${k}`, c.mid[0], c.mid[2], v); gl.bindVertexArray(c.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 9, c.n); }
    gl.bindVertexArray(null); for (const i of [2, 8, 9]) bind(i, noShadow); target.drawn = drawn;
    if (drawing) { let tag = 0; drawProps = []; gl.enable(gl.CULL_FACE); for (const [, p] of near) if (p.list.length) { p.props ??= props.ready(p.list, p.at); const list = props.see(p.props, view.eye, a.f, fl, 6 * dpr, seen, () => (tag++ % 254) + 1); drawProps.push([p, list]); use(progs.propSolid); props.solid(list); } gl.disable(gl.CULL_FACE); }
    if (!plan) creatures.draw(use(progs.creature), player, mount, hero.ink); }
  gl.depthMask(false); use(progs.sky); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.DEPTH_TEST);
  if (bare) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); bind(4, target.tex[0]); gl.uniform4f(use(progs.plain).uCell, cw, ch, fx, fy); gl.drawArrays(gl.TRIANGLES, 0, 3); if (plan) return; }
  else {
  const on = (target.flip ^= 1), was = on ^ 1; gl.bindFramebuffer(gl.FRAMEBUFFER, target.cells[on]); gl.viewport(0, 0, cols, rows); bind(6, null); bind(7, null); bind(5, target.glyph[was]); bind(3, target.ink[was]); bind(4, target.tex[0]);
  { const u = use(progs.cell); gl.uniform4i(u.uCells, cols, rows, prevBase ? base[0] - prevBase[0] : 0, prevBase ? base[1] - prevBase[1] : 0); gl.uniform2i(u.uBase, ...base); gl.uniform1f(u.uKeep, prevBase ? 1 : 0); gl.uniform1f(u.uEase, Math.max(1 - Math.exp(-(time - drawnAt) * 9), Math.min(1, gentle.live * 8))); /* mode tenang mencampur gambar sebelumnya hanya saat kamera diam: saat bergeser, campuran itu menjadi bayangan di tanah */ drawnAt = time; gl.drawArrays(gl.TRIANGLES, 0, 3); prevBase = base; }
  bind(3, null); bind(5, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); bind(6, target.ink[on]); bind(7, target.glyph[on]); { const u = use(progs.screen); gl.uniform4f(u.uCell, cw, ch, fx, fy); gl.uniform2f(u.uSize, w, h); gl.uniform1f(u.uSoft, +soft); gl.uniform1f(u.uMove ?? null, gentle.now); { if (meadow.look > 6) { const day = smooth(0.62, 0.8, sky.paper), P = window.__back ?? [[0.085, 0.11, 0.155], [0.2, 0.27, 0.28]], c = P[0].map((n, i) => mix(n, P[1][i], day)); gl.uniform4f(u.uBack ?? null, ...c, meadow.style > 7 ? 0.35 : 0); } }
    gl.uniform1f(u.uMeadow ?? null, meadow.on && meadow.show ? (meadow.look > 4 ? Math.min(5, meadow.look - 2) : meadow.look > 3 ? 2 : 1) : 0); if (meadow.on) { gl.uniform4fv(u.uSteps ?? null, meadow.tracks.steps); gl.uniform4fv(u.uRings ?? null, meadow.tracks.rings); gl.uniform1f(u.uRain ?? null, moods[0]); gl.uniform1f(u.uPx ?? null, dpr); gl.uniform1f(u.uSpan ?? null, meadow.tracks.span(player.x, player.z)); } gl.drawArrays(gl.TRIANGLES, 0, 3); }
  if (drawing) { const u = use(progs.propInk); bind(14, props.pick); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const [p, list] of drawProps) { shine(p.name, ...p.at, u); gl.uniform2f(u.uKeyed, +(air.a > 0), +(air.b > 0)); gl.uniform3fv(u.uBase3, [14, 12, 5].flatMap((m) => [...p.base.slice(m * 3, m * 3 + 3)])); props.ink(list); } gl.disable(gl.BLEND); for (const i of [2, 8, 9]) bind(i, noShadow); }
  lawn(-1);
  }
  // Tokoh
  const shot = view.shot, ahead = shot && dot([player.x - view.eye[0], 0, player.z - view.eye[2]], a.f), part = shot?.frame, on = part === undefined ? mount.ride : null, { sheet, clip } = part === undefined ? hero.pick(on?.clip ?? player.gait) : { sheet: hero.enter }, H0 = sheet.header, look = Math.atan2(view.eye[0] - player.x, view.eye[2] - player.z), v = ((Math.round((look - player.face) / (TAU / 16)) % 16) + 16) % 16, frame = part ?? clip.start + v * clip.count + (on ? Math.floor(on.phase * clip.count) : Math.floor(reduced && player.gait !== 'jump' && player.gait !== 'climb' ? 0 : player.phase) % clip.count);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const ppu = fl / (shot ? Math.max(0.3, ahead) : Math.max(1, view.now)); let letter = 0.024; if (shot) while (letter * ppu > 9 * dpr) letter /= 1.25; while (letter * ppu < 4.6 * Math.min(dpr, 1.5)) letter *= 1.25;
  const top = [player.x, player.y + 1.8, player.z], clear = (d) => (body.reach(top, d, 120) > 119 ? 1 : 0), open = air.a > 0 ? clear(SUNWARD) : 0, day = air.b > 0 ? clear(SUNWARD) : 0, roof = body.reach(top, [0, 1, 0], 90) > 89 ? 1 : 0.4; hero.moon = mix(hero.moon ?? open, open, 0.08); hero.sun = mix(hero.sun ?? day, day, 0.08); hero.sky = mix(hero.sky ?? roof, roof, 0.08);
  // Di atas pelana: gambar tokoh terangkat, miring bersama binatangnya di tikungan, dan condong saat mulai atau mengerem.
  const seat = [player.x, player.y + mount.lift, player.z], up = [...a.u], right = [...a.r];
  if (on) { const s = Math.sin(player.face), c = Math.cos(player.face), b = -mount.bank, psi = on.tilt * (s * a.r[0] + c * a.r[2]) + b * (c * a.r[0] - s * a.r[2]), C = Math.cos(psi), D = Math.sin(psi); seat[0] += b * mount.lift * c; seat[2] -= b * mount.lift * s; for (let i = 0; i < 3; i++) { up[i] = a.u[i] * C + a.r[i] * D; right[i] = a.r[i] * C - a.u[i] * D; seat[i] += (a.u[i] - up[i]) * 1.1; } }
  const figure = () => {
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, sheet.tex);
  for (const flip of meadow.on && meadow.show && meadow.look > 4 && !shot && !mount.riding ? [1, 0] : [0]) { const u = use(progs.hero); gl.uniform1f(u.uFlip ?? null, flip); /* dulu bayangannya di air, lalu tokohnya */ gl.uniform3fv(u.uHero, seat); gl.uniform3fv(u.uUp, up); gl.uniform3fv(u.uRight, right); gl.uniform1f(u.uSlack, mount.riding ? 0.45 : 1.1); gl.uniform4fv(u.uBox, H0.box); gl.uniform4f(u.uEnv, hero.sky, hero.moon, hero.sun, ppu); gl.uniform1f(u.uFrame, frame); gl.uniform1f(u.uRange, H0.range); gl.uniform1f(u.uLetter, letter); gl.uniform3fv(u.uTint, shot ? hero.tint.map((v) => v * mix(0.12, 1, smooth(0.3, 1.5, ahead))) : hero.tint); /* tepat di depan kamera: siluet */ gl.uniform1fv(u.uRow, hero.row); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  if (!reduced) { const u = use(progs.effect); gl.uniform3fv(u.uHero, seat); effects(u, { hero, sheet, frame, at: seat, axes: a, time, letter }); }
  }, front = shot && ahead < 5; if (!front) { figure(); lawn(1); }
  // Api, debu kaca, cuaca
  { const u = use(progs.mote); gl.uniform1f(u.uDry, clamp((1 - hero.sky) / 0.6, 0, 1) * 15); const draw = (kind, arg, n) => { gl.uniform2f(u.uKind, kind, arg); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }; gl.uniform1f(u.uPx, (4.5 * dpr) / h); 
    // Api yang dekat saja; urutannya tetap, supaya nyalanya tidak melompat. Cuaca menebal bersama bobot areanya, bisa dua sekaligus.
    const fires = [...pieces.values()].flatMap((q) => q.fires).map((f, i) => [Math.hypot(f[0] - player.x, f[2] - player.z), i, f]).filter((q) => q[0] < 260).sort((p, q) => p[0] - q[0]).slice(0, 32).sort((p, q) => p[1] - q[1]).map((q) => q[2]), all = new Float32Array(128); fires.forEach((f, i) => all.set(f, i * 4)); gl.uniform4fv(u.uAll, all); gl.uniform1f(u.uAmount, 1);
    if (fires.length) draw(0, fires.length, fires.length * (coarse ? 50 : 85)); if (Math.hypot(player.x, player.z) < 90) draw(2, 0, coarse ? 160 : 300);
    if (!reduced && !bare) moods.forEach((w, i) => { const k = smooth(0.06, 1, w) ** 1.15; if (k > 0.004) { gl.uniform1f(u.uAmount, k); draw(3, i + 1 === 3 ? 4 : i + 1 === 4 ? 3 : i + 1, Math.ceil((coarse ? 800 : 1500) * pace.now.lush * (calm ? 0.55 : 1) * [5, 2.4, 1.6, 1.4][i] * k)); } }); }
  if (moods[0] > 0.12 && !reduced) { const u = use(progs.splash); gl.uniform1f(u.uPx, (3.6 * dpr) / h); for (const c of target.seen) { gl.bindVertexArray(c.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c.n); } gl.bindVertexArray(null); }
  if (front) figure(); // sedekat ini tokoh menutupi hujan dan api di belakangnya
  { // papan arah di dekat tokoh
    let best = null; for (const p of pieces.values()) for (const g of p.map.signs ?? []) { const d = Math.hypot(g.x - player.x, g.z - player.z); if (d < g.r && (!best || d < best[0])) best = [d, g, p.map.signs.filter((o) => o.x === g.x && o.z === g.z).map((o) => o.text)]; }
    const el = $('sign'); el.style.opacity = +!!best; if (best) { const text = best[2].join('\n'); if (el.textContent !== text) el.textContent = text; }
  }
  const k = (canvas.clientHeight / h) * fl, px = 2.75 * k / view.now, q = [player.x, player.y + 3, player.z].map((o, i) => o - view.eye[i]), z = dot(q, a.f); // penanda saat tokoh kecil
  $('mark').style.opacity = z > 0 ? smooth(52, 34, px) : 0; $('mark').style.transform = `translate(${canvas.clientWidth / 2 + (dot(q, a.r) / z) * k}px,${canvas.clientHeight / 2 - (dot(q, a.u) / z) * k}px) translate(-50%,-100%)`;
}

// Mutu turun setingkat selama gambar di bawah ±45 fps: ketajaman dulu, lalu rumput dan hujan, terakhir jumlah huruf. Kalau sampai habis tetap tidak menolong, kembali ke awal.
const LEVELS = [...[2, 1.6, 1.3, 1].filter((v, i, l) => v < (devicePixelRatio || 1) || v === 1 || (l[i + 1] ?? 0) < (devicePixelRatio || 1)).map((sharp) => ({ sharp, lush: 1, wide: 0 })), { sharp: 1, lush: 0.5, wide: 0 }, { sharp: 1, lush: 0.3, wide: 1 }], pace = { level: 0, n: 0, sum: 0, first: 0, done: false, get now() { return LEVELS[this.level]; } };
if (coarse) pace.level = Math.min(1, LEVELS.length - 3);
function tune(ms) {
  if (pace.done || ms > 250) return; pace.sum += ms; if (++pace.n < 50) return; const mean = pace.sum / pace.n; pace.n = pace.sum = 0; pace.first ||= mean;
  if (mean <= 22) return; if (pace.level < LEVELS.length - 1) pace.level++; else { pace.done = true; if (mean > pace.first * 0.92) pace.level = 0; }
}
const size = () => { const dpr = Math.min(devicePixelRatio || 1, pace.now.sharp), w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
let last = 0, halted = false;
const sound = mountSound();
function frame(now) { if (halted) return; approach(); requestAnimationFrame(frame); if (!chart.isOpen && !act) tune(now - last); const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt; if (!act) chart.update({ x: player.x, z: player.z, face: player.face, yaw: view.yaw }); if (chart.isOpen) { if (stick.on) dropStick(); destination = null; return; } size(); if (survey.isOpen) { if (stick.on) dropStick(); destination = null; const n = tiles.size; pave(4); if (tiles.size !== n) survey.touch(); if (survey.stale) { above(); render(); survey.draw(); } return; } act?.step(dt); update(dt); tick(dt); follow(); mood(); pave(1); plant(1); camera(dt); sound.update({ x: player.x, y: player.y, z: player.z, yaw: view.yaw, moods, gait: act?.walking ? 'walk' : mount.riding ? (player.speed > 0.3 && !player.air ? 'run' : 'idle') : player.air || player.gait === 'tired' ? 'idle' : player.land > 0 ? 'run' : player.gait, phase: act?.walking ? act.phase : mount.riding ? mount.hoof * 4 + 2 : player.land > 0 ? 2 : player.phase /* 2 = kaki menyentuh tanah */, fires: lit.map((q) => q.f) }); render(); }

// --- Masukan ---
const KEYS = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd', w: 'w', a: 'a', s: 's', d: 'd', q: 'q', e: 'e', shift: 'shift' }, zoomBy = (k) => { view.want = clamp(view.want * k, NEAR, FAR); $('in').disabled = view.want <= NEAR; $('out').disabled = view.want >= FAR; };
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey) return; act?.skip(); const k = KEYS[e.key.toLowerCase()]; if (k) { if (k !== 'shift') e.preventDefault(); keys.add(k); } if (e.key === ' ' && !e.target.closest?.('button, input, select') && !chart?.isOpen && !survey?.isOpen) { e.preventDefault(); if (!e.repeat) { if (mount.riding) mount.leap(player); else jump(player); } } if (e.key === '+' || e.key === '=') zoomBy(0.8); if (e.key === '-') zoomBy(1.25); if (e.key.toLowerCase() === 'c' && !e.repeat && !/^(INPUT|SELECT)$/.test(e.target.tagName)) setCalm(!calm); if (e.key.toLowerCase() === 't' && !e.repeat && !/^(INPUT|SELECT)$/.test(e.target.tagName)) setLocal(!clock.local); if (e.key.toLowerCase() === 'f' && !e.repeat && !/^(INPUT|SELECT)$/.test(e.target.tagName)) setSoft(!soft); if (e.key.toLowerCase() === 'r' && !e.repeat && !/^(INPUT|SELECT)$/.test(e.target.tagName)) callSpirit(); if (e.key.toLowerCase() === 'g' && !e.repeat && !/^(INPUT|SELECT)$/.test(e.target.tagName)) setGentle(!gentle.on); if (e.key.toLowerCase() === 'n' && !e.repeat && !/^(INPUT|SELECT)$/.test(e.target.tagName)) setGround(!meadow.show); if (e.key.toLowerCase() === 'k' && !e.repeat && meadow.drawn && !/^(INPUT|SELECT)$/.test(e.target.tagName)) setDrawn(meadow.style !== 9); });
$('spirit').onclick = callSpirit; $('time').onclick = () => setLocal(!clock.local); setLocal(clock.local);
addEventListener('click', (e) => { if (e.detail) e.target.closest?.('button')?.blur(); }); // setelah klik mouse, spasi = lompat, bukan menekan tombol itu lagi
addEventListener('keyup', (e) => keys.delete(KEYS[e.key.toLowerCase()])); addEventListener('blur', () => keys.clear()); stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(1.15 ** clamp(e.deltaY / 100, -2, 2)); }, { passive: false }); $('in').onclick = () => zoomBy(0.7); $('out').onclick = () => zoomBy(1.43);
$('pace').onclick = () => { rush = rush > 1 ? 1 : 6; $('pace').setAttribute('aria-pressed', rush > 1); };
const REACH = 58, touches = new Map(); let pinch = 0;
const drawStick = () => { $('stick').hidden = !stick.on; if (stick.on) { $('stick').style.transform = `translate(${stick.x0}px,${stick.y0}px)`; $('knob').style.transform = `translate(${stick.x * REACH}px,${stick.y * REACH}px)`; } }, dropStick = () => { Object.assign(stick, { on: false, id: -1, x: 0, y: 0 }); drawStick(); };
const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
stage.addEventListener('pointerdown', (e) => {
  if (act) { act.skip(); return; }
  try { stage.setPointerCapture(e.pointerId); } catch { /* pointer sudah lepas */ } const mouse = e.pointerType === 'mouse', t = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), far: false }; touches.set(e.pointerId, t); if (mouse) { stage.style.cursor = 'grabbing'; return; }
  const left = e.clientX < innerWidth * 0.5; if (left && !stick.on) { t.stick = true; Object.assign(stick, { on: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }); drawStick(); }
  if (touches.size === 2 && [...touches.values()].every((o) => !o.far) && !(Math.hypot(stick.x, stick.y) > 0.16)) { dropStick(); touches.forEach((o) => (o.stick = false)); pinch = spread(); }
});
stage.addEventListener('pointermove', (e) => {
  const t = touches.get(e.pointerId); if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY; if (Math.hypot(t.x - t.x0, t.y - t.y0) > 6) t.far = true;
  if (pinch && touches.size === 2) { const s = Math.max(20, spread()); zoomBy(clamp(pinch / s, 0.7, 1.4)); pinch = s; return; }
  if (t.stick) { const x = t.x - stick.x0, y = t.y - stick.y0, k = 1 / Math.max(Math.hypot(x, y), REACH); stick.x = x * k; stick.y = y * k; drawStick(); return; }
  if (!t.far) return; const k = e.pointerType === 'mouse' ? 0.0045 : 0.0075; view.yaw += dx * k; view.pitch = clamp(view.pitch + dy * k * 0.8, -58 * RAD, 62 * RAD); view.idle = 0; $('help').style.opacity = 0;
});
const letGo = (e) => {
  const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId); if (touches.size < 2) pinch = 0; stage.style.cursor = ''; if (t.stick) dropStick();
  if (e.type === 'pointerup' && !t.far && performance.now() - t.at < 350 && (e.pointerType !== 'mouse' || e.button === 0)) { destination = lifted(e); player.stuck = 0; }
};
stage.addEventListener('pointerup', letGo); stage.addEventListener('pointercancel', letGo);
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('context lost'); });

const place = ({ x, z, y, yaw }) => { act?.stop(); mount.stop(); Object.assign(player, { x, z, air: false, fall: 0, land: 0, slide: 0, climb: false, hold: null, dry: null, skid: null }); player.y = body.ground(x, z, y ?? worldLand(x, z) + 0.6); if (yaw !== undefined) { player.face = yaw * RAD; view.yaw = Math.PI - yaw * RAD; } view.focus = [x, player.y + EYE, z]; view.now = view.dist; };
let whole = null; // untuk pemeriksaan: muat seluruh dunia sekarang
const everything = async () => { for (const n of [...Object.keys(AREAS), ...Object.keys(LINKS)]) { while (busy) await pause(20); if (has(n)) await load(n); } for (const a of Object.values(AREAS)) await brew(a.id); };
/** Lama tiap tahap pembukaan (ms), untuk diukur di komputer sungguhan: __open.log. */
const log = {}, mark = (k) => { log[k] = Math.round(performance.now()); };
/** Tunggu gambar benar-benar jadi tanpa membekukan halaman. */
async function shown() { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), until = performance.now() + 20000; gl.flush(); do await pause(16); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() < until); gl.deleteSync(f); }
async function start() {
  if (!gl) throw new Error('WebGL 2 is not available.');
  const name = window.__map ?? new URLSearchParams(location.search).get('map') ?? 'rainhold', first = AREAS[name]; if (!first) throw new Error(`Unknown map: ${name}`);
  noShadow = texture(2, gl.DEPTH_COMPONENT16, 1, 1, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  watch((k) => { $('level0').style.width = `${Math.round(k * 100)}%`; $('news').textContent = `${first.map.title} is coming into view… ${Math.round(k * 100)}%`; });
  const now = clock.fixed ?? (clock.local ? localTime() : worldTime()); let still; const moving = playScene(now, $('still'), $('rain'), { coarse, reduced }).then((stop) => (still = stop), (e) => console.warn(`No opening scene: ${e.message}`));
  // Semuanya disiapkan bersamaan: peta, tokoh, tanah, dan program. Pekerjaan di halaman dicicil, supaya persentasenya terus bergerak.
  const s = first.map.start, at = { x: s.x + first.at[0], z: s.z + first.at[1] }; Object.assign(player, at); mark('start');
  const little = async (work, list) => { for (let n = -1; n !== list.size;) { n = list.size; work(1); await pause(0); } };
  // Program dunia dikirim setelah adegan memuat sempat digambar, supaya Chrome sudah menyiapkan miliknya lebih dulu.
  built = Promise.race([moving, pause(3000)]).then(() => buildPrograms(first.id)).then(() => mark('programs')); built.catch(() => {});
  const opens = !reduced && !new URLSearchParams(location.search).has('map') && !window.__map; // ?map=: langsung bermain
  const dressed = loadWorn(gl, undefined, opens).then((h) => { hero = h; mark('hero'); }), landed = load(name).then(() => mark('map')), font = document.fonts.load('700 40px "JetBrains Mono"');
  const soil = little(pave, tiles).then(() => mark('ground')), sown = Promise.all([landed, soil]).then(() => { place({ ...s, ...at }); return little(plant, cells); }).then(() => mark('grass')), own = built.then(() => Promise.race([brew(first.id).then(() => mark('own program')), pause(4000)]));
  await Promise.all([built, dressed, font, ...[landed, soil, sown, own].map(step)]);
  if (meadow.drawn) props = await mountProps(gl, (await import('./props/props.bin?url')).default, gunzip, texture); buildAtlas(); view.pitch = (s.pitch ?? 6) * RAD; chart = mountChart(); survey = mountSurvey({ body, land: worldLand, player, go: (x, z, y) => place({ x, z, y }) }); mountPicker(wear, mount); size(); mood(); pave(999); plant(999); camera(1); follow(true);
  creatures = mountCreatures(gl, { maps: Object.entries(AREAS).map(([n, a]) => ({ name: n, ...a })), has: (n) => pieces.has(n), body, land: worldLand, still: reduced });
  if (opens && hero.enter) { act = enter({ hero, player, view, done: () => { act = null; document.documentElement.classList.remove('opening'); } }); document.documentElement.classList.add('opening'); camera(1); }
  render(); mark('first picture sent'); await step(shown()); mark('first picture'); watch(null);
  requestAnimationFrame((t) => { last = t; frame(t); $('loading').classList.add('done'); hero.finish(); setTimeout(() => still?.(), 900); });
}
// Untuk pemeriksaan otomatis (check.mjs) dan gambar contoh.
const wear = async (l) => { const was = hero; hero = await loadWorn(gl, l); was.dispose(); hero.finish(); };
window.__open = { gentle, mount, callSpirit, meadow, fresh: () => (prevBase = null), log, get creatures() { return creatures; }, get survey() { return survey; }, get hero() { return hero; }, wear, player, view, keys, pace, pieces, tiles, body, moods, air, AREAS, place, get whole() { return (whole ??= everything()); }, land: worldLand, get here() { return here; }, get chart() { return chart; }, halt: () => (halted = true), get ready() { return $('loading').classList.contains('done'); }, set rush(v) { rush = v; }, go: (p) => (destination = p), step(n = 1, dt = 0.05) { act?.stop(); size(); for (let i = 0; i < n; i++) { time += dt; update(dt); camera(dt); } tick(n * dt); follow(true); mood(); pave(999); plant(999); render(); chart.update({ x: player.x, z: player.z, face: player.face, yaw: view.yaw }); return { x: player.x, y: player.y, z: player.z, gait: player.gait, error: gl.getError() }; }, letters: () => { const { cols, rows, cells, flip } = target, a = new Uint8Array(cols * rows * 4), k = new Uint8Array(cols * rows * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, cells[flip]); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, k); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { cols, rows, glyph: a, ink: k, base: prevBase }; }, set calm(v) { setCalm(v); }, clock, draw: () => { size(); tick(9); follow(true); mood(); pave(999); plant(999); camera(0.001); render(); gl.finish(); }, get size() { return [canvas.width, canvas.height, target?.cols, target?.rows]; }, get act() { return act; }, grid: null };
start().catch(fail);
