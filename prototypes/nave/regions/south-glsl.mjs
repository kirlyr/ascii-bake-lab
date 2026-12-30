// Shader rute selatan: tanah (bake), cahaya + langit (export), dan hujan abu (runtime). Disisipkan ke shader inti lewat penggantian teks,
// jadi area lain tidak ikut membawa kode ini. Penggantian yang tidak menemukan tempatnya langsung gagal.
import { linesGlsl } from './south-lines.mjs';
const swap = (src, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('South shader hook is missing: ' + a.slice(0, 60)); return s.replace(a, () => b); }, src);

const GROUND = `  if(mat==8&&abs(vP.y)<.001){vec2 g=vP.xz;detail=.3+.6*f;float r=roadD(g),l=min(crackD(g),r<0.&&flowD(g)>0.?9.:flowD(g));
    if(l<0.){m=10;detail=clamp(.35-l*.55,0.,1.);}
    else if(r<0.){m=2;vec2 q=g/vec2(2.3,2.9);q.x+=mod(floor(q.y),2.)*.5+.3*eh(vec2(floor(q.y),2.));vec2 id=floor(q),t=fract(q);float e=min(min(t.x,1.-t.x)*2.3,min(t.y,1.-t.y)*2.9);if(eh(id+7.)>.86&&r>-1.6)m=8;else detail=(.55+.35*eh(id))*mix(.25,1.,smoothstep(.04,.16,e))*(.7+.4*f)*(.55+.45*smoothstep(0.,-.8,r));}
  }
  `;
/** bake.mjs: jalan batu, lahar, dan retakan digambar di bidang tanah (bahan 8, y 0). */
export const southSurface = (src, id) => swap(src, [['// Genangan = lubang', linesGlsl(id) + '\n// Genangan = lubang'], ['  if(mat==1){\n', GROUND + 'if(mat==1){\n']]);

const LIGHT = `// Rute selatan: 9 ladang terak, 11 dataran bara, 13 The Cinderworks. Langit menyala dari cakrawala, asap di atasnya.
vec3 southSky(vec3 p){
  float b=vn(p.xy*vec2(.022,.07)+3.)*.6+vn(p.xy*vec2(.05,.19)+9.)*.4,y=max(0.,p.y);vec3 hot=vec3(1.05,.40,.12),smoke=vec3(.17,.12,.105);
  if(uArea==9.){vec2 q=(p.xy-vec2(4.,-2.))*vec2(.34,1.);float g=exp(-dot(q,q)/150.);return mix(vec3(.030,.036,.054),vec3(.105,.12,.165),b*smoothstep(-60.,30.,-p.x+y*.6))+hot*.62*g*(.35+1.*b)+vec3(.20,.12,.10)*exp(-y*.075)*(.4+.9*b);}
  if(uArea==11.){vec2 q=(p.xy-vec2(-26.,0.))*vec2(.36,1.);float g=exp(-dot(q,q)/330.),w=0.;
    for(int i=0;i<4;i++){float x0=i==0?-31.2:i==1?-26.4:i==2?-24.8:-32.6,h0=i==0?3.9:i==1?4.8:i==2?3.6:2.6,t=max(0.,p.y-h0);float c=x0+t*.62+t*t*.006+sin(t*.35+float(i)*2.)*.6;w+=step(h0,p.y)*exp(-pow((p.x-c)/(.35+t*.15),2.))*exp(-t*.035);}
    return smoke*(.3+.7*b)*.8+hot*1.1*g*(.22+.95*b)+vec3(.17,.09,.065)*exp(-y*.06)*(.4+.9*b)+vec3(.55,.30,.20)*min(w,1.2)*(.35+.9*vn(p.xy*vec2(.35,.5)));}
  vec2 q=(p.xy-vec2(14.,34.))*vec2(.62,1.);float g=exp(-dot(q,q)/2700.);
  float w=0.;for(int i=0;i<3;i++){float x0=i==0?-84.:i==1?66.:90.,h0=i==0?69.:i==1?73.:67.,t=max(0.,p.y-h0);w+=step(h0,p.y)*exp(-pow((p.x-x0-t*.7-sin(t*.12+float(i))*2.)/(5.+t*.3),2.));}
  return vec3(.62,.33,.20)*min(w,1.)*(.3+1.*vn(p.xy*vec2(.09,.13)))+smoke*(.25+.7*b)*.7+hot*1.05*g*(.22+1.15*b*b*1.5)+vec3(.32,.14,.07)*exp(-y*.03)*(.35+.9*b);
}
vec3 lava(vec3 p,float heat){float n=vn(p.xz*vec2(.8,.5)+p.y*.7);return mix(vec3(.75,.15,.04),vec3(2.1,1.0,.30),clamp(heat*.8+(n-.45)*.8,0.,1.));}
vec3 regionShade(vec3 p,vec3 n,float sky,float moon,vec3 vis,float wrap,bool self){
  float w=uArea==9.?smoothstep(26.,-40.,p.z)*.75:uArea==11.?.5:.85,up=exp(-max(0.,p.y)*.03);
  vec3 c=mix(vec3(.145,.16,.20),vec3(.165,.125,.115),w)*(.25+.75*sky)*(.5+.5*n.y)+mix(vec3(.235,.25,.30),vec3(.24,.185,.165),w)*max(0.,n.z)*(.25+.75*sky)*mix(.45,1.1,up)+mix(vec3(.2,.2,.23),vec3(.30,.16,.10),w)*max(0.,abs(n.x))*(.3+.7*sky);
  c+=mix(vec3(.75,.80,.95),vec3(1.15,.52,.22),w)*moon*max(0.,dot(n,uMoon))*(uArea==9.?.55:uArea==11.?mix(.5,.13,step(p.y,.1)):.45);if(uArea>=11.&&p.y<.1)c*=.8;
  if(uArea==9.&&!self&&p.y<.1)c+=vec3(.12,.115,.12)*smoothstep(.6,-1.4,roadD(p.xz));
  if(uArea==11.&&!self&&p.y<.1)c+=vec3(.11,.09,.085)*smoothstep(.6,-1.4,roadD(p.xz));
  if(uArea==13.&&!self&&p.y<.1)c+=vec3(.13,.105,.10)*smoothstep(.6,-1.4,roadD(p.xz));
  if(self)c+=vec3(.46,.42,.42);
  float d=max(0.,lavaD(p.xz));c+=vec3(1.25,.40,.10)*exp(-d*(self?.6:1.15))*exp(-max(0.,p.y)*.35)*(.45+.55*max(n.y,n.z))*(self?.25:.75);
  for(int i=0;i<3;i++){vec3 q=uLight[i]-p;float r2=dot(q,q);bool big=uArea==13.&&i==0;c+=uCol[i]*uPower[i]*(self?1.:vis[i])*max(0.,mix(dot(n,q)/sqrt(r2),.6,big?.35:wrap))*(big?3.2/(1.+r2*.011):1.9/(1.+r2*.13));}
  if(uArea==13.)c+=vec3(.95,.34,.10)*max(0.,n.z*.5+.35-n.y*.2)*exp(-length((p-vec3(19.,6.,8.))*vec2(1.,.9).xyx)*.05)*.55;
  if(uArea==13.&&p.y>.1)c=c*1.3+vec3(.05,.042,.04)*max(0.,n.z);
  if(self)return c;
  float bank=vn(vec2(p.x*.035,p.z*.07+p.y*.05)+6.),h=uArea==13.?smoothstep(-22.,-62.,p.z)*.62+.25*bank*smoothstep(-8.,-40.,p.z):smoothstep(-16.,-74.,p.z)*.72+smoothstep(-8.,-34.,p.z)*.38*bank*exp(-p.y*.08);
  if(p.z<-72.)h=.35;vec3 fog=uArea==9.?mix(vec3(.12,.13,.17),vec3(.27,.155,.12),smoothstep(-20.,-70.,p.z)):uArea==11.?vec3(.30,.15,.10):mix(vec3(.24,.115,.075),vec3(.11,.075,.07),smoothstep(20.,110.,p.y));
  return mix(c,fog*(.6+.7*bank),clamp(h,0.,.92));
}
`;
/** export.mjs: cahaya dan langit. 9 ladang terak, 11 dataran bara, 13 The Cinderworks. Runtime memakai versi tanpa garis jalan dan lahar. */
export const bakeLight = (id) => linesGlsl(id) + LIGHT, liveLight = 'float roadD(vec2 p){return 9.;}float lavaD(vec2 p){return 9.;}\n' + LIGHT;
/** export.mjs: langit, lahar, dan warna bahan tiap sel. */
export const southCells = (src) => swap(src, [
  ['  if(own==10&&uArea==7.&&p.z>-76.)', '  bool hotc=own==10&&p.z>-76.;if(own==10)c=hotc?lava(p,s.detail):southSky(p);if(own==7)c*=vec3(1.05,.80,.62);if(own==8)c*=vec3(1.,.93,.88);\n  if(own==10){}\n  else if(own==10&&uArea==7.&&p.z>-76.)'],
  ['  if(edge<255){row=15.', '  if(hotc)row=5.;\n  if(edge<255&&!hotc){row=15.'],
  ['(own==10?c*.1:vec3(0.))', '(hotc?c*.32:own==10?c*.1:vec3(0.))'],
]);

/** Hujan abu: huruf kecil yang melayang turun, sebagian kecil masih membara. uKind = bagian yang membara, ukuran huruf. Memakai MOTE_FRAG. */
export const ashVert = (common) => `${common}
uniform vec2 uKind;out vec2 vUv;out vec4 vC;flat out vec2 vG;
void main(){
  float id=float(gl_InstanceID),near=h11(id*2.7),t=uView.w*(.05+.05*near)+h11(id*1.7)*9.,k=floor(t),f=fract(t);vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)),hv=uRes/uView.z*.5+1.;vUv=c;
  bool hot=h11(id*4.3+k)<uKind.x;if(hot)f=1.-f;
  vec2 m=uView.xy+vec2((h21(vec2(id,k))*2.-1.)*hv.x+sin(t*9.+id)*.5+f*hv.y*.35,(1.-f*2.)*hv.y);float z=uKind.y*(.55+.75*near)*(hot?.85:1.);
  gl_Position=vec4((m-uView.xy+(c-.5)*vec2(z,z*1.6))*uView.z*2./uRes,-.99,1.);float a=smoothstep(0.,.08,f)*smoothstep(1.,.9,f);
  vC=vec4((hot?vec3(1.5,.55,.14)*(.6+.4*sin(t*60.+id)):vec3(.50,.46,.45)*(.45+.6*near))*a,0.);vG=vec2(28.+floor(h11(id*4.)*4.),7.);
}`;
