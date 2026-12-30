// The Glass Nave: aula yang bisa dijalani. WebGL2 polos; aula = huruf yang sudah jadi (nave.cells), tokoh dan api digambar langsung.
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/cinzel/latin-600.css';
import { normYaw } from '/src/shared/turn.ts';
import * as SH from './shaders.mjs';
import { SHAPE_ROW } from '../gate/shaders.mjs';
import { loadHero } from './hero.mjs';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('view');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const AREA = import.meta.env.DEV && new URLSearchParams(location.search).get('area'); // gambar contoh jalan masuk
const SPEED = 3.4, START = 13, MIN = 1.2, WINDOW_V = 23; // tinggi layar awal/terdekat (unit), tengah jendela di peta
const VISTA = { x: 0, z: 0, r: 3 }; // titik kamera mundur sendiri
const EDGES = [20, 36]; // batas tinggi layar antara huruf dekat, sedang, jauh
const FIG_CELL = [0.024, 0.045, 0.09], FIG_GAIN = [1.75, 2, 3.2];

const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const player = { x: 0, y: 0, z: 10.5, yaw: 180 }, follow = { x: 0, z: 10.5 }, keys = new Set(), look = { x: 0, y: 0, tx: 0, ty: 0 };
let zoom = START, target = START, shown = START, vista = 0, vistaOff = false, destination = null, moving = false, stuck = 0, time = 0;
let still = null, map, lods, hero, progs, empty, moteVao, moteBuf, ppu = 60, cam = [0, 0], lod = 0, old = 0, swap = 1;
const widest = () => Math.max(56, 50 * (canvas.height / canvas.width)); // jendela utuh, juga di layar HP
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

async function loadHall() {
  const buf = await gunzip(AREA ? `./${AREA}.cells` : new URL('./nave.cells', import.meta.url)), len = new DataView(buf.buffer).getUint32(0, true);
  map = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))); let o = 4 + len; lods = [];
  for (const grids of map.lods) {
    lods.push(grids.map((g, i) => {
      const { cols, rows } = g, n = cols * rows, P = Array.from({ length: 7 }, () => buf.subarray(o, (o += n)));
      for (const p of P) for (let y = 0; y < rows; y++) for (let x = 1, k = y * cols + 1; x < cols; x++, k++) p[k] += p[k - 1];
      // R: baris atlas 4 | depth 12 | merah 5 | hijau 5 | biru 5. G: kolom 5 | kaca 1 | terisi 1 | (kosong) | isian 4.
      const d = new Uint32Array(n * 2);
      for (let k = 0; k < n; k++) if (P[6][k]) { d[k * 2] = ((P[5][k] & 15) | ((P[4][k] >> 4) << 4) | (P[3][k] << 8) | (P[0][k] << 16) | (P[1][k] << 21) | (P[2][k] << 26)) >>> 0; d[k * 2 + 1] = P[6][k] | ((P[5][k] >> 4) << 8); }
      const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32UI, cols, rows, 0, gl.RG_INTEGER, gl.UNSIGNED_INT, d);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      return { tex, grid: [g.x0, g.y0, g.w, i * 0.0003] };
    }));
    await new Promise((f) => setTimeout(f));
  }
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
  [...'||‾‾'].forEach((g, i) => put(g, i, 7)); [...'^*"\'A^&*'].forEach((g, i) => put(g, 16 + i, 7)); [...'*o°.'].forEach((g, i) => put(g, 28 + i, 7));
  hero.glyphs.forEach((g, i) => put(g, i, 12)); SHAPE_ROW.forEach((g, i) => put(g, i, 15));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
}

// Tinggi lantai: empat anak tangga di kaki jendela (scene.mjs).
const ground = (x, z) => { for (let i = 0; i < 4; i++) if (z < -14.1 + i * 0.9 && Math.abs(x) < 15 + i * 0.8) return (4 - i) * 0.3; return 0; };
function collide(p) {
  p.x = clamp(p.x, -26, 26); p.z = clamp(p.z, -14.7, 16);
  for (const [x, z, r] of map.colliders) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), R = r + 0.28; if (d < R) { const k = d > 0.001 ? R / d : 1; p.x = x + dx * k; p.z = z + dz * k; } }
  for (const [x0, z0, x1, z1] of map.boxes) {
    const out = [p.x - x0 + 0.28, x1 + 0.28 - p.x, p.z - z0 + 0.28, z1 + 0.28 - p.z], m = Math.min(...out), i = out.indexOf(m);
    if (m > 0) { if (i === 0) p.x -= m; else if (i === 1) p.x += m; else if (i === 2) p.z -= m; else p.z += m; }
  }
  p.x = clamp(p.x, -26, 26); p.z = clamp(p.z, -14.7, 16);
  return p;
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
    const step = Math.min(SPEED * pace * dt, destination ? d : Infinity), next = collide({ x: player.x + (dx / d) * step, z: player.z + (dz / d) * step }), went = Math.hypot(next.x - player.x, next.z - player.z);
    moving = went > step * 0.15; stuck = went < step * 0.3 ? stuck + dt : 0; if (stuck > 0.4) { destination = null; stuck = 0; }
    player.x = next.x; player.z = next.z; player.yaw = normYaw(Math.round((Math.atan2(-dx, dz) * 180) / Math.PI / 45) * 45);
    if (moving) $('help').style.opacity = 0;
  }
  const at = (k) => (reduced ? 1 : 1 - Math.exp(-dt * k));
  player.y += (ground(player.x, player.z) - player.y) * at(14);
  follow.x += (player.x - follow.x) * at(5); follow.z += (player.z - follow.z) * at(5); look.x += (look.tx - look.x) * at(5); look.y += (look.ty - look.y) * at(5);
  zoom += (target - zoom) * at(5);
  // Titik pandang di tengah aula. Zoom manual di dalamnya menang sampai pemain pergi.
  const inside = Math.hypot(player.x - VISTA.x, player.z - VISTA.z) < VISTA.r; if (!inside) vistaOff = false;
  vista += ((inside && !vistaOff ? 1 : 0) - vista) * at(1.3); if (vista < 0.001) vista = 0;
}
const zoomBy = (k) => { if (vista > 0.05 && !vistaOff) { vistaOff = true; zoom = target = shown; vista = 0; } target = clamp(target * k, MIN, widest()); $('in').disabled = target <= MIN; $('out').disabled = target >= widest(); };

function camera(w, h) {
  const max = widest(); target = Math.min(target, max); zoom = Math.min(zoom, max);
  // Campuran logaritmik: mundurnya terasa rata dari dekat sampai jauh.
  shown = Math.exp(mix(Math.log(zoom), Math.log(Math.max(max, zoom)), vista * vista * (3 - 2 * vista))); ppu = h / shown;
  const [u, v] = toMap(follow.x, player.y, follow.z), wide = smooth(START, 56, shown), close = clamp((4.5 - shown) / 2.5, 0, 1);
  cam = [mix(u, 0, wide) + look.x * 1.2 * close, mix(v + Math.max(1.3, shown * 0.32), WINDOW_V + (shown - 56) * 0.26, wide) + look.y * close];
  if (still) { cam = still.cam; shown = still.h; ppu = h / shown; lod = old = still.lod ?? 2; swap = 1; return; }
  // Pergantian ukuran huruf, dengan jeda di sekitar batas supaya tidak bolak-balik.
  if (swap >= 1) { const want = shown > EDGES[1] * (lod === 2 ? 0.94 : 1.06) ? 2 : shown > EDGES[0] * (lod >= 1 ? 0.94 : 1.06) ? 1 : 0; if (want !== lod) { old = lod; lod = want; swap = reduced ? 1 : 0; } }
}
function render() {
  const w = canvas.width, h = canvas.height, flick = (k) => (reduced ? 0 : Math.sin(time * 9 + k * 4) * 0.05 + Math.sin(time * 23 + k * 9) * 0.04);
  const near = swap < 0.5 ? old : lod, c = hero.center, glow = c ? [player.x + c[0], player.y + c[1] * map.cos - c[2] * map.sin, player.z - c[1] * map.sin - c[2] * map.cos] : [0, -50, 0];
  const at = [...map.lights.flat(), ...glow, 0, -50, 0], pow = [1 + flick(0), 1 + flick(1), 1, c ? 0.9 : 0, 0], col = [1.75, 0.72, 0.2, 2.1, 0.92, 0.28, 2.1, 0.92, 0.28, ...hero.glow, 0, 0, 0];
  const use = ({ p, u }, kind) => {
    gl.useProgram(p); gl.uniform1i(u.uAtlas, 0); gl.uniform1i(u.uFig, 1);
    gl.uniform4f(u.uMap, map.u0, map.v0, map.width, map.height); gl.uniform4f(u.uProj, map.sin, map.cos, map.near, map.far); gl.uniform4f(u.uView, cam[0], cam[1], ppu, reduced ? 3 : time); gl.uniform2f(u.uRes, w, h);
    gl.uniform3fv(u.uMoon, map.moon); gl.uniform3f(u.uPlayer, player.x, player.y, player.z); gl.uniform3fv(u.uLight, at); gl.uniform1fv(u.uPower, pow); gl.uniform3fv(u.uCol, col); gl.uniform3f(u.uBack, 0, 0, 0); gl.uniform1f(u.uFar, 0); gl.uniform1f(u.uArea, AREA === 'front' ? 1 : AREA ? 2 : 0);
    if (kind !== undefined) gl.uniform2f(u.uKind, kind, 0);
    return u;
  };
  gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(empty);
  { const u = use(progs.hall);
    for (const [name, set, unit] of [['Now', lods[lod], 2], ['Old', lods[old], 6]]) { set.forEach((g, i) => { gl.activeTexture(gl.TEXTURE0 + unit + i); gl.bindTexture(gl.TEXTURE_2D, g.tex); gl.uniform1i(u[`u${name}${i}`], unit + i); }); gl.uniform4fv(u['uGrid' + name], set.flatMap((g) => g.grid)); }
    gl.uniform1f(u.uSwap, swap); gl.uniform1f(u.uCalm, smooth(START, 30, shown)); gl.uniform2f(u.uFlick, flick(0) * 2, flick(1) * 2); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  { const u = use(progs.fig), F = hero.header;
    gl.uniform4fv(u.uBox, F.box); gl.uniform1f(u.uFrame, frameNo()); gl.uniform1f(u.uRange, F.range); gl.uniform3fv(u.uTint, hero.tint); gl.uniform1fv(u.uRow, hero.row);
    gl.uniform4f(u.uEnv, 1, 1, 0, hero.blade); gl.uniform3f(u.uEnvVis, 1, 1, 1); gl.uniform3fv(u.uBladeGlow, hero.glow.map((v) => v * 0.5)); gl.uniform2f(u.uLook, still?.cell ?? FIG_CELL[near], still?.gain ?? FIG_GAIN[near]);
    gl.uniform3f(u.uHilt, -1, 0, 0); gl.uniform4f(u.uBlade, 0, 0, 1, 0); gl.uniform4f(u.uBladeSize, 0, 0, 1, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  gl.depthMask(false);
  use(progs.fire, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 170); use(progs.fire, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 3);
  if (hero.list.length) {
    hero.fill(map.near, map.far, [1, 1.3, 2][near]); gl.bindVertexArray(moteVao); gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, hero.floats, 0, hero.list.length * 8);
    for (const k of [0, 1]) { use(progs.mote, k); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, hero.list.length); } gl.bindVertexArray(empty);
  }
  use(progs.dust, 0.1 * Math.max(1, shown / 18)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 260);
  // Penanda kecil di atas kepala saat karakter tinggal beberapa huruf.
  const [mu, mv] = toMap(player.x, player.y + 2.9, player.z), k = canvas.clientHeight / shown;
  $('mark').style.opacity = smooth(24, 30, shown); $('mark').style.transform = `translate(${canvas.clientWidth / 2 + (mu - cam[0]) * k}px,${canvas.clientHeight / 2 - (mv - cam[1]) * k}px) translate(-50%,-100%)`;
}
const frameNo = () => hero.frame(player.yaw, moving, reduced ? 0 : time);

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000), dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr); last = now; time += dt;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  update(dt); if (swap < 1) swap = Math.min(1, swap + dt / 0.7);
  hero.motes(dt, frameNo(), toMap(player.x, player.y, player.z), -player.y * map.sin - player.z * map.cos, reduced);
  camera(w, h); render();
}

const KEYS = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd', w: 'w', a: 'a', s: 's', d: 'd' };
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey) return; const k = KEYS[e.key.toLowerCase()]; if (k) { e.preventDefault(); keys.add(k); } if (e.key === '+' || e.key === '=') zoomBy(1 / 1.25); if (e.key === '-') zoomBy(1.25); });
addEventListener('keyup', (e) => keys.delete(KEYS[e.key.toLowerCase()])); addEventListener('blur', () => keys.clear());
stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(1.15 ** clamp(e.deltaY / 100, -2, 2)); }, { passive: false });
$('in').onclick = () => zoomBy(1 / 1.5); $('out').onclick = () => zoomBy(1.5);
const walkTo = (e) => { const r = canvas.getBoundingClientRect(), k = shown / r.height, v = cam[1] + (r.height / 2 - (e.clientY - r.top)) * k; destination = collide({ x: cam[0] + (e.clientX - r.left - r.width / 2) * k, z: -v / map.sin }); stuck = 0; };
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
  [hero] = await Promise.all([loadHero(gl, gunzip), loadHall(), document.fonts.load('700 40px "JetBrains Mono"')]);
  buildAtlas(); progs = { hall: program(SH.FULL_VERT, SH.HALL_FRAG), fig: program(SH.FIG_VERT, SH.FIG_FRAG), fire: program(SH.FIRE_VERT, SH.FIRE_FRAG), mote: program(SH.MOTE_VERT, SH.MOTE_FRAG), dust: program(SH.DUST_VERT, SH.MOTE_FRAG) };
  empty = gl.createVertexArray(); moteVao = gl.createVertexArray(); moteBuf = gl.createBuffer(); gl.bindVertexArray(moteVao); gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf); gl.bufferData(gl.ARRAY_BUFFER, hero.floats.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
  requestAnimationFrame((t) => { last = t; frame(t); $('loading').classList.add('done'); });
}
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('context lost'); });
// Untuk pemeriksaan otomatis (check.mjs).
window.__nave = { still(o) { still = o; }, player, get state() { return { shown, target, lod, swap, vista, moving, y: player.y, x: player.x, z: player.z, error: gl.getError() }; }, set(o) { Object.assign(player, o); follow.x = player.x; follow.z = player.z; destination = null; }, step(n, dt = 0.05) { for (let i = 0; i < n; i++) { time += dt; update(dt); swap = Math.min(1, swap + dt / 0.7); camera(canvas.width, canvas.height); } return this.state; }, keys, zoom(h) { vistaOff = true; vista = 0; zoom = target = h; } };
start().catch(fail);
