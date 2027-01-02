// Tokoh dari Tavern: baca susunan pengunjung, unduh hanya item yang dipakai (wear/*.layer), tumpuk, lalu nyalakan rune dan aura.
import { activeLayers, defaultEquipment } from '/src/shared/compose.ts';
import { BLADE_MATERIALS, DYEABLE, lookFor } from '/src/shared/materials.ts';
import { AURAS, RUNES } from '/src/shared/runes.ts';
import { SETS } from '../gate/sets.mjs';
import { grab } from './fetching.mjs';
import MALE from './wear/items.json';
import FEMALE from './wear/female/items.json';

const FILES = import.meta.glob('./wear/**/*.layer', { query: '?url', import: 'default', eager: true });
const ROW = { skin: 9, hair: 10, leather: 9, hilt: 9, wood: 2, cloth: 3, cloak: 3, wool: 3, linen: 3, feather: 8, plume: 8, gem: 5, armor: 5, helmet: 5, trim: 5, blade: 5, shield: 2 };
const LEVEL = { 1: { rate: 0.5, spread: 1, life: 1, big: 0.03 }, 2: { rate: 1, spread: 1.3, life: 1.25, big: 0.1 }, 3: { rate: 1.7, spread: 1.7, life: 1.5, big: 0.18 } };
const GLYPHS = [...new Set([...Object.values(RUNES), ...Object.values(AURAS)].flatMap((d) => [...d.glyphs]))];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), record = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Isi tautan Share Loadout dari Tavern (alamat lengkap atau v1.… saja), atau null. */
export function fromLink(text) {
  const token = /(?:^|loadout=)(v1\.[\w-]+)/.exec(text ?? '')?.[1]; if (!token || token.length > 4096) return null;
  try { const v = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.slice(3).replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)))); return v && typeof v === 'object' ? v : null; } catch { return null; }
}
/** Susunan tersimpan: tautan Share Loadout (?loadout=v1.…), lalu pilihan Tavern di browser ini, lalu bawaan situs. */
export function savedLoadout() {
  const linked = fromLink(new URLSearchParams(location.search).get('loadout')); if (linked) return linked;
  try { const v = JSON.parse(localStorage.getItem('ascii-hero-loadout')); if (v && typeof v === 'object') return record(v); } catch { /* penyimpanan diblokir atau rusak */ }
  return SETS.site;
}
/** Isi susunan bisa berasal dari tautan orang lain, jadi hanya nilai yang ada di katalog yang dipakai. */
function resolve(saved) {
  const female = saved.avatar === 'female', file = female ? FEMALE : MALE, equip = defaultEquipment(file), dye = Object.fromEntries(Object.entries(DYEABLE).map(([p, d]) => [p, d.initial])), auras = {}, levels = {};
  for (const [slot, k] of Object.entries(record(saved.equip))) if (Object.hasOwn(equip, slot) && (k === null || (has(file.layers, k) && file.layers[k].slot === slot))) equip[slot] = k;
  for (const [p, k] of Object.entries(record(saved.dye))) if (has(DYEABLE, p) && has(DYEABLE[p].palette, k)) dye[p] = k;
  for (const [slot, k] of Object.entries(record(saved.auras))) if (Object.hasOwn(equip, slot) && has(AURAS, k)) auras[slot] = k;
  for (const [k, v] of Object.entries(record(saved.levels))) if ([1, 2, 3].includes(v)) levels[k] = v;
  return { female, file, equip, dye, auras, levels, blade: BLADE_MATERIALS.includes(saved.blade) ? saved.blade : 'iron', rune: has(RUNES, saved.rune) ? saved.rune : null };
}
function run(job) {
  return new Promise((done, fail) => {
    const here = () => import('./wardrobe-compose.mjs').then((m) => m.compose(job)).then(done, fail);
    let worker; try { worker = new Worker(new URL('./wardrobe-worker.mjs', import.meta.url), { type: 'module' }); } catch { return here(); }
    worker.onmessage = ({ data }) => { worker.terminate(); if (data) done(data); else here(); };
    worker.onerror = () => { worker.terminate(); here(); };
    worker.postMessage(job);
  });
}
/** Muat tokoh ke unit tekstur 1. Kalau item gagal diunduh, coba susunan bawaan situs. */
export async function loadWorn(gl, saved = savedLoadout(), opening = false) {
  try { return await dress(gl, resolve(saved), opening); } catch (e) { if (saved === SETS.site) throw e; console.error(e); return dress(gl, resolve(SETS.site), opening); }
}
/** Satu tumpukan gerakan jadi satu tekstur. Dikirim ke GPU sedikit demi sedikit, supaya gambar tidak tersendat. */
async function sheetOf(gl, { header, data, spots }) {
  const { width: w, height: h, frames } = header, tex = gl.createTexture(), some = 24, hold = () => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); };
  hold(); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, frames); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST);
  for (let f = 0; f < frames; f += some) { const n = Math.min(some, frames - f); hold(); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, f, w, h, n, gl.RGBA, gl.UNSIGNED_BYTE, data, f * w * h * 4); await new Promise((k) => setTimeout(k, 16)); }
  return { header, tex, spots };
}
const INSTEAD = { run: 'walk', jump: 'idle', tired: 'idle', climb: 'jump', sit: 'jump', ridewalk: 'sit', ridetrot: 'sit', ridefast: 'sit' }; // dipakai selama gerakan aslinya masih diunduh
async function dress(gl, lo, opening) {
  const { file } = lo, keys = activeLayers(file, lo.equip), effects = [], weapon = lo.equip.weapon;
  const add = (def, key, level, only, edge, rate, lift) => effects.push({ def, lv: LEVEL[level ?? 2], rate, lift, carry: 0, job: { layer: keys.indexOf(key), only: only ?? null, edge } });
  if (lo.rune && keys.includes(weapon)) add(RUNES[lo.rune], weapon, lo.levels.rune, file.layers[weapon].fx ?? ['blade'], false, 1.5, 0.06);
  for (const [slot, aura] of Object.entries(lo.auras)) { const k = lo.equip[slot]; if (keys.includes(k)) add(AURAS[aura], k, lo.levels[slot], file.layers[k].fx, true, 0.55, 0.03); }
  const urls = keys.map((k) => FILES[`./wear/${lo.female ? 'female/' : ''}${k}.layer`]), stack = async (list) => { const files = await Promise.all(list.map(async (u) => (await grab(u)).buffer)); return sheetOf(gl, await run({ files, effects: effects.map((e) => e.job) })); };
  // Langkah pembuka (stride-clip.mjs) hanya diunduh saat dunia dibuka. Gagal = dunia dibuka tanpa adegan itu.
  const [first, entrance] = await Promise.all([stack(urls), opening ? stack(keys.map((k) => FILES[`./wear/${lo.female ? 'female/' : ''}enter/${k}.enter.layer`])).catch((e) => console.warn(`No entrance: ${e.message}`)) : null]), sheets = [first], { parts, rest } = sheets[0].header; let gone = false;
  const look = lookFor(parts, { ...Object.fromEntries(Object.entries(lo.dye).map(([p, k]) => [p, DYEABLE[p].palette[k]])), blade: lo.blade }), tint = new Float32Array(48), row = new Float32Array(16);
  parts.forEach((p, i) => { const c = look[p].colors, a = hex(c[Math.floor((c.length - 1) / 2)]), b = hex(c.at(-1)), q = a.map((v, k) => (v * 0.72 + b[k] * 0.28) ** 1.35 * 1.9), lift = Math.max(1, 0.34 / Math.max(...q)); tint.set(q.map((v) => v * lift), i * 3); row[i] = ROW[p] ?? 5; }); // kain hitam tetap terbaca di malam hari
  const pick = (gait) => { const sheet = sheets.find((q) => q.header.clips[gait]); return sheet ? { sheet, clip: sheet.header.clips[gait], as: gait } : pick(INSTEAD[gait]); };
  /** Gerak menunggang (run-clip.mjs, addRide), diunduh paling akhir. Gagal = dicoba lagi; roh menunggu sampai ini siap (ride.mjs). */
  const saddle = async () => { for (let wait = 4000; !gone && !sheets.some((q) => q.header.clips.sit); wait = Math.min(60000, wait * 2)) { try { const more = await stack(keys.map((k) => FILES[`./wear/${lo.female ? 'female/' : ''}ride/${k}.ride.layer`])); if (gone) gl.deleteTexture(more.tex); else sheets.push(more); } catch (e) { console.warn(`The riding moves are still on their way: ${e.message}`); await new Promise((k) => setTimeout(k, wait)); } } };
  /** Unduh gerakan sisanya (kalau berkasnya dibelah saat dikemas, lihat split.mjs). Gagal = dicoba lagi; tokoh tetap berjalan dengan gerakan pengganti. */
  const finish = async () => { for (let wait = 4000; rest && !sheets.some((q) => q.header.clips.run) && !gone; wait = Math.min(60000, wait * 2)) { try { const more = await stack(urls.map((u) => u.replace(/\.\w+$/, '.more$&'))); if (gone) gl.deleteTexture(more.tex); else sheets.push(more); } catch (e) { console.warn(`Running and jumping are still on their way: ${e.message}`); await new Promise((k) => setTimeout(k, wait)); } } await saddle(); };
  return { tint, row, enter: entrance, ink: lo.rune ? hex(RUNES[lo.rune].colors[0]).map((v, i, c) => (v / Math.max(...c)) * 1.5) : null, get saddled() { return sheets.some((q) => q.header.clips.sit); }, glyphs: GLYPHS, effects, keys, pick, finish, dispose: () => { gone = true; if (entrance) gl.deleteTexture(entrance.tex); for (const q of sheets) gl.deleteTexture(q.tex); } };
}

// --- Rune dan aura: huruf yang lahir di piksel item, lalu melayang di dunia, jadi tertinggal di belakang saat tokoh berlari ---
/** sx, sy = titik contoh per sel layar (SX, SY di shaders.mjs). Dipasang lewat program(...effectShaders(SX, SY)). */
export const effectShaders = (sx, sy) => [`#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;
layout(location=0) in vec4 aAt;/* letak, besar */ layout(location=1) in vec4 aInk;/* warna, huruf */
uniform mat4 uVP;uniform vec3 uEye,uRight,uUp,uFwd,uHero;uniform vec4 uBox;uniform float uFrame,uRange;uniform sampler2DArray uFig;out vec2 vUv;flat out vec4 vInk;out float vD;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vec3 d=aAt.xyz-uHero;vUv=c;vInk=aInk;vD=length(aAt.xyz-uEye);
  // Di belakang badan atau item yang lebih dekat: tidak digambar.
  ivec3 z=textureSize(uFig,0);ivec2 p=ivec2(floor((vec2(dot(d,uRight),dot(d,uUp))-uBox.xy)/uBox.zw*vec2(z.xy)));float a=0.;if(p.x>=0&&p.y>=0&&p.x<z.x&&p.y<z.y)a=floor(texelFetch(uFig,ivec3(p,int(uFrame)),0).a*255.+.5);
  if(a>0.&&((a-1.)/253.*2.-1.)*uRange<dot(d,uFwd)-.06){gl_Position=vec4(2.,2.,2.,1.);return;}
  float s=aAt.w*min(1.,vD/length(uHero-uEye));/* yang tertinggal di dekat kamera tidak membesar */if(vD<1.5)s=0.;
  gl_Position=uVP*vec4(aAt.xyz+uRight*(c.x-.5)*s+uUp*(c.y-.5)*s*1.62,1.);}`,
`#version 300 es
precision highp float;precision highp int;uniform sampler2D uAtlas;uniform highp usampler2D uG;vec4 open4(uint v){return vec4(uvec4(v,v>>8,v>>16,v>>24)&255u)/255.;}uniform vec4 uView;in vec2 vUv;flat in vec4 vInk;in float vD;out vec4 o;
float dec(vec2 v){return exp2((floor(v.x*255.+.5)*256.+floor(v.y*255.+.5))/65535.*log2(421.))-1.;}/* sama dengan dec() di shaders.mjs */
void main(){ivec2 g=ivec2((gl_FragCoord.xy+uView.xy)/uView.zw*vec2(${sx}.,${sy}.));if(dec(open4(texelFetch(uG,g,0).g).ba)<vD-1.1)discard;float k=texture(uAtlas,vec2(vInk.a+vUv.x,13.-vUv.y)/vec2(32.,16.)).r;o=vec4(vInk.rgb*k,k*.6);}`];

const MAX = 700, CELL = 0.045;
export function mountEffects(gl) {
  const data = new Float32Array(MAX * 8), vao = gl.createVertexArray(), buf = gl.createBuffer(); let list = [], last = 0, was = null;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  /** u = uniform program efek (uniform umum sudah terisi), letter = besar huruf tokoh saat ini. Dipanggil setelah tokoh digambar, blending masih menyala. */
  return function draw(u, { hero, sheet, frame, at, axes: { r, f, u: up }, time, letter }) {
    const dt = Math.min(0.05, Math.max(0, time - last)), { header: { width: w, height: h, box, range }, spots } = sheet, size = Math.max(CELL, letter * 1.25), drift = at.map((v, i) => (was && dt && Math.abs(v - was[i]) < 1 ? ((v - was[i]) / dt) * 0.55 : 0)); last = time; was = at; // ikut sebagian laju tokoh
    for (const p of list) { p.age += dt; for (let i = 0; i < 3; i++) p.at[i] += p.v[i] * dt; }
    list = list.filter((p) => p.age < p.life);
    for (const [i, e] of hero.effects.entries()) {
      const own = spots[i], n = own.count[frame], most = own.at.length / 3 / own.count.length; if (!n) continue;
      e.carry = Math.min(e.carry + e.def.rate * e.rate * e.lv.rate * dt * (CELL / size), 20); // jauh = huruf lebih besar, jadi lebih sedikit
      for (; e.carry >= 1 && list.length < MAX; e.carry--) {
        const o = (frame * most + Math.floor(Math.random() * n)) * 3, [px, py, pz] = own.at.subarray(o, o + 3), x = box[0] + ((px + Math.random()) / w) * box[2], y = box[1] + ((py + Math.random()) / h) * box[3], z = (((pz - 1) / 253) * 2 - 1) * range - e.lift, j = e.def.jitter * e.lv.spread * CELL, side = (Math.random() * 2 - 1) * j;
        list.push({ at: [0, 1, 2].map((i) => at[i] + r[i] * x + up[i] * y + f[i] * z), v: [drift[0] + r[0] * side, -e.def.vel[1] * CELL + (Math.random() * 2 - 1) * j, drift[2] + r[2] * side], age: 0, life: (e.def.life[0] + Math.random() * (e.def.life[1] - e.def.life[0])) * e.lv.life, big: Math.random() < e.lv.big ? 2 : 1, def: e.def });
      }
    }
    if (!list.length) return;
    list.forEach((p, i) => { const k = p.age / p.life, { glyphs: g, colors: c } = p.def, t = k * (c.length - 1), s = Math.floor(t), a = hex(c[s]), b = hex(c[Math.min(c.length - 1, s + 1)]); data.set([...p.at, size * p.big, ...a.map((v, q) => (v + (b[q] - v) * (t - s)) * 1.15), GLYPHS.indexOf(g[Math.min(g.length - 1, Math.floor(k * g.length))])], i * 8); });
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, list.length * 8);
    gl.uniform4fv(u.uBox, box); gl.uniform1f(u.uFrame, frame); gl.uniform1f(u.uRange, range);
    gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length); gl.bindVertexArray(null);
  };
}
