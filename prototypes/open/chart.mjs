// Peta dunia dari huruf (tombol M, atau tombol Map). Peta mulai kosong dan terbuka di sekitar jejak tokoh; sisanya bekas tinta peta lama yang
// luntur. Bisa di-zoom out sampai seluruh dunia terlihat. Letak area, jalan, dan nama dibaca dari world.mjs, jejak dari explored.mjs.
import { AREAS, LIMIT, LINKS, ROADS, WHOLE, placeAt, rim } from './world.mjs';
import { HINTS, MARKS } from './chart-marks.mjs';
import { createCompass } from './compass.mjs';
import { SIGHT, openJournal } from './explored.mjs';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => vn(x, y) * 0.53 + vn(x * 2, y * 2) * 0.29 + vn(x * 4, y * 4) * 0.18;
/** Corak tanah tiap area: warna, huruf dari jarang ke rapat, dan warna tandanya di kompas. */
const LOOK = {
  nave: { color: [120, 108, 92], ramp: ' .,:;-=+', tint: '#d8c7a4' }, rainhold: { color: [66, 104, 97], ramp: '.,"\';:v"', tint: '#8fc0c4' }, reach: { color: [176, 138, 78], ramp: ' .-~=~=~', tint: '#e6bd78' },
  ember: { color: [124, 70, 54], ramp: ' .:,x*%#', tint: '#f08a4a' }, span: { color: [150, 168, 192], ramp: " .'^,:*^", tint: '#c9d8ee' }, still: { color: [140, 154, 186], ramp: " .'^,:*^", tint: '#d9b45c' },
};
const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const list = Object.entries(AREAS).map(([key, a]) => ({ key, title: a.map.title, x: a.at[0], z: a.at[1], r: a.map.edge, ...(LOOK[key] ?? LOOK.nave) }));
/** Dunia yang digambar di luar Vastholm: tengah dan setengah lebar/tingginya. Belum bisa didatangi. */
const WORLD = { x: 2600, z: -300, w: 20000, h: 12000 };
/** Petunjuk di peta lama: [gambar, x, z, lebar di dunia]. Hanya untuk tempat yang memang direncanakan, dan letaknya kira-kira. */
const RUMOURS = [['dragon', 10300, -3300, 2300], ['henge', 7900, 5300, 2900], ['chimneys', 1900, 3500, 2500]];
const CW = 4, CH = 7, SPARE = 16; // ukuran satu huruf, dan sel cadangan di tiap sisi untuk menggeser

const CSS = `
#atlas{position:fixed;inset:0;z-index:5;background:#0a0908;overflow:hidden;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}#atlas[hidden]{display:none}#atlas:focus{outline:none}
#atlas canvas{position:absolute;left:0;top:0;transform-origin:0 0}
#atlas h2{position:absolute;left:24px;top:18px;margin:0;font:600 26px/1.2 Cinzel,Georgia,serif;color:#ead9b5;text-shadow:0 0 8px #000,0 0 3px #000;pointer-events:none}
#atlas .foot{position:absolute;left:24px;bottom:20px;pointer-events:none}#atlas .foot p{margin:0;width:fit-content;color:#ead9b5;text-shadow:0 0 5px #000}#atlas .foot b{color:#d4a64a}#atlas .foot .spot{margin-top:8px;background:#120e0ae6;border:1px solid #4a3b2a;padding:7px 12px}
#atlas .bar{position:absolute;right:24px;top:20px;display:flex;border:1px solid #4a3b2a;background:#120e0ae6}
#atlas .wipe{position:absolute;right:24px;bottom:20px;border:1px solid #4a3b2a;background:#120e0ae6;color:#b0a083}#atlas .wipe.sure{color:#d8644c;border-color:#d8644c}
#atlas .rose{position:absolute;right:30px;top:84px;color:#d4a64a;text-align:center;white-space:pre;font:700 13px/1 "JetBrains Mono",monospace;text-shadow:0 0 6px #000;pointer-events:none}#atlas .rose b{font:600 18px/1.2 Cinzel,Georgia,serif}
#atlas .name,#atlas .way{position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none}
#atlas .name{padding:3px 10px 4px;border:1px solid #4a3b2a;background:#120e0aeb;color:#ead9b5;font:600 16px/1.3 Cinzel,Georgia,serif}#atlas .name.here{border-color:#d4a64a;color:#f2cf86}
#atlas .way{color:#cbbb98;font:700 12px/1.3 "JetBrains Mono",monospace;text-shadow:0 0 3px #000,0 0 3px #000,0 0 6px #000,0 0 6px #000}
#atlas .me{position:absolute;left:-22px;top:-22px;width:44px;height:44px;overflow:visible;pointer-events:none}#atlas .me .ring{transform-box:fill-box;transform-origin:center;animation:here 2s ease-out infinite}
@keyframes here{from{transform:scale(.35);opacity:1}to{transform:scale(1.25);opacity:0}}
#chart{position:fixed;right:132px;top:20px;border:1px solid var(--line);background:#141312cc;z-index:2}
#found{position:fixed;left:50%;top:104px;transform:translateX(-50%);z-index:3;text-align:center;pointer-events:none;color:#f2cf86;font:600 30px/1.2 Cinzel,Georgia,serif;text-shadow:0 0 12px #000,0 0 4px #000,0 0 4px #000;opacity:0;transition:opacity 1s}#found.on{opacity:1}#found small{display:block;color:#ead9b5;font:700 13px/1.8 "JetBrains Mono",monospace}
@media (max-width:720px){#chart{right:16px;top:12px}#atlas h2{left:16px;top:14px;font-size:21px}#atlas .bar{right:16px;top:auto;bottom:24px}#atlas .foot{left:16px;bottom:84px}#atlas .wipe{right:auto;left:16px;bottom:24px}#atlas .rose{right:18px;top:16px}#atlas .name{font-size:12px;padding:2px 6px}#atlas .way{display:none}#found{top:136px;font-size:25px;width:90vw}}
@media (prefers-reduced-motion:reduce){#atlas .me .ring{animation:none;opacity:.6}#found{transition:none}}`;

// --- Peta lama: goresan yang hampir hilang di koordinat dunia ---
const mass = (x, z) => fbm(x / 7200 + 11.3, z / 7200 + 4.6) * 0.72 + fbm(x / 1500 + 60, z / 1500 + 22) * 0.28 - 0.47 + 0.3 * Math.exp(-(x * x + z * z) / 2.2e7); // > 0 = darat
const contour = (x, z) => fbm(x / 520 + 8, z / 520 + 33) * 7; // garis tinggi yang sengaja tidak cocok dengan tanah aslinya
const soil = (x, z) => { const u = x + (fbm(x / 80 + 9, z / 80 + 60) - 0.5) * 170, v = z + (fbm(x / 80 + 70, z / 80 + 31) - 0.5) * 170; let best = list[0], b = 275; for (const a of list) if (a.key !== 'nave') { const d = Math.hypot(u - a.x, v - a.z); if (d < b) { b = d; best = a; } } return best; };

/** update({ x, z, face, yaw }) dipanggil tiap gambar, di koordinat dunia. face = arah tokoh (0 selatan, + ke timur), yaw = arah kamera (0 utara, + ke timur). */
export function mountChart() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const make = (tag, o) => Object.assign(document.createElement(tag), o), button = make('button', { id: 'chart', title: 'World map (M)', textContent: 'Map' }), root = make('section', { id: 'atlas', hidden: true, tabIndex: -1 }), toast = make('div', { id: 'found' });
  button.setAttribute('aria-haspopup', 'dialog'); toast.setAttribute('role', 'status'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'World map');
  root.innerHTML = `<canvas aria-hidden="true"></canvas><div class="names"></div><svg class="me" viewBox="-22 -22 44 44" aria-hidden="true"><circle r="17" fill="#0a0908" opacity=".62"/><circle class="ring" r="21" fill="none" stroke="#ffd98a" stroke-width="2"/><path d="M0-14 9.5 10.5 0 5.5-9.5 10.5Z" fill="#fff3d0" stroke="#120e0a" stroke-width="2.5" paint-order="stroke" stroke-linejoin="round"/></svg>
    <h2>Vastholm</h2><div class="rose" aria-hidden="true"><b>N</b>\n|\nW-+-E\n|\n<b>S</b></div><div class="foot"><p class="count"></p><p class="spot" role="status"></p></div><button class="wipe">Start over</button><div class="bar"><button class="less" aria-label="Zoom out">−</button><button class="more" aria-label="Zoom in">+</button><button class="shut">Close</button></div>`;
  document.body.append(button, root, toast);
  const $ = (s) => root.querySelector(s), canvas = $('canvas'), me = $('.me'), spot = $('.spot'), label = (className, textContent) => { const p = make('div', { className, textContent, hidden: true }); $('.names').append(p); return p; };
  const plates = list.map((a) => [a, label('name', a.title)]), ways = Object.values(LINKS).map((l) => [l, label('way', l.name)]), whole = label('name here', 'Vastholm');
  const journal = openJournal(), compass = createCompass(list, journal.found);
  const seen = (x, z) => 1 - smooth(SIGHT * 0.55, SIGHT * 1.12, journal.away(x, z) + (fbm(x / 22 + 5, z / 22 + 9) - 0.5) * 26);
  let now = { x: 0, z: 0, face: Math.PI, yaw: 0 }, back = null, said = '', here = '', still = 0, hush = 0;
  let view = { x: 0, z: 0, k: 1 }, want = { ...view }, base = 1, shown = null, cost = 0; // k = piksel per satuan dunia, base = Vastholm pas di layar, shown = keadaan yang terakhir dihurufkan

  const slim = () => root.clientWidth <= 720, least = () => Math.max(root.clientWidth / (WORLD.w * 2), root.clientHeight / (WORLD.h * 2));
  /** Batas zoom dan geser: tepi dunia tidak pernah masuk layar. */
  function bound(v) {
    v.k = clamp(v.k, least(), base * 2.6); const hw = root.clientWidth / 2 / v.k, hh = root.clientHeight / 2 / v.k;
    v.x = clamp(v.x, WORLD.x - WORLD.w + hw, WORLD.x + WORLD.w - hw); v.z = clamp(v.z, WORLD.z - WORLD.h + hh, WORLD.z + WORLD.h - hh); return v;
  }
  function measure() { const w = root.clientWidth, h = root.clientHeight; base = Math.min((w - (slim() ? 8 : 80)) / 2, (h - (slim() ? 190 : 32)) / 2) / (WHOLE.half + 58); $('.less').disabled = want.k <= least() * 1.001; $('.more').disabled = want.k >= base * 2.599; }

  /** Menggambar semua huruf untuk satu sudut pandang. Sel menempel pada dunia, jadi huruf tidak bergetar saat peta digeser. */
  function letter() {
    const start = performance.now(), dpr = Math.min(devicePixelRatio || 1, 2), { k } = view, cols = Math.ceil(root.clientWidth / CW) + SPARE * 2, rows = Math.ceil(root.clientHeight / CH) + SPARE * 2, w = cols * CW, h = rows * CH;
    const i0 = Math.round((w / 2 - view.x * k) / CW), j0 = Math.round((h / 2 - view.z * k) / CH), cx = i0 * CW, cy = j0 * CH, X = (x) => cx + x * k, Y = (z) => cy + z * k, o = k / base, size = k * 300, e = CW / k;
    shown = { ...view, cx, cy, version: journal.version, w: root.clientWidth, h: root.clientHeight, dpr };
    const layer = (paint) => { const g = make('canvas', { width: w, height: h }).getContext('2d', { willReadFrequently: true }); paint(g); return g.getImageData(0, 0, w, h).data; };
    const pic = layer((g) => { for (const a of list) if (MARKS[a.key] && journal.found.has(a.key)) { g.save(); g.translate(X(a.x), Y(a.z) + size * 0.16); g.scale(size / 400, size / 400); MARKS[a.key](g); g.restore(); } });
    const rumour = layer((g) => { for (const [key, x, z, wide] of RUMOURS) { const s = Math.min(wide * k, 380) / 200; g.save(); g.translate(X(x), Y(z)); g.scale(s, s); HINTS[key](g); g.restore(); } });
    canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const c = canvas.getContext('2d'); c.scale(dpr, dpr); c.fillStyle = '#0a0908'; c.fillRect(0, 0, w, h); c.font = `700 ${CH * 0.98}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const put = (ch, i, j, [r, g, b], m = 1) => { c.fillStyle = `rgb(${Math.min(255, r * m) | 0},${Math.min(255, g * m) | 0},${Math.min(255, b * m) | 0})`; c.fillText(ch, i * CW + CW / 2, j * CH + CH / 2); };
    // Jalan dan jejak ditandai per sel.
    const path = new Set(), steps = new Set(), wide = CW * 0.95, cell = (x, y) => Math.floor(x / CW) + Math.floor(y / CH) * cols, inside = (x, y) => x >= 0 && x < w && y >= 0 && y < h;
    for (const { line } of ROADS) for (let n = 1; n < line.length; n++) { const [a, b] = [line[n - 1], line[n]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * k; for (let s = 0; s < l; s += 1.5) { const x = X(a[0] + ((b[0] - a[0]) * s) / l), y = Y(a[1] + ((b[1] - a[1]) * s) / l); for (const u of [-wide, 0, wide]) for (const v of [-wide * 0.7, wide * 0.7]) if (inside(x + u, y + v)) path.add(cell(x + u, y + v)); } }
    if (o > 0.5) journal.each((x, z, i, j) => { if (!((i + j) & 1) && inside(X(x), Y(z))) steps.add(cell(X(x), Y(z))); });

    // Goresan peta lama: [huruf, kuat, gambar?] atau null. Tetesannya turun dari goresan mana pun di atasnya.
    const near = smooth(0.16, 0.66, o), distant = smooth(0.5, 0.15, o), sepia = [150, 128, 98], old = new Array(cols * rows);
    const stroke = (i, j) => {
      let v = 0, n = 0; for (let b = 1; b < CH; b += 2) for (let a = 0; a < CW; a++) { const q = ((j * CH + b) * w + i * CW + a) * 4; if (rumour[q + 3] > 100) { v += rumour[q]; n++; } }
      if (n > 5) { v /= n * 255; return v < 0.1 ? [' ', 0] : [':-=+xo%#'[Math.min(7, (v * 8) | 0)], 0.55 + v * 0.95, true]; }
      const x = (i * CW + 2 - cx) / k, z = (j * CH + 3 - cy) / k, l = mass(x, z);
      if (Math.abs(l) < 0.25) { const g = Math.hypot(mass(x + e, z) - l, mass(x, z + e) - l) + 1e-6; if (Math.abs(l) / g < 1.1) return ['/\\_|-'[(hash(i - i0 + 3, j - j0) * 5) | 0], 1]; }
      if (l < 0) return null;
      if (Math.abs(fbm(x / 3100 + 30, z / 3100 + 91) - 0.5) < 0.028 && Math.hypot(x, z) > LIMIT * 1.2) { const rough = vn(x / 260, z / 180); if (rough > 0.42) return [rough > 0.72 ? 'A' : '^', 0.95]; }
      if (near > 0) { const t = contour(x, z), f = t - Math.round(t); if (Math.abs(f) < 0.3) { const dx = contour(x + e, z) - t, dz = contour(x, z + e) - t; if (Math.abs(f) / (Math.hypot(dx, dz) + 1e-6) < 0.75) return [Math.abs(dz) > Math.abs(dx) * 1.3 ? '-' : dx * dz > 0 ? '/' : '\\', 0.85 * near]; } }
      return null;
    };
    const mark = (i, j) => { if (j < 0) return null; const id = i + j * cols; return old[id] === undefined ? (old[id] = stroke(i, j)) : old[id]; };
    const washed = (i, j, q) => {
      const a = i - i0, b = j - j0, keep = smooth(0.4, 0.6, fbm(a / 52 + 5, b / 24 + 77)), here = mark(i, j);
      if (here?.[2]) { if (q < 0.95 && vn(a / 7 + 9, b / 4) > 0.06 + 0.08 * smooth(0.1, 0.3, o)) put(here[0], i, j, [176, 148, 108], here[1] * 0.72); return; }
      if (here?.[1] === 0) return;
      if (here && q < 0.25 + keep * 0.75) { put(here[0], i, j, sepia, here[1] * (0.3 + keep * 0.6)); return; }
      const long = 3 + 17 * hash(a, 5) ** 2 * (1.35 - keep); let run = 0;
      for (let n = 1; n < long; n++) { const up = mark(i, j - n); if (up && hash(a, (b - n) * 7) > 0.35) { run = up[1] * (1 - n / long); break; } }
      if (run > 0.08 && q < 0.25 + run) { put(run > 0.55 ? '|' : run > 0.3 ? ':' : '.', i, j, sepia, 0.22 + run * 0.42); return; }
      if (distant > 0 && q < 0.2) { const l = mass((i * CW - cx) / k, (j * CH - cy) / k); if (l < 0 && l > -0.07) put('~', i, j, [92, 108, 112], 0.6 * distant); }
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i * CW + CW / 2 - cx) / k, z = (j * CH + CH / 2 - cy) / k, a = i - i0, b0 = j - j0, q = hash(a, b0), id = i + j * cols;
      let r = 0, g = 0, b = 0, n = 0, all = 0; for (let v = 1; v < CH; v += 2) for (let u = 0; u < CW; u += 2) { all++; const p = ((j * CH + v) * w + i * CW + u) * 4; if (pic[p + 3] > 128) { r += pic[p]; g += pic[p + 1]; b += pic[p + 2]; n++; } }
      if (n > all * 0.4) { r /= n; g /= n; b /= n; const lum = (r * 0.3 + g * 0.55 + b * 0.15) / 255; c.fillStyle = `rgb(${(r * 0.2) | 0},${(g * 0.2) | 0},${(b * 0.2) | 0})`; c.fillRect(i * CW, j * CH, CW, CH); put('.:-=+xo%8#@'[Math.min(10, Math.floor(lum ** 0.85 * 11.5 + q * 0.6))], i, j, [r, g, b], 1.4); continue; }
      if (steps.has(id)) { put('•', i, j, [255, 240, 196]); continue; }
      const out = rim(x, z) - LIMIT; if (out > 90 || hash(a + 91, b0 + 17) > seen(x, z) * 1.15 - 0.08) { washed(i, j, q); continue; }
      if (path.has(id)) { put('#8%@'[(q * 4) | 0], i, j, [226, 184, 96], 0.85 + q * 0.3); continue; }
      const { key: kind, color, ramp } = soil(x, z), u = x * 0.6, v = z * 0.6, li = clamp(0.62 + (fbm((u - 8) / 60, (v - 7) / 42) - fbm(u / 60, v / 42)) * 3 + (q - 0.5) * 0.2, 0.26, 1.3) * 0.72;
      let ch = ramp[clamp(Math.floor(li * 5.4 + (q - 0.5) * 2), 0, 7)], ground = color, m = li;
      if (out > -60 + (vn(u / 26, v / 18) - 0.5) * 70 && vn(u / 14 + 7, v / 11) > 0.42) { ch = q > 0.35 ? '^' : 'A'; m = 1.05; }
      else if (kind === 'rainhold' && vn(u / 20, v / 15) > 0.7) { ch = q > 0.5 ? 'Y' : '^'; ground = [52, 104, 84]; m = 0.9; }
      else if (kind === 'reach' && Math.sin(v / 8 + fbm(u / 95, v / 95) * 16) > 0.75) { ch = '~'; ground = [220, 174, 102]; m = 0.75; }
      else if (kind === 'ember' && Math.abs(fbm(u / 52 + 50, v / 40) - 0.5) < 0.014) { ch = '*'; ground = [255, 110, 36]; m = 0.95; }
      else if ((kind === 'span' || kind === 'still') && vn(u / 40 + 4, v / 20) > 0.66) { ch = '^'; ground = [214, 226, 242]; m = 0.75; }
      if (ch !== ' ') put(ch, i, j, ground, m * 1.5);
    }
    if (o < 0.5) { const R = Math.max(70, LIMIT * k * 2.3), glow = c.createRadialGradient(X(0), Y(0), 4, X(0), Y(0), R); c.globalCompositeOperation = 'lighter'; c.globalAlpha = distant; glow.addColorStop(0, 'rgba(255,190,100,.38)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = glow; c.fillRect(X(0) - R, Y(0) - R, R * 2, R * 2); }
    for (const [l, p] of ways) p.known = seen(...l.at) > 0.6;
    $('.count').innerHTML = `<b>${journal.found.size}</b> ${journal.found.size === 1 ? 'place' : 'places'} found`; cost = performance.now() - start;
  }

  /** Dipanggil tiap gambar saat peta terbuka. Selama bergerak, gambar terakhir digeser dan dibesarkan; hurufnya disusun ulang berkala. */
  function show(t = performance.now()) {
    measure(); bound(want); const f = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.24, W = root.clientWidth, H = root.clientHeight;
    const gx = want.x - view.x, gz = want.z - view.z, gk = Math.log(want.k / view.k), moving = Math.abs(gk) > 0.002 || Math.hypot(gx, gz) * view.k > 0.3;
    if (moving && shown) { const p = want.pin; if (p && Math.abs(gk) > 0.002) { view.k *= Math.exp(gk * f); view.x = p.x - (p.px - W / 2) / view.k; view.z = p.z - (p.py - H / 2) / view.k; } else { view.x += gx * f; view.z += gz * f; view.k *= Math.exp(gk * f); } bound(view); } else { view = { x: want.x, z: want.z, k: want.k }; want.pin = null; }
    const dpr = Math.min(devicePixelRatio || 1, 2), stale = !shown || shown.w !== W || shown.h !== H || shown.dpr !== dpr || shown.version !== journal.version, off = stale || shown.x !== view.x || shown.z !== view.z || shown.k !== view.k;
    if (stale || (off && (!moving || t - still > Math.max(110, cost * 1.6)))) { letter(); still = performance.now(); }
    const s = view.k / shown.k, X = (x) => W / 2 + (x - view.x) * view.k, Y = (z) => H / 2 + (z - view.z) * view.k, o = view.k / base; canvas.style.transform = `translate(${X(0) - shown.cx * s}px,${Y(0) - shown.cy * s}px) scale(${s})`;
    const { x, z, face } = now, place = placeAt(x, z), text = `${place.name}, facing ${WINDS[((Math.round((Math.PI - face) / (Math.PI / 4)) % 8) + 8) % 8]}`; if (text !== said) spot.textContent = said = text;
    me.style.transform = `translate(${X(x)}px,${Y(z)}px) rotate(${180 - (face * 180) / Math.PI}deg) scale(${0.42 + 0.58 * smooth(0.07, 0.5, o)})`;
    // Nama di atas gambar, kecuali di selatan, supaya jalan masuk tiap area tidak tertutup.
    const size = view.k * 300, at = (p, on, x, y) => { p.hidden = !on; if (on) p.style.transform = `translate(${x}px,${y}px)`; };
    for (const [a, p] of plates) { const on = o > 0.62 && journal.found.has(a.key); p.hidden = !on; p.classList.toggle('here', a.key === place.key); if (on) at(p, on, X(a.x) - p.offsetWidth / 2, a.z > 0 ? Y(a.z) + size * 0.32 : Y(a.z) - size * (a.key === 'nave' || a.key === 'reach' ? 0.55 : a.key === 'span' ? 0.32 : a.key === 'still' ? 0.62 : 0.42) - p.offsetHeight); }
    for (const [{ at: [u, v] }, p] of ways) { const on = o > 0.62 && p.known; p.hidden = !on; if (on) Math.abs(u) > Math.abs(v) ? at(p, on, X(u) - p.offsetWidth / 2, Y(v) + size * 0.14 + 22) : at(p, on, X(u) + 26, Y(v) - 8); }
    whole.hidden = o > 0.5; if (!whole.hidden) at(whole, true, X(0) - whole.offsetWidth / 2, Y(WHOLE.z - WHOLE.half) - 14 - whole.offsetHeight);
    const title = o > 0.35 ? 'Vastholm' : 'The Unmapped World'; if ($('h2').textContent !== title) $('h2').textContent = title;
  }

  // --- Zoom dan geser ---
  const spread = () => { const [a, b] = [...touches.values()]; return [Math.hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2]; }, touches = new Map(); let pinch = null;
  /** Zoom dengan titik (px, py) di layar tetap di tempatnya. */
  const zoom = (by, px = root.clientWidth / 2, py = root.clientHeight / 2) => { const W = root.clientWidth, H = root.clientHeight, x = view.x + (px - W / 2) / view.k, z = view.z + (py - H / 2) / view.k, k = clamp(want.k * by, least(), base * 2.6); want = { k, x: x - (px - W / 2) / k, z: z - (py - H / 2) / k, pin: { x, z, px, py } }; };
  const drag = (dx, dy) => { want.pin = null; want.x -= dx / view.k; want.z -= dy / view.k; bound(want); view.x = want.x; view.z = want.z; };
  root.addEventListener('wheel', (e) => { e.preventDefault(); zoom(0.8 ** clamp(e.deltaY / 100, -3, 3), e.clientX, e.clientY); }, { passive: false });
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; try { root.setPointerCapture(e.pointerId); } catch { /* pointer sudah lepas */ } touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = touches.size === 2 ? spread() : null; root.style.cursor = 'grabbing'; });
  root.addEventListener('pointermove', (e) => {
    const p = touches.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (touches.size === 1) drag(dx, dy); else if (pinch && touches.size === 2) { const s = spread(); drag(s[1] - pinch[1], s[2] - pinch[2]); zoom(s[0] / Math.max(20, pinch[0]), s[1], s[2]); view = { x: want.x, z: want.z, k: want.k }; pinch = s; }
  });
  const lift = (e) => { touches.delete(e.pointerId); pinch = null; if (!touches.size) root.style.cursor = ''; }; root.addEventListener('pointerup', lift); root.addEventListener('pointercancel', lift);
  $('.less').onclick = () => zoom(0.55); $('.more').onclick = () => zoom(1.8);

  // --- Buka, tutup, ulang ---
  // Saat dibuka, tombol yang masih tertahan dilepas (blur) supaya tokoh berhenti.
  const calm = () => { $('.wipe').classList.remove('sure'); $('.wipe').textContent = 'Start over'; };
  const open = () => { if (!root.hidden) return; root.hidden = false; back = document.activeElement; dispatchEvent(new Event('blur')); measure(); want = { x: 0, z: WHOLE.z, k: base }; view = { ...want }; shown = null; toast.classList.remove('on'); calm(); show(); root.focus({ preventScroll: true }); };
  const close = () => { if (root.hidden) return; root.hidden = true; touches.clear(); journal.save(); if (back && back !== document.body) back.focus({ preventScroll: true }); else root.blur(); };
  button.onclick = open; $('.shut').onclick = close;
  $('.wipe').onclick = () => { if ($('.wipe').classList.contains('sure')) { journal.clear(); here = ''; calm(); visit(); return; } $('.wipe').classList.add('sure'); $('.wipe').textContent = 'Erase your map?'; setTimeout(calm, 4000); };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const key = e.key.toLowerCase(), was = !root.hidden, pan = { arrowleft: [90, 0], arrowright: [-90, 0], arrowup: [0, 90], arrowdown: [0, -90] }[key];
    if (!e.repeat && key === 'm') was ? close() : open(); else if (!was) return; else if (key === 'escape') close(); else if (key === '-') zoom(0.7); else if (key === '+' || key === '=') zoom(1.43); else if (pan) { e.preventDefault(); want.pin = null; want.x -= pan[0] / view.k; want.z -= pan[1] / view.k; }
    else if (key === 'tab') { const all = [...root.querySelectorAll('button:enabled')], n = all.indexOf(document.activeElement); e.preventDefault(); all[(n + (e.shiftKey ? all.length - 1 + (n < 0) : 1)) % all.length].focus(); }
    if (was) e.stopImmediatePropagation(); // tombol jalan dan zoom tidak sampai ke tokoh
  }, true);

  /** Mencatat langkah, dan memberi kabar saat sebuah area pertama kali dimasuki. */
  function visit() {
    journal.step(now.x, now.z); const { key } = placeAt(now.x, now.z); if (key === here) return; here = key;
    if (AREAS[key] && journal.find(key)) { toast.replaceChildren(make('small', { textContent: 'Discovered' }), AREAS[key].map.title); if (root.hidden) { toast.classList.add('on'); clearTimeout(hush); hush = setTimeout(() => toast.classList.remove('on'), 4500); } }
  }
  return { update(p) { now = p; visit(); if (root.hidden) compass.update(p); else show(); }, open, close, journal, get isOpen() { return !root.hidden; } };
}
