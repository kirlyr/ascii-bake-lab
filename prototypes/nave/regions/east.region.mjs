// Rute timur: tepi timur pusat → The Chronicle Road → The Long Drift → The Buried Reach. Cara kerja wilayah: README.md.
import { HEIGHT, mix, smooth } from './east.mjs';

/** Ganti satu potongan shader inti; gagal keras kalau potongannya sudah berubah. */
const swap = (src, from, to) => { if (!src.includes(from)) throw new Error(`Shader inti berubah: ${from.slice(0, 40)}`); return src.replace(from, () => to); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Langit malam di barat berubah menjadi debu emas pucat; badai pasir berdiri di ujung timur.
const glsl = `
float dawn(float x){return uArea==9.?smoothstep(-62.,34.,x):1.;}
vec3 eastSky(vec3 p){
  float f=dawn(p.x),b=vn(p.xy*vec2(.02,.09)+3.)*.65+vn(p.xy*vec2(.05,.24)+9.)*.35;vec2 q=(p.xy-(uArea==9.?vec2(66.,16.):uArea==11.?vec2(44.,15.):vec2(6.,17.)))*vec2(.62,1.);float g=exp(-dot(q,q)/(uArea==9.?900.:520.));
  vec3 night=vec3(.040,.047,.066)+vec3(.16,.175,.21)*b*exp(-max(0.,p.y)*.035),day=vec3(.095,.078,.062)+vec3(1.22,1.0,.66)*g*(.45+.85*b)+vec3(.62,.50,.33)*exp(-max(0.,p.y-16.)*.10)*(.45+.8*b);
  vec3 c=mix(night,day,f);
  if(uArea>10.){float e=(uArea==11.?70.:20.)-p.y*.22+11.*vn(vec2(p.y*.16,2.))+4.*vn(vec2(p.y*.55,p.x*.2+7.)),s=smoothstep(-1.,5.,p.x-e),w=vn(p.xy*vec2(.10,.13)+20.)*.6+vn(p.xy*vec2(.26,.33)+4.)*.4;c=mix(c,vec3(.30,.215,.135)*(.10+1.25*w),s*.95);}
  return c;
}
vec3 regionShade(vec3 p,vec3 n,float sky,float moon,vec3 vis,float wrap,bool self){ // matahari rendah dari kanan, debu menebal ke arah jauh dan ke timur
  float f=dawn(p.x);vec3 warm=vec3(1.42,1.16,.78),cold=vec3(.42,.47,.58);
  vec3 c=mix(vec3(.15,.17,.21),vec3(.155,.14,.125),f)*(.25+.75*sky)*(.55+.45*n.y)+mix(vec3(.17,.19,.23),vec3(.15,.13,.105),f)*max(0.,n.z)*(.25+.75*sky);
  c+=mix(cold*.55,warm,f)*moon*max(0.,dot(n,uMoon))*1.12;if(self)c+=vec3(.40,.36,.30);
  for(int i=0;i<3;i++){vec3 q=uLight[i]-p;float r2=dot(q,q);c+=uCol[i]*uPower[i]*(self?1.:vis[i])*max(0.,mix(dot(n,q)/sqrt(r2),.6,wrap))*1.9/(1.+r2*(i==0?.12:.2));}
  if(self)return c;float bank=vn(vec2(p.x*.035,p.z*.07+p.y*.05)+6.);
  float d=clamp(smoothstep(-22.,-76.,p.z)*.86+smoothstep(-12.,-34.,p.z)*(.06+.42*bank*exp(-max(0.,p.y)*.09))*mix(.6,1.,f),0.,.94);
  return mix(c,eastSky(vec3(p.x,max(p.y,0.)*.5+17.,0.))*mix(.9,.66,f),d);
}
`;
const cell = (src) => {
  src = swap(src, '  float t=uView.w,r=h21(', `  if(own==9){c*=vec3(2.15,2.25,2.2);float l0=dot(c,vec3(.3,.55,.15));c*=mix(.42,1.25,smoothstep(.12,.62,l0));}if(own==12)c*=vec3(1.7,2.1,2.2);if(own==2)c*=1.15;
  c*=mix(vec3(1.),mix(vec3(1.22,.94,.76),vec3(1.20,1.17,1.06),smoothstep(.04,.75,dot(c,vec3(.3,.55,.15)))),dawn(p.x));
  float t=uView.w,r=h21(`);
  src = swap(src, 'if(own==2){ // batu basah', 'if(false){ // jalan kering');
  src = swap(src, 'c=westSky(p);', '{c=eastSky(p);c*=mix(vec3(1.),mix(vec3(1.18,.94,.78),vec3(1.62,1.50,1.32),smoothstep(.15,.9,dot(c,vec3(.3,.55,.15)))),dawn(p.x));}');
  return swap(src, '  float level=floor(', '  if(own==9)row=9.;\n  float level=floor('); // pasir memakai huruf pasir
};
const surface = (src) => swap(swap(src, '    detail=brick*', `    if(mat==12){vec2 g=vec2(q.x*2.1,q.y*1.55),c=floor(g),r2=fract(g);float k=h21(c),a=step(abs(r2.x-.5),.13)*step(abs(r2.y-.5),.36),b=step(abs(r2.y-.5),.14)*step(abs(r2.x-.5),.34),d2=step(abs(length(r2-.5)-.26),.1);float gl=k<.3?a:k<.5?b:k<.7?max(a,b):k<.88?d2:0.;detail=mix(.95,.10,gl);n=normalize(vN);if(!gl_FrontFacing)n=-n;return;}moss=0.;
    detail=brick*`), // batu berukir
  '  else if(mat==15)detail=', '  else if(mat==9){float rp=sin(vP.x*.55+vP.z*2.1+5.*fbm(vec3(vP.xz*vec2(.10,.2),2.)));detail=.52+.22*f+.20*rp*smoothstep(-40.,0.,vP.z);}\n  else if(mat==15)detail='); // riak pasir
// Pasir terbang: goresan pendek mendatar dari timur ke barat, bergelombang mengikuti angin.
const weather = {
  vert: (LIT) => `${LIT}
uniform vec2 uKind;out vec2 vUv;out vec4 vC;flat out vec2 vG;
void main(){
  int part=gl_InstanceID%4;float id=float(gl_InstanceID/4),t=uView.w,low=step(h11(id*2.9),.62);vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)),hv=uRes/uView.z*.5+3.,z=vec2(.10,.15)*uKind.x;vUv=c;
  float sp=(.10+.14*h11(id*1.3))*mix(1.,1.7,low),x=uView.x+hv.x-fract(h11(id*7.7)+t*sp)*hv.x*2.;x+=float(part)*z.x*.92;
  float dz=mix(-26.,30.,h11(id*3.7)),y=mix(1.+h11(id*5.1)*26.,.10+.9*h11(id*5.1)*h11(id*8.),low);y+=.35*sin(x*.35+id+t*.8);vec3 p=vec3(x,y+uKind.y,dz);
  gl_Position=clip(toMap(p)+(c-.5)*z,depth01(p)-.003);float gust=smoothstep(.35,.75,vn(vec2(x*.05+t*.5,dz*.12+y*.1)));
  vC=vec4(vec3(1.05,.90,.64)*gust*(1.15-.22*float(part))*mix(.55,1.,low)*mix(.15,1.,dawn(x)),0.);vG=vec2(part==0?1.:0.,9.);vG.x=float(4+part%4);
}`,
  frag: 'mote',
  set: (gl, u, { shown }) => { gl.uniform2f(u.uKind, Math.max(1, shown / 18), 0); return 3200 * 4; },
};

/** Batas jalan: menyempit di tepi peta. `pinch` = seberapa dekat ke tepi (0..1). */
const field = (x0, x1, top, pinch) => (p) => { const k = pinch(p.x); return { x: clamp(p.x, x0, x1), z: clamp(p.z, mix(top(p.x), 6, k), mix(21, 16, k)) }; };
const slab = (x, z) => (Math.abs(z - 11) < 3.9 && x < 30 ? 0.19 : -1); // lempeng jalan batu sebelum tertutup pasir
const base = { edges: [21, 40], gain: [1.6, 2, 2.6, 2.6], far: { h: 47, v: 13, up: 0.3, roam: [-30, 30] }, mist: [0.66, 0.52, 0.33], fire: 'camp', fires: 1, power: [1.5, 1.7, 1.7], env: [0.7, 0.55], dim: 0.42 };

export default {
  gates: { east: { to: 'chronicle', x: -57, z: 11 } },
  glsl, cell, surface, weather,
  maps: {
    chronicle: { ...base, url: new URL('../chronicle.cells', import.meta.url), name: 'The Chronicle Road', id: 9, vista: { x: 4, z: 11, r: 8 },
      ground: (x, z) => Math.max(HEIGHT.chronicle(x, z), slab(x, z)), walk: (p) => ({ x: clamp(p.x, -58, 58), z: clamp(p.z, 5, 16.7) }),
      exits: [{ side: 'w', at: -58, to: 'east' }, { side: 'e', at: 58, to: 'drift', x: -57 }] },
    drift: { ...base, url: new URL('../drift.cells', import.meta.url), name: 'The Long Drift', id: 11, vista: { x: 6, z: 11, r: 8 },
      ground: HEIGHT.drift, walk: field(-58, 58, () => -7, (x) => Math.max(smooth(-46, -56, x), smooth(46, 56, x))),
      exits: [{ side: 'w', at: -58, to: 'chronicle', x: 57 }, { side: 'e', at: 58, to: 'reach', x: -57 }] },
    reach: { ...base, url: new URL('../reach.cells', import.meta.url), name: 'The Buried Reach', id: 13, vista: { x: 2, z: 10, r: 8 }, far: { h: 54, v: 17.3, up: 0.3, roam: [-28, 28] },
      ground: HEIGHT.reach, walk: field(-58, 54, (x) => (x < -2 ? -9 : -7), (x) => smooth(-46, -56, x)),
      exits: [{ side: 'w', at: -58, to: 'drift', x: 57 }] },
  },
};
