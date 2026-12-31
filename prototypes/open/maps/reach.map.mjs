// The Buried Reach: tinggi pasir (y) dan data peta. Dipakai saat menyusun mesh dan saat bermain, tanpa Three.js.
import { M } from '../materials.mjs';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
/** Bukit bertepi tajam: landai di sisi angin (timur), curam di sisi barat. */
function ridge(x, z, kx, kz, w, o) {
  const p = x * kx + z * kz + w * noise(x * 0.018 + o, z * 0.022 + o), t = p - Math.floor(p);
  return (t < 0.64 ? smooth(0, 0.64, t) : 1 - smooth(0.64, 1, t)) * smooth(0.18, 0.75, noise(x * 0.026 + o + 9, z * 0.026));
}
/** Tempat yang digali atau dipijak orang: pasirnya hampir rata. [x, z, jari-jari x, jari-jari z] */
const FLAT = [[-14, 4, 34, 15], [27, -6, 17, 12], [-4, -29, 26, 10]];
export function land(x, z) {
  const r = Math.hypot(x, z), out = smooth(80, 150, r);
  let calm = 1; for (const [cx, cz, rx, rz] of FLAT) calm = Math.min(calm, mix(0.06, 1, smooth(0.65, 1.5, Math.hypot((x - cx) / rx, (z - cz) / rz))));
  const dune = 4.7 * ridge(x, z, 0.03, 0.012, 1.3, 3) + 1.5 * ridge(x, z, 0.022, -0.055, 0.9, 40) + out * 5.5 * ridge(x, z, 0.014, 0.007, 0.7, 17); // makin ke luar makin besar
  // Pasir menumpuk di sisi bangunan besar; lekukan = parit galian di depan jendela dan di depan wajah.
  const pile = 2.9 * bump(x, z, 9, -36, 9, 9) + 3 * bump(x, z, -30, -30, 12, 7) + 2.6 * bump(x, z, 44, -28, 11, 9) + 4.2 * bump(x, z, -60, -36, 12, 12) + 1.9 * bump(x, z, 36, -31, 9, 8) + 2.6 * bump(x, z, 70, 27, 11, 8);
  const pit = 1.5 * bump(x, z, -18, -6, 12, 4.5) + 1.1 * bump(x, z, 27, -7, 7, 4);
  return 0.5 + dune * calm + pile - pit + 0.35 * noise(x * 0.12, z * 0.12);
}
export const DARK = M.own0; // rongga gelap: jendela dan isi menara
export default {
  title: 'The Buried Reach', edge: 150, land, cover: () => [M.sand, 1], start: { x: -140, z: 14, yaw: 90 }, drop: 3,
  // Matahari rendah dari timur menembus debu; badai berdiri di ujung timur.
  moon: [0.8, 0.4, 0.34], moonlight: [1.45, 1.22, 0.88], ambient: [0.235, 0.2, 0.175], fog: 0.9, weather: 'sand', stars: 0, zenith: [0.3, 0.225, 0.145], clouds: [0.42, 0.32, 0.2],
  places: [['mawar', -18, -4], ['belakang mawar', -18, -28], ['wajah', 28, -3], ['belakang kepala', 30, -32], ['kubah', -44, -50], ['menara utama utara', -5, -54], ['lengkungan', -72, 26], ['menara rebah', 66, 26], ['celah tembok', 33, -44], ['selatan', -14, 112], ['gapura', 112, 34], ['utara', 4, -104]],
  base: { [M.wall]: [0.7, 0.61, 0.5], [M.trim]: [1.12, 1, 0.82], [M.carved]: [0.42, 0.32, 0.24], [M.rock]: [0.62, 0.54, 0.45], [M.sand]: [0.8, 0.65, 0.47], [M.cloth]: [0.52, 0.2, 0.14], [DARK]: [0.05, 0.045, 0.05] },
  surface: `if(m==17){float w=vn(p.xz*vec2(.08,.13)),r=sin(p.x*.8+p.z*2.3+6.*vn(p.xz*vec2(.14,.24)))*.5+.5;d=.34+.5*fbm(p.xz*vec2(.05,.1))+.34*r*smoothstep(.3,.75,w)*smoothstep(.35,.05,px);hue=mix(vec3(1.),vec3(.86,.8,.78),smoothstep(.45,.7,w));}`, // riak pasir, sebagian tertiup rata
  // Barat: fasad The Glass Nave. Timur: tidak ada apa-apa selain badai.
  skyline: `float r=.012+.03*vn(vec2(a*4.,1.))+.008*vn(vec2(a*19.,4.)),w=a+1.5708;if(abs(w)<.09)r=max(r,.10+.012*step(.5,fract(w*22.)));if(abs(w-.10)<.012)r=max(r,.135);return r;`,
  haze: `float e=smoothstep(.1,1.,d.x),w=smoothstep(.2,1.,-d.x);vec3 c=vec3(.62,.49,.32);c=mix(c,vec3(.85,.66,.40),e);c=mix(c,vec3(.33,.28,.23),w);float a=atan(d.z,d.x),s=smoothstep(.75,.3,abs(a))*smoothstep(.62,.1,d.y-.12*vn(vec2(a*7.,3.)));return mix(c,vec3(.27,.15,.075)*(.6+.8*vn(vec2(a*9.,d.y*12.))),s*.85);`,
};
