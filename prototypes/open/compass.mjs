// Kompas kecil di atas layar: pita arah yang bergeser mengikuti kamera, dengan tanda dan nama area di arahnya.
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), RAD = Math.PI / 180, POINTS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
const CSS = `#compass{position:fixed;left:50%;top:12px;width:340px;height:58px;transform:translateX(-50%);pointer-events:none;z-index:1}@media (max-width:1000px){#compass{width:270px}}@media (max-width:720px){#compass{top:62px;width:min(300px,86vw)}}`;
/** areas = [{ key, title, x, z, r, tint }], found = Set kunci area yang sudah ditemukan. Dari yang belum, hanya yang terdekat ditunjuk, sebagai "???". update({ x, z, yaw }) di koordinat dunia, yaw = arah kamera (0 = utara, + ke timur, radian). */
export function createCompass(areas, found) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const el = Object.assign(document.createElement('canvas'), { id: 'compass' }), c = el.getContext('2d'); el.setAttribute('aria-hidden', 'true'); document.body.append(el);
  let was = '', w = 0; const measure = () => { w = el.clientWidth; was = ''; }; addEventListener('resize', measure); measure();
  return { update({ x, z, yaw }) {
    const dpr = Math.min(devicePixelRatio || 1, 2), key = `${yaw.toFixed(3)},${x.toFixed(0)},${z.toFixed(0)}`
      + `,${dpr},${found.size}`; if (key === was) return; was = key;
    el.width = w * dpr; el.height = 58 * dpr; c.scale(dpr, dpr); c.textAlign = 'center'; c.textBaseline = 'middle';
    const back = c.createRadialGradient(w / 2, 0, 0, w / 2, 0, w / 2); back.addColorStop(0, '#0a0908b0'); back.addColorStop(0.6, '#0a090870'); back.addColorStop(1, '#0a090800'); c.save(); c.scale(1, 0.42); c.fillStyle = back; c.fillRect(0, 0, w, 140); c.restore();
    c.shadowColor = '#000'; c.shadowBlur = 5; const half = w / 2, px = half / (72 * RAD), text = (t, off, y, font, color) => { const f = Math.min(1, (1 - Math.abs(off) / half) * 3); if (f <= 0) return; c.globalAlpha = f; c.font = font; c.fillStyle = color; c.fillText(t, half + off, y); c.globalAlpha = 1; };
    for (let d = 0; d < 360; d += 15) { const off = wrap(d * RAD - yaw) * px, p = POINTS[d]; if (p) text(p, off, 13, p.length > 1 ? '700 11px "JetBrains Mono",monospace' : '600 18px Cinzel,Georgia,serif', p === 'N' ? '#f2cf86' : p.length > 1 ? '#b0a083' : '#ead9b5'); else text('|', off, 13, '700 9px "JetBrains Mono",monospace', '#b0a083'); }
    // Area tempat tokoh berdiri tidak ditunjuk; nama hanya untuk yang paling lurus di depan, dan yang lebih dekat kalau searah.
    const range = (a) => Math.hypot(a.x - x, a.z - z), next = areas.filter((a) => !found.has(a.key)).sort((a, b) => range(a) - range(b))[0];
    let best = null; for (const a of areas) { const far = range(a), known = found.has(a.key); if (far <= a.r || (!known && a !== next)) continue; const off = wrap(Math.atan2(a.x - x, z - a.z) - yaw) * px; text('◆', off, 30, '700 11px "JetBrains Mono",monospace', known ? a.tint : '#ead9b5'); const rank = Math.abs(off) + far * 0.05; if (Math.abs(off) < half * 0.3 && (!best || rank < best.rank)) best = { a, off, rank }; }
    if (best) text(found.has(best.a.key) ? best.a.title : '???', best.off, 46, '600 13px Cinzel,Georgia,serif', '#ead9b5');
  } };
}
