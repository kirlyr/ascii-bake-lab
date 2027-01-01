// Binatang: bentuk dari kode (tidak ada yang diunduh), digambar ke scene yang sama dengan bangunan, jadi ikut menjadi huruf. Perilakunya di flock.mjs (burung) dan herd.mjs (berkaki empat).
import { flock } from './flock.mjs';
import { herd } from './herd.mjs';
import { SX, SY } from './shaders.mjs';
import { newPose, steed } from './steed.mjs';
const WING = { crow: { s0: 0.1, elbow: 0.4 }, dove: { s0: 0.1, elbow: 0.4 }, eagle: { s0: 0.07, elbow: 0.42 } }; // pangkal dan siku sayap
/** Satu burung, panjang badan ±1, menghadap +z. Per titik: letak, letak saat sayap terlipat, [jarak dari pangkal sayap, bagian, warna]. Bagian: 0 badan, 1 sayap, 2 kepala (berputar di titik kedua), 3 kaki burung, 4 kaki yang mengayun, 5 ekor yang mengibas. Warna: 0 badan, 1 pucat, 2 paruh. */
function shape(kind) {
  const NECK = [0, 0.04, 0.26], eagle = kind === 'eagle', out = [], tri = (...v) => v.forEach((p) => out.push(...p)), v = (p, part = 0, tone = 0, f = p, s = 0) => [...p, ...f, s, part, tone], quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const rings = eagle ? [[-0.3, 0, 0.05, 0.035, 0], [-0.12, -0.01, 0.10, 0.08, 0], [0.08, -0.01, 0.125, 0.105, 0], [0.24, 0.01, 0.095, 0.09, 0], [0.32, 0.03, 0.07, 0.07, 1], [0.40, 0.05, 0.066, 0.064, 1], [0.46, 0.05, 0.04, 0.042, 1]]
    : [[-0.3, -0.01, 0.045, 0.035, 0], [-0.12, -0.01, 0.12, 0.10, 0], [0.06, 0, 0.15, 0.135, 0], [0.20, 0.03, 0.12, 0.12, 0], [0.29, 0.08, 0.085, 0.085, 0], [0.37, 0.12, 0.09, 0.088, 0], [0.45, 0.12, 0.05, 0.05, 0]];
  const N = 7, ring = ([z, y, rx, ry, tone]) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return v([Math.cos(a) * rx, y + Math.sin(a) * ry, z], z > 0.28 ? 2 : 0, tone, z > 0.28 ? NECK : undefined); });
  for (let i = 1; i < rings.length; i++) { const a = ring(rings[i - 1]), b = ring(rings[i]); for (let k = 0; k < N; k++) quad(a[k], a[(k + 1) % N], b[(k + 1) % N], b[k]); }
  { const [z, y] = rings.at(-1), a = ring([z, y, 0.036, eagle ? 0.042 : 0.034, 2]), tip = v(eagle ? [0, y - 0.055, z + 0.085] : [0, y - 0.03, z + (kind === 'dove' ? 0.07 : 0.17)], 2, 2, NECK); for (let k = 0; k < N; k++) tri(a[k], a[(k + 1) % N], tip); }
  { const w = eagle ? 0.17 : 0.13, z = eagle ? -0.58 : -0.66; for (const q of [-1, 1]) { tri(v([0, 0.01, -0.2]), v([q * w, 0, z + 0.05], 0, +eagle), v([0, 0.01, z], 0, +eagle)); tri(v([0, 0.01, -0.2]), v([q * 0.05, 0, -0.2]), v([q * w, 0, z + 0.05], 0, +eagle)); } } // ekor
  // Sayap: [jarak dari pangkal, tepi depan z, tepi belakang z]. Terlipat = lempeng di sisi badan, ujungnya sampai ekor.
  const { s0 } = WING[kind], ribs = eagle ? [[0, 0.17, -0.14], [0.2, 0.21, -0.17], [0.42, 0.22, -0.16], [0.64, 0.17, -0.12], [0.8, 0.11, -0.10]] : [[0, 0.16, -0.14], [0.2, 0.19, -0.17], [0.4, 0.19, -0.15], [0.6, 0.12, -0.13], [0.72, 0.07, -0.12]], span = eagle ? 1.16 : 1.05;
  for (const q of [-1, 1]) {
    const at = (s, z, tone = 0) => { const t = s / span, c = (0.2 - z) / 0.4; return v([q * (s0 + s), 0.05 - Math.abs(z) * 0.05, z], 1, tone, [q * (0.155 - 0.10 * t * t), 0.11 - c * 0.17 * (1 - t * 0.6) - t * 0.05, 0.2 - t * 0.78 - c * 0.05], s); };
    for (let i = 1; i < ribs.length; i++) { const [s, a, b] = ribs[i - 1], [t, c, d] = ribs[i], m = (p, r) => p + (r - p) * 0.62; quad(at(s, a), at(t, c), at(t, m(c, d)), at(s, m(a, b))); quad(at(s, m(a, b)), at(t, m(c, d)), at(t, d, +eagle), at(s, b, +eagle)); }
    const [s, a, b] = ribs.at(-1), n = eagle ? 6 : 5; for (let i = 0; i < n; i++) { const z0 = a + ((b - a) * i) / n, z1 = a + ((b - a) * (i + 0.86)) / n, t = i / (n - 1), far = span - t * t * (eagle ? 0.2 : 0.17), z = a - 0.02 - t * (eagle ? 0.42 : 0.36); tri(at(s, z0), at(far, z), at(s, z1)); tri(at(far, z), at(far - 0.04, z - 0.035), at(s, z1)); } // bulu ujung
    if (!eagle) { const x = q * 0.055; for (const [dx, dz] of [[0.022, 0], [0, 0.022]]) quad(v([x - dx, -0.08, 0.02 - dz], 3, 2), v([x + dx, -0.08, 0.02 + dz], 3, 2), v([x + dx, -0.3, 0.02 + dz], 3, 2), v([x - dx, -0.3, 0.02 - dz], 3, 2)); }
  }
  return new Float32Array(out);
}
/** Binatang berkaki empat: semuanya tabung yang melengkung. Titik tabung = [x, y, z, jari-jari]. */
function beast(kind) {
  const out = [], v = (p, part, tone, pivot, k) => out.push(...p, ...pivot, k, part, tone);
  const tube = (pts, part = 0, tone = 0, pivot = [0, 0, 0], k = 0, N = 6, flat = 1) => { // flat = lebar terhadap tinggi
    const rings = pts.map(([x, y, z, r], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], ty = b[1] - a[1], tz = b[2] - a[2], l = Math.hypot(ty, tz) || 1; return Array.from({ length: N }, (_, j) => { const w = (j / N) * Math.PI * 2, c = Math.cos(w) * r * flat, s = Math.sin(w) * r; return [x + c, y + (tz / l) * s, z - (ty / l) * s]; }); });
    const tones = Array.isArray(tone) ? tone : null; for (let i = 1; i < rings.length; i++) for (let j = 0; j < N; j++) { const [a, b, c, d] = [rings[i - 1][j], rings[i - 1][(j + 1) % N], rings[i][(j + 1) % N], rings[i][j]]; for (const p of [a, b, c, a, c, d]) v(p, part, tones ? tones[i - 1] : tone, pivot, k); }
  };
  const ear = (x, y, z, w, h, pivot, tilt = 0) => { for (const [dx, dz] of [[w, 0], [0, w]]) for (const p of [[x - dx, y, z - dz], [x + dx, y, z + dz], [x + tilt, y + h, z - 0.02]]) v(p, 2, 0, pivot, 0); };
  /** Empat kaki: [x, y pangkal, z depan, z belakang, tebal]. Kaki yang bersilangan bergerak bersama. */
  const legs = (x, y, front, back, r, tone, out_ = 0) => { for (const q of [-1, 1]) for (const [z, f] of [[front, 1], [back, -1]]) tube([[q * x, y, z, r * 1.5], [q * (x + out_), y * 0.5, z + (out_ ? 0 : f < 0 ? -0.07 * y : 0.02), r], [q * (x + out_), 0, z + (out_ ? 0.05 : 0), r * 0.9]], 4, tone, [0, y, z], q * f, 4); };
  if (kind === 'cat') {
    const n = [0, 0.56, 0.32]; tube([[0, 0.52, -0.46, 0.06], [0, 0.53, -0.36, 0.155], [0, 0.53, 0.05, 0.15], [0, 0.55, 0.3, 0.14], [0, 0.58, 0.42, 0.07]]); tube([[0, 0.58, 0.3, 0.1], [0, 0.70, 0.42, 0.13], [0, 0.73, 0.54, 0.145], [0, 0.70, 0.66, 0.10], [0, 0.68, 0.72, 0.04]], 2, 0, n); for (const q of [-1, 1]) ear(q * 0.085, 0.82, 0.5, 0.055, 0.14, n, q * 0.02);
    legs(0.085, 0.48, 0.26, -0.32, 0.04, 0); tube([[0, 0.57, -0.42, 0.05], [0, 0.66, -0.62, 0.05], [0, 0.88, -0.74, 0.05], [0, 1.10, -0.72, 0.045], [0, 1.2, -0.64, 0.03]], 5, 0, [0, 0.57, -0.42], 0, 5);
  } else if (kind === 'catSit') {
    const n = [0, 0.76, 0.06]; tube([[0, 0.02, -0.2, 0.17], [0, 0.18, -0.18, 0.23], [0, 0.42, -0.09, 0.19], [0, 0.68, 0.02, 0.135], [0, 0.82, 0.08, 0.09]]); tube([[0, 0.8, 0.05, 0.09], [0, 0.93, 0.08, 0.145], [0, 0.97, 0.18, 0.145], [0, 0.93, 0.28, 0.09], [0, 0.92, 0.33, 0.04]], 2, 0, n); for (const q of [-1, 1]) ear(q * 0.09, 1.06, 0.1, 0.06, 0.15, n, q * 0.02);
    for (const q of [-1, 1]) { tube([[q * 0.075, 0.5, 0.08, 0.06], [q * 0.075, 0.2, 0.13, 0.04], [q * 0.075, 0, 0.16, 0.05]], 0, 0, [0, 0, 0], 0, 4); tube([[q * 0.15, 0.2, -0.14, 0.1], [q * 0.17, 0.06, 0.02, 0.08], [q * 0.15, 0.03, 0.14, 0.04]], 0, 0, [0, 0, 0], 0, 5); }
    tube([[0.12, 0.05, -0.32, 0.05], [0.3, 0.05, -0.2, 0.05], [0.34, 0.05, 0.02, 0.05], [0.22, 0.05, 0.2, 0.035]], 5, 0, [0.12, 0.05, -0.32], 0, 5);
  } else if (kind === 'deer' || kind === 'stag') {
    const n = [0, 1.55, 0.55]; tube([[0, 1.5, -0.86, 0.1], [0, 1.47, -0.72, 0.29], [0, 1.4, -0.25, 0.30], [0, 1.4, 0.25, 0.33], [0, 1.48, 0.56, 0.26], [0, 1.52, 0.7, 0.12]], 0, [1, 0, 0, 0, 0], undefined, 0, 7, 0.82);
    tube([[0, 1.45, 0.5, 0.22], [0, 1.75, 0.72, 0.15], [0, 2.1, 0.88, 0.115], [0, 2.28, 0.98, 0.13], [0, 2.22, 1.16, 0.105], [0, 2.12, 1.36, 0.06], [0, 2.1, 1.4, 0.03]], 2, [0, 0, 0, 0, 0, 2], n); for (const q of [-1, 1]) ear(q * 0.13, 2.3, 0.92, 0.05, 0.16, n, q * 0.17);
    legs(0.17, 1.28, 0.46, -0.6, 0.055, 2); tube([[0, 1.55, -0.82, 0.07], [0, 1.4, -0.94, 0.07], [0, 1.28, -0.96, 0.03]], 5, 1, [0, 1.55, -0.82], 0, 5);
    if (kind === 'stag') for (const q of [-1, 1]) { const t = (...p) => tube(p.map(([x, y, z, r]) => [q * x, y, z, r]), 2, 1, n, 0, 4); t([0.07, 2.36, 0.92, 0.045], [0.24, 2.62, 0.78, 0.045], [0.44, 2.92, 0.74, 0.04], [0.46, 3.28, 0.86, 0.03]); t([0.16, 2.5, 0.85, 0.035], [0.2, 2.68, 1.1, 0.03]); t([0.36, 2.8, 0.75, 0.035], [0.62, 3.06, 0.7, 0.025]); t([0.45, 3.0, 0.77, 0.035], [0.32, 3.26, 0.72, 0.025]); }
  } else if (kind === 'fox') {
    const n = [0, 0.66, 0.36]; tube([[0, 0.62, -0.5, 0.07], [0, 0.62, -0.38, 0.16], [0, 0.61, 0.05, 0.155], [0, 0.64, 0.34, 0.16], [0, 0.68, 0.46, 0.08]]); tube([[0, 0.66, 0.34, 0.13], [0, 0.82, 0.5, 0.13], [0, 0.84, 0.62, 0.135], [0, 0.78, 0.76, 0.075], [0, 0.74, 0.94, 0.03]], 2, [0, 0, 0, 2], n); for (const q of [-1, 1]) ear(q * 0.11, 0.92, 0.55, 0.075, 0.3, n, q * 0.07);
    legs(0.085, 0.55, 0.3, -0.36, 0.04, 2); tube([[0, 0.62, -0.46, 0.06], [0, 0.6, -0.68, 0.13], [0, 0.56, -0.95, 0.16], [0, 0.54, -1.2, 0.13], [0, 0.55, -1.38, 0.03]], 5, [0, 0, 1, 1], [0, 0.62, -0.46]);
  } else {
    const n = [0, 0.15, 0.3]; tube([[0, 0.12, -0.42, 0.07], [0, 0.13, -0.2, 0.1], [0, 0.14, 0.12, 0.1], [0, 0.15, 0.3, 0.07]], 0, 0, undefined, 0, 6, 1.35); tube([[0, 0.15, 0.27, 0.07], [0, 0.18, 0.4, 0.085], [0, 0.17, 0.54, 0.06], [0, 0.16, 0.62, 0.02]], 2, 0, n, 0, 6, 1.2);
    legs(0.12, 0.14, 0.2, -0.32, 0.03, 0, 0.17); tube([[0, 0.12, -0.4, 0.07], [0.02, 0.08, -0.7, 0.05], [-0.05, 0.05, -1.0, 0.035], [0.02, 0.04, -1.25, 0.015]], 5, 0, [0, 0.12, -0.4], 0, 5);
  }
  return new Float32Array(out);
}
const SEE = 300, LEG = 0.3, COAT = { crow: [[0.20, 0.23, 0.31], [0.3, 0.34, 0.44], [0.42, 0.42, 0.44]], eagle: [[0.86, 0.63, 0.43], [1.5, 1.36, 1.12], [1.5, 0.98, 0.32]],
  dove: [[1.25, 1.22, 1.18], [1.3, 1.3, 1.3], [1.1, 0.7, 0.5]], cat: [[1.25, 1.05, 0.82]], deer: [[0.62, 0.42, 0.28], [1.35, 1.2, 1.0], [0.4, 0.28, 0.2]], fox: [[0.95, 0.55, 0.32], [3.6, 3.3, 2.9], [0.5, 0.36, 0.26]], lizard: [[0.42, 0.40, 0.24]] };
COAT.catSit = COAT.cat; COAT.stag = COAT.deer;
/** Terang saat dilihat dari atas, berlatar tanah: jauh dari 1 supaya binatangnya terpisah dari tanah di tempat tinggalnya. */
const DARK = { crow: 0.38, eagle: 1.5, dove: 3, cat: 1.3, catSit: 1.3, deer: 0.6, stag: 0.6, fox: 0.42, lizard: 0.4 };
/** Binatang roh (steed.mjs, ride.mjs): warna bulu dan cahaya tiap bagian, dan warna hurufnya kalau senjata tokoh tidak ber-rune. */
const SPIRIT = {
  blackstag: { dark: 0.9, ink: [1.6, 1.0, 0.28], coat: [[0.075, 0.07, 0.10], [1.2, 0.82, 0.3], [0.05, 0.045, 0.06], [0.30, 0.07, 0.07], [0.3, 0.2, 0.1], [1.3, 0.95, 0.4]], glow: [[0.012, 0.012, 0.02], [0.85, 0.52, 0.12], [0.02, 0.018, 0.02], [0, 0, 0], [0, 0, 0], [1.5, 0.95, 0.25]] },
  unicorn: { dark: 1.3, ink: [1.25, 1.22, 1.3], coat: [[1.25, 1.19, 1.14], [1.1, 1.05, 1.0], [1.0, 0.95, 0.92], [0.12, 0.18, 0.42], [0.4, 0.4, 0.5], [1.2, 1.25, 1.4]], glow: [[0.15, 0.14, 0.13], [0.85, 0.82, 0.82], [0.8, 0.78, 0.78], [0.02, 0.03, 0.08], [0, 0, 0], [1.1, 1.25, 1.6]] },
}, NONE = Array(18).fill(0);
/** Potongan shader bersama dari shaders.mjs. Sengaja kecil: tanpa peta bayangan dan tanpa bahan wilayah. */
export const creatureShaders = ({ COMMON, PLACE, PACKED, PACK }) => [`${COMMON}${PLACE}
layout(location=0) in vec3 aP;layout(location=1) in vec3 aF;layout(location=2) in vec3 aK;layout(location=3) in vec4 iAt;layout(location=4) in vec4 iTurn;layout(location=5) in vec4 iWing;uniform vec2 uBend;uniform vec3 uCoat[6],uGlow[6];uniform float uForm,uTall;uniform int uQuick;out float vH;out vec3 vP,vC,vE;float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
void main(){int part=int(aK.y+.5);vec3 p=aP;
  if(part==1){float s=min(aK.x,uBend.y),e=aK.x-s,q=sign(aP.x);p.x=q*(uBend.x+cos(iWing.x)*s+cos(iWing.x+iWing.y)*e);p.y+=sin(iWing.x)*s+sin(iWing.x+iWing.y)*e;p=mix(p,aF,iWing.z);}
  if(part==2)p.yz=rot(p.yz-aF.yz,iTurn.w)+aF.yz;if(part==4)p.yz=rot(p.yz-aF.yz,iWing.x*aK.x)+aF.yz;if(part==5)p.xz=rot(p.xz-aF.xz,iWing.y*2.)+aF.xz;
  if(part==6){float t=fract(uTime*.28+aK.x);p=aF+vec3(sin(uTime*1.3+aK.x*40.)*.18*t,t*.55,-t*1.3)+aP*(1.-t)*1.2;} // huruf yang lepas dari kuku, surai, dan ekor
  if(part!=3){p.xy=rot(p.xy,iTurn.z);p.yz=rot(p.yz,iTurn.y);}else p.y=mix(-.08,p.y,iWing.w);
  p.y+=${LEG}*iWing.w;float c=cos(iTurn.x),s=sin(iTurn.x);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)*iAt.w+iAt.xyz;vC=uCoat[int(aK.z+.5)];vE=uGlow[int(aK.z+.5)];vH=(p.y-iAt.y)/uTall;
  // Roh yang belum utuh: huruf lepas itu turun dari atas ke bagian yang sedang terisi, atau (uQuick) berlari dari sekeliling ke badannya.
  if(uForm<1.&&part==6){float id=float(gl_VertexID/3),l=uForm*1.36,t=fract(uTime*.32+aK.x);vec2 tip=vec2(float(gl_VertexID%3==0)-.5,float(gl_VertexID%3==1)-.4)*.17;
    if(uQuick==1){float w=h1(id+3.)*6.283,k=1.-uForm;k*=k;p=iAt.xyz+vec3(cos(w)*(.5+3.2*k),uTall*(.1+.6*h1(id+5.))+k*(h1(id+8.)-.3)*3.,sin(w)*(.5+3.2*k));if(uForm>.85)p.y=-900.;}
    else{float top=mix(1.5,min(l,1.)-.06,t*t*(3.-2.*t));p=iAt.xyz+vec3((h1(id+2.)-.5)*3.4,top*uTall,(h1(id+9.)-.5)*1.6);if(uForm<=0.||h1(id+4.)>.4||l>.97)p.y=-900.;}
    p+=tip.x*uRight+tip.y*uUp;vH=-9.;}
  vP=p;gl_Position=place(p);}`,
`${COMMON}in vec3 vP;in vec3 vC,vE;in float vH;uniform float uForm;uniform int uQuick;uniform vec3 uSpirit,uRim;float hc(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}uniform float uDark,uMat;/* baris huruf: 6 bulu, 21 paling rapat dan tanpa huruf tepi */${PACKED}
void draw(){gW=areas(vP.xz);
  // Terisi satu sel huruf demi satu sel, dari kaki ke atas atau (uQuick) di seluruh badan sekaligus. raw = masih huruf acak: warna rata, tanpa bentuk 3D.
  if(uForm<1.){vec2 cell=floor(gl_FragCoord.xy/vec2(${SX}.,${SY}.));float pick=hc(cell),q=uQuick==1?(uForm-pick*.55)/.2:(uForm*1.36-vH)/.18;bool fly=vH<-1.;
    if(!fly&&(q<=0.||pick>q*1.15))discard;
    if(fly||q<1.+pick*.95){float g=hc(cell+floor(uTime*5.+pick*7.)*3.7),fresh=fly?0.:1.-clamp(q*.9,0.,1.);vec3 k=mix(uSpirit/max(uSpirit.r,max(uSpirit.g,uSpirit.b)),vec3(1.,.97,.9),fresh*.75)*mix(.25,1.5,max(g*g,fresh*.7))*(fly?.8:1.);o0=vec4(sqrt(clamp(k,0.,1.8)/1.8),1./255.);o1=vec4(.5,.5,enc(packD(length(uEye-vP))));return;}}
  vec3 v=normalize(uEye-vP),n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,v)<0.)n=-n;
  // Dilihat dari atas (berlatar tanah) burung gelap seperti lubang di antara huruf; dilihat dari bawah (berlatar langit malam) lebih terang.
  float up=smoothstep(-.03,-.17,v.y);vec3 c=vC*light(vP,n,1.,vec2(1.),1.,.35)*mix(uDark,max(1.5,uDark),up)+haze(-v)*pow(1.-max(0.,dot(n,v)),2.)*.7*up;if(uMat>20.)c=mix(c,vec3(max(c.r,max(c.g,c.b))),.6);/* merpati tetap putih di dekat api */float sh=.5+.5*dot(n,normalize(vec3(.35,.8,.2)));c+=vE*mix(.16,1.55,sh*sh)+uRim*pow(1.-max(0.,dot(n,v)),3.)*.3;c=fog(c,vP);c/=max(1.,max(c.r,max(c.g,c.b))/1.8);o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),uMat/255.);o1=vec4(n.xy*.5+.5,enc(packD(length(uEye-vP))));}
${PACK}`];
/** maps = [{ name, at, map }]. Kawanan sebuah area baru ada setelah bendanya dimuat (has(name)), karena tempat hinggapnya diukur dari benda itu. */
export function mountCreatures(gl, { maps, has, body, land, still }) {
  const F = 4, flocks = new Map(), kinds = [...Object.keys(DARK), ...Object.keys(SPIRIT)].map((kind) => {
    const roh = SPIRIT[kind], mesh = roh ? steed(kind, newPose()) : WING[kind] ? shape(kind) : beast(kind), vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), data = new Float32Array(12 * 48); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 9 * F, i * 3 * F); }
    gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 12 * F, i * 4 * F); gl.vertexAttribDivisor(3 + i, 1); } gl.bindVertexArray(null);
    let tall = 1; if (roh) for (let i = 0; i < mesh.length; i += 9) tall = Math.max(tall, mesh[i + 1]);
    return { kind, roh, tall, vao, vb, ib, data, count: mesh.length / 9, bend: Object.values(WING[kind] ?? [0, 0]), coat: [0, 1, 2, 3, 4, 5].flatMap((i) => (roh?.coat ?? COAT[kind])[i] ?? COAT[kind][0]), glow: roh?.glow.flat() ?? NONE };
  });
  const near = (p) => [...flocks.values()].flat().filter((f) => Math.hypot(f.mid.x - p.x, f.mid.z - p.z) < SEE);
  return {
    get birds() { return [...flocks.values()].flat().flatMap((f) => f.birds); },
    update(dt, hero) {
      for (const { name, at, map } of maps) if (map.creatures && !flocks.has(name) && has(name)) flocks.set(name, map.creatures.map((c) => (c.home ? herd : flock)(c, at, body, land)));
      if (!still) for (const f of near(hero)) f.update(dt, hero);
    },
    /** mount = roh dari ride.mjs, ink = warna hurufnya (dari rune senjata). */
    draw(u, hero, mount, ink) {
      const birds = near(hero).flatMap((f) => f.birds); if (mount?.form > 0) birds.push({ kind: mount.kind, x: mount.x, y: mount.y, z: mount.z, size: 1, yaw: mount.yaw, pitch: 0, bank: mount.bank, head: 0, a: 0, b: 0, fold: 0, legs: 0 });
      for (const k of kinds) { let n = 0; for (const b of birds) if ((b.shape ?? b.kind) === k.kind && n < 48) k.data.set([b.x, b.y + (b.up ?? 0), b.z, b.size, b.yaw, b.pitch, b.bank, b.head, b.a, b.b, b.fold, b.legs], 12 * n++); if (!n) continue;
        if (k.roh) { gl.bindBuffer(gl.ARRAY_BUFFER, k.vb); gl.bufferData(gl.ARRAY_BUFFER, mount.mesh, gl.DYNAMIC_DRAW); k.count = mount.mesh.length / 9; }
        gl.uniform1f(u.uForm, k.roh ? mount.form : 1); gl.uniform1i(u.uQuick, +(k.roh && mount.quick)); gl.uniform1f(u.uTall, k.tall); gl.uniform3fv(u.uGlow, k.glow); gl.uniform3fv(u.uSpirit, ink ?? k.roh?.ink ?? [1, 1, 1]); gl.uniform3fv(u.uRim, k.roh?.ink ?? [0, 0, 0]);
        gl.bindBuffer(gl.ARRAY_BUFFER, k.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, k.data, 0, 12 * n); gl.uniform2fv(u.uBend, k.bend); gl.uniform3fv(u.uCoat, k.coat); gl.uniform1f(u.uDark, k.roh?.dark ?? DARK[k.kind]); gl.uniform1f(u.uMat, k.kind === 'dove' ? 21 : 6); gl.bindVertexArray(k.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, k.count, n); }
      gl.bindVertexArray(null);
    },
  };
}
