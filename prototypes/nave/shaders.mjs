import * as GATE from '../gate/shaders.mjs';
// Shader runtime. Semua posisi dunia didapat dari depth hasil bake, tanpa mesh.
const GATE_COMMON = GATE.COMMON;
export const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D uA,uB;
uniform vec4 uMap;      // u0, v0, lebar, tinggi (unit)
uniform vec4 uProj;     // sin, cos, near, far
uniform vec4 uView;     // pusat kamera u, v, piksel per unit, waktu
uniform vec2 uRes;
uniform vec3 uMoon,uPlayer,uLight[5],uCol[5]; // api, obor, obor, rune, aura
uniform float uPower[5];
uniform vec3 uBack;     // lebar grid glyph, wet, wind
const float PI=3.14159265;const int BEAM=16;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
vec3 world(vec2 m,float d01){float d=mix(uProj.z,uProj.w,d01);return vec3(m.x,m.y*uProj.y-d*uProj.x,-m.y*uProj.x-d*uProj.y);}
float depth01(vec3 p){return((-p.y*uProj.x-p.z*uProj.y)-uProj.z)/(uProj.w-uProj.z);}
vec2 toMap(vec3 p){return vec2(p.x,p.y*uProj.y-p.z*uProj.x);}
vec4 clip(vec2 m,float d01){return vec4((m-uView.xy)*uView.z*2./uRes,d01*2.-1.,1.);}
struct S{int mat;float detail;vec3 n;float d;float sky;float moon;vec3 vis;};
S fetchS(vec2 m){
  vec2 t=(m-uMap.xy)/uMap.zw;ivec2 z=textureSize(uA,0);ivec2 p=clamp(ivec2(t*vec2(z)),ivec2(0),z-1);
  ivec4 a=ivec4(texelFetch(uA,p,0)*255.+.5),b=ivec4(texelFetch(uB,p,0)*255.+.5);
  S s;s.mat=a.r>>4;s.moon=float(a.r&15)/15.;s.detail=float(a.g)/252.;
  vec2 v=vec2(a.ba)/255.*2.-1.;float nz=sqrt(max(0.,1.-dot(v,v)));
  s.n=normalize(vec3(v.x,v.y*uProj.y+nz*uProj.x,-v.y*uProj.x+nz*uProj.y));
  s.d=float(b.r*256+b.g)/65535.;s.sky=float(b.b>>4)/15.;s.vis=vec3(float(b.b&15),float(b.a>>4),float(b.a&15))/15.;
  return s;
}
// Cahaya: langit malam, bulan, api unggun, dua obor. wrap untuk daun/rumput.
// Bayangan karakter: garis dari lampu ke titik melewati badan (silinder) di posisi pemain.
float heroShadow(vec3 l,vec3 p){
  vec2 d=p.xz-l.xz;float t=clamp(dot(uPlayer.xz-l.xz,d)/max(dot(d,d),1e-4),0.,1.);
  if(t>.97||t<.03)return 1.;float y=mix(l.y,p.y,t);
  return mix(1.,smoothstep(.12,.42,length(l.xz+d*t-uPlayer.xz)),.85*smoothstep(2.5,1.9,y));
}
const float K=4.2553,CY=21.4;uniform float uFar,uArea; // uArea: 0 aula, 1 luar, 2 lorong
const float TAB[9]=float[9](4.7,6.2,5.8,7.3,6.7,8.,6.8,6.3,4.7);const vec3 NIGHT=vec3(.50,.62,.90);
float sky_=0.;
vec3 glass(vec2 q){sky_=0.;vec2 w=q;q=(q-vec2(0.,CY))/K+vec2(0.,10.9); // jendela mawar: lima cincin, dominan ambar pucat dengan aksen biru dan merah
  q-=vec2(0.,10.9);float r=length(q),an=atan(q.y,q.x),tt=(an-.4)/.9*8.;
  if(tt>0.&&tt<8.){int i=int(tt);float hi=mix(TAB[i],TAB[i+1],fract(tt)),lo=3.0+1.1*abs(fract(tt*.75+.2)-.5)*2.+.5*sin(tt*2.);if(r>hi)return vec3(0.);if(r>lo||r>4.7){sky_=1.;return NIGHT*(.75+.35*vn(q*.7));}}
  if(r>4.7)return vec3(0.);
  float a=atan(q.x,q.y)/6.28318+.5,ring=r<.55?0.:r<1.35?1.:r<2.45?2.:r<3.75?3.:4.,n=ring<.5?1.:ring<1.5?8.:ring<2.5?16.:ring<3.5?16.:32.,k=a*n+(ring==2.?.5:0.),id=floor(k),f=fract(k);
  float edge=min(min(f,1.-f)*r*6.28318/n,min(min(abs(r-.55),abs(r-1.35)),min(min(abs(r-2.45),abs(r-3.75)),4.7-r)));if(ring<.5)edge=.55-r;
  float g=h21(vec2(mod(id,n)*3.1+ring*7.,ring+2.)),m=mod(id,2.);
  vec3 amber=vec3(1.3,.80,.34),pale=vec3(1.15,1.0,.78),blue=vec3(.14,.34,1.05),red=vec3(1.05,.13,.09);
  vec3 c=ring<.5?pale:ring<1.5?(m<.5?red:amber):ring<2.5?(m<.5?blue:pale*.8):ring<3.5?(m<.5?amber:blue*.8):(mod(id,4.)<1.?red:mod(id,4.)<2.5?amber*.8:pale*.6);
  if(h21(vec2(id+ring*31.,ring*5.+2.))<.13&&ring>.5){sky_=1.;return NIGHT*.9*smoothstep(.03,.075,edge);}
  vec2 v=w/vec2(1.5,1.9),c0=floor(v),sid=c0;float s1=9.,s2=9.; // tiap bidang besar tersusun dari pecahan kecil
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=c0+vec2(x,y),e=o+.5+(vec2(h21(o+3.),h21(o+11.))-.5)*.85;float d=length((v-e)*vec2(1.5,1.9));if(d<s1){s2=s1;s1=d;sid=o;}else s2=min(s2,d);}
  float sg=h21(sid+5.),odd=h21(sid+23.);vec3 chip=mix(c,odd<.35?amber:odd<.62?blue:odd<.8?red:pale,step(.74,h21(sid+41.))*(1.-uFar*.75));
  float lead=mix(mix(.07,1.,smoothstep(.05,.15,s2-s1)),1.,uFar);
  return chip*mix(.5+.85*sg,.75+.45*sg,uFar)*lead*(.75+.4*g)*mix(.28+1.05*vn(w*1.1+sg*40.),.45+.8*vn(w*.22+9.),uFar)*smoothstep(.018,.045,edge);
}
vec3 skyAt(vec3 p){ // langit luar: bulan ada di balik bangunan, jadi siluetnya hitam di depan kabut terang
  vec2 q=(p.xy-vec2(-6.,38.))*vec2(.8,1.);float g=exp(-dot(q,q)/2600.),b=vn(p.xy*vec2(.022,.075)+3.)*.65+vn(p.xy*vec2(.05,.2)+9.)*.35;
  return mix(vec3(.030,.036,.052),vec3(.60,.63,.69),g*g*(.45+1.*b))+vec3(.10,.085,.07)*exp(-max(0.,p.y-2.)*.05);
}
vec3 westSky(vec3 p){vec2 q=(p.xy-vec2(28.,34.))*vec2(.8,1.);float g=exp(-dot(q,q)/1100.),b=vn(p.xy*vec2(.02,.07)+3.)*.65+vn(p.xy*vec2(.05,.2)+9.)*.35,f=smoothstep(40.,-50.,p.x);
  return mix(vec3(.030,.036,.052),vec3(.80,.84,.92),g*(.35+1.*b))+vec3(.15,.175,.215)*f*(.35+.95*b)*mix(1.25,.35,smoothstep(10.,60.,p.y))+vec3(.13,.145,.175)*exp(-max(0.,p.y)*.09);}
// Timur (area 9, 11, 13): langit malam di barat berubah menjadi debu emas pucat, badai pasir berdiri di ujung timur.
float dawn(float x){return uArea==9.?smoothstep(-62.,34.,x):1.;}
vec3 eastSky(vec3 p){
  float f=dawn(p.x),b=vn(p.xy*vec2(.02,.09)+3.)*.65+vn(p.xy*vec2(.05,.24)+9.)*.35;vec2 q=(p.xy-(uArea==9.?vec2(66.,16.):uArea==11.?vec2(44.,15.):vec2(6.,17.)))*vec2(.62,1.);float g=exp(-dot(q,q)/(uArea==9.?900.:520.));
  vec3 night=vec3(.040,.047,.066)+vec3(.16,.175,.21)*b*exp(-max(0.,p.y)*.035),day=vec3(.095,.078,.062)+vec3(1.22,1.0,.66)*g*(.45+.85*b)+vec3(.62,.50,.33)*exp(-max(0.,p.y-16.)*.10)*(.45+.8*b);
  vec3 c=mix(night,day,f);
  if(uArea>10.){float e=(uArea==11.?70.:20.)-p.y*.22+11.*vn(vec2(p.y*.16,2.))+4.*vn(vec2(p.y*.55,p.x*.2+7.)),s=smoothstep(-1.,5.,p.x-e),w=vn(p.xy*vec2(.10,.13)+20.)*.6+vn(p.xy*vec2(.26,.33)+4.)*.4;c=mix(c,vec3(.30,.215,.135)*(.10+1.25*w),s*.95);}
  return c;
}
vec3 doorAt(vec3 p){vec3 a=vec3(1.1,.72,.30),b=vec3(.2,.36,1.),r=vec3(.95,.18,.12);float h=vn(p.xy*vec2(1.3,1.7)+4.);return (h<.4?b:h<.62?a:h<.75?r:vec3(.95,.86,.7))*smoothstep(6.5,1.,p.y);} // sedikit cahaya kaca dari dalam
vec3 sunAt(vec3 p){if(mod(uArea,2.)==1.)return vec3(0.);float t=(-16.-p.z)/uMoon.z;if(p.z<-15.4)return vec3(0.);return t<0.?vec3(0.):glass((p+uMoon*t).xy);}
vec3 beam(vec3 p){if(mod(uArea,2.)==1.)return vec3(0.); // cahaya di udara antara permukaan dan kamera
  vec3 v=vec3(0.,uProj.x,uProj.y),s=vec3(0.);for(int i=0;i<BEAM;i++){vec3 q=p+v*(float(i)+.5)*(38.4/float(BEAM));s+=sunAt(q)*exp(-max(0.,q.z+16.)*.03);}
  return s/float(BEAM);
}
vec3 shade(vec3 p,vec3 n,float sky,float moon,vec3 vis,float wrap,bool self){
  if(uArea==7.){ // rawa: datar, dingin, makin jauh makin hilang di kabut. y < 0 = pantulan di air
    bool ref=p.y<-.03&&!self;if(ref){p.y=-p.y;n.y=-n.y;sky=.75;moon=0.;vis=vec3(.35);}
    vec3 c=vec3(.17,.20,.24)*(.25+.75*sky)*(.55+.45*n.y)+vec3(.24,.27,.32)*max(0.,n.z)*(.3+.7*sky)+vec3(.30,.31,.34)*max(0.,n.x)*(.3+.7*sky)+vec3(.8,.85,.95)*moon*max(0.,dot(n,uMoon))*.35;
    if(self)c+=vec3(.42,.44,.50);
    for(int i=1;i<3;i++){vec3 q=uLight[i]-p;float r2=dot(q,q);c+=uCol[i]*uPower[i]*(self?1.:vis[i])*max(0.,mix(dot(n,q)/sqrt(r2),.6,wrap))*1.9/(1.+r2*.16);}
    if(self)return c;float bank=vn(vec2(p.x*.04+2.,p.z*.08+p.y*.07));
    float d=clamp(smoothstep(-10.,-74.,p.z)*.74+smoothstep(-4.,-26.,p.z)*(.04+.55*bank*exp(-p.y*.30)),0.,.93);if(p.z>-50.&&p.y>.6)c*=.72;
    c=mix(c,vec3(.27,.305,.36)*(.7+.6*vn(p.xy*vec2(.05,.2)+2.)),d);
    return ref?c*(.60+.4*vn(p.xz*vec2(.5,2.))):c;
  }
  if(uArea>=9.){ // timur: matahari rendah dari kanan, debu menebal ke arah jauh dan ke arah timur
    float f=dawn(p.x);vec3 warm=vec3(1.42,1.16,.78),cold=vec3(.42,.47,.58);
    vec3 c=mix(vec3(.15,.17,.21),vec3(.155,.14,.125),f)*(.25+.75*sky)*(.55+.45*n.y)+mix(vec3(.17,.19,.23),vec3(.15,.13,.105),f)*max(0.,n.z)*(.25+.75*sky);
    c+=mix(cold*.55,warm,f)*moon*max(0.,dot(n,uMoon))*1.12;if(self)c+=vec3(.40,.36,.30);
    for(int i=0;i<3;i++){vec3 q=uLight[i]-p;float r2=dot(q,q);c+=uCol[i]*uPower[i]*(self?1.:vis[i])*max(0.,mix(dot(n,q)/sqrt(r2),.6,wrap))*1.9/(1.+r2*(i==0?.12:.2));}
    if(self)return c;float bank=vn(vec2(p.x*.035,p.z*.07+p.y*.05)+6.);
    float d=clamp(smoothstep(-22.,-76.,p.z)*.86+smoothstep(-12.,-34.,p.z)*(.06+.42*bank*exp(-max(0.,p.y)*.09))*mix(.6,1.,f),0.,.94);
    return mix(c,eastSky(vec3(p.x,max(p.y,0.)*.5+17.,0.))*mix(.9,.66,f),d);
  }
  if(uArea>=3.){ // jalan ke barat: makin ke kiri makin berkabut
    float f=smoothstep(56.,-22.,p.x),low=step(p.y,1.),road=low*max(smoothstep(5.4,3.6,abs(p.z-11.))*smoothstep(-40.,-38.,p.x),smoothstep(4.4,2.8,abs(p.x+36.))*step(p.z,12.));
    vec3 c=vec3(.15,.17,.21)*(.2+.8*sky)*(.5+.5*n.y)+vec3(.27,.30,.35)*max(0.,n.z)*(.2+.8*sky)*mix(.30,1.15,exp(-max(0.,p.y)*.05))+vec3(.16,.17,.20)*max(0.,n.x)*(1.-f*.6);
    c+=vec3(.92,.96,1.08)*moon*max(0.,dot(n,uMoon))*mix(.9,.12,f)*mix(1.,.2,step(.7,n.y)*(1.-low));c+=vec3(.15,.155,.17)*road*(.6+.8*vn(p.xz*.4));if(self)c+=vec3(.45,.47,.52);
    for(int i=0;i<3;i++){vec3 q=uLight[i]-p;float r2=dot(q,q);c+=uCol[i]*uPower[i]*(self?1.:vis[i])*max(0.,mix(dot(n,q)/sqrt(r2),.6,wrap))*1.9/(1.+r2*(uArea==5.?(i==0?.16:.2):.10));}
    if(uArea==5.)c*=1.3;if(self)return c;float hz=low*smoothstep(-22.,-70.,p.z);float bank=vn(vec2(p.x*.035,p.z*.09+p.y*.06)+6.);float d=clamp(smoothstep(-6.,-60.,p.z)*mix(.5,1.,f)+f*(.15+.75*bank)*exp(-p.y*.05)*smoothstep(8.,-20.,p.z),0.,.95);if(uArea==5.)d=clamp(smoothstep(-22.,-60.,p.z)*.75+smoothstep(-22.,-29.,p.z)*(.36+.6*bank*exp(-p.y*.04))+.05,0.,.95);
    return mix(c,mix(vec3(.13,.145,.18),vec3(.25,.285,.34),f)*(.55+.9*vn(p.xy*vec2(.035,.11)+2.))*mix(1.15,.5,smoothstep(2.,45.,p.y)),d)*(1.-hz)+westSky(vec3(p.x,-p.z*.05-3.5,0.))*hz;
  }
  if(uArea==1.){
    float up=step(.7,n.y),low=step(p.y,1.),road=low*max(smoothstep(8.,3.5,abs(p.x))*smoothstep(-2.,6.,p.z),smoothstep(5.4,3.6,abs(p.z-20.5))*step(p.x,0.));
    vec3 c=vec3(.13,.14,.17)*(.15+.85*sky)*(.5+.5*n.y)+vec3(.25,.26,.29)*max(0.,n.z)*(.15+.85*sky)*mix(.10,1.45,exp(-max(0.,p.y)*.05))*(.8+.4*vn(floor(p.xy/vec2(9.,5.2))*3.7))*(abs(p.x)<4.2?.35:1.);
    c+=vec3(.92,.96,1.08)*moon*max(0.,dot(n,uMoon))*mix(1.5,mix(.09,.8,step(p.y,1.)),up)*mix(1.,.35+.9*vn(p.xz*vec2(.06,.12)),low);c+=vec3(.27,.26,.27)*road+vec3(.50,.44,.42)*exp(-length(p-vec3(0.,4.,-1.5))*.3);if(self)c+=vec3(.5,.5,.55);
    for(int i=0;i<3;i++){vec3 q=uLight[i]-p;float r2=dot(q,q);c+=uCol[i]*uPower[i]*(self?1.:vis[i])*max(0.,mix(dot(n,q)/sqrt(r2),.6,wrap))*1.9/(1.+r2*.10);}
    return mix(c,vec3(.12,.13,.155),smoothstep(-20.,-50.,p.z)*.9);
  }
  float far=smoothstep(4.,-16.,p.z);vec3 c=vec3(.13,.145,.18)*(.25+.75*sky)*(.5+.5*n.y)*mix(.85,1.,far)+vec3(.20,.185,.20)*far*far*(.45+.55*smoothstep(0.,45.,p.y));c+=vec3(.07,.075,.095)*(1.-far)*(.5+.5*n.z)+vec3(0.)*step(4.5,p.x)*smoothstep(.1,.3,p.y)*step(-9.5,p.z)*smoothstep(7.,3.,p.y)*smoothstep(15.,12.,p.x)*max(0.,dot(n,normalize(vec3(-.5,.8,.2))));if(self)c+=vec3(.42,.38,.36)+beam(p);
  vec2 sd=normalize(uMoon.xz),sq=uPlayer.xz-p.xz;float along=dot(sq,sd),sh=self?1.:1.-.93*step(0.,along)*(1.-smoothstep(.2,.34,length(sq-sd*along)))*step(p.y+along*uMoon.y/length(uMoon.xz),1.75);
  c+=sunAt(p)*sh*3.1*moon*max(0.,mix(dot(n,uMoon),.62,wrap));
  for(int i=0;i<5;i++){
    if(uPower[i]<=0.)continue;
    vec3 q=uLight[i]-p;float r2=dot(q,q);float l=max(0.,mix(dot(n,q)/sqrt(r2),.6,i>2&&self?.75:wrap));
    float k=i==0?.16:i<3?.3:1.1;float reach=i==0?9.5:i<3?6.:4.;
    float v=i<3?vis[i]*(self?1.:heroShadow(uLight[i],p)):self&&i==4?.3:1.;
    c+=uCol[i]*uPower[i]*v*l/(1.+r2*k)*smoothstep(reach,reach*.35,sqrt(r2));
  }
  if(uArea==2.&&p.z>22.4)c=c*1.2+vec3(.10,.10,.125)*max(0.,n.z)*(.3+.7*sky)+(vec3(.34,.29,.27)*max(0.,.35+.65*n.y)+vec3(.12,.12,.17)*max(0.,n.z))*exp(-max(0.,p.z-24.)*.055)*exp(-max(0.,p.y)*.05),c*=mix(.38,1.,smoothstep(17.,5.,abs(p.x)));
  else c*=mix(.10,1.,smoothstep(46.,20.,length((p-vec3(0.,CY-4.,-16.))*vec3(1.,.85,.62))));
  if(!self)c*=1.-.62*exp(-dot((p.xz-uPlayer.xz)*vec2(1.,1.2),(p.xz-uPlayer.xz)*vec2(1.,1.2))*4.5)*step(p.y,.35);
  // Kabut gelap di balik tembok dan di tepi peta.
  return c;
}
`;

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

// Warna, huruf, dan depth tiap sel, dihitung sekali untuk file .scene.
export const CELL_FRAG = `${COMMON}
uniform sampler2D uCell;uniform vec4 uGrid;layout(location=0) out vec4 o;layout(location=1) out vec4 o2;layout(location=2) out vec4 o3; // uGrid: asal sel x, y, lebar huruf
const vec3 BASE[16]=vec3[16](vec3(0),vec3(.30,.46,.38),vec3(.92,.92,.98),vec3(1.02,.98,1.0),vec3(1.22,1.16,1.12),vec3(.70,.54,.40),vec3(.26,.42,.35),vec3(1.3,1.35,1.5),vec3(.86,.88,.96),vec3(.5,.4,.36),vec3(1),vec3(1.7,1.85,2.1),vec3(.74,.56,.50),vec3(.62,.52,.46),vec3(1.7,1.2,.45),vec3(.80,.34,.24));
void main(){ // satu piksel target = satu sel huruf
  ivec2 t0=ivec2(gl_FragCoord.xy);vec4 e=texelFetch(uCell,t0,0);int own=int(e.r*255.+.5),edge=int(e.g*255.+.5);o=vec4(0.);o2=vec4(0.);o3=vec4(0.);if(own==0)return;
  float q=floor(e.b*255.+.5),inner=e.a;vec2 cs=vec2(uGrid.z,uGrid.z*1.62),cell=vec2(t0)+uGrid.xy,mid=(cell+(vec2(mod(q,3.),floor(q/3.))+.5)/vec2(3.,5.))*cs;
  S s=fetchS(mid);bool has=true;vec3 p=world(mid,s.d),light=shade(p,s.n,s.sky,s.moon,s.vis,0.,false);
  vec3 c=BASE[own]*light*(own==2?.1+1.45*s.detail*s.detail+.25*s.detail:.25+1.05*s.detail);
  if(own==2)c*=.45+.95*vn(p.xz*.9+20.);
  if(uArea>=9.&&own==9){c*=vec3(2.15,2.25,2.2);float l0=dot(c,vec3(.3,.55,.15));c*=mix(.42,1.25,smoothstep(.12,.62,l0));}if(uArea>=9.&&own==12)c*=vec3(1.7,2.1,2.2);if(uArea>=9.&&own==2)c*=1.15;
  if(uArea>=9.){float w9=dawn(p.x);c*=mix(vec3(1.),mix(vec3(1.22,.94,.76),vec3(1.20,1.17,1.06),smoothstep(.04,.75,dot(c,vec3(.3,.55,.15)))),w9);}
  float t=uView.w,r=h21(cell+float(own)*17.);
  if(own==2&&uArea<9.){ // batu basah: genangan memantulkan cahaya api
    float w=smoothstep(.52,.72,vn(p.xz*.8+3.))*uBack.y;
    float rip=vn(p.xz*vec2(5.,9.)+vec2(0.,t*1.3));
    c=mix(c,c*.55+vec3(.045,.065,.12)*(.4+rip),w);
    for(int i=0;i<3;i++){vec3 q=uLight[i]-p;c+=vec3(1.,.42,.12)*uPower[i]*s.vis[i]*w*exp(-abs(q.x)*1.6)*exp(-abs(q.z)*.32)*rip*.55;}
  }
  bool water=uArea==7.&&p.y<-.03;if(water)edge=255;
  if(own==10&&uArea==7.&&p.z>-76.)c=vec3(1.3,.72,.26)*(water?.5:1.);
  else if(own==10&&uArea==7.){vec3 q=vec3(p.x,abs(p.y),0.);vec2 g=(q.xy-vec2(16.,14.))*vec2(.6,1.);float b=vn(q.xy*vec2(.02,.09)+3.)*.65+vn(q.xy*vec2(.05,.22)+9.)*.35;
    c=vec3(.045,.053,.072)+vec3(.95,1.02,1.14)*exp(-dot(g,g)/380.)*(.25+1.1*b)+vec3(.30,.35,.43)*exp(-q.y*.085)*(.55+.9*b)+vec3(.10,.115,.14)*b;if(water){float rp=vn(vec2(mid.x*.10+3.,mid.y*.75))*.6+vn(vec2(mid.x*.35,mid.y*2.6))*.4;c*=mix(.10,.92,smoothstep(.30,.72,rp))*mix(.55,1.,smoothstep(-8.,14.,mid.y));}}
  else if(own==10&&uArea==5.&&p.z>-50.)c=vec3(1.5,.86,.30)*(.75+.5*vn(p.xy*2.));
  else if(own==10&&uArea>=9.){c=eastSky(p);c*=mix(vec3(1.),mix(vec3(1.18,.94,.78),vec3(1.62,1.50,1.32),smoothstep(.15,.9,dot(c,vec3(.3,.55,.15)))),dawn(p.x));}
  else if(own==10&&uArea>=3.)c=westSky(p);
  else if(own==10&&uArea==1.)c=p.z>-40.?doorAt(p):skyAt(p);
  else if(own==10){c=glass(p.xy)*.8+.01;if(sky_>.5){float cl=vn(p.xy*vec2(.5,.9)+uView.w*.05);c=mix(vec3(.035,.05,.085),vec3(.13,.17,.25),cl*cl)*step(.02,c.b);}}
  else if(own>0)c+=beam(p)*.95*smoothstep(66.,34.,p.z+16.)*(.45+.55*s.detail);
  float lum=dot(c,vec3(.3,.55,.15));
  if(own==7)lum=max(lum,.02);
  float lv=clamp(pow(lum*1.55,.5),0.,1.);
  if(has&&(own==2||own==8||own==15)&&!(uArea>=3.&&own==8&&p.z<-12.)){float f=smoothstep(-.3,.62,inner+(r-.5)*.2);lv*=mix(.16,1.,f);c*=mix(.4,1.,f);lum*=mix(.4,1.,f);}
  float row=own==2?1.:own==5||own==13?2.:own==15?3.:own==4||own==8||(own==10&&mod(uArea,2.)==1.)?4.:own==11||own==14?5.:own==7?6.:0.;
  if(uArea>=9.&&own==9)row=9.;
  float level=floor(clamp(lv*8.+(r-.5)*.4,0.,7.99)),var=own==2||own==3?floor(h21(cell+3.7)*4.):mod(cell.x+cell.y,2.);
  if(water){row=9.;level=min(level,own==10?4.:3.);var=floor(h21(cell*vec2(.34,1.)+1.7)*4.);}
  if(edge<255){row=15.;level=0.;var=float(edge);c=c*1.3+vec3(.018,.022,.034);lum=dot(c,vec3(.3,.55,.15));lv=clamp(pow(lum*1.55,.5),0.,1.);}
  else if(!water&&(own==4||own==5||own==13||(own==3&&mod(uArea,2.)==1.))){ // benda di depan benda lain dari bahan yang sama
    float dl=fetchS(mid-vec2(cs.x,0.)).d-s.d,dr=fetchS(mid+vec2(cs.x,0.)).d-s.d,e=.55/(uProj.w-uProj.z);
    if(dl>e||dr>e){row=7.;level=0.;var=dl>e?0.:1.;c=c*1.35+vec3(.018,.022,.034);if(mod(uArea,2.)==1.){c+=vec3(.07,.075,.09)*(uArea>=3.?.4:1.);lum=dot(c,vec3(.3,.55,.15));lv=clamp(pow(lum*1.55,.5),0.,1.);}}
  }
  vec3 col=c/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv)*1.12,bg=c*.09*smoothstep(.3,1.,inner)+(own==10?c*.1:vec3(0.))+beam(p)*.05;
  vec3 sum=col+bg;sum/=max(1.,max(sum.r,max(sum.g,sum.b)));o=vec4(sum,1.);o2=vec4((level*4.+var)/255.,row/255.,s.d,clamp(dot(bg,vec3(1.))/max(dot(col+bg,vec3(1.)),.001),0.,1.));float dd=floor(s.d*4095.+.5);o3=vec4(floor(dd/16.)/255.,mod(dd,16.)*16./255.,float(own==10),1.);
}`;

// Bentuk isi sel (3x5, baris atas dulu) dan huruf yang mewakilinya di tepi siluet.
const SHAPE_LIST = [
  ['/', '001 001 010 100 100', '001 011 011 111 111', '111 111 110 110 100', '000 001 011 111 111', '111 110 110 100 000', '000 001 010 110 100'],
  ['\\', '100 100 010 001 001', '100 110 110 111 111', '111 111 011 011 001', '000 100 110 111 111', '111 011 011 001 000', '000 100 010 011 001'],
  ['|', '010 010 010 010 010', '110 110 110 110 110', '011 011 011 011 011', '100 100 100 100 100', '001 001 001 001 001'],
  ['_', '000 000 000 000 111', '000 000 000 111 111'], ['-', '000 000 111 000 000', '000 111 111 000 000', '000 000 111 111 000'],
  ['"', '111 111 000 000 000', '111 000 000 000 000'], ['u', '000 000 111 111 111'], ['*', '111 111 111 000 000', '010 111 111 010 000'],
  ['.', '000 000 000 010 010', '000 000 000 000 011'], [',', '000 000 000 110 100', '000 000 000 011 010'], ["'", '010 010 000 000 000', '011 011 000 000 000', '110 110 000 000 000'],
  ['^', '010 111 101 000 000', '000 010 111 101 000'], ['A', '010 010 111 111 111', '000 010 010 111 111'], ['V', '111 111 111 010 010', '111 111 010 010 000'], ['v', '000 000 111 111 010'],
  ['<', '001 011 111 011 001'], ['>', '100 110 111 110 100'], ['#', '111 111 111 111 111'],
];
export const SHAPES = SHAPE_LIST.flatMap(([, ...m], g) => m.map((v) => [v.split(' ').reverse().reduce((n, row, j) => n | ([...row].reduce((b, c, i) => b | (+c << i), 0) << (j * 3)), 0), g]));
export const BLADE_AT = SHAPE_LIST.length;
export const SHAPE_ROW = [...SHAPE_LIST.map((e) => e[0]), '=', '%', '/', '>', '#', 'x', 'o', '-'];


// ---- Runtime (main.mjs) ----
// Tokoh, api, dan partikel memakai shader Castle Gate dengan cahaya aula ini. Jalur cahaya cukup 5 langkah untuk tokoh.
// Pola kaca digambar sekali ke tekstur (GLASS_FRAG), jadi tokoh dan debu cukup membacanya, tidak menghitung ulang tiap piksel.
const LIT = COMMON.replace('BEAM=16', 'BEAM=5').replace('uniform float uFar,', 'uniform sampler2D uGlass;uniform float uFar,').replace(/vec3 glass\(vec2 q\)\{[\s\S]*?\n\}/, 'vec3 glass(vec2 q){return texture(uGlass,(q-vec2(0.,CY))/72.+.5).rgb*2.;}');
export const GLASS_FRAG = `${COMMON}
out vec4 o;void main(){o=vec4(glass((gl_FragCoord.xy/1024.-.5)*72.+vec2(0.,CY))*.5,1.);}`;
const port = (src) => src.replace(GATE_COMMON, LIT);
export const FIG_VERT = port(GATE.FIG_VERT), MOTE_VERT = port(GATE.MOTE_VERT);
export const FIG_FRAG = port(GATE.FIG_FRAG).replace('in vec2 vQ;', 'uniform vec2 uLook;in vec2 vQ;') // uLook: lebar huruf, penguat cahaya
  .replace('textureGrad(uAtlas,g,du/cs/vec2(32.,16.),dv/cs/vec2(32.,16.))', 'textureLod(uAtlas,g,log2(32./(cs.x*uView.z)))') // jauh lebih ringan dari textureGrad
  .replace('vec2(.024,.024*1.62)', 'vec2(uLook.x,uLook.x*1.62)').replace('true)*1.45', 'true)*uLook.y');
// Dua anglo sama besar (0 dan 1) + api unggun kecil di kemah (2).
export const FIRE_VERT = port(GATE.FIRE_VERT).replace('id<110.?0:id<140.?1:2', 'id<72.?0:id<144.?1:2').replace('i==0?1.:.34', 'i==2?.34:1.25').replaceAll('(i==0?', '(i!=2?').replace('step(.5,float(i))', 'step(1.5,float(i))').replace('id<16.', 'mod(id,72.)<9.');
export const { MOTE_FRAG, FIRE_FRAG } = GATE;
export const CAMP_VERT = port(GATE.FIRE_VERT), BLADE_VERT = port(GATE.BLADE_VERT).replace('vX=side;','vX=side;vC*=leaf>.5?2.2:1.6;'), { BLADE_FRAG } = GATE; // api unggun + obor dan rumput Castle Gate
// Debu di jalur cahaya: huruf kecil yang diwarnai kaca di tempatnya melayang.
export const DUST_VERT = `${LIT}
uniform vec2 uKind;out vec2 vUv;out vec4 vC;flat out vec2 vG;
void main(){
  float id=float(gl_InstanceID),t=uView.w;vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=c;
  vec3 p=vec3((h11(id)-.5)*44.+sin(t*.13+id)*1.2,.3+fract(h11(id*3.1)-t*.006*(.5+h11(id*7.)))*30.,-13.+h11(id*1.7)*32.+cos(t*.1+id*2.)*.8);
  float z=uKind.x*(.7+.6*h11(id*9.));gl_Position=clip(toMap(p)+(c-.5)*vec2(z,z*1.6),depth01(p));
  vC=vec4(sunAt(p)*.75*(.6+.4*sin(t*.7+id*3.)),0.);vG=vec2(28.+floor(h11(id*4.)*4.),7.);
}`;
// Hujan huruf seperti di Castle Gate, jatuh ke lantai y = 0. Makin lebat ke barat (uKind.y = x tempat hujan mulai).
export const RAIN_VERT = `${COMMON}
uniform vec2 uKind;out vec2 vUv;out float vA;flat out float vG;
void main(){
  bool fall=uKind.x<.5;int parts=fall?4:5,part=gl_InstanceID%parts;float id=float(gl_InstanceID/parts),pt=float(part),t=uView.w*(.75+.35*h11(id+.5))+h11(id*1.7)*9.,k=floor(t),f=fract(t),big=max(1.,uRes.y/uView.z/16.);
  vec2 hv=uRes/uView.z*.5+2.,r=vec2(h21(vec2(id,k)),h21(vec2(k+3.,id)));float x=uView.x+(r.x*2.-1.)*hv.x,z=mix(-6.,24.,r.y);vec3 p=vec3(x,.05,z);
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)),q=c-.5;vUv=c;vG=0.;vA=0.;gl_Position=vec4(2.,2.,2.,1.);float thick=smoothstep(uKind.y,uKind.y-46.,x);if(h11(id*5.3+k)>thick)return;
  if(fall){
    if(f>.7)return;float h=(1.-f/.7)*hv.y*2.4+pt*.16*big;vec3 b=p+vec3(h*.2,h,0.);vec2 dir=normalize(vec2(.2,uProj.y)),sd=vec2(dir.y,-dir.x);
    gl_Position=clip(toMap(b)+(sd*q.x*.09+dir*q.y*.146)*big,depth01(b)-.002);vG=part<2?0.:part==2?2.:3.;vA=(.35+.4*h11(id*3.1))*(1.-pt*.2);
  }else{
    if(f<.7||f>.95)return;float a=(f-.7)/.25,side=(pt-2.)*.5;vec2 at=vec2(side*(.1+.42*a),((.75+.6*h11(id+pt*3.))*a-1.25*a*a)*.9+.03)*big;if(at.y<0.)return;
    gl_Position=clip(toMap(p)+at+q*vec2(.075,.12)*big,depth01(p)-.004);vG=a<.3?(side<-.12?12.:side>.12?1.:0.):a<.65?4.:3.;vA=(1.-a*a*a)*.9;
  }
}`;
export const { RAIN_FRAG } = GATE;
// Pasir terbang: goresan pendek mendatar dari timur ke barat, bergelombang mengikuti angin.
export const SAND_VERT = `${COMMON}
uniform vec2 uKind;out vec2 vUv;out vec4 vC;flat out vec2 vG;
void main(){
  int part=gl_InstanceID%4;float id=float(gl_InstanceID/4),t=uView.w,low=step(h11(id*2.9),.62);vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)),hv=uRes/uView.z*.5+3.,z=vec2(.10,.15)*uKind.x;vUv=c;
  float sp=(.10+.14*h11(id*1.3))*mix(1.,1.7,low),x=uView.x+hv.x-fract(h11(id*7.7)+t*sp)*hv.x*2.;x+=float(part)*z.x*.92;
  float dz=mix(-26.,30.,h11(id*3.7)),y=mix(1.+h11(id*5.1)*26.,.10+.9*h11(id*5.1)*h11(id*8.),low);y+=.35*sin(x*.35+id+t*.8);vec3 p=vec3(x,y+uKind.y,dz);
  gl_Position=clip(toMap(p)+(c-.5)*z,depth01(p)-.003);float gust=smoothstep(.35,.75,vn(vec2(x*.05+t*.5,dz*.12+y*.1)));
  vC=vec4(vec3(1.05,.90,.64)*gust*(1.15-.22*float(part))*mix(.55,1.,low)*mix(.15,1.,dawn(x)),0.);vG=vec2(part==0?1.:0.,9.);vG.x=float(4+part%4);
}`;
// Dunia: warna, huruf, dan depth per sel sudah jadi (*.cells). Dua susunan bisa tampil bersamaan: [0] yang sekarang, [1] yang sebelumnya.
// Ganti ukuran huruf = campuran per petak yang menyebar dari tengah layar. Ganti area (uFade) = gambar lama memudar halus.
export const HALL_FRAG = `${COMMON.replace('sampler2D;', 'sampler2D;precision highp usampler2D;')}
uniform sampler2D uAtlas;uniform usampler2D uNow0,uNow1,uNow2,uNow3,uOld0,uOld1,uOld2,uOld3;uniform vec4 uGrid[8],uBox[2];
uniform vec4 uSet[2];   // near, far, geser v, area (0 aula, 1 luar, 2 lorong)
uniform vec2 uDepth[2]; // depth area → depth layar bersama
uniform vec3 uHero[2],uFires[4];uniform float uSide[2]; // uSide: geser u area
uniform float uSwap,uFade,uCalm;uniform vec2 uFlick;out vec4 o;
uvec2 hit;vec2 cs,c0;float near,zed; // sel terdepan sejauh ini
void look(usampler2D s,vec4 g,vec2 m){
  vec2 w=vec2(g.z,g.z*1.62),c=floor(m/w);ivec2 t=ivec2(c-g.xy),z=textureSize(s,0);if(t.x<0||t.y<0||t.x>=z.x||t.y>=z.y)return;
  uvec2 e=texelFetch(s,t,0).rg;if((e.g&64u)==0u)return;
  float d=float((e.r>>4)&4095u)/4095.;if(d+g.w<near){near=d+g.w;zed=d;hit=e;cs=w;c0=c;}
}
// Huruf dan cahaya bergerak dihitung sekali, hanya untuk sel terdepan.
vec3 letter(int k,vec2 m){
  if(near>8.)return vec3(0.);uvec2 e=hit;
  vec2 uv=m/cs-c0,a=vec2(float(e.g&31u),float(e.r&15u))+vec2(uv.x,1.-uv.y),r=vec2(32.,16.);
  float ink=textureLod(uAtlas,a/r,log2(32./(cs.x*uView.z))).r,fill=float((e.g>>8)&15u)/15.;
  vec3 c=vec3(float((e.r>>16)&31u),float((e.r>>21)&31u),float((e.r>>26)&31u))/31.;
  vec2 mid=(c0+.5)*cs;float dd=mix(uSet[k].x,uSet[k].y,zed),area=uSet[k].w;vec3 p=vec3(mid.x,mid.y*uProj.y-dd*uProj.x,-mid.y*uProj.x-dd*uProj.y);
  if((e.g&32u)!=0u)c*=.80+.45*vn(mid*vec2(.22,.3)*(mod(area,2.)==1.?.35:1.)+vec2(uView.w*.11,-uView.w*.05)); // cahaya di luar kaca dan kabut langit bergerak pelan
  else if((e.r&15u)==9u&&area==7.)c*=.72+.56*vn(vec2(mid.x*.4+uView.w*.12,mid.y*2.4-uView.w*.35)); // riak
  else{
    vec2 sq=uHero[k].xz-p.xz;float far=dot(sq,sq);bool floor_=(e.r&15u)==1u;
    // Lantai lebih redup dari kaca, paling tenang di sekitar karakter dan di tepi depan, supaya karakter tetap terbaca.
    if(floor_){
      if(uCalm<1.)c*=mix(1.,mix(mod(area,2.)==1.?.6:.42,1.,smoothstep(.5,2.6,length(sq*vec2(1.,.55)))),1.-uCalm);
      if(area==0.){c*=mix(.62,.85,uCalm)*smoothstep(24.,12.,p.z);if(p.z>15.)c+=vec3(.62,.34,.13)*smoothstep(3.2,1.6,abs(p.x))*smoothstep(15.,22.,p.z)*step(p.z,25.);} // cahaya api lorong menandai jalan keluar
      else if(area==2.)c*=mix(.8,1.,uCalm);
    }
    if(far<16.&&abs(p.y-uHero[k].y)<.6){ // bayangan tokoh
      vec2 sd=normalize(uMoon.xz);float al=dot(sq,sd);if(mod(area,2.)!=1.)c*=1.-.72*step(0.,al)*smoothstep(.36,.2,length(sq-sd*al))*smoothstep(3.4,2.2,al);
      c*=1.-.6*exp(-dot(sq*vec2(1.,1.2),sq*vec2(1.,1.2))*4.5);
    }
    for(int i=0;i<2;i++){vec3 q=p-uFires[k*2+i];float l=dot(q,q);if(l<64.)c*=1.+uFlick[i]*smoothstep(8.,1.,sqrt(l));}
  }
  return c*(fill+(1.-fill)*ink*1.12);
}
float rim(int k,vec2 m){vec4 b=uBox[k];float e=min(m.x-b.x,b.x+b.z-m.x);return smoothstep(0.,8.,e)*smoothstep(0.,6.,m.y-b.y)*smoothstep(0.,10.,b.y+b.w-m.y);}
void main(){
  vec2 px=(gl_FragCoord.xy-uRes*.5)/uView.z,m=uView.xy+px,m0=m-vec2(uSide[0],uSet[0].z),m1=m-vec2(uSide[1],uSet[1].z);
  float a=1.;if(uSwap<1.){if(uFade>.5)a=smoothstep(0.,1.,uSwap);else{float h=uRes.y/uView.z;a=h21(floor(m/(h*.022*vec2(1.,1.62))))*.55+length(px)/h*.5<uSwap*1.4?1.:0.;}}
  vec3 sum=vec3(0.);float z=0.;
  if(a>0.){near=9.;zed=1.;look(uNow0,uGrid[0],m0);look(uNow1,uGrid[1],m0);look(uNow2,uGrid[2],m0);look(uNow3,uGrid[3],m0);sum+=letter(0,m0)*rim(0,m0)*(uFade>.5?smoothstep(.25,1.,a):1.);z=zed*uDepth[0].x+uDepth[0].y;}
  if(a<1.){float w=1.-smoothstep(0.,.75,a);near=9.;zed=1.;if(w>0.){look(uOld0,uGrid[4],m1);look(uOld1,uGrid[5],m1);look(uOld2,uGrid[6],m1);look(uOld3,uGrid[7],m1);sum+=letter(1,m1)*rim(1,m1)*w;}z=max(z,zed*uDepth[1].x+uDepth[1].y);}
  gl_FragDepth=clamp(z,0.,1.);o=vec4(sum+vec3(.012,.012,.014),1.);
}`;
