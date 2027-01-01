// Apakah gambar kecil tetap bergerak selama shader besar disusun? Empat cara mengirim, diukur lewat jarak antar frame.
import { shaders, SX, SY } from './shaders.mjs';
import { AREAS, FADE, KIN, LINKS, MAIN } from './world.mjs';
import { effectShaders } from './wardrobe.mjs';
import { creatureShaders } from './creatures.mjs';
const MAPS = import.meta.glob('./maps/*.map.mjs'), out = document.getElementById('out'), wait = (ms) => new Promise((f) => setTimeout(f, ms));
const links = await Promise.all(Object.entries(LINKS).map(async ([name, l]) => ({ ...l, to: AREAS[l.to].id, map: MAPS[`./maps/${name}.map.mjs`] ? (await MAPS[`./maps/${name}.map.mjs`]()).default : null })));
const S = shaders({ areas: [...MAIN, ...KIN], fade: FADE, links }), F = S.FULL_VERT;
const all = { cell: [F, S.CELL_FRAG], screen: [F, S.SCREEN_FRAG], depth: [S.DEPTH_VERT, S.DEPTH_FRAG], haze: [F, S.HAZE_FRAG], sky: [F, S.SKY_FRAG], rose: [F, S.ROSE_FRAG], hero: [S.HERO_VERT, S.HERO_FRAG], mote: [S.MOTE_VERT, S.MOTE_FRAG], splash: [S.SPLASH_VERT, S.MOTE_FRAG], effect: effectShaders(SX, SY), creature: creatureShaders(S), plain: [F, S.PLAIN_FRAG], grass0: [S.grassVert(0), S.GRASS_FRAG], grass1: [S.grassVert(1), S.GRASS_FRAG], glass: [S.MESH_VERT, S.GLASS_FRAG], mesh0: [S.MESH_VERT, S.meshFrag(0)], mesh1: [S.MESH_VERT, S.meshFrag(1)] };
let salt = Math.floor(Math.random() * 1e6); const fresh = (s) => s.replace('precision highp float;', `precision highp float;const float SALT${++salt}=${salt}.;`);
// Gambar kecil yang harus tetap bergerak: hujan huruf di canvas 2D.
const c = document.getElementById('c').getContext('2d'), gaps = []; let last = performance.now(), watching = true;
(function draw(t) { const now = performance.now(); gaps.push([now, now - last]); last = now; c.fillStyle = '#0b0c10'; c.fillRect(0, 0, 480, 240); c.fillStyle = '#8fb0d8'; c.font = '12px monospace'; for (let i = 0; i < 150; i++) c.fillText('|', (i * 97) % 480, (i * 53 + now * 0.3) % 240); if (watching) requestAnimationFrame(draw); })();
const gl = document.createElement('canvas').getContext('webgl2'), ext = gl.getExtension('KHR_parallel_shader_compile'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
const lines = [`${gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}, parallel: ${!!ext}, cores: ${navigator.hardwareConcurrency}`], say = (t) => { lines.push(t); out.textContent = lines.join('\n'); };
const send = ([vs, fs]) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, fresh(src)); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); gl.flush(); return p; };
const done = async (p, name) => { while (ext && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await wait(16); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) say(`${name}: FAILED ${gl.getProgramInfoLog(p)}`); gl.deleteProgram(p); };
const ways = {
  'all at once': async (L) => { await Promise.all(L.map(([k, s]) => done(send(s), k))); },
  'one by one': async (L) => { for (const [k, s] of L) { const t = performance.now(); await done(send(s), k); await wait(40); worst.push([k, Math.round(performance.now() - t)]); } },
  'two at a time': async (L) => { const q = [...L]; await Promise.all([0, 1].map(async () => { for (let x; (x = q.shift());) { await done(send(x[1]), x[0]); await wait(40); } })); },
};
let worst = [];
// Yang dikerjakan halaman dunia di context yang sama selama shader disusun. Salah satunya diduga membuat layar berhenti.
const busy = { buffers: false, textures: false }, junk = new Uint8Array(150 * 186 * 4 * 24); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 150, 186, 24); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
setInterval(() => { if (busy.buffers) gl.bufferData(gl.ARRAY_BUFFER, junk.subarray(0, 400000), gl.STATIC_DRAW); if (busy.textures) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 150, 186, 24, gl.RGBA, gl.UNSIGNED_BYTE, junk); }, 50);
gl.canvas.style.cssText = 'position:fixed;right:0;bottom:0;width:480px;visibility:hidden'; const attach = () => { document.body.append(gl.canvas); gl.canvas.style.visibility = 'visible'; };
const company = { alone: () => {}, 'uploading buffers': () => { busy.buffers = true; }, 'uploading textures': () => { busy.buffers = false; busy.textures = true; }, 'canvas on the page': () => { busy.textures = false; attach(); }, 'all three': () => { busy.buffers = busy.textures = true; } };
const compare = new URLSearchParams(location.search).has('ways'); // ?ways = bandingkan cara mengirim
for (const name of compare ? ['all at once', 'one by one', 'two at a time', 'all at once', 'one by one', 'two at a time'] : Object.keys(company)) {
  await wait(1500); if (!compare) company[name](); worst = []; const t0 = performance.now(); await ways[compare ? name : 'all at once'](Object.entries(all)); await wait(200); const t1 = performance.now(), mine = gaps.filter(([t]) => t > t0 && t <= t1).map((g) => g[1]), long = mine.filter((g) => g > 100).sort((a, b) => b - a);
  say(`${name}: total ${Math.round(t1 - t0 - 200)} ms, frames ${mine.length}, longest stop ${Math.round(Math.max(...mine))} ms, stopped in all ${Math.round(long.reduce((a, b) => a + b, 0))} ms, stops over 100 ms: ${long.slice(0, 8).map(Math.round).join(' ')}${worst.length ? '\n    ' + worst.map((w) => w.join(' ')).join(', ') : ''}`);
}
say('done'); watching = false; window.__done = true;
