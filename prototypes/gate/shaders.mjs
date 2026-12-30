// Shader runtime. Semua posisi dunia didapat dari depth hasil bake, tanpa mesh.
export const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D uA,uB;
uniform vec4 uMap;      // u0, v0, lebar, tinggi (unit)
uniform vec4 uProj;     // sin, cos, near, far
uniform vec4 uView;     // pusat kamera u, v, piksel per unit, waktu
uniform vec2 uRes;
uniform vec3 uNpc;uniform vec3 uMoon,uPlayer,uLight[5],uCol[5]; // api, obor, obor, rune, aura
uniform float uPower[5];
uniform vec3 uBack;     // lebar grid glyph, wet, wind
const float PI=3.14159265;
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
vec3 shade(vec3 p,vec3 n,float sky,float moon,vec3 vis,float wrap,bool self){
  vec3 c=vec3(.052,.07,.112)*sky*sky*(.6+.4*n.y);
  c+=vec3(.34,.40,.50)*moon*max(0.,mix(dot(n,uMoon),.62,wrap));
  for(int i=0;i<5;i++){
    if(uPower[i]<=0.)continue;
    vec3 q=uLight[i]-p;float r2=dot(q,q);float l=max(0.,mix(dot(n,q)/sqrt(r2),.6,i>2&&self?.75:wrap));
    float k=i==0?.16:i<3?.3:1.1;float reach=i==0?9.5:i<3?6.:4.;
    float v=i<3?vis[i]*(self?1.:heroShadow(uLight[i],p)):self&&i==4?.3:1.;
    c+=uCol[i]*uPower[i]*v*l/(1.+r2*k)*smoothstep(reach,reach*.35,sqrt(r2));
  }
  if(!self)c*=1.-.62*exp(-dot((p.xz-uPlayer.xz)*vec2(1.,1.2),(p.xz-uPlayer.xz)*vec2(1.,1.2))*4.5)*step(p.y,.35);
  if(!self)c*=1.-.62*exp(-dot((p.xz-uNpc.xz)*vec2(1.,1.2),(p.xz-uNpc.xz)*vec2(1.,1.2))*4.5)*step(p.y,.35);
  // Kabut gelap di balik tembok dan di tepi peta.
  c*=smoothstep(-12.2,-9.2,p.z)*smoothstep(19.5,13.,abs(p.x));
  return c;
}
`;

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

// Dunia: tiap sel glyph menempel ke peta, ukuran sel dan kumpulan glyph berbeda per material.
export const WORLD_FRAG = `${COMMON}
uniform sampler2D uAtlas,uCell0,uCell1,uCell2,uCell3;uniform vec4 uGrid[4];out vec4 o; // uGrid: asal sel x, y, lebar huruf
const vec3 BASE[16]=vec3[16](vec3(0),vec3(.30,.46,.38),vec3(.92,.92,.98),vec3(1.02,.98,1.0),vec3(1.22,1.16,1.12),vec3(.70,.54,.40),vec3(.26,.42,.35),vec3(1.3,1.35,1.5),vec3(.86,.88,.96),vec3(.5,.4,.36),vec3(1),vec3(1.7,1.85,2.1),vec3(.74,.56,.50),vec3(.62,.52,.46),vec3(1.7,1.2,.45),vec3(2.0,.16,.13));
void main(){
  vec2 m=uView.xy+(gl_FragCoord.xy-uRes*.5)/uView.z;
  S px=fetchS(m),s=px;float near=9.;int own=px.mat,edge=255;bool has=false;
  vec2 cs=vec2(uGrid[2].z,uGrid[2].z*1.62),cell=floor(m/cs),mid=m,uv=vec2(0.);float inner=0.;
  // Pilih sel terdepan yang menutupi piksel ini. Hurufnya digambar utuh walau pikselnya sudah di luar benda.
  for(int i=0;i<4;i++){
    vec2 z=vec2(uGrid[i].z,uGrid[i].z*1.62),k=floor(m/z);ivec2 t=ivec2(k-uGrid[i].xy);
    vec4 e=i==0?texelFetch(uCell0,t,0):i==1?texelFetch(uCell1,t,0):i==2?texelFetch(uCell2,t,0):texelFetch(uCell3,t,0);
    int em=int(e.r*255.+.5);if(em==0)continue;
    float q=floor(e.b*255.+.5);vec2 c=(k+(vec2(mod(q,3.),floor(q/3.))+.5)/vec2(3.,5.))*z;S f=fetchS(c);
    float d=f.d+float(i)*.003;if(d<near){near=d;s=f;own=em;edge=int(e.g*255.+.5);cs=z;cell=k;mid=c;uv=m/z-k;inner=e.a;has=true;}
  }
  gl_FragDepth=px.d;bool same=px.mat==own||(!has);
  vec3 p=world(mid,s.d);
  vec3 light=shade(p,s.n,s.sky,s.moon,s.vis,0.,false);
  if(!has&&(own==1||own==6)){ // tanah di bawah rumput: hampir hitam, goresan rumput yang membawa bentuk
    o=vec4(BASE[own]*light*.16*s.detail+vec3(.004,.006,.012)*s.sky,1.);return;
  }
  vec3 c=BASE[own]*light*(own==2?.1+1.45*s.detail*s.detail+.25*s.detail:.25+1.05*s.detail);
  if(own==2)c*=.45+.95*vn(p.xz*.9+20.);
  float t=uView.w,r=h21(cell+float(own)*17.);
  if(own==2){ // batu basah: genangan memantulkan cahaya api
    float w=smoothstep(.52,.72,vn(p.xz*.8+3.))*uBack.y;
    float rip=vn(p.xz*vec2(5.,9.)+vec2(0.,t*1.3));
    c=mix(c,c*.55+vec3(.045,.065,.12)*(.4+rip),w);
    for(int i=0;i<3;i++){vec3 q=uLight[i]-p;c+=vec3(1.,.42,.12)*uPower[i]*s.vis[i]*w*exp(-abs(q.x)*1.6)*exp(-abs(q.z)*.32)*rip*.55;}
  }
  if(own==10)c=vec3(1.9,1.02,.34)*(.8+.2*vn(vec2(t*2.,p.x)));
  float lum=dot(c,vec3(.3,.55,.15));
  if(own==7)lum=max(lum,.02);
  float lv=clamp(pow(lum*1.55,.5),0.,1.);
  // Bahan lunak memudar ke tepi: huruf makin tipis dan redup sampai hilang.
  if(has&&(own==2||own==6||own==8||own==9||own==13||own==15)){float f=smoothstep(own==2?-.05:-.3,own==2?.85:.62,inner+(r-.5)*.2);lv*=mix(.16,1.,f);c*=mix(.4,1.,f);lum*=mix(.4,1.,f);}
  // Garis tepi: siluet benda keras digambar dengan glyph garis.
  float row=own==2?1.:own==5||own==13?2.:own==15?3.:own==4||own==8?4.:own==11||own==14?5.:own==7?6.:0.;
  float level=floor(clamp(lv*8.+(r-.5)*.4,0.,7.99)),var=own==2||own==3?floor(h21(cell+3.7)*4.):mod(cell.x+cell.y,2.);
  if(edge<255){row=15.;level=0.;var=float(edge);c=c*1.3+vec3(.018,.022,.034);lum=dot(c,vec3(.3,.55,.15));lv=clamp(pow(lum*1.55,.5),0.,1.);}
  else if(own==4||own==5||own==13){ // benda di depan benda lain dari bahan yang sama
    float dl=fetchS(mid-vec2(cs.x,0.)).d-s.d,dr=fetchS(mid+vec2(cs.x,0.)).d-s.d,e=.55/(uProj.w-uProj.z);
    if(dl>e||dr>e){row=7.;level=0.;var=dl>e?0.:1.;c=c*1.35+vec3(.018,.022,.034);}
  }
  vec2 tile=vec2(level*4.+var,row);
  vec2 g=(tile+vec2(uv.x,1.-uv.y))/vec2(32.,16.);
  float ink=textureGrad(uAtlas,g,dFdx(m)/cs/vec2(32.,16.),dFdy(m)/cs/vec2(32.,16.)).r;
  vec3 col=c/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv);
  if(!has)ink=0.;
  o=vec4(col*ink*1.12+c*.17*smoothstep(.3,1.,inner)+vec3(.003,.004,.007),1.);if(!same&&ink>.3)gl_FragDepth=min(px.d,s.d);
  if(own==10)o.rgb+=vec3(.5,.22,.05)*smoothstep(.0,.6,inner);
}`;

// Lewat pintu gerbang: tembok depan memudar, halaman luar menggelap, desa menyala, dan bingkai pintu tetap terlihat redup.
export const DOOR_FRAG = `#version 300 es
precision highp float;uniform sampler2D uOut,uIn;
uniform vec4 uCam;   // pusat kamera u, v, piksel per unit, bingkai pintu (0..1)
uniform vec4 uFade;  // tembok dekat pintu, sisi jauh, terang luar, terang dalam
uniform vec2 uRes,uTilt;out vec4 o;
// Tinggi lengkung pintu di x (kurva yang sama dengan arch() di scene.mjs).
float arch(float x,float w,float top){float k=sqrt(max(0.,1.-abs(x)/w)),q=1.-k;return q*q*2.5+2.*k*q*(top-.55)+k*k*top;}
float in_(vec2 p,float w,float top){float e=1.5/uCam.z;return smoothstep(-e,e,w-abs(p.x))*smoothstep(-e,e,arch(p.x,w,top)-p.y);}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);vec3 a=texelFetch(uOut,at,0).rgb,b=texelFetch(uIn,at,0).rgb;
  vec2 m=uCam.xy+(gl_FragCoord.xy-uRes*.5)/uCam.z,p=vec2(m.x,(m.y-7.*uTilt.x)/uTilt.y); // bidang muka tembok, z = -7
  float fade=mix(uFade.x,uFade.y,clamp((abs(m.x)-3.6)/3.,0.,1.)),above=smoothstep(-.03,.03,p.y);
  vec3 inner=b*uFade.w,outer=a*uFade.z;
  vec3 c=mix(outer,inner,mix(fade*(1.-uCam.w),fade,above));
  float ring=in_(p,2.25,5.45)*(1.-in_(p,1.55,4.5))*above;
  o=vec4(mix(c,outer*1.6,ring*.9*fade*uCam.w),1.);
}`;

// Jeruji gerbang (portcullis): satu bidang di dalam lorong, hurufnya menempel ke jeruji jadi ikut naik dan turun.
export const BARS_VERT = `${COMMON}
uniform vec4 uBars; // tinggi angkat, z bidang, kepekatan
out vec3 vP;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vP=vec3((c.x-.5)*3.2,uBars.x+mix(-.05,4.9,c.y),uBars.y);gl_Position=clip(toMap(vP),depth01(vP));}`;
export const BARS_FRAG = `${COMMON}
uniform sampler2D uAtlas;uniform vec4 uBars;in vec3 vP;out vec4 o;
float arch(float x){float k=sqrt(max(0.,1.-abs(x)/1.55)),q=1.-k;return q*q*2.5+2.*k*q*3.95+k*k*4.5;}
void main(){
  if(vP.y>arch(vP.x)||abs(vP.x)>1.55||vP.y<0.)discard;
  vec2 cs=vec2(.0608,.0608*1.62),g=vec2(vP.x,(vP.y-uBars.x)*uProj.y)/cs,k=floor(g),uv=g-k;
  float post=mod(k.x+1.,7.);bool up=post<1.5,side=mod(k.y,7.)==4.,tip=k.y<1.;
  if(k.y<0.||(!up&&(!side||tip)))discard;
  vec3 c=vec3(.62,.70,.86)*shade(vP,vec3(0.,0.,1.),.45,.35,vec3(1.),0.,false)*(.75+.35*h21(k))+vec3(.012,.014,.02);
  if(up&&side)c*=1.5;else if(up&&post<.5)c*=1.2;
  float lum=dot(c,vec3(.3,.55,.15)),lv=clamp(pow(lum*1.55,.5),0.,1.);
  vec2 tile=tip?vec2(post<.5?1.:0.,11.):vec2(floor(clamp(lv*8.+1.,2.,7.))*4.+mod(k.x+k.y,2.),6.);
  float ink=textureGrad(uAtlas,(tile+vec2(uv.x,1.-uv.y))/vec2(32.,16.),dFdx(g)/vec2(32.,16.),dFdy(g)/vec2(32.,16.)).r;
  o=vec4(c/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv)*ink*1.12+(tip?vec3(0.):c*.25),1.)*uBars.z;
}`;

// Rumput dan daun: goresan per titik tumbuh.
export const BLADE_VERT = `${COMMON}
layout(location=0) in vec4 aRoot;  // posisi dunia, acak
layout(location=1) in vec4 aInfo;  // langit, bulan, jenis (0 rumput, 1 daun), nada
layout(location=2) in vec3 aVis;
layout(location=3) in vec3 aN;
out vec3 vC;out float vX;
void main(){
  float s=float(gl_VertexID>>1)*.5,side=float(gl_VertexID&1)*2.-1.,q=aRoot.w,leaf=aInfo.z;
  vec3 p=aRoot.xyz;vec2 m=toMap(p);float t=uView.w;
  float flow=vn(p.xz*.42+5.)*2.6-1.3;
  float gust=(vn(p.xz*.35-vec2(t*.9,t*.25))-.35)*uBack.z;
  float a=leaf>.5?(q-.5)*4.6+flow:(q-.5)*1.5+flow*.55;
  a+=gust*.55+sin(t*2.6+q*40.+p.x)*.05*uBack.z;
  float len=(leaf>.5?.15:.27)*(.55+.9*h11(q*91.))*(.7+.6*aInfo.w);
  // Rumput tersibak di kaki karakter.
  vec2 away=p.xz-uPlayer.xz;float near=leaf>.5?0.:exp(-dot(away,away)*3.2);
  a=mix(a,sign(away.x+.001)*1.35,near*.85);len*=1.-near*.35;
  float bend=a*.35;
  vec2 dir=vec2(sin(a+bend*s),cos(a+bend*s));
  vec2 pos=m+dir*len*s;
  float w=max(.0135,.62/uView.z)*(1.-s*.72);
  pos+=vec2(dir.y,-dir.x)*side*w*.5;
  float d=depth01(p)-(.05+len*s*.35)/(uProj.w-uProj.z);
  gl_Position=clip(pos,d);
  vec3 l=shade(p,aN,aInfo.x,aInfo.y,aVis,leaf>.5?.45:.7,false);
  float pale=smoothstep(.62,.8,vn(p.xz*.55+11.));
  vec3 base=mix(vec3(.44,.74,.52),vec3(.78,.86,.88),pale*.7+step(.93,q)*.35);
  if(leaf>.5)base=mix(vec3(.30,.60,.52),vec3(.55,.74,.70),h11(q*7.));
  vC=base*l*(.12+1.35*aInfo.w*aInfo.w)*(.4+1.1*h11(q*33.)*h11(q*57.)+.25)*smoothstep(.1,.55,vn(p.xz*.75+31.)+.2)*(.45+.85*s)*1.75;vX=side;
}`;
export const BLADE_FRAG = `#version 300 es
precision highp float;in vec3 vC;in float vX;out vec4 o;void main(){o=vec4(vC,1.);}`;

// Hujan dari huruf: tiap tetes = 4 huruf sepanjang arah jatuh. Saat menyentuh permukaan, tetes yang sama pecah jadi percikan.
export const RAIN_VERT = `${COMMON}
uniform vec2 uKind;out vec2 vUv;out float vA;flat out float vG;
void main(){
  bool fall=uKind.x<.5;int parts=fall?4:7,part=gl_InstanceID%parts;
  float id=float(gl_InstanceID/parts),pt=float(part),sp=.75+.35*h11(id+.5),t=uView.w*sp+h11(id*1.7)*9.,k=floor(t),f=fract(t);
  vec2 half_=uRes/uView.z*.5+1.;
  vec2 m=uView.xy+(vec2(h21(vec2(id,k)),h21(vec2(k+3.,id)))*2.-1.)*half_;
  S s=fetchS(m);vec3 p=world(m,s.d);
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)),q=c-.5;vUv=c;vG=0.;vA=0.;
  gl_Position=vec4(2.,2.,2.,1.);
  if(abs(m.x-uMap.x-uMap.z*.5)>uMap.z*.5||p.z<-9.6||s.mat==0)return;
  if(fall){
    if(f>.6)return;
    float h=(1.-f/.6)*8.+pt*.16;vec3 b=p+vec3(h*.26,h,0.);vec2 dir=normalize(vec2(.26,uProj.y)),sd=vec2(dir.y,-dir.x);
    gl_Position=clip(toMap(b)+sd*q.x*.09+dir*q.y*.146,depth01(b)-.002);
    vG=part<2?0.:part==2?2.:3.;vA=(.5+.45*h11(id*3.1))*(1.-pt*.2);
  }else{
    if(f<.6||f>.86)return;float a=(f-.6)/.26;
    bool soft=s.mat==1||s.mat==6;if(s.n.y<.35&&!soft)return;
    vec2 at=vec2(0.),z=vec2(.078,.126);float dim=1.;
    if(part<5){ // tetes kecil yang terpental lalu jatuh lagi
      float side=(pt-2.)*.5+(h11(id*7.+k+pt)-.5)*.35,up=.75+.6*h11(id+pt*3.+k);
      at=vec2(side*(.1+.42*a),(up*a-1.25*a*a)*.9+.03);if(at.y<-.02)return;
      vG=a<.3?(side<-.12?12.:side>.12?1.:0.):a<.65?4.:3.;z*=.95;if(soft&&(part==0||part==4))return;
    }else{ // riak ( ) di batu dan jalan
      if(soft)return;at=vec2((part==5?-1.:1.)*(.05+.2*a),.0);vG=part==5?7.:8.;dim=.8;z*=1.05;
    }
    gl_Position=clip(m+at+q*z,s.d-.004);vA=(1.-a*a*a)*dim*(soft?.6:1.15)*(.4+.6*s.sky);
  }
}`;
export const RAIN_FRAG = `#version 300 es
precision highp float;uniform sampler2D uAtlas;in vec2 vUv;in float vA;flat in float vG;out vec4 o;
void main(){vec2 g=vG>11.5?vec2(1.,11.):vec2(4.+vG,7.);float a=vA*texture(uAtlas,(g+vec2(vUv.x,1.-vUv.y))/vec2(32.,16.)).r;o=vec4(vec3(.72,.82,.95)*a,a);}`;
export const RAIN_GLYPHS = "|/:.',*()_`o";

// Tetesan dari tepi atap.
export const DRIP_VERT = `${COMMON}
layout(location=0) in vec3 aDrip;out float vA;out float vY;out float vX;
void main(){
  float id=float(gl_InstanceID);vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
  vec3 p=vec3(aDrip.x+sin(c.y*7.+id)*.012,aDrip.y*(1.-c.y),aDrip.z);
  vec2 m=toMap(p);m.x+=(c.x-.5)*.06;vX=c.x;
  gl_Position=clip(m,depth01(p)-.003);vY=c.y*aDrip.y;vA=id;
}`;
export const DRIP_FRAG = `#version 300 es
precision highp float;uniform sampler2D uAtlas;uniform vec4 uView;in float vA,vY,vX;out vec4 o;
float h(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
void main(){float y=vY*8.-uView.w*22.,k=floor(y),n=h(k+vA*31.);if(n<.72)discard;float a=texture(uAtlas,(vec2(n<.86?4.:6.,7.)+vec2(vX,fract(y)))/vec2(32.,16.)).r*.5;o=vec4(vec3(.75,.84,.96)*a,a);}`;

// Lidah api, bara, dan pendar.
export const FIRE_VERT = `${COMMON}
uniform vec2 uKind;out vec2 vUv;out vec4 vC;flat out float vG;
void main(){
  float id=float(gl_InstanceID);vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=c;vG=-1.;
  if(uKind.x<.5){ // pendar
    int i=gl_InstanceID;vec3 p=uLight[i];float r=(i==0?3.4:1.7);
    gl_Position=clip(toMap(p)+(c-.5)*2.*r,depth01(p)-.02);vC=vec4(vec3(1.,.42,.12)*uPower[i]*(i==0?.17:.15),1.);return;
  }
  int i=id<110.?0:id<140.?1:2;bool ember=id<16.;
  float sp=ember?.28+.2*h11(id):1.1+.9*h11(id),t=uView.w*sp+h11(id*2.3)*7.,k=floor(t),f=fract(t);
  float big=i==0?1.:.34,ang=h11(id+k*7.)*6.283,rad=sqrt(h11(id*5.+k))*.42*big;
  vec3 p=uLight[i]+vec3(cos(ang)*rad*(1.-f*.75),-.38*big+f*(ember?3.6:1.45*big*(.6+.6*h11(k+id))),sin(ang)*rad*.6);
  p.x+=sin(t*5.+id)*.07*f*(ember?5.:1.)+uBack.z*f*f*(ember?.7:.12);
  float z=(ember?.055:.17*mix(1.,.55,step(.5,float(i))))*(1.-f*.45);
  gl_Position=clip(toMap(p)+(c-.5)*vec2(z,z*1.6),depth01(p)-.006);
  vec3 hot=mix(vec3(1.5,1.15,.55),vec3(1.35,.42,.08),smoothstep(.0,.55,f));hot=mix(hot,vec3(.55,.08,.03),smoothstep(.5,1.,f));
  vC=vec4(hot*(1.-f*f)*(ember?.9:.8),1.);vG=ember?31.:floor(h11(id+k)*8.);
}`;
export const FIRE_FRAG = `#version 300 es
precision highp float;uniform sampler2D uAtlas;in vec2 vUv;in vec4 vC;flat in float vG;out vec4 o;
void main(){float a;if(vG<0.){float r=length(vUv-.5)*2.;a=pow(max(0.,1.-r),2.2);}else{vec2 g=vG>30.?vec2(31.,7.):vec2(16.+vG,7.);a=texture(uAtlas,(g+vec2(vUv.x,1.-vUv.y))/vec2(32.,16.)).r;}o=vec4(vC.rgb*a,0.);}`;

// Karakter gaya lama: kanvas ASCII hasil .bake, ditempel sebagai gambar.
export const HERO_VERT = `${COMMON}
uniform vec4 uBox;out vec2 vUv;out float vH;
void main(){
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=vec2(c.x,1.-c.y);
  vec2 q=uBox.xy+c*uBox.zw;vH=q.y;vec3 foot=uPlayer;
  float up=q.y/uProj.y;gl_Position=clip(toMap(foot)+q,depth01(foot+vec3(0.,up,.28)));
}`;
export const HERO_FRAG = `${COMMON}
uniform sampler2D uHero;uniform vec3 uGlow;in vec2 vUv;in float vH;out vec4 o;
void main(){vec4 c=texture(uHero,vUv);if(c.a<.3)discard;o=vec4(pow(c.rgb/max(c.a,.01),vec3(1.3,1.5,1.5))*uGlow*1.25,1.);}`;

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

// Karakter versi world: huruf dipilih dari material dan cahaya saat itu, sama seperti dinding.
// Grid huruf menempel ke karakter, jadi tidak berenang saat berjalan.
export const FIG_VERT = `${COMMON}
uniform vec4 uBox;out vec2 vQ;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*1.06-.03;vQ=uBox.xy+c*uBox.zw;gl_Position=clip(toMap(uPlayer)+vQ,.5);}`;
export const FIG_FRAG = `${COMMON}
precision highp sampler2DArray;
uniform sampler2DArray uFig;uniform sampler2D uAtlas;uniform vec4 uBox;uniform float uFrame,uRange;
uniform vec3 uTint[16];uniform float uRow[16];uniform vec4 uEnv;uniform vec3 uEnvVis,uBladeGlow;
uniform vec4 uBlade,uBladeSize;uniform vec3 uHilt;
in vec2 vQ;out vec4 o;
struct F{int part;float ao;vec3 n;float z;bool on;};
F fig(vec2 q){
  F f;vec2 t=(q-uBox.xy)/uBox.zw;ivec3 z=textureSize(uFig,0);ivec2 p=ivec2(floor(t*vec2(z.xy)));
  if(p.x<0||p.y<0||p.x>=z.x||p.y>=z.y){f.on=false;return f;}
  ivec4 a=ivec4(texelFetch(uFig,ivec3(p,int(uFrame)),0)*255.+.5);f.on=a.a>0;
  f.part=a.r>>4;f.ao=float(a.r&15)/15.;vec2 v=vec2(a.gb)/255.*2.-1.;
  f.n=vec3(v,sqrt(max(0.,1.-dot(v,v))));f.z=(float(a.a-1)/253.*2.-1.)*uRange;return f;
}
// Satu huruf utuh per sel. Sel badan sejajar layar; bilah lurus punya baris huruf sendiri yang mengikuti arahnya.
void main(){
  F px=fig(vQ),s;s.on=false;int blade=int(uEnv.w),hilt=int(uHilt.x),cov=0;bool strip=uBladeSize.x>0.,onBlade=false;
  vec2 cs=vec2(.024,.024*1.62),cell,mid,uv,du=dFdx(vQ),dv=dFdy(vQ);
  if(strip){
    vec2 ax=uBlade.zw,nr=vec2(-ax.y,ax.x),d=vQ-uBlade.xy,l=vec2(dot(d,ax)+uBladeSize.x,dot(d,nr)+uBladeSize.y),b=uBladeSize.zw,k=floor(l/b);
    if(k.y>=0.&&k.y<floor(uBladeSize.y*2./b.y+.5)&&l.x>=0.&&k.x<floor(uBladeSize.x*2./b.x+.5)){
      vec2 m=(k+.5)*b-uBladeSize.xy;m=uBlade.xy+ax*m.x+nr*m.y;
      for(int i=0;i<5&&!onBlade;i++){F f=fig(m+(i==0?vec2(0.):(i<3?ax*b.x:nr*b.y)*(i%2==0?.3:-.3)));if(f.on&&(f.part==blade||f.part==hilt)){s=f;onBlade=true;}}
      if(onBlade){cell=k+90.;mid=m;uv=l/b-k;cs=b;du=vec2(dot(du,ax),dot(du,nr));dv=vec2(dot(dv,ax),dot(dv,nr));cov=15;}
    }
  }
  if(!onBlade){
    cell=floor(vQ/cs);mid=(cell+.5)*cs;uv=vQ/cs-cell;float best=9.;
    for(int j=0;j<5;j++)for(int i=0;i<3;i++){
      vec2 e=(vec2(float(i),float(j))+.5)/vec2(3.,5.)-.5;F f=fig(mid+e*cs);
      if(!f.on||(strip&&(f.part==blade||f.part==hilt)))continue;
      cov++;float d=dot(e,e)-f.z*.4;if(d<best){best=d;s=f;}
    }
    if(cov<3)discard;
    if(!px.on||(strip&&(px.part==blade||px.part==hilt)))px.on=false;
  }
  vec3 up=vec3(0.,uProj.y,-uProj.x),back=vec3(0.,uProj.x,uProj.y);
  gl_FragDepth=depth01(uPlayer+up*vQ.y+vec3(vQ.x,0.,0.)-back*(px.on?px.z:s.z));
  vec3 p=uPlayer+vec3(mid.x,0.,0.)+up*mid.y-back*s.z,n=normalize(vec3(s.n.x,0.,0.)+up*s.n.y+back*s.n.z);
  int row=int(uRow[s.part]);bool metal=row==5,feather=row==8;
  vec3 light=shade(p,n,max(uEnv.x,.35),uEnv.y,uEnvVis,feather?.3:.12,true)*1.45;
  // Isi tipis dan cahaya tepi supaya siluet tetap terbaca di malam hari.
  float inner=1.;if(!onBlade){float k=0.;for(int i=0;i<8;i++){float a=float(i)*.785;if(fig(mid+vec2(cos(a),sin(a))*cs*vec2(1.7,1.3)).on)k++;}inner=smoothstep(.35,1.,k/8.)*float(cov)/15.;}
  float rim=pow(1.-s.n.z,2.5);
  light+=vec3(.085,.095,.125)*(.55+.45*s.n.y)+vec3(.10,.13,.19)*rim*(.4+.6*uEnv.x);
  vec3 c=uTint[s.part]*light*mix(.2,1.,s.ao*s.ao);
  if(feather){ // lapisan bulu: pangkal gelap, ujung terang, dari perubahan arah permukaan
    F a=fig(mid+vec2(.06,-.065)),b=fig(mid-vec2(.06,-.065));
    float fold=a.on&&b.on?length(a.n.xy-b.n.xy)+abs(a.z-b.z)*3.:.5;c*=.34+.8*smoothstep(.05,.7,fold)*.6+.22*h21(vec2(floor(cell.x/2.),floor(cell.y+cell.x*.5)));
  }
  if(metal)for(int i=0;i<5;i++){ // kilau logam
    if(uPower[i]<=0.)continue;vec3 q=uLight[i]-p;float r2=dot(q,q);vec3 h=normalize(q/sqrt(r2)+back);
    c+=uCol[i]*uPower[i]*(i<3?uEnvVis[i]:1.)*pow(max(0.,dot(n,h)),18.)*.8/(1.+r2*.3)*step(sqrt(r2),7.);
  }
  float r=h21(cell+float(s.part)*13.+uFrame*.0);
  if(uRow[s.part]>99.)c=uTint[s.part];
  if(s.part==int(uEnv.w))c+=uBladeGlow*(.55+.45*vn(vec2(cell.y*.35-uView.w*3.,cell.x*.3)));
  float lum=dot(c,vec3(.3,.55,.15)),lv=clamp(pow(lum*1.5,.5),0.,1.);
  float level=floor(clamp(lv*8.+(r-.5)*.15,1.,7.99)),var=0.;
  float grow=float(row),col0=level*4.+var;
  bool flip=false;float metalBody=1.;
  if(onBlade){
    // Pedang dalam arahnya sendiri: dua mata bilah, alur tengah, ujung lancip, lalu pelindung tangan, gagang, dan pommel.
    float n=floor(uBladeSize.x*2./cs.x+.5),k=cell.x-90.,mr=floor(uBladeSize.y/cs.y),rel=cell.y-90.-mr,e=n-1.-k,g=k-uHilt.y,wide=uHilt.z;flip=rel>0.;
    float at;
    if(s.part==hilt){
      at=g>-2.5?4.:k<1.5?6.:5.;c=c*1.35+vec3(.03,.025,.015);lv=max(lv,.5);
    }else{
      c=c*1.25+vec3(.10,.115,.14);
      c*=1.+1.6*smoothstep(1.6,0.,abs(k-uHilt.y-mod(uView.w*9.,n*2.6)));
      if(wide<.5)at=e<.5?3.:0.;
      else if(rel==0.){at=e<.5?3.:0.;c*=e<1.5?1.3:.6;}
      else{if(e<.5)discard;at=e<1.5?2.:rel>0.?4.:1.;c*=rel>0.?1.7:1.05;}
      lv=clamp(pow(dot(c,vec3(.3,.55,.15))*1.5,.5),.55,1.);
    }
    lum=dot(c,vec3(.3,.55,.15));grow=15.;col0=float(${BLADE_AT})+at;metalBody=.7;
  }else if(inner<.98){ // tepi: huruf bahan yang sama, makin tipis ke ujung
    lv*=mix(.6,1.,inner);c*=mix(.85,1.,inner);lum=dot(c,vec3(.3,.55,.15));
    col0=floor(clamp(lv*8.+(r-.5)*.5,1.,7.99))*4.+mod(cell.x+cell.y,2.);
  }
  vec2 g=(vec2(col0,grow)+vec2(uv.x,flip?uv.y:1.-uv.y))/vec2(32.,16.);
  float ink=textureGrad(uAtlas,g,du/cs/vec2(32.,16.),dv/cs/vec2(32.,16.)).r,body=px.on?1.:0.;
  vec3 col=c/(lum+.05)*mix(.08,1.,lv)*(.55+.5*lv);
  float a=max(body*mix(.25,1.,smoothstep(.1,.75,inner)),ink);if(a<.08)discard;
  o=vec4(col*ink*1.18+(c*.2*metalBody*inner+vec3(.004,.004,.007))*body,a);
}`;

// Partikel rune dan aura: posisi dihitung CPU (peta u, v + depth), huruf dari baris 12 atlas ke bawah.
export const MOTE_VERT = `${COMMON}
layout(location=0) in vec4 aPos;layout(location=1) in vec4 aTint;uniform vec2 uKind;
out vec2 vUv;out vec4 vC;flat out vec2 vG;
void main(){
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=c;bool halo=uKind.x<.5;
  float z=aPos.w;vec2 q=(c-.5)*(halo?vec2(z*5.):vec2(z,z*1.6));
  gl_Position=clip(aPos.xy+q,aPos.z);vC=vec4(aTint.rgb,halo?1.:0.);
  float g=aTint.a;vG=vec2(mod(g,32.),12.+floor(g/32.));
}`;
export const MOTE_FRAG = `#version 300 es
precision highp float;uniform sampler2D uAtlas;in vec2 vUv;in vec4 vC;flat in vec2 vG;out vec4 o;
void main(){float a=vC.a>.5?pow(max(0.,1.-length(vUv-.5)*2.),2.)*.13:texture(uAtlas,(vG+vec2(vUv.x,1.-vUv.y))/vec2(32.,16.)).r;o=vec4(vC.rgb*a,0.);}`;
