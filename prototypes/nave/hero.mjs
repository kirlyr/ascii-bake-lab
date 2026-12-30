// Tokoh di aula: susunan item (../gate/layers) + partikel rune. Versi ringkas dari ../gate/main.mjs; portfolio punya versi lengkapnya.
import { composeLayers, unpackLayer } from '../gate/layers.mjs';
import { SETS } from '../gate/sets.mjs';
import { DYEABLE, lookFor } from '/src/shared/materials.ts';
import { RUNES } from '/src/shared/runes.ts';

const SET = SETS.site, FX = ['blade']; // rune flail keluar dari rantai dan bola
const ROW = { skin: 9, hair: 10, leather: 9, hilt: 9, wood: 2, cloth: 3, cloak: 3, wool: 3, linen: 3, feather: 8, plume: 8, gem: 5, armor: 5, helmet: 5, trim: 5, blade: 5, shield: 2 };
const CELL = 0.045, MAX = 400;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const FILES = Object.fromEntries(['body', ...Object.values(SET.equip)].map((k) => [k, new URL(`../gate/layers/${k}.layer`, import.meta.url)]));

export async function loadHero(gl, gunzip) {
  const keys = Object.keys(FILES), { header, data, owner } = composeLayers(await Promise.all(keys.map(async (k) => unpackLayer(await gunzip(FILES[k])))));
  const { width: w, height: h, box, range, parts } = header, tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, w, h, header.frames, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST);
  const look = lookFor(parts, { ...Object.fromEntries(Object.entries(SET.dye).map(([p, k]) => [p, DYEABLE[p].palette[k]])), blade: SET.blade }), tint = new Float32Array(48), row = new Float32Array(16);
  parts.forEach((p, i) => {
    const c = look[p].colors, a = hex(c[Math.floor((c.length - 1) / 2)]), b = hex(c.at(-1)), t = a.map((v, k) => (v * 0.72 + b[k] * 0.28) ** 1.35 * 1.9), lift = Math.max(1, 0.34 / Math.max(...t));
    tint.set(t.map((v) => v * lift), i * 3); row[i] = ROW[p] ?? 5;
  });
  const at = keys.indexOf(SET.equip.weapon), ids = new Set(FX.map((p) => parts.indexOf(p))), cache = new Map();
  const spots = (f) => {
    if (!cache.has(f)) { const l = [], o = f * w * h; for (let i = 0; i < w * h; i++) if (data[(o + i) * 4 + 3] && owner[o + i] === at && ids.has(data[(o + i) * 4] >> 4)) l.push(i); cache.set(f, l); }
    return cache.get(f);
  };
  const def = RUNES[SET.rune], fig = { header, tint, row, blade: parts.indexOf('blade'), glyphs: [...def.glyphs], glow: hex(def.glow).map((v) => v ** 1.4 * 1.5), center: null, source: { header, data, spots, tint }, list: [], floats: new Float32Array(MAX * 8) };
  let carry = 0;
  fig.frame = (yaw, walking, time) => { const c = header.clips[walking ? 'walk' : 'idle'], v = header.views.indexOf(((Math.round(yaw / 45) * 45) % 360 + 360) % 360); return c.start + v * c.count + (Math.floor(time * c.fps * (walking ? 1.05 : 1)) % c.count); };
  /** Partikel lahir di piksel senjata pada frame yang tampil, posisi dalam satuan peta. */
  fig.motes = (dt, f, [fu, fv], foot, still) => {
    fig.list = fig.list.filter((p) => ((p.age += dt), (p.x += p.vx * dt), (p.y += p.vy * dt), p.age < p.life));
    const list = spots(f), locate = (i, r) => [box[0] + (((i % w) + r()) / w) * box[2], box[1] + ((Math.floor(i / w) + r()) / h) * box[3], (((data[(f * w * h + i) * 4 + 3] - 1) / 253) * 2 - 1) * range];
    fig.center = null; if (!list.length) return;
    fig.center = [0, 0, 0]; for (let k = 0; k < 12; k++) locate(list[Math.floor(((k + 0.5) / 12) * list.length)], () => 0.5).forEach((v, a) => (fig.center[a] += v / 12));
    if (still) return;
    for (carry = Math.min(carry + def.rate * 1.5 * dt, 20); carry >= 1 && fig.list.length < MAX; carry--) {
      const [x, y, z] = locate(list[Math.floor(Math.random() * list.length)], Math.random), j = def.jitter * 1.3 * CELL;
      fig.list.push({ x: fu + x, y: fv + y, d: foot + z - 0.06, vx: (Math.random() * 2 - 1) * j, vy: -def.vel[1] * CELL + (Math.random() * 2 - 1) * j, age: 0, life: (def.life[0] + Math.random() * (def.life[1] - def.life[0])) * 1.25, size: CELL * (Math.random() < 0.1 ? 2 : 1) });
    }
  };
  fig.fill = (near, far, size) => fig.list.forEach((p, i) => {
    const k = p.age / p.life, t = k * (def.colors.length - 1), a = hex(def.colors[Math.floor(t)]), b = hex(def.colors[Math.min(def.colors.length - 1, Math.floor(t) + 1)]), m = t % 1;
    fig.floats.set([p.x, p.y, (p.d - near) / (far - near), p.size * size, ...a.map((v, c) => (v + (b[c] - v) * m) * 1.15), Math.min(fig.glyphs.length - 1, Math.floor(k * fig.glyphs.length))], i * 8);
  });
  return fig;
}
