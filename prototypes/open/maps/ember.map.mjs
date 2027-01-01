// The Ember Flats: dataran terbuka dengan celah lahar. The Cinderworks di selatan, The Glass Nave di utara.
import { M } from '../materials.mjs';
/** Celah lahar: garis tengah dan setengah lebar. Putus-putus, jadi selalu ada jalan memutar. */
export const RIFTS = [
  { w: 4.2, line: [[-33, 36], [-35, 24], [-56, 10], [-82, 6], [-102, -16], [-126, -28]] },
  { w: 4.2, line: [[33, 36], [35, 24], [58, 6], [84, 10], [104, -10], [127, -14]] },
  { w: 2.8, line: [[-112, -62], [-90, -56], [-74, -68], [-50, -58]] },
  { w: 3, line: [[34, -98], [27, -80], [40, -62], [36, -46]] },
];
/** Lempeng batu yang melintasi celah: x, z, setengah panjang, setengah lebar, putaran. */
export const BRIDGES = [[-69, 8, 8, 2.6, 1.72], [71, 8, 8, 2.6, 1.42]];
/** Ukuran The Cinderworks yang dipakai bentuk dan cahaya: lantai aula, pilar, mulut tungku [z, setengah lebar, tinggi], pedang [z, ujung, gagang], tuangan. */
export const FLOOR = 7, PIERS = [72, 94, 116, 138, 158], MOUTH = [162, 27, 84], SWORD = [134, 11, 47], POUR = [30, 60, 88];
/** Tempat datar: x, z, jari-jari datar, tinggi. */
const PADS = [[0, 20, 30, -0.6], [0, 90, 78, -1.5], [-84, -34, 20, 0], [82, -46, 18, 0.2], [-48, 9, 9, 0], [49, 8, 9, 0]];
/** Timbunan terak yang bisa didaki: x, z, jari-jari, tinggi. */
const HEAPS = [[-98, -92, 28, 19], [100, -98, 26, 17], [-112, 18, 18, 9], [112, 20, 16, 8]];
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
export const LAMPS = [[-5, -60], [5, -30], [-5, 0], [5, 16], [-62, -4], [62, -4], [-70, -44], [70, -58], [4, -88]].map(([x, z]) => [x, plain(x, z) + 3.2, z]);
export default {
  title: 'The Ember Flats', edge: 130, land: height, grid: 2.8, start: { x: 0, z: -118, yaw: 0, pitch: 5 }, drop: 3, weather: 'ash', zenith: [0.03, 0.02, 0.022], clouds: [0.13, 0.065, 0.045], stars: 0,
  creatures: [{ kind: 'crow', n: 3, ground: [8, -60, 4], perches: [[-31, -54, 29.05], [31, -54, 29.99], [31, -92, 13.16], [-31, -92, 20.55], [-31, -16, 7.66]] }], // sengaja hanya beberapa: sepi menguatkan suasana
  indoors: [[-27, 56, 27, 170]],
  places: [['aula', 0, 100], ['jembatan barat', -69, 8], ['jembatan timur', 71, 8]],
  cover: (x, z) => [HEAPS.some(([hx, hz, r]) => Math.hypot(x - hx, z - hz) < r * 0.8) ? M.ash : M.own1, 1],
  moonlight: [0.90, 0.94, 1.04], ambient: [0.135, 0.148, 0.17],
  haze: `return vec3(.060,.067,.080)+vec3(.085,.045,.028)*smoothstep(.2,1.,d.z);`,
  base: { [M.own0]: [1, 0.34, 0.1], [M.own1]: [0.33, 0.35, 0.38], [M.ash]: [0.44, 0.45, 0.47], [M.iron]: [0.70, 0.73, 0.79], [M.trim]: [1.2, 1.2, 1.22], [M.own2]: [0.4, 0.3, 0.3], [M.own3]: [1, 0.4, 0.12] }, letters: { [M.own0]: 4, [M.own1]: 1, [M.ash]: 1, [M.own2]: 1, [M.own3]: 4 },
  // Aliran terak beku dari tungku: kulitnya licin dan berlipat melengkung searah aliran, tepinya masih membara redup.
  way: { w: 2.1, to: [[0, -90], [0, 20]], draw: `float e=k+(vn(w*.35+7.)-.5)*1.5+(vn(w*1.3)-.5)*.4,bed=smoothstep(.12,-.12,e)*on;
    float x=clamp(u/2.1,0.,1.),q=s*.85+x*x*1.5+(vn(w*.6)-.5)*1.6,f=fract(q),fold=mix(smoothstep(0.,.30,f)*smoothstep(1.,.72,f),.62,smoothstep(.06,.28,px)),h=h21(vec2(floor(q),3.));
    glow*=1.-bed;d=mix(d,(.42+.50*fold)*(.86+.28*h),bed);hue=mix(hue,vec3(1.34,1.26,1.20)*(m==1||m==11?.48:1.),bed);glow+=vec3(.045,.042,.042)*bed*fold;
    float lip=smoothstep(.34+px,.02,abs(e))*on;glow+=vec3(.80,.23,.042)*lip*(.20+.45*smoothstep(.35,.7,vn(w*.11+3.)))*(.85+.15*sin(uTime*.6+s*.3));` },
  // 24 = lahar yang mengalir pelan, 25 = kerak tanah dengan retakan menyala
  surface: `if(m==24){float a=vn(p.xz*.55+vec2(uTime*.05,0.)),b=vn(p.xz*1.7-uTime*.09);d=.3;glow+=mix(vec3(.55,.09,.015),vec3(1.7,.62,.12),smoothstep(.3,.75,a*.65+b*.35));}
if(m==25){vec2 q=p.xz*.16+(vec2(vn(p.xz*.5),vn(p.xz*.5+9.))-.5)*.35,c=floor(q);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=c+vec2(x,y);float r=length(o+.5+(vec2(h21(o),h21(o+9.))-.5)*.8-q);if(r<a){b=a;a=r;}else b=min(b,r);}
float e=b-a,w=.05+px*.10,hot=smoothstep(.62,.80,vn(p.xz*.035+4.)),k=smoothstep(w,w*.3,e);d=mix(.70+.22*fbm(p.xz*.35),.34,k);glow+=vec3(1.25,.36,.06)*k*hot*(.75+.25*sin(uTime*.7+p.x*.2+p.z*.13));}
if(m==26){vec3 v=normalize(p+vec3(0.,0.,430.)-uEye);bool up=p.y<232.5&&p.y>231.5;vec2 q=up?p.xz:vec2(p.x,p.y*1.6+90.);float a=fbm(q*.011+vec2(uTime*.012,0.))*.62+vn(q*.045+vec2(uTime*.05,-uTime*.02))*.38,e=smoothstep(248.,170.,abs(p.x))*(up?smoothstep(40.,110.,p.z):smoothstep(130.,190.,p.y));d=0.;hue=vec3(0.);vec3 w=p+vec3(0.,0.,430.),f=fog(vec3(0.),w);glow+=(mix(sky(v,false),mix(vec3(.040,.043,.050),vec3(.135,.120,.115),smoothstep(.42,.75,a)),e*smoothstep(.30,.50,a))-f)/max(.02,1.-mist(w));}
if(m==27){float a=vn(vec2((p.x+p.z)*.8,p.y*.22+uTime*.9)),b=vn(vec2((p.x-p.z)*2.1,p.y*.7+uTime*1.6));bool big=p.z>150.;if(big){a=vn(vec2(p.x*.16,p.y*.07-uTime*.35));b=vn(vec2(p.x*.5,p.y*.2-uTime*.8));}float k=a*.62+b*.38;d=.3;if(big){float t=k+.24-p.y*.0042;glow+=mix(mix(vec3(.16,.022,.012),vec3(1.0,.24,.04),smoothstep(.12,.52,t)),vec3(1.8,1.12,.46),smoothstep(.52,.95,t));}else glow+=mix(vec3(.75,.15,.025),vec3(1.75,.86,.26),smoothstep(.25,.72,k+.05));}
if(m!=24&&m<26){bool inside=abs(p.x)<80.&&p.z>44.&&p.z<165.&&p.y<170.;vec3 a=vec3(1.2,.55,.22);
if((m==3||m==4)&&n.y<.9)d=mix(d,m==4?1.05:.88,.5);
if(inside){if(p.y>118.)hue*=.45;bool floor_=n.y>.9&&p.y<7.3;if(floor_){d*=abs(p.x)<6.5?1.15:.62;}
vec3 q=vec3(0.,40.,160.)-p,t=vec3(30.,clamp(p.y,8.,62.),88.)-p;float sx=(p.x<0.?-30.:30.)-p.x,l=length(q),e=length(vec2(sx,p.y-4.)),r=length(t),w=.25+.8*d;
glow+=a*w*(pow(max(0.,dot(n,q/l)),1.5)*exp(-l*.021)*.95+(floor_?0.:max(0.,.2-n.y*.5+.5*max(0.,n.x*sign(sx))))*exp(-e*.16)*.7+max(0.,dot(n,t/r))*exp(-r*.085)*.9);
glow+=vec3(.150,.168,.200)*w*(.42+.38*n.y+.35*max(0.,n.x*sign(p.x))+.25*max(0.,-n.z))*mix(.8,1.25,smoothstep(8.,80.,p.y));}
else{float g=length(vec2(max(0.,abs(p.x)-19.),p.z-44.)),h=length(vec2(abs(p.x)-33.,p.z-30.));glow+=a*(.2+.8*d)*(step(p.z,48.)*exp(-g*.10)*smoothstep(60.,8.,p.y)*.28+exp(-h*.15)*smoothstep(40.,0.,p.y)*.45*(.4+.6*max(0.,-n.z)));
vec3 c=vec3(78.,2.,-46.)-p;float o=length(c);if(o<34.)glow+=a*(.3+.7*d)*(.25+.75*max(0.,dot(n,c/o)))*exp(-o*.10)*.9;
if(p.z>10.&&m!=25)glow+=vec3(.085,.095,.115)*d*(.55-.45*n.z)*smoothstep(8.,60.,p.y);}
if(m==7&&abs(p.x)<17.&&abs(p.z-134.)<4.&&p.y>10.6&&p.y<76.){float h=smoothstep(32.,11.,p.y+vn(p.xy*.3)*8.);d*=.5;glow*=.35;glow+=mix(vec3(.0),vec3(1.8,1.25,.62),h*h);}
if(p.y>120.&&p.z>66.&&!inside){vec3 v=normalize(uEye-vec3(0.,0.,430.)-p);float k=smoothstep(140.,215.,p.y+(vn(p.xy*.06+uTime*.03)-.5)*50.);d*=1.-k;hue*=1.-k;vec3 w=p+vec3(0.,0.,430.),f=fog(vec3(0.),w);glow=mix(glow,(sky(-v,false)-f)/max(.02,1.-mist(w)),k);}}`,
};
