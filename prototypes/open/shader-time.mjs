// Ukur lama kompilasi tiap shader di kartu grafis sungguhan (buka shader-time.html di profil Chrome baru). Hasil: teks di halaman dan window.__times.
import { shaders, SX, SY } from './shaders.mjs';
import { AREAS, FADE, KIN, LINKS, MAIN } from './world.mjs';
import { effectShaders } from './wardrobe.mjs';
const MAPS = import.meta.glob('./maps/*.map.mjs'), out = document.getElementById('out'), gl = document.createElement('canvas').getContext('webgl2');
const links = await Promise.all(Object.entries(LINKS).map(async ([name, l]) => ({ ...l, to: AREAS[l.to].id, map: MAPS[`./maps/${name}.map.mjs`] ? (await MAPS[`./maps/${name}.map.mjs`]()).default : null })));
const S = shaders({ areas: [...MAIN, ...KIN], fade: FADE, links }), ext = gl.getExtension('KHR_parallel_shader_compile'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
const lines = [`${gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}, parallel: ${!!ext}, cores: ${navigator.hardwareConcurrency}`], times = (window.__times = {}), say = (t) => { lines.push(t); out.textContent = lines.join('\n'); };
let salt = Math.floor(Math.random() * 1e6); const fresh = (s) => s.replace('precision highp float;', `precision highp float;const float SALT${++salt}=${salt}.;`); // nama baru: hasil lama di cache tidak terpakai
const start = (vs, fs) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, fresh(src)); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
const done = async (p) => { while (ext && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise((f) => setTimeout(f, 10)); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([...gl.getAttachedShaders(p)].map((s) => gl.getShaderInfoLog(s)).join('').slice(0, 300) + gl.getProgramInfoLog(p)); gl.deleteProgram(p); };
const time = async (name, ...list) => { const t = performance.now(); try { await Promise.all(list.map(([v, f]) => done(start(v, f)))); times[name] = Math.round(performance.now() - t); } catch (e) { times[name] = `error ${e.message}`; } say(`${name}: ${times[name]}${typeof times[name] === 'number' ? ' ms' : ''}`); };
/** Kosongkan isi satu fungsi, untuk melihat berapa lama bagian itu sendiri. */
const hollow = (src, head, body = '') => { const at = src.indexOf(head); if (at < 0) throw new Error(`missing ${head}`); let i = src.indexOf('{', at), n = 0; const from = i; do { if (src[i] === '{') n++; else if (src[i] === '}') n--; i++; } while (n); return src.slice(0, from) + `{${body}}` + src.slice(i); };
const all = { mesh0: [S.MESH_VERT, S.meshFrag(0)], grass0: [S.grassVert(0), S.GRASS_FRAG], glass: [S.MESH_VERT, S.GLASS_FRAG], haze: [S.FULL_VERT, S.HAZE_FRAG], sky: [S.FULL_VERT, S.SKY_FRAG], cell: [S.FULL_VERT, S.CELL_FRAG], hero: [S.HERO_VERT, S.HERO_FRAG], mote: [S.MOTE_VERT, S.MOTE_FRAG], splash: [S.SPLASH_VERT, S.MOTE_FRAG], rose: [S.FULL_VERT, S.ROSE_FRAG] };
await time('needed first, all at once', ...Object.values(all)); for (const [k, v] of Object.entries(all)) await time(k, v);
for (const i of [1, 2, 3, 4]) { await time(`mesh${i}`, [S.MESH_VERT, S.meshFrag(i)]); await time(`grass${i}`, [S.grassVert(i), S.GRASS_FRAG]); }
const V = 'return vec3(0.);', none = (f, ...l) => l.reduce((s, [h, b]) => hollow(s, h, b), f), M = S.meshFrag(0), E = S.meshFrag(4);
for (const [k, f] of [['0, no ground layer', none(M, ['void lay('])], ['0, no roads', none(M, ['void roads('])], ['0, no soil', none(M, ['void soil('])], ['0, no light', none(M, ['vec3 light(', 'return vec3(1.);'])], ['0, no shadows', none(M, ['float moonlit(', 'return 1.;'], ['float sunlit(', 'return 1.;'])], ['0, no shaft', none(M, ['vec3 shaft(', V])], ['0, no haze', none(M, ['vec3 haze(', V])], ['4, no sky', none(E, ['vec3 sky(', V])]]) await time(`mesh${k}`, [S.MESH_VERT, f]);
say('done');
