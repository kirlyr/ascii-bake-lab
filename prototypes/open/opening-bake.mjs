// Salin adegan memuat dari dunia asli ke opening/*.mesh: node prototypes/open/opening-bake.mjs. Jalankan lagi kalau Rainhold, cahaya, atau SHOT berubah. Butuh playwright dan dev server.
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { mkdir, writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright'), base = process.env.URL ?? 'http://127.0.0.1:5201', dir = new URL('./opening/', import.meta.url), W = 2560, H = 1080;
await mkdir(dir, { recursive: true }); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const files = []; await Promise.all(['dawn', 'day', 'dusk', 'night'].map(async (hour) => {
  const page = await browser.newPage({ viewport: { width: W, height: H } }); await page.goto(`${base}/prototypes/open/?map=rainhold&hour=${hour}`); await page.waitForFunction(() => window.__open?.ready, null, { timeout: 90000 });
  const { head, px, over } = await page.evaluate(async () => {
    const o = window.__open, { SHOT, eyeOf } = await import('/prototypes/open/opening.mjs'), { player: p, view: v } = o; o.halt(); o.creatures.draw = () => {}; const eye = eyeOf(p, v.yaw); v.shot = { k: 1, pitch: SHOT.pitch, eye }; p.x += Math.sin(v.yaw) * -6; p.z += Math.cos(v.yaw) * 6; 
    // Hujan, percikan, dan api digambar opening.mjs sendiri, jadi jangan ikut tersalin.
    const G = WebGL2RenderingContext.prototype, { useProgram, drawArraysInstanced } = G, lively = new Map(); let skip = false;
    G.useProgram = function (q) { if (q && !lively.has(q)) lively.set(q, /uKind|i=floor\(t\),w=/.test(this.getAttachedShaders(q).map((s) => this.getShaderSource(s)).join(''))); skip = lively.get(q); return useProgram.call(this, q); };
    G.drawArraysInstanced = function (...q) { if (!skip) drawArraysInstanced.apply(this, q); };
    const view = document.querySelector('#view'), copy = () => { const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = view.width; c.height = view.height; for (let i = 0; i < 12; i++) o.draw(); x.drawImage(view, 0, 0); return { c, x, d: x.getImageData(0, 0, c.width, c.height) }; };
    const full = copy(); o.meadow.show = false; const bare = copy();
    const l = o.letters(), n = l.cols * l.rows, px = [], { f, r, u, tx, ty } = v.axes, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], [w, h] = o.size, fl = h / 2 / ty;
    for (const [a, c] of [[l.glyph, 0], [l.glyph, 1], [l.glyph, 2], [l.ink, 0], [l.ink, 1], [l.ink, 2]]) for (let i = 0; i < n; i++) { const q = a[i * 4 + c]; px.push(a === l.ink ? q & 0xf8 : c === 2 ? Math.round(q / 12) * 12 : q); }
    const fires = [...o.pieces.values()].flatMap((q) => q.fires).map((q) => { const e = q.slice(0, 3).map((c, i) => c - eye[i]), d = dot(e, f), far = Math.hypot(...e), seen = d > 1 && far < 200 && o.body.reach(eye, e.map((c) => c / far), far) > far - 3.5; return seen && [dot(e, r) / d * fl / h, dot(e, u) / d * fl / h, fl / d / h, q[3]].map((c) => +c.toFixed(4)); }).filter((q) => q && Math.abs(q[0]) < 1.3 && Math.abs(q[1]) < 0.6);
    // Rumput, pohon, dan tanah baru bukan huruf di kotaknya: kotak yang berubah karenanya disimpan sebagai gambar.
    const { at: [fx, fy], cell: [bw, bh] } = o.grid, W = full.c.width, H = full.c.height, sum = new Float32Array(n), box = (x, y) => Math.min(l.rows - 1, Math.floor((H - 1 - y + 0.5 + fy) / bh)) * l.cols + Math.min(l.cols - 1, Math.floor((x + 0.5 + fx) / bw));
    for (let i = 0; i < W * H; i++) sum[box(i % W, Math.floor(i / W))] += Math.abs(full.d.data[i * 4] - bare.d.data[i * 4]) + Math.abs(full.d.data[i * 4 + 1] - bare.d.data[i * 4 + 1]) + Math.abs(full.d.data[i * 4 + 2] - bare.d.data[i * 4 + 2]);
    for (let i = 0; i < W * H; i++) if (sum[box(i % W, Math.floor(i / W))] < 9 * bw * bh) full.d.data[i * 4 + 3] = 0;
    full.x.putImageData(full.d, 0, 0); const over = full.c.toDataURL('image/webp', 0.6).split(',')[1];
    return { over, head: { cols: l.cols, rows: l.rows, w, h, ...o.grid, pen: o.pen, rain: 1, fires, cam: { f, r, up: u, eye, tan: ty } }, px };
  }), paint = Buffer.from(over, 'base64');
  const text = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(text.length); const out = gzipSync(Buffer.concat([len, text, Buffer.from(px), paint]), { level: 9 }); files.push([hour, out]); console.log(hour, `${Math.round(out.length / 1024)} KB`, `gambar ${Math.round(paint.length / 1024)} KB`, `${head.cols}×${head.rows}`, `${head.fires.length} api`, 'pena', head.pen);
})); await browser.close(); for (const [hour, out] of files) await writeFile(new URL(`${hour}.mesh`, dir), out); // terakhir: menulis berkas memuat ulang halaman di dev server
