// Runtime area gerbang: WebGL2 polos, tanpa Three.js. Environment dari gate.world, karakter dari .bake.
import '@fontsource/jetbrains-mono/700.css';
import { unpackWorld } from './format.mjs';
import * as SH from './shaders.mjs';
import { EMPTY_DEPTH, loadBake } from '/src/shared/format.ts';
import { activeLayers, composeFrame, createGrid } from '/src/shared/compose.ts';
import { AsciiCanvas } from '/src/shared/ascii-canvas.ts';
import { normYaw, turnCols, turnSprites } from '/src/shared/turn.ts';
import { loadLoadout, materialsFor } from '/src/shared/loadout.ts';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('view');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ZOOM = { min: 7, max: 17, start: 13 }; // tinggi layar dalam unit dunia
const SPEED = 3.4, HERO_HEIGHT = 2.75;
const PLACES = [{ name: 'Campfire', x: -5.2, z: 0.6, r: 2.3 }, { name: 'Sword in the Stone', x: 5.3, z: 0.6, r: 2.3 }, { name: 'Castle Gate', x: 0, z: -7, r: 2.2 }];

const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
const player = { x: 0.2, z: 1.9, yaw: 180 }, follow = { x: 0.2, z: 1.9 }, keys = new Set();
let zoom = ZOOM.start, targetZoom = ZOOM.start, destination = null, moving = false, raining = true, wet = 1, time = 3, stuck = 0;
let world, ppu = 60, cam = [0, 0];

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
];
function buildAtlas() {
  const tw = 32, th = 52, c = document.createElement('canvas'); c.width = tw * 32; c.height = th * 8;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff'; x.font = '700 47px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const put = (g, i, row) => { x.save(); x.beginPath(); x.rect(i * tw, row * th, tw, th); x.clip(); x.fillText(g, i * tw + tw / 2, row * th + th / 2 + 2); x.restore(); };
  RAMPS.forEach((ramp, row) => ramp.forEach((set, level) => [...set].forEach((g, v) => put(g, level * 4 + v, row))));
  [...'||‾‾'].forEach((g, i) => put(g, i, 7));
  [...'^*"\'A^&*'].forEach((g, i) => put(g, 16 + i, 7));
  [...'*o°.'].forEach((g, i) => put(g, 28 + i, 7));
  const t = texture(2, 0, 0, null, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
  return t;
}

const toMap = (x, y, z) => [x, y * world.header.cos - z * world.header.sin];

// Titik tumbuh: titik acak pada peta yang materialnya rumput/daun. Posisi dunia dari depth.
function growBlades(count) {
  const { width: w, height: h, near, far, sin, cos } = world.header, { a, b } = world, map = world.header;
  const out = new Float32Array(count * 14); let n = 0, seed = 99;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    const px = Math.floor(rnd() * w), py = Math.floor(rnd() * h), o = (py * w + px) * 4, mat = a[o] >> 4;
    if (mat !== 1 && mat !== 6) continue;
    const u = map.u0 + (px + rnd()) / map.ppu, v = map.v0 + (py + rnd()) / map.ppu;
    const d = near + ((b[o] * 256 + b[o + 1]) / 65535) * (far - near);
    const x = u, y = v * cos - d * sin, z = -v * sin - d * cos;
    if (z < -13) continue;
    const nx = (a[o + 2] / 255) * 2 - 1, ny = (a[o + 3] / 255) * 2 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    out.set([x, y, z, rnd(), (b[o + 2] >> 4) / 15, (a[o] & 15) / 15, mat === 6 ? 1 : 0, a[o + 1] / 255, (b[o + 2] & 15) / 15, (b[o + 3] >> 4) / 15, (b[o + 3] & 15) / 15, nx, ny * cos + nz * sin, -ny * sin + nz * cos], n * 14);
    n++;
  }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, n * 14), gl.STATIC_DRAW);
  [[4, 0], [4, 4], [3, 8], [3, 11]].forEach(([size, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 56, off * 4); gl.vertexAttribDivisor(i, 1); });
  gl.bindVertexArray(null);
  return { vao, n };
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
/** Cahaya di posisi karakter, dari data bake yang sama dengan tanah di kakinya. */
function heroGlow(power) {
  const { u0, v0, ppu: k, width: w, height: h, lights } = world.header, [u, v] = toMap(player.x, 0.05, player.z);
  const o = (clamp(Math.floor((v - v0) * k), 0, h - 1) * w + clamp(Math.floor((u - u0) * k), 0, w - 1)) * 4;
  const vis = [world.b[o + 2] & 15, world.b[o + 3] >> 4, world.b[o + 3] & 15], sky = (world.b[o + 2] >> 4) / 15, moon = (world.a[o] & 15) / 15;
  const c = [0.66, 0.62, 0.68].map((b) => b * (0.45 + 0.55 * sky) + moon * 0.5);
  lights.forEach(([x, y, z], i) => { const r2 = (x - player.x) ** 2 + (y - 1) ** 2 + (z - player.z) ** 2, f = (power[i] * vis[i]) / 15 / (1 + r2 * (i ? 0.3 : 0.2)); c[0] += f * 1.25; c[1] += f * 0.72; c[2] += f * 0.34; });
  return (heroLight = heroLight ? heroLight.map((p, i) => p + (c[i] - p) * 0.12) : c);
}
let heroLight = null;

function collide(p) {
  p.x = clamp(p.x, -13, 13); p.z = clamp(p.z, -8.4, 9.6);
  for (const [x, z, r] of world.header.colliders) {
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), R = r + 0.28;
    if (d < R) { const k = d > 0.001 ? R / d : 1; p.x = x + dx * k; p.z = z + dz * k; }
  }
  if (p.z < -5.2 && Math.abs(p.x) > 1.2 && p.z < -6.6) { if (Math.abs(p.x) < 2) p.x = Math.sign(p.x) * 1.2; else p.z = Math.max(p.z, -6.6); }
  return p;
}
function update(dt) {
  let dx = +keys.has('d') - +keys.has('a'), dz = +keys.has('s') - +keys.has('w');
  if (dx || dz) destination = null;
  if (destination) { dx = destination.x - player.x; dz = destination.z - player.z; if (Math.hypot(dx, dz) < 0.12) { destination = null; dx = dz = 0; } }
  moving = false;
  const d = Math.hypot(dx, dz);
  if (d) {
    const step = Math.min(SPEED * dt, destination ? d : Infinity), next = collide({ x: player.x + (dx / d) * step, z: player.z + (dz / d) * step });
    const went = Math.hypot(next.x - player.x, next.z - player.z);
    moving = went > step * 0.15;
    stuck = went < step * 0.3 ? stuck + dt : 0;
    if (stuck > 0.4) { destination = null; stuck = 0; }
    player.x = next.x; player.z = next.z;
    player.yaw = normYaw(Math.round((Math.atan2(-dx, dz) * 180) / Math.PI / 45) * 45);
  }
  const ease = reduced ? 1 : 1 - Math.exp(-dt * 5);
  follow.x += (player.x - follow.x) * ease; follow.z += (player.z - follow.z) * ease;
  zoom += (targetZoom - zoom) * ease; wet += ((raining ? 1 : 0.35) - wet) * dt * 0.4;
  const near = PLACES.find((p) => Math.hypot(p.x - player.x, p.z - player.z) < p.r), label = $('place');
  label.classList.toggle('on', !!near); if (near && label.textContent !== near.name) label.textContent = near.name;
}

let progs, blades, dripVao, empty;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function render() {
  const H = world.header, w = canvas.width, h = canvas.height;
  const mapW = H.width / H.ppu, mapH = H.height / H.ppu;
  // Zoom dibatasi agar tepi peta tidak terlihat, termasuk di layar lebar.
  const limit = Math.min(ZOOM.max, (mapW - 6) * (h / w), mapH - 5);
  targetZoom = clamp(targetZoom, Math.min(ZOOM.min, limit), limit); zoom = Math.min(zoom, limit);
  ppu = h / zoom;
  const hw = w / ppu / 2, hh = zoom / 2, [fu, fv] = toMap(follow.x, 1.1, follow.z);
  cam = [clamp(fu, H.u0 + 3 + hw, H.u0 + mapW - 3 - hw), clamp(fv + zoom * 0.2, H.v0 + 1 + hh, H.v0 + mapH - hh)];
  const t = reduced ? 3 : time;
  const power = [0, 1, 2].map((i) => 1 + Math.sin(t * 9 + i * 2) * 0.05 + Math.sin(t * 23 + i) * 0.05 + Math.sin(t * 3.1 + i * 5) * 0.07);
  drawHeroCanvas();

  const use = ({ p, u }, kind) => {
    gl.useProgram(p);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uAtlas, 2); gl.uniform1i(u.uHero, 3);
    gl.uniform4f(u.uMap, H.u0, H.v0, mapW, mapH); gl.uniform4f(u.uProj, H.sin, H.cos, H.near, H.far);
    gl.uniform4f(u.uView, cam[0], cam[1], ppu, t); gl.uniform2f(u.uRes, w, h);
    gl.uniform3fv(u.uMoon, H.moon); gl.uniform3f(u.uPlayer, player.x, 0, player.z); gl.uniform3fv(u.uPower, power);
    gl.uniform3fv(u.uLight, H.lights.flat()); gl.uniform3f(u.uBack, 0, wet, reduced ? 0 : raining ? 1 : 0.5);
    if (kind !== undefined) gl.uniform2f(u.uKind, kind, 0);
    return u;
  };
  gl.viewport(0, 0, w, h);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.bindVertexArray(empty);
  use(progs.world); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(blades.vao); use(progs.blade); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, blades.n);
  gl.bindVertexArray(empty);
  const u = use(progs.hero), g = hero.grid, hhU = HERO_HEIGHT * H.cos, wU = (hhU * g.cols * hero.view.cellW) / (g.rows * hero.view.cellH), foot = 1 - (hero.file.origin?.[1] ?? g.rows) / g.rows;
  gl.uniform4f(u.uBox, -wU / 2, -foot * hhU, wU, hhU); gl.uniform3fv(u.uGlow, heroGlow(power));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  use(progs.fire, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 170);
  use(progs.fire, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 3);
  if (raining && !reduced) {
    const area = clamp((w / ppu) * zoom, 60, 420);
    use(progs.rain, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(area * 2.1));
    use(progs.rain, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(area * 9));
    gl.bindVertexArray(dripVao); use(progs.drip); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, H.drips.length);
  }
  gl.bindVertexArray(null);
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  time += dt; update(dt); resize(); render();
}

const KEYS = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd', w: 'w', a: 'a', s: 's', d: 'd' };
addEventListener('keydown', (e) => { const k = KEYS[e.key.toLowerCase()]; if (k && !e.ctrlKey && !e.metaKey) { e.preventDefault(); keys.add(k); } if (e.key === '+' || e.key === '=') targetZoom -= 1.5; if (e.key === '-') targetZoom += 1.5; });
addEventListener('keyup', (e) => keys.delete(KEYS[e.key.toLowerCase()]));
addEventListener('blur', () => keys.clear());
stage.addEventListener('wheel', (e) => { e.preventDefault(); targetZoom = clamp(targetZoom + Math.sign(e.deltaY) * 0.9, ZOOM.min, ZOOM.max); }, { passive: false });
stage.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect(), k = canvas.width / r.width;
  const v = cam[1] + (r.height / 2 - (e.clientY - r.top)) * k / ppu;
  destination = { x: cam[0] + ((e.clientX - r.left - r.width / 2) * k) / ppu, z: -v / world.header.sin }; stuck = 0;
});
$('rain').addEventListener('click', () => { raining = !raining; $('rain').setAttribute('aria-pressed', String(raining)); });
$('in').addEventListener('click', () => (targetZoom -= 2)); $('out').addEventListener('click', () => (targetZoom += 2));

async function start() {
  if (!gl) throw new Error('This world needs WebGL 2, which this browser does not offer.');
  const [res] = await Promise.all([fetch(new URL('./gate.world', import.meta.url)), document.fonts.load('700 40px "JetBrains Mono"')]);
  if (!res.ok) throw new Error('gate.world is missing.');
  world = unpackWorld(new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  const { width, height, drips } = world.header;
  texture(0, width, height, world.a); texture(1, width, height, world.b);
  buildAtlas(); await loadHero();
  progs = { world: program(SH.FULL_VERT, SH.WORLD_FRAG), blade: program(SH.BLADE_VERT, SH.BLADE_FRAG), hero: program(SH.HERO_VERT, SH.HERO_FRAG), fire: program(SH.FIRE_VERT, SH.FIRE_FRAG), rain: program(SH.RAIN_VERT, SH.RAIN_FRAG), drip: program(SH.DRIP_VERT, SH.DRIP_FRAG) };
  blades = growBlades(150000);
  empty = gl.createVertexArray(); dripVao = gl.createVertexArray(); gl.bindVertexArray(dripVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(drips.flat()), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  $('loading').hidden = true;
  window.__gate = { player, follow, get zoom() { return zoom; }, set zoom(v) { zoom = targetZoom = v; }, get moving() { return moving; }, get place() { return $('place').classList.contains('on') ? $('place').textContent : null; }, blades: blades.n, error: () => gl.getError() };
  requestAnimationFrame((t) => { last = t; frame(t); });
}
start().catch((e) => { $('loading').textContent = e.message; console.error(e); });
