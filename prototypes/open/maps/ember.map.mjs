// The Ember Flats: dataran terbuka dengan celah lahar. The Cinderworks di selatan, The Glass Nave di utara.
import { M } from '../materials.mjs';
/** Celah lahar: garis tengah dan setengah lebar. Putus-putus, jadi selalu ada jalan memutar. */
export const RIFTS = [
  { w: 2.6, line: [[-118, -34], [-92, -26], [-74, -38], [-50, -28], [-34, -34]] },
  { w: 3.2, line: [[38, -92], [30, -70], [44, -52], [40, -34]] },
  { w: 2.8, line: [[34, 14], [56, 8], [74, 18], [98, 10], [120, 20]] },
  { w: 3.4, line: [[-14, 44], [-30, 56], [-26, 76], [-44, 92], [-40, 116]] },
  { w: 2.4, line: [[20, 62], [34, 78], [30, 100]] },
  { w: 2.2, line: [[-104, 34], [-84, 44], [-66, 38]] },
];
/** Lempeng batu yang melintasi celah: x, z, setengah panjang, setengah lebar, putaran. */
export const BRIDGES = [[-62, -33, 5.4, 2, 1.18], [65, 13.4, 5.6, 2.1, 1.1], [-28.2, 66, 6, 2.2, 0.2]];
/** Tempat datar: x, z, jari-jari datar, tinggi. */
const PADS = [[0, 0, 26, 0], [-20, 30, 8, 0.4], [56, 48, 20, 0.6], [-62, 14, 17, 0.2]];
/** Timbunan terak yang bisa didaki: x, z, jari-jari, tinggi. */
const HEAPS = [[-100, -92, 26, 13], [98, -96, 24, 11], [102, 92, 26, 13], [-98, 98, 22, 10], [70, 96, 14, 6], [-58, 60, 12, 5], [26, -34, 9, 3.4], [-92, -6, 13, 5]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const seg = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return [Math.hypot(x - ax - dx * t, z - az - dz * t), t]; };
/** Jarak ke tepi celah terdekat: negatif = di dalam celah. Ujung celah meruncing. */
export function rift(x, z) {
  let best = 1e3;
  for (const { w, line } of RIFTS) for (let i = 1; i < line.length; i++) {
    const [d, t] = seg(x, z, line[i - 1], line[i]), end = Math.min(i === 1 ? t * 1.6 : 1, i === line.length - 1 ? (1 - t) * 1.6 : 1);
    best = Math.min(best, d - w * (0.25 + 0.75 * Math.min(1, end)));
  }
  return best + (noise(x * 0.45, z * 0.45) - 0.5) * 1.6;
}
const swell = (x, z) => (noise(x * 0.021 + 5, z * 0.021) - 0.5) * 7 + (noise(x * 0.07, z * 0.07 + 9) - 0.5) * 1.6 + smooth(118, 158, Math.hypot(x, z)) * (3 + noise(x * 0.035 + 40, z * 0.035) * 13);
/** Tinggi tanah tanpa celah; lahar mengalir 1,5 unit di bawahnya. */
export function plain(x, z) { let y = swell(x, z); for (const [px, pz, r, h] of PADS) { const k = 1 - smooth(r, r + 16, Math.hypot(x - px, z - pz)); y += (h - y) * k; } for (const [hx, hz, r, h] of HEAPS) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 1.3) y += h * smooth(1.05, 0.1, d + (noise(x * 0.3, z * 0.3) - 0.5) * 0.3); } return y; }
export const height = (x, z) => plain(x, z) - 3.6 * smooth(0.5, -1.1, rift(x, z));
export const onBridge = (x, z) => BRIDGES.find(([bx, bz, l, w, a]) => { const dx = x - bx, dz = z - bz, c = Math.cos(a), s = Math.sin(a); return Math.abs(dx * c - dz * s) < l && Math.abs(dx * s + dz * c) < w; });
export const LAMPS = [[-22, 32], [-13, 27], [9.5, -15], [47, 36], [-58, -27], [61, 20], [-23, 72], [4, 84], [2, -84]].map(([x, z]) => [x, plain(x, z) + 3.2, z]);
export default {
  title: 'The Ember Flats', edge: 130, land: height, start: { x: 0, z: -118, yaw: 0, pitch: 5 }, drop: 3, weather: 'ash', zenith: [0.03, 0.02, 0.022], clouds: [0.13, 0.065, 0.045], stars: 0,
  places: [['sela roda gigi', 10, 0], ['rumah tuang', 56, 54], ['kemah penjaga api', -20, 28], ['jembatan barat', -62, -33], ['jembatan timur', 65, 13.4], ['jembatan selatan', -28.2, 66], ['dalam pipa roboh', -34, -70], ['puncak timbunan', 70, 96]],
  cover: (x, z) => [HEAPS.some(([hx, hz, r]) => Math.hypot(x - hx, z - hz) < r * 0.8) ? M.ash : M.own1, 1],
  moon: [-0.52, 0.6, -0.6], moonlight: [1.02, 0.7, 0.52], ambient: [0.21, 0.13, 0.105],
  haze: `return vec3(.12,.055,.036)+vec3(.24,.085,.024)*smoothstep(-.3,1.,d.z);`,
  skyline: `return .012+.03*vn(vec2(a*6.,2.))+.008*vn(vec2(a*27.,5.));`,
  base: { [M.own0]: [1, 0.34, 0.1], [M.own1]: [0.36, 0.32, 0.34], [M.ash]: [0.46, 0.42, 0.43], [M.iron]: [1.05, 0.7, 0.56] }, letters: { [M.own0]: 4, [M.own1]: 1, [M.ash]: 1 },
  // 24 = lahar yang mengalir pelan, 25 = kerak tanah dengan retakan menyala
  surface: `if(m==24){float a=vn(p.xz*.55+vec2(uTime*.05,0.)),b=vn(p.xz*1.7-uTime*.09);d=.3;glow+=mix(vec3(.55,.09,.015),vec3(1.7,.62,.12),smoothstep(.3,.75,a*.65+b*.35));}
if(m==25){vec2 q=p.xz*.16+(vec2(vn(p.xz*.5),vn(p.xz*.5+9.))-.5)*.35,c=floor(q);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=c+vec2(x,y);float r=length(o+.5+(vec2(h21(o),h21(o+9.))-.5)*.8-q);if(r<a){b=a;a=r;}else b=min(b,r);}
float e=b-a,w=.05+px*.10,hot=smoothstep(.50,.72,vn(p.xz*.035+4.)),k=smoothstep(w,w*.3,e);d=mix(.55+.5*fbm(p.xz*.7),.25,k);glow+=vec3(1.25,.36,.06)*k*hot*(.75+.25*sin(uTime*.7+p.x*.2+p.z*.13));}`,
};
