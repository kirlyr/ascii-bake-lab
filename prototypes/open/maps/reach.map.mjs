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
export function land(x, z) {
  const r = Math.hypot(x, z), out = smooth(90, 150, r), hall = smooth(62, 40, Math.abs(z)) * smooth(-22, 2, x) * smooth(150, 146, x), court = smooth(78, 50, Math.abs(z - 4)) * smooth(-150, -120, x);
  const dune = (4.7 * ridge(x, z, 0.03, 0.012, 1.3, 3) + 1.5 * ridge(x, z, 0.022, -0.055, 0.9, 40)) * mix(1, 0.16, court) + out * 5.5 * ridge(x, z, 0.014, 0.007, 0.7, 17);
  // Pasir menumpuk ke arah para penjaga terluar dan di samping badan aula.
  const pile = 9 * smooth(60, 118, Math.abs(z)) * smooth(60, -70, x) * smooth(150, 120, r) + 13 * bump(x, z, 92, 0, 46, 58);
  return (0.4 + dune + pile + 0.35 * noise(x * 0.12, z * 0.12)) * (1 - hall);
}
export const DARK = M.own0; // rongga gelap: jendela dan isi menara
export default {
  title: 'The Buried Reach', edge: 150, grid: 2.9, land, cover: () => [M.sand, 1], start: { x: -140, z: 14, yaw: 90, pitch: -8 }, drop: 3,
  // Matahari rendah dari timur menembus debu; badai berdiri di ujung timur.
  moon: [-0.36, 0.52, 0.78], moonlight: [1.3, 1.06, 0.74], ambient: [0.2, 0.17, 0.155], fog: 0.36, weather: 'sand', stars: 0, zenith: [0.17, 0.135, 0.115], clouds: [0.36, 0.26, 0.16],
  creatures: [{ kind: 'fox', n: 1, home: [-84, -8, 18] }, { kind: 'lizard', n: 5, home: [-98, 20, 9] }, { kind: 'lizard', n: 3, home: [-60, -12, 7] }],
  indoors: [[-5, -23, 146, 23]],
  places: [['pintu', -8, 0], ['tengah aula', 45, 0], ['lempeng', 120, 0], ['bahu ratu', 14, -25], ['tenda', -46, 20], ['belakang tembok utara', -20, -128], ['belakang tembok selatan', -20, 130], ['belakang aula', 136, 48]],
  base: { [M.wall]: [0.7, 0.61, 0.5], [M.trim]: [1.12, 1, 0.82], [M.carved]: [0.42, 0.32, 0.24], [M.rock]: [0.62, 0.54, 0.45], [M.sand]: [0.8, 0.65, 0.47], [M.wood]: [0.44, 0.34, 0.25], [M.cloth]: [0.52, 0.2, 0.14], [DARK]: [0.05, 0.045, 0.05] },
  // Tikar anyaman para penggali: dibentangkan sambung-menyambung di atas pasir, tepinya merah pudar, sebagian tertimbun.
  way: { w: 1.5, to: [[-110, 7], [-60, 1], [-12, 0]], draw: `float id=floor(s/4.2),f=fract(s/4.2)*4.2,e=k+(h21(vec2(id,3.))-.5)*.35,cut=min(f,4.2-f)-.14,cover=fbm(w*.33+5.)+.22*smoothstep(-.7,.1,e);
    if(e<0.&&cut>0.&&cover<.66&&on>.5){m=17;glow=vec3(0.);float weave=mix(.5+.5*step(.5,fract(s*1.6+.5*floor(u*3.2))),.8,smoothstep(.05,.2,px)),band=max(smoothstep(-.42,-.34,e),smoothstep(.55,.45,cut)*step(.18,cut));d=(.66+.22*weave)*(.86+.2*h21(vec2(id,8.)))*mix(.7,1.,smoothstep(.70,.55,cover+.1));hue=mix(vec3(1.22,1.24,1.18),vec3(.78,.34,.27),band);}
    else if(e<.5)d*=mix(1.,.72,on*smoothstep(.5,.0,e));` },
  surface: `if(m==3&&p.x<45.&&p.x>5.&&abs(p.z)<27.&&p.y>78.&&p.y<140.){vec2 f=vec2(abs(p.z)/27.,(p.y-114.)/38.);float e=exp(-pow((f.x-.31)/.17,2.)-pow((f.y-.19)/.085,2.)),l=smoothstep(.17,.12,abs(f.x-.31))*exp(-pow((f.y-.07-.5*(f.x-.31)*(f.x-.31))/.022,2.)),b=smoothstep(.3,.2,f.x)*exp(-pow((f.y+.375)/.018,2.)),u=smoothstep(.2,.1,f.x)*exp(-pow((f.y+.23)/.035,2.)),s=exp(-pow((f.x-.2)/.05,2.))*smoothstep(.3,.1,f.y)*smoothstep(-.22,-.1,f.y);d=mix(d,1.,.5);hue*=.84*(1.-.6*e)*(1.-.75*l)*(1.-.85*b)*(1.-.5*u)*(1.-.45*s)*(1.-.5*smoothstep(.6,.95,f.x))*mix(.35,1.,smoothstep(-.86,-.66,f.y));}else if(m==3&&p.y>60.&&p.y<=78.&&abs(p.z)<40.&&p.x<45.)hue*=mix(.8,.35,smoothstep(60.,78.,p.y));if(p.x>14.&&p.x<145.&&abs(p.z)<28.&&p.y>-1.&&m!=6&&m!=24&&(p.y<61.||max(abs(p.x-45.),abs(p.z))<15.)){if(m==3)d=mix(d,.8,.6);float o=smoothstep(40.,125.,p.y),c=length(p.xz-vec2(45.,0.)),q=smoothstep(18.,21.,abs(p.z))*step(p.y,46.);vec3 s=normalize(vec3(45.,96.,0.)-p);float k=max(0.,dot(n,s));glow+=d*(vec3(1.,.82,.55)*(.16+1.5*o+1.5*k*exp(-c*c*.0035)+.55*k*exp(-c*.022))+vec3(1.,.5,.18)*q*(.12+.75*exp(-fract((p.y-1.)/15.)*3.2))*(.55+.45*sin(p.x*.8+floor(p.y/15.)*2.)));if(p.x>124.){glow+=d*vec3(1.,.74,.36)*(m==15?1.5*smoothstep(.25,.05,abs(fract(p.y*.4)-.5))*step(.28,h21(floor(vec2(p.z*.9,p.y*.4+.5))))+.12:.5*max(0.,.3-n.x)*exp(-length(vec2(p.z,p.y-22.))*.03));}}if(m==17){float w=vn(p.xz*vec2(.08,.13)),r=sin(p.x*.8+p.z*2.3+6.*vn(p.xz*vec2(.14,.24)))*.5+.5;d=.34+.5*fbm(p.xz*vec2(.05,.1))+.34*r*smoothstep(.3,.75,w)*smoothstep(.35,.05,px);hue=mix(vec3(1.),vec3(.86,.8,.78),smoothstep(.45,.7,w));}`, // riak pasir, sebagian tertiup rata
  // Barat: fasad The Glass Nave. Timur: tidak ada apa-apa selain badai.
  haze: `float e=smoothstep(.1,1.,d.x),w=smoothstep(.2,1.,-d.x);vec3 c=vec3(.46,.34,.21);c=mix(c,vec3(.50,.35,.20),e);c=mix(c,vec3(.33,.28,.23),w);float a=atan(d.z,d.x),s=smoothstep(.75,.3,abs(a))*smoothstep(.62,.1,d.y-.12*vn(vec2(a*7.,3.)));return mix(c,vec3(.27,.15,.075)*(.6+.8*vn(vec2(a*9.,d.y*12.))),s*.85);`,
};
