// Peta dunia dari huruf (tombol M, atau tombol Map) dan kompas. Letak area, jalan, dan nama tempat dibaca dari world.mjs; di sini hanya cara menggambarnya.
import { AREAS, LIMIT, LINKS, ROADS, placeAt } from './world.mjs';
import { MARKS } from './chart-marks.mjs';
import { createCompass } from './compass.mjs';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => vn(x, y) * 0.53 + vn(x * 2, y * 2) * 0.29 + vn(x * 4, y * 4) * 0.18;
const segment = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
/** Corak tanah tiap area: warna, huruf dari jarang ke rapat, dan warna tandanya di kompas. */
const LOOK = {
  nave: { color: [120, 108, 92], ramp: ' .,:;-=+', tint: '#d8c7a4' }, rainhold: { color: [66, 104, 97], ramp: '.,"\';:v"', tint: '#8fc0c4' }, reach: { color: [176, 138, 78], ramp: ' .-~=~=~', tint: '#e6bd78' },
  ember: { color: [124, 70, 54], ramp: ' .:,x*%#', tint: '#f08a4a' }, span: { color: [150, 168, 192], ramp: " .'^,:*^", tint: '#c9d8ee' },
};
const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], RIM = LIMIT + 38; // RIM = garis pantai, selalu di luar batas jelajah
const list = Object.entries(AREAS).map(([key, a]) => ({ key, title: a.map.title, x: a.at[0], z: a.at[1], r: a.map.edge, ...(LOOK[key] ?? LOOK.nave) }));

const CSS = `
#atlas{position:fixed;inset:0;z-index:5;background:#0a0908;overflow:hidden;touch-action:none}#atlas[hidden]{display:none}
#atlas canvas{position:absolute;inset:0;width:100%;height:100%}
#atlas h2{position:absolute;left:24px;top:18px;margin:0;font:600 26px/1.2 Cinzel,Georgia,serif;color:#ead9b5;text-shadow:0 0 8px #000,0 0 3px #000}
#atlas .spot{position:absolute;left:24px;bottom:20px;margin:0;color:#ead9b5;background:#120e0ae6;border:1px solid #4a3b2a;padding:7px 12px}
#atlas .shut{position:absolute;right:24px;top:20px;border:1px solid #4a3b2a;background:#120e0ae6}
#atlas .name{position:absolute;left:0;top:0;padding:3px 10px 4px;border:1px solid #4a3b2a;background:#120e0aeb;color:#ead9b5;font:600 16px/1.3 Cinzel,Georgia,serif;white-space:nowrap}#atlas .name.here{border-color:#d4a64a;color:#f2cf86}
#atlas .way{position:absolute;left:0;top:0;color:#cbbb98;font:700 12px/1.3 "JetBrains Mono",monospace;white-space:nowrap;text-shadow:0 0 3px #000,0 0 3px #000,0 0 6px #000,0 0 6px #000}
#atlas .me{position:absolute;left:-22px;top:-22px;width:44px;height:44px;overflow:visible}#atlas .me .ring{transform-box:fill-box;transform-origin:center;animation:here 2s ease-out infinite}
@keyframes here{from{transform:scale(.35);opacity:1}to{transform:scale(1.25);opacity:0}}
#chart{position:fixed;right:132px;top:20px;border:1px solid var(--line);background:#141312cc;z-index:2}
@media (max-width:720px){#chart{right:16px;top:12px}#atlas h2{left:16px;top:14px;font-size:21px}#atlas .shut{right:16px;top:12px}#atlas .spot{left:16px;right:16px;bottom:24px;text-align:center}#atlas .name{font-size:12px;padding:2px 6px}#atlas .way{display:none}}
@media (prefers-reduced-motion:reduce){#atlas .me .ring{animation:none;opacity:.6}}`;

/** update({ x, z, face, yaw }) dipanggil tiap gambar, di koordinat dunia. face = arah tokoh (0 selatan, + ke timur), yaw = arah kamera (0 utara, + ke timur). */
export function mountChart() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const button = Object.assign(document.createElement('button'), { id: 'chart', title: 'World map (M)', textContent: 'Map' }), root = Object.assign(document.createElement('section'), { id: 'atlas', hidden: true, tabIndex: -1 });
  button.setAttribute('aria-haspopup', 'dialog'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'World map');
  root.innerHTML = `<canvas aria-hidden="true"></canvas><h2>Vastholm</h2><div class="names"></div><svg class="me" viewBox="-22 -22 44 44" aria-hidden="true"><circle r="17" fill="#0a0908" opacity=".62"/><circle class="ring" r="21" fill="none" stroke="#ffd98a" stroke-width="2"/><path d="M0-14 9.5 10.5 0 5.5-9.5 10.5Z" fill="#fff3d0" stroke="#120e0a" stroke-width="2.5" paint-order="stroke" stroke-linejoin="round"/></svg><p class="spot" role="status"></p><button class="shut">Close</button>`;
  document.body.append(button, root);
  const $ = (s) => root.querySelector(s), canvas = $('canvas'), me = $('.me'), spot = $('.spot'), label = (className, textContent) => { const p = Object.assign(document.createElement('div'), { className, textContent }); $('.names').append(p); return p; };
  const plates = list.map((a) => [a, label('name', a.title)]), ways = Object.values(LINKS).map((l) => [l, label('way', l.name)]), compass = createCompass(list);
  let fit = null, drawn = '', said = '', now = { x: 0, z: 0, face: Math.PI, yaw: 0 }, back = null;

  /** Skala sama di kedua sumbu, utara di atas; semua area muat di layar. */
  function layout(w, h) {
    const slim = w <= 720, side = slim ? 4 : 40, top = slim ? 60 : 16, low = slim ? 76 : 16, k = Math.min((w - side * 2) / 2, (h - top - low) / 2) / (RIM + 20), cx = w / 2, cy = top + (h - top - low) / 2;
    return { w, h, k, slim, cx, cy, X: (x) => cx + x * k, Y: (z) => cy + z * k };
  }
  function draw() {
    const w = root.clientWidth, h = root.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2), key = `${w},${h},${dpr}`; if (key === drawn) return; drawn = key; fit = layout(w, h);
    const { k, slim, cx, cy, X, Y } = fit, CW = 4, CH = 7, cols = Math.ceil(w / CW), rows = Math.ceil(h / CH), size = k * 300; // lebar gambar area
    const art = Object.assign(document.createElement('canvas'), { width: cols * CW, height: rows * CH }), g = art.getContext('2d', { willReadFrequently: true });
    for (const a of list) if (MARKS[a.key]) { g.save(); g.translate(X(a.x), Y(a.z) + size * 0.16); g.scale(size / 400, size / 400); MARKS[a.key](g); g.restore(); }
    const ink = g.getImageData(0, 0, art.width, art.height).data;
    canvas.width = w * dpr; canvas.height = h * dpr; const c = canvas.getContext('2d'); c.scale(dpr, dpr); c.fillStyle = '#0a0908'; c.fillRect(0, 0, w, h); c.font = `700 ${CH * 0.98}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const put = (ch, i, j, [r, gg, b], m = 1) => { c.fillStyle = `rgb(${Math.min(255, r * m) | 0},${Math.min(255, gg * m) | 0},${Math.min(255, b * m) | 0})`; c.fillText(ch, i * CW + CW / 2, j * CH + CH / 2); };
    // Jalan ditandai lebih dulu per sel, supaya tanah dan gambar tidak menimpanya.
    const path = new Map(), wide = Math.max(CW * 0.95, 3.6);
    for (const { line } of ROADS) for (let n = 1; n < line.length; n++) { const [a, b] = [line[n - 1], line[n]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * k; for (let s = 0; s < l; s += 1.5) { const x = X(a[0] + ((b[0] - a[0]) * s) / l), y = Y(a[1] + ((b[1] - a[1]) * s) / l); for (const u of [-wide, 0, wide]) for (const v of [-wide * 0.7, wide * 0.7]) path.set(Math.floor((x + u) / CW) + Math.floor((y + v) / CH) * cols, 1); } }
    // Daratan bundar bertepi tak beraturan (> 0 = darat). Corak area memudar ke tanah The Glass Nave di antaranya, seperti di dunia.
    const shore = (x, z) => (RIM - Math.hypot(x, z)) / 150 + (fbm(x / 90 + 40, z / 90 + 40) - 0.28) * 0.55;
    const soil = (x, z) => { const wx = x + (fbm(x / 80 + 9, z / 80 + 60) - 0.5) * 170, wz = z + (fbm(x / 80 + 70, z / 80 + 31) - 0.5) * 170; let best = list[0], b = 275; for (const a of list) if (a.key !== 'nave') { const d = Math.hypot(wx - a.x, wz - a.z); if (d < b) { b = d; best = a; } } return best; };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const px = i * CW + CW / 2, py = j * CH + CH / 2, x = (px - cx) / k, z = (py - cy) / k, q = hash(i, j), way = path.get(i + j * cols);
      let r = 0, gg = 0, b = 0, n = 0, all = 0; for (let v = 1; v < CH; v += 2) for (let u = 0; u < CW; u += 2) { all++; const o = ((j * CH + v) * art.width + i * CW + u) * 4; if (ink[o + 3] > 128) { r += ink[o]; gg += ink[o + 1]; b += ink[o + 2]; n++; } }
      if (n > all * 0.4) { r /= n; gg /= n; b /= n; const lum = (r * 0.3 + gg * 0.55 + b * 0.15) / 255; c.fillStyle = `rgb(${(r * 0.2) | 0},${(gg * 0.2) | 0},${(b * 0.2) | 0})`; c.fillRect(i * CW, j * CH, CW, CH); put('.:-=+xo%8#@'[Math.min(10, Math.floor(lum ** 0.85 * 11.5 + q * 0.6))], i, j, [r, gg, b], 1.4); continue; }
      if (way !== undefined) { put('#8%@'[(q * 4) | 0], i, j, [226, 184, 96], 0.85 + q * 0.3); continue; }
      const l = shore(x, z);
      if (l < 0) { const wave = Math.sin(px / 24 + fbm(px / 80, py / 45) * 9) * Math.sin(py / 15 + px / 130); if (l > -0.05) put(q > 0.5 ? '~' : '-', i, j, [108, 128, 130]); else if (wave > (l > -0.25 ? 0.12 : 0.55)) put('~', i, j, [40, 56, 66]); continue; }
      const { key: kind, color, ramp } = soil(x, z), rim = Math.hypot(x, z) - LIMIT + 60 + (vn(px / 26, py / 18) - 0.5) * 70, slope = (shore(x - 9, z - 9) - l) * 2 + (fbm((px - 8) / 60, (py - 7) / 42) - fbm(px / 60, py / 42)) * 3, li = clamp(0.62 + slope + (q - 0.5) * 0.2, 0.26, 1.3) * 0.72;
      let ch = ramp[clamp(Math.floor(li * 5.4 + (q - 0.5) * 2), 0, 7)], ground = color, m = li;
      if (l < 0.04) { ch = '/\\_|'[(q * 4) | 0]; m = li + 0.35; }
      else if (rim > 0 && vn(px / 14 + 7, py / 11) > 0.42) { ch = q > 0.35 ? '^' : 'A'; m = 1.05; }
      else if (kind === 'rainhold' && vn(px / 20, py / 15) > 0.7) { ch = q > 0.5 ? 'Y' : '^'; ground = [52, 104, 84]; m = 0.9; }
      else if (kind === 'reach' && Math.sin(py / 8 + fbm(px / 95, py / 95) * 16) > 0.75) { ch = '~'; ground = [220, 174, 102]; m = 0.75; }
      else if (kind === 'ember' && Math.abs(fbm(px / 52 + 50, py / 40) - 0.5) < 0.014) { ch = '*'; ground = [255, 110, 36]; m = 0.95; }
      else if (kind === 'span' && vn(px / 40 + 4, py / 20) > 0.66) { ch = '^'; ground = [214, 226, 242]; m = 0.75; }
      if (ch !== ' ') put(ch, i, j, ground, m);
    }
    // Mata angin
    const nx = slim ? 34 : w - 52, ny = slim ? 84 : h - 74; c.fillStyle = '#d4a64a'; c.font = '600 19px Cinzel,Georgia,serif'; c.shadowColor = '#000'; c.shadowBlur = 6; c.fillText('N', nx, ny - 24); c.font = '700 13px "JetBrains Mono",monospace'; ['|', 'W-+-E', '|'].forEach((t, i) => c.fillText(t, nx, ny + (i - 0.5) * 13)); c.font = '600 14px Cinzel,Georgia,serif'; c.fillText('S', nx, ny + 38);
    // Nama di atas gambar, kecuali di selatan, supaya jalan masuk tiap area tidak tertutup.
    const at = (p, x, y) => (p.style.transform = `translate(${clamp(x, 6, w - p.offsetWidth - 6)}px,${clamp(y, 6, h - p.offsetHeight - 6)}px)`);
    for (const [a, p] of plates) at(p, X(a.x) - p.offsetWidth / 2, a.z > 0 ? Y(a.z) + size * 0.32 : Y(a.z) - size * (a.key === 'nave' || a.key === 'reach' ? 0.55 : a.key === 'span' ? 0.32 : 0.42) - p.offsetHeight);
    for (const [{ at: [x, z] }, p] of ways) Math.abs(x) > Math.abs(z) ? at(p, X(x) - p.offsetWidth / 2, Y(z) + size * 0.14 + 22) : at(p, X(x) + 26, Y(z) - 8);
  }
  function show() {
    draw(); const { x, z, face } = now, place = placeAt(x, z), wind = WINDS[((Math.round((Math.PI - face) / (Math.PI / 4)) % 8) + 8) % 8], text = `${place.name}, facing ${wind}`;
    me.style.transform = `translate(${fit.X(x)}px,${fit.Y(z)}px) rotate(${180 - (face * 180) / Math.PI}deg)`;
    if (text !== said) { spot.textContent = said = text; for (const [a, p] of plates) p.classList.toggle('here', a.key === place.key); }
  }
  // Saat dibuka, tombol yang masih tertahan dilepas (blur) supaya tokoh berhenti.
  const open = () => { if (!root.hidden) return; root.hidden = false; back = document.activeElement; dispatchEvent(new Event('blur')); show(); root.focus({ preventScroll: true }); };
  const close = () => { if (root.hidden) return; root.hidden = true; if (back && back !== document.body) back.focus({ preventScroll: true }); else root.blur(); };
  button.onclick = open; $('.shut').onclick = close;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const key = e.key.toLowerCase(), was = !root.hidden;
    if (!e.repeat && key === 'm') was ? close() : open(); else if (key === 'escape') close(); else if (was && key === 'tab') { e.preventDefault(); $('.shut').focus(); }
    if (was) e.stopImmediatePropagation(); // tombol jalan dan zoom tidak sampai ke tokoh
  }, true);
  return { update(p) { now = p; if (root.hidden) compass.update(p); else show(); }, open, close, get isOpen() { return !root.hidden; } };
}
