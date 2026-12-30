// The Glass Nave → The Frost Steps → The Broken Span → Stillbell Peak: cahaya, salju, dan jalur (runtime, tanpa Three.js). Bentuknya di north.scene.mjs.
import { WALK, floorAt, step, ledge, lane } from './north.land.mjs';

// Bulan dingin di belakang puncak. uArea: 9 undakan, 11 jurang, 13 puncak.
const GLSL = `vec3 northSky(vec3 p){
 // malam dingin; terang bulan di belakang puncak, awan tipis tertarik angin
  vec2 at=uArea==13.?vec2(5.,62.):uArea==11.?vec2(1.,3.):vec2(-2.,33.),sz=uArea==13.?vec2(.8,.62):uArea==11.?vec2(1.,1.5):vec2(.8,1.2);
  vec2 q=(p.xy-at)*sz;float k=uArea==13.?1500.:uArea==11.?300.:330.,g=exp(-dot(q,q)/k),b=vn(p.xy*vec2(.02,.09)+p.y*.02+3.)*.6+vn(p.xy*vec2(.05,.24)+9.)*.4;
  vec3 c=vec3(.028,.038,.062)+vec3(.50,.62,.82)*g*(.25+1.15*b)+vec3(.085,.11,.155)*b;
  return uArea==11.?mix(c,vec3(.19,.235,.32)*(.6+.6*vn(p.xy*vec2(.04,.12))),smoothstep(0.,-16.,p.y)):c;
}
vec3 regionShade(vec3 p,vec3 n,float sky,float moon,vec3 vis,float wrap,bool self){
  vec3 c=vec3(.17,.20,.26)*(.2+.8*sky)*(.55+.45*n.y)*(uArea==13.?mix(1.,.5,step(.7,n.y)):1.)+vec3(.27,.31,.385)*max(0.,n.z)*(.25+.75*sky)+vec3(.10,.12,.155)*max(0.,-n.x)*sky+vec3(.74,.84,1.)*moon*max(0.,dot(n,uMoon))*(uArea==13.?1.25:.85);
  if(self)c+=vec3(.46,.47,.52);
  for(int i=1;i<3;i++){vec3 q=uLight[i]-p;float r2=dot(q,q);c+=uCol[i]*uPower[i]*(self?1.:vis[i])*max(0.,mix(dot(n,q)/sqrt(r2),.6,wrap))*1.5/(1.+r2*.2);}
  if(self)return c;
  float bank=vn(vec2(p.x*.035+p.z*.03,p.y*.09+p.z*.05))*.65+vn(vec2(p.x*.09,p.y*.22+4.))*.35,d;vec3 mist=vec3(.20,.25,.34);
  if(uArea==9.){d=clamp(smoothstep(-20.,-74.,p.z)*.6+smoothstep(24.,40.,p.y)*(.15+.7*bank)+smoothstep(-6.,-40.,p.z)*.25*bank,0.,.97);mist=mix(mist*.75,northSky(p)*1.05,smoothstep(24.,44.,p.y));}
  else if(uArea==11.){d=clamp(smoothstep(-6.,-34.,p.y)*(.45+.75*bank)+smoothstep(-8.,-72.,p.z)*.62,0.,.96);if(p.z<-71.)d=abs(p.x-1.)<1.3&&p.z<-85.3&&p.z>-86.8&&n.z>.8?.42:.74;mist=mix(mist*1.05,vec3(.30,.375,.50),smoothstep(-20.,-80.,p.z))*(.7+.5*bank);}
  else {d=clamp(smoothstep(-44.,-90.,p.z)*.82+smoothstep(-8.,-40.,p.z)*.35*bank*exp(-max(0.,p.y)*.09),0.,.95);}
  return mix(c,mist,d)*(uArea==9.?1.32:1.2);
}
`;
/** Ganti satu potongan shader inti; berhenti dengan jelas kalau potongannya sudah berubah. */
const swap = (src, from, to) => { if (!src.includes(from)) throw new Error('north.region: shader part not found: ' + from.slice(0, 50)); return src.replace(from, () => to); };
const cell = (src) => [
  ['float t=uView.w,r=', 'if(uArea>=9.){vec3 b=own==9?vec3(1.36,1.42,1.52):own==2?vec3(1.4,1.4,1.46):own==14?vec3(1.55,1.2,.74):own==15?vec3(.62,.60,.62):own==8?vec3(.62,.70,.86):BASE[own];c=b*light*(own==2?.25+1.1*s.detail:.25+1.05*s.detail);}\n  float t=uView.w,r='],
  ['else if(own==10&&uArea>=3.)c=westSky(p);', 'else if(own==10)c=northSky(p);'],
  ["&&own==8&&p.z<-12.)", "&&own==8)"],
  ['own==4||own==8||', 'own==4||own==8||own==9||'],
].reduce((s, [a, b]) => swap(s, a, b), src);
// Salju di semua permukaan yang menghadap ke atas; di undakan makin tebal makin ke atas, dengan sisa rumput di bawah.
const surface = (src, { area }) => swap(src, 'detail=clamp(detail*tone,0.,1.);', `  if(m!=0&&m!=10&&m!=14){ // salju di semua permukaan yang menghadap ke atas
    vec3 g=normalize(vN);if(!gl_FrontFacing)g=-g;
    float cov=${area === 9 ? 'smoothstep(-3.,21.,vP.y)' : '1.'},s=fbm(vP*vec3(.55,.9,.55)+3.)*.6+f*.4;
    float need=mix(1.12,m==8?${area === 9 ? '.72' : '.62'}:.6,cov)+(s-.5)*mix(1.5,.75,cov);if(m==2)need=mix(1.2,1.08,cov)+(s-.5)*.7;
    if(g.y>need){m=9;detail=.55+.45*vn(vec3(vP.x*.5+vP.z*.2,2.,vP.z*2.1));n=normalize(g+vec3(vn(vP*1.3)-.5,0.,vn(vP*1.3+9.)-.5)*.35);}
    ${area === 9 ? 'else if(mat==8&&g.y>.8&&vP.y<3.&&fbm(vec3(vP.xz*.35,6.))>.5){m=1;detail=.3+.5*f;}' : ''}
  }
  detail=clamp(detail*tone,0.,1.);`);
// Huruf salju yang terbawa angin menyamping, di beberapa kedalaman supaya ada yang lewat di belakang benda.
const snow = (LIT) => `${LIT}
uniform vec2 uKind;out vec2 vUv;out float vA;flat out float vG;
void main(){
  float id=float(gl_InstanceID),near=h11(id*2.3),t=uView.w,big=max(1.,uRes.y/uView.z/20.);vec2 hv=uRes/uView.z*.5+1.5,c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=c;
  vec2 m=vec2(h11(id*1.7)*2.*hv.x-t*(2.6+2.*near),h11(id*3.9)*2.*hv.y-t*(1.1+.9*near))+vec2(.35*sin(t*1.3+id),0.);
  float gust=vn(vec2(m.x*.05-m.y*.08,m.y*.12+id*.001));m=uView.xy+mod(m-uView.xy,2.*hv)-hv;
  float z=mix(-60.,24.,near);vec3 p=vec3(m.x,(m.y+z*uProj.x)/uProj.y,z);float s=(.075+.10*near*near)*big*(.8+.4*h11(id*7.));
  gl_Position=clip(m+(c-.5)*vec2(s,s*1.62),depth01(p));float k=h11(id*5.1);vG=k<.55?3.:k<.8?6.:11.;vA=(.25+.6*near)*(.35+.9*gust);
}`;

/** Tinggi layar terjauh: h, atau kurang kalau petanya (selebar w) tidak cukup lebar untuk layar ini. */
const fit = (w, h, tall = h) => () => (innerHeight > innerWidth ? tall : Math.min(h, (w * innerHeight) / innerWidth));
const map = (key, id, o) => { const { pads } = WALK[key]; return { id, mist: [0.36, 0.43, 0.55], fire: 'camp', power: [0, 1.7, 1.7], fires: 1, env: [0.8, 0.55], ground: (x, z, y) => floorAt(pads, x, z, y) ?? 0, walk: (p, from) => step(pads, p, from), ...o }; };
const to = (area, side) => { const [x, z] = WALK[area].at[side]; return { to: area, x, z }; };
const { steps, span, peak } = WALK, END = ledge(span.north);
export default {
  gates: { north: to('steps', 'south') },
  glsl: GLSL, cell, surface,
  weather: { vert: snow, frag: 'rain', set: () => 2600 },
  maps: {
    steps: map('steps', 9, {
      url: new URL('../steps.cells', import.meta.url), name: 'The Frost Steps', edges: [24], far: { h: 68, v: 25, up: 0, roam: [-1, 1] }, max: fit(118, 68, 78), vista: { x: -15, z: 13, r: 5 },
      exits: [{ side: 's', at: steps.south, to: 'north' }, { side: 'n', at: steps.north, lo: -5.6, hi: 5.6, high: 14, ...to('span', 'south') }],
      signs: [[-11, 24, 6, '↑ The Broken Span · Stillbell Peak']],
    }),
    span: map('span', 11, {
      url: new URL('../span.cells', import.meta.url), name: 'The Broken Span', edges: [24], far: { h: 54, v: 6, up: 0, roam: [-6, 6] }, max: fit(124, 54, 66), vista: { x: -6, z: 1.6, r: 7 },
      exits: [{ side: 's', at: span.south, x0: -48, wide: [-64, -30], ...to('steps', 'north') }, { side: 'n', at: span.north, lo: END - 2.6, hi: END + 2.6, x0: END, high: 14, ...to('peak', 'south') }],
      signs: [[END, span.north + 6, 6, '↑ Stillbell Peak']],
    }),
    peak: map('peak', 13, {
      url: new URL('../peak.cells', import.meta.url), name: 'Stillbell Peak', edges: [24, 48], far: { h: 120, v: 48, up: 0, roam: [-2, 4] }, max: fit(212, 120, 124), vista: { x: lane(26), z: 26, r: 8 },
      exits: [{ side: 's', at: peak.south, x0: lane(peak.south), ...to('span', 'north') }],
    }),
  },
};
