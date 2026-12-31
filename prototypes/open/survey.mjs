// Alat periksa: tampilan 3D polos (V) dan blueprint tiap area dari atas (B). Bentuknya sama persis dengan dunia hurufnya, hanya hurufnya yang tidak dipasang.
import { AREAS, LIMIT, OUTPOST, rim } from './world.mjs';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Nama tempat di blueprint, koordinat lokal area. */
const SPOTS = {
  nave: [['Hall', 0, 40], ['Altar', 0, -8], ['South gate', 0, 118], ['West door', -68, 82], ['East door', 68, 82], ['West stairs', -57, 40], ['East stairs', 57, 40], ['Long stairs', 74, -62], ['Fallen ring', 99, 14], ['Standing stones', 118, 84], ['Camp', -110, 90], ['Lake', 6, -92]],
  rainhold: [['Gate', 0, 13.5], ['Plaza', 3.2, -3], ['East gate', 27, -4], ['North postern', -15, -28], ['South breach', 15, 13.5], ['West breach', -27, 5], ['Tavern', -10, -5.4], ['Library', 0, -16.6], ['Raven tower', 10.6, -13.8], ['Great wall', 6, -70], ["Maker's gate", 66, 30], ['Reservoir', -62, 18]],
  span: [['Bridge, east end', 40, 0], ['Gorge floor', 6, 32], ['Stair to the upper road', -64, 40], ['Guard house', -78, -57], ['North pass', 44, -140]],
  reach: [["Queen's gate", -8, 0], ['Hall of memory', 45, 0], ['The tablet', 120, 0], ['Shoulder lookout', 14, -25], ['Camp', -46, 20], ['North keepers', -9, -88], ['South keepers', -9, 88]],
  ember: [['Gate', 0, 44], ['Hall', 0, 100], ['Hanging sword', 0, 134], ['Pouring ladle', 15, 88], ['Fallen gear', -84, -36], ['Camp in the ladle', 82, -46], ['West bridge', -69, 8], ['East bridge', 71, 8]],
};
const CSS = `
#views{position:fixed;right:204px;top:20px;z-index:2;display:flex;border:1px solid var(--line);background:#141312cc}#views [aria-pressed=true]{color:var(--gold)}
#survey{position:fixed;inset:0;z-index:4;touch-action:none;cursor:crosshair}#survey[hidden]{display:none}#survey canvas{position:absolute;inset:0;width:100%;height:100%}
#survey .bar{position:absolute;left:24px;top:20px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;max-width:calc(100% - 130px);cursor:default}
#survey .tabs{display:flex;border:1px solid var(--line);background:#141312f0}#survey .tabs [aria-pressed=true]{color:var(--gold)}
#survey label{display:flex;gap:10px;align-items:center;height:46px;padding:0 14px;border:1px solid var(--line);background:#141312f0;white-space:nowrap}#survey input{accent-color:var(--gold)}#survey output{display:inline-block;width:9ch}
#survey .shut{position:absolute;right:24px;top:20px;border:1px solid var(--line);background:#141312f0}
#survey .info{position:absolute;left:24px;bottom:20px;display:flex;align-items:center;border:1px solid var(--line);background:#141312f0;cursor:default}#survey .info p{margin:0;padding:11px 14px}
body.surveying>:not(#stage):not(#survey):not(#loading){visibility:hidden}body.surveying #stage:after{display:none}
@media (max-width:720px){#views{display:none}}`;

/** Penampang sebuah kotak pada ketinggian y: titik-titik poligon [x, z], atau null. */
function slice({ c, h, r, e }, y) {
  if (Math.abs(y - c[1]) >= e[1]) return null;
  const P = Array.from({ length: 8 }, (_, i) => { const q = [i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]]; return [0, 1, 2].map((k) => c[k] + r[k * 3] * q[0] + r[k * 3 + 1] * q[1] + r[k * 3 + 2] * q[2]); }), out = [];
  for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) { const p = P[i], q = P[i | b]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) { const t = (y - p[1]) / (q[1] - p[1]); out.push([p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t]); } }
  if (out.length < 3) return null; const m = [0, 1].map((k) => out.reduce((s, v) => s + v[k], 0) / out.length); return out.sort((a, b) => Math.atan2(a[1] - m[1], a[0] - m[0]) - Math.atan2(b[1] - m[1], b[0] - m[0]));
}
/** Tanah yang bisa didatangi dengan berjalan kaki dari titik mulai area, petak 1 unit. Mengembalikan gambar: merah = tidak terjangkau. */
async function walkable(body, land, a, alive) {
  const R = Math.ceil(a.map.edge), n = R * 2 + 1, [ox, oz] = a.at, Y = new Float32Array(n * n).fill(NaN), s = a.map.start, at = (x, z) => Math.round(z) + R + (Math.round(x) + R) * n;
  const first = [Math.round(s.x), Math.round(s.z)], y0 = body.ground(first[0] + ox, first[1] + oz, land(first[0] + ox, first[1] + oz) + 0.6), queue = [[...first, { x: first[0] + ox, y: y0, z: first[1] + oz }]]; Y[at(...first)] = y0; // titik persisnya disimpan, supaya tokoh tidak pernah melompat ke dalam dinding
  let t = performance.now();
  for (let i = 0; i < queue.length; i++) {
    const [x, z, from] = queue[i];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz; if (Math.hypot(X, Z) > R || !Number.isNaN(Y[at(X, Z)])) continue; let p = from; for (let k = 0; k < 7 && Math.hypot(X + ox - p.x, Z + oz - p.z) > 0.05; k++) { const l = Math.hypot(X + ox - p.x, Z + oz - p.z), q = Math.min(1, 0.28 / l), m = body.move(p, (X + ox - p.x) * q, (Z + oz - p.z) * q); p = { x: m.x, z: m.z, y: body.ground(m.x, m.z, p.y) }; } if (Math.hypot(X + ox - p.x, Z + oz - p.z) < 0.3) { Y[at(X, Z)] = p.y; queue.push([X, Z, p]); } }
    if (i % 200 === 0 && performance.now() - t > 40) { await new Promise((f) => setTimeout(f)); if (!alive()) return null; t = performance.now(); }
  }
  const art = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = art.getContext('2d'), I = g.createImageData(n, n); for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) if (Math.hypot(x, z) <= R && Number.isNaN(Y[at(x, z)])) I.data.set([255, 60, 40, 110], ((z + R) * n + x + R) * 4);
  g.putImageData(I, 0, 0); return { art, R, reached: queue.length };
}

/** look: 'letters' | 'plain' | 'plan'. plan = { x, z, half (setengah tinggi layar dalam unit), cut (tinggi potongan) } dibaca oleh main.mjs. */
export function mountSurvey({ body, land, player, go }) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const views = Object.assign(document.createElement('div'), { id: 'views', innerHTML: '<button id="plain" aria-pressed="false" title="Show the world without letters (V)">Plain 3D</button><button id="plan" title="Top view of each area (B)">Blueprint</button>' }), root = Object.assign(document.createElement('section'), { id: 'survey', hidden: true, tabIndex: -1 }), names = Object.entries(AREAS);
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Blueprint');
  root.innerHTML = `<canvas aria-hidden="true"></canvas><div class="bar"><div class="tabs">${names.map(([k, a]) => `<button data-area="${k}" aria-pressed="false">${a.map.title}</button>`).join('')}</div><label>Cut height <input type="range" class="cut" step="0.5"><output></output></label><label><input type="checkbox" class="reach"> Mark ground the hero cannot reach</label></div><button class="shut">Close</button><div class="info"><p role="status"></p><button class="go" hidden>Put hero here</button></div>`;
  document.body.append(views, root);
  const $ = (s) => root.querySelector(s), canvas = $('canvas'), S = { look: 'letters', plan: { x: 0, z: 0, half: 100, cut: 1e4 } }, found = new Map(); let key = 'nave', plain = false, pin = null, hover = null, dragged = null, job = 0, dirty = true;
  const pick = (k) => {
    key = k; const { at, map } = AREAS[k], s = map.start, base = Math.round(land(s.x + at[0], s.z + at[1])), box = body.all.filter((b) => Math.hypot(b.c[0] - at[0], b.c[2] - at[1]) < map.edge), top = Math.ceil(Math.max(base + 10, ...box.map((b) => b.c[1] + b.e[1]))), low = Math.floor(Math.min(base, ...box.map((b) => b.c[1])));
    Object.assign(S.plan, { x: at[0], z: at[1], half: map.edge * 1.08, cut: 1e4 }); Object.assign($('.cut'), { min: low, max: top, value: top }); cut(); pin = null; $('.go').hidden = true; root.querySelectorAll('[data-area]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.area === k)); if ($('.reach').checked) scout();
  };
  const cut = () => { const c = $('.cut'), v = +c.value, whole = v >= +c.max; S.plan.cut = whole ? 1e4 : v; $('output').textContent = whole ? 'none' : `${v.toFixed(1)} m`; dirty = true; };
  const scout = async () => { const k = key, id = ++job; dirty = true; if (found.has(k)) return; const r = await walkable(body, land, AREAS[k], () => id === job && !root.hidden && $('.reach').checked); if (r) { found.set(k, r); dirty = true; } };
  const hold = () => { const p = S.plan, d = Math.hypot(p.x, p.z); if (rim(p.x, p.z) > LIMIT) { p.x *= LIMIT / d; p.z *= LIMIT / d; } }; // tidak bisa digeser melewati tepi dunia
  const scale = () => root.clientHeight / 2 / S.plan.half, spot = (e) => { const k = scale(); return [(e.clientX - root.clientWidth / 2) / k + S.plan.x, (e.clientY - root.clientHeight / 2) / k + S.plan.z]; };
  function draw() {
    const w = root.clientWidth, h = root.clientHeight, dpr = devicePixelRatio || 1; if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); } dirty = false;
    const c = canvas.getContext('2d'), k = scale(), { x: px, z: pz, half } = S.plan, X = (x) => w / 2 + (x - px) * k, Y = (z) => h / 2 + (z - pz) * k, { at: [ax, az], map } = AREAS[key], wide = (half * w) / h; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const r = $('.reach').checked && found.get(key); if (r) { c.imageSmoothingEnabled = false; c.drawImage(r.art, X(ax - r.R - 0.5), Y(az - r.R - 0.5), (r.R * 2 + 1) * k, (r.R * 2 + 1) * k); }
    const step = half > 300 ? 100 : half > 60 ? 20 : half > 25 ? 10 : 5; c.lineWidth = 1; c.strokeStyle = '#ffffff22'; c.beginPath(); for (let x = Math.ceil((px - wide - ax) / step) * step + ax; x < px + wide; x += step) { c.moveTo(X(x), 0); c.lineTo(X(x), h); } for (let z = Math.ceil((pz - half - az) / step) * step + az; z < pz + half; z += step) { c.moveTo(0, Y(z)); c.lineTo(w, Y(z)); } c.stroke();
    const rims = [[0, 0, LIMIT], [...AREAS.still.at, OUTPOST]], outside = ([x, z, r]) => { c.beginPath(); c.rect(0, 0, w, h); c.moveTo(X(x) + r * k, Y(z)); c.arc(X(x), Y(z), r * k, 0, 7); }; c.fillStyle = '#0a0908d9'; c.strokeStyle = '#d4a64a'; c.lineWidth = 2; // tepi dunia: gabungan dua lingkaran
    c.save(); outside(rims[0]); c.clip('evenodd'); outside(rims[1]); c.fill('evenodd'); c.restore(); for (const i of [0, 1]) { const [x, z, r] = rims[i]; c.save(); outside(rims[1 - i]); c.clip('evenodd'); c.beginPath(); c.arc(X(x), Y(z), r * k, 0, 7); c.stroke(); c.restore(); }
    if (S.plan.cut < 1e4) { c.fillStyle = '#f0e6d0'; c.strokeStyle = '#17130e'; for (const b of body.all) { if (Math.abs(b.c[0] - px) > wide + b.far || Math.abs(b.c[2] - pz) > half + b.far) continue; const p = slice(b, S.plan.cut); if (!p) continue; c.beginPath(); p.forEach(([x, z]) => c.lineTo(X(x), Y(z))); c.closePath(); c.globalAlpha = b.open || b.ghost ? 0.35 : 1; c.fill(); c.stroke(); } c.globalAlpha = 1; }
    const text = (t, x, y, f = '#fff7e4', a = 'center') => { c.textAlign = a; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#0a0908'; c.strokeText(t, x, y); c.fillStyle = f; c.fillText(t, x, y); }; c.font = '700 13px "JetBrains Mono",monospace'; c.textBaseline = 'middle';
    const taken = []; // nama yang bertumpuk baru muncul setelah didekatkan
    for (const [t, x, z] of SPOTS[key] ?? []) { const u = X(ax + x), v = Y(az + z), l = t.length * 4 + 6; if (taken.some((q) => Math.abs(q[0] - u) < l + q[2] && Math.abs(q[1] - v) < 22)) continue; taken.push([u, v, l]); c.fillStyle = '#fff7e4'; c.beginPath(); c.arc(X(ax + x), Y(az + z), 3, 0, 7); c.fill(); text(t, X(ax + x), Y(az + z) - 13); }
    c.save(); c.translate(X(player.x), Y(player.z)); c.rotate(Math.PI - player.face); c.fillStyle = '#ffd98a'; c.strokeStyle = '#120e0a'; c.lineWidth = 2; c.beginPath(); [[0, -12], [8, 9], [0, 4], [-8, 9]].forEach((p) => c.lineTo(...p)); c.closePath(); c.stroke(); c.fill(); c.restore();
    if (pin) { c.strokeStyle = '#d4a64a'; c.lineWidth = 2; c.beginPath(); c.arc(X(pin[0]), Y(pin[1]), 9, 0, 7); c.moveTo(X(pin[0]) - 14, Y(pin[1])); c.lineTo(X(pin[0]) + 14, Y(pin[1])); c.moveTo(X(pin[0]), Y(pin[1]) - 14); c.lineTo(X(pin[0]), Y(pin[1]) + 14); c.stroke(); }
    c.strokeStyle = '#fff7e4'; c.lineWidth = 2; c.beginPath(); c.moveTo(w - 24 - step * k, h - 30); c.lineTo(w - 24, h - 30); c.stroke(); text(`${step} m`, w - 24, h - 46, '#fff7e4', 'right'); text('N ↑', w - 24, h - 70, '#fff7e4', 'right');
    const p = pin ?? hover, l = p && body.ground(p[0], p[1], Math.min(S.plan.cut, 1e3)); $('.info p').textContent = $('.reach').checked && !found.has(key) ? 'Walking through the whole area…' : p ? `${pin ? 'Pin' : 'Pointer'}: x ${(p[0] - ax).toFixed(1)}, z ${(p[1] - az).toFixed(1)}, height ${l.toFixed(1)} m` : 'Drag to move · scroll to zoom · click to pin a spot';
  }
  const sync = () => { S.look = !root.hidden ? 'plan' : plain ? 'plain' : 'letters'; views.querySelector('#plain').setAttribute('aria-pressed', plain); document.body.classList.toggle('surveying', !root.hidden); dirty = true; };
  const open = () => { if (!root.hidden) return; root.hidden = false; dispatchEvent(new Event('blur')); pick(names.map(([k, a]) => [Math.hypot(player.x - a.at[0], player.z - a.at[1]), k]).sort((a, b) => a[0] - b[0])[0][1]); sync(); root.focus({ preventScroll: true }); }, close = () => { root.hidden = true; sync(); };
  const flip = () => { plain = !plain; sync(); };
  views.querySelector('#plain').onclick = flip; views.querySelector('#plan').onclick = open; $('.shut').onclick = close; $('.cut').oninput = cut; $('.reach').onchange = () => { dirty = true; if ($('.reach').checked) scout(); };
  $('.tabs').onclick = (e) => { const k = e.target.dataset.area; if (k) pick(k); }; $('.go').onclick = () => { if (pin) { go(pin[0], pin[1], Math.min(S.plan.cut, 1e3)); close(); } };
  canvas.addEventListener('pointerdown', (e) => { dragged = { x: e.clientX, y: e.clientY, far: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { dirty = true; hover = spot(e); if (!dragged) return; const k = scale(), dx = e.clientX - dragged.x, dy = e.clientY - dragged.y; dragged.far += Math.hypot(dx, dy); if (dragged.far < 5) return; S.plan.x -= dx / k; S.plan.z -= dy / k; hold(); dragged.x = e.clientX; dragged.y = e.clientY; });
  canvas.addEventListener('pointerup', (e) => { if (dragged && dragged.far < 5) { pin = spot(e); $('.go').hidden = false; } dragged = null; dirty = true; });
  root.addEventListener('wheel', (e) => { e.preventDefault(); const a = spot(e); S.plan.half = clamp(S.plan.half * 1.15 ** clamp(e.deltaY / 100, -2, 2), 8, 700); const b = spot(e); S.plan.x += a[0] - b[0]; S.plan.z += a[1] - b[1]; hold(); dirty = true; }, { passive: false });
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || /^(text|url|search|)$/.test(e.target.type ?? '-') || e.target.tagName === 'SELECT') return; const k = e.key.toLowerCase(), was = !root.hidden; if (!e.repeat && k === 'b') was ? close() : open(); else if (!e.repeat && k === 'v' && !was) flip(); else if (was && k === 'escape') close(); if (was && !['tab', 'enter', ' ', 'arrowleft', 'arrowright'].includes(k)) e.stopImmediatePropagation(); }, true);
  addEventListener('resize', () => (dirty = true)); Object.defineProperties(S, { isOpen: { get: () => !root.hidden }, stale: { get: () => dirty } }); /* digambar ulang hanya kalau ada yang berubah */ return Object.assign(S, { draw, touch: () => (dirty = true), pick, open, close, found });
}
