// The Broken Span: jurang memanjang utara-selatan yang landai di kedua ujungnya, jembatan raksasa yang patah di z 0. Tanpa Three.js.
// Tiga cara menyeberang: titian tali, dasar jurang di bawah jembatan, atau memutari ujung jurang.
import { M } from '../materials.mjs';
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const ridge = (x, z) => { let s = 0, a = 0.5; for (let i = 0, k = 1; i < 4; i++, k *= 2.07, a *= 0.5) s += a * (1 - Math.abs(vn(x * k + i * 17, z * k + 5) * 2 - 1)); return s; };
const DEEP = 44;
/** Garis tengah jurang, setengah lebar, dan dalamnya. */
export const axis = (z) => 10 * Math.sin(z * 0.028) + 4 * Math.sin(z * 0.07);
export const half = (z) => 26 + 3 * Math.sin(z * 0.05 + 1) + smooth(50, 115, z) * 16;
const deep = (z) => DEEP * (1 - smooth(14, 116, z)) * (1 - smooth(-24, -116, z));
export function land(x, z) {
  const d = Math.abs(x - axis(z)), w = half(z), rough = (ridge(x * 0.05, z * 0.06) - 0.6) * 8 * smooth(5, 16, Math.abs(z)), e = smooth(w - 6, w + 4, d + rough);
  const roll = (vn(x * 0.045 + 3, z * 0.045) - 0.5) * 5 + (vn(x * 0.16, z * 0.16) - 0.5) * 0.9, calm = Math.min(1, smooth(6, 20, Math.abs(z)) + smooth(60, 80, Math.abs(x))); // datar di sekitar jembatan
  // Gunung hanya di utara, dengan celah ke Stillbell Peak di x 44. Arah lain terbuka.
  const pass = smooth(7, 24, Math.abs(x - 44 - Math.sin(z * 0.06) * 4)), peak = smooth(-62, -124, z) * pass * (14 + ridge(x * 0.022 + 5, z * 0.03) * 46) * smooth(0, 26, d - 10), rise = smooth(-30, -120, z) * 9;
  return -deep(z) * (1 - e) + (roll * calm + rise + peak) * (0.25 + 0.75 * e) + (1 - e) * (vn(x * 0.2, z * 0.2) - 0.5) * 0.8;
}
/** Salju di tempat landai, batu di tebing. */
const cover = (x, z) => { const e = 0.8, up = 1 / Math.hypot(1, (land(x + e, z) - land(x - e, z)) / (2 * e), (land(x, z + e) - land(x, z - e)) / (2 * e)); return up > 0.74 + (vn(x * 0.3, z * 0.3) - 0.5) * 0.16 ? [M.snow, 1] : [M.rock, 1]; };
export default {
  title: 'The Broken Span', edge: 150, grid: 2, land, cover,
  start: { x: -50, z: 130, yaw: 180 },
  moon: [0.3, 0.62, -0.72], moonlight: [0.82, 0.9, 1.02], ambient: [0.2, 0.235, 0.3], weather: 'snow', drop: 1.6,
  places: [['ujung timur jembatan', 40, 0], ['dasar jurang', 6, 32], ['perkemahan', -7, -12], ['rumah jaga', -66, -43], ['puncak undakan', -58, 39], ['celah utara', 44, -140]],
  // Salju: gundukan tertiup angin, berombak. Tebing: lapisan batu mendatar. Salju tipis di sisi atas batu.
  surface: `if(m==16){float w=fbm(p.xz*vec2(.07,.11)+4.),r=vn(vec2(p.x*.55+p.z*.25+w*5.,p.z*1.5-p.x*.3)),f=smoothstep(.5,.06,px);d=min(.32+.56*w+.34*(r-.5)*f,.86);hue=mix(vec3(.84,.93,1.06),vec3(1.06,1.08,1.16),smoothstep(.45,.8,d));}
    else if(m==14){float b=vn(vec2(p.y*.85+fbm(p.xz*.12)*4.,(p.x+p.z)*.09)),c=vn(vec2((p.x-p.z)*.7,p.y*.16));d=.42+.55*b+.4*c;hue=vec3(1.02,1.05,1.12);if(n.y>.45&&b>.62){d=1.05;hue=vec3(1.15,1.22,1.32);}}
    else if(m>=2&&m<=4&&n.y>.6){float s=smoothstep(.34,.62,fbm(p.xz*.5+p.y*.3)+(m==2?-.12:.06));d=mix(d,1.,s);hue=mix(hue,vec3(1.14,1.22,1.34),s);}`,
  // Menara Stillbell yang terbelah, kecil di atas punggung gunung utara; arah lain hanya bukit rendah.
  skyline: `float r=.02+.03*vn(vec2(a*5.,1.))+.012*vn(vec2(a*23.,4.)),q=abs(a-.12);r=max(r,.085-q*.2+.02*vn(vec2(a*34.,8.)));return max(r,max(step(abs(a-.108),.008)*.21,step(abs(a-.134),.006)*.185));`,
  haze: `float n=smoothstep(.2,1.,-d.z);return vec3(.15,.185,.25)+n*vec3(.09,.125,.18)+smoothstep(.3,1.,d.z)*vec3(.05,.04,.03);`,
};
