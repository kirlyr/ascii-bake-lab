// The Broken Span: jurang memanjang utara-selatan yang landai di kedua ujungnya, jembatan dua tingkat buatan raksasa di z 0. Tanpa Three.js.
// Tiga cara menyeberang: titian tali, dasar jurang di bawah jembatan, atau memutari ujung jurang.
import { M } from '../materials.mjs';
import { FROM_SPAN, PATHS as STILL_PATHS, surface as still } from './still.map.mjs';
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const ridge = (x, z) => { let s = 0, a = 0.5; for (let i = 0, k = 1; i < 4; i++, k *= 2.07, a *= 0.5) s += a * (1 - Math.abs(vn(x * k + i * 17, z * k + 5) * 2 - 1)); return s; };
const DEEP = 74;
/** Garis tengah jurang, setengah lebar, dan dalamnya. */
export const axis = (z) => 10 * Math.sin(z * 0.028) + 4 * Math.sin(z * 0.07);
export const half = (z) => 44 + 3 * Math.sin(z * 0.05 + 1) + smooth(60, 125, z) * 10;
const deep = (z) => DEEP * (1 - smooth(12, 140, z)) * (1 - smooth(-12, -138, z));
export function land(x, z) {
  const d = Math.abs(x - axis(z)), w = half(z), rough = (ridge(x * 0.05, z * 0.06) - 0.6) * 8 * smooth(24, 44, Math.abs(z)), e = smooth(w - 6, w + 4, d + rough);
  const roll = (vn(x * 0.045 + 3, z * 0.045) - 0.5) * 5 + (vn(x * 0.16, z * 0.16) - 0.5) * 0.9, calm = Math.min(1, smooth(36, 58, Math.abs(z)) + smooth(112, 140, Math.abs(x))); // datar di sekitar jembatan
  // Gunung hanya di utara, dengan celah ke Stillbell Peak di x 44. Arah lain terbuka.
  const pass = smooth(7, 24, Math.abs(x - 44 - Math.sin(z * 0.06) * 4)), peak = smooth(-62, -124, z) * pass * (14 + ridge(x * 0.022 + 5, z * 0.03) * 46) * smooth(0, 26, d - 10), rise = smooth(-30, -120, z) * 9;
  return -deep(z) * (1 - e) + (roll * calm + rise + peak) * (0.25 + 0.75 * e) + (1 - e) * (vn(x * 0.2, z * 0.2) - 0.5) * 0.8;
}
/** Salju di tempat landai, batu di tebing. */
const cover = (x, z) => { const e = 0.8, up = 1 / Math.hypot(1, (land(x + e, z) - land(x - e, z)) / (2 * e), (land(x, z + e) - land(x, z - e)) / (2 * e)); return up > 0.74 + (vn(x * 0.3, z * 0.3) - 0.5) * 0.16 ? [M.snow, 1] : [M.rock, 1]; };
/** Salju: gundukan panjang tertiup angin. Gradasinya dari kemiringan permukaan terhadap bulan; riak halus hanya di dekat kamera. hue sengaja di bawah 1: layar sudah jenuh pada salju yang lebih terang. */
const SNOW = `float h[3];float f=smoothstep(.4,.06,px);for(int i=0;i<MANY(3);i++){vec2 q=p.xz+vec2(i==1?.5:0.,i==2?.5:0.);float w=fbm(q*vec2(.055,.10)+4.);h[i]=w*7.+.55*vn(vec2(q.x*.22+q.y*.12+w*4.,q.y*.62-q.x*.14))+.10*f*vn(vec2(q.x*.7+w*9.,q.y*2.6-q.x*.5));}
    vec2 g=(vec2(h[1],h[2])-h[0])*2.;n=normalize(n+vec3(-g.x,0.,-g.y)*.85);float c=smoothstep(2.4,5.,h[0]),l=clamp(.5-dot(g,normalize(uMoon.xz))*.85,0.,1.);d=.16+.62*l+.26*c+.12*(h21(floor(p.xz*7.))-.5)*f;hue=mix(vec3(.50,.54,.60),vec3(.80,.73,.65),l*.6+c*.4);`;
/** Jejak kaki di salju: k = jarak ke tepi jalan. Tengahnya padat dan lebih gelap, tepinya gundukan pucat. */
export const TRAIL = `{float e=k+(vn(p.xz*.7)-.5)*1.1,t=smoothstep(.35,-.5,e),r=smoothstep(1.5,.5,e)*(1.-t);vec2 s=p.xz*vec2(1.5,1.25);s.x+=.5*mod(floor(s.y),2.);vec2 o=fract(s)-.5+(vec2(h21(floor(s)),h21(floor(s)+7.))-.5)*.3;float b=smoothstep(.34,.18,length(o*vec2(1.3,.9)))*smoothstep(.22,.05,px);d*=mix(1.,.64-.28*b,t);d+=.18*r;hue=mix(hue,vec3(.50,.51,.55),t);}`;
// Jalan setapak di dalam area (lokal), ditandai tongkat di span.scene.mjs.
export const PATHS = [[[-148, 8], [-128, 3], [-112, 0]], [[112, 0], [128, 0], [148, -8]], [[88, -14], [70, -48], [52, -84], [44, -148]], [[-88, 14], [-72, 48], [-50, 128], [-50, 148]]];
const pairs = (l) => l.flatMap((p) => p.slice(1).map((b, i) => [...p[i], ...b])), WAYS = pairs(PATHS), ALL = [...WAYS, ...pairs(STILL_PATHS)]; // jalan di sini, lalu di Stillbell Peak
const TRAILS = `const vec4 W[${ALL.length}]=vec4[](${ALL.map((v) => `vec4(${v.map((n) => n.toFixed(1)).join()})`).join()});for(int i=bell?${WAYS.length}:0;i<(bell?${ALL.length}:${WAYS.length});i++){vec2 a=W[i].zw-W[i].xy,b=w-W[i].xy;k=min(k,length(b-a*clamp(dot(b,a)/dot(a,a),0.,1.))-(bell?1.9:1.7));}`;
export default {
  title: 'The Broken Span', edge: 150, grid: 2, land, cover,
  start: { x: -50, z: 130, yaw: 180 },
  moon: [0.3, 0.62, -0.72], moonlight: [0.82, 0.9, 1.02], ambient: [0.2, 0.235, 0.3], weather: 'snow', drop: 1.6,
  creatures: [{ kind: 'eagle', n: 1, circle: [6, 84, 32, 15], looks: 95 }, { kind: 'deer', n: 5, home: [-94, 74, 20] }],
  places: [['ujung timur jembatan', 40, 0], ['dasar jurang', 6, 32], ['rumah jaga', -78, -57], ['celah utara', 44, -140], ['bagian patah di jalan atas', -20, 0]],
  // Salju: gundukan tertiup angin, berombak. Tebing: lapisan batu mendatar. Salju tipis di sisi atas batu.
  surface: `if(m==16||m==24){bool bell=m==24;vec2 w=p.xz;if(bell){m=16;p.xz+=${FROM_SPAN};}${SNOW}if(bell||uArea==2){float k=bell?9.:vK;${TRAILS}${TRAIL}}} // 24 = salju Stillbell Peak: salju yang sama, digambar sekali supaya shader tetap kecil
    else if(m==14){float b=vn(vec2(p.y*.85+fbm(p.xz*.12)*4.,(p.x+p.z)*.09)),c=vn(vec2((p.x-p.z)*.7,p.y*.16));d=.42+.55*b+.4*c;hue=vec3(1.02,1.05,1.12);if(n.y>.45&&b>.62){d=1.05;hue=vec3(1.15,1.22,1.32);}}
    else if(m>=2&&m<=4&&n.y>.6){float s=smoothstep(.34,.62,fbm(p.xz*.5+p.y*.3)+(m==2?-.16:.06));if(m==2)hue*=.72;d=mix(d,m==2?.45+.4*d:1.,s);hue=mix(hue,m==2?vec3(.80,.84,.90):vec3(1.14,1.22,1.34),s);}
    ${still}
    else if(m==25){d=.6;glow=vec3(1.5,.74,.24)*LAMP*(.55+.45*h21(floor(p.xz*1.3)+floor(p.y*.9)));}
    else if((m==3||m==4)&&p.y>-70.){vec2 q=abs(n.y)>.6?p.xz:vec2(dot(p.xz,vec2(n.z,-n.x)),p.y);float a=abs(fract(q.y/14.)-.5)*14.,s=smoothstep(.0,.5+px,7.-a);d*=mix(.45,1.,s)*(.7+.6*fbm(q*vec2(.11,.02)))*(1.+.9*max(0.,n.z)+.35*abs(n.x));
      if(abs(p.z)<34.&&abs(p.x)<116.&&p.y>-1.&&n.y<.6){float k=smoothstep(34.,18.,abs(p.z));glow+=d*k*(vec3(.30,.155,.055)*LAMP*exp(-p.y*.045)+vec3(.045,.06,.085)*smoothstep(8.,60.,p.y));} // lampu kota memantul ke kaki pilar, cahaya langit ke atasnya
      float c=smoothstep(112.,182.,p.y+26.*(fbm(p.xz*.03+vec2(uTime*.01,p.y*.03))-.5));if(c>0.){vec3 v=normalize(p-uEye);glow+=sky(v,false)*c;hue*=1.-c;if(c>.62)m=0;}}`,
  // Menara Stillbell yang terbelah, kecil di atas punggung gunung utara; arah lain hanya bukit rendah.
  haze: `float n=smoothstep(.2,1.,-d.z);return vec3(.15,.185,.25)+n*vec3(.09,.125,.18)+smoothstep(.3,1.,d.z)*vec3(.05,.04,.03);`,
};
