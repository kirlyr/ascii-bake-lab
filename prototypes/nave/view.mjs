// Gambar contoh: ?file=near|far&u=&v=&h= (pusat dan tinggi layar dalam unit).
import '@fontsource/jetbrains-mono/700.css';
import { drawHall } from './draw.ts';
import { composeLayers, unpackLayer } from '../gate/layers.mjs';
import { SETS } from '../gate/sets.mjs';
import { DYEABLE, lookFor } from '/src/shared/materials.ts';
const q = new URLSearchParams(location.search), num = (k, d) => Number(q.get(k) ?? d);
const gz = async (u) => { const r = await fetch(u); if (!r.ok) throw Error(u); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };
const buf = await gz(`./nave-${q.get('file') ?? 'near'}.scene`), len = new DataView(buf.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))); let o = 4 + len;
const plane = ({ cols, rows }) => { const p = buf.subarray(o, (o += cols * rows)); for (let y = 0; y < rows; y++) for (let x = 1; x < cols; x++) p[y * cols + x] += p[y * cols + x - 1]; return p; };
const grids = head.grids.map((g) => ({ ...g, glyph: plane(g), r: plane(g), g: plane(g), b: plane(g), depth: plane(g), fill: plane(g) }));
await document.fonts.load('700 40px "JetBrains Mono"');
const c = document.getElementById('c'), W = innerWidth, H = innerHeight, s = H / num('h', 13), view = { scale: s, x: W / 2 - num('u', 0) * s, y: H / 2 + num('v', 0) * s };
drawHall(c, { head, grids }, view, W, H); const x = c.getContext('2d'), dpr = c.width / W; x.scale(dpr, dpr); c.style.width = W + 'px';
// Karakter dari item berlapis, diterangi warna lantai di sekitarnya.
const set = SETS[q.get('set') ?? 'site'], fig = composeLayers(await Promise.all(['body', ...Object.values(set.equip)].map(async (k) => unpackLayer(await gz(`../gate/layers/${k}.layer`))))), F = fig.header;
const look = lookFor(F.parts, { ...Object.fromEntries(Object.entries(set.dye).map(([p, k]) => [p, DYEABLE[p].palette[k]])), blade: set.blade }), hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const tint = F.parts.map((p) => { const k = look[p].colors, a = hex(k[Math.floor((k.length - 1) / 2)]), b = hex(k.at(-1)), t = a.map((v, i) => (v * 0.7 + b[i] * 0.3) ** 1.3 * 1.9), m = Math.max(1, 0.4 / Math.max(...t)); return t.map((v) => v * m); });
const [hu, hv] = head.hero, floor = grids[3], glow = [0, 0, 0]; let n = 0;
for (let y = 0; y < floor.rows; y++) for (let X = 0; X < floor.cols; X++) { const u = (X + floor.x0) * floor.w, v = (y + floor.y0) * floor.w * 1.62, i = y * floor.cols + X; if (floor.glyph[i] && Math.abs(u - hu) < 2.5 && Math.abs(v - hv) < 0.9) { glow[0] += floor.r[i]; glow[1] += floor.g[i]; glow[2] += floor.b[i]; n++; } }
const lit = glow.map((v) => (v / Math.max(n, 1) / 31) * 1.5), cw = num('cell', 0.03), ch = cw * 1.62, yaw = F.views.indexOf(num('yaw', 180)), f = F.clips.walk.start + yaw * F.clips.walk.count + 2, RAMP = [' .,:', '-~:c', 'co=v', 'xaoe', '%&aS', '8&%S', '#8B&', '@#M8'];
x.font = `700 ${ch * s * 0.92}px "JetBrains Mono"`; x.textAlign = 'center'; x.textBaseline = 'middle';
for (let v = F.box[1]; v < F.box[1] + F.box[3]; v += ch) for (let u = F.box[0]; u < F.box[0] + F.box[2]; u += cw) {
  const px = Math.floor(((u + cw / 2 - F.box[0]) / F.box[2]) * F.width), py = Math.floor(((v + ch / 2 - F.box[1]) / F.box[3]) * F.height), i = (f * F.width * F.height + py * F.width + px) * 4; if (px >= F.width || py >= F.height || !fig.data[i + 3]) continue;
  const d = fig.data, ao = (d[i] & 15) / 15, nx = d[i + 1] / 127.5 - 1, ny = d[i + 2] / 127.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), back = Math.max(0, 0.6 * ny + 0.9 * (1 - nz) ** 1.5 + 0.22), t = tint[d[i] >> 4];
  const rgb = t.map((k, a) => num('gain', 1) * k * ao * (0.28 + 0.2 * nz + lit[a] * 1.7 * back)), lum = rgb[0] * 0.3 + rgb[1] * 0.55 + rgb[2] * 0.15, lv = Math.min(1, Math.sqrt(lum * 1.7)), X = view.x + (hu + u + cw / 2) * s, Y = view.y - (hv + v + ch / 2) * s, m = Math.min(1 / Math.max(...rgb), 1.5);
  x.fillStyle = '#060506'; x.fillRect(X - (cw * s) / 2, Y - (ch * s) / 2, cw * s + 0.6, ch * s + 0.6);
  x.fillStyle = `rgb(${rgb.map((k) => Math.min(255, k * m * (0.35 + 0.65 * lv) * 255) | 0)})`; x.fillText(RAMP[Math.min(7, Math.floor(lv * 8))][(px + py * 3) & 3], X, Y);
}
window.__done = true;
