// Dunia 3D → huruf. Urutannya: (1) scene digambar ke gambar kecil, beberapa titik per huruf; (2) tiap sel memilih huruf dan warna;
// (3) huruf ditempel ke layar. Grid huruf ikut bergeser saat kamera berputar, jadi hurufnya tidak berenang di atas benda.
import { ROSE } from './maps/nave.map.mjs';
import { along, smoothLine } from './maps/ways.mjs';
import { AREAS, ICE, ROADS as ways } from './world.mjs';
import { RINGS, STEPS, glyph } from './meadow.mjs';
export const SX = 2, SY = 3; // titik contoh per sel huruf
const HAZE = `float n=smoothstep(.2,1.,-d.z),e=smoothstep(.2,1.,d.x),s=smoothstep(.2,1.,d.z),w=smoothstep(.2,1.,-d.x);
  return vec3(.085,.095,.12)+n*vec3(.09,.12,.17)+e*vec3(.19,.135,.065)+s*vec3(.14,.06,.035)+w*vec3(.08,.10,.12);`;
const v3 = (a) => `vec3(${a.map((v) => (+v).toFixed(4)).join(',')})`;
const BASE = { 1: [.72, .74, .80], 2: [.92, .92, .98], 3: [1.02, .98, 1], 4: [1.22, 1.16, 1.12], 5: [.70, .54, .40], 6: [.62, .30, .22], 7: [1.1, 1.1, 1.2], 9: [1.02, .98, 1], 11: [.72, .74, .80], 12: [.42, .58, .36], 13: [.72, .46, .38], 14: [.86, .86, .92], 15: [1.12, 1.05, .98], 16: [1.5, 1.6, 1.8], 17: [1.3, 1.05, .74], 18: [.62, .58, .58], 19: [.9, 1.15, 1.4], 20: [1.5, 1.05, .45], 21: [1, .5, .2] };
const ROWS = { 0: 4, 1: 1, 2: 1, 3: 0, 4: 4, 5: 2, 6: 3, 7: 6, 8: 9, 9: 0, 10: 0, 11: 10, 12: 8, 13: 0, 14: 4, 15: 4, 16: 1, 17: 1, 18: 1, 19: 4, 20: 5, 21: 5 };
// Bentuk isi sel (2x3, baris atas dulu) → huruf tepi. Sel penuh memakai huruf bahan.
const EDGES = [['/', '01 01 11', '01 11 11', '01 11 10', '00 01 11', '01 01 10', '11 11 10', '01 10 10', '11 10 00', '00 01 10', '01 10 00'], ['\\', '10 10 11', '10 11 11', '10 11 01', '00 10 11', '10 10 01', '11 11 01', '10 01 01', '11 01 00', '00 10 01', '10 01 00'],
  ['|', '10 10 10', '01 01 01', '10 11 10', '01 11 01', '10 10 00', '01 01 00', '00 10 10', '00 01 01', '11 10 10', '11 01 01'], ['_', '00 00 11'], ['=', '00 11 11'], ['"', '11 11 00'], ['-', '00 11 00'], ["'", '11 00 00', '10 00 00', '01 00 00'], ['.', '00 00 10', '00 00 01', '00 10 00', '00 01 00']];
export const EDGE_ROW = EDGES.map(([g]) => g);
const EDGE_TABLE = Array.from({ length: 64 }, (_, m) => { let best = 9, at = -1; EDGES.forEach(([, ...l], g) => l.forEach((v) => { const k = v.split(' ').reverse().reduce((n, row, j) => n | ([...row].reduce((b, c, i) => b | (+c << i), 0) << (j * 2)), 0); let d = 0, x = k ^ m; while (x) { d += x & 1; x >>= 1; } if (d < best) { best = d; at = g; } })); return m === 63 || m === 0 || best > 1 ? -1 : at; });
export const MOOD = { moonlight: [.80, .86, 1.02], ambient: [.150, .165, .205], zenith: [.026, .032, .048], clouds: [.08, .09, .115], stars: 1, fog: 1 };
/** Warna dasar 32 bahan satu area, untuk uniform uBase. */
export const bases = (map) => new Float32Array(Array.from({ length: 32 }, (_, i) => map?.base?.[i] ?? BASE[i] ?? [1, 1, 1]).flat());
const OWN = 24; // bahan milik area: 24..27 di file peta, menjadi 24 + 4 x area di gambar
/**
 * Satu shader untuk seluruh dunia. areas = [{ id, at, map }] (world.mjs), fade = jarak mulai dan penuh tiap area luar, links = [{ to, map }] penghubung.
 * Suasana (langit, kabut, cuaca) mengikuti letak kamera (uMood); cahaya dan tanah mengikuti letak titiknya (gW).
 */
/** Kisi angka acak untuk vn() di shader: 256 x 256, berulang. */
export const noise = () => Uint8Array.from({ length: 65536 }, (_, i) => { const f = (v) => v - Math.floor(v), a = f((i & 255) * 0.1031), b = f((i >> 8) * 0.1031), d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33); return f((a + d + b + d) * (a + d)) * 255; });
export function shaders({ areas: every, fade, links }) {
const areas = every.filter((a) => !a.kin), kin = every.filter((a) => a.kin);
const of = (id) => areas.find((a) => a.id === id), each = (k) => areas.map((a) => v3(a.map[k] ?? MOOD[k])), W = ['x', 'y', 'z', 'w'], f1 = (v) => (+v).toFixed(2);
const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;
uniform sampler2D uRose,uNoise,uHaze;uniform mat4 uVP;uniform mat4 uSuns[3];uniform vec3 uCast;/* peta bayangan yang terpasang: bulan, bulan, matahari */ uniform vec3 uEye,uRight,uUp,uFwd,uMoon,uSunny,uHero;uniform float uSlim;/* 1 berjalan kaki, lebih kecil saat menunggang: bayangan di tanah lebih besar */
uniform vec4 uMood;uniform vec3 uZenith,uClouds,uMoonCol,uSunCol;uniform vec2 uAir;/* bintang, kabut */ uniform vec4 uFire[4];uniform float uTime;uniform vec3 uAmb[5],uKey[5];uniform float uPaper;/* 1 = siang: dasar sel terang */
#define LAMP (1.-.72*uPaper)/* jendela dan lampu meredup di siang hari */
uniform vec2 uLens;   // tangen setengah sudut pandang x, y
uniform sampler2DShadow uShadow,uShadowB,uShadowS;uniform int uLook;/* 0 huruf, 1 polos, 2 blueprint */ uniform float uCut,uCalm;/* 1 = mode tenang */ uniform float uClear;/* 1 = air polos, riaknya huruf */
vec4 gW;
#define MANY(n) (n+min(uLook,0))/* selalu n, tetapi compiler Windows (FXC) tidak tahu, jadi ia tidak menjabarkan perulangannya: jauh lebih cepat dikompilasi */
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;}/* kisi h21 sudah jadi tekstur (noise() di bawah): jauh lebih cepat dikompilasi */
float vn3(vec3 p){float z=floor(p.z);return mix(vn(p.xy+z*17.3),vn(p.xy+(z+1.)*17.3),smoothstep(0.,1.,p.z-z));}
vec4 open4(uint v){return vec4(uvec4(v,v>>8,v>>16,v>>24)&255u)/255.;}uint pack4(vec4 c){uvec4 v=uvec4(clamp(c,0.,1.)*255.+.5);return v.x|v.y<<8|v.z<<16|v.w<<24;}
const float FAR=420.;
float packD(float d){return log2(1.+d)/log2(1.+FAR);}
vec2 enc(float v){float k=floor(clamp(v,0.,1.)*65535.+.5),h=floor(k/256.);return vec2(h,k-h*256.)/255.;}
float dec(vec2 v){return exp2((floor(v.x*255.+.5)*256.+floor(v.y*255.+.5))/65535.*log2(1.+FAR))-1.;}
// --- Jendela mawar: lima cincin, dominan ambar pucat dengan aksen biru dan merah (sama dengan The Glass Nave). ---
const float K=${ROSE.k.toFixed(4)},CY=${ROSE.cy.toFixed(1)};const float TAB[9]=float[9](4.7,6.2,5.8,7.3,6.7,8.,6.8,6.3,4.7);
bool inRose(vec2 p){vec2 q=(p-vec2(0.,CY))/K;float r=length(q),t=(atan(q.y,q.x)-.4)/.9*8.;if(t<=0.||t>=8.)return r<4.7;int i=int(t);return r<mix(TAB[i],TAB[i+1],fract(t));}
vec4 glass(vec2 w,float far){ // a = 0: bidang yang pecah, langit terlihat
  vec2 q=(w-vec2(0.,CY))/K;float r=length(q),an=atan(q.y,q.x),tt=(an-.4)/.9*8.;
  if(tt>0.&&tt<8.){float lo=3.+1.1*abs(fract(tt*.75+.2)-.5)*2.+.5*sin(tt*2.);if(r>lo)return vec4(0.);}
  if(r>4.7)return vec4(0.);
  // Mawar: inti, 12 kelopak panjang, cincin bundar kecil, 24 kelopak panjang, cincin tepi. Di antaranya rangka batu.
  float a=atan(q.x,q.y)/6.28318+.5;int ri=r<.55?0:r<1.95?1:r<2.45?2:r<3.95?3:4;float ring=float(ri),n=ri==0?1.:ri==1?12.:ri==2?24.:ri==3?24.:48.,k=a*n+(ri==2?.5:0.),id=floor(k),f=fract(k),x=abs(f-.5)*r*6.28318/n,half_=r*3.14159/n,edge;
  if(ri==0)edge=.55-r;else if(ri==1){float tip=max(0.,r-1.52);edge=min(min(half_-x-.03,r-.62),(.40-length(vec2(x,tip)))*step(1.52,r)+9.*step(r,1.52));}
  else if(ri==2)edge=.23-length(vec2(x,r-2.2));else if(ri==3){float tip=max(0.,r-3.5);edge=min(min(half_-x-.035,r-2.53),(.43-length(vec2(x,tip)))*step(3.5,r)+9.*step(r,3.5));}else edge=min(half_-x-.02,min(r-4.05,4.66-r));
  float g=h21(vec2(mod(id,n)*3.1+ring*7.,ring+2.)),m=mod(id,2.),deep=ri==1?smoothstep(.6,1.8,r):ri==3?smoothstep(2.5,3.8,r):.5;
  vec3 amber=vec3(1.3,.80,.34),pale=vec3(1.15,1.,.78),blue=vec3(.14,.34,1.05),red=vec3(1.05,.13,.09);
  vec3 c=ri==0?pale*1.15:ri==1?mix(pale,m<.5?amber:red,deep):ri==2?(m<.5?blue:pale*.8):ri==3?mix(amber*1.05,m<.5?blue:amber*.6+red*.35,deep):(mod(id,4.)<1.?red*.9:mod(id,4.)<2.5?amber*.7:blue*.8);c*=1.12-.075*r;
  if(h21(vec2(id+ring*31.,ring*5.+2.))<.13&&ring>.5&&h21(vec2(id,ring))<.45)return vec4(0.);
  vec2 v=w/vec2(2.2,2.8),c0=floor(v),sid=c0;float s1=9.,s2=9.;
  if(far<1.)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=c0+vec2(x,y),e=o+.5+(vec2(h21(o+3.),h21(o+11.))-.5)*.85;float d=length((v-e)*vec2(2.2,2.8));if(d<s1){s2=s1;s1=d;sid=o;}else s2=min(s2,d);}
  float sg=mix(h21(sid+5.),.5,far),odd=h21(sid+23.);vec3 chip=mix(c,odd<.35?amber:odd<.62?blue:odd<.8?red:pale,step(.84,h21(sid+41.))*(1.-far));
  return vec4(chip*(.5+.85*sg)*mix(mix(.07,1.,smoothstep(.05,.15,s2-s1)),1.,far)*(.75+.4*g)*(.5+.75*vn(w*.5+sg*20.))*smoothstep(.0,mix(.03,.05,far),edge),1.);
}
/** Jendela tinggi di dinding samping: barat ambar dan merah, timur biru dan pucat. w = (z, y). */
bool inTall(vec2 w){float i=w.x<71.?floor((w.x+9.)/20.):4.,c=i<4.?-9.+20.*i+10.:82.5,h=i<4.?6.8:8.3,x=abs(w.x-c)/h;return x<1.&&w.y>42.4&&w.y<96.+13.*sqrt(max(0.,1.-x*x));}
vec4 tall(vec2 w,float side,float far){
  float i=w.x<71.?floor((w.x+9.)/20.):4.,c=i<4.?-9.+20.*i+10.:82.5,h=i<4.?6.8:8.3,x=w.x-c,y=w.y-42.;vec3 amber=vec3(1.3,.74,.28),red=vec3(1.05,.16,.10),blue=vec3(.16,.36,1.05),pale=vec3(1.1,1.,.8);
  float lx=abs(abs(x)-h*.5),row=floor(y/6.6),fy=fract(y/6.6),k=h21(vec2(row+i*9.,step(0.,x)+side*3.)),vy=(fy-.5)*6.6,big=mod(row,2.),r=min(length(vec2(lx-.85,vy)),length(vec2(lx,abs(vy)-.85)))*mix(1.9,1.25,big);
  vec3 a=side<0.?amber:blue,b=side<0.?red:pale*.8,col=r<1.5?(k<.5?b:pale):r<2.3?mix(a,b,.5):mix(a,side<0.?blue:amber,step(.72,k)*.8);
  col*=mix(1.15,.55,smoothstep(0.,66.,abs(y-26.)));float lead=smoothstep(.0,mix(.14,.3,far),min(abs(r-1.5),min(abs(r-2.3),min(fy,1.-fy)*6.6)));
  vec2 v=w/vec2(1.5,2.1);float sg=h21(floor(v+vec2(floor(v.y)*.5,0.)));if(h21(vec2(row+3.,i+side*5.+step(0.,x)*7.))<.05)return vec4(0.);
  return vec4(col*mix(.55+.8*sg,.95,far)*mix(.12,1.,lead)*(.6+.6*vn(w*.35)),1.);
}
// --- Langit: bulan di utara, awan bertingkat, dan siluet empat wilayah di cakrawala menurut arah mata angin. ---
/** Bobot area luar di titik ini: Rainhold, Broken Span, Buried Reach, Ember Flats. Sama dengan weights() di world.mjs. */
vec4 areas(vec2 p){return vec4(${[1, 2, 3, 4].map((i) => [{ ...of(i), fade: fade[i] }, ...kin.filter((a) => a.id === i)].map((a) => `smoothstep(${f1(-a.fade[0])},${f1(-a.fade[1])},-length(p-vec2(${a.at.map(f1)})))`).reduce((a, b) => `max(${a},${b})`))});}
float rest(vec4 w){return max(0.,1.-w.x-w.y-w.z-w.w);}
/** Cahaya The Buried Reach memakai peta bayangannya sendiri; arahnya sama dengan area lain. */
vec2 lamps(float r){float k=smoothstep(.3,.7,r);return vec2(1.-k,k);}
vec3 haze(vec3 d){vec3 c=textureLod(uHaze,vec2(atan(d.x,-d.z)/6.28318+.5,d.y*.5+.5),0.).rgb;return c*c*1.8;}/* digambar HAZE_FRAG setiap suasana berubah */
/** Punggung bukit di cakrawala. Area lain tidak digambar di sini: bendanya sendiri terlihat dari jauh. */
float skyline(float a){return .014+.03*vn(vec2(a*5.,1.))+.012*vn(vec2(a*23.,4.));}
float gStar=1.;/* bintang tidak dipantulkan air polos */
vec3 sky(vec3 d,bool land){
  float m=max(0.,dot(d,uMoon)),up=max(0.,d.y),a=atan(d.x,-d.z);vec2 q=d.xz/(up+.18);
  float b=vn(q*vec2(.9,1.6)+uTime*.006)*.6+vn(q*vec2(2.4,4.1)-uTime*.01)*.4;
  float su=max(0.,dot(d,uSunny)),k=.22+1.05*b*b*1.6;
  vec3 c=mix(uZenith,haze(d)*1.35,exp(-up*6.5))+uMoonCol*((pow(m,5.)*.42+pow(m,40.)*.55)*.75*k+1.84*smoothstep(.9988,.9994,m))+uSunCol*((pow(su,5.)*.42+pow(su,40.)*.55)*.75*k+1.84*smoothstep(.9988,.9994,su));
  c+=uClouds*smoothstep(.45,.8,b)*(1.-up);
  vec2 g=floor(vec2(a*60.,d.y*70.));c+=gStar*uAir.x*vec3(.8,.85,1.)*step(.988,h21(g))*smoothstep(.12,.5,d.y)*(1.-smoothstep(.35,.6,b))*(.4+.6*h21(g+4.));
  if(land){float h=skyline(a);if(d.y<h)c=mix(haze(d)*mix(.42,.75,smoothstep(.06,-.02,d.y)),c,.10);}
  return c;
}
// --- Cahaya ---
#define CAST(S,M) {vec3 q=(M*vec4(p+n*.16,1.)).xyz*.5+.5;if(min(q.x,q.y)>=0.&&max(q.x,q.y)<=1.){float s=0.;for(int i=0;i<4;i++)s+=textureLod(S,vec3(q.xy+(vec2(float(i&1),float(i>>1))-.5)*.0007,q.z-.0006),0.);r*=s*.25;}}
float moonlit(vec3 p,vec3 n){float r=1.;if(uCast.x>.5)CAST(uShadow,uSuns[0]) if(uCast.y>.5)CAST(uShadowB,uSuns[1]) return r;}
float sunlit(vec3 p,vec3 n){float r=1.;if(uCast.z>.5)CAST(uShadowS,uSuns[2]) return r;}
/** Kaca mawar dari tekstur: a = 0 di luar bingkai, 0.8 pecah, 1 kaca. */
vec4 pane(vec2 w){return textureLod(uRose,(w-vec2(0.,CY))/K/18.+.5,0.);}
vec3 tint(vec3 p){ // warna cahaya bulan setelah melewati kaca
  if(p.z<-16.2||p.z>130.||abs(p.x)>84.)return vec3(1.);float t=(-16.7-p.z)/uMoon.z;vec4 g=pane((p+uMoon*t).xy);return mix(vec3(1.),g.rgb*5.4,smoothstep(.85,.95,g.a));}
/** sh = terkena bulan, terkena matahari. */
vec3 light(vec3 p,vec3 n,float skyv,vec2 sh,float vis,float soft){
  float o=rest(gW);vec3 hz=haze(vec3(n.x,0.,n.z+1e-4)),amb=o*uAmb[0]${[1, 2, 3, 4].map((i) => `+gW.${W[i - 1]}*uAmb[${i}]`).join('')},moonl=o*uKey[0]${[1, 2, 4].map((i) => `+gW.${W[i - 1]}*uKey[${i}]`).join('')};
  vec3 c=amb*(.14+1.05*skyv)*(.72+.28*n.y)+mix(vec3(dot(hz,vec3(.33))),hz,.55)*(.25+.75*skyv)*(1.-abs(n.y))*.8;vec2 on=lamps(gW.z)*sh;
  if(on.x>0.)c+=moonl/max(.3,1.-gW.z)*tint(p)*on.x*max(0.,mix(dot(n,uMoon),.6,soft))*.70;if(on.y>0.)c+=uKey[3]*on.y*max(0.,mix(dot(n,uSunny),.6,soft))*.70;
  c+=moonl*o*skyv*.26*smoothstep(6.,90.,p.y)*(.55-.45*n.x+.25*n.y); // bangunan yang menjulang menangkap cahaya langit, supaya bentuknya terbaca dari jauh
  if(abs(p.x)<67.&&p.z>-15.5&&p.z<107.&&p.y>-.5&&p.y<178.&&(n.y<.3||p.y<120.)){ // di dalam The Glass Nave: cahaya mawar di utara, jendela barat (ambar) dan timur (biru)
    vec3 q=vec3(0.,66.,-17.)-p;float l=length(q);c+=vec3(.95,.68,.40)*max(0.,.18+.82*dot(n,q/l))*exp(-l*.013)*mix(1.,.45,smoothstep(38.,46.,abs(p.x)));
    c+=(vec3(.62,.36,.17)*max(0.,.25-.75*n.x)*mix(1.,.45,smoothstep(-60.,60.,p.x))+vec3(.17,.27,.62)*max(0.,.25+.75*n.x)*mix(.45,1.,smoothstep(-60.,60.,p.x)))*smoothstep(-10.,70.,p.y)*(.30+.9*skyv);}
  for(int i=0;i<4;i++){vec3 q=uFire[i].xyz-p;float r2=dot(q,q),k=uFire[i].w;if(k>0.&&r2<900.)c+=vec3(1.9,.84,.25)*k*vis*max(0.,mix(dot(n,q)/sqrt(r2),.55,soft))*2.1/(1.+r2*.11)*smoothstep(30.,12.,sqrt(r2));}
  return c;
}
/** Kabut jauh: warnanya mengikuti arah pandang, jadi benda jauh melebur ke cakrawala. */
float mist(vec3 p){return (1.-exp(-max(0.,length(p-uEye)-24.)*.0088*uAir.y))*mix(1.,.62,smoothstep(8.,60.,p.y));}
vec3 fog(vec3 c,vec3 p){return mix(c,haze(normalize(p-uEye))*.72,mist(p));}
vec3 shaft(vec3 p){ // cahaya kaca di udara aula
  if(dot(uEye.xz,uEye.xz)>4e4)return vec3(0.);vec3 v=p-uEye;float s0=0.,s1=1.;vec3 lo=vec3(-60.,0.,-16.),hi=vec3(60.,130.,106.),k=1./(v+1e-5),a=(lo-uEye)*k,b=(hi-uEye)*k,mn=min(a,b),mx=max(a,b);s0=max(s0,max(mn.x,max(mn.y,mn.z)));s1=min(s1,min(mx.x,min(mx.y,mx.z)));if(s0>=s1)return vec3(0.);
  vec3 c=vec3(0.);for(int i=0;i<MANY(7);i++){vec3 q=uEye+v*mix(s0,s1,(float(i)+.5)/7.);float t=(-16.7-q.z)/uMoon.z;vec4 g=pane((q+uMoon*t).xy);c+=g.rgb*2.*g.a*exp(-(q.z+16.)*.016);}
  return c/7.*min(1.,length(v)*(s1-s0)/60.)*.62;
}
`;

// Hasil scene (o0 = warna + bahan, o1 = arah + jarak) dipadatkan ke satu gambar RGBA32UI (dua kanal terakhir: letak di permukaan dan jenis pola hurufnya, lihat texture_ di SCREEN_FRAG). Dengan dua gambar, Chrome di Windows mengompilasi ulang shader saat pertama dipakai dan layar membeku.
const PACKED = 'layout(location=0) out highp uvec4 oScene;vec4 o0,o1;vec2 gUv=vec2(0.);vec3 gTile=vec3(0.);uvec2 gFit=uvec2(0u);', PACK = 'void main(){draw();uvec2 q=uvec2(fract(gUv/16.)*65535.+.5)&65535u;oScene=uvec4(pack4(o0),pack4(o1),q.x|q.y<<16,uint(gTile.x*40.)|uint(gTile.y*40.)<<8|gFit.x<<16|gFit.y<<22|uint(gTile.z)<<28);}';
const PLACE = `uniform vec4 uGrid;/* skala x, y, geser x, y dari layar ke gambar kecil */ vec4 place(vec3 p){vec4 c=uVP*vec4(p,1.);c.xy=c.xy*uGrid.xy+uGrid.zw*c.w;return c;}`;
const MESH_VERT = `${COMMON}${PLACE}
layout(location=0) in vec3 aP;layout(location=1) in vec2 aM;layout(location=2) in vec3 aN;layout(location=3) in vec2 aL;layout(location=4) in float aK;uniform vec3 uAt;
out vec3 vP;out vec3 vN;out vec2 vL;flat out int vM;out float vT;out float vK;
void main(){vP=aP/128.+uAt;vK=aK*42.-2.;vN=aN;vL=aL;vM=int(aM.x+.5);vT=aM.y/255.*1.5;gl_Position=place(vP);}`;
// Titik contoh: warna tersinari + bahan + jarak. Warna disimpan sebagai akar supaya gelapnya halus.
/** Tanah untuk satu wilayah (own), supaya tiap program hanya membawa permukaan wilayahnya. Wilayah 0 = The Glass Nave dan versi sederhana wilayah lain. */
const ground = (own) => `uniform float uFlat;/* 1 = tanah satu warna (?grass=9) */ vec2 gSlab=vec2(0.);/* ukuran lempeng lantai, 0 = batu bulat */
float fbm(vec2 p){return vn(p)*.55+vn(p*2.3+7.)*.3+vn(p*5.1+3.)*.15;}
int gArea;float gK;/* tempat dan jarak ke jalan titik yang sedang dihitung; di file peta ditulis uArea dan vK */
#define SURF inout int m,vec3 p,inout vec3 n,float dist,float px,inout float d,inout vec3 hue,inout vec3 glow
${areas.filter((a) => a.id === own && a.map.shared).map((a) => a.map.shared.setup).join('')}
${areas.filter((a) => a.id === own).map((a) => `void surf(SURF){float wet=1.;${(a.map.surface ?? '').replace(/\buArea\b/g, 'gArea').replace(/\bvK\b/g, 'gK')}}`).join('\n')}
${links.filter((l) => l.to === own).map((l) => `void link(SURF,float k,float wet){${l.map?.ground ?? ''}}`).join('\n')}
${areas.filter((a) => a.id === own && a.map.shared).map((a) => `void shared(SURF){${a.map.shared.draw}}`).join('')}
/** Tanah: batu halus, rumput kering, dan sisa lantai batu di sekitar bangunan */
void soil(SURF,int where){
    float a=fbm(p.xz*.11),b=fbm(p.xz*.9+20.),g=smoothstep(.44,.64,a+(vn(p.xz*3.1)-.5)*.16+(h21(floor(p.xz*6.))-.5)*.07*(1.-uFlat))*smoothstep(.6,.9,n.y),near=where==0?smoothstep(26.,4.,length(vec2(max(0.,abs(p.x)-70.),max(0.,max(-20.-p.z,p.z-128.))))):0.;
    d=.42+.85*b*mix(vn(p.xz*4.3),.5,smoothstep(.05,.3,px));
    if(px<.3&&uFlat<.5){vec2 q=p.xz*1.55,c=floor(q),o=c+.5+(vec2(h21(c+2.),h21(c+6.))-.5)*.6;float r=length((q-o)*vec2(1.,1.25)),s=.13+.2*h21(c+8.),on=step(.62,h21(c+13.))*smoothstep(.3,.12,px);d=mix(d,mix(.35,1.05+.4*h21(c+4.),smoothstep(s+.10,s-.04,r)),on*smoothstep(s+.16,s+.06,r));} // kerikil
    hue=mix(vec3(.92,.94,.96),vec3(.98,.84,.68),smoothstep(.30,.68,vn(p.xz*.045+9.)*.7+vn(p.xz*.4)*.3));d*=.84;
    if(near>.02&&n.y>.93){vec2 q=p.xz/vec2(2.6,2.);q.x+=mod(floor(q.y),2.)*.5;vec2 id=floor(q),f=fract(q);float keep=step(h21(id+2.),near*1.15-.1),e=min(min(f.x,1.-f.x)*2.6,min(f.y,1.-f.y)*2.),j=mix(smoothstep(.03,.16,e),.85,smoothstep(.05,.25,px));d=mix(d,(.65+.5*h21(id))*mix(.3,1.,j),keep);if(keep>.5){m=2;g=0.;gSlab=vec2(2.6,2.);}}
    if(g>.3){m=11;d*=1.07;hue=mix(vec3(1.),vec3(1.12,1.,.72),smoothstep(.45,.75,vn(p.xz*.06+31.)));}
}
/** Jalan di sekitar The Glass Nave: tanah terinjak bertabur pecahan kaca jendelanya. Makin jauh makin jarang, lalu jalan khas area tujuan mengambil alih. k = jarak ke tepi jalan. */
void roads(SURF,float k){
  float e=k+(vn(p.xz*.8)-.5)*1.1,far=1.-rest(gW);if(e>1.||n.y<.8)return;float t=smoothstep(.5,-.5,e)*smoothstep(.55,.30,far+(vn(p.xz*.45)-.5)*.3);if(t<.02)return;
  if(t>.4)m=1;hue=mix(hue,vec3(1.12,1.04,.94),t);d=mix(d,.62+.30*vn(p.xz*1.3),t);
  vec2 g=p.xz*2.9,c=floor(g),id=c;float a=9.,b=9.;for(int y=-1;y<=MANY(1);y++)for(int x=-1;x<=MANY(1);x++){vec2 o=c+vec2(x,y),q=o+.5+(vec2(h21(o),h21(o+9.))-.5)*.8;float r=length(g-q);if(r<a){b=a;a=r;id=o;}else b=min(b,r);}
  float h=h21(id+31.),q=h21(id+5.),on=step(h,.36*t)*mix(smoothstep(.04,.16,b-a),.8,smoothstep(.05,.2,px));vec3 v=q<.42?vec3(1.15,.68,.25):q<.68?vec3(.24,.42,1.1):q<.84?vec3(.95,.18,.12):vec3(1.,.92,.74);
  hue=mix(hue,v*1.05,on);d=mix(d,.85,on);glow+=v*on*(.05+.08*h21(id+17.));
}
${areas.filter((a) => a.id === own && a.map.way).map((a) => { const r = ways.find((w) => AREAS[w.to].id === own), at = a.at; return `/** Jalan khas area ini. k = jarak ke tepi, s = panjang sepanjang jalan, u = jarak dari tengah, on = seberapa jauh ia sudah menggantikan jalan kaca. */
void way(SURF,int where,vec2 w){float k=9.,s=0.;${along([[a.map.way.w, ...smoothLine([...r.line, ...a.map.way.to.map(([x, z]) => [x + at[0], z + at[1]])])]])}if(k>1.5)return;float u=k+${f1(a.map.way.w)},on=where==5?smoothstep(.12,.34,gW.${W[own - 1]}+(vn(w*.45)-.5)*.2):1.;if(on<=0.)return;${a.map.way.draw}}`; }).join('')}
${own === 2 ? `/** Kolam beku (ICE di world.mjs): biru tua, rata, beretak pucat, dan bertepi salju, supaya jelas berbeda dari salju yang terang dan kasar. */
float frozen(vec2 w){const vec3 I[${ICE.length}]=vec3[](${ICE.map((v) => `vec3(${v.map(f1)})`).join()});float e=99.;for(int i=0;i<MANY(${ICE.length});i++){vec2 q=w-I[i].xy;float l=length(q);if(l>I[i].z+2.)continue;float a=atan(q.y,q.x);e=min(e,l-I[i].z*(.86+.09*sin(3.*a+I[i].x)+.05*sin(5.*a+I[i].y)));}return e;}
void ice(SURF){float e=frozen(p.xz);if(e>1.2)return;if(e>0.){d+=.22*smoothstep(1.2,.3,e);return;}
  float w=.05+px*.9,f=smoothstep(.56,.8,fbm(p.xz*.5+9.))*.5+smoothstep(-.9,0.,e)*.6,a=abs(vn(p.xz*.42)-.5),b=abs(vn(p.xz*1.05+31.)-.5),c=max(smoothstep(w,w*.25,a),.55*smoothstep(w*1.6,w*.4,b)*smoothstep(.25,.08,px));
  m=19;n=vec3(0.,1.,0.);d=.06+.10*vn(p.xz*.3+5.)+.5*f+1.1*c;hue=mix(vec3(.26,.56,.80),vec3(.95,1.05,1.08),max(f,c));
  vec3 v=normalize(p-uEye),r=vec3(v.x,-v.y,v.z);glow+=haze(r)*vec3(.5,.8,1.)*(.12+.6*pow(1.-r.y,3.))*(1.-max(f,c))+uMoonCol*pow(max(0.,dot(r,uMoon)),90.)*1.4*(1.-f);}` : ''}
/** Tanah satu warna: pola halusnya dibuang, batas antarwarnanya tetap. Huruf di batas itu digambar blend_() di SCREEN_FRAG. */
void plain_(int m,inout float d,inout vec3 hue){if(m==1){d=.62;hue=vec3(1.22,.95,.68);}else if(m==11){d=.84;hue=vec3(1.04,1.,.86);}else if(m==16){d=.80;hue=vec3(1.05,1.,.90);}else if(m==17){d=.86;hue=vec3(1.);}else if(m==18){d=.72;hue=vec3(1.);}}
/** Bentuk akhir tanah dan benda: tanah liar (where 5: bercak demi bercak menjadi tanah wilayah yang didekati), permukaan khas wilayah, jalan, dan tanah penghubung. area = pemilik bahan 24..27. */
void lay(SURF,int where,vec3 at,float k,inout int area){
  gArea=where;gK=k;${own ? `bool on=where==${own};vec3 q=p-at;float w=gW.${W[own - 1]},lit=1.,dim=1.;
  if(where==5&&w>0.){vec2 z=p.xz;float t=fbm(z*.085+3.)*.72+vn(z*1.1)*.2+h21(floor(z*5.))*.08,big=.06+.9*smoothstep(.2,.8,t);
    ${own === 1 ? 'float f=fbm(z*.55),r=smoothstep(.05,.6,w);hue*=mix(vec3(1.),vec3(.80,.90,.86),r);if(w>big){m=11;d=.3+1.15*f*mix(vn(z*vec2(5.,3.)),.55,smoothstep(.05,.3,px));hue=mix(vec3(.74,.84,.76),vec3(1.,.92,.70),smoothstep(.45,.7,vn(z*.16+5.)));}'
    : `hue*=mix(vec3(1.),${['', '', 'vec3(.92,1.,1.16),smoothstep(0.,.4,w)', 'vec3(1.16,1.,.72),smoothstep(0.,.35,w)', 'vec3(.66,.58,.56),smoothstep(0.,.35,w)'][own]});if(w>big){on=true;q=p-vec3(${of(own).at[0]}.,0.,${of(own).at[1]}.);hue=vec3(1.);${['', '', 'm=16;dim=mix(.62,1.,smoothstep(0.,.10,w-big));', 'm=17;dim=mix(.6,1.,smoothstep(0.,.12,w-big));', 'm=25;area=4;lit=smoothstep(.25,.8,w);'][own]}}`}
  }
  if(on){surf(m,q,n,dist,px,d,hue,glow);d*=dim;glow*=lit;}` : ''}
  if(uFlat>.5&&n.y>.5)plain_(m,d,hue);
  if(k<39.)roads(m,p,n,dist,px,d,hue,glow,k);
  ${links.some((l) => l.to === own && l.map?.ground) ? `if(where==5&&gW.${W[own - 1]}>0.)link(m,p,n,dist,px,d,hue,glow,k,gW.${W[own - 1]});` : ''}
  ${of(own).map.shared ? `if(${of(own).map.shared.when})shared(m,p,n,dist,px,d,hue,glow);` : ''}
  ${of(own).map.way ? `if((where==5?k<6.:where==${own})&&n.y>.7&&(m==1||m==11||(m>=16&&m<=18)||m==25))way(m,p,n,dist,px,d,hue,glow,where,p.xz);` : ''}
  ${own === 2 ? 'if(n.y>.7&&(m==1||m==11||m==16))ice(m,p,n,dist,px,d,hue,glow);' : ''}
}
/** Riak air hujan: lingkaran yang melebar di tempat acak. */
float ripple(vec2 p){float s=0.;for(int i=0;i<2;i++){vec2 q=p/.9+float(i)*7.3,c=floor(q),o;float t=uTime*1.5+h21(c+float(i)*3.)*9.,k=fract(t);o=c+.5+(vec2(h21(c+floor(t)),h21(c+floor(t)+5.))-.5)*.5;float r=length(q-o);s+=smoothstep(.12,.02,abs(r-k*.44))*(1.-k);}return s;}
`;
const meshFrag = (own) => `${COMMON}
in vec3 vP;in vec3 vN;in vec2 vL;flat in int vM;in float vT;in float vK;uniform vec3 uAt,uBase[32];uniform int uArea;/* 5 = tanah liar */ ${PACKED}
${ground(own)}uniform vec2 uFit;/** Tempat titik ini pada pola permukaannya, dalam satuan ubin: batu tembok, papan, kulit kayu, dan seterusnya. gTile = lebar, tinggi, jenis. */
void tile(int m,vec3 p,vec3 n){
  vec2 side=abs(n.y)>.6?p.xz:vec2(dot(p.xz,normalize(vec2(n.z,-n.x)+1e-5)),p.y),flat_=abs(n.y)>.6?p.xz:abs(n.x)>abs(n.z)?p.zy:p.xy;
  if(m==3||m==4||m==9){gTile=vec3(m==4?vec2(3.2,1.6):vec2(5.6,2.9),1.);vec2 q=side;float row=floor(q.y/gTile.y);q.x+=mod(row,2.)*gTile.x*.5+h21(vec2(row,3.))*.3;gUv=q/gTile.xy;}
  else if(m==2){gTile=gSlab.x>0.?vec3(gSlab,1.):vec3(1.5,1.1,2.);gUv=p.xz/gTile.xy;gUv.x+=mod(floor(gUv.y),2.)*.5;}
  else if(m==5){gTile=vec3(2.,2.,3.);gUv=flat_/2.;}
  else if(m==12){gTile=vec3(2.,2.,4.);gUv=flat_/2.;}
  else if(m==14||m==15||m==19){gTile=vec3(4.,4.,5.);gUv=flat_/4.;}
  else if(m==13){gTile=vec3(.9,.7,1.);gUv=vec2(dot(p.xz,normalize(vec2(n.z,-n.x)+1e-5)),length(vec2(p.y,dot(p.xz,normalize(n.xz+1e-5)))))/gTile.xy;gUv.x+=mod(floor(gUv.y),2.)*.5;}
  else if(uFlat>.5&&(m==1||m==11||(m>=16&&m<=18))){gTile=vec3(4.,4.,11.);gUv=p.xz/4.;}
  else if(m==1){gTile=vec3(4.,4.,7.);gUv=p.xz/4.;}
  else if(m==6){gTile=vec3(2.,2.,9.);gUv=flat_/2.;}
  else if(m==7||m==20){gTile=vec3(4.,4.,10.);gUv=flat_/4.;}
  vec3 turn=fwidth(vN);bool curved=turn.x+turn.y+turn.z>.004&&gTile.z>2.5&&m!=1&&gTile.z<10.5;if(gTile.z<.5||uFit.x<=0.)return;
  if(curved){float w=floor(atan(p.x-uEye.x,p.z-uEye.z)*2.5465+.5)/2.5465;gTile.xy=vec2(2.);gUv=vec2(p.x*cos(w)-p.z*sin(w),p.y-.35*(p.x*sin(w)+p.z*cos(w)))/2.;}/* benda bulat (daun, batang): disusun di bidang yang menghadap penonton, satu dari 16 arah, jadi hurufnya rata dan tetap diam di bendanya */
  // Berapa huruf muat di satu ubin dilihat dari sini. Dihitung di tengah ubin, jadi satu ubin selalu memakai satu susunan huruf dan tidak ada yang terpotong.
  bool up=abs(n.y)>.6,wall=m==3||m==4||m==9||m==13;vec3 A=up?vec3(1.,0.,0.):wall?normalize(vec3(n.z,0.,-n.x)+1e-5):abs(n.x)>abs(n.z)?vec3(0.,0.,1.):vec3(1.,0.,0.),B=up?vec3(0.,0.,1.):vec3(0.,1.,0.);if(m==13){A=normalize(vec3(n.z,0.,-n.x)+1e-5);B=cross(n,A);}else{A=normalize(A-n*dot(n,A));B=normalize(B-n*dot(n,B));}
  A*=gTile.x;B*=gTile.y;vec2 f=.5-fract(gUv);vec4 c=uVP*vec4(p+(m==13?vec3(0.):A*f.x+B*f.y),1.),a=uVP*vec4(A,0.),b=uVP*vec4(B,0.);c.w=max(c.w,length(p-uEye)*.5);c.xy=clamp(c.xy/c.w,-1.2,1.2);
  vec2 u=abs(a.xy-c.xy*a.w)/c.w*uFit,v=abs(b.xy-c.xy*b.w)/c.w*uFit;if(curved){float k=1./length(p-uEye);u=vec2(gTile.x*k/uLens.x*uFit.x);v=vec2(gTile.y*k/uLens.y*uFit.y);}/* benda bulat: jumlahnya tidak ikut lengkungannya */gFit=uvec2(clamp(floor(log2(max(vec2(max(u.x,u.y),max(v.x,v.y)),vec2(.02)))*3.)+22.,vec2(1.),vec2(62.)));
}
void draw(){
  float rise=max(1e-4,fwidth(vP.y)*.5);
  gW=areas(vP.xz);int area=uArea;
  vec3 p=vP,n=normalize(vN),v=normalize(uEye-p);int m=vM;float dist=uLook==2?uEye.y-p.y:length(uEye-p),px=dist*uLens.y*.012*(1.+1.6*uCalm),d=1.;vec3 hue=vec3(1.),glow=vec3(0.);
  if(uLook==2&&p.y>uCut)discard;
  if(m==12&&uLook==0){vec3 w=uHero+vec3(0.,1.6,0.)-uEye;float l=length(w),t=dot(p-uEye,w)/l;if(t<l-.8&&length(p-uEye-w/l*t)<1.2+.16*t)discard;} // daun di depan kamera tidak menutupi tokoh
  if(m==9&&pane(p.xy).a>.4)discard;
  if(m==1)soil(m,p,n,dist,px,d,hue,glow,uArea);
  else if(m==2){gSlab=vec2(2.4,1.9);vec2 q=p.xz/gSlab;q.x+=mod(floor(q.y),2.)*.5;vec2 id=floor(q),f=fract(q);float e=min(min(f.x,1.-f.x)*2.4,min(f.y,1.-f.y)*1.9);d=(.75+.4*h21(id))*mix(mix(.3,1.,smoothstep(.03,.12,e)),.9,smoothstep(.04,.2,px));}
  else if(m==3||m==4||m==9){
    vec2 q=abs(n.y)>.6?p.xz:vec2(dot(p.xz,normalize(vec2(n.z,-n.x)+1e-5)),p.y),s=m==4?vec2(3.2,1.6):vec2(5.6,2.9);float row=floor(q.y/s.y);q.x+=mod(row,2.)*s.x*.5+h21(vec2(row,3.))*.3;
    vec2 id=vec2(floor(q.x/s.x),row),r=fract(vec2(q.x/s.x,row*0.+q.y/s.y));float e=min(min(r.x,1.-r.x)*s.x,min(r.y,1.-r.y)*s.y),w=max(.06,px*1.6);
    d=(.74+.3*h21(id))*mix(mix(.34,.75,smoothstep(.15,.9,px)),1.,smoothstep(w*.4,w*1.2,e))*(.62+.62*fbm(q*.45+id))*(.62+.7*fbm(q*.055+3.));if(abs(n.y)<.6)d*=.74+.32*vn(vec2(q.x*2.2,p.y*.22)); // sambungan batu dan bekas aliran air
    d*=1.-.5*smoothstep(3.,-1.,p.y)*vn(p.xz*.8+p.y)*step(abs(n.y),.6);n=normalize(n+(vec3(h21(id),h21(id+4.),h21(id+8.))-.5)*.16);
  }else if(m==13){vec2 q=vec2(dot(p.xz,normalize(vec2(n.z,-n.x)+1e-5)),length(vec2(p.y,dot(p.xz,normalize(n.xz+1e-5)))))/vec2(.9,.7);q.x+=mod(floor(q.y),2.)*.5;vec2 f=fract(q);d=(.6+.5*h21(floor(q)))*mix(mix(.3,1.,smoothstep(0.,.25,f.y)*smoothstep(0.,.12,min(f.x,1.-f.x))),.85,smoothstep(.06,.3,px));}
  else if(m==14){float a=vn3(p*vec3(.35,.7,.35)),b=vn3(p*1.7);d=.4+.75*a+.45*(b-.5)*smoothstep(.5,.08,px);}
  else if(m==15){float c=vn3(p*1.1),l=abs(fract(p.y*.55)-.5);d=(.7+.4*c)*mix(.35,1.,smoothstep(.02,.10+px,l))*(.85+.3*step(.5,fract((p.x+p.z)*.9+floor(p.y*.55)*.37))*smoothstep(.2,.05,px));}
  else if(m==16)d=.72+.34*fbm(p.xz*.35)+.12*vn(p.xz*5.)*smoothstep(.3,.05,px);
  else if(m==17)d=.62+.3*fbm(p.xz*.12)+.26*(sin(p.x*1.7+p.z*2.6+vn(p.xz*.35)*7.)*.5+.5)*smoothstep(.45,.08,px);
  else if(m==18)d=.45+.7*fbm(p.xz*.5)*mix(.8+.4*vn(p.xz*4.),1.,smoothstep(.05,.3,px));
  else if(m==19)d=.6+.7*pow(vn3(p*vec3(.9,.5,.9)),1.5);
  else if(m==12)d=.35+1.*vn3(p*2.3);
  else if(m==21){d=.5;glow=vec3(1.7,.62,.14)*(.6+.6*vn(p.xz*1.7+uTime*.4));}
  else if(m==5)d=.45+.6*vn(vec2(p.x*9.+p.z*9.,p.y*2.));else if(m==6)d=.55+.6*vn(p.xz*5.+p.y*2.);
  lay(m,p,n,dist,px,d,hue,glow,uArea,uAt,vK,area);tile(m,p,normalize(vN));
  if(uLook>0){vec3 c=uBase[m]*hue*vT*(.34+.86*max(0.,dot(n,vec3(.42,.80,-.43)))+.13*n.x)*(.45+.55*d)*mix(.55,1.,vL.x)+glow*.35;c/=1.+.45*max(c.r,max(c.g,c.b));c*=1.25;if(uLook==2&&m!=2){float y=p.y/2.;c*=1.-.35*smoothstep(1.5,.5,abs(fract(y+.5)-.5)/rise)*step(.7,n.y);}if(m>=24)m+=4*area;o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),float(m)/255.);o1=vec4(n.x*.5+.5,n.y*.5+.5,enc(packD(dist)));return;} // cahaya siang rata, tanpa kabut dan bayangan
  if(m==8&&gW.x>.05&&uClear<.5)glow+=vec3(.42,.50,.62)*ripple(p.xz)*gW.x*smoothstep(45.,15.,dist);
  vec2 on=lamps(gW.z),sh=vec2(on.x>0.&&dot(n,uMoon)>0.?moonlit(p,normalize(vN)):0.,on.y>0.&&dot(n,uSunny)>0.?sunlit(p,normalize(vN)):0.);
  vec2 s=(uHero.xz-p.xz)*uSlim,ld=normalize(on.x>=on.y?uMoon.xz:uSunny.xz);float al=dot(s,ld),shade=1.-.8*step(0.,al)*smoothstep(.42,.18,length(s-ld*al))*smoothstep(3.6,2.,al)*step(abs(p.y-uHero.y),.7);
  vec3 c=uBase[m]*hue*vT*light(p,n,vL.x,sh*shade,vL.y,m==11?.4:0.)*(m==2?.1+1.3*d*d+.25*d:.22+1.05*d);if(m==11)c*=vec3(.82,1.02,.80);if(m>=24)m+=4*area;
  if(abs(p.y-uHero.y)<.7)c*=1.-.6*exp(-dot(s,s)*4.);
  c=fog(c+glow,p)+shaft(p);c/=max(1.,max(c.r,max(c.g,c.b))/1.8);o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),float(m)/255.);o1=vec4(n.x*.5+.5,n.y*.5+.5,enc(packD(dist)));
}
${PACK}`;
// Kaca dan air: program sendiri, karena keduanya membawa jendela dan langit yang panjang.
const GLASS_FRAG = `${COMMON}
in vec3 vP;in vec3 vN;flat in int vM;${PACKED}
float ripple(vec2 p){float s=0.;for(int i=0;i<2;i++){vec2 q=p/.9+float(i)*7.3,c=floor(q),o;float t=uTime*1.5+h21(c+float(i)*3.)*9.,k=fract(t);o=c+.5+(vec2(h21(c+floor(t)),h21(c+floor(t)+5.))-.5)*.5;float r=length(q-o);s+=smoothstep(.12,.02,abs(r-k*.44))*(1.-k);}return s;}
void draw(){
  gW=areas(vP.xz);vec3 p=vP,v=normalize(uEye-p);int m=vM;float dist=uLook==2?uEye.y-p.y:length(uEye-p);if(uLook==2&&p.y>uCut)discard;
  if(uLook>0&&(m==8||m==10)){vec3 c=vec3(.10,.24,.34);if(m==10){bool t=abs(vN.x)>.5;if(!(t?inTall(p.zy):inRose(p.xy)))discard;vec4 g=t?tall(p.zy,sign(p.x),.6):glass(p.xy,.6);if(g.a<.5)discard;c=g.rgb;}o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),float(m)/255.);o1=vec4(.5,1.,enc(packD(dist)));return;}
  if(m==10){bool t=abs(vN.x)>.5;if(!(t?inTall(p.zy):inRose(p.xy)))discard;vec4 g=t?tall(p.zy,sign(p.x),smoothstep(40.,110.,dist)):glass(p.xy,smoothstep(50.,130.,dist));if(g.a<.5)discard;bool inside=t?abs(uEye.x)<68.&&uEye.z>-16.&&uEye.z<112.:uEye.z>-16.7;if(t)g.rgb*=.72;vec3 c=g.rgb*(inside?.86:t?.95:.30)+.008;if(!inside)c+=vec3(.05,.06,.08);c=mix(c,fog(c,p),.8)+shaft(p)*.6;o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),10./255.);o1=vec4(.5,.5,enc(packD(dist)));return;}
  if(m==8){vec2 w=p.xz;vec3 q=normalize(vec3((vn(w*vec2(.5,1.1)+uTime*.35)-.5)*.13+(vn(w*1.7-uTime*.4)-.5)*.05,1.,(vn(w*vec2(.6,1.3)+9.-uTime*.3)-.5)*.13)*vec3(1.-.85*uClear,1.,1.-.85*uClear)),r=reflect(-v,q);r.y=abs(r.y);float f=.18+.82*pow(1.-max(0.,dot(v,q)),3.);
    gStar=1.-uClear;vec3 c=sky(r,true)*f*1.9+vec3(.03,.045,.07);if(gW.x>.05&&uClear<.5)c+=vec3(.42,.50,.62)*ripple(w)*gW.x*smoothstep(45.,15.,dist);c=fog(c,p);o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),8./255.);o1=vec4(.5,1.,enc(packD(dist)));return;}
discard;}
${PACK}`;
const HAZE_FRAG = `${COMMON}in vec2 vUv;out vec4 o;
${areas.filter((a) => a.id !== 3).map((a) => `vec3 haze${a.id}(vec3 d){${a.map.haze ?? HAZE}}`).join('\n')}
uniform vec3 uHz[5],uHg[5];uniform float uOwn;/* bagian kabut malam dari peta */
vec3 whole(vec3 d){float o=rest(uMood),k=pow(smoothstep(-.3,1.,dot(normalize(d.xz+1e-5),normalize(uMoon.xz))),1.6);vec3 c=uMood.z*(uHz[3]+uHg[3]*k);if(uOwn<1.)c+=(1.-uOwn)*(o*(uHz[0]+uHg[0]*k)${[1, 2, 4].map((i) => `+uMood.${W[i - 1]}*(uHz[${i}]+uHg[${i}]*k)`).join('')});if(uOwn>0.){if(o>.004)c+=uOwn*o*haze0(d);${[1, 2, 4].map((i) => `if(uMood.${W[i - 1]}>.004)c+=uOwn*uMood.${W[i - 1]}*haze${i}(d);`).join('')}}return c;}
void main(){float a=(vUv.x-.5)*6.28318,y=vUv.y*2.-1.,r=sqrt(max(0.,1.-y*y));o=vec4(sqrt(clamp(whole(vec3(sin(a)*r,y,-cos(a)*r)),0.,1.8)/1.8),1.);}`;
// Rumput: tiga helai per rumpun, hanya di titik yang tanahnya memang rumput (tanah dihitung dengan kode yang sama). Bergoyang tertiup angin.
const grassVert = (own) => `${COMMON}${PLACE}
layout(location=0) in vec4 aT;/* letak, jarak ke jalan */ layout(location=1) in vec2 aW;/* area, bahan */ uniform vec3 uAt[7];out vec3 vP;out vec3 vN;out vec3 vC;out float vH;
${ground(own)}
void main(){
  vec3 p=aT.xyz,n=vec3(0.,1.,0.),hue=vec3(1.),glow=vec3(0.);vN=n;gW=areas(p.xz);int m=int(aW.y+.5),where=int(aW.x+.5),area=where;float dist=length(uEye-p),d=1.,h=h21(p.xz*3.1),tall=0.;
  if(dist<62.&&(where==${own}||where==5)){if(m==1)soil(m,p,n,dist,.12,d,hue,glow,where);lay(m,p,n,dist,.12,d,hue,glow,where,uAt[where],aT.w,area);if(m==11)tall=mix(.45,1.25,h*vn(p.xz*.23+4.)*1.6)*smoothstep(62.,38.,dist)*smoothstep(-.2,1.6,aT.w)*mix(.12,1.,smoothstep(3.,9.,dist));} // dekat kamera dipendekkan, supaya tidak menutupi layar
  if(tall<.05){gl_Position=vec4(0.,0.,-9.,1.);vP=p;vC=vec3(0.);vH=0.;return;}
  float b=float(gl_VertexID/3),g=h*40.+b*2.1,c=float(gl_VertexID%3),wind=(vn(p.xz*.12+vec2(uTime*.9,uTime*.2))-.35)*(.5+.6*gW.x)+sin(uTime*2.3+h*30.+b)*.06;vec2 at=vec2(cos(g),sin(g))*.26*(.4+h);
  float w=max(.10,dist*uLens.y*.0085);p.xz+=at;if(c<1.5)p+=uRight*(c-.5)*w-vec3(0.,.12,0.);else{p.y+=tall*(.75+.3*fract(g));p.xz+=at*.8+vec2(wind,wind*.35)*tall;vec2 a=p.xz-uHero.xz;float r=length(a);if(abs(p.y-uHero.y)<1.5)p.xz+=a/(r+.01)*.5*smoothstep(1.1,.2,r);}
  vH=c<1.5?0.:1.;vP=p;vC=hue*(.55+.6*d);gl_Position=place(p);
}`;
const GRASS_FRAG = `${COMMON}
in vec3 vP;in vec3 vN;in vec3 vC;in float vH;uniform vec3 uBase[32];${PACKED}
void draw(){
  gW=areas(vP.xz);float dist=length(uEye-vP);vec2 on=lamps(gW.z),sh=vec2(on.x>0.?moonlit(vP,vN):0.,on.y>0.?sunlit(vP,vN):0.);
  vec3 c=uBase[11]*vC*vec3(.82,1.02,.80)*light(vP,vN,1.,sh,1.,.4)*mix(.40,2.1,vH*vH);c=fog(c,vP);c/=max(1.,max(c.r,max(c.g,c.b))/1.8);o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),11./255.);o1=vec4(.5,1.,enc(packD(dist)));
}
${PACK}`;
// Percikan hujan: tetes kecil yang melompat di titik tanah yang terbuka.
const SPLASH_VERT = `${COMMON}layout(location=0) in vec4 aT;uniform float uPx;out vec2 vUv;out vec3 vC;flat out vec2 vG;out float vD;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));float h=h21(aT.xz*7.),t=uTime*2.6+h*17.,k=fract(t),i=floor(t),w=smoothstep(.12,1.,areas(aT.xz).x),a=h21(vec2(i,h*91.))*6.283,z=.15;vec3 p=aT.xyz;float d=length(p-uEye);
  bool on=h21(vec2(i,h*53.))<w*.8&&d<34.;p.xz+=vec2(cos(a),sin(a))*(.5+.22*k);p.y+=.08+1.3*k*(1.-k);z=max(z,d*uLens.y*2.*uPx);vUv=c;vD=d;vC=vec3(.62,.72,.88)*(1.-k*.5)*smoothstep(34.,14.,d);vG=vec2(k<.35?5.:k<.7?2.:1.,4.);gl_Position=on?uVP*vec4(p+uRight*(c.x-.5)*z+uUp*(c.y-.5)*z*1.6,1.):vec4(0.,0.,-9.,1.);}`;
const DEPTH_VERT = `#version 300 es
precision highp float;uniform mat4 uSun;uniform vec3 uAt;layout(location=0) in vec3 aP;layout(location=1) in vec2 aM;out vec2 vP;flat out int vM;void main(){vP=aP.xy/128.;vM=int(aM.x+.5);gl_Position=uSun*vec4(aP/128.+uAt,1.);}`;
const DEPTH_FRAG = `${COMMON}in vec2 vP;flat in int vM;void main(){if(vM==10||vM==8||(vM==9&&inRose(vP)))discard;}`;
/** Kaca mawar sekali gambar ke tekstur kecil: cahaya di udara membacanya, bukan menghitung ulang di tiap titik. */
const ROSE_FRAG = `${COMMON}in vec2 vUv;out vec4 o;void main(){vec2 w=(vUv-.5)*18.*K+vec2(0.,CY);vec4 g=glass(w,1.);o=inRose(w)?g.a>0.?vec4(g.rgb*.5,1.):vec4(.31,.375,.53,.8):vec4(0.);}`;
const FULL_VERT = `#version 300 es
precision highp float;out vec2 vUv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUv=p;gl_Position=vec4(p*2.-1.,1.,1.);}`;
const SKY_FRAG = `${COMMON}uniform vec4 uGrid;in vec2 vUv;${PACKED}
void draw(){if(uLook>0){o0=vec4(sqrt(vec3(.10,.13,.17)/1.8),0.);o1=vec4(.5,.5,1.,1.);return;}vec2 n=(vUv*2.-1.-uGrid.zw)/uGrid.xy;vec3 d=normalize(uFwd+uRight*n.x*uLens.x+uUp*n.y*uLens.y);vec3 c=sky(d,true)+shaft(uEye+d*160.);o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),0.);o1=vec4(.5,.5,1.,1.);}
${PACK}`;

const CELL_FRAG = `${COMMON}
uniform sampler2D uPrev;uniform highp usampler2D uG;uniform ivec4 uCells;/* kolom, baris, pergeseran grid sejak frame lalu */ uniform ivec2 uBase;uniform float uKeep,uEase;/* bagian gambar baru per frame di mode tenang */ uniform sampler2D uPrevInk;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
const int ROW[48]=int[48](${Array.from({ length: 48 }, (_, i) => (i < OWN ? ROWS[i] : areas.find((a) => a.id === (i - OWN) >> 2 && a.id < 6)?.map.letters?.[OWN + (i - OWN) % 4]) ?? 4).join(',')});
const int EDGE[64]=int[64](${EDGE_TABLE.join(',')});
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy),cell=t+uBase;vec3 c=vec3(0.),front=vec3(0.),back=vec3(0.);float z[6],near=1e5,far=0.;int mt[6];vec3 cs[6];vec2 nn[6];
  for(int i=0;i<6;i++){ivec2 q=t*ivec2(${SX},${SY})+ivec2(i%2,i/2);vec4 a=open4(texelFetch(uG,q,0).r);cs[i]=a.rgb*a.rgb*1.8;mt[i]=int(a.a*255.+.5);vec4 g=open4(texelFetch(uG,q,0).g);nn[i]=g.xy;z[i]=dec(g.ba);near=min(near,z[i]);far=max(far,z[i]);c+=cs[i]/6.;}
  int mask=0,n=0,m=0;float gap=near*.06+.45;vec3 fc=vec3(0.);for(int i=0;i<6;i++)if(z[i]<near+gap){mask|=1<<i;n++;m=mt[i];fc+=cs[i];}fc/=float(n);
  bool hard=(m>=3&&m<=7)||m==9||(m>=13&&m<=15)||m==20;int e=far-near>gap&&hard?EDGE[mask]:-1;if(n>2)c=mix(c,fc,.75);
  // Bidang besar memakai huruf tipis di atas dasar berwarna; lipatan (sisi yang berganti arah) lebih terang, jadi bentuk terbaca tanpa diraba.
  float fold=0.;for(int i=1;i<6;i++)fold=max(fold,length(nn[i]-nn[0]));fold=hard&&uCalm<.5?smoothstep(.12,.50,fold):0.;float flat_=uCalm>.5||e>=0||m==0||m==8||(m>=10&&m<=12)?0.:(1.-fold)*smoothstep(1.5,.7,max(c.r,max(c.g,c.b)));c*=1.+.35*fold;
  float lum=dot(c,vec3(.3,.55,.15)),lv=clamp(pow(lum*1.55,.5),0.,1.),r=h21(vec2(cell)+float(m)*17.);
  float row=float(ROW[m]),want=lv*mix(8.,4.8,flat_)+(r-.5)*.35,level=floor(clamp(want,0.,7.99));
  // Huruf lama dipertahankan selama terangnya hampir sama, supaya gambar tidak berkedip. Mode tenang: terang, warna, dan garis tepi juga berubah pelan.
  vec4 b=vec4(0.,1.,0.,0.);ivec2 w=t+uCells.zw;bool kept=uKeep>.5&&w.x>=0&&w.y>=0&&w.x<uCells.x&&w.y<uCells.y;if(kept)b=texelFetch(uPrev,w,0);int had=int(b.g*255.+.5);bool same=kept&&had==int(row)&&e<0,calm=uCalm>.5;
  if(calm&&m!=10&&m!=0){want*=.86;if(same)want=mix(b.a*8.,want,uEase);level=floor(clamp(want,0.,7.99));}float keepB=b.a;
  if(same){float was=floor(b.r*255./4.),slack=calm?.8:mix(.38,.75,max(flat_,fold));if(want>was-slack&&want<was+1.+slack)level=was;}
  float var=floor(h21(vec2(cell)+3.7)*4.),col=level*4.+var,hold=clamp(want/8.,0.,1.);if(m==8)col=min(level,4.)*4.+floor(h21(vec2(cell)*vec2(.34,1.)+1.7)*4.);
  if(e>=0){row=15.;col=float(e);hold=float(mask)/63.;c=fc*1.35+vec3(.016,.02,.028);
    if(calm&&kept&&had==15){int k=int(keepB*63.+.5)^mask,q=0;for(int i=0;i<6;i++)q+=k>>i&1;if(q<2){col=floor(b.r*255.+.5);hold=keepB;}}
    lum=dot(c,vec3(.3,.55,.15));lv=clamp(pow(lum*1.55,.5),0.,1.);}
  vec3 ink=c/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv)*1.12;ink/=max(1.,max(ink.r,max(ink.g,ink.b)));
  // Mode tenang: dasar sel ikut berwarna, jadi bentuk terbaca dari bidangnya dan huruf tidak lagi menjadi kisi hitam-terang yang melelahkan.
  float fill=m==10?.30:m==0?.12:e>=0&&uCalm<.5?.24:mix(.17,.36,flat_);if(calm){fill=m==10?.42:m==0?.22:mix(.28,.40,smoothstep(18.,120.,near));if(kept&&(had==int(row)||had==15))ink=mix(texelFetch(uPrevInk,w,0).rgb,ink,uEase);}
  if(uPaper>0.)fill=mix(fill,m==0?.96:mix(e>=0?.55:.70,.94,smoothstep(.35,.8,uPaper)),uPaper);
  o0=vec4(ink,1.);o1=vec4(col/255.,row/255.,fill,hold);
}`;
// Huruf di layar. uCell: lebar + tinggi huruf (piksel) dan geser grid.
const SCREEN_FRAG = `#version 300 es
precision highp float;precision highp int;uniform sampler2D uInk,uGlyph,uAtlas;uniform highp usampler2D uG;uniform vec4 uCell;uniform vec2 uSize,uLens;uniform vec3 uEye,uRight,uUp,uFwd,uHero;uniform float uCalm,uSoft,uPaper,uMove,uMeadow,uRain,uTime,uSpan,uPx;uniform vec4 uBack;/* ?grass=7: latar polos di sela huruf; w = sisa warna bendanya */ /* jarak jejak dan riak terjauh dari tokoh */uniform vec4 uSteps[${STEPS}],uRings[${RINGS}];out vec4 o;
/** Terang rata-rata satu sel (huruf + dasarnya), dihaluskan ke sel tetangganya supaya petaknya tidak terlihat. */
vec3 body(vec2 p,float pen){vec2 q=p-.5,k=fract(q);ivec2 b=ivec2(floor(q)),hi=textureSize(uInk,0)-1;vec3 c=vec3(0.);for(int i=0;i<4;i++){ivec2 d=ivec2(i&1,i>>1),t=clamp(b+d,ivec2(0),hi);vec4 g=texelFetch(uGlyph,t,0);float w=(d.x==1?k.x:1.-k.x)*(d.y==1?k.y:1.-k.y),full=.30;c+=w*texelFetch(uInk,t,0).rgb*(full*pen+g.b*(1.-full));}return c;}
vec4 open4(uint v){return vec4(uvec4(v,v>>8,v>>16,v>>24)&255u)/255.;}
vec3 raw(ivec2 q){vec4 a=open4(texelFetch(uG,clamp(q,ivec2(0),textureSize(uG,0)-1),0).r);return a.rgb*a.rgb*(int(a.a*255.+.5)==6?.75:1.8);/* bulu binatang di tepi sel tanah: seterang huruf di sebelahnya */}
/** Jarak titik di tengah sel huruf ini dari tokoh. Langit = jauh sekali. Jarak dikemas seperti dec() di COMMON. */
float away(ivec2 t){uvec4 u=texelFetch(uG,t*ivec2(${SX},${SY})+ivec2(${SX / 2},${SY / 2}),0);if(open4(u.r).a<.002)return 999.;vec2 v=open4(u.g).ba;float z=exp2((floor(v.x*255.+.5)*256.+floor(v.y*255.+.5))/65535.*log2(421.))-1.;
  vec2 n=((vec2(t)+.5)*uCell.xy-uCell.zw)/uSize*2.-1.;return length(uEye+normalize(uFwd+uRight*n.x*uLens.x+uUp*n.y*uLens.y)*z-uHero);}
uvec4 at_(ivec2 q){return texelFetch(uG,clamp(q,ivec2(0),textureSize(uG,0)-1),0);}
vec3 soft(vec2 p){vec2 q=p*vec2(${SX}.,${SY}.)-.5,k=fract(q);ivec2 b=ivec2(floor(q));k=k*k*(3.-2.*k);vec3 s=mix(mix(raw(b),raw(b+ivec2(1,0)),k.x),mix(raw(b+ivec2(0,1)),raw(b+1),k.x),k.y);return pow(s/(1.+.25*s),vec3(.92));}
float pen_(vec2 g,vec2 f){return textureLod(uAtlas,(vec2(g.x+f.x,g.y+1.-f.y))/vec2(32.,16.),log2(32./uCell.x)).r;}
/** Titik di bidang datar setinggi y yang terlihat di p (satuan sel). */
vec3 rayAt(vec2 p){vec2 n=(p*uCell.xy-uCell.zw)/uSize*2.-1.;return uFwd+uRight*n.x*uLens.x+uUp*n.y*uLens.y;}
vec2 onPlane(vec2 p,float y){vec3 d=rayAt(p);return uEye.xz+d.xz*clamp((y-uEye.y)/min(d.y,-1e-3),0.,400.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/** Satu lingkaran riak: huruf dipilih menurut arah garisnya di sel ini, jadi lingkarannya setebal satu huruf. */
void ring(vec4 d,float r,float s,inout vec2 g,inout float k){vec4 e=d-r;if(s<=k||min(min(e.x,e.y),min(e.z,e.w))>0.||max(max(e.x,e.y),max(e.z,e.w))<0.)return;k=s;
  vec2 v=vec2(e.y-e.x+e.w-e.z,e.z-e.x+e.w-e.y)/uCell.xy;/* turunan ke kanan, ke atas */float a=abs(v.x)/max(abs(v.y),1e-4);g=a<.45?${glyph('~')}:a>2.4?${glyph('|')}:v.x*v.y<0.?${glyph('/')}:${glyph('\\')};}
/** Air: warna polos tanpa huruf. Huruf hanya muncul sebagai riak: dari langkah tokoh dan dari tetes hujan. */
vec3 water(vec2 p,ivec2 t,int m,float z){
  vec3 c=soft(p);vec2 f=fract(p),b=vec2(t);if(m==40)return c;float y=uEye.y+normalize(rayAt(b+.5)).y*z;vec2 w0=onPlane(b,y),w1=onPlane(b+vec2(1,0),y),w2=onPlane(b+vec2(0,1),y),w3=onPlane(b+1.,y),g=vec2(0.);float k=0.;
  if(length((w0+w3)*.5-uHero.xz)<uSpan+4.)for(int i=0;i<${RINGS};i++){vec4 q=uRings[i];if(q.z>2.4)continue;vec4 d=vec4(length(w0-q.xy),length(w1-q.xy),length(w2-q.xy),length(w3-q.xy));float s=q.w*pow(1.-q.z/2.4,1.4);for(int j=0;j<2;j++){float r=.25+1.35*q.z-.6*float(j);if(r>.1)ring(d,r,s*(1.-.28*float(j)),g,k);}}
  if(uRain>.05){vec2 w=(w0+w3)*.5,id=floor(w/2.1);float v=uTime*.55+hash(id)*7.,n=floor(v),u=fract(v);if(hash(id+n*1.7)<uRain*.75){vec2 o=(id+.5+(vec2(hash(id+n),hash(id+n+5.))-.5)*.35)*2.1;vec4 d=vec4(length(w0-o),length(w1-o),length(w2-o),length(w3-o));ring(d,.08+.62*u,.62*(1.-u)*smoothstep(38.,16.,z),g,k);}}
  if(uMeadow>2.){ // pantulan: sinar dipantulkan di bidang air, lalu dicari di gambar yang sudah ada
    vec3 d=normalize(rayAt(p));vec2 at=onPlane(p,y);d=normalize(vec3(d.x+k*.10,-d.y,d.z));vec3 from=vec3(at.x,y,at.y);float s=.35,got=0.;vec3 hit=vec3(0.);
    for(int i=0;i<22;i++){vec3 w=from+d*s-uEye;float fz=dot(w,uFwd);if(fz<.3)break;vec2 n=vec2(dot(w,uRight)/uLens.x,dot(w,uUp)/uLens.y)/fz;if(abs(n.x)>1.||n.y>1.)break;vec2 c1=((n*.5+.5)*uSize+uCell.zw)/uCell.xy;uvec4 u=at_(ivec2(c1*vec2(${SX}.,${SY}.)));int um=int(open4(u.r).a*255.+.5);vec2 v=open4(u.g).ba;float there=exp2((floor(v.x*255.+.5)*256.+floor(v.y*255.+.5))/65535.*log2(421.))-1.,here=length(w);
      if(um!=8&&um!=0&&here>there&&here-there<s*.35+1.2){hit=soft(c1);got=(1.-smoothstep(.8,1.,max(abs(n.x),n.y)))*smoothstep(90.,40.,s);break;}s*=1.24;}
    float facing=1.-abs(normalize(rayAt(p)).y);c=mix(c,hit*.85+c*.12,got*(.50+.42*facing*facing));}
  if(k>.02){float l=dot(c,vec3(.3,.55,.15));vec3 ink=l>.5?c*.45:min(c*1.4+vec3(.50,.58,.70),vec3(1.));c=mix(c,ink,pen_(g,f)*min(1.,k*1.25));}return c;}
/** Salju, pasir, abu: warna polos dengan huruf tanah yang samar; jejak kaki = cekungan yang diisi huruf. */
vec3 plainGround(vec2 p,ivec2 t,int m,float z,vec3 was,float pen){
  vec3 c=soft(p)*(1.-.18*(1.-pen));vec2 f=fract(p),b=vec2(t);if(uMeadow<3.)c=mix(c,was,.16);if(z>45.)return mix(c,was,smoothstep(45.,80.,z));
  bool snow=m==16,sand=m==17;if(snow)c=min(c*vec3(1.22,1.25,1.34),vec3(1.));/* tanpa huruf salju terlihat lebih gelap */float life=snow?16.:sand?8.:6.,y=uEye.y+normalize(rayAt(b+.5)).y*z,in_=0.,cell=0.,lip=0.,hot=0.;vec2 w=onPlane(p,y),wc=onPlane(b+.5,y);
  if(length(w-uHero.xz)<uSpan+1.)for(int i=0;i<${STEPS};i++){vec4 q=uSteps[i];if(q.w>life)continue;vec2 d=w-q.xy;if(dot(d,d)>1.)continue;float s=sin(q.z),o=cos(q.z),fade=1.-smoothstep(life*.35,life,q.w);vec2 e=vec2(d.x*o-d.y*s,d.x*s+d.y*o)/vec2(.15,.30),h=wc-q.xy;h=vec2(h.x*o-h.y*s,h.x*s+h.y*o)/vec2(.17,.32);
    float r=length(e);in_=max(in_,smoothstep(1.1,.75,r)*fade);lip=max(lip,smoothstep(1.,1.25,r)*smoothstep(1.75,1.3,r)*fade);cell=max(cell,step(length(h),1.)*fade);hot=max(hot,smoothstep(1.3,.3,r)*exp(-q.w*.7));}
  c*=1.-(snow?.42:.38)*in_;c*=1.+(snow?.10:.08)*lip;if(cell>0.){vec2 g=mod(b.x+b.y,2.)<1.?${glyph('o')}:${glyph(':')};c=mix(c,c*(snow?.50:.45),pen_(g,f)*cell);}
  if(!snow&&!sand&&hot>0.)c+=vec3(1.05,.30,.05)*hot*(.25+.75*pen_(${glyph('%')},f));return c;}
/** Huruf yang menempel di permukaan, bukan di layar. Hurufnya membentuk bahannya: garis sambungan batu, serat kayu, daun, retakan. Jadi saat kamera bergerak, huruf ikut bendanya. */
vec2 uv_(uvec4 u){return vec2(u.b&65535u,u.b>>16)/65535.*16.;}
vec2 slope(uvec4 o,vec2 q,ivec2 s,ivec2 e,inout float ok){vec2 sum=vec2(0.);float n=0.;for(int i=-1;i<2;i+=2){uvec4 u=at_(s+e*i);if(u.a!=o.a)continue;vec2 d=(mod(uv_(u)-q+8.,16.)-8.)*float(i);if(max(abs(d.x),abs(d.y))>.3)continue;sum+=d;n++;}if(n<.5)ok=0.;return sum/max(n,1.);}
vec3 rawAt(vec2 sp){vec2 q=sp-.5,k=fract(q);ivec2 b=ivec2(floor(q));return mix(mix(raw(b),raw(b+ivec2(1,0)),k.x),mix(raw(b+ivec2(0,1)),raw(b+1),k.x),k.y);}
/** Terang rata-rata yang dulu dihasilkan huruf dan dasarnya, dihitung dari warna aslinya. Rumusnya sama dengan CELL_FRAG. */
vec3 tone_(vec3 c,float day,float pen){float l=dot(c,vec3(.3,.55,.15)),v=clamp(sqrt(l*1.55),0.,1.);vec3 k=c/(l+.05)*mix(.05,1.,v)*(.55+.45*v)*1.12;k/=max(1.,max(k.r,max(k.g,k.b)));return k*(.3*pen+.7*mix(.27,.92,day));}
const vec2 INK[30]=vec2[30](G_DOT,G_COLON,G_DASH,G_EQUAL,G_PLUS,G_PCT, G_DOT,G_COLON,G_OPEN,G_O,G_ZERO,G_EIGHT, G_TICK,G_COLON,G_BAR,G_ELL,G_BAR,G_HA, G_TICK,G_V,G_V,G_Y,G_AND,G_PCT, G_DOT,G_COMMA,G_COLON,G_SLASH,G_PCT,G_HASH);/* tembok, batu bulat + tanah, kayu, daun, batu alam: dari tipis ke rapat */
float ink_(vec2 g,vec2 f){return textureLod(uAtlas,(vec2(g.x+f.x,g.y+1.-f.y))/vec2(32.,16.),1.3).r;}
vec3 surface(vec2 p,uvec4 mid,float z,vec3 was,float pen){
  vec2 sp=p*vec2(${SX}.,${SY}.),k=fract(sp)-.5;ivec2 s=ivec2(floor(sp));uvec4 o=at_(s);int kind=int(o.a>>28);if(kind==0||z>85.)return was;
  float day=smoothstep(.62,.80,uPaper);vec3 c=tone_(rawAt(sp),day,pen);float ok=1.;vec2 q=uv_(o),dx=slope(o,q,s,ivec2(1,0),ok),dy=slope(o,q,s,ivec2(0,1),ok),size=vec2(o.a&255u,o.a>>8&255u)/40.;
  if(ok>.5){q+=dx*k.x+dy*k.y;vec2 a=dx/uCell.x*${SX}.,b=dy/uCell.y*${SY}.,foot=vec2(length(vec2(a.x,b.x)),length(vec2(a.y,b.y)));bool turn=abs(b.y*size.y)<abs(b.x*size.x);
    vec2 l=log2(1./max(foot*(turn?vec2(13.,8.):vec2(8.,13.))*uPx,vec2(1e-5))),N=exp2(floor(l)),e=abs(fract(l)-.5);float show=smoothstep(.5,.42,max(e.x,e.y));if(N.x<1.||N.y<1.)show=0.;
    vec2 h=kind==1?vec2(.5)/N:vec2(0.),w=q+h,id=mod(floor(w),16.),c0=floor(fract(w)*N),f=fract(fract(w)*N);float r=hash(id*17.3+c0*1.37+float(kind)),r2=hash(id*5.1+c0*3.71+9.),on=1.;vec2 g=vec2(-1.);
    bool V=c0.x<.5,H=c0.y<.5;vec2 bar=turn?G_DASH:G_BAR,line=turn?G_BAR:G_DASH;float deep=1.;/* huruf isi lebih samar daripada garis bentuknya */int set=-1;
    if(kind==1){if(V||H){g=V&&H?G_PLUS:V?bar:line;if(r<.10)g=vec2(-1.);}else{set=0;deep=.55;}}
    else if(kind==2||kind==7){set=1;deep=.7;if(kind==7&&r>.5)set=-1;}else if(kind==3)set=2;else if(kind==4)set=3;else if(kind==9){if(mod(c0.x+c0.y,2.)<.5)g=G_COLON;deep=.7;}else{set=4;deep=.6;}
    if((g.x>=0.||set>=0)&&show>0.){if(turn)f=f.yx;vec2 up=turn?b.yx:b,ri=turn?a.yx:a;if(up.y<0.)f.y=1.-f.y;if(ri.x<0.)f.x=1.-f.x;float mark;
      if(set<0)mark=ink_(g,f);
      else{ // letak huruf tetap; jenisnya mengikuti terang di titik itu: makin jauh dari warna dasarnya, makin rapat. Pergantiannya memudar.
        vec2 to=((floor(w*N)+.5)/N-w);float det=dx.x*dy.y-dx.y*dy.x;vec2 ds=abs(det)<1e-9?vec2(0.):vec2(to.x*dy.y-to.y*dy.x,dx.x*to.y-dx.y*to.x)/det;
        float v=clamp(sqrt(dot(rawAt(sp+clamp(ds,-9.,9.)),vec3(.3,.55,.15))*1.55),0.,1.);v=mix(v,1.-v,day);float L=clamp(v*6.6-.5+(hash(id*7.7+3.)-.5)*1.5+(r-.5)*(kind==1?.3:1.6),0.,4.999);int i=set*6+int(L);mark=mix(ink_(INK[i],f),ink_(INK[i+1],f),smoothstep(.3,.7,fract(L)));}
      vec3 ink=mix(c*mix(1.,2.1,deep)+.03*deep,c*mix(1.,.38,deep),day);c=mix(c,min(ink,vec3(1.)),mark*show*.85);}}
  return mix(c,was,smoothstep(50.,85.,z));}
/** Huruf yang membentuk bendanya (?grass=6): rapat di tengah, menipis sampai kosong di tepi. Titiknya diam di permukaan, hurufnya tegak menghadap kamera dan selalu utuh. */
const vec2 FORM[27]=vec2[27](G_DOT,G_COMMA,G_SEMI,G_COLON,G_O,G_PCT,G_PCT,G_HASH,G_AT, G_DOT,G_COMMA,G_TICK,G_SEMI,G_V,G_V,G_Y,G_AND,G_PCT, G_DOT,G_TICK,G_COLON,G_SEMI,G_ELL,G_ELL,G_BAR,G_BAR,G_HA);/* batu, daun, kayu */
float bend(uvec4 u,uvec4 o){vec2 d=abs(vec2(u.g&255u,u.g>>8&255u)-vec2(o.g&255u,o.g>>8&255u))/255.;return max(d.x,d.y);}/* beda arah permukaan */
vec2 slant(uvec4 o,vec2 q,ivec2 s,ivec2 e,inout float ok){vec2 sum=vec2(0.);float n=0.;for(int i=-1;i<2;i+=2){uvec4 u=at_(s+e*i);if(u.a>>28!=o.a>>28||bend(u,o)>(o.a>>28==5u||o.a>>28==1u?.09:.3))continue;vec2 d=(mod(uv_(u)-q+8.,16.)-8.)*float(i);if(max(abs(d.x),abs(d.y))>.3)continue;sum+=d;n++;}if(n<.5)ok=0.;return sum/max(n,1.);}
vec3 shape(vec2 p,float z,vec3 was,float pen){
  vec2 sp=p*vec2(${SX}.,${SY}.),k=fract(sp)-.5,cell=uCell.xy/vec2(${SX}.,${SY}.);ivec2 s=ivec2(floor(sp));uvec4 o=at_(s);int kind=int(o.a>>28);if(kind==0||z>85.)return was;
  float day=smoothstep(.62,.80,uPaper),ok=1.;vec3 c=tone_(rawAt(sp),day,pen),base=c*mix(.74,.95,day);vec2 q0=uv_(o),q=q0,dx=slant(o,q,s,ivec2(1,0),ok),dy=slant(o,q,s,ivec2(0,1),ok),size=vec2(o.a&255u,o.a>>8&255u)/40.;
  bool pure=uMeadow>4.;if(pure)base=mix(uBack.rgb,c,uBack.w);
  vec2 a=dx/cell.x,b=dy/cell.y;float det=a.x*b.y-a.y*b.x;
  if(ok>.5&&abs(det)>1e-9){
    q+=dx*k.x+dy*k.y;vec2 U=vec2(b.y,-a.y)/det,V=vec2(-b.x,a.x)/det,g=(uMeadow>4.?vec2(6.,10.):vec2(7.,12.))*uPx; // satu ubin ke kanan dan ke atas, dalam piksel layar
    vec2 fit=max(vec2(max(abs(U.x)/g.x,abs(U.y)/g.y),max(abs(V.x)/g.x,abs(V.y)/g.y)),vec2(.01)),l=(vec2(o.a>>16&63u,o.a>>22&63u)-22.)/3.,N=mix(floor(exp2(l)+.01),exp2(floor(l)),lessThan(l,vec2(0.)));
    vec2 gs=g*clamp(min(fit.x/N.x,fit.y/N.y),.8,1.5),w=q*N-.5,c0=floor(w),hit=vec2(0.),at=vec2(0.),f=vec2(0.);float best=.5;
    for(int i=0;i<4;i++){vec2 n=c0+vec2(i&1,i>>1),d=(n+.5)/N-q,m=d.x*U+d.y*V,h=-m/gs;float e=max(abs(h.x),abs(h.y));if(e<best){best=e;hit=n;at=m;f=h+.5;}}
    if(best<.5){vec2 qa=(hit+.5)/N,sa=sp+at/cell,id=mod(floor(qa),16.),in_=fract(qa);float r=hash(id*5.1+floor(in_*N)*3.71+9.),whole=1.,near=0.;
      for(int i=0;i<4;i++){vec2 e=(vec2(i&1,i>>1)-.5)*gs*.8;uvec4 u=at_(ivec2(floor(sa+e/cell)));vec2 j=floor(sa+e/cell)-vec2(s),d=abs(mod(uv_(u)-q0-dx*j.x-dy*j.y+8.,16.)-8.);if(u.a>>16!=o.a>>16||max(d.x,d.y)>(kind==4?.22:.15)+.02*(abs(j.x)+abs(j.y))||(kind==5&&bend(u,o)>.1))whole=0.;
        e=vec2(i<2?float(i*2-1)*gs.x*1.6:0.,i>1?float(i*2-5)*gs.y*1.3:0.);u=at_(ivec2(floor(sa+e/cell)));bool in1=u.a>>28==o.a>>28&&bend(u,o)<(kind==4?.55:.25);if(in1)near+=.14;if(kind==4||kind==5){u=at_(ivec2(floor(sa+e*2.1/cell)));if(in1&&u.a>>28==o.a>>28&&bend(u,o)<(kind==4?.7:.35))near+=.11;}else if(in1)near+=.11;}
      if(whole>.5){
        float v=clamp(sqrt(dot(rawAt(sa),vec3(.3,.55,.15))*1.55),0.,1.),D;
        if(kind==1){vec2 e=(.5-abs(in_-.5))*size/(min(size.x,size.y)*.5);if(N.x<2.)e.x=1.;if(N.y<2.)e.y=1.;e=min(e,vec2(1.));D=1.-length(1.-e)*.95;D=D*(.55+.65*v)+(r-.5)*.16;}
        else if(kind==2)D=v*1.15-.1+(r-.5)*.15;
        else if(kind==7||kind==9)D=(r>.55?.15+.5*v:0.)+(r-.5)*.1;
        else D=(.12+.85*v*v+.25*v)*smoothstep(.1,1.,near)*(kind==5?.82:1.15)+(r-.5)*.2;
        if(pure&&kind==1){vec2 e=min((.5-abs(in_-.5))*size/(min(size.x,size.y)*.5)*vec2(N.x<2.?9.:N.x<5.?2.:1.,N.y<2.?9.:N.y<4.?2.:1.),vec2(1.));D=(1.-pow(length(1.-e),1.6))*(.74+.4*v)+(r-.5)*.1;}else if(pure){if(kind==3)D=.35+.6*v+(r-.5)*.3;else if(kind==9||kind==10)D=.25+.7*v;else if(kind==5)D=(.45+.6*v)*smoothstep(-.1,1.,near)+(r-.5)*.1;else if(kind==4)D=(.30+.9*v)*smoothstep(-.1,1.,near)+(r-.5)*.15;}
        D=clamp(D,0.,1.)*9.-.4;int set=kind==4?9:kind==3?18:0;
        if(D>0.){D=min(D,7.999);int i=set+int(D);float mark=mix(ink_(FORM[i],f),ink_(FORM[i+1],f),smoothstep(.35,.65,fract(D)))*min(1.,D*2.)*(1.-.4*uMove);vec3 ink=min(c*mix(2.,1.5,day)+mix(.05,.14,day),vec3(1.));if(pure){vec3 h=tone_(rawAt(sa),day,pen);float y=dot(h,vec3(.3,.55,.15));/* warna dan cahaya hanya ada di huruf */ink=min(mix(vec3(y),h,1.25)*mix(1.9,1.3,day)+mix(.09,.07,day),vec3(1.));mark=min(1.,mark*1.4);}base=mix(base,ink,mark);}}}}
  return mix(base,was,smoothstep(50.,85.,z));}
/** Tanah satu warna (?grass=9): huruf hanya di sekitar batas dua warna. Makin dekat ke batas makin rapat, dan warnanya warna di seberang batas. */
uniform float uFlat;
vec3 blend_(vec2 p,uvec4 o,float z,float pen,vec3 c){
  vec2 sp=p*vec2(${SX}.,${SY}.),k=fract(sp)-.5,cell=uCell.xy/vec2(${SX}.,${SY}.);ivec2 s=ivec2(floor(sp));float day=smoothstep(.62,.80,uPaper),ok=1.;if(o.a>>28!=11u||z>70.)return c;
  vec2 q0=uv_(o),dx=slant(o,q0,s,ivec2(1,0),ok),dy=slant(o,q0,s,ivec2(0,1),ok),a=dx/cell.x,b=dy/cell.y;float det=a.x*b.y-a.y*b.x;if(ok<.5||abs(det)<1e-9)return c;
  vec2 q=q0+dx*k.x+dy*k.y,U=vec2(b.y,-a.y)/det,V=vec2(-b.x,a.x)/det,g=vec2(7.,12.)*uPx,fit=max(vec2(max(abs(U.x)/g.x,abs(U.y)/g.y),max(abs(V.x)/g.x,abs(V.y)/g.y)),vec2(.01)),l=(vec2(o.a>>16&63u,o.a>>22&63u)-22.)/3.,N=mix(floor(exp2(l)+.01),exp2(floor(l)),lessThan(l,vec2(0.)));
  vec2 gs=g*clamp(min(fit.x/N.x,fit.y/N.y),.8,1.5),c0=floor(q*N-.5),at=vec2(0.),f=vec2(0.),hit=vec2(0.);float best=.5;
  for(int i=0;i<4;i++){vec2 n=c0+vec2(i&1,i>>1),d=(n+.5)/N-q,m=d.x*U+d.y*V,h=-m/gs;float e=max(abs(h.x),abs(h.y));if(e<best){best=e;hit=n;at=m;f=h+.5;}}
  if(best>=.5)return c;vec2 sa=sp+at/cell;vec3 own=sqrt(rawAt(sa)),sum=vec3(0.);float r=hash(mod(hit,16.*N)+3.),W=0.,n=0.;
  for(int i=0;i<12;i++){float an=float(i)*2.4+r*6.28,ra=.30*sqrt((float(i)+.5)/12.);vec2 e=vec2(cos(an),sin(an))*ra,m=(e.x*U+e.y*V)/cell;uvec4 u=at_(ivec2(floor(sa+m)));if(u.a>>28!=11u)continue;vec3 x=raw(ivec2(floor(sa+m)));float w=smoothstep(.05,.12,length(sqrt(x)-own));sum+=x*w;W+=w;n+=1.;}
  if(W<.5)return c;float D=clamp(W/n*2.1+(r-.5)*.25,0.,1.)*7.-.3;if(D<=0.)return c;int i=int(min(D,6.99));float mark=mix(ink_(FORM[i],f),ink_(FORM[i+1],f),smoothstep(.3,.7,fract(min(D,6.99))))*min(1.,D*2.);
  vec3 there=tone_(sum/W,day,pen);return mix(c,clamp(there+(there-c)*.3,0.,1.),mark*smoothstep(70.,50.,z));}
void main(){vec2 p=(gl_FragCoord.xy+uCell.zw)/uCell.xy;ivec2 t=ivec2(p);vec2 f=fract(p);vec4 g=texelFetch(uGlyph,t,0);vec3 c=texelFetch(uInk,t,0).rgb;float q=floor(g.r*255.+.5),row=floor(g.g*255.+.5),pen=mix(mix(1.12,1.,uCalm),.42,smoothstep(.62,.80,uPaper));if(uMeadow<4.5&&pen<g.b&&row<12.)q=(7.-floor(q/4.))*4.+mod(q,4.);/* siang: huruf gelap di dasar terang, jadi yang terang memakai huruf jarang. Bertukar tepat saat huruf dan dasarnya sama terang, jadi tidak terlihat melompat */vec2 a=vec2(q+f.x,row+1.-f.y);
  float ink=textureLod(uAtlas,a/vec2(32.,16.),log2(32./uCell.x)).r;c*=ink*pen+g.b*(1.-ink);if(uMove>0.&&(uMeadow<3.||texelFetch(uG,t*ivec2(${SX},${SY})+ivec2(${SX / 2},${SY / 2}),0).a>>28==0u))c=mix(c,body(p,pen),.45*uMove);
  if(uMeadow>0.&&int(open4(texelFetch(uG,t*ivec2(${SX},${SY})+ivec2(${SX / 2},${SY / 2}),0).r).a*255.+.5)==11)c=mix(uMeadow>2.?tone_(rawAt(p*vec2(${SX}.,${SY}.)),smoothstep(.62,.80,uPaper),pen)*.66:c*.35+body(p,pen)*.35,c,smoothstep(28.,46.,away(t))); // tanah di bawah rumput goresan diredupkan
  if(uMeadow>4.)c=mix(mix(uBack.rgb,c,uBack.w),texelFetch(uInk,t,0).rgb,min(1.,ink*1.15));/* jauh, langit, binatang: hurufnya saja */
  if(uMeadow>4.&&int(open4(texelFetch(uG,t*ivec2(${SX},${SY})+ivec2(${SX / 2},${SY / 2}),0).r).a*255.+.5)==11)c=mix(mix(uBack.rgb,tone_(rawAt(p*vec2(${SX}.,${SY}.)),smoothstep(.62,.80,uPaper),pen),.10+uBack.w),c,smoothstep(28.,60.,away(t)));
  if(uMeadow>1.){uvec4 u=texelFetch(uG,t*ivec2(${SX},${SY})+ivec2(${SX / 2},${SY / 2}),0);int m=int(open4(u.r).a*255.+.5);bool wet=m==8||m==40;if(uFlat>.5&&!wet&&m!=41){}else if(wet||(m>=16&&m<=18)||m==41){vec2 v=open4(u.g).ba;float z=exp2((floor(v.x*255.+.5)*256.+floor(v.y*255.+.5))/65535.*log2(421.))-1.;vec3 far_=c;c=wet?water(p,t,m,z):plainGround(p,t,m,z,c,pen);if(uMeadow>4.)c=mix(mix(uBack.rgb,c,wet?.55:.3),far_,smoothstep(45.,80.,z));}
    else if(uMeadow>2.&&m!=11&&m!=0){vec2 v=open4(u.g).ba;float z=exp2((floor(v.x*255.+.5)*256.+floor(v.y*255.+.5))/65535.*log2(421.))-1.;c=uMeadow>3.?shape(p,z,c,pen):surface(p,u,z,c,pen);}}
  if(uFlat>.5){uvec4 u=at_(ivec2(floor(p*vec2(${SX}.,${SY}.))));int m=int(open4(u.r).a*255.+.5);
    bool by=m==47;for(int i=0;i<4&&!by;i++)by=at_(t*ivec2(${SX},${SY})+ivec2((i&1)*${SX - 1},(i>>1)*${SY - 1})).r>>24==47u;if(by){/* di balik batu dan pohon huruf: warna di sebelahnya */vec3 s=vec3(0.);float n=0.;for(int i=0;i<8;i++){vec2 e=vec2(cos(float(i)*.785),sin(float(i)*.785))*vec2(3.,4.);ivec2 q=ivec2(floor(p*vec2(${SX}.,${SY}.)+e));if(int(open4(at_(q).r).a*255.+.5)!=47){s+=raw(q);n+=1.;}}if(n>0.)c=tone_(s/n,smoothstep(.62,.80,uPaper),pen);}
    else if(m==1||m==11||(m>=16&&m<=18)){vec2 v=open4(u.g).ba;float z=exp2((floor(v.x*255.+.5)*256.+floor(v.y*255.+.5))/65535.*log2(421.))-1.;vec3 b=tone_(rawAt(p*vec2(${SX}.,${SY}.)),smoothstep(.62,.80,uPaper),pen);if(m>=16)b=plainGround(p,t,m,z,b,pen);/* jejak kaki tetap ada */c=blend_(p,u,z,pen,b);if(m==11)c*=mix(.72,1.,smoothstep(28.,46.,away(t)));}}
  // Jauh dari tokoh: bentuk 3D-nya terlihat, hurufnya tetap ada tetapi lebih samar. Di dekat tokoh huruf penuh.
  float far=uSoft>0.?smoothstep(18.,40.,away(t))*uSoft:0.;if(far>0.){vec2 q=p*vec2(${SX}.,${SY}.)-.5,k=fract(q);ivec2 b=ivec2(floor(q));k=k*k*(3.-2.*k);vec3 s=mix(mix(raw(b),raw(b+ivec2(1,0)),k.x),mix(raw(b+ivec2(0,1)),raw(b+1),k.x),k.y);s=pow(s/(1.+.25*s),vec3(.92));c=mix(c,s*.60+c*.66,far);}
  o=vec4(c,1.);}`.replace(/G_[A-Z]+/g, (k) => glyph({ G_DASH: '-', G_EQUAL: '=', G_PLUS: '+', G_DOT: '.', G_COMMA: ',', G_SLASH: '/', G_BACK: '\\', G_BAR: '|', G_OPEN: '(', G_CLOSE: ')', G_COLON: ':', G_AND: '&', G_V: 'v', G_Y: 'Y', G_PCT: '%', G_O: 'o', G_ZERO: '0', G_EIGHT: '8', G_TICK: "'", G_ELL: 'l', G_HA: 'H', G_HASH: '#', G_SEMI: ';', G_AT: '@' }[k]));

// Tanpa huruf: gambar kecilnya dipakai apa adanya, dengan garis tipis di tepi bentuk.
const PLAIN_FRAG = `${COMMON}uniform highp usampler2D uG;uniform vec4 uCell;out vec4 o;
void main(){ivec2 t=ivec2((gl_FragCoord.xy+uCell.zw)/uCell.x*${SX}.);vec4 a=open4(texelFetch(uG,t,0).r),g=open4(texelFetch(uG,t,0).g);float z=dec(g.ba),e=0.;for(int i=0;i<2;i++){vec4 q=open4(texelFetch(uG,t+ivec2(i,1-i),0).g);e=max(e,max(step(.05*z*(uLook==2?.03:1.)+.25,abs(dec(q.ba)-z)),smoothstep(.25,.6,length(q.xy-g.xy))));}o=vec4(a.rgb*a.rgb*1.8*(1.-.55*e),1.);}`;

// Tokoh: papan yang selalu menghadap kamera, dengan huruf yang lebih rapat dari dunia.
const HERO_VERT = `${COMMON}uniform vec4 uBox;uniform float uFlip;out vec2 vQ;void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*1.04-.02;vQ=uBox.xy+c*uBox.zw;gl_Position=uVP*vec4(uHero+uRight*vQ.x+(uFlip>.5?vec3(uUp.x,-uUp.y,uUp.z):uUp)*vQ.y,1.);}`;
const HERO_FRAG = `${COMMON}
precision highp sampler2DArray;uniform sampler2DArray uFig;uniform sampler2D uAtlas;uniform highp usampler2D uG;uniform vec4 uBox,uView;/* geser grid px, sel px */ uniform vec4 uEnv;/* langit, terkena bulan, terkena matahari, piksel per unit */
uniform float uFrame,uRange,uLetter,uFlip,uSlack;/* benda yang kurang dari ini di depannya tidak menutupi */uniform vec3 uTint[16];uniform float uRow[16];in vec2 vQ;out vec4 o;
struct F{int part;float ao;vec3 n;float z;bool on;};
F fig(vec2 q){F f;vec2 t=(q-uBox.xy)/uBox.zw;ivec3 z=textureSize(uFig,0);ivec2 p=ivec2(floor(t*vec2(z.xy)));if(p.x<0||p.y<0||p.x>=z.x||p.y>=z.y){f.on=false;return f;}ivec4 a=ivec4(texelFetch(uFig,ivec3(p,int(uFrame)),0)*255.+.5);f.on=a.a>0;f.part=a.r>>4;f.ao=float(a.r&15)/15.;vec2 v=vec2(a.gb)/255.*2.-1.;f.n=vec3(v,sqrt(max(0.,1.-dot(v,v))));f.z=(float(a.a-1)/253.*2.-1.)*uRange;return f;}
void main(){
  if(uFlip>.5&&int(open4(texelFetch(uG,ivec2((gl_FragCoord.xy+uView.xy)/uView.zw*vec2(${SX}.,${SY}.)),0).r).a*255.+.5)!=8)discard;
  gW=areas(uHero.xz);vec2 cs=vec2(uLetter,uLetter*1.62),cell=floor(vQ/cs),mid=(cell+.5)*cs,uv=vQ/cs-cell;F s;s.on=false;int cov=0;float best=9.;
  for(int j=0;j<4;j++)for(int i=0;i<3;i++){vec2 e=(vec2(float(i),float(j))+.5)/vec2(3.,4.)-.5;F f=fig(mid+e*cs);if(!f.on)continue;cov++;float d=dot(e,e)-f.z*.4;if(d<best){best=d;s=f;}}
  if(cov<3)discard;
  vec3 back=-uFwd,p=uHero+uRight*mid.x+uUp*mid.y+back*-s.z;
  // Tertutup benda di depannya?
  ivec2 g=ivec2((gl_FragCoord.xy+uView.xy)/uView.zw*vec2(${SX}.,${SY}.));if(uFlip<.5&&dec(open4(texelFetch(uG,g,0).g).ba)<length(uHero+uRight*vQ.x+uUp*vQ.y-uEye)-uSlack)discard;
  vec3 n=normalize(uRight*s.n.x+uUp*s.n.y+back*s.n.z);int row=int(uRow[s.part]);
  vec3 l=light(p,n,max(uEnv.x,.35),uEnv.yz,1.,.15)*1.7+vec3(.46,.47,.52)*(.6+.4*s.n.y)+vec3(.34,.38,.48)*pow(1.-s.n.z,2.);
  vec3 c=uTint[s.part]*l*mix(.2,1.,s.ao*s.ao);if(row==5)for(int i=0;i<2;i++){vec3 q=uFire[i].xyz-p;float r2=dot(q,q);c+=vec3(1.9,.84,.25)*uFire[i].w*pow(max(0.,dot(n,normalize(q/sqrt(r2)+back))),18.)*.8/(1.+r2*.1);}
  float inner=0.;for(int i=0;i<8;i++){float a=float(i)*.785;if(fig(mid+vec2(cos(a),sin(a))*cs*vec2(1.7,1.3)).on)inner+=.125;}inner=smoothstep(.35,1.,inner)*float(cov)/12.;
  float lum=dot(c,vec3(.3,.55,.15)),lv=clamp(pow(lum*1.5,.5),0.,1.)*mix(.6,1.,inner);c*=mix(.85,1.,inner);lum=dot(c,vec3(.3,.55,.15));
  float level=floor(clamp(lv*8.+(h21(cell+float(s.part)*13.)-.5)*.15,1.,7.99));vec2 at=vec2(level*4.+mod(cell.x+cell.y,2.)+uv.x,float(row)+1.-uv.y);
  float ink=textureLod(uAtlas,at/vec2(32.,16.),log2(32./(cs.x*uEnv.w))).r;vec3 col=c/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv)*1.2;o=vec4(col*(1.-.22*uPaper)*(ink+mix(.17,.62,uPaper)*inner*(1.-ink)),1.);if(ink+inner*.6<.12)discard;if(uFlip>.5)o=vec4(o.rgb*.42,.55);
}`;
// Api, bara rune, dan debu kaca: huruf kecil yang melayang. Jenis: 0 api, 1 rune, 2 debu.
const MOTE_VERT = `${COMMON}uniform float uDry;/* di bawah atap: jarak kering di sekitar tokoh */ uniform vec2 uKind;/* jenis, jumlah api atau cuaca */ uniform float uPx;uniform vec3 uTip;uniform vec4 uAll[32];uniform float uAmount;out vec2 vUv;out vec3 vC;flat out vec2 vG;out float vD;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
void main(){float id=float(gl_InstanceID),t=uTime;vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=c;vec3 p;float z;
  if(uKind.x<.5){vec4 F=uAll[int(mod(id,uKind.y))];float a=h11(id*1.7),k=fract(h11(id)+t*(.75+.6*h11(id*3.))),s=F.w,g=a*6.283;p=F.xyz+vec3(cos(g),0.,sin(g))*(.62*sqrt(h11(id*5.))*(1.-k*.85))*s+vec3(sin(t*3.+id)*.1*k,k*k*2.3+.05,0.)*s;z=.11*s*(1.2-k*.6);vC=mix(vec3(1.5,1.1,.5),mix(vec3(1.35,.5,.12),vec3(.6,.08,.03),smoothstep(.45,1.,k)),smoothstep(0.,.4,k));vG=vec2(28.-floor(k*7.)*4.+floor(h11(id*9.)*4.),1.);}
  else if(uKind.x<1.5){float k=fract(h11(id)+t*.9),g=h11(id*7.)*6.283;p=uTip+vec3(cos(g),0.,sin(g))*.17*h11(id*2.)+vec3(0.,k*.75,0.);z=.055*(1.2-k*.7);vC=mix(vec3(1.4,.9,.4),vec3(1.,.22,.06),k)*(1.-k*.5);vG=vec2(20.-floor(k*5.)*4.+floor(h11(id*9.)*4.),1.);}
  else if(uKind.x>2.5){ // cuaca di sekitar kamera: 1 hujan, 2 salju, 3 abu, 4 pasir
    vec3 fall=uKind.y<1.5?vec3(2.4,-19.,0.):uKind.y<2.5?vec3(1.1,-1.5,.5):uKind.y<3.5?vec3(.7,-.6,.3):vec3(-15.,-.4,2.),B=vec3(44.,22.,44.),o=vec3(h11(id*1.3),h11(id*2.7),h11(id*4.1))*B+fall*t+vec3(sin(t*.7+id),0.,cos(t*.6+id*2.))*(uKind.y<1.5?0.:.7);
    p=uEye+uFwd*14.+mod(o-uEye-uFwd*14.,B)-B*.5;p.y+=uKind.y>3.5?sin(p.x*.35+t*2.)*.5:0.;z=uKind.y<1.5?mix(.075,.18,uAmount):uKind.y>3.5?.11:mix(.075,.10,uAmount);vC=(uKind.y<1.5?vec3(.36,.43,.54):uKind.y<2.5?vec3(.62,.68,.8):uKind.y>3.5?vec3(.62,.46,.28):mix(vec3(.25,.23,.23),vec3(1.2,.4,.08),step(.86,h11(id*6.))))*smoothstep(26.,10.,length(p-uEye));vG=uKind.y<1.5?vec2(8.,2.):uKind.y>3.5?vec2(4.+floor(h11(id*4.)*4.),0.):vec2((uKind.y<2.5?8.:4.)+floor(h11(id*4.)*4.),4.);}
  else{p=vec3((h11(id)-.5)*90.+sin(t*.13+id)*1.2,.4+fract(h11(id*3.1)-t*.006*(.5+h11(id*7.)))*44.,-14.+h11(id*1.7)*110.);float q=(-16.7-p.z)/uMoon.z;vec2 w=(p+uMoon*q).xy;vec4 g=pane(w);vC=g.rgb*1.8*(.6+.4*sin(t*.7+id*3.));z=.09;vG=vec2(4.+floor(h11(id*4.)*4.),4.);if(g.a<.9)p=vec3(0.,-90.,0.);}
  float d=length(p-uEye);if(uKind.x>2.5&&(d<3.5||(uKind.y<3.5&&length(p.xz-uHero.xz)<uDry)))p.y=-900.;if(uKind.x<.5)vC*=mix(1.,.45,smoothstep(120.,320.,d));z=max(z,d*uLens.y*2.*uPx);vD=d;gl_Position=uVP*vec4(p+uRight*(c.x-.5)*z+uUp*(c.y-.5)*z*1.6,1.);}`;
const MOTE_FRAG = `${COMMON}uniform sampler2D uAtlas;uniform highp usampler2D uG;uniform vec4 uView;in vec2 vUv;in vec3 vC;flat in vec2 vG;in float vD;out vec4 o;
void main(){ivec2 g=ivec2((gl_FragCoord.xy+uView.xy)/uView.zw*vec2(${SX}.,${SY}.));if(dec(open4(texelFetch(uG,g,0).g).ba)<vD-.9)discard;float k=texture(uAtlas,vec2(vG.x+vUv.x,vG.y+1.-vUv.y)/vec2(32.,16.)).r;o=vec4(vC*k,k*.6);}`;
return { ROSE_FRAG, HAZE_FRAG, GLASS_FRAG, MESH_VERT, meshFrag, DEPTH_VERT, DEPTH_FRAG, FULL_VERT, SKY_FRAG, CELL_FRAG, SCREEN_FRAG, PLAIN_FRAG, HERO_VERT, HERO_FRAG, MOTE_VERT, MOTE_FRAG, grassVert, GRASS_FRAG, SPLASH_VERT, COMMON, PLACE, PACKED, PACK };
}
